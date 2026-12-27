/**
 * ChartTidy — Service Worker (MV3)
 *
 * Quản lý:
 *  - Bật/tắt ruleset declarativeNetRequest theo settings
 *  - Đếm số popup/banner đã đóng (tổng + theo tab) và cập nhật badge
 *  - Chia 2 hoặc 4 cửa sổ TradingView thật (2×1 / 2×2) trên màn hình
 */

const RULESET_ID = 'tv_adblock_rules';
const SETTINGS_KEY = 'tvab_settings';
const STATS_KEY = 'tvab_stats';
const TAB_COUNTS_KEY = 'tvab_tab_counts';
const SPLIT_WINDOWS_KEY = 'tvab_split_windows';
const OPEN_LAYOUT_REGISTRY_KEY = 'tvab_open_layout_registry';

const SPLIT_ALLOWED_COUNTS = [2, 4];
// Mã mặc định cho các cửa sổ chart mới khi người dùng chưa có đủ tab TradingView đang mở.
const SPLIT_DEFAULT_CELLS = [
  { symbol: 'OANDA:XAUUSD', interval: '60' },
  { symbol: 'BINANCE:BTCUSDT', interval: '60' },
  { symbol: 'FX:EURUSD', interval: '60' },
  { symbol: 'CAPITALCOM:US500', interval: '60' },
];

const DEFAULTS = {
  enabled: true,
  blockPopups: true,
  blockNetwork: true,
  closeWatchlist: true,
};

const BADGE_COLOR = '#ef5350';
const BADGE_OFF_COLOR = '#787b86';

async function getSettings() {
  const data = await chrome.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULTS, ...(data[SETTINGS_KEY] || {}) };
}

async function syncRuleset() {
  const settings = await getSettings();
  const shouldBlock = settings.enabled && settings.blockNetwork;
  try {
    const enabledIds = await chrome.declarativeNetRequest.getEnabledRulesets();
    const isEnabled = enabledIds.includes(RULESET_ID);
    if (shouldBlock && !isEnabled) {
      await chrome.declarativeNetRequest.updateEnabledRulesets({ enableRulesetIds: [RULESET_ID] });
    } else if (!shouldBlock && isEnabled) {
      await chrome.declarativeNetRequest.updateEnabledRulesets({ disableRulesetIds: [RULESET_ID] });
    }
  } catch (err) {
    console.warn('[TVAB] Không cập nhật được ruleset:', err);
  }
}

async function getTabCounts() {
  try {
    const data = await chrome.storage.session.get(TAB_COUNTS_KEY);
    return data[TAB_COUNTS_KEY] || {};
  } catch {
    return {};
  }
}

async function setTabCounts(counts) {
  try {
    await chrome.storage.session.set({ [TAB_COUNTS_KEY]: counts });
  } catch {
    // storage.session không khả dụng trên trình duyệt quá cũ — bỏ qua
  }
}

async function setTabBadge(tabId, count) {
  if (typeof tabId !== 'number') return;
  try {
    if (count > 0) {
      await chrome.action.setBadgeBackgroundColor({ tabId, color: BADGE_COLOR });
      try {
        if (chrome.action.setBadgeTextColor) {
          await chrome.action.setBadgeTextColor({ tabId, color: '#ffffff' });
        }
      } catch {
        // setBadgeTextColor chỉ có từ Chrome 110+
      }
      await chrome.action.setBadgeText({ tabId, text: String(count) });
    } else {
      await chrome.action.setBadgeText({ tabId, text: '' });
    }
  } catch {
    // tab có thể đã bị đóng
  }
}

async function refreshAllBadges() {
  const settings = await getSettings();
  const counts = await getTabCounts();
  let tabs = [];
  try {
    tabs = await chrome.tabs.query({});
  } catch {
    return;
  }

  for (const tab of tabs) {
    if (typeof tab.id !== 'number') continue;
    try {
      if (!settings.enabled) {
        await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: BADGE_OFF_COLOR });
        await chrome.action.setBadgeText({ tabId: tab.id, text: 'OFF' });
      } else {
        await setTabBadge(tab.id, counts[tab.id] || 0);
      }
    } catch {
      // bỏ qua tab lỗi
    }
  }
}

// ─── Chia màn hình TradingView thật (2×1 / 2×2) ────────────

function isTvChartUrl(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (host !== 'tradingview.com' && !host.endsWith('.tradingview.com')) return false;
    const path = u.pathname.toLowerCase();
    return path === '/chart' || path.startsWith('/chart/') || path.startsWith('/symbols/');
  } catch {
    return false;
  }
}

function buildChartUrl(cell) {
  const symbol = encodeURIComponent(cell.symbol);
  const interval = encodeURIComponent(String(cell.interval));
  return `https://www.tradingview.com/chart/?symbol=${symbol}&interval=${interval}`;
}

function symbolKeyFromUrl(url) {
  try {
    const u = new URL(url);
    const symbol = u.searchParams.get('symbol');
    return symbol ? symbol.trim().toUpperCase() : '';
  } catch {
    return '';
  }
}

function sanitizeSplitArea(bounds) {
  const num = (value, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.round(n) : fallback;
  };
  return {
    left: num(bounds && bounds.left, 0),
    top: num(bounds && bounds.top, 0),
    width: Math.max(640, num(bounds && bounds.width, 1440)),
    height: Math.max(480, num(bounds && bounds.height, 900)),
  };
}

async function getTrackedSplitWindowIds() {
  try {
    const data = await chrome.storage.session.get(SPLIT_WINDOWS_KEY);
    const ids = data[SPLIT_WINDOWS_KEY];
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'number') : [];
  } catch {
    return [];
  }
}

async function setTrackedSplitWindowIds(ids) {
  try {
    await chrome.storage.session.set({ [SPLIT_WINDOWS_KEY]: ids });
  } catch {
    // storage.session không khả dụng — bỏ qua
  }
}

