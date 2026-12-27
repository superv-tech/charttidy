const SETTINGS_KEY = 'tvab_settings';
const STATS_KEY = 'tvab_stats';
const TAB_COUNTS_KEY = 'tvab_tab_counts';
const LAYOUTS_KEY = 'tvab_saved_layouts';
const DEFAULTS = {
  enabled: true,
  blockPopups: true,
  blockNetwork: true,
  closeWatchlist: true,
};

const el = {
  enabledToggle: document.getElementById('enabledToggle'),
  popupsToggle: document.getElementById('popupsToggle'),
  networkToggle: document.getElementById('networkToggle'),
  watchlistToggle: document.getElementById('watchlistToggle'),
  featureList: document.getElementById('featureList'),
  statusBadge: document.getElementById('statusBadge'),
  statusText: document.getElementById('statusText'),
  tabCount: document.getElementById('tabCount'),
  totalCount: document.getElementById('totalCount'),
  scanNowBtn: document.getElementById('scanNowBtn'),
  notTvNotice: document.getElementById('notTvNotice'),
  openTvBtn: document.getElementById('openTvBtn'),
  split2Btn: document.getElementById('split2Btn'),
  split4Btn: document.getElementById('split4Btn'),
  singleBtn: document.getElementById('singleBtn'),
  saveLayoutBtn: document.getElementById('saveLayoutBtn'),
  savedEmpty: document.getElementById('savedEmpty'),
  savedList: document.getElementById('savedList'),
  toast: document.getElementById('toast'),
  version: document.getElementById('version'),
  tabButtons: Array.from(document.querySelectorAll('[role="tab"]')),
  tabPanels: Array.from(document.querySelectorAll('[role="tabpanel"]')),
};

let settings = { ...DEFAULTS };
let savedLayouts = [];
let editingLayoutId = null;
let layoutBusy = false;
let activeTab = null;
let isTvTab = false;
let toastTimer = null;

function isTradingViewUrl(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === 'tradingview.com' || host.endsWith('.tradingview.com');
  } catch {
    return false;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function showToast(text, isError = false) {
  el.toast.textContent = text;
  el.toast.classList.toggle('is-error', isError);
  el.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.classList.remove('is-visible');
  }, 3200);
}

function render() {
  el.enabledToggle.checked = settings.enabled;
  el.popupsToggle.checked = settings.blockPopups;
  el.networkToggle.checked = settings.blockNetwork;
  if (el.watchlistToggle) el.watchlistToggle.checked = settings.closeWatchlist;

  el.popupsToggle.disabled = !settings.enabled;
  el.networkToggle.disabled = !settings.enabled;
  if (el.watchlistToggle) el.watchlistToggle.disabled = !settings.enabled;

  el.statusBadge.classList.toggle('is-on', settings.enabled);
  el.statusBadge.classList.toggle('is-off', !settings.enabled);
  el.statusText.textContent = settings.enabled ? 'SHIELD ON' : 'SHIELD OFF';
  el.featureList.classList.toggle('is-disabled', !settings.enabled);

  el.notTvNotice.classList.toggle('hidden', isTvTab);
  el.scanNowBtn.classList.toggle('hidden', !isTvTab);
  el.scanNowBtn.disabled = !settings.enabled || !isTvTab;
}

// ─── Saved chart layouts ──────────────────────────────────

function tickerOf(symbol) {
  const raw = String(symbol || '');
  const idx = raw.lastIndexOf(':');
  return idx >= 0 ? raw.slice(idx + 1) : raw;
}

function formatInterval(interval) {
  const raw = String(interval || '').trim();
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    if (n < 60) return `${n}m`;
    if (n % 60 === 0 && n < 1440) return `${n / 60}h`;
    if (n === 1440) return '1D';
    if (n % 1440 === 0) return `${n / 1440}D`;
    return `${n}m`;
  }
  const upper = raw.toUpperCase();
  if (upper === 'D' || upper === 'W' || upper === 'M') return `1${upper}`;
  return raw;
}

function layoutNameFromCells(cells) {
  return (cells || []).map((cell) => tickerOf(cell.symbol)).join(' + ');
}

