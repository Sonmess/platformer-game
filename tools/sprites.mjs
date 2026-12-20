// Project-owned pixel art, drawn as text. Run: `node tools/sprites.mjs` → PNG spritesheets in public/assets/own/.
// Each frame is a list of rows; one character = one pixel (see PALETTE, '.' = transparent).
// Frames are drawn as fills only; a 1px dark outline is added automatically around every sprite
// marked `outline: true`. No dependencies: a tiny PNG encoder lives at the bottom.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const PALETTE = {
    o: '#231a2b',   // outline (added automatically, but can be drawn by hand too)
    g: '#b9bcc6',   // cat fur
    d: '#7b7f8e',   // cat stripes / far legs
    w: '#f1eef2',   // cat chest, muzzle, paws
    p: '#e893a6',   // ears inside, nose
    e: '#5fcf6a',   // eye
    k: '#3a2c24',   // log bark (dark)
    l: '#7a5232',   // log
    s: '#6d6f78',   // stone
    S: '#9a9ca6',   // stone highlight
    r: '#d8452f',   // flame outer
    y: '#ffb53a',   // flame middle
    Y: '#fff1a8',   // flame core
    a: '#4a4e57',   // ash / cold embers
    K: '#1a1a22',   // pupil
    b: '#3b3734',   // hedgehog spines (dark); cool grey so it stands out from the orange-brown ground
    B: '#7a7068',   // hedgehog spines
    h: '#e6c9a0',   // hedgehog face and belly
    n: '#2a1a14',   // hedgehog nose and feet
    c: '#22222e',   // crow feathers
    C: '#4d4d6b',   // crow wing highlight
    L: '#b8bcd6',   // crow rim (light outline)
    F: '#3b86d6',   // feather vane: normal (blue)
    f: '#a6dcff',   //   its light edge
    I: '#9aa4b6',   // feather vane: silver
    i: '#eef2f8',
    J: '#d99a1e',   // feather vane: gold
    j: '#ffe58a',
    q: '#fff8e6',   // feather quill (all kinds)
    M: '#e8607f',   // yarn ball
    m: '#a8344f',   //   wound strands (dark)
    t: '#ffb6c8',   //   highlight
    G: '#7ccf3c',   // snake scales: bright lime, so it reads against the dark bushes and the brown ground
    H: '#3d7a26',   //   its dark pattern
    u: '#e8e27a',   //   belly
    P: '#a64fd1',   //   poison (hood spots, venom); the poison cloud uses the same purple
    A: '#33211a',   // tree bark: dark (cracks, shaded edge)
    D: '#553829',   //   bark
    E: '#7a5538',   //   lit edge, ridges
    N: '#1d4630',   // leaves: dark (also the vine stem)
    O: '#33703a',   //   leaves
    Q: '#5f9e3c',   //   light leaves
    R: '#b3aec8',   // stalactite: lit side
    T: '#7e7996',   //   stone
    U: '#57536b',   //   shade
    V: '#ffcf3a',   // golden fish: gold
    W: '#fff3a6',   //   shine
    X: '#c98a12',   //   shade, fins
    Z: '#120f18',   // crack in the rock (secret room hint)
    1: '#5a4673',   // bat: body and ears
    2: '#33273f',   //   wing membrane
    3: '#ffd85a',   //   eyes
    4: '#d18cab',   //   inside the ears, the mouth
    5: '#24569c',   // blue bird (story, M12): wings and tail; its body is the blue feathers' own blue (F, f)
    6: '#5a4430',   // owl (its portrait, M12; an eagle-owl since 2026-12-11, the browns of the side owl of tools/dawn.mjs): feathers
    7: '#9a7448',   //   breast
    8: '#2a1f15',   //   dark bars, brows, tufts
    9: '#7a5634',   //   facial disc
    0: '#2c2c34',   //   the hooked beak
    x: '#ff7a10',   //   eyes (burning orange)
    z: '#ffc040',   //   their glint
    '!': '#5a3a26', // bear (its portrait, M13 step 8; the browns of tools/chase.mjs): fur
    '+': '#3e281a', //   dark fur, brows
    '%': '#a8845e', //   muzzle, inside the ears
    '=': '#6a1a1e', //   the open mouth (teeth w, nose n, eyes K with a gold V glint)
    '~': '#2b2340', // badge (M18): the medal's face
    '&': '#a8642c', //   bronze rim
    '*': '#e6a466'  //   its lit half
};

// ── Cat: 32×22 frames, facing right, feet on the bottom row ────────────────────────────────
// Parts are composed per frame so the run cycle only changes legs, tail and a 1px body bob.
const W = 32, H = 22;

const HEAD = [          // 10×9, placed at the body's front
    'g.....g...',
    'gg...gg...',
    'gpg.gpg...',
    'ggggggggg.',
    'gggggeKggg',
    'gggggggggp',
    'gggggwwwww',
    '.ggwwwwww.',
    '..gwwww...'
];
const HEAD_HURT = [     // knocked out: "x" eye, mouth open
    'g.....g...',
    'gg...gg...',
    'gpg.gpg...',
    'ggggKgKgg.',
    'gggggKgggg',
    'ggggKgKggp',
    'gggggwwKKw',
    '.ggwwwwKK.',
    '..gwwww...'
];
const HEAD_CLAW = [     // narrowed eye, ears laid back a little
    '..........',
    'gg....g...',
    'gpg..gpg..',
    'ggggggggg.',
    'gggggKKggg',
    'gggggggggp',
    'gggggwwwww',
    '.ggwwwwww.',
    '..gwwww...'
];
const HEAD_MEOW = [     // same head, mouth open
    'g.....g...',
    'gg...gg...',
    'gpg.gpg...',
    'ggggggggg.',
    'gggggeKggg',
    'gggggggggp',
    'gggggwwKKK',
    '.ggwwwKKpK',
    '..gwwwwKK.'
];
const BODY = [          // 18×7
    '.ggdgggdggggdgggg.',
    'ggggggggggggggggg.',
    'gdggggdgggggdggggg',
    'gggggggggggggggggg',
    'ggdggggdggggggggg.',
    '.gwwwwwwwwwwwwwwg.',
    '..wwwwwwwwwwwwww..'
];
// Tails: [x, y] pixels relative to the body's back-top corner, drawn 2px thick (x, y) + (x, y + 1).
const TAIL_UP = [[-1, 1], [-2, 0], [-3, -1], [-3, -2], [-4, -3], [-4, -4], [-3, -5], [-2, -6]];
const TAIL_BACK = [[-1, 1], [-2, 1], [-3, 0], [-4, 0], [-5, -1], [-6, -1], [-7, -2], [-8, -3]];
const TAIL_LOW = [[-1, 2], [-2, 2], [-3, 3], [-4, 3], [-5, 3], [-6, 3], [-7, 2]];

// A leg is a column of pixels from the body's bottom down, each row with an x shift (positive =
// forward). Legs are 2px wide; near legs use fur, far legs the darker shade; the paw row is white
// and one pixel longer towards the front.
function leg (x, shifts, far)
{
    return { x, shifts, far };
}
const STAND = [0, 0, 0, 0, 0];
const FWD = [0, 0, 1, 1, 2];
const BACK = [0, 0, -1, -1, -2];
const TUCK = [1, 1, 2];           // short: tucked under the body (airborne / mid-stride)

/** `extra`: [x, y, colour] pixels drawn last, in frame coordinates (e.g. a raised paw). */
function catFrame ({ bob = 0, tail = TAIL_UP, legs, head = HEAD, extra = [] })
{
    const grid = Array.from({ length: H }, () => Array(W).fill('.'));
    const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H && c !== '.') grid[y][x] = c; };

    const bodyX = 5, bodyY = 10 - bob;                     // body rows 10..16, legs 17..21
    // Far legs first, so the near ones and the body overlap them.
    for (const l of [...legs].sort((a, b) => Number(b.far) - Number(a.far))) {
        l.shifts.forEach((dx, i) => {
            const y = bodyY + BODY.length + i;
            const paw = i === l.shifts.length - 1;
            const c = paw ? 'w' : l.far ? 'd' : 'g';
            put(bodyX + l.x + dx, y, c);
            put(bodyX + l.x + dx + 1, y, c);
            if (paw) put(bodyX + l.x + dx + 2, y, c);
        });
    }
    BODY.forEach((row, y) => [...row].forEach((c, x) => put(bodyX + x, bodyY + y, c)));
    head.forEach((row, y) => [...row].forEach((c, x) => put(bodyX + 13 + x, bodyY - 6 + y, c)));
    for (const [x, y] of tail) { put(bodyX + x, bodyY + y, 'g'); put(bodyX + x, bodyY + y + 1, 'g'); }
    for (const [x, y, c] of extra) put(x, y, c);
    return grid.map(r => r.join(''));
}

const legsStanding = [leg(2, STAND, true), leg(4, STAND, false), leg(12, STAND, true), leg(14, STAND, false)];

const CAT = {
    idle: [
        catFrame({ legs: legsStanding }),
        // Breathing: the body settles by a pixel and the tail tip flicks.
        catFrame({ legs: legsStanding, tail: TAIL_UP.map(([x, y], i) => i >= 6 ? [x - 1, y + 1] : [x, y]) })
    ],
    run: [
        catFrame({ legs: [leg(2, BACK, true), leg(4, BACK, false), leg(12, FWD, true), leg(14, FWD, false)], tail: TAIL_BACK }),
        catFrame({ bob: 1, legs: [leg(4, TUCK, true), leg(6, TUCK, false), leg(11, TUCK, true), leg(12, TUCK, false)], tail: TAIL_BACK }),
        catFrame({ legs: [leg(3, FWD, true), leg(5, FWD, false), leg(11, BACK, true), leg(13, BACK, false)], tail: TAIL_BACK }),
        catFrame({ bob: 1, legs: [leg(2, TUCK, true), leg(4, TUCK, false), leg(13, TUCK, true), leg(14, TUCK, false)], tail: TAIL_BACK })
    ],
    jump: [
        // Rising: stretched, front paws reaching up-forward, hind legs pushing back.
        catFrame({ bob: 2, legs: [leg(1, [-1, -2, -3], true), leg(3, [-1, -2, -3], false), leg(14, [1, 2, 3], true), leg(15, [1, 2, 3], false)], tail: TAIL_LOW }),
        // Falling: legs reaching down for the landing, tail up for balance.
        catFrame({ legs: [leg(2, FWD, true), leg(4, FWD, false), leg(12, FWD, true), leg(14, FWD, false)], tail: TAIL_UP })
    ],
    // Meow: head raised a pixel, mouth wide open (dark with a pink tongue), tail straight up.
    meow: [
        catFrame({ bob: 1, legs: legsStanding, head: HEAD_MEOW, tail: TAIL_UP })
    ],
    // Claw swipe: the near front paw shoots forward under the chin with its claws out, tail back.
    claw: [
        catFrame({
            legs: [leg(2, STAND, true), leg(4, STAND, false), leg(12, STAND, true)], head: HEAD_CLAW, tail: TAIL_BACK,
            extra: [
                // the arm, a row below the chin (the outline keeps the two apart), the white paw, three claws
                ...[20, 21, 22, 23, 24, 25].map(x => [x, 15, 'g']), ...[22, 23, 24, 25, 26].map(x => [x, 14, 'g']),
                [27, 13, 'w'], [28, 13, 'w'], [27, 14, 'w'], [28, 14, 'w'], [29, 14, 'w'],
                [29, 12, 'q'], [30, 13, 'q'], [30, 15, 'q']
            ]
        })
    ],
    // Hurt (the death animation spins and drops it): legs splayed out, tail limp, "x" eye.
    hurt: [
        catFrame({ legs: [leg(1, BACK, true), leg(3, BACK, false), leg(13, FWD, true), leg(15, FWD, false)], head: HEAD_HURT, tail: TAIL_LOW })
    ]
};

