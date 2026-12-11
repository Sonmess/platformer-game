/**
 * Sections of a level, for talking about it while it is being tuned (dev tools, 2026-12-09): section A runs from the
 * level's start to its first checkpoint, B from that checkpoint to the next, and so on, so a level with five checkpoints
 * has sections A–F. They are the same stretches `route.spec.ts` plays one by one. A place is named `L<level>-<section>`
 * plus a column, e.g. "L1-C st. 152". Positions are level px on a platform level (checkpoint x), or the distance along
 * the river / tunnel (buoy / checkpoint z). Pure: no Phaser.
 */

const FIRST = 'A'.charCodeAt(0);

/** 0 → 'A', 1 → 'B', … */
export function sectionLetter (index: number): string
{
    return String.fromCharCode(FIRST + index);
}

/** "L3-B" */
export function sectionLabel (level: number, index: number): string
{
    return `L${level}-${sectionLetter(index)}`;
}

/** The section at `at`: how many section starts (checkpoint positions, any order) lie at or before it. */
export function sectionIndex (starts: readonly number[], at: number): number
{
    return starts.filter(s => s <= at).length;
}

/** A section's letter from a URL ("?at=C", "c"): its index, or null when it is not a single letter. */
export function parseSection (text: string | null | undefined): number | null
{
    const t = (text ?? '').trim().toUpperCase();
    if (!/^[A-Z]$/.test(t)) return null;
    return t.charCodeAt(0) - FIRST;
}

/**
 * Where a section starts: null for A (the level's own start) or an index ≤ 0, else the checkpoint before it (sorted along
 * the level); past the last section, the last checkpoint.
 */
export function sectionStart<T> (starts: readonly T[], index: number, along: (s: T) => number): T | null
{
    if (index <= 0 || starts.length === 0) return null;
    const sorted = [...starts].sort((a, b) => along(a) - along(b));
    return sorted[Math.min(index, sorted.length) - 1];
}

/** The tile column or row a level px lies in. */
export function tileAt (px: number, tile: number): number
{
    return Math.floor(px / tile);
}
