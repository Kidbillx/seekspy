# Stupeň 2.3 – konzistentné vydanie a offline hranie

## 2.3.1 Nemenné verzie
`npm run build` najprv zostaví Vite a potom vytvorí `dist/releases/<sha256>/`.
SHA-256 je odvodený z názvov a obsahu celého výstupu, vrátane nástroja na vydanie.
HTML, kód, katalógy, scény, výrezy, záplaty, fonty, mapy, hudba a hlasy patria do
jedného priečinka. Každý klient používa iba svoju verziu. Staré verzie sa nikdy
neprepisujú. Priamy vstup je stále `/hra/` alebo `/seekspy/`, nie priečinok vydania.

## 2.3.2 Aktualizácia
Hra zisťuje nové vydanie pri štarte, návrate do okna a počas viditeľnosti.
Nevynucuje obnovu. Tlačidlo Aktualizovať hru je len na domove a mape; pred obnovou
uloží profil aj nastavenia a pri chybe obnovu nevykoná. Aktivácia generického SW
nemení verziu práve spustenej hry.

## 2.3.3 Offline
Prvé otvorenie potrebuje internet. Po správe „Základ hry je uložený offline“ je
uložené úplné spustenie (UI, Phaser, katalógy, fonty, avatary, maznáčikovia, karty).
Nahrávky sa v tejto fáze nesťahujú. Po hraní bežnej témy sa na pozadí uložia jej
vizuály, dáta, hudba a všetky jej hlasy (5 jazykov × 2 varianty × 20 predmetov).
Na mape možno samostatne uložiť tému aj pred hraním. Úspech sa zobrazí až po
overení všetkých potrebných súborov. Veľká výzva závisí od dokončených tém;
hromadné uloženie spustí iba výslovná voľba hráča. Návšteva inej témy v off-line
režime bez uložených súborov neodštartuje nefunkčný level. Prehliadač môže
vyrovnávaciu pamäť neskôr evikovať; pripravenosť sa preto opätovne overuje.

## 2.3.4 Zlyhanie cache
Chyba Cache Storage nemení platnú online odpoveď. Zápisy sú súčasťou životnosti
SW udalosti, čiastočné odpovede sa neukladajú; z úplného uloženého MP3 sa dá čítať
rozsah. Offline vstup sa prepne až po úspešnom uložení kompletnej základne.
Neodstraňuje sa localStorage, profil, jeho záloha ani neznáme cache.
Staré cache sa automaticky nemažú; zariadenie ich môže uvoľniť podľa vlastnej kvóty.

## 2.3.5 Nasadenie – až po schválení vlastníkom
Vetva s touto úpravou neaktivuje existujúci workflow main a nesmie sa zlučovať
bez schválenia. Po zlúčení do main ide GitHub Pages ako jeden commit s
`keep_files: true`. Živý Websupport je zámerne oddelený od automatického FTP:
bežný synchronizačný upload môže prepísať index priskoro alebo odstrániť starú verziu.
1. Stiahnuť a archivovať starý index a sw.js mimo webroot. Nemeniť uložené profily.
2. Zostaviť a overiť `npm test && npm run build && node tools/check-release.mjs dist`.
3. Nahrať nový kompletný `releases/<sha256>/` do hry. Počas nahrávania ponechať
   starý index, všetky skoršie adresáre releases, staré assets a stabilné dátové
   adresáre pre klientov pred 2.3. Ak adresár SHA už existuje, overiť zhodu;
   nikdy neprepisovať rôznymi bajtmi.
4. Overiť súbory a SHA-256, HTTP stav a typy médií. Nahrať generický `sw.js`;
   nezastavuje aktuálny level. Otestovať starý vstup.
5. Až potom atomicky premenovať pripravený nový index na `index.html`.
   Ak hosting nevie atomické premenovanie, zastaviť a dohodnúť bezpečný postup.
   Kontrolovať canonical i GitHub Pages oddelene. Pre index a SW nastaviť
   revalidáciu, pre nemenné release cesty je možné použiť dlhú cache.
6. Rollback: obnoviť posledný overený index, prípadne kompatibilný SW. Nemažte
   žiadne herné dáta. Staré adresáre zachovať. Pri návrate pred 2.3 nevracať
   v1 worker, ktorý maže všetky cache začínajúce ultraseek-.

Prvé vydanie má približne 48 MB na serveri, nič z toho sa nesťahuje naraz pri
spustení. Nová verzia má vlastný priečinok a vyžaduje ďalší priestor; Git
deduplikuje identické bloby, FTP hosting nie. Sledujte kvótu a až po samostatnej
dohode odstráňte veľmi staré verzie, nie aktuálnu alebo rollback verziu.

## 2.3.6 Kontroly
`npm test`, typová kontrola, build, kontrola manifestu a URL, regresia uloženia
postupu a prehliadačový test dvoch vydaní na izolovanom serveri.
Fyzické iOS/Safari a Android treba overiť pred produkciou; prehliadač môže cache
vymazať nezávisle od aplikácie.
