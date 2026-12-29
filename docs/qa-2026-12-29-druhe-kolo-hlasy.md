# Oprava zvuku – audit, druhé kolo (29. 12. 2026)

Potvrdených bolo 11 poškodených MP3: ich špička bola −91 až −23,9 dBFS (0,31–0,46 s vrátane MP3 hlavičiek). Samotné zosilnenie by ticho ani chýbajúcu reč neopravilo. Ostatné nahrávky zostali nedotknuté.

## Presné zmeny

| Jazyk, hlas | Súbor | Oprava |
|---|---|---|
| sk, dievča | dovolenka-pri-mori-lod.mp3 | loď |
| sk, dievča | domov-tanier.mp3 | tanier |
| sk, dievča | domov-telefon.mp3 | identický zdravý hlas z mesto-a-doprava-telefon.mp3 |
| sk, dievča | skola-ziak.mp3 | žiak |
| sk, dievča | skola-tabula.mp3 | tabuľa |
| sk, dievča | mesto-a-doprava-most.mp3 | most |
| sk, dievča | jedlo-a-napoje-syr.mp3 | syr |
| sk, dievča | jedlo-a-napoje-caj.mp3 | čaj |
| sk, dievča | zahrada-a-park-vtak.mp3 | vták |
| sk, dievča | zahrada-a-park-vcela.mp3 | včela |
| en, dievča | sport-a-pohyb-palka.mp3 | identický zdravý anglický hlas „bat“ z halloween-netopier.mp3 |

Deväť slovenských náhrad vzniklo **lokálne/offline**, bez plateného API, cez Piper 1.9.3 s hlasom `sk_SK-lili-medium` (slovenský ženský neurónový hlas,
[model a jeho karta](https://huggingface.co/rhasspy/piper-voices/tree/main/sk/sk_SK/lili/medium);
dataset CC0; SHA-256 ONNX modelu `5e157712483b66d99289e663ca5728bceb4b4e48d84d837c58796b2f9690de16`). Pre dievčenský zvuk zvýšený tón o 3 poltóny podľa pôvodného Google TTS postupu; tempo zachované pri zmene tónu. Výstup MP3 24 kHz mono / 64 kb/s, špička približne −4 dBFS. Farba deviatich hlasov nie je identická s pôvodným Google hlasom. Model ani jeho knižnice sa do hry nepridávajú. Dve identické kópie pochádzajú z existujúcich nahrávok Google TTS tejto hry.

## Kontrola

`python3 tools/check-voice-quality.py` dekóduje všetky rečové MP3 cez ffmpeg, skontroluje dĺžku (min. 0,30 s), špičku (min. −18 dBFS) a RMS (min. −36 dBFS), bez sieťového prístupu či plateného API. Prahy sú pod nameranými hodnotami všetkých zdravých nahrávok vrátane krátkych anglických slov. Na chybu končí nenulovým kódom. Samotné MP3 hlavičky nestačia na odhalenie tichej nahrávky.

Kontrola sa spúšťa v nasadzovacom GitHub Actions pred buildom a pre každú novú nahrávku aj v manuálnom postupe generovania hlasov pred zápisom do repozitára. Pôvodných 11 chybných nahrávok skript všetky odmietol s nenulovým kódom.

Kontrola všetkých 2010 súborov po oprave: najkratšie reálne PCM ~0,387 s, najslabšia špička −11,0 dBFS, najmenej RMS −31,4 dBFS; žiadny súbor pod prahom. Kontrola hlasitosti nepreukazuje kvalitu výslovnosti. Pre nové slová boli overené vstupné slovenské fonémy modelu. Skúšobný offline prepis Whisper base/small na samostatných krátkych slovách bol nejednoznačný aj pri kontrolných pôvodných Google nahrávkach (napr. anglické „bat“ prepisoval „But“); výslovnosť ním preto nepovažujeme za potvrdenú. Odporúčame ešte ľudské vypočutie slovenských náhrad v hre.
