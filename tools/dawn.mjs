// Project-owned props for the last level (level 5, the dawn), drawn procedurally. Run: `node tools/dawn.mjs [outDir]` →
// PNGs in public/assets/own/dawn/. A 1px dark outline is added around everything. Deterministic.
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

// ── The owl (the boss): an eagle-owl ("výr", 2026-12-11: the old tawny owl did not look dangerous), from the side
// (32×32 frames, facing right, its feet on row 30): dark streaked plumage, horn-like ear tufts, a heavy brow over
// burning orange eyes, a dark hooked beak, black talons. Frames: sitting; turning its head to us (a glare); the threat
// (puffed up, wings raised, beak open: hooting / spotting the cat); flying (2); scared (ruffled, tufts flat, eyes wide);
// stuck (talons dug into the ground after a dive, wings up, dazed); hurt (eyes squeezed shut, feathers flying); asleep
// (level 1, M12); swooping (wings swept back, talons thrust forward, M15) and far (a dark silhouette gliding, M15);
// the boss fight's (2026-12-20): carrying (flying, legs down gripping a pine cone, drawn apart: OWL_BOSS's `cone`, 2),
// the slam's dive (wings flung up, talons thrust straight down) and cowering (pecked by the bird: head pulled in, eyes
// shut). Being dazed in the ground is `stuck` with the stars circling over it (`dazed`, its own sheet). ─────
const OWL = { body: '#5a4430', dark: '#2a1f15', light: '#9a7448', streak: '#1c140c', face: '#7a5634', eye: '#ff7a10',
    eyeHi: '#ffc040', pupil: '#0c0808', beak: '#2c2c34', beakHi: '#5a5a66', mouth: '#8a1a1a', wing: '#46341f', leg: '#b89a6a',
    claw: '#141018', clod: '#6a4a32' };
