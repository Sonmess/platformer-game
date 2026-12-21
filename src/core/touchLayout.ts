// Where the touch buttons sit (M19 step 2): pure, unit-tested in tests/unit/touchLayout.test.ts.
// The buttons are sized and placed in CSS px on the whole screen (the touch layer, black bars beside the game included),
// not in game px: a CSS px is nearly the same size on every phone (~0.16–0.18 mm), so a button is about as big under the
// thumb on a small phone as on a big one. The result is in game px (what the Touch scene and `touchKeys()` work in);
// in the bars it lies outside the game's 0..WIDTH × 0..HEIGHT.

import type { TouchButton, TouchLayout } from './touch';

/** The touch layer (CSS px) and where the game's canvas sits in it. */
export interface TouchScreen
{
    w: number;
    h: number;
    gameLeft: number;       // the canvas's top-left corner in the layer
    gameTop: number;
    scale: number;          // CSS px per game px
}

/** The layout in CSS px (and the pause button, which stays where it was, in game px). */
export interface TouchLayoutSpec
{
    /** From the layer's left / right edge and from its bottom edge to a button's drawn rim. */
    edge: { side: number; bottom: number };
    /** The cross: radius drawn, radius a landing finger takes it, dead centre. */
    dpad: { r: number; hitR: number; dead: number };
    jump: { r: number };
    /** Meow and claw: radius, the gap between their rims and the jump's, and where they sit round the jump (degrees, 0 =
     *  right, 90 = down). */
    small: { r: number; gap: number; meowAngle: number; clawAngle: number };
    /** The pause button in game px (under the lives, as since M9). */
    pause: { x: number; y: number; r: number };
    /** A button reacts this much beyond its drawn radius. */
    slop: number;
    /** The floating cross (M19 step 5b): its zone (the layer's left `zone` part of the width, below its top `top` part of
     *  the height), how far a finger slides before the centre follows, the dead centre (CSS px), the side-only angle (°),
     *  how near its resting centre a landing finger takes the cross as it is (CSS px). */
    float: { zone: number; top: number; follow: number; dead: number; sideHalf: number; reuse: number };
}

/** A point of the layer (CSS px) in game px. */
const toGame = (s: TouchScreen, x: number, y: number) => ({ x: (x - s.gameLeft) / s.scale, y: (y - s.gameTop) / s.scale });

/**
 * The buttons on this screen: the cross in the bottom-left corner of the whole screen, the jump in the bottom-right
 * corner, meow and claw round the jump; sizes in CSS px. In game px.
 */
export function touchLayout (spec: TouchLayoutSpec, screen: TouchScreen): TouchLayout
{
    const { edge, dpad, jump, small } = spec, k = 1 / screen.scale;
    const cross = toGame(screen, edge.side + dpad.r, screen.h - edge.bottom - dpad.r);
    const jx = screen.w - edge.side - jump.r, jy = screen.h - edge.bottom - jump.r;
    const around = (deg: number) => {
        const a = deg * Math.PI / 180, d = jump.r + small.gap + small.r;
        return { ...toGame(screen, jx + d * Math.cos(a), jy + d * Math.sin(a)), r: small.r * k };
    };
    const buttons: Record<TouchButton, { x: number; y: number; r: number }> = {
        jump: { ...toGame(screen, jx, jy), r: jump.r * k },
        meow: around(small.meowAngle),
        claw: around(small.clawAngle),
        pause: { ...spec.pause }
    };
    const F = spec.float, corner = toGame(screen, screen.w * F.zone, screen.h * F.top);
    return {
        dpad: { ...cross, r: dpad.r * k, hitR: dpad.hitR * k, dead: dpad.dead * k },
        buttons,
        slop: spec.slop,
        float: { maxX: corner.x, minY: corner.y, follow: F.follow * k, dead: F.dead * k, sideHalf: F.sideHalf, reuse: F.reuse * k }
    };
}

/** A layout (game px) in the layer's CSS px: for the test API and the tests (sizes under the thumb). */
export function layoutInCss (layout: TouchLayout, screen: TouchScreen): TouchLayout
{
    const s = screen.scale, at = (x: number, y: number) => ({ x: screen.gameLeft + x * s, y: screen.gameTop + y * s });
    const buttons = Object.fromEntries(Object.entries(layout.buttons).map(([n, b]) => [n, { ...at(b.x, b.y), r: b.r * s }])) as TouchLayout['buttons'];
    const d = layout.dpad, f = layout.float, corner = at(f.maxX, f.minY);
    return {
        dpad: { ...at(d.x, d.y), r: d.r * s, hitR: d.hitR * s, dead: d.dead * s }, buttons, slop: layout.slop,
        float: { maxX: corner.x, minY: corner.y, follow: f.follow * s, dead: f.dead * s, sideHalf: f.sideHalf, reuse: f.reuse * s }
    };
}

/** The game in a layer of w × h CSS px, as Phaser's FIT centres it (for tests and tools: a phone of that size). */
export function fitScreen (w: number, h: number, gameW: number, gameH: number): TouchScreen
{
    const scale = Math.min(w / gameW, h / gameH);
    return { w, h, gameLeft: (w - gameW * scale) / 2, gameTop: (h - gameH * scale) / 2, scale };
}
