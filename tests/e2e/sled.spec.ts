import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { AUDIO, CROSSER, LEVEL, SLED, SLOPE, TILE, levelOf } from '../../src/config/constants';
import { landmarks, SLED_ANIMAL_LEAD } from './landmarks';
import { RESTARTS } from './flow';

// M16 step 3 (ADR 0022): the sled ride. The cat sits on a sled from the start (src/core/sled.ts); ← brakes, → pushes,
// the slopes pull it, it flies off edges and kickers and lands; the camera leads by its speed.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const sled = async (page: Page) => (await state(page)).sled!;
const SLED_N = levelOf('sled');
const L = landmarks(SLED_N);
const MAP = JSON.parse(readFileSync('src/levels/sled.json', 'utf8')) as { width: number; height: number; layers: { name: string; data?: number[] }[] };
const ground = MAP.layers.find(l => l.name === LEVEL.GROUND_LAYER)!.data!;
/** The row of a column's top tile (where the fork's upper path runs over the lower one: the upper's), null over a gap. */
const topRow = (col: number) => { for (let r = 0; r < MAP.height; r++) if (ground[r * MAP.width + col]) return r; return null; };
/** Columns of the map's pieces, read from the tiles (M16 step 11: the real map): the first kicker's gap (the first run of
 *  columns with no ground), the first long 1:2 slope (eight columns or more). */
const gapCols = Array.from({ length: MAP.width }, (_, c) => c).filter(c => topRow(c) === null);
const KICK_GAP = { from: gapCols[0], to: gapCols.find((c, i) => gapCols[i + 1] !== c + 1)! };
/** The pit by gauntlet 3 (the last gap but one; the last is by the leaves): its first gap column. */
const gapStarts = gapCols.filter((c, i) => gapCols[i - 1] !== c - 1);
const PIT = { from: gapStarts[gapStarts.length - 2] };
const halfSlope = (col: number) => { const p = SLOPE.PROFILES[ground[topRow(col)! * MAP.width + col]]; return p !== undefined && p[1] - p[0] === TILE / 2; };
const LONG_SLOPE = Array.from({ length: MAP.width }, (_, c) => c).find(c => Array.from({ length: 8 }, (_, i) => c + i).every(halfSlope))!;
/** Seven columns into the fifth checkpoint's flat (after a short 1:1 drop; read from the tiles and the checkpoint, so the
 *  spot follows the map). Since 2026-12-19 the foot by the leaves is too short for the specs that coast and stop, and the
 *  sixth checkpoint's flat has the yarn ball (a big cat would not lose a life). */
const lastCp = Math.floor(L.CHECKPOINTS[4].x / TILE);
let FLAT = lastCp;
while (topRow(FLAT - 1) === topRow(lastCp)) FLAT--;
const FOOT = FLAT + 7;


let problems: string[] = [];
test.beforeEach(({ page }) => {
    problems = [];
    page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver')) problems.push(m.text()); });
});
test.afterEach(() => expect(problems).toEqual([]));

async function riding (page: Page)
{
    await page.goto('/?play=sled');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Game' && window.__game.getState().sled?.onGround === true);
    await page.evaluate(() => window.__game!.wait(200));
}
/**
 * A small rider in the page (every frame): jumps when a rock, stump or log or a pit's edge is close ahead, holds ↓ while a branch is close
 * ahead or overhead; with `snow`, brakes (←) while a snow cap ahead is shaking, falling or lies on the track, and pushes
 * (→) while slower than a push goes; meows (X) at an animal on the track within most of its hearing (`meow` false: not).
 * With `jump` it also jumps an animal running along the track (2026-12-19), timed by how fast they close in
 * (`SLED_ANIMAL_LEAD`). Each can be left off. Runs until the level ends or the page goes.
 */
