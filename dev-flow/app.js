import {
  REPOSITORY,
  FILE_WEB_URL,
  HISTORY_WEB_URL,
  REPORT_GUIDE_URL,
  TOKEN_STORAGE_KEY,
  TOKEN_URL,
  stageRoles,
  flowsUsingRole,
  cloneData,
  fetchRemoteFlow,
  fetchRepoText,
  putRemoteFlow,
  commitMessage,
  errorMessage
} from './flow-api.js';
import { createModelPicker } from './picker.js';

const ICONS = {
  draft: '<svg viewBox="0 0 16 16"><path d="M11.5 2.25 13.75 4.5 5.5 12.75l-3 .75.75-3 8.25-8.25Z"/><path d="m9.75 4 2.25 2.25"/></svg>',
  review: '<svg viewBox="0 0 16 16"><circle cx="7.25" cy="7.25" r="4.5"/><path d="m10.75 10.75 2.75 2.75"/><path d="M5.75 7.25h3"/></svg>',
  gate: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.75"/><path d="m5.5 8.1 1.7 1.7 3.4-3.5"/></svg>',
  code: '<svg viewBox="0 0 16 16"><path d="m5.5 4.75-3.25 3.25 3.25 3.25"/><path d="m10.5 4.75 3.25 3.25-3.25 3.25"/></svg>',
  audit: '<svg viewBox="0 0 16 16"><path d="M8 2.25 13 4.2v3.9c0 3.1-2.1 5.1-5 5.9-2.9-.8-5-2.8-5-5.9V4.2L8 2.25Z"/><path d="m5.9 8.1 1.4 1.4 2.8-2.9"/></svg>',
  test: '<svg viewBox="0 0 16 16"><rect x="2.25" y="3" width="11.5" height="10" rx="2"/><path d="m5.25 6.75 2 1.75-2 1.75"/><path d="M8.75 10.25h2.25"/></svg>',
  design: '<svg viewBox="0 0 16 16"><rect x="2.25" y="2.75" width="11.5" height="10.5" rx="2"/><path d="M2.5 6h11"/><path d="M6 6v7"/></svg>',
  merge: '<svg viewBox="0 0 16 16"><circle cx="4.5" cy="4" r="1.75"/><circle cx="4.5" cy="12" r="1.75"/><circle cx="11.5" cy="8.5" r="1.75"/><path d="M4.5 5.75v4.5"/><path d="M4.5 5.75c0 2.5 2.5 2.75 5.25 2.75"/></svg>',
  research: '<svg viewBox="0 0 16 16"><path d="M3.25 2.75h5l2.5 2.5v2"/><path d="M3.25 2.75v10.5h4"/><circle cx="10.75" cy="10.25" r="2.5"/><path d="m12.6 12.1 1.65 1.65"/></svg>',
  brief: '<svg viewBox="0 0 16 16"><rect x="3" y="2.5" width="10" height="11" rx="1.75"/><path d="M5.75 5.75h4.5M5.75 8h4.5M5.75 10.25h2.5"/></svg>',
  chat: '<svg viewBox="0 0 16 16"><path d="M2.75 4.25a1.5 1.5 0 0 1 1.5-1.5h7.5a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H7l-3 2.5v-2.5h-.25a1.5 1.5 0 0 1-1-1.5v-5Z"/></svg>',
  report: '<svg viewBox="0 0 16 16"><rect x="2.75" y="2.75" width="10.5" height="10.5" rx="2"/><path d="M5.5 10.5V8.25M8 10.5V5.5M10.5 10.5V7"/></svg>',
  more: '<svg class="icon-13" viewBox="0 0 16 16"><circle cx="4" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="8" r="1" fill="currentColor" stroke="none"/></svg>',
  chevron: '<svg class="pill-chevron" viewBox="0 0 12 12"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>',
  open: '<svg class="pill-chevron" viewBox="0 0 12 12"><path d="m4.5 2.5 3.5 3.5-3.5 3.5"/></svg>'
};

const ROLE_META = {
  '方案主笔': { icon: ICONS.draft, desc: '调研代码库并出方案，按意见修订' },
  '方案审查 A': { icon: ICONS.review, desc: '对照真实代码库，只读独立审方案' },
  '方案审查 B': { icon: ICONS.review, desc: '异构模型交叉把关架构与极简度' },
  '开发': { icon: ICONS.code, desc: '按定稿方案编码、自测与本地提交' },
  '代码审查': { icon: ICONS.audit, desc: '只读审改动，严查防御与过度设计' },
  '功能实测': { icon: ICONS.test, desc: '按验收场景实操并核验逻辑严谨性' },
  '页面走查': { icon: ICONS.design, desc: '以交互与视觉设计视角走查界面' },
  '调研员': { icon: ICONS.research, desc: '只读查证：读代码、对文档、跑命令，写成报告' }
};

