# DESIGN_SYSTEM.md — ChartTidy

## 1. Project overview

- **Asset**: Chrome/Edge/Brave MV3 extension **ChartTidy** (repo `charttidy`).
- **Primary surface**: toolbar popup (`popup/popup.html`, 400px wide, max 600px tall —
  current measured height 577–578px).
- **Surface profile**: App / Product UI (compact control panel), with dashboard-style
  telemetry (stats, saved layouts).
- **Audience**: TradingView power users who want a silent chart workspace.
- **Stack**: vanilla HTML + CSS + JS, MV3 CSP (`script-src 'self'`), local fonts only,
  Canvas 2D for hero animation. No framework, no remote assets.

## 2. Brand direction

**Concept**: *a cold-market instrument deck* — the popup is a compact piece of trading
hardware: a wireframe torus oscillator rotating in a hairline grid behind condensed
uppercase telemetry type, rectangular cells with square edges, signal-cyan accent, and
every number/control calibrated like a terminal.

**Reference translation** (https://metric.xyz/, inspected live 2026-12-27):
- Charcoal field `#1d1d1f`, hairline border `#343435`, signal cyan `#84e0f7`,
  SF Pro body + condensed technical display face → adapted as tokens below.
- Full-bleed nav/control cells separated by 1px lines (no rounded cards).
- Zero border-radius, uppercase condensed display type, tight leading.
- Hero: oversized wireframe torus with cyan glow + small technical eyebrow + corner
  brackets → recreated as a lightweight Canvas 2D torus (no Three.js bundle).
- Local font substitution: FoundryGridnik (commercial) → **Big Shoulders Display** (OFL,
  bundled in `popup/fonts/big-shoulders-display-latin.woff2`, license `OFL.txt`).

## 3. Color system

Strategy: **Restrained** — charcoal neutrals + off-white text + cyan accent (≤10%).

| Token | Value | Use |
|---|---|---|
| `--bg` | `#1d1d1f` | main field |
| `--bg-deep` | `#17181a` | topbar, hero, stats, footer, inputs/empty states |
| `--bg-raised` | `#242628` | hover background |
| `--bg-hover` | `#2a2c2f` | active/pressed background |
| `--line` | `#343435` | structural hairlines/dividers |
| `--line-soft` | `#292a2c` | inner row dividers |
| `--text-strong` | `#f7f9fb` | headings, values, row titles |
| `--text` | `#f4f6f8` | base text |
| `--text-muted` | `#a4a8af` | descriptions, captions, labels |
| `--text-dim` | `#8f939a` | indices, tile glyph lines, delete icon |
| `--accent` | `#84e0f7` | primary buttons, active tab underline, states |
| `--accent-bright` | `#a9ecff` | hover on accent |
| `--accent-soft` | `rgba(132,224,247,.10)` | selected/active tab tint, badges |
| `--accent-line` | `rgba(132,224,247,.38)` | badge borders, subtle outlines |
| `--danger` | `#ff9385` | error toast, delete hover |
| `--danger-soft` | `rgba(255,147,133,.12)` | delete hover background |
| `--focus` | `#9be8fb` | `:focus-visible` rings |

Verified contrast (sRGB AA, computed):
- `#f4f6f8` on `#1d1d1f` = 15.54:1
- `#a4a8af` on `#1d1d1f` = 7.05:1; on `#17181a` = 7.44:1
- `#8f939a` on `#1d1d1f` = 5.46:1; on `#242628` = 4.92:1
- `#84e0f7` on `#1d1d1f` = 11.21:1; `#17181a` on `#84e0f7` = 11.83:1
- `#ff9385` on `#1d1d1f` = 7.83:1

## 4. Typography system

- **Display**: `'Big Shoulders Display'` — condensed industrial grotesque; uppercase
  for brand, hero, tabs, tile names, stats, primary button, status/labels.
- **Body**: `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto,
  'Helvetica Neue', Arial, sans-serif` — matches metric.xyz's SF Pro body without a
  network font.
- **Scale tokens**: `--fs-display: 40px`; `--fs-title: 16px`; `--fs-body: 16px`;
  `--fs-caption: 13px`; `--fs-micro: 12px` (uppercase metadata only).
- **Rules**: display elements use `line-height: 0.84–1` + letter-spacing `.04–.06em`;
  body uses 1.35–1.5 line-height; numbers use `font-variant-numeric: tabular-nums`.
  Do not use gradient text; do not introduce a third font family.

## 5. Layout system

- Fixed popup width **400px**; natural height **577–578px** (budget ≤600px).
- Vertical stack: topbar 44 → hero 114 → tabs 39 (+1 border) → content `min-height: 350px`
  → footer 29; toast overlays at `bottom: 29px` (no layout shift).
- `panel { min-height: 350px }` keeps the popup the same height when switching tabs.
- Spacing rhythm: 16px horizontal gutter; 7–9px row vertical padding; 8–10px gaps.
- Radius: **0px** everywhere (deliberate metric-style hard edge; documented concept).
- Elevation/separation: background-color shifts + hairline token dividers only —
  never nested cards or decorative borders; borders are reserved for structural grid
  lines, controls, empty-state outline and focus rings.

## 6. Component system

- **Topbar**: white brand tile (44×44, dark custom SVG mark), condensed wordmark
  `CHART / TIDY`, right status cell with pulsing square dot + `SHIELD ON/OFF`.
- **Hero**: 114px stage; 24px CSS blueprint grid; Canvas 2D wireframe torus on the right
  (center x = 76.5% width); left copy: cyan eyebrow `TRADINGVIEW // WORKSPACE` + 40px
  display headline `BLOCK THE / NOISE.` with cyan period; corner brackets; vertical scan
  line.
- **Tabs**: 2-cell grid, default active tab **01 CHART SPLIT**, followed by `02 SHIELD`;
  active tint `accent-soft`, cyan 2px underline scale-in. Full WAI-ARIA tabs:
  `role=tablist/tab/tabpanel`, `aria-selected`, `tabindex`, ArrowLeft/Right/Home/End.
- **Rows / switches** (`.row`): full label clickable; optional cyan index (`01/02/03`);
  title 16px semibold + 13px caption; 42×22 switch (square knob, accent fill when on,
  translateX animation). Master row gets subtle cyan gradient when on (`:has`).
  Disabled feature list: opacity .42, non-interactive.
- **Stats**: 2-column dark strip with hairline divider; uppercase 12px label;
  36px condensed tabular value; count-up + bump animation.
- **Buttons**: primary `Scan & close popups` — 40px tall, accent fill, dark display
  uppercase text, sheen sweep on hover, working icon spin. Link button for
  `Open TradingView ↗`. Saved-layout save button is quiet accent text + plus icon.
- **Chart layout tiles** (`.layout-tile`): 3-column full-bleed grid (min-height 118px);
  CSS blueprint graphic with animated scan line; tile names `Solo / Split 2 / Split 4`
  in 22px condensed caps + 12px uppercase sublabel; hover tints background, accent
  graphic lines, active scale .985.
- **Saved layouts**: header + `+ SAVE CURRENT`; empty state dashed outline with `// `
  prefix; list max-height 112px scrollable, rows with 26px count badge, name + meta,
  pencil rename + × delete; rows enter with 260ms slide (45ms stagger). Inline rename row
  swaps the open cell for an accent-focus text input + 30px check/cancel square buttons
  (Enter/save or blur commits, Esc/cancel aborts, max 48 chars, persisted to
  `tvab_saved_layouts`).
- **Toast**: absolute ticker strip above footer; `SYS //` / `ERR //` prefix; slide-up +
  fade; success accent, error coral.
- **Footer**: uppercase 12px `RUNS LOCAL · ZERO TELEMETRY` + version.
- **Chart swap button** (`#tvab-swap-btn`, content overlay): 32×32 square, zero radius,
  `#1d1d1f` at 94% over the chart, 1px `--line` border, cyan swap glyph (square caps,
  1.8 stroke). Anchored at the chart junction: `data-anchor="edge-right"` centered on
  the right edge of the left pane (Split View / 2 windows) or `"corner-br"` at the
  bottom-right corner of the top-left window (2×2 grid). Drag the button up/down to move
  it along the vertical axis (clamped to the viewport, saved per anchor in storage and
  restored on reload; Arrow Up/Down moves it in 16px steps when focused), a normal click
  still swaps. Hover `--bg-raised` + cyan outline tint, active `--bg-hover`, icon
  rotates 180° on click (220ms), focus-visible ring `--focus`, hidden under
  `prefers-reduced-motion` transitions off.

## 7. Card & section style

No cards. Surfaces are full-width strips separated by 1px hairline tokens; hierarchy
comes from background depth (`--bg-deep` vs `--bg` vs `--bg-raised`). Only the saved
empty state has a dashed boundary to signal an empty slot.

## 8. Icon system

Single family: **custom inline SVG**, stroke-based, square line caps, 1.5–2.6 stroke
width (brand mark, scan, plus, delete, saved arrows). No icon library, no mixed sets,
no emoji as UI icons. Icons inherit `currentColor`; decorative SVGs are `aria-hidden`.

## 9. Image & asset rules

No raster images inside the popup. Brand mark is inline SVG; hero visual is generated
Canvas 2D (no images/WebGL, zero network). Fonts must stay local
(`popup/fonts/big-shoulders-display-latin.woff2`, OFL). Never load remote scripts/fonts
(MV3 CSP `script-src 'self'`).

Extension / toolbar icon (`icons/icon.svg` + `icon16/32/48/128.png`): the topbar brand
tile promoted to a 128px square — `#f7f9fb` field with a 1px `#17181a` frame and the
same 24-grid candlestick + slash mark in `#17181a`, zero radius, square caps. Favicon on
`popup/popup.html` reuses `icons/icon48.png`.

## 10. Animation & interaction system

- **Motion tokens**: `--dur-fast: 140ms`, `--dur-med: 220ms`,
  `--ease-out: cubic-bezier(0.22, 0.8, 0.28, 1)`; micro-interaction 140–260ms.
- **Always animate `transform` / `opacity`** (plus color/background tokens for state).
- **Hero torus** (`initTorus`): Canvas 2D wireframe torus, 30fps rAF throttle,
  depth-based alpha/glow, 3 flowing light pulses, pauses when `document.hidden`,
  static frame under `prefers-reduced-motion`.
- **Hero scan line**: 5.8s linear sweep across the stage (translateX + opacity).
- **Status ping**: 2.6s square ring scale/fade; hidden when off.
- **Tab switch**: 220ms `panel-in` (opacity + translateY 6px); tab underline
  scaleX 220ms.
- **Stat count-up**: 520ms easeOutCubic in JS + 380ms `stat-bump` (scale 1.07 + cyan).
- **Layout tiles**: continuous scan line on Split 2 (3.4s), hover scan 1.2s, working
  scan .8s; button sheen .65s; active press scale .985 / translateY(1px).
- **Saved rows**: 260ms `row-in` with `--i` stagger 45ms.
- **Toast**: 220ms slide-up/fade.
- **Every interactive element** has default / hover / active / disabled / focus-visible
  states; async actions add `.is-working` + `aria-busy` and disable controls.
- **Reduced motion**: global CSS override kills animations/transitions; canvas renders
  one static frame.

## 11. Accessibility rules

- Body/caption contrast all ≥4.5:1 (numbers in §3).
- `:focus-visible` rings (2px `--focus`, offset 2px or inset -2/-3) on every control;
  never `outline: none` without replacement.
- Real `<button>`, `<label for>` + checkbox `role="switch"`, semantic `<section>`,
  one `<h1>` in hero; saved layouts list is an ARIA-labeled section.
- Tabs operate by click and ArrowLeft/ArrowRight/Home/End; inactive tab `tabindex=-1`.
- State never communicated by color alone: switch position, text labels, `SHIELD ON/OFF`,
  toast prefix, count-ups.
- Rows are ~53–56px tall click targets; buttons 40px; popup is desktop pointer UI.
- `prefers-reduced-motion` respected in CSS and canvas.

## 12. Anti-AI-slop rules

- Palette is fixed to the tokens in §3 — no purple/blue-purple gradients, no gradient
  text, no decorative glass, no drop-shadow cards.
- No rounded cards / pill overload; radius is 0; hairline grid does the separation.
- Display face is Big Shoulders Display (not Inter for headings); body is system SF.
- No sparkle/AI icons, no stock icon library, no emoji UI icons.
- No nested elevated surfaces; hover/selection via background, not toggled borders.
- Copy is specific and terse: display lines are verb-first / outcome-led; no placeholder
  lorem or invented stats.

## 13. Future page instructions

- Reuse tokens from `popup/popup.css` (`:root`) and components in the same file; do not
  add a second visual language.
- Keep popup width 400px and total height ≤600px (measure before shipping; current 577px).
- New features should become a new `role="tab"` panel or a row inside Shield/Chart split,
  not a new modal/navigation pattern.
- Every data view must keep empty / loading / error states (saved layouts already does:
  empty hint, busy disabled state, error toast).
- Any new async action: disable + `.is-working` + `aria-busy`, resolve with toast.
- New symbols/glyphs: inline SVG with square caps, 1.5–2.2 stroke.

## 14. Update policy

- If a token, font, component, or motion changes, update `popup/popup.css` and this file
  in the same change.
- Re-check computed contrast for any new color pair and re-screenshot `popup.html` at
  400px width to confirm height ≤600px, tab switching, empty state, and reduced motion.
- Font updates require keeping the OFL license next to the woff2 file.
- Reference is inspiration only — translate principles (grid, type, motion, restraint),
  never copy metric.xyz assets, copy, or logo.

## 15. Landing page (`docs/`)

- Files: `docs/index.html`, `docs/assets/site.css`, `docs/assets/site.js`,
  `docs/assets/i18n.js`, `docs/assets/fonts/` (copied Big Shoulders Display + OFL), and
  `docs/.nojekyll`. GitHub Pages serves `main` / `/docs` at
  `https://superv-tech.github.io/charttidy/`.
- Shares the popup's tokens (charcoal field `#1d1d1f` / `#17181a`, hairline grid,
  signal cyan `#84e0f7`, coral `#ff9385`, zero radius, display font Big Shoulders
  Display). Display scale extends up to `clamp(44px, 6.6vw, 92px)` for section headings
  and `clamp(64px, 10.4vw, 138px)` for the hero. Corner brackets = `.bracket`; framed
  captures reuse the promo-tile bracket motif.