function layoutMeta(layout) {
  const cells = Array.isArray(layout.cells) ? layout.cells : [];
  const intervals = cells.map((cell) => formatInterval(cell.interval)).join(', ');
  return `${cells.length} charts · ${intervals}`;
}

function cellsKey(cells) {
  return (cells || [])
    .map((cell) => `${String(cell.symbol || '').toUpperCase()}@${String(cell.interval || '60')}`)
    .join('|');
}

function sanitizeSavedLayouts(raw) {
  if (!Array.isArray(raw)) return [];
  const result = [];
  for (const item of raw) {
    if (!item || !Array.isArray(item.cells)) continue;
    const cells = item.cells
      .filter((cell) => cell && typeof cell.symbol === 'string' && cell.symbol.trim())
      .map((cell) => ({
        symbol: cell.symbol.trim().toUpperCase(),
        interval:
          cell.interval != null && String(cell.interval).trim()
            ? String(cell.interval).trim()
            : '60',
      }))
      .slice(0, 4);
    if (cells.length !== 2 && cells.length !== 4) continue;
    const name =
      typeof item.name === 'string' && item.name.trim()
        ? item.name.trim()
        : layoutNameFromCells(cells);
    result.push({
      id:
        typeof item.id === 'string' && item.id
          ? item.id
          : `layout-${result.length}-${Date.now()}`,
      name,
      cells,
      createdAt: Number(item.createdAt) || 0,
    });
  }
  return result;
}

function setLayoutsBusy(busy) {
  layoutBusy = busy;
  el.saveLayoutBtn.disabled = busy;
  el.savedList.querySelectorAll('button').forEach((btn) => {
    btn.disabled = busy;
  });
}

const ICON_PENCIL =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' +
  '<path d="M4 20h4L20 8l-4-4L4 16v4Z" />' +
  '<path d="m13.5 6.5 4 4" />' +
  '</svg>';

const ICON_CHECK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' +
  '<path d="m4 12 5 5L20 6" />' +
  '</svg>';

const ICON_CLOSE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">' +
  '<path d="M6 6l12 12M18 6 6 18" />' +
  '</svg>';

function startRenameLayout(layout) {
  if (layoutBusy || !layout) return;
  editingLayoutId = layout.id;
  renderSavedLayouts();
}