// Chỉ dùng lại các cửa sổ popup do extension tạo và vẫn đang mở chart TradingView.
async function resolveTrackedWindows(ids) {
  const windows = [];
  for (const id of ids) {
    try {
      const win = await chrome.windows.get(id, { populate: true });
      const tabs = win.tabs || [];
      if (win.type === 'popup' && tabs.length > 0 && tabs.every((tab) => isTvChartUrl(tab.url))) {
        windows.push(win);
      }
    } catch {
      // cửa sổ đã bị đóng
    }
  }
  return windows;
}

// Lấy URL các tab chart TradingView đang mở (ưu tiên tab đang active / dùng gần nhất).
async function getOpenTvChartUrls() {
  let tabs = [];
  try {
    tabs = await chrome.tabs.query({});
  } catch {
    return [];
  }

  let activeTabId = null;
  try {
    const [active] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (active && isTvChartUrl(active.url)) activeTabId = active.id;
  } catch {
    // bỏ qua
  }

  const chartTabs = tabs.filter((tab) => tab && isTvChartUrl(tab.url));
  chartTabs.sort((a, b) => {
    const activeDiff = Number(b.id === activeTabId) - Number(a.id === activeTabId);
    if (activeDiff !== 0) return activeDiff;
    return (b.lastAccessed || 0) - (a.lastAccessed || 0);
  });

  const urls = [];
  for (const tab of chartTabs) {
    if (tab.url && !urls.includes(tab.url)) urls.push(tab.url);
  }
  return urls;
}

function buildNewChartUrlPool(needed, usedUrls, openUrls) {
  const picked = [];
  const used = new Set(usedUrls);
  const usedSymbols = new Set();
  usedUrls.forEach((url) => {
    const key = symbolKeyFromUrl(url);
    if (key) usedSymbols.add(key);
  });

  const push = (url) => {
    if (picked.length >= needed || !url || used.has(url)) return;
    picked.push(url);
    used.add(url);
    const key = symbolKeyFromUrl(url);
    if (key) usedSymbols.add(key);
  };

  // Ưu tiên chart TradingView người dùng đang mở (tab active lên đầu)
  for (const url of openUrls) push(url);

  // Bổ sung bằng mã mặc định, ưu tiên mã chưa trùng symbol
  for (const cell of SPLIT_DEFAULT_CELLS) {
    if (picked.length >= needed) break;
    if (usedSymbols.has(cell.symbol.toUpperCase())) continue;
    push(buildChartUrl(cell));
  }

  // Fallback nếu vẫn thiếu
  for (const cell of SPLIT_DEFAULT_CELLS) {
    if (picked.length >= needed) break;
    push(buildChartUrl(cell));
  }
  while (picked.length < needed) {
    picked.push(buildChartUrl(SPLIT_DEFAULT_CELLS[picked.length % SPLIT_DEFAULT_CELLS.length]));
  }

  return picked;
}

function supportsSplitViewApi() {
  return typeof chrome.tabs.createSplit === 'function' && typeof chrome.tabs.unsplit === 'function';
}

async function closeTrackedPopupWindows() {
  const ids = await getTrackedSplitWindowIds();
  if (!ids.length) return;
  const windows = await resolveTrackedWindows(ids);
  for (const win of windows) {
    try {
      await chrome.windows.remove(win.id);
    } catch {
      // bỏ qua
    }
  }
  await setTrackedSplitWindowIds([]);
}

function isUnsplittableTab(tab) {
  return !tab || tab.splitViewId == null || tab.splitViewId === -1;
}

async function getContextWindow(context) {
  const requestedWindowId =
    context && Number.isInteger(context.windowId) ? context.windowId : null;

  let win = null;
  if (requestedWindowId != null) {
    try {
      win = await chrome.windows.get(requestedWindowId, { populate: true });
    } catch {
      win = null;
    }
  }
  if (!win) {
    try {
      win = await chrome.windows.getLastFocused({ populate: true });
    } catch {
      win = null;
    }
  }
  return win;
}

async function findSplitTargetWindow(context) {
  let win = await getContextWindow(context);
  if (!win || win.type !== 'normal') {
    try {
      const all = await chrome.windows.getAll({ populate: true });
      win = all.find((w) => w.type === 'normal') || win;
    } catch {
      // ignore
    }
  }
  return win;
}

// Chia 2 chart cạnh nhau trong CÙNG một cửa sổ Chrome bằng Split View API (Chrome 155+).
// Tab đang mở của người dùng được giữ nguyên làm pane trái; pane phải dùng chart TradingView
// khác đang mở (nếu có) hoặc mã mặc định.
async function splitChartsInWindow(context) {
  const win = await findSplitTargetWindow(context);
  if (!win) throw new Error('No Chrome window found');

  const tabs = Array.isArray(win.tabs) ? win.tabs : [];
  const activeTab =
    (context && tabs.find((tab) => tab.id === context.activeTabId)) ||
    tabs.find((tab) => tab.active) ||
    null;

  let baseTab = null;

  if (activeTab && isTvChartUrl(activeTab.url)) {
    if (!isUnsplittableTab(activeTab)) {
      const partner = tabs.find(
        (tab) => tab.id !== activeTab.id && tab.splitViewId === activeTab.splitViewId
      );
      if (partner && isTvChartUrl(partner.url)) {
        await closeTrackedPopupWindows();
        return { count: 2, already: true, focusWindowId: win.id };
      }
      try {
        await chrome.tabs.unsplit(activeTab.splitViewId);
        baseTab = activeTab;
      } catch (err) {
        console.warn('[TVAB] Không tách được split view cũ:', err);
      }
    } else {
      baseTab = activeTab;
    }
  }

  if (!baseTab) {
    baseTab =
      tabs.find(
        (tab) =>
          tab.id !== (activeTab && activeTab.id) &&
          isTvChartUrl(tab.url) &&
          isUnsplittableTab(tab)
      ) || null;
  }

  const usedUrls = baseTab && baseTab.url ? [baseTab.url] : [];
  const openUrls = await getOpenTvChartUrls();
  const urlPool = buildNewChartUrlPool(baseTab ? 1 : 2, usedUrls, openUrls);

  if (!baseTab) {
    const firstUrl = urlPool.shift() || buildChartUrl(SPLIT_DEFAULT_CELLS[0]);
    baseTab = await chrome.tabs.create({
      url: firstUrl,
      windowId: win.id,
      active: true,
    });
  }

  const secondUrl = urlPool.shift() || buildChartUrl(SPLIT_DEFAULT_CELLS[1]);

  try {
    await chrome.tabs.create({
      url: secondUrl,
      windowId: win.id,
      splitWithTabId: baseTab.id,
      active: true,
    });
  } catch (err) {
    console.warn('[TVAB] Không tạo được Split View với tab hiện có:', err);
    // Fallback: tạo 2 tab mới trong cùng cửa sổ rồi ghép Split View
    const fallbackUrls = buildNewChartUrlPool(2, baseTab.url ? [baseTab.url] : [], openUrls);
    const baseUrl = fallbackUrls.shift() || buildChartUrl(SPLIT_DEFAULT_CELLS[0]);
    const partnerUrl = fallbackUrls.shift() || buildChartUrl(SPLIT_DEFAULT_CELLS[1]);
    const freshBase = await chrome.tabs.create({
      url: baseUrl,
      windowId: win.id,
      active: true,
    });
    await chrome.tabs.create({
      url: partnerUrl,
      windowId: win.id,
      splitWithTabId: freshBase.id,
      active: true,
    });
  }

  await closeTrackedPopupWindows();
  return { count: 2, already: false, focusWindowId: win.id };
}

