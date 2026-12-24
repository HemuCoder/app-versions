import { REPORT_GUIDE_URL, fetchRepoText, errorMessage } from './flow-api.js';

function reportPage(css, fragment) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>${css}</style>`
    + '<style>body{padding:22px 26px 32px}</style></head>'
    + `<body><div class="r">${fragment}</div></body></html>`;
}

export function createReportDrawer({ scrimEl, drawerEl, titleEl, guideLinkEl, closeEl, statusEl, frameEl, getToken, onOpen }) {
  const cache = new Map();
  let openName = '';
  let opener = null;
  guideLinkEl.href = REPORT_GUIDE_URL;

  function repoText(path) {
    if (!cache.has(path)) {
      const request = fetchRepoText(getToken(), path);
      request.catch(() => cache.delete(path));
      cache.set(path, request);
    }
    return cache.get(path);
  }

  function setStatus(html, onRetry) {
    statusEl.hidden = !html;
    statusEl.innerHTML = html;
    if (onRetry) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dock-action';
      btn.textContent = '重试';
      btn.addEventListener('click', onRetry);
      statusEl.appendChild(btn);
    }
  }

  async function open(report) {
    onOpen();
    if (drawerEl.hidden) opener = document.activeElement;
    openName = report.name;
    titleEl.textContent = `${report.name}模板`;
    scrimEl.hidden = false;
    drawerEl.hidden = false;
    frameEl.hidden = true;
    setStatus('<span class="dock-pill is-info"><span class="spinner" aria-hidden="true"></span>正在读取模板…</span>');
    closeEl.focus();
    try {
      const [css, fragment] = await Promise.all([repoText('report/kit.css'), repoText(report.example)]);
      if (openName !== report.name) return;
      frameEl.srcdoc = reportPage(css, fragment);
      frameEl.hidden = false;
      setStatus('');
    } catch (error) {
      if (openName !== report.name) return;
      setStatus(`<span class="dock-pill is-err">读取失败</span><span class="dock-msg">${errorMessage(error, '载入')}</span>`, () => open(report));
    }
  }

  function close() {
    if (drawerEl.hidden) return;
    openName = '';
    drawerEl.hidden = true;
    scrimEl.hidden = true;
    frameEl.removeAttribute('srcdoc');
    if (opener && opener.isConnected) opener.focus();
    opener = null;
  }

  closeEl.addEventListener('click', close);
  scrimEl.addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  return { open, close, clearCache: () => cache.clear() };
}
