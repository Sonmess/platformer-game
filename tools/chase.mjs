// Project-owned art for the bear's run (level 3, M13 step 5), drawn procedurally. Run: `node tools/chase.mjs [outDir]` →
// PNGs in public/assets/own/chase/. Everything is seen from in front, as the eye in front of the running cat sees it:
// the cat running toward the viewer (run ×2, jump, stumble, hurt; sneaking ×2 and looking back for the den, step 8), the
// bear behind it (a scarred grizzly since 2026-12-18: run ×2, a roaring lunge; lying asleep and awake in its den), a
// boulder, a strip of pebbles and roots of two looks (arches, a mossy one with glowing mushrooms; all tile sideways), and a glowing cave crystal (small ones line the tunnel;
// a big one at each checkpoint lights up); the living cave of step 9: stalagmites, dripstone columns, little stalactites,
// rubble along the walls and bats from the front. A 1px dark outline is added around everything. Deterministic.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// ── Helpers (as in tools/river.mjs) ─────────────────────────────────────────────────────────────
const hash = (...n) => {
    let h = 2166136261;
    for (const v of n) { h ^= v + 0x9e3779b9; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; }
    return ((h >>> 0) % 100000) / 100000;
};
const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const OUTLINE = '#120e18';

function canvas (w, h)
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
    const get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : data[(y * w + x) * 4 + 3];
    return { data, put, get, w, h };
}

/** A dark 1px outline around every opaque shape (only where it is fully transparent). `wrapX`: the art tiles sideways. */
function outline (c, wrapX = false)
{
    const edge = [];
    const at = (x, y) => c.get(wrapX ? (x + c.w) % c.w : x, y);
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
        if (c.get(x, y) > 0) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) > 200)) edge.push([x, y]);
    }
    for (const [x, y] of edge) c.put(x, y, OUTLINE);
    return c;
}

/** Frames side by side in one sheet. */
function sheet (frames)
{
    const w = frames[0].w, h = frames[0].h, s = canvas(w * frames.length, h);
    frames.forEach((f, i) => { for (let y = 0; y < h; y++) f.data.copy(s.data, (y * s.w + i * w) * 4, y * w * 4, (y + 1) * w * 4); });
    return s;
}

const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
function ellipse (c, cx, cy, rx, ry, hex)
{
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (inEllipse(x, y, cx, cy, rx, ry)) c.put(x, y, hex);
    }
}
function rect (c, x0, y0, x1, y1, hex)
{
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.put(x, y, hex);
}
/** A filled triangle (pixel centres inside). */
function tri (c, a, b, d, hex)
{
    const minX = Math.floor(Math.min(a[0], b[0], d[0])), maxX = Math.ceil(Math.max(a[0], b[0], d[0]));
    const minY = Math.floor(Math.min(a[1], b[1], d[1])), maxY = Math.ceil(Math.max(a[1], b[1], d[1]));
    const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
        const p = [x, y], d1 = s(p, a, b), d2 = s(p, b, d), d3 = s(p, d, a);
        if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) c.put(x, y, hex);
    }
}

// ── The cat running toward the viewer (24×26 frames, feet on the bottom row) ──────────────────────
// Grey tabby with a white chest and green eyes, as in tools/sprites.mjs.
const CAT_W = 24, CAT_H = 26;
const FUR = { g: '#b9bcc6', d: '#7b7f8e', w: '#f1eef2', p: '#e893a6', e: '#5fcf6a', K: '#1a1a22', m: '#3a2a30' };

/**
 * kind: run0 / run1 (the front legs take turns), jump (legs tucked, ears up), stumble (head down, eyes squeezed shut,
 * a paw flung out), hurt (ears flat, eyes wide, mouth open).
 */
function catFront (kind)
{
    const c = canvas(CAT_W, CAT_H), cx = 11.5;
    const bob = kind === 'run1' ? -1 : kind === 'jump' ? -2 : 0;
    const headDown = kind === 'stumble' ? 3 : 0;
    const flat = kind === 'hurt';
    // The tail behind, curling up on the right.
    for (const [x, y] of [[17, 16], [18, 15], [19, 14], [19, 13], [20, 12], [20, 11], [20, 10], [19, 9]]) { c.put(x, y + bob, FUR.g); c.put(x + 1, y + bob, FUR.d); }
    // Back legs peeking out at the sides (darker), front legs taking turns.
    const back = (x, up) => { rect(c, x, 21 + bob - up, x + 1, 24 - up, FUR.d); rect(c, x, 25 - up, x + 1, 25 - up, FUR.w); };
    if (kind !== 'jump') { back(5, kind === 'run0' ? 1 : 0); back(17, kind === 'run1' ? 1 : 0); }
    // The body: a round chest, white in the middle.
    ellipse(c, cx, 17 + bob, 6, 5, FUR.g);
    ellipse(c, cx, 18 + bob, 3, 4, FUR.w);
    const front = (x, up, out = 0) => {
        rect(c, x + out, 20 + bob, x + 1 + out, 24 - up, FUR.g);
        rect(c, x + out, 25 - up, x + 1 + out, 25 - up, FUR.w);
    };
    if (kind === 'jump') { front(8, 3); front(14, 3); }
    else if (kind === 'stumble') { front(8, 0, -2); front(14, 2); }
    else { front(8, kind === 'run0' ? 3 : 0); front(14, kind === 'run1' ? 3 : 0); }
    // The head with its ears (flat when hurt), tabby marks, muzzle.
    const hy = 9 + bob + headDown;
    const earL = flat ? [[4, hy - 1], [3, hy - 4], [9, hy - 3]] : [[5, hy - 2], [6, hy - 9], [10, hy - 4]];
    const mir = p => [2 * cx - p[0], p[1]];
    tri(c, ...earL, FUR.g); tri(c, ...earL.map(mir), FUR.g);
    if (!flat) { tri(c, [6, hy - 3], [6.5, hy - 7], [9, hy - 4], FUR.p); tri(c, ...[[6, hy - 3], [6.5, hy - 7], [9, hy - 4]].map(mir), FUR.p); }
    ellipse(c, cx, hy, 6.5, 5.2, FUR.g);
    for (const x of [11, 12]) c.put(x, hy - 4, FUR.d), c.put(x, hy - 3, FUR.d);
    c.put(9, hy - 4, FUR.d); c.put(14, hy - 4, FUR.d);
    ellipse(c, cx, hy + 3, 3.2, 1.6, FUR.w);
    c.put(11, hy + 2, FUR.p); c.put(12, hy + 2, FUR.p);
    // Eyes.
    for (const ex of [8, 14]) {
        if (kind === 'stumble') { c.put(ex, hy, FUR.K); c.put(ex + 1, hy, FUR.K); }
        else if (flat) { rect(c, ex, hy - 1, ex + 1, hy + 1, FUR.w); c.put(ex + (ex < cx ? 1 : 0), hy, FUR.K); }
        else { rect(c, ex, hy - 1, ex + 1, hy, FUR.e); c.put(ex + (ex < cx ? 1 : 0), hy - 1, FUR.K); c.put(ex + (ex < cx ? 1 : 0), hy, FUR.K); }
    }
    if (flat || kind === 'jump') { c.put(11, hy + 4, FUR.m); c.put(12, hy + 4, FUR.m); if (flat) c.put(11, hy + 5, FUR.p), c.put(12, hy + 5, FUR.m); }
    return outline(c);
}

