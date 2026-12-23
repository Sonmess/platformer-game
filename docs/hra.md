# Zatúlaná mačka — hra podrobne

Podrobný popis hry: levely, ovládanie na klávesnici aj na telefóne, menu a čo v ktorom leveli čaká. Krátka prezentácia
hry je v [README](../README.md) (po anglicky). Presunuté z README 2026-12-18.

## O hre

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
a na hrebeni fúka vietor, **zjazd na saniach** (~1 minúta, 6 checkpointov): pohľad z boku, mačka nájde
na vrchu sane a zjazdí kopec snehom, ktorý sa dolu topí a mení na les — preskakuje kamene, pne, potok a zajace a srnky,
čo behajú po dráhe, krčí sa pod ohnutými smrekmi, brzdí pred snehom padajúcim zo smrekov, na troch rozdvojeniach vedie
skok na hornú cestu (v prvej záveji zlatá rybička), na konci prejde tromi kombinovanými úsekmi prekážok (pred posledným je
klbko) a posledným skokom cez jamu dopadne kúsok pred lístie, a nakoniec **svitanie** (~8 obrazoviek, 5 checkpointov): od úpätia kopca
lesom, ktorý sa postupne rozjasňuje do ranného slnka, s balvanom, za ktorým je zlatá rybička, výťahom na útes a súbojom
so sovou pred chalúpkou, kde mačka býva. Po krátkom epilógu (mačka pri miske, vtáčik na parapete) hra končí obrazovkou
„Mačka je doma!“ so súhrnom celej cesty; potom sa pod logom hry, na ktoré priletí vtáčik, ukážu titulky.

Úvodná obrazovka má namiesto nadpisu **logo** — „Zatúlaná mačka“ po slovensky, „Lost Cat“ po anglicky — na ktorom sedí
mačka a na ktoré pri prvom zobrazení priletí modrý vtáčik; potom ožijú (žmurkajú, vtáčik čviriká, mačka švihá chvostom).
Pod logom je menu **Hrať / Pokračovať** (s výberom odomknutého levelu), **Ovládanie** (klávesy v skupinách s malými
animovanými mačkami), **Nastavenia** (hlasitosť hudby a zvukov zvlášť, dotykové ovládanie, jazyk, obtiažnosť, štatistiky, vymazanie postupu),
**Odznaky** (jedenásť odznakov s obrázkom, nadpisom a popiskom a stránka **Odmeny** s mačkami iných farieb)
a **O hre** (štyri strany: autor s miestom na fotku mačky Luny, kontakt s odkazmi na Facebook, Instagram, GitHub a
repozitár hry, ako hra vznikla a zoznam zmien; v päte obrazovky je verzia hry); v pozadí sa prelínajú lesy a jaskyňa zo všetkých plošinových levelov. Pauza (Esc alebo P) má vlastné menu
**Pokračovať / Ovládanie / Nastavenia / Úvodná obrazovka**: ovládanie práve hraného druhu levelu (plošinovka, lodička,
útek, sane) a nastavenia bez vymazania postupu (hlasitosť, dotykové ovládanie, jazyk a štatistiky platia hneď, obtiažnosť od novej hry
alebo opakovania po prehre). Hra si pamätá odomknuté levely a nastavenia. Mačka začína podľa obtiažnosti s 5 (ľahká),
3 (normálna) alebo 1 (ťažká) životmi (pierkami si môže nazbierať až 9), má mňaukanie, pazúriky a klbko vlny ako power-up; životy a body sa
prenášajú do ďalšieho levelu. Obtiažnosť **príbeh** (2026-12-23) má nekonečné životy (∞, hra sa nikdy neskončí prehrou),
inak je ako ľahká; na záver hry pribudne „Nabudúce to skús na ľahkej obtiažnosti.“. Odkaz s `?story` na konci adresy
(`https://lost-cat-game.vercel.app/?story`) ju vyberie a uloží; na iPhone má ikona na ploche vlastné nastavenia, tam
sa vyberie v Nastaveniach. Postup a rozhodnutia: [`gameplan.md`](gameplan.md).

