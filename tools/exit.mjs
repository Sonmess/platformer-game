// Project-owned cave exit art, drawn procedurally. Run: `node tools/exit.mjs [outDir] [variant…]` → exit-<variant>.png.
// The exit stands at the right end of the cave level: a wall of cave rock with an opening that looks out into the
// moonlit forest at dusk (the next level), and moonlight spilling in onto the floor. 96×208 px, anchored at its
// bottom-right corner on the floor at the level's right edge. Deterministic.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const W = 96, H = 208;

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────
const hash = (...n) => {
    let h = 2166136261;
    for (const v of n) { h ^= v + 0x9e3779b9; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; }
    return ((h >>> 0) % 100000) / 100000;
};
const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

function canvas (w = W, h = H)
{
    const data = Buffer.alloc(w * h * 4);
    const put = (x, y, hex, alpha = 1) => {
        x = Math.round(x); y = Math.round(y);
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const i = (y * w + x) * 4, [r, g, b] = rgb(hex);
        const a0 = data[i + 3] / 255, a = alpha + a0 * (1 - alpha);
        if (a === 0) return;
        data[i] = Math.round((r * alpha + data[i] * a0 * (1 - alpha)) / a);
        data[i + 1] = Math.round((g * alpha + data[i + 1] * a0 * (1 - alpha)) / a);
        data[i + 2] = Math.round((b * alpha + data[i + 2] * a0 * (1 - alpha)) / a);
        data[i + 3] = Math.round(a * 255);
    };
    const get = (x, y) => data[(y * w + x) * 4 + 3];
    return { data, put, get, w, h };
}

const ROCK = { r1: '#2c2a3a', r2: '#363447', r3: '#23212e', dark: '#17151f', rim: '#6a6680' };

/** Cave rock everywhere `inRock(x, y)` says, lumpy like the cave tiles, with a moonlit rim along the opening. */
function rock (c, inRock, inOpening, rimColour)
{
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!inRock(x, y)) continue;
        const n = hash(Math.floor(x / 3), Math.floor(y / 3), 41) * 0.6 + hash(x, y, 42) * 0.4;
        let col = n < 0.33 ? ROCK.r3 : n < 0.72 ? ROCK.r1 : ROCK.r2;
        const nearOpening = [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]].some(([dx, dy]) => inOpening(x + dx, y + dy));
        if (nearOpening) col = [[1, 0], [0, 1], [1, 1]].some(([dx, dy]) => inOpening(x + dx, y + dy)) ? rimColour : mix(col, rimColour, 0.4);
        c.put(x, y, col);
    }
}

/** A slanted shaft of moonlight: pixels between two lines, fading towards the floor's left end, dithered. */
function beam (c, [ax, ay], [bx, by], [cx, cy], [dx, dy], hex, alpha, onlyEmpty)
{
    const side = (px, py, x1, y1, x2, y2) => (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (onlyEmpty && c.get(x, y) > 0) continue;
        if (side(x, y, ax, ay, cx, cy) > 0 || side(x, y, bx, by, dx, dy) < 0) continue;
        if (y < Math.min(ay, by)) continue;
        const t = y / H;
        if ((x + y) % 2 === 0) c.put(x, y, hex, alpha * (0.6 + 0.4 * t));
    }
}

function stars (c, inOpening, count, seed, top = 0, bottom = H)
{
    for (let i = 0; i < count; i++) {
        const x = Math.floor(hash(i, seed) * W), y = top + Math.floor(hash(i, seed, 1) * (bottom - top));
        if (inOpening(x, y)) c.put(x, y, hash(i, seed, 2) < 0.3 ? '#ffffff' : '#c8d0f0');
    }
}

function moon (c, cx, cy, r, crescent, glow)
{
    for (let y = -r - glow; y <= r + glow; y++) for (let x = -r - glow; x <= r + glow; x++) {
        const d = Math.hypot(x, y);
        if (d <= r) {
            if (crescent && Math.hypot(x - r * 0.55, y - r * 0.25) < r * 0.85) continue;
            c.put(cx + x, cy + y, d > r - 1.2 ? '#e4dcb0' : (x + y) % 5 === 0 ? '#f8f2d4' : '#f4ecc8');
        } else if (glow && d <= r + glow && (x + y) % 2 === 0) {
            c.put(cx + x, cy + y, '#dfe6ff', 0.35 * (1 - (d - r) / glow));
        }
    }
}

/** Pine-like tree silhouettes against the sky, standing on y = ground. */
function trees (c, inOpening, ground, hex, seed, tall)
{
    for (let i = 0; i < 6; i++) {
        const tx = 40 + i * 10 + Math.floor(hash(i, seed) * 8), h = tall * (0.6 + hash(i, seed, 3) * 0.5);
        for (let y = 0; y < h; y++) {
            const half = Math.floor((y / h) * 6 * (0.7 + 0.3 * ((y % 6) / 6)));
            for (let dx = -half; dx <= half; dx++) if (inOpening(tx + dx, ground - h + y)) c.put(tx + dx, ground - h + y, hex);
        }
        for (let y = ground - 4; y < ground; y++) if (inOpening(tx, y)) c.put(tx, y, hex);
    }
    for (let y = ground; y < H; y++) for (let x = 0; x < W; x++) if (inOpening(x, y)) c.put(x, y, hex);
}

function sky (c, inOpening, stops)
{
    for (let y = 0; y < H; y++) {
        const t = y / H;
        let col = stops[0][1];
        for (let i = 1; i < stops.length; i++) {
            if (t <= stops[i][0]) { const [t0, c0] = stops[i - 1], [t1, c1] = stops[i]; col = mix(c0, c1, (t - t0) / (t1 - t0)); break; }
            col = stops[i][1];
        }
        for (let x = 0; x < W; x++) if (inOpening(x, y)) c.put(x, y, col);
    }
}

function fireflies (c, seed, count, area)
{
    for (let i = 0; i < count; i++) {
        const x = area.x + hash(i, seed) * area.w, y = area.y + hash(i, seed, 5) * area.h;
        c.put(x, y, '#f4ff9c');
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.put(x + dx, y + dy, '#d8ff6a', 0.35);
    }
}

// ── Level 1's way out (M12 step 6): a small hole at the foot of the rock, and the owl's tree ─────────────────────
// The level's own soil (the grass style of tools/tiles.mjs), so the face joins the ground tiles above and beside it.
const SOIL = { soil: '#3a2f45', soilD: '#2a2133', soilL: '#4e4160', stone: '#8a87a0', stoneL: '#b4b1c8', stoneD: '#5d5a72',
    root: '#6b5545', g1: '#a6e05a', g2: '#6cbf3c', g3: '#3e8a34', g4: '#245c2a', cave: '#1b1622' };
const HOLE = { W: 144, H: 96, FLOOR: 64, LEFT: 3, RIGHT: 31, ARCH_Y: 50, DARK_IN: 12 };

/** A pebble or stone: an ellipse lit from the top left. */
function stone (c, cx, cy, rx, ry)
{
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (d > 1) continue;
        const lit = (cx - x) / rx + (cy - y) / ry;
        c.put(x, y, d > 0.7 ? SOIL.stoneD : lit > 0.6 ? SOIL.stoneL : SOIL.stone);
    }
}

/**
 * The rock face at the end of level 1 with a small arched hole at its foot (144×96, anchored at the map's bottom-right;
 * the floor is row FLOOR). Drawn in front of the cat: the hole's mouth fades into darkness, so the cat running in
 * vanishes; the soil above joins the ground tiles of the rock's top.
 */
