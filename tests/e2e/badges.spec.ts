import { test, expect, type Page } from '@playwright/test';
import { ASSETS, BADGES, CHASE, GAME, LEVEL, PLATFORM_LEVELS, PROGRESS, RIVER, RAINBOW_TRAIL, SETTINGS, SKINS, TILE, TITLE, TOAST, levelOf } from '../../src/config/constants';
import { BADGE_IDS } from '../../src/core/badges';
import { TEXTS } from '../../src/config/texts';
import { fishIds } from '../../src/core/badges';
import { readFileSync } from 'node:fs';
import { landmarks } from './landmarks';

// Badges (M18): the Badges system listens to the bus, keeps the earned ones under BADGES.STORAGE_KEY and announces them.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const stored = (page: Page) => page.evaluate(k => localStorage.getItem(k), BADGES.STORAGE_KEY);
const FIRST_PIT = { x: 51 * TILE, y: 12 * TILE };         // level 1's first pit (audio.spec.ts)
const ALL_FISH = fishIds(PLATFORM_LEVELS.map(l => ({ key: l.map, map: JSON.parse(readFileSync(`src/levels/${l.map}.json`, 'utf8')) as unknown })), LEVEL.OBJECT_LAYER, LEVEL.TREASURE_TYPE);

async function playing (page: Page)
{
    await page.waitForFunction(() => {
        const s = window.__game?.getState();
        return s?.hud != null && (s.player?.onGround === true || s.river != null);
    });
}

test('a first visit has no badges and stores none', async ({ page }) => {
    await page.goto('/?play');
    await playing(page);
    expect((await state(page)).badges.got).toEqual([]);
    expect(await stored(page)).toBeNull();
});

test('the first golden fish earns its badge, saved for good', async ({ page }) => {
    await page.goto('/?play');
    await playing(page);
    const fish = landmarks(1).TREASURES[0];
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [fish.x, fish.y]);
    await page.waitForFunction(() => window.__game!.getState().badges.got.includes('first-fish'));
    expect((await state(page)).badges.got).toEqual(['first-fish']);
    expect(JSON.parse((await stored(page))!)).toEqual({ v: BADGES.VERSION, got: ['first-fish'] });
    await page.reload();
    await playing(page);
    expect((await state(page)).badges.got).toEqual(['first-fish']);
});

test('fish found before badges existed earn their badges once, without asking', async ({ page }) => {
    await page.addInitScript(([tk, ids]) => {
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem(tk, ids); sessionStorage.setItem('seeded', '1'); }
    }, [PROGRESS.TREASURES_KEY, JSON.stringify(ALL_FISH)] as const);
    await page.goto('/?play');
    await playing(page);
    expect((await state(page)).badges.got).toEqual(['first-fish', 'all-fish']);
    expect(JSON.parse((await stored(page))!).got).toEqual(['first-fish', 'all-fish']);
});

test('the bear\'s run without losing a life earns "bear-clean"; a catch in it does not', async ({ page }) => {
    const finish = async () => {
        await page.evaluate(() => window.__game!.teleport(0, window.__game!.getState().chase!.length - 10));
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    };
    const start = async () => {
        await page.goto('/?play=bear');
        await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
        await page.evaluate(() => window.__game!.setChaseThings([{ type: 'checkpoint', z: 800 }]));   // no roots or bats in the way
    };
    await start();
    await finish();
    expect((await state(page)).deaths).toBe(0);
    expect((await state(page)).badges.got).toContain('bear-clean');

    await page.evaluate(() => window.__game!.clearBadges());
    await start();
    await page.evaluate(() => window.__game!.stumble());                       // two stumbles close together: caught
    await page.evaluate(m => window.__game!.wait(m), CHASE.BEAR.STUMBLE_MS + 100);
    await page.evaluate(() => window.__game!.stumble());
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    await page.waitForFunction(() => !window.__game!.getState().chase!.caught);
    await finish();
    expect((await state(page)).badges.got).toEqual([]);
});

test('the sled ride without losing a life earns "sled-clean" (2026-12-20)', async ({ page }) => {
    const L = landmarks(levelOf('sled'));
    await page.goto('/?play=sled');
    await playing(page);
    const surface = (await page.evaluate(x => window.__game!.surfaceAt(x), L.GOAL.x))!.y;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [L.GOAL.x, surface - 7]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    expect((await state(page)).deaths).toBe(0);
    expect((await state(page)).badges.got).toEqual(['sled-clean']);
});

