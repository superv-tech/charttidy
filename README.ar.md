# ChartTidy — إضافة ويب (مجموعة أدوات مساحة عمل TradingView)

**اللغات:** [English](README.md) · [Tiếng Việt](README.vi.md) · [简体中文](README.zh-CN.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md) · **العربية** · [Português](README.pt.md) · [Русский](README.ru.md) · [বাংলা](README.bn.md)

إضافة Manifest V3 لمتصفحات Chrome / Edge / Brave / Cốc Cốc — مجموعة أدوات لترتيب مساحة عمل
**TradingView web**: تحجب النوافذ الترويجية (كوبونات، تخفيضات، عدّاد تنازلي، ترقيات…) والإعلانات
والمتتبعات، وتُغلق شريط Watchlist الجانبي تلقائيًا في صفحات الرسم البياني، وتضيف **تخطيطات
TradingView حقيقية متعددة الرسوم البيانية** (رسمان في Split View داخل نافذة Chrome واحدة، أو
4 نوافذ بشبكة 2×2) مع حفظ التخطيطات.

**متجر Chrome الإلكتروني:** [تثبيت ChartTidy](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo)

> هذه نسخة **TradingView web**. نسخة سطح المكتب (macOS) تستخدم سكربتًا منفصلًا وليست جزءًا من هذا المستودع.
>
> ChartTidy مشروع مستقل و**غير تابع لـ TradingView ولا مدعوم أو معتمد منها**.
> TradingView علامة تجارية مملوكة لشركة TradingView, Inc.

## لقطات الشاشة

رسمان حقيقيان لـ TradingView جنبًا إلى جنب في نافذة Chrome واحدة (**Split 2 / Split View**):

![ChartTidy Split 2 — رسمان حقيقيان لـ TradingView في نافذة Chrome واحدة](docs/screenshots/cws/01-split-view-1280x800.png)

نافذة الإضافة:

<p align="center">
  <img src="docs/screenshots/popup-chart-split.png" width="300" alt="نافذة ChartTidy — تبويب Chart split: Solo وSplit 2 وSplit 4 وSaved layouts" />
  &nbsp;
  <img src="docs/screenshots/popup-shield.png" width="300" alt="نافذة ChartTidy — تبويب Shield: مفاتيح الحجب والإحصاءات وScan & close popups" />
</p>

<p align="center"><sub>يسارًا: Chart split — Solo / Split 2 / Split 4 وSaved layouts. يمينًا: Shield — مفاتيح الحجب والعدّادات وScan &amp; close popups.</sub></p>

## المزايا

- **إغلاق النوافذ الترويجية تلقائيًا**: يتعرّف على نوافذ الكوبون/التخفيض/الترقية عبر بنية DOM
  (`modal-`/`dialog-`)، لافتات تحذير الدفع، بادئات CSS Modules (`coupon-`, `countdownWrapper-`…)،
  روابط `coupon_popup` / `coupon_offer=true` ونص العروض. يضغط أولًا على زر **Close** الخاص بالتطبيق؛
  وإلا يرسل `Escape` ويزيل الـ DOM وينظف الخلفية ويستعيد التمرير.
- **إخفاء اللافتات الترويجية العائمة** (fixed/sticky) ولافتات فشل الدفع / تعليق الاشتراك.
- **إغلاق نافذة "Ad blocker detected"** (جدار دفع خالٍ من الإعلانات).
- **حجب طلبات الشبكة** إلى نطاقات الإعلانات/التتبع (doubleclick, googlesyndication,
  Google Analytics, GTM, Facebook Pixel, Hotjar, Amplitude, Criteo, Taboola, Outbrain…)
  عبر مجموعة قواعد ثابتة `declarativeNetRequest`، فقط للطلبات الصادرة من `tradingview.com`.
- **احترام إجراءات المستخدم**: نافذة الترقية التي تُفتح خلال 4 ثوانٍ بعد الضغط على
  Pricing/Upgrade/Subscribe لا تُغلق؛ والنوافذ التي تحتوي نماذج تسجيل دخول/دفع لا تُلمس أبدًا.