const GATE_META = {
  '用户确认方案': { icon: ICONS.gate, tag: '确认关卡', desc: '双审通过后必停，由用户拍板确认', pill: '人工确认关卡' },
  '合入集成分支': { icon: ICONS.merge, tag: '集成收尾', desc: '检查通过后快进推送，保留工作区', pill: '自动集成收尾' },
  '写需求和验收场景': { icon: ICONS.brief, tag: '协调者', desc: '协调者写需求和验收场景，说一句按轻量档就开工', pill: '不停下等确认' },
  '派题': { icon: ICONS.brief, tag: '协调者', desc: '写清要回答什么、已知什么、要核对什么', pill: '协调者完成' },
  '和你讨论': { icon: ICONS.chat, tag: '协调者', desc: '只看报告结论，和你讨论、分析，再决定下一步', pill: '协调者完成' }
};

const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);

const el = {
  loginPanel: document.querySelector('#loginPanel'),
  workspace: document.querySelector('#workspace'),
  tokenInput: document.querySelector('#tokenInput'),
  loadButton: document.querySelector('#loadButton'),
  reloadButton: document.querySelector('#reloadButton'),
  resetButton: document.querySelector('#resetButton'),
  saveButton: document.querySelector('#saveButton'),
  logoutButton: document.querySelector('#logoutButton'),
  loginStatus: document.querySelector('#loginStatus'),
  workspaceStatus: document.querySelector('#workspaceStatus'),
  headerBadge: document.querySelector('#headerBadge'),
  headerBadgeText: document.querySelector('#headerBadgeText'),
  workflowMeta: document.querySelector('#workflowMeta'),
  shaChip: document.querySelector('#shaChip'),
  fileLink: document.querySelector('#fileLink'),
  historyLink: document.querySelector('#historyLink'),
  tokenLink: document.querySelector('#tokenLink'),
  tabCanvas: document.querySelector('#tabCanvas'),
  tabJson: document.querySelector('#tabJson'),
  flowTabs: document.querySelector('#flowTabs'),
  flowWhen: document.querySelector('#flowWhen'),
  reportScrim: document.querySelector('#reportScrim'),
  reportDrawer: document.querySelector('#reportDrawer'),
  reportTitle: document.querySelector('#reportTitle'),
  reportGuideLink: document.querySelector('#reportGuideLink'),
  reportClose: document.querySelector('#reportClose'),
  reportStatus: document.querySelector('#reportStatus'),
  reportFrame: document.querySelector('#reportFrame'),
  canvasViewport: document.querySelector('#canvasViewport'),
  canvasStage: document.querySelector('#canvasStage'),
  wiresLayer: document.querySelector('#wiresLayer'),
  flowGrid: document.querySelector('#flowGrid'),
  jsonPanel: document.querySelector('#jsonPanel'),
  jsonCode: document.querySelector('#jsonCode'),
  jsonCommitPreview: document.querySelector('#jsonCommitPreview'),
  zoomControls: document.querySelector('#zoomControls'),
  zoomOutButton: document.querySelector('#zoomOutButton'),
  zoomResetButton: document.querySelector('#zoomResetButton'),
  zoomInButton: document.querySelector('#zoomInButton'),
  zoomFitButton: document.querySelector('#zoomFitButton'),
  pickerPopover: document.querySelector('#pickerPopover'),
  pickerSearch: document.querySelector('#pickerSearch'),
  pickerAgents: document.querySelector('#pickerAgents'),
  pickerList: document.querySelector('#pickerList')
};

const state = {
  token: typeof storedToken === 'string' ? storedToken : '',
  data: null,
  originalData: null,
  sha: '',
  loading: false,
  saving: false,
  view: 'canvas',
  flowIndex: 0,
  zoom: 1,
  panX: 0,
  panY: 0,
  dockNotice: null
};

el.fileLink.href = FILE_WEB_URL;
el.historyLink.href = HISTORY_WEB_URL;
el.tokenLink.href = TOKEN_URL;
el.reportGuideLink.href = REPORT_GUIDE_URL;
if (state.token) el.tokenInput.value = state.token;

const reportCache = new Map();
let openReportName = '';
let reportOpener = null;

