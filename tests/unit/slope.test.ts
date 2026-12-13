import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FLAT, depthIn, profileOf, slopeAt, surfaceAt, type SlopeGrid, type SlopeProfile } from '../../src/core/slope';
import { LEVEL_MAPS } from '../../src/levels';
import { LEVEL, LEVELS, SLOPE, TILE, levelOf, type PlatformLevelDef } from '../../src/config/constants';

const T = 16;
/** A grid from rows of text: '.' air, '#' flat ground, digits/letters = a profile from `key`. */
function grid (rows: string[], key: Record<string, SlopeProfile> = {}): SlopeGrid
{
    return {
        tile: T, cols: rows[0].length, rows: rows.length,
        profileAt: (c, r) => {
            const ch = rows[r]?.[c];
            if (!ch || ch === '.') return null;
            return ch === '#' ? FLAT : key[ch];
        }
    };
}
const P = SLOPE.PROFILES;

describe('the surface of slope tiles (M16 step 2)', () => {
    it('a flat ground tile is flat at its top; over a pit or outside the map there is none', () => {
        const g = grid(['....', '#.##', '####']);
        expect(surfaceAt(g, 8)).toBe(T);
        expect(slopeAt(g, 8)).toBe(0);
        expect(surfaceAt(g, 24)).toBe(2 * T);                       // the hole in row 1: the row under it
        expect(surfaceAt(grid(['#.#']), 24)).toBeNull();            // a pit
        expect(surfaceAt(g, -1)).toBeNull();
        expect(surfaceAt(g, 4 * T)).toBeNull();
        expect(slopeAt(grid(['#.#']), 24)).toBeNull();
    });

    it('a profile is linear between its edges; the angle is positive downhill to the right, negative uphill', () => {
        expect(depthIn([0, 16], 0.25)).toBe(4);
        expect(depthIn([16, 8], 0.5)).toBe(12);
        const g = grid(['ab', '##'], { a: P[78], b: P[85] });       // down 1:1, up 1:1
        expect(surfaceAt(g, 4)).toBeCloseTo(4);
        expect(surfaceAt(g, 16 + 4)).toBeCloseTo(12);
        expect(slopeAt(g, 4)).toBeCloseTo(Math.PI / 4);
        expect(slopeAt(g, 20)).toBeCloseTo(-Math.PI / 4);
        expect(slopeAt(grid(['c'], { c: P[79] }), 8)).toBeCloseTo(Math.atan(0.5));
        expect(slopeAt(grid(['c'], { c: P[81] }), 8)).toBeCloseTo(Math.atan(0.25));
    });

    it('fromY passes over a surface above it (a ledge or ceiling) to the next one down', () => {
        const g = grid(['#', '.', '#']);
        expect(surfaceAt(g, 8)).toBe(0);
        expect(surfaceAt(g, 8, 1)).toBe(2 * T);
        expect(surfaceAt(g, 8, 2 * T)).toBe(2 * T);
        expect(surfaceAt(g, 8, 2 * T + 1)).toBeNull();
    });

    it('a slope laid out in order runs on across the tile edges without a step (every steepness, down and up)', () => {
        // Down: 1:1, then 1:2 (two tiles), then 1:4 (four), each next column starting a row lower once a run is whole.
        const down = grid([
            'a.......',
            '#bc.....',
            '###defg.',
            '########'
        ], { a: P[78], b: P[79], c: P[80], d: P[81], e: P[82], f: P[83], g: P[84] });
        let last = surfaceAt(down, 0)!;
        expect(last).toBe(0);
        for (let x = 1; x < 8 * T; x++) {
            const y = surfaceAt(down, x)!;
            expect(y - last, `x ${x}`).toBeGreaterThanOrEqual(0);       // never up while going down
            expect(y - last, `x ${x}`).toBeLessThanOrEqual(1 + 1e-9);   // never a step (1:1 = 1 px per px at most)
            last = y;
        }
        expect(surfaceAt(down, 7 * T)).toBe(3 * T);
        // Up 1:4 then 1:2 then 1:1, from row 3 up to row 0.
        const up = grid([
            '......g',
            '....ef#',
            'abcd###',
            '#######'
        ], { a: P[88], b: P[89], c: P[90], d: P[91], e: P[86], f: P[87], g: P[85] });
        last = surfaceAt(up, 0)!;
        expect(last).toBe(3 * T);
        for (let x = 1; x < 7 * T; x++) {
            const y = surfaceAt(up, x)!;
            expect(y - last, `x ${x}`).toBeLessThanOrEqual(0);
            expect(last - y, `x ${x}`).toBeLessThanOrEqual(1 + 1e-9);
            last = y;
        }
        expect(surfaceAt(up, 7 * T - 1e-6)).toBeCloseTo(0);
    });

    it('the profiles in constants match what tools/tiles.mjs drew into the sled tiles, and each run ends where the next starts', () => {
        const generated = JSON.parse(readFileSync(`public/assets/own/tiles/${SLOPE.STYLE}.json`, 'utf8')) as { slopes: Record<string, number[]> };
        expect(Object.fromEntries(Object.entries(P).map(([k, v]) => [k, [...v]]))).toEqual(generated.slopes);
        const runs = [[78], [79, 80], [81, 82, 83, 84], [85], [86, 87], [88, 89, 90, 91]];
        for (const run of runs) {
            const profiles = run.map(g => P[g]);
            for (let i = 1; i < profiles.length; i++) expect(profiles[i][0], `gid ${run[i]}`).toBe(profiles[i - 1][1]);
            const ends = [profiles[0][0], profiles.at(-1)![1]].sort((a, b) => a - b);
            expect(ends, `run ${run}`).toEqual([0, T]);                   // a whole run falls or rises one tile
        }
        expect(profileOf(45, P)).toBe(FLAT);
        expect(TILE).toBe(T);
    });

    it('the sled map: a surface under every column but the gaps, continuous along the ride, slopes all down or up as laid out', () => {
        const def = LEVELS[levelOf('sled') - 1] as PlatformLevelDef;
        expect(def.sled).toBe(true);
        const map = LEVEL_MAPS[def.map] as { width: number; height: number; layers: { name: string; data?: number[] }[] };
        const ground = map.layers.find(l => l.name === LEVEL.GROUND_LAYER)!.data!;
        const g: SlopeGrid = {
            tile: T, cols: map.width, rows: map.height,
            profileAt: (c, r) => { const gid = ground[r * map.width + c]; return gid ? profileOf(gid, P) : null; }
        };
        let last: number | null = null, gaps = 0, steps = 0;
        for (let x = 0; x < map.width * T; x += 2) {
            const y = surfaceAt(g, x, last === null ? undefined : last - T / 2);     // along the ride (the fork's upper path passed over)
            if (y === null) { gaps++; last = null; continue; }
            if (last !== null && Math.abs(y - last) > 2 + 1e-9) steps++;   // a jump in the surface
            last = y;
        }
        expect(gaps).toBeGreaterThan(0);                                   // the pits past the kickers, the creek
        expect(steps).toBe(0);                                             // no step anywhere: slopes join up
        const angles = new Set<number>();
        for (let x = 0; x < map.width * T; x += T) { const a = slopeAt(g, x + T / 2); if (a !== null) angles.add(Math.round(a * 1000)); }
        for (const a of [0, Math.atan(0.25), Math.atan(0.5), Math.PI / 4, -Math.atan(0.5)]) expect(angles).toContain(Math.round(a * 1000));
    });
});
