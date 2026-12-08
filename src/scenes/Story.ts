import Phaser, { Scene } from 'phaser';
import {
    ANIM, ASSETS, DEPTH, GAME, GROUND_TILES, HOME, HUD, STORY, STORY_SETS, STORY_SHOTS, TAP, TILE, TITLE, levelDef, levelScene,
    type PlatformLevelDef, type StoryId, type StorySceneDef, type StorySetDef
} from '../config/constants';
import { EV, events } from '../core/events';
import { cuesBetween, shotAt, storyBefore, StoryPlayer, type ActorPose, type BeatDef } from '../core/story';
import type { LevelEntry } from '../core/state';
import { tileVariant } from '../core/tiles';
import { Cottage } from '../entities/Cottage';
import { SoundEffects } from '../systems/Audio';
import { Input } from '../systems/Input';
import { music } from '../systems/Music';
import { Parallax } from '../systems/Parallax';
import { Snore } from '../systems/Snore';
import { skipButton, touchControls } from '../systems/tap';

/** Starts `level` the way every screen does: through its story scene when one comes before it (M12), else straight. */
export function startLevel (scene: Phaser.Scene, level: number, entry: LevelEntry): void
{
    const story = storyBefore(level, entry, STORY.SCENES);
    if (story) scene.scene.start('Story', { level, entry, story: story.id });
    else scene.scene.start(levelScene(level), { level, entry });
}

/** A set built on the stage: its background, ground and props, shown only while a beat plays on it. */
interface StageSet
{
    parallax: Parallax;
    parts: (Phaser.GameObjects.Components.Visible)[];
}

/** Cue names in the shots → the events they send (the sound layer plays them). */
const CUE_EVENTS: Readonly<Record<string, string>> = { chirp: EV.BIRD_CHIRP };

/**
 * A scene of the story between levels (M12). The scene's sentences type out one by one over a dark band at the bottom
 * (`StoryPlayer`). With an animated shot (`STORY_SHOTS`), each sentence has its beat: a set (a level's background, its
 * ground strip, props such as the cottage or the thicket) and actors (the cat, the blue bird, a feather) moving by
 * their keys (`shotAt()`); a change of set dips the stage to black and back. Without one, the level's background just
 * slides slowly by. Enter or a tap = the whole sentence / the next one, Esc (or "Preskočiť" on a touch screen) = straight
 * into the level. When the last
 * sentence has been read, the level starts (with the entry it came with). The epilogue (STORY.EPILOGUE, after the cat has
 * gone home) leads into the Ending scene instead.
 */
export class Story extends Scene
{
    private controls: Input;
    private player: StoryPlayer;
    private text: Phaser.GameObjects.Text;
    private shownMs = 0;
    private scrollX = 0;
    private leaving = false;
    private level = 1;
    private entry: LevelEntry = 'new';
    /** The scene shown (for the test API). */
    def: StorySceneDef;
    /** It leads into the Ending scene (the epilogue), not a level. */
    private toEnding = false;
    /** Its sentences, as written and as wrapped onto the screen (rows joined by "\n"). */
    lines: readonly string[] = [];
    private wrapped: string[] = [];
    private tops: number[] = [];        // each sentence's top (in the middle of the band)

    // Without a shot: the level's background, sliding.
    private backdrop: Parallax | null = null;
    // With a shot: its beats, the sets, the actors, the night and the cut overlays.
    private beats: readonly BeatDef[] | null = null;
    private sets = new Map<string, StageSet>();
    private actors = new Map<string, Phaser.GameObjects.Sprite>();
    private dark: Phaser.GameObjects.Rectangle;
    private cut: Phaser.GameObjects.Rectangle;
    private snore: Snore;
    private beat = -1;              // the beat played (= the sentence)
    private beatMs = -1;            // its time at the last frame (cues fire in between)
    private shownSet = '';
    private cutMs = 0;              // time since the set changed (the black lifts)
    /** The latest poses (for the test API). */
    poses: Record<string, ActorPose> = {};

    constructor ()
    {
        super('Story');
    }

    init (data: { level?: number; entry?: LevelEntry; story: StoryId })
    {
        this.toEnding = data.story === STORY.EPILOGUE.id;
        this.def = this.toEnding ? STORY.EPILOGUE : STORY.SCENES.find(s => s.id === data.story) ?? STORY.SCENES[0];
        this.level = data.level ?? this.def.backdrop;       // the epilogue: no level after it (its music is its own)
        this.entry = data.entry ?? 'new';
        this.leaving = false;
        this.shownMs = 0;
        this.scrollX = 0;
        this.backdrop = null;
        this.beats = STORY_SHOTS[this.def.id] ?? null;
        this.sets = new Map();
        this.actors = new Map();
        this.beat = -1;
        this.beatMs = -1;
        this.shownSet = '';
        this.cutMs = STORY.CUT_MS;
        this.poses = {};
    }

