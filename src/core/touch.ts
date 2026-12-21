// Touch controls (M9): which on-screen buttons the fingers hold. Pure; unit-tested in tests/unit/touch.test.ts.
// Positions are in game pixels (the 480 × 270 view), y down.

export type TouchKey = 'left' | 'right' | 'up' | 'down' | 'jump' | 'meow' | 'claw' | 'pause';
export type TouchButton = 'jump' | 'meow' | 'claw' | 'pause';

export interface TouchLayout
{
    /** The cross on the left: its centre and radius; a finger that lands within `hitR` steers it (and keeps steering
     * while it slides, even off it); nearer than `dead` to the centre it does nothing. */
    dpad: { x: number; y: number; r: number; hitR: number; dead: number };
    buttons: Record<TouchButton, { x: number; y: number; r: number }>;
    /** A button reacts this much beyond its drawn radius (fingers are not precise). */
    slop: number;
    /**
     * The floating cross (M19 step 5b, `playerSettings.dpad` 'float'): a finger landing left of `maxX` and below `minY`
     * (not on a button) puts the cross's centre where it landed; when it slides farther than `follow` from the centre,
     * the centre is drawn after it. Nearer than `dead` it does nothing; within `sideHalf` degrees of level it is only
     * left or right (wider than the fixed cross's 22.5°, so a thumb running sideways does not crouch).
     * Since the S24 playtest (2026-12-21) the cross stays where it was last used: a finger landing within `reuse` of
     * that centre takes the cross as it is (as on a fixed cross: landing on its right side runs right at once).
     */
    float: { maxX: number; minY: number; follow: number; dead: number; sideHalf: number; reuse: number };
}

/** A finger on the screen: where it is now, and whether it landed on the cross (on the floating one: its centre). */
export interface Finger
{
    x: number;
    y: number;
    onDpad: boolean;
    /** The floating cross's centre for this finger (M19 step 5b); without it the fixed cross's. */
    anchor?: { x: number; y: number };
}

/** Did a finger landing at (x, y) land on the cross? */
export function landsOnDpad (layout: TouchLayout, x: number, y: number): boolean
{
    return Math.hypot(x - layout.dpad.x, y - layout.dpad.y) <= layout.dpad.hitR;
}

/**
 * The cross's directions for a finger at (dx, dy) from its centre: 8 ways (a diagonal holds two keys). Within `sideHalf`
 * degrees of level only left or right, within 22.5° of upright only up or down, diagonals between (by default 45° each).
 */
export function dpadKeys (dx: number, dy: number, dead: number, sideHalf = 22.5): TouchKey[]
{
    if (Math.hypot(dx, dy) < dead) return [];
    const fromLevel = Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI;       // 0 = level, 90 = upright
    const side: TouchKey = dx >= 0 ? 'right' : 'left', upright: TouchKey = dy > 0 ? 'down' : 'up';    // y down
    if (fromLevel < sideHalf) return [side];
    if (fromLevel > 90 - 22.5) return [upright];
    return [side, upright];
}

/** Does a finger landing at (x, y) take the floating cross (in its zone on the left, not on a button)? */
export const landsInFloat = (layout: TouchLayout, x: number, y: number): boolean =>
    x <= layout.float.maxX && y >= layout.float.minY && buttonAt(layout, x, y) === null;

/**
 * Where the floating cross's centre is for a finger landing at (x, y): the cross where it rests (last used, or in the
 * corner) if the finger lands within `reuse` of it; else where the finger lands, if that is in the zone; else null (the
 * finger is not on the cross).
 */
export function floatLanding (layout: TouchLayout, rest: { x: number; y: number }, x: number, y: number): { x: number; y: number } | null
{
    if (Math.hypot(x - rest.x, y - rest.y) <= layout.float.reuse) return rest;
    return landsInFloat(layout, x, y) ? { x, y } : null;
}

