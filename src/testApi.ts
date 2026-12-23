import Phaser from 'phaser';
import { CHASE, CROSSER, CUTSCENES, DEPTH, GAME, NIGHT, OWL_BOSS, PROGRESS, RIVER, TILE, levelDef } from './config/constants';
import { browserStore, loadFound } from './core/progress';
import { state } from './core/state';
import type { Game } from './scenes/Game';
import type { River } from './scenes/River';
import type { Chase } from './scenes/Chase';
import { moonLight, type ChaseThing } from './core/chase';
import { chuteEnd } from './core/descent';
import type { Hud } from './scenes/Hud';
import type { LevelComplete } from './scenes/LevelComplete';
import type { Ending } from './scenes/Ending';
import type { Story } from './scenes/Story';
import type { Title } from './scenes/Title';
import type { Pause } from './scenes/Pause';
import type { Touch } from './scenes/Touch';
import { EV, events } from './core/events';
import type { CutStep } from './core/cutscene';
import { Snake } from './entities/Snake';
import { Bat } from './entities/Bat';
import { Toad } from './entities/Toad';
import { Spider } from './entities/Spider';
import { sfxLog } from './systems/Audio';
import { playerSettings } from './core/settings';
import { shownTapTargets } from './systems/tap';
import { fullscreenRequests, isPortrait } from './systems/orientation';
import { music } from './systems/Music';
import type { ClawSwipe } from './core/claw';
import { driftSpeed } from './core/river';
import { slopeAt, surfaceAt } from './core/slope';
import { GAME_VERSION } from './config/changelog';
import type { MeowWave } from './core/meow';
import type { TouchLayout } from './core/touch';
import { virtualKeys, type VirtualKey } from './systems/Input';
import { audioLoad } from './systems/audioTrim';
import type { LogoState } from './systems/Logo';
import { devOverlay, type DevOverlayState } from './scenes/DevOverlay';
import { badges } from './systems/Badges';
import { analytics } from './systems/Analytics';
import { wornSkin } from './systems/skins';
import type { Toast, ToastPhase } from './scenes/Toast';
import type { BadgeId } from './core/badges';

