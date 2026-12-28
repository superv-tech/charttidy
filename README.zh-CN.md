# ChartTidy — 网页扩展（TradingView 工作区工具箱）

**语言：** [English](README.md) · [Tiếng Việt](README.vi.md) · **简体中文** · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md) · [Português](README.pt.md) · [Русский](README.ru.md) · [বাংলা](README.bn.md)

适用于 Chrome / Edge / Brave / Cốc Cốc 的 Manifest V3 扩展——用于整理
**TradingView 网页版**工作区：拦截促销弹窗（coupon、促销、倒计时、升级……）与广告/跟踪器，
在图表页自动收起自选列表（Watchlist）侧边栏，并提供**真正的多图表 TradingView 布局**
（同一 Chrome 窗口内 2 个图表的 Split View，或 2×2 的 4 个窗口）以及已保存布局。

**Chrome 应用商店：** [安装 ChartTidy](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo)

> 这是 **TradingView 网页版**版本。桌面版（macOS）使用单独脚本，不在本仓库中。
>
> ChartTidy 是独立项目，**与 TradingView 无关联，也未获得其赞助或认可**。
> TradingView 是 TradingView, Inc. 的商标。

## 截图

同一 Chrome 窗口内并排显示 2 个真实 TradingView 图表（**Split 2 / Split View**）：

![ChartTidy Split 2 — 同一 Chrome 窗口内的 2 个真实 TradingView 图表](docs/screenshots/cws/01-split-view-1280x800.png)

扩展弹窗：

<p align="center">
  <img src="docs/screenshots/popup-chart-split.png" width="300" alt="ChartTidy 弹窗 — Chart split 标签页：Solo、Split 2、Split 4 与 Saved layouts" />
  &nbsp;
  <img src="docs/screenshots/popup-shield.png" width="300" alt="ChartTidy 弹窗 — Shield 标签页：拦截开关、统计与 Scan & close popups" />
</p>

<p align="center"><sub>左：Chart split — Solo / Split 2 / Split 4 与 Saved layouts。右：Shield — 拦截开关、计数与 Scan &amp; close popups。</sub></p>

## 功能

- **自动关闭促销弹窗**：根据 DOM 结构（`modal-`/`dialog-`）、支付警告横幅、CSS Modules
  前缀（`coupon-`、`countdownWrapper-` 等）、`coupon_popup` / `coupon_offer=true` 链接以及促销文案
  识别优惠券/促销/升级弹窗。优先点击应用自带的 **Close** 按钮；否则回退到发送 `Escape`、
  移除 DOM、清理遮罩并恢复滚动。
- **隐藏悬浮促销横幅**（fixed/sticky）以及支付失败 / 订阅暂停警告横幅。
- **关闭 “Ad blocker detected” 提示弹窗**（广告拦截检测/无广告付费墙）。
- **屏蔽广告与跟踪器请求**：通过内置静态 `declarativeNetRequest` 规则集，仅拦截来自
  `tradingview.com` 的 doubleclick、googlesyndication、Google Analytics、GTM、Facebook Pixel、
  Hotjar、Amplitude、Criteo、Taboola、Outbrain 等域名请求。
- **尊重用户操作**：刚点击 Pricing/Upgrade/Subscribe 后 4 秒内打开的升级弹窗不会被关闭；
  含登录/支付表单的弹窗永不处理。
- **Watchlist on load**：仅在图表页（`/chart`、`/chart/...`）生效。页面加载后查找已打开的自选列表
  侧边栏，点击右侧工具栏的 Watchlist 切换按钮将其收起；每次加载最多重试 4 次、20 秒超时，
  且只关闭**一次**——你自己重新打开后不会再被关闭。
- **独立开关**：总开关、促销弹窗、网络拦截、Watchlist on load。
- **统计**：当前标签页与总计关闭数量；工具栏图标徽标显示计数（关闭时显示 `OFF`）。
- **“Scan & close popups” 按钮**：重新扫描当前 TradingView 页面；可向安装前已打开的标签页注入内容脚本。
- **真正的 TradingView 多图表布局**（非内嵌 widget）：使用你真实的登录会话、布局、指标和绘图工具。
  - **Split 2** — Chrome 155+ 使用 **Chrome Split View API**，在同一 Chrome 窗口中以两个子标签页并排显示
    2 个真实图表（当前图表保持左侧、不刷新；右侧取自其他已打开的 TradingView 图表标签页，
    否则使用默认品种 XAUUSD、BTCUSDT、EURUSD、US500）。不支持该 API 的浏览器回退为两个独立弹窗并排。
  - **Split 4** — 4 个真实 TradingView 窗口按 2×2 铺满当前屏幕；再次拆分时复用已创建窗口并保留
    你调整过的图表；4 → 2 时关闭多余的两个扩展创建窗口。
  - **Solo (1 chart)** — 返回单图表视图。
  - **Saved layouts** — 保存/重命名/删除/一键重新打开 2 或 4 图表布局（从图表 DOM 读取真实品种与周期）；
    已打开的布局会智能切换，不会重复创建。
