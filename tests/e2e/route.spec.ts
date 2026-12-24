import { test, expect, type Page } from '@playwright/test';
import { AUDIO, CHASE, CLAW, LEVELS, PLAYER, RESULTS, TILE, levelOf } from '../../src/config/constants';
import { travelS } from '../../src/core/descent';
import { skipEpilogue, skipOpening, skipStory } from './flow';
import { CROWS, PLATFORMS, SLED_ANIMAL_LEAD, SNAKES, TRUNKS, VINES, landmarks, snakeIndex } from './landmarks';
import { fightOwl, installOwlBot } from './owlBot';

// The whole of src/levels/level1.json played through section by section, like a player: hold right, jump at the
// edges, meow at enemies in reach, claw snakes in the calm between their sprays, climb trunks and vines for the
// feathers, wait for platforms and crows. Each test starts at the section's checkpoint (the first at the start) and
// must reach the next one without dying.

// The bot reacts once per frame it is given: under the full suite's load (3 workers and whatever else the computer does)
// a long section now and then loses a dodge by a frame (2026-12-22: about one of 63 per run, a different one each time).
// One retry: a section the level really broke fails twice; one passing on the retry is reported as flaky.
test.describe.configure({ retries: 1 });

const feet = (row: number) => row * TILE - PLAYER.HEIGHT / 2;     // centre y of the cat standing on `row`
const at = (col: number) => col * TILE + TILE / 2;
const H1 = PLATFORMS.findIndex(p => !p.vertical);                   // sideways over the wide pit
const V1 = PLATFORMS.findIndex(p => p.vertical);                    // up to the ledge
const BRIDGE_CROW = CROWS.findIndex(c => !c.vertical && c.x >= 210 * TILE && c.x < 230 * TILE);   // over the two planks (cols 218-225)
const FINALE_CROW = CROWS.findIndex(c => c.vertical);

declare global {
    interface Window {
        __bot: {
            until (pred: string, timeoutMs?: number): Promise<void>;
            runRight (toX: number, opts?: { jumps?: number[]; jumpMs?: number; meow?: boolean; careful?: boolean; timeoutMs?: number }): Promise<void>;
            jumpRight (releaseAtX: number, jumpMs?: number, meow?: boolean): Promise<void>;
            clawSnake (index: number): Promise<void>;
            sail (toZ: number, timeoutMs?: number): Promise<void>;
            run (toZ: number, timeoutMs?: number): Promise<void>;
            ride (toX: number, opts?: { fork?: [number, number]; lead?: Record<string, number>; meow?: boolean; hearPx?: number; pushSpeed?: number; timeoutMs?: number }): Promise<void>;
            guard (on: boolean): void;
            guarding: boolean;
        };
    }
}

/** A tiny scripted player living in the page; conditions are expressions over `s` (the game state). */
function installBot ()
{
    const g = () => window.__game!;
    const died = (deaths: number) => g().getState().deaths !== deaths;
    window.__bot = {
        guarding: false,
        /** The hill (M15): while on, meows at every owl's warning or lock (it gives up and keeps away a while), alongside the other moves. */
        guard (on)
        {
            if (on === this.guarding) return;
            this.guarding = on;
            if (!on) return;
            void (async () => {
                while (this.guarding) {
                    const s = g().getState(), o = s.owlStrike;
                    if (o && (o.phase === 'warning' || o.phase === 'locked') && !o.scared && s.meow.cooldownMs === 0) g().press(['meow'], 50);
                    await g().wait(16);
                }
            })();
        },
        async until (pred, timeoutMs = 20000)
        {
            const test = new Function('s', `return (${pred});`) as (s: ReturnType<NonNullable<typeof window.__game>["getState"]>) => boolean;
            for (let t = 0; !test(g().getState()); t += 16) {
                if (t > timeoutMs) throw new Error(`bot: timed out waiting for ${pred}`);
                await g().wait(16);
            }
        },
        async runRight (toX, { jumps = [], jumpMs = 250, meow = false, careful = false, timeoutMs = 20000 } = {})
        {
            const start = g().getState().deaths;
            const pending = [...jumps].sort((a, b) => a - b);
            g().hold(['right']);
            try {
                for (let t = 0; ; t += 16) {
                    const s = g().getState();
                    if (died(start)) throw new Error(`bot: died near x=${Math.round(s.player!.x / 16)} tiles`);
                    if (s.player!.x >= toX) return;
                    if (t > timeoutMs) throw new Error(`bot: runRight timed out at x=${(s.player!.x / 16).toFixed(1)}, y=${(s.player!.y / 16).toFixed(1)} tiles`);
                    while (pending.length && s.player!.x >= pending[0]) {
                        pending.shift();
                        g().press(['jump'], jumpMs);
                    }
                    const ahead = (e: { x: number; y: number }, from: number, to: number) =>
                        e.x - s.player!.x > from && e.x - s.player!.x < to && Math.abs(e.y - s.player!.y) < 24;
                    const threat = s.enemies.some(e => e.harmful && ahead(e, -8, 3.5 * 16));
                    // Bats lead a running cat (2026-12-12) and come from above: meow at one swooping close (heard all around).
                    const bat = s.enemies.some(e => e.kind === 'bat' && e.harmful && e.phase === 'swooping' && Math.hypot(e.x - s.player!.x, e.y - s.player!.y) < 56);
                    if (meow && (threat || bat) && s.meow.cooldownMs === 0) g().press(['meow'], 50);
                    // A bat waking or swooping near while the meow recharges: stop (it aims where a running cat would be) until it
                    // has flown back.
                    // Meanwhile a hedgehog walking up is backed away from (standing still, it would walk into the cat).
                    const dodge = () => {
                        const st = g().getState(), x = st.player!.x;
                        const near = st.enemies.some(e => e.kind !== 'bat' && e.harmful && !e.scared && !e.gone && e.x - x > -8 && e.x - x < 44);
                        if (near) g().hold(['left']); else g().release(['left']);
                    };
                    const awake = (e: typeof s.enemies[number]) => e.kind === 'bat' && !e.gone && !e.scared && (e.phase === 'waking' || e.phase === 'swooping') && Math.abs(e.x - g().getState().player!.x) < 80;
                    if (meow && s.meow.cooldownMs > 0 && s.enemies.some(awake) && s.player!.onGround) {
                        g().release(['right']);
                        while (g().getState().enemies.some(awake) && g().getState().meow.cooldownMs > 0) {
                            if (died(start)) throw new Error(`bot: died braking for a bat near x=${Math.round(g().getState().player!.x / 16)} tiles`);
                            dodge();
                            await g().wait(16);
                        }
                        g().release(['left']);
                        g().hold(['right']);
                        continue;
                    }
                    // …and with the meow still recharging, wait short of a sleeping bat ahead (out of its reach) until it is ready.
                    if (meow && s.meow.cooldownMs > 0 && s.enemies.some(e => e.kind === 'bat' && !e.gone && e.phase === 'hanging' && e.x - s.player!.x > 40 && e.x - s.player!.x < 60)) {
                        g().release(['right']);
                        while (g().getState().meow.cooldownMs > 0) {
                            if (died(start)) throw new Error(`bot: died waiting for the meow near x=${Math.round(g().getState().player!.x / 16)} tiles`);
                            dodge();
                            await g().wait(16);
                        }
                        g().release(['left']);
                        g().hold(['right']);
                    }
                    if (careful) {
                        // Like a careful player with several enemies in a row: claw away the scared ones in reach, and when an
                        // unscared one is close while the meow is still recharging, back off until it is ready again.
                        if (s.claw.cooldownMs === 0 && s.enemies.some(e => !e.gone && e.scared && ahead(e, -8, 28))) g().press(['claw'], 50);
                        if (s.meow.cooldownMs > 0 && s.enemies.some(e => e.harmful && ahead(e, -8, 2.5 * 16))) {
                            g().release(['right']);
                            g().hold(['left']);
                            while (g().getState().meow.cooldownMs > 0) {
                                if (died(start)) throw new Error(`bot: died waiting near x=${Math.round(g().getState().player!.x / 16)} tiles`);
                                await g().wait(16);
                            }
                            g().release(['left']);
                            g().hold(['right']);
                        }
                    }
                    await g().wait(16);
                }
            } finally {
                g().release(['right']);
            }
        },
        /** Jumps to the right, steering until the cat's x passes `releaseAtX`, then lands; with `meow` it meows at enemies close by. */
        async jumpRight (releaseAtX, jumpMs = 300, meow = false)
        {
            const meowAtThreats = () => {
                const s = g().getState();
                if (meow && s.meow.cooldownMs === 0 && s.enemies.some(e => e.harmful && Math.abs(e.x - s.player!.x) < 3 * 16 && Math.abs(e.y - s.player!.y) < 20)) g().press(['meow'], 50);
            };
            const start = g().getState().deaths;
            g().hold(['right']);
            g().press(['jump'], jumpMs);
            try {
                for (let t = 0; g().getState().player!.x < releaseAtX; t += 16) {
                    meowAtThreats();
                    if (died(start)) throw new Error(`bot: died during jumpRight (at ${(g().getState().player!.x / 16).toFixed(1)})`);
                    if (t > 3000) throw new Error(`bot: jumpRight never got there (at ${(g().getState().player!.x / 16).toFixed(1)},${(g().getState().player!.y / 16).toFixed(1)})`);
                    await g().wait(16);
                }
            } finally {
                g().release(['right']);
            }
            await g().wait(50);
            for (let t = 0; !g().getState().player!.onGround; t += 16) {
                meowAtThreats();
                if (died(start) || t > 3000) throw new Error(`bot: jumpRight did not land (at ${(g().getState().player!.x / 16).toFixed(1)},${(g().getState().player!.y / 16).toFixed(1)})`);
                await g().wait(16);
            }
            if (died(start)) throw new Error('bot: died during jumpRight');
        },
        /** Waits for a fresh calm between the snake's sprays, walks up to it and claws it away. */
        async clawSnake (index)
        {
            await this.until(`s.enemies[${index}].phase === 'spray'`);
            await this.until(`s.enemies[${index}].phase === 'calm'`);
            // Walk up to it, measuring the gap as it slithers closer, and swipe once it is within reach.
            g().hold(['right']);
            try {
                for (let t = 0; g().getState().enemies[index].x - g().getState().player!.x > 30 || !g().getState().player!.onGround; t += 16) {
                    if (t > 5000) throw new Error('bot: never reached the snake');
                    await g().wait(16);
                }
                g().press(['claw'], 50);
            } finally {
                g().release(['right']);
            }
            try { await this.until(`s.enemies[${index}].gone`, 2000); } catch { const e = g().getState().enemies[index]; throw new Error(`bot: claw missed the snake at ${(e.x / 16).toFixed(1)} (cat at ${(g().getState().player!.x / 16).toFixed(1)},${(g().getState().player!.y / 16).toFixed(1)}, phase ${e.phase})`); }
        },
        /**
         * The boat ride: sails until the boat is `toZ` along the river (or the level is done). Each step it picks the lane
         * across that is clearest of rocks, harmful beavers and whirlpool eyes ahead (nearer ones weigh more), steers to it,
         * hops logs in its lane and meows at beavers in reach.
         */
        async sail (toZ, timeoutMs = 60000)
        {
            const start = g().getState().deaths;
            const BOAT_W = 44, HALF = 140 - BOAT_W / 2;
            let held: 'left' | 'right' | null = null;
            const steer = (k: 'left' | 'right' | null) => {
                if (k === held) return;
                if (held) g().release([held]);
                if (k) g().hold([k]);
                held = k;
            };
            try {
                for (let t = 0; ; t += 16) {
                    const s = g().getState(), r = s.river;
                    if (s.deaths !== start) throw new Error(`bot: crashed at z=${Math.round(r?.z ?? -1)}, x=${Math.round(r?.x ?? 0)}`);
                    if (!r || r.z >= toZ) return;
                    if (t > timeoutMs) throw new Error(`bot: sail timed out at z=${Math.round(r.z)}`);
                    if (r.falling || r.crashing) { steer(null); await g().wait(16); continue; }
                    const look = r.speed * 1.8;
                    // Beavers in reach: meow.
                    if (s.meow.cooldownMs === 0 && r.beavers.some(b => b.harmful && b.z - r.z > -10 && b.z - r.z < 300)) g().press(['meow'], 50);
                    // Logs in the lane: hop just before.
                    for (const l of r.things) {
                        if (l.type !== 'log' || r.airborne) continue;
                        const dz = l.z - r.z;
                        if (dz > 16 && dz < 30 && Math.abs(r.x - l.x) < (BOAT_W + l.width) / 2 + 4) g().press(['jump'], 150);
                    }
                    // The clearest lane.
                    const hazards: { x: number; z: number; clear: number; weight: number }[] = [];
                    for (const o of r.things) {
                        if (o.type === 'rock') hazards.push({ x: o.x, z: o.z, clear: (BOAT_W + o.width) / 2 + 7, weight: 1000 });
                        if (o.type === 'whirlpool') hazards.push({ x: o.x, z: o.z, clear: 85, weight: 900 });
                    }
                    for (const b of r.beavers) if (b.harmful && s.meow.cooldownMs > 0) hazards.push({ x: b.x, z: b.z, clear: (BOAT_W + 38) / 2 + 10, weight: 800 });
                    let best = r.x, bestCost = Infinity;
                    for (let lane = -HALF; lane <= HALF; lane += 4) {
                        let cost = Math.abs(lane - r.x) * 0.02;
                        for (const h of hazards) {
                            const dz = h.z - r.z;
                            if (dz < -20 || dz > look) continue;
                            if (Math.abs(lane - h.x) < h.clear) cost += h.weight / Math.max(dz + 40, 20) * (1.2 - Math.abs(lane - h.x) / h.clear * 0.4);
                        }
                        if (cost < bestCost) { bestCost = cost; best = lane; }
                    }
                    const err = best - r.x;
                    steer(err > 3 ? 'right' : err < -3 ? 'left' : null);
                    await g().wait(16);
                }
            } finally {
                steer(null);
            }
        },
        /**
         * The sled ride (M16): rides until the sled is at `toX` (or a scene starts, or the level is done). Every frame:
         * jumps a rock, stump or log close ahead and the edge of a pit (no ground at all a little ahead), ducks under a
         * branch close ahead, brakes while a snow cap ahead is shaking, falling or lies on the track, jumps an animal
         * running along the track (`lead`: s of closing in, by kind; with `meow` it meows at one within most of its
         * hearing instead), pushes while slower than a push goes. `fork`: [from, to] x where it jumps once (off a fork's
         * kicker: the upper path).
         */
        async ride (toX, opts = {})
        {
            const { fork, lead = {}, meow = false, hearPx = 100, pushSpeed = 60, timeoutMs = 60000 } = opts;
            const start = g().getState().deaths;
            const held = new Set<'left' | 'right' | 'down'>();
            const want = (k: 'left' | 'right' | 'down', on: boolean) => {
                if (on && !held.has(k)) { g().hold([k]); held.add(k); }
                if (!on && held.has(k)) { g().release([k]); held.delete(k); }
            };
            let forked = false;
            const trail: string[] = [];
            try {
                for (let t = 0; ; t += 16) {
                    const s = g().getState(), sl = s.sled;
                    if (s.deaths !== start) throw new Error(`bot: ${s.player?.dying ? 'down' : 'died'} near x=${trail.at(-1)} (last: ${trail.slice(-10).join(' ')})`);
                    if (s.scene !== 'Game' || s.cutscene) return;
                    if (t > timeoutMs) throw new Error(`bot: ride timed out at x=${((sl?.x ?? 0) / 16).toFixed(1)}`);
                    if (!sl || s.player!.dying) { want('left', false); want('right', false); want('down', false); await g().wait(16); continue; }
                    if (sl.x >= toX) return;
                    trail.push(`${(sl.x / 16).toFixed(1)}:${Math.round(sl.vx)}${sl.onGround ? '' : '^'}`);
                    if (trail.length > 40) trail.shift();
                    const front = sl.x + 9, back = sl.x - 9, v = Math.max(sl.vx, 40);
                    const near = (o: { x: number; width: number }, ahead: number) => o.x - front < ahead && o.x + o.width > back;
                    let jump = false;
                    if (sl.onGround && sl.things.some(o => ['rock', 'stump', 'log'].includes(o.kind) && o.x > front && near(o, v * 0.1 + 4))) jump = true;
                    if (sl.onGround && g().surfaceAt(front + v * 0.12) === null) jump = true;
                    if (fork && !forked && sl.onGround && sl.x >= fork[0] && sl.x < fork[1]) { jump = true; forked = true; }
                    if (!meow && sl.onGround && sl.crossers.some(c => {
                        if (c.phase !== 'entering' && c.phase !== 'running') return false;
                        const gap = c.x - c.width / 2 - front;
                        return gap > 0 && gap < (sl.vx - c.vx) * (lead[c.kind] ?? 0.12) + 4 && Math.abs(c.y - sl.y) < 48;
                    })) jump = true;
                    if (jump) g().press(['jump'], 50);
                    want('down', sl.things.some(o => o.kind === 'branch' && near(o, v * 0.25 + 4)));
                    if (meow && s.meow.cooldownMs === 0 && sl.crossers.some(c => ['entering', 'running'].includes(c.phase) && c.x - front > 0 && c.x - front < hearPx)) g().press(['meow'], 50);
                    const brake = sl.snowCaps.some(c => c.x > back && c.x - front < 240 && ['shaking', 'falling', 'pile'].includes(c.phase));
                    want('left', brake);
                    want('right', !brake && sl.onGround && sl.speed < pushSpeed);
                    await g().wait(16);
                }
            } finally {
                want('left', false); want('right', false); want('down', false);
            }
        },
        /**
         * The bear's run: runs until the cat is `toZ` along the tunnel (or the level is done). Each step it picks the lane
         * clearest of boulders, stalactites about to fall and (less) pebbles and roots that do not span the tunnel, steers
         * to it, and jumps cracks and the pebbles and roots in its lane just before them. Bats on a root ahead: it meows as
         * soon as they are in reach (2026-12-18), then jumps the root as any other.
         */
        async run (toZ, timeoutMs = 90000)
        {
            const start = g().getState().deaths;
            const CAT_W = 18, HALF = 120 - CAT_W / 2;
            const trail: number[][] = [];          // where it was and where it was heading, for the error message
            let held: 'left' | 'right' | null = null;
            const steer = (k: 'left' | 'right' | null) => {
                if (k === held) return;
                if (held) g().release([held]);
                if (k) g().hold([k]);
                held = k;
            };
            try {
                for (let t = 0; ; t += 16) {
                    const s = g().getState(), c = s.chase;
                    if (s.deaths !== start) throw new Error(`bot: ${c?.hurt ?? 'hurt'} at z=${Math.round(c?.z ?? -1)}, x=${Math.round(c?.x ?? 0)} (last z, x, lane: ${JSON.stringify(trail.slice(-12))})`);
                    if (!c || s.scene !== 'Chase' || c.z >= toZ) return;
                    if (t > timeoutMs) throw new Error(`bot: run timed out at z=${Math.round(c.z)}`);
                    if (c.hurt) { steer(null); await g().wait(16); continue; }
                    // Distances below are for the base speed (200 px/s); faster (M13 step 12) they stretch with the speed.
                    const k = c.speed / 200, LOOK = 300 * k;
                    if (s.meow.cooldownMs <= 0 && c.things.some(o => o.type === 'root' && o.batsPhase === 'perched' && o.z - c.z > 0 && o.z - c.z < 190)) g().press(['meow'], 60);
                    // Cracks, and pebbles and roots in the lane: jump ~50 px before (a hop carries the cat ~100 px at 200 px/s).
                    if (!c.airborne) for (const o of c.things) {
                        if (o.type !== 'crack' && o.type !== 'pebbles' && o.type !== 'root') continue;
                        if (o.type !== 'crack' && Math.abs(c.x - o.x) >= (CAT_W + o.width) / 2 + 6) continue;
                        const dz = o.z - c.z;
                        if (dz > 30 * k && dz < 58 * k) { g().press(['jump'], 80); break; }
                    }
                    // The clearest lane.
                    const hazards: { x: number; z: number; clear: number; weight: number; hit?: number }[] = [];
                    for (const o of c.things) {
                        const dz = o.z - c.z;
                        if (dz < -20 || dz > LOOK) continue;
                        if (o.type === 'boulder') hazards.push({ x: o.x, z: o.z, clear: (44 + CAT_W) / 2 + 9, weight: 1000, hit: (44 + CAT_W) / 2 });
                        if (o.type === 'stalactite' && o.phase !== 'shattered' && dz < c.dropTrigger + 40 * k) hazards.push({ x: o.x, z: o.z, clear: (16 + CAT_W) / 2 + 9, weight: 1000 });
                        if ((o.type === 'pebbles' || o.type === 'root') && o.width < 200) hazards.push({ x: o.x, z: o.z, clear: (o.width + CAT_W) / 2 + 4, weight: 150 });
                    }
                    let best = c.x, bestCost = Infinity;
                    for (let lane = -HALF; lane <= HALF; lane += 3) {
                        let cost = Math.abs(lane - c.x) * 0.02 + Math.abs(lane) * 0.005;
                        for (const h of hazards) {
                            const dz = (h.z - c.z) / k;
                            if (Math.abs(lane - h.x) < h.clear) cost += h.weight / Math.max(dz + 40, 20) * (1.2 - Math.abs(lane - h.x) / h.clear * 0.4);
                            // No way through a boulder close ahead: lanes beyond it are out of reach.
                            if (h.hit && dz < 140 && Math.min(lane, c.x) < h.x + h.hit && Math.max(lane, c.x) > h.x - h.hit) cost += h.weight;
                        }
                        if (cost < bestCost) { bestCost = cost; best = lane; }
                    }
                    const err = best - (c.x + c.vx * 0.09);       // where it would stop (the steering eases out)
                    trail.push([Math.round(c.z), Math.round(c.x), best]);
                    if (trail.length > 50) trail.shift();
                    steer(err > 2 ? 'right' : err < -2 ? 'left' : null);
                    await g().wait(16);
                }
            } finally {
                steer(null);
            }
        }
    };
}

