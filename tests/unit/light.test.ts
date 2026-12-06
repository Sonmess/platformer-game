import { describe, expect, it } from 'vitest';
import { NIGHT } from '../../src/config/constants';
import { bandedFalloff, falloff, lightAt, rimEdges } from '../../src/core/light';

// The dark of the deep woods (M14 step 3): how strong a light is around its centre, the strongest of several, the stepped
// fall-off of the light texture, and the moonlit rims that keep the terrain readable.

const INNER = NIGHT.INNER;

describe('a light in the dark', () => {
    it('is full out to INNER of its radius, then fades smoothly to nothing at the radius', () => {
        expect(falloff(0, 40, INNER)).toBe(1);
        expect(falloff(40 * INNER, 40, INNER)).toBe(1);
        expect(falloff(40, 40, INNER)).toBe(0);
        expect(falloff(80, 40, INNER)).toBe(0);
        expect(falloff(5, 0, INNER)).toBe(0);
        let last = 1;
        for (let d = 0; d <= 40; d += 1) {
            expect(falloff(d, 40, INNER)).toBeLessThanOrEqual(last);
            last = falloff(d, 40, INNER);
        }
        const mid = 40 * (INNER + (1 - INNER) / 2);
        expect(falloff(mid, 40, INNER)).toBeCloseTo(0.5, 5);
    });

    it('a point is as lit as the strongest light on it; none = dark', () => {
        const lights = [{ x: 0, y: 0, radius: 30 }, { x: 100, y: 0, radius: 60 }];
        expect(lightAt(0, 0, lights, INNER)).toBe(1);
        expect(lightAt(100, 20, lights, INNER)).toBe(1);
        expect(lightAt(50, 0, lights, INNER)).toBeCloseTo(falloff(50, 60, INNER), 10);
        expect(lightAt(300, 0, lights, INNER)).toBe(0);
        expect(lightAt(0, 0, [], INNER)).toBe(0);
    });

    it('the light texture steps the fall-off in BANDS, dithered on the edges, never above full', () => {
        const { RADIUS_PX: r, BANDS } = NIGHT.LIGHT_TEX;
        for (let d = 0; d < r + 4; d += 0.5) {
            for (const parity of [0, 1]) {
                const a = bandedFalloff(d, r, INNER, BANDS, parity);
                expect(a).toBeGreaterThanOrEqual(0);
                expect(a).toBeLessThanOrEqual(1);
                expect(Math.round(a * BANDS) / BANDS).toBeCloseTo(a, 10);                 // one of the steps
                expect(Math.abs(a - falloff(d, r, INNER))).toBeLessThanOrEqual(1 / BANDS + 1e-9);
            }
        }
        expect(bandedFalloff(0, r, INNER, BANDS, 0)).toBe(1);
        expect(bandedFalloff(r, r, INNER, BANDS, 0)).toBe(0);
    });
});

describe('the moonlit rims of the terrain', () => {
    // A floor with a pit (cols 3-4) and a ledge (row 1, cols 6-7) over it:
    //   row 0  ........
    //   row 1  ......##
    //   row 2  ........
    //   row 3  ###..###
    const grid = ['........', '......##', '........', '###..###'];
    const solid = (c: number, r: number) => grid[r][c] === '#';
    const edges = rimEdges(8, 4, solid);
    const has = (col: number, row: number, side: string) => edges.some(e => e.col === col && e.row === row && e.side === side);

    it('lines the top of every solid tile under open air', () => {
        for (const c of [0, 1, 2, 5, 6, 7]) expect(has(c, 3, 'top'), `floor ${c}`).toBe(true);
        expect(has(6, 1, 'top') && has(7, 1, 'top')).toBe(true);
        expect(edges.filter(e => e.side === 'top')).toHaveLength(8);
    });

    it('lines the sides facing a drop (the pit walls, the ledge\'s end), not the map\'s edges or buried sides', () => {
        expect(has(2, 3, 'right')).toBe(true);           // the pit's left wall
        expect(has(5, 3, 'left')).toBe(true);            // its right wall
        expect(has(6, 1, 'left')).toBe(true);            // the ledge's end
        expect(has(0, 3, 'left')).toBe(false);           // the map's edge is not a drop
        expect(has(7, 1, 'right')).toBe(false);
        expect(has(1, 3, 'left') || has(1, 3, 'right')).toBe(false);
    });
});