function hole ()
{
    const { W: w, H: h, FLOOR, LEFT, RIGHT, ARCH_Y, DARK_IN } = HOLE;
    const c = canvas(w, h);
    const cx = (LEFT + RIGHT) / 2, r = (RIGHT - LEFT) / 2;
    const inMouth = (x, y) => x >= LEFT && x <= RIGHT && y < FLOOR && (y >= ARCH_Y || Math.hypot(x - cx, y - ARCH_Y) <= r);
    const nearMouth = (x, y, d) => !inMouth(x, y) && [...Array(2 * d + 1).keys()].some(i => [...Array(2 * d + 1).keys()].some(j => inMouth(x + i - d, y + j - d)));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (inMouth(x, y)) continue;
        const n = hash(x, y, 11);
        c.put(x, y, n < 0.12 ? SOIL.soilD : n > 0.9 ? SOIL.soilL : SOIL.soil);
    }
    // Stones in the face, bigger ones round the mouth (its rim), a root or two.
    for (let i = 0; i < 26; i++) {
        const x = 8 + hash(i, 61) * (w - 12), y = 6 + hash(i, 62) * (h - 12);
        if (!nearMouth(x, y, 6) && !inMouth(x, y)) stone(c, x, y, 1.5 + hash(i, 63) * 2, 1.2 + hash(i, 64) * 1.4);
    }
    for (let a = Math.PI * 1.02; a <= Math.PI * 2.0; a += 0.36) stone(c, cx + Math.cos(a) * (r + 3), ARCH_Y + Math.sin(a) * (r + 3), 3, 2.3);
    for (const y of [ARCH_Y + 4, ARCH_Y + 10]) { stone(c, RIGHT + 4, y, 3, 2.5); stone(c, LEFT - 2, y, 2, 2.5); }
    for (const [x0, y0, len] of [[60, 20, 9], [104, 44, 7], [126, 12, 8]]) for (let k = 0; k < len; k++) c.put(x0 + Math.round(Math.sin(k / 2) * 1.5), y0 + k, SOIL.root);
    // The mouth: dim at the entrance, black a little way in (the cat fades into it).
    for (let y = 0; y < FLOOR; y++) for (let x = LEFT; x <= RIGHT; x++) {
        if (!inMouth(x, y)) continue;
        const left = [...Array(x - LEFT + 1).keys()].findIndex(k => inMouth(LEFT + k, y));
        const depth = x - (LEFT + Math.max(0, left));
        c.put(x, y, SOIL.cave, Math.min(1, 0.2 + depth / DARK_IN));
    }
    // Roots hanging into the mouth from the arch.
    for (const [x0, len] of [[12, 5], [19, 3], [24, 6]]) {
        const top = Math.ceil(ARCH_Y - Math.sqrt(Math.max(0, r * r - (x0 - cx) ** 2)));
        for (let k = 0; k < len; k++) c.put(x0 + (k > 2 ? 1 : 0), top + k, SOIL.root);
    }
    // The grass of the floor runs into the mouth a little; the face's left edge is the tiles' dark edge.
    for (let x = 0; x < LEFT + 8; x++) for (let y = FLOOR; y < FLOOR + 4; y++) c.put(x, y, y === FLOOR ? SOIL.g1 : y === FLOOR + 1 ? SOIL.g2 : SOIL.g3, x < LEFT + 4 ? 1 : 0.5);
    for (let y = 0; y < FLOOR; y++) if (!inMouth(0, y)) c.put(0, y, SOIL.soilD);
    return c;
}

/**
 * The old tree the owl sleeps in (64×240): a gnarled trunk from the ground up out of the view, roots at its foot, one
 * long branch to the right (the owl's perch: its top at TREE.BRANCH) and a shorter one high up to the left.
 */
const TREE = { W: 64, H: 240, TRUNK_X: 20, BRANCH: { x: 44, y: 128 } };
const BARK = { dark: '#2e2018', bark: '#4a3426', light: '#6b4c34', lit: '#8a6646', moss: '#3e8a34', mossL: '#6cbf3c', hole: '#140e0a' };
function owlTree ()
{
    const { W: w, H: h, TRUNK_X, BRANCH } = TREE;
    const c = canvas(w, h);
    const half = y => 5 + (y / h) * 3 + (y > h - 14 ? (y - (h - 14)) * 0.7 : 0);       // wider down, flaring into roots
    const wobble = y => Math.round(Math.sin(y / 23) * 1.5);
    const barkAt = (x, y, left, right) => {
        const t = (x - left) / Math.max(1, right - left), streak = hash(Math.floor(x / 2), Math.floor(y / 7), 81);
        return t < 0.18 ? BARK.dark : t > 0.82 ? BARK.lit : streak < 0.25 ? BARK.dark : streak > 0.8 ? BARK.light : BARK.bark;
    };
    for (let y = 0; y < h; y++) {
        const mid = TRUNK_X + wobble(y), hw = half(y), left = Math.round(mid - hw), right = Math.round(mid + hw);
        for (let x = left; x <= right; x++) c.put(x, y, barkAt(x, y, left, right));
    }
    // Branches: thick at the trunk, thinner out to the tip, bending up a little; bark lit on top.
    const branch = (x0, x1, yTop, thick, dir) => {
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
            const t = Math.abs(x - x0) / Math.abs(x1 - x0), th = Math.max(2, Math.round(thick * (1 - t * 0.6)));
            const top = yTop - Math.round(t * t * 4);
            for (let k = 0; k < th; k++) c.put(x, top + k, k === 0 ? BARK.lit : k === th - 1 ? BARK.dark : BARK.bark);
        }
        const tipY = yTop - 4, tipX = x1;
        for (let k = 1; k < 5; k++) c.put(tipX - dir * Math.floor(k / 2), tipY - k, BARK.bark);     // a twig up from the tip
    };
    branch(TRUNK_X + 4, w - 4, BRANCH.y, 6, 1);
    branch(TRUNK_X - 4, 3, 44, 4, -1);
    // Moss on the trunk and the branch, a knot hole, roots on the ground.
    for (let y = 120; y < 200; y++) for (let x = 0; x < w; x++) if (c.get(x, y) > 0 && hash(x, Math.floor(y / 3), 82) < 0.08 && x < TRUNK_X) c.put(x, y, BARK.moss);
    for (let x = TRUNK_X + 8; x < BRANCH.x + 10; x++) if (hash(x, 83) < 0.35) c.put(x, BRANCH.y, BARK.mossL);
    for (let y = 176; y < 184; y++) for (let x = TRUNK_X - 2; x <= TRUNK_X + 1; x++) if (Math.hypot(x - TRUNK_X + 0.5, y - 180) < 3.6) c.put(x, y, BARK.hole);
    return c;
}

