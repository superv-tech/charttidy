# ChartTidy — Веб-расширение (инструментарий для рабочего пространства TradingView)

**Языки:** [English](README.md) · [Tiếng Việt](README.vi.md) · [简体中文](README.zh-CN.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md) · [Português](README.pt.md) · **Русский** · [বাংলা](README.bn.md)

Расширение Manifest V3 для Chrome / Edge / Brave / Cốc Cốc — набор инструментов, который
приводит в порядок рабочее пространство **TradingView web**: блокирует промо-попапы (купоны,
распродажи, таймеры, апгрейды…), рекламу и трекеры, автоматически сворачивает боковую панель
Watchlist на страницах графиков и добавляет **настоящие мультиграфические макеты TradingView**
(2 графика в Split View в одном окне Chrome или 4 окна сеткой 2×2) с сохранёнными макетами.

**Chrome Web Store:** [Установить ChartTidy](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo)

> Это версия для **TradingView web**. Версия для Desktop (macOS) использует отдельный скрипт и
> в этот репозиторий не входит.
>
> ChartTidy — независимый проект, **не связанный с TradingView, не спонсируемый и не одобренный
> TradingView**. TradingView — товарный знак TradingView, Inc.

## Скриншоты

Два настоящих графика TradingView рядом в одном окне Chrome (**Split 2 / Split View**):

![ChartTidy Split 2 — два настоящих графика TradingView в одном окне Chrome](docs/screenshots/cws/01-split-view-1280x800.png)

Попап расширения:

<p align="center">
  <img src="docs/screenshots/popup-chart-split.png" width="300" alt="Попап ChartTidy — вкладка Chart split: Solo, Split 2, Split 4 и Saved layouts" />
  &nbsp;
  <img src="docs/screenshots/popup-shield.png" width="300" alt="Попап ChartTidy — вкладка Shield: переключатели блокировки, статистика и Scan & close popups" />
</p>

<p align="center"><sub>Слева: Chart split — Solo / Split 2 / Split 4 и Saved layouts. Справа: Shield — переключатели блокировки, счётчики и Scan &amp; close popups.</sub></p>

## Возможности

- **Автозакрытие промо-попапов**: распознаёт попапы купонов/распродаж/апгрейдов по структуре DOM
  (`modal-`/`dialog-`), баннерам об оплате, префиксам CSS Modules (`coupon-`, `countdownWrapper-`
  и др.), ссылкам `coupon_popup` / `coupon_offer=true` и промо-тексту. Сначала нажимает кнопку
  **Close** самого приложения; иначе отправляет `Escape`, удаляет DOM, убирает backdrop и
  восстанавливает прокрутку.
- **Скрывает плавающие промо-баннеры** (fixed/sticky) и баннеры ошибки оплаты / приостановки подписки.
- **Закрывает диалог «Ad blocker detected»** (пейволл без рекламы).
- **Блокирует сетевые запросы** к рекламным/трекерным доменам (doubleclick, googlesyndication,
  Google Analytics, GTM, Facebook Pixel, Hotjar, Amplitude, Criteo, Taboola, Outbrain…) через
  встроенный статический набор правил `declarativeNetRequest`, только для запросов с `tradingview.com`.
- **Уважает осознанные действия**: окно апгрейда, открытое в течение 4 секунд после клика по
  Pricing/Upgrade/Subscribe, не закрывается; окна с формами входа/оплаты не трогаются никогда.
- **Watchlist on load**: работает только на страницах графиков (`/chart`, `/chart/...`). После
  загрузки страницы находит открытую панель Watchlist и нажимает кнопку Watchlist на правой
  панели инструментов, чтобы её свернуть (до 4 попыток, таймаут 20 с). Сворачивает **один раз**
  за загрузку страницы: если открыть снова, расширение её не трогает.
- **Отдельные переключатели**: общий, промо-попапы, блокировка сети, Watchlist on load.
- **Статистика**: закрытые попапы на текущей вкладке и всего; счётчик на значке (`OFF` — выключено).
- **Кнопка «Scan & close popups»**: пересканирует открытую страницу TradingView; внедряет
  content script во вкладки, открытые до установки расширения.
- **Настоящие мультиграфические макеты TradingView** (не встроенные виджеты): используются ваша
  реальная сессия, макеты, индикаторы и инструменты рисования.
  - **Split 2** — в Chrome 155+: **Chrome Split View API** размещает 2 графика рядом **в одном окне
    Chrome** (две дочерние вкладки, без двух отдельных окон). Активный график остаётся слева без
    перезагрузки; правая панель берётся из другой открытой вкладки TradingView или из символов по
    умолчанию (XAUUSD, BTCUSDT, EURUSD, US500). Старые браузеры переходят на 2 popup-окна.
  - **Split 4** — 4 настоящих окна TradingView сеткой 2×2 на весь экран; окна, созданные
    расширением, используются повторно при новом разделении (ваши настройки графиков сохраняются);
    при 4 → 2 лишние 2 окна, созданные расширением, закрываются.
  - **Solo (1 chart)** — вернуться к одному графику.
  - **Saved layouts** — сохранить текущий макет 2/4 графиков (символ и таймфрейм читаются из DOM
    графика), переименовать прямо в списке (Enter — сохранить / Esc — отмена), удалить, открыть
    заново одним кликом; уже открытый макет просто получает фокус.
