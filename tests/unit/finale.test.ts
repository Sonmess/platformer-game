import { describe, expect, it } from 'vitest';
import { CHASE } from '../../src/config/constants';
import { ChaseFinale, hopDistance } from '../../src/core/finale';
import { Hop } from '../../src/core/river';

// The end of the bear's run (M13 step 10): the chasm the last leap always clears, the bear stopping at its edge with a
// roar, the cat running out of the cave mouth, then the results.

const F = CHASE.FINALE, END = 2400, DT = 1000 / 60;
const HOP = hopDistance(CHASE.HOP, CHASE.SPEED);

/** Runs the end at full speed with a real hop; `pressAt` = where (relative to the edge) the jump key goes down. */
function run (startRel: number, pressAt: number | null, speed: number = CHASE.SPEED)
{
    const fin = new ChaseFinale(END, F, hopDistance(CHASE.HOP, speed)), hop = new Hop(CHASE.HOP);
    let z = END + startRel, pressed = false, takeoff: number | null = null, landing: number | null = null, roarAt: number | null = null, outAt: number | null = null;
    let frames = 0, inChasmOnFloor = false;
    while (fin.phase !== 'done' && frames++ < 2000) {
        const press = pressAt !== null && !pressed && z - END >= pressAt;
        if (press) pressed = true;
        const r = fin.update(DT, z, hop.airborne, press, z - CHASE.BEAR.GAP_PX);
        if (r.jump && hop.start()) takeoff = z;
        if (hop.step(DT / 1000)) landing = z;
        if (r.roar) roarAt = z;
        if (r.out) outAt = z;
        if (!hop.airborne && z > END && z < fin.chasmTo) inChasmOnFloor = true;
        z = Math.min(fin.outZ, z + speed * DT / 1000);
    }
    return { fin, takeoff, landing, roarAt, outAt, frames, inChasmOnFloor };
}

describe('the end of the run', () => {
    it('a hop carries the cat farther than the chasm is long, so the last leap can clear it', () => {
        expect(HOP).toBeCloseTo((0.28 + Math.sqrt(2 * 24 / (2 * 24 / 0.28 ** 2 * 1.5))) * CHASE.SPEED);
        expect(F.CHASM_PX).toBeGreaterThan(CHASE.CRACK.DEPTH);                 // wider than a crack
        expect(HOP - F.TAKEOFF_PX).toBeGreaterThan(F.CHASM_PX + F.LAND_MARGIN_PX);
    });

    it('lays out the chasm, the lip, the mouth; the eye stops before the mouth, the bear before the edge', () => {
        const fin = new ChaseFinale(END, F, HOP);
        expect(fin.chasmTo).toBe(END + F.CHASM_PX);
        expect(fin.mouthZ).toBe(fin.chasmTo + F.LIP_PX);
        expect(fin.eyeStop).toBe(fin.mouthZ - F.EYE_STOP_PX);
        expect(fin.bearStop).toBeLessThan(END);
        expect(fin.bearAt(END + 50)).toBe(fin.bearStop);
        expect(fin.bearAt(END - 300)).toBe(END - 300);
    });

    it('without a key the cat jumps by itself at the edge, clears the chasm, runs out; the bear roars at the edge; then the results', () => {
        const r = run(-300, null);
        expect(r.fin.leap).toBe('auto');
        expect(r.takeoff!).toBeGreaterThanOrEqual(END - F.TAKEOFF_PX);
        expect(r.takeoff!).toBeLessThan(END);
        expect(r.landing!).toBeGreaterThanOrEqual(r.fin.chasmTo + F.LAND_MARGIN_PX);
        expect(r.inChasmOnFloor).toBe(false);
        expect(r.roarAt).not.toBeNull();
        expect(r.fin.roared).toBe(true);
        expect(r.outAt!).toBeGreaterThanOrEqual(r.fin.outZ - 1);
        expect(r.fin.phase).toBe('done');
    });

    it('a jump at any moment of the approach never comes down in the chasm (too early, it waits until it clears it)', () => {
        for (let at = -HOP - 20; at < 0; at += 3) {
            const r = run(-300, at);
            expect(r.inChasmOnFloor, `jump pressed ${at} px before the edge`).toBe(false);
            expect(r.fin.phase).toBe('done');
            if (at >= r.fin.earliestLeap - END && at < -F.TAKEOFF_PX) {
                expect(r.fin.leap).toBe('own');
                expect(r.takeoff!).toBeCloseTo(END + at, -1);
            }
            if (at >= -HOP && at < r.fin.earliestLeap - END) {
                expect(r.fin.leap).toBe('own');                      // held, then it leaps as soon as it clears
                expect(r.takeoff!).toBeGreaterThanOrEqual(r.fin.earliestLeap);
            }
        }
    });

    it('at the speed of the run\'s end (M13 step 12: CHASE.DESCENT.FAST) the last leap clears the chasm too, own or by itself', () => {
        const speed = CHASE.DESCENT.FAST, hopPx = hopDistance(CHASE.HOP, speed);
        expect(hopPx - F.TAKEOFF_PX).toBeGreaterThan(F.CHASM_PX + F.LAND_MARGIN_PX);
        for (const at of [null, -hopPx, -hopPx / 2, -20]) {
            const r = run(-400, at, speed);
            expect(r.inChasmOnFloor, `jump pressed at ${at}`).toBe(false);
            expect(r.fin.phase).toBe('done');
        }
    });

    it('before the last stretch a jump is an ordinary jump, and nothing of the end happens', () => {
        const fin = new ChaseFinale(END, F, HOP);
        const r = fin.update(DT, END - 500, false, true, END - 600);
        expect(r).toEqual({ jump: 'own', roar: false, out: false, done: false });
        expect(fin.phase).toBe('run');
        expect(fin.update(DT, END - 500, false, false, END - 600).jump).toBeNull();
        // The last stretch (no stumbles, no crashes) counts from where the cat is, even before the next frame's update.
        expect(fin.ending(END - 500)).toBe(false);
        expect(fin.ending(fin.approachFrom)).toBe(true);
    });

    it('the results come HOLD_MS after the cat is out of sight', () => {
        const fin = new ChaseFinale(END, F, HOP);
        fin.update(DT, END - 2, false, false, END - 100);                   // leaps by itself
        fin.update(DT, END + 60, true, false, END - 40);
        fin.update(DT, END + 90, false, false, END);                       // landed
        expect(fin.phase).toBe('escape');
        expect(fin.update(DT, fin.outZ, false, false, END).out).toBe(true);
        let t = DT, done = false;
        while (!done && t < F.HOLD_MS * 2) { done = fin.update(DT, fin.outZ, false, false, END).done; t += DT; }
        expect(done).toBe(true);
        expect(t).toBeGreaterThanOrEqual(F.HOLD_MS);
        expect(t).toBeLessThan(F.HOLD_MS + 2 * DT);
    });
});
