import Phaser from 'phaser';
import { ASSETS, SNORE } from '../config/constants';

/**
 * The fairy-tale "zZz" over a sleeping cat (M12): while `update()` gets a sleeper, a letter rises from its head every
 * `SNORE.EVERY_MS` (a small z, then a big Z), drifting forward and fading. Used by the story scenes and (step 5) by the
 * cat asleep at the start of level 1, and the owl asleep at its end.
 */
export class Snore
{
    private sinceMs: number = SNORE.EVERY_MS / 2;     // the first letter comes soon after falling asleep
    private big = false;
    private readonly letters = new Set<Phaser.GameObjects.Image>();

    /** `head` = where the letters start, from the sleeper's feet (facing right): the cat's head by default. */
    constructor (private readonly scene: Phaser.Scene, private readonly depth: number,
        private readonly head: { X: number; Y: number } = SNORE.HEAD) {}

    /** `sleeper` = where its feet are and which way it faces, or null while nobody sleeps. */
    update (deltaMs: number, sleeper: { x: number; y: number; flip: boolean } | null): void
    {
        if (!sleeper) {
            this.sinceMs = SNORE.EVERY_MS / 2;
            return;
        }
        this.sinceMs += deltaMs;
        if (this.sinceMs < SNORE.EVERY_MS) return;
        this.sinceMs = 0;
        const dir = sleeper.flip ? -1 : 1;
        const z = this.scene.add.image(Math.round(sleeper.x + dir * this.head.X), Math.round(sleeper.y + this.head.Y), ASSETS.ZZZ.key, this.big ? 1 : 0)
            .setDepth(this.depth);
        this.big = !this.big;
        this.letters.add(z);
        this.scene.tweens.add({
            targets: z,
            y: z.y - SNORE.RISE_PX,
            x: z.x + dir * SNORE.DRIFT_PX,
            alpha: { value: 0, ease: 'Quad.easeIn' },
            duration: SNORE.LIFE_MS,
            ease: 'Sine.easeOut',
            onComplete: () => { this.letters.delete(z); z.destroy(); }
        });
    }

    /** Letters in the air (for the test API). */
    get count (): number
    {
        return this.letters.size;
    }
}