async function rider (page: Page, opts: { jump: boolean; duck: boolean; snow?: boolean; meow?: boolean; pits?: boolean })
{
    await page.evaluate(({ jump, duck, snow, meow, pits, pushSpeed, hearPx, lead }) => {
        const api = window.__game!;
        let ducking = false, braking = false, pushing = false;
        const tick = () => {
            const s = api.getState();
            if (s.scene === 'LevelComplete') return;
            const sl = s.sled;
            if (s.scene === 'Game' && sl && !s.player!.dying) {
                const front = sl.x + 9, back = sl.x - 9, v = Math.max(sl.vx, 40);
                const near = (t: { x: number; width: number }, ahead: number) => t.x - front < ahead && t.x + t.width > back;
                if (jump && sl.onGround && sl.things.some(t => ['rock', 'stump', 'log'].includes(t.kind) && t.x > front && near(t, v * 0.1 + 4))) api.press(['jump'], 50);
                if (jump && pits && sl.onGround && api.surfaceAt(front + v * 0.12) === null) api.press(['jump'], 50);      // the edge of a pit
                if (jump && sl.onGround && sl.crossers.some(c => {
                    if (c.phase !== 'entering' && c.phase !== 'running') return false;
                    const gap = c.x - c.width / 2 - front;
                    return gap > 0 && gap < (sl.vx - c.vx) * lead[c.kind as 'hare'] + 4 && Math.abs(c.y - sl.y) < 48;
                })) api.press(['jump'], 50);
                const wantDuck = duck && sl.things.some(t => t.kind === 'branch' && near(t, v * 0.25 + 4));
                if (wantDuck !== ducking) { if (wantDuck) api.hold(['down']); else api.release(['down']); ducking = wantDuck; }
                if (meow && s.meow.cooldownMs === 0 && sl.crossers.some(c => ['entering', 'running'].includes(c.phase) && c.x - front > 0 && c.x - front < hearPx)) api.press(['meow'], 50);
                if (snow) {
                    const wantBrake = sl.snowCaps.some(c => c.x > back && c.x - front < 240 && ['shaking', 'falling', 'pile'].includes(c.phase));
                    // Held again every frame (another press of the same key, e.g. the test's push-off, lets it go when it ends).
                    if (wantBrake) api.hold(['left']); else if (braking) api.release(['left']);
                    braking = wantBrake;
                    const wantPush = !wantBrake && sl.onGround && sl.speed < pushSpeed;
                    if (wantPush) api.hold(['right']); else if (pushing) api.release(['right']);
                    pushing = wantPush;
                }
            }
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }, { snow: false, meow: false, pits: true, ...opts, pushSpeed: SLED.PUSH_SPEED - 4, hearPx: CROSSER.HEAR_PX * 0.8, lead: SLED_ANIMAL_LEAD });
}
/** From the summit: pushed off for a second, then it rides. */
const pushOff = (page: Page) => page.evaluate(() => window.__game!.press(['right'], 1000));

/** The sled at rest at a column (on the ground there; the cat's centre is the teleport's y). */
async function placeAt (page: Page, col: number)
{
    const surface = (await page.evaluate(x => window.__game!.surfaceAt(x), col * TILE))!.y;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [col * TILE, surface - 7]);
    await page.waitForFunction(() => window.__game!.getState().sled!.onGround);
}

test('the cat starts on the sled at rest on the summit; it stays there until → pushes it, no faster than a push goes', async ({ page }) => {
    await riding(page);
    let s = await state(page);
    expect(s.levelNumber).toBe(SLED_N);
    expect(s.sled).toMatchObject({ onGround: true, speed: 0, angle: 0 });
    expect(s.sled!.x).toBeCloseTo(L.SPAWN!.x, 0);
    expect(s.sled!.y).toBeCloseTo(L.SPAWN!.y, 0);
    expect(s.sled!.log.boards).toBe(1);
    expect(s.player!.y + 7).toBeCloseTo(s.sled!.y, 0);                  // the hitbox sits on the runners
    await page.evaluate(() => window.__game!.wait(1000));
    expect((await sled(page)).x).toBeCloseTo(L.SPAWN!.x, 0);
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.evaluate(() => window.__game!.wait(400));
    s = await state(page);
    expect(s.sled!.pushing).toBe(true);
    expect(s.sled!.speed).toBeGreaterThan(0);
    expect(s.sled!.speed).toBeLessThanOrEqual(SLED.PUSH_SPEED);
    // Pushed on to the summit's edge, where the first slope pulls it on by itself, faster and faster.
    await page.waitForFunction(() => window.__game!.getState().sled!.angle > 0);
    await page.evaluate(() => window.__game!.release(['right']));
    const v0 = (await sled(page)).speed;
    await page.evaluate(() => window.__game!.wait(1500));
    s = await state(page);
    expect(s.sled!.speed).toBeGreaterThan(v0 + 25);                    // a 1:4 slope pulls gently (~25 px/s²)
    expect(s.sled!.speed).toBeGreaterThan(SLED.PUSH_SPEED);
    expect(s.sled!.pushing).toBe(false);
});

