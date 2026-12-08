import { describe, expect, it } from 'vitest';
import { ANIM, AUDIO, LEVELS, STORY, levelOf, STORY_SETS, STORY_SHOTS, type StoryId } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';
import { actorAt, cuesBetween, shotAt, storyBefore, StoryPlayer, type BeatDef } from '../../src/core/story';

const timing = { typeCps: 40, holdMs: 1000, readMsPerChar: 10 };

describe('storyBefore', () => {
    it('shows a scene on the way in from the title or the results', () => {
        expect(storyBefore(1, 'new', STORY.SCENES)?.id).toBe('intro');
        expect(storyBefore(levelOf('dusk'), 'next', STORY.SCENES)?.id).toBe('dusk');
        expect(storyBefore(levelOf('dusk'), 'new', STORY.SCENES)?.id).toBe('dusk');     // a later level chosen on the title
    });

    it('never on a replay or a retry after game over', () => {
        expect(storyBefore(1, 'replay', STORY.SCENES)).toBeNull();
        expect(storyBefore(1, 'retry', STORY.SCENES)).toBeNull();
        expect(storyBefore(levelOf('dusk'), 'retry', STORY.SCENES)).toBeNull();
    });

    it('the hill (M15 step 9): the calm river and the hill in first light, on new / next, never on a replay or retry', () => {
        const hill = levelOf('hill');
        expect(storyBefore(hill, 'next', STORY.SCENES)).toMatchObject({ id: 'hill', backdrop: hill });
        expect(storyBefore(hill, 'new', STORY.SCENES)?.id).toBe('hill');
        expect(storyBefore(hill, 'replay', STORY.SCENES)).toBeNull();
        expect(storyBefore(hill, 'retry', STORY.SCENES)).toBeNull();
    });

    it('nothing before a level without a scene', () => {
        expect(storyBefore(levelOf('cave'), 'next', STORY.SCENES)).toBeNull();     // the cave opens with a scene inside the level (step 7)
        expect(storyBefore(levelOf('bear'), 'next', STORY.SCENES)).toBeNull();     // so will the bear's run (M13 step 8)
        expect(storyBefore(levelOf('dawn'), 'next', STORY.SCENES)).toBeNull();     // so does the dawn (step 9: off the boat, the sniff)
    });

    it('every scene is before a real level, has a platform background, and texts in both languages', () => {
        for (const s of STORY.SCENES) {
            expect(LEVELS[s.before - 1], s.id).toBeDefined();
            expect(LEVELS[s.backdrop - 1]?.kind, s.id).toBe('platform');
            for (const lang of ['sk', 'en'] as const) expect(TEXTS[lang].story[s.id].length, `${s.id} ${lang}`).toBeGreaterThan(0);
            expect(TEXTS.en.story[s.id].length, s.id).toBe(TEXTS.sk.story[s.id].length);
        }
        expect(new Set(STORY.SCENES.map(s => s.before)).size).toBe(STORY.SCENES.length);
    });

    it('the epilogue (after the cottage door, step 10): before no level, the ending tune, an animated shot by the bowl', () => {
        const e = STORY.EPILOGUE;
        expect(STORY.SCENES.some(s => s.id === e.id)).toBe(false);
        expect(e.music).toBe(AUDIO.ENDING_MUSIC);
        expect(TEXTS.sk.story[e.id].length).toBe(2);
        expect(STORY_SHOTS[e.id]?.every(b => STORY_SETS[b.set].bowl && STORY_SETS[b.set].cottage)).toBe(true);
    });
});

describe('StoryPlayer', () => {
    it('types a sentence out letter by letter, holds it, then goes on to the next', () => {
        const p = new StoryPlayer([20, 8], timing);
        p.update(250);                  // 40 letters a second
        expect(p.shown).toBe(10);
        expect(p.typed).toBe(false);
        p.update(250);
        expect(p.shown).toBe(20);
        expect(p.typed).toBe(true);
        p.update(p.holdFor(20) - 1);
        expect(p.line).toBe(0);
        p.update(1);
        expect(p.line).toBe(1);
        expect(p.shown).toBe(0);
    });

    it('is done after the last sentence has been read', () => {
        const p = new StoryPlayer([4], timing);
        p.update(100);
        expect(p.typed).toBe(true);
        p.update(p.holdFor(4));
        expect(p.done).toBe(true);
        expect(p.skipped).toBe(false);
    });

    it('advance: the whole sentence at once, then the next one', () => {
        const p = new StoryPlayer([30, 5], timing);
        p.update(100);
        p.advance();
        expect(p.shown).toBe(30);
        expect(p.line).toBe(0);
        p.update(p.holdFor(30) - 1);        // a fully shown sentence gets its whole reading time
        expect(p.line).toBe(0);
        p.advance();
        expect(p.line).toBe(1);
        p.advance();
        p.advance();
        expect(p.done).toBe(true);
    });

    it('skip ends it at once, and nothing moves after that', () => {
        const p = new StoryPlayer([10, 10, 10], timing);
        p.skip();
        expect(p.done).toBe(true);
        expect(p.skipped).toBe(true);
        p.update(10_000);
        p.advance();
        expect(p.line).toBe(0);
    });

    it('a scene with no sentences is over from the start', () => {
        expect(new StoryPlayer([], timing).done).toBe(true);
    });
});

