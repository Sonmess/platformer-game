// Project-owned ground tiles, drawn procedurally. Run: `node tools/tiles.mjs [outDir]` → one tileset PNG per style,
// plus crumbling-platform strips (crumble-<style>.png: left end, middle, right end).
// Each tileset keeps the Tall Forest layout (7 columns; the level's gids stay valid): the 3×3 autotile block at
// indices 36-38 / 43-45 / 50-52 (top, middle, bottom rows; left, centre, right), the dark cave tile at 40. Extra rows
// below hold variants of the centre tiles, so long runs of ground do not repeat one tile (see VARIANTS, written next
// to the PNGs as <style>.json: gid → variant gids).
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const T = 16, COLS = 7, ROWS = 13;

// ── Small helpers ────────────────────────────────────────────────────────────────────────────
/** Deterministic pseudo-random in [0, 1) from integers (no state: the same pixel always gets the same value). */
const hash = (...n) => {
    let h = 2166136261;
    for (const v of n) { h ^= v + 0x9e3779b9; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; }
    return ((h >>> 0) % 100000) / 100000;
};
const blank = () => Array.from({ length: T }, () => Array(T).fill(null));
const pick = (list, r) => list[Math.floor(r * list.length) % list.length];
function blob (g, cx, cy, rx, ry, fill, light, dark)
{
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (d > 1) continue;
        const lit = (x - cx) / rx + (y - cy) / ry < -0.6;
        const shade = (x - cx) / rx + (y - cy) / ry > 0.7;
        g[y][x] = lit ? light : shade ? dark : fill;
    }
}

/**
 * A style draws one tile: `pos` = { top, bottom, left, right } (which edges are open air), `v` = variant number
 * (0 = plain). Returns a 16×16 grid of '#rrggbb' (null = transparent).
 */
