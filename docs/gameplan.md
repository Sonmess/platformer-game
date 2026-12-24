# Game plan (návrh)

> Stav: **SCHVÁLENÉ** (2026-11-03) — otvorené otázky sú rozhodnuté, pozri [Rozhodnutia](#rozhodnutia) a `docs/decisions/`.

## Pitch

Krátka 2D plošinovka v prehliadači so sviežim ovládaním a hlbokým parallax pozadím.
Hráč prebieha cez level, preskakuje prekážky, zbiera predmety a dobehne do cieľa.

## Cieľ prvého prototypu (Milestone 1)

Jeden hrateľný level, ktorý už vyzerá a hrá sa „hotovo“. Ovládanie: klávesnica (šípky/WASD + medzerník).
Po každom kroku: `npm test`, kontrola konzoly, screenshot a tvoj playtest. Položky „overené playtestom“
sa automaticky testovať nedajú a odškrtávajú sa až po tvojom vyskúšaní.

### Fáza A — hrateľnosť (greybox)

- [x] **1. Hráč a pohyb** — beh, jednoduchý skok, vstupná vrstva `Input.ts`, test API `press()`/`teleport()`.
  Test: po spawne stojí na zemi, `press(right)` ho posunie doprava, skok ho dostane nad zem a späť.
- [x] **2. Level z tilemapy** — greybox Tiled JSON, 4–5 obrazoviek, plošiny, jama.
  Test: stena zastaví hráča, plošinou neprepadne.
- [x] **3. Kamera** — sledovanie s deadzone, look-ahead, hranice levelu.
  Test: kamera sa posunie a nepresiahne okraj levelu.
- [x] **4. Smrť a respawn** — jama, bodáky, checkpointy, event bus, `state.ts`.
  Test: smrť → respawn na checkpointe, počet smrtí +1.
- [x] **5. Zbierateľné predmety + HUD** — mince, počítadlo (paralelná scéna Hud).
  Test: zber mince → počet +1, minca zmizne.
- [x] **6. Cieľ + „Level complete“** — výsledky a reštart.
  Test: cieľ → LevelComplete; reštart 5× dá rovnaký počiatočný stav.

### Fáza B — pocit zo skoku

- [x] **7. Ladenie skoku** — fyzika odvodená z výšky skoku a času do vrcholu, coyote time, jump buffer,
  variabilná výška, ťažší pád, zrýchlenie/brzdenie.
  Test: výška plného skoku ±15 %, ťuk nižší ako podržanie, coyote a buffer fungujú. Pocit: overené playtestom.

### Fáza C — vizuál

- [x] **8. Výber CC0 asset packu** — 2–3 návrhy, licencie overené, zápis do `public/assets/CREDITS.md`.
- [x] **9. Grafika levelu a postavy** — tileset, animácie (státie, beh, skok, pád), mince, bodáky, cieľ.
  Test: stav animácie v `getState()` zodpovedá pohybu.
- [x] **10. Parallax pozadie** — 4–5 vrstiev.
  Test: vrstvy sa posúvajú rôznou rýchlosťou.

### Fáza D — efekty, zvuk, záver

- [x] **11. Juice** — prach pri skoku/dopade, squash & stretch, jemný shake pri smrti, efekt zberu.
  Test: efekty nemenia fyziku. Pocit: overené playtestom.
- [x] **12. Zvukové efekty** — skok, dopad, zber, ohnisko, smrť, cieľ (vlastné 8-bit, ADR 0006).
  Test: eventy spúšťajú zvuky. Hlasitosť a kvalita: overené playtestom.
- [x] **13. Finálna kontrola M1** — všetky testy, FPS ~60, playtest celého levelu, aktualizácia dokumentov.

## Milestone 2 — „Hra s obsahom“

> Stav: **HOTOVÉ** (2026-11-19), schválené 2026-11-05. Rozsah: [ADR 0007](decisions/0007-rozsah-m2.md).

Z prototypu krátka hra, ktorú sa oplatí dohrať: úvodná obrazovka, pauza, hudba, nepriatelia, ktorých mačka
**vystraší mňauknutím** (bez stomp mechaniky), a pohyblivé a prepadávacie plošiny. Stále jeden level
(ďalšie levely až v M3). Každý krok prináša aj vlastnú grafiku (`tools/sprites.mjs`), zvuky (`tools/sfx.mjs`)
a efekty k novej veci, nie až na konci. Postup ako v M1: po každom kroku testy, screenshot a tvoj playtest.

### Fáza A — rámec hry

- [x] **1. Úvodná obrazovka „Lost Cat“** — názov, pohybujúce sa parallax pozadie, ovládanie,
  „Enter = hrať“. Hra štartuje z nej; z výsledkov Enter/R = hrať znova, Esc = na úvodnú obrazovku.
  Test: boot → Title, Enter → Game, výsledky → Esc → Title; listenery sa nezdvojujú.
- [x] **2. Pauza** — Esc alebo P: zastaví fyziku, čas levelu, animácie a efekty; prekrytie „Pauza“
  (pokračovať / na úvodnú obrazovku).
  Test: počas pauzy sa hráč ani čas nemenia; po pokračovaní hra pokračuje rovnako.
- [x] **3. Hudba** — vlastná pokojná 8-bit slučka (~30 s, bez počuteľného švu) generovaná skriptom
  `tools/music.mjs`; hrá na úvodnej obrazovke aj v leveli, počas pauzy stíšená. M = stlmiť/zapnúť hudbu.
  Test: hrá v slučke, M prepína, po reštarte levelu sa nezdvojí. Kvalita a hlasitosť: overené playtestom.

### Fáza B — mňaukanie a nepriatelia

- [x] **4. Mňaukanie** — kláves X: mačka mňaukne (snímka s otvorenou papuľou, vlna, zvuk), event
  `player:meow`. Dosah ~4 dlaždice pred mačkou, cooldown ~2 s (viditeľný na mačke alebo v HUD).
  Test: cooldown blokuje opakovanie, event nesie pozíciu a smer.
- [x] **5. Ježko** — chodí tam a späť, na okraji plošiny alebo pri stene sa otočí. Dotyk = smrť mačky.
  Po mňauknutí v dosahu sa ~3 s zvinie do gule, trasie sa a je neškodný (dá sa cezeň prejsť),
  potom pokračuje.
  Test: patrola neprepadne z plošiny, dotyk zabije, vystrašený nezabije, po ~3 s opäť nebezpečný.
- [x] **6. Vrána** — lieta hore-dole (alebo tam a späť) v zadanom rozsahu. Dotyk = smrť. Po mňauknutí
  ~3 s zamrzne vo vzduchu, trasie sa a je neškodná.
  Test: drží sa svojej dráhy, vystrašenie funguje rovnako ako pri ježkovi.

### Fáza C — plošiny a level

- [x] **7. Pohyblivé plošiny** — vodorovné a zvislé; mačka sa na nich vezie a dá sa z nich skákať.
  Test: hráč stojiaci na plošine sa pohybuje s ňou a neprepadne; skok z pohybujúcej sa plošiny funguje.
- [x] **8. Prepadávacie plošiny** — po dotyku sa ~0,5 s trasú, potom padnú a po chvíli sa vrátia;
  po smrti sú späť na mieste.
  Test: časovanie pádu a návratu, reset po respawne.
- [x] **9. Úprava levelu** — zakomponovať nepriateľov a plošiny do `level1` (prípadne ho predĺžiť), aby
  každá nová vec mala svoje miesto a level mal stúpajúcu obtiažnosť.
  Test: traversal testy pre všetky nové úseky (aj s nepriateľmi a mňaukaním). Férovosť: overené playtestom.

### Fáza D — záver

- [x] **10. Finálna kontrola M2** — všetky testy, FPS ~60, reštart 10× bez rozdielov, playtest celej hry
  od úvodnej obrazovky po výsledky, aktualizácia dokumentov.

### Predvolené rozhodnutia M2 (zmeníme, ak pri playteste nebudú sedieť)

- Nepriatelia po smrti mačky **neresetujú** pozíciu (pokračujú v patrole); pri reštarte levelu áno.
- Stav vystrašenia je na nepriateľovi, nie globálny; jedno mňauknutie vystraší všetkých v dosahu.
- Hlasitosť hudby a stlmenie sa pamätajú len počas hry (ukladanie nastavení → backlog).

## Milestone 3 — „Lepšia mačka“

> Stav: **HOTOVÉ** (2026-11-19), schválené 2026-11-19. Rozsah: [ADR 0008](decisions/0008-rozsah-m3.md).

Pred ďalšími levelmi vylepšiť samotnú hru: smrť s animáciou a férovým respawnom, 3 životy a klbko vlny
ako power-up, pierka namiesto čerešní, útok pazúrikmi, nový nepriateľ hadík a šplhanie po lianach a kmeňoch.
Stále jeden level (ďalšie levely až v M4). Každý krok prináša aj vlastnú grafiku, zvuky a efekty k novej veci.
Postup ako v M1 a M2: po každom kroku testy, screenshot a tvoj playtest.

### Fáza A — smrť, životy, zásahy

- [x] **1. Animácia smrti a férový respawn** — mačka sa po smrti nezjaví hneď: krátka animácia (vyskočí, pretočí sa
  a spadne / zbledne, ~0,8 s), počas nej je ovládanie vypnuté a kamera stojí. Na checkpointe sa objaví s krátkym
  efektom a **nepohne sa, kým hráč nepustí a znova nestlačí smer** (držaná šípka sa ignoruje), ~1 s bliká
  a je nezraniteľná.
  Test: počas animácie sa mačka nehýbe ani pri držanej šípke; po respawne sa nepohne, kým sa šípka nepustí.
- [x] **2. 3 životy a koniec hry** — v HUD jedna mačacia hlávka za každý život (pôvodne 9, zmenené po playteste). Každá smrť = život dole; pri 0
  obrazovka „Koniec hry“ (Enter = level odznova, Esc = úvodná obrazovka). Výsledky ukážu aj zostávajúce životy.
  Test: smrť uberie život, pri 0 koniec hry, nová hra začína s 3 životmi.
- [x] **3. Pierka namiesto čerešní** — vlastná grafika: bežné pierko (1 bod), strieborné (5 bodov), zlaté
  (10 bodov); jemne sa vznášajú a lesknú. HUD ukazuje body, výsledky body z celkového počtu. Každých 50 bodov
  = stratený život späť (najviac 3; v leveli je 61 bodov, preto 50, nie pôvodných 100). Čerešne zo Sunny Land vypadnú z hry aj z `CREDITS.md`.
  Test: hodnoty pierok, súčet bodov, život späť za 50 bodov.
- [x] **4. Klbko vlny (power-up)** — mačka zoberie klbko a „nafúkne sa“ (väčšia, nadýchaná srsť). Zásah
  (bodáky, nepriateľ, jed) ju vtedy len zmenší a na ~1,5 s je nezraniteľná; zásah malej mačky = smrť. Pád do jamy
  je vždy smrť. Klbká sú v leveli na vybraných miestach. (Hitbox ostáva rovnaký, zväčší sa len vzhľad ×1,25.)
  Test: klbko → veľká; zásah → malá a nezraniteľná; druhý zásah → život dole.

### Fáza B — útok a nový nepriateľ

- [x] **5. Útok pazúrikmi** — kláves C: rýchle švihnutie labkou (~1 dlaždica pred mačkou, krátky cooldown).
  **Vrana**: zasiahnuteľná hneď. **Ježko**: iba keď je vystrašený mňauknutím; zaútočiť na nevystrašeného =
  mačka sa popichá (zásah). Zasiahnutý nepriateľ komicky **uteká / odletí z levelu** a do reštartu levelu sa
  nevráti.
  Test: dosah a cooldown, vrana odletí, vystrašený ježko utečie, nevystrašený ježko mačku zraní.
  Stav: dosah = od stredu mačky po 14 px pred jej hitbox (±12 px na výšku), cooldown 0,4 s, aj vo vzduchu. Vlastná snímka
  s vystretou labkou, tri šmuhy pazúrov, chumáč srsti a zvuky (švih, výkrik + cupot). Utečený nepriateľ ostáva preč aj
  po smrti mačky, vráti sa až s novou hrou. Logika v `src/core/claw.ts` (unit testy), scenáre v `tests/e2e/claw.spec.ts`.
  Pocit a čitateľnosť: overené playtestom.
- [x] **6. Hadík** — nový nepriateľ: plazí sa na krátkom úseku a v pravidelnom cykle **strieka jed okolo seba**
  (oblak v okruhu ~1,5 dlaždice). Pred striekaním sa varovne nafúkne; medzi vlnami je chvíľa, keď sa dá
  zaútočiť pazúrikmi. Mňauknutie naňho nepôsobí. Dotyk hadíka aj jedu = zásah.
  Test: cyklus jedu, jed zraňuje, útok v pauze ho vyženie, mňauknutie nič.
  Stav: cyklus 1,8 s pokoj (plazí sa) → 0,7 s varovanie (zastaví sa, kobria kapucňa s fialovými škvrnami, syčanie)
  → 0,7 s jed (fialový oblak s polomerom presne 1,5 dlaždice, kvapky, „pššš“). Hitbox 16×8, vlastné sprity a zvuky.
  Tiled typ `snake` (obdĺžnik = úsek, spodná hrana = zem). Zatiaľ jeden hadík v leveli (stĺpce 76–79, pred stenou za
  druhým checkpointom), poriadne rozmiestnenie v kroku 8. Logika v `src/core/venom.ts` (unit testy), scenáre
  v `tests/e2e/snake.spec.ts`. Pocit a férovosť: overené playtestom.

### Fáza C — šplhanie

- [x] **7. Liany a kmene** — visiace liany a šplhateľné kmene (Tiled objekty `vine` a `trunk`). Pri liane/kmeni
  šípka hore (W) chytí a šplhá hore, dole (S) zlieza, do strán sa dá z kmeňa/liany odraziť skokom (medzerník).
  Na kmeň sa mačka chytí aj pri skoku proti nemu. Vlastná grafika lián a kmeňov s kôrou, animácia šplhania.
  Test: chytenie, šplhanie hore/dole, odraz skokom, pustenie na vrchu.
  Stav: Tiled obdĺžniky `trunk` (spodná hrana = zem; korene a koruna) a `vine` (visí z hornej hrany, zakrútený
  koniec). Šípka hore / W chytí (aj vo vzduchu) a šplhá 72 px/s; pustená šípka = mačka visí na mieste (bez gravitácie);
  dole / S zlieza, na zemi sa pustí. Medzerník + smer = odraz do strany (skok 3 dlaždice, dá sa skrátiť), medzerník bez
  smeru = pustí sa. Na vrchu podržaná šípka hore mačku vytiahne malým poskokom (1,5 dlaždice), aby mohla vystúpiť na
  rímsu vedľa. Kmeň chytí aj skok proti nemu (vo vzduchu so šípkou k nemu), chôdza okolo nie. Pri liane/kmeni skáče iba
  medzerník (šípka hore šplhá), inde šípka hore skáče ako doteraz. Vlastná grafika (kôra, korene, koruna, liana,
  mačka zozadu s dvomi snímkami šplhania), zvuky (škrabnutie pri chytení, ťuknutia pri šplhaní) a úlomky kôry/lístky.
  Zatiaľ jeden kmeň (stĺpec 1, s rímsou na riadku 7, stĺpce 3–5) a jedna liana (stĺpec 7) pri štarte, poriadne
  rozmiestnenie v kroku 8. Logika v `src/core/climb.ts` (unit testy), scenáre v `tests/e2e/climb.spec.ts`.
  Pocit a čitateľnosť: overené playtestom.

### Fáza D — level a záver

- [x] **8. Úprava levelu** — pierka (aj strieborné a zlaté na ťažších miestach), klbká, hadíky a liany/kmene
  zakomponované do levelu; každá novinka sa najprv predstaví v bezpečnej situácii.
  Test: `route.spec` prejde celý level (aj s útokmi, šplhaním a hadíkmi). Férovosť: overené playtestom.
  Stav: štart (stĺpce 0–15) predstaví šplhanie bez rizika — kmeň so strieborným pierkom na rímse, liana s tromi
  modrými pierkami. Za checkpointom 56 kmeň (stĺpec 59) na rímsu nad širokou jamou so zlatým pierkom, z nej sa
  zoskakuje na plošinu (nepovinná odbočka). Hadík č. 1 ostáva na rovine za checkpointom 73 (bezpečné predstavenie),
  hadík č. 2 stráži útes za checkpointom 190 (stĺpce 193–195, klbko pred ním). Liana v stĺpci 219 končí nad zemou,
  chytá sa výskokom so šípkou hore a vedie na strechu jaskyne so strieborným pierkom. Body z pierok 61 → 84
  (hranica 50 za život ostáva). `route.spec` hrá celý level v 7 úsekoch (od štartu, s pazúrikmi na hadíky, šplhaním
  po kmeňoch a lianach). Férovosť: overené playtestom.
- [x] **9. Finálna kontrola M3** — všetky testy, FPS ~60, reštart 10× bez rozdielov, playtest celej hry,
  aktualizácia dokumentov.
  Stav: unit testy (70) a všetky e2e testy (126) prechádzajú, build je v poriadku. FPS test (> 55 FPS) prechádza
  so zapojenou nabíjačkou (3× za sebou bez opakovania); na batérii notebook obmedzí GPU a hra má len ~40 FPS. Test „reštart 10×“ teraz špiní
  aj stav z M3 (vystrašený a utečený ježko, šplhanie po liane, klbko a veľká mačka, body) a porovnáva aj body,
  klbká a liany/kmene. Úvodná obrazovka ukazuje pazúry a šplhanie a „pierka“ namiesto „čerešní“ (text posunutý
  vyššie, aby sa neprekrýval s „Enter = hrať“). README a backlog aktualizované. Playtest celej hry
  od úvodnej obrazovky po výsledky: v poriadku.

### Predvolené rozhodnutia M3 (zmeníme, ak pri playteste nebudú sedieť)

- Kláves útoku je **C** (vedľa X = mňau). Šípka hore / W pri liane alebo kmeni šplhá, inde skáče ako doteraz.
- Utečení nepriatelia sa vrátia až pri reštarte levelu alebo po konci hry, nie po smrti mačky.
- Koniec hry vracia na začiatok levelu (checkpointy sa zabudnú), body z pierok sa nulujú.
- Veľká mačka (s klbkom) má rovnako široký hitbox ako malá, len o niečo vyšší — level sa nemusí prerábať.

## Milestone 4 — „Do jaskyne“

> Stav: **HOTOVÉ** (2026-11-20), schválené 2026-11-20. Rozsah: [ADR 0010](decisions/0010-rozsah-m4.md).

Hra dostane druhý level: mačka vojde do jaskyne na konci lesa a prechádza ňou k východu. Jaskyňa má vlastný terén,
pozadie a hudbu a jeden nový prvok — padajúce stalaktity. Levely sa stanú dátami (rámec aj pre ďalšie levely),
postup medzi nimi je lineárny a hra si pamätá odomknuté levely. Postup ako doteraz: po každom kroku testy,
screenshot a tvoj playtest; každá novinka prináša vlastnú grafiku, zvuky a efekty.

### Fáza A — rámec pre viac levelov

- [x] **1. Levely ako dáta** — zoznam `LEVELS` v `constants.ts`: mapa (Tiled JSON), štýl terénu a jeho varianty,
  vzhľad prepadávacích plošín, vrstvy pozadia a farba oblohy, hudba, názov. Scéna `Game` dostane číslo levelu
  (`init`), `state.level` ho nesie, dev parameter `?play=2` spustí rovno level 2. Level 1 sa nezmení.
  `tests/e2e/landmarks.ts` dostane level ako parameter.
  Test: každý level sa načíta a dá sa reštartovať 10× bez rozdielov; listenery nerastú pri prechode medzi levelmi.
  Stav: `LEVELS` a `levelDef()` v `constants.ts`, mapy v `src/levels/index.ts`; textúry plošín sa pečú pre každý
  level zvlášť (`platform-level1-3`, `crumble-level2-3`…), pozadie a obloha idú z definície levelu. Výsledky aj koniec
  hry reštartujú aktuálny level. Level 2 je zatiaľ greybox (60 stĺpcov, skalný terén so stropom, jama, checkpoint,
  prepadávacia plošina, cieľ; lesné pozadie do kroku 5). Test API: `levelNumber`, `levelName`; `landmarks(n)`
  v testoch; nový `tests/e2e/levels.spec.ts`.
- [x] **2. Prechod medzi levelmi** — výsledky levelu: Enter = ďalší level (s krátkym prelínaním), Esc = úvodná
  obrazovka; životy a body sa prenášajú (výsledky ukážu body za level aj spolu). Po poslednom leveli záverečná
  obrazovka. Koniec hry vráti na začiatok aktuálneho levelu s 3 životmi.
  Test: cieľ levelu 1 → výsledky → Enter → level 2 s rovnakými životmi; koniec hry v leveli 2 → znova level 2.
  Stav: výsledky — Enter = ďalší level (prelínanie), R = ten istý level znova (so životmi a bodmi ako na jeho začiatku,
  takže sa nedajú „farmiť“ pierka), Esc = úvodná obrazovka. Riadky: pierka levelu, „Spolu“ za celú hru, životy, čas.
  Po poslednom leveli titul „Hra dokončená!“ a Enter = nová hra od levelu 1. HUD ukazuje body za celú hru a život navyše
  sa počíta z nich. Logika v `state.enter('new' | 'next' | 'replay' | 'retry')` (unit testy), scenáre
  v `tests/e2e/levels.spec.ts`.
- [x] **3. Uložený postup a výber levelu** — prehliadač si pamätá najvyšší odomknutý level (`localStorage`,
  bez chyby pri zablokovanom úložisku). Úvodná obrazovka: Enter = pokračovať, šípky ←/→ = výber z odomknutých
  levelov (názov levelu na obrazovke).
  Test: dokončenie levelu ho odomkne, po obnovení stránky ostáva; zamknutý level sa vybrať nedá; bez úložiska hra
  začne od levelu 1.
  Stav: kľúč `lost-cat:unlocked-level` (najvyšší odomknutý level, len rastie). Úvodná obrazovka predvolene vyberie
  najvyšší odomknutý level („Enter = pokračovať“), riadok „level 2: Jaskyňa“ so šípkami tam, kam sa dá posunúť.
  Poškodená hodnota alebo zablokované úložisko = level 1, bez chyby. Text na úvodnej obrazovke posunutý vyššie a mačka
  doľava, aby sa nič neprekrývalo. Logika v `src/core/progress.ts` (unit testy), scenáre v `tests/e2e/progress.spec.ts`.

### Fáza B — vzhľad jaskyne

- [x] **4. Terén jaskyne** — nový štýl v `tools/tiles.mjs`: tmavá vlhká skala s kryštálmi, strop (spodný rad bloku)
  s kvapľami a kvapkami, varianty ako pri tráve; vlastný vzhľad prepadávacích plošín v jaskyni.
  Test: varianty sedia s konštantami (unit test ako pri tráve). Vzhľad: overené playtestom.
  Stav: štýl `cave` v `tools/tiles.mjs` — hrboľatá tmavá skala s vlhkými odleskami a prasklinami, svetlejší
  ošúchaný okraj na chodenie (miestami mach), spodný rad bloku = strop s kvapľami (2–7 px) a kvapkami vody; varianty:
  fialové kryštály, vlhký pruh, tyrkysový kryštál. Prepadávacie plošiny v jaskyni: svetlý krehký vápenec s prasklinami.
  Pravidlo pre mapy: podlahy = vrchný + stredný rad, stropy a previsy = stredný + spodný rad. Greybox levelu 2 to už
  používa (strop, nižší previs, plávajúca rímsa). Vzhľad: čaká na playtest (pozadie je do kroku 5 ešte les).
- [x] **5. Pozadie jaskyne** — vlastné parallax vrstvy (nový generátor v `tools/`): vzdialená stena jaskyne so
  slabo žiariacimi kryštálmi, siluety stalagmitov a stalaktitov, bližšie visiace korene; tmavá paleta.
  Test: vrstvy sa posúvajú rôznou rýchlosťou a každý level má svoje pozadie. Vzhľad: overené playtestom.
  Stav: `tools/parallax.mjs` kreslí 4 vrstvy vysoké ako level, bez švu pri opakovaní: stena jaskyne s matne žiariacimi
  kryštálmi (0,1), vzdialené stalaktity a stalagmity (0,3), veľké stĺpy s kryštálmi (0,5), visiace korene a balvany
  (0,75); obloha `#0d0b14`. Z lesa v jaskyni nič neostalo. FPS na nabíjačke: 59–60 v oboch leveloch.
  Vzhľad: čaká na playtest.
- [x] **6. Hudba jaskyne** — druhá slučka v `tools/music.mjs` (pomalšia, s ozvenou); hudba sa pri zmene levelu
  prelne, M a pauza fungujú ako doteraz.
  Test: v leveli 2 hrá jaskynná slučka, vždy len jedna inštancia hudby. Kvalita: overené playtestom.
  Stav: `cave.wav` — 8 taktov, 66 BPM (~29 s), d mol (Dm–B–Gm–A): nízky bordún, jemne rozložené akordy, pomalá
  melódia s dvoma tichšími ozvenami (o bodkovanú osminu), kvapky vody a dunenie pod akordom A, ktorý vedie späť na Dm.
  Lesná slučka sa nezmenila. Každý level má svoju skladbu (`LevelDef.music`); pri zmene levelu sa prelínajú 1,2 s,
  prelínanie beží na hernej slučke, takže prežije prepínanie scén. Úvodná obrazovka hrá les. Kvalita: čaká na playtest.

### Fáza C — nový prvok a level

- [x] **7. Padajúce stalaktity** — visia zo stropu (Tiled typ `stalactite`); keď mačka prebehne pod nimi, ~0,4 s
  sa trasú a sypú kamienky (varovanie, zvuk), potom spadnú a pri dopade sa rozbijú (prach, zvuk). Zásah = zásah
  (veľká mačka sa len zmenší, malá zomrie). Po respawne visia späť. Logika v `src/core/` (unit testy).
  Test: spustí ich prechod pod nimi, varovanie pred pádom, pád zraní, rýchly beh stihne prebehnúť, reset po respawne.
  Stav: Tiled bod `stalactite` = miesto, kde visí (horný stred). Spúšťa ho mačka pod hrotom do 24 px do strany;
  0,45 s sa trasie (hukot, sypú sa kamienky), potom padá (gravitácia 1400 px/s², max. 520 px/s) na prvú pevnú dlaždicu
  pod sebou, nad jamou vypadne z levelu. Zraňuje len počas pádu (hitbox 8×16 nad hrotom), príčina smrti `stalactite`.
  Pri dopade sa rozbije (kúsky, krátke zatrasenie kamery, zvuk). Bežiaca mačka stihne prebehnúť, stojaca nie.
  Po respawne visí späť. Vlastný sprite (12×26) a zvuky `rumble`/`shatter` (hrajú len blízko kamery). V greybox
  leveli 2 sú tri. Logika v `src/core/stalactite.ts` (unit testy), scenáre v `tests/e2e/stalactite.spec.ts`.
  Pocit a férovosť: čaká na playtest.
- [x] **8. Level 2 „Jaskyňa“** — ~200 stĺpcov, nadväzuje na vchod do jaskyne z levelu 1, cieľ = východ z jaskyne
  (svetlo). Stalaktity sa najprv predstavia bezpečne, potom nad jamami a s nepriateľmi; ježkovia, hadíky, liany
  (korene z otvorov v strope), pohyblivé a prepadávacie plošiny nad priepasťami, 5–6 checkpointov, pierka
  (~80–90 bodov, aby jedno prejdenie dalo život navyše), klbká.
  Test: `route.spec` prejde level 2 po úsekoch (aj so stalaktitmi). Férovosť a obtiažnosť: overené playtestom.
  Stav: 200 stĺpcov, 4 checkpointy (61, 98, 133, 171; prvý v stĺpci 28 a prvé klbko odstránené po playteste — level
  bol príliš ľahký), 37 pierok za 83 bodov, 8 stalaktitov, 3 ježkovia, 2 hadíci, 1 klbko. Úseky: vstup (prvý stalaktit nad rovinou) → ježko, dvojica stalaktitov, jama so stalaktitom
  nad dopadom → priepasť (pohyblivá plošina 2 dlaždice nad okrajom, dve vápencové plošiny, rímsa, hadík) → korene
  (útes len cez koreň, zlaté pierko pod nízkym stropom, koreň nad 6 dlaždíc širokou jamou) → hadík, jama a nízka
  chodba so 4 stalaktitmi → ježko, vápencové plošiny nad poslednou jamou, východ. `route.spec` hrá všetkých 6 úsekov
  (robot pri hadíkoch sleduje vzdialenosť priebežne a švihne až na zemi). Korene zatiaľ vyzerajú ako liany.
  Férovosť a obtiažnosť: čaká na playtest.

### Fáza D — záver

- [x] **9. Finálna kontrola M4** — všetky testy, FPS ~60 v oboch leveloch (so zapojenou nabíjačkou), reštart 10×
  v oboch leveloch, playtest od úvodnej obrazovky cez oba levely po záverečnú obrazovku, aktualizácia dokumentov.
  Stav: unit testy (88) a všetky e2e testy (157) prechádzajú, build je v poriadku. FPS test beží v oboch leveloch
  (> 55 FPS, so zapojenou nabíjačkou). Reštart 10× v jaskyni teraz špiní aj stav z M4 (spadnutý stalaktit a smrť pod ním,
  klbko, pierko) a porovnáva stalaktity, nepriateľov, body, klbká, HUD a hudbu. README, backlog a CLAUDE.md
  aktualizované. Playtest (2026-11-20): hra funguje, pred uzavretím M4 ešte doladenie jaskyne (fáza E); krok 9 sa
  zopakuje po nej. Zopakované po fáze E a odstránení prvého checkpointu a klbka v jaskyni: build, unit testy (89)
  a všetky e2e testy (161) prechádzajú, FPS test v oboch leveloch bez opakovania (na nabíjačke). Playtest: v poriadku.

### Fáza E — doladenie jaskyne (po playteste 2026-11-20)

Každý bod je samostatný krok s vlastným testom, screenshotom a playtestom.

- [x] **10. Východ z jaskyne** — na konci levelu 2 otvor v skale s mesačným svetlom, ktorý ukazuje von do lesa za
  súmraku (nadväzuje na ďalší level). Najprv 3 návrhy, vyberieš jeden.
  Test: východ je na mieste cieľa, vbehnutie doň dokončí level. Vzhľad: overené playtestom.
  Stav: vybraný návrh 1 „oblúk do súmraku“ (`tools/exit.mjs`, 96×208): koncová stena jaskyne s oblúkovým otvorom,
  von vidno oblohu za súmraku, kosáčik mesiaca, hviezdy a siluety ihličnanov; šikmý pás mesačného svetla na zemi
  a živé svetlušky pred otvorom (`CaveExit`, `EXIT` v constants). Cieľ sa posunul do otvoru (stĺpce 198–199).
  `LevelDef.exit` — aj ďalšie levely môžu mať vlastný výhľad pri cieli. Vzhľad: čaká na playtest.
- [x] **11. Tajná miestnosť so zlatou rybičkou** — za falošnou stenou (vyzerá ako skala, dá sa ňou prejsť; keď mačka
  vojde, stena sa spriehľadní). Malá prasklina ako nápoveda: prejde ňou len malá mačka (s klbkom nie). Vo vnútri
  **zlatá rybička** — poklad bez vplyvu na hru, jeden na level; výsledky ukážu „Poklad 1/1“ a hra si nájdené poklady
  pamätá. (Neskôr sa dajú vymeniť u obchodníka za kozmetiku — backlog.)
  Test: veľká mačka neprejde, malá áno; stena sa spriehľadní; rybička sa zoberie, ukáže vo výsledkoch a ostane
  zapamätaná po obnovení stránky.
  Stav: miestnosť je vnútri útesu (stĺpce 113–118, riadky 12–14), vchod sprava od zeme za útesom, s tenkou prasklinou.
  Prasklina je výrazná (16×40 px, tmavá kľukatá trhlina s osvetleným okrajom a kamienkami, zväčšená po playteste; z praskliny občas vyletí obláčik prachu, akoby z nej ťahal prievan). Tiled obdĺžnik `secret` (vlastnosť `entrance`) = falošná skala: dlaždice bez kolízie, vnútri sa spriehľadnia na 22 %,
  pri vchode zóna, ktorá zastaví len veľkú mačku. Zlatá rybička (Tiled bod `treasure`, vlastný sprite s lesknutím)
  je za skalou, zvonku ju nevidno. Zvuky: tajomný tón pri objavení, fanfárka pri rybičke; zlaté iskry. Výsledky:
  „Poklad n/1“ (len v leveloch s pokladom); nájdené poklady si hra pamätá (`lost-cat:treasures`), už nájdená rybička
  je slabšia, ale dá sa zobrať znova. Robot v `route.spec` si ju cestou berie. Logika uloženia v `src/core/progress.ts`
  (unit testy), scenáre v `tests/e2e/secret.spec.ts`. Pocit a nápadnosť praskliny: čaká na playtest.
- [x] **12. Dvaja ježkovia pred východom** — k poslednému ježkovi (stĺpce 175–181) druhý, aby ich bolo treba prekonať
  spolu. Test: `route.spec` prejde úsek. Obtiažnosť: overené playtestom.
  Stav: dve hliadky vedľa seba — stĺpce 174–177 a 179–183. Jedno mňauknutie zvyčajne vystraší len prvého, takže treba
  mňauknúť, prvého odohnať pazúrikmi a pri druhom počkať, kým sa mňaukanie dobije (alebo ho vystrašiť naraz, keď sú
  blízko seba). Robot v `route.spec` má na to „opatrný“ režim (`careful`): pazúrikmi odoženie vystrašeného, pred
  nevystrašeným ustúpi, kým nie je mňaukanie pripravené. Obtiažnosť: čaká na playtest.
- [x] **13. Víťazná melódia ako mňaukanie** — tie isté tóny ako znelka po dokončení levelu, ale znejú ako mňaukanie
  (každý tón s „mňau“ ohybom). Kvalita: overené playtestom.
  Stav: `goal.wav` (`tools/sfx.mjs`, funkcia `meowNote`): tie isté tóny C–E–G a držané vysoké C nad akordom, každý
  tón zaspievaný ako mňaukanie — výška sa zospodu vyšvihne nad tón („mňň-“), potom si sadne na tón s vibratom („-au“),
  o oktávu nižšie zdvojené trojuholníkom; tri rýchle „mňau“ a dlhé „mňaaau“ (1,2 s). Kvalita: čaká na playtest.

### Predvolené rozhodnutia M4 (zmeníme, ak pri playteste nebudú sedieť)

- Životy aj body sa medzi levelmi prenášajú; život navyše dáva každých 50 bodov spolu za celú hru.
- Koniec hry vráti na začiatok aktuálneho levelu (nie na level 1); checkpointy sa zabudnú.
- Ukladá sa len najvyšší odomknutý level — nie životy, body ani checkpoint uprostred levelu.
- V jaskyni nie sú vrany. Lietajúci nepriateľ (napr. netopier) a ďalšie prvky (vietor, gejzír) sú v backlogu.
- Level 3 (výstup z jaskyne, les za súmraku) je až v ďalšom míľniku.

## Milestone 5 — „Les za súmraku“

> Stav: **HOTOVÉ** (2026-11-24), schválené 2026-11-20. Rozsah: [ADR 0011](decisions/0011-rozsah-m5.md).

Mačka vyjde z jaskyne do lesa za súmraku. Hra dostane tretí level s prefarbeným lesom, vlastnou oblohou s mesiacom
a hviezdami, tmavším terénom a večernou hudbou. Novým prvkom je netopier, ktorý strmhlav zlietava z konárov. V leveli
je tajná miestnosť so zlatou rybičkou. Level 3 je zatiaľ posledný. Postup ako doteraz: po každom kroku testy,
screenshot a tvoj playtest; každá novinka prináša vlastnú grafiku, zvuky a efekty.

### Fáza A — vzhľad súmraku

- [x] **1. Pozadie za súmraku** — lesné vrstvy pozadia prefarbené do fialovomodrých tónov (`tint` v definícii levelu)
  a nová vlastná vrstva oblohy úplne vzadu (`tools/parallax.mjs`): prechod z tmavomodrej do fialovej a ružovej pri
  obzore, mesiac, hviezdy — v štýle výhľadu z jaskyne. Level 3 dostane zatiaľ zástupnú mapu, aby sa dal spustiť.
  Test: level 3 má svoje vrstvy, posúvajú sa rôznou rýchlosťou, obloha je tmavá. Vzhľad: overené playtestom.
  Stav: `DUSK_PARALLAX`: limetková zadná vrstva lesa nahradená vlastnou oblohou `dusk-sky` (`tools/parallax.mjs`,
  0,05): pásy od tmavomodrej cez fialovú po ružovú žiaru pri obzore, hviezdy, kosáčik mesiaca nízko medzi korunami,
  vzdialené vrcholky stromov; vrstvy `far`/`middle`/`near` lesa tónované do fialovomodrej, bližšie tmavšie. Obloha
  `#141433`. Level 3 je zatiaľ greybox (60 stĺpcov, jama 52–55, checkpoint, prepadávacia plošina, cieľ) s trávou
  z levelu 1 (vlastný terén v kroku 2). Jaskyňa už nie je posledný level. Vzhľad: čaká na playtest.
- [x] **2. Terén a plošiny za súmraku** — nový štýl v `tools/tiles.mjs`: tmavší trávnik a hlina v chladných tónoch
  (ladí so súmrakom, stále čitateľný proti pozadiu), varianty ako pri tráve; vlastný vzhľad prepadávacích plošín.
  Test: varianty sedia s konštantami. Vzhľad: overené playtestom.
  Stav: štýl `dusk` v `tools/tiles.mjs` = tráva z levelu 1 prefarbená: mesačne mätový trávnik nad fialovosivou hlinou,
  bledomodré a ružové kvietky; prepadávacie plošiny `crumble-dusk` = tie isté dosky v chladnom sivofialovom dreve
  (paleta dosiek sa teraz dá meniť jedným riadkom). Vzhľad: čaká na playtest.
- [x] **3. Večerná hudba** — tretia slučka v `tools/music.mjs`: pokojná, večerná (napr. cvrčky a jemná melódia),
  prelínanie pri zmene levelu ako doteraz.
  Test: v leveli 3 hrá večerná slučka, vždy len jedna inštancia. Kvalita: overené playtestom.
  Stav: `dusk.wav` — 8 taktov, 72 BPM (~27 s), F dur (F–Dm–B–C): teplé držané akordy, pomalá melódia ako
  z hracej skrinky (s tichou ozvenou), trilky cvrčkov dvakrát za takt, v 3. a 7. takte sova („hú-hú“). Pri prechode
  z jaskyne sa prelne. Kvalita: čaká na playtest.

### Fáza B — netopier a level

- [x] **4. Netopier** — visí hore nohami na konári (Tiled bod `bat`). Keď sa mačka priblíži, strmhlav k nej zlietne
  oblúkom a vráti sa na konár; dotyk = zásah. Mňauknutie ho vyruší: odletí hore a chvíľu je neškodný. Pazúriky ho
  odoženú z levelu. Vlastný sprite (visí, mávanie krídlami), zvuky (pišťanie, šuchot krídel). Logika v `src/core/`
  (unit testy).
  Test: visí, kým mačka nie je blízko; zlietne a vráti sa; zásah; mňauknutie ho vyruší; pazúriky ho odoženú.
  Stav: Tiled bod `bat` = kde sa drží nohami (pod konárikom, ktorý kreslí sám). Keď je mačka pod ním (do 40 px do strany,
  do 130 px nižšie), prebudí sa (0,32 s, roztiahne krídla, zapiští — varovanie), strmhlav zlietne oblúkom na miesto, kde
  mačka bola (dosah 64 px do strany, 120 px dole), za 1,1 s sa vráti hore a 1,2 s odpočíva. Bežiaca mačka prebehne,
  stojaca dostane zásah. Mňauknutie ho pošle späť na konár, neškodného; pazúriky ho odoženú (aj vystrašeného). Vlastné
  sprity (visí, letí 2 snímky, vystrašený, konárik) so svetlým okrajom, zvuk pišťania a šuchotu. Netopiere sú v poli
  nepriateľov za hadíkmi. Logika v `src/core/bat.ts` (unit testy), scenáre v `tests/e2e/bat.spec.ts`. Pocit: čaká na playtest.
- [x] **5. Level 3 „Les za súmraku“** — ~200 stĺpcov, začína pri východe z jaskyne (vidno ho za mačkou), 4–5
  checkpointov, pierka (~80–90 bodov), klbká, ježkovia, hadíci, pohyblivé a prepadávacie plošiny, liany a kmene,
  netopiere (najprv predstavené bezpečne), tajná miestnosť so zlatou rybičkou. Cieľ na konci lesa.
  Test: `route.spec` prejde level 3 po úsekoch (aj s netopiermi a rybičkou). Férovosť a obtiažnosť: overené playtestom.
  Stav: 200 stĺpcov, 5 checkpointov (34, 68, 108, 144, 172), 34 pierok = 84 bodov, 5 netopierov, dve klbká (54 na rímse
  za kmeňom, 146).
  Úseky: A 0–33 výstup z jaskyne (skala s ústím jaskyne za mačkou, `exit-caveMouth.png`), prvý netopier pod rímsou
  bezpečne pri štarte (nízka rímsa v riadku 12 — strieborné pierko na nej je na plný skok); B 34–67 ježko, kmeň na
  vysokú rímsu s klbkom a netopierom pod ňou, jama 60–63; C 68–107 močiar: plošina do strany, dve prepadávacie dosky,
  rímsa, hadík;
  D 108–143 hlinený kopec (118–128) len po liane v stĺpci 116, v ňom tajná miestnosť (118–121, riadky 8–10) s
  prasklinou smerom k liane, navrchu pierka a zlaté, pod kopcom vrana; E 144–171 netopierí háj: tri rímsy s netopiermi
  nad jamami 154–156 a 163–165; F 172–199 ježko a breh, od stĺpca 190 jazero (`exit-lake.png`, ukotvené v pravom
  dolnom rohu mapy: `exit.at = 'mapEnd'`) s lodičkou a lampášom — mačka skočí z brehu do lodičky (cieľ 191–193),
  do vody = smrť. `LevelDef.entrance` kreslí obrázok na začiatku levelu. `route.spec` má „level 3“ (šesť testov, bot
  vie mňauknúť aj počas skoku: `jumpRight(x, ms, meow)`), `levels.spec` overuje ústie jaskyne, jazero a skok do
  lodičky. Unit testy (93) a všetky e2e testy (175) prechádzajú.
  Playtest (2026-11-24): pierko nad prvým netopierom bolo nedosiahnuteľné (rímsa 6 dlaždíc nad zemou) → rímsa znížená
  do riadku 12; netopier nad prepadávacími doskami bol pasca bez šance → odstránený aj s rímsou, na rímsu za kmeňom
  pribudlo klbko. `bat.spec` skúša netopiera v háji (visí vysoko nad rovnou zemou).
  Playtest 2: do tajnej miestnosti pri liane sa zmestí aj veľká mačka — obmedzenie „len malá mačka“ je teraz voliteľná
  vlastnosť miestnosti v Tiled (`tight`, bool); má ju len miestnosť v leveli 2. Na konci netopierieho hája pribudla
  liana (stĺpec 171): po nej sa vylezie nad rímsy a dá sa vrátiť po nich pre pierka (rímsy rozšírené, medzery 3 dlaždice
  nad jamami). `route.spec` to prejde, `secret.spec` overuje veľkú mačku v miestnosti levelu 3.

### Fáza C — záver

- [x] **6. Finálna kontrola M5** — všetky testy, FPS ~60 vo všetkých troch leveloch (so zapojenou nabíjačkou),
  reštart 10× v leveli 3, playtest celej hry od úvodnej obrazovky cez tri levely po záverečnú obrazovku, aktualizácia
  dokumentov.
  Stav (2026-11-24): unit testy (93) a všetky e2e testy (178) prechádzajú, build je v poriadku. `performance.spec`
  meria FPS aj v leveli 3 (> 55 vo všetkých troch, so zapojenou nabíjačkou). `levels.spec`: reštart levelu 3 z výsledkov
  10× (netopier, smrť v jame, klbko, pierko, lodička) dáva vždy rovnaký počiatočný stav vrátane nepriateľov, miestnosti
  a jazera. Level 3 otestovaný playtestom (2026-11-24) po dvoch kolách úprav. Playtest celej hry
  (úvod → tri levely → záverečná obrazovka) v poriadku; M5 uzavretý 2026-11-24. Testy bežia so stlmeným zvukom
  (`--mute-audio` v `playwright.config.ts`).

### Predvolené rozhodnutia M5 (zmeníme, ak pri playteste nebudú sedieť)

- **Cieľ levelu 3** (rozhodnuté 2026-11-23): les končí pri vode, kde čaká lodička — mačka do nej skočí a level sa
  skončí (nadväzuje na plánovaný level na lodičke, backlog). Hra tým nekončí natrvalo; kým level na lodičke nie je,
  po leveli 3 sa ukáže záverečná obrazovka. Chalúpka ako koniec hry je v backlogu.
- Netopiere sú len v leveli 3; lesu ani jaskyni sa nič nemení.
- Zlatá rybička je len v leveli 3 (skrytá inak ako v jaskyni, napr. vchodom hore cez lianu — z backlogu).
- Životy a body sa prenášajú ako doteraz; uložený postup odomkne level 3 po dokončení jaskyne.

## Milestone 6 — „Plavba po rieke“

> Stav: **HOTOVÉ** (2026-11-26), schválené 2026-11-24. Rozsah: [ADR 0012](decisions/0012-rozsah-m6.md).

Mačka odpláva v lodičke z jazera nočnou riekou za mesiaca. Level 4 je iný typ hry: pohľad zozadu za mačkou (pseudo-3D),
lodička sa plaví sama, ← → kormidlujú a skokom sa preskočí kmeň. Na rieke sú kamene, kmene, pierka, bobry a víry.
Plavba končí pristátím pri brehu; hra pokračuje ďalej (ďalší level príde neskôr). Postup ako doteraz: po každom kroku
testy, screenshot a tvoj playtest; každá novinka prináša vlastnú grafiku, zvuky a efekty.

### Fáza A — rámec plavby

- [x] **1. Scéna rieky (greybox)** — `LevelDef` dostane druh levelu (`platform` / `river`); level 4 spustí novú scénu
  `River` s HUD, pauzou, výsledkami a hudbou ako doteraz. Perspektíva v čistej funkcii (`src/core/river.ts`: poloha na
  rieke → miesto a mierka na obrazovke, unit testy). Greybox: rieka zbiehajúca sa k obzoru, pásy na vode, ktoré
  ubiehajú, obdĺžnik lodičky, ← → kormidlujú plynulo (zrýchlenie, dobeh, okraje rieky), skok (lodička nadskočí). Trasa
  ako dáta (`src/levels/level4.json`, zatiaľ krátka) a cieľ = breh na konci. `?play=4` spustí plavbu.
  Test: level 4 sa spustí v scéne River, lodička sa kormidluje a nevyjde z rieky, plaví sa vpred, na konci výsledky;
  projekcia (unit testy).
  Stav: `LevelDef` je `PlatformLevelDef | RiverLevelDef` (`kind`), `levelScene(n)` vyberie scénu (úvod, výsledky,
  game over, `?play=4`), pauza vie, ktorú scénu pozastavila. `src/core/river.ts`: `project()` (poloha na rieke →
  obrazovka, mierka 1 pri lodičke), `depthAtRow()`, `steer()` (plynulé zrýchlenie / dobeh), `keepOnRiver()`, `Hop`
  (skok odvodený z výšky a času do vrcholu). Scéna `River` kreslí každý snímok tvarmi: obzor, pásy vody a brehov, ktoré
  ubiehajú, okraje vody, stĺpiky na brehoch, breh na konci trasy, lodička s mačkou (tieň pri skoku). Ladenie: `RIVER`
  v konštantách (rýchlosť 120 px/s, šírka rieky 280 px, kormidlovanie 160 px/s, skok 26 px). Trasa `level4.json` má
  zatiaľ len dĺžku (2400 px ≈ 20 s). Udalosti `boat:hop`, `boat:land`. Hudba zatiaľ večerná z levelu 3. Test API
  `river` (x, z, vx, výška skoku) a `teleport(x, z)` v plavbe; `tests/e2e/river.spec.ts`, `tests/unit/river.test.ts`.
  Po leveli 3 už nie je záverečná obrazovka — tá je po plavbe. Pocit z kormidlovania: čaká na playtest.
- [x] **2. Prekážky a zásah** — kamene a plávajúce kmene z dát trasy; kolízia v súradniciach rieky (čistá logika,
  unit testy): kameň treba obísť, kmeň obísť alebo preskočiť. Náraz = život (veľká mačka sa len zmenší), krátka
  animácia, plavba pokračuje od poslednej bóje s lampášom (checkpoint), chvíľu bez zásahu. Game over a výsledky ako
  v plošinovkách.
  Test: náraz do kameňa vezme život, kmeň sa dá preskočiť, bója je checkpoint, game over, reštart 10× bez únikov.
  Stav: trasa `level4.json` má `things`: `rock` (x, z), `log` (x, z, width) a `buoy` (x, z). `src/core/river.ts`:
  `obstacleBox()`, `crashes()` (prekrytie naprieč aj pozdĺž, skok preletí len nad tým, čo je nižšie ako lodička nad
  vodou: kmeň 8 px áno, kameň 40 px nikdy), `lastBuoy()`. Náraz: život (veľká mačka sa len zmenší), lodička na 1 s
  zastane, sčervenie a trochu klesne, potom sa vráti doprostred rieky pri poslednej bóji (na začiatku pred prvou), 1,6 s
  bliká a je nezraniteľná. Prejdená bója rozsvieti lampáš a je checkpoint. Bez životov game over (Enter = plavba odznova).
  Zatiaľ greybox: sivé kamene, hnedé kmene, červené bóje. Trasa zatiaľ len skúšobná (kamene, dva kmene cez celú rieku,
  jedna bója). `river.spec` (11 testov), unit testy zrážok. Pocit: čaká na playtest.

### Fáza B — vzhľad a zvuk

- [x] **3. Vzhľad rieky** — vlastná grafika (`tools/`): noc za mesiaca v štýle súmraku (obloha z levelu 3, hviezdy,
  mesiac s odrazom), voda s ubiehajúcimi vlnkami, brehy so stromami a trstinou, ktoré sa zväčšujú s blížením, lodička
  s mačkou zozadu (kormidlovanie = náklon, skok, zásah), kamene, kmene, bóje s lampášom, breh na konci. Pixel art sa
  zväčšuje po celých krokoch, aby ostal ostrý.
  Vzhľad: overené playtestom.
  Stav: `tools/river.mjs` kreslí do `public/assets/own/river/`: lodičku s mačkou zozadu (3 snímky: rovno, náklon doľava,
  doprava; lampáš na tyči), kameň s machom a penou, kmeň (stredný diel + čelo s letokruhmi), bóju (lampáš zhasnutý /
  rozsvietený), smrek, listnatý strom, ker, trstinu a mólo s lampášmi na pristátí. Obloha je súmraková obloha z levelu 3
  posunutá tak, aby bol jej obzor so stromami na obzore rieky a mesiac nad odrazom na vode. Voda má ubiehajúce vlnky
  a prerušovaný stĺpec mesačných odleskov; brehy majú stromy, kríky a trstinu, každá rieka rovnako (výber podľa hashu).
  Sprity sa zmenšujú po krokoch 1/8 (`pixelScale()`), bližšie sú vpredu. Lodička sa pri kormidlovaní nakloní, pri
  skoku ostane tieň na vode, pri náraze sčervenie a klesne, potom bliká. FPS pri plavbe ~60. Test API `river.art`.
  Playtest (2026-11-25): odraz mesiaca rušil → je jemný (pár slabých odleskov, najsilnejšie ďaleko, pomaly blikajú,
  `RIVER.MOON_REFLECTION`), mesiac bližšie k stredu. Trasa predĺžená na 7600 px (~63 s, viac ako 3×): päť úsekov
  oddelených štyrmi bójami (štart, slalom, medzery medzi dvojicami kameňov, hustejší úsek, posledný úsek pred mólom).
  Skutočný návrh levelu ostáva krok 8.
- [x] **4. Zvuky a hudba plavby** — šplechot vesla / vĺn, náraz, skok a dopad do vody, bója; nová pokojná nočná slučka
  v `tools/music.mjs` (prelínanie z levelu 3 ako doteraz).
  Test: v leveli 4 hrá nová slučka, vždy jedna inštancia; zvuky v zázname `sfx`. Kvalita: overené playtestom.
  Stav: zvuky v `tools/sfx.mjs`: `hop` (šuchot vody pri vzlete + cvrknutie), `splash` (šplechnutie a dutý žblnk pri
  dopade), `crash` (dutý úder do dreva, chrupnutie, voda; pri strate života k tomu mačacie zasyčanie ako doteraz), `buoy`
  (dvakrát zvonček bóje). Udalosti `boat:crash`, `buoy:pass` (bója už nehrá zvuk ohniska). Hudba `river.wav` v
  `tools/music.mjs`: lodná pieseň (barkarola) v 6/8, D dur, 12 taktov (~28 s): kolísavé arpeggiá ako voda pri boku
  lodičky, nízky bas, pomalá uspávanková melódia, tiché vlny šumu a občas žaba. Z levelu 3 sa prelne. Kvalita: čaká na
  playtest.

### Fáza C — obsah rieky a level

- [x] **5. Pierka na vode** — plávajúce pierka (1/5/10 bodov) s rovnakým bodovaním a životmi ako doteraz; HUD
  a výsledky „Pierka: body/spolu“.
  Test: zbieranie, body, život každých 50 bodov.
  Stav: v trase `{ type: "feather", x, z, value }`; `reaches()` v `src/core/river.ts` (prekrytie naprieč aj pozdĺž,
  v akejkoľvek výške skoku). Pierko pláva nad vodou a pohupuje sa, pri zbere vyskočí hore a zmizne; zostáva zobraté aj po
  náraze. Body, HUD, životy každých 50 bodov a výsledky „Pierka: body/spolu“ fungujú rovnako ako v plošinovkách (tie isté
  udalosti `coin:collect`, `life:gain`). Skúšobná trasa má 26 pierok za 86 bodov (rady modrých v bezpečných dráhach,
  strieborné v medzerách medzi kameňmi, zlaté nad kmeňmi a na odvážnejších miestach). Ladenie `RIVER.FEATHER`.
- [x] **5b. Vodopád** (pridané po playteste 2026-11-25, aby bola plavba akčnejšia) — v polovici trasy sa rieka zlomí:
  lodička prepadne cez hranu vodopádu, kamera sa s ňou na chvíľu prepadne, dole veľké šplechnutie a otras, potom pokračuje
  1,5× rýchlejšie až k mólu. Počas pádu sa neriadi a nič nehrozí. Hrana s penou a hmlou, zvuk pádu a dopadu. Logika
  v `src/core/river.ts` (unit testy).
  Test: lodička spadne, dole ide 1,5× rýchlejšie; náraz pred vodopádom vráti nad neho, za ním pod neho.
  Stav: v trase `falls: { z, drop }` (z 3550, 60 px). `src/core/river.ts`: `waterLevel()`, `driftSpeed()`, `Plunge` (pád o
  výšku za `FALL_MS` 0,65 s). Voda za hranou je nižšie, preto sa kreslí od diaľky k lodičke a pri pohľade zhora vidno
  schod a za ním nižšiu rieku; na hrane pena, nad ňu stúpa hmla. Pri páde sa neriadi, neskáče a nič nehrozí; kamera ide
  za lodičkou s oneskorením (vidno pád), dole otras a rozstrek vody. Zvuky `fall` (padajúci hvizd a hukot) a `plunge`
  (veľké šplechnutie s dunením), udalosti `boat:fall`, `boat:plunge`. Pod vodopádom 1,5× rýchlejšie (180 px/s). Trasa
  predĺžená na 9000 px so šiestym úsekom (~60 s: ~30 s hore, ~30 s dole), 30 pierok za 94 bodov. Test API
  `river.falling`, `level`, `speed`, `fallsZ`. Pocit: čaká na playtest.
- [x] **6. Bobor** — preplaváva cez rieku naprieč cestou; dotyk = zásah. Mňauknutie ho vyplaší: ponorí sa a chvíľu
  je neškodný. Vlastný sprite a zvuky, logika v `src/core/` (unit testy).
  Test: pláva naprieč, zásah, mňauknutie ho ponorí.
  Stav: v trase `{ type: "beaver", x, z, span? }` (stred a šírka plávania, predvolene 220 px). `src/core/beaver.ts`:
  `Beaver` (tam a späť naprieč cez `pingPong()`, každý v inej fáze; ponor cez `Scare`, vynorí sa na tom istom mieste, až
  keď nad ním nie je lodička) a `meowReaches()`. Dotyk = náraz (ako kameň; skokom sa dá preskočiť ako kmeň). Mňau (X)
  v plavbe: dosah 320 px dopredu, nabíjanie ako v plošinovkách (lišta v HUD), oblúky vlny nad mačkou; bobor v dosahu
  šplechne chvostom a zmizne pod vodou, pred vynorením bublinky, potom zaštebotá. Sprite (2 snímky plávania, ponor,
  bublinky) v `tools/river.mjs`, zvuky `beaver`, `dive` v `tools/sfx.mjs`, udalosti `beaver:dive`, `beaver:surface` (zvuk
  len keď je pred lodičkou). Na trase 4 bobry (prvý na voľnej vode pred bójou, ďalšie pod vodopádom). Test API
  `river.beavers`. Pocit: čaká na playtest.
- [x] **7. Víry a prúdy** — miesta na vode, ktoré lodičku sťahujú nabok (prúd jedným smerom, vír k svojmu stredu);
  treba proti nim kormidlovať. Viditeľné na vode (krúžiace vlnky, pruhy).
  Test: prúd posunie lodičku nabok, kormidlovaním sa dá ubrániť.
  Stav: v trase `{ type: "current", z, length, dir }` (cez celú šírku rieky) a `{ type: "whirlpool", x, z, radius? }`.
  `waterPush()` a `inWhirlEye()` v `src/core/river.ts`: prúd tlačí 85 px/s nabok, vír ťahá k oku (120 px/s pri oku, menej
  na okraji); kormidlovanie (160 px/s) vždy vyhrá. Oko víru = náraz. Vo vzduchu (skok) voda netlačí. Prúd je vidno ako
  svetlé pásiky plávajúce jeho smerom, vír ako lámané krúžky točiace sa okolo tmavého oka (sploštené perspektívou).
  Zvuk `whirl` (bublavé žblnkanie), keď vír lodičku chytí; udalosť `whirl:enter`. Na trase 3 prúdy (prvý na voľnej
  vode za prvou bójou) a 2 víry pod vodopádom. Test API `river.push`. Pocit: čaká na playtest.
- [x] **8. Level 4 „Plavba“** — ~2 minúty plavby, 4–5 bójí, prvky predstavené postupne (kamene → kmene a skok →
  prúdy → bobor → víry), pierka (~80–90 bodov), klbko, pristátie pri brehu. Pokračovanie z levelu 3 (lodička vypláva
  z jazera), uložené odomknutie, výber na úvodnej obrazovke.
  Test: `route.spec` preplaví level 4 po úsekoch malým botom (bez nárazu). Férovosť a obtiažnosť: overené playtestom.
  Stav: trasa 15 000 px (~100 s: ~50 s nad vodopádom, ~50 s pod ním), vodopád v z 6000, 5 bójí (1800, 4000, 6300 hneď
  pod vodopádom, 9500, 12500), 42 pierok = 93 bodov, jedno klbko (6550, hneď pod vodopádom). Úseky: 1 kamene (jeden po
  druhom, potom dvojica s medzerou); 2 kmene cez celú rieku (skok) a polovičné kmene vedľa kameňov; 3 prúdy, prvý bobor
  na voľnej vode, pokojná voda pred vodopádom; 4 rýchla voda: klbko, bobry, prúd smerom ku kameňu; 5 víry (prvý na
  voľnej vode), vír za prúdom, bobor; 6 finále so všetkým a pokojná voda k mólu. Klbko na vode (`yarn`): mačka narastie
  (lodička väčšia), náraz ju len zmenší. `route.spec` „level 4“: bot `sail()` vyberá dráhu najďalej od kameňov, vírov
  a bobrov pred sebou, skáče cez kmene vo svojej dráhe a mňauká na bobry; prejde všetkých 6 úsekov bez nárazu. Návrh
  trasy je skript (`level4.json` je jeho výstup).
  Playtest (2026-11-25): bobry boli vidno neskoro → kreslené 1,6× väčšie (aj ich hitbox 38×18 px), pribudol prvý bobor
  skôr, medzi kmeňmi (z 2560), 43 pierok = 97 bodov. Nový úvod: lodička je priviazaná k stĺpiku s lampášom pri móle na
  brehu jazera, po 1,3 s povraz praskne (zvuk `snap`, udalosť `boat:cast-off`), uvoľnený koniec švihne späť k stĺpiku
  a lodička sa za 1,4 s rozbehne (`castOffFactor()`); kým je priviazaná, neriadi sa. Ladenie `RIVER.CAST_OFF`, test API
  `river.moored`, `castingOff`. Inak playtest v poriadku; detaily jednotlivých úrovní doladíme po dokončení hry (backlog).
  Ďalší playtest (2026-11-25): bobry plávajú o tretinu rýchlejšie (73 px/s) a sú pod vodou 3,2 s (mňauknutie na plný
  dosah vždy stačí, aby lodička prešla, kým sa vynorí); víry ťahajú silnejšie a z väčšej diaľky (150 px/s, polomer
  105 px; kormidlovanie 160 px/s z nich stále vyvezie, pri oku už len tesne). Vyskúšané tri iné lodičky (veslica,
  plachetnica, kanoe) — ostáva pôvodná; jej lampáš bliká ako plamienok (`RIVER.LANTERN`: nový jas každých 80 ms medzi
  0,45 a 1, jemná žiara okolo, test API `river.lantern`).

### Fáza C2 — živé brehy (pridané po playteste 2026-11-25)

Zvieratká sú len ozdoba (lodičke nič neurobia) a sú pevne zapísané v trase levelu, takže každá plavba je rovnaká.

- [x] **8b. Hustý les** — pri vode ostane voľný pruh s trstinou a krami, za ním súvislý les v dvoch-troch radoch
  (stromy hustejšie a väčšie ďalej od vody), aby brehy pôsobili ako les, nie ako park.
  Test: viac stromov na brehoch, FPS ~60.
  Stav: pri vode pruh s trstinou, krami a občas listnatým stromčekom (do 30 px od vody), za ním 3 rady lesa
  (`RIVER.FOREST`: 52, 96 a 148 px od vody, strom každých 46 px, posunuté rady, vonkajšie väčšie 1,15× a 1,3× a za
  vnútornými). `forestTree()` (hash, rovnaké pri každej plavbe, unit test). Na obrazovke ~380 obrázkov brehov, FPS 60.
- [x] **8c. Ježkovia na brehu** — rámec pre zvieratká na brehu (`{ type: "shore", animal, side, z }` v trase): keď sa
  lodička priblíži, zvieratko vybehne z lesa k vode, niečo spraví a vráti sa. Ježko pribehne, oňuchá vodu, zvinie sa
  a odkotúľa späť. Logika v `src/core/` (unit testy).
  Test: zvieratko sa objaví pri priblížení, dobehne k vode a odíde; lodičke neublíži.
  Stav: `src/core/shore.ts` `ShoreVisit` (skrytý → beží k vode → pri vode → späť do lesa → preč; ak sa lodička po náraze
  vráti pred neho, začne odznova). Vybehne 3,3 s plavby pred príchodom lodičky (aj pod vodopádom), takže je pri vode, keď
  lodička prechádza. Ježko (sprite z levelu 1, 1,8×) dobehne k vode tvárou k nej, oňuchá ju (poskakuje, zvuk `sniff`,
  udalosť `shore:act`), zvinie sa a odkotúľa späť. Na trase 7 ježkov, striedavo na ľavom a pravom brehu. Test API
  `river.shore`. Ladenie `RIVER.SHORE.HEDGEHOG`.
- [x] **8d. Bobry na brehu a srnka** — bobor vyjde k vode, chvíľu hryzie konár a skočí do vody; srnka pribehne,
  napije sa a odskáče. Vlastné sprity a zvuky.
  Stav: `tools/river.mjs`: bobor na brehu (chôdza 2 snímky, sedí a hryzie konár 2 snímky s trieskami, skok) a srnka
  (chôdza 2 snímky, pije, skok). Bobor sa nevracia do lesa, ale oblúkom skočí do vody (`LEAVE_TO` pod 0, udalosť
  `shore:splash`, zvuk ponoru); srnka príde z hlbšieho lesa, pije (zvuk `drink`) a odskáče späť. Zvuk `gnaw` pri
  hryzení. Na trase 4 bobry na brehu a 4 srnky (spolu so 7 ježkami 15 zvieratiek). Ladenie `RIVER.SHORE.BEAVER`,
  `RIVER.SHORE.DEER`.
- [x] **8e. Sova a svetlušky** — sova na konári pri brehu otočí hlavu za lodičkou a zahúka; nad brehmi blikajú
  svetlušky (častejšie v tichých úsekoch).
  Stav: sova na zlomenom pníku pri vode (`tools/river.mjs`: pozerá na lodičku, hlava doľava, doprava, žmurknutie,
  húkanie). Keď je lodička 320 px od nej, raz zahúka (`hoot`, udalosť `owl:hoot`); keď ide okolo, otočí hlavu k rieke
  (`owlLook()`, unit test), občas žmurkne. Na trase 4 sovy. Svetlušky nad oboma brehmi (`RIVER.FIREFLIES`): miesto
  každých 34 px, v tichých úsekoch (žiadny kameň, kmeň, vír ani bobor do 220 px) 75 % šanca, inde 30 %; každá sa vznáša
  a bliká vlastným rytmom, so žiarou. FPS 60. Test API `river.owls`, `river.fireflies`.

### Fáza D — záver

- [x] **9. Finálna kontrola M6** — všetky testy, FPS ~60 vo všetkých štyroch leveloch (so zapojenou nabíjačkou),
  reštart 10× v leveli 4, playtest celej hry, aktualizácia dokumentov.
  Stav (2026-11-26): unit testy (123) a všetky e2e testy (216) prechádzajú, build je v poriadku. `performance.spec` meria
  FPS aj v plavbe (> 55 vo všetkých štyroch leveloch, so zapojenou nabíjačkou). `levels.spec`: reštart plavby z výsledkov
  10× (pierko, klbko, mňau na bobra, náraz, ježko, sova, vodopád, mólo) dáva vždy rovnaký začiatok — lodička priviazaná,
  bobry, zvieratká a sovy ako na začiatku, žiadne úniky poslucháčov. Bot `route.spec` preplaví celý level 4 bez nárazu.
  README opisuje štyri levely a ovládanie lodičky. Playtest celej hry v poriadku; M6 uzavretý 2026-11-26.

### Predvolené rozhodnutia M6 (zmeníme, ak pri playteste nebudú sedieť)

- Rieka je rovná, bez zákrut (zákruty → backlog); lodička ide stálou rýchlosťou (bez brzdy a zrýchlenia).
- Je noc za mesiaca — nadväzuje na súmrak levelu 3.
- Pazúriky sa na lodičke nepoužívajú; mňau áno (na bobra).
- Klbko funguje ako doteraz: veľká mačka pri náraze len zmenší.
- Zlatá rybička v leveli 4 nie je (zostáva v leveli 2 a 3).
- Po leveli 4 sa ukáže záverečná obrazovka, kým nepríde ďalší level; chalúpka ostáva v backlogu.

## Milestone 7 — „Svitanie“

> Stav: **HOTOVÉ** (2026-12-04), schválené 2026-11-26. Rozsah: [ADR 0013](decisions/0013-rozsah-m7.md).

Posledný level: mačka vystúpi z lodičky pri móle a lesom za svitania dôjde domov k chalúpke. Svitanie postupuje — na
začiatku je ešte modrá tma, pri chalúpke vychádza slnko. Novým prvkom je skrývanie v kríkoch a sova strážkyňa, ktorá
strieži zem pod sebou. V leveli je zlatá rybička za balvanom, ktorý treba rozbiť pazúrikmi. Hra končí scénou pri
chalúpke a obrazovkou „Mačka je doma!“. Postup ako doteraz: po každom kroku testy, screenshot a tvoj playtest.

### Fáza A — vzhľad svitania

- [x] **1. Postupujúce svitanie** — vlastná obloha (`tools/parallax.mjs`: predúsvitná modrá → ružová → zlatá, slnko,
  ktoré stúpa nad obzor) a lesné vrstvy z levelu 1 tónované podľa postupu levelom (poloha kamery 0 → 1): na začiatku
  modrosivé, na konci teplé. Prechod plynulý, bez skokov. Level 5 dostane zástupnú mapu (greybox), aby sa dal spustiť.
  Test: farba oblohy a tónovanie vrstiev sa menia s postupom, na začiatku a na konci sú tie zo zadania.
  Stav: `tools/parallax.mjs`: `dawn-sky-night` (nočná modrá, bledne k obzoru, posledné hviezdy, zapadajúci tenký mesiac)
  a `dawn-sky-day` (bledomodrá → broskyňová → zlatá pri obzore, ružovo nasvietené oblaky), obe s líniou stromov, a
  slnko `dawn-sun`. `DAWN_PARALLAX`: denná obloha sa podľa postupu prelína cez nočnú (`fadeIn`), lesné vrstvy z levelu 1
  idú od studenej modrosivej k teplej (`tint` → `tintTo`, aj výplň pod vzdialenou vrstvou), slnko vychádza spoza
  stromov od 20 % levelu (`sun`). Postup = posun kamery cez level (`src/core/dawn.ts`, unit testy), takže pri návrate na
  checkpoint sa vráti aj obloha. Level 5 je zatiaľ greybox (120 stĺpcov, jama, checkpoint, cieľ) s trávou z levelu 1
  a lesnou hudbou; plavba už nie je posledný level. Test API `dawn` (postup, poloha slnka), `parallax[].tint`, `alpha`.
  Vzhľad: čaká na playtest.
- [x] **2. Terén a plošiny za svitania** — nový štýl v `tools/tiles.mjs`: rosná tráva a teplá hlina (svetlejšia ako
  v leveli 3), varianty; vlastný vzhľad prepadávacích plošín.
  Stav: štýl `dawn` v `tools/tiles.mjs` = tráva z levelu 1 prefarbená do rána: svieža rosná tráva so slnkom ožiarenými
  špičkami, teplá červenohnedá hlina (svetlejšia ako v leveli 3), teplosivé kamene, biele sedmokrásky a broskyňové kvety;
  prepadávacie plošiny `crumble-dawn` = dosky z medovo-teplého dreva. Level 5 ich používa. Vzhľad: čaká na playtest.
- [x] **3. Ranná hudba** — nová slučka v `tools/music.mjs`: pokojná, prebúdzajúca sa (spev vtákov, melódia, ktorá
  stúpa); prelínanie z plavby.
  Stav: `dawn.wav` v `tools/music.mjs`: 10 taktov, 84 BPM (~29 s), G dur (G–Em–C–D): mäkké akordy, ktoré sa nadúvajú,
  melódia, ktorá každé dva takty vystúpi o kúsok vyššie (vychádzajúce slnko), ľahký brnkaný bas a spev vtákov (stúpajúce
  čvirikanie a trilky, ku koncu slučky ich pribúda). Z plavby sa prelne. Kvalita: čaká na playtest.

### Fáza B — kríky a sova strážkyňa

> Po playteste kroku 8 zrušené (krok 8a): sovy bežiacu mačku nikdy netrafia a kríky nič neprinášajú. Sova sa vracia
> ako záverečný boss (krok 8b).

- [x] **4. Skrývanie v kríkoch** — Tiled obdĺžnik `bush` (hustý ker v popredí). V kríku ↓ mačku schová: prikrčí sa,
  ker ju prekryje (trochu priehľadný, aby bolo vidno, kde je), nehýbe sa; šípka do strany alebo skok ju vyvedie von.
  Vlastná grafika kríka (zašuchoce, keď do neho mačka vojde). Logika v `src/core/` (unit testy).
  Test: v kríku ↓ = skrytá, pohybom von; mimo kríka ↓ nič nerobí.
  Stav: Tiled obdĺžnik `bush` (spodná hrana = zem), `src/entities/Bush.ts` kreslí krík (`tools/dawn.mjs`: hustý ker
  s rosou, nasvietený ranným slnkom) pred mačkou. `src/core/hide.ts`: `bushAt()` (stred mačky aspoň 6 px vnútri, nohy
  pri zemi kríka) a `hideStep()` (unit testy). ↓ na zemi v kríku = skrytá: prikrčí sa (širšia a nižšia), nehýbe sa,
  môže mňaukať; šípka do strany, skok alebo zem pod nohami preč ju vyvedú von (skok pokračuje ako skok). Krík je pri
  prechode trochu priehľadný (0,85), pri skrytej mačke viac (0,5), aby bolo vidno, kde je; pri skrytí a vylezení
  zašuchoce (`rustle`, udalosti `player:hide` / `player:unhide`). Vstup ↓ má teraz aj hranu (`downPressed`). Zástupná
  mapa levelu 5 má dva kríky. Test API `player.hidden`, `bushes`; `tests/e2e/hide.spec.ts`.
- [x] **5. Sova strážkyňa** — Tiled bod `watchOwl` (kde sedí na konári, konárik si kreslí sama). Pozerá striedavo doľava
  a doprava; pred otočením hlavy sa ohlási (žmurkne, štuchne hlavou). Pod sebou osvetľuje kúsok zeme v smere pohľadu
  (svetlý kužeľ ako zorné pole). Ak je mačka v kuželi a nie je skrytá, zahúka a strmhlav zlietne oblúkom na miesto,
  kde mačka bola (zásah), a vráti sa. Mňauknutie ju vyplaší späť na konár (chvíľu neškodná), pazúriky nedosiahnu.
  Nový sprite z boku (sedí, otočená, letí, vystrašená), zvuky. Logika v `src/core/` (unit testy).
  Test: vidí mačku v kuželi a zlietne; skrytú v kríku nevidí; mňauknutie ju vyplaší; otáča sa v rytme.
  Stav: Tiled bod `watchOwl` (nohy na konáriku, vlastnosť `facing` left/right = kam pozerá najprv). `src/core/watchOwl.ts`
  (`OwlWatch`, `inSight()`, unit testy): otočí hlavu každých 2,6 s, posledných 0,65 s pred otočením varuje (kužeľ bliká, sova
  sa pozrie na nás); stráži zem 10–120 px pred sebou a do 150 px pod sebou. Mačku tam (nie skrytú v kríku) zbadá: zahúka,
  kužeľ zoranžovie, po 0,38 s strmhlav zlietne oblúkom (ako netopier, 1 s, zvuk `screech`), potom 0,9 s odpočíva.
  Svetlý kužeľ (`WATCH_OWL.CONE`) je za terénom, takže svieti len vzduch nad zemou. Mňauknutie ju pošle späť na konár,
  na chvíľu neškodnú — sovu zasiahne aj o 40 px vyššie/nižšie ako iných nepriateľov, aby sa dala vyplašiť skôr, ako
  udrie; pazúriky na ňu nedosiahnu. Sprite z boku (`tools/dawn.mjs`: sedí, otáča hlavu, zbadá, letí 2 snímky,
  vyplašená), konárik z netopiera. Sovy sú v poli nepriateľov po netopieroch (`owlIndex()` v landmarks). Zástupná mapa
  má sovu nad prvým kríkom. `tests/e2e/watchOwl.spec.ts`. Pocit: čaká na playtest.

### Fáza C — rybička, chalúpka a level

- [x] **6. Balvan s puklinou** — nový spôsob skrytia tajnej miestnosti: balvan, ktorý po troch úderoch pazúrikmi praskne
  (každý úder viac puklín, triesky, zvuk) a za ním je miestnosť so zlatou rybičkou.
  Test: tri údery balvan rozbijú, za ním je rybička; po smrti ostane rozbitý.
  Stav: Tiled obdĺžnik `boulder` → `src/entities/Boulder.ts` (pevný, mačka ním neprejde ani ho nepreskočí, keď je
  nad ním múrik). Prvý snímok už ukazuje tenkú prasklinu (nápoveda); každý úder pazúrikmi ju rozšíri (zatrasie sa, zvuk
  `crack`), tretí ho rozbije na kúsky (zvuk `shatter`, udalosti `boulder:hit` / `boulder:break`). Rozbitý ostane aj
  po smrti, až do reštartu levelu. Za ním je tajná miestnosť z falošnej skaly (ako v jaskyni) bez vlastnej prasklinky
  a prachu (nová vlastnosť `hint` = false v Tiled), takže rybičku vidno až po vstupe dnu. Kresba balvanu (3 štádiá)
  v `tools/dawn.mjs`. Zástupná mapa: múrik 90–97 s balvanom a miestnosťou. Test API `boulders`;
  `tests/e2e/boulder.spec.ts`.
- [x] **7. Chalúpka a koniec hry** — na konci levelu chalúpka so svietiacim oknom, dymom z komína a plôtikom (vlastná
  grafika). Mačka dobehne k dverám: ovládanie sa vypne, mačka prejde k dverám, tie sa otvoria (svetlo zvnútra), vojde dnu,
  dvere sa zatvoria. Potom obrazovka „Mačka je doma!“ so súhrnom celej cesty (pierka spolu, zlaté rybičky nájdené /
  všetky, čas) a krátke titulky; Enter = úvodná obrazovka. Riadok „cieľ“ na úvodnej obrazovke doplnený (backlog).
  Test: dvere ukončia level scénou, záverečná obrazovka ukáže súhrn, Enter vráti na úvod.
  Stav: chalúpka (zrubová, červená strecha, komín s dymom, svietiace okno s kvetináčom, dvere zatvorené / otvorené so
  svetlom) a plôtik v `tools/dawn.mjs` → `src/entities/Cottage.ts`; level s `home: true` (level 5) ju postaví dverami na
  stred cieľa. Dotyk cieľa: `Homecoming` (`src/core/homecoming.ts`, čisté, unit test) — mačka sama dôjde k dverám
  (klávesy nič nerobia, nič jej neublíži), dvere sa otvoria (zvuk `door`), mačka zmizne vo svetle, dvere sa zavrú
  (`door-shut`), stmavne a nasleduje nová scéna `Ending`: chalúpka za svitania s mačkou v okne, „Mačka je doma!“,
  súhrn celej cesty (pierka behu / všetky v hre, zlaté rybičky nájdené / všetky, životy, čas cesty — nové
  `state.runTimeMs`), po 7 s titulky; Enter/Esc = úvodná obrazovka. Súčty všetkých levelov počíta
  `src/core/journey.ts` (unit test) z máp a trasy rieky. Riadok „cieľ“ na úvode: „priveď mačku domov“. Cieľ v zástupnej
  mape posunutý na stĺpec 112, aby sa chalúpka s plôtikom zmestila. Test API `home`, `ending`, `totalTimeMs`;
  `tests/e2e/home.spec.ts`, `levels.spec.ts` (po poslednom leveli už nie je výsledková obrazovka).
- [x] **8. Level 5 „Svitanie“ (prvá verzia)** — ~200 stĺpcov, začína pri móle (lodička uviazaná pri brehu), 4–5
  checkpointov, pierka (~80–90 bodov), klbko, starí nepriatelia, kríky a sovy strážkyne, balvan s rybičkou, pohyblivé
  a prepadávacie plošiny, na konci kopček s chalúpkou.
  Stav: hotové (2026-11-26): 200 stĺpcov, mólo s lodičkou (`exit-jetty.png` z `tools/exit.mjs`, nová voľba
  `entrance.at: 'mapStart'`), výťah na útes, tri prepadávacie dosky, balvan s rybičkou v kopčeku, plošina cez jamu,
  kopec s chalúpkou, 5 sov a 6 kríkov, 89 bodov v pierkach. Playtest: **sovy ako mechanika nefungujú** — mačku, ktorá
  stále beží, nikdy netrafia, a kríky tak nič neprinášajú. Rozhodnutie (ADR 0013, zmena): sovy strážkyne aj kríky
  zmiznú, sova sa vráti ako záverečný boss (kroky 8a–8c).
- [x] **8a. Preč so sovami strážkyňami a kríkmi** — kód (`WatchOwl`, `Bush`, `src/core/watchOwl.ts`, `hide.ts`, stav
  „skrytá“ mačky, hrana ↓), konštanty, udalosti, zvuky šuchotu, grafika kríka, testy. Sprite sovy z boku ostane pre bossa.
  Test: všetky testy prejdú bez nich; v leveli 5 nie sú sovy ani kríky.
  Stav: odstránené (`WatchOwl`, `Bush`, `watchOwl.ts`, `hide.ts`, `hidden`, `downPressed`, `BUSH`, `WATCH_OWL`,
  udalosti `player:hide/unhide`, `owl:swoop`, `rustle.wav`, `bush.png`, `hide.spec`, `watchOwl.spec` a ich unit testy).
  Sprite sovy z boku ostal (`ASSETS.OWL`) a dostal dve snímky pre bossa.
- [x] **8b. Sova — boss pred chalúpkou** — Tiled obdĺžnik `arena` (široký ako obrazovka) s bodom `owlBoss`. Keď mačka
  vojde do arény, kamera sa zastaví a po stranách sú neviditeľné steny (mačka nemôže odísť). Sova krúži vysoko, potom
  zastane nad mačkou, zahúka a na zemi sa ukáže značka, kam zletí; strmhlav zletí na to miesto (dotyk zraní, veľká mačka
  sa len zmenší). Po zlete zasekne pazúry do zeme a chvíľu je zraniteľná — pazúriky ju zrania (zatrasie sa, zabliká,
  vyletí hore, chvíľu nezraniteľná). Tri životy (v HUD tri ikony sovy). Po každom zásahu kratšia pauza medzi útokmi,
  s posledným životom dva zlety po sebe. Po treťom zásahu odletí, steny zmiznú a cesta k chalúpke je voľná.
  Mňauknutie na bossa neúčinkuje. Smrť v súboji: mačka na checkpointe pred arénou, sova znova s troma životmi.
  Logika v `src/core/` (unit testy), vlastné snímky sovy (zaseknutá, zranená) v `tools/dawn.mjs`, zvuky.
  Test: vstup zamkne obrazovku, zlet zraní mačku na značke, uhnutá mačka ju pazúrikmi zasiahne, tri zásahy = odlet
  a voľná cesta, smrť vráti bossa na začiatok.
  Stav: `src/core/owlBoss.ts` (čakanie → krúženie → mierenie nad mačku → značka a húknutie → strmhlavý zlet → zaseknutá
  / odraz hore; zranená; útek), unit testy; `src/entities/OwlBoss.ts` (sova z boku × 2, pulzujúca oranžová značka na
  zemi). Vstup 3 dlaždice do arény: kamera sa plynulo presunie na arénu a zamkne, neviditeľné steny po stranách. Kým je
  sova zaseknutá (1,6 s), má nad hlavou hviezdičky a pazúriky ju zrania; zranená bliká a vyletí hore. Krúženie pred
  útokom 1,6 / 1,1 / 0,7 s podľa životov, s posledným dva zlety (prvý sa odrazí rovno do ďalšieho mierenia). Životy sovy
  v HUD (tri sovičky hore v strede). Zvuky: húknutie pri značke, škrek pri zlete, dunenie pri dopade, vyplašenie pri
  zásahu; pri dopade hrudy hliny a trasenie, pri zásahu pierka. Po treťom zásahu odletí, steny zmiznú, kamera sa
  odomkne. Hudba: počas súboja napätá slučka „Temný les“ (`boss.wav` z `tools/music.mjs`, 112 BPM, d mol s temným
  poltónom D–Es: pulzujúci ostinato bas, kopák ako tlkot srdca, vysoké chvenie; vybraná z troch návrhov), na začiatku
  sa do nej ranná hudba prelne a po súboji (výhra aj smrť mačky) sa vráti. Smrť v súboji: sova znova s troma životmi, aréna otvorená, kým mačka znova nevojde. `tests/e2e/boss.spec.ts`
  (päť testov). Pocit a obtiažnosť: čaká na playtest.
- [x] **8c. Level 5 bez sov, s arénou** — miesta po sovách doplnené starými nepriateľmi (ježkovia, vrany, hadíky);
  pred chalúpkou aréna (~30 stĺpcov) s plošinkami v rôznych výškach, checkpoint tesne pred ňou; pierka okolo 80–90 bodov.
  Test: `route.spec` prejde level 5 po úsekoch vrátane súboja so sovou. Férovosť a obtiažnosť: playtest.
  Stav: level má 230 stĺpcov. Namiesto sov: ježko na brehu (20–28), vrana hore-dolu medzi jamou a výťahom (58), ježko pred
  balvanom (93–97), vrana nad ježkom v úseku E (164–171). Aréna 180–209 (plošinky vľavo a vpravo vo výške 12, vysoká
  v strede vo výške 9 so strieborným pierkom), za ňou schod 210–212 a kopec s chalúpkou (cieľ 221–223). Checkpoint 177
  tesne pred arénou. 44 pierok, 90 bodov. `route.spec` „level 5“ (šesť testov, posledný bojuje so sovou a dôjde domov).

### Fáza D — záver

- [x] **9. Finálna kontrola M7** — všetky testy, FPS ~60 vo všetkých piatich leveloch, reštart 10× v leveli 5, playtest
  celej hry od úvodnej obrazovky po „Mačka je doma!“, README a dokumenty.
  Stav: hotové (2026-12-04). Unit 135/135, e2e 238/238, build OK. Nové testy: FPS v leveli 5 aj počas súboja so sovou
  (`performance.spec`), reštart levelu 5 10× cez game over (`levels.spec`: rozbitý balvan, nájdená rybička, klbko,
  pierko a zasiahnutá sova — po reštarte všetko ako na začiatku, bez únikov listenerov). Playtest celej hry: v poriadku,
  drobnosti na doladenie neskôr (backlog „Doladenie detailov úrovní“). README opisuje všetkých päť levelov a koniec hry.

### Predvolené rozhodnutia M7 (zmeníme, ak pri playteste nebudú sedieť)

- Level 5 je posledný; po ňom už nie je „Hra dokončená“, ale záverečná scéna a „Mačka je doma!“.
- Sova je len v leveli 5, ako záverečný boss; ostatné levely sa nemenia.
- Súboj so sovou: aréna široká ako obrazovka s pevnými plošinkami v rôznych výškach, životy sovy ako tri ikony v HUD,
  mňauknutie na ňu neúčinkuje, zlet ohlási húknutie a značka na zemi.
- Svitanie závisí od polohy v leveli (nie od času), takže pri návrate na checkpoint sa nebo vráti tiež.

## Milestone 8 — „Úvodná obrazovka“

> Stav: **HOTOVÉ** (2026-12-04), schválené 2026-12-04. Rozsah: [ADR 0014](decisions/0014-rozsah-m8.md).

Úvodná obrazovka sa vyčistí: namiesto textu ovládania jednoduché menu (Hrať / Pokračovať, Ovládanie, Nastavenia),
ovládanie a nastavenia na vlastných obrazovkách a pozadie, ktoré sa prelína cez všetky plošinové levely. Postup ako
doteraz: po každom kroku testy, screenshot a tvoj playtest.

### Fáza A — menu

- [x] **1. Hlavné menu** — pod názvom „Lost Cat“ tri položky: **Hrať** (alebo **Pokračovať**, keď je odomknutý ďalší
  level) s výberom levelu ← → priamo v riadku ako dnes, **Ovládanie**, **Nastavenia**. ↑ ↓ vyberá (zvýraznenie
  a malý ukazovateľ pri vybranej položke, krátky zvuk), Enter potvrdí. Panel s ovládaním z úvodu zmizne. Logika menu
  (vybraná položka, cyklenie, podobrazovky, návrat Esc) v `src/core/menu.ts` (unit testy).
  Test: ↑ ↓ mení položku, Enter na Hrať spustí vybraný level, ← → mení level len na riadku Hrať, Enter na ostatných
  otvorí podobrazovku a Esc ju zavrie.
  Stav: pod názvom **Hrať** (alebo **Pokračovať**) s riadkom levelu, **Ovládanie** a **Nastavenia**; vybraná položka
  je žltá a pred ňou bliká hlávka mačky, ostatné sú stlmené. ↑ ↓ (aj W / S) vyberá dookola, ← → mení level len na riadku
  Hrať (šípky pri leveli sa ukážu len vtedy), Enter potvrdí; dole nápoveda „šípky = výber, Enter = potvrdiť“. Ovládanie
  a Nastavenia sú vlastné obrazovky na tmavom paneli nad pozadím (názov hore, „Esc = späť“ dole; Enter alebo Esc =
  späť do menu na tú istú položku). Ovládanie zatiaľ ukazuje doterajšie riadky (krok 2 ho prerobí), Nastavenia len
  oznam, čo pribudne (krok 3). Esc v hlavnom menu nerobí nič. Klávesy stlačené v tom istom snímku sa rátajú všetky, po
  poradí (← a Enter naraz = vyber level a spusti). Nové zvuky `menu-move` (krátke pípnutie) a `menu-select` (dve
  stúpajúce noty) z `tools/sfx.mjs`, udalosti `menu:move` / `menu:select`. Logika `TitleMenu` v `src/core/menu.ts`
  (unit testy), test API `title.menu`; `tests/e2e/title.spec.ts`. Vzhľad: čaká na playtest.
- [x] **2. Ovládanie** — vlastná obrazovka nad tým istým pozadím: skupiny **pohyb** (beh, skok, šplhanie), **schopnosti**
  (mňau, pazúriky), **na lodičke** (kormidlo, skok, mňau), **ostatné** (pauza, hudba) a jedna veta o cieli hry. Pri
  skoku, mňaukaní, pazúrikoch a šplhaní malá animovaná mačka. Esc alebo Enter = späť do menu.
  Test: obrazovka sa otvorí z menu, ukáže všetky skupiny, Esc vráti do menu na tú istú položku.
  Stav: celoobrazovkový tmavý panel (názov hry, menu aj bežiaca mačka sa pri otvorenej obrazovke schovajú), nadpis
  „Ovládanie“, „Esc = späť“ vpravo hore. Skupiny žltým: **pohyb** (beh, skok, šplhanie), **schopnosti** (mňau, pazúriky),
  **na lodičke:**, **ostatné:**, **cieľ:**. Pri behu, skoku, šplhaní, mňaukaní a pazúrikoch malá mačka: beží, poskakuje,
  šplhá, raz za čas mňaukne a švihne pazúrikmi (pazúriky o chvíľu po mňauknutí). Riadky a časovanie v `TITLE.CONTROLS` /
  `TITLE.TEXT.CONTROLS`. Test API `title.screenLines`. Nastavenia zatiaľ len s oznamom (krok 3). Vzhľad: čaká na playtest.
- [x] **3. Nastavenia** — **Hudba** a **Zvuky**: hlasitosť 0–100 % po 10 % (← →), zmena počuť hneď (hudba stíši /
  zosilnie, pri zvukoch zaznie ukážka). **Vymazať postup**: Enter → otázka „Naozaj?“ (Áno / Nie); áno zmaže odomknuté
  levely a nájdené zlaté rybičky, nastavenia zvuku ostanú. **Späť**. Nastavenia sa ukladajú v prehliadači
  (`src/core/settings.ts`, čisté, úložisko podané zvonka ako pri postupe; unit testy) a čítajú pri štarte hry. `Music`
  a `Audio` násobia hlasitosť nastavením; kláves M ďalej vypína hudbu.
  Test: zmena hlasitosti sa prejaví v stave hudby a zvukov a prežije znovunačítanie stránky; vymazanie postupu
  vráti úvod na level 1 a zlaté rybičky na 0; „Nie“ nič nezmaže.
  Stav: riadky **hudba** a **zvuky** (pruh z 10 políčok a percentá), **vymazať postup**, **späť** (malými písmenami ako
  riadky Ovládania — veľké „Z“ v tomto písme vyzerá ako „2“). ↑ ↓ vyberá dookola, ← → mení hlasitosť po 10 %: hudba sa
  stíši hneď, pri zvukoch zaznie kliknutie už novou hlasitosťou. Vymazať postup: otázka „Naozaj vymazať postup?“
  (odomknuté levely aj nájdené zlaté rybičky), **Áno** / **Nie** šípkami, na začiatku Nie; Áno vymaže a ukáže „Postup je
  vymazaný.“, úvod sa vráti na level 1. Esc počas otázky ju len zruší, inak vráti do menu. Nastavenia sa ukladajú pod
  `SETTINGS.STORAGE_KEY` a načítajú v `Preload`; `src/core/settings.ts` (čisté, unit testy) drží `playerSettings`,
  `Music` a `SoundEffects` nimi násobia hlasitosť. Kláves M ďalej vypína hudbu. Test API `settings`,
  `title.settings`; `tests/e2e/title.spec.ts`. Vzhľad a pocit: čaká na playtest.

### Fáza B — pozadie

- [x] **4. Prelínanie levelov na pozadí** — les → jaskyňa → les za súmraku → svitanie → les…: každé pozadie pár sekúnd,
  potom plynulé prelínanie (parallax vrstvy, farba oblohy aj pás terénu pod mačkou; svitanie v plnom slnku). Plavba po
  rieke vynechaná. Prelínanie beží samo, nezávisle od výberu levelu, aj na podobrazovkách. Hudba sa nemení.
  Test: pozadie sa po čase zmení na ďalší level a po poslednom sa vráti na les; FPS na úvode ~60.
  Stav: les → jaskyňa → les za súmraku → svitanie → les…, každé 8 s, posledných 1,5 s plynulé prelínanie (vyhladené).
  Úvod drží pozadie a pás terénu každého plošinového levelu; nové pozadie sa kreslí nad staré a pomaly sa zjaví, aj s
  vlastnou farbou oblohy (`Parallax` má na to voľbu `ownSky`, `setDepthBase()` a `setOpacity()`), ostatné sa nekreslia.
  Pás zeme pod mačkou má dlaždice daného levelu. Svitanie je ukázané tesne pred plným východom (postup 0,75), aby slnko
  nesedelo za názvom hry. Beží samo, nezávisle od výberu levelu, aj pod obrazovkami Ovládanie a Nastavenia. Časovanie
  `backdropAt()` v `src/core/backdrop.ts` (unit testy), `TITLE.BACKDROP`; test API `title.backdrop`. FPS na úvode 60
  (nový test v `performance.spec`). Vzhľad: čaká na playtest.

- [x] **4b. Čitateľné číslice** (po playteste) — v písme Pixelify Sans vyzerá „5“ ako „S“, „0“ ako „O“ a „2“ ako „Z“.
  Porovnaných 7 iných voľných pixelových písiem: žiadne nemá celú slovenčinu, preto Pixelify ostáva. Nové vlastné
  číslice 0–9 v jeho mriežke 5 × 7 (`tools/digits.mjs` → `fonts/LostCatDigits.otf`; nové 5 s rovnou vrchnou čiarou,
  2 so šikmou čiarou, 0 s bodkou, zvyšok podľa Pixelify), hra ich berie len pre číslice. Vybraná verzia B z troch.

### Fáza C — záver

- [x] **5. Finálna kontrola M8** — všetky testy, FPS ~60 na úvode aj v leveloch, prechody úvod ↔ level 10× bez únikov
  listenerov, playtest menu a nastavení, README (ovládanie, nastavenia) a dokumenty.
  Stav: hotové (2026-12-04). Typecheck, unit testy 156/156 a build OK. Celá e2e sada naposledy v kroku 3 (244/245, jediné
  zlyhanie hadíka samostatne prešlo 3×); po krokoch 4 a 4b bežali len dotknuté testy (úvod, FPS na úvode 60, štart hry,
  záverečná obrazovka). Finálnu e2e sadu sme podľa dohody vynechali — hru si prešiel celú v playteste, všetko fungovalo.
  README opisuje menu, ovládanie a nastavenia.

### Predvolené rozhodnutia M8 (zmeníme, ak pri playteste nebudú sedieť)

- Menu ovláda len klávesnica; Esc v hlavnom menu nerobí nič.
- Hlasitosti začínajú na 100 % (dnešná hlasitosť), krok 10 %; 0 % = ticho.
- Vymazanie postupu nemaže nastavenia zvuku ani nevypína hudbu.
- Každé pozadie na úvode ~8 s, prelínanie ~1,5 s; úvod začína lesom (level 1).

## Milestone 9 — „Na mobile“

> Stav: **HOTOVÉ** (2026-12-04), schválené 2026-12-04. Rozsah: [ADR 0015](decisions/0015-rozsah-m9.md). Nasadené na
> https://lost-cat-game.vercel.app/. Playtest na skutočnom telefóne sa urobí neskôr (pripomienky pôjdu do backlogu / M10).

Hra sa dá hrať aj na mobile (na šírku, dotykové tlačidlá, menu ťukaním) a je pripravená na verejný hosting zadarmo.
Tým je hotová prvá jednoduchá verzia hry od začiatku po koniec. Postup ako doteraz: po každom kroku dotknuté testy,
screenshot (emulovaný telefón) a tvoj playtest; na konci aj na skutočnom telefóne.

### Fáza A — dotykové ovládanie

- [x] **1. Dotykové tlačidlá v leveli** — nová scéna nad hrou: vľavo dole polopriesvitný krížový ovládač (do strán beh,
  hore a dolu šplhanie, šikmé smery tiež), vpravo dole tlačidlá **skok** (najväčšie), **mňau** a **pazúriky**, vpravo hore
  **pauza**. Viac prstov naraz (beh + skok + mňau). Stlačené tlačidlo sa rozsvieti. Tlačidlá zapisujú tie isté akcie ako
  klávesy (podržanie aj stlačenie), takže skok podržaním vyššie, coyote time aj buffer fungujú rovnako. Rozloženie
  a zásahy (ktorý prst je na ktorom tlačidle) v `src/core/touch.ts` (unit testy). Tlačidlá sa zatiaľ ukazujú na
  dotykových zariadeniach automaticky.
  Test (emulovaný telefón, simulovaný dotyk): kríž pohne mačkou, skok skočí (podržaný vyššie), mňau a pazúriky
  zaúčinkujú, beh a skok naraz, pauza otvorí pauzu; na počítači tlačidlá nie sú.
  Stav: scéna `Touch` beží od štartu nad všetkými ostatnými (spúšťa ju Preload) a tlačidlá ukáže na dotykovom zariadení,
  keď sa hrá level; počas pauzy len tlačidlo pauzy (na pokračovanie). Kríž: priesvitný kruh so štyrmi ramenami
  a šípkami, stlačené rameno sa rozsvieti; 8 smerov (šikmo dve klávesy); prst, ktorý dopadol na kríž, ním riadi, aj keď
  z neho skĺzne. Tlačidlá: skok (šípka hore, najväčšie), mňau (hlávka mačky), pazúriky (tri čiarky), pauza (dve čiarky).
  Zapisujú do `touchHeld` v `Input` (zlúčené s klávesnicou), takže skok podržaním vyššie aj coyote/buffer fungujú
  rovnako. Rozdiel oproti klávesnici: hore na kríži len šplhá, neskáče (na klávesnici ↑ aj skáče), aby palec
  posúvajúci sa šikmo hore nespôsobil skok. Logika v `src/core/touch.ts` (unit testy), rozloženie `TOUCH` v konštantách;
  test API `touch`; `tests/e2e/touch.spec.ts` (emulovaný telefón 844 × 390, prsty cez CDP). Zatiaľ ostáva: nápoveda
  „X mňau“ v HUD (krok 3), čierne pruhy po stranách na širokých telefónoch (krok 4). Pocit: čaká na playtest.
- [x] **2. Plavba po rieke dotykom** — tie isté tlačidlá na lodičke: kríž kormidluje, skok preskočí kmeň, mňau na bobra;
  pazúriky a hore/dole sa skryjú.
  Test: dotykom sa dá kormidlovať, skočiť a mňauknúť.
  Stav: scéna `Touch` ukazuje tlačidlá aj počas plavby (scéna `River`) v režime „lodička“: kríž má len ramená do
  strán (hore a dolu ani šikmý smer nič nepridá), skok preskočí kmeň, mňau na bobra; pazúriky sa nekreslia a nereagujú.
  Počas pauzy len tlačidlo pauzy. Test API `touch.mode`; `touch.spec.ts` (plavba na emulovanom telefóne).
- [x] **3. Obrazovky ťukaním** — úvodné menu (ťuk na položku = vybrať a potvrdiť, na riadku levelu šípky < >), Ovládanie
  a Nastavenia (ťuk na riadok, na pruh hlasitosti a < >, Áno / Nie, späť), pauza (Pokračovať / Úvod), výsledky
  (Ďalej / Znova / Úvod), koniec hry (Znova / Úvod) a „Mačka je doma!“ (ťuk = úvod). Na dotykovom zariadení nápovedy
  hovoria o ťukaní, nie o klávesoch; obrazovka Ovládanie ukáže dotykové tlačidlá.
  Test: celú cestu úvod → level → pauza → úvod, nastavenia aj výsledky sa dá prejsť len ťukaním.
  Stav: všetko sa dá ťuknúť (aj kliknúť myšou): na úvode položka = vybrať a potvrdiť, ľavá / pravá polovica riadku levelu
  = predchádzajúci / ďalší level; v nastaveniach riadok, pruh hlasitosti (ťuk nastaví hlasitosť na to miesto, ľavý okraj
  = vypnuté), Áno / Nie, „< späť“ vpravo hore. Na dotykovom zariadení: pauza má tlačidlá **Pokračovať** a **Úvodná
  obrazovka**, výsledky **Ďalej** (po poslednom leveli **Od začiatku**), **Opakovať** a **Úvod** („Znova“ nie — veľké Z
  vyzerá ako 2), koniec hry **Skúsiť znova** a **Úvod**, záverečná obrazovka „ťukni = úvodná obrazovka“ (ťuk kdekoľvek).
  Nápovedy hovoria o ťukaní („ťukni na položku“, „ťukni na riadok, na pruh = hlasitosť“), HUD ukazuje len „mňau“ (bez X),
  obrazovka Ovládanie opisuje dotykové tlačidlá. Opravené pri tom: rýchle ťuknutie (dotyk a pustenie medzi dvoma
  snímkami) na dotykové tlačidlo sa predtým nezarátalo, teraz áno. Pomocník `src/systems/tap.ts` (`onTap`, `tapButton`,
  `touchScreen`), test API `taps` (stredy všetkého, čo sa dá ťuknúť); `tests/e2e/tap.spec.ts`.
- [x] **4. Na šírku a celá obrazovka** — na výšku výzva „Otoč telefón“ (kresba telefónu, ktorý sa otáča) a hra stojí;
  po otočení pokračuje. Prvé ťuknutie na úvode zapne celú obrazovku a kde to prehliadač dovolí, zamkne na šírku.
  Tlačidlá rešpektujú výrez displeja (safe area). V Nastaveniach prepínač „dotykové ovládanie: automaticky / vždy /
  nikdy“ (uložený ako ostatné nastavenia).
  Test: emulovaný telefón na výšku ukáže výzvu a pozastaví hru, na šírku ju skryje; prepínač „nikdy“ skryje tlačidlá,
  „vždy“ ich ukáže aj na počítači.
  Stav: na výšku (pri zapnutom dotykovom ovládaní) prekryje hru HTML vrstva s telefónom, ktorý sa otáča, a nápisom
  „Otoč telefón na šírku“; hraný level (aj plavba) sa pozastaví ako po stlačení pauzy a po otočení späť čaká obrazovka
  pauzy na ťuknutie. Na úvode sa nič nepozastavuje. Prvé ťuknutie na úvode požiada o celú obrazovku a kde to prehliadač
  dovolí, zamkne na šírku (inak hra pokračuje v stránke). Výrez displeja: hra je 16:9 a na širokých telefónoch má po
  stranách čierne pruhy, takže výrez ani zaoblené rohy nezasahujú do tlačidiel — nebolo treba nič meniť. V Nastaveniach
  nový riadok **dotykové ovládanie** < automaticky / vždy / nikdy > (šípky alebo ťuk); podľa neho sa ukazujú tlačidlá,
  ťukacie nápovedy aj výzva na otočenie („vždy“ ide aj myšou na počítači). Pri zmene sa úvod nakreslí znova na tom istom
  riadku. `src/systems/orientation.ts`, `touchControls()` v `tap.ts`, `TouchMode` v `settings.ts` (unit testy); test API
  `orientation`, `settings.touch`; `tests/e2e/orientation.spec.ts`.

### Fáza B — nasadenie

- [x] **5. Pripravené na hosting** — produkčný build overený mimo vývojového servera (`vite preview`): relatívne cesty
  (funguje aj v podpriečinku, napr. GitHub Pages), žiadne test API ani chyby v konzole, ikona (mačka), názov stránky
  „Lost Cat“, nastavenia pre mobil (viewport, farba lišty, bez priblíženia dvojťukom), čierne pozadie okolo hry.
  README: návod na nasadenie na GitHub Pages (GitHub Actions) a na itch.io (zip). Samotné nasadenie a účty sú na tebe.
  Test: e2e scenár „spusti a dohraj začiatok levelu“ proti produkčnému buildu na emulovanom telefóne.
  **Stav:** hotové. Cesty boli relatívne už od šablóny (`base: './'`). `index.html`: názov „Lost Cat“, popis, viewport bez
  priblíženia (`user-scalable=no`, `viewport-fit=cover`), čierna lišta (`theme-color`), režim aplikácie po pridaní na plochu
  (iPhone aj Android), ikony. `style.css`: čierne pozadie, `100dvh`, bez posúvania, pull-to-refresh, dvojťuku a označovania
  textu. Ikony kreslí `tools/sprites.mjs` (hlava mačky z HUD na nočne modrej dlaždici): `favicon.png` 32 px a
  `apple-touch-icon.png` 180 px. Build má ~13 MB (väčšinu tvorí hudba vo WAV — zmenšenie je v backlogu). README: sekcia
  **Nasadenie** (GitHub Pages cez GitHub Actions s hotovým `deploy.yml` na skopírovanie, itch.io zo zipu, poznámky k
  telefónu). Test: `npm run test:prod` (`playwright.prod.config.ts`, `tests/prod/build.spec.ts`) zbuilduje hru, pustí ju
  cez `vite preview` z podpriečinka `/lost-cat/` a na emulovanom telefóne overí názov, ikony, žiadne chyby ani chýbajúce
  súbory, žiadne test API, potom ťukne Hrať, beží krížom doprava a skočí (screenshoty v `test-results`). Prešiel.
  Doplnené po kroku: náhľad pri zdieľaní odkazu (Open Graph / Twitter značky v `index.html` pre
  `https://lost-cat-game.vercel.app/`, `public/og-image.png` 1200 × 630) a propagačné obrázky v `promo/` (obal itch.io 630 × 500,
  štvorcové logo 512 × 512, banner 1440 × 480). Scéna B z troch návrhov: koniec jaskyne s východom do noci, nápis
  „Lost Cat“ a „help her find a way home“; kreslí ich hra sama (`node tools/promo.mjs` pri bežiacom dev serveri, výrezy
  obrazovky zväčšené celým násobkom, pierka pod nápisom sa skryjú). Nasadenie bude na Vercel (rozhodnutie používateľa).
  Nasadené na `https://lost-cat-game.vercel.app/`. Po kontrole na opengraph.xyz: dlhší názov stránky (57 znakov, „Lost
  Cat — pixelová plošinovka v prehliadači aj na mobile“; na ploche telefónu ostáva „Lost Cat“), popis 146 znakov a na
  náhľadovom obrázku výzva „play free in your browser“ na paneli (len na og-image, nie na logách).

### Fáza C — záver

- [x] **6. Finálna kontrola M9** — testy, FPS na emulovanom telefóne, tvoj playtest na skutočnom telefóne po nasadení,
  README (ovládanie na mobile) a dokumenty.
  **Stav (2026-12-04):** hotové; M9 uzavretý bez playtestu na skutočnom telefóne (používateľ ho urobí neskôr). Celá sada: unit testy a 266 e2e,
  265 prešlo hneď. Jeden test (`touch.spec`, „dlhší skok tlačidlom je vyšší“) pri plnej záťaži nameral nižší skok, lebo
  vrchol vzorkoval z testu a vynechával snímky. Teraz ho meria priamo v hre v každom kroku a prešiel 6× za sebou aj
  s celým `touch.spec`. Nové testy plynulosti na emulovanom telefóne (`performance.spec` „on a phone“: level 1 a plavba
  s dotykovými tlačidlami) držia ~60 FPS. Nasadená verzia na `https://lost-cat-game.vercel.app/` beží na emulovanom
  telefóne bez chýb. README: sekcia „Na mobile“ (tlačidlá, lodička, ťukanie, celá obrazovka).

### Predvolené rozhodnutia M9 (zmeníme, ak pri playteste nebudú sedieť)

- Tlačidlá polopriesvitné (~45 %), stlačené výraznejšie; aspoň ~11 mm (≈ 44 CSS px) na telefóne.
- Kríž vľavo dole, skok vpravo dole (najväčší), mňau a pazúriky nad ním, pauza vpravo hore pod životmi.
- Myš na počítači tlačidlá nezobrazí; klávesnica funguje vždy, aj na tablete.
- Bez vibrácií (haptika) a bez gamepadu (backlog).

## Milestone 10 — „Slovensky aj po anglicky“

> Stav: **HOTOVÉ** (2026-12-04), schválené 2026-12-04. Rozsah: [ADR 0016](decisions/0016-rozsah-m10.md). Tvoj playtest
> v angličtine je ešte pred nami (pripomienky pôjdu do backlogu).

Hra sa dá prepnúť medzi slovenčinou a angličtinou. Robí sa hneď po M9, pred novými levelmi (každý nový level pridá
texty). Postup ako doteraz: po každom kroku dotknuté testy a screenshoty (počítač aj emulovaný telefón), na konci celá sada.

Dohodnuté 2026-12-04: prepínač v Nastaveniach **a** skratka „SK | EN“ na úvode; prvé spustenie podľa prehliadača
(sk, cs → slovenčina, inak angličtina); stránka (názov, popis, karta odkazu) po anglicky.

### Fáza A — jazyk v hre

- [x] **1. Slovník a výber jazyka** — texty pre hráča z `constants.ts` do `src/config/texts.ts` (`sk` a `en` s rovnakým
  typom; chýbajúci preklad = chyba buildu), scény ich berú cez jednu funkciu pre aktuálny jazyk. `playerSettings.language`
  ('sk' | 'en'), uložené s ostatnými nastaveniami; prvé spustenie podľa `navigator.languages` (unit testy). Anglické texty
  v tomto kroku ako prvý návrh. Playwright beží s pevnou slovenčinou (`locale: 'sk-SK'` alebo nastavenie v teste), takže
  doterajšie testy sa nemenia. Test API `settings.language`.
  Test: unit (výber jazyka podľa prehliadača, ukladanie, oba slovníky úplné); e2e — doterajšie testy úvodu a
  nastavení prejdú bez zmeny (bežia po slovensky).
  **Stav:** hotové. `src/config/texts.ts`: `TEXTS.sk` / `TEXTS.en` (typ `en` = typ `sk`), `texts()` = slovník jazyka
  `playerSettings.language`. V `constants.ts` sú namiesto textov gettery (`TITLE.TEXT`, `PAUSE.TEXT`, `RESULTS.TEXT`,
  `GAME_OVER.TEXT`, `ENDING.TEXT`, `HUD.MEOW_LABEL(_TOUCH)`, `ORIENTATION.TEXT`, `LevelDef.name`), takže scény sa nemenili.
  `core/settings.ts`: `Language`, `languageFor()` (prvý jazyk prehliadača: sk/cs → sk, inak en), `stepLanguage()`;
  `loadSettings(…, navigator.languages)` — uložená voľba má prednosť, nastavenia spred M10 idú podľa prehliadača.
  Playwright (aj `test:prod`) beží s `locale: 'sk-SK'`. Test API `settings.language`. Unit 167/167 (nové: výber
  jazyka, krokovanie, úplnosť oboch slovníkov), e2e úvod, nastavenia, otáčanie, ťukanie, plavba, domov, pauza, životy +
  nový „prvé spustenie v anglickom prehliadači“ prešli. Screenshoty v angličtine (úvod, ovládanie, nastavenia, pauza):
  všetko sa vojde.
- [x] **2. Prepínač** — riadok **jazyk / language** < slovenčina / english > v Nastaveniach (šípky aj ťuk) a skratka
  **SK | EN** v rohu úvodnej obrazovky (ťuk / klik; klávesom cez Nastavenia). Zmena prekreslí úvod na tom istom mieste.
  Výzva „otoč telefón“ (HTML) aj `<html lang>` a názov v záložke sa menia s jazykom.
  Test: e2e — prepnutie v Nastaveniach aj skratkou, úvod v angličtine, level a pauza v angličtine, voľba sa pamätá po
  obnovení stránky; prvé spustenie s anglickým prehliadačom = angličtina.
  **Stav:** hotové. Nastavenia: nový riadok **jazyk / language** (po anglicky „language / jazyk“, aby ho našiel aj cudzinec)
  s hodnotou < slovenčina > / < English > (každý jazyk napísaný tak, ako ho píšu jeho ľudia), šípky, Enter aj ťuk; riadky
  sa posunuli bližšie (`TITLE.SETTINGS.ROWS_Y`). Na úvode vpravo hore **SK | EN** (`TITLE.LANGUAGE`), platný jazyk
  zvýraznený, ťuk / klik na druhý prepne (ťukacie ciele `language-sk`, `language-en`). Zmena uloží nastavenia a nakreslí
  úvod znova (na riadku jazyka, alebo v menu). `src/systems/language.ts`: `setLanguage()`, `syncPage()` (`<html lang>`,
  názov v záložke = `pageTitle` zo slovníka, text výzvy na otočenie cez `refreshOrientationText()`); Preload volá
  `syncPage()` po načítaní nastavení. Testy: unit 167/167 (menu s riadkom jazyka), e2e úvod (prepnutie v Nastaveniach,
  stránka sa prispôsobí, po obnovení ostane; skratka kliknutím, level po anglicky), ťukanie a otáčanie prešli; screenshoty
  úvodu a nastavení v oboch jazykoch, počítač aj telefón.

### Fáza B — preklad a rozloženie

- [x] **3. Preklad a kontrola obrazoviek** — doladenie anglických textov (rovnaká nálada; levely napr. Forest, Cave,
  Forest at Dusk, River Ride, Dawn; „Mačka je doma!“ → „The cat is home!“), hárok screenshotov všetkých obrazoviek v oboch
  jazykoch (úvod, ovládanie klávesy aj dotyk, nastavenia, otázka na vymazanie, pauza, výsledky, posledný level, koniec
  hry, záverečná obrazovka s titulkami, HUD, výzva na otočenie) na počítači aj telefóne; čo sa nevojde, sa skráti alebo
  posunie. Tvoja kontrola anglických textov.
  Test: e2e „vojde sa“ — v angličtine žiadny text nepresahuje obrazovku ani svoj panel (šírky z test API).
  **Stav:** hotové. Hárky screenshotov všetkých obrazoviek v oboch jazykoch (počítač aj telefón, aj lodička a výzva na
  otočenie): nič nepresahuje ani sa neprekrýva. Doladené anglické texty ovládania („movement“, „run: left and right on the
  cross“, „climb: up and down on the cross at a vine“, „meow: the button with the cat head“, „the cross steers, jump hops,
  meow“). Test API `texts()` = texty na obrazovke s rámčekmi v herných px (len viditeľné a aspoň čiastočne v zábere).
  `tests/e2e/language.spec.ts`: pre sk/en × počítač/telefón prejde úvod, ovládanie, nastavenia s otázkou, level, pauzu,
  výsledky, koniec hry, záverečnú obrazovku aj titulky a overí, že sa každý text zmestí (4 testy prešli). Známe: meno
  „Luis Zuno“ v titulkoch má veľké Z, ktoré v písme vyzerá ako 2 (v oboch jazykoch, už od M7) — v backlogu.
- [x] **4. Stránka po anglicky** — `index.html`: `lang="en"`, anglický názov (50–60 znakov) a popis (120–160 znakov)
  pre záložku, vyhľadávače a kartu odkazu; README: krátky anglický popis hry (napr. pre itch.io) a ovládanie.
  Test: `npm run test:prod` (názov, značky karty).
  **Stav:** hotové. `index.html` má `lang="en"`, názov „Lost Cat — a pixel art platformer for browser and mobile“
  (56 znakov) a popis (160 znakov), rovnaké aj v `og:` a `twitter:` značkách, anglický `og:image:alt`, `og:locale` `en_US`
  + `og:locale:alternate` `sk_SK`. Keď sa hra načíta, `language.ts` prepne `lang` a názov záložky na jazyk hráča
  (`pageTitle` v slovníku). README: odsek o jazykoch a sekcia **In English** (popis hry pre itch.io / zdieľanie a
  ovládanie). `tests/prod/build.spec.ts` číta surové HTML a kontroluje jazyk, dĺžky názvu a popisu, zhodu kariet a
  `og:locale`; `npm run test:prod` prechádza. Živá stránka sa zmení až po pushnutí.

### Fáza C — záver

- [x] **5. Finálna kontrola M10** — celá sada testov, hra prejdená v angličtine (bot route + tvoj playtest), dokumenty.
  **Stav (2026-12-04):** hotové, okrem tvojho playtestu. Celá sada: 167 unit testov a 273 e2e; jediné zlyhanie bol
  časový limit dlhého testu `language.spec.ts` (prechod všetkými obrazovkami + titulky, pri plnej záťaži nad 30 s) →
  limit 90 s, po zmene prechádza. Bot v anglickom prehliadači (`locale: 'en-US'`) prešiel `route.spec.ts` (všetkých päť
  levelov), `boss.spec.ts` a `home.spec.ts` bez chýb; jediný rozdiel bol očakávaný — test záverečnej obrazovky
  porovnáva slovenské texty, po anglicky ukázala „Feathers: 0/438“. `npm run test:prod` prechádza. ADR 0016 prijaté.

### Predvolené rozhodnutia M10 (zmeníme, ak pri playteste nebudú sedieť)

- Názov hry „Lost Cat“ sa neprekladá; slovenský podtitul na kartách netreba (karta je anglická).
- Klávesy a ich názvy ostávajú (Enter, Esc, medzerník → Space v angličtine).
- Titulky (autori, licencie) v oboch jazykoch rovnaké, len slová „grafika“, „písmo“… preložené.
- Ďalšie jazyky (čeština, nemčina…) až neskôr; slovník je na to pripravený.

## Milestone 11 — „Ľahšia hra“

> Stav: **HOTOVÉ** (2026-12-04), schválené 2026-12-04. Rozsah: [ADR 0017](decisions/0017-rozsah-m11.md). Tvoj playtest
> zvuku (počítač aj telefón, hlavne švy slučiek na iPhone) a kontrola nasadenej stránky ostávajú po pushnutí.

Build má ~13 MB, z toho ~10 MB je hudba (8 slučiek WAV, 22 kHz mono, ~30–40 s) a ~0,9 MB zvuky (44 WAV). Všetko sa
načíta ešte pred úvodnou obrazovkou, takže na mobile sa dlho čaká. Cieľ: build pod ~4 MB, úvodná obrazovka skôr,
hudba a zvuky znejú rovnako (slučky bez medzery na švoch). Hudba a zvuky ďalej vznikajú našimi skriptami.

### Fáza A — menšie súbory

- [x] **1. Kódovanie zvuku** — nástroj `tools/encode.mjs` (dev závislosť `wasm-media-encoders`, MIT, bez ffmpeg):
  z WAV urobí **OGG (Vorbis)** a **MP3** pre každú skladbu a zvuk. `tools/music.mjs` a `tools/sfx.mjs` píšu WAV mimo
  `public/` (do `tools/out/`, nie do gitu), takže WAV sa už nenasadzujú. Kvalita podľa ucha (hudba ~48–64 kb/s mono).
  Test: unit — kódovač zachová dĺžku (počet vzoriek) v rámci pár ms; súbory existujú pre každý kľúč z `AUDIO`.
  **Stav:** hotové. `tools/encode.mjs` (+ typy `encode.d.mts` pre testy); `music.mjs` a `sfx.mjs` píšu WAV do `tools/out/`
  (v .gitignore, znovu vyrenderované WAV sú bajt po bajte rovnaké ako doterajšie) a hneď volajú kódovanie. Kvalita OGG q4,
  MP3 64 kb/s (q2 / 48 kb/s by ušetrili len ~0,4 MB). Veľkosti: hudba WAV 9,9 MB → OGG 1,3 MB / MP3 1,8 MB, zvuky
  0,8 MB → 0,26 / 0,19 MB. Dekódované v Chromiu: hudba v OGG má presne rovnaký počet vzoriek a nulový posun (slučky
  budú bez medzery); MP3 má na začiatku 1105 vzoriek (~50 ms) ticha a na konci výplň → rieši krok 3. Vorbis zahadzoval
  zvukom až 256 posledných vzoriek, preto zvuky dostanú pred kódovaním 1024 vzoriek ticha (`TAIL_PAD`). Hra zatiaľ
  načítava WAV (tie v `public/` zostávajú do kroku 2). Unit test `tests/unit/encode.test.ts` (čítanie WAV, dĺžka OGG
  zvuku aj slučky, OGG + MP3 pre každý zvuk a skladbu z `AUDIO`).
- [x] **2. Načítanie OGG / MP3** — `AUDIO` v constants má pre každý zvuk dve adresy [ogg, mp3]; Phaser vyberie, čo
  prehliadač vie (Chrome, Firefox, Android → OGG; staršie Safari / iPhone → MP3).
  Test: e2e — zvuky a hudba sa načítajú bez chýb (`sfx` log, `music.track`); `npm run test:prod` — v `dist/` nie
  je žiadny `.wav`, build je pod limitom, stránka nežiada nič, čo chýba (žiadne 404).
  **Stav:** hotové. `url` zvukov a skladieb v `AUDIO` je cesta bez prípony; `audioUrls()` z nej urobí [.ogg, .mp3]
  (`AUDIO.FORMATS`) a Preload ich dá Phaseru, ktorý načíta prvý formát, ktorý prehliadač vie. 52 WAV z `public/` je
  preč, CREDITS opravené. `dist/` má 5,9 MB (s oboma formátmi); hráč v Chromiu stiahne **3,4 MB** (predtým ~13 MB),
  z toho 1,4 MB je Phaser (Vercel ho posiela zbalený gzipom). `tests/prod/build.spec.ts`: v `dist/` žiadny `.wav`,
  Chromium sťahuje len `.ogg`, spolu menej ako 4 MB. E2e (audio, music, boot, title, levels, pause, river) prechádzajú.
- [x] **3. Slučky bez medzery** — MP3 (a niekedy OGG) pridá na začiatok / koniec ticho, ktoré by na šve slučky
  „cvaklo“. Kontrola v prehliadači: dekódovaná skladba má rovnakú dĺžku ako WAV a jej koniec plynule nadväzuje na
  začiatok; ak nie, oprava (orezanie / značky slučky). Test: e2e cez `OfflineAudioContext` (dĺžka, skok na šve),
  overené playtestom (počúvanie švov).
  **Stav:** hotové (počúvanie švov na iPhone ostáva na playtest). OGG je presné na vzorku, rieši sa len MP3:
  `tools/encode.mjs` dá do MP3 slučku obalenú kúskom seba samej (2048 vzoriek jej konca pred ňu a začiatku za ňu, aby
  kodek videl, čo naozaj obklopuje šev) a zapíše okno každého zvuku do `src/config/audio-trim.json` (frekvencia,
  oneskorenie LAME 1105 vzoriek, pre každý zvuk dĺžka + pred / za). Po načítaní `trimMp3Buffers()`
  (`src/systems/audioTrim.ts`) vystrihne presný zvuk; začiatok určí čistá funkcia `mp3Start()` (`src/core/audioTrim.ts`)
  z dekódovanej dĺžky — funguje, aj keď prehliadač oneskorenie odstráni sám (Safari; WebKit sme tu nemali na skúšku).
  Pozor: prehliadač dekóduje na svoju frekvenciu (48 kHz), okno sa preto prepočíta. Dev prepínač `?audio=mp3` / `?audio=ogg`
  vynúti formát. Test API `audio()` (formát, počet orezaných, frekvencia, dĺžky). `tests/e2e/codec.spec.ts`: v Chromiu OGG
  bez orezania a so správnymi dĺžkami; s `?audio=mp3` je orezaných všetkých 52 zvukov a každá slučka sedí s OGG na vzorku
  (posun 0), aj na šve (chyba pri šve nie je väčšia ako inde). Unit `tests/unit/audioTrim.test.ts`.

### Fáza B — rýchlejší štart

- [x] **4. Hudba levelov na pozadí** — pred úvodom sa načítajú len zvuky a hudba úvodu; hudba levelov sa dotiahne na
  pozadí, kým hráč číta menu. Keď level začne skôr, než je jeho hudba stiahnutá, hra beží a hudba sa pridá, keď dorazí.
  Test: e2e — úvodná obrazovka sa ukáže bez hudby levelov v pamäti; level spustený hneď hrá svoju hudbu po načítaní;
  `music.track` sedí aj po prechode medzi levelmi.
  **Stav:** hotové. Preload načíta všetky zvuky a len hudbu úvodu; zvyšok načíta nová scéna `MusicLoad` (spustí ju Preload,
  beží sama, reštart úvodu ani prechody medzi levelmi jej nevadia, po načítaní sa zastaví): skladby levelov v poradí, potom
  sova a záver; každú hneď oreže (MP3) a ohlási `music.loaded()`. `music.start()` so skladbou, ktorá ešte nedorazila, si ju
  zapamätá (`waiting`), stará medzitým stíchne a nová sa po príchode prelínaním zosilní. Pred úvodom sa tak sťahuje ~2,3 MB
  namiesto 3,4 MB (hudba levelov ~1,1 MB ide až potom). Test API: `music.waiting`, `audio().background`. E2e v
  `music.spec.ts` zadržia stiahnutie lesnej hudby (`page.route`): úvod sa ukáže bez nej, level spustený pred jej príchodom
  beží a hudba sa po uvoľnení zosilní. Testy, ktoré cez `?play` kontrolujú hudbu hneď na štarte, čakajú na
  `!music.waiting` (levels, river). Prešli špecifikácie s hudbou (boss, goal, home, levels, lives, music, river, tap,
  title, pause, codec, audio, boot), unit testy aj `npm run test:prod`.

### Fáza C — záver

- [x] **5. Finálna kontrola M11** — celá sada testov, `npm run test:prod`, veľkosť buildu (pred / po v README),
  kontrola na nasadenej stránke a tvoj playtest zvuku (počítač aj telefón).
  **Stav (2026-12-04):** hotové, okrem playtestu a kontroly nasadenia (zmeny ešte nie sú pushnuté). Celá sada: 176 unit
  testov a 277 e2e, všetko prešlo na prvý raz; `npm run test:prod` prechádza. Veľkosti (tabuľka v README, „Nasadenie“):
  `dist/` 13 → ~6 MB, hráč stiahne 3,4 MB namiesto ~13 MB, pred úvodom ~2,3 MB (cez sieť so zbaleným JS ~1,2 MB).

### Predvolené rozhodnutia M11 (zmeníme, ak pri playteste nebudú sedieť)

- Vzorkovanie ostáva 22 050 Hz mono (ako teraz); bitrate sa zvolí podľa ucha a veľkosti.
- Dva formáty (OGG + MP3) namiesto jedného, aby hudba hrala aj na starších iPhonoch.
- WAV sa necommitujú ani nenasadzujú; zdrojom hudby a zvukov ostávajú skripty v `tools/`.

## Milestone 12 — „Príbeh“

> Stav: **HOTOVÉ** (2026-12-05), navrhnuté a schválené 2026-12-05, s tvojimi nápadmi. Rozsah: [ADR 0018](decisions/0018-rozsah-m12.md).
> Tvoj playtest (čítanie textov, tempo scén a scénok, ťukanie na telefóne) ostáva.

Hra dostane príbehovú linku dvoch druhov:
- **Scény medzi levelmi**, napríklad animovaný úvod pred levelom 1 a epilóg na konci. Sú to samostatné obrazovky
  oživené z grafiky hry (pozadia, mačka, modrý vtáčik, rekvizity) s 1–2 vetami textu dole.
- **Scénky priamo v leveli** („príbehové semienka“). Hra na chvíľu prevezme mačku, ovládanie je vypnuté a mačka hovorí
  v dialógovom okne s portrétom. Napríklad zobudenie na začiatku levelu 1, útek pred sovou na jeho konci a skĺznutie do jaskyne na
  začiatku levelu 2.

Dohodnuté 2026-12-05:
- Mačka sa stratí, keď naháňa **modrého vtáčika**, ktorý stráca pierka. Pierka v leveloch sú jeho stopa.
- Doma sa **nikto neukáže**: svetlo v okne, miska, otvorené dvere.
- Mačka **nemá meno**.
- **Sova** (boss z levelu 5) sa objaví už na konci levelu 1. Mačku vyženie do jaskyne a na konci cesty ju mačka porazí.
- Zvieratá hovoria v **dialógovom okne** hore na obrazovke: vľavo portrét, bez menovky. Počas písania textu znie hlas
  zvieraťa ako bľabotanie (mačka kňučí a mňauká). Okno nahradilo pôvodné bubliny nad mačkou (krok 4).

Ďalšie semienka pre levely 3–5 doplníš. Pre ne je pripravený krok 9 a systém scénok z kroku 4 bude na ne stačiť.

### Príbeh v poradí (návrh textov; doladíme ich v krokoch, kde vznikajú)

| # | Kde | Druh | Čo vidno | Text (sk) |
|---|---|---|---|---|
| 1 | po „Hrať“, pred levelom 1 | scéna | Popoludnie pri chalúpke, mačka drieme na prahu. Priletí modrý vtáčik, pustí pierko a odletí do lesa, mačka za ním. Les tmavne. | „Jedno tiché popoludnie pristál pri chalúpke modrý vtáčik.“ · „Mačka sa za ním rozbehla — až hlboko do lesa.“ · „Keď sa zotmelo, schúlila sa v húštine a zaspala.“ |
| 2 | začiatok levelu 1 | scénka | Mačka spí stočená v kríku pod stromom a vychádzajú z nej „zZz“. Zobudí sa, rozhliadne, vstane, natiahne sa a prehovorí. Potom sa začne hrať. | dialóg: „Kde som sa to zobudila? Bojím sa a chcem ísť domov do peliešku.“ |
| 3 | koniec levelu 1 | scénka | Na strome pred východom spí sova. Keď sa mačka priblíži k východu, sova otvorí oči, zahúka, vzlietne a strmhlav letí za mačkou. Mačka uteká a vbehne malým otvorom v skale do jaskyne. Sova sa k nej nezmestí. | (bez textu, alebo krátke „Hú-húú!“) |
| 4 | začiatok levelu 2 | scénka | Mačka sa skĺzne po naklonenej skale z otvoru dolu do jaskyne, dopadne a otrasie sa. Potom sa začne hrať. | dialóg: „Uf, to bolo tesné!“ · „Ešte šťastie, že tu bol ten otvor.“ |
| 5 | začiatok levelu 3 | scénka | Mačka vyjde z ústia jaskyne do súmraku. Ďaleko pred ňou sa zaleskne modré pierko a pri ňom sedí modrý vtáčik (sojka). Vtáčik zaštebotá a odletí hlbšie do lesa. | (bez textu: hovorí scéna `dusk` tesne pred levelom) |
| 6 | koniec levelu 3 | scénka | Pri brehu jazera priletí vtáčik a sadne si na špic lodičky. Zaštebotá, mačka mu „odpovie“ (cvakanie zubami, ako mačky na vtáky) a skočí do lodičky. | dialóg: vtáčik „Čip čip čip!“ · mačka „Ekekek kekeke!“ |
| 7 | začiatok levelu 5 | scénka | Ráno. Mačka vyskočí z lodičky na mólo, ovonia vzduch (dym z komína). | dialóg: „Cítim vôňu domova.“ |
| 8 | po vstupe do chalúpky, pred „Mačka je doma!“ | scéna | Svetlo v okne, miska pri dverách, na parapete pristane modrý vtáčik. | „Doma bola teplá miska a svetlo v okne.“ · „A na parapete sedel modrý vtáčik — tentoraz ako kamarát.“ |

Riadky 5–7 si vybral 2026-12-05 (krok 9): všetky tri sú scénky v leveli, nie scény medzi levelmi. Anglické
znenie vznikne v tom istom kroku ako slovenské, v rovnakej nálade, nie doslovne.

Upravené 2026-12-05 (po kroku 9): scéna medzi levelmi a replika mačky hneď za ňou hovorili to isté. Medzi levelmi 2 a 3
ostala len scéna `dusk` (scénka levelu 3 je bez repliky), medzi levelmi 4 a 5 ostala len replika mačky (scéna `dawn`
s vetami o dyme z komína a o sove je preč).

### Fáza A — scény medzi levelmi

- [x] **1. Scéna `Story` a texty**
  - Dáta `STORY` (ktorá scéna kam patrí, jej riadky v `texts.ts` po slovensky aj po anglicky).
  - Čistá logika v `src/core/story.ts`:
    - `storyBefore(level, entry)`: scéna len pri `'new'` a `'next'`, nie pri `'replay'`, `'retry'` ani `?play`.
    - `StoryPlayer`: riadky po jednom, text sa vypisuje. Enter / ťuk = dopísať alebo ďalší riadok, Esc = preskočiť celú scénu.
  - Nová scéna `Story` (zatiaľ len pozadie a text). Cesty z úvodu a z výsledkov idú cez ňu.
  - Test API `story`.
  - Test:
    - unit: `storyBefore`, `StoryPlayer`;
    - e2e: Hrať → úvodná scéna → level 1; R / game over / `?play` bez scény; Esc preskočí.

  Stav (2026-12-05):
  - Hotové sú scény `intro` (pred levelom 1), `dusk` (pred 3), `river` (pred 4) a `dawn` (pred 5); dáta sú v
    `STORY.SCENES`.
  - Pred levelom 2 scéna nie je, ten sa začne scénkou v leveli (krok 7). Scéna `dawn` (pred 5) bola po kroku 9 zrušená:
    level 5 sa začne scénkou v leveli s replikou mačky.
  - Cez scénu ide každý štart levelu z úvodu a z výsledkov. Zabezpečuje to `startLevel()` v `src/scenes/Story.ts`.
  - Pozadie scény je parallax levelu, ktorý pomaly ubieha. Dole je tmavý pás a vety sa vypisujú ako na písacom stroji.
    Každá veta sa zalomí naraz celá, takže slovo počas písania neskáče na ďalší riadok.
  - Na obrazovke nie je žiadna nápoveda (rozhodnuté 2026-12-05: vyzerá to lepšie). Enter / ťuk a Esc fungujú ako na
    ostatných obrazovkách. Veta je v strede tmavého pásu.
  - Hudba: úvod pokračuje témou úvodnej obrazovky, ostatné scény púšťajú hudbu nasledujúceho levelu.
  - Testy:
    - unit `tests/unit/story.test.ts`;
    - e2e `tests/e2e/story.spec.ts`.
  - Ostatné testy idúce z úvodu alebo z výsledkov preskočia scénu cez `skipStory()` (`tests/e2e/flow.ts`).
  - `npm run test:prod` ťuká cez úvod.
- [x] **2. Modrý vtáčik** — vlastný sprite v `tools/sprites.mjs` (let, sedenie, poskok, pustenie pierka), animácie v
  Preload, zvuk čvirikania v `tools/sfx.mjs`. Test: e2e (animácie existujú, zvuk sa načíta); screenshot.

  Stav (2026-12-05):
  - Sprite: **sojka modrá** (blue jay, podľa predlohy od teba), jeden hárok `bird.png`, 8 póz 20×16 (sedí, žmurkne,
    čviriká, prikrčí sa, vo vzduchu, krídlo hore / dole, načuchraná so vztýčeným chocholom).
  - Výrazný chochol dozadu hore so svetlým pruhom. Temeno a chrbát majú modrú farbu pierok, ktoré mačka zbiera
    (paleta `F` / `f`).
  - Biela tvár s čiernym golierom a čiarou od zobáka, sivý zobák a nôžky, biele brucho.
  - Krídla a dlhý chvost s čiernymi pásikmi a bielymi škvrnami, chvost má biely koniec.
  - Pózy sú v `ASSETS.BIRD.FRAME`, animácie v `BIRD_ANIMS`: sedenie so žmurknutím, čvirikanie, poskok, let, otrasenie
    (pri ňom vypadne pierko; samotné pierko dorobí krok 3).
  - Zvuk `sfx/chirp` (vysoké „ci-ci-tvíít“). Prehrá sa na udalosť `bird:chirp`.
  - Test `tests/e2e/bird.spec.ts`.
- [x] **3. Réžia úvodnej scény (#1)**
  - Scéna je krátky „záber“ podľa časovej osi v dátach (`STORY.SHOTS`: pozadie, pás zeme, chalúpka, kam a kedy beží
    mačka, kade letí vtáčik, stmievanie).
  - Čistá funkcia `shotAt(shot, t)` dáva polohy a animácie v čase; scéna `Story` ju len kreslí.
  - Hudba: téma úvodnej obrazovky.
  - Test: unit `shotAt`; e2e (scéna dobehne a skončí v leveli 1); screenshoty.

  Stav (2026-12-05):
  - Každá veta má svoj „takt“ (`BeatDef` v `src/core/story.ts`): kulisa (`STORY_SETS`), dĺžka, kľúčové snímky hercov
    (`Keyframe`: čas, poloha nôh, animácia, otočenie, skrytie), stmievanie `dark` a zvukové podnety `cues`.
    Úvod je v `STORY_SHOTS.intro` (constants).
  - Čisté funkcie `actorAt` (priamky medzi kľúčmi), `shotAt` (všetci herci + tma), `cuesBetween` (podnety, ktorých čas
    práve prešiel). `StoryPlayer` drží vetu aspoň tak dlho ako jej takt (`minMs`), Enter ide ďalej aj skôr.
  - Takt 1, doma: kulisa `home` je pozadie levelu 5 na konci svitania, chalúpka s otvorenými dverami a plotom. Mačka spí
    na prahu, priletí sojka, pristane a dvakrát začviriká.
  - Takt 2, doma: sojka sa otrasie a vypadne jej pierko, ktoré sa znesie k zemi. Mačka sa zobudí, sojka odletí doprava
    a mačka sa rozbehne za ňou.
  - Takt 3, les: strih cez čiernu na kulisu `forest` (pozadie levelu 1, húština `thicket` + predný trs
    `thicket-front`). Mačka pribehne, zastaví sa, schúli sa a zaspí; les sa stmieva (`dark` 0,1 → 0,72).
  - Spánok: `cat-sleep` (2 snímky dýchania, zatvorené oči) a rozprávkové zZz (`src/systems/Snore.ts`, `SNORE`):
    písmenká striedavo malé a veľké stúpajú z hlavy a miznú. Pripravené aj pre začiatok levelu 1 (krok 5).
  - Test API `story.shot` (kulisa, herci, tma, počet zZz). Testy: unit (`actorAt` / `shotAt` / `cuesBetween`,
    takt na každú vetu v oboch jazykoch, známe kulisy a animácie), e2e `story.spec.ts` (doma → les, sojka pristane,
    čvirikanie v logu, mačka spí a chrápe, scéna skončí v leveli 1).
  - Vzhľad a dĺžka (asi 19 s bez preskakovania): čaká na playtest. Obloha doma pôsobí skôr ako svitanie než popoludnie.

### Fáza B — scénky v leveloch

- [x] **4. Systém scénok v leveli**
  - Čistá časová os `src/core/cutscene.ts` s krokmi:
    - čakaj;
    - animácia mačky;
    - choď / bež / skoč na miesto;
    - replika v dialógovom okne;
    - pohyb kamery;
    - udalosť pre rekvizitu, napríklad „sova vzlietne“.
  - `Game` ju spúšťa ako `Homecoming`: hráčovi dáva `IDLE_INPUT` a vstup zo scénky.
  - Počas scénky:
    - mačka nemôže zomrieť;
    - čas levelu nebeží;
    - nepriatelia ďalej patrolujú, ale mačke neublížia.
  - Enter / ťuk zrýchli repliku, Esc preskočí celú scénku a mačka skončí tam, kde by po nej stála.
  - **Dialógové okno** (`src/systems/DialogueBox.ts`): pôvodne bublina nad mačkou; 2026-12-05 sme ju nahradili oknom
    hore na obrazovke s portrétom hovoriaceho zvieraťa a jeho hlasom (podľa tvojej predlohy z vizuálnej novely).
  - Spúšťanie z dát levelu: `LevelDef.opening` (scénka na začiatku) a Tiled obdĺžnik `scene` s vlastnosťou `script`
    (scénka, keď doň mačka vojde).
  - Udalosti `cutscene:start|end|skip`, `dialogue:show`; test API `cutscene` (id, krok, replika).
  - Test:
    - unit: časová os, preskočenie, koncová poloha;
    - e2e: scénka sa spustí a skončí, Esc preskočí, počas nej sa nedá zomrieť.

  Stav (2026-12-05):
  - Kroky scénky (`CutStep` v `src/core/cutscene.ts`):
    - `wait`;
    - `pose`: animácia mačky namiesto jej vlastnej, napríklad spánok; `null` vráti jej vlastnú;
    - `face`: otočenie;
    - `walk`: dôjde na x;
    - `jump`: skok, voliteľne smerom k x, čaká na dopad;
    - `say`: replika v dialógovom okne; text je kľúč z `texts().dialogue`, `who` je hovoriaci (`SPEAKERS`, predvolene
      mačka), `mood` jeho tvár (`calm` / `sad`);
    - `camera`: pohľad sa presunie o `dx` od mačky;
    - `cue`: udalosť `cutscene:cue` pre rekvizitu.
  - Trieda `Cutscene` vracia „klávesy“ mačky a krok, ktorý práve začal. `Game` urobí jeho účinok raz (póza, kamera,
    replika, podnet). Chôdza ani skok nikdy nezaseknú scénku, lebo majú časový limit.
  - Replika sa vypisuje cez `StoryPlayer`, rovnako rýchlo ako vety úvodnej scény (`STORY.TYPE_CPS` …).
  - Počas scénky:
    - mačku nič nezraní (`killPlayer` nič nerobí);
    - čas levelu stojí;
    - nepriatelia chodia ďalej;
    - HUD sa skryje (`state.inCutscene`, Hud stmaví svoju kameru za `CUTSCENE.HUD_FADE_MS`).
  - Ovládanie počas scénky: Enter ukáže repliku celú, potom ju zavrie. Esc (aj P) scénku preskočí, nepozastaví hru.
  - Preskočenie (`endOf()`): mačka stojí na x poslednej chôdze či skoku, otočená ako by bola. Podnety rekvizít, ktoré
    ešte neprebehli, prídu naraz so `skipped: true`.
  - Po scénke sa vráti ovládanie. Šípky držané počas scénky sa rátajú, až keď ich hráč pustí.
  - **Dialógové okno** (`src/systems/DialogueBox.ts`, `DIALOGUE`), dohodnuté 2026-12-05 namiesto bubliny:
    - hore cez celú šírku (mačka stojí dole, okno dole by ju zakrylo), tmavé poloprehľadné s krémovým rámikom;
    - vľavo portrét v rámčeku, bez menovky (mačka nemá meno);
    - text 24 px (mäkčene na veľkých písmenách), zalomenie na 388 px, najviac dva riadky, zvisle v strede okna;
    - keď je replika celá, v rohu bliká ▸;
    - pri prvej replike sa okno vynorí, po poslednej zmizne.
  - **Portrét** `portrait-cat` (`tools/sprites.mjs`, 40×40, kreslený z tvarov): tvár mačky spredu, dve nálady
    (`calm`, `sad`: ustarané obočie, zvesené uši, smutné ústa), každá so zatvorenými a otvorenými ústami. Počas písania
    sa ústa striedavo otvárajú (`DIALOGUE.MOUTH_MS`).
  - **Hlas** `voice-cat-1…3` (`tools/sfx.mjs`): tri krátke kňučivé slabiky („mi“, „ňa“, „mňau“). Počas písania zaznie
    náhodná z nich každé tri písmená (`DIALOGUE.VOICE_EVERY`, nie na medzere); Enter nevyvolá nával zvukov. Udalosť
    `dialogue:voice`.
  - Hovoriaci sú v `SPEAKERS` (portrét, prvá snímka každej nálady, hlas); sova a ďalšie zvieratá pribudnú neskôr.
  - Text repliky pre krok 5: `wake` („Kde som sa to zobudila? Bojím sa a chcem ísť domov do peliešku.“, en „Where did I
    wake up? I'm scared. I want to go home to my bed.“); zmenené 2026-12-05 z dvoch kratších replík.
  - Spúšťanie z dát:
    - `PlatformLevelDef.opening` (`{ script, on: ['new' …] }`, `openingPlays()`); `?play` ho preskočí
      (`skipOpening`);
    - Tiled obdĺžnik `scene` s vlastnosťou `script` sa spustí raz za level.
    - Skripty sú v `CUTSCENES`; prvý pridal krok 5 (`forest-wake`).
  - Udalosti: `cutscene:start|end|skip|cue`, `dialogue:show`, `dialogue:voice`. Test API: `cutscene` (id, krok, póza,
    replika: kto, nálada, písmená, snímka portrétu, ▸), `cutsceneLog`, `hud.shown` a `playCutscene(id, steps?)`.
    `texts()` teraz počíta polohu textov voči kamere (text v leveli sa posúva, okno pripnuté k obrazovke nie).
  - Testy:
    - unit `tests/unit/cutscene.test.ts` (13 testov);
    - e2e `tests/e2e/cutscene.spec.ts` s vlastnými skriptmi: celá scénka (ústa sa hýbu, hlas znie, text v okne, HUD
      skrytý a späť), Enter, portrét a hlas načítané, Esc, ježko mačke neublíži.
    Ako to znie a vyzerá v pohybe: čaká na playtest (napríklad v konzole dev hry:
    `__game.playCutscene('t', [{ do: 'say', text: 'wake', mood: 'sad' }])`).
    Spúšťanie z `opening` a zo zóny overia v e2e až kroky 5 a 6, keď budú mať skutočné skripty.
- [x] **5. Začiatok levelu 1 (#2): mačka spí v húštine**
  - Rekvizita krík / húština pod stromom pri štarte; kreslí ju nový `tools/story.mjs`.
  - Nové snímky mačky v `tools/sprites.mjs`: spanie (stočená, dýchanie), prebúdzanie, naťahovanie.
  - Rozprávkové „zZz“: písmenká stúpajú, zväčšujú sa a miznú (Effects).
  - Zobudenie, rozhliadnutie, naťahovanie, replika v dialógovom okne, potom hra.
  - Kedy sa hrá: pri vstupe `'new'` (z úvodu po scéne #1). Pri `'replay'` / `'retry'` mačka stojí rovno pri kríku.
  - Test: e2e (fázy scénky, potom ovládanie funguje); `route.spec.ts` level 1 sa nezmení (`?play` ju preskočí);
    screenshoty spiacej, naťahujúcej sa a hovoriacej mačky.
  - **Stav (2026-12-05):** hotové.
    - Húština je tá istá ako v úvode (`thicket`, `thicket-front` z kroku 3, nie nový `tools/story.mjs`). V leveli 1 stojí
      pri päte prvého stromu (`PlatformLevelDef.thicket`: stred `dx` od štartu, predný trs `frontDx`); kreslí sa vždy,
      aj pri opakovaní a `?play`. Predný trs je pred mačkou (`DEPTH.FOREGROUND`).
    - Nové snímky mačky: `cat-wake` (hlava hore so zavretými očami, zívnutie, otvorené oči) a `cat-stretch` (predné
      labky dopredu, zadok hore, hlava dole pri zemi); animácie `ANIM.CAT_WAKE` a `ANIM.CAT_STRETCH` sa prehrajú raz.
    - „zZz“ nad spiacou mačkou v leveli robí `Snore` z kroku 3 (v `Game`, kým má mačka pózu spánku), nie Effects.
    - Skript `forest-wake` v `CUTSCENES`: spí (3,3 s) → prebudí sa a zívne → pozrie doľava a doprava → natiahne sa →
      replika `wake` (smutná). Mačka sa nepohne z miesta. Celé trvá asi 14 s; Esc ju preskočí, Enter zrýchli repliku.
    - Level 1: `opening: { script: 'forest-wake', on: ['new'] }`.
    - Test API `zzz` (písmenká vo vzduchu).
    - Testy:
      - unit: dáta levelu 1 a skriptu (206 testov spolu);
      - e2e `tests/e2e/opening.spec.ts`: celá scénka po hre z titulky (spí, zZz, šípky nič nerobia, pózy v poradí,
        pohľad doľava a doprava, replika, potom ovládanie, HUD a čas), Esc, `?play` a opakovanie bez scénky, húština
        vždy;
      - `story.spec.ts` overí, že po úvode začne scénka; pomocník `skipStory()` v `tests/e2e/flow.ts` preskočí aj
        scénku na začiatku levelu (`skipOpening()`);
      - `tests/prod/build.spec.ts` počkal, kým scénka dobehne sama; od kroku 11 ťukne na „Preskočiť“.
    - Ako dlho má mačka spať a či sa naťahovanie číta dobre: čaká na playtest.
- [x] **6. Koniec levelu 1 (#3): sova a útek do jaskyne**
  - Pri východe pribudne strom s konárom, na ňom spiaca sova. Je to sprite bossa (`OWL_BOSS`) so zatvorenými očami
    a vlastným „zZz“.
  - Cieľ levelu sa zmení na **malý otvor v skale**: nová grafika v `tools/exit.mjs` namiesto súčasného konca v dlaždiciach.
  - Obdĺžnik `scene` pred východom spustí scénku:
    - sova otvorí oči a zahúka;
    - vzlietne a strmhlav letí k mačke;
    - mačka sama uteká k otvoru (zrýchlený beh) a vbehne dnu;
    - sova pribrzdí pred skalou a odletí;
    - potom výsledky.
  - Sova je len v scénke, nie je to nepriateľ. Scénka sa hrá vždy, keď mačka dôjde k východu (je to cesta von), Esc ju
    preskočí.
  - Test: e2e (sova spí, po vstupe do zóny scénka beží, končí výsledkami); `route.spec.ts` posledný úsek levelu 1;
    screenshoty.
  - **Stav (2026-12-05):** hotové, po prvom playteste prerobené (koniec levelu bol preplnený a sova príliš blízko, takže
    sa všetko udialo príliš rýchlo; liana so strieborným pierkom pri otvore sa nedala použiť, lebo scénka sa spustila skôr).
    - **Koniec levelu 1 o obrazovku dlhší** (mapa 230 → 260 stĺpcov). Starý záver (bodce, vrana, ježko, tri modré pierka,
      liana v stĺpci 219, strieborné pierko na streche) je preč.
      - **Obrazovka prekážok** (stĺpce 196–229, za útesom s hadíkom): ježko 200–206 → vrana hore-dole v stĺpci 210
        → ježko 214–220 → jama 224–226. Pierka: modré nad 203,5, 207,5 a 217,5 (treba vyskočiť), strieborné nad jamou.
        Body za pierka ostali 84.
      - **Posledná obrazovka – čistinka so sovou** (stĺpce 230–259): ohnisko (checkpoint) v stĺpci 230, strom so spiacou
        sovou v stĺpci 234, jama 238–240, potom rovina a skala s otvorom (stĺpce 251–259, cieľ 253–254).
    - **Otvor v skale** `exit-hole` (`tools/exit.mjs`, 144×96): skala z hliny levelu 1 s kameňmi a malým klenutým otvorom
      pri zemi (kamenný lem, korienky). Kreslí sa **pred mačkou** (`exit.front`, bez svetlušiek) v pravom dolnom rohu
      mapy; vo vnútri otvoru tma hustne, takže mačka v ňom zmizne.
    - **Strom sovy** `owl-tree` (`tools/exit.mjs`, 64×240): starý kmeň s dlhým konárom doprava (na ňom sova) a kratším
      hore doľava; stojí za mačkou. Konár je nižšie (y 128 v obrázku), aby sovu pri replike nezakrylo dialógové okno.
    - **Sova** je sprite bossa s novou snímkou `sleep` (zatvorené oči, `tools/dawn.mjs`) a vlastným zZz.
      `src/entities/PerchOwl.ts` + čistá logika `OwlChase` v `src/core/owlChase.ts`: spí → otvorí oči → zahúka (zvuk
      húkania) → sedí → strmhlav letí (zvuk škriekania) k bodu kúsok pred cieľom nízko nad zemou → brzdí so zježeným
      perím → odletí hore doľava preč. Nie je to nepriateľ, mačky sa nedotkne. Tiled bod `owl` = kde drží konár.
    - **Scénka** `owl-chase` — **mačka zobudí sovu dopadom po skoku cez jamu**: Tiled obdĺžnik `scene` hneď za jamou
      (stĺpce 241–243, riadky 13–14) s bool vlastnosťou `landing` (`CUTSCENE.LANDING_PROPERTY`): scénka sa spustí, až keď
      mačka v obdĺžniku stojí na zemi, nie keď ním preletí. Pod spiacou sovou sa dá prejsť, nezobudí sa. Priebeh: sova sa
      zobudí a zahúka → mačka sa obzrie → **sova prehovorí** („Húhú, vidím ľahkú korisť, húúhú.“; dialógové okno s jej
      portrétom, nálada `sly`, vlastný hlas) → sova sa vrhne (let 1,15 s) → mačka **zrýchleným behom** (`run: 1.7`,
      `Player.sprint`) vbehne do otvoru → sova pribrzdí pred skalou a odletí → výsledky. Hrá sa pri každom príchode;
      Esc ju preskočí (mačka je hneď v otvore, sova zmizne, výsledky). Pád do jamy sovu nezobudí (mačka sa vráti k
      ohnisku v stĺpci 230).
    - **Sova ako hovoriaca postava** (`SPEAKERS.owl`): portrét `portrait-owl` (`tools/sprites.mjs`, `owlPortrait()`:
      zepredu, ušné pierka, zlaté oči, zobák; nálady `calm` a `sly` = privreté viečka, každá aj s otvoreným zobákom) a
      hlas `voice-owl-1..3` (`tools/sfx.mjs`, `owlSyllable()`: nízke hú).
    - Krok scénky `walk` môže ísť na pomenované miesto levelu (`x: 'goal'` = stred cieľa, `resolvePlaces()`) a mať `run`.
    - Cieľ sa počas scénky nepočíta, až po nej (inak by výsledky prerušili sovu).
    - Test API `perchOwl` (fáza, poloha, snímka, smer, zZz). Udalosti `owl:wake`, `owl:swoop`.
    - Testy:
      - unit `tests/unit/owlChase.test.ts` (3) a `cutscene.test.ts` (pomenované miesta, `run`, skript sovy);
      - e2e `tests/e2e/owlchase.spec.ts`: sova spí aj s mačkou pod sebou, dopad za jamou spustí scénku (fázy v poradí,
        mačka sa obzrie, replika sovy s jej portrétom a hlasom, mačka beží rýchlejšie než zvyčajne, sova sa spustí nízko a
        zastaví pred skalou, výsledky až keď sova odlieta, zvuky), replika sa zmestí do okna, Esc, pád do jamy sovu
        nezobudí;
      - `levels.spec.ts`: level 1 má skalu s otvorom; `route.spec.ts` „finale“ (útes → obrazovka prekážok → ohnisko 230) a
        „the clearing“ (skok cez jamu → scénka → výsledky); `crow.spec.ts` stojí medzi dvoma ježkami.
    - Ako rýchlo sova letí a či je útek napínavý: čaká na playtest.
- [x] **7. Začiatok levelu 2 (#4): skĺznutie do jaskyne**
  - Na začiatku levelu naklonená skalná šmykľavka z otvoru hore vľavo dolu na dno. Je to len grafika (`tools/exit.mjs`),
    Arcade šikminy nemá.
  - Mačka sa po nej zvezie po dráhe zo scénky (snímka šmýkania, prach), dopadne (doskok z `JUICE`), otrasie sa, dve
    repliky, potom hra.
  - Kedy sa hrá: pri `'new'` / `'next'`. Pri `'replay'` / `'retry'` mačka stojí rovno dole.
  - Test: e2e (zvezie sa a skončí na štarte, potom hra); screenshoty.
  - **Stav (2026-12-05):** hotové.
    - **Šmykľavka** `cave-slide` (`tools/exit.mjs`, `caveSlide()`, 176×208): ľavá stena jaskyne s tmavým ústím tunela
      hore (odtiaľ mačka prišla z otvoru na konci levelu 1), pod ním šikmá skalná doska s vyhladeným povrchom (~41°),
      dole zaoblená hrana a pod ňou skalný stĺp; pod hranou drobné kamienky. Je to `entrance` levelu 2 (za mačkou, bez
      kolízií; mačka po leveli chodí popod ňu). Povrch dosky (`PlatformLevelDef.slide`: `top` → `lip` v pixeloch obrázka)
      musí sedieť so `SLIDE` v `tools/exit.mjs`.
    - **Nový krok scénky `slide`** (`{ do: 'slide', ms }`, `src/core/cutscene.ts`): `slideAt` = kde na doske mačka je
      (0 → 1, zrýchľuje sa ako pri páde, t²); Game ju každý snímok položí na dosku (`Player.slideTo()`: gravitácia
      vypnutá, sprite naklonený do sklonu, snímka `cat-slide`), z hrany ju pustí rýchlosťou, ktorú nabrala
      (`Player.endSlide()`), a krok trvá, kým nedopadne. Preskočenie postaví mačku na zem tam, kde scénka začala (spawn).
    - **Scénka** `cave-slide` (`opening: { on: ['new', 'next'] }`): mačka sa vynorí z tmy tunela (zjasnie), zošmykne
      sa s prachom spod labiek (zvuk škrabania), preletí cez hranu a dopadne (bežný doskok) → nádych → **otrasie sa**
      (`cat-shake`: zatvorené oči, telo sem a tam, zježená srsť; sivé zrnká prachu, zvuk) → „Uf, to bolo tesné!“ →
      „Ešte šťastie, že tu bol ten otvor.“ (en: „Phew, that was close!“ · „Lucky that hole was there.“). Trvá asi 6 s
      s čítaním. Esc ju preskočí.
    - **Spawn levelu 2** sa posunul zo stĺpca 3,5 na 10 (x 160): tam mačka po zošmyknutí dopadne, takže pri `'replay'`
      / `'retry'` / `?play=2` aj po preskočení stojí na tom istom mieste, pod hranou dosky. Pierka 4,5–6,5 ostali pod
      doskou (dá sa po ne vrátiť), skalný stĺp ich nezakrýva.
    - Nové grafiky: `cat-slide`, `cat-shake` (`tools/sprites.mjs`), `cave-slide`; zvuky `slide`, `shake`
      (`tools/sfx.mjs`). Udalosti `slide:start`, `slide:dust`; podnet scénky `shake`. Test API `player.sliding`.
    - Testy: unit `cutscene.test.ts` (krok `slide`: t², let po hrane až do dopadu, nikdy neuviazne; scénka levelu 2);
      e2e `tests/e2e/slide.spec.ts` (nová hra na leveli 2: šmýka sa naklonená dole a doprava, nič nezbiera, dopadne pri
      spawne, otrasie sa, dve repliky, zvuky, potom hrá; Esc uprostred šmýkania; cesta z levelu 1 cez výsledky ju
      prehrá, replay levelu 2 nie).
    - Rýchlosť šmýkania, otrasenie a výzor dosky: čaká na playtest.
- [x] **8. Úvod súčasného levelu 2 v dátach** — skontrolovať, či stĺpce 0–29 (prvý stalaktit) sedia za šmykľavkou:
  štart, kontrolné body, `route.spec.ts` level 2.
  - **Stav (2026-12-05):** hotové spolu s krokom 7. Jediná zmena v dátach: spawn zo stĺpca 3,5 na 10 (pod hranu dosky).
    Pierka, prvý stalaktit (17,5) a kontrolné body (61, 98, 133, 171) ostali; `route.spec.ts` „level 2“ prejde celý.

### Fáza C — ďalšie semienka a koniec

- [x] **9. Semienka pre levely 3–5** — podľa tvojich nápadov (doplníme do tabuľky vyššie). Buď scény #5–#7 v réžii z
  kroku 3, alebo scénky v leveli zo systému z kroku 4.
  - **Rozhodnuté (2026-12-05):** tri scénky v leveli (tabuľka, riadky 5–7):
    - **Začiatok levelu 3** (`'new'` / `'next'`): mačka vyjde z jaskyne, ďaleko pred ňou sa zaleskne modré pierko, pri ňom
      sedí sojka; replika „Tento les vôbec nepoznám… Ale to pierko! Vtáčik je niekde blízko.“ (neskôr zrušená); vtáčik zaštebotá a na konci
      scénky odletí hlbšie do lesa. Bez scénky (replay, retry) tam vtáčik nie je.
    - **Koniec levelu 3** (Tiled `scene` pri brehu): vtáčik priletí na špic lodičky, zaštebotá; repliky vtáčika „Čip čip
      čip!“ (nový hovoriaci: portrét sojky, hlas zo štebotu) a mačky „Ekekek kekeke!“ (cvakanie, vlastný hlas); mačka
      skočí do lodičky → výsledky.
    - **Začiatok levelu 5** (`'new'` / `'next'`): mačka vyskočí z lodičky na mólo, ovonia vzduch (nová animácia), replika
      „Cítim vôňu domova.“
  - Spoločné: vtáčik v leveli (Tiled bod `bird`, riadený podnetmi scénky: prílet, štebot, odlet), pomenované miesta
    levelu (Tiled bod `place`), cieľ dosiahnutý posledným krokom scénky ju ukončí. Test: e2e každej scénky; screenshoty.
  - **Stav (2026-12-05):** hotové.
    - Scénky: `dusk-arrive` (otvorenie levelu 3), `boat-bird` (Tiled `scene` na brehu, stĺpec 184), `jetty-home`
      (otvorenie levelu 5); obe otvorenia na `['new', 'next']`. Repliky `birdChip`, `catChatter`, `smellHome` v sk aj en
      („Čip čip čip!“ je môj prepis tvojho „chip chip chip“; za „Cítim vôňu domova“ som pridal bodku). Replika mačky na
      začiatku levelu 3 bola po kroku 9 zrušená (to isté hovorí scéna `dusk` tesne pred ňou), rovnako scéna `dawn` pred
      levelom 5 (to isté hovorí replika `smellHome`).
    - Nový krok scénky `place` (mačka sa ocitne na x, na zemi; z jaskyne, v lodičke) a podnety `emerge` (mačka sa vynorí
      z tmy), `glint` (Tiled body `glint` sa zalesknú: hviezdička + iskry), `sniff` (zvuk). Pomenované miesta: `goal`,
      `spawn` a Tiled body `place` (level 3: `cave`, `shore`; level 5: `boat`).
    - Vtáčik: `src/core/birdFlight.ts` (čistá logika: away → arriving → perched → leaving → gone), `src/entities/PerchBird.ts`
      (Tiled bod `bird`, meno = id; vlastnosti `arrives` a `opening`; podnety `<id>:in|chirp|off`), `BIRD_PROP`.
    - Scénka, ktorej posledný krok (chôdza / skok) vedie do cieľa, skončí s levelom (`Cutscene.finishing`); preskočená
      scénka, ktorá končí v cieli, level tiež ukončí.
    - Hovoriaci `bird` (portrét sojky `portrait-bird`, hlas `voice-bird-1..3`); mačka má nové tváre `chatter` (rozšírené
      zreničky, cvakajúca čeľusť) a `happy` (privreté oči) a hlas podľa nálady (`moodVoice`: `voice-chatter-1..2`). Nová
      animácia `cat-sniff`.
    - Test API `birds`, `cutsceneLog.glints`. Testy: unit `birdFlight.test.ts`, `cutscene.test.ts` (krok `place`,
      `finishing`, každé miesto, vtáčik a záblesk scénky existuje v leveli, kde hrá; počty snímok portrétov z PNG);
      e2e `tests/e2e/levelscenes.spec.ts` (päť testov: obe otvorenia, Esc, vtáčik na lodičke, Esc na brehu).
    - Načasovanie, výzor záblesku a sedenie vtáčika na špici lodičky: čaká na playtest.
- [x] **10. Epilóg (#8)** — po vstupe do chalúpky (`Homecoming`) scéna epilógu, potom „Mačka je doma!“ a titulky ako
  doteraz. Test: e2e (`home.spec.ts`): chalúpka → epilóg → záver; Esc ho preskočí.
  - **Stav (2026-12-05):** hotové.
    - `STORY.EPILOGUE` (scéna `epilogue`, pred žiadnym levelom, hrá hudba záveru): `Game` po zavretí dverí spustí scénu
      `Story` s `{ story: 'epilogue' }` a tá po poslednej vete (alebo Esc) prejde do `Ending`. Hrá sa po každom vstupe
      do chalúpky (aj pri `?play`), lebo je súčasťou konca hry.
    - Texty z tabuľky (riadok 8): „Doma bola teplá miska a svetlo v okne.“ · „A na parapete sedel modrý vtáčik — tentoraz
      ako kamarát.“; po anglicky "At home there was a warm bowl and a light in the window." · "And on the windowsill sat the
      little blue bird — a friend this time."
    - Záber: set `homecoming` (chalúpka s otvorenými dverami a svietiacim oknom, pri dverách miska s parou). Veta 1: mačka
      chlípe z misky (`cat-eat`). Veta 2: priletí vtáčik a sadne si na parapet, mačka zdvihne hlavu, vtáčik dvakrát
      zaštebotá.
    - Nové grafiky: `cat-eat` (`tools/sprites.mjs`), miska `bowl` s parou (`tools/dawn.mjs`, `HOME.BOWL`).
    - Testy: unit `story.test.ts` (epilóg nie je pred levelom, má hudbu záveru a záber pri miske); e2e `home.spec.ts`
      (epilóg celý: miska, vtáčik na parapete, štebot, potom záver; Esc ho preskočí); `skipEpilogue()` v
      `tests/e2e/flow.ts` pre špecifikácie, ktoré idú do záveru (levels, route, tap: ťuk = celá veta).
    - Načasovanie a výzor: čaká na playtest.
- [x] **11. Mobil a jazyky**
  - Ťuk = ďalej; tlačidlo „Preskočiť“ na dotykovej obrazovke (scény aj scénky).
  - Kontrola, že sa texty scén aj dialógového okna zmestia (`language.spec.ts`: sk/en × počítač/telefón).
  - Test: `tap.spec.ts`, `language.spec.ts`.
  - **Stav (2026-12-05):** hotové.
    - Scéna medzi levelmi: ťuk kamkoľvek = celá veta / ďalšia (ako Enter), tlačidlo „Preskočiť“ (po anglicky „Skip“) v pravom
      hornom rohu nad oblohou = Esc. Ťuk na tlačidlo sa neráta aj ako ťuk na obrazovku.
    - Scénka v leveli: kým beží (`state.inCutscene`), scéna `Touch` neukazuje krížik ani tlačidlá (mačku vedie skript),
      len „Preskočiť“ pod dialógovým oknom (zarovnané s jeho pravým okrajom); ťuk kamkoľvek inde = Enter (dopíše repliku,
      potom ďalšia). Rátajú sa len ťuky, ktoré začali počas scénky: palec zdvihnutý z krížika repliku nepreskočí. Test API
      `touch.mode` je vtedy `'scene'`, tlačidlo je v `taps.Touch.skip` (v scéne medzi levelmi `taps.Story.skip`).
    - `TAP.SKIP` v constants (okraj, výška tlačidla v scéne a v leveli), text `skip` v `texts.ts`, pomocník `skipButton()`
      v `src/systems/tap.ts`.
    - Testy: `tap.spec.ts` (príbeh ťukaním: veta, ďalšia, „Preskočiť“; úvodná scénka levelu 1 len s tlačidlom; scénka s
      replikami: ťuk dopíše, ďalší ťuk ďalej, „Preskočiť“ ju ukončí a mačka sa nepohne); `language.spec.ts` prejde každú
      vetu každej scény (aj epilóg) a každú repliku pre sk/en × počítač/telefón: veta je celá v tmavom páse, replika celá v
      dialógovom okne a na telefóne je tlačidlo na obrazovke (pod oknom). `tests/prod/build.spec.ts` už nečaká na koniec
      úvodnej scénky, ťukne na „Preskočiť“.
- [x] **12. Finálna kontrola M12** — celá sada testov, `npm run test:prod`, hárok screenshotov všetkých scén a
  scénok v oboch jazykoch, tvoj playtest (čítanie textov, tempo).
  **Stav (2026-12-05):** hotové, okrem playtestu. Celá sada: 228 unit testov a 314 e2e. Jeden e2e test zlyhal na
  časovaní, nie na príbehu: `music.spec.ts` („held forest loop last“) pustil zadržanú slučku lesa hneď, ako sa ukázal
  úvod, a pod záťažou celej sady ešte nedobehla hudba záveru. Test teraz najprv počká na všetky ostatné skladby;
  3× za sebou prešiel. `npm run test:prod` prechádza. Hárok screenshotov (každá veta scén medzi levelmi, kroky a
  repliky scénok v leveloch, epilóg a záver; sk aj en, 46 záberov na jazyk) bol nasnímaný z hry a skontrolovaný:
  texty sa zmestia, scény sú čitateľné. Poznámka na playtest: dlhá pomlčka „—“ vo vetách vyzerá v písme Pixelify
  ako krátka „-“.

### Predvolené rozhodnutia M12 (zmeníme, ak pri playteste nebudú sedieť)

- Scéna medzi levelmi trvá ~8–15 s, scénka v leveli ~4–8 s. Obe idú samy; Enter / ťuk zrýchli, Esc preskočí.
- Scény a úvodné scénky sa hrajú pri vstupe z úvodu alebo z výsledkov (aj opakovane). Prepínač „príbeh zap / vyp“ zatiaľ
  nie (stačí Esc); ak bude chýbať, pridáme ho do Nastavení.
- Scénka na konci levelu (sova) sa hrá pri každom dokončení levelu 1.
- Text scén je dole na tmavom páse, 24 px (kvôli mäkčeňom na veľkých písmenách). Dialógové okno v leveli má tiež 24 px.
- Útek pred sovou je skriptovaný, mačka v ňom nemôže zomrieť. Hrateľná naháňačka so sovou by bola nápad na neskôr (súvisí
  s plánovaným levelom „útek pred zverou“).
- Vtáčik sa v samotných leveloch zatiaľ neobjavuje (nápad do backlogu).

### Oprava po M12: orezaná hra na iPhone (2026-12-05)

- Hlásenie: na iPhone vo Firefoxe (na šírku) ostáva hore lišta s adresou a hra je orezaná hore aj dole.
- Príčina: na iPhone sa celá obrazovka nedá zapnúť v žiadnom prehliadači (Apple ju dovolí len videu) a Firefox kladie lištu
  cez stránku, takže hra rátala s väčšou výškou, než je vidno.
- Oprava: `src/systems/viewport.ts` nastaví veľkosť a polohu hry podľa časti stránky, ktorú prehliadač naozaj ukazuje
  (`visualViewport`); hra sa do nej zmestí celá (po stranách čierne pásy) a drží sa mimo výrezu a zaoblených rohov
  (`public/style.css`). Naozaj celá obrazovka na iPhone: Zdieľať → Pridať na plochu; hra má na to manifest
  (`public/manifest.webmanifest`: celá obrazovka, na šírku).
- Testy: `tests/e2e/viewport.spec.ts` (lišta cez stránku: hra je celá pod ňou, po zmiznutí lišty opäť celá výška),
  `tests/prod/build.spec.ts` (manifest a jeho ikony). Na skutočnom iPhone: čaká na skúšku po nasadení.

## Milestone 13 — „Útek pred medveďom“

> Stav: **HOTOVÝ** (2026-12-06, okrem playtestu celej hry), navrhnuté a schválené 2026-12-05. Rozsah: [ADR 0019](decisions/0019-rozsah-m13.md).

Nový level 3 medzi jaskyňou a lesom za súmraku. Mačka v hlbinách jaskyne zobudí medveďa a uteká pred ním chodbou
k ústiu jaskyne. Pohľad je pseudo-3D: kamera je pred mačkou a pozerá späť, takže mačka beží k hráčovi a za ňou
dupe medveď. Ďalšie levely sa posunú o jedno (spolu ich bude šesť).

Dohodnuté 2026-12-05:
- Mačka beží k hráčovi. Medveď je stále vidno za ňou.
- Medveď sa zobudí v úvodnej scénke nového levelu. Level 2 skončí vstupom hlbšie do tmavej chodby.
- Koniec: skok cez priepasť pri ústí jaskyne, medveď zastane na kraji a zareve.
- Zásah = život dole (veľká mačka sa len zmenší), pokračuje sa od checkpointu.
- ← → plynulo do strán, skok. Mňau a pazúriky nie.
- Pierka a jedno klbko, bez zlatej rybičky. Asi 2 minúty, 3 checkpointy.

### Fáza A — rámec a beh

- [x] **1. Nový level 3 a posunutie ostatných** — `LevelDef` druhu `chase`, prázdna scéna `Chase` (greybox: rovná
  chodba, mačka ako obdĺžnik), `levelScene(n)`. Les za súmraku, plavba a svitanie sa posunú na 4–6: `LEVELS`,
  `STORY.SCENES` (`before`), názvy levelov v `texts.ts`, `?play=n`, `landmarks(n)` a všetky testy levelov 3–5. Uložený
  postup sa prevedie, aby nikto neprišiel o odomknutý level (kto mal odomknutý les za súmraku alebo ďalší, má ho aj
  teraz a k tomu útek).
  Test: hra ide celá od začiatku do konca (aj cez nový prázdny level), staré uložené číslo levelu sa správne prevedie
  (unit test), výber levelu na úvode ponúka šesť levelov.
  Stav (2026-12-05): levely majú mená (`id`: forest, cave, bear, dusk, river, dawn; `LEVEL_ORDER`, `levelOf()`). Príbeh
  (`STORY.SCENES`, `STORY_SETS`) a testy ukazujú na level menom, nie číslom, takže ďalší vložený level už nič neposunie;
  `?play=dusk` spustí level podľa mena. Kľúče máp a trás ostali (`level3` = les za súmraku, `level4` = plavba, `level5` =
  svitanie), lebo uložené zlaté rybičky majú id `<mapa>:<n>`. Nový druh levelu `chase` (`ChaseLevelDef`, trasa
  `src/levels/bear.json`, 2400 px) hrá scéna `Chase`: zatiaľ greybox zhora (chodba, mačka ako obdĺžnik, podlaha ubieha
  hore, svetlý cieľ). Mačka beží sama 200 px/s, ← → do strán (`steer()` z plavby, steny ju zastavia), skok (`Hop`),
  koniec trasy = výsledky, odtiaľ scéna `dusk` a les za súmraku. Pauza, HUD, dotykové tlačidlá (rozloženie ako na
  lodičke) a otočenie telefónu fungujú ako pri plavbe. Uložený postup: `migrateUnlocked()` pri štarte posunie starý
  uložený level (3 → 4 atď.; kto mal jaskyňu, ostáva pri nej), verzia zoznamu levelov sa ukladá zvlášť
  (`lost-cat:level-order`) a vymazanie postupu ju nechá. Test API `chase`, `teleport(x, z)`. Testy: unit (prevod
  postupu, poradie levelov, príbeh podľa mien), `chase.spec.ts` (beh, steny, skok, pauza, koniec → `dusk` → level 4,
  reštart 10×, starý uložený postup), prepísané testy levelov 3–5 na mená; celá sada prechádza (325 e2e, 234 unit).
- [x] **2. Beh k hráčovi** — perspektíva s kamerou pred mačkou a nad ňou (čistá funkcia v `src/core/`, zovšeobecnená
  z plavby, unit testy), mačka beží sama stálou rýchlosťou, ← → plynulo do strán, skok, steny chodby ju zastavia.
  Prekážka sa objaví dole a k mačke dorazí asi o 1,2 s (nastaví sa vzdialenosťou kamery). Dotykové ovládanie ako na
  lodičke (kríž do strán + skok). HUD pri úteku bez lišty mňaukania (mňau sa tu nepoužíva). Test API `chase`.
  Test: mačka beží, ← → ju posunú, skok ju zdvihne a vráti; stena chodby ju zastaví; na telefóne fungujú tlačidlá.
  Pocit: overené playtestom.
  Stav (2026-12-05): `chaseProject()` v `src/core/chase.ts` je projekcia z plavby so zrkadlenou vzdialenosťou (oko je
  pred mačkou a pozerá späť). Úbežník je na riadku 40, nohy mačky na riadku 118 (horná polovica obrazovky). Vzdialenosť
  oka (~363 px) sa odvodí z `CHASE.VIEW.REACTION_S` 1,2 s (`camDistFor()`): podlaha na spodnom okraji je 240 px pred
  mačkou. Greybox: chodba vysoká 120 px z pásov (podlaha, steny, strop) od zadného konca (1600 px za mačkou, mizne do
  tmy) po kúsok za spodný okraj. Kreslí sa od zadu dopredu, pásy podlahy sa striedajú a ubiehajú k úbežníku. Mačka je
  zatiaľ obdĺžnik s tieňom, ktorý pri skoku ostáva na zemi. Cieľ je svetlá podlaha, ktorá príde zdola. Pri úteku HUD
  nemá mňau (`levelHasMeow()`) a dotykové ovládanie má vlastné rozloženie `run`: kríž len do strán, skok a pauza, bez
  mňau a pazúrov. Test API `chase.camDist`, `chase.bands`, `hud.meowShown`. Testy: `chase.test.ts` (projekcia,
  reakčný čas, prúdenie podlahy, hmla), `chase.spec.ts` (pohľad, bez mňau), `touch.spec.ts` (útek na telefóne).
  FPS 60. Pocit: čaká na playtest.
- [x] **3. Medveď** — beží za mačkou v pevnej vzdialenosti a občas sa natiahne bližšie (revanie, tlak). Zakopnutie
  o malú prekážku mačku spomalí a medveď sa priblíži. Mačka sa časom zase vzdiali, ale druhé zakopnutie, kým je medveď
  blízko, znamená, že ju chytí. Logika v `src/core/` (unit testy). Zásah = život dole alebo zmenšenie veľkej mačky,
  návrat na checkpoint s medveďom kúsok za mačkou, chvíľu nezraniteľná.
  Test: zakopnutie priblíži medveďa, druhé zakopnutie zblízka stojí život, po chvíli bez zakopnutia sa medveď vzdiali,
  checkpoint vráti mačku aj medveďa na začiatok úseku.
  Stav (2026-12-05): `BearChase` v `src/core/bear.ts` (čistá logika, `tests/unit/bear.test.ts`), ladenie `CHASE.BEAR`.
  Medveď beží 100 px za mačkou. Zakopnutie spomalí mačku na 45 % na 0,5 s, takže medveď sa priblíži na 45 px
  (blízko = pod 60 px). Potom mačka naberá 25 px/s, kým nie je zase 100 px pred ním. Druhé zakopnutie, kým je medveď
  blízko, ho dostane na 10 px, a to je chytenie. Občas sa natiahne (výpad o 30 px s revaním, pevný rytmus asi
  každých 4,5 s). Výpad je len na pohľad a nikdy nesiahne až na mačku. Chytenie: veľká mačka sa len zmenší a medveď
  odskočí na 100 px. Inak život dole a všetko na 0,9 s zastane (mačka červená). Potom návrat na posledný checkpoint
  (z 800 a 1600 v `bear.json`, pásik na podlahe sa rozsvieti), medveď 170 px za mačkou, ktorý sa postupne dotiahne.
  Mačka 1,6 s bliká a nič ju nezhodí. Pri 0 životoch nasleduje game over. Klbko vlny v trase (x 40, z 1100) mačku
  zväčší. Udalosti `chase:stumble`, `chase:caught`, `chase:checkpoint`, `bear:roar`. Test API `chase.bear` (gap, x,
  z, close, lunging), `stumbling`, `caught`, `invulnerable`, `big` a `stumble()` (zakopnutie bez prekážky, do kroku
  4). V greyboxe je medveď hnedý kváder za mačkou. Testy: 5 unit (`bear.test.ts`), 5 e2e (`chase.spec.ts` "the bear").
  Unit 244 zelených, e2e chase, touch, boot, performance a river 61 zelených. Pocit (vzdialenosť, výpady): čaká na
  playtest.
- [x] **4. Prekážky** — v trase (dátový súbor ako `level4.json` dnes):
  - balvany: treba obísť, náraz stojí život;
  - kamienky a korene: zakopnutie, dajú sa preskočiť;
  - pukliny cez celú chodbu: treba preskočiť;
  - padajúce stalaktity: najprv tieň na zemi, potom dopadnú.
  Kolízie v súradniciach chodby (čistá logika, unit testy).
  Test: každý druh prekážky robí, čo má (obísť, preskočiť, zakopnutie, tieň pred dopadom).
  Stav (2026-12-05): typy vecí v trase (`ChaseThing` v `src/core/chase.ts`): `boulder` (x, z), `pebbles` a `root` (x, z,
  width), `crack` (z, cez celú chodbu), `stalactite` (x, z). Rozmery a ladenie sú v `CHASE.OBSTACLE`, `CHASE.CRACK`
  a `CHASE.STALACTITE`. Balvan je vysoký 40 px, vyšší ako skok (24 px): treba ho obísť, náraz stojí život. Kamienky
  (6 px) a koreň (10 px) mačka preskočí. Ak ich nepreskočí, raz o ne zakopne (bez straty života, medveď sa priblíži).
  Puklina je 40 px pozdĺž chodby. Ak je mačka nad ňou na zemi, spadne a stratí život, aj keď je veľká (ako jama).
  Jeden skok ju preskočí aj pri zakopnutí (unit test). Stalaktit sa začne triasť, keď je mačka ~190 px pred ním
  (vzdialenosť sa odvodí z trasenia 0,6 s a času pádu). Na zemi sa ukáže tieň a rastie. Stalaktit dopadne práve
  vtedy, keď by tam mačka bežiaca plnou rýchlosťou dobehla: krok nabok ju zachráni. Pád riadi `StalactiteLife`
  z levelu 2. Kolízie sú čisté funkcie (`chaseObstacle()`, `hits()` = `crashes()` z plavby, `overCrack()`,
  `fallTimeS()`, `stalactiteTrigger()`, `under()`). Pri zásahu sa všetko na 0,9 s zastaví (`CHASE.HURT_MS`; pri
  pukline mačka zmizne). Potom checkpoint: zakopnutia sa vynulujú a stalaktity visia znova. Nezraniteľná mačka
  prebehne balvanom aj pod stalaktitom, puklina ju zhodí vždy. Stratený život vezme aj veľkosť z klbka. Udalosti
  `chase:crash` (cause boulder/stalactite), `chase:fall`, `chase:stalactite` (phase), `chase:stumble` má `kind`.
  Test API `chase.hurt`, `chase.things` (s `phase` / `tripped`), `chase.dropTrigger`, `setChaseThings()` (spec si dá
  vlastné veci, nezávisle od návrhu levelu). `bear.json` má zatiaľ ukážkovú trasu s každým druhom prekážky (skutočný
  návrh je krok 10). Testy: 4 nové unit (`chase.test.ts`), 7 e2e (`chase.spec.ts` "obstacles"). Unit 248, e2e chase,
  touch, boot, performance, title, levels a music 85: všetko zelené. Pocit: čaká na playtest.

### Fáza B — vzhľad a zvuk

- [x] **5. Vzhľad úteku** — vlastná grafika (`tools/`): jaskynná chodba v perspektíve (steny, strop, zem s kamienkami,
  modrasté svetlo svietiacich kryštálov), mačka spredu (beh, skok, zakopnutie, zásah), medveď spredu (beh, natiahnutie
  s revaním), prekážky, checkpoint (napríklad kryštál, ktorý sa rozsvieti). Ku koncu pribúda mesačné svetlo z ústia
  jaskyne (svieti zo strany kamery na mačku a steny). Pixel art sa zväčšuje po celých krokoch ako na plavbe.
  Test: FPS ~60, test API `chase.art`. Vzhľad: overené playtestom.
  Stav (2026-12-05): grafiku kreslí `node tools/chase.mjs` (→ `public/assets/own/chase/`, `CHASE.ART`). Mačka spredu
  má 5 snímok (2 behu podľa prebehnutej vzdialenosti, skok, zakopnutie, zásah) a medveď 3 (2 behu, revanie pri výpade
  a pri chytení; zamračený, s tesákmi). Ďalej balvan, kamienky a koreň (dlaždice do šírky, `TileSprite`) a kryštál
  (tlmený / rozsvietený). Klbko a stalaktit sú obrázky z plošinových levelov. Chodbu stále kreslí Graphics, ale už
  nie ako greybox (`CHASE.LOOK`): skalné steny s náhodnými odtieňmi, podlaha s kamienkami, strop, pukliny so svetlým
  okrajom. Pozdĺž stien stoja svietiace kryštály (`wallCrystal()`, každý druhý slot po 90 px, pool 48 obrázkov)
  a pod každým je modrá kaluž svetla. Na checkpointe stoja dva veľké kryštály, ktoré sa po prebehnutí rozsvietia
  (pásik na podlahe je preč). Na poslednej štvrtine trasy farby postupne prechádzajú do mesačného svetla z ústia
  (`moonLight()`, `mix()`). Sprity sa zväčšujú `pixelScale()` ako na plavbe, hĺbka = vzdialenosť `z` a za mačkou sa
  stmievajú. Tiene sú elipsy v Graphics. Stalaktit, ktorý padá pred mačkou, je kvôli perspektíve vysoko na obrazovke
  a číta sa hlavne podľa tieňa (overiť playtestom). Test API `chase.art` (snímky mačky a medveďa, viditeľnosť, mierka,
  veci trasy, kryštály, mesiac). Testy: 2 unit, 3 e2e (`chase.spec.ts` "the look"). Unit 250, e2e (chase, touch, boot,
  performance s FPS > 55 vo všetkých leveloch, title, levels, music, river) 117: všetko zelené. Vzhľad: čaká na playtest.
- [x] **6. Zvuky a hudba** — dupot a revanie medveďa (hlasnejšie, keď je bližšie), zakopnutie, dopad stalaktitu,
  skok; nová rýchla naháňačková slučka v `tools/music.mjs`.
  Test: v leveli hrá nová slučka, zvuky v zázname `sfx`. Kvalita: overené playtestom.
  Stav (2026-12-05): nové zvuky v `tools/sfx.mjs`: `paws` (ťažký dopad labky), `roar` (vrčanie, ktoré narastie
  a zlomí sa), `stumble` (škrabot labiek a vyľakané „mrrp!“) a `bonk` (tupý náraz do skaly). Udalosť `bear:step` sa
  vyšle každých 52 px, ktoré medveď prebehne (`CHASE.SOUND`), teda asi 4× za sekundu. Dupot aj revanie sú tým
  hlasnejšie, čím je medveď bližšie (`bearLoudness()`: 20 % pri 170 px a ďalej, plná hlasitosť pri chytení).
  Pri chytení zareve naplno. Ostatné zvuky sú z hry: skok, dopad (polovičná hlasitosť), pád do pukliny (`fall`),
  stalaktit (`rumble` pri trasení, `shatter` pri dopade), checkpoint. Hudba `chase` v `tools/music.mjs`: prvú verziu
  („Útek“, s melódiou) nahradila „Tep“, vybraná z troch rytmických ukážok (A „Bubny“, B „Tep“, C „Štvanica“). Má 168
  BPM, e mol a 16 taktov (22,9 s), bez melódie. Bas pulzuje v šestnástinách s oktávovými skokmi cez Em–C–Am–H (po dva
  takty), kopák hrá na každú dobu, tlesknutia na 2 a 4, otvorené činely medzi dobami a údery dychov. V taktoch 9–10
  ostane len tlkot srdca a stúpajúci šum, potom sa všetko vráti s tomovými prechodmi. Bicie a údery majú vlastné
  hlasy (`run*` v `tools/music.mjs`). Hlasitosť je podobná ako pri boss slučke. Level 3 má
  `AUDIO.CHASE_MUSIC`, ktorú `MusicLoad` načíta na pozadí ako ostatné. Testy: 1 unit (`bear.test.ts`), 3 e2e
  (`chase.spec.ts` "sounds"), `music.spec` (prechod z jaskyne na útek). Unit 251, e2e (chase, music, codec, boot,
  performance, touch, title, river) 104 a `test:prod` (veľkosť stiahnutia): všetko zelené; po výmene hudby znova
  unit 251 a music, codec a zvuky úteku. Kvalita zvuku: čaká na playtest.

### Fáza C — príbeh a level

- [x] **7. Koniec levelu 2** — namiesto mesačného oblúka tmavý vstup hlbšie do jaskyne (vlastná grafika, napríklad
  stopy pazúrov na skale ako náznak). Úprava `route.spec` „level 2“.
  Test: cieľ levelu 2 funguje, `route.spec` prejde.
  Stav (2026-12-05): nový variant `tunnel` v `tools/exit.mjs` (`exit-tunnel.png`, 96×208 ako oblúk, ukotvený rovnako).
  Koncová stena jaskyne má nízke, rozoklané ústie do tmy, ktorá hustne od okraja dovnútra, a podlaha v ňom slabo
  pokračuje. Nad ústím sú tri ryhy od pazúrov, menšia sada je vpravo a dve ryhy na ľavom ostení. Na okraji visí chumáč
  hnedej srsti a pred ústím leží zopár kamienkov. Nie je tam mesiac ani svetelný lúč. `LevelDef.exit` dostal voľbu
  `fireflies: false` (`CaveExit` potom nevypúšťa svetlušky). Starý `exit-arch.png` ostal v repozitári (skript ho
  stále vie nakresliť), hra ho už nenačítava. Testy: `levels.spec` (textúra `exit-tunnel`, žiadne svetlušky,
  po cieli nasleduje útek) a `route.spec` „level 2“ (5 testov, posledný končí v tmavom ústí a overí, že ďalší je útek).
  Prešli `levels`, `owlchase`, `boot`, `slide` a `route` „level 2“.
- [x] **8. Úvodná scénka: medvedí brloh** — medveď spí (zZz), mačka sa potichu zakráda okolo, niečo ho zobudí
  (napríklad kamienok spod labky), medveď otvorí oči a zareve, mačka sa otočí ku kamere a útek začne. Krátka replika
  mačky (napríklad „Psst… tu niekto spí.“) a revanie medveďa v dialógovom okne s jeho portrétom. Hrá sa pri vstupe
  z úvodu alebo z výsledkov, Esc preskočí, Enter / ťuk zrýchli (ako ostatné scénky).
  Test: scénka sa zahrá a preskočí, po nej beží útek; po opakovaní levelu (R) ani po game over sa nehrá.
  Stav (2026-12-05): rozhodnutie z ADR 0019: scéna `Chase` používa ten istý `Cutscene` ako plošinovky (kroky wait,
  pose, say, cue). Pribudol krok `move` (mačka sa presunie na `x` / `z` za `ms`, plynulo; plošinovky pri ňom len čakajú)
  a `moveEnd()` (kde mačku nechá preskočenie). `ChaseLevelDef.opening` = `bear-den` na `new` a `next` (`?play` ho
  preskočí, ako pri ostatných leveloch). Priebeh: medveď spí tam, kde ho útek štartuje (`BEAR.GAP_PX` za štartom), nad
  ním zZz (`Snore`) a chrápanie. Mačka sa zakráda zďaleka (`CHASE.DEN.START`, póza `chase-sneak`), zastane a šepne
  „Psst… tu niekto spí.“, prejde popri medveďovi a kopne kamienok (`pebble`). Medveď otvorí oči, mačka sa obzrie
  (`chase-back`, zozadu), medveď sa vzoprie a zareve („Grrr… RRRAAAUUU!“ s jeho portrétom a vrčivým hlasom, otras
  kamery). Mačka sa otočí ku kamere a skočí na štart a útek začne. Hudba v brlohu mlčí a začne revom. Oko stojí bližšie
  pri brlohu (`DEN.EYE_Z`) a pri poslednom skoku ide za mačkou, takže pohľad útek prevezme bez skoku. Počas scénky
  stojí čas, HUD je skrytý a na telefóne je namiesto kríža len „Preskočiť“ (Touch `mode` 'scene'). Esc / P preskočí,
  pootočenie telefónu pozastaví. Nová grafika: mačka plazivo ×2 a zozadu, ležiaci medveď spiaci a bdelý
  (`tools/chase.mjs`), portrét medveďa (`tools/sprites.mjs`). Zvuky `voice-bear-1..3`, `snore`, `pebble`. Test API
  `cutscene` (aj pre `Chase`), `zzz`, `chase.den` (`bear`, `eyeZ`). Testy: 4 unit (`cutscene.test.ts`: `move`,
  `moveEnd`, preskočenie, skript `bear-den`) a `tests/e2e/den.spec.ts` (4: celá scénka, Esc, bez `?play` / R / game
  over a z jaskyne áno, telefón). Prešli unit (255), den, chase, music, story, touch, tap, language, cutscene,
  levelscenes, opening, boot (81) a performance (na druhý pokus: prvý padal aj v lese a jaskyni, keď bol stroj vyťažený).
  Dojem a tempo scénky: čaká na playtest.
- [x] **9. Živšia jaskyňa** (pridané 2026-12-05 po playteste krokov 1–8: chodba vyzerala ako striedanie sivých pásov
  so svetielkami) — nepravidelné skalné steny s vrstvami a výčnelkami, kvaple zo stropu, stalagmity a kvapľové stĺpy pri
  stenách, sutina, kaluže na podlahe, kvapky vody zo stropu, kryštály v rôznych farbách a veľkostiach s tmavšími úsekmi,
  tma hustnúca k okrajom obrazovky. Ozdoby sú pri stenách a nikdy nevyzerajú ako prekážky. Netopiere (len pre radosť,
  ako zvieratká na rieke): visia zo stropu a pri behu popod ne sa splašia a preletia okolo kamery, občas preletí kŕdeľ
  chodbou preč od kamery, pri reve medveďa v brlohu vyletí roj. Zvuky: šuchot krídel, pišťanie, kvapky.
  Test: ozdoby a netopiere sa ukážu, netopier sa splaší pred mačkou, kŕdeľ preletí, roj pri reve; FPS ~60.
  Stav (2026-12-05): čistá logika `src/core/cave.ts` (deterministická, hashe slotov, rovnaká pri každom behu), ladenie
  `CHASE.CAVE`. Steny idú rovno hore do `WALL.FROM` výšky (priestor mačky), potom sa nakláňajú dnu o 0–`BULGE_PX`,
  plynulo sa meniacich pozdĺž chodby (`wallBulge()`, `wallAt()`); horná časť je tmavšia, farba skaly sa pomaly mení,
  pozdĺž stien bežia tmavšie vrstvy (`STRATA`, mierne zvlnené) a podlaha pri stenách tmavne. Ozdoby (`caveDecor()`):
  stalagmity, kvapľové stĺpy, sutina pri päte steny a malé kvaple pod okrajom stropu, všetky bližšie k stene, než
  môže prísť stred mačky. Kryštály v úsekoch `CRYSTAL.STRETCH_PX` (tmavé / stredné / svetlé, `crystalShare()`) v troch
  farbách (modrá, fialová, tyrkysová) a rôznej veľkosti, každý so svetlom svojej farby. Kaluže pri stenách s odleskom,
  kvapky zo stropu s krúžkom na podlahe (`drop()`, zvuk `drip` blízko mačky, udalosť `cave:drip`). Vinetácia (plátno
  `chase-vignette` nad všetkými spritmi; dialógové okno má teraz voliteľnú hĺbku, aby bolo nad ňou). Netopiere
  (`CaveBat`): visia pod stropom, keď mačka vbehne popod netopiera, splaší sa (pišťanie), klesne a preletí okolo nej
  ku kamere. Občas (`flockAt()`) priletí zdola kŕdeľ (`BatFlock`, šuchot krídel `flutter`) a odletí chodbou nad mačkou
  a medveďom do tmy. V brlohu visí nad medveďom `BATS.DEN.COUNT` netopierov, mačku si nevšímajú a rev ich všetky
  vyplaší ku kamere (pri preskočení scénky zmiznú). Udalosť `cave:bats` (`count`). Nová grafika v `tools/chase.mjs`:
  kryštál fialový a tyrkysový, stalagmit, stĺp, kvaple, sutina, netopier spredu (visí, krídla hore, krídla dole).
  Zvuky `flutter`, `drip`. Test API `chase.cave` (ozdoby, kaluže, kvapky, netopiere, kŕdle, netopiere brlohu,
  vinetácia). Testy: `tests/unit/cave.test.ts` (13) a `tests/e2e/cave.spec.ts` (4: ozdoby, voda a vinetácia; netopier
  sa splaší a preletí; kŕdeľ; roj pri reve). Prešli unit (268), cave, chase, den, music, touch, language, cutscene,
  levelscenes, boot, story, tap (93), performance (10; level bear aj 3× bez opakovania) a `test:prod`.
  Dojem (tma, hustota ozdôb, netopiere): čaká na playtest.
- [x] **10. Koniec úteku** — pri ústí jaskyne puklina, ktorú mačka preskočí (posledný skok ide sám, ak ho hráč nestihne,
  nie je to smrť). Medveď zastane na kraji a zareve, mačka vybehne von. Potom výsledky a les za súmraku ako doteraz
  (mačka vyjde z ústia jaskyne). Scéna `dusk` pred lesom za súmraku ostáva.
  Test: koniec úteku → výsledky → scéna `dusk` → level 4.
  Stav (2026-12-05): čistá logika `src/core/finale.ts` (`ChaseFinale`: fázy run → approach → leap → escape → done,
  `hopDistance()`), ladenie `CHASE.FINALE`. Koniec trasy (`route.length`) je bližší okraj priepasti (`CHASM_PX` = 56,
  širšia ako puklina; skok pri plnej rýchlosti unesie mačku ~100 px), za ňou `LIP_PX` skaly a ústie jaskyne. Na poslednej
  dĺžke skoku pred okrajom už nič nebolí ani nepodrazí, mačka beží plnou rýchlosťou (ani zakopnutie by neskrátilo skok).
  Skok stlačený priskoro (dopadol by do priepasti) počká, kým ju preskočí; ak hráč neskočí, mačka skočí sama
  `TAKEOFF_PX` pred okrajom. Smrť v priepasti teda nie je možná (unit test skúša stlačenie v každom bode). Oko zastane
  `EYE_STOP_PX` pred ústím, takže koniec vidno zvonku: útes okolo ústia s otvorom v tvare oblúka (Graphics, vrstvy skaly,
  popínavé rastliny), vonku tráva v mesačnom svetle (`OUTSIDE_MOON`), vnútri tmavšie (`MOON.MAX` znížené na 0,22).
  Priepasť má steny klesajúce do tmy (`FACE_SLICES`). Medveď dobehne k okraju (`BEAR_STOP_PX`), zastane a zareve (otras
  kamery), mačka zoskočí na druhú stranu a vybehne ústím popri kamere; keď zmizne (`OUT_PX`), o `HOLD_MS` prídu výsledky.
  Vlastný obrázok `exit-arch` sa nepoužil (je zboku): ústie spredu je nakreslené v scéne. Kryštály, ozdoby, netopiere
  a kaluže končia pri priepasti. Udalosť `chase:escape`; `chase:jump` má `auto`. Test API `chase.finale`. Testy:
  `tests/unit/finale.test.ts` (6) a `tests/e2e/finale.spec.ts` (3: sám skočí a medveď zareve a výsledky; priskorý skok
  počká; na konci nič nebolí); cesta výsledky → scéna `dusk` → level 4 je v `story.spec.ts`. Prešli unit (274), finale,
  cave, chase, den, story, music, levels, touch, language, levelscenes, boot, tap (102), performance, route „level 2“
  a `test:prod`. Dojem z konca (tempo, revanie, záber zvonku): čaká na playtest.
- [x] **11. Level 3 „Útek pred medveďom“** — asi 2 minúty, 3 checkpointy, prvky prídu postupne (balvany → kamienky
  a korene → pukliny → stalaktity → všetko spolu), pierka (~70–80 bodov), jedno klbko. Návrh trasy je skript (JSON je
  jeho výstup).
  Test: `route.spec` „level 3“ prebehne level po úsekoch malým botom bez zásahu. Férovosť a obtiažnosť: overené
  playtestom.
  Stav (2026-12-05): trasu kreslí `node tools/bear-route.mjs` do `src/levels/bear.json` (JSON je zdroj pravdy; skript
  ho pri ďalšom spustení prepíše). 24000 px (asi 2 minúty pri 200 px/s), checkpointy 6000, 12000, 18000. Úseky:
  1. balvany (jeden v ceste, dvojice s uličkou, slalom);
  2. kamienky a korene (obísť alebo preskočiť, korene cez celú chodbu treba preskočiť, aj s balvanmi);
  3. pukliny (najprv osamote, potom s balvanmi a kamienkami pred nimi), klbko bokom pri 12850;
  4. stalaktity (najprv po jednom, dvojica), potom všetko spolu; posledných 700 px pred priepasťou je voľných.
  Pierka v behu (nový druh vecí trasy `feather`: `value`, voliteľne `h`): ležia na zemi a ukazujú cestu okolo
  prekážok, alebo sa vznášajú vo výške skoku (`CHASE.FEATHER.HIGH_PX`) nad tým, čo treba preskočiť; berú sa ako všade
  (`state.collect`, `coin:collect`, život za každých 50 bodov), ostávajú zobraté aj po chytení. Spolu 63 pierok =
  80 bodov (dve strieborné, jedno zlaté nad puklinou pri 15150). Čistá kontrola `featherReach()` v `src/core/chase.ts`.
  Test API: veci trasy majú `collected`. `route.spec` „level 3“: robot `__bot.run(toZ)` (vyberie najvoľnejší pruh medzi
  balvanmi a padajúcimi stalaktitmi, nejde cez balvan tesne pred sebou, skáče pukliny a kamienky / korene vo svojom
  pruhu asi 50 px pred nimi). Päť testov: rozloženie levelu (dĺžka, 3 checkpointy, body, jedno klbko, druhy prekážok
  po úsekoch) a štyri úseky bez straty života, posledný až po výsledky. Unit testy: `featherReach`, veci trasy v chodbe,
  skoky cez celú chodbu aspoň 160 px od seba. Prešli unit (276), celý `route.spec` s „level 3“ (5) a chase, den, finale, cave, levels, story, music, touch, language,
  coins, audio, boot (spolu 136), performance (10) a `test:prod`.
  Férovosť a obtiažnosť: čaká na playtest.

- [x] **12. Zošmyk do hlbín a zrútenie stropu** (dohodnuté 2026-12-05) — od tretiny levelu ide útek rýchlejšie, ako
  vodopád v plavbe po rieke. Po prvej tretine sa dno chodby zlomí do strmého mokrého žľabu: mačka sa šmýka dole (vlastný
  obrázok, skákať sa nedá, do strán áno, pierka v žľabe), medveď sa šmýka za ňou, obraz sa trasie, pohľad dobieha
  klesajúce dno; dole mačka beží rýchlejšie (asi 250 px/s namiesto 200) a chodba ďalej mierne klesá. Po druhej tretine
  sa za mačkou zrúti strop: veľké zatrasenie, rachot, medveď zareve, z povaly padajú kamene za mačkou (len na pohľad,
  nezrania) a od tej chvíle sa beží ešte rýchlejšie (asi 300 px/s); kamene padajú za mačkou až do konca. Rýchlosť je
  funkcia miesta v chodbe (čistá logika), takže po chytení pred zošmykom sa ide znovu pomaly. Pohľad sa od rýchlosti
  vzďaľuje tak, aby reakčný čas ostal 1,2 s; stalaktity sa trasú podľa rýchlosti tam, kde visia. Trasa sa prepočíta tak,
  aby medzery medzi prekážkami ostali v čase rovnaké (level ostane asi 2 minúty, len bude dlhší v px); žľab a miesto
  zrútenia ostanú voľné. Nové zvuky: rachot, padajúce kamene.
  Test: unit (rýchlosť a dno po celej chodbe, rozvrh padania kameňov, trasa a profil rýchlosti sedia), e2e: zošmyk
  (bez skoku, rýchlejšie, dno klesá, udalosti), zrútenie (udalosti, kamene padajú za mačkou a nezrania), `route.spec`
  „level 3“ prejde celý level. Pocit rýchlosti: overené playtestom.
  Stav (2026-12-05): miesta sú v leveli (`bear.json` `descent`: žľab pri 8000 px, zrútenie pri 18236 px), ladenie
  `CHASE.DESCENT`, čistá logika `src/core/descent.ts`: `speedAt()` (200 → v žľabe až 380 → 250, od zrútenia 300),
  `floorAt()` (žľab 560 px dlhý a 150 px hlboký, potom mierny sklon až po zrútenie), `headroomAt()` (strop nad žľabom ostáva
  hore, vznikne vysoká sieň; inak by pohľad pred mačkou skončil nad stropom), `travelS()`, `rocksOf()` / `rockFall()`.
  Medzera medveďa sa ráta pri základnej rýchlosti, takže zakopnutie stojí rovnako aj pri 300 px/s. Pohľad dobieha klesajúce
  dno s oneskorením a vzďaľuje sa podľa rýchlosti (najviac ako pri 300 px/s). Trasenie pri zošmyku a zrútení hýbe pohľadom,
  nie kamerou (silné trasenie kamery ukazovalo čierny okraj obrazovky). Nové obrázky (`tools/chase.mjs`): mačka a medveď
  v žľabe, kus povaly; zvuky (`tools/sfx.mjs`): `chute`, `cave-in`, `rockfall`; udalosti `chase:slide`, `chase:slide-end`,
  `chase:collapse`, `chase:rockfall`. Trasa (`tools/bear-route.mjs`) sa píše v „u“ (px pri 200 px/s) a prepočíta sa tým istým
  profilom rýchlosti: level má 30122 px, stále asi 2 minúty, checkpointy každých 30 s (6000, 13236, 21122); v žľabe sú len
  pierka (65 pierok = 82 bodov), koreň a puklina za zrútením sa posunuli o 100 u. Hudba sa nemení.
  Test API: `chase.speed`, `floor`, `camLevel`, `descent`; robot v `route.spec` naťahuje svoje vzdialenosti podľa rýchlosti.
  Prešli unit (286, nový `descent.test.ts`, v `finale.test.ts` posledný skok pri 300 px/s), e2e `descent.spec` (3) a chase,
  den, finale, cave, celý route, levels, story, music, touch, language, codec, boot (spolu 131), performance (10, les raz na
  druhý pokus) a `test:prod`. Pocit rýchlosti: čaká na playtest.

### Fáza D — záver

- [x] **13. Finálna kontrola M13** — texty sk/en (`language.spec`), telefón, všetky testy, FPS ~60 vo všetkých šiestich
  leveloch, reštart 10× v leveli 3, README (šesť levelov, ovládanie úteku), CLAUDE.md, playtest celej hry.
  **Stav (2026-12-06):** hotové, okrem playtestu.
  - Celá sada: 286 unit testov, 353 z 364 e2e prešlo. Zlyhalo 10 testov FPS a jeden úsek plavby na časový limit.
  - FPS: ~40–45 vo všetkých leveloch aj na úvodnej obrazovke, aj keď bežal test samostatne. Prázdna stránka mala v tej
    chvíli len 57,5 FPS a počítač bol z ~30 % vyťažený inými programami, takže ide o prostredie, nie o hru. V kroku 12
    (pár hodín predtým) prešlo samostatne 10 z 10 testov FPS vrátane úteku. Zopakované neskôr v ten deň
    (`npx playwright test tests/e2e/performance.spec.ts`): 10 z 10 prešlo na prvý pokus, bez opakovania (> 55 FPS vo
    všetkých šiestich leveloch, pri súboji so sovou, na úvode aj na emulovanom telefóne).
  - Úsek plavby samostatne prešiel (level 5, 6 z 6), `npm run test:prod` prechádza, `dist/` má 6,9 MB.
  - Reštart 10× v leveli 3 (`chase.spec`): test z kroku 1 teraz pred koncom prebehne zrútením (padajú kamene, medveď
    reve) a porovnáva aj rýchlosť, dno, pohľad, padajúce kamene, koniec, medveďa, netopiere a body.
  - README: šesť levelov, odsek o úteku, ovládanie úteku na klávesnici aj na telefóne, anglický popis, `bear.json`.
  - Hárok screenshotov úteku (brloh s replikami, beh, žľab, zrútenie, koniec, výsledky; počítač aj telefón, sk aj en):
    texty sa zmestia, na telefóne sú pri úteku len kríž do strán, skok a pauza.

### Predvolené rozhodnutia M13 (zmeníme, ak pri playteste nebudú sedieť)

- Názov levelu: „Útek pred medveďom“ / „Bear Chase“.
- Chodba je rovná, bez zákrut (ako rieka). Mačka sa nedá zrýchliť ani brzdiť; rýchlosť určuje miesto v chodbe (krok 12).
- Medveď nehovorí slovami, len reve (portrét a „hlas“ revania v dialógovom okne).
- Úvodná obrazovka nemá útek v prelínajúcom sa pozadí (ako plavbu), lebo pozadie berie len plošinové levely.
- Po úteku sú výsledky ako po iných leveloch.
- Svetlo v chodbe dávajú svietiace kryštály, ku koncu mesiac z ústia. Úplnú tmu nechávame pre nočný level so
  svetluškami (backlog).

## Milestone 14 — „Noc v hustom lese“

> Stav: **HOTOVÝ** (2026-12-06, okrem playtestu celej hry), navrhnuté a schválené 2026-12-06. Rozsah:
> [ADR 0020](decisions/0020-rozsah-m14.md).

Nový level 5 medzi lesom za súmraku a plavbou. Vtáčik zmizne v hustom lese, kde je pod korunami stromov úplná tma.
Mačka tam vyslobodí svetlušku z pavučiny a tá jej svieti na cestu, až kým nenájde svoj roj nad jazerom, kde čaká
lodička. Plavba a svitanie sa posunú na 6 a 7 (spolu sedem levelov).

Dohodnuté 2026-12-06:
- Miesto medzi súmrakom a plavbou; lodička sa presunie z konca súmraku na koniec nového levelu.
- Tma je od hustého lesa (koruny zakryjú mesiac), nie od hodiny, takže mesiac na konci úteku a tmavší súmrak sedia.
- Svetluška nemá meno, predstaví sa „Ja som svetluška.“
- Mňau = zablikanie svetlušky (väčšie svetlo na chvíľu), žiadne nové tlačidlo.
- Svetlo neslabne, nič sa nedobíja.

### Fáza A — rámec

- [x] **1. Nový level 5 a posunutie ostatných** — id `night` v `LEVEL_ORDER` medzi `dusk` a `river`, greybox mapa
  `src/levels/night.json` (rovina, pár plošín, cieľ), názov levelu v `texts.ts` (sk aj en), `migrateUnlocked()` posunie
  uložený postup (kto mal odomknutú plavbu alebo svitanie, má ich aj teraz a k tomu noc). Názvy skupín v `route.spec`
  podľa nového poradia.
  Test: hra ide celá od začiatku do konca (aj cez nový level), prevod uloženého postupu (unit test), úvod ponúka sedem
  levelov, `?play=night`.
  Stav (2026-12-06): level `night` je v `LEVEL_ORDER` medzi `dusk` a `river` (číslo 5), plavba je 6 a svitanie 7.
  Názov „Noc v hustom lese“ / „Deep Woods at Night“. Mapa `src/levels/night.json` (kľúč `night`, zlaté rybičky by mali id
  `night:<n>`) je zatiaľ greybox: 120 stĺpcov, rovina s dvoma jamami, štyri rímsy, 7 pierok, 2 kontrolné body, cieľ na
  konci. Vzhľad (dlaždice, pozadie) a hudba sú zatiaľ z lesa za súmraku. Uložený postup: `PROGRESS.INSERTED` má verziu 3
  (vložené na 5), takže kto mal odomknutú plavbu alebo svitanie, má ich aj teraz a k tomu noc; kto mal les za súmraku,
  ostáva pri ňom. Testy: unit (prevod zo šiestich aj z piatich levelov, noc je level 5 v `Game`), `levels.spec` (noc sa
  načíta zo svojej mapy; výsledky súmraku → noc s rovnakými životmi → cieľ → výsledky → plavba), `progress.spec` (starý
  uložený postup s plavbou), `music.spec` (prechod noc → plavba), `route.spec` (skupiny „level 6“ = plavba, „level 7“ =
  svitanie), FPS v noci. Unit 288, dotknuté e2e 87 prešlo (aj `language.spec`: názov sa zmestí na úvode aj vo výsledkoch).
- [x] **2. Nový koniec lesa za súmraku** — breh a jazero s lodičkou nahradí okraj hustého lesa (vlastný obrázok
  v `tools/exit.mjs` namiesto `exit-lake`), vtáčik pred cieľom odletí do tmy (scénka namiesto `boat-bird`, tá sa vráti
  v kroku 11). Posledný úsek mapy a `route.spec` lesa za súmraku.
  Test: les za súmraku sa dá prejsť do nového cieľa, scénka s vtáčikom odohrá a dá sa preskočiť, po výsledkoch ide noc.
  Stav (2026-12-06): zem pokračuje po breh až na koniec mapy, kde stojí okraj hustého lesa (`exit-woods.png` z
  `tools/exit.mjs`, 128×272, cez celú výšku mapy, kreslený pred mačkou): obrovský kmeň s mesačným lemom, koreňmi a
  papraďami, koruny z tmavých trsov lístia a za kmeňom tmavá medzera, do ktorej mačka vojde a postupne zmizne. Cieľ je
  v tme (stĺpce 196–198). Scénka `bird-woods` (stĺpec 184): mačka dôjde na okraj, vtáčik pristane na chodníku, zaštebotá
  („Čip čip čip!“) a odletí ponad stromy, mačka (smutná): „Počkaj na mňa! Tam je taká tma…“ / „Wait for me! It's so dark
  in there…“ a vojde do tmy, čím level skončí. Esc ju preskočí rovno do cieľa. Skript `boat-bird` a jeho objekty
  (vtáčik na lodičke, miesto na brehu) z mapy zmizli; obrázok jazera ostáva a vráti sa v kroku 11. Testy:
  `levelscenes.spec` (scénka a jej preskočenie), `levels.spec` (okraj lesa v rohu mapy, zem až po koniec, cieľ v tme),
  `route.spec` (posledný úsek lesa za súmraku), `cutscene.test` (skript a východ). Unit 288, dotknuté e2e 67 prešlo.

### Fáza B — tma a svetluška

- [x] **3. Tma** — vrstva tmy nad levelom (len v leveloch, ktoré ju majú v `PlatformLevelDef`), malý kruh svetla okolo
  mačky, mesačný lem na okrajoch terénu, svietiace oči nepriateľov nad tmou. Čistá funkcia svetla v `src/core/`
  (či je bod v svetle, sila svetla). Test API `night` (zdroje svetla).
  Test: mimo svetla je tma, okolo mačky svetlo, oči ježka sú vidno aj v tme; FPS ~60 aj na emulovanom telefóne.
  Stav (2026-12-06): `PlatformLevelDef.darkness` (zatiaľ len noc), ladenie `NIGHT` v constants. `src/systems/Darkness.ts`:
  tma je dynamická textúra vo svete (pohľad + okraj 32 px, prekreslí sa pred každým vykreslením pri posune kamery, takže
  nezaostáva), vyplnená nocou (alfa 0,94) a svetlá sú z nej vygumované kruhovou textúrou so stupňovaným okrajom (6
  stupňov, ako pixel art). Mačka vidí kruh s polomerom 34 px. Nad tmou (`DEPTH.NIGHT_GLOW`, pod dialógovým oknom):
  mesačný lem terénu (vrch každej dlaždice pod voľným vzduchom a boky pri zrázoch, nakreslené raz) a svietiace oči
  nepriateľov (oko z obrázka každého druhu, s jemnou žiarou; v svetle zmiznú, lebo nepriateľa je vidno). Čistá logika
  `src/core/light.ts`: `falloff()`, `lightAt()`, `bandedFalloff()`, `rimEdges()`. Test API `night` (svetlá, oči,
  počet hrán lemu). Do greyboxu noci pribudol ježko (stĺpce 50–55). Testy: `light.test.ts` (unit), `night.spec.ts`
  (pixely z obrazu: pôda pri mačke vs ďaleko, lem a stena jamy, svietiace oko a jeho zmiznutie v svetle, les za súmraku
  bez tmy, 5× znova z výsledkov bez zvyšných poslucháčov), FPS v noci na počítači aj na emulovanom telefóne (testy na
  telefóne bežia podľa mena levelu: les, plavba, noc). Unit 293, dotknuté e2e prešli.
- [x] **4. Svetluška** — letí za mačkou s pružným oneskorením a vlní sa, svieti okolo seba (zatiaľ greybox bodka);
  mňau = zablikanie (väčší kruh na chvíľu, plynulo späť); keď mačka chvíľu stojí, svetluška preletí po trase z Tiled
  dopredu a vráti sa. Čistá logika v `src/core/firefly.ts` (unit testy). Udalosti pre zvuk a efekty.
  Test: svetluška dobehne mačku, mňau zväčší svetlo a potom sa vráti, pri státí preletí dopredu a späť.
  Pocit: overené playtestom.
  Stav (2026-12-06): `PlatformLevelDef.firefly` (zatiaľ len noc, svetluška je pri mačke od začiatku; vyslobodenie z
  pavučiny príde v kroku 10), ladenie `FIREFLY` v constants. Čistá logika `src/core/firefly.ts` (`Firefly`,
  `FlightPath`, `springStep()`, `flashScale()`, `pathNear()`): letí k miestu kúsok pred mačkou a nad ňou na kriticky
  tlmenej pružine (presné riešenie, rovnaké pri každom FPS; 90 % vzdialenosti dobehne za 0,55 s), za behu zaostáva a
  vlní sa po pomalej osmičke. Svetlo má polomer 72 px (mačkino 34) a jemne pulzuje. Mňau = zablikanie: svetlo narastie
  na 1,7× za 90 ms, drží 0,6 s a 1 s sa plynulo vracia. Keď mačka stojí 1,2 s do 96 px od začiatku trasy (Tiled
  lomená čiara typu `firefly-path`), svetluška ju preletí (110 px/s), 0,9 s počká na konci, vráti sa a letí späť
  k mačke; pohyb mačky ju zavolá späť hneď a znova poletí až potom, čo sa mačka pohla. Po smrti je hneď pri mačke na
  kontrolnom bode. Kreslenie zatiaľ greybox bodka so žiarou (`src/entities/Firefly.ts`, nad tmou, žiara narastie
  pri zablikaní). Svetelná textúra má teraz polomer 128 px (zablikanie sa do nej zmestí bez zväčšenia). Udalosti
  `firefly:flash`, `firefly:scout`, `firefly:home` (zvuk a efekty v kroku 9). V greyboxe noci 3 trasy: ponad prvú
  jamu, hore na vysokú rímsu, ponad druhú jamu. Test API `firefly`. Testy: `firefly.test.ts` (unit: pružina pri 30,
  60 a 144 FPS, nasledovanie, zablikanie, trasa a prelet, zrušenie pohybom), `firefly.spec.ts` (dobehne mačku, mňau
  zväčší svetlo a osvetlí zem ďalej a potom sa vráti, prelet ponad jamu a späť, pohyb ho zruší, po smrti pri mačke,
  súmrak bez svetlušky); `night.spec` počíta s dvomi svetlami. Unit 302, `firefly` + `night` 3× za sebou, FPS 12/12.
- [x] **5. Svietiace huby a kontrolné body** — Tiled body `glow`: svetluška ich pri prelete zapáli a svietia až do
  reštartu levelu (aj cez smrť). Kontrolný bod v noci = trs veľkých húb, ktorý sa rozsvieti namiesto táboráka.
  Test: huba sa zapáli, svieti aj po smrti, po reštarte levelu je zhasnutá; kontrolný bod funguje ako inde.
  Stav (2026-12-06): Tiled body `glow` = trs malých húb (`src/entities/GlowMushrooms.ts`, čistá logika
  `src/core/glow.ts`: `Glow` tma → zapaľovanie → svieti, `nearCap()`, `glowPulse()`), ladenie `GLOW` v constants.
  Svetluška zapáli hubu, keď preletí do 30 px od klobúčikov; letí 22 px nad mačkou, takže stačí okolo húb prejsť, a pri
  prelete po trase zapáli aj tie na jej konci (na rímse, za jamou). Rozsvieti sa plynulo za 0,7 s a svieti (polomer
  40 px, jemne pulzuje, každá trochu inak) až do reštartu levelu, smrť ju nezhasne. Kontrolný bod v noci
  (`PlatformLevelDef.checkpoints` 'mushrooms') je trs veľkých húb namiesto táboráka: je tmavý, kým k nemu mačka
  nepríde, potom sa rozsvieti (polomer 64 px), a keď mačka dôjde k ďalšiemu, svieti ďalej menej (44 px); funguje ako
  ostatné kontrolné body (návrat po smrti). Huby sú zatiaľ greybox (nohy a klobúčiky, matné v tme, tyrkysové keď
  svietia). `Darkness` vynechá svetlá mimo obrazu. Udalosť `glow:kindle` (`checkpoint` true/false). V greyboxe 6
  trsov: na konci každej trasy (prvá trasa teraz končí hneď za jamou) a tri pri zemi pred cieľom. Test API `glows`,
  `checkpointGlow`. Testy: `glow.test.ts` (unit), `glow.spec.ts` (huby, okolo ktorých mačka prejde, sa zapália a
  svietia aj potom, čo odíde — pixely; prelet zapáli huby na vysokej rímse; svietia aj po smrti, po reštarte z výsledkov
  sú tmavé; kontrolný bod z húb sa rozsvieti, mačka sa k nemu vráti, starší svieti menej). Unit 305, `glow` +
  `firefly` + `night` 3× za sebou, kontrolné body iných levelov a FPS prešli.

### Fáza C — tvory noci

- [x] **6. Ropucha** — sedí, a keď je svetluška blízko, vystrelí jazyk; zásah svetlušku zhasne na 2–3 s (mačka vidí len
  svoj kruh). Mačke neublíži. Mňau ju vyľaká (jazyk nevystrelí), pazúr ju odoženie.
  Test: jazyk zhasne svetlušku a tá sa vráti, mňau mu zabráni, pazúr ropuchu odoženie, mačka sa jej dotkne bez zranenia.
  Stav (2026-12-06): Tiled bod `toad` (kde sedí) → `src/entities/Toad.ts` (nepriateľ ako ostatní, posledný v
  `enemies`) nad čistou logikou `src/core/toad.ts` (`ToadTongue`: sedí → mieri → jazyk von → späť), ladenie `TOAD`.
  Keď je svetluška do 64 px od jej úst, ropucha sa nafúkne (varovanie, 0,55 s) a sleduje ju; ak svetluška medzitým
  odletí z dosahu, ropucha to vzdá. Potom vystrelí jazyk tam, kde svetluška práve je (0,11 s). Ak ju špička chytí,
  svetluška zhasne na 2,5 s (bez svetla, bez zablikania, bez preletu; nezapaľuje ani huby) a potom sa jej svetlo
  plynulo vráti (0,5 s). Ropucha potom 1,8 s oddychuje. Kým mačka beží, jazyk väčšinou minie; keď stojí pri ropuche,
  zasiahne. Mňau ropuchu vyľaká (nafúknutie sa skončí, jazyk nevystrelí, ten vonku sa stiahne), pazúr ju odoženie
  (odskáče). Mačke neublíži, dá sa cez ňu prejsť. Po smrti mačky je späť na svojom mieste, aj keď bola odohnaná
  (`Toad.reset()`; `Enemy.calm()`, `Scare.reset()`). Oko jej svieti v tme ako ostatným. Zatiaľ greybox (sedí,
  nafúknutá, vyľakaná; jazyk je čiara). Udalosti `toad:aim`, `toad:lick`, `firefly:douse`, `firefly:relight`.
  V greyboxe noci 2 ropuchy (stĺpce 70 a 90). Test API `toads`, `firefly.dark`. Testy: `toad.test.ts` (unit: mierenie,
  zásah, sledovanie a minutie, únik z dosahu, mňau, zhasnutá svetluška a jej návrat), `toad.spec.ts` (jazyk zhasne
  svetlušku a svetlo sa vráti, mňau zabráni, pazúr odoženie a po smrti je späť, mačka prejde bez zranenia). Unit 312,
  nočné testy 3× za sebou, testy ostatných nepriateľov a FPS prešli.
- [x] **7. Pavúk na vlákne** — visí v tme (vidno len oči), keď mačka prejde popod neho, spustí sa a vráti sa hore;
  dotyk ublíži. Pazúr ho odoženie.
  Test: pavúk sa spustí nad mačkou, zraní ju, pazúr ho odoženie a ostane preč aj po smrti (ako vrana).
  Stav (2026-12-06): Tiled bod `spider` (odkiaľ visí vlákno) → `src/entities/Spider.ts` (nepriateľ, v `enemies` pred
  ropuchami) nad čistou logikou `src/core/spider.ts` (`SpiderDrop`: visí → myká sa → padá → drží → lezie hore →
  oddychuje), ladenie `SPIDER`. Visí 20 px pod úchytom, v tme mu vidno len dve oči. Keď je mačka pod ním (do 24 px
  do strany), 0,35 s sa myká (varovanie), potom padne (420 px/s) tesne nad zem pod sebou (nad jamou najviac 150 px),
  0,6 s drží, pomaly vylezie späť a 1,2 s oddychuje. Dotyk ublíži. Mačka, ktorá popod neho prebehne plnou rýchlosťou,
  je preč skôr, než dopadne (unit test); tá, čo pod ním zastane, dostane zásah. Mňau ho pošle späť hore (kým je
  vyľakaný, neublíži), pazúr ho odoženie navždy (vylezie preč, ostane preč aj po smrti). Po smrti mačky visí znova na
  mieste. Vlákno je tenká čiara (vidno ju len v svetle), pavúk zatiaľ greybox. Udalosti `spider:twitch`,
  `spider:drop`. V greyboxe noci 2 pavúky (stĺpec 12,5 nad rovinou, stĺpec 78,5 nad druhou jamou). Test API
  `spiders`. Testy: `spider.test.ts` (unit: priebeh, férovosť pri behu, mňau, reset), `spider.spec.ts` (oči v tme,
  spustí sa a zraní stojacu mačku, bežiaca prebehne, mňau ho pošle hore, pazúr ho odoženie navždy). Unit 315, nočné
  testy 2× za sebou, ostatní nepriatelia a FPS prešli.
- [x] **8. Roj môr** — mory priletia k svetluške a krúžia okolo nej, svetlo sa stlmí; zablikanie ich rozoženie.
  Test: roj stlmí svetlo, mňau ho rozoženie a svetlo sa vráti.
  Stav (2026-12-06): Tiled bod `moths` (miesto roja) → `src/entities/Moths.ts` nad čistou logikou `src/core/moths.ts`
  (`MothSwarm`: poletuje doma → letí za svetluškou → rozletí sa → preč), ladenie `MOTHS`. Keď je svietiaca svetluška
  do 64 px od miesta roja, 7 môr k nej priletí (rýchlejšie, než beží mačka) a krúži okolo nej; kým ju obsadia, jej
  svetlo sa plynulo stlmí na polovicu (0,6 s). Zablikanie (mňau) ich rozoženie do tmy a svetlo sa vráti; rozohnané
  ostanú preč až do smrti mačky, potom sú znova na svojom mieste (ako ropucha). Ak sa svetluška vzdiali od miesta roja
  na viac ako 120 px (alebo zhasne), mory to vzdajú a vrátia sa domov. Mačke neublížia. Svetlo pre tmu je
  `Game.fireflyLight()` (polomer svetlušky × stlmenie všetkých rojov). Mory sú zatiaľ greybox (svetlé bodky, ktoré
  mávajú krídlami; vidno ich len v svetle). Udalosti `moths:swarm`, `moths:scatter`. V greyboxe noci jeden roj
  (stĺpec 98, riadok 12, mimo dosahu ropúch). Test API `moths`. Testy: `moths.test.ts` (unit: priletia a stlmia, stačia
  bežiacej mačke, rozoženie a návrat, vzdajú to), `moths.spec.ts` (stlmia svetlo, mňau ich rozoženie, ostanú preč, po
  smrti sú späť, vzdajú to za vodítkom). Unit 319, nočné testy 2× za sebou, FPS prešli.

### Fáza D — vzhľad, príbeh a level

- [x] **9. Vzhľad a zvuk** — dlaždice hustého lesa (`tools/tiles.mjs`), pozadie z hustých kmeňov a koruníc
  (`tools/parallax.mjs`), svetluška, ropucha, pavúk, mory, huby (`tools/sprites.mjs`), vlastná pokojná hudba s cvrčkami
  (`tools/music.mjs`), zvuky (zvonček svetlušky, zablikanie, jazyk, pavúk, mory). Úvodná obrazovka má v pozadí aj hustý
  les (bez tmy). `CREDITS.md`.
  Test: obrázky a zvuky sa načítajú, FPS ~60. Vzhľad: overené playtestom.
  Stav (2026-12-06): dlaždice `night` (`tools/tiles.mjs`: hrubý vankúš machu namiesto trávy nad čiernou hlinou plnou
  koreňov, tu a tam svietiace výtrusy vo farbách húb) a zhnité dosky `crumble-night`. Pozadie `NIGHT_PARALLAX`
  (`tools/parallax.mjs`: `night-back` tenké vzdialené kmene a lúče mesiaca, `night-far` husté kmene pod korunami,
  `night-mid` veľké machom obrastené kmene s visiacim machom a svietiacimi hubami pri koreňoch, `night-near` takmer čierne
  obrie kmene, liany a paprade). Postavičky a huby nekreslí `tools/sprites.mjs` (paleta znakov je plná), ale nový
  `tools/night.mjs` (procedurálne ako `dawn.mjs` / `river.mjs`, → `public/assets/own/night/`): svetluška (chrobáčik so
  svietiacim zadočkom, 2 snímky krídel, otáča sa podľa letu, okolo nej guľatá žiara), ropucha (sedí / nafúknuté hrdlo /
  sploštená), pavúk (visí / schúlený), mora (2 snímky) a trsy húb (malý a veľký pri kontrolnom bode, zhasnuté aj
  svietiace; svietiaci sa prelína cez zhasnutý). Kľúče textúr ropuchy a pavúka ostali, greybox kreslenie v kóde zmizlo.
  Vlastná hudba `night` (60 BPM, e mol, tichý podklad, sklenený motív zvončeka s ozvenou, cvrčky v dvoch hlasoch, žaba,
  raz sova). Zvuky: `chime` (svetluška letí na prieskum / znova svieti), `firefly-flash`, `douse` (zhasla), `croak` a
  `tongue` (ropucha), `skitter` a `spider-drop` (pavúk), `moths` (priletia; rozletenie = `flutter`), `kindle` (huby;
  pri kontrolnom bode hrá jeho zvuk); zvuky tvorov len pri kamere. Úvodná obrazovka striedala platformové levely aj
  doteraz, takže noc má v pozadí sama, teraz s vlastnými vrstvami (bez tmy). `CREDITS.md` doplnené. Test tmy berie tmavú
  nočnú pôdu (prah jasu 50 namiesto 80).
- [x] **10. Úvod** — scéna pred levelom (vtáčik zmizol v hustom lese, tma, že mačka nevidí ani na krok); úvodná scénka:
  svetielko v pavučine, hráč ho vyslobodí pazúrom, rozhovor (svetluška: „Ďakujem! Ja som svetluška. Stratila som svoj
  roj.“ Mačka: „A ja cestu domov.“ Svetluška: „Tak si posvietime spolu!“). Hovorca `firefly` (portrét, hlas ako
  zvonček). Texty sk aj en.
  Test: scéna a scénka sa odohrajú a dajú sa preskočiť, po vyslobodení svetluška letí za mačkou; texty sa zmestia.
  Stav (2026-12-06): scéna `night` pred levelom (`STORY.SCENES`, set `woods` = pozadie noci): vtáčik odletí doprava
  medzi stromy, mačka dobehne a zastane; v druhej vete tma zhustne (`dark` 0,35 → 0,92) a mačka sa obzerá. V leveli
  Tiled obdĺžnik `web` (stĺpec 9, spodok na zemi) → `src/entities/Web.ts`: celá pavučina so svetluškou v nej je tam len
  vtedy, keď sa hrá úvodná scénka (nová hra, ďalej z lesa za súmraku); s `?play` visí roztrhaná a svetluška je voľná, takže
  staršie nočné testy idú ďalej. Celá pavučina zavrie cestu (zóna až po vrch levelu, nepreskočí sa); jeden švih pazúrom ju
  roztrhne (kúsky vlákna padajú, `web:tear`, zvuk `web-tear`), svetluška je voľná (`firefly:free`, zvonček) a začne
  scénka `firefly-free` (tri vety podľa zadania). Úvodná scénka `night-web`: mačka prejde pár krokov k Tiled bodu
  `web-near`, obzrie sa späť, potom dopredu na jediné svetielko a povie `nightDark` („Nevidím ani na krok… Čo je to tam
  za svetielko?“); pazúr už je na hráčovi. Svetluška v pavučine (`Firefly.catchAt()` / `free()`, fáza `caught`,
  `FIREFLY.CAUGHT`): mykne sa zo strany na stranu, svieti len 35 % (stačí, aby bolo pavučinu vidieť), nebliká, neletí na
  prieskum, nezapaľuje huby a ropuchy ani mory si ju nevšímajú. Hovorca `firefly` (portrét z `tools/night.mjs`: malé
  svietiace stvorenie – celá tvár svieti bledo žltozeleno v jemnej žiare, veľké tmavé oči s iskričkami, ružové líčka,
  svietiace guľôčky na tykadlách, priesvitné krídla, najjasnejší zadoček; vybraný z troch návrhov, prvý hnedý pripomínal
  niečo iné, a v rovnakých farbách je prekreslená aj malá svetluška v hre; hlas `voice-firefly-1..3` =
  drobné zvončeky). Texty sk aj en. Testy: `tests/e2e/web.spec.ts` (scéna, scénka, pavučina zastaví aj skok, pazúr,
  rozhovor, preskočenie, svetluška potom letí s mačkou, `?play`), `tests/unit/firefly.test.ts` (chytená svetluška);
  `language.spec` prejde nové vety. Rozloženie začiatku urobil krok 11.
- [x] **11. Level** — celá mapa po úsekoch (pavučina a úvod do tmy · huby a prvé ropuchy · pavúky nad jamami ·
  scénka: ropucha svetlušku zhasne, kúsok len pri vlastných očiach · mory a mokraď · výstup na kopec), pierka, klbko,
  zlatá rybička v dutom strome (ukáže sa len pri zablikaní), 5 kontrolných bodov. `route.spec` prejde level úsek po
  úseku. Koniec: kopec nad jazerom, roj rozsvieti noc, tma zmizne, dole lodička s vtáčikom (scénka `boat-bird` sem),
  svetluška si sadne na lampáš; na rieke je svetielko lampáša ona.
  Test: každý úsek sa dá prejsť, koniec sa odohrá a vedie na plavbu. Obtiažnosť: overené playtestom.
  Stav (2026-12-06): mapu píše `node tools/night-map.mjs` (→ `src/levels/night.json`, JSON ostáva zdrojom pravdy; zmena
  rozloženia ide do skriptu): 220 stĺpcov, šesť úsekov, kontrolné body (veľké huby) na stĺpcoch 38, 76, 116, 150, 186.
  A 0–37 pavučina, prvá jama 21–23, rímsa so strieborným pierkom (svetluška ukáže cestu hore), pavúk 33,5 · B 38–75 prvá
  ropucha (46), jama 50–53, ježko 55–60, schod a vysoká rímsa so zlatým pierkom (cesta svetlušky k nej začína až za
  ježkom, aby sa dalo počkať), druhá ropucha (71) · C 76–115 pavúk nad jamou 80–83, klbko (86,5, na zemi), jama 89–95
  s rímsou v strede (pavúk visí nad medzerou za ňou: kto čaká na rímse, je v bezpečí, kto skočí ďalej, prebehne popod),
  pavúk nad pierkom, jama 102–105, pavúk pri dopade · D 116–149 zóna `toad-lick` (Tiled obdĺžnik `cue` s vlastnosťou
  `cue`, stĺpec 123): ropucha pred mačkou hneď vystrelí jazyk (`Toad.lickNow()`) a jej zásah svetlušku omráči
  (`Firefly.stun()`: tma bez časovača, prežije aj smrť, `douse()` ju neruší; aj keď jazyk minie, napr. svetluška ešte
  letí z diaľky, omráči ju po `TOAD.SHOOT_MS`); potom kúsok len pri vlastných očiach (jama 131–133, ježko 136–141, jama
  143–144) a zóna `firefly-wake` (stĺpec 146) ju zase rozsvieti. Pôvodne to boli scénky s rozhovorom (`toad-douse`,
  `firefly-back`); po playteste (2026-12-06) sú preč aj s vetami, lebo zbytočne prerušovali hru: mačka beží ďalej
  a hráč ju má stále v rukách · E 150–185 mory nad okrajom mokrade, dve hnilé dosky nad jamou 156–163, ropucha (168), dutý
  strom (174) so zlatou rybičkou a plť (dve dlaždice) nad jamou 178–183 · F 186–219 kopec po schodoch, pavúk nad schodom,
  scénka `swarm-lake` na vrchu (stĺpec 199): príde roj (Tiled bod `swarm` → `src/entities/Swarm.ts` nad `Swarm` v
  `src/core/swarm.ts`: 28 svetlušiek sa zletí do oblaku, `SWARM`), noc sa rozplynie (`Darkness.strength` 1 → 0 za
  `LIFT_MS`), „Pozri, môj roj! Našla som ich!“ / „A dole pri jazere čaká lodička!“; dole `boat-bird` (stĺpec 208) sem
  presunutá z lesa za súmraku: vtáčik priletí na lodičku, svetluška „Posvietim vám na cestu po rieke.“, cue
  `firefly-lantern` = `Firefly.perchAt()` k Tiled `place` `lantern` (fáza `perched`), mačka skočí do cieľa. Koniec
  levelu = `exit-lake.png` pri pravom okraji mapy. Na rieke sedí svetluška na lampáši (`River.lanternFirefly`, nad
  plameňom, `RIVER.LANTERN.FIREFLY_DY`). Dutý strom (Tiled bod `hollow` → `src/entities/HollowTree.ts` nad `Hollow` v
  `src/core/hollow.ts`, `HOLLOW`): rybička v dutine je skrytá a nedá sa zobrať, kým svetluška nezabliká bližšie ako
  `REVEAL_PX` (mňau), potom dutina zlato zasvieti, iskry, zvuk tajnej miestnosti (`hollow:reveal`). Pierka 31 = 78
  bodov. Scény sa dajú preskočiť a dopadnú rovnako (noc hneď preč, level hotový). Testy:
  `route.spec` „level 5 (the night)“ (šesť úsekov, posledný až na plavbu), `tests/e2e/nightend.spec.ts` (dutý strom,
  omráčenie zónou bez scénky a cez smrť, preskočené scény, svetluška na lampáši), `tests/unit/swarm.test.ts`, `firefly.test.ts` (omráčenie,
  lampáš); nočné testy z krokov 3–8 čítajú miesta z mapy (`landmarks()`: `GLOWS`, `SPIDERS`, `TOADS`, `MOTHS`,
  `FIREFLY_PATHS`, `HOLLOWS`, `SCENES`, `PLACES`). Obtiažnosť overí playtest.

### Fáza E — záver

- [x] **12. Finálna kontrola M14** — texty sk/en (`language.spec`), telefón, všetky testy, FPS ~60 vo všetkých
  siedmich leveloch, reštart 10× v novom leveli, README (sedem levelov, svetluška), CLAUDE.md, playtest celej hry.
  **Stav (2026-12-06):** hotové, okrem playtestu.
  - Celá sada: 328 unit testov, 392 z 410 e2e prešlo za 36,8 min (počítač bol vyťažený). Zlyhalo 13 testov FPS, tri
    úseky plavby na časový limit, jeden test ropuchy a jeden test scénky v lese za súmraku.
  - Samostatne: ropucha aj scénky prešli (9 z 9) a plavba prešla celá (6 z 6) s dlhším limitom, bez nárazu. Hra pri
    ~40 FPS beží pomalšie, takže úsek nestihne 30 s.
  - FPS: aj samostatne ~38–47 vo všetkých leveloch aj na úvodnej obrazovke a prázdna stránka mala v tej chvíli len
    56,7 FPS, takže ide o prostredie (ako pri M13). Ráno v ten deň prešli nočné testy FPS vrátane nového (> 55).
  - Nové testy: reštart noci 10× z výsledkov (`levels.spec`: huby, dutý strom, rybička, omráčenie, roj, svetluška,
    pavúky, ropuchy, mory, pavučina, svetlá, poslucháči — všetko ako na začiatku) a FPS na konci noci, keď prilieta roj a
    tma sa rozplýva (`performance.spec`).
  - Telefón: screenshoty noci sk aj en (tmavý úsek s tlačidlami, roj, lodička s vtáčikom), texty sa zmestia,
    „Preskočiť“ je pod dialógom, chyby v konzole žiadne. `language.spec` prešla.
  - `npm run test:prod`: `dist/` má 7,6 MB a hráč stiahne 4,26 MB, čo je nad limitom 4 MB z M11 (vtedy päť levelov).
    Nárast je nový level: hudba noci 177 kB, pozadie ~37 kB, asi desať nových zvukov. Nič nie je predimenzované.
    Rozhodnutie: limit sa zdvihol na 6 MB (s rezervou na ďalší level, ktorý ešte príde); `npm run test:prod` prechádza.
  - README: sedem levelov, odsek o noci so svetluškou, anglický popis, súbory `night.json`, `night-map.mjs`,
    `night.mjs`, veľkosti po M14.

### Predvolené rozhodnutia M14 (zmeníme, ak pri playteste nebudú sedieť)

- Názov levelu: „Noc v hustom lese“ / „Deep Woods at Night“.
- Svietiace huby ostávajú rozsvietené aj po smrti (svetelná stopa), zhasnú až pri reštarte levelu.
- Odohnaný pavúk ostane preč aj po smrti (ako vrana a ježko), ropucha sa po smrti vráti na miesto.
- Úvodná obrazovka ukáže hustý les bez vrstvy tmy (inak by tam nebolo nič vidno).

## Milestone 15 — „Výstup do kopca“

> Stav: **HOTOVÝ** (2026-12-08, okrem playtestu celej hry), navrhnuté a schválené 2026-12-06. Rozsah:
> [ADR 0021](decisions/0021-rozsah-m15.md).

Nový level 7 medzi plavbou a svitaním. Lodička pristane pod vysokým kopcom, mačka z nej vyskočí a ide za modrým
vtáčikom hore. Je úsvit: noc ešte neskončila a obloha bledne, čím vyššie mačka vystúpi. Na otvorených úsekoch na ňu
z diaľky útočí sova, tá istá ako v leveli 1 a v súboji na konci. Tu sa s ňou nebojuje, treba jej uhnúť, schovať sa
alebo ju včas odplašiť mňauknutím. Na hrebeni fúka vietor. Svitanie sa posunie na 8 (spolu osem levelov) a začne na vrchu kopca namiesto móla.

Zadanie od používateľa (2026-12-06):
- Predposledný level, viac vertikálny: mačka stúpa hore do kopca.
- Začína tým, že mačka vyskočí z lodičky a ide ďalej za modrým vtáčikom.
- Úsvit: noc ešte neskončila, len prvé svetlo.
- Sova útočí z diaľky ako prekážka, nebojuje sa s ňou; vysporiadame sa s ňou až v súboji v poslednom leveli.

Dohodnuté 2026-12-06:
- Svetluška sa pri pristátí s mačkou rozlúči a odletí domov k svojmu roju.
- Mapa ide šikmo hore: asi 150 × 64 dlaždíc (5 obrazoviek na šírku, 4 na výšku), s jedným zvislým úsekom (skalná
  stena). Ak sa pri playteste neosvedčí, skúsi sa iný tvar.
- Pred sovou chráni uhnutie a úkryt; mňau ju na chvíľu odplaší (len kým varuje alebo mieri, počas preletu je neskoro),
  pazúr na ňu neplatí.
- Názov levelu „Výstup do kopca“ (po anglicky „Up the Hill“).

### Fáza A — rámec

- [x] **1. Nový level 7 a posunutie svitania** — id `hill` v `LEVEL_ORDER` medzi `river` a `dawn`, greybox mapa
  `src/levels/hill.json` (zatiaľ nízka: rovina, pár ríms, cieľ), názov levelu v `texts.ts` (sk aj en),
  `migrateUnlocked()` (`PROGRESS.INSERTED` verzia 4 na pozícii 7): kto mal odomknuté svitanie, má ho aj teraz a k tomu
  kopec. Skupiny v `route.spec` podľa nového poradia (svitanie = level 8).
  Test: hra ide celá od začiatku do konca (aj cez nový level), prevod uloženého postupu (unit), úvod ponúka osem
  levelov, `?play=hill`, výsledky plavby → kopec → svitanie.
  Stav (2026-12-06): level `hill` je v `LEVEL_ORDER` medzi `river` a `dawn` (číslo 7), svitanie je 8. Názov
  „Výstup do kopca“ / „Up the Hill“. Mapa `src/levels/hill.json` (kľúč `hill`, zlaté rybičky budú mať id `hill:<n>`)
  píše skript `tools/hill-map.mjs` (rozloženie je v ňom, ako pri noci); zatiaľ greybox 120 × 17: rovina s dvoma jamami,
  rímsy po schodoch hore, vyvýšenina pred cieľom, 7 pierok (15 bodov), 2 kontrolné body. Vzhľad (dlaždice, pozadie) a hudba
  sú zatiaľ z lesa za súmraku. Uložený postup: `PROGRESS.INSERTED` má verziu 4 (vložené na 7), takže kto mal odomknuté
  svitanie, má ho aj teraz a k tomu kopec; kto mal plavbu, ostáva pri nej. Testy: unit (prevod zo siedmich levelov,
  kopec je level 7 v `Game` medzi plavbou a svitaním, poradie), `levels.spec` (výsledky plavby → kopec s rovnakými
  životmi a vlastnou mapou → cieľ → výsledky → svitanie), `progress.spec` (starý uložený postup so svitaním),
  `music.spec` (plavba → kopec, kopec → svitanie), `route.spec` (skupina „level 8“ = svitanie, plavba končí „on to the
  hill“). Úvod ponúka osem levelov („level 7: Výstup do kopca“ sa zmestí).
- [x] **2. Vysoká mapa: kamera a pozadie zvislo** — greybox mapa asi 4 obrazovky vysoká. `CameraRig`: pri stúpaní
  (šplhanie, skok hore, cesta hore) ukáže viac priestoru nad mačkou, pri páde pod ňou, plynulo (ladenie v `CAMERA`, len
  pre levely, ktoré to majú v `PlatformLevelDef`). `Parallax`: vrstvy sa posúvajú aj zvislo (každá svojím pomerom),
  nad nimi obloha a pod nimi výplň, aby sa nikde neukázal okraj. Úsvit podľa výšky: `src/core/dawn.ts` dostane os
  (doprava / hore), obloha a obzor sa rozjasňujú, čím vyššie je kamera. Smrť pádom len pod spodkom mapy.
  Test: kamera ide za mačkou hore aj dole a pri šplhaní ukáže viac nad ňou; vrstvy pozadia sa pohnú zvislo a okraj
  nevidno (pixely na vrchu aj spodku mapy); úsvit je na vrchu svetlejší ako dole; ostatné levely bez zmeny (kamera,
  pozadie, svitanie podľa postupu); FPS ~60 aj na emulovanom telefóne.
  Pocit (kamera): overené playtestom.
  Stav (2026-12-06): greybox mapa má 150 × 64 dlaždíc (5 obrazoviek na šírku, takmer 4 na výšku): úpätie, schody po
  dva riadky, rímsa pod skalou, skala s lianou (stĺpec 56), schody, stena s kmeňom (stĺpec 95), schody na hrebeň (riadok 13)
  s cieľom; 11 pierok, 3 kontrolné body. `PlatformLevelDef.tall` (zatiaľ len kopec) zapne tri veci:
  - Kamera (`CameraRig`, čistá funkcia `verticalLead()` v `src/core/tall.ts`, ladenie `CAMERA.TALL`): na zemi ukazuje
    o 24 px viac nad mačkou, pri šplhaní a stúpaní o 64 px, pri rýchlom páde (od 260 px/s) o 56 px viac pod ňou; prechod
    je plynulý (3 % za snímku pri 60 FPS, rovnako pri každom FPS).
  - Pozadie (`Parallax.setVerticalRange()`, `layerOffsetY()`): pri spodku mapy sú vrstvy ako v každom leveli, čím vyššie
    je kamera, tým nižšie klesnú, každá svojím `factorY` (obloha 0,02, vzdialený les 0,08, stredný 0,15, blízky 0,25), takže
    les klesá pod mačku. Nad vrstvami je farba oblohy (rovnaká ako vrch textúry oblohy, bez švu), výplň pod vzdialeným lesom
    klesá s ním.
  - Úsvit podľa výšky (`setProgressRange(…, 'y')`, `heightProgress()` v `src/core/dawn.ts`): dole je obloha a les ako za
    súmraku, hore obloha z prvého svitania (`dawn-sky-night` sa prelína, `skyColorTo` mení farbu pozadia kamery) a farby
    lesa ako na začiatku svitania, takže vrch kopca nadväzuje na svitanie. Pozadie `HILL_PARALLAX` je dočasné (vlastné
    príde v kroku 8); na jeho polceste vidno dva mesiace (súmraku aj svitania), čo vyrieši vlastná obloha.
  Smrť pádom ostáva len pod spodkom mapy (pád z výšky mačke neublíži). Test API: `camera.leadY`, `parallax[].y` a
  `fillY`, `skyColor`, `dawn` aj bez slnka. Testy: `tests/unit/tall.test.ts` (predbiehanie, klesanie vrstiev, postup
  podľa výšky, kopec nadväzuje na svitanie), `tests/e2e/tall.spec.ts` (kamera na spodku a pri šplhaní po liane hore,
  pri páde dole a pád bez smrti; vrstvy klesnú podľa `factorY`, nad oblohou farba oblohy bez švu podľa pixelov, dole
  nikdy obloha; úsvit dole 0, hore > 0,85 s farbou svitania; les a svitanie bez zmeny), FPS v kopci na emulovanom telefóne
  (`performance.spec`; na počítači ho už pokrýva test pre každý level).
- [x] **3. Pristátie pod kopcom a nový začiatok svitania** — začiatok kopca: mólo z dnešného svitania (`exit-jetty`,
  `entrance.at: 'mapStart'`) a úvodná scénka: mačka vyskočí z lodičky, svetluška sa rozlúči a odletí domov k svojmu roju,
  vtáčik zaštebotá a odletí hore, z diaľky zahúka sova, mačka sa pozrie hore na kopec, krátka veta. Svitanie: prvé
  stĺpce `level5.json` (mólo nad vodou) budú zem, nový obrázok začiatku (chodník z vrchu kopca, `tools/dawn.mjs` alebo
  `tools/exit.mjs`), úvodná scénka bez skoku z lodičky (privoňanie a „Cítim vôňu domova.“ ostávajú). Koniec plavby:
  breh pri pristátí ladí s úpätím kopca (ak treba). Texty sk aj en.
  Test: scénka na začiatku kopca odohrá aj sa dá preskočiť (mačka skončí na rovnakom mieste), svitanie začne na zemi
  a jeho prvý úsek `route.spec` prejde, `levelscenes.spec`, `cutscene.test`.
  Pocit a tempo scénky: overí playtest.
  Stav (2026-12-06):
  - Kopec: mapa má 150 × 63 dlaždíc (o riadok menej, aby mólo sedelo na spodku mapy ako kedysi na svitaní). Stĺpce 0–7
    majú len jeden riadok dosiek nad vodou (zakrýva ich `exit-jetty.png`), zem začína stĺpcom 8; mačka štartuje na x 72.
    Tiled body `place` `boat` (v lodičke), `lantern` (lampáš na obrázku móla) a `firefly-home` (nad vodou za ľavým
    okrajom, kam svetluška odletí) a vtáčik `hill-start` (vlastnosť `opening`: len keď sa scénka hrá) na brehu.
  - Scénka `hill-landing` (`on: ['new', 'next']`): mačka v lodičke vyskočí na mólo, otočí sa, svetluška zletí z lampáša
    (cue `firefly-bye`), povie „Tu sa rozlúčime…“, mačka poďakuje, svetluška odletí domov (cue `firefly-home`, zvonček),
    vtáčik zaštebotá a odletí hore (`hill-start:chirp` / `:off`), z diaľky zahúka sova (cue `owl-far`, zvuk `hoot`) a
    mačka smutne: „Taký vysoký kopec… a niekde tam húka sova.“ Texty `fireflyBye`, `catThanksFirefly`, `hillHigh` (sk, en).
  - Svetluška (`PlatformLevelDef.firefly: 'farewell'`): v kopci je od začiatku, ale len na rozlúčku. `Firefly` v
    `src/core/firefly.ts` má nové fázy `leaving` (pruží k domovu, `FIREFLY.LEAVE`: 2,4 s, od 45 % času slabne) a `gone`
    (bez svetla, bez zablikania, návrat na kontrolný bod ju nevráti); `unperch()` ju pustí z lampáša k mačke,
    `leave(to, skipped)` (preskočená scénka = preč hneď). Bez scénky (`?play`, opakovanie) je preč od začiatku. Udalosť
    `firefly:leave` (zvonček), test API `firefly.fade`.
  - Svitanie: stĺpce 0–8 `level5.json` sú zem (dva riadky), miesto `boat` zmizlo. Nový obrázok začiatku
    `exit-hilltop.png` (`tools/exit.mjs`, variant `hilltop`, 96 × 96): svah kopca zľava dole po zem, kamenné pásy,
    vychodený chodník, trsy trávy; stojí na zemi pri ľavom okraji (bez `at`). Úvodná scénka `dawn-home` (namiesto
    `jetty-home`) bez skoku z lodičky: otočenie, privoňanie, „Cítim vôňu domova.“
  - Koniec plavby ostal bez zmeny (breh pri pristátí netreba ladiť: kopec začína na móle).
  Testy: `cutscene.test` (svitanie bez lodičky, scénka kopca s cues, miestami a vtáčikom na mape), `firefly.test`
  (rozlúčka: z lampáša k mačke, domov, zoslabne, preč natrvalo; preskočená = preč hneď), `levelscenes.spec` (svitanie
  stojí na mieste; kopec: v lodičke → na móle, štyri vety, svetluška perched → following → leaving → gone, vtáčik preč,
  zvonček aj húkanie; preskočenie = rovnaký koniec; `?play=hill` bez svetlušky a vtáčika), `levels.spec` (svitanie na
  zemi pri svahu, mačka dôjde k ľavému okraju a stojí; kopec na móle), `route.spec` prvý úsek svitania („down from the hill“).

### Fáza B — sova

- [x] **4. Útok sovy** — čistá logika `src/core/owlStrike.ts` (unit testy): preč → krúži → varuje → uzamkne → letí →
  odlieta → oddychuje. Tiled obdĺžniky `owl-sky` = otvorené úseky, kde útočí. Pri varovaní (~1 s, zahúkanie) sleduje
  miesto, kam mačka dobehne alebo došplhá za čas preletu (rýchlosť mačky, pri behu povrch pod tým miestom ako
  `surfaceBelow()` pri bossovi), potom ho uzamkne (~0,4 s) a preletí cez neho rýchlo šikmo a preč z obrazovky. Dotyk =
  zásah ako od nepriateľa (`killPlayer('owl')`: veľká mačka sa zmenší, malá stratí život). Útoky po jednom, prestávka
  medzi nimi, žiadny počas scénky a chvíľu po návrate na kontrolný bod. Greybox (bodka v pozadí, značka cieľa,
  obdĺžnik pri prelete). Mňau počas varovania alebo po uzamknutí (bez ohľadu na dosah vlny, sova ho počuje) sovu
  odplaší: útok vzdá, odletí a neútočí `SCARED_MS` (dlhšie ako bežná prestávka); počas preletu mňau nepomôže. Entita
  `src/entities/OwlStrike.ts`, nie v `enemies` (pazúr na ňu neplatí). Ladenie `OWL_STRIKE`, udalosti `owl:warn|lock|swoop|miss`, test API `owlStrike`.
  Test: mimo zón neútočí; v zóne po prestávke varuje, cieľ je pred bežiacou mačkou; mačka, ktorá beží ďalej, dostane
  zásah; mačka, ktorá zastaví alebo sa otočí po uzamknutí, nie; šplhajúcu mačku cieli vyššie na liane; mňau pri
  varovaní útok zruší a sova dlhšie neútočí, mňau počas preletu nie; po smrti a v scénke neútočí; 10× reštart bez zvyškov.
  Stav (2026-12-06):
  - Logika `src/core/owlStrike.ts` (`OwlStrike`, fázy away → circling → warning → locked → swooping → leaving → resting):
    v zóne krúži v hornej časti pohľadu (`PAUSE_MS` 2,6 s), potom zahúka a mieri (`WARN_MS` 1 s), uzamkne (`LOCK_MS`
    0,4 s) a preletí po parabole: zo 220 px za cieľom a 230 px nad ním, najnižšie v cieli v polovici (`SWOOP_MS` 0,7 s),
    von rovnako pred cieľom; potom odletí (`LEAVE_MS`) a oddychuje (`REST_MS` 1,4 s; po mňau `SCARED_MS` 7 s; po návrate
    na kontrolný bod `RESPAWN_MS` 3 s). Prichádza zozadu (smer = kam mačka hľadí pri uzamknutí). Mimo zóny, v scénke
    alebo pri smrti z krúženia odíde, pri mierení to vzdá (`leaving`); začatý prelet dokončí.
  - Mierenie `aimPoint()`: s predstihom `LOCK_MS + SWOOP_MS / 2` (0,75 s, najviac `MAX_LEAD_PX` 120): bežiaca alebo
    skákajúca mačka = kam dobehne, na povrchu pod tým miestom (`Game.surfaceBelow()`), šplhajúca = vyššie/nižšie na liane.
    Pri plnom behu je cieľ ~100 px pred mačkou; mačka, ktorá po uzamknutí zastaví alebo sa otočí, má sovu nad sebou ~45 px
    vysoko (minie). Zásah `sweptHits()` skúša celú dráhu od minulého kroku po 6 px (pri každom FPS rovnako, unit test pri
    30/60/144 FPS) = `killPlayer('owl')` (nová príčina; veľká mačka sa zmenší, počas nezraniteľnosti nič).
  - Mňau kdekoľvek (nie cez dosah vlny) pri varovaní alebo uzamknutí = `scare()`; počas preletu nič; pazúr nič.
  - Entita `src/entities/OwlStrike.ts` (nie v `enemies`), greybox: svetlá bodka krúži za terénom, hnedý obdĺžnik pri
    uzamknutí a prelete (nad mačkou), oranžová značka na zemi pod cieľom (slabá pri mierení, pulzuje po uzamknutí).
    Ladenie `OWL_STRIKE`. Udalosti `owl:warn` (zvuk `hoot`), `owl:lock`, `owl:strike` (`owl:swoop` už patrí sove
    z levelu 1), `owl:miss`, `owl:scare`. Test API `owlStrike` (fáza, poloha, cieľ, smer, `markVisible`, `scared`,
    `struck`, `zones`) a `setOwlSky(zones)` (vlastné zóny špecifikácie, napr. nad rovným úpätím); landmarks `OWL_SKY`.
  - Greybox mapa kopca má tri zóny `owl-sky` (`tools/hill-map.mjs`): schody svahu (stĺpce 30–49), schody pod stenou
    s kmeňom (81–96) a schody na hrebeň (114–135); úpätie, kontrolné body, liana a vrch sú pokojné.
  - **Zmena 2026-12-22 (playtest: sova „ide prísť“ a zrazu zmizne):** príčina bolo vzdanie pri uzamknutí. Pod smrekom
    alebo rímsou sova celú sekundu varovala, potom to vzdala a zmizla, pri skúške na mape 3× z 3. Útok je teraz ako
    prelet sovy na L9: stranu si vyberie pred štartom (zozadu, inak spredu, v úkryte z oboch strán nezačne), fáza
    `departing` (vyletí za okraj obrazovky, `DEPART_SPEED`, `DEPART_MAX_MS`, zahúka), čaká pri začiatku preletu a mieri
    (šípka na sove samotnej), strana sa nemení, po uzamknutí príde, aj keď mačka vybehne zo zóny. Šípka kopca má väčšie
    oči na teplom kruhu (`OWL_STRIKE.LOOK.TELL`). Podrobnosti v `docs/backlog.md` (Hotové po M15) a `docs/reference/levels/hill.md`.
  Testy: `tests/unit/owlStrike.test.ts` (fázy, mierenie, parabola, beh/zastavenie/otočka pri 30/60/144 FPS, šplhanie,
  mňau, vzdanie, reset), `tests/e2e/owlstrike.spec.ts` (mimo zón nič, v zóne krúži; stojaca mačka: zahúkanie, cieľ na
  nej, zásah, po návrate pokoj; beh = zásah, zastavenie aj otočka = minie; šplhajúcu cieli vyššie na kmeni, zastavená
  minie; mňau pri mierení odplaší na dlhšie, počas preletu nie; scénka útok zruší; 10× reštart bez zvyškov).
- [x] **5. Úkryty a férovosť** — pri uzamknutí sa skontroluje čiara letu: keď je medzi sovou a mačkou terén (rímsa,
  previs) alebo Tiled obdĺžnik `cover` (koruna stromu), sova útok vzdá (vytiahne sa hore a zaškrečí). Značka cieľa je
  vidno vždy aj mimo obrazovky (šípka pri okraji, odkiaľ príde). Dĺžky varovania a prestávok sa ladia tak, aby sa dalo
  uhnúť behom aj zo šplhania (zoskočiť z liany).
  Test: mačka pod previsom alebo pod korunou pri uzamknutí = útok vzdaný; šípka ukazuje správnu stranu; bot, ktorý pri
  značke zastaví, sa schová alebo mňaukne, prejde zónu bez zásahu.
  Obtiažnosť: overené playtestom.
  Stav (2026-12-06):
  - Čiara útoku: pri uzamknutí sova skontroluje priamku od začiatku preletu (220 px za mačkou a 230 px nad ňou, teda
    zozadu) po cieľ, každé 4 px (`lineClear()` v `src/core/owlStrike.ts`, `OWL_STRIKE.COVER_STEP_PX`). Pevná dlaždica
    (rímsa, previs, stena za mačkou) alebo Tiled obdĺžnik `cover` (koruna) na nej = útok vzdá: fáza `leaving` s
    `gaveUp` (vytiahne sa hore), udalosť `owl:give-up` (zvuk `screech`), bežný oddych. Kontrola nezávisí od toho, kde
    práve krúži (opakovateľné), len od cieľa, smeru mačky a terénu; preto aj mačka otočená k stene (sova by prišla cez ňu)
    je v bezpečí.
  - Šípka: kým sova varuje a mieri, šípka pri okraji pohľadu ukazuje, odkiaľ príde (začiatok preletu; počas preletu
    sova sama, kým je mimo pohľadu): `edgeArrow()` (bod na okraji odsadenom o `ARROW_INSET_PX` 14 px, kde ho pretne
    čiara zo stredu pohľadu, otočená k sove), greybox oranžový trojuholník pripnutý k obrazovke. Otočenie mačky pri
    varovaní šípku presunie na druhú stranu.
  - Férovosť: zoskok z liany alebo kmeňa po uzamknutí vyjde (unit aj e2e). Dĺžky (varovanie 1 s, uzamknutie 0,4 s,
    prestávka 2,6 s) ostávajú, ladiť sa budú pri playteste so skutočnou mapou (krok 10).
  - Greybox mapa: previs nad druhým schodom (stĺpce 35–37, riadky 53–54; pierko presunuté naň; pôvodne siahal po stĺpec
    38, ale otvor hore na ďalší schod mal potom len jednu dlaždicu, užší ako mačka, opravené po playteste 2026-12-07) a dve zelené koruny
    (`cover`: stĺpce 39–45 riadky 50–52, stĺpce 119–125 riadky 10–12). Test API `owlStrike.gaveUp`, `arrow` (view px,
    `side`), `covers`; landmarks `COVERS`.
  Testy: `owlStrike.test.ts` (`lineClear`, vzdanie pri uzamknutí a čiara zozadu, `comingFrom` a `edgeArrow`, zoskok
  z liany), `owlstrike.spec.ts` (pod korunou aj previsom vzdá so škrekom; šípka vľavo hore za mačkou, po otočení vpravo
  a stena ju ochráni; zoskok z kmeňa; bot, ktorý sa pri každom uzamknutí otočí, prejde tri útoky, bot, ktorý mňaukne pri
  každom varovaní, dva). Popri tom: `levelscenes.spec` „the dusk forest ends at the deep woods“ kontroluje, že vtáčik je
  preč, ešte pred scénkou (počas nej je preč len krátko a vzorkovanie po 40 ms to pri záťaži minulo).
- [x] **6. Vzhľad a zvuk sovy** — sova z bossa (`OWL_BOSS`, obrázok sovy z boku) zmenšená, keď krúži v pozadí (za
  terénom, pomaly), väčšia pri prelete s vystretými pazúrmi; značka cieľa ako pri bossovi; šípka pri okraji (oči
  v tme). Zvuky: zahúkanie (existuje `owl:hoot`), škrek pri vzdaní, šum krídel pri prelete (cez `playNear`). Grafika
  vlastná (`tools/`), zápis do CREDITS.
  Test: sprite sovy podľa fázy (test API `owlStrike.art`), zvuky v logu `sfx`.
  Vzhľad: overené playtestom.
  Stav (2026-12-07):
  - Grafika (`tools/dawn.mjs`): k sove z boku pribudli dva snímky na koniec listu (staré indexy ostali): `swoop` (krídla
    zahnuté dozadu, pazúry vystreté dopredu, oči dokorán) a `far` (tmavá silueta v kĺzavom lete s roztiahnutými
    krídlami a dvoma zábleskami očí); nový obrázok `owl-eyes.png` (14 × 12: okrúhla hlava, lícne disky, zlaté oči, zobák).
  - Vzhľad podľa fázy (čistá `strikeLook()` v `src/core/owlStrike.ts`): krúženie a varovanie = `far` v mierke 1 za
    terénom (`LOOK.FAR`), po uzamknutí letí mávajúc (`fly`) pred terénom a rastie na veľkosť bossa (mierka 2), prelet =
    `swoop` naklonená podľa smeru dráhy (najviac `TILT_MAX` 0,6 rad: dolu nosom pri nálete, hore pri odlete), odlet =
    `fly` (po vzdaní `scared`, rozstrapatená) a v druhej polovici zmizne. Značka cieľa ako pri bossovi (36 × 7, pulz
    160 ms). Šípka pri okraji = oči sovy a pred nimi oranžový ukazovateľ smerom k sove; po uzamknutí oči blikajú.
  - Zvuky: zahúkanie pri varovaní (`owl:warn` → `hoot`), škrek pri vzdaní (`owl:give-up` → `screech`), nový `whoosh`
    (`tools/sfx.mjs`: šum krídel, ktorý zosilnie a doznie) pri prelete cez `playNear` pri cieli (`owl:strike` nesie aj
    `target`; sova sama začína mimo obrazovky).
  - Test API `owlStrike.art` (snímok, mierka, hĺbka, otočenie, náklon, priehľadnosť, oči šípky).
  Testy: `owlStrike.test.ts` (`strikeLook` po fázach), `owlstrike.spec.ts` (vzhľad cez celý útok: silueta za terénom,
  rast po uzamknutí, `swoop` naklonená, mizne pri odlete, `hoot` a `whoosh` v logu; po vzdaní `scared`; oči na šípke),
  `boss.spec` a `owlchase.spec` (rovnaký list sovy) bez zmeny.

### Fáza C — svah a príbeh

- [x] **7. Vietor na hrebeni** — Tiled obdĺžniky `wind` (smer, sila): čistá logika `src/core/wind.ts` (pokoj → varovanie
  → náraz → doznieva), náraz tlačí mačku nabok (vo vzduchu viac, pri šplhaní nie), pred nárazom ho vidno (častice
  trávy a lístia, čiary vo vzduchu) a počuť. Ladenie `WIND`, udalosti `wind:warn|gust`, test API `winds`.
  Test: náraz posunie stojacu aj skákajúcu mačku po vetre, šplhajúcu nie; mimo zóny nič; varovanie príde pred nárazom;
  pri každom FPS rovnako (unit).
  Pocit: overené playtestom.
  Stav (2026-12-07):
  - Logika (`src/core/wind.ts`, čistá): `Gust` = cyklus pokoj (2,6 s) → varovanie (1,1 s) → náraz (1,7 s, z toho 0,25 s
    nábeh) → doznieva (0,6 s); čas sa prenáša z fázy do fázy, takže cyklus vyjde rovnako pri každom FPS a dlhý snímok
    nepreskočí žiadnu fázu. `strength` 0..1 (pri pokoji a varovaní 0), `windPush()` = smer × sila zóny × `strength`, vo
    vzduchu × `AIR_MULT` 1,6, pri šplhaní 0. Zóna môže začať v strede cyklu (vlastnosť `offset`).
  - Tiled obdĺžnik `wind` (`LEVEL.WIND_TYPE`; vlastnosti `dir` 'left' | 'right', `power` px/s, predvolene `WIND.POWER` 50,
    `offset` ms) → `src/entities/Wind.ts` (`WindZone`). Mačku tlačí `Player.blow()` raz za fyzikálny krok (po kolíziách,
    priamo telom, takže nepridáva hybnosť: keď vietor ustane, prestane aj posun); stenu (kolidujúce dlaždice) a okraj
    levelu nepreskočí (`Game.windWall()`). Proti vetru mačka ide pomalšie (130 − 50 px/s), s vetrom rýchlejšie; skok cez
    medzeru proti nárazu nedoletí. V scéne, pri smrti a na ceste domov vietor netlačí.
  - Vidno ho len v časti zóny na obrazovke: čiary vo vzduchu a stebielka a lístie zdvihnuté zo zeme, pri varovaní
    riedke a pribúdajú, v náraze husté (greybox; vzhľad v kroku 8). Počuť: `wind:warn` → `breeze` (stúpajúci vánok so
    slabým hvizdom), `wind:gust` → `gust` (nápor vzduchu), oba cez `playNear` v bode zóny najbližšie k stredu obrazovky.
  - Greybox mapy: na hrebeni dve medzery (stĺpce 131–133 a 138–139, až na dno mapy) a zóna nad stĺpcami 128–144 (fúka
    doľava, proti ceste k cieľu); kontrolný bod a cieľ sú mimo nej.
  - Test API `winds` (zóna, smer, sila, fáza, `strength`, počet čiar a lístkov), `player.wind`, `setWinds(zones)`;
    landmarks `WINDS`.
  Testy: `tests/unit/wind.test.ts` (cyklus a varovanie pred nárazom, sila, tlak po vetre / vo vzduchu viac / pri šplhaní
  nie, rovnako pri 30 / 60 / 144 FPS, posun cyklu, `dir`), `tests/e2e/wind.spec.ts` (zóna mapy; varovanie vidno a
  počuť bez tlaku, potom náraz posunie stojacu mačku o očakávanú vzdialenosť; doľava aj vo vzduchu viac; proti vetru
  pomalšie, s ním rýchlejšie; šplhajúcu nie, mimo zóny nič; stena posun zastaví).
- [x] **8. Vzhľad a zvuk levelu** — terén „vrstvená skala“ s trávou (`tools/tiles.mjs`, štýl `hill`), prepadávacie
  plošiny „červenkastá skala“, vysoké pozadie (`tools/parallax.mjs` `hill-*`: obloha od noci k prvému svetlu, vzdialené
  hrebene, dolina s riekou a hmlou dole), rekvizity (suchý strom na vrchu, kamene, kríky), hudba `hill` (`tools/music.mjs`),
  zvuky vetra. Úvodná obrazovka: pás zeme a pozadie zo spodku mapy. CREDITS.
  Test: textúry sa načítajú, úvod ukáže kopec, hudba `hill`, sťahovanie pod 6 MB (`npm run test:prod`).
  Stav (2026-12-07):
  - Terén (`tools/tiles.mjs`, štýl `hill` → `tiles/hill.png`): vlny bridlicovej skaly (zo štýlu `rock`, bez kryštálov) v
    studených farbách pred svitaním, varianty s puklinou, kamienkami a koreňom, tlmeným machom; navrchu hrubý trávnik so
    strapatým okrajom a bledými kvetmi. Prepadávacie plošiny `crumble-hill.png`: červenkastá drobivá skala sute (štýl
    `rock`, ochladený).
  - Pozadie (`tools/parallax.mjs`, `HILL_PARALLAX`): `hill-sky` (nočná obloha, hviezdy, starý mesiac, dve pásma vzdialených
    hrebeňov) a `hill-sky-dawn` (rovnaké hrebene s ružovým pásom za nimi, pár posledných hviezd a obláčikov; prelína sa podľa
    výšky, jej vrch je farba oblohy svitania, takže levely na seba nadväzujú), `hill-far` (dolina s riekou, smrekmi na
    kopcoch a hmlou), `hill-mid` (skalné svahy so smrekmi, hmla pri úpätí), `hill-near` (balvany, vres, suchá tráva).
    Vrstvy pod oblohou sú kreslené vo svetle svitania a dole tónované do tmy (`tint` → `tintTo` podľa výšky); všetky sú
    vysoké ako obrazovka, takže výplň pod nimi netreba.
  - Rekvizity (`tools/hill.mjs` → `hill/`): Tiled body `prop` (meno = obrázok: `dead-tree`, `rock`, `rock-small`,
    `bush`, `grass`; bool `front` = pred mačkou), `src/entities/Props.ts`. Suchý strom stojí na hrebeni pri cieli (stĺpec
    142, v kroku 9 posunutý na 143), naklonený po vetre, s dlhou vodorovnou vetvou pre sovu (krok 9). Úkryty (`cover`) sú smreky (obrázok pre zónu
    7 × 3 dlaždice, stojí na jej spodku): pred mačkou, a kým je mačka pod smrekom, priesvitný (`HILL.COVER.INSIDE_ALPHA`).
    Greybox mapa: obe zóny `cover` posunuté na zem (stĺpce 40–46 riadky 52–54, 119–125 riadky 12–14), 15 rekvizít.
  - Hudba `hill` (`tools/music.mjs`, `AUDIO.HILL_MUSIC`): 10 taktov pri 80 BPM (30 s) v e mol, Em–C–G–D dvakrát, potom
    Am–B; basa krokuje v osminách, flauta stúpa v frázach, každá končí vyššie, vietor sa dlho dvíha a opadá, raz zahúka
    sova, na konci prvý vtáčik. Zvuky vetra sú z kroku 7 (`breeze`, `gust`), častice vetra dostali farby kopca (suchá
    tráva, vres, trávnik).
  - Úvodná obrazovka: kopec sa striedá s ostatnými levelmi, pás zeme z dlaždíc kopca a pozadie zo spodku mapy (noc nad
    dolinou).
  - Test API `props`, `coverArt`; landmarks `PROPS`.
  Testy: `tests/e2e/hilllook.spec.ts` (textúry kopca sa načítajú a mapa je kreslená jeho dlaždicami; rekvizity podľa mapy,
  suchý strom na hrebeni pri cieli; smrek nad každým úkrytom, priesvitný pod ním a znova plný mimo; hudba `hill`; úvodná
  obrazovka ukáže kopec s jeho pozadím a pásom zeme), `tall.spec` a `tall.test` na nové vrstvy (vrch = obloha svitania,
  vrstvy dole tmavšie ako hore), `owlstrike.spec` (mačka pod korunou stojí priamo pod zónou). Sťahovanie 4,7 MB
  (`npm run test:prod` prechádza).
  Vzhľad a hudba: overí playtest.
- [x] **9. Príbeh** — krátka scéna pred levelom (rieka sa upokojila, lodička narazila na breh pod vysokým kopcom, obloha
  za ním začína blednúť); cestou hore vtáčik čaká na konároch (Tiled `bird`); na vrchu scénka: sova pristane na suchom
  strome, zahúka a odletí smerom k lesu za kopcom (sova sa ozve jednou vetou, speaker `owl`), mačka zbadá v doline dym
  z komína, vtáčik odletí dolu, mačka ide za ním do cieľa. Texty sk aj en.
  Test: scéna pred levelom pri „new“ / „next“, nie pri „replay“; scénka na vrchu odohrá aj sa dá preskočiť (level
  hotový), `language.spec`.
  Stav (2026-12-07): hotové.
  - Scéna pred levelom `hill` (`STORY.SCENES`, dve vety: rieka sa upokojila, lodička tíško narazila na breh; nad ňou
    vysoký kopec, obloha za ním začínala blednúť). Pozadie kopca s úsvitom 0,35; jeho vrstvy majú zem nízko (pod pásom
    s textom), preto ich nové `StorySceneDef.lift` zdvihne o 64 px (`Parallax.lift()`), aby bolo vidno dolinu so
    smrekmi. Na kopec teraz vedie aj z výsledkov rieky (`skipStory()` v testoch to už preskakoval).
  - Vtáčik čaká cestou hore: Tiled `bird` s bool `waits` a stringom `next` (ďalší vtáčik). Sedí, kým mačka nepríde
    na `BIRD_PROP.WAIT.NEAR_X` / `NEAR_Y` px, zaštebotá, o `CHIRP_MS` odletí rovno na miesto ďalšieho, a ten je tam až
    potom (jeden vtáčik celou cestou; let trvá podľa vzdialenosti, `FLY_PX_S`). Čistá logika `BirdWait` a `flightMs()`
    v `src/core/birdFlight.ts`, `PerchBird` dostal `next` a predáva čakanie. Miesta: špička smreka nad tretím schodom,
    balvan na vrchu útesu (stĺpec 72), balvan na vrchu steny (stĺpec 100), kamienok na konci hrebeňa (`hill-top`).
  - Scénka na vrchu `hill-top` (Tiled `scene` cez stĺpce 140–141 za poslednou medzerou, `landing`): mačka prejde na
    miesto `summit`; sova (`src/entities/HilltopOwl.ts`, `BirdFlight` s časovaním `HILL.OWL`, list bočnej sovy) priletí
    zľava zhora a sadne na dlhú vetvu suchého stromu (Tiled `owl-perch`; strom posunutý na stĺpec 143), pozerá na
    mačku, zahúka (`owl:hoot`, oči dokorán), povie `owlNotOver` („dnes si mi ušla, v lese za kopcom sa ešte
    stretneme“) a odletí doprava k lesu; z doliny stúpa dym z komína (`src/entities/ChimneySmoke.ts`, Tiled bod `smoke`,
    `HILL.SMOKE`: častice za terénom, posúvajú sa s vrstvou `hill-far`, unáša ich vietor doľava); mačka povie
    `chimneySmoke`; vtáčik (už čaká pri konci hrebeňa, inak priletí) zaštebotá a odletí dolu (`down`,
    `BIRD_PROP.LEAVE_DOWN`); mačka ide za ním do cieľa a level je hotový. Preskočenie (Esc) skončí rovnako.
    Greybox: koniec hrebeňa (stĺpce 148–149) klesá na riadok 16, aby dym stúpal spoza okraja; skutočný zostup do doliny
    príde s mapou (krok 10).
  - Test API `hilltopOwl`, `smoke`, `birds[].wait`; landmarks `BIRDS`, `OWL_PERCH`, `SMOKE`.
  Testy: `tests/e2e/hilltop.spec.ts` (scéna pred kopcom z výsledkov rieky, pri „replay“ nie; vtáčik čaká a predáva
  čakanie až na koniec hrebeňa; scénka na vrchu celá; preskočená skončí levelom), `story.test` (pred kopcom pri
  new / next, nie pri replay / retry), `cutscene.test` (skript `hill-top` a jeho objekty na mape, reťaz vtáčikov hore
  kopcom), `birdFlight.test` (`BirdWait`, `flightMs`, let na zadané miesto), `levelscenes.spec` (nová hra na kopci má
  najprv scénu), `language.spec` (anglická veta o lodičke a veta sovy skrátené, aby sa zmestili).
  Tempo a texty: overí playtest.
- [x] **10. Mapa levelu** — `tools/hill-map.mjs` píše `src/levels/hill.json` (rozloženie je v skripte). Úseky (návrh):
  A breh a úpätie (pristátie, voda ako jediná smrteľná jama, prvé stúpanie pod stromami, bez sovy); B les na svahu
  (kmene, liany, ježko, prvá zóna sovy na čistine, koruny ako úkryt); C skalná stena (zvislý úsek: liany, rímsy
  s prevismi, výťah, sova útočí na šplhajúcu mačku, tajná skrýša so zlatou rybičkou); D suť (prepadávacie plošiny,
  hadík, cik-cak chodník); E hrebeň (vietor, sova, posledné úkryty); F vrch (scénka, cieľ). 5 kontrolných bodov, pierka
  (1/5/10), klbko. Pád zhodí najviac o jeden úsek. `route.spec` „level 7 (the hill)“ prejde úsek po úseku s botom (šplhá,
  pri značke sovy zastaví, schová sa alebo mňaukne).
  Test: každý úsek prejde bot bez smrti; `landmarks()` číta zóny sovy, úkryty, vietor; reštart 10×.
  Stav (2026-12-08): hotové. Mapa 150 × 63 (rozloženie a jeho história v hlavičke `tools/hill-map.mjs`), 34 pierok =
  68 bodov, kontrolné body na stĺpcoch 45, 71, 78, 113, 126.
  - A (0–44) mólo a úpätie: rovina po stĺpec 29, dva schody pod dvoma smrekmi (úkryty bez sovy), vtáčik čaká na
    špičke smreka. Voda pod mólom je mimo dosahu (kresba móla ju zakrýva), takže na kopci nezabíja nič okrem sovy
    a hadíka; pád zhodí najviac o úsek (žiadna jama do hĺbky).
  - B (45–65) les na svahu: ježko (47–51), kmeň na stĺpci 53 hore stenou, nad ňou čistina (riadok 50) s prvou zónou
    sovy a smrekom ako úkrytom, liana na stĺpci 65 k úpätiu skalnej steny.
  - C (66–78) skalná stena: liana na stĺpci 67 popri prvej rímse (riadok 39, zlaté pierko) na druhú (riadok 33);
    z nej vedie puklina v stene do tajnej skrýše so zlatou rybičkou; nad ňou hrubý previs (riadky 27–30, pod ním je
    mačka pred sovou skrytá); výťah (stĺpce 65–66) hore na vrch steny. Sova útočí aj na šplhajúcu mačku; liana a
    výťah majú vedľa seba voľný stĺpec, inak by šplhajúca mačka narážala do ríms.
  - D (79–113) suť: prepadávacie skaly nad priehlbinou (87–90), cik-cak ríms (doľava hore k zlatému pierku nad
    stenou, doprava hore), klbko na stĺpci 99, hadík na stĺpcoch 105–109.
  - E (114–125) schody k hrebeňu pod posledným smrekom, zóna sovy.
  - F (126–149) hrebeň: sova a vietor (128–144, doľava) nad dvoma plytkými medzerami (dno riadok 16, pád stojí
    jeden skok), scénka `hill-top`, suchý strom (stĺpec 143), cieľ (145–147), koniec hrebeňa klesá k doline s dymom.
  - Štyri zóny sovy (čistina, stena, schody k hrebeňu, hrebeň), štyri smreky (dva na úpätí, jeden na čistine, jeden
    na schodoch).
  Testy: `route.spec` „level 7 (the hill)“ (sedem testov: mapa a úseky A–F; bot `guard()` mňaukne pri každom
  varovaní sovy, na hrebeni počká na bezvetrie, hadíka odoženie pazúrmi; v C zoberie rybičku a vyvezie sa výťahom),
  `owlstrike.spec` prestavaný na nové miesta (zóny na mape, liana namiesto kmeňa, úkryty v zónach, previs nad druhou
  rímsou, šípka pri stene; reštart 10×).
  Obtiažnosť: overené playtestom.

### Fáza D — záver

- [x] **11. Finálna kontrola M15** — texty sk/en (`language.spec`), telefón (tlačidlá pri šplhaní, šípka sovy nie je
  pod tlačidlami), všetky testy, FPS ~60 vo všetkých ôsmich leveloch, reštart 10× v novom leveli, `npm run test:prod`
  (pod 6 MB), README (osem levelov, kopec a sova), CLAUDE.md, playtest celej hry.
  **Stav (2026-12-08):** hotové, okrem playtestu.
  - Celá sada: 365 unit testov, 460 z 461 e2e prešlo za 30 min. Zlyhal jeden úsek svitania v `route.spec` (skok na
    prepadávacie dosky nedopadol, počítač bol vyťažený); samostatne prešiel 3 z 3. Mapa svitania sa v tomto kroku nemenila.
  - FPS: `performance.spec` 15 z 15 (> 55 FPS vo všetkých leveloch, na kopci aj s dotykovými tlačidlami).
  - Reštart 10×: nový test v `levels.spec` reštartuje kopec z výsledkov 10× (pierko, vtáčik poslaný ďalej, rybička
    v pukline, klbko, prepadávacia skala, zásah sovy, scénka na vrchu) a všetko je ako na začiatku (sova preč,
    vtáčik čaká, vietor, rekvizity, kamera, hudba, poslucháči). `owlstrike.spec` reštartuje 10× samotnú sovu.
  - Telefón: šípka sovy pri okraji obrazovky nikdy nie je pod tlačidlami (najbližšie 42 px od kríža pri šplhaní, od
    pauzy ~80 px), ale na hornom okraji prekrývala hlávky životov (a pri deviatich životoch by siahala ďalej doľava).
    Oprava: na hornom okraji stojí šípka nižšie, pod riadkom HUD (`OWL_STRIKE.ARROW_INSET_TOP_PX` 36 px; bočné okraje
    ostávajú 16 px; keď je sova na obrazovke, šípka sa neukáže ako doteraz). `edgeArrow()` dostal štvrtý parameter,
    unit test ho overuje; nový test v `owlstrike.spec` prejde útoky na mape (čistina oboma smermi, vrch steny, šplhanie
    po liane) a kontroluje, že šípka je pod HUD a ďaleko od všetkých tlačidiel. Screenshoty z emulovaného telefónu.
  - `npm run test:prod`: hráč stiahne 4,60 MB (po M14 4,26 MB), `dist/` má 8,2 MB; pod limitom 6 MB.
  - README: osem levelov, odsek o kopci (sova z diaľky, úkryty, mňauknutie, vietor, rybička v pukline), anglický
    popis, súbory `hill.json`, `hill-map.mjs`, `hill.mjs`, veľkosti po M15. CLAUDE.md: M15 hotový.

### Predvolené rozhodnutia M15 (zmeníme, ak pri playteste nebudú sedieť)

- Pád nie je smrť (hra nemá zranenie pádom); smrteľná je len voda pri pristátí.
- Vietor áno, gejzír ostáva v backlogu (do kopca nepatrí).
- Vrana v tomto leveli nie je, vzduch patrí sove.
- Krátka scéna pred levelom (dve vety), ako pred nocou.
- Po smrti mačky sova chvíľu neútočí a začne znova krúžením.
- Úvodná obrazovka berie zo spodku mapy pás zeme a pozadie (sova sa tam neukáže).

## Milestone 16 — „Zjazd na saniach“

> Stav: **HOTOVÝ** (2026-12-13, okrem playtestu celej hry), navrhnuté a schválené 2026-12-12 (otvorené otázky podľa
> návrhov). Rozsah: [ADR 0022](decisions/0022-rozsah-m16.md).

Nový level 8 medzi výstupom do kopca a svitaním (svitanie bude 9, spolu deväť levelov). Na druhej, tienistej strane
vrcholu ešte leží sneh. Mačka tam nájde staré sánky a vtáčik si na ne sadne, ako si kedysi sadol na lodičku. Mačka sa
na nich spustí dolu svahom. Nie je to klasická plošinovka: sánky idú samy, rýchlosť im dáva svah a hráč uhýba
prekážkam (skok, prikrčenie, brzdenie). Hore je sneh, nižšie sa topí a dolu je už les, aký je na svitaní. Jazda sa
skončí na úpätí, kde dnes svitanie začína. Pohľad je bočný ako v ostatných plošinových leveloch a kamera ostáva tá
istá (nie pseudo-3D ako plavba a útek pred medveďom).

Zadanie od používateľa (2026-12-12):
- Miesto: po leveli 7 (výstup do kopca), pred posledným levelom (svitanie, bude 9).
- Téma: cesta dolu z kopca. Nie klasický plošinový level: mačka sa sánkuje dolu svahom a uhýba prekážkam.
- Vzhľad: na začiatku sneh, potom sa to zmení späť na les.
- Pohľad: klasický bočný ako v bežných leveloch, kamera sa nemení (nie pseudo-3D ako plavba či útek).

Návrh v skratke (zdôvodnenie a zvážené možnosti sú v ADR 0022):
- **Druh levelu:** `PlatformLevelDef` s príznakom `sled`, hrá ho `Game`, nie nový `kind` s vlastnou scénou. Pohľad je
  rovnaký ako v plošinovkách, takže sa použije všetko, čo `Game` už má: tilemapa z Tiled JSON, dlaždice, parallax,
  `CameraRig` (aj `tall`), kontrolné body, pierka, klbko, tajná skrýša, scénky (`Cutscene`), vtáčik, `DevOverlay`
  a sekcie, `level-maps.mjs`, úvodná obrazovka. Nová je len jazda: `Player` dostane režim sánok (ako dnes šplhanie
  alebo `slideTo()` v úvode jaskyne) a v ňom ho neposúva Arcade gravitácia a kolízia so zemou, ale čistá logika
  `Sled` (`src/core/sled.ts`) po povrchu svahu. Arcade telo ostáva, takže prekrytia (pierka, zóny, scénky, cieľ)
  fungujú ako všade.
- **Svahy z dlaždíc:** Arcade svahy nepozná. Každá dlaždica svahu má v tabuľke profil (výška povrchu na ľavom a pravom
  okraji v px): rovina, 1:4, 1:2, 1:1, dolu aj hore (odrazové mostíky). Čistá `src/core/slope.ts` z nich počíta
  povrch `surfaceAt(x)` a sklon pod sánkami. Tabuľku píše generátor dlaždíc spolu s obrázkom (unit test ich porovná).
  Na sánkach sa nikdy nechodí po svahu pešo: pešo len na rovnom vrchu na začiatku a na rovine na konci (bežné
  kolidujúce dlaždice).
- **Jazda:** po svahu dolu sánky zrýchľujú, na rovine a do kopca spomaľujú, majú najvyššiu rýchlosť. Skok, prikrčenie
  (↓, pod konáre), brzda (←) a odrazenie labkami (→, len pomaly, aby sa nikde nezaseklo). Cez hranu alebo mostík pri
  rýchlosti sánky vyletia a dopadnú na svah. Kamera ukazuje viac dopredu podľa rýchlosti (prekážka je vidieť aspoň
  ~1 s vopred); je to to isté `CameraRig`, len iné ladenie predbiehania.
- **Prekážky:** veľké (balvan, peň, kmeň v ceste, stena snehu) = náraz; nízke konáre = prikrčiť sa; malé (hrčka,
  konárik) = zakopnutie (spomalí); roklina alebo potok = jama. Zvieratá na trati odplaší mňau; pazúr sa nepoužíva.
- **Sneh → les:** jedna sada dlaždíc s tromi pásmi (sneh, topiaci sa sneh, lesná zem ako na svitaní), pozadie, kde
  lesné vrstvy postupne prekryjú zasnežené (`fadeIn` podľa postupu doprava, ako na svitaní), obloha z vrchu kopca
  plynulo do začiatku svitania.

Dohodnuté 2026-12-12 (všetky otvorené otázky podľa návrhu):
- **Ročné obdobie a sneh:** hra je inak v lete (svetlušky, kvety na kopci). Na severnej, tienistej strane vysokého
  kopca ostalo staré snehové pole, kam slnko nedosvieti; nižšie sa topí a dolu je les.
- **Sánky:** staré drevené sánky, zabudnuté od zimy pri drevenom smerovníku na vrchu. Vtáčik si na ne sadne
  a zaštebotá, ako pri lodičke. Na konci ostanú pod kopcom (môžu sa ukázať na obrázku začiatku svitania).
- **Ovládanie:** ← brzdí, → odráža sa labkou (len pomaly, na rovine a do kopca), skok (medzerník / Z, aj ↑),
  ↓ prikrčenie pod konáre. Žiadne salta ani natáčanie vo vzduchu. Mňau áno (plaší zvieratá na trati), pazúr nie. Na
  mobile kríž ← → ↓, skok, mňau, pauza.
- **Náraz a pád** ako na rieke a pri medveďovi: veľká prekážka = náraz (veľká mačka sa zmenší, malá stratí život
  a pokračuje od kontrolného bodu na sánkach, chvíľu nezraniteľná); malá prekážka = len zakopnutie (spomalí); pád do
  rokliny alebo potoka = život.
- **Dĺžka:** asi 1,5 minúty jazdy (mapa ~1000–1200 stĺpcov, ~120–160 riadkov na výšku), 4 kontrolné body (úseky A–E).
- **Koniec jazdy:** posledná štvrtina ide už lesom po mokrej tráve a ihličí (pomalšie), na čistine pod kopcom sa sánky
  zastavia v kope lístia, mačka z nich vyletí, otrasie sa a posledných pár krokov do cieľa ide pešo.
- **Príbeh okolo:** bez scény pred levelom (scénka na vrchu kopca tam vedie priamo, ako pri svitaní), úvodná scénka
  s nájdením sánok; sova v tomto leveli neútočí (vzduch patril kopcu, súboj je na svitaní), raz ju len počuť z lesa
  pod kopcom. Vtáčik letí popredu a na konci odletí k dymu z komína.
- **Názov:** „Zjazd na saniach“ / „Sled Ride“, id `sled`.

### Fáza A — rámec a jazda

- [x] **1. Nový level 8 a posunutie svitania** — id `sled` v `LEVEL_ORDER` medzi `hill` a `dawn`, greybox mapa
  `src/levels/sled.json` z `tools/sled-map.mjs` (rozloženie v skripte ako pri noci a kopci; zatiaľ rovný vrch, rovina
  a cieľ, dlaždice a pozadie dočasne z kopca), názov v `texts.ts` (sk aj en), `migrateUnlocked()` (`PROGRESS.INSERTED`
  verzia 5 na pozícii 8): kto mal odomknuté svitanie, má ho aj teraz a k tomu sánky. Zlaté rybičky budú `sled:<n>`.
  Skupiny `route.spec` podľa nového poradia (sánky = level 8, svitanie = level 9), špecifikácie volajú levely cez id.
  Test: hra ide celá od začiatku do konca (aj cez nový level), prevod uloženého postupu (unit), úvod ponúka deväť
  levelov, `?play=sled`, výsledky kopca → sánky → svitanie (životy a body sa prenášajú), hudba kopec → sánky →
  svitanie.
  Stav (2026-12-12): level `sled` je v `LEVEL_ORDER` medzi `hill` a `dawn` (číslo 8), svitanie je 9. Názov „Zjazd na
  saniach“ / „Sled Ride“. Mapa `src/levels/sled.json` (kľúč `sled`) píše `tools/sled-map.mjs`; zatiaľ greybox 120 × 17:
  rovný vrch (riadok 9), schody po dva riadky dolu na rovinu (riadok 15), cieľ; 9 pierok (17 bodov), 2 kontrolné body
  (stĺpce 50, 85). Dlaždice, pozadie a hudba sú zatiaľ z kopca. Uložený postup: `PROGRESS.INSERTED` má verziu 5
  (vložené na 8), takže kto mal odomknuté svitanie, má ho aj teraz a k tomu sánky. Testy: unit `progress.test` (prevod
  z ôsmich levelov, sánky sú level 8 v `Game` medzi kopcom a svitaním, poradie), `levels.spec` (výsledky kopca → sánky
  s rovnakými životmi a vlastnou mapou → cieľ → výsledky → svitanie; výsledky rieky → kopec → sánky), `progress.spec`
  (starý uložený postup so svitaním z ôsmich aj zo siedmich levelov), `music.spec` (kopec → sánky, sánky → svitanie),
  `route.spec` (skupina „level 9“ = svitanie, kopec končí „the sled ride comes next“).
- [x] **2. Svahy z dlaždíc** — greybox dlaždice svahov (`tools/tiles.mjs`: rovina, 1:4, 1:2, 1:1 dolu aj hore, výplň
  pod nimi) a tabuľka profilov (dlaždica → výška povrchu na ľavom a pravom okraji). Čistá `src/core/slope.ts`:
  `surfaceAt(x)` (najvyšší kolidujúci povrch v stĺpci, bez nekolidujúcich dlaždíc tajnej skrýše), `slopeAt(x)` (uhol),
  `null` nad jamou. Greybox mapa dostane dlhý svah s rovinou, hrbom, mostíkom a jamou. `DevOverlay` (G) nakreslí čiaru
  povrchu. Kontrola veľkosti: mapa ~1100 × 150 dlaždíc nesmie zväčšiť sťahovanie priveľmi; keby áno, Tiled nekonečná
  mapa (chunks, Phaser ju číta) alebo nižšia mapa.
  Test: povrch je spojitý cez hrany dlaždíc, uhol podľa profilu, nad jamou `null`, tabuľka sedí s generátorom (unit);
  pešia mačka na rovných častiach sa správa ako doteraz (e2e).
  Stav (2026-12-12):
  - Dlaždice: nový štýl `sled` v `tools/tiles.mjs` (zatiaľ greybox = skala a trávnik kopca, `tiles/sled.png`) má na
    voľných riadkoch 11–12 štrnásť svahových dlaždíc: dolu 1:1 (gid 78), 1:2 (79–80), 1:4 (81–84), hore 1:1 (85), 1:2
    (86–87), 1:4 (88–91). Trávnik ide po svahu stĺpec po stĺpci, pod ním zem. Profily (hĺbka povrchu pod vrchom dlaždice
    na ľavom a pravom okraji) zapíše generátor do `tiles/sled.json` (`slopes`) a v hre sú v `SLOPE.PROFILES`. Ostatné
    štýly sa nezmenili (PNG bajt po bajte rovnaké).
  - Logika `src/core/slope.ts` (čistá): `surfaceAt(grid, x, fromY)` = prvý povrch pod `fromY` (rímsa či strop vyššie sa
    preskočí), `slopeAt()` = uhol (kladný dolu doprava), `null` nad jamou a mimo mapy. `Game.slopeGrid` (len pri
    `PlatformLevelDef.sled`) číta živú vrstvu `ground`: svahová dlaždica podľa profilu, iná kolidujúca rovná, dlaždica
    tajnej skrýše bez kolízie = vzduch.
  - Svahové dlaždice kolidujú v Arcade ako štvorce: pešia mačka (do kroku 3) schádza svah po schodíkoch a stojí až o
    dlaždicu nad nakresleným svahom. Na rovinách je všetko ako doteraz; sánky v kroku 3 pôjdu po profile.
  - Greybox mapa (`tools/sled-map.mjs`, úseky ako rad rovín, svahov dolu / hore a medzier): 140 × 40, `tall`, rovný vrch
    (riadok 8), svah stále strmší (1:4, 1:2, 1:1), rovina s kontrolným bodom, hrb, dlhý svah 1:2, mostík (hore 1:2) nad
    medzerou so spodnejším dopadom, mierny svah 1:4, rovina s druhým kontrolným bodom, strmý zráz a rovina s cieľom.
  - Veľkosť: plná mapa ~1100 × 150 by mala ~400 KB vrstvy `ground` a ďalších ~320 KB prázdnej vrstvy `decor`; mapa sánok
    preto `decor` nemá a `Game` chýbajúcu vrstvu preskočí. Nekonečná mapa (chunks) by veľa neušetrila, lebo pod
    povrchom je všetko zem; ak bude treba, mapa bude nižšia.
  - `DevOverlay` (G alebo `?grid`) kreslí ružovú čiaru povrchu (`DEV_TOOLS.SURFACE`), test API `surfaceAt(x, fromY)` a
    `devOverlay.surfacePoints`.
  Testy: `tests/unit/slope.test.ts` (rovina, jama, profil a uhol, `fromY`, svah dolu aj hore bez schodu pre všetky
  strmosti, tabuľka = generátor, celá mapa sánok spojitá s medzerou a všetkými sklonmi), `tiles.test` (varianty aj pre
  štýl `sled`), `tall.test` (vysoké sú kopec a sánky), `tests/e2e/slope.spec.ts` (povrch zo živej mapy podľa dlaždíc,
  pešia mačka na vrchu a pri cieli stojí a skáče ako inde, čiara v prekrytí len v leveli so svahmi).
- [x] **3. Jazda na saniach** — čistá logika `Sled` (`src/core/sled.ts`): zrýchlenie podľa sklonu, trenie a odpor
  vzduchu, najvyššia rýchlosť; brzda (←), odrazenie (→, len do `PUSH_SPEED`); vo vzduchu balistický let, vzlet cez
  hranu alebo mostík (keď povrch klesá rýchlejšie, ako by sánky padali), dopad na svah (rýchlosť sa premietne do smeru
  svahu, tvrdý dopad spomalí, ale nezraní). Krokuje sa raz za fyzikálny krok (`WORLD_STEP`), rovnako pri každom FPS.
  Ladenie `SLED` vo forme výsledkov pre dizajnéra (najvyššia rýchlosť v dlaždiciach za sekundu, čas do nej na svahu
  1:1, za koľko sa zastaví na rovine a brzdou), fyzikálne hodnoty sa odvodia. `PlatformLevelDef.sled`; `Player.board()`
  / `dismount()`: telo bez gravitácie, poloha zo `Sled`, kolízia so zemou vypnutá, sprite naklonený podľa svahu
  (greybox: obdĺžnik sánok pod mačkou). Mačka zatiaľ začína rovno na sánkach (scénka v kroku 10). Kamera: predbiehanie
  podľa rýchlosti (`CAMERA.SLED`, s `tall` aj zvislo dolu), aby bolo prekážku vidieť aspoň ~1 s vopred. Udalosti
  `sled:board|takeoff|land|brake`, test API `sled` (rýchlosť, uhol, na zemi, brzdí, odráža sa, povrch).
  Test: unit (zrýchľuje dolu, spomaľuje do kopca, najvyššia rýchlosť, brzda, odrazenie, vzlet cez hranu, dopad, pri
  30 / 60 / 144 FPS rovnako); e2e (na greybox svahu zrýchli, brzda spomalí, na rovine zastane a → ho pohne, cez mostík
  vyletí a dopadne, kamera ukáže pri plnej rýchlosti dosť dopredu, 10× reštart).
  Pocit z jazdy: overené playtestom.
  Stav (2026-12-12):
  - Logika `src/core/sled.ts` (čistá): na zemi jedna rýchlosť pozdĺž povrchu (svah ťahá gravitácia × sin uhla, trenie
    a brzda spomaľujú, nikdy nie cez nulu, labka pridáva len do `PUSH_SPEED`, strop `MAX_SPEED`). Kde zem klesá
    rýchlejšie, ako by sánky padali (o viac než `stickPx` za krok), alebo pod nimi nie je, vzlietnu a letia ako hodený
    kameň; pri dopade si nechajú zložku rýchlosti pozdĺž svahu (tvrdý dopad, rýchlo do svahu, len `hardLandKeep`, nikdy
    nezraní). Stena (zem pred nimi vyššie, než ide svah 1:1) ich zastaví (náraz príde v kroku 4). Krokuje sa pevnými
    krokmi 1/120 s s akumulátorom, takže jazda je rovnaká pri 30, 60 aj 144 FPS (namiesto `WORLD_STEP`: telo hýbu
    sánky, nie Arcade). Pomocník `solidAt()` v `slope.ts` (bod v zemi).
  - Ladenie `SLED_FEEL` (výsledky): najvyššia rýchlosť 22 dlaždíc/s, do nej za 2,4 s na svahu 1:1, z nej sa na rovine
    dokĺže 100 dlaždíc, brzda ju zastaví za 1,5 s (na svahu 1:1 sánky udrží), labka do 4 dlaždíc/s za 0,6 s; `SLED` =
    odvodené sily (`deriveSled()`), vo vzduchu gravitácia a najvyššia rýchlosť pádu mačky. Svah 1:4 ťahá mierne
    (~25 px/s²), 1:2 citeľne, 1:1 naplno. Prvé nastavenie s trením na 60 dlaždíc nechalo sánky stáť na svahu 1:4.
  - `Player.board(grid)` / `dismount()`: telo bez gravitácie, polohu mu dávajú sánky (`body.reset` na bežce), zrážku so
    zemou `Game` vynechá (`collider` s process callback `!player.sled`); `onGround` = sánok. ← brzdí, → odráža sa, mňau
    áno, pazúr nie, `awaitingRelease` po návrate platí. Greybox: hnedá doska (`SLED.LOOK`) pod mačkou, obe naklonené
    podľa `tilt` (vo vzduchu k smeru letu, najviac 40°). `Game` posadí mačku na sánky na začiatku a po každom návrate na
    kontrolný bod (stoja, rozbehne ich svah alebo labka). Smrť (`die()`) sánky zahodí; `teleport` ich prenesie (v pokoji).
  - Kamera (`CameraRig`): na sánkach predbieha podľa rýchlosti (`SLED.CAMERA`, `sledLead()`): dopredu 0,5 s jazdy (najviac
    180 px), dolu 0,3 s klesania (najviac 60 px), v pokoji 16 px hore. Pri ~300 px/s je pred mačkou ~340 px, teda viac ako
    sekunda jazdy.
  - Udalosti `sled:board|takeoff|land|brake`, test API `sled` (poloha, rýchlosť, uhol, sklon kresby, na zemi, brzdí,
    odráža sa, stena, povrch, počty udalostí) a `camera.leadX`.
  - Greybox mapa: vrchol skrátený na 8 stĺpcov (mačka sa odrazí labkou), 128 × 40; pierka nižšie, na dráhe sánok.
    Celá jazda od odrazenia po cieľ trvá ~10 s: vzlet z mostíka cez medzeru, vzlet zo strmého zrázu s tvrdým dopadom.
  Testy: `tests/unit/sled.test.ts` (sily z výsledkov, top rýchlosť za ~2,4 s a nie vyššia, dokĺzanie a brzda podľa
  výsledkov, státie, labka po `PUSH_SPEED`, sám sa rozbehne na 1:4, brzda drží na 1:1, do kopca spomalí a vráti sa,
  vzlet cez hranu a dopad nižšie, pomaly cez schod len zíde, jama, mostík s dopadom za medzerou, tvrdý dopad, stena na
  zemi aj vo vzduchu, sklon kresby, 30 / 60 / 144 FPS rovnako, predbiehanie kamery), `tests/e2e/sled.spec.ts` (štart na
  sánkach v pokoji, labka, svah ťahá; brzda, dokĺzanie a znovu labka; z vrcholu cez mostík ponad medzeru a kamera vidí
  sekundu dopredu; pád do medzery = život a sánky na kontrolnom bode; celá greybox jazda do cieľa; 10× reštart).
  `slope.spec` stratil test pešej mačky (v leveli sa už nechodí).
- [x] **4. Skok, prikrčenie a nárazy** — skok zo sánok (výška v dlaždiciach, menší ako pešo), prikrčenie (↓: nižšie
  telo, nedá sa skákať). Tiled objekty: `sled-rock` / `stump` / `log` (preskočiť), `branch` (obdĺžnik vo výške hlavy,
  prikrčiť sa), `bump` (malá hrčka = zakopnutie: spomalí, mačka sa zakolíše), stena snehu alebo schod vyšší ako
  `SLED.STEP_PX` = náraz, jama = pád pod mapu. Čisté kontroly `sledHits()` v `src/core/sled.ts`. Náraz cez
  `killPlayer('crash')`: veľká mačka sa zmenší, malá stratí život, návrat na kontrolný bod na sánkach, pomalý
  rozjazd, chvíľu nezraniteľná. Kontrolné body stoja na rovinkách. Udalosti
  `sled:jump|duck|stumble|crash`, test API `sled.things`, landmarks pre nové objekty.
  Test: kameň bez skoku = náraz, so skokom nie; konár bez prikrčenia = náraz, s prikrčením nie; hrčka spomalí bez
  straty života; veľká mačka sa len zmenší; jama = život; návrat na kontrolný bod na sánkach; 10× reštart.
  Stav (2026-12-12):
  - Skok so sánkami (medzerník / Z / ↑): 2 dlaždice (`SLED_FEEL.jumpTiles`, pešo 3,5), rýchlosť pozdĺž svahu ostane;
    stlačenie tesne pred dopadom (0,12 s) aj tesne po zjazde z hrany bez skoku (0,1 s) ešte skočí. Prikrčenie (↓
    držané): mačka leží na sánkach (póza `cat-slide`), skok vtedy nejde. Udalosti `sled:jump`, `sled:duck`.
  - Veci na trati (Tiled obdĺžniky, spodok na zemi; `LEVEL.SLED_THING_TYPES`): `sled-rock`, `stump`, `log` (preskočiť),
    `branch` (vo výške hlavy: spodok 10 px nad zemou, prikrčená mačka má 7 px, sediaca 14; `SLED.BOX`), `bump` (hrčka:
    zakopnutie = 60 % rýchlosti a mačka sa pol sekundy kolíše, raz za život). Čisté `sledHits()` (box sánok proti veci,
    s 2 px rezervou), `sledOutcome()`, `sledMeets()`; `Sled.box()`, `Sled.stumble()`. Greybox: farebné obdĺžniky
    (`SLED.THINGS`).
  - Náraz (`Game.crashSled()` → `killPlayer('crash')`, udalosť `sled:crash` s `kind`): do veci, alebo do steny
    (zem strmšia ako 1:1, aj stena jamy pri páde) rýchlejšie ako `SLED.CRASH_SPEED` (60 px/s; `Sled.wallImpact`).
    Veľká mačka sa zmenší a ide ďalej cez vec (bliká), malá stratí život a vráti sa na kontrolný bod na sánky v pokoji.
    Hrčky sa po návrate obnovia. Samostatný „schod vyšší ako `STEP_PX`“ nie je: v mape sú len svahy po 1:1 a steny.
  - Poučenie z mapy: kameň hneď za kontrolným bodom sa po návrate nedá preskočiť (sánky idú len rýchlosťou labky, skok
    je ~35 px dlhý), preto veci stoja pred kontrolným bodom alebo za svahom. Skok do protisvahu (hrb hneď za kameňom)
    dopadne tvrdo a ubere 30 % rýchlosti, takže sánky potom nepreleteli medzeru. Greybox mapa je 136 stĺpcov: dlhšia
    rovina pri prvom kontrolnom bode (kameň na st. 34, kontrolný bod 42), konár nad dlhým svahom (63), hrčka na miernom
    svahu (83), pri päte peň (113), kmeň (121) a konár (127), cieľ 131.
  - Test API `sled.ducking`, `stumbleMs`, `things` (s `tripped`), počty `jumps|ducks|stumbles|crashes`,
    `setSledThings()`; landmarks `SLED_THINGS`.
  Testy: unit `sled.test` (výška skoku a rýchlosť, prikrčený neskočí, skok pred dopadom a po zjazde z hrany len raz,
  box a prikrčenie pod konárom, rezerva, hrčka spomalí a kolíše, `sledMeets` vynechá hotové, stena zaznamená rýchlosť
  nárazu); e2e `sled.spec` s malým jazdcom v stránke (skáče pred kameňom / pňom / kmeňom, prikrčí sa pod konárom; dá sa
  vypnúť): celá jazda do cieľa bez nárazu (skoky, prikrčenia, jedno zakopnutie), kameň bez skoku = náraz, život a
  návrat na začiatok na sánkach (pred kameňom nie je kontrolný bod), so skokom nie; konár bez prikrčenia = náraz,
  s prikrčením nie; veľká mačka sa len zmenší a prejde cez kameň; hrčka spomalí a mačka sa kolíše bez straty života;
  10× reštart aj s vecami na trati.
- [x] **5. Mňau, pazúr a mobil** — v režime sánok pazúr nič nerobí (`levelHasClaw()`), mňau ostáva (zvieratá v kroku 7).
  Dotykový režim `sled` v `Touch`: kríž ← → ↓, skok, mňau, pauza, bez pazúra; ↑ na kríži tu skáče (nie je po čom
  šplhať).
  Test: `touch.spec` (emulovaný telefón: tlačidlá režimu `sled`, ← brzdí, ↓ prikrčí, skok), HUD ukazuje mňau.
  Stav (2026-12-12):
  - Na saniach jazda nečíta kláves pazúra vôbec (`Player.ride()`), mňau áno (HUD ho ukazuje, ako všade okrem úteku
    pred medveďom). `levelIsSled(n)` a `levelHasClaw(n)` v constants (pazúr = platformový level na labkách).
  - `Touch`: režim `sled` (`TouchMode` v `src/core/touch.ts`); čisté `keysForMode()` + `TOUCH_UNUSED` zahodia
    klávesy, ktoré režim nepoužíva (loď: hore, dole, pazúr; útek: aj mňau; sane: pazúr), a na saniach zmenia hore z
    kríža na skok. Tlačidlo pazúra sa na saniach nekreslí; kríž má všetky štyri ramená.
  - Pauza: druh `sled` (`Pause.kind`), Ovládanie ukazuje riadky `PAUSE.TEXT.CONTROLS_SLED` / `_TOUCH` (brzda, odraz,
    skok, mňau; rady: prikrčiť sa pod konár, kameň a peň preskočiť, hrčka len spomalí) + spoločné riadky úvodu.
    Úvodná obrazovka svoje Ovládanie nemení (sane tam zatiaľ nespomína).
  Testy: unit `touch.test` (kľúče podľa režimu, hore na saniach = skok, len sane sú platformový level bez pazúra);
  e2e `touch.spec` (telefón na saniach: režim `sled`, → odraz, ← brzda, ↓ prikrčenie, hore z kríža aj veľké tlačidlo
  skočia, mňau, bez pazúra aj z klávesnice), `pausemenu.spec` (Ovládanie na saniach), `language.spec` (riadky sánok
  sa zmestia v sk / en na počítači aj telefóne).

### Fáza B — trať

- [x] **6. Povrchy a padajúci sneh** — Tiled obdĺžniky `surface` (vlastnosť `kind`): `ice` (rýchlejšie, brzda slabšia),
  `powder` (hlboký sneh, pomalšie), v lese `grass` / `needles` / `mud` (pomalšie). Snehová čiapka zo smreka (Tiled bod
  `snow-cap`, čistá logika ako stalaktit: keď sa mačka blíži, konár sa zatrasie a zhodí kopu snehu na trať tam, kde
  bude mačka; brzdou alebo odrazením sa dá prejsť pred ňou či za ňou; zásah = zakopnutie). Udalosti
  `sled:surface`, `snowcap:shake|drop`.
  Test: unit (povrchy menia zrýchlenie, čiapka padá načas pri 30 / 60 / 144 FPS); e2e (na ľade rýchlejšie, v prašane
  pomalšie, čiapku sa dá obísť brzdou).
  Stav (2026-12-12):
  - Povrchy: Tiled obdĺžnik `surface` (vlastnosť `kind`: `ice` | `powder` | `grass` | `needles` | `mud`), nohy sánok v ňom
    = ten povrch (`surfaceKindAt()`, null = sneh). Ladenie ako výsledky v `SLED_FEEL.surfaces`: ako ďaleko sánky
    doplachtia z najvyššej rýchlosti po rovine (sneh 100 dlaždíc; ľad 400, prašan 40, tráva 60, ihličie 70, blato 30) a
    za ako dlho brzda zastaví (ľad 4 s); z toho trenie a brzda (`SLED.SURFACES`). Na svahu 1:2 (ťahá 117 px/s²) prašan
    (97) ešte sotva zrýchľuje, blato (129) zastaví. Odraz labkou ide na každom povrchu rovnako. Zmena povrchu na zemi =
    udalosť `sled:surface` (`kind`, null = späť na sneh). Greybox: pás vo farbe povrchu po zemi (`SLED.SURFACE_LOOK`).
  - Snehová čiapka: Tiled bod `snow-cap` (spodok snehu na konári) → `src/entities/SnowCap.ts` nad `SnowCap` v
    `src/core/snowcap.ts` (čistá logika, jedna časová os od začiatku trasenia: hanging → shaking 0,5 s → falling (pád
    ½gt², g 900) → pile 0,6 s → gone; dlhý snímok prejde viac fáz naraz). Spustí ju sánka, ktorá by s rýchlosťou a
    zrýchlením, aké má teraz (`Sled.coastAx` = ťah svahu mínus trenie povrchu, `coastReach()`), prišla do polovice času
    kopy; pomalšia ako `MIN_SPEED` (100 px/s) sa počíta ako 100, takže odrazená labkou (64) príde, keď je kopa preč.
    Zásah padajúcou hrudou alebo vbehnutie do kopy = zakopnutie (`Sled.stumble()`, `sled:stumble` s `kind` 'snow'),
    hruda sa rozprskne (bez kopy). Prejsť sa dá brzdou (príde po kope) alebo skokom cez kopu; blikajúca mačka ju spustí,
    ale sneh ňou prepadne. Po návrate na kontrolný bod visí znova. Udalosti `snowcap:shake|drop|land`. Ladenie `SNOW_CAP`.
  - Poučenie z mapy: čo berie rýchlosť (zásah snehom, brzdenie pred ním, prašan, ihličie), nesmie byť tesne pred vecou
    na skok ani pred mostíkom — pomalé sánky kmeň (28 px) nepreskočia (treba ~90 px/s), medzeru nepreletia. Greybox mapa:
    ľad st. 78–83, prašan 84–90, čiapka nad druhou rovinou (st. 96; zráz za ňou vráti rýchlosť), peň 107 a kmeň 113 hneď
    pod zrázom, konár 120, ihličie 116–124, tráva 124–136, čiapka 127 pred cieľom.
  - Test API `sled.surfaceKind`, `surfaces`, `snowCaps` (`phase`, `dropPx`, `fallPx`, `landsAfterS`), log `surfaces`,
    `capShakes|capDrops|capLands`, `snowHits`; `setSledSurfaces()`, `setSnowCaps()`; landmarks `SLED_SURFACES`, `SNOW_CAPS`.
  Testy: unit `sled.test` (trenie a brzda podľa povrchu, ľad rýchlejší / prašan pomalší / blato zastaví na 1:2, brzda na
  ľade dlhšia, odraz v blate, udalosti vstupu a výstupu), `snowcap.test` (spúšťač podľa rýchlosti aj zrýchlenia, fázy
  v rovnakom čase pri 30 / 60 / 144 FPS, plachtiace sánky — spomaľujúce aj zrýchľujúce — kopu stretnú, zásah, rozprsknutie,
  reset); e2e `sled.spec` (povrchy z mapy, ľad rýchlejší a prašan pomalší dolu dlhým svahom, udalosti; čiapka nad
  úpätím: bez brzdy zásah bez straty života, s brzdou pri trasení nie; po návrate visí znova; celá jazda: malý jazdec brzdí
  pred čiapkou a potom sa odrazí, do cieľa bez zásahu a nárazu, povrchy v poradí mapy).
- [x] **7. Zvieratá na trati** — Tiled bod `crosser` (zajac v snehu, srnka v lese): keď je mačka o `TRIGGER_S` ďaleko,
  vybehne na trať a zastane; mňau v dosahu pred mačkou = uskočí preč, inak náraz (zviera sa nezraní, uskočí, mačka
  spadne). Čistá logika ako `ShoreVisit` na rieke. Udalosti `crosser:enter|flee`, test API `crossers`.
  Test: unit (fázy, spúšťač podľa rýchlosti); e2e (mňau ho odplaší, bez mňau náraz, po návrate na kontrolný bod je
  späť).
  Stav (2026-12-12):
  - Tiled bod `crosser` na zemi (vlastnosť `kind`: `hare` | `deer`) → `src/entities/Crosser.ts` nad `Crosser` v
    `src/core/crosser.ts` (čistá logika: waiting → entering 0,4 s → standing → fleeing 0,6 s → gone). Vybehne, keď by
    k nemu sánky došli za `TRIGGER_S` (1,5 s; pomalšie ako 100 px/s sa počítajú ako 100), takže s náskokom kamery je
    vidno, ako beží na trať; potom stojí, kým ho niečo nepošle preč. V ceste je od polovice výbehu.
  - Mňau: zviera ho počuje `HEAR_PX` (10 dlaždíc) pred hlavou mačky a 3 dlaždice nad / pod ňou — ďalej, ako siahajú
    nakreslené vlny (4 dlaždice): sánky pri 250 px/s majú na mňau ~0,6 s. Game ho pridáva v `onMeow`.
  - Vbehnutie do neho (box sánok proti telu zvieraťa, 2 px rezerva; zajac 12 × 10, srnka 18 × 22 — zajaca sa dá aj
    preskočiť) = `crashSled(kind)`: veľká mačka sa zmenší, malá stratí život; zviera sa nezraní a odskočí. Po návrate
    na kontrolný bod čaká znova. Udalosti `crosser:enter`, `crosser:flee` (`scared`: mňau / náraz). Ladenie `CROSSER`
    (greybox: blok, ktorý narastie spoza trate a odskočí hore a dozadu).
  - Greybox mapa: zajac na prvej rovine za jej kontrolným bodom (st. 46), srnka v lese pod kopcom za kmeňom (st. 124).
  - Test API `sled.crossers` (`kind`, `x`, `y`, `phase`, `scared`), log `crosserEnters|crosserScared|crosserBumped`,
    `setCrossers()`; landmarks `CROSSERS`. Malý jazdec v `sled.spec` mňauká na zviera na trati (dá sa vypnúť).
  Testy: unit `crosser.test` (spúšťač podľa rýchlosti a `MIN_SPEED`, výbeh a státie, v ceste od polovice, okraj a skok
  ponad nevadia, počutie pred / za mačkou a výška, odchod, reset, rovnaký čas pri 30 / 60 / 144 FPS); e2e `sled.spec`
  (zajac na úpätí: bez mňau náraz, život, odskočí a po návrate čaká; s mňau v čase odbehne a sánky idú ďalej; celá jazda
  odplaší obe zvieratá).

### Fáza C — vzhľad, zvuk, príbeh a level

- [x] **8. Vzhľad** — dlaždice (`tools/tiles.mjs`, štýl `sled`: jedna sada s pásmi sneh / topiaci sa sneh / lesná zem
  ako na svitaní, každý so svahmi a variantmi), prepadávacie plošiny ak budú (zamrznutá doska), sánky a mačka na nich
  (`tools/sprites.mjs`: sedí, prikrčená, skok, brzda, náraz s kotúľaním), prekážky a zvieratá (`tools/sled.mjs` →
  `public/assets/own/sled/`), pozadie `SLED_PARALLAX` (`tools/parallax.mjs` `sled-*`: zasnežené hrebene a smreky,
  lesné vrstvy ich prekryjú podľa postupu doprava, v doline dym z komína ako cieľ), obloha z vrchu kopca do začiatku
  svitania. Efekty: snehový prach pri brzde a dopade, stopa za sánkami, iskrenie snehu. Úvodná obrazovka: pás zeme zo
  snehu a pozadie zo začiatku mapy. CREDITS.
  Test: textúry sa načítajú, mapa je kreslená dlaždicami sánok, vrstvy sa prelínajú podľa postupu, úvod ukáže sneh.
  Vzhľad: overí playtest.
  Stav (2026-12-13):
  - Dlaždice: štýl `sled` v `tools/tiles.mjs` má tri pásy pod sebou, každý celá sada 7 × 13 (91 dlaždíc) aj so svahmi a
    variantmi: sneh (bridlica kopca pod snehovou perinou, iskričky), topiaci sa sneh (tráva so snehovými fľakmi, mokrá
    zem, mláka), lesná hrabanka (ihličie, mach, šiška). Pás `n` = gid + `n` × `TILE_BANDS.TILES`; `banded()` posunie
    tabuľky (`SLOPE.PROFILES`, `groundVariants(def)` podľa `PlatformLevelDef.tileBands`). `tools/sled-map.mjs` kreslí
    pás podľa stĺpca (`BANDS`: sneh do st. 97, topenie 98–111, les od 112). Prepadávacie plošiny nie sú (mapa ich nemá).
  - Mačka na saniach (`cat-sled.png` zo `tools/sprites.mjs`, 6 snímok: sedí ×2 s chvostom vo vetre, mňau, prikrčená,
    vo vzduchu, brzdí); sane sú samostatný obrázok, ktorý sa nakláňa so svahom. Náraz: sane ostanú stáť, mačka odletí so
    snímkou zranenia a pretočením zo smrti (to je to kotúľanie); vlastnú snímku nemá.
  - `tools/sled.mjs` → `public/assets/own/sled/` (`SLED_ART`): sane, kameň, peň, kmeň, hrbolček, konár (smrek za traťou +
    konár pred mačkou), čiapka snehu (vysoký smrek, konár so snehom, kopa po páde), zajac a srnka (3 snímky: stojí, beží).
    Povrchy (`SLED.SURFACE_LOOK`) sú kreslené po stĺpcoch pixelov (ľad sa leskne, prašan je nadýchaný, blato tmavé).
  - Pozadie `SLED_PARALLAX`: obloha prvého svetla z kopca (`hill-sky-dawn`), `sled-far` zasnežené štíty nad dolinou s
    chalúpkou a dymom z komína, `sled-mid` kopce so smrekmi, `sled-near` záveje; od topenia snehu (postup ~0,85) sa cez ne
    prelínajú vrstvy lesa (Tall Forest v tónoch svitania) a snehové zmiznú — vrstva s `fade` { from, to, out? }
    (`fadeAlpha()` v `src/core/dawn.ts`). Postup sánok sa ráta doprava (nie podľa výšky ako na kopci).
  - Efekty `src/systems/SledFx.ts` (ladenie `SLED_FX`): sprej spred sánok pri brzde (sneh, na lesnej zemi hlina), pufnutie
    pri dopade (viac pri tvrdšom), náraze, zakopnutí a páde čiapky, stopa za sánkami v snehu (čistá `Trail` v
    `src/core/trail.ts`: bod každé 3 px, posledných 180, bez čiary cez vzduch a cez teleport), iskričky na snehu v zábere.
  - Úvodná obrazovka sama ukáže snehový začiatok (pás zeme z pásu 0, lesné vrstvy pri postupe 0 skryté).
  - Test API `sled.look` (`anim`, `snow`, `trail`, `stretches`, `particles`). CREDITS doplnené.
  Testy: unit `trail.test` (stopa, medzery, `fadeAlpha`), `tiles.test` (varianty každého pásu); e2e `sledlook.spec`
  (textúry a animácie, mapa v troch pásoch, vrstvy hore vs. pod kopcom, stopa a nový úsek po skoku, brzda so snehom,
  úvodná obrazovka).
- [x] **9. Zvuk a hudba** — hudba `sled` (`tools/music.mjs`: svižná, rolničky, ~30 s slučka), zvuky (`tools/sfx.mjs`):
  šuchot sánok podľa rýchlosti (každých `SOUND.EVERY_PX`, ako kroky medveďa), skok, dopad do snehu, brzda (škrabanie),
  náraz (`bonk` + pufnutie snehu), padajúca čiapka, zajac. Sťahovanie pod 6 MB (`npm run test:prod`).
  Test: hudba `sled` a zvuky v logu `sfx`; prechod hudby kopec → sánky → svitanie.
  Stav (2026-12-13):
  - Hudba `sled` (`AUDIO.SLED_MUSIC`, `tools/music.mjs` `sledTrack()`): 16 taktov pri 132 BPM (~29 s) v D dur —
    rolničky na každú osminu (šum + drobné vysoké zvončeky, na 2 a 4 silnejšie), basa „um-pa“ s akordmi na ľahkú dobu,
    poskakujúca melódia (vlastná), na konci poryv vetra do poslednej frázy; posledný takt na A vedie späť do D.
  - Zvuky (`tools/sfx.mjs`): `swish` (sánky po snehu) a `rustle` (po lesnej zemi): Game vysiela `sled:swish`
    { speed, snow } každých `SLED.SOUND.EVERY_PX` (56 px) jazdy po zemi, pomalšie ako `QUIET_SPEED` ticho; hlasitosť
    podľa rýchlosti (aspoň `MIN_VOLUME`). `snow-land` pri dopade od `LAND_MIN_IMPACT` (× náraz), `brake` (škrabanie),
    skok = `jump`; zakopnutie = `stumble`, sneh z čiapky = `puff`; náraz = `bonk` + `puff` (do zvieraťa len `puff`);
    `snow-fall` pri páde čiapky a `puff` pri jej dopade; `hare` / `hooves` keď zviera vybehne a keď odbehne (len blízko
    kamery).
  - Sťahovanie: hudba ogg 161 kB + mp3 229 kB, zvuky po pár kB (pozri `npm run test:prod`).
  Testy: e2e `sled.spec` (celá jazda: všetky zvuky okrem nárazu; kameň bez skoku: `bonk`, `puff`, `die`),
  `music.spec` (kopec → sánky prelínanie do vlastnej slučky, kopcová stíchne; sánky → svitanie). Ako znie: overí playtest.
- [x] **10. Príbeh** — úvodná scénka `sled-find` (`on: ['new', 'next']`): tienistá strana vrcholu so snehom, mačka sa
  pozrie dolu (dym z komína ďaleko), vtáčik sadne na staré sánky a zaštebotá, mačka ich potlačí k hrane, naskočí
  (krok scénky alebo cue `sled-board` → režim sánok) a jazda sa začne. Na konci scénka `sled-end` (Tiled `scene` na
  rovine pod kopcom): sánky sa zastavia v kope lístia, mačka vyletí, otrasie sa (`cat-shake`), krátka veta, vtáčik
  odletí k dymu, mačka ide do cieľa. Svitanie: úvod `dawn-home` ostáva; obrázok začiatku `exit-hilltop.png` môže dostať
  sánky pod svahom. Scéna pred levelom nie je; sova len raz zahúka z lesa pod kopcom (zvuk). Texty sk aj en.
  Test: scénky odohrajú aj sa dajú preskočiť (mačka skončí na rovnakom mieste, na sánkach / v cieli), pri `?play` bez
  scénky na sánkach, `levelscenes.spec`, `cutscene.test`, `story.test`, `language.spec`.
  Tempo a texty: overí playtest.
  Stav (2026-12-13):
  - Úvod `sled-find` (`PlatformLevelDef.opening`, `['new', 'next']`): kým hrá, mačka nie je na sánkach a staré sánky
    stoja pri Tiled `place` `sled-parked` (`Game.parkedSled`, za mačkou). Mačka (od `sled-find` tesne za nimi) ide k
    hrane pri smerovníku (`summit-edge`, Tiled `prop` `signpost`), pohľad sa posunie dolu kopcom (v doline chalúpka s
    dymom: v `sled-far` je teraz na x 380, viditeľná z vrchu aj na úvodnej obrazovke), veta `sledFar` (smutne); vtáčik
    `sled-find` (`arrives`, `opening`, `down`) priletí na sánky, zaštebotá, mačka sa otočí, `birdChip`, `sledFound`
    (veselo), vtáčik odletí dolu kopcom; mačka sa vráti za sánky, cue `sled-push` (sánky idú `SLED_STORY.PUSH_DX` pred
    ňou, len dopredu), dotlačí ich k `sled-pushed`, skočí na spawn (posunutý na st. 5) a cue `sled-board` = na sánkach
    (aj pri preskočení). Pri `?play` je na sánkach od začiatku.
  - Koniec `sled-end` (Tiled `scene` v kope lístia, `prop` `leaves` vpredu, st. 128–130): cue `sled-stop` = sánky
    stoja (obrázok ostane), mačka zosadne, udalosť `sled:stop` (lístie letí, šuchot + pufnutie); skok von na `sled-out`,
    `cat-shake`, `sledLeaves` (veselo); vtáčik `sled-end` pri cieli zaštebotá a odletí doprava hore (k dymu); mačka
    ide do cieľa (posunutý na st. 132–134), level končí (aj pri preskočení).
  - Sova: Tiled `cue` zóna `owl-far` na druhej rovine (st. 94) = raz zahúka (`owl:hoot`).
  - Texty sk / en: `sledFar`, `sledFound`, `sledLeaves`. Grafika: smerovník a kopa lístia v `tools/sled.mjs`
    (`SLED_ART.PROPS`, `placeProp()`). Test API `parkedSled`.
  - Nespravené: sánky pod svahom na obrázku začiatku svitania (`exit-hilltop.png`) — v pláne „môže“, nechané na neskôr.
  Testy: e2e `levelscenes.spec` „the sled ride“ (úvod celý: vety, vtáčik, tlačenie, na sánkach na spawne, potom jazda;
  Esc v úvode; `?play` bez úvodu; koniec celý so sovou cestou; Esc na konci = level hotový).
- [x] **11. Mapa levelu** — `tools/sled-map.mjs` píše `src/levels/sled.json`. Úseky (návrh): A vrch a mierny zasnežený
  svah (prvé hrčky a kamene, naučí skok); B strmý sneh (mostíky, konáre, ľad a prašan); C rozdvojenie: horná cesta
  cez mostíky k záveji, za ktorou je v tajnej skrýši zlatá rybička, dolná bezpečná; D topiaci sa sneh (fľaky trávy,
  snehové čiapky zo smrekov, zajac); E les (mokrá tráva, ihličie, korene, potok so skokom, srnka), rovina a cieľ.
  4 kontrolné body na rovinkách, pierka (1/5/10, oblúky nad skokmi, nízko pod konármi), jedno klbko. `route.spec`
  „level 8 (the sled)“ prejde úsek po úseku s botom `__bot.ride(toX)` (skočí v správnej vzdialenosti podľa rýchlosti,
  prikrčí sa pod konármi, brzdí pred čiapkami, mňaukne na zvieratá).
  Test: každý úsek prejde bot bez nárazu; `landmarks()` číta nové objekty; reštart 10×.
  Obtiažnosť: overené playtestom.
  Stav (2026-12-13): mapa 564 × 149 dlaždíc (209 KB), päť úsekov, kontrolné body na st. 112, 247, 335, 443, cieľ 560–562.
  - A (0–111) vrch (scénka) a prvé svahy: hrčka st. 29 (len zakopnutie), prvý kameň 47 (skok, oblúk pierok nad ním),
    peň 71, hrčka 77, hrb (strieborné pierko), kameň 104 pred kontrolným bodom.
  - B (112–246) strmý sneh: mostík nad jamou (st. 135–142), ľad 151–163 s konárom 157, nízky konár 166 (pierka pod
    ním), kmeň 187 (ďaleko na rovine: skok zo svahu tesne nad prekážkou je nízky), druhý mostík nad jamou (st. 212–219),
    prašan 228–236 s konárom 232, hrčka 239.
  - C (247–334) rozdvojenie: dlhý mostík st. 270–273; skok kdekoľvek na ňom (okno ~3 stĺpce) vynesie sánky na hornú
    cestu (snehové rímsy dve dlaždice hrubé, aspoň tri riadky nad dolnou, zlaté pierko, mostík medzi rímsami so
    striebornými pierkami); bez skoku alebo so skokom skôr či neskôr ostanú dole (nikde náraz). Na druhej rímse
    záveja st. 305–311: jej spodné tri riadky sú tajná skrýša (`secret`, vchod zľava, prasklina) — sánky ňou prejdú
    a vezmú zlatú rybičku (`sled:0`); skok nad závejou ju minie. Rímsa končí nad dolnou cestou, sánky dopadnú na
    svah pred kontrolným bodom. Dolná cesta: modré pierka, hrčka.
  - D (335–442) topiaci sa sneh (pás dlaždíc 1): tráva 352–364 so snehovou čiapkou 361.5, klbko 374.5, zajac 384.5,
    blato 398–406 s čiapkou 402.5, kameň 420 (oblúk pierok), sova zahúka (cue `owl-far` st. 416).
  - E (443–563) les (pás 2): mokrá tráva s koreňmi (hrčky 464, 469), potok — jama st. 490–493 (skok, dve strieborné
    pierka), ihličie 494–524 s kmeňom 500 (strieborné pierko), srnka 520.5, rovina pod kopcom (tráva) s kopou lístia
    557 (scénka `sled-end`), cieľ.
  - 37 pierok = 78 bodov. Hĺbka zeme: len 16 riadkov pod povrchom (hlbšie nikdy nie je vidieť; prázdne dlaždice
    zaberajú v JSON polovicu). Pás dlaždíc sa pod povrchom mení šikmo (vrstvy, nie stena).
  - Prečo je mapa taká vysoká: trenie snehu (`coastTiles` 100) treba zaplatiť výškou, asi riadok na päť stĺpcov.
    Jazda trvá podľa simulácie ~53 s bez zastavenia (~64 s, keď sa každý úsek ide od kontrolného bodu); odhad v ADR
    bol 1,5 minúty — dĺžku posúdi playtest.
  - Pri ladení som použil simuláciu čistej logiky `Sled` v Node nad vygenerovanou mapou (mimo repa), potom hru.
  - Testy: `route.spec` „level 8 (the sled)“ (šesť testov: A–E od kontrolných bodov a horná cesta s rybičkou) s botom
    `__bot.ride(toX, { fork })` (skáče kamene, pne, kmene a okraje jám, krčí sa pod konármi, brzdí pred čiapkami,
    mňaukne na zvieratá, odráža sa, keď je pomalý); `landmarks()` má `SLED_FORK` (mostík pred hornou cestou, z dlaždíc);
    `sled.spec` číta miesta z dlaždíc (prvá jama, prvý dlhý svah 1:2, rovina pod kopcom), celá jazda s jazdcom
    (skáče aj jamy); `levelscenes.spec` koniec od potoka, sova zvlášť.
  - Vzhľad potoka a záveje: v backlogu (jama zatiaľ ukazuje pozadie).

### Fáza D — záver

- [x] **12. Finálna kontrola M16** — texty sk/en (`language.spec`), telefón (tlačidlá režimu `sled`), všetky testy, FPS
  ~60 vo všetkých deviatich leveloch (aj na emulovanom telefóne, mapa je veľká), reštart 10× v novom leveli,
  `npm run test:prod` (pod 6 MB), README (deväť levelov, sánky), CLAUDE.md, playtest celej hry.
  Stav (2026-12-13): všetky testy — 425 jednotkových, 523 e2e; jeden e2e test zlyhal a s M16 nesúvisel:
  `jump.spec` „no jump once coyote time has run out“ staval mačku na rímsu pri lianách (st. 241, r. 5), ktorá sa pri
  ladení L1 (40 stĺpcov vložených pri st. 160) posunula na st. 281 — mačka padala do prázdna a test vypršal. Opravené
  (st. 281), `jump.spec` prešiel 5× za sebou.
  FPS nad 55 vo všetkých deviatich leveloch, na saniach aj v plnej rýchlosti (nový test v `performance.spec`, úsek B)
  a na emulovanom telefóne (pridaný `sled`). Texty sk/en (`language.spec`) aj tlačidlá režimu `sled` na telefóne
  (`touch.spec`) prešli, reštart 10× (`sled.spec`) tiež. `npm run test:prod`: hráč stiahne 5,18 MB (limit 6 MB),
  `dist/` 8,5 MB. README: deväť levelov, odsek o saniach, ovládanie na saniach (klávesnica aj telefón), anglický text
  pre itch.io, veľkosti. Screenshoty (vrch, ľad, rozdvojenie, záveja, topiaci sa sneh, potok, úpätie s lístím, telefón):
  bez chýb v konzole. Ostáva tvoj playtest celej hry.

### Predvolené rozhodnutia M16 (zmeníme, ak pri playteste nebudú sedieť)

- Jedna dráha zľava doprava a dolu, s jedným rozdvojením (horná cesta k rybičke); žiadne salta ani triky.
- Pád z výšky nezraňuje (ako v celej hre); zraní len náraz, jama a zviera bez mňau.
- Po návrate na kontrolný bod sánky stoja a rozbehnú sa samy (pomaly) alebo odrazením.
- Vietor, sova a vrana v tomto leveli nie sú; ježko ani hadík tiež nie (na sánkach sa nedá škriabať).
- Úvodná obrazovka berie zo začiatku mapy pás snehu a pozadie.

## Milestone 17 — „Štatistiky“

> Stav: **HOTOVÝ** (2026-12-21; schválený 2026-12-19). Kroky 1–7 a 9 hotové, krok 8 (mapa smrtí) odložený do
> `docs/backlog.md`. Rozsah,
> porovnanie služieb a súkromie: [ADR 0023](decisions/0023-rozsah-m17-analytika.md). Vychádza z odloženého návrhu
> v `docs/backlog.md` („Herná analytika“, 2026-12-11).

Zadanie od používateľa (2026-12-19): „Napíš plán, ako by sme mohli pridať meranie herných udalostí, napr. spustenie
hry, zatvorenie hry, začiatok levelu X, dokončenie levelu X a samozrejme ďalšie.“

Cieľ: anonymne vidieť, ako hru hrajú iní. Koľko ľudí ju spustí, kam sa dostanú (lievik L1 → L9), v ktorom leveli
a úseku odchádzajú, kde a na čo umierajú, ako dlho trvá level, aká obťažnosť, jazyk hry a či sa hrá na počítači
alebo mobile. Bez účtov, bez ID hráča, bez cookies, bez lišty a len z produkčnej hry.

Dohodnuté 2026-12-19:
- **Súhlas:** štatistiky sú **zapnuté predvolene** a v Nastaveniach (na úvode aj v pauze) sa dajú vypnúť. Žiadna
  lišta ani otázka, aby nič nekazilo zážitok z hry. Používateľ vie, že podľa prísneho výkladu to nie je platný súhlas,
  a malé riziko vedome prijíma (ADR 0023, „Rozhodnutie používateľa o súhlase“).
- **Čo najčistejšie údaje:** žiadne ID hráča, žiadne údaje o hráčovi, o zariadení len `device` desktop | mobile.
  Žiadny OS, prehliadač, jazyk prehliadača, rozlíšenie, FPS, krajina z IP, nainštalovanie hry ani čítanie uloženého
  postupu kvôli štatistikám. Návratnosť hráčov sa nemeria. Len to, čo sa deje v hre.
- **Ďalšie odpovede (2026-12-19, otázky 1–8 v časti „Rozhodnuté otázky M17“):** PostHog Cloud EU; náhodné ID relácie
  len v pamäti áno; vo vývoji sa nič neposiela; smrť so stĺpcom aj riadkom (mapa smrtí); posielanie cez `/ingest` na
  Verceli; signál „nesledovať“ sa rešpektuje; v O hre len „autor hry“ s odkazom na Kontakt; len nutné udalosti
  a k nim nájdenie zlatej rybičky.

Návrh v skratke (zdôvodnenie v ADR 0023):
- **Služba:** PostHog Cloud EU (1 mil. udalostí mesačne zadarmo, vlastnosti sa neúčtujú zvlášť, lievik, SQL), bez
  ich knižnice, cez malý vlastný adaptér. Záloha: Umami Cloud.
- **Architektúra:** systém `Analytics` len počúva zbernicu (ako zvuk a efekty), čistá logika v `src/core/analytics.ts`
  (unit testy), adaptér `posthog` / `memory` (vývoj a testy) / `none`. Posiela sa len v produkcii s kľúčom a len keď
  hráč štatistiky nevypol.

### Katalóg udalostí

Priorita: **N** = nutné, merajú sa v M17. **D** = doplnkové, rozhodnutím z 2026-12-19 sa v M17 nemerajú (ostávajú
v tabuľke ako návrh na neskôr, pozri „Mimo rozsahu M17“). Nájdenie zlatej rybičky (`treasure`) používateľ pridal
k nutným.
Zdroj: existujúca udalosť zbernice, alebo **nová** udalosť zbernice (scéna ju len pošle, hrateľnosť sa nemení), alebo
udalosť stránky (DOM), ktorú počúva samotný `Analytics`.

Spoločné vlastnosti každého záznamu (pridá ich `core/analytics.ts`): `sid` (náhodné ID relácie, len v pamäti, pri
ďalšom načítaní stránky nové), `v` (verzia hry = `GAME_VERSION` z `src/config/changelog.ts`), `t` (ms od začiatku
relácie; čas z hodín hráča sa neposiela, čas záznamu dá server), `lang` (jazyk hry sk | en), `diff` (story | easy |
normal | hard; `story` = obťažnosť príbeh s nekonečnými životmi od 2026-12-23, prehľady „kde je hra ťažká“ ju
vynechávajú, `docs/vyvoj.md`), `device` (desktop | mobile: `matchMedia('(pointer: coarse)')`, tablet = mobile).

| Udalosť | Kedy | Vlastnosti navyše | Zdroj | Pr. |
|---|---|---|---|---|
| `game_start` | hra sa načítala (po Preload) a štatistiky nie sú vypnuté | `music`, `sfx` (kroky hlasitosti v hre) | **nová** `game:ready` (Preload) | N |
| `game_leave` | stránka sa skryla alebo zatvára (zatvorenie karty, prepnutie aplikácie, zamknutý telefón) | `playMs` (čas, keď bola hra viditeľná), `scene`, `level`, `section`, `reason` (hidden / pagehide). Môže prísť viackrát, platí posledný v relácii | DOM `visibilitychange`, `pagehide` | N |
| `level_start` | level naozaj začal (po scéne príbehu) | `level` (id), `n` (číslo), `entry` (new / next / replay / retry; replay aj po „Level odznova“ v pauze, pred ním `level_restart`), `lives`, `runPoints` | **nová** `level:start` (create v Game / River / Chase, po `state.enter`) | N |
| `level_complete` | cieľ levelu | `level`, `timeMs`, `deaths`, `feathers` / `feathersTotal`, `points`, `treasures` / `treasuresTotal` (v leveli), `lives`, `livesStart` | `level:complete` + `state` | N |
| `death` | mačka prišla o život | `level`, `section` (A, B, …), `col`, `row` (plošinové levely) alebo `z` (rieka, útek), `cause` (`DeathCause`), `lives` (zostali), `levelMs` | `player:die` + **nové polia** `section`, `col`, `row` | N |
| `game_over` | posledný život | `level`, `section`, `timeMs`, `deaths` | `game:over` | N |
| `game_over_choice` | voľba na obrazovke Koniec hry | `level`, `choice` (retry / title) | **nová** `gameover:choice` (GameOver) | N |
| `checkpoint` | mačka dosiahla kontrolný bod (bójka, kontrolný bod v úteku) | `level`, `section` (nový úsek), `levelMs`, `deaths` (doteraz) | `checkpoint:reach`, `buoy:pass`, `chase:checkpoint` | N |
| `level_quit` | „ukončiť“ v pauze (späť na úvod) | `level`, `section`, `levelMs`, `deaths` | **nová** `level:quit` (Pause) | N |
| `level_restart` | „Level odznova“ v pauze, potvrdené (2026-12-22: kde hráči uviaznu alebo to vzdajú) | `level`, `section`, `levelMs`, `deaths` | **nová** `level:restart` (Pause) | N |
| `ending` | mačka je doma (záverečná scéna) | `runTimeMs`, `runDiff` (najľahšia obťažnosť behu, `state.difficulty`; aj `story`), `runPoints`, `lives` | `home:door-shut` + `state` | N |
| `pause_open` | pauza otvorená | `level`, `section` | **nová** `pause:open` | D |
| `story_skip` | scéna príbehu preskočená (Esc / „Preskočiť“) | `story` (id), `line` / `lines` (pri ktorej vete) | **nová** `story:skip` (Story) | D |
| `cutscene_skip` | scénka v leveli preskočená | `id`, `level` | `cutscene:skip` | D |
| `setting_change` | zmena v Nastaveniach (úvod aj pauza) | `key` (music / sfx / touch / language / difficulty / clear / stats), `value`, `where` (title / pause) | **nová** `settings:change` (MenuScreens), `language:change` | D |
| `menu_screen` | otvorené Ovládanie / Nastavenia / O hre | `screen`, `where` | **nová** `menu:screen` (Title, Pause) | D |
| `about_page` / `about_link` | stránka O hre, ťuk na odkaz | `page` / `id` (facebook / instagram / github / repo) | **nové** `about:page`, `about:link` | D |
| `boss_reset` / `boss_defeat` | súboj so sovou: mačka zomrela v aréne / sova porazená | `hp` (koľko sove ostalo), `attempts`, `levelMs` | `boss:reset`, `boss:defeat` | D |
| `treasure` | zlatá rybička nájdená | `level`, `id` (`<map>:<n>`), `firstTime`, `levelMs` | `treasure:collect` | N |
| `secret` | tajná miestnosť objavená | `level`, `col` | `secret:reveal` | D |

Zámerne sa nemerajú: skoky, mňau, pazúr, pierka po jednom (príliš veľa udalostí, súčty sú v `level_complete`),
voľný text, nič o zariadení okrem desktop / mobile (OS, prehliadač, rozlíšenie, FPS, krajina, kartičky inštalácie
a či je hra nainštalovaná), uložený postup (odomknuté levely, či hráč hral už predtým). Vypnutie štatistík sa
neposiela, takže podiel hráčov, ktorí ich vypli, sa zmerať nedá.

### Architektúra

- **`src/core/analytics.ts` (čistá, bez Phasera):** `AnalyticsQueue` (pridaj záznam, dávka pri 20 záznamoch alebo po
  `ANALYTICS.FLUSH_MS` ~30 s, okamžite pri skrytí stránky, najviac `ANALYTICS.MAX_QUEUE` ~200 záznamov, najstaršie
  vypadnú), `toRecord(busEvent, payload, snapshot)` (mapovanie udalosti zbernice na záznam a vlastnosti podľa
  katalógu), spoločné vlastnosti, orezanie reťazcov, `sessionId()` (náhodné, `crypto.getRandomValues`), hodiny relácie
  (súčet viditeľného času). Konštanty v `ANALYTICS` v `constants.ts`. Unit testy: mapovanie každej udalosti, dávky,
  limit radu, opätovné pokusy, veľkosť dávky.
- **`src/systems/Analytics.ts`:** jedna inštancia na celú hru (vytvorí ju `main.ts`, nie scéna), počúva globálnu
  zbernicu `events` a DOM (`visibilitychange`, `pagehide`, `online`). Snímku stavu (`state.level`, úsek, životy…) číta
  pri udalosti. Ak hráč štatistiky vypne (`playerSettings.stats` = false), prestane počúvať a rad zahodí.
  Ak má prehliadač zapnutý signál „nesledovať“ (Global Privacy Control / Do Not Track), predvolená hodnota je
  vypnuté.
- **Adaptér** (`AnalyticsSink`: `send(batch, { beacon })`):
  - `posthog`: `POST /ingest/batch` (bez lomky na konci, krok 6) s `{ api_key, batch: [{ event, properties }] }` (bez `timestamp`, čas dá
    server), `distinct_id` = `sid`, `$process_person_profile: false`, `$geoip_disable: true`. Bežne `fetch`
    (`keepalive: true`), pri skrytí stránky `navigator.sendBeacon`. Presný formát a `sendBeacon` overiť v kroku 5.
  - `memory`: vo vývoji a testoch, záznamy idú do test API `window.__game.analytics` (`{ enabled, queue,
    sent: [{ event, props }] }`). E2e kontroluje poradie a vlastnosti udalostí.
  - `none`: produkcia bez kľúča alebo s vypnutými štatistikami.
- **Len produkcia:** `import.meta.env.PROD && VITE_ANALYTICS_KEY && playerSettings.stats`. Kľúč je verejný projektový kľúč PostHogu
  (smie byť v prehliadači), nastavený len v prostredí Production na Verceli. Lokálny `npm run build`, náhľady na
  Verceli aj `npm run test:prod` posielajú `none`. Prod test podstrčí kľúč a zachytí `/ingest` cez `page.route`.
- **Vlastná adresa:** `vercel.json` prepíše `/ingest/:path*` na `https://eu.i.posthog.com/:path*`. Ide to z tej istej
  domény (bez CORS a predbežných dotazov pri `sendBeacon`) a blokovače reklám to blokujú menej.
- **Bez siete:** neúspešná dávka sa vráti do radu (s limitom), ďalší pokus pri `online` alebo pri ďalšom odoslaní. Na
  disk sa nič neukladá: čo sa nestihne pred zatvorením, prepadne.
- **Veľkosť:** záznam ~250 B (krátke kľúče, len id a čísla), dávka 20 záznamov ~5 KB (limit `sendBeacon` 64 KB).
  Celé prejdenie hry ~100 záznamov ≈ 25 KB za hodinu hrania. Kód adaptéra a fronty niekoľko KB, bez závislosti.
- **Herný kód sa nemení:** nové udalosti zbernice (`game:ready`, `level:start`, `level:quit`, `gameover:choice`) len
  opisujú, čo sa stalo. `player:die` dostane polia `section`, `col`, `row` (každá scéna levelu má `sectionStarts`).

### Prehľady (čo budeš pozerať)

V PostHogu jeden prehľad (dashboard) „Zatúlaná mačka“ s uloženými grafmi:
1. **Kam sa hráči dostanú:** počet relácií s `level_start` a `level_complete` pre každý level (stĺpce L1 … L9) a lievik
   `game_start` → `level_complete` L1 → … → `ending` v rámci relácie. Bez ID sa hra rozdelená na viac dní ráta ako
   viac relácií, preto sú obidva pohľady: lievik relácie a celkové počty dokončení levelov.
2. **Kde odchádzajú:** posledný `game_leave` / `level_quit` relácie podľa levelu a úseku (SQL) a úspešnosť levelu
   (`level_complete` / `level_start` podľa `entry`).
3. **Smrti podľa úseku:** `death` podľa `level` × `section`, rozpad podľa `cause`. Game over podľa levelu a úseku.
4. **Čas a smrti na level:** medián a priemer `timeMs` a `deaths` z `level_complete` podľa levelu a obťažnosti.
5. **Obťažnosť:** rozdelenie `diff` v `game_start`, `level_complete` a `death`.
6. **Jazyk a zariadenie:** `lang` (jazyk hry) a `device` (desktop / mobile), napr. či sa na mobile umiera viac.
7. **Verzie:** všetko sa dá filtrovať podľa `v`, takže po úprave levelu je vidieť, či sa v ňom umiera menej.
8. **Zlaté rybičky:** ktoré rybičky sa nachádzajú a ktoré skoro nikto (`treasure` podľa `id`, `firstTime`).

**Mapa smrtí v `tools/level-maps.mjs`: áno.** Skript `tools/analytics-export.mjs` stiahne cez PostHog Query API
(osobný kľúč v `.env.local`, ktorý je v `.gitignore` pod `.env.*`) záznamy `death` jedného levelu od zvolenej verzie
do `tools/out/analytics/deaths-<id>.json`. `node tools/level-maps.mjs <id> --deaths <súbor>` potom kreslí do pásov
úsekov červené body (`col`, `row`) a pod pás tepelný prúžok podľa stĺpcov. Pri rieke a úteku (schéma zhora) sú to
značky podľa `z`. Pozície patria k verzii mapy, preto export filtruje `v` od poslednej zmeny levelu.

### Fáza A — udalosti bez odosielania

- [x] **1. Čistá logika štatistík** — `src/core/analytics.ts` (rad, dávky, mapovanie udalostí podľa katalógu,
  spoločné vlastnosti, ID relácie, viditeľný čas), `ANALYTICS` v `constants.ts`. Test: unit `analytics.test.ts`
  (každá udalosť katalógu → záznam s vlastnosťami, dávka pri 20 a po čase, limit radu, vrátenie neúspešnej dávky,
  dĺžka reťazcov, veľkosť dávky < 64 KB).
  Stav (2026-12-20): `src/core/analytics.ts` bez Phasera. `ANALYTICS_EVENTS` (11 záznamov katalógu),
  `ANALYTICS_BUS_EVENTS` (12 udalostí zbernice ako reťazce, lebo `events.ts` potrebuje Phaser; vzor `BADGE_EVENTS`),
  `recordFor(udalosť, payload, snímka)` → záznam s vlastnými vlastnosťami (smrť: na plošinovom leveli `col` / `row`
  z payloadu, na rieke a v úteku `z` = `y` payloadu; úsek z payloadu, inak zo snímky; neznáma voľba po game over =
  nič), `leaveRecord()` pre odchod zo stránky, `stamp()` pridá spoločné vlastnosti (`sid`, `v`, `lang`, `diff`,
  `device`) a `t`, zaokrúhli čísla, oreže reťazce na `MAX_STRING`, ne-čísla → null. `AnalyticsQueue` (`due`, `take`
  najviac `BATCH_SIZE` a `MAX_BATCH_BYTES`, `putBack` dopredu, najstaršie vypadnú nad `MAX_QUEUE`, `dropped`,
  `clear`), `batchBytes()`, `sessionId(random)` (16 hex číslic), `deviceKind()`, `PlayClock` (čas, keď bola stránka
  viditeľná). `ANALYTICS` v `constants.ts`: dávka 20, 30 s, rad 200, reťazec 40 znakov, dávka do 60 000 B. Unit test
  23/23, celá sada unit testov 525/525, typecheck bez chýb. Hra sa nezmenila (nič to ešte nevolá).
- [x] **2. Systém `Analytics` a nutné udalosti** — `src/systems/Analytics.ts` z `main.ts`, adaptér `memory` vo
  vývoji, test API `analytics`. Nové udalosti zbernice `game:ready`, `level:start`, `level:quit`, `gameover:choice`,
  polia `section` / `col` / `row` v `player:die` vo všetkých troch scénach levelov. Zatiaľ bez vypínača (vo vývoji
  zapnuté natvrdo). Test: e2e `analytics.spec.ts`: `?play` → `level_start` (entry new) → smrť v známom úseku
  (`landmarks`) → `death` so správnym `section` / `col` / `cause` → `checkpoint` → cieľ → `level_complete` (čas,
  smrti, pierka); game over → `game_over` + voľba; pauza → ukončiť → `level_quit`; rieka a útek → `death` so `z`;
  skrytie stránky (`visibilitychange` cez CDP / `document.dispatchEvent`) → `game_leave` s `playMs`. Ostatné testy
  ostávajú zelené (hrateľnosť sa nezmenila).
  **Stav (2026-12-20):** hotové, s dvoma odchýlkami od plánu. (1) `analytics.start(game)` volá `Preload.create` (po
  nastaveniach a odznakoch, ako `badges.start()`), nie `main.ts`: tam sa ešte nepozná `game` ani nastavenia; hneď nato
  Preload vyšle `game:ready`. (2) Scény levelov svoj `player:die` nemenia: úsek, `col` / `row` (dlaždice stredu
  hitboxu) alebo `z` dopočíta systém z polohy smrti a zo začiatkov úsekov, ktoré prišli s `level:start`
  `{ entry, kind, starts }` (koniec `create()` v Game / River / Chase; River si teraz pamätá `entry`). `level:quit` vyšle
  `Pause.quit()` ešte pred zastavením levelu, `gameover:choice` `{ choice }` GameOver (Enter / R aj Esc / ťuknutie).
  Úsek ostatných udalostí = podľa `state.checkpoint`. Odosielanie: `MemorySink` iba vo vývoji (rátá dávky, nič
  neopustí stránku); v produkcii systém zatiaľ vôbec neštartuje (krok 5). Stránka: skrytie → `game_leave` + odoslanie
  všetkého (beacon), `pagehide` → `game_leave` iba ak od posledného zobrazenia ešte žiaden nebol, `online` → odoslanie,
  kontrola radu každých `ANALYTICS.CHECK_MS` (5 s). Test API `analytics` { on, records, queued, batches, dropped }
  (`records` = všetko, čo vzniklo, ako by sa to poslalo; najviac `DEV_LOG_MAX`). E2e `analytics.spec.ts` 6 testov.
  Poznámky pre Clauda: `docs/reference/systems/analytics.md`.
- [x] **3. Zlaté rybičky a záver hry** — `treasure` (z `treasure:collect`) a `ending` (z `home:door-shut` + `state`).
  Test: e2e: rybička v leveli s pokladom (`landmarks`) → `treasure` s `id` a `firstTime` (druhýkrát `false`), záver
  hry → `ending` s `runTimeMs`.
  **Stav (2026-12-20):** hotové. Kód netreba meniť: obidve udalosti mapuje `recordFor` z kroku 1 a systém z kroku 2
  počúva všetky `ANALYTICS_BUS_EVENTS`. Pribudli dva e2e testy v `analytics.spec.ts` (spolu 8): rybička v tajnej
  miestnosti jaskyne → `treasure` { level `cave`, id `level2:0`, firstTime `true`, levelMs }, po novom načítaní
  stránky tá istá rybička → firstTime `false`; dvere chalúpky v poslednom leveli → `ending` { runTimeMs, runDiff,
  runPoints, lives }.

### Fáza B — vypínač a priehľadnosť

- [x] **4. Vypínač štatistík** — nastavenie `playerSettings.stats` (predvolene `true`, `false` pri signáli Global
  Privacy Control / Do Not Track; ukladá sa s nastaveniami, „vymazať postup“ ho nemení). Riadok `stats` v
  `SETTINGS_ROWS` aj `PAUSE_SETTINGS_ROWS`, zmena platí hneď (vypnutie zahodí rad). Odsek o štatistikách v O hre
  (stránka „ako hra vznikla“ alebo „kontakt“; ako prevádzkovateľ len „autor hry“ s odkazom na stránku Kontakt).
  Žiadna otázka ani lišta. Texty sk + en (návrhy nižšie). Test: unit `settings.test` / `menu.test` (nový riadok,
  poradie, predvolená hodnota, GPC), e2e (vypnutie na úvode aj v pauze → žiadne ďalšie záznamy; po načítaní ostane
  vypnuté), `language.spec` (riadok a odsek sa zmestia v sk / en, počítač aj telefón),
  `tap.spec` (riadok ťuknutím).
  **Stav (2026-12-20):** hotové.
  - Nastavenie `stats` v `Settings` (`SETTINGS.DEFAULTS.stats` = `true`). Preload zisťuje `trackingRefused()`
    (`navigator.globalPrivacyControl === true` alebo Do Not Track `'1'` / `'yes'`) a takému prehliadaču dá predvolene
    `false`. Uložená voľba vyhráva aj nad GPC (hráč si ich môže zapnúť), „vymazať postup“ ju nemení.
  - Riadok **štatistiky** `<  posielať / neposielať  >` (en `statistics` `send / don't send`) v Nastaveniach úvodu aj
    pauzy, medzi obťažnosťou a vymazaním postupu. Šípky aj Enter ho prepnú, ťuknutie na riadok alebo hodnotu
    (`settings-stats`, `stats-value`) tiež. Riadky Nastavení úvodu sa posunuli (začínajú na y 40, každý 20 px, otázka pod
    nimi o 10 px nižšie), v pauze pribudol riadok nad „späť“.
  - `toggleStats()` (MenuScreens) uloží nastavenie a zavolá `analytics.refresh()`: vypnutie hneď zahodí rad. Systém
    pri vypnutí nič nezaznamená (ani odchod zo stránky) a nič nepošle; začiatky úsekov levelu si pamätá ďalej, takže po
    zapnutí uprostred levelu sedí úsek smrti.
  - Odsek **O štatistikách** / **Statistics** na konci strany „ako hra vznikla“ v O hre (nadpis bez „Š“ na začiatku,
    pre háčik na veľkom písmene). Oproti návrhu je presnejšia veta o ID: hra má len náhodné číslo relácie v pamäti,
    preto „nemá tvoje ID a na štatistiky si do prehliadača nič neukladá: každé spustenie hry sa ráta zvlášť“.
  - Test API: `settings.stats`, `analytics.enabled`. Testy: unit `settings.test` (predvolená hodnota, uložená voľba,
    GPC / DNT) a `menu.test` (riadok v oboch zoznamoch, šípky a Enter), e2e `analytics.spec.ts` (+3: vypnutie na úvode
    → po načítaní nič, ani štart, smrť či odchod, zapnutie v pauze → znova `death`; vypnutie v pauze zahodí rad
    a odchod z levelu nič nezapíše; GPC → vypnuté, zapnutie sa uloží a vyhrá), `tap.spec` (ťuknutie), `language.spec`
    (riadok v oboch stavoch na úvode aj v pauze; odsek O hre kontroluje existujúci test strán). Testy, ktoré šípkami
    počítali riadky k „vymazať postup“, idú o jeden ďalej (`title.spec`, `badges.spec`).

### Fáza C — odosielanie

- [x] **5. Adaptér PostHog a vlastná adresa** — adaptér `posthog` (fetch + `sendBeacon` pri skrytí), výber adaptéra
  podľa `PROD` / kľúča / vypínača, `vercel.json` s prepisom `/ingest`, opätovné pokusy a `online`. Test: unit adaptéra
  (formát dávky, beacon vs fetch, chyba siete → späť do radu), `tests/prod/analytics.spec.ts` (build s podstrčeným
  kľúčom, `page.route('**/ingest/**')` zachytí a overí dávku, v nej len vlastnosti z katalógu; bez kľúča alebo
  s vypnutými štatistikami ani jedna požiadavka;
  offline → po `online` sa pošle), `build.spec` (veľkosť sťahovania pod limitom).
  **Stav (2026-12-20):** hotové.
  - `src/core/posthog.ts` (čisté, prehliadač sa podáva zvonka): `AnalyticsSink` { `send()` cez fetch, `beacon()` cez
    `sendBeacon` }, `PostHogSink`, `posthogBody()` = `{ api_key, batch: [{ event, properties }] }`. Každá udalosť má
    `distinct_id` = číslo relácie (PostHog ho vyžaduje) a `$process_person_profile: false`, takže PostHog z nej
    nerobí osobu. Čas neposiela, zapíše ho server.
  - Odpoveď 2xx = odoslané, 408 / 429 / 5xx / bez siete = dávka späť na začiatok radu (ďalší pokus pri ďalšej splatnej
    dávke, pri `online` alebo pri skrytí stránky), iné 4xx = zahodiť (server by ju odmietol znova). Offline sa nič
    neskúša, ani beacon, a dávka počká na `online`.
  - Systém: pri skrytí stránky všetko naraz cez beacon, inak jedna požiadavka fetch naraz.
  - Výber: vo vývoji `MemorySink`. V produkcii `PostHogSink` na `ANALYTICS.ENDPOINT` (`/ingest/batch`, bez lomky na konci), len keď build
    má `VITE_POSTHOG_KEY` (premenná na Verceli, krok 6); bez nej systém neštartuje. Vypínač platí ako v kroku 4.
    Záznamník pre test API len vo vývoji.
  - `vercel.json`: jedno pravidlo `/ingest/:path*` → `https://eu.i.posthog.com/:path*`. Postup je v
    `docs/nasadenie.md`.
  - Testy: unit `posthog.test.ts` (7: telo dávky, odpovede, fetch, chyba / 503 / 429 späť, 400 nie, offline, beacon
    s JSON, `vercel.json`); `tests/prod/analytics.spec.ts` (3). `playwright.prod.config.ts` stavia s vymysleným kľúčom
    `PROD_POSTHOG_KEY` a všetky požiadavky na `/ingest` zachytáva: skrytie stránky → jedna dávka na `/ingest/batch`
    s kľúčom, `game_start` + `game_leave` a len vlastnosťami z katalógu; vypnuté štatistiky → ani jedna požiadavka;
    offline → nič, po `online` dávka odíde. `build.spec` na `/ingest` odpovedá sám (tú adresu má len Vercel), limit
    veľkosti sťahovania platí ďalej. Prípad „bez kľúča“ by potreboval druhý build, preto ho pokrýva len kód
    `pickSink()` (bez kľúča `null`).
- [ ] **6. Nasadenie** — projekt PostHog v EU Cloud (zakladá ho používateľ), kľúč do premennej Production na
  Verceli, overenie v „Live events“ z počítača a z telefónu (aj z ikony na ploche), s blokovačom reklám aj bez neho.
  Postup do `docs/nasadenie.md`. Test: ručne, zápis výsledku sem.
  **Stav (2026-12-20):** rozpracované.
  - Používateľ založil účet a projekt v PostHog EU (zahadzovanie IP zapnuté, Session replay vypnuté). Na Verceli
    nastavil premennú `VITE_POSTHOG_KEY` (Production, typ „Config“: kľúč je verejný) a nasadil M17.
  - Prvá kontrola nasadenej hry (headless prehliadač): kľúč je v builde a skrytie stránky pošle dávku. Vercel však na
    `/ingest/batch/` vrátil **404**: pravidlo `/ingest/:path*` adresu s lomkou na konci neprepíše. `/ingest/batch` bez
    lomky prejde až do PostHogu (prázdna dávka dostane rovnakú odpoveď ako priamo na `eu.i.posthog.com`).
  - Oprava: `ANALYTICS.ENDPOINT` = `/ingest/batch` a unit test, ktorý lomku na konci nedovolí. `test:prod` 4/4.
  - Oprava nasadená (commit 7c7e083). Nová kontrola: skrytie stránky pošle dávku cez beacon na `/ingest/batch`, PostHog
    odpovie `200 {"status":"Ok"}`.
  - Používateľ udalosti vidí v PostHog Live events (2026-12-20).
  - Telefón: udalosti prišli s `device: mobile` (vidno v detaile udalosti; stĺpce PostHogu ako „Device type“ zostávajú
    prázdne, tie plní len ich knižnica).
  - Čaká (ručne, používateľ): hra spustená z ikony na ploche, s blokovačom reklám.

### Fáza D — prehľady a mapa smrtí

- [x] **7. Prehľad v PostHogu** — grafy 1–8 zo zoznamu vyššie, SQL dotazy (úsek odchodu, úspešnosť levelu) uložené
  v `docs/vyvoj.md` („Štatistiky“), aby sa dali znovu vytvoriť. Test: grafy ukazujú dáta z kroku 6.
  **Stav (2026-12-21):** hotové.
  - Všetkých 8 grafov je SQL (HogQL) v `docs/vyvoj.md`, sekcia „Štatistiky“: 1a / 1b (počty a najďalší level
    v relácii), 2a / 2b (posledný odchod relácie, úspešnosť levelu so štartmi podľa `entry`), 3 až 8. Každý má
    `{filters}`, takže na dashboarde platí obdobie a filter (napr. `v`).
  - Poradie v relácii sa berie podľa `t`, nie podľa času servera (dávka bez `timestamp` má jeden čas).
  - `level_complete` nemá `entry`, preto úspešnosť (2b) je dokončenia / štarty levelu a štarty sú rozpísané podľa
    `entry`. Nie je to úspešnosť zvlášť pre každý spôsob štartu.
  - Unit test (`posthog.test.ts`) stráži, že zoznam levelov v každom dotaze = `LEVEL_ORDER`.
  - Používateľ všetky vložil do PostHogu ako insighty na jeden dashboard „Zatúlaná mačka“, všetky prešli (2026-12-21).
    Pri zmene dotazu ho opraviť aj v dokumente.
- [ ] **8. Mapa smrtí** — **odložené do `docs/backlog.md` (2026-12-21, rozhodnutie používateľa: kým nebude dosť
  dát; smrti podľa úseku ukazuje graf 3).** `tools/analytics-export.mjs` + prepínač `--deaths` v `tools/level-maps.mjs` (body
  a tepelný prúžok, rieka a útek podľa `z`). Test: unit na prevod záznamov na stĺpce (čistá funkcia v `tools/`),
  vzorový súbor s vymyslenými smrťami → obrázok `tools/out/maps/L1-forest-deaths.png` skontrolovať okom.
- [x] **9. Dokumentácia** — `docs/reference/systems/analytics.md` (katalóg, test API, adaptéry), riadok v
  `CLAUDE.md`, ochrana súkromia v `docs/hra.md`, krátka zmienka v README (Privacy). Záznam do changelogu len na
  požiadanie. Test: celá sada `npm test` + `npm run test:prod`.
  **Stav (2026-12-21):** hotové.
  - `CLAUDE.md` (stav M1–18 a pravidlo „Statistics“), `docs/hra.md` (odsek „Štatistiky a súkromie“, riadok
    štatistiky v Nastaveniach), README (sekcia Privacy), referencia (nasadenie, dashboard, zoznamy levelov v SQL),
    ADR 0023 a backlog označené ako hotové. Changelog a verzia sa nemenili (len na požiadanie).
  - Testy: unit 535/535, typecheck, `test:prod` 4/4, e2e 598 prešlo a 1 zlyhal: `performance.spec.ts` „holds ~60 FPS
    during the owl boss fight“. Sova v meranom okne len krúžila a zlietala nízko (`swooping`), strmhlavý útok
    (`diving`), ktorý test čaká, neprišiel ani pri opakovaní. Súvisí so zmenou súboja so sovou (2026-12-20), nie
    so štatistikami. FPS sa pre to vôbec nekontrolovali.
    Oprava (2026-12-21): test prijme strmhlavý útok aj nízky zlet (`diving` alebo `swooping`). `performance.spec.ts`
    18/18, FPS pri súboji nad 55.

### Návrhy textov (sk / en)

- Riadok v Nastaveniach (malými písmenami): „štatistiky: posielať | neposielať“ / „statistics: send | don't send“.
- Odsek v O hre: „## Štatistiky — Aby som vedel, kde je hra priťažká, posiela anonymné štatistiky o hraní: levely,
  smrti, čas v hre, jazyk hry a či hráš na počítači alebo mobile. Idú do služby PostHog v EÚ. Hra neposiela nič
  o tebe ani o tvojom zariadení, nemá žiadne ID a neukladá cookies. Ak nechceš, vypni si ich v Nastaveniach. Otázky
  pošli autorovi hry (stránka Kontakt).“ / „## Statistics — To see where the game is too hard, it sends anonymous
  play statistics: levels, deaths, time in the game, the game's language and whether you play on a computer or a
  phone. They go to PostHog in the EU. The game sends nothing about you or your device, has no ID and stores no
  cookies. If you'd rather not, turn them off in Settings. Questions go to the game's author (the Contact page).“

### Rozhodnuté otázky M17 (2026-12-19)

1. **Služba:** PostHog Cloud EU bez ich knižnice.
2. **ID relácie:** áno, náhodné ID len v pamäti, nové pri každom načítaní stránky, nikde neuložené (lievik v rámci
   jedného hrania, kde relácia skončila).
3. **Meranie vo vývoji:** nie. Vo vývoji len adaptér `memory` a test API.
4. **Presnosť smrtí:** stĺpec aj riadok (mapa smrtí).
5. **Vlastná adresa `/ingest` na Verceli:** áno.
6. **Signál „nesledovať“ (Global Privacy Control / Do Not Track):** rešpektuje sa, takým hráčom sú štatistiky
   predvolene vypnuté.
7. **Prevádzkovateľ v texte O hre:** len „autor hry“ s odkazom na stránku Kontakt, bez mena.
8. **Udalosti:** len nutné (N v katalógu) a k nim nájdenie zlatej rybičky (`treasure`). Doplnkové (D) sa nemerajú.

Skôr v ten istý deň: súhlas = zapnuté predvolene + vypínač, bez otázky a lišty; vracajúci sa hráči sa nemerajú
(žiadne ID hráča ani čítanie postupu); krajina z IP vypnutá; o zariadení len desktop / mobile.

### Mimo rozsahu M17

Doplnkové udalosti z katalógu (pauza, preskočené scény a scénky, zmeny nastavení, otvorenie menu a O hre, odkazy,
súboj so sovou, tajné miestnosti), ID hráča a návratnosť, údaje o zariadení okrem desktop / mobile, lišta alebo otázka
so súhlasom, meranie vo vývoji, nahrávanie relácií, hlásenie chýb.

## Súboj so sovou — prestavba (L9 „Svitanie“)

> Stav: **SCHVÁLENÉ** (2026-12-20), kroky 1–10 hotové (2026-12-20); šiška vybraná (B), ostáva playtest (pocit, zvuky). Bez ADR: mení sa len súboj z M7 (ADR 0013), rozsah hry nie.

Súboj so sovou pred chalúpkou je teraz jednotvárny: sova krúži, nad mačkou zamieri, strmhlav udrie do zeme, zasekne sa
a jeden zásah pazúrikom jej zoberie život. Používateľ chce bohatší súboj s viacerými útokmi, so zostavou útokov podľa
toho, koľko životov sove ostáva, a na konci s pomocou modrého vtáčika.

Zadanie od používateľa (2026-12-20):
- Útok, keď sova preletí zhora ponad mačku: mačka sa mu má len vyhnúť.
- Útok, keď sova silno udrie do zeme: len vtedy sa na ňu dá zaútočiť.
- Na jeden život sovy treba 3 zásahy pazúrikom, nie jeden.
- 1. život: dva prelety, tretí raz útok do zeme.
- 2. život: zložitejšia zostava, sova môže zhora hádzať niečo, čomu sa treba vyhnúť.
- 3. život: kombinácia oboch.
- Keď sova príde o všetky životy, príde na pomoc modrý vtáčik a ďobne ju do hlavy.
- Rozhovor na začiatku aj na konci (navrhnúť, krátko).

Pravidlo pre všetky útoky: každý sa dá prečítať vopred (zvuk, póza alebo tieň), nikdy neudrie bez varovania.
Časy sú zatiaľ odhady, doladia sa pri playteste; všetky budú v `OWL_BOSS` v `src/config/constants.ts`.

### Aréna

Jedna obrazovka (stĺpce 286–315 na mape z 2026-12-20; v kóde a testoch sa čítajú z mapy, `landmarks`), zem v riadku 15.
Pôvodne v nej boli rímsy 289–292 a 309–312 (riadok 12) a vyššia 298–303 (riadok 9) a pod nízkymi sa dalo schovať pred
šiškami. **Zmena 2026-12-20 (používateľ):** rímsy aj pierko odstránené, aréna je voľná; šiškám sa uhýba odskokom podľa
tieňa. Sova čaká na konári starého stromu pri pravej stene.

### Katalóg útokov

| Útok | Ohlásenie (čo vidíš a počuješ) | Priebeh | Ako sa vyhnúť | Zraniteľná? |
|---|---|---|---|---|
| **Prelet** | Sova odletí hore za okraj obrazovky; na okraji, odkiaľ priletí, sa ukáže šípka s očami sovy (ako na kopci) + húkanie. Potom sa šípka rozbliká, na zemi pulzuje znak a ozve sa šum krídel. | Oblúk zhora z jednej strany cez miesto mačky (tam je najnižšie) a von na druhú stranu (matematika `swoopAt()` z kopca). | Ujsť zo znaku aspoň ~3 dlaždice, alebo ho v pravej chvíli preskočiť. | Nie. Pazúrik ani mňau na ňu neplatí. |
| **Úder do zeme** | Sova vyletí nad mačku a chvíľu ju sleduje (pomalšie, než mačka beží); potom vyvalí oči (póza `spot`), zahúka, na zemi pulzuje oranžový znak. | Strmhlav dolu do znaku, tvrdý dopad: otras kamery, prach, dunenie. | Ujsť zo znaku. | **Áno**: po dopade je omráčená (hviezdičky nad hlavou) ~2,5 s. Treba ju 3× trafiť pazúrikom. |
| **Hádzanie šišiek** | Sova letí vysoko so šiškou v pazúroch (póza `carry`, šiška je vidieť), krátke zaškriekanie. Pod padajúcou šiškou rastie na zemi tieň: čím bližšie k zemi, tým väčší a tmavší. | Sova sleduje mačku vo výške (pomalšie, než mačka beží) a nad ňou pustí šišku; dávka náhodne 5–8 šišiek (na ľahkej najviac 6), jedna za ~0,4 s (do 2026-12-20: 3 / 3 / 4 podľa života, jedna za ~0,7 s). Šiška padá ~0,8 s a rozbije sa na zemi. | Hýbať sa a nestáť v tieni (do 2026-12-20 aj úkryt pod nízkou rímsou). | Nie. |

Spoločné:
- Sova je nebezpečná dotykom len počas útoku (prelet, strmhlav, padajúca šiška). Krúženie medzi útokmi je bezpečné
  (dnes zabíja aj krúžiaca sova; po novom nie, aby bola aréna na pohyb voľná).
- **Zásah pazúrikom** (len keď je omráčená): biely záblesk, sova cukne o pár px od mačky, odletí perie, zvuk „au“,
  jeden bodík v HUD zhasne. Po treťom zásahu: zaškriekanie, sova blikne a vyletí hore, ikona života zhasne a začne
  zostava ďalšieho života.
- **Nevyužitý úder do zeme** (mačka nestihne 3 zásahy): nič sa netrestá. Zásahy, ktoré už dala, ostávajú, sova vyletí a
  zostava jej života ide znova od začiatku.
- **Smrť mačky počas súboja:** sova si nechá stratené životy, zásahy rozbitého života sa vrátia na 0, aréna sa otvorí,
  mačka sa zjaví na kontrolnom bode 283 a súboj pokračuje, keď vojde späť. (Dnes sa súboj začína odznova s plnými
  životmi.)

### Zostavy podľa života

Zostava sa po poslednom útoku opakuje od začiatku, kým sova nepríde o život. Medzi útokmi sova krúži (pauza).

| Život sovy | Zostava | Pauza medzi útokmi |
|---|---|---|
| 1. (3 ikony) | prelet · prelet · úder do zeme | ~1,4 s |
| 2. (2 ikony) | šišky (3) · prelet · šišky (3) · úder do zeme | ~1,1 s |
| 3. (1 ikona) | prelet · šišky (4) · prelet hneď z druhej strany · úder do zeme | ~0,8 s |

Na 3. živote prelet mieri trochu pred mačku (kam dobehne, ako na kopci, `aimPoint()`), na 1. a 2. tam, kde stojí:
beh rovno ďalej ju už nezachráni, treba zastaviť alebo zmeniť smer. Zostavy sú dáta (`OWL_BOSS.PATTERNS`), dajú sa
meniť bez kódu.

### Obťažnosť (z Nastavení, číta sa na začiatku súboja)

| | ľahká | normálna | ťažká |
|---|---|---|---|
| Pauzy medzi útokmi | × 1,4 | × 1 | × 0,75 |
| Ohlásenie (sledovanie, znak, šípka) | × 1,25 | × 1 | × 0,85 |
| Omráčenie po údere do zeme | 3,0 s | 2,5 s | 2,0 s |
| Šišiek v dávke | o 1 menej | podľa zostavy | podľa zostavy |

Zásahov na život je vždy 3 a životov sovy 3; obťažnosť už mení počet životov mačky (5 / 3 / 1).

### Rozhovor

Hovorí sa v dialógovom okne ako v ostatných scénkach (Esc preskočí, Enter popoženie). Mačka hovorí v ženskom rode ako
inde, vtáčik len čvirliká (ako `birdChip`).

**Na začiatku** — scénka `owl-arena`, keď mačka vojde do arény (len prvýkrát za hranie levelu, po smrti už nie):
kamera sa posunie na arénu a zamkne, sova sediaca na svojom mieste sa otočí k mačke (`turn`), zahúka a povie:

- sova (prefíkaná): „Húú! V lese si mi ušla, na kopci tiež. Ale tu ťa už mám!“ /
  “Hoo! You got away in the woods and on the hill. Not this time!”
- mačka: „Nechaj ma! Chcem ísť domov!“ / “Leave me alone! I want to go home!”

Nadväzuje na `owlPrey` (L1: „…vidím ľahkú korisť…“) a `owlAgain` (L7: „…Teraz mi už neujdeš!“).

**Na konci** — scénka `owl-defeat` po treťom zásahu posledného života (sova ostane omráčená v zemi):

1. Spoza okraja obrazovky priletí modrý vtáčik, sadne sove na hlavu a trikrát ju ďobne (ťuk ťuk ťuk); sova sa krčí.
2. sova: „Au, au! Dobre, dobre… Už vám dám pokoj!“ / “Ow, ow! All right, all right… I'll leave you alone!”
3. Sova odletí hore a preč (dnešné `fleeing`), aréna sa otvorí, vráti sa hudba levelu.
4. Vtáčik priletí k mačke. mačka (šťastná): „Ďakujem, vtáčik! Bez teba by som to nezvládla.“ /
   “Thank you, little bird! I couldn't have done it without you.”
5. vtáčik: „Čip čip čip!“ (`birdChip`) a odletí smerom k chalúpke (v epilógu potom sedí na parapete, ako dnes).

Preskočenie (Esc) kedykoľvek v scénke: sova je preč, aréna otvorená, vtáčik odletel, mačka môže ísť domov.

### Bonus: vtáčik

Modrý vtáčik (`bird`, `BirdFlight`, hárok `assets/own/bird.png`) dostane let na miesto, ktoré sa zistí až v hre (hlava
sovy, kde práve uviazla), a dve nové pózy na ďobanie (`peck`: hlava dole, `peckUp`) + animáciu `BIRD_PECK`.

### Grafika a zvuk

Grafika (text v `tools/*.mjs`, ako doteraz):
- Sova (`tools/dawn.mjs` `sideOwl()`, hárok `dawn/owl.png`): nové snímky `carry` (letí so šiškou v pazúroch), `slam`
  (dopad: krídla roztiahnuté dolu), `dazed` (omráčená v zemi, oči kolieska), `duck` (krčí sa pod ďobaním).
- Hviezdičky nad hlavou omráčenej sovy: `dawn/dazed.png`, 3–4 snímky dokola.
- Šiška: `dawn/cone.png`, ~8×10, 2 snímky (otáča sa pri páde); úlomky pri rozbití ako častice vo farbách šišky.
- Tieň pod šiškou: elipsa kreslená v kóde (bez obrázka).
- Vtáčik (`tools/sprites.mjs`, hárok `bird.png`): pózy `peck`, `peckUp`.
- HUD: pod ikonou práve bojujúceho života 3 malé bodíky (stopy pazúrikov), kreslené v kóde alebo z `tools/`.

Zvuky (`tools/sfx.mjs`, OGG + MP3):
- `slam` — hlboký úder do zeme (silnejší než dnešné `RUMBLE`).
- `cone-fall` — krátke klesajúce hvízdanie padajúcej šišky; `cone-crack` — drevené prasknutie pri dopade.
- `owl-ouch` — krátke „hú!“ pri zásahu pazúrikom (dnes sa hrá `SCARE`).
- `peck` — tri rýchle drevené ťuknutia.
- Znova použité: húkanie (`HOOT`) pri ohlásení, šum krídel (`WHOOSH`) pri prelete, zaškriekanie (`SCREECH`) pri strate
  života a pred dávkou šišiek, hudba súboja (`BOSS_MUSIC`) bez zmeny.

### Postup (greybox najprv)

- [x] **1. Zostavy a 3 zásahy na život (čistá logika)** — `src/core/owlBoss.ts` prestavaný na útoky (`attack`: swoop |
  throw | slam) a sekvencer zostáv podľa života (`OWL_BOSS.PATTERNS`), `hits` v rámci života, omráčenie `STUCK_MS`
  ~2,5 s, nevyužitý úder bez trestu; krúžiaca sova neškodí. V hre zatiaľ len údery do zeme (zostavy z jedného útoku),
  existujúca grafika. Test: unit (`owlBoss.test.ts`: poradie útokov podľa života a opakovanie, 3 zásahy = život,
  zásah mimo omráčenia nič, zásahy ostanú po nevyužitom údere), `boss.spec` (3 zásahy zoberú život, `boss.hits`),
  `route.spec` L9 posledný úsek (`fightOwl()` udiera 3×).
- [x] **2. Prelet (greybox)** — fázy preletu v logike (odlet za okraj → ohlásenie → zamknutie → prelet → späť),
  `swoopAt()` / `aimPoint()` z `owlStrike.ts`, šípka na okraji (`edgeArrow()` a oči sovy z kopca), znak na zemi;
  zostava 1. života celá. Test: unit (dráha preletu, cieľ s predstihom len na 3. živote), `boss.spec` (mačka ujde zo
  znaku → bez smrti; ostane stáť → smrť), `fightOwl()` uhýba preletom.
  **Zmena 2026-12-22 (používateľ: na mobile sa nedá zareagovať):** prelet pomalší — zamknutý znak drží dlhšie
  (`SWOOP.LOCK_MS` 400 → 650 ms, × `WARN` obťažnosti) a ten istý oblúk letí pomalšie (`SWOOP_MS` 700 → 1100 ms): od
  zamknutia po sovu nad znakom 1,2 s (predtým 0,75 s).
- [x] **3. Hádzanie šišiek (greybox)** — `src/core/owlBoss.ts` dávka (sledovanie vo výške, pustenie nad mačkou), čistá
  `cone.ts` (pád, rast tieňa, dopad na prvú zem alebo rímsu), entita šišky (obdĺžnik + elipsa tieňa); zostavy 2. a 3.
  života. Test: unit (pád a tieň v čase, dopad na rímsu), `boss.spec` (šiška trafí stojacu mačku, pod rímsou nie;
  `boss.cones[]` s polohou a tieňom), `fightOwl()` uhýba šiškám.
- [x] **4. Obťažnosť a smrť počas súboja** — násobky z tabuľky vyššie (čistá funkcia `bossTiming(difficulty)`), po smrti
  sova drží stratené životy. Test: unit (časy pre ľahkú / normálnu / ťažkú, `reset()` po smrti),
  `boss.spec` (smrť uprostred 2. života → po návrate 2 ikony, zásahy 0).
- [x] **5. HUD a odozva zásahu** — bodíky zásahov pod ikonou (`hud.bossHits`), záblesk, cuknutie, perie, hviezdičky
  (greybox) nad omráčenou sovou. Test: `boss.spec` (bodíky ubúdajú a po strate života sa doplnia), screenshot.
- [x] **6. Úvodná scénka `owl-arena`** — scénka v `CUTSCENES` spustená zo `Game.updateBoss()` pri vstupe (nie Tiled
  `scene`, aby sedela s uzavretím arény), riadky do `texts.ts` (sk + en), len prvýkrát. Test: `boss.spec` (scénka
  sa hrá, Esc preskočí, po smrti sa nehrá), `language.spec` (riadky sa zmestia), `cutscene.test`.
- [x] **7. Záverečná scénka `owl-defeat` s vtáčikom** — `BirdFlight` k hlave sovy (bod zistený v hre), ďobanie (zatiaľ
  greybox pózy), riadky, odlet sovy, rozhovor, vtáčik k chalúpke; preskočenie. Test: `boss.spec` (po poslednom zásahu
  scénka → `birds` ďobe → sova `defeated`, aréna otvorená; Esc uprostred skončí rovnako), `home.spec`,
  `levelscenes.spec`, `language.spec`.
- [x] **8. Grafika** — snímky sovy, hviezdičky, šiška, pózy vtáčika, bodíky HUD (`tools/dawn.mjs`,
  `tools/sprites.mjs`). Test: screenshoty každého útoku a scénky, `boss.spec`. Hotové: sova nesie šišku (2 snímky),
  strmhlavý let s pazúrmi dolu, prikrčená pod ďobaním; hviezdičky dookola nad omráčenou sovou (4 snímky); ďobnutie
  vtáčika; **tri návrhy šišky** (`dawn/cone-a|b|c.png`: A smreková, B borovicová, C s ihličím), používateľ vybral B
  (`dawn/cone.png`, ostatné dva zmazané). Bodíky HUD ostali kreslené (svetlé štvorčeky).
- [x] **9. Zvuk** — nové zvuky v `tools/sfx.mjs`, napojenie cez udalosti (`boss:swoop-warn`, `boss:throw`,
  `boss:cone-land`, `boss:hit`, `bird:peck` …) v `Audio`. Test: `audio.spec` / `boss.spec` (zvuky sa hrajú na udalosti),
  vypočuť (playtest). Hotové: `slam`, `cone-fall`, `cone-crack`, `owl-ouch`, `peck` (OGG + MP3).
- [x] **10. Trasa a dokumentácia** — `fightOwl()` v `route.spec` vyhrá celý súboj bez smrti (pozná všetky tri útoky),
  `docs/reference/levels/dawn.md`, `docs/reference/systems/story.md`, `docs/backlog.md`. Changelog a verzia len na
  požiadanie. Test: `boss`, `home`, `levelscenes`, `language`, `route.spec` L9 posledný úsek, unit; celá sada na konci.

- [x] **Úprava po kroku 10 (2026-12-20, používateľ):** z arény odstránené všetky tri rímsy aj pierko (zaberali miesto
  a šiškám sa dalo pod rímsou ľahko schovať, mechanika potom nemala zmysel); šiškám sa teraz uhýba odskokom podľa
  tieňa. Sova čaká na konári starého stromu z levelu 1 (`owl-tree`, zrkadlovo, pri pravej stene arény), bod `owlBoss` je
  jej miesto na konári, výška krúženia je `CRUISE_PX`. Level má 125 bodov za pierka.
- [x] **Klbko pred súbojom podľa obťažnosti (2026-12-20, používateľ):** na ľahkej obťažnosti leží pred arénou (st. 284,5)
  klbko vlny; prelet alebo šiška potom mačku len zmenší. Po smrti sa vráti, aby každý pokus mohol začať s ním; na
  normálnej a ťažkej nie je (najprv bolo aj na normálnej, používateľ ho tam po vyskúšaní nechcel). Nová vlastnosť objektov v Tiled `difficulty` (napr. `easy,normal`) funguje pre ľubovoľný objekt.
- [x] **Viac šišiek (2026-12-20, používateľ):** v každej dávke náhodne 5–8 šišiek (na ľahkej najviac 6), hádže rýchlejšie
  (jedna každých 0,4 s × tempo obťažnosti namiesto 0,65 s, sova za mačkou 110 px/s namiesto 90, najneskôr po 0,9 s
  namiesto 1,5 s). Predtým 3 / 3 / 4 podľa života, na ľahkej o jednu menej.

Po každom kroku: dotknuté špecifikácie (stlmené), screenshot a odkaz `http://localhost:8080/?play=dawn&at=E`
(úsek E = od kontrolného bodu 283, hneď pred arénou).

### Testovací plán (súhrn)

- **Unit** (bez Phasera): sekvencer zostáv (poradie a opakovanie pre každý život), 3 zásahy na život, zraniteľnosť len
  počas omráčenia, nevyužitý úder, dráha preletu a predstih, pád šišky a tieň, dopad na rímsu, časy podľa obťažnosti,
  `reset()` po smrti, scénky (`cutscene.test`).
- **E2E** cez `window.__game.getState().boss`: doplnené polia `attack`, `hits`, `hitsPerLife`, `cones[]` (x, y,
  `shadow`), `arrow` (strana šípky pri prelete); `hud.bossHits`; `birds` (ďobanie). `boss.spec`: každý útok sa dá
  prežiť uhnutím a zabije stojacu mačku, 3 zásahy = život, HUD, smrť uprostred, obe scénky a ich preskočenie.
- **Trasa**: `fightOwl()` v `route.spec` vyhrá súboj (uhýba preletom a šiškám, pri údere do zeme 3× pazúrik) a mačka
  dôjde domov bez smrti.

### Rozhodnuté otázky (2026-12-20)

1. **Smrť počas súboja:** sova si nechá stratené životy, zásahy rozbitého života sa vrátia na 0.
2. **Nevyužitý úder do zeme:** zásahy ostanú, zostava ide od začiatku.
3. **Čo sova hádže:** šišky. V kroku 8 navrhnem 3 rôzne sprity šišky, používateľ vyberie jeden.
4. **Predstih preletu na 3. živote:** áno.
5. **Úvodný rozhovor:** sova aj mačkina odpoveď „Nechaj ma! Chcem ísť domov!“.
6. **Obťažnosť:** podľa tabuľky, zásahov na život je vždy 3.
7. **Riadky** sk / en: schválené, ako sú v časti Rozhovor.

### Mimo rozsahu

Rázová vlna po údere do zeme (mačka by musela byť vo vzduchu), sova chytajúca mačku do pazúrov, druhá fáza súboja
inde ako v aréne, zmena mapy mimo arény, nová hudba súboja.

## Pomôcky na ľahkej obťažnosti (2026-12-20) — HOTOVÉ

Používateľ prechádza levely jeden po druhom a určuje miesta (level, úsek, stĺpec z mriežky G), kde na ľahkej obťažnosti
pribudne power-up. Predvolene klbko vlny s vlastnosťami Tiled `difficulty` = `easy` a `respawn` (po smrti sa vráti), ako
klbko pred sovou v L9. Podľa pokynov používateľa pribúdajú aj klbká pre všetky obťažnosti a existujúce sa obmedzujú na
ľahkú. Špecifikácie hrajú na normálnej (`yarn.spec` počíta len klbká, ktoré sú na normálnej).

- [x] **L1 les** — klbko pri päte druhej liany v úseku F (st. 290,5, na zemi pred ježkom 293–297).
- [x] **L2 jaskyňa** — nové klbko pre všetky obťažnosti v úseku C (st. 112,5, riadok 12, medzi netopiermi); klbko
  v úseku F (st. 233,5, za hadom) je odteraz len na ľahkej (s `respawn`). Do tajnej miestnosti so zlatou rybkou sa
  dostane aj veľká mačka s klbkom (vlastnosť `tight` zrušená).
- [x] **L4 súmrak** — klbko v úseku C (st. 224,5, za netopierím hájom) je odteraz len na ľahkej (s `respawn`); klbko na
  rímse v úseku A (st. 74,5) ostáva pre všetky obťažnosti.
- [x] **L3 medveď · L5 noc · L6 rieka · L7 kopec · L8 sánky** — bez zmeny. **L9 úsvit** — klbko pred sovou už bolo.
- [x] **Hotové (2026-12-20, používateľ):** po rýchlom playteste používateľ úpravy schválil („takto je to lepšie“).
  Overené dotknutými špecifikáciami (stlmené): `route.spec` L1, L2, L4, `levels.spec`, `yarn.spec`, `secret.spec`.

## Milestone 18 — „Odznaky“

> Stav: **HOTOVÝ** (2026-12-20, verzia 2.0.0), odpovede na otázky nižšie („Rozhodnuté otázky M18“). Rozsah
> a zvážené možnosti: [ADR 0024](decisions/0024-rozsah-m18-odznaky.md).

Zadanie od používateľa (2026-12-20):
1. Odznaky (pôvodne „úspechy“): míľniky, ktoré spolu vymyslíme. Keď hráč nejaký získa, ukáže sa malé okienko (vľavo
   hore) s obrázkom odznaku a zaznie krátky jednoduchý trilok (pár tónov), aby to hráč aj počul.
2. Zoznam odznakov v menu.
3. Niektoré odznaky odomknú inú mačku (skin). Používateľ sa bál, že sa mačka inej farby na niektorom pozadí stratí;
   preto makety a meranie kontrastu (nižšie).

Pomenovanie (2026-12-20): **Odznaky / Badges**. Skin viazaný na odznak je jeho **Odmena / Reward**; obrazovka so skinmi
je podsekcia odznakov **Odmeny / Rewards**. Odznaky sa len pozerajú na hru: hrateľnosť sa nemení.

### Odznaky (11)

Každý odznak má **krátky nadpis**, **popisok** (ukáže sa v sekcii Odznaky) a **obrázok** 20×20. Nadpisy a vtipné
popisky dodá používateľ, keď budú odznaky v hre; dovtedy sú v `texts.ts` pracovné texty (označené).

| | id | Pracovný nadpis sk / en | Podmienka | Odmena | Zdroj |
|---|---|---|---|---|---|
| K | `sled-clean` | Bláznivá jazda / Wild ride | dokonči 8. level (zjazd na saniach) bez straty života (pridaný 2026-12-20; v zozname hneď za A) | | `level:complete` (`deaths` = 0) + `state.level` |
| A | `bear-clean` | Medveďku, daj labku / Paw, bear! | dokonči 3. level (útek pred medveďom) bez straty života (do 2026-12-20 omylom jaskyňa) | ryšavá mačka | `level:complete` (`deaths` = 0) + `state.level` |
| B | `home-easy` | Domov, sladký domov / Home, sweet home | dokonči hru na ľahkej (alebo ťažšej) obťažnosti | hnedá mačka | `home:door-shut` + `state.difficulty` |
| C | `home-normal` | Taká normálna chalúpka / A perfectly normal cottage | dokonči hru na normálnej (alebo ťažkej) | siamská mačka | `home:door-shut` + `state.difficulty` |
| D | `home-hard` | Neohrozená / Fearless | dokonči hru na ťažkej | mačka vo fraku (do 2026-12-20 biela) | `home:door-shut` + `state.difficulty` |
| E | `first-fish` | Prvý úlovok / First catch | nájdi prvú zlatú rybičku | | `treasure:collect` |
| F | `all-fish` | Hotový poklad / A real treasure | nájdi všetkých 8 zlatých rybičiek (hocikedy) | | `treasure:collect` + uložené rybičky |
| G | `nine-lives` | Mačky majú 9 životov / Cats have 9 lives | maj naraz 9 životov | | `lives:change` |
| H | `river-splash` | Žbluňk / Splash | prvá smrť na rieke | | `player:die` v leveli rieka |
| I | `feathers-100` | Pierok nie je nikdy dosť / Never enough feathers | v jednej hre pierka za 100 bodov (pridaný 2026-12-20) | | `coin:collect` + `state.totalPoints` |
| J | `feathers-1001` | Tisíc a jedno pierko / A thousand and one feathers | v jednej hre pierka za 1001 a viac bodov; celá hra má 1111 na každej obťažnosti (les 136, jaskyňa 110, medveď 88, súmrak 129, noc 99, rieka 97, kopec 112, sane 195, úsvit 145), smie sa vynechať najviac 110 (pridaný 2026-12-20; 1037 do 2026-12-24, keď pribúdajú pierka) | | `coin:collect` + `state.totalPoints` |

Pravidlá:
- **Obťažnosť** (❓ 7 = áno): ráta sa celý beh (`state.difficulty` = najľahšia obťažnosť behu; nový pokus po konci hry
  na ľahšej ju zníži) a vyššia dá aj nižšie: koniec hry na ťažkej dá B, C aj D naraz.
- **A** ráta level od začiatku po cieľ; opakovanie levelu (R na výsledkoch, nový pokus po konci hry) je nový začiatok.
- **Spätne:** keď ešte nie sú uložené žiadne odznaky, E a F sa potichu (bez upozornenia) priznajú z už nájdených
  rybičiek.

### Upozornenie (popup)

Rozloženie HUD (480×270): vľavo hore pierka a body (y 8–24), „mňau“ a lišta (do y ~48); vpravo hore životy; v strede
hore životy sovy počas súboja; na telefóne pauza (462, 44), krížik vľavo dole, tlačidlá vpravo dole.

- **Miesto (❓ 2 = ok): vľavo hore pod lištou mňau** (x 6, y 60: na výsledkoch levelu pod nadpisom), vyjde zľava. V plošinovke kamera vedie doprava, takže
  vľavo je to, čo už je za mačkou. Nezakryje HUD, sovu, pauzu ani dotykové tlačidlá.
- **Vzhľad:** tmavý panel s 1 px zlatým rámikom (`#ffe27a`), vľavo kruh s obrázkom odznaku, vpravo dva riadky 16 px:
  „Odznak“ (en „Badge“) zlatou a nadpis bielou. Šírka podľa textu, **najviac 156 px**: na výsledkoch levelu sa tak zmestí do
  voľného ľavého stĺpca (maketa so 172 px zasahovala do riadku „Pierka“). Dlhší nadpis sa zalomí na dva riadky (panel
  je vyšší).
- **Čas:** vyjde za 250 ms, drží 2 600 ms, zájde za 250 ms; viac naraz ide do radu. Ťuk / klik naň ho zavrie.
- **Kde:** v leveli (všetky tri druhy), na výsledkoch, pri konci hry, v príbehu. **Počká**, kým je na obrazovke rámik
  rozhovoru (scénka) alebo pauza; na úvode a v závere (logo) počká na ďalšiu obrazovku.
- Technicky: scéna `Toast`, spustená z Preload a stále bežiaca nad ostatnými (ako `Touch`), počúva `badge:unlock`.

### Zvuk (trilok)

Zvuk `badge` v `tools/sfx.mjs` (OGG + MP3): rýchly trilok dvoch susedných tónov (E6 ↔ F♯6, 6× po 45 ms, jemný štvorec),
potom zvonček H5 → E6 na trojuholníku s malým vibrátom, spolu ~0,7 s. Hrá, keď upozornenie vyjde, cez hlasitosť zvukov.

### Menu: Odznaky a Odmeny

- **Úvodné menu:** položka **„odznaky“** medzi Nastaveniami a O hre (hrať · ovládanie · nastavenia · odznaky · o hre),
  položky sa zhustia. Na dotyk tlačidlo navyše.
- **Obrazovka** (panel ako O hre): nadpis „odznaky 3 / 11“, pod ním stránky **odznaky | odmeny** (← → ich prepínajú,
  ťuk na meno stránky).
  - **Odznaky:** jeden stĺpec vľavo, riadok = obrázok + nadpis, 7 naraz s medzerou 8 px; zoznam sa roluje (výber mimo
    pohľadu ho posunie, koliesko myši, potiahnutie prstom, šípky ▲ ▼ vedľa zoznamu), aby sa zmestilo viac odznakov;
    ↑ ↓ vyberá (ukazovateľ = hlavička mačky). Vpravo vedľa
    zoznamu nadpis a popisok vybraného a pri odznaku s odmenou „odmena: ryšavá mačka“ (od 2026-12-20; dva stĺpce
    s nadpismi sa pri desiatich odznakoch a dlhších nadpisoch prekrývali). Získaný = farebný obrázok, biely nadpis; nezískaný = tmavý obrázok,
    sivý nadpis (popisok ostane, aby hráč vedel, čo robiť). Dátum sa neukazuje (❓ 8).
  - **Odmeny** (❓ 5): mačky pod sebou (malá mačka v tej farbe + meno, pod menom „nosíš“ / „za odznak: …“). ↑ ↓ vyberá, Enter / ťuk = oblečie (platí hneď
    a uloží sa). Zamknutá = tmavá silueta a „za odznak: Medveďku, daj labku“; nosená má „✓“.
- V pauze nie.

### Mačky (skiny)

**Ako:** prefarbenie za behu. Mačka je vo všetkých obrázkoch rovnakými piatimi farbami (srsť `#b9bcc6`, pásy `#7b7f8e`,
hruď/labky `#f1eef2`, uši/nos `#e893a6`, oči `#5fcf6a`; v loďke hruď `#e4e2ea`). Pri štarte a pri zmene skinu sa každý
obrázok mačky prekreslí na plátne s presnou výmenou farieb a vymení sa mu zdroj (`TextureSource.updateSource()`).
Bez ďalších súborov a hneď všade.

**Kde všade je mačka:**

| Kde | Obrázok | Skin |
|---|---|---|
| plošinové levely, scénky, príbeh, závere, úvod (bežiaca mačka), Ovládanie | `cat-*.png` (`tools/sprites.mjs`) | áno |
| sánky | `cat-sled.png` | áno |
| útek pred medveďom | `chase/cat.png` (`tools/chase.mjs`) | áno |
| loďka | `river/boat.png` (`tools/river.mjs`) | áno, len pixely mačky |
| HUD životy, ukazovateľ v menu, ikona mňau na dotyk, mačka v okne chalúpky, „Luna“ v O hre | `cat-head.png` | áno |
| portrét v rozhovore | `portrait-cat.png` | áno |
| logo na úvode a v závere | `logo/cat.png` | **nie** (❓ 4: ostáva pôvodná) |
| ikony stránky a aplikácie, promo, README | súbory | nie |

**Kontrast (makety, 2026-12-20):** 27 miest (3 v každom z 9 levelov), skutočná hra s prefarbenou mačkou. Pre každý
pixel mačky farebná vzdialenosť ΔE (Lab) od pixelu pozadia za ním, porovnaná s dnešnou sivou mačkou na tom istom mieste
(overená hraním všade). Najhoršie z 3 miest v leveli, v % sivej:

| Skin (srsť / pásy / hruď / oči) | les | jask. | útek | súm. | noc | rieka | kopec | sánky | svit. | Verdikt |
|---|---|---|---|---|---|---|---|---|---|---|
| sivá (dnešná) `#b9bcc6` | 100 | 100 | 100 | 100 | 100 | 100 | 100 | 100 | 100 | základ |
| ryšavá `#e8954a` / `#b05a22` / krémová / zelené | 97 | 105 | 124 | 102 | 131 | 116 | 111 | 120 | 101 | **bezpečná** |
| hnedá `#a27b54` / `#634632` / krémová / zelené | 84 | 88 | 90 | 85 | 107 | 102 | 93 | 99 | 83 | **bezpečná** |
| siamská `#eadcc4` / `#6e4c3a` / krémová / modré | 97 | 102 | 112 | 101 | 108 | 108 | 105 | 110 | 100 | **bezpečná** |
| biela `#f2f1f6` / `#cdd0dc` / biela / modré | 110 | 114 | 123 | 114 | 108 | 110 | 115 | 115 | 114 | **bezpečná** |
| modrá `#8592aa` | 93 | 78 | 79 | 82 | 94 | 92 | 77 | 87 | 83 | slabšia (nepoužitá) |
| smokingová s lemom (čierna + biela hruď, svetlý obrys) | 98 | 74 | 70 | 79 | 105 | 86 | 74 | 85 | 74 | slabšia (nepoužitá) |
| čierna | 77 | 30 | 32 | 38 | 86 | 83 | 36 | 74 | 41 | zlá (nepoužitá) |

Záver: svetlé a teplé farby sú bezpečné všade, sneh nevadí (sánky sú v noci, biela je proti tmavej oblohe). Tmavá
mačka sa stráca v jaskyni, pri úteku, na súmraku, na kopci a na svitaní; ani svetlý lem ju nedostane na úroveň sivej.
Tmavú mačku zatiaľ nedávame (❓ 3).

**Skiny v hre:** sivá (predvolená) · ryšavá ← A · hnedá ← B · siamská ← C · vo fraku ← D · dúhová ← F.

**Mačka vo fraku** (2026-12-20, namiesto bielej, ktorá sa podobala na dúhovú): z troch makiet (A uhlovočierna so
svetlým obrysom · B bridlicová bez obrysu · C čierna s výrazným obrysom) vybraná B: tmavosivá `#4b4b5e`, biela hruď
a labky, žlté oči. Na makete v noci je z nich najmenej viditeľná (bez obrysu); vedome zvolené.

**Dúhová mačka** (2026-12-20, odmena za odznak F „Hotový poklad“, všetky zlaté rybičky): vlastná mačka v duchu „dúhovej
mačky“ (nie kópia Nyan Cat, tá je chránená): krémová s ružovými pruhmi, modré oči. V bežných leveloch za ňou pri behu
a vo vzduchu ostáva šesťfarebná dúha v 8-bitových schodíkoch, ktorá do pol sekundy zmizne (`RAINBOW_TRAIL`,
`src/core/rainbow.ts`, `src/systems/RainbowTrail.ts`); pri úteku pred medveďom a na lodičke je mačka len prefarbená.
Vybraná z troch makiet (A dúhová stopa · B dúhové pruhy · C hviezdny prach) variant A. Stránka Odmeny sa roluje
(5 mačiek naraz) ako zoznam odznakov.

### Ukladanie

- Kľúč **`lost-cat:badges`**: `{ "v": 1, "got": ["bear-clean", …] }`. Neznáme id sa ignorujú; pokazené dáta = žiadne
  odznaky. Zablokované úložisko: odznaky platia len do zatvorenia stránky.
- Zvolená mačka je nastavenie **`playerSettings.skin`** (uložené s nastaveniami). Neznámy alebo zamknutý skin = sivá.
- **„Vymazať postup“ zmaže aj odznaky a odmeny** (❓ 6): kľúč odznakov sa odstráni a mačka sa vráti na sivú.
- Migrácia netreba: pribúda nový kľúč a nové pole nastavení.

### Architektúra

- **`src/core/badges.ts`** (čistá, unit testy): `BadgeBook` (získané, `event(name, payload, snapshot)` → novo získané
  id), `loadBadges` / `saveBadges` cez `KeyValueStore`, spätné priznanie z rybičiek. Zoznam `BADGES` a skiny `SKINS`
  v `constants.ts`.
- **`src/systems/Badges.ts`**: jedna inštancia na celú hru (vytvorí ju Preload), počúva globálnu zbernicu, snímku
  berie zo `state`, ukladá a posiela **`badge:unlock`** `{ id }` (M17 ju môže merať).
- **`src/scenes/Toast.ts`**: upozornenia a trilok.
- **`src/core/skins.ts`** (čistá: mapa farieb skinu) a **`src/systems/skins.ts`** (`applySkin(game, id)` prefarbí
  textúry mačky, originály si drží; náhľady pre Odmeny).
- **Menu:** `BadgesMenu` v `src/core/menu.ts` (čistá: stránky, výber), kreslí `src/systems/BadgesPanel.ts`.
- **Test API:** `badges` ({ got, queue, toast, skin }), `title.badges` ({ page, item, lines }), vo vývoji
  `grantBadge(id)` a `clearBadges()`.

### Postup

- [x] **1. Logika a ukladanie** — `BADGES`, `SKINS` (constants), pracovné texty sk + en, `src/core/badges.ts`,
  `src/systems/Badges.ts`, `badge:unlock`, vymazanie s postupom, test API. Test: unit `badges.test.ts` (každý odznak,
  obťažnosti, uloženie, pokazené dáta, spätné priznanie), e2e `badges.spec.ts` (smrť na rieke → H; rybička → E;
  odznaky prežijú načítanie stránky; vymazanie postupu ich zmaže).
- [x] **2. Obrázky, trilok, upozornenie** — hárok `badges.png` (`tools/sprites.mjs`), zvuk `badge` (`tools/sfx.mjs`),
  scéna `Toast`. Test: e2e (dva naraz po sebe, počas scénky čaká, ťuk zavrie, `sfx` log), `language.spec`
  (zmestí sa a nezakryje text). Screenshot.
- [x] **3. Obrazovka Odznaky** — položka menu, `BadgesMenu`, `BadgesPanel` (stránka odznaky). Test: `menu.test`,
  `title.spec`, `tap.spec`, `language.spec`.
- [x] **4. Odmeny a skiny** — prefarbenie, stránka odmeny, `playerSettings.skin`. Test: unit (mapy farieb = `PALETTE`
  v nástrojoch), e2e (výber → pixel `cat-idle`, `chase-cat`, `river-boat`, `cat-head` má farbu skinu; po načítaní
  ostane; zamknutý sa vybrať nedá; vymazanie postupu vráti sivú). Screenshot skinov v leveli.
- [x] **5. Záver** — `docs/reference/systems/badges.md`, riadok v `CLAUDE.md`, `docs/hra.md`, celá sada `npm test`.
  Nadpisy od používateľa (popisky ostali pracovné). Na požiadanie používateľa (2026-12-20) verzia **2.0.0** a záznam
  v changelogu. Po pôvodných ôsmich pribudli odznaky I, J, K, dúhová mačka a mačka vo fraku (namiesto bielej).

### Rozhodnuté otázky M18 (2026-12-20)

1. **Odznaky:** 8 (A–H vyššie), nadpisy a vtipné popisky dodá používateľ. Pôvodný návrh 20 úspechov a tajné odznaky
   odpadli.
2. **Miesto upozornenia:** vľavo hore pod lištou mňau.
3. **Skiny:** ryšavá, hnedá, siamská, vo fraku (za A–D; do 2026-12-20 biela); dúhová za F (2026-12-20).
4. **Logo:** mačka na logu ostáva pôvodná.
5. **Výber mačky:** v sekcii Odmeny, podsekcii Odznakov. V pauze nie.
6. **Vymazať postup:** zmaže aj odznaky a odmeny.
7. **Obťažnosť:** celý beh, vyššia dá aj nižšie.
8. **Dátum získania:** netreba.

### Mimo rozsahu M18

Tajné odznaky, odznaky na čas, rebríčky, tmavá mačka, skiny s iným tvarom (obojok, klobúk), odznaky a výber mačky
v pauze, štatistiky odznakov (patrí do M17).

## Milestone 19 — „Ovládanie na mobile 2“

> Stav: **HOTOVÉ** (2026-12-21; ostáva iPhone, ak ho kamarát stihne), otázky rozhodnuté (nižšie „Rozhodnuté otázky M19“). Rozsah a zvážené možnosti:
> [ADR 0025](decisions/0025-rozsah-m19-dotykove-ovladanie.md). Používateľ to volal „milestone 18“, ale M17 (štatistiky)
> a M18 (odznaky) už sú obsadené.

Používateľ dohral celú hru na telefóne (Samsung Galaxy S24, Android, Chrome). iPhone otestuje kamarát, ak si nájde čas.
Pripomienky k dotykovému ovládaniu z M9 (2026-12-20):

1. **Kríž:** ostane pevný (nie „plávajúci“), ale bližšie k ľavému okraju obrazovky a trochu nižšie, aby na začiatku
   levelu nezakrýval mačku.
2. **Skok, mňau, pazúriky:** bližšie k pravému okraju obrazovky.
3. **Mňau a pazúriky:** poloha voči skoku je dobrá, ale sú malé. Zväčšiť aspoň na ~9 mm.
4. **Pauza:** v poriadku.
5. **Vzhľad:** tri návrhy, ako by tlačidlá mohli vyzerať inak; používateľ vyberie.
6. **Lodička, útek, sane:** v poriadku.
7. **Výsledky levelu:** „Ďalej“ vpravo (potvrdí ho pravý palec). Tlačidlo „Úvod“ úplne preč: hráč ho stlačí omylom
   a odíde. Kto chce odísť, dá pauzu.
8. Čierne pruhy po stranách obrazovky (S24: 2 × ~13 mm) ostali nevyužité.

### Ako je to dnes (screenshoty 2026-12-20, emulovaný telefón)

Hra má 480 × 270 px a zväčší sa celá do obrazovky (`Phaser.Scale.FIT`). Tlačidlá kreslí scéna `Touch` **len do plátna
hry**, takže na telefónoch širších ako 16:9 ostávajú čierne pruhy prázdne. Na S24 (Chrome 780 × 360 CSS px, 1 CSS px ≈
0,18 mm) je hra 640 × 360 a pruhy majú 70 px (~13 mm) z každej strany.

| tlačidlo | herné px (priemer) | S24 | iPhone SE | iPhone 15 |
|---|---|---|---|---|
| kríž | 76 | ~19 mm | 16 mm | 18 mm |
| skok | 48 | ~12 mm | 10 mm | 12 mm |
| mňau, pazúriky | 30 | ~7 mm | 6,5 mm | 7 mm |
| pauza | 22 | ~5 mm | 5 mm | 5 mm |

Kríž vľavo dole leží na zemi, kde mačka začína level 1 (mačka je pod ním). Skok vpravo dole zakrýva cestu pred mačkou.

### Ako to bude (návrh)

- **Tlačidlá na celej obrazovke.** Ovládanie sa presunie z plátna hry do vlastnej priehľadnej vrstvy cez celú
  obrazovku (`#app`, aj s čiernymi pruhmi, vo vnútri prvku na celej obrazovke). Kríž sa prilepí k ľavému dolnému rohu
  obrazovky, skok s mňau a pazúrikmi k pravému dolnému. Na širokých telefónoch tak sedia z väčšej časti v pruhoch
  a hru zakrývajú menej. Na telefóne 16:9 (iPhone SE, bez pruhov) sú v rohoch nad hrou ako dnes, len bližšie k okraju.
- **Veľkosť v CSS px, nie v herných px.** Dnes tlačidlo rastie s hrou (na väčšom telefóne je väčšie). Prehliadač
  milimetre nepozná, ale CSS px je na telefónoch skoro rovnako veľký (~0,16–0,18 mm). Cieľ: mňau a pazúriky ~52 CSS px
  (S24 ~9,5 mm, iPhone ~8,6 mm), skok ~68 (~12 mm), kríž ~112 (~20 mm), pauza ako dnes. Okraj od kraja obrazovky
  a od výrezu displeja (safe area) aj medzery medzi tlačidlami sú tiež v CSS px.
- **Rozloženie počíta čistá funkcia** v `src/core/` z veľkosti obrazovky, polohy hry a výrezu displeja (unit testy). Hra
  ostáva 480 × 270; nič iné sa nemení.
- **Výsledky levelu na dotyk:** „Opakovať“ vľavo, „Ďalej“ (po poslednom leveli „Od začiatku“) vpravo, „Úvod“ nie je.
  Na klávesnici sa nič nemení. Koniec hry: „Skúsiť znova“ vpravo, „Úvod“ vľavo.
- **Vibrácie:** krátke cvaknutie pri stlačení tlačidla, kde to prehliadač vie (Android); vypínač v Nastaveniach.

### Fáza A — rozloženie

- [x] **1. Vrstva ovládania cez celú obrazovku** — scéna `Touch` ďalej rozhoduje, čo sa ukazuje (režimy level / lodička
  / útek / sane / scénka, pauza) a zapisuje stlačené klávesy do `touchHeld`, ale tlačidlá kreslí do vlastného
  priehľadného plátna nad celou plochou hry aj s pruhmi (ostré aj na displeji 3×) a prsty berie z dotykov na celej obrazovke, nielen
  z plátna hry. Vzhľad a rozloženie zatiaľ rovnaké ako dnes (len prepočítané), aby sa dal porovnať.
  Test: celý `touch.spec` prejde bez zmeny správania (prsty cez CDP); dotyk v čiernom pruhu sa zaráta; na počítači
  bez dotyku vrstva nič nezachytáva a menu sa dá ďalej klikať.
  **Stav (2026-12-21):** hotové. `src/systems/TouchLayer.ts`: priehľadné 2D plátno `#touch-layer` cez celý
  `#game-container` (prvok, ktorý ide na celú obrazovku), za plátnom hry, `pointer-events: none`, kreslí v rozlíšení
  displeja (na 3× ostrejšie ako predtým, kruhy sú hladké). Prsty berie z pointer udalostí celého okna (dotyk aj myš pri
  „vždy“), polohy prepočíta do herných px (v pruhoch mimo 0..480). Scéna `Touch` kreslí ďalej to isté (tvary prenesené
  z Phaser Graphics na 2D plátno, hlávka mačky ako obrázok); scénky („Preskočiť“, ťuk = Enter) idú ďalej cez vstup
  Phaseru. Nové testy v `touch.spec` (vrstva je nad celou obrazovkou a nezachytáva dotyky, prst v pruhu vľavo pri kríži
  riadi doľava; na počítači `pointer-events: none`). Prešli `touch`, `tap`, `orientation`, `boot`, `pausemenu`,
  `language`, `performance`, `viewport` (stlmené, vlastný server bez HMR). Test „dlhší skok tlačidlom je vyšší“ raz
  z troch behov pod záťažou dvoch procesov nameral krátky skok skoro plný (známa nestabilita z M9); samotný prešiel 4×.
- [x] **2. Nové rozloženie** — kríž k ľavému dolnému rohu (nižšie a ďalej vľavo), skok, mňau a pazúriky k pravému
  dolnému, mňau a pazúriky väčšie (~9 mm), veľkosti v CSS px; okraje rešpektujú výrez displeja. Test API `touch.layout`
  (stredy a polomery v herných px aj v CSS px).
  Test: unit testy rozloženia (S24 780 × 360, iPhone SE 667 × 375, iPhone 15 852 × 393, tablet 4:3): všetko je na
  obrazovke, tlačidlá sa neprekrývajú ani zásahovými plochami, mňau a pazúriky majú aspoň 48 CSS px, kríž je bližšie
  k rohu ako dnes. E2e: na S24 sú kríž aj skok z väčšej časti v čiernych pruhoch; na začiatku levelu 1 kríž nezakrýva
  mačku (všetky tri veľkosti); beh + skok + mňau naraz funguje. Screenshoty S24, SE, iPhone 15 a tvoj playtest na S24.
  **Stav (2026-12-21):** hotové, čaká na playtest na S24. Čistá funkcia `touchLayout()` v `src/core/touchLayout.ts`
  (aj `layoutInCss()`, `fitScreen()`); konštanty `TOUCH.SPEC` v CSS px (`TOUCH.LAYOUT` v herných px zanikol): okraj
  10 px od boku a 8 px od spodku obrazovky (pôvodný návrh 14 / 10 by na S24 zakryl chvost mačky o 2 px), kríž polomer 56
  (zásah 92, mŕtvy stred 10), skok 34, mňau a pazúriky 26 s medzerou 20 okolo skoku (mňau pod uhlom 230°, pazúriky 176°;
  pri 172° trčali pazúriky pod okraj), pauza ostáva v herných px (462, 44). Na S24: mňau a pazúriky ~9,5 mm, skok
  ~12,5 mm, kríž ~20,5 mm. Ikony rastú s tlačidlami (`TOUCH.ICON_BASE` = polomery z M9). Scéna `Touch` rozloženie
  prepočíta pri zmene veľkosti obrazovky. Test API `touch.layout` (herné px) a `touch.layoutCss`.
  Testy: `tests/unit/touchLayout.test.ts` (S24, SE, iPhone 15, široký Android, tablet 4:3); `touch.spec` počíta
  rozloženie pre svoje okno 844 × 390 a nový test na troch telefónoch (rohy, veľkosť, beh + skok + mňau naraz, mačka na
  začiatku levelu 1 mimo kríža na S24 a iPhone 15); `owlstrike.spec` overí šípku sovy voči rozloženiu štyroch telefónov;
  `tap`, `pausemenu`, `tests/prod/build.spec` berú pauzu z `TOUCH.SPEC.pause`. Prešli `touch`, `tap`, `boot`,
  `orientation`, `pausemenu`, `owlstrike`, `language`, `performance` (FPS na kopci na počítači raz na druhý pokus,
  s dotykom nesúvisí) a 568 unit testov. Na telefóne 16:9 bez pruhov (iPhone SE) kríž mačku na začiatku levelu 1 stále
  prekrýva: level začína pri ľavom okraji a kríž inde byť nemôže.
  **Oprava po playteste na S24 (2026-12-21):** tlačidlá fungovali, ale neboli vidno. Príčina: prvé ťuknutie na úvode zapne
  celú obrazovku a Phaser pri tom presunie plátno hry do nového prvku a na celú obrazovku dá len ten; vrstva tlačidiel
  ostala mimo neho (dotyky sa čítajú z celého okna, preto fungovali). Headless testy celú obrazovku nikdy nezapnú.
  `TouchLayer` teraz ide vždy za plátnom hry (pri každom meraní, aj späť po odchode z celej obrazovky). Nový test
  v `touch.spec` urobí to isté presunutie ako Phaser (tam a späť) a overí, že vrstva je pri plátne a kríž je nakreslený;
  bez opravy zlyhá. Prešli `touch`, `tap`, `orientation`, `boot`.
- [x] **3. Vibrácie** — pri stlačení skoku, mňau, pazúrikov a pauzy krátke cvaknutie (`navigator.vibrate`, dĺžka
  v `TOUCH`); kríž nie (palec ho drží stále). Nový riadok Nastavení (aj v pauze) **vibrácie** < zapnuté / vypnuté >,
  predvolene zapnuté, uložený ako ostatné nastavenia; ukáže sa len tam, kde prehliadač vibrovať vie a dotykové ovládanie
  je zapnuté (na iPhone v prehliadači nie). Texty sk aj en.
  Test: unit (nastavenie sa uloží a načíta, kedy sa riadok ukazuje); e2e s podvrhnutým `navigator.vibrate`: stlačenie
  tlačidla raz zavibruje, podržanie nie znova, kríž nie, „vypnuté“ nevibruje; bez `navigator.vibrate` riadok nie je.
  Playtest na S24.
  **Stav (2026-12-21):** hotové, čaká na playtest na S24. Cvaknutie `TOUCH.VIBRATE_MS` = 15 ms
  (`src/systems/haptics.ts`, `buzz()`); ktoré tlačidlá cvakajú, rieši čistá logika `buzzButtons()` / `newlyPressed()`
  v `src/core/touch.ts` (na saniach kríž hore síce skáče, ale necvaká; v scénkach nič). Riadok **vibrácie** je hneď pod
  dotykovým ovládaním, na úvode aj v pauze (riadky tam bližšie k sebe, `COMPACT` v kroku 4); ukazuje sa, kde je
  `navigator.vibrate` a dotyková obrazovka (`canVibrate()`), nie podľa režimu dotykového ovládania — zoznam riadkov sa
  tak pri prepínaní nemení. Na počítači a na iPhone riadok nie je. Zapnutie vibrácií raz cvakne ako ukážka.
  Testy: unit (`settings`, `menu`, `touch`), e2e `vibrate.spec.ts` (4 testy).

### Fáza B — vzhľad

- [x] **4. Tri návrhy vzhľadu** — makety v skutočnej hre (S24, les, rieka, útek), každý návrh aj so stlačeným tlačidlom:
  - **A „Sklo“:** dnešné polopriesvitné biele kruhy, výraznejšie a hrubšie ikony, stlačené sa rozsvieti a trochu zmenší.
  - **B „Herný panel“:** tmavé kruhy so zlatým okrajom ako tlačidlá v menu a pauze (`TAP.BUTTON`), zlaté ikony.
  - **C „Obrys“:** len tenký obrys a ikona, skoro neviditeľné; vyplní sa, až keď ho palec stlačí.
  Vyberieš jeden (alebo kombináciu); ten sa urobí a ostatné odpadnú.
  Test: screenshoty; vybraný vzhľad overený playtestom na S24.
  **Stav (2026-12-21):** hotové. Všetky tri sa páčili, preto ostali všetky ako voľba v Nastaveniach: riadok
  **vzhľad tlačidiel** < sklo / herný panel / obrys > (aj v pauze), predvolene sklo, uložený ako ostatné nastavenia
  (`playerSettings.touchLook`, vzhľady v `TOUCH.LOOKS`). Ukazuje sa na každej dotykovej obrazovke (aj na iPhone), na
  počítači nie. Zmena v pauze prekreslí tlačidlo pauzy hneď. Ikona mňau (hlava mačky) ostáva farebná vo všetkých troch.
  S riadkami vzhľadu a vibrácií majú Nastavenia na telefóne 10 riadkov (pauza 9). Najprv boli bližšie k sebe (16 px),
  ale boli nalepené na sebe aj na nadpise, preto sú Nastavenia odteraz zoznam ako Odznaky: riadky 22 px od seba, prvý
  ďalej od nadpisu, naraz 8 (`FIRST_Y`, `STEP`, `SHOWN` v `TITLE.SETTINGS` a `PAUSE.SETTINGS`); ostatné sa
  odscrollujú šípkami, ťahom prsta, kolieskom alebo pohybom výberu (`SettingsMenu.top` / `scrollBy()`). Na počítači sa
  zmestí všetko (8 riadkov úvod, 7 pauza). Otázka „Naozaj vymazať postup?“ sa ukáže namiesto zoznamu. Test:
  `settingsscroll.spec.ts`, `vibrate.spec.ts` (vzhľad sa prepína, ukladá a
  kreslí), `language.spec` (všetky názvy sa zmestia). Playtest na S24.

### Fáza C — obrazovky

- [x] **4b. Hlavné menu pre palce** (pridané 2026-12-21: „Hrať“ sa na S24 trafilo až na niekoľký pokus; jeho plocha mala
  5,4 mm na výšku a hneď pod ňou boli polovice riadku levelu) — len na dotyk, klávesnica bez zmeny: „Hrať“ /
  „Pokračovať“ veľké tlačidlo s rámikom (34 bodov ≈ 8,3 mm na S24 na celej obrazovke), level sa vyberá iba dvoma
  tlačidlami ‹ › po stranách jeho riadku (ukážu sa, len keď je level tým smerom), Ovládanie / Nastavenia / Odznaky / O hre
  v mriežke 2 × 2 (plochy 28 bodov ≈ 6,8 mm). Rozmery v `TITLE.MENU.TOUCH`. Bez ukazovateľa (hlavy mačky).
  Vzhľad: z návrhov (tmavé panely so zlatým okrajom ako v pauze, drevené tabuľky, zlaté „Hrať“, minimálny) si
  používateľ vybral **minimálny** — „Hrať“ na jemnej tmavej priesvitnej podložke, šípky levelu na tmavých kruhoch, ostatné
  štyri položky len text (plochy na ťuk ostali rovnako veľké), vybraná položka zlatá a podčiarknutá
  (`TITLE.MENU.TOUCH.LOOK`). Na želanie používateľa rovnako aj tlačidlá na ostatných obrazovkách (`tapButton()`, `TAP.BUTTON`):
  hlavné tlačidlo obrazovky (Pokračovať v pauze, Ďalej, Skúsiť znova) zlaté písmo na jemnej svetlej podložke (obrazovky
  za ním sú tmavé), ostatné len text; preskočenie ▶▶| na tmavej podložke bez rámika.
  Test: `tap.spec` („the title for thumbs“). Playtest na S24.

- [x] **5. Výsledky levelu bez „Úvodu“** — na dotyk dve tlačidlá: „Opakovať“ vľavo, „Ďalej“ / „Od začiatku“ vpravo,
  bližšie ku krajom (pre palce). Klávesnica bez zmeny (Esc ďalej vedie na úvod). Koniec hry: „Úvod“ vľavo, „Skúsiť
  znova“ vpravo.
  Pridané (používateľ, 2026-12-21): tlačidlo **„Preskočiť“** bolo veľké a dlhé → malé tlačidlo s ikonou ▶▶| (36 × 24
  bodov, dotyková plocha o 8 bodov väčšia na každú stranu) v príbehu aj pod dialógom v leveli; text „Preskočiť“ zmizol.
  Test: `tap.spec` (výsledky majú len `next` a `replay`, `next` je v pravej polovici; koniec hry má `retry` vpravo),
  `language.spec` (texty sa zmestia, preskočenie je pod dialógom).
  **Stav (2026-12-21):** hotové; tlačidlá pri krajoch (`RESULTS.BUTTONS_DX` 150), dlhé tlačidlo („Skúsiť znova“) sa
  odsunie od okraja (`BUTTONS_MARGIN` 24). Playtest na S24.

### Fáza D — záver

- [x] **5b. Plávajúci kríž ako voľba** (pridané na želanie používateľa 2026-12-21) — v Nastaveniach riadok **„kríž“:
  pevný / plávajúci** (len na dotykovej obrazovke, predvolene pevný; `playerSettings.dpad`). Plávajúci: palec položený
  v ľavej časti obrazovky (ľavých 45 % šírky, pod hornou štvrtinou s HUD, nie na tlačidle) určí stred kríža, kríž sa tam
  nakreslí; smer = posun palca od stredu (mŕtvy stred ~2 mm, len doľava / doprava do 30° od vodorovnej, aby beh omylom
  nezapol „dole“); keď palec odíde ďalej než ~7 mm, stred ide za ním, takže otočenie smeru je vždy krátky posun späť.
  Bez palca kríž slabo odpočíva v rohu (`FLOAT_REST_ALPHA`). Platí aj na lodičke, úteku a saniach (je to ten istý kríž).
  Čistá logika v `src/core/touch.ts` (`landsInFloat`, `followAnchor`, `dpadKeys(…, sideHalf)`), zóna v `TOUCH.SPEC.float`.
  Test: unit (`touch.test`, `touchLayout.test`, `settings.test`, `menu.test`), e2e `floatdpad.spec` (položenie,
  ťahanie, stred ide za palcom, nie z HUD ani sprava, skok popri ňom, pevný kríž bez zmeny, riadok v Nastaveniach).
  Playtest na S24: porovnať pevný a plávajúci, ktorý ostane predvolený. **2026-12-22: predvolený je plávajúci**
  (želanie používateľa; kto si nastavenia už uložil, má svoj kríž ďalej).
  **Úprava po playteste (používateľ, 2026-12-21):** plávajúci bol „labilný“: po zdvihnutí palca skočil kríž do rohu a po
  novom položení chvíľu nereagoval (nový stred, treba sa posunúť), cez prekážky a skoky sa ťažko prechádzalo; na úteku
  pred medveďom stačil malý pohyb palca a mačka uhla. Teraz kríž **ostane tam, kde bol naposledy** (slabý); palec
  položený do ~12 mm od neho ho vezme taký, aký je (položený napravo od stredu = hneď doprava, ako pevný kríž); ďalej
  v zóne sa kríž presunie pod palec. Mŕtvy stred väčší (~3,5 mm, bol ~2), stred ide za palcom až po ~8 mm (bolo ~7).
  Na začiatku levelu a po zmene veľkosti obrazovky je znova v rohu. Test `floatdpad.spec` (položený späť = hneď smer,
  trhnutie palcom pri strede nič). Playtest na S24 znova.
  **Druhý playtest (2026-12-21):** lepšie, ale palec položený späť trochu vedľa ešte musel posunúť, kým mačka išla →
  kríž sa berie taký, aký je, do ~20 mm od neho (bolo ~12). Zároveň **skok o 15 % väčší** (polomer 39 CSS px, ~14,3 mm
  na S24; bol ~12,5 mm), mňau a pazúriky sa posunuli s ním.

- [x] **6. Finálna kontrola M19** — dotknuté testy a smoke, výkon na emulovanom telefóne (`performance.spec` „on a
  phone“), `docs/reference/systems/mobile.md`, tento gameplan. Tvoj playtest na S24; iPhone, ak ho kamarát stihne
  (`docs/test-iphone.md`, doplnený o ovládanie M19).
  **Stav (2026-12-21):** unit 586 prešlo; celé e2e 615 prešlo, `performance.spec` padol len v celom behu pri súčasne
  bežiacej inej session (vyťažený počítač) a samostatne prešiel celý (18, aj telefón s tlačidlami); produkčný build 4
  prešli (`build.spec` hľadá prvý `canvas`: na telefóne sú dva). Playtest na S24: úvod, obrazovky, plávajúci kríž (po
  dvoch úpravách „úplne fantastické“) a väčší skok potvrdené používateľom. iPhone ostáva na kamaráta.
  **Playtest na S24** (lokálny server alebo po nasadení; na celej obrazovke):
  - [ ] Úvod: „Hrať“ / „Pokračovať“ sa trafí na prvý raz; šípky ‹ › menia level; Ovládanie, Nastavenia, Odznaky, O hre
    sa otvoria na prvé ťuknutie; prvé ťuknutie prepne na celú obrazovku a nič sa pritom nespustí omylom.
  - [ ] Nastavenia: zoznam sa posúva šípkami aj ťahaním prstom, ťahanie nič neprepne; „vzhľad tlačidiel“ prepína sklo /
    herný panel / obrys a tlačidlá v leveli sa hneď zmenia; „vibrácie“ zapnúť / vypnúť (pri zapnutí krátko zabzučí).
  - [ ] Level: kríž pri ľavom dolnom rohu nezakrýva mačku na začiatku levelu; skok, mňau, pazúriky pri pravom dolnom rohu
    sa dajú stláčať bez pozerania; mňau a pazúriky sú dosť veľké; pri stlačení krátko zabzučí (a pri vypnutých
    vibráciách nie); pauza funguje.
  - [ ] Všetky tri vzhľady: ktorý sa hrá najlepšie (ostáva predvolené sklo, alebo zmeniť?).
  - [ ] Kríž pevný vs. plávajúci: plávajúci sa objaví pod palcom, otočenie smeru je krátky posun; ktorý ostane predvolený?
  - [ ] Lodička, útek a sane: ovládanie sedí ako predtým.
  - [ ] Scénky a príbeh: ▶▶| ich preskočí, ťuk inam ide ďalej.
  - [ ] Výsledky: „Znova“ vľavo, „Ďalej“ vpravo, „Úvod“ nie je; koniec hry: „Úvod“ vľavo, „Skúsiť znova“ vpravo; pauza:
    „Pokračovať“ zlaté.
  - [ ] Výkon: hra nesekne ani s tlačidlami na celej obrazovke.

### Rozhodnuté otázky M19 (používateľ, 2026-12-21)

1. **„Úvod“ na výsledkoch:** preč len pri dotykovom ovládaní; Esc na klávesnici ostane.
2. **Koniec hry:** „Skúsiť znova“ vpravo, „Úvod“ ostane vľavo.
3. **Vibrácie:** áno, krátke cvaknutie pri stlačení tlačidla, s vypínačom v Nastaveniach (krok 3).
4. **Nastavenie veľkosti / priehľadnosti tlačidiel:** do backlogu; veľkosť naladíme playtestom.
5. **Pauza:** ostane, kde je (pod životmi), veľkosť bez zmeny.
6. **Rozloženie pre ľavákov:** do backlogu.

### Mimo rozsahu M19

Širší pohľad hry na širokých telefónoch (hra by videla viac sveta
namiesto pruhov), gamepad, prispôsobiteľné rozloženie (presúvanie tlačidiel), nastavenie veľkosti a priehľadnosti
tlačidiel, rozloženie pre ľavákov (všetko v backlogu).

## Po playteste 2026-12-22: Level odznova v pauze, jama na saniach

Hráč uviazol v textúre a jediná cesta von bola úvodná obrazovka, čo zahodilo celý beh. Na saniach (L8) veľká mačka
(klbko) spadla do jamy pri 3. slalome, len sa zmenšila a ostala zaseknutá v stene jamy.

- [x] Pauza: riadok **Level odznova** (medzi Nastaveniami a Úvodnou obrazovkou), najprv otázka „Začať level odznova?“
  (Áno vľavo / Nie vpravo, predvolené Nie, Esc = Nie; na mobile tlačidlá). Áno = level od začiatku cez `startLevel(…,
  'replay')`: životy a body behu ako pri vstupe do levelu (ako R na výsledkoch; rozhodol používateľ), bez scény
  príbehu aj úvodnej scénky, odomknuté levely ostávajú. Všetky druhy levelov (plošinové, lodička, útek, sane, aréna sovy).
- [x] Štatistiky: nová udalosť `level_restart` (katalóg M17), za ňou `level_start` s `entry` replay. Odznaky: reštart
  vynuluje smrti levelu (level bez straty života sa dá získať aj po reštarte), body behu sa vrátia na začiatok levelu
  aj so životmi (pierka ani život za 50 bodov sa nedajú nazbierať dvakrát).
- [x] Sane: náraz do protiľahlej steny jamy (pod saňami nie je zem) zabije aj veľkú mačku; sane už nepristanú na dlaždici
  vo vnútri steny (`Sled.airStep`), padajú ďalej do jamy.
- [x] Testy: unit (menu, sled, analytics), e2e `restart.spec.ts` (3× reštart = rovnaký začiatok), `sled.spec` (jama).
- [ ] Overené playtestom (aj na telefóne).

## Obťažnosť „Príbeh“ — nekonečné životy (2026-12-23)

> Stav: **ROZHODNUTÉ** 2026-12-23, robí sa po krokoch.

Prvá spätná väzba od hráčov: väčšinou deti kamarátov, nevydržia a niektoré levely neprejdú. Namiesto prerábania
prekážok pribudne obťažnosť s nekonečnými životmi. Zvažované možnosti: A len parameter v adrese (ikona na ploche ho
stratí, iPhone má pre ikonu vlastné úložisko oddelené od Safari), B nová obťažnosť v Nastaveniach, C obe.

### Rozhodnutia (používateľ, 2026-12-23)

- **Možnosť C:** nová obťažnosť **„príbeh“ / „story“** (nie „pre deti“, aby to neevokovalo, že je len pre deti) a
  parameter v adrese **`?story`** (jediný názov), aj v produkcii: nastaví obťažnosť a uloží ju, ako keby ju hráč
  vybral v Nastaveniach. Poradie: príbeh · ľahká · normálna · ťažká (príbeh je najľahšia, `easierOf`).
- **Od novej hry** ako ostatné obťažnosti (zmena v pauze platí od novej hry alebo opakovania po prehre).
- **Nekonečné životy:** smrť sa počíta, život neubudne, game over nenastane (Game, lodička, útek pred medveďom, sane,
  súboj so sovou). HUD: jedna hlava mačky a „∞“; výsledky levelu „Životy ∞“. Návrat po smrti pri ohnisku ako doteraz.
- **Pomôcky ako na ľahkej:** klbká len na ľahkej (`difficulty: easy` v Tiled) sú aj na príbehu, sova v L9 má tempo
  ľahkej, medveď potrebuje toľko zakopnutí ako na ľahkej.
- **Odznaky:** na príbehu sa nedajú získať odznaky za zručnosť (`bear-clean`, `sled-clean`, `nine-lives`, `home-*`,
  `feathers-1001`); zbieracie ostávajú (`first-fish`, `all-fish`, `river-splash`, `feathers-100`).
- **Štatistiky:** `diff` / `runDiff` dostanú hodnotu `story` (najprv do katalógu M17); prehľady „kde je hra ťažká“
  na nástenke ju vynechajú (`diff != 'story'`). Žiadna nová udalosť.
- **Záver hry** po hre na príbehu: veta „Nabudúce to skús na ľahkej obtiažnosti.“ / „Next time, try it on easy mode!“
  (slovenské znenie upravil používateľ 2026-12-23).
- **Bez preskakovania levelov** („nech si pekne zahrajú“).

### Postup

- [x] **1. Obťažnosť a nekonečné životy** — `Difficulty` + `story` (settings, `DIFFICULTIES`, `onDifficulty` — objekty
  `easy` aj na príbehu), konštanty (`LIVES.BY_DIFFICULTY`, `OWL_BOSS.PACE`, `CHASE.BEAR.STUMBLES_TO_CATCH`), texty sk +
  en; `state.endless` v `enter('new' | 'retry')`, `loseLife()` bez úbytku; HUD „∞“, výsledky „Životy ∞“; riadok
  obťažnosti v Nastaveniach (úvod, pauza, ťuk). Test: unit (state, settings), e2e — životy neubudnú v plošinovom
  leveli, na rieke a pri medveďovi, game over sa neukáže, 3× reštart = rovnaký stav.
  **Stav (2026-12-23):** hotové. `tuningOf()` (príbeh → ľahká) v `src/core/settings.ts` číta životy, tempo sovy,
  medveďa aj objekty mapy; `state.endless` (nastaví nová hra / opakovanie), `loseLife()` len zráta smrť. HUD: hlava
  mačky a ∞, výsledky aj záver hry „Životy: ∞“. Odznaky za dokončenie hry (`home-*`) na príbehu už teraz nie sú
  (typ to vynútil), zvyšok odznakov v kroku 3. Testy: unit (state, settings, badges), e2e nový `storymode.spec.ts`,
  upravené `title.spec`, `pausemenu.spec`, `language.spec` (štyri obťažnosti); prešli aj `lives`, `restart`,
  `analytics`, `boot`, `yarn`, `badges`, `chase`, `boss` (stlmené).
- [x] **2. Parameter `?story` a záver hry** — Preload (aj produkcia) nastaví a uloží obťažnosť, vyčistí adresu
  (`history.replaceState`); veta na záver hry. Test: e2e `?story` (aj s `?play`), záver hry na príbehu.
  **Stav (2026-12-23):** hotové. `storyLink()` (settings.ts, unit test) nájde parameter s hocijakou hodnotou aj bez nej
  a ostatné parametre nechá, ako boli; Preload hneď po načítaní nastavení vyberie príbeh, uloží ho a parameter z adresy
  odstráni. Na záver hry pod súhrn veta „Nabudúce to skús na ľahkej obtiažnosti.“ / „Next time, try it on easy mode!“
  (menším písmom, zmizne so súhrnom; slovenská má dva riadky, preto sa súhrn pri nej posunie o 10 px vyššie). Testy: `storymode.spec` (odkaz na úvode, s `?play`, bez odkazu, záver hry sk + en: veta
  na jeden riadok medzi súhrnom a pokynom), `tests/prod/build.spec.ts` (odkaz v produkčnom builde); prešli aj `home`,
  `boot`, `title`, `analytics`, `devtools` a všetky produkčné (stlmené). `docs/hra.md` spomína príbeh aj odkaz.
- [x] **3. Odznaky a štatistiky** — `badgesFor` vynechá odznaky za zručnosť na príbehu; katalóg M17, SQL filter
  v `docs/vyvoj.md`; `docs/reference/` (levels-and-runs, menus, badges, analytics). Test: unit badges, e2e odznaky
  na príbehu.
  **Stav (2026-12-23):** hotové. `BADGES.RULES.notOnStory` (bear-clean, sled-clean, home-*, nine-lives, feathers-1001)
  `badgesFor` na príbehu vynechá (rozhoduje najľahšia obťažnosť behu); zbieracie ostávajú. Katalóg M17: `diff` /
  `runDiff` aj `story`. `docs/vyvoj.md`: grafy 2a, 2b, 3, 6, 7 s `properties.diff != 'story'`, 4 a 5 ho ukážu ako
  riadok; **dotazy v PostHogu treba prepísať ručne.** Referencie: levels-and-runs, menus, badges, analytics; `docs/hra.md`.
  Testy: unit `badges`, e2e `storymode` (medveď bez smrti bez odznaku, smrť na rieke s odznakom).
- [x] **Pierka sa zbierajú ľahšie** (2026-12-23, používateľ, na všetkých obťažnostiach): hitbox pierka 10 → 14 px
  (`COIN.HITBOX`, široký ako obrázok pierka), na rieke 18 → 22 px a pri medveďovi 16 → 20 px (naprieč aj pozdĺž; výška
  ostala, vysoké pierka len skokom). Celá sada `game` (stlmené): 622 / 623, bot uhýbajúci sove v `owlstrike.spec`
  raz spadol pod záťažou (sada bežala 25 min) a samostatne prešiel 3× z 3; FPS testy (`performance`) nebežali.
- [ ] Overené playtestom (aj na telefóne).

## Rozhodnutia

| # | Téma | Rozhodnutie | ADR |
|---|---|---|---|
| 1 | Téma / prostredie | Les / príroda | [0001](decisions/0001-tema-a-postavicka.md) |
| 2 | Postavička | Mačka na štyroch nohách (vlastná grafika) | [0001](decisions/0001-tema-a-postavicka.md), [0005](decisions/0005-macka-ohnisko-jaskyna.md) |
| 3 | Vizuálny štýl | Pixel art 480×270, celočíselný zoom, `pixelArt: true` | [0002](decisions/0002-vizualny-styl-a-grafika.md) |
| 4 | Grafika | Greybox, potom CC0 asset pack (licencie do `public/assets/CREDITS.md`) | [0002](decisions/0002-vizualny-styl-a-grafika.md) |
| 5 | Mechaniky navyše | Žiadne v M1 (dvojskok, nepriatelia → backlog) | [0003](decisions/0003-rozsah-m1.md) |
| 6 | Mobil | Nie, len klávesnica v M1 | [0003](decisions/0003-rozsah-m1.md) |
| 7 | Zvuk | Jednoduché SFX cez event bus, hudba neskôr | [0003](decisions/0003-rozsah-m1.md) |
| 8 | Nasadenie | Lokálne demo, bez verejného nasadenia | [0003](decisions/0003-rozsah-m1.md) |
| 9 | Asset pack | Tall Forest (parallax; tileset do 2026-11-20, potom vlastný — ADR 0009) + Sunny Land (bodáky; čerešne nahradili v M3 vlastné pierka), ansimuz, CC0 | [0004](decisions/0004-asset-pack.md) |
| 10 | Mačka, checkpoint, cieľ | Vlastná mačka a ohnisko (`tools/sprites.mjs`), cieľ = vchod do jaskyne | [0005](decisions/0005-macka-ohnisko-jaskyna.md) |
| 11 | Zvukové efekty | Vlastné 8-bit zvuky generované skriptom `tools/sfx.mjs` | [0006](decisions/0006-vlastne-zvuky.md) |
| 12 | Rozsah M2 | Úvodná obrazovka, pauza, hudba, ježko a vrána vystrašení mňauknutím (bez stompu), pohyblivé a prepadávacie plošiny; ďalšie levely v M3 | [0007](decisions/0007-rozsah-m2.md) |
| 13 | Rozsah M3 | Animácia smrti, 3 životy + klbko vlny, pierka (1/5/10 bodov), útok pazúrikmi, hadík s jedom, šplhanie po lianach a kmeňoch; ďalšie levely v M4 | [0008](decisions/0008-rozsah-m3.md) |
| 14 | Terén | Vlastné dlaždice „tráva a tmavá hlina“ s variantmi (`tools/tiles.mjs`); murivo a skala pripravené pre ďalšie levely | [0009](decisions/0009-vlastne-dlazdice-terenu.md) |
| 15 | Rozsah M4 | Jeden nový level „Jaskyňa“ (vlastný terén, pozadie, hudba), padajúce stalaktity, levely ako dáta, lineárny postup s uloženým odomknutím; súmrak v lese neskôr | [0010](decisions/0010-rozsah-m4.md) |
| 16 | Rozsah M5 | Jeden nový level „Les za súmraku“ (prefarbený les + vlastná obloha s mesiacom, tmavší terén, večerná hudba), netopier, zlatá rybička len v leveli 3 | [0011](decisions/0011-rozsah-m5.md) |
| 17 | Rozsah M6 | Jeden nový level „Plavba po rieke“: pseudo-3D pohľad za mačkou, kormidlovanie a skok, kamene, kmene, pierka, bobor, víry a prúdy; pristátie pri brehu, chalúpka neskôr | [0012](decisions/0012-rozsah-m6.md) |
| 18 | Rozsah M7 | Posledný level „Svitanie“: postupujúce svitanie, skrývanie v kríkoch, sova strážkyňa, balvan rozbitý pazúrikmi so zlatou rybičkou, chalúpka a záverečná scéna „Mačka je doma!“ | [0013](decisions/0013-rozsah-m7.md) |
| 19 | Rozsah M8 | Úvodná obrazovka: menu (Hrať / Pokračovať, Ovládanie, Nastavenia), hlasitosť hudby a zvukov zvlášť, vymazanie postupu, pozadie prelínajúce sa cez plošinové levely | [0014](decisions/0014-rozsah-m8.md) |
| 20 | Rozsah M9 | Hra na mobile: len na šírku, krížový ovládač + tlačidlá (aj na lodičke), menu a obrazovky ťukaním, tlačidlá automaticky + prepínač v nastaveniach, celá obrazovka; príprava na verejný hosting (GitHub Pages / itch.io) | [0015](decisions/0015-rozsah-m9.md) |
| 21 | Rozsah M10 | Slovenčina a angličtina: slovník s kontrolou úplnosti, prvé spustenie podľa prehliadača (sk/cs → SK, inak EN), prepínač v Nastaveniach + „SK | EN“ na úvode, stránka a karta odkazu po anglicky; dokumenty ostávajú po slovensky | [0016](decisions/0016-rozsah-m10.md) |
| 22 | Rozsah M11 | Ľahšia hra: zvuk ako OGG + MP3 namiesto WAV (vlastný kódovač v `tools/`, bez ffmpeg), slučky bez medzery, hudba levelov sa načíta na pozadí; cieľ build pod ~4 MB | [0017](decisions/0017-rozsah-m11.md) |
| 23 | Rozsah M12 | Príbeh: mačka naháňa modrého vtáčika a stratí sa; animované scény medzi levelmi (úvod, epilóg, 1–2 vety) a scénky priamo v leveloch s dialógovým oknom (zobudenie v húštine, útek pred sovou do jaskyne, skĺznutie do jaskyne); sova z levelu 5 sa objaví už v leveli 1; doma sa nikto neukáže, mačka nemá meno; sk aj en, Esc preskočí | [0018](decisions/0018-rozsah-m12.md) |
| 24 | Rozsah M13 | Nový level 3 „Útek pred medveďom“ medzi jaskyňou a lesom za súmraku (ďalšie sa posunú na 4–6): pseudo-3D, mačka beží k hráčovi a za ňou medveď; ← → a skok, bez mňau a pazúrov; zásah = život a checkpoint; pierka a klbko; medveď sa zobudí v úvodnej scénke, na konci mačka preskočí priepasť | [0019](decisions/0019-rozsah-m13.md) |
| 25 | Rozsah M14 | Nový level 5 „Noc v hustom lese“ medzi lesom za súmraku a plavbou (ďalšie sa posunú na 6–7): tma od hustého lesa, svetluška bez mena svieti mačke na cestu, mňau = zablikanie, svetlo neslabne; svietiace huby, ropucha, pavúk, mory; lodička sa presunie z konca súmraku na koniec nového levelu | [0020](decisions/0020-rozsah-m14.md) |
| 26 | Rozsah M15 | Nový level 7 „Výstup do kopca“ medzi plavbou a svitaním (svitanie bude 8): vysoká mapa šikmo hore (~150 × 64), kamera a pozadie aj zvislo, úsvit podľa výšky; sova útočí z diaľky (varovanie, mieri s predstihom, úkryty pod rímsami, mňau ju na chvíľu odplaší), nebojuje sa s ňou; vietor na hrebeni; mólo a skok z lodičky sa presunú zo svitania na začiatok nového levelu, svetluška sa tam rozlúči | [0021](decisions/0021-rozsah-m15.md) |
| 27 | Rozsah M16 | Nový level 8 „Zjazd na saniach“ medzi kopcom a svitaním (svitanie bude 9): bočný pohľad, kamera bez zmeny, `PlatformLevelDef` s režimom sánok v `Game`, svahy z dlaždíc s profilom výšky, rýchlosť zo sklonu, skok / prikrčenie / brzda, prekážky a zvieratá na trati; sneh hore, les dole | [0022](decisions/0022-rozsah-m16.md) |
| 28 | Rozsah M17 | Anonymné štatistiky: systém `Analytics` len počúva zbernicu, len nutné udalosti (spustenie, odchod, level začal / dokončený / ukončený, smrť s úsekom, stĺpcom a riadkom, game over a voľba po ňom, kontrolné body, zlatá rybička, záver hry), náhodné ID relácie len v pamäti, rešpektuje „nesledovať“, PostHog Cloud EU bez knižnice cez `/ingest` na Verceli, len produkcia; zapnuté predvolene, vypínač v Nastaveniach, bez lišty a otázky (rozhodnuté 2026-12-19, vedome prijaté riziko); bez ID hráča, o zariadení len desktop / mobile; mapa smrtí v `tools/level-maps.mjs` | [0023](decisions/0023-rozsah-m17-analytika.md) |
| 29 | Rozsah M18 | Odznaky: 11 (uteč medveďovi a zíď na saniach bez straty života, dokonči hru na ľahkej / normálnej / ťažkej, prvá a všetky zlaté rybičky, 9 životov, prvá smrť na rieke, pierka za 100 a za 1001 bodov v jednej hre), systém `Badges` len počúva zbernicu; upozornenie vľavo hore pod lištou mňau s trilokom; obrazovka Odznaky s podsekciou Odmeny na úvode; odmeny = mačky iných farieb (ryšavá, hnedá, siamská, vo fraku, dúhová s dúhovou stopou) prefarbením za behu, overené kontrastom na všetkých leveloch; vymazanie postupu zmaže aj odznaky | [0024](decisions/0024-rozsah-m18-odznaky.md) |
| 30 | Rozsah M19 | Dotykové ovládanie 2 (po playteste na S24): vrstva ovládania cez celú obrazovku aj s čiernymi pruhmi, pevný kríž k ľavému dolnému rohu, skok / mňau / pazúriky k pravému dolnému, veľkosti v CSS px (mňau a pazúriky ~9 mm), vibrácie s vypínačom, tri návrhy vzhľadu na výber; výsledky levelu bez „Úvodu“ s „Ďalej“ vpravo, koniec hry „Skúsiť znova“ vpravo; veľkosť v nastaveniach a ľaváci do backlogu | [0025](decisions/0025-rozsah-m19-dotykove-ovladanie.md) |

## Mimo rozsahu M1

Viac levelov, menu s nastaveniami, ukladanie postupu, leaderboard, multiplayer.

## Mimo rozsahu M2

Ďalšie levely a palety (M3), stomp mechanika (zámerne nie), dvojskok a wall jump, mobil a gamepad,
menu s nastaveniami a ich ukladanie, verejné nasadenie.

## Mimo rozsahu M3

Ďalšie levely a palety (M4), stomp mechanika (zámerne nie), dvojskok a wall jump, mobil a gamepad,
menu s nastaveniami a ich ukladanie (aj ukladanie postupu), verejné nasadenie.

## Mimo rozsahu M4

Level 3 (výstup z jaskyne, les za súmraku) a ďalšie levely, lietajúci nepriateľ (netopier), vietor a gejzír,
stomp mechanika (zámerne nie), dvojskok a wall jump, mobil a gamepad, menu s nastaveniami a ich ukladanie,
ukladanie checkpointov a životov, verejné nasadenie.

## Mimo rozsahu M5

Ďalšie levely (napr. ruiny s murivom), obchodník a kozmetika za poklady, poklady v leveli 1 a 2, vietor, gejzír,
svetlušky a tma, stomp mechanika (zámerne nie), dvojskok a wall jump, mobil a gamepad, menu s nastaveniami a ich ukladanie,
verejné nasadenie.
