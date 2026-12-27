# Chrome Web Store submission pack — ChartTidy v1.5.0

Copy-paste answers for the Chrome Web Store Developer Dashboard.

**Repo & URLs (pre-filled for this repository):**

- Repository: `https://github.com/superv-tech/charttidy`
- Privacy policy URL: `https://superv-tech.github.io/charttidy/privacy.html`
  (enable GitHub Pages from `main` / `/docs` first — see section 4)
- Contact: GitHub Issues — `https://github.com/superv-tech/charttidy/issues`

---

## 1. Privacy practices (Dashboard → Privacy practices)

**Does this item collect or use user data?**

- Select **"This item does not collect or use any user data"** (leave every user-data category unchecked).
- Do **not** check any of: Personally identifiable information, Health information, Financial and
  payment information, Authentication information, Personal communications, Location, Web history,
  User activity, Website content.

**Certifications** (tick all):

- "I do not sell or transfer user data to third parties, outside of the approved use cases."
- "I do not use or transfer user data for purposes that are unrelated to my item's single purpose."
- "I do not use or transfer user data to determine creditworthiness or for lending purposes."

**Are you using remote code?** → **No.** All logic, styles, fonts and rules are bundled in the
extension package (no `eval`, no remote scripts, no remote configuration/rulesets).

**Privacy policy URL** → `https://superv-tech.github.io/charttidy/privacy.html` (see section 4).

**Data usage summary (if the form asks for a free-text explanation):**

> ChartTidy does not collect, transmit, sell, or share any user data. Settings, saved chart layouts
> and popup-closed counters are stored locally on the user's device via `chrome.storage.local`;
> per-tab counters and temporary popup-window IDs use `chrome.storage.session`. No data leaves the
> browser, no analytics/telemetry is present, and the extension has no backend server.

---

## 2. Permission justifications (Dashboard → Permissions)

**`storage`**

> Saves the user's blocking preferences (on/off, promo popups, network blocking, Watchlist on load),
> their locally saved 2/4-chart layouts (symbol, interval, optional name) and counters of closed
> popups/banners using `chrome.storage.local`. Per-tab counters and IDs of extension-created chart
> windows use `chrome.storage.session` and are cleared when the browser session ends. No data is
> transmitted off the device.

**`scripting`**

> Injects the bundled content script (`content/content.js`) and stylesheet (`content/content.css`)
> into the active TradingView tab only when the user clicks "Scan & close popups", so tabs opened
> before installation can be scanned without reloading. It also runs the bundled
> `readChartStateFromPage` function to read the symbol and timeframe displayed in the TradingView
> chart DOM when the user clicks "Save current", in order to save the current layout locally.

**`declarativeNetRequest`**

> Enables a bundled static ruleset (`rules/ads_rules.json`, 5 rules) that blocks network requests to
> known advertising and tracking domains (DoubleClick, Google Analytics, Google Tag Manager, Facebook
> Pixel, Hotjar, Criteo, Taboola, Outbrain, etc.) only when the request is initiated by
> tradingview.com. The user can disable it with the "Ad & tracker requests" toggle. No remote
> rulesets are fetched and no request data is collected or logged.

**Host permissions — `https://*.tradingview.com/*`, `https://tradingview.com/*`**

> ChartTidy only works on TradingView web pages. The content script runs on these hosts to detect
> and close promo popups/banners and, on `/chart` pages, collapse the Watchlist sidebar when enabled.
> The service worker reads URLs of open TradingView tabs (via this host permission) to offer the
> 2-chart / 4-chart layout actions. No other websites are accessed, and nothing from other sites is
> read or transmitted.

**Single purpose description (Dashboard → Store listing / Single purpose)**

> ChartTidy provides a cleaner TradingView web workspace: it blocks promo popups, ads and trackers,
> collapses the Watchlist sidebar on load, and helps arrange and save multi-chart TradingView layouts.

> ⚠️ Note: the extension currently combines ad blocking, watchlist auto-collapse and multi-chart
> layout tools. Chrome Web Store's Single Purpose Policy may question this; see the pre-submission
> notes in README / conversation. If the reviewer objects, split the extension or remove features
> from the store build.

---

## 3. Store listing copy

**Name:** ChartTidy

**Summary (≤ 132 characters):**

> Keeps TradingView tidy: blocks promo popups, ads and trackers, and adds chart layouts and watchlist cleanup.

**Category suggestion:** Productivity (or Functionality & UI)

**Language:** English

