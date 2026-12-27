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
const CHART_STATES_PREFIX = 'tvab_chart_state::';
const LAYOUT_STATES_PREFIX = 'tvab_layout_state::';
const LAYOUT_WINDOW_STATES_PREFIX = 'tvab_layout_window_state::';
const LAYOUT_STATE_SEP = '::';
const SAVED_LAYOUTS_KEY = 'tvab_saved_layouts';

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
  rememberView: true,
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

// ─── Swap chart positions (junction button) ────────────────

// Tìm cặp tab TradingView đang ở Split View trong cùng cửa sổ.
async function getSplitPairForTab(tab) {
  if (!tab || typeof tab.splitViewId !== 'number' || tab.splitViewId === -1) return null;
  let tabs = [];
  try {
    tabs = await chrome.tabs.query({ windowId: tab.windowId });
  } catch {
    return null;
  }
  const pair = tabs
    .filter((item) => item.splitViewId === tab.splitViewId && typeof item.id === 'number')
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  if (pair.length !== 2) return null;
  if (!pair.every((item) => isTvChartUrl(item.url))) return null;
  return pair;
}

// Tìm vị trí (slot) của một cửa sổ chart trong lưới 2×1 / 2×2 do extension tạo.
async function getWindowsSlotForWindow(windowId) {
  if (typeof windowId !== 'number') return null;

  const trackedIds = await getTrackedSplitWindowIds();
  const trackedWindows = await resolveTrackedWindows(trackedIds);
  if (trackedWindows.length >= 2) {
    const ordered = trackedIds
      .map((id) => trackedWindows.find((win) => win.id === id))
      .filter(Boolean);
    const slot = ordered.findIndex((win) => win.id === windowId);
    if (slot >= 0 && (ordered.length === 2 || ordered.length === 4)) {
      return {
        source: 'tracked',
        windowIds: ordered.map((win) => win.id),
        slot,
        count: ordered.length,
      };
    }
  }

  const registry = await getLayoutRegistry();
  for (const entry of registry) {
    if (!entry || entry.mode !== 'windows') continue;
    const resolved = await resolveRegistryEntry(entry);
    if (!resolved || !Array.isArray(resolved.windowIds)) continue;
    const slot = resolved.windowIds.indexOf(windowId);
    if (slot >= 0 && (resolved.windowIds.length === 2 || resolved.windowIds.length === 4)) {
      return {
        source: 'registry',
        windowIds: resolved.windowIds.slice(),
        slot,
        count: resolved.windowIds.length,
      };
    }
  }

  return null;
}

// Ngữ cảnh để content script vẽ nút đảo vị trí đúng cạnh / đúng cửa sổ.
async function getLayoutContextForTab(tabOrId) {
  let tab = tabOrId;
  if (typeof tabOrId === 'number') {
    try {
      tab = await chrome.tabs.get(tabOrId);
    } catch {
      return { mode: null };
    }
  }
  if (!tab || typeof tab.id !== 'number' || !isTvChartUrl(tab.url)) return { mode: null };

  const pair = supportsSplitViewApi() ? await getSplitPairForTab(tab) : null;
  if (pair) {
    const side = pair[0].id === tab.id ? 'left' : 'right';
    return {
      mode: 'split-view',
      side,
      anchor: 'edge-right',
      show: side === 'left',
    };
  }

  const slotInfo = await getWindowsSlotForWindow(tab.windowId);
  if (slotInfo) {
    const show = slotInfo.slot === 0;
    return {
      mode: 'windows',
      slot: slotInfo.slot,
      count: slotInfo.count,
      anchor: slotInfo.count === 2 ? 'edge-right' : 'corner-br',
      show,
    };
  }

  return { mode: null };
}

async function notifyLayoutContextForTab(tab) {
  if (!tab || typeof tab.id !== 'number' || !isTvChartUrl(tab.url)) return;
  let context = { mode: null };
  try {
    context = await getLayoutContextForTab(tab);
  } catch {
    context = { mode: null };
  }
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'TVAB_LAYOUT_CONTEXT', context });
  } catch {
    // tab chưa có content script (chưa reload) — bỏ qua
  }
}

async function refreshLayoutContexts(windowIds) {
  const ids = (Array.isArray(windowIds) ? windowIds : [windowIds]).filter(
    (id, index, arr) => typeof id === 'number' && arr.indexOf(id) === index
  );
  for (const windowId of ids) {
    let tabs = [];
    try {
      tabs = await chrome.tabs.query({ windowId });
    } catch {
      continue;
    }
    await Promise.all(tabs.map((tab) => notifyLayoutContextForTab(tab)));
  }
}

// Đảo trái/phải 2 pane trong Chrome Split View:
// unsplit → đưa tab phải lên trước (pane trái luôn là tab có index nhỏ hơn)
// → createSplit để ghép lại theo thứ tự mới.
async function swapSplitViewPanes(tab) {
  if (typeof chrome.tabs.unsplit !== 'function') return { ok: false, reason: 'unsupported' };
  if (typeof chrome.tabs.createSplit !== 'function') return { ok: false, reason: 'unsupported' };

  const pair = await getSplitPairForTab(tab);
  if (!pair) return { ok: false, reason: 'not-split' };
  const [leftTab, rightTab] = pair;
  const splitViewId = leftTab.splitViewId;

  let activeTabId = null;
  try {
    const [active] = await chrome.tabs.query({ windowId: tab.windowId, active: true });
    if (active && typeof active.id === 'number') activeTabId = active.id;
  } catch {
    // bỏ qua
  }

  try {
    await chrome.tabs.unsplit(splitViewId);
  } catch (err) {
    console.warn('[TVAB] Could not unsplit for swap:', err);
    return { ok: false, reason: 'unsplit-failed' };
  }

  try {
    const [leftNow, rightNow] = await Promise.all([
      chrome.tabs.get(leftTab.id),
      chrome.tabs.get(rightTab.id),
    ]);
    // Đưa tab phải lên trước tab trái để nó thành pane trái sau khi ghép lại.
    if ((rightNow.index ?? 0) > (leftNow.index ?? 0)) {
      await chrome.tabs.move(rightTab.id, { index: leftNow.index });
    }
    await chrome.tabs.createSplit([rightTab.id, leftTab.id]);
    if (activeTabId != null) {
      try {
        await chrome.tabs.update(activeTabId, { active: true });
      } catch {
        // bỏ qua
      }
    }
    return { ok: true, windowId: tab.windowId, tabIds: [rightTab.id, leftTab.id] };
  } catch (err) {
    console.warn('[TVAB] Could not re-split after swap:', err);
    // Cố gắng ghép lại đúng thứ tự cũ để không để người dùng bị tách rời 2 tab.
    try {
      const restored = await Promise.all([
        chrome.tabs.get(leftTab.id),
        chrome.tabs.get(rightTab.id),
      ]);
      restored.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
      await chrome.tabs.createSplit(restored.map((item) => item.id));
    } catch {
      // bỏ qua
    }
    return { ok: false, reason: 'create-split-failed' };
  }
}

