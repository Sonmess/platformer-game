/**
 * The game's changelog (2026-12-18): what changed for the player, version by version, newest first, in both languages.
 * The single source of truth: the About screen's "Zmeny / Changelog" page shows it, its first entry is the game's
 * current version (shown in that screen's footer), and `package.json`'s `version` must match it (a unit test checks).
 *
 * Versions are major.minor.patch: 1.0.0 = the game playable from start to end (M7), 2.0.0 = badges and reward cats (M18); a minor for a new level or a big
 * feature, a patch for fixes and tuning. A new release = a new entry on top (and `package.json` bumped to it).
 * Lines are short and for players (no file names); 16px on screen, so no capitals with carons and no capital C.
 */
export interface ChangelogEntry
{
    version: string;
    /** ISO date (yyyy-mm-dd); the screen formats it per language. */
    date: string;
    sk: readonly string[];
    en: readonly string[];
}

export const CHANGELOG: readonly ChangelogEntry[] = [
    {
        version: '2.4.1', date: '2026-12-24',
        sk: [
            'pribudlo sedem zlatých pierok v šiestich leveloch',
            'v jaskyni je jedno modré pierko teraz strieborné',
            'odznak za 1001 bodov sa dá získať ľahšie: celá hra má 1111 bodov'
        ],
        en: [
            'seven new gold feathers in six levels',
            'in the cave one blue feather is now silver',
            'the 1001-point badge is easier: the whole game has 1111 points'
        ]
    },
    {
        version: '2.4.0', date: '2026-12-23',
        sk: [
            'nová obtiažnosť príbeh: nekonečné životy, inak ako ľahká',
            'odkaz s ?story na konci adresy ju rovno vyberie',
            'na príbehu sa dajú získať len odznaky za zbieranie',
            'pierka sa zbierajú ľahšie'
        ],
        en: [
            'new difficulty, story: endless lives, otherwise like easy',
            'a link ending in ?story picks it straight away',
            'on story only the collecting badges can be earned',
            'feathers are easier to pick up'
        ]
    },
    {
        version: '2.3.1', date: '2026-12-22',
        sk: [
            'pauza: level odznova, so životmi a pierkami ako na začiatku levelu',
            'jazda na saniach: jama zabije aj veľkú mačku, už sa nezasekne v stene',
            'na telefóne je predvolený plávajúci kríž'
        ],
        en: [
            'the pause: restart the level, with the lives and feathers it began with',
            'the sled ride: a pit stops a big cat too, no more getting stuck in its wall',
            'on a phone the floating d-pad is the default'
        ]
    },
    {
        version: '2.3.0', date: '2026-12-22',
        sk: [
            'výstup do kopca: jama pri sutine má na dne bodce, mačka sa v nej už nezasekne',
            'sova na kopci pred útokom vzlietne za okraj, šípka ukazuje na ňu',
            'pod stromom alebo previsom sova vôbec nezaútočí, už nezmizne uprostred útoku',
            'súboj so sovou: prelet je pomalší, viac času uhnúť aj na telefóne'
        ],
        en: [
            'up the hill: the pit by the scree has spikes, the cat no longer gets stuck in it',
            'the owl on the hill flies off past the edge before it strikes, the arrow points at it',
            'under a tree or an overhang the owl does not strike at all, no more vanishing mid-attack',
            'the owl fight: the swoop is slower, more time to dodge on a phone too'
        ]
    },
    {
        version: '2.2.0', date: '2026-12-21',
        sk: [
            'dotykové tlačidlá sú väčšie a bližšie k okrajom, aj v čiernych pruhoch',
            'nastavenia: tri vzhľady tlačidiel, vibrácie a plávajúci kríž',
            'plávajúci kríž sa objaví tam, kam položíš palec',
            'na telefóne väčšie tlačidlá v menu, v pauze a po leveli',
            'po leveli je ďalej vpravo a znova vľavo, preskočenie je malá ikona'
        ],
        en: [
            'touch buttons are bigger and nearer the edges, in the black bars too',
            'settings: three button styles, vibration and a floating d-pad',
            'the floating d-pad comes where you put your thumb',
            'on a phone, bigger buttons in the menu, the pause and after a level',
            'after a level, next is on the right and again on the left; skip is an icon'
        ]
    },
    {
        version: '2.1.0', date: '2026-12-21',
        sk: [
            'anonymné štatistiky o hraní ukážu, kde je hra priťažká',
            'štatistiky sa dajú vypnúť v nastaveniach, aj v pauze',
            'o hre: odsek o tom, čo štatistiky posielajú a čo nie'
        ],
        en: [
            'anonymous play statistics show where the game is too hard',
            'statistics can be turned off in settings, in the pause too',
            'about: a paragraph on what the statistics send and what not'
        ]
    },
    {
        version: '2.0.0', date: '2026-12-20',
        sk: [
            'odznaky: jedenásť odznakov za úspechy v hre, nová položka v menu',
            'po získaní odznaku sa ukáže okienko s trilkom',
            'odmeny: za niektoré odznaky mačky iných farieb, vyberajú sa na stránke odmeny',
            'dúhová mačka za všetky zlaté rybičky, za ňou pri behu ostáva dúha'
        ],
        en: [
            'badges: eleven badges for feats in the game, a new menu item',
            'a popup with a little trill when a badge is earned',
            'rewards: cats in other colours for some badges, chosen on the rewards page',
            'a rainbow cat for all the golden fish, a rainbow trails behind it'
        ]
    },
    {
        version: '1.12.1', date: '2026-12-20',
        sk: [
            'na ľahkej obtiažnosti pribudli klbká v lese, v jaskyni a v lese za súmraku',
            'klbko z ľahkej obtiažnosti sa po smrti vráti na svoje miesto',
            'nové klbko v jaskyni medzi netopiermi',
            'do tajnej miestnosti v jaskyni sa dostane aj veľká mačka s klbkom'
        ],
        en: [
            'on easy, more yarn balls in the forest, the cave and the forest at dusk',
            'an easy yarn ball comes back after a death',
            'a new yarn ball in the cave, between the bats',
            'a big cat with a yarn ball gets into the secret room in the cave too'
        ]
    },
    {
        version: '1.12.0', date: '2026-12-20',
        sk: [
            'súboj so sovou nanovo: prelety, šišky, údery do zeme, na jej život treba tri zásahy',
            'na konci súboja priletí na pomoc modrý vtáčik',
            'na ľahkej obtiažnosti leží pred súbojom klbko',
            'svitanie doladené: šmyk zo svahu na začiatku, nové úseky a prekážky',
            'nový záver príbehu'
        ],
        en: [
            'the owl fight remade: swoops, pine cones, ground slams, three hits for each of its lives',
            'the blue bird flies in to help at the end of the fight',
            'on easy, a yarn ball waits before the fight',
            'the dawn tuned: a slide down the bank at the start, new stretches and obstacles',
            'a new end to the story'
        ]
    },
    {
        version: '1.11.1', date: '2026-12-19',
        sk: [
            'zjazd na saniach je dlhší: tri rozdvojenia a nový záverečný úsek',
            'na saniach treba preskakovať zajace a srnky, ktoré behajú po dráhe',
            'po veľkých skokoch na saniach je viac času na reakciu'
        ],
        en: [
            'the sled ride is longer: three forks and a new final stretch',
            'jump the hares and deer that run along the sled track',
            'more time to react after big jumps on the sled'
        ]
    },
    {
        version: '1.11.0', date: '2026-12-18',
        sk: [
            'nová obrazovka o hre: autor, kontakt, ako hra vznikla a zmeny',
            'obtiažnosť v nastaveniach: ľahká (5 životov), normálna (3), ťažká (1)',
            'jazyk sa dá zmeniť aj v pauze',
            'na Androide sa hra dá nainštalovať, na iPhone poradí, ako ju pridať na plochu',
            'útek pred medveďom nanovo, doladená noc v lese a výstup do kopca'
        ],
        en: [
            'new about screen: author, contact, how the game was made, changes',
            'difficulty in settings: easy (5 lives), normal (3), hard (1)',
            'the language can be switched in the pause too',
            'install the game on Android; on an iPhone it shows how to add it to the home screen',
            'the bear chase remade, the night woods and the hill climb tuned'
        ]
    },
    {
        version: '1.10.0', date: '2026-12-15',
        sk: ['nové logo na úvodnej obrazovke: sedí na ňom mačka a priletí vtáčik'],
        en: ['a new logo on the title screen, with the cat sitting on it and the bird flying in']
    },
    {
        version: '1.9.1', date: '2026-12-13',
        sk: ['opravy pre iPhone a Android: celá obrazovka a ikona na ploche'],
        en: ['fixes for iPhone and Android: full screen and the home-screen icon']
    },
    {
        version: '1.9.0', date: '2026-12-13',
        sk: ['nový level: zjazd na saniach dolu zasneženým kopcom'],
        en: ['new level: a sled ride down the snowy hill']
    },
    {
        version: '1.8.0', date: '2026-12-12',
        sk: [
            'pauza s menu: pokračovať, ovládanie, nastavenia, úvodná obrazovka',
            'doladené levely les, jaskyňa, les za súmraku a noc v lese'
        ],
        en: [
            'a pause menu: resume, controls, settings, title screen',
            'the forest, the cave, the dusk forest and the night woods tuned'
        ]
    },
    {
        version: '1.7.0', date: '2026-12-08',
        sk: ['nový level: výstup do kopca za prvého svetla, so sovou a vetrom na hrebeni'],
        en: ['new level: up the hill at first light, with an owl and wind on the ridge']
    },
    {
        version: '1.6.0', date: '2026-12-06',
        sk: ['nový level: noc v hustom lese, kde mačke svieti na cestu svetluška'],
        en: ['new level: a night in the deep woods, where a firefly lights the way']
    },
    {
        version: '1.5.0', date: '2026-12-06',
        sk: ['nový level: útek pred medveďom hlboko v jaskyni'],
        en: ['new level: running from a bear deep in the cave']
    },
    {
        version: '1.4.1', date: '2026-12-05',
        sk: ['opravy chýb, čitateľnejšie písmeno Z'],
        en: ['bug fixes, a clearer letter Z']
    },
    {
        version: '1.4.0', date: '2026-12-05',
        sk: ['príbeh s modrým vtáčikom: scény medzi levelmi a scénky v leveloch'],
        en: ['a story with the blue bird: scenes between levels and little scenes inside them']
    },
    {
        version: '1.3.1', date: '2026-12-04',
        sk: ['rýchlejšie načítanie: menšie súbory hudby a zvukov'],
        en: ['faster loading: smaller music and sound files']
    },
    {
        version: '1.3.0', date: '2026-12-04',
        sk: ['hra aj po anglicky'],
        en: ['the game in English too']
    },
    {
        version: '1.2.0', date: '2026-12-04',
        sk: ['hra na mobile s dotykovým ovládaním, zverejnená na webe'],
        en: ['play on a phone with touch controls, published on the web']
    },
    {
        version: '1.1.0', date: '2026-12-04',
        sk: ['úvodná obrazovka s menu, ovládaním a nastaveniami hlasitosti'],
        en: ['a title screen with a menu, the controls and volume settings']
    },
    {
        version: '1.0.0', date: '2026-12-04',
        sk: ['posledný level svitanie, súboj so sovou a chalúpka: hra sa dá dohrať'],
        en: ['the last level, dawn, the owl fight and the cottage: the game can be finished']
    },
    {
        version: '0.6.0', date: '2026-11-26',
        sk: ['nový level: plavba po rieke s vodopádom'],
        en: ['new level: a boat ride down a river with a waterfall']
    },
    {
        version: '0.5.0', date: '2026-11-24',
        sk: ['nový level: les za súmraku s netopiermi'],
        en: ['new level: the forest at dusk, with bats']
    },
    {
        version: '0.4.0', date: '2026-11-20',
        sk: ['nový level: jaskyňa so stalaktitmi a tajnou miestnosťou'],
        en: ['new level: a cave with stalactites and a secret room']
    },
    {
        version: '0.3.0', date: '2026-11-19',
        sk: ['životy, pierka a klbko vlny, útok pazúrikmi, hadík, šplhanie po lianach'],
        en: ['lives, feathers and a ball of yarn, claws, the snake, climbing vines']
    },
    {
        version: '0.2.0', date: '2026-11-19',
        sk: ['mňaukanie, ježkovia a vrany, pohyblivé a padajúce plošiny, hudba a pauza'],
        en: ['meowing, hedgehogs and crows, moving and falling platforms, music and pause']
    },
    {
        version: '0.1.0', date: '2026-11-05',
        sk: ['prvý prototyp: mačka beží a skáče lesom'],
        en: ['first prototype: the cat runs and jumps through the forest']
    }
];

/** The game's current version: the newest changelog entry's. */
export const GAME_VERSION: string = CHANGELOG[0].version;
