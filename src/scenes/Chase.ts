import Phaser, { Scene } from 'phaser';
import { ASSETS, CHASE, FEATHERS, featherKind, CUTSCENE, CUTSCENES, DIALOGUE, GAME, LEVELS, MEOW, POWER, PROGRESS, STORY, TITLE, levelDef, levelNumber, type ChaseLevelDef } from '../config/constants';
import { EV, events } from '../core/events';
import { BearChase } from '../core/bear';
import { ChaseFinale, hopDistance } from '../core/finale';
import { BatFlock, CaveBat, batRoost, caveDecor, crystalLook, crystalShare, drop, flockAt, puddle, wallAt, wallBulge, type DecorKind } from '../core/cave';
import { Cutscene, moveEnd, openingPlays, resolvePlaces } from '../core/cutscene';
import { chuteEnd, floorAt, headroomAt, inChute, rockFall, rocksOf, speedAt, travelS, type Rock } from '../core/descent';
import { aheadAtRow, camDistFor, chaseObstacle, featherReach, chaseProject, fallTimeS, fogKeep, hits, lastCheckpoint, mix, moonLight, overCrack, runProgress, shade,
    stalactiteTrigger, under, wallCrystal, type CatBox, type ChaseRoute, type ChaseThing, type ChaseView, type TripKind } from '../core/chase';
import { StalactiteLife } from '../core/stalactite';
import { Cooldown } from '../core/meow';
import { RootBats, batsOnRoot, meowReachesBats } from '../core/rootBats';
import { browserStore, unlockLevel } from '../core/progress';
import { Hop, hash01, keepOnRiver, pixelScale, steer } from '../core/river';
import { state, type LevelEntry } from '../core/state';
import { sectionStart } from '../core/sections';
import { playerSettings, tuningOf } from '../core/settings';
import { CHASE_ROUTES } from '../levels';
import { SoundEffects } from '../systems/Audio';
import { DialogueBox } from '../systems/DialogueBox';
import { Snore } from '../systems/Snore';
import { Input } from '../systems/Input';
import { music } from '../systems/Music';
import { takePauseRequest } from '../systems/orientation';

/**
 * The run from the bear (M13, ADR 0019): the cat runs on its own down a cave tunnel toward the viewer, ← → move it across,
 * a jump key makes it jump. Seen from in front of the cat, looking back up the tunnel (src/core/chase.ts): the floor
 * streams away behind the cat toward the vanishing point and what lies ahead comes up from the bottom edge. The bear
 * runs behind it (src/core/bear.ts): a stumble brings it close, a second one while it is close is a catch, which costs a
 * life (a big cat only shrinks) and the run goes on from the last checkpoint. Obstacles (step 4): a boulder (go round
 * it), pebbles and roots (jump them or stumble), cracks across the tunnel (jump them or fall in) and stalactites (their
 * shadow shows, then they fall). The look (step 5): the tunnel is drawn band by band with Graphics, everything standing in
 * it is pixel art (tools/chase.mjs) placed and scaled by the projection. The route's end is the chasm of the end (step 10, below).
 * The opening (step 8, `bear-den`): a little scene (src/core/cutscene.ts) with the bear asleep where the run starts it;
 * the cat creeps past, a pebble wakes it, it roars (in the dialogue box), and the run begins as the scene ends.
 * The living cave (step 9, src/core/cave.ts): leaning walls with layers of rock, stalagmites, columns, little stalactites
 * and rubble along them, crystals of three colours in dark and bright stretches, puddles and drops of water, a vignette;
 * bats take off as the cat runs under them, flocks fly up the tunnel, and the roar sends the den's bats off.
 * The end (step 10, src/core/finale.ts): a chasm at the route's end that the last leap always clears (by itself if need
 * be), the bear stopping at its edge with a roar, the eye stopping outside the cave mouth and the cat running out past it.
 * Deeper and faster (step 12, src/core/descent.ts): after the first third the floor breaks into a wet chute the cat slides
 * down, after the second the ceiling caves in behind it; the speed is a function of where the cat is, the view follows
 * the sinking floor with a lag and backs off as the speed grows (the same reaction time), the cave-in's rocks fall behind.
 * Shares the HUD, pause, results and game over with the other levels, like the River scene.
 */
/** What can cost the running cat a life. */
export type ChaseHurt = 'bear' | 'boulder' | 'stalactite' | 'crack';

type Art = Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.TileSprite;

/** The bear in its den while the opening plays. */
export type DenBear = 'sleep' | 'awake' | 'roar';

/** Which of two frames (for a count that may be below zero: the den lies behind the run's start). */
const alt = (n: number): number => ((n % 2) + 2) % 2;

export class Chase extends Scene
{
    /** The level being played (1-based) and its definition. */
    level = 3;
    private def: ChaseLevelDef;
    /** Dev only (`?at=C`): the section to start in, at the checkpoint before it (0 = the den). */
    private startSection = 0;
    route: ChaseRoute;
    private controls: Input;
    private gfx: Phaser.GameObjects.Graphics;
    /** The art (M13 step 5): the cat, the bear, each route thing's sprites, a pool of wall crystals. */
    catSprite: Phaser.GameObjects.Sprite;
    bearSprite: Phaser.GameObjects.Sprite;
    thingArt: Art[][] = [];
    crystals: Phaser.GameObjects.Image[] = [];
    /** Wall crystals drawn this frame; exposed to the test API. */
    crystalsShown = 0;
    /** The living cave (step 9): pools of decoration and bat sprites, the vignette; what was drawn this frame (test API). */
    decor: Phaser.GameObjects.Image[] = [];
    batSprites: Phaser.GameObjects.Sprite[] = [];
    vignette: Phaser.GameObjects.Image;
    readonly caveShown = { decor: [] as DecorKind[], puddles: 0, drops: 0, bats: 0 };
    /** Bats hanging under the ceiling by slot (made as the cat comes near), the den's bats, the flocks flying by. */
    readonly caveBats = new Map<number, CaveBat>();
    denBats: CaveBat[] = [];
    flocks: BatFlock[] = [];
    private flockSlot = 0;
    /** The cave's own clock (drops of water keep falling while the opening plays). */
    caveMs = 0;
    private created = false;
    /** The cat: across (0 = the middle), its speed across, and how far it has run. */
    cat = { x: 0, vx: 0, z: 0 };
    readonly hop = new Hop(CHASE.HOP);
    completed = false;
    /** The end of the run: the chasm, the mouth, the last leap. */
    finale: ChaseFinale;
    /** The eye in front of the cat (its distance derived from the reaction time). */
    readonly view: ChaseView = {
        centerX: GAME.WIDTH / 2, horizonY: CHASE.VIEW.HORIZON_Y, catY: CHASE.VIEW.CAT_Y,
        camDist: camDistFor(CHASE.SPEED, CHASE.VIEW.REACTION_S, CHASE.VIEW.HORIZON_Y, CHASE.VIEW.CAT_Y, GAME.HEIGHT)
    };
    /** Floor bands drawn this frame; exposed to the test API. */
    bandsDrawn = 0;
    /** The last paw-fall of the bear (its distance / CHASE.SOUND.STEP_EVERY_PX, floored). */
    private bearStep = 0;
    readonly bear = new BearChase(CHASE.BEAR);
    /** Where the bear is across (it swings after the cat with a lag). */
    bearX = 0;
    /** Time left of a catch, crash or fall (everything stops; 0 = running), and which it was. */
    hurtMs = 0;
    hurtCause: ChaseHurt | null = null;
    /** Time left untouchable after coming back or shrinking (the cat blinks). */
    invulnerableMs = 0;
    /** Puffed up by a yarn ball: a catch only shrinks the cat. */
    big = false;
    /** Route indices of the yarn balls taken (kept through catches, like the river's feathers). */
    readonly taken = new Set<number>();
    /** Feathers taken by route index (kept through catches), with the time left of their pop (0 = gone). */
    readonly collected = new Map<number, number>();
    /** Route indices of the pebbles and roots the cat has tripped on this life (one stumble each). */
    readonly tripped = new Set<number>();
    /** The meow (X, 2026-12-18): it sends the bats off a root; the time left of its wave drawn ahead of the cat. */
    readonly meowCooldown = new Cooldown(MEOW.COOLDOWN_MS);
    meowFxMs = 0;
    /** The bats sitting on roots by route index, and where each sits across (they sit there again when the cat comes back). */
    readonly rootBats = new Map<number, RootBats>();
    readonly batSeats = new Map<number, number[]>();
    private meowGfx: Phaser.GameObjects.Graphics;
    /** The stalactites by route index (they hang again whenever the cat comes back). */
    readonly drops = new Map<number, StalactiteLife>();
    /** How far a stalactite's tip falls (from the ceiling to the floor), and how far ahead of the cat it starts shaking. */
    readonly dropPx = CHASE.VIEW.CEILING_PX - CHASE.STALACTITE.LENGTH;
    /** The opening scene while it plays (null otherwise), its dialogue box and the bear's zZz. */
    cutscene: Cutscene | null = null;
    dialogue: DialogueBox;
    snore: Snore;
    /** The cat's pose in the scene (a CHASE.DEN.POSE, null = its own frames) and the bear in its den (null = running). */
    catPose: string | null = null;
    denBear: DenBear | null = null;
    private moveFrom = { x: 0, z: 0 };
    private voicedAt = 0;
    private snoreMs = 0;
    private entry: LevelEntry = 'new';
    private skipOpening = false;
    private readonly dropFallS = fallTimeS(this.dropPx, CHASE.STALACTITE.FALL_GRAVITY, CHASE.STALACTITE.MAX_FALL_SPEED);
    /** Deeper and faster (step 12): the speed now, the floor's height the eye looks from (it follows the cat's with a lag). */
    speed: number = CHASE.SPEED;
    camLevel = 0;
    /** The cave-in's rocks, and the ones set off (by index: ms since), the rock sprites, the bear's roar at the cave-in. */
    rocks: Rock[] = [];
    readonly rockMs = new Map<number, number>();
    rockImages: Phaser.GameObjects.Image[] = [];
    rocksShown = 0;
    roarMs = 0;
    /** A shake of the view (step 12): time left of it, its length and how far it moves the view at most. */
    shake = { ms: 0, total: 0, px: 0, steady: false };
    /** Where the cat was last frame (the slide, the cave-in and the rocks start as it passes their place). */
    private lastZ = 0;

