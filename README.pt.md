# ChartTidy — Extensão web (kit de ferramentas para o workspace do TradingView)

**Idiomas:** [English](README.md) · [Tiếng Việt](README.vi.md) · [简体中文](README.zh-CN.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md) · **Português** · [Русский](README.ru.md) · [বাংলা](README.bn.md)

Extensão Manifest V3 para Chrome / Edge / Brave / Cốc Cốc — um kit que organiza o workspace do
**TradingView web**: bloqueia popups promocionais (cupons, promoções, contagem regressiva,
upgrade…) e anúncios/rastreadores, recolhe automaticamente a barra lateral Watchlist nas páginas
de gráfico e adiciona **layouts reais de vários gráficos do TradingView** (2 gráficos em Split
View dentro da mesma janela do Chrome, ou 4 janelas em grade 2×2) com layouts salvos.

**Chrome Web Store:** [Instalar o ChartTidy](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo)

> Esta é a versão para **TradingView web**. A versão Desktop (macOS) usa um script separado e não
> faz parte deste repositório.
>
> ChartTidy é um projeto independente e **não é afiliado, patrocinado nem endossado pelo
> TradingView**. TradingView é marca registrada da TradingView, Inc.

## Capturas de tela

Dois gráficos reais do TradingView lado a lado em uma única janela do Chrome (**Split 2 / Split View**):

![ChartTidy Split 2 — dois gráficos reais do TradingView em uma única janela do Chrome](docs/screenshots/cws/01-split-view-1280x800.png)

Popup da extensão:

<p align="center">
  <img src="docs/screenshots/popup-chart-split.png" width="300" alt="Popup ChartTidy — aba Chart split: Solo, Split 2, Split 4 e Saved layouts" />
  &nbsp;
  <img src="docs/screenshots/popup-shield.png" width="300" alt="Popup ChartTidy — aba Shield: chaves de bloqueio, estatísticas e Scan & close popups" />
</p>

<p align="center"><sub>Esquerda: Chart split — Solo / Split 2 / Split 4 e Saved layouts. Direita: Shield — chaves de bloqueio, contadores e Scan &amp; close popups.</sub></p>

## Recursos

- **Fecha popups promocionais automaticamente**: detecta popups de cupom/promoção/upgrade pela
  estrutura DOM (`modal-`/`dialog-`), banners de aviso de pagamento, prefixos de CSS Modules
  (`coupon-`, `countdownWrapper-` etc.), links `coupon_popup` / `coupon_offer=true` e texto
  promocional. Clica primeiro no botão **Close** do próprio app; se não der, envia `Escape`, remove
  o DOM, limpa o backdrop e restaura a rolagem.
- **Oculta banners promocionais flutuantes** (fixed/sticky) e banners de falha de pagamento /
  assinatura suspensa.
- **Fecha o diálogo "Ad blocker detected"** (paywall sem anúncios).
- **Bloqueia requisições de rede** para domínios de anúncios/rastreamento (doubleclick,
  googlesyndication, Google Analytics, GTM, Facebook Pixel, Hotjar, Amplitude, Criteo, Taboola,
  Outbrain…) por meio de um ruleset estático de `declarativeNetRequest`, apenas para requisições
  originadas em `tradingview.com`.
- **Respeita ações deliberadas**: um modal de upgrade aberto nos 4 segundos seguintes a um clique
  em Pricing/Upgrade/Subscribe não é fechado; modais com formulários de login/pagamento nunca são
  tocados.
- **Watchlist on load**: roda apenas em páginas de gráfico (`/chart`, `/chart/...`). Após o
  carregamento, encontra a barra Watchlist aberta e clica no botão Watchlist da barra direita para
  recolhê-la (até 4 tentativas, timeout de 20 s). Fecha **uma vez** por carregamento: se você
  reabrir, a extensão não fecha de novo.
- **Chaves individuais**: mestre, popups promocionais, bloqueio de rede, Watchlist on load.
- **Estatísticas**: popups fechados na aba atual e no total; badge no ícone (`OFF` se desligada).
- **Botão "Scan & close popups"**: reescaneia a página do TradingView aberta; injeta o content
  script em abas abertas antes da instalação.
- **Layouts reais de vários gráficos do TradingView** (não widgets embutidos): usa sua sessão,
  layouts, indicadores e desenhos reais.
  - **Split 2** — no Chrome 155+: usa a **Chrome Split View API** para colocar 2 gráficos lado a lado
    **na mesma janela do Chrome** (duas abas filhas, sem duas janelas separadas). O gráfico ativo
    fica no painel esquerdo sem recarregar; o painel direito vem de outra aba de gráfico aberta ou
    de símbolos padrão (XAUUSD, BTCUSDT, EURUSD, US500). Navegadores sem essa API caem para 2
    janelas popup.
  - **Split 4** — 4 janelas reais do TradingView em grade 2×2 preenchendo a tela; janelas criadas
    pela extensão são reaproveitadas ao dividir novamente (mantendo seus ajustes); 4 → 2 fecha as
    2 janelas extras criadas pela extensão.
  - **Solo (1 chart)** — volta a um único gráfico.
  - **Saved layouts** — salva o layout atual de 2/4 gráficos (lê símbolo e timeframe reais do DOM
    do gráfico), renomeia em linha (Enter salvar / Esc cancelar), apaga e reabre com um clique; se
    o layout já estiver aberto, apenas foca a aba/janela correspondente.
