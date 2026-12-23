import Phaser, { Scene } from 'phaser';
import { ANIM, ASSETS, AUDIO, BIRD_PROP, BOULDER, CAVE_SIGNS, COIN, CUTSCENE, CUTSCENES, DEATH, DIALOGUE, OWL_CHASE, STORY, DEPTH, GLOW, GROUND_TILES, HAZARD, HILL, HOME, LEVEL, LEVELS, NIGHT, OWL_BOSS, PLATFORM, PLAYER, PROGRESS, SECRET, SPIDER, STALACTITE, TILE, TITLE, levelDef, levelNumber, groundVariants, type PlatformLevelDef, WEB, NIGHT_CUES, TOAD, OWL_STRIKE, WIND, SLOPE, SLED, SLED_ART, SLED_FX, SLED_STORY, TILE_BANDS, sledArtKey } from '../config/constants';
import { EV, events, type DeathCause } from '../core/events';
import { bearLoudness } from '../core/bear';
import { sectionStart } from '../core/sections';
import { clawHits, clawOutcome, type ClawSwipe } from '../core/claw';
import { inMeowCircle, inMeowRange, type MeowWave } from '../core/meow';
import { state, type LevelEntry } from '../core/state';
import { onDifficulty, playerSettings, tuningOf } from '../core/settings';
import { browserStore, loadFound, saveFound, unlockLevel } from '../core/progress';
import { tileHash, tileVariant } from '../core/tiles';
import { Homecoming } from '../core/homecoming';
import { Cutscene, endOf, openingPlays, resolvePlaces, type ScriptStep } from '../core/cutscene';
import { CaveExit } from '../entities/CaveExit';
import { Checkpoint } from '../entities/Checkpoint';
import { Climbable } from '../entities/Climbable';
import { Coin } from '../entities/Coin';
import { Cottage } from '../entities/Cottage';
import { Bat } from '../entities/Bat';
import { Toad } from '../entities/Toad';
import { Spider } from '../entities/Spider';
import { Moths } from '../entities/Moths';
import { OwlBossEntity } from '../entities/OwlBoss';
import { Boulder } from '../entities/Boulder';
import { Web } from '../entities/Web';
import { HollowTree } from '../entities/HollowTree';
import { SwarmEntity } from '../entities/Swarm';
import { Crow } from '../entities/Crow';
import { CrumblePlatform, bakeCrumbleTextures, crumbleTexturePrefix } from '../entities/CrumblePlatform';
import type { Enemy } from '../entities/Enemy';
import { Goal } from '../entities/Goal';
import { Hedgehog } from '../entities/Hedgehog';
import { Snake } from '../entities/Snake';
import { Stalactite } from '../entities/Stalactite';
import { Secret } from '../entities/Secret';
import { Treasure } from '../entities/Treasure';
import { Yarn } from '../entities/Yarn';
import { MovingPlatform, bakePlatformTextures, platformTexturePrefix } from '../entities/MovingPlatform';
import { Player } from '../entities/Player';
import { PerchOwl } from '../entities/PerchOwl';
import { PerchBird } from '../entities/PerchBird';
import { HilltopOwl } from '../entities/HilltopOwl';
import { ChimneySmoke } from '../entities/ChimneySmoke';
import { FireflyEntity } from '../entities/Firefly';
import { GlowMushrooms } from '../entities/GlowMushrooms';
import { SoundEffects } from '../systems/Audio';
import { CameraRig } from '../systems/CameraRig';
import { takePauseRequest } from '../systems/orientation';
import { Effects } from '../systems/Effects';
import { IDLE_INPUT, Input, type InputSnapshot } from '../systems/Input';
import { music } from '../systems/Music';
import { Parallax } from '../systems/Parallax';
import { DialogueBox } from '../systems/DialogueBox';
import { Snore } from '../systems/Snore';
import { Darkness } from '../systems/Darkness';
import type { Light } from '../core/light';
import type { CatView } from '../core/firefly';
import { nearCap } from '../core/glow';
import { aimPoint, lineClear } from '../core/owlStrike';
import { OwlStrikeEntity } from '../entities/OwlStrike';
import { WindZone, type WindZoneDef } from '../entities/Wind';
import { Cover, placeProp } from '../entities/Props';
import { blowsOffVine, windDir, windPush } from '../core/wind';
import { profileOf, surfaceAt, type SlopeGrid } from '../core/slope';
import { SLED_THING_KINDS, sledMeets, sledOutcome, surfaceKindAt, type SledSurface, type SledSurfaceKind, type SledThing } from '../core/sled';
import { SnowCapEntity } from '../entities/SnowCap';
import { CrosserEntity } from '../entities/Crosser';
import { RainbowTrail } from '../systems/RainbowTrail';
import { wornSkin } from '../systems/skins';
import { SledFx } from '../systems/SledFx';
import type { CrosserKind } from '../core/crosser';

/** A thing on the sled track, as Game keeps it: tripped (a bump, once a life) and how it is drawn (SLED_ART). */
type SledTrackThing = SledThing & { tripped: boolean; art: Phaser.GameObjects.Image[] };

export class Game extends Scene
{
    player: Player;
    map: Phaser.Tilemaps.Tilemap;
    /** The sled ride's ground as a surface (M16 step 2, src/core/slope.ts); null in every other level. */
    slopeGrid: SlopeGrid | null = null;
    /** The sled ride's things on the track (step 4): jump the rocks, stumps and logs, duck under branches; bumps trip. */
    sledThings: SledTrackThing[] = [];
    /** M16 step 6: the track's other surfaces and the snow caps over it. */
    sledSurfaces: SledSurface[] = [];
    snowCaps: SnowCapEntity[] = [];
    /** M16 step 7: animals crossing the sled track. */
    crossers: CrosserEntity[] = [];
    private controls: Input;
    private cameraRig: CameraRig;
    parallax: Parallax;
    effects: Effects;
    /** The sled ride's snow (M16 step 8): spray, bursts, the track, glints; null elsewhere. */
    sledFx: SledFx | null = null;
    /** The rainbow cat's trail (M18), while that cat is worn. */
    rainbow: RainbowTrail | null = null;
    /** px the sled has run on the ground since its last swish (SLED.SOUND). */
    private swishPx = 0;
    /** The sled ride's story (M16 step 10): the old sled standing without the cat (before the opening's board, after the
     *  stop in the leaves), and whether the cat is pushing it. */
    parkedSled: Phaser.GameObjects.Image | null = null;
    private sledPushing = false;
    checkpoints: Checkpoint[] = [];
    enemies: Enemy[] = [];
    platforms: MovingPlatform[] = [];
    crumbles: CrumblePlatform[] = [];
    climbables: Climbable[] = [];
    stalactites: Stalactite[] = [];
    secrets: Secret[] = [];
    boulders: Boulder[] = [];
    /** The spider web at the night's start (M14 step 10), or null. */
    web: Web | null = null;
    /** Hollow trees hiding a golden fish until a flash (M14 step 11). */
    hollows: HollowTree[] = [];
    /** The firefly's swarm at the night's end (M14 step 11), or null. */
    swarm: SwarmEntity | null = null;
    /** Where the firefly sits on the boat's lantern at the night's end. */
    private lantern: { x: number; y: number } | null = null;
    /** A `toad-lick` cue's tongue is on its way: its catch stuns the firefly instead of dousing it. */
    private stunNext = false;
    treasures: Phaser.Physics.Arcade.StaticGroup;
    /** The level's way out drawn around the goal, if it has one (the cave). */
    exit: CaveExit | null = null;
    /** The dark of the deep woods (M14): null in a level that is not dark. */
    darkness: Darkness | null = null;
    /** The firefly that lights the way in the deep woods (M14), or null. */
    firefly: FireflyEntity | null = null;
    /** Glowing mushrooms (M14 step 5): kindled by the firefly, lit through deaths until the level starts over. */
    glows: GlowMushrooms[] = [];
    /** Toads (M14 step 6): also in `enemies` (last); back on their spots after the cat dies. */
    toads: Toad[] = [];
    /** Spiders on their threads (M14 step 7): also in `enemies`, before the toads. */
    spiders: Spider[] = [];
    /** Swarms of moths (M14 step 8): they dim the firefly while they crowd it; its flash scatters them. */
    swarms: Moths[] = [];
    /** The owl asleep in its tree at the end of level 1 (M12 step 6), woken by its scene. */
    perchOwl: PerchOwl | null = null;
    /** The blue bird(s) of the level's little scenes (Tiled `bird` points). */
    perchBirds: PerchBird[] = [];
    /** The owls on the hill's dry trees (M15 step 9; the one waiting at the slope's foot since 2026-12-18). */
    hillOwls: HilltopOwl[] = [];
    /** The hilltop's owl (its perch named 'owl'). */
    get hilltopOwl (): HilltopOwl | null { return this.hillOwls.find(o => o.name === 'owl') ?? null; }
    smoke: ChimneySmoke | null = null;
    /** Level 2's sleeping bear deep in the tunnel (a Tiled point `snore`, 2026-12-11): heard, never seen. */
    tunnelSnore: { x: number; y: number; timerMs: number; count: number; last: number | null } | null = null;
    /** Where the scenes' `glint` cue sparkles (Tiled `glint` points). */
    private glints: { x: number; y: number }[] = [];
    /** The goal's box (a skipped scene that ends in it ends the level). */
    private goalBox: Phaser.Geom.Rectangle | null = null;
    /** Named places a scene's walk may go to ('goal' = the goal's centre). */
    private places: Record<string, number> = {};
    /** The cottage at the goal of the last level (`def.home`). */
    cottage: Cottage | null = null;
    /** The owl boss and its arena (level 5); null in levels without one. The walls close the arena during the fight. */
    boss: OwlBossEntity | null = null;
    /** The owl's line before the fight played (once a level start; not again after a death). */
    private bossIntroDone = false;
    arena: { x: number; y: number; width: number; height: number } | null = null;
    private arenaWalls: Phaser.Physics.Arcade.Collider | null = null;
    /** The owl attacking from afar on the hill (M15 step 4) and the open stretches where it does (Tiled `owl-sky`). */
    owlStrike: OwlStrikeEntity | null = null;
    owlSky: Phaser.Geom.Rectangle[] = [];
    /** Tree crowns the owl cannot attack through (Tiled `cover`, M15 step 5). */
    covers: Phaser.Geom.Rectangle[] = [];
    /** The spruces drawn over the covers (M15 step 8). */
    coverArt: Cover[] = [];
    /** The hill's props (M15 step 8), for the test API. */
    props: { name: string; image: Phaser.GameObjects.Image }[] = [];
    /** Stretches where gusts blow (M15 step 7, Tiled `wind`). */
    winds: WindZone[] = [];
    /** The cat walking home through the cottage door (the goal of the last level touched); null otherwise. */
    homecoming: Homecoming | null = null;
    /** A little scene playing (M12 step 4): the cat is the script's, nothing hurts it, the level's clock stands still. */
    cutscene: Cutscene | null = null;
    dialogue: DialogueBox;
    private voicedAt = 0;          // letters of the line typed when the voice last spoke
    /** Where the cat was as the scene began (a skip puts it where the script would leave it, counted from there). */
    private cutsceneFrom: { x: number; facing: 1 | -1 } = { x: 0, facing: 1 };
    /** The rock of the opening's `slide` step in level px (the cat's feet from top to lip), or null if the level has none. */
    private slidePath: { top: { x: number; y: number }; lip: { x: number; y: number }; angle: number; length: number } | null = null;
    /** How far the cat has slid since the last puff of dust. */
    private slidDustPx = 0;
    private cameraLooking = false;
    /** zZz over the cat while a scene has it asleep (level 1's opening). */
    snore!: Snore;
    private entry: LevelEntry = 'new';
    private skipOpening = false;
    /** Dev only (`?at=C`): the section to start in, at the checkpoint before it (0 = the level's own start). */
    private startSection = 0;
    coins: Phaser.Physics.Arcade.StaticGroup;
    yarns: Phaser.Physics.Arcade.StaticGroup;
    /** Yarn balls that come back after a death if taken (Tiled bool `respawn`, 2026-12-20: the one before the owl). */
    private yarnRespawns: { x: number; y: number }[] = [];
    /** The level being played (1-based) and its definition. */
    level = 1;
    private def: PlatformLevelDef;
    private completed = false;
    /** Time left of the death animation before the cat reappears at the checkpoint (0 = not dying). */
    private respawnInMs = 0;

