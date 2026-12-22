# ADR 0023: Rozsah Milestone 17 — herná analytika (anonymné štatistiky)

- Stav: prijaté (2026-12-19). Súhlas a rozsah údajov rozhodol používateľ 2026-12-19 (pozri „Rozhodnutie
  používateľa o súhlase“), ostatné otázky tiež (`docs/gameplan.md`, Milestone 17, „Rozhodnuté otázky M17“).
  Zrealizované 2026-12-21 (kroky 1–7 a 9; mapa smrtí odložená do `docs/backlog.md`).

## Kontext
Hra má deväť levelov a je verejne na https://lost-cat-game.vercel.app/. Autor chce vidieť, ako ju hrajú iní: koľko
ľudí hru spustí, kam sa dostanú, kde najčastejšie umierajú a kde odchádzajú. Zadanie od používateľa (2026-12-19):
„Napíš plán, ako by sme mohli pridať meranie herných udalostí, napr. spustenie hry, zatvorenie hry, začiatok levelu X,
dokončenie levelu X a samozrejme ďalšie.“

V backlogu je od 2026-12-11 odložený návrh („Herná analytika“). Tento ADR z neho vychádza. Platia pri tom tieto
obmedzenia:
- Hrať môžu aj deti. Hra nemá účty ani prihlásenie. V `localStorage` ukladá len postup, nastavenia a zatvorenie
  kartičky inštalácie.
- Repozitár je verejný. Hra beží na Verceli (Hobby, zadarmo), má PWA (Android, iPhone z plochy) a jazyky sk / en.
- Na zbernici `src/core/events.ts` už je väčšina potrebných udalostí: `player:die`, `level:complete`, `game:over`,
  `checkpoint:reach`, `buoy:pass`, `chase:checkpoint`, `cutscene:skip`, `language:change`, `boss:*`,
  `treasure:collect`, `home:door-shut`. Zvuk (`SoundEffects`) a efekty (`Effects`) ich len počúvajú, takže analytika
  môže fungovať rovnako.
- `log.js` zo šablóny (telemetria pre autorov Phasera) bol odstránený zámerne. Toto je iné, vlastné rozhodnutie
  a hráč o ňom vie.

## Zvážené možnosti — služba
Ceny a funkcie overené na webe 2026-12-19 (stránky služieb a ich dokumentácia):

| Služba | Zadarmo | Vlastnosti udalostí | Lievik | Návratnosť bez ID | Poznámka |
|---|---|---|---|---|---|
| **PostHog Cloud EU** | 1 mil. udalostí / mesiac, 1 projekt, uchovanie 1 rok | áno, bez obmedzenia, neúčtujú sa zvlášť | áno (aj rozpad podľa vlastnosti), SQL (HogQL), export cez API | nie (len v rámci relácie) | dáta v EÚ (Frankfurt); dá sa posielať bez ich knižnice cez HTTP; anonymné udalosti bez profilu osoby (`$process_person_profile: false`) |
| **Umami Cloud (Hobby)** | 100 tis. „udalostí“ / mesiac, 1 web, 6 mesiacov | áno, ale **každá uložená vlastnosť sa počíta ako ďalšia udalosť** | áno (kroky = udalosti, filtre podľa vlastností) | nie | bez cookies, malý skript; jednoduchší prehľad ako PostHog; servery v USA aj EÚ; po prekročení limitu zber stojí do ďalšieho mesiaca |
| Umami vlastný (Vercel + bezplatná Postgres) | bez limitu služby | áno | áno | nie | treba udržiavať server a databázu, ďalšia vec na starosti |
| Vercel Web Analytics | 50 tis. udalostí (Hobby) | **vlastné udalosti len na Pro / Enterprise** | nie | nie | vlastné udalosti na Hobby nedostupné, odpadá |
| Plausible | bez bezplatnej úrovne (Starter ~9 $/mes.) | vlastné vlastnosti a lievik **až v Business** | Business | nie | platené, odpadá |
| GameAnalytics | zadarmo | áno | áno | áno | ukladá náhodné ID hráča (osobný údaj), vyžaduje súhlas pred prvým odoslaním, veľká knižnica, odpadá |
| Vlastný koncový bod (Vercel funkcia + úložisko) | podľa limitov Vercelu | áno | len vlastné dotazy | nie | plná kontrola a surové dáta, ale prehľady treba písať sami; až keby iné nestačilo |

