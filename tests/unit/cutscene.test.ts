import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ASSETS, BIRD_PROP, CHASE, CUTSCENE, CUTSCENES, HILL, LEVEL, LEVELS, ANIM, OWL_BOSS, SPEAKERS, levelDef, levelOf, WEB } from '../../src/config/constants';
import { LEVEL_MAPS } from '../../src/levels';
import { TEXTS } from '../../src/config/texts';
import { Cutscene, endOf, moveEnd, openingPlays, resolvePlaces, type CutStep } from '../../src/core/cutscene';

const timing = { typeCps: 40, holdMs: 1000, readMsPerChar: 10, arrivePx: 3, maxWalkMs: 2000, maxJumpMs: 1500 };
const texts: Record<string, string> = { hi: 'Ahoj!', bye: 'Dovidenia.' };
const play = (steps: CutStep[]) => new Cutscene('test', steps, timing, k => texts[k].length);
const ground = (x: number) => ({ x, onGround: true });

describe('Cutscene', () => {
    it('plays the steps in order: each starts once, as the one before ends', () => {
        const c = play([{ do: 'wait', ms: 500 }, { do: 'face', dir: -1 }, { do: 'cue', cue: 'owl' }]);
        expect(c.update(16, ground(0)).started).toEqual({ do: 'wait', ms: 500 });
        expect(c.update(400, ground(0)).started).toBeNull();
        expect(c.update(100, ground(0)).started).toEqual({ do: 'face', dir: -1 });
        expect(c.update(16, ground(0)).started).toEqual({ do: 'cue', cue: 'owl' });
        expect(c.done).toBe(false);
        c.update(16, ground(0));
        expect(c.done).toBe(true);
        expect(c.skipped).toBe(false);
    });

    it('walk: holds the arrow towards x until the cat is there', () => {
        const c = play([{ do: 'walk', x: 100 }, { do: 'walk', x: 40 }]);
        c.update(16, ground(10));
        expect(c.update(16, ground(10)).input).toMatchObject({ right: true, left: false });
        expect(c.update(16, ground(98)).started).toEqual({ do: 'walk', x: 40 });     // within ARRIVE_PX
        expect(c.update(16, ground(98)).input).toMatchObject({ left: true, right: false });
    });

    it('walk: gives up after maxWalkMs (a wall in the way never hangs the scene)', () => {
        const c = play([{ do: 'walk', x: 500 }]);
        c.update(16, ground(0));
        c.update(timing.maxWalkMs, ground(0));
        expect(c.done).toBe(true);
    });

    it('jump: presses jump once, holds it while in the air, ends on landing', () => {
        const c = play([{ do: 'jump', x: 50 }]);
        const first = c.update(16, ground(0));
        expect(first.input).toMatchObject({ jumpPressed: true, jumpHeld: true });
        const air = c.update(16, { x: 10, onGround: false });
        expect(air.input).toMatchObject({ jumpPressed: false, jumpHeld: true, right: true });
        c.update(16, { x: 40, onGround: false });
        expect(c.done).toBe(false);
        c.update(16, ground(50));
        expect(c.done).toBe(true);
    });

    it('slide: down the rock faster and faster (t²), then in the air off the lip until the cat lands', () => {
        const c = play([{ do: 'slide', ms: 1000 }, { do: 'wait', ms: 100 }]);
        expect(c.slideAt).toBeNull();                                   // not started yet
        expect(c.update(16, ground(0)).started).toEqual({ do: 'slide', ms: 1000 });
        expect(c.slideAt).toBe(0);
        c.update(500, { x: 50, onGround: false });
        expect(c.slideAt).toBeCloseTo(0.25);                            // half the time, a quarter of the way
        c.update(400, { x: 80, onGround: false });
        expect(c.slideAt).toBeCloseTo(0.81);
        expect(c.update(100, { x: 100, onGround: false }).started).toBeNull();
        expect(c.slideAt).toBeNull();                                   // off the lip: the cat flies on by itself
        expect(c.update(200, { x: 120, onGround: false }).started).toBeNull();
        expect(c.update(16, ground(130)).started).toEqual({ do: 'wait', ms: 100 });     // landed
    });

    it('slide: never hangs if the cat does not land (at most maxJumpMs after the lip)', () => {
        const c = play([{ do: 'slide', ms: 300 }]);
        c.update(16, ground(0));
        c.update(300, { x: 0, onGround: false });
        c.update(timing.maxJumpMs, { x: 0, onGround: false });
        expect(c.done).toBe(true);
    });

    it('say: a line types out and goes when read; Enter shows it whole, then sends it away', () => {
        const c = play([{ do: 'say', text: 'hi' }, { do: 'say', text: 'bye', who: 'owl', mood: 'angry' }]);
        c.update(16, ground(0));
        expect(c.line).toEqual({ text: 'hi', who: 'cat', mood: 'calm', shown: 0, length: 5 });     // the cat, calm, by default
        c.update(50, ground(0));
        expect(c.line!.shown).toBe(2);
        c.advance();
        expect(c.line!.shown).toBe(5);
        c.advance();
        c.update(16, ground(0));
        expect(c.line).toMatchObject({ text: 'bye', who: 'owl', mood: 'angry' });
        c.update(10_000, ground(0));            // typed …
        c.update(10_000, ground(0));            // … and read
        expect(c.done).toBe(true);
        expect(c.line).toBeNull();
    });

    it('pose: the animation starts with the step, then it waits its ms', () => {
        const c = play([{ do: 'pose', anim: 'sleep', ms: 300 }, { do: 'pose', anim: null }]);
        expect(c.update(16, ground(0)).started).toMatchObject({ anim: 'sleep' });
        expect(c.update(299, ground(0)).started).toBeNull();
        expect(c.update(1, ground(0)).started).toMatchObject({ anim: null });
    });

    it('skip: over at once; the cues not played yet are listed', () => {
        const c = play([{ do: 'cue', cue: 'a' }, { do: 'wait', ms: 1000 }, { do: 'cue', cue: 'b' }, { do: 'say', text: 'hi' }]);
        c.update(16, ground(0));
        c.update(16, ground(0));
        expect(c.cuesLeft).toEqual(['b']);
        c.skip();
        expect(c.done && c.skipped).toBe(true);
        expect(c.update(16, ground(0)).started).toBeNull();
    });
});

