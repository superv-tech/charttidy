# ChartTidy — Web Extension (TradingView workspace toolkit)

**Ngôn ngữ:** [English](README.md) · **Tiếng Việt** · [简体中文](README.zh-CN.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md) · [Português](README.pt.md) · [Русский](README.ru.md) · [বাংলা](README.bn.md)

Extension Manifest V3 cho Chrome / Edge / Brave / Cốc Cốc — bộ công cụ dọn dẹp workspace
**TradingView web**: chặn popup khuyến mãi (coupon, sale, countdown, upgrade…) và
quảng cáo/tracker, tự đóng Watchlist khi vào chart, kèm chế độ **chia màn hình nhiều
chart TradingView thật** (2 chart dạng Split View trong cùng 1 cửa sổ Chrome, hoặc 4 cửa
sổ 2×2) và lưu layout.

**Cài từ Chrome Web Store:** [Thêm vào Chrome →](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo)

**Trang chủ:** [superv-tech.github.io/charttidy](https://superv-tech.github.io/charttidy/) —
demo bố cục tương tác, ghi chú quyền riêng tư và các bước cài đặt (có cả tiếng Việt).

> Đây là bản dành cho **TradingView web**. Bản Desktop (macOS) dùng script riêng, không nằm trong repo này.
>
> ChartTidy là tiện ích độc lập, **không liên kết, không được TradingView tài trợ hay
> chứng thực**. TradingView là thương hiệu của TradingView, Inc.

## Ảnh chụp màn hình

Hai chart TradingView thật đặt cạnh nhau trong cùng 1 cửa sổ Chrome (**Split 2 / Split View**):

![ChartTidy Split 2 — hai chart TradingView thật cạnh nhau trong 1 cửa sổ Chrome](docs/screenshots/cws/01-split-view-1280x800.png)

Popup extension:

<p align="center">
  <img src="docs/screenshots/popup-chart-split.png" width="300" alt="Popup ChartTidy — tab Chart split: Solo, Split 2, Split 4 và Saved layouts" />
  &nbsp;
  <img src="docs/screenshots/popup-shield.png" width="300" alt="Popup ChartTidy — tab Shield: công tắc chặn, thống kê và Scan & close popups" />
</p>

<p align="center"><sub>Trái: tab Chart split — Solo / Split 2 / Split 4 và Saved layouts. Phải: tab Shield — công tắc chặn, bộ đếm và Scan &amp; close popups.</sub></p>

## Tính năng

- **Tự đóng popup khuyến mãi**: nhận diện popup coupon/sale/upgrade qua cấu trúc DOM
  (`modal-`/`dialog-`), banner cảnh báo thanh toán (`banner-`/`cancelled-` + text
  "Payment didn't go through…", "subscription was suspended")
  (CSS module prefix `modal-`, `dialog-`, `coupon-`, `countdownWrapper-`…), link
  `coupon_popup` / `coupon_offer=true` và nội dung text khuyến mãi.
  - Ưu tiên click nút **Close** của app để React tự dọn state/backdrop/scroll.
  - Fallback: gửi `Escape`, gỡ DOM, dọn backdrop `position: fixed` rỗng cùng z-index,
    khôi phục scroll nếu bị khoá.
  - CSS `:has()` ẩn popup ngay từ đầu để không bị nháy.
- **Ẩn banner khuyến mãi nổi** (fixed/sticky) có nội dung giảm giá rõ ràng.
- **Ẩn banner cảnh báo thanh toán / subscription bị treo**: ví dụ
  `Payment didn't go through, so your access to Essential subscription was suspended.`
  kèm nút `Reactivate` / `Close` (class `banner-… cancelled-…`). Extension click nút Close
  của app trước; nếu không được sẽ ẩn cả wrapper bằng attribute `data-tvab-hidden` (khôi phục
  khi tắt extension).
- **Đóng promo dialog "Ad blocker detected"** (paywall ad-free: "You're currently using
  our free, ad-supported TradingView plan… upgrade to one of our ad-free plans",
  nút `data-qa-id="promo-dialog-close-button"`, class `container-…` / `galleryWrapper-…`).
  Dialog này bị đóng **luôn** (kể cả ngay sau khi click Upgrade/Pricing) vì nó chặn dùng app.
- **Chặn network request** tới ad/tracking domains (doubleclick, googlesyndication,
  google-analytics, Google Tag Manager, Facebook Pixel, Hotjar, Amplitude, Criteo,
  Taboola, Outbrain…) — chỉ áp dụng cho request khởi nguồn từ `tradingview.com`.
- **Tôn trọng thao tác chủ động**: nếu bạn vừa click Pricing/Upgrade/Subscribe,
  modal mời nâng cấp mở trong 4 giây kế tiếp sẽ **không** bị đóng.
  Modal có form đăng nhập / thanh toán cũng không bị đụng tới.
- **Tự đóng Watchlist khi mới vào TradingView**: chỉ chạy trên trang chart (`/chart`,
  `/chart/...`). Sau khi trang tải xong, content script tìm widgetbar Watchlist đang mở và
  click nút toggle Watchlist trên right toolbar (ưu tiên nút có `aria-label`/`title` chứa
  "watchlist", fallback `[data-name="right-toolbar"] button[data-name="base"]`) để đóng gọn
  — thử lại tối đa 4 lần, timeout 20 giây. Chỉ đóng **một lần** mỗi lần tải trang: nếu bạn
  tự mở lại thì extension không đóng nữa. Có công tắc **Watchlist on load** trong popup
  (mặc định bật, key `closeWatchlist` trong `tvab_settings`).
- **Toggle riêng**: bật/tắt toàn bộ, popup khuyến mãi, network blocking, watchlist on load.
- **Thống kê**: số popup đã đóng trên tab hiện tại + tổng cộng; badge đếm trên icon.
- **Nút "Quét & đóng popup ngay"**: quét lại trang TradingView đang mở; tự inject
  content script cho tab mở sẵn trước khi cài extension.
- **Chia màn hình TradingView thật** (không phải widget nhúng): dùng đúng phiên đăng nhập,
  layout, indicator, công cụ vẽ của bạn.
  - **Chia 2 màn hình** — trên Chrome 155+: dùng **Chrome Split View API** để đưa 2 chart
    (chart thật của bạn + 1 chart TradingView khác) nằm cạnh nhau trong **cùng 1 cửa sổ
    Chrome** (2 tab con chia đôi, không còn 2 cửa sổ rời như trước). Tab chart bạn đang mở
    được giữ nguyên làm pane trái (không reload); pane phải lấy từ tab chart TradingView
    khác đang mở, nếu không có thì dùng mã mặc định (XAUUSD, BTCUSDT, EURUSD, US500).
    Trình duyệt chưa có Split View API sẽ fallback về 2 cửa sổ popup cạnh nhau.
  - **Chia 4 màn hình** — 4 cửa sổ TradingView thật, dàn 2×2 kín màn hình; các cửa sổ do
    extension tạo được dùng lại khi bấm chia lại (giữ nguyên chart bạn đã chỉnh); chuyển
    4 → 2 (theo cách cũ) đóng bớt 2 cửa sổ dư do extension tạo.
  - **Nút đảo vị trí ở giao điểm các chart**: nút vuông đặt ngay chỗ các chart giao nhau —
    giữa vách chia 2 pane (Split View) hoặc giữa giao điểm lưới 2×2 (góc dưới-phải của
    cửa sổ trên-trái). Bấm để đảo vị trí chart: trái ↔ phải ở Split 2, và chéo góc
    (trên-trái ↔ dưới-phải, trên-phải ↔ dưới-trái) ở Split 4 — chart không bị reload.
    Nhấn giữ nút rồi kéo lên/xuống để dời nút theo chiều dọc (vị trí được lưu riêng
    theo từng anchor; khi focus nút, phím ↑/↓ dời 16px mỗi lần).
  - Không can thiệp cửa sổ/tab khác của bạn. Bấm **Chia 2 màn hình** (Split View) sẽ đóng
    các cửa sổ popup do extension tạo trước đó (từ **Chia 4 màn hình**) nếu còn mở.
- Chạy hoàn toàn cục bộ, không thu thập dữ liệu, không gửi request ra ngoài.

## Cài đặt

### Từ Chrome Web Store (khuyến nghị)

1. Mở [ChartTidy trên Chrome Web Store](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo).
2. Bấm **Add to Chrome** và xác nhận.
3. Ghim extension lên toolbar (biểu tượng mảnh ghép → 📌).
4. Mở hoặc tải lại `https://www.tradingview.com/`.
   - Nếu tab TradingView đang mở sẵn từ trước: mở popup extension → **Quét & đóng popup ngay**
     (extension sẽ tự inject content script), hoặc đơn giản tải lại trang.

### Từ mã nguồn (unpacked)

1. Clone hoặc tải repository này.
2. Mở `chrome://extensions` (Edge: `edge://extensions`).
3. Bật **Developer mode**.
4. Bấm **Load unpacked** và chọn thư mục repo `charttidy`.
5. Ghim extension lên toolbar (biểu tượng mảnh ghép → 📌).
6. Mở hoặc tải lại `https://www.tradingview.com/`.
   - Nếu tab TradingView đang mở sẵn từ trước: mở popup extension → **Quét & đóng popup ngay**
     (extension sẽ tự inject content script), hoặc đơn giản tải lại trang.

## Sử dụng

Bấm icon extension trên toolbar:

Popup có giao diện 2 tab, mặc định mở **01 Chart split**: **01 Chart split** và **02 Shield**.

| Thành phần | Ý nghĩa |
|---|---|
| **Blocking engine** | Công tắc tổng. Tắt → gỡ CSS ẩn, ngừng quét, tắt ruleset mạng. |
| **Promo popups** | Tự đóng coupon/sale/upgrade popup + ẩn banner nổi khuyến mãi. |
| **Ad & tracker requests** | Bật/tắt ruleset `declarativeNetRequest` chặn ad/tracking domains. |
| **Watchlist on load** | Tự đóng watchlist sidebar bên phải khi mới vào chart (mặc định bật). |
| **Remember chart view** | Lưu & khôi phục timeframe, mức zoom, vị trí kéo/scroll chart, kiểu chart và thang giá của từng chart (mặc định bật; lưu cục bộ). Trạng thái được lưu ngay khi vừa kéo/đổi xong để đóng layout liền vẫn không mất; saved layout dạng 2/4 cửa sổ còn nhớ kích thước/vị trí cửa sổ. Quay lại chart hoặc mở lại saved layout sẽ về đúng trạng thái cuối cùng. |
| **Closed on this tab / Closed all time** | Thống kê số popup/banner đã xử lý. |
| **Scan & close popups** | Quét lại DOM hiện tại của tab TradingView. |
| **Solo (1 chart)** | Về lại 1 chart: tách Split View và đóng cửa sổ chart dư do extension tạo. |
| **Split 2** | Chia 2 chart TradingView thật cạnh nhau trong cùng 1 cửa sổ Chrome (Split View, Chrome 155+; trình duyệt cũ fallback 2 cửa sổ popup). |
| **Split 4** | Mở 4 cửa sổ TradingView thật (2×2) kín màn hình hiện tại. |
| **Saved layouts** | **+ Save current** lưu layout 1/2/4 chart đang mở (đọc mã + khung + trạng thái cuối cùng của chart — zoom/pan — từ chart); bấm vào layout đã lưu để mở lại và khôi phục đúng timeframe/zoom/vị trí cuối cùng của từng chart; **kéo hàng lên/xuống để đổi thứ tự** (thứ tự được lưu lại); nút bút chì để **đổi tên** (inline, Enter/lưu hoặc Esc/huỷ); nút × để xoá. |

Badge trên icon: số màu đỏ = số popup đã đóng trên tab đó; `OFF` = extension đang tắt.

### Chuyển layout thông minh

- **Layout đang mở sẵn** (cặp Split View hoặc bộ 4 cửa sổ chart của layout đó, kể cả ở tab/cửa sổ khác):
  bấm vào layout trong **Saved layouts** → extension chỉ **chuyển tới tab/cửa sổ đó** (focus + active tab),
  không tạo thêm tab/cửa sổ mới. Toast báo `Switched to <tên layout>.`
- **Layout chưa mở** → bấm vào layout → extension **mở thêm** layout mới ở tab/cửa sổ khác
  (cặp Split View mới hoặc 4 cửa sổ popup mới) và **không đóng layout cũ** — nhiều layout
  có thể cùng mở song song; bấm lại layout nào thì chuyển về đúng layout đó.
- Registry các layout đã mở lưu trong `chrome.storage.session` (key
  `tvab_open_layout_registry`); các cặp Split View / cửa sổ popup của layout được tạo mới
  hoàn toàn (không ghi đè tab chart đơn bạn tự mở). Nếu registry mất, layout vẫn được nhận
  diện lại theo mã + khung chart đang mở (cặp Split View).

## Chia màn hình TradingView thật

### Chia 2 màn hình — cùng 1 cửa sổ Chrome (Split View, Chrome 155+)

1. `popup.js` lấy tab/cửa sổ hiện tại và gửi message `TVAB_SPLIT_CHARTS` (`count: 2`,
   `windowId`, `activeTabId`, `bounds`) cho service worker.
2. Service worker kiểm tra trình duyệt có Split View API (`chrome.tabs.createSplit` /
   `chrome.tabs.unsplit`, Chrome 155+) hay không.
3. Nếu có: dùng tab chart TradingView đang mở làm **pane trái** (giữ nguyên, không reload);
   tạo **pane phải** bằng `chrome.tabs.create({ url, windowId, splitWithTabId: baseTab.id })`
   — Chrome ghép 2 tab cạnh nhau trong cùng cửa sổ. URL pane phải lấy từ tab chart
   TradingView khác đang mở (ưu tiên tab active/gần nhất), nếu không có thì dùng mã mặc định
   (XAUUSD, BTCUSDT, EURUSD, US500).
   - Nếu tab active chưa phải chart TradingView: tìm tab chart TradingView khác trong cùng
     cửa sổ; nếu không có thì tạo tab chart mới rồi ghép cặp.
   - Nếu tab active đã ở Split View với 1 chart TradingView khác: giữ nguyên (báo đã chia).
   - Nếu tab active đang Split View với tab không phải chart: tách Split View cũ
     (`chrome.tabs.unsplit`), rồi ghép tab chart đó với chart TradingView mới.
   - Nếu tab chart đang pinned/nằm trong tab group không ghép được: fallback tạo 2 tab
     TradingView mới trong cùng cửa sổ rồi ghép Split View.
   - Đóng các cửa sổ popup do extension tạo trước đó (nếu có).
4. Kết quả: 2 chart nằm cạnh nhau **trong cùng 1 cửa sổ Chrome** (2 tab con của Split View)
   — không còn 2 cửa sổ rời với 2 thanh tiêu đề như trước. Lưu ý: Chrome Split View vẫn là
   **2 tab** hiển thị cạnh nhau trong 1 cửa sổ, không phải 1 tab duy nhất chứa 2 chart.
   Muốn 1 tab duy nhất với chart thật cần dùng multi-chart layout native của TradingView
   (gói trả phí).
5. Trên trình duyệt chưa hỗ trợ Split View API (Chrome < 155, Edge/Brave/Cốc Cốc bản cũ):
   fallback về 2 cửa sổ popup TradingView thật cạnh nhau (cách cũ).

### Chia 4 màn hình — 4 cửa sổ thật (2×2)

1. Service worker lấy URL các tab chart TradingView đang mở (ưu tiên tab active/gần nhất),
   bổ sung mã mặc định nếu chưa đủ 4 URL.
2. Với cửa sổ mới: `chrome.windows.create({ url, type: 'popup', left, top, width, height })`
   tại URL TradingView thật. Với cửa sổ do extension tạo từ lần trước (ID lưu trong
   `chrome.storage.session`, key `tvab_split_windows`): `chrome.windows.update` để đặt lại
   vị trí/kích thước mà **không reload** — giữ nguyên chart/indicator bạn đã chỉnh.
3. Kết quả: 4 cửa sổ TradingView thật dàn 2×2 kín màn hình đang dùng. Bấm chia lại cùng
   kích thước chỉ đặt lại vị trí các cửa sổ đã có; chuyển 4 → 2 (cách cũ) giữ 2 cửa sổ đầu,
   đóng 2 cửa sổ dư; chuyển 2 → 4 giữ 2 cửa sổ cũ, mở thêm 2.
4. Cửa sổ/tab TradingView bạn tự mở không bị đóng hay di chuyển.

`popup.js`/service worker chỉ dùng `chrome.windows`, `chrome.tabs` (đọc URL tab TradingView
nhờ `host_permissions` có sẵn; Split View API không cần permission) và
`chrome.storage.session` — không cần thêm permission. Lưu ý: mỗi cửa sổ/tab là app
TradingView thật nên tốn RAM; crosshair/indicator không đồng bộ giữa các chart.

## Cách hoạt động

- `content/content.js` (chạy ở `document_start` trên `*.tradingview.com`):
  - `MutationObserver` + quét định kỳ 2,5 giây.
  - Phân loại modal:
    - **Tín hiệu cứng**: `[class*="coupon-"]`, `[class*="countdownWrapper-"]`,
      link chứa `coupon_popup` / `coupon_offer=true`.
    - **Tín hiệu text**: `up to 70% off`, `% off`, `offer ends in`, `explore offers`,
      `christmas sale`, `free trial`, `upgrade now…` kèm CTA/plan context.
  - Leo lên root modal cao nhất (`modal-…`, `dialog-…`, `[role="dialog"]`, `[aria-modal="true"]`)
    rồi click nút close / gỡ bỏ.
- `content/content.css`: ẩn tức thì các modal có chứa dấu hiệu coupon/countdown,
  chỉ khi `<html>` có class `tvab-active` (do content script thêm khi bật).
- `rules/ads_rules.json`: ruleset tĩnh `declarativeNetRequest` (5 rule, gồm cả rule
  riêng cho Facebook Pixel `facebook.com/tr` và `connect.facebook.net/.../fbevents.js`
  để không chặn SDK đăng nhập Facebook).
- `background/service-worker.js`: đồng bộ ruleset theo settings, đếm popup đã đóng,
  cập nhật badge theo tab, reset khi tab tải lại; xử lý `TVAB_SPLIT_CHARTS`: chia 2 chart
  trong cùng cửa sổ bằng Chrome Split View API (`chrome.tabs.create` với `splitWithTabId`,
  `chrome.tabs.unsplit`), chia 4 cửa sổ (hoặc fallback) bằng `chrome.windows.create` /
  `chrome.windows.update`.
- `popup/*`: giao diện điều khiển (2 tab Shield / Chart split, hero canvas torus động,
  thống kê đếm số, saved layouts, toast trạng thái). Định hướng thẩm mỹ & token:
  xem `DESIGN_SYSTEM.md`. Font hiển thị Big Shoulders Display (OFL) nằm trong
  `popup/fonts/`.

## Cấu trúc file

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
│   ├── privacy.html           ← trang chính sách tĩnh cho GitHub Pages
│   └── screenshots/           ← ảnh README + cws/ (screenshot 1280×800 cho Chrome Web Store)
├── PRIVACY.md                 ← English (dùng làm Privacy Policy URL cho CWS)
├── PRIVACY.vi.md              ← bản tiếng Việt
├── CWS_SUBMISSION.md          ← câu trả lời copy-paste cho Chrome Web Store Dashboard
├── LICENSE                    ← MIT
├── CHANGELOG.md               ← lịch sử phiên bản
├── .gitignore
├── DESIGN_SYSTEM.md
└── README.md
```

## Tùy chỉnh / bảo trì

TradingView dùng CSS Modules: class có dạng `<localName>-<hash>` (ví dụ
`modal-RnsOUUv3`, `coupon-x57BnTDn`). **Hash đổi theo build nhưng localName giữ nguyên**,
nên extension bám vào prefix và cấu trúc/nội dung thay vì class đầy đủ.

Nếu TradingView đổi cấu trúc hoặc thêm kiểu popup mới, sửa trong `content/content.js`:

- Thêm selector dấu hiệu cứng vào `HARD_SIGNAL_SELECTOR`.
- Thêm selector modal vào `CANDIDATE_SELECTOR`.
- Thêm regex text khuyến mãi vào `PROMO_TEXT_PATTERNS` / `UPGRADE_PATTERNS`.
- Thêm domain ad/tracker vào `rules/ads_rules.json` (nhớ `initiatorDomains: ["tradingview.com"]`).

Muốn đổi mã/khung mặc định khi chưa có đủ tab TradingView đang mở: sửa
`SPLIT_DEFAULT_CELLS` trong `background/service-worker.js`. Chia 2 trong cùng cửa sổ nằm ở
`splitChartsInWindow` (Split View API); chia 4 / fallback cửa sổ popup nằm ở
`SPLIT_ALLOWED_COUNTS` / `splitCharts`.

Sau khi sửa, vào `chrome://extensions` bấm **Reload** trên extension rồi tải lại tab TradingView.

## Kiểm thử

Mở `tests/content-test.html` bằng Chrome (đợi ~13 giây) để chạy bộ test DOM với markup popup
coupon mẫu, banner thanh toán mẫu, promo dialog "Ad blocker detected", watchlist mẫu và mock
`chrome.*` API. Kết quả hiển thị `ALL PASS` / `SOME FAILED` (22 kiểm tra):

- popup coupon bị đóng, backdrop bị dọn, scroll được khôi phục, có gửi message thống kê;
- modal không phải khuyến mãi (alert xoá) được giữ nguyên;
- modal có form nhập liệu/thanh toán được giữ nguyên;
- modal do người dùng chủ động click Upgrade được giữ nguyên;
- banner nổi khuyến mãi bị ẩn;
- banner "Payment didn't go through… subscription was suspended" bị ẩn cả wrapper;
- promo dialog "Ad blocker detected" bị đóng, kể cả khi vừa click Upgrade;
- tắt extension qua storage → popup mới không bị đóng, class `tvab-active` được gỡ,
  banner thanh toán được khôi phục;
- ngoài trang `/chart` → watcher không đụng tới watchlist;
- trên trang `/chart` → watchlist bị đóng đúng nút Watchlist (không click nhầm nút
  `data-name="base"` khác như Alerts); người dùng tự mở lại thì extension không đóng nữa;
- tắt riêng "Promo popups" → scan trả `popups-off` (không phải `disabled`), class
  `tvab-active` được gỡ và vòng quét 2,5 giây dừng lại.

Hoặc chạy headless:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --virtual-time-budget=16000 --dump-dom \
  "file://$PWD/tests/content-test.html" | grep -o '<title>[^<]*</title>'
```

## Giới hạn

- Chỉ chạy trên `tradingview.com` (và subdomain), không chặn quảng cáo ở website khác.
- Không can thiệp khi bạn chủ động mở trang pricing/thanh toán/nâng cấp.
- Quảng cáo dạng native ads (nằm trong nội dung chart/ideas, không tải từ ad domain)
  có thể không bị phát hiện nếu không có dấu hiệu coupon/sale/upgrade.
- Nếu tự tay inject lại content script hoặc cài bản mới khi tab TradingView đang mở,
  hãy tải lại trang hoặc bấm **Quét & đóng popup ngay**.
- Multi-chart layout **native** của TradingView (nhiều chart trong cùng app) là tính năng
  trả phí theo gói (Basic 1 chart/tab, Essential 2, Plus 4, Premium 8, Ultimate 16).
  Extension **không mở khoá** tính năng trả phí này; tính năng chia màn hình ở đây là mở
  các **cửa sổ/tab TradingView thật** và chia chúng trên màn hình.
- **Chia 2 màn hình (Split View)** dùng Chrome Split View API nên cần **Chrome 155+** để
  nằm chung 1 cửa sổ; Chrome cũ hơn / trình duyệt khác fallback 2 cửa sổ popup. Chrome
  Split View vẫn là **2 tab** đặt cạnh nhau trong cùng 1 cửa sổ — muốn đúng 1 tab duy nhất
  chứa 2 chart thật thì cần dùng multi-chart layout native của TradingView (gói trả phí).
- Mỗi chart là app TradingView thật nên tốn RAM; vị trí/kích thước cửa sổ có thể bị trình
  quản lý cửa sổ của HĐH điều chỉnh; crosshair/indicator không đồng bộ giữa các chart.
- Khi chuyển từ 4 → 2 (cách cũ), các cửa sổ dư **do extension tạo** sẽ bị đóng. Khi bấm
  **Chia 2 màn hình** (Split View), các cửa sổ popup **do extension tạo** trước đó cũng
  sẽ được đóng.
- Cửa sổ/tab mới lấy URL từ tab chart TradingView đang mở nếu có; nếu không có tab chart
  nào thì dùng mã mặc định (XAUUSD, BTCUSDT, EURUSD, US500) — bạn đổi mã/khung thoải mái
  trong từng chart TradingView như bình thường.

## Quyền sử dụng

| Quyền | Mục đích |
|---|---|
| `storage` | Lưu settings, thống kê, đếm theo tab, danh sách cửa sổ chia màn hình (`storage.session`). |
| `declarativeNetRequest` | Ruleset chặn ad/tracker domains. |
| `scripting` | Inject content script khi bấm "Quét ngay" trên tab TradingView mở sẵn. |
| `host_permissions` `*.tradingview.com` | Chỉ chạy content script / inject trên TradingView. |

Chia màn hình **không cần thêm quyền**: `chrome.windows.create` / `chrome.windows.update`
và Chrome Split View API (`chrome.tabs.create` với `splitWithTabId`, `chrome.tabs.unsplit`)
không yêu cầu permission; việc đọc URL tab TradingView đang mở dùng `host_permissions`
`*.tradingview.com` có sẵn.

## Quyền riêng tư / publish Chrome Web Store

- `PRIVACY.md` (English) — chính sách quyền riêng tư: khai báo **không thu thập dữ liệu**,
  liệt kê dữ liệu lưu cục bộ, quyền và lý do từng permission. Dùng làm Privacy Policy URL
  khi submit Chrome Web Store.
- `PRIVACY.vi.md` — bản tiếng Việt cho repo.
- `docs/privacy.html` — trang HTML tĩnh cùng nội dung để bật GitHub Pages
  (`Settings → Pages → /docs` → `https://superv-tech.github.io/charttidy/privacy.html`).
- `CWS_SUBMISSION.md` — câu trả lời copy-paste cho mục **Privacy practices** +
  **Permission justifications** (`storage`, `scripting`, `declarativeNetRequest`,
  host permission `https://*.tradingview.com/*`), kèm store listing copy và danh sách
  file cần đưa vào zip upload.

**URL công khai (repo `superv-tech/charttidy`):**

- Repository: `https://github.com/superv-tech/charttidy`
- Chrome Web Store:
  `https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo`
- Privacy policy URL (sau khi bật GitHub Pages → `/docs`):
  `https://superv-tech.github.io/charttidy/privacy.html`
- Liên hệ trong privacy policy: GitHub Issues —
  `https://github.com/superv-tech/charttidy/issues`

## Giấy phép

Mã nguồn phát hành theo giấy phép **MIT** — xem `LICENSE`
(Copyright © 2026 RedEyesLabs). Font **Big Shoulders Display** đi kèm theo
SIL Open Font License 1.1 (`popup/fonts/OFL.txt`).
