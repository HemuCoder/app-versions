import { SKILL_DIR, fileWebUrl, errorMessage } from './flow-api.js';

const DEFAULT_FILE = 'SKILL.md';
const MODE_LABELS = { preview: '预览', source: '源码' };

const ICONS = {
  folder: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.25 4.5a1.25 1.25 0 0 1 1.25-1.25h2.9l1.4 1.5h4.7a1.25 1.25 0 0 1 1.25 1.25v5.75a1.25 1.25 0 0 1-1.25 1.25h-9a1.25 1.25 0 0 1-1.25-1.25V4.5Z"/></svg>',
  file: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.75 2.25h4.5l3 3v8.5a1 1 0 0 1-1 1h-6.5a1 1 0 0 1-1-1v-10.5a1 1 0 0 1 1-1Z"/><path d="M9 2.5v3h3"/></svg>',
  external: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.25 2.75h4v4"/><path d="m13 3-6 6"/><path d="M11.75 9.5v3a.75.75 0 0 1-.75.75H3.5a.75.75 0 0 1-.75-.75V5a.75.75 0 0 1 .75-.75h3"/></svg>'
};

const extension = path => path.slice(path.lastIndexOf('.') + 1);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// 每层先列文件再列子目录，按字符码排，SKILL.md、README.md 这类大写的入口文件排在最前；根目录 dev-flow/ 也画成一行
function treeRows(paths) {
  const root = { dirs: new Map(), files: [] };
  paths.forEach(path => {
    const parts = path.split('/');
    const name = parts.pop();
    const dir = parts.reduce((node, part) => {
      if (!node.dirs.has(part)) node.dirs.set(part, { dirs: new Map(), files: [] });
      return node.dirs.get(part);
    }, root);
    dir.files.push({ name, path });
  });
  const byName = (a, b) => (a < b ? -1 : Number(a > b));
  const walk = (node, depth) => [
    ...node.files.sort((a, b) => byName(a.name, b.name)).map(file => ({ ...file, depth })),
    ...[...node.dirs.keys()].sort(byName).flatMap(name => [{ name, depth }, ...walk(node.dirs.get(name), depth + 1)])
  ];
  return [{ name: SKILL_DIR.slice(0, -1), depth: 0 }, ...walk(root, 1)];
}

function codeNode(text, base) {
  const lines = text.replace(/\n$/, '').split('\n');
  const baseLines = (base === undefined ? text : base).replace(/\n$/, '').split('\n');
  const view = element('div', 'code-view');
  lines.forEach((line, index) => {
    const row = element('div', baseLines[index] === line ? 'code-line' : 'code-line is-diff');
    row.append(element('span', 'code-ln', String(index + 1)), element('span', 'code-tx', line));
    view.appendChild(row);
  });
  return view;
}

function markdownNode({ meta, html }) {
  const doc = element('article', 'md-doc');
  if (meta.length) {
    const list = element('dl', 'md-meta');
    meta.forEach(([key, value]) => list.append(element('dt', '', key), element('dd', '', value)));
    doc.appendChild(list);
  }
  const body = element('div', 'md-body');
  body.innerHTML = html;
  body.querySelectorAll('a[href]').forEach(link => {
    link.target = '_blank';
    link.rel = 'noreferrer';
  });
  doc.appendChild(body);
  return doc;
}

function frameNode(srcdoc) {
  const frame = element('iframe', 'file-frame');
  frame.title = '汇报模板示例';
  frame.setAttribute('sandbox', '');
  frame.srcdoc = srcdoc;
  return frame;
}