- **Watchlist on load**: يعمل فقط في صفحات الرسم البياني (`/chart`, `/chart/...`). بعد تحميل الصفحة
  يبحث عن شريط Watchlist المفتوح ويضغط زر Watchlist في شريط الأدوات الأيمن لإغلاقه (4 محاولات كحد
  أقصى، مهلة 20 ثانية). يُغلق **مرة واحدة** لكل تحميل صفحة: إذا أعدت فتحه فلن تُغلقه الإضافة مجددًا.
- **مفاتيح منفصلة**: المفتاح الرئيسي، النوافذ الترويجية، حجب الشبكة، Watchlist on load.
- **إحصاءات**: عدد النوافذ المغلقة في التبويب الحالي والإجمالي؛ شارة على الأيقونة (`OFF` عند الإيقاف).
- **زر "Scan & close popups"**: يعيد فحص صفحة TradingView المفتوحة؛ ويُدخل سكربت المحتوى في
  التبويبات التي كانت مفتوحة قبل التثبيت.
- **تخطيطات TradingView حقيقية متعددة الرسوم البيانية** (وليست ودجات مضمّنة): يستخدم جلستك وتخطيطاتك
  ومؤشراتك وأدوات الرسم الحقيقية.
  - **Split 2** — في Chrome 155+: يستخدم **Chrome Split View API** لوضع رسمين جنبًا إلى جنب **في
    نفس نافذة Chrome** (تبويبان فرعيان، بلا نافذتين منفصلتين). يبقى الرسم النشط في اللوحة اليسرى
    دون إعادة تحميل؛ واللوحة اليمنى من تبويب رسم TradingView آخر مفتوح أو من الرموز الافتراضية
    (XAUUSD, BTCUSDT, EURUSD, US500). المتصفحات القديمة تعود إلى نافذتي popup.
  - **Split 4** — 4 نوافذ TradingView حقيقية بشبكة 2×2 تملأ الشاشة؛ تُعاد استخدام النوافذ التي أنشأتها
    الإضافة عند التقسيم مجددًا (مع الحفاظ على تعديلاتك)؛ وعند التحويل 4 → 2 تُغلق النافذتان الزائدتان.
  - **Solo (1 chart)** — العودة إلى رسم بياني واحد.
  - **Saved layouts** — حفظ التخطيط الحالي (2/4 رسوم) وقراءة الرمز والفاصل الزمني الحقيقيين من DOM،
    إعادة التسمية داخل السطر (Enter حفظ / Esc إلغاء)، الحذف، وإعادة الفتح بنقرة؛ وإذا كان التخطيط
    مفتوحًا بالفعل فسيتم الانتقال إليه فقط.
- يعمل محليًا بالكامل: بلا جمع بيانات وبلا طلبات خارجية.

## التثبيت

### من متجر Chrome الإلكتروني (موصى به)

1. افتح [ChartTidy على متجر Chrome الإلكتروني](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo).
2. اضغط **Add to Chrome** ثم أكّد.
3. ثبّت الإضافة على شريط الأدوات (أيقونة القطعة → 📌).
4. افتح أو أعد تحميل `https://www.tradingview.com/`.
   - إذا كان تبويب TradingView مفتوحًا مسبقًا: افتح نافذة الإضافة → **Scan & close popups**
     (تحقن الإضافة سكربت المحتوى تلقائيًا)، أو أعد تحميل الصفحة.

### من المصدر (unpacked)

1. انسخ هذا المستودع أو نزّله.
2. افتح `chrome://extensions` (في Edge: `edge://extensions`).
3. فعّل **Developer mode**.
4. اضغط **Load unpacked** واختر مجلد المستودع `charttidy`.
5. ثبّت الإضافة على شريط الأدوات (أيقونة القطعة → 📌).
6. افتح أو أعد تحميل `https://www.tradingview.com/`.
   - إذا كان تبويب TradingView مفتوحًا مسبقًا: افتح نافذة الإضافة → **Scan & close popups**
     (تحقن الإضافة سكربت المحتوى تلقائيًا)، أو أعد تحميل الصفحة.

## الاستخدام

