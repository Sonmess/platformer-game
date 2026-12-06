# ADR 0019: Rozsah Milestone 13 — útek pred medveďom

- Stav: prijaté (2026-12-05)

## Kontext
Hra má päť levelov a príbehovú linku (M12). Medzi jaskyňou (level 2) a lesom za súmraku (level 3) je dnes len skok:
jaskyňa končí mesačným oblúkom a les začína v ústí jaskyne. Backlog mal nápad na level „útek pred zverou“ z inej
perspektívy. Zvažovala sa naháňačka so sovou, ale sovy do jaskyne nepatria. Medvede v jaskyniach žijú, a útek pred
medveďom tak prirodzene prepojí jaskyňu s nočným lesom.

## Rozhodnutie
- **Jeden nový level: Útek pred medveďom**, vložený ako level 3 medzi jaskyňu a les za súmraku. Ďalšie levely sa
  posunú (les za súmraku = 4, plavba = 5, svitanie = 6). Level je súčasťou hry ako ostatné: životy a body sa prenášajú,
  postup sa ukladá, dá sa vybrať na úvodnej obrazovke.
- **Pohľad pseudo-3D, mačka beží k hráčovi:** kamera je pred mačkou a nad ňou a pozerá späť do chodby. Mačka (spredu)
  je v hornej polovici obrazovky, za ňou medveď. Prekážky sa objavia dole a blížia sa k mačke. Kreslí sa v 2D
  ako plavba: perspektívu počíta čistá funkcia (zovšeobecnený `project()` z `src/core/river.ts`).
- **Ovládanie:** ← → plynulo do strán cez celú šírku chodby, skok. Mačka beží sama. Mňau ani pazúriky sa nepoužívajú,
  na medveďa nič nezaberie. Na mobile ten istý krížový ovládač ako na lodičke.
- **Medveď ide stále za mačkou.** Zásah (náraz do prekážky alebo dobehnutie medveďom) stojí život, prípadne zmenší
  veľkú mačku s klbkom. Hra pokračuje od posledného checkpointu a medveď začne opäť kúsok za mačkou.
- **Obsah:** prekážky v jaskynnej chodbe, pierka (1/5/10 bodov) a jedno klbko. Zlatá rybička tu nie je.
- **Dĺžka asi 2 minúty**, 3 checkpointy, prvky prídu postupne.
- **Príbeh:**
  - Level 2 skončí vstupom hlbšie do tmavej chodby (mesačný oblúk sa presunie na koniec úteku).
  - Nový level začne úvodnou scénkou: mačka sa zakráda okolo spiaceho medveďa, ten sa zobudí a zareve. Hneď potom
    začne útek, bez obrazovky s výsledkami medzi nimi.
  - Koniec: pri ústí jaskyne mačka preskočí priepasť, medveď zastane na kraji a zareve. Les za súmraku potom začína ako
    doteraz, mačka vyjde z ústia jaskyne.
- Všetka nová grafika, zvuky a hudba sú vlastné, generované skriptmi (`tools/`). Texty sú po slovensky aj po anglicky.

## Dôsledky
- `LevelDef` dostane tretí druh levelu (`chase`) a pribudne scéna `Chase`. Z plavby sa použije, čo sa dá:
  perspektíva, kormidlovanie (`steer()`), skok (`Hop`), trasa ako dátový súbor, checkpointy podľa vzdialenosti, test API
  a bot v `route.spec`. Spoločné časti (HUD, pauza, výsledky, game over, hudba, životy, body, ukladanie postupu)
  ostávajú bez zmeny alebo s malým zovšeobecnením.
- Scénky z M12 bežia v `Game` (plošinovky). Pre úvod a koniec úteku treba buď zovšeobecniť `Cutscene` pre scénu
  `Chase`, alebo napísať jednoduchú časovú os priamo v nej. Rozhodne sa v kroku úvodnej scénky.
- Posunutie čísel levelov zasiahne `LEVELS`, `STORY.SCENES` (`before`), uložený postup (kto má odomknutý les za
  súmraku alebo ďalší, nesmie prísť o odomknutie) a testy, ktoré používajú `landmarks(n)` alebo `?play=n` pre levely 3–5.
- Koniec levelu 2 sa zmení (nový cieľ namiesto `CaveExit`), takže aj `route.spec` „level 2“.
- Hrateľná naháňačka so sovou na konci levelu 1 sa nerobí. Scénka zo M12 ostáva skriptovaná.
