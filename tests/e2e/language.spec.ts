import { test, expect, type Page } from '@playwright/test';
import { DIALOGUE, ENDING, GAME, PAUSE, STORY, TAP, TITLE, levelOf } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';
import { ABOUT_PAGES } from '../../src/core/menu';

// Every screen in both languages, on a computer and a phone (M10 step 3): no text sticks out of the screen, and on the
// title's Controls and Settings screens none sticks out of their panel. The texts are found through the test API, with
// their boxes in game px. The story (M12 step 11): every sentence of every story scene stays in the dark band, every line
// of the little scenes in the dialogue box; on the phone the "Preskočiť" button is on screen too. The pause menu
// (2026-12-12): its Controls screen in each kind of level and its Settings screen stay inside their panel.

type Box = { scene: string; text: string; left: number; right: number; top: number; bottom: number };
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const key = async (page: Page, k: string) => { await page.keyboard.press(k); await wait(page, 60); };
const panelOf = (width: number) => ({ left: (GAME.WIDTH - width) / 2, right: (GAME.WIDTH + width) / 2 });
const PANELS: Record<string, { left: number; right: number }> = { Title: panelOf(TITLE.SCREEN.WIDTH), Pause: panelOf(PAUSE.SCREEN.WIDTH) };

/**
 * The texts on screen now that stick out (of the screen, or of the title's or the pause's panel when `panel`), as readable
 * lines; texts in `skip` are left out (the ending's credits, rising from below the screen on their own timer).
 */
async function sticking (page: Page, where: string, panel = false, skip: readonly string[] = []): Promise<string[]>
{
    await wait(page, 150);
    const boxes: Box[] = await page.evaluate(() => window.__game!.texts());
    expect(boxes.length, `${where}: some text on screen`).toBeGreaterThan(0);
    return boxes.filter(b => !skip.includes(b.text)).filter(b => {
        const box = panel ? PANELS[b.scene] : undefined;
        const left = box?.left ?? 0, right = box?.right ?? GAME.WIDTH;
        return b.left < left - 0.5 || b.right > right + 0.5 || b.top < -0.5 || b.bottom > GAME.HEIGHT + 0.5;
    }).map(b => `${where}: "${b.text}" ${Math.round(b.left)}..${Math.round(b.right)} × ${Math.round(b.top)}..${Math.round(b.bottom)}`);
}

/**
 * The logo (2026-12-15) on the title, and over the ending's credits (2026-12-18), once the bird has landed on it: the
 * language's own, on screen, and clear of every text of that scene (the menu, "SK | EN"; the credits, the hint).
 */
async function logoClear (page: Page, language: string, scene: 'Title' | 'Ending' = 'Title'): Promise<string[]>
{
    await page.waitForFunction(sc => {
        const s = window.__game!.getState();
        return (sc === 'Title' ? s.title?.logo : s.ending?.logo)?.birdPhase === 'perched';
    }, scene);
    const s = await page.evaluate(() => window.__game!.getState());
    const logo = scene === 'Title' ? s.title!.logo : s.ending!.logo;
    const boxes: Box[] = await page.evaluate(() => window.__game!.texts());
    const out: string[] = [];
    if (logo.key !== `logo-${language}` || !logo.visible) out.push(`${scene} logo: ${logo.key} shown ${logo.visible}`);
    if (logo.x < 0 || logo.y < 0 || logo.x + logo.width > GAME.WIDTH || logo.y + logo.height > GAME.HEIGHT) out.push(`${scene} logo off the screen: ${JSON.stringify(logo)}`);
    for (const b of boxes.filter(b => b.scene === scene)) {
        if (b.left < logo.x + logo.width && logo.x < b.right && b.top < logo.y + logo.height && logo.y < b.bottom) out.push(`${scene} logo over "${b.text}"`);
    }
    return out;
}