// Dev-only contract between the game and automated checks (see references/qa.md).
// Every new mechanic adds its observable state here, additively; never remove fields.
export interface GameState {
    scene: string;
    fps: number;
    /** The level being (or last) played, 1-based, and its name. (`level` is the map size.) */
    levelNumber: number;
    levelName: string;
    /**
     * `dying`: the death animation plays (controls off); `invulnerable`: just respawned; `awaitingRelease`: the
     * arrows are ignored until let go. `spriteAlpha`/`spriteAngle` show the death and blink animations.
     */
    player: {
        x: number; y: number; vx: number; vy: number; onGround: boolean; anim: string; flipX: boolean; spriteX: number; spriteY: number;
        dying: boolean; invulnerable: boolean; awaitingRelease: boolean; spriteAlpha: number; spriteAngle: number;
        /** Puffed up by a yarn ball; `spriteScale` is the sprite's current x scale. */
        big: boolean; spriteScale: number;
        /** Holding on to a vine or trunk (gravity off), and which kind (null when not climbing). */
        climbing: boolean; climbKind: string | null;
        /** A gust's push on the cat now (px/s, + = right; M15 step 7). */
        wind: number;
        /** Sliding down a rock in a scene (level 2's opening, M12 step 7): gravity off, the sprite tilted. */
        sliding: boolean;
    } | null;
    level: { width: number; height: number } | null;
    /** `leadY`: px the view centres above the cat (a tall level leads up and down, M15; 0 elsewhere). */
    camera: { scrollX: number; scrollY: number; width: number; height: number; leadY: number; leadX: number } | null;
    /** The sled ride's story (M16 step 10): the old sled standing without the cat (its runners' bottom centre; before the
     *  opening's board, after the stop in the leaves), null otherwise. */
    parkedSled: { x: number; y: number } | null;
    /** The sled ride (M16 step 3): the sled under the cat (feet x, y; speed along the ground, velocity, the ground's angle and
     *  the drawing's tilt in radians; `surface` = the ground's y under it, null over a pit); null when the cat is on its paws. */
    sled: { x: number; y: number; speed: number; vx: number; vy: number; angle: number; tilt: number; onGround: boolean; braking: boolean; pushing: boolean; walled: boolean; surface: number | null;
        /** Step 4: lying low (↓), wobbling after a bump (ms left), the things on the track (`tripped` = a bump done this life). */
        ducking: boolean; stumbleMs: number; things: { kind: string; x: number; y: number; width: number; height: number; tripped: boolean }[];
        /** Step 6: the surface under it (null = snow; kept in the air), the stretches of other surfaces, the snow caps
         *  (`y` = the bottom of the snow on the branch, `fallPx` to the track, `landsAfterS` from the shake's start). */
        surfaceKind: string | null; surfaces: { kind: string; left: number; right: number; top: number; bottom: number }[];
        snowCaps: { x: number; y: number; phase: string; dropPx: number; fallPx: number; landsAfterS: number }[];
        /** Step 7: animals crossing the track (`y` = the ground under it; `scared` = sent off by a meow, false = bumped). */
        crossers: { kind: string; x: number; y: number; home: number; vx: number; width: number; height: number; phase: string; scared: boolean | null }[];
        /** Step 8: the look — the cat's animation, snow under the sled, the track's points (`stretches` = runs without a
         *  gap), live snow particles (spray, bursts, glints). */
        look: { anim: string | null; snow: boolean; trail: number; stretches: number; particles: number };
        log: { boards: number; takeoffs: number; lands: number; hardLands: number; brakes: number; jumps: number; ducks: number; stumbles: number; crashes: number;
            /** Step 6: every surface entered (null = snow), snow caps set off / dropped / landed, snow hits on the cat. */
            surfaces: (string | null)[]; capShakes: number; capDrops: number; capLands: number; snowHits: number;
            /** Step 7: animals that ran out onto the track, and that left it (scared by a meow / bumped). */
            crosserEnters: number; crosserScared: number; crosserBumped: number } } | null;
    deaths: number;
    /** Lives left (by the difficulty at the start of a run, game over at 0). */
    lives: number;
    /** Story (2026-12-23): no death takes a life, the game is never over. */
    endless: boolean;
    coins: number;
    coinsTotal: number;
    /** Feather points (1 / 5 / 10 each) in this level and the level's total; `runPoints` = earlier levels of the run,
     *  `totalPoints` = both (the HUD shows it). */
    points: number;
    pointsTotal: number;
    runPoints: number;
    totalPoints: number;
    /** Coins still in the level. */
    coinsLeft: number;
    /** Yarn balls still in the level. */
    yarnsLeft: number;
    /** `livesShown`: cat heads in the top-right corner (one per life); `livesEndless`: one head and ∞ (story). */
    /** `shown`: not faded out (it steps aside during a little scene in the level). */
    /** `meowLabel`: the meow's label as shown (re-texted by a language switch in the pause, 2026-12-18). */
    hud: { coinsText: string; meowReady: boolean; meowShown: boolean; meowLabel: string; livesShown: number; livesEndless: boolean; bossShown: number; bossHits: number; shown: boolean } | null;
    /** Meow: cooldown left (ms), how many meows this page has seen, and the last one's reach. */
    meow: { cooldownMs: number; count: number; last: MeowWave | null };
    /** Claw (C): cooldown left (ms), how many swipes this page has seen, and the last one's reach. */
    claw: { cooldownMs: number; count: number; last: ClawSwipe | null };
    /** Respawn point at the player's feet. */
    checkpoint: { x: number; y: number };
    /**
     * Enemies in level order: hitbox centre, facing, scared and how much fright is left (ms), harmful; `gone` = clawed
     * and fled (no hitbox until the level restarts), `spriteAlpha` fades as it runs off. Snakes only: `phase` of the
     * poison cycle (calm/warn/spray) and the poison `cloud` while it sprays; null for other enemies.
     */
    enemies: { kind: string; x: number; y: number; dir: number; scared: boolean; scaredMs: number; harmful: boolean; anim: string; gone: boolean; spriteAlpha: number; phase: string | null; cloud: { x: number; y: number; radius: number } | null }[];
    /** Moving platforms in level order: top-left corner and velocity. */
    platforms: { x: number; y: number; width: number; vx: number; vy: number; drawX: number; drawY: number }[];
    /** Crumbling platforms in level order: top-left corner, phase (solid/shaking/falling/gone) and the drawn image. */
    crumbles: { x: number; y: number; width: number; phase: string; solid: boolean; imageX: number; imageY: number; visible: boolean }[];
    /** Vines and trunks (trunks first, then vines, each in level order): the climbable rectangle. */
    climbables: { kind: string; x: number; y: number; width: number; height: number }[];
    /** Climbing events seen on this page: grabs, and the last let-go (how: jump/top/drop/ground/end). */
    climb: { grabs: number; steps: number; lastLetGo: string | null };
    /** Stalactites in level order: where it hangs (top centre), phase (hanging/shaking/falling/shattered), how far it fell. */
    stalactites: { x: number; y: number; phase: string; dropPx: number; visible: boolean }[];
    /** Golden fish: found in this level / hidden in it, and the ids ever found (saved in the browser). */
    treasures: { found: number; total: number; saved: string[]; left: number };
    /** Secret rooms in level order: is the cat inside, and the fake rock's alpha (1 = looks solid). */
    secrets: { inside: boolean; alpha: number; dust: number }[];
    /** The dark of the deep woods (M14): its darkness, the lights (circles in world px) and the glowing eyes drawn on the last frame, the moonlit rim edges; null in a level that is not dark. */
    night: { alpha: number; lights: { x: number; y: number; radius: number }[]; eyes: { kind: string; x: number; y: number; alpha: number }[]; rims: number } | null;
    /** The level's way out around the goal (the cave): the image's bounds and live fireflies; null when there is none. */
    exit: { left: number; right: number; top: number; bottom: number; fireflies: number } | null;
    /** Boulders closing hidden rooms (level order): claw hits taken, broken open. */
    boulders: { hits: number; broken: boolean }[];
    /**
     * The owl boss (the dawn; null elsewhere): its phase, attack (swoop | swoop-back | throw | slam), lives, claw hits on the
     * life it is on (of hitsPerLife), centre, where it strikes (its centre there) and the mark on the ground, whether touching
     * it hurts / the claw can hurt it, the edge arrow (view px) before a swoop, a cone in its talons, its falling cones (centre,
     * the ground they will hit, their shadow), stars over its head; the arena, whether its walls are closed and the camera
     * is locked onto it (reworked 2026-12-20).
     */
    boss: {
        phase: string; attack: string; hp: number; hits: number; hitsPerLife: number; x: number; y: number;
        target: { x: number; y: number }; mark: { x: number; y: number } | null; dir: number;
        harmful: boolean; vulnerable: boolean; frame: number; markVisible: boolean;
        arrow: { x: number; y: number; side: string } | null; carrying: boolean; dazed: boolean;
        cones: { x: number; y: number; ground: number; shadow: { width: number; alpha: number }; landsInMs: number }[];
        arena: { x: number; y: number; width: number; height: number }; closed: boolean; cameraLocked: boolean;
    } | null;
    /**
     * The owl attacking from afar on the hill (M15 step 4; null elsewhere): its phase, centre, target (where it aims /
     * strikes), swoop direction, whether its swoop hurts, its mark shows, a meow scared it; the open stretches (`owl-sky`).
     */
    owlStrike: {
        phase: string; x: number; y: number; target: { x: number; y: number }; dir: number; elapsedMs: number;
        harmful: boolean; shown: boolean; markVisible: boolean; scared: boolean; struck: boolean; gaveUp: boolean;
        /** The arrow at the view's edge where it will come from (view px; null while that is in view or no attack is coming). */
        arrow: { x: number; y: number; angle: number; side: string } | null;
        zones: { x: number; y: number; width: number; height: number }[];
        /** Tree crowns it cannot attack through (Tiled `cover`). */
        covers: { x: number; y: number; width: number; height: number }[];
        /** Its sprite (step 6): frame of ASSETS.OWL (null = hidden), scale, depth, flipped, tilt (rad), alpha; the edge arrow's eyes shown. */
        art: { frame: number | null; scale: number; depth: number; flipX: boolean; rotation: number; alpha: number; eyes: boolean };
    } | null;
    /**
     * Stretches where gusts blow (M15 step 7; Tiled `wind`, level order): the zone, which way and how hard, its phase, how far
     * through it, the strength now (0..1), and how many lines and leaves are flying (what shows it coming).
     */
    winds: { x: number; y: number; width: number; height: number; dir: number; power: number; phase: string; elapsedMs: number;
        strength: number; streaks: number; leaves: number }[];
    /** The hill's props (M15 step 8; Tiled `prop`, level order): which art, its feet, in front of the cat or behind. */
    props: { name: string; key: string; x: number; y: number; front: boolean }[];
    /** The spruce over each cover (level order): its texture, its feet, how opaque (see-through while the cat is under it). */
    coverArt: { key: string; x: number; y: number; alpha: number }[];
    /** Per checkpoint (level order): is its campfire burning? */
    campfiresLit: boolean[];
    timeMs: number;
    /**
     * Background layers, far to near: texture offset in px (= camera scrollX × factor, rounded); `y` = how far down the
     * screen the layer sits (a tall level, M15: it sinks as the camera climbs), `fillY` = the top of its fill below.
     */
    parallax: { key: string; factor: number; offsetX: number; tint: number; alpha: number; y: number; fillY: number | null }[];
    /** The sky colour behind the layers (#rrggbb): the camera's background (the hill's blends toward first light). */
    skyColor: string | null;
    /** A dawn: how far through the level (0..1) the sky and forest are, and the sun's screen y (null without a sun: the hill's first light by height, M15). */
    dawn: { progress: number; sunY: number | null } | null;
    /** Parallax FOLLOW_UPDATE listeners on the main camera; must stay 1 across restarts. */
    parallaxListeners: number;
    /** Juice: live particles, the visible cat's scale (squash & stretch), camera shake running. */
    effects: { particles: number; catScaleX: number; catScaleY: number; shaking: boolean } | null;
    /** Background loop: playing, M-muted, ducked by the pause, current volume, which track (sound key), whether a
     *  crossfade runs, and how many copies of the track exist. */
    music: { playing: boolean; muted: boolean; ducked: boolean; volume: number; track: string; fading: boolean; waiting: boolean; instances: number };
    /** Keys of recently played sound effects, newest last. */
    sfx: string[];
    /** The level is frozen under the pause overlay. */
    paused: boolean;
    /**
     * The pause menu (2026-12-12) while it is open: the screen shown (menu / controls / settings), the chosen item, the
     * chosen Settings row, the kind of level paused (platform / boat / run: which keys Controls lists), and the open
     * screen's text lines.
     */
    /** settingsTop: the Settings list's first row in view (M19: it scrolls on a phone). screen 'restart' = "Začať level
     *  odznova?" (2026-12-22), `yes`: Yes chosen there. */
    pause: { screen: string; item: string; settingsRow: string; settingsTop: number; kind: string; screenLines: string[]; yes: boolean } | null;
    /**
     * While the title screen is shown: background scroll (px), the blinking pointer at the chosen item, the levels
     * unlocked / chosen, and the menu (M8): the screen shown and the chosen item.
     */
    title: { scrollX: number; promptVisible: boolean; unlocked: number; selected: number; menu: { screen: string; item: string }; screenLines: string[];
        /** The Settings screen: the chosen row, and whether it asks "really clear the progress?" (with Yes chosen). */
        settings: { row: string; top: number; asking: boolean; yes: boolean };
        /** The background (M8): the level shown, the next one, and how far it has faded in (0..1). */
        backdrop: { level: number; next: number; t: number };
        /** The logo (2026-12-15): its texture (logo-sk / logo-en), the box round the letters, the cat and the bird on them
         *  (game px; the bird wherever it flies), shown (only with the main menu), the cat's and the bird's poses now, and the
         *  bird's flight (2026-12-18: the first title has it fly in, `birdPhase` away → arriving → perched). */
        logo: LogoState;
        /** The About screen (2026-12-18) while it is open: the page (author / contact / making / changes), the chosen link's
         *  id on the Contact page (else null) and its index, the page's scroll and how far it goes (px), the texts of the
         *  page now in view (top to bottom), and the game's version (the changelog's newest). */
        about: { page: string; item: string | null; link: number; scroll: number; maxScroll: number; lines: string[]; version: string } | null;
        /** The Badges screen (M18): the open page, its chosen row, its first row in view (it scrolls), the lines shown. */
        badges: { page: string; row: number; top: number; lines: string[] } | null } | null;
    /** Touch controls (M9): shown now (a touch screen, a level playing), and the keys the fingers hold. */
    /** `layout` (M19 step 2): where the buttons sit on this screen, in game px (outside 0..WIDTH in the black bars beside
     *  the game) and `layoutCss` the same in the touch layer's CSS px (null before the Touch scene has measured it). */
    touch: { visible: boolean; held: string[]; mode: string; floatAt: { x: number; y: number } | null; layout: TouchLayout | null; layoutCss: TouchLayout | null; look: string };
    /** Everything that can be tapped now (M9), by scene and name: its centre in game pixels. */
    taps: Record<string, Record<string, { x: number; y: number }>>;
    /** Sideways only (M9): upright with the touch controls on (the "turn the phone" overlay shows), full screen asked. */
    orientation: { portrait: boolean; fullscreenRequests: number };
    /** The player's settings (M8): music and sound volume in steps (0..SETTINGS.STEPS), touch controls (M9), language (M10), difficulty (2026-12-18). */
    settings: { music: number; sfx: number; touch: string; language: string; difficulty: string; skin: string; stats: boolean; vibrate: boolean; touchLook: string; dpad: string };
    /** Badges (M18): the earned ones (list order); the popups waiting; the one shown (phase, its text lines, its box). */
    badges: { got: string[]; /** the skin worn now (M18) */ skin: string; /** points of the rainbow cat's trail in a platform level (null: none) */ trail: number | null; queue: string[]; toast: { id: string; phase: ToastPhase; lines: string[]; x: number; y: number; width: number; height: number } | null };
    /**
     * The level-tuning overlay (dev tools, 2026-12-09; G or `?grid`): shown or not; where the cat is (`label` "L1-C · st.
     * 152 · r. 12", the section letter, column and row of its feet; on the river / in the tunnel `along` = z, no column);
     * `cursor` = the tile under the mouse. Filled in a level even while hidden.
     */
    devOverlay: DevOverlayState;
    /**
     * Anonymous statistics (M17): listening (dev: into memory, nothing leaves the page); every record made so far (as it
     * would be sent: event + properties, newest last); records waiting in the queue, batches handed on, records dropped.
     */
    analytics: { on: boolean; /** the Settings switch (M17 step 4) */ enabled: boolean; records: { event: string; props: Record<string, string | number | boolean | null> }[]; queued: number; batches: number; dropped: number };
    /** Result lines while the LevelComplete screen is shown; `finalScreen` = after the last level. */
    results: string[] | null;
    finalScreen: boolean;
    /**
     * The last level's cottage (null in other levels): the door open, and the way home once the goal is touched
     * (`phase`: walking / opening / entering / closing / home, null before).
     */
    home: { doorX: number; open: boolean; phase: string | null; catAlpha: number } | null;
    /**
     * A little scene playing in the level (M12 step 4), or null: the step (index and kind), the cat's pose, the line in
     * the dialogue box (text key, speaker, mood, letters shown of `length`, the portrait's frame, ▸ shown).
     * `cutsceneLog`: scenes started / ended, cues, across restarts.
     */
    cutscene: { id: string; step: number; do: string | null; pose: string | null;
        line: { text: string; who: string; mood: string; shown: number; length: number; portraitFrame: number; next: boolean } | null } | null;
    cutsceneLog: { started: string[]; ended: { id: string; skipped: boolean }[]; cues: { cue: string; skipped: boolean }[]; glints: number };
    /** zZz letters in the air over the cat asleep in a level scene (level 1's opening). */
    zzz: number;
    /** The owl asleep in its tree at the end of level 1 (M12 step 6): phase, feet, frame, facing, its zZz; null elsewhere. */
    perchOwl: { phase: string; x: number; y: number; frame: string; facing: number; visible: boolean; zzz: number } | null;
    /** The blue bird(s) of the level's little scenes (M12 step 9), in map order. */
    birds: { id: string; phase: string; x: number; y: number; facing: number; visible: boolean; wait: string | null }[];
    /** The owl on the hilltop (M15 step 9); null without one. */
    hilltopOwl: { phase: string; x: number; y: number; frame: string; facing: number; visible: boolean } | null;
    /** Every owl on the hill's dry trees (2026-12-18): the hilltop's ('owl') and the one waiting at the slope's foot ('owl-wake'). */
    hillOwls: { name: string; phase: string; x: number; y: number; frame: string; facing: number; visible: boolean }[];
    /** The chimney smoke in the valley beyond the hill (M15 step 9); null without it. */
    /** Level 2's bear snoring in the tunnel (2026-12-11): snores so far and the last one's loudness. */
    caveSnore: { count: number; last: number | null } | null;
    smoke: { on: boolean; particles: number; depth: number; scrollFactorX: number } | null;
    /** The firefly of the deep woods (M14), null in other levels. `path` = the path it scouts (-1 = none). */
    firefly: { x: number; y: number; phase: string; radius: number; flashing: boolean; path: number; dark: boolean; caught: boolean; stunned: boolean; fade: number } | null;
    /** The spider web at the night's start (M14 step 10): torn or whole, where it stands and where the firefly hangs. */
    web: { torn: boolean; x: number; catchY: number; box: { left: number; right: number; top: number; bottom: number } } | null;
    /** M14 step 11: hollow trees (the opening, shown by a flash yet); the swarm at the night's end (null elsewhere); how dark the night is (1 … 0 lifted). */
    hollows: { x: number; y: number; shown: boolean }[];
    swarm: { arrived: boolean; gathered: number; lift: number; dots: number } | null;
    nightStrength: number | null;
    /** Toads (M14 step 6), level order (also last in `enemies`): the tongue's phase, how far out it is (0..1), its tip. */
    /** Spiders (M14 step 7), level order (also in `enemies`, before the toads): offset below the anchor, the lowest it drops to. */
    spiders: { x: number; y: number; phase: string; offset: number; bottom: number; gone: boolean; scared: boolean; harmful: boolean }[];
    /** Swarms of moths (M14 step 8), level order: `dim` 0..1 (the firefly's light loses MOTHS.DIM.SHARE at 1), moths drawn. */
    moths: { phase: string; x: number; y: number; dim: number; count: number }[];
    toads: { x: number; y: number; phase: string; reach: number; tip: { x: number; y: number }; gone: boolean; scared: boolean }[];
    /** Glowing mushrooms (M14 step 5), level order; `strength` 0..1. `checkpointGlow`: per checkpoint, its mushrooms glow. */
    glows: { x: number; y: number; phase: string; strength: number }[];
    checkpointGlow: boolean[];
    /** "Mačka je doma!" (the Ending scene) while shown: the journey's summary lines, and whether the credits replaced it;
     *  the logo over the credits (2026-12-18; `visible` once it fades in, the bird flying onto it as on the title). */
    ending: { lines: string[]; credits: boolean; logo: LogoState } | null;
    /**
     * The story scene between levels (M12) while shown: its id, sentences, the one shown (`line`) and how many letters of
     * it (`shown`, of the wrapped text), whether it is fully typed, and whether the scene is over (`done`, `skipped` = by Esc).
     */
    story: {
        id: string; lines: string[]; line: number; shown: number; typed: boolean; done: boolean; skipped: boolean;
        /** The animated shot (null for a scene without one): its set, each actor's pose (y = feet), the night, the "zZz" in the air. */
        shot: { set: string; actors: Record<string, { x: number; y: number; anim: string | null; visible: boolean }>; dark: number; snoring: number } | null;
    } | null;
    /** Game time of the whole run (earlier levels + this one), ms. */
    totalTimeMs: number;
    /** Event-bus subscriber counts; must not grow across restarts (listener leaks). */
    listeners: Record<string, number>;
    /**
     * The boat ride (River scene), null in other scenes: the boat across (`x`, 0 = the middle) and along the river
     * (`z`), its speed across, the hop's height, and the route's length. `crashing`: stopped after hitting a rock or log;
     * `invulnerable`: just back at a buoy (`checkpoint.y` = its distance); `things`: rocks, logs and buoys of the route.
     */
    /** The run from the bear (Chase scene, M13), null in other scenes: the cat across (`x`, 0 = the middle) and along the
     *  tunnel (`z`), its speed across, the jump's height, the route's length and how far along it is (0..1). */
    chase: { x: number; z: number; vx: number; height: number; airborne: boolean; length: number; width: number; progress: number;
        /** The view (M13 step 2): the eye's distance in front of the cat, and the floor bands drawn this frame. */
        camDist: number; bands: number;
        /** The opening (step 8): the bear in its den ('sleep' / 'awake' / 'roar', null once the run is on), where the eye
         *  stands (the cat while running). The scene itself shows in `cutscene`, its zZz in `zzz`. */
        den: { bear: 'sleep' | 'awake' | 'roar' | null; eyeZ: number };
        /** The bear (step 3): its gap behind the cat, where it is, close / lunging, the stumble; the catch (everything
         *  stopped), untouchable after coming back, puffed up by a yarn ball. */
        bear: { gap: number; x: number; z: number; close: boolean; lunging: boolean };
        stumbling: boolean; caught: boolean; invulnerable: boolean; big: boolean;
        /** Obstacles (step 4): what stopped the run now (null = running); the route's things with each stalactite's phase and
         *  whether the cat tripped on it this life; how far ahead of the cat a stalactite starts shaking. */
        hurt: 'bear' | 'boulder' | 'stalactite' | 'crack' | null;
        things: (ChaseThing & { phase?: string; tripped?: boolean; collected?: boolean; batsPhase?: 'perched' | 'flying' | 'gone' })[]; dropTrigger: number;
        /** Deeper and faster (step 12): the speed now (px/s), the floor's height under the cat and the one the eye looks
         *  from; the route's chute (slide → chuteEnd) and cave-in, whether the cat slides now / is past the cave-in, the
         *  cave-in's rocks (all, falling or raising dust now, sprites shown), the bear roaring at the cave-in. */
        speed: number; floor: number; camLevel: number;
        descent: { slide: number; collapse: number; chuteEnd: number; sliding: boolean; collapsed: boolean; rocks: number; falling: number; rocksShown: number; roaring: boolean } | null;
        /** The look (step 5): the cat's and the bear's frames (CHASE.ART.*.frames), whether shown, the cat's scale; whether each
         *  route thing's sprite is shown (and its frame: a checkpoint's crystal lit); wall crystals drawn; how much moonlight (0..1 of the run's end stretch). */
        art: { catFrame: number; catVisible: boolean; catScale: number; bearFrame: number; bearVisible: boolean; bearScale: number; things: { visible: boolean; frame: number; key: string }[]; crystals: number; moon: number };
        /** The living cave (step 9): the decoration drawn this frame (its kinds), puddles and drops of water drawn, bat
         *  sprites shown; the hanging bats near the cat and the den's (phase, where), the flocks flying by; the vignette. */
        cave: { decor: string[]; puddles: number; drops: number; batsShown: number;
            bats: { x: number; z: number; h: number; phase: 'hanging' | 'flying' | 'gone' }[];
            denBats: { x: number; z: number; h: number; phase: 'hanging' | 'flying' | 'gone' }[];
            flocks: { z: number; t: number }[]; vignette: boolean };
        /** The end (step 10): its phase (run → approach → leap → escape → done), the last leap (own / auto), whether the
         *  bear roared at the edge; the chasm's edges, the cave mouth, where the eye and the bear stop, where the cat is out
         *  of sight, from where the last stretch counts and the earliest jump that clears the chasm. */
        finale: { phase: 'run' | 'approach' | 'leap' | 'escape' | 'done'; leap: 'own' | 'auto' | null; roared: boolean;
            end: number; chasmTo: number; mouthZ: number; eyeStop: number; bearStop: number; outZ: number; approachFrom: number; earliestLeap: number } } | null;
    river: { x: number; z: number; vx: number; height: number; airborne: boolean; length: number; width: number;
        crashing: boolean; invulnerable: boolean; big: boolean;
        /** The waterfall: going over it now, the boat's water level (0 above, -drop below), the drift speed, its distance. */
        falling: boolean; level: number; speed: number; fallsZ: number | null;
        /** How fast the water pushes the boat across now (currents, whirlpools; + = right), px/s. */
        push: number;
        /** The start: still tied to the mooring post (`moored`), or gathering speed after the rope snapped (`castingOff`). */
        moored: boolean; castingOff: boolean;
        /** The boat lantern's brightness now (it flickers between RIVER.LANTERN.MIN and 1). */
        lantern: number;
        /** Owls on the banks (route order): the frame shown (0 looking at the boat, 1 left, 2 right, 3 blinking, 4 hooting),
         *  whether it hooted; and how many fireflies glow now. */
        owls: { z: number; side: number; frame: number; hooted: boolean }[];
        fireflies: number;
        /** Animals on the banks in route order: which, which bank, where, what it is doing, how far from the water. */
        shore: { animal: string; side: number; z: number; phase: string; offset: number }[];
        /** Beavers in route order: across, distance, which way they swim, under water (after a meow), harmful. */
        beavers: { x: number; z: number; dir: number; diving: boolean; surfacing: boolean; harmful: boolean }[]; things: { type: string; x: number; z: number; width: number; value: number }[];
        /** The art: the boat's frame (0 straight, 1 leaning left, 2 right), shown (blinking), red (crash); bank decorations
         *  drawn; per thing: drawn now, and a buoy's frame (1 = lantern lit); the firefly on the boat's lantern shown (M14). */
        art: { boatFrame: number; boatVisible: boolean; boatTinted: boolean; banks: number; things: { visible: boolean; frame: number }[]; lanternFirefly: boolean } } | null;
}