**Odznaky** (M18): za míľniky hry dostane hráč odznak — utiecť medveďovi a zísť na saniach bez straty života, dohrať hru na ľahkej,
normálnej a ťažkej obtiažnosti (ťažšia dá aj ľahšie), nájsť prvú a všetkých osem zlatých rybičiek, mať naraz deväť
životov, prvý raz prísť o život na rieke a nazbierať v jednej hre pierka za 100 a za viac ako 1000 bodov (celá hra
ich má za 1037). Na obtiažnosti príbeh sa dajú získať len odznaky za zbieranie (zlaté rybičky, prvá smrť na rieke,
pierka za 100 bodov), nie za zručnosť. Získaný odznak sa ukáže v okienku vľavo hore s krátkym trilkom (počká, kým je
otvorená pauza alebo beží scénka). Päť odznakov odomkne mačku inej farby — ryšavú, hnedú, siamskú, mačku vo fraku a za všetky zlaté rybičky dúhovú, za ktorou
v bežných leveloch pri behu a skoku ostáva dúha; vyberá sa na
stránke **Odmeny** a platí všade (v leveloch, na lodičke, pri úteku, v HUD aj v rozhovoroch), logo ostáva sivé. Vymazanie
postupu zmaže aj odznaky a vráti sivú mačku.

