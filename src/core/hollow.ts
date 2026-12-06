/**
 * The hollow tree of the deep woods (M14 step 11, pure): the golden fish inside it is hidden until the firefly flashes near
 * the opening; then it shows and stays shown (until the level starts over). Drawn by src/entities/HollowTree.ts.
 */

import type { Point } from './firefly';

export class Hollow
{
    shown = false;

    constructor (readonly opening: Point, private readonly revealPx: number) {}

    /** The firefly flashed at `at`: true if this shows the hollow now (it was hidden and the flash was near enough). */
    flash (at: Point): boolean
    {
        if (this.shown || Math.hypot(at.x - this.opening.x, at.y - this.opening.y) > this.revealPx) return false;
        this.shown = true;
        return true;
    }

    /** Is a treasure at `p` inside the hollow (within `holdPx` of the opening)? */
    holds (p: Point, holdPx: number): boolean
    {
        return Math.hypot(p.x - this.opening.x, p.y - this.opening.y) <= holdPx;
    }
}
