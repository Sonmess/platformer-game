/**
 * The title's logo (2026-12-15): the cat and the blue bird sitting on the name come alive on a loop — the cat blinks
 * and flicks its tail, the bird blinks, hops and chirps. Each is a timeline of keys (ms into the cycle, a pose held
 * until the next key); pure, driven by the time the title has been shown, so it never depends on the frame rate.
 */

/** [ms into the cycle, pose, dy in px (optional, the bird's hop)]; the first key at 0. */
export type LogoKey<P extends string> = readonly [number, P] | readonly [number, P, number];

/** The pose (and its dy) `ms` after the title was shown, the timeline repeating every `cycleMs`. */
export function logoPose<P extends string> (keys: readonly LogoKey<P>[], ms: number, cycleMs: number): { pose: P; dy: number }
{
    const t = ((ms % cycleMs) + cycleMs) % cycleMs;
    let key = keys[0];
    for (const k of keys) if (k[0] <= t) key = k;
    return { pose: key[1], dy: key[2] ?? 0 };
}
