import { Scene } from 'phaser';
import { ANIM, ASSETS, AUDIO, BOULDER, CAVE_SIGNS, audioUrls, BIRD_ANIMS, FEATHER_SHEET, FEATHERS, HOME, LEVEL_ORDER, PLATFORM_LEVELS, PROGRESS, RIVER, SETTINGS, TREASURE, levelOf, levelScene, type LevelId, CHASE, FIREFLY, WEB, HOLLOW, MOTHS, GLOW, TOAD, SPIDER, HILL, DEV_TOOLS, SLED_ART, sledArtKey } from '../config/constants';
import { parseSection } from '../core/sections';
import { propKey } from '../entities/Props';
import { audioFormats, chooseFormat, trimMp3Buffers } from '../systems/audioTrim';
import { browserStore, migrateUnlocked } from '../core/progress';
import { loadSettings, playerSettings, saveSettings, storyLink, trackingRefused } from '../core/settings';
import { badges } from '../systems/Badges';
import { analytics } from '../systems/Analytics';
import { EV, events } from '../core/events';
import { BADGE_IDS } from '../core/badges';
import { applySkin, chosenSkin, makeSkinPreviews } from '../systems/skins';
import { syncPage } from '../systems/language';
import { LEVEL_MAPS } from '../levels';
import { bakeEffectTextures } from '../systems/Effects';
import { allParallaxLayers, bakeParallaxTextures, parallaxSourceKey } from '../systems/Parallax';

/** What Preload loads before the title: every sound and the title's theme; the rest of the music loads in the background
 *  (the `MusicLoad` scene, M11 step 4). */
const firstSounds = () => [...Object.values(AUDIO.SFX), AUDIO.TITLE_MUSIC];

export class Preload extends Scene
{
    constructor ()
    {
        super('Preload');
    }

