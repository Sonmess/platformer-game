import { test, expect, type Page } from '@playwright/test';
import { ASSETS, AUDIO, DEPTH, GAME, OWL_STRIKE, PLAYER, TILE, TOUCH, levelOf } from '../../src/config/constants';
import { fitScreen, touchLayout } from '../../src/core/touchLayout';
import { landmarks } from './landmarks';
import { RESTARTS } from './flow';

// The owl attacking from afar on the hill (M15 step 4): in an open stretch (Tiled `owl-sky`) it circles, hoots and aims
// at where the cat will be, locks that spot and swoops through it. Running on gets the cat hit, stopping or turning back
// after the lock gets it out, a meow while it aims scares it off for a while (too late during the swoop), a climbing cat
// is aimed at further up. Never outside the open, in a scene, or just after a respawn. Most tests put their own open
// stretch over the flat foot of the hill (`setOwlSky`), so they stay apart from the map.
// Cover and fairness (step 5): under a tree crown or an overhang at the lock (its line of attack blocked) it gives up;
// an arrow at the view's edge shows where it will come from; jumping off a climb gets out; a bot that turns back at every
// lock, or meows at every warning, crosses the open without a hit.
// 2026-12-22 (playtest: "it looks about to come, then vanishes"), as the dawn boss's swoop: it picks its side before it
// sets off (a cat under cover from both sides is not attacked at all), flies up off the view to the swoop's start
// (departing) and waits there aiming, the arrow on the owl itself; the side stays; a cat that runs under cover while it
// aims makes it give up, and it pulls away with the arrow on it (fading), never vanishing on the spot.

const HILL = levelOf('hill');
const L = landmarks(HILL);
const FOOT = 61;                                   // the foot's floor (row), flat from col 8 to 29
/** Phones held sideways (CSS px): iPhone SE, Galaxy S24, iPhone 15, a wide Android (M19 screenshots). */
const PHONES: [number, number][] = [[667, 375], [780, 360], [852, 393], [915, 412]];
const FOOT_SKY = { x: 8 * TILE, y: 50 * TILE, width: 22 * TILE, height: 11 * TILE };

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const owl = async (page: Page) => (await state(page)).owlStrike!;
const phase = (page: Page, p: string) => page.waitForFunction(want => window.__game!.getState().owlStrike?.phase === want, p);
type Key = 'left' | 'right' | 'up' | 'meow' | 'jump';
const hold = (page: Page, keys: Key[]) => page.evaluate(k => window.__game!.hold(k), keys);
const release = (page: Page, keys: Key[]) => page.evaluate(k => window.__game!.release(k), keys);
/** Stand the cat (its centre) at column `col` on the floor whose top is row `row`. */
const standAt = async (page: Page, col: number, row: number) => {
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [col * TILE, row * TILE - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => window.__game!.getState().player!.onGround);
};
const footSky = (page: Page) => page.evaluate(z => window.__game!.setOwlSky([z]), FOOT_SKY);
const alive = (page: Page) => page.waitForFunction(() => !window.__game!.getState().player!.dying);

test.beforeEach(async ({ page }) => {
    await page.goto('/?play=hill');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
});

test('the map has its open stretches away from the foot and the checkpoints; outside them the owl never comes', async ({ page }) => {
    const s = await state(page);
    expect(s.owlStrike!.zones).toEqual(L.OWL_SKY.map(({ x, y, width, height }) => ({ x, y, width, height })));
    expect(L.OWL_SKY.length).toBe(5);           // the clearing and the run on, on to the wall and up it, the scree, the meadow and the steps, the ridge (2026-12-18)
    const inside = (x: number, y: number) => L.OWL_SKY.some(z => x >= z.x && x <= z.x + z.width && y >= z.y && y <= z.y + z.height);
    expect(inside(L.SPAWN!.x, L.SPAWN!.y - 1)).toBe(false);
    for (const c of L.CHECKPOINTS) expect(inside(c.x + TILE / 2, c.y + c.height - 1)).toBe(false);
    await wait(page, OWL_STRIKE.PAUSE_MS + OWL_STRIKE.WARN_MS + 500);
    expect(await owl(page)).toMatchObject({ phase: 'away', shown: false, markVisible: false });
    // In one of the map's stretches it comes: circling high above the cat.
    await standAt(page, 56, 50);                                        // the clearing's floor
    await phase(page, 'circling');
    await wait(page, 1200);                                             // the camera catches up after the teleport up
    const o = await owl(page), p = (await state(page)).player!;
    expect(o.phase).toBe('circling');
    expect(o.shown).toBe(true);
    expect(o.y).toBeLessThan(p.y - 4 * TILE);
});

