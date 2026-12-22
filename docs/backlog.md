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
- [x] Korene v jaskyni s vlastným vzhľadom (zatiaľ vyzerajú ako zelené liany) (2026-11-20; hotové 2026-12-18, pozri nižšie)
- [x] L3 nový vzhľad koreňov a medveďa (2026-12-18): z návrhov (korene A–D, medveď A–C, makety v tuneli) vybraté korene
  A „oblúky“ (zauzlené korene vyrastajú z dna v oblúkoch) a D „machový koreň so svietiacimi hubami“; striedajú sa
  (vlastnosť `look` v trase, `tools/bear-route.mjs`). Medveď je mohutný hnedý grizly s hrbom, hlavou nízko medzi plecami
  a tromi jazvami od pazúrov cez ľavé oko (z návrhu C); obrázky 80×64 (beh, rev, spánok, prebudenie, šmýkanie) kreslené
  o tretinu väčšie (`CHASE.ART.BEAR.DRAW_SCALE`), v bežnom odstupe zaberá asi polovicu výšky tunela. V brlohu sa mačka
  zakráda bližšie pri stene (x 92 namiesto 64), aby ju ležiaci medveď nezakryl.
- [x] L3 kamienky prekreslené (2026-12-18): päť samostatných okrúhlych kameňov s medzerami a tieňom (sivý pás pôsobil ako
  tretí druh koreňa).
- [x] L3 netopiere na koreňoch a mňau v úteku (2026-12-18, nápad hráča): na 5 z 9 koreňov sedia netopiere; kým sedia,
  koreň sa nedá preskočiť (skok do nich = zakopnutie). Mňau (X, tlačidlo s mačkou, pásik v HUD) ich na ~1 s dopredu
  vyplaší, odletia ponad mačku a medveďa a koreň sa potom preskočí ako každý iný. Prvé korene úseku B ostali bez
  netopierov (najprv sa naučí skok). Ladenie v `CHASE.ROOT_BATS`; overiť hraním, či je dosah a čas mňauknutia férový.
- [x] L3 medveď chytí podľa obtiažnosti (2026-12-18): predtým chytil len pri dvoch zakopnutiach do ~1 s, teraz ľahká
  3, normálna 2, ťažká 1 zakopnutie za sebou (`CHASE.BEAR.STUMBLES_TO_CATCH`). „Za sebou“ = spolu menej ako ~10 s
  čistého behu medzi nimi (`FORGIVE_S` / 2); mačka sa od medveďa vzďaľuje pomaly. Obtiažnosť sa číta pri každom
  zakopnutí (zmena v pauze platí hneď). Overené hraním (2026-12-18).
- [x] L3 rad puklín na konci úseku C (2026-12-18): náročnejšia pasáž po zrútení stropu, desať skokov za sebou
  (pukliny, koreň a kamienky cez celý tunel, nedajú sa obísť) s odstupom ~0,6 s, kým sa beh zrýchľuje (prvá verzia
  s 0,75–0,9 s bola podľa hráča priľahká). Skok sa počas letu nedá stlačiť dopredu, takže treba trafiť rytmus (okno na
  odraz ~0,35 s). Pierka nad tromi z nich. Upravuje sa v `tools/bear-route.mjs` (sekcia 3).
- [x] L3 dvojnásobok padajúcich stalaktitov (2026-12-18): v úseku D 22 namiesto 10, najprv po jednom, potom dvojice,
  medzi ktorými alebo vedľa ktorých ostane jeden voľný pruh.
- [x] L3 kratší level (2026-12-18): úseky A a B skrátené (22,5 s a 24 s namiesto 30 s), samotný beh ~1:47 namiesto
  2:00 (s úvodom v brlohu bol ~2:30). Na konci úseku B rad troch koreňov ~0,6 s za sebou (predzvesť radu puklín).
  Netopiere sedia na 4 z 11 koreňov.
- [x] L7 dvakrát dlhší kopec, sova na strome a vrany (2026-12-18): prvý checkpoint (st. 45) odstránený. Na suchom strome
  (st. 50) čaká sova; keď mačka doskočí na svah (st. 44–46), scéna: „To si zase ty? Teraz mi už neujdeš!“ a sova odletí
  hore kopcom, odvtedy mačku prenasleduje. Dva nové úseky, kde má sova šancu mačku chytiť (dlhé otvorené plošiny, smreky
  na schovanie): za čistinkou st. 65–109 (dlhý beh pod vranou, jama, smrek s checkpointom 85, jama so zvislou vranou,
  smrek, k úpätiu skalnej steny) a náhorná lúka za sutinou st. 159–198 (vrana nad behom, jama so zvislou vranou, smrek
  s checkpointom 180, jama, vrana nad posledným behom). Päť vrán (tri vodorovne, dve zvislo). Mapa má 234 stĺpcov
  namiesto 150; jamy sú tri stĺpce široké a z každej sa dá vyskočiť. Robot prejde level za ~1:40; bežnému hráčovi by mal
  trvať ~2 minúty, overiť hraním.
- [x] L7 dlhší úsek E a nový koniec (2026-12-18): za hrebeňom s bodcami ešte roklina (st. 227–235) a z nej hore na vrchol
  po liane vo vetre. Nová mechanika: silný poryv vetra mačku z liany strhne (z kmeňa nie), takže na lianu treba liezť,
  keď je bezvetrie. Pád skončí na dne rokliny, nie v bodcoch. Na vrchole už nie je sova ani jej reč: mačka dôjde k tabuli,
  vtáčik priletí a sadne na ňu, mačka prečíta „Tadiaľto domov.“, vtáčik odletí dolu z kopca a mačka ide za ním do cieľa
  (prepojenie s L8). Vtáčik z lúky (st. 155) už neletí na vrchol, ale odletí sám. Sova útočí aj v úseku C (st. 124–155,
  podľa playtestu tam chýbala); kryt dávajú rímsy nad hlavou. Mapa má 250 stĺpcov.
- [x] L7 záver spojený so sánkovačkou (2026-12-18): za suchým stromom na vrchole leží starý sneh a stojí stará drevená
  tabuľa (tá istá, pri ktorej začína level 8). Scénu na vrchole neskôr prerobil záznam vyššie (vtáčik na tabuli,
  „Tadiaľto domov.“).
