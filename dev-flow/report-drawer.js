import { errorMessage } from './flow-api.js';

export function createReportDrawer({ scrimEl, drawerEl, titleEl, guideEl, closeEl, statusEl, frameEl, loadPage, onOpen, onGuide }) {
  let openName = '';
  let opener = null;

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
      const page = await loadPage(report.example);
      if (openName !== report.name) return;
      frameEl.srcdoc = page;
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
  guideEl.addEventListener('click', () => {
    opener = null;
    close();
    onGuide();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  return { open, close };
}