/**
 * The den (M13 step 8): sneak0 / sneak1 (low to the ground, ears back, eyes narrowed, the paws taking turns), back (seen
 * from behind as it looks back at the bear: ears, the back of its head, the tail straight up with fright).
 */
function catSneak (kind)
{
    const c = canvas(CAT_W, CAT_H), cx = 11.5;
    if (kind === 'back') {
        // Seen from behind: legs, the round back, the tail up the middle, the back of the head and ears (pink inside hidden).
        for (const x of [7, 15]) { rect(c, x, 20, x + 1, 24, FUR.d); rect(c, x, 25, x + 1, 25, FUR.g); }
        ellipse(c, cx, 17, 6.5, 5.5, FUR.g);
        for (const y of [14, 17, 20]) for (const x of [8, 9, 14, 15]) c.put(x, y, FUR.d);      // tabby stripes on the back
        const hy = 8;
        const earL = [[5, hy - 2], [6, hy - 9], [10, hy - 4]];
        const mir = p => [2 * cx - p[0], p[1]];
        tri(c, ...earL, FUR.d); tri(c, ...earL.map(mir), FUR.d);
        ellipse(c, cx, hy, 6.5, 5.2, FUR.g);
        for (const x of [9, 11, 12, 14]) c.put(x, hy - 3, FUR.d), c.put(x, hy - 2, FUR.d);
        for (let y = 2; y < 20; y++) { c.put(11 + (y < 6 ? 1 : 0), y + 4, FUR.d); c.put(12 + (y < 6 ? 1 : 0), y + 4, FUR.g); }     // the tail, bristling
        for (const y of [5, 6]) { c.put(10 + (y - 5), y, FUR.g); c.put(14, y, FUR.g); }
        return outline(c);
    }
    const low = 4, step = kind === 'sneak1';
    // The tail low behind, its tip curling up.
    for (const [x, y] of [[17, 20], [18, 20], [19, 19], [20, 19], [21, 18], [21, 17]]) { c.put(x, y, FUR.g); c.put(x, y + 1, FUR.d); }
    for (const [x, up] of [[4, step ? 0 : 1], [18, step ? 1 : 0]]) { rect(c, x, 22 - up, x + 1, 24, FUR.d); rect(c, x, 25, x + 1, 25, FUR.w); }
    ellipse(c, cx, 17 + low / 2, 7, 4, FUR.g);
    ellipse(c, cx, 19 + low / 2, 3, 2.5, FUR.w);
    const front = (x, fwd) => { rect(c, x - fwd, 21, x + 1 - fwd, 24, FUR.g); rect(c, x - fwd, 25, x + 1 - fwd, 25, FUR.w); };
    front(7, step ? 1 : 0); front(15, step ? 0 : -1);
    const hy = 9 + low;
    const earL = [[3, hy - 1], [4, hy - 6], [9, hy - 3]];                                  // ears back, flattened a little
    const mir = p => [2 * cx - p[0], p[1]];
    tri(c, ...earL, FUR.g); tri(c, ...earL.map(mir), FUR.g);
    ellipse(c, cx, hy, 6.5, 5, FUR.g);
    for (const x of [11, 12]) c.put(x, hy - 4, FUR.d), c.put(x, hy - 3, FUR.d);
    ellipse(c, cx, hy + 3, 3.2, 1.6, FUR.w);
    c.put(11, hy + 2, FUR.p); c.put(12, hy + 2, FUR.p);
    for (const ex of [8, 14]) { rect(c, ex, hy, ex + 1, hy, FUR.e); c.put(ex + (ex < cx ? 1 : 0), hy, FUR.K); c.put(ex, hy - 1, FUR.d); c.put(ex + 1, hy - 1, FUR.d); }
    return outline(c);
}

/** Spray of the wet chute (M13 step 12) flying off both sides of a slider whose bottom is at `y`, `w` apart. */
const SPRAY = ['#9fc4e8', '#d8ecff'];
function spray (c, cx, y, w)
{
    for (const [dx, dy, k] of [[0, 0, 0], [1, -1, 1], [2, -2, 0], [1, -3, 1], [3, -1, 0], [2, 0, 1]]) {
        c.put(cx - w - dx, y + dy, SPRAY[k]);
        c.put(cx + w + dx, y + dy, SPRAY[k]);
    }
}