- [x] L7 menej checkpointov, vietor trikrát, bodce (2026-12-18): odstránené checkpointy na st. 115 (úpätie skalnej steny)
  a 180 (náhorná lúka); ostali 85, 122, 157, 210 (úseky A–E). Vietor (proti mačke) aj nad jamou na dlhom behu (st. 72–82)
  a nad druhou jamou náhornej lúky (st. 183–196); na hrebeni (st. 212–228) sú na dne oboch jám bodce z levelu 1, pád je
  smrteľný.
- [x] L7 posledná replika úvodu (2026-12-18): namiesto „Taký vysoký kopec… a niekde tam húka sova.“ mačka povie dve
  repliky „Taký vysoký kopec… to neveští nič dobré.“ a „Musím sa mať na pozore.“ (v jednej by sa do okna nezmestili).
- [x] L7 jama v úseku C a útok sovy (2026-12-22, playtest; verzia 2.3.0): dve červené padajúce plošiny nad jamou (st. 131–134) zmizli.
  Kto cez ne prepadol, z jamy sa nedostal (druhá strana o 5 riadkov vyššie, plošiny sa vrátili nad ním). Jama je teraz
  široká 3 stĺpce (st. 132–134) ako ostatné, na dne má bodce (pád = smrť), skáče sa z vrchu steny (riadok 27) na sutinu
  (riadok 25); rímsa nad miestom odrazu je o riadok vyššie (riadok 22, predtým mačka narazila hlavou). Dve pierka sú nad
  jamou v oblúku skoku, súčet bodov ostal 102. Sova už nezmizne: útočí ako sova v súboji na L9. Najprv si vyberie
  stranu (zozadu, inak spredu; mačku v úkryte z oboch strán vôbec nenapadne, len krúži), zahúka a vyletí hore za okraj
  obrazovky. Tam čaká nad miestom, odkiaľ priletí: šípka s očami sovy (väčšie, na svetlom kruhu, aby boli vidieť aj na
  mobile) ukazuje priamo na ňu a na zemi je značka. Potom sa značka rozbliká a sova preletí cez ňu. Strana sa počas útoku
  nemení. Ak mačka medzitým vbehne pod smrek alebo rímsu, sova to vzdá a odletí (šípka ju sleduje, kým nezmizne). Mňau ju
  odplaší ako predtým (od chvíle, keď vzlietne, až kým sa nespustí).
- [x] L9 pomalší prelet sovy v súboji (2026-12-22, playtest; verzia 2.3.0): na mobile sa nedalo zareagovať. Zamknutá
  značka svieti dlhšie (`OWL_BOSS.SWOOP.LOCK_MS` 400 → 650 ms) a sova letí ten istý oblúk pomalšie (`SWOOP_MS` 700 →
  1100 ms): od zamknutia po sovu nad značkou 1,2 s (predtým 0,75 s).
- [x] L6 príbeh pred plavbou (2026-12-18): veta „Pri jazere čakala lodička. Vtáčik si na ňu sadol, akoby ju volal.“
  (to už ukáže koniec levelu 5) nahradená vetou „Aj keď sa mačka vody bála, vydala sa na cestu po rieke.“
- [x] L5 nový portrét svetlušky (2026-12-18): tvár s veľkými očami, líčkami a ústami pôsobila príliš detsky. Z troch
  návrhov (svetlo s krídlami bez tváre, chrobák z profilu, duch svetla) vybratý duch svetla: svetelná postavička bez úst,
  len dve malé tmavé oči, úzke priesvitné krídla, svetlo v spodnej časti tela. Keď hovorí, namiesto úst pulzuje žiara.
  Kreslí sa v `tools/night.mjs` (`fireflyPortrait`).
- [x] L5-C pierka na rímsach (2026-12-18): pierka na dvoch rímsach nad jamou presunuté zo st. 133 na 134 a zo st. 136 na
  137 (na vzdialenejší okraj rímsy). Level má stále 99 bodov za pierka.
- [x] L5-E hubová cesta (2026-12-12): nová sekcia s táborákom (st. 178), 36 nových stĺpcov (od st. 177): jama 183–208
  cez kamene s hubami (okraje svietia v tme) a dva páry padajúcich dosiek (bez okrajov, ukáže ich len svetlo). Keď mačka
  počká na kraji, svetluška preletí cestu a zapáli huby na kameňoch. Na konci druhý dutý strom so zlatou rybkou
  (`night:1`). Močiar je teraz sekcia F (od st. 214).
- [x] L5-F rybník s ropuchami (2026-12-12): nová sekcia s táborákom (st. 213), 36 nových stĺpcov (od st. 212): rybník
  217–243, plť k pníku (228–229, na ňom ropucha), druhá plť k brehu (ropucha na st. 245), nad ňou druhý roj moľov. Plte majú
  rôzne dlhé dráhy, takže sa pri pníku stretávajú v rôznych časoch; v tme po jazyku ropuchy ďalšiu plť skoro nevidno.
  Po hubovej ceste je rybník sekcia G (st. 249–285) a kopec s jazerom H (od st. 286).
- [x] L5-C pavúčí kmeň (2026-12-12): za pavúkmi nad jamami 28 nových stĺpcov (od st. 114, v `tools/night-map.mjs`):
  kmeň (st. 117) na prvý stupeň skalnej steny (st. 119–124, r. 10), liana (st. 124) na druhý (st. 125–131, r. 5, dve huby),
  nad každým lezením pavúk (117,5 / 124,5), ktorý sa spustí po celej dráhe lezenia: vylákať ho, ustúpiť, mňauknúť, keď je
  dole, a vyliezť, kým je vyľakaný. Zostup cez dve rímsy nad jamou 132–139. Zvyšok levelu sa posunul o 28 stĺpcov.
- [x] L4-D netopiere pod nízkym stropom (2026-12-12): pred vtáčikom 34 nových stĺpcov (od st. 276): táborák na st. 277,
  nízky zelený strop (st. 281–305, r. 8–9) s tromi netopiermi (284,5 / 291,5 / 298,5) a dvaja ježkovia medzi nimi
  (286–290, 293–298). Mňauknutie sa nabíja príliš pomaly na všetkých: mňauknúť, zabrzdiť pri pískaní, ustúpiť pred ježkom.
