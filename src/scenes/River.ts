import Phaser, { Scene } from 'phaser';
import { ASSETS, FEATHERS, FIREFLY, GAME, LEVELS, MEOW, PROGRESS, RIVER, TITLE, featherKind, levelDef, levelNumber, type RiverLevelDef } from '../config/constants';
import { EV, events } from '../core/events';
import { Beaver, meowReaches } from '../core/beaver';
import { Cooldown } from '../core/meow';
import { ShoreVisit } from '../core/shore';
import { browserStore, unlockLevel } from '../core/progress';
import { Hop, Plunge, bankDecor, forestTree, owlLook, castOffFactor, crashes, driftSpeed, inWhirlEye, reaches, waterLevel, waterPush, depthAtRow, hash01, keepOnRiver, lastBuoy, obstacleBox, pixelScale, project, steer, type RiverRoute, type RiverThing, type RiverView } from '../core/river';
import { state, type LevelEntry } from '../core/state';
import { sectionStart } from '../core/sections';
import { RIVER_ROUTES } from '../levels';
import { SoundEffects } from '../systems/Audio';
import { Input } from '../systems/Input';
import { music } from '../systems/Music';
import { takePauseRequest } from '../systems/orientation';

/**
 * The boat ride (M6), seen from behind the cat: the boat drifts forward on its own, ← → steer it across the river and
 * a jump key makes it hop. Rocks must be steered around, logs steered around or hopped over; a crash costs a life (a
 * big cat only shrinks) and the ride goes on from the last buoy with a lantern. Every frame the water and banks are drawn
 * as shapes and the art (tools/river.mjs) is placed and scaled by the projection in src/core/river.ts, nearer things
 * in front. A waterfall halfway (route `falls`) drops the boat to lower, faster water. Shares the HUD, pause, results and
 * game over with the platformer levels. Beavers swim across; a meow (X) sends them under for a while. Currents push the
 * boat sideways, whirlpools pull it toward their eye (a crash). It starts moored to a post by a jetty: the rope snaps and
 * the boat drifts off.
 */
export class River extends Scene
{
    /** The level being played (1-based) and its definition. */
    level = 4;
    private def: RiverLevelDef;
    /** Dev only (`?at=C`): the section to start in, at the buoy before it (0 = the jetty). */
    private startSection = 0;
    /** How the level was entered (sent with `level:start` for the statistics, M17). */
    private entry: LevelEntry = 'new';
    route: RiverRoute;
    private controls: Input;
    private gfx: Phaser.GameObjects.Graphics;
    /** Over the water, under every sprite: the moon's glints, ripples and the hopping boat's shadow. */
    private fx: Phaser.GameObjects.Graphics;
    /** In front of everything on the river: the splash at the foot of the waterfall. */
    private splashFx: Phaser.GameObjects.Graphics;
    boatSprite: Phaser.GameObjects.Sprite;
    /** The firefly of the deep woods sits on the lantern (M14 step 11): the lantern's light is hers. */
    /** The firefly sitting on the lantern (M14 step 11): the lantern's light is hers. */
    lanternFirefly!: Phaser.GameObjects.Sprite;
    /** One drawing per route thing (a log is its middle and two ends), in route order. */
    thingArt: Phaser.GameObjects.GameObject[][] = [];
    private bankPool: Phaser.GameObjects.Image[] = [];
    private jetty: Phaser.GameObjects.Image;
    /** Bank decorations drawn this frame; exposed to the test API. */
    banksShown = 0;
    private readonly view: RiverView = { centerX: GAME.WIDTH / 2, horizonY: RIVER.HORIZON_Y, boatY: RIVER.BOAT_Y, camDist: RIVER.CAM_DIST };
    /** The boat: across (0 = the middle), its speed across, and how far it has come along the river. */
    boat = { x: 0, vx: 0, z: 0 };
    readonly hop = new Hop(RIVER.HOP);
    /** Going over the waterfall (its level falls from 0 to -drop). */
    readonly plunge = new Plunge(RIVER.FALLS.FALL_MS);
    /** The water level the view is set to: follows the boat's level with a lag, so the fall is seen. */
    camLevel = 0;
    /** Time left of the big splash at the foot of the waterfall. */
    splashMs = 0;
    /** Owls: when each hooted (game ms; route index), for its hoot frame. */
    owlHoots = new Map<number, number>();
    /** Fireflies lit this frame; exposed to the test API. */
    firefliesLit = 0;
    /** Distances of everything on the water a firefly would avoid (sorted): quiet stretches have more of them. */
    private busyZ: number[] = [];
    /** Animals on the banks by route index. */
    shore = new Map<number, ShoreVisit>();
    /** Beavers by route index. */
    beavers = new Map<number, Beaver>();
    readonly meowCooldown = new Cooldown(MEOW.COOLDOWN_MS);
    /** Time left of the meow's wave drawn ahead of the boat. */
    private meowFxMs = 0;
    /** Time since the level began, for the cast-off (Infinity once it is over or skipped). */
    introMs = 0;
    private post: Phaser.GameObjects.Image;
    private startJetty: Phaser.GameObjects.Image;
    /** How fast the water pushes the boat across now (currents, whirlpools), px/s. */
    push = 0;
    /** In a whirlpool's pull (its gurgle plays on the way in). */
    private inWhirl = false;
    /** When each diving beaver went under (ms of game time), for its splash. */
    private divedAt = new Map<number, number>();
    private completed = false;
    /** Time left of the crash (the boat stops and sinks a little; 0 = not crashing). */
    crashMs = 0;
    /** Time left untouchable after coming back at a buoy (the boat blinks). */
    invulnerableMs = 0;
    /** Puffed up by a yarn ball: a crash only shrinks the cat. */
    big = false;
    /** Feathers picked up (route index → ms of its pop left; stays at 0 once it has popped). Kept through crashes. */
    readonly collected = new Map<number, number>();

    constructor ()
    {
        super('River');
    }

    init (data?: { level?: number; entry?: LevelEntry; section?: number })
    {
        this.level = levelNumber(data?.level ?? 1);
        this.startSection = data?.section ?? 0;
        this.entry = data?.entry ?? 'new';
        state.enter(this.entry);
        const def = levelDef(this.level);
        if (def.kind !== 'river') throw new Error(`level ${this.level} is not a river level: start it with levelScene()`);
        this.def = def;
        this.route = RIVER_ROUTES[def.route];
        this.boat = { x: RIVER.CAST_OFF.BOAT_X, vx: 0, z: 0 };
        this.introMs = 0;
        this.hop.reset();
        this.plunge.reset();
        this.camLevel = 0;
        this.splashMs = 0;
        this.meowCooldown.reset();
        this.meowFxMs = 0;
        this.push = 0;
        this.inWhirl = false;
        this.divedAt.clear();
        const feelOf = { hedgehog: RIVER.SHORE.HEDGEHOG, beaver: RIVER.SHORE.BEAVER, deer: RIVER.SHORE.DEER };
        this.owlHoots.clear();
        this.busyZ = this.route.things.filter(t => ['rock', 'log', 'whirlpool', 'beaver'].includes(t.type)).map(t => t.z).sort((a, b) => a - b);
        this.shore = new Map(this.route.things.flatMap((t, i) => {
            if (t.type !== 'shore') return [];
            const F = feelOf[t.animal];
            return [[i, new ShoreVisit(t.z, { ...F, TRIGGER: F.TRIGGER_S * driftSpeed(t.z, this.route.falls, RIVER.SPEED, RIVER.FALLS.SPEED_BELOW) })] as const];
        }));
        this.beavers = new Map(this.route.things.flatMap((t, i) => t.type === 'beaver'
            ? [[i, new Beaver(t.x, t.span ?? RIVER.BEAVER.SPAN, t.z, RIVER.BEAVER, t.z * 0.37)] as const] : []));
        this.completed = false;
        this.crashMs = 0;
        this.invulnerableMs = 0;
        this.big = false;
        this.collected.clear();
    }

