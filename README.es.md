# ChartTidy — Extensión web (kit de herramientas para el espacio de trabajo de TradingView)

**Idiomas:** [English](README.md) · [Tiếng Việt](README.vi.md) · [简体中文](README.zh-CN.md) · [हिन्दी](README.hi.md) · **Español** · [Français](README.fr.md) · [العربية](README.ar.md) · [Português](README.pt.md) · [Русский](README.ru.md) · [বাংলা](README.bn.md)

Extensión Manifest V3 para Chrome / Edge / Brave / Cốc Cốc — un kit que ordena el espacio de
trabajo de **TradingView web**: bloquea popups promocionales (cupones, rebajas, cuentas atrás,
mejoras…) y anuncios/rastreadores, recoge automáticamente la barra lateral de Watchlist en las
páginas de gráfico y añade **diseños reales de múltiples gráficos de TradingView** (2 gráficos
en Split View dentro de una misma ventana de Chrome, o 4 ventanas en una cuadrícula 2×2) con
diseños guardados.

**Chrome Web Store:** [Instalar ChartTidy](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo)

> Esta es la versión para **TradingView web**. La versión de escritorio (macOS) usa un script
> aparte y no forma parte de este repositorio.
>
> ChartTidy es un proyecto independiente y **no está afiliado, patrocinado ni respaldado por
> TradingView**. TradingView es una marca registrada de TradingView, Inc.

## Capturas de pantalla

Dos gráficos reales de TradingView lado a lado en una sola ventana de Chrome (**Split 2 / Split View**):

![ChartTidy Split 2 — dos gráficos reales de TradingView en una sola ventana de Chrome](docs/screenshots/cws/01-split-view-1280x800.png)

Popup de la extensión:

<p align="center">
  <img src="docs/screenshots/popup-chart-split.png" width="300" alt="Popup de ChartTidy — pestaña Chart split: Solo, Split 2, Split 4 y Saved layouts" />
  &nbsp;
  <img src="docs/screenshots/popup-shield.png" width="300" alt="Popup de ChartTidy — pestaña Shield: interruptores de bloqueo, estadísticas y Scan & close popups" />
</p>

<p align="center"><sub>Izquierda: Chart split — Solo / Split 2 / Split 4 y Saved layouts. Derecha: Shield — interruptores de bloqueo, contadores y Scan &amp; close popups.</sub></p>

## Funciones

- **Cierre automático de popups promocionales**: detecta popups de cupón/rebaja/mejora por la
  estructura DOM (`modal-`/`dialog-`), banners de aviso de pago, prefijos de CSS Modules
  (`coupon-`, `countdownWrapper-`, etc.), enlaces `coupon_popup` / `coupon_offer=true` y texto
  promocional. Intenta primero hacer clic en el botón **Close** de la propia app; si no, envía
  `Escape`, elimina el DOM, limpia el fondo y restaura el scroll.
- **Oculta banners promocionales flotantes** (fixed/sticky) y banners de pago fallido/suscripción
  suspendida.
- **Cierra el diálogo "Ad blocker detected"** (muro de pago sin anuncios).
- **Bloquea solicitudes de red** a dominios de publicidad/rastreo (doubleclick, googlesyndication,
  Google Analytics, GTM, Facebook Pixel, Hotjar, Amplitude, Criteo, Taboola, Outbrain…) mediante
  un conjunto de reglas estático de `declarativeNetRequest`, solo para solicitudes originadas en
  `tradingview.com`.
- **Respeta acciones deliberadas**: un modal de mejora abierto en los 4 segundos siguientes a
  hacer clic en Pricing/Upgrade/Subscribe no se cierra; los modales con formularios de
  inicio de sesión/pago nunca se tocan.
- **Watchlist on load**: solo se ejecuta en páginas de gráfico (`/chart`, `/chart/...`). Al
  cargar la página, recoge la barra lateral Watchlist abierta haciendo clic en el botón de
  Watchlist de la barra derecha (máx. 4 intentos, 20 s). Se cierra **una vez** por carga de
  página: si la vuelves a abrir, la extensión no la cierra de nuevo.
- **Interruptores individuales**: maestro, popups promocionales, bloqueo de red, Watchlist on load.
- **Estadísticas**: popups cerrados en la pestaña actual y en total; insignia en el icono
  (`OFF` si está apagada).
- **Botón "Scan & close popups"**: reescanea la página de TradingView abierta; inyecta el
  content script en pestañas abiertas antes de instalar la extensión.
- **Diseños reales de múltiples gráficos de TradingView** (no widgets incrustados): usa tu sesión,
  diseños, indicadores y dibujos reales.
  - **Split 2** — en Chrome 155+: usa la **Chrome Split View API** para poner 2 gráficos uno al lado
    del otro **en la misma ventana de Chrome** (dos pestañas hijas, sin ventanas separadas). El
    gráfico activo queda a la izquierda sin recargar; el panel derecho sale de otra pestaña de
    gráfico abierta o de símbolos por defecto (XAUUSD, BTCUSDT, EURUSD, US500). Los navegadores
    sin esta API vuelven a 2 ventanas popup.
  - **Split 4** — 4 ventanas reales de TradingView en una cuadrícula 2×2 que llena la pantalla;
    las ventanas creadas por la extensión se reutilizan al volver a dividir (conservando los
    gráficos ajustados); al pasar de 4 → 2 se cierran las 2 ventanas sobrantes de la extensión.
  - **Solo (1 gráfico)** — vuelve a un único gráfico.
  - **Saved layouts** — guarda el diseño actual de 2/4 gráficos (lee símbolo y temporalidad reales
    del DOM del gráfico), renombra en línea (Enter guardar / Esc cancelar), borra y reabre con un
    clic; si un diseño ya está abierto, solo cambia el foco a esa pestaña/ventana.
