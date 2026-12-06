import type { LevelEntry } from './state';
import { StoryPlayer, type StoryTiming } from './story';

/**
 * A little scene inside a level (M12 step 4): the game takes the cat over for a moment — it sleeps, walks, jumps, says
 * something in the dialogue box — and then hands the controls back. Pure, so it is unit-tested in Node; Game feeds the cat the
 * "keys" `update()` returns and does each step's side effect (pose, camera, dialogue line, prop cue) once, when it starts.
 */

/** One step of a script. The cat's x are level px (its centre). */
export type CutStep =
    | { do: 'wait'; ms: number }
    | { do: 'pose'; anim: string | null; ms?: number }     // the cat shows this animation from now on (null = its own); then waits `ms`
    | { do: 'face'; dir: 1 | -1 }
    | { do: 'walk'; x: number; run?: number }               // walks to `x` (at most `maxWalkMs`), `run` × as fast
    | { do: 'jump'; x?: number }                            // jumps (towards `x`, if given) and waits until it lands
    | { do: 'place'; x: number }                            // the cat is put at `x`, on the ground there (out of a cave, in a boat)
    | { do: 'say'; text: string; who?: string; mood?: string }  // a line in the dialogue box (`text` = a key of texts().dialogue;
                                                            // `who` = a key of SPEAKERS, the cat by default; `mood` = its face); waits until read
    | { do: 'camera'; dx: number; ms: number }              // the view glides to the cat + `dx` over `ms` and stays there until the end
    | { do: 'slide'; ms: number }                           // down the level's slide (top to lip) in `ms`, faster and faster; then off
                                                            // the lip, and the step lasts until the cat lands (at most `maxJumpMs` more)
    | { do: 'move'; x: number; z: number; ms: number }      // the run from the bear (M13 step 8): the cat glides to (x across, z
                                                            // along the tunnel) over `ms`, from where it is (`moveAt`); the platform levels just wait
    | { do: 'cue'; cue: string };                           // a prop's cue (`cutscene:cue`), e.g. the owl takes off

/**
 * A step as a script in CUTSCENES writes it: a walk or jump may go to a named place of the level instead of an x (e.g.
 * 'goal' = the goal's centre); `resolvePlaces()` turns them into x before the scene plays.
 */
export type ScriptStep =
    | Exclude<CutStep, { do: 'walk' } | { do: 'jump' } | { do: 'place' }>
    | { do: 'walk'; x: number | string; run?: number }
    | { do: 'jump'; x?: number | string }
    | { do: 'place'; x: number | string };

/** The script's steps with every named place replaced by its x (an unknown place is a mistake in the script). */
export function resolvePlaces (steps: readonly ScriptStep[], places: Readonly<Record<string, number>>): CutStep[]
{
    const at = (x: number | string) => {
        if (typeof x === 'number') return x;
        if (places[x] === undefined) throw new Error(`cutscene: no place '${x}' in this level`);
        return places[x];
    };
    return steps.map(s => s.do === 'walk' || s.do === 'place' ? { ...s, x: at(s.x) } : s.do === 'jump' && s.x !== undefined ? { ...s, x: at(s.x) } : s as CutStep);
}

export interface CutsceneTiming extends StoryTiming
{
    arrivePx: number;           // a walk is over this close to its x
    maxWalkMs: number;          // … or after this long (a wall in the way never hangs the scene)
    maxJumpMs: number;          // a jump is over when the cat lands, or after this long
}

/** What the cat "presses" this frame. */
export interface CutInput
{
    left: boolean;
    right: boolean;
    jumpPressed: boolean;
    jumpHeld: boolean;
}

/** Who speaks a `say` line without `who`, and with which face without `mood`. */
export const DEFAULT_SPEAKER = 'cat';
export const DEFAULT_MOOD = 'calm';

const NO_KEYS: CutInput = { left: false, right: false, jumpPressed: false, jumpHeld: false };

/** Plays a script step by step. `update()` returns the cat's keys and the step that started in this frame, if any. */
export class Cutscene
{
    /** The step being played (index); `steps.length` once it is over. */
    index = -1;
    done = false;
    skipped = false;
    /** The line of the `say` step being played (text key, who says it and how, letters shown), or null. */
    line: { text: string; who: string; mood: string; shown: number; length: number } | null = null;
    private stepMs = 0;
    private wasAirborne = false;
    private reader: StoryPlayer | null = null;

    constructor (readonly id: string, readonly steps: readonly CutStep[], private readonly timing: CutsceneTiming,
        private readonly textLength: (key: string) => number) {}

    get step (): CutStep | null
    {
        return this.steps[this.index] ?? null;
    }

    /** How much faster than its run the cat goes now (a walk step's `run`, else 1). */
    get run (): number
    {
        const s = this.step;
        return !this.done && s?.do === 'walk' ? s.run ?? 1 : 1;
    }

    /**
     * How far down the slide the cat is (0 = top, 1 = lip; eased: it gathers speed like a falling thing), or null when no
     * `slide` step is sliding (before it, or once the cat is off the lip). Game puts the cat on the rock there.
     */
    get slideAt (): number | null
    {
        const s = this.step;
        if (this.done || s?.do !== 'slide' || this.stepMs >= s.ms) return null;
        const t = this.stepMs / s.ms;
        return t * t;
    }

    /**
     * The scene's last step is a walk or jump (into the goal: the boat at the end of level 3): reaching the goal now ends
     * the scene and the level at once. (A scene that waits after its last move, like the owl chase, lets the goal count
     * only once it is over.)
     */
    get finishing (): boolean
    {
        const s = this.step;
        return !this.done && this.index === this.steps.length - 1 && (s?.do === 'walk' || s?.do === 'jump');
    }