const STYLES = {
    // ── A: grass and dark soil — a thick bright grass mat over cool, dark loam with pebbles and roots ──
    grass: {
        name: 'Tráva a tmavá hlina',
        C: { soil: '#3a2f45', soilD: '#2a2133', soilL: '#4e4160', stone: '#8a87a0', stoneL: '#b4b1c8', stoneD: '#5d5a72',
            root: '#6b5545', g1: '#a6e05a', g2: '#6cbf3c', g3: '#3e8a34', g4: '#245c2a', flower: '#fff1a8', flower2: '#ff9ab0', cave: '#1b1622' },
        tile (pos, v)
        {
            const { C } = this, g = blank();
            for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
                const r = hash(x, y, 11);
                g[y][x] = r < 0.12 ? C.soilD : r > 0.9 ? C.soilL : C.soil;
            }
            if (v === 1) blob(g, 7, 9, 3, 2.2, C.stone, C.stoneL, C.stoneD);
            if (v === 2) { for (const [x, y] of [[2, 6], [3, 7], [4, 7], [5, 8], [6, 9], [7, 9], [8, 10], [9, 11], [9, 12], [10, 13]]) g[y][x] = C.root; }
            if (v === 3) { blob(g, 4, 6, 1.6, 1.2, C.stone, C.stoneL, C.stoneD); blob(g, 11, 11, 2, 1.5, C.stone, C.stoneL, C.stoneD); }
            if (pos.top) {
                // The grass mat: 4 rows, a jagged fringe hanging 1-3 px below, a light top row.
                for (let x = 0; x < T; x++) {
                    const hang = 4 + Math.floor(hash(x, 3, v) * 3);
                    for (let y = 0; y < hang; y++) g[y][x] = y === 0 ? C.g1 : y === 1 ? C.g2 : y < hang - 1 ? C.g3 : C.g4;
                    if (hash(x, 9) < 0.3) g[1][x] = C.g1;
                }
                if (v === 1) { g[1][5] = C.flower; g[1][11] = C.flower2; }
                if (v === 2) { g[1][3] = C.g1; g[2][3] = C.g1; g[1][12] = C.flower; }
            }
            if (pos.left || pos.right) {
                for (let y = 0; y < T; y++) {
                    const x = pos.left ? 0 : T - 1;
                    g[y][x] = pos.top && y < 3 ? C.g2 : C.soilD;
                }
            }
            if (pos.bottom) for (let x = 0; x < T; x++) g[T - 1][x] = C.soilD;
            return g;
        },
        cave () { const g = blank(); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) g[y][x] = hash(x, y, 5) < 0.1 ? '#241d2c' : this.C.cave; return g; }
    },

    // ── B: stone masonry — grey-blue bricks of an old wall, moss creeping over the top ───────────────
    bricks: {
        name: 'Kamenné murivo s machom',
        C: { b1: '#6f7686', b2: '#7d8597', b3: '#636a7a', hi: '#a3abbd', sh: '#4c5262', mortar: '#343846',
            m1: '#8fcf4a', m2: '#5aa83a', m3: '#2f6b2a', ivy: '#4f9a34', ivyL: '#86c94a', hole: '#1f222b', cave: '#191b22' },
        tile (pos, v, col)
        {
            const { C } = this, g = blank();
            for (let y = 0; y < T; y++) {
                const row = Math.floor(y / 4), off = row % 2 ? 4 : 0;
                for (let x = 0; x < T; x++) {
                    const bx = Math.floor((x + off) / 8);
                    const mortar = y % 4 === 3 || (x + off) % 8 === 7;
                    if (mortar) { g[y][x] = C.mortar; continue; }
                    const base = pick([C.b1, C.b2, C.b3], hash(bx, row, col ?? 0));
                    const firstRow = y % 4 === 0, firstCol = (x + off) % 8 === 0;
                    g[y][x] = firstRow || firstCol ? C.hi : y % 4 === 2 && (x + off) % 8 === 6 ? C.sh : base;
                }
            }
            if (v === 1) { for (const [x, y] of [[9, 4], [10, 5], [10, 6], [11, 6]]) g[y][x] = C.mortar; }          // crack
            if (v === 2) { for (let y = 8; y < 11; y++) for (let x = 1; x < 7; x++) g[y][x] = y === 8 ? C.mortar : C.hole; }   // missing brick
            if (v === 3) { for (const [x, y, c] of [[12, 5, C.ivy], [13, 6, C.ivy], [12, 7, C.ivyL], [13, 8, C.ivy], [12, 9, C.ivy], [11, 9, C.ivyL], [13, 10, C.ivy]]) g[y][x] = c; }
            if (pos.top) {
                for (let x = 0; x < T; x++) {
                    const drip = 2 + (hash(x, v, 7) < 0.35 ? 1 + Math.floor(hash(x, 2) * 3) : 0);
                    for (let y = 0; y < drip; y++) g[y][x] = y === 0 ? C.m1 : y === 1 ? C.m2 : C.m3;
                }
            }
            if (pos.left) for (let y = 0; y < T; y++) g[y][0] = pos.top && y < 2 ? C.m2 : C.sh;
            if (pos.right) for (let y = 0; y < T; y++) g[y][T - 1] = pos.top && y < 2 ? C.m2 : C.sh;
            if (pos.bottom) for (let x = 0; x < T; x++) g[T - 1][x] = C.sh;
            return g;
        },
        cave () { const g = this.tile({}, 0, 0); for (const r of g) for (let x = 0; x < T; x++) r[x] = r[x] === this.C.mortar ? '#111318' : this.C.cave; return g; }
    },

    // ── C: layered rock — slate-blue strata with a thin turf on top, the odd crystal and moss patch ─────────
    rock: {
        name: 'Vrstvená skala s kryštálmi',
        C: { s1: '#56627a', s2: '#66738c', s3: '#4a556b', s4: '#77859f', crack: '#2e3546', lt: '#9aa8c2',
            t1: '#b6e06a', t2: '#7cbf44', t3: '#4d8f38', xt: '#8ff0ee', xtL: '#e6ffff', xtD: '#3fa6b8', cave: '#1d2230' },
        tile (pos, v)
        {
            const { C } = this, g = blank();
            // Four wavy strata, 4 px each, waving with a period of 16 px (tiles join seamlessly); a dark seam between them.
            const bands = [C.s4, C.s2, C.s1, C.s3];
            for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
                const w = y + Math.round(1.2 * Math.sin((x / T) * 2 * Math.PI));
                const k = ((w % T) + T) % T;
                const band = Math.floor(k / 4);
                g[y][x] = k % 4 === 3 ? (hash(x, band) < 0.7 ? C.crack : C.s3) : k % 4 === 0 && hash(x, y, 4) < 0.5 ? C.lt : bands[band];
            }
            if (v === 1) { for (const [x, y] of [[4, 3], [5, 4], [5, 5], [6, 6], [6, 7], [7, 8], [8, 8], [8, 9], [9, 10]]) g[y][x] = C.crack; }
            if (v === 2) {                                                                          // a crystal cluster
                const X = [[8, 4, C.xtL], [8, 5, C.xtL], [9, 5, C.xt], [7, 6, C.xtL], [8, 6, C.xt], [9, 6, C.xt], [7, 7, C.xt], [8, 7, C.xt], [9, 7, C.xtD],
                    [5, 7, C.xtL], [5, 8, C.xt], [6, 8, C.xtD], [10, 7, C.xtL], [11, 8, C.xt], [10, 8, C.xtD], [7, 8, C.xtD], [8, 8, C.xtD], [9, 8, C.xtD],
                    [4, 9, C.crack], [5, 9, C.crack], [6, 9, C.crack], [7, 9, C.crack], [8, 9, C.crack], [9, 9, C.crack], [10, 9, C.crack], [11, 9, C.crack], [12, 9, C.crack]];
                for (const [x, y, c] of X) g[y][x] = c;
            }
            if (v === 3) {                                                                          // a patch of moss
                for (let y = 6; y < 11; y++) for (let x = 3; x < 12; x++) {
                    if (((x - 7.5) / 4.5) ** 2 + ((y - 8) / 2.3) ** 2 <= 1) g[y][x] = hash(x, y, 9) < 0.5 ? C.t2 : C.t3;
                }
            }
            if (pos.top) {
                for (let x = 0; x < T; x++) {
                    const h = 2 + (hash(x, 5, v) < 0.3 ? 1 : 0);
                    for (let y = 0; y < h; y++) g[y][x] = y === 0 ? C.t1 : y === 1 ? C.t2 : C.t3;
                }
                if (v === 1) g[0][9] = '#ffffff';
            }
            if (pos.left) for (let y = pos.top ? 2 : 0; y < T; y++) g[y][0] = C.crack;
            if (pos.right) for (let y = pos.top ? 2 : 0; y < T; y++) g[y][T - 1] = C.crack;
            if (pos.bottom) for (let x = 0; x < T; x++) g[T - 1][x] = C.crack;
            return g;
        },
        cave () { const g = blank(); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) g[y][x] = hash(x, y, 8) < 0.08 ? '#262c3c' : this.C.cave; return g; }
    },

    // ── D: cave — dark, damp rock with wet glints; a worn pale rim where the cat walks, stalactites and drops under a
    //    ceiling (the block's bottom row), now and then a glowing crystal cluster. Floors use the top and middle rows
    //    (the bottom row hangs drips, so it is for ceilings and overhangs).
    cave: {
        name: 'Vlhká jaskynná skala',
        C: { r1: '#2c2a3a', r2: '#363447', r3: '#23212e', dark: '#17151f', wet: '#5d6f93', wetL: '#9fb6d8',
            rim: '#6a6680', rimL: '#8c88a3', rimD: '#4a475c', moss: '#3f6b4a',
            xp: '#b48cff', xpL: '#ecdcff', xpD: '#6c45b8', xt: '#7ef0ff', xtL: '#e8ffff', xtD: '#2f9fb4', drop: '#9fd8ff', cave: '#121118' },
        tile (pos, v, col)
        {
            const { C } = this, g = blank();
            // Lumpy rock: a few soft blobs of the three base shades, then tiny wet glints.
            for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
                const n = hash(Math.floor(x / 3), Math.floor(y / 3), 41) * 0.6 + hash(x, y, 42) * 0.4;
                g[y][x] = n < 0.33 ? C.r3 : n < 0.72 ? C.r1 : C.r2;
                if (hash(x, y, 43) < 0.025) g[y][x] = C.wet;
            }
            // Dark cracks between the lumps.
            for (const [x, y] of [[3, 5], [4, 6], [4, 7], [11, 9], [12, 10], [12, 11], [7, 13], [8, 13]]) g[y][x] = C.dark;
            if (v === 1) {                                                                       // a purple crystal cluster
                for (const [x, y, c] of [[7, 6, C.xpL], [7, 7, C.xp], [8, 7, C.xpL], [6, 8, C.xp], [7, 8, C.xp], [8, 8, C.xpD], [9, 8, C.xp],
                    [5, 9, C.xpL], [6, 9, C.xp], [7, 9, C.xpD], [8, 9, C.xpD], [9, 9, C.xpD], [10, 9, C.xp], [4, 10, C.dark], [5, 10, C.dark],
                    [6, 10, C.dark], [7, 10, C.dark], [8, 10, C.dark], [9, 10, C.dark], [10, 10, C.dark], [11, 10, C.dark]]) g[y][x] = c;
            }
            if (v === 2) {                                                                       // a wet streak running down
                for (let y = 0; y < T; y++) { const x = 9 + (y % 6 < 3 ? 0 : 1); g[y][x] = y % 4 === 0 ? C.wetL : C.wet; }
            }
            if (v === 3) {                                                                       // a small teal crystal
                for (const [x, y, c] of [[4, 4, C.xtL], [4, 5, C.xt], [5, 5, C.xtL], [3, 6, C.xt], [4, 6, C.xtD], [5, 6, C.xt], [2, 7, C.dark],
                    [3, 7, C.dark], [4, 7, C.dark], [5, 7, C.dark], [6, 7, C.dark], [11, 12, C.xt], [12, 12, C.xtL], [11, 13, C.xtD]]) g[y][x] = c;
            }
            if (pos.top) {
                // A worn, paler rim to walk on, a little uneven, with damp moss in places.
                for (let x = 0; x < T; x++) {
                    const h = 2 + (hash(x, 13, v) < 0.3 ? 1 : 0);
                    for (let y = 0; y < h; y++) g[y][x] = y === 0 ? C.rimL : y === h - 1 ? C.rimD : C.rim;
                    if (hash(x, 17, v) < 0.12) g[0][x] = C.moss;
                }
                if (v === 1) { g[0][12] = C.xtL; }                                               // a glint of crystal in the rim
            }
            if (pos.bottom) {
                // A ceiling's underside: the rock ends in stalactites, with a drop of water at a tip or two.
                const tips = v === 2 ? [[3, 6], [10, 4]] : v === 3 ? [[6, 7], [13, 4]] : v === 1 ? [[2, 4], [8, 7], [13, 5]] : [[5, 5], [11, 7]];
                const edge = T - 8;                                                              // last row of solid rock
                for (let y = edge + 1; y < T; y++) for (let x = 0; x < T; x++) g[y][x] = null;
                for (let x = 0; x < T; x++) g[edge][x] = C.rimD;                                // the underside, shaded
                for (const [tx, len] of tips) {
                    for (let k = 0; k < len; k++) {
                        const w = Math.floor((len - k) / 2);
                        for (let dx = -w; dx <= w; dx++) g[edge + 1 + k][tx + dx] = k === len - 1 ? C.rim : C.r2;
                    }
                    if (v !== 0 && edge + 1 + len < T) g[edge + 1 + len][tx] = C.drop;          // a drop of water
                }
            }
            if (pos.left || pos.right) {
                const x = pos.left ? 0 : T - 1;
                for (let y = 0; y < T; y++) if (g[y][x]) g[y][x] = pos.top && y < 2 ? C.rimD : C.dark;
            }
            void col;
            return g;
        },
        cave () { const g = blank(); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) g[y][x] = hash(x, y, 9) < 0.06 ? '#1c1a24' : this.C.cave; return g; }
    }
};

