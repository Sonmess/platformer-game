// All tunable values live here (see CLAUDE.md). Logical resolution per docs/decisions/0002.
// Texts the player sees are in src/config/texts.ts (Slovak and English, M10); the `TEXT` getters here pick the language.
import type { Settings, TouchLook, Tuning } from '../core/settings';
import type { BossPace, OwlAttack } from '../core/owlBoss';
import type { BeatDef } from '../core/story';
import type { ScriptStep } from '../core/cutscene';
import type { LevelEntry } from '../core/state';
import { deriveSled, type SledCamera, type SledFeel, type SledSurfaceKind, type SledThingKind } from '../core/sled';
import type { SnowCapTuning } from '../core/snowcap';
import type { CrosserKind, CrosserGait, CrosserSize, CrosserTuning } from '../core/crosser';
import { texts } from './texts';
import type { LogoKey } from '../core/logo';
import type { BadgeId, BadgeRules } from '../core/badges';
import type { CatColors, SkinId } from '../core/skins';
import { LOGO_ART } from './logoArt';

export const GAME = {
    WIDTH: 480,
    HEIGHT: 270,
    BACKGROUND: '#1b2a1f',      // boot/results screens; the level shows PARALLAX.SKY_COLOR
    PARENT_ID: 'game-container'
} as const;

/** Tile size in px; designer-facing distances are expressed in tiles. */
export const TILE = 16;

// Designer-facing movement outcomes (see references/jump-feel.md). Physics is derived below.
export const PLAYER_FEEL = {
    runSpeed: 130,          // px/s
    accelTime: 0.08,        // s to reach runSpeed on the ground
    decelTime: 0.06,        // s to stop on the ground
    airControl: 0.8,        // multiplier on acceleration in the air (<1 = committed arcs)
    airDragMult: 0.3,       // multiplier on stopping drag in the air (keeps momentum over gaps)
    jumpHeightTiles: 3.5,   // peak height of a full (held) jump
    timeToApex: 0.36,       // s
    fallGravityMult: 1.8,   // fall heavier than rise, so jumps don't feel floaty
    jumpCutMult: 0.45,      // releasing jump while rising multiplies vy by this (short hop)
    apexHangMult: 0.5,      // gravity multiplier near the apex
    apexThreshold: 20,      // |vy| below this (px/s) counts as "near the apex"
    maxFallSpeed: 420,      // px/s; keep maxFallSpeed / 60 below TILE (no tunneling)
    coyoteTime: 0.1,        // s after leaving a ledge you can still jump
    jumpBuffer: 0.12        // s a jump press is remembered before landing
} as const;

/** Physics derived from PLAYER_FEEL; never hand-tune these. Y axis points down. */
export function derivePhysics (feel: typeof PLAYER_FEEL, tile: number)
{
    const h = feel.jumpHeightTiles * tile;
    const t = feel.timeToApex;
    const gravity = (2 * h) / (t * t);
    return {
        gravity,                                    // world gravity = rise gravity
        fallGravity: gravity * feel.fallGravityMult,
        jumpVelocity: -(2 * h) / t,
        groundAccel: feel.runSpeed / feel.accelTime,
        groundDecel: feel.runSpeed / feel.decelTime
    };
}

export const PHYSICS = derivePhysics(PLAYER_FEEL, TILE);

/** Draw order; higher is in front. */
export const DEPTH = {
    PARALLAX: -100,         // background layers stack upwards from here, behind the tilemap (0)
    TREASURE: -1,           // behind the tilemap: hidden by the fake rock of a secret room until it turns see-through
    CLIMBABLES: 2,          // vines and tree trunks, above the tilemap (roots over the ground), behind platforms
    PLATFORMS: 5,           // moving platforms, above the tilemap
    PLAYER: 10,
    FOREGROUND: 15,         // bushes the cat hides in: in front of it
    EFFECTS: 20,
    DARKNESS: 25,           // the dark of the deep woods (M14), over the whole world, under the dialogue box (DIALOGUE.DEPTH)
    NIGHT_GLOW: 26          // what shows through the dark: the moonlit rim of the terrain, glowing eyes
} as const;

/**
 * The dark of the deep woods (M14 step 3, ADR 0020; src/systems/Darkness.ts, pure light in src/core/light.ts): a dark
 * layer over a level whose `PlatformLevelDef.darkness` is set, with holes where lights shine (a small one around the cat
 * now, the firefly's later). Fair dark: it hides feathers, secrets and decoration, never death: the terrain's edges keep a
 * faint moonlit rim and the enemies' eyes glow over the dark (fading where a light shows the enemy itself).
 */
export const NIGHT = {
    COLOR: 0x04030a,
    ALPHA: 0.94,                // how dark it is away from any light
    MARGIN_PX: 32,              // the dark layer reaches this far past the view, so it never lags the camera at the edges
    INNER: 0.4,                 // share of a light's radius at full strength (then it fades out to the radius)
    LIGHT_TEX: { key: 'night-light', RADIUS_PX: 128, BANDS: 6 },    // the light baked once (as big as the flash), stepped like pixel art
    CAT_LIGHT: { RADIUS_PX: 34, OFFSET_Y: -4 },     // the little the cat sees by itself: around its body
    RIM: { COLOR: 0x8f8fd8, ALPHA: 0.5, SIDE_ALPHA: 0.28 },
    EYES: {
        COLOR: 0xfff3a6,
        GLOW: { COLOR: 0xffd24a, ALPHA: 0.5 },
        HIDE_IN_LIGHT: 0.75,    // at this much light the eyes are gone (the enemy itself is seen)
        // Where the eyes sit (the eye pixel of the art), from the sprite's top centre: x toward where it faces; `gap` > 0 =
        // two eyes that far apart (the bat hangs facing us).
        hedgehog: { dx: 5, dy: 7, gap: 0 },
        crow: { dx: 6, dy: 6, gap: 0 },
        snake: { dx: 7, dy: 4, gap: 0 },
        bat: { dx: -1, dy: 11, gap: 3 },
        toad: { dx: 3, dy: 2, gap: 0 },
        spider: { dx: 0, dy: 4, gap: 3 }
    }
} as const;

/**
 * Glowing mushrooms of the deep woods (M14 step 5, ADR 0020; pure src/core/glow.ts, drawn by src/entities/GlowMushrooms.ts):
 * Tiled points `glow` (where the cluster stands). The firefly flying near a cap kindles it; lit ones are lights in the dark
 * and stay lit through deaths until the level starts over. A night checkpoint (`PlatformLevelDef.checkpoints`
 * 'mushrooms') is a cluster of big ones instead of the campfire, kindled when the cat reaches it.
 */
export const GLOW = {
    IGNITE_PX: 30,              // the firefly this near a cap kindles it (it flies ABOVE_PX over the cat: walking past is enough)
    CAP_Y: 6,                   // where the caps are, above the Tiled point
    KINDLE_MS: 700,             // the glow eases in
    LIGHT: { RADIUS_PX: 40, OFFSET_Y: -5, PULSE: 0.06, PULSE_PERIOD_MS: 2600 },
    CHECKPOINT: { RADIUS_PX: 64, REACHED_PX: 44, OFFSET_Y: -10, EASE_MS: 400 },  // the current one / one reached before
    LOOK: {                     // tools/night.mjs: a cluster standing on its bottom centre; frame DARK dull, LIT bright teal
        SMALL: { key: 'night-glow-small', url: 'assets/own/night/glow-small.png', frameWidth: 16, frameHeight: 12 },
        BIG: { key: 'night-glow-big', url: 'assets/own/night/glow-big.png', frameWidth: 36, frameHeight: 24 },     // a checkpoint
        DARK: 0,
        LIT: 1
    }
} as const;

/**
 * The spider web at the night's start (M14 step 10; src/entities/Web.ts): a Tiled rectangle `web` (its bottom on the
 * ground) with the firefly caught in it, there only when the level's opening plays (a new game, on from the dusk forest);
 * otherwise it hangs torn. It blocks the way up to the top of the level; one claw swipe tears it and frees the firefly,
 * which thanks the cat (the scene `firefly-free`).
 */
export const WEB = {
    ART: { key: 'night-web', url: 'assets/own/night/web.png', frameWidth: 32, frameHeight: 64, WHOLE: 0, TORN: 1 },
    CATCH_Y: 0.4,               // where the firefly hangs in it: share of the rectangle's height from its top
    FREE_SCENE: 'firefly-free',
    SHAKE: { PX: 1, MS: 120 },  // the torn web sways once
    SILK: { COUNT: 10, COLOR: 0xd8dce8, SPREAD_PX: 18, FALL_PX: 26, MS: 700 }  // bits of silk drifting down
} as const;

/**
 * The night's cues and named places (M14 step 11). TOAD_LICK and WAKE come from Tiled `cue` zones (no scene: the cat stays
 * in the player's hands), SWARM and LANTERN from the scripts `swarm-lake` and `boat-bird`.
 */
export const NIGHT_CUES = {
    PROPERTY: 'cue',                // the Tiled `cue` zone's string property: which cue it fires
    TOAD_LICK: 'toad-lick',         // the toad nearest the cat licks at the firefly at once; its tongue stuns it: dark until …
    WAKE: 'firefly-wake',           // … this
    SWARM: 'swarm',                 // the swarm comes, the night lifts
    LANTERN: 'firefly-lantern',     // the firefly flies to the Tiled `place` point LANTERN_PLACE (the boat's lantern)
    LANTERN_PLACE: 'lantern',
    // The hill's foot (M15 step 3, the opening `hill-landing`): the firefly off the lantern to the cat, then home to its
    // swarm (toward the Tiled `place` HOME_PLACE, fading out); an owl hoots far up the hill.
    FIREFLY_BYE: 'firefly-bye',
    FIREFLY_HOME: 'firefly-home',
    HOME_PLACE: 'firefly-home',
    OWL_FAR: 'owl-far'
} as const;

/**
 * The hollow tree of the deep woods (M14 step 11; Tiled point `hollow` = the tree's foot; pure src/core/hollow.ts, drawn by
 * src/entities/HollowTree.ts): the golden fish inside (a Tiled `treasure` within HOLD_PX of the opening) is hidden until
 * the firefly flashes within REVEAL_PX of the opening; then the hollow shows and the fish can be taken. Stays shown through
 * deaths, until the level starts over.
 */
export const HOLLOW = {
    REVEAL_PX: 80,
    OPENING_Y: 34,              // the opening's centre above the tree's foot
    HOLD_PX: 20,
    ART: { key: 'night-hollow', url: 'assets/own/night/hollow.png', frameWidth: 40, frameHeight: 96, DARK: 0, SHOWN: 1 },
    SPARKLE: { COUNT: 10, COLOR: 0xffe08a, PX: 16, MS: 900 }
} as const;

/**
 * The firefly's swarm at the night's end (M14 step 11; Tiled point `swarm` = the cloud's middle, over the lake; pure
 * src/core/swarm.ts, drawn by src/entities/Swarm.ts): hidden until the scene's cue `swarm`; then the fireflies fly in from
 * over the trees (ARRIVE_MS), hang in a drifting cloud blinking, and the night lifts (LIFT_MS, the dark layer fades out).
 */
export const SWARM = {
    COUNT: 28,
    SPREAD: { X_PX: 72, Y_PX: 34 },     // the cloud's half-size round its point
    FROM: { DX: 140, DY: -110 },        // where they come from (over the trees, up to the right)
    ARRIVE_MS: 2200,
    DRIFT: { PX: 5, PERIOD_MS: 2600 },
    BLINK_MS: 1500,
    LIFT_MS: 3000,
    LIGHTS: 4,                          // the cloud's lights in the dark (a few big ones, not one per firefly)
    LIGHT_RADIUS_PX: 110
} as const;

/**
 * A swarm of moths (M14 step 8, ADR 0020; pure src/core/moths.ts, drawn by src/entities/Moths.ts; Tiled point `moths` =
 * their spot): the lit firefly near their spot → they come and circle it, and its light dims by DIM.SHARE while they
 * crowd it; the flash (meow) scatters them, and they stay away until the cat dies. Harmless to the cat.
 */
export const MOTHS = {
    COUNT: 7,
    NOTICE_PX: 64,
    LEASH_PX: 120,
    SPEED_PX_S: 170,            // PLAYER_FEEL.runSpeed is 130: they keep up with a running cat
    CLOSE_PX: 16,
    DIM: { SHARE: 0.5, MS: 600 },
    ORBIT: { PX: 14, IDLE_PX: 9, TURN_MS: 1400, SQUASH: 0.7, FLUTTER_MS: 230 },
    SCATTER: { REACH_PX: 120, PX_S: 140, MS: 700 },
    LOOK: { key: 'night-moth', url: 'assets/own/night/moth.png', frameWidth: 5, frameHeight: 4, FLAP_MS: 90 }  // wings open / shut
} as const;

/** Share of a gap a critically damped spring closes in its catch-up time (from rest): (1 + ωt)·e^(-ωt) = 0.1 at ωt ≈ 3.89. */
const SPRING_CATCH_UP_WT = 3.89;
const FIREFLY_CATCH_UP_S = 0.55;    // the firefly closes 90 % of a gap to its spot by the cat in this time

/**
 * The firefly of the deep woods (M14 step 4, ADR 0020; pure logic src/core/firefly.ts, drawn by src/entities/Firefly.ts):
 * it flies after the cat on a spring, a little ahead of and above it, weaving, and lights the dark around itself. The
 * meow makes it flash (a bigger light for a moment). Standing still near a Tiled `firefly-path` sends it scouting along it.
 */
export const FIREFLY = {
    FOLLOW: { AHEAD_PX: 12, ABOVE_PX: 22, OMEGA: SPRING_CATCH_UP_WT / FIREFLY_CATCH_UP_S },
    WEAVE: { X_PX: 5, Y_PX: 4, X_PERIOD_MS: 2300, Y_PERIOD_MS: 1300 },      // a slow figure while it flies
    LIGHT: { RADIUS_PX: 72, PULSE: 0.04, PULSE_PERIOD_MS: 1700 },           // more than double the cat's own light
    FLASH: { SCALE: 1.7, RISE_MS: 90, HOLD_MS: 600, FALL_MS: 1000 },       // RADIUS × SCALE stays within LIGHT_TEX
    SCOUT: {
        IDLE_MS: 1200,          // the cat stands this long …
        REACH_PX: 96,           // … this near a path's start: off it goes
        SPEED_PX_S: 110,
        HOVER_MS: 900           // at the far end before it comes back
    },
    DOUSE: { DARK_MS: 2500, RELIGHT_MS: 500 },      // a toad's tongue caught it: dark, then the light eases back
    // Caught in the web at the night's start (M14 step 10): a little light that struggles until the claw tears the web.
    CAUGHT: { LIGHT_SHARE: 0.35, STRUGGLE_PX: 1, STRUGGLE_MS: 140 },
    // Home to its swarm at the hill's foot (M15 step 3): a slow flight back over the river, fading out over its last part.
    LEAVE: { MS: 2400, OMEGA: 2.2, FADE_FROM: 0.45 },
    LOOK: {                     // a little beetle with a glowing tail (tools/night.mjs) in a soft round glow, over the dark
        SPRITE: { key: 'night-firefly', url: 'assets/own/night/firefly.png', frameWidth: 7, frameHeight: 6, FLAP_MS: 60 },
        GLOW: { COLOR: 0xc8ff5a, ALPHA: 0.3, CORE_ALPHA: 0.35, RADIUS: 4 },     // two rings: the outer one, the inner half as big
        FLASH_GLOW: 8,          // the glow's radius at the top of a flash
        DARK_ALPHA: 0.3         // the beetle while it is doused (no glow)
    }
} as const;

/**
 * Sound effects: project-owned 8-bit sounds from tools/sfx.mjs (each normalised to full scale, so
 * loudness is balanced here). `detune` = random pitch spread in cents, so repeats don't drone.
 * Every `url` (sounds and music) is a path without extension: `audioUrls()` gives the files in `FORMATS` order
 * and Phaser loads the first one the browser can play (M11: tools/encode.mjs writes .ogg + .mp3, no WAV ships).
 */