**Detailed description:**

> ChartTidy is a lightweight, local-only extension that keeps your TradingView web workspace clean and focused.
>
> WHAT YOU GET
> • Promo popups — automatically closes coupon, sale, countdown and upgrade popups using the app's own close button, with clean fallback handling for backdrop and scroll state.
> • Banner cleanup — hides floating promo banners that interrupt your chart.
> • Ad & tracker blocking — blocks requests to known advertising and analytics domains initiated by tradingview.com (DoubleClick, Google Analytics, Google Tag Manager, Facebook Pixel, Hotjar, Criteo, Taboola, Outbrain and more).
> • Watchlist on load — collapses the right-hand Watchlist sidebar once when a chart loads; reopen it any time and ChartTidy won't close it again.
> • Chart layouts — switch between a single chart, two charts side by side (Chrome 155+ Split View in the same window; older browsers fall back to two popup windows) and a 2×2 grid of four real TradingView charts.
> • Saved layouts — save the symbol and timeframe of your current 2- or 4-chart setup, rename it, and reopen it in one click.
> • Stats and scans — see how many popups were closed on this tab and all time, or rescan the current TradingView tab on demand.
>
> PRIVACY
> ChartTidy runs entirely in your browser. It does not collect, transmit, sell or share any data. There are no accounts, no analytics, no remote scripts and no external requests. Settings, saved layouts and counters are stored locally with Chrome's storage API and are deleted when you uninstall the extension.
>
> NOTES
> • Requires Chrome 105+; side-by-side Split View in one window requires Chrome 155+.
> • Works only on tradingview.com and its subdomains.
> • ChartTidy does not unlock any paid TradingView features; multi-chart layouts open real TradingView tabs/windows.
> • ChartTidy is an independent project and is not affiliated with, endorsed by, or sponsored by TradingView, Inc. TradingView is a trademark of TradingView, Inc.

**Store screenshots (ready to upload — 1280×800, 24-bit PNG, no alpha, 3 of max 5):**

- `docs/screenshots/cws/01-split-view-1280x800.png` — real Split 2 (Split View) capture.
- `docs/screenshots/cws/02-chart-split-1280x800.png` — popup: Chart split tab, saved layouts.
- `docs/screenshots/cws/03-shield-1280x800.png` — popup: Shield tab, blocking toggles, stats.

All three are 1280×800 RGB PNG (no alpha), accepted by Chrome Web Store. Keep `docs/` out of
the extension upload zip (see section 5).

**Small promo tile (ready to upload — 440×280 Canvas, 24-bit PNG, no alpha):**

- `docs/screenshots/cws/small-promo-tile-440x280.png` — ChartTidy "BLOCK THE NOISE." tile
  with popup preview.

**Marquee promo tile (optional — 1400×560 Canvas, 24-bit PNG, no alpha):**

- `docs/screenshots/cws/marquee-promo-tile-1400x560.png` — wide ChartTidy banner:
  "BLOCK THE NOISE." + Chart split and Shield popup previews.

---

## 4. Privacy policy URL

Choose one (the policy files are in this folder):

- **Option A — GitHub Pages (recommended, clean URL):**
  1. Make the `superv-tech/charttidy` repository public on GitHub.
  2. Repository **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/docs`**.
  3. Use the resulting URL: `https://superv-tech.github.io/charttidy/privacy.html` →
     paste it into the Privacy policy URL field.
- **Option B — GitHub file link:**
  `https://github.com/superv-tech/charttidy/blob/main/PRIVACY.md`
- **Option C — any other static host** serving `PRIVACY.md` / `docs/privacy.html`.

`PRIVACY.vi.md` is the Vietnamese translation for the repo; the English version is the one to use
for the Chrome Web Store listing.

---

## 5. Package to upload

Build a clean zip containing only:

```
manifest.json
background/service-worker.js
content/content.js
content/content.css
popup/popup.html
popup/popup.css
popup/popup.js
popup/fonts/big-shoulders-display-latin.woff2
popup/fonts/OFL.txt
rules/ads_rules.json
icons/icon16.png
icons/icon32.png
icons/icon48.png
icons/icon128.png
```

Exclude from the zip: `_metadata/` (generated by Chrome when loading unpacked), `tests/`,
`docs/`, `README.md`, `PRIVACY*.md`, `CWS_SUBMISSION.md`, `DESIGN_SYSTEM.md`,
`CHANGELOG.md`, `LICENSE`, `.gitignore`.