// ── Crumbling platforms: three tiles (left end, middle, right end) that must read as fragile, unlike the ground ──
/** Ragged underside: a few pixels missing from the bottom rows, so the platform looks like it is already breaking. */
function ragged (g, seed)
{
    for (let x = 0; x < T; x++) {
        const bite = hash(x, seed, 77) < 0.45 ? 1 + Math.floor(hash(x, seed, 78) * 3) : 0;
        for (let y = T - bite; y < T; y++) g[y][x] = null;
    }
}
/** A zigzag crack from (x, y0) downwards. */
function crack (g, x, y0, len, colour, light)
{
    let cx = x;
    for (let y = y0; y < Math.min(T, y0 + len); y++) {
        if (g[y][cx]) g[y][cx] = colour;
        if (light && cx + 1 < T && g[y][cx + 1]) g[y][cx + 1] = light;
        cx = Math.max(1, Math.min(T - 2, cx + (hash(cx, y, len) < 0.5 ? -1 : 1)));
    }
}
const CRUMBLE_STYLES = {
    // Old weathered planks: two boards with grain, gaps and nails, tied with rope at the ends, splintered underneath.
    planks: {
        name: 'Staré drevené dosky',
        C: { wood: '#a8743f', light: '#d4a565', dark: '#6e4423', gap: '#2e1c10', grain: '#8a5a30', nail: '#c9ccd6', rope: '#e3cf8f', ropeD: '#9c8650' },
        tile (side)
        {
            const { C } = this;
            const g = blank();
            for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
                const board = y < 7 ? 0 : 1;
                if (y === 7 || y === 14) { g[y][x] = C.gap; continue; }
                if (y === 0 || y === 8) { g[y][x] = C.light; continue; }
                g[y][x] = (y + board * 3 + Math.floor(hash(x, board, 4) * 2)) % 4 === 0 && hash(x, y, 2) < 0.6 ? C.grain : C.wood;
                if (y === 6 || y === 13) g[y][x] = C.dark;
            }
            for (const [x, y] of [[3, 3], [12, 10]]) g[y][x] = C.nail;
            crack(g, side === 'mid' ? 9 : 6, 1, 5, C.gap);
            crack(g, side === 'mid' ? 4 : 10, 9, 4, C.gap);
            if (side !== 'mid') {
                const x0 = side === 'left' ? 1 : T - 4;
                for (let y = 0; y < 14; y++) for (let x = x0; x < x0 + 3; x++) g[y][x] = (y + x) % 3 === 0 ? C.ropeD : C.rope;
            }
            for (let x = 0; x < T; x++) if (hash(x, 9, 9) < 0.4) g[15][x] = C.dark;
            ragged(g, side === 'mid' ? 1 : side === 'left' ? 2 : 3);
            return g;
        }
    },
    // The ground's own grass slab, but split by bright cracks, with chunks missing underneath.
    grass: {
        name: 'Popraskaná tráva',
        tile (side)
        {
            const g = STYLES.grass.tile({ top: true, bottom: false, left: side === 'left', right: side === 'right' }, 0);
            crack(g, side === 'mid' ? 8 : 5, 3, 12, '#120d16', '#e8dcb8');
            crack(g, side === 'mid' ? 3 : 11, 6, 9, '#120d16', '#e8dcb8');
            for (const [x, y] of [[6, 13], [12, 12], [2, 11]]) g[y][x] = '#e8dcb8';
            ragged(g, side === 'mid' ? 4 : side === 'left' ? 5 : 6);
            return g;
        }
    },
    // Brittle reddish rock with a mossless, sandy top: stands out from the grass and the green forest.
    rock: {
        name: 'Drobivá červenkastá skala',
        C: { r: '#b8523a', rl: '#e07a52', rd: '#7a2e22', top: '#f0a070', crack: '#3a1410', speck: '#d86a48' },
        tile (side)
        {
            const { C } = this;
            const g = blank();
            for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
                const r = hash(x, y, 31);
                g[y][x] = y === 0 ? C.top : y === 1 ? C.rl : r < 0.15 ? C.rd : r > 0.88 ? C.speck : C.r;
            }
            if (side === 'left') for (let y = 0; y < T; y++) g[y][0] = C.rd;
            if (side === 'right') for (let y = 0; y < T; y++) g[y][T - 1] = C.rd;
            crack(g, side === 'mid' ? 7 : 4, 1, 13, C.crack, C.rl);
            crack(g, side === 'mid' ? 12 : 11, 4, 8, C.crack);
            ragged(g, side === 'mid' ? 7 : side === 'left' ? 8 : 9);
            return g;
        }
    },
    // Pale, brittle limestone: light against the dark cave rock, cracked through, crumbs missing underneath.
    cave: {
        name: 'Krehký vápenec (jaskyňa)',
        tile (side)
        {
            const C = { l: '#a9a3b8', ll: '#d2cce0', ld: '#7b758c', crack: '#2a2533', speck: '#8f88a3' };
            const g = blank();
            for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
                const r = hash(x, y, 61);
                g[y][x] = y === 0 ? C.ll : y === 1 ? C.l : r < 0.18 ? C.ld : r > 0.9 ? C.speck : C.l;
            }
            if (side === 'left') for (let y = 0; y < T; y++) g[y][0] = C.ld;
            if (side === 'right') for (let y = 0; y < T; y++) g[y][T - 1] = C.ld;
            crack(g, side === 'mid' ? 6 : 9, 1, 14, C.crack, C.ll);
            crack(g, side === 'mid' ? 12 : 4, 5, 8, C.crack);
            for (const [x, y] of [[2, 4], [13, 7], [10, 12]]) g[y][x] = C.crack;
            ragged(g, side === 'mid' ? 10 : side === 'left' ? 11 : 12);
            return g;
        }
    }
};