// ─── Saved chart layouts ──────────────────────────────────

function normalizeCells(rawCells) {
  if (!Array.isArray(rawCells)) return [];
  const cells = [];
  for (const cell of rawCells) {
    if (!cell || typeof cell.symbol !== 'string') continue;
    const symbol = cell.symbol.trim().toUpperCase();
    if (!symbol) continue;
    const rawInterval = cell.interval != null ? String(cell.interval).trim() : '';
    cells.push({ symbol, interval: rawInterval || '60' });
    if (cells.length >= 4) break;
  }
  return cells;
}

// Runs inside the TradingView tab via chrome.scripting.executeScript.
// Reads the live chart DOM, not the URL — saved chart-layout links can keep stale
// ?symbol= query params while the chart itself shows another instrument.
function readChartStateFromPage() {
  const clean = (value) => (value || '').replace(/\s+/g, ' ').trim();

  const normalizeInterval = (raw) => {
    const s = clean(raw);
    if (!s) return '';

    const short = s.match(/^(\d+)\s*([smhdwSMHDW])$/);
    if (short) {
      const n = Number(short[1]);
      const u = short[2];
      if (u === 'm') return String(n);
      if (u === 'M') return n === 1 ? 'M' : `${n}M`;
      if (u === 'h' || u === 'H') return String(n * 60);
      if (u === 'd' || u === 'D') return n === 1 ? 'D' : `${n}D`;
      if (u === 'w' || u === 'W') return n === 1 ? 'W' : `${n}W`;
      if (u === 's' || u === 'S') return `${n}S`;
    }

    const human = s.toLowerCase().match(/^(\d+)\s*(second|minute|hour|day|week|month|year)s?$/);
    if (human) {
      const n = Number(human[1]);
      const unit = human[2];
      if (unit === 'second') return `${n}S`;
      if (unit === 'minute') return String(n);
      if (unit === 'hour') return String(n * 60);
      if (unit === 'day') return n === 1 ? 'D' : `${n}D`;
      if (unit === 'week') return n === 1 ? 'W' : `${n}W`;
      if (unit === 'month') return n === 1 ? 'M' : `${n}M`;
      if (unit === 'year') return `${n * 12}M`;
    }

    if (/^\d+$/.test(s)) return s;
    if (/^(D|W|M)$/i.test(s)) return s.toUpperCase();
    return '';
  };

  let symbol = '';

  // 1) Main chart canvas accessibility label: "Chart for OANDA:XAUUSD, 1 hour".
  //    Match the EXCHANGE:SYMBOL token so it also works when the UI is localized.
  const canvases = document.querySelectorAll('canvas[aria-label]');
  for (const canvas of canvases) {
    const label = clean(canvas.getAttribute('aria-label'));
    const match = label.match(/([A-Za-z0-9_.!+-]+:[A-Za-z0-9_.!+-]+)/);
    if (match) {
      symbol = match[1];
      break;
    }
  }

  // 2) Instrument details link + exchange
  if (!symbol) {
    const link =
      document.querySelector('a[data-qa-id="details-element symbol"]') ||
      document.querySelector('[data-qa-id="details-header-symbol-identity"] a[href*="/symbols/"]');
    if (link) {
      const ticker = clean(link.textContent).replace(/[^A-Za-z0-9_.!+-]/g, '');
      let exchange = '';
      try {
        exchange =
          new URL(link.getAttribute('href'), location.origin).searchParams.get('exchange') || '';
      } catch {
        // ignore malformed href
      }
      if (!exchange) {
        const exEl = document.querySelector('[data-qa-id="details-element exchange"]');
        exchange = clean(exEl && exEl.textContent);
      }
      if (ticker && exchange) symbol = `${exchange}:${ticker}`;
      else if (ticker) symbol = ticker;
    }
  }

  // 3) Header symbol search button
  if (!symbol) {
    const symBtn = document.querySelector('#header-toolbar-symbol-search');
    const ticker = clean(symBtn && symBtn.textContent);
    if (ticker && /^[A-Za-z0-9_.!:-]+$/.test(ticker)) symbol = ticker;
  }

  // Interval: header timeframe button text is language-independent ("1h", "4h", "1D"…)
  let rawInterval = '';
  const intervalBtn = document.querySelector('#header-toolbar-intervals button');
  if (intervalBtn) {
    const text = clean(intervalBtn.textContent);
    const match = text.match(/\d+\s*[smhdwSMHDW]/);
    if (match) rawInterval = match[0];
  }
  if (!rawInterval) {
    const legendInterval = document.querySelector('[data-qa-id="legend-source-interval"]');
    const text = clean(legendInterval && legendInterval.textContent);
    const match = text.match(/\d+\s*[smhdwSMHDW]/);
    if (match) rawInterval = match[0];
  }
  if (!rawInterval) {
    const canvas = document.querySelector('canvas[aria-label]');
    if (canvas) {
      const parts = clean(canvas.getAttribute('aria-label')).split(',');
      if (parts[1]) rawInterval = parts[1].trim();
    }
  }

  return { symbol, interval: normalizeInterval(rawInterval) };
}

