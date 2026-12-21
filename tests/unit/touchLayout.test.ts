import { describe, expect, it } from 'vitest';
import { GAME, TOUCH } from '../../src/config/constants';
import { fitScreen, layoutInCss, touchLayout } from '../../src/core/touchLayout';
import { buttonAt, landsOnDpad } from '../../src/core/touch';

// M19 step 2: the touch buttons in CSS px on the whole screen. Phones held sideways (CSS px of their browsers), and a
// 4:3 tablet (bars above and below the game).
const SCREENS = {
    s24: [780, 360], iphoneSE: [667, 375], iphone15: [852, 393], android: [915, 412], tablet: [1024, 768]
} as const;
// The M9 layout (game px), to compare with.
const M9 = { dpad: { x: 54, y: 210, r: 38 } };

const screenOf = ([w, h]: readonly [number, number]) => fitScreen(w, h, GAME.WIDTH, GAME.HEIGHT);

describe('touchLayout', () => {
    for (const [name, size] of Object.entries(SCREENS)) {
        describe(name, () => {
            const screen = screenOf(size), layout = touchLayout(TOUCH.SPEC, screen), css = layoutInCss(layout, screen);
            const circles = [['dpad', css.dpad] as const, ...Object.entries(css.buttons)];

            it('every button (but the pause, in game px as since M9) is on the screen, clear of its edges', () => {
                for (const [n, c] of circles) {
                    if (n === 'pause') continue;
                    expect(c.x - c.r).toBeGreaterThanOrEqual(TOUCH.SPEC.edge.side - 0.01);
                    expect(c.x + c.r).toBeLessThanOrEqual(screen.w - TOUCH.SPEC.edge.side + 0.01);
                    expect(c.y - c.r).toBeGreaterThanOrEqual(0);
                    expect(c.y + c.r).toBeLessThanOrEqual(screen.h - TOUCH.SPEC.edge.bottom + 0.01);
                }
            });

            it('the sizes are CSS px whatever the screen: meow and claw at least 48 (~9 mm), jump bigger, the cross biggest', () => {
                const B = css.buttons;
                expect(B.meow.r * 2).toBeGreaterThanOrEqual(48);
                expect(B.claw.r * 2).toBeGreaterThanOrEqual(48);
                expect(B.jump.r).toBeGreaterThan(B.meow.r);
                expect(css.dpad.r).toBeGreaterThan(B.jump.r);
                expect(B.meow.r).toBeCloseTo(TOUCH.SPEC.small.r);
            });

            it('no two buttons reach into each other (each reacts within its radius × slop)', () => {
                const B = Object.entries(css.buttons);
                for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
                    const [, a] = B[i], [, b] = B[j];
                    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.r + b.r) * css.slop);
                }
                for (const [, b] of B) expect(Math.hypot(b.x - css.dpad.x, b.y - css.dpad.y)).toBeGreaterThan(css.dpad.hitR + b.r * css.slop);
            });

            it('a finger on a button presses it, in game px (what the Touch scene works in)', () => {
                for (const [n, b] of Object.entries(layout.buttons)) expect(buttonAt(layout, b.x, b.y)).toBe(n);
                expect(landsOnDpad(layout, layout.dpad.x, layout.dpad.y)).toBe(true);
                expect(buttonAt(layout, layout.dpad.x, layout.dpad.y)).toBeNull();
            });

            it('the cross sits nearer the bottom-left corner of the screen than in M9; the jump in the bottom-right one', () => {
                const m9 = { x: screen.gameLeft + M9.dpad.x * screen.scale, y: screen.gameTop + M9.dpad.y * screen.scale };
                expect(Math.hypot(css.dpad.x, screen.h - css.dpad.y)).toBeLessThan(Math.hypot(m9.x, screen.h - m9.y));
                expect(css.buttons.jump.x).toBeGreaterThan(screen.w / 2);
                expect(css.buttons.jump.y + css.buttons.jump.r).toBeCloseTo(screen.h - TOUCH.SPEC.edge.bottom);
                expect(css.buttons.meow.y).toBeLessThan(css.buttons.jump.y);          // meow above, claw beside (as in M9)
                expect(css.buttons.claw.x).toBeLessThan(css.buttons.jump.x);
            });

            it('the pause stays where it was (game px)', () => {
                expect(layout.buttons.pause).toEqual(TOUCH.SPEC.pause);
            });
        });
    }

    it('on a phone wider than 16:9 the cross and the jump sit mostly in the black bars beside the game', () => {
        for (const size of [SCREENS.s24, SCREENS.iphone15, SCREENS.android]) {
            const screen = screenOf(size), layout = touchLayout(TOUCH.SPEC, screen);
            expect(screen.gameLeft).toBeGreaterThan(50);
            expect(layout.dpad.x).toBeLessThan(layout.dpad.r * 0.25);                     // its centre at most a little into the game
            expect(layout.buttons.jump.x).toBeGreaterThan(GAME.WIDTH - layout.buttons.jump.r * 0.25);
        }
    });

    it('the floating cross takes the left part of the screen below the HUD, clear of the buttons (M19 step 5b)', () => {
        for (const size of Object.values(SCREENS)) {
            const screen = screenOf(size), layout = touchLayout(TOUCH.SPEC, screen), css = layoutInCss(layout, screen);
            expect(css.float.maxX).toBeCloseTo(screen.w * TOUCH.SPEC.float.zone);
            expect(css.float.minY).toBeCloseTo(screen.h * TOUCH.SPEC.float.top);
            expect(css.float.follow).toBeCloseTo(TOUCH.SPEC.float.follow);
            for (const b of Object.values(css.buttons)) expect(b.x - b.r * css.slop).toBeGreaterThan(css.float.maxX);   // no button in it
            expect(css.dpad.x).toBeLessThan(css.float.maxX);                    // the fixed cross's place is in it (its rest)
        }
    });

    it('layoutInCss is the inverse of the conversion to game px', () => {
        const screen = screenOf(SCREENS.s24), css = layoutInCss(touchLayout(TOUCH.SPEC, screen), screen);
        expect(css.dpad.x).toBeCloseTo(TOUCH.SPEC.edge.side + TOUCH.SPEC.dpad.r);
        expect(css.dpad.y).toBeCloseTo(360 - TOUCH.SPEC.edge.bottom - TOUCH.SPEC.dpad.r);
        expect(css.dpad.hitR).toBeCloseTo(TOUCH.SPEC.dpad.hitR);
        expect(css.buttons.jump.x).toBeCloseTo(780 - TOUCH.SPEC.edge.side - TOUCH.SPEC.jump.r);
    });

    it('fitScreen centres the game as Phaser FIT does', () => {
        expect(fitScreen(780, 360, 480, 270)).toEqual({ w: 780, h: 360, gameLeft: 70, gameTop: 0, scale: 360 / 270 });
        const t = fitScreen(1024, 768, 480, 270);
        expect(t.gameLeft).toBe(0);
        expect(t.gameTop).toBeCloseTo((768 - 270 * 1024 / 480) / 2);
    });
});
