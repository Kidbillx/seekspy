# UltraSeek – druhé kolo auditu, herná logika

## 10. Veľká výzva: presný počet predmetov

Pôvodný plán zahadzoval veľké predmety, keď bola obsadená kapacita bočných bublín, a v zásobe neostali malé predmety ako náhrada. Pri troch hotových témach je na 10. level v zásobe presne 60 predmetov, takže taká náhrada neexistuje. Reprodukcia pôvodného kódu na skutočných scénach:

- Vianoce + Halloween + Škola: 7 veľkých výrezov → pôvodne 59/60.
- Vianoce + Dovolenka pri mori + Mesto a doprava: 11 veľkých výrezov → 55/60.
- Škola + Domov + Mesto a doprava: 17 veľkých výrezov → 49/60.

Oprava zachová 6 veľkých bočných bublín (najviac 3 na bočnej strane). Najprv doplní malé výrezy z nepoužitého obsahu, no ak ich nie je dosť, prebytočné veľké výrezy sa vykreslia zmenšené v existujúcej mriežke. Kreslenie, zásahové zóny a `big` označenie v bežných scénach ostávajú bez zmeny. Rozloženie mriežky, veľkosti bočných bublín a náhodné mierne natočenie sa nemenia. Každý predmet má svoje pôvodné ID, výrez, zvuk, názov a preklady.

Regresia overuje 120 možných kombinácií troch skutočných tém × 10 levelov = 1 200 rozložení, jedinečné ID, správne počty na každej strane, strop veľkých bublín. Najnáročnejšia kombinácia sa celá dohrá cez LevelRun s 0 chybami a 60/60; opakovaný zásah sa nepočíta znovu. Samostatný browser test `tools/test-challenge-browser.cjs` na lokálnom zostavení v Chromium (390 × 664, simulovaný dotyk) úspešne dohral všetkých 60/60 predmetov, získal 3 hviezdy a Rexa; všetkých 60 výrezov sa dekódovalo, strany mali 20/20/20, veľké bubliny 3/0/3. Nejde o fyzické zariadenie ani živý web.

## 7. Denný bonus pri posune hodín dopredu – obmedzenie offline hry

Bez nezávislého času nevieme odlíšiť legitímne otvorenie hry o týždeň neskôr od ručne posunutých hodín. Existujúca ochrana už zabraňuje opätovnému získaniu lupy pri návrate k dosiahnutému dňu; pri preskočení o viac dní udeľuje iba jednu lupu, nie všetky vynechané bonusy. Umelý strop posunu dátumu či nútené čakanie 24 hodín podľa lokálnych hodín by nespoľahlivo blokovali legitímny bonus a neboli by odolné proti manipulácii.

Nezavádzame zásah do profilu ani offline režimu. Ak bude mať hra v budúcnosti účty a serverový postup, vhodné riešenie je serverom overený kalendárny deň a idempotentné udelenie jednej lupy na účet/deň. Pri zachovaní plne offline režimu nie je možné absolútne zabrániť manipulácii s lokálnym časom alebo uloženými údajmi.

## 11. Hodnotenie hviezdami – herné pravidlo na schválenie

Nejde o implementačnú chybu. Súčasné pravidlo vyžaduje na 2 alebo 3 hviezdy aspoň 20 s zostávajúceho času a na 3 najviac 2 chyby. Zmenou by sa ovplyvnila obtiažnosť, mince aj odomykanie maznáčikov, preto hodnotenie nemeníme bez potvrdenia.

Voliteľný návrh pre bežné témy: výhra = 1 hviezda, 2 hviezdy ak zostáva ≥20 s **alebo** má hráč najviac 2 chyby, 3 hviezdy ak splní obe podmienky. Tak by presná, ale pomalšia hra dostala 2 hviezdy bez zľahčenia zisku maznáčikov na 3 hviezdy. Veľká výzva by si zachovala vlastné hodnotenie podľa počtu chýb. Mince za novú hviezdu a predchádzajúce najlepšie výsledky ostanú zachované.