// Đảo vị trí các cửa sổ chart trong lưới 2×1 / 2×2:
// đảo ngược thứ tự slot (2 cửa sổ: trái↔phải; 4 cửa sổ: chéo góc 0↔3, 1↔2)
// bằng cách hoán đổi bounds của cửa sổ, giữ nguyên nội dung chart đang load.
async function swapWindowPositions(windowId) {
  const slotInfo = await getWindowsSlotForWindow(windowId);
  if (!slotInfo || !Array.isArray(slotInfo.windowIds)) {
    return { ok: false, reason: 'no-slot' };
  }
  const ids = slotInfo.windowIds.slice();
  const count = ids.length;
  if (count !== 2 && count !== 4) return { ok: false, reason: 'bad-count' };

  const geometry = [];
  for (const id of ids) {
    try {
      const win = await chrome.windows.get(id);
      geometry.push({
        id,
        left: win.left,
        top: win.top,
        width: win.width,
        height: win.height,
      });
    } catch {
      return { ok: false, reason: 'window-missing' };
    }
  }

  await Promise.all(
    ids.map((id, index) => {
      const target = geometry[count - 1 - index];
      return chrome.windows
        .update(id, {
          state: 'normal',
          left: target.left,
          top: target.top,
          width: target.width,
          height: target.height,
        })
        .catch((err) => {
          console.warn('[TVAB] Could not swap window bounds:', err);
        });
    })
  );

  const newIds = ids.slice().reverse();
  const sameSet = (list) =>
    Array.isArray(list) &&
    list.length === ids.length &&
    list.every((id) => ids.includes(id));

  const trackedIds = await getTrackedSplitWindowIds();
  if (sameSet(trackedIds)) {
    await setTrackedSplitWindowIds(newIds);
  }

  const registry = await getLayoutRegistry();
  let registryChanged = false;
  let swappedLayoutId = null;
  const updatedRegistry = registry.map((entry) => {
    if (entry && entry.mode === 'windows' && sameSet(entry.windowIds)) {
      registryChanged = true;
      if (entry.layoutId) swappedLayoutId = entry.layoutId;
      return { ...entry, windowIds: entry.windowIds.slice().reverse() };
    }
    return entry;
  });
  if (registryChanged) await setLayoutRegistry(updatedRegistry);

  // Lưu lại bounds thực tế theo đúng thứ tự slot sau khi đảo để lần mở layout sau khôi phục đúng.
  if (swappedLayoutId) {
    for (let i = 0; i < newIds.length; i++) {
      try {
        const win = await chrome.windows.get(newIds[i]);
        const bounds = sanitizeWindowBounds(win);
        if (bounds) await saveLayoutWindowBounds(swappedLayoutId, i, bounds);
      } catch {
        // ignore
      }
    }
  }
  return { ok: true, windowIds: newIds };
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
    const normalized = { symbol, interval: rawInterval || '60' };
    const state = sanitizeChartState(cell.state);
    if (state && state.symbol === symbol) normalized.state = state;
    cells.push(normalized);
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

function normalizeChartSymbol(value) {
  return String(value || '').trim().toUpperCase();
}

function sanitizeChartState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const symbol = normalizeChartSymbol(raw.symbol);
  if (!symbol) return null;

  const interval =
    raw.interval != null && String(raw.interval).trim() ? String(raw.interval).trim() : '60';
  const state = { v: 1, symbol, interval };

  if (raw.visible && typeof raw.visible === 'object') {
    const from = Number(raw.visible.from);
    const to = Number(raw.visible.to);
    if (Number.isFinite(from) && Number.isFinite(to) && from > 0 && to > from) {
      state.visible = { from, to };
    }
  }

  const barSpacing = Number(raw.barSpacing);
  if (Number.isFinite(barSpacing) && barSpacing > 0) state.barSpacing = barSpacing;

  const chartWidth = Number(raw.chartWidth);
  if (Number.isFinite(chartWidth) && chartWidth > 0) state.chartWidth = chartWidth;

  const rightOffset = Number(raw.rightOffset);
  if (Number.isFinite(rightOffset)) state.rightOffset = rightOffset;

  const chartType = Number(raw.chartType);
  if (Number.isInteger(chartType) && chartType >= 0 && chartType <= 20) {
    state.chartType = chartType;
  }

  const ratio = Number(raw.priceToBarRatio);
  if (Number.isFinite(ratio) && ratio > 0) state.priceToBarRatio = ratio;

  if (typeof raw.priceToBarRatioLocked === 'boolean') {
    state.priceToBarRatioLocked = raw.priceToBarRatioLocked;
  }

  const updatedAt = Number(raw.updatedAt);
  if (Number.isFinite(updatedAt) && updatedAt > 0) state.updatedAt = updatedAt;

  return state;
}

// Runs in the page's MAIN world (has access to window.TradingViewApi).
// Captures symbol/interval plus the viewport state (visible range, zoom, pan, scale).
function readChartStateMain() {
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

  try {
    const api = window.TradingViewApi;
    const chart =
      api && api._activeChartWidgetWV && typeof api._activeChartWidgetWV.value === 'function'
        ? api._activeChartWidgetWV.value()
        : null;
    if (!chart || !chart._chartWidget || typeof chart.symbol !== 'function') return null;

    const symbol = clean(chart.symbol()).toUpperCase();
    if (!symbol) return null;

    const rawResolution = typeof chart.resolution === 'function' ? chart.resolution() : '';
    const interval = normalizeInterval(rawResolution) || '60';

    let model = null;
    try {
      model = chart._chartWidget.model();
    } catch {
      model = null;
    }

    let timeScale = null;
    try {
      if (model && typeof model.timeScale === 'function') timeScale = model.timeScale();
      if (!timeScale && chart.getTimeScale) timeScale = chart.getTimeScale();
    } catch {
      timeScale = null;
    }

    const state = { v: 1, symbol, interval };

    try {
      const range = chart.getVisibleRange();
      if (range) {
        const from = Number(range.from);
        const to = Number(range.to);
        if (Number.isFinite(from) && Number.isFinite(to) && from > 0 && to > from) {
          state.visible = { from, to };
        }
      }
    } catch {
      // ignore
    }

    try {
      const spacing = Number(timeScale && timeScale.barSpacing && timeScale.barSpacing());
      if (Number.isFinite(spacing) && spacing > 0) state.barSpacing = spacing;
    } catch {
      // ignore
    }

    try {
      const width = Number(timeScale && typeof timeScale.width === 'function' && timeScale.width());
      if (Number.isFinite(width) && width > 0) state.chartWidth = width;
    } catch {
      // ignore
    }

    try {
      const offset = Number(timeScale && timeScale.rightOffset && timeScale.rightOffset());
      if (Number.isFinite(offset)) state.rightOffset = offset;
    } catch {
      // ignore
    }

    try {
      const type = Number(chart.chartType && chart.chartType());
      if (Number.isInteger(type) && type >= 0) state.chartType = type;
    } catch {
      // ignore
    }

    try {
      const ratio = Number(chart.getPriceToBarRatio && chart.getPriceToBarRatio());
      if (Number.isFinite(ratio) && ratio > 0) state.priceToBarRatio = ratio;
    } catch {
      // ignore
    }

    try {
      const locked = chart.isPriceToBarRatioLocked && chart.isPriceToBarRatioLocked();
      if (typeof locked === 'boolean') state.priceToBarRatioLocked = locked;
    } catch {
      // ignore
    }

    return { symbol, interval, state };
  } catch {
    return null;
  }
}

