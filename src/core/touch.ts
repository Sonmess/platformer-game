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
}

/** A finger on the screen: where it is now, and whether it landed on the cross. */
export interface Finger
{
    x: number;
    y: number;
    onDpad: boolean;
}

/** Did a finger landing at (x, y) land on the cross? */
export function landsOnDpad (layout: TouchLayout, x: number, y: number): boolean
{
    return Math.hypot(x - layout.dpad.x, y - layout.dpad.y) <= layout.dpad.hitR;
}

/** The cross's directions for a finger at (dx, dy) from its centre: 8 ways, 45° each (a diagonal holds two keys). */
export function dpadKeys (dx: number, dy: number, dead: number): TouchKey[]
{
    if (Math.hypot(dx, dy) < dead) return [];
    const sector = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;     // 0 = right, 2 = down (y down)
    return [['right'], ['right', 'down'], ['down'], ['left', 'down'], ['left'], ['left', 'up'], ['up'], ['right', 'up']][sector] as TouchKey[];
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

/** Every key the fingers hold now: the cross for fingers that landed on it, the buttons under the others. */
export function touchKeys (layout: TouchLayout, fingers: readonly Finger[]): Set<TouchKey>
{
    const keys = new Set<TouchKey>();
    for (const f of fingers) {
        if (f.onDpad) for (const k of dpadKeys(f.x - layout.dpad.x, f.y - layout.dpad.y, layout.dpad.dead)) keys.add(k);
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

/** Keys a mode has no use for: nothing to climb or claw on the boat, no meow in the bear's run, no claw on the sled. */
export const TOUCH_UNUSED: Record<Exclude<TouchMode, 'scene'>, readonly TouchKey[]> = {
    level: [],
    boat: ['up', 'down', 'claw'],
    run: ['up', 'down', 'claw', 'meow'],
    sled: ['claw']
};

/** The keys held, as the mode uses them: unused ones dropped; on the sled (nothing to climb) the cross's up jumps. */
export function keysForMode (keys: ReadonlySet<TouchKey>, mode: TouchMode): Set<TouchKey>
{
    if (mode === 'scene') return new Set();
    const out = new Set([...keys].filter(k => !TOUCH_UNUSED[mode].includes(k)));
    if (mode === 'sled' && out.delete('up')) out.add('jump');
    return out;
}
