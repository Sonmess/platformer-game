# Backlog

Nápady a úlohy mimo aktuálneho míľnika. Formát: `- [ ] názov — krátky popis (zdroj/dátum)`

## Hotové v M2 (pozri `docs/gameplan.md`)

- Titulná obrazovka, pauza, hudba (jednoduchá slučka)
- Nepriatelia — namiesto stompu ich mačka vystraší mňauknutím
- Pohyblivé a prepadávacie plošiny, predĺžený level

## Hotové v M3 (pozri `docs/gameplan.md`)

- Animácia smrti a férový respawn, 3 životy + klbko vlny, pierka (1/5/10 bodov), útok pazúrikmi, hadík s jedom,
  šplhanie po lianach a kmeňoch, úprava levelu
- Úvodná obrazovka: ovládanie doplnené o pazúry a šplhanie, „čerešne“ → „pierka“

## Hotové po M3

- Vlastné dlaždice terénu namiesto hnedej podlahy (ADR 0009, 2026-11-20)
- Prepadávacie plošiny s vlastným vzhľadom: staré drevené dosky s povrazmi (popraskaná tráva a červenkastá skala
  vygenerované pre ďalšie levely) (2026-11-20)
- S klbkom siahnu pazúriky ďalej (+10 px); checkpoint sa aktivuje aj pri preskočení (spúšťač 10 dlaždíc nad ohniskom);
  pierka pridávajú životy aj nad štartovné 3, najviac 9 (2026-11-20)

## Hotové v M4 (pozri `docs/gameplan.md`)

- Level 2 „Jaskyňa“ s vlastným terénom, pozadím a hudbou, padajúce stalaktity, levely ako dáta, lineárny postup
  s uloženým odomknutím a výberom levelu (ADR 0010, 2026-11-20)
- Doladenie jaskyne: východ s mesačným svetlom, tajná miestnosť so zlatou rybičkou, dvaja ježkovia pred východom,
  víťazná znelka ako mňaukanie; prvý checkpoint a prvé klbko odstránené (2026-11-20)
- [ ] Korene v jaskyni s vlastným vzhľadom (zatiaľ vyzerajú ako zelené liany) (2026-11-20)
- [x] Úvodná obrazovka: riadok „cieľ“ spomína len jaskyňu na konci lesa (2026-11-20) — v M7 kroku 7: „priveď mačku domov“

## Naplánované v M5 (pozri `docs/gameplan.md`)

- Level 3 „Les za súmraku“: prefarbený les s vlastnou oblohou (mesiac, hviezdy), tmavší terén, večerná hudba, netopier,
  zlatá rybička v tajnej miestnosti (ADR 0011, 2026-11-20)

## Hotové v M6 (pozri `docs/gameplan.md`)

- Level 4 „Plavba po rieke“: pseudo-3D pohľad za mačkou, kormidlovanie a skok, kamene, kmene, pierka a klbko na vode,
  bobry, víry a prúdy, vodopád v polovici (potom rýchlejšie), odrazenie od móla na začiatku, pristátie pri móle
  (ADR 0012, 2026-11-26)
- Živé brehy: hustý les, ježkovia, bobry a srnky pri vode, sovy, svetlušky; blikajúci lampáš na lodičke (2026-11-26)

## Hotové v M7 (pozri `docs/gameplan.md`)

- Level 5 „Svitanie“: postupujúce svitanie, mólo s lodičkou, balvan rozbitý pazúrikmi so zlatou rybičkou, súboj so
  sovou (boss) s vlastnou hudbou, chalúpka a záverečná scéna „Mačka je doma!“ (ADR 0013, 2026-11-26). Sovy strážkyne
  a skrývanie v kríkoch boli po playteste zrušené (2026-11-26)
- Koniec hry: chalúpka a „Mačka je doma!“ namiesto „Hra dokončená!“ (2026-11-26)
- Stena rozbitá pazúrikmi ako ďalší spôsob skrytia tajnej miestnosti (balvan v leveli 5, 2026-11-26)
- Hudba pre úvodnú obrazovku („Cesta domov“: téma hry, smutnejšia — mačka hľadá domov; `title.wav`) a pre záverečnú
  obrazovku („Ranné slnko“: hrejivá úľava; `ending.wav`), obe z `tools/music.mjs`, vybrané z návrhov (2026-12-04)

## Hotové v M8 (pozri `docs/gameplan.md`)