// Runs in the page's MAIN world. Keeps the chart viewport in sync with the
// extension: restores a stored state on load, then watches for timeframe,
// zoom, pan, chart type and price-scale changes and reports them back.
function installChartBridge() {
  if (window.__CHARTTIDY_BRIDGE__ && typeof window.__CHARTTIDY_BRIDGE__.enable === 'function') {
    try {
      window.__CHARTTIDY_BRIDGE__.enable();
    } catch {
      // ignore
    }
    return;
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const normalizeSymbol = (value) => String(value || '').trim().toUpperCase();
  const safeSymbol = (chart) => {
    try {
      return normalizeSymbol(chart && typeof chart.symbol === 'function' ? chart.symbol() : '');
    } catch {
      return '';
    }
  };
  const safeResolution = (chart) => {
    try {
      return String(chart && typeof chart.resolution === 'function' ? chart.resolution() : '').trim();
    } catch {
      return '';
    }
  };
  const post = (type, extra) => {
    try {
      window.postMessage(Object.assign({ source: 'charttidy', type }, extra || {}), '*');
    } catch {
      // ignore
    }
  };

  let enabled = true;
  let phase = 'idle'; // idle | wait-chart | await-restore | restoring | polling
  let pollTimer = null;
  let restoreWaitTimer = null;
  let emitTimer = null;
  let pendingKey = '';
  let lastEmittedKey = '';
  let lastSnapshotKey = '';
  let nudgeTimer = null;
  let applying = false;
  let guardState = null;
  let guardUntil = 0;
  let guardChecks = 0;

  function getChart() {
    try {
      const api = window.TradingViewApi;
      const chart =
        api && api._activeChartWidgetWV && typeof api._activeChartWidgetWV.value === 'function'
          ? api._activeChartWidgetWV.value()
          : null;
      if (!chart || !chart._chartWidget) return null;
      return chart;
    } catch {
      return null;
    }
  }

  function getModel(chart) {
    try {
      return chart && chart._chartWidget ? chart._chartWidget.model() : null;
    } catch {
      return null;
    }
  }

  function getTimeScale(chart) {
    try {
      const model = getModel(chart);
      if (model && typeof model.timeScale === 'function') {
        const ts = model.timeScale();
        if (ts) return ts;
      }
      if (chart && chart.getTimeScale) return chart.getTimeScale();
      return null;
    } catch {
      return null;
    }
  }

  function barsReady(model) {
    try {
      if (!model) return false;
      const bars = model.mainSeries().bars();
      const last = bars.lastIndex();
      if (!(last >= 0)) return false;
      const value = bars.valueAt(last);
      if (!value) return false;
      const time = Array.isArray(value) ? Number(value[0]) : Number(value.time);
      return Number.isFinite(time) && time > 0;
    } catch {
      return false;
    }
  }

  function readState() {
    try {
      const chart = getChart();
      if (!chart) return null;
      const symbol = safeSymbol(chart);
      if (!symbol) return null;
      const interval = safeResolution(chart) || '60';
      const state = { v: 1, symbol, interval };
      try {
        const range = chart.getVisibleRange();
        if (range) {
          const from = Number(range.from);
          const to = Number(range.to);
          if (Number.isFinite(from) && Number.isFinite(to) && from > 0 && to > from) {
            state.visible = { from, to };
          }
        }
      } catch {
        // ignore
      }

      const timeScale = getTimeScale(chart);
      try {
        const spacing = Number(timeScale && timeScale.barSpacing && timeScale.barSpacing());
        if (Number.isFinite(spacing) && spacing > 0) state.barSpacing = spacing;
      } catch {
        // ignore
      }
      try {
        const width = Number(timeScale && typeof timeScale.width === 'function' && timeScale.width());
        if (Number.isFinite(width) && width > 0) state.chartWidth = width;
      } catch {
        // ignore
      }
      try {
        const offset = Number(timeScale && timeScale.rightOffset && timeScale.rightOffset());
        if (Number.isFinite(offset)) state.rightOffset = offset;
      } catch {
        // ignore
      }
      try {
        const type = Number(chart.chartType && chart.chartType());
        if (Number.isInteger(type) && type >= 0) state.chartType = type;
      } catch {
        // ignore
      }
      try {
        const ratio = Number(chart.getPriceToBarRatio && chart.getPriceToBarRatio());
        if (Number.isFinite(ratio) && ratio > 0) state.priceToBarRatio = ratio;
      } catch {
        // ignore
      }
      try {
        const locked = chart.isPriceToBarRatioLocked && chart.isPriceToBarRatioLocked();
        if (typeof locked === 'boolean') state.priceToBarRatioLocked = locked;
      } catch {
        // ignore
      }
      return state;
    } catch {
      return null;
    }
  }

  function stateKey(state) {
    if (!state) return '';
    const round = (value, digits) => {
      const n = Number(value);
      if (!Number.isFinite(n)) return null;
      return Number(n.toFixed(digits));
    };
    return JSON.stringify([
      state.symbol,
      state.interval,
      state.visible ? [state.visible.from, state.visible.to] : null,
      round(state.barSpacing, 3),
      round(state.chartWidth, 1),
      round(state.rightOffset, 3),
      state.chartType,
      round(state.priceToBarRatio, 4),
      state.priceToBarRatioLocked,
    ]);
  }

  function waitFor(condition, timeoutMs, intervalMs) {
    return new Promise((resolve) => {
      const started = Date.now();
      const check = () => {
        let ok = false;
        try {
          ok = !!condition();
        } catch {
          ok = false;
        }
        if (ok) {
          resolve(true);
          return;
        }
        if (Date.now() - started >= timeoutMs) {
          resolve(false);
          return;
        }
        setTimeout(check, intervalMs || 200);
      };
      check();
    });
  }

  function setResolutionTarget(chart, target) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve(true);
      };
      try {
        const maybe = chart.setResolution(target, finish);
        if (maybe && typeof maybe.then === 'function') maybe.then(finish, finish);
      } catch {
        finish();
        return;
      }
      setTimeout(finish, 8000);
    });
  }

  async function restoreState(state) {
    if (!state || typeof state !== 'object') return false;

    const waitDataSettled = async (timeoutMs) => {
      await waitFor(() => {
        const c = getChart();
        return c && barsReady(getModel(c));
      }, timeoutMs || 15000, 200);
      const c = getChart();
      if (!c) return false;
      try {
        if (typeof c.dataReady === 'function') {
          await Promise.race([Promise.resolve(c.dataReady()), sleep(3000)]);
        }
      } catch {
        // ignore
      }
      // Let the chart layout/data window finish rendering before applying view.
      await sleep(600);
      return true;
    };

    const ready = await waitFor(() => {
      const chart = getChart();
      return chart && barsReady(getModel(chart));
    }, 20000, 250);
    if (!ready) return false;
    await waitDataSettled(15000);

    let chart = getChart();
    if (!chart) return false;

    const targetSymbol = normalizeSymbol(state.symbol);
    const currentSymbol = safeSymbol(chart);
    if (targetSymbol && currentSymbol && targetSymbol !== currentSymbol) return false;

    const targetResolution = state.interval != null ? String(state.interval).trim() : '';
    if (targetResolution && safeResolution(chart) !== targetResolution) {
      await setResolutionTarget(chart, targetResolution);
      await waitFor(() => {
        const c = getChart();
        return c && safeResolution(c) === targetResolution && barsReady(getModel(c));
      }, 12000, 250);
      await waitDataSettled(15000);
    }

    chart = getChart();
    if (!chart) return false;
    const model = getModel(chart);
    const timeScale = getTimeScale(chart);
    if (!model || !timeScale) return false;

    if (Number.isInteger(state.chartType) && typeof chart.setChartType === 'function') {
      try {
        if (Number(chart.chartType()) !== state.chartType) chart.setChartType(state.chartType);
      } catch {
        // ignore
      }
    }

    const spacing = Number(state.barSpacing);
    let effectiveSpacing = spacing;
    try {
      const savedWidth = Number(state.chartWidth);
      const currentWidth = Number(timeScale.width && timeScale.width());
      if (
        Number.isFinite(spacing) &&
        spacing > 0 &&
        Number.isFinite(savedWidth) &&
        savedWidth > 0 &&
        Number.isFinite(currentWidth) &&
        currentWidth > 0
      ) {
        const ratio = currentWidth / savedWidth;
        if (Number.isFinite(ratio) && ratio > 0.05 && ratio < 20) {
          effectiveSpacing = spacing * ratio;
        }
      }
    } catch {
      // ignore
    }
    const visible =
      state.visible &&
      Number.isFinite(Number(state.visible.from)) &&
      Number.isFinite(Number(state.visible.to)) &&
      Number(state.visible.to) > Number(state.visible.from)
        ? { from: Number(state.visible.from), to: Number(state.visible.to) }
        : null;

    if (
      visible &&
      Number.isFinite(effectiveSpacing) &&
      effectiveSpacing > 0 &&
      typeof timeScale.setBarSpacing === 'function' &&
      typeof timeScale.scrollToBar === 'function'
    ) {
      const mainSeries = model.mainSeries();
      const timeValue = (value) => {
        if (!value) return null;
        const time = Number(Array.isArray(value) ? value[0] : value.time);
        return Number.isFinite(time) ? time : null;
      };
      const getFirstTime = (collection) => {
        try {
          return timeValue(collection.valueAt(collection.firstIndex()));
        } catch {
          return null;
        }
      };

      let bars = mainSeries.bars();
      for (let guard = 0; guard < 32; guard++) {
        if (!enabled) return false;
        const first = getFirstTime(bars);
        if (first == null || first <= visible.from) break;
        let available = true;
        try {
          if (typeof mainSeries.requestMoreDataAvailable === 'function') {
            available = mainSeries.requestMoreDataAvailable();
          }
        } catch {
          available = false;
        }
        if (!available) {
          // History may still be loading or availability can flip shortly after
          // chart startup — wait and re-check instead of giving up early.
          await sleep(500);
          try {
            bars = model.mainSeries().bars();
          } catch {
            break;
          }
          continue;
        }
        const beforeFirst = first;
        try {
          mainSeries.requestMoreData(1000);
        } catch {
          break;
        }
        await waitFor(() => {
          try {
            const latest = model.mainSeries().bars();
            const ft = getFirstTime(latest);
            return ft != null && ft < beforeFirst;
          } catch {
            return false;
          }
        }, 2500, 150);
        await sleep(100);
        try {
          bars = model.mainSeries().bars();
        } catch {
          break;
        }
      }

      let lo = bars.firstIndex();
      let hi = bars.lastIndex();
      let index = null;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        let time = null;
        try {
          time = timeValue(bars.valueAt(mid));
        } catch {
          time = null;
        }
        if (time == null) {
          lo = mid + 1;
          continue;
        }
        if (time >= visible.from) {
          index = mid;
          hi = mid - 1;
        } else {
          lo = mid + 1;
        }
      }
      if (index == null) {
        try {
          index = bars.lastIndex();
        } catch {
          index = null;
        }
      }

      const applyRange = () => {
        if (index == null) return;
        try {
          timeScale.setBarSpacing(effectiveSpacing);
        } catch {
          // ignore
        }
        try {
          timeScale.scrollToBar(index);
        } catch {
          // ignore
        }
      };

      if (index != null) {
        applyRange();
        await sleep(300);
        try {
          const freshChart = getChart();
          const range = freshChart && freshChart.getVisibleRange();
          if (
            range &&
            Number.isFinite(Number(range.from)) &&
            Math.abs(Number(range.from) - visible.from) > 60
          ) {
            // Re-apply once after layout has settled (e.g. window resized).
            const freshModel = getModel(freshChart);
            const freshBars = freshModel && freshModel.mainSeries().bars();
            if (freshBars) {
              let nlo = freshBars.firstIndex();
              let nhi = freshBars.lastIndex();
              let nindex = null;
              while (nlo <= nhi) {
                const mid = Math.floor((nlo + nhi) / 2);
                const t = timeValue(freshBars.valueAt(mid));
                if (t == null) {
                  nlo = mid + 1;
                  continue;
                }
                if (t >= visible.from) {
                  nindex = mid;
                  nhi = mid - 1;
                } else {
                  nlo = mid + 1;
                }
              }
              if (nindex != null) {
                try {
                  timeScale.setBarSpacing(effectiveSpacing);
                  timeScale.scrollToBar(nindex);
                } catch {
                  // ignore
                }
                await sleep(200);
              }
            }
          }
        } catch {
          // ignore
        }
      }
    } else if (
      Number.isFinite(effectiveSpacing) &&
      effectiveSpacing > 0 &&
      Number.isFinite(Number(state.rightOffset))
    ) {
      try {
        timeScale.setBarSpacing(effectiveSpacing);
        timeScale.setRightOffset(Number(state.rightOffset));
      } catch {
        // ignore
      }
      await sleep(150);
    }

    chart = getChart();
    if (chart) {
      const ratio = Number(state.priceToBarRatio);
      if (Number.isFinite(ratio) && ratio > 0 && typeof chart.setPriceToBarRatio === 'function') {
        try {
          chart.setPriceToBarRatio(ratio, { disableUndo: true });
        } catch {
          // ignore
        }
      }
      if (
        typeof state.priceToBarRatioLocked === 'boolean' &&
        typeof chart.setPriceToBarRatioLocked === 'function'
      ) {
        try {
          chart.setPriceToBarRatioLocked(state.priceToBarRatioLocked, { disableUndo: true });
        } catch {
          // ignore
        }
      }
    }

    await sleep(250);
    return true;
  }

  function writeSnapshot(state, key) {
    if (!state) return;
    const snapshotKey = key || stateKey(state);
    if (!snapshotKey || snapshotKey === lastSnapshotKey) return;
    lastSnapshotKey = snapshotKey;
    try {
      document.documentElement.setAttribute('data-charttidy-state', JSON.stringify(state));
    } catch {
      // ignore
    }
  }

  function stopTimers() {
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    if (restoreWaitTimer) {
      clearTimeout(restoreWaitTimer);
      restoreWaitTimer = null;
    }
    if (emitTimer) {
      clearTimeout(emitTimer);
      emitTimer = null;
    }
    if (nudgeTimer) {
      clearTimeout(nudgeTimer);
      nudgeTimer = null;
    }
  }

  function schedulePoll(delay) {
    if (!enabled) return;
    if (pollTimer) clearTimeout(pollTimer);
    pollTimer = setTimeout(pollTick, delay == null ? 400 : delay);
  }

  function emitNow() {
    if (!enabled || applying) return;
    const state = readState();
    if (!state) return;
    const key = stateKey(state);
    if (!key) return;
    writeSnapshot(state, key);
    if (key === lastEmittedKey) return;
    lastEmittedKey = key;
    pendingKey = '';
    post('charttidy:state', { state });
  }

  function nudgePoll() {
    if (!enabled || applying || phase !== 'polling') return;
    if (nudgeTimer) clearTimeout(nudgeTimer);
    nudgeTimer = setTimeout(() => {
      nudgeTimer = null;
      if (!enabled || applying || phase !== 'polling') return;
      const state = readState();
      if (state) writeSnapshot(state, stateKey(state));
      schedulePoll(0);
    }, 60);
  }

  function cancelGuardOnUserInput() {
    if (guardState) {
      guardState = null;
      guardUntil = 0;
    }
  }

  function visibleRangesDiffer(a, b) {
    if (!a && !b) return false;
    if (!a || !b) return true;
    if (!a.visible && !b.visible) return false;
    if (!a.visible || !b.visible) return true;
    const spanA = Math.abs(Number(a.visible.to) - Number(a.visible.from));
    const tolerance = Math.max(3600, spanA * 0.05);
    return (
      Math.abs(Number(a.visible.from) - Number(b.visible.from)) > tolerance ||
      Math.abs(Number(a.visible.to) - Number(b.visible.to)) > tolerance
    );
  }

  function guardNeedsReapply(guard, current) {
    if (!guard || !current) return false;
    if (normalizeSymbol(guard.symbol) !== normalizeSymbol(current.symbol)) return false;
    if (guard.interval && current.interval && guard.interval !== current.interval) return true;
    if (
      Number.isInteger(guard.chartType) &&
      Number.isInteger(current.chartType) &&
      guard.chartType !== current.chartType
    ) {
      return true;
    }
    if (visibleRangesDiffer(guard, current)) return true;

    const gs = Number(guard.barSpacing);
    const gws = Number(guard.chartWidth);
    const cs = Number(current.barSpacing);
    const cws = Number(current.chartWidth);
    if (
      Number.isFinite(gs) &&
      gs > 0 &&
      Number.isFinite(cs) &&
      cs > 0 &&
      Number.isFinite(gws) &&
      gws > 0 &&
      Number.isFinite(cws) &&
      cws > 0
    ) {
      const expected = gs * (cws / gws);
      if (expected > 0 && Math.abs(expected - cs) / expected > 0.15) return true;
    }
    return false;
  }

  function pollTick() {
    pollTimer = null;
    if (!enabled || applying) return;
    try {
      if (phase === 'wait-chart') {
        const chart = getChart();
        const symbol = safeSymbol(chart);
        if (!chart || !symbol) {
          schedulePoll(350);
          return;
        }
        phase = 'await-restore';
        post('charttidy:identity', {
          symbol,
          interval: safeResolution(chart) || '60',
        });
        restoreWaitTimer = setTimeout(() => {
          restoreWaitTimer = null;
          if (phase === 'await-restore') {
            phase = 'polling';
            schedulePoll(300);
          }
        }, 3500);
        return;
      }
      if (phase !== 'polling') return;

      if (guardState && Date.now() >= guardUntil) {
        guardState = null;
      }
      if (guardState && guardChecks < 5) {
        const current = readState();
        if (current && guardNeedsReapply(guardState, current)) {
          // TradingView server/cached layout can finish loading a bit after our
          // restore and reset the view — re-apply it before it overwrites storage.
          guardChecks++;
          phase = 'restoring';
          applying = true;
          restoreState(guardState)
            .catch(() => false)
            .then(() => {
              applying = false;
              if (!enabled) {
                phase = 'idle';
                return;
              }
              phase = 'polling';
              guardUntil = Date.now() + 5000;
              lastEmittedKey = '';
              pendingKey = '';
              emitNow();
              schedulePoll(450);
            });
          return;
        }
      }

      const state = readState();
      if (!state) {
        schedulePoll(450);
        return;
      }
      const key = stateKey(state);
      if (!key) {
        schedulePoll(450);
        return;
      }
      writeSnapshot(state, key);
      if (key === lastEmittedKey) {
        pendingKey = '';
        if (emitTimer) {
          clearTimeout(emitTimer);
          emitTimer = null;
        }
        schedulePoll(500);
        return;
      }
      if (key !== pendingKey) {
        pendingKey = key;
        if (emitTimer) clearTimeout(emitTimer);
        emitTimer = setTimeout(() => {
          emitTimer = null;
          if (!enabled || applying || phase !== 'polling') return;
          const latest = readState();
          if (!latest) return;
          const latestKey = stateKey(latest);
          if (latestKey === lastEmittedKey) return;
          lastEmittedKey = latestKey;
          pendingKey = '';
          writeSnapshot(latest, latestKey);
          post('charttidy:state', { state: latest });
        }, 250);
      }
      schedulePoll(450);
    } catch {
      if (enabled) schedulePoll(400);
    }
  }

  function begin() {
    if (!enabled) return;
    if (phase === 'polling') {
      schedulePoll(0);
      return;
    }
    if (phase === 'idle') {
      phase = 'wait-chart';
      schedulePoll(0);
    }
  }

  function enable() {
    enabled = true;
    if (phase === 'idle' || phase === 'polling') begin();
  }

  function disable() {
    enabled = false;
    stopTimers();
    phase = 'idle';
    applying = false;
    pendingKey = '';
    lastSnapshotKey = '';
    guardState = null;
    guardUntil = 0;
    try {
      document.documentElement.removeAttribute('data-charttidy-state');
    } catch {
      // ignore
    }
  }

  function handleApplyState(state) {
    if (!enabled) return;
    if (phase !== 'await-restore') return;
    if (restoreWaitTimer) {
      clearTimeout(restoreWaitTimer);
      restoreWaitTimer = null;
    }
    if (state && typeof state === 'object') {
      phase = 'restoring';
      applying = true;
      restoreState(state)
        .catch(() => false)
        .then((applied) => {
          applying = false;
          if (!enabled) {
            phase = 'idle';
            return;
          }
          phase = 'polling';
          if (applied) {
            guardState = state;
            guardUntil = Date.now() + 7000;
            guardChecks = 0;
          } else {
            guardState = null;
          }
          // Report the current state once after restore finishes (or if the
          // stored state was skipped) so storage always reflects this chart.
          lastEmittedKey = '';
          pendingKey = '';
          emitNow();
          schedulePoll(450);
        });
      return;
    }
    phase = 'polling';
    schedulePoll(300);
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    const msg = event.data;
    if (!msg || msg.source !== 'charttidy') return;
    if (msg.type === 'charttidy:apply-state') {
      handleApplyState(msg.state);
    } else if (msg.type === 'charttidy:set-enabled') {
      if (msg.enabled) enable();
      else disable();
    }
  });

  // Cập nhật snapshot ngay sau khi người dùng thả chuột / cuộn / nhấn phím để
  // kịp lưu trước khi tab/cửa sổ bị đóng.
  try {
    document.addEventListener('pointerup', nudgePoll, true);
    document.addEventListener('keyup', nudgePoll, true);
    document.addEventListener('wheel', nudgePoll, { capture: true, passive: true });
    document.addEventListener('touchend', nudgePoll, true);
    document.addEventListener('pointerdown', cancelGuardOnUserInput, true);
    document.addEventListener('keydown', cancelGuardOnUserInput, true);
    document.addEventListener('wheel', cancelGuardOnUserInput, { capture: true, passive: true });
    document.addEventListener('touchstart', cancelGuardOnUserInput, { capture: true, passive: true });
    // Kéo divider Split View / đổi kích thước cửa sổ làm chart đổi width.
    window.addEventListener('resize', nudgePoll, { passive: true });
    window.addEventListener('resize', cancelGuardOnUserInput, { passive: true });
  } catch {
    // ignore
  }

  window.__CHARTTIDY_BRIDGE__ = { enable, disable };

  begin();
}

