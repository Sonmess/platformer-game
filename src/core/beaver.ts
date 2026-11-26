// The beaver of the boat ride (M6): pure, no Phaser, unit-tested. It swims back and forth across the river at its
// distance `z`; a meow that reaches it makes it dive (harmless) for a while, and it surfaces again only once the boat
// is not right on top of it.
import { pingPong } from './path';
import { Scare } from './meow';

export interface BeaverFeel
{
    SPEED: number;          // px/s across
    DIVE_MS: number;        // how long it stays under after a meow
    WARN_MS: number;        // the last part of the dive: bubbles, it is about to surface
}

export class Beaver
{
    /** Its position across (0 = the middle of the river) and which way it swims (1 = right). */
    x = 0;
    dir: 1 | -1 = 1;
    private readonly dive: Scare;

    /** \`centre\` and \`span\`: the stretch across it swims; \`phase\`: px into its swim (so beavers do not move in step). */
    constructor (readonly centre: number, readonly span: number, readonly z: number, private readonly feel: BeaverFeel, readonly phase = 0)
    {
        this.dive = new Scare(feel.DIVE_MS, feel.WARN_MS);
        this.place(0);
    }

    /** Under water after a meow: harmless, not moving. */
    get diving (): boolean
    {
        return this.dive.scared;
    }

    /** About to surface (bubbles). */
    get surfacing (): boolean
    {
        return this.dive.warning;
    }

    get harmful (): boolean
    {
        return !this.diving;
    }

    /** The swim at game time \`timeMs\` (it keeps its place while diving: it comes up where it went down). */
    update (deltaMs: number, timeMs: number, boatOnTop: boolean): { surfaced: boolean }
    {
        const surfaced = this.dive.update(deltaMs, !boatOnTop);
        if (!this.diving) this.place(timeMs);
        return { surfaced };
    }

    /** A meow reached it: down it goes (again, if already under). */
    scare (): void
    {
        this.dive.scare();
    }

    private place (timeMs: number): void
    {
        const { t, dir } = pingPong(this.phase + timeMs / 1000 * this.feel.SPEED, this.span);
        this.x = this.centre - this.span / 2 + t * this.span;
        this.dir = dir;
    }
}

/** Does a meow from the boat (at \`boatZ\`) reach something at \`z\` ahead? Up to \`range\` px ahead, a little behind too. */
export function meowReaches (boatZ: number, z: number, range: number, behind: number): boolean
{
    const ahead = z - boatZ;
    return ahead >= -behind && ahead <= range;
}