    create ()
    {
        const feathers = this.route.things.filter(t => t.type === 'feather');
        state.reset(this.level, { x: 0, y: 0 }, feathers.length, feathers.reduce((sum, f) => sum + f.value, 0), 0);
        this.cameras.main.setBackgroundColor(this.def.skyColor);
        const { ART, SKY } = RIVER;
        const sky = this.textures.get(SKY.KEY).getSourceImage() as HTMLImageElement;
        this.add.tileSprite(0, RIVER.HORIZON_Y - SKY.TREELINE_Y, GAME.WIDTH, sky.height, SKY.KEY).setOrigin(0)
            .setTilePosition(SKY.MOON_COL - RIVER.MOON_X, 0).setDepth(DEPTH_SKY);
        this.gfx = this.add.graphics().setDepth(DEPTH_WATER);
        this.fx = this.add.graphics().setDepth(DEPTH_WATER + 1);
        this.splashFx = this.add.graphics().setDepth(DEPTH_FRONT);
        this.lanternFirefly = this.add.sprite(0, 0, FIREFLY.LOOK.SPRITE.key, 0).setDepth(DEPTH_FRONT + 1);
        this.thingArt = this.route.things.map(t => {
            if (t.type === 'rock') return [this.add.image(0, 0, ART.ROCK.key).setOrigin(0.5, ART.ROCK.waterline / 28)];
            if (t.type === 'buoy') return [this.add.sprite(0, 0, ART.BUOY.key, 0).setOrigin(0.5, ART.BUOY.waterline / ART.BUOY.frameHeight)];
            if (t.type === 'current' || t.type === 'whirlpool') return [];
            if (t.type === 'shore') return [this.add.sprite(0, 0, t.animal === 'beaver' ? ART.SHORE_BEAVER.key : t.animal === 'deer' ? ART.DEER.key : ASSETS.HEDGEHOG.walk.key, 0)
                .setOrigin(0.5, 1).setVisible(false)];
            if (t.type === 'owl') return [this.add.sprite(0, 0, ART.OWL.key, 0).setOrigin(0.5, 1)];
            if (t.type === 'yarn') return [this.add.image(0, 0, ASSETS.YARN.key).setOrigin(0.5, 1)];     // drawn on the water (drawFlow)
            if (t.type === 'beaver') return [this.add.sprite(0, 0, ART.BEAVER.key, 0).setOrigin(0.5, ART.BEAVER.waterline / ART.BEAVER.frameHeight)];
            if (t.type === 'feather') return [this.add.sprite(0, 0, FEATHERS[featherKind(t.value)].key, 0).setOrigin(0.5, 1).play(FEATHERS[featherKind(t.value)].anim)];
            const middle = this.add.tileSprite(0, 0, t.width, 12, ART.LOG_MIDDLE.key).setOrigin(0.5, ART.LOG_MIDDLE.waterline / 12);
            const ends = [false, true].map(flip => this.add.image(0, 0, ART.LOG_END.key).setOrigin(0.5, ART.LOG_MIDDLE.waterline / 12).setFlipX(flip));
            return [middle, ...ends];
        });
        this.bankPool = Array.from({ length: RIVER.BANK_POOL }, () => this.add.image(0, 0, ART.DECOR[0].key).setOrigin(0.5, 1).setVisible(false));
        this.jetty = this.add.image(0, 0, ART.JETTY.key).setOrigin(0.5, ART.JETTY.waterline / 44);
        this.startJetty = this.add.image(0, 0, ART.JETTY.key).setOrigin(0.5, ART.JETTY.waterline / 44);
        this.post = this.add.image(0, 0, ART.POST.key).setOrigin(0.5, ART.POST.waterline / 52);
        this.boatSprite = this.add.sprite(0, 0, ART.BOAT.key, 0).setOrigin(0.5, ART.BOAT.waterline / ART.BOAT.frameHeight);

        new SoundEffects(this);
        this.controls = new Input(this);
        music.start(this, this.def.music);
        this.cameras.main.fadeIn(TITLE.FADE_MS);
        this.scene.launch('Hud');

        const onPlunge = () => this.cameras.main.shake(RIVER.FALLS.SHAKE_MS, RIVER.FALLS.SHAKE);
        events.on(EV.BOAT_PLUNGE, onPlunge);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => events.off(EV.BOAT_PLUNGE, onPlunge));
        const onResume = () => this.controls.reset();
        this.events.on(Phaser.Scenes.Events.RESUME, onResume);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.RESUME, onResume));
        // Dev only (`?at=C`): the boat starts at the buoy before that section, as if it had just passed it.
        const startZ = sectionStart(this.sectionStarts, this.startSection, z => z);
        if (startZ !== null) {
            this.teleport(0, startZ);
            state.checkpoint = { x: 0, y: startZ };
        }
        this.draw();
        events.emit(EV.LEVEL_START, { entry: this.entry, kind: 'river', starts: this.sectionStarts });
    }

    /** Dev tools: where the ride's sections start (the buoys' z). */
    get sectionStarts (): number[]
    {
        return this.route.things.filter(t => t.type === 'buoy').map(t => t.z);
    }

    update (_time: number, delta: number)
    {
        if (this.completed) return;
        const input = this.controls.read();
        music.handleKeys(input);
        if (input.pausePressed || takePauseRequest()) {        // the pause key, or the phone turned upright
            this.scene.launch('Pause', { level: 'River' });
            this.scene.pause();
            this.scene.pause('Hud');
            return;
        }
        state.timeMs += delta;
        const dt = delta / 1000;
        if (this.crashMs > 0) {
            // The boat is stopped; the river waits until it comes back at the buoy (or the game is over).
            this.crashMs -= delta;
            if (this.crashMs <= 0) {
                if (state.gameOver) this.endGame();
                else this.respawn();
            }
            this.draw();
            return;
        }
        this.invulnerableMs = Math.max(0, this.invulnerableMs - delta);
        this.meowCooldown.update(delta);
        this.meowFxMs = Math.max(0, this.meowFxMs - delta);
        if (input.meowPressed && this.meowCooldown.trigger()) this.meow();

        // The start: moored until the rope snaps, then gathering speed.
        const C = RIVER.CAST_OFF, moored = this.introMs <= C.WAIT_MS;
        if (this.introMs !== Infinity) {
            this.introMs += delta;
            if (moored && this.introMs > C.WAIT_MS) events.emit(EV.BOAT_CAST_OFF, { x: this.boat.x, z: this.boat.z });
            if (this.introMs > C.WAIT_MS + C.EASE_MS + C.RECOIL_MS) this.introMs = Infinity;
        }
        const falling = this.plunge.active;
        const dir = falling || moored ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);     // no steering while it falls or is tied
        const vx = steer(this.boat.vx, dir, dt, RIVER.STEER);
        const here = { x: this.boat.x, z: this.boat.z, height: this.hop.height };
        this.push = falling ? 0 : waterPush(here, this.route.things, RIVER.FLOW);
        const whirling = this.push !== 0 && this.route.things.some(t => t.type === 'whirlpool' && Math.hypot(t.x - here.x, t.z - here.z) < (t.radius ?? RIVER.FLOW.WHIRL_RADIUS));
        if (whirling && !this.inWhirl) events.emit(EV.WHIRL_ENTER, { x: here.x, z: here.z });
        this.inWhirl = whirling;
        const kept = keepOnRiver(this.boat.x + (vx + this.push) * dt, vx, RIVER.WIDTH, RIVER.BOAT.WIDTH);
        this.boat.x = kept.x;
        this.boat.vx = kept.vx;
        if (!falling && !moored && input.jumpPressed && this.hop.start()) events.emit(EV.BOAT_HOP, { x: this.boat.x, z: this.boat.z });
        if (this.hop.step(dt)) events.emit(EV.BOAT_LAND, { x: this.boat.x, z: this.boat.z });
        const falls = this.route.falls, before = this.boat.z;
        this.boat.z += driftSpeed(this.boat.z, falls, RIVER.SPEED, RIVER.FALLS.SPEED_BELOW) * castOffFactor(this.introMs, C.WAIT_MS, C.EASE_MS) * dt;
        if (falls && before < falls.z && this.boat.z >= falls.z) {
            this.hop.reset();
            this.plunge.start(falls.drop);
            events.emit(EV.BOAT_FALL, { x: this.boat.x, z: this.boat.z });
        }
        if (this.plunge.step(dt)) {
            this.splashMs = RIVER.FALLS.SPLASH.MS;
            events.emit(EV.BOAT_PLUNGE, { x: this.boat.x, z: this.boat.z });
        }
        this.splashMs = Math.max(0, this.splashMs - delta);
        this.camLevel += (this.boatLevel - this.camLevel) * Math.min(1, dt * RIVER.FALLS.CAM_FOLLOW);

        const buoy = lastBuoy(this.route.things, this.boat.z);
        if (buoy !== null && buoy > state.checkpoint.y) {
            state.checkpoint = { x: 0, y: buoy };
            events.emit(EV.BUOY_PASS, { x: this.route.things.find(t => t.type === 'buoy' && t.z === buoy)!.x, z: buoy });
        }
        const box = { x: this.boat.x, z: this.boat.z, width: RIVER.BOAT.WIDTH, length: RIVER.BOAT.LENGTH, height: this.hop.height };
        this.route.things.forEach((t, i) => {
            if (t.type === 'feather' && !this.collected.has(i) && reaches(box, t.x, t.z, RIVER.FEATHER)) this.collectFeather(t, i);
            if (t.type === 'yarn' && !this.collected.has(i) && reaches(box, t.x, t.z, RIVER.FEATHER)) this.collectYarn(t, i);
        });
        for (const [i, ms] of this.collected) if (ms > 0) this.collected.set(i, Math.max(0, ms - delta));
        for (const [i, v] of this.shore) {
            const t = this.route.things[i] as Extract<RiverThing, { type: 'shore' }>;
            const entered = v.update(delta, this.boat.z);
            if (entered === 'acting' && this.inView(t.z)) events.emit(EV.SHORE_ACT, { animal: t.animal, side: t.side, z: t.z });
            if (entered === 'gone' && t.animal === 'beaver' && this.inView(t.z)) events.emit(EV.SHORE_SPLASH, { animal: t.animal, side: t.side, z: t.z });
        }
        this.route.things.forEach((t, i) => {
            if (t.type !== 'owl' || this.owlHoots.has(i)) return;
            if (t.z - this.boat.z <= RIVER.OWL.HOOT_AT && t.z - this.boat.z > 0) {
                this.owlHoots.set(i, state.timeMs);
                events.emit(EV.OWL_HOOT, { side: t.side, z: t.z });
            }
        });
        const B = RIVER.BEAVER;
        for (const [i, b] of this.beavers) {
            const onTop = Math.abs(b.x - this.boat.x) < (B.WIDTH + RIVER.BOAT.WIDTH) / 2 && Math.abs(b.z - this.boat.z) < (B.DEPTH + RIVER.BOAT.LENGTH) / 2;
            if (b.update(delta, state.timeMs, onTop).surfaced && this.inView(b.z)) events.emit(EV.BEAVER_SURFACE, { x: b.x, z: b.z });
            if (b.diving) continue;
            this.divedAt.delete(i);
            if (onTop && box.height < B.HEIGHT && !this.plunge.active) this.crash();
        }
        if (!this.plunge.active && this.route.things.some(t => { const o = obstacleBox(t, RIVER); return o !== null && crashes(box, o); })) this.crash();
        if (!this.plunge.active && inWhirlEye(box, this.route.things, RIVER.FLOW.WHIRL_EYE)) this.crash();

        if (this.crashMs <= 0 && this.boat.z >= this.route.length) this.completeLevel();
        this.draw();
    }

    /** Dev/test only: puts the boat across (`x`) and along the river (`z`), still, on the water. */
    teleport (x: number, z: number): void
    {
        this.boat = { ...keepOnRiver(x, 0, RIVER.WIDTH, RIVER.BOAT.WIDTH), z };
        this.introMs = Infinity;     // a teleport skips the cast-off
        this.hop.reset();
        this.plunge.reset();
        this.camLevel = this.boatLevel;
        this.crashMs = 0;
    }

    /** The water level the boat is on: falling over the waterfall, or the river's level where it is. */
    get boatLevel (): number
    {
        return this.plunge.active ? this.plunge.level : waterLevel(this.boat.z, this.route.falls);
    }

    /** Past the waterfall, everything above it is behind the boat and out of sight. */
    private aboveBehind (z: number): boolean
    {
        const falls = this.route.falls;
        return !!falls && this.boat.z >= falls.z && z < falls.z;
    }

    /** Height for the projection: a point `h` above the water at `z`, relative to the level the view follows. */
    private rel (z: number, h = 0): number
    {
        return waterLevel(z, this.route.falls) + h - this.camLevel;
    }

    /** Meow (X): every beaver within reach ahead dives. The HUD's meow bar refills as in the platformer levels. */
    private meow (): void
    {
        this.meowFxMs = RIVER.MEOW_WAVE.MS;
        events.emit(EV.PLAYER_MEOW, { x: this.boat.x, y: this.boat.z, dir: 1, range: RIVER.MEOW_RANGE, halfHeight: 0, behind: RIVER.MEOW_BEHIND, cooldownMs: MEOW.COOLDOWN_MS });
        for (const [i, b] of this.beavers) {
            if (!meowReaches(this.boat.z, b.z, RIVER.MEOW_RANGE, RIVER.MEOW_BEHIND)) continue;
            if (!b.diving) { this.divedAt.set(i, state.timeMs); events.emit(EV.BEAVER_DIVE, { x: b.x, z: b.z }); }
            b.scare();
        }
    }

    /** Close enough ahead to be heard (its sounds only then). */
    private inView (z: number): boolean
    {
        return z >= this.boat.z - RIVER.MEOW_BEHIND && z <= this.boat.z + RIVER.DRAW_DISTANCE / 2;
    }

    /** A feather on the water: its points (and a life back every COIN.LIFE_EVERY), as in the platformer levels. */
    private collectFeather (t: Extract<RiverThing, { type: 'feather' }>, i: number): void
    {
        this.collected.set(i, RIVER.FEATHER.POP_MS);
        const lifeGained = state.collect(t.value);
        events.emit(EV.COIN_COLLECT, { x: t.x, y: t.z, value: t.value, kind: featherKind(t.value), coins: state.coins, coinsTotal: state.coinsTotal, points: state.points });
        if (lifeGained) {
            events.emit(EV.LIFE_GAIN, { x: t.x, y: t.z });
            events.emit(EV.LIVES_CHANGE, { lives: state.lives });
        }
    }

    /** A yarn ball: the cat puffs up (already big: the ball is still taken). Like a feather, it pops when picked. */
    private collectYarn (t: Extract<RiverThing, { type: 'yarn' }>, i: number): void
    {
        this.collected.set(i, RIVER.FEATHER.POP_MS);
        if (this.big) return;
        this.big = true;
        events.emit(EV.PLAYER_GROW, { x: t.x, y: t.z });
    }

    /** Into a rock or log: a life (or the yarn ball's size), unless just back at a buoy. */
    private crash (): void
    {
        if (this.invulnerableMs > 0) return;
        const { x, z } = this.boat;
        events.emit(EV.BOAT_CRASH, { x, z });
        if (this.big) {
            this.big = false;
            this.invulnerableMs = RIVER.INVULNERABLE_MS;
            events.emit(EV.PLAYER_SHRINK, { x, y: z, cause: 'crash' });
            return;
        }
        const lives = state.loseLife();
        events.emit(EV.PLAYER_DIE, { x, y: z, cause: 'crash', lives });
        events.emit(EV.LIVES_CHANGE, { lives });
        this.boat.vx = 0;
        this.hop.reset();
        this.crashMs = RIVER.CRASH_MS;
    }

    /** After a crash: back in the middle of the river at the last buoy (the start before the first), untouchable a while. */
    private respawn (): void
    {
        this.boat = { x: 0, vx: 0, z: state.checkpoint.y };
        this.hop.reset();
        this.plunge.reset();
        this.camLevel = this.boatLevel;
        this.invulnerableMs = RIVER.INVULNERABLE_MS;
        this.controls.reset();
        events.emit(EV.PLAYER_RESPAWN, { x: 0, y: state.checkpoint.y });
    }

    /** No lives left: the "game over" screen, as in the platformer levels. */
    private endGame (): void
    {
        this.completed = true;
        events.emit(EV.GAME_OVER, { coins: state.coins, coinsTotal: state.coinsTotal, timeMs: state.timeMs });
        this.scene.stop('Hud');
        this.scene.start('GameOver');
    }

    private completeLevel (): void
    {
        this.completed = true;
        unlockLevel(browserStore(), PROGRESS.STORAGE_KEY, this.level + 1, LEVELS.length);
        events.emit(EV.LEVEL_COMPLETE, { coins: state.coins, coinsTotal: state.coinsTotal, deaths: state.deaths, timeMs: state.timeMs });
        this.scene.stop('Hud');
        this.scene.start('LevelComplete');
    }

    /** The river from the horizon down: water and banks, then every sprite placed, scaled and ordered by distance. */
    private draw (): void
    {
        this.drawWater();
        const z0 = this.boat.z, nearZ = z0 + depthAtRow(GAME.HEIGHT, this.view), farZ = z0 + RIVER.DRAW_DISTANCE;
        this.route.things.forEach((t, i) => this.placeThing(t, this.thingArt[i], nearZ, farZ));
        this.placeBanks(nearZ, farZ);
        this.place(this.jetty, 0, this.route.length, 0, nearZ, farZ);
        const C = RIVER.CAST_OFF;
        this.place(this.startJetty, C.JETTY.x, C.JETTY.z, 0, nearZ, farZ);
        this.place(this.post, C.POST.x, C.POST.z, 0, nearZ, farZ);
        this.placeBoat();
    }

    /** Puts an image at a spot of the river (scaled, in front of what is farther); hidden when out of view. */
    private place (img: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.TileSprite, x: number, z: number, h: number, nearZ: number, farZ: number): number
    {
        const p = z >= nearZ && z <= farZ && !this.aboveBehind(z) ? project(x, z, this.rel(z, h), this.boat.z, this.view) : null;
        if (!p) { img.setVisible(false); return 0; }
        const scale = pixelScale(p.scale, RIVER.SCALE_STEPS, RIVER.MIN_SCALE);
        img.setVisible(true).setPosition(Math.round(p.x), Math.round(p.y)).setScale(scale).setDepth(depthAt(z));
        return scale;
    }

    private placeThing (t: RiverThing, art: Phaser.GameObjects.GameObject[], nearZ: number, farZ: number): void
    {
        if (t.type === 'log') {
            const [middle, left, right] = art as [Phaser.GameObjects.TileSprite, Phaser.GameObjects.Image, Phaser.GameObjects.Image];
            const scale = this.place(middle, t.x, t.z, 0, nearZ, farZ);
            for (const [end, side] of [[left, -1], [right, 1]] as const) {
                this.place(end, t.x + side * t.width / 2, t.z, 0, nearZ, farZ);
                end.setDepth(depthAt(t.z) + 0.1);
            }
            if (scale > 0) middle.setX(Math.round(middle.x));
            return;
        }
        if (t.type === 'current' || t.type === 'whirlpool') return;
        if (t.type === 'owl') { this.placeOwl(t, art[0] as Phaser.GameObjects.Sprite, nearZ, farZ); return; }
        if (t.type === 'shore') { this.placeShore(t, art[0] as Phaser.GameObjects.Sprite, nearZ, farZ); return; }
        const img = art[0] as Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
        if (t.type === 'beaver') {
            // Paddling across (facing its way); under water: a splash of its tail first, bubbles before it surfaces.
            const i = this.route.things.indexOf(t), b = this.beavers.get(i)!, F = RIVER.ART.BEAVER.frames, sprite = img as Phaser.GameObjects.Sprite;
            const dived = this.divedAt.get(i);
            const frame = !b.diving ? F.swim[Math.floor(state.timeMs / RIVER.BEAVER.FRAME_MS) % 2]
                : dived !== undefined && state.timeMs - dived < RIVER.BEAVER.SPLASH_MS ? F.dive : b.surfacing ? F.bubbles : -1;
            if (frame < 0) { img.setVisible(false); return; }
            const scale = this.place(img, b.x, t.z, 0, nearZ, farZ);
            sprite.setFrame(frame).setFlipX(b.dir < 0).setScale(scale * RIVER.BEAVER.DRAW_SCALE);
            return;
        }
        if (t.type === 'feather' || t.type === 'yarn') {
            // Floating and bobbing; once picked up it pops: rises and fades, then is gone.
            const F = RIVER.FEATHER, i = this.route.things.indexOf(t), pop = this.collected.get(i);
            if (pop === 0) { img.setVisible(false); return; }
            const rise = pop === undefined ? 0 : (1 - pop / F.POP_MS) * F.POP_RISE_PX;
            const bob = Math.sin((state.timeMs + t.z * 7) / F.BOB_MS * Math.PI * 2) * F.BOB_PX;
            this.place(img, t.x, t.z, F.FLOAT_PX + bob + rise, nearZ, farZ);
            img.setAlpha(pop === undefined ? 1 : pop / F.POP_MS);
            if (pop !== undefined) img.setDepth(img.depth + 1e5);     // in front of the boat while it pops
            return;
        }
        this.place(img, t.x, t.z, 0, nearZ, farZ);
        if (t.type === 'buoy') (img as Phaser.GameObjects.Sprite).setFrame(state.checkpoint.y >= t.z ? 1 : 0);   // the lantern lights once passed
    }

    /** An animal on the bank (the art faces right: on the left bank the water is to the right). */
    private placeShore (t: Extract<RiverThing, { type: 'shore' }>, sprite: Phaser.GameObjects.Sprite, nearZ: number, farZ: number): void
    {
        const v = this.shore.get(this.route.things.indexOf(t))!;
        if (v.phase === 'hidden' || v.phase === 'gone') { sprite.setVisible(false); return; }
        if (t.animal === 'beaver') { this.placeShoreBeaver(t, v, sprite, nearZ, farZ); return; }
        if (t.animal === 'deer') { this.placeDeer(t, v, sprite, nearZ, farZ); return; }
        const H = RIVER.SHORE.HEDGEHOG, A = ASSETS.HEDGEHOG;
        const curled = v.phase === 'leaving' || (v.phase === 'acting' && v.acted >= H.CURL_AT);
        const step = Math.floor(state.timeMs / H.FRAME_MS) % 2;
        if (curled) sprite.setTexture(A.scared.key);
        else sprite.setTexture(A.walk.key, v.phase === 'acting' ? 0 : step);
        // Facing the water on the way out (the art faces right: the left bank's water is to the right).
        sprite.setFlipX(t.side > 0).setOrigin(0.5, curled ? 0.5 : 1);
        const x = t.side * (RIVER.WIDTH / 2 + v.offset + A.frameWidth / 2);
        const scale = this.place(sprite, x, t.z, curled ? A.frameHeight / 2 : 0, nearZ, farZ);
        sprite.setScale(scale * H.SCALE).setAngle(v.phase === 'leaving' ? -t.side * (v.offset - H.NEAR) * H.ROLL_DEG_PER_PX : 0);
        if (v.phase === 'acting' && !curled) sprite.y -= Math.round(Math.abs(Math.sin(v.phaseMs / 90)) * scale);   // sniffing: a little bob
    }

    /** An owl on its stump: watching the boat, its head turned toward the river as it passes, hooting, blinking. */
    private placeOwl (t: Extract<RiverThing, { type: 'owl' }>, sprite: Phaser.GameObjects.Sprite, nearZ: number, farZ: number): void
    {
        const O = RIVER.OWL, F = RIVER.ART.OWL.frames, i = this.route.things.indexOf(t), now = state.timeMs;
        const hooted = this.owlHoots.get(i);
        const look = owlLook(t.z - this.boat.z, t.side, O.NEAR, O.BEHIND);
        const blink = (now + i * 977) % O.BLINK_EVERY_MS < O.BLINK_MS;
        const frame = hooted !== undefined && now - hooted < O.HOOT_MS ? F.hoot : blink && look === 'front' ? F.blink : F[look];
        const x = t.side * (RIVER.WIDTH / 2 + O.OFFSET + RIVER.ART.OWL.frameWidth / 2);
        const scale = this.place(sprite.setFrame(frame), x, t.z, 0, nearZ, farZ);
        sprite.setScale(scale * O.SCALE);
    }

    /** Fireflies over both banks: drifting, each blinking on its own rhythm; more of them where the water is quiet. */
    private drawFireflies (fx: Phaser.GameObjects.Graphics, nearZ: number, farZ: number): void
    {
        const L = RIVER.FIREFLIES, half = RIVER.WIDTH / 2, now = state.timeMs, z0 = this.boat.z;
        let lit = 0;
        for (let k = Math.ceil(nearZ / L.EVERY_PX); k * L.EVERY_PX < Math.min(farZ, this.route.length); k++) {
            const z = k * L.EVERY_PX;
            if (this.aboveBehind(z)) continue;
            const quiet = !this.busyZ.some(b => Math.abs(b - z) < L.QUIET_PX);
            for (const side of [-1, 1]) {
                if (hash01(k, side, 21) >= (quiet ? L.QUIET_CHANCE : L.CHANCE)) continue;
                const phase = hash01(k, side, 22) * Math.PI * 2;
                const glow = Math.max(0, Math.sin(now / L.BLINK_MS * Math.PI * 2 + phase)) ** 3;
                if (glow < 0.05) continue;
                const across = L.ACROSS[0] + hash01(k, side, 23) * (L.ACROSS[1] - L.ACROSS[0]) + Math.sin(now / L.DRIFT_MS + phase) * L.DRIFT_PX;
                const up = L.HEIGHT[0] + hash01(k, side, 24) * (L.HEIGHT[1] - L.HEIGHT[0]) + Math.cos(now / L.DRIFT_MS * 1.3 + phase) * L.DRIFT_PX * 0.6;
                const p = project(side * (half + across), z, this.rel(z, up), z0, this.view);
                if (!p) continue;
                lit++;
                fx.fillStyle(L.GLOW, L.GLOW_ALPHA * 0.5 * glow).fillCircle(p.x, p.y, Math.max(2.5, L.GLOW_PX * p.scale));
                fx.fillStyle(L.GLOW, L.GLOW_ALPHA * glow).fillCircle(p.x, p.y, Math.max(1.5, L.GLOW_PX * 0.5 * p.scale));
                const dot = Math.max(1, Math.round(L.DOT_PX * p.scale));
                fx.fillStyle(L.COLOR, glow).fillRect(Math.round(p.x - dot / 2), Math.round(p.y - dot / 2), dot, dot);
            }
        }
        this.firefliesLit = lit;
    }

    /** A beaver on the bank: waddling out, sitting up gnawing a branch, leaping into the water in an arc. */
    private placeShoreBeaver (t: Extract<RiverThing, { type: 'shore' }>, v: ShoreVisit, sprite: Phaser.GameObjects.Sprite, nearZ: number, farZ: number): void
    {
        const B = RIVER.SHORE.BEAVER, F = RIVER.ART.SHORE_BEAVER.frames, now = state.timeMs;
        const frame = v.phase === 'coming' ? F.walk[Math.floor(now / B.FRAME_MS) % 2]
            : v.phase === 'acting' ? F.gnaw[Math.floor(now / B.GNAW_MS) % 2] : F.jump;
        // The leap: an arc from the bank into the water.
        const leap = v.phase === 'leaving' ? Math.sin(Math.min(1, (B.NEAR - v.offset) / (B.NEAR - B.LEAVE_TO)) * Math.PI) * B.JUMP_PX : 0;
        const x = t.side * (RIVER.WIDTH / 2 + v.offset + RIVER.ART.SHORE_BEAVER.frameWidth / 2);
        const scale = this.place(sprite.setFrame(frame).setFlipX(t.side > 0), x, t.z, leap, nearZ, farZ);
        sprite.setScale(scale * B.SCALE);
    }

    /** A deer: down to the water from deep in the forest, drinking, then bounding away (facing the forest). */
    private placeDeer (t: Extract<RiverThing, { type: 'shore' }>, v: ShoreVisit, sprite: Phaser.GameObjects.Sprite, nearZ: number, farZ: number): void
    {
        const D = RIVER.SHORE.DEER, F = RIVER.ART.DEER.frames;
        const leaving = v.phase === 'leaving';
        const frame = v.phase === 'coming' ? F.walk[Math.floor(state.timeMs / D.FRAME_MS) % 2] : v.phase === 'acting' ? F.drink : F.leap;
        const bound = leaving ? Math.abs(Math.sin(v.offset / 9)) * D.BOUND_PX : 0;
        const x = t.side * (RIVER.WIDTH / 2 + v.offset + RIVER.ART.DEER.frameWidth / 2);
        const scale = this.place(sprite.setFrame(frame).setFlipX(leaving ? t.side < 0 : t.side > 0), x, t.z, bound, nearZ, farZ);
        sprite.setScale(scale * D.SCALE);
    }

    /** Reeds and bushes by the water, the forest in rows behind them, from a pool of images (the same every ride). */
    private placeBanks (nearZ: number, farZ: number): void
    {
        const every = RIVER.BANK_EVERY_PX, half = RIVER.WIDTH / 2, end = Math.min(farZ, this.route.length);
        let used = 0;
        for (let k = Math.ceil(nearZ / every); k * every <= end && used < this.bankPool.length - 1; k++) {
            for (const side of [-1, 1]) {
                const { kind, offset } = bankDecor(k, side, RIVER.BANK_DECOR);
                const img = this.bankPool[used++].setTexture(kind.key).setFlipX(hash01(k, side, 3) < 0.5);
                this.place(img, side * (half + offset + img.width / 2), k * every, 0, nearZ, farZ);
            }
        }
        const F = RIVER.FOREST;
        F.ROWS.forEach((row, r) => {
            for (let k = Math.ceil(nearZ / F.EVERY_PX); k * F.EVERY_PX <= end && used < this.bankPool.length - 1; k++) {
                for (const side of [-1, 1]) {
                    const tree = forestTree(k, side, r, row, F.KINDS);
                    if (!tree) continue;
                    const img = this.bankPool[used++].setTexture(tree.kind.key).setFlipX(hash01(k, side, r, 4) < 0.5);
                    const z = k * F.EVERY_PX + r * F.EVERY_PX / F.ROWS.length;      // rows staggered along the river
                    const scale = this.place(img, side * (half + tree.offset + img.width * row.scale / 2), z, 0, nearZ, farZ);
                    if (scale > 0) img.setScale(scale * row.scale).setDepth(img.depth - (r + 1) * 0.01);   // outer rows behind
                }
            }
        });
        this.banksShown = used;
        for (let i = used; i < this.bankPool.length; i++) this.bankPool[i].setVisible(false);
    }

    /** The boat: leaning into a turn, lifted by a hop (its shadow stays on the water), sinking red in a crash, blinking after. */
    private placeBoat (): void
    {
        const b = this.boatSprite, z0 = this.boat.z;
        const water = project(this.boat.x, z0, this.boatLevel - this.camLevel, z0, this.view)!;
        const lean = Math.abs(this.boat.vx) < RIVER.BOAT_LEAN_SPEED ? 0 : this.boat.vx < 0 ? 1 : 2;
        const sink = this.crashMs > 0 ? Math.round(RIVER.SINK_PX * (1 - this.crashMs / RIVER.CRASH_MS)) : 0;
        b.setScale(this.big ? RIVER.BIG_SCALE : 1);
        b.setFrame(lean).setPosition(Math.round(water.x), Math.round(water.y - this.hop.height) + sink).setDepth(depthAt(z0));
        if (this.crashMs > 0) b.setTint(RIVER.COLORS.CRASH);
        else b.clearTint();
        b.setVisible(!(this.invulnerableMs > 0 && Math.floor(this.invulnerableMs / RIVER.BLINK_MS) % 2 === 1));
        if (this.hop.airborne) this.fx.fillStyle(RIVER.COLORS.SHADOW, 0.45).fillEllipse(water.x, water.y - 1, RIVER.BOAT.WIDTH * 0.8, 6);
        this.drawLantern(b, lean);
        this.drawRope(water.x, water.y);
        if (this.meowFxMs > 0) {
            // The meow: arcs rolling out ahead of the cat's head, fading.
            const W = RIVER.MEOW_WAVE, t = 1 - this.meowFxMs / W.MS, cx = water.x, cy = water.y - 30 - this.hop.height;
            for (let k = 0; k < W.ARCS; k++) {
                const r = W.RADIUS_PX + k * W.SPACING_PX + t * 18;
                this.splashFx.lineStyle(2, MEOW.WAVE.COLOR, (1 - t) * (1 - k * 0.25)).beginPath()
                    .arc(cx, cy, r, Phaser.Math.DegToRad(-90 - 40), Phaser.Math.DegToRad(-90 + 40)).strokePath();
            }
        }
        if (this.splashMs > 0) {
            // The plunge: drops flung up and out on both sides, falling back (drawn over the boat).
            const S = RIVER.FALLS.SPLASH, t = 1 - this.splashMs / S.MS;
            for (let i = 0; i < S.DROPS; i++) {
                const side = i % 2 ? 1 : -1, spread = (0.35 + hash01(i, 41) * 0.65) * S.SPREAD_PX, up = (0.5 + hash01(i, 42) * 0.5) * S.HEIGHT_PX;
                const x = water.x + side * (RIVER.BOAT.WIDTH * 0.3 + spread * t), y = water.y - up * 4 * t * (1 - t);
                this.splashFx.fillStyle(RIVER.FALLS.FOAM, 1 - t).fillRect(Math.round(x), Math.round(y), 2, 2);
            }
        }
    }

    /** The lantern on the boat flickers: its flame changes brightness and colour, a soft glow breathes around it. */
    flicker = 1;
    private drawLantern (b: Phaser.GameObjects.Sprite, lean: number): void
    {
        const L = RIVER.LANTERN, tick = Math.floor(state.timeMs / L.FLICKER_MS);
        // Two random draws averaged: a flame mostly bright, now and then dipping low.
        this.flicker = L.MIN + (1 - L.MIN) * Math.sqrt((hash01(tick, 71) + hash01(tick, 72)) / 2);
        const shown = b.visible && this.crashMs <= 0;
        this.lanternFirefly.setVisible(shown);
        if (!shown) return;
        const s = b.scaleX, shift = lean === 1 ? -1 : lean === 2 ? 1 : 0;
        const x = b.x + (L.AT.x + shift) * s, y = b.y + L.AT.y * s;
        this.lanternFirefly.setScale(s).setPosition(Math.round(x), Math.round(y - (L.CORE.h / 2 + L.FIREFLY_DY) * s))
            .setFrame(Math.floor(state.timeMs / FIREFLY.LOOK.SPRITE.FLAP_MS) % 2);
        const g = this.splashFx, colour = L.COLORS[tick % L.COLORS.length];
        for (let r = L.GLOW_PX; r > 3; r -= 2) g.fillStyle(L.COLORS[0], 0.05 * this.flicker * (L.GLOW_PX - r + 2) / 2).fillCircle(x, y, r * s);
        g.fillStyle(colour, this.flicker).fillRect(Math.round(x - L.CORE.w / 2 * s), Math.round(y - L.CORE.h / 2 * s), Math.max(1, Math.round(L.CORE.w * s)), Math.max(1, Math.round(L.CORE.h * s)));
    }

    /** The rope from the mooring post to the boat: sagging while moored, then snapped and whipping back to the post. */
    private drawRope (boatX: number, boatY: number): void
    {
        const C = RIVER.CAST_OFF;
        if (this.introMs === Infinity || !this.post.visible) return;
        const s = this.post.scaleX, px = this.post.x, py = this.post.y - (RIVER.ART.POST.waterline - RIVER.ART.POST.ropeY) * s;
        const bx = boatX - RIVER.BOAT.WIDTH * 0.35, by = boatY - 8;
        const g = this.splashFx.lineStyle(1, C.ROPE, 1);
        if (this.introMs <= C.WAIT_MS) {
            // Tied: a sagging rope (a few straight pieces), taut a moment before it snaps.
            const sag = 6 * (1 - Math.max(0, (this.introMs - C.WAIT_MS * 0.6) / (C.WAIT_MS * 0.4)));
            let lx = px, ly = py;
            for (let k = 1; k <= 6; k++) {
                const t = k / 6, x = px + (bx - px) * t, y = py + (by - py) * t + Math.sin(t * Math.PI) * sag;
                g.lineBetween(lx, ly, x, y);
                lx = x; ly = y;
            }
            return;
        }
        // Snapped: the loose end whips back to the post and fades.
        const t = Math.min(1, (this.introMs - C.WAIT_MS) / C.RECOIL_MS);
        if (t >= 1) return;
        const ex = bx + (px - bx) * t, ey = by + (py - by) * t + Math.sin(t * Math.PI) * 10;
        g.lineStyle(1, C.ROPE, 1 - t).lineBetween(px, py, ex, ey);
    }

    /** Banks and water in stripes that stream past, the foam at the edges, ripples, the moon's glints, the landing. */
    private drawWater (): void
    {
        const g = this.gfx.clear(), fx = this.fx.clear();
        this.splashFx.clear();
        const { COLORS, STRIPE_PX, WIDTH } = RIVER;
        const z0 = this.boat.z, view = this.view;
        const nearZ = z0 + depthAtRow(GAME.HEIGHT, view);
        const farZ = z0 + RIVER.DRAW_DISTANCE;
        const end = this.route.length;
        const half = WIDTH / 2;

        const falls = this.route.falls;
        g.fillStyle(COLORS.BANK[0]).fillRect(0, RIVER.HORIZON_Y, GAME.WIDTH, GAME.HEIGHT - RIVER.HORIZON_Y);
        // Stripes far to near, so nearer water paints over farther (the lower water beyond the brink hides behind it).
        const segments: { a: number; b: number; stripe: number }[] = [];
        for (let k = Math.floor(nearZ / STRIPE_PX); k * STRIPE_PX < farZ; k++) {
            const a = Math.max(k * STRIPE_PX, nearZ), b = (k + 1) * STRIPE_PX, stripe = ((k % 2) + 2) % 2;
            if (falls && a < falls.z && b > falls.z) segments.push({ a, b: falls.z, stripe }, { a: falls.z, b, stripe });
            else segments.push({ a, b, stripe });
        }
        for (const { a, b, stripe } of segments.reverse()) {
            if (this.aboveBehind(a)) continue;
            const h = this.rel((a + b) / 2);     // segments never straddle the brink
            const near = project(0, a, h, z0, view), far = project(0, b, h, z0, view);
            if (!near || !far) continue;
            const top = Math.floor(far.y), bottom = Math.ceil(near.y);
            g.fillStyle(COLORS.BANK[stripe]).fillRect(0, top, GAME.WIDTH, bottom - top);
            // The water as a trapezoid (two triangles): narrow at the far edge of the stripe, wide at its near edge.
            const fl = far.x - half * far.scale, fr = far.x + half * far.scale, nl = near.x - half * near.scale, nr = near.x + half * near.scale;
            const land = a >= end;
            g.fillStyle(land ? COLORS.SHORE : COLORS.WATER[stripe]);
            g.fillTriangle(fl, top, fr, top, nr, bottom).fillTriangle(fl, top, nr, bottom, nl, bottom);
            if (land) continue;
            // Ripples: two short light dashes per stripe, at the same spots every ride.
            for (let r = 0; r < 2; r++) {
                const x = (hash01(Math.floor(a / STRIPE_PX), r, 7) * 2 - 1) * (half - 12), mid = project(x, (a + b) / 2, h, z0, view);
                if (mid) fx.fillStyle(COLORS.RIPPLE).fillRect(Math.round(mid.x - 4 * mid.scale), Math.round(mid.y), Math.max(1, Math.round(8 * mid.scale)), 1);
            }
        }
        if (falls) this.drawFalls(fx, falls, nearZ, farZ);
        this.drawFlow(fx, nearZ, farZ);
        this.drawFireflies(this.splashFx, nearZ, farZ);

        // The moon's glints: a few faint broken lines under the moon, strongest far away, flickering slowly.
        const M = RIVER.MOON_REFLECTION, tick = Math.floor(state.timeMs / M.FLICKER_MS);
        for (let i = 0; i < M.GLINTS; i++) {
            const t = i / M.GLINTS;
            if (hash01(i, tick, 9) < 0.35) continue;                                  // some blink off
            const y = Math.round(RIVER.HORIZON_Y + 3 + t ** 1.5 * M.REACH * (GAME.HEIGHT - RIVER.HORIZON_Y));
            const w = 2 + Math.round(hash01(i, tick, 10) * (M.MAX_WIDTH - 2));
            const x = RIVER.MOON_X + Math.round((hash01(i, tick, 11) - 0.5) * 3);
            const zRow = z0 + depthAtRow(y, view);
            if (zRow >= end) continue;
            const edge = project(half, zRow, 0, z0, view);
            if (!edge || x + w > edge.x) continue;     // only on the water
            fx.fillStyle(COLORS.MOON, M.ALPHA_FAR + (M.ALPHA_NEAR - M.ALPHA_FAR) * t).fillRect(x - Math.floor(w / 2), y, w, 1);
        }

        // Foam along the water's edges, up to the landing (above and below the waterfall separately).
        g.lineStyle(1, COLORS.EDGE);
        const stretches = falls ? [[nearZ, falls.z - 0.01], [falls.z, end]] : [[nearZ, end]];
        for (const [from, to] of stretches) {
            const a = Math.max(from, nearZ), b = Math.min(to, farZ);
            if (a >= b || this.aboveBehind(a)) continue;
            const pn = project(0, a, this.rel(a), z0, view), pf = project(0, b, this.rel(b), z0, view);
            if (!pn || !pf) continue;
            for (const side of [-1, 1]) g.lineBetween(pn.x + side * half * pn.scale, Math.min(GAME.HEIGHT, pn.y), pf.x + side * half * pf.scale, pf.y);
        }
    }

    /** Currents as light streaks drifting their way; whirlpools as broken rings turning round a dark eye. */
    private drawFlow (fx: Phaser.GameObjects.Graphics, nearZ: number, farZ: number): void
    {
        const F = RIVER.FLOW, half = RIVER.WIDTH / 2, z0 = this.boat.z, view = this.view, now = state.timeMs;
        for (const t of this.route.things) {
            if (t.type === 'current') {
                for (let zz = Math.max(t.z, nearZ); zz < Math.min(t.z + t.length, farZ); zz += 22) {
                    if (this.aboveBehind(zz)) continue;
                    for (let k = 0; k < F.STREAKS; k++) {
                        const phase = (hash01(Math.floor(zz / 22), k, 5) + t.dir * now / F.STREAK_MS / F.STREAKS) % 1;
                        const x = ((phase + 1) % 1) * RIVER.WIDTH - half;
                        const p = project(x, zz, this.rel(zz), z0, view);
                        if (!p) continue;
                        const len = Math.max(2, Math.round(10 * p.scale));
                        fx.fillStyle(RIVER.COLORS.STREAK, 0.7).fillRect(Math.round(t.dir > 0 ? p.x - len : p.x), Math.round(p.y), len, 1);
                        fx.fillStyle(RIVER.COLORS.STREAK, 0.9).fillRect(Math.round(t.dir > 0 ? p.x : p.x - 1), Math.round(p.y), 1, 1);   // a brighter head
                    }
                }
            }
            if (t.type === 'whirlpool' && t.z >= nearZ && t.z <= farZ && !this.aboveBehind(t.z)) {
                const r = t.radius ?? F.WHIRL_RADIUS, c = project(t.x, t.z, this.rel(t.z), z0, view);
                const front = project(t.x, t.z - r, this.rel(t.z), z0, view), back = project(t.x, t.z + r, this.rel(t.z), z0, view);
                if (!c || !front || !back) continue;
                const squash = (front.y - back.y) / 2 / (r * c.scale);     // how flat a circle on the water looks here
                const spin = now / F.WHIRL_TURN_MS * Math.PI * 2;
                fx.fillStyle(RIVER.COLORS.WHIRL_EYE, 0.85).fillEllipse(c.x, c.y, F.WHIRL_EYE * 2 * c.scale, F.WHIRL_EYE * 2 * c.scale * squash);
                for (let j = 1; j <= F.RINGS; j++) {
                    const rr = r * j / F.RINGS * c.scale, turn = spin * (1.6 - j * 0.3);
                    fx.lineStyle(1, RIVER.COLORS.WHIRL, 0.75 - j * 0.15);
                    for (let a = 0; a < 6; a++) {
                        const a0 = turn + a * Math.PI / 3, a1 = a0 + Math.PI / 5;
                        fx.lineBetween(c.x + Math.cos(a0) * rr, c.y + Math.sin(a0) * rr * squash, c.x + Math.cos(a1) * rr, c.y + Math.sin(a1) * rr * squash);
                    }
                }
            }
        }
    }

    /** The waterfall: a line of foam along the brink, foam at its foot, and mist puffs rising from below. */
    private drawFalls (fx: Phaser.GameObjects.Graphics, falls: { z: number; drop: number }, nearZ: number, farZ: number): void
    {
        if (falls.z < nearZ || falls.z > farZ) return;
        const F = RIVER.FALLS, half = RIVER.WIDTH / 2, z0 = this.boat.z, view = this.view;
        const brink = project(0, falls.z, this.rel(falls.z - 0.01), z0, view), foot = project(0, falls.z + 6, this.rel(falls.z + 6), z0, view);
        if (!brink || !foot) return;
        // The foot is hidden behind the brink while the view is above it (then only rising mist shows over the edge).
        const footSeen = foot.y <= brink.y;
        for (const [p, rows] of footSeen ? [[brink, 2], [foot, 1]] as const : [[brink, 2]] as const) {
            const w = half * p.scale;
            for (let x = -w; x < w; x += 3) {
                if (hash01(Math.round(x), Math.floor(state.timeMs / 150), rows) < 0.25) continue;
                fx.fillStyle(F.FOAM, 0.85).fillRect(Math.round(p.x + x), Math.round(p.y) - rows + 1, 2, rows);
            }
        }
        // Mist: puffs drifting up from the foot, each on its own cycle.
        for (let i = 0; i < F.MIST_PUFFS; i++) {
            const t = ((state.timeMs + i * F.MIST_MS / F.MIST_PUFFS) % F.MIST_MS) / F.MIST_MS;
            const x = (hash01(i, 31) * 2 - 1) * half, p = project(x, falls.z + 8, this.rel(falls.z + 8, t * F.MIST_RISE_PX), z0, view);
            if (!p || (!footSeen && p.y > brink.y - 2)) continue;
            fx.fillStyle(F.MIST, 0.3 * (1 - t)).fillEllipse(p.x, p.y, (10 + t * 14) * p.scale, (5 + t * 6) * p.scale);
        }
    }
}

/** Draw order: the sky, then water (and its glints), then sprites by distance along the river (nearer = in front). */
const DEPTH_SKY = -3e6;
const DEPTH_WATER = -2e6;
const DEPTH_FRONT = 1e6;
const depthAt = (z: number) => -z;