// ── Level 2's way in (M12 step 7): the tunnel from level 1's hole opens high in the cave's left wall, and a slanted slab
// of rock, worn smooth, leads down from it; the cat slides down it and drops off its lip onto the floor ─────────────────
// 176×208, anchored with its bottom-left corner on the floor at the level's left edge (its top meets the ceiling tiles).
// The slab's top surface runs from TOP to LIP (the cat's feet slide along it: keep CAVE_SLIDE in constants.ts in sync).
const SLIDE = { W: 176, H: 208, TOP: { x: 14, y: 64 }, LIP: { x: 148, y: 182 }, HOLE: { x: 9, y: 50, rx: 14, ry: 15 } };
const SLIDE_ROCK = { worn: '#4c4962', polish: '#77738f', under: '#1d1b27' };
const PILLAR = { x: 124, half: 4 };
function caveSlide ()
{
    const { W: w, H: h, TOP, LIP, HOLE: O } = SLIDE;
    const c = canvas(w, h);
    const k = (LIP.y - TOP.y) / (LIP.x - TOP.x);
    const surface = x => TOP.y + (x - TOP.x) * k;                                   // the slab's top at x
    const thick = x => { const t = (x - TOP.x) / (LIP.x - TOP.x); return 15 + t * 5 + Math.sin(t * Math.PI) * 4; };     // sags a little in the middle
    const wallX = y => 7 + Math.round(Math.sin(y / 13) * 2 + Math.sin(y / 5) * 0.8);
    const inHole = (x, y) => ((x - O.x) / O.rx) ** 2 + ((y - O.y) / O.ry) ** 2 <= 1;
    const lipR = 9;                                                                 // the lip is rounded
    const inSlab = (x, y) => {
        if (x < 0 || x > LIP.x + lipR) return false;
        const top = surface(Math.min(x, LIP.x)), bottom = top + thick(Math.min(x, LIP.x));
        if (x > LIP.x) return Math.hypot(x - LIP.x, y - (LIP.y + lipR)) <= lipR + 0.5;
        // A rough column of rock under its middle holds it up.
        const col = Math.abs(x - PILLAR.x - Math.sin(y / 9) * 1.5) <= PILLAR.half + (y - top) / 20;
        if (col && y > top && y < h) return true;
        // Near the wall it grows out of the rock: a buttress under the slab.
        const buttress = x < 34 ? (34 - x) * 1.4 : 0;
        return y >= top && y <= bottom + buttress;
    };
    const rockCol = (x, y) => { const n = hash(Math.floor(x / 3), Math.floor(y / 3), 141) * 0.6 + hash(x, y, 142) * 0.4; return n < 0.33 ? ROCK.r3 : n < 0.72 ? ROCK.r1 : ROCK.r2; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const wall = x <= wallX(y) || (y < 8 && x < 26 - y * 2);                   // the left wall, a little overhang at the top
        if (inHole(x, y)) continue;
        if (!wall && !inSlab(x, y)) continue;
        let col = rockCol(x, y);
        if (inSlab(x, y) && !wall) {
            const top = surface(Math.min(x, LIP.x));
            const d = y - top;
            if (x <= LIP.x && d < 1) col = SLIDE_ROCK.polish;                       // the worn-smooth top, a sheen
            else if (x <= LIP.x && d < 3) col = (x + y) % 7 === 0 ? SLIDE_ROCK.polish : SLIDE_ROCK.worn;
            else if (!inSlab(x, y + 1)) col = SLIDE_ROCK.under;                     // its underside in shadow
        }
        c.put(x, y, col);
    }
    // The tunnel mouth: dark inside, darkest at the back (left), a rim of lighter rock round it.
    for (let y = O.y - O.ry - 2; y <= O.y + O.ry + 2; y++) for (let x = 0; x <= O.x + O.rx + 2; x++) {
        const d = ((x - O.x) / O.rx) ** 2 + ((y - O.y) / O.ry) ** 2;
        if (d <= 1) c.put(x, y, mix('#050409', ROCK.r3, Math.min(1, Math.max(0, (x - 2) / (O.rx * 2)) * 0.8)));
        else if (d <= 1.35 && c.get(x, y) > 0) c.put(x, y, d <= 1.15 ? ROCK.rim : mix(ROCK.r2, ROCK.rim, 0.45));
    }
    // A shadow on the floor under the slab, scree where things slid off its lip, a few drips of light on its edge.
    for (let x = 30; x < LIP.x + 12; x++) for (let y = h - 3; y < h; y++) if ((x + y) % 2 === 0) c.put(x, y, '#0c0b12', 0.35);
    for (const [x, y, rx, ry] of [[LIP.x + 14, h - 2, 2.5, 1.8], [LIP.x + 20, h - 1.5, 1.6, 1.3], [LIP.x + 6, h - 1.5, 1.8, 1.4], [LIP.x - 8, h - 1.5, 1.4, 1.1]]) {
        for (let yy = Math.floor(y - ry); yy <= y + ry; yy++) for (let xx = Math.floor(x - rx); xx <= x + rx; xx++) {
            const d = ((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2;
            if (d <= 1 && yy < h) c.put(xx, yy, d > 0.6 ? ROCK.r3 : (xx < x ? ROCK.rim : ROCK.r2));
        }
    }
    for (let i = 0; i < 5; i++) { const x = 40 + i * 22 + Math.floor(hash(i, 151) * 8); c.put(x, Math.round(surface(x)), '#9aa6e0'); }
    return c;
}

// ── Signs of the bear before level 2's tunnel (2026-12-11): world building, no line, no gameplay ──────────────
// Small props for Tiled points `prop` (CAVE.PROPS): gnawed bones on the floor, claw marks gouged in the cave wall behind,
// a tuft of brown fur snagged on a rock, a heap of branches dragged in for bedding. Feet on the bottom row.
const BONE = { light: '#d8d0bc', mid: '#b0a690', dark: '#6e6858', edge: '#2a2632' };
function bearBones ()
{
    const c = canvas(26, 10);
    const bone = (x0, y0, x1, y1) => {                                            // a long bone: a shaft with knobbly ends
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let i = 0; i <= n; i++) {
            const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
            c.put(x, y - 1, BONE.light); c.put(x, y, BONE.mid); c.put(x, y + 1, BONE.edge, 0.8);
        }
        for (const [x, y] of [[x0, y0], [x1, y1]]) for (const [dx, dy] of [[-1, -1], [-1, 1], [0, -2], [0, 2], [-1, 0]]) c.put(x + dx * Math.sign(x1 - x0 || 1), y + dy * 0.5, dy < 0 ? BONE.light : BONE.mid);
    };
    bone(2, 7, 15, 5);
    bone(9, 8, 21, 8);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) {                       // a few ribs, curved, half sunk in the dust
        const x = 17 + k * 2 + Math.round(i * 0.3), y = 4 + i;
        c.put(x, y, i < 2 ? BONE.light : BONE.mid); c.put(x + 1, y, BONE.dark, 0.6);
    }
    for (let x = 0; x < 26; x++) if (hash(x, 61) < 0.5) c.put(x, 9, ROCK.r1, 0.7); // dust round them
    return c;
}
function bearClaws ()
{
    const c = canvas(26, 30);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 24; i++) {                      // four gouges, a paw's width apart
        const x = 3 + k * 5 + i * 0.3 + Math.round(Math.sin(i / 4) * 0.6), y = 2 + i + k * 1.2;
        const end = i < 2 || i > 21, wide = i > 6 && i < 16;
        c.put(x + (wide ? 2 : 1), y, TUNNEL.scratchD, end ? 0.4 : 0.85);
        if (wide) c.put(x + 1, y, TUNNEL.scratch, 0.7);
        c.put(x, y, TUNNEL.scratch, end ? 0.35 : 0.85);
    }
    return c;
}
function bearFur ()
{
    const c = canvas(16, 12);
    for (let y = 5; y < 12; y++) for (let x = 0; x < 16; x++) {                     // a rock with a rounded top
        if (Math.hypot((x - 8) / 8, (y - 12) / 7) > 1) continue;
        const v = (x - 8) * 0.08 - (y - 8) * 0.1 + hash(x >> 1, y >> 1, 62) * 0.3;
        c.put(x, y, v > 0.25 ? ROCK.rim : v > 0 ? ROCK.r2 : v > -0.3 ? ROCK.r1 : ROCK.r3);
    }
    const tuft = ['..0.1..', '.01210.', '0120101', '.10120.', '..0.10.'];
    tuft.forEach((row, dy) => [...row].forEach((k, dx) => { if (k !== '.') c.put(5 + dx, 2 + dy, TUNNEL.fur[+k]); }));
    return c;
}
function bearBranches ()
{
    const c = canvas(34, 11);
    const twig = (x0, y0, x1, y1, col) => {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let i = 0; i <= n; i++) c.put(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, col);
    };
    const bark = ['#5a3e2a', '#7a5638', '#3e2a1c'];
    twig(1, 10, 30, 6, bark[0]); twig(2, 9, 30, 5, bark[1]);
    twig(5, 10, 26, 9, bark[2]); twig(8, 7, 33, 9, bark[0]);
    twig(14, 8, 11, 3, bark[1]); twig(22, 7, 25, 2, bark[0]); twig(19, 9, 16, 5, bark[2]);
    for (const [x, y] of [[11, 2], [12, 3], [25, 1], [26, 2], [16, 4]]) c.put(x, y, '#4a5a32');     // a few dry leaves left
    return c;
}

