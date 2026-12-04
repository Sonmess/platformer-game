# ADR 0015: Rozsah Milestone 9

- Stav: prijaté (2026-12-04)
- Nahrádza: časti ADR 0003 „Mobil: len klávesnica“ a „Nasadenie: lokálne demo“

## Kontext
Po M8 je hra dohrateľná od úvodnej obrazovky po „Mačka je doma!“, ale len s klávesnicou. Pred ďalšími levelmi ju chceme
dať hrať aj na mobile a nasadiť na verejný hosting zadarmo, aby sa dala vyskúšať na skutočnom telefóne. Tým bude
hotová prvá jednoduchá verzia hry.

## Rozhodnutie
- **Len na šírku.** Hra je 16:9; na výšku ukáže výzvu „Otoč telefón“ a pozastaví sa.
- **Krížový ovládač + tlačidlá** v leveloch: vľavo polopriesvitný kríž (do strán beh, hore a dolu šplhanie), vpravo
  tlačidlá skok, mňau a pazúriky, hore pauza. Na lodičke to isté: kríž kormidluje, skok a mňau. Viac prstov naraz
  (beh + skok). Tlačidlá posielajú tie isté akcie ako klávesy, takže hra sa správa rovnako.
- **Menu a obrazovky ťukaním:** položky úvodného menu, nastavenia, pauza, výsledky, koniec hry aj záverečná obrazovka sa
  ovládajú ťuknutím.
- **Zobrazenie tlačidiel:** automaticky na dotykových zariadeniach; v Nastaveniach prepínač „dotykové ovládanie:
  automaticky / vždy / nikdy“ (napr. tablet s klávesnicou).
- **Celá obrazovka:** prvé ťuknutie na úvode prepne hru na celú obrazovku (a kde to prehliadač dovolí, zamkne na šírku).
- **Nasadenie ako posledný krok:** produkčný build pripravený na verejný hosting (relatívne cesty, ikona, názov,
  nastavenia pre mobil) a návod v README pre GitHub Pages alebo itch.io. Samotné nasadenie a účet ostávajú na hráčovi.

## Dôsledky
- Vstup dostane druhý zdroj popri klávesnici: dotykové tlačidlá (scéna nad hrou) zapisujú do toho istého stavu ako
  klávesy; logika rozloženia a zásahov tlačidiel v `src/core/` (unit testy).
- Úvodné menu, nastavenia a ostatné obrazovky dostanú klikateľné oblasti; klávesnica ostáva rovnaká.
- Testy simulujú dotyk (Playwright touch) na emulovanom telefóne; reálne zariadenie overuje playtest.
- Test API ostáva len vo vývojovom režime; produkčný build ho nemá.
- Gamepad ostáva v backlogu.
