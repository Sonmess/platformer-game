import Phaser, { Scene } from 'phaser';
import { ASSETS, AUDIO, COIN, DAWN_PARALLAX, DEPTH, ENDING, GAME, GROUND_TILES, HUD, PROGRESS, TILE, TITLE, levelDef, LEVELS, type PlatformLevelDef } from '../config/constants';
import { formatTime } from '../core/format';
import { journeyTotals, type Route, type TiledMap } from '../core/journey';
import { browserStore, loadFound } from '../core/progress';
import { state } from '../core/state';
import { tileVariant } from '../core/tiles';
import { Cottage } from '../entities/Cottage';
import { CHASE_ROUTES, LEVEL_MAPS, RIVER_ROUTES } from '../levels';
import { Input } from '../systems/Input';
import { Logo, type LogoState } from '../systems/Logo';
import { playerSettings } from '../core/settings';
import { music } from '../systems/Music';
import { touchControls } from '../systems/tap';
import { Parallax } from '../systems/Parallax';

/**
 * "Mačka je doma!" — the end of the journey (after the homecoming of the last level). The cottage at sunrise with the
 * cat in the lit window and smoke from the chimney; on the right the journey's summary (feathers of the whole run out
 * of all there are, golden fish ever found out of all hidden, lives, the time), then short credits rise into its place
 * under the game's logo (2026-12-18: it fades in where the title was, and the blue bird flies onto it, as on the title).
 * Enter or Esc (or a tap anywhere, on a touch screen) = the title screen.
 */
export class Ending extends Scene
{
    private controls: Input;
    private shownMs = 0;
    private leaving = false;
    private summary: Phaser.GameObjects.Text[] = [];
    private credits: Phaser.GameObjects.Container;
    private title: Phaser.GameObjects.Text;
    private logo: Logo;
    /** The summary lines (for the test API). */
    lines: string[] = [];
    /** The credits are rising / shown (the summary is gone). */
    creditsShown = false;

    constructor ()
    {
        super('Ending');
    }

    init ()
    {
        this.leaving = false;
        this.shownMs = 0;
        this.creditsShown = false;
    }

    create ()
    {
        this.cameras.main.resetFX().fadeIn(ENDING.FADE_MS);
        const home = LEVELS.findIndex(l => l.kind === 'platform' && l.home) + 1;
        const def = levelDef(home > 0 ? home : LEVELS.length) as PlatformLevelDef;

        // The morning: the dawn's layers as at the end of the last level, the sun up over the cottage.
        new Parallax(this, def.parallax, def.skyColor, { ...DAWN_PARALLAX.SUN, x: ENDING.SUN_X }).applyProgress(1);
        this.createGround(def.tiles.key);
        const cottage = new Cottage(this, ENDING.DOOR_X, ENDING.GROUND_ROW * TILE);
        this.add.image(cottage.image.x + ENDING.CAT_IN_WINDOW.X, cottage.image.y + ENDING.CAT_IN_WINDOW.Y, ASSETS.CAT.head.key)
            .setOrigin(0.5, 1).setDepth(DEPTH.CLIMBABLES + 1);

        const style = (fontSize: string): Phaser.Types.GameObjects.Text.TextStyle => ({
            fontFamily: HUD.FONT_FAMILY, fontSize, color: HUD.TEXT_COLOR,
            stroke: HUD.TEXT_STROKE, strokeThickness: HUD.TEXT_STROKE_WIDTH, align: 'center',
            testString: HUD.TEXT_METRICS, wordWrap: { width: ENDING.COLUMN_WIDTH }
        });
        const t = ENDING.TEXT, x = ENDING.COLUMN_X;
        this.title = this.add.text(x, ENDING.TITLE_Y, t.TITLE, style(ENDING.TITLE_SIZE)).setOrigin(0.5).setDepth(DEPTH.EFFECTS);

        const totals = journeyTotals(Object.values(LEVEL_MAPS) as TiledMap[], [...Object.values(RIVER_ROUTES), ...Object.values(CHASE_ROUTES)] as unknown as Route[], COIN.VALUE_PROPERTY);
        const found = Math.min(loadFound(browserStore(), PROGRESS.TREASURES_KEY).length, totals.treasures);
        this.lines = [
            `${t.COINS}: ${state.totalPoints}/${totals.points}`,
            `${t.TREASURES}: ${found}/${totals.treasures}`,
            `${t.LIVES}: ${state.endless ? HUD.LIVES_ENDLESS : state.lives}`,       // story: endless (2026-12-23)
            `${t.TIME}: ${formatTime(state.totalTimeMs)}`,
            `${t.DIFFICULTY}: ${TITLE.TEXT.DIFFICULTIES[state.difficulty]}`       // the easiest the run was played on (2026-12-18)
        ];
        // A run on the story difficulty (2026-12-23): a gentle word under the summary, smaller, fading with it; the summary
        // moves up to make room.
        const story = state.difficulty === 'story';
        const top = ENDING.LINES_Y - (story ? ENDING.STORY_LIFT : 0);
        this.summary = this.lines.map((line, i) =>
            this.add.text(x, top + i * ENDING.LINE_SPACING, line, style(ENDING.LINE_SIZE)).setOrigin(0.5, 0).setDepth(DEPTH.EFFECTS));
        if (story) {
            const y = top + this.lines.length * ENDING.LINE_SPACING + ENDING.STORY_NOTE_GAP;
            this.summary.push(this.add.text(x, y, t.STORY_NOTE, style(ENDING.SMALL_SIZE)).setOrigin(0.5, 0).setDepth(DEPTH.EFFECTS));
            this.lines.push(t.STORY_NOTE);
        }

        // The credits wait below the screen until the summary has been read.
        this.credits = this.add.container(0, GAME.HEIGHT).setDepth(DEPTH.EFFECTS);
        let y = 0;
        for (const line of t.CREDITS) {
            const text = this.add.text(x, y, line, style(ENDING.SMALL_SIZE)).setOrigin(0.5, 0);
            this.credits.add(text);
            y += text.height + ENDING.CREDITS_SPACING;
        }
        // The logo over the credits, hidden until they come (the bird away until then too).
        const L = ENDING.LOGO, A = L.ARRIVAL, language = playerSettings.language;
        const at = Logo.place(language, x, L.TOP, L.BIRD_TOP);
        this.logo = new Logo(this, at.x, at.y, language, TITLE.LOGO,
            { delayMs: A.DELAY_MS, flightMs: A.FLIGHT_MS, from: { dx: A.FROM.DX, dy: A.FROM.DY }, liftPx: A.LIFT_PX });
        for (const part of this.logo.parts) part.setDepth(DEPTH.EFFECTS).setAlpha(0);
        const touch = touchControls();
        this.add.text(x, ENDING.HINT_Y, touch ? t.BACK_TOUCH : t.BACK, style(ENDING.SMALL_SIZE)).setOrigin(0.5, 0).setAlpha(0.8).setDepth(DEPTH.EFFECTS);
        // A tap anywhere does what Enter does (once the summary has been up a moment).
        if (touch) this.input.on(Phaser.Input.Events.POINTER_UP, () => this.leave());

        this.controls = new Input(this);
        music.start(this, AUDIO.ENDING_MUSIC);
    }