const PROPS = { 'owl-tree': owlTree, 'cave-slide': caveSlide, 'dawn-slide': dawnSlide, 'bear-bones': bearBones, 'bear-claws': bearClaws, 'bear-fur': bearFur, 'bear-branches': bearBranches };

// ── Variants ─────────────────────────────────────────────────────────────────────────────────
const VARIANTS = {
    // Level 1 (M12 step 6): the rock with a small hole the cat runs into, away from the owl.
    hole,
    // A: an arch in the end wall looking out on the forest at dusk, a crescent moon, light slanting in.
    arch: () => {
        const c = canvas();
        const inOpening = (x, y) => {
            if (x < 56 || x > 89 || y > H - 1) return false;
            const cx = 72.5, top = 44, r = 17;
            return y >= top + r || Math.hypot(x - cx, y - (top + r)) <= r;
        };
        const inRock = (x, y) => x >= 44 + Math.round(Math.sin(y / 9) * 2) && !inOpening(x, y);
        sky(c, inOpening, [[0, '#1d1d4a'], [0.45, '#4a3468'], [0.7, '#a35c62'], [0.85, '#d9906a']]);
        stars(c, inOpening, 20, 3, 40, 120);
        moon(c, 78, 70, 7, true, 0);
        trees(c, inOpening, 186, '#140f22', 7, 44);
        rock(c, inRock, inOpening, '#8e9ad0');
        beam(c, [60, 70], [88, 96], [0, 200], [36, 207], '#cdd6ff', 0.2, true);
        fireflies(c, 11, 6, { x: 4, y: 150, w: 50, h: 50 });
        return c;
    },
    // B: a wide, round mouth, a big full moon with a halo, a branch across it, mist rolling in along the floor.
    fullMoon: () => {
        const c = canvas();
        const inOpening = (x, y) => {
            if (y > H - 1) return false;
            const cx = 71, cy = 120, rx = 22, ry = 84;
            return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 || (y > 160 && x > 49 && x < 93);
        };
        const inRock = (x, y) => x >= 40 + Math.round(Math.sin(y / 7) * 3) && !inOpening(x, y);
        sky(c, inOpening, [[0, '#0b1230'], [0.5, '#1d2b58'], [0.85, '#3a4e82']]);
        stars(c, inOpening, 28, 5, 36, 140);
        moon(c, 70, 74, 11, false, 6);
        // A branch from the right rock across the top of the mouth, with a few leaves.
        for (let x = 52; x < 94; x++) {
            const y = 58 + Math.round(Math.sin(x / 6) * 2 + (94 - x) * 0.25);
            if (inOpening(x, y)) { c.put(x, y, '#0d0b18'); c.put(x, y + 1, '#0d0b18'); }
            if (x % 5 === 0 && inOpening(x, y + 3)) { c.put(x, y + 2, '#0d0b18'); c.put(x - 1, y + 3, '#0d0b18'); }
        }
        trees(c, inOpening, 192, '#0f1228', 9, 36);
        rock(c, inRock, inOpening, '#a9b8ea');
        beam(c, [52, 90], [80, 110], [4, 207], [48, 207], '#dfe6ff', 0.22, true);
        for (let y = 186; y < H; y++) for (let x = 0; x < W; x++) {               // mist along the floor
            const a = 0.32 * ((y - 186) / (H - 186)) * (0.6 + 0.4 * Math.sin(x / 5 + y));
            if (c.get(x, y) === 0 || (inOpening(x, y) && y > 196)) if ((x + y) % 2 === 0) c.put(x, y, '#b8c6ec', a);
        }
        return c;
    },
    // C: a tall, narrow crack; bright moonlight pours through it in rays fanning out over the floor, fireflies drift.
    crack: () => {
        const c = canvas();
        const crackHalf = y => 2 + Math.round(Math.abs(Math.sin(y / 11)) * 2) + Math.max(0, Math.round((y - 150) / 10));
        const crackX = y => 74 + Math.round(Math.sin(y / 17) * 3);
        const inOpening = (x, y) => y > 30 && y < H && Math.abs(x - crackX(y)) <= crackHalf(y);
        const inRock = (x, y) => x >= 28 + Math.round(Math.sin(y / 8) * 3) && !inOpening(x, y);
        sky(c, inOpening, [[0, '#9fb2ff'], [0.6, '#dce4ff'], [1, '#f4f2ff']]);
        rock(c, inRock, inOpening, '#c6d0ff');
        for (const [y0, x1, w] of [[60, 0, 10], [100, 2, 12], [140, 8, 16], [175, 24, 18]]) {
            beam(c, [crackX(y0), y0], [crackX(y0 + 12), y0 + 12], [x1, 207], [x1 + w, 207], '#e8eeff', 0.22, false);     // over the rock too: it lights it
        }
        fireflies(c, 13, 9, { x: 2, y: 110, w: 40, h: 90 });
        return c;
    }
};

// ── Level 2's end since M13 (step 7) ─────────────────────────────────────────────────────────
// The cave goes on: the end wall with a low, ragged mouth into the dark, deeper into the mountain (the bear's run, level
// 3, starts in there). No moon and no fireflies: only the cave's own dim light catches its rim. Three claw marks gouged
// in the rock above it, two more on its left jamb and a tuft of brown fur snagged on the rim hint at who lives inside.
// Same size and anchor as the arch (96×208, bottom-right on the floor at the level's right edge).
const TUNNEL = { rim: '#4d4a66', deep: ['#1a1826', '#121019', '#0b0a10', '#060509'], scratch: '#9a96b4', scratchD: '#100e16',
    fur: ['#6b4a32', '#8a6446', '#4a3222'] };