async function onRenameLayout(layout, rawName) {
  if (!layout) return;
  const nextName = String(rawName || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
  if (!nextName || nextName === layout.name) return;

  const previous = savedLayouts;
  const next = savedLayouts.map((item) =>
    item.id === layout.id ? { ...item, name: nextName } : item
  );
  savedLayouts = next;
  renderSavedLayouts();

  try {
    await chrome.storage.local.set({ [LAYOUTS_KEY]: next });
    showToast('Layout renamed.');
  } catch {
    savedLayouts = previous;
    renderSavedLayouts();
    showToast("Couldn't rename the layout.", true);
  }
}

function createSavedRow(layout, index) {
  const row = document.createElement('div');
  row.className = 'saved-row';
  row.style.setProperty('--i', String(index));

  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'saved-open';
  openBtn.dataset.id = layout.id;
  openBtn.title = `Open ${layout.name}`;
  openBtn.disabled = layoutBusy;

  const countBadge = document.createElement('span');
  countBadge.className = 'saved-count';
  countBadge.textContent = String(layout.cells.length);
  countBadge.setAttribute('aria-hidden', 'true');

  const textWrap = document.createElement('span');
  textWrap.className = 'saved-text';

  const name = document.createElement('span');
  name.className = 'saved-name';
  name.textContent = layout.name;
  const meta = document.createElement('span');
  meta.className = 'saved-meta';
  meta.textContent = layoutMeta(layout);
  textWrap.append(name, meta);
  openBtn.append(countBadge, textWrap);
  openBtn.addEventListener('click', () => onApplyLayout(layout));

  const renameBtn = document.createElement('button');
  renameBtn.type = 'button';
  renameBtn.className = 'saved-rename';
  renameBtn.title = 'Rename layout';
  renameBtn.setAttribute('aria-label', `Rename ${layout.name}`);
  renameBtn.disabled = layoutBusy;
  renameBtn.innerHTML = ICON_PENCIL;
  renameBtn.addEventListener('click', () => startRenameLayout(layout));

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'saved-delete';
  delBtn.title = 'Delete layout';
  delBtn.setAttribute('aria-label', `Delete ${layout.name}`);
  delBtn.disabled = layoutBusy;
  delBtn.innerHTML = ICON_CLOSE;
  delBtn.addEventListener('click', () => onDeleteLayout(layout));

  row.append(openBtn, renameBtn, delBtn);
  return row;
}

function createRenameRow(layout, index) {
  const row = document.createElement('div');
  row.className = 'saved-row saved-row--editing';
  row.style.setProperty('--i', String(index));

  const countBadge = document.createElement('span');
  countBadge.className = 'saved-count';
  countBadge.textContent = String(layout.cells.length);
  countBadge.setAttribute('aria-hidden', 'true');

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'saved-rename-input';
  input.value = layout.name;
  input.maxLength = 48;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-label', 'Layout name');

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'saved-rename-action saved-rename-action--save';
  saveBtn.title = 'Save name (Enter)';
  saveBtn.setAttribute('aria-label', 'Save layout name');
  saveBtn.innerHTML = ICON_CHECK;

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'saved-rename-action';
  cancelBtn.title = 'Cancel (Esc)';
  cancelBtn.setAttribute('aria-label', 'Cancel rename');
  cancelBtn.innerHTML = ICON_CLOSE;

  let finished = false;
  const finish = (commit) => {
    if (finished) return;
    finished = true;
    editingLayoutId = null;
    if (commit) {
      const nextName = input.value
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 48);
      if (nextName && nextName !== layout.name) {
        onRenameLayout(layout, nextName);
        return;
      }
    }
    renderSavedLayouts();
  };

  // preventDefault on mousedown keeps the input focused so blur doesn't race click
  saveBtn.addEventListener('mousedown', (event) => event.preventDefault());
  cancelBtn.addEventListener('mousedown', (event) => event.preventDefault());
  saveBtn.addEventListener('click', () => finish(true));
  cancelBtn.addEventListener('click', () => finish(false));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      finish(true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      finish(false);
    }
  });
  input.addEventListener('blur', () => {
    if (!finished) finish(true);
  });

  row.append(countBadge, input, saveBtn, cancelBtn);
  return row;
}

function renderSavedLayouts() {
  el.savedList.textContent = '';
  const hasLayouts = savedLayouts.length > 0;
  el.savedEmpty.classList.toggle('hidden', hasLayouts);
  el.savedList.classList.toggle('hidden', !hasLayouts);
  if (!hasLayouts) {
    editingLayoutId = null;
    return;
  }

  if (editingLayoutId && !savedLayouts.some((layout) => layout.id === editingLayoutId)) {
    editingLayoutId = null;
  }

  savedLayouts.forEach((layout, index) => {
    const row =
      layout.id === editingLayoutId
        ? createRenameRow(layout, index)
        : createSavedRow(layout, index);
    el.savedList.append(row);
  });

  if (editingLayoutId) {
    const input = el.savedList.querySelector('.saved-rename-input');
    if (input) {
      input.focus();
      input.select();
    }
  }
}

async function getActiveTabContext() {
  try {
    const [activeTabInfo] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (activeTabInfo) {
      return { windowId: activeTabInfo.windowId, activeTabId: activeTabInfo.id };
    }
  } catch {
    // ignore — background finds the current window itself
  }
  return {};
}

async function onSaveCurrentLayout() {
  if (layoutBusy) return;
  setLayoutsBusy(true);
  el.saveLayoutBtn.classList.add('is-working');
  el.saveLayoutBtn.setAttribute('aria-busy', 'true');
  showToast('Reading open charts…');
  try {
    const context = await getActiveTabContext();
    const res = await chrome.runtime.sendMessage({ type: 'TVAB_CAPTURE_LAYOUT', ...context });
    const rawCells = res && res.ok && Array.isArray(res.cells) ? res.cells : [];
    if (rawCells.length !== 2 && rawCells.length !== 4) {
      showToast('Open a 2- or 4-chart layout first.', true);
      return;
    }

    const cells = rawCells.map((cell) => ({
      symbol: String(cell.symbol || '').trim().toUpperCase(),
      interval:
        cell.interval != null && String(cell.interval).trim()
          ? String(cell.interval).trim()
          : '60',
    }));
    if (savedLayouts.some((layout) => cellsKey(layout.cells) === cellsKey(cells))) {
      showToast('This layout is already saved.');
      return;
    }

    const layout = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `layout-${Date.now()}`,
      name: layoutNameFromCells(cells),
      cells,
      createdAt: Date.now(),
    };
    const next = [layout, ...savedLayouts];
    await chrome.storage.local.set({ [LAYOUTS_KEY]: next });
    savedLayouts = next;
    renderSavedLayouts();
    showToast('Layout saved.');
  } catch {
    showToast("Couldn't read the open charts.", true);
  } finally {
    setLayoutsBusy(false);
    el.saveLayoutBtn.classList.remove('is-working');
    el.saveLayoutBtn.removeAttribute('aria-busy');
  }
}