// ── Dusk (level 3): the same grass and planks, re-coloured for a moonlit evening ──────────────────────────────────────
// Grass in cool, moonlit mint over violet-grey soil, pale blue and pink flowers: dark enough for the dusk, but the light
// top edge still stands out against the violet forest behind it.
STYLES.dusk = {
    ...STYLES.grass,
    name: 'Tráva za súmraku',
    C: { soil: '#2c2643', soilD: '#1d1930', soilL: '#3d355a', stone: '#726f95', stoneL: '#a09cc6', stoneD: '#4c4968',
        root: '#4e4058', g1: '#8fdcbc', g2: '#55a48e', g3: '#317068', g4: '#1e4a4c', flower: '#d6ecff', flower2: '#f2b6e6', cave: '#141022' }
};
// Planks under the moon: cool grey-violet wood, the rope pale.
CRUMBLE_STYLES.dusk = {
    ...CRUMBLE_STYLES.planks,
    name: 'Dosky za súmraku',
    C: { wood: '#7a6680', light: '#ab98b4', dark: '#4a3c54', gap: '#1c1526', grain: '#634f6a', nail: '#c9ccd6', rope: '#cfc4a4', ropeD: '#877c66' }
};

// ── Dawn (level 5): the same grass and planks in the first morning light ────────────────────────────────────────
// Fresh, dewy grass with sunlit tips over warm reddish earth (lighter than the dusk), white dew-drop daisies and peach
// flowers; the stones warm grey.
STYLES.dawn = {
    ...STYLES.grass,
    name: 'Tráva za svitania',
    C: { soil: '#5a3e38', soilD: '#40292a', soilL: '#74524a', stone: '#a8988c', stoneL: '#d8c8b8', stoneD: '#7a6a60',
        root: '#8a6a4a', g1: '#c8f080', g2: '#88cc58', g3: '#4c9a44', g4: '#2e6a3a', flower: '#ffffff', flower2: '#ffc8a0', cave: '#2a1c20' }
};
// Planks in the morning sun: warm honey wood, a pale rope.
CRUMBLE_STYLES.dawn = {
    ...CRUMBLE_STYLES.planks,
    name: 'Dosky za svitania',
    C: { wood: '#b88452', light: '#e8bc80', dark: '#7a5030', gap: '#3a2418', grain: '#9a6a3c', nail: '#e0e0e8', rope: '#f0dca0', ropeD: '#a8905a' }
};