- Полностью локальная работа: без сбора данных и внешних запросов.

## Установка

### Из Chrome Web Store (рекомендуется)

1. Откройте [ChartTidy в Chrome Web Store](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo).
2. Нажмите **Add to Chrome** и подтвердите.
3. Закрепите расширение на панели инструментов (значок пазла → 📌).
4. Откройте или перезагрузите `https://www.tradingview.com/`.
   - Если вкладка TradingView уже была открыта: откройте попап → **Scan & close popups**
     (расширение само внедрит content script), или перезагрузите страницу.

### Из исходников (unpacked)

1. Клонируйте или скачайте этот репозиторий.
2. Откройте `chrome://extensions` (Edge: `edge://extensions`).
3. Включите **Developer mode**.
4. Нажмите **Load unpacked** и выберите папку репозитория `charttidy`.
5. Закрепите расширение на панели инструментов (значок пазла → 📌).
6. Откройте или перезагрузите `https://www.tradingview.com/`.
   - Если вкладка TradingView уже была открыта: откройте попап → **Scan & close popups**
     (расширение само внедрит content script), или перезагрузите страницу.

## Использование

Нажмите значок расширения. В попапе 2 вкладки, по умолчанию открыта **01 Chart split**:
**01 Chart split** и **02 Shield**.

| Элемент | Назначение |
|---|---|
| **Blocking engine** | Общий переключатель. Выкл. → убирает скрывающий CSS, останавливает сканирование, отключает сетевые правила. |
| **Promo popups** | Автозакрытие попов купонов/распродаж/апгрейдов + скрытие плавающих промо-баннеров. |
| **Ad & tracker requests** | Вкл/выкл набора правил `declarativeNetRequest` для рекламных/трекерных доменов. |
| **Watchlist on load** | Автосворачивание правой панели Watchlist при открытии графика (включено по умолчанию). |
| **Closed on this tab / Closed all time** | Статистика обработанных попапов/баннеров. |
| **Scan & close popups** | Пересканировать DOM текущей вкладки TradingView. |
| **Solo / Split 2 / Split 4** | Один график / 2 графика в Split View в одном окне / 4 реальных окна 2×2. |
| **Saved layouts** | Сохранить, переименовать, удалить и открыть макеты из 2 или 4 графиков. |

## Разрешения и конфиденциальность

| Разрешение | Назначение |
|---|---|
| `storage` | Хранит настройки, статистику, счётчики по вкладкам и список разделённых окон (`storage.session`). |
| `declarativeNetRequest` | Статический набор правил блокировки рекламных/трекерных доменов. |
| `scripting` | Внедряет content script при нажатии «Scan & close popups» на открытой вкладке TradingView / читает состояние графика. |
| `host_permissions` `*.tradingview.com` | Запуск/внедрение content script только на TradingView и чтение URL вкладок TradingView. |

- **Никакого сбора данных**: без аналитики, телеметрии, серверов и удалённого кода; настройки и
  сохранённые макеты остаются на устройстве.
- Политика конфиденциальности: [PRIVACY.md](PRIVACY.md) (английский) · [PRIVACY.vi.md](PRIVACY.vi.md) (вьетнамский).
- Публичные URL: репозиторий `https://github.com/superv-tech/charttidy`;
  политика конфиденциальности `https://superv-tech.github.io/charttidy/privacy.html` (после включения GitHub Pages из `/docs`).

## Требования и ограничения

- Работает только на `tradingview.com` и поддоменах; требуется Chrome 105+ (Split View в одном окне — Chrome 155+).
- Не разблокирует платные нативные мультиграфические функции TradingView; разделение открывает реальные вкладки/окна и расходует RAM.
- Нативная реклама без признаков купона/распродажи/апгрейда может не обнаруживаться.
- Перекрестие/индикаторы не синхронизируются между графиками; оконный менеджер ОС может менять позицию/размер.

## Тестирование

Откройте `tests/content-test.html` в Chrome (подождите ~13 с) или выполните:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --virtual-time-budget=16000 --dump-dom \
  "file://$PWD/tests/content-test.html" | grep -o '<title>[^<]*</title>'
```

22 проверки (`ALL PASS` / `SOME FAILED`).

## Лицензия

Исходный код распространяется по **MIT License** — см. `LICENSE` (Copyright © 2026 RedEyesLabs).
Шрифт **Big Shoulders Display** включён по SIL Open Font License 1.1 (`popup/fonts/OFL.txt`).

> Полная документация (детали установки, механизм Split View API, обслуживание…) — в английском [README.md](README.md).
