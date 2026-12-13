// Project-owned 8-bit music. Run: `node tools/music.mjs` → tools/out/music/forest.wav, cave.wav, dusk.wav, night.wav, river.wav,
// hill.wav, sled.wav, dawn.wav, boss.wav, chase.wav, title.wav, ending.wav (not in git), then tools/encode.mjs makes the .ogg + .mp3 the game loads
// (public/assets/own/music/).
// Forest: a calm loop, 12 bars at 96 BPM (30 s) over Am–F–C–G. Bars 1–4 are bass + arpeggio only,
// bars 5–8 add the melody, bars 9–12 vary it and end on G, which leads back into the Am of bar 1.
// Cave: slower and darker (see caveTrack below).
// Rendered with `loop`, so notes ringing past the end wrap to the start: no click at the seam.
import { mkdirSync, writeFileSync } from 'node:fs';
import { note, render, wav } from './synth.mjs';
import { WAV_DIR, encodeGroup } from './encode.mjs';

const BPM = 96;
const BEAT = 60 / BPM;
const BAR = 4 * BEAT;
const BARS = 12;
const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);

// Chords as MIDI triads (root position, around middle C) plus the bass root.
const CHORDS = {
    Am: { triad: [57, 60, 64], bass: 45 },
    F: { triad: [53, 57, 60], bass: 41 },
    C: { triad: [60, 64, 67], bass: 48 },
    G: { triad: [55, 59, 62], bass: 43 }
};
const PROGRESSION = ['Am', 'F', 'C', 'G'];

// Melody: [midi, beats] per bar (0 = rest), A minor pentatonic.
const A4 = 69, B4 = 71, C5 = 72, D5 = 74, E5 = 76, G4 = 67, G5 = 79, A5 = 81;
const MELODY = {
    4: [[E5, 1], [D5, 0.5], [C5, 0.5], [A4, 2]],
    5: [[C5, 1], [D5, 1], [E5, 1.5], [C5, 0.5]],
    6: [[G5, 1.5], [E5, 0.5], [D5, 1], [C5, 1]],
    7: [[D5, 2], [B4, 1], [0, 1]],
    8: [[A5, 1], [G5, 0.5], [E5, 0.5], [D5, 1], [E5, 1]],
    9: [[C5, 1.5], [A4, 0.5], [C5, 1], [D5, 1]],
    10: [[E5, 1], [G5, 1], [E5, 1], [D5, 1]],
    11: [[D5, 1.5], [B4, 0.5], [G4, 2]]
};

const notes = [];
for (let bar = 0; bar < BARS; bar++) {      // the forest loop
    const t0 = bar * BAR;
    const { triad, bass } = CHORDS[PROGRESSION[bar % PROGRESSION.length]];

    // Bass: root, then the fifth, soft triangle half notes.
    notes.push(note({ wave: 'triangle', from: hz(bass), at: t0, dur: 1.9 * BEAT, vol: 0.55, decay: 0.6 }));
    notes.push(note({ wave: 'triangle', from: hz(bass + 7), at: t0 + 2 * BEAT, dur: 1.9 * BEAT, vol: 0.45, decay: 0.6 }));

    // Arpeggio: eighth notes through the chord, thin pulse, quick decay.
    const pattern = [0, 1, 2, 3, 2, 1, 2, 1];
    pattern.forEach((p, i) => {
        const midi = p === 3 ? triad[0] + 12 : triad[p];
        notes.push(note({ from: hz(midi), at: t0 + i * BEAT / 2, dur: 0.45 * BEAT, vol: 0.1, duty: 0.125, decay: 2 }));
    });

    // Light shaker on beats 2 and 4.
    for (const beat of [1, 3]) {
        notes.push(note({ wave: 'noise', from: 7000, at: t0 + beat * BEAT, dur: 0.06, vol: 0.05, decay: 3 }));
    }

    // Melody.
    let at = t0;
    for (const [midi, beats] of MELODY[bar] ?? []) {
        if (midi) notes.push(note({ from: hz(midi), at, dur: beats * BEAT * 0.95, vol: 0.17, duty: 0.25, decay: 0.7, attack: 0.02, vibrato: [5, 0.006] }));
        at += beats * BEAT;
    }
}

/**
 * The cave: 8 bars at 66 BPM (~29 s) in D minor, Dm–Bb–Gm–A. A low triangle drone holds each chord, a slow plucked
 * line answers itself with an echo (two quieter repeats a dotted eighth apart, like a voice off the cave walls),
 * water drips now and then, and a soft rumble swells under the A chord that leads back to Dm.
 */
function caveTrack ()
{
    const bpm = 66, beat = 60 / bpm, bar = 4 * beat, bars = 8;
    const chords = [{ root: 50, third: 53, fifth: 57 }, { root: 46, third: 50, fifth: 53 }, { root: 43, third: 46, fifth: 50 }, { root: 45, third: 49, fifth: 52 }];
    // Melody per bar: [midi, beats] (0 = rest); D natural minor, sparse.
    const line = {
        0: [[0, 1], [69, 1.5], [65, 0.5], [0, 1]],
        1: [[70, 1], [0, 1], [69, 1], [65, 1]],
        2: [[67, 2], [0, 0.5], [70, 0.5], [69, 1]],
        3: [[64, 1.5], [0, 2.5]],
        4: [[0, 1], [74, 1.5], [72, 0.5], [70, 1]],
        5: [[69, 2], [65, 1], [0, 1]],
        6: [[67, 1], [70, 1], [74, 1], [72, 1]],
        7: [[73, 2], [0, 2]]
    };
    const echoes = [[0.75 * beat, 0.45], [1.5 * beat, 0.2]];
    const out = [];
    for (let b = 0; b < bars; b++) {
        const t0 = b * bar, c = chords[b % chords.length];
        // Drone: root an octave down, held through the bar, plus a quiet fifth.
        out.push(note({ wave: 'triangle', from: hz(c.root - 12), at: t0, dur: bar * 0.98, vol: 0.5, attack: 0.3, decay: 0.3 }));
        out.push(note({ wave: 'triangle', from: hz(c.fifth - 12), at: t0 + beat, dur: bar * 0.7, vol: 0.22, attack: 0.4, decay: 0.5 }));
        // A slow broken chord, very soft.
        [c.root, c.third, c.fifth, c.third].forEach((m, i) =>
            out.push(note({ wave: 'triangle', from: hz(m + 12), at: t0 + i * beat, dur: beat * 0.9, vol: 0.12, decay: 1.5 })));
        // The plucked line and its echoes.
        let at = t0;
        for (const [midi, beats] of line[b]) {
            if (midi) {
                const pluck = { from: hz(midi), dur: Math.min(beats, 1.5) * beat, duty: 0.25, decay: 1.4, attack: 0.01, vibrato: [4, 0.004] };
                out.push(note({ ...pluck, at, vol: 0.16 }));
                for (const [delay, gain] of echoes) out.push(note({ ...pluck, at: at + delay, vol: 0.16 * gain }));
            }
            at += beats * beat;
        }
        // Water drips: a high blip that falls in pitch, at uneven places.
        const drips = [[[0.6, 96], [2.9, 91]], [[1.7, 93]], [[0.3, 98], [3.4, 94]], [[2.2, 95]]][b % 4];     // [beat, midi]
        for (const [when, midi] of drips) {
            out.push(note({ wave: 'triangle', from: hz(midi), to: hz(midi - 7), at: t0 + when * beat, dur: 0.07, vol: 0.16, decay: 2 }));
        }
        // Rumble under the A chord (the turn back to Dm).
        if (b % 4 === 3) out.push(note({ wave: 'noise', from: 120, to: 80, at: t0, dur: bar, vol: 0.12, attack: 1.2, decay: 1.2 }));
    }
    return { notes: out, length: bars * bar };
}

