// WAV → OGG (Vorbis) + MP3 for the game (M11, ADR 0017). The music and sound scripts render WAV into tools/out/
// (not in git, never deployed); this turns each one into the two files the game loads, next to each other in
// public/assets/own/<group>/. Run alone: `node tools/encode.mjs` (encodes everything in tools/out/), or it is called by
// `node tools/music.mjs` and `node tools/sfx.mjs` after they render.
// Encoder: wasm-media-encoders (MIT; LAME and libvorbis compiled to WebAssembly), a dev dependency only.
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createMp3Encoder, createOggEncoder } from 'wasm-media-encoders';

export const WAV_DIR = 'tools/out';
export const PUBLIC_DIR = 'public/assets/own';
export const GROUPS = ['music', 'sfx'];

/** Quality per group (8-bit synth, 22 050 Hz mono). Vorbis: -1..10, higher is better; MP3: constant bit rate in kbit/s
 *  (22 050 Hz is MPEG-2: 8, 16, 24, 32, 40, 48, 64, 80, 96, 112, 128, 144, 160). One step higher than the smallest that
 *  sounded fine costs little: q2/48 → q4/64 is ~135 → 185 kB (ogg) for the 30 s forest loop, against 1.3 MB of WAV. */
export const QUALITY = {
    music: { ogg: 4, mp3: 64 },
    sfx: { ogg: 4, mp3: 64 }
};

/** Silence added after a sound before encoding: Vorbis drops up to 256 samples of the last, unfinished block, which would
 *  cut a sound's tail. Music loops get none (their lengths come out exact, and silence would be heard at the seam). */
export const TAIL_PAD = { music: 0, sfx: 1024 };

/** MP3 cannot loop by itself: LAME's decoded output starts with `MP3_DELAY` samples of encoder + decoder delay (1105 at
 *  22 050 Hz, measured in Chromium) and ends with padding up to a whole frame. So a loop goes into the MP3 with
 *  `MP3_WRAP` samples of itself around it (its end before its start, its start after its end: the codec sees what really
 *  surrounds the seam), and the game cuts out the exact loop after decoding (src/core/audioTrim.ts) using the window
 *  written to `TRIM_FILE`. OGG needs none of this: Vorbis gives back exactly the samples it got. */
export const MP3_DELAY = 1105;
export const MP3_WRAP = { music: 2048, sfx: 0 };
export const TRIM_FILE = 'src/config/audio-trim.json';

/** A 16-bit PCM WAV (as tools/synth.mjs writes it) → its sample rate, channel count and samples (-1..1, first channel). */
export function readWav (bytes)
{
    const buf = Buffer.from(bytes);
    if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') throw new Error('not a WAV file');
    let at = 12, rate = 0, channels = 0, bits = 0, data = null;
    while (at + 8 <= buf.length) {
        const id = buf.toString('ascii', at, at + 4), size = buf.readUInt32LE(at + 4);
        if (id === 'fmt ') { channels = buf.readUInt16LE(at + 10); rate = buf.readUInt32LE(at + 12); bits = buf.readUInt16LE(at + 22); }
        if (id === 'data') data = buf.subarray(at + 8, at + 8 + size);
        at += 8 + size + (size % 2);
    }
    if (!data || bits !== 16) throw new Error('only 16-bit PCM WAV is supported');
    const count = data.length / 2 / channels, samples = new Float32Array(count);
    for (let i = 0; i < count; i++) samples[i] = data.readInt16LE(i * 2 * channels) / 32768;
    return { rate, channels, samples };
}

/** Runs one encoder over the samples and returns the whole file. */
function run (encoder, options, samples)
{
    encoder.configure(options);
    const parts = [Buffer.from(encoder.encode([samples]))];     // the encoder owns what it returns: copy it
    parts.push(Buffer.from(encoder.finalize()));
    return Buffer.concat(parts);
}

let encoders = null;
async function getEncoders ()
{
    encoders ??= { ogg: await createOggEncoder(), mp3: await createMp3Encoder() };
    return encoders;
}

