# UltraSeek – logika a pravidlá

Presný popis toho, ako hra funguje, aby sa podľa neho dala naprogramovať. Vychádza z dokumentu [Koncept hry](01-koncept-hry.md).

## Dáta hry

Hra sa skladá z tém, téma z 10 levelov a level z jedného obrázka s predmetmi. Všetky texty sú v 5 jazykoch: sk, en, de, es, fr.

| Objekt | Čo obsahuje |
| --- | --- |
| Téma | id, názov v 5 jazykoch, ikonka, poradie, zoznam predmetov, 10 levelov |
| Level | číslo 1 – 10, obrázok scény, časový limit (60 s), zoznam predmetov na nájdenie |
| Predmet | id, názov v 5 jazykoch, zvuk výslovnosti v 5 jazykoch, oblasť kliknutia, voliteľná zaujímavosť v 5 jazykoch |
| Oblasť kliknutia | tvar (kruh alebo mnohouholník) v percentách obrázka, aby fungovala na každej veľkosti obrazovky |

Príklad predmetu v dátach (pozri [content/themes](../content/themes)):

```json
{
  "id": "vianoce-zvoncek",
  "nazov": { "sk": "zvonček", "en": "bell", "de": "das Glöckchen", "es": "la campanilla", "fr": "la clochette" },
  "zvuk": { "sk": "audio/sk/vianoce-zvoncek.mp3", "en": "audio/en/vianoce-zvoncek.mp3" },
  "oblast": { "tvar": "kruh", "x": 62.5, "y": 30.0, "r": 3.5 }
}
```

Pozície sú v percentách (0 – 100) od ľavého horného rohu obrázka.

## Stavy hry

Hra je vždy v jednom stave; level končí výhrou, keď sú nájdené všetky predmety, alebo prehrou, keď vyprší čas.

```mermaid
stateDiagram-v2
    Menu --> VyberLevelu: štart
    VyberLevelu --> UvodLevelu
    UvodLevelu --> Hra: ťuk
    Hra --> Pauza
    Pauza --> Hra
    Hra --> Vyhra: všetky nájdené
    Hra --> Prehra: čas vypršal
    Prehra --> UvodLevelu: skúsiť znova
    Vyhra --> VyberLevelu: ďalší level
```

Po prehre hráč skúsi ten istý level znova; po výhre sa vráti do výberu levelov; ak získal aspoň 1 hviezdu, je tam odomknutý ďalší level.

## Pravidlá počas levelu

Hráč má 60 s na nájdenie všetkých predmetov zo zoznamu; každé kliknutie je buď zásah, alebo chyba.

**Poradie bubliniek**

- Na začiatku každej hry sa predmety levelu náhodne zamiešajú. Každá hra tak začína inými bublinkami a predmety idú v inom poradí.
- Výber predmetov podľa náročnosti (12-11): každý predmet má náročnosť podľa veľkosti v obrázku (menší = ťažší); scéna ju môže zadať aj ručne (`diff` 1–3). Nízke levely vyberajú hlavne veľké, ľahké veci, vysoké levely hlavne malé a schované. Výber je vážený náhodný, takže každá hra je iná.
- Pred štartom levelu sa na chvíľu ukáže „Nájdi N vecí!“ a čas; počas hry počítadlo nájdené/všetky. Po nájdení veci sa ukáže kartička so slovom vo všetkých 5 jazykoch.
- Prvé štyri bublinky sa nezhodujú s prvými štyrmi z predchádzajúcej hry, ak to počet predmetov dovolí.

**Čas**

- Čas beží od prvého ťuknutia po úvodnej obrazovke.
- Pri pozastavení (pauza, odchod z aplikácie) sa čas zastaví a obrázok sa skryje, aby sa nedalo hľadať zadarmo.

**Kliknutie**

1. Hra zistí, či bod kliknutia leží v oblasti niektorého ešte nenájdeného predmetu zo zoznamu.
2. Zásah: predmet sa označí ako nájdený, zmizne z obrázka aj zo zoznamu, prehrá sa výslovnosť a ukáže sa preklad.
3. Chyba: kliknutie mimo hľadaných predmetov prehrá zvuk chyby a pripočíta sa k počtu chýb. Čas sa neuberá.
4. Každé 3 chyby zablokujú hľadanie na 3 s. Počas blokovania sa nedá vybrať žiadny predmet a čas beží ďalej.
5. Ak sa oblasti dvoch predmetov prekrývajú, zásah platí pre ten, ktorého stred je bližšie.

**Lupa**

- Dá sa použiť iba 1× za level, ak má hráč aspoň 1 lupu a level ešte beží.
- Zakrúžkuje náhodný nenájdený predmet na 3 s; predmet treba stále kliknutím nájsť.