test('the first death on the river earns "river-splash"; a death in the forest does not', async ({ page }) => {
    await page.goto('/?play');
    await playing(page);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [FIRST_PIT.x, FIRST_PIT.y]);
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    expect((await state(page)).badges.got).toEqual([]);

    await page.goto('/?play=river');
    await page.waitForFunction(() => window.__game?.getState().river != null && window.__game!.getState().hud !== null);
    await page.evaluate(() => window.__game!.teleport(0, 0));       // past the cast-off
    const rock = (await state(page)).river!.things.find(t => t.type === 'rock')!;
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [rock.x, rock.z - 60]);
    await page.waitForFunction(() => window.__game!.getState().badges.got.includes('river-splash'));
});

test('dev: ?badges=all earns every badge quietly (no popups), saved, so every cat can be worn (2026-12-20)', async ({ page }) => {
    await page.goto('/?badges=all&play');
    await playing(page);
    const s = await state(page);
    expect(s.badges.got).toEqual([...BADGE_IDS]);
    expect(s.badges).toMatchObject({ queue: [], toast: null });
    expect(JSON.parse((await stored(page))!).got).toEqual([...BADGE_IDS]);
    await page.goto('/?play');                                                  // saved: the parameter is not needed again
    await playing(page);
    expect((await state(page)).badges.got).toEqual([...BADGE_IDS]);
});

test('clearing the badges forgets them in the browser too', async ({ page }) => {
    await page.goto('/?play');
    await playing(page);
    expect(await page.evaluate(() => window.__game!.grantBadge(['nine-lives', 'home-hard']))).toEqual(['home-hard', 'nine-lives']);
    expect(await page.evaluate(() => window.__game!.grantBadge(['nine-lives']))).toEqual([]);
    expect(JSON.parse((await stored(page))!).got).toEqual(['home-hard', 'nine-lives']);
    await page.evaluate(() => window.__game!.clearBadges());
    expect((await state(page)).badges.got).toEqual([]);
    expect(await stored(page)).toBeNull();
});

// ── The popup (M18 step 2) ─────────────────────────────────────────────────────────────────────

const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const toastShown = (page: Page, id: string) => page.waitForFunction(i => window.__game!.getState().badges.toast?.id === i, id);

async function clickAt (page: Page, x: number, y: number)
{
    const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    await page.mouse.click(r.x + x * r.w / GAME.WIDTH, r.y + y * r.h / GAME.HEIGHT);
    await wait(page, 80);
}

test('two badges at once: one popup after the other, each with the trill; a click closes one early', async ({ page }) => {
    await page.goto('/?play');
    await playing(page);
    await page.evaluate(() => window.__game!.grantBadge(['nine-lives', 'first-fish']));
    await toastShown(page, 'first-fish');
    let s = await state(page);
    expect(s.badges.queue).toEqual(['nine-lives']);
    expect(s.badges.toast!.lines).toEqual([TEXTS.sk.badges.TOAST, TEXTS.sk.badges.LIST['first-fish'].title]);
    expect(s.sfx.filter(k => k === 'sfx-badge')).toHaveLength(1);
    await page.waitForFunction(() => window.__game!.getState().badges.toast?.phase === 'hold');
    const t = (await state(page)).badges.toast!;
    expect(t.x).toBe(TOAST.X);
    expect(t.width).toBeLessThanOrEqual(TOAST.MAX_W);
    await wait(page, TOAST.HOLD_MS / 2);
    expect((await state(page)).badges.toast!.id).toBe('first-fish');         // still there
    await toastShown(page, 'nine-lives');                                     // then the next one, by itself
    s = await state(page);
    expect(s.sfx.filter(k => k === 'sfx-badge')).toHaveLength(2);
    await page.waitForFunction(() => window.__game!.getState().badges.toast?.phase === 'hold');
    const tap = (await state(page)).taps.Toast.badge;
    await clickAt(page, tap.x, tap.y);
    expect((await state(page)).badges.toast?.phase ?? 'gone').not.toBe('hold');
    await wait(page, TOAST.OUT_MS + 100);
    expect((await state(page)).badges.toast).toBeNull();
});