/**
 * The forest at dusk: 8 bars at 72 BPM (~27 s) in F major, F–Dm–B♭–C. Soft, sustained triangle chords like a warm
 * evening, a slow music-box melody high above, crickets chirping in little trills, and once in a while an owl.
 */
function duskTrack ()
{
    const bpm = 72, beat = 60 / bpm, bar = 4 * beat, bars = 8;
    const chords = [{ notes: [53, 57, 60], bass: 41 }, { notes: [50, 53, 57], bass: 38 }, { notes: [46, 50, 53], bass: 34 }, { notes: [48, 52, 55], bass: 36 }];
    // Music box: [midi, beats] per bar (0 = rest), F major pentatonic, sparse.
    const line = {
        0: [[0, 1], [81, 1], [84, 1], [81, 1]],
        1: [[79, 2], [77, 1], [0, 1]],
        2: [[0, 1], [77, 1], [79, 1], [81, 1]],
        3: [[79, 3], [0, 1]],
        4: [[0, 1], [84, 1], [86, 1], [84, 1]],
        5: [[81, 2], [79, 1], [77, 1]],
        6: [[74, 1], [77, 1], [79, 1], [81, 1]],
        7: [[77, 3], [0, 1]]
    };
    const out = [];
    for (let b = 0; b < bars; b++) {
        const t0 = b * bar, c = chords[b % chords.length];
        // Warm pad: the chord held through the bar, swelling in, plus a soft bass note.
        for (const m of c.notes) out.push(note({ wave: 'triangle', from: hz(m), at: t0, dur: bar * 0.98, vol: 0.13, attack: 0.6, decay: 0.4 }));
        out.push(note({ wave: 'triangle', from: hz(c.bass), at: t0, dur: bar * 0.9, vol: 0.4, attack: 0.2, decay: 0.6 }));
        // Music box: a bright, quickly fading pluck an octave up, with a quiet echo of itself.
        let at = t0;
        for (const [midi, beats] of line[b]) {
            if (midi) {
                out.push(note({ wave: 'triangle', from: hz(midi), at, dur: Math.min(beats, 1.5) * beat, vol: 0.2, attack: 0.005, decay: 2.2 }));
                out.push(note({ from: hz(midi), at, dur: 0.08, vol: 0.05, duty: 0.125, decay: 3 }));
                out.push(note({ wave: 'triangle', from: hz(midi), at: at + 0.75 * beat, dur: beat, vol: 0.06, decay: 2.2 }));
            }
            at += beats * beat;
        }
        // Crickets: trills of three quick high chirps, twice a bar, a little uneven.
        for (const [when, pitch] of [[0.3, 4700], [2.4, 4500]]) {
            for (let k = 0; k < 3; k++) {
                out.push(note({ from: pitch, to: pitch * 0.96, at: t0 + when * beat + k * 0.055 + (b % 2) * 0.02, dur: 0.035, vol: 0.035, duty: 0.25, decay: 1.5 }));
            }
        }
        // An owl now and then: "hoo-hoo", low and soft, with a wobble.
        if (b === 2 || b === 6) {
            out.push(note({ wave: 'triangle', from: hz(67), to: hz(66), at: t0 + 2 * beat, dur: 0.28, vol: 0.22, attack: 0.04, decay: 1, vibrato: [5, 0.01] }));
            out.push(note({ wave: 'triangle', from: hz(64), to: hz(62), at: t0 + 2 * beat + 0.36, dur: 0.45, vol: 0.2, attack: 0.04, decay: 1.2, vibrato: [5, 0.012] }));
        }
    }
    return { notes: out, length: bars * bar };
}

/**
 * The night in the deep woods (M14 step 9): 8 bars at 60 BPM (32 s) in E minor, Em–Cmaj7–Am–B7sus, very quiet. A low
 * pad breathes under each chord, a soft bass on the bar, and high up a sparse glassy motif (the firefly's bell) answered by
 * its own echo; crickets fill the dark (two voices, uneven trills on almost every beat), a far frog now and then, and once
 * an owl. Slow enough to feel careful, calm enough not to frighten.
 */