**Koniec levelu**

- Výhra: posledný predmet nájdený, kým zostávajúci čas je väčší ako 0.
- Prehra: čas klesne na 0. Odmena 0, postup sa neuloží, použité lupy sa nevracajú.

## Výpočet hviezd a mincí

Hviezdy sa počítajú iba pri výhre, z dvoch údajov: zostávajúci čas a počet chýb. Mince závisia od nových hviezd. Použitie lupy hodnotenie neovplyvní.

**Hviezdy**

```
hviezdy = 1
ak zostavajuciCas >= 20:
    hviezdy = 2
    ak chyby <= 2:
        hviezdy = 3
```

**Mince**

Mince sa platia iba za nové hviezdy. Za každú hviezdu, ktorú hráč v leveli získa prvýkrát, dostane mince podľa čísla levelu:

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mince za 1 novú hviezdu | 3 | 3 | 4 | 4 | 5 | 5 | 6 | 6 | 7 | 7 |

```
nove_hviezdy = max(0, hviezdy - doterajsie_najlepsie_hviezdy)
odmena       = nove_hviezdy × minceZaHviezdu[cisloLevelu]
```

- Opakovanie levelu bez zlepšenia dá 0 mincí, takže sa mince nedajú „farmiť“.
- Jedna téma na 3 hviezdy dá 150 mincí, 10 tém a Veľká výzva spolu dajú 1 650 mincí.
- Všetko v obchode kúpené raz stojí 825 mincí (750 základ + 75 za Veľkú výzvu). Za celú hru sa teda dá zarobiť najviac 2× toľko, ako stojí celý obchod.

| Príklad | Výpočet | Mince |
| --- | --- | --- |
| Level 1, prvýkrát 3 hviezdy | 3 × 3 | 9 |
| Level 5, predtým 1 hviezda, teraz 3 | 2 × 5 | 10 |
| Level 10, opakovanie, znova 3 hviezdy | 0 × 7 | 0 |

Ďalší level sa odomkne už pri 1 hviezde, takže hráč, ktorý prejde témy bez 3 hviezd, má menej mincí. Kto získa v každom leveli 3 hviezdy, má presne 1 500 mincí (s Veľkou výzvou 1 650). Po každej téme je to o 150 viac, čo stačí asi na 1/5 obchodu.

**Rovnováha pri novom obsahu**

Pravidlo platí stále: všetky mince, ktoré sa dajú zarobiť, sú najviac 2× cena celého obchodu.

```
zarobitelne_mince = pocet_tem × 150
cena_obchodu      = sucet cien vsetkych veci (pomocnik raz, ostatne raz)
pomer             = zarobitelne_mince / cena_obchodu   → musí byť medzi 1,8 a 2,0
```

| Čo pribudne | Čo sa zmení | Čo treba urobiť |
| --- | --- | --- |
| Nová téma | Zarobiť sa dá o 150 mincí viac | Pridať do obchodu veci za približne 75 mincí, napríklad dekoráciu a doplnok v štýle témy |
| Nový maznáčik | Nič, maznáčik sa nekupuje, získa sa za 3 hviezdy v leveli 10 svojej témy | Nič |
| Nový avatar | Nič, ak je zadarmo. Ak sa kupuje, je to vec v obchode | Cenu započítať do obchodu |
| Nové veci v obchode bez novej témy | Obchod zdražie | Pridať spôsob, ako ich zarobiť, napríklad sezónnu udalosť s mincami za 2× ich cenu, alebo počkať s nimi na ďalšiu tému |

- Mince za hviezdu (3 až 7) sa nikdy nemenia. Hráči, ktorí už hrajú, by inak prišli o férovosť alebo by dostali mince navyše.
- **Ceny vecí, ktoré už sú v obchode, sa nikdy nemenia, ani nahor, ani nadol, počas celej doby fungovania hry.** Vec sa z obchodu ani neodstraňuje. Rovnováha sa dorovnáva iba cenami nových vecí, ktoré sa pridávajú.
- Kontrola obsahu pred zverejnením vypočíta pomer. Ak je mimo 1,8 až 2,0, zverejnenie zastaví a ukáže, o koľko mincí treba obchod doplniť alebo zmenšiť.

Príklad: 12 tém dá 1 800 mincí, takže obchod má mať veci za 900 až 1 000 mincí.

## Postup a profil hráča

Témy sú otvorené všetky naraz, levely v téme idú za sebou: ďalší level sa otvorí až po plnom skóre v predchádzajúcom.

**Odomykanie**

