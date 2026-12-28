# ChartTidy — Extension web (boîte à outils pour l'espace de travail TradingView)

**Langues :** [English](README.md) · [Tiếng Việt](README.vi.md) · [简体中文](README.zh-CN.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · **Français** · [العربية](README.ar.md) · [Português](README.pt.md) · [Русский](README.ru.md) · [বাংলা](README.bn.md)

Extension Manifest V3 pour Chrome / Edge / Brave / Cốc Cốc — une boîte à outils qui range
l'espace de travail **TradingView web** : bloque les popups promotionnels (coupon, solde,
compte à rebours, mise à niveau…) et les publicités/pisteurs, replie automatiquement la barre
latérale Watchlist sur les pages de graphique, et ajoute de **vrais agencements multi-graphiques
TradingView** (2 graphiques côte à côte en Split View dans une même fenêtre Chrome, ou 4 fenêtres
en grille 2×2) avec des agencements enregistrés.

**Chrome Web Store :** [Installer ChartTidy](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo)

> Ceci est la version **TradingView web**. La version Desktop (macOS) utilise un script séparé
> et ne fait pas partie de ce dépôt.
>
> ChartTidy est un projet indépendant, **non affilié à TradingView, ni sponsorisé ni approuvé par
> TradingView**. TradingView est une marque déposée de TradingView, Inc.

## Captures d'écran

Deux vrais graphiques TradingView côte à côte dans une seule fenêtre Chrome (**Split 2 / Split View**) :

![ChartTidy Split 2 — deux vrais graphiques TradingView dans une seule fenêtre Chrome](docs/screenshots/cws/01-split-view-1280x800.png)

Popup de l'extension :

<p align="center">
  <img src="docs/screenshots/popup-chart-split.png" width="300" alt="Popup ChartTidy — onglet Chart split : Solo, Split 2, Split 4 et Saved layouts" />
  &nbsp;
  <img src="docs/screenshots/popup-shield.png" width="300" alt="Popup ChartTidy — onglet Shield : interrupteurs de blocage, statistiques et Scan & close popups" />
</p>

<p align="center"><sub>Gauche : Chart split — Solo / Split 2 / Split 4 et Saved layouts. Droite : Shield — interrupteurs de blocage, compteurs et Scan &amp; close popups.</sub></p>

## Fonctionnalités

- **Fermeture auto des popups promotionnels** : détecte les popups coupon/solde/mise à niveau via
  la structure DOM (`modal-`/`dialog-`), les bannières d'avertissement de paiement, les préfixes
  CSS Modules (`coupon-`, `countdownWrapper-`, etc.), les liens `coupon_popup` /
  `coupon_offer=true` et le texte promotionnel. Clique d'abord sur le bouton **Close** de l'app ;
  sinon envoie `Escape`, retire le DOM, nettoie l'arrière-plan et restaure le scroll.
- **Masque les bannières promo flottantes** (fixed/sticky) et les bannières d'échec de paiement /
  abonnement suspendu.
- **Ferme la boîte « Ad blocker detected »** (paywall sans publicité).
- **Bloque les requêtes réseau** vers les domaines publicitaires/pistage (doubleclick,
  googlesyndication, Google Analytics, GTM, Facebook Pixel, Hotjar, Amplitude, Criteo, Taboola,
  Outbrain…) via un ensemble de règles statique `declarativeNetRequest`, uniquement pour les
  requêtes initiées par `tradingview.com`.
- **Respecte les actions volontaires** : une modale de mise à niveau ouverte dans les 4 secondes
  suivant un clic sur Pricing/Upgrade/Subscribe n'est pas fermée ; les modales avec formulaires
  de connexion/paiement ne sont jamais touchées.
- **Watchlist on load** : s'exécute uniquement sur les pages de graphique (`/chart`,
  `/chart/...`). Une fois la page chargée, replie la barre Watchlist ouverte en cliquant sur son
  bouton de la barre d'outils droite (4 essais max, délai 20 s). Ne se ferme **qu'une fois** par
  chargement : si vous la rouvrez, l'extension n'y touche plus.
- **Interrupteurs séparés** : maître, popups promo, blocage réseau, Watchlist on load.
- **Statistiques** : popups fermés sur l'onglet courant et au total ; badge sur l'icône
  (`OFF` si l'extension est désactivée).
- **Bouton « Scan & close popups »** : rescanne la page TradingView ouverte ; injecte le content
  script dans les onglets ouverts avant l'installation.
- **Vrais agencements multi-graphiques TradingView** (pas de widgets intégrés) : utilise votre
  vraie session, vos agencements, indicateurs et dessins.
  - **Split 2** — sur Chrome 155+ : utilise l'**API Chrome Split View** pour placer 2 graphiques
    côte à côte **dans la même fenêtre Chrome** (deux onglets enfants, plus deux fenêtres
    séparées). Le graphique actif reste à gauche sans rechargement ; le panneau droit vient d'un
    autre onglet graphique TradingView ouvert, sinon des symboles par défaut (XAUUSD, BTCUSDT,
    EURUSD, US500). Les navigateurs sans cette API retombent sur 2 fenêtres popup.
  - **Split 4** — 4 vraies fenêtres TradingView en grille 2×2 remplissant l'écran ; les fenêtres
    créées par l'extension sont réutilisées lors d'un nouveau partage (vos graphiques ajustés
    sont conservés) ; 4 → 2 ferme les 2 fenêtres en trop créées par l'extension.
  - **Solo (1 graphique)** — revenir à un seul graphique.
  - **Saved layouts** — enregistre l'agencement 2/4 graphiques courant (lit le symbole et l'unité
    de temps réels dans le DOM du graphique), renomme en ligne (Entrée enregistrer / Échap
    annuler), supprime et rouvre en un clic ; un agencement déjà ouvert se contente de prendre le
    focus.
