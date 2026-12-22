import Phaser from 'phaser';
import { GAME } from '../config/constants';

/** Where the picture sits, in game px. */
export interface SharpImageBox { x: number; y: number; w: number; h: number }

/**
 * A photo shown in full detail over the game (2026-12-22, Luna on the About screen). The game draws in 480 × 270 and is
 * scaled up without smoothing, so a photo drawn in it turns to coarse pixels; this one is a plain HTML image laid over the
 * canvas at the given place, so the browser draws it in the screen's own pixels. It follows the canvas every frame
 * (resizes, turning the phone, and full screen, for which Phaser moves the canvas into another element: see TouchLayer),
 * never takes a tap, and goes away with its scene. The file is fetched the first time it is to be seen.
 */
export class SharpImage
{
    private readonly img = document.createElement('img');
    /** The file is here; until then whatever the scene draws in the picture's place shows. */
    private loaded = false;

    constructor (private readonly scene: Phaser.Scene, id: string, private readonly url: string, alt: string,
        private readonly box: SharpImageBox, private readonly wanted: () => boolean)
    {
        this.img.id = id;
        this.img.alt = alt;
        this.img.draggable = false;
        this.img.onload = () => { this.loaded = true; };
        Object.assign(this.img.style, { position: 'absolute', display: 'none', pointerEvents: 'none', imageRendering: 'auto', objectFit: 'cover' });
        scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.update, this);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.update, this);
            this.img.remove();
        });
    }

    private update (): void
    {
        const wanted = this.wanted();
        if (wanted && !this.img.src) this.img.src = this.url;
        if (!wanted || !this.loaded) { this.img.style.display = 'none'; return; }
        const canvas = this.scene.game.canvas, parent = canvas.parentElement ?? document.body;
        if (this.img.parentElement !== parent) {
            if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
            parent.appendChild(this.img);
        }
        const at = canvas.getBoundingClientRect(), home = parent.getBoundingClientRect(), k = at.width / GAME.WIDTH, b = this.box;
        Object.assign(this.img.style, {
            display: 'block', left: `${at.left - home.left + b.x * k}px`, top: `${at.top - home.top + b.y * k}px`,
            width: `${b.w * k}px`, height: `${b.h * k}px`
        });
    }
}