    constructor ()
    {
        super('Game');
    }

    init (data?: { level?: number; entry?: LevelEntry; skipOpening?: boolean; section?: number })
    {
        this.level = levelNumber(data?.level ?? 1);
        this.entry = data?.entry ?? 'new';
        this.skipOpening = data?.skipOpening ?? false;      // "?play": straight into the game
        this.startSection = data?.section ?? 0;
        this.swishPx = 0;
        state.enter(this.entry);
        const def = levelDef(this.level);
        if (def.kind !== 'platform') throw new Error(`level ${this.level} is not a platformer level: start it with levelScene()`);
        this.def = def;
        this.completed = false;
        this.respawnInMs = 0;
        this.homecoming = null;
        this.cutscene = null;
        this.cameraLooking = false;
    }

    create ()
    {
        const def = this.def;
        this.parallax = new Parallax(this, def.parallax, def.skyColor, def.sun, { skyTo: def.skyColorTo });

        this.map = this.make.tilemap({ key: def.map });
        const tileset = this.map.addTilesetImage(this.map.tilesets[0].name, def.tiles.key)!;
        // Platform looks come from this level's tiles; baked once per level (textures outlive restarts).
        const platformPrefix = platformTexturePrefix(def.map), crumblePrefix = crumbleTexturePrefix(def.map);
        bakePlatformTextures(this.textures, def.tiles.key, platformPrefix);
        bakeCrumbleTextures(this.textures, def.crumble.key, crumblePrefix);
        // A map may leave the decor layer out (the sled ride's, M16: a wide, tall map of zeros would weigh ~300 KB).
        if (this.map.getLayerIndex(LEVEL.DECOR_LAYER) !== null) this.map.createLayer(LEVEL.DECOR_LAYER, tileset);
        const ground = this.map.createLayer(LEVEL.GROUND_LAYER, tileset) as Phaser.Tilemaps.TilemapLayer;
        ground.setCollisionByProperty({ collides: true });
        // Variety: swap plain tiles for their variants (after the collision setup; a tile keeps its collision flags).
        const variants = groundVariants(def);
        ground.forEachTile(t => { t.index = tileVariant(t.index, t.x, t.y, variants, GROUND_TILES.PLAIN_SHARE); });
        // The sled ride (M16 step 2): the ground as a surface. Slope tiles by their profile, any other colliding tile flat
        // at its top; a tile a secret room made passable (no collision) is air. Read live, so a secret counts as it is now.
        this.slopeGrid = def.sled ? {
            tile: TILE, cols: this.map.width, rows: this.map.height,
            profileAt: (c, r) => { const t = ground.getTileAt(c, r); return t && t.collides ? profileOf(t.index, SLOPE.PROFILES) : null; }
        } : null;

        const { widthInPixels: w, heightInPixels: h } = this.map;
        this.physics.world.setBounds(0, 0, w, h);
        this.physics.world.setBoundsCollision(true, true, true, false);    // open bottom: pits kill

        const spawn = this.map.findObject(LEVEL.OBJECT_LAYER, o => o.name === LEVEL.SPAWN_OBJECT)!;
        // Where the level starts (decoration, behind the cat): on the floor at the left edge, or on the level's bottom-left
        // corner (the jetty: it covers the tiles the cat stands on over the water).
        if (def.entrance) this.add.image(0, def.entrance.at === 'mapStart' ? h : spawn.y!, def.entrance.key).setOrigin(0, 1).setDepth(DEPTH.CLIMBABLES);
        // The rock under the entrance's tunnel (level 2): its surface in level px, from the image's top-left corner.
        this.slidePath = null;
        if (def.entrance && def.slide) {
            const imageTop = (def.entrance.at === 'mapStart' ? h : spawn.y!) - this.textures.get(def.entrance.key).getSourceImage().height;
            const top = { x: def.slide.top.x, y: imageTop + def.slide.top.y }, lip = { x: def.slide.lip.x, y: imageTop + def.slide.lip.y };
            this.slidePath = { top, lip, angle: Phaser.Math.RadToDeg(Math.atan2(lip.y - top.y, lip.x - top.x)), length: Math.hypot(lip.x - top.x, lip.y - top.y) };
        }
        // The thicket the cat slept in (level 1), over the tree's foot; its front tuft hides the sleeper's legs.
        if (def.thicket) {
            const x = spawn.x! + def.thicket.dx;
            this.add.image(x, spawn.y! + 1, ASSETS.THICKET.key).setOrigin(0.5, 1).setDepth(DEPTH.CLIMBABLES + 1);
            this.add.image(x + def.thicket.frontDx, spawn.y! + 2, ASSETS.THICKET_FRONT.key).setOrigin(0.5, 1).setDepth(DEPTH.FOREGROUND);
        }
        const coinObjects = this.objectsOfType(LEVEL.COIN_TYPE);
        const valueOf = (o: Phaser.Types.Tilemaps.TiledObject) =>
            (o.properties as { name: string; value: number }[] | undefined)?.find(p => p.name === COIN.VALUE_PROPERTY)?.value ?? 1;
        const treasureObjects = this.objectsOfType(LEVEL.TREASURE_TYPE);
        state.reset(this.level, { x: spawn.x!, y: spawn.y! }, coinObjects.length, coinObjects.reduce((sum, o) => sum + valueOf(o), 0), treasureObjects.length);

        // Vines and trunks first: they are drawn behind everything that moves.
        const rect = (o: Phaser.Types.Tilemaps.TiledObject) => ({ x: o.x!, y: o.y!, width: o.width!, height: o.height! });
        this.climbables = [
            ...this.objectsOfType(LEVEL.TRUNK_TYPE).map(o => new Climbable(this, 'trunk', rect(o))),
            ...this.objectsOfType(LEVEL.VINE_TYPE).map(o => new Climbable(this, 'vine', rect(o)))
        ];

        // Dev only (`?at=C`): the cat starts at the checkpoint before that section, as if it had just reached it.
        const startAt = sectionStart(this.checkpointSpots(), this.startSection, s => s.x);
        if (startAt) state.checkpoint = { ...startAt };
        const start = startAt ?? { x: spawn.x!, y: spawn.y! };
        this.player = new Player(this, start.x, start.y - PLAYER.HEIGHT / 2);
        this.player.climbables = this.climbables;
        // The sled ride's other surfaces and snow caps (M16 step 6).
        this.sledSurfaces = this.objectsOfType(LEVEL.SURFACE_TYPE).map(o => ({ ...rect(o),
            kind: ((o.properties ?? []) as { name: string; value: unknown }[]).find(p => p.name === LEVEL.SURFACE_KIND_PROPERTY)!.value as SledSurfaceKind }))
            .map(z => ({ kind: z.kind, left: z.x, right: z.x + z.width, top: z.y, bottom: z.y + z.height }));
        const openingNow = !!this.def.opening && !this.skipOpening && openingPlays(this.def.opening, this.entry);
        // The sled ride: on the sled from the start (M16); while its opening plays on foot, the old sled standing by (step 10).
        this.parkedSled = null;
        this.sledPushing = false;
        if (this.slopeGrid && !openingNow) this.player.board(this.slopeGrid, this.sledSurfaces);
        const parked = this.slopeGrid && openingNow ? this.objectsOfType(LEVEL.PLACE_TYPE).find(o => o.name === SLED_STORY.PARKED_PLACE) : undefined;
        if (parked) this.parkSled(parked.x!, surfaceAt(this.slopeGrid!, parked.x!, parked.y! - TILE) ?? parked.y!);
        if (this.slopeGrid) this.drawSurfaces(this.slopeGrid);
        this.setSnowCaps(this.objectsOfType(LEVEL.SNOW_CAP_TYPE).map(o => ({ x: o.x!, y: o.y! })));
        this.setCrossers(this.objectsOfType(LEVEL.CROSSER_TYPE).map(o => ({ x: o.x!, y: o.y!,
            kind: ((o.properties ?? []) as { name: string; value: unknown }[]).find(p => p.name === LEVEL.CROSSER_KIND_PROPERTY)!.value as CrosserKind })));
        this.setSledThings(SLED_THING_KINDS.flatMap(kind => this.objectsOfType(LEVEL.SLED_THING_TYPES[kind])
            .map(o => ({ kind, x: o.x!, y: o.y!, width: o.width!, height: o.height! }))));
        this.boulders = this.objectsOfType(LEVEL.BOULDER_TYPE).map(o => new Boulder(this, rect(o),
            ((o.properties ?? []) as { name: string; value: unknown }[]).find(p => p.name === BOULDER.LOOK_PROPERTY)?.value as string | undefined));
        this.physics.add.collider(this.player, ground, undefined, () => !this.player.sled);     // a sled rides the slopes' profiles
        this.physics.add.collider(this.player, this.boulders.map(b => b.zone));
        this.platforms = this.objectsOfType(LEVEL.PLATFORM_TYPE).map(o => new MovingPlatform(this, { x: o.x!, y: o.y!, width: o.width!, height: o.height! },
            (o.properties as { name: string; value: number }[] | undefined)?.find(p => p.name === PLATFORM.TILES_PROPERTY)?.value ?? PLATFORM.DEFAULT_TILES, platformPrefix));
        this.physics.add.collider(this.player, this.platforms, (_p, platform) => this.player.standOnPlatform(platform as MovingPlatform));
        this.crumbles = this.objectsOfType(LEVEL.CRUMBLE_TYPE).map(o => new CrumblePlatform(this, { x: o.x!, y: o.y!, width: o.width! }, crumblePrefix, () => this.player.getBounds()));
        this.physics.add.collider(this.player, this.crumbles,
            (_p, c) => { if (this.player.standOnPlatform(c as CrumblePlatform)) (c as CrumblePlatform).touch(); },
            (_p, c) => (c as CrumblePlatform).solid);     // a fallen one lets the cat through
        this.physics.add.overlap(this.player, this.createSpikes(), () => this.killPlayer('spikes'));
        this.physics.add.overlap(this.player, this.createCheckpoints(), (_p, cp) => this.reachCheckpoint(cp as Checkpoint));
        if (startAt) this.checkpoints.forEach(c => c.setCurrent(c.respawn.x === startAt.x && c.respawn.y === startAt.y));

        this.coins = this.physics.add.staticGroup(coinObjects.map(o => new Coin(this, o.x!, o.y!, valueOf(o))));
        this.physics.add.overlap(this.player, this.coins, (_p, coin) => this.collectCoin(coin as Coin));
        // Reached in a scene (the dash into the hole at the end of level 1), the goal counts once the scene is over.
        const goals = this.createGoals();
        this.physics.add.overlap(this.player, goals, () => {
            // A scene whose last move goes into the goal (the jump into the boat) ends with the level; else it counts after.
            if (this.cutscene?.finishing) this.endCutscene();
            if (!this.cutscene) this.completeLevel();
        });
        const goal = goals[goals.length - 1];
        this.goalBox = goal ? new Phaser.Geom.Rectangle(goal.x, goal.y, goal.width, goal.height) : null;
        // Named places for the scenes: the goal's centre, the spawn, and Tiled `place` points by name.
        this.places = { [CUTSCENE.PLACE]: spawn.x!, ...(goal ? { goal: goal.x + goal.width / 2 } : {}) };
        for (const o of this.objectsOfType(LEVEL.PLACE_TYPE)) this.places[o.name] = o.x!;
        this.glints = this.objectsOfType(LEVEL.GLINT_TYPE).map(o => ({ x: o.x!, y: o.y! }));
        // M15 step 9: a bird that waits flies off to its `next` (that one is there only from then on), or `down`.
        const birdObjects = this.objectsOfType(LEVEL.BIRD_TYPE);
        const propOf = (o: Phaser.Types.Tilemaps.TiledObject, name: string) =>
            ((o.properties ?? []) as { name: string; value: unknown }[]).find(p => p.name === name)?.value;
        const nextOf = (o: Phaser.Types.Tilemaps.TiledObject) => birdObjects.find(b => b.name === propOf(o, BIRD_PROP.NEXT_PROPERTY));
        this.perchBirds = birdObjects.map(o => {
            const flag = (name: string) => propOf(o, name) === true;
            const handedOn = birdObjects.some(b => nextOf(b) === o);
            const present = !handedOn && !flag(BIRD_PROP.ARRIVES_PROPERTY) && (!flag(BIRD_PROP.OPENING_PROPERTY) || openingNow);
            const next = nextOf(o), D = BIRD_PROP.LEAVE_DOWN;
            // 2026-12-11: int properties leaveDx / leaveDy = its own way off (level 2's bird flies into the tunnel).
            const own = typeof propOf(o, BIRD_PROP.LEAVE_DX_PROPERTY) === 'number'
                ? { dx: propOf(o, BIRD_PROP.LEAVE_DX_PROPERTY) as number, dy: (propOf(o, BIRD_PROP.LEAVE_DY_PROPERTY) as number | undefined) ?? 0 } : undefined;
            const leaveTo = next ? { dx: next.x! - o.x!, dy: next.y! - o.y! } : own ?? (flag(BIRD_PROP.DOWN_PROPERTY) ? { dx: D.DX, dy: D.DY } : undefined);
            return new PerchBird(this, o.name, { x: o.x!, y: o.y! }, { present, waits: flag(BIRD_PROP.WAITS_PROPERTY), leaveTo });
        });
        for (const bird of this.perchBirds) bird.next = this.perchBirds.find(b => b.id === propOf(birdObjects.find(o => o.name === bird.id)!, BIRD_PROP.NEXT_PROPERTY)) ?? null;
        this.hillOwls = this.objectsOfType(LEVEL.OWL_PERCH_TYPE).map(o =>
            new HilltopOwl(this, o.name, { x: o.x!, y: o.y! }, propOf(o, HILL.OWL.PERCHED_PROPERTY) === true));
        const snore = this.objectsOfType(LEVEL.SNORE_TYPE)[0];
        this.tunnelSnore = snore ? { x: snore.x!, y: snore.y!, timerMs: 0, count: 0, last: null } : null;
        const smoke = this.objectsOfType(LEVEL.SMOKE_TYPE)[0];
        this.smoke = smoke ? new ChimneySmoke(this, { x: smoke.x!, y: smoke.y! }, this.def.parallax, w - this.cameras.main.width) : null;
        const perch = this.objectsOfType(LEVEL.OWL_TYPE)[0];
        this.perchOwl = perch && goal ? new PerchOwl(this, { x: perch.x!, y: perch.y! },
            { x: goal.x - OWL_CHASE.BRAKE.BEFORE_GOAL_PX, y: goal.y + goal.height - OWL_CHASE.BRAKE.HEIGHT_PX }) : null;
        const yarnObjects = this.objectsOfType(LEVEL.YARN_TYPE);
        this.yarns = this.physics.add.staticGroup(yarnObjects.map(o => new Yarn(this, o.x!, o.y!)));
        this.yarnRespawns = yarnObjects.filter(o => propOf(o, LEVEL.YARN_RESPAWN_PROPERTY) === true).map(o => ({ x: o.x!, y: o.y! }));
        this.physics.add.overlap(this.player, this.yarns, (_p, y) => this.collectYarn(y as Yarn));

        // Secret rooms: fake rock (no collision) with a golden fish inside; a big cat gets in too.
        this.secrets = this.objectsOfType(LEVEL.SECRET_TYPE).map(o => {
            const props = (o.properties ?? []) as { name: string; value: unknown }[];
            const prop = (name: string) => props.find(p => p.name === name)?.value;
            return new Secret(this, { x: o.x!, y: o.y!, width: o.width!, height: o.height! }, ground,
                prop(SECRET.ENTRANCE_PROPERTY) === 'left' ? 'left' : 'right', prop(SECRET.HINT_PROPERTY) !== false);
        });
        const found = loadFound(browserStore(), PROGRESS.TREASURES_KEY);
        this.treasures = this.physics.add.staticGroup(treasureObjects.map((o, i) => {
            const id = `${def.map}:${i}`;
            return new Treasure(this, o.x!, o.y!, id, found.includes(id));
        }));
        this.physics.add.overlap(this.player, this.treasures, (_p, t) => this.collectTreasure(t as Treasure));
        // M14 step 11: a fish inside a hollow tree hides until the firefly flashes near it.
        this.hollows = this.objectsOfType(LEVEL.HOLLOW_TYPE).map(o => new HollowTree(this, o.x!, o.y!));
        for (const t of this.treasures.getChildren() as Treasure[]) this.hollows.some(h => h.hide(t));
        const lantern = this.objectsOfType(LEVEL.PLACE_TYPE).find(o => o.name === NIGHT_CUES.LANTERN_PLACE);
        this.lantern = lantern ? { x: lantern.x!, y: lantern.y! } : null;

        // Stalactites fall to the first solid tile below them (or out of the level over a pit).
        this.stalactites = this.objectsOfType(LEVEL.STALACTITE_TYPE).map(o => new Stalactite(this, o.x!, o.y!, this.fallDistance(ground, o.x!, o.y! + STALACTITE.SPRITE_HEIGHT)));
        const hedgehogs = this.objectsOfType(LEVEL.HEDGEHOG_TYPE).map(o => new Hedgehog(this, rect(o), ground));
        const crows = this.objectsOfType(LEVEL.CROW_TYPE).map(o => new Crow(this, rect(o)));
        const snakes = this.objectsOfType(LEVEL.SNAKE_TYPE).map(o => new Snake(this, rect(o), ground));
        const bats = this.objectsOfType(LEVEL.BAT_TYPE).map(o => new Bat(this, o.x!, o.y!));
        // M14: toads aim at the firefly (it exists only in the night; made below, so they ask for it each frame); not while
        // it hangs in the web.
        // A tongue sent by a `toad-lick` cue stuns it instead (dark until `firefly-wake`).
        this.stunNext = false;
        const fireflyTarget = {
            at: () => this.firefly && !this.firefly.logic.dark && !this.firefly.logic.caught ? { x: this.firefly.logic.x, y: this.firefly.logic.y } : null,
            douse: () => { if (this.stunNext) this.stunFirefly(); else this.firefly?.logic.douse(); }
        };
        this.toads = this.objectsOfType(LEVEL.TOAD_TYPE).map(o => new Toad(this, o.x!, o.y!, fireflyTarget));
        // M14: spiders drop on their thread to just above the ground under them (or as far as the thread goes, over a pit).
        this.spiders = this.objectsOfType(LEVEL.SPIDER_TYPE).map(o => {
            const fall = this.fallDistance(ground, o.x!, o.y! + SPIDER.HANG_PX);
            const bottom = SPIDER.HANG_PX + Math.min(SPIDER.MAX_DROP_PX, fall - SPIDER.HEIGHT / 2 - SPIDER.GROUND_GAP_PX);
            return new Spider(this, o.x!, o.y!, bottom);
        });
        // Specs index snakes after crows, then bats, spiders, and the toads last.
        this.enemies = [...hedgehogs, ...crows, ...snakes, ...bats, ...this.spiders, ...this.toads];
        this.physics.add.collider([...hedgehogs, ...snakes], ground);     // crows fly a fixed path
        this.physics.add.overlap(this.player, this.enemies, (_p, e) => { if ((e as Enemy).harmful) this.killPlayer('enemy'); });
        this.createBoss(rect, h);
        this.owlSky = this.objectsOfType(LEVEL.OWL_SKY_TYPE).map(o => new Phaser.Geom.Rectangle(o.x!, o.y!, o.width!, o.height!));
        this.owlStrike = this.owlSky.length > 0 ? new OwlStrikeEntity(this) : null;
        // Spruces whose low branches hide the cat from the owl, in front of it (see-through while it is under one).
        this.covers = this.objectsOfType(LEVEL.COVER_TYPE).map(o => new Phaser.Geom.Rectangle(o.x!, o.y!, o.width!, o.height!));
        this.coverArt = this.covers.map(r => new Cover(this, r));
        // The hill's props (M15 step 8): the dry tree, boulders, heather, dry grass.
        this.props = this.objectsOfType(LEVEL.PROP_TYPE).flatMap(o => { const image = placeProp(this, o); return image ? [{ name: o.name, image }] : []; });
        this.winds = this.objectsOfType(LEVEL.WIND_TYPE).map(o => {
            const props = (o.properties ?? []) as { name: string; value: unknown }[];
            const prop = (name: string) => props.find(p => p.name === name)?.value;
            return new WindZone(this, { x: o.x!, y: o.y!, width: o.width!, height: o.height!, dir: windDir(prop('dir')),
                power: Number(prop('power') ?? WIND.POWER), offsetMs: Number(prop('offset') ?? 0) });
        });
        this.player.windBlocked = (box, dx) => this.windWall(box, dx);
        // Little scenes: one walked into plays once a level (the cat dying does not bring it back).
        for (const o of this.objectsOfType(LEVEL.SCENE_TYPE)) {
            const props = (o.properties ?? []) as { name: string; value: unknown }[];
            const script = String(props.find(p => p.name === CUTSCENE.PROPERTY)?.value ?? '');
            const landing = props.find(p => p.name === CUTSCENE.LANDING_PROPERTY)?.value === true;
            const zone = this.add.zone(o.x!, o.y!, o.width!, o.height!).setOrigin(0);
            this.physics.add.existing(zone, true);
            const trigger = this.physics.add.overlap(this.player, zone, () => {
                if (this.player.dying || this.cutscene || this.completed || (landing && !this.player.onGround)) return;
                trigger.active = false;
                this.startCutscene(script);
            });
        }
        // M14 step 11: zones that fire a night cue once a level as the cat walks through (no scene, no lost control).
        for (const o of this.objectsOfType(LEVEL.CUE_TYPE)) {
            const props = (o.properties ?? []) as { name: string; value: unknown }[];
            const cue = String(props.find(p => p.name === NIGHT_CUES.PROPERTY)?.value ?? '');
            const zone = this.add.zone(o.x!, o.y!, o.width!, o.height!).setOrigin(0);
            this.physics.add.existing(zone, true);
            const trigger = this.physics.add.overlap(this.player, zone, () => {
                if (this.player.dying || this.completed) return;
                trigger.active = false;
                this.onNightCue({ cue, skipped: false });
            });
        }
        this.dialogue = new DialogueBox(this);
        this.snore = new Snore(this, DEPTH.EFFECTS);
        // A meow scares every enemy within its reach (enemies never read the player directly).
        // The firefly (M14) flashes on every meow.
        const onMeow = (wave: MeowWave) => {
            this.enemies.forEach(e => { if (!e.gone && (e.hearsAround ? inMeowCircle : inMeowRange)(wave, e.body.center)) e.scare(); });
            this.owlStrike?.scare();        // the hill's owl hears it from anywhere (only while it warns or aims)
            for (const animal of this.crossers) if (animal.life.hears(wave, wave.dir)) animal.leave(true);     // the sled ride (M16)
            if (this.firefly?.logic.flash()) {
                const at = { x: this.firefly.logic.x, y: this.firefly.logic.y };
                events.emit(EV.FIREFLY_FLASH, at);
                for (const s of this.swarms) if (s.logic.flash(at)) events.emit(EV.MOTHS_SCATTER, { ...s.logic.center });
                for (const h of this.hollows) h.flash(at);
            }
        };
        events.on(EV.PLAYER_MEOW, onMeow);
        events.on(EV.PLAYER_CLAW, this.onClaw, this);
        events.on(EV.CUTSCENE_CUE, this.onNightCue, this);
        events.on(EV.CUTSCENE_CUE, this.onSledCue, this);
        events.on(EV.CUTSCENE_CUE, this.onBossCue, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            events.off(EV.PLAYER_MEOW, onMeow);
            events.off(EV.PLAYER_CLAW, this.onClaw, this);
            events.off(EV.CUTSCENE_CUE, this.onNightCue, this);
            events.off(EV.CUTSCENE_CUE, this.onSledCue, this);
            events.off(EV.CUTSCENE_CUE, this.onBossCue, this);
        });