function currentFlow() {
  return state.data.flows[state.flowIndex];
}

const picker = createModelPicker({
  popoverEl: el.pickerPopover,
  searchEl: el.pickerSearch,
  agentsEl: el.pickerAgents,
  listEl: el.pickerList,
  getModelsMap: () => state.data.models,
  getRolePair: roleName => ({
    current: state.data.roles[roleName],
    original: state.originalData.roles[roleName]
  }),
  onSelect: ({ roleName }, agent, model) => {
    const role = state.data.roles[roleName];
    role.agent = agent;
    role.model = model;
    if (state.dockNotice && state.dockNotice.tone === 'ok') state.dockNotice = null;
    el.flowGrid.querySelectorAll('.node-card.is-role').forEach(card => {
      if (card.dataset.roleName === roleName) syncRoleCardView(card);
    });
    updateChromeState();
    drawWires();
    renderJsonPreview();
  },
  onActiveChange: key => highlightNodeWires(key)
});

function isRoleChanged(roleName) {
  const current = state.data.roles[roleName];
  const original = state.originalData.roles[roleName];
  return current.agent !== original.agent || current.model !== original.model;
}

function changedRoles() {
  if (!state.data || !state.originalData) return [];
  return Object.entries(state.data.roles)
    .filter(([name]) => isRoleChanged(name))
    .map(([name, role]) => ({ name, agent: role.agent, model: role.model }));
}

function setLoginStatus(tone, html) {
  el.loginStatus.hidden = !html;
  el.loginStatus.className = `login-status${tone ? ` is-${tone}` : ''}`;
  el.loginStatus.innerHTML = html;
}

function setWorkspaceVisible(visible) {
  el.loginPanel.hidden = visible;
  el.workspace.hidden = !visible;
  el.logoutButton.hidden = !visible;
  if (!visible) {
    picker.close();
    closeReport();
  }
}

function formatModelNodes(container, model) {
  container.textContent = '';
  const parts = model.split('/');
  parts.forEach((part, idx) => {
    const span = document.createElement('span');
    const hasSlash = idx < parts.length - 1;
    span.className = hasSlash ? 'model-seg model-seg-ns' : 'model-seg';
    span.textContent = hasSlash ? `${part}/` : part;
    container.appendChild(span);
  });
}

function createPort(direction) {
  const port = document.createElement('span');
  port.className = `node-port is-${direction}`;
  return port;
}

function renderGateCard(stage, stageIndex, totalStages) {
  const stepNum = String(stageIndex + 1).padStart(2, '0');
  const meta = GATE_META[stage.name] || { icon: ICONS.gate, tag: '固定环节', desc: stage.note || '流程固定节点', pill: '固定环节' };
  const card = document.createElement('article');
  card.className = 'node-card is-gate';
  card.dataset.nodeKey = `gate-${stageIndex}`;

  if (stageIndex > 0) card.appendChild(createPort('in'));
  if (stageIndex < totalStages - 1) card.appendChild(createPort('out'));

  const inner = document.createElement('div');
  inner.innerHTML = `
    <div class="node-head">
      <div class="node-icon" aria-hidden="true">${meta.icon}</div>
      <div class="node-head-main">
        <div class="node-meta">${stepNum} · ${meta.tag}</div>
        <div class="node-title"></div>
      </div>
    </div>
    <p class="node-desc"></p>
    <div class="gate-pill"></div>
  `;
  inner.querySelector('.node-title').textContent = stage.name;
  inner.querySelector('.node-desc').textContent = meta.desc;
  const pill = inner.querySelector('.gate-pill');
  pill.textContent = meta.pill;
  card.appendChild(inner);
  if (stage.report) makeReportCard(card, pill, stage.report);
  return card;
}

function makeReportCard(card, pill, report) {
  card.classList.add('is-report');
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-haspopup', 'dialog');
  card.setAttribute('aria-label', `${report.name}模板：点击查看示例`);
  pill.className = 'report-pill';
  pill.innerHTML = `${ICONS.report}<span></span>${ICONS.open}`;
  pill.querySelector('span').textContent = `查看${report.name}模板`;
  card.addEventListener('click', e => { e.stopPropagation(); openReport(report); });
  card.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openReport(report);
    }
  });
  card.addEventListener('mouseenter', () => highlightNodeWires(card.dataset.nodeKey));
  card.addEventListener('mouseleave', () => highlightNodeWires(picker.getActiveKey()));
}

