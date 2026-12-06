import Phaser from 'phaser';
import { DIALOGUE, HUD, SPEAKERS } from '../config/constants';

/**
 * The dialogue box of the little scenes inside a level (M12): across the top of the screen, the speaker's portrait in a
 * frame on the left, the line typing out beside it (sized for the whole line, so the rows never jump), ▸ blinking once
 * it is all shown. While the line types, the portrait's mouth opens and shuts. Fixed to the screen (scroll factor 0).
 */
export class DialogueBox
{
    /** The line shown (a key of texts().dialogue), or null when hidden. */
    key: string | null = null;
    who: string | null = null;
    private readonly root: Phaser.GameObjects.Container;
    private readonly portrait: Phaser.GameObjects.Image;
    private readonly text: Phaser.GameObjects.Text;
    private readonly next: Phaser.GameObjects.Graphics;
    private wrapped = '';
    private baseFrame = 0;
    private clockMs = 0;
    private readonly wraps = new Map<string, string>();

    /** `depth`: over everything of the scene (the run from the bear draws its vignette over every sprite). */
    constructor (private readonly scene: Phaser.Scene, depth: number = DIALOGUE.DEPTH)
    {
        const B = DIALOGUE.BOX, P = DIALOGUE.PORTRAIT, T = DIALOGUE.TEXT, N = DIALOGUE.NEXT;
        const box = scene.add.graphics();
        box.fillStyle(B.FILL, B.ALPHA).fillRect(B.X, B.Y, B.W, B.H);
        box.lineStyle(1, B.SHADOW).strokeRect(B.X - 0.5, B.Y - 0.5, B.W + 1, B.H + 1);
        box.lineStyle(1, B.EDGE).strokeRect(B.X + 0.5, B.Y + 0.5, B.W - 1, B.H - 1);
        const px = B.X + P.X, py = B.Y + (B.H - P.SIZE) / 2;
        box.fillStyle(P.BACK).fillRect(px, py, P.SIZE, P.SIZE);
        box.lineStyle(1, B.EDGE).strokeRect(px + 0.5, py + 0.5, P.SIZE - 1, P.SIZE - 1);
        this.portrait = scene.add.image(px + P.SIZE / 2, py + P.SIZE / 2, SPEAKERS.cat.portrait, 0);
        this.text = scene.add.text(B.X + T.X, B.Y + T.PAD_Y, '', {
            fontFamily: HUD.FONT_FAMILY, fontSize: T.SIZE, color: T.COLOR, wordWrap: { width: T.WIDTH }
        });
        // ▸ in the bottom-right corner: the line is all there (Enter goes on).
        const nx = B.X + B.W - N.DX, ny = B.Y + B.H - N.DY;
        this.next = scene.add.graphics().fillStyle(B.EDGE).fillTriangle(nx - N.W, ny - N.H / 2, nx - N.W, ny + N.H / 2, nx, ny);
        this.root = scene.add.container(0, 0, [box, this.portrait, this.text, this.next])
            .setScrollFactor(0, 0, true).setDepth(depth).setVisible(false).setAlpha(0);
    }

    /** The line as it is shown: wrapped into rows (a space at a row's end becomes the line break). */
    wrap (sentence: string): string
    {
        let w = this.wraps.get(sentence);
        if (w === undefined) {
            w = this.text.getWrappedText(sentence).map(row => row.trimEnd()).join('\n');
            this.wraps.set(sentence, w);
        }
        return w;
    }

    /** A new line: `who` (a key of SPEAKERS) says `sentence` with the face of `mood`. Fades in if the box was hidden. */
    show (key: string, who: string, mood: string, sentence: string): void
    {
        const speaker = SPEAKERS[who] ?? SPEAKERS.cat;
        this.key = key;
        this.who = who;
        this.baseFrame = speaker.moods[mood] ?? 0;
        this.portrait.setTexture(speaker.portrait, this.baseFrame);
        this.wrapped = this.wrap(sentence);
        // Centred top to bottom in the box (one row or two).
        const B = DIALOGUE.BOX;
        this.text.setText(this.wrapped);
        this.text.setY(B.Y + Math.round((B.H - this.text.height) / 2));
        this.text.setText('');
        this.clockMs = 0;
        this.next.setVisible(false);
        if (!this.root.visible || this.root.alpha < 1) {
            this.scene.tweens.killTweensOf(this.root);
            this.root.setVisible(true);
            this.scene.tweens.add({ targets: this.root, alpha: 1, duration: DIALOGUE.FADE_MS });
        }
    }

    /** Every frame while shown: `shown` letters typed so far; `typed` = the whole line is there. */
    update (deltaMs: number, shown: number, typed: boolean): void
    {
        if (!this.key) return;
        this.clockMs += deltaMs;
        this.text.setText(this.wrapped.slice(0, shown));
        const talking = !typed && Math.floor(this.clockMs / DIALOGUE.MOUTH_MS) % 2 === 0;
        this.portrait.setFrame(this.baseFrame + (talking ? 1 : 0));
        this.next.setVisible(typed && Math.floor(this.clockMs / DIALOGUE.NEXT.BLINK_MS) % 2 === 0);
    }

    hide (): void
    {
        if (!this.key) return;
        this.key = null;
        this.who = null;
        this.scene.tweens.killTweensOf(this.root);
        this.scene.tweens.add({ targets: this.root, alpha: 0, duration: DIALOGUE.FADE_MS, onComplete: () => this.root.setVisible(false) });
    }

    /** The portrait's frame now (for the test API). */
    get frame (): number
    {
        return Number(this.portrait.frame.name);
    }

    get nextShown (): boolean
    {
        return this.next.visible;
    }
}