// ── Sleeping cat (the story, M12): 32×22 frames, lying curled up on the bottom rows, facing right ──────────────
// The body lies on the ground (no legs), the head rests low on the front with the eye shut, the tail curls down round
// its back. Frame 2 = breathing in: the back rises a pixel.
const HEAD_ASLEEP = HEAD.map((r, y) => y === 4 ? 'gggggddggg' : r);
function catSleepFrame (breath)
{
    const grid = Array.from({ length: H }, () => Array(W).fill('.'));
    const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H && c !== '.') grid[y][x] = c; };
    const bodyX = 6, bodyY = H - BODY.length;
    BODY.forEach((row, y) => [...row].forEach((c, x) => put(bodyX + x, bodyY + y, c)));
    if (breath) for (let x = 3; x <= 12; x++) put(bodyX + x, bodyY - 1, x % 5 === 2 ? 'd' : 'g');
    HEAD_ASLEEP.forEach((row, y) => [...row].forEach((c, x) => put(bodyX + 13 + x, bodyY - 3 + y, c)));
    for (const [x, y] of [[-1, 1], [-2, 2], [-3, 3], [-3, 4], [-2, 5]]) { put(bodyX + x, bodyY + y, 'g'); put(bodyX + x + 1, bodyY + y + 1, 'g'); }
    return grid.map(r => r.join(''));
}
const CAT_SLEEP = [catSleepFrame(false), catSleepFrame(true)];

// ── Waking up (level 1's opening, M12): still lying, the head lifts — a big yawn with the eyes shut, then eyes open ──
const HEAD_YAWN = HEAD_MEOW.map((r, y) => y === 4 ? 'gggggddggg' : r);
function catWakeFrame (head, lift)
{
    const grid = Array.from({ length: H }, () => Array(W).fill('.'));
    const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H && c !== '.') grid[y][x] = c; };
    const bodyX = 6, bodyY = H - BODY.length;
    BODY.forEach((row, y) => [...row].forEach((c, x) => put(bodyX + x, bodyY + y, c)));
    head.forEach((row, y) => [...row].forEach((c, x) => put(bodyX + 13 + x, bodyY - 3 - lift + y, c)));
    // The neck under a lifted head.
    for (let y = bodyY - lift + 4; y < bodyY; y++) for (let x = bodyX + 13; x <= bodyX + 17; x++) put(x, y, 'g');
    for (const [x, y] of [[-1, 1], [-2, 2], [-3, 3], [-3, 4], [-2, 5]]) { put(bodyX + x, bodyY + y, 'g'); put(bodyX + x + 1, bodyY + y + 1, 'g'); }
    return grid.map(r => r.join(''));
}
// 0 = head up, eyes still shut; 1 = the yawn; 2 = awake, looking ahead.
const CAT_WAKE = [catWakeFrame(HEAD_ASLEEP, 2), catWakeFrame(HEAD_YAWN, 3), catWakeFrame(HEAD, 2)];

// ── The stretch: front paws reaching forward along the ground, chest down, rump and tail up, eyes squeezed shut ──
// `dip` = how far the front of the body comes down (the back stays up on the hind legs).
function catStretchFrame (dip)
{
    const grid = Array.from({ length: H }, () => Array(W).fill('.'));
    const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H && c !== '.') grid[y][x] = c; };
    const bodyX = 5, bodyY = 10;
    const drop = x => Math.round(dip * Math.min(1, Math.max(0, (x - 4) / 10)));     // per body column
    // Hind legs standing (far first); front legs short and reaching forward along the ground.
    for (const l of [leg(2, STAND, true), leg(4, STAND, false)]) l.shifts.forEach((dx, i) => {
        const y = bodyY + BODY.length + i, paw = i === l.shifts.length - 1, c = paw ? 'w' : l.far ? 'd' : 'g';
        put(bodyX + l.x + dx, y, c); put(bodyX + l.x + dx + 1, y, c); if (paw) put(bodyX + l.x + dx + 2, y, c);
    });
    const frontTop = bodyY + BODY.length + dip;
    for (const [lx, far] of [[12, true], [14, false]]) {
        const rows = H - frontTop;
        for (let i = 0; i < rows; i++) {
            const y = frontTop + i, paw = i === rows - 1, dx = Math.round(i * dip * 0.9), c = paw ? 'w' : far ? 'd' : 'g';
            put(bodyX + lx + dx, y, c); put(bodyX + lx + dx + 1, y, c);
            if (paw) for (let k = 2; k <= 2 + dip; k++) put(bodyX + lx + dx + k, y, c);
        }
    }
    BODY.forEach((row, y) => [...row].forEach((c, x) => put(bodyX + x, bodyY + y + drop(x), c)));
    const head = dip >= 3 ? HEAD_ASLEEP : HEAD;
    head.forEach((row, y) => [...row].forEach((c, x) => put(bodyX + 13 + Math.ceil(dip / 2) + x, bodyY - 6 + 2 * dip + y, c)));
    for (const [x, y] of TAIL_UP) { put(bodyX + x, bodyY + y - 1, 'g'); put(bodyX + x, bodyY + y, 'g'); }
    return grid.map(r => r.join(''));
}
// 0 = going down, 1 = the full stretch.
const CAT_STRETCH = [catStretchFrame(2), catStretchFrame(4)];

// ── Sliding down the rock (level 2's opening, M12 step 7): flat on its belly, front paws stretched ahead, hind legs back,
// ears and tail streaming behind, mouth open. Drawn level; the game tilts it to the slope.
function catSlideFrame ()
{
    const grid = Array.from({ length: H }, () => Array(W).fill('.'));
    const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H && c !== '.') grid[y][x] = c; };
    const bodyX = 6, bodyY = H - BODY.length - 1;
    // Hind legs stretched back along the rock (far one darker), front paws reaching ahead of the chin.
    for (let x = 0; x <= 6; x++) { put(x, H - 1, x < 2 ? 'w' : 'd'); put(x, H - 2, x < 2 ? 'w' : 'g'); }
    for (let x = bodyX + 15; x <= bodyX + 22; x++) { put(x, H - 1, x >= bodyX + 20 ? 'w' : 'g'); put(x, H - 2, x >= bodyX + 21 ? 'w' : 'd'); }
    BODY.forEach((row, y) => [...row].forEach((c, x) => put(bodyX + x, bodyY + y, c)));
    HEAD_MEOW.forEach((row, y) => [...row].forEach((c, x) => put(bodyX + 13 + x, bodyY - 4 + y, c)));
    // The tail streams back, a little up.
    for (const [x, y] of [[-1, 1], [-2, 0], [-3, 0], [-4, -1], [-5, -1], [-6, -2]]) { put(bodyX + x, bodyY + y, 'g'); put(bodyX + x, bodyY + y + 1, 'g'); }
    return grid.map(r => r.join(''));
}
const CAT_SLIDE = [catSlideFrame()];

// ── Shaking off the dust (after the slide): standing, eyes squeezed shut, body and head swinging a pixel left and right,
// the fur sticking out in tufts on the back.
function catShakeFrame (dx, tufts)
{
    const base = catFrame({ legs: legsStanding, head: HEAD_ASLEEP, tail: dx > 0 ? TAIL_UP : TAIL_UP.map(([x, y], i) => i >= 4 ? [x + 1, y] : [x, y]) });
    const grid = base.map(r => [...r]);
    const out = Array.from({ length: H }, () => Array(W).fill('.'));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const shift = y < 17 ? dx : 0;                                             // the legs stay put
        const sx = x - shift;
        if (sx >= 0 && sx < W && grid[y][sx] !== '.') out[y][x] = grid[y][sx];
    }
    for (const [x, y] of tufts) if (out[y + 1]?.[x] && out[y + 1][x] !== '.') out[y][x] = 'g';
    return out.map(r => r.join(''));
}
// ── Sniffing the air (level 5's opening): standing, the head raised on a stretched neck, eyes shut, the nose up; two frames
// (the head a pixel higher in the second) for the twitch of the nose.
function catSniffFrame (lift)
{
    const grid = catFrame({ legs: legsStanding, head: [], tail: TAIL_UP }).map(r => [...r]);
    const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H && c !== '.') grid[y][x] = c; };
    const bodyX = 5, bodyY = 10;
    for (let y = bodyY - 6 - lift + 6; y <= bodyY; y++) for (let x = bodyX + 13; x <= bodyX + 17; x++) put(x, y, 'g');
    HEAD_ASLEEP.forEach((row, y) => [...row].forEach((c, x) => put(bodyX + 14 + x, bodyY - 6 - lift + y, c)));
    return grid.map(r => r.join(''));
}
const CAT_SNIFF = [catSniffFrame(2), catSniffFrame(3)];