describe('resolvePlaces and the dash', () => {
    it('a walk, jump or place to a named place goes to its x; numbers stay; an unknown place is an error', () => {
        expect(resolvePlaces([{ do: 'walk', x: 'goal', run: 2 }, { do: 'jump', x: 'goal' }, { do: 'jump' }, { do: 'walk', x: 7 }, { do: 'wait', ms: 5 }, { do: 'place', x: 'cave' }], { goal: 300, cave: 36 }))
            .toEqual([{ do: 'walk', x: 300, run: 2 }, { do: 'jump', x: 300 }, { do: 'jump' }, { do: 'walk', x: 7 }, { do: 'wait', ms: 5 }, { do: 'place', x: 36 }]);
        expect(() => resolvePlaces([{ do: 'walk', x: 'door' }], { goal: 300 })).toThrow(/door/);
    });

    it('`run` is how much faster the cat goes while a walk step plays, else 1', () => {
        const c = play([{ do: 'wait', ms: 100 }, { do: 'walk', x: 200, run: 1.7 }, { do: 'wait', ms: 100 }]);
        c.update(16, ground(0));
        expect(c.run).toBe(1);
        c.update(100, ground(0));
        expect(c.run).toBe(1.7);
        c.update(16, ground(199));
        expect(c.run).toBe(1);
        c.skip();
        expect(c.run).toBe(1);
    });
});

describe('place and finishing', () => {
    it('place: done the moment it starts (Game puts the cat there)', () => {
        const c = play([{ do: 'place', x: 36 }, { do: 'wait', ms: 100 }]);
        expect(c.update(16, ground(88)).started).toEqual({ do: 'place', x: 36 });
        expect(c.update(16, ground(36)).started).toEqual({ do: 'wait', ms: 100 });
    });

    it('finishing: only while the last step is a walk or jump (into the goal: the scene ends with the level)', () => {
        const boat = play([{ do: 'wait', ms: 100 }, { do: 'jump', x: 300 }]);
        boat.update(16, ground(0));
        expect(boat.finishing).toBe(false);
        boat.update(100, ground(0));
        expect(boat.finishing).toBe(true);
        const owl = play([{ do: 'walk', x: 300 }, { do: 'wait', ms: 100 }]);
        owl.update(16, ground(0));
        expect(owl.finishing).toBe(false);              // a wait after the last move: the goal counts once it is over
        owl.update(16, ground(300));
        expect(owl.finishing).toBe(false);
    });
});

