// Project-owned 8-bit sound effects. Run: `node tools/sfx.mjs` → WAV files in tools/out/sfx/ (not in git), then
// tools/encode.mjs makes the .ogg + .mp3 the game loads (public/assets/own/sfx/).
// Each sound is a list of notes (see tools/synth.mjs): a tone (square / triangle / noise) with a
// pitch slide, a short attack and a decay.
import { mkdirSync, writeFileSync } from 'node:fs';
import { note, render, wav } from './synth.mjs';
import { WAV_DIR, encodeGroup } from './encode.mjs';

// ── Sounds ───────────────────────────────────────────────────────────────────────────────────
// Musical pitches (Hz) for the jingles.
const C5 = 523.25, E5 = 659.25, G5 = 783.99, B5 = 987.77, C6 = 1046.5, E6 = 1318.5, FS6 = 1479.98, G6 = 1568;
const E4 = 329.63, F4 = 349.23, A4 = 440;

/**
 * A note sung like the cat's meow (see `meow`): the pitch scoops up from below into a little peak ("mň-"), then settles
 * down onto the note ("-au") with a wobble, doubled an octave lower by a triangle for body. `long` = a held "mňaaau".
 */
function meowNote (f, at, dur, vol, long = false)
{
    const rise = Math.min(0.08, dur * 0.35);
    const wobble = long ? [6, 0.02] : [9, 0.015];
    return [
        note({ from: f * 0.82, to: f * 1.07, at, dur: rise, vol, duty: 0.35, attack: 0.015, decay: 0, vibrato: [9, 0.01] }),
        note({ from: f * 1.07, to: f * 0.97, at: at + rise, dur: dur - rise, vol, duty: 0.35, decay: long ? 1.2 : 0.9, vibrato: wobble }),
        note({ wave: 'triangle', from: f * 0.41, to: f * 0.535, at, dur: rise, vol: vol * 0.8, attack: 0.015, decay: 0 }),
        note({ wave: 'triangle', from: f * 0.535, to: f * 0.485, at: at + rise, dur: dur - rise, vol: vol * 0.8, decay: long ? 1.2 : 0.9 })
    ];
}

/** One syllable of the cat's chatter: a scoop from `from` up to `peak`, then a whine down to `to`, with a quick wobble. */
function catSyllable (from, peak, to, dur)
{
    const rise = dur * 0.35;
    return [
        note({ from, to: peak, dur: rise, vol: 0.26, duty: 0.3, attack: 0.008, decay: 0, vibrato: [14, 0.012] }),
        note({ from: peak, to, at: rise, dur: dur - rise, vol: 0.26, duty: 0.3, decay: 1.4, vibrato: [14, 0.02] }),
        note({ wave: 'triangle', from: from / 2, to: peak / 2, dur: rise, vol: 0.2, attack: 0.008, decay: 0 }),
        note({ wave: 'triangle', from: peak / 2, to: to / 2, at: rise, dur: dur - rise, vol: 0.2, decay: 1.4 })
    ];
}

/** One syllable of the owl's voice in the dialogues (M12): a soft, low, round "hu" falling a little, with a breathy edge. */
function owlSyllable (from, to, dur)
{
    return [
        note({ wave: 'triangle', from, to, dur, vol: 0.42, attack: 0.02, decay: 1.1, vibrato: [6, 0.012] }),
        note({ from: from * 2, to: to * 2, dur: dur * 0.8, vol: 0.06, duty: 0.5, attack: 0.02, decay: 1.6 }),
        note({ wave: 'noise', from: 2200, to: 1400, dur: dur * 0.5, vol: 0.05, attack: 0.01, decay: 2 })
    ];
}

