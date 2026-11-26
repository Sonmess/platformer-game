// Project-owned art for the boat ride (level 4), drawn procedurally. Run: `node tools/river.mjs [outDir]` → PNGs in
// public/assets/own/river/. Night by the moon, in the colours of the dusk forest: the boat with the cat seen from
// behind (3 frames: straight, leaning left, leaning right), a rock, a floating log (middle tile + end), a buoy with a
// lantern (off / lit), trees, a bush and reeds for the banks, and the jetty at the landing. A 1px dark outline is added
// around everything. Deterministic.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────
const hash = (...n) => {
    let h = 2166136261;
    for (const v of n) { h ^= v + 0x9e3779b9; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; }
    return ((h >>> 0) % 100000) / 100000;
};
const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const OUTLINE = '#15111d';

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

/** A dark 1px outline around every opaque shape (only where it is fully transparent). */
function outline (c)
{
    const edge = [];
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
        if (c.get(x, y) > 0) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.get(x + dx, y + dy) > 200)) edge.push([x, y]);
    }
    for (const [x, y] of edge) c.put(x, y, OUTLINE);
    return c;
}

/** Frames side by side in one sheet. */
function sheet (frames)
{
    const w = frames[0].w, h = frames[0].h, s = canvas(w * frames.length, h);
    frames.forEach((f, i) => f.data.copy(s.data, 0, 0, 0) || copyInto(s, f, i * w));
    return s;
}
function copyInto (dst, src, ox)
{
    for (let y = 0; y < src.h; y++) src.data.copy(dst.data, (y * dst.w + ox) * 4, y * src.w * 4, (y + 1) * src.w * 4);
}

const ellipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

// ── The boat with the cat, from behind (52×40 frames) ─────────────────────────────────────────
const BOAT_W = 52, BOAT_H = 40;
const WOOD = { rim: '#c79c66', lit: '#a8835a', plank: '#85623f', dark: '#6e5038', seam: '#4a3524' };
const FUR = { g: '#b9bcc6', d: '#7b7f8e', w: '#e4e2ea', p: '#e893a6' };

function boatFrame (lean)
{
    const c = canvas(BOAT_W, BOAT_H);
    const cx = 26, roll = x => Math.round(lean * (x - cx) / 26);
    // The stern of the hull: wide at the gunwale (row 24), narrowing to the keel (row 38), planks in bands.
    for (let y = 24; y < 39; y++) {
        const t = (y - 24) / 14, half = Math.round(24 - t * t * 12);
        for (let x = cx - half; x <= cx + half; x++) {
            const yy = y + roll(x);
            const col = y <= 25 ? WOOD.rim : (y - 26) % 4 === 3 ? WOOD.seam : x < cx - half + 3 ? WOOD.dark : y < 30 ? WOOD.lit : WOOD.plank;
            c.put(x, yy, col);
        }
    }
    // A lantern on a pole at the bow (seen past the cat, on the right).
    const lx = 42 + lean;
    for (let y = 8; y < 24; y++) c.put(lx, y + roll(lx), WOOD.seam);
    for (let y = 3; y <= 8; y++) for (let x = lx - 2; x <= lx + 2; x++) c.put(x, y + roll(lx), y === 3 || y === 8 || Math.abs(x - lx) === 2 ? WOOD.seam : '#ffd27a');
    drawCat(c, cx + lean, roll);
    return outline(c);
}

/** The cat sitting in the boat, from behind (its seat row 24 + `oy`): round body, head, ears, the tail along the rim. */
function drawCat (c, kx, roll, oy = 0)
{
    // The tail first (behind the body): from the bottom right along the gunwale, the tip curling up.
    for (const [dx, dy] of [[7, 24], [8, 24], [9, 24], [10, 24], [11, 24], [12, 23], [13, 22], [13, 21]]) c.put(kx + dx, dy + oy + roll(kx + dx), FUR.d);
    c.put(kx + 13, 20 + oy + roll(kx + 13), FUR.w);
    for (let y = 4; y < 26; y++) for (let x = kx - 10; x <= kx + 10; x++) {
        const yy = y + oy + roll(x);
        // Body: a pear, wider at the haunches; tabby stripes across the back, darker down the spine.
        if (ellipse(x, y, kx, 18, 6.5, 6) || ellipse(x, y, kx, 21, 9, 4.5)) {
            const stripe = (y - 13) % 3 === 0 && Math.abs(x - kx) > 1;
            c.put(x, yy, x === kx && y < 22 ? FUR.d : stripe ? FUR.d : FUR.g);
        }
        if (ellipse(x, y, kx, 10, 6, 5)) c.put(x, yy, (y === 7 || y === 9) && Math.abs(x - kx) < 3 ? FUR.d : FUR.g);   // head (stripes)
    }
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) for (let j = 0; j <= k; j++) {                // ears: a point on top, wide at the head
        const x = kx + side * (5 - k + j), y = 2 + k + oy;
        c.put(x, y + roll(x), k >= 2 && j >= 1 && j < k ? FUR.p : FUR.g);
    }
}


