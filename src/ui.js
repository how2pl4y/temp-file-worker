import { page, icon, resultMarkup, deleteMarkup, signedOut, unavailable, client } from './ui-shared.js';
import { allowedOptions } from './upload-policy.js';

const name = '临时文件分享';
const mark = 'file';

function publicOptions(allowed, limit, preferred, unit) {
  return allowedOptions(allowed, limit).map(actual => `<option value="${actual}" ${actual === Math.min(preferred, limit) ? 'selected' : ''}>${actual} ${unit}</option>`).join('');
}

function uploadMarkup({ admin, maxSize, maxDays, maxDownloads }) {
  return `<form id="uploadForm">
    <div class="field"><label for="file">分享文件</label>
      <div class="drop" id="drop">
        <input type="file" id="file" aria-label="选择分享文件">
        <span class="symbol">${icon('upload')}</span>
        <strong>点击选择文件，或拖放到这里</strong>
        <span class="hint">单个文件，最大 ${Math.floor(maxSize / 1048576)} MB</span>
      </div>
      <div class="file-selected" id="selected" hidden><div><strong id="fileName"></strong><p class="hint" id="fileSize"></p></div><button class="ghost" type="button" id="removeFile">移除</button></div>
    </div>
    <div class="fields">
      <div class="field"><label for="days">有效期</label>
        ${admin ? '<input type="number" id="days" value="30" min="0" required><span class="hint">0 为永久有效</span>' : '<select id="days">' + publicOptions([1, 7, 30], maxDays, 7, '天') + '</select>'}
      </div>
      <div class="field"><label for="downloads">下载上限</label>
        ${admin ? '<input type="number" id="downloads" value="0" min="0" required><span class="hint">0 为不限次数</span>' : '<select id="downloads">' + publicOptions([1, 5, 10], maxDownloads, 10, '次') + '</select>'}
      </div>
    </div>
    <div class="error" id="uploadError" role="alert" hidden></div>
    <div id="uploadProgress" hidden><span class="hint" id="progressLabel" role="status"></span><progress id="progress" value="0" max="100" aria-label="上传进度"></progress></div>
    <button type="submit" class="primary wide" id="uploadSubmit">上传并生成链接</button>
  </form>
  ${resultMarkup('uploadResult')}`;
}

export function getPublicHTML(config, deniedStatus) {
  if (deniedStatus) {
    const message = deniedStatus === 401
      ? '请登录 1017K 账号后上传文件。'
      : deniedStatus === 403
        ? '当前账号没有上传权限，请联系管理员授予 user 或 admin 权限。'
        : '认证服务暂不可用，请稍后刷新页面。';
    const login = deniedStatus === 401
      ? '<div class="actions"><key1017-login-button return-to="/" label="登录"></key1017-login-button></div>'
      : '';
    const content = `<main class="public"><section class="card center">
      <h1>分享临时文件</h1><p class="notice">${message}</p>
      ${login}
      <p class="hint">持有有效分享链接的访客可以直接下载文件。</p>
    </section></main>`;
    return page({ name, mark, title: '分享临时文件', content });
  }
  const content = `<main class="public">
    <section class="intro"><h1>分享临时文件</h1><p>上传文件，即可生成可以复制和分享的下载链接。</p></section>
    <section class="card">${uploadMarkup(config)}</section>
    <p class="notice">需要永久链接、更多下载次数或管理文件？<a href="/admin">进入管理后台</a></p>
  </main>`;
  return page({ name, mark, title: '分享临时文件', content, script: `(${uploadClient})((${client})(), ${JSON.stringify(config)}, {}, ${formatSize});` });
}

export function getUnavailableHTML(title, message) {
  return unavailable(name, mark, title, message);
}

export function getSignedOutHTML() {
  return signedOut(name, mark);
}