async function readLiveChartCell(tab) {
  if (!tab || typeof tab.id !== 'number') return null;

  // Fast path: read directly from TradingView's chart API in the page's MAIN world.
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: 'MAIN',
      func: readChartStateMain,
    });
    const live = results && results[0] ? results[0].result : null;
    if (live && typeof live.symbol === 'string' && live.symbol.trim()) {
      const symbol = live.symbol.trim().toUpperCase();
      const state = sanitizeChartState(live.state);
      const cell = {
        symbol,
        interval: live.interval ? String(live.interval).trim() : state ? state.interval : '60',
      };
      if (state && state.symbol === symbol) cell.state = state;
      return cell;
    }
  } catch {
    // Chart API may not be ready yet; fall through to DOM reading.
  }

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
  const cell = { symbol, interval: interval || '60' };
  if (live && live.state) {
    const state = sanitizeChartState(live.state);
    if (state && state.symbol === symbol) cell.state = state;
  }
  return cell;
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

  // 1) Split View pair in the current window (active chart is in Split View)
  if (activeTab && isTvChartUrl(activeTab.url) && !isUnsplittableTab(activeTab)) {
    const pair = tabs
      .filter((tab) => tab.splitViewId === activeTab.splitViewId && isTvChartUrl(tab.url))
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    if (pair.length === 2) sourceTabs = pair.slice(0, 2);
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
      if (collected.length === 2 || collected.length === 4) sourceTabs = collected;
    }
  }

  // 2b) Saved layout open in 2/4 popup windows (registry keeps the window → cell order)
  if (!sourceTabs.length && win) {
    try {
      const registry = await getLayoutRegistry();
      for (const entry of registry) {
        if (
          !entry ||
          entry.mode !== 'windows' ||
          !Array.isArray(entry.windowIds) ||
          !entry.windowIds.includes(win.id)
        ) {
          continue;
        }
        const resolved = await resolveRegistryEntry(entry);
        if (!resolved || !Array.isArray(resolved.windowIds)) continue;
        const collected = [];
        for (const windowId of resolved.windowIds) {
          try {
            const trackedWin = await chrome.windows.get(windowId, { populate: true });
            const tab = (trackedWin.tabs || []).find((item) => item && isTvChartUrl(item.url));
            if (tab) collected.push(tab);
          } catch {
            // ignore closed window
          }
        }
        if (collected.length === 2 || collected.length === 4) {
          sourceTabs = collected;
          break;
        }
      }
    } catch {
      // ignore
    }
  }

  // 3) No multi-chart layout context → capture just the active TradingView chart
  //    (even if other TradingView tabs are open in the background).
  if (!sourceTabs.length && activeTab && isTvChartUrl(activeTab.url)) {
    sourceTabs = [activeTab];
  }
  if (!sourceTabs.length) {
    const tvTabs = tabs.filter((tab) => tab && isTvChartUrl(tab.url));
    if (tvTabs.length === 1) sourceTabs = [tvTabs[0]];
  }

  if (!sourceTabs.length) return [];

  const cells = [];
  const boundsCache = new Map();
  for (const tab of sourceTabs) {
    const cell = await getTabChartCell(tab);
    if (!cell) continue;
    if (typeof tab.windowId === 'number') {
      if (!boundsCache.has(tab.windowId)) {
        let bounds = null;
        try {
          const win = await chrome.windows.get(tab.windowId);
          bounds = sanitizeWindowBounds(win);
        } catch {
          bounds = null;
        }
        boundsCache.set(tab.windowId, bounds);
      }
      const bounds = boundsCache.get(tab.windowId);
      if (bounds) cell.windowBounds = bounds;
    }
    cells.push(cell);
  }
  return cells.length === 1 || cells.length === 2 || cells.length === 4 ? cells : [];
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

  if (entry.mode === 'single' && count === 1) {
    const tabIds = Array.isArray(entry.tabIds)
      ? entry.tabIds
      : typeof entry.tabId === 'number'
        ? [entry.tabId]
        : [];
    const tabId = tabIds[0];
    if (typeof tabId !== 'number') return null;
    try {
      const tab = await chrome.tabs.get(tabId);
      if (!tab || typeof tab.id !== 'number' || !isTvChartUrl(tab.url)) return null;
      return {
        mode: 'single',
        windowId: tab.windowId,
        tabIds: [tab.id],
        cells: entry.cells,
        signature,
        layoutId: entry.layoutId || null,
        layoutName: entry.layoutName || '',
      };
    } catch {
      return null;
    }
  }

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

