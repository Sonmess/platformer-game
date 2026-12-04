import Phaser, { Scene } from 'phaser';
import { AUDIO, LEVELS, audioUrls, type MusicTrack } from '../config/constants';
import { audioFormats, audioLoad, trimMp3Buffers } from '../systems/audioTrim';
import { music } from '../systems/Music';

/** Every music track: the title's first (Preload loads it), then the levels in order (the likeliest next), the boss and
 *  the ending. */
export function allMusic (): MusicTrack[]
{
    return [...new Set([AUDIO.TITLE_MUSIC, ...LEVELS.map(l => l.music), AUDIO.BOSS_MUSIC, AUDIO.ENDING_MUSIC])];
}

/**
 * Loads the music the title screen does not need, in the background (M11 step 4): Preload loads only the sounds and the
 * title's theme, so the title shows sooner. Launched by Preload, it runs on its own (title restarts and level switches
 * do not touch its loader) and stops once everything is in. Each track that arrives is trimmed (MP3) and handed to
 * `music`, which starts it if a scene already asked for it.
 */
export class MusicLoad extends Scene
{
    constructor ()
    {
        super('MusicLoad');
    }

    create ()
    {
        const missing = allMusic().filter(t => !this.cache.audio.exists(t.key));
        if (missing.length === 0) { this.scene.stop(); return; }
        const formats = audioFormats();
        this.load.on(Phaser.Loader.Events.FILE_COMPLETE, (key: string, type: string) => {
            const track = missing.find(t => t.key === key);
            if (type !== 'audio' || !track) return;
            trimMp3Buffers(this.game, [track]);
            audioLoad.background.push(key);
            music.loaded(this, track);
        });
        this.load.once(Phaser.Loader.Events.COMPLETE, () => this.scene.stop());
        for (const track of missing) this.load.audio(track.key, audioUrls(track.url, formats));
        this.load.start();
    }
}