- [x] L4-B výťah za súmraku (2026-12-12): za hadom 32 nových stĺpcov (od st. 123): jama 126–150, výťah (st. 127–129) z
  podlahy hore na r. 6, cez jeho dráhu lieta vrana (st. 124–132, r. 10; mňauknúť otočený k nej alebo načasovať jazdu),
  hore rímsa 131–140 s ježkom (strieborné pierko nad ním), dve padajúce plošiny dolu (143–144 r. 9, 147–148 r. 12).
  Zvyšok levelu sa posunul o 32 stĺpcov.
- [x] L4-C koniec (2026-12-12): dve modré pierka pri vtáčikovi (st. 246–247, r. 13) odstránené, scéna bird-woods sa
  niekedy spustila skôr, než ich mačka zobrala.
- [x] Skok z liany / kmeňa (2026-12-12, playtest): medzerník bez šípky už mačku nepustí, ale odrazí ju tým smerom, kam
  sa pozerá; pustiť sa = šípka dole + medzerník.
- [x] L4-C horná cesta nad veľkou jamou (2026-12-12): klbko zo st. 166 presunuté na st. 192 namiesto táboráka; za ním
  40 nových stĺpcov: vysoký strom (st. 197) s vranou, ktorá lieta cez neho (st. 194–200, r. 9), veľká jama 199–227, liana
  na st. 202, dve padajúce plošiny (206–207, 211–212, r. 7), plošina 216–222 (r. 8, strieborné pierko) pod netopierom
  (st. 220,5), zoskok na druhý breh (228+). Zvyšok levelu sa posunul o 40 stĺpcov.
- [x] L4-A / L4-B (2026-12-12): pod blokom s netopierom a ježkom už nie sú pierka (st. 41 a 45, r. 14), hráč sa sústredí
  len na prekážku; táborák na st. 128 zrušený (L4-B = močiar a kopec, st. 88–163).
- [x] L4-A pierka na bloku (2026-12-12): dve strieborné pierka na bloku (st. 42, 44), k nim zo stromu (st. 70) tri
  plošiny vo vzduchu (63–65 r. 7, 56–58 r. 8, 49–51 r. 9) s modrým pierkom na každej; táborák na st. 54 zrušený (L4-A
  siaha po st. 87).
- [x] L4-A netopier nad ježkom (2026-12-12): pred prvým táborákom 20 nových stĺpcov (st. 33–52): hrubý blok nad st.
  40–46 (riadky 10–12, nedá sa naň vyskočiť ani pod ním preskočiť ježka), pod ním netopier (st. 43,5) a pod netopierom
  hliadkuje ježko; jedno mňauknutie vyľaká oboch. Všetko ďalej v leveli sa posunulo o 20 stĺpcov.
- [x] L4-A netopiere (2026-12-12): netopier mieri tam, kam mačka beží (`BAT.LEAD`), takže kto len uteká vpred, dostane
  zásah; prejde ten, kto pri pískaní zabrzdí alebo mňaukne (netopier počuje mňauknutie dookola). Rímsa nad prvým
  netopierom v L4 je o dlaždicu vyššie (nedá sa na ňu vyskočiť ani ju preskočiť), strieborné pierko je pod netopierom.
- [x] L2-C netopiere (2026-12-11): nový úsek za hadom (40 stĺpcov na st. 98, nový checkpoint): jeden netopier pod
  previsom na zoznámenie, potom nízka chodba s netopierom, jamou a dvojicou netopierov. Netopiere v lese za súmraku ešte
  treba premyslieť (už nie sú prvé).
- [x] L2-D zával (2026-12-11): za táborákom na st. 138 skalná stena od stropu s nízkym priechodom, ktorý upcháva balvan
  (jaskynná podoba, `look` 'cave'); tri údery pazúrmi, inak sa ďalej nedá. Za ním tri modré pierka.
- [x] L2-E druhý balvan (2026-12-11): v kvapľovej chodbe na st. 217 (namiesto pierka) pod skalným pilierom; tesne pred ním
  visí kvapeľ, takže treba najprv nechať kvapeľ spadnúť a až potom balvan rozbiť.
- [x] L2-F medvedie stopy (2026-12-11): pred tunelom škrabance od pazúrov na stene, ohryzené kosti, chumáč srsti na
  kameni a dovlečené konáre; z tunela sa ozýva tiché chrápanie, bližšie hlasnejšie. Mačka to nekomentuje (len world building).
- [x] L2-D kvapľová sieň (2026-12-11): nový úsek za netopiermi (36 stĺpcov na st. 138, nový checkpoint): kvaple v
  nerovnakých rozostupoch nad zemou, potom pohyblivá plošina cez jamu pod ďalšími kvapľmi (aj dvojica tesne za sebou);
  plošina nesie mačku pod ne, treba uhýbať na plošine. Ďalšie úseky sa posunuli (zával E, had F, východ G).
- [x] L2 a vtáčik (2026-12-11): po zjazde mačka povie „Uf, to bolo o mačací chlp.“ a „Kde je ten nezbedný vták?“; na
  konci levelu čaká vtáčik pri tmavom tuneli, začviriká a vletí doň, mačka zavolá „Počkaj! Kam letíš?“ a vbehne za ním.
- [x] Hrozivejšia sova (2026-12-11): z troch návrhov (výr, tieň, plamienka) vybraný **výr** — tmavé pruhované perie,
  rožky ako rohy, zamračené obočie nad oranžovými očami, tmavý hák zobáka, čierne pazúry; väčšie snímky (32×32 namiesto
  24×24) pre všetky sovy z `tools/dawn.mjs` (strom v leveli 1, boss, kopec), nový portrét v rozhovoroch a oči pri šípke na
  okraji. Sovy na rieke (pozadie, `tools/river.mjs`) ostali pôvodné. Ostáva playtest.
- [x] Úvodná obrazovka: riadok „cieľ“ spomína len jaskyňu na konci lesa (2026-11-20) — v M7 kroku 7: „priveď mačku domov“

## Hotové v M5 (pozri `docs/gameplan.md`)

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

## Hotové v M9 (pozri `docs/gameplan.md`)

- Hra na mobile (dotykové tlačidlá, menu ťukaním, len na šírku) a príprava na verejný hosting (ADR 0015, 2026-12-04)

