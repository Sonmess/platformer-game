import { playerSettings, type Language } from '../core/settings';

/**
 * Every text the player sees (M10), in Slovak and English. Scenes read them through the `TEXT` getters in constants.ts
 * (`TITLE.TEXT`, `PAUSE.TEXT` …), level names through `LevelDef.name`, so they always get the language in force
 * (`playerSettings.language`). `en` has the type of `sk`: a missing or extra text is a build error.
 *
 * The font's quirks hold in both languages: a capital C reads as "0", and capitals with carons need 24px (so the small
 * lines are lowercase). Z and Ž are our own (tools/digits.mjs), so a capital Z is fine now.
 */

/** A row of the Controls screen (y = the row's top, in game px; the same layout in every language). */
export interface ControlRow
{
    y: number;
    label?: string;
    icon?: 'run' | 'jump' | 'climb' | 'meow' | 'claw';
    text?: string;
    /** The boat's row: the pause in a platform level leaves it out. */
    boat?: boolean;
    /** Holds in every kind of level (other keys): the pause on the boat and in the bear's run shows it too. */
    common?: boolean;
}

const sk = {
    levels: { forest: 'Les', cave: 'Jaskyňa', bear: 'Útek pred medveďom', dusk: 'Les za súmraku', night: 'Noc v hustom lese', river: 'Plavba po rieke', hill: 'Výstup do kopca', sled: 'Zjazd na saniach', dawn: 'Svitanie' },
    hud: {
        MEOW_LABEL: 'X mňau',
        MEOW_LABEL_TOUCH: 'mňau'        // on a touch screen there is no X key: the meow has its button
    },
    orientation: 'Otoč telefón na šírku',
    // The card over the title for an iPhone player in the browser (src/systems/homeHint.ts): on an iPhone only a game
    // added to the home screen runs full screen. Steps 1–3; the share icon is drawn after `share`.
    homeHint: {
        title: 'Hraj na celú obrazovku',
        intro: 'Na iPhone to ide len z plochy:',
        share: '1. Ťukni na Zdieľať',
        shareMore: '(v Safari môže byť pod „…“)',
        add: '2. Zvoľ „Pridať na plochu“.',
        open: '3. Hru spusti z jej ikony na ploche.',
        note: 'Postup z prehliadača sa tam neprenesie.',
        button: 'Rozumiem',
        // Android (Chrome, Edge, Samsung Internet): the browser's own install, opened by a button.
        installTitle: 'Nainštaluj si hru',
        installBody: 'Ako aplikácia sa spustí rovno na celú obrazovku a na šírku.',
        installButton: 'Inštalovať',
        installLater: 'Teraz nie'
    },
    // The button that skips a story scene or a little scene in a level (M12 step 11), on a touch screen.
    skip: 'Preskočiť',
    // The story (M12): the scenes between the levels, one sentence per page (24px, it wraps into at most two rows).
    // Lines spoken in the dialogue box in the little scenes inside the levels (CUTSCENES): two rows at most.
    dialogue: {
        wake: 'Kde som sa to zobudila? Bojím sa a chcem ísť domov do peliešku.',
        owlPrey: 'Húhú, vidím ľahkú korisť, húúhú.',
        slideClose: 'Uf, to bolo o mačací chlp.',
        slideBird: 'Kde je ten nezbedný vták?',
        birdChip: 'Čip čip čip!',
        catChatter: 'Ekekek kekeke!',
        smellHome: 'Cítim vôňu domova.',
        darkWoods: 'Počkaj na mňa! Tam je taká tma…',
        caveBird: 'Počkaj! Kam letíš?',
        denHush: 'Psst… tu niekto spí.',
        denRoar: 'Grrr… RRRAAAUUU!',
        // The night's opening and the firefly freed from the web (M14 step 10).
        nightDark: 'Nevidím ani na krok… Čo je to tam za svetielko?',
        fireflyThanks: 'Ďakujem! Ja som svetluška. Stratila som svoj roj.',
        fireflyHome: 'A ja cestu domov.',
        fireflyTogether: 'Tak si posvietime spolu!',
        fireflySwarm: 'Pozri, môj roj! Našla som ich!',
        catBoat: 'A dole pri jazere čaká lodička!',
        fireflyLantern: 'Posvietim vám na cestu po rieke.',
        // The hill's foot (M15 step 3): the firefly's goodbye, the hill and a far owl.
        fireflyBye: 'Tu sa rozlúčime. Musím letieť späť k svojmu roju.',
        catThanksFirefly: 'Ďakujem, že si mi svietila na cestu!',
        hillHigh: 'Taký vysoký kopec… a niekde tam húka sova.',
        owlNotOver: 'Húhú… dnes si mi ušla. Ale v lese za kopcom sa ešte stretneme!',
        chimneySmoke: 'Dym z komína! Tam dole niekto býva…',
        // The sled ride (M16 step 10): looking down from the summit, the old sled, out of the leaves at the foot.
        sledFar: 'Až tam dole… To mi potrvá do večera.',
        sledFound: 'Staré sánky! Tie ma zvezú až dolu.',
        sledLeaves: 'Brr! Lístie mám až v ušiach.'
    } as Record<string, string>,
    story: {
        intro: [
            'Jedno tiché popoludnie pristál pri chalúpke modrý vtáčik.',
            'Mačka sa za ním rozbehla — až hlboko do lesa.',
            'Keď sa zotmelo, schúlila sa v húštine a zaspala.'
        ] as readonly string[],
        dusk: [
            'Vonku sa stmievalo. Tento les mačka vôbec nepoznala.'
        ] as readonly string[],
        night: [
            'Vtáčik zmizol medzi stromami hustého lesa.',
            'Bola tam taká tma, že mačka nevidela ani na krok.'
        ] as readonly string[],
        river: [
            'Pri jazere čakala lodička. Vtáčik si na ňu sadol, akoby ju volal.'
        ] as readonly string[],
        hill: [
            'Rieka sa upokojila a lodička tíško narazila na breh.',
            'Nad ňou sa týčil vysoký kopec. Obloha za ním začínala blednúť.'
        ] as readonly string[],
        epilogue: [
            'Doma bola teplá miska a svetlo v okne.',
            'A na parapete sedel modrý vtáčik — tentoraz ako kamarát.'
        ] as readonly string[]
    },
    // The browser tab (set when the language changes; index.html holds the English one for search engines and link cards).
    pageTitle: 'Zatúlaná mačka — pixelová plošinovka v prehliadači aj na mobile',
    ending: {
        TITLE: 'Mačka je doma!',
        COINS: 'Pierka',
        TREASURES: 'Zlaté rybičky',
        LIVES: 'Životy',
        TIME: 'Čas cesty',
        DIFFICULTY: 'Obtiažnosť',       // + the title's difficulty name (the easiest the run was played on)
        BACK: 'Enter = úvodná obrazovka',
        BACK_TOUCH: 'ťukni = úvodná obrazovka',
        // Matches public/assets/CREDITS.md. Under the logo (the game's name, since 2026-12-18); 16px, so no capitals with
        // carons, and "cc0" in lowercase. Each fits the column on one line.
        CREDITS: [
            'grafika, zvuky a hudba: vlastné',
            'les a bodáky: Luis Zuno, cc0',
            'písmo: Stefie Justprince, OFL',
            'engine: Phaser 4',
            'ďakujeme za hranie!'
        ] as readonly string[]
    },
    results: {
        TITLE: 'Level dokončený!',
        FINAL_TITLE: 'Hra dokončená!',     // after the last level
        COINS: 'Pierka',
        TOTAL: 'Spolu',                    // feather points of the whole run
        TREASURE: 'Poklad',                // only in levels that hide one
        DEATHS: 'Smrti',
        LIVES: 'Životy',
        TIME: 'Čas',
        NEXT_BUTTON: 'Ďalej',              // the buttons on a touch screen
        NEW_GAME_BUTTON: 'Od začiatku',
        REPLAY_BUTTON: 'Znova',
        BACK_BUTTON: 'Úvod',
        NEXT: 'Enter = ďalší level, R = hrať znova',
        NEW_GAME: 'Enter = hrať od začiatku, R = level znova',
        BACK: 'Esc = úvodná obrazovka'
    },
    gameOver: {
        TITLE: 'Koniec hry',
        LINE: 'mačke došli všetky životy',     // lowercase: carons on 16px capitals read as dots
        RETRY_BUTTON: 'Skúsiť znova',          // the buttons on a touch screen
        BACK_BUTTON: 'Úvod',
        RETRY: 'Enter alebo R = skúsiť znova',
        BACK: 'Esc = úvodná obrazovka'
    },
    // The pause menu (2026-12-12): Pokračovať, Ovládanie and Nastavenia (the title's words), Úvodná obrazovka.
    pause: {
        TITLE: 'Pauza',
        RESUME_BUTTON: 'Pokračovať',
        QUIT_BUTTON: 'Úvodná obrazovka',
        KEYS: 'Esc alebo P = pokračovať, Q = úvod, M = hudba',
        // Its Controls screen on the boat and in the bear's run (a platform level shows the title's rows, the boat's
        // left out); the title's "ostatné" row follows at the bottom. Same rows in both languages.
        CONTROLS_BOAT: [
            { y: 38, label: 'na lodičke' },
            { y: 58, icon: 'run', text: 'kormidlovanie: šípky alebo A, D' },
            { y: 86, icon: 'jump', text: 'skok: medzerník, W alebo Z, cez kmene' },
            { y: 112, icon: 'meow', text: 'mňau: X, bobor sa ponorí' },
            { y: 138, label: 'rady' },
            { y: 158, text: 'skaly sú na skok privysoké, oboplávaj ich' },
            { y: 178, text: 'po náraze sa pokračuje od poslednej bóje' }
        ] as readonly ControlRow[],
        CONTROLS_BOAT_TOUCH: [
            { y: 38, label: 'na lodičke' },
            { y: 58, icon: 'run', text: 'kormidlovanie: kríž do strán' },
            { y: 86, icon: 'jump', text: 'skok: veľké tlačidlo vpravo, cez kmene' },
            { y: 112, icon: 'meow', text: 'mňau: tlačidlo s mačkou, bobor sa ponorí' },
            { y: 138, label: 'rady' },
            { y: 158, text: 'skaly sú na skok privysoké, oboplávaj ich' },
            { y: 178, text: 'po náraze sa pokračuje od poslednej bóje' }
        ] as readonly ControlRow[],
        CONTROLS_RUN: [
            { y: 38, label: 'útek pred medveďom' },
            { y: 58, icon: 'run', text: 'do strán: šípky alebo A, D' },
            { y: 86, icon: 'jump', text: 'skok: medzerník, W alebo Z' },
            { y: 112, icon: 'meow', text: 'mňau: X, netopiere z koreňa odletia' },
            { y: 138, label: 'rady' },
            { y: 158, text: 'kamienky a korene preskoč, inak mačka zakopne' },
            { y: 178, text: 'balvan obehni, cez trhlinu skoč' }
        ] as readonly ControlRow[],
        CONTROLS_RUN_TOUCH: [
            { y: 38, label: 'útek pred medveďom' },
            { y: 58, icon: 'run', text: 'do strán: kríž' },
            { y: 86, icon: 'jump', text: 'skok: veľké tlačidlo vpravo' },
            { y: 112, icon: 'meow', text: 'mňau: tlačidlo s mačkou, netopiere odletia' },
            { y: 138, label: 'rady' },
            { y: 158, text: 'kamienky a korene preskoč, inak mačka zakopne' },
            { y: 178, text: 'balvan obehni, cez trhlinu skoč' }
        ] as readonly ControlRow[],
        CONTROLS_SLED: [
            { y: 38, label: 'na saniach' },
            { y: 58, icon: 'run', text: 'brzda: šípka doľava, odraz: doprava' },
            { y: 86, icon: 'jump', text: 'skok: medzerník, W, Z alebo hore' },
            { y: 112, icon: 'meow', text: 'mňau: X' },
            { y: 138, label: 'rady' },
            { y: 158, text: 'pod konár sa prikrč šípkou dole' },
            { y: 178, text: 'kameň a peň preskoč, hrčka len spomalí' }
        ] as readonly ControlRow[],
        CONTROLS_SLED_TOUCH: [
            { y: 38, label: 'na saniach' },
            { y: 58, icon: 'run', text: 'brzda: kríž doľava, odraz: doprava' },
            { y: 86, icon: 'jump', text: 'skok: veľké tlačidlo alebo kríž hore' },
            { y: 112, icon: 'meow', text: 'mňau: tlačidlo s mačkou' },
            { y: 138, label: 'rady' },
            { y: 158, text: 'pod konár sa prikrč krížom dole' },
            { y: 178, text: 'kameň a peň preskoč, hrčka len spomalí' }
        ] as readonly ControlRow[]
    },
    // Title screen. Lines starting with a lowercase letter on purpose: carons on 16px capitals read as dots.
    title: {
        NAME: 'Zatúlaná mačka',     // the game's Slovak name (the English one is Lost Cat); the title shows it as the logo
        PLAY: 'Hrať',
        CONTINUE: 'Pokračovať',     // the highest unlocked level is chosen
        CONTROLS_ITEM: 'Ovládanie',
        SETTINGS_ITEM: 'Nastavenia',
        HINT: 'šípky = výber, Enter = potvrdiť',
        HINT_TOUCH: 'ťukni na položku',
        BACK: 'Esc = späť',
        BACK_TOUCH: '< späť',
        // The Controls screen, top to bottom. A capital C reads as "0" in this font (so the claw key is a lowercase c).
        CONTROLS: [
            { y: 38, label: 'pohyb' },
            { y: 58, icon: 'run', text: 'beh: šípky alebo A, D' },
            { y: 86, icon: 'jump', text: 'skok: medzerník, W alebo Z, podrž = vyššie' },
            { y: 112, icon: 'climb', text: 'šplhanie: W a S pri liane alebo kmeni' },
            { y: 138, label: 'schopnosti' },
            { y: 158, icon: 'meow', text: 'mňau: X, na chvíľu vyplaší nepriateľov' },
            { y: 184, icon: 'claw', text: 'pazúriky: c, vyženú nepriateľa z levelu' },
            { y: 210, boat: true, label: 'na lodičke:', text: 'šípky kormidlujú, medzerník skok, X mňau' },
            { y: 229, common: true, label: 'ostatné:', text: 'pauza Esc alebo P, hudba M' }
        ] as readonly ControlRow[],
        // The same screen on a touch screen: the buttons instead of the keys.
        CONTROLS_TOUCH: [
            { y: 38, label: 'pohyb' },
            { y: 58, icon: 'run', text: 'beh: kríž vľavo dole, do strán' },
            { y: 86, icon: 'jump', text: 'skok: veľké tlačidlo vpravo, podrž = vyššie' },
            { y: 112, icon: 'climb', text: 'šplhanie: kríž hore a dole pri liane' },
            { y: 138, label: 'schopnosti' },
            { y: 158, icon: 'meow', text: 'mňau: tlačidlo s mačkou' },
            { y: 184, icon: 'claw', text: 'pazúriky: tlačidlo s tromi čiarkami' },
            { y: 210, boat: true, label: 'na lodičke:', text: 'kríž kormidluje, skok, mňau' },
            { y: 229, common: true, label: 'ostatné:', text: 'pauza vpravo hore, hudba v nastaveniach' }
        ] as readonly ControlRow[],
        // The Settings screen.
        MUSIC_ROW: 'hudba',              // lowercase like the Controls rows
        SFX_ROW: 'zvuky',
        TOUCH_ROW: 'dotykové ovládanie',
        LANGUAGE_ROW: 'jazyk / language',     // both words: a foreign player finds it too
        touchMode: (mode: 'auto' | 'always' | 'never') => `<  ${({ auto: 'automaticky', always: 'vždy', never: 'nikdy' })[mode]}  >`,
        // The difficulty (2026-12-18): the lives of a new game and of a retry after the game was over (5 / 3 / 1).
        DIFFICULTY_ROW: 'obtiažnosť',
        DIFFICULTIES: { easy: 'ľahká', normal: 'normálna', hard: 'ťažká' } as Record<'easy' | 'normal' | 'hard', string>,
        // Under the pause's rows while the difficulty is chosen: this run's lives stay.
        DIFFICULTY_NOTE: 'platí od novej hry alebo opakovania po prehre',
        CLEAR_ROW: 'vymazať postup',
        BACK_ROW: 'späť',
        ASK: 'Naozaj vymazať postup?',
        ASK_DETAIL: 'odomknuté levely aj nájdené zlaté rybičky',
        YES: 'Áno',
        NO: 'Nie',
        CLEARED: 'Postup je vymazaný.',
        SETTINGS_HINT: 'hore a dole = výber, doľava a doprava = zmena',
        SETTINGS_HINT_TOUCH: 'ťukni na riadok, na pruh = hlasitosť',
        percent: (step: number, steps: number) => `${Math.round(step / steps * 100)} %`,
        // Lowercase on purpose (16px). Arrows only where there is a level to step to.
        level: (n: number, name: string, left: boolean, right: boolean) => `${left ? '<  ' : ''}level ${n}: ${name}${right ? '  >' : ''}`
    }
};

