# ADR 0022: Rozsah Milestone 16 — zjazd na saniach dolu z kopca

- Stav: prijaté (2026-12-12), hotové (2026-12-13)

## Kontext
Hra má osem levelov (M15). Výstup do kopca sa končí na vrchu: sova odletí k lesu za kopcom, mačka zbadá v doline dym
z komína a ide za vtáčikom do cieľa. Svitanie potom začína rovno na úpätí (obrázok svahu `exit-hilltop.png`). Cesta
dolu z kopca chýba. Používateľ chce medzi tieto dva levely nový level: mačka sa na saniach spustí dolu svahom a uhýba
prekážkam. Na začiatku je sneh, potom sa to zmení späť na les. Pohľad má byť bočný ako v bežných leveloch a kamera sa
nemá meniť (nie pseudo-3D ako plavba a útek pred medveďom).

Hra dnes pozná tri druhy levelov: plošinovku (`Game`, Tiled mapa, Arcade fyzika), plavbu (`River`) a útek (`Chase`).
Plavba aj útek majú vlastnú scénu preto, lebo majú vlastný pohľad (perspektíva). Arcade Physics nepozná svahy: všetky
mapy sú z pravouhlých dlaždíc a jediné „šmýkanie“ je skriptované skĺznutie po skale v úvode jaskyne
(`Player.slideTo()`, gravitácia vypnutá, sprite naklonený).

## Zvážené možnosti

1. **Nový `kind: 'sled'` s vlastnou scénou** (ako `River` a `Chase`). Plná voľnosť pre fyziku, ale scéna by musela
   znovu postaviť tilemapu, dlaždice, parallax, kameru, kontrolné body, pierka, klbko, tajné skrýše, scénky
   (`Cutscene` beží v `Game`; pre útek ju bolo treba zovšeobecniť), vtáčika, `DevOverlay`, sekcie a mapy levelov.
   Pohľad je pritom ten istý ako v plošinovkách, takže vlastná scéna nemá čo pridať.
2. **Plošinový level v `Game` s režimom sánok** (odporúčané). `PlatformLevelDef.sled`, `Player` dostane režim sánok,
   v ktorom ho posúva čistá logika po povrchu svahu namiesto Arcade gravitácie a kolízie so zemou. Arcade telo ostáva
   pre prekrytia. Všetko ostatné z `Game` sa použije bez zmeny.
3. **Svahy ako schody z bežných dlaždíc** (mačka „poskakuje“ po schodoch, Arcade kolízia). Bez novej logiky povrchu,
   ale jazda by drncala, sklon by nedával rýchlosť a vzlet cez mostík by sa nedal spraviť pekne.

## Rozhodnutie
- **Jeden nový level: zjazd na saniach**, vložený ako level 8 medzi kopec a svitanie (svitanie bude 9). Id `sled`,
  mapa `src/levels/sled.json`, kreslí ju skript `tools/sled-map.mjs` (rozloženie v skripte, ako noc a kopec), zlaté
  rybičky `sled:<n>`. Level je súčasťou hry ako ostatné: životy, body, uložený postup, výber na úvode. Názov
  „Zjazd na saniach“ / „Sled Ride“. Asi 1,5 minúty jazdy, 4 kontrolné body.
- **Možnosť 2: `PlatformLevelDef` s režimom sánok, hrá ho `Game`.** Bočný pohľad a `CameraRig` ostávajú. Mení sa len
  ladenie predbiehania: pri rýchlosti sánok kamera ukazuje viac dopredu (a s `tall` aj dolu), aby bolo prekážku vidieť
  aspoň ~1 s vopred.
- **Svahy z dlaždíc s profilom výšky.** Každá dlaždica svahu má v tabuľke výšku povrchu na ľavom a pravom okraji
  (rovina, 1:4, 1:2, 1:1, dolu aj hore). Čistá `src/core/slope.ts` z mapy počíta povrch a sklon v ľubovoľnom x.
  Obrázok aj tabuľku píše `tools/tiles.mjs`, unit test ich porovná. Po svahu sa nechodí pešo, len sa na ňom jazdí;
  pešo sa ide len po rovine na začiatku a na konci (bežné kolidujúce dlaždice).
