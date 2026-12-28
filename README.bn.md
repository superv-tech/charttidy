# ChartTidy — ওয়েব এক্সটেনশন (TradingView ওয়ার্কস্পেস টুলকিট)

**ভাষা:** [English](README.md) · [Tiếng Việt](README.vi.md) · [简体中文](README.zh-CN.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md) · [Português](README.pt.md) · [Русский](README.ru.md) · **বাংলা**

Chrome / Edge / Brave / Cốc Cốc-এর জন্য Manifest V3 এক্সটেনশন — **TradingView web** ওয়ার্কস্পেস
পরিষ্কার ও গোছানো রাখার টুলকিট: প্রোমো পপআপ (কুপন, সেল, কাউন্টডাউন, আপগ্রেড…) এবং বিজ্ঞাপন/ট্র্যাকার
ব্লক করে, চার্ট পেজে Watchlist সাইডবার স্বয়ংক্রিয়ভাবে গুটিয়ে দেয়, এবং **আসল TradingView
মাল্টি-চার্ট লেআউট** দেয় (একই Chrome উইন্ডোতে Split View-তে 2 চার্ট, বা 2×2 গ্রিডে 4 উইন্ডো) সাথে
সেভ করা লেআউট।

**Chrome Web Store:** [ChartTidy ইনস্টল করুন](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo)

> এটি **TradingView web** সংস্করণ। ডেস্কটপ (macOS) সংস্করণ আলাদা স্ক্রিপ্ট ব্যবহার করে এবং এই
> রিপোজিটরির অংশ নয়।
>
> ChartTidy একটি স্বাধীন প্রকল্প এবং **TradingView-এর সাথে সম্পৃক্ত, পৃষ্ঠপোষকতাপ্রাপ্ত বা
> অনুমোদিত নয়**। TradingView হলো TradingView, Inc.-এর ট্রেডমার্ক।

## স্ক্রিনশট

একই Chrome উইন্ডোতে পাশাপাশি 2টি আসল TradingView চার্ট (**Split 2 / Split View**):

![ChartTidy Split 2 — একই Chrome উইন্ডোতে 2টি আসল TradingView চার্ট](docs/screenshots/cws/01-split-view-1280x800.png)

এক্সটেনশন পপআপ:

<p align="center">
  <img src="docs/screenshots/popup-chart-split.png" width="300" alt="ChartTidy পপআপ — Chart split ট্যাব: Solo, Split 2, Split 4 ও Saved layouts" />
  &nbsp;
  <img src="docs/screenshots/popup-shield.png" width="300" alt="ChartTidy পপআপ — Shield ট্যাব: ব্লকিং টগল, পরিসংখ্যান ও Scan & close popups" />
</p>

<p align="center"><sub>বামে: Chart split — Solo / Split 2 / Split 4 ও Saved layouts। ডানে: Shield — ব্লকিং টগল, কাউন্টার ও Scan &amp; close popups।</sub></p>

## বৈশিষ্ট্য

- **প্রোমো পপআপ স্বয়ংক্রিয়ভাবে বন্ধ**: DOM গঠন (`modal-`/`dialog-`), পেমেন্ট সতর্কতা ব্যানার,
  CSS Modules প্রিফিক্স (`coupon-`, `countdownWrapper-` ইত্যাদি), `coupon_popup` /
  `coupon_offer=true` লিঙ্ক এবং প্রোমো টেক্সট থেকে কুপন/সেল/আপগ্রেড পপআপ শনাক্ত করে। আগে অ্যাপের
  **Close** বাটনে ক্লিক করে; না হলে `Escape` পাঠায়, DOM সরায়, ব্যাকড্রপ পরিষ্কার করে ও স্ক্রল ফিরিয়ে দেয়।
- **ফ্লোটিং প্রোমো ব্যানার** (fixed/sticky) এবং পেমেন্ট ব্যর্থতা / সাবস্ক্রিপশন স্থগিত সতর্কতা ব্যানার লুকায়।
- **"Ad blocker detected" প্রোমো ডায়ালগ বন্ধ করে** (বিজ্ঞাপনমুক্ত পেওয়াল)।
- **নেটওয়ার্ক রিকোয়েস্ট ব্লক**: বান্ডল করা স্ট্যাটিক `declarativeNetRequest` রুলসেট দিয়ে শুধু
  `tradingview.com` থেকে আসা doubleclick, googlesyndication, Google Analytics, GTM, Facebook
  Pixel, Hotjar, Amplitude, Criteo, Taboola, Outbrain ইত্যাদি ডোমেইন ব্লক করে।
- **ব্যবহারকারীর উদ্দেশ্যকে সম্মান**: Pricing/Upgrade/Subscribe ক্লিকের পরের 4 সেকেন্ডে খোলা আপগ্রেড
  মোডাল বন্ধ করা হয় না; লগইন/পেমেন্ট ফর্ম থাকা মোডাল কখনও ছোঁয়া হয় না।
