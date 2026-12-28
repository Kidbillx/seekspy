# UltraSeek – 3.2 Zabezpečenie automatizácií GitHub

- Druh zmeny: iba konfigurácia CI, pomocný skript a testy. Súbory hry a Websupport nemeníme.
- Všetkých päť GitHub Actions je pripnutých na overené úplné SHA z aktuálnych upstream tagov v4. Pri aktualizácii verzie over originálny repozitár a nové SHA; najprv CI na pull requeste.
- Predvolené práva workflow sú prázdne. Build a generovanie hlasov majú len `contents: read` a checkout neukladá token. Iba samostatné dokončovacie joby majú `contents: write`; spúšťajú sa výhradne na main. Do jobu publikovania prechádza otestovaný build pomocou artefaktu, nie npm skripty s právom zápisu.
- Hlasový workflow prijíma iba existujúce ID z katalógu. Vstup ide cez premennú IDS a Python argumentové pole, nikdy cez priamu interpoláciu do shellu. Neznáme/prázdne ID alebo nepovolený formát sa odmietnu pred použitím Google API. Duplicity sa odstránia. Zápis súborov je obmedzený na požadované MP3 v adresári audio. Pri zmene main sa `git push` bez force bezpečne odmietne; treba spustiť generovanie z aktuálneho main.
- PR spúšťa iba build/test, nie publikovanie ani Google TTS. Skutočný hlasový workflow používaj ručne iba na main. Kľúč Google TTS sa poskytuje výhradne kroku generovania; tento audit ho nečítal a API nevolal. Obmedziť kľúč v Google Cloud na Text-to-Speech API a rozpočet podľa potreby; nastavenie Google účtu sa nemenilo.
- Hlasový commit cez GITHUB_TOKEN sám nespúšťa ďalší push workflow; na aktualizáciu Pages použite manuálne Nasadenie hry. Toto je pôvodné správanie GitHubu, nie zmena hry.
- Rollback: vrátiť iba commit 3.2, ponechať nasadenú hru a 3.1 bezpečnostné hlavičky. Nevynucovať prepísanie main.

## Overenie
6 Python regresných testov (vrátane všetkých 200 ID a 2 000 ciest), dry-run 10 nahrávok bez API, 150 Vitest testov, nový build a kontrola release. Porovnanie celého dist s aktuálnym buildom: identické súbory vrátane offline manifestu a workera. Živé nahrávanie hlasov úmyselne nespúšťame, aby nevznikli náklady ani zmeny obsahu.

Zdroje: https://docs.github.com/en/actions/reference/security/secure-use a https://docs.github.com/en/actions/concepts/security/github_token