async function startAt (page: Page, col: number, row: number)
{
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [at(col), feet(row)]);
    await page.waitForFunction(() => window.__game!.getState().player!.onGround);
}

const until = (page: Page, pred: string, timeoutMs?: number) => page.evaluate(([p, t]) => window.__bot.until(p, t), [pred, timeoutMs] as const);
const runRight = (page: Page, toX: number, opts?: Parameters<Window['__bot']['runRight']>[1]) =>
    page.evaluate(([x, o]) => window.__bot.runRight(x, o), [toX, opts] as const);
const jumpRight = (page: Page, releaseAtX: number, jumpMs?: number, meow?: boolean) =>
    page.evaluate(([x, ms, m]) => window.__bot.jumpRight(x, ms, m), [releaseAtX, jumpMs, meow] as const);
const clawSnake = (page: Page, index: number) => page.evaluate(i => window.__bot.clawSnake(i), index);
const hold = (page: Page, keys: string[]) => page.evaluate(k => window.__game!.hold(k as never), keys);
const release = (page: Page, keys: string[]) => page.evaluate(k => window.__game!.release(k as never), keys);
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const centre = (z: { x: number; width: number }) => z.x + z.width / 2;
/** The snake (its index in getState().enemies) patrolling a column. */
const snakeAt = (col: number) => snakeIndex(SNAKES.findIndex(sn => sn.col <= col && col < sn.col + sn.width / TILE));
/** The trunk standing in a column. */
const trunkAt = (col: number) => TRUNKS.find(t => t.col === col)!;

test.beforeEach(async ({ page }) => {
    await page.addInitScript(installBot);
    await page.addInitScript(installOwlBot);
    await page.goto('/?play');      // straight into the level
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
});

test('start: the feathers on the ground, past the hedgehog, over the plateau and the first pit', async ({ page }) => {
    // Nothing to climb at the start (2026-12-11, level tuning L1-A): the first trunk comes at col 59.
    expect(TRUNKS.every(t => t.col > 56) && VINES.every(v => v.col > 56)).toBe(true);
    // No yarn ball on the plateau since the L1-A tuning: a full jump off the last step would land on its spikes, so the
    // cat hops up onto the plateau first, then jumps the spikes.
    await runRight(page, at(34), { meow: true, jumps: [12.5, 30.5].map(c => c * TILE), jumpMs: 400 });
    await runRight(page, at(38), { jumps: [35 * TILE], jumpMs: 150 });
    await runRight(page, at(56), { jumps: [38.6, 49].map(c => c * TILE), jumpMs: 400 });
    const s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.checkpoint.x).toBe(at(56));
});

