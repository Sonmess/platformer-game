import Phaser, { Scene } from 'phaser';
import { ASSETS, AUDIO, COIN, DEATH, DEPTH, GROUND_TILES, HAZARD, HOME, LEVEL, LEVELS, OWL_BOSS, PLATFORM, PLAYER, PROGRESS, SECRET, STALACTITE, TILE, TITLE, levelDef, levelNumber, type PlatformLevelDef } from '../config/constants';
import { EV, events, type DeathCause } from '../core/events';
import { clawHits, clawOutcome, type ClawSwipe } from '../core/claw';
import { inMeowRange, type MeowWave } from '../core/meow';
import { state, type LevelEntry } from '../core/state';
import { browserStore, loadFound, saveFound, unlockLevel } from '../core/progress';
import { tileVariant } from '../core/tiles';
import { Homecoming } from '../core/homecoming';
import { CaveExit } from '../entities/CaveExit';
import { Checkpoint } from '../entities/Checkpoint';
import { Climbable } from '../entities/Climbable';
import { Coin } from '../entities/Coin';
import { Cottage } from '../entities/Cottage';
import { Bat } from '../entities/Bat';
import { OwlBossEntity } from '../entities/OwlBoss';
import { Boulder } from '../entities/Boulder';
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
import { SoundEffects } from '../systems/Audio';
import { CameraRig } from '../systems/CameraRig';
import { takePauseRequest } from '../systems/orientation';
import { Effects } from '../systems/Effects';
import { IDLE_INPUT, Input, type InputSnapshot } from '../systems/Input';
import { music } from '../systems/Music';
import { Parallax } from '../systems/Parallax';

export class Game extends Scene
{
    player: Player;
    map: Phaser.Tilemaps.Tilemap;
    private controls: Input;
    private cameraRig: CameraRig;
    parallax: Parallax;
    effects: Effects;
    checkpoints: Checkpoint[] = [];
    enemies: Enemy[] = [];
    platforms: MovingPlatform[] = [];
    crumbles: CrumblePlatform[] = [];
    climbables: Climbable[] = [];
    stalactites: Stalactite[] = [];
    secrets: Secret[] = [];
    boulders: Boulder[] = [];
    treasures: Phaser.Physics.Arcade.StaticGroup;
    /** The level's way out drawn around the goal, if it has one (the cave). */
    exit: CaveExit | null = null;
    /** The cottage at the goal of the last level (`def.home`). */
    cottage: Cottage | null = null;
    /** The owl boss and its arena (level 5); null in levels without one. The walls close the arena during the fight. */
    boss: OwlBossEntity | null = null;
    arena: { x: number; y: number; width: number; height: number } | null = null;
    private arenaWalls: Phaser.Physics.Arcade.Collider | null = null;
    /** The cat walking home through the cottage door (the goal of the last level touched); null otherwise. */
    homecoming: Homecoming | null = null;
    coins: Phaser.Physics.Arcade.StaticGroup;
    yarns: Phaser.Physics.Arcade.StaticGroup;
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

    init (data?: { level?: number; entry?: LevelEntry })
    {
        this.level = levelNumber(data?.level ?? 1);
        state.enter(data?.entry ?? 'new');
        const def = levelDef(this.level);
        if (def.kind !== 'platform') throw new Error(`level ${this.level} is not a platformer level: start it with levelScene()`);
        this.def = def;
        this.completed = false;
        this.respawnInMs = 0;
        this.homecoming = null;
    }