- Roda totalmente local: sem coleta de dados, sem requisições externas.

## Instalação

### Da Chrome Web Store (recomendado)

1. Abra [ChartTidy na Chrome Web Store](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo).
2. Clique em **Add to Chrome** e confirme.
3. Fixe a extensão na barra de ferramentas (ícone de quebra-cabeça → 📌).
4. Abra ou recarregue `https://www.tradingview.com/`.
   - Se uma aba do TradingView já estava aberta: abra o popup → **Scan & close popups**
     (a extensão injeta o content script), ou recarregue a página.

### Do código-fonte (unpacked)

1. Clone ou baixe este repositório.
2. Abra `chrome://extensions` (Edge: `edge://extensions`).
3. Ative o **Developer mode**.
4. Clique em **Load unpacked** e selecione a pasta do repositório `charttidy`.
5. Fixe a extensão na barra de ferramentas (ícone de quebra-cabeça → 📌).
6. Abra ou recarregue `https://www.tradingview.com/`.
   - Se uma aba do TradingView já estava aberta: abra o popup → **Scan & close popups**
     (a extensão injeta o content script), ou recarregue a página.

## Uso

Clique no ícone da extensão. O popup tem 2 abas, com **01 Chart split** aberta por padrão:
**01 Chart split** e **02 Shield**.

| Componente | Significado |
|---|---|
| **Blocking engine** | Chave mestre. Desligada → remove o CSS de ocultação, para o scan e desativa o ruleset de rede. |
| **Promo popups** | Fecha popups de cupom/promoção/upgrade automaticamente + oculta banners promocionais flutuantes. |
| **Ad & tracker requests** | Liga/desliga o ruleset `declarativeNetRequest` de domínios de anúncios/rastreadores. |
| **Watchlist on load** | Recolhe a barra Watchlist direita ao abrir um gráfico (ativado por padrão). |
| **Closed on this tab / Closed all time** | Estatísticas de popups/banners tratados. |
| **Scan & close popups** | Reescaneia o DOM da aba atual do TradingView. |
| **Solo / Split 2 / Split 4** | Um gráfico / 2 gráficos em Split View na mesma janela / 4 janelas reais 2×2. |
| **Saved layouts** | Salvar, renomear, apagar e reabrir layouts de 2 ou 4 gráficos. |

## Permissões e privacidade

| Permissão | Finalidade |
|---|---|
| `storage` | Salva configurações, estatísticas, contadores por aba e lista de janelas divididas (`storage.session`). |
| `declarativeNetRequest` | Ruleset estático que bloqueia domínios de anúncios/rastreadores. |
| `scripting` | Injeta o content script ao clicar em "Scan & close popups" em uma aba aberta do TradingView / lê o estado do gráfico. |
| `host_permissions` `*.tradingview.com` | Executa/injeta o content script somente no TradingView e lê URLs de abas do TradingView. |

- **Não coleta nenhum dado**: sem analytics, telemetria, servidores ou código remoto; configurações
  e layouts salvos ficam no dispositivo.
- Política de privacidade: [PRIVACY.md](PRIVACY.md) (inglês) · [PRIVACY.vi.md](PRIVACY.vi.md) (vietnamita).
- URLs públicas: repositório `https://github.com/superv-tech/charttidy`;
  política de privacidade `https://superv-tech.github.io/charttidy/privacy.html` (após ativar GitHub Pages em `/docs`).

## Requisitos e limitações

- Funciona apenas em `tradingview.com` e subdomínios; requer Chrome 105+ (Split View em uma janela: Chrome 155+).
- Não desbloqueia os recursos nativos pagos de vários gráficos do TradingView; o split abre abas/janelas reais e consome RAM.
- Anúncios nativos sem marcas de cupom/promoção/upgrade podem não ser detectados.
- Crosshair/indicadores não sincronizam entre gráficos; o gerenciador de janelas do SO pode ajustar posição/tamanho.

## Testes

Abra `tests/content-test.html` no Chrome (aguarde ~13 s) ou execute:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --virtual-time-budget=16000 --dump-dom \
  "file://$PWD/tests/content-test.html" | grep -o '<title>[^<]*</title>'
```

22 verificações (`ALL PASS` / `SOME FAILED`).

## Licença

Código-fonte sob **MIT License** — veja `LICENSE` (Copyright © 2026 RedEyesLabs).
A fonte **Big Shoulders Display** é incluída sob SIL Open Font License 1.1 (`popup/fonts/OFL.txt`).

> Para a documentação completa (detalhes de instalação, fluxo da Split View API, manutenção…),
> consulte o [README.md](README.md) em inglês.
