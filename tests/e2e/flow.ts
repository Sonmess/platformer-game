import type { Page } from '@playwright/test';
import { STORY } from '../../src/config/constants';

/**
 * How many times the restart specs play a level again (restart-safe, references/architecture.md). Each restart is
 * compared with the first start, so a leak or a field left unreset shows on the first one; 3 also catches one that
 * shows only every other time (2026-12-21: was 10, the slowest specs of the suite, the dawn's alone 5½ min).
 */
export const RESTARTS = 3;

/**
 * After a level was started from the title or the results: if a story scene came up before it (M12), Esc skips it, so
 * the level starts at once; then the level's opening scene (level 1 on a new game: the cat wakes up) is skipped too.
 * Specs that are not about the story call this; story.spec.ts and opening.spec.ts play the scenes.
 */
export async function skipStory (page: Page): Promise<void>
{
    await page.waitForFunction(() => ['Story', 'Game', 'River', 'Chase'].includes(window.__game?.getState().scene ?? ''));
    if ((await page.evaluate(() => window.__game!.getState().scene)) === 'Story') {
        await page.evaluate(ms => window.__game!.wait(ms), STORY.INPUT_DELAY_MS);
        await page.evaluate(() => window.__game!.press(['back'], 50));
    }
    await skipOpening(page);
}

/**
 * After the cat has gone home: the epilogue (a story scene, M12 step 10) comes up; Esc skips it, then "Mačka je doma!"
 * (the Ending scene). Specs that are not about the epilogue call this; home.spec.ts plays it.
 */
export async function skipEpilogue (page: Page): Promise<void>
{
    await page.waitForFunction(() => ['Story', 'Ending'].includes(window.__game?.getState().scene ?? ''));
    if ((await page.evaluate(() => window.__game!.getState().scene)) === 'Story') {
        await page.evaluate(ms => window.__game!.wait(ms), STORY.INPUT_DELAY_MS);
        await page.evaluate(() => window.__game!.press(['back'], 50));
    }
    await page.waitForFunction(() => window.__game!.getState().scene === 'Ending');
}

/** If the level just started with an opening scene, Esc skips it (the cat stands where the scene would leave it). */
export async function skipOpening (page: Page): Promise<void>
{
    await page.waitForFunction(() => ['Game', 'River', 'Chase'].includes(window.__game?.getState().scene ?? ''));
    if (!(await page.evaluate(() => window.__game!.getState().cutscene))) return;
    await page.evaluate(() => window.__game!.press(['back'], 50));
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
}