async function onApplyLayout(layout) {
  if (layoutBusy || !layout || !Array.isArray(layout.cells)) return;
  setLayoutsBusy(true);
  showToast(`Opening ${layout.name}…`);
  try {
    const context = await getActiveTabContext();
    const res = await chrome.runtime.sendMessage({
      type: 'TVAB_APPLY_LAYOUT',
      cells: layout.cells,
      layoutId: layout.id,
      layoutName: layout.name,
      bounds: getScreenBounds(),
      ...context,
    });
    if (!res || !res.ok) {
      showToast("Couldn't open the layout.", true);
      return;
    }
    if (res.alreadyOpen) {
      showToast(`Switched to ${layout.name}.`);
    } else if (res.mode === 'split-view') {
      showToast('2 charts opened side by side.');
    } else {
      showToast(`Opened ${res.count} TradingView windows.`);
    }
  } catch {
    showToast("Couldn't open the layout.", true);
  } finally {
    setLayoutsBusy(false);
  }
}

async function onDeleteLayout(layout) {
  if (layoutBusy || !layout) return;
  const previous = savedLayouts;
  const next = savedLayouts.filter((item) => item.id !== layout.id);
  savedLayouts = next;
  renderSavedLayouts();
  try {
    await chrome.storage.local.set({ [LAYOUTS_KEY]: next });
    showToast('Layout deleted.');
  } catch {
    savedLayouts = previous;
    renderSavedLayouts();
    showToast("Couldn't delete the layout.", true);
  }
}

async function saveSettings(patch) {
  settings = { ...settings, ...patch };
  render();
  try {
    await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
  } catch {
    showToast("Couldn't save settings.", true);
  }
}

function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function setStatValue(node, rawValue) {
  if (!node) return;
  const target = Math.max(0, Math.round(Number(rawValue) || 0));
  const from = Number(node.dataset.value || '0');
  node.dataset.value = String(target);

  if (node._countFrame) {
    cancelAnimationFrame(node._countFrame);
    node._countFrame = null;
  }

  if (from === target || prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
    node.textContent = String(target);
    return;
  }

  const start = performance.now();
  const duration = 520;
  const step = (now) => {
    const progress = Math.min(1, Math.max(0, (now - start) / duration));
    const eased = 1 - Math.pow(1 - progress, 3);
    node.textContent = String(Math.round(from + (target - from) * eased));
    if (progress < 1) {
      node._countFrame = requestAnimationFrame(step);
    } else {
      node._countFrame = null;
      node.textContent = String(target);
    }
  };
  node._countFrame = requestAnimationFrame(step);
  node.classList.remove('is-bump');
  void node.offsetWidth;
  node.classList.add('is-bump');
}

async function updateTotalCount() {
  try {
    const data = await chrome.storage.local.get(STATS_KEY);
    const stats = data[STATS_KEY] || {};
    setStatValue(el.totalCount, stats.totalClosed || 0);
  } catch {
    setStatValue(el.totalCount, 0);
  }
}

async function updateTabCount() {
  if (!activeTab || typeof activeTab.id !== 'number') {
    setStatValue(el.tabCount, 0);
    return;
  }
  try {
    const data = await chrome.storage.session.get(TAB_COUNTS_KEY);
    const counts = data[TAB_COUNTS_KEY] || {};
    setStatValue(el.tabCount, counts[activeTab.id] || 0);
  } catch {
    setStatValue(el.tabCount, 0);
  }
}

