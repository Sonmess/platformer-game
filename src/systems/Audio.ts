import Phaser from 'phaser';
import { AUDIO, CUTSCENE, JUICE, PLAYER_FEEL, SETTINGS, SPEAKERS, type FeatherKind } from '../config/constants';
import { playerSettings, volumeFactor } from '../core/settings';
import { EV, events } from '../core/events';
import { nearView } from './view';

type Sfx = { readonly key: string; readonly volume: number; readonly detune: number };

/**
 * Keys of recently played sounds, newest last; read by the test API. Module-level, because the
 * goal jingle plays while the Game scene (and its Audio) shuts down.
 */
export const sfxLog: string[] = [];

/**
 * Sound effects, driven only by gameplay events (like Effects). Sounds go through the game-wide
 * sound manager, so a jingle keeps playing across the scene switch to the results screen.
 */
export class SoundEffects
{
    private readonly handlers: [string, (...args: never[]) => void][];
    private comboSteps = 0;
    private lastCoinMs = -Infinity;

    constructor (private readonly scene: Phaser.Scene)
    {
        scene.sound.volume = AUDIO.MASTER_VOLUME;
        this.handlers = [
            [EV.PLAYER_JUMP, () => this.play(AUDIO.SFX.JUMP)],
            [EV.PLAYER_LAND, this.onLand],
            [EV.COIN_COLLECT, this.onCoin],
            [EV.LIFE_GAIN, () => this.play(AUDIO.SFX.LIFE)],
            [EV.PLAYER_GROW, () => this.play(AUDIO.SFX.GROW)],
            [EV.PLAYER_SHRINK, () => this.play(AUDIO.SFX.SHRINK)],
            [EV.CHECKPOINT_REACH, () => this.play(AUDIO.SFX.CHECKPOINT)],
            [EV.PLAYER_DIE, () => this.play(AUDIO.SFX.DIE)],
            [EV.LEVEL_COMPLETE, () => this.play(AUDIO.SFX.GOAL)],
            [EV.GAME_OVER, () => this.play(AUDIO.SFX.GAME_OVER)],
            [EV.PLAYER_MEOW, () => this.play(AUDIO.SFX.MEOW)],
            [EV.PLAYER_GRAB, () => this.play(AUDIO.SFX.GRAB)],
            [EV.PLAYER_CLIMB_STEP, () => this.play(AUDIO.SFX.CLIMB)],
            [EV.ENEMY_SCARE, () => this.play(AUDIO.SFX.SCARE)],
            [EV.PLAYER_CLAW, () => this.play(AUDIO.SFX.CLAW)],
            [EV.ENEMY_FLEE, () => this.play(AUDIO.SFX.FLEE)],
            [EV.SNAKE_WARN, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.HISS, p)],
            [EV.SNAKE_SPRAY, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.SPRAY, p)],
            [EV.STALACTITE_SHAKE, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.RUMBLE, p)],
            [EV.STALACTITE_SHATTER, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.SHATTER, p)],
            [EV.BAT_SWOOP, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.BAT, p)],
            [EV.SECRET_REVEAL, () => this.play(AUDIO.SFX.SECRET)],
            [EV.TREASURE_COLLECT, () => this.play(AUDIO.SFX.TREASURE)],
            [EV.CRUMBLE_SHAKE, () => this.play(AUDIO.SFX.CRACK)],
            [EV.CRUMBLE_FALL, () => this.play(AUDIO.SFX.CRUMBLE)],
            [EV.BOAT_HOP, () => this.play(AUDIO.SFX.HOP)],
            [EV.BOAT_LAND, () => this.play(AUDIO.SFX.SPLASH)],
            [EV.BOAT_CRASH, () => this.play(AUDIO.SFX.CRASH)],
            [EV.BUOY_PASS, () => this.play(AUDIO.SFX.BUOY)],
            [EV.BOAT_FALL, () => this.play(AUDIO.SFX.FALL)],
            [EV.BOAT_PLUNGE, () => this.play(AUDIO.SFX.PLUNGE)],
            [EV.BEAVER_DIVE, () => this.play(AUDIO.SFX.DIVE)],
            [EV.BEAVER_SURFACE, () => this.play(AUDIO.SFX.BEAVER)],
            [EV.WHIRL_ENTER, () => this.play(AUDIO.SFX.WHIRL)],
            [EV.BOAT_CAST_OFF, () => this.play(AUDIO.SFX.SNAP)],
            [EV.SHORE_ACT, ({ animal }: { animal: string }) => this.play(animal === 'beaver' ? AUDIO.SFX.GNAW : animal === 'deer' ? AUDIO.SFX.DRINK : AUDIO.SFX.SNIFF)],
            [EV.SHORE_SPLASH, () => this.play(AUDIO.SFX.DIVE)],
            [EV.OWL_HOOT, () => this.play(AUDIO.SFX.HOOT)],
            [EV.OWL_WAKE, () => this.play(AUDIO.SFX.HOOT)],
            [EV.SLIDE_START, () => this.play(AUDIO.SFX.SLIDE)],
            [EV.CUTSCENE_CUE, ({ cue, skipped }: { cue: string; skipped: boolean }) => {
                if (skipped) return;
                if (cue === CUTSCENE.SLIDE.SHAKE_CUE) this.play(AUDIO.SFX.SHAKE);
                else if (cue === CUTSCENE.SNIFF_CUE) this.play(AUDIO.SFX.SNIFF);
            }],
            [EV.OWL_SWOOP, () => this.play(AUDIO.SFX.SCREECH)],
            [EV.BIRD_CHIRP, () => this.play(AUDIO.SFX.CHIRP)],
            [EV.DIALOGUE_VOICE, ({ who, mood }: { who: string; mood?: string }) => {
                const speaker = SPEAKERS[who];
                const voice = (mood !== undefined ? speaker?.moodVoice?.[mood] : undefined) ?? speaker?.voice ?? [];
                if (voice.length) this.play(voice[Math.floor(Math.random() * voice.length)]);
            }],
            [EV.BOULDER_HIT, () => this.play(AUDIO.SFX.CRACK)],
            [EV.MENU_MOVE, () => this.play(AUDIO.SFX.MENU_MOVE)],
            [EV.MENU_SELECT, () => this.play(AUDIO.SFX.MENU_SELECT)],
            [EV.BOSS_LOCK, () => this.play(AUDIO.SFX.HOOT)],
            [EV.BOSS_DIVE, () => this.play(AUDIO.SFX.SCREECH)],
            [EV.BOSS_LAND, () => this.play(AUDIO.SFX.RUMBLE)],
            [EV.BOSS_HIT, () => this.play(AUDIO.SFX.SCARE)],
            [EV.BOSS_DEFEAT, () => { this.play(AUDIO.SFX.SCARE); this.play(AUDIO.SFX.HOOT); }],
            [EV.BOULDER_BREAK, () => this.play(AUDIO.SFX.SHATTER)],
            [EV.HOME_DOOR_OPEN, () => this.play(AUDIO.SFX.DOOR)],
            [EV.HOME_DOOR_SHUT, () => this.play(AUDIO.SFX.DOOR_SHUT)]
        ];
        for (const [name, fn] of this.handlers) events.on(name, fn, this);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            for (const [name, fn] of this.handlers) events.off(name, fn, this);
        });
    }

    private onLand ({ impact }: { impact: number }): void
    {
        // Same threshold as the dust: soft touchdowns (small steps) stay silent.
        if (impact < JUICE.LAND.minImpact) return;
        const strength = Phaser.Math.Clamp(impact / PLAYER_FEEL.maxFallSpeed, 0, 1);
        this.play(AUDIO.SFX.LAND, strength);
    }

    private onCoin ({ kind }: { kind: FeatherKind }): void
    {
        const now = this.scene.time.now;
        const { windowMs, stepCents, maxSteps } = AUDIO.COIN_COMBO;
        this.comboSteps = now - this.lastCoinMs <= windowMs ? Math.min(this.comboSteps + 1, maxSteps) : 0;
        this.lastCoinMs = now;
        this.play(AUDIO.SFX.COIN, 1, AUDIO.FEATHER_PITCH[kind] + this.comboSteps * stepCents);
    }

    /** Sounds of a source that repeats on its own (a snake's cycle): only while it is on screen, or near it. */
    private playNear (sfx: Sfx, { x, y }: { x: number; y: number }): void
    {
        if (nearView(this.scene.cameras.main, x, y)) this.play(sfx);
    }

    private play (sfx: Sfx, volumeScale = 1, detune = 0): void
    {
        const spread = sfx.detune ? Phaser.Math.Between(-sfx.detune, sfx.detune) : 0;
        const level = volumeFactor(playerSettings.sfx, SETTINGS.STEPS);         // the player's sound setting
        if (level > 0) this.scene.sound.play(sfx.key, { volume: sfx.volume * volumeScale * level, detune: detune + spread });
        sfxLog.push(sfx.key);
        if (sfxLog.length > AUDIO.LOG_SIZE) sfxLog.shift();
    }
}