## Hotové po M15

- Pomôcky na ladenie levelov (2026-12-09): úseky od checkpointu po checkpoint (L1-A, L1-B …) a stĺpce, štart pri
  checkpointe `?play=<id>&at=C`, prekrytie v hre na klávese G (úsek, stĺpec, riadok, pravítko, hranice úsekov, dlaždica pod
  myšou) a prehľadové mapy `node tools/level-maps.mjs` → `tools/out/maps/` (README „Ladenie levelov“)
- Pauza ako menu (2026-12-12): Pokračovať · Ovládanie · Nastavenia · Úvodná obrazovka (šípky + Enter, Esc/P pokračuje
  a z obrazovky sa vráti do menu, Q odíde, M stlmí; na dotykovej obrazovke tlačidlá). Ovládanie podľa druhu levelu
  (plošinovka, lodička, útek pred medveďom), Nastavenia = hudba, zvuky a dotykové ovládanie (zmena platí hneď a uloží
  sa). Obrazovky Ovládanie a Nastavenia kreslí ten istý kód ako úvod (`src/systems/MenuScreens.ts`).
- Celá obrazovka na iPhone (2026-12-13): žiadny prehliadač na iPhone nevie dať stránku na celú obrazovku (Apple to dovolí
  len iPadu), jediná cesta je hra pridaná na plochu. Hráč na iPhone v prehliadači dostane na úvode kartičku „Hraj na celú
  obrazovku“ (Zdieľať → Pridať na plochu), kým ju nezavrie; v aplikácii z plochy, na Androide a na počítači sa neukáže.
  Stavový riadok `black-translucent` (hra z plochy siaha až po okraje, výrez a domovskú lištu obchádza okraj podľa
  bezpečnej oblasti). Návod na test pre kamaráta s iPhonom: `docs/test-iphone.md`. Pre Android ikony 192 a 512 px
  (aj „maskable“ pre okrúhlu ikonu) v manifeste: bez nich Chrome hru nenainštaluje ako aplikáciu, len pridá skratku.
  Test na skutočnom iPhone z plochy (2026-12-18): hra na celú šírku, zvuk aj ovládanie v poriadku.
- Výzva na inštaláciu na Androide (2026-12-18): keď Chrome (aj Edge, Samsung Internet) ohlási, že sa hra dá nainštalovať,
  dostane hráč s dotykovou obrazovkou na úvode kartičku „Nainštaluj si hru“ s tlačidlami „Inštalovať“ (otvorí okno
  prehliadača na inštaláciu) a „Teraz nie“; po zatvorení sa už neukáže. Vo Firefoxe na Androide sa neukáže (inštaláciu
  neohlasuje), na počítači tiež nie.
- Logo na úvodnej obrazovke (2026-12-15): hra sa po slovensky volá **Zatúlaná mačka**, po anglicky ostáva **Lost Cat**.
  Namiesto nápisu je logo podľa jazyka — dve slová z hranatých pixelových písmen (malé modré „ZATÚLANÁ“ / „LOST“ nad
  veľkým „MAČKA“ / „CAT“ od sivej farby mačky k bielej — do 2026-12-16 zlatým), na prvom písmene sedí modrý vtáčik, na poslednom mačka s chvostom dolu po písmene
  a pozerajú na seba; mačka žmurká, pri čvirikaní mykne chvostom a mňaukne naspäť, neskôr si olizuje labku; vtáčik
  žmurká a poskočí (slučka 9,6 s, 2026-12-16). Kreslí ho `node tools/logo.mjs`. Menu je o 10 px nižšie.
- Nový názov aj inde (2026-12-15): po slovensky aj `NAME` v textoch, názov karty prehliadača (`pageTitle`) a prvý riadok
  titulkov na konci (od 2026-12-18 je namiesto neho logo). Kartička „Hraj na celú obrazovku“ na iPhone už nemenuje ikonu („z jej ikony na ploche“), lebo ikona
  na ploche má meno z `index.html` (`apple-mobile-web-app-title`), a to je vo všetkých jazykoch Lost Cat.
- Meno ikony na ploche ostáva vo všetkých jazykoch „Lost Cat“ (`index.html`, manifest; rozhodnutie 2026-12-18). Dalo by sa
  meniť `apple-mobile-web-app-title` za behu v `syncPage()`, ale treba by bolo overiť na iPhone, či ho Safari pri
  „Pridať na plochu“ číta až vtedy; „Zatúlaná mačka“ (14 znakov) iOS pod ikonou asi skráti.
- README (2026-12-18): slovenské časti hovoria o hre „Zatúlaná mačka“ („Lost Cat“ ostáva v anglickej časti); opravené
  počty obrazoviek a checkpointov levelov, pribudlo logo, menu pauzy, karta pre iPhone a výzva na inštaláciu na Androide
  a nasadenie na Vercel.
- Obrázok odkazu a propagačné obrázky s novým logom (2026-12-18): `og-image.png` a `promo/` ukazujú začiatok lesa
  za súmraku (level 4: ústie jaskyne, mesiac) s anglickým logom — písmená, mačka a vtáčik ako na úvode — nad podnadpisom; predtým koniec jaskyne s nápisom
  písmom (ten východ pod mesiacom už v hre nie je).
- Ikona stránky (`favicon`, ikona na ploche) ostáva hlávka mačky na tmavomodrej dlaždici (rozhodnutie 2026-12-18):
  meno hry v malej ikone netreba. Zvažované boli tri návrhy zo sveta loga (A: mačka z loga s vtáčikom na chrbte,
  B: hlávka s vtáčikom na uchu, C: labka s modrým pierkom).
- Vtáčik na logo priletí (2026-12-18): na prvej úvodnej obrazovke od načítania stránky ešte nesedí, po chvíli priletí
  zľava zhora a pristane; slučka mačky a vtáčika začína až potom. Pri ďalšej úvodnej obrazovke (zmena jazyka, návrat
  z levelu) už sedí.
- Logo na konci hry (2026-12-18): keď sa na obrazovke „Mačka je doma!“ namiesto súhrnu ukážu titulky, nadpis zmizne,
  na jeho miesto sa vynorí logo, priletí naň vtáčik a ožijú ako na úvode; titulky pod ním (meno hry v nich už nie je).