function nightTrack ()
{
    const bpm = 60, beat = 60 / bpm, bar = 4 * beat, bars = 8;
    const chords = [{ notes: [52, 55, 59], bass: 40 }, { notes: [48, 52, 55, 59], bass: 36 }, { notes: [45, 48, 52], bass: 33 }, { notes: [47, 52, 54, 57], bass: 35 }];
    // The bell: [midi, beats] per bar (0 = rest), high and sparse, E minor pentatonic.
    const bell = {
        0: [[0, 2], [83, 1], [86, 1]],
        1: [[88, 2], [0, 2]],
        2: [[0, 1], [81, 1], [83, 1], [0, 1]],
        3: [[78, 3], [0, 1]],
        4: [[0, 2], [86, 1], [88, 1]],
        5: [[91, 1.5], [88, 0.5], [0, 2]],
        6: [[0, 1], [84, 1], [83, 1], [81, 1]],
        7: [[83, 3], [0, 1]]
    };
    const out = [];
    for (let b = 0; b < bars; b++) {
        const t0 = b * bar, c = chords[b % chords.length];
        // The pad: the chord swelling in and out, very soft; the bass under it.
        for (const m of c.notes) out.push(note({ wave: 'triangle', from: hz(m), at: t0, dur: bar * 0.99, vol: 0.09, attack: 1.2, decay: 0.3 }));
        out.push(note({ wave: 'triangle', from: hz(c.bass), at: t0, dur: bar * 0.95, vol: 0.34, attack: 0.3, decay: 0.5 }));
        out.push(note({ wave: 'triangle', from: hz(c.bass + 7), at: t0 + 2.5 * beat, dur: 1.4 * beat, vol: 0.16, attack: 0.2, decay: 0.8 }));
        // The bell: a glassy pluck with a quiet echo a beat and a half later.
        let at = t0;
        for (const [midi, beats] of bell[b]) {
            if (midi) {
                out.push(note({ wave: 'triangle', from: hz(midi), at, dur: Math.min(beats, 1.5) * beat, vol: 0.14, attack: 0.004, decay: 2.6 }));
                out.push(note({ from: hz(midi) * 2, at, dur: 0.05, vol: 0.025, duty: 0.125, decay: 3 }));
                out.push(note({ wave: 'triangle', from: hz(midi), at: at + 1.5 * beat, dur: beat, vol: 0.045, decay: 2.6 }));
            }
            at += beats * beat;
        }
        // Crickets: two voices, trills of 3-4 chirps, a little off the beat each time.
        for (let q = 0; q < 4; q++) {
            for (const [pitch, off, voice] of [[4800, 0.15, 0], [4300, 0.62, 1]]) {
                if ((b * 4 + q + voice) % 5 === 4) continue;                  // a gap now and then
                const n = 3 + ((b + q + voice) % 2), when = t0 + (q + off + ((b * 7 + q * 3) % 5) * 0.03) * beat;
                for (let k = 0; k < n; k++) out.push(note({ from: pitch, to: pitch * 0.97, at: when + k * 0.05, dur: 0.03, vol: voice ? 0.022 : 0.03, duty: 0.25, decay: 1.5 }));
            }
        }
        // A far frog: two low croaks.
        if (b === 1 || b === 5) {
            for (const d of [0, 0.32]) out.push(note({ from: 130, to: 105, at: t0 + 1.25 * beat + d, dur: 0.16, vol: 0.06, duty: 0.3, attack: 0.01, decay: 1.2, vibrato: [30, 0.06] }));
        }
        // An owl, once in the loop: "hoo … hoo-hoo", far off.
        if (b === 3) {
            out.push(note({ wave: 'triangle', from: hz(64), to: hz(63), at: t0 + 1 * beat, dur: 0.4, vol: 0.13, attack: 0.05, decay: 1, vibrato: [5, 0.01] }));
            out.push(note({ wave: 'triangle', from: hz(62), to: hz(61), at: t0 + 1.8 * beat, dur: 0.25, vol: 0.11, attack: 0.04, decay: 1.2, vibrato: [5, 0.012] }));
            out.push(note({ wave: 'triangle', from: hz(62), to: hz(60), at: t0 + 2.15 * beat, dur: 0.4, vol: 0.11, attack: 0.04, decay: 1.2, vibrato: [5, 0.012] }));
        }
    }
    return { notes: out, length: bars * bar };
}

/**
 * The boat ride at night: a boat song (barcarolle) in 6/8, 12 bars at 52 dotted-quarter beats (~28 s) in D major,
 * D–Bm–G–A. Rolling triangle arpeggios like water lapping at the hull, a soft low bass on each beat, a slow lullaby
 * melody, the water itself (gentle noise swells, twice a bar), and now and then a frog.
 */
function riverTrack ()
{
    const eighth = 60 / 52 / 3, bar = 6 * eighth, bars = 12;
    const chords = [{ notes: [50, 54, 57], bass: 38 }, { notes: [47, 50, 54], bass: 35 }, { notes: [43, 47, 50], bass: 31 }, { notes: [45, 49, 52], bass: 33 }];
    // Lullaby: [midi, eighths] per bar (0 = rest); the second half answers the first an octave-ish higher.
    const line = [
        [[66, 3], [69, 2], [66, 1]], [[64, 3], [62, 3]], [[67, 2], [66, 1], [64, 3]], [[61, 3], [0, 3]],
        [[66, 3], [69, 2], [71, 1]], [[74, 3], [71, 3]], [[71, 2], [69, 1], [67, 3]], [[69, 6]],
        [[0, 3], [74, 2], [73, 1]], [[71, 3], [69, 3]], [[67, 2], [66, 1], [64, 3]], [[62, 6]]
    ];
    const out = [];
    for (let b = 0; b < bars; b++) {
        const t0 = b * bar, c = chords[b % chords.length];
        // Bass on both beats, then the chord rolling up and down in eighths.
        for (const beat of [0, 3]) out.push(note({ wave: 'triangle', from: hz(c.bass), at: t0 + beat * eighth, dur: 3 * eighth * 0.95, vol: 0.38, attack: 0.03, decay: 0.9 }));
        const roll = [c.notes[0], c.notes[1], c.notes[2], c.notes[0] + 12, c.notes[2], c.notes[1]];
        roll.forEach((m, k) => out.push(note({ wave: 'triangle', from: hz(m + 12), at: t0 + k * eighth, dur: eighth * 1.6, vol: 0.09, attack: 0.01, decay: 1.6 })));
        let at = t0;
        for (const [midi, len] of line[b]) {
            if (midi) {
                out.push(note({ wave: 'triangle', from: hz(midi + 12), at, dur: len * eighth * 0.95, vol: 0.2, attack: 0.02, decay: 0.9, vibrato: [5, 0.006] }));
                out.push(note({ from: hz(midi + 12), at, dur: len * eighth * 0.9, vol: 0.035, duty: 0.25, attack: 0.03, decay: 1 }));
            }
            at += len * eighth;
        }
        // The water: a soft swell of low noise on each beat.
        for (const beat of [0, 3]) out.push(note({ wave: 'noise', from: 500, to: 380, at: t0 + beat * eighth + 0.05, dur: 2.6 * eighth, vol: 0.05, attack: 0.35, decay: 0.8 }));
        // A frog now and then: two low croaks.
        if (b === 3 || b === 9) {
            for (const k of [0, 1]) out.push(note({ from: 140, to: 120, at: t0 + 4 * eighth + k * 0.16, dur: 0.1, vol: 0.12, duty: 0.25, decay: 1.2, vibrato: [30, 0.04] }));
        }
    }
    return { notes: out, length: bars * bar };
}