    create ()
    {
        const def = this.def;
        this.parallax = new Parallax(this, def.parallax, def.skyColor, def.sun);

        this.map = this.make.tilemap({ key: def.map });
        const tileset = this.map.addTilesetImage(this.map.tilesets[0].name, def.tiles.key)!;
        // Platform looks come from this level's tiles; baked once per level (textures outlive restarts).
        const platformPrefix = platformTexturePrefix(def.map), crumblePrefix = crumbleTexturePrefix(def.map);
        bakePlatformTextures(this.textures, def.tiles.key, platformPrefix);
        bakeCrumbleTextures(this.textures, def.crumble.key, crumblePrefix);
        this.map.createLayer(LEVEL.DECOR_LAYER, tileset);
        const ground = this.map.createLayer(LEVEL.GROUND_LAYER, tileset) as Phaser.Tilemaps.TilemapLayer;
        ground.setCollisionByProperty({ collides: true });
        // Variety: swap plain tiles for their variants (after the collision setup; a tile keeps its collision flags).
        ground.forEachTile(t => { t.index = tileVariant(t.index, t.x, t.y, GROUND_TILES.VARIANTS, GROUND_TILES.PLAIN_SHARE); });

        const { widthInPixels: w, heightInPixels: h } = this.map;
        this.physics.world.setBounds(0, 0, w, h);
        this.physics.world.setBoundsCollision(true, true, true, false);    // open bottom: pits kill

        const spawn = this.map.findObject(LEVEL.OBJECT_LAYER, o => o.name === LEVEL.SPAWN_OBJECT)!;
        // Where the level starts (decoration, behind the cat): on the floor at the left edge, or on the level's bottom-left
        // corner (the jetty: it covers the tiles the cat stands on over the water).
        if (def.entrance) this.add.image(0, def.entrance.at === 'mapStart' ? h : spawn.y!, def.entrance.key).setOrigin(0, 1).setDepth(DEPTH.CLIMBABLES);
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

        this.player = new Player(this, spawn.x!, spawn.y! - PLAYER.HEIGHT / 2);
        this.player.climbables = this.climbables;
        this.boulders = this.objectsOfType(LEVEL.BOULDER_TYPE).map(o => new Boulder(this, rect(o)));
        this.physics.add.collider(this.player, ground);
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

        this.coins = this.physics.add.staticGroup(coinObjects.map(o => new Coin(this, o.x!, o.y!, valueOf(o))));
        this.physics.add.overlap(this.player, this.coins, (_p, coin) => this.collectCoin(coin as Coin));
        this.physics.add.overlap(this.player, this.createGoals(), () => this.completeLevel());
        this.yarns = this.physics.add.staticGroup(this.objectsOfType(LEVEL.YARN_TYPE).map(o => new Yarn(this, o.x!, o.y!)));
        this.physics.add.overlap(this.player, this.yarns, (_p, y) => this.collectYarn(y as Yarn));

        // Secret rooms: fake rock (no collision) with a golden fish inside; a tight one only a small cat squeezes into.
        this.secrets = this.objectsOfType(LEVEL.SECRET_TYPE).map(o => {
            const props = (o.properties ?? []) as { name: string; value: unknown }[];
            const prop = (name: string) => props.find(p => p.name === name)?.value;
            return new Secret(this, { x: o.x!, y: o.y!, width: o.width!, height: o.height! }, ground,
                prop(SECRET.ENTRANCE_PROPERTY) === 'left' ? 'left' : 'right', prop(SECRET.TIGHT_PROPERTY) === true,
                prop(SECRET.HINT_PROPERTY) !== false);
        });
        this.physics.add.collider(this.player, this.secrets.flatMap(s => s.barrier ? [s.barrier] : []), undefined, () => this.player.big);
        const found = loadFound(browserStore(), PROGRESS.TREASURES_KEY);
        this.treasures = this.physics.add.staticGroup(treasureObjects.map((o, i) => {
            const id = `${def.map}:${i}`;
            return new Treasure(this, o.x!, o.y!, id, found.includes(id));
        }));
        this.physics.add.overlap(this.player, this.treasures, (_p, t) => this.collectTreasure(t as Treasure));

        // Stalactites fall to the first solid tile below them (or out of the level over a pit).
        this.stalactites = this.objectsOfType(LEVEL.STALACTITE_TYPE).map(o => new Stalactite(this, o.x!, o.y!, this.fallDistance(ground, o.x!, o.y! + STALACTITE.SPRITE_HEIGHT)));
        const hedgehogs = this.objectsOfType(LEVEL.HEDGEHOG_TYPE).map(o => new Hedgehog(this, rect(o), ground));
        const crows = this.objectsOfType(LEVEL.CROW_TYPE).map(o => new Crow(this, rect(o)));
        const snakes = this.objectsOfType(LEVEL.SNAKE_TYPE).map(o => new Snake(this, rect(o), ground));
        const bats = this.objectsOfType(LEVEL.BAT_TYPE).map(o => new Bat(this, o.x!, o.y!));
        this.enemies = [...hedgehogs, ...crows, ...snakes, ...bats];     // specs index snakes after crows, then bats
        this.physics.add.collider([...hedgehogs, ...snakes], ground);     // crows fly a fixed path
        this.physics.add.overlap(this.player, this.enemies, (_p, e) => { if ((e as Enemy).harmful) this.killPlayer('enemy'); });
        this.createBoss(rect, h);
        // A meow scares every enemy within its reach (enemies never read the player directly).
        const onMeow = (wave: MeowWave) => this.enemies.forEach(e => { if (!e.gone && inMeowRange(wave, e.body.center)) e.scare(); });
        events.on(EV.PLAYER_MEOW, onMeow);
        events.on(EV.PLAYER_CLAW, this.onClaw, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            events.off(EV.PLAYER_MEOW, onMeow);
            events.off(EV.PLAYER_CLAW, this.onClaw, this);
        });

        // Juice and sound only listen to events; the game plays the same without them.
        new SoundEffects(this);
        this.effects = new Effects(this, this.player);
        this.controls = new Input(this);
        music.start(this, def.music);     // crossfades when the level's track differs
        if (def.sun || def.parallax.some(l => l.tintTo !== undefined || l.fadeIn)) this.parallax.setProgressRange(w - this.cameras.main.width);
        this.cameraRig = new CameraRig(this.cameras.main, this.player, { width: w, height: h });
        this.cameraRig.snap();     // the camera survives scene restarts; never start from the old scroll
        this.cameras.main.fadeIn(TITLE.FADE_MS);

