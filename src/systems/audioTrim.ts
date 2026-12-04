import Phaser from 'phaser';
import { AUDIO } from '../config/constants';
import trim from '../config/audio-trim.json';
import { chosenFormat, mp3Start, type Mp3Window } from '../core/audioTrim';

/** The audio format Phaser loaded (set by Preload), how many MP3 buffers were trimmed, and the music tracks loaded in the
 *  background, in the order they arrived (the test API reports them). */
export const audioLoad = { format: null as string | null, trimmed: 0, background: [] as string[] };

/** The formats to offer the loader. Dev only: "?audio=mp3" (or "ogg") loads just that one, so a browser that plays OGG
 *  can still check the MP3 path (M11 step 3). */
export function audioFormats (): readonly string[]
{
    const only = import.meta.env.DEV ? new URLSearchParams(location.search).get('audio') : null;
    return only && (AUDIO.FORMATS as readonly string[]).includes(only) ? [only] : AUDIO.FORMATS;
}

/** Remembers which format the device will get (before loading). */
export function chooseFormat (game: Phaser.Game, formats: readonly string[]): void
{
    const device = game.device.audio as unknown as Record<string, boolean>;
    audioLoad.format = chosenFormat(formats, f => device[f] === true);
}

/** After loading, when the sounds are MP3: replaces each decoded buffer by the exact sound (see src/core/audioTrim.ts). */
export function trimMp3Buffers (game: Phaser.Game, sounds: readonly { key: string; url: string }[]): void
{
    if (audioLoad.format !== 'mp3') return;
    const windows = trim.files as Record<string, Mp3Window>;
    for (const { key, url } of sounds) {
        const win = windows[url], buf = game.cache.audio.get(key) as AudioBuffer | undefined;
        if (!win || !(buf instanceof AudioBuffer)) continue;
        // The browser decodes at its own rate (often 48 kHz): the window is in the file's samples, so scale it.
        const scale = buf.sampleRate / trim.rate;
        const start = mp3Start(buf.length / scale, win, trim.mp3Delay, AUDIO.TRIM_TOLERANCE_SAMPLES);
        if (start === null) continue;
        const from = Math.round(start * scale), length = Math.round(win.samples * scale);
        const cut = new AudioBuffer({ length, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate });
        for (let c = 0; c < buf.numberOfChannels; c++) cut.copyToChannel(buf.getChannelData(c).subarray(from, from + length), c);
        game.cache.audio.remove(key);
        game.cache.audio.add(key, cut);
        audioLoad.trimmed++;
    }
}