/**
 * Up the hill at first light (level 7, M15 step 8): 10 bars at 80 BPM (30 s) in E minor, Em–C–G–D twice, then Am–B
 * leading back. A plucked bass walks in steady eighths (paws on the way up), a soft flute climbs in phrases that end a step
 * higher each time, a pad breathes under it; the wind swells through the loop in long noise sweeps, a far owl hoots once,
 * and near the end the first bird tries a note (the morning is coming).
 */
function hillTrack ()
{
    const bpm = 80, beat = 60 / bpm, bar = 4 * beat, bars = 10;
    const chords = [{ notes: [52, 55, 59], bass: 40 }, { notes: [48, 52, 55], bass: 36 }, { notes: [55, 59, 62], bass: 43 }, { notes: [50, 54, 57], bass: 38 },
        { notes: [52, 55, 59], bass: 40 }, { notes: [48, 52, 55], bass: 36 }, { notes: [55, 59, 62], bass: 43 }, { notes: [50, 54, 57], bass: 38 },
        { notes: [45, 48, 52], bass: 45 }, { notes: [47, 51, 54], bass: 47 }];
    // The flute: [midi, beats] per bar (0 = rest), each phrase ending higher than the last.
    const flute = [
        [[0, 1], [64, 1], [67, 1], [71, 1]], [[72, 2], [71, 1], [67, 1]], [[0, 1], [67, 1], [71, 1], [74, 1]], [[73, 3], [0, 1]],
        [[0, 1], [71, 1], [74, 1], [76, 1]], [[79, 2], [76, 1], [74, 1]], [[0, 1], [74, 1], [79, 1], [81, 1]], [[78, 3], [0, 1]],
        [[76, 2], [72, 1], [69, 1]], [[71, 3], [0, 1]]
    ];
    const out = [];
    for (let b = 0; b < bars; b++) {
        const t0 = b * bar, c = chords[b];
        for (const m of c.notes) out.push(note({ wave: 'triangle', from: hz(m), at: t0, dur: bar * 0.98, vol: 0.08, attack: 0.6, decay: 0.4 }));
        // The walking bass: root, root, fifth, root … in eighths, a little accent on the beat.
        [0, 0, 7, 0, 12, 0, 7, 0].forEach((iv, k) => out.push(note({ wave: 'triangle', from: hz(c.bass + iv), at: t0 + k * beat / 2, dur: beat * 0.42, vol: k % 2 ? 0.22 : 0.3, attack: 0.005, decay: 2.4 })));
        let at = t0;
        for (const [midi, beats] of flute[b]) {
            if (midi) {
                out.push(note({ wave: 'triangle', from: hz(midi), at, dur: beats * beat * 0.94, vol: 0.18, attack: 0.04, decay: 0.7, vibrato: [5, 0.007] }));
                out.push(note({ wave: 'noise', from: 6000, at, dur: 0.05, vol: 0.012, decay: 3 }));            // breath
            }
            at += beats * beat;
        }
        // A soft brush on beats 2 and 4.
        for (const k of [1, 3]) out.push(note({ wave: 'noise', from: 5200, to: 4000, at: t0 + k * beat, dur: 0.08, vol: 0.025, decay: 2.5 }));
    }
    // The wind: long sweeps of noise rising and falling, overlapping the bars.
    for (const [startBar, lenBars, vol] of [[0.5, 3, 0.05], [4.5, 2.5, 0.06], [7.5, 3, 0.05]]) {
        const at = startBar * bar, dur = lenBars * bar;
        out.push(note({ wave: 'noise', from: 300, to: 900, at, dur: dur / 2, vol, attack: dur / 2 * 0.9, decay: 0.1 }));
        out.push(note({ wave: 'noise', from: 900, to: 280, at: at + dur / 2, dur: dur / 2, vol, attack: 0.05, decay: 1.2 }));
    }
    // A far owl in bar 5: "hoo … hoo-hoo".
    const owl = 5 * bar + 2 * beat;
    out.push(note({ wave: 'triangle', from: hz(64), to: hz(63), at: owl, dur: 0.4, vol: 0.1, attack: 0.05, decay: 1, vibrato: [5, 0.01] }));
    out.push(note({ wave: 'triangle', from: hz(62), to: hz(61), at: owl + 0.8 * beat, dur: 0.25, vol: 0.09, attack: 0.04, decay: 1.2, vibrato: [5, 0.012] }));
    out.push(note({ wave: 'triangle', from: hz(62), to: hz(60), at: owl + 1.15 * beat, dur: 0.4, vol: 0.09, attack: 0.04, decay: 1.2, vibrato: [5, 0.012] }));
    // The first bird, near the end: two rising chirps.
    for (const k of [0, 1]) out.push(note({ from: 2900 + k * 300, to: 3900 + k * 300, at: 8 * bar + 3 * beat + k * 0.12, dur: 0.07, vol: 0.04, duty: 0.25, decay: 1.6 }));
    return { notes: out, length: bars * bar };
}

/**
 * The last level at dawn: 10 bars at 84 BPM (~29 s) in G major, G–Em–C–D. The forest waking up: soft pads swelling in,
 * a gentle melody that climbs a little higher every two bars (the sun coming up), a light plucked bass, and birdsong —
 * short rising chirps and little trills here and there, more of them as the loop goes on.
 */
