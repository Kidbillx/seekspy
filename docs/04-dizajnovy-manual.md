# UltraSeek – dizajnový manuál

UltraSeek má hravý kreslený štýl so svetlými farbami, maznáčika a avatara ku každej téme. Všetka grafika je pôvodná.

## Štýl a nálada

Hra vyzerá ako farebná kreslená ilustrácia z detskej knižky: priateľská, prehľadná a s množstvom drobných detailov na objavovanie.

- **Kresba:** bohatá ilustrácia s 3D vzhľadom (predmety pôsobia vymodelovane, so svetlom a tieňom), mäkké zaoblené tvary, jemné tiene, bez ostrých a strašidelných detailov (aj Halloween je skôr veselý ako desivý).
- **Perspektíva:** pohľad mierne zhora, aby bolo na obrázku vidieť čo najviac predmetov.
- **Svetlo:** denné a teplé, pri večerných témach (Vianoce, Halloween) mäkké svetlo lámp a sviečok.
- **Rozhranie:** sklenené 3D bubliny a tlačidlá (pozri Tlačidlá a bubliny), jasné ikonky, málo textu.
- **Originalita:** postavy, grafika aj logo sú naše vlastné; screenshoty inej hry slúžia len ako ukážka žánru.

## Farby a písmo

Rozhranie má stále rovnaké farby; každá téma má navyše vlastnú farbu pozadia (pozri 10 tém).

| Farba | Kód | Použitie |
| --- | --- | --- |
| Večerná modrá | #2F5597 | Hlavná farba, horná lišta, tlačidlá |
| Nebeská modrá | #8EC5F0 | Pozadie menu a výberu levelov |
| Slnečná žltá | #FFC83D | Mince, hviezdy, zvýraznenie |
| Svieža zelená | #3DBE7A | Zásah, čas, ktorého je ešte dosť, tlačidlo štart |
| Koralová červená | #F2645A | Chyba, posledných 10 s, blokovanie |
| Krémová biela | #FFF8EC | Karty, okná, pozadie textu |
| Tmavá čokoládová | #3B2F2F | Text |