test('wide pit: up the trunk to the gold feather, down onto the floating platform, across', async ({ page }) => {
    const tree = trunkAt(59);
    await startAt(page, 56, 15);
    await runRight(page, centre(tree) - 4);                                     // walking up to a trunk does not grab it
    await hold(page, ['up']);
    await until(page, "s.climb.lastLetGo === 'top'");
    await release(page, ['up']);
    await hold(page, ['right']);
    await until(page, `s.player.onGround && s.player.y < ${feet(8)}`);        // on the ledge
    await until(page, `s.player.onGround && s.player.y > ${feet(10)}`);       // off its end, down onto the floating platform
    await release(page, ['right']);
    expect((await state(page)).player!.y).toBeCloseTo(feet(12), 0);
    expect((await state(page)).points).toBe(11);                                // the gold one and the blue over the platform
    await runRight(page, 67 * TILE);
    await jumpRight(page, at(70));
    await runRight(page, at(74));
    const s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.checkpoint.x).toBe(at(56));                                        // no checkpoint after the pit since the L1-C tuning
});

// Section B goes on (no checkpoint at col 73 since 2026-12-11): from where the test above ends.
test('climb section: claw the snake, over the wall and the spikes, meow past the hedgehog, over the last pit', async ({ page }) => {
    await startAt(page, 74, 15);
    await clawSnake(page, snakeAt(77));
    await runRight(page, at(113), { meow: true, jumps: [78, 85.5, 107].map(c => c * TILE), jumpMs: 400 });
    const s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.checkpoint.x).toBe(at(113));
});

test('hedgehogs section: meow past the hedgehog, under the ledge, over the spikes, the yarn ball', async ({ page }) => {
    await startAt(page, 113, 15);
    await runRight(page, at(136), { meow: true, jumps: [131.7 * TILE] });
    const s = await page.evaluate(() => window.__game!.getState());
    expect(s.deaths).toBe(0);
    expect(s.player!.big).toBe(true);                                           // the yarn ball at col 136
    expect(s.checkpoint.x).toBe(at(113));                                       // no checkpoint at col 136 since 2026-12-11
});

// Section C goes on (no checkpoint at col 136 since 2026-12-11): from where the test above ends.
test('moving platforms section: across the wide pit and up to the cliff', async ({ page }) => {
    await startAt(page, 136, 15);
    await runRight(page, 137.2 * TILE);
    // Onto the sideways platform when it is at the near end.
    await until(page, `s.platforms[${H1}].x <= ${PLATFORMS[H1].x + 4}`);
    await jumpRight(page, PLATFORMS[H1].x + 1.5 * TILE);
    expect((await page.evaluate(() => window.__game!.getState())).player!.y).toBeCloseTo(feet(13), 0);
    // Ride to the far end, hop onto the pillar.
    await until(page, `s.platforms[${H1}].x >= ${144 * TILE - 4}`);
    await jumpRight(page, 147.7 * TILE);
    // Onto the vertical platform as it comes up to the pillar's height.
    await until(page, `s.platforms[${V1}].vy < 0 && s.platforms[${V1}].y < ${12.5 * TILE} && s.platforms[${V1}].y > ${11 * TILE}`);
    await jumpRight(page, 150.8 * TILE, 250);
    // Ride to the top, step over to the ledge, then onto the cliff.
    await until(page, `s.platforms[${V1}].y <= ${8 * TILE + 2}`);
    await jumpRight(page, 153.6 * TILE, 250);
    await jumpRight(page, 157 * TILE, 250);
    const s = await page.evaluate(() => window.__game!.getState());
    expect(s.deaths).toBe(0);
    expect(s.player!.y).toBeCloseTo(feet(9), 0);
    expect(s.checkpoint.x).toBe(at(157));
});

// The grove (2026-12-11, level tuning: new moves met safely): off the cliff top down two steps, the snake on open
// ground (seen spraying from the steps), the hedgehog, then a jump into the trunk by the wall and up onto the cliff again.
test('grove: down the steps, claw the snake, past the hedgehog, jump into the trunk, up onto the cliff', async ({ page }) => {
    const tree = trunkAt(192);
    await startAt(page, 157, 9);
    await runRight(page, 168 * TILE);                                           // down the steps (two feathers)
    await clawSnake(page, snakeAt(177));
    await runRight(page, 180 * TILE, { meow: true, careful: true });
    await runRight(page, 189 * TILE, { meow: true, careful: true });           // past the hedgehog
    await hold(page, ['right']);
    await page.evaluate(() => window.__game!.press(['jump'], 250));             // into the trunk: a jump against it catches it
    await until(page, 's.player.climbing');
    expect((await state(page)).player!.climbKind).toBe('trunk');
    await hold(page, ['up']);
    await until(page, "s.climb.lastLetGo === 'top'");                           // pulled up at its top
    await release(page, ['up']);
    await until(page, `s.player.onGround && s.player.y < ${feet(10)}`);         // on the cliff top (the gold feather)
    await runRight(page, at(198));
    await release(page, ['right']);
    const s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.checkpoint.x).toBe(at(197));
    expect(s.points).toBeGreaterThanOrEqual(12);                                // the steps, the trunk's arc, the gold
    expect(tree.y + tree.height).toBe(15 * TILE);
});

test('crumbling bridge: freeze the crow with a meow and run across before the planks fall', async ({ page }) => {
    await startAt(page, 197, 9);                                                // section E since the grove went in (2026-12-11)
    await runRight(page, 215.5 * TILE);                                         // the cliff's edge (cols 194-216)
    await until(page, `s.enemies.filter(e => e.kind === 'crow')[${BRIDGE_CROW}].x < ${219.5 * TILE} && s.meow.cooldownMs === 0`);
    await page.evaluate(() => window.__game!.press(['meow'], 50));
    await until(page, `s.enemies.filter(e => e.kind === 'crow')[${BRIDGE_CROW}].scared`, 2000);
    await runRight(page, at(230), { jumps: [216.6, 220.6, 225.6].map(c => c * TILE), jumpMs: 200 });
    const s = await page.evaluate(() => window.__game!.getState());
    expect(s.deaths).toBe(0);
    expect(s.player!.big).toBe(false);                                          // a silver feather on the cliff, no yarn ball
    expect(s.checkpoint.x).toBe(at(197));                                       // none past the bridge (the one at col 190, now 230, went)
});

// Section E goes on (no checkpoint past the bridge since 2026-12-11): from where the test above ends.
test('finale: the snake on the cliff, down past the hedgehog, the crow, the second hedgehog, over the pit to the clearing', async ({ page }) => {
    await startAt(page, 230, 9);
    await clawSnake(page, snakeAt(234));
    await runRight(page, 247.5 * TILE, { meow: true, careful: true });         // off the cliff, past the first hedgehog
    const top = CROWS[FINALE_CROW].y;
    await until(page, `s.enemies.filter(e => e.kind === 'crow')[${FINALE_CROW}].y < ${top + 20}`);
    await runRight(page, at(270), { meow: true, careful: true, jumps: [262.6 * TILE] });
    const s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.checkpoint.x).toBe(at(270));
    expect(s.points).toBeGreaterThanOrEqual(5);                                 // the silver one over the pit (the blue ones need a jump)
});

// The vines (2026-12-11, reworked the same day): up the first vine onto the ledge, a jump over the short pit onto the
// second vine, down it to the ground, then past a hedgehog, an up-and-down crow and a snake to the clearing's campfire.
test('vines: up onto the ledge, across onto the second vine, down it, past the hedgehog, the crow and the snake', async ({ page }) => {
    const vine = (col: number) => VINES.find(v => v.col === col)!;
    const [v1, v2] = [vine(279), vine(289)];
    const crow = CROWS.findIndex(c => c.vertical && c.col === 303);
    await startAt(page, 270, 15);
    await runRight(page, centre(v1) - 4);
    await hold(page, ['up']);                                                   // up the first vine (its three feathers)
    await until(page, "s.climb.lastLetGo === 'top'");                           // pulled up at its top
    await release(page, ['up']);
    await hold(page, ['right']);
    await until(page, `s.player.onGround && s.player.y < ${feet(6)}`);          // on the ledge (row 5)
    await runRight(page, 285.3 * TILE);                                         // its edge (and its feather)
    await hold(page, ['right', 'up']);
    await page.evaluate(() => window.__game!.press(['jump'], 250));             // over the pit (the silver), catch the vine
    await until(page, `s.player.climbing && Math.abs(s.player.x - ${centre(v2)}) < 2`);
    await release(page, ['right', 'up']);
    await hold(page, ['down']);                                                 // down to the ground (two feathers)
    await until(page, '!s.player.climbing && s.player.onGround');
    await release(page, ['down']);
    expect((await state(page)).points).toBe(11);
    await runRight(page, 300.5 * TILE, { meow: true, careful: true });          // past the hedgehog
    const top = CROWS[crow].y;
    await until(page, `s.enemies.filter(e => e.kind === 'crow')[${crow}].y < ${top + 20}`);
    await runRight(page, 306 * TILE, { meow: true, careful: true });            // under the crow while it is up
    await clawSnake(page, snakeAt(310));
    await runRight(page, at(322), { meow: true, careful: true });
    const s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.checkpoint.x).toBe(at(322));
    expect(v2.y + v2.height).toBe(14 * TILE);                                   // the second vine reaches down to the ground
});

test('the clearing: past the sleeping owl, over the pit; the landing wakes it and the cat dashes into the hole', async ({ page }) => {
    await startAt(page, 322, 15);
    await runRight(page, 328.6 * TILE);
    await hold(page, ['right']);
    await page.evaluate(() => window.__game!.press(['jump'], 250));
    await until(page, "s.cutscene?.id === 'owl-chase'");
    await release(page, ['right']);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete', undefined, { timeout: 20_000 });
    expect((await state(page)).deaths).toBe(0);
});

