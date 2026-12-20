import type { Page } from '@playwright/test';

// A small in-page bot for the owl boss (reworked 2026-12-20), shared by boss.spec and route.spec's level 9: it runs off
// the mark of a slam or a swoop, keeps out from under the falling pine cones (the arena is open since 2026-12-20: no ledges
// to hide under; 5–8 cones a throw, quick: it runs from the owl, and at a wall waits for a cone to drop, then runs back past
// it — every move checked against where each falling cone lands, `landsInMs`), and claws a dazed owl until it is up again.
// Install it with `page.addInitScript(installOwlBot)` before the first load; game time only (`wait`).

declare global {
    interface Window {
        __owlBot: {
            /** Waits for the next mark (slam or swoop) and runs off it, keeping clear until the attack is over. Returns the phase after. */
            dodge (): Promise<string>;
            /** Keeps out from under the falling cones until the throw is over and every cone is down (or a mark shows). */
            dodgeCones (): Promise<void>;
            /** Walks up to the dazed owl and claws it `times` (default: until it is up again). */
            claw (times?: number): Promise<void>;
            /** Fights until the owl is beaten (its last life gone). Throws if the owl gets the cat. */
            fight (): Promise<void>;
        };
    }
}

export function installOwlBot ()
{
    const g = () => window.__game!;
    const boss = () => g().getState().boss!;
    const cat = () => g().getState().player!;
    let deaths = -1;
    const until = async (pred: () => boolean, ms: number, what: string) => {
        for (let t = 0; !pred(); t += 16) {
            if (deaths >= 0 && g().getState().deaths !== deaths) throw new Error(`owl bot: the owl got the cat (${what}; owl ${boss().phase} / ${boss().attack})`);
            if (t > ms) throw new Error(`owl bot: timed out ${what} (owl ${boss().phase} / ${boss().attack}, cat col ${(cat().x / 16).toFixed(1)})`);
            await g().wait(16);
        }
    };
    const hold = async (dir: 'left' | 'right', done: () => boolean, ms: number, what: string) => {
        g().hold([dir]);
        try { await until(done, ms, what); } finally { g().release([dir]); }
    };
    const CLEAR_PX = 80;            // off the mark: clear of a slam and of a swoop's lowest stretch
    const RUN_PX_S = 130;           // PLAYER_FEEL.runSpeed (the bot runs in the page: it cannot import it)
    const CONE_CLEAR_PX = 20;       // centres this far apart while a cone passes the cat: half a cone + half the cat + margin
    const HIT_WINDOW_MS = 140;      // a cone passes the cat's height (and more) in this long before it lands
    const falling = () => boss().cones.filter(c => c.landsInMs > 0);
    const striking = () => ['locked', 'diving', 'swoopLocked', 'swooping'].includes(boss().phase);

    async function runOff ()
    {
        const b = boss(), mark = b.mark!.x, left = b.arena.x + 28, right = b.arena.x + b.arena.width - 28;
        const off = cat().x - mark;
        if (Math.abs(off) <= CLEAR_PX) {
            let dir: 'left' | 'right' = Math.abs(off) < 2 ? (mark - left > right - mark ? 'left' : 'right') : off < 0 ? 'left' : 'right';
            if (dir === 'left' && mark - CLEAR_PX < left) dir = 'right';
            if (dir === 'right' && mark + CLEAR_PX > right) dir = 'left';
            await hold(dir, () => Math.abs(cat().x - mark) > CLEAR_PX, 2000, 'running off the mark');
        }
        await until(() => !striking(), 3000, 'waiting for the attack to pass');
    }

    window.__owlBot = {
        async dodge ()
        {
            await until(() => boss().phase === 'locked' || boss().phase === 'swoopLocked', 20000, 'waiting for a mark');
            await runOff();
            return boss().phase;
        },
        async dodgeCones ()
        {
            let held: 'left' | 'right' | null = null;
            const holdOnly = (d: 'left' | 'right' | null) => {
                if (d === held) return;
                if (held) g().release([held]);
                held = d;
                if (d) g().hold([d]);
            };
            try {
                for (let t = 0; (boss().phase === 'throwing' || falling().length > 0) && !striking() && !['locked', 'swoopLocked'].includes(boss().phase); t += 16) {
                    if (deaths >= 0 && g().getState().deaths !== deaths) throw new Error(`owl bot: the owl got the cat (a cone; owl ${boss().phase})`);
                    if (t > 20000) throw new Error('owl bot: the throw goes on and on');
                    const b = boss(), x = cat().x, lo = b.arena.x + 14, hi = b.arena.x + b.arena.width - 14, cones = falling();
                    // How near a cone comes to the cat while it passes the cat's height, if the cat runs at `dir` (0 = stays).
                    const nearest = (dir: number) => Math.min(Infinity, ...cones.map(c => {
                        let m = Infinity;
                        for (let ms = Math.max(0, c.landsInMs - HIT_WINDOW_MS); ms <= c.landsInMs; ms += 16) {
                            m = Math.min(m, Math.abs(Math.max(lo, Math.min(hi, x + dir * RUN_PX_S * ms / 1000)) - c.x));
                        }
                        return m;
                    }));
                    // Away from the owl first (it drops over the cat), staying second, back past it last.
                    const away = Math.abs(b.x - x) < 8 ? (x - lo > hi - x ? -1 : 1) : Math.sign(x - b.x);
                    const order = [away, 0, -away];
                    const dir = order.find(d => nearest(d) >= CONE_CLEAR_PX) ?? order.reduce((p, d) => nearest(d) > nearest(p) ? d : p);
                    holdOnly(dir < 0 ? 'left' : dir > 0 ? 'right' : null);
                    await g().wait(16);
                }
            } finally { holdOnly(null); }
        },
        async claw (times = Infinity)
        {
            for (let n = 0; n < times && boss().phase === 'stuck'; n++) {
                const toward = boss().x > cat().x ? 'right' : 'left';
                if (Math.abs(boss().x - cat().x) >= 22) await hold(toward, () => Math.abs(boss().x - cat().x) < 22 || boss().phase !== 'stuck', 3000, 'walking to the owl');
                else { g().hold([toward]); await g().wait(16); g().release([toward]); }              // face it
                if (boss().phase !== 'stuck') return;
                const hits = boss().hits, hp = boss().hp;
                await g().press(['claw'], 50);
                await until(() => boss().hits !== hits || boss().hp !== hp || boss().phase !== 'stuck', 1000, 'clawing');
                await g().wait(400);                                                                 // the claw's cooldown
            }
        },
        async fight ()
        {
            deaths = g().getState().deaths;
            try {
                for (let n = 0; ; n++) {
                    if (n > 5000) throw new Error('owl bot: the fight goes on and on');
                    const b = boss();
                    if (b.phase === 'beaten' || b.phase === 'fleeing' || b.phase === 'defeated') return;
                    if (g().getState().cutscene) { await g().wait(16); continue; }        // the owl speaks first
                    if (b.phase === 'locked' || b.phase === 'swoopLocked') await runOff();
                    else if (b.phase === 'throwing' || falling().length > 0) await this.dodgeCones();
                    else if (b.phase === 'stuck') await this.claw();
                    else await g().wait(16);
                }
            } finally { deaths = -1; }
        }
    };
}

/** Fights the owl until it is beaten (route.spec, boss.spec). */
export const fightOwl = (page: Page) => page.evaluate(() => window.__owlBot.fight());