/**
 * The slide into the depths (M13 step 12): the cat sliding down the wet chute toward the viewer, sat back on its haunches,
 * front legs braced out wide, ears blown back, eyes wide, the tail streaming up behind it, spray off both sides.
 */
function catSlide ()
{
    const c = canvas(CAT_W, CAT_H), cx = 11.5;
    for (let y = 3; y < 15; y++) { c.put(cx + (y < 7 ? 1 : 0), y, FUR.g); c.put(cx + 1 + (y < 7 ? 1 : 0), y, FUR.d); }     // the tail straight up
    ellipse(c, cx, 18, 7, 4.5, FUR.g);
    ellipse(c, cx, 19, 3, 3, FUR.w);
    // Front legs braced out and forward: paws spread at the bottom corners.
    for (const [x0, dir] of [[8, -1], [15, 1]]) {
        for (let k = 0; k < 5; k++) { c.put(x0 + dir * k * 0.8, 20 + k, FUR.g); c.put(x0 + 1 + dir * k * 0.8, 20 + k, FUR.g); }
        rect(c, x0 + dir * 4 - (dir < 0 ? 1 : 0), 25, x0 + dir * 4 + 1 - (dir < 0 ? 1 : 0) + 1, 25, FUR.w);
    }
    const hy = 11;
    const earL = [[3, hy - 1], [3, hy - 5], [8, hy - 3]];                                   // ears blown back
    const mir = p => [2 * cx - p[0], p[1]];
    tri(c, ...earL, FUR.g); tri(c, ...earL.map(mir), FUR.g);
    ellipse(c, cx, hy, 6.5, 5.2, FUR.g);
    for (const x of [11, 12]) c.put(x, hy - 4, FUR.d), c.put(x, hy - 3, FUR.d);
    ellipse(c, cx, hy + 3, 3.2, 1.6, FUR.w);
    c.put(11, hy + 2, FUR.p); c.put(12, hy + 2, FUR.p);
    for (const ex of [8, 14]) { rect(c, ex, hy - 2, ex + 1, hy, FUR.w); rect(c, ex + (ex < cx ? 1 : 0), hy - 1, ex + (ex < cx ? 1 : 0), hy, FUR.K); }
    c.put(11, hy + 4, FUR.m); c.put(12, hy + 4, FUR.m); c.put(11, hy + 5, FUR.m); c.put(12, hy + 5, FUR.p);    // mouth open
    spray(c, cx, 24, 9);
    return outline(c);
}

// ── The bear behind the cat: a grizzly (80×64 frames, feet on the bottom row; drawn × CHASE.ART.BEAR.DRAW_SCALE) ───────
// Picked 2026-12-18 from three proposals: a huge brown grizzly with a shoulder hump, its head low between the shoulders,
// small amber eyes under a heavy brow, three old claw scars over its left eye (from the cave giant proposal).
const BEAR_W = 80, BEAR_H = 64;
const BEAR = { hi: '#a87448', lit: '#865a36', mid: '#664228', dark: '#4a2e1c', deep: '#301e12', muzzle: '#b8946a', muzzleD: '#8e6c4c',
    nose: '#18100c', claw: '#ece2c8', eye: '#ffb040', halo: '#ff9a30', glint: '#fff4c0', mouth: '#4a1014', tongue: '#a8343e',
    teeth: '#f6eedc', pad: '#2a1c16', scar: '#d4a888', scarD: '#5a3020' };

/**
 * A shaggy blob: an ellipse whose edge breaks into tufts (`tuft` px out), shaded by how far it faces the light (upper left)
 * plus fur strokes.
 */
function furBlob (c, cx, cy, rx, ry, P, { tuft = 1.5, seed = 0, light = [-0.35, -0.8] } = {})
{
    for (let y = Math.floor(cy - ry - tuft - 1); y <= Math.ceil(cy + ry + tuft + 1); y++) for (let x = Math.floor(cx - rx - tuft - 1); x <= Math.ceil(cx + rx + tuft + 1); x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry, d = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx), u = (ang + Math.PI) / (Math.PI * 2) * 28, k = Math.floor(u);
        const edge = 1 + hash(k, seed, 1) * tuft / Math.max(rx, ry) * Math.cos((u - k - 0.5) * Math.PI) ** 2;
        if (d > edge) continue;
        const nz = Math.sqrt(Math.max(0, 1 - Math.min(d, 1) ** 2));
        const l = dx * light[0] + dy * light[1] + nz * 0.5 - 0.35 + (hash(x, y >> 1, seed + 7) - 0.5) * 0.28;
        c.put(x, y, l > 0.55 ? P.hi : l > 0.2 ? P.lit : l > -0.15 ? P.mid : l > -0.5 ? P.dark : P.deep);
    }
}

/** A leg from (x, top) down to its paw at `bottom`, `w` wide; claws below the paw; a lifted paw (nearer the eye) shows its pad. */
function bearLeg (c, x, top, bottom, w, { pawW = w + 2, claws = 4, clawLen = 2, lifted = false } = {})
{
    for (let y = top; y <= bottom; y++) {
        const half = w / 2 * (1 - 0.12 * (y - top) / Math.max(1, bottom - top));
        for (let xx = Math.round(x - half); xx <= Math.round(x + half); xx++) {
            const l = (0.5 - (xx - (x - half)) / (2 * half)) * 0.9 + (hash(xx, y >> 1, 77) - 0.5) * 0.3;
            c.put(xx, y, l > 0.3 ? BEAR.lit : l > -0.15 ? BEAR.mid : BEAR.dark);
        }
    }
    ellipse(c, x, bottom, pawW / 2, lifted ? 3 : 2.4, BEAR.mid);
    if (lifted) ellipse(c, x, bottom + 0.5, pawW / 4, 1.4, BEAR.pad);
    for (let k = 0; k < claws; k++) {
        const cx = Math.round(x - pawW / 2 + 1.5 + k * (pawW - 3) / (claws - 1));
        for (let j = 1; j <= clawLen; j++) c.put(cx, bottom + 1 + j, BEAR.claw);
    }
}

