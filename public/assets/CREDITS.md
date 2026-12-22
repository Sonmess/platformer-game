# Credits

Každý externý asset (grafika, zvuk, fonty) sa eviduje tu: zdroj, autor, licencia.

## Kód

- Základ projektu vychádza zo šablóny [phaserjs/template-vite-ts](https://github.com/phaserjs/template-vite-ts) (MIT, © Phaser Studio Inc). Demo scény, telemetria a demo obrázky boli odstránené.

## Assety

### Sunny Land 2D Pixel Art Pack — `sunny-land/`

- **Autor:** Luis Zuno ([@ansimuz](https://www.patreon.com/ansimuz))
- **Zdroj:** <https://opengameart.org/content/sunny-land-2d-pixel-art-pack> (`sunny-land-files.zip`, stiahnuté 2026-11-04)
- **Licencia:** CC0 / public domain („Public domain and free to use on whatever you want, personal or commercial.
  Credit is not required but appreciated.“). Pôvodný text: `sunny-land/LICENSE.txt`.
- **Použité:** bodáky. (Čerešňa ako zbierateľný predmet do M2, v M3 ju nahradili vlastné pierka.) V repe pripravené aj čerešňa, drahokam, efekty zberu a zániku,
  tileset, pozadie (`back`, `middle`) a rekvizity (strom, ker, kameň, huby).
- **Odstránené z repa (2026-11-04):** spritesheety líšky, tabuľa a dvere — nahradené vlastnou grafikou (nižšie).
- **Nepoužité:** hudba z balíka (Pascal Belisle) — tá *vyžaduje* uvedenie autora; ak ju niekedy pridáme, doplniť sem.
- Názvy súborov ponechané ako v balíku (vrátane preklepov `payer-run.png`, `enemy-deadth.png`).

### SunnyLand Tall Forest Environment — `tall-forest/`

- **Autor:** Luis Zuno ([@ansimuz](https://ansimuz.itch.io/))
- **Zdroj:** <https://opengameart.org/node/137607> (`tall_forest_files.zip`, stiahnuté 2026-11-04)
- **Licencia:** CC0 (podľa OpenGameArt); text v balíku: použitie v osobných aj komerčných projektoch, úpravy
  a šírenie povolené, uvedenie autora nie je povinné. Pôvodný text: `tall-forest/LICENSE.txt`.
- **Použité:** parallax vrstvy lesa (`back`, `far`, `middle`; `middle` aj druhýkrát ako bližšia vrstva — zrkadlená
  a stmavená). Tileset terénu bol do 2026-11-20 tiež odtiaľto; nahradili ho vlastné dlaždice (nižšie, ADR 0009) a z repa
  bol odstránený.

### Pixelify Sans (font) — `fonts/PixelifySans.ttf`

- **Autor:** Stefie Justprince (The Pixelify Sans Project Authors)
- **Zdroj:** <https://github.com/google/fonts/tree/main/ofl/pixelifysans> (`PixelifySans[wght].ttf`, stiahnuté 2026-11-04),
  upstream <https://github.com/eifetx/Pixelify-Sans>
- **Licencia:** SIL Open Font License 1.1 — plný text v `fonts/PixelifySans-OFL.txt` (musí ostať pri fonte).
- **Použité:** HUD a obrazovka výsledkov. Pokrýva slovenčinu (overené: á ä č ď é í ĺ ľ ň ó ô ŕ š ť ú ý ž aj veľké);
  mäkčeň na veľkých písmenách je čitateľný od 24 px.
- *Vyskúšané a nepoužité:* Kenney Fonts (CC0) — nemajú znaky s mäkčeňom. 2026-12-04 porovnané aj Silkscreen, Tiny5,
  Jersey 10, VT323, Micro 5, Bytesized a Handjet (Google Fonts, OFL): žiadne nemá celú slovenčinu (Silkscreen len veľké).

### Vlastné číslice — `fonts/LostCatDigits.otf`

- Číslice 0–9 nakreslené pre tento projekt (`tools/digits.mjs`, súbor písma zostavuje knižnica opentype.js, MIT,
  len vývojová závislosť) v mriežke Pixelify Sans, lebo v ňom „5“ vyzerá ako „S“, „0“ ako „O“ a „2“ ako „Z“. Nové sú
  5, 2 a 0 (s bodkou), ostatné odkreslené podľa tvarov Pixelify. Od 2026-12-05 aj veľké Z a Ž (Z v Pixelify vyzerá ako
  „2“; mäkčeň umiestnený ako pri ostatných veľkých písmenách Pixelify). Hra ich použije len pre tieto znaky
  (`unicode-range`), všetko ostatné píše Pixelify Sans. Bez cudzej licencie, patria projektu.

### Vlastná grafika projektu — `own/`

- **Mačka** (`cat-idle`, `cat-run`, `cat-jump`, `cat-meow`, `cat-hurt`, `cat-claw`, hlávka do HUD `cat-head`), **pierka** (`feather-normal`, `feather-silver`, `feather-gold`), **klbko vlny** (`yarn`), **ohnisko** (`campfire-unlit`, `campfire-lit`),
  **stalaktit** (`stalactite`), **zlatá rybička** (`golden-fish`), **netopier** (`bat-hang`, `bat-fly`, `bat-scared`, `bat-branch`), **prasklina** (`secret-crack`), **ježko** (`hedgehog-walk`, `hedgehog-scared`), **vrana** (`crow-fly`, `crow-scared`), **modrý vtáčik z príbehu** (`bird`, sojka modrá — vlastná kresba podľa vzhľadu tohto vtáka), **spiaca, prebúdzajúca sa a naťahujúca sa mačka, mačka na šmykľavke, otriasajúca sa a ňuchajúca a jediaca mačka a zZz** (`cat-sleep`, `cat-wake`, `cat-stretch`, `cat-slide`, `cat-shake`, `cat-sniff`, `cat-eat`, `zzz`), **portréty mačky, sovy, sojky a medveďa do dialógov** (`portrait-cat`, `portrait-owl`, `portrait-bird`, `portrait-bear`), **húština** (`thicket`, `thicket-front`) a **hadík** (`snake-slither`, `snake-warn`, `snake-spray`) nakreslené pre tento projekt
  ako textový pixel art v `tools/sprites.mjs`; PNG generuje `node tools/sprites.mjs`. Bez cudzej licencie, patrí projektu.
- **Dlaždice terénu** (`tiles/grass.png` v leveli 1, `tiles/cave.png` v jaskyni, `tiles/dusk.png` v lese za súmraku, `tiles/night.png` (mach) v hustom lese v noci; `tiles/bricks.png` a `tiles/rock.png` pripravené pre ďalšie levely; prepadávacie plošiny `tiles/crumble-*.png`) —
  kreslené procedurálne pre tento projekt skriptom `tools/tiles.mjs`; PNG generuje `node tools/tiles.mjs`. Bez cudzej
  licencie, patrí projektu.
- **Liany a stromy** (`trunk-bark`, `trunk-roots`, `trunk-crown`, `vine-stem`, `vine-tip`, `vine-knot`) a **šplhajúca mačka**
  (`cat-climb`) — textový pixel art v `tools/sprites.mjs`, ako ostatné postavy.
- **Obloha za súmraku** (`parallax/dusk-sky.png`) — vrstva kreslená procedurálne skriptom `tools/parallax.mjs`; v leveli 3
  ju dopĺňajú vrstvy lesa Tall Forest, len tónované. Bez cudzej licencie, patrí projektu.
- **Rekvizity za svitania** (`dawn/`: sova z boku (boss, aj spiaca na konci levelu 1, od M15 aj v strmhlavom lete s pazúrmi a ako
  tmavá silueta v diaľke; od 2026-12-20 aj so šiškou v pazúroch, pri údere do zeme a prikrčená pod ďobaním), hviezdičky nad omráčenou sovou (`dazed.png`) a šiška (`cone.png`, 2026-12-20), oči sovy na šípke pri okraji obrazovky (`owl-eyes.png`, M15), balvan s puklinou, chalúpka, plôtik a mačacia miska s parou) — kreslené procedurálne pre tento projekt skriptom
  `tools/dawn.mjs`; bez cudzej licencie, patria projektu. Zvuky strmhlavého letu sovy a dverí chalúpky (`sfx/screech`, `sfx/door`, `sfx/door-shut`) zo `tools/sfx.mjs`.
- **Terén a dosky za svitania** (`tiles/dawn.png`, `tiles/crumble-dawn.png`) — prefarbené vlastné dlaždice, skript
  `tools/tiles.mjs`; bez cudzej licencie, patria projektu.
- **Obloha za svitania** (`parallax/dawn-sky-night.png`, `dawn-sky-day.png`, `dawn-sun.png`) — kreslené procedurálne pre
  tento projekt skriptom `tools/parallax.mjs`; bez cudzej licencie, patria projektu.
- **Noc v hustom lese** (M14): pozadie z hustých kmeňov a koruníc s lúčmi mesiaca (`parallax/night-back.png`, `night-far`,
  `night-mid`, `night-near`) zo `tools/parallax.mjs`; svetluška, ropucha (sedí, nafúknutá, vystrašená), pavúk (visí,
  schúlený), mora a svietiace huby (malý trs a veľký trs kontrolného bodu, zhasnuté aj svietiace), pavučina (celá aj roztrhaná), dutý strom
  (dutina tmavá aj zlato presvietená) a
  portrét svetlušky do dialógov v `night/` zo
  `tools/night.mjs` — kreslené procedurálne pre tento projekt; bez cudzej licencie, patria projektu.
- **Výstup do kopca** (M15): terén „vrstvená skala s trávou“ a červenkasté prepadávacie plošiny sute (`tiles/hill.png`,
  `tiles/crumble-hill.png`) zo `tools/tiles.mjs`; vysoké pozadie (`parallax/hill-sky.png` nočná obloha nad hrebeňmi,
  `hill-sky-dawn` prvé svetlo, `hill-far` dolina s riekou a hmlou, `hill-mid` svahy so smrekmi, `hill-near` balvany a vres)
  zo `tools/parallax.mjs`; rekvizity v `hill/` (suchý strom na vrchu, balvany, vres, suchá tráva, smrek nad úkrytom) zo
  `tools/hill.mjs` — kreslené procedurálne pre tento projekt; bez cudzej licencie, patria projektu.
- **Zjazd na saniach** (M16): terén v troch pásoch — sneh, topiaci sa sneh, lesná hrabanka — so svahmi (`tiles/sled.png`)
  zo `tools/tiles.mjs`; pozadie (`parallax/sled-far.png` zasnežené štíty nad dolinou s chalúpkou a dymom, `sled-mid`
  zasnežené kopce so smrekmi, `sled-near` záveje a zapadnuté smreky) zo `tools/parallax.mjs` (ku koncu ich prekryjú vrstvy
  lesa z Tall Forest, pozri vyššie); mačka na saniach (`cat-sled.png`) v `tools/sprites.mjs`; sane, kameň, peň, kmeň,
  hrbolček, smrek ohnutý pod snehom (pod ním sa treba zohnúť), konár a smrek so snehovou čiapkou, čiapka snehu, zajac, srnka, smerovník a kopa lístia v `sled/` zo `tools/sled.mjs` — kreslené procedurálne pre tento
  projekt; bez cudzej licencie, patria projektu.
- **Logo na úvodnej obrazovke** (`logo/logo-sk.png` „Zatúlaná mačka“, `logo/logo-en.png` „Lost Cat“: hranaté pixelové
  písmená z buniek, a sediaca mačka s chvostom dolu po písmene `logo/cat.png`; vtáčik na logu je `bird` vyššie) — kreslené
  procedurálne pre tento projekt skriptom `tools/logo.mjs`; bez cudzej licencie, patria projektu.
- **Pozadie jaskyne** (`parallax/cave-back.png`, `cave-far`, `cave-mid`, `cave-near`) — vrstvy kreslené procedurálne
  pre tento projekt skriptom `tools/parallax.mjs`; PNG generuje `node tools/parallax.mjs`. Bez cudzej licencie, patrí projektu.
- **Plavba po rieke** (`river/`: lodička s mačkou, kameň, kmeň, bója, stromy, ker, trstina, mólo, bobor, stĺpik na priviazanie, bobor na brehu, srnka, sova) — kreslené
  procedurálne pre tento projekt skriptom `tools/river.mjs`; bez cudzej licencie, patria projektu.
- **Útek pred medveďom** (`chase/`: mačka a medveď spredu, mačka plazivo a zozadu, ležiaci medveď v brlohu, balvan, kamienky, koreň, kryštály v troch farbách, stalagmit, kvapľový stĺp, kvaple, sutina, netopier spredu, mačka a medveď šmýkajúci sa v žľabe, kus zrútenej povaly) — kreslené procedurálne pre
  tento projekt skriptom `tools/chase.mjs`; bez cudzej licencie, patria projektu.
- **Východ z jaskyne** (`exit/exit-arch.png`, dnes nepoužitý), **tmavé ústie hlbšie do jaskyne so stopami pazúrov** na konci
  levelu 2 (`exit/exit-tunnel.png`), **ústie jaskyne** na začiatku lesa za súmraku (`exit/exit-caveMouth.png`),
  **okraj hustého lesa** na jeho konci (`exit/exit-woods.png`, M14), **jazero s lodičkou** (`exit/exit-lake.png`, do M14 na konci
  lesa za súmraku, od M14 na konci noci), **mólo s lodičkou** na začiatku výstupu do kopca (`exit/exit-jetty.png`, do M15
  na začiatku svitania), **orosený svah kopca, z ktorého sa mačka šmykne** na začiatku svitania (`exit/dawn-slide.png`, 2026-12-19), **skala s malým otvorom** na konci levelu 1 (`exit/exit-hole.png`), **starý strom sovy**
  (`exit/owl-tree.png`) a **skalná šmykľavka z tunela** na začiatku levelu 2 (`exit/cave-slide.png`) — kreslené procedurálne pre tento projekt skriptom
  `tools/exit.mjs` (ďalšie dva návrhy oblúka sa dajú vyrobiť tým istým skriptom); bez cudzej licencie, patria projektu.
- **Zvukové efekty** (`sfx/`: skok, dopad, pierko, život späť, klbko (nafúknutie / zmenšenie), ohnisko, smrť, cieľ, mňau, švihnutie pazúrikmi, útek nepriateľa, syčanie a striekanie jedu hadíka, chytenie a šplhanie, uvoľnenie a rozbitie stalaktitu, objavenie tajnej miestnosti, zlatá rybička, pišťanie netopiera, vystrašenie, praskanie a zrútenie plošiny, koniec hry, skok a šplechnutie lodičky, náraz, zvonček bóje, pád z vodopádu a dopad, štebot a ponor bobra, žblnkanie víru, prasknutie povrazu, oňuchávanie ježka, hryzenie bobra, pitie srnky, húkanie sovy, čvirikanie modrého vtáčika, hlas mačky, sovy, sojky a medveďa v dialógoch, chrápanie medveďa, kamienok, šuchot krídel kŕdľa netopierov, kvapka vody, cvakanie mačky na vtáčika, šmýkanie po skale a otriasanie srsti, dupot a revanie medveďa, zakopnutie mačky, náraz do balvana, šmýkanie v mokrom žľabe, zrútenie stropu, dopad kameňa, zvonček a zablikanie svetlušky, jej zhasnutie, kvákanie a jazyk ropuchy, cupkanie a spustenie pavúka, mory, šum krídel sovy pri prelete, vánok a nápor vetra na hrebeni, rozžiarenie húb, roztrhnutie pavučiny, hlas svetlušky v dialógoch, prílet roja svetlušiek, šuchot sánok po snehu a po lesnej zemi, dopad do snehu, škrabanie brzdy, pufnutie snehu, padajúci sneh z konára, zajac a srnka, úder sovy do zeme, pád a prasknutie šišky, výkrik zasiahnutej sovy, ďobanie vtáčika, kliknutia v menu) — 8-bitové zvuky syntetizované pre tento
  projekt skriptom `tools/sfx.mjs`; súbory .ogg + .mp3 generuje `node tools/sfx.mjs` (cez `tools/encode.mjs`). Bez cudzej licencie, patrí projektu.
- **Hudba** (`music/forest`, `cave`, `dusk`, `night` (s cvrčkami), `river`, `hill` (s vetrom), `sled` (s rolničkami), `dawn`, `boss`, `chase`, `title` a `ending`, každá ako .ogg aj .mp3) — pokojné 8-bitové slučky (~30 s) skomponované pre tento projekt v
  `tools/music.mjs`; súbory .ogg + .mp3 generuje `node tools/music.mjs` (cez `tools/encode.mjs`, kódovač `wasm-media-encoders`, MIT,
  len ako nástroj pri vývoji). Bez cudzej licencie, patrí projektu.

### Fotka Luny (obrazovka O hre) — `about/luna.jpg`

- **Autor:** Matej Boháč (vlastná fotka jeho mačky, 2026-12-22), orezaná a zmenšená na 736 × 736 px, bez údajov z fotoaparátu.
  Bez cudzej licencie, patrí autorovi hry.

### Ikony stránky a propagačné obrázky

- **Ikony** (`public/favicon.png`, `public/apple-touch-icon.png`) — hlávka mačky z HUD na dlaždici, generuje
  `node tools/sprites.mjs`. Bez cudzej licencie, patrí projektu.
- **Náhľad odkazu a propagácia** (`public/og-image.png`, `promo/itch-cover.png`, `promo/logo-square.png`,
  `promo/banner.png`) — screenshoty začiatku lesa za súmraku (level 4) z hry s anglickým logom (od 2026-12-18), generuje
  `node tools/promo.mjs`. Obsahujú vlastnú grafiku projektu (logo, dlaždice, ústie jaskyne, obloha s mesiacom, mačka,
  vtáčik, netopier, pierka), tónované vrstvy lesa Tall Forest (CC0, vyššie) a písmo Pixelify Sans (SIL OFL 1.1 dovoľuje písmo použiť v obrázkoch) s vlastnými číslicami.
- **Trailer** (`promo/trailer-9x16.mp4`, `promo/trailer-16x9.mp4`, nie sú v gite; 2026-12-20) — zábery z hry (vlastná
  grafika a vrstvy Tall Forest, CC0), logo, titulky písmom Pixelify Sans (SIL OFL 1.1), zvukové efekty hry a vlastná
  hudba traileru (téma „Cesta domov“, `tools/promo-music.mjs`, syntetizátor projektu); generuje `node tools/promo-video.mjs`.
  Bez cudzej licencie okrem uvedených, patrí projektu.

Ďakujeme autorom — pri ansimuzovej grafike uvedenie mena nie je povinné, ale je vítané.