    preload ()
    {
        const { CAT, CAMPFIRE } = ASSETS;
        for (const level of PLATFORM_LEVELS) {
            this.load.tilemapTiledJSON(level.map, LEVEL_MAPS[level.map]);
            this.load.image(level.tiles.key, level.tiles.url);
            this.load.image(level.crumble.key, level.crumble.url);
            if (level.exit) this.load.image(level.exit.key, level.exit.url);
            if (level.entrance) this.load.image(level.entrance.key, level.entrance.url);
            if (level.sun) this.load.image(level.sun.key, level.sun.url);
        }

        const cat = { frameWidth: CAT.frameWidth, frameHeight: CAT.frameHeight };
        this.load.spritesheet(CAT.idle.key, CAT.idle.url, cat);
        this.load.spritesheet(CAT.run.key, CAT.run.url, cat);
        this.load.spritesheet(CAT.jump.key, CAT.jump.url, cat);
        this.load.image(CAT.meow.key, CAT.meow.url);
        this.load.image(CAT.hurt.key, CAT.hurt.url);
        this.load.image(CAT.claw.key, CAT.claw.url);
        this.load.spritesheet(CAT.climb.key, CAT.climb.url, cat);
        this.load.spritesheet(CAT.sleep.key, CAT.sleep.url, cat);
        this.load.spritesheet(CAT.wake.key, CAT.wake.url, cat);
        this.load.spritesheet(CAT.stretch.key, CAT.stretch.url, cat);
        this.load.spritesheet(CAT.slide.key, CAT.slide.url, cat);
        this.load.spritesheet(CAT.shake.key, CAT.shake.url, cat);
        this.load.spritesheet(CAT.sniff.key, CAT.sniff.url, cat);
        this.load.spritesheet(CAT.eat.key, CAT.eat.url, cat);
        this.load.spritesheet(CAT.sled.key, CAT.sled.url, cat);
        // The story's props (M12).
        this.load.spritesheet(ASSETS.ZZZ.key, ASSETS.ZZZ.url, { frameWidth: ASSETS.ZZZ.frameWidth, frameHeight: ASSETS.ZZZ.frameHeight });
        this.load.spritesheet(ASSETS.PORTRAIT_OWL.key, ASSETS.PORTRAIT_OWL.url, { frameWidth: ASSETS.PORTRAIT_OWL.frameWidth, frameHeight: ASSETS.PORTRAIT_OWL.frameHeight });
        this.load.spritesheet(ASSETS.PORTRAIT_BEAR.key, ASSETS.PORTRAIT_BEAR.url, { frameWidth: ASSETS.PORTRAIT_BEAR.frameWidth, frameHeight: ASSETS.PORTRAIT_BEAR.frameHeight });
        this.load.spritesheet(ASSETS.PORTRAIT_BIRD.key, ASSETS.PORTRAIT_BIRD.url, { frameWidth: ASSETS.PORTRAIT_BIRD.frameWidth, frameHeight: ASSETS.PORTRAIT_BIRD.frameHeight });
        this.load.spritesheet(ASSETS.PORTRAIT_CAT.key, ASSETS.PORTRAIT_CAT.url, { frameWidth: ASSETS.PORTRAIT_CAT.frameWidth, frameHeight: ASSETS.PORTRAIT_CAT.frameHeight });
        this.load.image(ASSETS.THICKET.key, ASSETS.THICKET.url);
        this.load.image(ASSETS.THICKET_FRONT.key, ASSETS.THICKET_FRONT.url);
        this.load.image(ASSETS.OWL_TREE.key, ASSETS.OWL_TREE.url);
        for (const piece of [...Object.values(ASSETS.TRUNK), ...Object.values(ASSETS.VINE)]) {
            if (typeof piece === 'object') this.load.image(piece.key, piece.url);
        }
        this.load.image(CAT.head.key, CAT.head.url);
        const { LOGO } = ASSETS;      // the title's logo: both languages (a switch restarts the title at once)
        this.load.image(LOGO.sk.key, LOGO.sk.url);
        this.load.image(LOGO.en.key, LOGO.en.url);
        this.load.spritesheet(LOGO.CAT.key, LOGO.CAT.url, { frameWidth: LOGO.CAT.frameWidth, frameHeight: LOGO.CAT.frameHeight });
        this.load.image(ASSETS.YARN.key, ASSETS.YARN.url);
        this.load.image(ASSETS.STALACTITE.key, ASSETS.STALACTITE.url);
        const { GOLDEN_FISH } = ASSETS;
        this.load.spritesheet(GOLDEN_FISH.key, GOLDEN_FISH.url, { frameWidth: GOLDEN_FISH.frameWidth, frameHeight: GOLDEN_FISH.frameHeight });
        this.load.spritesheet(ASSETS.BADGES.key, ASSETS.BADGES.url, { frameWidth: ASSETS.BADGES.frameWidth, frameHeight: ASSETS.BADGES.frameHeight });
        this.load.image(ASSETS.SECRET_CRACK.key, ASSETS.SECRET_CRACK.url);
        const { BAT } = ASSETS;
        this.load.image(BAT.hang.key, BAT.hang.url);
        this.load.spritesheet(BAT.fly.key, BAT.fly.url, { frameWidth: BAT.frameWidth, frameHeight: BAT.frameHeight });
        this.load.image(BAT.scared.key, BAT.scared.url);
        this.load.image(BAT.branch.key, BAT.branch.url);
        for (const f of Object.values(FEATHERS)) {
            this.load.spritesheet(f.key, f.url, { frameWidth: FEATHER_SHEET.frameWidth, frameHeight: FEATHER_SHEET.frameHeight });
        }
        this.load.image(CAMPFIRE.unlit.key, CAMPFIRE.unlit.url);
        this.load.spritesheet(CAMPFIRE.lit.key, CAMPFIRE.lit.url, { frameWidth: CAMPFIRE.frameWidth, frameHeight: CAMPFIRE.frameHeight });

        for (const layer of allParallaxLayers()) this.load.image(parallaxSourceKey(layer), layer.url);
        this.load.image(ASSETS.SPIKES.key, ASSETS.SPIKES.url);
        const { HEDGEHOG } = ASSETS;
        this.load.spritesheet(HEDGEHOG.walk.key, HEDGEHOG.walk.url, { frameWidth: HEDGEHOG.frameWidth, frameHeight: HEDGEHOG.frameHeight });
        this.load.image(HEDGEHOG.scared.key, HEDGEHOG.scared.url);
        const { CROW } = ASSETS;
        this.load.spritesheet(CROW.fly.key, CROW.fly.url, { frameWidth: CROW.frameWidth, frameHeight: CROW.frameHeight });
        this.load.image(CROW.scared.key, CROW.scared.url);
        this.load.spritesheet(ASSETS.BIRD.key, ASSETS.BIRD.url, { frameWidth: ASSETS.BIRD.frameWidth, frameHeight: ASSETS.BIRD.frameHeight });
        const { SNAKE } = ASSETS;
        this.load.spritesheet(SNAKE.slither.key, SNAKE.slither.url, { frameWidth: SNAKE.frameWidth, frameHeight: SNAKE.frameHeight });
        this.load.spritesheet(SNAKE.warn.key, SNAKE.warn.url, { frameWidth: SNAKE.frameWidth, frameHeight: SNAKE.frameHeight });
        this.load.image(SNAKE.spray.key, SNAKE.spray.url);
        this.load.font(ASSETS.FONT.key, ASSETS.FONT.url);
        this.load.font(ASSETS.DIGITS.key, ASSETS.DIGITS.url, 'opentype', { unicodeRange: ASSETS.DIGITS.unicodeRange });
        this.load.spritesheet(HOME.COTTAGE.key, HOME.COTTAGE.url, { frameWidth: HOME.COTTAGE.frameWidth, frameHeight: HOME.COTTAGE.frameHeight });
        this.load.image(HOME.FENCE.key, HOME.FENCE.url);
        this.load.spritesheet(HOME.BOWL.key, HOME.BOWL.url, { frameWidth: HOME.BOWL.frameWidth, frameHeight: HOME.BOWL.frameHeight });
        for (const art of [BOULDER.ART, BOULDER.CAVE_ART]) this.load.spritesheet(art.key, art.url, { frameWidth: art.frameWidth, frameHeight: art.frameHeight });
        this.load.spritesheet(ASSETS.OWL.key, ASSETS.OWL.url, { frameWidth: ASSETS.OWL.frameWidth, frameHeight: ASSETS.OWL.frameHeight });
        this.load.image(ASSETS.OWL_EYES.key, ASSETS.OWL_EYES.url);
        this.load.spritesheet(ASSETS.OWL_DAZED.key, ASSETS.OWL_DAZED.url, { frameWidth: ASSETS.OWL_DAZED.frameWidth, frameHeight: ASSETS.OWL_DAZED.frameHeight });
        this.load.spritesheet(ASSETS.CONE.key, ASSETS.CONE.url, { frameWidth: ASSETS.CONE.frameWidth, frameHeight: ASSETS.CONE.frameHeight });
        // The boat ride (tools/river.mjs).
        const { ART } = RIVER;
        this.load.spritesheet(ART.BOAT.key, ART.BOAT.url, { frameWidth: ART.BOAT.frameWidth, frameHeight: ART.BOAT.frameHeight });
        this.load.spritesheet(ART.BUOY.key, ART.BUOY.url, { frameWidth: ART.BUOY.frameWidth, frameHeight: ART.BUOY.frameHeight });
        for (const s of [ART.SHORE_BEAVER, ART.DEER, ART.OWL]) this.load.spritesheet(s.key, s.url, { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
        this.load.spritesheet(ART.BEAVER.key, ART.BEAVER.url, { frameWidth: ART.BEAVER.frameWidth, frameHeight: ART.BEAVER.frameHeight });
        for (const img of [ART.ROCK, ART.LOG_MIDDLE, ART.LOG_END, ART.JETTY, ART.POST, ...ART.DECOR]) this.load.image(img.key, img.url);
        // The bear's run (tools/chase.mjs).
        const RUN = CHASE.ART;
        for (const sh of [RUN.CAT, RUN.BEAR, RUN.CRYSTAL, RUN.BAT]) this.load.spritesheet(sh.key, sh.url, { frameWidth: sh.frameWidth, frameHeight: sh.frameHeight });
        for (const img of [RUN.BOULDER, RUN.PEBBLES, ...Object.values(RUN.ROOT), RUN.STALAGMITE, RUN.COLUMN, RUN.DRIPS, RUN.RUBBLE, RUN.ROCK]) this.load.image(img.key, img.url);
        // The night in the deep woods (tools/night.mjs, M14 step 9).
        for (const sh of [FIREFLY.LOOK.SPRITE, MOTHS.LOOK, GLOW.LOOK.SMALL, GLOW.LOOK.BIG, WEB.ART, ASSETS.PORTRAIT_FIREFLY, HOLLOW.ART]) this.load.spritesheet(sh.key, sh.url, { frameWidth: sh.frameWidth, frameHeight: sh.frameHeight });
        for (const key of [...Object.values(TOAD.LOOK.KEYS)]) this.load.image(key, TOAD.LOOK.URL + key + '.png');
        for (const key of [...Object.values(SPIDER.LOOK.KEYS)]) this.load.image(key, SPIDER.LOOK.URL + key + '.png');
        // Up the hill (tools/hill.mjs, M15 step 8): its props and the spruce over a cover.
        for (const name of [...HILL.PROPS, HILL.COVER.ART]) this.load.image(propKey(name), HILL.URL + name + '.png');
        for (const name of CAVE_SIGNS.PROPS) this.load.image(propKey(name), CAVE_SIGNS.URL + name + '.png');
        for (const name of SLED_ART.IMAGES) this.load.image(sledArtKey(name), SLED_ART.URL + name + '.png');
        for (const a of Object.values(SLED_ART.ANIMALS)) this.load.spritesheet(sledArtKey(a.key), SLED_ART.URL + a.key + '.png', { frameWidth: a.frameWidth, frameHeight: a.frameHeight });
        const formats = audioFormats();
        chooseFormat(this.game, formats);
        for (const sound of firstSounds()) this.load.audio(sound.key, audioUrls(sound.url, formats));
    }

    create ()
    {
        // The player's saved settings (volumes) are in force from the first sound on.
        // A browser that asks not to be tracked (GPC / Do Not Track) starts with the statistics off (M17).
        const refused = trackingRefused({
            gpc: (navigator as Navigator & { globalPrivacyControl?: unknown }).globalPrivacyControl,
            dnt: navigator.doNotTrack ?? (window as Window & { doNotTrack?: unknown }).doNotTrack
        });
        const defaults = { ...SETTINGS.DEFAULTS, stats: SETTINGS.DEFAULTS.stats && !refused };
        Object.assign(playerSettings, loadSettings(browserStore(), SETTINGS.STORAGE_KEY, SETTINGS.STEPS, defaults, navigator.languages ?? [navigator.language]));
        // "?story" (2026-12-23, also in production): the story difficulty, chosen and saved as in Settings; the parameter
        // leaves the address so a reload or a bookmark made later does not choose it again.
        const link = storyLink(location.search, SETTINGS.STORY_PARAM);
        if (link.story) {
            playerSettings.difficulty = 'story';
            saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
            history.replaceState(history.state, '', `${location.pathname}${link.search}${location.hash}`);
        }
        // A level put in between since the last visit (M13): the saved unlocked level moves on with the ones after it.
        migrateUnlocked(browserStore(), PROGRESS.STORAGE_KEY, PROGRESS.ORDER_KEY, PROGRESS.INSERTED);
        badges.start();         // the badges earned so far (M18); from now on it listens to the bus
        // Dev only: "?badges=all" earns every badge (and so every reward cat), quietly.
        if (import.meta.env.DEV && new URLSearchParams(location.search).get(DEV_TOOLS.BADGES_PARAM) === DEV_TOOLS.BADGES_ALL) badges.grantQuietly(BADGE_IDS);
        makeSkinPreviews(this.textures);
        applySkin(this.textures, chosenSkin());     // the cat the player wears (M18), while its badge is earned
        syncPage();             // the page's language, the tab's title and the phone overlay follow the setting
        trimMp3Buffers(this.game, firstSounds());     // MP3: cut out the exact sounds, so loops have no gap (M11)
        this.createAnimations();
        bakeParallaxTextures(this.textures);
        bakeEffectTextures(this);
        this.scene.launch('MusicLoad');     // the levels' music, while the title shows
        this.scene.launch('Toast');         // the badge popup (M18), over every scene from now on
        this.scene.launch('Touch');         // the touch buttons, over every scene from now on (they show only when needed)
        // Dev only: "?play" skips the title screen (e2e tests start in the level); "?play=2" starts level 2 (in its scene),
        // "?play=dusk" the level of that id (LEVEL_ORDER); "&at=C" starts at section C's checkpoint (src/core/sections.ts).
        const params = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
        const play = params?.get('play') ?? null;
        const level = LEVEL_ORDER.includes(play as LevelId) ? levelOf(play as LevelId) : Number(play) || 1;
        const section = parseSection(params?.get(DEV_TOOLS.AT_PARAM)) ?? 0;
        if (import.meta.env.DEV) this.scene.launch('DevOverlay');
        analytics.start(this.game);         // anonymous statistics (M17): from now on it listens to the bus and the page
        events.emit(EV.GAME_READY, {});
        if (play !== null) this.scene.start(levelScene(level), { level, entry: 'new', skipOpening: true, section });
        else this.scene.start('Title');
    }

    /** Global animations, created once (the animation manager outlives scene restarts). */
    private createAnimations ()
    {
        const { CAT, CAMPFIRE } = ASSETS;
        const frames = (key: string, count: number) => this.anims.generateFrameNumbers(key, { start: 0, end: count - 1 });

        this.anims.create({ key: ANIM.CAT_IDLE, frames: frames(CAT.idle.key, CAT.idle.frames), frameRate: CAT.idle.frameRate, repeat: -1 });
        this.anims.create({ key: ANIM.CAT_RUN, frames: frames(CAT.run.key, CAT.run.frames), frameRate: CAT.run.frameRate, repeat: -1 });
        this.anims.create({ key: ANIM.CAT_JUMP, frames: [{ key: CAT.jump.key, frame: 0 }] });
        this.anims.create({ key: ANIM.CAT_FALL, frames: [{ key: CAT.jump.key, frame: 1 }] });
        this.anims.create({ key: ANIM.CAT_MEOW, frames: [{ key: CAT.meow.key }] });
        this.anims.create({ key: ANIM.CAT_HURT, frames: [{ key: CAT.hurt.key }] });
        this.anims.create({ key: ANIM.CAT_CLAW, frames: [{ key: CAT.claw.key }] });
        this.anims.create({ key: ANIM.CAT_CLIMB, frames: frames(CAT.climb.key, CAT.climb.frames), frameRate: CAT.climb.frameRate, repeat: -1 });
        this.anims.create({ key: ANIM.CAT_CLING, frames: [{ key: CAT.climb.key, frame: 0 }] });
        this.anims.create({ key: ANIM.CAT_SLEEP, frames: frames(CAT.sleep.key, CAT.sleep.frames), frameRate: CAT.sleep.frameRate, repeat: -1 });
        for (const [key, sheet] of [[ANIM.CAT_WAKE, CAT.wake], [ANIM.CAT_STRETCH, CAT.stretch]] as const) {
            this.anims.create({ key, frames: sheet.play.map(frame => ({ key: sheet.key, frame })), frameRate: sheet.frameRate });
        }
        this.anims.create({ key: ANIM.CAT_SLIDE, frames: [{ key: CAT.slide.key, frame: 0 }] });
        this.anims.create({ key: ANIM.CAT_SHAKE, frames: frames(CAT.shake.key, CAT.shake.frames), frameRate: CAT.shake.frameRate, repeat: -1 });
        this.anims.create({ key: ANIM.CAT_SNIFF, frames: frames(CAT.sniff.key, CAT.sniff.frames), frameRate: CAT.sniff.frameRate, repeat: -1 });
        this.anims.create({ key: ANIM.CAT_EAT, frames: frames(CAT.eat.key, CAT.eat.frames), frameRate: CAT.eat.frameRate, repeat: -1 });
        const S = CAT.sled;
        this.anims.create({ key: ANIM.CAT_SLED, frames: S.sit.map(frame => ({ key: S.key, frame })), frameRate: S.frameRate, repeat: -1 });
        for (const [key, frame] of [[ANIM.CAT_SLED_MEOW, S.meow], [ANIM.CAT_SLED_DUCK, S.duck], [ANIM.CAT_SLED_AIR, S.air], [ANIM.CAT_SLED_BRAKE, S.brake]] as const) {
            this.anims.create({ key, frames: [{ key: S.key, frame }] });
        }
        for (const [key, a] of [[ANIM.HARE_HOP, SLED_ART.ANIMALS.hare], [ANIM.DEER_RUN, SLED_ART.ANIMALS.deer]] as const) {
            this.anims.create({ key, frames: [1, 2].map(frame => ({ key: sledArtKey(a.key), frame })), frameRate: a.frameRate, repeat: -1 });
        }
        this.anims.create({ key: ANIM.OWL_DAZED, frames: frames(ASSETS.OWL_DAZED.key, ASSETS.OWL_DAZED.frames), frameRate: ASSETS.OWL_DAZED.frameRate, repeat: -1 });
        this.anims.create({ key: ANIM.BOWL_STEAM, frames: frames(HOME.BOWL.key, HOME.BOWL.frames), frameRate: HOME.BOWL.frameRate, repeat: -1 });
        this.anims.create({ key: ANIM.STORY_FEATHER, frames: [{ key: FEATHERS.normal.key, frame: 0 }] });
        this.anims.create({ key: ANIM.BAT_FLY, frames: frames(ASSETS.BAT.fly.key, ASSETS.BAT.fly.frames), frameRate: ASSETS.BAT.fly.frameRate, repeat: -1 });
        this.anims.create({ key: ANIM.GOLDEN_FISH, frames: frames(ASSETS.GOLDEN_FISH.key, ASSETS.GOLDEN_FISH.frames), frameRate: TREASURE.FRAME_RATE, repeat: -1 });
        const { HEDGEHOG } = ASSETS;
        this.anims.create({ key: ANIM.HEDGEHOG_WALK, frames: frames(HEDGEHOG.walk.key, HEDGEHOG.walk.frames), frameRate: HEDGEHOG.walk.frameRate, repeat: -1 });
        const { CROW } = ASSETS;
        this.anims.create({ key: ANIM.CROW_FLY, frames: frames(CROW.fly.key, CROW.fly.frames), frameRate: CROW.fly.frameRate, repeat: -1 });
        const { SNAKE } = ASSETS;
        this.anims.create({ key: ANIM.SNAKE_SLITHER, frames: frames(SNAKE.slither.key, SNAKE.slither.frames), frameRate: SNAKE.slither.frameRate, repeat: -1 });
        this.anims.create({ key: ANIM.SNAKE_WARN, frames: frames(SNAKE.warn.key, SNAKE.warn.frames), frameRate: SNAKE.warn.frameRate, repeat: -1 });
        // Feathers: a glint slides down the vane now and then.
        for (const f of Object.values(FEATHERS)) {
            this.anims.create({ key: f.anim, frames: frames(f.key, FEATHER_SHEET.frames), frameRate: FEATHER_SHEET.frameRate, repeat: -1, repeatDelay: FEATHER_SHEET.glintEveryMs });
        }
        this.anims.create({ key: ANIM.CAMPFIRE, frames: frames(CAMPFIRE.lit.key, CAMPFIRE.lit.frames), frameRate: CAMPFIRE.lit.frameRate, repeat: -1 });
        // The story's blue bird (M12): poses picked from its one sheet.
        const { BIRD } = ASSETS;
        for (const a of BIRD_ANIMS) {
            this.anims.create({ key: a.key, frames: a.frames.map(pose => ({ key: BIRD.key, frame: BIRD.FRAME[pose] })), frameRate: a.frameRate, repeat: a.repeat, repeatDelay: a.repeatDelay ?? 0 });
        }
    }
}