// ── Eating from the bowl (the epilogue, M12 step 10): standing, the head lowered on its neck in front of the front paws,
// eyes shut; two frames (the head a pixel lower in the second) for the lapping.
function catEatFrame (dip)
{
    const grid = catFrame({ legs: legsStanding, head: [], tail: TAIL_UP }).map(r => [...r]);
    const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H && c !== '.') grid[y][x] = c; };
    const bodyX = 5, bodyY = 10, headX = bodyX + 15, headY = bodyY - 2 + dip;
    for (let y = bodyY; y <= headY + 3; y++) for (let x = bodyX + 14; x <= bodyX + 17; x++) put(x, y, 'g');
    HEAD_ASLEEP.forEach((row, y) => [...row].forEach((c, x) => put(headX + x, headY + y, c)));
    return grid.map(r => r.join(''));
}
const CAT_EAT = [catEatFrame(1), catEatFrame(2)];

// ── On the sled (level 8, M16 step 8): 32×22 frames, the sled under it is its own sprite (tools/sled.mjs). Sitting low with
// the haunches tucked (no hind legs), the front paws on the sled's front, the tail streaming back in the wind; the bottom
// row is where it sits on the slats. Frames: sit (two, the tail flutters), meow, duck (flat, ears back), air (tail up,
// paws gripping), brake (leaning back, a front paw stuck out ahead to drag in the snow).
function catSledFrame ({ bodyY = 14, head = HEAD, headDy = 0, tail = TAIL_BACK, front = 'sit', lift = 3 })
{
    const blankGrid = () => Array.from({ length: H }, () => Array(W).fill('.'));
    const bodyX = 5;
    // Body, head and tail first; then the front rises (each column shifted up by up to `lift` px toward the head), so the
    // cat sits up with its rump low on the slats.
    const top = blankGrid();
    const putTop = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H && c !== '.') top[y][x] = c; };
    BODY.forEach((row, y) => [...row].forEach((c, x) => putTop(bodyX + x, bodyY + y, c)));
    head.forEach((row, y) => [...row].forEach((c, x) => putTop(bodyX + 13 + x, bodyY - 6 + headDy + y, c)));
    for (const [x, y] of tail) { putTop(bodyX + x, bodyY + y, 'g'); putTop(bodyX + x, bodyY + y + 1, 'g'); }
    const rise = x => Math.round(Math.min(1, Math.max(0, (x - bodyX - 2) / 14)) * lift);
    const grid = blankGrid();
    const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H && c !== '.') grid[y][x] = c; };
    // The legs and the haunch go under the raised body.
    if (front === 'sit') for (let y = bodyY + 5 - lift; y < H; y++) for (const [x, far] of [[16, true], [18, false]]) { put(bodyX + x, y, y === H - 1 ? 'w' : far ? 'd' : 'g'); put(bodyX + x + 1, y, y === H - 1 ? 'w' : far ? 'd' : 'g'); }
    if (front === 'brake') {
        // The far paw down on the slats, the near one stuck out ahead and down (dragging), white at the tip.
        for (let y = bodyY + 5 - lift; y < H; y++) { put(bodyX + 15, y, 'd'); put(bodyX + 16, y, y === H - 1 ? 'w' : 'd'); }
        [[18, 0], [19, 1], [20, 2], [21, 3], [22, 4], [23, 5], [24, 6]].forEach(([x, dy]) => { const y = bodyY + 4 - lift + dy; put(bodyX + x, y, dy > 4 ? 'w' : 'g'); put(bodyX + x, y + 1, dy > 4 ? 'w' : 'g'); });
    }
    if (front === 'air') for (const x of [14, 16]) for (let y = bodyY + 4; y < H; y++) { put(bodyX + x, y, y === H - 1 ? 'w' : 'g'); put(bodyX + x + 1, y, y === H - 1 ? 'w' : 'd'); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = top[y][x]; if (c !== '.') put(x, y - rise(x), c); }
    // The haunch: the hind paw white on the slats under the rump.
    if (front !== 'none') for (const x of [3, 4, 5, 6]) put(bodyX + x, H - 1, 'w');
    return grid.map(r => r.join(''));
}
const HEAD_DUCK = HEAD_CLAW.map((r, y) => y < 3 ? '..........' : r);          // ears flat back, eyes narrowed
const CAT_SLED = [
    catSledFrame({}),
    catSledFrame({ tail: TAIL_BACK.map(([x, y], i) => i >= 5 ? [x, y + 1] : [x, y]) }),
    catSledFrame({ head: HEAD_MEOW, headDy: -1, tail: TAIL_UP }),
    catSledFrame({ bodyY: 15, head: HEAD_DUCK, headDy: 3, tail: TAIL_LOW.map(([x, y]) => [x, y - 1]), front: 'none', lift: 0 }),
    catSledFrame({ bodyY: 12, head: HEAD_MEOW, tail: TAIL_UP, front: 'air', lift: 1 }),
    catSledFrame({ bodyY: 14, head: HEAD_CLAW, headDy: -1, tail: TAIL_LOW, front: 'brake', lift: 4 })
];

const CAT_SHAKE = [
    catShakeFrame(-1, [[9, 9], [14, 9], [19, 9], [12, 8]]),
    catShakeFrame(1, [[11, 9], [16, 9], [21, 9], [17, 8]])
];

// ── "zZz" over a sleeper: 9×9 frames, a small z and a big Z (white, outlined) ─────────────────────────────────────
const ZZZ = [
    ['.........', '.........', '.........', '..wwww...', '....w....', '...w.....', '..wwww...', '.........', '.........'],
    ['.........', '.wwwwww..', '.....w...', '....w....', '...w.....', '..w......', '.wwwwww..', '.........', '.........']
];

/** A lumpy cluster of leaves `w`×`h` from overlapping circles [x, y, r], lit from the upper left (as the trunk's crown). */
function leafClump (w, h, blobs)
{
    const inside = (x, y) => blobs.find(([bx, by, r]) => (x - bx) ** 2 + (y - by) ** 2 <= r * r);
    return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
        const b = inside(x, y);
        if (!b) return '.';
        const [bx, by, r] = b;
        const d = Math.hypot(x - bx + r * 0.35, y - by + r * 0.35) / r;
        const speckle = (x * 7 + y * 13) % 11 === 0;
        if (d < 0.55) return speckle ? 'O' : 'Q';
        if (d < 1.05) return speckle ? 'N' : 'O';
        return speckle ? 'O' : 'N';
    }).join(''));
}
// ── Thicket (the story, M12): a low dense bush the cat sleeps at (72×40, standing on its bottom row), and a tuft of
// leaves (44×14) drawn in front of the sleeper, so it lies in the bush rather than beside it. ─────────────────────
const THICKET = leafClump(72, 40, [[36, 30, 16], [18, 32, 12], [54, 32, 12], [26, 19, 11], [46, 18, 11], [36, 12, 9],
    [8, 35, 7], [64, 35, 7], [36, 36, 12]]);
const THICKET_FRONT = leafClump(44, 14, [[8, 11, 6], [19, 10, 6], [30, 11, 6], [39, 12, 5], [14, 13, 4], [25, 13, 4]]);

// ── Climbing cat: 32×22 frames, seen from behind, hugging a vine or trunk ─────────────────────────
// Back of the head with both ears, a striped back, the tail hanging down; the paws reach out to the sides. Frame 1
// has the left front and right hind paw up, frame 2 is its mirror image, so the two alternate like climbing steps.
function catClimbFrame ()
{
    const grid = Array.from({ length: H }, () => Array(W).fill('.'));
    const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) grid[y][x] = c; };
    const rows = (x0, y0, lines) => lines.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') put(x0 + x, y0 + y, c); }));
    rows(11, 1, [           // head, 10 wide
        '.g......g.',
        '.gg....gg.',
        '.gggggggg.',
        'gggdggdggg',
        'gggggggggg',
        'ggggddgggg',
        '.gggggggg.'
    ]);
    rows(11, 8, [           // back with stripes, 10 wide
        '..gggggg..',
        '.gggggggg.',
        'ggddggddgg',
        'gggggggggg',
        'gggggggggg',
        'ggddggddgg',
        'gggggggggg',
        '.gggggggg.',
        '..gggggg..'
    ]);
    // Tail: hangs from the rump and curls at the tip.
    for (const [x, y] of [[15, 17], [15, 18], [15, 19], [16, 20], [17, 21]]) { put(x, y, 'g'); put(x + 1, y, 'g'); }
    // Paws: [shoulder/hip x, y] → arm pixels out to the side, white paw at the end.
    const limb = (pts, paw) => { for (const [x, y] of pts) put(x, y, 'g'); for (const [x, y] of paw) put(x, y, 'w'); };
    limb([[11, 8], [10, 7], [9, 6]], [[8, 5], [7, 5], [8, 4]]);             // left front: reaching up
    limb([[21, 10], [22, 10]], [[23, 10], [24, 10], [23, 11]]);             // right front: holding at the shoulder
    limb([[11, 15], [10, 16]], [[9, 17], [8, 17], [9, 18]]);                // left hind: low
    limb([[21, 13], [22, 12]], [[23, 12], [24, 11], [23, 11]]);             // right hind: pulled up
    return grid.map(r => r.join(''));
}
const climbA = catClimbFrame();
const mirror = frame => frame.map(r => [...r].reverse().join(''));
CAT.climb = [climbA, mirror(climbA)];