    /** A `move` step under way: where to, and how far along (0..1, eased in and out), or null. */
    get moveAt (): { x: number; z: number; t: number } | null
    {
        const s = this.step;
        if (this.done || s?.do !== 'move') return null;
        const t = s.ms > 0 ? Math.min(this.stepMs / s.ms, 1) : 1;
        return { x: s.x, z: s.z, t: t * t * (3 - 2 * t) };
    }

    /** One frame: the cat's centre x and whether it stands on something. */
    update (deltaMs: number, cat: { x: number; onGround: boolean }): { input: CutInput; started: CutStep | null }
    {
        if (this.done) return { input: NO_KEYS, started: null };
        if (this.index < 0) return this.next(cat);
        this.stepMs += deltaMs;
        const s = this.step!;
        const t = this.timing;
        switch (s.do) {
            case 'wait':
                return this.stepMs >= s.ms ? this.next(cat) : this.hold();
            case 'pose':
                return this.stepMs >= (s.ms ?? 0) ? this.next(cat) : this.hold();
            case 'move':
                return this.stepMs >= s.ms ? this.next(cat) : this.hold();
            case 'walk': {
                const off = s.x - cat.x;
                if (Math.abs(off) <= t.arrivePx || this.stepMs >= t.maxWalkMs) return this.next(cat);
                return { input: { ...NO_KEYS, left: off < 0, right: off > 0 }, started: null };
            }
            case 'jump': {
                if (!cat.onGround) this.wasAirborne = true;
                else if (this.wasAirborne) return this.next(cat);
                if (this.stepMs >= t.maxJumpMs) return this.next(cat);
                const off = s.x === undefined ? 0 : s.x - cat.x;
                const steer = Math.abs(off) > t.arrivePx;
                return { input: { left: steer && off < 0, right: steer && off > 0, jumpPressed: false, jumpHeld: !cat.onGround || !this.wasAirborne }, started: null };
            }
            case 'slide':
                // Sliding, then in the air off the lip: over once it stands on the floor again.
                if (this.stepMs < s.ms) return this.hold();
                return cat.onGround || this.stepMs >= s.ms + t.maxJumpMs ? this.next(cat) : this.hold();
            case 'say': {
                const r = this.reader!;
                r.update(deltaMs);
                this.line = { ...this.line!, shown: r.shown };
                return r.done ? this.next(cat) : this.hold();
            }
            default:        // face, camera, cue, place: done the moment they start
                return this.next(cat);
        }
    }

    /** Enter / a tap: a line shows whole at once, or (read) goes away. Other steps go on at their own pace. */
    advance (): void
    {
        if (this.done || !this.reader) return;
        this.reader.advance();
        if (this.line) this.line = { ...this.line, shown: this.reader.shown };
    }

    /** Esc: over at once. Where the cat ends up is `endOf()`. */
    skip (): void
    {
        if (this.done) return;
        this.done = this.skipped = true;
        this.line = null;
        this.reader = null;
    }

    /** The prop cues not played yet (on a skip the props jump to their end). */
    get cuesLeft (): string[]
    {
        return this.steps.slice(this.index + 1).flatMap(s => s.do === 'cue' ? [s.cue] : []);
    }

    private hold (): { input: CutInput; started: null }
    {
        return { input: NO_KEYS, started: null };
    }

    private next (cat: { x: number; onGround: boolean }): { input: CutInput; started: CutStep | null }
    {
        this.index++;
        this.stepMs = 0;
        this.line = null;
        this.reader = null;
        const s = this.step;
        if (!s) {
            this.done = true;
            return { input: NO_KEYS, started: null };
        }
        if (s.do === 'say') {
            const length = this.textLength(s.text);
            this.reader = new StoryPlayer([length], this.timing);
            this.line = { text: s.text, who: s.who ?? DEFAULT_SPEAKER, mood: s.mood ?? DEFAULT_MOOD, shown: 0, length };
        }
        if (s.do === 'jump') {
            this.wasAirborne = !cat.onGround;
            return { input: { left: false, right: false, jumpPressed: true, jumpHeld: true }, started: s };
        }
        return { input: NO_KEYS, started: s };
    }
}

/**
 * Where a script leaves the cat (for a skip): the x of its last walk, jump towards a place or `place`, and the way it faces then —
 * the last `face`, or the way it last walked.
 */
export function endOf (steps: readonly CutStep[], start: { x: number; facing: 1 | -1 }): { x: number; facing: 1 | -1 }
{
    let { x, facing } = start;
    for (const s of steps) {
        if (s.do === 'face') facing = s.dir;
        else if (s.do === 'place') x = s.x;
        else if ((s.do === 'walk' || s.do === 'jump') && s.x !== undefined) {
            if (s.x !== x) facing = s.x > x ? 1 : -1;
            x = s.x;
        }
    }
    return { x, facing };
}

/** Where a script's `move` steps leave the cat (x across, z along: the run from the bear), or `start` if it has none. */
export function moveEnd (steps: readonly CutStep[], start: { x: number; z: number }): { x: number; z: number }
{
    let end = start;
    for (const s of steps) if (s.do === 'move') end = { x: s.x, z: s.z };
    return end;
}

/** The level's opening scene plays on these ways in (e.g. 'new' only: not on a replay or a retry after game over). */
export function openingPlays (opening: { on: readonly LevelEntry[] } | undefined, entry: LevelEntry): boolean
{
    return opening?.on.includes(entry) ?? false;
}