// ── Level 2, the cave (M4 step 8) ────────────────────────────────────────────────────────────
test.describe('level 2 (the cave)', () => {
    const L2 = landmarks(2);
    const snake2At = (col: number) => L2.snakeIndex(L2.SNAKES.findIndex(sn => sn.col <= col && col < sn.col + sn.width / TILE));
    const vine2At = (col: number) => L2.VINES.find(v => v.col === col)!;
    const platform = L2.PLATFORMS[0];

    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=2');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && window.__game.getState().levelNumber === 2);
    });

    test('entrance to the first campfire: under the first stalactite, past the hedgehog and the stalactite pair, over the pit', async ({ page }) => {
        await runRight(page, at(62), { meow: true, jumps: [51 * TILE], jumpMs: 400 });
        expect((await state(page)).player!.big).toBe(false);                     // no yarn ball in this stretch any more
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(61));
    });

    test('the chasm: moving platform, two limestone crumbles, the ledge, claw the snake', async ({ page }) => {
        await startAt(page, 61, 15);
        await runRight(page, 63.4 * TILE);                                       // a step back from the edge: the platform starts right at it
        await until(page, `s.platforms[0].x <= ${platform.x + 4}`);
        await jumpRight(page, platform.x + 1.5 * TILE);
        expect((await state(page)).player!.y).toBeCloseTo(feet(13), 0);
        await until(page, `s.platforms[0].x >= ${platform.x + platform.width - 3 * TILE - 4}`);
        await jumpRight(page, 77 * TILE, 250);                                    // onto the first crumble
        await jumpRight(page, 81 * TILE, 250);                                    // the second, a tile higher
        await jumpRight(page, 86 * TILE, 250);                                    // the ledge
        expect((await state(page)).player!.y).toBeCloseTo(feet(11), 0);
        await clawSnake(page, snake2At(93));
        await runRight(page, at(99));
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(98));
    });

    test('the bats (2026-12-11): one alone over the floor, then the low corridor: a bat, a pit, a pair', async ({ page }) => {
        await startAt(page, 98, 15);
        const before = (await state(page)).points;
        await runRight(page, at(139), { meow: true, jumps: [119.6 * TILE], jumpMs: 400 });
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.sfx.filter(k => k === AUDIO.SFX.BAT.key).length).toBeGreaterThanOrEqual(4);                // every bat woke
        expect(s.points - before).toBeGreaterThanOrEqual(5);                     // at least the silver over the pit
        expect(s.checkpoint.x).toBe(at(138));
    });

    test('the stalactite hall (2026-12-11): an uneven run over the floor, then the platform over the pit under more, dodging on it', async ({ page }) => {
        const hall = L2.PLATFORMS[1];
        await startAt(page, 138, 15);
        await runRight(page, 149.4 * TILE);                                      // a step back from the edge (clear of the stalactites)
        await until(page, `s.platforms[1].x <= ${hall.x + 4}`);
        await jumpRight(page, hall.x + 1.5 * TILE);
        expect((await state(page)).player!.y).toBeCloseTo(feet(13), 0);
        // On the platform: whenever a stalactite near the cat starts to shake, run to the end of the platform that will be
        // farthest from it when it lands (the platform keeps carrying the cat on meanwhile; often that is past it, ahead).
        await page.evaluate(async ([endX]) => {
            const g = window.__game!;
            const start = g.getState().deaths;
            let held: 'left' | 'right' | null = null;
            const hold = (k: 'left' | 'right' | null) => { if (held === k) return; if (held) g.release([held]); if (k) g.hold([k]); held = k; };
            try {
                for (let t = 0; ; t += 16) {
                    const s = g.getState(), p = s.platforms[1], cat = s.player!.x;
                    if (s.deaths > start || t > 20000) throw new Error('bot: lost in the stalactite hall at ' + (cat / 16).toFixed(1));
                    if (p.x + p.width >= endX - 2 && s.player!.onGround) break;     // at the far end
                    const threat = s.stalactites.find(st => (st.phase === 'shaking' || st.phase === 'falling') && Math.abs(st.x - cat) < 34);
                    if (threat) {
                        const r = threat.x - (p.x + p.vx * 0.75);                  // where it lands, along the platform
                        const ends = [10, p.width - 10];
                        const goal = p.x + (Math.abs(ends[0] - r) > Math.abs(ends[1] - r) ? ends[0] : ends[1]);
                        hold(Math.abs(goal - cat) < 3 ? null : goal < cat ? 'left' : 'right');
                    } else hold(null);
                    await g.wait(16);
                }
            } finally { hold(null); }
        }, [hall.x + hall.width] as const);
        expect((await state(page)).deaths).toBe(0);
        await runRight(page, at(175));
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.stalactites.filter(t => t.x > 150 * TILE && t.x < 170 * TILE && t.phase === 'shattered').length).toBeGreaterThanOrEqual(2);   // dodged, not missed
        expect(s.checkpoint.x).toBe(at(174));
    });

    test('the cave-in and the roots: claw through the boulder, up the root onto the cliff (gold), down, a jump onto the root over the wide pit', async ({ page }) => {
        const first = vine2At(193), second = vine2At(213);
        await startAt(page, 174, 15);
        // The cave-in (2026-12-11): a boulder plugs the only way on; three claws break it.
        await runRight(page, 178 * TILE);
        await hold(page, ['right']);
        await until(page, `s.player.x > ${178.3 * TILE}`);
        for (let i = 0; i < 3; i++) {
            await until(page, 's.claw.cooldownMs === 0');
            await page.evaluate(() => window.__game!.press(['claw'], 50));
            await until(page, `s.boulders[0].hits >= ${i + 1} || s.boulders[0].broken`);
        }
        await release(page, ['right']);
        expect((await state(page)).boulders[0].broken).toBe(true);
        await runRight(page, centre(first) - 4);
        await hold(page, ['up']);
        await until(page, 's.player.climbing');
        await until(page, `s.player.y < ${feet(7) - 6}`);                       // above the cliff top
        await release(page, ['up']);
        await hold(page, ['right']);
        await page.evaluate(() => window.__game!.press(['jump'], 250));
        await until(page, `s.player.onGround && s.player.y < ${feet(8)}`);     // on the cliff
        await release(page, ['right']);
        const before = (await state(page)).points;
        await runRight(page, at(209));                                           // over the cliff top, down again
        expect((await state(page)).points).toBeGreaterThanOrEqual(before + 10);
        await until(page, 's.player.onGround');
        // The secret room: back left through the crack in the cliff for the golden fish, and out again.
        await hold(page, ['left']);
        await until(page, 's.treasures.found === 1');
        await release(page, ['left']);
        await runRight(page, at(209));
        await until(page, 's.player.onGround');

        // The second root ends too high to reach from the floor: up jumps and catches it.
        await hold(page, ['right', 'up']);
        await until(page, 's.player.climbing');
        await release(page, ['right', 'up']);
        expect((await state(page)).player!.climbKind).toBe('vine');
        expect(Math.abs((await state(page)).player!.x - centre(second))).toBeLessThan(2);
        await hold(page, ['right']);
        await page.evaluate(() => window.__game!.press(['jump'], 300));
        await until(page, 's.player.onGround');
        await release(page, ['right']);
        await runRight(page, at(222));
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(221));
    });

    test('snake and corridor: claw the snake, over the pit, the stalactite corridor: let the one by the boulder fall, then claw through', async ({ page }) => {
        await startAt(page, 221, 15);
        await clawSnake(page, snake2At(227));
        // 2026-12-11: a boulder under a pillar plugs the corridor at col 217, right past a stalactite (216.5). Stop at the
        // edge of its reach to set it off, wait until it has shattered, then claw the boulder open.
        await runRight(page, 251.1 * TILE, { jumps: [235 * TILE], jumpMs: 400 });
        await until(page, 's.stalactites[13].phase === "shattered"');
        await hold(page, ['right']);
        await until(page, `s.player.x > ${252.3 * TILE}`);
        for (let i = 0; i < 3; i++) {
            await until(page, 's.claw.cooldownMs === 0');
            await page.evaluate(() => window.__game!.press(['claw'], 50));
            await until(page, `s.boulders[1].hits >= ${i + 1} || s.boulders[1].broken`);
        }
        await release(page, ['right']);
        expect((await state(page)).boulders[1].broken).toBe(true);
        await runRight(page, at(260));
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.stalactites.filter(t => t.x > 240 * TILE && t.phase === 'shattered').length).toBeGreaterThanOrEqual(4);   // all fell behind the cat
        expect(s.checkpoint.x).toBe(at(259));
    });

    test('the exit: past the two hedgehogs (meow, claw, wait for the meow), over the crumbles, into the dark mouth deeper in', async ({ page }) => {
        await startAt(page, 259, 15);
        await runRight(page, 270.5 * TILE, { meow: true, careful: true });      // two hedgehogs side by side
        await jumpRight(page, 273 * TILE, 300);                                  // onto the first crumble
        await jumpRight(page, 277 * TILE, 250);                                  // the second
        await page.evaluate(() => window.__game!.hold(['right']));
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        await page.evaluate(() => window.__game!.release(['right']));
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.finalScreen).toBe(false);
        expect(s.levelNumber + 1).toBe(levelOf('bear'));                       // the bear's run comes next
    });
});

test.describe('level 3 (the bear\'s run)', () => {
    test.describe.configure({ timeout: 120_000 });
    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=bear');
        await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game.getState().hud !== null);
    });

    const run = (page: Page, toZ: number, timeoutMs?: number) => page.evaluate(([z, t]) => window.__bot.run(z, t), [toZ, timeoutMs] as const);
    const checkpoints = async (page: Page) => (await state(page)).chase!.things.filter(t => t.type === 'checkpoint').map(t => t.z).sort((a, b) => a - b);
    /** From a checkpoint (or the start) to the next one without losing a life. */
    const stretch = async (page: Page, from: number | null, to: number) => {
        if (from !== null) {
            await page.evaluate(z => window.__game!.teleport(0, z), from);
            await page.waitForFunction(z => window.__game!.getState().checkpoint.y === z, from);
        }
        await run(page, to + 5);
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.y).toBe(to);
    };

    test('the level: about two minutes, three checkpoints, ~80 feather points, one yarn ball', async ({ page }) => {
        const c = (await state(page)).chase!;
        const seconds = travelS(0, c.length, CHASE.SPEED, c.descent!, CHASE.DESCENT);     // faster after the chute (M13 step 12)
        expect(seconds).toBeGreaterThan(100);
        expect(seconds).toBeLessThan(140);
        expect(await checkpoints(page)).toHaveLength(3);
        const points = c.things.reduce((sum, t) => sum + (t.type === 'feather' ? t.value : 0), 0);
        expect(points).toBeGreaterThanOrEqual(70);
        expect(points).toBeLessThanOrEqual(95);                                  // 88 since the gold in the crack run (2026-12-24)
        expect(c.things.filter(t => t.type === 'yarn')).toHaveLength(1);
        // The kinds come one at a time: each section brings a new one.
        const cps = await checkpoints(page), kinds = (from: number, to: number) => new Set(c.things.filter(t => t.z >= from && t.z < to && !['feather', 'checkpoint', 'yarn'].includes(t.type)).map(t => t.type));
        expect([...kinds(0, cps[0])]).toEqual(['boulder']);
        expect([...kinds(cps[0], cps[1])].sort()).toEqual(['boulder', 'pebbles', 'root']);
        expect(kinds(cps[1], cps[2]).has('crack')).toBe(true);
        expect(kinds(cps[1], cps[2]).has('stalactite')).toBe(false);
        expect(kinds(cps[2], c.length).has('stalactite')).toBe(true);
        expect((await state(page)).pointsTotal).toBe(points);
    });

    test('1: boulders, one in the way, then pairs and a slalom', async ({ page }) => {
        const cp = await checkpoints(page);
        await stretch(page, null, cp[0]);
    });

    test('2: pebbles and roots (round them or over them)', async ({ page }) => {
        const cp = await checkpoints(page);
        await stretch(page, cp[0], cp[1]);
    });

    test('3: cracks across the tunnel', async ({ page }) => {
        const cp = await checkpoints(page);
        await stretch(page, cp[1], cp[2]);
    });

    test('4: stalactites, then everything together; the chasm and the results', async ({ page }) => {
        const cp = await checkpoints(page);
        await page.evaluate(z => window.__game!.teleport(0, z), cp[2]);
        await run(page, Infinity, 100000);
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        expect((await state(page)).deaths).toBe(0);
    });
});