// ── Tree trunk (climbable): a 16×16 bark tile repeated up the trunk, roots on the ground, a leafy crown on top ───
// Bark: lit left edge, shaded right edge, two wavy cracks (period 8, so the tile repeats seamlessly) and a knot.
const TRUNK_BARK = Array.from({ length: 16 }, (_, y) => {
    const crack1 = 4 + (y % 8 < 4 ? 0 : 1), crack2 = 10 + (y % 8 < 4 ? 1 : 0);
    return Array.from({ length: 16 }, (_, x) => {
        if (x === 0 || x === 15) return 'A';
        if (x === 1) return 'E';
        if (x === 14) return 'A';
        if (x === crack1 || x === crack2) return 'A';
        if (y >= 5 && y <= 7 && x >= 7 && x <= 8) return y === 6 ? 'A' : 'E';      // knot
        if (x === crack1 + 1 || x === crack2 + 1) return 'E';
        return 'D';
    }).join('');
});
const TRUNK_ROOTS = [          // 32×10: the trunk (cols 8..23) flaring into roots on the ground
    '........AEDDADDDDDADDDDA........',
    '........AEDDADDDDDADDDDA........',
    '.......AEDDDADDDDDDADDDDA.......',
    '.......AEDDDADDDDDDADDDDA.......',
    '......AEDDDDDADDDDDDADDDDA......',
    '.....AEDDDADDDADDDDDDADDDDA.....',
    '....AEDDDAA.DDADDDDDADDADDDA....',
    '...AEDDDA...ADDADDDDADA.ADDDA...',
    '.AEEDDDA....AEDDA..ADDA..ADDDA..',
    'AEDDDAA.....AEDA....ADA...ADDDA.'
];
// Crown: 56×40, a lumpy cluster of leaves built from overlapping circles, lit from the upper left.
const TRUNK_CROWN = (() => {
    const CW = 56, CH = 40;
    const blobs = [[28, 22, 15], [15, 24, 11], [41, 24, 11], [21, 13, 10], [35, 12, 10], [28, 8, 8], [9, 30, 7], [47, 30, 7], [28, 31, 9]];
    const inside = (x, y) => blobs.find(([bx, by, r]) => (x - bx) ** 2 + (y - by) ** 2 <= r * r);
    return Array.from({ length: CH }, (_, y) => Array.from({ length: CW }, (_, x) => {
        const b = inside(x, y);
        if (!b) return '.';
        const [bx, by, r] = b;
        const d = Math.hypot(x - bx + r * 0.35, y - by + r * 0.35) / r;      // distance from the lit spot
        const speckle = (x * 7 + y * 13) % 11 === 0;
        if (d < 0.55) return speckle ? 'O' : 'Q';
        if (d < 1.05) return speckle ? 'N' : 'O';
        return speckle ? 'O' : 'N';
    }).join(''));
})();

// ── Vine (climbable): a 14×16 stem tile repeated down, a knot of leaves where it hangs from, a curled tip ───
const VINE_STEM = [
    '......N.......',
    '......N.......',
    '.....NN.......',
    '..QO.N........',
    '.QOONN........',
    '..OON.........',
    '.....N........',
    '.....NN.......',
    '......N.......',
    '.......N......',
    '.......NOOQ...',
    '.......NNOOQ..',
    '.......N.OO...',
    '......NN......',
    '......N.......',
    '......N.......'
];
const VINE_TIP = [
    '......N.......',
    '......N.......',
    '.....NN.......',
    '....OQN.......',
    '...OQQON......',
    '...OQOON......',
    '....OON.......',
    '.....N........',
    '......N.......',
    '..............'
];
const VINE_KNOT = [
    '.....OQQO.........',
    '..OQQOQOOON.OQ....',
    '.OQOONOOQOOOQQO...',
    'NOOONNOOOONNOOON..',
    '.NNOO.NNNOO.NNN...',
    '......ONN.........',
    '.......NN.........',
    '.......N..........'
].map(r => r.padEnd(18, '.'));

// ── Stalactite (cave hazard): 12×26, hanging from its top row, the tip at the bottom; lit from the left ─────────
const STALACTITE = [Array.from({ length: 26 }, (_, y) => {
    const half = Math.max(0, Math.round(5 * Math.pow(1 - y / 25, 0.9)));
    return Array.from({ length: 12 }, (_, x) => {
        const d = x - 5.5;
        if (Math.abs(d) > half + 0.5 || (y > 22 && Math.abs(d) > 0.5)) return '.';
        if (d < -half + 1.5) return 'R';                          // lit edge
        if (d > half - 1.5) return 'U';                           // shaded edge
        return (x + y) % 7 === 0 ? 'U' : 'T';                      // a few streaks of shade
    }).join('');
})];

// ── Golden fish (treasure): 16×12, facing left, a fanned tail on the right; frame 2 = a glint along its back ──────
const FISH = [
    '................',
    '.....XXXX.......',
    '...XVVVVVX....XX',
    '..XVWWVVVVX..XVX',
    '.XVWKVVVVVVXXVVX',
    'XVVVVVVXVVVVVVX.',
    'XVVVVVVVXVVVVVX.',
    '.XVVVVVXVVVVXXVX',
    '..XVVVVVVVVX..XVX',
    '...XXVVVVXX....XX',
    '.....XXXX.......',
    '................'
].map(r => r.padEnd(16, '.').slice(0, 16));
const FISH_GLINT = FISH.map((r, y) => y === 2 ? r.slice(0, 5) + 'WW' + r.slice(7) : y === 3 ? r.slice(0, 7) + 'W' + r.slice(8) : r);

// ── Badges (M18): 20×20 medals, one frame per badge in the list's order (src/core/badges.ts BADGE_IDS). A rim lit at
// the top left around a dark face, a picture in the middle. The finished game on easy / normal / hard: bronze, silver,
// gold. Not the cat's colours of a skin: the sheet is never recoloured (only the cat's textures are).
const BADGE_RIMS = { gold: ['j', 'J'], silver: ['i', 'I'], bronze: ['*', '&'] };
function medal (rim, picture, dy = 0)
{
    const [lit, shade] = BADGE_RIMS[rim];
    const g = Array.from({ length: 20 }, (_, y) => Array.from({ length: 20 }, (_, x) => {
        const d = Math.hypot(x - 9.5, y - 9.5);
        return d < 7.2 ? '~' : d < 9.2 ? (x + y < 19 ? lit : shade) : '.';
    }));
    const ox = Math.floor((20 - picture[0].length) / 2), oy = Math.floor((20 - picture.length) / 2) + dy;
    picture.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') g[oy + y][ox + x] = c; }));
    return g.map(row => row.join(''));
}
const BADGE_PAW = [
    '..%%...%%..',
    '..%%...%%..',
    '%%.......%%',
    '%%.......%%',
    '....%%%....',
    '...%%%%%...',
    '..%%%%%%%..',
    '..%%%%%%%..',
    '...%%.%%...'
];
const BADGE_HOME = [
    '.....r.....',
    '....rrr....',
    '...rrrrr...',
    '..rrrrrrr..',
    '.rrrrrrrrr.',
    '..lllllll..',
    '..lYllkkl..',
    '..lYllkkl..',
    '..lllllkl..'
];
const BADGE_FISH = [
    '..XXXX.....',
    '.XVVVVX..XX',
    'XVWKVVVX.XV',
    'XVVVVVVVXVX',
    'XVVVVVVX.XV',
    '.XVVVVX..XX',
    '..XXXX.....'
];
const BADGE_ALL_FISH = [
    '.W.......W.',
    'WWW.....WWW',
    '.W.......W.',
    '..XXXX.....',
    '.XVVVVX..XX',
    'XVWKVVVX.XV',
    'XVVVVVVVXVX',
    'XVVVVVVX.XV',
    '.XVVVVX..XX',
    '..XXXX.....'
];
const BADGE_SPLASH = [
    '.....f.....',
    '....fFf....',
    '...fFFFf...',
    '...FFFFF...',
    '....FFF....',
    '...........',
    '.f.......f.',
    'fFf.fff.fFf',
    'FFFFFFFFFFF'
];
// The sled badge: a wooden sled from the side on silver runners curled up at the front, on snow, a snowflake.
const BADGE_SLED = [
    '.i......II.',
    'iii....I..I',
    '.i.....I...',
    '.******I...',
    '.&&&&&&I...',
    '..I..I.I...',
    'IIIIIIII...',
    '...........',
    'iiiiiiiiiii'
];
// The feathers badge: a blue feather like the ones the cat collects (FEATHER_TEMPLATE, smaller), with a white glint.
const BADGE_FEATHER = [
    '.........FF',
    '........fFF',
    '.......fFqF',
    '......fFqFF',
    '.....fFqFF.',
    '....fFqFw..',
    '...fFqFF...',
    '...FqFF....',
    '...qFF.....',
    '..q........',
    '.q.........'
];
// The 1001 points badge: the same feather in gold, with the all-fish badge's sparkles.
const BADGE_GOLD_FEATHER = [
    '.W.......JJ',
    'WWW.....jJJ',
    '.W.....jJqJ',
    '......jJqJJ',
    '.....jJqJJ.',
    '....jJqJw..',
    '...jJqJJ.W.',
    '...JqJJ.WWW',
    '...qJJ...W.',
    '..q........',
    '.q.........'
];
const BADGES = [
    medal('gold', BADGE_PAW),                   // bear-clean
    medal('gold', BADGE_SLED),                  // sled-clean
    medal('bronze', BADGE_HOME),                // home-easy
    medal('silver', BADGE_HOME),                // home-normal
    medal('gold', BADGE_HOME),                  // home-hard
    medal('gold', BADGE_FISH),                  // first-fish
    medal('gold', BADGE_ALL_FISH),              // all-fish
    medal('gold', HEAD, 1),                     // nine-lives: the cat's head (grey: badges are not recoloured)
    medal('silver', BADGE_SPLASH),              // river-splash
    medal('gold', BADGE_FEATHER),               // feathers-100
    medal('gold', BADGE_GOLD_FEATHER)           // feathers-1001
];

// ── A crack in the cave rock (16×40, two and a half tiles tall), the only hint of a secret room behind a wall that is not really
// there: a dark zigzag split that widens towards the floor, lit along its left lip, branching, with rubble at its foot. ──
const CRACK = [(() => {
    const g = Array.from({ length: 40 }, () => Array(16).fill('.'));
    const put = (x, y, c) => { if (x >= 0 && x < 16 && y >= 0 && y < 40) g[y][x] = c; };
    for (let y = 1; y < 37; y++) {
        const main = 7 + Math.round(Math.sin(y / 3.4) * 2.2);
        const width = y < 6 ? 1 : y < 16 ? 2 : y < 27 ? 3 : 4;               // wider towards the floor
        for (let k = 0; k < width; k++) put(main + k, y, 'Z');
        put(main - 1, y, 'R');                                              // the lit lip on the left
        if (width > 1) put(main + width, y, 'U');                           // the shaded lip on the right
    }
    for (const [x0, y0, dir, len] of [[7, 5, -1, 4], [9, 12, 1, 5], [6, 19, -1, 5], [10, 25, 1, 4], [6, 30, -1, 4]]) {
        for (let i = 1; i <= len; i++) put(x0 + dir * (i + 1), y0 + i, 'Z');  // branches
    }
    for (const [x, y, c] of [[2, 38, 'T'], [3, 38, 'U'], [3, 37, 'T'], [12, 38, 'T'], [13, 38, 'U'], [13, 37, 'R'], [7, 39, 'U'], [8, 39, 'T'], [10, 39, 'U']]) put(x, y, c);
    return g.map(r => r.join(''));
})()];

