# Vývoj

Spustenie, testy, ladenie levelov, verzie, štruktúra repozitára. Krátka prezentácia hry je v [README](../README.md)
(po anglicky); podrobný popis hry v [hra.md](hra.md), nasadenie v [nasadenie.md](nasadenie.md). Presunuté z README
2026-12-18.

## Spustenie

```bash
npm install
npm run dev        # vývojový server (http://localhost:8080)
npm run build      # typecheck + produkčný build
npx playwright install chromium   # raz, pred prvými testami
npm test                          # unit (Vitest) + e2e (Playwright)
npm run test:unit                 # len unit testy
npm run test:e2e                  # len Playwright scenáre (celá sada)
npm run test:quick                # rýchla sada na bežnú prácu
npm run test:prod                 # produkčný build na emulovanom telefóne (z podpriečinka, ako na GitHub Pages)
```

### E2e testy: rýchla a celá sada

- **`npm run test:quick`** — na bežnú prácu: všetko okrem `route.spec` (hra celých levelov botom), `language.spec`
  (všetky obrazovky v oboch jazykoch), meraní FPS a testov označených `@slow` (opakované reštarty levelu, celá jazda na
  saniach, celý súboj so sovou). Pri jednom kroku stačí aj len dotknutý spec: `npx playwright test tests/e2e/jump.spec.ts`.
- **`npm run test:e2e`** — celá sada na konci kroku a míľnika. `tools/e2e.mjs` spustí najprv projekt `game` (3 workery,
  testy jedného súboru sa delia medzi workery), potom projekt `performance` (merania FPS) **sám**, aby mu nič nebralo
  výkon. Ďalšie argumenty idú Playwrightu: `npm run test:e2e -- -g "sova"` alebo `npm run test:e2e -- --workers 4`
  (rýchlejšie, ale len keď počítač nerobí nič iné; pri inej práci popri testoch fyzikálne testy so 4 workermi občas
  padnú).
- **Režim napájania Windows = „Najlepší výkon“** (Nastavenia → Systém → Napájanie a batéria → Režim napájania). V režime
  „Najlepšia energetická efektívnosť“ má hra v testoch aj sama len ~45 FPS: merania FPS padnú a fyzikálne testy občas
  tiež (skript na to upozorní). Notebook má byť na nabíjačke.
- **Vlastný port:** `E2E_PORT=8091` spustí vývojový server na inom porte (napr. vo worktree vedľa bežiaceho `npm run dev`;
  inak by testy použili server z iného priečinka).
- Reštarty levelu testy opakujú `RESTARTS`-krát (3, `tests/e2e/flow.ts`): každý reštart sa porovnáva s prvým štartom, takže
  únik (poslucháč, druhá hudba, neobnovený nepriateľ) sa ukáže hneď. Dlhý test (nad ~40 s) dostane `{ tag: '@slow' }`.
- `route.spec` (bot hrá levely po úsekoch) má jedno opakovanie: pri záťaži bot občas zmešká úhyb o snímku. Úsek, ktorý
  sa naozaj pokazil, padne dvakrát; ten, čo prejde na druhý pokus, Playwright vypíše ako „flaky“.

Časy na notebooku (Intel Core Ultra 7, 8 jadier, „Najlepší výkon“), 2026-12-22:

| | predtým (2 workery) | teraz: 3 workery | 4 workery (tichý počítač) |
|---|---|---|---|
| celá sada | 51,6 min | 28–31 min (game 26–28,5 + FPS 2,2) | 23,5 min (game 21,2 + FPS 2,2) |
| `test:quick` | — | ~15 min (odhad, 510 testov) | ~12 min (odhad) |
| `route.spec` sám | 20,6 min (všetko na jednom workeri) | — | 5,5 min |
| najdlhší test (reštart svitania) | 5,5 min (10×) | 1,2 min (3×) | 1,2 min (3×) |

### Ladenie levelov (len vo vývojovom serveri)

Miesto v leveli sa označuje **úsekom** a **stĺpcom**, napríklad „L1-C st. 152 r. 9“:

- **Úsek** = od checkpointu po checkpoint: A je od štartu po prvý checkpoint, B od prvého po druhý a tak ďalej.
  Na rieke sa delí podľa bójí, pri úteku pred medveďom podľa checkpointov.