// ── A rock in the river (36×28): a mossy boulder lit from the upper left, foam where the water meets it ──────────
function rock ()
{
    const c = canvas(36, 28);
    for (let y = 0; y < 26; y++) for (let x = 0; x < 36; x++) {
        if (!ellipse(x, y, 18, 16, 16, 11) || y > 23) continue;
        const light = ((x - 12) * -0.6 + (y - 10) * -0.8) / 12, n = hash(x >> 1, y >> 1, 11) * 0.35;
        const v = light + n;
        let col = v > 0.55 ? '#a5a8c0' : v > 0.15 ? '#7d8098' : v > -0.3 ? '#5f6278' : '#464859';
        if (y < 9 && hash(x, y, 12) < 0.5) col = '#4f7a52';                                                  // moss on top
        c.put(x, y, col);
    }
    for (let x = 2; x < 34; x++) if ((x + 1) % 3) c.put(x, 24 + (x % 2), '#c4ccf4', 0.85);                   // foam
    return outline(c);
}

// ── A floating log: a 16×12 middle tile (repeated across its width) and an 8×12 end with growth rings ─────────
function logMiddle ()
{
    const c = canvas(16, 12);
    for (let y = 1; y < 11; y++) for (let x = 0; x < 16; x++) {
        let col = y <= 2 ? '#9a7048' : y >= 9 ? '#4e3420' : '#6e4a2e';
        if (hash(x, 21) < 0.2 && y > 2 && y < 9) col = '#4e3420';                                            // bark cracks
        c.put(x, y, col);
    }
    for (let x = 0; x < 16; x++) if (x % 4 !== 1) c.put(x, 11, '#c4ccf4', 0.6);                             // ripple along it
    return c;     // no outline: tiles side by side (the top and bottom rows act as its edges)
}
function logEnd ()
{
    const c = canvas(8, 12);
    for (let y = 1; y < 11; y++) for (let x = 0; x < 8; x++) {
        if (!ellipse(x, y, 3.5, 5.5, 4, 5)) continue;
        const r = Math.hypot((x - 3.5) / 4, (y - 5.5) / 5);
        c.put(x, y, r > 0.8 ? '#4e3420' : r > 0.55 ? '#c9a06a' : r > 0.3 ? '#a07a4a' : '#c9a06a');
    }
    return c;
}

// ── A buoy (12×32 frames): a red-and-white float, a pole, a lantern at the top: off, then lit with a glow ───────
function buoy (lit)
{
    const c = canvas(12, 32);
    if (lit) for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
        const d = Math.hypot(x - 5.5, y - 5);
        if (d > 2.5 && d < 6 && (x + y) % 2 === 0) c.put(x, y, '#ffd27a', 0.45);
    }
    for (let y = 3; y <= 7; y++) for (let x = 4; x <= 7; x++) c.put(x, y, y === 3 || y === 7 ? '#3a2a22' : lit ? '#ffe9a8' : '#5a5040');
    for (let y = 8; y < 19; y++) c.put(5, y, '#3a2a22'), c.put(6, y, '#55402e');
    for (let y = 19; y < 31; y++) for (let x = 1; x < 11; x++) {
        if (!ellipse(x, y, 5.5, 25, 5, 6.5)) continue;
        c.put(x, y, Math.floor((y - 19) / 3) % 2 ? '#f0e6dc' : '#c8553d');
    }
    for (let x = 1; x < 11; x++) if (x % 3) c.put(x, 31, '#c4ccf4', 0.7);
    return outline(c);
}