test('the popup waits while the pause is open, and on the title until a level starts', async ({ page }) => {
    await page.goto('/?play');
    await playing(page);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__game!.getState().pause !== null);
    await page.evaluate(() => window.__game!.grantBadge(['nine-lives']));
    await wait(page, 600);
    let s = await state(page);
    expect(s.badges.toast).toBeNull();
    expect(s.badges.queue).toEqual(['nine-lives']);
    await page.keyboard.press('Escape');
    await toastShown(page, 'nine-lives');

    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await page.evaluate(() => window.__game!.grantBadge(['first-fish']));
    await wait(page, 600);
    s = await state(page);
    expect(s.badges.toast).toBeNull();
    expect(s.badges.queue).toEqual(['first-fish']);
    expect(s.sfx).not.toContain('sfx-badge');
    // (Building the level from the title can keep the page busy for seconds here: the popup may come and go meanwhile.)
    await page.evaluate(() => window.__game!.game.scene.getScene('Title')!.scene.start('Game', { level: 1, entry: 'new', skipOpening: true }));
    await page.waitForFunction(() => { const s = window.__game!.getState(); return s.scene === 'Game' && s.badges.queue.length === 0 && s.sfx.includes('sfx-badge'); });
});

test('the popup waits while a little scene plays in the level', async ({ page }) => {
    await page.goto('/?play');
    await playing(page);
    expect(await page.evaluate(() => window.__game!.playCutscene('test-wait', [{ do: 'wait', ms: 1500 }]))).toBe(true);
    await page.evaluate(() => window.__game!.grantBadge(['nine-lives']));
    await wait(page, 800);
    expect((await state(page)).badges.toast).toBeNull();
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
    await toastShown(page, 'nine-lives');
});

test('on the results screen the popup keeps clear of the results', async ({ page }) => {
    await page.goto('/?play');
    await playing(page);
    const { GOAL } = landmarks(1);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await wait(page, 1500);                                                   // the results counted up
    await page.evaluate(() => window.__game!.grantBadge(['bear-clean']));     // the longest title (two lines)
    await page.waitForFunction(() => window.__game!.getState().badges.toast?.phase === 'hold');
    const t = (await state(page)).badges.toast!;
    const boxes = await page.evaluate(() => window.__game!.texts());
    const over = boxes.filter(b => b.scene === 'LevelComplete' && b.left < t.x + t.width && t.x < b.right && b.top < t.y + t.height && t.y < b.bottom);
    expect(over.map(b => b.text)).toEqual([]);
});

for (const language of ['sk', 'en'] as const) {
    test.describe(`popup texts (${language})`, () => {
        test.use({ locale: language === 'sk' ? 'sk-SK' : 'en-US' });

        test('every badge title fits its popup, inside the screen', async ({ page }) => {
            test.setTimeout(90_000);
            await page.goto('/?play');
            await playing(page);
            const out: string[] = [];
            for (const id of BADGE_IDS) {
                await page.evaluate(i => window.__game!.grantBadge([i as never]), id);
                await page.waitForFunction(i => { const t = window.__game!.getState().badges.toast; return t?.id === i && t.phase === 'hold'; }, id);
                const t = (await state(page)).badges.toast!;
                const boxes = (await page.evaluate(() => window.__game!.texts())).filter(b => b.scene === 'Toast');
                expect(boxes.map(b => b.text).join(' ').replace(/\s+/g, ' ')).toContain(TEXTS[language].badges.LIST[id].title.split(' ')[0]);
                if (t.width > TOAST.MAX_W || t.x + t.width > GAME.WIDTH) out.push(`${id}: ${t.width} px wide`);
                for (const b of boxes) {
                    if (b.left < t.x - 0.5 || b.right > t.x + t.width + 0.5 || b.top < t.y - 0.5 || b.bottom > t.y + t.height + 0.5) out.push(`${id}: "${b.text}" sticks out`);
                }
                await page.evaluate(() => (window.__game!.game.scene.getScene('Toast') as unknown as { close(): void }).close());
                await page.waitForFunction(() => window.__game!.getState().badges.toast === null);
            }
            expect(out).toEqual([]);
        });
    });
}

// ── The Badges screen and the cats (M18 steps 3–4) ─────────────────────────────────────────────

const key = async (page: Page, k: string) => { await page.keyboard.press(k); await wait(page, 80); };

/** Pixels of `hex` in the texture `key` as it is now (its source, all frames). */
const pixels = (page: Page, texture: string, hex: string) => page.evaluate(([k, h]) => {
    const img = window.__game!.game.textures.get(k).source[0].image as CanvasImageSource & { width: number; height: number };
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data, n = parseInt(h.slice(1), 16);
    let count = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] && ((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) === n) count++;
    return count;
}, [texture, hex] as const);
const CAT_TEXTURES = [ASSETS.CAT.idle.key, ASSETS.CAT.run.key, ASSETS.CAT.head.key, ASSETS.PORTRAIT_CAT.key, CHASE.ART.CAT.key, RIVER.ART.BOAT.key];