    create ()
    {
        if (this.beats) this.createStage(this.beats);
        else {
            const back = levelDef(this.def.backdrop) as PlatformLevelDef;
            this.backdrop = new Parallax(this, back.parallax, back.skyColor, back.sun);
            if (this.def.dawnProgress !== undefined) this.backdrop.applyProgress(this.def.dawnProgress);
            if (this.def.lift) this.backdrop.lift(this.def.lift);
        }

        const { BAND } = STORY;
        this.add.rectangle(0, BAND.Y, GAME.WIDTH, GAME.HEIGHT - BAND.Y, BAND.COLOR, BAND.ALPHA).setOrigin(0).setDepth(DEPTH.EFFECTS);
        this.text = this.add.text((GAME.WIDTH - STORY.TEXT_WIDTH) / 2, BAND.Y, '', {
            fontFamily: HUD.FONT_FAMILY, fontSize: STORY.TEXT_SIZE, color: HUD.TEXT_COLOR,
            stroke: HUD.TEXT_STROKE, strokeThickness: HUD.TEXT_STROKE_WIDTH, testString: HUD.TEXT_METRICS,
            wordWrap: { width: STORY.TEXT_WIDTH }
        }).setDepth(DEPTH.EFFECTS + 1);
        // Wrap each sentence once, whole, so a word never jumps to the next row while it types out.
        this.lines = STORY.TEXT[this.def.id];
        this.wrapped = this.lines.map(line => this.text.getWrappedText(line).map(row => row.trimEnd()).join('\n'));
        // Each sentence sits in the middle of the band (one row or two), measured whole.
        this.tops = this.wrapped.map(w => BAND.Y + Math.round((GAME.HEIGHT - BAND.Y - this.text.setText(w).height) / 2));
        this.text.setText('');
        this.player = new StoryPlayer(this.wrapped.map(w => w.length),
            { typeCps: STORY.TYPE_CPS, holdMs: STORY.HOLD_MS, readMsPerChar: STORY.READ_MS_PER_CHAR },
            this.beats?.map(b => b.ms) ?? []);

        // No hint on screen: Enter / a tap and Esc work as on the other screens. On a touch screen a tap anywhere = Enter,
        // and "Preskočiť" in the top-right corner = Esc (a tap on the button is not also a tap on the screen).
        if (touchControls()) {
            skipButton(this, TAP.SKIP.STORY_TOP, () => { if (this.ready()) this.player.skip(); }, DEPTH.EFFECTS + 2);
            this.input.on(Phaser.Input.Events.POINTER_UP, (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
                if (over.length === 0 && this.ready()) this.player.advance();
            });
        }

        this.controls = new Input(this);
        this.controls.reset();      // the Enter that opened the scene is not a press here
        new SoundEffects(this);     // the bird's chirp on its cue
        music.start(this, this.def.music ?? levelDef(this.level).music);
        this.cameras.main.fadeIn(STORY.FADE_MS);
    }

    update (_time: number, delta: number)
    {
        // Count from deltas: the scene clock's `now` is stale inside create() of a freshly started scene.
        this.shownMs += delta;
        if (this.backdrop) {
            this.scrollX += STORY.DRIFT_SPEED * delta / 1000;
            this.backdrop.scrollTo(this.scrollX);
        }

        const input = this.controls.read();
        music.handleKeys(input);
        if (this.ready()) {
            if (input.backPressed) this.player.skip();
            else if (input.confirmPressed) this.player.advance();
        }
        this.player.update(delta);
        if (this.player.done) {
            this.leave();
            return;
        }
        this.text.setText(this.wrapped[this.player.line].slice(0, this.player.shown)).setY(this.tops[this.player.line]);
        if (this.beats) this.play(this.player.line, this.player.lineMs, delta);
    }

    /** Draws the shot at time `t` of beat `index`, fires the cues passed since the last frame. */
    private play (index: number, t: number, delta: number): void
    {
        const beat = this.beats![Math.min(index, this.beats!.length - 1)];
        if (index !== this.beat) {
            this.beat = index;
            this.beatMs = -1;
            if (beat.set !== this.shownSet) this.showSet(beat.set);
        }
        for (const cue of cuesBetween(beat, this.beatMs, t)) {
            const event = CUE_EVENTS[cue];
            if (event) events.emit(event, {});
        }
        this.beatMs = t;

        const shot = shotAt(beat, t);
        this.poses = shot.actors;
        for (const [name, sprite] of this.actors) {
            const pose = shot.actors[name];
            sprite.setVisible(pose?.visible ?? false);
            if (!pose?.visible) continue;
            sprite.setPosition(Math.round(pose.x), Math.round(pose.y)).setFlipX(pose.flip);
            if (pose.anim && sprite.anims.currentAnim?.key !== pose.anim) sprite.play(pose.anim);
        }
        this.dark.setAlpha(shot.dark);
        this.cutMs += delta;
        this.cut.setAlpha(Math.max(0, 1 - this.cutMs / STORY.CUT_MS));

        const cat = shot.actors.cat;
        this.snore.update(delta, cat?.visible && cat.anim === ANIM.CAT_SLEEP ? cat : null);
    }