async function getTabLayoutContext(tabId) {
  if (typeof tabId !== 'number') return null;
  const entries = await getLayoutRegistry();
  if (!entries.length) return null;
  for (const entry of entries) {
    const resolved = await resolveRegistryEntry(entry);
    if (!resolved || !Array.isArray(resolved.tabIds)) continue;
    const cellIndex = resolved.tabIds.indexOf(tabId);
    if (cellIndex < 0) continue;
    const cell = resolved.cells[cellIndex] || null;
    return {
      layoutId: resolved.layoutId || null,
      layoutName: resolved.layoutName || '',
      mode: resolved.mode,
      cellIndex,
      expectedSymbol: cell && cell.symbol ? normalizeChartSymbol(cell.symbol) : '',
      snapshotState: cell && cell.state ? sanitizeChartState(cell.state) : null,
    };
  }
  return null;
}

async function findSavedLayoutCellState(layoutId, cellIndex, symbol) {
  if (!layoutId) return null;
  try {
    const data = await chrome.storage.local.get(SAVED_LAYOUTS_KEY);
    const layouts = Array.isArray(data[SAVED_LAYOUTS_KEY]) ? data[SAVED_LAYOUTS_KEY] : [];
    const layout = layouts.find((item) => item && item.id === layoutId);
    if (!layout || !Array.isArray(layout.cells)) return null;
    let cell = layout.cells[cellIndex];
    if (!cell || normalizeChartSymbol(cell.symbol) !== symbol) {
      cell = layout.cells.find((item) => item && normalizeChartSymbol(item.symbol) === symbol) || null;
    }
    const state = sanitizeChartState(cell && cell.state);
    return state && state.symbol === symbol ? state : null;
  } catch {
    return null;
  }
}