VARIANTS.tunnel = () => {
    const c = canvas();
    const cx = 67, top = 100, half = 19;                                            // the mouth: a rough round top, sides down to the floor
    const ragged = y => Math.round((hash(Math.floor(y / 4), 91) - 0.5) * 3);
    const inOpening = (x, y) => {
        if (y > H - 1 || y < top) return false;
        const r = half + ragged(y);
        if (y >= top + half) return Math.abs(x - cx) <= r + Math.max(0, Math.round((y - 180) / 9));   // wider at the floor
        return Math.hypot((x - cx) * 0.95, y - (top + half)) <= r;
    };
    const inRock = (x, y) => x >= 30 + Math.round(Math.sin(y / 9) * 3 + Math.sin(y / 23) * 2) && !inOpening(x, y);
    // The dark inside: darker the farther from the rim (the walls of the tunnel recede), the floor going on in a dim strip.
    const depth = (x, y) => {
        for (let d = 1; d < 14; d++) for (let a = 0; a < 16; a++) {
            const px = Math.round(x + Math.cos(a / 16 * Math.PI * 2) * d), py = Math.round(y + Math.sin(a / 16 * Math.PI * 2) * d);
            if (py < H && !inOpening(px, py)) return d;
        }
        return 14;
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!inOpening(x, y)) continue;
        const d = depth(x, y) + (hash(x, y, 92) - 0.5) * 2.5;
        c.put(x, y, d < 3 ? TUNNEL.deep[0] : d < 6 ? TUNNEL.deep[1] : d < 10 ? TUNNEL.deep[2] : TUNNEL.deep[3]);
        if (y >= H - 5 && Math.abs(x - cx) < half - (H - 1 - y) * 2 && (x + y) % 2 === 0) c.put(x, y, ROCK.r3, 0.6 - (H - 1 - y) * 0.1);
    }
    rock(c, inRock, inOpening, TUNNEL.rim);
    // Claw marks: three (or two) parallel gouges, each a pale scratch with a dark groove under it, thinning at both ends.
    const claws = (x0, y0, n, len, slope, gap) => {
        for (let k = 0; k < n; k++) for (let i = 0; i < len; i++) {
            const x = x0 + k * gap + i * 0.35, y = y0 + i + k * 1.5 + Math.round(Math.sin(i / 4) * 0.6);
            const px = Math.round(x + i * slope), end = i < 2 || i > len - 3;
            if (!inRock(px, y)) continue;
            const wide = i > len * 0.25 && i < len * 0.7;
            c.put(px + (wide ? 2 : 1), y, TUNNEL.scratchD, end ? 0.5 : 0.9);
            if (wide) c.put(px + 1, y, TUNNEL.scratch, 0.8);
            c.put(px, y, TUNNEL.scratch, end ? 0.45 : 0.95);
        }
    };
    claws(46, 50, 3, 20, 0.25, 6);                                                  // above the mouth
    claws(34, 128, 2, 14, 0.15, 6);                                                 // on its left jamb, lower
    claws(76, 74, 3, 12, 0.2, 5);                                                   // a smaller set to the right
    // The tuft of fur caught on the rim, at the top left of the mouth.
    const tuft = ['.0.1..', '010210', '120101', '.0120.', '.1.02.', '..0.1.', '...0..'];
    tuft.forEach((row, dy) => [...row].forEach((k, dx) => { if (k !== '.') c.put(49 + dx, 107 + dy, TUNNEL.fur[+k]); }));
    // A few pebbles kicked out onto the floor in front of the mouth.
    for (const [x, w] of [[44, 3], [49, 2], [58, 2]]) for (let i = 0; i < w; i++) { c.put(x + i, H - 1, ROCK.rim); c.put(x + i, H - 2, i ? ROCK.r2 : ROCK.r1); }
    return c;
};

// ── Level 3, the dusk forest ─────────────────────────────────────────────────────────────────
// The cave seen from outside, where level 3 starts (80×144, anchored on the floor at the level's left edge): a mound of
// cave rock with the dark mouth the cat came out of, lit violet by the dusk along its right side, grass on top.
VARIANTS.caveMouth = () => {
    const c = canvas(80, 144);
    const outline = y => Math.round(70 - Math.max(0, (60 - y)) * 0.55 + Math.sin(y / 6) * 2);          // right edge of the mound
    const top = x => Math.round(28 + Math.pow(x / 80, 2) * 24 + Math.sin(x / 5) * 2);                    // its top edge
    const mouth = (x, y) => { const cx = 36, base = 143, r = 22; return y > base - 34 && (y >= base - 34 + r ? Math.abs(x - cx) <= r * 0.8 : Math.hypot(x - cx, y - (base - 34 + r)) <= r); };
    for (let y = 0; y < 144; y++) for (let x = 0; x < 80; x++) {
        if (y < top(x) || x > outline(y)) continue;
        if (mouth(x, y)) {                                                     // the dark way in, a faint glow deep inside
            const d = Math.hypot(x - 36, y - 130) / 30;
            c.put(x, y, d < 0.35 ? '#1d1a2c' : '#0d0b14');
            continue;
        }
        const n = hash(Math.floor(x / 3), Math.floor(y / 3), 71) * 0.6 + hash(x, y, 72) * 0.4;
        let col = n < 0.33 ? ROCK.r3 : n < 0.72 ? ROCK.r1 : ROCK.r2;
        if (x >= outline(y) - 1 || mouth(x + 1, y) || mouth(x - 1, y) || mouth(x, y + 1)) col = '#8a86b8';   // dusk light on the edges
        else if (hash(x, y, 73) < 0.03) col = '#5d6f93';
        c.put(x, y, col);
    }
    for (let x = 0; x < 80; x++) {                                             // grass and a few tufts along the top
        const t = top(x);
        if (x > outline(t)) continue;
        for (let k = 0; k < 3; k++) c.put(x, t + k, k === 0 ? '#8fdcbc' : k === 1 ? '#55a48e' : '#317068');
        if (hash(x, 74) < 0.25) c.put(x, t - 1, '#55a48e');
    }
    return c;
};

// The lake where level 3 ends (160×112, anchored at the level's bottom-right corner): still dark water from the shore
// (col 190) to the edge, the moon's reflection, reeds by the shore, and a little rowboat moored to a post, a lantern
// glowing in it — the cat jumps in and the level is done. The water surface is 80 px from the top (the floor's height).
VARIANTS.lake = () => {
    const c = canvas(160, 112);
    const surface = 80;
    for (let y = surface; y < 112; y++) for (let x = 0; x < 160; x++) {                // water, darker deeper down
        const t = (y - surface) / 32;
        c.put(x, y, t < 0.15 ? '#3e3a6e' : t < 0.45 ? '#2a2650' : '#1b1838');
        if (y > surface + 2 && hash(x, y, 81) < 0.04) c.put(x, y, '#4c4884');          // ripples
    }
    for (let x = 0; x < 160; x++) if ((x + Math.floor(x / 7)) % 3 !== 0) c.put(x, surface, '#6a66a8');   // the surface's shine
    for (let k = 0; k < 9; k++) {                                                       // the moon's broken reflection
        const y = surface + 4 + k * 3, half = 6 - Math.floor(k / 2), cx = 118 + (k % 2 ? 2 : -1);
        for (let x = cx - half; x <= cx + half; x++) if ((x + k) % 3 !== 0) c.put(x, y, '#e8e2bc', 0.75 - k * 0.06);
    }
    for (let i = 0; i < 6; i++) {                                                       // reeds at the shore
        const x = 3 + i * 2, h = 10 + Math.floor(hash(i, 82) * 10);
        for (let y = surface - h; y < surface + 2; y++) c.put(x + (y < surface - h + 3 ? 1 : 0), y, '#2f5a48');
        c.put(x + 1, surface - h, '#6a4a3a'); c.put(x + 1, surface - h + 1, '#6a4a3a');  // a cattail
    }
    // The mooring post at the shore and its rope to the boat.
    for (let y = surface - 14; y < surface + 6; y++) { c.put(1, y, '#4a3524'); c.put(2, y, '#6e5038'); }
    for (let x = 3; x < 20; x++) c.put(x, surface - 11 + Math.round(Math.sin((x - 3) / 16 * Math.PI) * 3), '#cfc4a4');
    // The boat: a wooden hull (cols 191-193 = x 16..64), riding on the water, a plank seat and a lantern on a pole.
    const bx0 = 18, bx1 = 62, deck = surface - 6;
    for (let y = deck; y <= surface + 3; y++) {
        const inset = Math.round((y - deck) * 0.9);
        for (let x = bx0 + inset; x <= bx1 - inset; x++) {
            const edge = x === bx0 + inset || x === bx1 - inset || y === surface + 3;
            c.put(x, y, edge ? '#3a2a22' : y === deck ? '#a8835a' : (y - deck) % 3 === 0 ? '#6e5038' : '#85623f');
        }
    }
    for (let x = bx0 - 1; x <= bx1 + 1; x++) c.put(x, deck - 1, '#c79c66');              // the gunwale, lit
    for (let x = 34; x <= 46; x++) c.put(x, deck + 1, '#c79c66');                         // the seat
    for (let y = deck - 16; y < deck; y++) c.put(56, y, '#4a3524');                       // the lantern pole
    for (let y = deck - 20; y <= deck - 15; y++) for (let x = 54; x <= 58; x++) c.put(x, y, y === deck - 20 || x === 54 || x === 58 ? '#3a2a22' : '#ffd27a');
    for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) {                    // its warm glow
        const d = Math.hypot(x, y);
        if (d > 3 && d < 10 && (x + y) % 2 === 0) c.put(56 + x, deck - 17 + y, '#ffd27a', 0.18 * (1 - d / 10));
    }
    for (let x = bx0 + 2; x < bx1 - 2; x++) if (x % 4 !== 0) c.put(x, surface + 5, '#6a66a8', 0.6);   // ripple under the boat
    return c;
};

