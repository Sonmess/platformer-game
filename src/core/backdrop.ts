// The title screen's background (M8): the platform levels' backgrounds in turn, each shown for a while, the last part
// of each turn fading into the next one, and round again. Pure; unit-tested in tests/unit/backdrop.test.ts.

export interface BackdropMoment
{
    /** The background shown (index into the list). */
    current: number;
    /** The one fading in over it (the next in turn). */
    next: number;
    /** How far the next one has faded in (0 = not yet, eased; reaches 1 as the turn ends). */
    t: number;
}

/**
 * Which background shows at `ms` (from the start), with `count` backgrounds, each turn `showMs` long of which the last
 * `fadeMs` fade into the next one.
 */
export function backdropAt (ms: number, count: number, showMs: number, fadeMs: number): BackdropMoment
{
    if (count <= 1) return { current: 0, next: 0, t: 0 };
    const turn = Math.floor(Math.max(0, ms) / showMs);
    const within = Math.max(0, ms) - turn * showMs;
    const current = turn % count, next = (current + 1) % count;
    const k = Math.min(1, Math.max(0, (within - (showMs - fadeMs)) / fadeMs));
    return { current, next, t: k * k * (3 - 2 * k) };
}