**Štatistiky a súkromie** (M17): aby autor videl, kde je hra priťažká, posiela hra anonymné štatistiky o hraní
(levely, smrti a kde v leveli, kde hráči odchádzajú, čas, nájdené zlaté rybičky, jazyk, obtiažnosť a či sa hrá na
počítači alebo na mobile) do služby PostHog v EÚ. Nemá žiadne ID hráča ani cookies a na štatistiky si do prehliadača
nič neukladá: každé načítanie stránky je samostatná relácia s náhodným číslom len v pamäti. O zariadení neposiela nič
okrem „počítač / mobil“, IP adresy PostHog zahadzuje. Štatistiky sú zapnuté predvolene a vypnú sa v **Nastaveniach**
(riadok *štatistiky: posielať / neposielať*, aj v pauze). Prehliadaču so signálom „nesledovať“ (Global Privacy Control
alebo Do Not Track) sú predvolene vypnuté. Posiela len hra na [lost-cat-game.vercel.app](https://lost-cat-game.vercel.app/),
nie vývojový server, testy ani iné nasadenia. Krátko to vysvetľuje aj hra (**O hre → Ako hra vznikla**). Rozhodnutie a dôvody:
[ADR 0023](decisions/0023-rozsah-m17-analytika.md).

Hra je po slovensky aj po anglicky (M10): pri prvej návšteve si jazyk vyberie podľa prehliadača (slovenčina a čeština →
slovensky, inak anglicky), zmeniť sa dá v **Nastaveniach** (aj v pauze uprostred levelu) alebo skratkou „SK | EN“ na úvodnej obrazovke. Stránka hry
(názov, popis, karta odkazu) je po anglicky.

## Ovládanie

| Kláves | Akcia |
|---|---|
| ← → alebo A D | beh |
| Medzerník, ↑, W alebo Z | skok (dlhším podržaním vyššie) |
| ↑ / W a ↓ / S pri liane alebo kmeni | chytiť sa a šplhať hore / dole (pri liane a kmeni skáče len medzerník) |
| Medzerník pri šplhaní | so smerom = odraz do strany, bez smeru = pustiť sa |
| X | mňau (vystraší nepriateľov pred mačkou; potom ~2 s nabíjanie) |
| C | útok pazúrikmi (zasiahnutý nepriateľ utečie z levelu) |
| Esc alebo P | pauza s menu Pokračovať / Ovládanie / Nastavenia / Level odznova / Úvodná obrazovka (v pauze Esc / P = pokračovať, Q = úvodná obrazovka). Level odznova sa najprv spýta (Áno / Nie); začne level od začiatku so životmi a pierkami, aké mačka mala pri vstupe doň |
| M | hudba zapnúť / vypnúť |
| ↑ ↓ (W S) | výber položky v menu úvodnej obrazovky a v nastaveniach |
| Enter | potvrdiť: hrať / pokračovať, otvoriť Ovládanie, Nastavenia alebo O hre (na úvodnej obrazovke); otvoriť vybraný odkaz (O hre → kontakt) |
| ← → | výber z odomknutých levelov (na riadku Hrať), hlasitosť a Áno / Nie (v nastaveniach), strany obrazovky O hre |
| ↑ ↓ na obrazovke O hre | výber odkazu (kontakt), posun dlhšej strany (ako hra vznikla, zmeny) |
| Esc | späť z Ovládania, Nastavení a O hre do menu (na úvodnej obrazovke aj v pauze) |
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
ovládajú ťuknutím (na obrazovke O hre ťuknutie na názov strany ju otvorí, ťuknutie na odkaz ho otvorí v prehliadači a dlhá
strana sa posúva potiahnutím prsta alebo šípkami pri jej okraji); prvé ťuknutie na úvodnej obrazovke zapne celú obrazovku (kde to prehliadač dovolí).

## Ako sa hrá a čo čaká v leveloch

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
s jamou s bodcami a hadíkom a nakoniec po hrebeni. Nebo sa s výškou rozjasňuje. Na otvorených miestach útočí
**sova z diaľky**: krúži v pozadí, zahúka a vzlietne za okraj obrazovky (tam sa ukážu jej oči so šípkou, odkiaľ
príde), na zemi ukáže značku tam, kde mačka o chvíľu bude, a preletí cez ňu. Treba zo značky utiecť alebo ju
preskočiť, skryť sa pod smrek alebo previs (pod nimi vôbec nezaútočí), alebo ju mňauknutím vyplašiť, kým sa nespustí. Útočí aj na mačku, ktorá šplhá. Na hrebeni fúka **vietor** v nárazoch —
tráva a lístie ho ohlásia, skok cez medzeru treba stihnúť v bezvetrí. V pukline skalnej steny je zlatá rybička.
Cestou hore čaká vtáčik; na vrchu si sova sadne na suchý strom, sľúbi, že sa ešte stretnú, a v doline sa ukáže dym
z komína.

Na vrchu kopca nájde mačka pri drevenej tabuli staré sane, odtlačí ich a **zjazdí na nich kopec** (pohľad z boku).
Sane idú samy, strmším svahom rýchlejšie; šípka doprava ich rozbehne, doľava brzdí. Kameň, peň a kmeň treba preskočiť,
pod nízkym konárom sa prikrčiť — náraz stojí život (veľká mačka s klbkom sa len zmenší). Hrčka iba spomalí. Na ľade sa
ide rýchlejšie, v prašane a neskôr v blate a tráve pomalšie. Zo smrekov padá sneh: keď sa konár zatrasie, treba pribrzdiť.
Zajace a srnky vybehnú na dráhu a behajú po nej proti saniam a späť — treba ich preskočiť (srnka je vyššia, skok musí
prísť presnejšie), alebo ich mňauknutie vyplaší. Z mostíkov sane preletia cez jamy samy; potok v lese treba preskočiť.
Na troch rozdvojeniach vynesie skok z mostíka sane na hornú cestu po snehových rímsach s perami navyše — v záveji na
prvej je skrýša so zlatou rybičkou. Dolu sa sneh topí a mení na les. Na konci sú dolu kopcom tri kombinované úseky so štyrmi rôznymi prekážkami (napr.
prikrčiť sa, preskočiť kameň, preskočiť zajaca, prikrčiť sa); pred posledným checkpointom je klbko a medzi poslednými
dvoma úsekmi jama. Potom strmý zjazd a posledný skok cez jamu; sane dopadnú kúsok pred kopu lístia, v
ktorej zastanú, a mačka ďalej ide pešo.

Za svitania mačka zíde z kopca a lesom, ktorý sa s každým krokom rozjasňuje, ide domov. Cestou je balvan s puklinou —
tri údery pazúrikmi ho rozbijú a za ním je zlatá rybička. Pred chalúpkou čaká **sova**: keď mačka vojde na jej
čistinku, obrazovka sa zastaví, sova zletí z konára starého stromu a začne súboj. Sova má tri životy (ikony v HUD) a
striedá tri útoky, každý vopred ohlásený:
- **prelet** — vzlietne za okraj obrazovky, tam sa ukážu jej oči so šípkou, na zemi oranžová značka; potom preletí
  nízko cez značku. Treba z nej utiecť alebo ju preskočiť;
- **šišky** — letí vysoko so šiškou v pazúroch a púšťa ich na mačku, pod padajúcou šiškou rastie na zemi tieň. Treba sa
  hýbať a nestáť v tieni;
- **úder do zeme** — sleduje mačku, vyvalí oči a strmhlav udrie do značky. Kým je omráčená (hviezdičky nad hlavou), dá
  sa zraniť pazúrikom: na jeden jej život treba tri zásahy.

S každým životom má sova zložitejšiu zostavu a kratšie pauzy (na 1. dva prelety a úder do zeme, na 2. pribudnú šišky,
na 3. aj prelet hneď späť z druhej strany a mieri pred bežiacu mačku). Ak mačka zahynie, sova si stratené životy
nechá a súboj pokračuje, keď sa mačka vráti. Na ľahkej obťažnosti leží pred arénou klbko. Keď sova príde o posledný
život, priletí modrý vtáčik a ďobne ju do hlavy; sova to vzdá, odletí a cesta k chalúpke je voľná. Mačka dôjde k
dverám, vojde dnu — a je doma.