export function createFileView({ treeEl, barEl, bodyEl, files, liveFile, labelFor }) {
  let selected = DEFAULT_FILE;
  let mode = 'preview';
  let treeKey = '';
  let drawnKey = '';
  let ticket = 0;

  const PREVIEWS = {
    md: async path => markdownNode(await files.markdown(path)),
    html: async path => frameNode(await files.report(path))
  };

  async function sourceNode(path) {
    const { text, base } = liveFile(path) || { text: await files.read(path) };
    return codeNode(text, base);
  }

  const modesFor = path => (!liveFile(path) && PREVIEWS[extension(path)] ? ['preview', 'source'] : ['source']);
  const isDirty = path => {
    const live = liveFile(path);
    return Boolean(live) && live.text !== live.base;
  };

  function status(target, html, onRetry) {
    const box = element('div', 'file-status');
    box.innerHTML = html;
    if (onRetry) {
      const retry = element('button', 'dock-action', '重试');
      retry.type = 'button';
      retry.addEventListener('click', onRetry);
      box.appendChild(retry);
    }
    target.replaceChildren(box);
  }

  const loading = text => `<span class="dock-pill is-info"><span class="spinner" aria-hidden="true"></span>${text}</span>`;
  const failed = error => `<span class="dock-pill is-err">读取失败</span><span class="dock-msg">${errorMessage(error, '载入')}</span>`;

  function rowNode(row) {
    if (!row.path) {
      const dir = element('div', 'tree-row is-dir');
      dir.style.setProperty('--depth', row.depth);
      dir.innerHTML = ICONS.folder;
      dir.appendChild(element('span', 'tree-name', `${row.name}/`));
      return dir;
    }
    const file = element('button', `tree-row is-file${isDirty(row.path) ? ' is-dirty' : ''}`);
    file.type = 'button';
    file.dataset.path = row.path;
    file.style.setProperty('--depth', row.depth);
    file.innerHTML = ICONS.file;
    file.title = [row.path, labelFor(row.path)].filter(Boolean).join(' · ');
    file.append(element('span', 'tree-name', row.name), element('span', 'tree-label', labelFor(row.path)));
    file.addEventListener('click', () => open(row.path));
    return file;
  }

  function drawTree(entries) {
    const rows = treeRows(entries.map(item => item.path));
    const key = rows.map(row => `${row.depth}${row.name}${row.path ? `${labelFor(row.path)}${isDirty(row.path)}` : ''}`).join('|');
    if (key !== treeKey) {
      treeKey = key;
      treeEl.replaceChildren(...rows.map(rowNode));
    }
    treeEl.querySelectorAll('.tree-row.is-file').forEach(row => {
      const current = row.dataset.path === selected;
      row.classList.toggle('is-selected', current);
      row.setAttribute('aria-current', String(current));
    });
  }

  function chip(text, className) {
    const node = element('span', `file-chip${className}`, text);
    node.title = text;
    return node;
  }

  function drawBar(modes, shown, live) {
    const parts = `${SKILL_DIR}${selected}`.split('/');
    const crumbs = element('div', 'file-crumbs');
    crumbs.title = parts.join('/');
    crumbs.append(`${parts.slice(0, -1).join(' / ')} / `, element('strong', '', parts[parts.length - 1]));
    const chips = [
      ...[labelFor(selected)].filter(Boolean).map(text => chip(text, '')),
      ...(live ? [chip(live.note, isDirty(selected) ? ' is-dirty' : '')] : [])
    ];

    const actions = element('div', 'file-actions');
    if (modes.length > 1) {
      const toggle = element('div', 'segmented-tabs file-modes');
      toggle.setAttribute('role', 'tablist');
      modes.forEach(name => {
        const tab = element('button', `seg-tab${name === shown ? ' is-active' : ''}`, MODE_LABELS[name]);
        tab.type = 'button';
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-selected', String(name === shown));
        tab.addEventListener('click', () => { mode = name; render(); });
        toggle.appendChild(tab);
      });
      actions.appendChild(toggle);
    }
    const link = element('a', 'file-link');
    link.href = fileWebUrl(`${SKILL_DIR}${selected}`);
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.innerHTML = `<span>GitHub</span>${ICONS.external}`;
    actions.appendChild(link);
    barEl.replaceChildren(crumbs, ...chips, actions);
  }

  async function render() {
    const mine = ++ticket;
    let entries;
    try {
      entries = await files.tree();
    } catch (error) {
      if (mine === ticket) status(treeEl, failed(error), render);
      treeKey = '';
      return;
    }
    if (mine !== ticket) return;
    if (!entries.some(item => item.path === selected)) selected = DEFAULT_FILE;
    drawTree(entries);

    const modes = modesFor(selected);
    const shown = modes.includes(mode) ? mode : modes[0];
    const live = liveFile(selected);
    drawBar(modes, shown, live);
    const key = `${selected}|${shown}|${live ? live.text : entries.find(item => item.path === selected).sha}`;
    if (key === drawnKey) return;

    drawnKey = '';
    bodyEl.classList.remove('is-frame');
    status(bodyEl, loading('正在读取…'));
    try {
      const node = shown === 'preview' ? await PREVIEWS[extension(selected)](selected) : await sourceNode(selected);
      if (mine !== ticket) return;
      bodyEl.classList.toggle('is-frame', node instanceof HTMLIFrameElement);
      bodyEl.replaceChildren(node);
      bodyEl.scrollTop = 0;
      drawnKey = key;
    } catch (error) {
      if (mine === ticket) status(bodyEl, failed(error), render);
    }
  }

  function open(path) {
    selected = path;
    render();
  }

  return { render, open };
}