/** The floating cross's centre for a finger now at (x, y): drawn after it when it is farther than `follow`. */
export function followAnchor (anchor: { x: number; y: number }, x: number, y: number, follow: number): { x: number; y: number }
{
    const dx = x - anchor.x, dy = y - anchor.y, d = Math.hypot(dx, dy);
    if (d <= follow) return anchor;
    const k = (d - follow) / d;
    return { x: anchor.x + dx * k, y: anchor.y + dy * k };
}

/** The button under (x, y), the nearest one if two reach (each reacts within its radius × slop); null for none. */
export function buttonAt (layout: TouchLayout, x: number, y: number): TouchButton | null
{
    let best: TouchButton | null = null, bestD = Infinity;
    for (const [name, b] of Object.entries(layout.buttons) as [TouchButton, { x: number; y: number; r: number }][]) {
        const d = Math.hypot(x - b.x, y - b.y);
        if (d <= b.r * layout.slop && d / b.r < bestD) { best = name; bestD = d / b.r; }
    }
    return best;
}

/** Every key the fingers hold now: the cross for fingers that landed on it (or on the floating one), the buttons under the others. */
export function touchKeys (layout: TouchLayout, fingers: readonly Finger[]): Set<TouchKey>
{
    const keys = new Set<TouchKey>();
    for (const f of fingers) {
        if (f.anchor) for (const k of dpadKeys(f.x - f.anchor.x, f.y - f.anchor.y, layout.float.dead, layout.float.sideHalf)) keys.add(k);
        else if (f.onDpad) for (const k of dpadKeys(f.x - layout.dpad.x, f.y - layout.dpad.y, layout.dpad.dead)) keys.add(k);
        else {
            const b = buttonAt(layout, f.x, f.y);
            if (b) keys.add(b);
        }
    }
    return keys;
}

/** A touch screen (a phone or tablet)? `maxTouchPoints` from the navigator, `touchEvents` = 'ontouchstart' exists. */
export const isTouchDevice = (env: { maxTouchPoints: number; touchEvents: boolean }): boolean =>
    env.maxTouchPoints > 0 || env.touchEvents;

/** What the on-screen controls are for (M9; M13 'run', M16 'sled'): a platform level, the boat, the bear's run, the sled
 *  ride, or a little scene (only "Preskočiť"). */
export type TouchMode = 'level' | 'boat' | 'run' | 'sled' | 'scene';

/** Keys a mode has no use for: nothing to climb or claw on the boat or in the bear's run, no claw on the sled. */
export const TOUCH_UNUSED: Record<Exclude<TouchMode, 'scene'>, readonly TouchKey[]> = {
    level: [],
    boat: ['up', 'down', 'claw'],
    run: ['up', 'down', 'claw'],
    sled: ['claw']
};

/** The buttons that give a short buzz when pressed (M19): not the cross, which a thumb rests on. */
export const BUZZ_KEYS: readonly TouchKey[] = ['jump', 'meow', 'claw', 'pause'];

/**
 * The buzzing buttons held now: `held` = the keys the fingers hold (before `keysForMode`, so the sled's cross-up, which
 * jumps, does not count as the jump button), without those the mode has no use for.
 */
export function buzzButtons (held: ReadonlySet<TouchKey>, mode: TouchMode): Set<TouchKey>
{
    if (mode === 'scene') return new Set();
    return new Set([...held].filter(k => BUZZ_KEYS.includes(k) && !TOUCH_UNUSED[mode].includes(k)));
}

/** Was a buzzing button pressed since the last frame (held now, not before)? */
export const newlyPressed = (before: ReadonlySet<TouchKey>, now: ReadonlySet<TouchKey>): boolean =>
    [...now].some(k => !before.has(k));

/** The keys held, as the mode uses them: unused ones dropped; on the sled (nothing to climb) the cross's up jumps. */
export function keysForMode (keys: ReadonlySet<TouchKey>, mode: TouchMode): Set<TouchKey>
{
    if (mode === 'scene') return new Set();
    const out = new Set([...keys].filter(k => !TOUCH_UNUSED[mode].includes(k)));
    if (mode === 'sled' && out.delete('up')) out.add('jump');
    return out;
}
