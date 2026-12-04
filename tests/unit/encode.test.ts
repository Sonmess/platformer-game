import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AUDIO } from '../../src/config/constants';
import { QUALITY, TAIL_PAD, encodeWav, readWav } from '../../tools/encode.mjs';

// M11 step 1: the game's sounds as OGG + MP3 (tools/encode.mjs).

const RATE = 22050;

/** A 16-bit mono WAV of the given samples (as tools/synth.mjs writes it). */
function wav (samples: number[]): Buffer
{
    const data = Buffer.alloc(samples.length * 2);
    samples.forEach((s, i) => data.writeInt16LE(Math.round(s * 32767), i * 2));
    const head = Buffer.alloc(44);
    head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8);
    head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
    head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34);
    head.write('data', 36); head.writeUInt32LE(data.length, 40);
    return Buffer.concat([head, data]);
}

/** Samples in an Ogg Vorbis file: the granule position of its last page. */
function oggSamples (ogg: Buffer): number
{
    const last = ogg.lastIndexOf('OggS');
    return Number(ogg.readBigInt64LE(last + 6));
}

const tone = (count: number) => Array.from({ length: count }, (_, i) => 0.5 * Math.sign(Math.sin(2 * Math.PI * 440 * i / RATE)));

describe('encode', () => {
    it('reads back the WAV it is given', () => {
        const { rate, channels, samples } = readWav(wav([0, 0.5, -0.5, 0.25]));
        expect([rate, channels, samples.length]).toEqual([RATE, 1, 4]);
        expect(samples[1]).toBeCloseTo(0.5, 3);
        expect(samples[2]).toBeCloseTo(-0.5, 3);
    });

    it('a sound keeps all its samples in the OGG (the tail is padded so Vorbis cannot drop it)', async () => {
        const length = 10143;                                   // the bat's squeak: without the pad it lost 256 samples
        const { ogg, mp3 } = await encodeWav(wav(tone(length)), QUALITY.sfx, TAIL_PAD.sfx);
        expect(ogg.toString('ascii', 0, 4)).toBe('OggS');
        expect(oggSamples(ogg)).toBeGreaterThanOrEqual(length);
        expect(oggSamples(ogg)).toBeLessThanOrEqual(length + TAIL_PAD.sfx);
        expect(mp3.length).toBeGreaterThan(0);
    });

    it('a music loop comes out exactly as long as it went in (no silence at the seam)', async () => {
        const length = RATE * 3 + 123;
        const { ogg } = await encodeWav(wav(tone(length)), QUALITY.music, TAIL_PAD.music);
        expect(oggSamples(ogg)).toBe(length);
    });

    it('every sound and music track of the game has its .ogg and .mp3', () => {
        const tracks = (Object.values(AUDIO) as unknown[]).filter((v): v is { url: string } => typeof v === 'object' && v !== null && 'url' in v);
        const urls = [...Object.values(AUDIO.SFX).map(s => s.url), ...tracks.map(t => t.url)];
        expect(urls.length).toBeGreaterThan(40);
        for (const url of urls) {
            const base = `public/${url.replace(/\.\w+$/, '')}`;
            expect(existsSync(`${base}.ogg`), `${base}.ogg`).toBe(true);
            expect(existsSync(`${base}.mp3`), `${base}.mp3`).toBe(true);
        }
    });
});