/** Ogg stream serial number: random by default, which would change every file on each run (noise in git). */
const OGG_SERIAL = 1;

/** One WAV → { ogg, mp3 } buffers and `window`: where the sound sits in the MP3's samples once the decoder's delay is
 *  gone (`preroll` samples before it, `samples` long, `postroll` after it, padding not counted). `wrap` = samples of
 *  the loop's own end / start put around it in the MP3 (0 for sounds that do not loop). */
export async function encodeWav (bytes, quality, pad = 0, wrap = 0)
{
    const { rate, samples: raw } = readWav(bytes);
    const n = raw.length, w = Math.min(wrap, n);
    const padded = new Float32Array(n + pad);
    padded.set(raw);
    const looped = new Float32Array(w + n + w + pad);
    looped.set(raw.subarray(n - w), 0);
    looped.set(raw, w);
    looped.set(raw.subarray(0, w), w + n);
    const { ogg, mp3 } = await getEncoders();
    return {
        ogg: run(ogg, { sampleRate: rate, channels: 1, vbrQuality: quality.ogg, oggSerialNo: OGG_SERIAL }, padded),
        mp3: run(mp3, { sampleRate: rate, channels: 1, bitrate: quality.mp3, outputSampleRate: rate }, looped),
        window: { samples: n, preroll: w, postroll: w + pad }
    };
}

/** Writes the MP3 windows of a group into TRIM_FILE (keyed by the url used in AUDIO, e.g. 'assets/own/sfx/jump'),
 *  keeping the other group's entries; sorted, so a run that changes nothing leaves the file as it was. */
function saveWindows (group, windows, rate)
{
    const old = existsSync(TRIM_FILE) ? JSON.parse(readFileSync(TRIM_FILE, 'utf8')) : { files: {} };
    const files = Object.fromEntries(Object.entries(old.files).filter(([k]) => !k.startsWith(`assets/own/${group}/`)));
    for (const [name, win] of Object.entries(windows)) files[`assets/own/${group}/${name}`] = win;
    const sorted = Object.fromEntries(Object.keys(files).sort().map(k => [k, files[k]]));
    const json = { comment: 'Generated by tools/encode.mjs: where each sound sits in its decoded MP3 (see src/core/audioTrim.ts).', rate, mp3Delay: MP3_DELAY, files: sorted };
    writeFileSync(TRIM_FILE, `${JSON.stringify(json, null, 2)}\n`);
}

/** Encodes every WAV of a group (tools/out/<group>/) into public/assets/own/<group>/<name>.ogg and .mp3. */
export async function encodeGroup (group, log = console.log)
{
    const from = join(WAV_DIR, group), to = join(PUBLIC_DIR, group);
    if (!existsSync(from)) return [];
    mkdirSync(to, { recursive: true });
    const done = [], windows = {};
    let rate = 0;
    for (const file of readdirSync(from).filter(f => f.endsWith('.wav')).sort()) {
        const wav = readFileSync(join(from, file));
        const { ogg, mp3, window } = await encodeWav(wav, QUALITY[group], TAIL_PAD[group], MP3_WRAP[group]);
        const name = basename(file, '.wav');
        windows[name] = window;
        rate = readWav(wav).rate;
        writeFileSync(join(to, `${name}.ogg`), ogg);
        writeFileSync(join(to, `${name}.mp3`), mp3);
        log(`${group}/${name}: wav ${kb(wav.length)} → ogg ${kb(ogg.length)}, mp3 ${kb(mp3.length)}`);
        done.push({ name, wav: wav.length, ogg: ogg.length, mp3: mp3.length });
    }
    if (done.length) saveWindows(group, windows, rate);
    return done;
}

const kb = n => `${(n / 1024).toFixed(0)} kB`;

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    for (const group of GROUPS) {
        const done = await encodeGroup(group);
        const sum = key => done.reduce((s, d) => s + d[key], 0);
        if (done.length) console.log(`${group}: ${done.length} files, wav ${kb(sum('wav'))} → ogg ${kb(sum('ogg'))}, mp3 ${kb(sum('mp3'))}`);
    }
}