    constructor ()
    {
        super('Chase');
    }

    init (data?: { level?: number; entry?: LevelEntry; skipOpening?: boolean; section?: number })
    {
        this.level = levelNumber(data?.level ?? 1);
        this.startSection = data?.section ?? 0;
        this.entry = data?.entry ?? 'new';
        this.skipOpening = data?.skipOpening ?? false;      // "?play": straight into the run
        state.enter(this.entry);
        const def = levelDef(this.level);
        if (def.kind !== 'chase') throw new Error(`level ${this.level} is not a chase level: start it with levelScene()`);
        this.def = def;
        this.route = CHASE_ROUTES[def.route];
        // The last leap at the speed of the run's end.
        this.finale = new ChaseFinale(this.route.length, CHASE.FINALE, hopDistance(CHASE.HOP, this.speedAt(this.route.length)));
        const d = this.route.descent;
        this.rocks = d ? rocksOf(d.collapse, this.route.length, CHASE.WIDTH / 2, CHASE.DESCENT.ROCKS) : [];
        this.cat = { x: 0, vx: 0, z: 0 };
        this.hop.reset();
        this.completed = false;
        this.bear.reset();
        this.bearX = 0;
        this.hurtMs = 0;
        this.hurtCause = null;
        this.invulnerableMs = 0;
        this.big = false;
        this.taken.clear();
        this.collected.clear();
        this.bearStep = Infinity;                   // the first frame only counts where the bear is
        this.created = false;
        this.cutscene = null;
        this.catPose = null;
        this.denBear = null;
        this.thingArt = [];
        this.denBats = [];
        this.caveMs = 0;
        this.meowCooldown.reset();
        this.meowFxMs = 0;
        this.setThings(this.route.things);
    }

    /** The route's things for this run (the test API puts its own in; a restart brings the level's back). */
    setThings (things: readonly ChaseThing[]): void
    {
        this.route = { ...this.route, things: [...things] };
        this.drops.clear();
        this.route.things.forEach((t, i) => { if (t.type === 'stalactite') this.drops.set(i, new StalactiteLife(CHASE.STALACTITE, this.dropPx)); });
        this.rootBats.clear();
        this.batSeats.clear();
        this.route.things.forEach((t, i) => {
            if (t.type !== 'root' || !t.bats) return;
            this.rootBats.set(i, new RootBats(CHASE.ROOT_BATS));
            this.batSeats.set(i, batsOnRoot(t.width, CHASE.ROOT_BATS.EVERY_PX, i));
        });
        this.collected.clear();
        if (this.created) this.countFeathers();
        this.freshLife();
        if (this.created) { this.buildThingArt(); this.draw(); }
    }

    /** The route's feathers and their points (the HUD and the results count them). */
    private countFeathers (): void
    {
        const feathers = this.route.things.filter(t => t.type === 'feather');
        state.coinsTotal = feathers.length;
        state.pointsTotal = feathers.reduce((sum, t) => sum + t.value, 0);
    }

    /** Every obstacle as new: nothing tripped on, the stalactites hanging; the cave's bats from here on hanging again. */
    private freshLife (): void
    {
        this.tripped.clear();
        for (const d of this.drops.values()) d.reset();
        for (const b of this.rootBats.values()) b.reset();
        this.caveBats.clear();
        this.flocks = [];
        this.flockSlot = Math.floor(this.cat.z / CHASE.CAVE.FLOCK.EVERY);
        this.rockMs.clear();
        this.roarMs = 0;
        this.shake = { ms: 0, total: 0, px: 0, steady: false };
        this.snapView();
    }

    /** The speed, the view's distance and the floor's height it looks from, all as they are where the cat is now. */
    private snapView (): void
    {
        this.speed = this.speedAt(this.cat.z);
        this.view.camDist = this.camDistAt(this.speed);
        this.camLevel = this.floorAt(this.cat.z);
        this.lastZ = this.cat.z;
    }

    /** How fast the cat runs at `z` (src/core/descent.ts). */
    speedAt (z: number): number
    {
        return speedAt(z, CHASE.SPEED, this.route.descent, CHASE.DESCENT);
    }

    /** How high the floor is at `z` (0 before the chute, lower after it). */
    floorAt (z: number): number
    {
        return floorAt(z, this.route.descent, CHASE.DESCENT);
    }

    /** How high the ceiling is above the floor at `z` (higher down the chute and just past it). */
    ceilingAt (z: number): number
    {
        return CHASE.VIEW.CEILING_PX + headroomAt(z, this.route.descent, CHASE.DESCENT);
    }

    /** The view's distance that shows VIEW.REACTION_S of the run ahead at `speed` (no farther than at the fastest running). */
    private camDistAt (speed: number): number
    {
        return camDistFor(Math.min(speed, CHASE.DESCENT.FAST), CHASE.VIEW.REACTION_S, CHASE.VIEW.HORIZON_Y, CHASE.VIEW.CAT_Y, GAME.HEIGHT);
    }

    /** How far ahead of the cat a stalactite at `z` starts shaking: so it lands as a cat at the speed there arrives. */
    dropTriggerAt (z: number): number
    {
        return stalactiteTrigger(this.speedAt(z), CHASE.STALACTITE.SHAKE_MS, this.dropFallS);
    }

    /** The same for the speed where the cat is now (the test API's bot). */
    get dropTrigger (): number
    {
        return this.dropTriggerAt(this.cat.z);
    }

    /** Whether the cat is sliding down the chute (it cannot jump there). */
    get sliding (): boolean
    {
        return !this.cutscene && inChute(this.cat.z, this.route.descent, CHASE.DESCENT);
    }