function syncRoleCardView(card) {
  const name = card.dataset.roleName;
  const role = state.data.roles[name];
  const stageIndex = Number(card.dataset.stageIndex);
  const stepNum = String(stageIndex + 1).padStart(2, '0');
  card.querySelector('.node-meta').textContent = card.dataset.inGroup === 'true'
    ? role.agent.toUpperCase()
    : `${stepNum} · ${currentFlow().stages[stageIndex].name}`;
  card.querySelector('.agent-dot').dataset.agent = role.agent;
  card.querySelector('.pill-agent').textContent = role.agent;
  formatModelNodes(card.querySelector('.pill-model'), role.model);
  card.classList.toggle('is-changed', isRoleChanged(name));
  card.setAttribute('aria-label', `${name}：当前使用 ${role.agent} / ${role.model}，点击切换模型`);
}

function renderRoleCard(roleName, stageIndex, totalStages, inGroup) {
  const role = state.data.roles[roleName];
  const meta = ROLE_META[roleName] || { icon: ICONS.code, desc: '' };
  const nodeKey = `role-${stageIndex}-${roleName}`;
  const card = document.createElement('div');
  card.className = 'node-card is-role';
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-haspopup', 'dialog');
  card.dataset.nodeKey = nodeKey;
  card.dataset.roleName = roleName;
  card.dataset.stageIndex = String(stageIndex);
  card.dataset.inGroup = String(inGroup);
  if (role.note) card.dataset.conditional = 'true';

  if (stageIndex > 0) card.appendChild(createPort('in'));
  if (stageIndex < totalStages - 1) card.appendChild(createPort('out'));

  const body = document.createElement('div');
  body.innerHTML = `
    <div class="node-head">
      <div class="node-icon" aria-hidden="true">${meta.icon}</div>
      <div class="node-head-main">
        <div class="node-meta"></div>
        <div class="node-title"></div>
      </div>
      <span class="changed-tag">已修改</span>
      <span class="node-more" aria-hidden="true">${ICONS.more}</span>
    </div>
    <div class="node-desc"></div>
    <div class="model-pill">
      <div class="pill-main">
        <span class="agent-dot"></span>
        <span class="pill-agent"></span>
        <span class="pill-sep">·</span>
        <span class="pill-model"></span>
      </div>
      ${ICONS.chevron}
    </div>
  `;
  body.querySelector('.node-title').textContent = roleName;
  const descEl = body.querySelector('.node-desc');
  if (meta.desc) {
    const line = document.createElement('div');
    line.textContent = meta.desc;
    descEl.appendChild(line);
  }
  const sharedFlows = flowsUsingRole(state.data, roleName);
  const chips = [role.note, sharedFlows.length > 1 ? `${sharedFlows.join(' · ')} 共用` : ''].filter(Boolean);
  chips.forEach(text => {
    const chip = document.createElement('span');
    chip.className = 'cond-chip';
    chip.textContent = text;
    descEl.appendChild(chip);
  });
  descEl.hidden = !meta.desc && !chips.length;

  card.appendChild(body);
  syncRoleCardView(card);

  card.addEventListener('click', e => { e.stopPropagation(); picker.open(card, roleName); });
  card.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      picker.open(card, roleName);
    }
  });
  card.addEventListener('mouseenter', () => highlightNodeWires(nodeKey));
  card.addEventListener('mouseleave', () => highlightNodeWires(picker.getActiveKey()));
  return card;
}

