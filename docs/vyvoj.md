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
npm run test:e2e                  # len Playwright scenáre
npm run test:prod                 # produkčný build na emulovanom telefóne (z podpriečinka, ako na GitHub Pages)
```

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
posúva sama, takže sa dajú pridávať ďalšie odseky. Text o autorovi je zatiaľ ukážka (`PLACEHOLDER`). Fotka Luny: súbor
do `public/` (napr. `public/assets/about/luna.png`) a jeho cestu do `TITLE.ABOUT.PHOTO.URL` v `src/config/constants.ts`;
kým je `null`, rámik ukazuje hlávku mačky a meno.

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
