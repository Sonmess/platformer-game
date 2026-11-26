# ADR 0012: Rozsah Milestone 6

- Stav: prijaté (2026-11-24)

## Kontext
M5 je hotový: hra má tri levely a les za súmraku končí pri jazere, kde mačka skočí do lodičky. Príbeh tak vedie
k plavbe. Doteraz bola každá úroveň plošinovka (Arcade fyzika, dlaždicová mapa z Tiledu, kamera zboku). Plavba je
iný typ hry, preto potrebuje vlastný rámec scény.

## Rozhodnutie
- **Jeden nový level: Plavba po rieke** (level 4). Mačka sa v lodičke plaví nočnou riekou za mesiaca a uhýba
  prekážkam. Level je časťou hry ako ostatné: životy a body sa prenášajú, postup sa ukladá, dá sa vybrať na úvodnej
  obrazovke.
- **Pohľad pseudo-3D za mačkou:** rieka sa zbieha k obzoru, veci prichádzajú z diaľky a zväčšujú sa, lodička s mačkou
  (zozadu) je dole v strede. Kreslí sa v 2D (Phaser, bez 3D enginu): perspektívu počíta čistá funkcia, ktorá prevedie
  polohu na rieke (do strany, do diaľky) na miesto a mierku na obrazovke.
- **Ovládanie:** ← → plynulo kormidlujú cez celú šírku rieky, skok preskočí nízku prekážku (kmeň). Mňau ostáva —
  plaší zvieratá na vode. Lodička sa plaví sama pevnou rýchlosťou.
- **Obsah rieky:** kamene (treba obísť), plávajúce kmene (obísť alebo preskočiť), pierka na vode (1/5/10 bodov,
  životy ako doteraz), zvieratá na vode (bobor preplávajúci cez cestu — mňauknutie ho vyplaší pod vodu) a víry
  a prúdy, ktoré lodičku sťahujú nabok.
- **Zásah:** náraz stojí život (alebo zmenší veľkú mačku, ak má klbko); plavba pokračuje od poslednej bóje
  s lampášom (checkpoint).
- **Koniec:** lodička pristane pri brehu; hra pokračuje ďalej (ďalší level príde neskôr). Kým nie je, po leveli 4
  sa ukáže záverečná obrazovka. Chalúpka ako koniec hry ostáva v backlogu.
- Všetka nová grafika, zvuky a hudba sú vlastné, generované skriptmi (`tools/`).

## Dôsledky
- `LevelDef` dostane druh levelu (plošinovka / rieka); `Game` ostáva pre plošinovky a pribudne scéna `River`.
  Spoločné časti (HUD, pauza, výsledky, game over, hudba, životy, body, ukladanie postupu) sa použijú bez zmeny
  alebo len s malým zovšeobecnením.
- Rieka nie je dlaždicová mapa: trasa je dátový súbor (`src/levels/level4.json`) — zoznam vecí podľa vzdialenosti
  a polohy do strany. Kolízie sa rátajú v súradniciach rieky (čistá logika v `src/core/`, unit testy), nie Arcade
  telesami.
- Testovacie API dostane stav plavby (poloha lodičky, vzdialenosť, veci na rieke) a `route.spec` preplaví level 4
  malým botom, ako pri ostatných leveloch.
- Rieka je zatiaľ rovná (bez zákrut) — zákruty sú v backlogu.
