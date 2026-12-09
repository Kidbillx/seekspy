# Hudba tém

Každá téma má jednu známu skladbu, ktorá je **voľné dielo** (autor zomrel pred viac ako 70 rokmi alebo ide o ľudovú pieseň). Aranžmány a nahrávky sú naše. Nástroje pochádzajú zo sady FluidR3_GM (licencia MIT). Súbory sú MP3 96 kb/s, nahrané tak, aby sa dali plynulo opakovať dokola.

| Súbor | Téma | Skladba |
| --- | --- | --- |
| vianoce.mp3 | Vianoce | Jingle Bells (J. L. Pierpont, 1857) |
| halloween.mp3 | Halloween | V sieni kráľa hôr (E. Grieg, 1875), zrýchľuje sa |
| more.mp3 | Dovolenka pri mori | 'O sole mio (E. di Capua, 1898) |
| farma.mp3 | Zvieratá a farma | Old MacDonald Had a Farm (ľudová) |
| skola.mp3 | Škola | Twinkle, Twinkle, Little Star (ľudová) |
| domov.mp3 | Domov | Uspávanka (J. Brahms, 1868) |
| zahrada.mp3 | Záhrada a park | Jar zo Štyroch ročných období (A. Vivaldi, 1725) |
| jedlo.mp3 | Jedlo a nápoje | Tanec cukrovej víly (P. I. Čajkovskij, 1892) |
| mesto.mp3 | Mesto a doprava | Radeckého pochod (J. Strauss st., 1848) |
| sport.mp3 | Šport | When the Saints Go Marching In (ľudová) |
| special.mp3 | Veľká výzva | Kankán (J. Offenbach, 1858) |

Nahrávky sa robia skriptom `tools/music/render.py` (melódie sú v `tools/music/songs.py`). Potrebuje `fluidsynth`, sadu zvukov `FluidR3_GM.sf2`, `ffmpeg` a Python s balíčkami `mido` a `numpy`:

```
cd tools/music && python3 render.py            # všetky témy
cd tools/music && python3 render.py vianoce    # jedna téma
```
