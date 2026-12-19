# Art and audio: project-owned pixel art, sound and music, parallax, juice, ground tiles, the font

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Font: `HUD.FONT_FAMILY` = 'LostCatDigits, PixelifySans' — the digits 0–9 come from our own `fonts/LostCatDigits.otf`
  (`node tools/digits.mjs`, dev dependency opentype.js; loaded in Preload with `unicodeRange`), everything else from
  Pixelify Sans, whose 5/0/2 read as S/O/Z. The capitals Z and Ž are ours too (Pixelify's Z looked like a 2; fixed
  2026-12-05), and so are C and Č (Pixelify's C is an O missing one pixel; since 2026-12-19 ours is open on the right
  with flat arms); `unicodeRange` U+0030-0039, U+0043, U+005A, U+010C, U+017D.

- Audio session (2026-12-19): an iPhone mutes Web Audio with the silent switch on. `main.ts` calls
  `setAudioSession(navigator, AUDIO.SESSION_TYPE)` (`src/core/audioSession.ts`, pure) before the game starts: 'playback'
  (Safari 17+) plays like a video, switch or not, and pauses another app's music; browsers without `audioSession` are left
  alone. `tests/unit/audioSession.test.ts`, `tests/e2e/audiosession.spec.ts` (fakes Safari's object on `Navigator.prototype`).

- Project-owned pixel art (cat, campfire) is text in `tools/sprites.mjs`; `node tools/sprites.mjs` writes the PNGs to
  `public/assets/own/` (outline is added automatically). The repo is public: never add assets whose license forbids
  redistribution. Sound works the same way: `tools/synth.mjs` (tiny synth: square/triangle/noise notes → WAV) is
  used by `tools/sfx.mjs` (sounds, played on gameplay events by `src/systems/Audio.ts`) and
  `tools/music.mjs` (`forest`, `cave`, `dusk`, `night`, `river`, `dawn`, `boss`, `chase`, `title` and `ending`, ~25–40 s loops rendered with wrap-around so
  the seam is clean). Both render WAV into `tools/out/` (gitignored) and then call `tools/encode.mjs` (M11, ADR 0017;
  dev dependency `wasm-media-encoders`), which writes `<name>.ogg` + `<name>.mp3` into `public/assets/own/sfx|music/`
  (`QUALITY`; sounds get `TAIL_PAD` silence, or Vorbis drops their last samples; loops come out sample-exact in OGG, while
  MP3 adds 1105 samples of encoder delay at the start plus padding). Types for the tests: `tools/encode.d.mts`.
  In `AUDIO` every `url` is a path without extension; Preload loads `audioUrls(url)` ([.ogg, .mp3] by `AUDIO.FORMATS`) and
  Phaser picks the first the browser plays. No WAV ships; `tests/prod/build.spec.ts` checks that and the download size (under 6 MB since M14: 4.26 MB with seven levels, 4.60 MB with eight after M15).
  MP3 loops (step 3): encode.mjs wraps each loop in `MP3_WRAP` samples of itself and writes every sound's window to
  `src/config/audio-trim.json` (`rate`, `mp3Delay`, per url `samples`/`preroll`/`postroll`); after loading, Preload calls
  `trimMp3Buffers()` (`src/systems/audioTrim.ts`), which cuts the exact sound out of each decoded MP3 (`mp3Start()` in
  `src/core/audioTrim.ts` decides from the decoded length whether the decoder kept LAME's delay). Browsers decode at their
  own rate (48 kHz), so windows are scaled. Dev `?audio=mp3|ogg` forces a format; test API `audio()`; `tests/e2e/codec.spec.ts`.
  Background music (step 4): Preload loads the sounds and only `AUDIO.TITLE_MUSIC`; the `MusicLoad` scene (launched by
  Preload, before Touch in the scene list) loads the rest (`allMusic()`), trims it and calls `music.loaded()`.
  `music.start()` with a track not in the cache sets `music.state.waiting` and starts it when it arrives (fading in).
  Specs that open `?play` and check the music at once must wait for `!music.waiting`; `audio().background` lists the
  tracks in arrival order (downloads run side by side). `src/systems/Music.ts` keeps one loop per track in the game-wide sound manager: every scene calls
  `music.start(scene, track)` (idempotent; the level's `LevelDef.music`; the title plays `AUDIO.TITLE_MUSIC`, the game's wistful theme, and the Ending `AUDIO.ENDING_MUSIC`) and
  `music.handleKeys()` (M = mute); the pause ducks it. A different track crossfades over `AUDIO.MUSIC_FADE_MS`,
  stepped on the game's STEP event (not a scene clock). The test API's `music` has `track` and `fading`. Tuning: `AUDIO` in constants. Headless
  Chromium keeps the AudioContext locked, so e2e tests assert the `sfx` log and `music` state in `getState()`,
  not audio output.

- Parallax (`src/systems/Parallax.ts`): each level's layers come from its `LevelDef` (`PARALLAX` = the forest,
  `CAVE_PARALLAX` = the cave, drawn by `node tools/parallax.mjs`: 272 px tall, seamless sideways; `DUSK_PARALLAX` = the
  dusk forest: the own `dusk-sky` layer plus the forest layers re-used with a `tint`, sharing their texture keys); Preload bakes each
  into its own texture (`gap` spacing, `flip`), and TileSprite offsets update on the camera's `FOLLOW_UPDATE` so they
  never lag the world.

- Juice (`src/systems/Effects.ts`) only subscribes to gameplay events and touches visuals (cat sprite scale,
  particles, camera shake); tuning is `JUICE` in constants. Set a pop's start scale immediately — a tween's `from`
  applies a frame late. Particle `x`/`y` ops are ignored when `explode(n, x, y)` gets a position; spread with an
  `emitZone`. For screenshots of effects freeze with `game.loop.sleep()` (a paused scene's camera keeps following).

- Ground tiles are project-owned too (ADR 0009): `node tools/tiles.mjs` draws the styles (grass = level 1, cave = level 2,
  dusk = level 3 = re-coloured grass, dawn = level 5 = grass in morning light, night = moss of the deep woods, bricks and rock spare)
  into `public/assets/own/tiles/`, keeping the Tall Forest gid layout plus variant rows; `Game` (and the Title strip)
  swap plain centre tiles for variants by position (`tileVariant()` in `src/core/tiles.ts`, `GROUND_TILES` in constants;
  a unit test checks the gids against the generator's JSON). Swap `tile.index` after the collision setup: the tile keeps
  its collision flags.