async function openBadges (page: Page)
{
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, 400);
    await key(page, 'ArrowUp');
    await key(page, 'ArrowUp');                                                // About is last, Badges before it
    expect((await state(page)).title!.menu.item).toBe('badges');
    await key(page, 'Enter');
    expect((await state(page)).title!.menu.screen).toBe('badges');
}

test('the Badges screen: the count, every title, the chosen one\'s description and reward; ← → turn to the cats', async ({ page }) => {
    await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } },
        [BADGES.STORAGE_KEY, JSON.stringify({ v: 1, got: ['first-fish', 'bear-clean'] })] as const);
    await openBadges(page);
    const T = TEXTS.sk.badges;
    let b = (await state(page)).title!.badges!;
    expect(b).toMatchObject({ page: 'badges', row: 0, top: 0 });
    const inView = BADGE_IDS.slice(0, TITLE.BADGES.LIST.SHOWN);
    expect(b.lines).toEqual(expect.arrayContaining([...inView.map(id => T.LIST[id].title), T.LIST['bear-clean'].text, T.reward(T.SKINS.ginger)]));
    expect(b.lines).not.toContain(T.LIST[BADGE_IDS[TITLE.BADGES.LIST.SHOWN]].title);      // below the view: the list scrolls
    expect((await state(page)).title!.screenLines).toContain(T.heading(2, BADGE_IDS.length));
    await key(page, 'ArrowDown');
    b = (await state(page)).title!.badges!;
    expect(b.row).toBe(1);
    expect(b.lines).toContain(T.LIST[BADGE_IDS[1]].text);
    await key(page, 'ArrowRight');
    b = (await state(page)).title!.badges!;
    expect(b).toMatchObject({ page: 'rewards', row: 0 });
    expect(b.lines).toEqual([T.SKINS.grey, T.WORN, T.SKINS.ginger, T.SKINS.brown, T.lockedSkin(T.LIST['home-easy'].title),
        T.SKINS.siamese, T.lockedSkin(T.LIST['home-normal'].title), T.SKINS.tuxedo, T.lockedSkin(T.LIST['home-hard'].title)]);
    await key(page, 'Escape');
    expect((await state(page)).title!.menu).toEqual({ screen: 'menu', item: 'badges' });
});

for (const language of ['sk', 'en'] as const) {
    test.describe(`the Badges screen (${language})`, () => {
        test.use({ locale: language === 'sk' ? 'sk-SK' : 'en-US' });

        test('every row: the titles keep left of the description, which keeps inside its column above the hint; the cats\' lines fit (2026-12-20)', async ({ page }) => {
            const B = TITLE.BADGES, D = B.DESC, T = TEXTS[language].badges;
            await openBadges(page);
            const out: string[] = [];
            const boxes = async () => (await page.evaluate(() => window.__game!.texts())).filter(b => b.scene === 'Title');
            const hintTop = async () => (await boxes()).find(b => b.text === (T.HINT))!.top;
            for (let i = 0; i < BADGE_IDS.length; i++) {
                const id = BADGE_IDS[i];
                const all = await boxes(), hint = await hintTop();
                const listed = all.filter(b => b.left < D.LEFT && Object.values(T.LIST).some(l => l.title === b.text));
                for (const b of listed) if (b.right > D.LEFT - 4) out.push(`${id}: list title "${b.text}" reaches ${b.right.toFixed(0)}`);
                for (const b of all.filter(b => b.left >= D.LEFT - 0.5)) {
                    if (b.text === TEXTS[language].title.BACK) continue;
                    if (b.right > D.RIGHT + 0.5 || b.bottom > hint - 2) out.push(`${id}: "${b.text}" sticks out (${b.right.toFixed(0)}, ${b.bottom.toFixed(0)})`);
                }
                await key(page, 'ArrowDown');
            }
            await key(page, 'ArrowRight');
            const hint = (await boxes()).find(b => b.text === T.HINT_REWARDS)!.top;
            for (const b of await boxes()) {
                if (b.text === TEXTS[language].title.BACK || b.text === T.HINT_REWARDS) continue;
                if (b.right > D.RIGHT + 0.5 || b.bottom > hint - 2) out.push(`rewards: "${b.text}" sticks out (${b.right.toFixed(0)}, ${b.bottom.toFixed(0)})`);
            }
            expect(out).toEqual([]);
        });
    });
}