async function readLiveChartCell(tab) {
  if (!tab || typeof tab.id !== 'number') return null;
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: readChartStateFromPage,
    });
    const result = results && results[0] ? results[0].result : null;
    if (result && typeof result.symbol === 'string' && result.symbol.trim()) {
      return {
        symbol: result.symbol.trim().toUpperCase(),
        interval: result.interval ? String(result.interval).trim() : '',
      };
    }
  } catch {
    // tab may still be loading or not injectable; fall back to URL params
  }
  return null;
}

async function getTabChartCell(tab) {
  if (!tab || typeof tab.id !== 'number') return null;

  const live = await readLiveChartCell(tab);
  let symbol = live ? live.symbol : '';
  let interval = live && live.interval ? live.interval : '';

  if (!symbol) {
    // Last resort: URL params. May be stale on saved chart-layout links.
    try {
      const u = new URL(tab.url);
      symbol = (u.searchParams.get('symbol') || '').trim().toUpperCase();
      interval = (u.searchParams.get('interval') || '').trim();
    } catch {
      // ignore malformed URL
    }
  }

  if (!symbol) return null;
  return { symbol, interval: interval || '60' };
}

// Collect the charts currently visible in the active layout:
// 1) the split-view pair in the current window, 2) tracked split windows, 3) TV tabs in current window.
async function captureCurrentCells(context) {
  const win = await getContextWindow(context);
  const tabs = win && Array.isArray(win.tabs) ? win.tabs : [];
  const activeTab =
    (context && tabs.find((tab) => tab.id === context.activeTabId)) ||
    tabs.find((tab) => tab.active) ||
    null;

  let sourceTabs = [];

  // 1) Split View pair in the current window
  if (activeTab && isTvChartUrl(activeTab.url) && !isUnsplittableTab(activeTab)) {
    const pair = tabs
      .filter((tab) => tab.splitViewId === activeTab.splitViewId && isTvChartUrl(tab.url))
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    if (pair.length >= 2) sourceTabs = pair.slice(0, 2);
  }

  // 2) Popup windows created by the split-window mode
  if (!sourceTabs.length && win) {
    const trackedIds = await getTrackedSplitWindowIds();
    if (trackedIds.includes(win.id)) {
      const trackedWindows = await resolveTrackedWindows(trackedIds);
      const collected = [];
      trackedWindows.forEach((trackedWin) => {
        (trackedWin.tabs || [])
          .filter((tab) => tab && isTvChartUrl(tab.url))
          .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
          .forEach((tab) => collected.push(tab));
      });
      if (collected.length >= 2) sourceTabs = collected.slice(0, 4);
    }
  }

  // 3) All TradingView chart tabs in the current window
  if (!sourceTabs.length) {
    const tvTabs = tabs
      .filter((tab) => tab && isTvChartUrl(tab.url))
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    if (tvTabs.length >= 2) sourceTabs = tvTabs.slice(0, 4);
  }

  if (sourceTabs.length < 2) return [];

  const cells = [];
  for (const tab of sourceTabs) {
    const cell = await getTabChartCell(tab);
    if (cell) cells.push(cell);
  }
  return cells.length === 2 || cells.length === 4 ? cells : [];
}

// ─── Saved layouts: focus nếu đang mở, chưa mở thì mở thêm (không đóng layout cũ) ──

function cellsSignature(cells) {
  return (cells || [])
    .map(
      (cell) =>
        `${String(cell && cell.symbol ? cell.symbol : '')
          .trim()
          .toUpperCase()}@${String(cell && cell.interval != null ? cell.interval : '60').trim()}`
    )
    .join('|');
}

async function getLayoutRegistry() {
  try {
    const data = await chrome.storage.session.get(OPEN_LAYOUT_REGISTRY_KEY);
    const entries = data[OPEN_LAYOUT_REGISTRY_KEY];
    return Array.isArray(entries) ? entries : [];
  } catch {
    return [];
  }
}

async function setLayoutRegistry(entries) {
  try {
    await chrome.storage.session.set({ [OPEN_LAYOUT_REGISTRY_KEY]: entries });
  } catch {
    // bỏ qua
  }
}

async function addLayoutRegistryEntry(entry) {
  const entries = await getLayoutRegistry();
  entries.push(entry);
  await setLayoutRegistry(entries);
}

