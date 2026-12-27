# Changelog

All notable changes to **ChartTidy** (formerly TradingView AdBlocker) are documented here.
Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project uses [Semantic Versioning](https://semver.org/).

## [1.8.3] — 2026-12-27

### Added

- **Drag-reorder saved layouts**: press and drag a saved layout row up/down in the
  Saved layouts list to change its position.
  - Live row reordering with drag styling; order is persisted to
    `tvab_saved_layouts` in `chrome.storage.local`.
  - Click-to-open still works when you don't drag; drag release suppresses the click.
  - Auto-scrolls the saved list when dragging near its top/bottom edge.
  - Rename/delete buttons and rename input don't start a drag.

## [1.8.2] — 2026-12-27

### Fixed

- **Save current** no longer fails with “Open a 1-, 2- or 4-chart layout first.”
  when the active chart is a single TradingView tab but other TradingView tabs are
  open in the background:
  - Captures the Split View pair only when the active chart is actually in Split View.
  - Captures tracked Split 4 popup windows or a saved-layout 2/4-window group when
    the current window belongs to one.
  - Otherwise captures **only the active TradingView chart** as a 1-chart layout
    (no longer grabbing all TradingView tabs in the window).

## [1.8.1] — 2026-12-27

### Added

- **Save current** now supports **1-chart layouts** (in addition to 2 and 4 charts):
  - Captures the single open TradingView chart (symbol, timeframe and latest view
    state) into a saved layout with 1 cell.
  - Clicking that saved layout opens the chart (using the latest timeframe/view state);
    if it is already open, focuses its tab instead of opening another one.
  - Saved layout list shows `1 chart · …`; popup empty text/error updated accordingly.

## [1.8.0] — 2026-12-27

### Removed

- Removed the **Split 2 two-window / 70-30 ratio feature** completely:
  - Removed the floating Split 2 toolbar (`70/30`, `30/70` buttons) from the chart page.
  - Removed `split2Windows` setting, `TVAB_SET_SPLIT2_MODE`, ratio conversion logic,
    Split 2 window-bound persistence (`tvab_split2_window_state::*`) and related code.
  - **Split 2** and 2-chart saved layouts are back to pure **Chrome Split View** (1 window,
    2 panes, Chrome 155+; older browsers fallback to 2 popup windows).
  - Kept: chart view state memory (timeframe/zoom/pan), saved layout window bounds for
    4-window layouts, swap-position button, and the draggable swap button.

## [1.7.8] — 2026-12-27

### Fixed

- Clicking `70/30` / `30/70` from a Chrome Split View 2-chart window no longer opens
  duplicate chart tabs/windows:
  - Waits for `tabs.unsplit()` to settle, then moves the **same two existing chart
    tabs** into the 2 popup windows (first tries a plain `windows.create({tabId})`
    without bounds, then applies the target bounds; if moving still fails it skips
    instead of creating a duplicate URL window).
  - If the 2 charts are already in 2 separate windows (Split 2 windows mode / saved
    layout), the ratio buttons resize those existing windows in place without creating
    any new tab/window.
  - Note: Chrome does not expose the Split View divider ratio to extensions, so a
    2-pane Split View cannot be resized in place; applying a 70/30 ratio converts the
    same 2 chart tabs into 2 separate windows positioned 70/30.

## [1.7.7] — 2026-12-27

### Changed

- The whole fused chart toolbar block (swap button + `70/30` + `30/70`) is now
  **draggable from anywhere on the toolbar**, not only from the swap button.
  - Press and hold any button then drag vertically to move the block (same clamp/save
    position behavior as before).
  - A normal click (no drag beyond 4px) on `70/30` or `30/70` still triggers the resize;
    drag release suppresses the click so it doesn't accidentally resize.
  - Toolbar shows a grab cursor on the whole block.

## [1.7.6] — 2026-12-27

### Changed

- Chart swap button + `70/30` + `30/70` are now fused into **one contiguous vertical
  toolbar block** attached to the chart edge (shared 1px borders, no gap):
  - All 3 buttons are **equal 40×40 px squares** (`70/30` / `30/70` same width/height as
    the swap icon button).
  - Toolbar sits directly above or below the swap button depending on available space,
    staying in the same edge column.

## [1.7.5] — 2026-12-27

### Changed

- Split 2 ratio buttons (`70/30`, `30/70`) are now **stacked vertically and aligned
  flush to the same chart edge as the swap button** (same right edge, directly above or
  below the swap button depending on available space) instead of sitting in a horizontal
  row beside it. They follow the swap button when it is dragged vertically.

## [1.7.4] — 2026-12-27

### Changed

- Split 2 ratio buttons `70/30` and `30/70` moved to a horizontal row next to the swap
  button. (Superseded by 1.7.5 vertical edge-aligned layout.)

## [1.7.3] — 2026-12-27

### Changed

- Floating horizontal row on the same line as the swap button:
  `70/30` and `30/70` are the only buttons (the `1W` / `2W` mode buttons were removed).

## [1.7.2] — 2026-12-27

### Changed

- Removed the Split 2 settings row (`1 win` / `2 win` / `70/30` / `30/70`) from the
  extension popup; it now lives on the chart page as a compact floating **toolbar next
  to the swap button** (`#tvab-chart-toolbar`, shown with the swap overlay in a layout).
  - `1W` / `2W`: one-window Split View vs 2 separate windows.
  - `70/30` / `30/70`: retile the current chart pair in place to left 70% · right 30% or
    left 30% · right 70% (or open 2 windows with that ratio), reusing existing tabs.
  - Toolbar follows the swap button's anchor and vertical drag position.
- Popup Split 2 tile still shows `1 window` / `2 windows` per the saved setting.

## [1.7.1] — 2026-12-27

### Fixed

- Restored **Split 2** default to **Chrome Split View** (1 window with 2 panes). The
  separate-window mode is now opt-in via `2 win` or the `70/30` / `30/70` ratio buttons
  (setting `split2Windows` defaults to `false` again).
- **Windows-mode Split 2 no longer creates duplicate chart tabs**: it reuses the active
  TradingView chart tab (or the 2 tabs of an open Split View pair — unsplits them) and
  moves them into the 2 popup windows instead of opening 2 brand-new windows and leaving
  the original chart open.
- `70/30` / `30/70` buttons still force 2-window mode, resize the open pair in place, and
  persist the exact bounds (`70/30` or `30/70`) for reopening.
- Popup footer shows `v1.7.1`.

## [1.7.0] — 2026-12-27

### Added

- **Split 2 as 2 separate Chrome windows** (opt-in via `2 win` / `70/30` / `30/70`,
  `split2Windows` setting defaults to `false` so Split 2 stays Chrome Split View):
  - In 2-window mode, `Split 2` and saved 2-chart layouts open two real Chromium popup
    windows side by side so exact window size/position persists (e.g. left 70% · right
    30%, or the reverse). Reuses existing chart tab(s) instead of duplicating them.
  - Default first-open ratio is **left 70% · right 30%**; drag either window any time
    and `windows.onBoundsChanged` persists the new bounds per saved layout cell and
    for the Split 2 shortcut (`tvab_split2_window_state::0/1`).
  - New compact row in the **Chart split** panel: `1 win` / `2 win` mode switch plus
    **`70/30`** and **`30/70`** ratio buttons.
    - Clicking `70/30` or `30/70` retiles the currently open 2-window layout/pair
      in place (content is not reloaded), or opens 2 windows with that ratio if none
      is open.
    - Switch back to `1 win` to use Chrome Split View as before.
  - Swap-position button (`Swap`) updates saved window bounds so the next reopen keeps
    the right slot geometry; Solo closes the other window of a 2-window saved layout.
  - **Drag the swap button up/down to move it**: press & hold the junction swap button
    and drag vertically (clamped to the viewport) to reposition it; the position is
    saved per anchor (`tvab_swap_positions`) and restored on reload, a normal click
    still swaps, and Arrow Up/Down moves it 16px when focused. Cursor `grab` /
    `grabbing` plus a `tvab-swap-dragging` global no-select state while dragging.
  - `tests/content-test.html`: 4 drag checks added to t13 (position style applied,
    drag state cleaned up, no swap on release click, saved to storage) — 30 total.
- Popup footer shows `v1.7.0` after reloading the extension.

## [1.6.2] — 2026-12-27

### Fixed

- **Pane/window resize (dragging the Split View divider or resizing a chart window)**
  now triggers an immediate right-after-resize state snapshot (`window.resize` →
  debounced nudge), so closing the layout right after resizing saves the new chart
  width / visible range / timeframe instead of the pre-resize state.
- Saved chart `state` is synced back into the saved layout cell, so reopening a layout
  after fully closing it always has the latest timeframe/zoom/pan snapshot.
- Added sticky restore guard retry (up to 7s after restore) against TradingView's
  delayed layout sync resetting the chart view.

## [1.6.1] — 2026-12-27

### Fixed

- **Saved layout state resetting after closing the layout completely**:
  - State candidates (`layout state`, per-symbol state, saved snapshot) now carry
    `updatedAt` (set by both the service worker and content script) and the newest one
    wins, so stale saved snapshots no longer override the latest timeframe/zoom/pan.
  - Content script now persists chart state **directly** to `chrome.storage.local`
    (per-symbol + per-layout keys) in addition to messaging the service worker, and
    flushes the in-page snapshot on `visibilitychange` / `pagehide` / `beforeunload`
    as well as right after pointer/key/wheel interaction — closing a layout/window
    immediately after editing keeps the latest timeframe and view.
  - On reopening a saved layout, chart URLs use the latest known timeframe so the chart
    starts in the right timeframe, and patch state is written back into the saved
    layout cell snapshot as well.
  - Sticky restore guard: for a few seconds after restoring, if TradingView's own
    delayed layout sync resets timeframe/zoom/view without user input, the extension
    re-applies the restored state instead of letting the reset overwrite storage.
  - Chart state now stores `chartWidth`; when a pane/window opens at a different width,
    `barSpacing` is scaled so the same visible time range/zoom is preserved.
- **Saved layout window bounds**:
  - 2/4-window layouts track each window's position/size via
    `windows.onBoundsChanged`, save current bounds into the layout when using
    **Save current**, and restore those bounds (clamped to the current screen) when
    reopening the layout; deleting a layout clears its stored bounds.
- Popup footer version now shows `v1.6.2` after reloading the extension.

## [1.6.0] — 2026-12-27

### Added

- **Swap-position button at the chart junction**:
  - **Split 2 / Split View** (and 2-window fallback): a square hairline button with a
    swap icon sits at the middle of the divider (right edge of the left pane). Clicking
    it swaps the two charts left ↔ right — in Split View via `tabs.unsplit()` →
    `tabs.move()` → `tabs.createSplit()`, keeping both chart tabs loaded (no reload);
    in 2-window fallback by swapping the windows' bounds.
  - **Split 4 / 2×2 grid**: the button sits at the bottom-right corner of the top-left
    window (the center intersection of the 4 charts). Clicking it reverses the slots
    (top-left ↔ bottom-right, top-right ↔ bottom-left) by swapping window bounds and
    reordering the tracked window ids so captured/reused layouts stay in visual order.
  - Saved-layout windows and popup-window groups are recognized too; the button shows
    only for the pane/window that owns the junction and tracks layout changes
    (`splitViewId`, tab move/detach/attach/remove, window removed).
  - New messages: `TVAB_GET_LAYOUT_CONTEXT`, `TVAB_LAYOUT_CONTEXT`,
    `TVAB_SWAP_CHART_POSITIONS`; new overlay button `#tvab-swap-btn` (square, cyan
    `#84e0f7` on `#1d1d1f`, focus-visible ring, reduced-motion support).
- `tests/content-test.html`: 4 new checks (t13) for the junction swap button
  (anchor edge/corner, click sends swap message, hides when not in a layout) — 26 total.
- **Remember chart view** (`rememberView` setting, on by default, toggle in Shield tab):
  - Captures each TradingView chart's view state through the page's chart API
    (`window.TradingViewApi`): timeframe/interval, visible time range, bar spacing (zoom),
    chart width, scroll/pan offset, chart type, and price-to-bar ratio/lock.
  - Auto-saves the latest state per symbol and per saved-layout cell (local storage only)
    after any timeframe/zoom/pan change; flushes immediately on pointer-up/wheel/key-up and
    on tab close/pagehide so closing a layout right after editing doesn't lose the change.
  - Restores the last state on chart load/reload and when a saved layout is opened
    (loads enough history first, then re-applies interval, zoom, scroll, chart type and
    scale; scales bar spacing by chart width so the same visible time range is kept even
    when a Split View pane/window opens at a different width). Restores cleanly after a
    browser restart.
  - State candidates (layout state, per-symbol state, saved snapshot) carry `updatedAt`
    and the freshest one wins, avoiding stale snapshots overriding newer timeframe/zoom.
- Saved layouts now also store the captured chart view state per cell; **Save current**
  captures it via the live chart API (with DOM fallback), and deleting a layout also
  removes its stored view state.
- Saved layouts in 2/4-window mode track each popup window's position/size
  (`windows.onBoundsChanged`) and reopen at the last window bounds; deleting a layout
  clears its saved bounds too.
- Content → background MAIN-world bridge (`TVAB_CHART_INIT`,
  `TVAB_GET_CHART_RESTORE`, `TVAB_CHART_STATE_UPDATE`) stays local; no new permissions.
- Opening a saved layout uses the latest known interval in the chart URL so reopened
  charts start in the right timeframe without flashing the old saved interval.

### Changed

- Version bumped to `1.6.0`/`1.6.1` (`manifest.json`, popup footer fallback).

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