- **Jazda (`src/core/sled.ts`, čistá, unit testy):** zrýchlenie zo sklonu, trenie, odpor vzduchu, najvyššia rýchlosť;
  brzda (←), pomalé odrazenie labkou (→, aby sa sánky nikde nezasekli), skok, prikrčenie (↓). Vzlet cez hranu alebo
  mostík a dopad na svah; tvrdý dopad spomalí, nezraní. Krok raz za fyzikálny krok, rovnako pri každom FPS. Ladenie
  `SLED` ako výsledky pre dizajnéra (rýchlosť v dlaždiciach za sekundu, časy), fyzikálne hodnoty sa odvodia.
- **Prekážky:** veľké (balvan, peň, kmeň, stena snehu) = náraz; nízky konár = prikrčiť sa; malá hrčka = zakopnutie
  (spomalí); roklina, potok = jama. Snehová čiapka padá zo smreka na trať (logika ako stalaktit). Povrchy: ľad,
  prašan, v lese mokrá tráva a ihličie. Zvieratá vybehnú na trať (zajac, srnka), mňau ich odplaší. Pazúr sa
  nepoužíva. Náraz ako na rieke a pri medveďovi: veľká mačka sa zmenší, malá stratí život
  a pokračuje od kontrolného bodu na sánkach; zakopnutie len spomalí; jama stojí život.
- **Sneh → les:** jedna sada dlaždíc s tromi pásmi (sneh, topiaci sa sneh, lesná zem ako na svitaní), parallax, kde
  lesné vrstvy prekryjú zasnežené podľa postupu doprava (`fadeIn`, mechanika svitania), obloha od vrchu kopca po
  začiatok svitania.
- **Príbeh:** hra je inak v lete; na severnej, tienistej strane vrcholu ostalo staré snehové pole. Pri drevenom
  smerovníku stoja staré drevené sánky zabudnuté od zimy, vtáčik na ne sadne ako kedysi na lodičku a mačka naskočí.
  Scéna pred levelom nie je (scénka na vrchu kopca tam vedie priamo). Posledná štvrtina jazdy ide lesom po mokrej
  tráve a ihličí; na čistine pod kopcom sa sánky zastavia v kope lístia, mačka vyletí, otrasie sa a ide pešo do cieľa.
  Svitanie začína ako doteraz. Sova tu neútočí, raz ju len počuť z lesa. Vtáčik letí popredu a na konci odletí k dymu.
- **Mobil:** nový dotykový režim `sled` (kríž ← → ↓, skok, mňau, pauza, bez pazúra).
- Všetka nová grafika, zvuky a hudba sú vlastné, generované skriptmi (`tools/`). Texty sú po slovensky aj po anglicky.

## Dôsledky
- `Player` dostane tretí „nezvyčajný“ režim popri šplhaní a skĺzaní (`board()` / `dismount()`): telo bez gravitácie,
  poloha zo `Sled`, kolízia so zemou počas jazdy vypnutá, prekrytia ostávajú. Ostatné levely sa nesmú zmeniť (testy
  pohybu, kamery a fyziky ostávajú zelené).
- Generátor dlaždíc dostane svahové dlaždice a tabuľku profilov; `Game` pri leveli s `sled` číta povrch zo `slope.ts`.
  Tajná skrýša (nekolidujúce dlaždice) sa do povrchu nepočíta.
- `CameraRig` dostane predbiehanie podľa rýchlosti (`CAMERA.SLED`), len pre levely so `sled`. `Parallax` pri vysokej mape
  s postupom doprava potrebuje os postupu nezávislú od `tall` (dnes `tall` = postup podľa výšky).
- Vloženie levelu: `LEVEL_ORDER`, `migrateUnlocked()` (`PROGRESS.INSERTED` verzia 5 na pozícii 8), názvy v `texts.ts`,
  skupiny `route.spec` (svitanie = level 9), špecifikácie volajú levely cez id.
- `levelHasClaw()` popri `levelHasMeow()`; `Touch` dostane režim `sled`.
- Mapa je široká a vysoká (~1100 × 150 dlaždíc). JSON sa počíta do sťahovania (limit 6 MB, dnes 4,60 MB); ak by bol
  priveľký, použije sa Tiled nekonečná mapa (chunks, Phaser ju číta) alebo nižšia mapa. FPS treba overiť aj na telefóne.
- Nový bot `__bot.ride(toX)` v `route.spec` a test API `sled`.

## Mimo rozsahu
Salta a triky vo vzduchu, výber sánok, lavína alebo iný prenasledovateľ (útek už je pri medveďovi), útok sovy,
chôdza po svahoch v iných leveloch, viac rozdvojení trate.