// The edge of the deep woods where level 4 ends since M14 (step 2; 128×272 = the map's height, anchored at its bottom-right corner,
// drawn in front of the cat): a wall of huge trunks under a canopy so thick no moonlight gets through. The path runs on
// behind the near trunk into the dark gap between the trunks, so the cat walking in fades out and is gone (the goal,
// cols 196-198 = x 64..111, is all dark). The floor's top is 32 px above the image's bottom (row 15 of the map).
const WOODS = { W: 128, H: 272, FLOOR: 240, TRUNK: { x0: 24, x1: 47 }, FADE: { x0: 46, x1: 70 }, GAP_TOP: 148,
    dark: '#05040a', far: '#0d0b16', bark: ['#1a1524', '#241d31', '#2f2740'], rim: '#6c6aa4', rimD: '#47466e',
    leaf: ['#0b1211', '#111c1a', '#172622'], leafL: '#284238', leafRim: '#436a58', fern: '#2c5a52', fernL: '#55a48e', root: '#211a2c' };
VARIANTS.woods = () => {
    const { W: w, H: h, FLOOR, TRUNK, FADE, GAP_TOP } = WOODS;
    const c = canvas(w, h);
    // How dark the gap is at x (0 at its left edge → 1 by FADE.x1), stepped and dithered so it reads as pixel art.
    const level = (x, y) => {
        const t = Math.min(Math.max((x - FADE.x0) / (FADE.x1 - FADE.x0), 0), 1);
        const steps = 5, s = Math.floor(t * steps), frac = t * steps - s;
        return Math.min(1, (s + (((x * 3 + y * 5) % 4) / 4 < frac ? 1 : 0)) / steps);
    };
    // The gap's top: an uneven arch of low branches between the trunks.
    const gapTop = x => GAP_TOP + Math.round(Math.sin(x / 9) * 5 + Math.max(0, 70 - x) * 0.35);
    for (let y = 0; y < h; y++) for (let x = FADE.x0; x < w; x++) {
        if (y < gapTop(x)) continue;
        const a = level(x, y);
        if (a > 0) c.put(x, y, WOODS.dark, a);
    }
    // Far trunks deep in the dark, barely there.
    for (const [tx, tw] of [[84, 7], [104, 9], [121, 6]]) {
        for (let y = GAP_TOP - 10; y < FLOOR + 4; y++) for (let x = tx; x < tx + tw; x++) if (hash(x, y, 91) < 0.85) c.put(x, y, WOODS.far);
    }
    // The canopy: round clumps of leaves, top rows first so the lower ones overlap them; it hangs lower toward the right
    // (over the gap), its left edge is the clumps' own outline (none crosses the image's edge). Each clump is lit along its
    // upper-left rim by the moon above the trees and dark along its bottom.
    const canopyBottom = x => x < TRUNK.x0 - 4 ? 64 + Math.round(x * 0.9) : gapTop(x) - 4;
    for (let row = 0, cy = -6; cy < GAP_TOP; row++, cy += 9) {
        for (let k = 0, cx = 0; cx < w + 12; k++) {
            const r = 7 + Math.floor(hash(row, k, 92) * 5);
            cx = (k === 0 ? Math.max(r + 1, 34 - cy * 0.45) : cx) + 6 + Math.floor(hash(row, k, 93) * 6);
            const x0 = Math.round(cx + (row % 2) * 4), y0 = cy + Math.floor(hash(row, k, 94) * 5);
            if (x0 - r < 1 || y0 > canopyBottom(x0) - r * 0.6) continue;
            for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
                const d = Math.hypot(dx, dy * 1.15);
                if (d > r - (hash(x0 + dx, y0 + dy, 95) < 0.3 ? 1 : 0)) continue;
                const n = hash(Math.floor((x0 + dx) / 3), Math.floor((y0 + dy) / 3), 96) * 0.5 + hash(x0 + dx, y0 + dy, 97) * 0.5;
                let col = WOODS.leaf[d > r * 0.7 && dy > 0 ? 0 : n < 0.45 ? 1 : 2];
                if (d > r - 1.5 && dx + dy < -r * 0.6) col = hash(x0 + dx, y0 + dy, 98) < 0.25 ? WOODS.leafRim : WOODS.leafL;
                c.put(x0 + dx, y0 + dy, col);
            }
        }
    }
    // The near trunk: huge, rough bark, moonlight on its left edge, roots spreading over the floor.
    for (let y = 0; y < FLOOR + 2; y++) {
        const flare = y > FLOOR - 30 ? Math.round(Math.pow((y - (FLOOR - 30)) / 30, 2) * 10) : 0;
        const x0 = TRUNK.x0 - flare + Math.round(Math.sin(y / 13) * 1), x1 = TRUNK.x1 + Math.round(flare * 0.6);
        for (let x = x0; x <= x1; x++) {
            const n = hash(Math.floor(x / 2), Math.floor(y / 5), 99) * 0.7 + hash(x, y, 100) * 0.3;
            let col = WOODS.bark[n < 0.3 ? 0 : n < 0.75 ? 1 : 2];
            if ((x - x0) % 6 === 3 && hash(x, Math.floor(y / 9), 103) < 0.7) col = WOODS.bark[0];       // the bark's furrows
            if (x === x0) col = WOODS.rim;
            else if (x === x0 + 1) col = WOODS.rimD;
            else if (x >= x1 - 1) col = WOODS.bark[0];
            c.put(x, y, col);
        }
    }
    for (const [dir, len, seed] of [[-1, 22, 1], [1, 18, 2], [-1, 12, 3]]) {                  // roots over the floor
        const sx = dir < 0 ? TRUNK.x0 - 4 : TRUNK.x1 + 4;
        for (let i = 0; i < len; i++) {
            const x = sx + dir * i, y = FLOOR - 1 + Math.round(i / len * 2 + Math.sin(i / 3 + seed) * 0.6);
            c.put(x, y, WOODS.root); c.put(x, y - 1, i < len / 2 ? WOODS.root : WOODS.rimD);
        }
    }
    // A low branch from the near trunk over the gap.
    for (let i = 0; i < 30; i++) {
        const x = TRUNK.x1 + i, y = GAP_TOP + 6 - Math.round(i * 0.25 + Math.sin(i / 4) * 1.5);
        for (let k = 0; k < (i < 15 ? 3 : 2); k++) c.put(x, y + k, k === 0 ? WOODS.rimD : WOODS.bark[1]);
    }
    // Ferns at the trunk's foot and left of it (a few px over the floor, in front of the cat's paws).
    for (let i = 0; i < 7; i++) {
        const fx = 4 + i * 6 + Math.floor(hash(i, 101) * 4), fh = 6 + Math.floor(hash(i, 102) * 6);
        for (let k = 0; k < fh; k++) {
            const y = FLOOR - k, spread = Math.round(k * 0.5);
            c.put(fx - spread, y - Math.round(k * 0.3), k % 2 ? WOODS.fern : WOODS.fernL);
            c.put(fx + spread, y - Math.round(k * 0.3), k % 2 ? WOODS.fernL : WOODS.fern);
        }
    }
    return c;
};

