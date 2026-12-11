# UltraSeek – technický návrh

UltraSeek bude webová hra v TypeScripte s hernou knižnicou Phaser 4. Jeden kód tak pobeží v prehliadači na PC, mobile aj tablete a dá sa nainštalovať ako aplikácia.

## Technológie

Všetky nástroje sú zadarmo a s otvoreným kódom, takže sedia k verejnému repozitáru.

| Časť | Nástroj | Prečo |
| --- | --- | --- |
| Jazyk | TypeScript | JavaScript s kontrolou typov, menej chýb v logike hry |
| Herná knižnica | [Phaser 4](https://phaser.io/download/stable) | Hotové scény, kliknutia, animácie, zvuk a zoom, beží v prehliadači na PC aj mobile |
| Zostavenie | Vite | Rýchly vývoj, okamžité obnovenie pri zmene kódu |
| Preklady | JSON súbor pre každý jazyk (sk, en, de, es, fr) | Jednoduché na úpravu aj pre prekladateľov bez programovania |
| Testy | Vitest | Overí pravidlá: hviezdy, mince, blokovanie po chybách, odomykanie |
| Inštalácia na mobil | PWA (webová aplikácia) | Hra sa dá pridať na plochu a hrať aj offline |
| Ukladanie profilu | Úložisko prehliadača (localStorage) | V prvej verzii netreba server ani účet |

## Architektúra

Hra má tri hlavné časti: obsah (dáta), logiku pravidiel a scény, ktoré hráč vidí.

```mermaid
flowchart LR
    Obsah["Obsah<br/>témy, predmety, obrázky, zvuky, preklady"] -->|načíta| Sceny["Scény a UI (Phaser 4)"]
    Sceny <-->|hrá| Hrac["Hráč<br/>PC, mobil, tablet"]
    Sceny -->|používa pravidlá| Logika["Logika pravidiel<br/>čas, chyby, hviezdy, mince"]
    Sceny -->|ukladá| Profil["Profil hráča<br/>v zariadení"]
    Profil -.->|neskôr| Server["Server<br/>rebríček, multiplayer"]
```

Scény načítajú obsah, pri každom kliknutí sa spýtajú logiky na výsledok a profil uložia do zariadenia; server pribudne až s rebríčkom a multiplayerom.

## Štruktúra repozitára

Kód, pravidlá a obsah sú oddelené, aby sa nová téma dala pridať bez zmeny kódu.

```
seekspy/
├─ docs/                  koncept, logika a pravidlá, technický návrh, dizajnový manuál
├─ src/
│  ├─ logic/              pravidlá bez grafiky: čas, zásahy, chyby, hviezdy, mince, odomykanie
│  ├─ scenes/             obrazovky: Menu, Výber levelu, Úvod, Hra, Pauza, Výhra, Prehra
│  ├─ ui/                 tlačidlá, zoznam predmetov, časomiera, lupa
│  ├─ i18n/               načítanie jazyka a prekladov
│  └─ save/               uloženie a načítanie profilu hráča
├─ content/
│  ├─ catalog/            themes.json, avatars.json, pets.json, bonuses.json
│  └─ themes/
│     └─ 01-vianoce/
│        ├─ theme.json    názov témy, predmety v 5 jazykoch, 10 levelov
│        └─ images/       obrázky scén
├─ locales/               sk.json, en.json, de.json, es.json, fr.json (texty menu)
├─ audio/                 výslovnosť predmetov po jazykoch
├─ tests/                 testy pravidiel
└─ README.md, LICENSE
```

**Ako je to postavené (12-2026):** obrázok levelu (scéna, dokresľovanie pozadia, lupa, efekty) kreslí Phaser 4. Menu, bubliny, časomiera a okná sú HTML a CSS nad ním, lebo text v 5 jazykoch sa tak vykreslí ostro a dá sa ľahko preložiť. Súradnice predmetov sú v pixeloch pôvodného obrázka v `content/themes/<téma>/scene.json`.

Priečinok `logic/` nevie nič o grafike, takže pravidlá sa dajú otestovať samostatne a neskôr použiť aj na serveri pre multiplayer.

## Obsah: obrázky, preklady a zvuky

Najviac práce nebude kód, ale obsah: 10 obrázkov na každú tému a 20 predmetov, každý v 5 jazykoch.

| Obsah | Ako vznikne | Poznámka |
| --- | --- | --- |
| Obrázky scén | Vlastná kresba, objednávka u ilustrátora alebo AI s úpravou | Veľkosť na výšku aj na šírku, formát WebP kvôli rýchlemu načítaniu |
| Oblasti kliknutia | Jednoduchý editor v hre: klikneš na predmet a uloží sa jeho poloha | Editor je len pre autorov, hráč ho nevidí |
| Preklady predmetov | Tabuľka exportovaná do JSON | Každý preklad skontroluje človek, ktorý jazyk ovláda |
| Výslovnosť | Nahratá človekom alebo vygenerovaná syntézou reči a uložená ako MP3 | Každý predmet má 5 zvukov |
| Zvuky hry | Zásah, chyba, blokovanie, výhra, prehra | Z knižníc s voľnou licenciou |

**Nová téma krok za krokom**

1. Vytvoriť priečinok `content/themes/<cislo>-<tema>/` so súborom `theme.json`.
2. Pridať 10 obrázkov scén do `images/`.
3. V editore označiť predmety a ich oblasti pre každý level.
4. Doplniť preklady a zvuky výslovnosti.
5. Spustiť kontrolu obsahu, ktorá nájde chýbajúci preklad, zvuk alebo predmet bez oblasti.

## Rozšíriteľnosť: nové témy, avatary, maznáčikovia a bonusy

Hra bude rásť, preto nič z obsahu nie je napísané priamo v kóde. Kód číta zoznamy z dát. Novú tému, avatara, maznáčika alebo bonus pridáme novými súbormi, bez zmeny kódu.

**Katalógy obsahu** v `content/catalog/`:

| Súbor | Čo obsahuje |
| --- | --- |
| `themes.json` | poradie tém, stav (pripravená, zverejnená, sezónna od–do) a odkaz na priečinok témy |
| `avatars.json` | avatar, jeho téma, hlas (dievča alebo chlapec) a spôsob odomknutia |
| `pets.json` | maznáčik, jeho téma a spôsob odomknutia, napríklad 3 hviezdy v leveli 10 |
| `bonuses.json` | bonusy a odmeny: typ, cena alebo podmienka, obdobie, kedy sú dostupné |

**Pravidlá, aby nové veci nič nerozbili**

1. **Stále ID.** Všetko má textové ID, napríklad `halloween` alebo `pet-flip`, ktoré sa nikdy nemení ani znova nepoužije. Uložená hra si pamätá ID, nie poradie.
2. **Žiadne pevné počty.** Počet tém, levelov, avatarov aj maximum hviezd (3 × levely × témy) hra počíta z katalógov. Nemyslí si, že tém je vždy 10.
3. **Verzia uloženej hry.** Profil hráča má číslo verzie. Pri novej verzii hry sa starý profil automaticky prevedie. Nové témy a odmeny začnú v predvolenom stave a o nič sa nepríde.
4. **Téma ako balíček.** Priečinok témy obsahuje `theme.json`, scénu po vrstvách, predmety, hudbu a zvuky slov (jeden súbor na tému, hlas a jazyk). Téma odkazuje na svojho maznáčika a avatara cez ID.
5. **Načítanie podľa potreby.** Hra pri štarte stiahne len katalógy a tému si stiahne až pri hraní. Odohraté témy si PWA uloží aj na hranie bez internetu. Hra tak ostane malá, aj keď bude mať 50 tém.
6. **Nový obsah bez novej aplikácie.** Katalógy sa načítajú z webu, takže novú tému dostane aj aplikácia z obchodu bez aktualizácie.
7. **Kontrola obsahu.** Skript pred zverejnením skontroluje každý balíček: chýbajúci preklad, zvuk, obrázok alebo neznáme ID. Skontroluje aj rovnováhu mincí: mince za všetky témy musia byť 1,8 až 2× cena celého obchodu (pravidlo v časti Logika a pravidlá).

**Bonusy.** Každý typ bonusu (napríklad mince, lupy, nový avatar, maznáčik, téma, ozdoba do Mojej izby, sezónna udalosť) sa naprogramuje raz. Potom stačí do `bonuses.json` pridať záznam s cenou, podmienkou a dátumami. Konkrétne bonusy a obchod navrhneme neskôr.

## Hosting a inštalácia

Prvá verzia pobeží zadarmo na GitHub Pages priamo z verejného repozitára.

- **Web:** po každej zmene v hlavnej vetve GitHub Actions hru zostaví a zverejní na adrese typu `kidbillx.github.io/seekspy`.
- **Mobil a tablet:** v prehliadači sa hra dá pridať na plochu (PWA) a spustiť ako aplikácia, aj bez internetu.
- **Obchody s aplikáciami (neskôr):** ten istý kód sa dá zabaliť nástrojom Capacitor do aplikácie pre Google Play a App Store. Obchody vyžadujú vývojársky účet a poplatok, preto až po prvej verzii.

## Neskôr: rebríček a multiplayer

Rebríček a multiplayer potrebujú server; prvá verzia je navrhnutá tak, aby sa dal doplniť bez prerobenia hry.

| Funkcia | Možné riešenie | Čo pribudne |
| --- | --- | --- |
| Účet hráča | Prihlásenie cez Google alebo e-mail (napr. Supabase) | Profil sa prenesie zo zariadenia na server |
| Rebríček | Databáza výsledkov (napr. Supabase) | Server overí výsledok, aby sa nedalo podvádzať |
| Multiplayer v reálnom čase | Herný server (napr. Colyseus) | Dvaja a viac hráčov na tom istom obrázku, pravidlá z `logic/` bežia na serveri |

Rozhodnutie o konkrétnom nástroji urobíme, až budeme mať navrhnuté pravidlá multiplayeru.

## Zdroje

- [Phaser – stabilná verzia](https://phaser.io/download/stable)
- [Phaser 3 vs Phaser 4](https://phaser.io/news/2026/05/phaser-3-vs-phaser-4)
- [Phaser na GitHube](https://github.com/phaserjs/phaser/releases)