/** An eye that glints in the dark: a faint halo, the eye, a glint. */
function bearEye (c, x, y)
{
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 3; dx++) c.put(x + dx, y + dy, BEAR.halo, 0.28);
    rect(c, x, y, x + 1, y + 1, BEAR.eye);
    c.put(x, y, BEAR.glint);
}

/** A heavy brow over an eye, slanting down toward the nose (`dir` -1 on the left, 1 on the right). */
function bearBrow (c, x, y, dir)
{
    for (let k = 0; k < 6; k++) for (let t = 0; t < 2; t++) c.put(x + dir * k, y + Math.round(k * 0.5) + t, BEAR.deep);
}

/** Three old claw scars down across its left eye (the viewer's left), head centred at (cx, hy); drawn before the eye. */
function bearScars (c, cx, hy)
{
    for (let k = 0; k < 3; k++) for (let j = 0; j < 7 - (k === 1 ? 0 : 1); j++) {
        const x = Math.round(cx - 15 + k * 3 + j * 0.8), y = Math.round(hy - 10 + k * 0.5 + j * 1.2);
        c.put(x, y, BEAR.scar); c.put(x + 1, y, BEAR.scarD);
    }
}

/** The face: ears, head, muzzle, nose, brows, eyes (or shut lids), scars. `eyes`: 'open' | 'shut' | 'wide'. */
function bearHead (c, cx, hy, eyes, muzzleRy = 5.2)
{
    for (const ex of [cx - 13, cx + 13]) { furBlob(c, ex, hy - 12, 4.5, 4.2, BEAR, { tuft: 1, seed: 3 }); ellipse(c, ex, hy - 11.5, 2, 2, BEAR.deep); }
    furBlob(c, cx, hy, 16, 13, BEAR, { tuft: 2.5, seed: 4 });
    ellipse(c, cx, hy + 6, 8, muzzleRy + 1.3, BEAR.muzzleD);
    ellipse(c, cx, hy + 5, 7, muzzleRy, BEAR.muzzle);
    rect(c, cx - 3, hy + 1, cx + 3, hy + 3, BEAR.nose); c.put(cx - 2, hy + 1, '#4a3a34');
    bearScars(c, cx, hy);
    for (const s of [-1, 1]) {
        const ex = Math.round(cx + s * 7) - (s < 0 ? 1 : 0);
        if (eyes === 'shut') { for (let k = 0; k < 4; k++) c.put(ex - 1 + k, hy - 3 + (k === 0 || k === 3 ? 0 : 1), BEAR.deep); continue; }
        if (eyes === 'wide') { rect(c, ex, hy - 5, ex + 1, hy - 2, BEAR.claw); c.put(ex + (s < 0 ? 1 : 0), hy - 4, BEAR.nose); c.put(ex + (s < 0 ? 1 : 0), hy - 3, BEAR.nose); continue; }
        bearEye(c, ex, hy - 4);
        bearBrow(c, Math.round(cx + s * 11), hy - 8, -s);
    }
}

/** kind: run0 / run1 (the front paws take turns, the lifted one nearer the eye), roar (rearing a little, paws flung out). */
function bearFront (kind)
{
    const c = canvas(BEAR_W, BEAR_H), cx = 39.5;
    const roar = kind === 'roar', bob = kind === 'run1' ? -1 : roar ? -4 : 0;
    for (const [x, up] of [[10, kind === 'run1' ? 2 : 0], [69, kind === 'run0' ? 2 : 0]]) bearLeg(c, x, 36 - up, 59 - up, 8, { pawW: 9, claws: 3, clawLen: 1 });
    // The massive body and the hump over the shoulders.
    furBlob(c, cx, 36 + bob, 33, 21, BEAR, { tuft: 2.5, seed: 1 });
    furBlob(c, cx, 20 + bob, 26, 15, BEAR, { tuft: 3, seed: 2 });
    if (roar) {
        for (const [x, d] of [[9, -1], [70, 1]]) {
            for (let k = 0; k < 9; k++) ellipse(c, x - d * (8 - k) * 0.9, 34 - k * 1.4 + bob, 5.5, 5, k > 6 ? BEAR.lit : BEAR.mid);
            const px = x + d, py = 21 + bob;
            ellipse(c, px, py, 6, 4.5, BEAR.mid); ellipse(c, px, py + 0.5, 3, 2, BEAR.pad);
            for (let k = -2; k <= 2; k++) { c.put(px + k * 2 + d, py - 5, BEAR.claw); c.put(px + k * 2 + d, py - 6, BEAR.claw); c.put(px + k * 2 + d * 2, py - 7, BEAR.claw); }
        }
    } else {
        bearLeg(c, 24, 38 + bob, kind === 'run0' ? 53 : 60, 12, { pawW: 14, lifted: kind === 'run0' });
        bearLeg(c, 55, 38 + bob, kind === 'run1' ? 53 : 60, 12, { pawW: 14, lifted: kind === 'run1' });
    }
    const hy = 30 + bob;
    bearHead(c, cx, hy, 'open', roar ? 6.5 : 5.2);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) c.put(Math.round(cx + s * (2 + k)), hy - 1 - (k % 2), BEAR.deep);    // a snarl
    if (roar) {
        ellipse(c, cx, hy + 10, 6, 5, BEAR.mouth);
        ellipse(c, cx, hy + 12.5, 3.5, 2, BEAR.tongue);
        for (const x of [cx - 4, cx + 3]) { rect(c, Math.round(x), hy + 5, Math.round(x), hy + 8, BEAR.teeth); rect(c, Math.round(x), hy + 13, Math.round(x), hy + 14, BEAR.teeth); }
        for (const x of [cx - 1.5, cx + 0.5]) c.put(Math.round(x), hy + 5, BEAR.teeth);
    } else {
        rect(c, cx - 5, hy + 8, cx + 4, hy + 10, BEAR.mouth);              // panting, its fangs showing
        for (const x of [cx - 5, cx + 4]) rect(c, Math.round(x), hy + 8, Math.round(x), hy + 10, BEAR.teeth);
        for (const x of [cx - 2, cx + 1]) c.put(Math.round(x), hy + 8, BEAR.teeth);
    }
    return outline(c);
}