- **Watchlist on load**: শুধু চার্ট পেজে (`/chart`, `/chart/...`) চলে। পেজ লোড হওয়ার পর খোলা Watchlist
  সাইডবার খুঁজে ডান টুলবারের Watchlist টগল বাটনে ক্লিক করে গুটিয়ে দেয় (সর্বোচ্চ 4 বার চেষ্টা, 20 সেকেন্ড
  টাইমআউট)। প্রতি পেজ লোডে **একবারই** বন্ধ করে: আপনি আবার খুললে এক্সটেনশন আর বন্ধ করে না।
- **আলাদা টগল**: মাস্টার, প্রোমো পপআপ, নেটওয়ার্ক ব্লকিং, Watchlist on load।
- **পরিসংখ্যান**: বর্তমান ট্যাব ও মোট বন্ধ হওয়া পপআপের সংখ্যা; আইকনে ব্যাজ (`OFF` = বন্ধ)।
- **"Scan & close popups" বাটন**: খোলা TradingView পেজ আবার স্ক্যান করে; ইনস্টল করার আগে থেকে খোলা
  ট্যাবে কনটেন্ট স্ক্রিপ্ট ইনজেক্ট করে।
- **আসল TradingView মাল্টি-চার্ট লেআউট** (এমবেডেড উইজেট নয়): আপনার আসল সেশন, লেআউট, ইন্ডিকেটর ও
  ড্রয়িং ব্যবহার করে।
  - **Split 2** — Chrome 155+: **Chrome Split View API** দিয়ে একই Chrome উইন্ডোতে 2টি আসল চার্ট
    পাশাপাশি (দুটি চাইল্ড ট্যাব, আর দুটি আলাদা উইন্ডো নয়)। সক্রিয় চার্ট বাম প্যানে রিলোড ছাড়াই থাকে;
    ডান প্যান আসে অন্য খোলা TradingView চার্ট ট্যাব থেকে, নাহলে ডিফল্ট সিম্বল (XAUUSD, BTCUSDT,
    EURUSD, US500)। পুরনো ব্রাউজার 2টি পপআপ উইন্ডোতে ফিরে যায়।
  - **Split 4** — 2×2 গ্রিডে 4টি আসল TradingView উইন্ডো, পর্দাভরতি; আবার স্প্লিট করলে এক্সটেনশনের তৈরি
    উইন্ডো পুনর্ব্যবহৃত হয় (আপনার সমন্বয় থাকেই); 4 → 2 করলে বাড়তি 2টি উইন্ডো বন্ধ হয়।
  - **Solo (1 chart)** — একক চার্টে ফেরা।
  - **Saved layouts** — বর্তমান 2/4 চার্ট লেআউট সেভ (চার্ট DOM থেকে আসল সিম্বল ও টাইমফ্রেম পড়ে),
    ইনলাইন নাম পরিবর্তন (Enter সেভ / Esc বাতিল), মুছে ফেলা ও এক ক্লিকে আবার খোলা; আগে থেকে খোলা থাকলে
    শুধু সেই ট্যাব/উইন্ডোতে ফোকাস হয়।
- সম্পূর্ণ লোকাল: কোনো ডেটা সংগ্রহ নেই, কোনো বাহ্যিক রিকোয়েস্ট নেই।

## ইনস্টল

### Chrome Web Store থেকে (প্রস্তাবিত)

1. [Chrome Web Store-এ ChartTidy](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo) খুলুন।
2. **Add to Chrome** ক্লিক করে নিশ্চিত করুন।
3. এক্সটেনশনটি টুলবারে পিন করুন (পাজল আইকন → 📌)।
4. `https://www.tradingview.com/` খুলুন বা রিলোড করুন।
   - TradingView ট্যাব আগে থেকেই খোলা থাকলে: এক্সটেনশন পপআপ খুলুন → **Scan & close popups**
     (এক্সটেনশন নিজেই content script inject করে), বা পেজ রিলোড করুন।

### সোর্স থেকে (unpacked)

1. এই রিপোজিটরি ক্লোন বা ডাউনলোড করুন।
2. `chrome://extensions` খুলুন (Edge: `edge://extensions`)।
3. **Developer mode** চালু করুন।
4. **Load unpacked** ক্লিক করে `charttidy` রিপোজিটরি ফোল্ডার বেছে নিন।
5. এক্সটেনশনটি টুলবারে পিন করুন (পাজল আইকন → 📌)।
6. `https://www.tradingview.com/` খুলুন বা রিলোড করুন।
   - TradingView ট্যাব আগে থেকেই খোলা থাকলে: এক্সটেনশন পপআপ খুলুন → **Scan & close popups**
     (এক্সটেনশন নিজেই content script inject করে), বা পেজ রিলোড করুন।

## ব্যবহার

টুলবারে এক্সটেনশন আইকনে ক্লিক করুন। পপআপে 2টি ট্যাব, ডিফল্ট **01 Chart split**: **01 Chart split** ও **02 Shield**।

