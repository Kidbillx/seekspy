# UltraSeek – 3.3 Súkromie pri výslovnosti

Zistenie: pri neúspešnom prehratí nahrávky mohol Web Speech API vybrať implicitný hlas prehliadača, ktorý môže byť vzdialený. Textom bolo iba vopred definované slovíčko predmetu, nie profil dieťaťa. Nejde o potvrdený únik profilu ani nahrávanie mikrofónu.

## Oprava
- Vlastné MP3 pre 200 slov, 5 jazykov a 2 hlasové varianty zostávajú prioritou. Povolené sú len vlastné relatívne cesty `audio/{hlas}/jazyk/názov.mp3`; cudzie či neplatné cesty sa nenačítajú ani na GitHub Pages.
- Pri nedostupnom MP3 sa použije výhradne hlas rovnakého jazyka s `localService === true`, explicitne priradený do `utterance.voice`. Nikdy sa nepoužije implicitný, vzdialený alebo neznámy hlas. Bez lokálneho hlasu ostane slovo čitateľné bez zvuku. `localService` je informácia poskytovaná prehliadačom, nie nezávislé overenie operačného systému.
- Stíšenie hlasu zastaví práve hraný MP3 aj syntézu; oneskorená chyba predošlého slova neaktivuje syntézu po výbere ďalšieho slova ani po stíšení.
- Zásady súkromia v SK, EN, DE, ES, FR (docs, web, herné HTML) vysvetľujú staré správanie a aktualizáciu 3.3. Skript prepínania jazykov sa nemení, jeho CSP hash ostáva rovnaký. Nejde o právne posúdenie GDPR.

## Nasadenie
Nové nemenné vydanie podľa bodu 2.3. Pred aktivovaním webu zálohovať root privacy.html a hra/index.html, nahrať a overiť celé nové release, aktivovať nový root index až po potvrdení kompletnosti; koreňové privacy.html zmeniť súčasne. SW a .htaccess sú nezmenené. Staré offline verzie ostávajú hrateľné bez vymazania uloženého profilu; upozornenie na aktualizáciu sa zobrazí po pripojení. Staré verzie môžu do aktualizácie používať pôvodný fallback.

Zdroj Web Speech API: https://webaudio.github.io/web-speech-api/#dom-speechsynthesisvoice-localservice