// ── The deep woods at night (level 5, M14): a thick moss cushion over black loam full of roots ─────────────────────
// Under the canopy no grass grows: soft rounded moss instead of blades, roots everywhere, and here and there a speck of
// glowing spores (the colours of the glowing mushrooms), so the ground shows a little in a light.
STYLES.night = {
    ...STYLES.grass,
    name: 'Mach hlbokého lesa',
    C: { soil: '#1e1a26', soilD: '#141119', soilL: '#2a2434', stone: '#4c5266', stoneL: '#6c7488', stoneD: '#343848',
        root: '#3a2e2a', m1: '#5e9a78', m2: '#3e7462', m3: '#2a5248', m4: '#1a3632', spore: '#8ff5e4', spore2: '#c8ff5a', cave: '#0e0c14' },
    tile (pos, v)
    {
        const { C } = this, g = STYLES.grass.tile.call({ C: { ...C, g1: C.m1, g2: C.m2, g3: C.m3, g4: C.m4, flower: C.spore, flower2: C.spore2 } }, { ...pos, top: false }, v);
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (hash(x, y, 31, v) < 0.05 && g[y][x] === C.soil) g[y][x] = C.root;
        if (pos.top) {
            // The moss: a cushion of round bumps (3-6 px deep), lit on top, dark at its lower edge.
            for (let x = 0; x < T; x++) {
                const bump = Math.round(1.5 + 1.5 * Math.sin((x + v * 3) * 0.8) + hash(x, 5, v));
                const depth = 3 + bump;
                for (let y = 0; y < depth; y++) g[y][x] = y === 0 ? (hash(x, 1, v) < 0.6 ? C.m1 : C.m2) : y === 1 ? C.m2 : y < depth - 1 ? C.m3 : C.m4;
            }
            if (v === 1) { g[1][4] = C.spore; g[2][11] = C.spore; }
            if (v === 2) { g[1][9] = C.spore2; }
            if (v === 3) { g[0][6] = C.spore; g[1][6] = C.m1; g[1][13] = C.spore; }
            if (pos.left || pos.right) { const x = pos.left ? 0 : T - 1; for (let y = 0; y < 4; y++) g[y][x] = C.m3; }
        }
        return g;
    }
};
// Planks of an old, rotting footbridge in the dark: blackened wood, moss on them, the rope gone grey.
CRUMBLE_STYLES.night = {
    ...CRUMBLE_STYLES.planks,
    name: 'Zhnité dosky v noci',
    C: { wood: '#4a3c3a', light: '#5e8a6c', dark: '#2c2224', gap: '#120d10', grain: '#3c302e', nail: '#8a8c96', rope: '#8c8678', ropeD: '#5a564c' }
};