- Na začiatku je v každej téme odomknutý level 1.
- Aspoň 1 hviezda v leveli N (všetky predmety nájdené) odomkne level N + 1 tej istej témy. 3 hviezdy (aspoň 20 s zostáva, najviac 2 chyby) sú bonus: dajú viac mincí a v leveli 10 maznáčika.
- 3 hviezdy v leveli 10 dokončia tému a ako bonus dajú +3 lupy a maznáčika tejto témy (len prvýkrát).
- Každý už odomknutý level sa dá kedykoľvek hrať znova.

**Uložený profil hráča**

| Údaj | Popis |
| --- | --- |
| prezývka a avatar | Zvolené pri prvom spustení |
| jazyk hry | Jazyk menu a tlačidiel |
| jazyk učenia | Jazyk zoznamu predmetov a výslovnosti |
| mince | Aktuálny počet mincí |
| lupy | Aktuálny počet lúp, na začiatku 3 |
| maznáčikovia | Odomknutí maznáčikovia a vybraný maznáčik |
| výsledky levelov | Pre každý level: najlepšie hviezdy, vyplatená odmena, či boli prvé 3 hviezdy už odmenené lupou |
| odomknuté | Najvyšší odomknutý level v každej téme |
| denný bonus | Dátum posledného prevzatia dennej lupy |

V prvej verzii sa profil ukladá v zariadení hráča. Pre rebríček a multiplayer ho neskôr prenesieme na server.

**Denný bonus**

- Pri prvom spustení v nový deň (podľa dátumu v zariadení) dostane hráč +1 lupu.

**Obchod**

V obchode sa platí iba mincami získanými hraním, nikdy skutočnými peniazmi. Nákup sa nedá dokončiť, ak hráč nemá dosť mincí. Obchod má tri časti.

| Časť | Položky | Cena | Ako funguje |
| --- | --- | --- | --- |
| Pomocníci | 1 lupa / balíček 3 lúp | 10 / 30 mincí | Pridá lupy do zásoby |
| Pomocníci | +15 sekúnd | 15 mincí | Pri 10 s do konca sa pri časomiere ukáže tlačidlo +15 s, najviac 1× za level |
| Pomocníci | Štít | 20 mincí | Prvá chyba v leveli sa nepočíta a minie sa 1 štít |
| Moja izba | Dekorácie (stromček, tekvica, surf, kvetináč, lampa, macko, lopta, obraz) | 25–40 mincí | Kúpené raz, natrvalo sa objavia v izbe |
| Moja izba | Doplnky pre maznáčika (klobúk, okuliare, šál, korunka) | 25–60 mincí | Kúpené raz, maznáčik nosí jeden vybraný |
| Môj štýl | Rámček avatara, farba bublín, zvuk pri náleze, konfety pri výhre | 20–50 mincí | Kúpené raz, v každej skupine je zapnutá jedna možnosť |
| Veľká výzva | Kriedy (dekorácia), Detektív (doplnok), Kriedový rámček avatara | 20 / 30 / 25 mincí | Sú v obchode so zámkom a kúpiť sa dajú až po otvorení Veľkej výzvy |

Pomocníci (+15 s a štít) uľahčujú hru, ale nemenia pravidlá hviezd: +15 s sa pripočíta k času a štít len zruší prvú chybu. Všetky levely sa dajú prejsť aj bez nákupov. Veci z izby a štýlu sú iba kozmetické.

## Špeciálna téma: Veľká výzva

Extrémne ťažká bonusová téma, v ktorej hráč hľadá veci zo všetkých tém, ktoré už dokončil.

**Odomknutie:** téma sa otvorí, keď hráč dokončí 3 témy (3 hviezdy v leveli 10). Tri témy majú spolu 60 vecí, takže na najvyšší level je vždy dosť vecí.
- Dovtedy je vo výbere tém posledná, zamknutá, s nápisom „Dokonči 3 témy (x/3)“. Ťuknutie ukáže, ako ju otvoriť.
- Keď hráč dokončí tretiu tému, po oslave maznáčika sa ukáže okno „Veľká výzva je otvorená!“ s konfetami a fanfárou.

**Obsah:** všetky veci z dokončených tém, s ich obrázkami, prekladmi a nahratými hlasmi. Netreba novú grafiku ani preklady. Každá ďalšia dokončená téma pridá ďalších 20 vecí.

