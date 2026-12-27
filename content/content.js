/**
 * ChartTidy — Content Script
 *
 * 1. Phát hiện modal/popup khuyến mãi của TradingView dựa trên:
 *    - CSS module class prefix ổn định (modal-, dialog-, coupon-, countdownWrapper-...)
 *    - Link coupon_popup / coupon_offer
 *    - Nội dung text khuyến mãi + CTA
 * 2. Đóng popup: ưu tiên click nút Close của app (React tự dọn state/backdrop/scroll).
 *    Nếu không được mới gỡ DOM + dọn backdrop + khôi phục scroll.
 * 3. Ẩn banner quảng cáo nổi (fixed/sticky) có nội dung khuyến mãi rõ ràng.
 * 4. Bỏ qua modal do người dùng chủ động mở (Pricing/Upgrade) và modal có form
 *    đăng nhập/thanh toán để không phá chức năng thật.
 */
(() => {
  'use strict';

  if (window.__TVAB_CONTENT_LOADED__) return;
  window.__TVAB_CONTENT_LOADED__ = true;

  const SETTINGS_KEY = 'tvab_settings';
  const DEFAULTS = {
    enabled: true,
    blockPopups: true,
    blockNetwork: true,
    closeWatchlist: true,
    rememberView: true,
  };
  const ACTIVE_CLASS = 'tvab-active';

  // CSS module của TradingView có dạng <localName>-<hash>, hash đổi theo build.
  // Chỉ dựa vào localName (prefix) nên bền hơn so với class đầy đủ.
  const MODAL_CONTAINER_RE =
    /(?:^|\s)(?:modal|dialog|popup|overlay|lightbox|modalRoot|modalWrapper|modalContainer|dialogRoot|dialogWrapper|popupRoot|popupWrapper|[A-Za-z]+Modal)[-_]/;

  const HARD_SIGNAL_SELECTOR = [
    '[class*="coupon-"]',
    '[class*="countdownWrapper-"]',
    '[class*="countdownTitle-"]',
    'a[href*="coupon_popup"]',
    'a[href*="coupon_offer=true"]',
    'a[href*="source=coupon_popup"]',
    // Promo dialog "Ad blocker detected" (paywall ad-free)
    '[data-qa-id*="promo-dialog"]',
  ].join(',');

  const CANDIDATE_SELECTOR = [
    '[class*="modal-"]',
    '[class*="dialog-"]',
    '[class*="popup-"]',
    '[role="dialog"]',
    '[aria-modal="true"]',
    '[data-qa-id*="promo-dialog"]',
    '[class*="galleryWrapper-"]',
    '[class*="paywall-"]',
    '[class*="Paywall-"]',
  ].join(',');

  const FLOATING_PROMO_SELECTOR = [
    '[class*="promo-"]',
    '[class*="Promo-"]',
    '[class*="promoBanner"]',
    '[class*="PromoBanner"]',
    '[class*="upsell-"]',
    '[class*="Upsell-"]',
    '[class*="saleBanner"]',
    '[class*="adBanner"]',
    '[class*="AdBanner"]',
    '[class*="banner-"]',
    '[class*="Banner-"]',
  ].join(',');

  const QUICK_SELECTOR = [
    CANDIDATE_SELECTOR,
    HARD_SIGNAL_SELECTOR,
    '[class*="promo-"]',
    '[class*="Promo-"]',
    '[class*="upsell-"]',
    '[class*="Upsell-"]',
    '[class*="banner-"]',
    '[class*="Banner-"]',
  ].join(',');

  const PROMO_TEXT_PATTERNS = [
    /up\s*to\s*\d+\s*%/i,
    /\d+\s*%\s*off\b/i,
    /get\s+\d+\s*%\s*off/i,
    /offer ends in/i,
    /explore offers/i,
    /don['’]t miss this/i,
    /(christmas|black friday|cyber monday|flash|holiday|summer|winter)\s+(sale|deal|offer)/i,
    /(limited[- ]time|special|exclusive|seasonal)\s+(offer|deal|discount|sale)/i,
    /save up to\s*\d+\s*%/i,
    /free trial/i,
    /start (your )?free trial/i,
    /\bcoupon\b/i,
    // Promo dialog "Ad blocker detected"
    /ad blocker detected/i,
    /allow ads on our website/i,
    /ad[- ]supported/i,
    /ad[- ]free plans?/i,
    /upgrade to go ad[- ]free/i,
  ];

  const UPGRADE_PATTERNS = [
    /upgrade (now|to (plus|premium|essential|pro|ultimate))/i,
    /subscribe (now|to (plus|premium|essential|pro))/i,
    /choose (a |your )?plan/i,
    /view (pricing|plans)/i,
    /compare plans/i,
  ];

  const FLOATING_PROMO_TEXT_RE =
    /(up to \d+\s*%\s*off|\d+\s*%\s*off|offer ends in|christmas sale|black friday|cyber monday|flash sale|free trial|special offer|limited[- ]time)/i;

  const FLOATING_PROMO_CTA_RE =
    /(explore offers|upgrade|claim|get \d+\s*%|start (your )?free trial|subscribe|learn more|view (plans|offers)|see offers|shop now)/i;

  // Banner cảnh báo thanh toán / subscription bị treo (ví dụ "Payment didn't go through,
  // so your access to Essential subscription was suspended." + nút Reactivate/Close)
  const STATUS_BANNER_SELECTOR = [
    '[class*="banner-"]',
    '[class*="Banner-"]',
    '[class*="notice-"]',
    '[class*="Notice-"]',
    '[class*="alert-"]',
    '[class*="Alert-"]',
  ].join(',');

  const SUSPENDED_BANNER_PATTERNS = [
    /payment (?:didn['’]t|did not) go through/i,
    /payment (?:failed|was declined|has failed)/i,
    /card (?:was )?declined/i,
    /subscription was suspended/i,
    /access to .{0,60}subscription was suspended/i,
    /(?:subscription|plan) (?:has )?(?:expired|been suspended)/i,
    /update (?:your )?payment (?:method|details)/i,
  ];

  let settings = { ...DEFAULTS };
  let active = false;
  let observer = null;
  let scanTimer = null;
  let intervalId = null;
  let initTimer = null;

  // Watchlist sidebar (bật mặc định khi mới vào TradingView) → tự đóng 1 lần khi trang tải.
  let watchlistTimer = null;
  let watchlistDeadline = null;
  let watchlistDone = false;
  let watchlistAttempts = 0;

  // Remember chart view (timeframe, zoom, pan) through the MAIN-world bridge.
  let chartSyncAttempts = 0;
  let chartSyncRetryTimer = null;
  let chartBridgeInstalled = false;
  let chartLayoutContext = null;

  const allowedRoots = new WeakSet();
  const handledRoots = new WeakSet();
  const hiddenBanners = new Map();

  let intentClickUntil = 0;

  // ─── Tiện ích DOM ─────────────────────────────────────────

  function getNormalizedText(el) {
    try {
      return (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 4000);
    } catch {
      return '';
    }
  }

  function isModalContainer(el) {
    if (!(el instanceof Element)) return false;
    const cls = typeof el.className === 'string' ? el.className : el.getAttribute('class') || '';
    if (cls && MODAL_CONTAINER_RE.test(cls)) return true;
    return el.getAttribute('role') === 'dialog' || el.getAttribute('aria-modal') === 'true';
  }

  function climbModalRoot(el) {
    if (!(el instanceof Element)) return null;
    let cur = el;
    let root = null;
    while (cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement) {
      if (isModalContainer(cur)) root = cur;
      cur = cur.parentElement;
    }
    if (root) return root;

    // Fallback cho dialog không dùng class modal-/dialog-:
    // promo dialog "Ad blocker detected" dùng container-… > main-… > galleryWrapper-…
    const gallery = el.closest('[class*="galleryWrapper-"]');
    if (gallery) {
      const container = gallery.closest('[class*="container-"]');
      if (container && container !== document.body && container !== document.documentElement) return container;
      return gallery;
    }

    if (el.matches(CANDIDATE_SELECTOR)) return el;
    return null;
  }

  function hasProtectedForm(root) {
    try {
      return !!root.querySelector(
        [
          'input[type="password"]',
          'input[type="email"]',
          'input[type="text"]',
          'input[type="search"]',
          'input[autocomplete="cc-number"]',
          'input[autocomplete="cc-exp"]',
          'textarea',
          'select',
          'form[action*="checkout"]',
          'form[action*="payment"]',
          'iframe[src*="stripe"]',
          'iframe[src*="paypal"]',
          'iframe[src*="checkout"]',
        ].join(',')
      );
    } catch {
      return false;
    }
  }

  function classifyPromo(root) {
    if (!(root instanceof Element)) return null;

    // Promo dialog "Ad blocker detected" (paywall ad-free)
    if (root.querySelector('[data-qa-id*="promo-dialog"]')) return 'promo';

    // Tín hiệu cứng: cấu trúc coupon/countdown/link coupon_popup có trong popup mẫu
    if (root.querySelector(HARD_SIGNAL_SELECTOR)) return 'coupon';

    // Nếu chính root chứa dấu hiệu cứng (root là galleryWrapper/close button...)
    if (root.matches(HARD_SIGNAL_SELECTOR) || root.matches('[data-qa-id*="promo-dialog"]')) return 'promo';

    const text = getNormalizedText(root);
    if (!text) return null;

    if (PROMO_TEXT_PATTERNS.some((re) => re.test(text))) return 'promo';

    const isUpgrade = UPGRADE_PATTERNS.some((re) => re.test(text));
    if (isUpgrade) {
      const hasPlanContext = /(per (month|year)|billed (monthly|annually|yearly)|subscription|plan\b)/i.test(text);
      const hasPricingLink = !!root.querySelector(
        'a[href*="/pricing"], a[href*="upgrade"], a[href*="subscription"], a[href*="plans"]'
      );
      if (hasPlanContext || hasPricingLink) return 'upgrade';
    }

    return null;
  }

  function findCloseButton(root) {
    const byClass = root.querySelector('[class*="closeButton-"], [class*="closeButton_"]');
    if (byClass) return byClass.closest('button') || byClass;

    const buttons = root.querySelectorAll('button, [role="button"]');
    for (const btn of buttons) {
      const aria = (btn.getAttribute('aria-label') || '').trim().toLowerCase();
      const title = (btn.getAttribute('title') || '').trim().toLowerCase();
      if (aria === 'close' || title === 'close' || aria === 'đóng' || title === 'đóng') return btn;
      const text = (btn.textContent || '').trim().toLowerCase();
      if (text === 'close' || text === 'đóng' || text === '×' || text === '✕') return btn;
    }

    return root.querySelector('[class*="closeButtonWrapper-"] button') || null;
  }

  function getModalZIndex(root) {
    const values = [];
    const push = (el) => {
      if (!el) return;
      const z = parseInt(getComputedStyle(el).zIndex, 10);
      if (Number.isFinite(z)) values.push(z);
    };
    push(root);
    for (const child of root.children) push(child);
    root.querySelectorAll('[style*="z-index"]').forEach(push);
    return values.length ? Math.max(...values) : null;
  }

  function handleRoot(root) {
    if (!(root instanceof Element) || !root.isConnected) return false;
    if (allowedRoots.has(root) || handledRoots.has(root)) return false;

    // Không đóng modal có form nhập liệu / thanh toán (login, apply coupon, checkout...)
    if (hasProtectedForm(root)) {
      allowedRoots.add(root);
      return false;
    }

    const kind = classifyPromo(root);
    if (!kind) return false;

    // Dialog "Ad blocker detected" là paywall chặn dùng app → luôn đóng, kể cả
    // ngay sau khi người dùng vừa click Upgrade/Pricing.
    const forceBlock =
      !!root.querySelector('[data-qa-id*="promo-dialog"]') || /ad blocker detected/i.test(getNormalizedText(root));

    // Người dùng vừa chủ động click Pricing / Upgrade → tôn trọng, không đóng
    if (!forceBlock && Date.now() < intentClickUntil) {
      allowedRoots.add(root);
      return false;
    }

    handledRoots.add(root);
    reportClosed(kind);

    const closeBtn = findCloseButton(root);
    if (closeBtn) {
      try {
        closeBtn.click();
      } catch {
        // bỏ qua
      }

      setTimeout(() => {
        if (!root.isConnected) return;
        // Thử Escape trước khi can thiệp DOM
        try {
          document.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'Escape',
              code: 'Escape',
              keyCode: 27,
              which: 27,
              bubbles: true,
              cancelable: true,
            })
          );
        } catch {
          // bỏ qua
        }

        setTimeout(() => {
          if (root.isConnected && classifyPromo(root)) forceRemove(root);
          scheduleScan(250);
        }, 220);
      }, 300);
    } else {
      forceRemove(root);
      scheduleScan(250);
    }

    return true;
  }

  function forceRemove(root) {
    if (!(root instanceof Element) || !root.isConnected) return;
    const zHint = getModalZIndex(root);
    const parent = root.parentElement;
    root.remove();

    // Dọn wrapper rỗng bọc ngoài (portal container)
    let p = parent;
    while (p && p !== document.body && p !== document.documentElement) {
      if (p.children.length === 0 && (p.textContent || '').trim() === '') {
        const next = p.parentElement;
        p.remove();
        p = next;
      } else {
        break;
      }
    }

    // Dọn lớp backdrop/portal rỗng position:fixed cùng z-index (như div rỗng z-index 150)
    if (zHint !== null) {
      document
        .querySelectorAll('div[style*="position: fixed"], div[style*="position:fixed"]')
        .forEach((el) => {
          if (el.children.length !== 0) return;
          if ((el.textContent || '').trim() !== '') return;
          const z = parseInt(getComputedStyle(el).zIndex, 10);
          if (Number.isFinite(z) && z === zHint) el.remove();
        });
    }

    // Khôi phục scroll nếu app khoá overflow khi mở modal
    const html = document.documentElement;
    const body = document.body;

    if (html) {
      const style = getComputedStyle(html);
      if (style.overflow === 'hidden' || style.overflowY === 'hidden') {
        html.style.removeProperty('overflow');
        html.style.removeProperty('overflow-y');
      }
      ['no-scroll', 'modal-open', 'overflow-hidden', 'scroll-locked'].forEach((c) => html.classList.remove(c));
    }

    if (body) {
      const style = getComputedStyle(body);
      if (style.overflow === 'hidden' || style.overflowY === 'hidden') {
        body.style.removeProperty('overflow');
        body.style.removeProperty('overflow-y');
      }
      ['no-scroll', 'modal-open', 'overflow-hidden', 'scroll-locked'].forEach((c) => body.classList.remove(c));
    }

    try {
      window.dispatchEvent(new Event('resize'));
    } catch {
      // bỏ qua
    }
  }

  // ─── Banner quảng cáo nổi ─────────────────────────────────

  function isFloating(el) {
    let cur = el;
    let depth = 0;
    while (cur && cur !== document.body && cur !== document.documentElement && depth < 8) {
      const pos = getComputedStyle(cur).position;
      if (pos === 'fixed' || pos === 'sticky') return true;
      cur = cur.parentElement;
      depth++;
    }
    return false;
  }

  function isShown(el) {
    if (!(el instanceof Element) || !el.isConnected) return false;
    if (el.getClientRects().length === 0) return false;
    const style = getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
  }

  // Tìm wrapper/collapse bọc ngoài banner (chỉ chứa đúng banner đó) để ẩn cả khối,
  // tránh để lại khoảng trống trong layout.
  function getBannerRoot(el) {
    let root = el;
    let cur = el;
    const baseText = getNormalizedText(el);
    for (let i = 0; i < 4; i++) {
      const p = cur.parentElement;
      if (!p || p === document.body || p === document.documentElement) break;
      const cls = typeof p.className === 'string' ? p.className : p.getAttribute('class') || '';
      const wrapperLike = /(?:^|\s)(?:wrapper|collapse|container|bannerWrapper|noticeWrapper|alertWrapper)[-_]/i.test(cls);
      if (!wrapperLike || p.children.length !== 1) break;
      if (getNormalizedText(p) !== baseText) break;
      root = p;
      cur = p;
    }
    return root;
  }

  function hideBannerRoot(root, banner) {
    if (!(root instanceof Element)) return;
    const key = root;
    root.setAttribute('data-tvab-hidden', '1');
    hiddenBanners.set(key, banner instanceof Element ? banner : root);
    handledRoots.add(root);
    if (banner instanceof Element) handledRoots.add(banner);
  }

  function scanStatusBanners() {
    let closed = 0;

    document.querySelectorAll(STATUS_BANNER_SELECTOR).forEach((banner) => {
      if (!(banner instanceof Element) || !banner.isConnected) return;
      if (allowedRoots.has(banner) || handledRoots.has(banner)) return;
      if (banner.closest('[class*="modal-"], [class*="dialog-"], [role="dialog"], [aria-modal="true"]')) return;

      const text = getNormalizedText(banner);
      if (!text || !SUSPENDED_BANNER_PATTERNS.some((re) => re.test(text))) return;
      if (!banner.querySelector('button, a')) return;

      const root = getBannerRoot(banner);
      if (handledRoots.has(root)) return;
      if (allowedRoots.has(root)) {
        allowedRoots.add(banner);
        return;
      }

      handledRoots.add(banner);
      reportClosed('banner');
      closed++;

      const closeBtn = findCloseButton(banner);
      if (closeBtn) {
        try {
          closeBtn.click();
        } catch {
          // bỏ qua
        }
        setTimeout(() => {
          if (!active) return;
          if (banner.isConnected && isShown(root)) hideBannerRoot(root, banner);
          scheduleScan(250);
        }, 350);
      } else {
        hideBannerRoot(root, banner);
      }
    });

    return closed;
  }

  function scanFloatingPromos() {
    let closed = 0;
    const els = document.querySelectorAll(FLOATING_PROMO_SELECTOR);
    els.forEach((el) => {
      if (!(el instanceof Element) || !el.isConnected) return;
      if (allowedRoots.has(el) || handledRoots.has(el)) return;
      if (el.closest('[class*="modal-"], [class*="dialog-"], [class*="popup-"], [role="dialog"], [aria-modal="true"]')) return;
      if (!isFloating(el)) return;

      const text = getNormalizedText(el);
      if (!text || !FLOATING_PROMO_TEXT_RE.test(text)) return;
      if (!FLOATING_PROMO_CTA_RE.test(text)) return;
      if (hasProtectedForm(el)) return;

      hideBannerRoot(el, el);
      reportClosed('banner');
      closed++;
    });
    return closed;
  }

  // ─── Tự đóng Watchlist sidebar khi mới vào TradingView ────

  function isChartPage() {
    try {
      // Hook cho tests/content-test.html (test chạy qua file:// nên không có pathname /chart).
      if (window.__TVAB_TEST_CHART_PAGE__ === true) return true;
      const path = String(location.pathname || '').toLowerCase();
      return path === '/chart' || path.startsWith('/chart/');
    } catch {
      return false;
    }
  }

  function isChartStatePage() {
    try {
      if (window.__TVAB_TEST_CHART_PAGE__ === true) return true;
      const path = String(location.pathname || '').toLowerCase();
      return (
        path === '/chart' ||
        path.startsWith('/chart/') ||
        path === '/symbols' ||
        path.startsWith('/symbols/')
      );
    } catch {
      return false;
    }
  }

  function findWatchlistToggleButton() {
    const toolbar = document.querySelector('[data-name="right-toolbar"]');
    if (!toolbar) return null;
    const buttons = Array.from(toolbar.querySelectorAll('button'));

    // Ưu tiên nút có nhãn Watchlist: TradingView dùng chung data-name="base" cho
    // Watchlist, Alerts, News, Calendar… nên không thể lấy nút base đầu tiên.
    const labeled = buttons.find((btn) => {
      const label = [
        btn.getAttribute('aria-label') || '',
        btn.getAttribute('title') || '',
        btn.textContent || '',
      ].join(' ');
      return /watchlist|theo dõi|danh sách theo dõi/i.test(label);
    });
    if (labeled) return labeled;

    return buttons.find((btn) => btn.getAttribute('data-name') === 'base') || null;
  }

  function isWatchlistOpen(button) {
    const widget = document.querySelector('.widgetbar-widget-watchlist');
    if (widget) {
      const rect = widget.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }
    if (button) {
      const cls = typeof button.className === 'string' ? button.className : '';
      return /(?:^|\s)isActive-/.test(cls);
    }
    return false;
  }

  function stopWatchlistWatcher() {
    if (watchlistTimer) {
      clearTimeout(watchlistTimer);
      watchlistTimer = null;
    }
    if (watchlistDeadline) {
      clearTimeout(watchlistDeadline);
      watchlistDeadline = null;
    }
  }

  function finishWatchlistWatcher() {
    watchlistDone = true;
    stopWatchlistWatcher();
  }

  function scheduleWatchlistCheck(delay) {
    if (watchlistTimer) clearTimeout(watchlistTimer);
    watchlistTimer = setTimeout(tickWatchlist, delay);
  }

  function tickWatchlist() {
    watchlistTimer = null;
    if (!active || !settings.closeWatchlist || watchlistDone) return;
    if (!isChartPage()) {
      finishWatchlistWatcher();
      return;
    }

    const button = findWatchlistToggleButton();
    const widgetBar = document.querySelector('.widgetbar-wrap, [data-name="widgetbar-wrap"]');
    if (!button || !widgetBar) {
      // TradingView chưa render xong layout → thử lại
      scheduleWatchlistCheck(300);
      return;
    }

    if (!isWatchlistOpen(button)) {
      // Watchlist đã đóng sẵn (hoặc do TradingView nhớ trạng thái) → xong
      finishWatchlistWatcher();
      return;
    }

    if (watchlistAttempts >= 4) {
      finishWatchlistWatcher();
      return;
    }

    watchlistAttempts++;
    try {
      button.click();
    } catch {
      // bỏ qua
    }
    scheduleWatchlistCheck(450);
  }

  function syncWatchlistWatcher() {
    if (!active || !settings.closeWatchlist) {
      stopWatchlistWatcher();
      if (!settings.closeWatchlist) {
        watchlistDone = false;
        watchlistAttempts = 0;
      }
      return;
    }
    if (!isChartPage()) {
      stopWatchlistWatcher();
      return;
    }
    if (watchlistDone) {
      stopWatchlistWatcher();
      return;
    }
    if (watchlistTimer || watchlistDeadline) return;

    watchlistAttempts = 0;
    scheduleWatchlistCheck(120);
    watchlistDeadline = setTimeout(finishWatchlistWatcher, 20000);
  }

  // ─── Quét & theo dõi DOM ──────────────────────────────────

  function scan() {
    if (!active || !settings.blockPopups) return 0;

    let closed = 0;

    if (document.querySelector(QUICK_SELECTOR)) {
      const roots = new Set();

      document.querySelectorAll(HARD_SIGNAL_SELECTOR).forEach((el) => {
        const root = climbModalRoot(el);
        if (root) roots.add(root);
      });

      document.querySelectorAll(CANDIDATE_SELECTOR).forEach((el) => {
        const root = climbModalRoot(el);
        if (root) roots.add(root);
      });

      roots.forEach((root) => {
        if (handleRoot(root)) closed++;
      });
    }

    closed += scanStatusBanners();
    closed += scanFloatingPromos();
    return closed;
  }

  function scheduleScan(delay = 120) {
    if (!active || !settings.blockPopups || scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      scan();
    }, delay);
  }

  function mightContainPromo(node) {
    if (!(node instanceof Element)) return false;
    try {
      if (node.matches(QUICK_SELECTOR) || node.querySelector(QUICK_SELECTOR)) return true;
      if (node.matches(FLOATING_PROMO_SELECTOR) || node.querySelector(FLOATING_PROMO_SELECTOR)) return true;
    } catch {
      return false;
    }
    return false;
  }

  function setupObserver() {
    if (observer || !document.documentElement) return;
    observer = new MutationObserver((mutations) => {
      if (!active || !settings.blockPopups) return;
      for (const m of mutations) {
        if (m.type !== 'childList') continue;
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (mightContainPromo(node)) {
            scheduleScan(100);
            return;
          }
        }
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  // ─── Báo cáo về background ────────────────────────────────

  function sendMessage(payload) {
    try {
      if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) return;
      const res = chrome.runtime.sendMessage(payload);
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // extension context invalidated — bỏ qua
    }
  }

  function sendMessageAsync(payload) {
    try {
      if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
        return Promise.resolve(null);
      }
      const res = chrome.runtime.sendMessage(payload);
      if (res && typeof res.then === 'function') return res.catch(() => null);
      return Promise.resolve(res || null);
    } catch {
      return Promise.resolve(null);
    }
  }

  function postToChartBridge(type, extra) {
    try {
      window.postMessage(Object.assign({ source: 'charttidy', type }, extra || {}), '*');
    } catch {
      // bỏ qua
    }
  }

  // Ghi trực tiếp state vào chrome.storage.local từ content script để kịp lưu
  // ngay cả khi tab/cửa sổ đóng đột ngột (không phụ thuộc service worker).
  function saveChartStateDirect(state) {
    try {
      if (!state || typeof state !== 'object') return;
      if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
      const symbol = String(state.symbol || '')
        .trim()
        .toUpperCase();
      if (!symbol) return;
      const stored = { ...state, symbol, updatedAt: Date.now() };
      const updates = { [`tvab_chart_state::${symbol}`]: stored };
      const context = chartLayoutContext;
      if (context && context.layoutId != null) {
        const expected = String(context.expectedSymbol || '')
          .trim()
          .toUpperCase();
        if (!expected || expected === symbol) {
          updates[`tvab_layout_state::${context.layoutId}::${context.cellIndex}`] = stored;
        }
      }
      const res = chrome.storage.local.set(updates);
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // bỏ qua
    }
  }

  function chartStateSyncShouldRun() {
    return !!(active && settings.enabled && settings.rememberView && isChartStatePage());
  }

  function stopChartSyncRetry() {
    if (chartSyncRetryTimer) {
      clearTimeout(chartSyncRetryTimer);
      chartSyncRetryTimer = null;
    }
  }

  async function requestChartBridgeInit() {
    if (!chartStateSyncShouldRun()) return;
    stopChartSyncRetry();
    const res = await sendMessageAsync({ type: 'TVAB_CHART_INIT' });
    if (!chartStateSyncShouldRun()) {
      postToChartBridge('charttidy:set-enabled', { enabled: false });
      return;
    }
    if (res && res.ok) {
      chartBridgeInstalled = true;
      chartSyncAttempts = 0;
      return;
    }
    chartSyncAttempts++;
    if (chartSyncAttempts <= 20) {
      chartSyncRetryTimer = setTimeout(() => {
        chartSyncRetryTimer = null;
        requestChartBridgeInit();
      }, 600);
    }
  }

  function syncChartStateWatcher() {
    if (!chartStateSyncShouldRun()) {
      stopChartSyncRetry();
      postToChartBridge('charttidy:set-enabled', { enabled: false });
      return;
    }
    if (chartBridgeInstalled) {
      postToChartBridge('charttidy:set-enabled', { enabled: true });
      return;
    }
    chartSyncAttempts = 0;
    requestChartBridgeInit();
  }

  function handleChartBridgeMessage(event) {
    if (event.source !== window) return;
    const msg = event.data;
    if (!msg || msg.source !== 'charttidy') return;

    if (msg.type === 'charttidy:identity') {
      if (!chartStateSyncShouldRun()) {
        postToChartBridge('charttidy:apply-state', { state: null });
        return;
      }
      const identity = {
        symbol: typeof msg.symbol === 'string' ? msg.symbol : '',
        interval: typeof msg.interval === 'string' ? msg.interval : '',
      };
      sendMessageAsync({ type: 'TVAB_GET_CHART_RESTORE', ...identity }).then((res) => {
        chartLayoutContext = res && res.ok && res.context && typeof res.context === 'object'
          ? res.context
          : null;
        const state =
          res && res.ok && res.state && typeof res.state === 'object' ? res.state : null;
        if (!chartStateSyncShouldRun()) {
          postToChartBridge('charttidy:apply-state', { state: null });
          return;
        }
        postToChartBridge('charttidy:apply-state', { state });
      });
      return;
    }

    if (msg.type === 'charttidy:state') {
      if (!chartStateSyncShouldRun()) return;
      const state = msg.state;
      if (!state || typeof state !== 'object') return;
      saveChartStateDirect(state);
      sendMessage({ type: 'TVAB_CHART_STATE_UPDATE', state });
    }
  }

  window.addEventListener('message', handleChartBridgeMessage);

  function flushChartStateSnapshot() {
    if (!chartStateSyncShouldRun()) return;
    try {
      const root = document.documentElement;
      const raw = root ? root.getAttribute('data-charttidy-state') : '';
      if (!raw) return;
      const state = JSON.parse(raw);
      if (!state || typeof state !== 'object') return;
      saveChartStateDirect(state);
      sendMessage({ type: 'TVAB_CHART_STATE_UPDATE', state });
    } catch {
      // bỏ qua
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushChartStateSnapshot();
  });
  window.addEventListener('pagehide', flushChartStateSnapshot);
  window.addEventListener('beforeunload', flushChartStateSnapshot);

  function reportClosed(kind) {
    sendMessage({ type: 'TVAB_PROMO_CLOSED', kind });
  }

  let tabInitSent = false;

  function reportTabInit() {
    if (tabInitSent) return;
    tabInitSent = true;
    sendMessage({ type: 'TVAB_TAB_INIT' });
  }

  // ─── Vòng đời bật/tắt ─────────────────────────────────────

  function restoreHiddenBanners() {
    hiddenBanners.forEach((banner, root) => {
      try {
        handledRoots.delete(root);
        if (banner instanceof Element) handledRoots.delete(banner);
        root.removeAttribute('data-tvab-hidden');
      } catch {
        // bỏ qua
      }
    });
    hiddenBanners.clear();
  }

  function startScanLoop() {
    if (!active || !settings.blockPopups || intervalId) return;
    if (document.documentElement) document.documentElement.classList.add(ACTIVE_CLASS);
    setupObserver();
    intervalId = setInterval(scan, 2500);

    scan();
    setTimeout(() => active && settings.blockPopups && scan(), 400);
    setTimeout(() => active && settings.blockPopups && scan(), 1500);
    setTimeout(() => active && settings.blockPopups && scan(), 4000);
  }

  function stopScanLoop() {
    if (document.documentElement) document.documentElement.classList.remove(ACTIVE_CLASS);
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    if (scanTimer) {
      clearTimeout(scanTimer);
      scanTimer = null;
    }

    // Khôi phục các banner đã ẩn khi tắt tính năng (và cho phép bắt lại khi bật lại)
    restoreHiddenBanners();
  }

  function start() {
    if (active) return;
    active = true;

    const begin = () => {
      if (!active) return;
      reportTabInit();
      if (settings.blockPopups) startScanLoop();
      syncWatchlistWatcher();
      syncChartStateWatcher();
    };

    if (document.documentElement) {
      begin();
    } else {
      initTimer = setInterval(() => {
        if (!active) {
          clearInterval(initTimer);
          initTimer = null;
          return;
        }
        if (document.documentElement) {
          clearInterval(initTimer);
          initTimer = null;
          begin();
        }
      }, 20);
    }
  }

  function stop() {
    active = false;

    if (initTimer) {
      clearInterval(initTimer);
      initTimer = null;
    }

    stopScanLoop();
    stopWatchlistWatcher();
    watchlistDone = false;
    watchlistAttempts = 0;
    stopChartSyncRetry();
    postToChartBridge('charttidy:set-enabled', { enabled: false });
  }

  function applySettings(next) {
    settings = { ...DEFAULTS, ...(next || {}) };
    const shouldRun = !!(
      settings.enabled &&
      (settings.blockPopups || settings.closeWatchlist || settings.rememberView)
    );
    if (!shouldRun) {
      stop();
      return;
    }
    if (!active) {
      start();
      return;
    }
    // Đang chạy sẵn: bật/tắt vòng quét popup + đồng bộ watcher watchlist
    if (settings.blockPopups) startScanLoop();
    else stopScanLoop();
    syncWatchlistWatcher();
    syncChartStateWatcher();
  }

  // ─── Nút đảo vị trí chart (đặt ở giao điểm giữa các chart) ─

  const SWAP_ICON =
    '<svg class="tvab-swap-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' +
    '<path d="M4 8h16" />' +
    '<path d="m16 4 4 4-4 4" />' +
    '<path d="M20 16H4" />' +
    '<path d="m8 12-4 4 4 4" />' +
    '</svg>';

  let swapButton = null;
  let swapContext = null;
  let swapBusy = false;
  let swapResetTimer = null;

  // Vị trí dọc của nút swap (kéo lên/xuống được), lưu theo từng anchor.
  const SWAP_POS_KEY = 'tvab_swap_positions';
  const SWAP_DRAG_THRESHOLD = 4;
  const SWAP_EDGE_MARGIN = 6;
  const SWAP_KEY_STEP = 16;

  let swapPositions = {};
  let swapDrag = null;
  let swapSuppressClickUntil = 0;

  function getSwapHost() {
    return document.documentElement || document.body || null;
  }

  function getSwapAnchor() {
    return (swapButton && swapButton.dataset.anchor) || 'edge-right';
  }

  function getSwapViewportHeight() {
    return window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
  }

  function clampSwapCenterY(centerY) {
    const height = (swapButton && swapButton.offsetHeight) || 32;
    const half = height / 2;
    const viewportHeight = getSwapViewportHeight();
    const min = SWAP_EDGE_MARGIN + half;
    const max = Math.max(min, viewportHeight - SWAP_EDGE_MARGIN - half);
    return Math.min(max, Math.max(min, centerY));
  }

  // Truyền centerY để kéo trực tiếp; bỏ trống để áp vị trí đã lưu cho anchor
  // hiện tại (chưa lưu thì trả về vị trí mặc định của anchor trong CSS).
  function applySwapPosition(centerY) {
    if (!swapButton) return;
    let y = null;
    if (typeof centerY === 'number' && Number.isFinite(centerY)) {
      y = clampSwapCenterY(centerY);
    } else {
      const saved = swapPositions && swapPositions[getSwapAnchor()];
      if (typeof saved === 'number' && Number.isFinite(saved)) {
        y = clampSwapCenterY(saved * getSwapViewportHeight());
      }
    }
    if (y == null) {
      delete swapButton.dataset.customY;
      swapButton.style.removeProperty('--tvab-swap-y');
      return;
    }
    swapButton.dataset.customY = '1';
    swapButton.style.setProperty('--tvab-swap-y', y + 'px');
  }

  function saveSwapPosition(anchor, centerY) {
    const viewportHeight = getSwapViewportHeight();
    if (!anchor || !(viewportHeight > 0) || !Number.isFinite(centerY)) return;
    const ratio = Math.min(1, Math.max(0, centerY / viewportHeight));
    swapPositions = Object.assign({}, swapPositions || {}, { [anchor]: ratio });
    try {
      if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
      const res = chrome.storage.local.set({ [SWAP_POS_KEY]: swapPositions });
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // bỏ qua
    }
  }

  function loadSwapPositions() {
    try {
      if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
      const res = chrome.storage.local.get(SWAP_POS_KEY);
      if (!res || typeof res.then !== 'function') return;
      res
        .then((data) => {
          const stored = data && data[SWAP_POS_KEY];
          if (stored && typeof stored === 'object') swapPositions = stored;
          if (!swapDrag) applySwapPosition();
        })
        .catch(() => {});
    } catch {
      // bỏ qua
    }
  }

  function endSwapDrag() {
    if (!swapDrag) return;
    const drag = swapDrag;
    swapDrag = null;
    if (swapButton) {
      swapButton.classList.remove('is-dragging');
      try {
        if (
          typeof swapButton.hasPointerCapture === 'function' &&
          swapButton.hasPointerCapture(drag.pointerId)
        ) {
          swapButton.releasePointerCapture(drag.pointerId);
        }
      } catch {
        // bỏ qua
      }
    }
    if (document.documentElement) document.documentElement.classList.remove('tvab-swap-dragging');
  }

  function onSwapPointerDown(event) {
    event.stopPropagation();
    if (!swapButton || swapBusy || !swapContext) return;
    if (
      typeof event.button === 'number' &&
      event.button !== 0 &&
      event.pointerType !== 'touch'
    ) {
      return;
    }
    if (swapDrag) endSwapDrag();
    const rect = swapButton.getBoundingClientRect();
    const centerY = rect.top + rect.height / 2;
    swapDrag = {
      pointerId: event.pointerId,
      startClientY: event.clientY,
      startCenterY: centerY,
      lastCenterY: centerY,
      moved: false,
    };
    swapSuppressClickUntil = 0;
    try {
      swapButton.setPointerCapture(event.pointerId);
    } catch {
      // pointer không còn active (hoặc môi trường không hỗ trợ) — bỏ qua
    }
  }

  function onSwapPointerMove(event) {
    if (!swapDrag || event.pointerId !== swapDrag.pointerId) return;
    const deltaY = event.clientY - swapDrag.startClientY;
    if (!swapDrag.moved) {
      if (Math.abs(deltaY) < SWAP_DRAG_THRESHOLD) return;
      swapDrag.moved = true;
      if (swapButton) swapButton.classList.add('is-dragging');
      if (document.documentElement) document.documentElement.classList.add('tvab-swap-dragging');
    }
    event.preventDefault();
    event.stopPropagation();
    const centerY = clampSwapCenterY(swapDrag.startCenterY + deltaY);
    swapDrag.lastCenterY = centerY;
    applySwapPosition(centerY);
  }

  function onSwapPointerUp(event) {
    if (!swapDrag || event.pointerId !== swapDrag.pointerId) return;
    const drag = swapDrag;
    if (drag.moved) {
      event.preventDefault();
      event.stopPropagation();
      saveSwapPosition(getSwapAnchor(), drag.lastCenterY);
      // Trình duyệt phát `click` ngay sau khi thả kéo — không để nó kích hoạt swap.
      swapSuppressClickUntil = Date.now() + 350;
    }
    endSwapDrag();
  }

  function onSwapPointerCancel(event) {
    if (!swapDrag || event.pointerId !== swapDrag.pointerId) return;
    endSwapDrag();
  }

  function onSwapKeyDown(event) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    if (!swapButton || !swapContext) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = swapButton.getBoundingClientRect();
    const current = rect.top + rect.height / 2;
    const delta = (event.key === 'ArrowDown' ? 1 : -1) * SWAP_KEY_STEP;
    const next = clampSwapCenterY(current + delta);
    applySwapPosition(next);
    saveSwapPosition(getSwapAnchor(), next);
  }

  function ensureSwapButton(anchor) {
    if (!swapButton) {
      swapButton = document.createElement('button');
      swapButton.id = 'tvab-swap-btn';
      swapButton.type = 'button';
      swapButton.title = 'Swap chart positions — drag up/down to move';
      swapButton.setAttribute('aria-label', 'Swap chart positions');
      swapButton.innerHTML = SWAP_ICON;
      swapButton.addEventListener('pointerdown', onSwapPointerDown);
      swapButton.addEventListener('pointermove', onSwapPointerMove);
      swapButton.addEventListener('pointerup', onSwapPointerUp);
      swapButton.addEventListener('pointercancel', onSwapPointerCancel);
      swapButton.addEventListener('keydown', onSwapKeyDown);
      swapButton.addEventListener('dragstart', (event) => event.preventDefault());
      swapButton.addEventListener('click', onSwapClick);
    }
    const nextAnchor = anchor || 'edge-right';
    if (swapButton.dataset.anchor !== nextAnchor) swapButton.dataset.anchor = nextAnchor;
    const host = getSwapHost();
    if (host && swapButton.parentNode !== host) host.appendChild(swapButton);
    if (!swapDrag) applySwapPosition();
  }

  function removeSwapButton() {
    endSwapDrag();
    if (swapButton && swapButton.parentNode) swapButton.parentNode.removeChild(swapButton);
  }

  function applyLayoutContext(context) {
    if (!context || !context.show) {
      swapContext = null;
      removeSwapButton();
      return;
    }
    swapContext = context;
    ensureSwapButton(context.anchor);
  }

  async function refreshSwapContext() {
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) return;
    try {
      const res = await chrome.runtime.sendMessage({ type: 'TVAB_GET_LAYOUT_CONTEXT' });
      applyLayoutContext(res && res.context ? res.context : null);
    } catch {
      applyLayoutContext(null);
    }
  }

  async function onSwapClick(event) {
    event.preventDefault();
    event.stopPropagation();
    if (Date.now() < swapSuppressClickUntil) {
      swapSuppressClickUntil = 0;
      return;
    }
    if (swapBusy || !swapContext) return;
    swapBusy = true;
    if (swapButton) {
      swapButton.disabled = true;
      swapButton.classList.add('is-swapping');
      swapButton.setAttribute('aria-busy', 'true');
    }
    try {
      await chrome.runtime.sendMessage({ type: 'TVAB_SWAP_CHART_POSITIONS' });
    } catch {
      // background không phản hồi — bỏ qua
    }
    if (swapResetTimer) clearTimeout(swapResetTimer);
    swapResetTimer = setTimeout(() => {
      swapResetTimer = null;
      swapBusy = false;
      if (swapButton) {
        swapButton.disabled = false;
        swapButton.classList.remove('is-swapping');
        swapButton.removeAttribute('aria-busy');
      }
    }, 260);
    // Phòng khi background không kịp đẩy context mới
    refreshSwapContext();
  }

  // ─── Theo dõi click chủ động của người dùng ───────────────

  function isIntentElement(target) {
    if (!(target instanceof Element)) return false;
    const el = target.closest('a, button, [role="button"]');
    if (!el) return false;
    try {
      const label = [
        el.textContent || '',
        el.getAttribute('aria-label') || '',
        el.getAttribute('title') || '',
        el.getAttribute('href') || '',
      ]
        .join(' ')
        .toLowerCase();
      return /(pricing|upgrade|subscribe|free trial|plans?\b|billing|premium|essential|plus\b|coupon|offer)/.test(label);
    } catch {
      return false;
    }
  }

  function noteIntent(e) {
    try {
      if (isIntentElement(e.target)) intentClickUntil = Date.now() + 4000;
    } catch {
      // bỏ qua
    }
  }

  document.addEventListener('pointerdown', noteIntent, true);
  document.addEventListener('click', noteIntent, true);
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Enter' && isIntentElement(e.target)) intentClickUntil = Date.now() + 4000;
    },
    true
  );

  // ─── Message từ popup ("Quét ngay") ───────────────────────

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (!msg) return;
      if (msg.type === 'TVAB_LAYOUT_CONTEXT') {
        applyLayoutContext(msg.context);
        return;
      }
      if (msg.type !== 'TVAB_SCAN_NOW') return;

      if (!settings.enabled || !active) {
        sendResponse({ ok: false, reason: 'disabled', closed: 0 });
        return;
      }
      if (!settings.blockPopups) {
        sendResponse({ ok: false, reason: 'popups-off', closed: 0 });
        return;
      }

      const closed = scan();
      sendResponse({ ok: true, closed });
    });
  }

  // ─── Khởi động ────────────────────────────────────────────

  async function bootstrap() {
    try {
      const data = await chrome.storage.local.get(SETTINGS_KEY);
      applySettings(data[SETTINGS_KEY]);
    } catch {
      applySettings(null);
    }

    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes[SETTINGS_KEY]) return;
        applySettings(changes[SETTINGS_KEY].newValue);
      });
    } catch {
      // bỏ qua
    }

    loadSwapPositions();
    refreshSwapContext();
  }

  window.addEventListener('focus', refreshSwapContext);
  window.addEventListener('pageshow', refreshSwapContext);
  window.addEventListener('resize', () => {
    if (swapDrag || !swapButton || swapButton.dataset.customY !== '1') return;
    applySwapPosition();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshSwapContext();
  });

  bootstrap();
})();