export interface GameTestApi {
    game: Phaser.Game;
    getState(): GameState;
    /** Hold virtual inputs for `ms` of game time, then release. */
    press(keys: VirtualKey[], ms: number): Promise<void>;
    /** Hold virtual inputs until release() (for scripted runs that steer while polling the state). */
    hold(keys: VirtualKey[]): void;
    release(keys: VirtualKey[]): void;
    /** Moves the cat (in the River scene: the boat, `x` across the river and `y` = the distance along it; in the Chase
     *  scene: `x` across the tunnel, `y` = the distance run). */
    teleport(x: number, y: number): void;
    /** Resolve after `ms` of game time (robust when the machine or the tab runs slowly). */
    wait(ms: number): Promise<void>;
    /** Starts a little scene in the level: a key of CUTSCENES, or any id with steps of the spec's own. False if it cannot start. */
    playCutscene(id: string, steps?: CutStep[]): boolean;
    /** The running cat trips (Chase scene, M13 step 3; obstacles do it from step 4). */
    stumble(): void;
    /** Puts these things in the run instead of the level's (Chase scene, until it restarts): specs stay apart from the level design. */
    setChaseThings(things: ChaseThing[]): void;
    /** The hill's owl attacks in these open stretches instead of the map's (Game, until it restarts; M15 step 4). */
    setOwlSky(zones: { x: number; y: number; width: number; height: number }[]): void;
    /** Gusts blow in these zones instead of the map's (Game, until it restarts; M15 step 7). */
    setWinds(zones: { x: number; y: number; width: number; height: number; dir: 1 | -1; power: number; offsetMs?: number }[]): void;
    /** The sled ride's ground under `x` (M16 step 2): the first surface at or below `fromY` and its angle (radians,
     *  positive downhill to the right); null over a pit or in a level without slopes. */
    surfaceAt(x: number, fromY?: number): { y: number; angle: number } | null;
    /** These things on the sled track instead of the map's (Game, until it restarts; M16 step 4). */
    setSledThings(things: { kind: 'rock' | 'stump' | 'log' | 'branch' | 'bump'; x: number; y: number; width: number; height: number }[]): void;
    /** These surfaces and snow caps instead of the map's (Game, until it restarts; M16 step 6). */
    setSledSurfaces(zones: { kind: 'ice' | 'powder' | 'grass' | 'needles' | 'mud'; left: number; right: number; top: number; bottom: number }[]): void;
    setSnowCaps(caps: { x: number; y: number }[]): void;
    /** These animals crossing the track instead of the map's (Game, until it restarts; M16 step 7). */
    setCrossers(crossers: { kind: 'hare' | 'deer'; x: number; y: number }[]): void;
    /** Every text on screen now (visible, in a running scene, at least partly in view), with its box in game px (M10: do
     *  the texts fit?). */
    texts(): { scene: string; text: string; left: number; right: number; top: number; bottom: number }[];
    /** M11: the audio format loaded, how many MP3 buffers were trimmed, the rate sounds are decoded at, and every loaded
     *  sound's length in samples (at that rate), and the music loaded in the background (in order). */
    /** Badges (M18): earns these (saved and announced, as if the game had); clears them all (as clearing the progress does). */
    grantBadge(ids: BadgeId[]): BadgeId[];
    clearBadges(): void;
    audio(): { format: string | null; trimmed: number; rate: number; lengths: Record<string, number>; background: string[] };
}

