# QA 29.12.2026 – oprava grafiky a galérie
## Body 2, 9 a 11
- Nový ručný výrez alebo ilustrácia pre 15 hlásených predmetov v šiestich témach.
- Učiteľ je postava pri katedre, nie katedra. Plagát Trieda zobrazuje triedu;
  tabuľka Izba na dverách zobrazuje skutočný interiér. Na zastávke je symbol
  autobusu namiesto zákazu vjazdu.
- Veľké plochy (more, cesta, park, sieť, okno, lavica atď.) sa po nájdení
  zvýraznia namiesto vymazania okolitého prostredia. Naďalej bodujú len raz.
- Vianoce: krabica je obyčajná kartónová krabica bez mašle. Darček už nemá
  alternatívnu zásahovú oblasť krabice. Obe veci majú samostatný výrez a záplatu.
- Galéria úvodnej stránky sa generuje z aktuálnych `public/img/scenes` namiesto
  historických grafických podkladov. Všetkých 10 odkazov má verziu podľa SHA-256
  súboru a skutočné rozmery; stará cache nemá zobrazovať predchádzajúci obrázok.
- Nezmenené: 200 ID predmetov, 2 000 hlasových nahrávok, päť jazykov a odmeny.

## Opätovné generovanie
Pillow + NumPy:
```sh
python tools/scene-cut/repair-qa-20261229.py
python tools/build-web-images.py
npm run content
npm test
```
Pôvodné podklady v `art/scenes` zostávajú zachované. Ručne zložené vrstvy
učiteľa/krabice a pôvodná záplata krabice v `art/scene-fixes` sú vstupmi
opakovaného generovania. Pri neskoršom automatickom vystrihovaní scén spustiť
opravu znova. Upravené výrezy boli vizuálne kontrolované v kontaktnej tabuľke;
vianočný darček a krabica aj po samostatnom nájdení. Testy kontrolujú geometriu,
odstránenie alternatívnej oblasti a verzie/rozmery skutočných obrázkov galérie.