**Pozadie a hranie:** pozadím je školská tabuľa (zelená, drevený rám, polička s kriedami, kriedové čmáranice). Veci levelu sú na nej ako samostatné výrezy, veľké a mierne natočené.
- Tabuľa má najviac 3 strany: hlavnú v strede a dve bočné. Na jednej strane je najviac 20 vecí.
- Do 20 vecí je všetko na hlavnej strane. Viac vecí sa rozdelí rovnomerne: 30 = 15 + 15, 45 = 15 + 15 + 15, 60 = 20 + 20 + 20.
- Bubliny pod tabuľou ukazujú vždy len veci zo strany, ktorú hráč práve vidí. Pri prechode na inú stranu sa bubliny vymenia. Keď hráč nájde na strane všetko, tabuľa sa sama posunie na stranu, kde ešte niečo ostalo.
- Medzi stranami sa posúva potiahnutím prstom alebo myšou, šípkami na okrajoch alebo šípkami na klávesnici. Bodky dole ukazujú, na ktorej strane hráč je.
- Veľké veci zo scén (napríklad more, uterák, posteľ) sa prednostne zobrazujú len na bočných stranách, v okrúhlej bubline pri ľavom alebo pravom okraji, najviac 3 na stranu. Prebytočné sa vymenia za malé veci zo zvyšku tém. Ak malých vecí nie je dosť (napr. level 10 z troch tém), zvyšné veľké výrezy sa vykreslia zmenšené v bežnej mriežke, bez zníženia predpísaného počtu predmetov. Bežné scény a ich zásahové zóny sa nemenia.
- Nájdená vec zmizne a na jej mieste ostane kriedová fajka ✓. Ťuknutie na prázdnu tabuľu alebo na inú vec je chyba.
- Lupa posunie tabuľu na stranu s vecou a vec ukáže.

**Levely:** čas je 3 sekundy na vec, najmenej 60 s. Počet bublín rastie s levelom. Ak sa dlhé slová nezmestia do 2 radov, písmo sa mierne zmenší a ak to nestačí, ukáže sa menej bublín (najmenej 2).

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Vecí | 15 | 20 | 25 | 30 | 35 | 40 | 45 | 50 | 55 | 60 |
| Čas (s) | 60 | 60 | 75 | 90 | 105 | 120 | 135 | 150 | 165 | 180 |
| Bublín | 3 | 3 | 4 | 4 | 4 | 5 | 5 | 5 | 6 | 6 |

**Hviezdy:** v tejto téme rozhodujú len chyby:
- 3 hviezdy: všetko nájdené a najviac 2 chyby (čas nerozhoduje),
- 2 hviezdy: všetko nájdené a 3 až 5 chýb,
- 1 hviezda: všetko nájdené a viac ako 5 chýb.

Ďalší level sa otvorí, rovnako ako inde, až pri 3 hviezdach.

**Odmena: 3 tajní maznáčikovia.** Rexo (dinosaurus s okuliarmi), Lumi (jednorožec na obláčiku) a Zip (mimozemšťan v UFO).
- Prvé prejdenie levelu 10 na 3 hviezdy dá Rexa, druhé Lumi a tretie Zipa. Každý maznáčik príde s oslavou a +3 lupami.
- Kým hráč maznáčika nemá, je v Mojej izbe ako čierna silueta s menom „???“. Ťuknutie ukáže, koľkokrát treba level 10 prejsť.
- Bublina pri leveli 10 na mape ukazuje vždy najbližšieho maznáčika, ktorého hráč ešte nemá.

**Mince:** rovnaké ako v iných témach (3–7 za novú hviezdu, spolu 150). Podľa pravidla rovnováhy pribudli do obchodu veci za 75 mincí: Kriedy do izby (20), Detektív pre maznáčika (30) a Kriedový rámček avatara (25). Kým je téma zamknutá, sú v obchode sivé so zámkom a nápisom „Po otvorení Veľkej výzvy“. Pomer je 1 650 / 825 = 2,0.

## Hraničné prípady a férovosť

Tieto pravidlá zabránia chybám a podvádzaniu, aby hra bola fér na každom zariadení.

- Zásah posledného predmetu v tej istej chvíli, ako vyprší čas, sa ráta ako výhra.
- Klikanie naslepo sa neoplatí: každé 3 chyby zablokujú hľadanie na 3 s (pozri Kliknutie).
- Priblíženie obrázka (zoom dvoma prstami) je povolené na mobile aj tablete, oblasti kliknutia sa prepočítajú v percentách.
- Na malých obrazovkách má každá oblasť kliknutia minimálnu veľkosť asi 44 × 44 bodov, aby sa dala trafiť prstom.
- Ak hráč zavrie hru počas levelu, level sa po návrate začína odznova a použité lupy sa nevracajú.
- Zmena dátumu v zariadení môže dať dennú lupu navyše; v prvej verzii to akceptujeme, neskôr to overí server.