- **st.** = stĺpec dlaždice zľava (od 0), **r.** = riadok zhora (od 0), rovnako ako v Tiled.

Pomôcky:

- `http://localhost:8080/?play=forest&at=C` — level začne pri checkpointe, ktorým začína úsek C (rovnako `?play=river&at=B`,
  `?play=bear&at=D`). Názvy levelov: forest, cave, bear, dusk, night, river, hill, sled, dawn.
- **G** v hre (alebo `&grid` v adrese) — prekrytie: kde je mačka („L1-C · st. 152 · r. 14“), pravítko stĺpcov, hranice
  úsekov a dlaždica pod myšou. Na rieke a v úteku ukazuje vzdialenosť `z`. Vpravo dole čas levelu („čas 3:41.2“, ako na
  obrazovke výsledkov: bez scén a pauzy, v cieli sa zastaví); po leveli (výsledky, koniec hry, záverečná obrazovka) ostane
  vľavo hore jeho konečný čas („L9 · čas 3:41.2“) — svitanie nemá obrazovku výsledkov.
- `node tools/level-maps.mjs` (pri bežiacom `npm run dev`) — prehľadové mapy všetkých levelov do `tools/out/maps/`
  (`L1-forest.png` …): každý úsek ako jeden pás so stĺpcami, riadkami a vyznačenými nepriateľmi, pierkami, plošinami a scénami.
  `node tools/level-maps.mjs hill` nakreslí len jeden level.

## Verzie a zoznam zmien

Zoznam zmien pre hráčov je jediný: `src/config/changelog.ts` (každá verzia s dátumom a riadkami po slovensky aj
po anglicky, najnovšia hore); hra ho ukazuje na obrazovke **O hre → Zmeny** a jeho najnovšia verzia je verzia hry (v päte
obrazovky). Verzie sú *major.minor.patch*: 1.0.0 = hra sa dá dohrať od začiatku do konca (M7), nový level alebo veľká
vec = vyššie *minor*, opravy a ladenie = *patch*. Pri novej verzii pribudne záznam navrch a rovnaké číslo sa zapíše do
`version` v `package.json` (unit test `tests/unit/about.test.ts` stráži, že sa zhodujú). Osobitný `CHANGELOG.md` nie je.

Texty obrazovky O hre sú v `src/config/texts.ts` (`title.ABOUT`): odsek začínajúci `## ` je podnadpis a dlhá strana sa
posúva sama, takže sa dajú pridávať ďalšie odseky. Fotka Luny je `public/assets/about/luna.jpg`
(cesta v `TITLE.ABOUT.PHOTO.URL`, `src/config/constants.ts`), štvorec 736 × 736 px. Nekreslí ju hra (v 480 × 270 by bola
pixelovitá), ale prehliadač ako obrázok nad plátnom (`src/systems/SharpImage.ts`). Stiahne sa až pri otvorení O hre.

## Štatistiky

Hra v ostrej verzii posiela anonymné štatistiky do PostHogu v EÚ (M17, ADR 0023). Zoznam udalostí a ich vlastností je
v `docs/gameplan.md` (M17, „Katalóg udalostí“), nastavenie projektu a Vercelu v [nasadenie.md](nasadenie.md). Vo vývoji
ani v testoch sa nič neposiela.

**Prehľad „Zatúlaná mačka“:** v PostHogu otvor **SQL editor**, vlož dotaz, spusti ho (*Run*), vyber zobrazenie (tabuľka
alebo stĺpcový graf) a ulož ho ako insight (*Save as insight*) do prehľadu (*Add to dashboard*). Na dashboarde sa tak
dá meniť obdobie a pridať filter.

- `{filters}` v dotaze dosadí obdobie a filtre dashboardu. Filtrom `v` = verzia (napr. `2.0.1`) vidno, či sa po úprave
  levelu v ňom umiera menej (graf 7).
- Vlastnosti majú krátke anglické mená: `sid` = relácia (jedno načítanie stránky), `t` = ms od začiatku relácie.
  Čas udalosti od servera je pre všetky udalosti jednej dávky rovnaký, preto sa poradie v relácii berie podľa `t`.
- Levely sú podľa id. Poradie v hre dáva `indexOf(…)` so zoznamom `LEVEL_ORDER` (pri novom leveli ho treba doplniť
  do všetkých dotazov).
