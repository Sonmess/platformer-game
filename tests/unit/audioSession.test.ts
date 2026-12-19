import { describe, expect, it } from 'vitest';
import { setAudioSession } from '../../src/core/audioSession';
import { AUDIO } from '../../src/config/constants';

describe('the audio session (iPhone silent switch, 2026-12-19)', () => {
    it('asks for playback, so an iPhone plays the game even with the silent switch on', () => {
        expect(AUDIO.SESSION_TYPE).toBe('playback');
    });

    it('sets the type where the browser has an audio session (Safari 17+)', () => {
        const nav = { audioSession: { type: 'auto' } };
        expect(setAudioSession(nav, 'playback')).toBe(true);
        expect(nav.audioSession.type).toBe('playback');
    });

    it('leaves a browser without one alone', () => {
        expect(setAudioSession({}, 'playback')).toBe(false);
        expect(setAudioSession(undefined, 'playback')).toBe(false);
    });

    it('keeps the default when the browser refuses the type', () => {
        const refusing = { audioSession: { get type () { return 'auto'; }, set type (_: string) { throw new Error('no'); } } };
        expect(setAudioSession(refusing, 'playback')).toBe(false);
        const ignoring = { audioSession: { get type () { return 'auto'; }, set type (_: string) { /* ignored */ } } };
        expect(setAudioSession(ignoring, 'playback')).toBe(false);
    });
});