export const AUDIO = {
    MASTER_VOLUME: 0.6,
    /** OGG first (sample-exact loops); MP3 for browsers without Vorbis (older Safari / iPhone). */
    FORMATS: ['ogg', 'mp3'],
    /** A decoded MP3 this close to its sound's length (+ wrap) counts as already trimmed by the decoder (src/core/audioTrim.ts). */
    TRIM_TOLERANCE_SAMPLES: 64,
    /** The page's audio session (Safari 17+, `navigator.audioSession`; src/core/audioSession.ts). 'playback' = the game
     *  plays like a video even with an iPhone's silent switch on (the default 'auto' mutes Web Audio there); it also
     *  pauses music another app is playing, as video does. */
    SESSION_TYPE: 'playback',
    SFX: {
        JUMP: { key: 'sfx-jump', url: 'assets/own/sfx/jump', volume: 0.35, detune: 60 },
        LAND: { key: 'sfx-land', url: 'assets/own/sfx/land', volume: 0.5, detune: 80 },    // × impact strength
        COIN: { key: 'sfx-coin', url: 'assets/own/sfx/coin', volume: 0.45, detune: 0 },
        LIFE: { key: 'sfx-life', url: 'assets/own/sfx/life', volume: 0.5, detune: 0 },
        BADGE: { key: 'sfx-badge', url: 'assets/own/sfx/badge', volume: 0.5, detune: 0 },     // M18: the popup's trill
        GROW: { key: 'sfx-grow', url: 'assets/own/sfx/grow', volume: 0.5, detune: 0 },
        SHRINK: { key: 'sfx-shrink', url: 'assets/own/sfx/shrink', volume: 0.5, detune: 0 },
        CHECKPOINT: { key: 'sfx-checkpoint', url: 'assets/own/sfx/checkpoint', volume: 0.5, detune: 0 },
        DIE: { key: 'sfx-die', url: 'assets/own/sfx/die', volume: 0.5, detune: 0 },
        GOAL: { key: 'sfx-goal', url: 'assets/own/sfx/goal', volume: 0.55, detune: 0 },
        GAME_OVER: { key: 'sfx-gameover', url: 'assets/own/sfx/gameover', volume: 0.55, detune: 0 },
        SCARE: { key: 'sfx-scare', url: 'assets/own/sfx/scare', volume: 0.45, detune: 80 },
        CRACK: { key: 'sfx-crack', url: 'assets/own/sfx/crack', volume: 0.4, detune: 60 },
        CRUMBLE: { key: 'sfx-crumble', url: 'assets/own/sfx/crumble', volume: 0.45, detune: 60 },
        MEOW: { key: 'sfx-meow', url: 'assets/own/sfx/meow', volume: 0.5, detune: 70 },
        CLAW: { key: 'sfx-claw', url: 'assets/own/sfx/claw', volume: 0.4, detune: 120 },
        FLEE: { key: 'sfx-flee', url: 'assets/own/sfx/flee', volume: 0.45, detune: 80 },
        HISS: { key: 'sfx-hiss', url: 'assets/own/sfx/hiss', volume: 0.4, detune: 60 },
        SPRAY: { key: 'sfx-spray', url: 'assets/own/sfx/spray', volume: 0.45, detune: 60 },
        GRAB: { key: 'sfx-grab', url: 'assets/own/sfx/grab', volume: 0.4, detune: 80 },
        CLIMB: { key: 'sfx-climb', url: 'assets/own/sfx/climb', volume: 0.25, detune: 150 },
        RUMBLE: { key: 'sfx-rumble', url: 'assets/own/sfx/rumble', volume: 0.45, detune: 80 },
        SHATTER: { key: 'sfx-shatter', url: 'assets/own/sfx/shatter', volume: 0.45, detune: 100 },
        BAT: { key: 'sfx-bat', url: 'assets/own/sfx/bat', volume: 0.4, detune: 120 },
        SCREECH: { key: 'sfx-screech', url: 'assets/own/sfx/screech', volume: 0.45, detune: 80 },
        DOOR: { key: 'sfx-door', url: 'assets/own/sfx/door', volume: 0.5, detune: 0 },
        DOOR_SHUT: { key: 'sfx-door-shut', url: 'assets/own/sfx/door-shut', volume: 0.5, detune: 0 },
        MENU_MOVE: { key: 'sfx-menu-move', url: 'assets/own/sfx/menu-move', volume: 0.35, detune: 0 },
        MENU_SELECT: { key: 'sfx-menu-select', url: 'assets/own/sfx/menu-select', volume: 0.4, detune: 0 },
        SECRET: { key: 'sfx-secret', url: 'assets/own/sfx/secret', volume: 0.45, detune: 0 },
        TREASURE: { key: 'sfx-treasure', url: 'assets/own/sfx/treasure', volume: 0.5, detune: 0 },
        HOP: { key: 'sfx-hop', url: 'assets/own/sfx/hop', volume: 0.45, detune: 80 },
        SPLASH: { key: 'sfx-splash', url: 'assets/own/sfx/splash', volume: 0.45, detune: 100 },
        CRASH: { key: 'sfx-crash', url: 'assets/own/sfx/crash', volume: 0.55, detune: 60 },
        BUOY: { key: 'sfx-buoy', url: 'assets/own/sfx/buoy', volume: 0.45, detune: 0 },
        FALL: { key: 'sfx-fall', url: 'assets/own/sfx/fall', volume: 0.45, detune: 0 },
        PLUNGE: { key: 'sfx-plunge', url: 'assets/own/sfx/plunge', volume: 0.6, detune: 0 },
        BEAVER: { key: 'sfx-beaver', url: 'assets/own/sfx/beaver', volume: 0.4, detune: 120 },
        DIVE: { key: 'sfx-dive', url: 'assets/own/sfx/dive', volume: 0.5, detune: 80 },
        WHIRL: { key: 'sfx-whirl', url: 'assets/own/sfx/whirl', volume: 0.45, detune: 60 },
        SNAP: { key: 'sfx-snap', url: 'assets/own/sfx/snap', volume: 0.5, detune: 0 },
        SNIFF: { key: 'sfx-sniff', url: 'assets/own/sfx/sniff', volume: 0.35, detune: 120 },
        GNAW: { key: 'sfx-gnaw', url: 'assets/own/sfx/gnaw', volume: 0.35, detune: 120 },
        DRINK: { key: 'sfx-drink', url: 'assets/own/sfx/drink', volume: 0.35, detune: 80 },
        HOOT: { key: 'sfx-hoot', url: 'assets/own/sfx/hoot', volume: 0.45, detune: 40 },
        CHIRP: { key: 'sfx-chirp', url: 'assets/own/sfx/chirp', volume: 0.4, detune: 120 },     // the story's blue bird (M12)
        // The cat's voice in the dialogue box: whiny little syllables, one picked at random each time (SPEAKERS).
        VOICE_CAT_1: { key: 'sfx-voice-cat-1', url: 'assets/own/sfx/voice-cat-1', volume: 0.32, detune: 90 },
        VOICE_CAT_2: { key: 'sfx-voice-cat-2', url: 'assets/own/sfx/voice-cat-2', volume: 0.32, detune: 90 },
        VOICE_CAT_3: { key: 'sfx-voice-cat-3', url: 'assets/own/sfx/voice-cat-3', volume: 0.32, detune: 90 },
        // The owl's voice in the dialogues (M12 step 6): low hoots.
        VOICE_OWL_1: { key: 'sfx-voice-owl-1', url: 'assets/own/sfx/voice-owl-1', volume: 0.4, detune: 60 },
        VOICE_OWL_2: { key: 'sfx-voice-owl-2', url: 'assets/own/sfx/voice-owl-2', volume: 0.4, detune: 60 },
        VOICE_OWL_3: { key: 'sfx-voice-owl-3', url: 'assets/own/sfx/voice-owl-3', volume: 0.4, detune: 60 },
        // The blue jay's voice (short bright tweets), and the cat chattering at it ("ekekek", SPEAKERS.cat.moodVoice).
        VOICE_BIRD_1: { key: 'sfx-voice-bird-1', url: 'assets/own/sfx/voice-bird-1', volume: 0.3, detune: 120 },
        VOICE_BIRD_2: { key: 'sfx-voice-bird-2', url: 'assets/own/sfx/voice-bird-2', volume: 0.3, detune: 120 },
        VOICE_BIRD_3: { key: 'sfx-voice-bird-3', url: 'assets/own/sfx/voice-bird-3', volume: 0.3, detune: 120 },
        VOICE_CHATTER_1: { key: 'sfx-voice-chatter-1', url: 'assets/own/sfx/voice-chatter-1', volume: 0.32, detune: 100 },
        VOICE_CHATTER_2: { key: 'sfx-voice-chatter-2', url: 'assets/own/sfx/voice-chatter-2', volume: 0.32, detune: 100 },
        // Level 2's opening (M12 step 7): down the rock, then the dust shaken off.
        SLIDE: { key: 'sfx-slide', url: 'assets/own/sfx/slide', volume: 0.5, detune: 0 },
        SHAKE: { key: 'sfx-shake', url: 'assets/own/sfx/shake', volume: 0.45, detune: 80 },
        // The bear's run (M13 step 6): the bear's paws and roar (× how close it is, CHASE.SOUND), the cat tripping, a boulder.
        PAWS: { key: 'sfx-paws', url: 'assets/own/sfx/paws', volume: 0.5, detune: 80 },
        ROAR: { key: 'sfx-roar', url: 'assets/own/sfx/roar', volume: 0.6, detune: 60 },
        STUMBLE: { key: 'sfx-stumble', url: 'assets/own/sfx/stumble', volume: 0.45, detune: 80 },
        BONK: { key: 'sfx-bonk', url: 'assets/own/sfx/bonk', volume: 0.55, detune: 60 },
        // The bear's den (M13 step 8): its growling voice in the dialogue box, its snore, a pebble kicked loose.
        VOICE_BEAR_1: { key: 'sfx-voice-bear-1', url: 'assets/own/sfx/voice-bear-1', volume: 0.45, detune: 60 },
        VOICE_BEAR_2: { key: 'sfx-voice-bear-2', url: 'assets/own/sfx/voice-bear-2', volume: 0.45, detune: 60 },
        VOICE_BEAR_3: { key: 'sfx-voice-bear-3', url: 'assets/own/sfx/voice-bear-3', volume: 0.45, detune: 60 },
        SNORE: { key: 'sfx-snore', url: 'assets/own/sfx/snore', volume: 0.45, detune: 40 },
        PEBBLE: { key: 'sfx-pebble', url: 'assets/own/sfx/pebble', volume: 0.5, detune: 100 },
        // The living cave (M13 step 9): a flock's wings, a drop of water landing.
        FLUTTER: { key: 'sfx-flutter', url: 'assets/own/sfx/flutter', volume: 0.35, detune: 120 },
        DRIP: { key: 'sfx-drip', url: 'assets/own/sfx/drip', volume: 0.25, detune: 200 },
        // Deeper and faster (M13 step 12): down the wet chute, the cave-in, a rock of it landing.
        CHUTE: { key: 'sfx-chute', url: 'assets/own/sfx/chute', volume: 0.5, detune: 0 },
        CAVE_IN: { key: 'sfx-cave-in', url: 'assets/own/sfx/cave-in', volume: 0.6, detune: 0 },
        ROCKFALL: { key: 'sfx-rockfall', url: 'assets/own/sfx/rockfall', volume: 0.4, detune: 150 },
        // The night in the deep woods (M14 step 9): the firefly's bell (scouting, its light back), its flash, doused by a
        // toad; the toad's croak and tongue; the spider's legs and its drop; moths coming; mushrooms kindling.
        CHIME: { key: 'sfx-chime', url: 'assets/own/sfx/chime', volume: 0.35, detune: 100 },
        WHOOSH: { key: 'sfx-whoosh', url: 'assets/own/sfx/whoosh', volume: 0.42, detune: 90 },       // the hill's owl swoops (M15)
        BREEZE: { key: 'sfx-breeze', url: 'assets/own/sfx/breeze', volume: 0.35, detune: 60 },       // a gust is coming (M15)
        GUST: { key: 'sfx-gust', url: 'assets/own/sfx/gust', volume: 0.45, detune: 60 },             // … and blows
        FIREFLY_FLASH: { key: 'sfx-firefly-flash', url: 'assets/own/sfx/firefly-flash', volume: 0.35, detune: 60 },
        DOUSE: { key: 'sfx-douse', url: 'assets/own/sfx/douse', volume: 0.45, detune: 60 },
        CROAK: { key: 'sfx-croak', url: 'assets/own/sfx/croak', volume: 0.45, detune: 120 },
        TONGUE: { key: 'sfx-tongue', url: 'assets/own/sfx/tongue', volume: 0.45, detune: 100 },
        SKITTER: { key: 'sfx-skitter', url: 'assets/own/sfx/skitter', volume: 0.4, detune: 150 },
        SPIDER_DROP: { key: 'sfx-spider-drop', url: 'assets/own/sfx/spider-drop', volume: 0.4, detune: 80 },
        MOTHS: { key: 'sfx-moths', url: 'assets/own/sfx/moths', volume: 0.4, detune: 120 },
        KINDLE: { key: 'sfx-kindle', url: 'assets/own/sfx/kindle', volume: 0.35, detune: 80 },
        // The web torn by the claw, and the firefly's voice in the dialogues (M14 step 10): tiny bells.
        WEB_TEAR: { key: 'sfx-web-tear', url: 'assets/own/sfx/web-tear', volume: 0.45, detune: 80 },
        // The swarm comes at the night's end (M14 step 11): many tiny bells, rising and spreading.
        SWARM: { key: 'sfx-swarm', url: 'assets/own/sfx/swarm', volume: 0.5, detune: 0 },
        VOICE_FIREFLY_1: { key: 'sfx-voice-firefly-1', url: 'assets/own/sfx/voice-firefly-1', volume: 0.28, detune: 120 },
        VOICE_FIREFLY_2: { key: 'sfx-voice-firefly-2', url: 'assets/own/sfx/voice-firefly-2', volume: 0.28, detune: 120 },
        VOICE_FIREFLY_3: { key: 'sfx-voice-firefly-3', url: 'assets/own/sfx/voice-firefly-3', volume: 0.28, detune: 120 },
        // The sled ride (M16 step 9): the runners on snow / the forest floor (× SLED_SOUND's speed factor), the landing in
        // snow (× impact), the brake's scrape, a puff of snow, the snow off a branch, the hare and the deer.
        SWISH: { key: 'sfx-swish', url: 'assets/own/sfx/swish', volume: 0.3, detune: 120 },
        RUSTLE: { key: 'sfx-rustle', url: 'assets/own/sfx/rustle', volume: 0.3, detune: 120 },
        SNOW_LAND: { key: 'sfx-snow-land', url: 'assets/own/sfx/snow-land', volume: 0.5, detune: 80 },
        BRAKE: { key: 'sfx-brake', url: 'assets/own/sfx/brake', volume: 0.4, detune: 80 },
        PUFF: { key: 'sfx-puff', url: 'assets/own/sfx/puff', volume: 0.45, detune: 100 },
        SNOW_FALL: { key: 'sfx-snow-fall', url: 'assets/own/sfx/snow-fall', volume: 0.4, detune: 80 },
        HARE: { key: 'sfx-hare', url: 'assets/own/sfx/hare', volume: 0.4, detune: 100 },
        HOOVES: { key: 'sfx-hooves', url: 'assets/own/sfx/hooves', volume: 0.45, detune: 80 },
        // The owl boss (2026-12-20): its slam into the ground, a pine cone falling and cracking, its cry when clawed;
        // the blue bird pecking its head.
        SLAM: { key: 'sfx-slam', url: 'assets/own/sfx/slam', volume: 0.55, detune: 60 },
        CONE_FALL: { key: 'sfx-cone-fall', url: 'assets/own/sfx/cone-fall', volume: 0.3, detune: 150 },
        CONE_CRACK: { key: 'sfx-cone-crack', url: 'assets/own/sfx/cone-crack', volume: 0.45, detune: 150 },
        OWL_OUCH: { key: 'sfx-owl-ouch', url: 'assets/own/sfx/owl-ouch', volume: 0.5, detune: 80 },
        PECK: { key: 'sfx-peck', url: 'assets/own/sfx/peck', volume: 0.45, detune: 60 }
    },
    // Background loops from tools/music.mjs, one per level (LevelDef.music); one instance each for the whole game.
    MUSIC: { key: 'music-forest', url: 'assets/own/music/forest', volume: 0.4, pausedVolume: 0.12 } as MusicTrack,
    CAVE_MUSIC: { key: 'music-cave', url: 'assets/own/music/cave', volume: 0.45, pausedVolume: 0.12 } as MusicTrack,
    DUSK_MUSIC: { key: 'music-dusk', url: 'assets/own/music/dusk', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    // The deep woods at night (level 5, M14 step 9): quiet and slow, crickets and a far owl.
    NIGHT_MUSIC: { key: 'music-night', url: 'assets/own/music/night', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    RIVER_MUSIC: { key: 'music-river', url: 'assets/own/music/river', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    // Up the hill at first light (level 7, M15 step 8): a steady climb in steps, wind swelling through it, a far owl.
    HILL_MUSIC: { key: 'music-hill', url: 'assets/own/music/hill', volume: 0.55, pausedVolume: 0.12 } as MusicTrack,
    // Down the hill on a sled (M16 step 9): brisk, sleigh bells on every eighth.
    SLED_MUSIC: { key: 'music-sled', url: 'assets/own/music/sled', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    DAWN_MUSIC: { key: 'music-dawn', url: 'assets/own/music/dawn', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    // The owl boss fight (level 5): a tense loop while the arena is closed; the level's track comes back after it.
    BOSS_MUSIC: { key: 'music-boss', url: 'assets/own/music/boss', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    // The bear's run (level 3, M13 step 6): a fast galloping loop.
    CHASE_MUSIC: { key: 'music-chase', url: 'assets/own/music/chase', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    // The title screen: the game's theme, wistful (a lost cat looking for home). The ending screen: warm and relieved.
    TITLE_MUSIC: { key: 'music-title', url: 'assets/own/music/title', volume: 0.45, pausedVolume: 0.12 } as MusicTrack,
    ENDING_MUSIC: { key: 'music-ending', url: 'assets/own/music/ending', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    RUN_LAND_VOLUME: 0.5,       // the running cat landing from a jump (× LAND)
    MUSIC_FADE_MS: 1200,        // a different level's track crossfades over this long
    // Coins picked up in quick succession climb in pitch (a combo).
    COIN_COMBO: { windowMs: 700, stepCents: 100, maxSteps: 5 },
    // Precious feathers ring higher (cents added to the pickup sound).
    FEATHER_PITCH: { normal: 0, silver: 400, gold: 700 },
    // Recently played keys kept for the test API. 60 (was 20, 2026-12-22): a route.spec section plays ~20 sounds, and
    // under load one more meow pushed its first bat out of the log ("every bat woke" counted 3 of 4).
    LOG_SIZE: 60
} as const;

/** The files to load for an audio `url` (a path without extension), one per format, in `formats` order. */
export function audioUrls (url: string, formats: readonly string[] = AUDIO.FORMATS): string[]
{
    return formats.map(f => `${url}.${f}`);
}

export interface MusicTrack
{
    key: string;
    url: string;                // without extension, see audioUrls()
    volume: number;
    pausedVolume: number;       // ducked under the pause overlay
}

/**
 * Juice (see references/juice.md): transient feedback driven by gameplay events, never touching
 * physics. Tiers: small = jump/coin, medium = hard landing/checkpoint, large = death.
 * Shake intensity is a fraction of the camera size (0.006 × 480 px ≈ 3 px).
 */
export const JUICE = {
    PARTICLE_SIZE: 2,                       // px, square pixels baked in Preload
    // Scales stay >= 1 (whole pixels; smaller pixel-art dots vanish); particles fade out via alpha.
    DUST: { key: 'fx-dust', color: 0xe8dcb8, speed: { min: 20, max: 60 }, lifespan: { min: 300, max: 450 }, scale: { start: 2, end: 1 }, gravityY: 80, spreadX: 10 },
    SPARK: { key: 'fx-spark', color: 0xffffff, speed: { min: 40, max: 110 }, lifespan: { min: 350, max: 550 }, scale: 1 },
    JUMP: { scaleX: 0.8, scaleY: 1.2, ms: 120, dust: 5 },
    LAND: {
        minImpact: 150,                     // px/s; softer touchdowns (small steps) get no effect
        scaleX: 1.25, scaleY: 0.8, ms: 140,
        dustMin: 4, dustMax: 12,            // scaled by impact / maxFallSpeed
        shakeAbove: 0.98, shakeMs: 80, shakeIntensity: 0.003    // only near terminal speed: a full jump lands at ~0.91
    },
    // Sparkles in the feather's colours; more for the precious ones.
    COIN: {
        hudPopScale: 1.4, hudPopMs: 160,
        normal: { sparks: 8, tint: [0xffffff, 0xa6dcff, 0x3b86d6] },
        silver: { sparks: 12, tint: [0xffffff, 0xeef2f8, 0x9aa4b6] },
        gold: { sparks: 16, tint: [0xffffff, 0xffe58a, 0xd99a1e] }
    },
    LIFE: { sparks: 18, tint: [0xffffff, 0xff9ab0, 0xffe066] },     // a life won back: a burst on the cat
    // Growing / shrinking: the cat flickers between the two sizes a few times, like Mario.
    POWER: { sparks: 16, tint: [0xffffff, 0xffb6c8, 0xe8607f], flickers: 3, flickerMs: 70 },
    CHECKPOINT: { sparks: 14, sparkHeight: 8, tint: [0xffe066, 0xffa030, 0xff5a20] },
    DEATH: {
        particles: 16, shakeMs: 160, shakeIntensity: 0.006, tint: [0xffffff, 0xd0d0d0],
        // The knocked-out cat hops up, then spins and drops off the screen (not for pits: it is already gone).
        popPx: 28, popMs: 260, fallPx: 200, fallMs: 600, spinDeg: 200
    },
    CRUMBLE: { spacing: 12, dustPerPuff: 3, offsetY: 12 },     // dust along a crumbling platform as it falls
    SCARE: { drops: 8, tint: [0xffffff, 0xbfe3ff] },     // a burst of "sweat" over a scared enemy
    // Claw swipe: three short slash lines in front of the paw, sliding and fading; a hit enemy gets a puff of fur.
    // Level 2's opening: dust puffs off the rock as the cat slides (one every CUTSCENE.SLIDE.DUST_EVERY_PX), a burst of
    // grey bits as it shakes it out of its fur.
    SLIDE: { DUST: 2, SHAKE_BITS: 14, SHAKE_TINT: [0xc8c4d8, 0x8a87a0, 0x5d5a72] },
    // Level 3's opening: a feather far off glints (a Tiled `glint` point): a star of light in a soft halo swells and shrinks
    // TWINKLES times over MS, a few sparks fly off.
    GLINT: { ARM_PX: 10, LINE: 1, COLOR: 0xffffff, HALO_PX: 5, HALO_ALPHA: 0.35, MS: 1400, TWINKLES: 2, SPARKS: 8, TINT: [0xffffff, 0xbfe3ff, 0x6fb6ff] },
    CLAW: { LINES: 3, LENGTH_PX: 9, SPACING_PX: 4, SLANT_PX: 4, SLIDE_PX: 4, MS: 160, LINE: 1, COLOR: 0xffffff, HIT_SPARKS: 10, HIT_TINT: [0xffffff, 0xd0d0d0, 0x8a8a9a] },
    // Snake poison: a translucent cloud of exactly the hurting radius swells and fades, with drops bursting out.
    POISON: { COLOR: 0xa64fd1, ALPHA: 0.3, RIM_ALPHA: 0.7, RIM_LINE: 1, FROM_SCALE: 0.4, GROW_MS: 120, DROPS: 22, TINT: [0xe2b8ff, 0xa64fd1, 0x6e2a99], WARN_DROPS: 4,
        DROP_SPEED: { min: 10, max: 40 }, DROP_LIFESPAN: { min: 400, max: 600 } },     // ≤ 24 px: inside the cloud
    // Climbing: bits of bark or leaves fly off where the paws grab, a few fall with every climbing step.
    CLIMB: { GRAB_BITS: 6, STEP_BITS: 2, TINT: { trunk: [0x7a5538, 0x553829, 0x33211a], vine: [0x5f9e3c, 0x33703a, 0x1d4630] },
        SPEED: { min: 15, max: 45 }, LIFESPAN: { min: 300, max: 500 }, GRAVITY_Y: 160 },
    // The golden fish: a burst of gold sparkles.
    TREASURE: { sparks: 24, tint: [0xffffff, 0xfff3a6, 0xffcf3a, 0xc98a12] },
    // Stalactites: pebbles trickle down while one shakes; it bursts into pieces where it lands.
    STALACTITE: { PEBBLES: 2, PEBBLE_EVERY_MS: 90, BITS: 16, TINT: [0xb3aec8, 0x7e7996, 0x57536b], SHAKE_MS: 90, SHAKE_INTENSITY: 0.003 },
    RESPAWN: { fromScale: 0.5, ms: 220, blinkMs: 90, blinkAlpha: 0.35 },    // blinks while invulnerable
    // The owl boss hits the ground (clods fly, the screen shakes); a claw hit and its flight puff feathers.
    OWL_BOSS: { LAND_BITS: 14, LAND_SHAKE_MS: 120, LAND_SHAKE: 0.004, HIT_FEATHERS: 10, HIT_SHAKE_MS: 90, HIT_SHAKE: 0.003, CONE_BITS: 6 }
} as const;

/**
 * Background layers, far to near (see references/parallax.md). The Tall Forest art is 240 px high,
 * pinned to the top of the 270 px screen; `fillBelow` extends a layer's bottom colour to the screen
 * edge (seen only in pits). `gap` adds empty space after the image so the layer repeats sparsely,
 * `flip` mirrors it so a reused image doesn't look copied.
 */
export const PARALLAX = {
    SKY_COLOR: '#96b624',   // = the top row of `back`, behind everything
    LAYERS: [
        { key: 'bg-back', url: 'assets/tall-forest/back.png', factor: 0.1 },
        { key: 'bg-far', url: 'assets/tall-forest/far.png', factor: 0.3, fillBelow: 0x37482c },
        { key: 'bg-middle', url: 'assets/tall-forest/middle.png', factor: 0.5, gap: 128 },
        { key: 'bg-near', url: 'assets/tall-forest/middle.png', factor: 0.75, gap: 352, flip: true, tint: 0x66767a }
    ] as readonly ParallaxLayerDef[]
} as const;

// The cave (level 2): project-owned layers from tools/parallax.mjs, as tall as the level, far to near.
export const CAVE_PARALLAX = {
    SKY_COLOR: '#0d0b14',
    LAYERS: [
        { key: 'cave-back', url: 'assets/own/parallax/cave-back.png', factor: 0.1 },
        { key: 'cave-far', url: 'assets/own/parallax/cave-far.png', factor: 0.3 },
        { key: 'cave-mid', url: 'assets/own/parallax/cave-mid.png', factor: 0.5 },
        { key: 'cave-near', url: 'assets/own/parallax/cave-near.png', factor: 0.75 }
    ] as readonly ParallaxLayerDef[]
} as const;

// The forest at dusk (level 3): its own sky (tools/parallax.mjs: gradient, stars, crescent moon, far tree tops) instead of
// the lime back layer, and the forest's own layers tinted towards violet-blue, darker the nearer they are.
export const DUSK_PARALLAX = {
    SKY_COLOR: '#141433',
    LAYERS: [
        { key: 'dusk-sky', url: 'assets/own/parallax/dusk-sky.png', factor: 0.05 },
        { key: 'bg-far', url: 'assets/tall-forest/far.png', factor: 0.3, fillBelow: 0x1e1a38, tint: 0x6f63a8 },
        { key: 'bg-middle', url: 'assets/tall-forest/middle.png', factor: 0.5, gap: 128, tint: 0x5a5290 },
        { key: 'bg-near', url: 'assets/tall-forest/middle.png', factor: 0.75, gap: 352, flip: true, tint: 0x3a3566 }
    ] as readonly ParallaxLayerDef[]
} as const;

// Up the hill at first light (level 7, M15; its own layers since step 8, tools/parallax.mjs `hill-*`): the night sky over
// far ridges at the foot, the first light (`hill-sky-dawn`, the same ridges, fading in) at the top, whose top colour is the
// dawn level's sky, so the two levels join. Below the skies the valley with the river and mist, the pine slopes, rocks and
// heather close by: drawn as lit by the first light, tinted darker at the foot (`tint` → `tintTo` with the height). The
// layers sink as the cat climbs (`factorY`), the nearer ones more: the valley drops below.
export const HILL_PARALLAX = {
    SKY_COLOR: '#10122e',       // hill-sky's top
    SKY_COLOR_TO: '#121a3a',    // hill-sky-dawn's top = the dawn level's sky colour
    LAYERS: [
        { key: 'hill-sky', url: 'assets/own/parallax/hill-sky.png', factor: 0.05, factorY: 0.02 },
        { key: 'hill-sky-dawn', url: 'assets/own/parallax/hill-sky-dawn.png', factor: 0.05, factorY: 0.02, fadeIn: true },
        { key: 'hill-far', url: 'assets/own/parallax/hill-far.png', factor: 0.25, factorY: 0.08, tint: 0x8a8cb8, tintTo: 0xffffff },
        { key: 'hill-mid', url: 'assets/own/parallax/hill-mid.png', factor: 0.5, factorY: 0.15, tint: 0x6c6ea0, tintTo: 0xc8cce4 },
        { key: 'hill-near', url: 'assets/own/parallax/hill-near.png', factor: 0.75, factorY: 0.25, tint: 0x6a6a98, tintTo: 0xb4b8d4 }
    ] as readonly ParallaxLayerDef[]
} as const;

// Down the hill on a sled (level 8, M16 step 8): under the hill top's first-light sky, snowy peaks over the valley with
// the cottage's smoke, snowy hills with spruces, drifts close by (tools/parallax.mjs `sled-*`); toward the foot the dawn
// level's forest layers (its first-light tints, so the two levels join) fade in over them and the snowy ones fade out.
// `fade` is the share of the ride (the camera's scroll right) over which a layer fades: the forest from where the forest
// floor starts (section E, col 534 of 1086; tuned 2026-12-19, keep the columns when the map's width changes) until a
// little past the creek. The forest layers do not sink
// as the camera is higher (no `factorY`, 2026-12-19): the forest now starts screens above the world's bottom, and sunk, the
// solid canopy at the top of their images showed as a band across the screen. The snowy layers' `factorY` (first 0.02 / 0.08 /
// 0.15 / 0.25) is scaled by 2114 / 4594 (the first map's vertical scroll range / this one's, 304 rows), so they sink as
// far as before at the summit: scale it again when the map's height changes.
export const SLED_PARALLAX = {
    SKY_COLOR: '#121a3a',       // = hill-sky-dawn's top = the dawn level's sky colour
    LAYERS: [
        { key: 'hill-sky-dawn', url: 'assets/own/parallax/hill-sky-dawn.png', factor: 0.05, factorY: 0.0092 },
        { key: 'sled-far', url: 'assets/own/parallax/sled-far.png', factor: 0.25, factorY: 0.0368 },
        { key: 'bg-far', url: 'assets/tall-forest/far.png', factor: 0.3, fillBelow: 0x1c2238, tint: 0x56628c, fade: { from: 0.468, to: 0.542 } },
        { key: 'sled-mid', url: 'assets/own/parallax/sled-mid.png', factor: 0.5, factorY: 0.069, fade: { from: 0.49, to: 0.556, out: true } },
        { key: 'bg-middle', url: 'assets/tall-forest/middle.png', factor: 0.5, gap: 128, tint: 0x46527e, fade: { from: 0.483, to: 0.549 } },
        { key: 'sled-near', url: 'assets/own/parallax/sled-near.png', factor: 0.75, factorY: 0.115, fade: { from: 0.498, to: 0.564, out: true } },
        { key: 'bg-near', url: 'assets/tall-forest/middle.png', factor: 0.75, gap: 352, flip: true, tint: 0x2c3658, fade: { from: 0.483, to: 0.549 } }
    ] as readonly ParallaxLayerDef[]
} as const;

// The deep woods at night (level 5, M14 step 9): trunk after trunk under the canopy, far to near (tools/parallax.mjs). In
// the level they lie under the dark (only lights show them); the title screen shows them as they are.
export const NIGHT_PARALLAX = {
    SKY_COLOR: '#07060f',
    LAYERS: [
        { key: 'night-back', url: 'assets/own/parallax/night-back.png', factor: 0.1 },
        { key: 'night-far', url: 'assets/own/parallax/night-far.png', factor: 0.3 },
        { key: 'night-mid', url: 'assets/own/parallax/night-mid.png', factor: 0.5 },
        { key: 'night-near', url: 'assets/own/parallax/night-near.png', factor: 0.75 }
    ] as readonly ParallaxLayerDef[]
} as const;

export interface ParallaxLayerDef
{
    key: string;
    url: string;
    factor: number;         // 0 = fixed to the screen, 1 = moves with the world
    /** A tall level (M15): how much of the camera's climb the layer sinks by (0 = stays; the near ones sink more). */
    factorY?: number;
    fillBelow?: number;
    gap?: number;
    flip?: boolean;
    tint?: number;
    /** The dawn (level 5): the tint (and the fill below) blend toward these as the level goes on. */
    tintTo?: number;
    fillBelowTo?: number;
    /** Shown more and more as the level goes on (alpha 0 → 1): the sunrise sky over the night sky. */
    fadeIn?: boolean;
    /** Faded in (or `out`) over part of the level only (`from` → `to` of the progress; `fadeAlpha()` in dawn.ts): M16. */
    fade?: { from: number; to: number; out?: boolean };
}

/**
 * The last level at dawn (M7, ADR 0013): the night-blue sky before dawn gives way to the sunrise sky (fadeIn), and the
 * forest layers of level 1 go from cold blue-grey to warm as the camera gets through the level (src/core/dawn.ts). The
 * sun rises from behind the treeline. Skies from `node tools/parallax.mjs`.
 */
export const DAWN_PARALLAX = {
    SKY_COLOR: '#121a3a',
    LAYERS: [
        { key: 'dawn-sky-night', url: 'assets/own/parallax/dawn-sky-night.png', factor: 0.05 },
        { key: 'dawn-sky-day', url: 'assets/own/parallax/dawn-sky-day.png', factor: 0.05, fadeIn: true },
        { key: 'bg-far', url: 'assets/tall-forest/far.png', factor: 0.3, fillBelow: 0x1c2238, fillBelowTo: 0x5a4038, tint: 0x56628c, tintTo: 0xffd2b4 },
        { key: 'bg-middle', url: 'assets/tall-forest/middle.png', factor: 0.5, gap: 128, tint: 0x46527e, tintTo: 0xe8bc9c },
        { key: 'bg-near', url: 'assets/tall-forest/middle.png', factor: 0.75, gap: 352, flip: true, tint: 0x2c3658, tintTo: 0xa88470 }
    ] as ParallaxLayerDef[],
    SUN: { key: 'dawn-sun', url: 'assets/own/parallax/dawn-sun.png', x: 360, fromY: 190, toY: 58, start: 0.2 } as SunDef
} as const;

/**
 * A boulder with a crack closing a hidden room (M7, level 5; src/entities/Boulder.ts): a Tiled rectangle of type
 * `boulder`. HITS claw hits break it (frames from `node tools/dawn.mjs`: a thin crack, wider, split); the last bursts
 * it into chunks. It stays broken until the level restarts.
 */
/**
 * Signs of the bear before level 2's tunnel (2026-12-11, world building only: no line, no gameplay). Tiled points `prop`
 * named in PROPS (art from tools/exit.mjs: gnawed bones, claw marks on the wall, fur on a rock, dragged branches) and a
 * point `snore` (LEVEL.SNORE_TYPE) inside the tunnel: while the cat is within SNORE.FAR_PX of it, the bear snores every
 * SNORE.EVERY_MS, from SNORE.MIN loud at FAR_PX to full at NEAR_PX (bearLoudness in src/core/bear.ts).
 */
export const CAVE_SIGNS = {
    URL: 'assets/own/exit/',
    PROPS: ['bear-bones', 'bear-claws', 'bear-fur', 'bear-branches'] as readonly string[],
    SNORE: { EVERY_MS: 3400, FAR_PX: 288, NEAR_PX: 48, MIN: 0.12 }
} as const;

export const BOULDER = {
    ART: { key: 'dawn-boulder', url: 'assets/own/dawn/boulder.png', frameWidth: 32, frameHeight: 32 },
    // Tiled string property `look` 'cave' (2026-12-11, level 2's cave-in): violet-grey cave rock with crystal flecks.
    LOOK_PROPERTY: 'look',
    CAVE_ART: { key: 'cave-boulder', url: 'assets/own/dawn/boulder-cave.png', frameWidth: 32, frameHeight: 32 },
    HITS: 3,
    SHAKE: { MS: 160, PX: 2 },
    BURST: { CHUNKS: 10, SPREAD_PX: 26, FALL_PX: 14, MS: 650, COLORS: [0xa89888, 0x887868, 0xc8b8a8, 0x6a5a4e], CAVE_COLORS: [0x7c7690, 0x5a5670, 0xa49cb4, 0x3e3b50] }
} as const;

/**
 * The owl boss before the cottage (M7, the dawn; src/core/owlBoss.ts, src/entities/OwlBoss.ts; reworked 2026-12-20, see
 * docs/gameplan.md "Súboj so sovou — prestavba"): a Tiled rectangle `arena` (one screen wide) and a point `owlBoss` in it
 * (its feet on the branch of its tree, where it waits; the tree is level 1's `OWL_TREE`, mirrored). When the cat is START_INSET_PX inside the arena the camera
 * pans to it and locks, invisible walls close both sides and the fight starts. Three attacks in a pattern by life
 * (PATTERNS, repeated): the swoop (up and off the screen, an arrow at the edge, a mark, through the spot from one side),
 * the throw (pine cones dropped over the cat, a shadow growing under each), the slam (hover, mark, dive; dazed in the
 * ground STUCK_MS: the only time the claw hurts it). HITS claws take a life (HUD icons, and pips for the hits). A meow does
 * nothing to it. Its last life gone it stays down for the finale (the bird), then flees and the walls open. If the cat
 * dies, the life it is on starts over (hits 0) when the cat comes back; the lives it lost stay lost. PACE by the
 * difficulty in Settings, read when the fight starts. The sprite is the side owl × SCALE.
 */
export const OWL_BOSS = {
    HP: 3,
    HITS: 3,
    PATTERNS: [
        ['swoop', 'swoop', 'slam'],
        ['throw', 'swoop', 'throw', 'slam'],
        ['swoop', 'throw', 'swoop', 'swoop-back', 'slam']
    ] as readonly (readonly OwlAttack[])[],
    CIRCLE_MS: [1400, 1100, 800] as readonly number[],     // by life: 1st, 2nd, 3rd
    CIRCLE_SPEED: 70,
    AIM_MS: 900,
    AIM_SPEED: 110,             // slower than the cat runs (PLAYER_FEEL.runSpeed 130)
    AIM_NEAR_PX: 24,
    AIM_MAX_MS: 2600,
    LOCK_MS: 550,
    DIVE_MS: 420,
    STUCK_MS: 2500,
    HURT_MS: 700,
    RISE_SPEED: 90,
    RETURN_SPEED: 220,
    FLEE_MS: 1200,
    // The swoop (swoopAt() of the hill's owl): from DX behind and DY above the spot (off the top of the screen), lowest
    // there with its centre LOW_PX over the ground; 4 tiles off the mark it is ~30 px higher, clear of the cat.
    SWOOP: {
        DX: 200, DY: 260, LOW_PX: 9,
        DEPART_SPEED: 320, DEPART_MAX_MS: 1600,
        // 2026-12-22 (user: too quick to react on a phone): the mark locks longer (LOCK_MS 400 → 650, × the pace's WARN) and
        // it flies the same arc slower (SWOOP_MS 700 → 1100): from the lock to the owl at the mark 1.2 s (was 0.75 s).
        WARN_MS: 1000, LOCK_MS: 650, SWOOP_MS: 1100,
        LEAD: [false, false, true] as readonly boolean[],   // by life: the 3rd aims where a running cat will be
        MAX_LEAD_PX: 100,
        MARK_UNTIL: 0.6
    },
    // The throw: it follows the cat high up (slower than it runs) and drops a cone over it; FIRST_MS with the first cone
    // shown in its talons before it lets go.
    THROW: {
        // 2026-12-20 (user): 5–8 cones a throw, random, and quicker (was 3 / 3 / 4 by life, one every 650 ms at 90 px/s).
        COUNT: { MIN: 5, MAX: 8 },
        SPEED: 110, FIRST_MS: 600, EVERY_MS: 400, NEAR_PX: 20, MAX_WAIT_MS: 900, AFTER_MS: 600, REGRAB_MS: 200
    },
    // The difficulty (2026-12-20): × pauses, × warnings (hover, mark, arrow, the first cone), dazed ms, cones less.
    PACE: {
        easy: { PAUSE: 1.4, WARN: 1.25, STUCK_MS: 3000, CONES_MAX: 6 },
        normal: { PAUSE: 1, WARN: 1, STUCK_MS: 2500, CONES_MAX: 8 },
        hard: { PAUSE: 0.75, WARN: 0.85, STUCK_MS: 2000, CONES_MAX: 8 }
    } as Record<Tuning, BossPace>,       // story: as easy (tuningOf)
    // A pine cone (src/core/cone.ts): from the circling height to the floor in ~0.8 s; its shadow on the ground it will hit.
    CONE: {
        GRAVITY: 540, WIDTH: 8, HEIGHT: 10,
        SHADOW: { MIN_W: 4, MAX_W: 14, MIN_ALPHA: 0.15, MAX_ALPHA: 0.55, HEIGHT: 4, COLOR: 0x1a1020 }
    },
    MARGIN: 24,
    FEET: 10,                   // half the hitbox: it stands on the ground with its feet
    FLEE: { dx: 320, dy: -240 },
    WIDTH: 26, HEIGHT: 20,      // hitbox
    SCALE: 2,
    START_INSET_PX: 48,         // the cat this far into the arena starts the fight
    CRUISE_PX: 64,              // it circles (and throws) with its feet this far under the arena's top
    WALL_PX: 16,
    LOCK_PAN_MS: 500,           // the camera glides onto the arena, then locks there
    MARK: { COLOR: 0xff6a2a, ALPHA: 0.85, WIDTH: 36, HEIGHT: 7, PULSE_MS: 160 },
    ARROW_INSET_TOP_PX: 46,     // the swoop's edge arrow (the hill owl's) under the owl icons and their pips
    // The scenes (2026-12-20): before the fight (once a level start) and the finale with the blue bird; their cues.
    SCENE: { INTRO: 'owl-arena', FINALE: 'owl-defeat' },
    CUE: { HOOT: 'owl-boss-hoot', FLEE: 'owl-boss-flee', BIRD: 'boss-bird', BIRD_CAT: 'boss-bird-cat' },
    HOOT_MS: 700,               // the hoot before the fight: eyes wide (`spot`) this long
    DUCK_MS: 1000,              // pecked: it cowers this long
    HEAD_PX: 58,                // the bird lands on its head: this far over its feet (dazed in the ground)
    BIRD_BY_CAT_PX: 30,         // … then on the ground this far in front of the cat
    BIRD_OFF: { DX: 420, DY: -150 },    // … and flies on ahead to the cottage
    HURT_BLINK_MS: 70,
    HIT_FLASH_MS: 90,           // a claw hit: the owl flashes white, knocked KNOCK_PX away from the cat
    STARS_ABOVE_PX: 68,         // dazed: the stars (ASSETS.OWL_DAZED) circle this far over its feet
    CONE_SPIN: 9,               // rad over its whole fall: a falling cone tumbles
    HELD_DX: -4, HELD_DY: -6,   // the cone in its talons (its top) from its feet: the `carry` frames' talons
    KNOCK_PX: 3,
    FLAP_MS: 120,
    HUD_GAP: 2,
    HUD_SCALE: 0.75,            // its lives in the HUD: the sitting owl a little smaller (24 px, as the old sheet's frames)
    HUD_PIP: { SIZE: 3, GAP: 2, BELOW_PX: 13, COLOR: 0xfff4d0, DIM_ALPHA: 0.25 }      // the claw hits of the life it is on, under its icon
};

/**
 * The owl attacking from afar on the hill (M15 step 4, ADR 0021; src/core/owlStrike.ts, src/entities/OwlStrike.ts): while
 * the cat is in a Tiled rectangle `owl-sky` (an open stretch), the owl circles in the background; after PAUSE_MS it hoots
 * and aims WARN_MS at where the cat will be when it strikes (LOCK_MS + SWOOP_MS / 2 ahead), locks that spot for LOCK_MS
 * and swoops through it (down from SWOOP.DX behind and SWOOP.DY above, out the same way ahead). A hit = like an enemy (a
 * big cat shrinks). Running on gets the cat hit; stopping or turning after the lock gets it out (at full run speed the
 * spot is ~100 px ahead, where the swoop is still ~45 px up when it passes over the cat). A meow while it warns or aims
 * scares it off for SCARED_MS; the claw does nothing. Never during a scene, nor RESPAWN_MS after a death.
 * Cover (step 5): terrain or a Tiled `cover` rectangle (a tree crown) across its line of attack at the lock (straight from
 * the swoop's start, SWOOP.DX behind and SWOOP.DY above, to the target) and it gives up; an arrow at the view's edge shows
 * where it will come from while that is out of view.
 * Look and sound (step 6): the side owl of the boss (frames `far` and `swoop` added), the boss's mark, owl eyes on the edge
 * arrow; a hoot as it warns, a whoosh of wings as it swoops (near the target), a screech as it gives up. Crowns are greybox
 * until the map (step 10).
 */
export const OWL_STRIKE = {
    PAUSE_MS: 2600,
    // 2026-12-22 (playtest: "it looks about to come, then vanishes"): the dawn boss's swoop (OWL_BOSS.SWOOP) — it flies up
    // off the screen to the swoop's start (departing, at most DEPART_MAX_MS), waits there aiming WARN_MS (the edge arrow on
    // the owl itself), locks LOCK_MS (the mark pulses), swoops. The hill's own values; the boss keeps its.
    DEPART_SPEED: 300,
    DEPART_MAX_MS: 1400,
    WARN_MS: 1000,
    LOCK_MS: 400,
    SWOOP_MS: 700,
    LEAVE_MS: 800,
    REST_MS: 1400,
    SCARED_MS: 7000,
    RESPAWN_MS: 3000,
    SWOOP: { DX: 220, DY: 230 },
    LEAVE: { DX: 120, DY: 220 },
    CIRCLE: { RADIUS_X: 90, RADIUS_Y: 16, TOP_PX: 44, PERIOD_MS: 5200 },
    MAX_LEAD_PX: 120,
    HIT: { WIDTH: 20, HEIGHT: 14 },
    SWEEP_STEP_PX: 6,
    COVER_STEP_PX: 4,           // the line of attack is checked for terrain and crowns every this many px
    ARROW_INSET_PX: 16,         // the arrow showing where it will come from stands this far in from the view's edge
    ARROW_INSET_TOP_PX: 36,     // from the top edge (M15 step 11): under the HUD's row (feathers, lives), not over the heads
    // The look (step 6): the boss's side owl (ASSETS.OWL) — far off its dark silhouette (frame `far`) small behind the
    // terrain, growing to the boss's size after the lock, `swoop` (talons out) tilted along its path, flapping off.
    LOOK: {
        FAR: { SCALE: 1, ALPHA: 0.92, DEPTH: -2 },          // circling: behind the terrain
        NEAR: { SCALE: 2 },                                 // the boss's size (OWL_BOSS.SCALE), in front of the cat (DEPTH.EFFECTS)
        GROW_MS: 600,                                       // departing: from FAR to NEAR as it flies up off the screen
        FLAP_MS: 110,
        TILT_MAX: 0.6,                                      // rad: the swoop tilts along its path, at most this much
        MARK: { COLOR: 0xff6a2a, AIM_ALPHA: 0.35, ALPHA: 0.85, WIDTH: 36, HEIGHT: 7, PULSE_MS: 160 },       // as the boss's
        // The edge arrow: owl eyes (ASSETS.OWL_EYES) with a pointer POINTER_PX further toward the owl; the eyes pulse once locked.
        ARROW: { COLOR: 0xff6a2a, ALPHA: 0.95, LENGTH: 7, WIDTH: 8, POINTER_PX: 10, DEPTH: 24, PULSE_MS: 160 },     // over the world, under the dark / dialogue
        // The hill's own (2026-12-22; the boss keeps ARROW as it is): the dark eyes against the night sky were hard to see on
        // a phone, so they are bigger, on a warm halo; the pointer stands just outside the halo, and the side edges'
        // inset grows to fit it (INSET_PX instead of ARROW_INSET_PX; the top keeps ARROW_INSET_TOP_PX, under the HUD).
        TELL: { EYES_SCALE: 1.5, HALO: { RADIUS: 16, COLOR: 0xffc880, ALPHA: 0.85 }, INSET_PX: 26 }
    }
} as const;

/**
 * Wind on the ridge (M15 step 7; src/core/wind.ts, src/entities/Wind.ts): Tiled rectangles `wind` (properties `dir`
 * 'left' | 'right', `power` px/s on the ground, optional `offset` ms into the cycle) each run a gust cycle: calm → warning
 * (grass and leaves stir, lines streak through the air, a rising breeze is heard) → gust (rises over RISE_MS) → fading.
 * The gust pushes the cat along the wind each physics step, AIR_MULT × in the air, never while it climbs; walls stop it.
 */
export const WIND = {
    CALM_MS: 2600,
    WARN_MS: 1100,
    RISE_MS: 250,
    GUST_MS: 1700,          // the rise included
    FADE_MS: 600,
    AIR_MULT: 1.6,          // a jump against a gust falls short: time it in the calm
    // A gust this strong (0..1) tears a cat off a vine (2026-12-18; a trunk holds): off it, flung KICK_SPEED px/s along
    // the wind, then the gust's air push carries it on. Climb a vine in the wind in the calm.
    VINE: { BLOW_OFF: 0.6, KICK_SPEED: 70 },
    POWER: 50,              // px/s on the ground when the zone has no `power`; running against it still gets on (130 - 50)
    /** The leading edge is checked for solid tiles every this many px down the cat's side (walls stop the push). */
    BLOCK_STEP_PX: 6,
    LOOK: {
        DEPTH: 12,          // in front of the terrain and the cat (DEPTH.PLAYER), under the foreground
        // Lines streaking through the air along the wind: a few per second while it warns (more toward the gust), many in it.
        STREAK: { KEY: 'fx-wind-streak', WIDTH: 18, HEIGHT: 1, COLOR: 0xe8e8f8, ALPHA: [0, 0.6, 0], PER_S: { WARN: [3, 12], GUST: 45, FADE: 10 },
            SPEED: { min: 260, max: 380 }, LIFESPAN: { min: 380, max: 620 } },
        // Bits of dry grass, heather and turf blown up from the ground (the lower LOW part of the zone in view), the hill's colours.
        LEAF: { KEY: 'fx-wind-leaf', WIDTH: 3, HEIGHT: 2, TINT: [0xc8b894, 0x9a8c74, 0xd8a0c8, 0x74b47c], PER_S: { WARN: [4, 14], GUST: 32, FADE: 8 },
            SPEED: { min: 90, max: 190 }, SPEED_Y: { min: -60, max: -10 }, GRAVITY_Y: 40, LIFESPAN: { min: 700, max: 1200 }, LOW: 0.35 },
        MARGIN_PX: 40       // particles start this far outside the view too (they blow in)
    }
} as const;

/**
 * The hill's props (M15 step 8, `node tools/hill.mjs` → public/assets/own/hill/): Tiled points `prop` (name = one of PROPS:
 * the dry trees, boulders, heather, dry grass, the old signpost and old snow at the summit; feet at the point; bool property `front` = in front of the cat) and
 * the spruce over each Tiled `cover` (art for a 7 × 3-tile zone at its foot: in front of the cat, see-through while the cat
 * is inside, so it still shows).
 */
export const HILL = {
    URL: 'assets/own/hill/',
    KEY_PREFIX: 'hill-',
    PROPS: ['dead-tree', 'rock', 'rock-small', 'bush', 'grass', 'sign', 'snow', 'snow-small'] as readonly string[],     // the signpost and snow at the summit's far side: 2026-12-18
    FRONT_PROPERTY: 'front',
    COVER: { ART: 'spruce', DROP_PX: 1, INSIDE_ALPHA: 0.55, FADE_RATE: 0.15 },     // rate per frame at 60 FPS
    // An owl on a dry tree's branch (Tiled `owl-perch`, the boss's side-owl sheet, ASSETS.OWL): it flies in from behind the
    // cat (left, high), lands, faces the cat, hoots and flies off (right). Cues `<perch name>-land|hoot|off`; a skipped cue =
    // where it would be. Since 2026-12-18 only the one waiting at the slope's foot (`owl-wake`, perched from the start);
    // the hilltop's (step 9) is gone.
    OWL: {
        ARRIVE_MS: 1800, LEAVE_MS: 2200, LIFT_PX: 26,
        ARRIVE_FROM: { DX: -300, DY: -150 }, LEAVE_TO: { DX: 480, DY: -110 },
        SCALE: 2, FLAP_MS: 110, HOOT_MS: 700,       // the hoot: the `spot` frame (eyes wide) this long
        CUE_SUFFIX: { LAND: 'land', HOOT: 'hoot', OFF: 'off' },         // any owl's cues: `<its perch's name>-<suffix>`
        PERCHED_PROPERTY: 'perched'     // bool on an `owl-perch`: the owl sits there from the start (the slope's foot)
    },
    // Smoke from a chimney in the valley beyond the hill (Tiled point `smoke`, below the ridge's top: the rock hides where it
    // starts, the plume rises over the ridge line). It rises on the scene's `smoke` cue, behind the terrain among the far
    // layers (depth just over LAYER), and slides by with that layer's factor: the Tiled point is where it shows with the camera
    // at the level's right end. Particles of JUICE.SPARK, as the cottage's smoke (HOME.SMOKE), slower and longer.
    SMOKE: {
        CUE: 'smoke', LAYER: 'hill-far',
        EVERY_MS: 220, LIFESPAN: 7000, SPEED_X: { min: -4, max: -1 }, SPEED_Y: { min: -22, max: -16 },     // drifting left with the ridge's wind
        SCALE: { start: 1, end: 4 }, ALPHA: { start: 0.45, end: 0 }, TINT: [0xc8c4cc, 0xb0aab8, 0xdcd8e0]
    }
} as const;

/**
 * The way home (M7 step 7): the cottage at the end of the last level (`PlatformLevelDef.home`, art from tools/dawn.mjs),
 * its door's centre on the goal's centre, its bottom on the goal's bottom, a fence on both sides and smoke from the
 * chimney. Touching the goal (src/core/homecoming.ts): the controls go off, the cat walks to the door, the door opens
 * (warm light), the cat steps in (fades and shrinks a little), the door shuts, the screen fades to the Ending scene.
 */
export const HOME = {
    COTTAGE: { key: 'dawn-cottage', url: 'assets/own/dawn/cottage.png', frameWidth: 112, frameHeight: 104, DOOR_X: 56, SHUT: 0, OPEN: 1 },
    FENCE: { key: 'dawn-fence', url: 'assets/own/dawn/fence.png', WIDTH: 32, LEFT: 3, RIGHT: 1, OVERLAP_PX: 6 },
    // The cat's bowl in the epilogue (tools/dawn.mjs): stands on its bottom row, steam over it in two frames.
    BOWL: { key: 'dawn-bowl', url: 'assets/own/dawn/bowl.png', frameWidth: 16, frameHeight: 12, frames: 2, frameRate: 3 },
    // Chimney smoke, from the chimney's top in the cottage image; drifts with the morning breeze.
    SMOKE: { X: 88, Y: 3, EVERY_MS: 300, LIFESPAN: 2800, SPEED_X: { min: 3, max: 9 }, SPEED_Y: { min: -20, max: -12 },
        SCALE: { start: 2, end: 4 }, ALPHA: { start: 0.55, end: 0 }, TINT: [0xd8d4cc, 0xbcb6ae, 0xeae6de] },
    ARRIVE_PX: 3,               // close enough to the door's centre
    MAX_WALK_MS: 4000,          // never walks longer (if something blocks the way, the door opens anyway)
    OPEN_MS: 500,               // the door stands open before the cat steps in
    ENTER_MS: 700,              // the cat fades into the light
    ENTER_SCALE: 0.8,           // × its scale: a step further away, inside
    CLOSE_MS: 600,              // the door shut, before the fade
    FADE_MS: 900
} as const;

// "Mačka je doma!" (src/scenes/Ending.ts): the cottage at sunrise with the cat in the lit window, the whole journey's
// summary on the right, then short credits rising into its place. Enter or Esc = the title screen.
export const ENDING = {
    INPUT_DELAY_MS: 1500,
    FADE_MS: 600,
    DOOR_X: 112,                // the cottage's door centre on screen
    GROUND_ROW: 15,             // feet at row 15, as in the levels
    SUN_X: 84,                  // the risen sun over the cottage, left of the text
    CAT_IN_WINDOW: { X: 30, Y: 77 },    // in the cottage image: the head peeks over the sill, in the middle of the window
    COLUMN_X: 340,              // centre of the text column (right of the cottage)
    COLUMN_WIDTH: 260,
    TITLE_Y: 30,
    LINES_Y: 74,
    LINE_SPACING: 26,
    TITLE_SIZE: '32px',
    LINE_SIZE: '24px',          // capitals with carons (Č, Ž) need 24px
    SMALL_SIZE: '16px',
    HINT_Y: 250,
    // The story difficulty's note (2026-12-23), SMALL_SIZE, STORY_NOTE_GAP px under the last summary line; the Slovak one
    // (~305 px) takes two lines of the column, so with it the summary starts STORY_LIFT px higher (clear of the hint).
    STORY_NOTE_GAP: 4,
    STORY_LIFT: 10,
    SUMMARY_MS: 7000,           // the summary stays this long, then the credits rise into its place
    SWAP_MS: 500,               // the summary fades out
    CREDITS_RISE_MS: 3500,
    CREDITS_SPACING: 6,         // px between credit lines
    // The logo (2026-12-18) over the credits, in place of the title (which fades with the summary): centred on the
    // column, TOP px down (lower if the bird would reach over BIRD_TOP), fading in over SWAP_MS; the bird flies onto it
    // (as on the title, from the top left) and the cat and the bird come alive on the title's loops. The credits rise
    // to CREDITS_Y, under it; their first line is no longer the game's name (the logo says it).
    LOGO: { TOP: 12, BIRD_TOP: 4, ARRIVAL: { DELAY_MS: 900, FLIGHT_MS: 1700, FROM: { DX: -240, DY: -34 }, LIFT_PX: 6 } },
    CREDITS_Y: 108,
    /** The texts in the language in force (src/config/texts.ts). */
    get TEXT () { return texts().ending; }
} as const;

/**
 * The levels by name, in the order they are played (M13; the night in the deep woods since M14, the hill since M15): data that points at a level (the story, the sets, specs, "?play=")
 * names it, so a level put in between never shifts what they mean. `LEVELS` lists the same ids in the same order (unit test).
 * The map / route keys stay what they were (`level3` = the dusk forest): saved treasure ids are "<map>:<n>".
 */
export type LevelId = 'forest' | 'cave' | 'bear' | 'dusk' | 'night' | 'river' | 'hill' | 'sled' | 'dawn';
export const LEVEL_ORDER: readonly LevelId[] = ['forest', 'cave', 'bear', 'dusk', 'night', 'river', 'hill', 'sled', 'dawn'];
/** The number (1-based) of the level named `id`. */
export const levelOf = (id: LevelId): number => LEVEL_ORDER.indexOf(id) + 1;

/** A scene of the story between levels (M12): its texts are `texts().story[id]`. */
export type StoryId = 'intro' | 'dusk' | 'night' | 'river' | 'hill' | 'epilogue';
export interface StorySceneDef
{
    id: StoryId;
    backdrop: number;           // whose background it shows (a platform level)
    dawnProgress?: number;      // a level with a dawn: how far the sun has risen (0..1)
    lift?: number;              // px the backdrop's layers are raised by (a tall level keeps its land low, under the band; M15)
    music?: MusicTrack;         // default: the coming level's music
}
export interface StoryDef extends StorySceneDef
{
    before: number;             // shown before this level (1-based), on the way in from the title or the results
}

// The story between levels (src/scenes/Story.ts, src/core/story.ts): the sentences type out over a dark band at the
// bottom (no hint on screen); each page waits long enough to be read, then the next one comes. Enter (a tap) = the
// whole sentence at once, or the next one; Esc = straight into the level. Only on the way in from the title or the results, never on a replay,
// a retry after game over, or "?play".
const STORY_HILL_LIFT = 64;     // the hill's valley, its river and the slopes above the band
export const STORY = {
    SCENES: [
        { id: 'intro', before: levelOf('forest'), backdrop: levelOf('forest'), music: AUDIO.TITLE_MUSIC },     // the title's theme carries on
        { id: 'dusk', before: levelOf('dusk'), backdrop: levelOf('dusk') },
        { id: 'night', before: levelOf('night'), backdrop: levelOf('night') },    // the bird gone into the deep woods (M14)
        { id: 'river', before: levelOf('river'), backdrop: levelOf('night') },    // the lake at the end of the deep woods (M14)
        { id: 'hill', before: levelOf('hill'), backdrop: levelOf('hill'), dawnProgress: 0.35, lift: STORY_HILL_LIFT }   // the calm water, the hill, a paling sky (M15)
        // None before the dawn: its opening scene (off the boat, "I can smell home") says it.
    ] as readonly StoryDef[],
    // After the cat has gone in through the cottage door (M12 step 10): home, then "Mačka je doma!" (the Ending scene).
    EPILOGUE: { id: 'epilogue', backdrop: levelOf('dawn'), dawnProgress: 1, music: AUDIO.ENDING_MUSIC } as StorySceneDef,
    TYPE_CPS: 40,               // letters a second as a sentence types out
    HOLD_MS: 1400,              // a typed sentence stays at least this long …
    READ_MS_PER_CHAR: 35,       // … plus this per letter, then the next one comes
    INPUT_DELAY_MS: 400,        // keys are ignored this long after the scene opens (Enter from the screen before)
    FADE_MS: 600,
    DRIFT_SPEED: 10,            // px/s the background slides by
    BAND: { Y: 196, COLOR: 0x000000, ALPHA: 0.6 },     // the dark band down to the bottom; the sentence in its middle
    TEXT_WIDTH: 440,            // it wraps at this width (two rows at most)
    TEXT_SIZE: '24px',          // capitals with carons need 24px
    // The animated shots (STORY_SHOTS, STORY_SETS): the ground's top, above the band, so the actors are seen whole.
    GROUND_Y: 176,
    CUT_MS: 450,                // a change of set: the stage dips to black and back, this long each way
    DARK_COLOR: 0x0b1030,       // a beat's `dark`: the stage under this colour (night)
    /** The texts in the language in force (src/config/texts.ts). */
    get TEXT () { return texts().story; }
} as const;

// Little scenes inside a level (M12 step 4, src/core/cutscene.ts): the game takes the cat over — it walks, jumps, poses
// and talks in the dialogue box — then gives the controls back. Enter (a tap) hurries a line, Esc skips the whole scene and
// puts the cat where the scene would leave it. Nothing can hurt the cat meanwhile and the level's clock stands still.
// The lines type out like the story's sentences (STORY.TYPE_CPS, HOLD_MS, READ_MS_PER_CHAR).
export const CUTSCENE = {
    ARRIVE_PX: 3,               // a walk is over this close to its x
    MAX_WALK_MS: 5000,          // … or after this long (never hangs on a wall)
    MAX_JUMP_MS: 2500,          // a jump is over on landing, or after this long
    SKIP_SCAN_TILES: 3,         // a skip looks for the ground from this far above the cat's feet at the end x
    PROPERTY: 'script',         // Tiled: a `scene` rectangle's string property = a key of CUTSCENES
    LANDING_PROPERTY: 'landing',    // … and a bool one: the scene starts only once the cat stands in it (landed from a jump)
    // A `slide` step (level 2's opening): the cat comes out of the dark (fades in), puffs of dust every DUST_EVERY_PX along
    // the rock; the script's `shake` cue = the dust shaken out of the fur.
    SLIDE: { FADE_IN_MS: 220, DUST_EVERY_PX: 14, SHAKE_CUE: 'shake' },
    // The cat comes out of the dark (level 3's opening: out of the cave mouth): it fades in over EMERGE.MS.
    EMERGE: { CUE: 'emerge', MS: 700 },
    GLINT_CUE: 'glint',         // the level's `glint` points sparkle (level 3's opening: a feather far off)
    SNIFF_CUE: 'sniff',         // the cat sniffs the air (the sniff sound; level 5's opening)
    PLACE: 'spawn',             // a place every level has: the spawn's x (more: Tiled `place` points, by name)
    HUD_FADE_MS: 200,           // the HUD fades out for the scene (the dialogue box takes the top of the screen)
    /** The lines spoken in the language in force (src/config/texts.ts). */
    get TEXT () { return texts().dialogue; }
} as const;

// The dialogue box (src/systems/DialogueBox.ts): across the top of the screen (the cat stands near the bottom), the
// speaker's portrait on the left (no name: the cat has none), the line typing out beside it, ▸ when it is all shown.
// Screen px. While it types, the portrait's mouth opens and shuts and the speaker's voice babbles (one syllable every
// VOICE_EVERY letters).
export const DIALOGUE = {
    BOX: { X: 8, Y: 6, W: 464, H: 62, FILL: 0x141a2a, ALPHA: 0.9, EDGE: 0xf3e6c4, SHADOW: 0x0b0d14 },
    PORTRAIT: { X: 8, SIZE: 46, BACK: 0x2b3a5c },          // the frame: from the box's left edge, centred top to bottom
    TEXT: { X: 64, PAD_Y: 5, WIDTH: 388, SIZE: '24px', COLOR: '#fff8e6' },   // X from the box's left edge
    NEXT: { DX: 10, DY: 9, W: 7, H: 6, BLINK_MS: 450 },     // ▸ from the box's bottom-right corner
    FADE_MS: 150,
    MOUTH_MS: 110,              // the mouth opens / shuts this often while the line types
    VOICE_EVERY: 3,             // a syllable of the voice every this many letters typed (spaces stay silent)
    DEPTH: 30                   // over the effects
} as const;


// "zZz" over a sleeping cat (src/systems/Snore.ts): a letter every EVERY_MS, small and big in turn, rising and fading
// from the head (HEAD: from the sprite's feet, facing right).
export const SNORE = { EVERY_MS: 1100, LIFE_MS: 2200, RISE_PX: 24, DRIFT_PX: 10, HEAD: { X: 12, Y: -11 } } as const;

// Meow (X): scares enemies in front of the cat (see src/core/meow.ts).
export const MEOW = {
    RANGE_TILES: 4,             // reach in front of the cat's head
    HALF_HEIGHT_TILES: 1.5,     // reach above and below the head
    BEHIND_PX: 8,               // also counts what touches the cat's face
    COOLDOWN_MS: 2000,
    POSE_MS: 350,               // how long the open-mouth frame shows
    HEAD_OFFSET: { x: 9, y: -4 },   // head relative to the hitbox centre (facing right)
    WAVE: { ARCS: 3, SPACING_PX: 10, MS: 450, ANGLE_DEG: 40, LINE: 2, COLOR: 0xffffff }
} as const;

// Claw (C): a quick swipe in front of the cat (see src/core/claw.ts). A crow, or a hedgehog scared by a meow,
// flees the level for good (back only when the level restarts); an unscared hedgehog's spines prick the cat.
export const CLAW = {
    COOLDOWN_MS: 400,
    POSE_MS: 160,               // how long the raised-paw frame shows
    REACH_PX: 14,               // ahead of the hitbox's front edge
    BIG_EXTRA_REACH_PX: 10,     // a puffed-up cat (yarn ball) reaches this much further
    BEHIND_PX: 9,               // back to the hitbox centre: an enemy touching the cat counts
    HALF_HEIGHT_PX: 12          // above and below the hitbox centre
} as const;

// A clawed enemy runs (or flies) away and fades out; the look only, its hitbox is off at once.
export const FLEE = {
    MS: 650,
    hedgehog: { dx: 72, dy: 0, hopPx: 8, animScale: 3 },
    crow: { dx: 80, dy: -90, hopPx: 0, animScale: 2.5 },
    snake: { dx: 64, dy: 0, hopPx: 4, animScale: 3 },
    bat: { dx: 70, dy: -110, hopPx: 0, animScale: 2.5 },
    toad: { dx: 56, dy: 0, hopPx: 12, animScale: 1 },
    spider: { dx: 0, dy: -150, hopPx: 0, animScale: 1 }        // up its thread and away
} as const;

/**
 * The spider on its thread (M14 step 7, ADR 0020; pure src/core/spider.ts, src/entities/Spider.ts; Tiled point `spider` =
 * where its thread hangs from): only its eyes show in the dark. The cat under it → it twitches, drops to just above the
 * ground (or MAX_DROP_PX over a pit), holds, climbs back. Touching it hurts; a meow sends it back up, the claw drives it
 * off for good (like the crow).
 */
export const SPIDER = {
    WIDTH: 10,                  // hitbox; the sprite is LOOK.W × LOOK.H
    HEIGHT: 8,
    HANG_PX: 20,                // hitbox centre below the anchor while it hangs
    TRIGGER_X: 24,
    TRIGGER_BELOW: 170,
    WARN_MS: 350,               // a running cat (PLAYER_FEEL.runSpeed) is past before it lands (unit test)
    DROP_PX_S: 420,
    HOLD_MS: 600,
    CLIMB_PX_S: 55,
    REST_MS: 1200,
    GROUND_GAP_PX: 2,           // its bottom stops this far above the ground
    MAX_DROP_PX: 150,           // its thread's length below where it hangs
    TWITCH_PX: 1,               // the warning: it jiggles sideways
    TWITCH_MS: 60,
    LOOK: {                     // tools/night.mjs (12×10)
        KEYS: { hang: 'spider-hang', scared: 'spider-scared' },
        URL: 'assets/own/night/',       // + key + '.png'
        THREAD: { COLOR: 0xc8c8d8, ALPHA: 0.55 }
    }
} as const;

/**
 * The toad of the deep woods (M14 step 6, ADR 0020; pure src/core/toad.ts, src/entities/Toad.ts; Tiled point `toad` =
 * where it sits): the firefly within REACH_PX of its mouth → it puffs up for AIM_MS (the warning: meow now), then its
 * tongue shoots at where the firefly was; a catch douses the firefly (FIREFLY.DOUSE). It never hurts the cat; a meow
 * scares it, the claw drives it off, and it is back on its spot after the cat dies.
 */
export const TOAD = {
    WIDTH: 14,                  // hitbox (sitting, feet on the Tiled point)
    HEIGHT: 9,
    MOUTH: { DX: 6, DY: 5 },    // from the hitbox's bottom centre, toward where it faces
    REACH_PX: 64,
    AIM_MS: 550,
    SHOOT_MS: 110,
    RETRACT_MS: 220,
    REST_MS: 1800,
    HIT_PX: 9,
    LOOK: {                     // tools/night.mjs (16×11, facing right)
        KEYS: { sit: 'toad-sit', puff: 'toad-puff', scared: 'toad-scared' },
        URL: 'assets/own/night/',       // + key + '.png'
        TONGUE: { COLOR: 0xd86a7a, WIDTH: 1, TIP: 3 }
    }
} as const;

// Climbing (src/core/climb.ts): Tiled rectangles of type "vine" (hanging) or "trunk" (a tree) are climbable areas.
// Up (W) grabs and climbs, down (S) climbs down, the jump button (space) jumps off to the side held (no side = let
// go). A trunk is also caught by jumping against it. Climbing on past the top pulls the cat up with a small hop.
export const CLIMB = {
    SPEED: 72,                  // px/s up and down
    SIDE_MARGIN_PX: 4,          // the hitbox centre may be this far beside the zone and still grab it
    REACH_PX: 4,                // the paws reach this far above/below the hitbox
    TOP_HOP_TILES: 1.5,         // the pull-up at the top: enough to step onto a ledge beside the top
    JUMP_TILES: 3,              // jumping off (held; letting go early cuts it like a normal jump)
    KICK_SPEED: 130,            // px/s sideways when jumping off (≤ PLAYER_FEEL.runSpeed, the speed cap)
    REGRAB_MS: 250,             // after letting go, no grab for a moment (a jump off must get away first)
    STEP_PX: 12,                // a scratch (sound, bits) every this many px climbed
    SPRITE_OFFSET_Y: 4          // the back-view climbing cat is drawn a little lower, its paws around the hitbox
} as const;

// Enemies are scared by a meow (src/core/meow.ts): harmless and frozen, shaking, for SCARE_MS.
export const ENEMY = {
    SCARE_MS: 3000,
    WARN_MS: 600,               // shakes faster just before it recovers
    SHAKE_PX: 1,
    SHAKE_MS: 70,               // time between shake steps
    WARN_SHAKE_MS: 35
} as const;

export const HEDGEHOG = {
    SPEED: 28,                  // px/s
    WIDTH: 14,                  // hitbox; the sprite is 20×14
    HEIGHT: 10
} as const;

export const CROW = {
    SPEED: 36,                  // px/s along its path (eased: slower at the ends)
    WIDTH: 14,                  // hitbox; the sprite is 20×16
    HEIGHT: 10,
    SPRITE_ORIGIN_Y: 0.75       // body bottom at sprite row 12; the feet hang below the hitbox
} as const;

// Snake (src/core/venom.ts): slithers along its patrol range; every cycle it stops, puffs up its hood (warning) and
// sprays a poison cloud around itself. A meow does nothing to it; the claw drives it away (best between the sprays).
export const SNAKE = {
    SPEED: 14,                  // px/s, only while calm
    WIDTH: 16,                  // hitbox; the sprite is 24×12
    HEIGHT: 8,
    CALM_MS: 1800,
    WARN_MS: 700,
    SPRAY_MS: 700,
    CLOUD_RADIUS_PX: 24,        // 1.5 tiles around the cloud centre
    CLOUD_RAISE_PX: 4           // cloud centre above the hitbox centre (about the cat's middle)
} as const;

// Falling stalactites (src/core/stalactite.ts): a Tiled point of type "stalactite" where one hangs from the ceiling (its
// top centre). When the cat passes under it, it shakes for a moment (the warning), then falls and shatters on the floor;
// only a falling one hurts. A cat that keeps running gets past; one that stops under it does not. Back after a respawn.
export const STALACTITE = {
    SHAKE_MS: 450,
    FALL_GRAVITY: 1400,         // px/s²
    MAX_FALL_SPEED: 520,        // px/s (below TILE per 60 Hz step: it never skips the floor)
    TRIGGER_REACH_PX: 24,       // the cat's centre this close sideways, and below the tip
    HITBOX: { WIDTH: 8, HEIGHT: 16 },   // above the tip (the sprite is 12×26)
    SPRITE_HEIGHT: 26,
    SHAKE_PX: 1,
    SHAKE_STEP_MS: 50,
    FALL_OUT_PX: 64             // over a pit it falls this far below the level, then counts as shattered
} as const;

// Bats (src/core/bat.ts, level 3): hang from a branch (Tiled point "bat" = where the feet grip). When the cat comes below
// one, it wakes (the warning), swoops in an arc to where the cat was and climbs back, then rests. A cat that keeps running
// is gone by the time it arrives; one that stands still is hit. A meow sends it back to its branch, harmless for a while.

export const BAT = {
    WIDTH: 12,                  // hitbox; the sprite is 18×14
    HEIGHT: 8,
    SPRITE_HEIGHT: 14,
    TRIGGER_X: 40,
    TRIGGER_BELOW: 130,
    WAKE_MS: 320,
    SWOOP_MS: 1100,
    REST_MS: 1200,
    MAX_REACH_X: 64,
    MAX_DROP: 120,
    RETURN_SPEED: 80,           // px/s back to the branch when scared
    LEAD: 1                     // aims where a running cat will be at the strike (2026-12-12; 0 = where it was)
} as const;

// Moving platforms: a Tiled rectangle of type "platform" is the path (wider than tall = left-right, otherwise
// up-down); the custom property "tiles" sets the platform width. Drawn from the level tileset.
export const PLATFORM = {
    SPEED: 40,                  // px/s along the path (eased: slower at the ends)
    DEFAULT_TILES: 3,
    TILES_PROPERTY: 'tiles',
    GIDS: { LEFT: 37, MID: 38, RIGHT: 39 },     // floating-platform top row of the tileset, as in level1.json
    TILESET_COLUMNS: 7,
    TEXTURE_PREFIX: 'platform-',
    MAX_TILES: 6
} as const;

// Crumbling platforms: a Tiled rectangle of type "crumble" (width = tiles, one tile tall). Stand on one and it
// shakes, then falls away (not solid any more), and comes back later — or at once when the cat respawns.
export const CRUMBLE = {
    SHAKE_MS: 500,
    FALL_MS: 700,               // how long the falling pieces are visible
    RESPAWN_MS: 3000,
    FALL_GRAVITY: 900,          // px/s², the look of the fall only
    SHAKE_PX: 1,
    SHAKE_STEP_MS: 50,
    FADE_IN_MS: 300,
    TEXTURE_PREFIX: 'crumble-'   // its own look (ASSETS.CRUMBLE_TILES), so it never passes for a normal platform
} as const;

// Dying is not instant: the death animation plays with the controls off and the camera still, then the cat
// reappears at the checkpoint, invulnerable for a moment, and waits for the arrows to be let go before it moves.
// Three lives to start (nine took far too long to run out). At zero the game is over and the level starts again from
// scratch. Feathers earn extra lives on top (every COIN.LIFE_EVERY points), up to a cat's proverbial nine.
export const LIVES = {
    START: 3,           // the normal difficulty's (BY_DIFFICULTY.normal)
    MAX: 9,
    // Lives of a new game and of a retry after the game was over, by the difficulty in Settings (2026-12-18). Extra
    // lives (every COIN.LIFE_EVERY points, up to MAX) come the same way on every difficulty. Story (2026-12-23) starts
    // with easy's (tuningOf) and never loses or gains one: the HUD shows ∞ (endlessLives).
    BY_DIFFICULTY: { easy: 5, normal: 3, hard: 1 }
} as const;

// Yarn ball power-up (like Mario's mushroom): the cat puffs up; a hit then only shrinks it back, with a moment of
// invulnerability, instead of costing a life. A pit always kills. The hitbox stays the same (only the look grows),
// so the level fits a big cat just as well.
export const POWER = {
    BIG_SCALE: 1.25,            // sprite scale of the big cat
    HURT_INVULNERABLE_MS: 1500,
    YARN_HITBOX: 12,
    YARN_BOB_PX: 2,
    YARN_BOB_MS: 700
} as const;

export const DEATH = {
    ANIM_MS: 900,
    INVULNERABLE_MS: 1200
} as const;

export const PLAYER = {
    WIDTH: 18,              // hitbox, sized to the cat's body (ears and tail stick out, on purpose)
    HEIGHT: 14
    // The visible cat sprite follows the hitbox (see ASSETS.CAT).
} as const;

export const CAMERA = {
    lerpX: 0.15,            // per-frame follow smoothing (1 = rigid)
    lerpY: 0.1,             // looser vertically so small hops don't bob the view
    deadzoneW: 32,          // px the player can move without the camera following
    deadzoneH: 64,
    lookAhead: 48,          // px the view leads in the facing direction
    lookAheadRate: 0.04,    // per-frame (at 60 FPS) approach rate of the look-ahead offset
    // A level taller than the screen (M15, `PlatformLevelDef.tall`; src/core/tall.ts): the view leads vertically, px of
    // the camera's centre above the cat (more above while climbing or rising, more below while falling).
    TALL: { REST_UP_PX: 24, CLIMB_UP_PX: 64, FALL_DOWN_PX: 56, FALL_SPEED: 260, RISE_SPEED: 120, RATE: 0.03 },
    OFFSCREEN_MARGIN_PX: 32 // a snake's cycle further off screen than this is neither drawn nor heard
} as const;

// Ground tile variety: the plain centre tiles of the autotile block (top, middle, bottom row) are swapped at level start
// for variants (stones, roots, flowers…) at fixed positions, so long runs of ground do not repeat one tile. The gids
// must match tools/tiles.mjs (it writes them to public/assets/own/tiles/<style>.json, the same for every style; a unit
// test compares).
export const GROUND_TILES = {
    VARIANTS: { 38: [64, 65, 66], 45: [67, 68, 69], 52: [70, 71, 72] } as Record<number, readonly number[]>,
    PLAIN_SHARE: 0.55           // share of tiles that stay plain
} as const;
// A banded tile style (M16 step 8, the sled ride: snow, melting snow, the forest floor) repeats the whole layout
// TILE_BANDS.TILES gids apart (tools/tiles.mjs, band b = gid + b × TILES); a level with `tileBands` gets each band's
// variants and slopes.
export const TILE_BANDS = { TILES: 91 } as const;
/** `table` (gid → value) repeated for `bands` bands, each TILE_BANDS.TILES gids on; `shift` moves a value's own gids. */
export function banded<V> (table: Readonly<Record<number, V>>, bands: number, shift: (v: V, by: number) => V = v => v): Record<number, V>
{
    const out: Record<number, V> = {};
    for (let b = 0; b < bands; b++) for (const [gid, v] of Object.entries(table)) out[Number(gid) + b * TILE_BANDS.TILES] = shift(v, b * TILE_BANDS.TILES);
    return out;
}
// Slope tiles (M16 step 2, ADR 0022): gid → [left, right] = the surface's depth in px below the tile's top at its edges
// (src/core/slope.ts; any other ground tile is flat). Only the sled ride's tile style has them (tools/tiles.mjs writes
// them to public/assets/own/tiles/sled.json; a unit test compares). Down = falling to the right; 1:2 and 1:4 in order.
// Each of the style's BANDS bands (step 8) has its own, TILE_BANDS.TILES gids on.
const SLOPE_PROFILES: Record<number, readonly [number, number]> = {
    78: [0, 16],                                        // down 1:1
    79: [0, 8], 80: [8, 16],                            // down 1:2
    81: [0, 4], 82: [4, 8], 83: [8, 12], 84: [12, 16],  // down 1:4
    85: [16, 0],                                        // up 1:1
    86: [16, 8], 87: [8, 0],                            // up 1:2
    88: [16, 12], 89: [12, 8], 90: [8, 4], 91: [4, 0]   // up 1:4
};
export const SLOPE = {
    BANDS: 3,
    PROFILES: banded(SLOPE_PROFILES, 3),
    STYLE: 'sled'               // the tile style (tools/tiles.mjs) the profiles come from
} as const;
/** The ground variants of a level's tiles (GROUND_TILES.VARIANTS, once per band of a banded style). */
export const groundVariants = (def: { tileBands?: number }): Record<number, readonly number[]> =>
    banded(GROUND_TILES.VARIANTS, def.tileBands ?? 1, (list, by) => list.map(g => g + by));

// The sled ride (M16 step 3, src/core/sled.ts): how it feels, as outcomes; the forces are derived (SLED).
export const SLED_FEEL: SledFeel = {
    topSpeedTiles: 22,          // tiles/s, the fastest a sled goes
    topTimeS: 2.4,              // s from a stop to top speed down a 1:1 slope (a 1:4 slope pulls it gently)
    coastTiles: 100,            // tiles a sled at top speed coasts on the flat before it stops (snow: low friction)
    brakeStopS: 1.5,            // s the brake (←) takes to stop it from top speed on the flat (it holds it on a 1:1 slope)
    pushSpeedTiles: 4,          // a push with the paw (→): only up to this speed (tiles/s) …
    pushTimeS: 0.6,             // … reached on the flat in this long
    hardLandSpeed: 300,         // px/s into the slope: a hard landing …
    hardLandKeep: 0.7,          // … keeps this share of its speed (never hurts)
    stickPx: 2,                 // px the ground may fall away from the sled's arc in one step before it takes off
    stepS: 1 / 120,             // s, the fixed step (the same ride at any frame rate)
    jumpTiles: 2,               // a jump with the sled (step 4): lower than on its paws (3.5)
    jumpBufferS: 0.12,          // s a jump pressed before landing is kept …
    coyoteS: 0.1,               // … and after rolling off an edge it still jumps
    ledgeAssistPx: 10,          // in the air into a face at most this far (px) under its top: onto it, no crash (2026-12-19)
    stumbleKeep: 0.6,           // a bump keeps this share of the speed …
    stumbleMs: 500,             // … and the cat wobbles this long
    tiltRateDeg: 360,           // °/s the drawing turns to the slope or its flight …
    airTiltMaxDeg: 40,
    // Step 6: coasting from top speed on the flat (plain snow: coastTiles 100) and braking to a stop. Ice runs on and
    // barely brakes; on a 1:2 slope (it pulls 117 px/s²) powder (97) still barely speeds up, mud (129) slows to a stop;
    // grass and needles slow it down.
    surfaces: {
        ice: { coastTiles: 400, brakeStopS: 4 },
        powder: { coastTiles: 40, brakeStopS: 1.2 },
        grass: { coastTiles: 60, brakeStopS: 1.2 },
        needles: { coastTiles: 70, brakeStopS: 1.3 },
        mud: { coastTiles: 30, brakeStopS: 1 }
    }           // … in the air at most this far
};
export const SLED = {
    ...deriveSled(SLED_FEEL, TILE, PHYSICS.gravity, PLAYER_FEEL.maxFallSpeed),
    // Sounds (step 9): a swish (snow) or rustle (forest floor) every EVERY_PX the sled runs on the ground, × its speed over
    // MAX_SPEED (at least MIN_VOLUME); slower than QUIET_SPEED (px/s: a push, creeping after a respawn) it runs silent.
    // A landing sounds from LAND_MIN_IMPACT px/s into the slope, full at LAND_FULL_IMPACT.
    SOUND: { EVERY_PX: 56, MIN_VOLUME: 0.3, QUIET_SPEED: 30, LAND_MIN_IMPACT: 60, LAND_FULL_IMPACT: 300 },
    // The sled (SLED_ART `sled`, its runners' bottom on the ground) with the cat sitting on its slats SEAT_PX up; it wobbles
    // after a bump.
    LOOK: { SEAT_PX: 5, DEPTH_ABOVE_CAT: 0.5, WOBBLE_DEG: 12, WOBBLE_HZ: 6 },
    // What things on the track hit (step 4): the cat on the runners, as wide and tall as its hitbox; lower while ducking (a
    // branch hangs between the two heights). Grazing a thing by INSET_PX is fine.
    BOX: { WIDTH: PLAYER.WIDTH, HEIGHT: PLAYER.HEIGHT, DUCK_HEIGHT: 7 },
    THING_INSET_PX: 2,
    // Into a wall (ground steeper than 1:1 in front) faster than this (px/s) is a crash; slower it just stops.
    CRASH_SPEED: 60,
    // The camera (CameraRig): ahead by the speed, so what comes is in view ~1 s before the sled is there; down while
    // going down. px of the view's centre ahead of / above the cat. LEAD_S 0.6 (was 0.5, 2026-12-19): the lead trails its
    // aim (RATE), and on B's steep slope (to ~300 px/s in a few tenths of a second) 0.5 s showed less than a second ahead.
    CAMERA: { LEAD_S: 0.6, MAX_LEAD_PX: 180, REST_UP_PX: 16, DOWN_S: 0.3, MAX_DOWN_PX: 60, RATE: 0.05 } satisfies SledCamera,
    // Surfaces (step 6): Tiled rectangles `surface` (string property `kind`), drawn along the ground (step 8): each column
    // UP px above the surface (up to; ragged: SPARSE = share of columns that rise at all) and DOWN px into it, the top pixel
    // LIGHT in GLINT of the columns. Ice a glossy skin, powder soft mounds, grass blades, needle litter, mud.
    SURFACE_LOOK: {
        ice: { COLOR: 0xa8d8f8, LIGHT: 0xf4fcff, UP: 0, DOWN: 2, SPARSE: 1, GLINT: 0.25, ALPHA: 0.9 },
        powder: { COLOR: 0xeef4ff, LIGHT: 0xffffff, UP: 3, DOWN: 1, SPARSE: 1, GLINT: 0.3, ALPHA: 1 },
        grass: { COLOR: 0x4e7e46, LIGHT: 0x86b46a, UP: 4, DOWN: 0, SPARSE: 0.5, GLINT: 0.5, ALPHA: 1 },
        needles: { COLOR: 0x7a5232, LIGHT: 0xb08050, UP: 1, DOWN: 2, SPARSE: 0.8, GLINT: 0.35, ALPHA: 1 },
        mud: { COLOR: 0x3a2a26, LIGHT: 0x6a6478, UP: 0, DOWN: 3, SPARSE: 1, GLINT: 0.1, ALPHA: 1 }
    } as Record<SledSurfaceKind, { COLOR: number; LIGHT: number; UP: number; DOWN: number; SPARSE: number; GLINT: number; ALPHA: number }>
} as const;

/**
 * The sled ride's look (M16 step 8): art from `node tools/sled.mjs` (→ public/assets/own/sled/, keys `sled-<name>`). A
 * thing on the track stands on its rectangle's bottom, centred; the branch (to duck under) is a spruce bowed over the
 * track by snow (2026-12-18; a thin bough before, which looked jumpable): its crown in front of the cat, as tall as the
 * rectangle, its bottom CROWN_DROP_PX under the rectangle's bottom, and its trunk behind the track, standing on the ground;
 * each image's column ANCHOR_X (px from its left edge) is the rectangle's centre.
 * The snow cap hangs from a bough of a tall spruce. The animals are frame sheets (0 = standing, 1–2 = running).
 */
/**
 * The sled ride's story (M16 step 10). While the opening plays the cat starts on foot and the old sled stands at the Tiled
 * `place` PARKED_PLACE (drawn behind the cat); cue PUSH: it goes along PUSH_DX px ahead of the cat's centre (only forward);
 * cue BOARD: the cat is on it at the spawn (a skip too). At the foot cue STOP: the sled stops dead where it is (the image
 * stays) and the cat is off it (the script's next step jumps it out of the leaves), event `sled:stop` (leaves fly, SledFx:
 * LEAVES).
 */
export const SLED_STORY = {
    CUE: { PUSH: 'sled-push', BOARD: 'sled-board', STOP: 'sled-stop' },
    PARKED_PLACE: 'sled-parked',
    PUSH_DX: 23,                // the sled's centre ahead of the pushing cat's (half the sled + half the cat + 1)
    PARKED_DEPTH_BELOW_CAT: 0.5
} as const;

export const SLED_ART = {
    URL: 'assets/own/sled/',
    KEY_PREFIX: 'sled-',
    IMAGES: ['sled', 'rock', 'stump', 'log', 'bump', 'bowed', 'bowed-trunk', 'cap-bough', 'spruce-tall', 'lump', 'pile', 'signpost', 'leaves'] as readonly string[],
    // The story's props (step 10): Tiled points `prop` with these names (placeProp() in src/entities/Props.ts).
    PROPS: ['signpost', 'leaves'] as readonly string[],
    SLED: 'sled',
    THINGS: { rock: 'rock', stump: 'stump', log: 'log', bump: 'bump', branch: 'bowed' } as Record<SledThingKind, string>,
    BRANCH: { TRUNK: 'bowed-trunk', CROWN_ANCHOR_X: 22, TRUNK_ANCHOR_X: 40, CROWN_DROP_PX: 1 },
    CAP: { BOUGH: 'cap-bough', TREE: 'spruce-tall', TREE_DX: 12, LUMP: 'lump', PILE: 'pile' },
    ANIMALS: {
        hare: { key: 'hare', frameWidth: 18, frameHeight: 14, frameRate: 10 },
        deer: { key: 'deer', frameWidth: 26, frameHeight: 28, frameRate: 8 }
    } as Record<CrosserKind, { key: string; frameWidth: number; frameHeight: number; frameRate: number }>
} as const;
/**
 * The sled ride's snow (M16 step 8, src/systems/SledFx.ts): a spray off the front while braking (snow, or forest dust off
 * the snow), a burst on landing (more the harder), a puff where snow hits or the sled bumps, a track behind the runners in
 * the snow (TRAIL: a point every SPACING_PX, the last MAX_POINTS, the oldest faded), glints on the snow in view.
 */
export const SLED_FX = {
    LOOK_UP_PX: 16,             // the ground under a puff is looked for from this far above it
    LEAVES: { COUNT: 28, TINT: [0xc0602a, 0xd88a34, 0x8a3a22, 0xe0a848] as readonly number[] },     // sled:stop (step 10)
    SNOW_BANDS: 2,              // the tile bands that are snow (the snowfield, melting snow); the forest floor is not
    SNOW_TINT: [0xffffff, 0xe2eaf8, 0xb4c4e2] as readonly number[],
    DIRT_TINT: [0x8a6a4a, 0x6a4e3a, 0xa47a50] as readonly number[],
    SPRAY: { EVERY_MS: 40, COUNT: 2, MIN_SPEED: 40, AHEAD_PX: 10, SPEED: { min: 30, max: 90 }, ANGLE: { min: 250, max: 320 }, GRAVITY_Y: 200, LIFESPAN: { min: 250, max: 450 } },
    LAND: { MIN: 3, MAX: 14, FULL_IMPACT: 300 },
    PUFF: 10,
    TRAIL: { SPACING_PX: 3, MAX_STEP_PX: 24, MAX_POINTS: 180, COLOR: 0x8a9cc8, ALPHA: 0.75, DEPTH: 1 },     // a longer step = a gap (a teleport)
    GLINT: { EVERY_MS: 120, LIFESPAN: 500 }
} as const;

/** The texture key of the sled ride's art `name` (SLED_ART). */
export const sledArtKey = (name: string): string => SLED_ART.KEY_PREFIX + name;

// An animal crossing the sled track (M16 step 7, src/core/crosser.ts): it runs out when a sled would get there in
// TRIGGER_S (seen ~1 s ahead with the camera's lead) and stands; a meow it hears (HEAR_PX ahead of the head: more than
// the meow's drawn reach, a sled at 250 px/s has ~0.6 s for it) sends it off, a sled into it is a crash.
export const CROSSER = {
    TRIGGER_S: 1.5,
    MIN_SPEED: 100,
    ENTER_MS: 400,
    FLEE_MS: 600,
    HEAR_PX: 10 * TILE,
    HEAR_BEHIND_PX: 8,
    HEAR_HALF_HEIGHT_PX: 3 * TILE,
    SIZE: { hare: { WIDTH: 12, HEIGHT: 10 }, deer: { WIDTH: 18, HEIGHT: 20 } } as Record<CrosserKind, CrosserSize>,
    // Out on the track it runs along it (2026-12-19: a moving obstacle to jump): toward the sled SPAN px and back, SPEED px/s.
    GAIT: { hare: { SPEED: 45, SPAN: 3 * TILE }, deer: { SPEED: 60, SPAN: 4 * TILE } } as Record<CrosserKind, CrosserGait>,
    // Drawn (step 8, SLED_ART.ANIMALS): it runs in from behind the track (from small and faint), stands facing the sled, and
    // leaps off up and away (LEAP_PX high, BACK_PX on), fading.
    LOOK: { FROM_SCALE: 0.4, LEAP_PX: 28, BACK_PX: 24 }
} as const satisfies CrosserTuning & Record<string, unknown>;

// A cap of snow on a spruce branch over the track (M16 step 6, src/core/snowcap.ts): the branch shakes SHAKE_MS, the snow
// falls and lies as a pile PILE.MS, then scatters; a sled keeping its speed gets there halfway through the pile's time. A sled is reckoned at least MIN_SPEED fast, so a slow one sets it off
// early. Being hit = a stumble (`Sled.stumble()`).
export const SNOW_CAP = {
    SHAKE_MS: 500,
    FALL_GRAVITY: 900,
    LUMP: { WIDTH: 14, HEIGHT: 10 },
    PILE: { WIDTH: 16, HEIGHT: 6, MS: 600 },
    MIN_SPEED: 100,         // a pushed sled (PUSH_SPEED 64) gets there well after the pile is gone
    // Drawn (step 8, SLED_ART.CAP): the lump on a bough (its twig TWIG_ROW px down the bough's image) of a tall spruce behind
    // the track; the bough and the lump shake before the fall.
    LOOK: { TWIG_ROW: 5, SHAKE_PX: 1, SHAKE_STEP_MS: 60 }
} as const satisfies SnowCapTuning & Record<string, unknown>;

// Tiled map names (src/levels/*.json). The spawn point marks the player's feet.
export const LEVEL = {
    GROUND_LAYER: 'ground',
    DECOR_LAYER: 'decor',           // non-colliding backdrop (cave interior), drawn behind the ground
    OBJECT_LAYER: 'objects',
    SPAWN_OBJECT: 'spawn',
    SPIKES_TYPE: 'spikes',
    CHECKPOINT_TYPE: 'checkpoint',
    COIN_TYPE: 'feather',
    HEDGEHOG_TYPE: 'hedgehog',      // rectangle = patrol range, bottom edge = the ground it walks on
    PLATFORM_TYPE: 'platform',
    CRUMBLE_TYPE: 'crumble',
    CROW_TYPE: 'crow',              // rectangle = flight path: wider than tall = back and forth, else up and down
    SNAKE_TYPE: 'snake',            // rectangle = patrol range, bottom edge = the ground it slithers on
    YARN_TYPE: 'yarn',              // point = a yarn ball power-up (bool `respawn`: back after a death if taken, 2026-12-20)
    YARN_RESPAWN_PROPERTY: 'respawn',
    // String property on any object (2026-12-20): the difficulties it is in the level on, comma-separated ('easy,normal');
    // without it, on all (onDifficulty() in src/core/settings.ts; read when the level starts).
    DIFFICULTY_PROPERTY: 'difficulty',
    BOULDER_TYPE: 'boulder',        // rectangle = a boulder the claw breaks (3 hits), closing a hidden room
    ARENA_TYPE: 'arena',            // rectangle = the owl boss's arena (one screen wide; the camera locks to it)
    OWL_BOSS_TYPE: 'owlBoss',       // point = where the boss owl waits (its feet), inside the arena
    OWL_SKY_TYPE: 'owl-sky',        // rectangle = an open stretch where the owl attacks from afar (M15, OWL_STRIKE)
    COVER_TYPE: 'cover',            // rectangle = a tree crown: the owl cannot attack through it (M15 step 5)
    WIND_TYPE: 'wind',              // rectangle = a stretch where gusts blow (M15 step 7, WIND; props dir, power, offset)
    PROP_TYPE: 'prop',              // point = a prop's feet (name = HILL.PROPS; bool property front), M15 step 8
    OWL_PERCH_TYPE: 'owl-perch',    // point = an owl's feet on a dry tree, M15 step 9 (HILL.OWL; name = its cues' prefix)
    SNORE_TYPE: 'snore',            // point = the sleeping bear deep in level 2's tunnel (CAVE_SIGNS.SNORE), 2026-12-11
    SMOKE_TYPE: 'smoke',            // point = where the chimney smoke rises from, seen from the level's end, M15 step 9 (HILL.SMOKE)
    VINE_TYPE: 'vine',              // rectangle = the climbable vine (drawn centred, hanging from its top)
    TRUNK_TYPE: 'trunk',            // rectangle = the climbable trunk, bottom edge on the ground; a crown on top
    STALACTITE_TYPE: 'stalactite',  // point = where it hangs (top centre), falls straight down
    BAT_TYPE: 'bat',                // point = where a bat hangs (its feet, under a branch stub)
    HOLLOW_TYPE: 'hollow',          // point = the foot of a hollow tree with the golden fish inside (M14: shown by a flash)
    SWARM_TYPE: 'swarm',            // point = the middle of the firefly's swarm at the night's end (M14)
    MOTHS_TYPE: 'moths',            // point = where a swarm of moths flutters (M14: they crowd the firefly and dim it)
    SPIDER_TYPE: 'spider',          // point = where a spider's thread hangs from (M14: it drops on the cat below)
    TOAD_TYPE: 'toad',              // point = where a toad sits (its feet; M14: its tongue douses the firefly)
    SECRET_TYPE: 'secret',          // rectangle = rock that is not really there (a secret room behind a wall)
    TREASURE_TYPE: 'treasure',      // point = a golden fish
    CUE_TYPE: 'cue',                // rectangle = fires a NIGHT_CUES cue (property `cue`) once a level when the cat walks in (M14)
    SCENE_TYPE: 'scene',            // rectangle = a little scene (property `script`) plays when the cat walks in; once a level
    OWL_TYPE: 'owl',                // point = where the sleeping owl of level 1's ending grips its branch (OWL_CHASE)
    BIRD_TYPE: 'bird',              // point = where the blue bird of a little scene sits (its feet; name = its id, BIRD_PROP)
    PLACE_TYPE: 'place',            // point = a named place a little scene's walk / jump / place step may go to (its x)
    GLINT_TYPE: 'glint',            // point = where something glints on a scene's `glint` cue (a feather far off)
    WEB_TYPE: 'web',                // rectangle = the spider web with the firefly in it (M14 step 10), its bottom on the ground
    GLOW_TYPE: 'glow',              // point = a cluster of glowing mushrooms (its foot), kindled by the firefly (M14)
    FIREFLY_PATH_TYPE: 'firefly-path',  // polyline = where the firefly scouts ahead once the cat stands near its start (M14)
    GOAL_TYPE: 'goal',
    // The sled ride's things (M16 step 4): rectangles, the bottom on the ground; kind → Tiled type (SLED.THINGS).
    SLED_THING_TYPES: { rock: 'sled-rock', stump: 'stump', log: 'log', branch: 'branch', bump: 'bump' } as Record<SledThingKind, string>,
    // The sled ride (M16 step 6): a rectangle of another surface (string property `kind`), a snow cap's point (the bottom
    // of the snow on the branch).
    SURFACE_TYPE: 'surface',
    SURFACE_KIND_PROPERTY: 'kind',
    SNOW_CAP_TYPE: 'snow-cap',
    // M16 step 7: an animal crossing the track (a point on the ground; string property `kind` hare | deer).
    CROSSER_TYPE: 'crosser',
    CROSSER_KIND_PROPERTY: 'kind'
} as const;

/**
 * One playable level: its Tiled map (src/levels/index.ts), the ground tileset and crumbling-platform strip
 * (tools/tiles.mjs), the background and the sky colour. The game plays them in order; `Game` gets the level number
 * (1-based) in `init`, and every per-level look is baked under the map key, so levels never share a texture by mistake.
 */
/** A side-scrolling platformer level (a Tiled map), played in the Game scene. */
/** A sun that rises over the level as it goes on (the dawn of level 5); screen position, below the horizon at first. */
export interface SunDef
{
    key: string;
    url: string;
    x: number;          // screen x of its centre
    fromY: number;      // screen y at the start (hidden behind the treeline)
    toY: number;        // screen y at the end of the level
    start: number;      // progress (0..1) at which it starts to rise
}

export interface PlatformLevelDef
{
    kind: 'platform';
    id: LevelId;
    readonly name: string;      // shown to the player, in the language in force (src/config/texts.ts)
    map: string;                // tilemap cache key = key in LEVEL_MAPS
    tiles: { key: string; url: string };
    crumble: { key: string; url: string };
    parallax: readonly ParallaxLayerDef[];
    skyColor: string;
    /** The sky colour the level's dawn blends toward (with `tintTo` / `fadeIn` layers; the hill, M15). */
    skyColorTo?: string;
    music: MusicTrack;
    /**
     * Taller than the screen (M15, the hill): the camera leads up and down (CAMERA.TALL), the layers sink as it climbs
     * (`factorY`), and a dawn follows the height instead of the way right.
     */
    tall?: boolean;
    /**
     * Art drawn around the goal, e.g. the cave's moonlit way out: its bottom-right corner on the goal's (`at: 'goal'`,
     * the default) or on the level's bottom-right corner (`'mapEnd'`, e.g. the lake with the boat). Fireflies drift by it.
     */
    exit?: { key: string; url: string; at?: 'goal' | 'mapEnd'; front?: boolean; fireflies?: boolean };     // front: in front of the cat, no fireflies; fireflies: false = none (a dark way out)
    /**
     * Art at the level's start: standing on the floor at its left edge (`at: 'spawn'`, the default, e.g. the cave the cat
     * just came out of) or on the level's bottom-left corner (`'mapStart'`, e.g. the jetty with the boat over the water).
     */
    entrance?: { key: string; url: string; at?: 'spawn' | 'mapStart' };
    /** A sun rising as the level goes on (with `tintTo` / `fadeIn` layers: the dawn). */
    sun?: SunDef;
    /** The cottage at the goal (HOME): reaching it ends the game with the homecoming and the Ending scene. */
    home?: boolean;
    /** A little scene (a key of CUTSCENES) played as the level starts on these ways in (CUTSCENE). */
    opening?: { script: string; on: readonly LevelEntry[] };
    /** The thicket the cat slept in (ASSETS.THICKET): its centre `dx` from the spawn, the front tuft `frontDx` from that. */
    thicket?: { dx: number; frontDx: number };
    /**
     * The rock the cat slides down in the opening (a `slide` step): its top surface from `top` to `lip`, in px of the
     * `entrance` image from its top-left corner (tools/exit.mjs SLIDE).
     */
    slide?: { top: { x: number; y: number }; lip: { x: number; y: number } };
    /** Pitch dark under the canopy (NIGHT, src/systems/Darkness.ts): only lights and the moonlit rims show (M14). */
    darkness?: boolean;
    /**
     * The firefly flies with the cat and lights the way (FIREFLY, M14 step 4); 'farewell' (the hill, M15): it sits on the
     * boat's lantern (Tiled `place` lantern) while the opening plays and flies home in it (else it is gone from the start).
     */
    firefly?: boolean | 'farewell';
    /** What a checkpoint looks like: the campfire (default) or a cluster of glowing mushrooms (GLOW, M14 step 5). */
    checkpoints?: 'campfire' | 'mushrooms';
    /**
     * The sled ride down the hill (M16, ADR 0022): the ground has slope tiles (SLOPE) and Game reads it as a surface
     * (src/core/slope.ts, step 2); the cat rides it on a sled (step 3).
     */
    sled?: boolean;
    /** A banded tile style (M16 step 8): how many bands (TILE_BANDS), each with its own variants. */
    tileBands?: number;
}

/** A boat ride seen from behind the cat (pseudo-3D), played in the River scene; its route is data (RIVER_ROUTES). */
export interface RiverLevelDef
{
    kind: 'river';
    id: LevelId;
    readonly name: string;
    route: string;              // key in RIVER_ROUTES (src/levels/index.ts)
    skyColor: string;
    music: MusicTrack;
}

/** The run from the bear (M13, ADR 0019): the cat runs toward the viewer down a cave tunnel, played in the Chase scene;
 *  its route is data (CHASE_ROUTES). */
export interface ChaseLevelDef
{
    kind: 'chase';
    id: LevelId;
    readonly name: string;
    route: string;              // key in CHASE_ROUTES (src/levels/index.ts)
    skyColor: string;
    music: MusicTrack;
    /** The little scene before the run (M13 step 8: the bear's den), on these ways in, as in the platform levels. */
    opening?: { script: string; on: readonly LevelEntry[] };
}

export type LevelDef = PlatformLevelDef | RiverLevelDef | ChaseLevelDef;

export const LEVELS: readonly LevelDef[] = [
    {
        kind: 'platform',
        id: 'forest',
        get name () { return texts().levels.forest; },
        map: 'level1',
        tiles: { key: 'tiles-grass', url: 'assets/own/tiles/grass.png' },
        crumble: { key: 'crumble-strip-planks', url: 'assets/own/tiles/crumble-planks.png' },
        parallax: PARALLAX.LAYERS,
        skyColor: PARALLAX.SKY_COLOR,
        music: AUDIO.MUSIC,
        // M12 step 5: the cat wakes up in a thicket under the first tree (only on a new game; replay / retry: it just stands there).
        opening: { script: 'forest-wake', on: ['new'] },
        thicket: { dx: -4, frontDx: -26 },
        // M12 step 6: the way out is a small hole at the foot of the rock (in front of the cat, which runs in and is gone).
        exit: { key: 'exit-hole', url: 'assets/own/exit/exit-hole.png', at: 'mapEnd', front: true }
    },
    {
        // Cave terrain (floors: top + middle rows; ceilings: middle + bottom rows, which hang stalactites), cave background.
        kind: 'platform',
        id: 'cave',
        get name () { return texts().levels.cave; },
        map: 'level2',
        tiles: { key: 'tiles-cave', url: 'assets/own/tiles/cave.png' },
        crumble: { key: 'crumble-strip-cave', url: 'assets/own/tiles/crumble-cave.png' },
        parallax: CAVE_PARALLAX.LAYERS,
        skyColor: CAVE_PARALLAX.SKY_COLOR,
        music: AUDIO.CAVE_MUSIC,
        // M13 step 7: a dark mouth deeper into the cave with claw marks (the bear's run follows), no moonlight, no fireflies.
        exit: { key: 'exit-tunnel', url: 'assets/own/exit/exit-tunnel.png', fireflies: false },
        // M12 step 7: the tunnel from level 1's hole opens high in the left wall; the cat slides down the rock under it
        // (on a new game from the title and on the way from level 1; replay / retry: it just stands at the bottom).
        entrance: { key: 'entrance-slide', url: 'assets/own/exit/cave-slide.png' },
        slide: { top: { x: 14, y: 64 }, lip: { x: 148, y: 182 } },
        opening: { script: 'cave-slide', on: ['new', 'next'] }
    },
    {
        // The run from the bear (M13): woken deep in the cave, the cat runs for the cave's mouth (greybox for now).
        kind: 'chase',
        id: 'bear',
        get name () { return texts().levels.bear; },
        route: 'bear',
        opening: { script: 'bear-den', on: ['new', 'next'] },
        skyColor: '#0a0a14',
        music: AUDIO.CHASE_MUSIC
    },
    {
        // The forest at dusk: moonlit grass, cool planks, the dusk sky and tinted forest; it starts at the cave's mouth
        // and ends at the edge of the deep woods (M14 step 2; the lake with the boat moved to the end of the night).
        kind: 'platform',
        id: 'dusk',
        get name () { return texts().levels.dusk; },
        map: 'level3',
        tiles: { key: 'tiles-dusk', url: 'assets/own/tiles/dusk.png' },
        crumble: { key: 'crumble-strip-dusk', url: 'assets/own/tiles/crumble-dusk.png' },
        parallax: DUSK_PARALLAX.LAYERS,
        skyColor: DUSK_PARALLAX.SKY_COLOR,
        music: AUDIO.DUSK_MUSIC,
        entrance: { key: 'entrance-cave', url: 'assets/own/exit/exit-caveMouth.png' },
        exit: { key: 'exit-woods', url: 'assets/own/exit/exit-woods.png', at: 'mapEnd', front: true },
        // M12 step 9: out of the cave into the dusk; a feather glints far off, the blue bird flies on ahead.
        opening: { script: 'dusk-arrive', on: ['new', 'next'] }
    },
    {
        // The night in the deep woods (M14, ADR 0020): under the dense canopy it is pitch dark, a firefly lights the cat's
        // way to the lake where the boat waits. Moss over black loam, rotting planks, trunks under the canopy, its own
        // quiet music with crickets (step 9).
        kind: 'platform',
        id: 'night',
        get name () { return texts().levels.night; },
        map: 'night',
        tiles: { key: 'tiles-night', url: 'assets/own/tiles/night.png' },
        crumble: { key: 'crumble-strip-night', url: 'assets/own/tiles/crumble-night.png' },
        parallax: NIGHT_PARALLAX.LAYERS,
        skyColor: NIGHT_PARALLAX.SKY_COLOR,
        music: AUDIO.NIGHT_MUSIC,
        darkness: true,
        firefly: true,
        checkpoints: 'mushrooms',
        // M14 step 10: the firefly caught in the web ahead (Tiled `web`), seen as the only light; the claw frees it.
        opening: { script: 'night-web', on: ['new', 'next'] },
        // M14 step 11: it ends at the lake where the boat waits (the dusk forest's old end, tools/exit.mjs).
        exit: { key: 'exit-lake', url: 'assets/own/exit/exit-lake.png', at: 'mapEnd' }
    },
    {
        // The boat ride down the river at night (M6): its own scene, route, art (tools/river.mjs) and boat song.
        kind: 'river',
        id: 'river',
        get name () { return texts().levels.river; },
        route: 'level4',
        skyColor: '#0f0f2a',
        music: AUDIO.RIVER_MUSIC
    },
    {
        // Up the hill at first light (M15, ADR 0021): from where the boat lands to the top of the hill, the owl attacking
        // from afar. A greybox map (tools/hill-map.mjs), tall since step 2; its own look and music since step 8: layered rock
        // under turf, reddish scree crumbles, the valley sinking below, a steady climbing tune.
        kind: 'platform',
        id: 'hill',
        get name () { return texts().levels.hill; },
        map: 'hill',
        tiles: { key: 'tiles-hill', url: 'assets/own/tiles/hill.png' },
        crumble: { key: 'crumble-strip-hill', url: 'assets/own/tiles/crumble-hill.png' },
        parallax: HILL_PARALLAX.LAYERS,
        skyColor: HILL_PARALLAX.SKY_COLOR,
        skyColorTo: HILL_PARALLAX.SKY_COLOR_TO,
        tall: true,
        music: AUDIO.HILL_MUSIC,
        // M15 step 3: the boat lands at the jetty at the hill's foot (moved here from the dawn; tools/exit.mjs).
        entrance: { key: 'entrance-jetty', url: 'assets/own/exit/exit-jetty.png', at: 'mapStart' },
        firefly: 'farewell',
        // Out of the boat, the firefly's goodbye, the bird flies up the hill, an owl hoots far off.
        opening: { script: 'hill-landing', on: ['new', 'next'] }
    },
    {
        // Down the hill on a sled (M16, ADR 0022): the snowfield on the shaded side of the summit, then the forest at its
        // foot. A greybox map for now (tools/sled-map.mjs); slope tiles since step 2, its own look since step 8 (tile style
        // `sled`: bands of snow, melting snow and forest floor; SLED_PARALLAX), tall (it goes down), its own music (step 9).
        // The story (step 10, SLED_STORY): the opening `sled-find` (the cat finds the old sled on the summit, pushes it to
        // the spawn and jumps on), the scene `sled-end` at the foot (into the leaves, off it, on foot into the goal).
        kind: 'platform',
        id: 'sled',
        get name () { return texts().levels.sled; },
        map: 'sled',
        tiles: { key: 'tiles-sled', url: 'assets/own/tiles/sled.png' },
        tileBands: SLOPE.BANDS,
        crumble: { key: 'crumble-strip-hill', url: 'assets/own/tiles/crumble-hill.png' },
        parallax: SLED_PARALLAX.LAYERS,
        skyColor: SLED_PARALLAX.SKY_COLOR,
        tall: true,
        sled: true,
        music: AUDIO.SLED_MUSIC,
        opening: { script: 'sled-find', on: ['new', 'next'] }
    },
    {
        // The last level (M7): the forest at dawn (dewy grass, honey planks), from the top of the hill (M15; the jetty where
        // the boat landed until then) to the cottage on the next hill.
        kind: 'platform',
        id: 'dawn',
        get name () { return texts().levels.dawn; },
        map: 'level5',
        tiles: { key: 'tiles-dawn', url: 'assets/own/tiles/dawn.png' },
        crumble: { key: 'crumble-strip-dawn', url: 'assets/own/tiles/crumble-dawn.png' },
        parallax: DAWN_PARALLAX.LAYERS,
        skyColor: DAWN_PARALLAX.SKY_COLOR,
        music: AUDIO.DAWN_MUSIC,
        sun: DAWN_PARALLAX.SUN,
        // 2026-12-19: the last bank of the hill (levels 7 and 8), wet with dew; the cat slides down it in the opening, like down
        // level 2's rock (tools/exit.mjs dawn-slide; M15 until then: the foot of the hill, exit-hilltop).
        entrance: { key: 'entrance-dawn-slide', url: 'assets/own/exit/dawn-slide.png' },
        slide: { top: { x: 10, y: 22 }, lip: { x: 122, y: 90 } },
        home: true,
        // M12 step 9 (M15: down from the hill instead of off the boat; 2026-12-19: slid down first): a sniff of the air
        // (chimney smoke): home is near.
        opening: { script: 'dawn-home', on: ['new', 'next'] }
    }
];

/** A level number (1-based) clamped to the levels that exist. */
export const levelNumber = (n: number): number => Math.min(Math.max(Math.round(n) || 1, 1), LEVELS.length);
/** The definition of level `n` (1-based, clamped). */
export const levelDef = (n: number): LevelDef => LEVELS[levelNumber(n) - 1];
/** The platformer levels (each has a Tiled map, tiles and parallax layers). */
export const PLATFORM_LEVELS: readonly PlatformLevelDef[] = LEVELS.filter((l): l is PlatformLevelDef => l.kind === 'platform');
/** Whether level `n` has the meow (HUD bar, touch button): every level since 2026-12-18 (in the bear's run it sends the
 *  bats off the roots; until then the run had none, M13). */
export const levelHasMeow = (_n: number): boolean => true;
/** Whether level `n` is the sled ride (M16): a platform level whose cat rides a sled. */
export const levelIsSled = (n: number): boolean => { const d = levelDef(n); return d.kind === 'platform' && d.sled === true; };
/** Whether level `n` has the claw (touch button): a platform level on its paws (not the boat, the bear's run or the sled). */
export const levelHasClaw = (n: number): boolean => levelDef(n).kind === 'platform' && !levelIsSled(n);
/** The scene that plays level `n`. */
export const levelScene = (n: number): 'Game' | 'River' | 'Chase' => ({ platform: 'Game', river: 'River', chase: 'Chase' } as const)[levelDef(n).kind];

/**
 * The run from the bear (M13, src/scenes/Chase.ts). Positions in the tunnel like on the river: `x` across (0 = the middle,
 * + = the screen's right), `z` along it (px from the start, the cat runs toward bigger z), `h` up from the floor.
 * Seen from in front of the cat, looking back up the tunnel (projection in src/core/chase.ts): the cat runs toward the
 * viewer, the floor streams away behind it toward the vanishing point, and what lies ahead comes up from the screen's
 * bottom edge. Designer-facing feel: the camera distance is derived from REACTION_S.
 */
export const CHASE = {
    SPEED: 200,                 // the cat runs forward on its own, px/s
    WIDTH: 240,                 // the tunnel's width, px
    CAT: { WIDTH: 18, LENGTH: 14, HEIGHT: 16 },     // the cat's box: WIDTH across, LENGTH along, HEIGHT up
    STEER: { MAX_SPEED: 170, ACCEL_TIME: 0.12, DECEL_TIME: 0.16 },    // px/s across; s to full speed / to a stop
    HOP: { HEIGHT_PX: 24, TIME_TO_APEX: 0.28, FALL_MULT: 1.5 },       // the cat's jump
    // The bear behind the cat (src/core/bear.ts): a stumble slows the cat (to STUMBLE_KEEP for STUMBLE_MS, high enough to
    // clear a crack mid-stumble, unit-tested) and gives the bear ground; STUMBLES_TO_CATCH of them in a row, by the
    // difficulty in Settings (2026-12-18, read at each stumble), are a catch: (GAP_PX − CATCH_PX) / (n − ½) px each
    // (easy 36, normal 60, hard 180). "In a row" = with under FORGIVE_S / 2 (10 s) of clean running between them all;
    // the cat wins back one stumble's ground in FORGIVE_S.
    BEAR: {
        GAP_PX: 100, CATCH_PX: 10, CLOSE_PX: 60, FORGIVE_S: 20, CLOSE_IN_PX_S: 25, STUMBLE_MS: 500, STUMBLE_KEEP: 0.45,
        STUMBLES_TO_CATCH: { easy: 3, normal: 2, hard: 1 },     // story: as easy (tuningOf)
        LUNGE: { EVERY_MS: 4500, JITTER: 0.3, MS: 600, PX: 30 },    // the roar and reach now and then (looks only)
        RESPAWN_GAP_PX: 170,    // back at a checkpoint the bear is farther back and closes in to GAP_PX
        FOLLOW: 3,              // how fast it swings across after the cat (share of the distance a second)
        WIDTH: 100, HEIGHT: 80  // how much of the tunnel it fills as drawn (ART.BEAR × DRAW_SCALE): the den's cat passes beside it
    },
    // Sounds (step 6): the bear's paws every STEP_EVERY_PX it runs and its roar, louder the closer it is (MIN_VOLUME at
    // BEAR.RESPAWN_GAP_PX or farther, full at the catch).
    SOUND: { STEP_EVERY_PX: 52, MIN_VOLUME: 0.2 },
    // The bear's den (M13 step 8, the level's opening `bear-den`, CUTSCENES): the bear asleep where the run starts it
    // (BEAR.GAP_PX behind where the run starts, z 0), the cat creeping in from START farther up the tunnel and past it.
    // While the scene plays the eye looks from EYE_Z (closer to the den than the run's view), or from the cat once it is
    // nearer, so it follows the cat's dash to the run's start and the run's view takes over without a jump. The sneaking paws take turns every SNEAK_STEP_PX; the bear
    // snores every SNORE_EVERY_MS, its zZz rising from ZZZ (shares of its drawn width right of its middle / height up).
    DEN: {
        EYE_Z: -50,
        START: { x: 92, z: -330 },      // out by the wall: the grizzly lies across most of the tunnel
        SNEAK_STEP_PX: 10,
        SNORE_EVERY_MS: 2200,
        ZZZ: { DX: 0.2, UP: 0.55 },
        ROAR_SHAKE: { MS: 450, INTENSITY: 0.008 },
        POSE: { SNEAK: 'chase-sneak', BACK: 'chase-back' },
        CUE: { PEBBLE: 'pebble', WAKE: 'bear-wake', ROAR: 'bear-roar' }
    },
    HURT_MS: 900,               // caught, crashed or fallen: everything stops this long, then the checkpoint (or game over)
    INVULNERABLE_MS: 1600,      // after coming back (or shrinking) nothing trips or catches the cat this long; it blinks
    BLINK_MS: 100,
    YARN_REACH_PX: 16,          // a yarn ball this close across and along is picked up
    // Feathers (step 11, route thing `feather`): picked up within WIDTH across, DEPTH along, HEIGHT up from where it
    // floats (FLOAT_PX unless the route gives `h`; HIGH_PX = only in a jump); they bob and, once taken, rise and fade.
    // 2026-12-23: 2 px more on each side across and along (was 16 × 16), as every feather got; HEIGHT kept (high = jump).
    FEATHER: { WIDTH: 20, DEPTH: 20, HEIGHT: 14, FLOAT_PX: 3, HIGH_PX: 20, BOB_PX: 2, BOB_MS: 900, POP_MS: 380, POP_RISE_PX: 20 },
    // Obstacles (step 4), px at scale 1: DEPTH along the tunnel, HEIGHT up. A boulder is taller than a jump (go round it,
    // a crash costs a life); pebbles and a root are lower (jump them or stumble).
    OBSTACLE: { BOULDER: { WIDTH: 44, DEPTH: 30, HEIGHT: 40 }, PEBBLES: { DEPTH: 14, HEIGHT: 6 }, ROOT: { DEPTH: 8, HEIGHT: 10 } },
    // Bats sitting on a root (2026-12-18, src/core/rootBats.ts; a root with `bats: true`): while they sit there the root
    // counts as BLOCK_HEIGHT tall, more than the jump (running or jumping into them = a stumble, and they flee). A meow (X,
    // MEOW.COOLDOWN_MS between) reaches REACH_PX ahead of the cat (≈ 1 s at the base speed) and sends them off; then it
    // is a root like any other, to jump. They take off from the middle out, STAGGER_MS apart, and fly back over the cat
    // and the bear (SPEED px/s away from the eye, rising RISE_PX, spreading SWERVE_PX) for MS. PERCH_BLINK_MS: their idle
    // blink (shut BLINK_MS of every PERCH_BLINK_MS); SEAT_PX: how high on the root they sit. MEOW_WAVE: the arcs drawn
    // ahead of the cat's head (as on the river).
    ROOT_BATS: {
        EVERY_PX: 26, BLOCK_HEIGHT: 40, REACH_PX: 210, BEHIND_PX: 20, SEAT_PX: 9, PERCH_BLINK_MS: 1700, BLINK_MS: 140,
        FLIGHT: { STAGGER_MS: 70, MS: 1300, SPEED: 330, RISE_PX: 70, SWERVE_PX: 50, FLAP_HZ: 8 },
        MEOW_WAVE: { MS: 450, ARCS: 3, SPACING_PX: 9, RADIUS_PX: 10 }
    },
    CRACK: { DEPTH: 40 },       // across the whole tunnel: jump it or fall in; clearable even mid-stumble (unit-tested)
    // A stalactite shakes SHAKE_MS (its shadow shows on the floor and grows from SHADOW_FROM), then falls from the ceiling
    // and lands just as a cat at full speed gets there (the trigger distance is derived). SIZE = its hitbox across and
    // along, LENGTH = how long it is drawn; its shards lie on the floor SHARDS_MS (harmless).
    STALACTITE: { SHAKE_MS: 600, FALL_GRAVITY: 1400, MAX_FALL_SPEED: 900, SIZE: 16, LENGTH: 26, SHADOW_FROM: 0.3, SHARDS_MS: 600 },
    VIEW: {
        HORIZON_Y: 40,          // screen y of the tunnel's vanishing point (far behind the cat)
        CAT_Y: 118,             // screen y of the cat's feet: in the upper half, so what comes up from below is seen early
        REACTION_S: 1.2,        // something ahead shows at the screen's bottom edge this long before the cat reaches it
        DRAW_BEHIND: 1600,      // how far behind the cat the tunnel is drawn, px (then it fades into the dark)
        CEILING_PX: 120,        // the tunnel's height (the eye is lower: CAT_Y - HORIZON_Y at the cat)
        STRIPE_PX: 48,          // floor bands stream away and show the speed
        FOG: 0.25               // the farthest band keeps this share of its colour (nearer ones fade less)
    },
    // The look (M13 step 5; art from tools/chase.mjs). Sprites stand on their bottom edge and are drawn at pixelScale()
    // of the perspective (SCALE_STEPS / MIN_SCALE as on the river); the run frames follow the distance run (STEP_PX).
    ART: {
        CAT: { key: 'chase-cat', url: 'assets/own/chase/cat.png', frameWidth: 24, frameHeight: 26, STEP_PX: 16,
            frames: { run: [0, 1], jump: 2, stumble: 3, hurt: 4, sneak: [5, 6], back: 7, slide: 8 } },
        // The bear (a scarred grizzly since 2026-12-18) is drawn DRAW_SCALE × the perspective's scale: at its usual gap
        // (BEAR.GAP_PX) that is 1:1, so it fills about half the tunnel's height behind the cat.
        BEAR: { key: 'chase-bear', url: 'assets/own/chase/bear.png', frameWidth: 80, frameHeight: 64, STEP_PX: 26, DRAW_SCALE: 4 / 3,
            frames: { run: [0, 1], roar: 2, sleep: 3, awake: 4, slide: 5 } },
        BOULDER: { key: 'chase-boulder', url: 'assets/own/chase/boulder.png' },
        PEBBLES: { key: 'chase-pebbles', url: 'assets/own/chase/pebbles.png' },
        // Roots of two looks (the route's `look`, default arches): gnarled arches, a mossy root with glowing mushrooms.
        ROOT: { arches: { key: 'chase-root', url: 'assets/own/chase/root.png' }, moss: { key: 'chase-root-moss', url: 'assets/own/chase/root-moss.png' } },
        CRYSTAL: { key: 'chase-crystal', url: 'assets/own/chase/crystal.png', frameWidth: 14, frameHeight: 28, frames: { dim: 0, lit: 1, hues: [0, 2, 3] } },
        // The living cave (step 9): decoration along the walls and the bats (hanging, wings up, wings down).
        STALAGMITE: { key: 'chase-stalagmite', url: 'assets/own/chase/stalagmite.png' },
        COLUMN: { key: 'chase-column', url: 'assets/own/chase/column.png' },
        DRIPS: { key: 'chase-drips', url: 'assets/own/chase/drips.png' },
        RUBBLE: { key: 'chase-rubble', url: 'assets/own/chase/rubble.png' },
        BAT: { key: 'chase-bat', url: 'assets/own/chase/bat.png', frameWidth: 20, frameHeight: 14, frames: { hang: 0, fly: [1, 2], perch: [3, 4] } },
        // The cave-in (step 12): a chunk of the ceiling.
        ROCK: { key: 'chase-rock', url: 'assets/own/chase/rock.png' },
        SCALE_STEPS: 8,
        MIN_SCALE: 1 / 16
    },
    LOOK: {
        FLOOR: [0x2e2c40, 0x353349] as const, WALL: [0x252338, 0x2b2940, 0x221f33] as const, CEILING: 0x18162a,
        SPECK: 0x4c4a66, SPECKS: 3,                 // little stones on each floor band
        GOAL: 0x5c6488,                             // the rock past the chasm at the route's end, lit by the moon (M13 step 10)
        CRACK: 0x040308, CRACK_RIM: 0x5a5874, CRACK_RIM_PX: 3,
        SHADOW: 0x000000, SHADOW_ALPHA: 0.35, DROP_SHADOW_ALPHA: 0.5, SHAKE_PX: 2,
        BEAR_SHADOW_PX: 80, HURT_TINT: 0xff8070,
        // Glowing crystals line the walls (a slot every CRYSTAL_EVERY px on each side, CRYSTAL_SHARE of them filled), each
        // with a blue pool of light on the floor; a checkpoint has a big one on each side that lights up once passed.
        CRYSTAL_EVERY: 90, CRYSTAL_SHARE: 0.5, CRYSTAL_POOL: 48, CRYSTAL_INSET: 7, CRYSTAL_SCALE: 0.6, CHECKPOINT_SCALE: 1.3,
        GLOW: 0x5a7cff, GLOW_ALPHA: 0.14, GLOW_LIT: 0x8ef0ff, GLOW_LIT_ALPHA: 0.28, GLOW_PX: 28,
        // Moonlight from the cave mouth (toward the eye) over the last stretch: colours lean to COLOR, up to MAX.
        MOON: { FROM: 0.75, COLOR: 0xb8c6ff, MAX: 0.22 }
    },
    // The living cave (M13 step 9, src/core/cave.ts): everything here is looks only, deterministic (hashed slots), and
    // stays by the walls or overhead, never where it could pass for an obstacle.
    CAVE: {
        // The walls go straight up to FROM of the tunnel's height (the cat's room), then lean in by up to BULGE_PX, the
        // lean changing smoothly every STEP_PX along; darker layers of rock run along them at AT of the height.
        // The upper, leaning part faces down and keeps UPPER_SHADE of the wall's colour; the wall's colour drifts between
        // CHASE.LOOK.WALL's first two along the tunnel (a new mix every STEP_PX). The floor darkens EDGE_PX along each wall.
        WALL: { FROM: 0.45, BULGE_PX: 22, STEP_PX: 120, UPPER_SHADE: 0.75, EDGE_PX: 10, EDGE_ALPHA: 0.35 },
        // Each layer THICK_PX thick, wavering up and down by up to WOBBLE_PX along the tunnel.
        STRATA: { AT: [0.18, 0.34, 0.62, 0.84] as const, COLOR: 0x15131f, ALPHA: 0.55, THICK_PX: 2, WOBBLE_PX: 6 },
        // A slot every EVERY px on each side, SHARE of them filled, the kind picked by weight. Each stands INSET px in from
        // the wall line (mostly in the rock); little stalactites hang from the ceiling's edge (in from the leaning wall).
        DECOR: {
            EVERY: 70, SHARE: 0.6, POOL: 48,
            INSET: { stalagmite: 2, rubble: 6, column: 3, drips: 8 },
            KINDS: [{ kind: 'stalagmite', weight: 3 }, { kind: 'drips', weight: 3 }, { kind: 'rubble', weight: 2 }, { kind: 'column', weight: 1 }] as const
        },
        // Wall crystals in stretches of STRETCH_PX: each stretch fills one of SHARES of its slots (dark ones, bright ones);
        // each crystal one of the colours (CHASE.ART.CRYSTAL.frames.hues, GLOWS their pools of light), MIN..MAX its scale.
        CRYSTAL: { STRETCH_PX: 520, SHARES: [0.12, 0.4, 0.75] as const, GLOWS: [0x5a7cff, 0xa05aff, 0x3ad8b0] as const, MIN: 0.4, MAX: 0.85 },
        // Puddles toward the walls: a dark pool with a shine of the crystals' light.
        PUDDLE: { EVERY: 140, SHARE: 0.4, INSET: 4, WIDTH: { min: 16, max: 38 }, COLOR: 0x18203a, SHINE: 0x8ea8e8, SHINE_ALPHA: 0.45 },
        // Drops of water from the ceiling: one every PERIOD_MS from SHARE of the slots, falling FALL_MS, a ripple RIPPLE_MS
        // out to RIPPLE_PX; heard when it lands within HEAR_PX of the cat.
        DROP: { EVERY: 120, SHARE: 0.45, PERIOD_MS: 2600, FALL_MS: 450, RIPPLE_MS: 550, RIPPLE_PX: 14, SIZE_PX: 2, COLOR: 0xa8c4ff, HEAR_PX: 240 },
        // Darker toward the screen's edges: from INNER of the way out to the corners, up to ALPHA. Over every sprite.
        VIGNETTE: { key: 'chase-vignette', INNER: 0.45, ALPHA: 0.7, DEPTH: 1e6 },
        // Bats hang under the ceiling (a slot every EVERY px, SHARE of them); one takes off as the cat runs under it and
        // flies on toward the eye, overtaking the cat (src/core/cave.ts CaveBat). In the den, COUNT of them hang over the
        // sleeping bear between Z_FROM and Z_TO and the roar sends them off. POOL sprites for every bat on screen.
        BATS: {
            EVERY: 230, SHARE: 0.55, POOL: 28, DRAW_SCALE: 1,
            FLIGHT: { TRIGGER_PX: 10, SPEED: 360, DROP_PX: 80, DROP_S: 0.6, SWERVE_PX_S: 90, FLAP_HZ: 7, FLAP_PX: 3, GONE_PX: 420 },
            DEN: { COUNT: 7, Z_FROM: -200, Z_TO: -70, SPREAD: 0.65 }
        },
        // Now and then (SHARE of the slots, one every EVERY px) a flock flies up the tunnel away from the eye, over the cat
        // and the bear, starting just below the screen's bottom edge.
        FLOCK: { EVERY: 700, SHARE: 0.6, SIZE: 5, SPEED: 240, SPREAD_X: 34, SPREAD_H: 12, HEIGHT: 74, TRAIL_PX: 70, FLAP_HZ: 7, GONE_PX: 900 }
    },
    // Deeper and faster (M13 step 12, src/core/descent.ts; where: the route's `descent` { slide, collapse }). The slide
    // into the depths: the floor breaks into a chute SLIDE.LENGTH_PX long and DROP_PX deep; the cat slides down it (no
    // jumping) gathering speed to PEAK, then eases to MID over RUNOUT_PX while the floor sinks SLOPE px per px. The cave-in:
    // the ceiling comes down behind the cat, the speed eases on to FAST over RAMP_PX. tools/bear-route.mjs keeps a copy of
    // these numbers (it lays the route out in time); a unit test checks the two agree.
    // The view: its distance eases toward the one that keeps VIEW.REACTION_S at the speed now (CAM_FOLLOW a second), the
    // floor's height it looks from follows the cat's floor (LEVEL_FOLLOW a second), so the cat drops away down the chute and
    // the view catches up. LIP_PX: the broken edge at the chute's top; CHUTE: its wet floor (bands, STREAKS lines of shine).
    DESCENT: {
        SLIDE: { LENGTH_PX: 560, DROP_PX: 150, PEAK: 380 },
        RUNOUT_PX: 900,
        MID: 250,
        SLOPE: 0.03,
        RAMP_PX: 1200,
        FAST: 300,
        CAM_FOLLOW: 2,
        LEVEL_FOLLOW: 4,
        // Shakes move the view (the tunnel and everything in it, never the HUD), PX at most, easing out over MS; the whole
        // way down the chute it shakes SLIDE_SHAKE_PX. (A camera shake this strong would show the screen's edge.)
        SLIDE_SHAKE_PX: 2,
        BOTTOM_SHAKE: { MS: 300, PX: 4 },
        LOOK: { LIP: 0x6a6886, LIP_PX: 4, CHUTE: [0x2a3550, 0x30405c] as const, STREAK: 0x6e86a8, STREAKS: 3, STREAK_ALPHA: 0.35, STREAK_PX: 2 },
        // The cave-in: the camera shakes hard, the bear roars (ROAR_MS on its roar frame), the rocks come down behind the cat
        // (src/core/descent.ts rocksOf(): looks only) with a thud when one lands within HEAR_PX of the cat; DUST = the puff.
        COLLAPSE: { SHAKE: { MS: 1500, PX: 9 }, ROAR_MS: 900, HEAR_PX: 480 },
        ROCKS: {
            BURST: 12, BURST_PX: 240, BURST_MS: 1000,
            EVERY: 110, SHARE: 0.55, BEHIND_MIN: 50, BEHIND_MAX: 420, STOP_PX: 1400,
            SPREAD: 0.85, SIZE_MIN: 0.7, SIZE_MAX: 1.5, GRAVITY: 900, DUST_MS: 650,
            POOL: 24
        },
        DUST: { COLOR: 0x8a8498, ALPHA: 0.55, PX: 34, PUFFS: 3 }
    },
    // The end of the run (M13 step 10, src/core/finale.ts): a chasm across the tunnel at the route's end (CHASM_PX long,
    // a hop at full speed carries the cat ~100 px), LIP_PX of rock, the cave mouth. In the last hop's length before the
    // edge a jump that would come down in the chasm waits until it clears it by LAND_MARGIN_PX; a cat still on the floor
    // TAKEOFF_PX before the edge jumps by itself. The eye stops EYE_STOP_PX before the mouth (seen from outside), the bear
    // BEAR_STOP_PX before the edge (and roars, the camera shakes); OUT_PX past the mouth the cat is out of sight, and
    // HOLD_MS later the results.
    FINALE: {
        CHASM_PX: 56, LIP_PX: 30, LAND_MARGIN_PX: 16, TAKEOFF_PX: 8, EYE_STOP_PX: 120, BEAR_STOP_PX: 16, OUT_PX: 140, HOLD_MS: 1000,
        ROAR_SHAKE: { MS: 600, INTENSITY: 0.01 },
        // The look: the chasm's near wall going down FACE_PX into the dark; the cliff around the mouth, its opening an
        // arch ARCH_H high (a superellipse of ARCH_POW, ARCH_POINTS points, ragged by ARCH_JAG_PX), layers of rock every
        // STRATA_PX; vines hanging from the arch; the moonlit ground outside (OUT_W px to each side) with tufts of grass.
        LOOK: {
            // The chasm's walls darken in FACE_SLICES steps from FACE to VOID; outside (cliff, ground) the moon lights
            // OUTSIDE_MOON of the colours (inside the tunnel only CHASE.LOOK.MOON.MAX).
            FACE_PX: 34, FACE_SLICES: 4, FACE: 0x24223a, VOID: 0x020104, OUTSIDE_MOON: 0.3, SHAKE_PAD_PX: 24,
            ARCH_H: 90, ARCH_POW: 2.6, ARCH_POINTS: 18, ARCH_JAG_PX: 5, CLIFF: 0x34344c, STRATA_PX: 22, STRATA: 0x1e1e30,
            VINE: 0x2f5a3c, LEAF: 0x4a7a4e, LEAF_EVERY_PX: 4, VINES: [{ x: -0.55, len: 26 }, { x: -0.2, len: 14 }, { x: 0.3, len: 22 }, { x: 0.65, len: 12 }] as const,
            OUT_W: 700, GROUND: 0x18281e, TUFT: 0x34553a, TUFTS: 90
        }
    }
} as const;

/**
 * The boat ride (M6, src/scenes/River.ts). Seen from behind and above the cat: the river runs to the horizon and things
 * grow as they come closer (projection in src/core/river.ts). Positions on the river: `x` across (0 = the middle, px at
 * the boat's distance), `z` along it (px from the start). Designer-facing feel; physics derived in src/core/river.ts.
 */
export const RIVER = {
    HORIZON_Y: 78,              // screen y of the horizon (the river's vanishing point)
    BOAT_Y: 246,                // screen y of the boat's waterline
    CAM_DIST: 140,              // px from the eye to the boat along the river: smaller = stronger perspective
    DRAW_DISTANCE: 2600,        // how far ahead the river is drawn, px
    WIDTH: 280,                 // the river's width, px (at the boat's distance)
    SPEED: 120,                 // the boat drifts forward, px/s
    STEER: { MAX_SPEED: 160, ACCEL_TIME: 0.16, DECEL_TIME: 0.24 },    // px/s across; s to full speed / to a stop
    HOP: { HEIGHT_PX: 26, TIME_TO_APEX: 0.3, FALL_MULT: 1.5 },        // the boat's hop over a log
    BOAT: { WIDTH: 44, HEIGHT: 12, LENGTH: 24 },    // its hull at scale 1; WIDTH across and LENGTH along = its hitbox
    BOAT_LEAN_SPEED: 50,        // steering faster than this (px/s) leans the boat and the cat into the turn
    STRIPE_PX: 48,              // length of a water / bank stripe: they stream past and show the speed
    // Things on the river (route JSON). Sizes at scale 1: across (a rock's WIDTH; a log's width comes from the route),
    // along the river (DEPTH) and up (HEIGHT: a hop clears what is lower than the boat's height off the water).
    ROCK: { WIDTH: 30, DEPTH: 16, HEIGHT: 40 },
    LOG: { DEPTH: 10, HEIGHT: 8 },
    BUOY: { WIDTH: 6 },
    // Feathers floating on the water: the pickup box (across, along), how high they float, their bob, and the pop when
    // picked up (rising and fading). 2026-12-23: 2 px more on each side (was 18 × 18), as every feather got.
    FEATHER: { WIDTH: 22, DEPTH: 22, FLOAT_PX: 4, BOB_PX: 2, BOB_MS: 900, POP_MS: 380, POP_RISE_PX: 20 },
    // The beaver (route thing `beaver`: x = the middle of its swim, z, optional span): swims back and forth across at
    // SPEED; its box like a log's (a hop clears it). A meow (X) reaches MEOW_RANGE px ahead: it dives for DIVE_MS
    // (bubbles for the last WARN_MS) and comes up where it went down. FRAME_MS: its paddling.
    // DRAW_SCALE: drawn bigger than its art (playtest 2026-11-25: it was seen too late); its box grows with it.
    BEAVER: { SPEED: 73, DIVE_MS: 3200, WARN_MS: 700, WIDTH: 38, DEPTH: 18, HEIGHT: 10, SPAN: 220, FRAME_MS: 220, SPLASH_MS: 300, DRAW_SCALE: 1.6 },
    // Currents and whirlpools: a current pushes CURRENT px/s across (steering, MAX_SPEED, can hold against it); a
    // whirlpool pulls toward its eye (WHIRL_PULL px/s at the eye, less at the rim) and its eye (WHIRL_EYE px) is a crash.
    // Playtest 2026-11-25: whirlpools were too easy to avoid → a stronger pull from farther away (still below steering).
    FLOW: { CURRENT: 85, WHIRL_PULL: 150, WHIRL_RADIUS: 105, WHIRL_EYE: 14, STREAK_MS: 900, STREAKS: 7, WHIRL_TURN_MS: 1600, RINGS: 3 },
    // The start (playtest 2026-11-25): the boat is moored to a post by the jetty at the lake; after WAIT_MS the rope
    // snaps and the boat gathers speed over EASE_MS (no steering until it snaps). POST: where the post stands (x across,
    // z along), BOAT_X: where the boat starts across; JETTY: the jetty on the bank beside it.
    CAST_OFF: { WAIT_MS: 1300, EASE_MS: 1400, RECOIL_MS: 350, POST: { x: -80, z: 26 }, BOAT_X: -30, JETTY: { x: -215, z: 40 }, ROPE: 0xcfc4a4 },
    // The boat's lantern flickers like a flame (playtest 2026-11-25): a new brightness every FLICKER_MS, between MIN
    // and 1, with a soft glow of GLOW_PX around it. AT: the lantern's centre from the boat's waterline point (frame 0).
    // FIREFLY_DY: the firefly of the deep woods sits this far above the flame (M14 step 11).
    LANTERN: { FLICKER_MS: 80, MIN: 0.45, GLOW_PX: 10, AT: { x: 16, y: -31 }, CORE: { w: 3, h: 4 }, FIREFLY_DY: 3, COLORS: [0xffd27a, 0xffe9a8, 0xffb35a] as const },
    // Animals on the banks (decoration, route things `shore`; src/core/shore.ts). A hedgehog trots out to the water,
    // sniffs it (the first CURL_AT of its stay), curls up, and rolls back into the forest. It sets off TRIGGER_S seconds
    // of the ride before the boat gets there (so below the waterfall too it is at the water as the boat passes).
    SHORE: {
        HEDGEHOG: { TRIGGER_S: 3.3, FAR: 70, NEAR: 4, SPEED: 62, ACT_MS: 1700, LEAVE_SPEED: 90, CURL_AT: 0.55, ROLL_DEG_PER_PX: 9, SCALE: 1.8, FRAME_MS: 140 },
        // A beaver waddles out, sits up gnawing a branch, then leaps into the water (LEAVE_TO below 0) with a splash.
        BEAVER: { TRIGGER_S: 3.3, FAR: 60, NEAR: 4, SPEED: 48, ACT_MS: 1800, LEAVE_SPEED: 80, LEAVE_TO: -40, JUMP_PX: 12, SCALE: 1.6, FRAME_MS: 170, GNAW_MS: 160 },
        // A deer comes down to the water from deeper in the forest, drinks, and bounds away.
        DEER: { TRIGGER_S: 3.6, FAR: 110, NEAR: 6, SPEED: 80, ACT_MS: 2000, LEAVE_SPEED: 150, BOUND_PX: 7, SCALE: 1.5, FRAME_MS: 120 }
    },
    // The owl on its stump (route thing `owl`): OFFSET px from the water's edge; it turns its head toward the river while
    // the boat is within NEAR px of it, hoots once when the boat is HOOT_AT px away (the hoot frame for HOOT_MS) and
    // blinks now and then.
    OWL: { OFFSET: 18, SCALE: 1.5, NEAR: 170, BEHIND: 60, HOOT_AT: 320, HOOT_MS: 800, BLINK_EVERY_MS: 2600, BLINK_MS: 160 },
    // Fireflies over the banks: one may hover at each slot (EVERY_PX along each bank), CHANCE of it, QUIET_CHANCE where no
    // rock, log, whirlpool or beaver is within QUIET_PX; they drift and blink, each on its own rhythm.
    FIREFLIES: { EVERY_PX: 34, CHANCE: 0.3, QUIET_CHANCE: 0.75, QUIET_PX: 220, ACROSS: [-20, 90], HEIGHT: [6, 46], DRIFT_PX: 7,
        DRIFT_MS: 1500, BLINK_MS: 1700, COLOR: 0xeaff8a, GLOW: 0xd8ff6a, GLOW_PX: 7, GLOW_ALPHA: 0.4, DOT_PX: 2.4 },
    // The big cat (yarn ball): the boat with the cat drawn this much bigger.
    BIG_SCALE: 1.18,
    MEOW_RANGE: 320,
    MEOW_BEHIND: 20,
    MEOW_WAVE: { MS: 450, ARCS: 3, SPACING_PX: 9, RADIUS_PX: 10 },
    // The waterfall (route `falls`: z, drop): the boat goes over it in FALL_MS (no steering, nothing hurts), the camera
    // follows its level with a lag (CAM_FOLLOW per s), a shake on the plunge, then SPEED_BELOW× faster to the landing.
    // The brink has a line of foam, the foot of it foam and mist puffs rising.
    FALLS: { FALL_MS: 650, SPEED_BELOW: 1.5, CAM_FOLLOW: 5, SHAKE_MS: 260, SHAKE: 0.012, FOAM: 0xd8e0ff, MIST: 0xc4ccf4, MIST_PUFFS: 16, MIST_RISE_PX: 80, MIST_MS: 1800,
        SPLASH: { MS: 520, DROPS: 18, HEIGHT_PX: 34, SPREAD_PX: 46 } },
    // A crash: the boat stops and sinks a little for CRASH_MS, then comes back at the last buoy, untouchable a while.
    CRASH_MS: 1000,
    INVULNERABLE_MS: 1600,
    BLINK_MS: 100,
    SINK_PX: 8,
    // Pixel art keeps its pixels square-ish: scales below 1 snap to 1/SCALE_STEPS, above 1 to halves.
    SCALE_STEPS: 8,
    MIN_SCALE: 1 / 16,
    // Trees, bushes and reeds along both banks: one every BANK_EVERY_PX on each side, picked and placed by a hash of
    // its index (the same every ride). Distance from the water's edge per kind, px at scale 1.
    // The strip by the water keeps reeds and bushes (and a lone tree now and then), so the shore animals can be seen.
    BANK_EVERY_PX: 70,
    BANK_DECOR: [
        { key: 'river-reeds', share: 0.45, near: 2, far: 14 },
        { key: 'river-bush', share: 0.4, near: 6, far: 26 },
        { key: 'river-round-tree', share: 0.15, near: 20, far: 30 }
    ],
    // Behind the strip, the forest (playtest 2026-11-25: denser): rows of trees, one every EVERY_PX along each row
    // (some skipped), `offset` px from the water's edge (± jitter), drawn `scale` × their art (bigger farther out).
    FOREST: {
        EVERY_PX: 46,
        ROWS: [
            { offset: 52, jitter: 12, scale: 1, skip: 0.2 },
            { offset: 96, jitter: 16, scale: 1.15, skip: 0.12 },
            { offset: 148, jitter: 20, scale: 1.3, skip: 0.05 }
        ],
        KINDS: [
            { key: 'river-pine', share: 0.55, near: 0, far: 0 },
            { key: 'river-round-tree', share: 0.45, near: 0, far: 0 }
        ]
    },
    BANK_POOL: 520,             // images kept for the banks and the forest (enough for DRAW_DISTANCE)
    // The moon's reflection: a broken column of light on the water under the moon of the sky (x on screen).
    MOON_X: 266,
    // Kept faint (playtest 2026-11-25: a bright column was distracting): a few short glints, strongest far away, fading
    // toward the boat, flickering slowly in time rather than with the stripes.
    MOON_REFLECTION: { GLINTS: 16, REACH: 0.75, ALPHA_FAR: 0.3, ALPHA_NEAR: 0.06, MAX_WIDTH: 5, FLICKER_MS: 380 },
    // The night sky: the dusk sky of level 3 (480×272) with its far treeline (row TREELINE_Y) on the horizon, shifted
    // sideways so its moon (column MOON_COL) stands above MOON_X.
    SKY: { KEY: 'dusk-sky', TREELINE_Y: 162, MOON_COL: 150 },
    ART: {
        BOAT: { key: 'river-boat', url: 'assets/own/river/boat.png', frameWidth: 52, frameHeight: 40, waterline: 36 },
        ROCK: { key: 'river-rock', url: 'assets/own/river/rock.png', waterline: 25 },
        LOG_MIDDLE: { key: 'river-log-middle', url: 'assets/own/river/log-middle.png', waterline: 11 },
        LOG_END: { key: 'river-log-end', url: 'assets/own/river/log-end.png' },
        BUOY: { key: 'river-buoy', url: 'assets/own/river/buoy.png', frameWidth: 12, frameHeight: 32, waterline: 30 },
        JETTY: { key: 'river-jetty', url: 'assets/own/river/jetty.png', waterline: 42 },
        SHORE_BEAVER: { key: 'river-shore-beaver', url: 'assets/own/river/shore-beaver.png', frameWidth: 30, frameHeight: 20, frames: { walk: [0, 1], gnaw: [2, 3], jump: 4 } },
        DEER: { key: 'river-deer', url: 'assets/own/river/deer.png', frameWidth: 36, frameHeight: 32, frames: { walk: [0, 1], drink: 2, leap: 3 } },
        OWL: { key: 'river-owl', url: 'assets/own/river/owl.png', frameWidth: 26, frameHeight: 44, frames: { front: 0, left: 1, right: 2, blink: 3, hoot: 4 } },
        POST: { key: 'river-mooring-post', url: 'assets/own/river/mooring-post.png', waterline: 50, ropeY: 23 },
        BEAVER: { key: 'river-beaver', url: 'assets/own/river/beaver.png', frameWidth: 30, frameHeight: 16, waterline: 11, frames: { swim: [0, 1], dive: 2, bubbles: 3 } },
        DECOR: [
            { key: 'river-pine', url: 'assets/own/river/pine.png' },
            { key: 'river-round-tree', url: 'assets/own/river/round-tree.png' },
            { key: 'river-bush', url: 'assets/own/river/bush.png' },
            { key: 'river-reeds', url: 'assets/own/river/reeds.png' }
        ]
    },
    COLORS: {
        WATER: [0x232a58, 0x262e60] as const,
        BANK: [0x172624, 0x1a2b28] as const,
        EDGE: 0x8a98d0,         // the water's edge (foam)
        RIPPLE: 0x5562a0,
        MOON: 0xe8e2bc,
        SHORE: 0x223a30,
        SHADOW: 0x0b0d1e,
        CRASH: 0xff6a5a,
        STREAK: 0x8a98d0,       // a current's streaks
        WHIRL: 0x9aa6e0,        // a whirlpool's rings
        WHIRL_EYE: 0x12142e
    }
} as const;


// The cave's way out (src/entities/CaveExit.ts, art from tools/exit.mjs): fireflies drift in the moonlight in front of
// the opening. AREA is measured from the exit's bottom-right corner (px to the left / up).
export const EXIT = {
    FIREFLY_EVERY_MS: 420,
    LIFESPAN: { min: 2200, max: 3400 },
    SPEED_X: { min: -8, max: 6 },
    SPEED_Y: { min: -10, max: 3 },
    TINT: [0xf4ff9c, 0xd8ff6a, 0xfff6c0],
    AREA: { LEFT: 92, RIGHT: 30, TOP: 80, BOTTOM: 6 }
} as const;

// Checkpoints: the campfire stands where the Tiled rectangle's bottom is, but the trigger reaches far above it (and a
// little to the sides), so jumping over a campfire still lights it.
export const CHECKPOINT = {
    TRIGGER_TILES: 10,          // trigger height above the campfire's base (clamped to the level top)
    PAD_X: 4                    // px added on each side
} as const;

export const HAZARD = {
    FALL_MARGIN: 16,            // px below the level bottom before a fall counts as death
    SPIKE_INSET_TOP: 8,         // forgiving hitbox: only the lower half of a spike tile hurts
    SPIKE_INSET_X: 2
} as const;

// Collectible ("coin" in code, a feather on screen). A Tiled point of type "feather"; its int property "value" is
// 1 (blue), 5 (silver) or 10 (gold). Every LIFE_EVERY points give an extra life (up to LIVES.MAX), also on top of the start.
export const COIN = {
    HITBOX: 14,             // px, square, centred on the Tiled point (2026-12-23: was 10; now as wide as the feather's art)
    VALUE_PROPERTY: 'value',
    LIFE_EVERY: 50,         // level 1 holds 126 points, so a careful run earns two extra lives
    BOB_PX: 2,              // the feather floats up and down a little (look only; the body stays put)
    BOB_MS: 900
} as const;

export type FeatherKind = 'normal' | 'silver' | 'gold';
/** Feather looks by value. */
export const FEATHERS: Record<FeatherKind, { value: number; key: string; url: string; anim: string }> = {
    normal: { value: 1, key: 'feather-normal', url: 'assets/own/feather-normal.png', anim: 'feather-normal-glint' },
    silver: { value: 5, key: 'feather-silver', url: 'assets/own/feather-silver.png', anim: 'feather-silver-glint' },
    gold: { value: 10, key: 'feather-gold', url: 'assets/own/feather-gold.png', anim: 'feather-gold-glint' }
};
export const featherKind = (value: number): FeatherKind => value >= FEATHERS.gold.value ? 'gold' : value >= FEATHERS.silver.value ? 'silver' : 'normal';
export const FEATHER_SHEET = { frameWidth: 14, frameHeight: 16, frames: 4, frameRate: 8, glintEveryMs: 1400 };

export const HUD = {
    MARGIN: 8,
    ICON_GAP: 2,
    // Loaded in Preload (ASSETS.FONT, ASSETS.DIGITS): the digits come from our own font (Pixelify draws 5 like S, 0 like
    // O), every other character from Pixelify Sans.
    FONT_FAMILY: 'LostCatDigits, PixelifySans',
    FONT_SIZE: '16px',
    // Phaser sizes text from this string; include Slovak capitals with carons or their marks get clipped.
    TEXT_METRICS: '|MÉqgyČŠŽĽŤĎŇ',
    TEXT_COLOR: '#ffffff',
    TEXT_STROKE: '#000000',
    TEXT_STROKE_WIDTH: 2,
    // Meow readiness under the cherries: label dims and a bar refills during the cooldown.
    get MEOW_LABEL () { return texts().hud.MEOW_LABEL; },
    get MEOW_LABEL_TOUCH () { return texts().hud.MEOW_LABEL_TOUCH; },     // on a touch screen there is no X key
    MEOW_BAR: { WIDTH: 40, HEIGHT: 2, GAP: 2, COLOR: 0xffffff, COOLING_ALPHA: 0.4 },
    // Lives in the top-right corner: one cat head per life. A lost head pops and fades out, a gained one pops in.
    LIVES_GAP: 2,
    LIVES_POP: { SCALE: 1.6, MS: 260 },
    // Story's endless lives (2026-12-23): one cat head and this sign left of it (Pixelify has ∞; the results show it too).
    LIVES_ENDLESS: '∞',
    LIVES_ENDLESS_GAP: 3
} as const;

/**
 * Dev-only tools for tuning the levels (2026-12-09; never in the production build): a level is talked about in sections
 * (src/core/sections.ts: A = start → first checkpoint, B = → second, …) and tile columns, e.g. "L1-C st. 152".
 * `?play=<id>&at=C` starts at section C's checkpoint; G (or `?grid`) shows the overlay (src/scenes/DevOverlay.ts): the
 * section and the cat's column / row, a column ruler, the section borders, the tile under the mouse and the level's time
 * (game time, as on the results screen; after the level, its final time). The labels are
 * for the developer, in Slovak shorthand (st. = stĺpec, r. = riadok), not player texts.
 */
export const DEV_TOOLS = {
    AT_PARAM: 'at',
    // `?badges=all` (2026-12-20): every badge earned (saved, without popups), so every reward cat can be worn. Stays
    // saved after the parameter is gone; Settings → clear progress takes it back.
    BADGES_PARAM: 'badges',
    BADGES_ALL: 'all',
    GRID_PARAM: 'grid',
    TOGGLE_KEY: 'G',
    // Not the game's font: in Pixelify a capital C reads as 0, and the section letters must not be mistaken.
    FONT_FAMILY: 'Consolas, "DejaVu Sans Mono", monospace',
    FONT_SIZE: '9px',
    LABEL_FONT_SIZE: '12px',
    TEXT: { COL: 'st.', ROW: 'r.', ALONG: 'z', TIME: 'čas' },
    COLOR: '#ffffff',
    STROKE: '#000000',
    STROKE_WIDTH: 2,
    MARGIN: 4,
    RULER: { HEIGHT: 12, BACK: 0x000000, BACK_ALPHA: 0.55, TICK: 0xffffff, TICK_ALPHA: 0.5, TICK_PX: 3, MAJOR_PX: 6, NUMBER_EVERY: 5 },
    GRID: { COLOR: 0xffffff, ALPHA: 0.08 },
    BORDER: { COLOR: 0xffd040, ALPHA: 0.9, DASH_PX: 4, GAP_PX: 3, LETTER_COLOR: '#ffd040', LETTER_Y: 32, LETTER_DX: 3 },     // the letter under the HUD
    CURSOR: { COLOR: 0xffd040, ALPHA: 0.9 },
    // The sled ride's ground surface (M16 step 2, src/core/slope.ts): a line sampled every STEP_PX across the view.
    SURFACE: { COLOR: 0xff5ad0, ALPHA: 0.95, STEP_PX: 4 },
    LABEL: { BACK: 0x000000, BACK_ALPHA: 0.6, PAD_X: 4, PAD_Y: 1 }
} as const;

// "Level complete" screen. UI text is Slovak, like the rest of the project.
export const RESULTS = {
    INPUT_DELAY_MS: 600,        // ignore confirm briefly so a held key doesn't skip the screen
    FADE_MS: 250,               // fade out before the next level starts
    OVERLAY_COLOR: 0x0d1410,
    TITLE_SIZE: '32px',
    LINE_SIZE: '24px',          // Pixelify Sans shows carons on capitals (Č, Š…) only from 24px up
    HINT_SIZE: '16px',          // lowercase-only hint line
    LINE_SPACING: 24,
    TITLE_Y: 40,
    LINES_Y: 84,                // first result line; hints follow the lines
    HINT_GAP: 12,
    // On a touch screen (M19 step 5): two buttons, at cx ± BUTTONS_DX (toward the thumbs): again on the left, on (or a new
    // game) on the right; no "title" (pressed by mistake it ended the run: the pause in the next level leads there).
    // Game over the same: the title on the left, try again on the right.
    BUTTONS_DX: 150,
    BUTTONS_MARGIN: 24,         // a long label ("Skúsiť znova") moves its button in, to keep this far from the edge
    /** The texts in the language in force (src/config/texts.ts). */
    get TEXT () { return texts().results; }
} as const;

// "Game over" screen after the last life; same look as the results.
export const GAME_OVER = {
    INPUT_DELAY_MS: 900,        // the jingle plays first, and a key mashed while dying must not skip it
    TITLE_SIZE: '32px',
    LINE_SIZE: '16px',
    /** The texts in the language in force (src/config/texts.ts). */
    get TEXT () { return texts().gameOver; }
} as const;

// Pause overlay over the frozen level (2026-12-12: a menu — Resume, Controls, Settings, Title screen; src/scenes/Pause.ts,
// `PauseMenu` in src/core/menu.ts). Controls and Settings are the title's screens (src/systems/MenuScreens.ts).
export const PAUSE = {
    OVERLAY_COLOR: 0x0d1410,
    OVERLAY_ALPHA: 0.6,
    TITLE_SIZE: '32px',
    LINE_SIZE: '16px',
    ITEM_SIZE: '24px',
    // With keys: the name, the items (the chosen one with the blinking cat head), the hints under them. Five items since
    // 2026-12-22 (the level again): from 100, 28 apart (four) to 92, 27 apart.
    MENU: { TITLE_Y: 52, ITEM_Y: 92, ITEM_GAP: 27, HINT_Y: 226, KEYS_Y: 248, TAP_W: 240, TAP_H: 26 },
    // On a touch screen: the name, then one button per item (five: from 40 / 90 / 48 apart, the last one under the screen).
    BUTTONS: { TITLE_Y: 30, FIRST_Y: 72, STEP: 43 },
    // "Start the level again?" (2026-12-22): the question, a line on what it means, Yes left and No right of the centre.
    ASK: { Y: 96, DETAIL_Y: 124, ANSWERS_Y: 164, ANSWER_DX: 64 },
    // Controls and Settings: the title's panel, its "back" moved left of the touch pause button (top right, still shown).
    SCREEN: { TOP: 4, BOTTOM: 268, WIDTH: 456, HEADING_Y: 8, BACK_INSET: 40, BACK_Y: 14 },
    // The pause's Settings rows (`PAUSE_SETTINGS_ROWS`), at the title's x positions (`TITLE.SETTINGS`), as a list as the
    // title's (FIRST_Y, STEP, SHOWN at a time, scroll arrows at ARROW_X: M19); NOTE_Y: the line "counts from a new game …"
    // while the difficulty is chosen (2026-12-18).
    SETTINGS: { FIRST_Y: 52, STEP: 22, SHOWN: 8, ARROW_X: 440, NOTE_Y: 228, HINT_Y: 250 },
    /** The texts in the language in force (src/config/texts.ts). */
    get TEXT () { return texts().pause; }
} as const;

// Title screen. Lines starting with a lowercase letter on purpose: carons on 16px capitals read as dots.
export const TITLE = {
    INPUT_DELAY_MS: 300,
    FADE_MS: 250,               // fade out of the title, fade into the level
    DRIFT_SPEED: 40,            // px/s of virtual camera scroll; the parallax layers follow with their factors
    PROMPT_BLINK_MS: 550,       // the pointer at the chosen menu item blinks
    LINE_SIZE: '16px',
    ITEM_SIZE: '24px',
    LINE_GAP: 2,                // extra px between lines on the Controls screen
    // The logo (2026-12-15) in place of the name: the letters of the language in force (ASSETS.LOGO, tools/logo.mjs)
    // centred on the screen, its top TOP px down (the bird sitting on it reaches higher: its top stays at BIRD_TOP or
    // lower), the cat and the bird on it at the spots logoArt.ts gives. They come alive on a loop of CYCLE_MS
    // (`logoPose()` in src/core/logo.ts): keys [ms, pose] (the bird's with a dy in px) — the cat blinks, the bird hops,
    // chirps, and the cat flicks its tail at the chirp.
    // The first title since the page loaded (2026-12-18): the bird is not there yet; DELAY_MS after the title shows it
    // flies in from FROM (px from its spot: off the screen, top left) along a curve lifting LIFT_PX, FLIGHT_MS long, and
    // lands; the loops start then (`logoArrival()`). A restarted title (a language switch, back from a level) has it sitting.
    LOGO: {
        TOP: 14, BIRD_TOP: 6,   // BIRD_TOP: room for the hop (a pixel of the frame and the key's dy)
        ARRIVAL: { DELAY_MS: 700, FLIGHT_MS: 1600, FROM: { DX: -260, DY: -34 }, LIFT_PX: 6 },
        CYCLE_MS: 9600,
        // The bird chirps, the cat flicks its tail and meows back; later the cat licks a paw while the bird hops again.
        CAT: [[0, 'sit'], [1200, 'blink'], [1330, 'sit'], [3760, 'tailOut'], [3880, 'tailUp'], [4000, 'tailOut'], [4120, 'sit'],
            [4400, 'meow'], [4950, 'sit'], [5300, 'blink'], [5430, 'sit'],
            [6600, 'lickA'], [6850, 'lickB'], [7100, 'lickA'], [7350, 'lickB'], [7600, 'lickA'], [7850, 'sit'],
            [8800, 'blink'], [8930, 'sit']] as readonly LogoKey<keyof typeof LOGO_ART.cat.frames>[],
        BIRD: [[0, 'sit'], [600, 'blink'], [720, 'sit'], [2200, 'crouch'], [2290, 'hop', -3], [2470, 'crouch'], [2560, 'sit'],
            [3300, 'chirp'], [3420, 'sit'], [3540, 'chirp'], [3660, 'sit'], [6000, 'blink'], [6120, 'sit'],
            [7300, 'crouch'], [7390, 'hop', -3], [7570, 'crouch'], [7660, 'sit'], [8200, 'blink'], [8320, 'sit']] as readonly LogoKey<'sit' | 'blink' | 'crouch' | 'hop' | 'chirp'>[]
    },
    // The main menu (M8): items centred under the logo; the level choice sits under Play. About since 2026-12-18.
    MENU: {
        // Badges (M18) between Settings and About: the rows under the level line 22 px apart (were 26).
        PLAY_Y: 114, LEVEL_Y: 136, CONTROLS_Y: 160, SETTINGS_Y: 182, BADGES_Y: 204, ABOUT_Y: 226,
        COLOR: '#ffffff', CHOSEN_COLOR: '#ffe27a', DIM_ALPHA: 0.75,
        POINTER_GAP: 10,        // px between the pointer (a cat head) and the chosen item
        TAP_W: 200, TAP_H: 22,  // tap zones over the items (the level line: its left and right halves choose)
        HINT_Y: 256,
        // On a touch screen (M19, 2026-12-21: "Hrať" took several tries on a Galaxy S24, its zone was 5.4 mm high and the
        // level line's halves right under it): Play a big button (≈ 8.3 mm on an S24), the level chosen by two arrow
        // buttons beside its line, the other four items in a 2 × 2 grid (≈ 6.8 mm high zones).
        TOUCH: {
            PLAY: { Y: 114, W: 200, H: 34 },
            LEVEL_Y: 146,
            ARROW: { DX: 124, W: 34, H: 26 },       // centres at cx ± DX
            GRID: { ROWS_Y: [182, 214], DX: 82, W: 156, H: 28 },    // columns at cx ± DX; Controls, Settings / Badges, About
            // The look (2026-12-21, the player chose "minimal" of four proposals — gold-edged panels, wooden signs, a
            // gold Play): almost the old menu. Play on a soft dark pill (corners RADIUS), the arrows on dark discs, the
            // four items plain text over zones as big as the buttons were, the chosen item gold and underlined.
            LOOK: { FILL: 0x0d1410, ALPHA: 0.45, RADIUS: 12, UNDERLINE: 0xffe27a, UNDERLINE_H: 2 }
        }
    },
    // Controls and Settings: a dark panel over the background (the name, the menu and the running cat step aside), the
    // screen's name on top, "back" at the top right.
    SCREEN: { TOP: 4, BOTTOM: 268, WIDTH: 456, HEADING_Y: 8, BODY_Y: 44, BACK_INSET: 12, BACK_Y: 14 },
    // The Controls screen: rows of keys in groups; beside the moves and abilities a small cat acts them out (on a loop,
    // timed in ms: a hop, a meow, a swipe).
    CONTROLS: {
        LABEL_X: 32, ICON_X: 52, TEXT_X: 76, LABEL_GAP: 6,
        HOP: { CYCLE_MS: 1100, AIR_MS: 650, HEIGHT_PX: 6 },
        POSE: { CYCLE_MS: 1500, SHOW_MS: 450 },     // meow and claw: the pose shows this long each cycle
        CLAW_DELAY_MS: 700                          // the claw a little after the meow, so they do not move together
    },
    // The Settings screen: two volume rows (a label, a bar of STEPS cells, the percentage), the touch controls, the
    // language, the difficulty (2026-12-18), the statistics (M17), Clear progress, Back; the question before clearing (Yes
    // on the left, No on the right) and a short "done" under the rows.
    SETTINGS: {
        LABEL_X: 112, BAR_X: 196, PERCENT_X: 352,
        VALUE_X: 290,           // the touch controls' mode, the language, the difficulty and the statistics, between arrows (right of their labels)
        // The rows (M19, 2026-12-21): a list from FIRST_Y, STEP apart, SHOWN at a time; more (a phone has the buttons' look
        // and the vibration too) scroll as the Badges screen's, the arrows at ARROW_X (right of the values).
        FIRST_Y: 52, STEP: 22, SHOWN: 8, ARROW_X: 440,
        CELL: { W: 12, H: 10, GAP: 2, ON: 0xffe27a, OFF: 0x3a4a3e, EDGE: 0x000000 },
        // "Really clear the progress?" stands in for the list while it is asked (M19: the list fills the screen now).
        ASK_Y: 104, ASK_DETAIL_Y: 124, ANSWERS_Y: 156, ANSWER_DX: 44,
        STATUS_Y: 228, STATUS_MS: 2500,
        HINT_Y: 252
    },
    // The About screen (2026-12-18; src/systems/AboutPanel.ts): the page names in a row under the heading (TAB_GAP px
    // apart), the open page's body between BODY's edges, the footer (hint left, version right) at FOOTER_Y. Text is laid
    // out in lines LINE_H apart (PARA_GAP more between paragraphs, HEAD_GAP above a subheading or a changelog version;
    // bullets hang by BULLET_INDENT); up/down scroll SCROLL_STEP px, arrows at the body's right edge show there is more.
    ABOUT: {
        TABS_Y: 48, TAB_GAP: 16,
        BODY: { LEFT: 28, RIGHT: 444, TOP: 62, BOTTOM: 240 },
        LINE_H: 18, PARA_GAP: 5, HEAD_GAP: 10, BULLET: '•', BULLET_INDENT: 12,
        SCROLL_STEP: 72,
        ARROW: { DX: 12, INSET: 4, SIZE: 5, COLOR: 0xffe27a, TAP_PAD: 10 },
        // The author's photo (Luna): a frame left of the text. Shown as an HTML image over the canvas
        // (src/systems/SharpImage.ts), so it is sharp; the square file (736 px) covers the frame's inside even on a 4K
        // screen. Until it is loaded the frame holds the cat head and her name.
        PHOTO: {
            ELEMENT_ID: 'about-photo', URL: 'assets/about/luna.jpg',
            X: 28, Y: 66, W: 96, H: 96, GAP: 14, FILL: 0x000000, FILL_ALPHA: 0.35, EDGE: 0xffe27a, EDGE_WIDTH: 2,
            HEAD_SCALE: 2, LABEL_DY: 14
        },
        // The Contact page: a line on top, then each link's name and its address under it (the row is one tap target).
        CONTACT: { INTRO_Y: 72, FIRST_Y: 100, STEP: 36, URL_DY: 16, LABEL_X: 60, TAP_W: 300, TAP_H: 18 },
        // Opened in a new tab (from the installed app, in the browser); their names are in texts.ts (title.ABOUT.LINKS).
        LINKS: [
            { id: 'facebook', url: 'https://www.facebook.com/Messkun' },
            { id: 'instagram', url: 'https://www.instagram.com/sonmess90/' },
            { id: 'github', url: 'https://github.com/Sonmess' },
            { id: 'repo', url: 'https://github.com/Sonmess/platformer-game' }
        ] as readonly { id: 'facebook' | 'instagram' | 'github' | 'repo'; url: string }[],
        FOOTER_Y: 252
    },
    // The Badges screen (M18, src/systems/BadgesPanel.ts): the page names under the heading (as About's), then
    // Badges: two columns of medals and titles, under them the chosen one's description and reward;
    // Rewards: a row per cat (a little cat in its colours, its name, worn or which badge unlocks it).
    BADGES: {
        TABS_Y: 48, TAB_GAP: 24,
        // One column of medal + title on the left, SHOWN rows at a time (scrolls: room for more badges; a medal's picture
        // is 18 px tall, so STEP 26 leaves 8 px between them), the arrows right of it while there is more that way; the
        // chosen one's title, description and reward on the right, one under the other (GAP apart). 2026-12-20.
        LIST: { ICON_X: 38, TEXT_DX: 14, FIRST_Y: 72, STEP: 26, SHOWN: 7, TAP_W: 248, TAP_H: 24, ARROW_X: 290, LEFT: 16, RIGHT: 296 },
        DESC: { LEFT: 300, RIGHT: 458, TOP: 58, GAP: 8, OUTLINE: 4 },   // OUTLINE: wrapped lines come out this much wider
        LOCKED_TINT: 0x5a5670, LOCKED_ALPHA: 0.6,
        // The status (worn / the badge it takes) under the cat's name: badge titles are long. SHOWN cats at a time: it scrolls
        // like the badges (six cats since 2026-12-20), the arrows at ARROW_X.
        REWARDS: { CAT_X: 60, NAME_X: 88, NAME_DY: -8, STATUS_DY: 9, FIRST_Y: 74, STEP: 34, SHOWN: 5, TAP_W: 420, TAP_H: 32, ARROW_X: 456, LEFT: 16, RIGHT: 464, LOCKED_TINT: 0x4a4560 },
        FOOTER_Y: 252
    },
    PANEL: { COLOR: 0x0d1410, ALPHA: 0.7, PADDING: 8 },
    // The language shortcut (M10) in the main menu's top right corner: "SK | EN", the one in force highlighted; a tap or
    // click on the other switches (keys: Settings → language). Each language named as its speakers write it.
    LANGUAGE: { RIGHT_X: 470, Y: 12, GAP: 4, SEPARATOR: '|', CODES: { sk: 'SK', en: 'EN' }, NAMES: { sk: 'slovenčina', en: 'English' }, TAP_PAD: 6 },
    // The background (M8): the platform levels' backgrounds in turn (the boat ride has another view), each SHOW_MS, the
    // last FADE_MS fading into the next; the one fading in is drawn over the other (FRONT_DEPTH), ground strip and all.
    // Ground strips under every text (depth 0); the dawn shown just before full sunrise, so the sun sits beside the name.
    BACKDROP: { SHOW_MS: 8000, FADE_MS: 1500, BACK_DEPTH: -100, FRONT_DEPTH: -60, GROUND_DEPTH: -2, FRONT_GROUND_DEPTH: -1, DAWN_PROGRESS: 0.75 },
    CAT_X: 72,                  // the cat runs in place on the ground strip, left of the menu
    GROUND_ROW: 15,             // same ground line as the level (feet at row 15)
    GROUND_TILES: { TOP: 38, FILL: 45 },    // tileset gids, as in level1.json
    /** The texts in the language in force (src/config/texts.ts). */
    get TEXT () { return texts().title; }
} as const;

// Saved progress (src/core/progress.ts): the highest unlocked level, in the browser's localStorage.
export const PROGRESS = {
    STORAGE_KEY: 'lost-cat:unlocked-level',
    // The level list's version (M13): a level put in between shifts the numbers after it, so a saved unlocked level from
    // an older list is moved on once (`migrateUnlocked()` in src/core/progress.ts). Never cleared with the progress.
    ORDER_KEY: 'lost-cat:level-order',
    // M13: the bear's run became level 3; M14: the night in the deep woods became level 5; M15: the hill became level 7;
    // M16: the sled ride down the hill became level 8.
    INSERTED: [{ version: 2, at: 3 }, { version: 3, at: 5 }, { version: 4, at: 7 }, { version: 5, at: 8 }] as readonly { version: number; at: number }[],
    TREASURES_KEY: 'lost-cat:treasures'        // ids of the treasures (golden fish) ever found: "<map>:<n>"
} as const;

/**
 * Badges (M18, ADR 0024; src/core/badges.ts, src/systems/Badges.ts): eight milestones, kept under STORAGE_KEY (cleared
 * with the progress). A badge with a REWARD unlocks that cat (src/core/skins.ts). ICON = its frame in the badges sheet.
 */
export const BADGES = {
    STORAGE_KEY: 'lost-cat:badges',
    VERSION: 1,
    RULES: {
        cleanLevels: { bear: 'bear-clean', sled: 'sled-clean' }, splashLevel: 'river', maxLives: LIVES.MAX, featherPoints: 100, allFeatherPoints: 1001,
        // On the story difficulty (endless lives, 2026-12-23, the user): no skill badges; the fish, the river splash and
        // 100 points stay (rewards children enjoy).
        notOnStory: ['bear-clean', 'sled-clean', 'home-easy', 'home-normal', 'home-hard', 'nine-lives', 'feathers-1001']
    } as BadgeRules,
    REWARD: { 'bear-clean': 'ginger', 'home-easy': 'brown', 'home-normal': 'siamese', 'home-hard': 'tuxedo', 'all-fish': 'rainbow' } as Partial<Record<BadgeId, SkinId>>,
    /** Their titles and descriptions (texts.ts `badges`). */
    get TEXT () { return texts().badges; }
} as const;

/**
 * The badge popup (M18, src/scenes/Toast.ts): top left under the meow bar, slides in from the left, waits its turn.
 * MAX_W keeps it in the free left column of the results screen, Y under its heading. A title wider than the text column
 * wraps (taller panel).
 */
export const TOAST = {
    X: 6, Y: 60,
    MAX_W: 156,
    PAD: 6,                 // around the icon and after the text
    ICON: 20,               // the medal (ASSETS.BADGES)
    GAP: 6,                 // icon → text
    LINE_H: 17,             // 16px text
    TEXT_Y: 3,              // the first line's top inside the panel
    FILL: 0x0d1410, ALPHA: 0.88, EDGE: 0xffe27a,
    HEAD_COLOR: '#ffe27a',  // "Odznak" / "Badge"
    IN_MS: 250, HOLD_MS: 2600, OUT_MS: 250,
    /** Scenes that cover the top left with their own big picture (the logo): the popup waits for the next screen. */
    WAIT_IN: ['Title', 'Ending', 'Pause'] as readonly string[],
    get TEXT () { return texts().badges; }
} as const;

/**
 * The cat's colours by skin (M18; src/core/skins.ts). `grey` is the cat as the tools draw it: tests/unit/skins.test.ts
 * keeps it equal to tools/sprites.mjs, chase.mjs and river.mjs. The others passed a contrast check against all nine
 * levels (gameplan M18, "Mačky (skiny)": never under 83 % of the grey cat's).
 */
export const SKINS: Record<SkinId, CatColors> = {
    grey: { fur: '#b9bcc6', stripes: '#7b7f8e', chest: '#f1eef2', ears: '#e893a6', eyes: '#5fcf6a', boatChest: '#e4e2ea' },
    ginger: { fur: '#e8954a', stripes: '#b05a22', chest: '#f7ead8', ears: '#ec9aa8', eyes: '#6ccf5a', boatChest: '#ecdcc6' },
    brown: { fur: '#a27b54', stripes: '#634632', chest: '#eadfcc', ears: '#e893a6', eyes: '#9ad35a', boatChest: '#ddd0bc' },
    siamese: { fur: '#eadcc4', stripes: '#6e4c3a', chest: '#f8f2e6', ears: '#d98c9c', eyes: '#5aaaf2', boatChest: '#ece4d4' },
    // 2026-12-20 (variant B of three mockups; instead of the white cat, too like the rainbow one): slate grey in a tuxedo,
    // white chest and paws, yellow eyes. No light rim: it is the least visible cat in the night level (a choice).
    tuxedo: { fur: '#4b4b5e', stripes: '#383849', chest: '#f4f2f8', ears: '#ef9ab0', eyes: '#ffd84a', boatChest: '#e6e3ee' },
    // 2026-12-20 (variant A of three mockups): cream with pink stripes; in the platform levels a rainbow trails behind it
    // while it moves (RAINBOW_TRAIL).
    rainbow: { fur: '#f6eedd', stripes: '#e6a1c4', chest: '#ffffff', ears: '#ff8fb0', eyes: '#4ab2ff', boatChest: '#f3ead8' }
};

// The rainbow cat's trail (M18, 2026-12-20; src/core/rainbow.ts, src/systems/RainbowTrail.ts): in the platform levels,
// while the cat runs (faster than MIN_SPEED px/s) or is in the air, six bands of BAND_H px (red to violet) from its back
// (BACK_DX behind the sprite's foot point, BODY_DY up; scaled with a big cat) along the way it came, a pixel lower every
// other STEP_PX columns (8-bit wave); a piece lives LIFE_MS, fading to 1 - FADE. Drawn BEHIND the cat sprite's depth.
export const RAINBOW_TRAIL = {
    COLORS: [0xff4b4b, 0xff9c33, 0xffe14a, 0x5fd35a, 0x4aa8ff, 0x9a6bff],
    BAND_H: 2, BACK_DX: 9, BODY_DY: 9, STEP_PX: 4, MIN_SPEED: 20, LIFE_MS: 450, FADE: 0.7, BEHIND: 0.5
} as const;

/** The touch buttons' looks (M19 step 4; `playerSettings.touchLook`). */
export interface TouchLookSpec
{
    fill: number; fillAlpha: number; pressedFill: number; pressedFillAlpha: number;
    edge: number; edgeAlpha: number; pressedEdgeAlpha: number; edgeW: number;
    icon: number; iconAlpha: number; pressedIcon: number; iconW: number;
    arm: number; armAlpha: number; pressedArmAlpha: number; pressedScale: number;
}

// Touch controls (M9; src/core/touch.ts, src/scenes/Touch.ts): on a touch screen, while a level is played, a cross on
// the left (run, climb) and buttons on the right (jump, meow, claw) plus pause top right. Translucent; held ones light
// up. Several fingers at once. Drawn on their own layer over the whole screen (M19, src/systems/TouchLayer.ts).
export const TOUCH = {
    // M19 step 2 (src/core/touchLayout.ts): sizes and places in CSS px on the whole screen (the black bars beside the game
    // included); a CSS px is ~0.16–0.18 mm on a phone. On a Galaxy S24 (780 × 360): meow and claw ~9.5 mm, jump ~14.3 mm
    // (~12.5 until the S24 playtest asked it 15 % bigger, 2026-12-21), the cross ~20.5 mm. The cross in the bottom-left corner, the jump in the bottom-right one, meow and claw round it.
    SPEC: {
        edge: { side: 10, bottom: 8 },
        dpad: { r: 56, hitR: 92, dead: 10 },
        jump: { r: 39 },
        small: { r: 26, gap: 20, meowAngle: 230, clawAngle: 176 },
        pause: { x: 462, y: 44, r: 11 },        // game px: under the lives, where it was since M9
        slop: 1.3,
        // M19 step 5b, the floating cross: the left 45 % of the screen below its top quarter (the HUD), the centre follows a
        // finger past ~8 mm, only sideways within 30° of level. After the S24 playtest (2026-12-21: "too twitchy", a thumb
        // put back stopped the cat a moment, the bear's run swerved at a twitch): a dead centre of ~3.5 mm (was ~2), and
        // the cross stays where it was last used; a thumb landing near it takes it as it is: within ~20 mm since the second
        // playtest (a thumb put back a little off still had to slide before the cat went; it was ~12 mm).
        float: { zone: 0.45, top: 0.25, follow: 44, dead: 19, sideHalf: 30, reuse: 110 }
    },
    POINTERS: 4,                // fingers tracked at once (Phaser has one by default)
    FLOAT_REST_ALPHA: 0.35,     // M19 step 5b: the floating cross with no thumb on it (where it was last used), faint
    // M19 step 4: three looks, the player picks one in Settings ("vzhľad tlačidiel", `playerSettings.touchLook`).
    // fill / edge / icon: colour + alpha, up and pressed; arm = the cross's arms; edgeW and iconW in game px at the M9
    // sizes (they grow with the button); pressedScale = how much a pressed button shrinks.
    LOOKS: {
        // A "Sklo": today's see-through white, bolder icons; pressed lights up and shrinks a little.
        glass: {
            fill: 0xffffff, fillAlpha: 0.18, pressedFill: 0xffffff, pressedFillAlpha: 0.5,
            edge: 0xffffff, edgeAlpha: 0.6, pressedEdgeAlpha: 1, edgeW: 1.5,
            icon: 0xffffff, iconAlpha: 0.95, pressedIcon: 0xffffff, iconW: 3,
            arm: 0xffffff, armAlpha: 0.26, pressedArmAlpha: 0.65, pressedScale: 0.92
        },
        // B "Herný panel": dark discs with a gold edge, like the menu's and the pause's buttons (TAP.BUTTON), gold icons.
        panel: {
            fill: 0x0d1410, fillAlpha: 0.6, pressedFill: 0xffe27a, pressedFillAlpha: 0.55,
            edge: 0xffe27a, edgeAlpha: 0.85, pressedEdgeAlpha: 1, edgeW: 2,
            icon: 0xffe27a, iconAlpha: 0.95, pressedIcon: 0x0d1410, iconW: 2.5,
            arm: 0x0d1410, armAlpha: 0.55, pressedArmAlpha: 0.9, pressedScale: 0.95
        },
        // C "Obrys": only a thin outline and the icon, nearly invisible; filled only while the thumb presses it.
        outline: {
            fill: 0xffffff, fillAlpha: 0, pressedFill: 0xffffff, pressedFillAlpha: 0.4,
            edge: 0xffffff, edgeAlpha: 0.35, pressedEdgeAlpha: 0.95, edgeW: 1,
            icon: 0xffffff, iconAlpha: 0.45, pressedIcon: 0xffffff, iconW: 2,
            arm: 0xffffff, armAlpha: 0, pressedArmAlpha: 0.4, pressedScale: 1
        }
    } as Record<TouchLook, TouchLookSpec>,
    ARM_W: 22,                  // the cross's arms, px wide at ICON_BASE.dpad (they grow with the cross)
    VIBRATE_MS: 15,             // M19: the buzz when a button (not the cross) is pressed, where the browser can vibrate
    // The radii (game px) the icons were drawn for in M9: an icon grows with its button by r / ICON_BASE.
    ICON_BASE: { dpad: 38, jump: 24, small: 15, pause: 11 }
} as const;

// Tapping on touch screens (M9 step 3; src/systems/tap.ts): every tappable text reaches PAD px around it; buttons for
// fingers (pause, results, game over) are labels over a tap area of MIN_W × (text + 2 PAD_Y) at least.
// The look (M19, 2026-12-21, as the title's "minimal"; were dark panels with a gold edge): the screen's main button (go on,
// next, try again) gold text on a soft light pill (PILL: the screens behind are dark), the others plain text.
export const TAP = {
    PAD: 6,
    BUTTON: {
        FONT_SIZE: '24px', PAD_X: 12, PAD_Y: 3, MIN_W: 96,
        PILL: { FILL: 0xffffff, ALPHA: 0.12, RADIUS: 12 },
        MAIN_COLOR: '#ffe27a'
    },
    // "Preskočiť" (M12 step 11): a button in the top-right corner of a story scene (over the sky) and of a little scene in a
    // level (under the dialogue box); a tap anywhere else = Enter (the whole line / the next one). Tops in game px.
    // M19 step 5: no longer a word ("Preskočiť" was big and long) but a small button with a skip icon (▶▶|), W × H, its
    // tap area TAP_PAD px around it; ICON: the triangles' width and height and the bar's width, game px.
    SKIP: {
        MARGIN: 8,              // from the screen's right edge
        STORY_TOP: 8,
        LEVEL_TOP: DIALOGUE.BOX.Y + DIALOGUE.BOX.H + 6,
        W: 36, H: 24, TAP_PAD: 8,
        PILL: { FILL: 0x0d1410, ALPHA: 0.45, RADIUS: 12 },      // as the title's touch Play: it sits over bright scenes
        ICON: { W: 7, H: 10, BAR: 2, COLOR: 0xffffff }
    }
} as const;

// Sideways only (M9 step 4; src/systems/orientation.ts): upright with the touch controls on, an HTML overlay asks to
// turn the phone and a level pauses. The first tap on the title asks for full screen (and, where allowed, sideways).
export const ORIENTATION = {
    ELEMENT_ID: 'turn-phone',
    get TEXT () { return texts().orientation; },
    BACKGROUND: '#0d1410',
    COLOR: '#ffe27a',
    FONT: 'PixelifySans, sans-serif',
    TURN_MS: 2200
} as const;

// Full screen on an iPhone (2026-12-13; src/systems/homeHint.ts): no iPhone browser lets a page go full screen, only a game
// added to the home screen runs without the browser's bars. An iPhone player in the browser gets a card over the title
// saying how, until they close it (remembered under STORAGE_KEY: not a setting, so clearing the progress keeps it).
export const HOME_HINT = {
    ELEMENT_ID: 'home-hint',
    STORAGE_KEY: 'lost-cat:home-hint',
    get TEXT () { return texts().homeHint; },
    SHOW_AFTER_MS: 700,             // on the title this long first (its menu shows, then the card comes)
    SCRIM: 'rgba(5, 10, 8, 0.72)',  // over the title around the card
    CARD: '#0d1410',
    BORDER: '#ffe27a',
    TITLE_COLOR: '#ffe27a',
    COLOR: '#f4ecd6',
    DIM_COLOR: '#b9b29a',
    FONT: 'LostCatDigits, PixelifySans, sans-serif',     // as HUD.FONT_FAMILY: our capitals Z (Pixelify's reads as 2) and C (reads as 0)
    FONT_PX: 17,                    // the steps; the heading is TITLE_PX
    TITLE_PX: 22,
    MAX_WIDTH_PX: 440,
    SHARE_ICON_PX: 20               // the share icon drawn after "Ťukni na Zdieľať" (a box with an arrow up)
} as const;

// The player's settings (M8, src/core/settings.ts), saved in the browser: music and sound volume in STEPS (10 % each;
// full = the game's own mix). The Settings screen changes them; a change is heard at once (sound: a sample plays).
export const SETTINGS = {
    STORAGE_KEY: 'lost-cat:settings',
    // `?story` in the address (2026-12-23, also in production): the story difficulty is chosen and saved, as in Settings,
    // and the parameter is taken out of the address (a reload changes nothing). A link to send; on an iPhone the
    // home-screen icon keeps storage of its own, so there it is chosen in Settings.
    STORY_PARAM: 'story',
    STEPS: 10,
    DEFAULTS: { music: 10, sfx: 10, touch: 'auto', language: 'sk', difficulty: 'normal', skin: 'grey', stats: true, vibrate: true, touchLook: 'glass', dpad: 'float' } as Settings     // language: when the browser says nothing; stats off when it asks not to be tracked (M17); the floating cross since 2026-12-22
} as const;

// Anonymous play statistics (M17, ADR 0023): src/core/analytics.ts (pure: records, queue, batches) and
// src/systems/Analytics.ts (listens to the bus). Records wait in a queue in memory and go out in batches.
export const ANALYTICS = {
    BATCH_SIZE: 20,             // records in one batch; a batch goes out as soon as this many wait
    FLUSH_MS: 30000,            // … or when this long has passed since the last one went out (and some wait)
    MAX_QUEUE: 200,             // records kept while they cannot go out (offline); beyond this the oldest drop out
    MAX_STRING: 40,             // longest string value sent (only ids and names, never free text)
    MAX_BATCH_BYTES: 60000,     // a batch's JSON stays under this (sendBeacon takes at most 64 KB)
    CHECK_MS: 5000,             // how often (wall clock) the queue looks whether a batch is due
    // PostHog's batch API on the game's own address (vercel.json rewrites /ingest/* to eu.i.posthog.com, M17 step 5).
    // No trailing slash: Vercel's `/ingest/:path*` does not match "/ingest/batch/" (404 on the live site, 2026-12-20).
    ENDPOINT: '/ingest/batch',
    DEV_LOG_MAX: 500            // records kept in the dev log (test API `analytics.records`), newest last
} as const;

// Secret rooms (src/entities/Secret.ts): a Tiled rectangle of type "secret" marks rock that is not really there. Its
// tiles look like the wall around them but have no collision; when the cat is inside, they turn see-through. The
// entrance (string property "entrance": left/right, the rectangle's side) has a thin crack as the only hint, and only a
// small cat squeezes through it (a big one bumps into it).
export const SECRET = {
    REVEAL_ALPHA: 0.22,         // the fake rock while the cat is inside
    FADE_PER_S: 4,              // alpha change per second (in and out)
    ENTRANCE_PROPERTY: 'entrance',
    HINT_PROPERTY: 'hint',     // bool, default true: false = no crack and no dust (something else hints at it, e.g. a boulder)
    // A second hint: now and then a little dust drifts out of the crack, as if a draught came from behind the wall.
    DUST: { EVERY_MS: 700, COUNT: 3, SPEED_OUT: { min: 6, max: 20 }, SPEED_Y: { min: -8, max: 2 }, LIFESPAN: { min: 1000, max: 1700 },
        TINT: [0xb3aec8, 0x8c88a3, 0x6a6680], CRACK_HEIGHT: 40 }
} as const;

// Treasures (src/entities/Treasure.ts, Tiled point "treasure"): one golden fish per level, hidden in a secret room. No
// effect on play; the results show "Poklad n/total" and the browser remembers it. One found earlier glows fainter.
export const TREASURE = {
    HITBOX: 12,
    BOB_PX: 2,
    BOB_MS: 800,
    FOUND_BEFORE_ALPHA: 0.55,
    FRAME_RATE: 2
} as const;

// Art and fonts in public/assets (sources and licenses: public/assets/CREDITS.md).
export const ASSETS = {
    // Ground tiles and crumbling-platform strips (tools/tiles.mjs) are per level: see LEVELS.
    // Project-owned pixel art from tools/sprites.mjs (run `node tools/sprites.mjs` to regenerate the PNGs).
    CAT: {
        frameWidth: 32, frameHeight: 22,
        idle: { key: 'cat-idle', url: 'assets/own/cat-idle.png', frames: 2, frameRate: 2 },
        run: { key: 'cat-run', url: 'assets/own/cat-run.png', frames: 4, frameRate: 12 },
        jump: { key: 'cat-jump', url: 'assets/own/cat-jump.png' },      // 0 = rising, 1 = falling
        meow: { key: 'cat-meow', url: 'assets/own/cat-meow.png' },
        hurt: { key: 'cat-hurt', url: 'assets/own/cat-hurt.png' },
        claw: { key: 'cat-claw', url: 'assets/own/cat-claw.png' },
        climb: { key: 'cat-climb', url: 'assets/own/cat-climb.png', frames: 2, frameRate: 8 },     // seen from behind
        sleep: { key: 'cat-sleep', url: 'assets/own/cat-sleep.png', frames: 2, frameRate: 1.2 },  // curled up, breathing (M12)
        // Level 1's opening (M12): 0 = head up, eyes shut; 1 = the yawn; 2 = eyes open. `play` = the frames in order, once.
        wake: { key: 'cat-wake', url: 'assets/own/cat-wake.png', play: [0, 0, 1, 1, 1, 2], frameRate: 4 },
        // 0 = going down, 1 = the full stretch.
        stretch: { key: 'cat-stretch', url: 'assets/own/cat-stretch.png', play: [0, 1, 1, 1, 1, 0], frameRate: 4 },
        // Level 2's opening: flat on its belly down the rock (tilted to the slope in the game); shaking the dust off (2 frames, fast).
        slide: { key: 'cat-slide', url: 'assets/own/cat-slide.png' },
        shake: { key: 'cat-shake', url: 'assets/own/cat-shake.png', frames: 2, frameRate: 14 },
        // The epilogue: the head down in the bowl, lapping (2 frames).
        eat: { key: 'cat-eat', url: 'assets/own/cat-eat.png', frames: 2, frameRate: 4 },
        // Level 5's opening: nose up, sniffing the air (2 frames: the head lifts and drops).
        sniff: { key: 'cat-sniff', url: 'assets/own/cat-sniff.png', frames: 2, frameRate: 5 },
        // The sled ride (M16 step 8): sitting (2 frames, the tail flutters), meow, duck, in the air, braking.
        sled: { key: 'cat-sled', url: 'assets/own/cat-sled.png', sit: [0, 1], meow: 2, duck: 3, air: 4, brake: 5, frameRate: 6 },
        head: { key: 'cat-head', url: 'assets/own/cat-head.png' }        // HUD lives icon
    },
    YARN: { key: 'yarn', url: 'assets/own/yarn.png' },
    STALACTITE: { key: 'stalactite', url: 'assets/own/stalactite.png' },
    OWL: { key: 'dawn-owl', url: 'assets/own/dawn/owl.png', frameWidth: 32, frameHeight: 32, feet: 31,      // the boss (an eagle-owl since 2026-12-11), from the side
        frames: { sit: 0, turn: 1, spot: 2, fly: [3, 4], scared: 5, stuck: 6, hurt: 7, sleep: 8, swoop: 9, far: 10, carry: [11, 12], dive: 13, duck: 14 } },
    // The boss fight (2026-12-20, tools/dawn.mjs): stars circling over the dazed owl (4 frames, looping); the pine cone it
    // drops (10×12, upright and turned; the round pine cone, picked of three designs).
    OWL_DAZED: { key: 'dawn-dazed', url: 'assets/own/dawn/dazed.png', frameWidth: 28, frameHeight: 10, frames: 4, frameRate: 10 },
    CONE: { key: 'dawn-cone', url: 'assets/own/dawn/cone.png', frameWidth: 10, frameHeight: 12 },
    // The hill's owl's edge arrow (M15 step 6): owl eyes in the dark (tools/dawn.mjs).
    OWL_EYES: { key: 'dawn-owl-eyes', url: 'assets/own/dawn/owl-eyes.png' },
    // The old tree the owl of level 1's ending sleeps in (tools/exit.mjs); `branch` = where its feet grip, in the image.
    OWL_TREE: { key: 'owl-tree', url: 'assets/own/exit/owl-tree.png', branch: { x: 44, y: 128 } },
    BAT: {
        frameWidth: 18, frameHeight: 14,
        hang: { key: 'bat-hang', url: 'assets/own/bat-hang.png' },
        fly: { key: 'bat-fly', url: 'assets/own/bat-fly.png', frames: 2, frameRate: 10 },
        scared: { key: 'bat-scared', url: 'assets/own/bat-scared.png' },
        branch: { key: 'bat-branch', url: 'assets/own/bat-branch.png' }
    },
    GOLDEN_FISH: { key: 'golden-fish', url: 'assets/own/golden-fish.png', frameWidth: 16, frameHeight: 12, frames: 2 },
    // Badges (M18): one 20×20 medal per badge, in BADGE_IDS order (frame = index).
    BADGES: { key: 'badges', url: 'assets/own/badges.png', frameWidth: 20, frameHeight: 20 },
    SECRET_CRACK: { key: 'secret-crack', url: 'assets/own/secret-crack.png' },        // 16×40, two and a half tiles tall
    CAMPFIRE: {
        frameWidth: 24, frameHeight: 24,
        unlit: { key: 'campfire-unlit', url: 'assets/own/campfire-unlit.png' },
        lit: { key: 'campfire-lit', url: 'assets/own/campfire-lit.png', frames: 4, frameRate: 10 }
    },
    SPIKES: { key: 'spikes', url: 'assets/sunny-land/props/spikes.png' },
    CROW: {
        frameWidth: 20, frameHeight: 16,
        fly: { key: 'crow-fly', url: 'assets/own/crow-fly.png', frames: 2, frameRate: 8 },
        scared: { key: 'crow-scared', url: 'assets/own/crow-scared.png' }
    },
    // The blue bird of the story (M12), a blue jay: one 20×16 sheet, the frame numbers by pose (tools/sprites.mjs).
    // The story's props (M12, tools/sprites.mjs): "zZz" over a sleeper (small z, big Z), the thicket and its front tuft.
    ZZZ: { key: 'zzz', url: 'assets/own/zzz.png', frameWidth: 9, frameHeight: 9 },
    // Portraits for the dialogue box (SPEAKERS): 40×40 faces, frames per mood with the mouth shut / open.
    PORTRAIT_CAT: { key: 'portrait-cat', url: 'assets/own/portrait-cat.png', frameWidth: 40, frameHeight: 40 },
    PORTRAIT_OWL: { key: 'portrait-owl', url: 'assets/own/portrait-owl.png', frameWidth: 40, frameHeight: 40 },
    PORTRAIT_BIRD: { key: 'portrait-bird', url: 'assets/own/portrait-bird.png', frameWidth: 40, frameHeight: 40 },
    PORTRAIT_BEAR: { key: 'portrait-bear', url: 'assets/own/portrait-bear.png', frameWidth: 40, frameHeight: 40 },
    PORTRAIT_FIREFLY: { key: 'portrait-firefly', url: 'assets/own/night/portrait-firefly.png', frameWidth: 40, frameHeight: 40 },    // tools/night.mjs
    THICKET: { key: 'thicket', url: 'assets/own/thicket.png' },
    THICKET_FRONT: { key: 'thicket-front', url: 'assets/own/thicket-front.png' },
    BIRD: {
        key: 'bird', url: 'assets/own/bird.png', frameWidth: 20, frameHeight: 16,
        FRAME: { sit: 0, blink: 1, chirp: 2, crouch: 3, hop: 4, wingUp: 5, wingDown: 6, ruffle: 7, peck: 8 }
    },
    // The title's logo (tools/logo.mjs): the letters per language, and the cat sitting on them (frames by pose, `feetY` =
    // the frame row put on the spot logoArt.ts gives); each language's size and the cat's / bird's spots in `ART`.
    LOGO: {
        sk: { key: 'logo-sk', url: 'assets/own/logo/logo-sk.png' },
        en: { key: 'logo-en', url: 'assets/own/logo/logo-en.png' },
        CAT: { key: 'logo-cat', url: 'assets/own/logo/cat.png', ...LOGO_ART.cat },
        ART: { sk: LOGO_ART.sk, en: LOGO_ART.en }
    },
    HEDGEHOG: {
        frameWidth: 20, frameHeight: 14,
        walk: { key: 'hedgehog-walk', url: 'assets/own/hedgehog-walk.png', frames: 2, frameRate: 6 },
        scared: { key: 'hedgehog-scared', url: 'assets/own/hedgehog-scared.png' }
    },
    SNAKE: {
        frameWidth: 24, frameHeight: 12,
        slither: { key: 'snake-slither', url: 'assets/own/snake-slither.png', frames: 2, frameRate: 4 },
        warn: { key: 'snake-warn', url: 'assets/own/snake-warn.png', frames: 2, frameRate: 12 },     // hood up, trembling
        spray: { key: 'snake-spray', url: 'assets/own/snake-spray.png' }
    },
    // Climbables, drawn from pieces: a 16 px tile repeated down the trunk/vine, plus caps.
    TRUNK: {
        bark: { key: 'trunk-bark', url: 'assets/own/trunk-bark.png' },         // 16×16, repeats
        roots: { key: 'trunk-roots', url: 'assets/own/trunk-roots.png' },      // 32×10, on the ground
        crown: { key: 'trunk-crown', url: 'assets/own/trunk-crown.png' },      // 56×40, over the top
        CROWN_OVERLAP_PX: 10                                                    // the crown hangs this far below the top
    },
    VINE: {
        stem: { key: 'vine-stem', url: 'assets/own/vine-stem.png' },           // 14×16, repeats
        tip: { key: 'vine-tip', url: 'assets/own/vine-tip.png' },              // 14×10, below the bottom
        knot: { key: 'vine-knot', url: 'assets/own/vine-knot.png' }            // 18×8, where it hangs from (not at the level top)
    },
    FONT: { key: 'PixelifySans', url: 'assets/fonts/PixelifySans.ttf' },
    // Project-owned digits 0–9 on Pixelify's grid (node tools/digits.mjs), used for the digits only.
    // Digits 0–9 and the capitals C, Č, Z, Ž (tools/digits.mjs): the font is used only for these characters.
    DIGITS: { key: 'LostCatDigits', url: 'assets/fonts/LostCatDigits.otf', unicodeRange: 'U+0030-0039, U+0043, U+005A, U+010C, U+017D' }
} as const;

/** Animation keys created in Preload. */
export const ANIM = {
    CAT_IDLE: 'cat-idle',
    CAT_RUN: 'cat-run',
    CAT_JUMP: 'cat-jump',
    CAT_FALL: 'cat-fall',
    CAT_MEOW: 'cat-meow',
    CAT_HURT: 'cat-hurt',
    CAT_CLAW: 'cat-claw',
    CAT_CLIMB: 'cat-climb',
    CAT_CLING: 'cat-cling',
    CAT_SLEEP: 'cat-sleep',
    CAT_WAKE: 'cat-wake',           // lifts the head, yawns, opens the eyes (once)
    CAT_STRETCH: 'cat-stretch',     // front paws forward, rump up, and back (once)
    CAT_SLIDE: 'cat-slide',         // flat on its belly, sliding down the rock
    CAT_SHAKE: 'cat-shake',         // shaking the dust off (loops)
    CAT_SNIFF: 'cat-sniff',         // nose up, sniffing the air (loops)
    CAT_EAT: 'cat-eat',             // lapping from the bowl (loops)
    CAT_SLED: 'cat-sled',           // on the sled (M16 step 8): sitting, the tail fluttering (loops)
    CAT_SLED_MEOW: 'cat-sled-meow',
    CAT_SLED_DUCK: 'cat-sled-duck', // flat on the slats, ears back
    CAT_SLED_AIR: 'cat-sled-air',   // in the air, tail up
    CAT_SLED_BRAKE: 'cat-sled-brake',   // leaning back, a paw dragging in the snow
    HARE_HOP: 'hare-hop',           // the sled ride's animals (loops)
    DEER_RUN: 'deer-run',
    BOWL_STEAM: 'bowl-steam',       // the steam over the bowl (loops)
    STORY_FEATHER: 'story-feather',     // a blue feather, still (the falling one of the story)
    GOLDEN_FISH: 'golden-fish-glint',
    BAT_FLY: 'bat-fly',
    HEDGEHOG_WALK: 'hedgehog-walk',
    CROW_FLY: 'crow-fly',
    SNAKE_SLITHER: 'snake-slither',
    SNAKE_WARN: 'snake-warn',
    CAMPFIRE: 'campfire-burn',
    BIRD_SIT: 'bird-sit',           // sits, blinks now and then
    BIRD_CHIRP: 'bird-chirp',       // the beak opens and shuts
    BIRD_HOP: 'bird-hop',           // crouch, up, down (once)
    BIRD_FLY: 'bird-fly',           // wings up and down
    BIRD_RUFFLE: 'bird-ruffle',     // shakes itself (a feather comes loose)
    OWL_DAZED: 'owl-dazed',         // stars circling over the dazed owl boss (2026-12-20)
    BIRD_PECK: 'bird-peck'          // pecks three times (the owl's head, 2026-12-20)
} as const;

// The blue bird's animations (poses from ASSETS.BIRD.FRAME, rates in frames a second; repeat -1 = loops).
export const BIRD_ANIMS: readonly { key: string; frames: readonly (keyof typeof ASSETS.BIRD.FRAME)[]; frameRate: number; repeat: number; repeatDelay?: number }[] = [
    { key: ANIM.BIRD_SIT, frames: ['sit', 'blink'], frameRate: 6, repeat: -1, repeatDelay: 2200 },
    { key: ANIM.BIRD_CHIRP, frames: ['chirp', 'sit', 'chirp', 'sit'], frameRate: 10, repeat: 0 },
    { key: ANIM.BIRD_HOP, frames: ['crouch', 'hop', 'crouch', 'sit'], frameRate: 10, repeat: 0 },
    { key: ANIM.BIRD_FLY, frames: ['wingUp', 'wingDown'], frameRate: 12, repeat: -1 },
    { key: ANIM.BIRD_RUFFLE, frames: ['ruffle', 'sit', 'ruffle', 'sit'], frameRate: 8, repeat: 0 },
    { key: ANIM.BIRD_PECK, frames: ['peck', 'sit', 'peck', 'sit', 'peck', 'sit'], frameRate: 9, repeat: 0 }
];

/** A set of the story's shots: a level's background, its ground strip, and the props standing on it. */
export interface StorySetDef
{
    backdrop: number;           // whose background and ground tiles (a platform level)
    dawnProgress?: number;      // a level with a dawn: how far the sun has risen (0..1)
    cottage?: { doorX: number };            // the cottage (with its fence), the door's centre
    thicket?: { x: number; frontDx: number };   // the thicket's centre; its front tuft this far off it
    bowl?: { x: number };                       // the cat's bowl (steaming) by the door, its centre
}

// The sets the shots play on (screen px; the ground's top is STORY.GROUND_Y).
export const STORY_SETS: Readonly<Record<string, StorySetDef>> = {
    home: { backdrop: levelOf('dawn'), dawnProgress: 1, cottage: { doorX: 104 } },       // the cottage on an afternoon
    forest: { backdrop: levelOf('forest'), thicket: { x: 300, frontDx: -26 } },              // deep in the forest
    homecoming: { backdrop: levelOf('dawn'), dawnProgress: 1, cottage: { doorX: 104 }, bowl: { x: 140 } },    // home again: the bowl by the door
    woods: { backdrop: levelOf('night') }                                                    // the edge of the deep woods (M14)
};

/**
 * The animated shots (M12 step 3): one beat per sentence (src/core/story.ts: `BeatDef`). Actors: `cat`, `bird`,
 * `feather`; x / y in screen px, y = the feet (the feather's centre). A beat lasts at least `ms`; Enter cuts it short.
 */
/**
 * Who can speak in the dialogue box (a `say` step's `who`): the portrait sheet, the first frame of each mood (the next
 * frame is the same face with the mouth open) and the voice's syllables. The owl and other animals come later.
 */
type Voice = readonly { key: string; volume: number; detune: number }[];
export interface SpeakerDef { portrait: string; moods: Readonly<Record<string, number>>; voice: Voice; moodVoice?: Readonly<Record<string, Voice>> }
export const SPEAKERS: Readonly<Record<string, SpeakerDef>> = {
    // The cat: calm, sad, chatter (pupils wide, jaw going: what a cat does at a bird, with its own "ekekek" voice), happy.
    cat: {
        portrait: ASSETS.PORTRAIT_CAT.key, moods: { calm: 0, sad: 2, chatter: 4, happy: 6 },
        voice: [AUDIO.SFX.VOICE_CAT_1, AUDIO.SFX.VOICE_CAT_2, AUDIO.SFX.VOICE_CAT_3],
        moodVoice: { chatter: [AUDIO.SFX.VOICE_CHATTER_1, AUDIO.SFX.VOICE_CHATTER_2] }
    },
    // The blue jay (level 3's boat): one face, its beak open while it speaks.
    bird: { portrait: ASSETS.PORTRAIT_BIRD.key, moods: { calm: 0 }, voice: [AUDIO.SFX.VOICE_BIRD_1, AUDIO.SFX.VOICE_BIRD_2, AUDIO.SFX.VOICE_BIRD_3] },
    // The owl (level 1's ending): calm, sly (lids half down: it has seen its prey).
    owl: { portrait: ASSETS.PORTRAIT_OWL.key, moods: { calm: 0, sly: 2 }, voice: [AUDIO.SFX.VOICE_OWL_1, AUDIO.SFX.VOICE_OWL_2, AUDIO.SFX.VOICE_OWL_3] },
    // The bear (level 3's den, M13 step 8): one face, grumpy even when calm; the roar opens the jaw wide.
    bear: { portrait: ASSETS.PORTRAIT_BEAR.key, moods: { calm: 0, angry: 0 }, voice: [AUDIO.SFX.VOICE_BEAR_1, AUDIO.SFX.VOICE_BEAR_2, AUDIO.SFX.VOICE_BEAR_3] },
    // The firefly (the night, M14 step 10): one cheerful face, its tail aglow; a voice like a tiny bell.
    firefly: { portrait: ASSETS.PORTRAIT_FIREFLY.key, moods: { calm: 0 }, voice: [AUDIO.SFX.VOICE_FIREFLY_1, AUDIO.SFX.VOICE_FIREFLY_2, AUDIO.SFX.VOICE_FIREFLY_3] }
};

/** The scripts (one step after another, see CutStep); a level plays them from `opening` and from Tiled `scene` rectangles. */
export const CUTSCENES: Readonly<Record<string, readonly ScriptStep[]>> = {
    // Level 1's opening: asleep in the thicket (zZz), wakes with a yawn, looks back and ahead, stretches, says where it wants to go.
    'forest-wake': [
        { do: 'pose', anim: ANIM.CAT_SLEEP, ms: 3300 },
        { do: 'pose', anim: ANIM.CAT_WAKE, ms: 1700 },
        { do: 'pose', anim: null, ms: 500 },
        { do: 'face', dir: -1 },
        { do: 'wait', ms: 800 },
        { do: 'face', dir: 1 },
        { do: 'wait', ms: 600 },
        { do: 'pose', anim: ANIM.CAT_STRETCH, ms: 1600 },
        { do: 'pose', anim: null, ms: 300 },
        { do: 'say', text: 'wake', mood: 'sad' }
    ],
    // Level 2's opening (step 7): out of the tunnel and down the rock (`slide`: along the level's `slide`, off its lip, until
    // it lands), a breath, the dust shaken out of the fur, two lines.
    'cave-slide': [
        { do: 'slide', ms: 1100 },
        { do: 'wait', ms: 450 },
        { do: 'cue', cue: 'shake' },
        { do: 'pose', anim: ANIM.CAT_SHAKE, ms: 700 },
        { do: 'pose', anim: null, ms: 350 },
        { do: 'say', text: 'slideClose' },
        { do: 'say', text: 'slideBird' }
    ],
    // Level 1's way out (step 6; the Tiled `scene` past the last pit, `landing`: the cat's thud wakes the owl): the owl wakes
    // and hoots, the cat looks back, the owl speaks, it dives, the cat dashes into the hole (`run`) a step ahead of it, the
    // owl brakes before the rock and flies off; then the results.
    'owl-chase': [
        { do: 'cue', cue: 'owl-wake' },
        { do: 'wait', ms: 500 },
        { do: 'face', dir: -1 },
        { do: 'wait', ms: 700 },
        { do: 'say', text: 'owlPrey', who: 'owl', mood: 'sly' },
        { do: 'cue', cue: 'owl-dive' },
        { do: 'face', dir: 1 },
        { do: 'wait', ms: 150 },
        { do: 'walk', x: 'goal', run: 1.7 },
        { do: 'wait', ms: 1900 }
    ],
    // Level 3's opening (step 9): out of the cave mouth (Tiled `place` cave), a look round at the dusk, a feather glints far
    // off; the blue bird (Tiled `bird` bird-start, there only while this plays) chirps and flies on ahead. No line: the
    // story scene just before it ("dusk") says it.
    'dusk-arrive': [
        { do: 'place', x: 'cave' },
        { do: 'cue', cue: 'emerge' },
        { do: 'wait', ms: 300 },
        { do: 'walk', x: 'spawn' },
        { do: 'wait', ms: 400 },
        { do: 'face', dir: -1 },
        { do: 'wait', ms: 700 },
        { do: 'face', dir: 1 },
        { do: 'wait', ms: 500 },
        { do: 'cue', cue: 'glint' },
        { do: 'wait', ms: 1200 },
        { do: 'cue', cue: 'bird-start:chirp' },
        { do: 'wait', ms: 700 },
        { do: 'cue', cue: 'bird-start:off' },
        { do: 'wait', ms: 1000 }
    ],
    // The dusk forest's way out since M14 (step 2; the Tiled `scene` before the deep woods): the blue bird lands on the path
    // ahead, chirps and flies off over the trees into the woods; the cat calls after it, afraid of the dark in there, and
    // walks in after it (the goal, in the dark gap: the level is over).
    'bird-woods': [
        { do: 'walk', x: 'edge' },
        { do: 'face', dir: 1 },
        { do: 'cue', cue: 'bird-woods:in' },
        { do: 'wait', ms: 1500 },
        { do: 'cue', cue: 'bird-woods:chirp' },
        { do: 'wait', ms: 400 },
        { do: 'say', text: 'birdChip', who: 'bird' },
        { do: 'cue', cue: 'bird-woods:off' },
        { do: 'wait', ms: 1100 },
        { do: 'say', text: 'darkWoods', mood: 'sad' },
        { do: 'wait', ms: 300 },
        { do: 'walk', x: 'goal' }
    ],
    // Level 2's way out (2026-12-11, level tuning): the blue bird waits on the floor by the dark tunnel, chirps and flies
    // into it; the cat calls after it and runs in (the goal: the level is over; the bear's den lies in there).
    'cave-bird': [
        { do: 'walk', x: 'cave-bird' },
        { do: 'face', dir: 1 },
        { do: 'wait', ms: 300 },
        { do: 'cue', cue: 'cave-end:chirp' },
        { do: 'wait', ms: 400 },
        { do: 'say', text: 'birdChip', who: 'bird' },
        { do: 'cue', cue: 'cave-end:off' },
        { do: 'wait', ms: 900 },
        { do: 'say', text: 'caveBird' },
        { do: 'walk', x: 'goal' }
    ],
    // The dawn's opening (M12 step 9; M15: down from the hill, no boat any more; 2026-12-19: down the dewy bank on its belly
    // first, `slide` as in level 2, off the lip onto the level's spawn): a breath, a sniff of the air, the line.
    'dawn-home': [
        { do: 'slide', ms: 1000 },
        { do: 'wait', ms: 500 },
        { do: 'face', dir: 1 },
        { do: 'wait', ms: 300 },
        { do: 'cue', cue: 'sniff' },
        { do: 'pose', anim: ANIM.CAT_SNIFF, ms: 1400 },
        { do: 'pose', anim: null, ms: 300 },
        { do: 'say', text: 'smellHome', mood: 'happy' }
    ],
    // The owl boss's arena (2026-12-20): as the walls close, the owl on its spot hoots at the cat and speaks; the cat
    // answers; then the fight. Once a level start (not again after a death). Cues: OWL_BOSS.CUE.
    'owl-arena': [
        { do: 'face', dir: 1 },
        { do: 'wait', ms: 400 },
        { do: 'cue', cue: 'owl-boss-hoot' },
        { do: 'wait', ms: 800 },
        { do: 'say', text: 'owlArena', who: 'owl', mood: 'sly' },
        { do: 'say', text: 'catGoHome', mood: 'sad' },
        { do: 'wait', ms: 300 }
    ],
    // The finale (2026-12-20): the owl's last life is gone, it lies dazed in the ground; the blue bird flies in onto its
    // head and pecks it, the owl gives up and flies off, the bird hops over to the cat, the cat thanks it, and the bird
    // flies on ahead to the cottage. The birds are made when it starts (Game.startBossFinale(): `boss-bird` on the owl's
    // head, its `next` `boss-bird-cat` by the cat).
    'owl-defeat': [
        { do: 'wait', ms: 500 },
        { do: 'cue', cue: 'boss-bird:in' },
        { do: 'wait', ms: 1500 },
        { do: 'cue', cue: 'boss-bird:peck' },
        { do: 'wait', ms: 1000 },
        { do: 'say', text: 'owlGiveUp', who: 'owl', mood: 'calm' },
        { do: 'cue', cue: 'owl-boss-flee' },
        { do: 'cue', cue: 'boss-bird:off' },
        { do: 'wait', ms: 1400 },
        { do: 'say', text: 'catThanksBird', mood: 'happy' },
        { do: 'cue', cue: 'boss-bird-cat:chirp' },
        { do: 'wait', ms: 300 },
        { do: 'say', text: 'birdChip', who: 'bird' },
        { do: 'cue', cue: 'boss-bird-cat:off' },
        { do: 'wait', ms: 900 }
    ],
    // The hill's opening (M15 step 3): out of the boat (Tiled `place` boat) onto the jetty; the firefly comes off the
    // lantern, says goodbye and flies home to its swarm; the bird chirps and flies up the hill; an owl hoots far off.
    // The hilltop (M15 step 9; Tiled `scene` on the summit past the ravine's vine, `landing`; since 2026-12-18 no owl, it
    // leads into the sled ride): the cat walks to the old signpost (place `signpost`; the same one the sled ride starts
    // by), smoke rises from a chimney in the valley, the bird flies in onto the sign and chirps, the cat reads the sign,
    // the bird flies off down the far side and the cat follows it into the goal (the level is over).
    // The slope's foot (2026-12-18): the cat lands on the slope (Tiled `scene` cols 44–46, `landing`); the owl waiting on
    // the dry tree (`owl-perch` 'owl-wake', `perched`) hoots, says its line and flies off up the hill; from here on it
    // hunts the cat (its `owl-sky` stretches).
    'owl-wake': [
        { do: 'face', dir: 1 },
        { do: 'wait', ms: 400 },
        { do: 'cue', cue: 'owl-wake-hoot' },
        { do: 'wait', ms: 800 },
        { do: 'say', text: 'owlAgain', who: 'owl', mood: 'sly' },
        { do: 'cue', cue: 'owl-wake-off' },
        { do: 'wait', ms: 1400 }
    ],
    'hill-top': [
        { do: 'walk', x: 'signpost' },
        { do: 'face', dir: 1 },
        { do: 'cue', cue: 'smoke' },
        { do: 'wait', ms: 300 },
        { do: 'cue', cue: 'hill-top:in' },
        { do: 'wait', ms: 1500 },
        { do: 'cue', cue: 'hill-top:chirp' },
        { do: 'wait', ms: 600 },
        { do: 'say', text: 'hillSign', mood: 'happy' },
        { do: 'cue', cue: 'hill-top:chirp' },
        { do: 'wait', ms: 400 },
        { do: 'cue', cue: 'hill-top:off' },
        { do: 'wait', ms: 700 },
        { do: 'walk', x: 'goal' }
    ],
    'hill-landing': [
        { do: 'place', x: 'boat' },
        { do: 'wait', ms: 600 },
        { do: 'jump', x: 'spawn' },
        { do: 'wait', ms: 300 },
        { do: 'face', dir: -1 },
        { do: 'cue', cue: 'firefly-bye' },
        { do: 'wait', ms: 1100 },
        { do: 'say', text: 'fireflyBye', who: 'firefly' },
        { do: 'say', text: 'catThanksFirefly', mood: 'happy' },
        { do: 'cue', cue: 'firefly-home' },
        { do: 'wait', ms: 1800 },
        { do: 'face', dir: 1 },
        { do: 'wait', ms: 300 },
        { do: 'cue', cue: 'hill-start:chirp' },
        { do: 'wait', ms: 500 },
        { do: 'say', text: 'birdChip', who: 'bird' },
        { do: 'cue', cue: 'hill-start:off' },
        { do: 'wait', ms: 1200 },
        { do: 'cue', cue: 'owl-far' },
        { do: 'wait', ms: 900 },
        { do: 'say', text: 'hillHigh', mood: 'sad' },
        { do: 'say', text: 'hillGuard', mood: 'sad' }
    ],
    // The sled ride's opening (M16 step 10): on foot on the summit by the old sled (Tiled `place` sled-find, just behind it);
    // to the edge by the signpost (summit-edge), the view glides down the hill to the chimney smoke far off, the line; the
    // bird flies in and sits on the sled (bird `sled-find`: arrives, opening, down), chirps; the cat turns, finds the sled,
    // the bird flies off down the hill; the cat pushes the sled to the spawn (sled-pushed = the spawn - PUSH_DX) and
    // jumps on it (cue board: from here it rides).
    'sled-find': [
        { do: 'place', x: 'sled-find' },
        { do: 'wait', ms: 500 },
        { do: 'walk', x: 'summit-edge' },
        { do: 'wait', ms: 300 },
        { do: 'camera', dx: 100, ms: 1600 },
        { do: 'wait', ms: 900 },
        { do: 'say', text: 'sledFar', mood: 'sad' },
        { do: 'cue', cue: 'sled-find:in' },
        { do: 'wait', ms: 1500 },
        { do: 'cue', cue: 'sled-find:chirp' },
        { do: 'wait', ms: 300 },
        { do: 'face', dir: -1 },
        { do: 'wait', ms: 500 },
        { do: 'say', text: 'birdChip', who: 'bird' },
        { do: 'say', text: 'sledFound', mood: 'happy' },
        { do: 'cue', cue: 'sled-find:off' },
        { do: 'wait', ms: 700 },
        { do: 'walk', x: 'sled-find' },
        { do: 'face', dir: 1 },
        { do: 'wait', ms: 300 },
        { do: 'cue', cue: SLED_STORY.CUE.PUSH },
        { do: 'walk', x: 'sled-pushed' },
        { do: 'wait', ms: 300 },
        { do: 'jump', x: 'spawn' },
        { do: 'cue', cue: SLED_STORY.CUE.BOARD }
    ],
    // The sled ride's end (M16 step 10; Tiled `scene` in the leaf pile at the foot): the sled stops dead in the leaves, the
    // cat flies out over them (to the place sled-out), shakes the leaves off, the line; the bird (`sled-end`, by the goal) chirps and flies off toward
    // the smoke; the cat walks into the goal (the level is over).
    'sled-end': [
        { do: 'cue', cue: SLED_STORY.CUE.STOP },
        { do: 'jump', x: 'sled-out' },
        { do: 'wait', ms: 300 },
        { do: 'pose', anim: ANIM.CAT_SHAKE, ms: 900 },
        { do: 'pose', anim: null, ms: 200 },
        { do: 'say', text: 'sledLeaves', mood: 'happy' },
        { do: 'cue', cue: 'sled-end:chirp' },
        { do: 'wait', ms: 500 },
        { do: 'cue', cue: 'sled-end:off' },
        { do: 'wait', ms: 900 },
        { do: 'face', dir: 1 },
        { do: 'walk', x: 'goal' }
    ],
    // The night's opening (M14 step 10): a few steps into the dark (Tiled `place` web-near), a look back the way it came,
    // then ahead at the little light in the web, the line. The cat frees the firefly itself (the claw).
    'night-web': [
        { do: 'wait', ms: 500 },
        { do: 'walk', x: 'web-near' },
        { do: 'wait', ms: 500 },
        { do: 'face', dir: -1 },
        { do: 'wait', ms: 700 },
        { do: 'face', dir: 1 },
        { do: 'wait', ms: 600 },
        { do: 'say', text: 'nightDark', mood: 'sad' }
    ],
    // The web torn (M14 step 10): the firefly flies to the cat and thanks it; they go on together.
    'firefly-free': [
        { do: 'wait', ms: 700 },
        { do: 'say', text: 'fireflyThanks', who: 'firefly' },
        { do: 'say', text: 'fireflyHome', mood: 'sad' },
        { do: 'say', text: 'fireflyTogether', who: 'firefly' },
        { do: 'wait', ms: 200 }
    ],
    // The hill over the lake (the night's end): the swarm comes, the night lifts, the boat is seen down by the water.
    'swarm-lake': [
        { do: 'walk', x: 'hilltop' },
        { do: 'face', dir: 1 },
        { do: 'wait', ms: 500 },
        { do: 'cue', cue: 'swarm' },
        { do: 'wait', ms: 2400 },
        { do: 'say', text: 'fireflySwarm', who: 'firefly' },
        { do: 'wait', ms: 1200 },
        { do: 'say', text: 'catBoat', mood: 'happy' },
        { do: 'wait', ms: 200 }
    ],
    // Down at the shore (back from the dusk forest, M14): the bird lands on the boat's bow, chirps, the cat chatters back,
    // the firefly sits on the lantern and the cat jumps into the boat (the goal: the level is over).
    'boat-bird': [
        { do: 'walk', x: 'shore' },
        { do: 'face', dir: 1 },
        { do: 'cue', cue: 'bird-boat:in' },
        { do: 'wait', ms: 1500 },
        { do: 'cue', cue: 'bird-boat:chirp' },
        { do: 'wait', ms: 500 },
        { do: 'say', text: 'birdChip', who: 'bird' },
        { do: 'say', text: 'catChatter', mood: 'chatter' },
        { do: 'say', text: 'fireflyLantern', who: 'firefly' },
        { do: 'cue', cue: 'firefly-lantern' },
        { do: 'wait', ms: 1000 },
        { do: 'jump', x: 'goal' }
    ],
    // Level 3's opening (M13 step 8): the bear asleep in its den (zZz); the cat creeps down the tunnel toward the eye,
    // whispers, sneaks past it, kicks a pebble loose; the bear opens its eyes, the cat looks back, the bear rears up and
    // roars; the cat turns and darts to where the run starts (the run begins as the scene ends).
    'bear-den': [
        { do: 'pose', anim: CHASE.DEN.POSE.SNEAK, ms: 700 },
        { do: 'move', x: 92, z: -190, ms: 2600 },
        { do: 'say', text: 'denHush' },
        { do: 'move', x: 80, z: -40, ms: 2800 },
        { do: 'cue', cue: CHASE.DEN.CUE.PEBBLE },
        { do: 'wait', ms: 800 },
        { do: 'cue', cue: CHASE.DEN.CUE.WAKE },
        { do: 'pose', anim: CHASE.DEN.POSE.BACK, ms: 800 },
        { do: 'cue', cue: CHASE.DEN.CUE.ROAR },
        { do: 'say', text: 'denRoar', who: 'bear', mood: 'angry' },
        { do: 'pose', anim: null, ms: 150 },
        { do: 'move', x: 0, z: 0, ms: 450 }
    ]
};

/**
 * The blue bird inside a level (M12 step 9; src/core/birdFlight.ts, src/entities/PerchBird.ts): a Tiled point `bird` =
 * where its feet rest, its name = its id. Bool properties: `arrives` = away until the cue `<id>:in` (flies in from
 * ARRIVE_FROM, px from the perch), `opening` = there only while the level's opening plays. Cues `<id>:chirp`, `<id>:off`
 * (flies off towards LEAVE_TO). Never touches the cat.
 */
export const BIRD_PROP = {
    ARRIVE_MS: 1300,
    LEAVE_MS: 1400,
    LIFT_PX: 18,
    ARRIVE_FROM: { DX: 200, DY: -130 },
    LEAVE_TO: { DX: 360, DY: -190 },
    ARRIVES_PROPERTY: 'arrives',
    OPENING_PROPERTY: 'opening',
    // M15 step 9: a bird that `waits` sits on its perch until the cat comes within NEAR_X / NEAR_Y px of it, chirps, and
    // CHIRP_MS later flies off; to the bird its string property `next` names (and that one is there from then on: one bird
    // waiting ahead all the way up), at FLY_PX_S (never quicker than LEAVE_MS). A bird with the bool property `down` flies off
    // down and on (LEAVE_DOWN: into the valley beyond the hilltop).
    WAITS_PROPERTY: 'waits',
    NEXT_PROPERTY: 'next',
    DOWN_PROPERTY: 'down',
    // Int properties: its own way off, px from the perch (2026-12-11, level 2's bird: into the tunnel, not up through rock).
    LEAVE_DX_PROPERTY: 'leaveDx',
    LEAVE_DY_PROPERTY: 'leaveDy',
    WAIT: { NEAR_X: 96, NEAR_Y: 120, CHIRP_MS: 500, FLY_PX_S: 320 },
    LEAVE_DOWN: { DX: 140, DY: 170 },
    CUE: { IN: 'in', CHIRP: 'chirp', OFF: 'off', PECK: 'peck' }
} as const;

/**
 * The owl at the end of level 1 (M12 step 6; src/core/owlChase.ts, src/entities/PerchOwl.ts): a Tiled point `owl` = where
 * its feet grip the branch of its tree (ASSETS.OWL_TREE, drawn behind the cat). It sleeps (zZz) until the scene's cues
 * wake it and send it diving to BRAKE (px before the goal's left edge, its feet above the goal's bottom), where it brakes
 * and flies off towards LEAVE (from the perch). The boss's side-owl sprite × SCALE; never touches the cat.
 */
export const OWL_CHASE = {
    WAKE_MS: 400,
    HOOT_MS: 700,
    DIVE_MS: 1150,
    BRAKE_MS: 450,
    LEAVE_MS: 1100,
    DIP_PX: 16,
    BRAKE_BACK_PX: 10,
    BRAKE: { BEFORE_GOAL_PX: 56, HEIGHT_PX: 18 },
    LEAVE: { DX: -280, DY: -200 },
    FLAP_MS: 110,
    SCALE: 2,
    HEAD: { X: 8, Y: -40 },     // where its zZz start, from its feet (facing right)
    WAKE_CUE: 'owl-wake',
    DIVE_CUE: 'owl-dive'
} as const;

const G = STORY.GROUND_Y;
export const STORY_SHOTS: Partial<Record<StoryId, readonly BeatDef[]>> = {
    intro: [
        // "One quiet afternoon a little blue bird landed by the cottage." The cat dozes on the doorstep; the bird flies
        // in from the right, lands in front of it and sings.
        {
            set: 'home', ms: 6200,
            actors: {
                cat: [{ t: 0, x: 116, y: G, anim: ANIM.CAT_SLEEP }],
                bird: [
                    { t: 0, x: 520, y: 40, anim: ANIM.BIRD_FLY, flip: true }, { t: 1200, x: 410, y: 70 },
                    { t: 2200, x: 310, y: 120 }, { t: 2900, x: 262, y: G, anim: ANIM.BIRD_SIT },
                    { t: 3400, x: 262, y: G, anim: ANIM.BIRD_CHIRP }, { t: 4200, x: 262, y: G, anim: ANIM.BIRD_SIT },
                    { t: 5000, x: 262, y: G, anim: ANIM.BIRD_CHIRP }, { t: 5800, x: 262, y: G, anim: ANIM.BIRD_SIT }
                ]
            },
            cues: [{ t: 3400, event: 'chirp' }, { t: 5000, event: 'chirp' }]
        },
        // "The cat ran after it — deep into the forest." The bird shakes a feather loose, the cat wakes, the bird flies
        // off into the forest and the cat runs after it.
        {
            set: 'home', ms: 6000,
            actors: {
                cat: [
                    { t: 0, x: 116, y: G, anim: ANIM.CAT_SLEEP }, { t: 1500, x: 116, y: G, anim: ANIM.CAT_IDLE },
                    { t: 2900, x: 116, y: G, anim: ANIM.CAT_RUN }, { t: 4800, x: 540, y: G }
                ],
                bird: [
                    { t: 0, x: 262, y: G, anim: ANIM.BIRD_SIT, flip: true }, { t: 300, x: 262, y: G, anim: ANIM.BIRD_RUFFLE },
                    { t: 1300, x: 262, y: G, anim: ANIM.BIRD_SIT }, { t: 2300, x: 262, y: G - 4, anim: ANIM.BIRD_FLY, flip: false },
                    { t: 2900, x: 330, y: 110 }, { t: 3700, x: 420, y: 70 }, { t: 4500, x: 520, y: 40 }
                ],
                feather: [
                    { t: 300, x: 262, y: 160, anim: ANIM.STORY_FEATHER }, { t: 700, x: 250, y: 150 }, { t: 1200, x: 240, y: 160 },
                    { t: 1700, x: 232, y: 166 }, { t: 2100, x: 228, y: G - 6 }
                ]
            },
            cues: [{ t: 2300, event: 'chirp' }]
        },
        // "When night fell, the cat curled up in a thicket and fell asleep." Deep in the forest at dusk the cat runs in,
        // stops at a thicket and curls up in it.
        {
            set: 'forest', ms: 6500, dark: [0.1, 0.72],
            actors: {
                cat: [
                    { t: 0, x: -30, y: G, anim: ANIM.CAT_RUN }, { t: 1800, x: 304, y: G, anim: ANIM.CAT_IDLE },
                    { t: 2900, x: 304, y: G, anim: ANIM.CAT_SLEEP }
                ]
            }
        }
    ],
    night: [
        // "The blue bird vanished among the trees of the deep woods." The bird flies on ahead into the trees, the cat runs
        // after it and stops, looking up where it went.
        {
            set: 'woods', ms: 5200, dark: [0.15, 0.35],
            actors: {
                bird: [
                    { t: 0, x: 200, y: 90, anim: ANIM.BIRD_FLY }, { t: 1200, x: 330, y: 70 }, { t: 2400, x: 470, y: 40 },
                    { t: 2900, x: 520, y: 30 }
                ],
                cat: [
                    { t: 0, x: -30, y: G, anim: ANIM.CAT_RUN }, { t: 2200, x: 250, y: G, anim: ANIM.CAT_IDLE }
                ]
            },
            cues: [{ t: 400, event: 'chirp' }]
        },
        // "It was so dark in there that the cat could not see a step ahead." The dark closes in round the cat.
        {
            set: 'woods', ms: 5000, dark: [0.35, 0.92],
            actors: {
                cat: [
                    { t: 0, x: 250, y: G, anim: ANIM.CAT_IDLE }, { t: 1600, x: 250, y: G, anim: ANIM.CAT_IDLE, flip: true },
                    { t: 2800, x: 250, y: G, anim: ANIM.CAT_IDLE, flip: false }
                ]
            }
        }
    ],
    epilogue: [
        // "After its long journey, the cat was home at last, by its bowl." The cat laps from its bowl by the open door.
        {
            set: 'homecoming', ms: 4500,
            actors: { cat: [{ t: 0, x: 152, y: G, anim: ANIM.CAT_EAT, flip: true }] }
        },
        // "The little blue bird landed on the windowsill, the cat's new friend." The bird flies in and lands on the sill;
        // the cat looks up from the bowl at it; the bird sings.
        {
            set: 'homecoming', ms: 6500,
            actors: {
                cat: [{ t: 0, x: 152, y: G, anim: ANIM.CAT_EAT, flip: true }, { t: 2600, x: 152, y: G, anim: ANIM.CAT_IDLE }],
                bird: [
                    { t: 0, x: 520, y: 30, anim: ANIM.BIRD_FLY, flip: true }, { t: 1200, x: 300, y: 70 },
                    { t: 2200, x: 140, y: 120 }, { t: 2900, x: 82, y: 150, anim: ANIM.BIRD_SIT, flip: false },
                    { t: 3500, x: 82, y: 150, anim: ANIM.BIRD_CHIRP }, { t: 4300, x: 82, y: 150, anim: ANIM.BIRD_SIT },
                    { t: 5100, x: 82, y: 150, anim: ANIM.BIRD_CHIRP }, { t: 5900, x: 82, y: 150, anim: ANIM.BIRD_SIT }
                ]
            },
            cues: [{ t: 3500, event: 'chirp' }, { t: 5100, event: 'chirp' }]
        }
    ]
};

/** |vx| above this (px/s) on the ground plays the run animation. */
export const RUN_ANIM_THRESHOLD = 10;