export function getAdminHTML(config) {
  const content = `<main>
    <div class="heading-row">
      <section class="intro"><h1>文件管理</h1><p>查看分享文件、下载次数和有效期。</p></section>
      <button type="button" class="primary" id="create">＋ 上传文件</button>
    </div>
    <div class="toolbar">
      <input class="search" type="search" id="search" aria-label="搜索文件" placeholder="搜索文件名或分享 ID">
      <div class="actions"><span class="hint" id="count" role="status">正在加载…</span><button class="ghost" type="button" id="refresh">刷新</button></div>
    </div>
    <div id="listError" class="error" role="alert" hidden></div>
    <section class="card list-card" aria-label="分享文件列表">
      <div class="list-head" aria-hidden="true"><span>文件 / 大小</span><span>下载次数</span><span>有效期</span><span>操作</span></div>
      <div id="list"><div class="empty">正在加载文件…</div></div>
    </section>
  </main>
  <dialog id="uploadDialog" aria-labelledby="uploadTitle">
    <div class="heading-row"><h2 id="uploadTitle">上传文件</h2><button class="ghost" type="button" id="closeUpload">关闭</button></div>
    ${uploadMarkup(config)}
  </dialog>
  <dialog id="editor" aria-labelledby="editorTitle">
    <h2 id="editorTitle">编辑文件</h2>
    <p id="editName"></p>
    <form id="editForm">
      <label class="check"><input type="checkbox" id="resetExpiry">重新设置有效期</label>
      <div class="field"><label for="editDays">有效天数</label><input type="number" id="editDays" min="0" required><span class="hint" id="expiryHint"></span></div>
      <div class="fields">
        <div class="field"><label for="editMax">下载上限</label><input type="number" id="editMax" min="0" required><span class="hint">0 为不限次数</span></div>
        <div class="field"><label for="editDownloads">已下载次数</label><input type="number" id="editDownloads" min="0" required></div>
      </div>
      <div class="error" id="editError" role="alert" hidden></div>
      <div class="actions"><button type="button" class="ghost" id="cancel">取消</button><button type="submit" class="primary" id="save">保存修改</button></div>
    </form>
  </dialog>
  ${deleteMarkup()}`;
  return page({ name, mark, title: '文件管理', admin: true, content, script: `(${adminClient})(${client}, ${uploadClient}, ${formatSize}, ${JSON.stringify(config)});` });
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

function uploadClient(ui, config, callbacks, sizeFormatter) {
  const { $, showError, errorMessage, csrfToken, showResult, date, post } = ui;
  const form = $('uploadForm'), fileInput = $('file'), submit = $('uploadSubmit');
  const drop = $('drop'), progress = $('progress');
  let file = null, busy = false;

  function setFile(selected) {
    showError($('uploadError'));
    if (!selected) {
      file = null;
      fileInput.value = '';
      $('selected').hidden = true;
      return;
    }
    if (!selected.size || selected.size > config.maxSize) {
      setFile(null);
      showError($('uploadError'), selected.size ? '文件超过 ' + Math.floor(config.maxSize / 1048576) + ' MB 限制' : '请选择非空文件');
      return;
    }
    file = selected;
    $('fileName').textContent = file.name;
    $('fileSize').textContent = sizeFormatter(file.size);
    $('selected').hidden = false;
  }
  fileInput.onchange = () => setFile(fileInput.files[0]);
  $('removeFile').onclick = () => {
    setFile(null);
    fileInput.focus();
  };
  for (const eventName of ['dragenter', 'dragover']) {
    drop.addEventListener(eventName, event => {
      event.preventDefault();
      if (!busy) drop.classList.add('dragging');
    });
  }
  drop.addEventListener('dragleave', () => drop.classList.remove('dragging'));
  drop.addEventListener('drop', event => {
    event.preventDefault();
    drop.classList.remove('dragging');
    if (busy) return;
    if (event.dataTransfer.files.length !== 1) {
      showError($('uploadError'), '每次请选择一个文件');
      return;
    }
    setFile(event.dataTransfer.files[0]);
  });
  function reset() {
    setFile(null);
    $('uploadResult').hidden = true;
    $('uploadProgress').hidden = true;
    form.hidden = false;
    callbacks.onNew?.();
  }
  function setBusy(value) {
    busy = value;
    submit.disabled = fileInput.disabled = $('removeFile').disabled = $('days').disabled = $('downloads').disabled = value;
    submit.textContent = value ? '正在上传…' : '上传并生成链接';
    callbacks.onBusy?.(value);
  }

  form.onsubmit = async event => {
    event.preventDefault();
    if (busy) return;
    if (!file) {
      showError($('uploadError'), '请先选择要分享的文件');
      fileInput.focus();
      return;
    }
    showError($('uploadError'));
    setBusy(true);
    progress.value = 0;
    $('uploadProgress').hidden = false;
    $('progressLabel').textContent = '正在准备上传…';
    const fd = new FormData();
    fd.append('file', file);
    const days = Number($('days').value), downloads = Number($('downloads').value);
    try {
      const xhr = new XMLHttpRequest();
      if (config.admin) {
        fd.append('days', days);
        fd.append('maxDownloads', downloads);
        xhr.open('POST', '/api/admin/upload');
      } else {
        const { ticket } = await post('/api/upload-ticket', { size: file.size, days, maxDownloads: downloads }, true);
        xhr.open('POST', '/api/upload');
        xhr.setRequestHeader('X-Upload-Ticket', ticket);
      }
      xhr.setRequestHeader('X-CSRF-Token', await csrfToken());
      xhr.upload.onprogress = event => {
        if (!event.lengthComputable) return;
        progress.value = Math.round(event.loaded / event.total * 100);
        $('progressLabel').textContent = progress.value === 100 ? '正在生成分享链接…' : '正在上传 ' + progress.value + '%';
      };
      const data = await new Promise((resolve, reject) => {
        xhr.onload = () => {
          let body;
          try { body = JSON.parse(xhr.responseText); } catch {}
          if (xhr.status !== 200 || !body) reject(new Error(errorMessage(body, '上传失败，请稍后重试')));
          else resolve(body);
        };
        xhr.onerror = () => reject(new Error('网络连接失败，请重试'));
        xhr.send(fd);
      });
      form.hidden = true;
      const expiry = data.expiresAt ? '有效至 ' + date(data.expiresAt) : '永久有效';
      const limit = data.maxDownloads ? '最多下载 ' + data.maxDownloads + ' 次' : '不限下载次数';
      showResult($('uploadResult'), data.url, data.filename + ' · ' + expiry + ' · ' + limit, () => {
        reset();
        fileInput.focus();
      });
      $('uploadResult').querySelector('[data-new]').textContent = '继续上传';
      $('uploadResult').querySelector('[data-open]').textContent = '下载（计入次数）';
      callbacks.onSuccess?.();
    } catch (error) {
      showError($('uploadError'), error.message);
    } finally {
      setBusy(false);
      $('uploadProgress').hidden = true;
    }
  };
  return { reset };
}

function adminClient(createUI, initializeUpload, formatSize, config) {
  const ui = createUI();
  const { $, request, post, showError, notify, date, copy, element, button, metric, deleteDialog } = ui;
  try { localStorage.removeItem('admin_token'); } catch {}
  let files = [], loaded = false, editing;
  const editor = $('editor'), save = $('save'), uploadDialog = $('uploadDialog');
  const upload = initializeUpload(ui, config, {
    onBusy: busy => {
      $('closeUpload').disabled = busy;
      uploadDialog.oncancel = event => { if (busy) event.preventDefault(); };
    },
    onSuccess: () => { refresh(); }
  }, formatSize);

  function render() {
    const query = $('search').value.trim().toLowerCase();
    const filtered = files.filter(file => (file.filename + ' ' + file.id).toLowerCase().includes(query));
    const list = $('list');
    if (!loaded) return;
    $('count').textContent = (query ? '找到 ' + filtered.length + ' 个 · ' : '') + '共 ' + files.length + ' 个文件';
    list.replaceChildren();
    if (!filtered.length) {
      const empty = element('div', 'empty');
      empty.append(element('strong', '', query ? '没有匹配的文件' : '暂无分享文件'), element('span', '', query ? '试试其他搜索关键词' : '上传一个文件即可创建分享链接'));
      list.append(empty);
      return;
    }
    for (const file of filtered) {
      const used = file.downloads || 0;
      const exhausted = file.maxDownloads > 0 && used >= file.maxDownloads;
      const expired = !!file.expiresAt && new Date(file.expiresAt).getTime() <= Date.now();
      const record = element('article', 'record');
      const identity = element('div');
      identity.append(element('strong', '', file.filename), element('div', 'meta', formatSize(file.size) + ' · ' + file.id));
      const downloads = metric('下载次数', used + ' / ' + (file.maxDownloads || '不限'));
      const validity = metric('有效期', date(file.expiresAt));
      validity.append(element('div', 'status' + (exhausted || expired ? ' invalid' : ''), expired ? '已过期' : exhausted ? '次数用尽' : '有效'));
      const actions = element('div', 'actions');
      actions.append(
        button('复制', 'secondary', () => copy(file.url)),
        button('编辑', 'ghost', () => openEditor(file)),
        button('删除', 'danger', () => {
          deleteDialog('删除「' + file.filename + '」后，已分享的下载链接将无法使用。', async () => {
            await post('/api/admin/delete', { id: file.id }, true);
            files = files.filter(item => item.id !== file.id);
            render();
            await refresh();
          });
        })
      );
      record.append(identity, downloads, validity, actions);
      list.append(record);
    }
  }
  let refreshVersion = 0;
  async function refresh() {
    const version = ++refreshVersion;
    const refreshButton = $('refresh');
    refreshButton.disabled = true;
    showError($('listError'));
    try {
      const data = await request('/api/admin/list');
      if (version !== refreshVersion) return;
      files = data.files || [];
      loaded = true;
      render();
    } catch (error) {
      if (version !== refreshVersion) return;
      showError($('listError'), error.message);
      if (!loaded) {
        $('count').textContent = '加载失败';
        $('list').replaceChildren(element('div', 'empty', '暂时无法加载文件，请重新刷新'));
      }
    } finally {
      if (version === refreshVersion) refreshButton.disabled = false;
    }
  }
  function openEditor(file) {
    editing = file;
    const initialDays = file.expiresAt ? Math.max(1, Math.ceil((new Date(file.expiresAt).getTime() - Date.now()) / 86400000)) : 0;
    $('editName').textContent = file.filename;
    $('editDays').value = initialDays;
    $('resetExpiry').checked = false;
    $('editDays').disabled = true;
    $('expiryHint').textContent = '当前：' + date(file.expiresAt) + '；0 为永久，修改后从保存时起计时';
    $('editMax').value = file.maxDownloads || 0;
    $('editDownloads').value = file.downloads || 0;
    showError($('editError'));
    editor.showModal();
    $('editDays').focus();
  }
  $('editForm').onsubmit = async event => {
    event.preventDefault();
    showError($('editError'));
    save.disabled = $('cancel').disabled = true;
    save.textContent = '保存中…';
    try {
      const days = Number($('editDays').value);
      await post('/api/admin/update', {
        id: editing.id, days, keepExpiry: !$('resetExpiry').checked,
        maxDownloads: Number($('editMax').value), downloads: Number($('editDownloads').value)
      }, true);
      editor.close();
      notify('修改已保存');
      await refresh();
    } catch (error) {
      showError($('editError'), error.message);
    } finally {
      save.disabled = $('cancel').disabled = false;
      save.textContent = '保存修改';
    }
  };
  editor.oncancel = event => { if (save.disabled) event.preventDefault(); };
  $('resetExpiry').onchange = () => { $('editDays').disabled = !$('resetExpiry').checked; };
  $('cancel').onclick = () => editor.close();
  $('create').onclick = () => {
    upload.reset();
    uploadDialog.showModal();
  };
  $('closeUpload').onclick = () => uploadDialog.close();
  $('search').oninput = render;
  $('refresh').onclick = refresh;
  refresh();
}