describe('endOf', () => {
    it('the cat ends at its last walk or jump, facing the way it last went or was turned', () => {
        expect(endOf([{ do: 'walk', x: 200 }, { do: 'say', text: 'hi' }], { x: 100, facing: -1 })).toEqual({ x: 200, facing: 1 });
        expect(endOf([{ do: 'walk', x: 200 }, { do: 'face', dir: -1 }], { x: 100, facing: 1 })).toEqual({ x: 200, facing: -1 });
        expect(endOf([{ do: 'jump' }, { do: 'wait', ms: 5 }], { x: 100, facing: -1 })).toEqual({ x: 100, facing: -1 });
        expect(endOf([{ do: 'place', x: 20 }, { do: 'jump', x: 72 }], { x: 72, facing: 1 })).toEqual({ x: 72, facing: 1 });
        expect(endOf([{ do: 'place', x: 36 }, { do: 'wait', ms: 5 }], { x: 88, facing: 1 })).toEqual({ x: 36, facing: 1 });
    });
});

describe('move (the run from the bear, M13 step 8)', () => {
    it('glides over its ms, eased in and out, then the next step starts; nothing else moves the cat', () => {
        const c = play([{ do: 'move', x: 40, z: -100, ms: 1000 }, { do: 'cue', cue: 'pebble' }]);
        expect(c.update(16, ground(0)).started).toEqual({ do: 'move', x: 40, z: -100, ms: 1000 });
        expect(c.moveAt).toEqual({ x: 40, z: -100, t: 0 });
        c.update(250, ground(0));
        const quarter = c.moveAt!.t;
        expect(quarter).toBeGreaterThan(0);
        expect(quarter).toBeLessThan(0.25);                      // slow at the start
        expect(c.update(250, ground(0)).input).toMatchObject({ left: false, right: false });
        expect(c.moveAt!.t).toBeCloseTo(0.5, 5);
        expect(c.update(500, ground(0)).started).toEqual({ do: 'cue', cue: 'pebble' });
        expect(c.moveAt).toBeNull();
    });

    it('moveEnd: where the last move leaves the cat (or where it was)', () => {
        expect(moveEnd([{ do: 'move', x: 40, z: -100, ms: 10 }, { do: 'wait', ms: 5 }, { do: 'move', x: 0, z: 0, ms: 10 }], { x: 9, z: 9 })).toEqual({ x: 0, z: 0 });
        expect(moveEnd([{ do: 'wait', ms: 5 }], { x: 9, z: -9 })).toEqual({ x: 9, z: -9 });
    });

    it('a skip leaves the cues not played yet', () => {
        const c = play([{ do: 'move', x: 1, z: 1, ms: 100 }, { do: 'cue', cue: 'a' }, { do: 'cue', cue: 'b' }]);
        c.update(16, ground(0));
        c.skip();
        expect(c.cuesLeft).toEqual(['a', 'b']);
        expect(c.moveAt).toBeNull();
    });
});

describe('openingPlays', () => {
    it('only on the ways in it lists', () => {
        expect(openingPlays({ on: ['new'] }, 'new')).toBe(true);
        expect(openingPlays({ on: ['new'] }, 'replay')).toBe(false);
        expect(openingPlays(undefined, 'new')).toBe(false);
    });
});