async function refreshCounts() {
  await Promise.all([updateTotalCount(), updateTabCount()]);
}

async function sendScan(tabId) {
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: 'TVAB_SCAN_NOW' });
    return res && typeof res === 'object' ? res : null;
  } catch {
    return null;
  }
}

async function onScanNow() {
  if (!activeTab || typeof activeTab.id !== 'number' || !isTvTab) return;
  const tabId = activeTab.id;

  el.scanNowBtn.disabled = true;
  el.scanNowBtn.classList.add('is-working');
  el.scanNowBtn.setAttribute('aria-busy', 'true');
  showToast('Scanning page…');

  try {
    let res = await sendScan(tabId);

    if (!res) {
      // TradingView tab was open before the extension was installed → inject content script manually
      try {
        await chrome.scripting.insertCSS({ target: { tabId }, files: ['content/content.css'] });
        await chrome.scripting.executeScript({ target: { tabId }, files: ['content/content.js'] });
        await sleep(150);
        res = await sendScan(tabId);
      } catch {
        res = null;
      }
    }

    if (!res) {
      showToast("Couldn't reach the page. Reload TradingView.", true);
    } else if (res.reason === 'popups-off') {
      showToast('Promo popups are turned off.', true);
    } else if (res.reason === 'disabled') {
      showToast('Blocking is turned off.', true);
    } else if (res.closed > 0) {
      showToast(res.closed === 1 ? 'Closed 1 popup.' : `Closed ${res.closed} popups.`);
      await sleep(120);
      await refreshCounts();
    } else {
      showToast('No promo popups are showing.');
    }
  } catch {
    showToast("Couldn't scan this tab. Reload TradingView.", true);
  } finally {
    el.scanNowBtn.disabled = !settings.enabled || !isTvTab;
    el.scanNowBtn.classList.remove('is-working');
    el.scanNowBtn.removeAttribute('aria-busy');
  }
}

async function init() {
  el.version.textContent = `v${chrome.runtime.getManifest().version}`;

  try {
    const [data, tabs] = await Promise.all([
      chrome.storage.local.get([SETTINGS_KEY, STATS_KEY, LAYOUTS_KEY]),
      chrome.tabs.query({ active: true, currentWindow: true }),
    ]);

    settings = { ...DEFAULTS, ...(data[SETTINGS_KEY] || {}) };
    const stats = data[STATS_KEY] || {};
    setStatValue(el.totalCount, stats.totalClosed || 0);
    savedLayouts = sanitizeSavedLayouts(data[LAYOUTS_KEY]);
    activeTab = tabs && tabs[0] ? tabs[0] : null;
    isTvTab = isTradingViewUrl(activeTab && activeTab.url ? activeTab.url : '');
  } catch {
    settings = { ...DEFAULTS };
    savedLayouts = [];
    isTvTab = false;
  }

  render();
  renderSavedLayouts();
  await updateTabCount();
}

el.enabledToggle.addEventListener('change', () => {
  saveSettings({ enabled: el.enabledToggle.checked });
});

el.popupsToggle.addEventListener('change', () => {
  saveSettings({ blockPopups: el.popupsToggle.checked });
});

el.networkToggle.addEventListener('change', () => {
  saveSettings({ blockNetwork: el.networkToggle.checked });
});

if (el.watchlistToggle) {
  el.watchlistToggle.addEventListener('change', () => {
    saveSettings({ closeWatchlist: el.watchlistToggle.checked });
  });
}

el.scanNowBtn.addEventListener('click', onScanNow);

el.openTvBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: 'https://www.tradingview.com/' });
});

function getScreenBounds() {
  const screenInfo = window.screen || {};
  const width = Number(screenInfo.availWidth) || Number(screenInfo.width) || 1440;
  const height = Number(screenInfo.availHeight) || Number(screenInfo.height) || 900;
  const left = Number.isFinite(Number(screenInfo.availLeft)) ? Number(screenInfo.availLeft) : 0;
  const top = Number.isFinite(Number(screenInfo.availTop)) ? Number(screenInfo.availTop) : 0;
  return { left, top, width, height };
}