const OWL_SIZE = 32;
const line = (c, x0, y0, x1, y1, col, w = 1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (let i = 0; i <= n; i++) { const t = i / n; for (let k = 0; k < w; k++) c.put(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + k, col); }
};
const dots = (c, pts, col) => { for (const [x, y] of pts) c.put(x, y, col); };
const fillEllipse = (c, cx, cy, rx, ry, col) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (ellipse(x, y, cx, cy, rx, ry)) c.put(x, y, typeof col === 'function' ? col(x, y) : col);
    }
};
/** A whole wing from the side: leading edge shoulder → wrist, feathers fanned from the wrist to a ragged trailing edge. */
function owlWing (c, shoulder, wrist, edge, rag = 1)
{
    const O = OWL, pts = [];
    for (let i = 0; i < edge.length - 1; i++) for (let t = 0; t < 1; t += 0.08) pts.push([edge[i][0] + (edge[i + 1][0] - edge[i][0]) * t, edge[i][1] + (edge[i + 1][1] - edge[i][1]) * t]);
    pts.push(edge.at(-1));
    pts.forEach(([x, y], i) => {
        const j = rag * (hash(Math.floor(i / 3), wrist[0], wrist[1]) - 0.3) * 2.2;
        const dx = x - wrist[0], dy = y - wrist[1], L = Math.hypot(dx, dy) || 1;
        line(c, wrist[0], wrist[1], x + dx / L * j, y + dy / L * j, i % 3 === 0 ? O.dark : O.wing);
        line(c, shoulder[0], shoulder[1], x * 0.6 + wrist[0] * 0.4, y * 0.6 + wrist[1] * 0.4, O.wing);
    });
    line(c, shoulder[0], shoulder[1], wrist[0], wrist[1], O.light, 2);
}
/** A horn-like ear tuft: a filled triangle from a base on the head to its tip. */
function owlTuft (c, b0, b1, tip, hi)
{
    for (let t = 0; t <= 1; t += 0.1) line(c, b0[0] + (b1[0] - b0[0]) * t, b0[1] + (b1[1] - b0[1]) * t, tip[0], tip[1], OWL.dark);
    line(c, b1[0], b1[1], tip[0], tip[1], hi);
}
/** A foot: feathered toes and long black claws, gripping (closed) or thrust out (open). */
function owlTalons (c, x, y, open)
{
    dots(c, [[x, y - 1], [x + 1, y - 1]], OWL.leg);
    dots(c, open ? [[x + 2, y - 1], [x + 3, y], [x + 4, y + 1], [x - 1, y], [x - 2, y + 1], [x + 2, y + 1], [x + 2, y + 2]]
        : [[x - 1, y], [x, y], [x + 1, y], [x + 2, y], [x + 3, y], [x + 4, y + 1], [x - 2, y + 1]], OWL.claw);
}
function sideOwl (kind)
{
    if (kind === 'far') return farOwl();
    const c = canvas(OWL_SIZE, OWL_SIZE), O = OWL;
    const carry = kind === 'carry0' || kind === 'carry1';
    const fly = kind === 'fly0' || kind === 'fly1' || kind === 'swoop' || carry, threat = kind === 'spot';
    const wingsUp = threat || kind === 'stuck' || kind === 'hurt' || kind === 'dive';
    const puffed = threat || kind === 'scared';
    // Wings behind the body.
    if (wingsUp) {
        owlWing(c, [16, 13], [21, 1], [[27, 2], [29, 8]]);                                        // the far one, over the head
        owlWing(c, [13, 14], [6, 2], [[0, 7], [0, 17], [4, 26], [11, 25]]);
    }
    if (kind === 'swoop') owlWing(c, [14, 13], [8, 4], [[0, 6], [0, 13], [6, 18], [12, 17]]);
    if (kind === 'fly0' || kind === 'carry0') owlWing(c, [14, 13], [9, 1], [[2, 0], [0, 7], [5, 13], [12, 15]]);
    if (kind === 'fly1' || kind === 'carry1') owlWing(c, [14, 15], [9, 22], [[2, 29], [0, 24], [4, 19], [12, 17]]);
    // Body: an upright egg (lying forward in flight; lower when stuck), puffed up in the threat or when scared.
    const low = kind === 'stuck' || kind === 'duck';
    const by = fly ? 16 : low ? 21 : kind === 'dive' ? 17 : 20, bx = fly ? 14 : 15;
    const rx = fly ? 10 : puffed ? 9.5 : 8, ry = fly ? 6 : puffed ? 10.5 : low ? 9 : 10;
    fillEllipse(c, bx, by, rx, ry, (x, y) => {
        if (fly ? y > by : x > bx + 1) return (x + Math.floor(y / 2)) % 3 === 0 ? O.streak : y % 4 === 0 ? O.light : O.body;   // streaked breast
        return (x * 3 + y) % 5 === 0 ? O.light : (x + y) % 4 === 0 ? O.dark : O.body;
    });
    if (!fly && !wingsUp) {                                                                     // the folded wing
        fillEllipse(c, 12, 20, 5.5, 8, (x, y) => y > 21 ? (x % 2 === 0 ? O.dark : O.wing) : (y + Math.abs((x % 4) - 2)) % 3 === 0 ? O.dark : O.wing);
        line(c, 9, 26, 6, 30, O.dark); line(c, 10, 27, 8, 30, O.wing);
    }
    if (kind === 'dive') line(c, 12, 9, 10, 5, O.dark, 2);                                       // tail up, plunging
    else if (!fly) line(c, 7, 27, 4, 30, O.dark, 2); else line(c, 4, 16, 0, 18, O.dark, 2);     // tail
    // Head: big and flat-topped; horn-like tufts (flattened back when scared, drooping asleep).
    const hx = fly ? 23 : 18, hy = fly ? 12 : kind === 'sleep' ? 10 : kind === 'stuck' ? 11 : kind === 'duck' ? 15 : kind === 'dive' ? 13 : 9;
    fillEllipse(c, hx, hy, 6.5, 5.5, (x, y) => ((x + y) % 4 === 0 ? O.dark : O.body));
    const flat = kind === 'scared' || kind === 'hurt' || kind === 'duck', droop = kind === 'sleep';
    owlTuft(c, [hx - 5, hy - 3], [hx - 2, hy - 4], flat ? [hx - 11, hy - 5] : droop ? [hx - 9, hy - 6] : [hx - 9, hy - 8], O.body);
    owlTuft(c, [hx - 1, hy - 5], [hx + 2, hy - 4], flat ? [hx - 6, hy - 8] : droop ? [hx - 2, hy - 8] : [hx + 1, hy - 9], O.light);   // tips stay inside the frame
    if (kind === 'turn') {
        // Looking at us: the facial disc round, both eyes glaring under a V of brows, the beak in the middle.
        const fx = hx + 1;
        fillEllipse(c, fx, hy + 1, 4.6, 4, O.face);
        dots(c, [[fx - 4, hy - 2], [fx - 3, hy - 1], [fx - 2, hy - 1], [fx - 1, hy], [fx + 4, hy - 2], [fx + 3, hy - 1], [fx + 2, hy - 1], [fx + 1, hy]], O.streak);
        for (const ex of [fx - 3, fx + 2]) { dots(c, [[ex, hy], [ex + 1, hy], [ex, hy + 1]], O.eye); c.put(ex + 1, hy + 1, O.pupil); }
        dots(c, [[fx, hy + 2], [fx, hy + 3]], O.beak);
    } else {
        // Facial disc, the eye under a heavy brow slanting down to the beak.
        fillEllipse(c, hx + 3, hy + 1, 3.6, 4, O.face);
        dots(c, [[hx + 1, hy - 3], [hx + 2, hy - 2], [hx + 3, hy - 2], [hx + 4, hy - 1], [hx + 5, hy - 1], [hx + 6, hy],
            [hx + 1, hy - 2], [hx + 2, hy - 1], [hx + 3, hy - 1], [hx + 5, hy]], O.streak);
        const ex = hx + 2, ey = hy;
        if (kind === 'sleep') dots(c, [[ex, ey + 1], [ex + 1, ey + 1], [ex + 2, ey + 1]], O.streak);                 // shut
        else if (kind === 'hurt' || kind === 'duck') dots(c, [[ex, ey], [ex + 1, ey + 1], [ex + 2, ey]], O.streak);   // squeezed shut
        else if (kind === 'stuck') { dots(c, [[ex, ey + 1], [ex + 1, ey + 1]], O.eye); c.put(ex + 2, ey + 1, O.pupil); }   // dazed, looking down
        else if (kind === 'sit') { dots(c, [[ex, ey], [ex + 1, ey], [ex, ey + 1]], O.eye); dots(c, [[ex + 2, ey], [ex + 1, ey + 1], [ex + 2, ey + 1]], O.pupil); c.put(ex, ey, O.eyeHi); }
        else { dots(c, [[ex, ey], [ex + 1, ey], [ex + 2, ey], [ex, ey + 1], [ex + 2, ey + 1], [ex + 1, ey + 2]], O.eye); c.put(ex + 1, ey + 1, O.pupil); c.put(ex, ey, O.eyeHi); }   // wide
        // The hooked beak (open in the threat).
        dots(c, [[hx + 6, hy + 1], [hx + 7, hy + 1], [hx + 7, hy + 2], [hx + 7, hy + 3]], O.beak); c.put(hx + 6, hy + 1, O.beakHi);
        if (threat) { dots(c, [[hx + 6, hy + 4], [hx + 7, hy + 5]], O.beak); c.put(hx + 6, hy + 3, O.mouth); }
        else c.put(hx + 6, hy + 2, O.beak);
    }
    // Feathers flying off (scared, hurt).
    if (kind === 'scared') for (const [x, y] of [[3, 8], [28, 2], [2, 20], [29, 16]]) { c.put(x, y, O.light); c.put(x + 1, y, O.body); }
    if (kind === 'hurt') for (const [x, y] of [[1, 4], [29, 1], [0, 14], [30, 12], [26, 24], [2, 28]]) { c.put(x, y, O.light); c.put(x + 1, y, O.body); }
    if (kind === 'stuck') {
        for (const [x, y] of [[8, 30], [9, 29], [22, 30], [23, 29], [7, 31], [24, 31], [11, 31], [20, 31]]) c.put(x, y, O.clod);   // clods kicked up
    }
    if (kind === 'duck') for (const [x, y] of [[8, 30], [22, 30], [7, 31], [24, 31], [12, 31]]) c.put(x, y, O.clod);
    // Feet: gripping (sitting), tucked under in flight, thrust forward with the talons open in the swoop.
    if (kind === 'swoop') { line(c, 18, 20, 22, 25, O.leg, 2); owlTalons(c, 22, 26, true); line(c, 15, 21, 18, 26, O.leg, 2); owlTalons(c, 18, 27, true); }
    else if (carry) { line(c, 13, 21, 13, 26, O.leg, 2); line(c, 17, 21, 17, 26, O.leg, 2); owlTalons(c, 12, 28, false); owlTalons(c, 16, 28, false); }
    else if (kind === 'dive') { line(c, 13, 25, 12, 28, O.leg, 2); line(c, 17, 25, 18, 28, O.leg, 2); owlTalons(c, 11, 30, true); owlTalons(c, 18, 30, true); }
    else if (fly) { dots(c, [[15, 22], [16, 22], [18, 22], [19, 22]], O.claw); }
    else { owlTalons(c, 13, 30, false); owlTalons(c, 18, 30, false); }
    return outline(c);
}

