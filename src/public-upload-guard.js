import {
  TICKET_LIFETIME_MS, RESERVATION_LIFETIME_MS, PUBLIC_FILE_PREFIX,
  publicLimits, validPublicPolicy, expiryForDays
} from './upload-policy.js';

const SLOT_PREFIX = '_upload/slots/';
const TICKET_PREFIX = '_upload/used/';
const KEY_PATH = '_upload/ticket-key';
const encoder = new TextEncoder(), decoder = new TextDecoder();
const resultError = (error, status) => ({ ok: false, error, status });

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
function decode(value) {
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
}
function createId(slot) {
  return 'p' + slot + 'z' + crypto.randomUUID().replaceAll('-', '');
}
function slotFor(id) {
  const match = /^p(\d+)z[a-f0-9]{32}$/.exec(id);
  const index = match ? Number(match[1]) : NaN;
  return Number.isSafeInteger(index) && index >= 0 ? index : null;
}

async function readObject(bucket, key) {
  const object = await bucket.get(key);
  return object ? { etag: object.etag, data: await object.json() } : null;
}
async function writeObject(bucket, key, data, previous = null) {
  const onlyIf = previous ? { etagMatches: previous.etag } : new Headers({ 'If-None-Match': '*' });
  return bucket.put(key, JSON.stringify({ ...data, revision: crypto.randomUUID() }), { onlyIf });
}
async function* listObjects(bucket, prefix) {
  let cursor;
  do {
    const page = await bucket.list({ prefix, include: ['customMetadata'], ...(cursor ? { cursor } : {}) });
    yield* page.objects;
    cursor = page.truncated ? page.cursor : undefined;
    if (page.truncated && !cursor) throw new Error('Incomplete R2 listing');
  } while (cursor);
}
function active(record, now = Date.now()) {
  if (!record) return false;
  if (record.state === 'pending') return record.deadline > now;
  return record.state === 'ready' && (!record.meta.expiresAt || Date.parse(record.meta.expiresAt) > now);
}

// The existing private R2 bucket supplies both encrypted-policy key storage
// (when no existing transaction secret is configured) and atomic slot writes.
export class PublicUploadGuard {
  constructor(env) {
    this.env = env;
    this.bucket = env.BUCKET;
  }

  async cryptoKey() {
    let bytes;
    if (/^[\w-]{43}$/.test(this.env.TX_SECRET || '')) {
      // Derive a separate AES key; never use or send the transaction secret itself.
      bytes = await crypto.subtle.digest('SHA-256', encoder.encode('temp-file-worker/upload-ticket/v1\0' + this.env.TX_SECRET));
    } else {
      let record = await readObject(this.bucket, KEY_PATH);
      if (!record) {
        const value = encode(crypto.getRandomValues(new Uint8Array(32)));
        await writeObject(this.bucket, KEY_PATH, { value });
        record = await readObject(this.bucket, KEY_PATH);
      }
      bytes = decode(record.data.value);
    }
    return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
  }