function dawnTrack ()
{
    const bpm = 84, beat = 60 / bpm, bar = 4 * beat, bars = 10;
    const chords = [{ notes: [55, 59, 62], bass: 43 }, { notes: [52, 55, 59], bass: 40 }, { notes: [48, 52, 55], bass: 36 }, { notes: [50, 54, 57], bass: 38 }];
    // The melody: [midi, beats] per bar (0 = rest); each pair of bars a step higher.
    const line = [
        [[67, 1], [71, 1], [74, 2]], [[72, 2], [71, 1], [69, 1]],
        [[69, 1], [72, 1], [76, 2]], [[74, 2], [72, 1], [71, 1]],
        [[71, 1], [74, 1], [79, 2]], [[76, 2], [74, 1], [72, 1]],
        [[74, 1], [78, 1], [81, 2]], [[79, 3], [0, 1]],
        [[79, 1], [76, 1], [74, 1], [71, 1]], [[67, 3], [0, 1]]
    ];
    const out = [];
    for (let b = 0; b < bars; b++) {
        const t0 = b * bar, c = chords[b % chords.length];
        for (const m of c.notes) out.push(note({ wave: 'triangle', from: hz(m), at: t0, dur: bar * 0.98, vol: 0.12, attack: 0.5, decay: 0.4 }));
        for (const k of [0, 2]) out.push(note({ wave: 'triangle', from: hz(c.bass), at: t0 + k * beat, dur: beat * 1.4, vol: 0.32, attack: 0.01, decay: 1.6 }));
        let at = t0;
        for (const [midi, beats] of line[b]) {
            if (midi) {
                out.push(note({ wave: 'triangle', from: hz(midi), at, dur: beats * beat * 0.92, vol: 0.2, attack: 0.02, decay: 0.8, vibrato: [5, 0.005] }));
                out.push(note({ from: hz(midi + 12), at, dur: 0.07, vol: 0.04, duty: 0.125, decay: 3 }));
            }
            at += beats * beat;
        }
        // Birdsong: a rising chirp or two per bar, and a little trill every other bar; a bit more as the morning goes on.
        const chirps = 1 + Math.floor(b / 4);
        for (let k = 0; k < chirps; k++) {
            const when = t0 + ((b * 7 + k * 5) % 13) / 13 * bar, f = 2600 + ((b * 3 + k) % 5) * 220;
            out.push(note({ from: f, to: f * 1.35, at: when, dur: 0.07, vol: 0.05, duty: 0.25, decay: 1.6 }));
            out.push(note({ from: f * 1.1, to: f * 1.5, at: when + 0.09, dur: 0.06, vol: 0.04, duty: 0.25, decay: 1.8 }));
        }
        if (b % 2 === 1) for (let k = 0; k < 5; k++) out.push(note({ from: 3800, to: 3500, at: t0 + 2.6 * beat + k * 0.045, dur: 0.03, vol: 0.035, duty: 0.25, decay: 1.5 }));
    }
    return { notes: out, length: bars * bar };
}

const snare = (at, vol = 0.12) => note({ wave: 'noise', from: 4500, to: 2500, at, dur: 0.1, vol, decay: 2.2 });
const hat = (at, vol = 0.04) => note({ wave: 'noise', from: 9000, at, dur: 0.03, vol, decay: 3 });
const kick = (at, vol = 0.5) => note({ wave: 'triangle', from: 150, to: 45, at, dur: 0.12, vol, decay: 2 });
/** A melody line: [midi, length] pairs (0 = rest) starting at `t0`, `unit` s per length step. */
function line (out, t0, unit, notes, make)
{
    let at = t0;
    for (const [m, len] of notes) {
        if (m) out.push(...[].concat(make(m, at, len * unit)));
        at += len * unit;
    }
}

/**
 * The owl boss fight (level 5), "Temný les" (the dark wood): 112 BPM, D minor with the dark half step of the Phrygian mode (D–Eb), 12 bars
 * (25.7 s). A low pulsing ostinato in sixteenths, a heartbeat kick, shivering high tremolo, and stabs that answer
 * each other; a slow, wide melody only in the second half — less a march, more being hunted.
 */
function bossTrack ()
{
    const bpm = 112, beat = 60 / bpm, bar = 4 * beat, bars = 12, s16 = beat / 4;
    const roots = [38, 38, 39, 38, 38, 38, 36, 37, 38, 39, 41, 37];             // D D Eb D | D D C C# | D Eb F C#
    const tremolo = [[62, 65], [62, 65], [63, 67], [62, 65], [62, 65], [62, 66], [60, 64], [61, 64], [62, 65], [63, 67], [65, 69], [61, 64]];
    const melody = {
        6: [[74, 6], [75, 2], [74, 4], [72, 4]], 7: [[73, 12], [0, 4]],
        8: [[77, 6], [75, 2], [74, 4], [70, 4]], 9: [[75, 8], [74, 4], [72, 4]],
        10: [[77, 4], [79, 4], [81, 8]], 11: [[80, 8], [76, 4], [73, 4]]
    };
    const out = [];
    for (let b = 0; b < bars; b++) {
        const t0 = b * bar, r = roots[b];
        for (let k = 0; k < 16; k++) {                                          // the ostinato: root with the octave on the off-beats
            const m = r + (k % 4 === 2 ? 12 : 0) + (k % 8 === 7 ? 1 : 0);
            out.push(note({ wave: 'triangle', from: hz(m), at: t0 + k * s16, dur: s16 * 0.8, vol: k % 4 === 0 ? 0.42 : 0.28, decay: 1.6 }));
        }
        for (const q of [0, 0.35, 2, 2.35]) out.push(kick(t0 + q * beat, q % 1 ? 0.3 : 0.48));     // a heartbeat: lub-dub
        for (let k = 0; k < 32; k++) {                                          // the shiver: a fast tremolo, swelling through the bar
            const m = tremolo[b][k % 2];
            out.push(note({ from: hz(m + 12), at: t0 + k * s16 / 2, dur: s16 * 0.45, vol: 0.02 + 0.03 * (k / 32), duty: 0.125, decay: 2 }));
        }
        out.push(note({ from: hz(r + 24), at: t0 + 3 * beat + 2 * s16, dur: s16 * 1.5, vol: 0.12, duty: 0.25, decay: 1.4 }));   // stabs
        out.push(note({ from: hz(r + 31), at: t0 + 3 * beat + 2 * s16, dur: s16 * 1.5, vol: 0.08, duty: 0.25, decay: 1.4 }));
        if (b % 2 === 1) out.push(note({ wave: 'noise', from: 1200, to: 5000, at: t0 + 2 * beat, dur: 2 * beat, vol: 0.06, attack: 1.6, decay: 0.3 }));   // a rising rush
        if (melody[b]) line(out, t0, s16, melody[b], (m, at, d) => [
            note({ wave: 'triangle', from: hz(m), at, dur: d * 0.95, vol: 0.2, attack: 0.04, decay: 0.5, vibrato: [5, 0.01] }),
            note({ from: hz(m), at, dur: d * 0.9, vol: 0.05, duty: 0.25, attack: 0.06, decay: 0.6 })
        ]);
    }
    return { notes: out, length: bars * bar };
}

