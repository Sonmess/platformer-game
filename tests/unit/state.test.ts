import { describe, expect, it } from 'vitest';
import { COIN, LIVES } from '../../src/config/constants';
import { state } from '../../src/core/state';
import { playerSettings } from '../../src/core/settings';

describe('state.reset', () => {
    it('clears per-run counters and sets the checkpoint to the spawn', () => {
        state.coins = 7;
        state.deaths = 3;
        state.checkpoint = { x: 999, y: 999 };
        state.reset(2, { x: 10, y: 20 });
        expect(state).toMatchObject({ level: 2, coins: 0, deaths: 0, checkpoint: { x: 10, y: 20 } });
    });

    it('copies the spawn instead of keeping a reference', () => {
        const spawn = { x: 1, y: 2 };
        state.reset(1, spawn);
        spawn.x = 100;
        expect(state.checkpoint.x).toBe(1);
    });
});

describe('lives', () => {
    it('a new run starts with three lives', () => {
        state.lives = 1;
        state.enter('new');
        state.reset();
        expect(state.lives).toBe(LIVES.START);
        expect(LIVES.START).toBe(3);
        expect(state.gameOver).toBe(false);
    });

    it('every death counts and takes a life; at none left the game is over', () => {
        state.enter('new');
        state.reset();
        for (let i = LIVES.START - 1; i >= 0; i--) expect(state.loseLife()).toBe(i);
        expect(state.deaths).toBe(LIVES.START);
        expect(state.gameOver).toBe(true);
        expect(state.loseLife()).toBe(0);                  // never below zero
    });

    it('lives can be gained above the start, but not above the maximum', () => {
        state.enter('new');
        state.reset();
        expect(LIVES.MAX).toBeGreaterThan(LIVES.START);
        for (let n = LIVES.START; n < LIVES.MAX; n++) expect(state.gainLife()).toBe(true);
        expect(state.lives).toBe(LIVES.MAX);
        expect(state.gainLife()).toBe(false);
        expect(state.lives).toBe(LIVES.MAX);
    });
});

describe('feathers and points', () => {
    it('counts feathers and adds up their points', () => {
        state.reset(1, { x: 0, y: 0 }, 3, 16);
        state.collect(1);
        state.collect(5);
        state.collect(10);
        expect(state).toMatchObject({ coins: 3, coinsTotal: 3, points: 16, pointsTotal: 16 });
    });

    it('every LIFE_EVERY points give a life, also above the start, never above the maximum', () => {
        state.enter('new');
        state.reset();
        state.loseLife();
        for (let p = 0; p < COIN.LIFE_EVERY - 10; p += 10) expect(state.collect(10)).toBe(false);
        expect(state.collect(10)).toBe(true);               // crossed the threshold: the lost life is back
        expect(state.lives).toBe(LIVES.START);
        for (let p = 0; p < COIN.LIFE_EVERY - 10; p += 10) state.collect(10);
        expect(state.collect(10)).toBe(true);               // and one on top of the start
        expect(state.lives).toBe(LIVES.START + 1);

        state.lives = LIVES.MAX;
        for (let p = 0; p < COIN.LIFE_EVERY; p += 10) expect(state.collect(10)).toBe(false);   // full: nothing
        expect(state.lives).toBe(LIVES.MAX);
    });

    it('a new run clears the points', () => {
        state.collect(10);
        state.enter('new');
        state.reset();
        expect(state).toMatchObject({ points: 0, runPoints: 0, totalPoints: 0 });
    });
});

describe('state.reset coin total', () => {
    it('stores the level coin total and clears collected coins', () => {
        state.coins = 5;
        state.reset(1, { x: 0, y: 0 }, 16);
        expect(state.coins).toBe(0);
        expect(state.coinsTotal).toBe(16);
    });
});

