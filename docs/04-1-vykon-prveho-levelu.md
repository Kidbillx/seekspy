# 4.1 – Načítanie prvého levelu (29.12.2026)

Východisko: main b3b95647d1e8c5329bf0d64ea0ff178554f9436f (PR #41).
Pri výbere témy sa cez CSS načítavali celé scény všetkých 11 kariet.
Sieťový záznam ukázal, že viac nesúvisiacich obrázkov a hudba
sa ešte prenášali po stlačení Hrať; na Phaser a JSON ostávalo menej priepustnosti.

## Zmena

- Karty používajú menšie WebP obrázky vytvorené z pôvodných scén (640 px,
  pôvodný pomer strán a CSS poloha). Desať bežných kariet spolu 3 674 884 B
  → 1 113 808 B (−69,7 %). Plné scény, masky, súradnice, herný obsah
  a špeciálna výzva sú nezmenené.
- Karty mimo viditeľnej oblasti sa načítavajú pri priblížení k nim.
  Pri prechode z výberu na mapu sa pozorovanie ukončí.
- Na mape sa prednačítajú iba dve JSON vybranej bežnej témy. Kliknutie
  na Hrať využije ten istý sľub; pri chybe je možné načítanie zopakovať.
- Shell offline obsahuje malé karty; plné herné scény sú v skupinách tém.
  Pravidlá hry, profil, zvuk, 1,55 s úvodná animácia a CSP sa nemenia.

## A/B meranie

Chromium headless 156, 390×844, DPR 3, 4× pomalšie CPU, 9 Mbit/s,
170 ms latencia, lokálny HTTP bez kompresie, čerstvý profil/kontekst,
service worker zablokovaný pre porovnateľný studený sieťový štart,
500 ms čakanie na úvodnej obrazovke a 500 ms na mape, rovnaké náhodné
semeno pre každý pár. Vianoce level 1, časovaný režim, návod už absolvovaný.
Skutočný zásah predmetu overený v každom behu. Medián troch behov;
časy v ms, rozsah v zátvorke. Ide o simuláciu, nie meranie fyzického telefónu
alebo produkčnej siete.

| Metrika | Pred | Po |
|---|---:|---:|
| Prvá obrazovka | 1057 (987–1101) | 984 (956–1098) |
| Od výberu témy po hrateľnosť | 7125 (6164–7719) | 5519 (5020–6149) |
| Hrať → pripravená scéna | 4260 (2995–4752) | 2602 (2132–2939) |
| Úvodná animácia | 1595 (1594–1616) | 1615 (1588–1621) |
| Hrať → hrateľný level | 5855 (4589–6368) | 4216 (3720–4561) |
| Prenos do hrateľnosti (KiB, približne) | 7255 | 4733 |

Hrať → hrateľnosť: −28 %. Po výbere témy → hrateľnosť: −23 %.
Prenesené dáta −35 %. Historické meranie 7,47 s bolo zo staršieho
vydania, nie porovnávacia hodnota tohto A/B testu.

## Opakovanie

```sh
npm run build
CHROMIUM_EXECUTABLE=/path/to/chromium node tools/meraj-level.cjs dist 3
CHECK_MENU=1 CHROMIUM_EXECUTABLE=/path/to/chromium node tools/meraj-level.cjs dist 0
```

Pre A/B porovnať dva zostavené adresáre s rovnakým nástrojom. Pri zmene
grafiky témy obnoviť kompaktné karty pomocou `python3 tools/build-theme-cards.py`
(Pillow). Kontrola vydania `node tools/check-release.mjs dist` overuje všetky
deklarované cesty vrátane offline kariet. Offline a mobilné regresie:
`tools/test-offline-browser.cjs` a `tools/test-bubble-browser.cjs`.
