# Licencia na obrázky, zvuky a hudbu / Assets licence

**Kód** hry je pod licenciou MIT (súbor [LICENSE](LICENSE)). **Obsah** hry, teda obrázky, zvuky, hlasy a hudba, má samostatnú licenciu uvedenú nižšie.

## Čo platí pre ktoré súbory

| Priečinok | Čo obsahuje | Licencia |
| --- | --- | --- |
| `art/` (scény, maznáčikovia, avatary, ikony) | grafika hry | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |
| `audio/` (výslovnosť slov) | hlasy vytvorené cez Google Cloud Text-to-Speech, 9 slovenských náhrad cez Piper | CC BY-NC 4.0 |
| `music/` | nahrávky skladieb tém | CC BY-NC 4.0 (nahrávka), skladby sú voľné dielo |
| `content/` (texty tém a predmetov) | názvy a preklady | CC BY-NC 4.0 |
| `public/img/ui/p3/`, `public/img/avatars/blue-boy.webp` | kresby nového menu, profilu, slovníka a prehľadu, vyrezané z predlôh autora | CC BY-NC 4.0 |
| `web/fonts/`, `public/fonts/` | písma Baloo 2 a Nunito, zúžený rez Nunito pod názvom UltraSeek Rounded | [SIL OFL 1.1](web/fonts/) |

**CC BY-NC 4.0** znamená: obsah môžeš kopírovať, upravovať a zdieľať, ak uvedieš autora („UltraSeek, Kidbillx“) a odkaz na licenciu, a **nepoužiješ ho na komerčné účely**.

## Poznámky

- Časť grafiky vznikla s pomocou nástrojov umelej inteligencie a autor ju upravil a vybral. Podľa súčasnej praxe (US Copyright Office 2025, Mestský súd v Prahe 2024) nemusí byť čisto strojovo vytvorený obsah chránený autorským právom. Licencia platí v rozsahu, v akom ochrana existuje.
- Hlasy slov sú vytvorené prevažne službou Google Cloud Text-to-Speech. Podľa podmienok Google patrí výstup používateľovi služby. Deväť slovenských náhrad vzniklo offline pomocou Piper, hlasom [sk_SK-lili-medium](https://huggingface.co/rhasspy/piper-voices/tree/main/sk/sk_SK/lili/medium) (dataset CC0); presné súbory a pôvod sú uvedené v [zázname opravy](docs/qa-2026-12-29-druhe-kolo-hlasy.md).
- Hudba: skladby tém sú staré skladby, ktoré sú už voľným dielom (napr. Jingle Bells, 1857; Grieg, Vivaldi, Brahms, Čajkovskij, J. Strauss st.; ľudové piesne). Nahrávky vznikli v rámci projektu, bez cudzích nahrávok. Zvuky nástrojov pochádzajú zo sady FluidR3_GM (licencia MIT).
- Názov **UltraSeek** a logo nie sú súčasťou tejto licencie.

---

## English summary

The **code** is MIT-licensed (see [LICENSE](LICENSE)). Game **assets** (`art/`, `audio/`, `music/`, `content/`) are licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/): you may share and adapt them with attribution ("UltraSeek, Kidbillx") for **non-commercial** purposes only. Fonts in `web/fonts/` are under the SIL Open Font License 1.1. Music recordings are our own; the compositions are in the public domain; instrument samples come from FluidR3_GM (MIT). The name **UltraSeek** and its logo are not covered by this licence. Some artwork was made with AI tools and may not be protected by copyright; the licence applies to the extent that protection exists.
