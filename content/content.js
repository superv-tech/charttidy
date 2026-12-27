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
  const DEFAULTS = { enabled: true, blockPopups: true, blockNetwork: true, closeWatchlist: true };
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
  }

  function applySettings(next) {
    settings = { ...DEFAULTS, ...(next || {}) };
    const shouldRun = !!(settings.enabled && (settings.blockPopups || settings.closeWatchlist));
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
      if (!msg || msg.type !== 'TVAB_SCAN_NOW') return;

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
  }

  bootstrap();
})();