/** The owl far off (M15 step 6): a dark silhouette gliding, wings spread wide, horn tufts, two orange eye glints. */
function farOwl ()
{
    const c = canvas(OWL_SIZE, OWL_SIZE), D = '#241a20', E = '#ff7a10';
    // A wide bent wing (an M from the side): up from the shoulder to the wrist, then out and down to the fingered tip;
    // a hint of the far wing over the back.
    line(c, 14, 16, 8, 11, D, 3); line(c, 8, 11, 1, 13, D, 2);
    for (const [x, y] of [[1, 15], [3, 15], [5, 15], [7, 15], [9, 15]]) line(c, x, y, x + 1, y - 2, D);   // trailing feathers
    for (let x = 9; x < 14; x++) line(c, x, 14, x, 16, D);
    line(c, 15, 15, 18, 10, D, 2); line(c, 18, 10, 20, 12, D);
    fillEllipse(c, 16, 17, 5, 2.8, D);                                                              // body
    fillEllipse(c, 22, 16, 3.6, 3.2, D);                                                            // head
    line(c, 20, 13, 19, 10, D); line(c, 23, 13, 23, 10, D);                                         // horn tufts
    line(c, 11, 18, 7, 19, D, 2);                                                                   // the tail
    c.put(24, 15, E); c.put(25, 16, E); c.put(24, 16, '#ffc040');
    return outline(c);
}

