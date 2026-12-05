import { describe, expect, it } from 'vitest';
import { OwlChase } from '../../src/core/owlChase';

const timing = { wakeMs: 300, hootMs: 600, diveMs: 650, brakeMs: 450, leaveMs: 1000, dipPx: 30, brakeBackPx: 10 };
const perch = { x: 100, y: 96 }, brake = { x: 200, y: 214 }, away = { x: -150, y: -80 };
const owl = () => new OwlChase(perch, brake, away, timing);

/** Runs the owl `ms` in 10 ms frames; the phases it entered, in order. */
function run (o: OwlChase, ms: number): string[]
{
    const seen: string[] = [];
    for (let t = 0; t < ms; t += 10) { const p = o.update(10); if (p) seen.push(p); }
    return seen;
}

describe('OwlChase (the owl at the end of level 1)', () => {
    it('sleeps on its branch until woken: the eyes open, it hoots, then sits awake', () => {
        const o = owl();
        expect(run(o, 5000)).toEqual([]);
        expect(o).toMatchObject({ phase: 'asleep', frame: 'sleep', x: perch.x, y: perch.y });
        o.wake();
        expect(o.frame).toBe('sit');
        expect(run(o, 2000)).toEqual(['hooting', 'awake']);
        expect(o).toMatchObject({ phase: 'awake', x: perch.x, y: perch.y });
    });

    it('dives down below the brake point and levels out at it, brakes ruffled, then leaves and is gone', () => {
        const o = owl();
        o.wake();
        run(o, 400);
        o.dive();
        expect(o).toMatchObject({ phase: 'diving', frame: 'fly', facing: 1 });
        let lowest = 0;
        for (let t = 0; t < timing.diveMs - 10; t += 10) { o.update(10); lowest = Math.max(lowest, o.y); expect(o.x).toBeLessThanOrEqual(brake.x + 0.01); }
        expect(lowest).toBeGreaterThan(perch.y + 50);
        run(o, 20);
        expect(o).toMatchObject({ phase: 'braking', frame: 'scared' });
        expect(Math.abs(o.x - brake.x)).toBeLessThan(2);
        expect(Math.abs(o.y - brake.y)).toBeLessThan(2);
        expect(run(o, timing.brakeMs)).toEqual(['leaving']);
        expect(o).toMatchObject({ frame: 'fly', facing: -1 });
        expect(run(o, timing.leaveMs + 20)).toEqual(['gone']);
        expect(o).toMatchObject({ x: away.x, y: away.y });
        expect(run(o, 1000)).toEqual([]);
    });

    it('a dive cue wakes it at once; waking twice or diving again does nothing; a skip makes it vanish', () => {
        const o = owl();
        o.dive();
        expect(o.phase).toBe('diving');
        o.wake();
        o.dive();
        run(o, 100);
        expect(o.phase).toBe('diving');
        o.vanish();
        expect(o.phase).toBe('gone');
        o.wake();
        o.dive();
        expect(o.phase).toBe('gone');
    });
});
