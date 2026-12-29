# QA 29.12.2026 – druhé kolo, výrezy
Bod 8: opravené štyri výrezy slovíčok z aktuálnych herných scén.
- Ulica: súvislý stĺpik značky, bez kúsku bicykla.
- Mesto a doprava / Škola: plná fasáda a viditeľné schody, odstránené izolované útržky pozadia.
- Škola / Stolička: plné drevené sedadlo, zachovaná skutočná medzera medzi nohami.
- Šport / Medaila: nepriehľadné stuhy a medaila, čistá medzera medzi stuhami.

Rozmery, poloha výrezu, zásahové oblasti, pôvodné scény a záplaty zostali nezmenené. Aktualizované sú iba výrezy a ich odvodený `alphaBox`.

Opätovné generovanie (po predchádzajúcich opravách grafiky), kontrola:
```sh
python tools/scene-cut/repair-qa-round2.py
python -m unittest discover -s tests -p test_qa_round2_art.py
npm run content
```