// ── Bat (enemy, level 3): 18×14 frames. Hanging upside down from its feet (top row) with its wings wrapped round it;
// flying with the wings up, then down; scared with the wings flung wide and the mouth open. Light rim like the crow's.
const BW = 18, BH = 14;
function batGrid () { return Array.from({ length: BH }, () => Array(BW).fill('.')); }
const bput = (g, x, y, c) => { if (x >= 0 && x < BW && y >= 0 && y < BH) g[y][x] = c; };
function batHang ()
{
    const g = batGrid(), cx = 8.5;
    for (let y = 1; y < 10; y++) for (let x = 0; x < BW; x++) {
        if (((x - cx) / 4.6) ** 2 + ((y - 5.5) / 4.6) ** 2 <= 1) bput(g, x, y, Math.abs(x - cx) < 1.6 ? '1' : '2');
    }
    bput(g, 8, 0, '1'); bput(g, 9, 0, '1');                                    // the feet gripping the branch
    for (let y = 9; y < 13; y++) for (let x = 0; x < BW; x++) if (Math.hypot(x - cx, y - 10.5) <= 2.3) bput(g, x, y, '1');   // head, upside down
    bput(g, 7, 11, '3'); bput(g, 10, 11, '3');
    bput(g, 6, 13, '1'); bput(g, 11, 13, '1');                                 // ears pointing down
    return g.map(r => r.join(''));
}
function batFly (wingsUp, scared = false)
{
    const g = batGrid(), cx = 8.5;
    for (const side of [-1, 1]) {
        for (let k = 0; k <= 7; k++) {
            const x = Math.round(cx + side * (2 + k));
            const top = scared ? 4 : wingsUp ? Math.round(5 - k * 0.6) : Math.round(5 + k * 0.4);
            const bottom = (scared ? 7 : wingsUp ? Math.round(8 - k * 0.5) : Math.round(8 + k * 0.5)) - (k % 3 === 2 ? 1 : 0);   // scalloped edge
            for (let y = top; y <= bottom; y++) bput(g, x, y, '2');
        }
    }
    for (let y = 4; y < 11; y++) for (let x = 0; x < BW; x++) if (((x - cx) / 2.4) ** 2 + ((y - 7) / 3.4) ** 2 <= 1) bput(g, x, y, '1');
    for (let y = 1; y < 5; y++) for (let x = 0; x < BW; x++) if (Math.hypot(x - cx, y - 3) <= 2.1) bput(g, x, y, '1');       // head
    bput(g, 7, 0, '1'); bput(g, 10, 0, '1'); bput(g, 7, 1, '4'); bput(g, 10, 1, '4');                                         // ears
    if (scared) { bput(g, 7, 3, 'w'); bput(g, 10, 3, 'w'); bput(g, 8, 4, '4'); bput(g, 9, 4, '4'); }
    else { bput(g, 7, 3, '3'); bput(g, 10, 3, '3'); }
    return g.map(r => r.join(''));
}
const BAT = { hang: [batHang()], fly: [batFly(true), batFly(false)], scared: [batFly(true, true)] };
// The branch stub a bat hangs from: 28×6, bark.
const BAT_BRANCH = [[
    '..........kk................',
    '.kkllllllkklllllllllllkk....',
    'kllllkllllllllkllllllllllkk.',
    'klllllllllkllllllllklllllllk',
    '.kkllllkllllllllllllllkkkk..',
    '...kkkk..kkkkkkkkkkkk.......'
]];

// ── Campfire (checkpoint): 24×24, unlit = 1 frame, lit = 4 flame frames ──────────────────────
// ── Hedgehog (enemy): 20×14 frames, facing right, feet on the bottom row ───────────────────────
// Walking: spiny back, pointed face with a black nose; two leg poses. Scared: a spiky ball.
const HEDGEHOG_BODY = [
    '......b.b.b.........',
    '....b.BbBbBb.b......',
    '...bBBBBBBBBBb......',
    '..bBBBbBBBBbBBb.....',
    '.bBBBBBBBBBBBBBh....',
    '.bBBbBBBBbBBBBhhh...',
    'bBBBBBBBBBBBBhhKhh..',
    'bBBBBbBBBBBBBhhhhhhn',
    '.bBBBBBBBBBBhhhhhh..',
    '..hhhhhhhhhhhhhh....',
    '...hhhhhhhhhhhh.....'
];
// One empty row on top (room for the outline), the body, then two rows of legs.
const hedgehogWalk = legs => ['.'.repeat(20), ...HEDGEHOG_BODY, legs, legs];
const HEDGEHOG = {
    walk: [
        hedgehogWalk('...nn...nn..nn..nn..'),
        hedgehogWalk('....nn..nn...nn..nn.')
    ],
    scared: [[
        '....................',
        '.......b.b.b........',
        '.....bBbBbBbBb......',
        '....bBBBBBBBBBb.....',
        '...bBBbBBBbBBBBb....',
        '..bBBBBBBBBBBBBBb...',
        '..bBBbBBBbBBBbBBb...',
        '..bBBBBBBBBBBBBBb...',
        '..bBBBbBBBbBBBBBb...',
        '..bBBBBBBBBBBBBBb...',
        '...bBBBBBBBBBBBb....',
        '....bBBBhhhBBBb.....',
        '.....bbhhhhhbb......',
        '.......nnnnn........'
    ]]
};

// ── Crow (enemy): 20×16 frames, facing right, feet on row 14 ─────────────────────────────────
// A body shared by the flap frames, plus a wing drawn up or down over it. Scared: feathers puffed
// up, wings flung out, beak open, eye wide.
const CROW_BODY = [
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '.............ccc....',
    '............cccwc...',
    'cc.........ccccKcyy.',
    '.ccc...cccccccccyyy.',
    '..cccccccccccccc....',
    '...cccccccccccc.....',
    '.....cccccccc.......',
    '.......c..c.........',
    '.......y..y.........',
    '......yy.yy.........',
    '....................'
];
function crowFrame (wing)
{
    const grid = CROW_BODY.map(r => [...r]);
    for (const [x, y, ch] of wing) grid[y][x] = ch;
    return grid.map(r => r.join(''));
}
// [x, y, char] points of a wing.
const WING_UP = [
    [3, 1, 'c'], [3, 2, 'c'], [4, 2, 'c'], [4, 3, 'c'], [5, 3, 'c'], [4, 4, 'c'], [5, 4, 'C'], [6, 4, 'c'],
    [5, 5, 'c'], [6, 5, 'C'], [7, 5, 'c'], [5, 6, 'c'], [6, 6, 'C'], [7, 6, 'C'], [8, 6, 'c'],
    [6, 7, 'c'], [7, 7, 'C'], [8, 7, 'C'], [9, 7, 'c'], [8, 8, 'C'], [9, 8, 'C']
];
const WING_DOWN = [
    [6, 9, 'C'], [7, 9, 'C'], [8, 9, 'C'], [5, 10, 'C'], [6, 10, 'C'], [7, 10, 'C'],
    [3, 11, 'c'], [4, 11, 'C'], [5, 11, 'C'], [6, 11, 'c'], [2, 12, 'c'], [3, 12, 'C'], [4, 12, 'c'], [2, 13, 'c'], [3, 13, 'c']
];
const fit = r => r.padEnd(20, '.').slice(0, 20);
const CROW = {
    fly: [crowFrame(WING_UP), crowFrame(WING_DOWN)],
    scared: [[
        '....................',
        '....................',
        '............c.c.....',
        '...........ccccc....',
        '..........cccwwc....',
        'c.........cccwKcyy..',
        'cc.......ccccccc.yy.',
        '.cc....ccccccccc....',
        '..ccccccccccccccc...',
        '.cCCccccccccccccc...',
        'cCCCcccccccccccc....',
        '.cc..cccccccccc.....',
        '.......c..c.........',
        '.......y..y.........',
        '......yy.yy.........',
        '....................'
    ].map(fit)]
};

// ── Blue bird (the story, M12): a blue jay, 20×16 frames in one sheet, facing right, feet on the bottom row ───────
// A bold crest swept up and back (light streak f), a blue crown and back in the blue of the feathers it drops (F), a
// white face with a black necklace and a black line from the grey beak, wings barred black (o) and dark blue (5) with
// white spots, a barred tail with a white tip, a white belly, grey legs. Frames: sit, blink, chirp (beak open), crouch
// (before a hop), hop (in the air), fly with the wings up / down, ruffle (crest up, puffed, shaking a feather loose);
// peck (2026-12-20, the owl boss's finale: the head thrust down and forward, the beak at the bottom of its reach).
const BIRD_SIT = [
    '........F...........',
    '........FFF.........',
    '.........FfFF.......',
    '..........FfFFF.....',
    '..........FFFFFF....',
    '..........FFwwKww...',
    '.........FFowwwwoss.',
    '.........FFowwwwo...',
    '........FFFFooooo...',
    '.......FFFFFFwwww...',
    '......F5o5F5Fwwww...',
    '.....F5w5o5FFwwww...',
    '....F5o5w5oFwwww....',
    '...55o5o5FFwww......',
    '.5o5o5.....S.S......',
    'ww5o.......SS.SS....'
];
/** `frame` with `[x, y, char]` pixels drawn over it ('.' clears one). */
const paint = (frame, points) => {
    const grid = frame.map(r => [...r]);
    for (const [x, y, ch] of points) grid[y][x] = ch;
    return grid.map(r => r.join(''));
};
const BIRD_EMPTY = '.'.repeat(20);
const BIRD_FLY = [
    BIRD_EMPTY, BIRD_EMPTY, BIRD_EMPTY, BIRD_EMPTY,
    '............F.......',
    '............FfF.....',
    '.............FFFF...',
    '...........FFFwKwss.',
    '.5o5FFFFFFFFFowwwo..',
    'ww5o5FFFFFFFFooooo..',
    '.5o5..wwwwwwwww.....',
    BIRD_EMPTY, BIRD_EMPTY, BIRD_EMPTY, BIRD_EMPTY, BIRD_EMPTY
];
/** A wing as rows of [first x, pixels] from row `top` down. */
const wing = (top, rows) => rows.flatMap(([x0, px], i) => [...px].map((ch, j) => [x0 + j, top + i, ch]));
const BIRD_WING_UP = wing(1, [[5, '55'], [5, '5F5'], [5, 'w5FF'], [6, '5o5F'], [6, 'w5FFF'], [7, '5o5FF'], [7, 'FFFFF']]);
const BIRD_WING_DOWN = wing(10, [[5, '5FFFF5'], [5, '5o5FF'], [5, 'w5o5'], [5, 'w5o'], [5, 'w5']]);
/** The sitting bird with its head (rows 0–7) moved `dx`, `dy` over its body: pecking. */
function birdHeadAt (dx, dy)
{
    const grid = BIRD_SIT.map(r => [...r]), head = [];
    for (let y = 0; y <= 7; y++) for (let x = 0; x < 20; x++) if (grid[y][x] !== '.') { head.push([x + dx, y + dy, grid[y][x]]); grid[y][x] = '.'; }
    for (const [x, y, ch] of head) if (x < 20 && y < 16) grid[y][x] = ch;
    return grid.map(r => r.join(''));
}
const BIRD = [
    BIRD_SIT,
    paint(BIRD_SIT, [[14, 5, 'S']]),                                                    // blink: the eye shut
    paint(BIRD_SIT, [[17, 5, 's'], [18, 5, 's'], [17, 6, '.'], [18, 6, '.'], [17, 7, 's'], [18, 7, 's']]),  // chirp: beak open
    [BIRD_EMPTY, ...BIRD_SIT.slice(0, 14), '.5o5o5....SSSSS.....'],                   // crouch: down a pixel, legs bent
    [...BIRD_SIT.slice(1, 15), 'ww5o................', BIRD_EMPTY],                     // hop: up a pixel, legs hang
    paint(BIRD_FLY, BIRD_WING_UP),
    paint(BIRD_FLY, BIRD_WING_DOWN),
    paint(BIRD_SIT, [[7, 0, 'F'], [7, 1, 'f'], [6, 1, 'F'], [9, 0, 'F'], [6, 9, 'F'], [5, 10, 'F'],     // ruffle: crest up,
        [17, 9, 'w'], [17, 10, 'w'], [17, 11, 'w'], [16, 12, 'w'], [4, 11, '5'], [3, 12, '5']]),        // feathers puffed
    paint(birdHeadAt(1, 3), [[19, 10, 's']])                                            // peck: head down, beak down
];

