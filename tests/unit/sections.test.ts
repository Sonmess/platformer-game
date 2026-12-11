import { describe, expect, it } from 'vitest';
import { parseSection, sectionIndex, sectionLabel, sectionLetter, sectionStart, tileAt } from '../../src/core/sections';

describe('level sections (dev tools)', () => {
    it('letters and labels: A, B, … and L<level>-<letter>', () => {
        expect(sectionLetter(0)).toBe('A');
        expect(sectionLetter(5)).toBe('F');
        expect(sectionLabel(3, 1)).toBe('L3-B');
    });

    it('a place is in the section of the last checkpoint at or before it (A before the first)', () => {
        const starts = [900, 400, 1500];        // any order
        expect(sectionIndex(starts, 0)).toBe(0);
        expect(sectionIndex(starts, 399)).toBe(0);
        expect(sectionIndex(starts, 400)).toBe(1);
        expect(sectionIndex(starts, 1000)).toBe(2);
        expect(sectionIndex(starts, 9999)).toBe(3);
        expect(sectionIndex([], 500)).toBe(0);
    });

    it('?at= takes a single letter, either case; anything else is null', () => {
        expect(parseSection('A')).toBe(0);
        expect(parseSection('c')).toBe(2);
        expect(parseSection(' D ')).toBe(3);
        expect(parseSection('3')).toBeNull();
        expect(parseSection('AB')).toBeNull();
        expect(parseSection('')).toBeNull();
        expect(parseSection(null)).toBeNull();
    });

    it('a section starts at the checkpoint before it (sorted along the level); A and past the end are clamped', () => {
        const cps = [{ x: 900 }, { x: 400 }, { x: 1500 }];
        const along = (c: { x: number }) => c.x;
        expect(sectionStart(cps, 0, along)).toBeNull();
        expect(sectionStart(cps, -1, along)).toBeNull();
        expect(sectionStart(cps, 1, along)).toEqual({ x: 400 });
        expect(sectionStart(cps, 2, along)).toEqual({ x: 900 });
        expect(sectionStart(cps, 3, along)).toEqual({ x: 1500 });
        expect(sectionStart(cps, 10, along)).toEqual({ x: 1500 });
        expect(sectionStart([], 2, along)).toBeNull();
    });

    it('tile column / row of a level px', () => {
        expect(tileAt(0, 16)).toBe(0);
        expect(tileAt(15.9, 16)).toBe(0);
        expect(tileAt(16, 16)).toBe(1);
        expect(tileAt(2440, 16)).toBe(152);
    });
});