**Hviezdy:** lesklá 3D zlatá hviezda s plôškami (svetlo zľava hore, tmavší okraj #D98A00, biely odlesk). Prázdna hviezda je sivomodrá v rovnakom tvare. Na výhernej karte je stredná hviezda väčšia a vyššie. Minca má rovnakú hviezdu na zlatom podklade.

**Písmo**

- Nadpisy a čísla: **Baloo 2** (okrúhle, hravé).
- Texty a zoznam predmetov: **Nunito** (dobre čitateľné aj na malom displeji).
- Obe písma sú zadarmo (Google Fonts) a majú všetky znaky pre sk, de, es, fr (ä, ô, ß, ñ, ç, œ).
- Najmenšie písmo v hre je 16 bodov, slovíčka v zozname predmetov aspoň 20 bodov.

## Tlačidlá a bubliny

Vzorom sú ikony tlačidiel (logo, Moja izba, Lupy, Obchod v `art/ui/`): **lesklé 3D tlačidlá bez odleskov**. Vyskúšať sa dajú v [hrateľnom prototype](https://claude.ai/artifact/5ym6C4tiS7aqfFvHdHqgfM).

- **Vzhľad:** plynulý zvislý modrý prechod (#6DB8FF → #1A5FC6), biely vnútorný okraj, zlatý vonkajší rám (#FFC21A / #D98A00) a tmavomodrý obrys (#0B1A3A). Žiadne biele škvrny ani bodky.
- **3D hĺbka:** hrubá tmavomodrá spodná hrana. Pri stlačení sa tlačidlo zatlačí dole.
- **Text:** biely s tenkým, čistým tmavomodrým obrysom, aby bol dobre čitateľný.
- **Bubliny predmetov:** zaoblené pilulky, vľavo vykukuje obrázok predmetu v bielom krúžku. Nájdený predmet zozelenie a dostane fajku.
- **Bez rušivých efektov:** bubliny sa nenakláňajú ani nehýbu, aby sa slovo dalo pokojne prečítať.
- **Nájdený predmet:** malý predmet vyletí z obrázka do svojej bubliny a pozadie sa za ním domaľuje. Veľký predmet (stodola, cesta, more…) ostane na mieste a 3× zabliká vo svojom tvare, bez rámčeka.
- **Ostatné prvky v rovnakom štýle:** späť, mince, časomiera, lupa s červeným počítadlom, nastavenia a ukazovateľ postupu.
- **Horná lišta menu:** jedna bublina s avatarom, prezývkou (3–12 znakov), hviezdami, mincami a nastaveniami. Hviezdy sú zlaté 3D fazetované, mince v rovnakých žltých odtieňoch.
- **Percentá v nastaveniach:** biele číslo v tmavomodrom štítku.

## Interaktívni maznáčikovia

Každá téma má vlastného maznáčika; hráč začína s jedným a ďalšie získava ako bonus za dokončenie tém. Vybraný maznáčik ho sprevádza v hre a reaguje na jeho ťahy.

| Téma | Maznáčik | Meno (návrh) | Typická vlastnosť |
| --- | --- | --- | --- |
| Vianoce | Sobík | Tinko | Svietiaci nos, zvonček na krku |
| Halloween | Netopierik | Flip | Visí hore nohami, veľké uši |
| Dovolenka pri mori | Krabík | Kiko | Chodí bokom, má slnečné okuliare |
| Zvieratá a farma | Kuriatko | Pipi | Vykukuje z vajíčkovej škrupinky |
| Škola | Sovička | Lia | Okuliare, malá knižka pod krídlom |
| Domov | Mačiatko | Mimi | Hrá sa s klbkom vlny |
| Záhrada a park | Chameleón | Seeky | Mení farbu a vie sa schovať |
| Jedlo a nápoje | Škrečok | Nibs | Plné líčka jedla |
| Mesto a doprava | Holubík | Rolo | Čiapka taxikára |
| Šport a pohyb | Psík | Dash | Čelenka a píšťalka |

- Na začiatku má hráč sobíka Tinka z prvej témy.
- 3 hviezdy v leveli 10 témy odomknú jej maznáčika.
- Maznáčika sa dá kedykoľvek vymeniť v časti Moja izba.

**Spoločný vzhľad**

- Všetci maznáčikovia sú malé mláďatká s veľkými očami a okrúhlymi tvarmi, nakreslené v rovnakom štýle.
- Každý má na krku malú lupu ako znak hry.
- Mená sú krátke a znejú rovnako vo všetkých 5 jazykoch.

**Kedy a ako reaguje**

| Situácia | Reakcia maznáčika |
| --- | --- |
| Ťuknutie na maznáčika | Zasmeje sa, zamáva alebo povie tip alebo zaujímavosť k téme |
| Zásah predmetu | Pokýve hlavou, pri 3 zásahoch rýchlo za sebou zatlieska |
| Chyba | Zatvorí oči a pokrúti hlavou, nikdy sa nesmeje hráčovi |
| Blokovanie po 3 chybách | Zakryje si oči na 3 sekundy, potom ich otvorí |
| Použitie lupy | Ukáže labkou, krídlom alebo klepetami na miesto, kde je predmet |
| Posledných 10 s | Nervózne bubnuje prstami |
| Výhra | Tancuje, pri 3 hviezdach urobí svoj špeciálny tanec |
| Prehra | Povzbudí hráča: „Skúsime znova?“ |
| Nový deň | Privíta hráča menom a dá mu dennú lupu |

**Starostlivosť a obliekanie**

- Za mince sa dajú kúpiť doplnky: čiapky, okuliare, šály a kostýmy podľa tém (napr. vianočná čiapka, čarodejnícky klobúk).
- Doplnky sú len na ozdobu, nemenia pravidlá. Hra tak má ďalšie využitie mincí popri lupách.
- Maznáčik má v profile časť „Moja izba“, kde si ho hráč prezrie, oblečie a hrá sa s ním.

## Avatary hráča

Každá téma má jedného avatara v jej štýle. Pri prvom spustení si hráč zvolí prezývku a jedného z 10 avatarov; ten ho zastupuje v profile, na konci levelu a neskôr v rebríčku.

**Prihlásenie v prvej verzii**

1. Úvodná obrazovka: sobík Tinko pozdraví a spýta sa na jazyk.
2. Hráč napíše prezývku (3 – 12 znakov).
3. Vyberie si avatara z ponuky a farbu pozadia.
4. Na jednom zariadení môže byť viac profilov, napríklad pre súrodencov.

**Avatary podľa tém**

| Téma | Avatar |
| --- | --- |
| Vianoce | Dievča v zimnej čiapke a šále |
| Halloween | Chlapec v kostýme čarodejníka s plášťom |
| Dovolenka pri mori | Dievča so slamákom a slnečnými okuliarmi |
| Zvieratá a farma | Chlapec farmár v klobúku a montérkach |
| Škola | Dievča so školskou taškou a okuliarmi |
| Domov | Chlapec v pyžame s vankúšom |
| Záhrada a park | Dievča záhradníčka s kanvou |
| Jedlo a nápoje | Chlapec kuchár v kuchárskej čiapke |
| Mesto a doprava | Dievča prieskumníčka s mapou a batohom |
| Šport a pohyb | Chlapec v drese s loptou |

- Všetkých 10 avatarov je na výber hneď od začiatku, aby si každý našiel svojho; avatary majú rôzne farby pleti a účesy.
- Za 30 hviezd v téme sa odomkne zlatý rámček pre avatara tejto témy.
- Avatar sa dá kedykoľvek zmeniť v profile.
- Avatar určuje hlas, ktorý číta slovíčka: dievčenský alebo chlapčenský detský hlas (nahrávky v audio/dievca a audio/chlapec).
- Keďže hra je verejná aj pre deti, nikde sa nepýta skutočné meno ani fotka, len prezývka.

## Obrazovky

Hra má 8 obrazoviek; najdôležitejšia je hracia obrazovka, kde obrázok zaberá väčšinu miesta.

**Hracia obrazovka na mobile (zhora nadol):** lišta (späť, téma a level, mince, nastavenia) → časomiera a lupa → obrázok scény so zoomom, maznáčik v rohu → ukazovateľ postupu → 2 riadky bublín s predmetmi v jazyku učenia (rôzne tvary a dĺžky podľa slova, naraz 4).

| Obrazovka | Čo na nej je |
| --- | --- |
| Prihlásenie | Jazyk, prezývka, výber avatara |
| Menu | Avatar, mince, lupy, tlačidlá Hrať, Moja izba, Obchod, Nastavenia |
| Výber témy | Karty 10 tém s počtom hviezd (všetky otvorené) |
| Výber levelu | Cestička 10 levelov s hviezdami, maznáčik stojí pri aktuálnom leveli |
| Úvod levelu | Číslo levelu, 60 s, počet lúp, „Ťukni pre štart“ |
| Hra | Ako je popísané vyššie |
| Výhra / Prehra | Hviezdy, mince, nové slovíčka z levelu, tlačidlá Ďalej a Znova |
| Moja izba a Obchod | Obliekanie maznáčika, nákup lúp a doplnkov |

Na tablete a PC sa obrázok zobrazí na šírku a zoznam predmetov sa presunie do stĺpca vpravo.

**Mapa levelov a odmena:** kým hráč nedá level 10 na 3 hviezdy, je na mape označený otáznikom. Po prejdení myšou alebo ťuknutí z neho vyskočí bublina s maznáčikom témy, sivým a matným ako náznak odmeny. Po získaní sa maznáčik rozžiari, dostane fajku a pribudne v Mojej izbe.

**Oslava maznáčika:** keď hráč prvýkrát dá level 10 na 3 hviezdy, zaznie fanfára, padajú konfety a maznáčik poskočí. Zobrazí sa „Gratulujeme!“, nový maznáčik a +3 lupy, s tlačidlom Do mojej izby.

**Výhra:** pri 3 hviezdach je hlavné tlačidlo Ďalší level, pod ním Hrať znova a Späť na levely.

**Moja izba:** veľký maznáčik s dekoráciami okolo. Pod ním sú maznáčikovia v dvoch zvislých stĺpcoch po piatich, rovnako veľkí ako avatary. Izba sa dá posúvať.

**Obchod:** tri karty Pomocníci, Moja izba a Môj štýl. Položky sú biele karty s obrázkom, názvom a tlačidlom s cenou. Kúpená vec má zelenú fajku a tlačidlo Použiť alebo Používaš. Ceny a pravidlá sú v Logike a pravidlách.

**Návod pre prvú hru:** pri prvom leveli hra zastaví čas a maznáčik hráča v 5 krokoch ukáže bubliny so slovami, obrázok, časomieru, lupu a ukazovateľ postupu. Ukazovaný prvok svieti, zvyšok obrazovky je stmavený. Návod sa dá preskočiť a znova spustiť v nastaveniach cez „Ako hrať?“.

**Denný bonus:** pri prvom spustení v nový deň sa ukáže okno „Denný bonus!“ s lupou a hráč dostane +1 lupu.

**Veľká výzva (špeciálna téma):** hrá sa na školskej tabuli z Kidbillovho obrázka (art/scenes/special). Má zelený povrch, strieborný hliníkový rám a dole poličku s kriedami a špongiou.
- Tabuľa má najviac 3 strany. Stredná strana má kriedové slniečko, obláčik, srdiečko, kvietok a domček. Ľavá má hviezdu, raketu, planétu a chlapca. Pravá má piškvorky, dúhu, hviezdu a dievča. Medzi stranami je kovový pásik a dole sú bodky so zobrazenou stranou. Na okrajoch sú polopriehľadné šípky.
- Veci sú veľké výrezy s tieňom, mierne natočené. Veľké veci zo scén sú v okrúhlej sklenenej bubline s tmavým obrysom (#0B1A3A), pri ľavom alebo pravom okraji. Nájdená vec zmizne a ostane po nej kriedová fajka ✓.
- Vo výbere tém má karta ako pozadie celú tabuľu. Zamknutá je sivá a má nápis „🔒 Dokonči 3 témy (x/3)“.
- Tajní maznáčikovia Rexo, Lumi a Zip sú v Mojej izbe vo vlastnom rade pod ostatnými, tri vedľa seba. Kým ich hráč nemá, sú to čierne siluety s menom „???“.
- Veci z obchodu pre túto tému sú sivé so zámkom, kým sa téma neotvorí.

**Pauza:** ťuknutie na časomieru hru zastaví, obrázok sa rozmaže a bubliny s predmetmi zmiznú, aby sa počas pauzy nedalo hľadať. V strede je symbol pauzy; po ukázaní myšou alebo prvom ťuknutí sa zmení na play a potvrdením sa hra spustí.

**Jazyk hry a jazyk slovíčok:** pri prvom spustení si hráč vyberie jazyk hry a celé rozhranie je potom v ňom (menu, nastavenia, pauza, výhra, prehra, názvy tém). Jazyk slovíčok v bublinách a hlasu je na začiatku rovnaký a dá sa zmeniť v nastaveniach.

**Nastavenia** (ozubené koliesko v hre aj v menu): hlasitosť hudby, efektov a hlasu slov, každé sa dá aj úplne vypnúť; hlas podľa avatara (dievča, chlapec); rýchlosť hlasu (pomaly, normálne); vibrácie; jazyk hry; jazyk slovíčok. Hra a časomiera počas nastavení stoja, voľby sa uložia v zariadení.

## Obrázky scén a predmety

Každý level má vlastný obrázok scény; čím vyšší level, tým viac predmetov a tým lepšie sú schované.

**Pre všetky scény**

- Rozmer 1536 × 2048 px na výšku a 2048 × 1536 px na šírku, formát WebP.
- Každý hľadaný predmet je na obrázku len raz a musí byť jasne rozpoznateľný, aby hráč vedel, že našiel správnu vec.
- Predmet vyzerá ako typická verzia slova (červené jablko, nie nezvyčajná odroda), lebo hráč sa učí slovíčko.
- Na obrázku sú aj „naťahovacie“ predmety, ktoré sa nehľadajú, aby scéna pôsobila živo.
- Žiadne texty ani písmená v obrázku, aby sedel pre všetkých 5 jazykov.
- Predmety zapadajú do scény, akoby boli jej súčasťou, nie nalepené navrch.
- Každá scéna sa kreslí vo vrstvách: čisté pozadie bez hľadaných predmetov a každý predmet ako samostatný obrázok s priehľadnosťou. Po nájdení predmet z obrázka zmizne a ostane pod ním dokreslené pozadie, akoby tam nikdy nebol.

| Levely | Predmety | Veľkosť predmetu | Schovanie |
| --- | --- | --- | --- |
| 1 – 3 | 5 – 7 | Veľký, cca 1/15 šírky obrázka | Celý viditeľný, na kontrastnom pozadí |
| 4 – 6 | 8 – 10 | Stredný | Môže byť čiastočne zakrytý (do 25 %) |
| 7 – 9 | 11 – 13 | Menší | Zakrytý do 40 %, farebne splýva s okolím |
| 10 | 15 | Malý, ale stále na ťuknutie prstom | Najviac detailov a podobných naťahovacích predmetov |

## 10 tém

Každá téma má vlastné prostredie a farby; chameleón Seeky sa v nej prefarbí. 10 levelov témy je 10 rôznych miest z toho prostredia.

| Téma | Prostredie scén | Hlavné farby | Seeky |
| --- | --- | --- | --- |
| Vianoce | Obývačka so stromčekom, zasnežený dvor, vianočné trhy | červená, zelená, zlatá | červeno-biely |
| Halloween | Tekvicové pole, starý dom, večerná ulica | oranžová, fialová | oranžový |
| Dovolenka pri mori | Pláž, prístav, plachetnica | tyrkysová, piesková | modrý |
| Zvieratá a farma | Dvor, stodola, lúka | zelená, červenohnedá | zelený s fliačikmi |
| Škola | Trieda, chodba, školský dvor | modrá, žltá | žltý |
| Domov | Kuchyňa, izba, kúpeľňa | béžová, pastelové | béžový |
| Záhrada a park | Záhrada, ihrisko, park s jazierkom | svetlozelená, ružová | svetlozelený |
| Jedlo a nápoje | Kuchyňa, trh, raňajky na stole | oranžová, červená | paradajkovo červený |
| Mesto a doprava | Križovatka, stanica, námestie | sivá, žltá, modrá | žltý ako taxík |
| Šport a pohyb | Štadión, telocvičňa, ihrisko | modrá, oranžová | v drese |

**Hudba tém.** Každá téma má známu skladbu, ktorá je voľné dielo (public domain): skladateľ zomrel pred viac ako 70 rokmi alebo ide o ľudovú pieseň. Nahrávky robíme sami, cudzie nahrávky nepoužívame.

| Téma | Skladba | Pôvod |
| --- | --- | --- |
| Vianoce | Jingle Bells | J. L. Pierpont, 1857 |
| Halloween | V sieni kráľa hôr | E. Grieg, 1875 |
| Dovolenka pri mori | O sole mio | E. di Capua, 1898 |
| Zvieratá a farma | Old MacDonald Had a Farm | ľudová |
| Škola | Twinkle Twinkle (melódia abecedy) | ľudová, Francúzsko 18. st. |
| Domov | Uspávanka (Wiegenlied) | J. Brahms, 1868 |
| Záhrada a park | Jar zo Štyroch ročných období | A. Vivaldi, 1725 |
| Jedlo a nápoje | Tanec cukrovej víly | P. I. Čajkovskij, 1892 |
| Mesto a doprava | Radeckého pochod | J. Strauss st., 1848 |
| Šport a pohyb | When the Saints Go Marching In | ľudová |
| Veľká výzva | Kankán (Galop infernal) | J. Offenbach, 1858 |

Nahrávky sú hotové (12-09) v priečinku `music/`: vlastné aranžmány s nástrojmi FluidR3_GM (MIT), MP3 96 kb/s, plynulá slučka, rovnaká hlasitosť. Halloween sa pri každom opakovaní zrýchľuje ako v originále. Robí ich skript `tools/music/render.py`.

**Vzorové zadanie pre ilustrátora alebo AI** (v angličtine, lebo nástroje na obrázky jej rozumejú najlepšie):

```
Cheerful cartoon illustration with a soft 3D render look for a children's hidden-object game,
slightly top-down view, soft rounded shapes, warm light, no text or letters.
Scene: cozy living room on Christmas Eve with a decorated tree.
Clearly visible, each only once: Christmas tree, present, bauble, star, candle.
Add extra decorative objects so the scene feels lively.
Portrait 1536x2048.
```

Pre každý level sa mení scéna a zoznam predmetov podľa súboru témy; pri vyšších leveloch sa pridá „some objects partly hidden behind others“.
