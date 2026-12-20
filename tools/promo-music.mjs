// Music for the promo video (2026-12-20), not used in the game: "Cesta domov" (the title screen's theme, tools/music.mjs
// titleTrack) as a 24 s action trailer. Run: `node tools/promo-music.mjs` → tools/out/promo/trailer.wav (not in git); the
// video script (tools/promo-video.mjs) mixes it with the game's sounds.
// 120 BPM (a beat = 0.5 s: the video's cuts, every 3 s, fall on beats). E minor, Em–C–Am–B as on the title screen:
//   0–1 s        silence (LEAD_IN)
//   bar 1        the theme's first phrase alone, soft (pads, wind rising, a snare roll at the end): the lost cat
//   bars 2–9     the drive: a sixteenth-note bass ostinato, busy drums (kick on every beat with pushes, claps on 2 and 4,
//                sixteenth hats, ghost snares, a short fill every other bar) and the theme in the middle register on a
//                warm voice (not high: a square pulse up there is shrill): the journey
//   bar 9        a snare roll and toms into
//   bars 10–11   E major at 19 s, a crash and the theme's note held, ringing out: home (the logo and the call to play)
//   23–24 s      silence (LEAD_OUT)
// Mono, 22 050 Hz, the shared 8-bit synth (tools/synth.mjs), like the game's own music.
// Feedback 2026-12-20: the first version was too calm and its lead too high ("zerie uši"): drums busier, lead an octave down;
// then a second of silence at both ends and one more bar of the drive (the video grew to 24 s).
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { note, render, wav } from './synth.mjs';
import { WAV_DIR } from './encode.mjs';

export const BPM = 120;
export const BEAT = 60 / BPM;
export const BAR = 4 * BEAT;
export const BARS = 11;
/** Silence before the music and after its last chord has rung out (s). */
export const LEAD_IN = 1;
export const LEAD_OUT = 1;
export const LENGTH = LEAD_IN + BARS * BAR + LEAD_OUT;
/** When the home chord comes in (s): the video's end card starts there. */
export const HOME_AT = LEAD_IN + (BARS - 2) * BAR;
const E8 = BEAT / 2, S16 = BEAT / 4;
const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);

// Chords (bass root, triad) a bar each; the last two E major, the home chord.
const EM = { r: 40, t: [55, 59, 64] }, C = { r: 36, t: [55, 60, 64] }, AM = { r: 45, t: [57, 60, 64] }, B = { r: 35, t: [54, 59, 63] };
const E = { r: 40, t: [56, 59, 64] };
const CHORDS = [EM, C, AM, B, EM, C, AM, C, B, E, E];
// The title theme, [midi, eighths] per bar (titleTrack's first seven phrases, its ninth over the added C, then the eighth),
// at its own pitch (E4–E5).
const THEME = [
    [[64, 2], [67, 2], [71, 4]], [[72, 4], [71, 2], [69, 2]], [[67, 2], [69, 2], [72, 4]], [[71, 4], [69, 2], [66, 2]],
    [[64, 2], [67, 2], [72, 4]], [[71, 4], [67, 2], [64, 2]], [[69, 2], [72, 2], [76, 4]], [[76, 2], [74, 2], [72, 2], [71, 2]], [[75, 6], [0, 2]],
    [[76, 16]]
];

const kick = (at, vol = 0.55) => note({ wave: 'triangle', from: 170, to: 42, at, dur: 0.13, vol, decay: 2 });
const snare = (at, vol = 0.13) => note({ wave: 'noise', from: 4200, to: 2000, at, dur: 0.12, vol, decay: 2 });
const clap = (at, vol = 0.12) => [0, 0.012, 0.024].map(d => note({ wave: 'noise', from: 2600, at: at + d, dur: 0.07, vol: vol * (d ? 0.7 : 1), decay: 2.5 }));
const hat = (at, vol = 0.03) => note({ wave: 'noise', from: 9500, at, dur: 0.025, vol, decay: 3 });
const openHat = (at, vol = 0.035) => note({ wave: 'noise', from: 8500, at, dur: 0.14, vol, decay: 1.5 });
const crash = (at, vol = 0.11) => note({ wave: 'noise', from: 7000, to: 4500, at, dur: 2.2, vol, attack: 0.002, decay: 2.2 });
const tom = (at, f, vol = 0.34) => note({ wave: 'triangle', from: f, to: f * 0.6, at, dur: 0.15, vol, decay: 1.6 });
const riser = (at, dur, vol = 0.06) => note({ wave: 'noise', from: 700, to: 4500, at, dur, vol, attack: dur * 0.95, decay: 0.2 });
/** A snare roll over `beats` from `at`, getting louder. */
const roll = (at, beats, from = 0.04, to = 0.14) => Array.from({ length: beats * 4 }, (_, k) => snare(at + k * S16, from + (to - from) * k / (beats * 4 - 1)));

/** The lead: a warm triangle with a soft half-wide pulse under it (no thin pulse, no high octave), a quiet echo after. */
function lead (out, m, at, d, soft)
{
    const sing = d > BEAT ? [5, 0.008] : null;
    out.push(note({ wave: 'triangle', from: hz(m), at, dur: d * 0.93, vol: soft ? 0.24 : 0.26, attack: soft ? 0.05 : 0.012, decay: 0.5, vibrato: sing }));
    if (!soft) out.push(note({ from: hz(m), at, dur: d * 0.88, vol: 0.05, duty: 0.5, attack: 0.012, decay: 0.7, vibrato: sing }));
    out.push(note({ wave: 'triangle', from: hz(m), at: at + 1.5 * E8, dur: d * 0.7, vol: 0.06, attack: 0.03, decay: 0.8 }));
}

