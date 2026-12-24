export const AGENT_ICONS = {
  kiro: '<svg viewBox="0 0 16 16"><path d="M8 2.25 9.6 6.4 13.75 8 9.6 9.6 8 13.75 6.4 9.6 2.25 8 6.4 6.4 8 2.25Z"/></svg>',
  codex: '<svg viewBox="0 0 16 16"><rect x="2.5" y="3" width="11" height="10" rx="2"/><path d="m5.5 6.75 1.75 1.5-1.75 1.5M8.5 9.75h2"/></svg>',
  antigravity: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5"/><path d="M3 8h10M8 2.5c1.7 1.6 1.7 9.4 0 11M8 2.5c-1.7 1.6-1.7 9.4 0 11"/></svg>',
  pi: '<svg viewBox="0 0 16 16"><path d="M3.5 5.25h9M6.25 5.25v6.5M10.25 5.25v5.25a1.25 1.25 0 0 0 2 1"/></svg>'
};

const FALLBACK_ICON = '<svg viewBox="0 0 16 16"><path d="m5.5 4.75-3.25 3.25 3.25 3.25"/><path d="m10.5 4.75 3.25 3.25-3.25 3.25"/></svg>';

export function createModelPicker({ popoverEl, searchEl, agentsEl, listEl, getModelsMap, getRolePair, onSelect, onActiveChange }) {
  let target = null;
  let activeKey = '';
  let agentFilter = 'all';
  let focusIndex = 0;
  let items = [];

  function position(cardEl) {
    const rect = cardEl.getBoundingClientRect();
    const popW = popoverEl.offsetWidth || 336;
    const popH = popoverEl.offsetHeight || 390;
    const gap = 12;

    let left = rect.right + gap;
    if (left + popW > window.innerWidth - 14) {
      left = Math.max(14, rect.left - popW - gap);
    }
    let top = rect.top - 6;
    if (top + popH > window.innerHeight - 14) {
      top = Math.max(14, window.innerHeight - popH - 14);
    }
    popoverEl.style.left = `${Math.round(left)}px`;
    popoverEl.style.top = `${Math.round(top)}px`;
  }

  function setFocus(index) {
    focusIndex = index;
    items.forEach((item, idx) => item.element.classList.toggle('is-focused', idx === index));
  }

  function renderAgentTabs() {
    agentsEl.innerHTML = '';
    const agents = ['all', ...Object.keys(getModelsMap())];
    agents.forEach(agent => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `agent-tab${agentFilter === agent ? ' is-active' : ''}`;
      if (agent !== 'all') {
        const dot = document.createElement('span');
        dot.className = 'agent-dot';
        dot.dataset.agent = agent;
        btn.appendChild(dot);
      }
      const label = document.createElement('span');
      label.textContent = agent === 'all' ? '全部' : agent;
      btn.appendChild(label);
      btn.addEventListener('click', () => {
        agentFilter = agent;
        renderAgentTabs();
        renderOptions(false);
        searchEl.focus();
      });
      agentsEl.appendChild(btn);
    });
  }

  function buildOptionRow(agent, model, isSelected, isOriginal, itemIndex) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', String(isSelected));
    btn.className = `picker-option${isSelected ? ' is-selected' : ''}`;

    const parts = model.split('/');
    const spansHtml = parts.map((_, idx) => (
      idx < parts.length - 1 ? '<span class="picker-opt-ns"></span>' : '<span class="picker-opt-core"></span>'
    )).join('');

    btn.innerHTML = `
      <span class="picker-opt-left">
        <span class="picker-opt-icon" aria-hidden="true">${AGENT_ICONS[agent] || FALLBACK_ICON}</span>
        <span class="picker-opt-name">${spansHtml}</span>
      </span>
      <span class="picker-opt-meta"></span>
    `;
    const spans = btn.querySelectorAll('.picker-opt-name > span');
    parts.forEach((part, idx) => {
      spans[idx].textContent = idx < parts.length - 1 ? `${part}/` : part;
    });

    const metaLabel = isSelected ? '✓ 当前' : (isOriginal ? '原始' : agent);
    btn.querySelector('.picker-opt-meta').textContent = metaLabel;

    btn.addEventListener('mouseenter', () => setFocus(itemIndex));
    btn.addEventListener('click', () => choose(agent, model));
    return btn;
  }

  function renderOptions(scrollToSelected) {
    if (!target) return;
    const { current, original } = getRolePair(target.stageIndex, target.roleIndex);
    const modelsMap = getModelsMap();
    const query = searchEl.value.trim().toLowerCase();

    listEl.innerHTML = '';
    items = [];
    let selectedFlatIndex = 0;

    Object.keys(modelsMap).forEach(agent => {
      if (agentFilter !== 'all' && agentFilter !== agent) return;
      const matched = modelsMap[agent].filter(m => !query || `${agent} ${m}`.toLowerCase().includes(query));
      if (!matched.length) return;

      const header = document.createElement('div');
      header.className = 'picker-group-label';
      header.innerHTML = `<span>${agent}</span><span>${matched.length}</span>`;
      listEl.appendChild(header);

      matched.forEach(model => {
        const isSelected = current.agent === agent && current.model === model;
        const isOriginal = original.agent === agent && original.model === model;
        const idx = items.length;
        if (isSelected) selectedFlatIndex = idx;
        const row = buildOptionRow(agent, model, isSelected, isOriginal, idx);
        items.push({ agent, model, element: row });
        listEl.appendChild(row);
      });
    });

    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'picker-empty';
      empty.textContent = '没有匹配的 Agent 或模型';
      listEl.appendChild(empty);
      focusIndex = -1;
      return;
    }

    setFocus(selectedFlatIndex);
    if (scrollToSelected && items[selectedFlatIndex]) {
      items[selectedFlatIndex].element.scrollIntoView({ block: 'nearest' });
    }
  }

  function choose(agent, model) {
    if (!target) return;
    const currentTarget = target;
    close();
    onSelect(currentTarget, agent, model);
    currentTarget.cardEl.focus();
  }

  function open(cardEl, stageIndex, roleIndex) {
    const key = `role-${stageIndex}-${roleIndex}`;
    if (!popoverEl.hidden && activeKey === key) {
      close();
      return;
    }
    document.querySelectorAll('.node-card.is-open').forEach(n => n.classList.remove('is-open'));
    cardEl.classList.add('is-open');
    activeKey = key;
    target = { cardEl, stageIndex, roleIndex };
    agentFilter = 'all';
    searchEl.value = '';
    popoverEl.hidden = false;

    renderAgentTabs();
    renderOptions(true);
    position(cardEl);
    onActiveChange(key);
    searchEl.focus();
  }

  function close() {
    if (popoverEl.hidden) return;
    popoverEl.hidden = true;
    document.querySelectorAll('.node-card.is-open').forEach(n => n.classList.remove('is-open'));
    activeKey = '';
    target = null;
    onActiveChange('');
  }

  searchEl.addEventListener('input', () => renderOptions(false));

  popoverEl.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      const prevCard = target ? target.cardEl : null;
      close();
      if (prevCard) prevCard.focus();
      return;
    }
    if (!items.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = (focusIndex + 1) % items.length;
      setFocus(next);
      items[next].element.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = (focusIndex - 1 + items.length) % items.length;
      setFocus(prev);
      items[prev].element.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const picked = items[focusIndex];
      if (picked) choose(picked.agent, picked.model);
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === '/' && !popoverEl.hidden && document.activeElement !== searchEl) {
      event.preventDefault();
      searchEl.focus();
    }
  });

  document.addEventListener('pointerdown', event => {
    if (popoverEl.hidden) return;
    if (event.target.closest('#pickerPopover') || event.target.closest('.node-card.is-role')) return;
    close();
  });

  return { open, close, getActiveKey: () => activeKey };
}