/**
 * The den (M13 step 8): the bear lying on its belly, its head on its front paws: sleep (eyes shut, calm) and awake (the
 * eyes open, glinting, brows down). Same frame size as the running bear, belly on the bottom row.
 */
function bearLying (kind)
{
    const c = canvas(BEAR_W, BEAR_H), cx = 39.5, awake = kind === 'awake';
    for (const x of [6, 73]) bearLeg(c, x, 52, 59, 8, { pawW: 9, claws: 3, clawLen: 1 });     // the hind legs at the sides
    furBlob(c, cx, 49, 36, 13, BEAR, { tuft: 2.5, seed: 5 });         // the body behind the head: a big low mound
    furBlob(c, cx, 39, 24, 9, BEAR, { tuft: 3, seed: 6 });            // the hump
    for (const x of [27, 52]) bearLeg(c, x, 52, 59, 11, { pawW: 13 });   // the front paws side by side under the chin
    const hy = 46;
    bearHead(c, cx, hy, awake ? 'open' : 'shut', 4.5);
    if (!awake) rect(c, cx - 3, hy + 8, cx + 2, hy + 8, BEAR.deep);   // a calm mouth
    else { rect(c, cx - 4, hy + 8, cx + 3, hy + 9, BEAR.mouth); c.put(cx - 4, hy + 8, BEAR.teeth); c.put(cx + 3, hy + 8, BEAR.teeth); }
    return outline(c);
}

/**
 * The bear sliding down the chute after the cat (M13 step 12): sat on its rump, its hind feet thrust forward (the pads
 * toward the viewer), the front paws flung out to keep its balance, eyes wide, mouth open; spray off both sides.
 */
function bearSlide ()
{
    const c = canvas(BEAR_W, BEAR_H), cx = 39.5;
    furBlob(c, cx, 42, 28, 17, BEAR, { tuft: 2.5, seed: 8 });
    furBlob(c, cx, 28, 22, 11, BEAR, { tuft: 3, seed: 9 });
    for (const fx of [25, 54]) {                                       // the hind feet toward the viewer: soles with toe pads
        ellipse(c, fx, 55, 8, 6.5, BEAR.mid);
        ellipse(c, fx, 56.5, 4.5, 3.4, BEAR.pad);
        for (let k = -1; k <= 1; k++) { ellipse(c, fx + k * 3.4, 50.5, 1.4, 1.2, BEAR.pad); c.put(Math.round(fx + k * 3.4), 48, BEAR.claw); }
    }
    for (const [x0, d] of [[14, -1], [65, 1]]) {                       // the front paws out to the sides
        for (let k = 0; k < 9; k++) ellipse(c, x0 + d * k, 31 + k * 0.4, 4.5, 4.5, k > 6 ? BEAR.lit : BEAR.mid);
        for (let k = 0; k < 3; k++) { c.put(x0 + d * 14, 29 + k * 2.5, BEAR.claw); c.put(x0 + d * 15, 29 + k * 2.5, BEAR.claw); }
    }
    const hy = 22;
    bearHead(c, cx, hy, 'wide', 6);
    ellipse(c, cx, hy + 10, 3.5, 3, BEAR.mouth);
    c.put(cx - 2, hy + 8, BEAR.teeth); c.put(cx + 1, hy + 8, BEAR.teeth);
    spray(c, cx, 61, 31);
    return outline(c);
}

// ── Obstacles ───────────────────────────────────────────────────────────────────────────────────
const ROCK = { hi: '#9a9cb4', lit: '#7c7e98', mid: '#5e6078', dark: '#44465c', deep: '#30324a', crack: '#22243a' };

/** A boulder (44×40): a heavy round rock, lit from above left, with a crack and a few chips. */
function boulder ()
{
    const c = canvas(44, 40), cx = 21.5, cy = 22;
    for (let y = 0; y < 40; y++) for (let x = 0; x < 44; x++) {
        if (!inEllipse(x, y, cx, cy, 20.5, 17.5) || y > 38) continue;
        const l = (cx - x) * 0.04 + (cy - y) * 0.06 + (hash(x >> 2, y >> 2) - 0.5) * 0.35;
        c.put(x, y, l > 0.75 ? ROCK.hi : l > 0.3 ? ROCK.lit : l > -0.25 ? ROCK.mid : l > -0.7 ? ROCK.dark : ROCK.deep);
    }
    for (const [x, y] of [[26, 9], [26, 10], [25, 11], [25, 12], [26, 13], [27, 14], [27, 15], [28, 16], [14, 26], [15, 27], [16, 27], [17, 28]]) c.put(x, y, ROCK.crack);
    for (let x = 4; x < 40; x++) c.put(x, 38, ROCK.deep);            // where it sits on the floor
    return outline(c);
}