- 完全本地运行：不收集数据，不向外发送请求。

## 安装

### 从 Chrome 应用商店安装（推荐）

1. 打开 [Chrome 应用商店中的 ChartTidy](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo)。
2. 点击 **Add to Chrome** 并确认。
3. 将扩展固定到工具栏（拼图图标 → 📌）。
4. 打开或刷新 `https://www.tradingview.com/`。
   - 若 TradingView 标签页已提前打开：打开扩展弹窗 → **Scan & close popups**（会自动注入内容脚本），
     或直接刷新页面。

### 从源码加载（unpacked）

1. 克隆或下载本仓库。
2. 打开 `chrome://extensions`（Edge：`edge://extensions`）。
3. 开启 **Developer mode**。
4. 点击 **Load unpacked**，选择 `charttidy` 仓库文件夹。
5. 将扩展固定到工具栏（拼图图标 → 📌）。
6. 打开或刷新 `https://www.tradingview.com/`。
   - 若 TradingView 标签页已提前打开：打开扩展弹窗 → **Scan & close popups**（会自动注入内容脚本），
     或直接刷新页面。

## 使用

点击工具栏的扩展图标。弹窗有两个标签页，默认打开 **01 Chart split**：**01 Chart split** 与 **02 Shield**。

| 组件 | 作用 |
|---|---|
| **Blocking engine** | 总开关。关闭后移除隐藏 CSS、停止扫描、禁用网络规则集。 |
| **Promo popups** | 自动关闭优惠券/促销/升级弹窗并隐藏悬浮促销横幅。 |
| **Ad & tracker requests** | 开关 `declarativeNetRequest` 广告/跟踪器域名拦截规则集。 |
| **Watchlist on load** | 进入图表页时自动收起右侧 Watchlist 侧边栏（默认开启）。 |
| **Closed on this tab / Closed all time** | 已处理弹窗/横幅统计。 |
| **Scan & close popups** | 重新扫描当前 TradingView 标签页 DOM。 |
| **Solo / Split 2 / Split 4** | 单图表 / 同窗口 Split View 双图表 / 2×2 四窗口真实图表。 |
| **Saved layouts** | 保存当前 2/4 图表布局、内联重命名（Enter 保存 / Esc 取消）、删除、重新打开。 |

## 权限与隐私

| 权限 | 用途 |
|---|---|
| `storage` | 保存设置、统计、按标签页计数及拆分窗口列表（`storage.session`）。 |
| `declarativeNetRequest` | 内置规则集，拦截广告/跟踪器域名。 |
| `scripting` | 点击 “Scan & close popups” 时向已打开的 TradingView 标签页注入内容脚本 / 读取当前图表状态。 |
| `host_permissions` `*.tradingview.com` | 仅在 TradingView 上运行内容脚本、读取 TradingView 标签页 URL。 |

- **不收集任何数据**，无分析/遥测/服务器，无远程代码；设置、已保存布局与计数仅保存在本地。
- 隐私政策：[PRIVACY.md](PRIVACY.md)（英文）· [PRIVACY.vi.md](PRIVACY.vi.md)（越南文）。
- 公开地址：仓库 `https://github.com/superv-tech/charttidy`；
  隐私政策 `https://superv-tech.github.io/charttidy/privacy.html`（启用 GitHub Pages 的 `/docs` 后可用）。

## 要求与限制

- 仅支持 `tradingview.com` 及其子域名；需要 Chrome 105+（Split View 需要 Chrome 155+）。
- 不会解锁 TradingView 付费原生多图表功能；拆分功能打开的是真实 TradingView 标签页/窗口，较占内存。
- 原生广告（不含 coupon/sale/upgrade 特征的图表/观点内容）可能无法识别。
- 跨图表十字线/指标不同步；操作系统的窗口管理器可能调整窗口位置/大小。

## 测试

用 Chrome 打开 `tests/content-test.html`（等待约 13 秒），或运行：

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --virtual-time-budget=16000 --dump-dom \
  "file://$PWD/tests/content-test.html" | grep -o '<title>[^<]*</title>'
```

包含 22 项检查（`ALL PASS` / `SOME FAILED`）。

## 许可证

源代码采用 **MIT License** — 见 `LICENSE`（Copyright © 2026 RedEyesLabs）。
**Big Shoulders Display** 字体随附 SIL Open Font License 1.1（`popup/fonts/OFL.txt`）。

> 完整的详细文档（安装细节、Split View API 流程、维护指南等）请参阅英文版 [README.md](README.md)。