  async issue(policy) {
    if (!validPublicPolicy(policy, publicLimits(this.env))) return resultError('上传设置超出公开上传限制', 400);
    const payload = {
      nonce: crypto.randomUUID(), size: policy.size, days: policy.days,
      maxDownloads: policy.maxDownloads, expires: Date.now() + TICKET_LIFETIME_MS
    };
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = new Uint8Array(await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv }, await this.cryptoKey(), encoder.encode(JSON.stringify(payload))
    ));
    const packed = new Uint8Array(iv.length + cipher.length);
    packed.set(iv);
    packed.set(cipher, iv.length);
    return { ok: true, ticket: encode(packed), expiresAt: payload.expires };
  }

  async readTicket(ticket) {
    if (typeof ticket !== 'string' || ticket.length > 512 || !/^[a-zA-Z0-9_-]+$/.test(ticket)) return null;
    try {
      const packed = decode(ticket);
      if (packed.length < 29 || encode(packed) !== ticket) return null;
      const bytes = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: packed.slice(0, 12) }, await this.cryptoKey(), packed.slice(12)
      );
      const data = JSON.parse(decoder.decode(bytes));
      if (typeof data.nonce !== 'string' || !Number.isSafeInteger(data.expires)) return null;
      return data;
    } catch {
      return null;
    }
  }

  // Existing uploads retain their original R2 keys and KV metadata. New public
  // uploads use fixed, individually conditional R2 slots. Legacy files reduce
  // the available number of slots until they expire or are deleted.
  async legacyCount() {
    let count = 0;
    for await (const object of listObjects(this.bucket, 'files/')) {
      const id = object.key.slice('files/'.length);
      if (!/^[a-zA-Z0-9]+$/.test(id)) continue;
      const meta = await this.env.FILES.get('file:' + id, 'json');
      if (meta) {
        if (meta.isAdmin !== true && (!meta.expiresAt || Date.parse(meta.expiresAt) > Date.now())) count++;
      } else if (object.uploaded.getTime() + TICKET_LIFETIME_MS > Date.now()) {
        // An old Worker may have just written R2 before its KV metadata is visible.
        if (object.customMetadata?.uploadKind !== 'admin') count++;
      }
    }
    return count;
  }

  async reserve(ticket) {
    const policy = await this.readTicket(ticket);
    if (!policy || policy.expires <= Date.now()) return resultError('上传凭证无效或已过期，请重新提交', 400);
    const limits = publicLimits(this.env);
    if (!validPublicPolicy(policy, limits)) return resultError('上传设置超出公开上传限制', 400);

    const claimed = await writeObject(this.bucket, TICKET_PREFIX + policy.nonce, { expires: policy.expires });
    if (!claimed) return resultError('上传凭证已使用，请重新提交', 409);
    const available = Math.max(0, limits.maxFiles - await this.legacyCount());
    // If the configured limit was reduced, do not overbook while a previous
    // slot outside the new range is still active.
    for await (const object of listObjects(this.bucket, SLOT_PREFIX)) {
      if (Number(object.key.slice(SLOT_PREFIX.length)) >= available) {
        const slot = await readObject(this.bucket, object.key);
        if (active(slot?.data)) return resultError('公开文件最多 ' + limits.maxFiles + ' 个', 429);
      }
    }
    for (let index = 0; index < available; index++) {
      const key = SLOT_PREFIX + index;
      const previous = await readObject(this.bucket, key);
      if (active(previous?.data)) continue;
      const id = createId(index);
      const record = { id, state: 'pending', policy, deadline: Date.now() + RESERVATION_LIFETIME_MS };
      if (await writeObject(this.bucket, key, record, previous)) return { ok: true, id, size: policy.size };
    }
    return resultError('公开文件最多 ' + limits.maxFiles + ' 个', 429);
  }

  async readSlot(id) {
    const index = slotFor(id);
    if (index === null) return null;
    const key = SLOT_PREFIX + index;
    const record = await readObject(this.bucket, key);
    return record?.data.id === id ? { key, ...record } : null;
  }

  async complete(id, details) {
    const row = await this.readSlot(id);
    if (row?.data.state === 'ready') return { ok: true, meta: row.data.meta };
    if (!row || row.data.state !== 'pending' || row.data.deadline <= Date.now()) {
      return resultError('上传等待超时，请重新提交', 409);
    }
    const policy = row.data.policy;
    if (details.size !== policy.size || !validPublicPolicy(policy, publicLimits(this.env))) {
      return resultError('实际文件与上传凭证不符', 400);
    }
    const now = Date.now();
    const meta = {
      id, filename: details.filename, size: policy.size, contentType: details.contentType,
      createdAt: new Date(now).toISOString(), expiresAt: expiryForDays(policy.days, now),
      maxDownloads: policy.maxDownloads, downloads: 0, public: true, isAdmin: false,
      storageKey: PUBLIC_FILE_PREFIX + id
    };
    if (!await writeObject(this.bucket, row.key, { id, state: 'ready', meta }, row)) {
      return resultError('上传名额已失效，请重新提交', 409);
    }
    return { ok: true, meta };
  }

  async abort(id) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const row = await this.readSlot(id);
      if (row?.data.state === 'ready') return { committed: true, meta: row.data.meta };
      if (!row || await writeObject(this.bucket, row.key, { state: 'free' }, row)) {
        await this.bucket.delete(PUBLIC_FILE_PREFIX + id);
        return { committed: false };
      }
    }
    throw new Error('Concurrent upload cleanup');
  }

  async getFile(id) {
    const row = await this.readSlot(id);
    return row?.data.state === 'ready' ? row.data.meta : null;
  }

  async listFiles() {
    const files = [];
    for await (const object of listObjects(this.bucket, SLOT_PREFIX)) {
      const row = await readObject(this.bucket, object.key);
      if (row?.data.state === 'ready' && active(row.data)) files.push(row.data.meta);
    }
    return files;
  }

  async updateFile(id, changes) {
    if (slotFor(id) === null) return { found: false };
    for (let attempt = 0; attempt < 8; attempt++) {
      const row = await this.readSlot(id);
      if (row?.data.state !== 'ready') return { found: true, meta: null };
      const meta = row.data.meta;
      if (!changes.keepExpiry) meta.expiresAt = expiryForDays(changes.days);
      meta.maxDownloads = changes.maxDownloads;
      meta.downloads = changes.downloads;
      if (await writeObject(this.bucket, row.key, { id, state: 'ready', meta }, row)) {
        return { found: true, meta };
      }
    }
    throw new Error('Concurrent file update');
  }

  async consumeDownload(id) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const row = await this.readSlot(id);
      if (row?.data.state !== 'ready') return resultError('链接已失效', 404);
      const meta = row.data.meta;
      if (!active(row.data)) return resultError('链接已过期', 410);
      if (meta.maxDownloads > 0 && meta.downloads >= meta.maxDownloads) return resultError('下载次数已用尽', 410);
      meta.downloads++;
      if (await writeObject(this.bucket, row.key, { id, state: 'ready', meta }, row)) return { ok: true, meta };
    }
    return resultError('文件访问繁忙，请稍后重试', 503);
  }

  async release(id, unavailableOnly = false) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const row = await this.readSlot(id);
      if (!row) {
        await this.bucket.delete(PUBLIC_FILE_PREFIX + id);
        return;
      }
      if (unavailableOnly && active(row.data)) {
        const meta = row.data.meta;
        if (!meta || !meta.maxDownloads || meta.downloads < meta.maxDownloads) return;
      }
      if (await writeObject(this.bucket, row.key, { state: 'free' }, row)) {
        await this.bucket.delete(PUBLIC_FILE_PREFIX + id);
        return;
      }
    }
    throw new Error('Concurrent file deletion');
  }

  async removeUnavailable(id) {
    if (slotFor(id) !== null) await this.release(id, true);
  }

  async deleteFile(id) {
    if (slotFor(id) === null) return false;
    await this.release(id);
    return true;
  }

  async cleanup() {
    const now = Date.now();
    for await (const object of listObjects(this.bucket, SLOT_PREFIX)) {
      const row = await readObject(this.bucket, object.key);
      if (row?.data.id && !active(row.data, now)) await this.release(row.data.id, true);
    }
    for await (const object of listObjects(this.bucket, TICKET_PREFIX)) {
      const row = await readObject(this.bucket, object.key);
      if (row?.data.expires <= now) await this.bucket.delete(object.key);
    }
    for await (const object of listObjects(this.bucket, PUBLIC_FILE_PREFIX)) {
      if (object.uploaded.getTime() + RESERVATION_LIFETIME_MS > now) continue;
      const id = object.key.slice(PUBLIC_FILE_PREFIX.length);
      if (!await this.readSlot(id)) await this.bucket.delete(object.key);
    }
  }
}

