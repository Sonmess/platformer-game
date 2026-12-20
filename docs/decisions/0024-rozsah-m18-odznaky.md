# ADR 0024: Rozsah Milestone 18 — odznaky a odmeny (mačky iných farieb)

- Stav: prijaté a hotové (2026-12-20, verzia 2.0.0). Otázky rozhodol používateľ 2026-12-20 (`docs/gameplan.md`, Milestone 18, „Rozhodnuté
  otázky M18“).

## Kontext
Zadanie od používateľa (2026-12-20):
1. Odznaky (pôvodne „úspechy“): míľniky, ktoré spolu vymyslíme. Keď hráč nejaký získa, ukáže sa malé okienko vľavo
   hore s obrázkom odznaku a zaznie krátky trilok.
2. Zoznam odznakov v menu.
3. Niektoré odznaky odomknú inú mačku (skin), jeho „odmenu“. Používateľ sa bál, že sa mačka inej farby na niektorom
   pozadí stratí.

Hra má deväť levelov troch druhov (plošinovka, loďka, útek), príbeh, tri obťažnosti a ukladá postup do
`localStorage`. Na zbernici `src/core/events.ts` je všetko, čo odznaky potrebujú (`level:complete`, `player:die`,
`treasure:collect`, `lives:change`, `home:door-shut`); zvuk a efekty ich tiež len počúvajú. M17 (štatistiky, ADR 0023)
plánuje rovnaký prístup.

## Zvážené možnosti

### Kde žije logika odznakov
1. **Systém, ktorý len počúva zbernicu (vybraté).** Čistá logika `src/core/badges.ts` (unit testy) dostane udalosť
   a snímku stavu a vráti, čo sa práve získalo. `src/systems/Badges.ts` (jedna inštancia na celú hru) ju kŕmi zo
   zbernice, ukladá a posiela `badge:unlock`. Herný kód odznaky nevolá.
2. Podmienky priamo v scénach. Rozhádže pravidlá po troch scénach a porušuje pravidlo „udalosti, nie odkazy“.
   Zamietnuté.

### Kde sa ukáže upozornenie
Hra má 480×270 px. Vľavo hore sú pierka a „mňau“ (do y ~48), vpravo hore životy, v strede hore životy sovy, na
telefóne pauza vpravo hore a ovládanie dole.
1. **Vľavo hore pod lištou mňau (vybraté).** V plošinovke kamera vedie doprava, takže vľavo je to, čo je za mačkou.
   Nezakryje HUD ani ovládanie. Makety na 8 obrazovkách; na výsledkoch levelu sa zmestí len do 156 px šírky.
2. V strede hore: tam sú životy sovy a rámik rozhovoru. 3. Dole: zakrýva zem pod mačkou a je medzi palcami.

### Ako vzniknú mačky iných farieb
1. **Prefarbenie za behu (vybraté).** Mačka je vo všetkých obrázkoch rovnakými piatimi farbami (`tools/sprites.mjs`
   PALETTE `g d w p e`; `chase.mjs` a `river.mjs` ich majú skopírované). Pri štarte a pri zmene sa každý obrázok mačky
   prekreslí na plátne s výmenou farieb a vymení sa mu zdroj (`TextureSource.updateSource()`, Phaser 4). Žiadne
   ďalšie súbory, skin sa prejaví všade naraz.
2. Hotové obrázky pre každý skin: ~20 hárkov × skiny do stiahnutia, každá scéna by vyberala kľúč. Zamietnuté.
3. Tónovanie (`setTint`): len stmaví, bielu mačku ani iné oči nedá. Zamietnuté.

### Či sa skin na pozadí nestratí
Makety: skutočná hra, mačka prefarbená za behu, 27 miest (3 v každom leveli) × 11 návrhov. Pre každý pixel mačky
farebná vzdialenosť ΔE (Lab) od pozadia za ním, v pomere k dnešnej sivej mačke na tom istom mieste (tá je overená
hraním). Ryšavá, hnedá, siamská a biela nikde neklesnú pod 83 % sivej. Tmavé mačky sa strácajú v jaskyni, pri úteku,
na súmraku, na kopci a na svitaní (čierna 30–40 %, ani so svetlým lemom nie nad 79 %). Tabuľka je v gameplane.

## Rozhodnutie
- **M18 „Odznaky“** s 11 odznakmi (A–K v gameplane; I a J, pierka za 100 a 1001 bodov, a K, sane bez straty života, pribudli 2026-12-20). Nadpisy a popisky dodá používateľ; každý odznak má nadpis,
  popisok a obrázok.
- **Upozornenie** vľavo hore pod lištou mňau, v scéne `Toast` nad ostatnými, s radom a trilokom `badge`.
- **Menu:** položka „odznaky“ na úvode; obrazovka so stránkami „odznaky“ a „odmeny“ (výber mačky). V pauze nie.
- **Skiny prefarbením za behu:** ryšavá, hnedá, siamská, biela (2026-12-20 nahradená tmavosivou mačkou vo fraku, vybranou
  napriek slabšiemu kontrastu v noci), každá za jeden odznak; dúhová (za všetky rybičky,
  s dúhovou stopou v bežných leveloch) pribudla 2026-12-20. Tmavá mačka nie. Logo ostáva.
- **Ukladanie:** kľúč `lost-cat:badges`, zvolená mačka v nastaveniach. „Vymazať postup“ zmaže aj odznaky a vráti sivú.
- **Zbernica:** nová udalosť `badge:unlock` { id }.

## Dôsledky
- Úvodné menu má piatu položku; posunú sa polohy a testy menu.
- Farby mačky v nástrojoch (`sprites.mjs`, `chase.mjs`, `river.mjs`) sa nesmú meniť bez úpravy skinov; unit test
  overí, že sedia.
- Ikony stránky a aplikácie aj logo ostávajú sivé.
- Pribudnutie ďalšieho odznaku nič nerozbije (neznáme id sa ignorujú).

## Mimo rozsahu
Tajné odznaky, odznaky na čas, rebríčky, tmavá mačka, skiny s iným tvarom, odznaky v pauze, štatistiky odznakov.