// ── Up the hill at first light (level 7, M15): layered rock under a thick turf ──────────────────────────────────────
// The hill's rock in cool pre-dawn colours: slate strata (the rock style's waves) with no crystals, pebbles and a root
// instead; on top a grass mat with a ragged fringe (like the forest's grass), dew-pale tips, a pale flower here and there.
STYLES.hill = {
    name: 'Vrstvená skala s trávou (kopec)',
    C: { s1: '#4c5270', s2: '#5a6182', s3: '#41465f', s4: '#6a7194', crack: '#262939', lt: '#8890b4',
        t1: '#b4e6a4', t2: '#74b47c', t3: '#468466', t4: '#2c5a4c', flower: '#f4f0ff', flower2: '#ffc4cc',
        pebble: '#8c8478', pebbleL: '#b8ae9e', pebbleD: '#5e584e', root: '#5a4644', moss: '#4a6a6a', mossD: '#3e5660', cave: '#181a28' },
    tile (pos, v)
    {
        const { C } = this;
        // The rock style's moss patch (variant 3) in a dim, mossy shade, so the rock does not look strewn with leaves.
        const g = STYLES.rock.tile.call({ C: { ...C, t2: C.moss, t3: C.mossD } }, { ...pos, top: false }, v === 2 ? 0 : v);
        if (v === 2) {                                                                          // pebbles and a root
            blob(g, 5, 8, 2.2, 1.6, C.pebble, C.pebbleL, C.pebbleD);
            blob(g, 11, 11, 1.6, 1.2, C.pebble, C.pebbleL, C.pebbleD);
            for (const [x, y] of [[9, 4], [10, 5], [10, 6], [11, 7], [12, 7]]) g[y][x] = C.root;
        }
        if (pos.top) {
            // The turf: 4-6 rows with a ragged fringe hanging over the rock, a dew-pale top row.
            for (let x = 0; x < T; x++) {
                const hang = 4 + Math.floor(hash(x, 23, v) * 3);
                for (let y = 0; y < hang; y++) g[y][x] = y === 0 ? (hash(x, 29, v) < 0.7 ? C.t1 : C.t2) : y === 1 ? C.t2 : y < hang - 1 ? C.t3 : C.t4;
            }
            if (v === 1) { g[1][4] = C.flower; g[1][12] = C.flower2; }
            if (v === 3) { g[1][9] = C.flower; g[2][2] = C.t1; }
            if (pos.left || pos.right) { const x = pos.left ? 0 : T - 1; for (let y = 0; y < 4; y++) g[y][x] = C.t3; }
        }
        return g;
    },
    cave () { const g = blank(); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) g[y][x] = hash(x, y, 8) < 0.08 ? '#22243a' : this.C.cave; return g; }
};
// Brittle reddish rock of the scree, in the cold light before the sunrise (the rock crumble, cooled).
CRUMBLE_STYLES.hill = {
    ...CRUMBLE_STYLES.rock,
    name: 'Drobivá červenkastá skala (kopec)',
    C: { r: '#9a4a40', rl: '#c46a5c', rd: '#642a2a', top: '#e09a88', crack: '#2a1018', speck: '#b45c50' }
};

