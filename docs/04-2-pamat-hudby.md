# 4.2 – Pamäť hudby tém (29.12.2026)

Východisko: main 1893ec5fb0f429b4c444c3bffe3de8a38db31cb4 (4.1).
Predtým `Map<string, Promise<AudioBuffer | null>>` držala dekódované
skladby až do zatvorenia stránky. Pri rýchlom prepnutí navyše zostávalo
niekoľko zdrojov dobehnúť nezávisle. MP3 majú celkovo približne 7,6 MB,
ale prehrávaný PCM vo Web Audio (float32, stereo) je mnohonásobne väčší.

## Oprava
- Žiadna neobmedzená uložená mapa dekódovaných skladieb. Jedna aktívna
  slučka, najviac jedna odchádzajúca slučka pri prechode alebo jeden
  načítavaný/dekódovaný náhradný buffer. Ďalšie rýchle voľby zrušia
  prebytočné sieťové sťahovanie a počkajú na existujúce dekódovanie;
  dokončený neaktuálny buffer sa nepoužije.
- Pôvodná skladba hrá až do pripravenosti nasledujúcej; natívny loop,
  0,8 s nábeh, 1,5 s dobeh a spoločné ovládanie hlasitosti ostali.
  Po dobehnutí sa zdroj a zosilňovač odpoja. Chybný prenos sa pri
  ďalšom výbere neopakuje nekonečne, ale je možné ho opäť skúsiť.
- Komprimované MP3 sa naďalej ukladajú v cache prehliadača/offline
  workerom; pri návrate k staršej téme sa znova dekódujú.
- Žiadne úpravy MP3, výslovnosti, hry, profilu, pravidiel, CSP ani verzie workeru.

## Meranie

Chromium headless 156, lokálna zostava a dočasný profil, návšteva
všetkých 11 tém v rovnakom poradí bez reloadu. Nástroj zaznamenal
skutočne dekódovanú dĺžku, počet kanálov a vzorkovaciu frekvenciu
44,1 kHz. Po dobehnutí crossfade a dvoch kontrolovaných garbage collections
zmeral cez WeakRef počet ešte dostupných dekódovaných AudioBuffer objektov
a ich PCM veľkosť (`length × numberOfChannels × 4`).
To nie je celková pamäť procesu ani meranie fyzického telefónu.

| Stav | Pred | Po |
|---|---:|---:|
| Dekódované skladby celkom | 11 | 11 |
| Ešte dostupné buffre po prepnutí | 11 | 1 |
| Ešte dostupné PCM bajty | 231 415 536 | 9 676 800 |
| Súčasne hrajúce zdroje, pozorované maximum | 6 | 2 |
| Aktívna slučka po ustálení | 1 | 1 |

V tomto scenári kleslo stále držané PCM o 95,8 %. Posledná hudba je
najkratšia (Veľká výzva), preto 9,7 MB nie je univerzálny limit;
pri najdlhšej skladbe je pri 44,1 kHz jedna slučka približne 35,7 MB.
Krátky prechod môže držať dve skladby. Skutočná pamäť prehliadača závisí
aj od obrázkov, JavaScriptu a interných zvukových dát.

Testoval sa natívny loop všetkých skladieb, stíšenie/obnovenie na 40 %,
skutočné prehrávanie uloženej hudby offline po obnovení stránky,
a štart offline levelu. Jednotkové testy kryjú rýchle prepínanie,
zrušenie požiadavky, zdieľanie voľby, odpojenie zdroja, chybu a retry.
```sh
npm run build
CHROMIUM_EXECUTABLE=/path/to/chromium node tools/test-music-browser.cjs dist
# Pre pôvodnú zostavu (zostavenú samostatne):
CHROMIUM_EXECUTABLE=/path/to/chromium node tools/test-music-browser.cjs /path/to/old/dist baseline
```

Kontrola 4.1: rovnaký lokálny benchmark Vianoce 1 (3 behy, mobilný
CPU/sieť profil) po 4.2: 4,466 s (4,188–4,576) vs. 4,190 s pri poslednom
opakovaní 4.1; výsledky sú v doterajšom prirodzenom rozptyle.
