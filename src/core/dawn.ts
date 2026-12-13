// The dawn of the last level (M7): pure helpers, unit-tested. The sky and the forest change with how far the camera has
// come through the level (`progress` 0 at the start … 1 at the end), not with time.

/** How far through the level the camera is, 0..1. */
export function levelProgress (scrollX: number, maxScroll: number): number
{
    if (maxScroll <= 0) return 0;
    return Math.min(1, Math.max(0, scrollX / maxScroll));
}

/** How high up the level the camera is, 0 at the bottom … 1 at the top (a tall level: the hill's first light, M15). */
export function heightProgress (scrollY: number, maxScrollY: number): number
{
    if (maxScrollY <= 0) return 0;
    return Math.min(1, Math.max(0, 1 - scrollY / maxScrollY));
}

/** Ease in and out (0..1 → 0..1). */
export function smoothstep (t: number): number
{
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
}

/**
 * A layer's opacity for `p` (0..1) of the way through the level when it fades over part of it (M16 step 8, the sled
 * ride's forest over its snow): 0 before `from`, 1 after `to`, eased between; `out` = the other way round.
 */
export function fadeAlpha (p: number, fade: { from: number; to: number; out?: boolean }): number
{
    const a = smoothstep((p - fade.from) / (fade.to - fade.from));
    return fade.out ? 1 - a : a;
}

/** A colour (0xRRGGBB) between `a` and `b`, `t` of the way. */
export function lerpColor (a: number, b: number, t: number): number
{
    const k = Math.min(1, Math.max(0, t));
    const ch = (shift: number) => Math.round(((a >> shift) & 0xff) + (((b >> shift) & 0xff) - ((a >> shift) & 0xff)) * k);
    return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Where the sun is (screen y of its centre): below the horizon until `start`, rising smoothly to `toY` at the end. */
export function sunY (progress: number, fromY: number, toY: number, start: number): number
{
    const t = smoothstep((progress - start) / (1 - start));
    return fromY + (toY - fromY) * t;
}