test('down the long slope it speeds up; ← brakes it; on the flat it coasts to a stop and → moves it again', async ({ page }) => {
    await riding(page);
    await page.evaluate(() => { window.__game!.setSledThings([]); window.__game!.setCrossers([]); });     // no branch or animal in the way
    await placeAt(page, LONG_SLOPE);
    await page.evaluate(() => window.__game!.wait(1000));
    const fast = await sled(page);
    expect(fast.angle).toBeGreaterThan(0);
    expect(fast.speed).toBeGreaterThan(50);
    await page.evaluate(() => window.__game!.hold(['left']));
    await page.evaluate(() => window.__game!.wait(300));
    const braked = await sled(page);
    expect(braked.braking).toBe(true);
    expect(braked.speed).toBeLessThan(fast.speed);
    expect(braked.log.brakes).toBe(1);
    await page.evaluate(() => window.__game!.release(['left']));
    // A flat: pushed a little, it stops by itself.
    await placeAt(page, FOOT);
    await page.evaluate(() => window.__game!.press(['right'], 600));
    expect((await sled(page)).speed).toBeGreaterThan(SLED.PUSH_SPEED / 2);
    await page.waitForFunction(() => window.__game!.getState().sled!.speed === 0);
    const stopped = await sled(page);
    expect(stopped.x).toBeGreaterThan(FOOT * TILE + TILE);
    await page.evaluate(() => window.__game!.wait(500));
    expect((await sled(page)).x).toBe(stopped.x);
});

test('from the summit it goes fast enough to fly off the kicker over the gap and land beyond it; the camera shows ~1 s ahead at speed', async ({ page }) => {
    await riding(page);
    await rider(page, { jump: true, duck: true, pits: false });          // the kicker alone carries it over
    await pushOff(page);
    let ahead = Infinity, fastest = 0;
    for (let i = 0; i < 400; i++) {
        await page.evaluate(() => window.__game!.wait(100));
        const s = await state(page);
        if (s.sled!.vx > 200) {
            ahead = Math.min(ahead, s.camera!.scrollX + s.camera!.width - s.sled!.x - s.sled!.vx * 1);
            fastest = Math.max(fastest, s.sled!.vx);
        }
        if (s.sled!.x > (KICK_GAP.to + 4) * TILE && s.sled!.onGround) break;
    }
    const s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.sled!.log.takeoffs).toBeGreaterThanOrEqual(1);
    expect(s.sled!.log.lands).toBeGreaterThanOrEqual(1);
    expect(s.sled!.onGround).toBe(true);
    expect(s.sled!.x).toBeGreaterThan((KICK_GAP.to + 4) * TILE);
    expect(fastest).toBeGreaterThan(200);
    expect(ahead).toBeGreaterThanOrEqual(0);               // what is a second away is in view
    expect(s.camera!.leadX).toBeGreaterThan(0);
});

test('into the gap: a life, and the cat is back on the sled at rest at the checkpoint', async ({ page }) => {
    await riding(page);
    const cp = [...L.CHECKPOINTS].sort((a, b) => a.x - b.x)[0];
    await placeAt(page, (cp.x + cp.width / 2) / TILE);     // at the first checkpoint: it counts
    await page.waitForFunction(x => window.__game!.getState().checkpoint.x === x, cp.x + cp.width / 2);
    const checkpoint = (await state(page)).checkpoint;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [(KICK_GAP.from + 2.5) * TILE, 22 * TILE]);
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().sled !== null);
    const s = await state(page);
    expect(s.sled).toMatchObject({ onGround: true, speed: 0 });
    expect(s.sled!.x).toBeCloseTo(checkpoint.x, 0);
    expect(s.sled!.log.boards).toBe(2);
    expect(s.lives).toBe(2);
});

