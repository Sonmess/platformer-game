# ADR 0021: Rozsah Milestone 15 — výstup do kopca na úsvite so sovou

- Stav: prijaté (2026-12-06)

## Kontext
Hra má sedem levelov (M14). Plavba sa končí pri brehu a svitanie hneď začína na móle, kde lodička pristane. Medzi hlbokou
nocou na rieke a východom slnka nad chalúpkou chýba prechod. Všetky plošinové levely idú doprava po rovine (mapy
majú 17 riadkov, teda jednu obrazovku na výšku), takže hra nemá level, ktorý by išiel hore. Sova sa ukáže v leveli 1
(vyženie mačku do jaskyne) a potom až ako boss na konci; medzi tým o nej hráč nevie. V M7 boli sovy strážkyne po
playteste zrušené, lebo mačku, ktorá stále beží, nikdy netrafili.

## Rozhodnutie
- **Jeden nový platformový level: výstup do kopca na úsvite.** Vloží sa ako level 7 medzi plavbu a svitanie (svitanie
  bude 8). Id `hill`, mapa `src/levels/hill.json`, kreslí ju skript `tools/hill-map.mjs` (ako noc), zlaté rybičky budú mať
  id `hill:<n>`. Level je súčasťou hry ako ostatné: životy, body, uložený postup, výber na úvode.
- **Názov:** „Výstup do kopca“ / „Up the Hill“.
- **Vysoká mapa, šikmo hore:** cesta ide zľava zdola doprava hore. Mapa má asi 150 × 64 dlaždíc (5 obrazoviek na šírku,
  4 na výšku), s jedným naozaj zvislým úsekom (skalná stena). Ak sa pri playteste neosvedčí, skúsi sa iný tvar. Kamera ide za mačkou aj zvislo a pri stúpaní ukazuje viac priestoru nad ňou. Pozadie sa
  posúva aj zvislo (dolina s riekou klesá pod mačku). Pád nie je smrť (hra nemá zranenie pádom): kto spadne, vráti sa
  o kus nižšie. Úseky sú poskladané tak, aby pád zhodil najviac o jeden úsek. Jama, ktorá zabije, je len pri vode
  na začiatku.
- **Úsvit:** noc ešte neskončila, len prvé svetlo. Obloha bledne a za kopcom sa rozsvecuje obzor, čím vyššie mačka je
  (svitanie dnes svetlie podľa postupu doprava, tu podľa výšky). Východ slnka ostáva svitaniu. Koniec tohto levelu
  a začiatok svitania majú rovnakú farbu oblohy.
- **Sova útočí z diaľky:** je to tá istá sova ako v leveli 1 a v súboji na konci. Tu sa s ňou nebojuje, je to
  prekážka.
  - Na otvorených úsekoch (Tiled zóny) krúži vysoko v pozadí, takže hráč vie, že je nablízku.
  - Útok má tri časy, ktoré sa dajú čítať: zahúkanie a značka (varovanie, ~1 s), uzamknutie cieľa (~0,4 s) a rýchly
    prelet cez cieľ a preč z obrazovky.
  - Mieri tam, kam mačka dobehne alebo došplhá (podľa jej rýchlosti), nie tam, kde je. Mačka, ktorá stále beží, preto
    dostane zásah, ak nezareaguje. Ochrana je zastaviť, otočiť sa, pustiť sa liany alebo sa schovať pod rímsu či
    korunu stromu. Keď je pri uzamknutí medzi sovou a mačkou terén, sova útok vzdá.
  - Zásah ako od nepriateľa: veľká mačka sa zmenší, malá stratí život.
  - Mňau počas varovania alebo po uzamknutí sovu odplaší: útok vzdá, odletí a chvíľu (dlhšie ako bežná prestávka)
    neútočí. Počas preletu je na mňau neskoro. Pazúr na ňu neplatí. Útoky idú po jednom, s prestávkou medzi nimi;
    počas scénok a chvíľu po návrate na kontrolný bod sova neútočí.
- **Vietor na hrebeni:** nový prvok, ktorý už je v backlogu. Nárazy vetra mačku tlačia nabok, vo vzduchu viac. Pred
  nárazom ho vidno (zvírená tráva, lístie, čiary vo vzduchu). Gejzír do kopca nepatrí a ostáva v backlogu.
- **Ďalší obsah:** z existujúcich prvkov kmene a liany na šplhanie, výťah, prepadávacie plošiny, ježko, hadík.
  Vrana nie, vzduch patrí sove. Terén je pripravený štýl „vrstvená skala“ s trávou a prepadávacie plošiny „červenkastá
  skala“. Pierka (1/5/10), klbko, jedna zlatá rybička v tajnej skrýši v stene, 5 kontrolných bodov.
- **Príbeh:**
  - Začiatok: lodička pristane pod kopcom a mačka z nej vyskočí. Mólo z dnešného začiatku svitania (`exit-jetty`,
    skok z lodičky v scénke `jetty-home`) sa presunie sem. Svetluška sa s mačkou rozlúči a odletí domov k svojmu
    roju. Vtáčik zaštebotá a odletí hore do kopca, z diaľky sa ozve sova.
  - Cestou hore vtáčik občas čaká na konári ako ukazovateľ.
  - Na vrchu: sova pristane na suchom strome, zahúka a odletí smerom k lesu za kopcom (tam bude súboj). Mačka zbadá
    v doline dym z komína a level sa skončí.
  - Svitanie začne na vrchu kopca namiesto móla, jeho úvodná scénka (privoňanie, „Cítim vôňu domova.“) ostáva, len bez
    lodičky.
- Všetka nová grafika, zvuky a hudba sú vlastné, generované skriptmi (`tools/`). Texty sú po slovensky aj po anglicky.

## Dôsledky
- Level je `PlatformLevelDef` a hrá ho `Game`. Doteraz žiadny plošinový level nebol vyšší ako obrazovka, preto treba
  rozšíriť `CameraRig` (zvislé predbiehanie pri stúpaní) a `Parallax` (zvislý posun vrstiev, výplň nad a pod nimi, úsvit
  podľa výšky v `src/core/dawn.ts`). Správanie ostatných levelov sa nesmie zmeniť (testy kamery a pozadia).
- Sova je nová čistá logika v `src/core/` (útok, mierenie s predstihom, kontrola úkrytu cez dlaždice) a entita v
  `src/entities/`. Nie je v `enemies` (pazúr na ňu neplatí, mňau ju odplaší po svojom: aj z diaľky, len kým varuje alebo mieri),
  podobne ako boss. Treba ju strážiť testom
  férovosti: bežiacu mačku zasiahne, mačku, ktorá zastaví, sa schová alebo včas mňaukne, nie.
- Vloženie levelu: `LEVEL_ORDER`, `migrateUnlocked()` (`PROGRESS.INSERTED` verzia 4 na pozícii 7), názvy levelov v
  `texts.ts`, skupiny `route.spec` (svitanie = level 8).
- Začiatok svitania sa zmení: prvé stĺpce `level5.json` (mólo nad vodou) budú zem, nový obrázok namiesto `exit-jetty`,
  úvodná scénka bez skoku z lodičky. Mení sa prvý úsek `route.spec` svitania, `levelscenes.spec` a `cutscene.test`.
- Úvodná obrazovka berie do pozadia plošinové levely: vysoký level potrebuje pre úvod pás zeme a pozadie, ktoré sa
  zmestí do jednej obrazovky (napríklad spodok mapy).
- Sťahovanie: limit 6 MB z M14 s jedným ďalším levelom počíta (dnes 4,26 MB).
