# ADR 0024: Rozsah Milestone 18 — úspechy a mačky (skiny)

- Stav: **návrh** (2026-12-20), čaká na odpovede na otvorené otázky v `docs/gameplan.md` (Milestone 18, „Otvorené
  otázky M18“). Kód sa zatiaľ nemení.

## Kontext
Zadanie od používateľa (2026-12-20):
1. Úspechy (achievements): míľniky, ktoré spolu vymyslíme. Keď hráč nejaký získa, ukáže sa malé okienko (asi vľavo
   hore) s obrázkom úspechu a zahrá krátky jednoduchý trilok (pár tónov), aby to hráč aj počul.
2. Zoznam úspechov v menu.
3. Niektoré úspechy by mohli odomknúť inú farbu mačky (skin). Používateľ nevie, ako by mačky iných odtieňov vyzerali,
   a bojí sa, že sa na niektorom pozadí stratia. Treba to dôkladne premyslieť.

Hra má deväť levelov troch druhov (plošinovka, loďka, útek), príbeh, tri obťažnosti, ukladá postup do `localStorage`
(`lost-cat:unlocked-level`, `lost-cat:treasures`, nastavenia). Na zbernici `src/core/events.ts` je väčšina toho, čo
úspechy potrebujú vedieť (`level:complete`, `player:die`, `coin:collect`, `treasure:collect`, `lives:change`,
`boss:*`, `home:door-shut`, `owl:scare`, `boat:crash`, `player:meow`, `player:grow` …). Zvuk a efekty ich len počúvajú.
M17 (štatistiky, ADR 0023) plánuje rovnaký prístup a nové udalosti `level:start` a `game:ready`, ktoré by úspechy tiež
použili.

## Zvážené možnosti

### Kde žije logika úspechov
1. **Systém, ktorý len počúva zbernicu (odporúčané).** Čistá logika `src/core/achievements.ts` (bez Phasera, unit
   testy) dostáva udalosti a snímku stavu a vracia, čo sa práve získalo. `src/systems/Achievements.ts` (jedna inštancia
   na celú hru, ako plánovaný `Analytics`) ju kŕmi zo zbernice, ukladá a posiela `achievement:unlock`. Herný kód úspechy
   nikdy nevolá. Nanajvýš pridá pole do existujúcej udalosti (`difficulty` v `boss:start`, `big` v `level:complete`)
   alebo pošle novú (`level:start`, zdieľanú s M17).
2. Podmienky priamo v scénach (`Game.completeLevel` by sa pýtal „je to úspech?“). Rýchle, ale rozhádže pravidlá po
   troch scénach a porušuje pravidlo „udalosti, nie odkazy“. Zamietnuté.

### Kde sa ukáže upozornenie
Hra má 480×270 px. Vľavo hore sú pierka, body a „mňau“ s lištou (asi po y = 48), vpravo hore životy, v strede hore
životy sovy počas súboja, vpravo hore aj dotykové tlačidlo pauzy (y = 44). Dole sú na telefóne krížik a tlačidlá a na
počítači zem, po ktorej mačka chodí.
1. **Vľavo hore, pod lištou mňau (odporúčané).** Panel ~172×40 px na (6, 54) vyjde zľava. V plošinovke kamera vedie
   doprava (pred mačku), takže vľavo hore je to, čo už je za mačkou. Nezakryje HUD, súboj, pauzu ani dotykové tlačidlá.
   Je to aj miesto, ktoré navrhol používateľ.
2. V strede hore. Klasické, ale tam sú životy sovy a počas scénok rámik rozhovoru.
3. Dole v strede. Zakrýva zem pod mačkou (na počítači) a je medzi palcami (na telefóne). Zamietnuté.

### Ako vzniknú mačky iných farieb (skiny)
1. **Prefarbenie za behu (odporúčané).** Mačka je vo všetkých obrázkoch nakreslená tými istými piatimi farbami
   (`tools/sprites.mjs` PALETTE `g d w p e`; `tools/chase.mjs`, `river.mjs` a `logo.mjs` ich majú skopírované). Pri
   štarte a pri zmene skinu sa každý obrázok mačky prekreslí na plátne (presná výmena farieb) a vymení sa mu zdroj
   (`TextureSource.updateSource()`, Phaser 4). Žiadne ďalšie súbory na stiahnutie, skin sa prejaví všade naraz
   (level, HUD, portrét, príbeh, menu) a zmena platí okamžite. Overené maketami (nižšie): takto vznikli.
2. Hotové obrázky pre každý skin (`tools/sprites.mjs` by zapísal `cat-idle-ginger.png` …). ~20 hárkov × počet skinov
   do stiahnutia a každá scéna by musela vyberať kľúč. Zamietnuté.
