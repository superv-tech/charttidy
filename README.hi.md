# ChartTidy — वेब एक्सटेंशन (TradingView वर्कस्पेस टूलकिट)

**भाषाएँ:** [English](README.md) · [Tiếng Việt](README.vi.md) · [简体中文](README.zh-CN.md) · **हिन्दी** · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md) · [Português](README.pt.md) · [Русский](README.ru.md) · [বাংলা](README.bn.md)

Chrome / Edge / Brave / Cốc Cốc के लिए Manifest V3 एक्सटेंशन — **TradingView वेब** वर्कस्पेस को
साफ़ और व्यवस्थित करने का टूलकिट: प्रोमो पॉपअप (कूपन, सेल, काउंटडाउन, अपग्रेड…) और
विज्ञापन/ट्रैकर ब्लॉक करता है, चार्ट पेज पर Watchlist साइडबार अपने आप बंद करता है, और
**असली मल्टी-चार्ट TradingView लेआउट** देता है (उसी Chrome विंडो में Split View के 2 चार्ट,
या 2×2 ग्रिड में 4 विंडो) तथा सेव किए गए लेआउट भी।

**Chrome Web Store:** [ChartTidy इंस्टॉल करें](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo)

> यह **TradingView वेब** संस्करण है। डेस्कटॉप (macOS) संस्करण अलग स्क्रिप्ट है और इस रिपॉज़िटरी में नहीं है।
>
> ChartTidy एक स्वतंत्र प्रोजेक्ट है और **TradingView से संबद्ध, प्रायोजित या समर्थित नहीं है**।
> TradingView, TradingView, Inc. का ट्रेडमार्क है।

## स्क्रीनशॉट

एक ही Chrome विंडो में साथ-साथ 2 असली TradingView चार्ट (**Split 2 / Split View**):

![ChartTidy Split 2 — एक ही Chrome विंडो में 2 असली TradingView चार्ट](docs/screenshots/cws/01-split-view-1280x800.png)

एक्सटेंशन पॉपअप:

<p align="center">
  <img src="docs/screenshots/popup-chart-split.png" width="300" alt="ChartTidy पॉपअप — Chart split टैब: Solo, Split 2, Split 4 और Saved layouts" />
  &nbsp;
  <img src="docs/screenshots/popup-shield.png" width="300" alt="ChartTidy पॉपअप — Shield टैब: ब्लॉकिंग टॉगल, आँकड़े और Scan & close popups" />
</p>

<p align="center"><sub>बाएँ: Chart split — Solo / Split 2 / Split 4 और Saved layouts। दाएँ: Shield — ब्लॉकिंग टॉगल, काउंटर और Scan &amp; close popups।</sub></p>

## विशेषताएँ

- **प्रोमो पॉपअप अपने आप बंद**: DOM संरचना (`modal-`/`dialog-`), भुगतान चेतावनी बैनर,
  CSS Modules प्रीफ़िक्स (`coupon-`, `countdownWrapper-` आदि), `coupon_popup` / `coupon_offer=true`
  लिंक और प्रोमो टेक्स्ट से कूपन/सेल/अपग्रेड पॉपअप पहचानता है। पहले ऐप के **Close** बटन पर क्लिक
  करता है; न होने पर `Escape` भेजता है, DOM हटाता है, बैकड्रॉप साफ़ करता है और स्क्रॉल बहाल करता है।
- **फ़्लोटिंग प्रोमो बैनर** (fixed/sticky) और भुगतान विफलता / सदस्यता निलंबित चेतावनी बैनर छिपाता है।
- **"Ad blocker detected" प्रोमो डायलॉग बंद करता है** (विज्ञापन-मुक्त पेवॉल)।
- **नेटवर्क अनुरोध ब्लॉक**: बंडल किए गए स्थिर `declarativeNetRequest` नियमसेट से केवल
  `tradingview.com` से शुरू होने वाले doubleclick, googlesyndication, Google Analytics, GTM,
  Facebook Pixel, Hotjar, Amplitude, Criteo, Taboola, Outbrain आदि डोमेन ब्लॉक होते हैं।
- **उपयोगकर्ता के इरादे का सम्मान**: Pricing/Upgrade/Subscribe क्लिक के अगले 4 सेकंड में खुला
  अपग्रेड मोडल बंद नहीं होता; लॉगिन/भुगतान फ़ॉर्म वाले मोडल कभी नहीं छुए जाते।