- [x] Jazyk v nastaveniach pauzy (2026-12-12, hotové 2026-12-18): riadok „jazyk / language“ v Nastaveniach pauzy.
  Pauza sa nakreslí znova na tom riadku a udalosť `language:change` prepíše HUD (nápis mňau) a tlačidlo „Preskočiť“;
  level pod pauzou ostane, ako bol (poloha, životy, pierka, čas). Názov levelu ani nápovedy sa v leveli nezobrazujú
  (len na výsledkoch, ktoré sa kreslia až potom). Replika scénky, ktorá sa práve píše, dobehne v starom jazyku, ďalšia
  už je v novom (pauza uprostred scénky ide len otočením telefónu na výšku).
- [x] Obtiažnosť (2026-12-18): Nastavenia na úvode aj v pauze, ľahká 5 životov · normálna 3 · ťažká 1. Platí pri novej
  hre a pri opakovaní po prehre (v pauze teda od ďalšej z nich: životy rozohranej hry ostanú, pod riadkom to píše).
  Životy navyše za pierka (každých 50 bodov, najviac 9) ako doteraz. Pri štarte hry sa nevyberá; ukáže sa len v závere
  hry („Obtiažnosť: ľahká“ — najľahšia, na akú sa cesta hrala).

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
- [x] Vtáčik z príbehu sa mihne aj v leveloch (napr. odletí z cieľa levelu) — po M12 — hotové v M12 kroku 9, M14 a M15
  (vtáčik na bidielkach v leveli za súmraku, v noci a na kopci, odlieta pred mačkou)
- [x] *(hotové v M14, ADR 0020, 2026-12-06)* **Nočný level so svetluškami** — tma, svetlušky ako svetlo a cesta (nadväzuje na „svetlušky a tma“) (2026-12-04) — ako „Noc v hustom lese“, level 5 medzi súmrakom a plavbou
- [x] *(hotové v M15, ADR 0021, 2026-12-08: level 7 `hill`, svitanie je ôsme)* **Výstup do kopca** — nový predposledný level medzi plavbou a svitaním, viac vertikálny: mačka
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
- [ ] Ďalšie levely; terén môže použiť pripravený štýl „kamenné murivo“ z `tools/tiles.mjs` a prepadávacie plošiny
  „popraskaná tráva“ (2026-11-05, upravené 2026-11-20; „vrstvenú skalu“ a „červenkastú skalu“ použil kopec v M15) —
  zatiaľ deväť levelov stačí (2026-12-19)
- ~~Prvky „vietor“ a „gejzír“ pre ďalšie levely (2026-11-20)~~ — vietor je hotový v M15 (hrebeň kopca), gejzír nie je
  v pláne (rozhodnutie 2026-12-19)

## Neskôr

- [x] **Súboj so sovou (2026-12-20)** *(hotové 2026-12-20, verzia 1.12.0)* — prestavba súboja je hotová
  (`docs/gameplan.md` „Súboj so sovou — prestavba“): prelety, šišky (5–8 naraz, borovicová B), údery do zeme, 3 zásahy
  na život, sova na strome v otvorenej aréne, scénky na začiatku a s vtáčikom na konci, na ľahkej obťažnosti klbko pred
  arénou. Nápady na neskôr: rázová vlna po údere do zeme (mačka by musela byť vo vzduchu), sova chytí mačku do pazúrov,
  druhá fáza súboja mimo arény, nová hudba súboja, kreslené bodíky zásahov v HUD. Po playteste (2026-12-22, verzia
  2.3.0): prelet pomalší, aby sa dal stihnúť aj na mobile (pozri „L9 pomalší prelet sovy“ vyššie).