- Úvodná obrazovka: menu s obrazovkami Ovládanie a Nastavenia (hlasitosť hudby a zvukov zvlášť, vymazanie postupu),
  pozadie prelínajúce sa cez plošinové levely (ADR 0014, 2026-12-04)
- Čitateľné číslice: vlastné 0–9 k písmu Pixelify Sans (5 nevyzerá ako S, 0 ako O, 2 ako Z) (2026-12-04)

## Naplánované v M9 (pozri `docs/gameplan.md`)

- Hra na mobile (dotykové tlačidlá, menu ťukaním, len na šírku) a príprava na verejný hosting (ADR 0015, 2026-12-04)

## Chyby

- [x] **Návrat na úvod otvorí Nastavenia namiesto menu** (nahlásené 2026-12-04, opravené 2026-12-05): keď počas hrania alebo po dokončení
  levelu stlačím Esc, prípadne v pauze Q, hra ma nevráti do hlavného menu úvodnej obrazovky, ale rovno do Nastavení.
  Pravdepodobná príčina: od M9/M10 sa úvod po prepnutí dotykového ovládania alebo jazyka reštartuje s údajom
  `settingsRow` (`Title.init`), a keď ho potom iné scény spustia bez údajov (`scene.start('Title')`), Phaser mu
  nechá staré údaje z reštartu. Oprava: spúšťať úvod vždy s prázdnymi údajmi (alebo údaj po použití zahodiť) + e2e test
  (prepnúť jazyk v Nastaveniach → hrať → Esc / pauza Q → hlavné menu).
  Oprava: príčina potvrdená (Phaser `Systems.start` prepíše údaje scény len vtedy, keď nejaké dostane); `Title.init` po
  prečítaní `settingsRow` údaje zahodí (`this.sys.settings.data = {}`). Test v `title.spec.ts` (jazyk aj dotykové
  ovládanie → level → pauza Q aj výsledky Esc → hlavné menu na „Hrať“).

## Ďalšie míľniky

- [x] *(hotové v M12, ADR 0018, 2026-12-05)* **Príbehová linka** — scény medzi levelmi a scénky v leveloch: mačka naháňa modrého vtáčika, sova ju v leveli 1 vyženie do jaskyne, epilóg doma; ostáva playtest (čítanie textov, tempo) (2026-12-05)
- [x] *(hotové v M12 kroku 9, 2026-12-05)* Príbehové semienka pre levely 3–5 — východ z jaskyne s vtáčikom (level 3), vtáčik na lodičke (koniec levelu 3), „Cítim vôňu domova“ na móle (level 5)
- [x] *(hotové v M13, ADR 0019, 2026-12-06)* **Útek pred medveďom** — nový level 3 medzi jaskyňou a lesom za
  súmraku: medveď sa v jaskyni zobudí a mačka pred ním uteká k hráčovi (pseudo-3D), na konci preskočí priepasť
- [x] ~~Hrateľná naháňačka so sovou namiesto skriptovanej scénky na konci levelu 1~~ — zrušené 2026-12-05: sovy do
  jaskyne nepatria, útek bude pred medveďom (M13); scénka so sovou ostáva skriptovaná
- [ ] Vtáčik z príbehu sa mihne aj v leveloch (napr. odletí z cieľa levelu) — po M12
- [x] *(hotové v M14, ADR 0020, 2026-12-06)* **Nočný level so svetluškami** — tma, svetlušky ako svetlo a cesta (nadväzuje na „svetlušky a tma“) (2026-12-04) — ako „Noc v hustom lese“, level 5 medzi súmrakom a plavbou
- [ ] *(schválené ako M15, ADR 0021, 2026-12-06: level 7 `hill`, svitanie bude ôsme)* **Výstup do kopca** — nový predposledný level medzi plavbou a svitaním, viac vertikálny: mačka
  stúpa hore do kopca. Začína tým, že mačka vyskočí z lodičky a ide ďalej za modrým vtáčikom. Denná doba: **úsvit** —
  noc ešte neskončila, len prvé svetlo (svitanie s vychádzajúcim slnkom ostáva poslednému levelu). Počas levelu na
  mačku **útočí z diaľky sova**: nebojuje sa s ňou, je to prekážka, ktorá level oživí; vysporiadame sa s ňou až
  v poslednom leveli v súboji (boss). Pozor z M7: sovy strážkyne boli po playteste zrušené, lebo mačku, ktorá stále
  beží, nikdy netrafili — útok sovy musí byť pre bežiacu aj šplhajúcu mačku skutočná hrozba (mieri, kam mačka dobehne,
  varovanie pred útokom, úkryty pod rímsami). Na rozhodnutie pri návrhu míľnika: svitanie dnes začína na móle, kde
  lodička pristane (`exit-jetty.png`, scénka `jetty-home`), takže jeho začiatok sa posunie na vrch kopca; nadväzuje na
  „vietor“ a „gejzír“ nižšie a na pripravené štýly terénu. Limit sťahovania (6 MB) s ním počíta (2026-12-06)