        this.scene.launch('Hud');

        // Keys pressed while paused (the Esc/P that resumed, a jump) must not act once play continues.
        const onResume = () => this.controls.reset();
        this.events.on(Phaser.Scenes.Events.RESUME, onResume);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.RESUME, onResume));
    }

    update (_time: number, delta: number)
    {
        if (this.completed && !this.homecoming) return;
        const keys = this.controls.read();
        music.handleKeys(keys);
        if (this.homecoming) {
            // On the way home the keys do nothing: the cat walks to the door by itself; nothing can hurt it.
            this.player.update(this.walkHome(delta), delta);
            this.cameraRig.update(delta);
            for (const enemy of this.enemies) enemy.update(delta, this.player.getBounds());
            return;
        }
        const input = keys;
        if (input.pausePressed || takePauseRequest()) {        // the pause key, or the phone turned upright
            this.scene.launch('Pause');
            this.scene.pause();     // freezes physics, timers, tweens, animations and particles
            this.scene.pause('Hud');    // the meow refill bar runs on the Hud's clock
            return;
        }
        state.timeMs += delta;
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
            this.cameraRig.update(delta);
        }
        for (const crumble of this.crumbles) crumble.update(delta);
        const playerBounds = this.player.getBounds();
        for (const s of this.stalactites) s.update(delta, playerBounds);
        for (const s of this.secrets) s.update(delta, playerBounds);
        if (this.stalactites.some(s => s.hurts(playerBounds))) this.killPlayer('stalactite');
        for (const enemy of this.enemies) enemy.update(delta, playerBounds);
        if (this.enemies.some(e => e.poisons(playerBounds))) this.killPlayer('poison');
        this.updateBoss(delta);
    }

    /** The owl boss: Tiled rectangle `arena` + point `owlBoss` (where it waits, its feet). Walls at both sides, off for now. */
    private createBoss (rect: (o: Phaser.Types.Tilemaps.TiledObject) => { x: number; y: number; width: number; height: number }, levelHeight: number): void
    {
        this.boss = null;
        this.arena = null;
        this.arenaWalls = null;
        const area = this.objectsOfType(LEVEL.ARENA_TYPE)[0], spot = this.objectsOfType(LEVEL.OWL_BOSS_TYPE)[0];
        if (!area || !spot) return;
        const a = this.arena = rect(area);
        const home = { x: spot.x!, y: spot.y! - OWL_BOSS.FEET };
        this.boss = new OwlBossEntity(this, { left: a.x, right: a.x + a.width, cruiseY: home.y }, home);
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
            boss.start();
            music.start(this, AUDIO.BOSS_MUSIC);         // crossfades from the level's track
            this.arenaWalls!.active = true;
            this.cameraRig.lock(a, OWL_BOSS.LOCK_PAN_MS);
        }
        boss.update(delta, { x: cat.center.x, y: this.surfaceBelow(cat.center.x, cat.bottom) - OWL_BOSS.FEET });
        if (this.arenaWalls!.active && (boss.phase === 'fleeing' || boss.phase === 'defeated')) this.openArena();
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

    private objectsOfType (type: string)
    {
        return this.map.getObjectLayer(LEVEL.OBJECT_LAYER)!.objects.filter(o => o.type === type);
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
            .map(o => new Checkpoint(this, o.x!, o.y!, o.width!, o.height!));
        return this.checkpoints;
    }

    private reachCheckpoint (cp: Checkpoint): void
    {
        if (cp.current) return;
        this.checkpoints.forEach(c => c.setCurrent(c === cp));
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
            atMapEnd ? this.map.widthInPixels : last.x! + last.width!, atMapEnd ? this.map.heightInPixels : last.y! + last.height!) : null;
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
            // The last level: the cat walks home through the cottage door (walkHome), then the Ending scene.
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
            camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Ending'));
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
        if (this.boss && clawHits(swipe, this.boss.body)) this.boss.hit();
        let pricked = false;
        for (const e of this.enemies) {
            if (e.gone || !clawHits(swipe, e.body)) continue;
            if (clawOutcome(e.spiky, e.scared) === 'flee') e.flee(swipe.dir);
            else pricked = true;
        }
        if (pricked) this.killPlayer('enemy');
    }

    private killPlayer (cause: DeathCause): void
    {
        // Already down (several hazards in one step count once), or just respawned (a pit still counts). Home: safe.
        if (this.completed || this.player.dying || (this.player.invulnerable && cause !== 'pit')) return;
        // Big (yarn): a hit only shrinks the cat. A pit is always the end.
        if (this.player.big && cause !== 'pit') {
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
        this.crumbles.forEach(c => c.reset());
        this.stalactites.forEach(s => s.reset());
        if (this.boss?.logic.fighting) {        // the fight starts over when the cat comes back
            this.boss.reset();
            this.openArena();
        }
        this.cameraRig.resume();
        this.controls.reset();      // a key still held from before the death is not a new press
        events.emit(EV.PLAYER_RESPAWN, { x, y });
    }
}