Odhad objemu: celé prejdenie hry (9 levelov, s úmrtiami a kontrolnými bodmi) vytvorí asi 100 udalostí. V PostHogu je
to ~10 000 celých hier mesačne zadarmo. V Umami s ~5 vlastnosťami na udalosť ~600 jednotiek na hru, teda ~170 celých
hier mesačne (bežná relácia je kratšia, no úmrtia rýchlo pribúdajú).

**Odporúčanie: PostHog Cloud EU bez ich knižnice.** Malý vlastný adaptér posiela dávky cez HTTP. ID relácie je náhodné,
drží sa len v pamäti a nič sa neukladá do prehliadača. PostHog teda „bez cookies“ nemusíme zapínať, je to tak už
z návrhu. Dôvody: vlastnosti sa neúčtujú zvlášť, lievik s rozpadom, SQL na mapu smrtí, dáta v EÚ, veľká rezerva
v limite. Záloha: Umami Cloud, ak by bol PostHog na tento účel priveľký. Adaptér je vymeniteľný bez zásahu do hry.
Používateľ 2026-12-19 vybral PostHog Cloud EU.

## Zvážené možnosti — súkromie a súhlas
Toto nie je právna rada, len zhrnutie verejných zdrojov:
- **§ 109 ods. 8 zákona č. 452/2021 Z. z. o elektronických komunikáciách** (transpozícia čl. 5 ods. 3 smernice
  2002/58/ES, ePrivacy): ukladať informácie do zariadenia používateľa alebo k nim získavať prístup sa smie len so
  súhlasom. Výnimkou je to, čo je nevyhnutné na službu, ktorú si používateľ sám vyžiadal. Stanovisko Úradu pre reguláciu
  elektronických komunikácií a poštových služieb (vydané s ÚOOÚ SR, 12. 11. 2025) výslovne hovorí, že pravidlá platia
  nielen pre cookies, ale pre akékoľvek nástroje, ktoré ukladajú do zariadenia alebo z neho čítajú (uvádza fingerprinting
  a web beacon). Analytické a štatistické účely nie sú „nevyhnutné“ a súhlas s nimi musí byť samostatný, nie
  predvolene zaškrtnutý. Dohľad vykonáva tento úrad.
- **EDPB Guidelines 2/2023** (technický rozsah čl. 5 ods. 3, verzia 2.0 z 7. 10. 2024): aj pixel alebo skript, ktorý
  prikáže prehliadaču poslať informácie zo zariadenia, je „získanie prístupu“. Analytika „bez cookies“ teda pravdepodobne
  tiež spadá pod súhlas. Tvrdenie „bez cookies = bez lišty“ z reklamy služieb sa opiera o výklad, ktorý EDPB ani slovenský
  úrad nezdieľajú.
- **GDPR:** bez trvalého ID, bez uloženej IP a bez voľného textu sú štatistiky v službe skôr anonymné. IP adresu však
  služba pri prenose vidí, preto služba v EÚ, vypnutá GeoIP a posielanie cez vlastnú adresu na Verceli. Deti:
  žiadny profil, žiadne ID, žiadna reklama.
- **Výhľad:** návrh Digital Omnibus (Komisia 11/2025, pozícia Rady 10/2026) chce oslobodiť od súhlasu súhrnné meranie
  návštevnosti pre vlastnú potrebu prevádzkovateľa. K 2026-12-19 to nie je prijaté. Ak to prijmú, dá sa prejsť na
  „zapnuté, kým to hráč nevypne“.

Možnosti:
1. **Raz sa opýtať v štýle hry (pôvodne odporúčané, nevybraté).** Pred prvou hrou (po prvom „Hrať“) jedna kartička ako „Nainštaluj si hru“:
   krátke vysvetlenie a dve rovnocenné tlačidlá Áno / Nie. Kým hráč neodpovie, nič sa neposiela; zavretie = nie. Odpoveď
   sa uloží s nastaveniami, v Nastaveniach sa dá kedykoľvek zmeniť a druhýkrát sa už nepýta. V súlade so zákonom
   aj so stanoviskom, ale časť hráčov odmietne, takže dát bude menej.
2. Zapnuté predvolene, vypínač v Nastaveniach a poznámka v O hre (bez otázky). Viac dát, bežná prax služieb „bez cookies“,
   ale podľa slovenského stanoviska a EDPB je to riziko, a to pri hre, ktorú hrajú aj deti.