// ── Bank: two trees, a bush and reeds, moonlit from the right ─────────────────────────────────────────────────
function pine ()
{
    const c = canvas(40, 72);
    for (let y = 60; y < 72; y++) for (let x = 18; x < 22; x++) c.put(x, y, x === 21 ? '#3a2c2c' : '#2a2020');
    for (let y = 2; y < 62; y++) {
        const tier = (y - 2) % 15, half = Math.round(4 + (y - 2) / 60 * 12 + tier * 0.5);
        for (let x = 20 - half; x <= 20 + half; x++) {
            const edge = x > 20 + half - 3;
            c.put(x, y, edge ? '#47657a' : hash(x, y, 31) < 0.25 ? '#2b3f4e' : '#1f2e3b');
        }
    }
    return outline(c);
}
function roundTree ()
{
    const c = canvas(44, 60);
    for (let y = 40; y < 60; y++) for (let x = 19; x < 25; x++) c.put(x, y, x >= 23 ? '#3a2c2c' : '#2a2020');
    for (const [bx, by, r] of [[22, 20, 17], [12, 28, 10], [32, 27, 10], [22, 34, 12]]) {
        for (let y = by - r; y <= by + r; y++) for (let x = bx - r; x <= bx + r; x++) {
            if (Math.hypot(x - bx, y - by) > r - hash(x, y, 33) * 2) continue;
            const lit = (x - bx) * 0.7 + (by - y) * 0.4 > r * 0.45;
            c.put(x, y, lit ? '#4a7064' : hash(x >> 1, y >> 1, 34) < 0.3 ? '#30504a' : '#243a3a');
        }
    }
    return outline(c);
}
function bush ()
{
    const c = canvas(26, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 26; x++) {
        if (!ellipse(x, y, 13, 11, 12, 8) || y > 14) continue;
        c.put(x, y, x > 17 && y < 9 ? '#4a7064' : hash(x, y, 41) < 0.3 ? '#30504a' : '#243a3a');
    }
    return outline(c);
}
function reeds ()
{
    const c = canvas(20, 22);
    for (let i = 0; i < 6; i++) {
        const x0 = 2 + i * 3, h = 12 + Math.floor(hash(i, 51) * 8), lean = hash(i, 52) < 0.5 ? -1 : 1;
        for (let y = 21 - h; y < 22; y++) c.put(x0 + (y < 21 - h + 4 ? lean : 0), y, i % 2 ? '#3d6a54' : '#2f5a48');
        if (i % 2 === 0) for (let k = 0; k < 4; k++) c.put(x0 + lean, 21 - h + k, '#6a4a3a');
    }
    return outline(c);
}

// ── The beaver (30×16 frames, facing right): swimming (2 frames: head bob, ripples), diving (its tail up), bubbles ─────
const BEAVER = { fur: '#7a4e2e', dark: '#4e3220', lit: '#a87850', tail: '#3a2a24', tooth: '#f0e8d8', eye: '#120f18', foam: '#c4ccf4' };
function beaverFrame (kind)
{
    const c = canvas(30, 16), water = 11;
    if (kind === 'swim0' || kind === 'swim1') {
        const bob = kind === 'swim1' ? 1 : 0;
        for (let y = 0; y < water; y++) for (let x = 0; x < 30; x++) {
            if (ellipse(x, y, 13, water + 2, 10, 7)) c.put(x, y, y < water - 3 && x > 8 && x < 18 ? BEAVER.lit : BEAVER.fur);     // back above the water
            if (ellipse(x, y, 22, 6 + bob, 5, 4.5)) c.put(x, y, x > 24 ? BEAVER.lit : BEAVER.fur);                               // head
        }
        c.put(19, 3 + bob, BEAVER.dark); c.put(20, 3 + bob, BEAVER.fur);                                                       // ear
        c.put(23, 6 + bob, BEAVER.eye); c.put(26, 7 + bob, BEAVER.eye); c.put(27, 7 + bob, BEAVER.dark);                        // eye, nose
        c.put(25, 10 + bob, BEAVER.tooth); c.put(26, 10 + bob, BEAVER.tooth);                                                  // teeth
        for (let x = 0; x < 6; x++) c.put(x, water - 1, BEAVER.tail);                                                         // the flat tail at the waterline
        for (let x = 1; x < 29; x++) if ((x + bob * 2) % 4 !== 0) c.put(x, water + ((x >> 2) % 2), BEAVER.foam, 0.8);         // ripples around it
        for (const dx of [-1, 0, 1]) c.put(28 + dx, water + 2, BEAVER.foam, 0.7);
    } else if (kind === 'dive') {
        for (let y = 3; y < water; y++) for (let x = 12; x < 18; x++) if (ellipse(x, y, 14.5, 6.5, 3, 4)) c.put(x, y, BEAVER.tail);   // tail up
        for (let y = 9; y < water; y++) for (let x = 13; x < 16; x++) c.put(x, y, BEAVER.dark);
        for (const [x, y] of [[9, 4], [20, 3], [8, 8], [21, 7], [11, 1], [18, 1]]) c.put(x, y, BEAVER.foam);                       // splash
        for (let x = 5; x < 25; x++) if (x % 3) c.put(x, water, BEAVER.foam, 0.8);
    } else {
        for (const [cx, cy, r] of [[10, 9, 2], [16, 7, 1.5], [20, 10, 1.2], [13, 4, 1]]) for (let y = 0; y < 16; y++) for (let x = 0; x < 30; x++) {
            const d = Math.hypot(x - cx, y - cy);
            if (d <= r + 0.4 && d >= r - 0.6) c.put(x, y, BEAVER.foam, 0.9);
        }
        for (let x = 6; x < 24; x++) if (x % 4 !== 1) c.put(x, water + 1, BEAVER.foam, 0.6);
    }
    return kind === 'bubbles' ? c : outline(c);
}