function renderFlowTabs() {
  el.flowTabs.innerHTML = '';
  state.data.flows.forEach((flow, index) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = `seg-tab${index === state.flowIndex ? ' is-active' : ''}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(index === state.flowIndex));
    tab.textContent = flow.name;
    tab.addEventListener('click', () => switchFlow(index));
    el.flowTabs.appendChild(tab);
  });
  el.flowWhen.textContent = currentFlow().when || '';
  el.flowWhen.title = currentFlow().when || '';
}

function switchFlow(index) {
  if (state.flowIndex === index) return;
  picker.close();
  state.flowIndex = index;
  render(true);
}

function render(shouldFit = false) {
  state.flowIndex = Math.min(state.flowIndex, state.data.flows.length - 1);
  const stages = currentFlow().stages;
  renderFlowTabs();
  el.flowGrid.innerHTML = '';

  stages.forEach((stage, stageIndex) => {
    const col = document.createElement('div');
    col.className = 'stage-col';
    const roles = stageRoles(stage);

    if (!roles.length) {
      col.appendChild(renderGateCard(stage, stageIndex, stages.length));
    } else {
      const useGroup = roles.length > 1 || Boolean(stage.note);
      const holder = useGroup ? document.createElement('div') : col;
      if (useGroup) {
        holder.className = 'parallel-group';
        const header = document.createElement('div');
        header.className = 'group-header';
        const title = document.createElement('span');
        title.className = 'group-title';
        title.textContent = `${String(stageIndex + 1).padStart(2, '0')} · ${stage.name}`;
        header.appendChild(title);
        if (stage.note) {
          const loop = document.createElement('span');
          loop.className = 'group-loop';
          loop.textContent = `↺ ${stage.note}`;
          header.appendChild(loop);
        }
        holder.appendChild(header);
        col.appendChild(holder);
      }
      roles.forEach(roleName => {
        holder.appendChild(renderRoleCard(roleName, stageIndex, stages.length, useGroup));
      });
    }
    el.flowGrid.appendChild(col);
  });

  updateChromeState();
  drawWires();
  if (shouldFit) fitToViewport();
  renderJsonPreview();
}

function portCenterInStage(portEl) {
  let x = portEl.offsetWidth / 2;
  let y = portEl.offsetHeight / 2;
  let cur = portEl;
  while (cur && cur !== el.canvasStage) {
    x += cur.offsetLeft;
    y += cur.offsetTop;
    cur = cur.offsetParent;
  }
  return { x, y };
}

function drawWires() {
  if (!state.data || state.view !== 'canvas') return;
  const width = el.flowGrid.offsetWidth;
  const height = el.flowGrid.offsetHeight;
  el.wiresLayer.setAttribute('width', String(width));
  el.wiresLayer.setAttribute('height', String(height));
  el.wiresLayer.setAttribute('viewBox', `0 0 ${width} ${height}`);
  el.wiresLayer.innerHTML = '';

  const cols = [...el.flowGrid.querySelectorAll('.stage-col')];
  for (let i = 0; i < cols.length - 1; i += 1) {
    const sources = [...cols[i].querySelectorAll('.node-card')];
    const targets = [...cols[i + 1].querySelectorAll('.node-card')];
    sources.forEach(src => {
      const outPort = src.querySelector('.node-port.is-out');
      if (!outPort) return;
      const p1 = portCenterInStage(outPort);
      targets.forEach(dst => {
        const inPort = dst.querySelector('.node-port.is-in');
        if (!inPort) return;
        const p2 = portCenterInStage(inPort);
        const mx = (p1.x + p2.x) / 2;
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const conditional = src.dataset.conditional === 'true' || dst.dataset.conditional === 'true';
        path.setAttribute('d', `M ${p1.x} ${p1.y} C ${mx} ${p1.y}, ${mx} ${p2.y}, ${p2.x} ${p2.y}`);
        path.setAttribute('class', `wire-path${conditional ? ' is-conditional' : ''}`);
        path.dataset.from = src.dataset.nodeKey;
        path.dataset.to = dst.dataset.nodeKey;
        el.wiresLayer.appendChild(path);
      });
    });
  }
  highlightNodeWires(picker.getActiveKey());
}

function highlightNodeWires(nodeKey) {
  el.wiresLayer.querySelectorAll('.wire-path').forEach(path => {
    const active = Boolean(nodeKey) && (path.dataset.from === nodeKey || path.dataset.to === nodeKey);
    path.classList.toggle('is-active', active);
  });
}

function applyTransform() {
  el.canvasStage.style.transform = `translate(${Math.round(state.panX)}px, ${Math.round(state.panY)}px) scale(${state.zoom})`;
  el.zoomResetButton.textContent = `${Math.round(state.zoom * 100)}%`;
}

function fitToViewport() {
  if (state.view !== 'canvas') return;
  const vw = el.canvasViewport.clientWidth;
  const vh = el.canvasViewport.clientHeight;
  const gw = el.flowGrid.offsetWidth;
  const gh = el.flowGrid.offsetHeight;
  if (!vw || !vh || !gw || !gh) return;
  const zoom = Math.max(0.58, Math.min(1, Number(Math.min((vw - 24) / gw, (vh - 36) / gh).toFixed(3))));
  state.zoom = zoom;
  state.panX = (vw - gw * zoom) / 2;
  state.panY = Math.max(18, (vh - gh * zoom) / 2);
  applyTransform();
}

function zoomAtPoint(nextZoom, cx, cy) {
  const ratio = nextZoom / state.zoom;
  state.panX = cx - (cx - state.panX) * ratio;
  state.panY = cy - (cy - state.panY) * ratio;
  state.zoom = nextZoom;
  applyTransform();
  picker.close();
}

function renderJsonPreview() {
  if (!state.data) return;
  const currentLines = JSON.stringify(state.data, null, 2).split('\n');
  const origLines = JSON.stringify(state.originalData, null, 2).split('\n');
  const changes = changedRoles();
  el.jsonCommitPreview.textContent = changes.length ? commitMessage(changes) : '与远端 flow.json 一致';
  el.jsonCode.innerHTML = '';
  const frag = document.createDocumentFragment();
  currentLines.forEach((line, idx) => {
    const row = document.createElement('div');
    row.className = `json-line${origLines[idx] !== line ? ' is-diff' : ''}`;
    const ln = document.createElement('span');
    ln.className = 'json-ln';
    ln.textContent = String(idx + 1);
    const tx = document.createElement('span');
    tx.className = 'json-tx';
    tx.textContent = line;
    row.append(ln, tx);
    frag.appendChild(row);
  });
  el.jsonCode.appendChild(frag);
}

function resolveDockView(changes) {
  if (state.saving) return { tone: 'info', spinner: true, label: '正在提交', text: `正在写回 ${REPOSITORY}…` };
  if (state.loading) return { tone: 'info', spinner: true, label: '正在同步', text: '正在读取最新 flow.json…' };
  if (state.dockNotice) return state.dockNotice;
  if (changes.length) return { tone: 'warn', label: `● ${changes.length} 项待生效`, text: commitMessage(changes) };
  return { tone: 'ok', label: '✓ 已就绪', text: '点击任意角色节点可即时检索并切换 Agent 与模型' };
}

function renderDock() {
  const view = resolveDockView(changedRoles());
  const spinHtml = view.spinner ? '<span class="spinner" aria-hidden="true"></span>' : '';
  el.workspaceStatus.innerHTML = `<span class="dock-pill is-${view.tone}">${spinHtml}${view.label}</span><span class="dock-msg"></span>`;
  const msgEl = el.workspaceStatus.querySelector('.dock-msg');
  if (view.html) msgEl.innerHTML = view.html;
  else msgEl.textContent = view.text;

  if (view.actionLabel && view.onAction) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dock-action';
    btn.textContent = view.actionLabel;
    btn.addEventListener('click', view.onAction);
    el.workspaceStatus.appendChild(btn);
  }
}

function updateChromeState() {
  if (!state.data) return;
  const changes = changedRoles();
  const flowsCount = state.data.flows.length;
  const rolesCount = Object.keys(state.data.roles).length;
  const agentsCount = Object.keys(state.data.models).length;

  el.workflowMeta.textContent = `${REPOSITORY} · ${flowsCount} 条流程 · ${rolesCount} 个模型角色 · ${agentsCount} 类 Agent · 提交后下次开工自动拉取生效`;

  const hasChanges = changes.length > 0;
  el.headerBadge.className = `state-badge ${hasChanges ? 'is-dirty' : 'is-synced'}`;
  el.headerBadgeText.textContent = hasChanges ? `${changes.length} 个角色有改动` : '已同步';
  el.resetButton.hidden = !hasChanges || state.saving || state.loading;
  el.saveButton.disabled = !hasChanges || state.saving || state.loading;
  el.saveButton.textContent = hasChanges ? `生效 (${changes.length})` : '生效';

  const shortSha = state.sha ? state.sha.slice(0, 7) : '—';
  el.shaChip.innerHTML = hasChanges
    ? `<span>未提交改动 · 基线</span><code>${shortSha}</code>`
    : `<span>✓ 已同步 ·</span><code>${shortSha}</code>`;

  renderDock();
}

async function loadConfig() {
  const token = el.tokenInput.value.trim();
  if (!token) {
    setLoginStatus('warning', '请先粘贴 GitHub personal access token。');
    el.tokenInput.focus();
    return;
  }
  state.token = token;
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  state.loading = true;
  el.loadButton.disabled = true;
  setLoginStatus('', '<span class="dock-pill is-info"><span class="spinner" aria-hidden="true"></span>正在读取配置…</span>');

  try {
    const loaded = await fetchRemoteFlow(state.token);
    state.data = loaded.data;
    state.originalData = cloneData(loaded.data);
    state.sha = loaded.sha;
    state.dockNotice = null;
    setLoginStatus('', '');
    setWorkspaceVisible(true);
    render(true);
  } catch (error) {
    setWorkspaceVisible(false);
    setLoginStatus('error', errorMessage(error, '载入'));
  } finally {
    state.loading = false;
    el.loadButton.disabled = false;
    if (state.data) updateChromeState();
  }
}

async function reloadConfig(preserveChanges = false) {
  picker.close();
  reportCache.clear();
  const pending = preserveChanges === true ? changedRoles() : [];
  state.loading = true;
  state.dockNotice = null;
  el.reloadButton.disabled = true;
  el.saveButton.disabled = true;
  renderDock();

  try {
    const loaded = await fetchRemoteFlow(state.token);
    state.data = loaded.data;
    state.originalData = cloneData(loaded.data);
    state.sha = loaded.sha;
    pending.forEach(item => {
      const role = state.data.roles[item.name];
      const validModels = state.data.models[item.agent];
      if (role && Array.isArray(validModels) && validModels.includes(item.model)) {
        role.agent = item.agent;
        role.model = item.model;
      }
    });
    state.dockNotice = (preserveChanges === true && pending.length)
      ? { tone: 'warn', label: '● 发现远端更新', html: '已载入最新内容，保留未提交的改动。请再点一次生效。' }
      : null;
    render(false);
  } catch (error) {
    state.dockNotice = { tone: 'err', label: '载入失败', html: errorMessage(error, '载入'), actionLabel: '重试', onAction: () => reloadConfig(false) };
  } finally {
    state.loading = false;
    el.reloadButton.disabled = false;
    if (state.data) updateChromeState();
  }
}

async function saveConfig() {
  picker.close();
  const changes = changedRoles();
  if (!changes.length || state.saving) return;
  state.saving = true;
  state.dockNotice = null;
  updateChromeState();

  try {
    const saved = await putRemoteFlow(state.token, state.data, state.sha, commitMessage(changes));
    state.originalData = cloneData(state.data);
    state.sha = saved.sha;
    const link = saved.commitUrl ? ` · <a href="${saved.commitUrl}" target="_blank" rel="noreferrer">查看提交 ↗</a>` : '';
    state.dockNotice = { tone: 'ok', label: '✓ 已生效', html: `配置已写回 ${REPOSITORY}${link}` };
    render(false);
  } catch (error) {
    if (error && error.status === 409) {
      state.saving = false;
      await reloadConfig(true);
      return;
    }
    state.dockNotice = { tone: 'err', label: '提交失败', html: errorMessage(error, '生效'), actionLabel: '重试', onAction: saveConfig };
  } finally {
    state.saving = false;
    if (state.data) updateChromeState();
  }
}

function resetChanges() {
  if (!state.originalData) return;
  picker.close();
  state.data = cloneData(state.originalData);
  state.dockNotice = null;
  render(false);
}

function logout() {
  picker.close();
  closeReport();
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  state.token = '';
  state.data = null;
  state.originalData = null;
  state.sha = '';
  state.dockNotice = null;
  el.tokenInput.value = '';
  el.flowGrid.innerHTML = '';
  el.wiresLayer.innerHTML = '';
  setLoginStatus('', '');
  setWorkspaceVisible(false);
}

function switchView(view) {
  if (state.view === view) return;
  picker.close();
  state.view = view;
  const onCanvas = view === 'canvas';
  el.tabCanvas.classList.toggle('is-active', onCanvas);
  el.tabCanvas.setAttribute('aria-selected', String(onCanvas));
  el.tabJson.classList.toggle('is-active', !onCanvas);
  el.tabJson.setAttribute('aria-selected', String(!onCanvas));
  el.canvasViewport.hidden = !onCanvas;
  el.zoomControls.hidden = !onCanvas;
  el.flowTabs.hidden = !onCanvas;
  el.flowWhen.hidden = !onCanvas;
  el.jsonPanel.hidden = onCanvas;
  if (onCanvas) {
    drawWires();
    applyTransform();
  } else {
    renderJsonPreview();
  }
}

function repoText(path) {
  if (!reportCache.has(path)) {
    const request = fetchRepoText(state.token, path);
    request.catch(() => reportCache.delete(path));
    reportCache.set(path, request);
  }
  return reportCache.get(path);
}

function reportPage(css, fragment) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>${css}</style>`
    + '<style>body{padding:22px 26px 32px}</style></head>'
    + `<body><div class="r">${fragment}</div></body></html>`;
}

function setReportStatus(html, onRetry) {
  el.reportStatus.hidden = !html;
  el.reportStatus.innerHTML = html;
  if (onRetry) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dock-action';
    btn.textContent = '重试';
    btn.addEventListener('click', onRetry);
    el.reportStatus.appendChild(btn);
  }
}

