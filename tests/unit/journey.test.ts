import { describe, expect, it } from 'vitest';
import { journeyTotals, mapFeatherPoints, mapTreasures, routeFeatherPoints } from '../../src/core/journey';

const map = { layers: [{}, { objects: [
    { type: 'feather', properties: [{ name: 'value', value: 5 }] },
    { type: 'feather' },
    { type: 'treasure' },
    { type: 'hedgehog' }
] }] };
const route = { things: [{ type: 'feather', value: 10 }, { type: 'rock' }, { type: 'feather', value: 1 }] };

describe('the journey totals', () => {
    it('adds up the feathers and golden fish of every level', () => {
        expect(mapFeatherPoints(map, 'value')).toBe(6);
        expect(mapTreasures(map)).toBe(1);
        expect(routeFeatherPoints(route)).toBe(11);
        expect(journeyTotals([map, map], [route], 'value')).toEqual({ points: 23, treasures: 2 });
    });
});