export type Texts = typeof sk;

// Checked on every screen, computer and phone (M10 step 3).
const en: Texts = {
    levels: { forest: 'Forest', cave: 'Cave', bear: 'Bear Chase', dusk: 'Forest at Dusk', night: 'Deep Woods at Night', river: 'River Ride', hill: 'Up the Hill', sled: 'Sled Ride', dawn: 'Dawn' },
    hud: {
        MEOW_LABEL: 'X meow',
        MEOW_LABEL_TOUCH: 'meow'
    },
    orientation: 'Turn your phone sideways',
    homeHint: {
        title: 'Play full screen',
        intro: 'On an iPhone, only from the home screen:',
        share: '1. Tap Share',
        shareMore: '(in Safari it may be under “…”)',
        add: '2. Choose “Add to Home Screen”.',
        open: '3. Start the game from the Lost Cat icon.',
        note: 'Progress from the browser does not carry over.',
        button: 'Got it',
        installTitle: 'Install the game',
        installBody: 'As an app it opens straight to full screen, sideways.',
        installButton: 'Install',
        installLater: 'Not now'
    },
    skip: 'Skip',
    dialogue: {
        wake: "Where did I wake up? I'm scared. I want to go home to my bed.",
        owlPrey: 'Hoo-hoo, I see easy prey, hoo-hooo.',
        slideClose: 'Phew, that was a whisker close.',
        slideBird: 'Where is that naughty bird?',
        birdChip: 'Chip chip chip!',
        catChatter: 'Ekekek kekeke!',
        smellHome: 'I can smell home.',
        darkWoods: "Wait for me! It's so dark in there…",
        caveBird: 'Wait! Where are you going?',
        denHush: "Psst… someone's asleep here.",
        denRoar: 'Grrr… RRROOAARR!',
        nightDark: "I can't see a thing… What's that little light over there?",
        fireflyThanks: "Thank you! I'm a firefly. I've lost my swarm.",
        fireflyHome: "And I've lost my way home.",
        fireflyTogether: "Then let's light the way together!",
        fireflySwarm: 'Look, my swarm! I found them!',
        catBoat: "And there's a boat down by the lake!",
        fireflyLantern: "I'll light your way down the river.",
        fireflyBye: 'This is where we part. I must fly back to my swarm.',
        catThanksFirefly: 'Thank you for lighting my way!',
        hillHigh: 'Such a high hill… and an owl is hooting up there.',
        owlNotOver: 'Hoo-hoo… you got away today. We will meet again in the woods!',
        chimneySmoke: 'Smoke from a chimney! Someone lives down there…',
        sledFar: 'All the way down there… That will take me till evening.',
        sledFound: 'An old sled! That will take me all the way down.',
        sledLeaves: 'Brr! Leaves right up to my ears.'
    },
    story: {
        intro: [
            'One quiet afternoon, a little blue bird landed by the cottage.',
            'The cat ran after it — deep, deep into the forest.',
            'When night fell, the cat curled up in a thicket and fell asleep.'
        ],
        dusk: [
            'Dusk was falling. The cat had never seen this forest before.'
        ],
        night: [
            'The blue bird vanished among the trees of the deep woods.',
            'It was so dark in there that the cat could not see a step ahead.'
        ],
        river: [
            'A little boat waited by the lake. The blue bird sat on it, as if calling.'
        ],
        hill: [
            'The river grew calm. The little boat bumped softly into the shore.',
            'Above it rose a tall hill. The sky behind it was beginning to pale.'
        ],
        epilogue: [
            'At home there was a warm bowl and a light in the window.',
            'And on the windowsill sat the little blue bird — a friend this time.'
        ]
    },
    pageTitle: 'Lost Cat — a pixel art platformer for browser and mobile',
    ending: {
        TITLE: 'The cat is home!',
        COINS: 'Feathers',
        TREASURES: 'Golden fish',
        LIVES: 'Lives',
        TIME: 'Journey time',
        DIFFICULTY: 'Difficulty',
        BACK: 'Enter = title screen',
        BACK_TOUCH: 'tap = title screen',
        CREDITS: [
            'art, sounds and music: our own',
            'forest and spikes: Luis Zuno, cc0',
            'font: Stefie Justprince, OFL',
            'engine: Phaser 4',
            'thank you for playing!'
        ]
    },
    results: {
        TITLE: 'Level complete!',
        FINAL_TITLE: 'Game complete!',
        COINS: 'Feathers',
        TOTAL: 'Total',
        TREASURE: 'Treasure',
        DEATHS: 'Deaths',
        LIVES: 'Lives',
        TIME: 'Time',
        NEXT_BUTTON: 'Next',
        NEW_GAME_BUTTON: 'New game',
        REPLAY_BUTTON: 'Replay',
        BACK_BUTTON: 'Title',
        NEXT: 'Enter = next level, R = play again',
        NEW_GAME: 'Enter = new game, R = level again',
        BACK: 'Esc = title screen'
    },
    gameOver: {
        TITLE: 'Game over',
        LINE: 'the cat has run out of lives',
        RETRY_BUTTON: 'Try again',
        BACK_BUTTON: 'Title',
        RETRY: 'Enter or R = try again',
        BACK: 'Esc = title screen'
    },
    pause: {
        TITLE: 'Paused',
        RESUME_BUTTON: 'Resume',
        QUIT_BUTTON: 'Title screen',
        KEYS: 'Esc or P = resume, Q = title, M = music',
        CONTROLS_BOAT: [
            { y: 38, label: 'on the boat' },
            { y: 58, icon: 'run', text: 'steer: arrows or A, D' },
            { y: 86, icon: 'jump', text: 'hop: space, W or Z, over logs' },
            { y: 112, icon: 'meow', text: 'meow: X, a beaver dives' },
            { y: 138, label: 'tips' },
            { y: 158, text: 'rocks are too high to hop, steer around them' },
            { y: 178, text: 'after a crash you go on from the last buoy' }
        ],
        CONTROLS_BOAT_TOUCH: [
            { y: 38, label: 'on the boat' },
            { y: 58, icon: 'run', text: 'steer: left and right on the cross' },
            { y: 86, icon: 'jump', text: 'hop: big button on the right, over logs' },
            { y: 112, icon: 'meow', text: 'meow: the cat head button, a beaver dives' },
            { y: 138, label: 'tips' },
            { y: 158, text: 'rocks are too high to hop, steer around them' },
            { y: 178, text: 'after a crash you go on from the last buoy' }
        ],
        CONTROLS_RUN: [
            { y: 38, label: 'running from the bear' },
            { y: 58, icon: 'run', text: 'sideways: arrows or A, D' },
            { y: 86, icon: 'jump', text: 'jump: space, W or Z' },
            { y: 112, icon: 'meow', text: 'meow: X, bats fly off a root' },
            { y: 138, label: 'tips' },
            { y: 158, text: 'jump pebbles and roots, or the cat stumbles' },
            { y: 178, text: 'run around boulders, jump over cracks' }
        ],
        CONTROLS_RUN_TOUCH: [
            { y: 38, label: 'running from the bear' },
            { y: 58, icon: 'run', text: 'sideways: left and right on the cross' },
            { y: 86, icon: 'jump', text: 'jump: big button on the right' },
            { y: 112, icon: 'meow', text: 'meow: the cat head button, bats fly off' },
            { y: 138, label: 'tips' },
            { y: 158, text: 'jump pebbles and roots, or the cat stumbles' },
            { y: 178, text: 'run around boulders, jump over cracks' }
        ],
        CONTROLS_SLED: [
            { y: 38, label: 'on the sled' },
            { y: 58, icon: 'run', text: 'brake: left arrow, push off: right' },
            { y: 86, icon: 'jump', text: 'jump: space, W, Z or up' },
            { y: 112, icon: 'meow', text: 'meow: X' },
            { y: 138, label: 'tips' },
            { y: 158, text: 'duck under branches with the down arrow' },
            { y: 178, text: 'jump rocks and stumps, a bump only slows you' }
        ],
        CONTROLS_SLED_TOUCH: [
            { y: 38, label: 'on the sled' },
            { y: 58, icon: 'run', text: 'brake: cross left, push off: right' },
            { y: 86, icon: 'jump', text: 'jump: big button or cross up' },
            { y: 112, icon: 'meow', text: 'meow: the cat head button' },
            { y: 138, label: 'tips' },
            { y: 158, text: 'duck under branches with the cross down' },
            { y: 178, text: 'jump rocks and stumps, a bump only slows you' }
        ]
    },
    title: {
        NAME: 'Lost Cat',
        PLAY: 'Play',
        CONTINUE: 'Continue',
        CONTROLS_ITEM: 'Controls',
        SETTINGS_ITEM: 'Settings',
        HINT: 'arrows = choose, Enter = confirm',
        HINT_TOUCH: 'tap an item',
        BACK: 'Esc = back',
        BACK_TOUCH: '< back',
        CONTROLS: [
            { y: 38, label: 'movement' },
            { y: 58, icon: 'run', text: 'run: arrows or A, D' },
            { y: 86, icon: 'jump', text: 'jump: space, W or Z, hold = higher' },
            { y: 112, icon: 'climb', text: 'climb: W and S at a vine or trunk' },
            { y: 138, label: 'abilities' },
            { y: 158, icon: 'meow', text: 'meow: X, scares enemies for a moment' },
            { y: 184, icon: 'claw', text: 'claws: c, chase an enemy out of the level' },
            { y: 210, boat: true, label: 'on the boat:', text: 'arrows steer, space hops, X meows' },
            { y: 229, common: true, label: 'other:', text: 'pause Esc or P, music M' }
        ],
        CONTROLS_TOUCH: [
            { y: 38, label: 'movement' },
            { y: 58, icon: 'run', text: 'run: left and right on the cross' },
            { y: 86, icon: 'jump', text: 'jump: big button on the right, hold = higher' },
            { y: 112, icon: 'climb', text: 'climb: up and down on the cross at a vine' },
            { y: 138, label: 'abilities' },
            { y: 158, icon: 'meow', text: 'meow: the button with the cat head' },
            { y: 184, icon: 'claw', text: 'claws: the button with three stripes' },
            { y: 210, boat: true, label: 'on the boat:', text: 'the cross steers, jump hops, meow' },
            { y: 229, common: true, label: 'other:', text: 'pause top right, music in settings' }
        ],
        MUSIC_ROW: 'music',
        SFX_ROW: 'sounds',
        TOUCH_ROW: 'touch controls',
        LANGUAGE_ROW: 'language / jazyk',
        touchMode: mode => `<  ${({ auto: 'automatic', always: 'always', never: 'never' })[mode]}  >`,
        DIFFICULTY_ROW: 'difficulty',
        DIFFICULTIES: { easy: 'easy', normal: 'normal', hard: 'hard' },
        DIFFICULTY_NOTE: 'counts from a new game or a retry after game over',
        CLEAR_ROW: 'clear progress',
        BACK_ROW: 'back',
        ASK: 'Really clear progress?',
        ASK_DETAIL: 'unlocked levels and golden fish found',
        YES: 'Yes',
        NO: 'No',
        CLEARED: 'Progress cleared.',
        SETTINGS_HINT: 'up and down = choose, left and right = change',
        SETTINGS_HINT_TOUCH: 'tap a row, the bar = volume',
        percent: (step, steps) => `${Math.round(step / steps * 100)} %`,
        level: (n, name, left, right) => `${left ? '<  ' : ''}level ${n}: ${name}${right ? '  >' : ''}`
    }
};

export const TEXTS: Readonly<Record<Language, Texts>> = { sk, en };

/** The texts in the language in force. */
export const texts = (): Texts => TEXTS[playerSettings.language];