    create ()
    {
        state.reset(this.level, { x: 0, y: 0 }, 0, 0, 0);
        this.countFeathers();
        this.cameras.main.setBackgroundColor(this.def.skyColor);
        this.gfx = this.add.graphics().setDepth(-Infinity);            // the tunnel, shadows and light under every sprite
        const A = CHASE.ART;
        this.crystals = Array.from({ length: CHASE.LOOK.CRYSTAL_POOL }, () => this.add.image(0, 0, A.CRYSTAL.key, A.CRYSTAL.frames.dim).setOrigin(0.5, 1).setVisible(false));
        const K = CHASE.CAVE;
        this.decor = Array.from({ length: K.DECOR.POOL }, () => this.add.image(0, 0, A.STALAGMITE.key).setVisible(false));
        this.batSprites = Array.from({ length: K.BATS.POOL }, () => this.add.sprite(0, 0, A.BAT.key, A.BAT.frames.hang).setVisible(false));
        this.meowGfx = this.add.graphics().setDepth(K.VIGNETTE.DEPTH - 1);
        this.rockImages = Array.from({ length: CHASE.DESCENT.ROCKS.POOL }, () => this.add.image(0, 0, A.ROCK.key).setOrigin(0.5, 1).setVisible(false));
        this.vignette = this.add.image(0, 0, this.vignetteTexture()).setOrigin(0, 0).setScrollFactor(0).setDepth(K.VIGNETTE.DEPTH);
        this.buildThingArt();
        this.bearSprite = this.add.sprite(0, 0, A.BEAR.key, A.BEAR.frames.run[0]).setOrigin(0.5, 1);
        this.catSprite = this.add.sprite(0, 0, A.CAT.key, A.CAT.frames.run[0]).setOrigin(0.5, 1);
        this.created = true;
        this.dialogue = new DialogueBox(this, K.VIGNETTE.DEPTH + 1);
        this.snore = new Snore(this, DIALOGUE.DEPTH - 1, { X: 0, Y: 0 });
        new SoundEffects(this);
        this.controls = new Input(this);
        const opening = this.def.opening;
        if (opening && !this.skipOpening && openingPlays(opening, this.entry)) this.startOpening(opening.script);
        else music.start(this, this.def.music);
        this.cameras.main.fadeIn(TITLE.FADE_MS);
        this.scene.launch('Hud');
        const onResume = () => this.controls.reset();
        this.events.on(Phaser.Scenes.Events.RESUME, onResume);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.RESUME, onResume));
        // Dev only (`?at=C`): the cat starts at the checkpoint before that section, as if it had just passed it.
        const startZ = sectionStart(this.sectionStarts, this.startSection, z => z);
        if (startZ !== null) {
            this.teleport(0, startZ);
            state.checkpoint = { x: 0, y: startZ };
        }
        this.draw();
        events.emit(EV.LEVEL_START, { entry: this.entry, kind: 'chase', starts: this.sectionStarts });
    }

    /** Dev tools: where the run's sections start (the checkpoints' z). */
    get sectionStarts (): number[]
    {
        return this.route.things.filter(t => t.type === 'checkpoint').map(t => t.z);
    }

    update (_time: number, delta: number)
    {
        if (this.completed) return;
        const input = this.controls.read();
        music.handleKeys(input);
        this.caveMs += delta;
        this.shake.ms = Math.max(0, this.shake.ms - delta);
        if (this.cutscene) {
            // The opening: Esc (or P) skips it, Enter hurries a line; turning the phone upright still pauses.
            if (input.pausePressed || input.backPressed) {
                this.cutscene.skip();
                this.endOpening();
            } else if (takePauseRequest()) {
                this.pause();
                return;
            } else {
                if (input.confirmPressed) this.cutscene.advance();
                this.playOpening(delta);
            }
            this.updateBats(delta, false);
            this.draw();
            return;
        }
        if (input.pausePressed || takePauseRequest()) {        // the pause key, or the phone turned upright
            this.pause();
            return;
        }
        state.timeMs += delta;
        const dt = delta / 1000;
        if (this.hurtMs > 0) {
            // Caught, crashed or fallen: the run waits until the cat comes back at the checkpoint (or the game is over).
            this.hurtMs -= delta;
            if (this.hurtMs <= 0) {
                if (state.gameOver) this.endGame();
                else this.respawn();
            }
            this.updateBats(delta, false);
            this.draw();
            return;
        }
        this.invulnerableMs = Math.max(0, this.invulnerableMs - delta);
        const fin = this.finale, ending = fin.ending(this.cat.z), sliding = this.sliding;
        this.meowCooldown.update(delta);
        if (input.meowPressed && !ending && this.meowCooldown.trigger()) this.meow();
        const dir = fin.phase === 'escape' || fin.phase === 'done' ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);
        const vx = steer(this.cat.vx, dir, dt, CHASE.STEER);
        const kept = keepOnRiver(this.cat.x + vx * dt, vx, CHASE.WIDTH, CHASE.CAT.WIDTH);
        this.cat.x = kept.x;
        this.cat.vx = kept.vx;
        const end = fin.update(delta, this.cat.z, this.hop.airborne, input.jumpPressed && !sliding, this.bearZ);    // no jumping down the chute
        if (end.jump && this.hop.start()) events.emit(EV.CHASE_JUMP, { x: this.cat.x, z: this.cat.z, auto: end.jump === 'auto' });
        if (this.hop.step(dt)) events.emit(EV.CHASE_LAND, { x: this.cat.x, z: this.cat.z });
        // The last stretch at full speed (a stumble's slowing would shorten the leap), out of sight it stops.
        this.speed = this.speedAt(this.cat.z);
        this.cat.z = Math.min(fin.outZ, this.cat.z + this.speed * (ending ? 1 : this.bear.speedFactor) * dt);
        // The bear's gap is reckoned apart from the speed: a stumble costs the same however fast the run goes.
        if (this.bear.update(delta).lunged && !ending) events.emit(EV.BEAR_ROAR, { x: this.bearX, z: this.bearZ, gap: this.bear.gap });
        this.descend(delta);
        if (end.roar) {
            events.emit(EV.BEAR_ROAR, { x: this.bearX, z: fin.bearStop, gap: CHASE.BEAR.CLOSE_PX });
            this.cameras.main.shake(CHASE.FINALE.ROAR_SHAKE.MS, CHASE.FINALE.ROAR_SHAKE.INTENSITY);
        }
        if (end.out) events.emit(EV.CHASE_ESCAPE, { x: this.cat.x, z: this.cat.z });
        this.bearX += (this.cat.x - this.bearX) * Math.min(1, dt * CHASE.BEAR.FOLLOW);
        const step = Math.floor(this.bearZ / CHASE.SOUND.STEP_EVERY_PX);
        if (step > this.bearStep) events.emit(EV.BEAR_STEP, { x: this.bearX, z: this.bearZ, gap: this.bear.gap });
        this.bearStep = step;
        if (this.bear.caught && !ending) this.hurt('bear');
        if (this.hurtMs <= 0 && !ending) this.meetObstacles(delta);

        const cp = lastCheckpoint(this.route.things, this.cat.z);
        if (cp !== null && cp > state.checkpoint.y) {
            state.checkpoint = { x: 0, y: cp };
            events.emit(EV.CHASE_CHECKPOINT, { z: cp });
        }
        this.route.things.forEach((t, i) => {
            if (t.type !== 'yarn' || this.taken.has(i)) return;
            if (Math.abs(t.x - this.cat.x) <= CHASE.YARN_REACH_PX && Math.abs(t.z - this.cat.z) <= CHASE.YARN_REACH_PX) this.takeYarn(t.x, t.z, i);
        });
        this.pickFeathers(delta);
        this.updateBats(delta, true);
        this.hearDrops(delta);
        this.meowFxMs = Math.max(0, this.meowFxMs - delta);
        for (const b of this.rootBats.values()) b.update(delta);
        this.draw();
        if (end.done) this.completeLevel();
    }

    /**
     * Deeper and faster, once the cat has moved this frame: the chute's top and bottom and the cave-in as it passes them
     * (each once per pass), the cave-in's rocks set off and falling; the view easing toward the speed and the floor.
     */
    private descend (delta: number): void
    {
        const d = this.route.descent, D = CHASE.DESCENT, dt = delta / 1000, from = this.lastZ, z = this.cat.z, x = this.cat.x;
        const passed = (at: number) => from < at && z >= at;
        if (d) {
            if (passed(d.slide)) {
                const ms = travelS(d.slide, chuteEnd(d, D), CHASE.SPEED, d, D) * 1000;
                events.emit(EV.CHASE_SLIDE, { x, z, ms });
                this.shakeView(ms, D.SLIDE_SHAKE_PX, true);
            }
            if (passed(chuteEnd(d, D))) {
                events.emit(EV.CHASE_SLIDE_END, { x, z });
                this.shakeView(D.BOTTOM_SHAKE.MS, D.BOTTOM_SHAKE.PX);
            }
            if (passed(d.collapse)) {
                events.emit(EV.CHASE_COLLAPSE, { x, z });
                this.shakeView(D.COLLAPSE.SHAKE.MS, D.COLLAPSE.SHAKE.PX);
                events.emit(EV.BEAR_ROAR, { x: this.bearX, z: this.bearZ, gap: this.bear.gap });
                this.roarMs = D.COLLAPSE.ROAR_MS;
            }
        }
        this.roarMs = Math.max(0, this.roarMs - delta);
        this.rocks.forEach((r, i) => { if (passed(r.trigger) && !this.rockMs.has(i)) this.rockMs.set(i, 0); });
        for (const [i, ms] of this.rockMs) {
            const rock = this.rocks[i], now = ms + delta, f = rockFall(now, delta, rock, CHASE.VIEW.CEILING_PX, D.ROCKS);
            if (f.landed && Math.abs(rock.z - z) <= D.COLLAPSE.HEAR_PX) events.emit(EV.CHASE_ROCKFALL, { x: rock.x, z: rock.z, size: rock.size });
            if (f.done) this.rockMs.delete(i);
            else this.rockMs.set(i, now);
        }
        this.view.camDist += (this.camDistAt(this.speed) - this.view.camDist) * Math.min(1, dt * D.CAM_FOLLOW);
        this.camLevel += (this.floorAt(z) - this.camLevel) * Math.min(1, dt * D.LEVEL_FOLLOW);
        this.lastZ = z;
    }

    /** Shakes the view for `ms`, `px` at most (`steady`: as hard all the time, otherwise easing out); a weaker one waits. */
    private shakeView (ms: number, px: number, steady = false): void
    {
        if (this.shake.ms > 0 && this.shake.px > px) return;
        this.shake = { ms, total: ms, px, steady };
    }

    private pause (): void
    {
        this.scene.launch('Pause', { level: 'Chase' });
        this.scene.pause();
        this.scene.pause('Hud');
    }

    /** The opening (a key of CUTSCENES): the bear asleep, the cat at the scene's start, no music until the roar. */
    startOpening (id: string): void
    {
        const steps = CUTSCENES[id];
        if (!steps) return;
        this.cutscene = new Cutscene(id, resolvePlaces(steps, {}), {
            typeCps: STORY.TYPE_CPS, holdMs: STORY.HOLD_MS, readMsPerChar: STORY.READ_MS_PER_CHAR,
            arrivePx: CUTSCENE.ARRIVE_PX, maxWalkMs: CUTSCENE.MAX_WALK_MS, maxJumpMs: CUTSCENE.MAX_JUMP_MS
        }, key => this.dialogue.wrap(CUTSCENE.TEXT[key] ?? '').length);
        this.cat = { x: CHASE.DEN.START.x, vx: 0, z: CHASE.DEN.START.z };
        this.denBear = 'sleep';
        this.catPose = null;
        this.snoreMs = 0;
        // The den's bats hang over the sleeping bear (only the roar sends them off).
        const D = CHASE.CAVE.BATS.DEN, half = CHASE.WIDTH / 2;
        this.denBats = Array.from({ length: D.COUNT }, (_, i) => new CaveBat(
            { x: (hash01(i, 101) * 2 - 1) * half * D.SPREAD, z: D.Z_FROM + (D.Z_TO - D.Z_FROM) * (i + hash01(i, 102)) / D.COUNT },
            CHASE.CAVE.BATS.FLIGHT, CHASE.VIEW.CEILING_PX, hash01(i, 103) * 2 - 1));
        music.stop();
        state.inCutscene = true;
        events.emit(EV.CUTSCENE_START, { id });
    }

    /** One frame of the opening: each step's side effect as it starts, the cat gliding, the dialogue box, the snores. */
    private playOpening (delta: number): void
    {
        const c = this.cutscene!;
        const { started } = c.update(delta, { x: this.cat.x, onGround: true });
        if (started?.do === 'pose') this.catPose = started.anim;
        else if (started?.do === 'move') this.moveFrom = { x: this.cat.x, z: this.cat.z };
        else if (started?.do === 'cue') this.openingCue(c.id, started.cue, false);
        const m = c.moveAt;
        if (m) {
            this.cat.x = this.moveFrom.x + (m.x - this.moveFrom.x) * m.t;
            this.cat.z = this.moveFrom.z + (m.z - this.moveFrom.z) * m.t;
        }
        const line = c.line;
        if (line && this.dialogue.key !== line.text) {
            this.dialogue.show(line.text, line.who, line.mood, CUTSCENE.TEXT[line.text] ?? '');
            this.voicedAt = 0;
            events.emit(EV.DIALOGUE_SHOW, { text: line.text, who: line.who, mood: line.mood });
        } else if (!line && this.dialogue.key) this.dialogue.hide();
        if (line) {
            this.dialogue.update(delta, line.shown, line.shown >= line.length);
            // The voice babbles as the letters come (as in the platform levels' scenes).
            if (line.shown >= this.voicedAt + DIALOGUE.VOICE_EVERY && line.shown < line.length) {
                this.voicedAt = line.shown;
                const letter = this.dialogue.wrap(CUTSCENE.TEXT[line.text] ?? '')[line.shown - 1] ?? ' ';
                if (letter.trim() !== '') events.emit(EV.DIALOGUE_VOICE, { who: line.who, mood: line.mood });
            }
        }
        if (this.denBear === 'sleep') {
            this.snoreMs += delta;
            if (this.snoreMs >= CHASE.DEN.SNORE_EVERY_MS) {
                this.snoreMs = 0;
                events.emit(EV.BEAR_SNORE, { x: 0, z: this.denBearZ });
            }
        }
        if (c.done) this.endOpening();
    }

    /** A cue of the opening: the pebble (a sound), the bear's eyes open, the bear rears up and roars (and the music starts). */
    private openingCue (id: string, cue: string, skipped: boolean): void
    {
        const C = CHASE.DEN.CUE;
        events.emit(EV.CUTSCENE_CUE, { id, cue, skipped });
        if (cue === C.WAKE) this.denBear = 'awake';
        else if (cue === C.ROAR) {
            this.denBear = 'roar';
            if (skipped) return;
            events.emit(EV.BEAR_ROAR, { x: 0, z: this.denBearZ, gap: CHASE.BEAR.CATCH_PX });
            const off = this.denBats.filter(b => b.startle()).length;
            if (off) events.emit(EV.CAVE_BATS, { x: 0, z: this.denBearZ, count: off });
            this.cameras.main.shake(CHASE.DEN.ROAR_SHAKE.MS, CHASE.DEN.ROAR_SHAKE.INTENSITY);
            music.start(this, this.def.music);
        }
    }

    /** The opening is over (played through or skipped): the cat where the run starts, the bear behind it, the run begins. */
    private endOpening (): void
    {
        const c = this.cutscene!;
        if (c.skipped) {
            events.emit(EV.CUTSCENE_SKIP, { id: c.id });
            for (const cue of c.cuesLeft) this.openingCue(c.id, cue, true);
        }
        const end = moveEnd(c.steps, { x: this.cat.x, z: this.cat.z });
        this.cat = { x: end.x, vx: 0, z: end.z };
        if (c.skipped) this.denBats = [];                  // skipped: the bats left with the roar nobody saw
        this.freshLife();
        this.cutscene = null;
        this.catPose = null;
        this.denBear = null;
        this.bear.reset();
        this.bearX = this.cat.x;
        this.bearStep = Infinity;
        this.dialogue.hide();
        this.controls.reset();
        state.inCutscene = false;
        music.start(this, this.def.music);
        events.emit(EV.CUTSCENE_END, { id: c.id, skipped: c.skipped });
    }

    /**
     * The cave's bats this frame: the hanging ones near the cat (made as they come into reach) take off as it runs under
     * them (only while running), the den's fly off after the roar, and a flock now and then flies up the tunnel.
     */
    private updateBats (delta: number, running: boolean): void
    {
        const B = CHASE.CAVE.BATS, F = CHASE.CAVE.FLOCK, dt = delta / 1000, half = CHASE.WIDTH / 2;
        const catZ = this.cat.z;
        if (running) {
            for (let k = Math.max(0, Math.floor(catZ / B.EVERY)); k * B.EVERY < Math.min(this.nearZ, this.finale.end); k++) {
                if (this.caveBats.has(k)) continue;
                const roost = batRoost(k, B.EVERY, B.SHARE, half);
                if (roost && roost.z > catZ && roost.z < this.finale.end) this.caveBats.set(k, new CaveBat(roost, B.FLIGHT, this.ceilingAt(roost.z), hash01(k, 74) * 2 - 1));
            }
        }
        for (const [k, bat] of this.caveBats) {
            if (bat.home.z < catZ - CHASE.VIEW.DRAW_BEHIND) { this.caveBats.delete(k); continue; }
            if ((running || bat.phase !== 'hanging') && bat.update(dt, catZ)) events.emit(EV.CAVE_BATS, { x: bat.x, z: bat.z, count: 1 });
        }
        for (const bat of this.denBats) if (bat.phase === 'flying') bat.update(dt, this.eyeZ);
        this.denBats = this.denBats.filter(b => b.phase !== 'gone');
        if (running) {
            const slot = Math.floor(catZ / F.EVERY);
            if (slot > this.flockSlot && this.finale.phase === 'run') {
                this.flockSlot = slot;
                if (flockAt(slot, F.SHARE)) {
                    const flock = new BatFlock(this.nearZ, (hash01(slot, 82) * 2 - 1) * half * 0.5, F, slot);
                    this.flocks.push(flock);
                    events.emit(EV.CAVE_BATS, { x: flock.x, z: flock.startZ, count: F.SIZE });
                }
            }
        }
        for (const f of this.flocks) f.update(dt);
        this.flocks = this.flocks.filter(f => !f.goneBehind(catZ));
    }

    /** A drop of water that lands this frame near the cat is heard (a "plip"). */
    private hearDrops (delta: number): void
    {
        const D = CHASE.CAVE.DROP, half = CHASE.WIDTH / 2, catZ = this.cat.z;
        for (let k = Math.floor((catZ - D.HEAR_PX) / D.EVERY); k * D.EVERY <= catZ + D.HEAR_PX; k++) {
            const now = drop(k, D.EVERY, D.SHARE, half, this.caveMs, D.PERIOD_MS, D.FALL_MS, D.RIPPLE_MS);
            if (!now || now.ripple === null || Math.abs(now.z - catZ) > D.HEAR_PX) continue;
            const before = drop(k, D.EVERY, D.SHARE, half, this.caveMs - delta, D.PERIOD_MS, D.FALL_MS, D.RIPPLE_MS);
            if (before?.fall !== null && before?.fall !== undefined) events.emit(EV.CAVE_DRIP, { x: now.x, z: now.z });
        }
    }

    /** The vignette's texture (made once per game): clear in the middle, darker toward the corners. */
    private vignetteTexture (): string
    {
        const V = CHASE.CAVE.VIGNETTE;
        if (this.textures.exists(V.key)) return V.key;
        const tex = this.textures.createCanvas(V.key, GAME.WIDTH, GAME.HEIGHT)!;
        const ctx = tex.getContext(), cx = GAME.WIDTH / 2, cy = GAME.HEIGHT / 2, r = Math.hypot(cx, cy);
        const grad = ctx.createRadialGradient(cx, cy, r * V.INNER, cx, cy, r);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${V.ALPHA})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, GAME.WIDTH, GAME.HEIGHT);
        tex.refresh();
        return V.key;
    }

    /** Where the bear sleeps: where the run starts it, behind the cat's start (z 0). */
    get denBearZ (): number
    {
        return -CHASE.BEAR.GAP_PX;
    }

    /** Where the eye looks from: in front of the cat, or (while the opening plays) near the den until the cat comes nearer. */
    get eyeZ (): number
    {
        return this.cutscene ? Math.max(CHASE.DEN.EYE_Z, this.cat.z) : Math.min(this.cat.z, this.finale.eyeStop);
    }

    /** Where the bear is along the tunnel. */
    get bearZ (): number
    {
        return this.cat.z - this.bear.gap;
    }

    /** The cat's box in the tunnel now. */
    get catBox (): CatBox
    {
        return { x: this.cat.x, z: this.cat.z, width: CHASE.CAT.WIDTH, length: CHASE.CAT.LENGTH, height: this.hop.height };
    }

    /**
     * What the cat runs into this frame: a boulder (a crash), pebbles or a root (a stumble, once each), a crack under its
     * feet (a fall); stalactites shake once it is close enough and hit it if it is under one as it comes down.
     */
    private meetObstacles (delta: number): void
    {
        const box = this.catBox, S = CHASE.STALACTITE;
        const things = this.route.things;
        for (let i = 0; i < things.length && this.hurtMs <= 0; i++) {
            const t = things[i];
            if (t.type === 'crack') {
                if (overCrack(box, t.z, CHASE.CRACK.DEPTH)) this.hurt('crack');
            } else if (t.type === 'stalactite') {
                const drop = this.drops.get(i)!, ahead = t.z - box.z;
                const phase = drop.update(delta, ahead > 0 && ahead <= this.dropTriggerAt(t.z));
                if (phase) events.emit(EV.CHASE_STALACTITE, { x: t.x, z: t.z, phase });
                // Its tip is down at the cat's head (or it has just landed) while the cat is under it.
                const tip = this.dropPx - drop.dropPx, head = CHASE.CAT.HEIGHT * (this.big ? POWER.BIG_SCALE : 1) + box.height;
                const low = (drop.phase === 'falling' && tip <= head) || phase === 'shattered';
                if (low && under(box, t.x, t.z, S.SIZE)) this.hurt('stalactite');
            } else {
                const o = chaseObstacle(t, CHASE.OBSTACLE), bats = this.rootBats.get(i);
                if (o && bats?.blocks) o.height = CHASE.ROOT_BATS.BLOCK_HEIGHT;     // sitting on it: too tall to jump
                if (!o || !hits(box, o)) continue;
                if (t.type === 'boulder') this.hurt('boulder');
                else if ((t.type === 'pebbles' || t.type === 'root') && !this.tripped.has(i)) {
                    this.tripped.add(i);
                    const startled = bats?.scare() ?? false;
                    if (startled) events.emit(EV.CAVE_BATS, { x: t.x, z: t.z, count: this.batSeats.get(i)!.length });
                    this.stumble(startled ? 'bats' : t.type);
                }
            }
        }
    }

    /**
     * Meow (X, 2026-12-18): the bats on every root within reach ahead fly off (the bear is not afraid). The HUD's meow bar
     * refills as in the platformer levels.
     */
    private meow (): void
    {
        const R = CHASE.ROOT_BATS;
        this.meowFxMs = R.MEOW_WAVE.MS;
        events.emit(EV.PLAYER_MEOW, { x: this.cat.x, y: this.cat.z, dir: 1, range: R.REACH_PX, halfHeight: 0, behind: R.BEHIND_PX, cooldownMs: MEOW.COOLDOWN_MS });
        for (const [i, bats] of this.rootBats) {
            const t = this.route.things[i];
            if (t.type !== 'root') continue;
            if (!meowReachesBats(this.cat.z, t.z, R.REACH_PX, R.BEHIND_PX) || !bats.scare()) continue;
            events.emit(EV.CAVE_BATS, { x: t.x, z: t.z, count: this.batSeats.get(i)!.length });
        }
    }

    /** The cat trips (on pebbles or a root; the test API with no kind): it slows and the bear gains on it. */
    stumble (kind: TripKind | null = null): void
    {
        if (this.invulnerableMs > 0 || this.hurtMs > 0 || this.completed || this.finale.ending(this.cat.z)) return;
        this.bear.stumble(CHASE.BEAR.STUMBLES_TO_CATCH[tuningOf(playerSettings.difficulty)]);
        events.emit(EV.CHASE_STUMBLE, { x: this.cat.x, z: this.cat.z, close: this.bear.close, kind });
    }

    /**
     * Caught by the bear, into a boulder, under a stalactite or down a crack: a life, and the run stops a moment before
     * the checkpoint. A big cat only shrinks (and a bear that had it falls back), except in a crack. While the cat is
     * untouchable only a crack counts.
     */
    private hurt (cause: ChaseHurt): void
    {
        if (this.hurtMs > 0 || this.completed || this.finale.ending(this.cat.z) || (this.invulnerableMs > 0 && cause !== 'crack')) return;
        const { x, z } = this.cat;
        if (cause === 'bear') events.emit(EV.CHASE_CAUGHT, { x, z });
        else if (cause === 'crack') events.emit(EV.CHASE_FALL, { x, z });
        else events.emit(EV.CHASE_CRASH, { x, z, cause });
        if (this.big && cause !== 'crack') {
            this.big = false;
            if (cause === 'bear') this.bear.reset();
            this.invulnerableMs = CHASE.INVULNERABLE_MS;
            events.emit(EV.PLAYER_SHRINK, { x, y: z, cause });
            return;
        }
        const lives = state.loseLife();
        this.big = false;                           // a crack takes the yarn ball's size too
        events.emit(EV.PLAYER_DIE, { x, y: z, cause, lives });
        events.emit(EV.LIVES_CHANGE, { lives });
        this.cat.vx = 0;
        this.hop.reset();
        this.hurtMs = CHASE.HURT_MS;
        this.hurtCause = cause;
    }

    /** After a catch: in the middle of the tunnel at the last checkpoint (the start before the first), the bear farther back. */
    private respawn (): void
    {
        this.cat = { x: 0, vx: 0, z: state.checkpoint.y };
        this.hop.reset();
        this.hurtCause = null;
        this.freshLife();
        this.bear.reset(CHASE.BEAR.RESPAWN_GAP_PX);
        this.bearX = 0;
        this.invulnerableMs = CHASE.INVULNERABLE_MS;
        this.controls.reset();
        events.emit(EV.PLAYER_RESPAWN, { x: 0, y: state.checkpoint.y });
    }

    /** Feathers the cat reaches now: their points (and a life back every COIN.LIFE_EVERY), as in every level; pops run down. */
    private pickFeathers (delta: number): void
    {
        for (const [i, ms] of this.collected) if (ms > 0) this.collected.set(i, Math.max(0, ms - delta));
        const F = CHASE.FEATHER, box = this.catBox, tall = CHASE.CAT.HEIGHT * (this.big ? POWER.BIG_SCALE : 1);
        this.route.things.forEach((t, i) => {
            if (t.type !== 'feather' || this.collected.has(i) || !featherReach(box, tall, t.x, t.z, t.h ?? F.FLOAT_PX, F)) return;
            this.collected.set(i, F.POP_MS);
            const lifeGained = state.collect(t.value);
            events.emit(EV.COIN_COLLECT, { x: t.x, y: t.z, value: t.value, kind: featherKind(t.value), coins: state.coins, coinsTotal: state.coinsTotal, points: state.points });
            if (lifeGained) {
                events.emit(EV.LIFE_GAIN, { x: t.x, y: t.z });
                events.emit(EV.LIVES_CHANGE, { lives: state.lives });
            }
        });
    }

    /** A yarn ball: the cat puffs up (already big: the ball is still taken). */
    private takeYarn (x: number, z: number, i: number): void
    {
        this.taken.add(i);
        if (this.big) return;
        this.big = true;
        events.emit(EV.PLAYER_GROW, { x, y: z });
    }

    /** No lives left: the "game over" screen, as in the other levels. */
    private endGame (): void
    {
        this.completed = true;
        events.emit(EV.GAME_OVER, { coins: state.coins, coinsTotal: state.coinsTotal, timeMs: state.timeMs });
        this.scene.stop('Hud');
        this.scene.start('GameOver');
    }

    /** Moves the cat (test API): `x` across, `z` along the tunnel. */
    teleport (x: number, z: number): void
    {
        if (this.cutscene) { this.cutscene.skip(); this.endOpening(); }
        this.cat = { ...keepOnRiver(x, 0, CHASE.WIDTH, CHASE.CAT.WIDTH), z: Math.min(Math.max(z, 0), this.route.length) };
        this.hop.reset();
        this.bear.reset();
        this.bearX = this.cat.x;
        this.hurtMs = 0;
        this.hurtCause = null;
        this.finale = new ChaseFinale(this.route.length, CHASE.FINALE, this.finale.hopPx);
        this.freshLife();
    }

    get progress (): number
    {
        return runProgress(this.cat.z, this.route.length);
    }

    private completeLevel (): void
    {
        this.completed = true;
        unlockLevel(browserStore(), PROGRESS.STORAGE_KEY, this.level + 1, LEVELS.length);
        events.emit(EV.LEVEL_COMPLETE, { coins: state.coins, coinsTotal: state.coinsTotal, deaths: state.deaths, timeMs: state.timeMs });
        this.scene.stop('Hud');
        this.scene.start('LevelComplete');
    }

    /** The art of every route thing (index-aligned with `route.things`): rebuilt when the things change. */
    private buildThingArt (): void
    {
        for (const list of this.thingArt) for (const o of list) o.destroy();
        const A = CHASE.ART;
        this.thingArt = this.route.things.map((t, i) => {
            switch (t.type) {
                case 'boulder': return [this.add.image(0, 0, A.BOULDER.key).setOrigin(0.5, 1)];
                case 'pebbles': return [this.add.tileSprite(0, 0, t.width, this.textures.get(A.PEBBLES.key).getSourceImage().height, A.PEBBLES.key).setOrigin(0.5, 1)];
                case 'root': {
                    // The root, then the bats sitting on it (if any).
                    const key = A.ROOT[t.look ?? 'arches'].key, seats = this.batSeats.get(i) ?? [];
                    return [this.add.tileSprite(0, 0, t.width, this.textures.get(key).getSourceImage().height, key).setOrigin(0.5, 1),
                        ...seats.map(() => this.add.sprite(0, 0, A.BAT.key, A.BAT.frames.perch[0]).setOrigin(0.5, 1))];
                }
                case 'stalactite': return [this.add.image(0, 0, ASSETS.STALACTITE.key).setOrigin(0.5, 0)];
                case 'yarn': return [this.add.image(0, 0, ASSETS.YARN.key).setOrigin(0.5, 1)];
                case 'feather': { const k = FEATHERS[featherKind(t.value)]; return [this.add.sprite(0, 0, k.key, 0).setOrigin(0.5, 1).play(k.anim)]; }
                case 'checkpoint': return [-1, 1].map(() => this.add.sprite(0, 0, A.CRYSTAL.key, A.CRYSTAL.frames.dim).setOrigin(0.5, 1));
                default: return [];
            }
        });
    }

    /**
     * Puts a sprite standing at (x, z, h) where the eye sees it: at the perspective's pixel scale (× `extra`), in front of
     * whatever is farther, darkened by the distance behind the cat. Hidden outside the drawn stretch; returns its scale.
     */
    private place (o: Art, x: number, z: number, h: number, extra = 1): number
    {
        const V = CHASE.VIEW, catZ = this.eyeZ;
        const p = z < catZ - V.DRAW_BEHIND || z > this.nearZ ? null : this.project(x, z, h);
        if (!p) { o.setVisible(false); return 0; }
        const s = pixelScale(p.scale, CHASE.ART.SCALE_STEPS, CHASE.ART.MIN_SCALE) * extra;
        o.setVisible(true).setPosition(Math.round(p.x), Math.round(p.y)).setScale(s).setDepth(z)
            .setTint(shade(0xffffff, fogKeep(catZ - z, V.DRAW_BEHIND, V.FOG)));
        return s;
    }

    /** Where the eye sees (x, z, h): h is above the floor there, which may lie lower than where the eye looks from (step 12). */
    private project (x: number, z: number, h: number): { x: number; y: number; scale: number } | null
    {
        return chaseProject(x, z, h + this.floorAt(z) - this.camLevel, this.eyeZ, this.view);
    }

    /** How far ahead of the cat the drawn stretch reaches (just past the screen's bottom edge). */
    private get nearZ (): number
    {
        return this.eyeZ + aheadAtRow(GAME.HEIGHT, this.view) + CHASE.VIEW.STRIPE_PX;
    }

    /**
     * The tunnel from its far end (fading into the dark) to just past the screen's bottom edge, band by band, far to near
     * (floor with little stones, rock walls, ceiling; moonlight from the cave mouth over the last stretch), the cracks
     * and the shadows and pools of crystal light on the floor (Graphics); then the sprites, each at its distance: the
     * crystals along the walls and at the checkpoints, obstacles, stalactites, yarn balls, the bear and the cat.
     */
    private draw (): void
    {
        // catZ = the eye's reference (the cat, or near the den while the opening plays); the cat is drawn at cat.z.
        const L = CHASE.LOOK, V = CHASE.VIEW, A = CHASE.ART, g = this.gfx, catZ = this.eyeZ;
        // A shake moves the whole view a little (the tunnel reaches past the screen's edges, so none shows).
        const sh = this.shake, k = sh.ms > 0 ? sh.px * (sh.steady ? 1 : sh.ms / sh.total) : 0;
        const dy = Math.round((Math.random() * 2 - 1) * k);
        this.view.centerX = GAME.WIDTH / 2 + Math.round((Math.random() * 2 - 1) * k);
        this.view.horizonY = V.HORIZON_Y + dy;
        this.view.catY = V.CAT_Y + dy;
        const half = CHASE.WIDTH / 2, top = V.CEILING_PX, S = V.STRIPE_PX;
        g.clear();
        const farZ = catZ - V.DRAW_BEHIND, nearZ = this.nearZ;
        const at = (x: number, z: number, h: number) => this.project(x, z, h);
        const desc = this.route.descent, DL = CHASE.DESCENT.LOOK, bottom = desc ? chuteEnd(desc, CHASE.DESCENT) : 0;
        const moon = moonLight(this.progress, L.MOON.FROM) * L.MOON.MAX;
        const lit = (color: number, keep: number) => mix(shade(color, keep), L.MOON.COLOR, moon * keep);
        type P = { x: number; y: number } | null;
        const quad = (color: number, [a, b, c, d]: [P, P, P, P], alpha = 1) => {      // two triangles, as the river draws its water
            if (!a || !b || !c || !d) return;
            g.fillStyle(color, alpha).fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y).fillTriangle(a.x, a.y, c.x, c.y, d.x, d.y);
        };
        const K = CHASE.CAVE, W = K.WALL, from = W.FROM * top;
        const fin = this.finale, mouthZ = fin.mouthZ, caveTo = Math.min(nearZ, fin.end);     // the cave's things end at the chasm
        const bulge = (z: number, side: number) => wallBulge(z, side, W.STEP_PX, W.BULGE_PX);
        const ellipseAt = (x: number, z: number, w: number, color: number, alpha: number) => {
            const p = at(x, z, 0);
            if (p) g.fillStyle(color, alpha).fillEllipse(p.x, p.y, w * p.scale, w * p.scale / 3);
        };
        this.bandsDrawn = 0;
        for (let i = Math.floor(farZ / S); i * S < Math.min(nearZ, mouthZ); i++) {
            const za = i * S, zb = Math.min(za + S, mouthZ);    // za is farther from the eye (behind), zb nearer; the tunnel ends at the mouth
            const ta = this.ceilingAt(za), tb = this.ceilingAt(zb);
            const keep = fogKeep(catZ - (za + zb) / 2, V.DRAW_BEHIND, V.FOG);
            const chute = !!desc && za >= desc.slide && za < bottom;       // the wet chute (step 12): darker, with lines of shine
            const floor = za >= this.route.length ? L.GOAL : chute ? DL.CHUTE[i & 1] : L.FLOOR[i & 1];
            quad(lit(floor, keep), [at(-half, za, 0), at(half, za, 0), at(half, zb, 0), at(-half, zb, 0)]);
            if (chute) for (let k = 0; k < DL.STREAKS; k++) {
                const sx = (hash01(k, 301) * 2 - 1) * (half - 20) + (hash01(i, k, 302) - 0.5) * 8;
                quad(DL.STREAK, [at(sx, za, 0), at(sx + DL.STREAK_PX, za, 0), at(sx + DL.STREAK_PX, zb, 0), at(sx, zb, 0)], DL.STREAK_ALPHA * keep);
            }
            const inA = [-1, 1].map(side => half - bulge(za, side)), inB = [-1, 1].map(side => half - bulge(zb, side));
            for (const side of [-1, 1]) {
                const j = side < 0 ? 0 : 1, sx = side * half, ia = side * inA[j], ib = side * inB[j];
                // The rock: straight up as high as the cat's room, then leaning in (darker: it faces down).
                const wall = lit(mix(L.WALL[0], L.WALL[1], wallBulge(za + S / 2, side + 2, W.STEP_PX, 1)), keep);
                quad(wall, [at(sx, za, 0), at(sx, za, from), at(sx, zb, from), at(sx, zb, 0)]);
                quad(shade(wall, W.UPPER_SHADE), [at(sx, za, from), at(ia, za, ta), at(ib, zb, tb), at(sx, zb, from)]);
                // Layers of rock along it, wavering a little.
                K.STRATA.AT.forEach((f, n) => {
                    const ha = f * ta + wallBulge(za + n * 997, side, W.STEP_PX, K.STRATA.WOBBLE_PX) - K.STRATA.WOBBLE_PX / 2;
                    const hb = f * tb + wallBulge(zb + n * 997, side, W.STEP_PX, K.STRATA.WOBBLE_PX) - K.STRATA.WOBBLE_PX / 2;
                    const xa = (h: number) => side * wallAt(half, half - inA[j], h, ta, from / ta), xb = (h: number) => side * wallAt(half, half - inB[j], h, tb, from / tb);
                    const t = K.STRATA.THICK_PX;
                    quad(K.STRATA.COLOR, [at(xa(ha), za, ha), at(xa(ha + t), za, ha + t), at(xb(hb + t), zb, hb + t), at(xb(hb), zb, hb)], K.STRATA.ALPHA * keep);
                });
                // The floor darker along the wall's foot.
                const e = side * (half - W.EDGE_PX);
                quad(L.SHADOW, [at(sx, za, 0), at(e, za, 0), at(e, zb, 0), at(sx, zb, 0)], W.EDGE_ALPHA);
            }
            quad(lit(L.CEILING, keep), [at(-inA[0], za, ta), at(inA[1], za, ta), at(inB[1], zb, tb), at(-inB[0], zb, tb)]);
            for (let k = 0; k < L.SPECKS; k++) {
                const p = at((hash01(i, k, 3) - 0.5) * (CHASE.WIDTH - 8), za + hash01(i, k, 5) * S, 0);
                if (p) g.fillStyle(lit(L.SPECK, keep)).fillRect(Math.round(p.x), Math.round(p.y), Math.max(1, Math.round(p.scale * 2)), Math.max(1, Math.round(p.scale)));
            }
            this.bandsDrawn++;
        }
        const D = CHASE.CRACK.DEPTH, R = L.CRACK_RIM_PX;
        for (const t of this.route.things) {
            if (t.type !== 'crack' || t.z + D / 2 < farZ || t.z - D / 2 > nearZ) continue;
            const keep = fogKeep(catZ - t.z, V.DRAW_BEHIND, V.FOG);
            quad(lit(L.CRACK_RIM, keep), [at(-half, t.z - D / 2 - R, 0), at(half, t.z - D / 2 - R, 0), at(half, t.z + D / 2 + R, 0), at(-half, t.z + D / 2 + R, 0)]);
            quad(L.CRACK, [at(-half, t.z - D / 2, 0), at(half, t.z - D / 2, 0), at(half, t.z + D / 2, 0), at(-half, t.z + D / 2, 0)]);
        }
        if (desc && desc.slide >= farZ && desc.slide - DL.LIP_PX <= nearZ) {        // the broken edge at the chute's top
            const keep = fogKeep(catZ - desc.slide, V.DRAW_BEHIND, V.FOG);
            quad(lit(DL.LIP, keep), [at(-half, desc.slide - DL.LIP_PX, 0), at(half, desc.slide - DL.LIP_PX, 0), at(half, desc.slide, 0), at(-half, desc.slide, 0)]);
        }
        this.drawEnd(at, quad, lit, catZ, farZ, nearZ);

        // Puddles toward the walls, each with a shine of the crystals' light.
        const P = K.PUDDLE;
        let puddles = 0;
        for (let k = Math.floor(farZ / P.EVERY); k * P.EVERY < caveTo; k++) {
            const p = puddle(k, P.EVERY, P.SHARE, half, P.INSET, P.WIDTH);
            if (!p || p.z < farZ || p.z + p.w / 2 > caveTo) continue;
            const keep = fogKeep(catZ - p.z, V.DRAW_BEHIND, V.FOG);
            ellipseAt(p.x, p.z, p.w, lit(P.COLOR, keep), 1);
            ellipseAt(p.x - p.w / 6, p.z - p.w / 10, p.w / 2, P.SHINE, P.SHINE_ALPHA * keep);
            puddles++;
        }
        // Drops of water falling from the ceiling, and their rings where they land.
        const DR = K.DROP;
        let drops = 0;
        for (let k = Math.floor(farZ / DR.EVERY); k * DR.EVERY < caveTo; k++) {
            const d = drop(k, DR.EVERY, DR.SHARE, half, this.caveMs, DR.PERIOD_MS, DR.FALL_MS, DR.RIPPLE_MS);
            if (!d || d.z < farZ || d.z > caveTo) continue;
            const keep = fogKeep(catZ - d.z, V.DRAW_BEHIND, V.FOG);
            if (d.fall !== null) {
                const p = at(d.x, d.z, this.ceilingAt(d.z) * (1 - d.fall));
                if (!p) continue;
                const s = Math.max(1, Math.round(DR.SIZE_PX * p.scale));
                g.fillStyle(DR.COLOR, keep).fillRect(Math.round(p.x), Math.round(p.y), s, s * 2);
            } else if (d.ripple !== null) {
                const p = at(d.x, d.z, 0);
                if (!p) continue;
                const w = DR.RIPPLE_PX * 2 * d.ripple * p.scale;
                g.lineStyle(1, DR.COLOR, (1 - d.ripple) * keep).strokeEllipse(p.x, p.y, w, w / 3);
            }
            drops++;
        }

        // Crystals along the walls, in dark and bright stretches, of three colours: a pool of their light on the floor.
        const CR = K.CRYSTAL, hues = A.CRYSTAL.frames.hues;
        let shown = 0;
        const x0 = half - L.CRYSTAL_INSET;
        for (let k = Math.floor(farZ / L.CRYSTAL_EVERY); k * L.CRYSTAL_EVERY < caveTo; k++) {
            const share = crystalShare(k * L.CRYSTAL_EVERY, CR.STRETCH_PX, CR.SHARES);
            for (const side of [-1, 1]) {
                const z = wallCrystal(k, side, L.CRYSTAL_EVERY, share);
                if (z === null || z < farZ || z > caveTo || shown >= this.crystals.length) continue;
                const look = crystalLook(k, side, hues.length, CR.MIN, CR.MAX);
                ellipseAt(side * x0, z, L.GLOW_PX * 2 * look.scale / CR.MAX, CR.GLOWS[look.hue], L.GLOW_ALPHA * fogKeep(catZ - z, V.DRAW_BEHIND, V.FOG));
                this.place(this.crystals[shown++].setFrame(hues[look.hue]).setFlipX(side > 0), side * x0, z, 0, look.scale);
            }
        }
        for (let k = shown; k < this.crystals.length; k++) this.crystals[k].setVisible(false);
        this.crystalsShown = shown;

        // Stalagmites, columns, rubble at the walls' feet and little stalactites under the ceiling's edge.
        const DE = K.DECOR, keys: Record<DecorKind, string> = { stalagmite: A.STALAGMITE.key, column: A.COLUMN.key, drips: A.DRIPS.key, rubble: A.RUBBLE.key };
        const kinds: DecorKind[] = [];
        for (let k = Math.floor(farZ / DE.EVERY); k * DE.EVERY < caveTo; k++) {
            for (const side of [-1, 1]) {
                const d = caveDecor(k, side, DE.EVERY, DE.SHARE, DE.KINDS);
                if (!d || d.z < farZ || d.z > caveTo || kinds.length >= this.decor.length) continue;
                const o = this.decor[kinds.length].setTexture(keys[d.kind]).setFlipX(side > 0);
                const hang = d.kind === 'drips';
                o.setOrigin(0.5, hang ? 0 : 1);
                const x = hang ? half - bulge(d.z, side) - DE.INSET.drips : half - DE.INSET[d.kind];
                if (this.place(o, side * x, d.z, hang ? this.ceilingAt(d.z) : 0)) kinds.push(d.kind);
            }
        }
        for (let k = kinds.length; k < this.decor.length; k++) this.decor[k].setVisible(false);
        this.caveShown.decor = kinds;
        this.caveShown.puddles = puddles;
        this.caveShown.drops = drops;
        this.drawBats();
        this.drawRocks(ellipseAt);

        // The route's things.
        const O = CHASE.OBSTACLE;
        this.route.things.forEach((t, i) => {
            const art = this.thingArt[i];
            switch (t.type) {
                case 'checkpoint': {
                    const on = state.checkpoint.y >= t.z;
                    if (on && t.z >= farZ && t.z <= nearZ) for (const side of [-1, 1]) ellipseAt(side * x0, t.z, L.GLOW_PX * 3, L.GLOW_LIT, L.GLOW_LIT_ALPHA);
                    art.forEach((o, j) => { (o as Phaser.GameObjects.Sprite).setFrame(on ? A.CRYSTAL.frames.lit : A.CRYSTAL.frames.dim); this.place(o, (j ? 1 : -1) * x0, t.z, 0, L.CHECKPOINT_SCALE); });
                    break;
                }
                case 'boulder':
                    if (this.place(art[0], t.x, t.z, 0)) ellipseAt(t.x, t.z, O.BOULDER.WIDTH, L.SHADOW, L.SHADOW_ALPHA);
                    break;
                case 'pebbles':
                    this.place(art[0], t.x, t.z, 0);
                    break;
                case 'root':
                    this.place(art[0], t.x, t.z, 0);
                    this.drawRootBats(i, t.x, t.z, art);
                    break;
                case 'yarn':
                    if (this.taken.has(i)) art[0].setVisible(false);
                    else if (this.place(art[0], t.x, t.z, 0)) ellipseAt(t.x, t.z, CHASE.CAT.WIDTH / 2, L.SHADOW, L.SHADOW_ALPHA);
                    break;
                case 'feather': {
                    // Bobbing where it floats (its shadow below); once taken it rises and fades in front of the cat.
                    const F = CHASE.FEATHER, pop = this.collected.get(i), h = t.h ?? F.FLOAT_PX;
                    if (pop === 0) { art[0].setVisible(false); break; }
                    const rise = pop === undefined ? 0 : (1 - pop / F.POP_MS) * F.POP_RISE_PX;
                    const bob = Math.sin((this.caveMs + t.z * 7) / F.BOB_MS * Math.PI * 2) * F.BOB_PX;
                    if (this.place(art[0], t.x, t.z, h + bob + rise)) {
                        art[0].setAlpha(pop === undefined ? 1 : pop / F.POP_MS);
                        if (pop !== undefined) art[0].setDepth(art[0].depth + CHASE.FINALE.OUT_PX);
                        else ellipseAt(t.x, t.z, F.WIDTH * (h > F.FLOAT_PX ? 0.6 : 0.8), L.SHADOW, L.SHADOW_ALPHA * (h > F.FLOAT_PX ? 0.5 : 1));
                    }
                    break;
                }
                case 'stalactite':
                    this.drawStalactite(t.x, t.z, this.drops.get(i)!, art[0], at, catZ);
                    break;
            }
        });

        // The bear (on the cat while it has it; otherwise its gap, minus the reach of a lunge) and the cat.
        const B = CHASE.BEAR, C = CHASE.CAT, F = A.CAT.frames, BF = A.BEAR.frames;
        const caught = this.hurtMs > 0 && this.hurtCause === 'bear', hurt = this.hurtMs > 0;
        const den = this.denBear;
        const atEdge = this.finale.roared;
        const bearZ = den ? this.denBearZ : caught ? this.cat.z - B.CATCH_PX : this.finale.bearAt(this.bearZ + (this.finale.phase === 'run' ? this.bear.lungeOffset : 0));
        const bearX = den ? 0 : this.bearX;
        this.bearSprite.setFrame(den === 'sleep' ? BF.sleep : den === 'awake' ? BF.awake : den === 'roar' || atEdge || this.roarMs > 0 || this.bear.lunging || caught ? BF.roar
            : inChute(bearZ, this.route.descent, CHASE.DESCENT) ? BF.slide : BF.run[alt(Math.floor(Math.max(bearZ, 0) / A.BEAR.STEP_PX))]);
        if (this.place(this.bearSprite, bearX, bearZ, 0, A.BEAR.DRAW_SCALE)) ellipseAt(bearX, bearZ, L.BEAR_SHADOW_PX, L.SHADOW, L.SHADOW_ALPHA);
        const sb = this.bearSprite, Z = CHASE.DEN.ZZZ;
        this.snore.update(this.game.loop.delta, den === 'sleep' && sb.visible
            ? { x: sb.x + sb.displayWidth * Z.DX, y: sb.y - sb.displayHeight * Z.UP, flip: false } : null);
        const blinkOff = this.invulnerableMs > 0 && Math.floor(this.invulnerableMs / CHASE.BLINK_MS) % 2 === 1;
        const fallen = hurt && this.hurtCause === 'crack';     // down the crack: gone from sight
        const pose = this.catPose, DEN = CHASE.DEN;
        const frame = pose === DEN.POSE.SNEAK ? F.sneak[alt(Math.floor(this.cat.z / DEN.SNEAK_STEP_PX))] : pose === DEN.POSE.BACK ? F.back
            : hurt ? F.hurt : this.hop.airborne ? F.jump : this.sliding ? F.slide : this.bear.stumbling ? F.stumble : F.run[alt(Math.floor(this.cat.z / A.CAT.STEP_PX))];
        this.catSprite.setFrame(frame);
        const grow = this.big ? POWER.BIG_SCALE : 1;
        if (blinkOff || fallen) this.catSprite.setVisible(false);
        else {
            this.place(this.catSprite, this.cat.x, this.cat.z, this.hop.height, grow);
            if (hurt) this.catSprite.setTint(L.HURT_TINT);
            if (this.cat.z < this.finale.end || this.cat.z > this.finale.chasmTo) ellipseAt(this.cat.x, this.cat.z, C.WIDTH * grow, L.SHADOW, L.SHADOW_ALPHA);   // no shadow over the chasm
        }
        this.drawMeow();
    }

    /**
     * The end of the run: the chasm (its near wall going down into the dark, the moonlit lip past it), then the cliff
     * around the cave mouth seen from outside (an arch-shaped opening, layers of rock, vines) and the ground outside.
     */
    private drawEnd (at: (x: number, z: number, h: number) => { x: number; y: number; scale: number } | null,
        quad: (color: number, pts: [{ x: number; y: number } | null, { x: number; y: number } | null, { x: number; y: number } | null, { x: number; y: number } | null], alpha?: number) => void,
        lit: (color: number, keep: number) => number, catZ: number, farZ: number, nearZ: number): void
    {
        const fin = this.finale, E = CHASE.FINALE.LOOK, L = CHASE.LOOK, V = CHASE.VIEW, g = this.gfx, half = CHASE.WIDTH / 2;
        const a = fin.end, b = fin.chasmTo, m = fin.mouthZ;
        if (b < farZ || a > nearZ) return;
        const keep = fogKeep(catZ - a, V.DRAW_BEHIND, V.FOG);
        const outside = (color: number) => mix(color, L.MOON.COLOR, E.OUTSIDE_MOON);
        quad(E.VOID, [at(-half, a, 0), at(half, a, 0), at(half, b, 0), at(-half, b, 0)]);
        // Its walls (the near one facing the eye, the sides) going down into the dark, slice by slice.
        for (let n = 0; n < E.FACE_SLICES; n++) {
            const h0 = -E.FACE_PX * n / E.FACE_SLICES, h1 = -E.FACE_PX * (n + 1) / E.FACE_SLICES;
            const c = shade(mix(E.FACE, E.VOID, n / E.FACE_SLICES), keep);
            quad(c, [at(-half, a, h0), at(half, a, h0), at(half, a, h1), at(-half, a, h1)]);
            for (const side of [-1, 1]) quad(shade(c, 0.8), [at(side * half, a, h0), at(side * half, b, h0), at(side * half, b, h1), at(side * half, a, h1)]);
        }
        quad(lit(L.CRACK_RIM, keep), [at(-half, a - L.CRACK_RIM_PX, 0), at(half, a - L.CRACK_RIM_PX, 0), at(half, a, 0), at(-half, a, 0)]);
        quad(lit(L.GOAL, keep), [at(-half, b, 0), at(half, b, 0), at(half, m, 0), at(-half, m, 0)]);
        quad(lit(L.CRACK_RIM, keep), [at(-half, b, 0), at(half, b, 0), at(half, b + L.CRACK_RIM_PX, 0), at(-half, b + L.CRACK_RIM_PX, 0)]);
        if (m > nearZ) return;
        // Outside: the ground toward the eye, tufts of grass on it.
        const far = at(0, nearZ, 0);
        quad(outside(E.GROUND), [at(-E.OUT_W, m, 0), at(E.OUT_W, m, 0), at(E.OUT_W, nearZ, 0), at(-E.OUT_W, nearZ, 0)]);
        for (let k = 0; k < E.TUFTS; k++) {
            const p = at((hash01(k, 201) * 2 - 1) * E.OUT_W / 2, m + 4 + hash01(k, 202) * (nearZ - m), 0);
            if (!p) continue;
            const s = Math.max(1, Math.round(p.scale));
            g.fillStyle(outside(E.TUFT)).fillRect(Math.round(p.x), Math.round(p.y) - 2 * s, s, 2 * s).fillRect(Math.round(p.x) + s, Math.round(p.y) - 3 * s, s, 3 * s);
        }
        // The cliff around the mouth: everything above the ground at the mouth but the arch-shaped opening.
        const ground = at(0, m, 0);
        if (!ground || !far) return;
        const arch = Array.from({ length: E.ARCH_POINTS + 1 }, (_, i) => {
            const u = i / E.ARCH_POINTS * 2 - 1, x = u * half;
            const jag = i === 0 || i === E.ARCH_POINTS ? 0 : (hash01(i, 203) - 0.5) * E.ARCH_JAG_PX;
            return { x, h: Math.max(0, E.ARCH_H * Math.pow(1 - Math.pow(Math.abs(u), E.ARCH_POW), 1 / E.ARCH_POW) + jag) };
        });
        const pts = arch.map(p => at(p.x, m, p.h)!);
        if (pts.some(p => !p)) return;
        const W = GAME.WIDTH, y0 = ground.y, pad = E.SHAKE_PAD_PX;      // a little past the edges: the roar shakes the camera
        g.fillStyle(outside(E.CLIFF)).fillPoints([{ x: -pad, y: y0 }, ...pts, { x: W + pad, y: y0 }, { x: W + pad, y: -pad }, { x: -pad, y: -pad }].map(p => new Phaser.Math.Vector2(p.x, p.y)), true);
        // Layers of rock across the cliff (not across the opening).
        const archAt = (h: number) => {            // half the opening's width at height h (0 above the arch)
            let w = 0;
            for (const p of arch) if (p.h >= h) w = Math.max(w, Math.abs(p.x));
            return w;
        };
        for (let h = E.STRATA_PX / 2; ; h += E.STRATA_PX) {
            const top = at(0, m, h);
            if (!top || top.y < 0) break;
            const w = archAt(h), wob = (s: number) => h + (hash01(Math.round(h), s, 204) - 0.5) * 4;
            for (const side of [-1, 1]) {
                const p1 = at(side * Math.max(w, 1), m, h), p2 = at(side * E.OUT_W, m, wob(side));
                if (p1 && p2) g.lineStyle(Math.max(1, Math.round(p1.scale)), outside(E.STRATA)).lineBetween(p1.x, p1.y, p2.x, p2.y);
            }
        }
        // Vines hanging from the arch.
        for (const v of E.VINES) {
            const x = v.x * half, top = arch.reduce((best, p) => Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best, arch[0]).h;
            const p1 = at(x, m, top + 2), p2 = at(x, m, top - v.len);
            if (!p1 || !p2) continue;
            const s = Math.max(1, Math.round(p1.scale));
            g.lineStyle(s, outside(E.VINE)).lineBetween(p1.x, p1.y, p2.x, p2.y);
            g.fillStyle(outside(E.LEAF));
            for (let h = 0, n = 0; h < v.len; h += E.LEAF_EVERY_PX, n++) {        // leaves, one side and the other
                const p = at(x, m, top - h);
                if (p) g.fillRect(Math.round(p.x) + (n % 2 ? s : -2 * s), Math.round(p.y), 2 * s, s);
            }
        }
    }

    /** The cave-in's rocks: falling from the ceiling (their shadow growing under them), then a puff of dust where they land. */
    private drawRocks (ellipseAt: (x: number, z: number, w: number, color: number, alpha: number) => void): void
    {
        const D = CHASE.DESCENT, top = CHASE.VIEW.CEILING_PX, L = CHASE.LOOK;
        let n = 0;
        for (const [i, ms] of this.rockMs) {
            const r = this.rocks[i], f = rockFall(ms, 0, r, top, D.ROCKS);
            if (f.h !== null && n < this.rockImages.length) {
                if (this.place(this.rockImages[n], r.x, r.z, f.h, r.size)) {
                    n++;
                    ellipseAt(r.x, r.z, D.DUST.PX * r.size * (1 - f.h / top), L.SHADOW, L.SHADOW_ALPHA);
                }
            } else if (f.dust !== null) {
                for (let k = 0; k < D.DUST.PUFFS; k++) {
                    const dx = (hash01(i, k, 311) - 0.5) * D.DUST.PX * r.size, w = D.DUST.PX * r.size * (0.5 + f.dust) * (0.6 + hash01(i, k, 312) * 0.4);
                    ellipseAt(r.x + dx, r.z + (k - 1) * 4, w, D.DUST.COLOR, D.DUST.ALPHA * (1 - f.dust));
                }
            }
        }
        for (let k = n; k < this.rockImages.length; k++) this.rockImages[k].setVisible(false);
        this.rocksShown = n;
    }

    /** The bats on a root: sitting on it (blinking now and then), flying off back over the cat once scared, then gone. */
    private drawRootBats (i: number, x: number, z: number, art: Art[]): void
    {
        const bats = this.rootBats.get(i), seats = this.batSeats.get(i);
        if (!bats || !seats) return;
        const R = CHASE.ROOT_BATS, F = CHASE.ART.BAT.frames;
        seats.forEach((dx, j) => {
            const o = art[1 + j] as Phaser.GameObjects.Sprite, fly = bats.flight(j, seats.length, i);
            if (bats.phase === 'gone' || (bats.phase === 'flying' && !fly)) { o.setVisible(false); return; }
            const blink = (this.caveMs + hash01(i, j, 95) * R.PERCH_BLINK_MS) % R.PERCH_BLINK_MS < R.BLINK_MS ? 1 : 0;
            const sitting = !fly || (fly.dz === 0 && fly.dh === 0);
            o.setFrame(sitting ? F.perch[blink] : F.fly[fly.wing]);
            if (this.place(o, x + dx + (fly?.dx ?? 0), z + (fly?.dz ?? 0), R.SEAT_PX + (fly?.dh ?? 0), CHASE.CAVE.BATS.DRAW_SCALE)) o.setDepth(o.depth + 0.5);
        });
    }

    /** The meow: arcs rolling out ahead of the cat's head toward the eye (down the screen), fading. */
    private drawMeow (): void
    {
        const g = this.meowGfx.clear();
        const o = this.catSprite;
        if (this.meowFxMs <= 0 || !o.visible) return;
        const W = CHASE.ROOT_BATS.MEOW_WAVE, t = 1 - this.meowFxMs / W.MS, cx = o.x, cy = o.y - o.displayHeight * 0.6;
        for (let k = 0; k < W.ARCS; k++) {
            const r = W.RADIUS_PX + k * W.SPACING_PX + t * 18;
            g.lineStyle(MEOW.WAVE.LINE, MEOW.WAVE.COLOR, (1 - t) * (1 - k * 0.25)).beginPath()
                .arc(cx, cy, r, Phaser.Math.DegToRad(90 - MEOW.WAVE.ANGLE_DEG), Phaser.Math.DegToRad(90 + MEOW.WAVE.ANGLE_DEG)).strokePath();
        }
    }

    /** The bats: hanging ones by their feet under the ceiling, flying ones beating their wings, the flocks. */
    private drawBats (): void
    {
        const B = CHASE.CAVE.BATS, F = CHASE.ART.BAT.frames;
        let n = 0;
        const put = (x: number, z: number, h: number, frame: number, hanging: boolean) => {
            if (n >= this.batSprites.length) return;
            const o = this.batSprites[n].setFrame(frame).setOrigin(0.5, hanging ? 0 : 0.5);
            if (this.place(o, x, z, h, B.DRAW_SCALE)) n++;
        };
        for (const bat of [...this.denBats, ...this.caveBats.values()]) {
            if (bat.phase === 'gone') continue;
            const hanging = bat.phase === 'hanging';
            put(bat.x, bat.z, hanging ? this.ceilingAt(bat.z) : bat.h, hanging ? F.hang : F.fly[bat.wings], hanging);
        }
        for (const flock of this.flocks) for (let i = 0; i < flock.bats.length; i++) {
            const b = flock.at(i);
            put(b.x, b.z, b.h, F.fly[b.wings], false);
        }
        for (let k = n; k < this.batSprites.length; k++) this.batSprites[k].setVisible(false);
        this.caveShown.bats = n;
    }

    /**
     * A stalactite: hanging from the ceiling (shaking before it falls), its shadow on the floor growing as it comes, then
     * falling; on the floor its shards for a moment.
     */
    private drawStalactite (x: number, z: number, drop: StalactiteLife, img: Art, at: (x: number, z: number, h: number) => { x: number; y: number; scale: number } | null, catZ: number): void
    {
        const S = CHASE.STALACTITE, L = CHASE.LOOK, V = CHASE.VIEW, g = this.gfx;
        if (drop.phase === 'shattered') {
            img.setVisible(false);
            if (drop.elapsedMs >= S.SHARDS_MS) return;
            const p = at(x, z, 0);
            if (p) g.fillStyle(shade(L.SPECK, fogKeep(catZ - z, V.DRAW_BEHIND, V.FOG))).fillRect(Math.round(p.x - S.SIZE * p.scale / 2), Math.round(p.y - 2 * p.scale), Math.round(S.SIZE * p.scale), Math.max(1, Math.round(2 * p.scale)));
            return;
        }
        if (drop.phase !== 'hanging') {
            // The shadow: from SHADOW_FROM of its size as it starts shaking to all of it as it lands.
            const come = drop.phase === 'shaking' ? drop.elapsedMs / S.SHAKE_MS / 2 : 0.5 + drop.dropPx / this.dropPx / 2;
            const f = at(x, z, 0);
            if (f) {
                const w = S.SIZE * f.scale * (S.SHADOW_FROM + (1 - S.SHADOW_FROM) * Math.min(come, 1));
                g.fillStyle(L.SHADOW, L.DROP_SHADOW_ALPHA).fillEllipse(f.x, f.y, w, w / 3);
            }
        }
        const shake = drop.phase === 'shaking' ? (Math.floor(drop.elapsedMs / CHASE.BLINK_MS) % 2 ? 1 : -1) * L.SHAKE_PX : 0;
        if (this.place(img, x, z, V.CEILING_PX - drop.dropPx)) img.setX(img.x + shake);
    }
}
