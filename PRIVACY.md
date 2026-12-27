# ChartTidy Privacy Policy

**Last updated:** December 27, 2026  
**Applies to:** ChartTidy browser extension (version 1.5.0), Chrome / Edge / Brave / other Chromium browsers

ChartTidy ("the extension", "we", "us") is a local browser extension that keeps the
TradingView web workspace clean and organized: it blocks promo popups, ads and trackers,
collapses the Watchlist sidebar on chart pages, and helps arrange and save multi-chart
layouts. This policy explains what data the extension handles.

## Short version

- **ChartTidy does not collect, transmit, sell, or share any personal data.**
- **No analytics, telemetry, accounts, ads, or remote servers.** Everything runs locally in
  your browser.
- Data you create (settings, saved layouts, counters) is stored locally on your device via
  Chrome's `storage` API and is removed when you uninstall the extension (or clear the
  extension's storage).

## Data we do not collect

We do not collect, use, store remotely, or transmit:

- personally identifiable information (name, email, address, phone);
- authentication or account information;
- browsing history, web history, or the URLs you visit as a history record;
- financial, payment, or health information;
- personal communications, location, or keystroke/mouse activity;
- website content or page text.

ChartTidy has no backend server and makes no network requests of its own. It contains no
analytics SDKs, no tracking pixels, no remote scripts, and no remote fonts (the bundled
font is stored inside the extension).

## Local processing on TradingView pages

To do its job, the content script runs only on `*.tradingview.com` pages and reads the
page's DOM locally in your browser:

- to detect and close promo popups/banners and to collapse the Watchlist sidebar;
- on `/chart` pages, to read the chart's displayed symbol and timeframe when you click
  **Save current**, so the layout can be saved locally.

The service worker reads URLs of your open TradingView tabs (using the existing
`*.tradingview.com` host permission) only to offer the 2-chart / 4-chart layout actions.
This information is processed in memory or stored locally as described below; it is never
sent to us or any third party.

## Data stored locally on your device

The extension uses Chrome's built-in storage (never synced to a server, never sent to us):

| What | Storage area | Purpose |
|---|---|---|
| Settings: master on/off, promo popup blocking, network blocking, Watchlist on load | `chrome.storage.local` | Remember your toggles |
| Saved chart layouts: symbol, interval, and optional layout name | `chrome.storage.local` | Let you reopen a 2- or 4-chart layout |
| Statistics: total number of closed popups/banners and last-closed timestamp | `chrome.storage.local` | Show the "Closed all time" counter and badge |
| Per-tab closed counter | `chrome.storage.session` | Show the "Closed on this tab" counter; the entry is removed when the tab closes and session storage is cleared when the browser session ends |
| IDs of chart popup windows created by the extension | `chrome.storage.session` | Reuse/reposition those windows; cleared when the browser session ends |

You can delete this local data at any time by removing the extension in
`chrome://extensions` or clearing the extension's storage in browser settings.

## Permissions and why they are needed

- `storage` — saves your settings, local counters, and saved chart layouts (local/session
  storage only; nothing leaves the device).
- `scripting` — injects the bundled content script and stylesheet into the active
  TradingView tab only when you click **Scan & close popups** (for tabs opened before
  installation), and reads the live chart symbol/interval from the TradingView chart DOM
  when you click **Save current** to capture your current layout.
- `declarativeNetRequest` — enables a bundled static ruleset (`rules/ads_rules.json`) that
  blocks requests to known ad/tracking domains (DoubleClick, Google Analytics, Google Tag
  Manager, Facebook Pixel, Hotjar, Criteo, Taboola, Outbrain, etc.) when initiated by
  tradingview.com. You can disable it with the "Ad & tracker requests" toggle.
- Host permission `https://*.tradingview.com/*` and `https://tradingview.com/*` — the
  extension only runs its content script on those sites (to close promo popups/banners
  and, on `/chart` pages, collapse the Watchlist sidebar) and reads TradingView tab URLs
  to build 2/4-chart layouts. No other websites are accessed.

TradingView is a third-party website. When you use TradingView, TradingView's own privacy
policy applies to your use of their site. ChartTidy is an independent project and is not
affiliated with, endorsed by, or sponsored by TradingView, Inc. TradingView is a trademark
of TradingView, Inc.

## Data sharing and transfer

We do not sell, rent, trade, or transfer any user data to third parties. We do not use
data for personalized advertising, creditworthiness, or lending purposes. No data is
transferred outside the browser.

## Children's privacy

ChartTidy is not directed to children under 13 and does not knowingly collect data from
anyone.

## Changes to this policy

If this policy changes, the "Last updated" date above will be updated in the repository.
Material changes will be reflected in the extension's release notes.

## Contact

Questions about this policy: open an issue at
**https://github.com/superv-tech/charttidy/issues**.
