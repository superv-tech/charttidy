/* ──────────────────────────────────────────────────────────
   ChartTidy landing — interactions
   Vanilla JS, no dependencies. Everything degrades to a
   readable static page without JS or with reduced motion.
   ────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var root = document.documentElement;
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var isHeadless = /HeadlessChrome/i.test(navigator.userAgent);

  var UI = {
    en: { copied: 'Copied', copyFail: 'Copy failed', menuOpen: 'Open menu', menuClose: 'Close menu' },
    vi: { copied: 'Đã sao chép', copyFail: 'Sao chép thất bại', menuOpen: 'Mở menu', menuClose: 'Đóng menu' }
  };

  /* ─── i18n ─────────────────────────────────────────────── */
  var currentLang = 'en';
  var langBtn = document.getElementById('lang-btn');
  var origTitle = document.title;
  var i18nNodes = $$('[data-i18n]').map(function (el) {
    return { el: el, key: el.getAttribute('data-i18n'), text: el.textContent };
  });
  var i18nHtmlNodes = $$('[data-i18n-html]').map(function (el) {
    return { el: el, key: el.getAttribute('data-i18n-html'), html: el.innerHTML };
  });
  var i18nAttrNodes = $$('[data-i18n-attr]').map(function (el) {
    var pairs = el.getAttribute('data-i18n-attr').split(';').map(function (pair) {
      var i = pair.indexOf(':');
      var attr = pair.slice(0, i).trim();
      var key = pair.slice(i + 1).trim();
      return { attr: attr, key: key, orig: el.getAttribute(attr) };
    });
    return { el: el, pairs: pairs };
  });

  function readLang() {
    try {
      var saved = localStorage.getItem('ct-lang');
      if (saved === 'vi' || saved === 'en') return saved;
    } catch (e) { /* storage blocked */ }
    var nav = (navigator.language || '').toLowerCase();
    return nav.indexOf('vi') === 0 ? 'vi' : 'en';
  }

  function applyLang(lang) {
    var vi = window.CT_VI || {};
    currentLang = lang;
    i18nNodes.forEach(function (n) {
      n.el.textContent = lang === 'vi' && typeof vi[n.key] === 'string' ? vi[n.key] : n.text;
    });
    i18nHtmlNodes.forEach(function (n) {
      n.el.innerHTML = lang === 'vi' && typeof vi[n.key] === 'string' ? vi[n.key] : n.html;
    });
    i18nAttrNodes.forEach(function (n) {
      n.pairs.forEach(function (p) {
        var val = lang === 'vi' && typeof vi[p.key] === 'string' ? vi[p.key] : p.orig;
        if (val != null) n.el.setAttribute(p.attr, val);
      });
    });
    root.lang = lang;
    document.title = lang === 'vi' && vi['doc.title'] ? vi['doc.title'] : origTitle;
    if (langBtn) langBtn.textContent = lang === 'en' ? 'VI' : 'EN';
    syncMenuLabel();
    syncCopyLabel();
  }

  if (langBtn) {
    langBtn.addEventListener('click', function () {
      var next = currentLang === 'en' ? 'vi' : 'en';
      try { localStorage.setItem('ct-lang', next); } catch (e) { /* ignore */ }
      applyLang(next);
    });
  }

  /* ─── Mobile menu ──────────────────────────────────────── */
  var nav = document.getElementById('top');
  var menuBtn = document.getElementById('menu-btn');
  if (nav && menuBtn) {
    var setMenu = function (open) {
      nav.classList.toggle('is-menu-open', open);
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      syncMenuLabel();
    };
    var syncMenuLabel = function () {
      if (!menuBtn) return;
      var open = nav.classList.contains('is-menu-open');
      menuBtn.setAttribute('aria-label', UI[currentLang][open ? 'menuClose' : 'menuOpen']);
    };
    menuBtn.addEventListener('click', function () {
      setMenu(!nav.classList.contains('is-menu-open'));
    });
    $$('.nav-links a', nav).forEach(function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-menu-open')) {
        setMenu(false);
        menuBtn.focus();
      }
    });
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('is-menu-open') && !nav.contains(e.target)) setMenu(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 940 && nav.classList.contains('is-menu-open')) setMenu(false);
    });
  } else {
    var syncMenuLabel = function () {};
  }

  /* ─── Scroll progress + sticky nav ─────────────────────── */
  var bar = document.getElementById('progress-bar');
  var scrollFns = [];
  var scrollQueued = false;

  function runScroll() {
    scrollQueued = false;
    var y = window.scrollY || window.pageYOffset || 0;
    if (bar) {
      var max = root.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }
    if (nav) nav.classList.toggle('is-scrolled', y > 8);
    scrollFns.forEach(function (fn) { fn(y); });
  }

  function requestScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(runScroll);
  }

  window.addEventListener('scroll', requestScroll, { passive: true });
  window.addEventListener('resize', requestScroll);

  /* ─── Count-up helper ──────────────────────────────────── */
  function countUp(el, from, to, dur) {
    if (!el) return;
    if (rm.matches || isHeadless) {
      el.textContent = String(to);
      return;
    }
    if (el._raf) cancelAnimationFrame(el._raf);
    var t0 = performance.now();
    function tick(now) {
      var p = Math.min(1, (now - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(from + (to - from) * e));
      if (p < 1) el._raf = requestAnimationFrame(tick);
    }
    el._raf = requestAnimationFrame(tick);
  }

  /* ─── Reveal on scroll ─────────────────────────────────── */
  var revealIO = null;
  function initReveals() {
    var els = $$('[data-reveal]');
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          revealIO.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { revealIO.observe(el); });
  }

  /* ─── 01 · Clearing — sticky 3-beat stage ──────────────── */
  var demo = document.getElementById('clear-demo');
  var steps = $$('.cstep');
  var clearActive = -2; // -2 = not initialised
  var clearOn = false;

  function computeClear() {
    if (!clearOn || !demo || !steps.length) return;
    var vh = window.innerHeight;
    var narrow = window.matchMedia('(max-width: 940px)').matches;
    var line = vh * (narrow ? 0.74 : 0.58);
    var idx = -1;
    for (var i = 0; i < steps.length; i++) {
      var r = steps[i].getBoundingClientRect();
      if (r.top <= line) idx = i;
    }
    // If the whole section has scrolled past, keep the final beat.
    if (idx === -1) {
      var lastRect = steps[0].getBoundingClientRect();
      if (lastRect.bottom < 0) idx = steps.length - 1;
    }
    setClearStep(idx);
  }

  function setClearStep(idx) {
    if (idx === clearActive) return;
    var prev = clearActive;
    clearActive = idx;
    demo.setAttribute('data-step', String(idx + 1));
    steps.forEach(function (el, i) { el.classList.toggle('is-active', i === idx); });
    var num = $('.cd-count-num', demo);
    if (idx >= 0) {
      if (idx === 0) countUp(num, prev === 0 ? 7 : 0, 7, 560);
      else if (prev < 0) { if (num) num.textContent = '7'; }
      if (idx === 1 && prev <= 0) runScan();
    } else if (num) {
      num.textContent = '0';
    }
  }

  var scanTimer = 0;
  function runScan() {
    if (!demo || rm.matches || isHeadless) return;
    demo.classList.remove('is-scan');
    // restart the CSS animation
    void demo.offsetWidth;
    demo.classList.add('is-scan');
    window.clearTimeout(scanTimer);
    scanTimer = window.setTimeout(function () { demo.classList.remove('is-scan'); }, 950);
  }

  if (demo) {
    scrollFns.push(function () { computeClear(); });
  }

  /* ─── 02 · Layout deck ─────────────────────────────────── */
  var deck = document.getElementById('deck');
  var deckPanel = document.getElementById('deck-panel');
  var deckTabs = $$('.deck-tab');
  var deckCopies = $$('.deck-mode');
  var deckBodies = deck ? $$('.pane-body', deck) : [];
  var swapBtn = document.getElementById('swap-btn');
  var deckMode = 'split2';
  var swapping = false;

  function setDeckMode(mode, moveFocus) {
    deckMode = mode;
    if (deck) deck.setAttribute('data-mode', mode);
    deckTabs.forEach(function (tab) {
      var on = tab.getAttribute('data-mode') === mode;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      if (on && deckPanel) deckPanel.setAttribute('aria-labelledby', tab.id);
      if (on && moveFocus) tab.focus();
    });
    deckCopies.forEach(function (copy) {
      copy.hidden = copy.getAttribute('data-mode-copy') !== mode;
    });
    if (swapBtn) swapBtn.disabled = mode === 'solo';
  }

  if (deck && deckTabs.length) {
    deckTabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { setDeckMode(tab.getAttribute('data-mode'), false); });
      tab.addEventListener('keydown', function (e) {
        var key = e.key;
        var next = -1;
        if (key === 'ArrowRight' || key === 'ArrowDown') next = (i + 1) % deckTabs.length;
        else if (key === 'ArrowLeft' || key === 'ArrowUp') next = (i - 1 + deckTabs.length) % deckTabs.length;
        else if (key === 'Home') next = 0;
        else if (key === 'End') next = deckTabs.length - 1;
        if (next > -1) {
          e.preventDefault();
          setDeckMode(deckTabs[next].getAttribute('data-mode'), true);
        }
      });
    });
  }

  if (swapBtn && deck) {
    swapBtn.addEventListener('click', function () {
      if (swapping || deckMode === 'solo') return;
      swapping = true;
      swapBtn.classList.toggle('is-spun');
      deck.classList.add('is-swapping');
      window.setTimeout(function () {
        var htmls = deckBodies.map(function (b) { return b.innerHTML; });
        if (deckMode === 'split2') {
          deckBodies[0].innerHTML = htmls[1];
          deckBodies[1].innerHTML = htmls[0];
        } else if (deckMode === 'split4') {
          deckBodies[0].innerHTML = htmls[3];
          deckBodies[3].innerHTML = htmls[0];
          deckBodies[1].innerHTML = htmls[2];
          deckBodies[2].innerHTML = htmls[1];
        }
        deck.classList.remove('is-swapping');
        window.setTimeout(function () { swapping = false; }, 140);
      }, 120);
    });
  }

  /* ─── 03 · Popup tabs ──────────────────────────────────── */
  var popupTabs = $$('.popup-tab');
  var popupImgs = $$('.popup-img');
  var popupLists = $$('[data-popup-list]');
  var popupPanel = document.getElementById('popup-panel');

  function setPopup(key, moveFocus) {
    popupTabs.forEach(function (tab) {
      var on = tab.getAttribute('data-popup') === key;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      if (on && popupPanel) popupPanel.setAttribute('aria-labelledby', tab.id);
      if (on && moveFocus) tab.focus();
    });
    popupImgs.forEach(function (img) { img.hidden = img.getAttribute('data-popup-img') !== key; });
    popupLists.forEach(function (list) { list.hidden = list.getAttribute('data-popup-list') !== key; });
  }

  if (popupTabs.length) {
    popupTabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { setPopup(tab.getAttribute('data-popup'), false); });
      tab.addEventListener('keydown', function (e) {
        var key = e.key;
        var next = -1;
        if (key === 'ArrowRight' || key === 'ArrowDown') next = (i + 1) % popupTabs.length;
        else if (key === 'ArrowLeft' || key === 'ArrowUp') next = (i - 1 + popupTabs.length) % popupTabs.length;
        else if (key === 'Home') next = 0;
        else if (key === 'End') next = popupTabs.length - 1;
        if (next > -1) {
          e.preventDefault();
          setPopup(popupTabs[next].getAttribute('data-popup'), true);
        }
      });
    });
  }

  /* ─── Copy command ─────────────────────────────────────── */
  var copyBtn = document.getElementById('copy-btn');
  var live = document.createElement('div');
  live.className = 'sr-only';
  live.setAttribute('aria-live', 'polite');
  document.body.appendChild(live);

  function syncCopyLabel() {
    if (!copyBtn) return;
    var label = $('span', copyBtn);
    if (label && copyBtn.classList.contains('is-copied')) label.textContent = UI[currentLang].copied;
  }

  var copyTimer = 0;
  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      try {
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (err) {
        document.body.removeChild(ta);
        reject(err);
      }
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var text = copyBtn.getAttribute('data-copy') || '';
      var label = $('span', copyBtn);
      copyText(text).then(function () {
        copyBtn.classList.add('is-copied');
        if (label) label.textContent = UI[currentLang].copied;
        live.textContent = UI[currentLang].copied;
        window.clearTimeout(copyTimer);
        copyTimer = window.setTimeout(function () {
          copyBtn.classList.remove('is-copied');
          if (label) label.textContent = currentLang === 'vi' ? 'Sao chép' : 'Copy';
          live.textContent = '';
        }, 1900);
      }).catch(function () {
        if (label) label.textContent = UI[currentLang].copyFail;
        live.textContent = UI[currentLang].copyFail;
        window.clearTimeout(copyTimer);
        copyTimer = window.setTimeout(function () {
          if (label) label.textContent = currentLang === 'vi' ? 'Sao chép' : 'Copy';
          live.textContent = '';
        }, 1900);
      });
    });
  }

  /* ─── Motion: reveal + sticky stage toggles ────────────── */
  function isMotion() {
    return !rm.matches && !isHeadless;
  }

  var revealsReady = false;
  function syncMotion() {
    var on = isMotion();
    root.classList.toggle('motion', on);
    if (on) {
      if (!revealsReady) {
        initReveals();
        revealsReady = true;
      }
      clearOn = true;
      clearActive = -2;
      computeClear();
    } else {
      clearOn = false;
      $$('[data-reveal]').forEach(function (el) { el.classList.add('is-in'); });
      if (demo) {
        demo.setAttribute('data-step', '3');
        demo.classList.remove('is-scan');
        steps.forEach(function (el) { el.classList.remove('is-active'); });
        var num = $('.cd-count-num', demo);
        if (num) num.textContent = '7';
      }
    }
  }

  var onRMChange = function () { syncMotion(); };
  if (typeof rm.addEventListener === 'function') rm.addEventListener('change', onRMChange);
  else if (typeof rm.addListener === 'function') rm.addListener(onRMChange);

  /* ─── Hero torus canvas ────────────────────────────────── */
  function initTorus() {
    var canvas = document.getElementById('torus');
    if (!canvas || typeof canvas.getContext !== 'function') return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var hero = canvas.closest('.hero') || canvas.parentElement;
    var W = 0;
    var H = 0;
    var rafId = 0;
    var lastDraw = 0;
    var running = false;
    var inView = true;
    var ptr = { tx: 0, ty: 0, x: 0, y: 0 };

    function still() {
      return rm.matches || isHeadless;
    }

    function resize() {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    }

    var U_LINES = 22;
    var V_LINES = 10;
    var U_SEG = 20;
    var V_SEG = 28;

    function projectPoint(u, v, spin, tilt, cx, cy, R, r, persp) {
      var ring = R + r * Math.cos(v);
      var x0 = ring * Math.cos(u);
      var y0 = ring * Math.sin(u);
      var z0 = r * Math.sin(v);
      var ct = Math.cos(tilt);
      var st = Math.sin(tilt);
      var y1 = y0 * ct - z0 * st;
      var z1 = y0 * st + z0 * ct;
      var ca = Math.cos(spin);
      var sa = Math.sin(spin);
      var x2 = x0 * ca + z1 * sa;
      var z2 = -x0 * sa + z1 * ca;
      var scale = persp / (persp + z2);
      return { x: cx + x2 * scale, y: cy - y1 * scale, z: z2 };
    }

    function strokePolyline(points, R) {
      var prev = points[0];
      for (var i = 1; i < points.length; i++) {
        var cur = points[i];
        var midZ = (prev.z + cur.z) / 2;
        var near = Math.min(1, Math.max(0, (R - midZ) / (2 * R)));
        var alpha = 0.08 + near * 0.56;
        var front = near > 0.52;
        if (front) {
          ctx.globalAlpha = alpha * 0.2;
          ctx.strokeStyle = '#84e0f7';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(cur.x, cur.y);
          ctx.stroke();
        }
        ctx.globalAlpha = front ? Math.min(0.95, alpha + 0.24) : alpha * 0.8 + 0.07;
        ctx.strokeStyle = front ? '#b6f0ff' : '#5f7b8e';
        ctx.lineWidth = front ? 1.05 : 0.75;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(cur.x, cur.y);
        ctx.stroke();
        prev = cur;
      }
    }

    var RING_TILT = -0.42;
    function ringPoint(theta, cx, cy, R, mult) {
      var x0 = Math.cos(theta) * R * 1.62 * mult;
      var y0 = Math.sin(theta) * R * 0.46 * mult;
      var c = Math.cos(RING_TILT);
      var s = Math.sin(RING_TILT);
      return { x: cx + x0 * c - y0 * s, y: cy + x0 * s + y0 * c };
    }

    function render(timeMs) {
      if (!W && !resize()) return;
      var t = still() ? 0.9 : timeMs / 1000;
      ctx.clearRect(0, 0, W, H);

      var cx = W * 0.5 + ptr.x * 9;
      var cy = H * 0.5 + ptr.y * 7;
      var R = Math.min(W * 0.285, H * 0.325) * (1 + 0.018 * Math.sin(t * 0.9));
      var r = R * 0.37;
      var tilt = -1.12 + ptr.y * 0.045;
      var spin = 0.55 + t * 0.25 + ptr.x * 0.07;
      var persp = R * 3.6;

      // Under-glow
      var glowY = cy + R * 0.5;
      var glow = ctx.createRadialGradient(cx, glowY, 0, cx, glowY, R * 2.05);
      glow.addColorStop(0, 'rgba(132, 224, 247, 0.2)');
      glow.addColorStop(0.45, 'rgba(132, 224, 247, 0.06)');
      glow.addColorStop(1, 'rgba(132, 224, 247, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Orbit ring + ticks + orbiting beacon
      ctx.save();
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var q = 0; q <= 72; q++) {
        var rp = ringPoint((q / 72) * Math.PI * 2, cx, cy, R, 1);
        if (q === 0) ctx.moveTo(rp.x, rp.y);
        else ctx.lineTo(rp.x, rp.y);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(132, 224, 247, 0.14)';
      ctx.stroke();

      for (var ti = 0; ti < 36; ti++) {
        var th = (ti / 36) * Math.PI * 2;
        var major = ti % 3 === 0;
        var a = ringPoint(th, cx, cy, R, 1);
        var b = ringPoint(th, cx, cy, R, major ? 1.08 : 1.04);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = major ? 'rgba(132, 224, 247, 0.34)' : 'rgba(132, 224, 247, 0.15)';
        ctx.stroke();
      }

      var oa = t * 0.5 + 0.6;
      ctx.lineWidth = 2;
      for (var k = 0; k < 10; k++) {
        var th1 = oa - k * 0.045;
        var pa = ringPoint(th1, cx, cy, R, 1);
        var pb = ringPoint(th1 + 0.02, cx, cy, R, 1);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.strokeStyle = 'rgba(169, 236, 255, ' + (0.55 - k * 0.05).toFixed(3) + ')';
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      var od = ringPoint(oa, cx, cy, R, 1);
      var pulse = 0.65 + 0.35 * Math.sin(t * 2.4);
      var halo = ctx.createRadialGradient(od.x, od.y, 0, od.x, od.y, 17);
      halo.addColorStop(0, 'rgba(230, 251, 255, ' + (0.9 * pulse).toFixed(3) + ')');
      halo.addColorStop(0.35, 'rgba(132, 224, 247, ' + (0.45 * pulse).toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(132, 224, 247, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(od.x, od.y, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Torus wireframe
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (var i = 0; i < U_LINES; i++) {
        var u = (i / U_LINES) * Math.PI * 2;
        var pts = [];
        for (var j = 0; j <= U_SEG; j++) {
          pts.push(projectPoint(u, (j / U_SEG) * Math.PI * 2, spin, tilt, cx, cy, R, r, persp));
        }
        strokePolyline(pts, R);
      }
      for (var l = 0; l < V_LINES; l++) {
        var v = (l / V_LINES) * Math.PI * 2 + 0.2;
        var pts2 = [];
        for (var m = 0; m <= V_SEG; m++) {
          pts2.push(projectPoint((m / V_SEG) * Math.PI * 2, v, spin, tilt, cx, cy, R, r, persp));
        }
        strokePolyline(pts2, R);
      }

      // Light pulses travelling along the tube
      ctx.globalCompositeOperation = 'lighter';
      for (var p = 0; p < 3; p++) {
        var pu = t * 0.85 + (p * Math.PI * 2) / 3 + spin * 0.5;
        var pv = Math.PI * 0.55;
        var pt = projectPoint(pu, pv, spin, tilt, cx, cy, R, r, persp);
        var pl = 0.6 + 0.4 * Math.sin(t * 3 + p * 2.1);
        var hg = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 11);
        hg.addColorStop(0, 'rgba(220, 249, 255, ' + (0.75 * pl).toFixed(3) + ')');
        hg.addColorStop(0.35, 'rgba(132, 224, 247, ' + (0.28 * pl).toFixed(3) + ')');
        hg.addColorStop(1, 'rgba(132, 224, 247, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      rafId = 0;
      if (!running || document.hidden || !inView) return;
      if (still()) {
        render(0);
        return;
      }
      if (!lastDraw || now - lastDraw >= 32) {
        lastDraw = now;
        ptr.x += (ptr.tx - ptr.x) * 0.06;
        ptr.y += (ptr.ty - ptr.y) * 0.06;
        render(now);
      }
      rafId = requestAnimationFrame(frame);
    }

    function start() {
      if (rafId || still()) return;
      running = true;
      rafId = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    }

    function refresh() {
      if (still() || !inView) {
        stop();
        render(0);
        return;
      }
      start();
    }

    if (typeof ResizeObserver !== 'undefined') {
      var ro = new ResizeObserver(function () {
        if (!resize()) return;
        lastDraw = 0;
        if (still()) render(0);
      });
      ro.observe(canvas);
    }
    window.addEventListener('resize', function () {
      if (!resize()) return;
      lastDraw = 0;
      if (still()) render(0);
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        stop();
      } else {
        lastDraw = 0;
        refresh();
      }
    });

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        refresh();
      }, { threshold: 0.02 });
      io.observe(canvas);
    }

    if (hero && window.matchMedia('(hover: hover)').matches) {
      hero.addEventListener('pointermove', function (e) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var nx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
        var ny = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
        ptr.tx = Math.max(-1, Math.min(1, nx));
        ptr.ty = Math.max(-1, Math.min(1, ny));
      });
      hero.addEventListener('pointerleave', function () {
        ptr.tx = 0;
        ptr.ty = 0;
      });
    }

    var onRM = function () { lastDraw = 0; refresh(); };
    if (typeof rm.addEventListener === 'function') rm.addEventListener('change', onRM);
    else if (typeof rm.addListener === 'function') rm.addListener(onRM);

    if (!resize()) return;
    render(0);
    refresh();
  }

  /* ─── Boot ─────────────────────────────────────────────── */
  applyLang(readLang());
  syncMotion();
  initTorus();
  runScroll();
})();