// Kiểm tra layout đã mở còn hợp lệ không (tab/cửa sổ vẫn tồn tại, cặp Split View còn ghép).
async function resolveRegistryEntry(entry) {
  if (!entry || !Array.isArray(entry.cells)) return null;
  const count = entry.cells.length;
  const signature = entry.signature || cellsSignature(entry.cells);

  if (entry.mode === 'split-view' && count === 2) {
    const tabIds = Array.isArray(entry.tabIds) ? entry.tabIds : [];
    if (tabIds.length !== 2) return null;
    try {
      const first = await chrome.tabs.get(tabIds[0]);
      const second = await chrome.tabs.get(tabIds[1]);
      if (!isTvChartUrl(first.url) || !isTvChartUrl(second.url)) return null;
      if (typeof first.splitViewId !== 'number' || first.splitViewId === -1) return null;
      if (first.splitViewId !== second.splitViewId) return null;
      if (first.windowId !== second.windowId) return null;
      return {
        mode: 'split-view',
        windowId: first.windowId,
        tabIds: [first.id, second.id],
        cells: entry.cells,
        signature,
        layoutId: entry.layoutId || null,
        layoutName: entry.layoutName || '',
      };
    } catch {
      return null;
    }
  }

  if (entry.mode === 'windows' && (count === 2 || count === 4)) {
    const windowIds = Array.isArray(entry.windowIds) ? entry.windowIds : [];
    if (windowIds.length !== count) return null;
    const tabIds = [];
    for (const windowId of windowIds) {
      try {
        const win = await chrome.windows.get(windowId, { populate: true });
        const tabs = win.tabs || [];
        if (win.type !== 'popup' || tabs.length === 0 || !tabs.every((tab) => isTvChartUrl(tab.url))) {
          return null;
        }
        const tab = tabs.find((item) => isTvChartUrl(item.url));
        if (tab && typeof tab.id === 'number') tabIds.push(tab.id);
      } catch {
        return null;
      }
    }
    return {
      mode: 'windows',
      windowIds: windowIds.slice(),
      tabIds,
      cells: entry.cells,
      signature,
      layoutId: entry.layoutId || null,
      layoutName: entry.layoutName || '',
    };
  }

  return null;
}

// Tạo bộ cửa sổ popup mới hoàn toàn cho saved layout (không tái dùng / ghi đè cửa sổ cũ).
async function createFreshSplitWindows(count, bounds, cells) {
  const area = sanitizeSplitArea(bounds);
  const cols = 2;
  const rows = count / cols;
  const gap = 4;
  const tileWidth = Math.max(320, Math.floor((area.width - gap * (cols - 1)) / cols));
  const tileHeight = Math.max(200, Math.floor((area.height - gap * (rows - 1)) / rows));

  const windowIds = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const slotBounds = {
      left: area.left + col * (tileWidth + gap),
      top: area.top + row * (tileHeight + gap),
      width: tileWidth,
      height: tileHeight,
    };
    try {
      const win = await chrome.windows.create({
        url: buildChartUrl(cells[i]),
        type: 'popup',
        ...slotBounds,
        focused: false,
      });
      if (win && typeof win.id === 'number') {
        windowIds.push(win.id);
        try {
          await chrome.windows.update(win.id, slotBounds);
        } catch {
          // bỏ qua
        }
      }
    } catch (err) {
      console.warn('[TVAB] Không tạo được cửa sổ chart:', err);
    }
  }

  return {
    count: windowIds.length,
    windowIds,
    focusId: windowIds.length ? windowIds[windowIds.length - 1] : null,
  };
}

async function getOpenLayoutGroups() {
  const groups = [];

  let wins = [];
  try {
    wins = await chrome.windows.getAll({ populate: true, windowTypes: ['normal'] });
  } catch {
    wins = [];
  }

  for (const win of wins) {
    const tabs = Array.isArray(win.tabs) ? win.tabs : [];
    const bySplit = new Map();
    tabs.forEach((tab) => {
      if (typeof tab.splitViewId === 'number' && tab.splitViewId !== -1 && isTvChartUrl(tab.url)) {
        const list = bySplit.get(tab.splitViewId) || [];
        list.push(tab);
        bySplit.set(tab.splitViewId, list);
      }
    });

    for (const [splitViewId, pair] of bySplit) {
      if (pair.length !== 2) continue;
      pair.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
      const cells = [];
      for (const tab of pair) {
        const cell = await getTabChartCell(tab);
        if (cell) cells.push(cell);
      }
      if (cells.length !== 2) continue;
      groups.push({
        mode: 'split-view',
        windowId: win.id,
        tabIds: pair.map((tab) => tab.id),
        splitViewId,
        cells,
        signature: cellsSignature(cells),
      });
    }
  }

  // Tương thích dữ liệu cũ: nhóm cửa sổ popup đang track ở tvab_split_windows
  const trackedIds = await getTrackedSplitWindowIds();
  const trackedWindows = await resolveTrackedWindows(trackedIds);
  if (trackedWindows.length > 0) {
    const ordered = trackedIds
      .map((id) => trackedWindows.find((win) => win.id === id))
      .filter(Boolean);
    const cells = [];
    const tabIds = [];
    for (const win of ordered) {
      const tabs = Array.isArray(win.tabs) ? win.tabs : [];
      const tab = tabs.find((item) => isTvChartUrl(item.url)) || tabs[0];
      if (!tab) continue;
      const cell = await getTabChartCell(tab);
      if (!cell) continue;
      cells.push(cell);
      if (typeof tab.id === 'number') tabIds.push(tab.id);
    }
    if (ordered.length > 0 && cells.length === ordered.length) {
      groups.push({
        mode: 'windows',
        windowIds: ordered.map((win) => win.id),
        tabIds,
        cells,
        signature: cellsSignature(cells),
      });
    }
  }

  return groups;
}

// Tạo cặp tab TradingView mới (dành riêng cho layout) trong cửa sổ hiện tại.
async function openSavedSplitPair(context, cells) {
  const win = await findSplitTargetWindow(context);
  if (!win) throw new Error('No Chrome window found');

  const baseTab = await chrome.tabs.create({
    url: buildChartUrl(cells[0]),
    windowId: win.id,
    active: true,
  });
  let partnerTab;
  try {
    partnerTab = await chrome.tabs.create({
      url: buildChartUrl(cells[1]),
      windowId: win.id,
      splitWithTabId: baseTab.id,
      active: true,
    });
  } catch (err) {
    try {
      await chrome.tabs.remove(baseTab.id);
    } catch {
      // bỏ qua
    }
    throw err;
  }

  let splitViewId = null;
  try {
    const refreshed = await chrome.tabs.get(partnerTab.id);
    splitViewId = typeof refreshed.splitViewId === 'number' ? refreshed.splitViewId : null;
  } catch {
    // bỏ qua
  }

  return {
    windowId: win.id,
    tabIds: [baseTab.id, partnerTab.id],
    splitViewId,
  };
}

