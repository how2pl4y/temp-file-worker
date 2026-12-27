import { create1017Key, AuthError } from "./1017k.js";
import accountUI from "./assets/1017k-ui.js";
import { getPublicHTML, getAdminHTML, getSignedOutHTML, getUnavailableHTML } from "./ui.js";
import {
  UploadError, publicLimits, readTicketRequest, readUploadForm,
  parseAdminNumber, expiryForDays, PUBLIC_FILE_PREFIX
} from "./upload-policy.js";

import { PublicUploadGuard } from "./public-upload-guard.js";

const ADMIN_PERMISSIONS = {
  list: 'files.list',
  upload: 'files.upload.unlimited',
  update: 'files.update',
  delete: 'files.delete',
};

function uploadConfig(env, admin = false) {
  return { admin, ...publicLimits(env) };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' },
  });
}

function quota(env) {
  return new PublicUploadGuard(env);
}

function authUnavailable() {
  return json({ error: '1017K 认证服务暂不可用' }, 503);
}

async function requireAdmin(request, env, permission, mode = 'api') {
  try {
    const key = create1017Key(env);
    const guard = await key.requireUser(request, {
      role: 'admin', mode, ...(permission ? { permission } : {}),
    });
    if (!guard.ok) return guard;
    if (request.method !== 'GET' && !(await key.verifyCsrf(request))) {
      return { response: key.errorResponse(new AuthError('forbidden')) };
    }
    const access = Object.fromEntries(Object.entries(ADMIN_PERMISSIONS).map(
      ([action, name]) => [action, key.hasPermission(guard.user, name)]
    ));
    if (!Object.values(access).some(Boolean)) {
      return { response: key.errorResponse(new AuthError('forbidden')) };
    }
    return { response: null, access };
  } catch {
    return { response: authUnavailable() };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path.startsWith('/auth/')) {
      try {
        const response = await create1017Key(env).handle(request);
        if (response) return response;
      } catch {
        return authUnavailable();
      }
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, X-Upload-Ticket, X-CSRF-Token, Authorization',
        },
      });
    }

    if (path === '/assets/1017k-ui.js' && request.method === 'GET') {
      return new Response(accountUI, {
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-cache',
        },
      });
    }

    if (path === '/signed-out' && request.method === 'GET') {
      return new Response(getSignedOutHTML(), {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    if (path === '/' || path === '') {
      return new Response(getPublicHTML(uploadConfig(env)), {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    if (path === '/admin' && request.method === 'GET') {
      const { response, access } = await requireAdmin(request, env, undefined, 'page');
      if (response?.status === 403) {
        return pageError('没有管理权限', '请联系管理员授予相应的文件管理权限，或返回首页进行普通上传。', 403);
      }
      if (response) return response;
      return new Response(getAdminHTML({ ...uploadConfig(env, true), access }), {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }

    if (path.startsWith('/d/') && request.method === 'GET') {
      return handleDownload(env, path.slice(3));
    }

    if (path === '/api/upload-ticket' && request.method === 'POST') {
      return handleTicket(request, env);
    }

    if (path === '/api/upload' && request.method === 'POST') {
      // Existing authenticated admin API clients can still use this route.
      // Only a valid admin session and same-origin CSRF permit admin handling.
      if (request.headers.has('X-CSRF-Token') && !request.headers.has('X-Upload-Ticket')) {
        const { response } = await requireAdmin(request, env, ADMIN_PERMISSIONS.upload);
        if (response) return response;
        return handleAdminUpload(request, env);
      }
      return handlePublicUpload(request, env);
    }

    if (path === '/api/admin/upload' && request.method === 'POST') {
      const { response } = await requireAdmin(request, env, ADMIN_PERMISSIONS.upload);
      if (response) return response;
      return handleAdminUpload(request, env);
    }

    if (path === '/api/admin/list' && request.method === 'GET') {
      const { response } = await requireAdmin(request, env, ADMIN_PERMISSIONS.list);
      if (response) return response;
      return handleAdminList(request, env);
    }
    if (path === '/api/admin/delete' && request.method === 'POST') {
      const { response } = await requireAdmin(request, env, ADMIN_PERMISSIONS.delete);
      if (response) return response;
      return handleAdminDelete(request, env);
    }
    if (path === '/api/admin/update' && request.method === 'POST') {
      const { response } = await requireAdmin(request, env, ADMIN_PERMISSIONS.update);
      if (response) return response;
      return handleAdminUpdate(request, env);
    }
    if (path === '/api/info' && request.method === 'GET') {
      const id = url.searchParams.get('id');
      if (!validId(id)) return json({ error: '无效文件 ID' }, 400);
      const meta = await getFile(env, id);
      if (!meta) return json({ error: '文件不存在' }, 404);
      return json({
        filename: meta.filename, size: meta.size, expiresAt: meta.expiresAt,
        maxDownloads: meta.maxDownloads, downloads: meta.downloads,
        remaining: meta.maxDownloads === 0 ? null : Math.max(0, meta.maxDownloads - meta.downloads),
      });
    }

    return new Response('Not Found', { status: 404 });
  },

  async scheduled(event, env) {
    await quota(env).cleanup();
    const now = Date.now();
    for await (const meta of kvFiles(env)) {
      if (meta.expiresAt && Date.parse(meta.expiresAt) <= now) {
        await env.BUCKET.delete('files/' + meta.id);
        await env.FILES.delete('file:' + meta.id);
      }
    }
  },
};

function validId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9]{1,64}$/.test(id);
}

async function* kvFiles(env) {
  let cursor;
  do {
    const list = await env.FILES.list({ prefix: 'file:', ...(cursor ? { cursor } : {}) });
    for (const key of list.keys) {
      const meta = await env.FILES.get(key.name, 'json');
      if (meta) yield meta;
    }
    cursor = list.list_complete === false ? list.cursor : undefined;
    if (list.list_complete === false && !cursor) throw new Error('Incomplete file listing');
  } while (cursor);
}

async function getLegacyFile(env, id) {
  const meta = await env.FILES.get('file:' + id, 'json');
  return meta?.id === id ? meta : null;
}

async function getFile(env, id) {
  return await quota(env).getFile(id) || await getLegacyFile(env, id);
}

function uploadFailure(error, fallback = '上传失败，请稍后重试') {
  if (error instanceof UploadError) return json({ error: error.message }, error.status);
  console.error('File operation failed', error);
  return json({ error: fallback }, 503);
}

async function handleTicket(request, env) {
  try {
    const policy = await readTicketRequest(request);
    const result = await quota(env).issue(policy);
    if (!result.ok) return json({ error: result.error }, result.status);
    return json({ ticket: result.ticket, expiresAt: result.expiresAt });
  } catch (error) {
    return uploadFailure(error, '无法签发上传凭证，请稍后重试');
  }
}

async function putFile(env, key, file, id, uploadKind) {
  const filename = file.name || 'file';
  const contentType = file.type || 'application/octet-stream';
  await env.BUCKET.put(key, file.stream(), {
    httpMetadata: {
      contentType,
      contentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
    customMetadata: { filename, id, uploadKind },
  });
  return { filename, size: file.size, contentType };
}

function uploadResponse(request, meta) {
  return json({
    id: meta.id,
    url: new URL('/d/' + meta.id, request.url).href,
    filename: meta.filename,
    size: meta.size,
    expiresAt: meta.expiresAt,
    maxDownloads: meta.maxDownloads || null,
  });
}

async function handlePublicUpload(request, env) {
  let guard, reservation;
  try {
    const ticket = request.headers.get('X-Upload-Ticket');
    if (!ticket) throw new UploadError('缺少上传凭证，请刷新页面后重试', 400);
    guard = quota(env);
    reservation = await guard.reserve(ticket);
    if (!reservation.ok) return json({ error: reservation.error }, reservation.status);
    const { file } = await readUploadForm(request, reservation.size);
    if (file.size !== reservation.size) throw new UploadError('实际文件大小与上传凭证不符');
    const details = await putFile(env, PUBLIC_FILE_PREFIX + reservation.id, file, reservation.id, 'public');
    const result = await guard.complete(reservation.id, details);
    if (!result.ok) throw new UploadError(result.error, result.status);
    return uploadResponse(request, result.meta);
  } catch (error) {
    if (reservation?.ok) {
      try {
        const aborted = await guard.abort(reservation.id);
        if (aborted.committed) return uploadResponse(request, aborted.meta);
      } catch (cleanupError) {
        console.error('Upload reservation cleanup failed', reservation.id, cleanupError);
      }
    }
    return uploadFailure(error);
  }
}

async function handleAdminUpload(request, env) {
  let id, persisted = false;
  try {
    const { file, form } = await readUploadForm(request, publicLimits(env).maxSize, true);
    const days = parseAdminNumber(form.get('days'), '有效天数');
    const maxDownloads = parseAdminNumber(form.get('maxDownloads'), '下载次数');
    const now = Date.now();
    const expiresAt = expiryForDays(days, now);
    id = crypto.randomUUID().replaceAll('-', '');
    const details = await putFile(env, 'files/' + id, file, id, 'admin');
    const meta = {
      ...details, id, createdAt: new Date(now).toISOString(), expiresAt,
      maxDownloads, downloads: 0, public: false, isAdmin: true,
    };
    await env.FILES.put('file:' + id, JSON.stringify(meta), kvExpiration(meta.expiresAt));
    persisted = true;
    return uploadResponse(request, meta);
  } catch (error) {
    if (id && !persisted) {
      try { await env.BUCKET.delete('files/' + id); } catch (cleanupError) { console.error(cleanupError); }
    }
    return uploadFailure(error);
  }
}

function kvExpiration(expiresAt) {
  return expiresAt
    ? { expirationTtl: Math.max(60, Math.ceil((Date.parse(expiresAt) - Date.now()) / 1000) + 3600) }
    : {};
}

async function handleAdminList(request, env) {
  try {
    const files = await quota(env).listFiles();
    for await (const meta of kvFiles(env)) {
      if (!meta.expiresAt || Date.parse(meta.expiresAt) > Date.now()) files.push(meta);
    }
    files.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return json({ files: files.map(meta => ({
      id: meta.id, filename: meta.filename, size: meta.size, createdAt: meta.createdAt,
      expiresAt: meta.expiresAt, maxDownloads: meta.maxDownloads, downloads: meta.downloads || 0,
      isAdmin: !!meta.isAdmin, url: new URL('/d/' + meta.id, request.url).href
    })) });
  } catch (error) {
    return uploadFailure(error, '文件列表暂不可用');
  }
}

async function handleAdminDelete(request, env) {
  try {
    const { id } = await request.json();
    if (!validId(id)) return json({ error: '无效 ID' }, 400);
    if (!await quota(env).deleteFile(id)) {
      await env.BUCKET.delete('files/' + id);
      await env.FILES.delete('file:' + id);
    }
    return json({ ok: true });
  } catch (error) {
    return uploadFailure(error, '删除失败');
  }
}

async function handleAdminUpdate(request, env) {
  try {
    const body = await request.json();
    const { id } = body;
    if (!validId(id)) return json({ error: '无效 ID' }, 400);
    const changes = {
      days: parseAdminNumber(body.days, '有效天数'),
      maxDownloads: parseAdminNumber(body.maxDownloads, '最大下载次数'),
      downloads: parseAdminNumber(body.downloads, '已下载次数'),
      keepExpiry: body.keepExpiry === true
    };
    // Check the date range before calling the registry.
    if (!changes.keepExpiry) expiryForDays(changes.days);
    const publicUpdate = await quota(env).updateFile(id, changes);
    if (publicUpdate.found) {
      return publicUpdate.meta
        ? json({ ok: true, meta: publicUpdate.meta })
        : json({ error: '文件不存在' }, 404);
    }
    const meta = await getLegacyFile(env, id);
    if (!meta) return json({ error: '文件不存在' }, 404);
    if (!changes.keepExpiry) meta.expiresAt = expiryForDays(changes.days);
    meta.maxDownloads = changes.maxDownloads;
    meta.downloads = changes.downloads;
    await env.FILES.put('file:' + id, JSON.stringify(meta), kvExpiration(meta.expiresAt));
    return json({ ok: true, meta });
  } catch (error) {
    return uploadFailure(error, '更新失败');
  }
}

function pageError(title, message, status) {
  return new Response(getUnavailableHTML(title, message), {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function handleDownload(env, id) {
  if (!validId(id)) return pageError('无效的分享地址', '请检查下载链接是否完整。', 400);
  const guard = quota(env);
  const meta = await getFile(env, id);
  if (!meta) return pageError('链接已失效', '文件不存在或已被删除，请联系分享者。', 404);

  const managed = !!meta.storageKey;
  if (meta.expiresAt && Date.parse(meta.expiresAt) <= Date.now()) {
    if (!managed) {
      await env.BUCKET.delete('files/' + id);
      await env.FILES.delete('file:' + id);
    } else {
      await guard.removeUnavailable(id);
    }
    return pageError('链接已过期', '该文件已超过设定的有效期，请联系分享者。', 410);
  }
  if (meta.maxDownloads > 0 && meta.downloads >= meta.maxDownloads) {
    if (!managed) {
      await env.BUCKET.delete('files/' + id);
      await env.FILES.delete('file:' + id);
    } else {
      await guard.removeUnavailable(id);
    }
    return pageError('下载次数已用尽', '请联系分享者获取新的下载链接。', 410);
  }

  const obj = await env.BUCKET.get(meta.storageKey || 'files/' + id);
  if (!obj) {
    if (!managed) await env.FILES.delete('file:' + id);
    else await guard.deleteFile(id);
    return pageError('文件不存在', '请联系分享者重新上传文件。', 404);
  }

  if (!managed) {
    meta.downloads = (meta.downloads || 0) + 1;
    await env.FILES.put('file:' + id, JSON.stringify(meta), kvExpiration(meta.expiresAt));
  } else {
    const consumed = await guard.consumeDownload(id);
    if (!consumed.ok) {
      await obj.body.cancel();
      return pageError(consumed.error, '请联系分享者获取新的下载链接。', consumed.status);
    }
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('Cache-Control', 'no-store');
  if (meta.filename) headers.set('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(meta.filename)}`);
  return new Response(obj.body, { headers });
}