/**
 * Stars circling over the dazed owl's head (2026-12-20): three yellow stars on a flat ellipse, the ones behind the head
 * dimmer; 4 frames, a third of the way round in all (the stars are alike: it loops). 28×10 a frame.
 */
function dazedStars ()
{
    const W = 28, H = 10, frames = [];
    for (let f = 0; f < 4; f++) {
        const c = canvas(W, H);
        const stars = [0, 1, 2].map(i => (f / 4 + i) * Math.PI * 2 / 3).map(a => ({ x: W / 2 + Math.cos(a) * 11, y: H / 2 + Math.sin(a) * 3, front: Math.sin(a) >= 0 }));
        for (const st of stars.sort((a, b) => a.y - b.y)) {
            const core = st.front ? '#fff6b0' : '#c8a838', arm = st.front ? '#ffd24a' : '#8a7020';
            c.put(st.x, st.y, core);
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.put(st.x + dx, st.y + dy, arm);
        }
        frames.push(outline(c));
    }
    return sheet(frames);
}

/**
 * The pine cone the owl drops (2026-12-20; of three designs drawn — a long spruce cone, this one, a storybook cone with
 * needles — the user picked this): a chunky round pine cone, big diamond scales, dark gaps. 10×12 frames, 2 (upright,
 * then turned a quarter as it tumbles; the game also spins it).
 */
const CONE = { dark: '#3e2414', mid: '#7a4a26', light: '#b07a42', tip: '#e0b070', stem: '#4a3020' };
function cone (turned)
{
    const c = canvas(10, 12), C = CONE;
    line(c, 5, 0, 5, 1, C.stem);
    fillEllipse(c, 4.5, 6.5, 4, 4.8, (x, y) => {
        const u = (x + y + (turned ? 1 : 0)) % 4, v = (x - y + 20 + (turned ? 1 : 0)) % 4;
        return u === 0 || v === 0 ? C.dark : (u === 2 && v === 2 ? C.tip : C.mid);
    });
    c.put(turned ? 6 : 3, 5, C.light); c.put(turned ? 3 : 6, 8, C.light);
    return outline(c);
}

