// Visual tokens match the 1017K account component and integration demo.
const styles = `
:root {
  color-scheme: light dark;
  --font: -apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", "Segoe UI", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", system-ui, sans-serif;
  --page: light-dark(#f2f2f7, #151517);
  --card: light-dark(#fff, #232326);
  --block: light-dark(#f5f5fa, #2e2e32);
  --fg: light-dark(#1c1c1e, #f5f5f7);
  --sub: light-dark(#66666e, #b1b1ba);
  --line: light-dark(#e3e3ea, #3b3b40);
  --tint: light-dark(#e7f1ff, #163c61);
  --hot: light-dark(#005ebd, #78b8ff);
  --primary: light-dark(#006bdc, #0a84ff);
  --primary-ink: light-dark(#fff, #0c1928);
  --danger: light-dark(#b81f33, #ff8290);
  --success: light-dark(#176b42, #83d9a5);
  --shadow: 0 6px 24px light-dark(#22223a0b, #00000026);
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; min-height: 100dvh; background: var(--page); color: var(--fg); font: 15px/1.55 var(--font); font-kerning: normal; }
h1, h2, h3, p { margin: 0; }
h1 { font-size: clamp(28px, 4vw, 40px); line-height: 1.24; letter-spacing: -.025em; }
h2 { font-size: 20px; line-height: 1.35; }
h3 { font-size: 17px; }
p, .muted, .hint { color: var(--sub); }
.hint { font-size: 13px; }
a { color: var(--hot); text-decoration: none; }
a:hover { text-decoration: underline; }
:focus-visible { outline: 2px solid var(--hot); outline-offset: 3px; }
header { width: min(1120px, calc(100% - 24px)); min-height: 68px; margin: 14px auto 0; padding: 9px 16px; border: 1px solid var(--line); border-radius: 36px; background: color-mix(in srgb, var(--card) 88%, transparent); backdrop-filter: blur(24px) saturate(170%); display: flex; align-items: center; gap: 12px; }
.brand { display: flex; align-items: center; gap: 10px; font-size: 18px; color: var(--fg); font-weight: 700; white-space: nowrap; }
.brand:hover { text-decoration: none; }
.mark { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 12px; background: linear-gradient(145deg,#61adff,#0069dc); color: white; flex: none; }
.mark svg { width: 22px; height: 22px; }
.nav { display: flex; gap: 4px; margin-left: auto; align-items: center; }
.nav a { white-space: nowrap; color: var(--sub); padding: 9px 14px; border-radius: 100px; font-size: 14px; font-weight: 600; }
.nav a[aria-current="page"] { background: var(--tint); color: var(--hot); }
.nav a:hover { text-decoration: none; background: var(--block); }
key1017-account { flex: none; }
main { width: min(1080px, calc(100% - 32px)); margin: 0 auto; padding: clamp(32px, 6vh, 66px) 0 56px; }
main.public { width: min(660px, calc(100% - 32px)); }
.intro { margin-bottom: 24px; }
.intro p { margin-top: 9px; font-size: 15px; }
.card { min-width: 0; background: var(--card); border: 1px solid var(--line); border-radius: 26px; padding: clamp(18px, 4vw, 30px); box-shadow: var(--shadow); }
form { display: grid; gap: 20px; }
.field { display: grid; gap: 7px; min-width: 0; }
label, legend { font-weight: 600; font-size: 14px; }
input:not([type=file]):not([type=checkbox]), select { width: 100%; min-width: 0; min-height: 48px; padding: 11px 14px; border: 1px solid var(--line); border-radius: 14px; background: var(--block); color: var(--fg); font: inherit; }
input::placeholder { color: var(--sub); opacity: .85; }
input:focus, select:focus { border-color: var(--hot); outline: 2px solid var(--hot); outline-offset: 0; }
button, .button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 10px 18px; border: 1px solid transparent; border-radius: 100px; font: 600 14px/1.4 var(--font); color: var(--fg); background: var(--block); cursor: pointer; text-align: center; white-space: nowrap; transition: background .16s, transform .16s; text-decoration: none; }
button:hover, .button:hover { filter: brightness(.97); text-decoration: none; }
button:active:not(:disabled), .button:active { transform: scale(.98); }
button:disabled { opacity: .55; cursor: not-allowed; }
.primary { background: var(--primary); color: var(--primary-ink); }
.secondary { background: var(--tint); color: var(--hot); }
.ghost { background: transparent; border-color: var(--line); }
.danger { color: var(--danger); background: transparent; }
.danger:hover { background: var(--block); }
.wide { width: 100%; min-height: 50px; font-size: 15px; }
.fields { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 16px; }
.row, .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.input-row { display: flex; align-items: stretch; gap: 8px; }
.input-row input { flex: 1; }
.error { color: var(--danger); background: light-dark(#fce9ed,#482830); border-radius: 14px; padding: 11px 14px; overflow-wrap: anywhere; font-size: 14px; }
.result { display: grid; gap: 11px; margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--line); }
form[hidden] + .result { margin-top: 0; padding-top: 0; border-top: 0; }
.check { display: flex; align-items: center; gap: 8px; font-weight: 500; }
.check input { width: 18px; height: 18px; accent-color: var(--primary); }
.result h2 { color: var(--success); font-size: 17px; }
.result .link-field { font-size: 15px; color: var(--hot); background: var(--block); }
.result .actions { justify-content: space-between; }
.result .actions > div { display: flex; gap: 8px; flex-wrap: wrap; }
.notice { margin-top: 16px; font-size: 13px; color: var(--sub); }
.toolbar, .heading-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; }
.heading-row { margin-bottom: 24px; }
.heading-row .intro { margin: 0; }
.toolbar { margin-bottom: 20px; }
.toolbar .search { min-width: 0; flex: 1; max-width: 360px; }
.toolbar .actions { margin-left: auto; }
.list-card { padding: 0; overflow: hidden; }
.list-head, .record { display: grid; grid-template-columns: minmax(0, 2fr) minmax(110px, 1fr) minmax(126px, 1fr) 178px; gap: 18px; padding: 16px 24px; align-items: center; }
.list-head { color: var(--sub); font-size: 13px; font-weight: 600; background: var(--block); }
.record + .record, .record:first-child { border-top: 1px solid var(--line); }
.record strong, .record-link { display: block; font-size: 15px; font-weight: 650; overflow-wrap: anywhere; }
.record .meta { color: var(--sub); font-size: 13px; overflow-wrap: anywhere; margin-top: 3px; }
.record .actions { justify-content: flex-start; gap: 4px; }
.record .actions button { padding: 8px 12px; min-height: 44px; }
.record .metric { min-width: 0; font-size: 14px; font-variant-numeric: tabular-nums; }
.metric-label { display: none; }
.empty { text-align: center; padding: 42px 20px; color: var(--sub); }
.empty strong { display: block; margin-bottom: 6px; font-size: 16px; color: var(--fg); }
.status { color: var(--success); font-size: 13px; font-weight: 600; }
.status.invalid { color: var(--danger); }
dialog { width: min(520px, calc(100% - 32px)); max-height: calc(100dvh - 32px); padding: 26px; margin: auto; background: var(--card); color: var(--fg); border: 1px solid var(--line); border-radius: 26px; box-shadow: 0 16px 48px #0003; overflow: auto; }
dialog::backdrop { background: #0006; backdrop-filter: blur(3px); }
dialog h2 { margin-bottom: 8px; }
dialog p { margin-bottom: 20px; overflow-wrap: anywhere; }
dialog form { gap: 15px; }
dialog .actions { justify-content: flex-end; margin-top: 8px; }
dialog .actions button { flex: 1; }
.toast { position: fixed; z-index: 10; bottom: 24px; left: 50%; transform: translateX(-50%); width: max-content; max-width: calc(100% - 32px); padding: 12px 20px; border-radius: 100px; border: 1px solid var(--line); background: var(--card); color: var(--fg); box-shadow: 0 8px 32px #0003; overflow-wrap: anywhere; }
.drop { position: relative; min-height: 142px; display: grid; place-items: center; gap: 4px; align-content: center; text-align: center; padding: 20px; border: 1.5px dashed var(--line); border-radius: 18px; background: var(--block); cursor: pointer; }
.drop:hover, .drop.dragging { border-color: var(--hot); background: var(--tint); }
.drop:focus-within { outline: 2px solid var(--hot); outline-offset: 2px; }
.drop input { position: absolute; inset: 0; opacity: 0; width: 100%; cursor: pointer; }
.drop input:disabled { cursor: not-allowed; }
.drop .symbol { display: grid; place-items: center; width: 42px; height: 42px; background: var(--tint); color: var(--hot); border-radius: 14px; margin-bottom: 4px; }
.drop svg { width: 24px; height: 24px; }
.file-selected { display: flex; gap: 10px; align-items: center; padding: 10px 14px; border-radius: 14px; border: 1px solid var(--line); }
.file-selected > div { min-width: 0; flex: 1; overflow-wrap: anywhere; }
.file-selected button { padding: 6px 12px; }
progress { display: block; width: 100%; height: 8px; accent-color: var(--primary); margin-top: 8px; }
.center { text-align: center; }
.center .actions { justify-content: center; margin-top: 24px; }
@media (max-width: 760px) {
  header { min-height: 58px; flex-wrap: wrap; border-radius: 24px; padding: 8px 10px; gap: 6px; }
  .brand { font-size: 15px; gap: 7px; }
  .mark { width: 32px; height: 32px; border-radius: 10px; }
  .nav a { font-size: 13px; padding: 8px 10px; }
  .list-head { display: none; }
  .record { grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 12px; padding: 18px; }
  .record > :first-child, .record .actions { grid-column: 1 / -1; }
  .record .actions { justify-content: flex-start; }
  .metric-label { display: block; font-size: 12px; color: var(--sub); margin-bottom: 4px; }
  .toolbar .search { max-width: none; flex-basis: 100%; }
  .toolbar .actions { margin-left: 0; }
}
@media (max-width: 440px) {
  header key1017-account { margin-left: auto; }
  header .nav { order: 3; width: 100%; margin-left: 0; justify-content: center; border-top: 1px solid var(--line); padding-top: 5px; }
  header .nav a { flex: 1; text-align: center; }
  .fields { gap: 10px; }
  .card, dialog { border-radius: 22px; }
  .input-row .button, .input-row button { padding: 10px 13px; }
}
@media (prefers-reduced-motion: reduce) { button, .button { transition: none; } }
`;