- [x] **Útek pred zverou** — level z inej perspektívy: mačka uteká smerom „do obrazovky“ / k hráčovi, za ňou vlk
  alebo medveď; uhýbanie doľava a doprava, preskakovanie prekážok (2026-12-04) — ako M13 (medveď, ADR 0019)
- Rozhodnutie: boss iba jeden, na konci hry (sova) — viac bossov by ho znehodnotilo (2026-12-04)
- [ ] Ďalšie levely; terén môže použiť pripravené štýly „kamenné murivo“ a „vrstvená skala“ z `tools/tiles.mjs`
  a prepadávacie plošiny „popraskaná tráva“ / „červenkastá skala“ (2026-11-05, upravené 2026-11-20)
- [ ] Prvky „vietor“ a „gejzír“ pre ďalšie levely („svetlušky a tma“ → nočný level vyššie) (2026-11-20) — vietor je
  navrhnutý v M15 (hrebeň kopca), gejzír ostáva
- [ ] Zlaté rybičky aj v leveli 1 a 2 (2026-11-20)

## Neskôr

- [ ] **Doladenie detailov úrovní** po dokončení celej hry: prejsť levely 1–5 (aj súboj so sovou) jeden po druhom a vyladiť obtiažnosť,
  rozmiestnenie a drobnosti (playtest 2026-11-25) (2026-11-25)

- [ ] Obchodník (v niektorom leveli): mačka vymení nájdené poklady (zlaté rybičky) za kozmetiku (2026-11-20)
- [ ] Ďalšie spôsoby skrytia tajných miestností: vchod nad stropom cez koreň (2026-11-20)

- [ ] Doladiť plynulosť vodorovnej pohyblivej plošiny — po oprave v kroku 7 M2 ostalo jemné chvenie
  (fyzika beží po 60 Hz krokoch bez interpolácie, kamera sa hýbe inak ako plošina) (2026-11-19)
- [ ] Rieka so zákrutami a zmenou rýchlosti (plavba v M6 je zatiaľ rovná) (2026-11-24)
- [ ] Dvojskok / wall jump — rozšírenie pohybu
- [ ] Gamepad (dotykové ovládanie je v M9)
- [ ] Obtiažnosť v nastaveniach (napríklad viac životov na začiatku) — menu z M8 ju ľahko pojme (2026-12-04)
- [ ] Adaptívna hudba
- [ ] Nastavenia: reduce motion (hlasitosť a ukladanie nastavení sú hotové v M8)
- [x] Verejné nasadenie — Vercel, https://lost-cat-game.vercel.app/ (M9); itch.io neskôr podľa návodu v README
- [ ] Playtest M9 na skutočnom telefóne (veľkosť a poloha tlačidiel, celá obrazovka, iPhone „Pridať na plochu“)
- [ ] Playtest M11: zvuk a hudba po prekódovaní (kvalita, švy slučiek, hlavne na iPhone, kde sa hrá MP3)
- [ ] Playtest M10 v angličtine (znenie textov, či sa všetko zmestí aj na telefóne, prepínanie SK | EN)
- [x] *(hotové v M11, ADR 0017)* Menší build: hudbu a zvuky z WAV prekódovať do OGG/MP3 (build má ~13 MB, väčšinu tvorí hudba) — rýchlejšie načítanie na mobile.
- [x] *(hotové 2026-12-05)* Vlastné veľké „Z“ do písma `LostCatDigits` (ako číslice, nakreslené v `tools/digits.mjs` a pridané do `unicodeRange`): v Pixelify vyzerá ako 2 — napr. „Luis Zuno“ v titulkoch číta ako „2uno“; potom by sa dali vrátiť aj slová ako „Znova“ a veľké Z v menu (teraz sú riadky malými písmenami). (pripomenuté 2026-12-04)