- Fonctionne entièrement en local : aucune collecte de données, aucune requête externe.

## Installation

### Depuis le Chrome Web Store (recommandé)

1. Ouvrez [ChartTidy sur le Chrome Web Store](https://chromewebstore.google.com/detail/charttidy/cnjomgljpnajaoemfidjhbndgcimggdo).
2. Cliquez sur **Add to Chrome** et confirmez.
3. Épinglez l'extension à la barre d'outils (icône de pièce → 📌).
4. Ouvrez ou rechargez `https://www.tradingview.com/`.
   - Si un onglet TradingView était déjà ouvert : ouvrez le popup → **Scan & close popups**
     (l'extension injecte le content script), ou rechargez la page.

### Depuis le code source (unpacked)

1. Clonez ou téléchargez ce dépôt.
2. Ouvrez `chrome://extensions` (Edge : `edge://extensions`).
3. Activez **Developer mode**.
4. Cliquez sur **Load unpacked** et choisissez le dossier du dépôt `charttidy`.
5. Épinglez l'extension à la barre d'outils (icône de pièce → 📌).
6. Ouvrez ou rechargez `https://www.tradingview.com/`.
   - Si un onglet TradingView était déjà ouvert : ouvrez le popup → **Scan & close popups**
     (l'extension injecte le content script), ou rechargez la page.

## Utilisation

Cliquez sur l'icône de l'extension. Le popup comporte 2 onglets, **01 Chart split** par défaut :
**01 Chart split** et **02 Shield**.

| Composant | Signification |
|---|---|
| **Blocking engine** | Interrupteur maître. Désactivé → retire le CSS de masquage, arrête le scan, coupe les règles réseau. |
| **Promo popups** | Ferme automatiquement les popups coupon/solde/mise à niveau + masque les bannières promo flottantes. |
| **Ad & tracker requests** | Active/désactive le jeu de règles `declarativeNetRequest` publicités/pistage. |
| **Watchlist on load** | Replie la barre Watchlist droite à l'ouverture d'un graphique (activé par défaut). |
| **Closed on this tab / Closed all time** | Statistiques des popups/bannières traités. |
| **Scan & close popups** | Rescanne le DOM de l'onglet TradingView courant. |
| **Solo / Split 2 / Split 4** | Un graphique / 2 graphiques en Split View dans la même fenêtre / 4 fenêtres réelles 2×2. |
| **Saved layouts** | Enregistrer, renommer, supprimer et rouvrir les agencements de 2 ou 4 graphiques. |

## Autorisations et confidentialité

| Autorisation | Finalité |
|---|---|
| `storage` | Enregistre les réglages, statistiques, compteurs par onglet et liste des fenêtres divisées (`storage.session`). |
| `declarativeNetRequest` | Ensemble de règles statique bloquant les domaines pub/pistage. |
| `scripting` | Injecte le content script lors d'un clic sur « Scan & close popups » dans un onglet TradingView déjà ouvert / lit l'état du graphique. |
| `host_permissions` `*.tradingview.com` | Exécute/injecte le content script uniquement sur TradingView et lit les URL des onglets TradingView. |

- **Aucune collecte de données** : pas d'analytics, de télémétrie, de serveur ni de code distant ;
  réglages et agencements enregistrés restent sur l'appareil.
- Politique de confidentialité : [PRIVACY.md](PRIVACY.md) (anglais) · [PRIVACY.vi.md](PRIVACY.vi.md) (vietnamien).
- URL publiques : dépôt `https://github.com/superv-tech/charttidy` ;
  politique `https://superv-tech.github.io/charttidy/privacy.html` (après activation de GitHub Pages sur `/docs`).

## Prérequis et limites

- Fonctionne uniquement sur `tradingview.com` et ses sous-domaines ; nécessite Chrome 105+ (Split View dans une fenêtre : Chrome 155+).
- Ne débloque pas les fonctions multi-graphiques natives payantes de TradingView ; les agencements ouvrent de vrais onglets/fenêtres et consomment de la RAM.
- Les publicités natives sans marqueurs coupon/solde/mise à niveau peuvent ne pas être détectées.
- Crosshair/indicateurs non synchronisés entre graphiques ; le gestionnaire de fenêtres de l'OS peut ajuster position/taille.

## Tests

Ouvrez `tests/content-test.html` dans Chrome (attendez ~13 s) ou exécutez :

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --virtual-time-budget=16000 --dump-dom \
  "file://$PWD/tests/content-test.html" | grep -o '<title>[^<]*</title>'
```

22 vérifications (`ALL PASS` / `SOME FAILED`).

## Licence

Code source sous **MIT License** — voir `LICENSE` (Copyright © 2026 RedEyesLabs).
La police **Big Shoulders Display** est fournie sous SIL Open Font License 1.1 (`popup/fonts/OFL.txt`).

> Pour la documentation complète (détails d'installation, flux de l'API Split View, maintenance…),
> consultez le [README.md](README.md) en anglais.