test('it hoots and aims at a cat standing still, then swoops through it (a life); back at the checkpoint it stays away a while', async ({ page }) => {
    await footSky(page);
    await standAt(page, 14, FOOT);
    await phase(page, 'warning');
    let s = await state(page);
    expect(s.sfx).toContain(AUDIO.SFX.HOOT.key);
    expect(s.owlStrike!.markVisible).toBe(true);
    expect(Math.abs(s.owlStrike!.target.x - s.player!.x)).toBeLessThan(4);
    expect(Math.abs(s.owlStrike!.target.y - s.player!.y)).toBeLessThan(4);
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    s = await state(page);
    expect(s.owlStrike).toMatchObject({ phase: 'swooping', struck: true });
    expect(s.lives).toBe(2);
    await alive(page);
    expect((await owl(page)).phase).toBe('resting');
    await standAt(page, 14, FOOT);                                   // straight back into the open
    await wait(page, OWL_STRIKE.RESPAWN_MS - 500);
    expect(['resting', 'circling']).toContain((await owl(page)).phase);
    expect((await state(page)).deaths).toBe(1);
});

test('a cat running on is hit; stopping at the lock gets it out, and so does turning back', async ({ page }) => {
    test.setTimeout(120_000);
    await footSky(page);
    const run = async (atLock: () => Promise<void>) => {
        await standAt(page, 9.5, FOOT);
        await phase(page, 'warning');
        await hold(page, ['right']);
        await phase(page, 'locked');
        const s = await state(page);
        expect(s.owlStrike!.target.x).toBeGreaterThan(s.player!.x + 4 * TILE);      // ahead of the running cat
        expect(s.owlStrike!.dir).toBe(1);                                            // from behind it
        await atLock();
        await page.waitForFunction(() => ['leaving', 'resting'].includes(window.__game!.getState().owlStrike!.phase));
        await release(page, ['left', 'right']);
        return (await state(page)).deaths;
    };
    expect(await run(async () => {})).toBe(1);                                       // ran on into it
    await alive(page);
    expect(await run(() => release(page, ['right']))).toBe(1);                       // stopped
    expect((await owl(page)).struck).toBe(false);
    expect(await run(async () => { await release(page, ['right']); await hold(page, ['left']); })).toBe(1);    // turned back
});

test('a climbing cat is aimed at further up the vine; stopping on it gets it out', async ({ page }) => {
    const sky = L.OWL_SKY[1], vine = L.VINES[0];                   // the vine up the rock wall (2026-12-18; the clearing's is gone)
    expect(vine.col).toBeGreaterThanOrEqual(sky.col);
    expect(vine.col).toBeLessThan(sky.col + sky.width / TILE);
    await standAt(page, vine.col + 0.5, vine.row + vine.height / TILE);
    await phase(page, 'warning');
    await hold(page, ['up']);
    await phase(page, 'locked');
    const s = await state(page);
    expect(s.player!.climbing).toBe(true);
    expect(s.owlStrike!.target.y).toBeLessThan(s.player!.y - 2 * TILE);
    expect(Math.abs(s.owlStrike!.target.x - s.player!.x)).toBeLessThan(4);
    await release(page, ['up']);
    await page.waitForFunction(() => window.__game!.getState().owlStrike!.phase === 'resting');
    expect((await state(page)).deaths).toBe(0);
    expect((await state(page)).player!.climbing).toBe(true);
});

