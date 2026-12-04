/**
 * Where a sound sits in its decoded MP3 (M11 step 3). LAME's output starts with the encoder + decoder delay and ends with
 * padding; tools/encode.mjs also wraps a music loop in a bit of itself (its end before, its start after), so the codec
 * sees what really surrounds the seam. After decoding, the game cuts the exact sound out — or a loop would have a gap.
 * Some decoders (e.g. ones that read LAME's gapless header) already drop the delay and padding themselves, so the start
 * is decided from the decoded length. Pure, unit-tested.
 */

/** As written by tools/encode.mjs into src/config/audio-trim.json. */
export interface Mp3Window
{
    samples: number;        // the sound itself
    preroll: number;        // samples of the loop's own end before it
    postroll: number;       // samples after it (the loop's start, or silence after a sound)
}

/**
 * The first sample of the sound in a decoded MP3 of `decodedLength` samples, or null when the length fits neither case
 * (then the buffer is left as it is). Decoder kept its delay: at least `delay + preroll + samples + postroll` long.
 * Decoder dropped it: `preroll + samples + postroll` long, give or take `tolerance`.
 */
export function mp3Start (decodedLength: number, win: Mp3Window, delay: number, tolerance: number): number | null
{
    const exact = win.preroll + win.samples + win.postroll;
    if (Math.abs(decodedLength - exact) <= tolerance) return win.preroll;
    if (decodedLength >= delay + exact) return delay + win.preroll;
    return null;
}

/** The format Phaser will load: the first of `formats` the device plays (null: none). */
export function chosenFormat (formats: readonly string[], plays: (format: string) => boolean): string | null
{
    return formats.find(plays) ?? null;
}
