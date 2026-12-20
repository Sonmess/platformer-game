import Phaser from 'phaser';
import { AUDIO, CHASE, CUTSCENE, JUICE, PLAYER_FEEL, SETTINGS, SLED, SPEAKERS, type FeatherKind } from '../config/constants';
import { bearLoudness } from '../core/bear';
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
            [EV.OWL_WARN, () => this.play(AUDIO.SFX.HOOT)],
            [EV.OWL_GIVE_UP, () => this.play(AUDIO.SFX.SCREECH)],
            [EV.OWL_STRIKE, ({ target }: { target: { x: number; y: number } }) => this.playNear(AUDIO.SFX.WHOOSH, target)],
            [EV.WIND_WARN, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.BREEZE, p)],
            [EV.WIND_GUST, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.GUST, p)],
            [EV.SLIDE_START, () => this.play(AUDIO.SFX.SLIDE)],
            [EV.BEAR_SNORE, (p?: { loudness?: number }) => this.play(AUDIO.SFX.SNORE, p?.loudness ?? 1)],
            [EV.CAVE_BATS, ({ count }: { count: number }) => this.play(count > 1 ? AUDIO.SFX.FLUTTER : AUDIO.SFX.BAT)],
            [EV.CAVE_DRIP, () => this.play(AUDIO.SFX.DRIP)],
            [EV.CUTSCENE_CUE, ({ cue, skipped }: { cue: string; skipped: boolean }) => {
                if (skipped) return;
                if (cue === CUTSCENE.SLIDE.SHAKE_CUE) this.play(AUDIO.SFX.SHAKE);
                else if (cue === CUTSCENE.SNIFF_CUE) this.play(AUDIO.SFX.SNIFF);
                else if (cue === CHASE.DEN.CUE.PEBBLE) this.play(AUDIO.SFX.PEBBLE);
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
            [EV.BOSS_SWOOP_WARN, () => this.play(AUDIO.SFX.HOOT)],
            [EV.BOSS_HOOT, () => this.play(AUDIO.SFX.HOOT)],
            [EV.BIRD_PECK, () => this.play(AUDIO.SFX.PECK)],
            [EV.BOSS_SWOOP, () => this.play(AUDIO.SFX.WHOOSH)],
            [EV.BOSS_THROW, () => this.play(AUDIO.SFX.SCREECH)],
            [EV.BOSS_DROP, () => this.play(AUDIO.SFX.CONE_FALL)],
            [EV.BOSS_CONE_LAND, () => this.play(AUDIO.SFX.CONE_CRACK)],
            [EV.BOSS_BEATEN, () => this.play(AUDIO.SFX.SCREECH)],
            [EV.BOSS_LAND, () => this.play(AUDIO.SFX.SLAM)],
            [EV.BOSS_HIT, () => this.play(AUDIO.SFX.OWL_OUCH)],
            [EV.BOSS_DEFEAT, () => { this.play(AUDIO.SFX.SCARE); this.play(AUDIO.SFX.HOOT); }],
            [EV.BOULDER_BREAK, () => this.play(AUDIO.SFX.SHATTER)],
            [EV.HOME_DOOR_OPEN, () => this.play(AUDIO.SFX.DOOR)],
            [EV.HOME_DOOR_SHUT, () => this.play(AUDIO.SFX.DOOR_SHUT)],
            // The bear's run (M13 step 6).
            [EV.CHASE_JUMP, () => this.play(AUDIO.SFX.JUMP)],
            [EV.CHASE_LAND, () => this.play(AUDIO.SFX.LAND, AUDIO.RUN_LAND_VOLUME)],
            [EV.CHASE_STUMBLE, () => this.play(AUDIO.SFX.STUMBLE)],
            [EV.CHASE_CRASH, ({ cause }: { cause: string }) => this.play(cause === 'boulder' ? AUDIO.SFX.BONK : AUDIO.SFX.SHATTER)],
            [EV.CHASE_FALL, () => this.play(AUDIO.SFX.FALL)],
            [EV.CHASE_CHECKPOINT, () => this.play(AUDIO.SFX.CHECKPOINT)],
            [EV.CHASE_STALACTITE, ({ phase }: { phase: string }) => {
                if (phase === 'shaking') this.play(AUDIO.SFX.RUMBLE);
                else if (phase === 'shattered') this.play(AUDIO.SFX.SHATTER);
            }],
            [EV.BEAR_STEP, ({ gap }: { gap: number }) => this.play(AUDIO.SFX.PAWS, this.bearVolume(gap))],
            [EV.BEAR_ROAR, ({ gap }: { gap: number }) => this.play(AUDIO.SFX.ROAR, this.bearVolume(gap))],
            [EV.CHASE_CAUGHT, () => this.play(AUDIO.SFX.ROAR)],
            [EV.CHASE_SLIDE, () => this.play(AUDIO.SFX.CHUTE)],
            [EV.CHASE_SLIDE_END, () => this.play(AUDIO.SFX.LAND)],
            [EV.CHASE_COLLAPSE, () => this.play(AUDIO.SFX.CAVE_IN)],
            [EV.CHASE_ROCKFALL, () => this.play(AUDIO.SFX.ROCKFALL)],
            // The night in the deep woods (M14 step 9): the creatures only near the camera, like the snake.
            [EV.FIREFLY_SCOUT, () => this.play(AUDIO.SFX.CHIME)],
            [EV.FIREFLY_RELIGHT, () => this.play(AUDIO.SFX.CHIME)],
            [EV.FIREFLY_FLASH, () => this.play(AUDIO.SFX.FIREFLY_FLASH)],
            [EV.FIREFLY_DOUSE, () => this.play(AUDIO.SFX.DOUSE)],
            [EV.WEB_TEAR, () => this.play(AUDIO.SFX.WEB_TEAR)],
            [EV.FIREFLY_FREE, () => this.play(AUDIO.SFX.CHIME)],
            [EV.FIREFLY_STUN, () => this.play(AUDIO.SFX.DOUSE)],
            [EV.FIREFLY_PERCH, () => this.play(AUDIO.SFX.CHIME)],
            [EV.FIREFLY_LEAVE, () => this.play(AUDIO.SFX.CHIME)],
            [EV.HOLLOW_REVEAL, () => this.play(AUDIO.SFX.SECRET)],
            [EV.SWARM_ARRIVE, () => this.play(AUDIO.SFX.SWARM)],
            [EV.TOAD_AIM, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.CROAK, p)],
            [EV.TOAD_LICK, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.TONGUE, p)],
            [EV.SPIDER_TWITCH, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.SKITTER, p)],
            [EV.SPIDER_DROP, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.SPIDER_DROP, p)],
            [EV.MOTHS_SWARM, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.MOTHS, p)],
            [EV.MOTHS_SCATTER, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.FLUTTER, p)],
            // The sled ride (M16 step 9).
            [EV.SLED_SWISH, ({ speed, snow }: { speed: number; snow: boolean }) => this.play(snow ? AUDIO.SFX.SWISH : AUDIO.SFX.RUSTLE, Math.max(SLED.SOUND.MIN_VOLUME, Math.min(1, speed / SLED.MAX_SPEED)))],
            [EV.SLED_LAND, ({ impact }: { impact: number }) => {
                if (impact >= SLED.SOUND.LAND_MIN_IMPACT) this.play(AUDIO.SFX.SNOW_LAND, Math.min(1, impact / SLED.SOUND.LAND_FULL_IMPACT));
            }],
            [EV.SLED_JUMP, () => this.play(AUDIO.SFX.JUMP)],
            [EV.SLED_BRAKE, () => this.play(AUDIO.SFX.BRAKE)],
            [EV.SLED_STUMBLE, ({ kind }: { kind: string }) => this.play(kind === 'snow' ? AUDIO.SFX.PUFF : AUDIO.SFX.STUMBLE)],
            [EV.SLED_CRASH, ({ kind }: { kind: string }) => {
                if (kind !== 'hare' && kind !== 'deer') this.play(AUDIO.SFX.BONK);
                this.play(AUDIO.SFX.PUFF);
            }],
            [EV.SLED_STOP, () => { this.play(AUDIO.SFX.RUSTLE); this.play(AUDIO.SFX.PUFF); }],
            [EV.SNOWCAP_DROP, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.SNOW_FALL, p)],
            [EV.SNOWCAP_LAND, (p: { x: number; y: number }) => this.playNear(AUDIO.SFX.PUFF, p)],
            // Always heard (2026-12-19): an animal runs out ahead of the sled (CROSSER.TRIGGER_S), at speed still off the
            // screen, and its sound warns of it.
            [EV.CROSSER_ENTER, (p: { kind: string }) => this.play(p.kind === 'deer' ? AUDIO.SFX.HOOVES : AUDIO.SFX.HARE)],
            [EV.CROSSER_FLEE, (p: { x: number; y: number; kind: string }) => this.playNear(p.kind === 'deer' ? AUDIO.SFX.HOOVES : AUDIO.SFX.HARE, p)],
            [EV.GLOW_KINDLE, (p: { x: number; y: number; checkpoint: boolean }) => { if (!p.checkpoint) this.playNear(AUDIO.SFX.KINDLE, p); }]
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

    /** The bear's sounds: louder the closer it is behind the cat. */
    private bearVolume (gap: number): number
    {
        return bearLoudness(gap, CHASE.BEAR.CATCH_PX, CHASE.BEAR.RESPAWN_GAP_PX, CHASE.SOUND.MIN_VOLUME);
    }

    /** Sounds of a source that repeats on its own (a snake's cycle): only while it is on screen, or near it. */
    private playNear (sfx: Sfx, { x, y }: { x: number; y: number }): void
    {
        if (nearView(this.scene.cameras.main, x, y)) this.play(sfx);
    }

    private play (sfx: Sfx, volumeScale = 1, detune = 0): void
    {
        playSfx(this.scene, sfx, volumeScale, detune);
    }
}

/** Plays a sound effect at the player's sound volume and logs it (also for scenes that play their own, e.g. Toast). */
export function playSfx (scene: Phaser.Scene, sfx: Sfx, volumeScale = 1, detune = 0): void
{
    const spread = sfx.detune ? Phaser.Math.Between(-sfx.detune, sfx.detune) : 0;
    const level = volumeFactor(playerSettings.sfx, SETTINGS.STEPS);         // the player's sound setting
    if (level > 0) scene.sound.play(sfx.key, { volume: sfx.volume * volumeScale * level, detune: detune + spread });
    sfxLog.push(sfx.key);
    if (sfxLog.length > AUDIO.LOG_SIZE) sfxLog.shift();
}