// ── Snake (enemy): 24×12 frames, facing right, lying on the bottom row ───────────────────────────
// The body is a wave along the ground (tail on the left), drawn from a sine so the two slither frames only shift
// its phase; the neck rises at the right into a head. Warning: a cobra hood with purple spots flares out and the
// body swells; spraying: the hood stays up and the mouth gapes, dripping poison.
const SW = 24, SH = 12;
const SNAKE_HEAD = [            // 7 wide, rows 3..11: head, then the neck down to the body
    '.GGGG..',
    'GGGKGG.',
    'GGGGGG.',
    'GGu....',
    'GGu....',
    'GGu....',
    'GGu....',
    'GGu....',
    'GGu....'
];
const SNAKE_HEAD_TONGUE = SNAKE_HEAD.map((r, y) => y === 2 ? 'GGGGGGr' : y === 3 ? 'GGu...r' : r);
const SNAKE_HOOD = [            // 9 wide, rows 1..11: head over a flared hood
    '...GGGG..',
    '..GGGKGG.',
    '..GGGGGG.',
    '.GGGuGGG.',
    'GPGGuGGPG',
    'GPGGuGGPG',
    'GGHGuGHGG',
    '.GGGuGGG.',
    '..GGu....',
    '..GGu....',
    '..GGu....'
];
const SNAKE_HOOD_SPRAY = SNAKE_HOOD.map((r, y) => y === 1 ? '..GGGKGGP' : y === 2 ? '..GGGnnnP' : y === 3 ? '.GGGuGGP.' : r);
function snakeFrame ({ phase, swell = 0, head, headX, headY })
{
    const g = Array.from({ length: SH }, () => Array(SW).fill('.'));
    for (let x = 0; x < 18; x++) {
        const lift = Math.round((1 - Math.cos(x * Math.PI / 4 + phase)) / 2 * 2);     // 0..2 px: humps
        const thick = x < 2 ? 1 : x < 4 ? 2 : 2 + swell;
        const bottom = SH - 1 - lift;
        for (let t = 0; t < thick; t++) {
            const y = bottom - t;
            g[y][x] = t === 0 && thick > 1 ? 'u' : t === thick - 1 && x % 3 === 0 ? 'H' : 'G';
        }
    }
    head.forEach((row, dy) => [...row].forEach((c, dx) => { if (c !== '.') g[headY + dy][headX + dx] = c; }));
    return g.map(r => r.join(''));
}
const SNAKE = {
    slither: [
        snakeFrame({ phase: 0, head: SNAKE_HEAD, headX: 16, headY: 3 }),
        snakeFrame({ phase: Math.PI, head: SNAKE_HEAD_TONGUE, headX: 16, headY: 3 })
    ],
    // Hood up and trembling: the two frames swell the body by turns.
    warn: [
        snakeFrame({ phase: 0, swell: 1, head: SNAKE_HOOD, headX: 14, headY: 1 }),
        snakeFrame({ phase: 0, swell: 0, head: SNAKE_HOOD, headX: 14, headY: 1 })
    ],
    spray: [snakeFrame({ phase: 0, swell: 1, head: SNAKE_HOOD_SPRAY, headX: 14, headY: 1 })]
};

// ── Feather (collectible): 14×16 frames, leaning right, quill at the bottom left ───────────────
// One template, recoloured per kind (normal = blue, silver, gold): V = vane, v = its light edge, q = quill.
// Four frames: plain, then a white glint sliding down the vane.
const FEATHER_TEMPLATE = [
    '..............',
    '..........VV..',
    '.........vVVV.',
    '........vVqVV.',
    '.......vVqVV..',
    '......vVqVVV..',
    '.....vVqVVV...',
    '....vVqVVV....',
    '...vVqVVV.....',
    '...VqVVV......',
    '...qVVV.......',
    '..qVV.........',
    '..q...........',
    '.q............',
    '..............',
    '..............'
];
const GLINTS = [null, [11, 2], [9, 5], [7, 8]];
function featherFrames (vane, light)
{
    return GLINTS.map(glint => FEATHER_TEMPLATE.map((row, y) => [...row].map((c, x) =>
        glint && glint[0] === x && glint[1] === y ? 'w' : c === 'V' ? vane : c === 'v' ? light : c).join('')));
}
const FEATHER = {
    normal: featherFrames('F', 'f'),
    silver: featherFrames('I', 'i'),
    gold: featherFrames('J', 'j')
};

// ── Yarn ball (power-up): 16×16, a pink ball of wound strands with a loose end ─────────────────
const YARN = [[
    '................',
    '......MMMM......',
    '....MMtMMmMM....',
    '...MtMMmMMMmM...',
    '..MtMMmMMMmMMM..',
    '..MMMmMMMmMMMM..',
    '.MMMmMMMmMMMmMM.',
    '.MmMMMmMMMmMMMM.',
    '.MMMmMMMmMMMmMM.',
    '.MMmMMMmMMMmMMM.',
    '..MMMmMMMmMMMM..',
    '..MmMMMmMMMmMM..',
    '...MMmMMMmMMM...',
    '....MMMMMMMm....',
    '......MMMM..m...',
    '.............mm.'
]];

const FW = 24;
const FIRE_BASE = [            // rows 18..23
    '....kllk........kllk....',
    '.....kllllk..kllllk.....',
    '......kllllllllllk......',
    '..SsS...kllllllk...SsS..',
    '.SsssS.kllllllllk.SsssS.',
    'sSsssSsSsSsSsSsSsSsssSss'
];
// Flame shape: full width per row from the tip (row 4) down to the logs (row 17); each frame
// sways the rows sideways (more at the tip) so the 4 frames flicker.
const FLAME_WIDTHS = [1, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10, 10, 8, 6];
function flameFrame (f)
{
    const rows = [];
    FLAME_WIDTHS.forEach((w, r) => {
        const sway = Math.round(Math.sin(r * 0.7 + f * Math.PI / 2) * (1 - r / FLAME_WIDTHS.length) * 2);
        const left = Math.round(FW / 2 - w / 2) + sway;
        const row = Array(FW).fill('.');
        for (let x = 0; x < w; x++) {
            const edge = x === 0 || x === w - 1;
            const core = r > 4 && x >= 2 && x < w - 2;
            row[left + x] = edge || r < 2 ? 'r' : core ? 'Y' : 'y';
        }
        rows.push(row.join(''));
    });
    return rows;
}
const blank = '.'.repeat(FW);
const FIRE = {
    // Cold: the same logs and stones, a wisp of ash instead of flames.
    unlit: [[...Array(14).fill(blank), '...........a............', '..........a.a...........', '.........aa.aa..........', '..........aaa...........', ...FIRE_BASE]],
    lit: [0, 1, 2, 3].map(f => [...Array(4).fill(blank), ...flameFrame(f), ...FIRE_BASE])
};

// ── Portraits for the dialogue box (M12): 40×40, a face seen from the front ─────────────────────────────────────
// Drawn from shapes (ellipses, triangles, pixels) rather than rows, so a mood is a few changed lines. Symmetric about
// x = 20 (the pixel pairs 19/20): `m(x)` is the mirror column. Frames: calm (mouth shut, open), sad (shut, open) — the
// box alternates shut/open while the text types.
const PW = 40, PH = 40;
const m = x => PW - 1 - x;
function pcanvas () { return Array.from({ length: PH }, () => Array(PW).fill('.')); }
function pput (g, x, y, c) { if (y >= 0 && y < PH && x >= 0 && x < PW) g[y][x] = c; }
function pboth (g, x, y, c) { pput(g, x, y, c); pput(g, m(x), y, c); }
function pellipse (g, cx, cy, rx, ry, c)
{
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) pput(g, x, y, c);
    }
}
function ptri (g, a, b, c, ch)
{
    const side = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
        const px = x + 0.5, py = y + 0.5;
        const s1 = side(a, b, px, py), s2 = side(b, c, px, py), s3 = side(c, a, px, py);
        if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) pput(g, x, y, ch);
    }
}
const mirrorPt = ([x, y]) => [PW - x, y];