- **Watchlist on load**: केवल चार्ट पेज (`/chart`, `/chart/...`) पर चलता है। पेज लोड होने पर खुली
  Watchlist साइडबार को right toolbar के Watchlist टॉगल बटन से बंद करता है (4 प्रयास, 20 सेकंड
  टाइमआउट)। प्रति पेज लोड केवल **एक बार** बंद करता है — आप दोबारा खोलें तो फिर बंद नहीं करेगा।
- **अलग-अलग टॉगल**: मास्टर स्विच, प्रोमो पॉपअप, नेटवर्क ब्लॉकिंग, Watchlist on load।
- **आँकड़े**: वर्तमान टैब और कुल बंद पॉपअप की संख्या; आइकन पर बैज (`OFF` = बंद)।
- **"Scan & close popups" बटन**: खुले TradingView पेज को फिर से स्कैन करता है; इंस्टॉल से पहले खुले
  टैब में कंटेंट स्क्रिप्ट इंजेक्ट करता है।
- **असली TradingView मल्टी-चार्ट लेआउट** (एम्बेडेड विजेट नहीं): आपका असली लॉगिन सेशन, लेआउट,
  इंडिकेटर और ड्रॉइंग इस्तेमाल होते हैं।
  - **Split 2** — Chrome 155+ पर **Chrome Split View API** से उसी Chrome विंडो में 2 असली चार्ट
    साइड-बाय-साइड (बायाँ पैन वही रहता है, रीलोड नहीं; दायाँ पैन दूसरे खुले TradingView चार्ट टैब से,
    या डिफ़ॉल्ट XAUUSD, BTCUSDT, EURUSD, US500)। पुराने ब्राउज़र 2 पॉपअप विंडो पर फ़ॉलबैक करते हैं।
  - **Split 4** — 2×2 ग्रिड में 4 असली TradingView विंडो; दोबारा स्प्लिट करने पर मौजूदा विंडो पुनः उपयोग
    (आपके बदले चार्ट सुरक्षित); 4 → 2 पर अतिरिक्त एक्सटेंशन विंडो बंद।
  - **Solo (1 chart)** — सिंगल चार्ट पर वापस।
  - **Saved layouts** — 2/4 चार्ट लेआउट सेव, इनलाइन नाम बदलें (Enter सेव / Esc रद्द), हटाएँ, एक क्लिक में
    फिर खोलें (चार्ट DOM से असली सिंबल व टाइमफ़्रेम पढ़ता है); पहले से खुले लेआउट पर क्लिक करने से वही विंडो/टैब फोकस होता है।
- पूरी तरह लोकल: कोई डेटा संग्रह नहीं, कोई बाहरी अनुरोध नहीं।

## इंस्टॉल

### Chrome Web Store से (अनुशंसित)

1. [Chrome Web Store पर ChartTidy](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo) खोलें।
2. **Add to Chrome** पर क्लिक करके पुष्टि करें।
3. एक्सटेंशन को टूलबार पर पिन करें (पज़ल आइकन → 📌)।
4. `https://www.tradingview.com/` खोलें या रीलोड करें।
   - यदि TradingView टैब पहले से खुला है: एक्सटेंशन पॉपअप खोलें → **Scan & close popups**
     (एक्सटेंशन स्वयं content script inject करता है), या पेज रीलोड करें।

### सोर्स से (unpacked)

1. इस रिपॉज़िटरी को क्लोन या डाउनलोड करें।
2. `chrome://extensions` खोलें (Edge: `edge://extensions`)।
3. **Developer mode** चालू करें।
4. **Load unpacked** पर क्लिक करके `charttidy` रिपॉज़िटरी फ़ोल्डर चुनें।
5. एक्सटेंशन को टूलबार पर पिन करें (पज़ल आइकन → 📌)।
6. `https://www.tradingview.com/` खोलें या रीलोड करें।
   - यदि TradingView टैब पहले से खुला है: एक्सटेंशन पॉपअप खोलें → **Scan & close popups**
     (एक्सटेंशन स्वयं content script inject करता है), या पेज रीलोड करें।

## उपयोग

टूलबार पर एक्सटेंशन आइकन पर क्लिक करें। पॉपअप में 2 टैब हैं, डिफ़ॉल्ट रूप से **01 Chart split**:
**01 Chart split** और **02 Shield**।