test.describe('level 4 (the dusk forest)', () => {
    const L3 = landmarks(levelOf('dusk'));
    const platform = L3.PLATFORMS[0];
    const vine = L3.VINES.find(v => v.col === 168)!;

    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=dusk');
        await page.waitForFunction(n => window.__game?.getState().player?.onGround === true && window.__game.getState().levelNumber === n, levelOf('dusk'));
    });

    test('out of the cave: under the first bat, the bat over the hedgehog, the hedgehog, the trunk and its bat, over the pit', async ({ page }) => {
        // One section since 2026-12-12 (the campfire at col 54 went).
        await runRight(page, at(89), { meow: true, careful: true, jumps: [79 * TILE], jumpMs: 400 });
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(88));
    });

    test('the marsh: the moving platform, two crumbling planks, the ledge, claw the snake; the mound: the vine, the fish, the crow', async ({ page }) => {
        test.setTimeout(90_000);                                                 // the whole of L4-B since 2026-12-12
        await startAt(page, 88, 15);
        await runRight(page, 91.4 * TILE);                                       // well short of the edge: the cat slides a little
        await until(page, `s.platforms[0].x <= ${platform.x + 4}`);
        await jumpRight(page, platform.x + 1.5 * TILE);
        expect((await state(page)).player!.y).toBeCloseTo(feet(13), 0);
        await until(page, `s.platforms[0].x >= ${platform.x + platform.width - 3 * TILE - 4}`);
        await jumpRight(page, 104.5 * TILE, 250);                                  // onto the first plank
        await jumpRight(page, 107.5 * TILE, 250, true);                            // the second, a tile higher
        await jumpRight(page, 111.5 * TILE, 250, true);                            // the ledge
        expect((await state(page)).player!.y).toBeCloseTo(feet(12), 0);
        await clawSnake(page, L3.snakeIndex(0));
        // The lift past the snake (2026-12-12): ride it up over the pit, meow at the crow crossing its way (turned toward
        // it), past the hedgehog on the ledge at the top, down two crumbling planks to the far side.
        await page.evaluate(async () => {
            const g = window.__game!, T = 16, s = () => g.getState(), p = () => s().player!;
            const until = async (what: string, f: () => boolean, ms = 15000) => {
                for (let t = 0; !f(); t += 16) {
                    if (t > ms || s().deaths > 0) throw new Error(`bot: ${what} at ${(p().x / T).toFixed(1)},${(p().y / T).toFixed(1)}`);
                    await g.wait(16);
                }
            };
            const lift = () => s().platforms.find(q => q.x > 120 * T && q.x < 135 * T)!;
            const crow = () => s().enemies.find(e => e.kind === 'crow' && e.x > 120 * T && e.x < 140 * T);
            const hedgehog = () => s().enemies.find(e => e.kind === 'hedgehog' && e.x > 130 * T && e.x < 142 * T);
            g.hold(['right']); await until('to the pit', () => p().x > 124.5 * T); g.release(['right']);
            await until('waiting for the lift to go up', () => lift().y < 12 * T);           // a whole round: on it as it arrives
            await until('waiting for the lift', () => lift().y > 14.8 * T);
            g.hold(['right']); await until('onto the lift', () => p().x > 128.3 * T); g.release(['right']);
            let turning = false;
            await until('riding up', () => {
                const c = crow();
                if (c && !c.scared && !c.gone && !turning && s().meow.cooldownMs === 0 && Math.abs(c.x - p().x) < 60 && Math.abs(c.y - p().y) < 30) {
                    turning = true;
                    void g.press([c.x < p().x ? 'left' : 'right'], 30).then(() => g.press(['meow'], 50)).then(() => { turning = false; });
                }
                return p().y + 7 < 6.3 * T;
            });
            g.hold(['right']);
            await until('along the ledge', () => {
                const h = hedgehog();
                if (h && !h.gone && !h.scared && s().meow.cooldownMs === 0 && Math.abs(h.x - p().x) < 50) void g.press(['meow'], 50);
                if (h && !h.gone && h.scared && Math.abs(h.x - p().x) < 22) void g.press(['claw'], 50);
                return p().x > 140.3 * T;
            });
            g.release(['right']);
            const hop = async (to: number) => {
                g.hold(['right']); void g.press(['jump'], 300); await g.wait(60);
                await until(`hopping to ${to}`, () => { if (p().x >= to * T) g.release(['right']); return p().onGround; }, 3000);
                g.release(['right']); await g.wait(60);
            };
            await hop(143.6); await hop(147.6); await hop(152);
        });
        // On to the mound in the same section since 2026-12-12 (the campfire at col 128 went): up the vine, through the
        // crack for the golden fish, onto the top, past the crow.
        await runRight(page, centre(vine) - 4);
        await hold(page, ['up']);
        await until(page, 's.player.climbing');
        await until(page, `s.player.y < ${feet(11)}`);                         // level with the secret room (rows 8-10)
        await release(page, ['up']);
        await hold(page, ['right']);                                             // a little jump off the vine, into the crack
        await page.evaluate(() => window.__game!.press(['jump'], 120));
        await until(page, 's.treasures.found === 1');
        await release(page, ['right']);
        await hold(page, ['left']);                                              // back out, down to the floor by the vine
        await until(page, `s.player.onGround && s.player.y > ${feet(14)}`);
        await release(page, ['left']);
        await runRight(page, centre(vine) - 4);
        await hold(page, ['up']);
        await until(page, 's.player.climbing');
        await until(page, `s.player.y < ${feet(6) - 6}`);                      // above the mound
        await release(page, ['up']);
        await hold(page, ['right']);
        await page.evaluate(() => window.__game!.press(['jump'], 250));
        await until(page, `s.player.onGround && s.player.y < ${feet(7)}`);    // on top of the mound
        await release(page, ['right']);
        await runRight(page, at(197), { meow: true });
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.treasures.found).toBe(1);
        expect(s.checkpoint.x).toBe(at(196));
    });

    test('the bat grove: over two pits under three bats, up the vine and back along the canopy for its feathers; the yarn ball, the high road over the big pit, to the last campfire', async ({ page }) => {
        test.setTimeout(90_000);                                                 // the whole of L4-C since 2026-12-12
        const groveVine = L3.VINES.find(v => v.col === 223)!;
        await startAt(page, 196, 15);
        await runRight(page, centre(groveVine) - 4, { meow: true, jumps: [205 * TILE, 214 * TILE], jumpMs: 400 });
        await hold(page, ['up']);
        await until(page, 's.player.climbing');
        await until(page, `s.player.y < ${feet(9) - 8}`);                       // above the canopy
        await release(page, ['up']);
        const before = (await state(page)).points;
        // Back left along the three ledges, hopping the gaps over the pits.
        await page.evaluate(async ([edges, leftEnd]) => {
            const g = window.__game!;
            g.hold(['left']);
            g.press(['jump'], 60);                                               // a hop off the vine onto the last ledge (not over its feather)
            const pending = [...edges];
            try {
                for (let t = 0; g.getState().player!.x > leftEnd || !g.getState().player!.onGround; t += 16) {
                    if (t > 8000 || g.getState().deaths > 0) throw new Error('bot: lost on the canopy at ' + (g.getState().player!.x / 16).toFixed(1));
                    if (pending.length && g.getState().player!.x <= pending[0] && g.getState().player!.onGround) { pending.shift(); g.press(['jump'], 300); }
                    await g.wait(16);
                }
            } finally { g.release(['left']); }
        }, [[218.4 * TILE, 209.4 * TILE], 202 * TILE] as const);
        expect((await state(page)).points - before).toBe(20);                    // silver, gold, silver
        expect((await state(page)).player!.y).toBeCloseTo(feet(9), 0);
        await runRight(page, 228.6 * TILE, { jumps: [205 * TILE, 214 * TILE], jumpMs: 400 });   // the same hops back right, down past the vine
        expect((await state(page)).player!.big).toBe(false);                    // the yarn ball at col 224.5 is on easy only (2026-12-20)

        // The high road over the big pit (2026-12-12; no campfire since col 164): up the trunk (col 197) between the crow's
        // passes, a jump onto the vine (col 202), two crumbling planks, the ledge under a bat (meow), down to the far bank.
        await page.evaluate(async () => {
            const g = window.__game!, T = 16, s = () => g.getState(), p = () => s().player!;
            const until = async (what: string, f: () => boolean, ms = 6000) => {
                for (let t = 0; !f(); t += 16) {
                    if (t > ms || s().deaths > 0) throw new Error(`bot: ${what} at ${(p().x / T).toFixed(1)},${(p().y / T).toFixed(1)}`);
                    await g.wait(16);
                }
            };
            const crow = () => s().enemies.find(e => e.kind === 'crow' && e.x > 222 * T && e.x < 237 * T)!;
            g.hold(['right']); await until('to the trunk', () => p().x >= 229.3 * T); g.release(['right']);
            await until('waiting for the crow', () => crow().x >= 227.5 * T && crow().x <= 231.5 * T);
            g.hold(['up']); await until('up the trunk', () => p().climbing && p().y + 7 < 6 * T); g.release(['up']);
            g.hold(['right']); g.press(['jump'], 400); await g.wait(100); g.hold(['up']);
            await until('onto the vine', () => p().climbing && p().x > 232 * T); g.release(['right']);
            await until('up the vine', () => p().y + 7 < 4.3 * T); g.release(['up']);
            const hop = async (to: number) => {
                g.hold(['right']); g.press(['jump'], 400); await g.wait(60);
                await until(`hopping to ${to}`, () => { if (p().x >= to * T) g.release(['right']); return p().onGround; }, 3000);
                g.release(['right']); await g.wait(60);
            };
            await hop(238.8); await hop(243.8);
            g.hold(['right']); await until('to the plank\'s end', () => p().x > 244.6 * T); g.release(['right']);
            await hop(249.5);
            // Under the bat: meow when it swoops close, jump off the ledge's end to the far bank.
            g.hold(['right']); let jumped = false;
            await until('under the bat', () => {
                const b = s().enemies.find(e => e.kind === 'bat' && e.x > 247 * T)!;
                if (b.phase === 'swooping' && s().meow.cooldownMs === 0 && Math.hypot(b.x - p().x, b.y - p().y) < 56) g.press(['meow'], 50);
                if (!jumped && p().x > 254.4 * T) { jumped = true; g.press(['jump'], 300); }
                return jumped && p().onGround && p().x > 260 * T;
            });
            g.release(['right']);
        });

        // Past the hedgehog to the campfire of the last section (2026-12-12).
        await runRight(page, at(278), { meow: true, careful: true });
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(277));
    });

    test('three bats under the low canopy with two hedgehogs between them (2026-12-12); the bird flies on into the deep woods, the cat follows', async ({ page }) => {
        test.setTimeout(60_000);        // ~23 s on an idle machine (the bats, the hedgehogs, then the scene `bird-woods`)
        await startAt(page, 277, 15);
        await runRight(page, 311 * TILE, { meow: true, careful: true });
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.finalScreen).toBe(false);                                     // the night in the deep woods comes next
    });
});

