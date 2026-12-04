# ADR 0013: Rozsah Milestone 7

- Stav: prijaté (2026-11-26)

## Kontext
M6 je hotový: hra má štyri levely a plavba po rieke končí pri móle. Chýba záver príbehu — mačka sa má vrátiť domov.
Backlog má pripravený nápad „Koniec hry: chalúpka“ a nevyužité nápady na skrytie tajnej miestnosti (stena rozbitá
pazúrikmi).

## Rozhodnutie
- **Jeden nový, posledný level: Svitanie** (level 5), opäť plošinovka. Začína pri móle, kde pristála lodička, a končí
  pri chalúpke, kde mačka býva.
- **Postupujúce svitanie:** na začiatku predúsvitná modrá tma, ako mačka postupuje levelom, obloha sa rozjasňuje do
  ružovej a zlatej a pri chalúpke vychádza slnko. Les ako pozadie (vrstvy z levelu 1 prefarbené podľa postupu), vlastná
  obloha so slnkom, vlastný terén a ranná hudba.
- **Nová mechanika: skrývanie v kríkoch.** V kríku sa mačka schová (↓) — kým je v ňom, nevidí ju nikto.
- **Nový nepriateľ: sova strážkyňa** (sova z plavby, nový sprite z boku). Sedí na konári a strieži kúsok zeme pod sebou,
  pozerá striedavo doľava a doprava (pred otočením sa ohlási). Keď mačku uvidí mimo kríka, zahúka a strmhlav zlietne.
  Mňauknutie ju vyplaší na konár, pazúriky na ňu nedosiahnu.
- **Zlatá rybička** v skrytej miestnosti za balvanom s puklinou, ktorý sa dá rozbiť pazúrikmi (nový spôsob skrytia
  z backlogu).
- **Koniec hry:** chalúpka so svietiacim oknom a dymom z komína; mačka prejde k dverám, tie sa otvoria a vojde dnu. Potom
  záverečná obrazovka „Mačka je doma!“ so súhrnom celej cesty (pierka a zlaté rybičky zo všetkých levelov, čas) a krátke
  titulky. Enter vráti na úvodnú obrazovku.
- Všetka nová grafika, zvuky a hudba sú vlastné, generované skriptmi (`tools/`).

## Dôsledky
- Level 5 je ďalší záznam v `LEVELS` (plošinovka); prefarbenie pozadia podľa postupu je nové (farba a tónovanie vrstiev
  a oblohy sa menia s polohou kamery).
- Mačka dostane nový stav „skrytá“ (prikrčená v kríku, nehýbe sa); nepriatelia, ktorí „vidia“, sa naň pýtajú.
- Sova strážkyňa je prvý nepriateľ so zorným poľom (čistá logika v `src/core/`, unit testy).
- Záverečná obrazovka nahradí doterajšiu „Hra dokončená“ po poslednom leveli; súhrn potrebuje počty pierok a rybičiek
  zo všetkých levelov (rybičky sa už ukladajú, pierka celej cesty sa sčítajú v stave behu).

## Zmena (2026-11-26, po playteste kroku 8)
Sovy strážkyne ako mechanika nefungujú: mačku, ktorá stále beží, nikdy netrafia (zletia na miesto, kde bola), a skrývanie
v kríkoch tak nič neprináša. **Sovy strážkyne aj kríky zmiznú.** Sova sa vracia ako **záverečný boss** tesne pred
chalúpkou: aréna široká ako obrazovka (mačka ju neopustí, kým sovu neporazí) s plošinkami na skákanie; sova má tri
životy, strmhlav zlieta na miesto ohlásené značkou, mačka sa uhne a kým má sova pazúry zaseknuté v zemi, zraní ju
pazúrikmi. Po každom zásahu útočí rýchlejšie, s posledným životom dvakrát po sebe. Po smrti mačky sa súboj začína odznova.
