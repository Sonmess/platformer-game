# platformer-game — Zatúlaná mačka

**Zatúlaná mačka** (po anglicky **Lost Cat**) je 2D plošinovka do webového prehliadača, na počítači aj na telefóne,
s parallax scrollovacím pozadím. Cieľom je hra, ktorá sa hrá plynulo a vyzerá profesionálne. Hrá sa na
[lost-cat-game.vercel.app](https://lost-cat-game.vercel.app/).

**Stav:** Milestone 8 je hotový (úvodná obrazovka s menu, ovládaním a nastaveniami), M9 je hotový (hra na mobile s dotykovým ovládaním, nasadená na [lost-cat-game.vercel.app](https://lost-cat-game.vercel.app/)), M10 je hotový (slovenčina aj angličtina), M11 (ľahšia hra: zvuky v OGG a MP3), M12 (príbeh s modrým vtáčikom: scény medzi levelmi a scénky v leveloch), M13 (útek pred medveďom), M14 (noc v hustom lese so svetluškou), M15 (výstup do kopca za prvého svetla) a M16 (zjazd na saniach) sú hotové a hra je dohraná od začiatku do konca — **Zatúlaná mačka** má deväť levelov: dlhý **les** (~12 obrazoviek, 6 checkpointov)
s ježkami, vranami a hadíkmi, pohyblivými a prepadávacími plošinami, lianami a stromami na šplhanie, **jaskyňu**
(~10 obrazoviek, 6 checkpointov) s vlastným terénom, pozadím a hudbou, padajúcimi stalaktitmi, tajnou miestnosťou so zlatou
rybičkou a tmavým ústím hlbšie do jaskyne, **útek pred medveďom** (~2 minúty, 3 checkpointy) — iný typ hry: pohľad
spredu, mačka beží chodbou k hráčovi a za ňou dupe medveď, ktorého zobudila; vyhýba sa balvanom a stalaktitom,
preskakuje kamienky, korene a pukliny, po tretine sa zošmykne žľabom do hlbín, po dvoch tretinách sa za ňou zrúti strop
a beží stále rýchlejšie, až skokom cez priepasť vybehne z jaskyne, potom **les za súmraku** (~11 obrazoviek,
3 checkpointy) s mesiacom a hviezdami, večernou hudbou a netopiermi, ktorý sa končí na okraji hustého lesa, **noc v hustom
lese** (~11 obrazoviek, 7 checkpointov): pod korunami je tma, mačka vidí len kúsok okolo seba a cestu jej svieti svetluška,
ktorú vyslobodí z pavučiny; svetluška rozsvecuje huby, ropuchy ju jazykom zhasínajú, mory jej svetlo tlmia a pavúky sa
spúšťajú z tmy, na kopci nad jazerom príde jej roj, noc sa rozplynie a dole čaká lodička, **plavbu po
rieke** (~100 s, 5 bójí): pohľad zozadu za lodičkou, kormidlovanie medzi kameňmi, kmeňmi, bobrami, prúdmi a vírmi,
vodopád v polovici a živé brehy so zvieratkami, **výstup do kopca** (~5 obrazoviek na šírku a 4 na výšku,
5 checkpointov): od móla, kde lodička pristála, hore lesom, skalnou stenou, suťou a hrebeňom, sova útočí z diaľky
a na hrebeni fúka vietor, **zjazd na saniach** (~1 minúta, 4 checkpointy): pohľad z boku, mačka nájde
na vrchu sane a zjazdí kopec snehom, ktorý sa dolu topí a mení na les — preskakuje kamene, pne a potok, krčí sa pod
konármi, brzdí pred snehom padajúcim zo smrekov a mňauknutím plaší zajaca a srnku, na rozdvojení vedie skok na
hornú cestu k zlatej rybičke v záveji, a nakoniec **svitanie** (~8 obrazoviek, 5 checkpointov): od úpätia kopca
lesom, ktorý sa postupne rozjasňuje do ranného slnka, s balvanom, za ktorým je zlatá rybička, výťahom na útes a súbojom
so sovou pred chalúpkou, kde mačka býva. Po krátkom epilógu (mačka pri miske, vtáčik na parapete) hra končí obrazovkou
„Mačka je doma!“ so súhrnom celej cesty; potom sa pod logom hry, na ktoré priletí vtáčik, ukážu titulky.

Úvodná obrazovka má namiesto nadpisu **logo** — „Zatúlaná mačka“ po slovensky, „Lost Cat“ po anglicky — na ktorom sedí
mačka a na ktoré pri prvom zobrazení priletí modrý vtáčik; potom ožijú (žmurkajú, vtáčik čviriká, mačka švihá chvostom).
Pod logom je menu **Hrať / Pokračovať** (s výberom odomknutého levelu), **Ovládanie** (klávesy v skupinách s malými
animovanými mačkami) a **Nastavenia** (hlasitosť hudby a zvukov zvlášť, dotykové ovládanie, jazyk, obtiažnosť, vymazanie postupu);
v pozadí sa prelínajú lesy a jaskyňa zo všetkých plošinových levelov. Pauza (Esc alebo P) má vlastné menu
**Pokračovať / Ovládanie / Nastavenia / Úvodná obrazovka**: ovládanie práve hraného druhu levelu (plošinovka, lodička,
útek, sane) a nastavenia bez vymazania postupu (hlasitosť, dotykové ovládanie a jazyk platia hneď, obtiažnosť od novej hry
alebo opakovania po prehre). Hra si pamätá odomknuté levely a nastavenia. Mačka začína podľa obtiažnosti s 5 (ľahká),
3 (normálna) alebo 1 (ťažká) životmi (pierkami si môže nazbierať až 9), má mňaukanie, pazúriky a klbko vlny ako power-up; životy a body sa
prenášajú do ďalšieho levelu. Postup a rozhodnutia: [`docs/gameplan.md`](docs/gameplan.md).

Hra je po slovensky aj po anglicky (M10): pri prvej návšteve si jazyk vyberie podľa prehliadača (slovenčina a čeština →
slovensky, inak anglicky), zmeniť sa dá v **Nastaveniach** (aj v pauze uprostred levelu) alebo skratkou „SK | EN“ na úvodnej obrazovke. Stránka hry
(názov, popis, karta odkazu) je po anglicky.

## In English

Krátky anglický popis, napríklad pre itch.io alebo pri zdieľaní hry:

> **Lost Cat** is a pixel art platformer you play in your browser, on a computer or a phone. A little cat has lost her
> way, so help her find a way home: through a sunny forest, a cave full of falling stalactites, a run from a bear she
> woke up deep in the cave, a forest at dusk with bats, a pitch-dark night
> in the deep woods where a firefly lights her way, a boat ride down a river with a waterfall, a climb up a tall hill
> at first light with an owl swooping from afar, a sled ride down the snowy hill into the forest, and a dawn walk to her cottage, where an owl guards the way. Scare enemies with a meow, chase them off with your claws, climb vines and
> trees, collect feathers for extra lives and look for hidden golden fish. Nine levels, original pixel art, music and
> sounds; English and Slovak. Free to play.
>
> **Controls:** ← → or A D run · Space / ↑ / W / Z jump (hold for higher) · ↑ ↓ climb at a vine or a tree · X meow ·
> C claws · Esc or P pause · M music on/off. Running from the bear ← → move across the tunnel and jump leaps over
> pebbles, roots and cracks. On the boat ← → steer, jump hops over logs and X makes beavers dive. On the sled → pushes
> off, ← brakes, ↓ ducks under branches, jump hops rocks and pits and X sends animals off the track.
> On a phone (held sideways): the cross on the left runs and climbs, the big button jumps, the cat head meows, the claws
> button scratches, ‖ pauses (running from the bear and on the boat the cross only goes sideways; on the sled the cross
> pushes, brakes, ducks and jumps).
>
> Play: https://lost-cat-game.vercel.app/

## Ovládanie

| Kláves | Akcia |
|---|---|
| ← → alebo A D | beh |
| Medzerník, ↑, W alebo Z | skok (dlhším podržaním vyššie) |
| ↑ / W a ↓ / S pri liane alebo kmeni | chytiť sa a šplhať hore / dole (pri liane a kmeni skáče len medzerník) |
| Medzerník pri šplhaní | so smerom = odraz do strany, bez smeru = pustiť sa |
| X | mňau (vystraší nepriateľov pred mačkou; potom ~2 s nabíjanie) |
| C | útok pazúrikmi (zasiahnutý nepriateľ utečie z levelu) |
| Esc alebo P | pauza s menu Pokračovať / Ovládanie / Nastavenia / Úvodná obrazovka (v pauze Esc / P = pokračovať, Q = úvodná obrazovka) |
| M | hudba zapnúť / vypnúť |
| ↑ ↓ (W S) | výber položky v menu úvodnej obrazovky a v nastaveniach |
| Enter | potvrdiť: hrať / pokračovať, otvoriť Ovládanie alebo Nastavenia (na úvodnej obrazovke) |
| ← → | výber z odomknutých levelov (na riadku Hrať), hlasitosť a Áno / Nie (v nastaveniach) |
| Esc | späť z Ovládania a Nastavení do menu (na úvodnej obrazovke aj v pauze) |
| Enter / R / Esc | ďalší level / ten istý level znova / úvodná obrazovka (na obrazovke s výsledkami) |
| Enter alebo Esc | úvodná obrazovka (na záverečnej obrazovke „Mačka je doma!“) |

Pri úteku pred medveďom (level 3) mačka beží sama: ← → (A D) ju posúvajú naprieč chodbou, medzerník / ↑ / W / Z = skok
(cez kamienky, korene a pukliny; v žľabe sa skákať nedá). Mňau ani pazúriky tam nie sú.

Na lodičke (level 6): ← → kormidlujú, medzerník / ↑ / W / Z = skok lodičky (cez kmeň), X = mňau (bobor sa ponorí).

Na saniach (level 8): → = odraz (rozbeh), ← = brzda, ↓ = prikrčiť sa pod konár, medzerník / ↑ / W / Z = skok (cez
kameň, peň, kmeň a jamu; hrčka len spomalí), X = mňau (zajac a srnka zutekajú z dráhy). Pazúriky tam nie sú.

### Na mobile

Na dotykovom zariadení sa hrá na šírku (na výšku hra požiada o otočenie a level sa pozastaví). Tlačidlá sa ukážu samy;
v **Nastaveniach** sa dá zvoliť *dotykové ovládanie: automaticky / vždy / nikdy*.

| Tlačidlo | Akcia |
|---|---|
| kríž vľavo dole | beh doľava / doprava; hore / dole = šplhanie po liane a kmeni (hore neskáče) |
| veľké tlačidlo vpravo dole | skok (dlhším podržaním vyššie; pri šplhaní so smerom odraz do strany) |
| hlávka mačky | mňau |
| pazúriky | útok pazúrikmi |
| ‖ vpravo hore | pauza |

Pri úteku pred medveďom kríž posúva mačku len doľava / doprava, ostáva skok a pauza. Na lodičke kríž len kormidluje
doľava / doprava a pazúriky chýbajú. Na saniach kríž doľava brzdí, doprava odráža, dole krčí a hore skáče; pazúriky
chýbajú. Menu, nastavenia, pauza, výsledky aj koniec hry sa
ovládajú ťuknutím; prvé ťuknutie na úvodnej obrazovke zapne celú obrazovku (kde to prehliadač dovolí).

Cieľom je priviesť mačku domov: dobehnúť do jaskyne na konci lesa, jaskyňou hlbšie do tmy, pred medveďom von z jaskyne, lesom za súmraku do hustého lesa, nocou so svetluškou k jazeru,
kde čaká lodička, po rieke k mólu pod vysokým kopcom, hore na kopec, na saniach dolu a za svitania až k chalúpke. Cestou zbieraj pierka (modré 1 bod, strieborné 5, zlaté 10; každých 50 bodov pridá život, až do 9), ohniská sú checkpointy. Ježka a vranu
sa nedá zašliapnuť — mňauknutie ich na pár sekúnd vystraší a vtedy sa dá cez ne prejsť. Pazúrikmi (C) sa dá vrana hneď vyhnať z levelu; ježko
utečie, len keď je zvinutý od strachu — nevystrašený mačku popichá. Hadík mňaukania sa nebojí: v pravidelnom cykle
sa zastaví, nafúkne kapucňu a vystrekne okolo seba fialový oblak jedu — pazúrikmi ho treba vyhnať v chvíľke pokoja
medzi vlnami. Dosky s puklinami
sa pod mačkou po chvíli zrútia. Ružové klbko vlny mačku „nafúkne“ — zásah ju potom len zmenší. Po lianach a kmeňoch stromov sa dá šplhať
(na kmeň sa mačka chytí aj skokom proti nemu); na ich vrchoch bývajú vzácnejšie pierka. S klbkom siahnu pazúriky o kúsok ďalej. Mačka začína s 3 životmi (hlávky vpravo hore), pierkami ich môže mať až 9;
keď dôjdu, hra končí a level začína odznova. Ohnisko sa zapáli, aj keď ho mačka iba preskočí. V jaskyni visia zo stropu
stalaktity: keď pod nimi mačka prebehne, zatrasú sa a spadnú — treba bežať ďalej, nie zastať. Niekde v jaskyni je
tajná miestnosť so zlatou rybičkou; hra si nájdené poklady pamätá. V lese za súmraku visia pod rímsami netopiere:
keď mačka prejde pod nimi, prebudia sa a strmhlav zletia — treba bežať ďalej, alebo ich mňauknutím vyplašiť späť
na konár. Aj tu je ukrytá zlatá rybička.

Hlboko v jaskyni mačka zobudí medveďa a uteká pred ním chodbou k ústiu jaskyne. Beží sama, treba ju len posúvať
naprieč a skákať: balvany obísť (náraz stojí život), kamienky a korene obísť alebo preskočiť (zakopnutie ju spomalí a
medveď sa priblíži — druhé zakopnutie, kým je blízko, a medveď ju chytí), pukliny cez celú chodbu preskočiť a pred
stalaktitmi, ktorých tieň na zemi rastie, uskočiť nabok. Po tretine sa dno zlomí do mokrého žľabu, mačka sa šmýka do
hlbín a odvtedy beží rýchlejšie; po dvoch tretinách sa za ňou zrúti strop a beží ešte rýchlejšie. Svietia kryštály,
z povaly vzlietajú netopiere a pri ústí jaskyne mačka skočí cez priepasť (keď hráč nestihne, skočí sama) — medveď
zastane na kraji a zareve. Checkpointy sú dvojice kryštálov, ktoré sa rozsvietia.

Za lesom za súmraku je **noc v hustom lese**. Mačka v tme vidí len kúsok okolo seba; na začiatku roztrhne pazúrikmi
pavučinu so svetluškou, ktorá potom letí s ňou a svieti jej na cestu. Mňauknutie svetlušku rozžiari (vidno ďalej), keď
mačka chvíľu stojí pri jame alebo rímse, svetluška jej odletí ukázať cestu. Svietiace huby sa od svetlušky rozsvietia a
svietia ďalej; checkpointy sú trsy veľkých húb. V tme svietia len oči: ropucha svetlušku jazykom zhasne (mňauknutie, kým
sa nafukuje, ju zastaví), pavúk sa spustí na mačku, ktorá pod ním zastane, a mory sa zletia k svetluške a jej svetlo
stlmia (mňauknutie ich rozoženie). Jedna ropucha zhasne svetlušku na dlhšie a kúsok cesty ide mačka len pri vlastných
očiach. V dutom strome sa skrýva zlatá rybička — ukáže sa, len keď pri ňom svetluška zažiari. Na kopci nad jazerom
príde svetluškin roj, noc sa rozplynie a dole pri jazere čaká lodička s vtáčikom; svetluška si sadne na jej lampáš.

Na konci noci mačka odpláva po rieke. Lodička sa plaví sama, treba ju kormidlovať: kameňom sa vyhnúť, cez kmene
preskočiť, na bobry mňauknúť (ponoria sa), proti prúdom kormidlovať a vírom sa vyhnúť — ich oko lodičku stiahne pod
vodu. Náraz stojí život, plavba pokračuje od poslednej bóje s lampášom. V polovici lodička spadne z vodopádu a ďalej
ide rýchlejšie. Na vode plávajú pierka a klbko; na brehoch pobehujú ježkovia, bobry a srnky, húkajú sovy a blikajú
svetlušky. Plavba končí pri móle.

Pri móle sa svetluška s mačkou rozlúči a mačka **vystupuje do kopca** — vysokého levelu, kde sa ide najmä hore:
po schodoch pod smrekmi, lesom na svahu (kmeň, liany, ježko), skalnou stenou (liany, rímsy, výťah), suťou
s prepadávacími skalami a hadíkom a nakoniec po hrebeni. Nebo sa s výškou rozjasňuje. Na otvorených miestach útočí
**sova z diaľky**: krúži v pozadí, zahúka (pri okraji obrazovky sa ukážu jej oči so šípkou, odkiaľ príde), zamieri
tam, kde mačka o chvíľu bude, a strmhlav preletí. Treba zastať alebo sa otočiť, skryť sa pod smrek alebo previs,
alebo ju mňauknutím vyplašiť, kým mieri. Útočí aj na mačku, ktorá šplhá. Na hrebeni fúka **vietor** v nárazoch —
tráva a lístie ho ohlásia, skok cez medzeru treba stihnúť v bezvetrí. V pukline skalnej steny je zlatá rybička.
Cestou hore čaká vtáčik; na vrchu si sova sadne na suchý strom, sľúbi, že sa ešte stretnú, a v doline sa ukáže dym
z komína.

Na vrchu kopca nájde mačka pri drevenej tabuli staré sane, odtlačí ich a **zjazdí na nich kopec** (pohľad z boku).
Sane idú samy, strmším svahom rýchlejšie; šípka doprava ich rozbehne, doľava brzdí. Kameň, peň a kmeň treba preskočiť,
pod nízkym konárom sa prikrčiť — náraz stojí život (veľká mačka s klbkom sa len zmenší). Hrčka iba spomalí. Na ľade sa
ide rýchlejšie, v prašane a neskôr v blate a tráve pomalšie. Zo smrekov padá sneh: keď sa konár zatrasie, treba pribrzdiť.
Zajac a srnka vybehnú na dráhu — mňauknutie ich vyplaší. Z mostíkov sane preletia cez jamy samy; potok v lese treba preskočiť. Na
rozdvojení vynesie skok z dlhého mostíka sane na hornú cestu po snehových rímsach — v záveji na nej je skrýša so zlatou
rybičkou. Dolu sa sneh topí a mení na les. Na úpätí sane zastanú v kope lístia a mačka ďalej ide pešo.

Za svitania mačka zíde z kopca a lesom, ktorý sa s každým krokom rozjasňuje, ide domov. Cestou je balvan s puklinou —
tri údery pazúrikmi ho rozbijú a za ním je zlatá rybička. Pred chalúpkou čaká **sova**: keď mačka vojde na jej
čistinku, obrazovka sa zastaví a začne súboj. Sova krúži vysoko, zahúka a na zemi sa ukáže oranžová značka — o chvíľu
tam strmhlav zletí, treba uskočiť. Keď mačku minie, zasekne pazúry do zeme a vtedy ju pazúriky zrania. Po troch zásahoch
odletí (s každým zásahom je rýchlejšia, s posledným životom zlieta dvakrát po sebe) a cesta k chalúpke je voľná. Mačka
dôjde k dverám, vojde dnu — a je doma.

## Technológie

- [Phaser 4](https://phaser.io/) (Arcade Physics)
- TypeScript + Vite
- Playwright (automatické testy a screenshoty)

## Spustenie

```bash
npm install
npm run dev        # vývojový server (http://localhost:8080)
npm run build      # typecheck + produkčný build
npx playwright install chromium   # raz, pred prvými testami
npm test                          # unit (Vitest) + e2e (Playwright)
npm run test:unit                 # len unit testy
npm run test:e2e                  # len Playwright scenáre
npm run test:prod                 # produkčný build na emulovanom telefóne (z podpriečinka, ako na GitHub Pages)
```

### Ladenie levelov (len vo vývojovom serveri)

Miesto v leveli sa označuje **úsekom** a **stĺpcom**, napríklad „L1-C st. 152 r. 9“:

- **Úsek** = od checkpointu po checkpoint: A je od štartu po prvý checkpoint, B od prvého po druhý a tak ďalej.
  Na rieke sa delí podľa bójí, pri úteku pred medveďom podľa checkpointov.
- **st.** = stĺpec dlaždice zľava (od 0), **r.** = riadok zhora (od 0), rovnako ako v Tiled.

Pomôcky:

- `http://localhost:8080/?play=forest&at=C` — level začne pri checkpointe, ktorým začína úsek C (rovnako `?play=river&at=B`,
  `?play=bear&at=D`). Názvy levelov: forest, cave, bear, dusk, night, river, hill, sled, dawn.
- **G** v hre (alebo `&grid` v adrese) — prekrytie: kde je mačka („L1-C · st. 152 · r. 14“), pravítko stĺpcov, hranice
  úsekov a dlaždica pod myšou. Na rieke a v úteku ukazuje vzdialenosť `z`.
- `node tools/level-maps.mjs` (pri bežiacom `npm run dev`) — prehľadové mapy všetkých levelov do `tools/out/maps/`
  (`L1-forest.png` …): každý úsek ako jeden pás so stĺpcami, riadkami a vyznačenými nepriateľmi, pierkami, plošinami a scénami.
  `node tools/level-maps.mjs hill` nakreslí len jeden level.

## Nasadenie (hosting zadarmo)

Hra je po builde len statická stránka (HTML, JS, obrázky, zvuky) — netreba žiadny server, stačí ju niekam nahrať.
Cesty sú relatívne (`base: './'` vo `vite/config.prod.mjs`), takže funguje aj v podpriečinku (napr.
`https://meno.github.io/platformer-game/`). Produkčný build neobsahuje testovacie API ani skratku `?play`.

```bash
npm run build      # → priečinok dist/ (~8 MB: hudba a zvuky v OGG aj MP3)
npm run preview    # vyskúšať build lokálne (http://localhost:4173)
```

Veľkosť hry (M11): hudba a zvuky sú v OGG a MP3 namiesto WAV a prehliadač si stiahne len jeden formát.

| | pred M11 (WAV) | po M11 |
|---|---|---|
| priečinok `dist/` | ~13 MB | ~6 MB (oba formáty; so siedmimi levelmi po M14 7,6 MB, s ôsmimi po M15 8,2 MB, s deviatimi po M16 8,5 MB) |
| hráč stiahne spolu (nezbalené) | ~13 MB | ~3,4 MB (po M14 4,3 MB, po M15 4,6 MB, po M16 5,2 MB) |
| z toho pred úvodnou obrazovkou | ~13 MB | ~2,3 MB (hudba levelov ~1,1 MB sa dotiahne na pozadí) |
| cez sieť pred úvodom (JS zbalené gzipom: ~0,4 MB namiesto 1,7 MB) | ~11,7 MB | ~1,2 MB |

### Vercel (tu beží hra)

Hra je nasadená na [lost-cat-game.vercel.app](https://lost-cat-game.vercel.app/). Nový projekt na Verceli: **Add New →
Project**, importuj repozitár z GitHubu; Vercel rozpozná Vite sám (*Build Command* `npm run build`, *Output Directory*
`dist`), netreba žiadny `vercel.json`. Projekt prepojený s GitHubom nasadí každý push na `main`. Pri inej adrese treba
v `index.html` prepísať plnú adresu v značkách karty odkazu (pozri nižšie).

### GitHub Pages (cez GitHub Actions)

1. Na GitHube v repozitári: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Vytvor súbor `.github/workflows/deploy.yml`:

   ```yaml
   name: Nasadenie na GitHub Pages
   on:
     push:
       branches: [main]
     workflow_dispatch:
   permissions:
     contents: read
     pages: write
     id-token: write
   concurrency:
     group: pages
     cancel-in-progress: true
   jobs:
     deploy:
       runs-on: ubuntu-latest
       environment:
         name: github-pages
         url: ${{ steps.deployment.outputs.page_url }}
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with:
             node-version: 22
             cache: npm
         - run: npm ci
         - run: npm run build
         - uses: actions/upload-pages-artifact@v3
           with:
             path: dist
         - id: deployment
           uses: actions/deploy-pages@v4
   ```

3. Commitni a pushni na `main`. V záložke **Actions** sa spustí nasadenie; po ~1–2 minútach je hra na
   `https://<meno>.github.io/<repozitár>/` (adresa je aj v **Settings → Pages**). Každý ďalší push na `main` ju
   aktualizuje; ručne sa dá spustiť cez **Actions → Nasadenie na GitHub Pages → Run workflow**.

### itch.io

1. `npm run build`, potom zabaľ **obsah** priečinka `dist` (nie priečinok samotný — `index.html` musí byť v koreni zipu):

   ```powershell
   Compress-Archive -Path dist\* -DestinationPath lost-cat.zip -Force
   ```

2. Na itch.io: **Create new project** → *Kind of project*: **HTML** → nahraj `lost-cat.zip` a zaškrtni
   **This file will be played in the browser**.
3. *Embed options*: rozmer **960 × 540** (16:9), zapni **Fullscreen button** a **Mobile friendly** s orientáciou
   **Landscape**. Ulož ako *Draft*, vyskúšaj a potom prepni na *Public*.

### Náhľad odkazu a propagačné obrázky

Pri zdieľaní odkazu (Messenger, WhatsApp, Slack, Facebook, X) sa ukáže karta s obrázkom `public/og-image.png`
(1200 × 630), názvom a popisom z `index.html`. Sociálne siete potrebujú plnú adresu, preto je v `index.html`
`https://lost-cat-game.vercel.app/` — pri inej adrese ju treba prepísať (značky `og:url`, `og:image`, `twitter:image`).
Kartu po nasadení overíš napr. na [opengraph.xyz](https://www.opengraph.xyz/).

V priečinku `promo/` (do hry sa nenasadzuje) sú obrázky na propagáciu: `itch-cover.png` (630 × 500, obal na itch.io),
`logo-square.png` (512 × 512, štvorcové logo, napr. ikona projektu) a `banner.png` (1440 × 480). Všetky kreslí hra
sama — začiatok lesa za súmraku (level 4: ústie jaskyne, mesiac, netopier pod rímsou, pierka, mačka), nad ním anglické logo (písmená, mačka a vtáčik ako na úvodnej
obrazovke) a podnadpis „help her find a way home“ (náhľad odkazu má navyše výzvu „play free in your browser“):

```bash
npm run dev            # v jednom termináli (skript potrebuje vývojový server)
node tools/promo.mjs   # v druhom: prekreslí og-image.png a promo/
```

### Na telefóne

Na dotykovom zariadení sa samé zobrazia dotykové tlačidlá (v Nastaveniach sa dá zvoliť *vždy / nikdy*). Hra sa hrá na
šírku; prvé ťuknutie na úvodnej obrazovke požiada o celú obrazovku. Zvuk sa v prehliadačoch zapne až po prvom ťuknutí
alebo stlačení klávesu.

- **iPhone:** žiadny prehliadač na iPhone celú obrazovku nedovolí. Hra preto v prehliadači na iPhone ukáže na úvodnej
  obrazovke kartu „Hraj na celú obrazovku“ s postupom **Zdieľať → Pridať na plochu**; hra spustená z ikony na ploche
  sa otvára bez lišty prehliadača, na celú obrazovku a na šírku. Karta sa zavrie tlačidlom „Rozumiem“ (alebo Enter /
  Esc) a už sa neukáže. Hra z plochy má na iPhone vlastné úložisko — postup z prehliadača sa do nej neprenesie.
  Kontrolný zoznam pre skúšku na skutočnom iPhone: [`docs/test-iphone.md`](docs/test-iphone.md).
- **Android:** v Chrome, Edge a Samsung Internet sa hra dá nainštalovať ako aplikácia. Keď to prehliadač ponúkne,
  úvodná obrazovka ukáže kartu „Nainštaluj si hru“ — „Inštalovať“ otvorí inštaláciu prehliadača, „Teraz nie“ kartu
  zavrie natrvalo. Nainštalovaná hra sa spúšťa rovno na celú obrazovku a na šírku. (Firefox inštaláciu neponúka.)

## Štruktúra repozitára

| Cesta | Obsah |
|---|---|
| `docs/gameplan.md` | Plán hry, aktuálny míľnik a otvorené otázky |
| `docs/backlog.md` | Nápady a úlohy na neskôr |
| `docs/decisions/` | Rozhodnutia (ADR) |
| `src/` | Hra: `config` (ladiace konštanty), `core` (eventy, stav), `scenes`, `entities`, `systems` (vstup, kamera, parallax, efekty, zvuk) |
| `src/levels/level1.json`, `level2.json`, `level3.json`, `night.json`, `hill.json`, `sled.json`, `level5.json` | Plošinové levely (Tiled JSON): les, jaskyňa, les za súmraku, noc v hustom lese (kreslí ju `tools/night-map.mjs`), kopec (kreslí ho `tools/hill-map.mjs`), zjazd na saniach (kreslí ho `tools/sled-map.mjs`), svitanie; `level4.json` = trasa plavby, `bear.json` = trasa úteku pred medveďom (kreslí ju `tools/bear-route.mjs`) |
| `public/assets/` | Grafika, písmo a zvuky; zdroje a licencie v `CREDITS.md` |
| `tools/` | Generátory vlastnej grafiky a ikon stránky (`sprites.mjs`), náhľadu odkazu a propagačných obrázkov (`promo.mjs`), číslic písma (`digits.mjs`), dlaždíc terénu (`tiles.mjs`), pozadia jaskyne, oblohy za súmraku a za svitania a hustého lesa v noci a kopca za prvého svetla a zasnežených kopcov pri zjazde (`parallax.mjs`), východu z jaskyne, okraja hustého lesa, jazera, móla a úpätia kopca (`exit.mjs`), tvorov noci, húb, pavučiny a dutého stromu (`night.mjs`), mapy noci (`night-map.mjs`), rekvizít kopca — smreky, kamene, suchý strom (`hill.mjs`), mapy kopca (`hill-map.mjs`), grafiky zjazdu — sane, kamene, konáre, snehové čiapky, zajac, srnka, tabuľa, lístie (`sled.mjs`), mapy zjazdu (`sled-map.mjs`), grafiky plavby (`river.mjs`), grafiky úteku pred medveďom (`chase.mjs`), trasy úteku (`bear-route.mjs`), rekvizít svitania — sova, balvan, chalúpka (`dawn.mjs`), zvukov (`sfx.mjs`) a hudby (`music.mjs`); spoločný syntetizátor `synth.mjs`, kódovanie zvuku do OGG + MP3 (`encode.mjs`; WAV sa robia len do `tools/out/`, mimo gitu) |
| `tests/` | Unit (Vitest) a e2e (Playwright) testy |
| `CLAUDE.md` | Pravidlá projektu pre Claude |
| `.claude/skills/phaser-platformer/` | Claude skill: pocit zo skoku, parallax, efekty, architektúra, testovanie |

## Vývoj s Claude

Projekt je pripravený na prácu s Claude (Claude Code / Cowork). Skill `phaser-platformer` definuje postup: najprv hrateľnosť, potom pocit zo skoku, vizuál a efekty — a po každej zmene overenie v prehliadači.

## Licencie a autori

Skill vychádza z open-source projektov [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) (Apache-2.0) a [game-creator](https://github.com/PlayableIntelligence/game-creator) (MIT) — pozri `.claude/skills/phaser-platformer/CREDITS.md`. Zdroje a licencie herných assetov sa evidujú v `public/assets/CREDITS.md`.