function catPortrait ({ sad, open, chatter = false, happy = false })
{
    const g = pcanvas();
    // Ears: perked up, or drooping outwards when sad; pink inside.
    const ear = sad ? [[3, 22], [4, 7], [16, 13]] : [[5, 19], [8, 3], [17, 12]];
    const inner = sad ? [[6, 18], [6, 10], [13, 14]] : [[8, 16], [9, 7], [14, 13]];
    ptri(g, ...ear, 'g');
    ptri(g, ...ear.map(mirrorPt), 'g');
    ptri(g, ...inner, 'p');
    ptri(g, ...inner.map(mirrorPt), 'p');
    // Head, fuller cheeks, the neck and white chest at the bottom.
    pellipse(g, 20, 41, 13, 6, 'g');
    pellipse(g, 20, 42, 7, 5, 'w');
    pellipse(g, 20, 23.5, 15, 12.5, 'g');
    pellipse(g, 20, 28, 16.5, 8, 'g');
    // Tabby marks: three on the forehead, two on each cheek.
    for (let y = 12; y <= 15; y++) { pput(g, 19, y, 'd'); pput(g, 20, y, 'd'); }
    for (let y = 13; y <= 15; y++) pboth(g, 16, y, 'd');
    for (let x = 4; x <= 6; x++) pboth(g, x, 24, 'd');
    for (let x = 4; x <= 5; x++) pboth(g, x, 26, 'd');
    // White muzzle (two lobes and a chin), whiskers, the pink nose.
    pellipse(g, 17.5, 31, 4.5, 3.5, 'w');
    pellipse(g, 22.5, 31, 4.5, 3.5, 'w');
    pellipse(g, 20, 34, 4, 2.5, 'w');
    for (const [x, y] of [[8, 28], [9, 28], [10, 28], [11, 29], [8, 32], [9, 32], [10, 32], [11, 31]]) pboth(g, x, y, 'w');
    for (let x = 18; x <= 21; x++) pput(g, x, 28, 'p');
    pput(g, 19, 29, 'p'); pput(g, 20, 29, 'p');
    // Eyes: green almonds with tall pupils and a glint (top left on both), a dark lid line.
    for (const [x0, x1, y] of [[12, 15, 21], [11, 16, 22], [11, 16, 23], [12, 15, 24]]) for (let x = x0; x <= x1; x++) pboth(g, x, y, 'e');
    for (let x = 12; x <= 15; x++) pboth(g, x, 20, 'o');
    const pupil = sad ? [22, 24] : [21, 24];
    for (let y = pupil[0]; y <= pupil[1]; y++) for (const x of [13, 14]) pboth(g, x, y, 'K');
    pput(g, 12, 22, 'w'); pput(g, 24, 22, 'w');
    if (sad) {
        // Worried: the lids come down at the outer corners, brows go up towards the middle.
        for (const x of [11, 12]) pboth(g, x, 21, 'o');
        for (const [x, y] of [[12, 18], [13, 18], [14, 17], [15, 16], [16, 16]]) pboth(g, x, y, 'd');
    }
    // Mouth: a little "ω" (calm) or a frown (sad); open = a dark mouth with the tongue.
    if (!sad) {
        for (const [x, y] of [[16, 30], [17, 31], [18, 31], [19, 30]]) pboth(g, x, y, 'o');
        if (open) {
            for (let y = 31; y <= 33; y++) for (let x = 18; x <= 21; x++) pput(g, x, y, 'K');
            pput(g, 19, 33, 'p'); pput(g, 20, 33, 'p');
        }
    } else {
        for (const [x, y] of [[19, 30], [18, 31], [17, 32]]) pboth(g, x, y, 'o');
        if (open) for (let y = 31; y <= 32; y++) for (let x = 19; x <= 20; x++) pput(g, x, y, 'K');
    }
    if (chatter) {
        // Eyes on the bird: pupils wide and round; the jaw chattering, little fangs showing (open = the jaw dropped).
        for (let y = 21; y <= 24; y++) for (let x = 12; x <= 15; x++) if (!((y === 21 || y === 24) && (x === 12 || x === 15))) pboth(g, x, y, 'K');
        pput(g, 13, 21, 'w'); pput(g, 26, 21, 'w');
        const bottom = open ? 34 : 32;
        for (let y = 31; y <= bottom; y++) for (let x = 17; x <= 22; x++) pput(g, x, y, 'K');
        for (const x of [17, 22]) { pput(g, x, 31, 'w'); if (open) pput(g, x, bottom, 'w'); }
        if (open) { pput(g, 19, bottom, 'p'); pput(g, 20, bottom, 'p'); }
    }
    if (happy) {
        // Eyes shut in a smile (arcs), the mouth a contented "ω".
        for (let y = 20; y <= 24; y++) for (let x = 11; x <= 16; x++) pboth(g, x, y, 'g');
        for (const [x, y] of [[11, 23], [12, 22], [13, 21], [14, 21], [15, 22], [16, 23]]) pboth(g, x, y, 'o');
    }
    return g.map(r => r.join(''));
}
// The owl from the front, an eagle-owl (2026-12-11): horn-like ear tufts, a broad head, tawny facial discs ringed dark,
// burning orange eyes under a heavy frown, a dark hooked beak, a streaked breast. Moods: calm (a stern stare), sly (the
// lids down to slits, the frown deeper: it has seen its prey). Open = the beak gapes, red inside.
function owlPortrait ({ sly, open })
{
    const g = pcanvas();
    ptri(g, [5, 17], [2, 0], [15, 10], '8');                                                          // horn tufts
    ptri(g, ...[[5, 17], [2, 0], [15, 10]].map(mirrorPt), '8');
    ptri(g, [7, 14], [4, 3], [13, 10], '6');
    ptri(g, ...[[7, 14], [4, 3], [13, 10]].map(mirrorPt), '6');
    pellipse(g, 20, 41, 15, 8, '7');                                                                  // breast, streaked
    for (let y = 34; y < PH; y++) for (const x of [9, 13, 17]) if ((y + x) % 3 !== 0) pboth(g, x, y, '8');
    pellipse(g, 20, 22, 17, 14, '6');                                                                 // the head
    for (const [x, y] of [[5, 27], [6, 29], [8, 31], [4, 24], [11, 33]]) pboth(g, x, y, '8');          // streaks on it
    pellipse(g, 13, 22.5, 6.6, 6.2, '9');                                                             // facial discs
    pellipse(g, 27, 22.5, 6.6, 6.2, '9');
    // Eyes: burning orange, a dark pupil, a glint.
    pellipse(g, 13.5, 22, 4.2, 4.2, 'x');
    pellipse(g, 26.5, 22, 4.2, 4.2, 'x');
    pellipse(g, 14, 22.5, 2, 2.2, 'K');
    pellipse(g, 26, 22.5, 2, 2.2, 'K');
    pput(g, 12, 20, 'z'); pput(g, 25, 20, 'z');
    // The frown: a heavy brow over each eye slanting down to the beak (lower and thicker when sly, the lids down to slits).
    // Calm still glares: the lids cut the eyes' tops along the brow; sly narrows them to slits.
    const drop = sly ? 2 : 0;
    const brow = [[7, 16], [8, 16], [9, 17], [10, 17], [11, 18], [12, 18], [13, 19], [14, 19], [15, 20], [16, 20], [17, 21], [18, 22]].map(([x, y]) => [x, y + drop]);
    for (const [x, y] of brow) for (let k = y - 3; k < y; k++) if (k >= 16) pboth(g, x, k, k < 18 ? '6' : '9');
    for (let y = 17; y <= 26; y++) for (let x = 9; x <= 18; x++) {
        const lid = brow.find(([bx]) => bx === x);
        if (lid && y < lid[1] && ((x + 0.5 - 13.5) / 4.4) ** 2 + ((y + 0.5 - 22) / 4.4) ** 2 <= 1) pboth(g, x, y, '6');
    }
    for (const [x, y] of brow) { pboth(g, x, y, '8'); pboth(g, x, y - 1, '8'); }
    if (sly) for (let x = 10; x <= 17; x++) pboth(g, x, 25, '6');
    // The beak: a dark hook between the eyes; open = the lower half drops, red inside.
    ptri(g, [17.5, 23], [22.5, 23], [20, open ? 28 : 31], '0');
    if (open) {
        for (let x = 18; x <= 21; x++) for (let y = 28; y <= 30; y++) pput(g, x, y, (x === 18 || x === 21) && y === 30 ? '.' : 'r');
        for (let x = 18; x <= 21; x++) pput(g, x, 31, '0');
    }
    return g.map(r => r.join(''));
}
const PORTRAIT_OWL = [
    owlPortrait({ sly: false, open: false }), owlPortrait({ sly: false, open: true }),
    owlPortrait({ sly: true, open: false }), owlPortrait({ sly: true, open: true })
];

// The bear from the front (level 3's den, M13 step 8): round ears, a shaggy brown head, brows down, a light muzzle; open =
// the jaw drops into a roar, fangs showing.
function bearPortrait ({ open })
{
    const g = pcanvas();
    for (const [cx, cy] of [[8, 9], [31, 9]]) { pellipse(g, cx, cy, 6, 6, '!'); pellipse(g, cx, cy, 3, 3, '%'); }
    pellipse(g, 20, 42, 19, 9, '!');
    pellipse(g, 20, 22, 16, 15, '!');
    for (const [x, y] of [[5, 18], [4, 23], [5, 28], [7, 32], [10, 35], [8, 14]]) pboth(g, x, y, '+');      // shaggy tufts
    // Brows slanting down to the nose, small eyes under them with a gold glint.
    for (const [x, y] of [[9, 14], [10, 14], [11, 15], [12, 15], [13, 16], [14, 16], [15, 17], [16, 17]]) { pboth(g, x, y, '+'); pboth(g, x, y + 1, '+'); }
    for (const x of [12, 13]) for (const y of [19, 20]) pboth(g, x, y, 'K');
    pboth(g, 13, 19, 'V');
    // The muzzle and nose; the mouth shut (a dark line) or roaring wide (red, two fangs above and below).
    pellipse(g, 20, open ? 29 : 27, 8, open ? 8 : 6, '%');
    pellipse(g, 20, 23, 3.5, 2.2, 'n');
    if (open) {
        pellipse(g, 20, 31, 5, 4.5, '=');
        for (const x of [16, 17]) { pboth(g, x, 27, 'w'); pboth(g, x, 28, 'w'); }
        pboth(g, 17, 34, 'w');
    } else {
        for (let x = 16; x <= 19; x++) pboth(g, x, 29, '+');
        pboth(g, 16, 30, 'w');
    }
    return g.map(r => r.join(''));
}
const PORTRAIT_BEAR = [bearPortrait({ open: false }), bearPortrait({ open: true })];