/** The edge arrow's face (M15 step 6): an eagle-owl's face in the dark, horn tufts, burning orange eyes under a frown (16×14). */
function owlEyes ()
{
    const c = canvas(16, 14), D = '#1e1620', R = '#4a3428', E = '#ff7a10', H = '#ffc040', P = '#0c0808';
    for (let y = 0; y < 14; y++) for (let x = 0; x < 16; x++) if (ellipse(x, y, 7.5, 8, 7, 5.6)) c.put(x, y, D);   // a broad head
    line(c, 3, 4, 0, 0, D, 1); line(c, 4, 4, 1, 0, D, 1); line(c, 12, 4, 15, 0, D, 1); line(c, 11, 4, 14, 0, D, 1);   // horn tufts
    for (const cx of [4.5, 10.5]) for (let y = 5; y <= 12; y++) for (let x = 0; x < 16; x++) {                       // facial discs (rings)
        const d = Math.hypot(x - cx, y - 8.5);
        if (d > 2.3 && d <= 3.2) c.put(x, y, R);
    }
    for (const cx of [4, 10]) { c.put(cx, 8, E); c.put(cx + 1, 8, E); c.put(cx, 9, E); c.put(cx + 1, 9, P); c.put(cx, 8, H); }   // burning eyes
    dots(c, [[2, 6], [3, 6], [4, 7], [5, 7], [13, 6], [12, 6], [11, 7], [10, 7]], '#0c0808');                       // the frown
    dots(c, [[7, 10], [8, 10], [8, 11], [7, 11]], '#2c2c34');                                                       // the hooked beak
    return outline(c);
}

// ── A boulder with a crack (32×32 frames): it closes a hidden room; each claw hit cracks it more (3 stages) ─────────
// A rounded block of warm grey stone with moss on top, lit from the right; the first frame already shows a thin crack
// (the hint), the next ones split it wider with chips missing. `cave` (2026-12-11, level 2's cave-in): cool violet-grey
// cave rock with crystal flecks instead of moss.
const BOULDER_ROCK = {
    dawn: ['#c8b8a8', '#a89888', '#887868', '#6a5a4e'],
    cave: ['#a49cb4', '#7c7690', '#5a5670', '#3e3b50']
};
function boulder (stage, look = 'dawn')
{
    const rock = BOULDER_ROCK[look];
    const c = canvas(32, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const inside = ellipse(x, y, 15.5, 17, 15.5, 15) && y >= 2;
        if (!inside) continue;
        const light = ((x - 16) * 0.7 + (12 - y) * 0.5) / 16, n = hash(x >> 1, y >> 1, 21) * 0.3;
        const v = light + n;
        let col = v > 0.5 ? rock[0] : v > 0.1 ? rock[1] : v > -0.3 ? rock[2] : rock[3];
        if (look === 'dawn' && y < 9 && hash(x, y, 22) < 0.45 && ellipse(x, y, 14, 4, 13, 6)) col = y < 6 ? '#8ac860' : '#5a9a48';   // moss
        if (look === 'cave' && hash(x, y, 23) < 0.035) col = hash(x, y, 24) < 0.5 ? '#7ae0e8' : '#b48ae8';            // crystal flecks
        c.put(x, y, col);
    }
    // The crack: a zigzag down the middle, wider and branching with each hit; chips missing at stage 2.
    const zig = [[15, 6], [16, 9], [14, 12], [16, 15], [15, 18], [17, 21], [15, 24], [16, 27]];
    const len = stage === 0 ? 4 : zig.length;
    for (let k = 1; k < len; k++) {
        const [x0, y0] = zig[k - 1], [x1, y1] = zig[k];
        for (let t = 0; t <= 1; t += 0.2) {
            const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t);
            c.put(x, y, '#2a201c');
            if (stage >= 1) c.put(x + 1, y, '#3e3028');
            if (stage >= 2) c.put(x - 1, y, '#3e3028');
        }
    }
    if (stage >= 1) for (const [x, y] of [[13, 13], [12, 14], [11, 15], [18, 20], [19, 21], [20, 22]]) c.put(x, y, '#2a201c');     // branches
    if (stage >= 2) {
        for (const [x, y] of [[9, 8], [10, 8], [23, 25], [24, 25], [22, 26]]) c.put(x, y, '#2a201c');
        for (const [cx, cy] of [[6, 20], [26, 12]]) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) c.put(cx + x, cy + y, '#1e1612');   // chips out
    }
    return outline(c);
}