async function openReport(report) {
  picker.close();
  if (el.reportDrawer.hidden) reportOpener = document.activeElement;
  openReportName = report.name;
  el.reportTitle.textContent = `${report.name}模板`;
  el.reportScrim.hidden = false;
  el.reportDrawer.hidden = false;
  el.reportFrame.hidden = true;
  setReportStatus('<span class="dock-pill is-info"><span class="spinner" aria-hidden="true"></span>正在读取模板…</span>');
  el.reportClose.focus();
  try {
    const [css, fragment] = await Promise.all([repoText('report/kit.css'), repoText(report.example)]);
    if (openReportName !== report.name) return;
    el.reportFrame.srcdoc = reportPage(css, fragment);
    el.reportFrame.hidden = false;
    setReportStatus('');
  } catch (error) {
    if (openReportName !== report.name) return;
    setReportStatus(`<span class="dock-pill is-err">读取失败</span><span class="dock-msg">${errorMessage(error, '载入')}</span>`, () => openReport(report));
  }
}

function closeReport() {
  if (el.reportDrawer.hidden) return;
  openReportName = '';
  el.reportDrawer.hidden = true;
  el.reportScrim.hidden = true;
  el.reportFrame.removeAttribute('srcdoc');
  if (reportOpener && reportOpener.isConnected) reportOpener.focus();
  reportOpener = null;
}

