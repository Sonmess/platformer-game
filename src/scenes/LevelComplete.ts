import Phaser, { Scene } from 'phaser';
import { GAME, HUD, LEVELS, RESULTS } from '../config/constants';
import { formatTime } from '../core/format';
import { state, type LevelEntry } from '../core/state';
import { Input } from '../systems/Input';
import { music } from '../systems/Music';
import { keepOnScreen, tapButton, touchControls } from '../systems/tap';
import { startLevel } from './Story';

/**
 * Results of the finished level. Enter = the next level (lives and points carry over); after the last level the final
 * screen, where Enter starts a new game. R = this level again (as it started), Esc = the title. Jump keys do nothing.
 * On a touch screen three buttons do the same.
 */
export class LevelComplete extends Scene
{
    private controls: Input;
    private shownMs = 0;
    private leaving = false;
    lines: string[] = [];
    /** The last level was finished (the final screen). */
    final = false;

    constructor ()
    {
        super('LevelComplete');
    }

    init ()
    {
        this.leaving = false;
    }

    create ()
    {
        this.cameras.main.setBackgroundColor(RESULTS.OVERLAY_COLOR).resetFX();     // no fade left over from leaving last time
        this.final = state.level >= LEVELS.length;
        const cx = GAME.WIDTH / 2;
        const style = (fontSize: string): Phaser.Types.GameObjects.Text.TextStyle => ({
            fontFamily: HUD.FONT_FAMILY, fontSize, color: HUD.TEXT_COLOR,
            stroke: HUD.TEXT_STROKE, strokeThickness: HUD.TEXT_STROKE_WIDTH, align: 'center',
            testString: HUD.TEXT_METRICS
        });

        const t = RESULTS.TEXT;
        this.lines = [
            `${t.COINS}: ${state.points}/${state.pointsTotal}`,     // feather points out of the level's total
            ...(state.treasuresTotal > 0 ? [`${t.TREASURE}: ${state.treasures}/${state.treasuresTotal}`] : []),
            `${t.TOTAL}: ${state.totalPoints}`,                     // the whole run so far
            `${t.LIVES}: ${state.endless ? HUD.LIVES_ENDLESS : state.lives}`,       // story: endless (2026-12-23)
            `${t.TIME}: ${formatTime(state.timeMs)}`
        ];

        this.add.text(cx, RESULTS.TITLE_Y, this.final ? t.FINAL_TITLE : t.TITLE, style(RESULTS.TITLE_SIZE)).setOrigin(0.5);
        let y = RESULTS.LINES_Y;
        for (const line of this.lines) {
            this.add.text(cx, y, line, style(RESULTS.LINE_SIZE)).setOrigin(0.5);
            y += RESULTS.LINE_SPACING;
        }
        if (touchControls()) {
            // Two buttons toward the thumbs (M19 step 5): the same level again on the left, on on the right. No "title":
            // pressed by mistake it ended the run (the pause in the next level leads there; Esc still does here).
            const by = y + RESULTS.HINT_GAP, dx = RESULTS.BUTTONS_DX;
            const ready = () => !this.leaving && this.shownMs >= RESULTS.INPUT_DELAY_MS;
            keepOnScreen(tapButton(this, cx - dx, by, t.REPLAY_BUTTON, 'replay', () => { if (ready()) this.play(state.level, 'replay'); }), RESULTS.BUTTONS_MARGIN);
            keepOnScreen(tapButton(this, cx + dx, by, this.final ? t.NEW_GAME_BUTTON : t.NEXT_BUTTON, 'next', () => { if (ready()) this.next(); }, 0, true), RESULTS.BUTTONS_MARGIN);
        } else {
            this.add.text(cx, y + RESULTS.HINT_GAP - RESULTS.LINE_SPACING / 2, `${this.final ? t.NEW_GAME : t.NEXT}\n${t.BACK}`, style(RESULTS.HINT_SIZE))
                .setOrigin(0.5, 0).setAlpha(0.8);
        }

        this.controls = new Input(this);
        // Count from deltas: the scene clock's `now` is stale inside create() of a freshly started scene.
        this.shownMs = 0;
    }

    update (_time: number, delta: number)
    {
        this.shownMs += delta;
        const input = this.controls.read();
        music.handleKeys(input);
        if (this.leaving || this.shownMs < RESULTS.INPUT_DELAY_MS) return;
        if (input.replayPressed) this.play(state.level, 'replay');          // R is a confirm key too: check it first
        else if (input.confirmPressed) this.next();
        else if (input.backPressed) this.scene.start('Title');
    }

    /** On to the next level (after the last one: the game from the start). */
    private next (): void
    {
        this.play(this.final ? 1 : state.level + 1, this.final ? 'new' : 'next');
    }

    /** Fades out, then starts `level`. */
    private play (level: number, entry: LevelEntry): void
    {
        this.leaving = true;
        const camera = this.cameras.main;
        camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => startLevel(this, level, entry));
        camera.fadeOut(RESULTS.FADE_MS);
    }
}