function registryGroupFromScanned(group, layoutId, layoutName) {
  if (!group) return null;
  const base = {
    layoutId: layoutId || null,
    layoutName: layoutName || '',
    mode: group.mode,
    cells: group.cells,
    signature: group.signature,
  };
  if (group.mode === 'split-view') {
    return { ...base, windowId: group.windowId, tabIds: group.tabIds, windowIds: [] };
  }
  return { ...base, windowId: null, tabIds: [], windowIds: group.windowIds };
}

async function applySavedLayout(context, bounds, cells, meta) {
  const layoutId = meta && typeof meta.layoutId === 'string' ? meta.layoutId : null;
  const layoutName = meta && typeof meta.layoutName === 'string' ? meta.layoutName : '';
  const count = cells.length;
  const targetSig = cellsSignature(cells);

  // 1) Tra cứu registry các layout đã mở bởi extension (nhiều layout có thể cùng mở)
  const registry = await getLayoutRegistry();
  const keptRegistry = [];
  let targetGroup = null;
  for (const entry of registry) {
    const resolved = await resolveRegistryEntry(entry);
    if (!resolved) continue; // layout đã bị đóng / tách → loại khỏi registry
    keptRegistry.push(entry);
    if (!targetGroup && resolved.cells.length === count && resolved.signature === targetSig) {
      targetGroup = resolved;
    }
  }
  if (keptRegistry.length !== registry.length) {
    await setLayoutRegistry(keptRegistry);
  }

  // 2) Fallback: nhận diện theo mã + khung chart đang mở (layout mở từ trước / không có registry)
  if (!targetGroup) {
    const groups = await getOpenLayoutGroups();
    const scanned = groups.find(
      (group) => group.cells.length === count && group.signature === targetSig
    );
    if (scanned) {
      targetGroup = scanned;
      const entry = registryGroupFromScanned(scanned, layoutId, layoutName);
      if (entry) await addLayoutRegistryEntry(entry);
    }
  }

  if (targetGroup) {
    // Layout này đang mở ở tab/cửa sổ khác → chỉ chuyển tới đó, không mở thêm
    return {
      count,
      mode: targetGroup.mode,
      alreadyOpen: true,
      focusWindowId:
        targetGroup.mode === 'split-view'
          ? targetGroup.windowId
          : targetGroup.windowIds && targetGroup.windowIds[0],
      focusTabId:
        targetGroup.mode === 'split-view' && targetGroup.tabIds
          ? targetGroup.tabIds[0]
          : null,
    };
  }

  // 3) Chưa mở → mở thêm layout mới, KHÔNG đóng layout cũ đang mở
  if (count === 2 && supportsSplitViewApi()) {
    const opened = await openSavedSplitPair(context, cells);
    await addLayoutRegistryEntry({
      layoutId,
      layoutName,
      mode: 'split-view',
      cells,
      signature: targetSig,
      windowId: opened.windowId,
      tabIds: opened.tabIds,
      windowIds: [],
    });
    return {
      count: 2,
      mode: 'split-view',
      alreadyOpen: false,
      focusWindowId: opened.windowId,
      focusTabId: opened.tabIds[1] ?? opened.tabIds[0],
    };
  }

  // 4) Layout 4 cửa sổ (hoặc fallback 2 cửa sổ trên trình duyệt chưa có Split View API)
  const result = await createFreshSplitWindows(count, bounds, cells);
  if (result.windowIds.length) {
    await addLayoutRegistryEntry({
      layoutId,
      layoutName,
      mode: 'windows',
      cells,
      signature: targetSig,
      windowId: null,
      tabIds: [],
      windowIds: result.windowIds,
    });
  }
  return {
    count: result.count,
    reused: 0,
    created: result.count,
    mode: 'windows',
    alreadyOpen: false,
    focusWindowId: result.focusId,
    focusTabId: null,
  };
}

// Return to a single-chart layout:
// - Split View: unsplit and keep the active chart tab (close the other TV chart tab)
// - 4-window / 2-window fallback: move the active chart into a normal window and close tracked popups
async function singleChartView(context) {
  const win = await getContextWindow(context);
  const tabs = win && Array.isArray(win.tabs) ? win.tabs : [];
  const activeTab =
    (context && tabs.find((tab) => tab.id === context.activeTabId)) ||
    tabs.find((tab) => tab.active) ||
    null;

  const trackedIds = await getTrackedSplitWindowIds();
  const trackedWindows = await resolveTrackedWindows(trackedIds);
  const isTrackedWindow = !!(win && trackedIds.includes(win.id));

  let changed = false;

  // 1) Split View pair in the current window
  if (activeTab && !isUnsplittableTab(activeTab)) {
    const partner = tabs.find(
      (tab) =>
        tab.id !== activeTab.id &&
        tab.splitViewId === activeTab.splitViewId &&
        isTvChartUrl(tab.url)
    );
    try {
      await chrome.tabs.unsplit(activeTab.splitViewId);
      changed = true;
    } catch (err) {
      console.warn('[TVAB] Could not leave split view:', err);
    }
    if (partner && isTvChartUrl(activeTab.url)) {
      try {
        await chrome.tabs.remove(partner.id);
      } catch {
        // partner tab already closed
      }
    }
  }

  let keepTab = activeTab && isTvChartUrl(activeTab.url) ? activeTab : null;
  if (!keepTab && win) {
    keepTab = tabs.find((tab) => tab && isTvChartUrl(tab.url)) || null;
  }

  // 2) Popup split windows (4-chart layout or 2-window fallback)
  if (isTrackedWindow) {
    if (!keepTab) {
      return { count: 1, already: true, focusWindowId: win.id };
    }

    let targetWin = null;
    try {
      const allWindows = await chrome.windows.getAll({ populate: true });
      targetWin = allWindows.find((w) => w.type === 'normal' && w.id !== win.id) || null;
    } catch {
      targetWin = null;
    }

    let moved = false;
    try {
      if (targetWin) {
        await chrome.tabs.move(keepTab.id, { windowId: targetWin.id, index: -1 });
        await chrome.tabs.update(keepTab.id, { active: true });
      } else {
        const created = await chrome.windows.create({
          tabId: keepTab.id,
          type: 'normal',
          focused: true,
        });
        targetWin = created;
      }
      moved = true;
      changed = true;
    } catch (err) {
      console.warn('[TVAB] Could not move chart into a normal window:', err);
    }

    if (!moved) {
      return { count: 1, already: !changed, focusWindowId: win.id };
    }

    // Close every tracked popup window (the source window usually closes on its own)
    for (const id of trackedIds) {
      try {
        await chrome.windows.remove(id);
      } catch {
        // already closed
      }
    }
    await setTrackedSplitWindowIds([]);

    if (targetWin && targetWin.id != null) {
      try {
        await chrome.tabs.update(keepTab.id, { active: true });
      } catch {
        // ignore
      }
      try {
        await chrome.windows.update(targetWin.id, { focused: true });
      } catch {
        // ignore
      }
      return { count: 1, already: !changed, focusWindowId: targetWin.id };
    }
  } else {
    // 3) Normal window: close tracked popup split windows, keep the current chart
    if (trackedWindows.length) {
      for (const trackedWin of trackedWindows) {
        try {
          await chrome.windows.remove(trackedWin.id);
        } catch {
          // already closed
        }
      }
      await setTrackedSplitWindowIds([]);
      changed = true;
    }
    if (keepTab && !keepTab.active) {
      try {
        await chrome.tabs.update(keepTab.id, { active: true });
      } catch {
        // ignore
      }
    }
  }

  return {
    count: 1,
    already: !changed,
    focusWindowId: win && win.id != null ? win.id : null,
  };
}