3. Tónovanie (`setTint`). Násobí farbu, takže z sivej mačky urobí len tmavšiu farebnú. Bielu alebo čiernu mačku ani
   farebné oči tak nedostaneme. Zamietnuté.

### Či sa skin na pozadí nestratí
Makety: skutočná hra (dev server, Playwright), mačka prefarbená za behu, 27 miest (3 v každom z 9 levelov) × 9
návrhov. Na každom mieste sa porovná každý pixel mačky s pixelom pozadia za ním: priemerná farebná vzdialenosť ΔE (Lab)
a podiel pixelov mačky s ΔE < 12 („splýva“), plus pomer jasu (WCAG). Mierou je pomer k dnešnej sivej mačke na tom
istom mieste: tá je overená hraním všade. Výsledky sú v gameplane („Mačky (skiny)“):
- **Ryšavá, siamská, biela, hnedá** obstoja na všetkých deviatich pozadiach (najhoršie 83 % sivej). Sneh nevadí:
  sánky sú v noci a biela je tam proti tmavej oblohe.
- **Tmavé mačky sa strácajú** v jaskyni, pri úteku, na súmraku, na kopci a na svitaní. Čistá čierna klesne na 30–40 %
  sivej. Svetlý lem (vonkajší obrys svetlejšou farbou) a biela hruď ju dvihnú na 70–79 %, stále slabšie než sivá.
- Modrá je hraničná (77–79 % v jaskyni, úteku, na kopci).

## Rozhodnutie (návrh)
- **Nový míľnik M18 „Úspechy“.** Zoznam úspechov, kroky a otvorené otázky sú v `docs/gameplan.md` (Milestone 18).
- **~20 úspechov:** príbeh, zbieranie, šikovnosť a tajné. Len to, čo hra už sleduje alebo sa dá sledovať lacno
  (počítadlo udalostí počas levelu, množina levelov v uložených dátach).
- **Upozornenie vľavo hore pod lištou mňau**, v novej scéne `Toast`, ktorá beží stále nad ostatnými (ako `Touch`).
  Viac naraz ide do radu, jedno po druhom. Počká, kým je na obrazovke rámik rozhovoru. Trilok zaznie pri ukázaní.
- **Zoznam v menu:** nová položka úvodného menu „úspechy“ (hrať · ovládanie · nastavenia · úspechy · o hre), dve
  stránky ako v O hre: „úspechy“ (zoznam so zamknutými a tajnými) a „mačky“ (výber skinu). V pauze nie.
- **Skiny za behu prefarbením**, len tie, ktoré obstoja na všetkých deviatich pozadiach: ryšavá, hnedá, siamská,
  biela (každá za jeden úspech). Tmavá mačka len ak ju používateľ chce napriek slabšiemu kontrastu, a potom len
  smokingová (biela hruď) so svetlým lemom.
- **Ukladanie** do `localStorage` pod nový kľúč `lost-cat:achievements` (verzia, získané úspechy s dátumom, množiny
  levelov pre dlhodobé úspechy). Zvolený skin je nastavenie (`playerSettings.skin`). Už uložený postup sa pri prvom
  načítaní potichu prepočíta na úspechy (napr. nájdené rybičky).
- **Zbernica:** nová udalosť `achievement:unlock` { id }. M17 ju môže merať ako doplnkovú udalosť.

## Dôsledky
- Úvodné menu má piatu položku. Posunú sa polohy (`TITLE.MENU`, tlačidlá na dotyk) a testy menu (`menu.test`,
  `title.spec`, `tap.spec`, `language.spec`; „hore od Hrať“ pristane na O hre ako doteraz).
- `level:start` (nová udalosť) pribudne už v M18, ak M17 nebude hotové skôr. Tvar je podľa katalógu M17, takže M17
  ju len prevezme.
- Prefarbenie za behu znamená, že farby mačky v nástrojoch (`sprites.mjs`, `chase.mjs`, `river.mjs`, `logo.mjs`) sa
  nesmú meniť bez úpravy tabuľky skinov. Unit test overí, že predvolené farby v kóde sedia s `PALETTE`.
- Ikony stránky a aplikácie (favicon, ikony na plochu) ostávajú sivé: sú to súbory a hra ich za behu nemení.
- Uložené úspechy prežijú aktualizáciu hry. Pribudnutie nového úspechu nič nerozbije (neznáme id sa ignorujú).

## Mimo rozsahu
Rebríčky a online úspechy, úspechy viazané na čas na hodinách hráča, nové mechaniky len kvôli úspechom (napr. mačka,
ktorá zaspí, keď stojí), skiny s novým tvarom (klobúk, obojok), meranie úspechov v štatistikách (patrí do M17).