- Motion: hero line masks + CSS-only entrance, Canvas 2D wireframe torus with orbit ring
  and pointer parallax (pauses offscreen/hidden), ticker marquee, one heading reveal
  (`.line > span` masks) + fade-up blocks via IntersectionObserver, a sticky 3-beat
  Clearing stage (popups cleared → network panel → Watchlist collapse + count-up), an
  interactive Solo / Split 2 / Split 4 deck with a working Swap button, popup tab
  preview, dashed flow line in Privacy. No animation runs in CSS on a background/heading
  loop besides the ticker; no WebGL, no remote libraries.
- Fallbacks: without JS the page is complete and static (all reveals visible, demo in
  its finished cleared state); with `prefers-reduced-motion` all animation/transition is
  neutralised, the sticky stage becomes a plain stack, and the canvas renders one still
  frame. Headless Chrome (`HeadlessChrome` UA) also receives the still version so
  screenshots are deterministic.
- i18n: English lives in `index.html`; Vietnamese lives in `assets/i18n.js`
  (`window.CT_VI`). Keys are bound with `data-i18n` (textContent), `data-i18n-html`
  (innerHTML for inline `<code>`/`<strong>`), and `data-i18n-attr="attr:key;…"`. The
  VI/EN button stores the choice in `localStorage` (`ct-lang`); with no saved choice it
  follows `navigator.language` (`vi*` → Vietnamese, else English). Keep `CT_VI` in sync
  whenever English copy changes — a missing key falls back to English.
- Keep the landing page static and honest: no analytics, no remote assets, and every
  feature claim must stay backed by `README.md` / `CWS_SUBMISSION.md` / `manifest.json`.
  The Clearing mock is explicitly labelled as an illustration with a simulated counter.
- SEO lives in the head of `docs/index.html`: canonical, meta description + robots,
  Open Graph / Twitter tags with the 1200×630 cover (`assets/og-cover-1200x630.jpg`),
  and one JSON-LD `@graph` (`WebSite`, `SoftwareApplication`, `FAQPage` mirroring the
  visible FAQ). `docs/robots.txt` and `docs/sitemap.xml` list the home page and
  `privacy.html`. When copy, version or FAQ changes, update those blocks too.
