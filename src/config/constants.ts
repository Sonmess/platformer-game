// All tunable values live here (see CLAUDE.md). Logical resolution per docs/decisions/0002.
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
    EFFECTS: 20
} as const;

/**
 * Sound effects: project-owned 8-bit WAVs from tools/sfx.mjs (each normalised to full scale, so
 * loudness is balanced here). `detune` = random pitch spread in cents, so repeats don't drone.
 */
export const AUDIO = {
    MASTER_VOLUME: 0.6,
    SFX: {
        JUMP: { key: 'sfx-jump', url: 'assets/own/sfx/jump.wav', volume: 0.35, detune: 60 },
        LAND: { key: 'sfx-land', url: 'assets/own/sfx/land.wav', volume: 0.5, detune: 80 },    // × impact strength
        COIN: { key: 'sfx-coin', url: 'assets/own/sfx/coin.wav', volume: 0.45, detune: 0 },
        LIFE: { key: 'sfx-life', url: 'assets/own/sfx/life.wav', volume: 0.5, detune: 0 },
        GROW: { key: 'sfx-grow', url: 'assets/own/sfx/grow.wav', volume: 0.5, detune: 0 },
        SHRINK: { key: 'sfx-shrink', url: 'assets/own/sfx/shrink.wav', volume: 0.5, detune: 0 },
        CHECKPOINT: { key: 'sfx-checkpoint', url: 'assets/own/sfx/checkpoint.wav', volume: 0.5, detune: 0 },
        DIE: { key: 'sfx-die', url: 'assets/own/sfx/die.wav', volume: 0.5, detune: 0 },
        GOAL: { key: 'sfx-goal', url: 'assets/own/sfx/goal.wav', volume: 0.55, detune: 0 },
        GAME_OVER: { key: 'sfx-gameover', url: 'assets/own/sfx/gameover.wav', volume: 0.55, detune: 0 },
        SCARE: { key: 'sfx-scare', url: 'assets/own/sfx/scare.wav', volume: 0.45, detune: 80 },
        CRACK: { key: 'sfx-crack', url: 'assets/own/sfx/crack.wav', volume: 0.4, detune: 60 },
        CRUMBLE: { key: 'sfx-crumble', url: 'assets/own/sfx/crumble.wav', volume: 0.45, detune: 60 },
        MEOW: { key: 'sfx-meow', url: 'assets/own/sfx/meow.wav', volume: 0.5, detune: 70 },
        CLAW: { key: 'sfx-claw', url: 'assets/own/sfx/claw.wav', volume: 0.4, detune: 120 },
        FLEE: { key: 'sfx-flee', url: 'assets/own/sfx/flee.wav', volume: 0.45, detune: 80 },
        HISS: { key: 'sfx-hiss', url: 'assets/own/sfx/hiss.wav', volume: 0.4, detune: 60 },
        SPRAY: { key: 'sfx-spray', url: 'assets/own/sfx/spray.wav', volume: 0.45, detune: 60 },
        GRAB: { key: 'sfx-grab', url: 'assets/own/sfx/grab.wav', volume: 0.4, detune: 80 },
        CLIMB: { key: 'sfx-climb', url: 'assets/own/sfx/climb.wav', volume: 0.25, detune: 150 },
        RUMBLE: { key: 'sfx-rumble', url: 'assets/own/sfx/rumble.wav', volume: 0.45, detune: 80 },
        SHATTER: { key: 'sfx-shatter', url: 'assets/own/sfx/shatter.wav', volume: 0.45, detune: 100 },
        BAT: { key: 'sfx-bat', url: 'assets/own/sfx/bat.wav', volume: 0.4, detune: 120 },
        SCREECH: { key: 'sfx-screech', url: 'assets/own/sfx/screech.wav', volume: 0.45, detune: 80 },
        DOOR: { key: 'sfx-door', url: 'assets/own/sfx/door.wav', volume: 0.5, detune: 0 },
        DOOR_SHUT: { key: 'sfx-door-shut', url: 'assets/own/sfx/door-shut.wav', volume: 0.5, detune: 0 },
        MENU_MOVE: { key: 'sfx-menu-move', url: 'assets/own/sfx/menu-move.wav', volume: 0.35, detune: 0 },
        MENU_SELECT: { key: 'sfx-menu-select', url: 'assets/own/sfx/menu-select.wav', volume: 0.4, detune: 0 },
        SECRET: { key: 'sfx-secret', url: 'assets/own/sfx/secret.wav', volume: 0.45, detune: 0 },
        TREASURE: { key: 'sfx-treasure', url: 'assets/own/sfx/treasure.wav', volume: 0.5, detune: 0 },
        HOP: { key: 'sfx-hop', url: 'assets/own/sfx/hop.wav', volume: 0.45, detune: 80 },
        SPLASH: { key: 'sfx-splash', url: 'assets/own/sfx/splash.wav', volume: 0.45, detune: 100 },
        CRASH: { key: 'sfx-crash', url: 'assets/own/sfx/crash.wav', volume: 0.55, detune: 60 },
        BUOY: { key: 'sfx-buoy', url: 'assets/own/sfx/buoy.wav', volume: 0.45, detune: 0 },
        FALL: { key: 'sfx-fall', url: 'assets/own/sfx/fall.wav', volume: 0.45, detune: 0 },
        PLUNGE: { key: 'sfx-plunge', url: 'assets/own/sfx/plunge.wav', volume: 0.6, detune: 0 },
        BEAVER: { key: 'sfx-beaver', url: 'assets/own/sfx/beaver.wav', volume: 0.4, detune: 120 },
        DIVE: { key: 'sfx-dive', url: 'assets/own/sfx/dive.wav', volume: 0.5, detune: 80 },
        WHIRL: { key: 'sfx-whirl', url: 'assets/own/sfx/whirl.wav', volume: 0.45, detune: 60 },
        SNAP: { key: 'sfx-snap', url: 'assets/own/sfx/snap.wav', volume: 0.5, detune: 0 },
        SNIFF: { key: 'sfx-sniff', url: 'assets/own/sfx/sniff.wav', volume: 0.35, detune: 120 },
        GNAW: { key: 'sfx-gnaw', url: 'assets/own/sfx/gnaw.wav', volume: 0.35, detune: 120 },
        DRINK: { key: 'sfx-drink', url: 'assets/own/sfx/drink.wav', volume: 0.35, detune: 80 },
        HOOT: { key: 'sfx-hoot', url: 'assets/own/sfx/hoot.wav', volume: 0.45, detune: 40 }
    },
    // Background loops from tools/music.mjs, one per level (LevelDef.music); one instance each for the whole game.
    MUSIC: { key: 'music-forest', url: 'assets/own/music/forest.wav', volume: 0.4, pausedVolume: 0.12 } as MusicTrack,
    CAVE_MUSIC: { key: 'music-cave', url: 'assets/own/music/cave.wav', volume: 0.45, pausedVolume: 0.12 } as MusicTrack,
    DUSK_MUSIC: { key: 'music-dusk', url: 'assets/own/music/dusk.wav', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    RIVER_MUSIC: { key: 'music-river', url: 'assets/own/music/river.wav', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    DAWN_MUSIC: { key: 'music-dawn', url: 'assets/own/music/dawn.wav', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    // The owl boss fight (level 5): a tense loop while the arena is closed; the level's track comes back after it.
    BOSS_MUSIC: { key: 'music-boss', url: 'assets/own/music/boss.wav', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    // The title screen: the game's theme, wistful (a lost cat looking for home). The ending screen: warm and relieved.
    TITLE_MUSIC: { key: 'music-title', url: 'assets/own/music/title.wav', volume: 0.45, pausedVolume: 0.12 } as MusicTrack,
    ENDING_MUSIC: { key: 'music-ending', url: 'assets/own/music/ending.wav', volume: 0.42, pausedVolume: 0.12 } as MusicTrack,
    MUSIC_FADE_MS: 1200,        // a different level's track crossfades over this long
    // Coins picked up in quick succession climb in pitch (a combo).
    COIN_COMBO: { windowMs: 700, stepCents: 100, maxSteps: 5 },
    // Precious feathers ring higher (cents added to the pickup sound).
    FEATHER_PITCH: { normal: 0, silver: 400, gold: 700 },
    LOG_SIZE: 20            // recently played keys kept for the test API
} as const;

export interface MusicTrack
{
    key: string;
    url: string;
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
    OWL_BOSS: { LAND_BITS: 14, LAND_SHAKE_MS: 120, LAND_SHAKE: 0.004, HIT_FEATHERS: 10, HIT_SHAKE_MS: 90, HIT_SHAKE: 0.003 }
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

export interface ParallaxLayerDef
{
    key: string;
    url: string;
    factor: number;         // 0 = fixed to the screen, 1 = moves with the world
    fillBelow?: number;
    gap?: number;
    flip?: boolean;
    tint?: number;
    /** The dawn (level 5): the tint (and the fill below) blend toward these as the level goes on. */
    tintTo?: number;
    fillBelowTo?: number;
    /** Shown more and more as the level goes on (alpha 0 → 1): the sunrise sky over the night sky. */
    fadeIn?: boolean;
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
export const BOULDER = {
    ART: { key: 'dawn-boulder', url: 'assets/own/dawn/boulder.png', frameWidth: 32, frameHeight: 32 },
    HITS: 3,
    SHAKE: { MS: 160, PX: 2 },
    BURST: { CHUNKS: 10, SPREAD_PX: 26, FALL_PX: 14, MS: 650, COLORS: [0xa89888, 0x887868, 0xc8b8a8, 0x6a5a4e] }
} as const;

/**
 * The owl boss before the cottage (M7, level 5; src/core/owlBoss.ts, src/entities/OwlBoss.ts): a Tiled rectangle `arena`
 * (one screen wide) and a point `owlBoss` in it (where it waits, its feet; also the height it circles at). When the cat is
 * START_INSET_PX inside the arena the camera pans to it and locks, invisible walls close both sides and the fight starts.
 * The owl circles, hovers over the cat, marks the spot (a hoot and a mark on the ground) and dives at it; its talons then
 * stick in the ground for STUCK_MS, the only time the claw hurts it. Three lives (HUD icons); circling gets shorter with
 * each lost one, the last life dives twice in a row. A meow does nothing to it. Beaten, it flees and the walls open; if the
 * cat dies, the fight starts over (full lives) when it comes back. The sprite is the side owl × SCALE.
 */
export const OWL_BOSS = {
    HP: 3,
    CIRCLE_MS: [700, 1100, 1600] as readonly number[],     // by lives left: 1, 2, 3
    CIRCLE_SPEED: 70,
    AIM_MS: 900,
    AIM_SPEED: 110,
    LOCK_MS: 550,
    DIVE_MS: 420,
    STUCK_MS: 1600,
    HURT_MS: 700,
    RISE_SPEED: 90,
    FLEE_MS: 1200,
    LAST_DIVES: 2,
    MARGIN: 24,
    FEET: 10,                   // half the hitbox: it stands on the ground with its feet
    FLEE: { dx: 320, dy: -240 },
    WIDTH: 26, HEIGHT: 20,      // hitbox
    SCALE: 2,
    START_INSET_PX: 48,         // the cat this far into the arena starts the fight
    WALL_PX: 16,
    LOCK_PAN_MS: 500,           // the camera glides onto the arena, then locks there
    MARK: { COLOR: 0xff6a2a, ALPHA: 0.85, WIDTH: 36, HEIGHT: 7, PULSE_MS: 160 },
    HURT_BLINK_MS: 70,
    FLAP_MS: 120,
    HUD_GAP: 2
};

/**
 * The way home (M7 step 7): the cottage at the end of the last level (`PlatformLevelDef.home`, art from tools/dawn.mjs),
 * its door's centre on the goal's centre, its bottom on the goal's bottom, a fence on both sides and smoke from the
 * chimney. Touching the goal (src/core/homecoming.ts): the controls go off, the cat walks to the door, the door opens
 * (warm light), the cat steps in (fades and shrinks a little), the door shuts, the screen fades to the Ending scene.
 */
export const HOME = {
    COTTAGE: { key: 'dawn-cottage', url: 'assets/own/dawn/cottage.png', frameWidth: 112, frameHeight: 104, DOOR_X: 56, SHUT: 0, OPEN: 1 },
    FENCE: { key: 'dawn-fence', url: 'assets/own/dawn/fence.png', WIDTH: 32, LEFT: 3, RIGHT: 1, OVERLAP_PX: 6 },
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
    SUMMARY_MS: 7000,           // the summary stays this long, then the credits rise into its place
    SWAP_MS: 500,               // the summary fades out
    CREDITS_RISE_MS: 3500,
    CREDITS_SPACING: 6,         // px between credit lines
    TEXT: {
        TITLE: 'Mačka je doma!',
        COINS: 'Pierka',
        TREASURES: 'Zlaté rybičky',
        LIVES: 'Životy',
        TIME: 'Čas cesty',
        BACK: 'Enter = úvodná obrazovka',
        BACK_TOUCH: 'ťukni = úvodná obrazovka',
        // Matches public/assets/CREDITS.md. The first line is the game's name (24px); the rest 16px, so no capitals with
        // carons, and "cc0" in lowercase (a capital C reads as "0" in this font). Each fits the column on one line.
        CREDITS: [
            'Lost Cat',
            'grafika, zvuky a hudba: vlastné',
            'les a bodáky: Luis Zuno, cc0',
            'písmo: Stefie Justprince, OFL',
            'engine: Phaser 4',
            'ďakujeme za hranie!'
        ]
    }
} as const;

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
    bat: { dx: 70, dy: -110, hopPx: 0, animScale: 2.5 }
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
    RETURN_SPEED: 80            // px/s back to the branch when scared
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
    START: 3,
    MAX: 9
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
    YARN_TYPE: 'yarn',              // point = a yarn ball power-up
    BOULDER_TYPE: 'boulder',        // rectangle = a boulder the claw breaks (3 hits), closing a hidden room
    ARENA_TYPE: 'arena',            // rectangle = the owl boss's arena (one screen wide; the camera locks to it)
    OWL_BOSS_TYPE: 'owlBoss',       // point = where the boss owl waits (its feet), inside the arena
    VINE_TYPE: 'vine',              // rectangle = the climbable vine (drawn centred, hanging from its top)
    TRUNK_TYPE: 'trunk',            // rectangle = the climbable trunk, bottom edge on the ground; a crown on top
    STALACTITE_TYPE: 'stalactite',  // point = where it hangs (top centre), falls straight down
    BAT_TYPE: 'bat',                // point = where a bat hangs (its feet, under a branch stub)
    SECRET_TYPE: 'secret',          // rectangle = rock that is not really there (a secret room behind a wall)
    TREASURE_TYPE: 'treasure',      // point = a golden fish
    GOAL_TYPE: 'goal'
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
    name: string;               // shown to the player (Slovak)
    map: string;                // tilemap cache key = key in LEVEL_MAPS
    tiles: { key: string; url: string };
    crumble: { key: string; url: string };
    parallax: readonly ParallaxLayerDef[];
    skyColor: string;
    music: MusicTrack;
    /**
     * Art drawn around the goal, e.g. the cave's moonlit way out: its bottom-right corner on the goal's (`at: 'goal'`,
     * the default) or on the level's bottom-right corner (`'mapEnd'`, e.g. the lake with the boat). Fireflies drift by it.
     */
    exit?: { key: string; url: string; at?: 'goal' | 'mapEnd' };
    /**
     * Art at the level's start: standing on the floor at its left edge (`at: 'spawn'`, the default, e.g. the cave the cat
     * just came out of) or on the level's bottom-left corner (`'mapStart'`, e.g. the jetty with the boat over the water).
     */
    entrance?: { key: string; url: string; at?: 'spawn' | 'mapStart' };
    /** A sun rising as the level goes on (with `tintTo` / `fadeIn` layers: the dawn). */
    sun?: SunDef;
    /** The cottage at the goal (HOME): reaching it ends the game with the homecoming and the Ending scene. */
    home?: boolean;
}

/** A boat ride seen from behind the cat (pseudo-3D), played in the River scene; its route is data (RIVER_ROUTES). */
export interface RiverLevelDef
{
    kind: 'river';
    name: string;
    route: string;              // key in RIVER_ROUTES (src/levels/index.ts)
    skyColor: string;
    music: MusicTrack;
}

export type LevelDef = PlatformLevelDef | RiverLevelDef;

export const LEVELS: readonly LevelDef[] = [
    {
        kind: 'platform',
        name: 'Les',
        map: 'level1',
        tiles: { key: 'tiles-grass', url: 'assets/own/tiles/grass.png' },
        crumble: { key: 'crumble-strip-planks', url: 'assets/own/tiles/crumble-planks.png' },
        parallax: PARALLAX.LAYERS,
        skyColor: PARALLAX.SKY_COLOR,
        music: AUDIO.MUSIC
    },
    {
        // Cave terrain (floors: top + middle rows; ceilings: middle + bottom rows, which hang stalactites), cave background.
        kind: 'platform',
        name: 'Jaskyňa',
        map: 'level2',
        tiles: { key: 'tiles-cave', url: 'assets/own/tiles/cave.png' },
        crumble: { key: 'crumble-strip-cave', url: 'assets/own/tiles/crumble-cave.png' },
        parallax: CAVE_PARALLAX.LAYERS,
        skyColor: CAVE_PARALLAX.SKY_COLOR,
        music: AUDIO.CAVE_MUSIC,
        exit: { key: 'exit-arch', url: 'assets/own/exit/exit-arch.png' }
    },
    {
        // The forest at dusk: moonlit grass, cool planks, the dusk sky and tinted forest; it starts at the cave's mouth
        // and ends at a lake, where a boat waits.
        kind: 'platform',
        name: 'Les za súmraku',
        map: 'level3',
        tiles: { key: 'tiles-dusk', url: 'assets/own/tiles/dusk.png' },
        crumble: { key: 'crumble-strip-dusk', url: 'assets/own/tiles/crumble-dusk.png' },
        parallax: DUSK_PARALLAX.LAYERS,
        skyColor: DUSK_PARALLAX.SKY_COLOR,
        music: AUDIO.DUSK_MUSIC,
        entrance: { key: 'entrance-cave', url: 'assets/own/exit/exit-caveMouth.png' },
        exit: { key: 'exit-lake', url: 'assets/own/exit/exit-lake.png', at: 'mapEnd' }
    },
    {
        // The boat ride down the river at night (M6): its own scene, route, art (tools/river.mjs) and boat song.
        kind: 'river',
        name: 'Plavba po rieke',
        route: 'level4',
        skyColor: '#0f0f2a',
        music: AUDIO.RIVER_MUSIC
    },
    {
        // The last level (M7): the forest at dawn (dewy grass, honey planks), from the jetty where the boat landed to the
        // cottage on the hill.
        kind: 'platform',
        name: 'Svitanie',
        map: 'level5',
        tiles: { key: 'tiles-dawn', url: 'assets/own/tiles/dawn.png' },
        crumble: { key: 'crumble-strip-dawn', url: 'assets/own/tiles/crumble-dawn.png' },
        parallax: DAWN_PARALLAX.LAYERS,
        skyColor: DAWN_PARALLAX.SKY_COLOR,
        music: AUDIO.DAWN_MUSIC,
        sun: DAWN_PARALLAX.SUN,
        entrance: { key: 'entrance-jetty', url: 'assets/own/exit/exit-jetty.png', at: 'mapStart' },
        home: true
    }
];

/** A level number (1-based) clamped to the levels that exist. */
export const levelNumber = (n: number): number => Math.min(Math.max(Math.round(n) || 1, 1), LEVELS.length);
/** The definition of level `n` (1-based, clamped). */
export const levelDef = (n: number): LevelDef => LEVELS[levelNumber(n) - 1];
/** The platformer levels (each has a Tiled map, tiles and parallax layers). */
export const PLATFORM_LEVELS: readonly PlatformLevelDef[] = LEVELS.filter((l): l is PlatformLevelDef => l.kind === 'platform');
/** The scene that plays level `n`. */
export const levelScene = (n: number): 'Game' | 'River' => levelDef(n).kind === 'river' ? 'River' : 'Game';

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
    // picked up (rising and fading).
    FEATHER: { WIDTH: 18, DEPTH: 18, FLOAT_PX: 4, BOB_PX: 2, BOB_MS: 900, POP_MS: 380, POP_RISE_PX: 20 },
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
    LANTERN: { FLICKER_MS: 80, MIN: 0.45, GLOW_PX: 10, AT: { x: 16, y: -31 }, CORE: { w: 3, h: 4 }, COLORS: [0xffd27a, 0xffe9a8, 0xffb35a] as const },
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
    HITBOX: 10,             // px, square, centred on the Tiled point
    VALUE_PROPERTY: 'value',
    LIFE_EVERY: 50,         // the level holds 84 points, so a careful run earns one extra life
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
    MEOW_LABEL: 'X mňau',
    MEOW_LABEL_TOUCH: 'mňau',       // on a touch screen there is no X key: the meow has its button
    MEOW_BAR: { WIDTH: 40, HEIGHT: 2, GAP: 2, COLOR: 0xffffff, COOLING_ALPHA: 0.4 },
    // Lives in the top-right corner: one cat head per life. A lost head pops and fades out, a gained one pops in.
    LIVES_GAP: 2,
    LIVES_POP: { SCALE: 1.6, MS: 260 }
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
    TEXT: {
        TITLE: 'Level dokončený!',
        FINAL_TITLE: 'Hra dokončená!',     // after the last level
        COINS: 'Pierka',
        TOTAL: 'Spolu',                    // feather points of the whole run
        TREASURE: 'Poklad',                // only in levels that hide one
        DEATHS: 'Smrti',
        LIVES: 'Životy',
        TIME: 'Čas',
        NEXT_BUTTON: 'Ďalej',                  // the buttons on a touch screen
        NEW_GAME_BUTTON: 'Od začiatku',
        REPLAY_BUTTON: 'Opakovať',              // not "Znova": a capital Z reads as 2 in this font
        BACK_BUTTON: 'Úvod',
        NEXT: 'Enter = ďalší level, R = hrať znova',
        NEW_GAME: 'Enter = hrať od začiatku, R = level znova',
        BACK: 'Esc = úvodná obrazovka'
    }
} as const;

// "Game over" screen after the last life; same look as the results.
export const GAME_OVER = {
    INPUT_DELAY_MS: 900,        // the jingle plays first, and a key mashed while dying must not skip it
    TITLE_SIZE: '32px',
    LINE_SIZE: '16px',
    TEXT: {
        TITLE: 'Koniec hry',
        LINE: 'mačke došli všetky životy',     // lowercase: carons on 16px capitals read as dots
        RETRY_BUTTON: 'Skúsiť znova',          // the buttons on a touch screen
        BACK_BUTTON: 'Úvod',
        RETRY: 'Enter alebo R = skúsiť znova',
        BACK: 'Esc = úvodná obrazovka'
    }
} as const;

// Pause overlay over the frozen level.
export const PAUSE = {
    OVERLAY_COLOR: 0x0d1410,
    OVERLAY_ALPHA: 0.6,
    TITLE_SIZE: '32px',
    LINE_SIZE: '16px',
    LINE_SPACING: 24,
    TEXT: {
        TITLE: 'Pauza',
        RESUME_BUTTON: 'Pokračovať',            // the buttons on a touch screen
        QUIT_BUTTON: 'Úvodná obrazovka',
        RESUME: 'Esc alebo P = pokračovať',
        QUIT: 'Q = úvodná obrazovka',
        MUSIC: 'M = hudba zap./vyp.'
    }
} as const;

// Title screen. Lines starting with a lowercase letter on purpose: carons on 16px capitals read as dots.
export const TITLE = {
    INPUT_DELAY_MS: 300,
    FADE_MS: 250,               // fade out of the title, fade into the level
    DRIFT_SPEED: 40,            // px/s of virtual camera scroll; the parallax layers follow with their factors
    PROMPT_BLINK_MS: 550,       // the pointer at the chosen menu item blinks
    NAME_SIZE: '48px',
    LINE_SIZE: '16px',
    ITEM_SIZE: '24px',
    NAME_Y: 40,
    LINE_GAP: 2,                // extra px between lines on the Controls screen
    // The main menu (M8): items centred under the name; the level choice sits under Play.
    MENU: {
        PLAY_Y: 96, LEVEL_Y: 118, CONTROLS_Y: 148, SETTINGS_Y: 174,
        COLOR: '#ffffff', CHOSEN_COLOR: '#ffe27a', DIM_ALPHA: 0.75,
        POINTER_GAP: 10,        // px between the pointer (a cat head) and the chosen item
        TAP_W: 200, TAP_H: 26,  // tap zones over the items (the level line: its left and right halves choose)
        HINT_Y: 256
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
    // The Settings screen: two volume rows (a label, a bar of STEPS cells, the percentage), Clear progress, Back; the
    // question before clearing (Yes on the left, No on the right) and a short "done" under the rows.
    SETTINGS: {
        LABEL_X: 112, BAR_X: 196, PERCENT_X: 352,
        VALUE_X: 290,           // the touch controls' mode, between arrows (right of its long label)
        ROWS_Y: { music: 48, sfx: 74, touch: 100, clear: 132, back: 156 },
        CELL: { W: 12, H: 10, GAP: 2, ON: 0xffe27a, OFF: 0x3a4a3e, EDGE: 0x000000 },
        ASK_Y: 184, ASK_DETAIL_Y: 202, ANSWERS_Y: 226, ANSWER_DX: 44,
        STATUS_Y: 192, STATUS_MS: 2500,
        HINT_Y: 250
    },
    PANEL: { COLOR: 0x0d1410, ALPHA: 0.7, PADDING: 8 },
    // The background (M8): the platform levels' backgrounds in turn (the boat ride has another view), each SHOW_MS, the
    // last FADE_MS fading into the next; the one fading in is drawn over the other (FRONT_DEPTH), ground strip and all.
    // Ground strips under every text (depth 0); the dawn shown just before full sunrise, so the sun sits beside the name.
    BACKDROP: { SHOW_MS: 8000, FADE_MS: 1500, BACK_DEPTH: -100, FRONT_DEPTH: -60, GROUND_DEPTH: -2, FRONT_GROUND_DEPTH: -1, DAWN_PROGRESS: 0.75 },
    CAT_X: 72,                  // the cat runs in place on the ground strip, left of the menu
    GROUND_ROW: 15,             // same ground line as the level (feet at row 15)
    GROUND_TILES: { TOP: 38, FILL: 45 },    // tileset gids, as in level1.json
    TEXT: {
        NAME: 'Lost Cat',
        PLAY: 'Hrať',
        CONTINUE: 'Pokračovať',     // the highest unlocked level is chosen
        CONTROLS_ITEM: 'Ovládanie',
        SETTINGS_ITEM: 'Nastavenia',
        HINT: 'šípky = výber, Enter = potvrdiť',
        HINT_TOUCH: 'ťukni na položku',
        BACK: 'Esc = späť',
        BACK_TOUCH: '< späť',
        // The Controls screen, top to bottom (y = the row's top). Z is a jump key too, but reads as "2" in this font, and
        // a capital C reads as "0" (so the claw key is a lowercase c).
        CONTROLS: [
            { y: 38, label: 'pohyb' },
            { y: 58, icon: 'run', text: 'beh: šípky alebo A, D' },
            { y: 86, icon: 'jump', text: 'skok: medzerník alebo W, podrž = vyššie' },
            { y: 112, icon: 'climb', text: 'šplhanie: W a S pri liane alebo kmeni' },
            { y: 138, label: 'schopnosti' },
            { y: 158, icon: 'meow', text: 'mňau: X, na chvíľu vyplaší nepriateľov' },
            { y: 184, icon: 'claw', text: 'pazúriky: c, vyženú nepriateľa z levelu' },
            { y: 210, label: 'na lodičke:', text: 'šípky kormidlujú, medzerník skok, X mňau' },
            { y: 229, label: 'ostatné:', text: 'pauza Esc alebo P, hudba M' },
            { y: 248, label: 'cieľ:', text: 'priveď mačku domov a zbieraj pierka' }
        ] as readonly { y: number; label?: string; icon?: 'run' | 'jump' | 'climb' | 'meow' | 'claw'; text?: string }[],
        // The same screen on a touch screen: the buttons instead of the keys.
        CONTROLS_TOUCH: [
            { y: 38, label: 'pohyb' },
            { y: 58, icon: 'run', text: 'beh: kríž vľavo dole, do strán' },
            { y: 86, icon: 'jump', text: 'skok: veľké tlačidlo vpravo, podrž = vyššie' },
            { y: 112, icon: 'climb', text: 'šplhanie: kríž hore a dole pri liane' },
            { y: 138, label: 'schopnosti' },
            { y: 158, icon: 'meow', text: 'mňau: tlačidlo s mačkou' },
            { y: 184, icon: 'claw', text: 'pazúriky: tlačidlo s tromi čiarkami' },
            { y: 210, label: 'na lodičke:', text: 'kríž kormidluje, skok, mňau' },
            { y: 229, label: 'ostatné:', text: 'pauza vpravo hore, hudba v nastaveniach' },
            { y: 248, label: 'cieľ:', text: 'priveď mačku domov a zbieraj pierka' }
        ] as readonly { y: number; label?: string; icon?: 'run' | 'jump' | 'climb' | 'meow' | 'claw'; text?: string }[],
        // The Settings screen.
        MUSIC_ROW: 'hudba',              // lowercase like the Controls rows (a capital Z reads as 2 in this font)
        SFX_ROW: 'zvuky',
        TOUCH_ROW: 'dotykové ovládanie',
        touchMode: (mode: 'auto' | 'always' | 'never') => `<  ${({ auto: 'automaticky', always: 'vždy', never: 'nikdy' })[mode]}  >`,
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
} as const;

// Saved progress (src/core/progress.ts): the highest unlocked level, in the browser's localStorage.
export const PROGRESS = {
    STORAGE_KEY: 'lost-cat:unlocked-level',
    TREASURES_KEY: 'lost-cat:treasures'        // ids of the treasures (golden fish) ever found: "<map>:<n>"
} as const;

// Touch controls (M9; src/core/touch.ts, src/scenes/Touch.ts): on a touch screen, while a level is played, a cross on
// the left (run, climb) and buttons on the right (jump, meow, claw) plus pause top right, in game pixels. Translucent;
// held ones light up. Several fingers at once.
export const TOUCH = {
    LAYOUT: {
        dpad: { x: 54, y: 210, r: 38, hitR: 62, dead: 7 },
        buttons: {
            jump: { x: 436, y: 222, r: 24 },
            meow: { x: 398, y: 182, r: 15 },
            claw: { x: 380, y: 228, r: 15 },
            pause: { x: 462, y: 44, r: 11 }
        },
        slop: 1.3
    },
    POINTERS: 4,                // fingers tracked at once (Phaser has one by default)
    FILL: 0xffffff, ALPHA: 0.16, PRESSED_ALPHA: 0.42,
    EDGE: 0xffffff, EDGE_ALPHA: 0.45, PRESSED_EDGE_ALPHA: 0.9,
    ICON: 0xffffff, ICON_ALPHA: 0.75,
    ARM_W: 22                   // the cross's arms, px wide
} as const;

// Tapping on touch screens (M9 step 3; src/systems/tap.ts): every tappable text reaches PAD px around it; buttons for
// fingers (pause, results, game over) are labels on a dark panel.
export const TAP = {
    PAD: 6,
    BUTTON: { FONT_SIZE: '24px', PAD_X: 12, PAD_Y: 3, MIN_W: 96, FILL: 0x0d1410, ALPHA: 0.75, EDGE: 0xffe27a, EDGE_ALPHA: 0.8, GAP: 12, ROW_DX: 134 }
} as const;

// Sideways only (M9 step 4; src/systems/orientation.ts): upright with the touch controls on, an HTML overlay asks to
// turn the phone and a level pauses. The first tap on the title asks for full screen (and, where allowed, sideways).
export const ORIENTATION = {
    ELEMENT_ID: 'turn-phone',
    TEXT: 'Otoč telefón na šírku',
    BACKGROUND: '#0d1410',
    COLOR: '#ffe27a',
    FONT: 'PixelifySans, sans-serif',
    TURN_MS: 2200
} as const;

// The player's settings (M8, src/core/settings.ts), saved in the browser: music and sound volume in STEPS (10 % each;
// full = the game's own mix). The Settings screen changes them; a change is heard at once (sound: a sample plays).
export const SETTINGS = {
    STORAGE_KEY: 'lost-cat:settings',
    STEPS: 10,
    DEFAULTS: { music: 10, sfx: 10, touch: 'auto' } as { music: number; sfx: number; touch: 'auto' | 'always' | 'never' }
} as const;

// Secret rooms (src/entities/Secret.ts): a Tiled rectangle of type "secret" marks rock that is not really there. Its
// tiles look like the wall around them but have no collision; when the cat is inside, they turn see-through. The
// entrance (string property "entrance": left/right, the rectangle's side) has a thin crack as the only hint, and only a
// small cat squeezes through it (a big one bumps into it).
export const SECRET = {
    REVEAL_ALPHA: 0.22,         // the fake rock while the cat is inside
    FADE_PER_S: 4,              // alpha change per second (in and out)
    ENTRANCE_PROPERTY: 'entrance',
    TIGHT_PROPERTY: 'tight',   // bool: the crack is too narrow for a big cat (only a small one squeezes in)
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
        head: { key: 'cat-head', url: 'assets/own/cat-head.png' }        // HUD lives icon
    },
    YARN: { key: 'yarn', url: 'assets/own/yarn.png' },
    STALACTITE: { key: 'stalactite', url: 'assets/own/stalactite.png' },
    OWL: { key: 'dawn-owl', url: 'assets/own/dawn/owl.png', frameWidth: 24, frameHeight: 24, feet: 23,      // the boss, from the side
        frames: { sit: 0, turn: 1, spot: 2, fly: [3, 4], scared: 5, stuck: 6, hurt: 7 } },
    BAT: {
        frameWidth: 18, frameHeight: 14,
        hang: { key: 'bat-hang', url: 'assets/own/bat-hang.png' },
        fly: { key: 'bat-fly', url: 'assets/own/bat-fly.png', frames: 2, frameRate: 10 },
        scared: { key: 'bat-scared', url: 'assets/own/bat-scared.png' },
        branch: { key: 'bat-branch', url: 'assets/own/bat-branch.png' }
    },
    GOLDEN_FISH: { key: 'golden-fish', url: 'assets/own/golden-fish.png', frameWidth: 16, frameHeight: 12, frames: 2 },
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
    DIGITS: { key: 'LostCatDigits', url: 'assets/fonts/LostCatDigits.otf', unicodeRange: 'U+0030-0039' }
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
    GOLDEN_FISH: 'golden-fish-glint',
    BAT_FLY: 'bat-fly',
    HEDGEHOG_WALK: 'hedgehog-walk',
    CROW_FLY: 'crow-fly',
    SNAKE_SLITHER: 'snake-slither',
    SNAKE_WARN: 'snake-warn',
    CAMPFIRE: 'campfire-burn'
} as const;

/** |vx| above this (px/s) on the ground plays the run animation. */
export const RUN_ANIM_THRESHOLD = 10;