test('the whole ride: pushed off the summit, jumping (the animals too), ducking, braking for snow, it reaches the goal (a bump trips it on the way)', { tag: '@slow' }, async ({ page }) => {
    test.setTimeout(180_000);
    await riding(page);
    expect((await sled(page)).things.map(t => t.kind).sort()).toEqual(L.SLED_THINGS.map(t => t.kind).sort());
    await rider(page, { jump: true, duck: true, snow: true });
    await pushOff(page);
    // Until the results show (keeping the sled's log as it rides: there is no sled once the level is done; and every sound
    // heard on the way, step 9: the sfx log keeps only the last few).
    const { log, heard } = (await (await page.waitForFunction(() => {
        const st = window.__game!.getState();
        const w = window as unknown as { sledLog?: unknown; heard?: Set<string> };
        if (st.sled) w.sledLog = st.sled.log;
        w.heard ??= new Set();
        for (const k of st.sfx) w.heard.add(k);
        return st.scene === 'LevelComplete' ? { log: w.sledLog, heard: [...w.heard] } : null;
    }, null, { timeout: 150_000, polling: 100 })).jsonValue()) as { log: NonNullable<Awaited<ReturnType<typeof sled>>>['log']; heard: string[] };
    const s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.coins).toBeGreaterThan(0);
    const rocks = L.SLED_THINGS.filter(t => ['rock', 'stump', 'log'].includes(t.kind)).length;
    expect(log.jumps).toBeGreaterThanOrEqual(rocks);
    expect(log.ducks).toBeGreaterThanOrEqual(L.SLED_THINGS.filter(t => t.kind === 'branch').length);
    expect(log.stumbles).toBe(L.SLED_THINGS.filter(t => t.kind === 'bump').length);
    expect(log.capShakes).toBe(L.SNOW_CAPS.length);
    expect(log.snowHits).toBe(0);
    expect(log.crosserEnters).toBe(L.CROSSERS.length);
    expect(log.crosserScared).toBe(0);                                 // all jumped
    expect(log.crosserBumped).toBe(0);
    expect(log.crashes).toBe(0);
    expect(log.surfaces.filter(k => k !== null)).toEqual(L.SLED_SURFACES.map(z => z.kind));            // in map order, left to right
    // Its sounds (step 9): the runners on snow and on the forest floor, jumps and landings in snow, the brake (for the snow
    // caps), the bump, the snow off the branches and its puff, the hare and the deer; no crash.
    const { SFX } = AUDIO;
    for (const k of [SFX.SWISH, SFX.RUSTLE, SFX.JUMP, SFX.SNOW_LAND, SFX.BRAKE, SFX.STUMBLE, SFX.SNOW_FALL, SFX.PUFF, SFX.HARE, SFX.HOOVES]) expect(heard, k.key).toContain(k.key);
    expect(heard).not.toContain(SFX.BONK.key);
});

