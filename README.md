# ChartTidy — Web Extension (TradingView workspace toolkit)

**Languages:** **English** · [Tiếng Việt](README.vi.md) · [简体中文](README.zh-CN.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md) · [Português](README.pt.md) · [Русский](README.ru.md) · [বাংলা](README.bn.md)

Manifest V3 extension for Chrome / Edge / Brave / Cốc Cốc — a toolkit that tidies up the
**TradingView web** workspace: blocks promo popups (coupon, sale, countdown, upgrade…) and
ads/trackers, auto-collapses the Watchlist sidebar on chart pages, and adds **real
multi-chart TradingView layouts** (2 charts in Split View inside one window, or four
windows in a 2×2 grid) with saved layouts.

**Install from the Chrome Web Store:** [Add to Chrome →](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo)

**Landing page:** [superv-tech.github.io/charttidy](https://superv-tech.github.io/charttidy/) —
interactive layout demo, privacy notes and install steps (also available in Vietnamese).

> This is the **TradingView web** build. The Desktop (macOS) version uses a separate script
> and is not part of this repository.
>
> ChartTidy is an independent project and is **not affiliated with, sponsored by, or endorsed
> by TradingView**. TradingView is a trademark of TradingView, Inc.

## Screenshots

Two real TradingView charts side by side in a single Chrome window (**Split 2 / Split View**):

![ChartTidy Split 2 — two real TradingView charts in one Chrome window](docs/screenshots/cws/01-split-view-1280x800.png)

The extension popup:

<p align="center">
  <img src="docs/screenshots/popup-chart-split.png" width="300" alt="ChartTidy popup — Chart split tab: Solo, Split 2, Split 4 and Saved layouts" />
  &nbsp;
  <img src="docs/screenshots/popup-shield.png" width="300" alt="ChartTidy popup — Shield tab: blocking engine toggles, stats and Scan & close popups" />
</p>

<p align="center"><sub>Left: Chart split — Solo / Split 2 / Split 4 and Saved layouts. Right: Shield — blocking toggles, counters and Scan &amp; close popups.</sub></p>

## Features

- **Auto-close promo popups**: detects coupon/sale/upgrade popups by DOM structure
  (`modal-`/`dialog-`), payment warning banners (`banner-`/`cancelled-` + text
  "Payment didn't go through…", "subscription was suspended")
  (CSS module prefixes `modal-`, `dialog-`, `coupon-`, `countdownWrapper-`…), links
  containing `coupon_popup` / `coupon_offer=true`, and promotional text.
  - Prefers clicking the app's own **Close** button so React cleans up state/backdrop/scroll.
  - Fallbacks: dispatch `Escape`, remove the DOM node, clean empty `position: fixed`
    backdrops with the same z-index, restore scroll if locked.
  - CSS `:has()` hides the popup immediately so it doesn't flash.
- **Hide floating promo banners** (fixed/sticky) with clear discount content.
- **Hide payment-failure / suspended-subscription banners**: e.g.
  `Payment didn't go through, so your access to Essential subscription was suspended.`
  with `Reactivate` / `Close` buttons (class `banner-… cancelled-…`). The extension clicks
  the app's Close button first; otherwise it hides the whole wrapper with the
  `data-tvab-hidden` attribute (restored when the extension is turned off).
- **Close the "Ad blocker detected" promo dialog** (ad-free paywall: "You're currently using
  our free, ad-supported TradingView plan… upgrade to one of our ad-free plans", button
  `data-qa-id="promo-dialog-close-button"`, class `container-…` / `galleryWrapper-…`).
  This dialog is **always** closed (even right after clicking Upgrade/Pricing) because it
  blocks using the app.
- **Block network requests** to ad/tracking domains (doubleclick, googlesyndication,
  google-analytics, Google Tag Manager, Facebook Pixel, Hotjar, Amplitude, Criteo, Taboola,
  Outbrain…) — only for requests initiated by `tradingview.com`.
- **Respect deliberate user actions**: if you just clicked Pricing/Upgrade/Subscribe, an
  upgrade modal opening in the next 4 seconds is **not** closed. Modals with login/payment
  forms are never touched.
- **Auto-close the Watchlist on load**: only runs on chart pages (`/chart`, `/chart/...`).
  After the page loads, the content script finds an open Watchlist widgetbar and clicks the
  Watchlist toggle button on the right toolbar (prefers a button whose `aria-label`/`title`
  contains "watchlist", falls back to `[data-name="right-toolbar"] button[data-name="base"]`)
  to collapse it — up to 4 attempts, 20-second timeout. Closes **once** per page load: if you
  reopen it yourself, the extension won't close it again. Toggle **Watchlist on load** in the
  popup (on by default, key `closeWatchlist` in `tvab_settings`).
- **Individual toggles**: master on/off, promo popups, network blocking, watchlist on load.
- **Stats**: popups closed on the current tab + all time; badge counter on the icon.
- **"Scan & close popups now" button**: rescans the open TradingView page; injects the content
  script into tabs that were open before the extension was installed.
- **Real TradingView multi-chart layouts** (not embedded widgets): uses your real session,
  layouts, indicators and drawings.
  - **Split 2** — on Chrome 155+: uses the **Chrome Split View API** to place 2 charts (your
    current chart + another TradingView chart) side by side **in the same Chrome window**
    (two split child tabs, no more two detached windows). Your active chart tab stays as the
    left pane (no reload); the right pane comes from another open TradingView chart tab, or
    default symbols (XAUUSD, BTCUSDT, EURUSD, US500) if none. Browsers without the Split
    View API fall back to two side-by-side popup windows.
  - **Split 4** — 4 real TradingView windows in a 2×2 grid filling the current screen;
    windows created by the extension are reused when splitting again (keeping the charts you
    adjusted); switching 4 → 2 (legacy path) closes the two extra extension-created windows.
  - **Swap button at the junction**: a square swap button sits where the charts meet —
    on the divider between the 2 panes (Split View) or at the center intersection of the
    2×2 grid (bottom-right corner of the top-left window). Click it to swap chart
    positions: left ↔ right in Split 2, and diagonal slots (top-left ↔ bottom-right,
    top-right ↔ bottom-left) in Split 4 — charts stay loaded in place, no reload.
    Press and drag the button up/down to move it vertically (position is saved per
    anchor; Arrow Up/Down moves it 16px when focused).
  - Never touches your other windows/tabs. Clicking **Split 2** (Split View) closes
    previously created extension popup windows (from **Split 4**) if still open.
- Runs fully locally: no data collection, no external requests.

## Install

### From the Chrome Web Store (recommended)

1. Open [ChartTidy on the Chrome Web Store](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo).
2. Click **Add to Chrome** and confirm.
3. Pin the extension to the toolbar (puzzle icon → 📌).
4. Open or reload `https://www.tradingview.com/`.
   - If a TradingView tab was already open: open the extension popup → **Scan & close popups
     now** (the extension injects the content script itself), or simply reload the page.

### From source (unpacked)

1. Clone or download this repository.
2. Open `chrome://extensions` (Edge: `edge://extensions`).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the `charttidy` repository folder.
5. Pin the extension to the toolbar (puzzle icon → 📌).
6. Open or reload `https://www.tradingview.com/`.
   - If a TradingView tab was already open: open the extension popup → **Scan & close popups
     now** (the extension injects the content script itself), or simply reload the page.

## Usage

Click the extension icon on the toolbar.

The popup has 2 tabs, with **01 Chart split** open by default: **01 Chart split** and
**02 Shield**.

| Component | Meaning |
|---|---|
| **Blocking engine** | Master switch. Off → removes hiding CSS, stops scanning, disables the network ruleset. |
| **Promo popups** | Auto-closes coupon/sale/upgrade popups + hides floating promo banners. |
| **Ad & tracker requests** | Toggles the `declarativeNetRequest` ruleset that blocks ad/tracking domains. |
| **Watchlist on load** | Auto-collapses the right watchlist sidebar when a chart loads (on by default). |
| **Remember chart view** | Saves and restores each chart's timeframe, zoom, pan/scroll position, chart type and price scale (on by default; stored locally). State is flushed as soon as you finish dragging/changing so closing a layout right away still keeps the latest view; reopened saved layouts also restore window size/position in 2/4-window mode. Reopening a chart or saved layout brings the chart back to the last view. |
| **Closed on this tab / Closed all time** | Statistics of popups/banners handled. |
| **Scan & close popups** | Rescans the DOM of the current TradingView tab. |
| **Solo (1 chart)** | Return to 1 chart: leaves Split View and closes extra extension-created chart windows. |
| **Split 2** | Place 2 real TradingView charts side by side in the same Chrome window (Split View, Chrome 155+; older browsers fall back to 2 popup windows). |
| **Split 4** | Open 4 real TradingView windows (2×2) filling the current screen. |
| **Saved layouts** | **+ Save current** saves the open 1/2/4-chart layout (reads the real symbol + timeframe + chart view — zoom/pan — from the chart); click a saved layout to reopen it and restore each chart's last view/timeframe; **drag rows up/down to reorder** (order is saved); pencil button to **rename** (inline, Enter/save or Esc/cancel); × button to delete. |

Badge on the icon: red number = popups closed on that tab; `OFF` = extension is off.

### Smart layout switching

- **Layout already open** (its Split View pair or 4-window group, even in another tab/window):
  clicking the layout in **Saved layouts** only **switches to that tab/window** (focus +
  active tab) and does not create new tabs/windows. Toast: `Switched to <layout name>.`
- **Layout not open** → clicking the layout **opens** the new layout in separate tabs/windows
  (a new Split View pair or 4 new popup windows) and **does not close the old layout** —
  several layouts can stay open in parallel; clicking a layout switches back to it.
- The registry of open layouts is stored in `chrome.storage.session` (key
  `tvab_open_layout_registry`); layout Split View pairs / popup windows are created fresh
  (never overwriting a single chart tab you opened yourself). If the registry is lost,
  layouts are still recognized again from the symbol + timeframe of the open chart
  (Split View pair).

## Real TradingView multi-chart layouts

### Split 2 — same Chrome window (Split View, Chrome 155+)

1. `popup.js` gets the current tab/window and sends the `TVAB_SPLIT_CHARTS` message (`count: 2`,
   `windowId`, `activeTabId`, `bounds`) to the service worker.
2. The service worker checks whether the browser has the Split View API
   (`chrome.tabs.createSplit` / `chrome.tabs.unsplit`, Chrome 155+).
3. If yes: uses the open TradingView chart tab as the **left pane** (kept as-is, no reload);
   creates the **right pane** with `chrome.tabs.create({ url, windowId, splitWithTabId: baseTab.id })`
   — Chrome pairs the 2 tabs side by side in the same window. The right pane URL comes from
   another open TradingView chart tab (prefers the active/most recent tab), otherwise default
   symbols (XAUUSD, BTCUSDT, EURUSD, US500).
   - If the active tab is not a TradingView chart: find another TradingView chart tab in the
     same window; if none, create a new chart tab and pair it.
   - If the active tab is already in Split View with another TradingView chart: keep as-is
     (report already split).
   - If the active tab is in Split View with a non-chart tab: unsplit the old Split View
     (`chrome.tabs.unsplit`), then pair that chart tab with a new TradingView chart.
   - If the chart tab is pinned / in a tab group and can't be paired: fall back to creating
     2 new TradingView tabs in the same window and pairing them in Split View.
   - Close previously created extension popup windows, if any.
4. Result: 2 charts side by side **in the same Chrome window** (2 child tabs of Split View)
   — no more two detached windows with two title bars. Note: Chrome Split View is still
   **2 tabs** displayed side by side in 1 window, not 1 tab containing 2 charts. For a single
   tab with real charts you need TradingView's native multi-chart layout (paid plan).
5. On browsers without the Split View API (Chrome < 155, older Edge/Brave/Cốc Cốc): fall back
   to 2 real TradingView popup windows side by side (legacy behavior).

### Split 4 — 4 real windows (2×2)

1. The service worker collects URLs of open TradingView chart tabs (prefers the active/most
   recent tab) and fills in default symbols if fewer than 4 URLs.
2. For a new window: `chrome.windows.create({ url, type: 'popup', left, top, width, height })`
   at the real TradingView URL. For windows created by the extension earlier (IDs stored in
   `chrome.storage.session`, key `tvab_split_windows`): `chrome.windows.update` repositions
   them **without reloading** — keeping the chart/indicators you adjusted.
3. Result: 4 real TradingView windows tiled 2×2 across the current screen. Re-splitting with
   the same size only repositions existing windows; switching 4 → 2 (legacy path) keeps the
   first 2 windows and closes the 2 extras; switching 2 → 4 keeps the 2 old windows and opens
   2 more.
4. TradingView windows/tabs you opened yourself are never closed or moved.

`popup.js`/the service worker only use `chrome.windows`, `chrome.tabs` (reading TradingView
tab URLs via the existing `host_permissions`; the Split View API needs no permission) and
`chrome.storage.session` — no extra permissions required. Note: each window/tab is a real
TradingView app, so it uses RAM; crosshair/indicators are not synced between charts.

## How it works

- `content/content.js` (runs at `document_start` on `*.tradingview.com`):
  - `MutationObserver` + periodic scan every 2.5 seconds.
  - Classifies modals:
    - **Hard signals**: `[class*="coupon-"]`, `[class*="countdownWrapper-"]`, links
      containing `coupon_popup` / `coupon_offer=true`.
    - **Text signals**: `up to 70% off`, `% off`, `offer ends in`, `explore offers`,
      `christmas sale`, `free trial`, `upgrade now…` with CTA/plan context.
  - Climbs to the highest modal root (`modal-…`, `dialog-…`, `[role="dialog"]`, `[aria-modal="true"]`)
    then clicks the close button / removes it.
- `content/content.css`: instantly hides modals containing coupon/countdown signals, only
  while `<html>` has the `tvab-active` class (added by the content script when enabled).
- `rules/ads_rules.json`: static `declarativeNetRequest` ruleset (5 rules, including separate
  rules for Facebook Pixel `facebook.com/tr` and `connect.facebook.net/.../fbevents.js` so
  the Facebook login SDK isn't blocked).
- `background/service-worker.js`: syncs the ruleset with settings, counts closed popups,
  updates per-tab badges, resets on tab reload; handles `TVAB_SPLIT_CHARTS`: Split 2 in the
  same window via Chrome Split View API (`chrome.tabs.create` with `splitWithTabId`,
  `chrome.tabs.unsplit`), Split 4 windows (or fallback) via `chrome.windows.create` /
  `chrome.windows.update`.
- `popup/*`: control UI (2 tabs Shield / Chart split, animated hero canvas torus, count-up
  stats, saved layouts, toast status). Design direction & tokens: see `DESIGN_SYSTEM.md`.
  The display font Big Shoulders Display (OFL) lives in `popup/fonts/`.

## File structure

```
charttidy/
├── manifest.json
├── background/service-worker.js
├── content/
│   ├── content.js
│   └── content.css
├── popup/
│   ├── popup.html
│   ├── popup.css
│   ├── popup.js
│   └── fonts/
│       ├── big-shoulders-display-latin.woff2
│       └── OFL.txt
├── rules/ads_rules.json
├── icons/icon{16,32,48,128}.png + icon.svg
├── tests/content-test.html
├── docs/
│   ├── privacy.html           ← static privacy page for GitHub Pages
│   └── screenshots/           ← README images + cws/ (1280×800 store screenshots)
├── PRIVACY.md                 ← English (Chrome Web Store privacy policy URL)
├── PRIVACY.vi.md              ← Vietnamese version
├── CWS_SUBMISSION.md          ← copy-paste answers for Chrome Web Store Dashboard
├── LICENSE                    ← MIT
├── CHANGELOG.md               ← release history
├── .gitignore
├── DESIGN_SYSTEM.md
├── README.md                  ← English (default)
├── README.vi.md / README.zh-CN.md / README.hi.md / README.es.md / README.fr.md
├── README.ar.md / README.pt.md / README.ru.md / README.bn.md   ← translations
└── ...
```

## Customization / maintenance

TradingView uses CSS Modules: classes look like `<localName>-<hash>` (e.g.
`modal-RnsOUUv3`, `coupon-x57BnTDn`). **The hash changes between builds but localName stays
the same**, so the extension relies on prefixes and structure/content rather than full class
names.

If TradingView changes its structure or adds a new popup type, edit `content/content.js`:

- Add hard-signal selectors to `HARD_SIGNAL_SELECTOR`.
- Add modal selectors to `CANDIDATE_SELECTOR`.
- Add promo text regexes to `PROMO_TEXT_PATTERNS` / `UPGRADE_PATTERNS`.
- Add ad/tracker domains to `rules/ads_rules.json` (remember `initiatorDomains: ["tradingview.com"]`).

To change the default symbols/timeframes when not enough TradingView tabs are open, edit
`SPLIT_DEFAULT_CELLS` in `background/service-worker.js`. Split 2 in the same window lives in
`splitChartsInWindow` (Split View API); Split 4 / popup-window fallback lives in
`SPLIT_ALLOWED_COUNTS` / `splitCharts`.

After editing, click **Reload** on the extension in `chrome://extensions` and reload the
TradingView tab.

## Testing

Open `tests/content-test.html` in Chrome (wait ~13 seconds) to run the DOM test suite with
sample coupon popup markup, a sample payment banner, the "Ad blocker detected" promo dialog,
sample watchlist markup and mocked `chrome.*` APIs. The result shows `ALL PASS` /
`SOME FAILED` (22 checks):

- coupon popup closed, backdrop cleaned, scroll restored, stats message sent;
- non-promo modal (delete confirmation) kept;
- modal with an input/payment form kept;
- modal kept when the user deliberately clicked Upgrade;
- floating promo banner hidden;
- "Payment didn't go through… subscription was suspended" banner hidden with its wrapper;
- "Ad blocker detected" promo dialog closed, even right after clicking Upgrade;
- turning the extension off via storage → new popup not closed, `tvab-active` class removed,
  payment banner restored;
- outside `/chart` pages → the watcher does not touch the watchlist;
- on `/chart` pages → the watchlist is closed using the right Watchlist button (not another
  `data-name="base"` button such as Alerts); if the user reopens it, the extension does not
  close it again;
- turning off only "Promo popups" → scan reports `popups-off` (not `disabled`), the
  `tvab-active` class is removed and the 2.5-second scan loop stops.

Or run headless:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --virtual-time-budget=16000 --dump-dom \
  "file://$PWD/tests/content-test.html" | grep -o '<title>[^<]*</title>'
```

## Limitations

- Only runs on `tradingview.com` (and subdomains); does not block ads on other websites.
- Does not interfere when you deliberately open pricing/payment/upgrade pages.
- Native ads (inside chart/ideas content, not loaded from an ad domain) may not be detected
  if they have no coupon/sale/upgrade markers.
- If you manually re-inject the content script or install a new version while a TradingView
  tab is open, reload the page or click **Scan & close popups now**.
- TradingView's **native** multi-chart layout (multiple charts in the same app) is a paid
  feature by plan (Basic 1 chart/tab, Essential 2, Plus 4, Premium 8, Ultimate 16). The
  extension **does not unlock** paid features; its split-screen feature opens **real
  TradingView windows/tabs** and tiles them on screen.
- **Split 2 (Split View)** uses the Chrome Split View API and requires **Chrome 155+** to
  sit in one window; older Chrome / other browsers fall back to 2 popup windows. Chrome
  Split View is still **2 tabs** side by side in 1 window — a single tab with 2 real charts
  requires TradingView's native multi-chart layout (paid plan).
- Each chart is a real TradingView app, so it uses RAM; the OS window manager may adjust
  window position/size; crosshair/indicators are not synced between charts.
- Switching 4 → 2 (legacy path) closes the extra **extension-created** windows. Clicking
  **Split 2** (Split View) also closes previously created **extension-created** popup
  windows.
- New windows/tabs take the URL from an open TradingView chart tab if available; otherwise
  they use default symbols (XAUUSD, BTCUSDT, EURUSD, US500) — change symbol/timeframe freely
  in each TradingView chart as usual.

## Permissions

| Permission | Purpose |
|---|---|
| `storage` | Saves settings, stats, per-tab counts, split-window list (`storage.session`). |
| `declarativeNetRequest` | Static ruleset blocking ad/tracker domains. |
| `scripting` | Injects the content script when clicking "Scan now" on an already-open TradingView tab. |
| `host_permissions` `*.tradingview.com` | Runs/injects the content script only on TradingView. |

Splitting **requires no extra permission**: `chrome.windows.create` / `chrome.windows.update`
and the Chrome Split View API (`chrome.tabs.create` with `splitWithTabId`, `chrome.tabs.unsplit`)
need no permission; reading open TradingView tab URLs uses the existing `host_permissions`
`*.tradingview.com`.

## Privacy / Chrome Web Store publishing

- `PRIVACY.md` (English) — privacy policy: declares **no data collection**, lists local-only
  data, permissions and why each is needed. Use it as the Privacy Policy URL for Chrome Web
  Store submission.
- `PRIVACY.vi.md` — Vietnamese version.
- `docs/privacy.html` — static HTML page with the same content for GitHub Pages
  (`Settings → Pages → /docs` → `https://superv-tech.github.io/charttidy/privacy.html`).
- `CWS_SUBMISSION.md` — copy-paste answers for **Privacy practices** + **Permission
  justifications** (`storage`, `scripting`, `declarativeNetRequest`, host permission
  `https://*.tradingview.com/*`), plus store listing copy and the upload zip file list.

**Public URLs (repo `superv-tech/charttidy`):**

- Repository: `https://github.com/superv-tech/charttidy`
- Chrome Web Store:
  `https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo`
- Privacy policy URL (after enabling GitHub Pages → `/docs`):
  `https://superv-tech.github.io/charttidy/privacy.html`
- Contact in privacy policy: GitHub Issues —
  `https://github.com/superv-tech/charttidy/issues`

## License

Source code is released under the **MIT License** — see `LICENSE`
(Copyright © 2026 RedEyesLabs). The **Big Shoulders Display** font is bundled under the
SIL Open Font License 1.1 (`popup/fonts/OFL.txt`).