- [x] **Doladenie detailov úrovní** *(hotové 2026-12-20: všetkých 9 levelov)* po dokončení celej hry: prejsť všetkých 8 levelov (aj súboj so sovou) jeden po druhom
  a vyladiť obtiažnosť, rozmiestnenie prekážok, plošín, nepriateľov a pierok (playtest 2026-11-25) (2026-11-25; playtest
  celej hry po M15 vykonaný, ďalej sa ide level po leveli, 2026-12-09)
  - [x] L1-A (2026-12-11): odstránený strom (st. 1), plošina (st. 3–5, r. 7) a liana (st. 7) aj so štyrmi pierkami;
    hráč sa nové pohyby učí postupne, prvý strom na šplhanie je až na st. 59 (úsek B). Na vyvýšenine (st. 36) je namiesto klbka
    strieborné pierko (prvé klbko je až na st. 136) a nad bodcami (st. 42) zlaté namiesto strieborného. Level 1 mal vtedy 86 bodov za
    pierka.
  - [x] L1-B/C (2026-12-11): odstránený checkpoint na st. 73 (bol pár krokov za checkpointom na st. 56), úsek B teraz
    vedie od širokej jamy po poslednú jamu pred st. 113; nový ježko patroluje st. 99–104 (r. 14) pod plošinami.
  - [x] L1-C/D (2026-12-11): odstránený aj checkpoint na st. 136 (blízko checkpointu na st. 113), na jeho miesto (st. 136,
    r. 14) presunuté klbko zo st. 135; úsek C vedie od ježkov cez pohyblivé plošiny až po útes (st. 157).
  - [x] L1-D (2026-12-11): klbko na útese (st. 188, r. 8) nahradené strieborným pierkom, odstránený checkpoint na st. 190;
    úsek D vedie od útesu cez rozpadajúci sa most a finále s hadom, ježkami a vranou až na čistinku (st. 230). Level 1 má
    jediné klbko (st. 136) a 91 bodov za pierka.
  - [x] L1-D most (2026-12-11): zo štyroch rozpadajúcich sa dosiek (st. 168, 173, 178, 183) ostali dve (178, 183); ľavý
    útes je predĺžený po st. 176, vrana lieta len nad doskami (st. 178–185), strieborné pierko presunuté nad prvú dosku
    (st. 179).
  - [x] L1-E liany (2026-12-11): level bol prikrátky (~30 s bez zbierania, ~50 s so všetkými pierkami), pred čistinku pribudol
    nový úsek (40 stĺpcov vložených na st. 229, čistinka sa posunula na st. 270–299): checkpoint st. 230, prvá liana
    (st. 239) nad zemou s tromi modrými pierkami a výťahom na rímsu (st. 241–245, r. 5), priepasť st. 242–257 s dvoma
    lianami (st. 249 a 254) — zlaté pierko hore medzi nimi (skok z vrchu liany), strieborné dole (skok zo spodku), dve modré
    na druhom brehu. Level 1 má 112 bodov za pierka.
    Prerobené v ten istý deň (skákanie medzi dvoma lianami bolo na prvý level priťažké): úsek má 52 stĺpcov (čistinka je
    na st. 282–311), z rímsy sa cez krátku jamu (st. 242–247, strieborné pierko nad ňou) skáče na lianu na st. 249 a po nej
    sa zlezie na zem (dve modré pierka); potom ježko (st. 253–257, zlaté pierko nad ním), vrana lietajúca hore-dole (st. 263)
    a had (st. 269–271), za nimi checkpoint úseku F (st. 282). Level 1 má 114 bodov za pierka.
  - [x] L1 bezpečné prvé stretnutia (2026-12-11): tajná miestnosť so zlatou rybkou vo vyvýšenine úseku A (st. 41–44,
    r. 13–14, vchod sprava, kam mačka dopadne po skoku cez bodce); podlaha pod prvou pohyblivou plošinou v úseku C
    (st. 138–146, pád = zoskok, skúškou ostáva zvislá plošina nad jamou); najvyššia plošina úseku B (st. 103–106, r. 6, strieborné pierko na nej) je
    rozpadajúca sa, pod ňou prázdna rovná zem; ježko pod plošinami patroluje st. 96–102; rozpadajúca sa plošina so zlatým
    pierkom na st. 110 je preč (jarok s doskou pred mostom v úseku D sme nakoniec nerobili). Level 1 má 104 bodov za pierka.
  - [x] L1-D háj (2026-12-11): 40 nových stĺpcov za checkpointom na útese (vložené na st. 160, všetko ďalej o 40 vpravo).
    Z útesu dva schodíky dole na rovnú zem; had (st. 176–178) na voľnom priestranstve, hráč ho zo schodíkov vidí striekať
    jed; ježko (st. 182–187, strieborné nad ním); kmeň pri stene (st. 192), do ktorého sa dá skočiť (chytí sa ho) a vyliezť
    späť na útes, kde je zlaté pierko a nový checkpoint (st. 197). Úseky sú teraz A–G: D háj, E most a finále, F liany,
    G čistinka. Klbko ostalo na st. 136 (veľká mačka z úseku C zažije zmenšenie pri ježkovi v háji). Level 1 má 126 bodov.
  - ~~Ďalšie nápady na level 1 (návrh 2026-12-11): vtáčik ako sprievodca k novým veciam, voliteľné horné cesty pre
    skúsenejších, nápovedy s klávesmi v hre (tabuľky; texty sk/en, dotyk).~~ — nie je v pláne (rozhodnutie 2026-12-19)
  - [x] L2 doladený (2026-12-11): netopiere v úseku C, kvapľová sieň v D, zával a druhý balvan, medvedie stopy, vtáčik
    na konci. Podrobnosti v časti „Hotové v M4“.
  - [x] L3 doladený (útek pred medveďom; potvrdené 2026-12-20).
  - [x] L4 doladený (súmrak v lese; potvrdené 2026-12-20).
  - [x] L5 doladený (2026-12-18): nový portrét svetlušky (variant C), dve pierka v úseku C posunuté (st. 134 a 137),
    text príbehu pred L6 („Aj keď sa mačka vody bála…“). Podrobnosti v časti „Hotové po M15“.
  - [x] L7 doladený (2026-12-18): nový koniec úvodného dialógu; sova čaká na strome (st. 50) a od tých miest mačku
    prenasleduje (aj v úseku C); level je dvakrát dlhší (250 stĺpcov, checkpointy 85, 122, 157, 210); vrany, vietor na
    štyroch miestach, bodce na hrebeni, roklina s lianou vo vetre; na vrchole namiesto sovy vtáčik na tabuli
    „Tadiaľto domov.“ (prepojenie s L8). Podrobnosti v časti „Hotové po M15“. Po playteste (2026-12-22): jama v úseku C
    bez padajúcich plošín, s bodcami; útok sovy ako na L9 (vzlietne za okraj, šípka na ňu, značka, prelet).
  - [x] L6 doladený (plavba po rieke; potvrdené 2026-12-19).
  - [x] L8 doladený (zjazd na saniach; potvrdené 2026-12-19). Prvé úpravy (2026-12-19): vyrovnaný svah pri st. 80–86
    (zasekávali sa tam), zvieratá (dnes 5 zajacov, 3 srnky) behajú po dráhe a treba ich preskočiť, tri rozdvojenia s hornou
    cestou (úseky C, E, F), 5 checkpointov (úseky A–F; s úsekom G dnes 6), na konci kombinovaný úsek (prikrčiť, kameň, zajac, prikrčiť) a
    posledný skok cez jamu dopadne 1–11 dlaždíc za ňou, lístie stojí 13 za jamou (bez dlhej rovinky). Po playteste
    (2026-12-19): bez hrčky pri st. 77; za každým veľkým skokom má hráč aspoň ~0,7 s na reakciu pred ďalšou prekážkou
    (presunuté prekážky v B, za potokom, na rozdvojeniach a v kombinovanom úseku, ktorý je teraz jeden dlhší mierny svah
    — na rovine sane príliš spomalili);
    sane pri skoku vo vzduchu „vyskočia“ na hranu, ktorú minuli o pár px (ledge assist); horné rímsy rozdvojení sú
    o riadok vyššie, takže mostík bez skoku už nikdy nenarazí do ich čela. Kombinovaný úsek F je na miernom svahu; nový
    úsek G (6. checkpoint, pred ním klbko): dve kombinácie štyroch rôznych prekážok dolu kopcom, medzi nimi jama, potom
    koniec s lístím. Kamera pri saniach ukazuje o kúsok viac dopredu (0,6 s rýchlosti namiesto 0,5 s): na strmom svahu
    v B sane zrýchlili rýchlejšie, než ju kamera stihla dobehnúť.
  - [x] L9 doladený (svitanie; potvrdené 2026-12-20). Prvé úpravy (2026-12-19): na začiatku sa mačka šmykne po bruchu
    z oroseného svahu kopca (ako v L2 do jaskyne, `exit/dawn-slide.png`), dopadne na štart (st. 8,3), potom čuchá a povie
    svoju vetu; bez checkpointu na st. 38 (úsek A vedie až po útes, st. 74); bez zlatého pierka na st. 143 (nedalo sa
    k nemu dostať). Pred arénou sovy dva nové úseky (80 stĺpcov na st. 177, level má 310 stĺpcov): E — ježko, pohyblivá plošina nad jamou pod vranou, had, dve padajúce dosky nad jamou; F — výťah
    na rímsu s ježkom, dve pohyblivé plošiny nad dlhou jamou (z hornej na dolnú, medzi nimi vrana hore-dolu, nad
    odovzdávkou zlaté pierko), had. Level má 119 bodov za pierka. Potom odstránené aj checkpointy na st. 112 a 177; ostali 74, 149, 217, 257
    (úseky A–E). Ďalej (2026-12-20): na začiatku úseku C (za checkpointom st. 149) veľká jama (26 stĺpcov na st. 151,
    level má 336 stĺpcov, checkpointy 74, 149, 243, 283): skok na rímsu, z nej na výťah, z výťahu na dve padajúce dosky;
    nad druhou lieta vrana vo výške mačky, takže z prvej treba skočiť, keď je vrana nad druhou doskou a letí preč. Level má
    130 bodov za pierka. Ďalej (2026-12-20, s prestavbou súboja so sovou): aréna bez ríms a bez pierka (125 bodov), sova
    na strome; v úseku A druhý ježko hneď za prvou jamou (st. 36–41, dvaja na jednom úseku) a vrana tam a späť nad
    útesom za výťahom (r. 8, st. 64–70) pri jeho troch pierkach; v úseku B strom na st. 126 a plť nad jamou vyššie (r. 10
    namiesto 13): z podlahy sa na ňu nedá vyskočiť, len zo stromu. Časovač levelu v mriežke (G) a nový text epilógu („Po dlhej ceste bola mačka konečne doma pri
    svojej miske.“ / „Na parapet priletel modrý vtáčik, mačkin nový kamarát.“). Súboj so sovou prerobila samostatná
    úloha (pozri „Súboj so sovou — prestavba“ v `docs/gameplan.md`).

