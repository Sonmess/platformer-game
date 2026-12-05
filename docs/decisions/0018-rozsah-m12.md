# ADR 0018: Rozsah Milestone 12 — príbeh

- Stav: prijaté (2026-12-05)

## Kontext
Hra má päť levelov (les, jaskyňa, les za súmraku, plavba po rieke, svitanie) a záver „Mačka je doma!“. Nehovorí však,
prečo je mačka stratená, ani ako levely nadväzujú. Ďalšie plánované levely (nočný so svetluškou, útek pred zverou)
potrebujú miesto v ceste. Príbeh preto ide pred nové levely: obohatí tie existujúce a určí, kam nové zapadnú.

## Rozhodnutie
- **Začiatok:** mačka pri chalúpke uvidí modrého vtáčika, ktorý stráca pierka, rozbehne sa za ním do lesa a zablúdi.
  Pierka v leveloch sú jeho stopa. Na konci sedí vtáčik na parapete chalúpky ako kamarát.
- **Domov bez postavy:** nikto sa neukáže. Je tam svetlo v okne, miska a otvorené dvere, takže netreba novú postavu.
- **Mačka bez mena**, ako doteraz („Mačka je doma!“, „Lost Cat“).
- **Dva druhy príbehových chvíľ:**
  - **Scény medzi levelmi** (samostatná scéna `Story`): úvod pred levelom 1, epilóg pred záverom, prípadne ďalšie. Sú
    oživené z grafiky hry podľa časovej osi v dátach, s 1–2 vetami textu. Nie sú to statické ilustrácie ani mapa.
  - **Scénky v leveli** („príbehové semienka“): hra na chvíľu prevezme mačku, ovládanie je vypnuté a mačka hovorí v
    dialógovom okne (hore na obrazovke, vľavo portrét zvieraťa bez menovky, počas písania znie jeho hlas; doplnené
    2026-12-05 namiesto bubliny nad mačkou). Začiatok levelu 1: mačka spí v húštine („zZz“), zobudí sa, natiahne sa a povie, že sa bojí a chce
    domov. Koniec levelu 1: sova zo záverečného súboja spí na strome pri východe, zobudí sa a naženie mačku malým otvorom
    do jaskyne. Začiatok levelu 2: mačka sa skĺzne po šikmej skale dolu a povie si, že to bolo tesné.
- **Sova** je tak protivník celého príbehu: v leveli 1 mačku vyženie, v leveli 5 ju mačka porazí. V leveli 1 je len v
  scénke (skriptovaný útek, mačka v ňom nemôže zomrieť).
- **Kedy:** scény a úvodné scénky pri vstupe do levelu z úvodu alebo z výsledkov. Nie pri opakovaní levelu, po konci hry
  ani v testovacej skratke `?play`. Scénka na konci levelu 1 sa hrá pri každom dokončení. Esc preskočí, Enter / ťuk
  zrýchli.
- **Texty v oboch jazykoch** v `texts.ts`; anglické nie doslovne, ale v rovnakej nálade.

## Dôsledky
- Nová scéna `Story` medzi úvodom / výsledkami a levelom. Má čistú logiku (`storyBefore`, `StoryPlayer`, `shotAt`)
  s unit testami a test API `story`.
- Nový systém scénok v `Game`: čistá časová os `src/core/cutscene.ts` a dialógové okno s portrétmi. Spúšťa sa z dát levelu
  (`LevelDef.opening`, Tiled obdĺžnik `scene`) a má test API `cutscene`. Ďalšie semienka v leveloch 3–5 sú potom
  väčšinou dáta a grafika.
- Nová grafika:
  - vtáčik;
  - snímky mačky (spanie, prebúdzanie, naťahovanie, šmýkanie);
  - krík / húština;
  - strom so sovou;
  - malý otvor v skale ako cieľ levelu 1;
  - šmykľavka na začiatku levelu 2.
  K tomu zvuk čvirikania.
- Úprava levelu 1 (koniec) a levelu 2 (začiatok) vrátane `route.spec.ts`.
- Testy, ktoré idú z úvodu alebo z výsledkov do levelu, musia scénu preskočiť (Esc) alebo dohrať.
- Každá nová scéna či level odteraz potrebuje aj miesto v príbehu a texty v dvoch jazykoch.
