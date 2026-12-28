# UltraSeek.eu – bod 3.1 | Bezpečnostné hlavičky
**28.12.2026 • schválené pozorovacie nasadenie**

## Čo sa mení
1. HSTS – prehliadač bude po úspešnom HTTPS spojení vyžadovať HTTPS.
   Začať iba 300 sekúnd, bez includeSubDomains/preload; až po overení
   certifikátu a presmerovaní postupne predĺžiť na deň, potom rok.
2. CSP – povoľuje vlastné skripty, obrázky, písma, zvuky, service worker a
   vlastné iframe. Inline skripty landing stránky a zásad súkromia iba podľa
   presného SHA-256. Nepovoľuje unsafe-inline pre JavaScript ani unsafe-eval.
   Inline CSS je povolené, pretože existujúca hra dynamicky nastavuje štýly.
3. X-Frame-Options SAMEORIGIN a CSP frame-ancestors self – bráni cudziemu
   webu vložiť hru do iframe. Vlastné okno zásad súkromia funguje.
   Kidbill.eu na hru odkazuje, nebolo zistené priame vkladanie.
4. X-Content-Type-Options nosniff – zabráni spúšťaniu súborov v nesprávnom
   MIME type. Manifest už pri 2.3 dostal správny application/manifest+json.
5. Referrer-Policy strict-origin-when-cross-origin a Permissions-Policy –
   obmedzuje informácie pre cudzie weby a nepovolený prístup ku kamere,
   mikrofónu, polohe, platbám a USB. Nezasahuje do prehrávania hlasov.

## Zistenie z testu offline
Service worker 2.3 vytvára syntetickú offline HTML odpoveď bez CSP/XFO.
Online ochrana preto nestačí na úplnú ochranu offline vstupu. Zmena v public/sw.js zachováva CSP z uloženého HTML, pridáva bezpečné offline
hlavičky a aj pre staré cache bez hlavičiek nastaví aspoň frame-ancestors
self, object-src none, base-uri none a form-action self. Neprenáša HSTS,
cookies ani Content-Length, nemaže cache či profil. Na starý offline
vstup bez uloženého CSP sa zámerne nevynucuje plná nová politika, ktorá
by mohla porušiť staršiu verziu hry.

## Testy
Lokálne izolované Chromium 156, presná produkčná verzia 2.3. Testy boli
vykonané s CSP už vo vynútenom režime. Prehliadačovú kontrolu offline hry
dopĺňajú skoršie testy 2.3. Negatívne kontroly využívajú iba lokálne testovacie
stránky a neútočia na produkciu. 12 kontrol návrhu prešlo úspešne; doplnené sú tri regresné testy SW.
Pred nasadením na hosting treba overiť syntax a efekt Apache/Websupport,
skontrolovať mobilné Safari/iPad a Android. HSTS HTTP test na lokálnom
loopback serveri neoveruje skutočné TLS správanie.

## Bezpečný postup – až po schválení
- Najprv uložiť zmeny SW v bezpečnej vetve, nová nemenná release verzia podľa
  pravidiel 2.3. Nahratie nových súborov pred aktiváciou indexu.
- Stiahnuť presný aktuálny koreňový .htaccess, zálohovať, porovnať s repom,
  PRIPOJIŤ schválený report-only blok. Ponechať /hra/.htaccess z 2.3.
- Overiť HTTPS hlavičky, statusy, MIME, landing, mapu, level, zvuk, offline
  a zásady súkromia na reálnom hostingu. Report-only sledujeme manuálne
  v konzole prehliadača; žiadny externý reportovací server sa nepridáva.
- Až v ďalšom kroku, po schválení a úspešnej kontrole, nahradiť report-only
  hlavičku Content-Security-Policy-Report-Only za Content-Security-Policy. Nekopírovať oba bloky súčasne.
- Pri zmene inline skriptu landing/privacy sa musí súčasne aktualizovať
  jeho hash v CSP (nie pridať unsafe-inline). Zálohy starších release
  súborov treba ponechať a overiť aj návrat.
- HSTS rollback: poslať max-age=0 cez HTTPS, ak to okolnosti vyžadujú.
  Obnoviť pôvodný .htaccess z presnej zálohy. Pri SW návrate ponechať
  kompatibilný worker 2.3+, aby sa nevymazali zásoby starších cache.
- GitHub Pages vlastné HTTP hlavičky .htaccess nepoužíva; kontrola 3.1 sa
  týka canonical Websupport hostingu, nie tvrdenia o hlavičkách tretieho hosta.

## Zdroje
- https://developer.mozilla.org/en-US/docs/Web/Security/Practical_implementation_guides/CSP
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security
- https://httpd.apache.org/docs/current/mod/mod_headers.html

## Zopakovať test

Spusti npm test a npm run build. Prehliadačový návrh testu a výsledky sú v balíku UltraSeek-3.1-navrh.zip.

## Schválený ostrý režim CSP – 28.12.2026

Presný produkčný build úspešne prešiel 36 kontrolami (12 na každom z rozmerov 390×844, 820×1180, 1366×900 v emulácii Chromium). Ochrana sa vynucuje nahradením jediného názvu HTTP hlavičky, pravidlá CSP, HSTS a súbory hry ostávajú rovnaké. Pôvodný report-only súbor je záloha. Staršie offline záznamy zostávajú kompatibilné s minimálnou ochranou, nové stiahnuté záznamy získajú plnú CSP. Skutočné iOS/Android zariadenia neboli overené.