const out = [];
for (let b = 0; b < BARS; b++) {
    const t0 = LEAD_IN + b * BAR, c = CHORDS[b], intro = b === 0, home = b >= BARS - 2;
    // Pads: the chord held (the home chord rings through both last bars).
    if (b !== BARS - 1) for (const m of c.t) out.push(note({ wave: 'triangle', from: hz(m - 12), at: t0, dur: (home ? 2 : 1) * BAR * 0.99, vol: intro ? 0.09 : 0.05, attack: intro ? 0.6 : 0.05, decay: home ? 1.2 : 0.5 }));
    if (intro) {
        out.push(note({ wave: 'triangle', from: hz(c.r), at: t0, dur: BAR, vol: 0.3, attack: 0.05, decay: 0.8 }));
        for (const q of [0, 1, 2, 3]) out.push(kick(t0 + q * BEAT, 0.18 + q * 0.06));          // a heartbeat getting closer
        out.push(riser(t0 + 0.25 * BAR, 0.75 * BAR, 0.06), ...roll(t0 + 3 * BEAT, 1, 0.03, 0.12));
    } else if (!home) {
        // The bass: sixteenths, root–root–octave–root, a fifth to push into the next bar.
        for (let k = 0; k < 16; k++) {
            const m = c.r + [0, 0, 12, 0][k % 4] + (k === 14 ? 7 : 0);
            out.push(note({ wave: 'triangle', from: hz(m), at: t0 + k * S16, dur: S16 * 0.85, vol: k % 4 === 0 ? 0.42 : 0.3, decay: 1.4 }));
        }
        // Off-beat chord stabs, low and short: the rhythm guitar.
        for (const q of [0.5, 1.5, 2.75, 3.5]) for (const m of c.t) out.push(note({ from: hz(m - 12), at: t0 + q * BEAT, dur: S16 * 0.9, vol: 0.03, duty: 0.5, decay: 1.8 }));
        // Drums: a kick on every beat and pushes on the "a" of 2 and 3, claps + snare on 2 and 4, ghost snares,
        // sixteenth hats with an open hat on each off-beat.
        for (const q of [0, 1, 1.75, 2, 2.75, 3]) out.push(kick(t0 + q * BEAT, q % 1 ? 0.38 : 0.55));
        for (const q of [1, 3]) out.push(snare(t0 + q * BEAT, 0.12), ...clap(t0 + q * BEAT));
        for (const q of [0.75, 2.25, 3.75]) out.push(snare(t0 + q * BEAT, 0.035));
        for (let k = 0; k < 16; k++) out.push(k % 4 === 2 ? openHat(t0 + k * S16) : hat(t0 + k * S16, k % 2 ? 0.022 : 0.032));
        if (b === 1) out.push(crash(t0, 0.09));
        if (b === 3 || b === 5) out.push(...roll(t0 + 3.5 * BEAT, 0.5, 0.06, 0.12), tom(t0 + 3.5 * BEAT, 165), tom(t0 + 3.75 * BEAT, 123));
        if (b === BARS - 3) {                                                // the roll, the toms and the sweep into home
            out.push(...roll(t0 + 2 * BEAT, 1, 0.05, 0.15));
            [196, 165, 131, 98].forEach((f, i) => out.push(tom(t0 + 3 * BEAT + i * S16, f)));
            out.push(riser(t0, BAR, 0.07));
        }
    } else if (b === BARS - 2) {
        // Home: a crash, a big drum, the bass root ringing, then a slow broken E major chord: sunlight.
        out.push(crash(t0, 0.13), kick(t0, 0.65), kick(t0 + S16, 0.3));
        out.push(note({ wave: 'triangle', from: hz(c.r), at: t0, dur: 2 * BAR, vol: 0.4, attack: 0.01, decay: 1.4 }));
        out.push(note({ wave: 'triangle', from: hz(c.r - 12), at: t0, dur: 2 * BAR, vol: 0.25, attack: 0.01, decay: 1.6 }));
        [64, 68, 71, 76, 80].forEach((m, i) => out.push(note({ wave: 'triangle', from: hz(m), at: t0 + 0.5 * BEAT + i * E8, dur: 3 * BEAT, vol: 0.07, decay: 2 })));
    }
    if (THEME[b]) {
        let at = t0;
        for (const [m, len] of THEME[b]) {
            if (m) lead(out, m, at, len * E8 * (home ? 0.9 : 1), intro);
            at += len * E8;
        }
    }
}

// Written only when run (tools/promo-video.mjs imports the timing above).
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    const DIR = `${WAV_DIR}/promo`;
    mkdirSync(DIR, { recursive: true });
    const file = `${DIR}/trailer.wav`;
    const bytes = wav(render(out, { length: LENGTH }));
    writeFileSync(file, bytes);
    console.log(file, `${(bytes.length / 1024).toFixed(0)} KB, ${LENGTH.toFixed(1)} s`);
}