describe('StoryPlayer with a shot', () => {
    it('a sentence stays at least as long as its beat, but Enter still goes on', () => {
        const p = new StoryPlayer([4, 4], timing, [5000]);
        p.update(100);
        p.update(p.holdFor(4));
        expect(p.line).toBe(0);                 // read, but the beat is still playing
        p.update(5000);
        expect(p.line).toBe(1);
        expect(p.lineMs).toBe(0);
        const q = new StoryPlayer([4, 4], timing, [5000]);
        q.update(100);
        q.advance();
        expect(q.line).toBe(1);
    });
});

describe('the shot', () => {
    const beat: BeatDef = {
        set: 'home', ms: 1000, dark: [0, 0.5],
        actors: {
            cat: [{ t: 0, x: 0, y: 10, anim: 'sleep' }, { t: 500, x: 0, y: 10, anim: 'run' }, { t: 1000, x: 100, y: 10 }],
            bird: [{ t: 200, x: 50, y: 0, anim: 'fly', flip: true }, { t: 600, x: 90, y: 40, hide: true }]
        },
        cues: [{ t: 0, event: 'a' }, { t: 400, event: 'b' }]
    };

    it('moves actors in straight lines from key to key, the animation from the last key passed', () => {
        expect(actorAt(beat.actors.cat, 250)).toEqual({ x: 0, y: 10, anim: 'sleep', flip: false, visible: true });
        expect(actorAt(beat.actors.cat, 750)).toEqual({ x: 50, y: 10, anim: 'run', flip: false, visible: true });
        expect(actorAt(beat.actors.cat, 5000)).toMatchObject({ x: 100, anim: 'run' });
    });

    it('an actor is not shown before its first key, and `hide` takes it away', () => {
        expect(actorAt(beat.actors.bird, 100).visible).toBe(false);
        expect(actorAt(beat.actors.bird, 400)).toEqual({ x: 70, y: 20, anim: 'fly', flip: true, visible: true });
        expect(actorAt(beat.actors.bird, 600).visible).toBe(false);
    });

    it('darkens over the beat and clamps the time to it', () => {
        expect(shotAt(beat, 500).dark).toBeCloseTo(0.25);
        expect(shotAt(beat, 9999).dark).toBeCloseTo(0.5);
        expect(shotAt(beat, -5).actors.cat.x).toBe(0);
    });

    it('fires each cue once, as its time is passed', () => {
        expect(cuesBetween(beat, -1, 16)).toEqual(['a']);
        expect(cuesBetween(beat, 16, 399)).toEqual([]);
        expect(cuesBetween(beat, 399, 416)).toEqual(['b']);
    });
});

describe('the shots in constants', () => {
    const anims = new Set<string>(Object.values(ANIM));
    for (const [id, beats] of Object.entries(STORY_SHOTS)) {
        it(`${id}: a beat per sentence in both languages, known sets and animations, keys in order inside the beat`, () => {
            for (const lang of ['sk', 'en'] as const) expect(beats!.length, lang).toBe(TEXTS[lang].story[id as StoryId].length);
            for (const beat of beats!) {
                expect(STORY_SETS[beat.set], beat.set).toBeDefined();
                for (const [name, keys] of Object.entries(beat.actors)) {
                    keys.forEach((k, i) => {
                        if (k.anim) expect(anims.has(k.anim), `${name} ${k.anim}`).toBe(true);
                        expect(k.t).toBeLessThanOrEqual(beat.ms);
                        if (i > 0) expect(k.t, name).toBeGreaterThan(keys[i - 1].t);
                    });
                }
                for (const c of beat.cues ?? []) expect(c.t).toBeLessThanOrEqual(beat.ms);
            }
        });
    }
});