test('a meow while it aims scares it off for longer than its rest; during the swoop it is too late', async ({ page }) => {
    test.setTimeout(90_000);
    await footSky(page);
    await standAt(page, 14, FOOT);
    await phase(page, 'warning');
    await page.evaluate(() => window.__game!.press(['meow'], 50));
    let o = await owl(page);
    expect(o).toMatchObject({ phase: 'leaving', scared: true, markVisible: false });
    await wait(page, OWL_STRIKE.LEAVE_MS + OWL_STRIKE.REST_MS + OWL_STRIKE.PAUSE_MS + OWL_STRIKE.WARN_MS);
    o = await owl(page);
    expect(o.phase).toBe('resting');                                              // a plain rest would be over by now
    await phase(page, 'circling');
    await phase(page, 'swooping');
    await page.evaluate(() => window.__game!.press(['meow'], 50));
    expect((await owl(page)).phase).toBe('swooping');
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
});

test('no attack during a scene: one starting while it aims makes it give up', async ({ page }) => {
    await footSky(page);
    await standAt(page, 14, FOOT);
    await phase(page, 'warning');
    expect(await page.evaluate(() => window.__game!.playCutscene('test-wait', [{ do: 'wait', ms: 6000 }]))).toBe(true);
    await wait(page, 100);
    expect(['leaving', 'resting']).toContain((await owl(page)).phase);
    await wait(page, 5500);
    const s = await state(page);
    expect(s.cutscene).not.toBeNull();
    expect(['resting', 'away']).toContain(s.owlStrike!.phase);
    expect(s.deaths).toBe(0);
});

test(`restarting the hill ${RESTARTS}× from its results leaves no owl behind: away, the map's stretches, the same listeners`, { tag: '@slow' }, async ({ page }) => {
    test.setTimeout(240_000);
    const snapshot = async () => {
        const s = await state(page);
        return { owl: { phase: s.owlStrike!.phase, shown: s.owlStrike!.shown, markVisible: s.owlStrike!.markVisible, zones: s.owlStrike!.zones },
            listeners: s.listeners, lives: s.lives, deaths: s.deaths };
    };
    await wait(page, 300);
    const first = await snapshot();
    for (let i = 0; i < RESTARTS; i++) {
        await standAt(page, 56, 50);                                    // dirty: the owl comes and aims (the clearing)
        await phase(page, 'warning');
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [L.GOAL.x, L.GOAL.y]);
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        await wait(page, 700);
        await page.evaluate(() => window.__game!.press(['replay'], 100));
        await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().player?.onGround === true);
        await wait(page, 300);
        expect(await snapshot(), `after restart ${i + 1}`).toEqual(first);
    }
});

test('under a tree crown or an overhang the owl never sets off; the map has both in its open stretches', async ({ page }) => {
    test.setTimeout(60_000);
    // Seven spruces (2026-12-18): two at the foot (no owl there), the clearing's, one over the checkpoint at col 85 (out of
    // the sky), one on the way to the wall, one on the meadow, one on the steps up to the ridge.
    expect(L.COVERS.length).toBe(7);
    const inSky = L.COVERS.filter(c => L.OWL_SKY.some(z => c.x >= z.x && c.x + c.width <= z.x + z.width && c.y >= z.y && c.y + c.height <= z.y + z.height));
    expect(inSky.length).toBe(4);
    expect((await owl(page)).covers).toEqual(L.COVERS.map(({ x, y, width, height }) => ({ x, y, width, height })));
    const crown = inSky[0];
    /** Stands there long past a pause: the owl circles on, never sets off (no hoot, no mark, no arrow). */
    const sheltered = async (col: number, row: number) => {
        await standAt(page, col, row);
        await phase(page, 'circling');
        const seen = await page.evaluate(async ms => {
            const g = window.__game!, phases = new Set<string>();
            for (let t = 0; t < ms; t += 50) { await g.wait(50); phases.add(g.getState().owlStrike!.phase); }
            return [...phases];
        }, OWL_STRIKE.PAUSE_MS * 2 + 1000);
        expect(seen).toEqual(['circling']);
        expect((await state(page)).sfx).not.toContain(AUDIO.SFX.HOOT.key);
    };
    await sheltered(crown.col + crown.width / TILE / 2, crown.row + crown.height / TILE);              // on the floor under it
    await sheltered(115.5, 33);                                       // under the overhang over the wall's second ledge
    expect((await state(page)).deaths).toBe(0);
});

