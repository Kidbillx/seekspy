# Slovník, profil a rodičovský prehľad

## Obrazovky
Menu `s-home`, profil `s-me` (úprava ostáva v `s-profile`), slovník `s-dict`, výslovnosť `s-word`, precvičovanie `s-practice`, rodičovský prehľad `s-parents`, slová na opakovanie `s-review`. Logika je v `src/learnScreens.ts`, vzhľad v `src/p3.css`. Rozmery používajú jednotku `--u` (1/390 šírky predlohy), ktorú počíta `App.fit()`.

## Údaje
Učenie je v profile hráča pod kľúčom `learn` (`src/logic/learn.ts`). Profil ostáva vo verzii 2, preto ho otvorí aj staršie vydanie hry.

| Údaj | Pravidlo |
| --- | --- |
| Objavené slovo | prvé správne nájdenie v leveli alebo tréningu, každé ID raz; počty sa rátajú z katalógu |
| Úspešnosť | správne prvé odpovede ÷ vyhodnotené otázky precvičovania; bez odpovede „—“ |
| Čas v hre | iba aktívny level a precvičovanie, nie pauza, okno ani skrytá karta |
| Na opakovanie | objavené slovo s chybou v precvičovaní alebo s použitou lupou; správna odpoveď ho vyradí |
| Starší profil | všetko ostáva, učenie začína od nuly s dátumom; z hviezd sa nič neodvodzuje |

Precvičovanie nedáva hviezdy, mince ani lupy. Zmazanie profilu zmaže aj učenie. Nič sa neposiela na server.

## Testy
- `npx vitest run` – pravidlá, prenos starého profilu, 200 slov × 5 prekladov × 2 hlasy.
- `npm run build && node tools/test-p3-browser.cjs [flow|audio|counts|edge|offline|layout]` – celá cesta hráča; `layout` prejde 12 rozmerov v 5 jazykoch.
- `node tools/p3-reference-shots.cjs <priečinok> [hustota]` – päť obrazoviek v rozmeroch predlohy.