| উপাদান | অর্থ |
|---|---|
| **Blocking engine** | মাস্টার সুইচ। বন্ধ → লুকানোর CSS সরায়, স্ক্যান থামায়, নেটওয়ার্ক রুলসেট বন্ধ করে। |
| **Promo popups** | কুপন/সেল/আপগ্রেড পপআপ স্বয়ংক্রিয়ভাবে বন্ধ + ফ্লোটিং প্রোমো ব্যানার লুকায়। |
| **Ad & tracker requests** | `declarativeNetRequest` বিজ্ঞাপন/ট্র্যাকার ডোমেইন রুলসেট টগল। |
| **Watchlist on load** | চার্ট খুললে ডান Watchlist সাইডবার স্বয়ংক্রিয়ভাবে গুটিয়ে দেয় (ডিফল্ট চালু)। |
| **Closed on this tab / Closed all time** | পরিচালিত পপআপ/ব্যানারের পরিসংখ্যান। |
| **Scan & close popups** | বর্তমান TradingView ট্যাবের DOM আবার স্ক্যান করে। |
| **Solo / Split 2 / Split 4** | একক চার্ট / একই উইন্ডোতে Split View 2 চার্ট / 2×2 চারটি আসল উইন্ডো। |
| **Saved layouts** | 2 বা 4 চার্টের লেআউট সেভ, নাম বদল, মুছে ফেলা ও আবার খোলা। |

## অনুমতি ও গোপনীয়তা

| অনুমতি | উদ্দেশ্য |
|---|---|
| `storage` | সেটিংস, পরিসংখ্যান, প্রতি-ট্যাব গণনা ও স্প্লিট উইন্ডোর তালিকা (`storage.session`) সংরক্ষণ করে। |
| `declarativeNetRequest` | বিজ্ঞাপন/ট্র্যাকার ডোমেইন ব্লক করার বান্ডল করা স্ট্যাটিক রুলসেট। |
| `scripting` | খোলা TradingView ট্যাবে "Scan & close popups" চাপলে কনটেন্ট স্ক্রিপ্ট ইনজেক্ট / চার্টের অবস্থা পড়া। |
| `host_permissions` `*.tradingview.com` | শুধু TradingView-তে কনটেন্ট স্ক্রিপ্ট চালানো/ইনজেক্ট করা এবং TradingView ট্যাবের URL পড়া। |

- **কোনো ডেটা সংগ্রহ নেই**: অ্যানালিটিক্স, টেলিমেট্রি, সার্ভার বা রিমোট কোড নেই; সেটিংস ও সেভ করা
  লেআউট ডিভাইসেই থাকে।
- গোপনীয়তা নীতি: [PRIVACY.md](PRIVACY.md) (ইংরেজি) · [PRIVACY.vi.md](PRIVACY.vi.md) (ভিয়েতনামি)।
- পাবলিক URL: রিপোজিটরি `https://github.com/superv-tech/charttidy`;
  গোপনীয়তা নীতি `https://superv-tech.github.io/charttidy/privacy.html` (`/docs` থেকে GitHub Pages চালু করলে)।

## প্রয়োজনীয়তা ও সীমাবদ্ধতা

- শুধু `tradingview.com` ও সাবডোমেইনে; Chrome 105+ দরকার (একই উইন্ডোতে Split View-এর জন্য Chrome 155+)।
- TradingView-এর পেইড নেটিভ মাল্টি-চার্ট সুবিধা আনলক করে না; স্প্লিট আসল TradingView ট্যাব/উইন্ডো খোলে, RAM বেশি লাগে।
- কুপন/সেল/আপগ্রেড চিহ্ন ছাড়া নেটিভ বিজ্ঞাপন ধরা নাও পড়তে পারে।
- চার্টগুলোর মধ্যে ক্রসহেয়ার/ইন্ডিকেটর সিঙ্ক হয় না; OS উইন্ডো ম্যানেজার অবস্থান/আকার বদলাতে পারে।

## পরীক্ষা

Chrome-এ `tests/content-test.html` খুলুন (প্রায় 13 সেকেন্ড অপেক্ষা) অথবা চালান:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --virtual-time-budget=16000 --dump-dom \
  "file://$PWD/tests/content-test.html" | grep -o '<title>[^<]*</title>'
```

22টি পরীক্ষা (`ALL PASS` / `SOME FAILED`)।

## লাইসেন্স

সোর্স কোড **MIT License**-এর অধীনে — দেখুন `LICENSE` (Copyright © 2026 RedEyesLabs)।
**Big Shoulders Display** ফন্ট SIL Open Font License 1.1-এর সাথে অন্তর্ভুক্ত (`popup/fonts/OFL.txt`)।

> সম্পূর্ণ বিস্তারিত ডকুমেন্টেশন (ইনস্টল বিবরণ, Split View API প্রবাহ, রক্ষণাবেক্ষণ…) ইংরেজি [README.md](README.md)-এ দেখুন।
