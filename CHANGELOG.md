# Changelog

All notable changes to **ChartTidy** (formerly TradingView AdBlocker) are documented here.
Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project uses [Semantic Versioning](https://semver.org/).

## [1.5.0] — 2026-12-27

### Changed

- Renamed the extension from **TradingView AdBlocker** to **ChartTidy**:
  - `manifest.json`: `name`, `short_name`, `default_title` → `ChartTidy`; new description
    covering promo blocking, chart layouts and watchlist cleanup; version `1.5.0`.
  - Popup: title `ChartTidy`, wordmark `CHART / TIDY`, hero eyebrow
    `TRADINGVIEW // WORKSPACE`, updated `aria-label`.
  - Updated README, `DESIGN_SYSTEM.md`, test page title and file header comments.

### Added

- Privacy & store submission docs:
  - `PRIVACY.md` (English, Chrome Web Store privacy policy),
    `PRIVACY.vi.md` (Vietnamese), `docs/privacy.html` (static page for GitHub Pages).
  - `CWS_SUBMISSION.md` — copy-paste dashboard answers: privacy practices (no data
    collection), permission justifications (`storage`, `scripting`,
    `declarativeNetRequest`, host permissions), store listing copy and upload file list.
- `LICENSE` (MIT), `.gitignore`, and this `CHANGELOG.md`.
- Multi-language README: English is now the default (`README.md`), with translations for
  Vietnamese, Simplified Chinese, Hindi, Spanish, French, Arabic, Portuguese, Russian and
  Bengali — 10 languages total, each with a language switcher.
- README screenshots under `docs/screenshots/`: popup captures
  (`popup-chart-split.png`, `popup-shield.png`) embedded in all 10 language READMEs,
  plus Chrome Web Store screenshots (1280×800, 24-bit PNG, no alpha) under
  `docs/screenshots/cws/`: redesigned Split View (`01-split-view-1280x800.png`, also
  used in READMEs), Chart split popup and Shield popup; plus Small promo tile
  (`small-promo-tile-440x280.png`, 440×280) and Marquee promo tile
  (`marquee-promo-tile-1400x560.png`, 1400×560), both 24-bit PNG, no alpha.
- Automated tests for the Watchlist feature and popup-off scan state (16 → 22 checks).

### Fixed

- **Watchlist toggle detection**: `findWatchlistToggleButton()` now prefers a button whose
  `aria-label` / `title` / text contains "watchlist" instead of always taking the first
  `button[data-name="base"]` (which could be Alerts / News / Calendar on TradingView).
- **Watchlist scope**: the watcher now runs only on chart pages (`/chart`, `/chart/...`)
  instead of every `*.tradingview.com` page.
- **Popup-off scan state**: turning off only "Promo popups" (master switch still on) no
  longer leaves the 2.5-second scan interval/observer running; the "Scan & close popups"
  action now reports `popups-off` and the popup shows "Promo popups are turned off."
  instead of "Blocking is turned off."

### Tests

- `tests/content-test.html`: 22 checks, all passing headless (`ChartTidy TEST: ALL PASS`).

## [1.4.1] — 2026-12-27

### Added

- **Watchlist on load** (`closeWatchlist` setting, default on): collapses the Watchlist
  sidebar once when a chart page loads; respects a manual re-open until the next page load.
- Redesigned popup UI: two tabs (**Chart split** / **Shield**), canvas wireframe torus
  hero, local **Big Shoulders Display** font (SIL OFL, `popup/fonts/` + `OFL.txt`),
  accessible tabs (ARIA roles, arrow/Home/End keyboard navigation), count-up stats,
  toast status, reduced-motion support.
- Saved layouts: rename inline, delete, one-click reopen.
- `DESIGN_SYSTEM.md` documenting tokens, components, motion and accessibility rules.

### Changed

- README expanded with chart split modes, saved layouts, watchlist on load and new
  file structure.

## [1.3.0] — 2026-12-25

### Added

- Manifest V3 extension for Chrome / Edge / Brave / Cốc Cốc on `tradingview.com`.
- Auto-close promo/coupon/sale/countdown/upgrade popups; hide floating promo banners.
- Hide payment-failure / subscription-suspended banners; close the "Ad blocker detected"
  dialog.
- Static `declarativeNetRequest` ruleset blocking ad/tracker domains initiated from
  tradingview.com (including separate Facebook Pixel rules).
- Respect user intent: don't close upgrade modals right after Pricing/Upgrade clicks;
  never touch login/checkout forms.
- Per-tab and total closed counters, toolbar badge, "Scan & close popups" (with manual
  content-script injection for pre-existing tabs), individual toggles.
- Chart layouts: Split 2 via Chrome 155+ Split View API (`splitWithTabId` / `unsplit`,
  fallback to two popup windows), Split 4 (2×2 windows), Single chart view, saved layouts.
- `tests/content-test.html` DOM test suite.