/**
 * The title screen, "Cesta domov" (the way home), the game's theme: 84 BPM, E minor, Em–C–Am–B (the B major chord's D# aches toward home), 14 bars
 * (40 s). Two bars of pads and wind, then the theme (the dawn level's rising tune, in minor) on a soft flute-like voice
 * with an echo; each phrase falls back down instead of resolving. No drums: a lost cat in a big forest.
 */
function titleTrack ()
{
    const beat = 60 / 84, bar = 4 * beat, e8 = beat / 2, bars = 14;
    const chords = [{ r: 40, t: [55, 59, 64] }, { r: 36, t: [55, 60, 64] }, { r: 45, t: [57, 60, 64] }, { r: 35, t: [54, 59, 63] }];
    const theme = [
        [[64, 2], [67, 2], [71, 4]], [[72, 4], [71, 2], [69, 2]], [[67, 2], [69, 2], [72, 4]], [[71, 4], [69, 2], [66, 2]],
        [[64, 2], [67, 2], [72, 4]], [[71, 4], [67, 2], [64, 2]], [[69, 2], [72, 2], [76, 4]], [[75, 6], [0, 2]],
        [[76, 2], [74, 2], [72, 2], [71, 2]], [[72, 4], [69, 4]], [[69, 2], [67, 2], [64, 4]], [[63, 6], [0, 2]]
    ];
    const voice = (m, at, d) => [
        note({ wave: 'triangle', from: hz(m), at, dur: d * 0.95, vol: 0.22, attack: 0.05, decay: 0.5, vibrato: [4.5, 0.009] }),
        note({ from: hz(m), at, dur: d * 0.9, vol: 0.025, duty: 0.25, attack: 0.08, decay: 0.6 }),
        note({ wave: 'triangle', from: hz(m), at: at + 0.75 * beat, dur: d * 0.8, vol: 0.06, attack: 0.05, decay: 0.7 })      // the echo
    ];
    const out = [];
    for (let b = 0; b < bars; b++) {
        const t0 = b * bar, c = chords[b % 4];
        for (const m of c.t) out.push(note({ wave: 'triangle', from: hz(m), at: t0, dur: bar * 0.99, vol: 0.08, attack: 0.8, decay: 0.5 }));
        out.push(note({ wave: 'triangle', from: hz(c.r), at: t0, dur: 2 * beat * 0.95, vol: 0.3, attack: 0.04, decay: 1 }));
        out.push(note({ wave: 'triangle', from: hz(c.r + 7), at: t0 + 2 * beat, dur: 2 * beat * 0.9, vol: 0.2, attack: 0.04, decay: 1 }));
        // Slow broken chord, high and quiet: falling leaves.
        [2, 1, 0, 1].forEach((k, i) => out.push(note({ wave: 'triangle', from: hz(c.t[k] + 12), at: t0 + i * beat + e8, dur: beat, vol: 0.035, decay: 2.5 })));
        // Wind through the trees, every other bar.
        if (b % 2 === 0) out.push(note({ wave: 'noise', from: 700, to: 1100, at: t0, dur: 2 * bar, vol: 0.03, attack: 1.8, decay: 0.4 }));
        if (b >= 2) line(out, t0, e8, theme[b - 2], voice);
    }
    return { notes: out, length: bars * bar };
}

/**
 * The ending screen "Mačka je doma!", "Ranné slnko" (morning sun): 108 BPM, D major, D–A–Bm–G, 12 bars (26.7 s). Warm and uplifting rather than silly: wide
 * pads, a syncopated bass (3 + 3 + 2), a shimmering arpeggio and a singing tune that rises to the top and settles —
 * relief, the sun on the cottage.
 */
function endingTrack ()
{
    const beat = 60 / 108, bar = 4 * beat, e8 = beat / 2, s16 = beat / 4, bars = 12;
    const chords = [{ r: 38, t: [62, 66, 69] }, { r: 45, t: [61, 64, 69] }, { r: 47, t: [62, 66, 71] }, { r: 43, t: [62, 67, 71] }];
    const tune = [
        [[74, 2], [78, 2], [81, 3], [79, 1]], [[78, 2], [76, 2], [73, 4]], [[74, 2], [76, 2], [78, 2], [81, 2]], [[79, 6], [0, 2]],
        [[81, 2], [83, 2], [86, 3], [85, 1]], [[83, 2], [81, 2], [76, 4]], [[78, 1], [79, 1], [81, 2], [83, 2], [86, 2]], [[83, 4], [79, 4]],
        [[81, 3], [78, 1], [74, 4]], [[76, 3], [73, 1], [69, 4]], [[71, 2], [74, 2], [78, 2], [83, 2]], [[81, 6], [0, 2]]
    ];
    const out = [];
    for (let b = 0; b < bars; b++) {
        const t0 = b * bar, c = chords[b % 4];
        for (const m of c.t) out.push(note({ wave: 'triangle', from: hz(m - 12), at: t0, dur: bar * 0.98, vol: 0.08, attack: 0.3, decay: 0.5 }));
        for (const [k, len] of [[0, 3], [3, 3], [6, 2]]) out.push(note({ wave: 'triangle', from: hz(c.r + (k === 6 ? 12 : 0)), at: t0 + k * e8, dur: len * e8 * 0.9, vol: 0.38, decay: 1.1 }));
        for (let k = 0; k < 16; k++) out.push(note({ from: hz(c.t[[0, 1, 2, 1][k % 4]] + 12), at: t0 + k * s16, dur: s16 * 0.8, vol: 0.03, duty: 0.125, decay: 2.5 }));
        out.push(kick(t0, 0.35), kick(t0 + 1.5 * beat, 0.25));
        out.push(snare(t0 + 3 * beat, 0.08));
        for (let k = 0; k < 8; k++) out.push(hat(t0 + k * e8, 0.025));
        line(out, t0, e8, tune[b], (m, at, d) => [
            note({ wave: 'triangle', from: hz(m), at, dur: d * 0.93, vol: 0.22, attack: 0.02, decay: 0.6, vibrato: d > 0.4 ? [5, 0.008] : null }),
            note({ from: hz(m + 12), at, dur: d * 0.85, vol: 0.03, duty: 0.25, decay: 0.8 })
        ]);
    }
    return { notes: out, length: bars * bar };
}