let panDrag = null;
el.canvasViewport.addEventListener('pointerdown', event => {
  if (event.button !== 0 || event.target.closest('.node-card')) return;
  picker.close();
  panDrag = { startX: event.clientX - state.panX, startY: event.clientY - state.panY };
  el.canvasViewport.classList.add('is-panning');
  el.canvasViewport.setPointerCapture(event.pointerId);
});
el.canvasViewport.addEventListener('pointermove', event => {
  if (!panDrag) return;
  state.panX = event.clientX - panDrag.startX;
  state.panY = event.clientY - panDrag.startY;
  applyTransform();
});
const endPan = () => { panDrag = null; el.canvasViewport.classList.remove('is-panning'); };
el.canvasViewport.addEventListener('pointerup', endPan);
el.canvasViewport.addEventListener('pointercancel', endPan);

el.canvasViewport.addEventListener('wheel', event => {
  event.preventDefault();
  if (event.ctrlKey || event.metaKey) {
    const rect = el.canvasViewport.getBoundingClientRect();
    const next = Math.max(0.55, Math.min(1.35, Number((state.zoom * (event.deltaY < 0 ? 1.06 : 0.94)).toFixed(3))));
    zoomAtPoint(next, event.clientX - rect.left, event.clientY - rect.top);
  } else {
    state.panX -= event.deltaX;
    state.panY -= event.deltaY;
    applyTransform();
    picker.close();
  }
}, { passive: false });

