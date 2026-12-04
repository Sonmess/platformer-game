# ADR 0016: Rozsah Milestone 10 — slovensky aj po anglicky

- Stav: prijaté a hotové (2026-12-04)
- Nahrádza: časť ADR 0003, podľa ktorej je hra len po slovensky (dokumenty projektu ostávajú po slovensky)

## Kontext
Po M9 je hra nasadená verejne (https://lost-cat-game.vercel.app/) a karta pri zdieľaní odkazu je po anglicky („Lost Cat —
help her find a way home“). Hra je však len po slovensky, takže ju cudzinec nezahrá. Texty pre hráča (~95 riadkov:
menu, ovládanie, nastavenia, pauza, výsledky, koniec hry, záverečná obrazovka s titulkami, HUD, názvy levelov, výzva na
otočenie telefónu) sú všetky v `src/config/constants.ts`, v scénach nie je napevno žiadny. Robí sa to pred novými
levelmi, pretože každý level pridá ďalšie texty.

## Rozhodnutie
- **Dva jazyky: slovenčina a angličtina.** Slovník `sk` / `en` v jednom súbore; TypeScript stráži, aby žiadny preklad
  nechýbal (build neprejde).
- **Prvé spustenie podľa prehliadača:** slovenský alebo český prehliadač → slovenčina, všetky ostatné → angličtina.
  Potom sa voľba pamätá spolu s ostatnými nastaveniami.
- **Prepínač na dvoch miestach:** riadok „jazyk / language“ v Nastaveniach a skratka „SK | EN“ v rohu úvodnej obrazovky,
  aby ju cudzinec našiel bez čítania slovenského menu (myšou, ťuknutím aj klávesom).
- **Stránka po anglicky:** názov v záložke, popis a karta pri zdieľaní odkazu sú v angličtine (pre vyhľadávače a
  sociálne siete); `<html lang>` a názov v záložke sa po prepnutí hry zmenia na zvolený jazyk.
- **Dokumenty projektu ostávajú po slovensky** (README, docs/); pre itch.io a podobne pribudne krátky anglický popis hry.

## Dôsledky
- Scény berú texty zo slovníka aktuálneho jazyka; zmena jazyka prekreslí úvodnú obrazovku (ako prepínač dotykového
  ovládania), ostatné scény sa pri ďalšom otvorení nakreslia už v novom jazyku.
- Anglické texty majú inú dĺžku: každá obrazovka sa skontroluje na screenshote v oboch jazykoch (aj na telefóne);
  obmedzenia písma platia ďalej (veľké Z vyzerá ako 2, veľké C ako 0, mäkčene na 16 px veľkých písmenách).
- E2e testy bežia s pevnou slovenčinou (headless prehliadač je anglický); nové testy pre prepínač a angličtinu.
- Nový text v hre odteraz znamená dva preklady.