        // Juice and sound only listen to events; the game plays the same without them.
        new SoundEffects(this);
        this.effects = new Effects(this, this.player);
        this.rainbow = wornSkin() === 'rainbow' ? new RainbowTrail(this, this.player) : null;
        this.sledFx = this.slopeGrid ? new SledFx(this, this.player, {
            surfaceAt: (x, fromY) => surfaceAt(this.slopeGrid!, x, fromY),
            snowAt: (x, y) => this.snowAt(x, y)
        }) : null;
        this.controls = new Input(this);
        music.start(this, def.music);     // crossfades when the level's track differs
        // A tall level (M15): the layers sink as the camera climbs, and its dawn follows the height.
        const maxScrollY = h - this.cameras.main.height;
        if (def.tall) this.parallax.setVerticalRange(maxScrollY);
        if (def.sun || def.parallax.some(l => l.tintTo !== undefined || l.fadeIn || l.fade)) {
            // A tall level's light follows the climb; the sled ride (tall too, M16) goes right and down: it follows the ride.
            const byHeight = def.tall && !def.sled;
            this.parallax.setProgressRange(byHeight ? maxScrollY : w - this.cameras.main.width, byHeight ? 'y' : 'x');
        }
        this.cameraRig = new CameraRig(this.cameras.main, this.player, { width: w, height: h }, def.tall);
        this.cameraRig.snap();     // the camera survives scene restarts; never start from the old scroll
        // M14: pitch dark under the canopy; the cat sees a little around itself, the enemies' eyes glow.
        this.glows = this.objectsOfType(LEVEL.GLOW_TYPE).map(o => new GlowMushrooms(this, o.x!, o.y!));
        this.swarms = this.objectsOfType(LEVEL.MOTHS_TYPE).map(o => new Moths(this, o.x!, o.y!));
        const swarm = this.objectsOfType(LEVEL.SWARM_TYPE)[0];
        this.swarm = swarm ? new SwarmEntity(this, swarm.x!, swarm.y!) : null;
        // The firefly flies with the cat; Tiled polylines `firefly-path` are where it scouts ahead.
        this.firefly = def.firefly ? new FireflyEntity(this, this.catView(), this.objectsOfType(LEVEL.FIREFLY_PATH_TYPE)
            .filter(o => o.polyline && o.polyline.length > 1)
            .map(o => o.polyline!.map(p => ({ x: o.x! + p.x, y: o.y! + p.y })))) : null;
        // M14 step 10: the web ahead with the firefly caught in it, whole only when the level's opening plays (else torn).
        const webObject = this.objectsOfType(LEVEL.WEB_TYPE)[0];
        this.web = webObject ? new Web(this, rect(webObject), openingNow && !!this.firefly) : null;
        if (this.web) this.physics.add.collider(this.player, this.web.zone);
        if (this.web && !this.web.torn) this.firefly?.logic.catchAt(this.web.catchAt);
        // M15 step 3: at the hill's foot it sits on the boat's lantern while the opening plays (it says goodbye and flies
        // home in it); without the opening it is gone from the start.
        if (this.firefly && def.firefly === 'farewell') {
            const f = this.firefly.logic;
            if (openingNow && this.lantern) {
                f.perchAt(this.lantern);
                f.x = this.lantern.x;
                f.y = this.lantern.y;
            } else {
                f.leave({ x: f.x, y: f.y }, true);
            }
        }
        this.darkness = def.darkness ? new Darkness(this, ground, () => this.nightLights(), () => this.enemies
            .filter(e => !e.gone)
            .map(e => ({ kind: e.kind, x: e.sprite.x, top: e.sprite.getTopCenter().y!, dir: e.kind === 'bat' ? 1 : e.dir }))) : null;
        this.cameras.main.fadeIn(TITLE.FADE_MS);

