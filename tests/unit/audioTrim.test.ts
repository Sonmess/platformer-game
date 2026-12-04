import { describe, expect, it } from 'vitest';
import { AUDIO } from '../../src/config/constants';
import trim from '../../src/config/audio-trim.json';
import { chosenFormat, mp3Start, type Mp3Window } from '../../src/core/audioTrim';

// M11 step 3: cutting the exact sound out of a decoded MP3.

const DELAY = 1105, TOL = AUDIO.TRIM_TOLERANCE_SAMPLES;
const loop: Mp3Window = { samples: 661500, preroll: 2048, postroll: 2048 };
const sound: Mp3Window = { samples: 10143, preroll: 0, postroll: 1024 };

describe('mp3Start', () => {
    it('a decoder that keeps LAME\'s delay: the sound starts after the delay and the wrap', () => {
        const padding = 300;                                    // up to a whole frame of padding at the end
        expect(mp3Start(DELAY + 2048 + 661500 + 2048 + padding, loop, DELAY, TOL)).toBe(DELAY + 2048);
        expect(mp3Start(DELAY + 10143 + 1024 + 500, sound, DELAY, TOL)).toBe(DELAY);
    });

    it('a decoder that already dropped the delay and padding: the sound starts after the wrap only', () => {
        expect(mp3Start(2048 + 661500 + 2048, loop, DELAY, TOL)).toBe(2048);
        expect(mp3Start(2048 + 661500 + 2048 - 10, loop, DELAY, TOL)).toBe(2048);
        expect(mp3Start(10143 + 1024, sound, DELAY, TOL)).toBe(0);
    });

    it('a length that fits neither case leaves the buffer alone', () => {
        expect(mp3Start(661500, loop, DELAY, TOL)).toBeNull();
        expect(mp3Start(2048 + 661500 + 2048 + 500, loop, DELAY, TOL)).toBeNull();
    });
});

describe('chosenFormat', () => {
    it('is the first format the device plays', () => {
        expect(chosenFormat(['ogg', 'mp3'], () => true)).toBe('ogg');
        expect(chosenFormat(['ogg', 'mp3'], f => f === 'mp3')).toBe('mp3');
        expect(chosenFormat(['ogg', 'mp3'], () => false)).toBeNull();
    });
});

describe('audio-trim.json', () => {
    it('has a window for every sound and music track of the game; loops are wrapped, sounds are not', () => {
        const files = trim.files as Record<string, Mp3Window>;
        const tracks = (Object.values(AUDIO) as unknown[]).filter((v): v is { url: string } => typeof v === 'object' && v !== null && 'url' in v);
        for (const { url } of Object.values(AUDIO.SFX)) expect(files[url]?.preroll, url).toBe(0);
        for (const { url } of tracks) expect(files[url]?.preroll, url).toBeGreaterThan(0);
        expect(trim.mp3Delay).toBe(DELAY);
    });
});
