# 5 — Cache a konfigurácia (29.12.2026)

- Nemenné verzie pod /hra/releases/<SHA-256>/ dostávajú
  Cache-Control: public, max-age=31536000, immutable pri 200, 206 a 304.
  Chyby >=400 majú no-store. ExpiresActive je vypnuté len v releases,
  mimo zostáva pôvodných 7 dní pre obrázky a 30 dní pre písma.
- Root landing/privacy/robots/sitemap a herné index.html/sw.js vyžadujú
  revalidáciu; žiadne cache resetovanie profilu alebo offline zásob.
- Brotli už server poskytoval pre HTML/JS/CSS/JSON; ponechaný.
  WebP, WOFF2 a MP3 sa znovu nekomprimujú. MIME a byte-range zostávajú.
- HSTS z 300 s na 86400 s po overení HTTPS a presmerovaní; bez
  includeSubDomains, bez preload. CSP a ostatné bezpečnostné hlavičky nezmenené.
- Staré .bak súbory na webe sa nesmú servírovať. Pravidlo blokuje príponu,
  nič sa nemaže. Výpis priečinkov už server zakazuje.
- Presná pôvodná herná .htaccess doplnená do repa (bez zmeny obsahu).
  GitHub Pages .htaccess nevyužíva; pravidlá patria na Websupport.

## Test
Pred ostrou zmenou izolovaný test na rovnakom hostingu potvrdil 200/206/304
s jedinou immutable hlavičkou, 404 bez cache, HSTS 86400 s, zachovanie CSP,
a zablokovaný neškodný testovací .bak (403). Produkčné herné súbory sú
identické s vydaním 4.2 (4f699c95083bd6363d76fa23d508d35e3df1d67ddf4edd67b140155c36fc69b6).
Pri zmene root konfigurácie treba zopakovať kontrolu hlavičiek, stránky a hry.

## Návrat
Záloha UltraSeek-pred-5-konfiguracia-20261229.zip mimo verejného webu
obsahuje pôvodné web/.htaccess a web/hra/.htaccess. Nový súbor
web/hra/releases/.htaccess pred zmenou neexistoval; pri návrate odstrániť
iba tento súbor a obnoviť root konfiguráciu. Ak je potrebný okamžitý návrat
HSTS, cez HTTPS poslať max-age=0; potom obnoviť pôvodné 300 s.
Nedotýkať sa nemenných release adresárov ani údajov hráčov.