- Hra rozdelená na viac dní sa ráta ako viac relácií (hra nemá ID). Preto sú pri grafe 1 obidva pohľady: relácie
  aj celkové počty.
- Obťažnosť **príbeh** (`diff` = `story`, od 2026-12-23) má nekonečné životy, hrajú ju najmä deti. Grafy „kde je hra
  ťažká“ (2a, 2b, 3, 6, 7) ju vynechávajú (`properties.diff != 'story'`), grafy 4 a 5 ju ukážu ako vlastný riadok.
  `diff` je obťažnosť v Nastaveniach v čase záznamu (hráč, ktorý ju prepne v pauze, má až do novej hry ešte životy
  pôvodnej). **V PostHogu treba dotazy týchto grafov prepísať** (insight → upraviť SQL), dashboard sa sám nezmení.

**1a. Kam sa hráči dostanú (počty).** Štarty a dokončenia levelov, aj koľko relácií level dokončilo.

```sql
SELECT properties.level AS level,
       countIf(event = 'level_start') AS starty,
       countIf(event = 'level_complete') AS dokoncenia,
       uniqIf(properties.sid, event = 'level_complete') AS relacie_s_dokoncenim
FROM events
WHERE event IN ('level_start', 'level_complete') AND {filters}
GROUP BY level
ORDER BY indexOf(['forest', 'cave', 'bear', 'dusk', 'night', 'river', 'hill', 'sled', 'dawn'], level)
```

**1b. Kam sa hráči dostanú (relácia).** Najďalší dokončený level v jednej relácii: 0 = nedokončil ani prvý level,
1–9 = číslo levelu, 10 = záverečná scéna. Hráč, ktorý pokračuje z uloženého postupu, sa ráta podľa najďalšieho levelu,
ktorý v tej relácii dokončil.

```sql
SELECT najdalej, count() AS relacie
FROM (
    SELECT properties.sid AS sid,
           if(countIf(event = 'ending') > 0, 10,
              max(if(event = 'level_complete',
                     indexOf(['forest', 'cave', 'bear', 'dusk', 'night', 'river', 'hill', 'sled', 'dawn'], properties.level),
                     0))) AS najdalej
    FROM events
    WHERE event IN ('game_start', 'level_complete', 'ending') AND {filters}
    GROUP BY sid
)
GROUP BY najdalej
ORDER BY najdalej
```

**2a. Kde odchádzajú.** Posledný odchod relácie (`game_leave`, alebo `level_quit` = „ukončiť“ v pauze) podľa levelu,
úseku a obrazovky. Prázdny level = mimo levelu (úvod, príbeh, záver).

```sql
SELECT level, usek, obrazovka, count() AS relacie
FROM (
    SELECT properties.sid AS sid,
           argMax(properties.level, toFloat(properties.t)) AS level,
           argMax(properties.section, toFloat(properties.t)) AS usek,
           argMax(if(event = 'level_quit', 'ukoncil v pauze', properties.scene), toFloat(properties.t)) AS obrazovka
    FROM events
    WHERE event IN ('game_leave', 'level_quit') AND properties.diff != 'story' AND {filters}
    GROUP BY sid
)
GROUP BY level, usek, obrazovka
ORDER BY relacie DESC
LIMIT 50
```

**2b. Úspešnosť levelu.** Dokončenia na štart levelu, so štartmi podľa toho, ako level začal (`new` nová hra,
`next` ďalší level, `replay` znova z výberu, `retry` po game over).

```sql
SELECT properties.level AS level,
       countIf(event = 'level_start') AS starty,
       countIf(event = 'level_start' AND properties.entry = 'next') AS dalsi,
       countIf(event = 'level_start' AND properties.entry = 'retry') AS po_game_over,
       countIf(event = 'level_start' AND properties.entry IN ('new', 'replay')) AS nova_alebo_znova,
       countIf(event = 'level_complete') AS dokoncenia,
       round(100 * countIf(event = 'level_complete') / nullIf(countIf(event = 'level_start'), 0)) AS uspesnost_pct
FROM events
WHERE event IN ('level_start', 'level_complete') AND properties.diff != 'story' AND {filters}
GROUP BY level
ORDER BY indexOf(['forest', 'cave', 'bear', 'dusk', 'night', 'river', 'hill', 'sled', 'dawn'], level)
```