- Funciona totalmente en local: sin recogida de datos ni solicitudes externas.

## Instalación

### Desde Chrome Web Store (recomendado)

1. Abre [ChartTidy en Chrome Web Store](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo).
2. Haz clic en **Add to Chrome** y confirma.
3. Fija la extensión en la barra de herramientas (icono de pieza → 📌).
4. Abre o recarga `https://www.tradingview.com/`.
   - Si ya tenías una pestaña de TradingView abierta: abre el popup → **Scan & close popups**
     (la extensión inyecta el content script), o recarga la página.

### Desde el código fuente (unpacked)

1. Clona o descarga este repositorio.
2. Abre `chrome://extensions` (Edge: `edge://extensions`).
3. Activa **Developer mode**.
4. Haz clic en **Load unpacked** y elige la carpeta del repositorio `charttidy`.
5. Fija la extensión en la barra de herramientas (icono de pieza → 📌).
6. Abre o recarga `https://www.tradingview.com/`.
   - Si ya tenías una pestaña de TradingView abierta: abre el popup → **Scan & close popups**
     (la extensión inyecta el content script), o recarga la página.

## Uso

Haz clic en el icono de la extensión. El popup tiene 2 pestañas, con **01 Chart split** abierta
por defecto: **01 Chart split** y **02 Shield**.

| Componente | Significado |
|---|---|
| **Blocking engine** | Interruptor maestro. Apagado → quita el CSS de ocultación, detiene el escaneo, desactiva las reglas de red. |
| **Promo popups** | Cierra popups de cupón/rebaja/mejora y oculta banners promocionales flotantes. |
| **Ad & tracker requests** | Activa/desactiva el conjunto de reglas `declarativeNetRequest` de anuncios/rastreadores. |
| **Watchlist on load** | Recoge la barra lateral Watchlist al abrir un gráfico (activado por defecto). |
| **Closed on this tab / Closed all time** | Estadísticas de popups/banners gestionados. |
| **Scan & close popups** | Reescanea el DOM de la pestaña actual de TradingView. |
| **Solo / Split 2 / Split 4** | Un gráfico / 2 gráficos en Split View en la misma ventana / 4 ventanas reales 2×2. |
| **Saved layouts** | Guardar, renombrar, borrar y reabrir diseños de 2 o 4 gráficos. |

## Permisos y privacidad

| Permiso | Finalidad |
|---|---|
| `storage` | Guarda ajustes, estadísticas, contadores por pestaña y lista de ventanas divididas (`storage.session`). |
| `declarativeNetRequest` | Conjunto de reglas estático que bloquea dominios de anuncios/rastreadores. |
| `scripting` | Inyecta el content script al pulsar "Scan & close popups" en una pestaña de TradingView ya abierta / lee el estado del gráfico. |
| `host_permissions` `*.tradingview.com` | Ejecuta/inyecta el content script solo en TradingView y lee URLs de pestañas de TradingView. |

- **No recoge ningún dato**: sin analítica, telemetría, servidores ni código remoto; los ajustes y
  diseños guardados se quedan en el dispositivo.
- Política de privacidad: [PRIVACY.md](PRIVACY.md) (inglés) · [PRIVACY.vi.md](PRIVACY.vi.md) (vietnamita).
- URL públicas: repositorio `https://github.com/superv-tech/charttidy`;
  política de privacidad `https://superv-tech.github.io/charttidy/privacy.html` (tras activar GitHub Pages en `/docs`).

## Requisitos y limitaciones

- Solo funciona en `tradingview.com` y subdominios; requiere Chrome 105+ (Split View en una ventana, Chrome 155+).
- No desbloquea las funciones nativas de pago de TradingView; los diseños abren pestañas/ventanas
  reales de TradingView y consumen RAM.
- Los anuncios nativos (sin marcas de cupón/rebaja/mejora) pueden no detectarse.
- El crosshair/indicadores no se sincronizan entre gráficos; el gestor de ventanas del SO puede
  ajustar posición/tamaño.

## Pruebas

Abre `tests/content-test.html` en Chrome (espera ~13 s) o ejecuta:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --virtual-time-budget=16000 --dump-dom \
  "file://$PWD/tests/content-test.html" | grep -o '<title>[^<]*</title>'
```

22 comprobaciones (`ALL PASS` / `SOME FAILED`).

## Licencia

Código fuente bajo **MIT License** — ver `LICENSE` (Copyright © 2026 RedEyesLabs).
La fuente **Big Shoulders Display** se incluye bajo SIL Open Font License 1.1 (`popup/fonts/OFL.txt`).

> Para la documentación completa (detalles de instalación, flujo de Split View API, mantenimiento…)
> consulta el [README.md](README.md) en inglés.
