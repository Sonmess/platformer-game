# ADR 0025: Rozsah Milestone 19 — dotykové ovládanie 2

- Stav: **prijaté** (2026-12-21), **hotové** (2026-12-21; ostáva playtest na S24 a iPhone). Otázky rozhodol používateľ
  2026-12-21 (`docs/gameplan.md`, Milestone 19, „Rozhodnuté otázky M19“).
- Upravuje: ADR 0015 (M9), časť „Krížový ovládač + tlačidlá“.

## Kontext
Používateľ dohral celú hru na telefóne Samsung Galaxy S24 (Chrome). Pripomienky: kríž bližšie k ľavému okraju
a nižšie (na začiatku levelu zakrýva mačku), skok, mňau a pazúriky bližšie k pravému okraju, mňau a pazúriky väčšie
(~9 mm), tri návrhy vzhľadu na výber, na výsledkoch levelu „Ďalej“ vpravo a bez tlačidla „Úvod“ (stlačí sa omylom
a hráč odíde). Pauza, lodička, útek a sane sú v poriadku. Čierne pruhy po stranách ostali nevyužité.

Hra má 480 × 270 px a zväčšuje sa celá (`Phaser.Scale.FIT`). Scéna `Touch` kreslí ovládanie do plátna hry, takže
tlačidlá nemôžu do pruhov a ich veľkosť rastie s hrou (herné px). Na S24 (780 × 360 CSS px) je hra 640 × 360, pruhy
2 × 70 CSS px (~13 mm). Mňau a pazúriky majú ~7 mm, pauza ~5 mm.

## Zvážené možnosti

### Kam kresliť ovládanie
1. **Vlastná vrstva cez celú obrazovku (vybraté).** Priehľadné 2D plátno nad celým `#app` (vo vnútri prvku, ktorý
   ide na celú obrazovku) a dotyky z celej obrazovky. Scéna `Touch` ostáva „mozgom“ (režimy, pauza, `touchHeld`, test
   API), mení sa len kde kreslí a odkiaľ berie prsty. Tlačidlá môžu do pruhov; zvyšok hry sa nemení.
2. Hra cez celú šírku (`Phaser.Scale.EXPAND`): hra by na širokom telefóne videla viac sveta. Každá scéna, HUD a menu
   však počíta s 480 × 270; príliš veľký zásah. Do backlogu.
3. Ostať v plátne hry, len posunúť a zväčšiť: najjednoduchšie, ale pruhy ostanú prázdne a väčšie tlačidlá zakryjú
   viac hry. Zamietnuté.

### V čom merať veľkosť
1. **CSS px (vybraté).** Prehliadač nepozná milimetre, ale CSS px má na telefónoch skoro rovnakú fyzickú veľkosť
   (~0,16–0,18 mm). Tlačidlo je tak na každom telefóne približne rovnako veľké pod palcom.
2. Herné px (dnes): na väčšom displeji väčšie, na malom (iPhone SE) najmenšie, hoci palec je rovnaký. Zamietnuté.

### Kríž
1. **Pevný (vybraté, používateľ).** Jednoduchý, vždy na tom istom mieste.
2. Plávajúci (objaví sa tam, kam položíš palec). Pôvodne do backlogu; počas M19 pridaný ako voľba (nižšie).

## Rozhodnutie
- **M19 „Ovládanie na mobile 2“**, kroky v `docs/gameplan.md`: vrstva cez celú obrazovku, nové rozloženie (kríž
  k ľavému dolnému rohu, akcie k pravému dolnému, veľkosti v CSS px, výrez displeja), tri návrhy vzhľadu na výber,
  vibrácie s vypínačom v Nastaveniach (len kde prehliadač vibrovať vie), výsledky levelu bez „Úvodu“ (len na dotyk)
  s „Ďalej“ vpravo, koniec hry so „Skúsiť znova“ vpravo. Pauza ostáva, kde je.
- **Rozloženie počíta čistá funkcia** v `src/core/` (unit testy na S24, iPhone SE, iPhone 15 a tablete 4:3); konštanty
  v `TOUCH` (`src/config/constants.ts`).
- **Testy:** e2e na emulovanom telefóne (Chromium, CDP dotyky) aj v čiernych pruhoch; test API `touch.layout`.
  Skutočné zariadenie: playtest na S24, iPhone podľa možností kamaráta.

## Dôsledky
- `touch.spec` a ďalšie testy, ktoré berú polohy z `TOUCH.LAYOUT`, ich budú čítať z test API (rozloženie závisí od
  veľkosti obrazovky).
- Dotyky ovládania prestanú závisieť od plátna hry; menu a obrazovky ďalej ťukajú do hry ako doteraz (`onTap`).
- Klávesnica a správanie tlačidiel (podržanie, viac prstov, režimy) sa nemenia.
- Výrez displeja na iPhone sa v Chromiu emulovať nedá; overí ho len skutočný telefón.

## Doplnené počas M19 (používateľ, 2026-12-21)
- **Vzhľad ovládania:** z troch návrhov (sklo, herný panel, obrys) sa používateľovi páčili všetky, preto sú voľbou
  „vzhľad tlačidiel“ v Nastaveniach (`playerSettings.touchLook`, riadok len na dotykovej obrazovke).
- **Nastavenia:** riadkov pribudlo (vzhľad, vibrácie), preto je zoznam posúvateľný ako Odznaky (šípky, ťahanie,
  koliesko) a riadky majú väčšie rozostupy.
- **Úvod pre palce:** „Hrať“ sa na S24 trafilo až na niekoľký pokus (plocha 5,4 mm). Na dotyk je „Hrať“ veľké, level sa
  vyberá šípkami po stranách a ostatné položky sú v mriežke 2 × 2 s väčšími plochami.
- **Vzhľad tlačidiel na obrazovkách:** z návrhov (zlatý rámik, drevo, zlaté „Hrať“, minimálny) vybral používateľ
  minimálny: hlavné tlačidlo zlaté na jemnej podložke, ostatné len text; platí pre úvod, pauzu, výsledky a koniec hry.
- **Preskočenie:** namiesto dlhého nápisu „Preskočiť“ malé tlačidlo s ikonou ▶▶|.
- **Plávajúci kríž:** voľba „kríž: pevný / plávajúci“ v Nastaveniach (predvolene pevný, playtest rozhodne). Stred kríža
  tam, kde palec dopadne v ľavej časti obrazovky, smer podľa posunu, stred ide za palcom, ktorý zájde ďaleko.

## Mimo rozsahu
Širší pohľad hry (`EXPAND`), gamepad, presúvanie tlačidiel hráčom, nastavenie veľkosti / priehľadnosti
tlačidiel a rozloženie pre ľavákov (backlog).