test('without a jump the rock is a crash: a life, back on the sled where the run started (no checkpoint before it); jumping it, no crash', async ({ page }) => {
    await riding(page);
    const rock = L.SLED_THINGS.find(t => t.kind === 'rock')!;
    expect(L.CHECKPOINTS.every(c => c.x > rock.x)).toBe(true);           // a rock right after a checkpoint could not be jumped at a push's speed
    await pushOff(page);
    await page.waitForFunction(() => window.__game!.getState().deaths === 1, null, { timeout: 15_000 });
    let s = await state(page);
    expect(s.sled).toBeNull();                              // the cat is off it, dying
    expect(s.sfx.slice(-4)).toEqual(expect.arrayContaining([AUDIO.SFX.BONK.key, AUDIO.SFX.PUFF.key, AUDIO.SFX.DIE.key]));   // a knock, a puff of snow (step 9)
    expect(s.player!.x).toBeLessThan(rock.x + rock.width + 9);
    await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().sled !== null);
    s = await state(page);
    expect(s.lives).toBe(2);
    expect(s.sled).toMatchObject({ onGround: true, speed: 0 });
    expect(s.sled!.x).toBeCloseTo(L.SPAWN!.x, 0);
    expect(s.sled!.log.crashes).toBe(1);
    expect(s.player!.invulnerable).toBe(true);
    // Again, jumping it (a moment after the respawn: an arrow pressed in its very frame counts as held from before, ignored).
    await page.evaluate(() => window.__game!.wait(100));
    await rider(page, { jump: true, duck: false });
    await pushOff(page);
    await page.waitForFunction(x => (window.__game!.getState().sled?.x ?? 0) > x || window.__game!.getState().deaths > 1, rock.x + 3 * TILE, { timeout: 15_000 });
    s = await state(page);
    expect(s.deaths).toBe(1);
    expect(s.sled!.log.jumps).toBeGreaterThanOrEqual(1);
});

test('without ducking the branch is a crash; ducking under it, no crash', async ({ page }) => {
    await riding(page);
    const branch = L.SLED_THINGS.filter(t => t.kind === 'branch').sort((a, b) => a.x - b.x)[0];
    await placeAt(page, branch.x / TILE - 8);
    await rider(page, { jump: true, duck: false });
    await pushOff(page);
    await page.waitForFunction(() => window.__game!.getState().deaths === 1, null, { timeout: 20_000 });
    expect((await state(page)).player!.x).toBeGreaterThan(branch.x - 2 * TILE);
    expect((await state(page)).player!.x).toBeLessThan(branch.x + branch.width + TILE);
    await page.reload();
    await page.waitForFunction(() => window.__game?.getState().sled?.onGround === true);
    await placeAt(page, branch.x / TILE - 8);
    await rider(page, { jump: true, duck: true });
    await pushOff(page);
    await page.waitForFunction(x => (window.__game!.getState().sled?.x ?? 0) > x || window.__game!.getState().deaths > 0, branch.x + 3 * TILE, { timeout: 20_000 });
    const s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.sled!.log.ducks).toBeGreaterThanOrEqual(1);
});

test('a big cat only shrinks in a crash and rides on through the rock, blinking', async ({ page }) => {
    await riding(page);
    const rock = L.SLED_THINGS.find(t => t.kind === 'rock')!;
    await page.evaluate(() => (window.__game!.game.scene.getScene('Game') as unknown as { player: { grow(): void } }).player.grow());
    await pushOff(page);
    await page.waitForFunction(() => window.__game!.getState().sled!.log.crashes === 1, null, { timeout: 15_000 });
    let s = await state(page);
    expect(s.player!.big).toBe(false);
    expect(s.player!.invulnerable).toBe(true);
    expect(s.deaths).toBe(0);
    expect(s.lives).toBe(3);
    await page.waitForFunction(x => window.__game!.getState().sled!.x > x, rock.x + rock.width + TILE);
    s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.sled!.log.crashes).toBe(1);
});

// 2026-12-22 playtest: a big cat rode into the pit by gauntlet 3 (8 columns, 1 row down), hit its far side, only shrank
// and stuck inside the wall (the sled landed on a tile inside the face). A pit is the end even for a big cat.
test('into the pit\'s far side a big cat is down too, and a blinking one falls on down the pit: never stuck in the wall', async ({ page }) => {
    await riding(page);
    await page.evaluate(() => { window.__game!.setSledThings([]); window.__game!.setCrossers([]); });
    for (const blinking of [false, true]) {
        const deaths = (await state(page)).deaths;
        await placeAt(page, PIT.from - 22);                                  // down the slope before it: fast enough to hit the face
        await page.evaluate(() => (window.__game!.game.scene.getScene('Game') as unknown as { player: { grow(): void } }).player.grow());
        await page.evaluate(() => window.__game!.hold(['right']));
        if (blinking) {                                                      // shrunk at the edge: it blinks into the pit
            await page.waitForFunction(x => window.__game!.getState().sled!.x > x, PIT.from * TILE);
            await page.evaluate(() => (window.__game!.game.scene.getScene('Game') as unknown as { player: { shrink(): void } }).player.shrink());
        }
        await page.waitForFunction(n => window.__game!.getState().deaths > n, deaths, { timeout: 10_000 });
        await page.evaluate(() => window.__game!.release(['right']));
        const s = await state(page);
        expect(s.player!.dying).toBe(true);
        if (!blinking) expect(s.sled).toBeNull();                            // off the sled at the face, not later at the map's bottom
        await page.waitForFunction(() => !window.__game!.getState().player!.dying);
        expect((await state(page)).player!.big).toBe(false);
    }
});

