# 4.3 – Automatická kontrola zdrojového obsahu (29.12.2026)

Predchádzajúci príkaz `npm run content` odkazoval na chýbajúci súbor.
Teraz `tools/check-content.mjs` funguje lokálne bez siete alebo platených API.
GitHub Actions vykoná kontrolu po `npm ci` a pred testami; `npm run build`
tiež kontrolu vyžaduje, takže chyba zablokuje zostavenie aj nasadenie.

## Čo sa kontroluje

- Publikovaná bežná téma: 20 unikátnych predmetov v slovníku aj scéne,
  ich zhodné ID, názov, priečinok a poradie; žiadny pevný počet tém.
- Päť jazykov SK/EN/DE/ES/FR: neprázdne preklady a 2 existujúce MP3 pre
  každý jazyk/predmet. Cesta musí byť bezpečná lokálna cesta; kontroluje
  sa existencia, neprázdnosť a platná prvá MP3 snímka (nie obsah výslovnosti
  alebo dekódovanie celej nahrávky). Starší platný názov cukrovinka-2 je povolený.
- Pozadie, miniatúra, výrezy, dokreslenia, avatar a odmenový maznáčik:
  existujúci WebP s platnou hlavičkou/blokmi; scéna a výrezy majú
  rozmery zodpovedajúce deklarovaným súradniciam.
- Oblasti zásahu, alternatívne oblasti, alphaBox, obtiažnosť, 10 bodov
  vlastnej mapy, typ mapy a farby; odkazy na pet/av, podmienky odomykania;
  tri odmeny Veľkej výzvy v správnom poradí.
- Duplicitné ID, zvukové cesty, poradie, priečinky, chýbajúce zdroje,
  nebezpečné cesty a preklep v stave zverejnenia.
- Nezverejnená téma môže byť `draft`, `prepared`, `seasonal` alebo
  `archived` a nevyžaduje úplné herné zdroje. Publikovať až po doplnení.
  Katalóg avatarov a maznáčikov, ktorý hra načíta priamo, musí byť úplný.

Aktuálny výsledok: 11 tém vrátane Veľkej výzvy, 200 predmetov, 2 000
referencovaných hlasových nahrávok, 11 hudobných MP3, 13 maznáčikov,
10 avatarov, 424 overených rôznych obrázkov. Bez chýb. Nič sa automaticky
neopravuje ani nemaže. Build zostal byte-identický s 4.1 (release
6d56627084f21604c3461255717a4b9c5a406720e8afcd736a5064f8bf6dda83).
Ponechaná je aj následná kontrola vydania `tools/check-release.mjs`.

## Ako použiť pri novej téme

```sh
npm run content
npm test
npm run build
```

Ak je chyba, skript skončí nenulovým kódom a vypíše konkrétny predmet,
jazyk, súbor alebo oblasť. Lokálne testy nasimulujú chýbajúcu nahrávku,
poškodený obrázok/MP3, zlé odmeny, duplicitné ID, nesprávne súradnice,
cestu mimo projektu, chýbajúci jazyk a neplatný stav. Používajú iba
dočasné kópie, nikdy živú hru.