// The jetty where level 5 starts (136×96, anchored at the level's bottom-left corner): the boat from the river moored at
// the left edge, a plank jetty to the bank (col 8), still water before dawn under both. The map has one row of tiles
// under the boat and the jetty (cols 0-7, row 15) for the cat to stand on; this art covers them completely (opaque from
// the deck down, x < 128). The deck's top is 64 px from the image top (the floor's height), the water 5 px lower.
VARIANTS.jetty = () => {
    const c = canvas(136, 96);
    const deck = 64, surface = 69, bank = 128;
    const WOOD = { lit: '#d9b27c', top: '#b48a5c', side: '#8a6440', dark: '#5a3f2a', edge: '#33241a' };
    for (let y = deck; y < 96; y++) for (let x = 0; x < bank; x++) {                     // water before dawn, darker deeper
        const t = (y - surface) / (96 - surface);
        c.put(x, y, y < surface ? '#232a4e' : t < 0.15 ? '#3a4374' : t < 0.5 ? '#283058' : '#1a1f3e');
        if (y > surface + 2 && hash(x, y, 91) < 0.04) c.put(x, y, '#4a5488');           // ripples
    }
    for (let x = 0; x < bank; x++) if ((x + Math.floor(x / 9)) % 3 !== 0) c.put(x, surface, '#6c78b0');   // the shine
    for (let k = 0; k < 6; k++) {                                                       // the first pink of dawn on the water
        const y = surface + 4 + k * 4, cx = 88 + (k % 2 ? 3 : -2), half = 7 - k;
        for (let x = cx - half; x <= cx + half; x++) if ((x + k) % 3 !== 0) c.put(x, y, '#e0a8b8', 0.5 - k * 0.06);
    }
    // The boat (from the river), moored at the left edge, its stern cut by the edge: hull from the deck's height down
    // into the water, a lit gunwale level with the jetty, the plank seat, the lantern on its pole still glowing.
    // The gunwale sweeps up toward the bow (right) and the stern (cut by the edge); the hull is planked, darker below.
    const bx1 = 44, keel = surface + 6;
    const rim = x => deck - 4 - Math.round(Math.pow(Math.max(0, x - 30) / 14, 2) * 6) - (x < 4 ? 4 - x : 0);
    const bowAt = y => bx1 - Math.round(Math.pow(Math.max(0, y - (deck - 2)) / (keel - deck + 2), 1.6) * 16);   // the stem curves in below
    for (let y = deck - 10; y <= keel; y++) for (let x = 0; x <= bowAt(y); x++) {
        if (y < rim(x)) continue;
        const outline = x === bowAt(y) || y === keel || y === rim(x);
        const strake = (y - deck) % 4 === 0;
        c.put(x, y, outline ? WOOD.edge : y === rim(x) + 1 ? WOOD.lit : y > surface ? WOOD.dark : strake ? WOOD.dark : y < deck ? WOOD.top : WOOD.side);
    }
    for (let x = 0; x <= bx1; x++) if (x % 11 === 5 && rim(x) + 2 < surface) c.put(x, rim(x) + 2, WOOD.edge);     // rivets
    for (let y = deck - 22; y < rim(6); y++) c.put(6, y, WOOD.dark);                      // the lantern pole at the stern
    for (let y = deck - 26; y <= deck - 21; y++) for (let x = 4; x <= 8; x++) c.put(x, y, y === deck - 26 || x === 4 || x === 8 ? WOOD.edge : '#ffd27a');
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) {                         // its glow, fainter than at night
        const d = Math.hypot(x, y);
        if (d > 3 && d < 9 && (x + y) % 2 === 0) c.put(6 + x, deck - 23 + y, '#ffd27a', 0.14 * (1 - d / 9));
    }
    for (let x = 2; x < bx1 - 2; x++) if (x % 4 !== 0) c.put(x, keel + 2, '#6c78b0', 0.6);   // a ripple along the hull
    // The jetty: planks from the boat to the bank, on posts in the water.
    for (const px of [46, 84, 120]) for (let y = deck + 3; y < 92; y++) {
        c.put(px, y, WOOD.dark); c.put(px + 1, y, WOOD.side); c.put(px + 2, y, WOOD.edge);
        if (y === surface + 1) for (let x = px - 2; x <= px + 4; x++) c.put(x, y, '#8a96c8', 0.7);   // a ripple round the post
    }
    for (let x = 40; x < 134; x++) {
        const seam = (x - 40) % 9 === 0;
        c.put(x, deck, seam ? WOOD.side : WOOD.lit);
        c.put(x, deck + 1, seam ? WOOD.dark : WOOD.top);
        c.put(x, deck + 2, seam ? WOOD.dark : WOOD.side);
        if (x < bank) c.put(x, deck + 3, WOOD.edge);                                    // its shadow on the water
    }
    // The mooring post on the jetty and the rope to the boat's bow.
    for (let y = deck - 9; y < deck; y++) { c.put(50, y, WOOD.side); c.put(51, y, WOOD.top); c.put(52, y, WOOD.edge); }
    c.put(50, deck - 10, WOOD.lit); c.put(51, deck - 10, WOOD.lit);
    for (let x = 41; x < 50; x++) c.put(x, deck - 7 + Math.round(Math.sin((x - 41) / 9 * Math.PI) * 2), '#cfc4a4');
    return c;
};