test('a cat that runs under a crown while it aims makes it give up: a screech, ruffled, pulling away with the arrow on it', async ({ page }) => {
    const crown = L.COVERS.find(c => c.col === 57)!;                  // the clearing's spruce (cols 57–63)
    await standAt(page, crown.col - 1.5, crown.row + crown.height / TILE);      // just left of it, in the open, facing right
    await phase(page, 'warning');
    expect((await owl(page)).dir).toBe(1);                            // from behind (the left): that line is clear
    await hold(page, ['right']);                                      // under the crown
    await page.waitForFunction(x => window.__game!.getState().player!.x >= x, (crown.col + 3) * TILE);
    await release(page, ['right']);
    await phase(page, 'leaving');
    let s = await state(page);
    expect(s.owlStrike).toMatchObject({ gaveUp: true, markVisible: false });
    expect(s.owlStrike!.art.frame).toBe(ASSETS.OWL.frames.scared);         // ruffled, pulling up
    expect(s.owlStrike!.arrow).not.toBeNull();                        // off the view: the arrow still on it
    expect(s.sfx).toContain(AUDIO.SFX.SCREECH.key);
    await phase(page, 'resting');
    s = await state(page);
    expect(s.owlStrike!.arrow).toBeNull();
    expect(s.deaths).toBe(0);
});

test('it flies up off the view to where it will swoop from, behind the cat; the arrow at the view\'s edge points at it, the side stays', async ({ page }) => {
    await standAt(page, 68, 50);                                      // the run on from the clearing, facing right
    await phase(page, 'departing');
    expect((await state(page)).sfx).toContain(AUDIO.SFX.HOOT.key);    // the hoot as it sets off
    const o0 = await owl(page);
    await wait(page, 300);
    let o = await owl(page);
    expect(o.y).toBeLessThan(o0.y - 30);                              // up, out of the view
    await phase(page, 'warning');
    await wait(page, 100);
    o = await owl(page);
    expect(o.dir).toBe(1);
    expect(o.arrow).not.toBeNull();
    expect(o.arrow!.x).toBeLessThan(240);                             // up and to the left: behind the cat
    expect(['top', 'left']).toContain(o.arrow!.side);
    expect(o.art.eyes).toBe(true);                                    // owl eyes on it
    const v = (await state(page)).camera!;
    expect(Math.atan2(o.y - (v.scrollY + 135), o.x - (v.scrollX + 240))).toBeCloseTo(o.arrow!.angle, 1);    // toward the owl itself
    await page.evaluate(() => window.__game!.press(['left'], 120));   // turns round: the side stays
    await wait(page, 100);
    o = await owl(page);
    expect(o.phase).toBe('warning');
    expect(o.dir).toBe(1);
    expect(o.arrow!.x).toBeLessThan(240);
    await page.evaluate(() => window.__game!.press(['meow'], 60));    // sent off
    o = await owl(page);
    expect(o.phase).toBe('leaving');
    expect(o.arrow).not.toBeNull();                                   // pulling away, the arrow on it
    await phase(page, 'resting');
    expect((await state(page)).deaths).toBe(0);
});