// ── Down the hill on a sled (level 8, M16): three bands, each with slopes ──────────────────────────────────────────────
// Step 8: one tileset of three bands stacked (BAND_TILES apart: the snowfield on the summit, melting snow lower down, the
// forest floor at the foot), each the whole layout (autotile block, variants, slope tiles). The map picks a band by column.
// The light is the hill top's first light: cold blue snow, the rock slate, the forest floor dark under the needles.
/** The snowfield: a thick snow cushion over the hill's slate (a drift hangs over the edges), sparkles and blue shadows. */
const SNOW = {
    name: 'Sneh na vrchu',
    C: { s1: '#4a5274', s2: '#586088', s3: '#3e4562', s4: '#677098', crack: '#252a40', lt: '#8890b8', moss: '#4a5a72', mossD: '#3c4a62',
        n1: '#f6faff', n2: '#e2eaf8', n3: '#c6d4ec', n4: '#9fb0d2', glint: '#ffffff', shadow: '#b4c4e2', twig: '#5a4a46',
        pebble: '#7a7c90', pebbleL: '#a4a8bc', pebbleD: '#54566a', cave: '#171a2a' },
    tile (pos, v)
    {
        const { C } = this;
        const g = STYLES.rock.tile.call({ C: { ...C, t2: C.moss, t3: C.mossD } }, { ...pos, top: false }, v === 2 ? 0 : v);
        if (v === 2) { blob(g, 6, 9, 2.4, 1.7, C.pebble, C.pebbleL, C.pebbleD); blob(g, 11, 12, 1.4, 1.1, C.pebble, C.pebbleL, C.pebbleD); }
        if (pos.top) {
            // The snow: 5-7 rows, a soft wavy lower rim, bright on top, blue in its shade.
            for (let x = 0; x < T; x++) {
                const depth = 5 + Math.round(1 + Math.sin((x + v * 5) * 0.55) + hash(x, 41, v) * 0.8);
                for (let y = 0; y < depth; y++) g[y][x] = y === 0 ? C.n1 : y < 3 ? (hash(x, y, 42, v) < 0.12 ? C.shadow : C.n2) : y < depth - 1 ? C.n3 : C.n4;
            }
            if (v === 1) { g[1][4] = C.glint; g[2][11] = C.glint; g[1][12] = C.shadow; }
            if (v === 2) { for (const [x, y] of [[3, 1], [4, 0], [5, 0], [6, 1], [5, 1]]) g[y][x] = C.twig; }       // a twig in the snow
            if (v === 3) { g[0][7] = C.glint; g[2][2] = C.glint; g[3][9] = C.shadow; }
            if (pos.left || pos.right) { const x = pos.left ? 0 : T - 1; for (let y = 0; y < 8; y++) g[y][x] = y < 6 ? C.n3 : C.n4; }
        }
        return g;
    },
    cave () { const g = blank(); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) g[y][x] = hash(x, y, 44) < 0.08 ? '#22263a' : this.C.cave; return g; }
};
/** Melting snow lower down: patches of old snow on wet dark earth, the first grass tips and wet stones showing through. */
const MELT = {
    name: 'Topiaci sa sneh',
    C: { soil: '#3a3040', soilD: '#2a2230', soilL: '#4a3e52', stone: '#7a7a8e', stoneL: '#a4a6ba', stoneD: '#54566a', root: '#5a4848',
        g1: '#a6c49a', g2: '#6c946e', g3: '#4a6c58', g4: '#34504a', flower: '#e8eef8', flower2: '#c8d4ec', cave: '#1a1622',
        n1: '#eef4fc', n2: '#d4def0', n3: '#aebcd8', wet: '#26202c', puddle: '#5a6a8e' },
    tile (pos, v)
    {
        const { C } = this, g = STYLES.grass.tile.call(this, pos, v);
        if (pos.top) {
            // Snow patches (several px wide) over the mat; where the snow is gone, the turf is dark with wet.
            for (let x = 0; x < T; x++) {
                const snow = noiseAt(x + v * 7, 45) > 0.42;
                if (snow) {
                    const depth = 2 + Math.round(noiseAt(x + v * 7, 46) * 2);
                    for (let y = 0; y < depth; y++) g[y][x] = y === 0 ? C.n1 : y < depth - 1 ? C.n2 : C.n3;
                } else if (hash(x, 47, v) < 0.25) g[0][x] = C.g1;
                g[4][x] = hash(x, 48, v) < 0.3 ? C.wet : g[4][x];
            }
            if (v === 3) { for (let x = 9; x < 13; x++) g[1][x] = C.puddle; }                // a little meltwater
        }
        return g;
    },
    cave () { return STYLES.grass.cave.call(this); }
};
/** The forest floor at the foot: needle litter and moss over dark loam, a cone, roots. Cool, before the sunrise. */
const NEEDLES = {
    name: 'Ihličie lesa pod kopcom',
    C: { soil: '#30283a', soilD: '#221c2a', soilL: '#40364a', stone: '#6c6a7e', stoneL: '#9896aa', stoneD: '#4a485a', root: '#5a4440',
        g1: '#8a6a4a', g2: '#6a4e3a', g3: '#4a382e', g4: '#342a28', flower: '#a07a50', flower2: '#5e8a5e', cave: '#16121c',
        needle: '#a47a50', needleD: '#5a402e', moss: '#4e7a5a', mossL: '#6e9a72', cone: '#7a5236', coneL: '#a8784a' },
    tile (pos, v)
    {
        const { C } = this, g = STYLES.grass.tile.call(this, { ...pos, top: false }, v);
        if (pos.top) {
            // The litter: 3-5 rows of brown needles crossing every way, moss cushions here and there.
            for (let x = 0; x < T; x++) {
                const depth = 3 + Math.floor(hash(x, 51, v) * 3);
                for (let y = 0; y < depth; y++) g[y][x] = y === depth - 1 ? C.g4 : hash(x, y, 52, v) < 0.3 ? C.needle : hash(x, y, 53, v) < 0.5 ? C.g2 : C.g3;
                if (noiseAt(x + v * 5, 54) > 0.62) { g[0][x] = C.mossL; g[1][x] = C.moss; }
            }
            for (let i = 0; i < 5; i++) {                       // single needles lying across
                const x = Math.floor(hash(i, 55, v) * (T - 3)), y = Math.floor(hash(i, 56, v) * 2);
                g[y][x] = C.needleD; g[y][x + 1] = C.needle; g[y + 1][x + 2] = C.needle;
            }
            if (v === 1) { for (const [x, y, c] of [[6, 0, C.coneL], [7, 0, C.cone], [6, 1, C.cone], [7, 1, C.coneL], [8, 1, C.cone]]) g[y][x] = c; }    // a cone
            if (pos.left || pos.right) { const x = pos.left ? 0 : T - 1; for (let y = 0; y < 4; y++) g[y][x] = C.g3; }
        }
        return g;
    },
    cave () { return STYLES.grass.cave.call(this); }
};
/** Smooth noise along x in [0, 1) that repeats every tile (so neighbouring tiles join). */
function noiseAt (x, seed)
{
    const cells = 4, gx = (((x % T) + T) % T) / (T / cells), x0 = Math.floor(gx), f = gx - x0;
    const v = i => hash(((i % cells) + cells) % cells, seed);
    const s = f * f * (3 - 2 * f);
    return v(x0) + (v(x0 + 1) - v(x0)) * s;
}
STYLES.sled = { name: 'Svah na sánkovanie (sneh, topiaci sa sneh, ihličie)', slopes: true, bands: [SNOW, MELT, NEEDLES] };

