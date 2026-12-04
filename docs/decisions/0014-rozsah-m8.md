# ADR 0014: Rozsah Milestone 8

- Stav: prijaté (2026-12-04), hotové (2026-12-04)

## Kontext
M7 je hotový, hra sa dá dohrať od úvodnej obrazovky po „Mačka je doma!“. Úvodná obrazovka však hráča hneď zahltí:
názov, päť riadkov ovládania v paneli, výber levelu a „Enter = hrať“ naraz. Hudbu sa dá len vypnúť klávesom M,
hlasitosť nastaviť nejde a postup sa nedá vymazať. Pozadie úvodu ukazuje iba les z levelu 1, hoci hra má päť levelov.

## Rozhodnutie
- **Hlavné menu namiesto textu.** Pod názvom len tri položky: **Hrať / Pokračovať** (výber levelu ← → ostáva v tomto
  riadku), **Ovládanie**, **Nastavenia**. ↑ ↓ vyberá, Enter potvrdí, Esc vráti späť. Len klávesnica, ako doteraz.
- **Obrazovka Ovládanie:** klávesy rozdelené do skupín (pohyb, schopnosti, na lodičke, ostatné) a cieľ hry; pri
  schopnostiach malé animované mačky (skok, mňau, pazúriky, šplhanie).
- **Obrazovka Nastavenia:** hlasitosť **hudby** a **zvukov** zvlášť (0–100 % po 10 %, zmena počuť hneď) a **Vymazať
  postup** (s potvrdením). Nastavenia sa ukladajú v prehliadači ako postup. Kláves M ostáva rýchlym vypnutím hudby.
  Neskôr sem môžu pribudnúť ďalšie nastavenia (napríklad obtiažnosť).
- **Pozadie úvodu sa prelína cez levely:** les → jaskyňa → les za súmraku → svitanie a znova, aj s pásom terénu, po
  ktorom beží mačka. Ukazuje všetky plošinové levely od začiatku (navnadí, čo hráča čaká). Plavba po rieke má iný
  pohľad, preto v prelínaní nie je. Prelínanie je nezávislé od výberu levelu šípkami.

## Dôsledky
- Úvodná obrazovka dostane jednoduchý systém menu (výber položky, podobrazovky, návrat späť); logika výberu v
  `src/core/` (unit testy), aby sa dala testovať bez Phaseru.
- Hlasitosť hudby a zvukov sa stane nastavením hráča: `Music` a `Audio` ju násobia k hlasitosti jednotlivých skladieb
  a zvukov. Uložené nastavenia sa čítajú pri štarte hry.
- Vymazanie postupu zmaže odomknuté levely aj nájdené zlaté rybičky; nastavenia zvuku ostanú.
- Úvod bude naraz držať pozadia viacerých levelov: treba overiť, že FPS ostáva ~60.
