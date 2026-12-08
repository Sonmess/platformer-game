import Phaser from 'phaser';
import { DEPTH, FIREFLY } from '../config/constants';
import { Firefly, FlightPath, type CatView, type Point } from '../core/firefly';
import type { Light } from '../core/light';

/**
 * The firefly of the deep woods (M14 step 4): draws `Firefly` (src/core/firefly.ts) over the dark and gives its light.
 * A little beetle with a glowing tail (tools/night.mjs) in a soft round glow, which grows while it flashes; dim while doused.
 */
export class FireflyEntity
{
    readonly logic: Firefly;
    private readonly gfx: Phaser.GameObjects.Graphics;
    private readonly sprite: Phaser.GameObjects.Sprite;
    private ms = 0;
    private lastX = 0;

    constructor (scene: Phaser.Scene, cat: CatView, paths: readonly Point[][])
    {
        this.logic = new Firefly(cat, paths.map(p => new FlightPath(p)), FIREFLY);
        this.gfx = scene.add.graphics().setDepth(DEPTH.NIGHT_GLOW);
        this.sprite = scene.add.sprite(0, 0, FIREFLY.LOOK.SPRITE.key, 0).setDepth(DEPTH.NIGHT_GLOW);
        this.lastX = this.logic.x;
        this.draw();
    }

    get light (): Light
    {
        return { x: this.logic.x, y: this.logic.y, radius: this.logic.radius };
    }

    /** Advances it and redraws; returns what `Firefly.update` returns. */
    update (deltaMs: number, cat: CatView): 'scout' | 'home' | 'relight' | null
    {
        this.ms += deltaMs;
        const event = this.logic.update(deltaMs, cat);
        this.draw();
        return event;
    }

    private draw (): void
    {
        const { SPRITE, GLOW, FLASH_GLOW, DARK_ALPHA } = FIREFLY.LOOK;
        const f = this.logic, x = Math.round(f.x), y = Math.round(f.y), share = f.lightShare;
        const swell = (f.radius / FIREFLY.LIGHT.RADIUS_PX - 1) / (FIREFLY.FLASH.SCALE - 1);     // 0..1 over a flash
        const glow = Math.round(GLOW.RADIUS + Math.max(0, swell) * (FLASH_GLOW - GLOW.RADIUS));
        this.gfx.clear();
        const fade = f.fade;
        this.sprite.setVisible(fade > 0);
        if (fade <= 0) return;
        if (share > 0) {
            this.gfx.fillStyle(GLOW.COLOR, GLOW.ALPHA * share * fade).fillCircle(x, y, glow)
                .fillStyle(GLOW.COLOR, GLOW.CORE_ALPHA * share * fade).fillCircle(x, y, Math.ceil(glow / 2));
        }
        // The beetle: facing the way it flies (its tail glows at the back), wings beating.
        if (!f.caught && Math.abs(f.x - this.lastX) > 0.05) this.sprite.setFlipX(f.x < this.lastX);
        this.lastX = f.x;
        this.sprite.setPosition(x, y).setFrame(Math.floor(this.ms / SPRITE.FLAP_MS) % 2).setAlpha((DARK_ALPHA + (1 - DARK_ALPHA) * share) * fade);
    }
}