test('a bump trips the sled: slower, the cat wobbles, no life lost; it trips again only after a respawn', async ({ page }) => {
    await riding(page);
    await page.evaluate(() => { window.__game!.setSledThings([]); window.__game!.setCrossers([]); });
    await placeAt(page, FOOT);
    const sx = (await sled(page)).x, y = (await sled(page)).y;
    await page.evaluate(([x, y]) => window.__game!.setSledThings([{ kind: 'bump', x: x + 40, y: y - 4, width: 10, height: 4 }]), [sx, y]);
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(() => window.__game!.getState().sled!.log.stumbles === 1);
    await page.evaluate(() => window.__game!.release(['right']));
    const s = await state(page);
    expect(s.sled!.stumbleMs).toBeGreaterThan(0);
    expect(s.sled!.speed).toBeLessThan(SLED.PUSH_SPEED * 0.75);
    expect(s.sled!.things[0].tripped).toBe(true);
    expect(s.deaths).toBe(0);
    await page.evaluate(ms => window.__game!.wait(ms), SLED.STUMBLE_MS + 100);
    expect((await sled(page)).stumbleMs).toBe(0);
});

test(`restarting the sled ride ${RESTARTS}× gives the same start: on the sled at rest on the summit`, { tag: '@slow' }, async ({ page }) => {
    test.setTimeout(120_000);
    await riding(page);
    const first = await state(page);
    for (let i = 0; i < RESTARTS; i++) {
        await page.evaluate(() => window.__game!.press(['right', 'down'], 300));
        await page.evaluate(() => { const g = window.__game!.game.scene.getScene('Game'); g.scene.restart(); });
        await page.waitForFunction(() => window.__game?.getState().sled?.onGround === true && window.__game.getState().sled!.speed === 0);
        await page.evaluate(() => window.__game!.wait(200));
        const s = await state(page);
        expect({ x: s.sled!.x, y: s.sled!.y, speed: s.sled!.speed, angle: s.sled!.angle, listeners: s.listeners }, `restart ${i + 1}`)
            .toEqual({ x: first.sled!.x, y: first.sled!.y, speed: 0, angle: 0, listeners: first.listeners });
        expect(s.sled!.things, `restart ${i + 1}`).toEqual(first.sled!.things);
        expect(s.sled!.ducking).toBe(false);
    }
});

// Step 6: surfaces and snow caps.

/** Its speed `ms` after starting at rest at the top of the long slope (things and snow caps off), on these surfaces. */
async function rollOn (page: Page, surfaces: { kind: 'ice' | 'powder' | 'mud'; left: number; right: number; top: number; bottom: number }[], ms: number)
{
    await page.evaluate(z => { window.__game!.setSledThings([]); window.__game!.setSnowCaps([]); window.__game!.setCrossers([]); window.__game!.setSledSurfaces(z); }, surfaces);
    await placeAt(page, LONG_SLOPE);
    await page.evaluate(m => window.__game!.wait(m), ms);
    return (await sled(page)).speed;
}