// Voices of the bear's run (chaseTrack): fuller drums than the ones above, brass-like stabs, a sweep. Chosen from three
// rhythm-heavy previews (M13 step 6).
const runKick = (at, v = 0.6) => [
    note({ wave: 'triangle', from: 170, to: 42, at, dur: 0.16, vol: v, attack: 0.002, decay: 1.8 }),
    note({ wave: 'noise', from: 3000, to: 800, at, dur: 0.02, vol: v * 0.4, attack: 0.001, decay: 2 })
];
const runBigDrum = (at, v = 0.7) => [
    note({ wave: 'triangle', from: 110, to: 40, at, dur: 0.45, vol: v, attack: 0.003, decay: 1.4 }),
    note({ wave: 'noise', from: 900, to: 200, at, dur: 0.12, vol: v * 0.35, attack: 0.002, decay: 2 })
];
const runTom = (at, f, v = 0.4) => [
    note({ wave: 'triangle', from: f, to: f * 0.62, at, dur: 0.2, vol: v, attack: 0.002, decay: 1.6 }),
    note({ wave: 'noise', from: 1600, to: 600, at, dur: 0.03, vol: v * 0.3, attack: 0.001, decay: 2 })
];
const runSnare = (at, v = 0.22) => [
    note({ wave: 'noise', from: 5200, to: 2600, at, dur: 0.13, vol: v, attack: 0.001, decay: 2 }),
    note({ wave: 'triangle', from: 240, to: 170, at, dur: 0.07, vol: v * 0.9, attack: 0.001, decay: 2 })
];
const runClap = (at, v = 0.18) => [0, 0.012, 0.024].map((d, i) => note({ wave: 'noise', from: 3800, to: 2200, at: at + d, dur: i === 2 ? 0.12 : 0.02, vol: v, attack: 0.001, decay: 2 }));
const runHat = (at, v = 0.05) => [note({ wave: 'noise', from: 9500, at, dur: 0.03, vol: v, attack: 0.001, decay: 3 })];
const runOpenHat = (at, v = 0.05) => [note({ wave: 'noise', from: 8000, to: 7000, at, dur: 0.16, vol: v, attack: 0.002, decay: 1.4 })];
const runCrash = (at, v = 0.12) => [note({ wave: 'noise', from: 7000, to: 3000, at, dur: 1.2, vol: v, attack: 0.002, decay: 1.6 })];
const runRiser = (at, dur, v = 0.1) => [note({ wave: 'noise', from: 500, to: 7000, at, dur, vol: v, attack: dur * 0.9, decay: 0.2 })];
/** A brass-like stab: a detuned pair of pulses per chord tone, short and punchy. */
const runStab = (at, midis, len = 0.16, v = 0.07) => midis.flatMap(m => [
    note({ from: hz(m), at, dur: len, vol: v, duty: 0.5, attack: 0.008, decay: 1.3 }),
    note({ from: hz(m) * 1.006, at, dur: len, vol: v * 0.8, duty: 0.3, attack: 0.008, decay: 1.3 })
]);
const runDrone = (at, m, dur, v = 0.22) => [note({ wave: 'triangle', from: hz(m), at, dur, vol: v, attack: 0.05, decay: 0.3 })];

/**
 * The bear's run (level 3, M13 step 6), "Tep" (the pulse): rhythm first, no tune. 168 BPM, E minor, 16 bars. A sixteenth-note bass ostinato with octave jumps over Em–C–Am–B (two
 * bars each), four-on-the-floor kick, claps on 2 and 4, sixteenth hats with open hats off the beat, brass hits on 1 and
 * the "and" of 2. Bars 9–10 drop to a heartbeat and a riser, then everything comes back with tom fills.
 */
function chaseTrack ()
{
    const beat = 60 / 168, bar = 4 * beat, s16 = beat / 4, bars = 16, out = [];
    const roots = [40, 40, 36, 36, 45, 45, 47, 47];
    const chords = { 40: [52, 55, 59], 36: [52, 55, 60], 45: [52, 57, 60], 47: [51, 54, 59] };
    for (let b = 0; b < bars; b++) {
        const t0 = b * bar, r = roots[b % 8], breakdown = b === 8 || b === 9;
        if (breakdown) {
            out.push(...runDrone(t0, r - 12, bar, 0.25));
            for (const q of [0, 0.3, 2, 2.3]) out.push(...runKick(t0 + q * beat, q % 1 ? 0.35 : 0.55));
            if (b === 9) out.push(...runRiser(t0, bar, 0.14));
            for (let k = 0; k < 8; k++) out.push(...runHat(t0 + k * beat / 2, 0.02 + k * 0.004 + (b === 9 ? 0.02 : 0)));
            continue;
        }
        for (let k = 0; k < 16; k++) {                                       // the ostinato
            const m = r + ([0, 0, 12, 0][k % 4]) + (k === 14 ? 7 : 0);
            out.push(note({ wave: 'triangle', from: hz(m), at: t0 + k * s16, dur: s16 * 0.85, vol: k % 4 === 0 ? 0.42 : 0.3, decay: 1.4 }));
            out.push(note({ from: hz(m + 12), at: t0 + k * s16, dur: s16 * 0.5, vol: 0.025, duty: 0.125, decay: 2 }));
        }
        for (let q = 0; q < 4; q++) {
            out.push(...runKick(t0 + q * beat, 0.55));
            if (q % 2) out.push(...runClap(t0 + q * beat, 0.17), ...runSnare(t0 + q * beat, 0.1));
            out.push(...runOpenHat(t0 + (q + 0.5) * beat, 0.04));
        }
        for (let k = 0; k < 16; k++) if (k % 2) out.push(...runHat(t0 + k * s16, 0.035));
        if (b % 2 === 0) out.push(...runStab(t0, chords[r], 0.18, 0.06), ...runStab(t0 + 1.5 * beat, chords[r], 0.12, 0.05));
        if (b === 0 || b === 10) out.push(...runCrash(t0, 0.13), ...runBigDrum(t0, 0.6));
        if (b % 4 === 3) {                                                    // a tom fill and a sweep into the next phrase
            [196, 175, 147, 131, 110, 98].forEach((f, i) => out.push(...runTom(t0 + 2.5 * beat + i * s16, f, 0.3)));
            out.push(...runRiser(t0 + 2 * beat, 2 * beat, 0.07));
        }
    }
    return { notes: out, length: bars * bar };
}