function pickNewestState(candidates) {
  let best = null;
  let bestTime = -1;
  for (const state of candidates) {
    if (!state) continue;
    const time = Number(state.updatedAt) || 0;
    if (time > bestTime) {
      best = state;
      bestTime = time;
    }
  }
  return best;
}

async function resolveRestoreStateForTab(tabId, symbol, contextOverride) {
  const context =
    contextOverride !== undefined ? contextOverride : await getTabLayoutContext(tabId);
  const candidates = [];

  if (context && context.layoutId != null) {
    const layoutKey = `${LAYOUT_STATES_PREFIX}${context.layoutId}${LAYOUT_STATE_SEP}${context.cellIndex}`;
    try {
      const data = await chrome.storage.local.get(layoutKey);
      const stored = sanitizeChartState(data[layoutKey]);
      if (stored && stored.symbol === symbol) candidates.push(stored);
    } catch {
      // ignore storage errors
    }
  }

  const symbolKey = `${CHART_STATES_PREFIX}${symbol}`;
  try {
    const data = await chrome.storage.local.get(symbolKey);
    const stored = sanitizeChartState(data[symbolKey]);
    if (stored && stored.symbol === symbol) candidates.push(stored);
  } catch {
    // ignore storage errors
  }

  if (context && context.layoutId != null) {
    if (context.snapshotState && context.snapshotState.symbol === symbol) {
      candidates.push(context.snapshotState);
    }
    const snapshot = await findSavedLayoutCellState(context.layoutId, context.cellIndex, symbol);
    if (snapshot && snapshot.symbol === symbol) candidates.push(snapshot);
  }

  return pickNewestState(candidates);
}

async function saveChartStateForTab(tabId, rawState) {
  const state = sanitizeChartState(rawState);
  if (!state) return false;
  state.updatedAt = Date.now();
  const updates = {};
  updates[`${CHART_STATES_PREFIX}${state.symbol}`] = state;

  const context = await getTabLayoutContext(tabId);
  if (context && context.layoutId != null) {
    const expected = normalizeChartSymbol(context.expectedSymbol);
    if (!expected || expected === state.symbol) {
      updates[`${LAYOUT_STATES_PREFIX}${context.layoutId}${LAYOUT_STATE_SEP}${context.cellIndex}`] = state;
    }
  }

  await chrome.storage.local.set(updates);

  if (context && context.layoutId != null) {
    await updateSavedLayoutCellState(context.layoutId, context.cellIndex, state);
  }
  return true;
}

