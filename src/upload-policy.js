// All public upload limits are enforced by the Worker and the existing R2 bucket.
export const TICKET_LIFETIME_MS = 2 * 60 * 1000;
export const RESERVATION_LIFETIME_MS = 15 * 60 * 1000;
export const PUBLIC_FILE_PREFIX = 'files/public/';
const MULTIPART_OVERHEAD = 64 * 1024;

export class UploadError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function integerSetting(env, name, fallback, minimum = 1) {
  const value = env[name] === undefined ? fallback : Number(env[name]);
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new Error('Invalid upload configuration: ' + name);
  }
  return value;
}

export function publicLimits(env) {
  return {
    maxSize: integerSetting(env, 'MAX_FILE_SIZE', 104857600),
    maxDays: integerSetting(env, 'PUBLIC_MAX_DAYS', 7),
    maxDownloads: integerSetting(env, 'PUBLIC_MAX_DOWNLOADS', 10),
    maxFiles: integerSetting(env, 'PUBLIC_MAX_FILES', 10, 0),
  };
}

export function allowedOptions(options, limit) {
  return [...new Set(options.map(value => Math.min(value, limit)))];
}

export function validPublicPolicy(input, limits) {
  return !!input && Number.isSafeInteger(input.size) && input.size > 0 &&
    input.size <= limits.maxSize &&
    allowedOptions([1, 7, 30], limits.maxDays).includes(input.days) &&
    allowedOptions([1, 5, 10], limits.maxDownloads).includes(input.maxDownloads);
}

export function parseAdminNumber(value, label) {
  if (value === undefined || value === null || value === '') return 0;
  if ((typeof value !== 'number' && typeof value !== 'string') || (typeof value === 'string' && !/^\d+$/.test(value))) {
    throw new UploadError(label + '必须是非负整数');
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new UploadError(label + '必须是非负整数');
  }
  return parsed;
}

export function expiryForDays(days, now = Date.now()) {
  if (days === 0) return null;
  const expiry = now + days * 86400000;
  if (!Number.isSafeInteger(expiry) || expiry > 8640000000000000) {
    throw new UploadError('有效天数过大');
  }
  return new Date(expiry).toISOString();
}

// Limit actual bytes even when the sender omits Content-Length.
async function limitedBody(request, limit) {
  const declared = request.headers.get('content-length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > limit)) {
    throw new UploadError('请求体过大', 413);
  }
  if (!request.body) throw new UploadError('缺少请求体');
  let bytes = 0;
  let exceeded = false;
  const stream = request.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      if (bytes > limit) {
        exceeded = true;
        controller.error(new Error('Request body limit exceeded'));
        return;
      }
      controller.enqueue(chunk);
    }
  }));
  const response = new Response(stream, {
    headers: { 'Content-Type': request.headers.get('content-type') || '' }
  });
  try {
    const contentType = request.headers.get('content-type') || '';
    return /^application\/json(?:\s*;|$)/i.test(contentType)
      ? await response.json()
      : await response.formData();
  } catch {
    if (exceeded) throw new UploadError('请求体过大', 413);
    throw new UploadError('请求数据格式不正确');
  }
}

export async function readTicketRequest(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) {
    throw new UploadError('需要 application/json');
  }
  const body = await limitedBody(request, 1024);
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(key => !['size', 'days', 'maxDownloads'].includes(key))) {
    throw new UploadError('无效上传设置');
  }
  return body;
}

export async function readUploadForm(request, maxSize, admin = false) {
  if (!/^multipart\/form-data\s*;/i.test(request.headers.get('content-type') || '')) {
    throw new UploadError('需要 multipart/form-data');
  }
  const form = await limitedBody(request, maxSize + MULTIPART_OVERHEAD);
  const allowed = new Set(admin ? ['file', 'days', 'maxDownloads', 'admin'] : ['file']);
  for (const key of form.keys()) {
    if (!allowed.has(key) || form.getAll(key).length !== 1) {
      throw new UploadError('存在无效或重复的上传字段');
    }
  }
  const file = form.get('file');
  if (!file || typeof file === 'string' || file.size === 0) {
    throw new UploadError('请选择非空文件');
  }
  if (file.size > maxSize) {
    throw new UploadError('文件过大，最大 ' + Math.floor(maxSize / 1048576) + ' MB', 413);
  }
  if (admin && form.has('admin') && form.get('admin') !== '1') {
    throw new UploadError('无效管理上传参数');
  }
  return { file, form };
}

