# Chính sách quyền riêng tư — ChartTidy

**Cập nhật lần cuối:** 27/12/2026  
**Áp dụng cho:** tiện ích trình duyệt ChartTidy (phiên bản 1.5.0), Chrome / Edge / Brave / các trình duyệt nhân Chromium

ChartTidy là tiện ích chạy hoàn toàn cục bộ, giúp dọn dẹp và sắp xếp workspace
**TradingView web**: chặn popup khuyến mãi, quảng cáo và tracker; tự đóng sidebar
Watchlist khi vào trang chart; hỗ trợ chia màn hình và lưu layout nhiều chart. Chính sách
này giải thích tiện ích xử lý dữ liệu gì.

## Tóm tắt

- **ChartTidy không thu thập, không gửi đi, không bán và không chia sẻ dữ liệu cá nhân.**
- **Không analytics, không telemetry, không tài khoản, không quảng cáo, không server
  riêng.** Mọi thứ chạy cục bộ trong trình duyệt của bạn.
- Dữ liệu bạn tạo (cài đặt, layout đã lưu, bộ đếm) được lưu cục bộ trên máy bằng API
  `storage` của Chrome và sẽ bị xoá khi bạn gỡ tiện ích (hoặc xoá storage của tiện ích).

## Dữ liệu chúng tôi KHÔNG thu thập

Không thu thập, không dùng, không lưu trữ từ xa và không gửi đi:

- thông tin định danh cá nhân (tên, email, địa chỉ, số điện thoại);
- thông tin xác thực hoặc tài khoản;
- lịch sử duyệt web, lịch sử web hay URL bạn truy cập dưới dạng bản ghi lịch sử;
- thông tin tài chính, thanh toán hoặc sức khoẻ;
- liên lạc cá nhân, vị trí, thao tác bàn phím/chuột;
- nội dung website hoặc văn bản trang.

ChartTidy không có server backend và không tự gửi request mạng nào. Tiện ích không chứa
analytics SDK, tracking pixel, script từ xa hay font từ xa (font hiển thị được đóng gói
sẵn trong tiện ích).

## Xử lý cục bộ trên trang TradingView

Để hoạt động, content script chỉ chạy trên các trang `*.tradingview.com` và đọc DOM của
trang ngay trong trình duyệt:

- phát hiện và đóng popup/banner khuyến mãi, đóng sidebar Watchlist khi bật;
- trên trang `/chart`, đọc mã và khung thời gian đang hiển thị khi bạn bấm **Save
  current**, để lưu layout cục bộ.

Service worker chỉ đọc URL các tab TradingView đang mở (nhờ host permission
`*.tradingview.com` có sẵn) để thực hiện chức năng chia 2/4 chart. Thông tin này chỉ được
xử lý trong bộ nhớ hoặc lưu cục bộ như mô tả bên dưới; không bao giờ gửi cho chúng tôi
hay bên thứ ba.

## Dữ liệu lưu cục bộ trên máy

Tiện ích dùng storage có sẵn của Chrome (không đồng bộ lên server, không gửi cho chúng
tôi):

| Dữ liệu | Nơi lưu | Mục đích |
|---|---|---|
| Cài đặt: bật/tắt tổng, chặn popup khuyến mãi, chặn mạng, đóng Watchlist khi tải trang | `chrome.storage.local` | Ghi nhớ lựa chọn của bạn |
| Layout chart đã lưu: mã, khung thời gian, tên layout (tuỳ chọn) | `chrome.storage.local` | Mở lại layout 2 hoặc 4 chart |
| Thống kê: tổng số popup/banner đã đóng và thời điểm đóng gần nhất | `chrome.storage.local` | Hiển thị bộ đếm "Closed all time" và badge |
| Bộ đếm đã đóng theo từng tab | `chrome.storage.session` | Hiển thị "Closed on this tab"; xoá khi tab đóng, session storage xoá khi kết thúc phiên trình duyệt |
| ID các cửa sổ chart popup do tiện ích tạo | `chrome.storage.session` | Dùng lại/đặt lại vị trí cửa sổ; xoá khi kết thúc phiên trình duyệt |

Bạn có thể xoá dữ liệu cục bộ bất cứ lúc nào bằng cách gỡ tiện ích trong
`chrome://extensions` hoặc xoá storage của tiện ích trong cài đặt trình duyệt.

## Quyền sử dụng và lý do cần

- `storage` — lưu cài đặt, bộ đếm và layout đã lưu (chỉ storage cục bộ/phiên, không rời
  khỏi máy).
- `scripting` — inject content script và stylesheet có sẵn vào tab TradingView đang mở
  khi bạn bấm **Scan & close popups** (cho các tab mở sẵn từ trước khi cài), và đọc mã/khung
  thời gian trên chart DOM của TradingView khi bạn bấm **Save current** để lưu layout.
- `declarativeNetRequest` — bật ruleset tĩnh có sẵn (`rules/ads_rules.json`) chặn request
  tới các domain quảng cáo/tracker (DoubleClick, Google Analytics, Google Tag Manager,
  Facebook Pixel, Hotjar, Criteo, Taboola, Outbrain…) khi request khởi nguồn từ
  tradingview.com. Có thể tắt bằng công tắc "Ad & tracker requests".
- Host permission `https://*.tradingview.com/*` và `https://tradingview.com/*` — tiện ích
  chỉ chạy content script trên các trang này (đóng popup/banner khuyến mãi, đóng sidebar
  Watchlist trên `/chart`) và đọc URL tab TradingView để tạo layout 2/4 chart. Không truy
  cập website nào khác.

TradingView là website của bên thứ ba; khi dùng TradingView, chính sách của TradingView
áp dụng cho việc bạn dùng trang của họ. ChartTidy là dự án độc lập, không liên kết, không
được TradingView tài trợ hay chứng thực.

## Chia sẻ và chuyển dữ liệu

Chúng tôi không bán, cho thuê, trao đổi hay chuyển dữ liệu người dùng cho bên thứ ba.
Không dùng dữ liệu cho quảng cáo cá nhân hoá, đánh giá tín dụng hay cho vay. Không có dữ
liệu nào rời khỏi trình duyệt.

## Quyền riêng tư của trẻ em

ChartTidy không hướng tới trẻ em dưới 13 tuổi và không cố ý thu thập dữ liệu của bất kỳ ai.

## Thay đổi chính sách

Nếu chính sách thay đổi, ngày "Cập nhật lần cuối" sẽ được cập nhật trong repo. Thay đổi
quan trọng sẽ được ghi trong release notes của tiện ích.

## Liên hệ

Câu hỏi về chính sách: mở issue tại
**https://github.com/superv-tech/charttidy/issues**.