test.describe('level 5 (the night)', () => {
    test.describe.configure({ timeout: 90_000 });       // the scenes take their time
    const LN = landmarks(levelOf('night'));
    const platform = LN.PLATFORMS[0];
    const marshToad = LN.TOADS.findIndex(t => t.col === 232);
    const hollow = LN.HOLLOWS[0];
    /** Waits out a scene the cat walked into (they run by themselves). */
    const sceneDone = async (page: Page, script: string) => {
        await until(page, `s.cutscene !== null && s.cutscene.id === '${script}'`);
        await until(page, 's.cutscene === null', 30000);
    };

    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=night');        // the web is torn already (its opening plays only from a screen)
        await page.waitForFunction(n => window.__game?.getState().player?.onGround === true && window.__game.getState().levelNumber === n, levelOf('night'));
    });

    test('into the dark: over the first pit, under the first spider to the first mushrooms', async ({ page }) => {
        await runRight(page, at(39), { jumps: [20 * TILE], jumpMs: 400 });
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(38));
    });

    test('the first toads: over the pit, past the hedgehog, under the high ledge', async ({ page }) => {
        await startAt(page, 38, 15);
        await runRight(page, at(77), { meow: true, careful: true, jumps: [49 * TILE], jumpMs: 400 });
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(76));
    });

    test('spiders over the pits: the yarn ball, onto the ledge in the pit and on, past the spiders; the spiders\' climb', async ({ page }) => {
        test.setTimeout(60_000);
        await startAt(page, 76, 15);
        await runRight(page, 113 * TILE, { jumps: [79 * TILE, 88 * TILE, 93 * TILE, 101 * TILE], jumpMs: 400 });
        // The spiders' climb (2026-12-12): bait each spider (step under it and back), meow at it when it is down, climb while
        // it is scared: the trunk (col 117) onto the first step, the vine (col 124) onto the top; down the two ledges.
        await page.evaluate(async () => {
            const g = window.__game!, T = 16, s = () => g.getState(), p = () => s().player!;
            const until = async (what: string, f: () => boolean, ms = 6000) => {
                for (let t = 0; !f(); t += 16) {
                    if (t > ms || s().deaths > 0) throw new Error(`bot: ${what} at ${(p().x / T).toFixed(1)},${(p().y / T).toFixed(1)}`);
                    await g.wait(16);
                }
            };
            const spider = (col: number) => s().enemies.find(e => e.kind === 'spider' && Math.abs(e.x - col * T) < 12)!;
            const bait = async (col: number, baitX: number, backX: number) => {
                await until('waiting for the spider', () => spider(col).phase === 'hanging');
                g.hold(['right']); await until('under the spider', () => p().x > baitX * T); g.release(['right']);
                await until('the spider waking', () => spider(col).phase !== 'hanging', 1500);
                g.hold(['left']); await until('backing off', () => p().x < backX * T, 1500); g.release(['left']);
                await until('the spider down', () => spider(col).phase === 'holding', 3000);
                g.hold(['right']); await until('to the spider', () => Math.abs(spider(col).x - p().x) < 40, 2000); g.release(['right']);
                await g.press(['meow'], 50);
                await until('the spider scared', () => spider(col).scared, 600);
            };
            const climb = async (x: number, what: string) => {
                g.hold(['right']); await until(`to the ${what}`, () => p().x > x * T, 2000); g.release(['right']);
                g.hold(['up']); await until(`onto the ${what}`, () => p().climbing, 1500); await until(`up the ${what}`, () => !p().climbing, 4000);
                g.hold(['right']); await until(`over the ${what}'s top`, () => p().onGround, 2000); g.release(['up']); g.release(['right']);
            };
            const hop = async (to: number) => {
                g.hold(['right']); void g.press(['jump'], 250); await g.wait(60);
                await until(`hopping to ${to}`, () => { if (p().x >= to * T) g.release(['right']); return p().onGround; }, 3000);
                g.release(['right']); await g.wait(60);
            };
            await bait(117.5, 116.3, 115); await climb(117.3, 'trunk');
            await bait(124.5, 123.3, 121.5); await climb(124.3, 'vine');
            g.hold(['right']); await until('along the top', () => p().x > 130.8 * T); g.release(['right']);
            await hop(133.6);
            g.hold(['right']); await until('along the ledge', () => p().x > 134.6 * T, 800); g.release(['right']);
            await hop(136.6);
            g.hold(['right']); await until('along the ledge', () => p().x > 137.6 * T, 800); g.release(['right']);
            await hop(141);
        });
        await runRight(page, at(145));
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.player!.big).toBe(true);
        expect(s.checkpoint.x).toBe(at(144));
    });

    test('the toad puts the firefly out; by the cat\'s own eyes over the pit and past the hedgehog; its light back', async ({ page }) => {
        await startAt(page, 144, 15);
        // No scene: the toad licks as the cat runs by and the cat runs on in the dark; past the dark stretch its light is back.
        await runRight(page, at(157));                                          // past the toad, before the pit
        let s = await state(page);
        expect(s.firefly!.stunned).toBe(true);
        expect(s.firefly!.dark).toBe(true);
        expect(s.cutsceneLog.started).toEqual([]);
        await runRight(page, at(179), { meow: true, careful: true, jumps: [158 * TILE, 170 * TILE], jumpMs: 400 });
        await until(page, '!s.firefly.dark');
        s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.firefly!.stunned).toBe(false);
        expect(s.checkpoint.x).toBe(at(178));
    });

    test('the mushroom path (2026-12-12): wait for the firefly to scout it, then over the stones and the crumbling planks', async ({ page }) => {
        await startAt(page, 178, 15);
        await page.evaluate(async () => {
            const g = window.__game!, T = 16, s = () => g.getState(), p = () => s().player!;
            const until = async (what: string, f: () => boolean, ms = 12000) => {
                for (let t = 0; !f(); t += 16) {
                    if (t > ms || s().deaths > 0) throw new Error(`bot: ${what} at ${(p().x / T).toFixed(1)},${(p().y / T).toFixed(1)}`);
                    await g.wait(16);
                }
            };
            g.hold(['right']); await until('to the start', () => p().x > 181 * T); g.release(['right']);
            await until('the firefly off', () => s().firefly!.phase !== 'following', 4000);
            await until('the firefly back', () => s().firefly!.phase === 'following');
            if (!s().glows.filter(q => q.x > 183 * T && q.x < 208 * T).every(q => q.phase === 'lit')) throw new Error('bot: the stones\' mushrooms are not lit');
            g.hold(['right']); await until('to the edge', () => p().x > 182.3 * T); g.release(['right']);
            for (const to of [185.8, 189.6, 192.6, 196.6, 199.6, 202.6, 205.6, 210]) {
                g.hold(['right']); void g.press(['jump'], 350); await g.wait(60);
                await until(`hopping to ${to}`, () => { if (p().x >= to * T) g.release(['right']); return p().onGround; }, 3000);
                g.release(['right']); await g.wait(30);
            }
        });
        await runRight(page, at(215));
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(214));
    });

    test('the marsh: past the moths, over the rotten planks, the toad driven off, the flash shows the fish in the hollow tree, the raft', async ({ page }) => {
        await startAt(page, 214, 15);
        await runRight(page, 219.3 * TILE);                                     // to the water's edge (the cat slides a little)
        await jumpRight(page, 222.5 * TILE, 250);                                 // the first plank
        await jumpRight(page, 225.5 * TILE, 250);                                 // the second, a tile higher
        await jumpRight(page, 229 * TILE, 250);                                   // the far bank
        const toad = LN.TOADS[marshToad];
        await runRight(page, toad.x - 20);
        await page.evaluate(() => window.__game!.press(['claw'], 60));
        await until(page, `s.toads[${marshToad}].gone`);
        await until(page, '!s.firefly.dark', 5000);                             // in case its tongue was quicker
        await runRight(page, hollow.x - 8);
        expect((await state(page)).hollows[0].shown).toBe(false);
        await page.evaluate(() => window.__game!.press(['meow'], 60));          // the firefly flashes: the hollow shows
        await until(page, 's.hollows[0].shown');
        await page.evaluate(() => window.__game!.press(['jump'], 120));         // the fish sits in the hollow, over the cat
        await until(page, 's.treasures.found === 1');
        await until(page, 's.player.onGround');
        await runRight(page, 240.8 * TILE);
        await until(page, `s.player.onGround && s.platforms[0].x <= ${platform.x + 4}`);
        await jumpRight(page, platform.x);                                       // the raft is two tiles: steer only to its near edge
        expect((await state(page)).player!.y).toBeCloseTo(feet(13), 0);
        await until(page, `s.platforms[0].x >= ${platform.x + platform.width - 2 * TILE - 4}`);
        await jumpRight(page, 249 * TILE, 250);
        await runRight(page, at(250));
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.treasures.found).toBe(1);
        expect(s.checkpoint.x).toBe(at(249));
    });

    test('the toads\' pond (2026-12-12): a raft to the stump, the toad there driven off, a raft on past the toad on the bank', async ({ page }) => {
        await startAt(page, 249, 15);
        await page.evaluate(async () => {
            const g = window.__game!, T = 16, s = () => g.getState(), p = () => s().player!;
            const until = async (what: string, f: () => boolean, ms = 20000) => {
                for (let t = 0; !f(); t += 16) {
                    if (t > ms || s().deaths > 0) throw new Error(`bot: ${what} at ${(p().x / T).toFixed(1)},${(p().y / T).toFixed(1)}`);
                    // Meow at a toad ahead before it can lick the firefly.
                    for (const t of s().enemies) if (t.kind === 'toad' && !t.gone && !t.scared && s().meow.cooldownMs === 0 && t.x > p().x && t.x - p().x < 70) void g.press(['meow'], 50);
                    await g.wait(16);
                }
            };
            const r1 = () => s().platforms.find(q => q.x >= 252 * T && q.x < 265 * T)!, r2 = () => s().platforms.find(q => q.x >= 265.5 * T && q.x < 286 * T)!;
            g.hold(['right']); await until('to the pond', () => p().x > 251.4 * T); g.release(['right']);
            await until('waiting for the first raft', () => r1().x < 253.3 * T);
            g.hold(['right']); void g.press(['jump'], 200);
            await until('onto the first raft', () => { if (p().x > r1().x + 20) g.release(['right']); return p().onGround && p().y < 13 * T; }, 3000);
            g.release(['right']);
            await until('riding to the stump', () => r1().x + r1().width >= 263.8 * T);
            g.hold(['right']); await until('onto the stump', () => p().x > 264.6 * T, 2000); g.release(['right']);
            void g.press(['claw'], 50);                                           // the toad there, off for good
            await until('the toad gone', () => s().enemies.filter(e => e.kind === 'toad' && Math.abs(e.x - 264.5 * T) < 8).every(e => e.gone), 2000);
            await until('waiting for the second raft', () => r2().x < 266.3 * T);
            g.hold(['right']); await until('onto the second raft', () => p().x > 267.5 * T, 2000); g.release(['right']);
            await until('riding to the bank', () => r2().x + r2().width >= 279.8 * T);
            g.hold(['right']); await until('onto the bank', () => p().x > 282 * T && p().onGround, 3000); g.release(['right']);
        });
        await runRight(page, at(287));
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(286));
    });

    test('up the hill: the swarm comes and the night lifts; down at the shore the boat, the firefly on its lantern, on to the river', async ({ page }) => {
        await startAt(page, 286, 15);
        await runRight(page, at(299), { jumps: [290 * TILE, 293 * TILE, 296 * TILE], jumpMs: 400 });
        await sceneDone(page, 'swarm-lake');
        let s = await state(page);
        expect(s.swarm!.arrived).toBe(true);
        expect(s.nightStrength).toBe(0);
        await runRight(page, 307.3 * TILE);                                      // into the scene's zone (col 308)
        await until(page, "s.cutscene !== null && s.cutscene.id === 'boat-bird'");
        await until(page, "s.firefly !== null && s.firefly.phase === 'perched'", 30000);
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete', undefined, { timeout: 30000 });
        s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.finalScreen).toBe(false);
        await page.evaluate(ms => window.__game!.wait(ms), RESULTS.INPUT_DELAY_MS);
        await page.evaluate(() => window.__game!.press(['confirm'], 100));      // on: the story scene before the river, then the boat
        await skipStory(page);
        await page.waitForFunction(() => window.__game!.getState().river !== null, undefined, { timeout: 10000 });
    });
});

test.describe('level 6 (the river)', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=river');
        await page.waitForFunction(() => window.__game?.getState().river != null && window.__game.getState().hud !== null);
    });

    const sail = (page: Page, toZ: number, timeoutMs?: number) => page.evaluate(([z, t]) => window.__bot.sail(z, t), [toZ, timeoutMs] as const);
    const buoys = async (page: Page) => (await state(page)).river!.things.filter(t => t.type === 'buoy').map(t => t.z).sort((a, b) => a - b);
    /** From a buoy (or the start) to the next one without a crash. */
    const stretch = async (page: Page, from: number | null, to: number) => {
        if (from !== null) {
            await page.evaluate(z => window.__game!.teleport(0, z), from);
            await page.waitForFunction(z => window.__game!.getState().checkpoint.y === z, from);
        }
        await sail(page, to + 5);
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.y).toBe(to);
    };

    test('1: rocks, one at a time, then a pair', async ({ page }) => {
        const b = await buoys(page);
        await stretch(page, null, b[0]);
    });

    test('2: logs across the river (hop) and half logs beside rocks', async ({ page }) => {
        const b = await buoys(page);
        await stretch(page, b[0], b[1]);
    });

    test('3: currents, the first beaver, over the waterfall', async ({ page }) => {
        const b = await buoys(page);
        await stretch(page, b[1], b[2]);
        expect((await state(page)).river!.level).toBeLessThan(0);              // below the waterfall
    });

    test('4: fast water: the yarn ball, beavers, a current toward a rock', async ({ page }) => {
        const b = await buoys(page);
        await stretch(page, b[2], b[3]);
        expect((await state(page)).river!.big).toBe(true);
    });

    test('5: whirlpools', async ({ page }) => {
        const b = await buoys(page);
        await stretch(page, b[3], b[4]);
    });

    test('6: the finale, then the landing: on to the hill', async ({ page }) => {
        const b = await buoys(page);
        await page.evaluate(z => window.__game!.teleport(0, z), b[4]);
        await sail(page, Infinity);
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.finalScreen).toBe(false);                                     // the hill comes next (M15)
    });
});

