import Phaser, { Scene } from 'phaser';
import { GAME, HUD, PAUSE, TAP } from '../config/constants';
import { Input } from '../systems/Input';
import { music } from '../systems/Music';
import { tapButton, touchControls } from '../systems/tap';

/**
 * Overlay launched by the level's scene (Game or River, passed as `level`), which pauses itself underneath (physics,
 * timers, tweens, animations and particles all stop with it). Esc/P resumes, Q leaves to the title screen; on a touch
 * screen two buttons do the same (and the touch pause button resumes too).
 */
export class Pause extends Scene
{
    private controls: Input;
    /** The paused scene underneath. */
    private level = 'Game';

    constructor ()
    {
        super('Pause');
    }

    init (data?: { level?: string })
    {
        this.level = data?.level ?? 'Game';
    }

    create ()
    {
        const cx = GAME.WIDTH / 2, cy = GAME.HEIGHT / 2;
        const style = (fontSize: string): Phaser.Types.GameObjects.Text.TextStyle => ({
            fontFamily: HUD.FONT_FAMILY, fontSize, color: HUD.TEXT_COLOR, align: 'center',
            stroke: HUD.TEXT_STROKE, strokeThickness: HUD.TEXT_STROKE_WIDTH, testString: HUD.TEXT_METRICS
        });
        this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, PAUSE.OVERLAY_COLOR, PAUSE.OVERLAY_ALPHA).setOrigin(0);
        this.add.text(cx, cy - PAUSE.LINE_SPACING, PAUSE.TEXT.TITLE, style(PAUSE.TITLE_SIZE)).setOrigin(0.5);
        if (touchControls()) {
            const t = PAUSE.TEXT, step = PAUSE.LINE_SPACING + TAP.BUTTON.GAP;
            tapButton(this, cx, cy + step, t.RESUME_BUTTON, 'resume', () => this.resume());
            tapButton(this, cx, cy + 2 * step + TAP.BUTTON.GAP, t.QUIT_BUTTON, 'quit', () => this.quit());
        } else {
            this.add.text(cx, cy + PAUSE.LINE_SPACING, [PAUSE.TEXT.RESUME, PAUSE.TEXT.QUIT, PAUSE.TEXT.MUSIC].join('\n'), style(PAUSE.LINE_SIZE))
                .setOrigin(0.5, 0);
        }

        this.controls = new Input(this);
        this.controls.reset();      // the Esc/P that opened the pause may still be held
        music.setDucked(true);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => music.setDucked(false));
    }

    update ()
    {
        const input = this.controls.read();
        music.handleKeys(input);
        if (input.pausePressed) this.resume();
        else if (input.quitPressed) this.quit();
    }

    private resume (): void
    {
        this.scene.resume(this.level);
        this.scene.resume('Hud');
        this.scene.stop();
    }

    private quit (): void
    {
        this.scene.stop('Hud');
        this.scene.stop(this.level);
        this.scene.start('Title');
    }
}