| घटक | अर्थ |
|---|---|
| **Blocking engine** | मास्टर स्विच। बंद करने पर छिपाने वाला CSS हटता है, स्कैन रुकता है, नेटवर्क नियमसेट बंद होता है। |
| **Promo popups** | कूपन/सेल/अपग्रेड पॉपअप अपने आप बंद + फ़्लोटिंग प्रोमो बैनर छिपाता है। |
| **Ad & tracker requests** | `declarativeNetRequest` विज्ञापन/ट्रैकर डोमेन नियमसेट टॉगल। |
| **Watchlist on load** | चार्ट खुलने पर दायाँ Watchlist साइडबार अपने आप बंद (डिफ़ॉल्ट चालू)। |
| **Closed on this tab / Closed all time** | संभाले गए पॉपअप/बैनर की संख्या। |
| **Scan & close popups** | वर्तमान TradingView टैब के DOM को फिर स्कैन करें। |
| **Solo / Split 2 / Split 4** | सिंगल चार्ट / उसी विंडो में Split View 2 चार्ट / 2×2 चार 4 विंडो। |
| **Saved layouts** | मौजूदा 2/4 चार्ट लेआउट सेव करें, नाम बदलें, हटाएँ या फिर खोलें। |

## अनुमतियाँ और गोपनीयता

| अनुमति | उद्देश्य |
|---|---|
| `storage` | सेटिंग्स, आँकड़े, प्रति-टैब गिनती और स्प्लिट विंडो सूची (`storage.session`) सहेजता है। |
| `declarativeNetRequest` | विज्ञापन/ट्रैकर डोमेन ब्लॉक करने वाला बंडल किया गया नियमसेट। |
| `scripting` | खुले TradingView टैब पर "Scan & close popups" दबाने पर कंटेंट स्क्रिप्ट इंजेक्ट / चार्ट स्थिति पढ़ने हेतु। |
| `host_permissions` `*.tradingview.com` | केवल TradingView पर कंटेंट स्क्रिप्ट चलाना/इंजेक्ट करना और TradingView टैब URL पढ़ना। |

- **कोई डेटा संग्रह नहीं**, कोई एनालिटिक्स/टेलीमेट्री/सर्वर/रिमोट कोड नहीं; सेटिंग्स व सेव किए लेआउट केवल
  डिवाइस पर लोकल स्टोर होते हैं।
- गोपनीयता नीति: [PRIVACY.md](PRIVACY.md) (अंग्रेज़ी) · [PRIVACY.vi.md](PRIVACY.vi.md) (वियतनामी)।
- सार्वजनिक URL: रिपॉज़िटरी `https://github.com/superv-tech/charttidy`;
  गोपनीयता नीति `https://superv-tech.github.io/charttidy/privacy.html` (`/docs` से GitHub Pages चालू करने पर)।

## आवश्यकताएँ और सीमाएँ

- केवल `tradingview.com` और उसके सबडोमेन पर; Chrome 105+ आवश्यक (Split View के लिए Chrome 155+)।
- TradingView की पेड नेटिव मल्टी-चार्ट सुविधा अनलॉक नहीं होती; स्प्लिट असली TradingView टैब/विंडो खोलता है, RAM अधिक लगती है।
- बिना coupon/sale/upgrade संकेत वाले नेटिव विज्ञापन पकड़ में नहीं आ सकते।
- चार्टों के बीच क्रॉसहेयर/इंडिकेटर सिंक नहीं होते; OS विंडो मैनेजर स्थिति/आकार बदल सकता है।

## परीक्षण

Chrome में `tests/content-test.html` खोलें (लगभग 13 सेकंड प्रतीक्षा करें), या चलाएँ:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --virtual-time-budget=16000 --dump-dom \
  "file://$PWD/tests/content-test.html" | grep -o '<title>[^<]*</title>'
```

22 जाँचें (`ALL PASS` / `SOME FAILED`)।

## लाइसेंस

सोर्स कोड **MIT License** के अंतर्गत — देखें `LICENSE` (Copyright © 2026 RedEyesLabs)।
**Big Shoulders Display** फ़ॉन्ट SIL Open Font License 1.1 के साथ शामिल है (`popup/fonts/OFL.txt`)।

> पूरा विस्तृत दस्तावेज़ (इंस्टॉल विवरण, Split View API प्रवाह, मेंटेनेंस गाइड आदि) अंग्रेज़ी [README.md](README.md) में देखें।