async function onSingleChart() {
  if (!el.singleBtn || el.singleBtn.disabled) return;
  el.singleBtn.disabled = true;
  el.singleBtn.classList.add('is-working');
  showToast('Switching to a single chart…');
  try {
    const context = await getActiveTabContext();
    const res = await chrome.runtime.sendMessage({ type: 'TVAB_SINGLE_CHART', ...context });
    if (!res || !res.ok) {
      showToast("Couldn't switch to a single chart.", true);
      return;
    }
    showToast(res.already ? 'Already showing a single chart.' : 'Single chart view restored.');
  } catch {
    // Popup may close when the chart window takes focus — not an error.
  } finally {
    el.singleBtn.disabled = false;
    el.singleBtn.classList.remove('is-working');
  }
}

async function onSplitCharts(count) {
  const btn = count === 2 ? el.split2Btn : el.split4Btn;
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.classList.add('is-working');
  showToast(`Opening ${count} charts…`);
  try {
    const context = await getActiveTabContext();
    const res = await chrome.runtime.sendMessage({
      type: 'TVAB_SPLIT_CHARTS',
      count,
      bounds: getScreenBounds(),
      ...context,
    });
    if (!res || !res.ok) {
      showToast("Couldn't set up the layout. Try again.", true);
      return;
    }
    if (res.mode === 'split-view') {
      showToast(
        res.already
          ? '2 charts are already side by side.'
          : '2 charts opened side by side.'
      );
    } else {
      showToast(`Opened ${res.count} TradingView windows.`);
    }
  } catch {
    // Popup closes itself when a TradingView window takes focus — not an error.
  } finally {
    btn.disabled = false;
    btn.classList.remove('is-working');
  }
}

el.split2Btn.addEventListener('click', () => onSplitCharts(2));
el.split4Btn.addEventListener('click', () => onSplitCharts(4));
el.singleBtn.addEventListener('click', onSingleChart);
el.saveLayoutBtn.addEventListener('click', onSaveCurrentLayout);

if (chrome.storage && chrome.storage.onChanged) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[STATS_KEY]) updateTotalCount();
    if (area === 'local' && changes[LAYOUTS_KEY]) {
      savedLayouts = sanitizeSavedLayouts(changes[LAYOUTS_KEY].newValue);
      renderSavedLayouts();
    }
    if (area === 'session' && changes[TAB_COUNTS_KEY]) updateTabCount();
  });
}

// ─── Tabs (Shield / Chart split) ──────────────────────────

function activateTab(name, focusTab = false) {
  if (!el.tabButtons.length) return;
  el.tabButtons.forEach((btn) => {
    const active = btn.dataset.tab === name;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
    btn.tabIndex = active ? 0 : -1;
    if (active && focusTab) btn.focus();
  });
  el.tabPanels.forEach((panel) => {
    panel.hidden = panel.dataset.panel !== name;
  });
}

el.tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => activateTab(btn.dataset.tab));
  btn.addEventListener('keydown', (event) => {
    const current = el.tabButtons.indexOf(btn);
    let next = null;
    if (event.key === 'ArrowRight') next = (current + 1) % el.tabButtons.length;
    else if (event.key === 'ArrowLeft') next = (current - 1 + el.tabButtons.length) % el.tabButtons.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = el.tabButtons.length - 1;
    if (next == null) return;
    event.preventDefault();
    activateTab(el.tabButtons[next].dataset.tab, true);
  });
});

// ─── Hero wireframe torus (canvas 2D) ─────────────────────

