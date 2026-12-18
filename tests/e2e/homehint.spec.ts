import { test, expect, type Page } from '@playwright/test';
import { HOME_HINT } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';

// Full screen on an iPhone (2026-12-13, src/systems/homeHint.ts): no iPhone browser can put a page full screen, only a game
// added to the home screen runs without the browser's bars. An iPhone player in the browser gets a card over the title
// saying how; it never shows in the web app or on a computer. The test plays the iPhone (its user agent) and the web app
// (Safari's `navigator.standalone`), as viewport.spec.ts plays the browser's visible area. On Android (2026-12-18) the card
// offers the browser's own install once the browser says it can (`beforeinstallprompt`, played here by a fake event).

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36';
const PHONE = { viewport: { width: 844, height: 340 }, hasTouch: true, isMobile: true };   // sideways, Safari's bar taking some
const card = (page: Page) => page.locator(`#${HOME_HINT.ELEMENT_ID}`);
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);

/** On the title long enough for the card to have come (or not). */
async function onTitle (page: Page)
{
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, HOME_HINT.SHOW_AFTER_MS + 300);
}

/** The card's box lies inside the visible area (nothing cut off on a phone held sideways). */
async function expectFits (page: Page)
{
    const { box, view } = await page.evaluate(id => {
        const b = document.querySelector(`#${id} .box`)!;
        const r = b.getBoundingClientRect();
        return { box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, scroll: b.scrollHeight - b.clientHeight },
            view: { width: window.innerWidth, height: window.innerHeight } };
    }, HOME_HINT.ELEMENT_ID);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(view.width);
    expect(box.bottom).toBeLessThanOrEqual(view.height);
    expect(box.scroll).toBeLessThanOrEqual(1);         // every line shows without scrolling
}

test.describe('an iPhone in the browser', () => {
    test.use({ ...PHONE, userAgent: IPHONE_UA });

    test('the card shows over the title, fits, and a tap on "Rozumiem" closes it for good', async ({ page }, info) => {
        await onTitle(page);
        const T = TEXTS.sk.homeHint;
        await expect(card(page)).toBeVisible();
        await expect(card(page)).toContainText(T.title);
        await expect(card(page)).toContainText(T.add);
        await expectFits(page);
        await info.attach('home-hint-sk', { body: await page.screenshot(), contentType: 'image/png' });

        await page.getByRole('button', { name: T.button }).tap();
        await expect(card(page)).toHaveCount(0);
        expect(await page.evaluate(k => localStorage.getItem(k), HOME_HINT.STORAGE_KEY)).toBe('1');
        await wait(page, 300);
        expect(await page.evaluate(() => window.__game!.getState().scene)).toBe('Title');    // the tap stayed on the card

        await onTitle(page);
        await expect(card(page)).toHaveCount(0);
    });

    test('Enter closes it and does not start the game behind it', async ({ page }) => {
        await onTitle(page);
        await expect(card(page)).toBeVisible();
        await page.keyboard.press('Enter');
        await expect(card(page)).toHaveCount(0);
        await wait(page, 400);
        expect(await page.evaluate(() => window.__game!.getState().scene)).toBe('Title');
        await page.keyboard.press('Enter');              // now the title has the keys again: Play
        await page.waitForFunction(() => window.__game!.getState().scene !== 'Title');
    });

    test.describe('in English', () => {
        test.use({ locale: 'en-US' });

        test('the card speaks English and fits', async ({ page }, info) => {
            await onTitle(page);
            await expect(card(page)).toContainText(TEXTS.en.homeHint.title);
            await expect(card(page)).toContainText(TEXTS.en.homeHint.button);
            await expectFits(page);
            await info.attach('home-hint-en', { body: await page.screenshot(), contentType: 'image/png' });
        });
    });
});

test.describe('an iPhone from the home screen', () => {
    test.use({ ...PHONE, viewport: { width: 844, height: 390 }, userAgent: IPHONE_UA });

    test('no card: it is already full screen', async ({ page }) => {
        await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }));
        await onTitle(page);
        await expect(card(page)).toHaveCount(0);
    });
});

/** The browser's install offer, as Chrome sends it; `window.__prompted` counts the install dialogs opened. */
const offerInstall = (page: Page) => page.evaluate(() => {
    const w = window as unknown as { __prompted: number; __offer: Event };
    w.__prompted = 0;
    const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: () => { w.__prompted++; return Promise.resolve(); },
        userChoice: Promise.resolve({ outcome: 'accepted' })
    });
    w.__offer = e;
    window.dispatchEvent(e);
    return e.defaultPrevented;          // kept by the game (no browser bar of its own)
});

test.describe('an Android phone', () => {
    test.use({ ...PHONE, userAgent: ANDROID_UA });

    test('no card until the browser offers to install (Firefox never does)', async ({ page }) => {
        await onTitle(page);
        await expect(card(page)).toHaveCount(0);
    });

    test('the offer comes while on the title: the card shows, fits, and "Inštalovať" opens the browser\'s install once', async ({ page }, info) => {
        await onTitle(page);
        expect(await offerInstall(page)).toBe(true);
        const T = TEXTS.sk.homeHint;
        await expect(card(page)).toBeVisible();
        await expect(card(page)).toHaveAttribute('data-kind', 'install');
        await expect(card(page)).toContainText(T.installTitle);
        await expectFits(page);
        await info.attach('install-sk', { body: await page.screenshot(), contentType: 'image/png' });

        await page.getByRole('button', { name: T.installButton }).tap();
        await expect(card(page)).toHaveCount(0);
        expect(await page.evaluate(() => (window as unknown as { __prompted: number }).__prompted)).toBe(1);
        expect(await page.evaluate(k => localStorage.getItem(k), HOME_HINT.STORAGE_KEY)).toBe('1');
        expect(await page.evaluate(() => window.__game!.getState().scene)).toBe('Title');

        await onTitle(page);                            // closed for good: the next offer is left to the browser
        expect(await offerInstall(page)).toBe(false);
        await wait(page, 300);
        await expect(card(page)).toHaveCount(0);
    });

    test('"Teraz nie" closes it without installing; Esc does the same', async ({ page }) => {
        await onTitle(page);
        await offerInstall(page);
        await page.getByRole('button', { name: TEXTS.sk.homeHint.installLater }).tap();
        await expect(card(page)).toHaveCount(0);
        expect(await page.evaluate(() => (window as unknown as { __prompted: number }).__prompted)).toBe(0);

        await page.evaluate(k => localStorage.removeItem(k), HOME_HINT.STORAGE_KEY);
        await onTitle(page);
        await offerInstall(page);
        await expect(card(page)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(card(page)).toHaveCount(0);
        await wait(page, 300);
        expect(await page.evaluate(() => window.__game!.getState().title?.menu.screen)).toBe('menu');   // Esc stayed on the card
    });

    test.describe('in English', () => {
        test.use({ locale: 'en-US' });

        test('the install card speaks English and fits', async ({ page }) => {
            await onTitle(page);
            await offerInstall(page);
            await expect(card(page)).toContainText(TEXTS.en.homeHint.installTitle);
            await expect(card(page)).toContainText(TEXTS.en.homeHint.installButton);
            await expectFits(page);
        });
    });
});

test('a computer gets no card, even when its browser offers to install', async ({ page }) => {
    await onTitle(page);
    expect(await offerInstall(page)).toBe(false);       // left to the browser
    await wait(page, 300);
    await expect(card(page)).toHaveCount(0);
});