        this.scene.launch('Hud');

        // Keys pressed while paused (the Esc/P that resumed, a jump) must not act once play continues.
        const onResume = () => this.controls.reset();
        this.events.on(Phaser.Scenes.Events.RESUME, onResume);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.RESUME, onResume));

        events.emit(EV.LEVEL_START, { entry: this.entry, kind: 'platform', starts: this.sectionStarts });
        if (openingNow) this.startCutscene(this.def.opening!.script);
    }

    update (_time: number, delta: number)
    {
        if (this.completed && !this.homecoming) return;
        const keys = this.controls.read();
        music.handleKeys(keys);
        if (this.homecoming) {
            // On the way home the keys do nothing: the cat walks to the door by itself; nothing can hurt it.
            this.player.wind = 0;
            this.player.update(this.walkHome(delta), delta);
            this.cameraRig.update(delta);
            for (const enemy of this.enemies) enemy.update(delta, this.player.getBounds());
            return;
        }
        let input = keys;
        if (this.cutscene) {
            // Esc (or P) skips the scene, Enter hurries its line; the cat walks and jumps as the script says.
            if (keys.pausePressed || keys.backPressed) {
                this.cutscene.skip();
                this.endCutscene();
                input = IDLE_INPUT;
            } else {
                if (keys.confirmPressed) this.cutscene.advance();
                input = this.playCutscene(delta);
            }
        }
        const sprite = this.player.sprite;
        this.snore.update(delta, this.player.pose === ANIM.CAT_SLEEP ? { x: sprite.x, y: sprite.y, flip: sprite.flipX } : null);
        if (input.pausePressed || takePauseRequest()) {        // the pause key, or the phone turned upright
            this.scene.launch('Pause', { level: 'Game' });
            this.scene.pause();     // freezes physics, timers, tweens, animations and particles
            this.scene.pause('Hud');    // the meow refill bar runs on the Hud's clock
            return;
        }
        // The level's time stops at the goal (also while the last level's cat walks home: not part of playing it).
        if (!this.cutscene && !this.completed) state.timeMs += delta;
        if (this.player.dying) {
            // The controls are off; the world goes on while the death animation plays.
            this.respawnInMs -= delta;
            if (this.respawnInMs <= 0) {
                if (state.gameOver) this.endGame();
                else this.respawnPlayer();
            }
        } else {
            this.player.update(input, delta);
            if (this.player.body.top > this.map.heightInPixels + HAZARD.FALL_MARGIN) this.killPlayer('pit');
            if (this.player.sled) this.updateSledThings(delta);
            this.cameraRig.update(delta);
        }
        this.sledFx?.update(delta);
        if (this.sledPushing && this.parkedSled) this.parkedSled.x = Math.max(this.parkedSled.x, Math.round(this.player.body.center.x + SLED_STORY.PUSH_DX));
        for (const crumble of this.crumbles) crumble.update(delta);
        const playerBounds = this.player.getBounds();
        for (const s of this.stalactites) s.update(delta, playerBounds);
        for (const s of this.secrets) s.update(delta, playerBounds);
        if (this.stalactites.some(s => s.hurts(playerBounds))) this.killPlayer('stalactite');
        for (const enemy of this.enemies) enemy.update(delta, playerBounds);
        this.perchOwl?.update(delta);
        const catFeet = !this.player.dying && !this.cutscene && !this.completed ? { x: this.player.body.center.x, y: this.player.body.bottom } : null;
        for (const bird of this.perchBirds) bird.update(delta, catFeet);
        for (const owl of this.hillOwls) owl.update(delta, this.player.body.center.x);
        this.updateFirefly(delta);
        for (const g of this.glows) g.update(delta);
        for (const c of this.checkpoints) c.update(delta);
        if (this.enemies.some(e => e.poisons(playerBounds))) this.killPlayer('poison');
        this.updateBoss(delta);
        this.updateOwlStrike(delta);
        this.updateWinds(delta);
        this.updateSnore(delta);
        const centre = this.player.body.center;
        for (const c of this.coverArt) c.update(delta, c.rect.contains(centre.x, centre.y));
    }

    /** The bear snoring in level 2's tunnel: every CAVE_SIGNS.SNORE.EVERY_MS while the cat is near, louder the nearer. */
    private updateSnore (delta: number): void
    {
        const s = this.tunnelSnore, S = CAVE_SIGNS.SNORE;
        if (!s) return;
        const d = Math.abs(this.player.body.center.x - s.x);
        if (d > S.FAR_PX || this.player.dying) { s.timerMs = 0; return; }
        s.timerMs -= delta;
        if (s.timerMs > 0) return;
        s.timerMs = S.EVERY_MS;
        s.count++;
        s.last = bearLoudness(d, S.NEAR_PX, S.FAR_PX, S.MIN);
        events.emit(EV.BEAR_SNORE, { x: s.x, y: s.y, loudness: s.last });
    }

    /** The test API's own wind zones (specs stay apart from the map's): replaces the level's. */
    setWinds (zones: WindZoneDef[]): void
    {
        for (const w of this.winds) w.destroy();
        this.winds = zones.map(z => new WindZone(this, z));
    }

    /** The gusts (M15 step 7): every zone runs its cycle; the one the cat is in pushes it (Player.blow(), per physics step). */
    private updateWinds (delta: number): void
    {
        const p = this.player;
        if (this.winds.length === 0) { p.wind = 0; return; }
        const view = this.cameras.main.worldView;
        for (const w of this.winds) w.update(delta, view);
        const c = p.body.center;
        const zone = p.dying || this.cutscene || this.completed ? undefined : this.winds.find(w => w.contains(c.x, c.y));
        if (zone && blowsOffVine(p.climbingOn?.kind ?? null, zone.gust.strength, WIND.VINE.BLOW_OFF)) p.blowOff(zone.dir);    // off the vine
        p.wind = zone ? windPush(zone.power, zone.dir, zone.gust.strength, { airborne: !p.onGround, climbing: p.climbing }, WIND.AIR_MULT) : 0;
    }

    /** Would the cat's box moved `dx` sideways be in a wall (a colliding ground tile) or out of the level? */
    private windWall (box: { left: number; right: number; top: number; bottom: number }, dx: number): boolean
    {
        const x = dx > 0 ? box.right + dx - 0.01 : box.left + dx;
        if (x < 0 || x >= this.map.widthInPixels) return true;
        const ground = this.map.getLayer(LEVEL.GROUND_LAYER)!.tilemapLayer;
        const bottom = box.bottom - 0.5;           // not the floor it stands on
        for (let y = box.top; ; y = Math.min(bottom, y + WIND.BLOCK_STEP_PX)) {
            if (ground.getTileAtWorldXY(x, y)?.collides === true) return true;
            if (y >= bottom) return false;
        }
    }

    /** The test API's own open stretches for the owl (specs stay apart from the map); makes the owl in a level without one. */
    setOwlSky (zones: { x: number; y: number; width: number; height: number }[]): void
    {
        this.owlSky = zones.map(z => new Phaser.Geom.Rectangle(z.x, z.y, z.width, z.height));
        this.owlStrike ??= new OwlStrikeEntity(this);
    }

    /** The hill's owl (M15 step 4): it attacks while the cat is in an open stretch, in control; its swoop hurts. */
    private updateOwlStrike (delta: number): void
    {
        const owl = this.owlStrike;
        if (!owl) return;
        const p = this.player, body = p.body;
        const cat = { x: body.center.x, y: body.center.y, bottom: body.bottom, vx: body.velocity.x, vy: body.velocity.y, climbing: !!p.climbingOn };
        const busy = p.dying || !!this.cutscene || this.completed;
        const active = !busy && this.owlSky.some(z => z.contains(cat.x, cat.y));
        const aim = aimPoint(cat, owl.logic.leadS, OWL_STRIKE.MAX_LEAD_PX, (x, fromY) => this.surfaceBelow(x, fromY));
        const v = this.cameras.main.worldView;
        const ground = this.map.getLayer(LEVEL.GROUND_LAYER)!.tilemapLayer;
        const solidAt = (x: number, y: number) => ground.getTileAtWorldXY(x, y)?.collides === true;
        const clear = (from: { x: number; y: number }, to: { x: number; y: number }) => lineClear(from, to, solidAt, this.covers, OWL_STRIKE.COVER_STEP_PX);
        owl.update(delta, { active, busy, aim, facing: p.facing, view: { x: v.x, y: v.y, width: v.width, height: v.height }, clear });
        if (!p.dying && !p.invulnerable && !this.cutscene && owl.sweptHits(p.getBounds())) {
            owl.logic.hitCat();
            this.killPlayer('owl');
        }
    }

    /** Starts a little scene (a key of CUTSCENES; the test API may pass its own steps). Not while one plays or the cat is down. */
    startCutscene (id: string, steps: readonly ScriptStep[] | undefined = CUTSCENES[id]): boolean
    {
        if (!steps || this.cutscene || this.completed || this.player.dying) return false;
        this.cutscene = new Cutscene(id, resolvePlaces(steps, this.places), {
            typeCps: STORY.TYPE_CPS, holdMs: STORY.HOLD_MS, readMsPerChar: STORY.READ_MS_PER_CHAR,
            arrivePx: CUTSCENE.ARRIVE_PX, maxWalkMs: CUTSCENE.MAX_WALK_MS, maxJumpMs: CUTSCENE.MAX_JUMP_MS
        }, key => this.dialogue.wrap(CUTSCENE.TEXT[key] ?? '').length);
        this.cutsceneFrom = { x: this.player.body.center.x, facing: this.player.facing };
        this.player.awaitingRelease = false;        // the script's arrows count at once
        state.inCutscene = true;
        events.emit(EV.CUTSCENE_START, { id });
        return true;
    }

    /** One frame of the scene: each step's side effect as it starts, the dialogue box; returns the cat's "keys". */
    private playCutscene (delta: number): InputSnapshot
    {
        const c = this.cutscene!;
        const { input, started } = c.update(delta, { x: this.player.body.center.x, onGround: this.player.onGround });
        this.player.sprint = c.run;
        const along = c.slideAt;
        if (along !== null) this.slideCat(along);
        else if (this.player.slideAngle !== null) this.offTheLip(c);
        if (started?.do === 'pose') this.player.pose = started.anim;
        else if (started?.do === 'face') this.player.facing = started.dir;
        else if (started?.do === 'place') this.placeCat(started.x);
        else if (started?.do === 'camera') {
            this.cameraRig.look(this.player.body.center.x + started.dx, started.ms);
            this.cameraLooking = true;
        } else if (started?.do === 'cue') {
            events.emit(EV.CUTSCENE_CUE, { id: c.id, cue: started.cue, skipped: false });
            if (started.cue === CUTSCENE.GLINT_CUE) for (const g of this.glints) events.emit(EV.STORY_GLINT, g);
        }
        const line = c.line;
        if (line && this.dialogue.key !== line.text) {
            this.dialogue.show(line.text, line.who, line.mood, CUTSCENE.TEXT[line.text] ?? '');
            this.voicedAt = 0;
            events.emit(EV.DIALOGUE_SHOW, { text: line.text, who: line.who, mood: line.mood });
        } else if (!line && this.dialogue.key) this.dialogue.hide();
        if (line) {
            this.dialogue.update(delta, line.shown, line.shown >= line.length);
            // The voice babbles as the letters come: a syllable every few letters (not on a space; Enter = no burst).
            if (line.shown >= this.voicedAt + DIALOGUE.VOICE_EVERY && line.shown < line.length) {
                this.voicedAt = line.shown;
                const letter = this.dialogue.wrap(CUTSCENE.TEXT[line.text] ?? '')[line.shown - 1] ?? ' ';
                if (letter.trim() !== '') events.emit(EV.DIALOGUE_VOICE, { who: line.who, mood: line.mood });
            }
        }
        if (c.done) this.endCutscene();
        return { ...IDLE_INPUT, ...input, jumpButtonPressed: input.jumpPressed };
    }

    /** A `place` step: the cat stands at `x` (on the ground there), as if it had always been there. */
    private placeCat (x: number): void
    {
        const feetY = this.surfaceBelow(x, this.player.body.bottom - CUTSCENE.SKIP_SCAN_TILES * TILE);
        this.player.teleport(x, feetY - PLAYER.HEIGHT / 2);
        this.cameraRig.snap();
    }

    /** A `slide` step: the cat's feet `along` the rock (0 = top, 1 = lip), tilted to it, a puff of dust now and then. */
    private slideCat (along: number): void
    {
        const path = this.slidePath;
        if (!path) return;
        const x = path.top.x + (path.lip.x - path.top.x) * along, y = path.top.y + (path.lip.y - path.top.y) * along;
        if (this.player.slideAngle === null) {
            this.player.facing = 1;
            this.player.pose = ANIM.CAT_SLIDE;
            this.slidDustPx = 0;
            events.emit(EV.SLIDE_START, { x, y });
        } else {
            this.slidDustPx += Math.hypot(x - this.player.body.center.x, y - this.player.body.bottom);
        }
        this.player.slideTo(x, y, path.angle);
        if (this.slidDustPx >= CUTSCENE.SLIDE.DUST_EVERY_PX) {
            this.slidDustPx = 0;
            events.emit(EV.SLIDE_DUST, { x, y });
        }
    }

    /** Off the lip: the cat flies on at the speed it reached (eased t²: twice the average), gravity brings it down. */
    private offTheLip (c: Cutscene): void
    {
        const path = this.slidePath, step = c.step;
        this.player.pose = null;
        if (!path || step?.do !== 'slide') { this.player.endSlide(0, 0); return; }
        const speed = 2 * path.length / (step.ms / 1000), a = Phaser.Math.DegToRad(path.angle);
        this.player.endSlide(Math.cos(a) * speed, Math.sin(a) * speed);
    }

    /** The scene is over (played through, or skipped: then the cat is put where the script would leave it). */
    private endCutscene (): void
    {
        const c = this.cutscene!;
        this.player.endSlide(0, 0);
        if (c.skipped) {
            events.emit(EV.CUTSCENE_SKIP, { id: c.id });
            for (const cue of c.cuesLeft) events.emit(EV.CUTSCENE_CUE, { id: c.id, cue, skipped: true });
            const end = endOf(c.steps, this.cutsceneFrom);
            const feetY = this.surfaceBelow(end.x, this.player.body.bottom - CUTSCENE.SKIP_SCAN_TILES * TILE);
            this.player.teleport(end.x, feetY - PLAYER.HEIGHT / 2);
            this.player.facing = end.facing;
        }
        const endsInGoal = c.skipped && this.goalBox?.contains(this.player.body.center.x, this.goalBox.centerY);
        this.cutscene = null;
        this.player.pose = null;
        this.player.sprint = 1;
        this.dialogue.hide();
        if (this.cameraLooking) this.cameraRig.release();
        this.cameraLooking = false;
        this.player.awaitingRelease = true;         // arrows held through the scene wait to be let go
        this.controls.reset();
        state.inCutscene = false;
        events.emit(EV.CUTSCENE_END, { id: c.id, skipped: c.skipped });
        if (endsInGoal) this.completeLevel();       // skipped on the way into the goal: the level is over
    }

    /** The owl boss: Tiled rectangle `arena` + point `owlBoss` (its feet on its tree's branch). Walls at both sides, off for now. */
    private createBoss (rect: (o: Phaser.Types.Tilemaps.TiledObject) => { x: number; y: number; width: number; height: number }, levelHeight: number): void
    {
        this.boss = null;
        this.bossIntroDone = false;
        this.arena = null;
        this.arenaWalls = null;
        const area = this.objectsOfType(LEVEL.ARENA_TYPE)[0], spot = this.objectsOfType(LEVEL.OWL_BOSS_TYPE)[0];
        if (!area || !spot) return;
        const a = this.arena = rect(area);
        // It waits (and comes back to after a death) on its tree's branch at the point, in view under the dialogue box while
        // it speaks; it circles CRUISE_PX under the arena's top (2026-12-20).
        const cruiseY = a.y + OWL_BOSS.CRUISE_PX - OWL_BOSS.FEET;
        const home = { x: spot.x!, y: spot.y! - OWL_BOSS.FEET };
        this.boss = new OwlBossEntity(this, { left: a.x, right: a.x + a.width, cruiseY }, home);
        this.physics.add.overlap(this.player, this.boss, () => { if (this.boss!.harmful) this.killPlayer('enemy'); });
        const W = OWL_BOSS.WALL_PX;
        const walls = [a.x - W / 2, a.x + a.width + W / 2].map(x => {
            const wall = this.add.zone(x, levelHeight / 2, W, levelHeight);
            this.physics.add.existing(wall, true);
            return wall;
        });
        this.arenaWalls = this.physics.add.collider(this.player, walls);
        this.arenaWalls.active = false;
    }

    /** Starts the fight when the cat is well inside the arena; opens it again once the owl flees. */
    private updateBoss (delta: number): void
    {
        const boss = this.boss, a = this.arena;
        if (!boss || !a) return;
        const cat = this.player.body;
        if (boss.phase === 'waiting' && !this.player.dying && cat.center.x > a.x + OWL_BOSS.START_INSET_PX && cat.center.x < a.x + a.width) {
            if (!this.arenaWalls!.active) {
                music.start(this, AUDIO.BOSS_MUSIC);         // crossfades from the level's track
                this.arenaWalls!.active = true;
                this.cameraRig.lock(a, OWL_BOSS.LOCK_PAN_MS);
            }
            // The owl speaks first, once a level start (2026-12-20); the fight starts when the scene is over.
            if (!this.bossIntroDone) {
                this.bossIntroDone = true;
                this.startCutscene(OWL_BOSS.SCENE.INTRO);
            } else if (!this.cutscene) {
                boss.start(OWL_BOSS.PACE[tuningOf(playerSettings.difficulty)]);      // the difficulty in Settings, read now (story: easy's)
            }
        }
        const v = this.cameras.main.worldView;
        boss.update(delta, {
            cat: { x: cat.center.x, vx: cat.velocity.x, ground: this.surfaceBelow(cat.center.x, cat.bottom) },
            catBottom: cat.bottom,
            surfaceBelow: (x, fromY) => this.surfaceBelow(x, fromY),
            view: { x: v.x, y: v.y, width: v.width, height: v.height }
        });
        if (!this.player.dying && boss.conesHit({ x: cat.x, y: cat.y, width: cat.width, height: cat.height })) this.killPlayer('enemy');
        if (this.arenaWalls!.active && (boss.phase === 'fleeing' || boss.phase === 'defeated')) this.openArena();
    }

    /**
     * The owl's last life is gone (2026-12-20): the blue bird comes to help. Two birds made now: one lands on the owl's head
     * (and pecks), its flight off ends by the cat, where the second one sits from then on (chirps, flies on to the cottage).
     */
    private startBossFinale (): void
    {
        const boss = this.boss!, a = this.arena!, head = boss.head, cat = this.player.body;
        const half = OWL_BOSS.MARGIN, x = Phaser.Math.Clamp(cat.center.x + this.player.facing * OWL_BOSS.BIRD_BY_CAT_PX, a.x + half, a.x + a.width - half);
        const spot = { x, y: this.surfaceBelow(x, cat.bottom) };
        const onHead = new PerchBird(this, OWL_BOSS.CUE.BIRD, head, { present: false, leaveTo: { dx: spot.x - head.x, dy: spot.y - head.y } });
        const byCat = new PerchBird(this, OWL_BOSS.CUE.BIRD_CAT, spot, { present: false, leaveTo: { dx: OWL_BOSS.BIRD_OFF.DX, dy: OWL_BOSS.BIRD_OFF.DY } });
        onHead.next = byCat;
        this.perchBirds.push(onHead, byCat);
        if (!this.startCutscene(OWL_BOSS.SCENE.FINALE)) boss.flee();
    }

    /** The owl's cues in its scenes: the hoot before the fight; the pecks and its flight in the finale. */
    private onBossCue ({ cue, skipped }: { cue: string; skipped: boolean }): void
    {
        const boss = this.boss;
        if (!boss) return;
        if (cue === OWL_BOSS.CUE.HOOT && !skipped) boss.pose('hoot');
        else if (cue === `${OWL_BOSS.CUE.BIRD}:${BIRD_PROP.CUE.PECK}` && !skipped) boss.pose('duck');
        else if (cue === OWL_BOSS.CUE.FLEE) boss.flee();
    }

    /** The arena's walls are up (the fight is on); exposed to the test API. */
    get arenaClosed (): boolean
    {
        return this.arenaWalls?.active ?? false;
    }

    get cameraLocked (): boolean
    {
        return this.cameraRig.locked;
    }

    /** The fight is over (won, or the cat died): the walls go and the level's own music comes back. */
    private openArena (): void
    {
        if (this.arenaWalls) this.arenaWalls.active = false;
        music.start(this, this.def.music);
        this.cameraRig.unlock();
    }

    /** The top of the first solid tile at or below `fromY` in column `x` (the level's bottom over a pit). */
    private surfaceBelow (x: number, fromY: number): number
    {
        const ground = this.map.getLayer(LEVEL.GROUND_LAYER)!.tilemapLayer;
        for (let y = Math.floor((fromY - 1) / TILE) * TILE + TILE / 2; y < this.map.heightInPixels; y += TILE) {
            const tile = ground.getTileAtWorldXY(x, y);
            if (tile?.collides && tile.pixelY >= fromY - 2) return tile.pixelY;
        }
        return this.map.heightInPixels;
    }

    /** Pixels from `tipY` down to the top of the first colliding ground tile in column `x`; past the level over a pit. */
    private fallDistance (ground: Phaser.Tilemaps.TilemapLayer, x: number, tipY: number): number
    {
        const bottom = this.map.heightInPixels;
        for (let y = Math.floor(tipY / TILE) * TILE + TILE / 2; y < bottom; y += TILE) {
            const tile = ground.getTileAtWorldXY(x, y);
            if (tile?.collides && tile.pixelY >= tipY) return tile.pixelY - tipY;
        }
        return bottom + STALACTITE.FALL_OUT_PX - tipY;
    }

    /** The map's objects of a type that are in the level on the difficulty in Settings (Tiled `difficulty`, 2026-12-20). */
    private objectsOfType (type: string)
    {
        const on = (o: Phaser.Types.Tilemaps.TiledObject) => onDifficulty(
            ((o.properties ?? []) as { name: string; value: unknown }[]).find(p => p.name === LEVEL.DIFFICULTY_PROPERTY)?.value, playerSettings.difficulty);
        return this.map.getObjectLayer(LEVEL.OBJECT_LAYER)!.objects.filter(o => o.type === type && on(o));
    }

    private createSpikes (): Phaser.Physics.Arcade.StaticGroup
    {
        const group = this.physics.add.staticGroup();

        for (const o of this.objectsOfType(LEVEL.SPIKES_TYPE)) {
            const x = o.x!, y = o.y!, w = o.width!, h = o.height!;
            // One spike image per tile, standing on the tile's bottom edge.
            for (let tx = x; tx < x + w; tx += TILE) {
                this.add.image(tx + TILE / 2, y + h, ASSETS.SPIKES.key).setOrigin(0.5, 1);
            }
            const zone = this.add.zone(x + HAZARD.SPIKE_INSET_X, y + HAZARD.SPIKE_INSET_TOP,
                w - 2 * HAZARD.SPIKE_INSET_X, h - HAZARD.SPIKE_INSET_TOP).setOrigin(0);
            group.add(zone);
        }
        return group;
    }

    private createCheckpoints (): Checkpoint[]
    {
        this.checkpoints = this.objectsOfType(LEVEL.CHECKPOINT_TYPE)
            .map(o => new Checkpoint(this, o.x!, o.y!, o.width!, o.height!, this.def.checkpoints));
        return this.checkpoints;
    }

    /** Every checkpoint's respawn point (the feet, as `Checkpoint.respawn`), straight from the map, in map order. */
    private checkpointSpots (): { x: number; y: number }[]
    {
        return this.objectsOfType(LEVEL.CHECKPOINT_TYPE).map(o => ({ x: o.x! + o.width! / 2, y: o.y! + o.height! }));
    }

    /** Dev tools: where the level's sections start (the checkpoints' x, level px). */
    get sectionStarts (): number[]
    {
        return this.checkpoints.map(c => c.respawn.x);
    }

    private reachCheckpoint (cp: Checkpoint): void
    {
        if (cp.current) return;
        const kindles = cp.look === 'mushrooms' && !cp.glowing;
        this.checkpoints.forEach(c => c.setCurrent(c === cp));
        if (kindles) events.emit(EV.GLOW_KINDLE, { ...cp.respawn, checkpoint: true });
        state.checkpoint = { ...cp.respawn };
        events.emit(EV.CHECKPOINT_REACH, { ...cp.respawn });
    }

    private createGoals (): Goal[]
    {
        const goals = this.objectsOfType(LEVEL.GOAL_TYPE);
        const last = goals[goals.length - 1];
        const exit = this.def.exit;
        const atMapEnd = exit?.at === 'mapEnd';
        // The cottage: its door on the goal's centre, standing on the goal's bottom.
        this.cottage = this.def.home && last ? new Cottage(this, last.x! + last.width! / 2, last.y! + last.height!) : null;
        this.exit = exit && last ? new CaveExit(this, exit.key,
            atMapEnd ? this.map.widthInPixels : last.x! + last.width!, atMapEnd ? this.map.heightInPixels : last.y! + last.height!, exit.front, exit.fireflies ?? !exit.front) : null;
        return goals.map(o => new Goal(this, o.x!, o.y!, o.width!, o.height!));
    }

    /** No lives left: after the death animation, the "game over" screen instead of a respawn. */
    private endGame (): void
    {
        this.completed = true;
        events.emit(EV.GAME_OVER, { coins: state.coins, coinsTotal: state.coinsTotal, timeMs: state.timeMs });
        this.scene.stop('Hud');
        this.scene.start('GameOver');
    }

    private completeLevel (): void
    {
        if (this.completed) return;
        this.completed = true;
        unlockLevel(browserStore(), PROGRESS.STORAGE_KEY, this.level + 1, LEVELS.length);     // saved for the title screen
        events.emit(EV.LEVEL_COMPLETE, { coins: state.coins, coinsTotal: state.coinsTotal, deaths: state.deaths, timeMs: state.timeMs });
        if (this.cottage) {
            // The last level: the cat walks home through the cottage door (walkHome), then the epilogue and the Ending.
            this.homecoming = new Homecoming(this.cottage.doorX, HOME);
            this.player.awaitingRelease = false;
            return;
        }
        this.scene.stop('Hud');
        this.scene.start('LevelComplete');
    }

    /** One step of the way home: opens the door, lets the cat in, shuts it, fades out. Returns the cat's "keys". */
    private walkHome (delta: number): InputSnapshot
    {
        const home = this.homecoming!, cottage = this.cottage!, sprite = this.player.sprite;
        const { walk, entered } = home.update(delta, this.player.body.center.x);
        const at = { x: cottage.doorX, y: cottage.bottom };
        if (entered === 'opening') {
            cottage.setOpen(true);
            events.emit(EV.HOME_DOOR_OPEN, at);
        } else if (entered === 'entering') {
            this.tweens.killTweensOf(sprite);           // no squash or blink left running
            this.tweens.add({ targets: sprite, alpha: 0, scale: this.player.baseScale * HOME.ENTER_SCALE, duration: HOME.ENTER_MS, ease: 'Quad.easeIn' });
        } else if (entered === 'closing') {
            // The fade runs on the tween clock, the phases on delta: they can end a frame apart. Inside means gone.
            this.tweens.killTweensOf(sprite);
            sprite.setAlpha(0).setScale(this.player.baseScale * HOME.ENTER_SCALE);
            cottage.setOpen(false);
            events.emit(EV.HOME_DOOR_SHUT, at);
        } else if (entered === 'home') {
            this.scene.stop('Hud');
            const camera = this.cameras.main;
            camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Story', { story: STORY.EPILOGUE.id }));
            camera.fadeOut(HOME.FADE_MS);
        }
        return { ...IDLE_INPUT, left: walk < 0, right: walk > 0 };
    }

    private collectCoin (coin: Coin): void
    {
        const { x, y, value, kind } = coin;
        this.coins.remove(coin, true, true);
        const lifeGained = state.collect(value);
        events.emit(EV.COIN_COLLECT, { x, y, value, kind, coins: state.coins, coinsTotal: state.coinsTotal, points: state.points });
        if (lifeGained) {
            events.emit(EV.LIFE_GAIN, { x: this.player.x, y: this.player.y });
            events.emit(EV.LIVES_CHANGE, { lives: state.lives });
        }
    }

    /** A golden fish: counted for this level and remembered in the browser for good. */
    private collectTreasure (treasure: Treasure): void
    {
        if (this.player.dying) return;
        const { x, y, id, foundBefore } = treasure;
        this.treasures.remove(treasure, true, true);
        state.treasures++;
        saveFound(browserStore(), PROGRESS.TREASURES_KEY, id);
        events.emit(EV.TREASURE_COLLECT, { x, y, id, firstTime: !foundBefore });
    }

    /** A yarn ball: the cat puffs up (already big: the ball is still taken). */
    private collectYarn (yarn: Yarn): void
    {
        if (this.player.dying) return;
        this.yarns.remove(yarn, true, true);
        if (this.player.big) return;
        this.player.grow();
        events.emit(EV.PLAYER_GROW, { x: this.player.x, y: this.player.y });
    }

    /** A claw swipe: every enemy it reaches flees, except an unscared hedgehog, whose spines prick the cat. */
    private onClaw (swipe: ClawSwipe): void
    {
        for (const b of this.boulders) if (!b.broken && clawHits(swipe, b.box)) b.hit();
        if (this.web && !this.web.torn && clawHits(swipe, this.web.box) && this.web.tear() && this.firefly?.logic.free()) {
            events.emit(EV.FIREFLY_FREE, { x: this.firefly.logic.x, y: this.firefly.logic.y });
            if (!this.cutscene) this.startCutscene(WEB.FREE_SCENE);
        }
        if (this.boss && clawHits(swipe, this.boss.body) && this.boss.hit(this.player.body.center.x) && this.boss.phase === 'beaten') this.startBossFinale();
        let pricked = false;
        for (const e of this.enemies) {
            if (e.gone || !clawHits(swipe, e.body)) continue;
            if (clawOutcome(e.spiky, e.scared) === 'flee') e.flee(swipe.dir);
            else pricked = true;
        }
        if (pricked) this.killPlayer('enemy');
    }

    /** The night's cues (M14 step 11): the toad's lick that stuns the firefly, its light back, the swarm, the lantern. */
    private onNightCue ({ cue, skipped }: { cue: string; skipped: boolean }): void
    {
        const f = this.firefly?.logic, C = NIGHT_CUES;
        if (cue === C.TOAD_LICK && !skipped) {
            const p = this.player;
            const toad = this.toads.filter(t => !t.gone).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
            this.stunNext = true;
            if (!toad?.lickNow()) this.stunFirefly();       // dark already (or no toad): stunned all the same
            // The tongue missed (the firefly still flying in from afar): the lick stuns it all the same once the tongue is out.
            else this.time.delayedCall(TOAD.SHOOT_MS, () => { if (this.stunNext) this.stunFirefly(); });
        } else if (cue === C.WAKE) {
            this.stunNext = false;
            f?.wake();                              // its 'relight' comes from the next update
        } else if (cue === C.SWARM) {
            this.swarm?.arrive(skipped);
        } else if (cue === C.LANTERN && f && this.lantern) {
            f.perchAt(this.lantern);
            events.emit(EV.FIREFLY_PERCH, { ...this.lantern });
        } else if (cue === C.FIREFLY_BYE && f && !skipped) {
            f.unperch();
        } else if (cue === C.FIREFLY_HOME && f) {
            const home = this.objectsOfType(LEVEL.PLACE_TYPE).find(o => o.name === C.HOME_PLACE);
            f.leave(home ? { x: home.x!, y: home.y! } : { x: f.x, y: f.y }, skipped);
            if (!skipped) events.emit(EV.FIREFLY_LEAVE, { x: f.x, y: f.y });
        } else if (cue === C.OWL_FAR && !skipped) {
            events.emit(EV.OWL_HOOT, { side: 0, z: 0 });
        }
    }

    /** The sled ride's story cues (M16 step 10): push the old sled, get on it at the spawn, stop dead in the leaves. */
    private onSledCue ({ cue, skipped }: { cue: string; skipped: boolean }): void
    {
        const C = SLED_STORY.CUE, grid = this.slopeGrid;
        if (!grid) return;
        if (cue === C.PUSH) this.sledPushing = !skipped;
        else if (cue === C.BOARD && !this.player.sled) {
            this.sledPushing = false;
            this.parkedSled?.destroy();
            this.parkedSled = null;
            const x = this.places[CUTSCENE.PLACE], feet = surfaceAt(grid, x, this.player.body.bottom - CUTSCENE.SKIP_SCAN_TILES * TILE) ?? this.player.body.bottom;
            this.player.teleport(x, feet - PLAYER.HEIGHT / 2);
            this.player.board(grid, this.sledSurfaces);
        } else if (cue === C.STOP && this.player.sled) {
            const { x, y } = this.player.sled;
            this.parkSled(x, y);
            this.player.dismount();
            events.emit(EV.SLED_STOP, { x, y });
        }
    }

    /** The old sled standing on its own at (x, y = the runners' bottom), behind the cat. */
    private parkSled (x: number, y: number): void
    {
        this.parkedSled?.destroy();
        this.parkedSled = this.add.image(Math.round(x), Math.round(y), sledArtKey(SLED_ART.SLED)).setOrigin(0.5, 1)
            .setDepth(DEPTH.PLAYER - SLED_STORY.PARKED_DEPTH_BELOW_CAT);
    }

    /** The tongue of a `toad-lick` cue caught the firefly: dark until `firefly-wake` (kept through deaths). */
    private stunFirefly (): void
    {
        this.stunNext = false;
        const f = this.firefly?.logic;
        if (!f) return;
        f.stun();
        events.emit(EV.FIREFLY_STUN, { x: f.x, y: f.y });
    }

    /** What the firefly sees of the cat: standing = on the ground, not moving, in control (not in a scene, not down). */
    private catView (): CatView
    {
        const p = this.player;
        const still = p.onGround && Math.abs(p.body.velocity.x) < 1 && !p.dying && !p.climbingOn && !this.cutscene;
        return { x: p.x, y: p.y, dir: p.facing, still };
    }

    private updateFirefly (delta: number): void
    {
        // The swarm at the night's end lifts the dark (M14 step 11).
        if (this.swarm) {
            this.swarm.update(delta);
            if (this.darkness) this.darkness.strength = 1 - this.swarm.logic.lift;
        }
        // Moths are drawn to the lit firefly only (none in the level: they just flutter at home).
        const lit = this.firefly && !this.firefly.logic.dark && !this.firefly.logic.caught ? { x: this.firefly.logic.x, y: this.firefly.logic.y } : null;
        for (const s of this.swarms) {
            if (s.update(delta, lit) === 'swarm') events.emit(EV.MOTHS_SWARM, { ...s.logic.center });
        }
        if (!this.firefly) return;
        const event = this.firefly.update(delta, this.catView());
        const f = this.firefly.logic;
        if (event === 'scout') events.emit(EV.FIREFLY_SCOUT, { x: f.x, y: f.y, path: f.path });
        else if (event === 'home') events.emit(EV.FIREFLY_HOME, { x: f.x, y: f.y });
        else if (event === 'relight') events.emit(EV.FIREFLY_RELIGHT, { x: f.x, y: f.y });
        for (const g of this.glows) {
            if (!f.dark && !f.caught && nearCap(g.x, g.y, GLOW.CAP_Y, f.x, f.y, GLOW.IGNITE_PX) && g.logic.kindle()) {
                events.emit(EV.GLOW_KINDLE, { x: g.x, y: g.y, checkpoint: false });
            }
        }
    }

    /** Every light in the dark (M14): the cat's own, the firefly's, lit mushrooms and night checkpoints. */
    /** The firefly's light as it shines now: dimmed by the moths crowding it (M14 step 8). */
    fireflyLight (): Light | null
    {
        if (!this.firefly) return null;
        const l = this.firefly.light;
        return { ...l, radius: l.radius * this.swarms.reduce((k, s) => k * s.logic.lightFactor, 1) };
    }

    private nightLights (): Light[]
    {
        const lights = [this.catLight()];
        if (this.firefly) lights.push(this.fireflyLight()!);
        if (this.swarm) lights.push(...this.swarm.lights);
        for (const g of [...this.glows, ...this.checkpoints]) {
            const l = g.light;
            if (l) lights.push(l);
        }
        return lights;
    }

    /** The little light the cat sees by in the dark (M14): around its body. */
    catLight (): Light
    {
        return { x: this.player.x, y: this.player.y + NIGHT.CAT_LIGHT.OFFSET_Y, radius: NIGHT.CAT_LIGHT.RADIUS_PX };
    }

    /** The things on the sled track instead of the map's (the level's own at the start; specs put their own). */
    setSledThings (things: SledThing[]): void
    {
        this.sledThings.forEach(t => t.art.forEach(a => a.destroy()));
        this.sledThings = things.map(t => ({ ...t, tripped: false, art: this.drawSledThing(t) }));
    }

    /**
     * A thing on the track (SLED_ART): standing on its rectangle's bottom, centred, behind the cat; a branch is a bowed
     * spruce: its crown in front of the cat over the rectangle, its trunk behind the track.
     */
    private drawSledThing (t: SledThing): Phaser.GameObjects.Image[]
    {
        const cx = t.x + t.width / 2, bottom = t.y + t.height;
        if (t.kind !== 'branch') return [this.add.image(cx, bottom, sledArtKey(SLED_ART.THINGS[t.kind])).setOrigin(0.5, 1).setDepth(DEPTH.PLATFORMS)];
        const ground = this.slopeGrid ? surfaceAt(this.slopeGrid, cx, bottom) ?? bottom : bottom;
        const { BRANCH } = SLED_ART;
        const trunk = this.add.image(cx, ground, sledArtKey(BRANCH.TRUNK)).setDepth(DEPTH.TREASURE);
        const crown = this.add.image(cx, bottom + BRANCH.CROWN_DROP_PX, sledArtKey(SLED_ART.THINGS.branch)).setDepth(DEPTH.FOREGROUND);
        trunk.setOrigin(BRANCH.TRUNK_ANCHOR_X / trunk.width, 1);
        crown.setOrigin(BRANCH.CROWN_ANCHOR_X / crown.width, 1);
        return [trunk, crown];
    }

    /** Surfaces instead of the map's (specs put their own; drawn only for the map's). */
    setSledSurfaces (zones: SledSurface[]): void
    {
        this.sledSurfaces = zones;
        const sled = this.player.sled;
        if (sled) { sled.surfaces = zones; sled.surface = surfaceKindAt(zones, sled.x, sled.y); }
    }

    /** Snow caps instead of the map's (specs put their own): each falls to the track below its point. */
    setSnowCaps (caps: { x: number; y: number }[]): void
    {
        this.snowCaps.forEach(c => c.destroy());
        const bottom = this.map.heightInPixels;
        this.snowCaps = caps.map(c => new SnowCapEntity(this, c.x, c.y,
            (this.slopeGrid ? surfaceAt(this.slopeGrid, c.x, c.y) ?? bottom : bottom) - c.y));
    }

    /** Whether the ground at (x, y) (its top, or just under it) is snow: the snowfield or melting snow band of the tiles. */
    snowAt (x: number, y: number): boolean
    {
        const tile = this.map.getTileAtWorldXY(x, y + 1, false, undefined, LEVEL.GROUND_LAYER) ?? this.map.getTileAtWorldXY(x, y - 1, false, undefined, LEVEL.GROUND_LAYER);
        return tile !== null && Math.floor((tile.index - 1) / TILE_BANDS.TILES) < SLED_FX.SNOW_BANDS;
    }

    /** Animals on the track instead of the map's (specs put their own): each comes out on the ground under its point and
     *  runs along the ground near it (the surface found from a tile above where it came out). */
    setCrossers (crossers: { kind: CrosserKind; x: number; y: number }[]): void
    {
        this.crossers.forEach(c => c.destroy());
        this.crossers = crossers.map(c => {
            const grid = this.slopeGrid, y = grid ? surfaceAt(grid, c.x, c.y - TILE) ?? c.y : c.y;
            return new CrosserEntity(this, c.kind, c.x, y, x => grid ? surfaceAt(grid, x, y - 2 * TILE) ?? y : y);
        });
    }

    /** The other surfaces (SLED.SURFACE_LOOK): a ragged band along the ground, column by column (the same every start). */
    private drawSurfaces (grid: SlopeGrid): void
    {
        const g = this.add.graphics().setDepth(DEPTH.PLATFORMS);
        for (const z of this.sledSurfaces) {
            const L = SLED.SURFACE_LOOK[z.kind];
            for (let x = Math.floor(z.left); x < z.right; x++) {
                const y = surfaceAt(grid, x + 0.5, z.top);
                if (y === null || y > z.bottom) continue;
                const top = Math.round(y), r = tileHash(x, top);
                const up = r < L.SPARSE ? Math.round(L.UP * tileHash(top, x)) : 0;
                g.fillStyle(L.COLOR, L.ALPHA).fillRect(x, top - up, 1, up + L.DOWN);
                if (tileHash(x * 7, top * 3) < L.GLINT) g.fillStyle(L.LIGHT, L.ALPHA).fillRect(x, top - up, 1, 1);
            }
        }
    }

    /** The sled against a wall, the things on the track and the snow caps: a bump or snow trips it, anything else is a crash. */
    private updateSledThings (delta: number): void
    {
        const sled = this.player.sled!;
        if (sled.onGround && sled.speed > SLED.SOUND.QUIET_SPEED) {
            this.swishPx += sled.speed * delta / 1000;
            if (this.swishPx >= SLED.SOUND.EVERY_PX) {
                this.swishPx %= SLED.SOUND.EVERY_PX;
                events.emit(EV.SLED_SWISH, { x: sled.x, y: sled.y, speed: sled.speed, snow: this.snowAt(sled.x, sled.y) });
            }
        }
        const box = sled.box(SLED.BOX);
        for (const cap of this.snowCaps) {
            if (cap.update(delta / 1000, box, sled.vx, sled.coastAx, !this.player.invulnerable)) {
                sled.stumble();
                events.emit(EV.SLED_STUMBLE, { x: sled.x, y: sled.y, kind: 'snow' });
            }
        }
        for (const animal of this.crossers) {
            animal.update(delta / 1000, box.right, sled.vx);
            if (!animal.hits(box, SLED.THING_INSET_PX)) continue;
            animal.leave(false);            // it is not hurt: it leaps away (and the cat falls, unless it blinks)
            this.crashSled(animal.life.kind);
            if (this.player.dying || !this.player.sled) return;
        }
        if (sled.wallImpact > SLED.CRASH_SPEED) this.crashSled('wall');
        for (const thing of sledMeets(sled.box(SLED.BOX), this.sledThings, SLED.THING_INSET_PX, t => t.tripped)) {
            if (this.player.dying || !this.player.sled) return;
            if (sledOutcome(thing.kind) === 'stumble') {
                thing.tripped = true;
                sled.stumble();
                events.emit(EV.SLED_STUMBLE, { x: sled.x, y: sled.y, kind: thing.kind });
            } else this.crashSled(thing.kind);
        }
    }

    /**
     * A crash on the sled: a big cat shrinks (and rides on through, blinking), a small one loses a life. Into a pit's far
     * side (a wall with no ground under the sled: it can only fall on down the pit) even a big cat is down, as in a pit
     * (2026-12-22 playtest: it shrank and stuck in the pit's wall).
     */
    private crashSled (kind: string): void
    {
        if (this.player.invulnerable || this.player.dying) return;
        const sled = this.player.sled!;
        const intoPit = kind === 'wall' && !sled.onGround && surfaceAt(this.slopeGrid!, sled.x, sled.y) === null;
        events.emit(EV.SLED_CRASH, { x: this.player.x, y: this.player.y, kind });
        this.killPlayer('crash', intoPit);
    }

    /** `fatal`: down even if big (a fall into a pit, before the cat is off the map's bottom). */
    private killPlayer (cause: DeathCause, fatal = false): void
    {
        // Already down (several hazards in one step count once), or just respawned (a pit still counts). Home: safe.
        if (this.completed || this.cutscene || this.player.dying || (this.player.invulnerable && cause !== 'pit')) return;
        // Big (yarn): a hit only shrinks the cat. A pit is always the end.
        if (this.player.big && cause !== 'pit' && !fatal) {
            this.player.shrink();
            events.emit(EV.PLAYER_SHRINK, { x: this.player.x, y: this.player.y, cause });
            return;
        }

        const lives = state.loseLife();
        events.emit(EV.PLAYER_DIE, { x: this.player.x, y: this.player.y, cause, lives });
        events.emit(EV.LIVES_CHANGE, { lives });
        this.player.die();
        this.cameraRig.hold();
        this.respawnInMs = DEATH.ANIM_MS;
    }

    /** After the death animation: back at the checkpoint, with every crumbling platform in place. */
    private respawnPlayer (): void
    {
        const { x, y } = state.checkpoint;
        this.player.respawn(x, y);
        if (this.slopeGrid) this.player.board(this.slopeGrid, this.sledSurfaces);     // back on the sled, at rest at the checkpoint
        this.sledThings.forEach(t => { t.tripped = false; });
        this.snowCaps.forEach(c => c.reset());
        this.crossers.forEach(c => c.reset());      // back where they waited
        this.firefly?.logic.snapTo(this.catView());
        this.toads.forEach(t => t.reset());     // unlike the others, a toad driven off is back after a death
        this.spiders.forEach(s => s.reset());   // hanging again (one driven off stays gone)
        this.swarms.forEach(s => s.logic.reset());     // scattered moths are back on their spot
        this.crumbles.forEach(c => c.reset());
        this.stalactites.forEach(s => s.reset());
        this.owlStrike?.reset();                // away a while, then circling again
        // A yarn ball marked `respawn` is back if it was taken (the cat comes back small).
        for (const spot of this.yarnRespawns) {
            if (!(this.yarns.getChildren() as Yarn[]).some(y => y.x === spot.x)) this.yarns.add(new Yarn(this, spot.x, spot.y));
        }
        if (this.boss?.logic.fighting) {        // the fight starts over when the cat comes back
            this.boss.reset();
            this.openArena();
        }
        this.cameraRig.resume();
        this.controls.reset();      // a key still held from before the death is not a new press
        events.emit(EV.PLAYER_RESPAWN, { x, y });
    }
}