test('the badge list scrolls: moving past the view, the wheel, a drag and the arrows; only rows in view are shown and tappable (2026-12-20)', async ({ page }) => {
    const L = TITLE.BADGES.LIST, T = TEXTS.sk.badges, last = BADGE_IDS.length - 1;
    await openBadges(page);
    const badgesNow = async () => (await state(page)).title!.badges!;
    const taps = async () => (await state(page)).taps.Title ?? {};
    expect(Object.keys(await taps())).toEqual(expect.arrayContaining(['badges-down', 'badge-bear-clean']));
    expect(Object.keys(await taps())).not.toContain('badges-up');
    expect(Object.keys(await taps())).not.toContain(`badge-${BADGE_IDS[L.SHOWN]}`);
    for (let i = 0; i < L.SHOWN; i++) await key(page, 'ArrowDown');
    expect(await badgesNow()).toMatchObject({ row: L.SHOWN, top: 1 });
    expect((await badgesNow()).lines).toContain(T.LIST[BADGE_IDS[L.SHOWN]].title);
    expect((await badgesNow()).lines).not.toContain(T.LIST[BADGE_IDS[0]].title);
    await key(page, 'ArrowUp');
    await key(page, 'ArrowUp');                                                   // inside the view: no scrolling
    expect(await badgesNow()).toMatchObject({ row: L.SHOWN - 2, top: 1 });
    // The arrows: up scrolls back to the start.
    const up = (await taps())['badges-up'];
    const box = (await page.locator('canvas').first().boundingBox())!, scale = box.width / GAME.WIDTH;
    await page.mouse.click(box.x + up.x * scale, box.y + up.y * scale);
    await wait(page, 80);
    expect((await badgesNow()).top).toBe(0);
    // The mouse wheel over the list scrolls to the end; the chosen row stays in view.
    await page.mouse.move(box.x + 100 * scale, box.y + (L.FIRST_Y + L.STEP) * scale);
    for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, 100); await wait(page, 60); }
    let b = await badgesNow();
    expect(b.top).toBe(BADGE_IDS.length - L.SHOWN);
    expect(b.row).toBeGreaterThanOrEqual(b.top);
    expect((await taps())[`badge-${BADGE_IDS[last]}`]).toBeDefined();
    // A drag upwards by two rows' height scrolls back two rows.
    const y0 = box.y + (L.FIRST_Y + 2 * L.STEP) * scale;
    await page.mouse.move(box.x + 100 * scale, y0);
    await page.mouse.down();
    await page.mouse.move(box.x + 100 * scale, y0 + 2 * L.STEP * scale, { steps: 6 });
    await page.mouse.up();
    await wait(page, 80);
    b = await badgesNow();
    expect(b.top).toBe(BADGE_IDS.length - L.SHOWN - 2);
});

test('wearing a cat: only an unlocked one; every picture of the cat changes, the logo does not; it stays after a reload; clearing the progress puts the grey cat back', async ({ page }) => {
    await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } },
        [BADGES.STORAGE_KEY, JSON.stringify({ v: 1, got: ['bear-clean'] })] as const);
    await openBadges(page);
    for (const k of CAT_TEXTURES) expect(await pixels(page, k, SKINS.grey.fur), k).toBeGreaterThan(0);
    await key(page, 'ArrowRight');
    await key(page, 'ArrowDown');
    await key(page, 'ArrowDown');                                              // brown: locked
    await key(page, 'Enter');
    expect((await state(page)).badges.skin).toBe('grey');
    await key(page, 'ArrowUp');                                                // ginger
    await key(page, 'Enter');
    let s = await state(page);
    expect(s.badges.skin).toBe('ginger');
    expect(s.settings.skin).toBe('ginger');
    expect(s.title!.badges!.lines).toEqual(expect.arrayContaining([TEXTS.sk.badges.WORN]));
    for (const k of CAT_TEXTURES) {
        expect(await pixels(page, k, SKINS.grey.fur), k).toBe(0);
        expect(await pixels(page, k, SKINS.ginger.fur), k).toBeGreaterThan(0);
    }
    expect(await pixels(page, ASSETS.LOGO.CAT.key, SKINS.grey.fur)).toBeGreaterThan(0);        // the logo's cat stays

    await page.reload();
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    expect((await state(page)).badges.skin).toBe('ginger');
    expect(await pixels(page, ASSETS.CAT.idle.key, SKINS.ginger.fur)).toBeGreaterThan(0);

    await wait(page, 400);
    await key(page, 'ArrowDown');
    await key(page, 'ArrowDown');
    await key(page, 'Enter');                                                  // Settings
    for (let i = 0; i < 6; i++) await key(page, 'ArrowDown');                // to clear the progress
    await key(page, 'Enter');
    await key(page, 'ArrowLeft');                                              // Yes
    await key(page, 'Enter');
    s = await state(page);
    expect(s.badges).toMatchObject({ got: [], skin: 'grey' });
    expect(s.settings.skin).toBe('grey');
    expect(JSON.parse((await page.evaluate(k => localStorage.getItem(k), SETTINGS.STORAGE_KEY))!).skin).toBe('grey');
    expect(await pixels(page, ASSETS.CAT.idle.key, SKINS.grey.fur)).toBeGreaterThan(0);
});