// ── Animals on the banks (facing right, feet on the bottom row) ─────────────────────────────────────────────
// The beaver on land (30×20 frames): walking (2), sitting up gnawing a branch (2), jumping into the water.
function shoreBeaver (kind)
{
    const c = canvas(30, 20), B = BEAVER;
    const legs = (x, y, step) => { for (let k = 0; k < 2; k++) c.put(x + (step ? k : -k), y + k, B.dark); };
    if (kind === 'walk0' || kind === 'walk1') {
        const step = kind === 'walk1';
        for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) {
            if (ellipse(x, y, 14, 13, 9, 5)) c.put(x, y, y < 11 ? B.lit : B.fur);                                    // body
            if (ellipse(x, y, 23, 11 + (step ? 1 : 0), 4.5, 3.8)) c.put(x, y, B.fur);                                  // head
        }
        for (let y = 13; y < 17; y++) for (let x = 0; x < 7; x++) if (ellipse(x, y, 3, 15, 3.5, 2)) c.put(x, y, B.tail);   // flat tail
        c.put(25, 10 + (step ? 1 : 0), B.eye); c.put(27, 11 + (step ? 1 : 0), B.eye); c.put(21, 8, B.dark);
        c.put(26, 14 + (step ? 1 : 0), B.tooth);
        legs(9, 17, step); legs(18, 17, !step);
    } else if (kind === 'gnaw0' || kind === 'gnaw1') {
        const bite = kind === 'gnaw1';
        for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) {
            if (ellipse(x, y, 13, 13, 6, 6.5)) c.put(x, y, x > 15 ? B.lit : B.fur);                                    // sitting up
            if (ellipse(x, y, 17, 5 + (bite ? 1 : 0), 4.5, 4)) c.put(x, y, B.fur);                                     // head up
        }
        for (let y = 16; y < 19; y++) for (let x = 0; x < 9; x++) c.put(x, y, B.tail);
        c.put(19, 4 + (bite ? 1 : 0), B.eye); c.put(21, 5 + (bite ? 1 : 0), B.eye);
        for (let x = 16; x < 27; x++) c.put(x, 9, '#6e5038'), c.put(x, 10, x % 3 ? '#85623f' : '#a8835a');           // the branch in its paws
        c.put(20, 8 + (bite ? 1 : 0), B.tooth);
        if (bite) { c.put(24, 7, '#c9a06a'); c.put(26, 5, '#c9a06a'); }                                              // chips flying
        legs(10, 18, false); legs(16, 18, true);
    } else {
        for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) {
            if (ellipse(x, y, 15, 9, 10, 4)) c.put(x, y, y < 8 ? B.lit : B.fur);                                       // stretched out, diving
            if (ellipse(x, y, 25, 11, 4, 3)) c.put(x, y, B.fur);
        }
        for (let x = 0; x < 6; x++) c.put(x, 6 - (x >> 1), B.tail);
        c.put(27, 10, B.eye);
    }
    return outline(c);
}

