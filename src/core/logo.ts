/**
 * The title's logo (2026-12-15): the cat and the blue bird sitting on the name come alive on a loop — the cat blinks
 * and flicks its tail, the bird blinks, hops and chirps. Each is a timeline of keys (ms into the cycle, a pose held
 * until the next key); pure, driven by the time the title has been shown, so it never depends on the frame rate.
 * Since 2026-12-18 the bird first flies onto the logo (`logoArrival()`), on the title and at the end of the game.
 */
import { BirdFlight } from './birdFlight';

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

/** The bird flying onto the logo (2026-12-18): it comes `delayMs` after the logo shows, flying `flightMs` in from `from` (px from its spot). */
export interface LogoArrival
{
    delayMs: number;
    flightMs: number;
    from: { dx: number; dy: number };
    liftPx: number;             // how far the flight curves up in its middle
}

/**
 * Where the logo's bird is `ms` after the logo showed: away (not yet come), arriving (`dx`, `dy` px from its spot, along
 * BirdFlight's curve: easing into the spot) or perched. `loopMs` = the time for `logoPose()`: the loops of the cat and the
 * bird start when it lands, so the chirp and the cat's answer keep together. `arrival` null = sitting there from the start.
 */
export function logoArrival (ms: number, arrival: LogoArrival | null): { phase: 'away' | 'arriving' | 'perched'; dx: number; dy: number; loopMs: number }
{
    if (!arrival) return { phase: 'perched', dx: 0, dy: 0, loopMs: ms };
    const { delayMs, flightMs, from, liftPx } = arrival;
    if (ms < delayMs) return { phase: 'away', dx: from.dx, dy: from.dy, loopMs: 0 };
    if (ms >= delayMs + flightMs) return { phase: 'perched', dx: 0, dy: 0, loopMs: ms - delayMs - flightMs };
    const flight = new BirdFlight({ x: 0, y: 0 }, { arriveMs: flightMs, leaveMs: flightMs, arriveFrom: from, leaveTo: from, liftPx }, false);
    flight.arrive();
    flight.update(ms - delayMs);
    return { phase: 'arriving', dx: flight.x, dy: flight.y, loopMs: 0 };
}
