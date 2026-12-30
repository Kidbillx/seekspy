# web/

Informačný web **ultraseek.eu**. Hra samotná beží na **ultraseek.eu/hra/** (build z koreňa repozitára).

- `index.html` – úvodná stránka podľa vizualizácií z 30. 12. 2026 (predloha PC 1440 px, mobil 390 px). Slovenské texty sú priamo v nej, jazyk sa volí podľa `#sk`, `#en`, `#de`, `#es`, `#fr`, inak podľa poslednej voľby na webe alebo v hre (spoločný kľúč `ultraseek-lang`, pravidlo je v `src/save/lang.ts`), jazyka v profile hry a prehliadača; pre iné jazyky je základ angličtina. Tlačidlá Hrať otvoria hru v zobrazenom jazyku. Na hosting sa nahráva celý obsah priečinka `web/`.
- `js/home.js` – preklady EN/DE/ES/FR a prepínač jazykov. Je v samostatnom súbore, aby pre preklady netrebalo meniť CSP v `.htaccess`. Po úprave spusti `python3 tools/build-web-images.py`, ktorý obnoví verziu `?rev=` v `index.html`.
- `img/home/` – zmenšené kópie herných obrázkov (mapa pri mori, jablko, mušľa, krab) pre úvod a karty noviniek.
- `img/` – zmenšená grafika pre web, generuje ju `python3 tools/build-web-images.py` z `art/`.

- `privacy.html` – zásady ochrany súkromia v 5 jazykoch (jazyk podľa `#sk`, `#en`, `#de`, `#es`, `#fr`). Zdrojové texty sú v `docs/privacy/`.
- `fonts/` – písma Baloo 2 a Nunito uložené priamo v hre (latin + latin-ext), licencia SIL OFL 1.1 (`OFL-*.txt`). Hra nepoužíva Google Fonts, takže neposiela IP adresy hráčov Googlu.
- `robots.txt` a `sitemap.xml` – pre vyhľadávače (úvod, hra, zásady súkromia). Pri pridaní novej stránky ju dopíš do `sitemap.xml`.

Kontrola úvodnej stránky (320/390/768/1024/1440 px, 5 jazykov, konzola, odkazy, dotykové prvky): `CHROMIUM_EXECUTABLE=... node tools/test-landing-browser.cjs`.