test.describe('level 7 (the hill)', () => {
    test.describe.configure({ timeout: 90_000 });
    const HILL = levelOf('hill');
    const L7 = landmarks(HILL);
    const lift = L7.PLATFORMS.findIndex(p => p.vertical);
    const vine7 = (col: number) => L7.VINES.find(v => v.col === col)!;
    /** Meows at every owl's warning (or lock) while `on`: the owl gives up and keeps away a while. */
    const guard = (page: Page, on: boolean) => page.evaluate(o => window.__bot.guard(o), on);
    /** Climbs the climbable it is at (holding up) until its feet are above `row`. */
    const climbAbove = async (page: Page, row: number) => {
        await hold(page, ['up']);
        await until(page, 's.player.climbing');
        await until(page, `s.player.y < ${feet(row) - 6}`);
        await release(page, ['up']);
    };
    /** Off the climbable to the right onto the ground there (a little jump), until it stands above `row` + 1. */
    const hopRight = async (page: Page, row: number, jumpMs = 250) => {
        await hold(page, ['right']);
        await page.evaluate(ms => window.__game!.press(['jump'], ms), jumpMs);
        await until(page, `s.player.onGround && s.player.y < ${feet(row + 1)}`);
        await release(page, ['right']);
    };
    /** Walks left until its centre is at or left of `x`. */
    const walkLeft = async (page: Page, x: number) => {
        await hold(page, ['left']);
        await until(page, `s.player.x <= ${x}`);
        await release(page, ['left']);
    };
    const reached = async (page: Page, col: number) => {
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(col));
    };

    /** Index of the crow over `col` (horizontal: its path spans it; vertical: its column) in getState().enemies' crows. */
    const crowAt = (col: number) => L7.CROWS.findIndex(c => col >= c.col && col < c.col + c.width / TILE);
    const crowExpr = (i: number) => `s.enemies.filter(e => e.kind === 'crow')[${i}]`;
    /** Waits until the up-and-down crow over `col` is at the top of its way (the jump under it is clear). */
    const crowUp = async (page: Page, col: number) => {
        const i = crowAt(col);
        await until(page, `${crowExpr(i)}.y < ${L7.CROWS[i].y + 20}`, 15000);
    };

    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=hill');
        await page.waitForFunction(n => window.__game?.getState().player?.onGround === true && window.__game.getState().levelNumber === n, HILL);
    });

    test('the level: four checkpoints, a lift, a trunk and two vines, one golden fish, one yarn ball, five crows, four winds, the owl waiting on its tree', async () => {
        expect(L7.CHECKPOINTS.map(c => c.col)).toEqual([85, 122, 157, 210]);
        expect(L7.WINDS).toHaveLength(4);
        expect(L7.SPIKES.map(s => s.col)).toEqual([132, 215, 222]);             // the scree's pit, the ridge's gaps: a fall is the end
        expect(L7.CRUMBLES).toHaveLength(0);                                    // 2026-12-22: the pit's crumbles went
        expect(L7.PLATFORMS.map(p => p.vertical)).toEqual([true]);
        expect(L7.TRUNKS).toHaveLength(1);
        expect(L7.VINES.map(v => v.col)).toEqual([111, 235]);              // the rock wall's, the ravine's (in the wind)
        expect(L7.TREASURES).toHaveLength(1);
        expect(L7.YARNS).toHaveLength(1);
        expect(L7.CROWS.map(c => c.vertical)).toEqual([false, true, false, true, false]);
        expect(L7.OWL_SKY).toHaveLength(5);
        expect(L7.WAKE_PERCH).not.toBeNull();
        expect(L7.FEATHERS.length).toBeGreaterThan(50);
    });

    test('A: off the jetty, up the steps; the owl wakes on its tree; the hedgehog, the trunk, the clearing, the crow over the run, the gap, under the spruce', async ({ page }) => {
        test.setTimeout(120_000);
        await runRight(page, at(45), { jumps: [29.4 * TILE, 36.4 * TILE, 43.4 * TILE] });
        await until(page, "s.cutscene === null && s.cutsceneLog.ended.some(e => e.id === 'owl-wake')", 15000);
        expect((await state(page)).hillOwls.find(o => o.name === 'owl-wake')!.phase).not.toBe('perched');
        await guard(page, true);
        await runRight(page, L7.TRUNKS[0].x + 2, { meow: true });
        await climbAbove(page, 50);                                              // up the trunk, onto the clearing
        await hopRight(page, 50);
        await runRight(page, at(75.5));                                          // under the crow (it flies over the head)
        // A lull of the wind over the gap, and the crow off to the left (the jump past its end is clear).
        await until(page, `s.winds[0].phase === 'calm' && s.winds[0].elapsedMs < 1500 && ${crowExpr(crowAt(66))}.x < ${72 * TILE}`, 30000);
        await runRight(page, at(85.5), { jumps: [76.4 * TILE] });                // over the gap, up onto the spruce's platform
        await guard(page, false);
        await reached(page, 85);
    });

    test('B: over the gap with the crow in it, under the spruce, to the wall; up it: the vine, the gold, the golden fish, the lift', async ({ page }) => {
        test.setTimeout(120_000);
        await startAt(page, 85, 49);
        await guard(page, true);
        await runRight(page, at(91.5));
        await crowUp(page, 94);
        await runRight(page, at(114.5), { jumps: [92.4 * TILE, 103.4 * TILE, 109.4 * TILE] });
        const vine = vine7(111);
        await walkLeft(page, vine.x + 10);
        await climbAbove(page, 39);                                              // level with the first ledge: hop onto it
        await hopRight(page, 39, 150);
        await until(page, 's.points >= 12');                                     // the gold (and the two feathers on the vine)
        await hold(page, ['left', 'up']);                                        // back off its end onto the vine
        await until(page, 's.player.climbing');
        await release(page, ['left']);
        await until(page, "s.climb.lastLetGo === 'top'");                       // to the vine's top, pulled up beside the second ledge
        await release(page, ['up']);
        await hold(page, ['right']);
        await until(page, 's.treasures.found === 1');                             // into the crack in the wall
        await release(page, ['right']);
        await walkLeft(page, at(113));                                           // back to the ledge's end, by the lift
        await until(page, `s.platforms[${lift}].y >= ${L7.PLATFORMS[lift].y + L7.PLATFORMS[lift].height - TILE - 1} && s.player.onGround`);
        await hold(page, ['left']);                                              // a hop over the gap onto the lift: let go over it
        await page.evaluate(() => window.__game!.press(['jump'], 200));
        await until(page, `s.player.x <= ${L7.PLATFORMS[lift].x + L7.PLATFORMS[lift].width - 12}`);
        await release(page, ['left']);
        await until(page, 's.player.onGround');
        expect(Math.abs((await state(page)).player!.x - centre(L7.PLATFORMS[lift]))).toBeLessThan(L7.PLATFORMS[lift].width / 2);
        await until(page, `s.platforms[${lift}].y <= ${L7.PLATFORMS[lift].y + 1}`);   // up with it
        await runRight(page, at(122.5));
        await guard(page, false);
        await reached(page, 122);
        expect((await state(page)).treasures.found).toBe(1);
    });

    test('C: over the pit (spikes at its bottom), the yarn, the zigzag up (the gold off to the left), claw the snake; the owl over it all', async ({ page }) => {
        test.setTimeout(120_000);
        await startAt(page, 122, 27);
        await guard(page, true);
        await runRight(page, at(143), { jumps: [131.4 * TILE] });                // over the pit, up onto the scree floor, to the yarn
        await until(page, 's.player.big');
        await walkLeft(page, at(135) - 2);                                       // back, up left onto the first ledge
        await hold(page, ['left']);
        await page.evaluate(() => window.__game!.press(['jump'], 300));
        await until(page, `s.player.onGround && s.player.y < ${feet(24)}`);
        await until(page, `s.player.x <= ${at(126.5)}`);                        // the gold at its far end
        await release(page, ['left']);
        await runRight(page, at(146), { jumps: [132.4 * TILE, 145.3 * TILE] });  // up right onto the second ledge, along it
        await until(page, `s.player.onGround && s.player.y < ${feet(20)}`);
        await clawSnake(page, L7.snakeIndex(0));
        await runRight(page, at(157.5));
        await guard(page, false);
        await reached(page, 157);
    });

    test('D: the high meadow: under the crow, over the gap with the crow in it, the gap in the wind, past the crow, up the steps onto the ridge', async ({ page }) => {
        await startAt(page, 157, 19);
        await guard(page, true);
        await runRight(page, at(169.5));                                         // under the crow (it flies over the head)
        await crowUp(page, 172);
        await runRight(page, at(185.5), { jumps: [170.4 * TILE] });
        // A lull of the wind over the gap, and the crow off at the far end of its way.
        await until(page, `s.winds[1].phase === 'calm' && s.winds[1].elapsedMs < 1500 && ${crowExpr(crowAt(195))}.x > ${195 * TILE}`, 30000);
        await runRight(page, at(210.5), { jumps: [186.4 * TILE, 202.4 * TILE, 209.4 * TILE] });
        await guard(page, false);
        await reached(page, 210);
    });

    test('E: over the gaps (spikes at their bottom) in a lull of the wind, the owl kept off; down into the ravine, up its vine in a lull; the hilltop scene, the goal', async ({ page }) => {
        test.setTimeout(120_000);
        await startAt(page, 210, 13);
        await guard(page, true);
        await until(page, "s.winds[2].phase === 'calm' && s.winds[2].elapsedMs < 400");
        const vine = vine7(235);
        await runRight(page, vine.x + 6, { jumps: [214.3 * TILE, 221.4 * TILE] });   // over the gaps, off the ridge into the ravine
        await until(page, 's.player.onGround');
        await guard(page, false);
        // Up the vine in a lull of the ravine's wind (a gust would tear the cat off it), pulled up onto the summit.
        await until(page, "s.winds[3].phase === 'calm' && s.winds[3].elapsedMs < 400", 15000);
        await hold(page, ['up']);
        await until(page, "s.climb.lastLetGo === 'top'");
        await release(page, ['up']);
        await hold(page, ['right']);
        await until(page, "s.cutscene !== null && s.cutscene.id === 'hill-top'");
        await release(page, ['right']);
        await until(page, "s.scene === 'LevelComplete'", 40000);
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.finalScreen).toBe(false);                                         // the sled ride comes next (M16)
    });
});

test.describe('level 8 (the sled)', () => {
    test.describe.configure({ timeout: 60_000 });       // D rides ~22 s on an idle machine; under the full suite's load more
    const SLEDN = levelOf('sled');
    const LS = landmarks(SLEDN);
    const cps = LS.CHECKPOINTS.map(c => c.x + c.width / 2);
    const ride = (page: Page, toX: number, opts?: Parameters<Window['__bot']['ride']>[1]) =>
        page.evaluate(([x, o]) => window.__bot.ride(x, o), [toX, { lead: SLED_ANIMAL_LEAD, ...opts }] as const);
    /** From a section's start (`?play=sled&at=`) on the sled at rest, to the next checkpoint, without a crash. */
    const section = async (page: Page, at: string | null, to: number, opts?: Parameters<Window['__bot']['ride']>[1]) => {
        await page.goto(at ? `/?play=sled&at=${at}` : '/?play=sled');
        await page.waitForFunction(() => window.__game?.getState().sled?.onGround === true);
        await ride(page, to + 1, opts);
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBeCloseTo(to, -1);
    };

    /** Rides a section jumping every animal (no meow): none bumped, none scared. */
    const jumpingAnimals = async (page: Page) => {
        const log = (await state(page)).sled!.log;
        expect(log.crosserBumped).toBe(0);
        expect(log.crosserScared).toBe(0);
    };
    /** Rides the section of fork `n` (0-based) by its upper path: on the ledges (no fall to the lower path), back down. */
    const upperPath = async (page: Page, at: string, to: number, n: number) => {
        const kicker = LS.SLED_FORKS[n];
        await section(page, at, to, { fork: [kicker.from, kicker.to] });
    };

    test('three forks, eight animals, six checkpoints, a yarn ball before the last', () => {
        expect(LS.SLED_FORKS).toHaveLength(3);
        expect(LS.CHECKPOINTS).toHaveLength(6);
        expect(LS.CROSSERS.map(c => c.kind).sort()).toEqual(['deer', 'deer', 'deer', 'hare', 'hare', 'hare', 'hare', 'hare']);
        const yarns = LS.YARNS.map(y => y.x).sort((a, b) => a - b);
        expect(yarns.filter(x => x > cps[4] && x < cps[5])).toHaveLength(1);
    });

    test('A: the first slopes: a bump, the first rock, a stump, an even slope, a hare (jumped)', async ({ page }) => {
        await section(page, null, cps[0]);
        await jumpingAnimals(page);
    });

    test('A: the hare scared off by a meow instead', async ({ page }) => {
        await section(page, null, cps[0], { meow: true, hearPx: 120 });
        expect((await state(page)).sled!.log.crosserScared).toBe(1);
    });

    test('B: steep snow: two kickers over pits, ice, a low branch, a log, powder, a spruce past the landing', async ({ page }) => {
        await section(page, 'B', cps[1]);
    });

    test('C: the first fork, the lower path (no jump off the kicker): safe', async ({ page }) => {
        await section(page, 'C', cps[2]);
        expect((await state(page)).treasures.found).toBe(0);
    });

    test('C: the first fork, the upper path (a jump off the kicker): over the ledges, through the drift, the golden fish', async ({ page }) => {
        await upperPath(page, 'C', cps[2], 0);
        expect((await state(page)).treasures.found).toBe(1);
    });

    test('D: melting snow: grass and mud, snow caps, the yarn ball, a deer (jumped), a rock', async ({ page }) => {
        await section(page, 'D', cps[3]);
        expect((await state(page)).player!.big).toBe(true);
        await jumpingAnimals(page);
    });

    test('E: the second fork (lower: a hare), the forest: roots, the creek, a log, a deer', async ({ page }) => {
        test.setTimeout(60_000);
        await section(page, 'E', cps[4]);
        await jumpingAnimals(page);
    });

    test('E: the second fork, the upper path: ducking under a bowed spruce', async ({ page }) => {
        test.setTimeout(60_000);
        await upperPath(page, 'E', cps[4], 1);
        expect((await state(page)).sled!.log.ducks).toBeGreaterThan(0);
        await jumpingAnimals(page);
    });

    test('F: the third fork (lower: a hare), the gauntlet down a slope (duck, a rock, a hare, duck), the yarn ball', async ({ page }) => {
        test.setTimeout(60_000);
        await section(page, 'F', cps[5]);
        expect((await state(page)).player!.big).toBe(true);
        await jumpingAnimals(page);
    });

    test('G: two gauntlets of four (duck, a stump, a deer, a log; a pit; a rock, duck, a hare, a log), the last jump by the leaves, the goal', async ({ page }) => {
        test.setTimeout(90_000);
        await page.goto('/?play=sled&at=G');
        await page.waitForFunction(() => window.__game?.getState().sled?.onGround === true);
        await ride(page, LS.GOAL.x);
        await until(page, "s.cutscene !== null && s.cutscene.id === 'sled-end'");
        await until(page, "s.scene === 'LevelComplete'", 30000);
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.finalScreen).toBe(false);                                         // the dawn comes next
    });

    test('F: the third fork, the upper path, then the gauntlet', async ({ page }) => {
        test.setTimeout(60_000);
        await upperPath(page, 'F', cps[5], 2);
        await jumpingAnimals(page);
    });
});