async function updateSavedLayoutCellState(layoutId, cellIndex, state) {
  if (!layoutId || !state) return;
  try {
    const data = await chrome.storage.local.get(SAVED_LAYOUTS_KEY);
    const layouts = Array.isArray(data[SAVED_LAYOUTS_KEY]) ? data[SAVED_LAYOUTS_KEY] : null;
    if (!layouts) return;
    const layout = layouts.find((item) => item && item.id === layoutId);
    if (!layout || !Array.isArray(layout.cells)) return;
    const cell = layout.cells[cellIndex];
    if (!cell || normalizeChartSymbol(cell.symbol) !== state.symbol) return;
    cell.state = state;
    await chrome.storage.local.set({ [SAVED_LAYOUTS_KEY]: layouts });
  } catch {
    // ignore
  }
}

function sanitizeWindowBounds(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const left = Number(raw.left);
  const top = Number(raw.top);
  const width = Number(raw.width);
  const height = Number(raw.height);
  if (![left, top, width, height].every(Number.isFinite)) return null;
  if (width < 200 || height < 150) return null;
  return { left: Math.round(left), top: Math.round(top), width: Math.round(width), height: Math.round(height) };
}

function clampWindowBoundsToArea(saved, area) {
  if (!saved) return null;
  const width = Math.max(320, Math.min(Math.round(saved.width), area.width));
  const height = Math.max(200, Math.min(Math.round(saved.height), area.height));
  const left = Math.min(
    Math.max(Math.round(saved.left), area.left),
    area.left + Math.max(0, area.width - width)
  );
  const top = Math.min(
    Math.max(Math.round(saved.top), area.top),
    area.top + Math.max(0, area.height - height)
  );
  return { left, top, width, height };
}

async function getSavedLayoutWindowBounds(layoutId, cellIndex) {
  if (!layoutId) return null;
  try {
    const key = `${LAYOUT_WINDOW_STATES_PREFIX}${layoutId}${LAYOUT_STATE_SEP}${cellIndex}`;
    const data = await chrome.storage.local.get(key);
    return sanitizeWindowBounds(data[key]);
  } catch {
    return null;
  }
}

async function saveLayoutWindowBounds(layoutId, cellIndex, rawBounds) {
  if (!layoutId) return;
  const bounds = sanitizeWindowBounds(rawBounds);
  if (!bounds) return;
  try {
    const key = `${LAYOUT_WINDOW_STATES_PREFIX}${layoutId}${LAYOUT_STATE_SEP}${cellIndex}`;
    await chrome.storage.local.set({ [key]: bounds });
  } catch {
    // ignore
  }
}

async function resolveRestoreStateForCell(layoutId, cellIndex, cell) {
  const symbol = normalizeChartSymbol(cell && cell.symbol);
  if (!symbol) return null;
  const candidates = [];

  if (layoutId != null) {
    try {
      const key = `${LAYOUT_STATES_PREFIX}${layoutId}${LAYOUT_STATE_SEP}${cellIndex}`;
      const data = await chrome.storage.local.get(key);
      const stored = sanitizeChartState(data[key]);
      if (stored && stored.symbol === symbol) candidates.push(stored);
    } catch {
      // ignore
    }
  }

  try {
    const key = `${CHART_STATES_PREFIX}${symbol}`;
    const data = await chrome.storage.local.get(key);
    const stored = sanitizeChartState(data[key]);
    if (stored && stored.symbol === symbol) candidates.push(stored);
  } catch {
    // ignore
  }

  const snapshot = sanitizeChartState(cell && cell.state);
  if (snapshot && snapshot.symbol === symbol) candidates.push(snapshot);
  if (layoutId != null) {
    const saved = await findSavedLayoutCellState(layoutId, cellIndex, symbol);
    if (saved && saved.symbol === symbol) candidates.push(saved);
  }
  return pickNewestState(candidates);
}

// Tạo bộ cửa sổ popup mới hoàn toàn cho saved layout (không tái dùng / ghi đè cửa sổ cũ).
async function createFreshSplitWindows(count, bounds, cells, layoutId) {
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
    let slotBounds = {
      left: area.left + col * (tileWidth + gap),
      top: area.top + row * (tileHeight + gap),
      width: tileWidth,
      height: tileHeight,
    };
    if (layoutId) {
      const savedBounds = await getSavedLayoutWindowBounds(layoutId, i);
      const clamped = clampWindowBoundsToArea(savedBounds, area);
      if (clamped) slotBounds = clamped;
    }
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
    const single = targetGroup.mode === 'single';
    return {
      count,
      mode: targetGroup.mode,
      alreadyOpen: true,
      focusWindowId: single
        ? targetGroup.windowId
        : targetGroup.mode === 'split-view'
          ? targetGroup.windowId
          : targetGroup.windowIds && targetGroup.windowIds[0],
      focusTabId:
        (targetGroup.mode === 'split-view' || single) && targetGroup.tabIds
          ? targetGroup.tabIds[0]
          : null,
      windowIds: single
        ? [targetGroup.windowId]
        : targetGroup.mode === 'split-view'
          ? [targetGroup.windowId]
          : targetGroup.windowIds || [],
    };
  }

  // 3) Chưa mở → mở thêm layout mới, KHÔNG đóng layout cũ đang mở
  // Dùng timeframe mới nhất đã lưu cho từng cell ngay từ URL để chart mở đúng
  // timeframe, tránh bị nháy về timeframe cũ của snapshot rồi mới restore.
  const openCells = [];
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const state = await resolveRestoreStateForCell(layoutId, i, cell);
    if (state && state.symbol === normalizeChartSymbol(cell.symbol) && state.interval) {
      openCells.push({
        ...cell,
        interval: state.interval,
        state,
      });
    } else {
      openCells.push(cell);
    }
  }

  if (count === 1) {
    const win = await findSplitTargetWindow(context);
    if (!win) throw new Error('No Chrome window found');
    const tab = await chrome.tabs.create({
      url: buildChartUrl(openCells[0]),
      windowId: win.id,
      active: true,
    });
    await addLayoutRegistryEntry({
      layoutId,
      layoutName,
      mode: 'single',
      cells,
      signature: targetSig,
      windowId: win.id,
      tabIds: [tab.id],
      windowIds: [],
    });
    return {
      count: 1,
      mode: 'single',
      alreadyOpen: false,
      focusWindowId: win.id,
      focusTabId: tab.id,
      windowIds: [win.id],
    };
  }

  if (count === 2 && supportsSplitViewApi()) {
    const opened = await openSavedSplitPair(context, openCells);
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
      windowIds: [opened.windowId],
    };
  }

  // 4) Layout 4 cửa sổ (hoặc fallback 2 cửa sổ trên trình duyệt chưa có Split View API)
  const result = await createFreshSplitWindows(count, bounds, openCells, layoutId);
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
    windowIds: result.windowIds || [],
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
  let layoutWindowIds = [];
  try {
    const registry = await getLayoutRegistry();
    for (const entry of registry) {
      if (
        entry &&
        entry.mode === 'windows' &&
        Array.isArray(entry.windowIds) &&
        win &&
        entry.windowIds.includes(win.id)
      ) {
        const resolved = await resolveRegistryEntry(entry);
        if (resolved && resolved.windowIds && resolved.windowIds.length) {
          layoutWindowIds = resolved.windowIds.slice();
          break;
        }
      }
    }
  } catch {
    layoutWindowIds = [];
  }
  const isLayoutWindow = !!(win && layoutWindowIds.includes(win.id));
  const isTrackedWindow = !!(win && (trackedIds.includes(win.id) || isLayoutWindow));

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

    // Close every tracked/layout popup window (the source window usually closes on its own)
    const windowsToClose = new Set([
      ...(isTrackedWindow && trackedIds.includes(win.id) ? trackedIds : []),
      ...layoutWindowIds,
    ]);
    for (const id of windowsToClose) {
      try {
        await chrome.windows.remove(id);
      } catch {
        // already closed
      }
    }
    if (trackedIds.length) await setTrackedSplitWindowIds([]);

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