const SFX = {
    // Quick upward chirp.
    jump: [note({ from: 260, to: 620, dur: 0.14, vol: 0.32, duty: 0.25, decay: 1.5 })],
    // Soft thud: low noise with a falling pitch.
    land: [note({ wave: 'noise', from: 1800, to: 400, dur: 0.09, vol: 0.45, decay: 2 })],
    // Classic two-note pickup.
    coin: [
        note({ from: B5, dur: 0.06, vol: 0.28, duty: 0.5 }),
        note({ from: E6, at: 0.06, dur: 0.22, vol: 0.28, duty: 0.5, decay: 1.6 })
    ],
    // Rising arpeggio plus a crackle of fire.
    checkpoint: [
        ...[C5, E5, G5, C6].map((f, i) => note({ wave: 'triangle', from: f, at: i * 0.07, dur: 0.16, vol: 0.5, decay: 1.2 })),
        note({ wave: 'noise', from: 5000, to: 2500, at: 0.05, dur: 0.35, vol: 0.12, decay: 2.5 })
    ],
    // The cat gets hurt: a short angry hiss ("pšš"), then a sad, falling meow ("mňaaau") that trails off.
    die: [
        note({ wave: 'noise', from: 9000, to: 6000, dur: 0.16, vol: 0.35, attack: 0.01, decay: 1.5 }),
        note({ from: 560, to: 720, at: 0.2, dur: 0.1, vol: 0.28, duty: 0.35, attack: 0.02, decay: 0, vibrato: [7, 0.02] }),
        note({ from: 720, to: 300, at: 0.3, dur: 0.55, vol: 0.28, duty: 0.35, decay: 1.3, vibrato: [6, 0.035] }),
        note({ wave: 'triangle', from: 280, to: 360, at: 0.2, dur: 0.1, vol: 0.22, attack: 0.02, decay: 0 }),
        note({ wave: 'triangle', from: 360, to: 150, at: 0.3, dur: 0.55, vol: 0.22, decay: 1.3 })
    ],
    // "Mňau": pitch rises ("mň-") then falls ("-au"), with a wobbly vibrato; a triangle an octave
    // below gives it body.
    meow: [
        note({ from: 520, to: 880, dur: 0.12, vol: 0.3, duty: 0.35, attack: 0.02, decay: 0, vibrato: [9, 0.02] }),
        note({ from: 880, to: 480, at: 0.12, dur: 0.3, vol: 0.3, duty: 0.35, decay: 1.2, vibrato: [9, 0.025] }),
        note({ wave: 'triangle', from: 260, to: 440, dur: 0.12, vol: 0.25, attack: 0.02, decay: 0 }),
        note({ wave: 'triangle', from: 440, to: 240, at: 0.12, dur: 0.3, vol: 0.25, decay: 1.2 })
    ],
    // An enemy gets scared: a startled squeak that drops, with a short rustle.
    scare: [
        note({ from: 1500, to: 1900, dur: 0.05, vol: 0.25, duty: 0.25, decay: 0 }),
        note({ from: 1900, to: 700, at: 0.05, dur: 0.16, vol: 0.25, duty: 0.25, decay: 1.5 }),
        note({ wave: 'noise', from: 3000, to: 1500, dur: 0.12, vol: 0.15, decay: 2 })
    ],
    // Claw swipe: a fast airy "fsst" sweeping down, with a tiny scratch at the end.
    claw: [
        note({ wave: 'noise', from: 7000, to: 2500, dur: 0.09, vol: 0.35, attack: 0.005, decay: 2 }),
        note({ wave: 'noise', from: 9000, to: 6000, at: 0.07, dur: 0.03, vol: 0.2, decay: 3 })
    ],
    // A clawed enemy runs off: a yelp, then quick pattering steps fading away.
    // A snake puffs up its hood: a rising, rattling hiss ("ssSSS") as a warning.
    hiss: [
        note({ wave: 'noise', from: 4000, to: 8000, dur: 0.45, vol: 0.3, attack: 0.15, decay: 0.8, vibrato: [18, 0.08] })
    ],
    // The snake sprays poison: a wet burst ("pššš") with a low gurgle under it.
    spray: [
        note({ wave: 'noise', from: 6000, to: 2000, dur: 0.4, vol: 0.4, attack: 0.01, decay: 1.6 }),
        note({ wave: 'triangle', from: 180, to: 90, dur: 0.25, vol: 0.3, decay: 1.5, vibrato: [24, 0.1] })
    ],
    flee: [
        note({ from: 1200, to: 1700, dur: 0.05, vol: 0.25, duty: 0.25, decay: 0 }),
        note({ from: 1700, to: 900, at: 0.05, dur: 0.1, vol: 0.25, duty: 0.25, decay: 1.5 }),
        ...[0, 1, 2, 3].map(i => note({ wave: 'noise', from: 2500, to: 1500, at: 0.17 + i * 0.07, dur: 0.03, vol: 0.2 * (1 - i * 0.2), decay: 3 }))
    ],
    // The cat grabs a vine or trunk: a quick double scratch of claws on bark, with a soft thump of the body.
    grab: [
        note({ wave: 'noise', from: 5000, to: 2500, dur: 0.04, vol: 0.35, decay: 2.5 }),
        note({ wave: 'noise', from: 6000, to: 3000, at: 0.05, dur: 0.05, vol: 0.3, decay: 2.5 }),
        note({ wave: 'triangle', from: 200, to: 120, dur: 0.06, vol: 0.3, decay: 2 })
    ],
    // One climbing step: a tiny, dry scratch (plays often, so it stays short and quiet).
    climb: [
        note({ wave: 'noise', from: 4500, to: 3000, dur: 0.035, vol: 0.3, decay: 3 })
    ],
    // A stalactite comes loose: a low grinding rumble with a crack in it (the warning before it falls).
    rumble: [
        note({ wave: 'noise', from: 400, to: 250, dur: 0.45, vol: 0.4, attack: 0.05, decay: 0.8, vibrato: [22, 0.15] }),
        note({ wave: 'noise', from: 5000, to: 2500, at: 0.18, dur: 0.05, vol: 0.3, decay: 3 })
    ],
    // ...and shatters on the floor: a bright smash, then pieces tinkling and a thud.
    shatter: [
        note({ wave: 'noise', from: 7000, to: 1500, dur: 0.2, vol: 0.45, decay: 1.8 }),
        note({ wave: 'triangle', from: 160, to: 70, dur: 0.18, vol: 0.4, decay: 1.5 }),
        ...[0, 1, 2].map(i => note({ wave: 'noise', from: 9000 - i * 1200, to: 6000, at: 0.08 + i * 0.06, dur: 0.03, vol: 0.18 - i * 0.04, decay: 3 }))
    ],
    // Home: the cottage door swings open — a slow creak of the hinge rising and wobbling, and a soft knock as it stops.
    door: [
        note({ wave: 'triangle', from: 210, to: 340, dur: 0.42, vol: 0.32, attack: 0.03, decay: 0.6, vibrato: [22, 0.06] }),
        note({ from: 420, to: 690, dur: 0.38, vol: 0.06, duty: 0.125, attack: 0.04, decay: 0.8, vibrato: [22, 0.04] }),
        note({ wave: 'noise', from: 900, to: 400, at: 0.42, dur: 0.06, vol: 0.25, decay: 2.5 })
    ],
    // …and shuts behind the cat: a wooden thud and the latch's click.
    'door-shut': [
        note({ wave: 'triangle', from: 140, to: 60, dur: 0.16, vol: 0.55, decay: 1.6 }),
        note({ wave: 'noise', from: 1400, to: 500, dur: 0.08, vol: 0.3, decay: 2 }),
        note({ from: 2400, at: 0.12, dur: 0.025, vol: 0.12, duty: 0.25, decay: 3 })
    ],
    // A secret found: the hidden wall turns see-through — a soft, mysterious rising run on a triangle.
    secret: [
        ...[C5, E5 * 1.06, G5, B5].map((f, i) => note({ wave: 'triangle', from: f, at: i * 0.09, dur: 0.22, vol: 0.4, decay: 1.2, vibrato: [6, 0.01] }))
    ],
    // The golden fish: a bright, sparkling little fanfare.
    treasure: [
        ...[E5, G5, C6, E6, G6].map((f, i) => note({ from: f, at: i * 0.07, dur: 0.12, vol: 0.2, duty: 0.25, decay: 0.6 })),
        note({ wave: 'triangle', from: C6, at: 0.35, dur: 0.5, vol: 0.35, decay: 1.3, vibrato: [7, 0.01] }),
        note({ wave: 'noise', from: 9000, to: 7000, at: 0.35, dur: 0.3, vol: 0.06, decay: 2 })
    ],
    // A bat wakes and dives: two shrill squeaks, then the whoosh of its wings.
    bat: [
        note({ from: 2800, to: 3600, dur: 0.05, vol: 0.2, duty: 0.25, decay: 1 }),
        note({ from: 3000, to: 3900, at: 0.08, dur: 0.05, vol: 0.18, duty: 0.25, decay: 1 }),
        note({ wave: 'noise', from: 2200, to: 700, at: 0.14, dur: 0.32, vol: 0.18, attack: 0.05, decay: 1.4 })
    ],
    // A crumbling platform starts to give: two dry cracks.
    crack: [
        note({ wave: 'noise', from: 6000, to: 3000, dur: 0.04, vol: 0.4, decay: 3 }),
        note({ wave: 'noise', from: 5000, to: 2500, at: 0.09, dur: 0.05, vol: 0.35, decay: 3 }),
        note({ wave: 'square', from: 220, to: 160, at: 0.09, dur: 0.05, vol: 0.12, duty: 0.25, decay: 2 })
    ],
    // ...and gives way: a falling rumble of pieces.
    crumble: [
        note({ wave: 'noise', from: 1400, to: 300, dur: 0.35, vol: 0.45, decay: 1.5 }),
        note({ wave: 'noise', from: 4000, to: 1500, at: 0.04, dur: 0.12, vol: 0.2, decay: 2.5 }),
        note({ wave: 'triangle', from: 140, to: 70, dur: 0.3, vol: 0.35, decay: 1.5 })
    ],
    // Yarn picked up: the cat puffs up — a wobbly rising slide in three steps, like inflating.
    grow: [
        ...[0, 1, 2].map(i => note({ from: 300 * Math.pow(1.35, i), to: 420 * Math.pow(1.35, i), at: i * 0.09, dur: 0.09, vol: 0.26, duty: 0.25, decay: 0.3 })),
        note({ wave: 'triangle', from: 880, to: 1320, at: 0.27, dur: 0.18, vol: 0.3, decay: 1.2, vibrato: [14, 0.02] })
    ],
    // Hurt while big: the fluff goes — a falling "pfff" slide with a puff of noise.
    shrink: [
        note({ from: 700, to: 220, dur: 0.3, vol: 0.26, duty: 0.25, decay: 1, vibrato: [18, 0.04] }),
        note({ wave: 'noise', from: 3000, to: 900, dur: 0.22, vol: 0.2, decay: 2 })
    ],
    // A badge earned (M18): a quick trill of two neighbouring notes (E6 ↔ F♯6, like a bird), then a little bell B5 → E6.
    badge: [
        ...[0, 1, 2, 3, 4, 5].map(i => note({ from: i % 2 ? FS6 : E6, at: i * 0.045, dur: 0.05, vol: 0.13, duty: 0.25, attack: 0.003, decay: 0.4 })),
        note({ wave: 'triangle', from: B5, at: 0.29, dur: 0.12, vol: 0.32, attack: 0.003, decay: 1.4 }),
        note({ wave: 'triangle', from: E6, at: 0.38, dur: 0.34, vol: 0.34, attack: 0.003, decay: 1.5, vibrato: [7, 0.008] }),
        note({ from: E6 * 2, at: 0.38, dur: 0.18, vol: 0.04, duty: 0.25, attack: 0.003, decay: 2 })
    ],
    // A life won back: a quick, bright rising run that ends on a held high note.
    life: [
        ...[C5, E5, G5, C6, E6].map((f, i) => note({ from: f, at: i * 0.06, dur: 0.08, vol: 0.22, duty: 0.25, decay: 0.5 })),
        note({ from: G6, at: 0.3, dur: 0.35, vol: 0.2, duty: 0.25, decay: 1.2, vibrato: [8, 0.01] }),
        note({ wave: 'triangle', from: C6, at: 0.3, dur: 0.35, vol: 0.3, decay: 1.2 })
    ],
    // Game over: a slow, falling minor line that settles low.
    gameover: [
        ...[E5, C5, A4, F4].map((f, i) => note({ from: f, at: i * 0.22, dur: 0.24, vol: 0.22, duty: 0.25, decay: 0.8 })),
        note({ wave: 'triangle', from: E4 / 2, to: E4 / 2 * 0.97, at: 0.88, dur: 0.9, vol: 0.4, decay: 1.4, vibrato: [5, 0.01] }),
        note({ from: E4, at: 0.88, dur: 0.9, vol: 0.14, duty: 0.25, decay: 1.4, vibrato: [5, 0.01] })
    ],
    // ── The boat ride (level 4) ──
    // The boat hops: water swishing off the hull as it lifts, with a little upward chirp.
    hop: [
        note({ wave: 'noise', from: 900, to: 2600, dur: 0.16, vol: 0.28, attack: 0.01, decay: 1.4 }),
        note({ wave: 'triangle', from: 300, to: 520, dur: 0.12, vol: 0.25, decay: 1.4 })
    ],
    // Back on the water: a splash (bright noise falling) and a hollow plop under it.
    splash: [
        note({ wave: 'noise', from: 3200, to: 600, dur: 0.3, vol: 0.4, attack: 0.005, decay: 1.6 }),
        note({ wave: 'triangle', from: 180, to: 90, dur: 0.18, vol: 0.45, decay: 1.8 })
    ],
    // Into a rock or log: a hollow wooden knock, a crunch, and the water slapping after it.
    crash: [
        note({ from: 150, to: 70, dur: 0.12, vol: 0.4, duty: 0.25, decay: 1.6 }),
        note({ wave: 'triangle', from: 110, to: 55, dur: 0.22, vol: 0.5, decay: 1.4 }),
        note({ wave: 'noise', from: 1400, to: 300, dur: 0.16, vol: 0.4, decay: 1.8 }),
        note({ wave: 'noise', from: 2600, to: 700, at: 0.1, dur: 0.35, vol: 0.3, decay: 1.4 })
    ],
    // Cast off: the old rope snaps with a twang and the water slaps the hull.
    snap: [
        note({ from: 900, to: 180, dur: 0.16, vol: 0.32, duty: 0.25, decay: 1.4 }),
        note({ wave: 'noise', from: 5000, to: 2000, dur: 0.05, vol: 0.35, decay: 2 }),
        note({ wave: 'noise', from: 1800, to: 600, at: 0.12, dur: 0.22, vol: 0.22, decay: 1.6 })
    ],
    // The owl boss dives: a falling screech with a rush of wings.
    screech: [
        note({ from: 1800, to: 900, dur: 0.22, vol: 0.28, duty: 0.25, decay: 1.4, vibrato: [24, 0.03] }),
        note({ wave: 'noise', from: 2200, to: 900, at: 0.05, dur: 0.35, vol: 0.22, attack: 0.05, decay: 1.2 })
    ],
    // The hill's owl swoops past (M15 step 6): a rush of wings swelling as it comes and dying away as it goes.
    whoosh: [
        note({ wave: 'noise', from: 500, to: 1500, dur: 0.32, vol: 0.28, attack: 0.26, decay: 1.1 }),
        note({ wave: 'noise', from: 1500, to: 450, at: 0.3, dur: 0.34, vol: 0.26, attack: 0.01, decay: 1.4 }),
        ...[0.08, 0.2, 0.32].map(at => note({ wave: 'noise', from: 900, to: 700, at, dur: 0.05, vol: 0.12, attack: 0.01, decay: 2 }))
    ],
    // The owl boss (2026-12-20). Its slam: talons driven into the ground — a deep thump, a crunch of earth, clods pattering.
    slam: [
        note({ wave: 'triangle', from: 120, to: 45, dur: 0.3, vol: 0.6, attack: 0.002, decay: 1.4 }),
        note({ wave: 'noise', from: 1800, to: 300, dur: 0.22, vol: 0.45, attack: 0.002, decay: 1.6 }),
        ...[0.12, 0.2, 0.31].map((at, i) => note({ wave: 'noise', from: 2600 - i * 300, to: 1500, at, dur: 0.03, vol: 0.16 - i * 0.03, decay: 3 }))
    ],
    // A pine cone let go: a thin whistle falling as it drops.
    'cone-fall': [
        note({ wave: 'triangle', from: 1500, to: 700, dur: 0.42, vol: 0.18, attack: 0.03, decay: 0.5, vibrato: [30, 0.02] }),
        note({ wave: 'noise', from: 3000, to: 1800, dur: 0.4, vol: 0.05, attack: 0.1, decay: 1 })
    ],
    // … and it hits the ground: a hollow wooden knock and the dry crack of scales breaking off.
    'cone-crack': [
        note({ wave: 'triangle', from: 520, to: 260, dur: 0.07, vol: 0.5, attack: 0.001, decay: 2.2 }),
        note({ wave: 'noise', from: 5200, to: 2600, at: 0.01, dur: 0.05, vol: 0.35, decay: 3 }),
        note({ wave: 'noise', from: 4200, to: 2400, at: 0.07, dur: 0.03, vol: 0.18, decay: 3 })
    ],
    // Clawed: a sharp, indignant "hú!" — a squawk jumping up and breaking, feathers rustling.
    'owl-ouch': [
        note({ from: 520, to: 880, dur: 0.07, vol: 0.3, duty: 0.25, attack: 0.004, decay: 0 }),
        note({ from: 880, to: 420, at: 0.07, dur: 0.2, vol: 0.28, duty: 0.25, decay: 1.4, vibrato: [26, 0.04] }),
        note({ wave: 'triangle', from: 300, to: 220, dur: 0.25, vol: 0.3, attack: 0.004, decay: 1.3 }),
        note({ wave: 'noise', from: 2400, to: 1200, at: 0.04, dur: 0.18, vol: 0.12, attack: 0.02, decay: 1.6 })
    ],
    // The blue bird pecks the owl's head: three quick little knocks, like a woodpecker.
    peck: [0, 0.11, 0.22].map(at => note({ wave: 'triangle', from: 1400, to: 900, at, dur: 0.035, vol: 0.4, attack: 0.001, decay: 2.5 })),
    // A gust is coming on the ridge (M15 step 7): the breeze rising through the grass, a thin whistle over it.
    breeze: [
        note({ wave: 'noise', from: 300, to: 900, dur: 1.0, vol: 0.2, attack: 0.8, decay: 0.6 }),
        note({ wave: 'triangle', from: 620, to: 880, at: 0.25, dur: 0.75, vol: 0.05, attack: 0.5, decay: 0.8 })
    ],
    // … and it blows: a rush of air, swelling and dying away.
    gust: [
        note({ wave: 'noise', from: 900, to: 1400, dur: 0.5, vol: 0.32, attack: 0.15, decay: 0.4 }),
        note({ wave: 'noise', from: 1400, to: 500, at: 0.45, dur: 0.9, vol: 0.28, attack: 0.02, decay: 1.2 }),
        note({ wave: 'triangle', from: 760, to: 520, at: 0.1, dur: 0.9, vol: 0.04, attack: 0.2, decay: 1 })
    ],
    // A hedgehog at the water: three quick snuffles.
    sniff: [0, 0.1, 0.2].map(at => note({ wave: 'noise', from: 2600, to: 1800, at, dur: 0.05, vol: 0.25, attack: 0.005, decay: 2 })),
    // A beaver on the bank gnawing a branch: dry little crunches.
    gnaw: [0, 0.08, 0.15, 0.27, 0.34].map(at => note({ wave: 'noise', from: 4200, to: 3000, at, dur: 0.03, vol: 0.28, attack: 0.002, decay: 2.5 })),
    // A deer drinking: soft laps at the water.
    drink: [0, 0.22, 0.44].map(at => note({ wave: 'triangle', from: 620, to: 380, at, dur: 0.08, vol: 0.22, attack: 0.005, decay: 2 })),
    // An owl on the bank: "hoo-hoo", low and soft, with a wobble (like the owl in the evening music).
    hoot: [
        note({ wave: 'triangle', from: 392, to: 370, dur: 0.3, vol: 0.4, attack: 0.04, decay: 1, vibrato: [5, 0.01] }),
        note({ wave: 'triangle', from: 330, to: 294, at: 0.38, dur: 0.5, vol: 0.36, attack: 0.04, decay: 1.2, vibrato: [5, 0.012] })
    ],
    // The beaver surfaces: a quick chatter of little squeaks.
    beaver: [0, 0.07, 0.14, 0.26].map((at, i) => note({ from: 1600 + i * 120, to: 1300, at, dur: 0.05, vol: 0.18, duty: 0.25, decay: 1.6 })),
    // A meow sends it under: the slap of its tail on the water and a gulp.
    dive: [
        note({ wave: 'noise', from: 3000, to: 900, dur: 0.12, vol: 0.45, attack: 0.002, decay: 2 }),
        note({ wave: 'triangle', from: 300, to: 120, at: 0.08, dur: 0.18, vol: 0.4, decay: 1.6 })
    ],
    // Caught by a whirlpool: a low bubbling gurgle that sinks.
    whirl: [0, 0.09, 0.17, 0.27, 0.36].map((at, i) => note({ wave: 'triangle', from: 260 - i * 25, to: 180 - i * 20, at, dur: 0.1, vol: 0.32, decay: 1.4, vibrato: [18, 0.05] })),
    // Over the brink of the waterfall: a falling whistle over the roar of the water.
    fall: [
        note({ wave: 'triangle', from: 880, to: 220, dur: 0.6, vol: 0.3, attack: 0.01, decay: 0.6 }),
        note({ wave: 'noise', from: 700, to: 1400, dur: 0.65, vol: 0.3, attack: 0.15, decay: 0.5 })
    ],
    // Down at the foot: a big, long splash with a deep boom under it.
    plunge: [
        note({ wave: 'triangle', from: 120, to: 45, dur: 0.45, vol: 0.6, decay: 1.2 }),
        note({ wave: 'noise', from: 4000, to: 500, dur: 0.7, vol: 0.5, attack: 0.005, decay: 1.1 }),
        note({ wave: 'noise', from: 2400, to: 900, at: 0.25, dur: 0.6, vol: 0.25, decay: 1.4 })
    ],
    // Passing a buoy: its little bell rings twice and the lantern lights.
    buoy: [
        ...[0, 0.32].flatMap(at => [
            note({ wave: 'triangle', from: G5, at, dur: 0.6, vol: 0.4, attack: 0.003, decay: 1.6 }),
            note({ wave: 'triangle', from: G5 * 2.76, at, dur: 0.3, vol: 0.12, attack: 0.003, decay: 2.2 }),
            note({ from: G6, at, dur: 0.05, vol: 0.08, duty: 0.125, decay: 3 })
        ])
    ],
    // ── The story (M12) ──
    // The blue bird: "tsi-tsi-tvíít" — two quick high upward sweeps and a falling trill, soft triangles high up.
    chirp: [
        note({ wave: 'triangle', from: 2900, to: 4300, dur: 0.05, vol: 0.32, attack: 0.004, decay: 1.4 }),
        note({ wave: 'triangle', from: 3100, to: 4500, at: 0.09, dur: 0.05, vol: 0.32, attack: 0.004, decay: 1.4 }),
        note({ wave: 'triangle', from: 4600, to: 2700, at: 0.18, dur: 0.14, vol: 0.3, attack: 0.006, decay: 1.1, vibrato: [28, 0.04] }),
        note({ from: 4600, to: 2700, at: 0.18, dur: 0.1, vol: 0.05, duty: 0.25, decay: 1.6 })
    ],
    // The cat talking in the dialogue box: tiny whiny meow syllables ("mi", "ňa", "mňau") played over and over while the
    // text types out — high, soft and short, so the stream sounds like whimpering chatter rather than separate meows.
    'voice-cat-1': catSyllable(780, 1020, 860, 0.075),
    'voice-cat-2': catSyllable(700, 920, 640, 0.09),
    'voice-cat-3': catSyllable(860, 1080, 720, 0.11),
    // The owl's voice in the dialogues (M12): low hoots, "hu", "hú", "huu".
    'voice-owl-1': owlSyllable(330, 300, 0.11),
    'voice-owl-2': owlSyllable(294, 262, 0.13),
    'voice-owl-3': owlSyllable(370, 311, 0.16),
    // The blue jay's voice in the dialogues (M12 step 9): short bright "čip"s, rising, one falling.
    'voice-bird-1': [note({ wave: 'triangle', from: 3200, to: 4400, dur: 0.045, vol: 0.32, attack: 0.003, decay: 1.4 })],
    'voice-bird-2': [note({ wave: 'triangle', from: 3600, to: 4800, dur: 0.04, vol: 0.32, attack: 0.003, decay: 1.4 })],
    'voice-bird-3': [note({ wave: 'triangle', from: 4500, to: 3000, dur: 0.06, vol: 0.3, attack: 0.004, decay: 1.2, vibrato: [30, 0.03] })],
    // The cat chattering at the bird ("ekekek"): quick dry clicks of the jaw with a thin squeak in them.
    'voice-chatter-1': [0, 0.035, 0.07].map(at => note({ wave: 'noise', from: 5200, to: 3800, at, dur: 0.018, vol: 0.32, attack: 0.002, decay: 2.5 }))
        .concat([note({ from: 1500, to: 1700, dur: 0.09, vol: 0.06, duty: 0.25, decay: 1.5 })]),
    'voice-chatter-2': [0, 0.03, 0.06, 0.09].map(at => note({ wave: 'noise', from: 6000, to: 4200, at, dur: 0.016, vol: 0.3, attack: 0.002, decay: 2.5 }))
        .concat([note({ from: 1700, to: 1450, dur: 0.11, vol: 0.06, duty: 0.25, decay: 1.5 })]),
    // Level 2's opening (M12 step 7): the cat slides down the worn rock — a scrape that rises as it gathers speed, grit
    // ticking under it; then it shakes the dust off its fur — quick soft flutters.
    slide: [
        note({ wave: 'noise', from: 1200, to: 3600, dur: 1.05, vol: 0.22, attack: 0.25, decay: 0.6, vibrato: [14, 0.12] }),
        ...[0.2, 0.37, 0.52, 0.65, 0.76, 0.86, 0.95].map((at, i) => note({ wave: 'noise', from: 6000, to: 4000, at, dur: 0.025, vol: 0.1 + i * 0.015, decay: 3 }))
    ],
    shake: [0, 0.07, 0.14, 0.21, 0.28, 0.35].map((at, i) => note({ wave: 'noise', from: 3800 - (i % 2) * 900, to: 2200, at, dur: 0.06, vol: 0.2 - i * 0.02, attack: 0.01, decay: 2 })),
    // ── The title menu (M8) ──
    // Moving between items: a soft, short blip.
    'menu-move': [note({ from: 880, at: 0, dur: 0.04, vol: 0.25, duty: 0.25, decay: 2.5 })],
    // Choosing one: two quick notes going up.
    'menu-select': [
        note({ from: 880, at: 0, dur: 0.05, vol: 0.28, duty: 0.25, decay: 2 }),
        note({ from: 1320, at: 0.06, dur: 0.09, vol: 0.28, duty: 0.25, decay: 1.6 })
    ],
    // The bear's run (M13 step 6). A heavy paw hitting the ground: a low thump with a little grit (played louder the
    // closer the bear is).
    paws: [
        note({ wave: 'triangle', from: 95, to: 48, dur: 0.13, vol: 0.6, attack: 0.003, decay: 1.8 }),
        note({ wave: 'noise', from: 700, to: 200, dur: 0.08, vol: 0.25, attack: 0.002, decay: 2.2 })
    ],
    // The bear roars: a growl (a low buzzing square with a coarse wobble) that swells and breaks, over a rough breath.
    roar: [
        note({ from: 118, to: 72, dur: 0.95, vol: 0.34, duty: 0.4, attack: 0.08, decay: 0.7, vibrato: [27, 0.09] }),
        note({ wave: 'triangle', from: 82, to: 55, dur: 1, vol: 0.5, attack: 0.1, decay: 0.8, vibrato: [13, 0.05] }),
        note({ wave: 'noise', from: 1100, to: 320, dur: 0.9, vol: 0.32, attack: 0.12, decay: 0.8 })
    ],
    // The cat trips: paws scrabbling on stone and a startled little "mrrp!".
    stumble: [
        ...[0, 0.05, 0.1].map((at, i) => note({ wave: 'noise', from: 3400 - i * 400, to: 1800, at, dur: 0.04, vol: 0.3, attack: 0.002, decay: 2.2 })),
        note({ from: 760, to: 1040, at: 0.08, dur: 0.07, vol: 0.2, duty: 0.3, attack: 0.008, decay: 0 }),
        note({ from: 1040, to: 640, at: 0.15, dur: 0.12, vol: 0.2, duty: 0.3, decay: 1.4 })
    ],
    // Into a boulder: a dull knock on rock and a crunch of grit.
    bonk: [
        note({ wave: 'triangle', from: 170, to: 60, dur: 0.2, vol: 0.6, attack: 0.002, decay: 1.6 }),
        note({ from: 120, to: 60, dur: 0.1, vol: 0.3, duty: 0.25, decay: 2 }),
        note({ wave: 'noise', from: 2400, to: 500, at: 0.02, dur: 0.22, vol: 0.32, decay: 1.6 })
    ],
    // The bear's den (M13 step 8). Its voice in the dialogue box: short growls ("grr", "rrh", "rrah"), a low buzzing square
    // with a coarse wobble over a breath, so a stream of them sounds like grumbling.
    'voice-bear-1': [
        note({ from: 110, to: 92, dur: 0.16, vol: 0.32, duty: 0.4, attack: 0.02, decay: 1.2, vibrato: [24, 0.08] }),
        note({ wave: 'noise', from: 900, to: 400, dur: 0.14, vol: 0.14, attack: 0.02, decay: 1.4 })
    ],
    'voice-bear-2': [
        note({ from: 98, to: 120, dur: 0.18, vol: 0.32, duty: 0.4, attack: 0.03, decay: 1.1, vibrato: [22, 0.09] }),
        note({ wave: 'noise', from: 800, to: 350, dur: 0.16, vol: 0.14, attack: 0.03, decay: 1.4 })
    ],
    'voice-bear-3': [
        note({ from: 130, to: 84, dur: 0.24, vol: 0.34, duty: 0.4, attack: 0.02, decay: 1, vibrato: [26, 0.1] }),
        note({ wave: 'noise', from: 1000, to: 300, dur: 0.2, vol: 0.15, attack: 0.02, decay: 1.2 })
    ],
    // The sleeping bear snores: a slow rough breath in (rising noise over a low hum) and a sigh out.
    snore: [
        note({ wave: 'noise', from: 300, to: 700, dur: 0.7, vol: 0.18, attack: 0.5, decay: 0.6 }),
        note({ wave: 'triangle', from: 60, to: 70, dur: 0.7, vol: 0.22, attack: 0.45, decay: 0.7, vibrato: [30, 0.12] }),
        note({ wave: 'noise', from: 600, to: 250, at: 0.75, dur: 0.5, vol: 0.1, attack: 0.05, decay: 1.2 })
    ],
    // A pebble kicked loose by the sneaking cat: it clicks away over the stone, three bounces, each smaller.
    pebble: [0, 0.13, 0.22].flatMap((at, i) => [
        note({ wave: 'noise', from: 7000, to: 5000, at, dur: 0.02, vol: 0.32 - i * 0.08, attack: 0.001, decay: 3 }),
        note({ wave: 'triangle', from: 2400 - i * 200, at, dur: 0.03, vol: 0.18 - i * 0.05, attack: 0.001, decay: 3 })
    ]),
    // The living cave (M13 step 9). A flock of bats goes by: a soft flurry of wing beats, faster than one bat's.
    flutter: Array.from({ length: 9 }, (_, i) => note({ wave: 'noise', from: 1800 + (i % 3) * 300, to: 900, at: i * 0.045, dur: 0.05, vol: 0.2 - Math.abs(i - 4) * 0.025, attack: 0.008, decay: 1.6 }))
        .concat([note({ from: 3400, to: 4100, at: 0.12, dur: 0.04, vol: 0.08, duty: 0.25, decay: 1.2 })]),
    // A drop of water lands in a puddle: a tiny high "plip" that bends upward, with a wet click.
    drip: [
        note({ wave: 'triangle', from: 1300, to: 2300, dur: 0.07, vol: 0.32, attack: 0.002, decay: 1.6 }),
        note({ wave: 'noise', from: 6000, to: 4000, dur: 0.015, vol: 0.12, attack: 0.001, decay: 3 })
    ],
    // Deeper and faster (M13 step 12). Down the wet chute: a long rising scrape with a hiss of water under it and grit
    // ticking faster and faster (the cat gathers speed for ~2 s).
    chute: [
        note({ wave: 'noise', from: 900, to: 3200, dur: 1.9, vol: 0.22, attack: 0.2, decay: 0.5, vibrato: [11, 0.1] }),
        note({ wave: 'noise', from: 7000, to: 8500, dur: 1.8, vol: 0.08, attack: 0.3, decay: 0.6 }),
        ...[0.15, 0.4, 0.6, 0.77, 0.91, 1.03, 1.13, 1.22, 1.3, 1.37, 1.44, 1.5].map((at, i) => note({ wave: 'noise', from: 5500, to: 3800, at, dur: 0.022, vol: 0.08 + i * 0.01, decay: 3 }))
    ],
    // The ceiling caves in: a deep long rumble rolling under heavy crashes and a spill of stones.
    'cave-in': [
        note({ wave: 'noise', from: 260, to: 90, dur: 2.2, vol: 0.5, attack: 0.04, decay: 0.45, vibrato: [9, 0.2] }),
        note({ wave: 'triangle', from: 70, to: 38, dur: 2, vol: 0.5, attack: 0.03, decay: 0.5, vibrato: [7, 0.1] }),
        ...[0, 0.32, 0.6, 1.05].map((at, i) => note({ wave: 'noise', from: 3200 - i * 400, to: 400, at, dur: 0.28, vol: 0.42 - i * 0.06, attack: 0.003, decay: 1.6 })),
        ...[0.2, 0.45, 0.8, 1.2, 1.5].map((at, i) => note({ wave: 'noise', from: 7000, to: 4500, at, dur: 0.03, vol: 0.16 - i * 0.02, decay: 3 }))
    ],
    // A rock of it hits the floor behind the cat: a dull thud and a crunch.
    rockfall: [
        note({ wave: 'triangle', from: 120, to: 45, dur: 0.22, vol: 0.55, attack: 0.002, decay: 1.5 }),
        note({ wave: 'noise', from: 2000, to: 300, dur: 0.25, vol: 0.35, attack: 0.002, decay: 1.5 }),
        note({ wave: 'noise', from: 6000, to: 4000, at: 0.06, dur: 0.03, vol: 0.12, decay: 3 })
    ],
    // ── The night in the deep woods (M14 step 9) ──
    // The firefly sets off scouting / its light comes back: a tiny glass bell, two quick notes up, ringing on.
    chime: [
        note({ wave: 'triangle', from: 2637, at: 0, dur: 0.5, vol: 0.32, attack: 0.002, decay: 2.2 }),
        note({ wave: 'triangle', from: 3520, at: 0.09, dur: 0.6, vol: 0.3, attack: 0.002, decay: 2 }),
        note({ from: 5274, at: 0.09, dur: 0.05, vol: 0.05, duty: 0.125, decay: 3 })
    ],
    // The firefly flashes (the cat's meow): a bright shimmer, a quick run of high bells up and a glow under it.
    'firefly-flash': [
        ...[2093, 2637, 3136, 4186].map((fq, i) => note({ wave: 'triangle', from: fq, at: i * 0.035, dur: 0.4, vol: 0.22, attack: 0.002, decay: 2.4, vibrato: [11, 0.006] })),
        note({ wave: 'noise', from: 9000, to: 6000, dur: 0.3, vol: 0.06, attack: 0.03, decay: 1.6 })
    ],
    // A toad's tongue caught the firefly: its light goes out with a little wet fizzle, sinking.
    douse: [
        note({ wave: 'triangle', from: 1800, to: 500, dur: 0.22, vol: 0.28, attack: 0.002, decay: 1.4 }),
        note({ wave: 'noise', from: 7000, to: 2000, at: 0.03, dur: 0.3, vol: 0.14, attack: 0.01, decay: 1.6 })
    ],
    // The toad puffs up: a low, wobbly croak, its throat swelling.
    croak: [
        note({ from: 110, to: 150, dur: 0.12, vol: 0.32, duty: 0.3, attack: 0.01, decay: 0.6, vibrato: [32, 0.08] }),
        note({ from: 150, to: 95, at: 0.12, dur: 0.18, vol: 0.32, duty: 0.3, decay: 1.2, vibrato: [32, 0.08] }),
        note({ wave: 'triangle', from: 75, to: 60, dur: 0.3, vol: 0.3, attack: 0.02, decay: 1 })
    ],
    // Its tongue shoots out: a quick, sticky "thwip".
    tongue: [
        note({ from: 400, to: 2200, dur: 0.06, vol: 0.25, duty: 0.2, attack: 0.002, decay: 0.8 }),
        note({ wave: 'noise', from: 5000, to: 1500, at: 0.05, dur: 0.06, vol: 0.14, attack: 0.002, decay: 2 })
    ],
    // The spider twitches above the cat: dry little ticks of its legs.
    skitter: Array.from({ length: 6 }, (_, i) => note({ wave: 'noise', from: 7000 + (i % 2) * 1500, at: i * 0.035, dur: 0.012, vol: 0.16, attack: 0.001, decay: 3 })),
    // It drops on its thread: a short whistle sliding down, a soft twang of the silk.
    'spider-drop': [
        note({ wave: 'triangle', from: 1600, to: 380, dur: 0.24, vol: 0.26, attack: 0.002, decay: 0.9 }),
        note({ from: 900, to: 860, at: 0.2, dur: 0.12, vol: 0.06, duty: 0.25, decay: 2.2 })
    ],
    // Moths come to the firefly: soft dusty wing-beats, quicker and quicker.
    moths: Array.from({ length: 10 }, (_, i) => note({ wave: 'noise', from: 1200 + (i % 2) * 400, to: 700, at: 0.3 * (1 - Math.pow(0.86, i)) / 0.14, dur: 0.035, vol: 0.06 + i * 0.008, attack: 0.006, decay: 1.8 })),
    // Glowing mushrooms kindle: a soft glassy shimmer rising.
    kindle: [
        ...[1047, 1319, 1568, 2093].map((fq, i) => note({ wave: 'triangle', from: fq, at: i * 0.06, dur: 0.5, vol: 0.12, attack: 0.04, decay: 1.8 })),
        note({ wave: 'noise', from: 8000, to: 9500, dur: 0.4, vol: 0.03, attack: 0.15, decay: 1.4 })
    ],
    // The night's start (M14 step 10). The claw tears the web: a few silky snaps, quick and thin, and a soft swish.
    'web-tear': [
        ...[0, 0.05, 0.09, 0.14].map((at, i) => note({ wave: 'noise', from: 9000 - i * 700, to: 6000, at, dur: 0.02, vol: 0.2 - i * 0.03, attack: 0.001, decay: 3 })),
        note({ wave: 'triangle', from: 2400, to: 1500, at: 0.02, dur: 0.08, vol: 0.12, attack: 0.002, decay: 1.6 }),
        note({ wave: 'noise', from: 3000, to: 5000, at: 0.05, dur: 0.25, vol: 0.08, attack: 0.03, decay: 1.4 })
    ],
    // The swarm comes at the night's end (M14 step 11): many tiny bells, rising and spreading out, a soft shimmer under them.
    swarm: [
        ...[1568, 1760, 2093, 2349, 2637, 3136, 3520, 4186, 3136, 3520, 4186, 4699].map((fq, i) =>
            note({ wave: 'triangle', from: fq, at: i * 0.09 + (i % 3) * 0.02, dur: 0.6, vol: 0.14, attack: 0.003, decay: 2.2 })),
        note({ wave: 'noise', from: 8000, to: 10000, dur: 1.4, vol: 0.04, attack: 0.4, decay: 1 }),
        note({ wave: 'triangle', from: 523, dur: 1.6, vol: 0.12, attack: 0.5, decay: 0.8 })
    ],
    // The firefly's voice in the dialogues: tiny bells ("ting", "tin", "tiling") at different pitches.
    'voice-firefly-1': [
        note({ wave: 'triangle', from: 3136, dur: 0.09, vol: 0.3, attack: 0.002, decay: 2 }),
        note({ wave: 'triangle', from: 3136 * 2.76, dur: 0.04, vol: 0.06, attack: 0.002, decay: 2.6 })
    ],
    'voice-firefly-2': [
        note({ wave: 'triangle', from: 2637, dur: 0.1, vol: 0.3, attack: 0.002, decay: 2 }),
        note({ wave: 'triangle', from: 2637 * 2.76, dur: 0.04, vol: 0.06, attack: 0.002, decay: 2.6 })
    ],
    'voice-firefly-3': [
        note({ wave: 'triangle', from: 3520, dur: 0.05, vol: 0.28, attack: 0.002, decay: 2 }),
        note({ wave: 'triangle', from: 4186, at: 0.05, dur: 0.08, vol: 0.26, attack: 0.002, decay: 2 })
    ],
    // The sled ride (M16 step 9). The runners on snow: a soft "shhh" every few px the sled runs (louder the faster) …
    swish: [
        note({ wave: 'noise', from: 5200, to: 3200, dur: 0.18, vol: 0.3, attack: 0.07, decay: 1.2 }),
        note({ wave: 'noise', from: 1600, to: 1100, dur: 0.18, vol: 0.1, attack: 0.06, decay: 1.4 })
    ],
    // … and on the forest floor: needles and twigs crackling under it.
    rustle: [
        ...[0, 0.03, 0.065, 0.1, 0.14].map((at, i) => note({ wave: 'noise', from: 3400 - (i % 2) * 800, at, dur: 0.02, vol: 0.16, attack: 0.002, decay: 2.5 })),
        note({ wave: 'noise', from: 900, to: 600, dur: 0.16, vol: 0.1, attack: 0.04, decay: 1.4 })
    ],
    // Down into the snow from a jump: a soft thump and a whumph of powder.
    'snow-land': [
        note({ wave: 'triangle', from: 130, to: 60, dur: 0.1, vol: 0.4, attack: 0.002, decay: 1.8 }),
        note({ wave: 'noise', from: 900, to: 260, dur: 0.22, vol: 0.5, attack: 0.008, decay: 1.6 })
    ],
    // The brake: the paws dug in, a grainy scrape that fades.
    brake: [
        note({ wave: 'noise', from: 3000, to: 1700, dur: 0.45, vol: 0.32, attack: 0.02, decay: 0.9, vibrato: [24, 0.3] }),
        ...[0.05, 0.13, 0.2, 0.3].map(at => note({ wave: 'noise', from: 5200, at, dur: 0.02, vol: 0.14, attack: 0.002, decay: 2.5 }))
    ],
    // A puff of snow (a crash, a bump into snow, a cap landing): a short soft burst.
    puff: [note({ wave: 'noise', from: 1300, to: 380, dur: 0.24, vol: 0.45, attack: 0.01, decay: 1.4 })],
    // The snow sliding off a branch: a falling hiss.
    'snow-fall': [
        note({ wave: 'noise', from: 2600, to: 500, dur: 0.5, vol: 0.32, attack: 0.15, decay: 1.2 }),
        note({ wave: 'noise', from: 6000, to: 3000, at: 0.02, dur: 0.12, vol: 0.08, attack: 0.005, decay: 2 })      // the twig springs back
    ],
    // A hare hops across: quick soft thumps and a tiny squeak.
    hare: [
        note({ from: 2200, to: 2700, dur: 0.05, vol: 0.07, duty: 0.25, decay: 1.6 }),
        ...[0.04, 0.11, 0.18, 0.25].map((at, i) => note({ wave: 'triangle', from: 320 - i * 15, to: 200, at, dur: 0.04, vol: 0.28, attack: 0.002, decay: 2 }))
    ],
    // A deer bounds off: clops of hooves in pairs, a snort before.
    hooves: [
        note({ wave: 'noise', from: 1400, to: 800, dur: 0.12, vol: 0.18, attack: 0.01, decay: 1.6 }),
        ...[0.12, 0.2, 0.36, 0.44].flatMap(at => [
            note({ wave: 'triangle', from: 540, to: 380, at, dur: 0.04, vol: 0.26, attack: 0.002, decay: 2 }),
            note({ wave: 'noise', from: 3200, at, dur: 0.015, vol: 0.12, attack: 0.001, decay: 3 })
        ])
    ],
    // The level is done: the same little fanfare as before (C–E–G, then a held high C over a chord), but every note is
    // sung as a happy meow — three quick "mňau"s up the arpeggio and a long, wobbly "mňaaau" on top.
    goal: [
        ...[C5, E5, G5].flatMap((f, i) => meowNote(f, i * 0.15, 0.16, 0.24)),
        ...meowNote(C6, 0.45, 0.75, 0.24, true),
        note({ wave: 'triangle', from: E6 / 2, at: 0.5, dur: 0.7, vol: 0.3, attack: 0.05, decay: 1.3 }),
        note({ wave: 'triangle', from: G6 / 4, at: 0.5, dur: 0.7, vol: 0.3, attack: 0.05, decay: 1.3 })
    ]
};

const OUT = `${WAV_DIR}/sfx`;
mkdirSync(OUT, { recursive: true });
for (const [name, notes] of Object.entries(SFX)) {
    const file = `${OUT}/${name}.wav`;
    const bytes = wav(render(notes));
    writeFileSync(file, bytes);
    console.log(file, `${(bytes.length / 1024).toFixed(1)} KB`);
}
await encodeGroup('sfx');