// The deer (36×32 frames): walking (2), drinking (head down to the water), leaping away.
const DEER = { coat: '#9a6a44', lit: '#b88458', belly: '#e0c098', dark: '#3a2a22', white: '#f0e8dc' };
function deer (kind)
{
    const c = canvas(36, 32), D = DEER;
    const leap = kind === 'leap', drink = kind === 'drink', step = kind === 'walk1';
    const by = leap ? 14 : 16;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 36; x++) {
        if (ellipse(x, y, 16, by, 10, 5)) c.put(x, y, y > by + 2 ? D.belly : y < by - 2 ? D.lit : D.coat);          // body
    }
    // Neck and head: up and forward, or down to the water.
    const neck = drink ? [[25, 17], [27, 19], [28, 21], [29, 23], [30, 25]] : [[24, 12], [25, 11], [26, 10], [27, 9]];
    for (const [x, y] of neck) for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) c.put(x + k, y + j, D.coat);
    const [hx, hy] = drink ? [31, 26] : [28, 7];
    for (let y = hy - 2; y <= hy + 2; y++) for (let x = hx - 1; x <= hx + 4; x++) if (ellipse(x, y, hx + 1.5, hy, 3.2, 2.4)) c.put(x, y, D.coat);
    c.put(hx + 4, hy + (drink ? 1 : 0), D.dark);                                                                     // nose
    c.put(hx + 1, hy - 1, D.dark);                                                                                   // eye
    for (const [ex, ey] of drink ? [[29, 22], [28, 22]] : [[27, 4], [26, 3], [26, 4], [29, 4], [29, 3]]) c.put(ex, ey, ex === 29 ? D.coat : D.lit);                // ear
    c.put(6, by - 3, D.white); c.put(5, by - 3, D.white); c.put(6, by - 2, D.white);                                // the white tail
    // Legs: thin, dark hooves; spread out in a leap.
    const legs = leap ? [[9, -1], [12, -1], [21, 1], [24, 1]] : step ? [[9, 1], [12, 0], [21, 0], [24, 1]] : [[9, 0], [12, 1], [21, 1], [24, 0]];
    for (const [lx, lean] of legs) for (let y = by + 3; y < by + 13; y++) {
        const x = lx + Math.round((y - by - 3) * lean * (leap ? 0.5 : 0.2));
        c.put(x, y, y >= by + 11 ? D.dark : D.coat);
    }
    for (const [sx, sy] of [[13, by - 1], [18, by], [10, by + 1]]) c.put(sx, sy, D.belly);                        // a few spots
    return outline(c);
}

// The owl on a broken branch stump (26×44 frames): looking at the boat, turned left, turned right, blinking, hooting.
const OWL = { body: '#7a6a58', light: '#b8a488', dark: '#4a3e34', face: '#d8c8a8', eye: '#ffcf3a', pupil: '#120f18', beak: '#e0a040' };
function owl (kind)
{
    const c = canvas(26, 44), O = OWL, cx = 13;
    // The stump: a dead trunk with a short branch, lit on its right side.
    for (let y = 22; y < 44; y++) for (let x = 9; x < 17; x++) c.put(x, y, x >= 15 ? '#5a4436' : x === 9 ? '#2a2020' : '#3e302a');
    for (let x = 16; x < 23; x++) c.put(x, 26 - ((x - 16) >> 1), '#3e302a'), c.put(x, 27 - ((x - 16) >> 1), '#2a2020');
    for (let x = 8; x < 18; x++) c.put(x, 22, '#6a5444');
    const puff = kind === 'hoot' ? 1 : 0;
    // Body: an egg with a lighter, barred breast.
    for (let y = 6; y < 23; y++) for (let x = 3; x < 23; x++) {
        if (!ellipse(x, y, cx, 15, 7 + puff, 8)) continue;
        const breast = ellipse(x, y, cx, 17, 4.5 + puff, 5.5);
        c.put(x, y, breast ? ((y % 3 === 0) ? O.light : O.face) : (x + y) % 4 === 0 ? O.dark : O.body);
    }
    // Head: round with ear tufts; its face turned with the head.
    const turn = kind === 'left' ? -2 : kind === 'right' ? 2 : 0;
    for (let y = 0; y < 11; y++) for (let x = 3; x < 23; x++) if (ellipse(x, y, cx, 6, 7, 5.5)) c.put(x, y, O.body);
    for (const s of [-1, 1]) { c.put(cx + s * 5, 0, O.dark); c.put(cx + s * 5, 1, O.body); c.put(cx + s * 4, 1, O.body); }
    for (let y = 2; y < 11; y++) for (let x = 5; x < 21; x++) if (ellipse(x, y, cx + turn, 6, 5, 4)) c.put(x, y, O.face);
    const shut = kind === 'blink';
    for (const s of [-1, 1]) {
        const ex = cx + turn + s * 2 + (turn ? Math.sign(turn) : 0) * (s > 0 ? 0 : 0);
        if (turn && Math.sign(turn) !== s && Math.abs(turn) > 1) continue;     // the far eye hidden when it looks aside
        if (shut) { c.put(ex - 1, 5, O.dark); c.put(ex, 5, O.dark); c.put(ex + 1, 5, O.dark); continue; }
        for (let y = 4; y <= 6; y++) for (let x = ex - 1; x <= ex + 1; x++) c.put(x, y, O.eye);
        c.put(ex + (turn ? Math.sign(turn) : 0), 5, O.pupil);
    }
    c.put(cx + turn, 7, O.beak); c.put(cx + turn, 8, O.beak);
    if (kind === 'hoot') { c.put(cx + turn - 1, 8, O.beak); c.put(cx + turn + 1, 8, O.beak); c.put(cx + turn, 9, O.pupil); }
    // Feet gripping the stump.
    for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) c.put(cx + s * 3 + k, 22, O.beak);
    return outline(c);
}

