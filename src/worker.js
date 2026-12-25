import { create1017Key, AuthError } from "./1017k.js";
import accountUI from "./assets/1017k-ui.js";

/**
 * Cloudflare Temp File Share
 * Workers + R2 + KV
 * Public: max 10 files / 100MB / 7 days / 10 downloads
 * Admin: no limits (still subject to CF free 100MB body)
 */

const HTML_PUBLIC = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>临时文件分享</title>
  <script type="module" src="/assets/1017k-ui.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    :root { color-scheme: dark; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #0a0a0a;
      color: #f2f2f2;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .container { width: 100%; max-width: 460px; }
    .card {
      width: 100%;
      background: #111;
      border: 1px solid #242424;
      border-radius: 12px;
      padding: 28px;
    }
    h1 { color:#f5f5f5; margin-bottom:24px; font-size:22px; font-weight:600; }
    label { display:block; margin-bottom:7px; color:#a8a8a8; font-size:13px; }
    input[type=file], select {
      width:100%; padding:11px 12px; border:1px solid #303030; border-radius:7px;
      background:#0b0b0b; color:#f2f2f2; font-size:14px; margin-bottom:18px;
    }
    input[type=file] { padding:9px; }
    .row { display:flex; gap:12px; }
    .row > div { flex:1; }
    button {
      width:100%; padding:11px; background:#f2f2f2; color:#111; border:0; border-radius:7px;
      font-size:14px; font-weight:600; cursor:pointer;
    }
    button:hover:not(:disabled) { background:#dcdcdc; }
    button:disabled { opacity:.5; cursor:not-allowed; }
    .result { margin-top:18px; padding:14px; background:#171717; border:1px solid #292929; border-radius:7px; display:none; word-break:break-all; }
    .result.show { display:block; }
    .result a { color:#ddd; }
    .progress { height:4px; background:#242424; border-radius:2px; margin-top:12px; overflow:hidden; display:none; }
    .progress > div { height:100%; background:#f2f2f2; width:0%; transition:width .2s; }
    .hint { font-size:12px; color:#666; margin-top:6px; }
    .err { color:#ff7070; }
    .ok { color:#8fd18f; }
    .admin-link { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; margin-top:20px; padding-top:16px; border-top:1px solid #242424; }
    .admin-link a { color:#777; font-size:13px; text-decoration:none; }
    .admin-link a:hover { color:#ddd; }
  </style>
</head>
<body>
  <div class="container">
    <div class="card">
      <h1>临时文件分享</h1>
    <form id="form">
      <label>文件</label>
      <input type="file" id="file" required />
      <div class="row">
        <div>
          <label>有效期</label>
          <select id="x7k2m9p">
            <option value="a1">1 天</option>
            <option value="e7" selected>7 天</option>
            <option value="z30">30 天</option>
          </select>
        </div>
        <div>
          <label>最大下载次数</label>
          <select id="q4w8n3r">
            <option value="f1">1 次</option>
            <option value="g5">5 次</option>
            <option value="h10" selected>10 次</option>
          </select>
        </div>
      </div>
      <button type="submit" id="btn">上传并生成链接</button>
      <div class="progress" id="prog"><div id="bar"></div></div>
    </form>
    <div class="result" id="result"></div>
    <div class="admin-link">
      <a href="/admin">管理后台</a>
      <key1017-account theme="dark" return-to="/admin"></key1017-account>
    </div>
    </div>
  </div>
  <script>
    (function(){
      const _m = {a1:1,e7:7,z30:30,f1:1,g5:5,h10:10};
      const _k1 = 'x7k2m9p', _k2 = 'q4w8n3r';
      const _enc = (n) => btoa(String(n * 17 + 93)).replace(/=+$/,'');
      const form = document.getElementById('form');
      const fileInput = document.getElementById('file');
      const btn = document.getElementById('btn');
      const result = document.getElementById('result');
      const prog = document.getElementById('prog');
      const bar = document.getElementById('bar');

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const file = fileInput.files[0];
        if (!file) return;
        if (file.size > 104857600) {
          result.className = 'result show err';
          result.textContent = '文件超过 100MB 限制';
          return;
        }
        const v1 = document.getElementById(_k1).value;
        const v2 = document.getElementById(_k2).value;
        const days = _m[v1] || 1;
        const maxdl = _m[v2] || 10;

        btn.disabled = true;
        prog.style.display = 'block';
        bar.style.width = '0%';
        result.className = 'result';
        result.innerHTML = '';

        const fd = new FormData();
        fd.append('file', file);
        // 混淆字段名 + 编码值，服务端只认这些，忽略明文 days/maxDownloads
        fd.append('z9f3k7x', _enc(days));
        fd.append('p2m8q5w', _enc(maxdl));
        fd.append('t6h1v4', Date.now().toString(36));

        try {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', '/api/upload');
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) bar.style.width = Math.round(ev.loaded / ev.total * 100) + '%';
          };
          const res = await new Promise((resolve, reject) => {
            xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
            xhr.onerror = () => reject(new Error('网络错误'));
            xhr.send(fd);
          });
          const data = JSON.parse(res.body);
          if (res.status !== 200) throw new Error(data.error || '上传失败');
          result.className = 'result show ok';
          result.innerHTML = \`链接已生成（\${data.expiresAt} 前有效，最多 \${data.maxDownloads} 次）<br><a href="\${data.url}" target="_blank">\${data.url}</a><br><button type="button" style="margin-top:0.75rem;width:auto;padding:0.4rem 0.8rem" onclick="navigator.clipboard.writeText('\${data.url}')">复制链接</button>\`;
        } catch (err) {
          result.className = 'result show err';
          result.textContent = err.message || '上传失败';
        } finally {
          btn.disabled = false;
          setTimeout(() => { prog.style.display = 'none'; }, 500);
        }
      });
    })();
  </script>
</body>
</html>`;

const HTML_ADMIN = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>管理后台</title>
  <script type="module" src="/assets/1017k-ui.js"></script>
  <style>
    :root { --bg:#000; --card:#0b0b0b; --text:#f2f2f2; --muted:#8a8a8a; --accent:#fff; --border:#202020; --ok:#3dd68c; --err:#ff6b6b; --danger:#e74c3c; --input:#0e1117; }
    * { box-sizing: border-box; margin:0; padding:0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background:#0a0a0a; color:#e8e8e8; min-height:100vh; padding:24px; }
    .wrap { max-width:900px; margin:0 auto; }
    h1 { font-size:1.35rem; font-weight:650; letter-spacing:-0.02em; }
    .sub { color:var(--muted); font-size:0.85rem; margin-top:0.2rem; }
    .card { background:#111; border:1px solid #242424; border-radius:12px; padding:24px; margin-bottom:18px; }
    label { display:block; font-size:0.8rem; color:var(--muted); margin-bottom:0.35rem; }
    input, select { width:100%; padding:0.55rem 0.7rem; border-radius:9px; border:1px solid var(--border); background:var(--input); color:var(--text); margin-bottom:0.75rem; font-size:0.9rem; outline:none; }
    input:focus, select:focus { border-color:var(--accent); }
    button, .btn { padding:0.55rem 0.95rem; border:none; border-radius:9px; background:var(--accent); color:#000; font-weight:600; cursor:pointer; font-size:0.875rem; transition:filter .15s; }
    button:hover:not(:disabled) { filter:brightness(1.08); }
    button:disabled { opacity:0.5; cursor:not-allowed; }
    button.danger { background:var(--danger); }
    button.ghost { background:transparent; border:1px solid var(--border); color:var(--muted); }
    button.ghost:hover { color:var(--text); border-color:#3a4150; }
    .row { display:flex; gap:0.75rem; flex-wrap:wrap; }
    .row > div { flex:1; min-width:130px; }
    .tabs { display:flex; gap:0.4rem; margin-bottom:0.9rem; background:var(--card); border:1px solid var(--border); border-radius:11px; padding:0.3rem; }
    .tabs button { flex:1; background:transparent; border:none; color:var(--muted); padding:0.5rem; border-radius:8px; font-weight:500; }
    .tabs button.active { background:var(--accent); color:#000; }
    .result { margin-top:0.9rem; padding:0.8rem; background:var(--input); border-radius:9px; border:1px solid var(--border); display:none; word-break:break-all; font-size:0.875rem; }
    .result.show { display:block; }
    .result a { color:var(--accent); }
    .progress { height:3px; background:var(--border); border-radius:2px; margin-top:0.7rem; overflow:hidden; display:none; }
    .progress > div { height:100%; background:var(--accent); width:0%; transition:width .15s; }
    .err { color:var(--err); } .ok { color:var(--ok); }
    table { width:100%; border-collapse:collapse; font-size:0.84rem; }
    th, td { text-align:left; padding:0.65rem 0.45rem; border-bottom:1px solid var(--border); vertical-align:middle; }
    th { color:var(--muted); font-weight:500; font-size:0.75rem; text-transform:uppercase; letter-spacing:0.03em; }
    .actions { display:flex; gap:0.3rem; flex-wrap:wrap; }
    .actions button { padding:0.28rem 0.5rem; font-size:0.72rem; width:auto; }
    .meta { color:var(--muted); font-size:0.72rem; }
    .empty { color:var(--muted); text-align:center; padding:2rem 1rem; font-size:0.9rem; }
    .topbar { display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:0.6rem; }
    .topbar a { color:var(--muted); font-size:0.85rem; text-decoration:none; }
    .topbar a:hover { color:var(--text); }
    .modal-bg { position:fixed; inset:0; background:rgba(0,0,0,.55); display:none; align-items:center; justify-content:center; z-index:50; padding:1rem; }
    .modal-bg.show { display:flex; }
    .modal { background:var(--card); border:1px solid var(--border); border-radius:14px; padding:1.25rem; width:100%; max-width:380px; }
    .modal h3 { font-size:1.05rem; margin-bottom:0.9rem; }
    .modal .actions { margin-top:0.5rem; justify-content:flex-end; gap:0.5rem; }
    .modal .actions button { padding:0.45rem 0.9rem; font-size:0.85rem; }
    .fname { font-weight:500; max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    @media (max-width:600px) {
      .fname { max-width:120px; }
      th:nth-child(2), td:nth-child(2) { display:none; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div id="mainBox">
      <div class="topbar">
        <div>
          <h1>管理后台</h1>
          
        </div>
        <div style="display:flex;gap:0.5rem;align-items:center">
          <a href="/">← 前台</a>
          <key1017-account theme="dark" return-to="/admin"></key1017-account>
        </div>
      </div>

      <div class="tabs">
        <button type="button" class="active" data-tab="list">文件管理</button>
        <button type="button" data-tab="upload">上传</button>
      </div>

      <div id="tab-list" class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.7rem">
          <span class="meta" id="listCount">加载中…</span>
          <button type="button" class="ghost" id="refreshBtn" style="width:auto;padding:0.3rem 0.65rem;font-size:0.78rem">刷新</button>
        </div>
        <div style="overflow-x:auto">
          <table>
            <thead>
              <tr>
                <th>文件</th>
                <th>大小</th>
                <th>下载</th>
                <th>过期</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody id="listBody"></tbody>
          </table>
        </div>
        <div class="empty" id="listEmpty" style="display:none">暂无文件</div>
      </div>

      <div id="tab-upload" class="card" style="display:none">
        <form id="form">
          <label>选择文件</label>
          <input type="file" id="file" required />
          <div class="row">
            <div>
              <label>有效期（天）</label>
              <input type="number" id="days" min="0" value="30" />
            </div>
            <div>
              <label>最大下载次数</label>
              <input type="number" id="maxdl" min="0" value="0" />
            </div>
          </div>
          <button type="submit" id="btn" style="width:100%">上传</button>
          <div class="progress" id="prog"><div id="bar"></div></div>
        </form>
        <div class="result" id="result"></div>
      </div>
    </div>
  </div>

  <div class="modal-bg" id="editModal">
    <div class="modal">
      <h3>编辑文件</h3>
      <p class="meta" id="editName" style="margin-bottom:0.85rem"></p>
      <form id="editForm">
        <input type="hidden" id="editId" />
        <label>有效天数</label>
        <input type="number" id="editDays" min="0" value="0" />
        <label>最大下载次数</label>
        <input type="number" id="editMax" min="0" value="0" />
        <label>已下载次数</label>
        <input type="number" id="editDl" min="0" value="0" />
        <div class="actions">
          <button type="button" class="ghost" id="editCancel">取消</button>
          <button type="submit">保存</button>
        </div>
      </form>
    </div>
  </div>

  <script>
    const editModal = document.getElementById('editModal');
    try { localStorage.removeItem('admin_token'); } catch {}

    function errorMessage(data, fallback) {
      return typeof data.error === 'string' ? data.error : data.error?.message || fallback;
    }

    async function csrfToken() {
      const response = await fetch('/auth/csrf', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(errorMessage(data, '身份验证失败'));
      return data.data.csrfToken;
    }

    async function authenticatedPost(path, body) {
      const headers = { 'X-CSRF-Token': await csrfToken() };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const response = await fetch(path, {
        method: 'POST', headers,
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(errorMessage(data, '操作失败'));
      return data;
    }

    function switchTab(name) {
      document.querySelectorAll('.tabs button').forEach(b => {
        b.classList.toggle('active', b.dataset.tab === name);
      });
      document.getElementById('tab-list').style.display = name === 'list' ? 'block' : 'none';
      document.getElementById('tab-upload').style.display = name === 'upload' ? 'block' : 'none';
      if (name === 'list') loadList();
    }
    document.querySelectorAll('.tabs button').forEach(btn => {
      btn.onclick = () => switchTab(btn.dataset.tab);
    });

    function fmtSize(n) {
      if (n < 1024) return n + ' B';
      if (n < 1048576) return (n/1024).toFixed(1) + ' KB';
      return (n/1048576).toFixed(2) + ' MB';
    }
    function fmtTime(iso) {
      if (!iso) return '永不';
      const d = new Date(iso);
      if (d.getTime() < Date.now()) return '已过期';
      return d.toLocaleString('zh-CN', { month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' });
    }
    function escapeHtml(s) {
      return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    async function loadList() {
      const body = document.getElementById('listBody');
      const empty = document.getElementById('listEmpty');
      const count = document.getElementById('listCount');
      body.innerHTML = '';
      empty.style.display = 'none';
      count.textContent = '加载中…';
      try {
        const r = await fetch('/api/admin/list', { cache: 'no-store' });
        const d = await r.json();
        if (!r.ok) throw new Error(errorMessage(d, '加载失败'));
        const files = d.files || [];
        count.textContent = '共 ' + files.length + ' 个文件';
        if (!files.length) { empty.style.display = 'block'; return; }
        files.forEach(f => {
          const tr = document.createElement('tr');
          const rem = f.maxDownloads === 0 ? (f.downloads + '/∞') : (f.downloads + '/' + f.maxDownloads);
          tr.innerHTML =
            '<td><div class="fname" title="' + escapeHtml(f.filename) + '">' + escapeHtml(f.filename) + '</div><div class="meta">' + f.id + '</div></td>' +
            '<td>' + fmtSize(f.size) + '</td>' +
            '<td>' + rem + '</td>' +
            '<td class="meta">' + fmtTime(f.expiresAt) + '</td>' +
            '<td class="actions">' +
            '<button type="button" class="ghost" data-edit>编辑</button>' +
            '<button type="button" class="ghost" data-copy="' + f.url + '">复制</button>' +
            '<button type="button" class="danger" data-del="' + f.id + '">删除</button>' +
            '</td>';
          tr.querySelector('[data-edit]').onclick = () => openEdit(f);
          tr.querySelector('[data-copy]').onclick = () => navigator.clipboard.writeText(f.url);
          tr.querySelector('[data-del]').onclick = () => delFile(f.id);
          body.appendChild(tr);
        });
      } catch (e) {
        count.textContent = e.message || '加载失败';
      }
    }

    function openEdit(f) {
      document.getElementById('editId').value = f.id;
      document.getElementById('editName').textContent = f.filename + ' · ' + f.id;
      let daysLeft = 0;
      if (f.expiresAt) {
        const ms = new Date(f.expiresAt).getTime() - Date.now();
        daysLeft = Math.max(0, Math.ceil(ms / 86400000));
      }
      document.getElementById('editDays').value = f.expiresAt ? daysLeft : 0;
      document.getElementById('editMax').value = f.maxDownloads;
      document.getElementById('editDl').value = f.downloads || 0;
      editModal.classList.add('show');
      document.getElementById('editDays').focus();
    }

    document.getElementById('editCancel').onclick = () => editModal.classList.remove('show');
    editModal.addEventListener('click', (e) => { if (e.target === editModal) editModal.classList.remove('show'); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && editModal.classList.contains('show')) editModal.classList.remove('show');
    });

    document.getElementById('editForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('editId').value;
      const days = parseInt(document.getElementById('editDays').value, 10);
      const maxDownloads = parseInt(document.getElementById('editMax').value, 10);
      const downloads = parseInt(document.getElementById('editDl').value, 10);
      try {
        await authenticatedPost('/api/admin/update', {
          id, days: isNaN(days) ? 0 : days,
          maxDownloads: isNaN(maxDownloads) ? 0 : maxDownloads,
          downloads: isNaN(downloads) ? 0 : downloads
        });
        editModal.classList.remove('show');
        loadList();
      } catch (error) {
        alert(error.message);
      }
    });

    async function delFile(id) {
      if (!confirm('确定删除此文件？')) return;
      try {
        await authenticatedPost('/api/admin/delete', { id });
        loadList();
      } catch (error) {
        alert(error.message);
      }
    }

    document.getElementById('refreshBtn').onclick = loadList;

    document.getElementById('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const file = document.getElementById('file').files[0];
      if (!file) return;
      if (file.size > 104857600) { alert('超过 100MB'); return; }
      const days = parseInt(document.getElementById('days').value) || 0;
      const maxdl = parseInt(document.getElementById('maxdl').value) || 0;
      const btn = document.getElementById('btn');
      const result = document.getElementById('result');
      const prog = document.getElementById('prog');
      const bar = document.getElementById('bar');
      btn.disabled = true; prog.style.display='block'; bar.style.width='0%'; result.className='result';

      const fd = new FormData();
      fd.append('file', file);
      fd.append('days', days);
      fd.append('maxDownloads', maxdl);
      fd.append('admin', '1');

      try {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/upload');
        xhr.setRequestHeader('X-CSRF-Token', await csrfToken());
        xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) bar.style.width = Math.round(ev.loaded/ev.total*100)+'%'; };
        const res = await new Promise((resolve, reject) => {
          xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
          xhr.onerror = () => reject(new Error('网络错误'));
          xhr.send(fd);
        });
        const data = JSON.parse(res.body);
        if (res.status !== 200) throw new Error(errorMessage(data, '失败'));
        result.className = 'result show ok';
        result.innerHTML = '成功<br><a href="' + data.url + '" target="_blank">' + data.url + '</a><br>过期: ' + (data.expiresAt || '永不') + ' · 次数: ' + (data.maxDownloads || '无限');
        document.getElementById('file').value = '';
      } catch (err) {
        result.className = 'result show err';
        result.textContent = err.message;
      } finally {
        btn.disabled = false;
        setTimeout(() => prog.style.display='none', 400);
      }
    });
    loadList();
  </script>
</body>
</html>`;

const HTML_SIGNED_OUT = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>已退出 · 临时文件分享</title>
  <script type="module" src="/assets/1017k-ui.js"></script>
  <style>
    :root { color-scheme: dark; }
    body { margin:0; font:16px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; background:#0a0a0a; color:#f2f2f2; min-height:100vh; display:grid; place-items:center; padding:20px; box-sizing:border-box; }
    main { max-width:420px; background:#111; border:1px solid #242424; padding:28px; border-radius:12px; }
    h1 { font-size:22px; margin:0 0 24px; }
    nav { display:flex; flex-wrap:wrap; align-items:center; gap:16px; }
    a { color:#ddd; }
  </style>
</head>
<body>
  <main>
    <h1>已退出临时文件分享</h1>
    <nav>
      <a href="/">返回前台</a>
      <key1017-login-button theme="dark" return-to="/admin"></key1017-login-button>
    </nav>
  </main>
</body>
</html>`;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' },
  });
}

function randomId(len = 12) {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join('');
}

function authUnavailable() {
  return json({ error: '1017K 认证服务暂不可用' }, 503);
}

async function requireAdmin(request, env, mode = 'api') {
  try {
    const key = create1017Key(env);
    const guard = await key.requireUser(request, { role: 'admin', mode });
    if (!guard.ok) return guard.response;
    if (request.method !== 'GET' && !(await key.verifyCsrf(request))) {
      return key.errorResponse(new AuthError('forbidden'));
    }
    return null;
  } catch {
    return authUnavailable();
  }
}

export default {
  async fetch(request, env, ctx) {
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

    // CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        },
      });
    }

    // The same-origin account component is shipped with the matching server SDK.
    if (path === '/assets/1017k-ui.js' && request.method === 'GET') {
      return new Response(accountUI, {
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-cache',
        },
      });
    }

    // Pages
    if (path === '/signed-out' && request.method === 'GET') {
      return new Response(HTML_SIGNED_OUT, {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    if (path === '/' || path === '') {
      return new Response(HTML_PUBLIC, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    if (path === '/admin' && request.method === 'GET') {
      const denied = await requireAdmin(request, env, 'page');
      if (denied) return denied;
      return new Response(HTML_ADMIN, {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }

    // Download
    if (path.startsWith('/d/') && request.method === 'GET') {
      return handleDownload(request, env, path.slice(3));
    }

    // API
    if (path === '/api/upload' && request.method === 'POST') {
      return handleUpload(request, env);
    }

    if (path === '/api/admin/list' && request.method === 'GET') {
      const denied = await requireAdmin(request, env);
      if (denied) return denied;
      return handleAdminList(request, env);
    }
    if (path === '/api/admin/delete' && request.method === 'POST') {
      const denied = await requireAdmin(request, env);
      if (denied) return denied;
      return handleAdminDelete(request, env);
    }
    if (path === '/api/admin/update' && request.method === 'POST') {
      const denied = await requireAdmin(request, env);
      if (denied) return denied;
      return handleAdminUpdate(request, env);
    }
    if (path === '/api/info' && request.method === 'GET') {
      const id = url.searchParams.get('id');
      if (!id) return json({ error: 'missing id' }, 400);
      const meta = await env.FILES.get(`file:${id}`, 'json');
      if (!meta) return json({ error: 'not found' }, 404);
      return json({
        filename: meta.filename,
        size: meta.size,
        expiresAt: meta.expiresAt,
        maxDownloads: meta.maxDownloads,
        downloads: meta.downloads,
        remaining: meta.maxDownloads === 0 ? null : Math.max(0, meta.maxDownloads - meta.downloads),
      });
    }

    return new Response('Not Found', { status: 404 });
  },

  // Cron cleanup
  async scheduled(event, env, ctx) {
    const list = await env.FILES.list({ prefix: 'file:' });
    const now = Date.now();
    for (const key of list.keys) {
      const meta = await env.FILES.get(key.name, 'json');
      if (!meta) continue;
      if (meta.expiresAt && new Date(meta.expiresAt).getTime() < now) {
        await env.BUCKET.delete(`files/${meta.id}`);
        await env.FILES.delete(key.name);
      }
    }
  },
};

async function handleAdminList(request, env) {
  try {
    const list = await env.FILES.list({ prefix: 'file:' });
    const origin = new URL(request.url).origin;
    const files = [];
    for (const key of list.keys) {
      const meta = await env.FILES.get(key.name, 'json');
      if (!meta) continue;
      // skip expired
      if (meta.expiresAt && new Date(meta.expiresAt).getTime() < Date.now()) continue;
      files.push({
        id: meta.id,
        filename: meta.filename,
        size: meta.size,
        createdAt: meta.createdAt,
        expiresAt: meta.expiresAt,
        maxDownloads: meta.maxDownloads,
        downloads: meta.downloads || 0,
        isAdmin: !!meta.isAdmin,
        url: `${origin}/d/${meta.id}`,
      });
    }
    // newest first
    files.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return json({ files });
  } catch (err) {
    return json({ error: err.message || '列表失败' }, 500);
  }
}

async function handleAdminDelete(request, env) {
  try {
    const { id } = await request.json();
    if (!id || !/^[a-zA-Z0-9]+$/.test(id)) {
      return json({ error: '无效 id' }, 400);
    }
    await env.BUCKET.delete(`files/${id}`);
    await env.FILES.delete(`file:${id}`);
    return json({ ok: true });
  } catch (err) {
    return json({ error: err.message || '删除失败' }, 500);
  }
}

async function handleAdminUpdate(request, env) {
  try {
    const body = await request.json();
    const { id } = body;
    if (!id || !/^[a-zA-Z0-9]+$/.test(id)) {
      return json({ error: '无效 id' }, 400);
    }
    const meta = await env.FILES.get(`file:${id}`, 'json');
    if (!meta) return json({ error: '文件不存在' }, 404);

    let days = parseInt(body.days, 10);
    let maxDownloads = parseInt(body.maxDownloads, 10);
    let downloads = parseInt(body.downloads, 10);
    if (isNaN(days) || days < 0) days = 0;
    if (isNaN(maxDownloads) || maxDownloads < 0) maxDownloads = 0;
    if (isNaN(downloads) || downloads < 0) downloads = 0;

    if (days > 0) {
      const d = new Date();
      d.setDate(d.getDate() + days);
      meta.expiresAt = d.toISOString();
    } else {
      meta.expiresAt = null;
    }
    meta.maxDownloads = maxDownloads;
    meta.downloads = downloads;

    const ttl = days > 0 ? days * 86400 + 3600 : undefined;
    await env.FILES.put(`file:${id}`, JSON.stringify(meta), { expirationTtl: ttl });
    return json({ ok: true, meta });
  } catch (err) {
    return json({ error: err.message || '更新失败' }, 500);
  }
}

async function handleUpload(request, env) {
  try {
    const contentType = request.headers.get('content-type') || '';
    if (!contentType.includes('multipart/form-data')) {
      return json({ error: '需要 multipart/form-data' }, 400);
    }

    const form = await request.formData();
    const file = form.get('file');
    if (!file || typeof file === 'string' || !file.size) {
      return json({ error: '未选择文件' }, 400);
    }

    const isAdmin = form.get('admin') === '1';
    if (isAdmin) {
      const denied = await requireAdmin(request, env);
      if (denied) return denied;
    }

    const maxSize = parseInt(env.MAX_FILE_SIZE || '104857600', 10);
    if (file.size > maxSize) {
      return json({ error: `文件过大，最大 ${Math.floor(maxSize / 1048576)}MB` }, 413);
    }

    // 解码混淆参数：z9f3k7x = days, p2m8q5w = maxDownloads
    // 编码规则: btoa(String(n * 17 + 93)) 去尾部 =
    function decObf(s) {
      if (!s || typeof s !== 'string') return null;
      try {
        const raw = atob(s);
        const n = (parseInt(raw, 10) - 93) / 17;
        if (!Number.isInteger(n) || n < 0) return null;
        return n;
      } catch {
        return null;
      }
    }

    let days, maxDownloads;

    if (!isAdmin) {
      const publicMaxFiles = parseInt(env.PUBLIC_MAX_FILES || '10', 10);
      const list = await env.FILES.list({ prefix: 'file:' });
      let publicFileCount = 0;
      for (const key of list.keys) {
        const meta = await env.FILES.get(key.name, 'json');
        if (!meta) continue;
        if (meta.expiresAt && new Date(meta.expiresAt).getTime() < Date.now()) continue;
        if (meta.isAdmin !== true) publicFileCount++;
        if (publicFileCount >= publicMaxFiles) {
          return json({ error: `公开文件最多 ${publicMaxFiles} 个` }, 429);
        }
      }
    }

    if (isAdmin) {
      // 后台：明文 days / maxDownloads，0 = 无限制
      days = parseInt(form.get('days') || '0', 10);
      maxDownloads = parseInt(form.get('maxDownloads') || '0', 10);
      if (isNaN(days) || days < 0) days = 0;
      if (isNaN(maxDownloads) || maxDownloads < 0) maxDownloads = 0;
    } else {
      // 前台：只认混淆字段，忽略明文 days/maxDownloads，防止绕过
      const publicMaxDays = parseInt(env.PUBLIC_MAX_DAYS || '30', 10);
      const publicMaxDl = parseInt(env.PUBLIC_MAX_DOWNLOADS || '10', 10);
      const allowedDays = new Set([1, 7, 30]);
      const allowedDl = new Set([1, 5, 10]);

      days = decObf(form.get('z9f3k7x'));
      maxDownloads = decObf(form.get('p2m8q5w'));

      if (days === null || !allowedDays.has(days)) days = 1;
      if (maxDownloads === null || !allowedDl.has(maxDownloads)) maxDownloads = 10;

      days = Math.min(publicMaxDays, Math.max(1, days));
      maxDownloads = Math.min(publicMaxDl, Math.max(1, maxDownloads));
    }

    const id = randomId(12);
    const key = `files/${id}`;
    const filename = file.name || 'file';
    const contentTypeFile = file.type || 'application/octet-stream';

    await env.BUCKET.put(key, file.stream(), {
      httpMetadata: {
        contentType: contentTypeFile,
        contentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      },
      customMetadata: {
        filename,
        id,
      },
    });

    let expiresAt = null;
    if (days > 0) {
      const d = new Date();
      d.setDate(d.getDate() + days);
      expiresAt = d.toISOString();
    }

    const meta = {
      id,
      filename,
      size: file.size,
      contentType: contentTypeFile,
      createdAt: new Date().toISOString(),
      expiresAt,
      maxDownloads,
      downloads: 0,
      public: !isAdmin,
      isAdmin: !!isAdmin,
    };

    await env.FILES.put(`file:${id}`, JSON.stringify(meta), {
      expirationTtl: days > 0 ? days * 86400 + 3600 : undefined, // KV auto expire a bit later
    });

    const origin = new URL(request.url).origin;
    const shareUrl = `${origin}/d/${id}`;

    return json({
      id,
      url: shareUrl,
      filename,
      size: file.size,
      expiresAt: expiresAt || null,
      maxDownloads: maxDownloads || null,
    });
  } catch (err) {
    console.error(err);
    return json({ error: err.message || '上传失败' }, 500);
  }
}

async function handleDownload(request, env, id) {
  if (!/^[a-zA-Z0-9]+$/.test(id)) {
    return new Response('Invalid id', { status: 400 });
  }

  const metaKey = `file:${id}`;
  const meta = await env.FILES.get(metaKey, 'json');
  if (!meta) {
    return new Response('链接不存在或已失效', { status: 404 });
  }

  // check expiry
  if (meta.expiresAt && new Date(meta.expiresAt).getTime() < Date.now()) {
    await env.BUCKET.delete(`files/${id}`);
    await env.FILES.delete(metaKey);
    return new Response('链接已过期', { status: 410 });
  }

  // check download count
  if (meta.maxDownloads > 0 && meta.downloads >= meta.maxDownloads) {
    await env.BUCKET.delete(`files/${id}`);
    await env.FILES.delete(metaKey);
    return new Response('下载次数已用尽', { status: 410 });
  }

  const obj = await env.BUCKET.get(`files/${id}`);
  if (!obj) {
    await env.FILES.delete(metaKey);
    return new Response('文件不存在', { status: 404 });
  }

  // increment download count (best-effort)
  meta.downloads = (meta.downloads || 0) + 1;
  const remainingTtl = meta.expiresAt
    ? Math.max(60, Math.floor((new Date(meta.expiresAt).getTime() - Date.now()) / 1000) + 3600)
    : undefined;
  await env.FILES.put(metaKey, JSON.stringify(meta), { expirationTtl: remainingTtl });

  // if this was the last allowed download, schedule cleanup
  if (meta.maxDownloads > 0 && meta.downloads >= meta.maxDownloads) {
    // delete after response
    // (we already served the file)
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('Cache-Control', 'no-store');
  // force download name
  if (meta.filename) {
    headers.set('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(meta.filename)}`);
  }

  return new Response(obj.body, { headers });
}