/**
 * Pebbles (40×10, tile sideways): loose round stones lying apart on the floor, each lit from above left with its own
 * shadow, gaps between them (2026-12-18: the old close-packed strip looked like a grey root from afar).
 */
function pebbles ()
{
    const c = canvas(40, 10);
    const stones = [[4, 6, 3.2, 2.4], [12, 7, 2.2, 1.7], [19, 5.5, 3.6, 2.8], [27, 7, 2.4, 1.8], [34, 6, 3, 2.3]];
    for (const [x, y, rx, ry] of stones) ellipse(c, x + 0.5, y + ry - 0.2, rx + 0.6, 1, ROCK.crack);          // shadows first
    for (const [x, y, rx, ry] of stones) {
        for (let yy = Math.floor(y - ry); yy <= Math.ceil(y + ry); yy++) for (let xx = Math.floor(x - rx); xx <= Math.ceil(x + rx); xx++) {
            if (!inEllipse(xx, yy, x, y, rx, ry)) continue;
            const l = (x - xx) / rx * 0.55 + (y - yy) / ry * 0.75;
            c.put(xx, yy, l > 0.75 ? ROCK.hi : l > 0.2 ? ROCK.lit : l > -0.45 ? ROCK.mid : ROCK.dark);
        }
    }
    return outline(c, true);
}

/**
 * Roots across the floor (40×15, tile sideways; picked 2026-12-18): a thick stroke along a curve: `pts` [x, y, r] (r = half
 * thickness), each pixel's colour from `colorAt(x, y, nx, ny)` (nx, ny: where in the stroke, -1..1); wraps sideways.
 */
const BARK = { hi: '#b08458', lit: '#8e6440', mid: '#6e4a2e', dark: '#4e321f', deep: '#352114' };
function stroke (c, pts, colorAt)
{
    for (const [x, y, r] of pts) {
        for (let yy = Math.floor(y - r - 1); yy <= Math.ceil(y + r + 1); yy++) for (let xx = Math.floor(x - r - 1); xx <= Math.ceil(x + r + 1); xx++) {
            const dx = xx - x, dy = yy - y;
            if (dx * dx + dy * dy > r * r + 0.3) continue;
            const px = (xx % c.w + c.w) % c.w, col = colorAt(px, yy, dx / Math.max(r, 0.5), dy / Math.max(r, 0.5));
            if (col) c.put(px, yy, col);
        }
    }
}
/** Bark lit from above (`P` a palette like BARK), with grain. */
const barkShade = P => (x, y, nx, ny) => {
    const l = -ny * 0.9 - nx * 0.25 + (hash(x, y >> 1, 3) - 0.5) * 0.35;
    return l > 0.55 ? P.hi : l > 0.1 ? P.lit : l > -0.35 ? P.mid : l > -0.75 ? P.dark : P.deep;
};

/** Arches: gnarled roots looping out of the floor and back in, the floor showing under them; knots and rootlets. */
function rootArches ()
{
    const c = canvas(40, 15), base = 13.5;
    const arch = (x0, x1, top, r0, seed) => {
        const pts = [];
        for (let t = 0; t <= 1.0001; t += 0.01) {
            pts.push([x0 + (x1 - x0) * t, base - (base - top) * Math.sin(t * Math.PI) + Math.sin(t * 9 + seed) * 0.6,
                r0 * (1 + 0.35 * Math.abs(Math.cos(t * Math.PI)))]);      // thicker where it goes into the floor
        }
        return pts;
    };
    stroke(c, arch(8, 34, 5.5, 1.5, 1), barkShade({ ...BARK, hi: BARK.lit, lit: BARK.mid, mid: BARK.dark }));     // the one behind, darker
    stroke(c, arch(-6, 18, 3, 1.9, 2), barkShade(BARK));
    stroke(c, arch(20, 42, 6, 1.7, 4), barkShade(BARK));
    for (const [x, y] of [[6, 4], [27, 8]]) { ellipse(c, x, y, 1.6, 1.4, BARK.dark); c.put(x - 1, y - 1, BARK.hi); c.put(x, y, BARK.deep); }
    for (const [x, y] of [[3, 6], [13, 7], [24, 11], [35, 9]]) c.put(x, y, BARK.deep);
    for (const x of [1, 15, 19, 33, 38]) { c.put(x, 14, BARK.deep); c.put(x + 1, 14, BARK.dark); }
    return outline(c, true);
}

/** Moss: a mossy root, moss on its back and little glowing cave mushrooms on it (they show it early in the dark). */
function rootMoss ()
{
    const W = 40, c = canvas(W, 15), M = { hi: '#8ec060', lit: '#6a9a48', mid: '#4a7a36', dark: '#335a28' };
    const yAt = x => 10 + Math.sin(x / W * Math.PI * 2) * 1.2;
    const pts = [];
    for (let x = 0; x < W; x += 0.25) pts.push([x, yAt(x), 3]);
    stroke(c, pts, (x, y, nx, ny) => {
        const l = -ny + (hash(x, y, 11) - 0.5) * 0.3;
        if (ny < -0.15 && hash(x >> 1, 5) < 0.8) return l > 0.75 ? M.hi : l > 0.4 ? M.lit : l > 0.1 ? M.mid : M.dark;
        return l > 0.4 ? BARK.lit : l > -0.3 ? BARK.mid : l > -0.75 ? BARK.dark : BARK.deep;
    });
    for (let x = 0; x < W; x++) if (hash(x, 6) < 0.3) c.put(x, Math.round(yAt(x)) - 4, M.lit);      // tufts sticking up
    // Mushrooms: a stalk, a round cyan cap with a bright top, a faint halo.
    const shroom = (x, h, big) => {
        const y0 = Math.round(yAt(x)) - 3, cy = y0 - h - (big ? 1 : 0), r = big ? 2 : 1;
        for (let y = y0 - h; y < y0; y++) c.put(x, y, '#d8e8e0');
        for (let dx = -r; dx <= r; dx++) c.put(x + dx, cy, '#5ad8e8');
        for (let dx = -(r - 1); dx <= r - 1; dx++) c.put(x + dx, cy - 1, '#a8f8ff');
        if (big) { c.put(x - 1, cy - 1, '#a8f8ff'); c.put(x, cy - 2, '#e8ffff'); }
        for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [-2, -2], [2, -2]]) if (c.get(x + dx, cy + dy) === 0) c.put(x + dx, cy + dy, '#5ad8e8', 0.3);
    };
    shroom(7, 3, true); shroom(10, 1, false); shroom(27, 2, true); shroom(31, 1, false);
    return outline(c, true);
}