**3. Smrti podľa úseku.** Smrti podľa levelu, úseku (A, B, …) a príčiny. Na game over stačí zameniť `'death'` za
`'game_over'` a riadok s `cause` vynechať.

```sql
SELECT properties.level AS level, properties.section AS usek, properties.cause AS pricina, count() AS smrti
FROM events
WHERE event = 'death' AND properties.diff != 'story' AND {filters}
GROUP BY level, usek, pricina
ORDER BY indexOf(['forest', 'cave', 'bear', 'dusk', 'night', 'river', 'hill', 'sled', 'dawn'], level), usek, smrti DESC
```

**4. Čas a smrti na level.** Z dokončených levelov, podľa obťažnosti.

```sql
SELECT properties.level AS level, properties.diff AS obtiaznost, count() AS dokoncenia,
       round(quantile(0.5)(toFloat(properties.timeMs)) / 60000, 1) AS median_min,
       round(avg(toFloat(properties.timeMs)) / 60000, 1) AS priemer_min,
       quantile(0.5)(toFloat(properties.deaths)) AS median_smrti,
       round(avg(toFloat(properties.deaths)), 1) AS priemer_smrti
FROM events
WHERE event = 'level_complete' AND {filters}
GROUP BY level, obtiaznost
ORDER BY indexOf(['forest', 'cave', 'bear', 'dusk', 'night', 'river', 'hill', 'sled', 'dawn'], level), obtiaznost
```

**5. Obťažnosť.** Koľko relácií hrá na ktorej obťažnosti a koľko pri nej dokončení a smrtí.

```sql
SELECT properties.diff AS obtiaznost,
       uniq(properties.sid) AS relacie,
       countIf(event = 'level_complete') AS dokoncenia,
       countIf(event = 'death') AS smrti
FROM events
WHERE event IN ('game_start', 'level_start', 'level_complete', 'death') AND {filters}
GROUP BY obtiaznost
ORDER BY relacie DESC
```

**6. Jazyk a zariadenie.** Napríklad či sa na mobile umiera viac (smrti na jedno dokončenie levelu).

```sql
SELECT properties.device AS zariadenie, properties.lang AS jazyk,
       uniq(properties.sid) AS relacie,
       countIf(event = 'level_complete') AS dokoncenia,
       countIf(event = 'death') AS smrti,
       round(countIf(event = 'death') / nullIf(countIf(event = 'level_complete'), 0), 1) AS smrti_na_dokoncenie
FROM events
WHERE event IN ('game_start', 'level_complete', 'death') AND properties.diff != 'story' AND {filters}
GROUP BY zariadenie, jazyk
ORDER BY relacie DESC
```

**7. Verzie.** Smrti na dokončenie levelu podľa verzie hry (po úprave levelu by mali klesnúť).

```sql
SELECT properties.v AS verzia, properties.level AS level,
       countIf(event = 'level_complete') AS dokoncenia,
       round(countIf(event = 'death') / nullIf(countIf(event = 'level_complete'), 0), 1) AS smrti_na_dokoncenie
FROM events
WHERE event IN ('level_complete', 'death') AND properties.diff != 'story' AND {filters}
GROUP BY verzia, level
ORDER BY indexOf(['forest', 'cave', 'bear', 'dusk', 'night', 'river', 'hill', 'sled', 'dawn'], level), verzia
```

**8. Zlaté rybičky.** Ktoré rybičky sa nachádzajú (`prvykrat` = v tej relácii ešte neboli nájdené na tomto prehliadači).
Rybička, ktorá v tabuľke chýba, ešte nikto nenašiel (zoznam všetkých je v mapách levelov, id `<mapa>:<n>`).

```sql
SELECT properties.level AS level, properties.id AS rybicka,
       countIf(toString(properties.firstTime) = 'true') AS prvykrat,
       count() AS spolu,
       uniq(properties.sid) AS relacie
FROM events
WHERE event = 'treasure' AND {filters}
GROUP BY level, rybicka
ORDER BY indexOf(['forest', 'cave', 'bear', 'dusk', 'night', 'river', 'hill', 'sled', 'dawn'], level), rybicka
```