اضغط أيقونة الإضافة. تحتوي النافذة على تبويبين، الافتراضي **01 Chart split**: **01 Chart split** و **02 Shield**.

| العنصر | المعنى |
|---|---|
| **Blocking engine** | المفتاح الرئيسي. عند الإيقاف → إزالة CSS الإخفاء، إيقاف الفحص، تعطيل قواعد الشبكة. |
| **Promo popups** | إغلاق نوافذ الكوبون/التخفيض/الترقية تلقائيًا + إخفاء اللافتات الترويجية العائمة. |
| **Ad & tracker requests** | تشغيل/إيقاف مجموعة قواعد `declarativeNetRequest` لحجب نطاقات الإعلانات/التتبع. |
| **Watchlist on load** | إغلاق شريط Watchlist الأيمن تلقائيًا عند فتح الرسم (مفعّل افتراضيًا). |
| **Closed on this tab / Closed all time** | إحصاءات النوافذ/اللافتات التي تمت معالجتها. |
| **Scan & close popups** | إعادة فحص DOM لتبويب TradingView الحالي. |
| **Solo / Split 2 / Split 4** | رسم واحد / رسمان في Split View بنفس النافذة / 4 نوافذ حقيقية 2×2. |
| **Saved layouts** | حفظ/إعادة تسمية/حذف/إعادة فتح تخطيطات 2 أو 4 رسوم. |

## الأذونات والخصوصية

| الإذن | الغرض |
|---|---|
| `storage` | حفظ الإعدادات والإحصاءات وعدّادات التبويبات وقائمة نوافذ التقسيم (`storage.session`). |
| `declarativeNetRequest` | مجموعة قواعد ثابتة لحجب نطاقات الإعلانات/التتبع. |
| `scripting` | إدخال سكربت المحتوى عند الضغط على "Scan & close popups" في تبويب TradingView مفتوح / قراءة حالة الرسم. |
| `host_permissions` `*.tradingview.com` | تشغيل/إدخال سكربت المحتوى على TradingView فقط وقراءة عناوين تبويبات TradingView. |

- **لا يجمع أي بيانات**: بلا تحليلات أو تتبع أو خوادم أو كود عن بُعد؛ الإعدادات والتخطيطات المحفوظة تبقى على الجهاز.
- سياسة الخصوصية: [PRIVACY.md](PRIVACY.md) (الإنجليزية) · [PRIVACY.vi.md](PRIVACY.vi.md) (الفيتنامية).
- الروابط العامة: المستودع `https://github.com/superv-tech/charttidy`؛
  سياسة الخصوصية `https://superv-tech.github.io/charttidy/privacy.html` (بعد تفعيل GitHub Pages على `/docs`).

## المتطلبات والقيود

- يعمل فقط على `tradingview.com` ونطاقاته الفرعية؛ يتطلب Chrome 105+ (وSplit View في نافذة واحدة يتطلب Chrome 155+).
- لا يفتح مزايا TradingView المدفوعة للتخطيطات المتعددة أصلًا؛ التقسيم يفتح تبويبات/نوافذ TradingView حقيقية ويستهلك ذاكرة أكبر.
- قد لا تُكتشف الإعلانات الأصلية (بدون مؤشرات كوبون/تخفيض/ترقية).
- المؤشرات/التقاطع غير متزامنة بين الرسوم؛ قد يعدّل مدير نوافذ النظام الموضع/الحجم.

## الاختبار

افتح `tests/content-test.html` في Chrome (انتظر ~13 ثانية) أو شغّل:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --virtual-time-budget=16000 --dump-dom \
  "file://$PWD/tests/content-test.html" | grep -o '<title>[^<]*</title>'
```

22 فحصًا (`ALL PASS` / `SOME FAILED`).

## الترخيص

الكود المصدري تحت **MIT License** — انظر `LICENSE` (Copyright © 2026 RedEyesLabs).
الخط **Big Shoulders Display** مُرفق بترخيص SIL Open Font License 1.1 (`popup/fonts/OFL.txt`).

> للتوثيق الكامل (تفاصيل التثبيت، تدفق Split View API، الصيانة…) راجع [README.md](README.md) بالإنجليزية.