test('on the map the arrow stays under the HUD row and clear of the touch buttons (facing either way, climbing)', async ({ page }) => {
    test.setTimeout(60_000);                                        // ~30 s on an idle machine: the default 30 s was too close
    // M15 step 11; since M19 the buttons sit by the screen's corners in CSS px, so their place in game px depends on the
    // phone: checked against the layouts of the phones of the M19 screenshots. Each attack is meowed off at the lock
    // (a scared owl stays away SCARED_MS: each spot waits that out).
    test.setTimeout(150_000);
    const circles = PHONES.flatMap(([w, h]) => {
        const L7 = touchLayout(TOUCH.SPEC, fitScreen(w, h, GAME.WIDTH, GAME.HEIGHT));
        return [L7.dpad, ...Object.values(L7.buttons)];
    });
    // In the open (2026-12-22: under the clearing's spruce, cols 57–63, it no longer sets off at all).
    const spots: [number, number, 'left' | 'right', boolean][] = [[70, 50, 'left', false], [66, 50, 'right', false], [116, 27, 'left', false], [L.VINES[0].col + 0.5, 45, 'right', true]];
    let seen = 0;
    for (const [col, row, face, climb] of spots) {
        await standAt(page, col, row);
        await page.evaluate(k => window.__game!.press([k], 60), face);
        // Climbing: only once it is about to set off (after a scared rest the cat would be up the vine, under the overhang).
        // Waits in game time (the scared rest is long).
        await page.evaluate(async ms => {
            const g = window.__game!;
            for (let o = g.getState().owlStrike!; !(o.phase === 'circling' && o.elapsedMs > ms); o = g.getState().owlStrike!) await g.wait(30);
        }, OWL_STRIKE.PAUSE_MS - 700);
        if (climb) await hold(page, ['up']);
        await page.evaluate(async () => {
            const g = window.__game!;
            while (!['departing', 'warning'].includes(g.getState().owlStrike!.phase)) await g.wait(30);
        });
        if (climb) await release(page, ['up']);
        const arrows = await page.evaluate(async () => {
            const g = window.__game!, out: { x: number; y: number; angle: number; side: string }[] = [];
            for (;;) {
                const o = g.getState().owlStrike!;
                if (o.arrow) out.push(o.arrow);
                if (o.phase !== 'departing' && o.phase !== 'warning') break;
                await g.wait(40);
            }
            return out;
        });
        await page.evaluate(() => window.__game!.press(['meow'], 80));
        await page.waitForFunction(() => ['leaving', 'resting'].includes(window.__game!.getState().owlStrike!.phase));
        for (const a of arrows) {
            seen++;
            if (a.side === 'top') expect(a.y).toBeCloseTo(OWL_STRIKE.ARROW_INSET_TOP_PX);
            expect(a.y).toBeGreaterThanOrEqual(OWL_STRIKE.ARROW_INSET_TOP_PX - 0.5);
            for (const c of circles) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(c.r + 20);     // eyes and pointer clear
        }
    }
    expect(seen).toBeGreaterThan(10);
    expect((await state(page)).deaths).toBe(0);
});

test('jumping off the vine at the lock gets the cat out', async ({ page }) => {
    const vine = L.VINES[0];
    await standAt(page, vine.col + 0.5, vine.row + vine.height / TILE);
    await phase(page, 'warning');
    await hold(page, ['up']);
    await phase(page, 'locked');
    await release(page, ['up']);
    await page.evaluate(() => window.__game!.press(['left', 'jump'], 250));
    await page.waitForFunction(() => window.__game!.getState().owlStrike!.phase === 'resting');
    const s = await state(page);
    expect(s.player!.climbing).toBe(false);
    expect(s.owlStrike!.struck).toBe(false);
    expect(s.deaths).toBe(0);
});

/**
 * A bot running back and forth over the foot; `react` acts on each phase the owl enters (0 = stop until the next phase).
 * Returns once `attacks` attacks are over.
 */
async function patrol (page: Page, attacks: number, react: (phase: string, dir: 1 | -1, x: number, target: number) => Promise<1 | -1 | 0>): Promise<void>
{
    let dir: 1 | -1 = 1, last = '', done = 0, stopped = false;
    await hold(page, ['right']);
    while (done < attacks) {
        const s = await state(page);
        if (s.deaths > 0) break;                                          // hit: the test fails on its deaths
        const p = s.owlStrike!.phase, x = s.player!.x;
        if (p !== last) {
            const want = await react(p, dir, x, s.owlStrike!.target.x);
            if (['leaving', 'resting'].includes(p) && ['warning', 'locked', 'swooping'].includes(last)) done++;
            last = p;
            if (want === 0) { stopped = true; await release(page, ['left', 'right']); }
            else if (want !== dir || stopped) { dir = want; stopped = false; await release(page, ['left', 'right']); await hold(page, [dir > 0 ? 'right' : 'left']); }
        }
        // Turn at the ends of the foot, but not while it swoops at the spot ahead (that would run back into it).
        const busy = p === 'locked' || p === 'swooping';
        if (!stopped && ((dir > 0 && x > (busy ? 29.4 : 27) * TILE) || (dir < 0 && x < (busy ? 8.6 : 10) * TILE))) {
            dir = dir > 0 ? -1 : 1;
            await release(page, ['left', 'right']);
            await hold(page, [dir > 0 ? 'right' : 'left']);
        }
        await wait(page, 30);
    }
    await release(page, ['left', 'right']);
}