const PORTRAIT_CAT = [
    catPortrait({ sad: false, open: false }), catPortrait({ sad: false, open: true }),
    catPortrait({ sad: true, open: false }), catPortrait({ sad: true, open: true }),
    catPortrait({ sad: false, open: false, chatter: true }), catPortrait({ sad: false, open: true, chatter: true }),       // 4, 5: chattering at the bird
    catPortrait({ sad: false, open: false, happy: true }), catPortrait({ sad: false, open: true, happy: true })            // 6, 7: happy
];

// The blue jay from the front (level 3's ending, M12 step 9): its crest up, a blue crown and cheeks, a white face with the
// black necklace, a bright round eye on each side, a short grey beak (open = the lower half drops).
function birdPortrait ({ open })
{
    const g = pcanvas();
    // The crest: a tuft swept up from the crown, light streaks in it.
    ptri(g, [11, 14], [25, 12], [31, 2], 'F');
    ptri(g, [17, 10], [24, 9], [29, 4], 'f');
    for (const [x, y] of [[22, 9], [25, 7], [27, 5]]) pput(g, x, y, '5');
    // Body at the bottom: blue wings at the sides, the white breast.
    pellipse(g, 20, 41, 17, 9, '5');
    for (let y = 35; y < PH; y += 2) for (let x = 4; x <= 9; x++) if ((x + y) % 3 === 0) pboth(g, x, y, 'K');
    pellipse(g, 20, 41, 9, 8, 'w');
    // The head: blue, a white face, the black necklace round it.
    pellipse(g, 20, 22, 14, 12, 'F');
    pellipse(g, 20, 25, 10, 8.5, 'w');
    for (let x = 9; x <= 31; x++) { const y = Math.round(31 + Math.abs(x - 20) * -0.25 + 2); pput(g, x, y, 'K'); pput(g, x, y + 1, 'K'); }
    for (const [x, y] of [[9, 26], [10, 28], [11, 30]]) pboth(g, x, y, 'K');
    // Eyes: round and black, a glint; a dark line from each to the beak.
    pellipse(g, 13.5, 21.5, 2.6, 2.8, 'K');
    pellipse(g, 26.5, 21.5, 2.6, 2.8, 'K');
    pput(g, 12, 20, 'w'); pput(g, 25, 20, 'w');
    for (const [x, y] of [[16, 23], [17, 24]]) pboth(g, x, y, 'K');
    // The beak: short and grey, pointing down a little; open = a gap and a pink tongue.
    ptri(g, [17, 24], [23, 24], [20, open ? 27.5 : 29], 'a');
    if (open) { for (let x = 18; x <= 21; x++) pput(g, x, 28, 'K'); pput(g, 19, 28, '4'); pput(g, 20, 28, '4'); ptri(g, [17.5, 29], [22.5, 29], [20, 32], 'a'); }
    return g.map(r => r.join(''));
}
const PORTRAIT_BIRD = [birdPortrait({ open: false }), birdPortrait({ open: true })];

// ── Rendering ─────────────────────────────────────────────────────────────────────────────
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];

function withOutline (frame, skip = '', edge = 'o')
{
    const h = frame.length, w = frame[0].length;
    const filled = (x, y) => x >= 0 && y >= 0 && x < w && y < h && frame[y][x] !== '.' && !skip.includes(frame[y][x]);
    return frame.map((row, y) => [...row].map((c, x) => {
        if (c !== '.') return c;
        return filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1) ? edge : '.';
    }).join(''));
}

function sheet (frames, outline, skip, edge)
{
    const fw = frames[0][0].length, fh = frames[0].length;
    for (const f of frames) {
        if (f.length !== fh || f.some(r => r.length !== fw)) throw new Error(`frame size mismatch (want ${fw}×${fh})`);
    }
    const out = frames.map(f => outline ? withOutline(f, skip, edge) : f);
    const w = fw * out.length, h = fh;
    const rgba = Buffer.alloc(w * h * 4);
    out.forEach((f, i) => f.forEach((row, y) => [...row].forEach((c, x) => {
        if (c === '.') return;
        if (!PALETTE[c]) throw new Error(`unknown palette char '${c}'`);
        rgba.set(hex(PALETTE[c]), ((y * w) + i * fw + x) * 4);
    })));
    return { w, h, rgba };
}

function png ({ w, h, rgba })
{
    const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => {
        const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
        const td = Buffer.concat([Buffer.from(type), data]);
        const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
        return Buffer.concat([len, td, c]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;   // 8-bit RGBA
    const raw = Buffer.alloc((w * 4 + 1) * h);
    for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const OUT = 'public/assets/own';
mkdirSync(OUT, { recursive: true });
const write = (name, frames, outline, skip, edge) => {
    writeFileSync(`${OUT}/${name}.png`, png(sheet(frames, outline, skip, edge)));
    console.log(`${OUT}/${name}.png  ${frames.length} frame(s) ${frames[0][0].length}×${frames[0].length}`);
};
write('cat-idle', CAT.idle, true);
write('cat-run', CAT.run, true);
write('cat-jump', CAT.jump, true);
write('cat-meow', CAT.meow, true);
write('cat-hurt', CAT.hurt, true);
write('cat-claw', CAT.claw, true);
write('cat-climb', CAT.climb, true);
write('cat-sleep', CAT_SLEEP, true);
write('cat-wake', CAT_WAKE, true);
write('cat-stretch', CAT_STRETCH, true);
write('cat-slide', CAT_SLIDE, true);
write('cat-shake', CAT_SHAKE, true);
write('cat-sniff', CAT_SNIFF, true);
write('cat-eat', CAT_EAT, true);
write('cat-sled', CAT_SLED, true);
write('zzz', ZZZ, true);
write('portrait-cat', PORTRAIT_CAT, true);
write('portrait-owl', PORTRAIT_OWL, true);
write('portrait-bird', PORTRAIT_BIRD, true);
write('portrait-bear', PORTRAIT_BEAR, true);
write('thicket', [THICKET], true);
write('thicket-front', [THICKET_FRONT], true);
write('trunk-bark', [TRUNK_BARK], false);
write('trunk-roots', [TRUNK_ROOTS], false);
write('trunk-crown', [TRUNK_CROWN], true);
write('vine-stem', [VINE_STEM], true);
write('vine-tip', [VINE_TIP], true);
write('vine-knot', [VINE_KNOT], true);
write('stalactite', STALACTITE, true);
write('golden-fish', [FISH, FISH_GLINT], true);
write('bat-hang', BAT.hang, true, '', 'L');
write('bat-fly', BAT.fly, true, '', 'L');
write('bat-scared', BAT.scared, true, '', 'L');
write('bat-branch', BAT_BRANCH, true);
write('secret-crack', CRACK, false);
write('feather-normal', FEATHER.normal, true);
write('feather-silver', FEATHER.silver, true);
write('feather-gold', FEATHER.gold, true);
write('yarn', YARN, true);
write('badges', BADGES, true);
// HUD lives icon: the cat's head on its own, with a pixel of room on every side for the outline.
write('cat-head', [['.'.repeat(12), ...HEAD.map(r => '.' + r + '.'), '.'.repeat(12)]], true);
write('campfire-unlit', FIRE.unlit, true);
write('campfire-lit', FIRE.lit, true, 'rYy');      // no outline around the flames
write('hedgehog-walk', HEDGEHOG.walk, true);
write('hedgehog-scared', HEDGEHOG.scared, true);
// A black bird vanishes against the dark bushes: a light rim keeps it readable as a hazard.
write('crow-fly', CROW.fly, true, '', 'L');
write('crow-scared', CROW.scared, true, '', 'L');
write('bird', BIRD, true);
write('snake-slither', SNAKE.slither, true);
write('snake-warn', SNAKE.warn, true);
write('snake-spray', SNAKE.spray, true);

// Page icons (M9): the HUD's cat head centred on a rounded night-blue tile, scaled up by whole pixels.
// favicon.png = browser tab, apple-touch-icon.png = the home-screen icon on an iPhone, icon-192.png / icon-512.png = the
// web app manifest's icons (Android installs the game as an app only with both sizes), icon-maskable-512.png = Android's
// adaptive icon (cut to a circle or a squircle: the background fills the whole square and the tile sits within the middle
// MASK_SAFE of it, the part every mask keeps).
const ICON = { TILE: 16, BACKGROUND: '#22304a', CORNER: 2, MASK_SAFE: 0.8 };
function icon (size, maskable = false)
{
    const head = sheet([['.'.repeat(12), ...HEAD.map(r => '.' + r + '.'), '.'.repeat(12)]], true);
    const n = ICON.TILE, scale = Math.floor(size * (maskable ? ICON.MASK_SAFE : 1) / n), pad = Math.floor((size - n * scale) / 2);
    const ox = Math.floor((n - head.w) / 2), oy = Math.floor((n - head.h) / 2) + 1;
    const rgba = Buffer.alloc(size * size * 4);
    const bg = [...hex(ICON.BACKGROUND)];
    if (maskable) for (let i = 0; i < size * size; i++) rgba.set(bg, i * 4);
    for (let ty = 0; ty < n; ty++) for (let tx = 0; tx < n; tx++) {
        const cx = Math.min(tx, n - 1 - tx), cy = Math.min(ty, n - 1 - ty);
        if (!maskable && cx + cy < ICON.CORNER) continue;                       // the tile's cut corners
        const hx = tx - ox, hy = ty - oy;
        const i = (hy * head.w + hx) * 4;
        const inHead = hx >= 0 && hy >= 0 && hx < head.w && hy < head.h && head.rgba[i + 3] > 0;
        const px = inHead ? [...head.rgba.subarray(i, i + 4)] : bg;
        for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) rgba.set(px, ((pad + ty * scale + y) * size + pad + tx * scale + x) * 4);
    }
    return { w: size, h: size, rgba };
}
writeFileSync('public/favicon.png', png(icon(32)));
writeFileSync('public/apple-touch-icon.png', png(icon(180)));
writeFileSync('public/icon-192.png', png(icon(192)));
writeFileSync('public/icon-512.png', png(icon(512)));
writeFileSync('public/icon-maskable-512.png', png(icon(512, true)));
console.log('public/favicon.png 32×32, public/apple-touch-icon.png 180×180, public/icon-192.png, icon-512.png, icon-maskable-512.png');