// ── Layout ───────────────────────────────────────────────────────────────────────────────────
const BLOCK = { top: 36, mid: 43, bottom: 50 };       // left index of each autotile row; +1 centre, +2 right
const CAVE = 40;
const FIRST_VARIANT = 9 * COLS;                        // variants start on row 9
const BAND_TILES = ROWS * COLS;                        // a banded style (the sled ride): each band a whole layout below the last
// Slope tiles (a style with `slopes`, M16 step 2) on rows 11–12: [left, right] = the surface's depth in px below the tile's
// top at its left and right edge (0 = the top, T = the bottom), linear between; everything under the surface is ground.
// Down = the surface falls to the right. 1:1 is one tile, 1:2 two, 1:4 four, in the order they follow on the slope.
const FIRST_SLOPE = 11 * COLS;
const SLOPE_TURF_PX = 6;                               // rows of the top tile (turf and its fringe) carried down the slope
const SLOPES = [
    [0, 16],                                    // down 1:1
    [0, 8], [8, 16],                            // down 1:2
    [0, 4], [4, 8], [8, 12], [12, 16],          // down 1:4
    [16, 0],                                    // up 1:1
    [16, 8], [8, 0],                            // up 1:2
    [16, 12], [12, 8], [8, 4], [4, 0]           // up 1:4
];

/**
 * A slope tile: the style's top tile (the turf) shifted down column by column to follow the surface, the middle tile's
 * ground under it, nothing above.
 */
function slopeTile (style, [left, right], seed)
{
    const top = style.tile({ top: true, bottom: false, left: false, right: false }, 0, seed);
    const mid = style.tile({ top: false, bottom: false, left: false, right: false }, 0, seed);
    const g = blank();
    for (let x = 0; x < T; x++) {
        const s = Math.round(left + (right - left) * (x + 0.5) / T);
        for (let y = s; y < T; y++) g[y][x] = y - s < SLOPE_TURF_PX ? top[y - s][x] : mid[y][x];     // the turf, the ground under it
    }
    return g;
}

function build (style)
{
    if (style.bands) {
        // One whole layout per band, BAND_TILES apart (gid + band × BAND_TILES).
        const out = { tiles: new Map(), variants: {}, slopes: style.slopes ? {} : undefined };
        style.bands.forEach((band, b) => {
            const one = build({ ...band, slopes: style.slopes });
            const at = b * BAND_TILES;
            for (const [i, grid] of one.tiles) out.tiles.set(i + at, grid);
            for (const [gid, list] of Object.entries(one.variants)) out.variants[Number(gid) + at] = list.map(g => g + at);
            if (one.slopes) for (const [gid, p] of Object.entries(one.slopes)) out.slopes[Number(gid) + at] = p;
        });
        return { ...out, bands: style.bands.length };
    }
    const tiles = new Map();
    for (const [rowName, start] of Object.entries(BLOCK)) {
        ['left', 'centre', 'right'].forEach((side, i) => {
            const pos = { top: rowName === 'top', bottom: rowName === 'bottom', left: side === 'left', right: side === 'right' };
            tiles.set(start + i, style.tile(pos, 0, start + i));
        });
    }
    tiles.set(CAVE, style.cave());
    // Variants of the three centre tiles (gid = index + 1).
    const variants = {};
    let next = FIRST_VARIANT;
    for (const [rowName, start] of Object.entries(BLOCK)) {
        const pos = { top: rowName === 'top', bottom: rowName === 'bottom', left: false, right: false };
        const gids = [];
        for (const v of [1, 2, 3]) { tiles.set(next, style.tile(pos, v, next)); gids.push(next + 1); next++; }
        variants[start + 2] = gids;          // key: gid of the plain centre tile (index start + 1, gid start + 2)
    }
    // Slope tiles (gid = index + 1 → [left, right]).
    const slopes = style.slopes ? {} : undefined;
    if (style.slopes) SLOPES.forEach((profile, i) => { tiles.set(FIRST_SLOPE + i, slopeTile(style, profile, FIRST_SLOPE + i)); slopes[FIRST_SLOPE + i + 1] = profile; });
    return { tiles, variants, slopes };
}

function png (tiles, cols = COLS, rows = ROWS)
{
    const w = cols * T, h = rows * T;
    const rgba = Buffer.alloc(w * h * 4);
    for (const [index, grid] of tiles) {
        const ox = (index % cols) * T, oy = Math.floor(index / cols) * T;
        grid.forEach((row, y) => row.forEach((c, x) => {
            if (!c) return;
            rgba.set([parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 255], ((oy + y) * w + ox + x) * 4);
        }));
    }
    const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => {
        const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
        const td = Buffer.concat([Buffer.from(type), data]);
        const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
        return Buffer.concat([len, td, c]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
    const raw = Buffer.alloc((w * 4 + 1) * h);
    for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const OUT = process.argv[2] ?? 'public/assets/own/tiles';
mkdirSync(OUT, { recursive: true });
for (const [key, style] of Object.entries(STYLES)) {
    const { tiles, variants, slopes, bands } = build(style);
    writeFileSync(`${OUT}/${key}.png`, png(tiles, COLS, ROWS * (bands ?? 1)));
    writeFileSync(`${OUT}/${key}.json`, JSON.stringify({ name: style.name, variants, ...(slopes ? { slopes } : {}), ...(bands ? { bands, bandTiles: BAND_TILES } : {}) }));
    console.log(`${OUT}/${key}.png  (${style.name})`);
}
for (const [key, style] of Object.entries(CRUMBLE_STYLES)) {
    const tiles = new Map(['left', 'mid', 'right'].map((side, i) => [i, style.tile(side)]));
    writeFileSync(`${OUT}/crumble-${key}.png`, png(tiles, 3, 1));
    console.log(`${OUT}/crumble-${key}.png  (${style.name})`);
}