test('a bot that runs away from the mark at every lock runs about the open through three attacks without a hit', async ({ page }) => {
    // 2026-12-22: away from the mark, not just back (a lock just after it turned at the foot's end has the mark on the cat,
    // and turning back then runs it into the end); with no room that way it stops (the mark is then ahead of it).
    test.setTimeout(120_000);
    await footSky(page);
    await standAt(page, 12, FOOT);
    await patrol(page, 3, async (p, dir, x, target) => {
        if (p !== 'locked') return dir;
        const away: 1 | -1 = target > x ? -1 : 1;
        const room = away > 0 ? 29 * TILE - x : x - 9 * TILE;              // the foot's flat ends
        if (room > 3 * TILE) return away;
        return Math.abs(target - x) > 3 * TILE ? 0 : (away > 0 ? -1 : 1);   // the mark ahead: stop; on it: off the other way
    });
    expect((await state(page)).deaths).toBe(0);
});

test('a bot that meows at every warning runs about the open through two attacks without a hit', async ({ page }) => {
    test.setTimeout(120_000);
    await footSky(page);
    await standAt(page, 12, FOOT);
    let scares = 0;
    await patrol(page, 2, async (p, dir) => {
        if (p === 'warning') await page.evaluate(() => window.__game!.press(['meow'], 50));
        if (p === 'leaving') scares++;
        return dir;
    });
    expect(scares).toBe(2);
    const s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.owlStrike!.scared).toBe(true);
});

test('its look follows the phase: a small silhouette behind the terrain, growing as it flies up off the view, talons out and tilted in the swoop; hoot and whoosh', async ({ page }) => {
    const F = ASSETS.OWL.frames, LK = OWL_STRIKE.LOOK;
    await footSky(page);
    await standAt(page, 9.5, FOOT);
    await phase(page, 'circling');
    await wait(page, 100);
    let o = await owl(page);
    expect(o.art).toMatchObject({ frame: F.far, scale: LK.FAR.SCALE, depth: LK.FAR.DEPTH, eyes: false });
    await page.waitForFunction(ms => { const o = window.__game!.getState().owlStrike!; return o.phase === 'departing' && o.elapsedMs > ms; }, LK.GROW_MS / 3);
    o = await owl(page);
    expect(F.fly).toContain(o.art.frame);                             // flapping up
    expect(o.art.scale).toBeGreaterThan(LK.FAR.SCALE);
    expect(o.art.scale).toBeLessThan(LK.NEAR.SCALE);
    await phase(page, 'warning');
    await hold(page, ['right']);                                      // runs, then turns back at the lock (a miss: it leaves in full)
    await phase(page, 'locked');
    await release(page, ['right']);
    await hold(page, ['left']);
    await page.waitForFunction(() => { const o = window.__game!.getState().owlStrike!; return o.phase === 'locked' && o.elapsedMs > 150; });
    o = await owl(page);
    expect(F.fly).toContain(o.art.frame);
    expect(o.art.depth).toBe(DEPTH.EFFECTS);
    expect(o.art.scale).toBe(LK.NEAR.SCALE);
    await page.waitForFunction(() => { const o = window.__game!.getState().owlStrike!; return o.phase === 'swooping' && o.elapsedMs > 60 && o.elapsedMs < 250; });
    o = await owl(page);
    expect(o.art).toMatchObject({ frame: F.swoop, scale: LK.NEAR.SCALE, flipX: false });
    expect(o.art.rotation).toBeGreaterThan(0.1);                      // nose down, coming in
    await phase(page, 'leaving');
    await release(page, ['left']);
    expect((await state(page)).deaths).toBe(0);
    await wait(page, OWL_STRIKE.LEAVE_MS * 0.75);
    o = await owl(page);
    expect(F.fly).toContain(o.art.frame);
    expect(o.art.alpha).toBeLessThan(0.7);
    const sfx = (await state(page)).sfx;
    expect(sfx).toEqual(expect.arrayContaining([AUDIO.SFX.HOOT.key, AUDIO.SFX.WHOOSH.key]));
});