3. Vypnuté predvolene, bez otázky, len vypínač v Nastaveniach. Čisté, ale takmer nikto si to nezapne a dáta nebudú.

### Rozhodnutie používateľa o súhlase (2026-12-19)
**Možnosť 2: štatistiky sú zapnuté predvolene a v Nastaveniach sa dajú vypnúť.** Žiadna lišta ani otázka, nič, čo by
pokazilo zážitok z hry. Používateľ vie, že podľa prísneho výkladu (slovenské stanovisko, EDPB, rozsudok Súdneho dvora
EÚ Planet49 C-673/17 o predvolene zaškrtnutom súhlase) to nie je platný súhlas, a riziko vedome prijíma. Je to bežná
prax webov s meraním bez cookies a pri malej nekomerčnej hre bez reklamy je reálne riziko malé. Na zmenšenie rizika
sa posiela len to najnutnejšie:
- **Žiadne ID hráča** ani nič, čo by spájalo relácie: žiadne cookies a nič uložené v prehliadači kvôli štatistikám.
  Jediné ID je náhodné ID relácie, ktoré žije len v pamäti a pri ďalšom načítaní stránky je nové (bez neho sa nedá
  zostaviť lievik v rámci jedného hrania).
- **Žiadne údaje o hráčovi ani o zariadení** okrem `device`: desktop | mobile. Žiadny operačný systém, prehliadač,
  jazyk prehliadača, rozlíšenie, FPS, krajina z IP (GeoIP vypnutá), čas na hodinách hráča ani to, či je hra
  nainštalovaná. Žiadne čítanie uloženého postupu kvôli štatistikám (návratnosť sa nemeria).
- **Len údaje o hre:** levely, úseky, smrti, časy v hre, pierka, voľby v menu a nastavenia hry (jazyk hry,
  obťažnosť, hlasitosť).
- **Transparentne:** odsek v O hre (čo sa posiela, kam, ako to vypnúť), vypínač v Nastaveniach na úvode aj v pauze.
  Po vypnutí sa okamžite prestane zbierať a rad sa zahodí.
- Ak prejde Digital Omnibus s výnimkou pre anonymné meranie, toto riešenie sa stane v súlade s pravidlami bez zmeny.

## Rozhodnutie
- **Nový míľnik M17 „Štatistiky“.** Katalóg udalostí, kroky a rozhodnuté otázky sú v `docs/gameplan.md`
  (Milestone 17).
- **Len nutné udalosti** (spustenie, odchod, level začal / dokončený / ukončený z pauzy, smrť, game over a voľba po
  ňom, kontrolné body, záver hry) a k nim nájdenie zlatej rybičky. Doplnkové udalosti z katalógu sa nemerajú.
- **Služba PostHog Cloud EU** bez ich knižnice. Smrť so stĺpcom aj riadkom (mapa smrtí). Vo vývoji sa nič neposiela.
- **Signál „nesledovať“** z prehliadača (Global Privacy Control / Do Not Track) sa rešpektuje: takým hráčom sú
  štatistiky predvolene vypnuté. V O hre je ako prevádzkovateľ len „autor hry“ s odkazom na stránku Kontakt.
- **Architektúra:** `src/core/analytics.ts` (čistá, unit testy) premieňa udalosti zbernice na záznamy štatistík, pridá
  spoločné vlastnosti, drží rad a dávky, obmedzuje veľkosť. `src/systems/Analytics.ts` len počúva zbernicu (ako
  `SoundEffects` / `Effects`) a odovzdá dávky adaptéru. Herný kód nikdy nevolá analytiku, nanajvýš pošle na zbernicu
  novú udalosť (`level:start`, `story:skip`, `settings:change` …) alebo pridá pole do existujúcej (`section`, `col`,
  `row` v `player:die`).
- **Adaptéry:** `posthog` (produkcia), `memory` (vývoj a testy: záznamy idú do test API `window.__game.analytics`),
  `none`. Posiela sa len vtedy, keď platí všetko: `import.meta.env.PROD`, kľúč `VITE_ANALYTICS_KEY` je nastavený
  (len v prostredí Production na Verceli, nie v náhľadoch ani lokálnom `npm run build`) a hráč štatistiky nevypol.
  Vývojový
  server, Playwright aj `npm run test:prod` neposielajú nič von (prod testy zachytia `/ingest` cez `page.route`).