    update (_time: number, delta: number)
    {
        // Count from deltas: the scene clock's `now` is stale inside create() of a freshly started scene.
        this.shownMs += delta;
        const input = this.controls.read();
        music.handleKeys(input);
        if (!this.creditsShown && this.shownMs >= ENDING.SUMMARY_MS) this.showCredits();
        if (this.creditsShown) this.logo.update(this.shownMs - ENDING.SUMMARY_MS);
        if (input.confirmPressed || input.backPressed) this.leave();
    }

    /** Back to the title screen (not before the summary has been up a moment, and only once). */
    private leave (): void
    {
        if (this.leaving || this.shownMs < ENDING.INPUT_DELAY_MS) return;
        this.leaving = true;
        const camera = this.cameras.main;
        camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Title'));
        camera.fadeOut(ENDING.FADE_MS);
    }

    /** The summary fades out and the credits rise into its place. */
    private showCredits (): void
    {
        this.creditsShown = true;
        this.tweens.add({ targets: [...this.summary, this.title], alpha: 0, duration: ENDING.SWAP_MS });
        this.tweens.add({ targets: this.logo.parts, alpha: 1, duration: ENDING.SWAP_MS, delay: ENDING.SWAP_MS });
        this.tweens.add({ targets: this.credits, y: ENDING.CREDITS_Y, duration: ENDING.CREDITS_RISE_MS, ease: 'Cubic.easeOut' });
    }

    /** The logo for the test API: shown once the credits come (its alpha above 0). */
    get logoState (): LogoState
    {
        return this.logo.state;
    }

    /** The level's ground along the bottom: grass top, earth below (as on the title screen). */
    private createGround (tilesKey: string): void
    {
        const cols = GAME.WIDTH / TILE;
        const rows = Math.ceil(GAME.HEIGHT / TILE) - ENDING.GROUND_ROW;
        const { TOP, FILL } = TITLE.GROUND_TILES;
        const data = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_c, c) =>
            tileVariant(r === 0 ? TOP : FILL, c, ENDING.GROUND_ROW + r, GROUND_TILES.VARIANTS, GROUND_TILES.PLAIN_SHARE)));
        const map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
        const tileset = map.addTilesetImage(tilesKey, tilesKey, TILE, TILE, 0, 0, 1)!;
        map.createLayer(0, tileset, 0, ENDING.GROUND_ROW * TILE);
    }
}
