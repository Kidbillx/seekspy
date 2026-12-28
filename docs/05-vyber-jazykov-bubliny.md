# UltraSeek – výber jazykov v bubline

Nastavenia → Jazyky v bubline:
- Hlavné slovíčko je vždy v zvolenom jazyku slovíčok a jeho výslovnosť ostáva nezmenená. Hlavná voľba je zlatá a uzamknutá.
- Ostatné štyri jazyky možno nezávisle zapnúť/vypnúť; počet zahŕňa hlavné slovo (1–5). Predvolených 5 jazykov zachová pôvodný vzhľad. Nastavenie `bubbleLangs` sa ukladá lokálne, exportuje a importuje s ostatnými nastaveniami. Starý profil bez tejto voľby dostane pôvodné všetky jazyky. Zmena hlavného jazyka nezmení preferovaný zoznam prekladov.
- Nastavenia sú preložené v SK/EN/DE/ES/FR. Na malých displejoch má voľba vlastný riadok a veľké tlačidlá. V bubline pri otočení prepočítame polohu, na úzkej scéne zmenšíme okraje a písmo; bez sekundárnych jazykov nevznikne prázdna tabuľka.

## Overenie
172 Vitest + 6 Python testov. 160 kombinácií výberu, obnova starých nastavení, uloženie a import/export. Izolovaný Chromium 156: 7 viewportov (320×568, 390×844, 820×1180, 1180×820, 812×375, 568×320, 1366×900), skutočný zásah predmetu v leveli Vianoce, zvolené preklady, poloha a rozmery, trvalosť nastavenia po reload, dotyk, otočenie počas zobrazenej bubliny a 5 lokalizácií. Na fyzických iPhone, iPad a Android zariadeniach netestované. Test: `CHROMIUM_EXECUTABLE=... node tools/test-bubble-browser.cjs` po `npm run build` (Playwright v testovacom prostredí).

Nasadenie ako nové nemenné vydanie podľa bodu 2.3. Herné dáta, výslovnosť, profil, service worker a bezpečnostné hlavičky sa nemenia. Predošlé vydanie ponechať pre hráčov offline a návrat.
