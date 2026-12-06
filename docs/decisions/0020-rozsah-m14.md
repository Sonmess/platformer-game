# ADR 0020: Rozsah Milestone 14 — noc v hustom lese so svetluškou

- Stav: prijaté (2026-12-06)

## Kontext
Hra má šesť levelov (M13). Backlog mal nápad na nočný level so svetluškami: tma, svetlo svetlušky ako cesta. Medzi lesom
za súmraku a plavbou je dnes skok: súmrak končí lodičkou na jazere a plavba je už hlboká mesačná noc so svetluškami pri
rieke. Hra má zatiaľ len nepriateľov a vtáčika, ktorý mačku láka preč; chýba jej niekto, kto jej pomôže.

## Rozhodnutie
- **Jeden nový platformový level: noc v hustom lese**, vložený ako level 5 medzi les za súmraku a plavbu. Ďalšie sa
  posunú (plavba = 6, svitanie = 7). Id `night`, mapa `src/levels/night.json` (kľúče starých máp ostávajú). Level je
  súčasťou hry ako ostatné: životy, body, uložený postup, výber na úvode.
- **Tma je od hustého lesa, nie od hodiny:** koruny stromov zakryjú mesiac. Preto netreba meniť mesačné svetlo na konci
  úteku pred medveďom ani tmavší les za súmraku: noc už začala, v hustom lese je len oveľa tmavšie.
- **Svetluška ako spoločníčka:** nemá meno (ani ostatné zvieratká ho nemajú), mačke sa predstaví „Ja som svetluška.“
  Letí za mačkou s pružným oneskorením a svieti okolo seba. Mačka sama vidí len malý kruh.
- **Férová tma:** tma skrýva pierka, tajné miesta a ozdoby, nikdy nie smrť. Okraje terénu majú slabý mesačný lem, jamy
  sú tmavšie, nepriatelia majú v tme svietiace oči.
- **Mňau = zablikanie:** po mňaukaní svetluška na chvíľu zažiari a jej kruh svetla sa zväčší; zaženie tvory, ktoré sa
  boja svetla. Žiadne nové tlačidlo; obmedzuje to existujúce nabíjanie mňaukania.
- **Svetlo neslabne** (žiadne dobíjanie). Keď mačka chvíľu stojí, svetluška preletí kus dopredu po trase nakreslenej
  v Tiled a vráti sa (nenápadná nápoveda).
- **Svietiace huby:** svetluška ich pri prelete zapáli a svietia až do reštartu levelu (svetelná stopa). Kontrolné body
  sú trsy veľkých húb namiesto táboráka.
- **Nové tvory:** ropucha (mačke neublíži, ale jazykom zhasne svetlušku na 2–3 s; mňau ju vyľaká, pazúr odoženie),
  pavúk na vlákne (spustí sa, keď mačka prejde popod neho, a ublíži; pazúr ho odoženie), roj môr (tlmí svetlo, zablikanie
  ho rozoženie). Z existujúcich ježko. Žiadny boss (boss ostáva len jeden, sova).
- **Obsah:** pierka (1/5/10), klbko, jedna zlatá rybička v dutom strome, ktorý sa ukáže len pri zablikaní. Dĺžka ako
  ostatné platformové levely, 5 kontrolných bodov.
- **Príbeh:**
  - Les za súmraku už nekončí lodičkou: vtáčik odletí do hustého lesa a cieľ je na jeho okraji. Lodička a scénka
    s vtáčikom (`boat-bird`) sa presunú na koniec nového levelu. Scéna pred plavbou („Pri jazere čakala lodička…“) ostáva.
  - Scéna pred levelom: vtáčik zmizol v hustom lese, kde bola taká tma, že mačka nevidela ani na krok.
  - Úvodná scénka: svetluška zamotaná v pavučine, mačka ju vyslobodí pazúrom (hrateľne), krátky rozhovor
    („Ja som svetluška.“).
  - Uprostred levelu ropucha svetlušku zhasne a mačka prejde kúsok len pri vlastných očiach.
  - Koniec: kopec nad jazerom, roj svetlušiek rozsvieti noc, dole čaká lodička s vtáčikom; svetluška si sadne na lampáš
    (svetielko lampáša na rieke je potom ona).
- Všetka nová grafika, zvuky a hudba sú vlastné, generované skriptmi (`tools/`). Texty sú po slovensky aj po anglicky.

## Dôsledky
- Level je `PlatformLevelDef` a hrá ho `Game`; pribudne vrstva tmy a svetiel (nová systémová trieda, čistá logika
  svetla a svetlušky v `src/core/`), ktorú treba strážiť testom FPS aj na telefóne.
- Vloženie levelu: `LEVEL_ORDER`, `migrateUnlocked()` (`PROGRESS.INSERTED`), názvy levelov v `texts.ts`; príbeh a testy
  už ukazujú na levely menom, ale `route.spec` má v názvoch skupín čísla (plavba, svitanie).
- Koniec levelu 3 mapy (`level3.json`, les za súmraku) sa zmení: nový cieľ a obrázok namiesto `exit-lake`, preč scénka
  `boat-bird`; mení sa aj posledný úsek `route.spec` lesa za súmraku a `levelscenes.spec`.
- Mňau v tomto leveli robí navyše zablikanie (udalosť `player:meow` už existuje, svetluška sa na ňu prihlási).
- Úvodná obrazovka berie do pozadia plošinové levely, takže sa tam objaví aj hustý les (bez vrstvy tmy).