/** From the running level straight to another screen (as the level would go there). */
async function fromLevel (page: Page, scene: string)
{
    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(s => window.__game!.game.scene.getScene('Game')!.scene.start(s), scene);
    await page.waitForFunction(s => window.__game!.game.scene.isActive(s), scene);
    await wait(page, 700);
}

const DEVICES = {
    computer: { viewport: { width: 960, height: 540 } },
    phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }
};

for (const [language, locale] of [['sk', 'sk-SK'], ['en', 'en-US']] as const) for (const [device, opts] of Object.entries(DEVICES)) {
    test.describe(`${language}, ${device}`, () => {
        test.use({ ...opts, locale });
        // A walk through every screen plus the credits' rise in game time: ~70 s with 4 workers, so 90 s was close.
        test.setTimeout(150_000);

        test('every text fits: title, Controls, Settings and its question, the level, pause, results, game over, the ending and its credits', async ({ page }) => {
            const out: string[] = [];
            await page.goto('/');
            await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
            expect((await page.evaluate(() => window.__game!.getState())).settings.language).toBe(language);
            await wait(page, TITLE.INPUT_DELAY_MS);
            out.push(...await sticking(page, 'title'));
            out.push(...await logoClear(page, language));
            await key(page, 'ArrowDown');
            await key(page, 'Enter');
            out.push(...await sticking(page, 'controls', true));
            await key(page, 'Escape');
            await key(page, 'ArrowDown');
            await key(page, 'Enter');
            out.push(...await sticking(page, 'settings', true));
            // Down to the difficulty; on a phone past the buttons' look and the vibration (M19), all their values.
            const titleRow = async () => (await page.evaluate(() => window.__game!.getState().title))?.settings.row;
            for (let i = 0; i < 8 && await titleRow() !== 'difficulty'; i++) {
                await key(page, 'ArrowDown');
                if (await titleRow() === 'vibrate') for (let j = 0; j < 2; j++) {
                    out.push(...await sticking(page, 'settings vibration', true));
                    await key(page, 'ArrowRight');
                }
                if (await titleRow() === 'look') for (let j = 0; j < 3; j++) {         // every look's name (M19), round to the first
                    out.push(...await sticking(page, 'settings buttons\' look', true));
                    await key(page, 'ArrowRight');
                }
            }
            expect(await titleRow()).toBe('difficulty');
            for (let i = 0; i < 4; i++) {                                   // every difficulty's name (2026-12-18; story 2026-12-23)
                out.push(...await sticking(page, 'settings difficulty', true));
                await key(page, 'ArrowRight');
            }
            await key(page, 'ArrowDown');
            expect((await page.evaluate(() => window.__game!.getState().title))?.settings.row).toBe('stats');
            for (let i = 0; i < 2; i++) {                                   // the statistics sent and not (M17), then on again
                out.push(...await sticking(page, 'settings statistics', true));
                await key(page, 'ArrowRight');
            }
            await key(page, 'ArrowDown');
            await key(page, 'Enter');
            out.push(...await sticking(page, 'clear progress?', true));

            await page.goto('/?play');
            await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
            out.push(...await sticking(page, 'level'));
            await page.keyboard.press('Escape');
            await page.waitForFunction(() => window.__game!.getState().paused);
            out.push(...await sticking(page, 'pause'));
            await key(page, 'ArrowDown');
            await key(page, 'Enter');
            expect((await page.evaluate(() => window.__game!.getState().pause))?.screen).toBe('controls');
            out.push(...await sticking(page, 'pause controls', true));
            await key(page, 'Escape');
            await key(page, 'ArrowDown');
            await key(page, 'Enter');
            expect((await page.evaluate(() => window.__game!.getState().pause))?.screen).toBe('settings');
            out.push(...await sticking(page, 'pause settings', true));
            const pauseRow = async () => (await page.evaluate(() => window.__game!.getState().pause))?.settingsRow;
            for (let i = 0; i < 8 && await pauseRow() !== 'difficulty'; i++) await key(page, 'ArrowDown');     // the difficulty and its note
            expect(await pauseRow()).toBe('difficulty');
            out.push(...await sticking(page, 'pause settings difficulty', true));
            await key(page, 'ArrowDown');
            expect((await page.evaluate(() => window.__game!.getState().pause))?.settingsRow).toBe('stats');
            for (let i = 0; i < 2; i++) {
                out.push(...await sticking(page, 'pause settings statistics', true));
                await key(page, 'ArrowRight');
            }
            await key(page, 'Escape');                                      // the level again: its question (2026-12-22)
            await key(page, 'ArrowDown');
            await key(page, 'Enter');
            expect((await page.evaluate(() => window.__game!.getState().pause))?.screen).toBe('restart');
            out.push(...await sticking(page, 'pause restart?'));
            for (const level of [levelOf('river'), levelOf('bear'), levelOf('sled')]) {
                await page.goto(`/?play=${level}`);
                await page.waitForFunction(() => window.__game?.getState().hud != null);
                await page.keyboard.press('Escape');
                await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');
                await key(page, 'ArrowDown');
                await key(page, 'Enter');
                expect((await page.evaluate(() => window.__game!.getState().pause))?.screen).toBe('controls');
                out.push(...await sticking(page, `pause controls ${level}`, true));
            }

            await fromLevel(page, 'LevelComplete');
            out.push(...await sticking(page, 'results'));
            await fromLevel(page, 'GameOver');
            out.push(...await sticking(page, 'game over'));
            await fromLevel(page, 'Ending');
            // The summary; the credits wait below the screen and rise on their own timer: under load the check can come as
            // they start to rise, half in (2026-12-20). They are checked once up, below.
            out.push(...await sticking(page, 'ending', false, TEXTS[language].ending.CREDITS));
            await wait(page, ENDING.SUMMARY_MS + ENDING.CREDITS_RISE_MS);
            out.push(...await sticking(page, 'credits'));
            out.push(...await logoClear(page, language, 'Ending'));
            expect(out).toEqual([]);
        });

        test('every About page fits, scrolled to the top and to the end; the footer stays clear (2026-12-18)', async ({ page }) => {
            const out: string[] = [];
            const A = TITLE.ABOUT;
            await page.goto('/');
            await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
            await wait(page, TITLE.INPUT_DELAY_MS);
            await key(page, 'ArrowUp');                                         // About, the last item
            await key(page, 'Enter');
            for (let i = 0; i < ABOUT_PAGES.length; i++) {
                const a = (await page.evaluate(() => window.__game!.getState().title))!.about!;
                expect(a.page).toBe(ABOUT_PAGES[i]);
                const views = ['top'];
                if (a.maxScroll > 0) views.push('end');
                for (const view of views) {
                    if (view === 'end') for (let n = 0; n < Math.ceil(a.maxScroll / A.SCROLL_STEP); n++) await key(page, 'ArrowDown');
                    const where = `about ${a.page} (${view})`;
                    out.push(...await sticking(page, where, true));
                    const boxes: Box[] = (await page.evaluate(() => window.__game!.texts())).filter(b => b.scene === 'Title');
                    // The footer (the hint left, the version right) apart; the page's text above it, under the page names.
                    const footer = boxes.filter(b => b.top > A.BODY.BOTTOM - 4).sort((p, q) => p.left - q.left);
                    for (let j = 1; j < footer.length; j++) if (footer[j].left < footer[j - 1].right) out.push(`${where}: "${footer[j - 1].text}" meets "${footer[j].text}"`);
                    for (const b of boxes.filter(b => b.top > A.TABS_Y && b.top <= A.BODY.BOTTOM - 4)) {
                        if (b.bottom > A.FOOTER_Y - 6) out.push(`${where}: "${b.text}" reaches the footer`);
                    }
                }
                await key(page, 'ArrowRight');
            }
            expect(out).toEqual([]);
        });

        test('every story sentence fits in the band, every line of the little scenes in the dialogue box', async ({ page }) => {
            const out: string[] = [];
            const T = TEXTS[language];
            const inside = (b: Box, where: string, area: { left: number; right: number; top: number; bottom: number }) =>
                b.left < area.left - 0.5 || b.right > area.right + 0.5 || b.top < area.top - 0.5 || b.bottom > area.bottom + 0.5
                    ? [`${where}: "${b.text}" ${Math.round(b.left)}..${Math.round(b.right)} × ${Math.round(b.top)}..${Math.round(b.bottom)}`] : [];
            const flat = (s: string) => s.replace(/\s+/g, ' ').trim();

            await page.goto('/');
            await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
            const ids = [...STORY.SCENES.map(s => s.id), STORY.EPILOGUE.id];
            for (const id of ids) {
                await page.evaluate(story => {
                    const active = window.__game!.game.scene.getScenes(true).find(s => ['Title', 'Story'].includes(s.scene.key))!;
                    active.scene.start('Story', { story });
                }, id);
                await page.waitForFunction(i => window.__game!.getState().story?.id === i && window.__game!.getState().scene === 'Story', id);
                await wait(page, STORY.INPUT_DELAY_MS);
                const lines = T.story[id as keyof typeof T.story];
                for (let i = 0; i < lines.length; i++) {
                    await page.waitForFunction(n => window.__game!.getState().story?.line === n, i);
                    await page.evaluate(() => window.__game!.press(['confirm'], 50));
                    await page.waitForFunction(() => window.__game!.getState().story?.typed === true);
                    out.push(...await sticking(page, `story ${id} ${i + 1}`));
                    const boxes: Box[] = await page.evaluate(() => window.__game!.texts());
                    const sentence = boxes.find(b => b.scene === 'Story' && flat(b.text) === lines[i]);
                    expect(sentence, `story ${id} ${i + 1} is on screen`).toBeTruthy();
                    out.push(...inside(sentence!, `story ${id} ${i + 1}`, { left: 0, right: GAME.WIDTH, top: STORY.BAND.Y, bottom: GAME.HEIGHT }));
                    if (device === 'phone') expect(await page.evaluate(() => !!window.__game!.getState().taps.Story?.skip), 'the skip button').toBe(true);
                    if (i < lines.length - 1) await page.evaluate(() => window.__game!.press(['confirm'], 50));
                }
            }

            await page.goto('/?play');
            await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
            const B = DIALOGUE.BOX;
            for (const [key, line] of Object.entries(T.dialogue)) {
                await page.evaluate(k => window.__game!.playCutscene('fit', [{ do: 'say', text: k }]), key);
                await page.waitForFunction(k => window.__game!.getState().cutscene?.line?.text === k, key);
                await page.evaluate(() => window.__game!.press(['confirm'], 50));
                await page.waitForFunction(() => { const l = window.__game!.getState().cutscene?.line; return !!l && l.shown === l.length; });
                await wait(page, DIALOGUE.FADE_MS);
                out.push(...await sticking(page, `line ${key}`));
                const boxes: Box[] = await page.evaluate(() => window.__game!.texts());
                const said = boxes.find(b => b.scene === 'Game' && flat(b.text) === line);
                expect(said, `line ${key} is on screen`).toBeTruthy();
                out.push(...inside(said!, `line ${key}`, { left: B.X, right: B.X + B.W, top: B.Y, bottom: B.Y + B.H }));
                if (device === 'phone') {
                    // The skip button (an icon since M19): its centre, half its height below the box at least.
                    const skip = await page.evaluate(() => window.__game!.getState().taps.Touch?.skip);
                    expect(skip, 'the skip button').toBeTruthy();
                    expect(skip!.y - TAP.SKIP.H / 2, 'the skip button under the box').toBeGreaterThan(B.Y + B.H);
                }
                await page.evaluate(() => window.__game!.press(['back'], 50));
                await page.waitForFunction(() => window.__game!.getState().cutscene === null);
            }
            expect(out).toEqual([]);
        });
    });
}