/** A cave crystal cluster (14×28): dim (glowing faintly blue, violet or teal along the walls) or lit (a checkpoint passed). */
const CRYSTAL_HUES = {
    blue: { a: '#9ab8ff', b: '#5a74d8', d: '#34428e' },
    lit: { a: '#e8fcff', b: '#8ef0ff', d: '#3ac0e8' },
    violet: { a: '#d8a8ff', b: '#9a5ad8', d: '#56308e' },
    teal: { a: '#a8ffe8', b: '#4ac8b0', d: '#25705e' }
};
function crystal (hue)
{
    const c = canvas(14, 28);
    const C = CRYSTAL_HUES[hue];
    const shard = (x, top, w, lean) => {
        for (let y = top; y < 27; y++) {
            const t = (y - top) / (27 - top), half = Math.max(0.5, w * Math.min(1, t * 2.5));
            const sx = x + lean * (1 - t) * 3;
            for (let xx = Math.round(sx - half); xx <= Math.round(sx + half); xx++) c.put(xx, y, xx <= sx - half + 1 ? C.a : xx >= sx + half - 0.5 ? C.d : C.b);
        }
    };
    shard(4, 9, 2, -1);
    shard(10, 12, 2, 1);
    shard(7, 1, 2.6, 0);
    for (let x = 1; x < 13; x++) c.put(x, 27, C.d);
    return outline(c);
}

// ── The living cave (M13 step 9): decoration along the walls, never in the cat's way, and bats ──────────────────
const STONE = { hi: '#8a8ca6', lit: '#6c6e88', mid: '#52546c', dark: '#3c3e54', deep: '#2a2c40', wet: '#a8b4d8' };
/** Lit from the upper left: the shade of a rock pixel by how far it faces the light (l), with a little grain. */
const stoneAt = (l, x, y) => {
    const v = l + (hash(x >> 1, y >> 1, 5) - 0.5) * 0.3;
    return v > 0.7 ? STONE.hi : v > 0.25 ? STONE.lit : v > -0.2 ? STONE.mid : v > -0.6 ? STONE.dark : STONE.deep;
};

/** A stalagmite (14×26) rising from the floor: a lumpy cone, rings of dripstone, a wet glint at the tip. */
function stalagmite ()
{
    const c = canvas(14, 26), cx = 6.5;
    for (let y = 2; y < 26; y++) {
        const t = (y - 2) / 23, half = 0.8 + t * 5.6 + Math.sin(y / 2.2) * 0.5;
        for (let x = 0; x < 14; x++) if (Math.abs(x - cx) <= half) c.put(x, y, stoneAt((cx - x) / half * 0.8 - (y % 5 === 0 ? 0.4 : 0), x, y));
    }
    c.put(6, 2, STONE.wet); c.put(6, 3, STONE.wet);
    return outline(c);
}

/** A dripstone column (18×120, floor to ceiling at scale 1): a stalactite and a stalagmite grown into one. */
function column ()
{
    const c = canvas(18, 120), cx = 8.5;
    for (let y = 0; y < 120; y++) {
        const t = y / 119, waist = 2.2 + Math.pow(Math.abs(t - 0.45) * 2, 1.6) * 6.4 + Math.sin(y / 3.1) * 0.6;
        for (let x = 0; x < 18; x++) if (Math.abs(x - cx) <= waist) c.put(x, y, stoneAt((cx - x) / waist * 0.8 - (y % 7 === 0 ? 0.35 : 0), x, y));
    }
    return outline(c);
}

/** Small stalactites hanging from the ceiling in a cluster (22×20, hung from its top edge). */
function drips ()
{
    const c = canvas(22, 20);
    for (const [x0, len, w] of [[4, 13, 2.6], [10, 19, 3.2], [16, 10, 2.2]]) {
        for (let y = 0; y < len; y++) {
            const half = w * (1 - y / len);
            for (let x = Math.floor(x0 - half); x <= Math.ceil(x0 + half); x++) if (Math.abs(x - x0) <= half) c.put(x, y, stoneAt((x0 - x) / Math.max(half, 0.6) * 0.7, x, y));
        }
        c.put(x0, len, STONE.wet);
    }
    for (let x = 0; x < 22; x++) c.put(x, 0, STONE.dark);
    return outline(c);
}

/** Rubble (26×10) at the foot of a wall: a few broken rocks. */
function rubble ()
{
    const c = canvas(26, 10);
    for (const [x, y, rx, ry] of [[6, 6, 5, 3.5], [15, 7, 4, 2.6], [21, 5, 4, 4], [11, 8, 2.5, 1.6]]) {
        for (let yy = 0; yy < 10; yy++) for (let xx = 0; xx < 26; xx++) if (inEllipse(xx, yy, x, y, rx, ry)) c.put(xx, yy, stoneAt((x - xx) / rx * 0.5 + (y - yy) / ry * 0.6, xx, yy));
    }
    return outline(c);
}