    /** Builds every set the shot uses (hidden), the actors, and the overlays. */
    private createStage (beats: readonly BeatDef[]): void
    {
        for (const name of new Set(beats.map(b => b.set))) this.sets.set(name, this.createSet(STORY_SETS[name]));
        const names = new Set(beats.flatMap(b => Object.keys(b.actors)));
        const depth: Record<string, number> = { cat: DEPTH.PLAYER, bird: DEPTH.PLAYER + 1, feather: DEPTH.PLAYER - 1 };   // the cat runs past the feather
        const origin: Record<string, [number, number]> = { feather: [0.5, 0.5] };
        for (const name of names) {
            const [ox, oy] = origin[name] ?? [0.5, 1];
            this.actors.set(name, this.add.sprite(0, 0, ASSETS.CAT.idle.key).setOrigin(ox, oy).setDepth(depth[name] ?? DEPTH.PLAYER).setVisible(false));
        }
        const stageH = STORY.BAND.Y;
        this.dark = this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, STORY.DARK_COLOR).setOrigin(0).setAlpha(0).setDepth(DEPTH.EFFECTS - 2);
        this.cut = this.add.rectangle(0, 0, GAME.WIDTH, stageH, 0x000000).setOrigin(0).setAlpha(0).setDepth(DEPTH.EFFECTS - 1);
        this.snore = new Snore(this, DEPTH.EFFECTS - 3);
    }

    private createSet (def: StorySetDef): StageSet
    {
        const level = levelDef(def.backdrop) as PlatformLevelDef;
        const parallax = new Parallax(this, level.parallax, level.skyColor, level.sun, { ownSky: true });
        if (def.dawnProgress !== undefined) parallax.applyProgress(def.dawnProgress);
        const parts: StageSet['parts'] = [this.createGround(level.tiles.key)];
        if (def.cottage) {
            const cottage = new Cottage(this, def.cottage.doorX, STORY.GROUND_Y);
            cottage.setOpen(true);          // the cat's home, on an afternoon
            parts.push(cottage.image, cottage.smoke, ...cottage.fence);
        }
        if (def.thicket) {
            const { x, frontDx } = def.thicket;
            parts.push(this.add.image(x, STORY.GROUND_Y + 1, ASSETS.THICKET.key).setOrigin(0.5, 1).setDepth(DEPTH.PLAYER - 1));
            parts.push(this.add.image(x + frontDx, STORY.GROUND_Y + 2, ASSETS.THICKET_FRONT.key).setOrigin(0.5, 1).setDepth(DEPTH.PLAYER + 2));
        }
        if (def.bowl) {
            // Behind the cat: its muzzle dips over the rim.
            parts.push(this.add.sprite(def.bowl.x, STORY.GROUND_Y, HOME.BOWL.key, 0).setOrigin(0.5, 1).setDepth(DEPTH.PLAYER - 1).play(ANIM.BOWL_STEAM));
        }
        parallax.setOpacity(0);
        for (const p of parts) p.setVisible(false);
        return { parallax, parts };
    }

    /** Switches the stage to set `name`; when one was shown before, the stage comes back from black. */
    private showSet (name: string): void
    {
        if (this.shownSet) this.cutMs = 0;
        this.shownSet = name;
        for (const [n, set] of this.sets) {
            set.parallax.setOpacity(n === name ? 1 : 0);
            for (const p of set.parts) p.setVisible(n === name);
        }
    }

    /** A strip of the level's ground from STORY.GROUND_Y down (grass on top, earth below), as on the title screen. */
    private createGround (tilesKey: string): StageSet['parts'][number]
    {
        const cols = GAME.WIDTH / TILE, top = STORY.GROUND_Y / TILE;
        const rows = Math.ceil(GAME.HEIGHT / TILE) - top;
        const { TOP, FILL } = TITLE.GROUND_TILES;
        const data = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_c, c) =>
            tileVariant(r === 0 ? TOP : FILL, c, top + r, GROUND_TILES.VARIANTS, GROUND_TILES.PLAIN_SHARE)));
        const map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
        const tileset = map.addTilesetImage(tilesKey, tilesKey, TILE, TILE, 0, 0, 1)!;
        return map.createLayer(0, tileset, 0, STORY.GROUND_Y)!;
    }

    private ready (): boolean
    {
        return !this.leaving && this.shownMs >= STORY.INPUT_DELAY_MS;
    }

    /** Fades out into the level. */
    private leave (): void
    {
        if (this.leaving) return;
        this.leaving = true;
        const camera = this.cameras.main;
        camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
            if (this.toEnding) this.scene.start('Ending');
            else this.scene.start(levelScene(this.level), { level: this.level, entry: this.entry });
        });
        camera.fadeOut(STORY.FADE_MS);
    }

    /** What the test API shows. */
    get info ()
    {
        return {
            id: this.def.id, lines: [...this.lines], line: this.player.line, shown: this.player.shown,
            typed: this.player.typed, done: this.player.done, skipped: this.player.skipped,
            shot: this.beats ? {
                set: this.shownSet,
                actors: Object.fromEntries(Object.entries(this.poses).map(([n, p]) => [n, { x: Math.round(p.x), y: Math.round(p.y), anim: p.anim, visible: p.visible }])),
                dark: this.dark.alpha,
                snoring: this.snore.count
            } : null
        };
    }
}