test('surfaces: the map has them; down the long slope ice is faster than snow and powder slower; riding onto one is told', async ({ page }) => {
    await riding(page);
    let s = await sled(page);
    expect(s.surfaces.map(z => z.kind)).toEqual(L.SLED_SURFACES.map(z => z.kind));
    expect(L.SLED_SURFACES.map(z => z.kind)).toEqual(expect.arrayContaining(['ice', 'powder']));
    const all = (kind: 'ice' | 'powder' | 'mud') => [{ kind, left: 0, right: MAP.width * TILE, top: 0, bottom: MAP.height * TILE }];
    const snow = await rollOn(page, [], 1200);
    const ice = await rollOn(page, all('ice'), 1200);
    const powder = await rollOn(page, all('powder'), 1200);
    expect(ice).toBeGreaterThan(snow + 15);
    expect(powder).toBeLessThan(snow - 15);
    s = await sled(page);
    expect(s.surfaceKind).toBe('powder');
    // From snow onto ice a little way down the slope: told once.
    const before = s.log.surfaces.length;
    await rollOn(page, [{ kind: 'ice', left: (LONG_SLOPE + 2) * TILE, right: (LONG_SLOPE + 4) * TILE, top: 0, bottom: MAP.height * TILE }], 1700);
    s = await sled(page);
    expect(s.log.surfaces.slice(before)).toEqual(['ice', null]);
});

test('a snow cap over a flat: riding on, the snow hits (a stumble, no life); braking at the shake, it lands ahead and is gone before the sled gets there', async ({ page }) => {
    await riding(page);
    // Down the 1:1 drop before the last checkpoint's flat, then coasting at a steady
    // speed: the cap is set off where the sled already coasts, so it lands as the sled gets there.
    const drop = Array.from({ length: 12 }, (_, i) => Math.floor(FOOT) - 12 + i).find(c => topRow(c) !== topRow(c + 1))!;
    const capX = (Math.floor(FOOT) + 7) * TILE + 8;
    const capY = (await page.evaluate(x => window.__game!.surfaceAt(x), capX))!.y - 5 * TILE;
    const cap = async () => {
        await page.evaluate(c => { window.__game!.setSledThings([]); window.__game!.setSledSurfaces([]); window.__game!.setCrossers([]); window.__game!.setSnowCaps([c]); }, { x: capX, y: capY });
        await placeAt(page, drop + 0.5);
    };
    // Riding on: hit.
    await cap();
    let s = await sled(page);
    expect(s.snowCaps).toHaveLength(1);
    expect(s.snowCaps[0].phase).toBe('hanging');
    const hits = s.log.snowHits;
    await page.waitForFunction(() => window.__game!.getState().sled!.snowCaps[0].phase === 'gone', null, { timeout: 10_000 });
    s = await sled(page);
    expect(s.log.snowHits).toBe(hits + 1);
    expect(s.stumbleMs).toBeGreaterThan(0);
    expect((await state(page)).deaths).toBe(0);
    // Braked to a stop (past the flat the track goes on down: rolling on, the sled would reach the last pit).
    await page.evaluate(() => window.__game!.hold(['left']));
    await page.waitForFunction(() => window.__game!.getState().sled!.speed === 0, null, { timeout: 10_000 });
    await page.evaluate(() => window.__game!.release(['left']));
    // Braking as soon as the branch shakes, until the snow has scattered: no hit; then pushed on past it.
    await cap();
    const shakes = (await sled(page)).log.capShakes;
    await page.waitForFunction(n => window.__game!.getState().sled!.log.capShakes > n, shakes, { timeout: 10_000 });
    expect((await sled(page)).x).toBeLessThan(capX - 4 * TILE);             // set off well ahead of the sled
    await page.evaluate(() => window.__game!.hold(['left']));
    await page.waitForFunction(() => window.__game!.getState().sled!.snowCaps[0].phase === 'gone', null, { timeout: 10_000 });
    await page.evaluate(() => window.__game!.release(['left']));
    expect((await sled(page)).x).toBeLessThan(capX);
    await page.evaluate(() => window.__game!.press(['right'], 4000));
    await page.waitForFunction(x => window.__game!.getState().sled!.x > x, capX + TILE, { timeout: 10_000 });
    s = await sled(page);
    expect(s.log.snowHits).toBe(hits + 1);
    expect(s.log.capLands).toBeGreaterThanOrEqual(1);
});