/**
 * A bat seen from the front (20×14 frames): hang (upside down, wings wrapped, from the ceiling), fly0 (wings up),
 * fly1 (wings down), perch0 / perch1 (sitting upright on a root in the bear's run, wings folded; eyes open / a blink;
 * 2026-12-18). Violet like the bats of the dusk forest, a shade lighter to show on the dark rock; yellow eyes.
 */
const BAT = { b: '#7a6496', w: '#4a3a5e', e: '#ffd85a', i: '#d18cab' };
function batFront (kind)
{
    const c = canvas(20, 14), cx = 9.5;
    if (kind === 'hang') {
        ellipse(c, cx, 6, 3.4, 5.2, BAT.w);                                 // wrapped in its wings
        ellipse(c, cx, 7, 2.2, 3.8, BAT.b);
        for (const x of [8, 11]) c.put(x, 0, BAT.b);                          // feet gripping the rock
        ellipse(c, cx, 11, 2.4, 2, BAT.b);                                    // the head at the bottom, ears down
        c.put(7, 13, BAT.b); c.put(12, 13, BAT.b);
        c.put(8, 11, BAT.e); c.put(11, 11, BAT.e);
        return outline(c);
    }
    if (kind.startsWith('perch')) {
        ellipse(c, cx, 9, 3.6, 4.6, BAT.w);                                 // folded wings, a cloak
        ellipse(c, cx, 9.5, 2.3, 3.4, BAT.b);                               // the belly
        for (const s of [-1, 1]) { c.put(cx + s * 3.6, 5, BAT.w); c.put(cx + s * 4, 6, BAT.w); }   // wing elbows up by the head
        ellipse(c, cx, 5, 2.6, 2.2, BAT.b);                                 // the head
        for (const x of [7, 8, 11, 12]) c.put(x, x === 7 || x === 12 ? 2 : 1, BAT.b);   // big ears
        c.put(8, 2, BAT.b); c.put(11, 2, BAT.b); c.put(8, 3, BAT.i); c.put(11, 3, BAT.i);
        if (kind === 'perch0') { c.put(8, 5, BAT.e); c.put(11, 5, BAT.e); }
        else { c.put(8, 5, BAT.w); c.put(11, 5, BAT.w); }
        c.put(9, 7, BAT.i); c.put(10, 7, BAT.i);
        for (const x of [8, 11]) c.put(x, 13, BAT.w);                        // feet on the root
        return outline(c);
    }
    const up = kind === 'fly0';
    for (const side of [-1, 1]) {
        for (let i = 0; i < 8; i++) {
            const x = cx + side * (2 + i), y = up ? 6 - i * 0.6 + (i > 5 ? (i - 5) : 0) : 6 + i * 0.5;
            for (let k = 0; k < 3 - Math.floor(i / 3); k++) c.put(x, y + k, BAT.w);
        }
        c.put(cx + side * 9, up ? 3 : 9, BAT.b);
    }
    ellipse(c, cx, 7, 2.4, 3, BAT.b);
    for (const x of [8, 11]) { c.put(x, 3, BAT.b); c.put(x, 2, BAT.b); }       // ears
    c.put(8, 6, BAT.e); c.put(11, 6, BAT.e);
    c.put(9, 8, BAT.i); c.put(10, 8, BAT.i);
    return outline(c);
}

// ── PNG ─────────────────────────────────────────────────────────────────────────────────────
function png ({ data, w: W, h: H })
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

/** A chunk of the ceiling coming down in the cave-in (M13 step 12, 18×16): broken rock, lit from above left. */
function rockChunk ()
{
    const c = canvas(18, 16);
    const pts = [[3, 4], [8, 1], [14, 2], [17, 7], [15, 13], [8, 15], [2, 12], [1, 7]];
    const inside = (x, y) => {
        let k = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [xi, yi] = pts[i], [xj, yj] = pts[j];
            if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k;
        }
        return k;
    };
    for (let y = 0; y < 16; y++) for (let x = 0; x < 18; x++) {
        if (!inside(x + 0.5, y + 0.5)) continue;
        const l = (9 - x) * 0.07 + (8 - y) * 0.09 + (hash(x >> 1, y >> 1) - 0.5) * 0.4;
        c.put(x, y, l > 0.7 ? ROCK.hi : l > 0.25 ? ROCK.lit : l > -0.25 ? ROCK.mid : l > -0.6 ? ROCK.dark : ROCK.deep);
    }
    for (const [x, y] of [[9, 4], [10, 5], [10, 6], [11, 7], [6, 9], [7, 10]]) c.put(x, y, ROCK.crack);
    return outline(c);
}

const OUT = process.argv[2] ?? 'public/assets/own/chase';
mkdirSync(OUT, { recursive: true });
const ART = {
    cat: sheet([...['run0', 'run1', 'jump', 'stumble', 'hurt'].map(catFront), ...['sneak0', 'sneak1', 'back'].map(catSneak), catSlide()]),
    bear: sheet([...['run0', 'run1', 'roar'].map(bearFront), ...['sleep', 'awake'].map(bearLying), bearSlide()]),
    boulder: boulder(),
    pebbles: pebbles(),
    root: rootArches(),
    'root-moss': rootMoss(),
    crystal: sheet(['blue', 'lit', 'violet', 'teal'].map(crystal)),
    stalagmite: stalagmite(),
    column: column(),
    drips: drips(),
    rubble: rubble(),
    bat: sheet(['hang', 'fly0', 'fly1', 'perch0', 'perch1'].map(batFront)),
    rock: rockChunk()
};
for (const [name, c] of Object.entries(ART)) {
    writeFileSync(`${OUT}/${name}.png`, png(c));
    console.log(`${OUT}/${name}.png  ${c.w}×${c.h}`);
}