- **Odosielanie:** dávky každých ~30 s alebo pri 20 záznamoch, pri `visibilitychange` → hidden a `pagehide` cez
  `navigator.sendBeacon`. Cez vlastnú adresu `/ingest/*` (prepis vo `vercel.json` na `eu.i.posthog.com`), takže to
  ide z tej istej domény (bez CORS) a blokovače reklám ho blokujú menej. Bez siete ostane rad v pamäti (najviac
  ~200 záznamov, najstaršie vypadnú) a pošle sa pri `online`. Na disk sa nič neukladá.
- **Súhlas a údaje:** zapnuté predvolene, vypínač `stats` v Nastaveniach, bez otázky a bez lišty; len údaje o hre
  a `device` desktop | mobile (pozri „Rozhodnutie používateľa o súhlase“). Návratnosť hráčov sa nemeria.
- **Texty** (riadok v Nastaveniach, odsek v O hre) sú v `texts.ts` po slovensky aj po anglicky. Od 2026-12-22 odsek na
  želanie autora už neuvádza, kam dáta idú (veta „Idú do služby PostHog v EÚ.“).

## Dôsledky
- Na zbernicu pribudne niekoľko udalostí bez vplyvu na hrateľnosť a `player:die` dostane polia navyše. Existujúci
  odberatelia sa nemenia.
- Nový riadok v `SETTINGS_ROWS` / `PAUSE_SETTINGS_ROWS` posunie poradie. Testy menu (`menu.test`, `title.spec`,
  `pausemenu.spec`, `language.spec`, `tap.spec`) treba upraviť.
- Hra posiela štatistiky bez výslovného súhlasu (opt-out). Je to vedomé rozhodnutie s malým právnym rizikom (pozri
  vyššie). Ak by úrad alebo hráč namietal, prepne sa predvolená hodnota `stats` na vypnuté, čo je jeden riadok.
- Pribudne `vercel.json` (prepis `/ingest`) a premenná prostredia na Verceli. Postup bude v `docs/nasadenie.md`.
- Čísla budú malé a časť hráčov chýba (odmietnutie, blokovače). Čítať ich ako náznaky, nie štatistiku.
- Pozície smrtí patria k verzii mapy. Mapa smrtí filtruje podľa verzie hry (`v`), od ktorej sa level naposledy menil.
- `log.js` zo šablóny sa nevracia.

## Mimo rozsahu
Trvalé ID hráča a kohorty návratnosti, údaje o zariadení okrem desktop / mobile, otázka alebo lišta so súhlasom,
nahrávanie relácií, A/B testy, hlásenie chýb (dá sa
neskôr cez ten istý adaptér), reklama, rebríčky, meranie na vývojovom serveri.

## Zdroje (2026-12-19)
- PostHog, cenník: https://posthog.com/pricing (1 mil. udalostí zadarmo, EU Cloud)
- Umami, cenník a FAQ: https://umami.is/pricing (Hobby 100 tis., vlastnosti sa počítajú ako udalosti), lievik:
  https://docs.umami.is/docs/funnel
- Vercel Web Analytics: https://vercel.com/docs/analytics/limits-and-pricing,
  https://vercel.com/docs/analytics/custom-events (vlastné udalosti len Pro / Enterprise)
- Plausible, plány: https://plausible.io/docs/subscription-plans
- GameAnalytics, pravidlá pre vývojárov: https://gameanalytics.com/developer-policy/
- Stanovisko k získavaniu súhlasu podľa § 109 ods. 8 zákona č. 452/2021 Z. z. (12. 11. 2025):
  https://www.teleoff.gov.sk/files/urad/odbory-oddelenia/odbor-statneho-dohladu-elektronickych-komunikacii/problematika-cookies/stanovisko-uradu-k-ziskavaniu-suhlasu/cookies-stanovisko_12-11-2025.pdf
- EDPB Guidelines 2/2023 v2.0:
  https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf
- Digital Omnibus a cookies (stav 10/2026): https://www.taylorwessing.com/en/global-data-hub/2026/the-digital-omnibus-proposal/gdh---the-digital-omnibus---cookies,
  https://clearanalytics.eu/blog/digital-omnibus-cookies