// ── The dawn's way in (2026-12-19; the foot of the hill `hilltop` since M15 until then): the last bank of the hill the cat
// came down in levels 7 and 8, its grass wet with dew; the cat slides down it on its belly like down level 2's rock and
// drops off the lip of turf onto the floor ─────────────────────────────────────────────────────────────────────────────
// 160×112, anchored with its bottom-left corner on the floor at the level's left edge, behind the cat.
// The bank's top runs straight from TOP to LIP (the cat's feet slide along it: keep the dawn's `slide` in constants.ts in sync).
const DAWN_SLIDE = { W: 160, H: 112, TOP: { x: 10, y: 22 }, LIP: { x: 122, y: 90 } };
function dawnSlide ()
{
    const { W: w, H: h, TOP, LIP } = DAWN_SLIDE;
    const c = canvas(w, h);
    // The dawn's colours (tools/tiles.mjs): dewy grass over warm earth in thin layers of stone.
    const C = { soil: '#5a3e38', soilD: '#40292a', soilL: '#74524a', stone: '#a8988c', stoneL: '#d8c8b8', stoneD: '#7a6a60',
        g1: '#c8f080', g2: '#88cc58', g3: '#4c9a44', g4: '#2e6a3a', slick: '#a8e07c', dew: '#e8fbff', dewB: '#9ad8f0',
        root: '#3a2622', daisy: '#ffffff', peach: '#ffc8a0' };
    const k = (LIP.y - TOP.y) / (LIP.x - TOP.x);
    const lipR = 5;                                                                 // the turf's lip is rounded
    const bankX = y => LIP.x + 2 - Math.round((y - LIP.y) * 0.12 + Math.sin(y / 4) * 1.2);     // the earth under the lip, cut back a little
    // The surface: the hill's shoulder off the top-left, then the straight bank down to the lip.
    const top = x => x < TOP.x ? TOP.y - Math.round((TOP.x - x) * 0.35) : x <= LIP.x ? TOP.y + (x - TOP.x) * k : LIP.y + lipR - Math.sqrt(Math.max(0, lipR * lipR - (x - LIP.x) ** 2));
    const inHill = (x, y) => {
        if (x <= LIP.x + lipR && y >= top(x) && y <= LIP.y + lipR) return x <= LIP.x || Math.hypot(x - LIP.x, y - (LIP.y + lipR)) <= lipR + 0.5 || y >= LIP.y + lipR;
        return y > LIP.y + lipR && x <= bankX(y);
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!inHill(x, y)) continue;
        const surf = Math.floor(top(Math.min(x, LIP.x + lipR)));
        const d = y - surf;
        const wave = Math.round(Math.sin(x / 7) * 2 + hash(Math.floor(x / 5), 7) * 2);
        const band = (y + wave) % 14 < 3 && hash(Math.floor(x / 4), Math.floor((y + wave) / 14), 8) < 0.7;
        const n = hash(Math.floor(x / 2), Math.floor(y / 2), 31);
        let col = band ? (n < 0.55 ? C.stoneD : n > 0.92 ? C.stoneL : C.stone) : (n < 0.3 ? C.soilD : n > 0.8 ? C.soilL : C.soil);
        const onBank = x >= TOP.x && x <= LIP.x;
        if (d === 0) col = onBank ? C.slick : C.g1;                                 // the slide's track: the grass pressed flat and shining
        else if (d === 1) col = onBank && hash(x, 4) < 0.5 ? C.g1 : C.g2;
        else if (d === 2) col = C.g2;
        else if (d === 3) col = hash(x, 5) < 0.75 ? C.g3 : C.g2;
        else if (d === 4) col = hash(x, 6) < 0.6 ? C.g4 : C.g3;
        else if (d === 5 && hash(x, 9) < 0.35) col = C.g4;
        if (!inHill(x + 1, y) && y > LIP.y + 2 && x > LIP.x - 4) col = C.soilD;    // the bank's face in shadow
        c.put(x, y, col);
    }
    // Roots hanging from under the lip, the turf curling over it.
    for (const [rx, len] of [[LIP.x - 1, 7], [LIP.x + 2, 4], [LIP.x - 4, 5]]) {
        for (let i = 0; i < len; i++) c.put(rx + Math.round(Math.sin(i / 2) * 0.7), LIP.y + lipR + 1 + i, C.root);
    }
    // Dew drops on the grass: bright dots along the surface, more on the shoulder (where nothing slid).
    for (let x = 2; x < LIP.x + lipR; x++) {
        const t = Math.floor(top(x));
        if (hash(x, 71) < (x < TOP.x + 8 ? 0.35 : 0.14)) c.put(x, t + (hash(x, 72) < 0.5 ? 1 : 2), hash(x, 73) < 0.6 ? C.dew : C.dewB);
    }
    // Tufts and flowers on the shoulder and along the bank's edges (not on the track itself), a tuft at the lip.
    for (let x = 1; x < LIP.x; x += 4) {
        if (x > TOP.x + 6 && hash(x, 60) < 0.55) continue;
        const t = Math.floor(top(x)), tall = 2 + Math.floor(hash(x, 61) * 3);
        for (let k2 = 1; k2 <= tall; k2++) { c.put(x, t - k2, k2 === tall ? C.g1 : C.g2); if (k2 < tall - 1) c.put(x + 1, t - k2 + 1, C.g3); }
        if (hash(x, 62) < 0.35) { c.put(x + 2, t - 2, hash(x, 63) < 0.5 ? C.daisy : C.peach); c.put(x + 2, t - 1, C.g3); }
    }
    for (let k2 = 1; k2 <= 3; k2++) { c.put(LIP.x + 3, LIP.y + 1 - k2, k2 === 3 ? C.g1 : C.g2); c.put(LIP.x + 5, LIP.y + 2 - k2, C.g2); }
    // Grass at the bank's foot, clods knocked off the lip, a few pebbles on the floor.
    for (let x = 0; x < bankX(h - 1) + 4; x++) if (hash(x, 81) < 0.5) c.put(x, h - 1 - (hash(x, 82) < 0.4 ? 1 : 0), C.g2);
    for (const [px, size] of [[LIP.x + 10, 2], [LIP.x + 16, 1], [LIP.x + 24, 2], [LIP.x + 31, 1]]) {
        for (let y = h - size; y < h; y++) for (let x = px; x < px + size + 1; x++) c.put(x, y, y === h - size ? C.stoneL : C.stoneD);
    }
    return c;
}

// ── PNG ──────────────────────────────────────────────────────────────────────────────────────
function png ({ data, w: W = 96, h: H = 208 })
{
    const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, body) => {
        const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
        const td = Buffer.concat([Buffer.from(type), body]);
        const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
        return Buffer.concat([len, td, c]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
    const raw = Buffer.alloc((W * 4 + 1) * H);
    for (let y = 0; y < H; y++) data.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const OUT = process.argv[2] ?? 'public/assets/own/exit';
mkdirSync(OUT, { recursive: true });
// Level 2 used 'arch' (chosen 2026-11-20) until M13 put the bear's run after it ('tunnel'); name others to render them too: node tools/exit.mjs <outDir> fullMoon crack
const names = process.argv.slice(3).length ? process.argv.slice(3) : ['arch', 'tunnel', 'caveMouth', 'lake', 'woods', 'jetty', 'hole', 'owl-tree', 'cave-slide', 'dawn-slide', 'bear-bones', 'bear-claws', 'bear-fur', 'bear-branches'];
for (const [name, draw] of Object.entries(VARIANTS).filter(([n]) => names.includes(n))) {
    const c = draw();
    writeFileSync(`${OUT}/exit-${name}.png`, png(c));
    console.log(`${OUT}/exit-${name}.png  ${c.w}×${c.h}`);
}
// Props that are not a level's way out (the owl's tree, M12) keep their own names.
for (const [name, draw] of Object.entries(PROPS).filter(([n]) => names.includes(n))) {
    const c = draw();
    writeFileSync(`${OUT}/${name}.png`, png(c));
    console.log(`${OUT}/${name}.png  ${c.w}×${c.h}`);
}
