# UltraSeek

Náučná hra o hľadaní predmetov na obrázku. Hráč hľadá skryté predmety a popri tom sa učí slovíčka v piatich jazykoch: slovenčina, angličtina, nemčina, španielčina a francúzština.

*An educational hidden-object game: find the items in the picture and learn their names in Slovak, English, German, Spanish and French.*

> Pracovný názov bol SEEKSPY. 9. 12. 2026 sme ho zmenili na **UltraSeek**, lebo na Google Play už je hra „Seek Spy“. Repozitár sa zatiaľ volá `seekspy`.

## Stav projektu

Projekt je vo fáze **konceptu a návrhu**. Kód hry ešte nie je napísaný.

| Hotové | Dokument |
| --- | --- |
| Koncept hry | [docs/01-koncept-hry.md](docs/01-koncept-hry.md) |
| Logika a pravidlá | [docs/02-logika-a-pravidla.md](docs/02-logika-a-pravidla.md) |
| Technický návrh | [docs/03-technicky-navrh.md](docs/03-technicky-navrh.md) |
| Dizajnový manuál | [docs/04-dizajnovy-manual.md](docs/04-dizajnovy-manual.md) |
| Zásady ochrany súkromia (SK, EN, DE, ES, FR) | [docs/privacy/](docs/privacy/sk.md) · [web/privacy.html](web/privacy.html) |
| 10 tém, 200 predmetov v 5 jazykoch | [content/themes](content/themes), [tabuľka CSV](content/temy-a-predmety.csv) |

## Spustenie hry

Potrebuješ [Node.js](https://nodejs.org/) 20 alebo novší.

```
npm install
npm run dev        # hra na http://localhost:5173
npm test           # testy pravidiel
npm run build      # zostavená hra v priečinku dist/ (stačí nahrať na web)
```

Stav: 1. etapa. Hrá sa 10 tém (Vianoce a Šport majú zatiaľ len 5 predmetov), profil, mapa levelov, lupa, hviezdy, mince, maznáčik za tému a nastavenia. Obchod, Moja izba, návod a Veľká výzva prídu v ďalšej etape.

## Ako sa hrá

- Hra má témy (Vianoce, Halloween, Dovolenka pri mori, ...) a každá téma má 10 levelov.
- V každom leveli treba do 60 sekúnd nájsť na obrázku všetky predmety zo zoznamu.
- Za splnený level sú 1 až 3 hviezdy a mince. Lupa raz za level ukáže, kde je jeden predmet.
- Po nájdení predmetu zaznie jeho výslovnosť a ukáže sa preklad do ostatných jazykov.
- Ku každej téme patrí maznáčik, ktorého hráč získa za jej dokončenie, a avatar.

## Technológie

TypeScript, [Phaser 4](https://phaser.io), Vite, PWA. Hra pobeží v prehliadači na PC, mobile aj tablete a bude zverejnená cez GitHub Pages.

## Štruktúra

```
docs/        návrhové dokumenty
content/     témy a predmety (theme.json pre každú tému)
src/         kód hry: logic (pravidlá), save (profil), game (obrázok v Phaseri), app.ts (obrazovky)
public/      grafika pre hru (WebP), písma, zásady súkromia
locales/     texty rozhrania v 5 jazykoch
audio/       výslovnosť predmetov
music/       hudba tém (MP3, plynulá slučka)
web/         zásady súkromia (privacy.html) a vlastné písma (fonts/, OFL)
tests/       testy pravidiel
```

## Licencia

Kód je pod licenciou [MIT](LICENSE). Obrázky, hlasy, hudba a texty tém sú pod licenciou [CC BY-NC 4.0](ASSETS-LICENSE.md), písma pod SIL OFL 1.1.
