# Návod: kľúč Google na nové hlasy slov

Hlasy slov v hre robí Google Cloud Text-to-Speech. Keď sa zmení slovo (napr. *cukrovinka → cukrová palička*), treba nahrať nové hlasy. Robí to GitHub sám, potrebuje len tvoj kľúč. **Kľúč nikdy nepíš do chatu ani do súborov.** Uložíš ho len do GitHubu ako tajomstvo.

## 1. Projekt a fakturácia v Google Cloud (raz)

1. Otvor <https://console.cloud.google.com> a prihlás sa.
2. Hore vľavo klikni na výber projektu → **New project**, názov napr. `UltraSeek` → **Create**.
3. Google pri tejto službe vyžaduje zapnutú fakturáciu (platobnú kartu). Hlasy sú v rámci mesačného bezplatného limitu, jedno slovo v 5 jazykoch má asi 80 znakov.
   Menu → **Billing** → prepoj projekt s fakturačným účtom.
4. Odporúčam poistku: **Billing → Budgets & alerts → Create budget**, suma napr. 1 €, upozornenie e-mailom.

## 2. Zapnúť službu

Menu → **APIs & Services → Library** → vyhľadaj **Cloud Text-to-Speech API** → **Enable**.

## 3. Vytvoriť kľúč a obmedziť ho

1. **APIs & Services → Credentials → Create credentials → API key**.
2. Pri novom kľúči klikni **Edit API key** (alebo **Restrict key**).
3. **API restrictions → Restrict key** → zaškrtni len **Cloud Text-to-Speech API** → **Save**.
4. Kľúč skopíruj (tlačidlo **Show key** / kopírovať).
5. Ak máš ešte starý kľúč z 8. 12., ktorý bol v chate, v tom istom zozname ho zmaž (ikona koša).

## 4. Uložiť kľúč do GitHubu ako tajomstvo

1. Otvor <https://github.com/Kidbillx/seekspy/settings/secrets/actions>.
2. **New repository secret**.
3. Name: `GOOGLE_TTS_API_KEY`, Secret: vlož kľúč → **Add secret**.

GitHub ho už nikomu neukáže, ani tebe. Dá sa len prepísať alebo zmazať.

## 5. Nahrať nové hlasy

1. Otvor <https://github.com/Kidbillx/seekspy/actions/workflows/hlasy.yml>.
2. Vpravo **Run workflow**, do poľa napíš id slova (teraz `vianoce-cukrovinka`) → zelené **Run workflow**.
3. Po 1–2 minútach sa objaví zelená fajka. GitHub uloží 10 nových nahrávok (dievča aj chlapec, 5 jazykov) do priečinka `audio/`.
4. Napíš Claudovi, nahrá ich na ultraseek.eu/hra.

Kým nové hlasy nie sú, hra pri tomto slove použije hlas zariadenia.
