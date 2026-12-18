import Phaser from 'phaser';
import { ANIM, ASSETS } from '../config/constants';
import { logoArrival, logoPose, type LogoArrival, type LogoKey } from '../core/logo';
import type { Language } from '../core/settings';

/** The logo's loops (TITLE.LOGO): the cat's and the bird's timelines and their cycle. */
export interface LogoLoops
{
    CYCLE_MS: number;
    CAT: readonly LogoKey<keyof typeof ASSETS.LOGO.CAT.frames>[];
    BIRD: readonly LogoKey<keyof typeof ASSETS.BIRD.FRAME>[];
}

/** What the test API shows of a logo: its texture, the box round it all (game px), shown, the poses, the bird's flight. */
export interface LogoState
{
    key: string; x: number; y: number; width: number; height: number; visible: boolean; cat: string; bird: string;
    birdPhase: 'away' | 'arriving' | 'perched';
}

/**
 * The game's logo (2026-12-15; shared by the Title and the Ending since 2026-12-18): the language's letters (ASSETS.LOGO,
 * tools/logo.mjs), the game's `bird` sitting on the first letter and the logo cat on the last ones, at the spots
 * logoArt.ts gives. `update(ms)` poses them for the time the logo has been shown (src/core/logo.ts): the bird flies in
 * first when an `arrival` is given, then both come alive on their loops.
 */
export class Logo
{
    readonly key: string;
    readonly image: Phaser.GameObjects.Image;
    readonly bird: Phaser.GameObjects.Sprite;
    readonly cat: Phaser.GameObjects.Sprite;
    birdPhase: 'away' | 'arriving' | 'perched' = 'perched';
    private readonly birdAt: { x: number; y: number };
    private shown = true;

    /**
     * Top-left `x`, `y` of the letters (`Logo.place()` finds them). The bird's feet are its frame's bottom row; the
     * cat's are row `feetY`, centred on its spot.
     */
    constructor (scene: Phaser.Scene, x: number, y: number, language: Language, private readonly loops: LogoLoops, private readonly arrival: LogoArrival | null = null)
    {
        const { LOGO } = ASSETS, art = LOGO.ART[language];
        this.key = LOGO[language].key;
        this.image = scene.add.image(x, y, this.key).setOrigin(0, 0);
        this.birdAt = { x: x + art.bird.x, y: y + art.bird.y - (ASSETS.BIRD.frameHeight - 1) };
        this.bird = scene.add.sprite(this.birdAt.x, this.birdAt.y, ASSETS.BIRD.key, ASSETS.BIRD.FRAME.sit).setOrigin(0, 0);
        this.cat = scene.add.sprite(x + art.cat.x - Math.floor(LOGO.CAT.frameWidth / 2), y + art.cat.y - LOGO.CAT.feetY, LOGO.CAT.key, LOGO.CAT.frames.sit)
            .setOrigin(0, 0);
        this.update(0);
    }

    /** Top-left of the language's letters centred on `centreX`, `top` px down, lower when the bird would reach over `birdTop`. */
    static place (language: Language, centreX: number, top: number, birdTop: number): { x: number; y: number }
    {
        const art = ASSETS.LOGO.ART[language];
        return { x: Math.round(centreX - art.width / 2), y: Math.max(top, birdTop + ASSETS.BIRD.frameHeight - 1 - art.bird.y) };
    }

    get parts (): (Phaser.GameObjects.Image | Phaser.GameObjects.Sprite)[]
    {
        return [this.image, this.bird, this.cat];
    }

    /** Poses the bird and the cat `ms` after the logo showed. */
    update (ms: number): void
    {
        const a = logoArrival(ms, this.arrival);
        this.birdPhase = a.phase;
        if (a.phase === 'arriving') {
            this.bird.setPosition(Math.round(this.birdAt.x + a.dx), Math.round(this.birdAt.y + a.dy));
            if (this.bird.anims.currentAnim?.key !== ANIM.BIRD_FLY || !this.bird.anims.isPlaying) this.bird.play(ANIM.BIRD_FLY);
        } else {
            if (this.bird.anims.isPlaying) this.bird.stop();
            const b = logoPose(this.loops.BIRD, a.loopMs, this.loops.CYCLE_MS);
            this.bird.setFrame(ASSETS.BIRD.FRAME[b.pose]).setPosition(this.birdAt.x, this.birdAt.y + b.dy);
        }
        this.bird.setVisible(this.shown && a.phase !== 'away');
        this.cat.setFrame(ASSETS.LOGO.CAT.frames[logoPose(this.loops.CAT, a.loopMs, this.loops.CYCLE_MS).pose]);
    }

    setVisible (shown: boolean): void
    {
        this.shown = shown;
        this.image.setVisible(shown);
        this.cat.setVisible(shown);
        this.bird.setVisible(shown && this.birdPhase !== 'away');
    }

    /** For the test API: the box round the letters, the cat and the bird (wherever it flies; game px), and the poses. */
    get state (): LogoState
    {
        const shown = this.parts.filter(o => o.visible);
        const boxes = (shown.length ? shown : [this.image]).map(o => o.getBounds());
        const left = Math.min(...boxes.map(r => r.left)), top = Math.min(...boxes.map(r => r.top));
        const right = Math.max(...boxes.map(r => r.right)), bottom = Math.max(...boxes.map(r => r.bottom));
        const poseOf = (frames: Record<string, number>, frame: number) => Object.keys(frames).find(k => frames[k] === frame) ?? '';
        return {
            key: this.key, x: left, y: top, width: right - left, height: bottom - top, visible: this.image.visible && this.image.alpha > 0,
            cat: poseOf(ASSETS.LOGO.CAT.frames, Number(this.cat.frame.name)), bird: poseOf(ASSETS.BIRD.FRAME, Number(this.bird.frame.name)),
            birdPhase: this.birdPhase
        };
    }
}