function initTorus() {
  const canvas = document.getElementById('torusCanvas');
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = prefersReducedMotion();
  let width = 0;
  let height = 0;
  let rafId = 0;
  let lastDraw = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }

  const U_LINES = 20;
  const V_LINES = 9;
  const U_SEG = 18;
  const V_SEG = 26;

  function projectPoint(u, v, spin, tilt, cx, cy, majorR, minorR, persp) {
    const ring = majorR + minorR * Math.cos(v);
    const x0 = ring * Math.cos(u);
    const y0 = ring * Math.sin(u);
    const z0 = minorR * Math.sin(v);

    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const y1 = y0 * ct - z0 * st;
    const z1 = y0 * st + z0 * ct;

    const ca = Math.cos(spin);
    const sa = Math.sin(spin);
    const x2 = x0 * ca + z1 * sa;
    const z2 = -x0 * sa + z1 * ca;

    const scale = persp / (persp + z2);
    return { x: cx + x2 * scale, y: cy - y1 * scale, z: z2 };
  }

  function strokePolyline(points, majorR) {
    let prev = points[0];
    for (let i = 1; i < points.length; i++) {
      const cur = points[i];
      const midZ = (prev.z + cur.z) / 2;
      const near = Math.min(1, Math.max(0, (majorR - midZ) / (2 * majorR)));
      const alpha = 0.1 + near * 0.58;
      const front = near > 0.52;

      if (front) {
        ctx.globalAlpha = alpha * 0.18;
        ctx.strokeStyle = '#84e0f7';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(cur.x, cur.y);
        ctx.stroke();
      }

      ctx.globalAlpha = front ? Math.min(0.95, alpha + 0.22) : alpha * 0.8 + 0.08;
      ctx.strokeStyle = front ? '#b6f0ff' : '#5f7b8e';
      ctx.lineWidth = front ? 1 : 0.75;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(cur.x, cur.y);
      ctx.stroke();
      prev = cur;
    }
  }

  function render(timeMs) {
    if (!width && !resize()) return;
    ctx.clearRect(0, 0, width, height);

    const t = reducedMotion ? 0.9 : timeMs / 1000;
    const cx = width * 0.765;
    const cy = height * 0.54;
    const majorR = Math.min(width * 0.145, height * 0.44) * (1 + 0.02 * Math.sin(t * 0.9));
    const minorR = majorR * 0.37;
    const tilt = -1.12;
    const spin = 0.55 + t * 0.28;
    const persp = majorR * 3.6;

    const glowY = cy + majorR * 0.42;
    const glow = ctx.createRadialGradient(cx, glowY, 0, cx, glowY, majorR * 1.55);
    glow.addColorStop(0, 'rgba(132, 224, 247, 0.22)');
    glow.addColorStop(0.45, 'rgba(132, 224, 247, 0.07)');
    glow.addColorStop(1, 'rgba(132, 224, 247, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < U_LINES; i++) {
      const u = (i / U_LINES) * Math.PI * 2;
      const pts = [];
      for (let j = 0; j <= U_SEG; j++) {
        const v = (j / U_SEG) * Math.PI * 2;
        pts.push(projectPoint(u, v, spin, tilt, cx, cy, majorR, minorR, persp));
      }
      strokePolyline(pts, majorR);
    }

    for (let k = 0; k < V_LINES; k++) {
      const v = (k / V_LINES) * Math.PI * 2 + 0.2;
      const pts = [];
      for (let j = 0; j <= V_SEG; j++) {
        const u = (j / V_SEG) * Math.PI * 2;
        pts.push(projectPoint(u, v, spin, tilt, cx, cy, majorR, minorR, persp));
      }
      strokePolyline(pts, majorR);
    }

    ctx.globalCompositeOperation = 'lighter';
    for (let p = 0; p < 3; p++) {
      const u = t * 0.85 + (p * Math.PI * 2) / 3 + spin * 0.5;
      const v = Math.PI * 0.55;
      const pt = projectPoint(u, v, spin, tilt, cx, cy, majorR, minorR, persp);
      const pulse = 0.6 + 0.4 * Math.sin(t * 3 + p * 2.1);
      const halo = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 9);
      halo.addColorStop(0, 'rgba(220, 249, 255, ' + (0.75 * pulse).toFixed(3) + ')');
      halo.addColorStop(0.35, 'rgba(132, 224, 247, ' + (0.28 * pulse).toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(132, 224, 247, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    rafId = 0;
    if (document.hidden) return;
    if (!lastDraw || now - lastDraw >= 32) {
      lastDraw = now;
      render(now);
    }
    if (!reducedMotion) rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (rafId) return;
    if (reducedMotion) {
      render(0);
      return;
    }
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  window.addEventListener('resize', () => {
    if (!resize()) return;
    lastDraw = 0;
    if (reducedMotion) render(0);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
    } else {
      lastDraw = 0;
      start();
    }
  });

  resize();
  start();
}

activateTab('split');
initTorus();
init();
