# UltraSeek – druhé kolo auditu, 29. 12. 2026

Základ: PR #46 (vydanie c47b8433), žiadna zmena produkčných profilov.

| Bod | Výsledok |
|---|---|
| 1 – HTTP 429 pri okamžitom vstupe z úvodnej stránky | Úvod načítava viditeľné ilustrácie postupne s opakovaním po chybe. Hra ešte pred načítaním štýlov, obrázkov a hlavného modulu skúša zaregistrovať service worker s obmedzenými opakovanými pokusmi. Jeho spoločná fronta púšťa sieťové požiadavky po 275 ms, rešpektuje Retry-After. Ak prehliadač workery neumožňuje, ostáva možnosť hrať online. |
| 2 – 11 tichých MP3 | Jedenásť nahrávok nahradených; všetkých 2010 dekóduje a prejde limitmi hlasitosti. Kontrola v CI. Deväť slovenských náhrad má inú farbu hlasu; výslovnosť vyžaduje ľudské vypočutie. |
| 3 – prekrývanie nápovedy/odmeny | Samostatne posúvateľná mapa, vrchná odmena sa zmestí pri leveli 9, žiadny posun celého rámu. |
| 4 – predčasná hláška offline | Kým sa automatické uloženie ešte len plánuje, technické varovanie ani opakovacie tlačidlo sa nezobrazujú. Pri skutočnom zlyhaní sa dá uloženie zopakovať. |
| 5 – dotykové plochy | Ceny v obchode, voľby hlasu/rýchlosti, nastavenia, offline retry atď. majú najmenej 44 CSS px aj pri zmenšenom hernom ráme. |
| 6 – hra naležato | Pôvodný portrét bez orezania/deformácie využíva 96,8 % výšky v simulácii 812 × 375, ovládanie po boku. Zväčšenie na celú šírku by vyžadovalo nové horizontálne scény, preto nemeniť pomer strán a zásahové oblasti. |
| 7 – denný bonus | Existujúcu ochranu proti posunu dozadu zachovávame. Bez serverového času nemožno spoľahlivo rozpoznať posun dopredu; zavedenie účtov/servera je samostatné rozhodnutie. |
| 8 – 4 nepresné výrezy | Opravené obrysy ulice, školy v meste, stoličky a medaily; pôvodné scény, polohy a zásahové oblasti ostávajú. |
| 9 – názov pri Späť | Odstup najmenej 16 px na mape, upravený odstup názvu levelu. |
| 10 – 59/60 vo výzve | Zachovaných 60 jedinečných predmetov; 20 na každú stranu, max. 3 veľké bočné výrezy na stranu. Prebytočné idú do zmenšenej mriežky. |
| 11 – hviezdy | Ide o existujúce pravidlo, nie chybu. Návrh: 2★ za ≥20 s alebo ≤2 chyby; 3★ za obe podmienky. Zmena mincí a obtiažnosti iba po samostatnom schválení. |

## Regresie
- Reálny lokálny Chromium limit 26 požiadaviek za 4 s: okamžitý vstup z úvodu, priame otvorenie hry, zámerne odmietnutý worker, art pack a obrázok z úvodu. 0 prirodzených 429, úspešný prvý level aj uloženie a offline opakovanie (242 súborov témy). Bez záťažového testovania živého Websupportu. Serverový limit nemožno garantovať na každej sieti.
- Úvodná galéria/404: 320/390/800/1280 px, klávesnica, preklad a opakovanie obrázka.
- Automatické offline ukladanie: čerstvý profil nevidí falošnú chybu; vyvolaná chyba ukáže 44px retry a následný pokus uspeje. Aktualizácia vydania a uložený profil zostávajú použiteľné, vrátane offline MP3 rozsahov.
- 9 variantov rozlíšenia/jazyka: 320×568 SK/DE/ES/FR, 390×664 SK, 390×844 EN, 812×375, 820×1180, 1440×900. Dotykové plochy, level 9, návrat, odmena, všetky tri karty obchodu.
- 1 200 kombinácií plánov (120 trojíc tém × 10 levelov); skutočný dotykový level 10 v Chromium dokončený 60/60, 3★, Rexo uložený.
- Overené presmerovanie www.ultraseek.eu a /hra/ na kanonický HTTPS bez www, HTTP 200.
- Aktualizovaná CSP zachová prísnu politiku, iba povoľuje presné SHA256 nových dvoch inline skriptov. Staré hashy ostávajú pre spätnú kompatibilitu.

Ďalšie záznamy: [grafika](qa-2026-12-29-druhe-kolo-grafika.md), [hlasy](qa-2026-12-29-druhe-kolo-hlasy.md), [herná logika](qa-2026-12-29-kolo2-herna-logika.md). Testy sú simulácia prehliadača, nie fyzický iPhone/iPad/Android a nie nezávislé ľudské overenie výslovnosti.