- [x] **Herná analytika (návrh, odložené, 2026-12-11)** — **Hotové v M17 (2026-12-21)**, okrem mapy smrtí (vlastná
  položka nižšie). **2026-12-19: rozpracované do plánu Milestone 17
  „Štatistiky“** v `docs/gameplan.md` (katalóg udalostí, kroky, rozhodnuté otázky) a [ADR 0023](decisions/0023-rozsah-m17-analytika.md)
  (porovnanie služieb, súhlas podľa § 109 ods. 8 zákona č. 452/2021, architektúra), schválené 2026-12-19, všetky
  otázky rozhodnuté (PostHog EU, len nutné udalosti + zlatá rybička). Podľa stanoviska
  slovenského úradu (11/2025) a EDPB potrebuje súhlas aj analytika bez cookies. Používateľ 2026-12-19 rozhodol:
  štatistiky zapnuté predvolene, vypínač v Nastaveniach, bez lišty a otázky (malé riziko vedome prijaté), bez ID
  hráča, o zariadení len desktop / mobile. Pôvodný návrh: anonymne merať, ako hru hrajú iní: lievik (koľko ľudí spustilo
  hru a prešlo L1, L2, … a kde najviac odchádzajú), mapa smrtí po úsekoch a stĺpcoch (kreslená do prehľadových máp z
  `tools/level-maps.mjs`), čas a smrti na level, otvorenie Ovládania a Nastavení, jazyk a dotyk. Odložené, kým hra nemá
  hráčov okrem autora (zatiaľ nie je jasné, ako ju propagovať). Ak sa k tomu vrátime, ako samostatný míľnik s ADR:
  - Udalosti: hra spustená (jazyk, dotyk) · otvorené Ovládanie / Nastavenia · level začal (level, vstup) · smrť (level,
    úsek, stĺpec, príčina) · level dokončený (level, čas, smrti, pierka) · koniec hry (level, úsek) · hra dohraná (celkový čas).
  - Architektúra: nový systém, ktorý len počúva existujúce udalosti (ako `Audio` / `Effects`); herný kód sa nemení.
    Udalosti dávkovať a posielať cez `navigator.sendBeacon` pri zatvorení stránky.
  - Súkromie (GDPR, hrať môžu aj deti): bez trvalého identifikátora hráča (žiadne cookies ani ID v `localStorage`),
    nanajvýš náhodné ID relácie len v pamäti, takže netreba lištu so súhlasom (overiť); prepínač v Nastaveniach
    „posielať anonymné štatistiky“. Návratnosť hráčov sa tak merať nedá, lievik a mapy smrtí áno.
  - Len produkčný build: vývojový server ani Playwright testy (aj `npm run test:prod`) nič neposielajú.
  - Služba vymeniteľná bez zásahu do hry: Umami alebo PostHog v režime bez cookies (obe majú bezplatnú úroveň), prípadne
    Plausible / Vercel Web Analytics; GameAnalytics je herne zameraná, ale ukladá ID hráča (súhlas).
  - Počítať s blokovačmi reklám (časť hráčov chýba, pomôže posielanie cez vlastnú adresu na Verceli) a pri malom počte
    hráčov čítať čísla len ako náznaky.
  - Pozor: `log.js` zo šablóny (telemetria pre autorov Phasera) bol odstránený zámerne; toto je iné, vlastné rozhodnutie.
- [ ] **Mapa smrtí zo štatistík (odložený krok 8 M17, 2026-12-21)** — `tools/analytics-export.mjs` stiahne cez
  PostHog Query API záznamy `death` jedného levelu od zvolenej verzie (osobný kľúč `phx_…` v `.env.local`, v `.gitignore`
  pod `.env.*`) do `tools/out/analytics/deaths-<id>.json`. `node tools/level-maps.mjs <id> --deaths <súbor>` nakreslí do
  pásov úsekov červené body (`col`, `row`) a pod pás tepelný prúžok podľa stĺpcov; rieka a útek podľa `z`. Pozície
  patria k verzii mapy, preto filtrovať `v` od poslednej zmeny levelu. Test: unit na prevod záznamov na stĺpce (čistá
  funkcia v `tools/`), vzorový súbor s vymyslenými smrťami → obrázok skontrolovať okom. Používateľ ho odložil, kým
  nebude dosť dát; dovtedy stačí graf 3 (smrti podľa úseku) v PostHogu. Podrobnosti v `docs/gameplan.md`, M17.
