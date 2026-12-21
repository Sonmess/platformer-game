import type Phaser from 'phaser';
import { GAME } from '../config/constants';
import type { TouchScreen } from '../core/touchLayout';

/** A finger on the screen (or the mouse with its button down), in game px: now and where it came down. Outside the
 *  game's 0..WIDTH × 0..HEIGHT when it is in the black bars beside (or above and below) the game. */
export interface LayerPointer
{
    id: number;
    x: number;
    y: number;
    downX: number;
    downY: number;
}

/** Where the game's canvas sits in the layer, and the layer's size (CSS px), with the screen's pixel ratio. */
interface Geometry
{
    w: number; h: number;           // the layer (= the game's parent element)
    left: number; top: number;      // the game canvas's top-left corner in the layer
    scale: number;                  // CSS px per game px
    dpr: number;
}

/**
 * The touch controls' own layer (M19 step 1): a see-through canvas over the whole of the game's parent element, the
 * black bars beside a 16:9 game included, so the buttons can sit there. It never takes a touch itself (pointer-events:
 * none): it watches the fingers on the whole window, so the game's canvas below still gets its taps (menus, "Preskočiť").
 * It sits next to the game's canvas, in the same element, and follows the canvas when Phaser moves it: for full screen
 * Phaser puts the canvas into a new element and makes only that one full screen (on a phone the first tap on the title
 * does it), so a layer left behind would not be seen (the buttons still worked, unseen: found on a Galaxy S24, 2026-12-21).
 * Positions are kept in game px (the Touch scene's layout and its tests use them); this class only converts.
 */
export class TouchLayer
{
    readonly canvas: HTMLCanvasElement;
    private readonly ctx: CanvasRenderingContext2D;
    /** Fingers held now, by pointer id, in client (CSS) px. */
    private readonly held = new Map<number, { x: number; y: number; downX: number; downY: number }>();
    /** Where fingers came down since the last `takeDowns()`, client px: a quick tap still counts for one frame. */
    private readonly downs: { x: number; y: number }[] = [];
    private geometry: Geometry = { w: 0, h: 0, left: 0, top: 0, scale: 1, dpr: 1 };
    private readonly listeners: [string, (e: PointerEvent) => void][];

    constructor (private readonly game: Phaser.Game)
    {
        this.canvas = document.createElement('canvas');
        this.canvas.id = 'touch-layer';
        Object.assign(this.canvas.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '1' });
        this.follow();
        this.ctx = this.canvas.getContext('2d')!;
        const down = (e: PointerEvent) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            this.held.set(e.pointerId, { x: e.clientX, y: e.clientY, downX: e.clientX, downY: e.clientY });
            this.downs.push({ x: e.clientX, y: e.clientY });
        };
        const move = (e: PointerEvent) => {
            const p = this.held.get(e.pointerId);
            if (p) { p.x = e.clientX; p.y = e.clientY; }
        };
        const up = (e: PointerEvent) => { this.held.delete(e.pointerId); };
        this.listeners = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]];
        for (const [type, fn] of this.listeners) window.addEventListener(type, fn as EventListener, { passive: true });
        window.addEventListener('blur', this.lift);
    }

    /** Every finger lifted (the window lost focus: no pointerup will come). */
    private readonly lift = () => this.held.clear();

    destroy (): void
    {
        for (const [type, fn] of this.listeners) window.removeEventListener(type, fn as EventListener);
        window.removeEventListener('blur', this.lift);
        this.canvas.remove();
    }

    /** The element the game's canvas is in now (the page's, or Phaser's full-screen one). */
    private get parent (): HTMLElement
    {
        return this.game.canvas.parentElement ?? document.body;
    }

    /** Moves the layer next to the game's canvas if Phaser moved the canvas (full screen on and off); true if it moved. */
    private follow (): boolean
    {
        const parent = this.parent;
        if (this.canvas.parentElement === parent) return false;
        if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
        parent.appendChild(this.canvas);                // after the game's canvas (specs find that one as the first canvas)
        return true;
    }

    /** Where the layer is now: next to the game's canvas (test API). */
    get besideGame (): boolean
    {
        return this.canvas.parentElement === this.game.canvas.parentElement;
    }

    /** Follows the game's canvas, measures the layer and the canvas in it; true when anything changed since the last call
     *  (redraw). */
    measure (): boolean
    {
        const moved = this.follow();
        const box = this.parent.getBoundingClientRect(), game = this.game.canvas.getBoundingClientRect();
        const g: Geometry = {
            w: box.width, h: box.height, left: game.left - box.left, top: game.top - box.top,
            scale: game.width / GAME.WIDTH || 1, dpr: window.devicePixelRatio || 1
        };
        const o = this.geometry;
        const changed = moved || g.w !== o.w || g.h !== o.h || g.left !== o.left || g.top !== o.top || g.scale !== o.scale || g.dpr !== o.dpr;
        this.geometry = g;
        return changed;
    }

    /** The layer and where the game sits in it, as measured last (CSS px): what the buttons' layout is made for. */
    screen (): TouchScreen
    {
        const g = this.geometry;
        return { w: g.w, h: g.h, gameLeft: g.left, gameTop: g.top, scale: g.scale };
    }

    /** A client (CSS) point in game px. */
    private toGame (x: number, y: number): { x: number; y: number }
    {
        const r = this.game.canvas.getBoundingClientRect(), s = r.width / GAME.WIDTH || 1;
        return { x: (x - r.left) / s, y: (y - r.top) / s };
    }

    /** The fingers held now, in game px. */
    pointers (): LayerPointer[]
    {
        return [...this.held].map(([id, p]) => {
            const now = this.toGame(p.x, p.y), down = this.toGame(p.downX, p.downY);
            return { id, x: now.x, y: now.y, downX: down.x, downY: down.y };
        });
    }

    /** Where fingers came down since the last call, in game px (and forgets them). */
    takeDowns (): { x: number; y: number }[]
    {
        return this.downs.splice(0).map(d => this.toGame(d.x, d.y));
    }

    /** Forgets the taps waiting (they were on another screen). */
    clearDowns (): void
    {
        this.downs.length = 0;
    }

    /** The layer's top-left and bottom-right corners in game px (the whole screen the controls may use). */
    bounds (): { left: number; top: number; right: number; bottom: number }
    {
        const g = this.geometry;
        return { left: -g.left / g.scale, top: -g.top / g.scale, right: (g.w - g.left) / g.scale, bottom: (g.h - g.top) / g.scale };
    }

    /** A cleared layer, sized to the screen's pixels, to draw on in game px. */
    begin (): CanvasRenderingContext2D
    {
        const g = this.geometry, c = this.canvas, ctx = this.ctx;
        const w = Math.round(g.w * g.dpr), h = Math.round(g.h * g.dpr);
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, c.width, c.height);
        const k = g.scale * g.dpr;
        ctx.setTransform(k, 0, 0, k, g.left * g.dpr, g.top * g.dpr);
        ctx.imageSmoothingEnabled = false;
        return ctx;
    }

    /** Nothing shown. */
    clear (): void
    {
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
}