el.loadButton.addEventListener('click', loadConfig);
el.tokenInput.addEventListener('keydown', e => { if (e.key === 'Enter') loadConfig(); });
el.reloadButton.addEventListener('click', () => reloadConfig(false));
el.resetButton.addEventListener('click', resetChanges);
el.saveButton.addEventListener('click', saveConfig);
el.logoutButton.addEventListener('click', logout);
el.tabCanvas.addEventListener('click', () => switchView('canvas'));
el.tabJson.addEventListener('click', () => switchView('json'));
el.zoomOutButton.addEventListener('click', () => zoomAtPoint(Math.max(0.55, Math.round((state.zoom - 0.1) * 20) / 20), el.canvasViewport.clientWidth / 2, el.canvasViewport.clientHeight / 2));
el.zoomInButton.addEventListener('click', () => zoomAtPoint(Math.min(1.35, Math.round((state.zoom + 0.1) * 20) / 20), el.canvasViewport.clientWidth / 2, el.canvasViewport.clientHeight / 2));
el.zoomResetButton.addEventListener('click', () => {
  state.zoom = 1;
  state.panX = Math.max(20, (el.canvasViewport.clientWidth - el.flowGrid.offsetWidth) / 2);
  state.panY = Math.max(18, (el.canvasViewport.clientHeight - el.flowGrid.offsetHeight) / 2);
  applyTransform();
  picker.close();
});
el.zoomFitButton.addEventListener('click', () => { picker.close(); fitToViewport(); });
el.reportClose.addEventListener('click', closeReport);
el.reportScrim.addEventListener('click', closeReport);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeReport(); });
window.addEventListener('resize', () => { if (state.data && state.view === 'canvas') { picker.close(); drawWires(); } });

if (state.token) loadConfig();