test('a snow cap hangs again after a respawn', async ({ page }) => {
    await riding(page);
    await page.evaluate(() => { window.__game!.setSledThings([]); window.__game!.setCrossers([]); });
    const col = LONG_SLOPE + 7;
    const y = (await page.evaluate(x => window.__game!.surfaceAt(x), col * TILE + 8))!.y - 5 * TILE;
    await page.evaluate(c => window.__game!.setSnowCaps([c]), { x: col * TILE + 8, y });
    // A rock past the cap, not jumped: a crash ends the life.
    const rockX = (col + 4) * TILE;
    const rockY = (await page.evaluate(x => window.__game!.surfaceAt(x), rockX + 6))!.y - 10;
    await page.evaluate(r => window.__game!.setSledThings([r]), { kind: 'rock' as const, x: rockX, y: rockY, width: 12, height: 10 });
    await placeAt(page, LONG_SLOPE);
    await page.waitForFunction(() => window.__game!.getState().sled!.snowCaps[0].phase !== 'hanging');
    await page.waitForFunction(() => window.__game!.getState().deaths === 1, null, { timeout: 15_000 });
    await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().sled !== null);
    expect((await sled(page)).snowCaps[0].phase).toBe('hanging');
});

// Step 7: animals crossing the track.

test('an animal on a flat: ridden into, a crash (a life; it leaps off unhurt and is back after the respawn); a meow in time sends it off', async ({ page }) => {
    await riding(page);
    const kinds = L.CROSSERS.map(c => c.kind);
    expect(kinds).toEqual(expect.arrayContaining(['hare', 'deer']));
    expect((await sled(page)).crossers.map(c => c.kind)).toEqual(kinds);
    // Down the 1:1 drop before the last checkpoint's flat, then coasting: the hare runs out well ahead and runs along the track.
    const drop = Array.from({ length: 12 }, (_, i) => Math.floor(FOOT) - 12 + i).find(c => topRow(c) !== topRow(c + 1))!;
    const hareX = (Math.floor(FOOT) + 6) * TILE + 8;
    const setUp = async () => {
        await page.evaluate(x => { const g = window.__game!; g.setSledThings([]); g.setSnowCaps([]); g.setSledSurfaces([]); g.setCrossers([{ kind: 'hare', x, y: 0 }]); }, hareX);
        await placeAt(page, drop + 0.5);
    };
    await setUp();
    let s = await sled(page);
    expect(s.crossers[0]).toMatchObject({ phase: 'waiting', scared: null });
    expect(s.crossers[0].y).toBeCloseTo((await page.evaluate(x => window.__game!.surfaceAt(x), hareX))!.y, 0);
    await page.waitForFunction(() => window.__game!.getState().sled!.crossers[0].phase === 'running', null, { timeout: 10_000 });
    expect((await sled(page)).x).toBeLessThan(hareX - 6 * TILE);           // it came out well ahead of the sled
    await page.waitForFunction(() => window.__game!.getState().deaths === 1, null, { timeout: 10_000 });
    await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().sled !== null);
    s = await sled(page);
    expect(s.log.crashes).toBe(1);
    expect(s.log.crosserBumped).toBe(1);
    expect(s.crossers[0]).toMatchObject({ phase: 'waiting', scared: null });     // back where it waited
    // Again, meowing once it is within hearing: off it goes, and the sled rides on past where it stood.
    await setUp();
    await page.waitForFunction(([x, hear]) => {
        const s = window.__game!.getState();
        return s.sled!.crossers[0].phase === 'running' && s.meow.cooldownMs === 0 && x - (s.sled!.x + 9) < hear;
    }, [hareX, CROSSER.HEAR_PX * 0.7], { timeout: 10_000 });
    await page.evaluate(() => window.__game!.press(['meow'], 50));
    await page.waitForFunction(() => window.__game!.getState().sled!.crossers[0].phase !== 'running');
    await page.waitForFunction(x => window.__game!.getState().sled!.x > x + 16, hareX, { timeout: 10_000 });
    s = await sled(page);
    expect(s.crossers[0].scared).toBe(true);
    expect(s.log.crosserScared).toBe(1);
    expect(s.log.crashes).toBe(1);
    expect((await state(page)).deaths).toBe(1);
});