/**
 * The sled ride down the hill (M16 step 9): 16 bars at 132 BPM (~29 s) in D major. Brisk and bright: sleigh bells on every
 * eighth (a jingle of tiny high bells over a shake of noise, louder on beats 2 and 4), an oom-pah bass with off-beat chord
 * stabs, a bouncy square-wave tune. Bars 1–4 and 9–12 the main phrase, 5–8 an answer through B minor, 13–16 a run down that
 * ends on A, leading back into the D of bar 1; a sweep of wind into the last phrase.
 */
function sledTrack ()
{
    const bpm = 132, beat = 60 / bpm, bar = 4 * beat, bars = 16;
    const C = {
        D: { notes: [62, 66, 69], bass: 38 }, G: { notes: [55, 59, 62], bass: 43 }, A: { notes: [57, 61, 64], bass: 45 },
        Bm: { notes: [59, 62, 66], bass: 47 }, Em: { notes: [52, 55, 59], bass: 40 }
    };
    const chords = ['D', 'G', 'A', 'D', 'Bm', 'G', 'Em', 'A', 'D', 'G', 'A', 'D', 'Bm', 'G', 'A', 'A'].map(k => C[k]);
    // The tune: [midi, beats] per bar (0 = rest).
    const a1 = [[74, 0.5], [78, 0.5], [81, 1], [78, 0.5], [81, 0.5], [86, 1]];
    const a2 = [[83, 1.5], [81, 0.5], [79, 1], [76, 1]];
    const tune = [
        a1, a2, [[73, 0.5], [76, 0.5], [81, 1], [79, 0.5], [76, 0.5], [73, 1]], [[74, 2], [0, 1], [69, 1]],
        [[71, 0.5], [74, 0.5], [78, 1], [76, 0.5], [74, 0.5], [71, 1]], [[79, 1], [78, 0.5], [76, 0.5], [74, 1], [71, 1]],
        [[76, 0.5], [79, 0.5], [83, 1], [81, 0.5], [79, 0.5], [76, 1]], [[73, 1], [76, 1], [81, 2]],
        a1, a2, [[73, 0.5], [76, 0.5], [81, 0.5], [85, 0.5], [88, 1], [85, 1]], [[86, 2], [81, 1], [78, 1]],
        [[83, 1], [81, 0.5], [78, 0.5], [74, 1], [78, 1]], [[79, 1.5], [81, 0.5], [83, 1], [79, 1]],
        [[81, 1], [76, 0.5], [78, 0.5], [79, 1], [76, 1]], [[73, 2], [76, 0.5], [78, 0.5], [79, 0.5], [73, 0.5]]
    ];
    const BELLS = [2637, 3136, 3520, 2960, 3322];      // tiny high bells, a different pair on each shake
    const out = [];
    for (let b = 0; b < bars; b++) {
        const t0 = b * bar, c = chords[b];
        for (let k = 0; k < 4; k++) {
            const at = t0 + k * beat;
            // Oom-pah: the root on 1 and 3, the fifth on 2 and 4; a chord stab on each off-beat.
            out.push(note({ wave: 'triangle', from: hz(c.bass + (k % 2 ? 7 : 0)), at, dur: beat * 0.45, vol: k % 2 ? 0.26 : 0.32, attack: 0.004, decay: 2 }));
            for (const m of c.notes) out.push(note({ from: hz(m), at: at + beat / 2, dur: beat * 0.22, vol: 0.035, duty: 0.5, decay: 1.6 }));
            if (k % 2 === 0) out.push(kick(at, 0.32));
            else out.push(snare(at, 0.05));
        }
        // Sleigh bells on every eighth, the shake longer and louder on beats 2 and 4.
        for (let e = 0; e < 8; e++) {
            const at = t0 + e * beat / 2, accent = e === 2 || e === 6;
            out.push(note({ wave: 'noise', from: 9500, to: 7000, at, dur: accent ? 0.16 : 0.06, vol: accent ? 0.06 : 0.035, attack: 0.002, decay: accent ? 1.4 : 2.5 }));
            for (let j = 0; j < 2; j++) {
                const f = BELLS[(b * 8 + e + j * 2) % BELLS.length];
                out.push(note({ from: f, at: at + j * 0.012, dur: accent ? 0.12 : 0.05, vol: accent ? 0.02 : 0.012, duty: 0.5, attack: 0.001, decay: 2.2 }));
            }
        }
        let at = t0;
        for (const [midi, beats] of tune[b]) {
            if (midi) out.push(note({ from: hz(midi), at, dur: beats * beat * 0.82, vol: 0.12, duty: 0.25, attack: 0.006, decay: 1.1, vibrato: beats >= 2 ? [6, 0.006] : null }));
            at += beats * beat;
        }
    }
    // A sweep of wind into the last phrase.
    out.push(note({ wave: 'noise', from: 600, to: 4000, at: 11 * bar, dur: 2 * bar, vol: 0.05, attack: 1.9 * bar, decay: 0.3 }));
    return { notes: out, length: bars * bar };
}

const OUT = `${WAV_DIR}/music`;
mkdirSync(OUT, { recursive: true });
for (const [name, track] of [['forest', { notes, length: BARS * BAR }], ['cave', caveTrack()], ['dusk', duskTrack()], ['night', nightTrack()], ['river', riverTrack()], ['hill', hillTrack()], ['sled', sledTrack()], ['dawn', dawnTrack()], ['boss', bossTrack()], ['chase', chaseTrack()], ['title', titleTrack()], ['ending', endingTrack()]]) {
    const file = `${OUT}/${name}.wav`;
    const bytes = wav(render(track.notes, { length: track.length, loop: true }));
    writeFileSync(file, bytes);
    console.log(file, `${(bytes.length / 1024).toFixed(0)} KB, ${track.length.toFixed(1)} s`);
}
await encodeGroup('music');