declare global {
    interface Window { __game?: GameTestApi }
}

export function installTestApi (game: Phaser.Game): void
{
    // Installed once per page: counts every meow event, across restarts.
    const meowLog = { count: 0, last: null as MeowWave | null };
    const sledLog = { boards: 0, takeoffs: 0, lands: 0, hardLands: 0, brakes: 0, jumps: 0, ducks: 0, stumbles: 0, crashes: 0, surfaces: [] as (string | null)[], capShakes: 0, capDrops: 0, capLands: 0, snowHits: 0, crosserEnters: 0, crosserScared: 0, crosserBumped: 0 };
    events.on(EV.CROSSER_ENTER, () => sledLog.crosserEnters++);
    events.on(EV.CROSSER_FLEE, (e: { scared: boolean }) => { if (e.scared) sledLog.crosserScared++; else sledLog.crosserBumped++; });
    events.on(EV.SLED_SURFACE, (e: { kind: string | null }) => sledLog.surfaces.push(e.kind));
    events.on(EV.SNOWCAP_SHAKE, () => sledLog.capShakes++);
    events.on(EV.SNOWCAP_DROP, () => sledLog.capDrops++);
    events.on(EV.SNOWCAP_LAND, () => sledLog.capLands++);
    events.on(EV.SLED_STUMBLE, (e: { kind: string }) => { if (e.kind === 'snow') sledLog.snowHits++; });
    events.on(EV.SLED_JUMP, () => sledLog.jumps++);
    events.on(EV.SLED_DUCK, () => sledLog.ducks++);
    events.on(EV.SLED_STUMBLE, () => sledLog.stumbles++);
    events.on(EV.SLED_CRASH, () => sledLog.crashes++);
    events.on(EV.SLED_BOARD, () => sledLog.boards++);
    events.on(EV.SLED_TAKEOFF, () => sledLog.takeoffs++);
    events.on(EV.SLED_LAND, (e: { hard: boolean }) => { sledLog.lands++; if (e.hard) sledLog.hardLands++; });
    events.on(EV.SLED_BRAKE, () => sledLog.brakes++);
    events.on(EV.PLAYER_MEOW, (w: MeowWave) => { meowLog.count++; meowLog.last = { x: w.x, y: w.y, dir: w.dir, range: w.range, halfHeight: w.halfHeight, behind: w.behind }; });
    const climbLog = { grabs: 0, steps: 0, lastLetGo: null as string | null };
    events.on(EV.PLAYER_GRAB, () => { climbLog.grabs++; });
    events.on(EV.PLAYER_CLIMB_STEP, () => { climbLog.steps++; });
    events.on(EV.PLAYER_LET_GO, ({ how }: { how: string }) => { climbLog.lastLetGo = how; });
    const clawLog = { count: 0, last: null as ClawSwipe | null };
    events.on(EV.PLAYER_CLAW, (s: ClawSwipe) => { clawLog.count++; clawLog.last = { x: s.x, y: s.y, dir: s.dir, reach: s.reach, behind: s.behind, halfHeight: s.halfHeight }; });
    const cutsceneLog: GameState['cutsceneLog'] = { started: [], ended: [], cues: [], glints: 0 };
    events.on(EV.STORY_GLINT, () => { cutsceneLog.glints++; });
    events.on(EV.CUTSCENE_START, ({ id }: { id: string }) => { cutsceneLog.started.push(id); });
    events.on(EV.CUTSCENE_END, ({ id, skipped }: { id: string; skipped: boolean }) => { cutsceneLog.ended.push({ id, skipped }); });
    events.on(EV.CUTSCENE_CUE, ({ cue, skipped }: { cue: string; skipped: boolean }) => { cutsceneLog.cues.push({ cue, skipped }); });
    const gameScene = () => game.scene.getScene('Game') as Game;
    const riverScene = () => game.scene.getScene('River') as River;
    const chaseScene = () => game.scene.getScene('Chase') as Chase;
    // No fallback: while Preload is still loading no scene is running, and that must not read as 'Game'.
    const activeScene = () => game.scene.getScenes(true).find(s => s.scene.key !== 'Hud');

    // Timers run on the game loop, not a scene clock: a press that restarts a scene must still resolve.
    // The loop stops when the tab is hidden, so this is game time, not wall-clock time.
    const afterGameTime = (ms: number, done: () => void) => {
        let elapsed = 0;
        const step = (_time: number, delta: number) => {
            elapsed += delta;
            if (elapsed < ms) return;
            game.events.off(Phaser.Core.Events.STEP, step);
            done();
        };
        game.events.on(Phaser.Core.Events.STEP, step);
    };

    window.__game = {
        game,
        getState: () => {
            // Game objects are destroyed while Game is stopped (e.g. on the results screen); paused, they stay.
            const gs = gameScene();
            const g = gs?.sys.isActive() || gs?.sys.isPaused() ? gs : null;
            const p = g?.player;
            const map = g?.map;
            const cam = g?.cameras.main;
            const hud = game.scene.getScene('Hud') as Hud | null;
            const results = game.scene.getScene('LevelComplete') as LevelComplete | null;
            const ending = game.scene.getScene('Ending') as Ending | null;
            const story = game.scene.getScene('Story') as Story | null;
            const title = game.scene.getScene('Title') as Title | null;
            const pause = game.scene.getScene('Pause') as Pause | null;
            const touch = game.scene.getScene('Touch') as Touch | null;
            const rs = riverScene();
            const r = rs?.sys.isActive() || rs?.sys.isPaused() ? rs : null;
            const cs = chaseScene();
            const c = cs?.sys.isActive() || cs?.sys.isPaused() ? cs : null;
            return {
                scene: activeScene()?.scene.key ?? '',
                fps: game.loop.actualFps,
                levelNumber: state.level,
                levelName: levelDef(state.level).name,
                player: p?.body ? {
                    x: p.x, y: p.y,
                    vx: p.body.velocity.x, vy: p.body.velocity.y,
                    onGround: p.onGround,
                    anim: p.anim,
                    flipX: p.sprite.flipX,
                    spriteX: p.sprite.x, spriteY: p.sprite.y,
                    dying: p.dying, invulnerable: p.invulnerable, awaitingRelease: p.awaitingRelease,
                    big: p.big, spriteScale: p.sprite.scaleX,
                    climbing: p.climbing, climbKind: p.climbingOn?.kind ?? null, wind: p.wind, sliding: p.slideAngle !== null,
                    spriteAlpha: p.sprite.alpha, spriteAngle: p.sprite.angle
                } : null,
                level: map ? { width: map.widthInPixels, height: map.heightInPixels } : null,
                camera: cam ? { scrollX: cam.scrollX, scrollY: cam.scrollY, width: cam.width, height: cam.height, leadY: cam.followOffset.y, leadX: -cam.followOffset.x } : null,
                parkedSled: g?.parkedSled ? { x: g.parkedSled.x, y: g.parkedSled.y } : null,
                sled: p?.sled ? {
                    x: p.sled.x, y: p.sled.y, speed: p.sled.speed, vx: p.sled.vx, vy: p.sled.vy, angle: p.sled.angle, tilt: p.sled.tilt,
                    onGround: p.sled.onGround, braking: p.sled.braking, pushing: p.sled.pushing, walled: p.sled.walled,
                    surface: surfaceAt(p.sled.grid, p.sled.x, p.sled.y - TILE), ducking: p.sled.ducking, stumbleMs: p.sled.stumbleMs,
                    things: g!.sledThings.map(t => ({ kind: t.kind, x: t.x, y: t.y, width: t.width, height: t.height, tripped: t.tripped })),
                    surfaceKind: p.sled.surface, surfaces: p.sled.surfaces.map(z => ({ ...z })),
                    crossers: g!.crossers.map(c => ({ kind: c.life.kind, x: c.life.x, y: c.life.y, home: c.life.home, vx: c.life.vx, width: CROSSER.SIZE[c.life.kind].WIDTH, height: CROSSER.SIZE[c.life.kind].HEIGHT, phase: c.phase, scared: c.life.scared })),
                    look: {
                        anim: p.sprite.anims.currentAnim?.key ?? null, snow: g!.snowAt(p.sled.x, p.sled.y),
                        trail: g!.sledFx?.trail.points.length ?? 0, stretches: g!.sledFx?.trail.points.filter(t => t.gap).length ?? 0,
                        particles: g!.sledFx?.particles ?? 0
                    },
                    snowCaps: g!.snowCaps.map(c => ({ x: c.life.x, y: c.life.y, phase: c.phase, dropPx: c.life.dropPx, fallPx: c.life.fallPx, landsAfterS: c.life.landsAfterS })),
                    log: { ...sledLog, surfaces: [...sledLog.surfaces] }
                } : null,
                deaths: state.deaths,
                lives: state.lives,
                endless: state.endless,
                coins: state.coins,
                coinsTotal: state.coinsTotal,
                points: state.points,
                pointsTotal: state.pointsTotal,
                runPoints: state.runPoints,
                totalPoints: state.totalPoints,
                coinsLeft: g?.coins.countActive() ?? (r ? r.route.things.filter((t, i) => t.type === 'feather' && !r.collected.has(i)).length : 0),
                yarnsLeft: g?.yarns.countActive() ?? (r ? r.route.things.filter((t, i) => t.type === 'yarn' && !r.collected.has(i)).length : 0),
                hud: hud?.sys.isActive() || hud?.sys.isPaused() ? { coinsText: hud.coinsLabel, meowReady: hud.meowReady, meowShown: hud.meowShown, meowLabel: hud.meowLabelText, livesShown: hud.livesShown, livesEndless: hud.livesEndless, bossShown: hud.bossShown, bossHits: hud.bossHits, shown: hud.shownNow } : null,
                meow: { cooldownMs: p?.meowCooldown.remainingMs ?? r?.meowCooldown.remainingMs ?? c?.meowCooldown.remainingMs ?? 0, count: meowLog.count, last: meowLog.last },
                claw: { cooldownMs: p?.clawCooldown.remainingMs ?? 0, count: clawLog.count, last: clawLog.last },
                checkpoint: { ...state.checkpoint },
                enemies: g?.enemies.map(e => ({ kind: e.kind, x: e.x, y: e.y, dir: e.dir, scared: e.scared, scaredMs: e.scaredMs, harmful: e.harmful, anim: e.sprite.texture.key, gone: e.gone, spriteAlpha: e.sprite.alpha, phase: e instanceof Snake || e instanceof Bat || e instanceof Toad || e instanceof Spider ? e.phase : null, cloud: e instanceof Snake ? e.cloud : null })) ?? [],
                platforms: g?.platforms.map(p => ({ x: p.x, y: p.y, width: p.width, vx: p.body.velocity.x, vy: p.body.velocity.y, drawX: p.image.x, drawY: p.image.y })) ?? [],
                crumbles: g?.crumbles.map(c => ({ x: c.x, y: c.y, width: c.width, phase: c.phase, solid: c.solid, imageX: c.image.x, imageY: c.image.y, visible: c.image.visible })) ?? [],
                climbables: g?.climbables.map(c => ({ kind: c.kind, x: c.x, y: c.y, width: c.width, height: c.height })) ?? [],
                climb: { ...climbLog },
                stalactites: g?.stalactites.map(s => ({ x: s.x, y: s.y, phase: s.phase, dropPx: s.dropPx, visible: s.image.visible })) ?? [],
                treasures: { found: state.treasures, total: state.treasuresTotal, saved: loadFound(browserStore(), PROGRESS.TREASURES_KEY), left: g?.treasures.countActive() ?? 0 },
                secrets: g?.secrets.map(s => ({ inside: s.inside, alpha: s.alpha, dust: s.dust.getAliveParticleCount() })) ?? [],
                night: g?.darkness ? { alpha: NIGHT.ALPHA, lights: g.darkness.lights.map(l => ({ ...l })), eyes: g.darkness.drawnEyes.map(e => ({ ...e })), rims: g.darkness.rimCount } : null,
                exit: g?.exit ? (() => { const b = g.exit.image.getBounds(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, fireflies: g.exit.fireflies?.getAliveParticleCount() ?? 0 }; })() : null,
                campfiresLit: g?.checkpoints.map(c => c.lit) ?? [],
                boulders: g?.boulders.map(b => ({ hits: b.hits, broken: b.broken })) ?? [],
                boss: g?.boss && g.arena ? {
                    phase: g.boss.phase, attack: g.boss.logic.attack, hp: g.boss.hp, hits: g.boss.logic.hits, hitsPerLife: OWL_BOSS.HITS,
                    x: g.boss.logic.x, y: g.boss.logic.y, target: { ...g.boss.logic.target }, mark: g.boss.logic.mark, dir: g.boss.logic.dir,
                    harmful: g.boss.harmful, vulnerable: g.boss.logic.vulnerable, frame: Number(g.boss.sprite.frame.name), markVisible: g.boss.markVisible,
                    arrow: g.boss.arrow ? { x: g.boss.arrow.x, y: g.boss.arrow.y, side: g.boss.arrow.side } : null,
                    carrying: g.boss.carrying, dazed: g.boss.dazedShown,
                    cones: g.boss.cones.map(c => ({ x: c.logic.x, y: c.logic.y, ground: c.logic.ground, shadow: c.logic.shadow, landsInMs: c.logic.landsInMs })),
                    arena: { ...g.arena }, closed: g.arenaClosed, cameraLocked: g.cameraLocked
                } : null,
                owlStrike: g?.owlStrike ? (() => {
                    const o = g.owlStrike.logic;
                    return {
                        phase: o.phase, x: o.x, y: o.y, target: { ...o.target }, dir: o.dir, elapsedMs: o.elapsedMs, harmful: o.harmful,
                        shown: o.shown, markVisible: g.owlStrike.markVisible, scared: o.scared, struck: o.struck, gaveUp: o.gaveUp,
                        arrow: g.owlStrike.arrow ? { ...g.owlStrike.arrow } : null,
                        zones: g.owlSky.map(z => ({ x: z.x, y: z.y, width: z.width, height: z.height })),
                        covers: g.covers.map(z => ({ x: z.x, y: z.y, width: z.width, height: z.height })),
                        art: (() => {
                            const sp = g.owlStrike.sprite;
                            return { frame: sp.visible ? Number(sp.frame.name) : null, scale: sp.scaleX, depth: sp.depth, flipX: sp.flipX, rotation: sp.rotation, alpha: sp.alpha, eyes: g.owlStrike.eyes.visible };
                        })()
                    };
                })() : null,
                winds: g?.winds.map(w => ({
                    x: w.rect.x, y: w.rect.y, width: w.rect.width, height: w.rect.height, dir: w.dir, power: w.power,
                    phase: w.gust.phase, elapsedMs: w.gust.elapsedMs, strength: w.gust.strength,
                    streaks: w.streaks.getAliveParticleCount(), leaves: w.leaves.getAliveParticleCount()
                })) ?? [],
                props: g?.props.map(({ name, image }) => ({ name, key: image.texture.key, x: image.x, y: image.y, front: image.depth === DEPTH.FOREGROUND })) ?? [],
                coverArt: g?.coverArt.map(({ image }) => ({ key: image.texture.key, x: image.x, y: image.y, alpha: image.alpha })) ?? [],
                timeMs: state.timeMs,
                parallax: g?.parallax.layers.map(({ sprite, def, fill }) => ({ key: def.key, factor: def.factor, offsetX: sprite.tilePositionX, tint: sprite.tintTopLeft, alpha: sprite.alpha, y: sprite.y, fillY: fill?.y ?? null })) ?? [],
                skyColor: cam ? '#' + cam.backgroundColor.color.toString(16).padStart(6, '0') : null,
                dawn: g && (g.parallax.sunY !== null || g.parallax.followsProgress) ? { progress: g.parallax.progress, sunY: g.parallax.sunY } : null,
                parallaxListeners: cam?.listenerCount(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE) ?? 0,
                effects: g && p ? { particles: g.effects.particles, catScaleX: p.sprite.scaleX, catScaleY: p.sprite.scaleY, shaking: cam!.shakeEffect.isRunning } : null,
                sfx: [...sfxLog],
                music: { ...music.state, instances: game.sound.getAll(music.state.track).length },
                paused: (gs?.sys.isPaused() || rs?.sys.isPaused() || cs?.sys.isPaused()) ?? false,
                pause: pause?.sys.isActive() ? { screen: pause.menu.screen, item: pause.menu.item, settingsRow: pause.menu.settings.item, settingsTop: pause.menu.settings.top, kind: pause.kind, screenLines: pause.screenLines, yes: pause.menu.yes } : null,
                title: title?.sys.isActive() ? { scrollX: title.scrollX, promptVisible: title.promptVisible, unlocked: title.unlocked, selected: title.selected, menu: { screen: title.menu.screen, item: title.menu.item }, screenLines: title.screenLines,
                    settings: { row: title.menu.settings.item, top: title.menu.settings.top, asking: title.menu.settings.asking, yes: title.menu.settings.yes }, backdrop: { ...title.backdrop }, logo: title.logoState,
                    about: title.menu.screen === 'about' ? { ...title.aboutState, version: GAME_VERSION } : null,
                    badges: title.menu.screen === 'badges' ? title.badgesState : null } : null,
                settings: { ...playerSettings },
                badges: (() => {
                    const toast = game.scene.getScene('Toast') as Toast | null;
                    return { got: badges.earned, skin: wornSkin(), trail: g?.rainbow?.length ?? null, queue: [...(toast?.queue ?? [])], toast: toast?.shown ? { ...toast.shown, lines: [...toast.shown.lines] } : null };
                })(),
                devOverlay: { ...devOverlay, cursor: devOverlay.cursor && { ...devOverlay.cursor } },
                analytics: { on: analytics.on, enabled: analytics.enabled, records: analytics.log.map(r => ({ event: r.event, props: { ...r.props } })), queued: analytics.queued, batches: analytics.batches, dropped: analytics.dropped },
                touch: { visible: touch?.visible ?? false, held: touch?.held ?? [], mode: touch?.mode ?? 'level', floatAt: touch?.floatAt ?? null,
                    layout: touch?.layout ? structuredClone(touch.layout) : null, layoutCss: touch?.layout ? touch.layoutCss : null, look: playerSettings.touchLook },
                taps: shownTapTargets(),
                orientation: { portrait: isPortrait(), fullscreenRequests: fullscreenRequests() },
                results: results?.sys.isActive() ? [...results.lines] : null,
                finalScreen: results?.sys.isActive() ? results.final : false,
                home: g?.cottage ? { doorX: g.cottage.doorX, open: g.cottage.open, phase: g.homecoming?.phase ?? null, catAlpha: g.player.sprite.alpha } : null,
                cutscene: (() => {
                    // A scene in a platform level, or the bear's run's opening (M13 step 8).
                    const sc = g?.cutscene ? { cut: g.cutscene, d: g.dialogue, pose: g.player.pose } : c?.cutscene ? { cut: c.cutscene, d: c.dialogue, pose: c.catPose } : null;
                    if (!sc) return null;
                    const l = sc.cut.line;
                    return {
                        id: sc.cut.id, step: sc.cut.index, do: sc.cut.step?.do ?? null, pose: sc.pose,
                        line: l ? { text: l.text, who: l.who, mood: l.mood, shown: l.shown, length: l.length, portraitFrame: sc.d.frame, next: sc.d.nextShown } : null
                    };
                })(),
                zzz: g?.snore?.count ?? c?.snore?.count ?? 0,
                perchOwl: g?.perchOwl ? { phase: g.perchOwl.logic.phase, x: g.perchOwl.logic.x, y: g.perchOwl.logic.y, frame: g.perchOwl.logic.frame, facing: g.perchOwl.logic.facing, visible: g.perchOwl.sprite.visible, zzz: g.perchOwl.zzz } : null,
                cutsceneLog: { started: [...cutsceneLog.started], ended: cutsceneLog.ended.map(e => ({ ...e })), cues: cutsceneLog.cues.map(e => ({ ...e })), glints: cutsceneLog.glints },
                spiders: (g?.spiders ?? []).map(s => ({ x: s.x, y: s.y, phase: s.phase, offset: s.drop.offset, bottom: s.drop.bottom, gone: s.gone, scared: s.scared, harmful: s.harmful })),
                moths: (g?.swarms ?? []).map(m => ({ phase: m.phase, x: m.logic.center.x, y: m.logic.center.y, dim: m.logic.dim, count: m.logic.moths().length })),
                toads: (g?.toads ?? []).map(t => ({ x: t.x, y: t.y, phase: t.phase, reach: t.tongue.reach, tip: t.tongue.tip(t.mouth), gone: t.gone, scared: t.scared })),
                glows: (g?.glows ?? []).map(m => ({ x: m.x, y: m.y, phase: m.logic.phase, strength: m.logic.strength })),
                checkpointGlow: g?.checkpoints.map(c => c.glowing) ?? [],
                firefly: g?.firefly ? (f => ({ x: f.x, y: f.y, phase: f.phase, radius: f.radius, flashing: f.flashing, path: f.path, dark: f.dark, caught: f.caught, stunned: f.stunnedNow, fade: f.fade }))(g.firefly.logic) : null,
                hollows: g?.hollows.map(h => ({ x: h.opening.x, y: h.opening.y, shown: h.logic.shown })) ?? [],
                swarm: g?.swarm ? { arrived: g.swarm.logic.arrived, gathered: g.swarm.logic.gathered, lift: g.swarm.logic.lift, dots: g.swarm.logic.dots().length } : null,
                nightStrength: g?.darkness ? g.darkness.strength : null,
                web: g?.web ? { torn: g.web.torn, x: g.web.catchAt.x, catchY: g.web.catchAt.y, box: g.web.box } : null,
                birds: (g?.perchBirds ?? []).map(b => ({ id: b.id, phase: b.logic.phase, x: b.logic.x, y: b.logic.y, facing: b.logic.facing, visible: b.sprite.visible, wait: b.wait?.phase ?? null })),
                hillOwls: (g?.hillOwls ?? []).map(o => ({ name: o.name, phase: o.logic.phase, x: o.logic.x, y: o.logic.y, frame: o.frame, facing: o.facing, visible: o.sprite.visible })),
                hilltopOwl: g?.hilltopOwl ? { phase: g.hilltopOwl.logic.phase, x: g.hilltopOwl.logic.x, y: g.hilltopOwl.logic.y, frame: g.hilltopOwl.frame, facing: g.hilltopOwl.facing, visible: g.hilltopOwl.sprite.visible } : null,
                caveSnore: g?.tunnelSnore ? { count: g.tunnelSnore.count, last: g.tunnelSnore.last } : null,
                smoke: g?.smoke ? { on: g.smoke.on, particles: g.smoke.emitter.getAliveParticleCount(), depth: g.smoke.emitter.depth, scrollFactorX: g.smoke.emitter.scrollFactorX } : null,
                ending: ending?.sys.isActive() ? { lines: [...ending.lines], credits: ending.creditsShown, logo: ending.logoState } : null,
                story: story?.sys.isActive() ? story.info : null,
                totalTimeMs: state.totalTimeMs,
                listeners: Object.fromEntries(Object.values(EV).map(e => [e, events.listenerCount(e)])),
                chase: c ? { x: c.cat.x, z: c.cat.z, vx: c.cat.vx, height: c.hop.height, airborne: c.hop.airborne, length: c.route.length, width: CHASE.WIDTH, progress: c.progress, camDist: c.view.camDist, bands: c.bandsDrawn, den: { bear: c.denBear, eyeZ: c.eyeZ },
                    bear: { gap: c.bear.gap, x: c.bearX, z: c.bearZ, close: c.bear.close, lunging: c.bear.lunging },
                    stumbling: c.bear.stumbling, caught: c.hurtMs > 0 && c.hurtCause === 'bear', invulnerable: c.invulnerableMs > 0, big: c.big,
                    hurt: c.hurtMs > 0 ? c.hurtCause : null, dropTrigger: c.dropTrigger,
                    speed: c.speed, floor: c.floorAt(c.cat.z), camLevel: c.camLevel,
                    descent: c.route.descent ? { ...c.route.descent, chuteEnd: chuteEnd(c.route.descent, CHASE.DESCENT), sliding: c.sliding, collapsed: c.cat.z >= c.route.descent.collapse,
                        rocks: c.rocks.length, falling: c.rockMs.size, rocksShown: c.rocksShown, roaring: c.roarMs > 0 } : null,
                    things: c.route.things.map((t, i) => ({ ...t, ...(c.drops.has(i) ? { phase: c.drops.get(i)!.phase } : {}),
                        ...(t.type === 'pebbles' || t.type === 'root' ? { tripped: c.tripped.has(i) } : {}),
                        ...(c.rootBats.has(i) ? { batsPhase: c.rootBats.get(i)!.phase } : {}),
                        ...(t.type === 'feather' ? { collected: c.collected.has(i) } : {}) })),
                    art: { catFrame: Number(c.catSprite.frame.name), catVisible: c.catSprite.visible, catScale: c.catSprite.scaleX, bearFrame: Number(c.bearSprite.frame.name),
                        bearVisible: c.bearSprite.visible, bearScale: c.bearSprite.scaleX, things: c.thingArt.map(a => ({ visible: a.some(o => o.visible), frame: Number(a[0]?.frame.name) || 0, key: a[0]?.texture.key ?? '' })), crystals: c.crystalsShown, moon: moonLight(c.progress, CHASE.LOOK.MOON.FROM) },
                    cave: { decor: [...c.caveShown.decor], puddles: c.caveShown.puddles, drops: c.caveShown.drops, batsShown: c.caveShown.bats,
                        bats: [...c.caveBats.values()].map(b => ({ x: b.x, z: b.z, h: b.h, phase: b.phase })),
                        denBats: c.denBats.map(b => ({ x: b.x, z: b.z, h: b.h, phase: b.phase })),
                        flocks: c.flocks.map(f => ({ z: f.at(0).z, t: f.t })), vignette: c.vignette.visible },
                    finale: { phase: c.finale.phase, leap: c.finale.leap, roared: c.finale.roared, end: c.finale.end, chasmTo: c.finale.chasmTo, mouthZ: c.finale.mouthZ,
                        eyeStop: c.finale.eyeStop, bearStop: c.finale.bearStop, outZ: c.finale.outZ, approachFrom: c.finale.approachFrom, earliestLeap: c.finale.earliestLeap } } : null,
                river: r ? { x: r.boat.x, z: r.boat.z, vx: r.boat.vx, height: r.hop.height, airborne: r.hop.airborne, length: r.route.length, width: RIVER.WIDTH,
                    crashing: r.crashMs > 0, invulnerable: r.invulnerableMs > 0, big: r.big,
                    owls: r.route.things.flatMap((t, i) => t.type === 'owl' ? [{ z: t.z, side: t.side, frame: Number((r.thingArt[i][0] as Phaser.GameObjects.Sprite).frame.name), hooted: r.owlHoots.has(i) }] : []),
                    fireflies: r.firefliesLit,
                    shore: [...r.shore.entries()].map(([i, v]) => { const t = r.route.things[i] as { animal: string; side: number }; return { animal: t.animal, side: t.side, z: v.z, phase: v.phase, offset: v.offset }; }),
                    beavers: [...r.beavers.values()].map(b => ({ x: b.x, z: b.z, dir: b.dir, diving: b.diving, surfacing: b.surfacing, harmful: b.harmful })),
                    push: r.push,
                    lantern: r.flicker,
                    moored: r.introMs <= RIVER.CAST_OFF.WAIT_MS,
                    castingOff: r.introMs > RIVER.CAST_OFF.WAIT_MS && r.introMs <= RIVER.CAST_OFF.WAIT_MS + RIVER.CAST_OFF.EASE_MS,
                    falling: r.plunge.active, level: r.boatLevel, fallsZ: r.route.falls?.z ?? null,
                    speed: driftSpeed(r.boat.z, r.route.falls, RIVER.SPEED, RIVER.FALLS.SPEED_BELOW),
                    things: r.route.things.map(t => ({ type: t.type, x: t.x, z: t.z, width: t.type === 'log' ? t.width : t.type === 'rock' ? RIVER.ROCK.WIDTH : t.type === 'feather' ? RIVER.FEATHER.WIDTH : RIVER.BUOY.WIDTH,
                        value: t.type === 'feather' ? t.value : 0 })),
                    art: { boatFrame: Number(r.boatSprite.frame.name), boatVisible: r.boatSprite.visible, boatTinted: r.boatSprite.isTinted, banks: r.banksShown, lanternFirefly: r.lanternFirefly.visible,
                        things: r.thingArt.map(a => { const o = a[0] as Phaser.GameObjects.Sprite | undefined; return { visible: o?.visible ?? false, frame: Number(o?.frame?.name) || 0 }; }) } } : null
            };
        },
        hold: keys => keys.forEach(k => virtualKeys.add(k)),
        release: keys => keys.forEach(k => virtualKeys.delete(k)),
        press: (keys, ms) => new Promise(resolve => {
            keys.forEach(k => virtualKeys.add(k));
            afterGameTime(ms, () => {
                keys.forEach(k => virtualKeys.delete(k));
                resolve();
            });
        }),
        teleport: (x, y) => {
            const rs = riverScene();
            const cs = chaseScene();
            if (rs?.sys.isActive()) rs.teleport(x, y);
            else if (cs?.sys.isActive()) cs.teleport(x, y);
            else gameScene().player.teleport(x, y);
        },
        wait: ms => new Promise(resolve => {
            afterGameTime(ms, resolve);
        }),
        playCutscene: (id, steps) => gameScene().startCutscene(id, steps ?? CUTSCENES[id]),
        stumble: () => chaseScene().stumble(),
        setChaseThings: things => chaseScene().setThings(things),
        setOwlSky: zones => gameScene().setOwlSky(zones),
        setWinds: zones => gameScene().setWinds(zones),
        setSledThings: things => gameScene().setSledThings(things),
        setSledSurfaces: zones => gameScene().setSledSurfaces(zones),
        setSnowCaps: caps => gameScene().setSnowCaps(caps),
        setCrossers: crossers => gameScene().setCrossers(crossers),
        surfaceAt: (x, fromY) => {
            const grid = gameScene()?.slopeGrid;
            const y = grid ? surfaceAt(grid, x, fromY) : null;
            return grid && y !== null ? { y, angle: slopeAt(grid, x, fromY)! } : null;
        },
        grantBadge: ids => badges.grant(ids),
        clearBadges: () => badges.clear(),
        audio: () => {
            const cache = window.__game!.game.cache.audio;
            const lengths: Record<string, number> = {};
            for (const key of cache.getKeys()) { const b = cache.get(key); if (b instanceof AudioBuffer) lengths[key] = b.length; }
            const rate = (window.__game!.game.sound as Phaser.Sound.WebAudioSoundManager).context?.sampleRate ?? 0;
            return { format: audioLoad.format, trimmed: audioLoad.trimmed, rate, lengths, background: [...audioLoad.background] };
        },
        texts: () => {
            const shown = (o: Phaser.GameObjects.GameObject): boolean => {
                for (let p: Phaser.GameObjects.Container | null = o as unknown as Phaser.GameObjects.Container; p; p = p.parentContainer) {
                    if (!p.visible || p.alpha === 0) return false;
                }
                return true;
            };
            const out: ReturnType<GameTestApi['texts']> = [];
            for (const scene of game.scene.getScenes(true)) {
                if (!scene.sys.isVisible()) continue;
                const visit = (list: Phaser.GameObjects.GameObject[]) => {
                    for (const o of list) {
                        if (o instanceof Phaser.GameObjects.Container) visit(o.list);
                        else if (o instanceof Phaser.GameObjects.Text && o.text.trim() !== '' && shown(o)) {
                            // In view: a text in the level moves with the camera (one fixed to the screen does not). Inside a
                            // container, the outermost container's scroll factor is the one that counts.
                            let top: { scrollFactorX: number; scrollFactorY: number } = o;
                            for (let p = o.parentContainer; p; p = p.parentContainer) top = p;
                            const w = o.getBounds(), cam = scene.cameras.main;
                            const dx = cam.scrollX * top.scrollFactorX, dy = cam.scrollY * top.scrollFactorY;
                            const b = { left: w.left - dx, right: w.right - dx, top: w.top - dy, bottom: w.bottom - dy };
                            // Wholly off screen (e.g. the credits waiting below before they rise) is not on screen.
                            if (b.right <= 0 || b.left >= GAME.WIDTH || b.bottom <= 0 || b.top >= GAME.HEIGHT) continue;
                            out.push({ scene: scene.scene.key, text: o.text, left: b.left, right: b.right, top: b.top, bottom: b.bottom });
                        }
                    }
                };
                visit(scene.children.list);
            }
            return out;
        }
    };
}
