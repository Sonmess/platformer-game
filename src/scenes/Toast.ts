import Phaser, { Scene } from 'phaser';
import { ASSETS, AUDIO, HUD, TOAST } from '../config/constants';
import { BADGE_IDS, isBadgeId, type BadgeId } from '../core/badges';
import { EV, events } from '../core/events';
import { state } from '../core/state';
import { playSfx } from '../systems/Audio';
import { onTap, type Tappable } from '../systems/tap';

/** What the popup is doing (test API). */
export type ToastPhase = 'in' | 'hold' | 'out';

/**
 * The badge popup (M18): a scene that runs over the others from the start (launched by Preload, like Touch). On
 * `badge:unlock` the badge joins a queue; one at a time slides in at the top left (under the meow bar) with the trill,
 * stays, and slides out; a tap on it closes it. It waits while the pause is open or a little scene plays (its dialogue
 * box), and on the title and the ending (their logo is there) until the next screen.
 */
export class Toast extends Scene
{
    /** Badges waiting their turn (test API). */
    readonly queue: BadgeId[] = [];
    /** The one shown now and what it is doing (test API). */
    shown: { id: BadgeId; phase: ToastPhase; lines: string[]; x: number; y: number; width: number; height: number } | null = null;
    private panel: Phaser.GameObjects.Container | null = null;
    private elapsed = 0;

    constructor ()
    {
        super('Toast');
    }

    create ()
    {
        events.on(EV.BADGE_UNLOCK, this.onUnlock, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => events.off(EV.BADGE_UNLOCK, this.onUnlock, this));
    }

    private onUnlock ({ id }: { id: unknown }): void
    {
        if (isBadgeId(id) && !this.queue.includes(id) && this.shown?.id !== id) this.queue.push(id);
    }

    /** Not over the logo, the pause or a little scene's dialogue. */
    private get mayShow (): boolean
    {
        return !state.inCutscene && !TOAST.WAIT_IN.some(key => this.scene.isActive(key));
    }

    update (_time: number, delta: number): void
    {
        if (!this.shown) {
            if (this.queue.length && this.mayShow) this.show(this.queue.shift()!);
            return;
        }
        this.elapsed += delta;
        const t = this.elapsed;
        const s = this.shown;
        if (t < TOAST.IN_MS) s.phase = 'in';
        else if (t < TOAST.IN_MS + TOAST.HOLD_MS) s.phase = 'hold';
        else if (t < TOAST.IN_MS + TOAST.HOLD_MS + TOAST.OUT_MS) s.phase = 'out';
        else return this.hide();
        // Slides in from the left edge and back out (by the scene's own clock: it never pauses).
        const k = s.phase === 'in' ? t / TOAST.IN_MS : s.phase === 'out' ? 1 - (t - TOAST.IN_MS - TOAST.HOLD_MS) / TOAST.OUT_MS : 1;
        const eased = Phaser.Math.Easing.Cubic.Out(Phaser.Math.Clamp(k, 0, 1));
        this.panel!.x = Math.round(-s.width - TOAST.X + eased * (s.width + 2 * TOAST.X));
        s.x = this.panel!.x;
    }

    private show (id: BadgeId): void
    {
        const T = TOAST;
        const text = (str: string, color: string) => this.add.text(0, 0, str, {
            fontFamily: HUD.FONT_FAMILY, fontSize: HUD.FONT_SIZE, color, stroke: HUD.TEXT_STROKE,
            strokeThickness: HUD.TEXT_STROKE_WIDTH, testString: HUD.TEXT_METRICS
        });
        const textX = T.PAD + T.ICON + T.GAP, column = T.MAX_W - textX - T.PAD;
        const head = text(T.TEXT.TOAST, T.HEAD_COLOR);
        const title = text(T.TEXT.LIST[id].title, HUD.TEXT_COLOR).setWordWrapWidth(column);
        const width = Math.min(T.MAX_W, textX + Math.ceil(Math.max(head.width, title.width)) + T.PAD);
        const lines = [head.text, ...title.getWrappedText().map(l => l.trimEnd())];
        head.setPosition(textX, T.TEXT_Y);
        title.setPosition(textX, T.TEXT_Y + T.LINE_H);
        const height = Math.max(T.ICON + 2 * T.PAD, Math.ceil(title.y + title.height + T.TEXT_Y));
        const box = this.add.rectangle(0, 0, width, height, T.FILL, T.ALPHA).setOrigin(0).setStrokeStyle(1, T.EDGE);
        const icon = this.add.image(T.PAD + T.ICON / 2, Math.round(height / 2), ASSETS.BADGES.key, BADGE_IDS.indexOf(id));
        this.panel = this.add.container(-width - T.X, T.Y, [box, icon, head, title]);
        onTap(this, box as unknown as Tappable, 'badge', () => this.close());
        this.shown = { id, phase: 'in', lines, x: this.panel.x, y: T.Y, width, height };
        this.elapsed = 0;
        playSfx(this, AUDIO.SFX.BADGE);
    }

    /** A tap: straight to sliding out (if not already). */
    close (): void
    {
        if (!this.shown || this.shown.phase === 'out') return;
        const into = this.shown.phase === 'in' ? 1 - this.elapsed / TOAST.IN_MS : 0;      // from where it is now
        this.elapsed = TOAST.IN_MS + TOAST.HOLD_MS + into * TOAST.OUT_MS;
    }

    private hide (): void
    {
        this.panel?.destroy();
        this.panel = null;
        this.shown = null;
    }
}