test.describe('level 9 (the dawn)', () => {
    const N = LEVELS.findIndex(l => l.kind === 'platform' && l.sun) + 1;
    const L5 = landmarks(N);
    const lift = L5.PLATFORMS.findIndex(p => p.vertical);
    const raft = L5.PLATFORMS.findIndex(p => !p.vertical);
    // The two sections put in before the arena (2026-12-19): E's raft, F's lift (its two rafts come next).
    const raftE = L5.PLATFORMS.findIndex(p => !p.vertical && p.x >= at(203));
    const liftF = L5.PLATFORMS.findIndex(p => p.vertical && p.x >= at(243));
    // The big pit after the checkpoint at col 149 (26 columns put in at col 151, 2026-12-20): ledge, lift, two crumbles under a crow.
    const liftPit = L5.PLATFORMS.findIndex(p => p.vertical && p.x >= at(149));
    const pitCrumbles = L5.CRUMBLES.filter(k => k.x > at(149) && k.x < at(177));
    const pitCrow = L5.HEDGEHOGS.length + L5.CROWS.findIndex(c => !c.vertical && c.x > at(149));
    const boulder = L5.BOULDERS[0];
    const arena = L5.ARENA!;
    /** The hedgehog patrolling a column. */
    const hedgehogAt = (col: number) => L5.HEDGEHOGS.findIndex(h => h.col <= col && col < h.col + h.width / TILE);

    /** Walks to `x` (the cat's centre) and stops there. */
    const walkTo = (page: Page, x: number) => page.evaluate(async tx => {
        const g = window.__game!;
        const right = tx > g.getState().player!.x;
        g.hold([right ? 'right' : 'left']);
        try {
            for (let t = 0; right ? g.getState().player!.x < tx - 3 : g.getState().player!.x > tx + 3; t += 16) {
                if (t > 8000 || g.getState().player!.dying) throw new Error(`bot: walkTo ${(tx / 16).toFixed(1)} stuck at ${(g.getState().player!.x / 16).toFixed(1)}`);
                await g.wait(16);
            }
        } finally { g.release([right ? 'right' : 'left']); }
        await g.wait(120);
    }, x);

    /**
     * The owl boss, like a player: wait for the marked spot, run out of its way, and when its talons stick in the ground
     * walk up to it and claw; until it flees.
     */
    // The owl fight (reworked 2026-12-20): the shared bot in owlBot.ts dodges swoops and slams, keeps out from under the
    // cones (the arena is open) and claws the dazed owl, three lives of three claws.

    test.beforeEach(async ({ page }) => {
        test.setTimeout(90_000);
        await page.goto(`/?play=${N}`);
        await page.waitForFunction(n => window.__game?.getState().player?.onGround === true && window.__game.getState().levelNumber === n, N);
    });

    test('down from the hill: past three hedgehogs (two on one stretch), over two pits, the crow before the lift, up the cliff past the crow over it', async ({ page }) => {
        const L = L5.PLATFORMS[lift];
        // Two hedgehogs on the stretch after the first pit (2026-12-20): wait at its edge until the meow is ready and the near one
        // walks off to the right (it patrols right by the landing), then over, after it.
        const second = hedgehogAt(39);
        await runRight(page, 30.5 * TILE, { meow: true, careful: true });          // short of the edge: a backing-off bot must not slide in
        await until(page, `s.meow.cooldownMs === 0 && s.enemies[${second}].dir > 0 && s.enemies[${second}].x > ${38.5 * TILE}`, 15000);
        await runRight(page, at(39), { meow: true, careful: true, jumps: [33.4 * TILE] });
        await runRight(page, 47.5 * TILE, { meow: true, careful: true });
        await until(page, `s.enemies[${hedgehogAt(45)}].gone`);                  // clawed away
        await until(page, 's.meow.cooldownMs === 0');                             // a meow ready for the crow
        await runRight(page, L.x - 1.5 * TILE, { meow: true, jumps: [50.6 * TILE], jumpMs: 450 });
        const down = L.y + L.height - TILE;
        await until(page, `s.platforms[${lift}].y >= ${down - 1}`, 8000);       // the lift is down
        await jumpRight(page, L.x + 12, 200);
        await until(page, `s.platforms[${lift}].y <= ${L.y + 1}`, 6000);        // up
        // A crow back and forth over the cliff top (2026-12-20): a meow (recharged on the ride) sends it off; on past its feathers.
        await until(page, 's.meow.cooldownMs === 0', 8000);
        await runRight(page, at(75), { meow: true });
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(74));
    });

    test('down the crumbling planks, past the hedgehog, the boulder broken for the golden fish, over the mound; claw the snake, the yarn ball, up the tree onto the raft across the pit, past the crow', async ({ page }) => {
        const R = L5.PLATFORMS[raft];
        const tree = L5.TRUNKS.find(t => t.x > at(112) && t.x < R.x)!;           // the raft is too high to reach but from it (2026-12-20)
        await startAt(page, 74, 15 - 6);
        await runRight(page, 79.8 * TILE);
        for (const c of L5.CRUMBLES.filter(k => k.x < at(112))) await jumpRight(page, c.x + 0.5 * TILE, 250);
        await jumpRight(page, 91.5 * TILE, 200, true);                         // meows if the hedgehog walks up as it lands
        await runRight(page, boulder.x - 14, { meow: true, careful: true });
        await until(page, `s.enemies[${hedgehogAt(95)}].gone`, 4000);
        for (let i = 0; i < 3; i++) {                                            // claw it to pieces
            await page.evaluate(() => window.__game!.press(['claw'], 50));
            await page.evaluate(ms => window.__game!.wait(ms), CLAW.COOLDOWN_MS + 50);
        }
        expect((await state(page)).boulders[0].broken).toBe(true);
        await hold(page, ['right']);
        await until(page, 's.treasures.found === 1', 3000);
        await release(page, ['right']);
        await walkTo(page, boulder.x - 14);                                      // out of the room
        await jumpRight(page, boulder.x + 2 * TILE, 350);                        // onto the mound
        await runRight(page, at(112));                                           // off the mound (no checkpoint at col 112 since 2026-12-19)
        expect((await state(page)).treasures.found).toBe(1);
        await clawSnake(page, L5.snakeIndex(0));
        await runRight(page, tree.x + tree.width / 2 - 4);                       // the yarn ball on the way; up to the tree
        expect((await state(page)).player!.big).toBe(true);
        await hold(page, ['up']);
        await until(page, 's.player.climbing');
        await until(page, `s.player.y < ${R.y - TILE}`, 4000);                        // above the raft
        await until(page, `s.platforms[${raft}].x <= ${R.x + 4}`, 8000);
        await release(page, ['up']);
        await jumpRight(page, R.x + 1.5 * TILE, 250);
        await until(page, `s.platforms[${raft}].x >= ${R.x + R.width - 3 * TILE - 2}`, 4000);
        await jumpRight(page, R.x + R.width + TILE, 250);                         // off onto the far side
        await runRight(page, at(150), { meow: true });
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.treasures.found).toBe(1);
        expect(s.checkpoint.x).toBe(at(149));
    });

    test('the big pit: ledge, lift, two crumbles under the crow; claw the snake, past the hedgehog under the crow, over the pit; the hedgehog, the raft under the crow, the snake, the crumbling planks', async ({ page }) => {
        const R = L5.PLATFORMS[raftE];
        const P = L5.PLATFORMS[liftPit], [c1, c2] = pitCrumbles;
        await startAt(page, 149, 15);
        await runRight(page, 152.3 * TILE);                                     // to the pit's edge
        await jumpRight(page, 155.5 * TILE, 350);                                // onto the ledge
        await walkTo(page, 157.3 * TILE);
        await until(page, `s.platforms[${liftPit}].y >= ${P.y + P.height - TILE - 1}`, 8000);     // the lift is down
        await jumpRight(page, P.x + 12, 250);
        // Up on the lift (its upper half, level with the crumbles or above): when the crow flies off over the second crumble,
        // onto the first; off it (it holds half a second) once the crow is a tile past the second's left edge, flying away.
        await until(page, `s.platforms[${liftPit}].y <= ${P.y + 2 * TILE} && s.enemies[${pitCrow}].dir > 0`
            + ` && s.enemies[${pitCrow}].x >= ${c2.x} && s.enemies[${pitCrow}].x < ${c2.x + TILE}`, 40000);
        await jumpRight(page, c1.x + 0.5 * TILE, 250);
        await until(page, `s.enemies[${pitCrow}].dir > 0 && s.enemies[${pitCrow}].x >= ${c2.x + 1.3 * TILE}`, 450);
        await jumpRight(page, c2.x + 0.5 * TILE, 300);
        await runRight(page, at(172));                                           // off its end, down onto the floor
        await until(page, 's.player.onGround', 2000);
        await clawSnake(page, L5.snakeIndex(1));
        await runRight(page, at(204), { meow: true, careful: true, jumps: [198.5 * TILE], jumpMs: 350 });    // no checkpoint at col 177 (now 203) since 2026-12-19
        await runRight(page, R.x - 1.5 * TILE, { meow: true, careful: true });
        await until(page, `s.enemies[${hedgehogAt(209)}].gone`, 4000);
        await walkTo(page, R.x - TILE);
        await until(page, `s.platforms[${raftE}].x <= ${R.x + 4}`, 10000);
        await jumpRight(page, R.x + 1.5 * TILE, 200, true);
        await until(page, `s.platforms[${raftE}].x >= ${R.x + R.width - 3 * TILE - 2}`, 8000);
        await jumpRight(page, R.x + R.width + 0.5 * TILE, 200, true);             // off onto the far side, short of the snake
        await clawSnake(page, L5.snakeIndex(2));
        await runRight(page, 231.3 * TILE);                                     // to the edge
        for (const c of L5.CRUMBLES.filter(k => k.x > at(203))) await jumpRight(page, c.x + 0.5 * TILE, 250);
        await jumpRight(page, 239.5 * TILE, 250);
        await runRight(page, at(244));
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(243));
    });

    test('F: the lift up to the hedgehog on the shelf, two rafts past the crow, the snake', async ({ page }) => {
        const L = L5.PLATFORMS[liftF], R1 = L5.PLATFORMS[liftF + 1], R2 = L5.PLATFORMS[liftF + 2];
        const crow = L5.CROWS.findIndex(c => c.vertical && c.x > at(243));
        await startAt(page, 243, 15);
        await runRight(page, L.x - 1.5 * TILE);
        const down = L.y + L.height - TILE;
        await until(page, `s.platforms[${liftF}].y >= ${down - 1}`, 8000);       // the lift is down
        await jumpRight(page, L.x + 12, 200);
        await until(page, `s.platforms[${liftF}].y <= ${L.y + 1}`, 6000);        // up by the shelf
        await runRight(page, R1.x - 1.5 * TILE, { meow: true, careful: true });     // the hedgehog: meow, claw
        await until(page, `s.enemies[${hedgehogAt(254)}].gone`, 4000);
        await walkTo(page, R1.x - TILE);
        await until(page, `s.platforms[${liftF + 1}].x <= ${R1.x + 4}`, 10000);
        await jumpRight(page, R1.x + 1.5 * TILE, 150);
        // Ride raft 1 to its far end; when raft 2 waits at its near end below, the crow is up (or scared off): step down.
        await until(page, `s.platforms[${liftF + 1}].x >= ${R1.x + R1.width - 3 * TILE - 2} && s.platforms[${liftF + 2}].x <= ${R2.x + TILE}`
            + ` && (s.enemies[${L5.HEDGEHOGS.length + crow}].y < ${R1.y - 2 * TILE} || s.enemies[${L5.HEDGEHOGS.length + crow}].scared)`, 30000);
        await runRight(page, R2.x + 1.5 * TILE, { meow: true });
        await until(page, `s.player.onGround`, 2000);
        await until(page, `s.platforms[${liftF + 2}].x >= ${R2.x + R2.width - 3 * TILE - 2}`, 8000);
        await runRight(page, R2.x + R2.width + TILE);                             // down onto the ground
        await until(page, `s.player.onGround`, 2000);
        await clawSnake(page, L5.snakeIndex(3));
        await runRight(page, at(284), { meow: true });
        const s = await state(page);
        expect(s.deaths).toBe(0);
        expect(s.checkpoint.x).toBe(at(283));
    });

    test('the owl boss: the arena locks, dodge its swoops, cones and slams, three claws a life; then up the hill and home', async ({ page }) => {
        test.setTimeout(180_000);
        await startAt(page, 283, 15);
        await runRight(page, arena.x + 4 * TILE);
        await until(page, 's.boss.closed');
        await fightOwl(page);
        await skipOpening(page);                                                  // the finale with the bird (boss.spec plays it)
        await until(page, '!s.boss.closed');
        await runRight(page, arena.x + arena.width + 1.5 * TILE, { jumps: [arena.x + arena.width - 1.6 * TILE], jumpMs: 300 });     // onto the step
        await runRight(page, L5.GOAL.x - TILE, { jumps: [arena.x + arena.width + 2.2 * TILE], jumpMs: 300 });                       // up the hill
        await skipEpilogue(page);
        expect((await state(page)).deaths).toBe(0);
    });
});