// ── The mooring post at the start (14×52): the boat is tied to it until the rope snaps ────────────────────────
function mooringPost ()
{
    const c = canvas(14, 52);
    for (let y = 8; y < 50; y++) for (let x = 4; x < 10; x++) c.put(x, y, x >= 8 ? '#6e5038' : x === 4 ? '#3a2a22' : '#55402e');
    for (let x = 3; x < 11; x++) { c.put(x, 8, '#a8835a'); c.put(x, 9, '#85623f'); }             // its cap
    for (let x = 3; x < 11; x++) c.put(x, 22, '#cfc4a4'), c.put(x, 24, '#cfc4a4');               // rope wound round it
    for (let x = 4; x < 10; x++) c.put(x, 23, '#a89a78');
    for (let y = 0; y <= 6; y++) for (let x = 4; x <= 9; x++) c.put(x, y, y === 0 || y === 6 || x === 4 || x === 9 ? '#3a2a22' : '#ffe9a8');   // lantern
    for (let x = 1; x < 13; x++) if (x % 3) c.put(x, 50, '#c4ccf4', 0.7);
    return outline(c);
}

// ── The jetty at the landing (128×44): a plank deck on posts, a lantern post at each end ───────────────────────
function jetty ()
{
    const c = canvas(128, 44);
    for (const px of [8, 36, 64, 92, 118]) for (let y = 26; y < 44; y++) for (let x = px; x < px + 4; x++) c.put(x, y, x === px + 3 ? '#55402e' : '#3a2a22');
    for (let y = 20; y < 28; y++) for (let x = 2; x < 126; x++) {
        c.put(x, y, y === 20 ? '#c79c66' : y === 27 ? '#4a3524' : (x % 12 === 0) ? '#5c4330' : y < 23 ? '#a8835a' : '#85623f');
    }
    for (const lx of [6, 121]) {
        for (let y = 4; y < 20; y++) c.put(lx, y, '#3a2a22');
        for (let y = 0; y <= 5; y++) for (let x = lx - 2; x <= lx + 2; x++) c.put(x, y, y === 0 || y === 5 || Math.abs(x - lx) === 2 ? '#3a2a22' : '#ffe9a8');
    }
    for (let x = 4; x < 124; x++) if (x % 3) c.put(x, 43, '#c4ccf4', 0.6);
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

const OUT = process.argv[2] ?? 'public/assets/own/river';
mkdirSync(OUT, { recursive: true });
const ART = {
    boat: sheet([boatFrame(0), boatFrame(-1), boatFrame(1)]),
    rock: rock(),
    'log-middle': logMiddle(),
    'log-end': logEnd(),
    buoy: sheet([buoy(false), buoy(true)]),
    pine: pine(),
    'round-tree': roundTree(),
    bush: bush(),
    reeds: reeds(),
    jetty: jetty(),
    'mooring-post': mooringPost(),
    'shore-beaver': sheet([shoreBeaver('walk0'), shoreBeaver('walk1'), shoreBeaver('gnaw0'), shoreBeaver('gnaw1'), shoreBeaver('jump')]),
    owl: sheet([owl('front'), owl('left'), owl('right'), owl('blink'), owl('hoot')]),
    deer: sheet([deer('walk0'), deer('walk1'), deer('drink'), deer('leap')]),
    beaver: sheet([beaverFrame('swim0'), beaverFrame('swim1'), beaverFrame('dive'), beaverFrame('bubbles')])
};
for (const [name, c] of Object.entries(ART)) {
    writeFileSync(`${OUT}/${name}.png`, png(c));
    console.log(`${OUT}/${name}.png  ${c.w}×${c.h}`);
}