async function splitCharts(rawCount, bounds, rawCells) {
  const count = Number(rawCount);
  if (!SPLIT_ALLOWED_COUNTS.includes(count)) throw new Error('Invalid chart count');
  const cells = Array.isArray(rawCells) && rawCells.length === count ? rawCells : null;

  const area = sanitizeSplitArea(bounds);
  const cols = 2;
  const rows = count / cols; // 2 → 1 hàng, 4 → 2 hàng
  const gap = 4;
  const tileWidth = Math.max(320, Math.floor((area.width - gap * (cols - 1)) / cols));
  const tileHeight = Math.max(200, Math.floor((area.height - gap * (rows - 1)) / rows));

  const trackedIds = await getTrackedSplitWindowIds();
  const trackedWindows = await resolveTrackedWindows(trackedIds);
  const reused = trackedWindows.slice(0, count);
  const extraWindows = trackedWindows.slice(count);

  const usedUrls = [];
  reused.forEach((win) => {
    (win.tabs || []).forEach((tab) => {
      if (tab.url) usedUrls.push(tab.url);
    });
  });

  const openUrls = reused.length < count && !cells ? await getOpenTvChartUrls() : [];
  const newUrls = cells ? [] : buildNewChartUrlPool(count, usedUrls, openUrls);

  const windowIds = [];
  let reusedCount = 0;
  let createdCount = 0;

  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const slotBounds = {
      left: area.left + col * (tileWidth + gap),
      top: area.top + row * (tileHeight + gap),
      width: tileWidth,
      height: tileHeight,
    };
    const requestedUrl = cells ? buildChartUrl(cells[i]) : null;

    const existing = reused[i];
    if (existing) {
      try {
        await chrome.windows.update(existing.id, { state: 'normal', ...slotBounds });
        if (requestedUrl) {
          const existingTabs = Array.isArray(existing.tabs) ? existing.tabs : [];
          const chartTab =
            existingTabs.find((tab) => tab && isTvChartUrl(tab.url)) || existingTabs[0];
          if (chartTab && typeof chartTab.id === 'number') {
            await chrome.tabs.update(chartTab.id, { url: requestedUrl });
          }
        }
        windowIds.push(existing.id);
        reusedCount++;
        continue;
      } catch (err) {
        console.warn('[TVAB] Could not reposition reused window:', err);
        // try creating a new window instead
      }
    }

    const url =
      requestedUrl ||
      newUrls.shift() ||
      buildChartUrl(SPLIT_DEFAULT_CELLS[i % SPLIT_DEFAULT_CELLS.length]);
    try {
      const win = await chrome.windows.create({
        url,
        type: 'popup',
        ...slotBounds,
        focused: false,
      });
      if (win && typeof win.id === 'number') {
        windowIds.push(win.id);
        createdCount++;
        // Đặt lại bounds lần nữa cho chắc (một số môi trường bỏ qua bounds khi create).
        try {
          await chrome.windows.update(win.id, slotBounds);
        } catch {
          // bỏ qua — cửa sổ vẫn đã được tạo
        }
      }
    } catch (err) {
      console.warn('[TVAB] Không tạo được cửa sổ chart:', err);
    }
  }

  // Chuyển từ 4 → 2: đóng bớt cửa sổ do extension tạo nếu đã đặt đủ số cửa sổ
  if (windowIds.length >= count && extraWindows.length > 0) {
    for (const win of extraWindows) {
      try {
        await chrome.windows.remove(win.id);
      } catch {
        // cửa sổ có thể đã bị đóng
      }
    }
  }

  await setTrackedSplitWindowIds(windowIds);

  return {
    count: windowIds.length,
    reused: reusedCount,
    created: createdCount,
    focusId: windowIds.length ? windowIds[windowIds.length - 1] : null,
    windowIds: windowIds.slice(),
  };
}

