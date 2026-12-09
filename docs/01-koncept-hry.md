# UltraSeek – koncept hry

## Hlavná myšlienka

UltraSeek je náučná hra, v ktorej hráč hľadá na obrázku interaktívne predmety a popri tom sa učí slovíčka v cudzích jazykoch.

| Vlastnosť | Rozhodnutie |
| --- | --- |
| Žáner | Hľadanie skrytých predmetov na obrázku |
| Pre koho | Pre všetkých, verejná hra |
| Platformy | PC, mobil, tablet |
| Jazyky | slovenčina, angličtina, nemčina, španielčina, francúzština |
| Režim | Zatiaľ len single player, multiplayer neskôr |
| Grafika | Vlastné obrázky, postavy a štýl, žiadne prevzaté z iných hier |

## Témy a levely

Hra je rozdelená na témy a každá téma má 10 levelov, od najľahšieho (1) po najťažší (10).

- Prvých 10 tém: Vianoce, Halloween, Dovolenka pri mori, Zvieratá a farma, Škola, Domov, Záhrada a park, Jedlo a nápoje, Mesto a doprava, Šport a pohyb. Ďalšie témy budeme pridávať.
- Všetky obrázky a predmety v téme patria k nej, takže hráč sa učí slovíčka po témach.
- Všetky témy sú otvorené od začiatku, v každej je otvorený level 1.
- Ďalší level sa odomkne až po plnom skóre (3 hviezdy, teda všetky predmety nájdené) v predchádzajúcom leveli.
- V jednej téme sa dá získať najviac 30 hviezd (10 levelov × 3).

## Priebeh levelu

Level je splnený, keď hráč nájde na obrázku všetky predmety do 60 sekúnd.

1. Pred štartom sa ukáže číslo levelu, čas (60 s) a počet lúp, ktoré má hráč k dispozícii.
2. Po ťuknutí sa spustí čas. Pod obrázkom je zoznam predmetov na nájdenie v zvolenom jazyku a ukazovateľ postupu.
3. Správne kliknutie: predmet sa označí, zmizne zo zoznamu a zobrazí sa jeho slovíčko (pozri Náučná časť).
4. Zlé kliknutie prehrá zvuk chyby a každé 3 chyby zablokujú hľadanie na 3 sekundy, aby sa neoplatilo klikať naslepo.
5. Kedykoľvek môže hráč použiť lupu (nápovedu).
6. Výhra: všetky predmety nájdené pred koncom času. Nasleduje hodnotenie hviezdami a mince.
7. Prehra: čas vyprší. Hráč môže level skúsiť znova, nájdené predmety sa nezapočítavajú.

## Náučná časť

Každý predmet je slovíčko, ktoré sa hráč učí v 5 jazykoch: slovenčina, angličtina, nemčina, španielčina, francúzština.

- Hráč si zvolí jazyk hry (menu) a jazyk, ktorý sa učí (zoznam predmetov).
- Po nájdení predmetu zaznie jeho výslovnosť a krátko sa ukáže preklad do ostatných jazykov.
- Pri predmetoch môže byť jedna krátka zaujímavosť, napríklad prečo sa na Vianoce zdobí stromček.
- Každý predmet má teda v dátach: názov v 5 jazykoch, zvuk výslovnosti v 5 jazykoch a voliteľnú zaujímavosť.

## Hodnotenie hviezdami a mince

Za splnený level dostane hráč 1 až 3 hviezdy a mince podľa toho, ako dobre hral.

| Hviezdy | Podmienka |
| --- | --- |
| 1 | Všetky predmety nájdené do 60 s |
| 2 | Navyše ostalo aspoň 20 s |
| 3 | Navyše najviac 2 zlé kliknutia |

Výpočet mincí:

- Základ = 10 mincí × číslo levelu (level 1 = 10, level 10 = 100).
- 2 hviezdy = 1,5 × základ, 3 hviezdy = 2 × základ.
- Plus 1 minca za každú zostávajúcu sekundu.
- Pri opakovaní levelu sú mince len za zlepšenie počtu hviezd (rozdiel oproti predchádzajúcej odmene), aby sa nedalo „farmiť“.

Príklad: level 5, 3 hviezdy, ostalo 25 s → 50 × 2 + 25 = 125 mincí.

## Lupa a bonusy

Lupa je nápoveda: na 3 sekundy zakrúžkuje jeden ešte nenájdený predmet. V jednom leveli sa dá použiť iba raz.

| Ako získať lupu | Počet |
| --- | --- |
| Na začiatku hry | 3 |
| Prvé 3 hviezdy na leveli | +1 |
| Dokončenie celej témy (10 levelov) | +3 |
| Denné prihlásenie | +1 |
| Kúpa v obchode | 1 za 10 mincí |

Použitie lupy hodnotenie levelu neovplyvní.

## Rast obtiažnosti

Čas ostáva vždy 60 s, ťažší level má viac predmetov a lepšie schované.

| Levely | Počet predmetov | Predmety |
| --- | --- | --- |
| 1 – 3 | 5 – 7 | Veľké a dobre viditeľné |
| 4 – 6 | 8 – 10 | Menšie |
| 7 – 9 | 11 – 13 | Čiastočne schované |
| 10 | 15 | Najťažší obrázok témy |

## Neskôr a otvorené otázky

Rebríček a multiplayer doplníme neskôr, prvá verzia je len single player.

- [ ] Rebríček: podľa čoho sa radí (hviezdy, mince, čas) a či bude celkový, týždenný alebo pre každú tému.
- [ ] Multiplayer: súťaž o to, kto nájde viac predmetov, alebo spolupráca na jednom obrázku.
- [ ] Vek hráčov: zatiaľ „pre všetkých“, upresní sa.
