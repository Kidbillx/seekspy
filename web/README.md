# web/

Informačný web **ultraseek.eu**. Hra samotná beží na **ultraseek.eu/hra/** (build z koreňa repozitára).

- `index.html` – informačná stránka o hre v štýle obchodu s aplikáciami, 5 jazykov (`#sk`, `#en`, `#de`, `#es`, `#fr`, inak podľa jazyka prehliadača). Na hosting sa nahráva celý obsah priečinka `web/`.
- `img/` – zmenšená grafika pre web, generuje ju `python3 tools/build-web-images.py` z `art/`.

- `privacy.html` – zásady ochrany súkromia v 5 jazykoch (jazyk podľa `#sk`, `#en`, `#de`, `#es`, `#fr`). Zdrojové texty sú v `docs/privacy/`.
- `fonts/` – písma Baloo 2 a Nunito uložené priamo v hre (latin + latin-ext), licencia SIL OFL 1.1 (`OFL-*.txt`). Hra nepoužíva Google Fonts, takže neposiela IP adresy hráčov Googlu.
- `robots.txt` a `sitemap.xml` – pre vyhľadávače (úvod, hra, zásady súkromia). Pri pridaní novej stránky ju dopíš do `sitemap.xml`.