- [ ] Obchodník (v niektorom leveli): mačka vymení nájdené poklady (zlaté rybičky) za kozmetiku (2026-11-20)
- [ ] Ďalšie spôsoby skrytia tajných miestností: vchod nad stropom cez koreň (2026-11-20)

- [ ] Doladiť plynulosť vodorovnej pohyblivej plošiny — po oprave v kroku 7 M2 ostalo jemné chvenie
  (fyzika beží po 60 Hz krokoch bez interpolácie, kamera sa hýbe inak ako plošina) (2026-11-19)
- [ ] Dvojskok / wall jump — rozšírenie pohybu
- ~~Gamepad (dotykové ovládanie je v M9)~~ — netreba (rozhodnutie 2026-12-18: ovládanie gamepadom nepotrebujeme)
- [x] Obtiažnosť v nastaveniach (2026-12-04) — hotové 2026-12-18 (pozri „Obtiažnosť“ vyššie)
- [ ] Adaptívna hudba
- [ ] Nastavenia: reduce motion (hlasitosť a ukladanie nastavení sú hotové v M8)
- [x] Verejné nasadenie — Vercel, https://lost-cat-game.vercel.app/ (M9); itch.io neskôr podľa návodu v README
- [ ] Playtest M9 na skutočnom telefóne (veľkosť a poloha tlačidiel, celá obrazovka, iPhone „Pridať na plochu“ —
  postup v `docs/test-iphone.md`; iPhone z plochy a Android cez Chrome → Inštalovať fungujú, 2026-12-18; ešte vyskúšať
  kartičku „Nainštaluj si hru“ na Androide po nasadení)
- [x] iPhone: zvuk pri stíšenom telefóne — Web Audio na iPhone stlmí prepínač tichého režimu (hra potom nehrá vôbec)
  (2026-12-13; hotové 2026-12-19): hra pri štarte nastaví `navigator.audioSession.type = 'playback'` (Safari 17+,
  `AUDIO.SESSION_TYPE`, `src/core/audioSession.ts`), takže hrá aj v tichom režime, ako video. Rovnako ako video
  pritom zastaví hudbu, ktorá hrá v inej aplikácii. Na skutočnom iPhone ešte overiť (`docs/test-iphone.md`).
- [ ] iPhone: na široký displej (19,5 : 9) ostávajú pri hre 16 : 9 po stranách čierne pruhy (~18 % šírky z každej
  strany) — širší výhľad v leveli by ich zaplnil, ale mení dizajn levelov (2026-12-13)
- [ ] iPhone: ak sa ukáže, že spodný okraj podľa bezpečnej oblasti (~21 px kvôli domovskej lište) zbytočne zmenšuje hru,
  dá sa hra kresliť až po spodok a len dotykové tlačidlá posunúť nad lištu (2026-12-13)
- [ ] Dotykové ovládanie: nastavenie veľkosti tlačidiel (malé / stredné / veľké) a ich priehľadnosti v Nastaveniach
  (M19, rozhodnutie 2026-12-21: najprv veľkosť naladiť playtestom)
- [ ] Dotykové ovládanie: rozloženie pre ľavákov (kríž vpravo, skok a akcie vľavo) (M19, 2026-12-21)
- [ ] Dotykové ovládanie: presúvanie tlačidiel hráčom (M19, 2026-12-21; plávajúci kríž je hotový v M19, krok 5b)
- [ ] Playtest M11: zvuk a hudba po prekódovaní (kvalita, švy slučiek, hlavne na iPhone, kde sa hrá MP3)
- [ ] Playtest M10 v angličtine (znenie textov, či sa všetko zmestí aj na telefóne, prepínanie SK | EN)
- [x] *(hotové v M11, ADR 0017)* Menší build: hudbu a zvuky z WAV prekódovať do OGG/MP3 (build má ~13 MB, väčšinu tvorí hudba) — rýchlejšie načítanie na mobile.
- [x] *(hotové 2026-12-05)* Vlastné veľké „Z“ do písma `LostCatDigits` (ako číslice, nakreslené v `tools/digits.mjs` a pridané do `unicodeRange`): v Pixelify vyzerá ako 2 — napr. „Luis Zuno“ v titulkoch číta ako „2uno“; potom by sa dali vrátiť aj slová ako „Znova“ a veľké Z v menu (teraz sú riadky malými písmenami). (pripomenuté 2026-12-04)
- [ ] Zjazd na saniach (M16): potok v lese je zatiaľ len jama (cez ňu vidno pozadie) — voda na dne a brehy; záveja na hornej
  ceste s rybičkou má zatiaľ vzhľad bežných dlaždíc (snehový kopček by ju odlíšil) (2026-12-13)
- [x] Vlastné veľké „C“ do písma `LostCatDigits` (ako „Z“ v `tools/digits.mjs`): v Pixelify vyzerá ako 0 — na obrazovke
  O hre → ako hra vznikla sa „Claude Code“ čítalo ako „0laude 0ode“ (2026-12-18; hotové 2026-12-19: C a Č otvorené
  sprava s rovnými ramenami). Pazúriky v Ovládaní ostali malé „c“ (klávesy sú tam písané malými písmenami).
- [ ] Písmo: v slove „firmy“ (O hre → ako hra vznikla) vyzerá „fi“ ako jedno zvláštne písmeno — Pixelify má ligatúry
  (`liga`) a canvas ich kreslí; overiť a prípadne vypnúť (2026-12-19)
- [ ] Obrazovka O hre: vlastný text o autorovi (teraz ukážka, `PLACEHOLDER` v `src/config/texts.ts`) a fotka Luny
  (`TITLE.ABOUT.PHOTO.URL`, zapísať do `public/assets/CREDITS.md`) (2026-12-18)
