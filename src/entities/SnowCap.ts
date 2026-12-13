import Phaser from 'phaser';
import { DEPTH, SLED_ART, SNOW_CAP, sledArtKey } from '../config/constants';
import { EV, events } from '../core/events';
import { SnowCap as SnowCapLife, type SnowBox, type SnowCapPhase } from '../core/snowcap';

/**
 * A cap of snow on a spruce branch over the sled track (M16 step 6; a Tiled point `snow-cap` = the bottom of the snow,
 * where the branch is). Drawn (step 8, SLED_ART.CAP): a bough of a tall spruce behind the track, the lump of snow on it
 * falling, the pile on the track.
 * The logic is `SnowCap` in src/core/snowcap.ts; Game sets it off, asks `hits()` with the sled's box and resets it on a
 * respawn.
 */
export class SnowCapEntity
{
    readonly life: SnowCapLife;
    private readonly tree: Phaser.GameObjects.Image;
    private readonly branch: Phaser.GameObjects.Image;
    private readonly snow: Phaser.GameObjects.Image;
    private readonly pile: Phaser.GameObjects.Image;

    constructor (scene: Phaser.Scene, x: number, y: number, fallPx: number)
    {
        const L = SNOW_CAP.LOOK;
        this.life = new SnowCapLife(SNOW_CAP, x, y, fallPx);
        const A = SLED_ART.CAP;
        this.tree = scene.add.image(x + A.TREE_DX, y + fallPx, sledArtKey(A.TREE)).setOrigin(0.5, 1).setDepth(DEPTH.TREASURE);
        this.branch = scene.add.image(x, y - L.TWIG_ROW, sledArtKey(A.BOUGH)).setOrigin(0.5, 0).setDepth(DEPTH.PLATFORMS);
        this.snow = scene.add.image(x, y, sledArtKey(A.LUMP)).setOrigin(0.5, 1).setDepth(DEPTH.PLATFORMS);
        this.pile = scene.add.image(x, y + fallPx, sledArtKey(A.PILE)).setOrigin(0.5, 1).setDepth(DEPTH.PLATFORMS).setVisible(false);
        this.draw();
    }

    get phase (): SnowCapPhase
    {
        return this.life.phase;
    }

    /**
     * One frame: the sled's front and speed may set it off; then its timeline runs on (events for each phase entered).
     * Returns whether its snow hits `sled` now (it then bursts on the cat); `canHit` false (the cat blinks): it falls
     * through.
     */
    update (dtS: number, sled: SnowBox, vx: number, ax: number, canHit: boolean): boolean
    {
        const life = this.life, front = sled.right;
        if (life.triggers(front, vx, ax)) {
            life.trigger();
            events.emit(EV.SNOWCAP_SHAKE, { x: life.x, y: life.y });
        }
        for (const p of life.update(dtS)) this.tell(p);
        const hit = canHit && life.hits(sled);
        if (hit) {
            life.burstOn();
            for (const p of life.update(0)) this.tell(p);
        }
        this.draw();
        return hit;
    }

    /** Hanging again (the cat respawned). */
    reset (): void
    {
        this.life.reset();
        this.draw();
    }

    destroy (): void
    {
        this.tree.destroy();
        this.branch.destroy();
        this.snow.destroy();
        this.pile.destroy();
    }

    private tell (p: SnowCapPhase): void
    {
        const { x, y } = this.life;
        if (p === 'falling') events.emit(EV.SNOWCAP_DROP, { x, y });
        if (p === 'pile') events.emit(EV.SNOWCAP_LAND, { x, y: y + this.life.fallPx });
    }

    private draw (): void
    {
        const life = this.life, L = SNOW_CAP.LOOK;
        const shake = life.phase === 'shaking' ? (Math.floor(life.t * 1000 / L.SHAKE_STEP_MS) % 2 === 0 ? L.SHAKE_PX : -L.SHAKE_PX) : 0;
        this.branch.setX(life.x + shake);
        const up = life.phase === 'hanging' || life.phase === 'shaking' || life.phase === 'falling';
        this.snow.setVisible(up).setPosition(life.x + shake, Math.round(life.y + life.dropPx));
        this.pile.setVisible(life.phase === 'pile');
    }
}