test('the rainbow cat (all the fish): a rainbow trails behind it while it runs or jumps, gone soon after it stops; platform levels only (2026-12-20)', async ({ page }) => {
    await page.addInitScript(([bk, b, sk, st]) => { localStorage.setItem(bk, b); localStorage.setItem(sk, st); },
        [BADGES.STORAGE_KEY, JSON.stringify({ v: 1, got: ['first-fish', 'all-fish'] }), SETTINGS.STORAGE_KEY, JSON.stringify({ skin: 'rainbow' })] as const);
    await page.goto('/?play');
    await playing(page);
    expect((await state(page)).badges.skin).toBe('rainbow');
    await wait(page, RAINBOW_TRAIL.LIFE_MS + 100);
    expect((await state(page)).badges.trail).toBe(0);                          // standing: no trail
    await page.evaluate(() => window.__game!.hold(['right']));
    await wait(page, 500);
    expect((await state(page)).badges.trail).toBeGreaterThan(5);
    await page.evaluate(() => window.__game!.release(['right']));
    await page.waitForFunction(() => window.__game!.getState().player!.vx === 0);
    await wait(page, RAINBOW_TRAIL.LIFE_MS + 100);
    expect((await state(page)).badges.trail).toBe(0);
    await page.evaluate(() => window.__game!.press(['jump'], 200));            // in the air it trails, even on the spot
    await wait(page, 150);
    expect((await state(page)).badges.trail).toBeGreaterThan(0);

    await page.goto('/?play=river');                                            // the boat: the cat recoloured, no trail
    await playing(page);
    expect((await state(page)).badges).toMatchObject({ skin: 'rainbow', trail: null });
});

test('the grey cat leaves no trail', async ({ page }) => {
    await page.goto('/?play');
    await playing(page);
    await page.evaluate(() => window.__game!.press(['right'], 400));
    expect((await state(page)).badges.trail).toBeNull();
});

test('a skin chosen once its badge is gone is not worn (the grey cat instead)', async ({ page }) => {
    await page.addInitScript(([k, v]) => { localStorage.setItem(k, v); }, [SETTINGS.STORAGE_KEY, JSON.stringify({ skin: 'tuxedo' })] as const);
    await page.goto('/?play');
    await playing(page);
    expect((await state(page)).badges.skin).toBe('grey');
    expect(await pixels(page, ASSETS.CAT.idle.key, SKINS.tuxedo.fur)).toBe(0);
});

test.describe('on a touch screen', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

    test('a tap on a page name turns to it, a tap on a cat wears it', async ({ page }) => {
        await page.addInitScript(([k, v]) => { localStorage.setItem(k, v); }, [BADGES.STORAGE_KEY, JSON.stringify({ v: 1, got: ['home-easy', 'home-normal'] })] as const);
        await page.goto('/');
        await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
        await wait(page, 400);
        const tapAt = async (p: { x: number; y: number }) => {
            const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
            await page.touchscreen.tap(r.x + p.x * r.w / GAME.WIDTH, r.y + p.y * r.h / GAME.HEIGHT);
            await wait(page, 120);
        };
        await tapAt((await state(page)).taps.Title.badges);
        expect((await state(page)).title!.menu.screen).toBe('badges');
        await tapAt((await state(page)).taps.Title['badges-rewards']);
        expect((await state(page)).title!.badges!.page).toBe('rewards');
        await tapAt((await state(page)).taps.Title['skin-tuxedo']);            // locked
        expect((await state(page)).badges.skin).toBe('grey');
        await tapAt((await state(page)).taps.Title['skin-brown']);             // earned (easy)
        expect((await state(page)).badges.skin).toBe('brown');
    });
});