**9. Relácie podľa dní.** Koľkokrát sa hra v ktorý deň spustila (`relacie`), v koľkých reláciách sa aj začal level
(`s_hranim`) a na čom sa hralo. Deň je podľa časového pásma projektu v PostHogu. Deň bez jedinej relácie
v tabuľke chýba.

```sql
SELECT toDate(timestamp) AS den,
       uniqIf(properties.sid, event = 'game_start') AS relacie,
       uniqIf(properties.sid, event = 'level_start') AS s_hranim,
       uniqIf(properties.sid, event = 'game_start' AND properties.device = 'desktop') AS pocitac,
       uniqIf(properties.sid, event = 'game_start' AND properties.device = 'mobile') AS mobil
FROM events
WHERE event IN ('game_start', 'level_start') AND {filters}
GROUP BY den
ORDER BY den
```

## Štruktúra repozitára

| Cesta | Obsah |
|---|---|
| `docs/gameplan.md` | Plán hry, aktuálny míľnik a otvorené otázky |
| `docs/backlog.md` | Nápady a úlohy na neskôr |
| `docs/decisions/` | Rozhodnutia (ADR) |
| `src/` | Hra: `config` (ladiace konštanty), `core` (eventy, stav), `scenes`, `entities`, `systems` (vstup, kamera, parallax, efekty, zvuk) |
| `src/levels/level1.json`, `level2.json`, `level3.json`, `night.json`, `hill.json`, `sled.json`, `level5.json` | Plošinové levely (Tiled JSON): les, jaskyňa, les za súmraku, noc v hustom lese (kreslí ju `tools/night-map.mjs`), kopec (kreslí ho `tools/hill-map.mjs`), zjazd na saniach (kreslí ho `tools/sled-map.mjs`), svitanie; `level4.json` = trasa plavby, `bear.json` = trasa úteku pred medveďom (kreslí ju `tools/bear-route.mjs`) |
| `public/assets/` | Grafika, písmo a zvuky; zdroje a licencie v `CREDITS.md` |
| `tools/` | Generátory vlastnej grafiky a ikon stránky (`sprites.mjs`), náhľadu odkazu a propagačných obrázkov (`promo.mjs`), číslic písma (`digits.mjs`), dlaždíc terénu (`tiles.mjs`), pozadia jaskyne, oblohy za súmraku a za svitania a hustého lesa v noci a kopca za prvého svetla a zasnežených kopcov pri zjazde (`parallax.mjs`), východu z jaskyne, okraja hustého lesa, jazera, móla a úpätia kopca (`exit.mjs`), tvorov noci, húb, pavučiny a dutého stromu (`night.mjs`), mapy noci (`night-map.mjs`), rekvizít kopca — smreky, kamene, suchý strom (`hill.mjs`), mapy kopca (`hill-map.mjs`), grafiky zjazdu — sane, kamene, konáre, snehové čiapky, zajac, srnka, tabuľa, lístie (`sled.mjs`), mapy zjazdu (`sled-map.mjs`), grafiky plavby (`river.mjs`), grafiky úteku pred medveďom (`chase.mjs`), trasy úteku (`bear-route.mjs`), rekvizít svitania — sova, balvan, chalúpka (`dawn.mjs`), zvukov (`sfx.mjs`) a hudby (`music.mjs`); spoločný syntetizátor `synth.mjs`, kódovanie zvuku do OGG + MP3 (`encode.mjs`; WAV sa robia len do `tools/out/`, mimo gitu) |
| `tests/` | Unit (Vitest) a e2e (Playwright) testy |
| `CLAUDE.md` | Pravidlá projektu pre Claude |
| `.claude/skills/phaser-platformer/` | Claude skill: pocit zo skoku, parallax, efekty, architektúra, testovanie |

## Vývoj s Claude

Projekt je pripravený na prácu s Claude (Claude Code / Cowork). Skill `phaser-platformer` definuje postup: najprv hrateľnosť, potom pocit zo skoku, vizuál a efekty — a po každej zmene overenie v prehliadači.

## Licencie a autori

Skill vychádza z open-source projektov [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) (Apache-2.0) a [game-creator](https://github.com/PlayableIntelligence/game-creator) (MIT) — pozri `.claude/skills/phaser-platformer/CREDITS.md`. Zdroje a licencie herných assetov sa evidujú v `public/assets/CREDITS.md`.