const icons = {
  link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8M8 17h6"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4"/>'
};
export function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}
export function page({ name, mark, title, admin = false, signedOut = false, content, script = '' }) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${title} · ${name}</title>
<script type="module" src="/assets/1017k-ui.js"></script>
<style>${styles}</style>
</head>
<body>
<header>
  <a class="brand" href="/"><span class="mark">${icon(mark)}</span>${name}</a>
  <nav class="nav" aria-label="应用导航">
    <a href="/" ${!admin && !signedOut ? 'aria-current="page"' : ''}>首页</a>
    <a href="/admin" ${admin ? 'aria-current="page"' : ''}>管理后台</a>
  </nav>
  ${signedOut ? '' : '<key1017-account label="登录" return-to="' + (admin ? '/admin' : '/') + '"></key1017-account>'}
</header>
${content}
<div class="toast" id="toast" role="status" hidden></div>
${script ? '<script>' + script + '</script>' : ''}
</body>
</html>`;
}
export function resultMarkup(id = 'result') {
  return `<section class="result" id="${id}" hidden aria-live="polite">
    <h2>链接已生成</h2>
    <div class="input-row"><input class="link-field" aria-label="分享链接" readonly><button class="secondary" type="button" data-copy>复制链接</button></div>
    <p class="hint" data-meta></p>
    <div class="actions"><button class="ghost" type="button" data-new>继续创建</button><a class="button ghost" data-open target="_blank" rel="noopener noreferrer">打开（计入次数）</a></div>
  </section>`;
}
export function deleteMarkup() {
  return `<dialog id="deleteDialog" aria-labelledby="deleteTitle">
    <h2 id="deleteTitle">确认删除</h2><p id="deleteDescription"></p>
    <div class="error" role="alert" id="deleteError" hidden></div>
    <div class="actions"><button class="ghost" type="button" data-cancel>取消</button><button class="primary" type="button" data-confirm>确认删除</button></div>
  </dialog>`;
}
export function unavailable(name, mark, title, message) {
  return page({ name, mark, title, content: `<main class="public"><section class="card center">
    <h1>${title}</h1><p class="notice">${message}</p>
    <div class="actions"><a href="/" class="button primary">返回首页</a></div>
  </section></main>` });
}
export function signedOut(name, mark) {
  return page({ name, mark, title: '已退出登录', signedOut: true, content: `<main class="public"><section class="card center">
    <h1>已退出登录</h1><p class="notice">您可以通过有效分享链接下载文件，重新登录后可按授权上传。</p>
    <div class="actions"><a href="/" class="button ghost">返回首页</a><key1017-login-button return-to="/" label="重新登录"></key1017-login-button></div>
  </section></main>` });
}

// Runs in the browser. Keep application data in text nodes and input values.
export function client() {
  const $ = (id) => document.getElementById(id);
  let toastTimer;
  function notify(message) {
    const toast = $('toast');
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 3500);
  }
  function showError(element, message = '') {
    element.textContent = message;
    element.hidden = !message;
  }
  function errorMessage(data, fallback) {
    return typeof data?.error === 'string' ? data.error : data?.error?.message || fallback;
  }
  async function request(path, options) {
    const response = await fetch(path, { cache: 'no-store', ...options });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(errorMessage(data, '请求失败，请稍后重试'));
    return data;
  }
  async function csrfToken() {
    const data = await request('/auth/csrf');
    if (!data.data?.csrfToken) throw new Error('无法验证登录状态，请重新登录');
    return data.data.csrfToken;
  }
  async function post(path, body, auth = false) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth) headers['X-CSRF-Token'] = await csrfToken();
    return request(path, { method: 'POST', headers, body: JSON.stringify(body) });
  }
  async function copy(value, input) {
    try {
      await navigator.clipboard.writeText(value);
      notify('已复制到剪贴板');
      return true;
    } catch {
      if (input) { input.focus(); input.select(); }
      notify(input ? '请手动复制已选中的链接' : '复制失败，请重试');
      return false;
    }
  }
  function date(value) {
    return value ? new Date(value).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '永久有效';
  }
  function showResult(element, url, meta, onNew) {
    const input = element.querySelector('input');
    const button = element.querySelector('[data-copy]');
    input.value = url;
    button.textContent = '复制链接';
    button.onclick = async () => {
      button.textContent = await copy(url, input) ? '已复制' : '请手动复制';
    };
    input.onclick = () => input.select();
    element.querySelector('[data-meta]').textContent = meta;
    const open = element.querySelector('[data-open]');
    open.href = url;
    open.title = '打开链接将计入访问或下载次数';
    element.querySelector('[data-new]').onclick = onNew;
    element.hidden = false;
    button.focus();
  }
  function element(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(label, cls, action) {
    const node = element('button', cls, label);
    node.type = 'button';
    node.onclick = action;
    return node;
  }
  function metric(label, value, detail) {
    const node = element('div', 'metric');
    node.append(element('span', 'metric-label', label), element('div', '', value));
    if (detail) node.append(element('div', 'meta', detail));
    return node;
  }
  function deleteDialog(description, action) {
    const dialog = $('deleteDialog'), confirm = dialog.querySelector('[data-confirm]');
    const cancel = dialog.querySelector('[data-cancel]');
    $('deleteDescription').textContent = description;
    showError($('deleteError'));
    cancel.onclick = () => dialog.close();
    confirm.onclick = async () => {
      confirm.disabled = cancel.disabled = true;
      confirm.textContent = '删除中…';
      try {
        await action();
        dialog.close();
        notify('已删除');
      } catch (error) {
        showError($('deleteError'), error.message);
      } finally {
        confirm.disabled = cancel.disabled = false;
        confirm.textContent = '确认删除';
      }
    };
    dialog.oncancel = event => { if (confirm.disabled) event.preventDefault(); };
    dialog.showModal();
    cancel.focus();
  }
  return { $, notify, showError, errorMessage, request, csrfToken, post, copy, date, showResult, element, button, metric, deleteDialog };
}