describe('levels in a run', () => {
    /** Level 1 finished with one life lost and 12 points. */
    function finishFirstLevel ()
    {
        state.enter('new');
        state.reset(1);
        state.loseLife();
        state.collect(10);
        state.collect(2);
    }

    it('the next level keeps the lives and adds the points to the run', () => {
        finishFirstLevel();
        state.enter('next');
        state.reset(2);
        expect(state).toMatchObject({ level: 2, lives: LIVES.START - 1, points: 0, runPoints: 12, totalPoints: 12, deaths: 0 });
    });

    it('extra lives count the points of the whole run', () => {
        finishFirstLevel();
        state.enter('next');
        state.reset(2);
        for (let p = 12; p + 10 < COIN.LIFE_EVERY; p += 10) expect(state.collect(10)).toBe(false);
        expect(state.collect(10)).toBe(true);                  // 12 + 40 crosses 50
        expect(state.lives).toBe(LIVES.START);
    });

    it('replaying a level goes back to how it started; retrying after game over gives three lives', () => {
        finishFirstLevel();
        state.enter('next');
        state.reset(2);
        state.collect(5);
        state.loseLife();
        state.enter('replay');
        state.reset(2);
        expect(state).toMatchObject({ lives: LIVES.START - 1, runPoints: 12, points: 0 });

        while (!state.gameOver) state.loseLife();
        state.enter('retry');
        state.reset(2);
        expect(state).toMatchObject({ lives: LIVES.START, runPoints: 12, points: 0, deaths: 0 });
    });
});

describe('difficulty (2026-12-18)', () => {
    it('gives 5 / 3 / 1 lives to a new run and to a retry, as Settings says at that moment', () => {
        expect(LIVES.BY_DIFFICULTY).toEqual({ easy: 5, normal: 3, hard: 1 });
        expect(LIVES.BY_DIFFICULTY.normal).toBe(LIVES.START);
        for (const d of ['easy', 'normal', 'hard'] as const) {
            playerSettings.difficulty = d;
            state.enter('new');
            state.reset(1);
            expect(state.lives).toBe(LIVES.BY_DIFFICULTY[d]);
            while (!state.gameOver) state.loseLife();
            state.enter('retry');
            state.reset(1);
            expect(state.lives).toBe(LIVES.BY_DIFFICULTY[d]);
        }
        playerSettings.difficulty = 'normal';
    });

    it('a change keeps the lives of the run until the next new run or retry', () => {
        state.enter('new', 'easy');
        state.reset(1);
        state.loseLife();
        state.enter('next', 'hard');
        state.reset(2);
        expect(state.lives).toBe(4);
        state.enter('replay', 'hard');
        state.reset(2);
        expect(state.lives).toBe(4);
    });

    it('extra lives still go up to the maximum on easy, and come on hard too', () => {
        state.enter('new', 'easy');
        state.reset(1);
        for (let i = 0; i < 10; i++) state.collect(COIN.LIFE_EVERY);
        expect(state.lives).toBe(LIVES.MAX);
        state.enter('new', 'hard');
        state.reset(1);
        expect(state.collect(COIN.LIFE_EVERY)).toBe(true);
        expect(state.lives).toBe(2);
    });

    it('remembers the easiest difficulty of the run (a retry on an easier one counts)', () => {
        state.enter('new', 'hard');
        expect(state.difficulty).toBe('hard');
        state.enter('retry', 'easy');
        expect(state.difficulty).toBe('easy');
        state.enter('retry', 'hard');
        expect(state.difficulty).toBe('easy');
        state.enter('new', 'normal');
        expect(state.difficulty).toBe('normal');
    });
});

describe('story difficulty (2026-12-23)', () => {
    it('endless lives: a death is counted but takes no life, the game is never over, feathers give no life', () => {
        state.enter('new', 'story');
        state.reset(1);
        expect(state.endless).toBe(true);
        expect(state.lives).toBe(LIVES.BY_DIFFICULTY.easy);            // tuned as easy
        for (let i = 0; i < 20; i++) expect(state.loseLife()).toBe(LIVES.BY_DIFFICULTY.easy);
        expect(state.deaths).toBe(20);
        expect(state.gameOver).toBe(false);
        expect(state.collect(COIN.LIFE_EVERY * 5)).toBe(false);
        expect(state.lives).toBe(LIVES.BY_DIFFICULTY.easy);
    });

    it('carries on through next and replay; a new run or a retry on another difficulty ends it', () => {
        state.enter('new', 'story');
        state.reset(1);
        state.enter('next', 'hard');                                     // a change in the pause: from the next new run
        state.reset(2);
        state.loseLife();
        state.enter('replay', 'hard');
        state.reset(2);
        expect(state).toMatchObject({ endless: true, lives: LIVES.BY_DIFFICULTY.easy, difficulty: 'story' });
        state.enter('new', 'normal');
        expect(state).toMatchObject({ endless: false, lives: LIVES.BY_DIFFICULTY.normal, difficulty: 'normal' });
        while (!state.gameOver) state.loseLife();
        state.enter('retry', 'story');                                   // story chosen in the pause: the retry is endless
        expect(state).toMatchObject({ endless: true, difficulty: 'story' });
        state.enter('new', 'normal');
    });
});
