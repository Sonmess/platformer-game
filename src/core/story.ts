import type { LevelEntry } from './state';

/**
 * The story between levels (M12): which scene comes before a level, how its sentences play out, and where everything
 * of its animated shot is at a given moment. Pure, so it is unit-tested in Node; src/scenes/Story.ts draws it.
 */

/** The scene to show before `level`, or null. Only on the way in from the title ('new') or the results ('next'): never
 *  on a replay of the level or a retry after game over. */
export function storyBefore<T extends { before: number }> (level: number, entry: LevelEntry, scenes: readonly T[]): T | null
{
    if (entry !== 'new' && entry !== 'next') return null;
    return scenes.find(s => s.before === level) ?? null;
}

export interface StoryTiming
{
    typeCps: number;            // letters a second as a sentence types out
    holdMs: number;             // a typed sentence stays at least this long …
    readMsPerChar: number;      // … plus this per letter
}

/**
 * Plays a scene's sentences one by one: each types out letter by letter, stays long enough to be read (and at least
 * `minMs[i]`, the length of what the shot shows meanwhile), then the next one comes. `advance()` (Enter, a tap) shows
 * the whole sentence at once, or goes on to the next; `skip()` (Esc) ends it all. Time comes in from `update(deltaMs)`.
 */
export class StoryPlayer
{
    /** The sentence shown (index). */
    line = 0;
    /** How many letters of it are shown. */
    shown = 0;
    /** All sentences are over (played through or skipped). */
    done = false;
    /** It ended by `skip()`. */
    skipped = false;
    /** Time since the sentence came up (its part of the shot runs on this clock). */
    lineMs = 0;
    private typedMs = 0;        // time since the sentence started typing
    private heldMs = 0;         // time since it was fully shown

    constructor (private readonly lengths: readonly number[], private readonly timing: StoryTiming, private readonly minMs: readonly number[] = [])
    {
        if (lengths.length === 0) this.done = true;
    }

    /** The sentence is fully shown. */
    get typed (): boolean
    {
        return this.done || this.shown >= this.lengths[this.line];
    }

    /** How long a fully shown sentence of `length` letters stays before the next one. */
    holdFor (length: number): number
    {
        return this.timing.holdMs + length * this.timing.readMsPerChar;
    }

    update (deltaMs: number): void
    {
        if (this.done) return;
        this.lineMs += deltaMs;
        const length = this.lengths[this.line];
        if (!this.typed) {
            this.typedMs += deltaMs;
            this.shown = Math.min(length, Math.floor(this.typedMs * this.timing.typeCps / 1000));
            return;
        }
        this.heldMs += deltaMs;
        if (this.heldMs >= this.holdFor(length) && this.lineMs >= (this.minMs[this.line] ?? 0)) this.next();
    }

    /** Enter / a tap: the whole sentence at once, or (once it is all shown) the next one. */
    advance (): void
    {
        if (this.done) return;
        if (!this.typed) {
            this.shown = this.lengths[this.line];
            this.heldMs = 0;
        } else {
            this.next();
        }
    }

    /** Esc: the scene is over. */
    skip (): void
    {
        if (this.done) return;
        this.done = true;
        this.skipped = true;
    }

    private next (): void
    {
        if (this.line + 1 >= this.lengths.length) {
            this.done = true;
            return;
        }
        this.line++;
        this.shown = 0;
        this.lineMs = 0;
        this.typedMs = 0;
        this.heldMs = 0;
    }
}

// ── The shot: what is seen while each sentence is shown ──────────────────────────────────────────────────────────

/** Where an actor is at time `t` of a beat (screen px; y = its feet). Fields left out carry on from earlier keys. */
export interface Keyframe
{
    t: number;
    x: number;
    y: number;
    anim?: string;              // the animation from here on
    flip?: boolean;             // faces left from here on (the art faces right)
    hide?: boolean;             // not drawn from here on (false = shown again)
}

/** One sentence's part of a shot: the set it plays on, how long it runs, the actors' keys, sounds on cue. */
export interface BeatDef
{
    set: string;
    ms: number;
    dark?: readonly [number, number];                       // the stage darkens from → to over the beat (0..1)
    actors: Readonly<Record<string, readonly Keyframe[]>>;
    cues?: readonly { t: number; event: string }[];
}

export interface ActorPose
{
    x: number;
    y: number;
    anim: string | null;
    flip: boolean;
    visible: boolean;
}

/** An actor at time `t`: moving in straight lines from key to key, still before the first and after the last; not
 *  shown before its first key. */
export function actorAt (keys: readonly Keyframe[], t: number): ActorPose
{
    if (keys.length === 0 || t < keys[0].t) {
        const k = keys[0];
        return { x: k?.x ?? 0, y: k?.y ?? 0, anim: null, flip: false, visible: false };
    }
    let anim: string | null = null, flip = false, hide = false;
    let i = 0;
    for (; i < keys.length && keys[i].t <= t; i++) {
        const k = keys[i];
        if (k.anim !== undefined) anim = k.anim;
        if (k.flip !== undefined) flip = k.flip;
        if (k.hide !== undefined) hide = k.hide;
    }
    const a = keys[i - 1], b = keys[i];
    if (!b) return { x: a.x, y: a.y, anim, flip, visible: !hide };
    const f = (t - a.t) / (b.t - a.t);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, anim, flip, visible: !hide };
}

/** Everything of a beat at time `t` (clamped to the beat): each actor's pose, and how dark the stage is. */
export function shotAt (beat: BeatDef, t: number): { actors: Record<string, ActorPose>; dark: number }
{
    const time = Math.max(0, Math.min(beat.ms, t));
    const actors = Object.fromEntries(Object.entries(beat.actors).map(([name, keys]) => [name, actorAt(keys, time)]));
    const [from, to] = beat.dark ?? [0, 0];
    return { actors, dark: from + (to - from) * (beat.ms > 0 ? time / beat.ms : 1) };
}

/** The cues whose time came in (t0, t1]; a beat that has just begun passes t0 = -1, so a cue at 0 fires. */
export function cuesBetween (beat: BeatDef, t0: number, t1: number): string[]
{
    return (beat.cues ?? []).filter(c => c.t > t0 && c.t <= t1).map(c => c.event);
}
