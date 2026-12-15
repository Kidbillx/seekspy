# Šablóna mapy levelov

Každá téma má mapu 10 levelov (level 1 dole, level 10 hore s darom). Vzhľad mapy sa nekreslí ručne: téma si vyberie **šablónu** v `content/catalog/themes.json`.

```json
"map": { "layout": "wave", "path": "#FFF3D6" }
```

| `layout` | Tvar | Vhodné pre |
|---|---|---|
| `zigzag` | striedavo vľavo a vpravo | dynamické témy (šport, Halloween) |
| `wave` | jemná vlna cez stred | pokojné témy (more, domov, mesto) |
| `serpentine` | vľavo, stred, vpravo, stred | témy s dlhším dejom (Vianoce, farma, záhrada) |
| `beach` | mierne kľukatá cestička bližšie k stredu | Halloween (cesta po kamennom chodníku na obrázku) |

- `path`: farba bodkovanej cesty (voliteľné, predvolene krémová).
- `pts`: voliteľne vlastných 10 bodov `[x, y]` v pomeroch 0–1 (x zľava, y zhora, level 1 prvý). Použije sa namiesto šablóny.

## Nová téma alebo nová šablóna

1. Nová téma: pridaj do `themes.json` blok `map` s niektorou šablónou. Test `tests/levelmap.test.ts` zlyhá, ak ho téma nemá.
2. Nová šablóna: pridaj funkciu do `X` v `src/logic/levelmap.ts` (vodorovná poloha levelu `i` v pomere 0–1). Test overí na 4 veľkostiach obrazovky, že sa levely neprekrývajú (min. 72 px), nevyjdú za okraj a idú zdola nahor.
3. Počet levelov je vždy 10 (`LEVELS` v `rules.ts`); počty predmetov a čas sú spoločné pre všetky témy (docs/02).