// ── Home: the cottage (112×104 frames: the door shut, the door open with warm light inside) and a little fence ─────
// A log cabin on a stone footing, a red shingle roof, a stone chimney on the right, a lit window with a cross and a
// flower box on the left of the door. The door's centre is at x 56 (COTTAGE.DOOR_X), its threshold on the bottom row.
const HOME = { log: '#8a5a38', logL: '#b07a4a', logD: '#5a3a24', end: '#c89a68', roof: '#b04838', roofL: '#d8684a', roofD: '#7a2e26',
    stone: '#9a9088', stoneL: '#c0b8ae', stoneD: '#6a625c', glow: '#ffd27a', glowL: '#fff2c0', door: '#6a4028', doorL: '#8a5a38', frame: '#3a2418' };
function cottage (open)
{
    const c = canvas(112, 104), H2 = HOME;
    // Chimney (behind the roof): stones up from the right side of the roof.
    for (let y = 4; y < 44; y++) for (let x = 82; x < 94; x++) c.put(x, y, (Math.floor(y / 4) + Math.floor(x / 6)) % 2 ? H2.stone : y % 4 === 0 ? H2.stoneD : H2.stoneL);
    for (let x = 80; x < 96; x++) { c.put(x, 3, H2.stoneD); c.put(x, 4, H2.stoneL); }
    // Walls: horizontal logs from y 48 to 96, round log ends at both corners.
    for (let y = 48; y < 96; y++) for (let x = 10; x < 102; x++) {
        const band = (y - 48) % 8;
        c.put(x, y, band === 0 ? H2.logD : band < 3 ? H2.logL : H2.log);
    }
    for (let k = 0; k < 6; k++) for (const ex of [8, 101]) for (let y = 49 + k * 8; y < 55 + k * 8; y++) for (let x = ex - 2; x <= ex + 2; x++) {
        if (ellipse(x, y, ex, 52 + k * 8, 3, 3)) c.put(x, y, Math.hypot(x - ex, y - 52 - k * 8) < 1.5 ? H2.logD : H2.end);
    }
    // Stone footing.
    for (let y = 96; y < 104; y++) for (let x = 6; x < 106; x++) c.put(x, y, (Math.floor(y / 4) + Math.floor(x / 7)) % 2 ? H2.stone : y === 96 ? H2.stoneL : H2.stoneD);
    // Roof: shingles in rows, overhanging the walls, a lit edge.
    for (let y = 14; y < 50; y++) {
        const half = 8 + (y - 14) * 1.35;
        for (let x = Math.round(56 - half); x <= Math.round(56 + half); x++) {
            if (x < 0 || x >= 112) continue;
            const row = Math.floor((y - 14) / 5), shift = row % 2 ? 4 : 0;
            c.put(x, y, y >= 47 ? H2.roofD : (x + shift) % 8 === 0 || (y - 14) % 5 === 4 ? H2.roofD : x > 56 ? H2.roofL : H2.roof);
        }
    }
    // The window (left of the door): warm light, a cross frame, a flower box.
    for (let y = 60; y < 78; y++) for (let x = 20; x < 40; x++) {
        const edge = x === 20 || x === 39 || y === 60 || y === 77, cross = x === 29 || x === 30 || y === 68;
        c.put(x, y, edge || cross ? H2.frame : (x + y) % 5 === 0 ? H2.glowL : H2.glow);
    }
    for (let x = 18; x < 42; x++) { c.put(x, 78, H2.logD); c.put(x, 79, H2.doorL); c.put(x, 80, H2.logD); }
    for (const [x, col] of [[21, '#ff8aa0'], [25, '#fff1a8'], [29, '#ff8aa0'], [33, '#fff1a8'], [37, '#ff8aa0']]) { c.put(x, 76, col); c.put(x, 77, '#4c9a44'); }
    // The door (centre x 56, threshold y 96): shut planks, or open — warm light inside, the door swung in, dark edge.
    for (let y = 62; y < 96; y++) for (let x = 46; x < 66; x++) {
        const arch = y < 66 && Math.hypot(x - 55.5, y - 66) > 10;
        if (arch) continue;
        const edge = x === 46 || x === 65 || (y < 66 && Math.hypot(x - 55.5, y - 66) > 9);
        if (edge) { c.put(x, y, H2.frame); continue; }
        if (open) c.put(x, y, x < 50 ? H2.door : (y + x) % 7 === 0 ? H2.glowL : H2.glow);
        else c.put(x, y, (x - 47) % 5 === 4 ? H2.logD : x > 60 ? H2.doorL : H2.door);
    }
    if (!open) { c.put(61, 80, H2.glow); c.put(61, 81, H2.stoneD); }                                    // the handle
    // A doorstep stone.
    for (let x = 44; x < 68; x++) { c.put(x, 96, H2.stoneL); c.put(x, 97, H2.stone); }
    return outline(c);
}
// The cat's bowl by the door (the epilogue, M12 step 10): a blue bowl with a white band, warm milk; two frames of steam
// (16×12, the bowl on the bottom rows; the steam drawn after the outline, see-through).
function bowl (frame)
{
    const c = canvas(16, 12), blue = '#3f6fc8', blueL = '#6f9ae6', blueD = '#2a4a8a', rim = '#e8eef8', milk = '#fff8ec';
    for (let x = 2; x < 14; x++) { c.put(x, 6, rim); c.put(x, 7, x > 3 && x < 12 ? milk : rim); }
    for (let y = 8; y < 11; y++) for (let x = 2 + (y - 8 > 1 ? 1 : 0); x < 14 - (y - 8 > 1 ? 1 : 0); x++) c.put(x, y, y === 9 ? rim : x < 5 ? blueL : x > 11 ? blueD : blue);
    for (let x = 4; x < 12; x++) c.put(x, 11, blueD);
    outline(c);
    const wisps = frame ? [[6, 4], [5, 3], [5, 2], [6, 1], [10, 4], [11, 3], [11, 2], [10, 1]] : [[5, 4], [6, 3], [6, 2], [5, 1], [11, 4], [10, 3], [10, 2], [11, 1]];
    for (const [x, y] of wisps) c.put(x, y, '#f4f0ea', 0.7);
    return c;
}
function fence ()
{
    const c = canvas(32, 16);
    for (const px of [3, 15, 27]) for (let y = 1; y < 16; y++) c.put(px, y, y === 1 ? '#d8b080' : px === 27 ? '#8a5a38' : '#b07a4a'), c.put(px + 1, y, '#8a5a38');
    for (const ry of [5, 10]) for (let x = 0; x < 32; x++) c.put(x, ry, '#b07a4a'), c.put(x, ry + 1, '#7a4a2c');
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

const OUT = process.argv[2] ?? 'public/assets/own/dawn';
mkdirSync(OUT, { recursive: true });
const ART = {
    owl: sheet(['sit', 'turn', 'spot', 'fly0', 'fly1', 'scared', 'stuck', 'hurt', 'sleep', 'swoop', 'far', 'carry0', 'carry1', 'dive', 'duck'].map(sideOwl)),
    dazed: dazedStars(),
    cone: sheet([cone(false), cone(true)]),
    'owl-eyes': owlEyes(),
    boulder: sheet([boulder(0), boulder(1), boulder(2)]),
    'boulder-cave': sheet([boulder(0, 'cave'), boulder(1, 'cave'), boulder(2, 'cave')]),
    cottage: sheet([cottage(false), cottage(true)]),
    fence: fence(),
    bowl: sheet([bowl(0), bowl(1)])
};
for (const [name, c] of Object.entries(ART)) {
    writeFileSync(`${OUT}/${name}.png`, png(c));
    console.log(`${OUT}/${name}.png  ${c.w}×${c.h}`);
}