chrome.tabs.onRemoved.addListener(async (tabId, removeInfo) => {
  const counts = await getTabCounts();
  if (Object.prototype.hasOwnProperty.call(counts, tabId)) {
    delete counts[tabId];
    await setTabCounts(counts);
  }
  if (removeInfo && typeof removeInfo.windowId === 'number') {
    refreshLayoutContexts(removeInfo.windowId).catch(() => {});
  }
});

// Người dùng tự tách / ghép / kéo tab → cập nhật lại nút đảo vị trí.
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!changeInfo || changeInfo.splitViewId === undefined) return;
  if (tab && typeof tab.windowId === 'number') {
    refreshLayoutContexts(tab.windowId).catch(() => {});
  }
});

if (chrome.tabs.onDetached) {
  chrome.tabs.onDetached.addListener((tabId, detachInfo) => {
    if (detachInfo && typeof detachInfo.oldWindowId === 'number') {
      refreshLayoutContexts(detachInfo.oldWindowId).catch(() => {});
    }
  });
}

if (chrome.tabs.onAttached) {
  chrome.tabs.onAttached.addListener((tabId, attachInfo) => {
    if (attachInfo && typeof attachInfo.newWindowId === 'number') {
      refreshLayoutContexts(attachInfo.newWindowId).catch(() => {});
    }
  });
}

if (chrome.tabs.onMoved) {
  chrome.tabs.onMoved.addListener((tabId, moveInfo) => {
    if (moveInfo && typeof moveInfo.windowId === 'number') {
      refreshLayoutContexts(moveInfo.windowId).catch(() => {});
    }
  });
}

chrome.windows.onRemoved.addListener(async (windowId) => {
  const trackedIds = await getTrackedSplitWindowIds();
  if (trackedIds.includes(windowId)) {
    const remaining = trackedIds.filter((id) => id !== windowId);
    await setTrackedSplitWindowIds(remaining);
    refreshLayoutContexts(remaining).catch(() => {});
  }

  const registry = await getLayoutRegistry();
  if (registry.length) {
    let changed = false;
    const kept = registry.filter((entry) => {
      if (
        entry &&
        entry.mode === 'windows' &&
        Array.isArray(entry.windowIds) &&
        entry.windowIds.includes(windowId)
      ) {
        changed = true;
        return false;
      }
      return true;
    });
    if (changed) {
      await setLayoutRegistry(kept);
      refreshLayoutContexts(kept.filter((entry) => entry.mode === 'windows').flatMap((entry) => entry.windowIds || [])).catch(() => {});
    }
  }
});

if (chrome.windows && chrome.windows.onBoundsChanged) {
  chrome.windows.onBoundsChanged.addListener(async (win) => {
    try {
      if (!win || typeof win.id !== 'number') return;
      const bounds = sanitizeWindowBounds(win);
      if (!bounds) return;
      const registry = await getLayoutRegistry();
      for (const entry of registry) {
        if (!entry || entry.mode !== 'windows' || !entry.layoutId) continue;
        const windowIds = Array.isArray(entry.windowIds) ? entry.windowIds : [];
        const cellIndex = windowIds.indexOf(win.id);
        if (cellIndex >= 0) {
          await saveLayoutWindowBounds(entry.layoutId, cellIndex, bounds);
          break;
        }
      }
    } catch {
      // ignore
    }
  });
}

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
            refreshLayoutContexts(result.focusWindowId).catch(() => {});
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
        refreshLayoutContexts(result.windowIds || []).catch(() => {});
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
        refreshLayoutContexts([msg.windowId, result.focusWindowId]).catch(() => {});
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

  if (msg.type === 'TVAB_CHART_INIT') {
    (async () => {
      try {
        if (tabId === null) {
          sendResponse({ ok: false });
          return;
        }
        const tab = await chrome.tabs.get(tabId);
        const url = (tab && tab.url) || (sender.tab && sender.tab.url) || '';
        if (!isTvChartUrl(url)) {
          sendResponse({ ok: false });
          return;
        }
        await chrome.scripting.executeScript({
          target: { tabId },
          world: 'MAIN',
          func: installChartBridge,
        });
        sendResponse({ ok: true });
      } catch {
        sendResponse({ ok: false });
      }
    })();
    return true;
  }

  if (msg.type === 'TVAB_GET_CHART_RESTORE') {
    (async () => {
      try {
        if (tabId === null) {
          sendResponse({ ok: false, state: null });
          return;
        }
        const symbol = normalizeChartSymbol(msg.symbol);
        if (!symbol) {
          sendResponse({ ok: true, state: null, context: null });
          return;
        }
        const context = await getTabLayoutContext(tabId);
        const state = await resolveRestoreStateForTab(tabId, symbol, context);
        sendResponse({
          ok: true,
          state: state || null,
          context: context
            ? {
                layoutId: context.layoutId,
                layoutName: context.layoutName,
                cellIndex: context.cellIndex,
                expectedSymbol: context.expectedSymbol,
              }
            : null,
        });
      } catch {
        sendResponse({ ok: false, state: null });
      }
    })();
    return true;
  }

  if (msg.type === 'TVAB_CHART_STATE_UPDATE') {
    (async () => {
      try {
        if (tabId === null) {
          sendResponse({ ok: false });
          return;
        }
        const ok = await saveChartStateForTab(tabId, msg.state);
        sendResponse({ ok });
      } catch {
        sendResponse({ ok: false });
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
        if (count !== 1 && !SPLIT_ALLOWED_COUNTS.includes(count)) {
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
        refreshLayoutContexts(result.windowIds || [result.focusWindowId]).catch(() => {});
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

  if (msg.type === 'TVAB_GET_LAYOUT_CONTEXT') {
    (async () => {
      try {
        const context = tabId !== null ? await getLayoutContextForTab(tabId) : { mode: null };
        sendResponse({ ok: true, context });
      } catch (err) {
        console.warn('[TVAB] getLayoutContext error:', err);
        sendResponse({ ok: false, context: { mode: null } });
      }
    })();
    return true;
  }

  if (msg.type === 'TVAB_SWAP_CHART_POSITIONS') {
    (async () => {
      try {
        if (tabId === null) {
          sendResponse({ ok: false, reason: 'no-tab' });
          return;
        }
        const tab = await chrome.tabs.get(tabId);
        const context = await getLayoutContextForTab(tab);
        let result = { ok: false, reason: 'not-in-layout' };
        if (context.mode === 'split-view') {
          result = await swapSplitViewPanes(tab);
        } else if (context.mode === 'windows') {
          result = await swapWindowPositions(tab.windowId);
        }
        sendResponse({ ok: !!result.ok, mode: context.mode, reason: result.reason || null });
        if (result.ok) {
          const windowIds =
            context.mode === 'split-view'
              ? [tab.windowId]
              : result.windowIds || [tab.windowId];
          refreshLayoutContexts(windowIds).catch(() => {});
        }
      } catch (err) {
        console.warn('[TVAB] swap positions error:', err);
        sendResponse({ ok: false, reason: 'error' });
      }
    })();
    return true;
  }
});