async function recordClosed(tabId, kind) {
  const data = await chrome.storage.local.get(STATS_KEY);
  const stats = data[STATS_KEY] || { totalClosed: 0, byKind: {} };
  stats.totalClosed = (stats.totalClosed || 0) + 1;
  stats.byKind = stats.byKind || {};
  stats.byKind[kind] = (stats.byKind[kind] || 0) + 1;
  stats.lastClosedAt = Date.now();
  await chrome.storage.local.set({ [STATS_KEY]: stats });

  if (typeof tabId === 'number') {
    const settings = await getSettings();
    if (!settings.enabled) return;
    const counts = await getTabCounts();
    counts[tabId] = (counts[tabId] || 0) + 1;
    await setTabCounts(counts);
    await setTabBadge(tabId, counts[tabId]);
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  const data = await chrome.storage.local.get(SETTINGS_KEY);
  if (!data[SETTINGS_KEY]) {
    await chrome.storage.local.set({ [SETTINGS_KEY]: { ...DEFAULTS } });
  }
  await syncRuleset();
  await refreshAllBadges();
});

chrome.runtime.onStartup.addListener(async () => {
  await syncRuleset();
  await refreshAllBadges();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes[SETTINGS_KEY]) return;
  syncRuleset()
    .then(refreshAllBadges)
    .catch(() => {});
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const counts = await getTabCounts();
  if (Object.prototype.hasOwnProperty.call(counts, tabId)) {
    delete counts[tabId];
    await setTabCounts(counts);
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return;

  const tabId = sender.tab && typeof sender.tab.id === 'number' ? sender.tab.id : null;

  if (msg.type === 'TVAB_TAB_INIT') {
    (async () => {
      if (tabId !== null) {
        const counts = await getTabCounts();
        if (Object.prototype.hasOwnProperty.call(counts, tabId)) {
          delete counts[tabId];
          await setTabCounts(counts);
        }
        await setTabBadge(tabId, 0);
      }
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (msg.type === 'TVAB_PROMO_CLOSED') {
    (async () => {
      try {
        await recordClosed(tabId, typeof msg.kind === 'string' ? msg.kind : 'popup');
        sendResponse({ ok: true });
      } catch (err) {
        console.warn('[TVAB] recordClosed lỗi:', err);
        sendResponse({ ok: false });
      }
    })();
    return true;
  }

  if (msg.type === 'TVAB_SPLIT_CHARTS') {
    (async () => {
      try {
        const count = Number(msg.count);

        // Chrome 155+: Chia 2 chart trong cùng 1 cửa sổ bằng Split View API
        if (count === 2 && supportsSplitViewApi()) {
          const result = await splitChartsInWindow({
            windowId: msg.windowId,
            activeTabId: msg.activeTabId,
          });
          sendResponse({
            ok: true,
            count: result.count,
            mode: 'split-view',
            already: !!result.already,
          });
          if (result.focusWindowId != null) {
            try {
              await chrome.windows.update(result.focusWindowId, { focused: true });
            } catch {
              // bỏ qua
            }
          }
          return;
        }

        // Chia 4 cửa sổ, hoặc fallback 2 cửa sổ cho trình duyệt chưa có Split View API
        const result = await splitCharts(count, msg.bounds);
        sendResponse({
          ok: result.count > 0,
          count: result.count,
          reused: result.reused,
          created: result.created,
          mode: 'windows',
        });
        if (result.focusId != null) {
          try {
            await chrome.windows.update(result.focusId, { focused: true });
          } catch {
            // bỏ qua
          }
        }
      } catch (err) {
        console.warn('[TVAB] splitCharts lỗi:', err);
        sendResponse({ ok: false, count: 0 });
      }
    })();
    return true;
  }

  if (msg.type === 'TVAB_SINGLE_CHART') {
    (async () => {
      try {
        const result = await singleChartView({
          windowId: msg.windowId,
          activeTabId: msg.activeTabId,
        });
        sendResponse({
          ok: true,
          count: 1,
          already: !!result.already,
          mode: 'single',
        });
        if (result.focusWindowId != null) {
          try {
            await chrome.windows.update(result.focusWindowId, { focused: true });
          } catch {
            // ignore
          }
        }
      } catch (err) {
        console.warn('[TVAB] singleChartView error:', err);
        sendResponse({ ok: false, count: 0 });
      }
    })();
    return true;
  }

  if (msg.type === 'TVAB_CAPTURE_LAYOUT') {
    (async () => {
      try {
        const cells = await captureCurrentCells({
          windowId: msg.windowId,
          activeTabId: msg.activeTabId,
        });
        sendResponse({ ok: true, cells });
      } catch (err) {
        console.warn('[TVAB] captureCurrentCells error:', err);
        sendResponse({ ok: false, cells: [] });
      }
    })();
    return true;
  }

  if (msg.type === 'TVAB_APPLY_LAYOUT') {
    (async () => {
      try {
        const cells = normalizeCells(msg.cells);
        const count = cells.length;
        if (!SPLIT_ALLOWED_COUNTS.includes(count)) {
          sendResponse({ ok: false, reason: 'invalid-layout', count: 0 });
          return;
        }

        const result = await applySavedLayout(
          { windowId: msg.windowId, activeTabId: msg.activeTabId },
          msg.bounds,
          cells,
          { layoutId: msg.layoutId, layoutName: msg.layoutName }
        );
        sendResponse({
          ok: result.count > 0,
          count: result.count,
          reused: result.reused,
          created: result.created,
          mode: result.mode,
          alreadyOpen: !!result.alreadyOpen,
        });
        // Focus tab/cửa sổ sau khi đã trả response để popup kịp nhận kết quả
        if (result.focusTabId != null) {
          try {
            await chrome.tabs.update(result.focusTabId, { active: true });
          } catch {
            // ignore
          }
        }
        if (result.focusWindowId != null) {
          try {
            await chrome.windows.update(result.focusWindowId, { focused: true });
          } catch {
            // ignore
          }
        }
      } catch (err) {
        console.warn('[TVAB] applyLayout error:', err);
        sendResponse({ ok: false, count: 0 });
      }
    })();
    return true;
  }
});