describe('the scripts in constants', () => {
    const anims = new Set<string>([...Object.values(ANIM), ...Object.values(CHASE.DEN.POSE)]);   // the run's poses are frames of its own art
    it('every line has a text in both languages and a known speaker and mood, every pose is a known animation', () => {
        for (const [id, steps] of Object.entries(CUTSCENES)) {
            for (const s of steps) {
                if (s.do === 'say') {
                    for (const lang of ['sk', 'en'] as const) expect(TEXTS[lang].dialogue[s.text], `${id} ${lang}`).toBeTruthy();
                    const who = SPEAKERS[s.who ?? 'cat'];
                    expect(who, `${id} ${s.who}`).toBeDefined();
                    expect(who.moods[s.mood ?? 'calm'], `${id} ${s.mood}`).toBeDefined();
                }
                if (s.do === 'pose' && s.anim) expect(anims.has(s.anim), `${id} ${s.anim}`).toBe(true);
            }
        }
    });

    it('every level opening names a script', () => {
        for (const l of LEVELS) if ((l.kind === 'platform' || l.kind === 'chase') && l.opening) expect(CUTSCENES[l.opening.script], l.name).toBeDefined();
    });

    it('the bear\'s run opens in the den on a new game and on the way from the cave, never on a replay or a retry (M13 step 8)', () => {
        const bear = levelDef(levelOf('bear'));
        expect(bear.kind === 'chase' && bear.opening).toEqual({ script: 'bear-den', on: ['new', 'next'] });
        for (const entry of ['replay', 'retry'] as const) expect(openingPlays(bear.kind === 'chase' ? bear.opening : undefined, entry)).toBe(false);
        const steps = CUTSCENES['bear-den'];
        const D = CHASE.DEN;
        expect(steps[0]).toMatchObject({ do: 'pose', anim: D.POSE.SNEAK });
        expect(steps.filter(s => s.do === 'say')).toEqual([{ do: 'say', text: 'denHush' }, { do: 'say', text: 'denRoar', who: 'bear', mood: 'angry' }]);
        const at = (cue: string) => steps.findIndex(s => s.do === 'cue' && s.cue === cue);
        expect(at(D.CUE.PEBBLE)).toBeLessThan(at(D.CUE.WAKE));                 // the pebble wakes it, then it roars
        expect(at(D.CUE.WAKE)).toBeLessThan(at(D.CUE.ROAR));
        expect(at(D.CUE.ROAR)).toBeLessThan(steps.findIndex(s => s.do === 'say' && s.text === 'denRoar'));
        expect(moveEnd(resolvePlaces(steps, {}), D.START)).toEqual({ x: 0, z: 0 });      // the run starts where it always does
        // The cat creeps in from behind the bear and passes it beside it (never through it).
        expect(D.START.z).toBeLessThan(-CHASE.BEAR.GAP_PX);
        for (const s of steps) if (s.do === 'move' && s.z !== 0) expect(Math.abs(s.x)).toBeGreaterThan((CHASE.BEAR.WIDTH + CHASE.CAT.WIDTH) / 2);
    });

    it('level 1 opens with the cat waking in its thicket on a new game only, and it never walks off (step 5)', () => {
        const l1 = LEVELS[0];
        expect(l1.kind === 'platform' && l1.opening).toEqual({ script: 'forest-wake', on: ['new'] });
        expect(l1.kind === 'platform' && l1.thicket).toBeTruthy();
        const steps = CUTSCENES['forest-wake'];
        expect(steps[0]).toMatchObject({ do: 'pose', anim: ANIM.CAT_SLEEP });
        expect(steps.some(s => s.do === 'walk' || s.do === 'jump')).toBe(false);
        expect(steps.filter(s => s.do === 'say')).toEqual([{ do: 'say', text: 'wake', mood: 'sad' }]);
        expect(openingPlays(l1.kind === 'platform' ? l1.opening : undefined, 'replay')).toBe(false);
    });

    it('level 2 opens with the slide down the rock on a new game and on the way from level 1, never on a replay (step 7)', () => {
        const l2 = LEVELS[1];
        expect(l2.kind === 'platform' && l2.opening).toEqual({ script: 'cave-slide', on: ['new', 'next'] });
        expect(l2.kind === 'platform' && l2.entrance && l2.slide).toBeTruthy();
        const steps = CUTSCENES['cave-slide'];
        expect(steps[0]).toMatchObject({ do: 'slide' });
        expect(steps).toContainEqual({ do: 'cue', cue: 'shake' });
        expect(steps).toContainEqual(expect.objectContaining({ do: 'pose', anim: ANIM.CAT_SHAKE }));
        expect(steps.filter(s => s.do === 'say').map(s => s.do === 'say' && s.text)).toEqual(['slideClose', 'slideBird']);
        for (const entry of ['replay', 'retry'] as const) expect(openingPlays(l2.kind === 'platform' ? l2.opening : undefined, entry)).toBe(false);
    });

    it('a level with a slide step in its opening has a slide rock under its entrance', () => {
        for (const l of LEVELS) {
            if (l.kind !== 'platform' || !l.opening) continue;
            if (CUTSCENES[l.opening.script].some(s => s.do === 'slide')) expect(l.entrance && l.slide, l.map).toBeTruthy();
        }
    });

    // Where each script plays: a level's opening, and the Tiled `scene` rectangles of its map.
    type TiledObject = { name: string; type: string; x: number; y: number; width: number; properties?: { name: string; value: unknown }[] };
    const objectsOf = (map: string) => ((LEVEL_MAPS[map] as { layers: { name: string; objects?: TiledObject[] }[] }).layers
        .find(l => l.name === LEVEL.OBJECT_LAYER)?.objects ?? []);
    const uses = LEVELS.flatMap(l => l.kind !== 'platform' ? [] : [
        ...(l.opening ? [{ map: l.map, script: l.opening.script }] : []),
        ...objectsOf(l.map).filter(o => o.type === LEVEL.SCENE_TYPE)
            .map(o => ({ map: l.map, script: String(o.properties?.find(p => p.name === CUTSCENE.PROPERTY)?.value) }))
    ]);

    it('every script plays somewhere, and every one played exists', () => {
        for (const u of uses) expect(CUTSCENES[u.script], `${u.map} ${u.script}`).toBeDefined();
        const chaseOpenings = LEVELS.flatMap(l => l.kind === 'chase' && l.opening ? [l.opening.script] : []);
        // Started from code: the thanks once the claw tears the web, in a level whose map has one (M14 step 10).
        const webScenes = LEVELS.some(l => l.kind === 'platform' && objectsOf(l.map).some(o => o.type === LEVEL.WEB_TYPE)) ? [WEB.FREE_SCENE as string] : [];
        // … and the owl boss's two (2026-12-20): before the fight and the finale with the bird, in a level with an arena.
        const bossScenes = LEVELS.some(l => l.kind === 'platform' && objectsOf(l.map).some(o => o.type === LEVEL.ARENA_TYPE)) ? Object.values(OWL_BOSS.SCENE) as string[] : [];
        for (const id of Object.keys(CUTSCENES)) expect(uses.some(u => u.script === id) || chaseOpenings.includes(id) || webScenes.includes(id) || bossScenes.includes(id), id).toBe(true);
    });

    it('the owl boss\'s scenes: their lines in both languages, their birds the two the finale makes, their cues known', () => {
        const birds = [OWL_BOSS.CUE.BIRD, OWL_BOSS.CUE.BIRD_CAT] as string[];
        const own = [OWL_BOSS.CUE.HOOT, OWL_BOSS.CUE.FLEE] as string[];
        for (const id of Object.values(OWL_BOSS.SCENE)) {
            for (const st of CUTSCENES[id]) {
                if (st.do === 'say') for (const lang of ['sk', 'en'] as const) expect(TEXTS[lang].dialogue[st.text], `${lang} ${st.text}`).toBeTruthy();
                if (st.do !== 'cue') continue;
                const [who, what] = st.cue.split(':');
                if (what === undefined) expect(own, st.cue).toContain(st.cue);
                else {
                    expect(birds, st.cue).toContain(who);
                    expect(Object.values(BIRD_PROP.CUE) as string[], st.cue).toContain(what);
                }
            }
        }
        // The finale: the bird lands on the owl's head before it pecks, and the owl gives up before it flees.
        const cues = CUTSCENES[OWL_BOSS.SCENE.FINALE].flatMap(st => st.do === 'cue' ? [st.cue] : st.do === 'say' ? [st.text] : []);
        expect(cues.indexOf(`${OWL_BOSS.CUE.BIRD}:in`)).toBeLessThan(cues.indexOf(`${OWL_BOSS.CUE.BIRD}:peck`));
        expect(cues.indexOf('owlGiveUp')).toBeLessThan(cues.indexOf(OWL_BOSS.CUE.FLEE));
    });

    it('every named place a script goes to is in each level it plays in (the goal, the spawn, Tiled place points)', () => {
        for (const { map, script } of uses) {
            const objects = objectsOf(map);
            const places = new Set<string>([CUTSCENE.PLACE, ...objects.filter(o => o.type === LEVEL.GOAL_TYPE).map(() => 'goal'),
                ...objects.filter(o => o.type === LEVEL.PLACE_TYPE).map(o => o.name)]);
            for (const st of CUTSCENES[script]) {
                if ((st.do === 'walk' || st.do === 'jump' || st.do === 'place') && typeof st.x === 'string') expect(places.has(st.x), `${map} ${script} ${st.x}`).toBe(true);
            }
        }
    });

    it('every bird cue names a bird of the level it plays in, every glint cue has a glint point there', () => {
        for (const { map, script } of uses) {
            const objects = objectsOf(map);
            const birds = new Set(objects.filter(o => o.type === LEVEL.BIRD_TYPE).map(o => o.name));
            for (const st of CUTSCENES[script]) {
                if (st.do !== 'cue') continue;
                const [who, what] = st.cue.split(':');
                if (what !== undefined) {
                    expect(birds.has(who), `${map} ${st.cue}`).toBe(true);
                    expect(Object.values(BIRD_PROP.CUE) as string[], st.cue).toContain(what);
                }
                if (st.cue === CUTSCENE.GLINT_CUE) expect(objects.some(o => o.type === LEVEL.GLINT_TYPE), `${map} glint`).toBe(true);
            }
        }
    });

    it('the dusk forest opens out of the cave with the glint and the bird flying on (no line: the story scene before it speaks); it ends with the bird flying off into the deep woods (M14 step 2)', () => {
        const l3 = levelDef(levelOf('dusk'));
        expect(l3.kind === 'platform' && l3.opening).toEqual({ script: 'dusk-arrive', on: ['new', 'next'] });
        const open = CUTSCENES['dusk-arrive'];
        expect(open[0]).toEqual({ do: 'place', x: 'cave' });
        expect(open.some(s => s.do === 'say')).toBe(false);
        expect(open.flatMap(s => s.do === 'cue' ? [s.cue] : [])).toEqual(['emerge', 'glint', 'bird-start:chirp', 'bird-start:off']);
        const woods = CUTSCENES['bird-woods'];
        expect(woods.filter(s => s.do === 'say')).toEqual([{ do: 'say', text: 'birdChip', who: 'bird' }, { do: 'say', text: 'darkWoods', mood: 'sad' }]);
        expect(woods.flatMap(s => s.do === 'cue' ? [s.cue] : [])).toEqual(['bird-woods:in', 'bird-woods:chirp', 'bird-woods:off']);
        expect(woods.at(-1)).toEqual({ do: 'walk', x: 'goal' });      // walking into the dark ends the level
        expect(l3.kind === 'platform' && l3.exit).toMatchObject({ key: 'exit-woods', at: 'mapEnd', front: true });
    });

    it('the cave ends with the bird flying into the tunnel and the cat running after it (2026-12-11)', () => {
        const end = CUTSCENES['cave-bird'];
        expect(end[0]).toEqual({ do: 'walk', x: 'cave-bird' });
        expect(end.filter(s => s.do === 'say')).toEqual([{ do: 'say', text: 'birdChip', who: 'bird' }, { do: 'say', text: 'caveBird' }]);
        expect(end.flatMap(s => s.do === 'cue' ? [s.cue] : [])).toEqual(['cave-end:chirp', 'cave-end:off']);
        expect(end.at(-1)).toEqual({ do: 'walk', x: 'goal' });      // into the tunnel: the level is over
    });

    it('the dawn opens with the slide down the dewy bank (2026-12-19), the sniff and the line, down from the hill with no boat any more (step 9, M15)', () => {
        const l5 = levelDef(levelOf('dawn'));
        expect(l5.kind === 'platform' && l5.opening).toEqual({ script: 'dawn-home', on: ['new', 'next'] });
        expect(l5.kind === 'platform' && l5.entrance).toMatchObject({ key: 'entrance-dawn-slide' });
        expect(l5.kind === 'platform' && l5.slide).toBeTruthy();
        expect(l5.kind === 'platform' && l5.entrance!.at).toBeUndefined();          // on the floor, not over water
        const steps = CUTSCENES['dawn-home'];
        expect(steps[0]).toMatchObject({ do: 'slide' });                         // down the bank first, as in level 2
        expect(steps).not.toContainEqual(expect.objectContaining({ do: 'place' }));
        expect(steps).not.toContainEqual(expect.objectContaining({ do: 'jump' }));
        expect(steps).toContainEqual({ do: 'cue', cue: 'sniff' });
        expect(steps).toContainEqual(expect.objectContaining({ do: 'pose', anim: ANIM.CAT_SNIFF }));
        expect(steps.at(-1)).toEqual({ do: 'say', text: 'smellHome', mood: 'happy' });
        expect(CUTSCENES['jetty-home']).toBeUndefined();
    });

    it('the hill opens off the boat at the jetty: the firefly\'s goodbye, the bird up the hill, a far owl (M15 step 3)', () => {
        const hill = levelDef(levelOf('hill'));
        if (hill.kind !== 'platform') throw new Error('platform');
        expect(hill.opening).toEqual({ script: 'hill-landing', on: ['new', 'next'] });
        expect(hill.entrance).toMatchObject({ key: 'entrance-jetty', at: 'mapStart' });
        expect(hill.firefly).toBe('farewell');
        const steps = CUTSCENES['hill-landing'];
        expect(steps[0]).toEqual({ do: 'place', x: 'boat' });
        expect(steps).toContainEqual(expect.objectContaining({ do: 'jump', x: 'spawn' }));
        const cues = steps.flatMap(st => st.do === 'cue' ? [st.cue] : []);
        expect(cues).toEqual(['firefly-bye', 'firefly-home', 'hill-start:chirp', 'hill-start:off', 'owl-far']);
        expect(steps).toContainEqual({ do: 'say', text: 'fireflyBye', who: 'firefly' });
        expect(steps.slice(-2)).toEqual([{ do: 'say', text: 'hillHigh', mood: 'sad' }, { do: 'say', text: 'hillGuard', mood: 'sad' }]);
        // The places and the bird it needs are on the map.
        const objs = objectsOf('hill');
        for (const name of ['boat', 'lantern', 'firefly-home']) expect(objs.some(o => o.type === 'place' && o.name === name)).toBe(true);
        expect(objs.find(o => o.type === 'bird')).toMatchObject({ name: 'hill-start' });
        expect(objectsOf('level5').some(o => o.type === 'place' && o.name === 'boat')).toBe(false);
    });

    it('the hilltop (M15 step 9; 2026-12-18 no owl): to the signpost, the smoke, the bird onto the sign, the cat reads it, the bird off; into the goal', () => {
        const steps = CUTSCENES['hill-top'];
        const cues = steps.flatMap(st => st.do === 'cue' ? [st.cue] : []);
        expect(cues).toEqual([HILL.SMOKE.CUE, 'hill-top:in', 'hill-top:chirp', 'hill-top:chirp', 'hill-top:off']);
        expect(steps[0]).toEqual({ do: 'walk', x: 'signpost' });
        expect(steps.some(st => st.do === 'say' && st.who === 'owl')).toBe(false);
        const said = steps.flatMap(st => st.do === 'say' ? [st.text] : []);
        expect(said).toEqual(['hillSign']);
        const at = (cue: string) => steps.findIndex(st => st.do === 'cue' && st.cue === cue);
        const read = steps.findIndex(st => st.do === 'say' && st.text === 'hillSign');
        expect(at('hill-top:in')).toBeLessThan(read);                     // the bird on the sign first
        expect(at('hill-top:off')).toBeGreaterThan(read);                 // then off, and the cat after it
        expect(steps.at(-1)).toEqual({ do: 'walk', x: 'goal' });          // the level is over with it
        for (const lang of ['sk', 'en'] as const) expect(TEXTS[lang].dialogue.hillSign, lang).toBeTruthy();
        expect(TEXTS.sk.dialogue.hillSign).toContain('Tadiaľto domov');
        // On the map: the scene past the ravine's vine (landing), the summit, the owl's perch at the slope's foot, the smoke, the birds.
        const objs = objectsOf('hill');
        const scene = objs.find(o => o.type === LEVEL.SCENE_TYPE && o.properties?.some(p => p.name === CUTSCENE.PROPERTY && p.value === 'hill-top'))!;
        expect(scene.properties).toContainEqual(expect.objectContaining({ name: CUTSCENE.LANDING_PROPERTY, value: true }));
        const summit = objs.find(o => o.type === LEVEL.PLACE_TYPE && o.name === 'summit')!;
        expect(summit.x).toBeGreaterThanOrEqual(scene.x);
        expect(summit.x).toBeLessThanOrEqual(scene.x + scene.width);
        // The signpost prop and its place between the summit and the goal.
        const signPlace = objs.find(o => o.type === LEVEL.PLACE_TYPE && o.name === 'signpost')!;
        const signProp = objs.find(o => o.type === LEVEL.PROP_TYPE && o.name === 'sign')!;
        const goal = objs.find(o => o.type === LEVEL.GOAL_TYPE)!;
        expect(signPlace.x).toBeGreaterThan(summit.x);
        const vine = objs.filter(o => o.type === 'vine').at(-1)!;      // the ravine's, under the summit's edge
        expect(vine.x).toBeLessThan(scene.x);
        expect(scene.x - vine.x).toBeLessThan(3 * 16);
        expect(signPlace.x).toBeLessThan(goal.x);
        expect(Math.abs(signProp.x - signPlace.x)).toBeLessThan(32);
        // The owl on a dry tree's branch: only the one waiting at the slope's foot ('owl-wake'; the hilltop's went 2026-12-18).
        const trees = objs.filter(o => o.type === LEVEL.PROP_TYPE && o.name === 'dead-tree');
        const perches = objs.filter(o => o.type === LEVEL.OWL_PERCH_TYPE);
        expect(perches.map(o => o.name)).toEqual(['owl-wake']);
        for (const perch of perches) {
            const tree = trees.find(t => Math.abs(perch.x - t.x) < 32)!;      // on its branch
            expect(tree, perch.name).toBeDefined();
            expect(perch.y).toBeLessThan(tree.y);
        }
        expect(perches.find(o => o.name === 'owl-wake')!.properties).toContainEqual(expect.objectContaining({ name: HILL.OWL.PERCHED_PROPERTY, value: true }));
        expect(objs.some(o => o.type === LEVEL.SCENE_TYPE && o.properties?.some(p => p.name === CUTSCENE.PROPERTY && p.value === 'owl-wake'))).toBe(true);
        const wake = CUTSCENES['owl-wake'];
        expect(wake.flatMap(st => st.do === 'cue' ? [st.cue] : [])).toEqual(['owl-wake-hoot', 'owl-wake-off']);
        expect(wake).toContainEqual({ do: 'say', text: 'owlAgain', who: 'owl', mood: 'sly' });
        expect(objs.filter(o => o.type === LEVEL.SMOKE_TYPE)).toHaveLength(1);
        const birds = objs.filter(o => o.type === LEVEL.BIRD_TYPE);
        const prop = (o: TiledObject, name: string) => o.properties?.find(p => p.name === name)?.value;
        // The waiting birds hand on to one another up the hill; the last flies off on its own (2026-12-18); the hilltop's
        // arrives in the scene onto the sign and flies down.
        let bird = birds.find(o => prop(o, BIRD_PROP.WAITS_PROPERTY) === true && !birds.some(b => prop(b, BIRD_PROP.NEXT_PROPERTY) === o.name))!;
        const chain = [bird.name];
        while (prop(bird, BIRD_PROP.NEXT_PROPERTY)) { bird = birds.find(o => o.name === prop(bird, BIRD_PROP.NEXT_PROPERTY))!; chain.push(bird.name); }
        expect(chain).toEqual(['wait-1', 'wait-2', 'wait-3']);
        expect(typeof prop(bird, BIRD_PROP.LEAVE_DX_PROPERTY)).toBe('number');
        const top = birds.find(o => o.name === 'hill-top')!;
        expect(prop(top, BIRD_PROP.ARRIVES_PROPERTY)).toBe(true);
        expect(prop(top, BIRD_PROP.DOWN_PROPERTY)).toBe(true);
        expect(Math.abs(top.x - signProp.x)).toBeLessThan(8);            // on the sign
        expect(top.y).toBeLessThan(signProp.y - 16);
        chain.push('hill-top');
        for (let i = 1; i < chain.length; i++) expect(birds.find(o => o.name === chain[i])!.y).toBeLessThan(birds.find(o => o.name === chain[i - 1])!.y);   // up the hill
    });

    it('level 1 ends with the owl chase: the owl woken, then diving, the cat dashing into the goal (step 6)', () => {
        const cues = CUTSCENES['owl-chase'].flatMap(st => st.do === 'cue' ? [st.cue] : []);
        expect(cues).toEqual(['owl-wake', 'owl-dive']);
        expect(CUTSCENES['owl-chase']).toContainEqual({ do: 'say', text: 'owlPrey', who: 'owl', mood: 'sly' });
        expect(CUTSCENES['owl-chase']).toContainEqual(expect.objectContaining({ do: 'walk', x: 'goal' }));
        const dash = CUTSCENES['owl-chase'].find(st => st.do === 'walk');
        expect(dash?.do === 'walk' && dash.run).toBeGreaterThan(1);
    });

    it('the lines have the same keys in both languages', () => {
        expect(Object.keys(TEXTS.en.dialogue).sort()).toEqual(Object.keys(TEXTS.sk.dialogue).sort());
    });

    it('every speaker has a calm face, a voice, and both mouth frames of each mood in its portrait sheet', () => {
        // Frames in each sheet, from the PNG's size (IHDR: width and height at bytes 16 and 20).
        const sheets = [ASSETS.PORTRAIT_CAT, ASSETS.PORTRAIT_OWL, ASSETS.PORTRAIT_BIRD, ASSETS.PORTRAIT_BEAR, ASSETS.PORTRAIT_FIREFLY];
        const frames: Record<string, number> = Object.fromEntries(sheets.map(a => {
            const png = readFileSync(`public/${a.url}`);
            return [a.key, (png.readUInt32BE(16) / a.frameWidth) * (png.readUInt32BE(20) / a.frameHeight)];
        }));
        for (const [name, sp] of Object.entries(SPEAKERS)) {
            expect(sp.moods.calm, name).toBeDefined();
            expect(sp.voice.length, name).toBeGreaterThan(0);
            for (const f of Object.values(sp.moods)) expect(f + 1, name).toBeLessThan(frames[sp.portrait]);
            for (const mood of Object.keys(sp.moodVoice ?? {})) expect(sp.moods[mood], `${name} ${mood}`).toBeDefined();
        }
    });
});
