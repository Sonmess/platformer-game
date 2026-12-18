# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# platformer-game

A professional-looking 2D side-scrolling platformer for the browser, with parallax backgrounds.

**Status:** Milestones 1 (2026-11-05), 2 (2026-11-19, ADR 0007), 3 (2026-11-19, game improvements,
ADR 0008), 4 (2026-11-20, level 2 "Jaskyňa", ADR 0010) and 5 (2026-11-24, level 3 "Les za súmraku", ADR 0011) complete
and playtested; 6 (2026-11-26, level 4 "Plavba po rieke", a pseudo-3D boat ride, ADR 0012) complete and playtested too.
Milestone 7 (2026-12-04, level 5 "Svitanie": the last level, dawn, the owl boss, the cottage ending; ADR 0013 — the watch
owls and bushes of steps 4–5 were dropped after playtest) complete and playtested: the game is playable start to end. Milestone 8 (2026-12-04, the title screen: a menu with Controls and Settings — music and sound volume, clearing progress —
a background cycling through the platform levels, and our own digits for the font; ADR 0014) complete and playtested.
Milestone 9 (2026-12-04, mobile: touch buttons, screens by tap, landscape only, fullscreen; ADR 0015) complete;
deployed on Vercel at https://lost-cat-game.vercel.app/ (the real-phone playtest is still to come). Milestone 10 (2026-12-04, Slovak / English switch, ADR 0016) complete (the English playtest is still to come).
Milestone 11 (2026-12-04, a lighter build: OGG + MP3 instead of WAV, level music loaded in the background; ADR 0017) complete
(the sound playtest, mainly loop seams on an iPhone, is still to come). Milestone 12 (story: the blue bird, scenes between
levels and short scenes inside levels; ADR 0018) complete (2026-12-05; the playtest of texts and pacing is still to come). Milestone 13 (the bear's run: a new level 3 between the
cave and the dusk forest, the cat running toward the viewer with a bear behind, the slide into the depths and the cave-in;
ADR 0019) complete (2026-12-06; the playtest of the whole game is still to come). Milestone 14 (the night in the deep woods: a new
level 5 between the dusk forest and the river, pitch dark under the canopy, a firefly lights the way; ADR 0020) complete
(2026-12-06; the playtest of the whole game is still to come). Milestone 15 (up the hill at first light: a new, tall
level 7 between the river and the dawn, the owl attacking from afar, wind on the ridge; ADR 0021) complete (2026-12-08; the playtest of the whole game is still to come). Milestone 16 (the sled ride down the hill: a new
level 8 between the hill and the dawn, side view, snow turning into the forest; ADR 0022) complete (2026-12-13; the playtest of the whole game is still to come)
(`id` 'sled', map `src/levels/sled.json` from `node tools/sled-map.mjs`, the real map since step 11: 564 × 149, sections
A–E, checkpoints cols 112, 247, 335, 443, goal 560; ground only 16 rows deep; the fork in C: a jump anywhere on the kicker
at cols 270–273 = the upper path (snow ledges, two tiles thick) through the snowdrift (a `secret`, its fish `sled:0`);
`route.spec` "level 8 (the sled)" with `__bot.ride(toX, { fork })`; landmarks `SLED_FORK`; sled.spec reads its spots from
the tiles; `PROGRESS.INSERTED` version 5 at 8;
`route.spec` group "level 9" = the dawn). Slopes (step 2): tile style `sled` (tools/tiles.mjs) has slope tiles,
gids 78–91, profiles in `SLOPE.PROFILES` (a unit test compares `tiles/sled.json`); `src/core/slope.ts` `surfaceAt()` / `slopeAt()`;
`Game.slopeGrid` for `PlatformLevelDef.sled`; test API `surfaceAt`; G draws the surface; the sled map has no decor layer
(Game skips a missing one). The ride (step 3): pure `src/core/sled.ts` (`Sled`, fixed 1/120 s steps; feel as outcomes `SLED_FEEL` →
`SLED` via `deriveSled()`); `Player.board(grid)` / `dismount()` (the sled moves the body, the ground collider skips it), Game boards the
cat at the start and after each respawn; `CameraRig` leads by the sled's speed (`SLED.CAMERA`); events `sled:board|takeoff|land|brake`;
test API `sled`, `camera.leadX`; `tests/e2e/sled.spec.ts`. Jump, duck, crashes (step 4): jump 2 tiles (buffer + coyote), ↓ ducks; Tiled
rectangles `sled-rock` / `stump` / `log` (jump), `branch` (duck), `bump` (stumble) → `Game.sledThings` (`sledMeets()`); a thing or a wall
faster than `SLED.CRASH_SPEED` = `killPlayer('crash')`; test API `setSledThings()`, `sled.things`; landmarks `SLED_THINGS`; sled.spec's
in-page `rider()` jumps and ducks. Put things before a checkpoint, never right after (a respawned sled only creeps). Meow, claw, touch (step 5):
riding ignores the claw key; `levelIsSled()` / `levelHasClaw()`; Touch mode 'sled' (`keysForMode()` in touch.ts: no claw, the cross's up
jumps); Pause kind 'sled' (`PAUSE.TEXT.CONTROLS_SLED` / `_TOUCH`). Surfaces and snow (step 6): Tiled `surface` (property `kind`
ice | powder | grass | needles | mud; `SLED_FEEL.surfaces` as coast distance + brake time → `SLED.SURFACES`), `Sled.surface`,
`sled:surface`; Tiled point `snow-cap` → `src/entities/SnowCap.ts` over pure `src/core/snowcap.ts` (one timeline; set off so a sled
coasting on, `Sled.coastAx`, meets the pile halfway; a hit = stumble kind 'snow'); test API `setSledSurfaces()`, `setSnowCaps()`;
landmarks `SLED_SURFACES`, `SNOW_CAPS`. What costs speed never comes right before a thing to jump or the kicker. Animals (step 7): Tiled point `crosser`
(property `kind` hare | deer) → `src/entities/Crosser.ts` over pure `src/core/crosser.ts` (runs out `CROSSER.TRIGGER_S` before the sled,
stands; a meow within `HEAR_PX` ahead sends it off via Game's `onMeow`, riding into it = `crashSled(kind)`; back after a respawn); events
`crosser:enter|flee`; test API `sled.crossers`, `setCrossers()`; landmarks `CROSSERS`; sled.spec's `rider()` meows by default, and specs that
clear the track for their own set-up call `setCrossers([])` too. The look (step 8): tile style `sled` = three bands (snow,
melting snow, forest floor), each a whole 7 × 13 set (`TILE_BANDS.TILES` = 91 gids apart; `banded()` shifts `SLOPE.PROFILES`
and `groundVariants(def)` by `PlatformLevelDef.tileBands`; sled-map.mjs picks the band by column); `cat-sled.png` (6 frames,
anims `CAT_SLED*`) + the sled image (`SLED_ART`, art of the track / caps / animals from `node tools/sled.mjs`, keys
`sledArtKey()`); `SLED_PARALLAX`: a layer's `fade` { from, to, out? } (`fadeAlpha()` in dawn.ts) blends the forest in over
the snow at the foot, the sled's progress follows x; `src/systems/SledFx.ts` (`SLED_FX`: brake spray, landing / crash
puffs, the track = pure `Trail` in src/core/trail.ts, glints; `Game.snowAt()`); test API `sled.look`;
`tests/e2e/sledlook.spec.ts`. Sound (step 9): music `AUDIO.SLED_MUSIC` (sleigh bells); Game emits `sled:swish` { speed,
snow } every `SLED.SOUND.EVERY_PX` on the ground → sfx `swish` / `rustle` × speed; `snow-land`, `brake`, `puff`, `snow-fall`,
`hare`, `hooves` (Audio maps the sled / snowcap / crosser events); sled.spec's whole ride checks the sounds heard. Story (step 10): opening `sled-find` (while it plays
the cat is on foot and `Game.parkedSled` stands at the Tiled `place` `sled-parked`; cues `SLED_STORY.CUE` push / board in
`Game.onSledCue()`; spawn col 5), scene `sled-end` in the leaf pile (cue stop: `sled:stop`, the sled stays, the cat jumps
out to `sled-out`; goal cols 132–134), Tiled `cue` `owl-far`; props `signpost` / `leaves` (`SLED_ART.PROPS`); test API
`parkedSled`; tests in `levelscenes.spec` "the sled ride". Other ideas are in `docs/backlog.md`. Checklists in
`docs/gameplan.md`.

## Stack

Phaser 4 (Arcade Physics only, no Matter) · TypeScript · Vite · Playwright

## How to work in this repo

- For **any** game work, use the project skill `.claude/skills/phaser-platformer/` and read
  the reference file relevant to the task (`architecture`, `jump-feel`, `parallax`, `juice`, `qa`).
- Read `docs/gameplan.md` first. If it has unanswered open questions (❓) that affect the task,
  ask before coding.
- One feature per session. Out-of-scope ideas go to `docs/backlog.md`.
- All tunable values live in `src/config/constants.ts` — no magic numbers. Feel is expressed as
  designer-facing outcomes (jump height in tiles, time to apex); physics values are derived.
- After every code change: run the game, check console, verify via `window.__game`, take and
  look at a screenshot (see `references/qa.md`).
- Phaser 3 tutorials are common online; this project is **Phaser 4** — check current docs
  when an API is uncertain.
- The project was scaffolded from the official generator (template-vite-ts); do not hand-write
  bundler config. The template's telemetry script (`log.js`) was removed on purpose — don't re-add it.
- Every third-party asset (art, audio, fonts) must have its source and license recorded in
  `public/assets/CREDITS.md`.
- Project docs (`README.md`, `docs/`) are written in Slovak; keep new docs in the same language.

## Commands

- `npm run dev` — dev server on http://localhost:8080 (exposes `window.__game`, dev only)
- `npm run build` — typecheck + production build
- `npm run typecheck` — `tsc --noEmit`
- `npm test` — unit (Vitest) then e2e (Playwright)
- `npm run test:unit` / `npm run test:watch` — Vitest, `tests/unit/**/*.test.ts`
- `npm run test:e2e` — Playwright, `tests/e2e/` (starts/reuses the dev server)
- `npx vitest run tests/unit/constants.test.ts -t "16:9"` — single unit test
- `npx playwright test tests/e2e/boot.spec.ts -g "boots"` — single e2e test

## Testing

- **Unit (Vitest):** pure logic only (jump math, timers, input edges, state reset) — keep it in
  small Phaser-free functions so it can be tested in Node.
- **E2E (Playwright):** drive scenarios through the dev-only test API `window.__game`
  (`src/testApi.ts`, installed only when `import.meta.env.DEV`). Each new mechanic adds its
  observable state to `GameState` (additively) and, once input exists, `press()` / `teleport()`.
  Physics assertions use tolerances and game time, not wall-clock time: wait with
  `window.__game.wait(ms)` (game-loop time, survives scene switches), never `setTimeout`/`waitForTimeout`,
  or tests flake when the machine is loaded. Pick test spots from known level landmarks (e.g. level 1 col 105, under the first crumbling platform: the snake at
  cols 76–79 out of view, the hedgehog at cols 96–102 out of reach, the pit at col 108; col 92 still hears the snake).
  Objects of the level's second half (goal, crows, platforms, crumbles, hedgehogs) come from
  `tests/e2e/landmarks.ts`, which reads `level1.json`, so specs follow the level when it changes; the arrays are
  in level order, as in `getState()`. `route.spec.ts` plays the whole level section by section (checkpoint to
  checkpoint) with a small in-page bot (`hold()`/`release()` from the test API; `clawSnake()` waits for a calm and
  claws; `runRight(..., { careful: true })` claws scared enemies in reach and backs off from an unscared one while the meow
  recharges): each section must be passable without dying. Jump points near hazards need margin: frames jitter by a few px. When
  editing the level, keep the cat's test spots clear of patrols and spikes, and keep every section passable.
- Touch controls (M9): the `Touch` scene (last in the scene list, launched by Preload, runs always) shows the cross and
  buttons (`TOUCH.LAYOUT`, game px) on a touch screen while `Game` or `River` is active (paused: only pause; on the boat,
  `mode` 'boat', the cross only steers sideways and there are no claws) and writes the held keys
  into `touchHeld` (Input merges it like `virtualKeys`; the cross's up only climbs, never jumps). Pure logic
  `src/core/touch.ts`; test API `touch` ({ visible, held }); `tests/e2e/touch.spec.ts` uses an emulated phone
  (`hasTouch`, `isMobile`) and CDP `Input.dispatchTouchEvent` for multi-finger touches.
- Tapping (M9 step 3): `src/systems/tap.ts` — `onTap(scene, obj, name, fn)` (works for touch and mouse; only while shown),
  `tapButton()` (a label on a panel), `touchScreen()`; on a touch screen Pause / LevelComplete / GameOver show buttons and
  the hints speak of tapping (`*_TOUCH` / `*_BUTTON` texts). Title taps go through `TitleMenu` as the keys they stand
  for (`Title.tap()`); fixed zones over the menu items. Test API `taps` = centres by scene and name; `tap.spec.ts`
  taps them with `page.touchscreen.tap`. The Touch scene also counts quick taps (down and up within one frame).
- Touch mode (M9 step 4): `playerSettings.touch` 'auto' | 'always' | 'never' (Settings row; `touchControls()` in
  tap.ts is what every scene asks — buttons, tap hints, the overlay). `src/systems/orientation.ts`: an HTML overlay
  (`ORIENTATION`) when upright with touch controls on; a playing level pauses via `takePauseRequest()` (Game/River check
  it with the pause key). The title's first tap calls `goFullscreen()`. In specs, leave fullscreen
  (`document.exitFullscreen()`) before `setViewportSize`, or Chromium refuses to resize.
- Visible area (2026-12-05, after M12): no browser on an iPhone can go full screen, and Firefox there lays its bar over
  the page, so the game was cut off top and bottom. `src/systems/viewport.ts` (`fitToVisibleArea()`, called in main.ts)
  sizes and places `#app` (fixed, padded by the safe area in `public/style.css`) from `window.visualViewport` and makes
  Phaser re-measure at once (`getParentBounds()` + `refresh()`). `tests/e2e/viewport.spec.ts` fakes `visualViewport` (a
  bar over the page). Full screen on an iPhone = Add to Home Screen: `public/manifest.webmanifest` (`display:
  fullscreen`, landscape), linked from index.html; `tests/prod/build.spec.ts` checks it and its icons.
  The home screen hint (2026-12-13): the element Fullscreen API does not exist on an iPhone (Phaser's
  `fullscreen.available` is false there, so `goFullscreen()` does nothing). An iPhone in the browser (`isIPhone()` on the
  user agent, not `navigator.standalone` / `display-mode` standalone|fullscreen; pure `src/core/homeHint.ts`) gets an HTML
  card inside `#app` over the title (`src/systems/homeHint.ts`, `HOME_HINT`, texts `homeHint`): Share → Add to Home
  Screen; "Rozumiem" / Enter / Esc closes it for good (`HOME_HINT.STORAGE_KEY`, not a setting: clearing the progress
  keeps it). While it shows it swallows taps and keys, so the title behind does not move. The status bar style is
  `black-translucent` (edge to edge from the home screen; the safe-area padding keeps the game clear of the notch and
  the home bar). A home screen web app on iOS has its own storage (progress from Safari does not carry over).
  `tests/e2e/homehint.spec.ts` fakes the iPhone (`userAgent`) and the web app (`Navigator.prototype.standalone`);
  `tests/unit/homeHint.test.ts`. The friend's real-iPhone checklist: `docs/test-iphone.md` (playtested 2026-12-18: full
  width, sound and controls fine). Android install card (2026-12-18): `homeHintKind()` = 'iphone' | 'install' | null; on a
  touch screen that is not an iPhone, `beforeinstallprompt` (Chrome, Edge, Samsung Internet; never Firefox) is kept
  (`preventDefault`, so no browser bar) unless the card was closed before or on a computer; the title then shows
  "Nainštaluj si hru" (texts `installTitle` …): "Inštalovať" / Enter = `prompt()` (the browser's dialog, once), "Teraz nie"
  / Esc = close; either is remembered under the same key, `appinstalled` closes it. The offer can come late (the browser
  waits for engagement): the card comes on the title once it has arrived (`recheck`). The card has `data-kind`; specs
  dispatch a fake `beforeinstallprompt` with `prompt` / `userChoice`.
- Production build (M9 step 5): `npm run test:prod` (`playwright.prod.config.ts`, specs in `tests/prod/`, not part of
  `npm test`) builds and serves `dist/` from the sub-folder `/lost-cat/` via `vite preview --base`; no test API there, so
  it checks the page (title, icons, no errors / 404s) and plays by touch. Page icons (`public/favicon.png`,
  `public/apple-touch-icon.png`, and for the manifest `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`: Android
  installs the game as an app only with 192 and 512 px icons; build.spec checks the sizes) are drawn by `tools/sprites.mjs`. Deployment guide: README "Nasadenie" (the game goes to Vercel,
  https://lost-cat-game.vercel.app/). Link card: Open Graph tags in `index.html` (absolute URLs to that host) + `public/og-image.png`;
  promo images in `promo/` (not deployed); both drawn from the running dev game by `node tools/promo.mjs` (since 2026-12-18:
  the dusk forest's start — cave mouth, moon — with the English logo, as the title draws it, over a tagline; per image
  `catX` moves the camera; keep the moon clear of the words; `PORT=` for another dev port).
- Languages (M10): every text the player sees is in `src/config/texts.ts` (`TEXTS.sk`, `TEXTS.en`; `en` has the type of
  `sk`, so a missing text fails the build; a unit test compares the shapes). Constants expose them through getters
  (`TITLE.TEXT`, `PAUSE.TEXT`, `RESULTS.TEXT`, `GAME_OVER.TEXT`, `ENDING.TEXT`, `HUD.MEOW_LABEL`, `ORIENTATION.TEXT`,
  `LevelDef.name`) that read `playerSettings.language`; never hard-code a player-facing string elsewhere, and add every new
  text in both languages. First visit: `languageFor(navigator.languages)` (sk/cs → sk, else en). Playwright runs with
  `locale: 'sk-SK'`, so specs compare with the Slovak texts; English specs use `test.use({ locale: 'en-US' })` + `TEXTS.en`.
  Switching (step 2): Settings row `language` (SETTINGS_ROWS: music · sfx · touch · language · clear · back) and the title's
  "SK | EN" (`TITLE.LANGUAGE`, taps `language-sk` / `language-en`) call `setLanguage()` (src/systems/language.ts: saves,
  `syncPage()` = `<html lang>`, tab title `pageTitle`, the phone overlay text) and restart the Title.
  Fit check (step 3): test API `texts()` (every visible text on screen with its box in game px);
  `tests/e2e/language.spec.ts` walks every screen for sk/en × computer/phone and fails on a text sticking out.
  The page (step 4): `index.html` is English (`lang="en"`, title 50–60 chars, description 120–160, og/twitter the same,
  `og:locale` en_US + alternate sk_SK) for search engines and link cards; `syncPage()` switches lang/title at runtime.
  `tests/prod/build.spec.ts` checks the raw HTML. README has an "In English" section (blurb for itch.io + controls).
- Font: `HUD.FONT_FAMILY` = 'LostCatDigits, PixelifySans' — the digits 0–9 come from our own `fonts/LostCatDigits.otf`
  (`node tools/digits.mjs`, dev dependency opentype.js; loaded in Preload with `unicodeRange`), everything else from
  Pixelify Sans, whose 5/0/2 read as S/O/Z. The capitals Z and Ž are ours too (Pixelify's Z looked like a 2; fixed
  2026-12-05, `unicodeRange` U+0030-0039, U+005A, U+017D), so words with a capital Z are fine. A capital C still reads as 0.
- Title menu (M8): `TitleMenu` in `src/core/menu.ts` (pure, unit-tested; main menu Play/Continue · Controls · Settings,
  screens `controls` / `settings` drawn as containers in `Title`). `handle()` applies every key pressed in a frame in
  order (move, level, confirm). Input has `upPressed` / `downPressed` edges. Events `menu:move` / `menu:select` (sfx);
  test API `title.menu` ({ screen, item }), `title.screenLines` (texts of the open screen); `title.promptVisible` = the
  blinking pointer. Controls rows and the cats acting them out: `TITLE.CONTROLS`, `TITLE.TEXT.CONTROLS`. Settings
  (`SettingsMenu` in menu.ts: rows music · sfx · clear · back, a Yes/No question before clearing): `src/core/settings.ts`
  (pure; `playerSettings` = volume steps 0..`SETTINGS.STEPS`, loaded in `Preload`, saved under `SETTINGS.STORAGE_KEY`;
  `clearProgress()` removes the progress keys only). `Music.volume()` and `SoundEffects.play()` multiply by them
  (`music.refresh()` after a change). Test API `settings`, `title.settings`. The menu screens' rows are lowercase (carons on
  16px capitals). The title's background (step 4): a `Parallax` (`ownSky`) and a ground strip
  per platform level, `backdropAt()` (src/core/backdrop.ts) picks the current one and the one fading in over it
  (`setDepthBase()` / `setOpacity()`, `TITLE.BACKDROP`); grounds sit below every text. Test API `title.backdrop`.
  The logo (2026-12-15) in place of the name: the game is "Zatúlaná mačka" in Slovak, "Lost Cat" in English (Slovak
  `NAME`, `pageTitle` and the credits' first line too; index.html, the manifest and the home-screen icon's label
  (`apple-mobile-web-app-title`) stay "Lost Cat", so the iPhone hint's step 3 names no icon). `node tools/logo.mjs` draws
  `public/assets/own/logo/logo-sk|en.png` (two words of cell-built pixel letters: a small blue one, like the bird, over a big one from the cat's grey to white),
  `logo/cat.png` (the cat sitting, facing left, its tail down the letter; frames sit · blink · tailOut · tailUp · meow · lickA · lickB) and writes
  `src/config/logoArt.ts` (sizes and the cat's / bird's feet spots; a TS module because Playwright loads the constants in
  Node, which rejects a plain JSON import) → `ASSETS.LOGO`. `Title.createLogo()` centres the language's letters
  (`TITLE.LOGO.TOP`, lower when the bird would rise over `BIRD_TOP`) with the game's `bird` sheet and the logo cat on them;
  `logoPose()` (src/core/logo.ts, pure) poses both from `shownMs` on a loop (`TITLE.LOGO.CAT` / `BIRD` keys, `CYCLE_MS`).
  Hidden with the menu. Test API `title.logo` ({ key, x, y, width, height (the box round letters, cat and bird), visible,
  cat, bird }); `language.spec` checks it is on screen and clear of every title text; `tests/unit/logo.test.ts`. Specs that use real keys wait
  ~60 ms between presses when the order matters. Play is the default item, so Enter on the title still starts the game.
- The game boots into the `Title` scene; level specs open `/?play` (dev-only, handled in `Preload`) to start
  straight in `Game` (level 1; `/?play=2` = level 2, `/?play=dusk` = the level of that id). Only `boot.spec.ts` and
  `title.spec.ts` open `/`.
- Level tuning (dev tools, 2026-12-09; README "Ladenie levelov"): the user names places as `L<level>-<section> st. <col>
  r. <row>`. Sections (`src/core/sections.ts`, pure): A = start → first checkpoint, B = → second, …; on a platform level a
  section starts with the column its checkpoint stands in (`tileAt(respawn.x)`), on the river at a buoy's z, in the bear's
  run at a checkpoint's z; each level scene has `sectionStarts`. `&at=C` (with `?play`) → scene data `section` →
  `sectionStart()`: Game puts the cat at that checkpoint (current, `state.checkpoint`), River / Chase `teleport()` there.
  `src/scenes/DevOverlay.ts` (only in the dev scene list, after Touch; launched by Preload): G or `?grid` shows the
  label, column ruler, grid, section borders and the tile under the mouse (`DEV_TOOLS`; monospace font, Pixelify's C
  reads as 0). Test API `devOverlay` (filled in a level even while hidden). `node tools/level-maps.mjs [id|n]` (dev server
  running) draws `tools/out/maps/L<n>-<id>.png`: one band per section with real tiles + object markers (platform levels)
  or a schematic from above (river, bear). When the user sends notes per section, edit that section, then run the
  `route.spec` test for it and look at its map / an `?at=` screenshot. `tests/e2e/devtools.spec.ts`, `tests/unit/sections.test.ts`.
- Level ids (M13): every `LevelDef` has an `id` (`LEVEL_ORDER`: forest · cave · bear · dusk · night · river · hill · sled · dawn; a unit test keeps
  `LEVELS` in that order); `levelOf(id)` = its number. Story data (`STORY.SCENES` `before` / `backdrop`, `STORY_SETS`) and
  specs name levels by id (`landmarks(levelOf('dusk'))`, `?play=river`), never by a bare number 3+, so a level put in
  between shifts nothing. Map / route keys did not move (`level3` = the dusk map, `level4` = the river route, `level5` = the
  dawn map; treasure ids are `<map>:<n>`). Saved progress from an older list: `migrateUnlocked()` in Preload moves the
  unlocked level on (`PROGRESS.INSERTED`, version under `PROGRESS.ORDER_KEY`, never cleared); a spec that seeds
  `STORAGE_KEY` with `addInitScript` before the first load must also seed `ORDER_KEY` (see `levelscenes.spec.ts`).
- The night in the deep woods (M14, ADR 0020): level 5 (`id` 'night', map key `night` = `src/levels/night.json`, treasure
  ids `night:<n>`), a platform level played in `Game`; `PROGRESS.INSERTED` version 3 (at 5) moves saves of the river / dawn on.
  Step 1 was a greybox map; the darkness, the firefly and the night's creatures came in later steps, its own look and
  sound in step 9, the real map in step 11. `route.spec` groups: level 5 = the night, level 6 = the river, level 8 = the dawn (M15).
  The level (step 11): `node tools/night-map.mjs` writes `src/levels/night.json` (the layout lives in the script; edit it
  there and run it again): 320 cols, checkpoints 38, 76, 144, 178, 214, 249, 286; A 0–37 web, pit 21–23, ledge 27–30 row 12, spider
  33.5 · B toads 46 / 71, pit 50–53, hedgehog 55–60, ledges 63–64 row 12 and 66–69 row 9 · C spiders 81.5 (over pit 80–83),
  94.5 (past the ledge 91–93 in pit 89–95), 99.5, 107.5; yarn 86.5; pit 102–105; then the spiders' climb (28 columns put in
  at col 114, 2026-12-12): a trunk at col 117 (rows 10–14) up the rock wall's first step (cols 119–124, top row 10), a vine
  at col 124 (rows 5–9) up the second (cols 125–131, top row 5, two mushrooms), a spider over each (117.5 row 5, 124.5 row 1:
  each drops down the climb under it; bait it, step back, meow at it when it is down, climb while it is scared), down two
  ledges (133–134 row 8, 136–137 row 11) over pit 132–139 · D cue zone `toad-lick` (col 151), the dark stretch (pit
  159–161, hedgehog 164–169, pit 171–172), cue zone `firefly-wake` (col 174; no scenes there: dropped after playtest, they
  broke the play) · E the mushroom path (36 columns put in at col 177, 2026-12-12): pit 183–208 crossed by stones (ledges
  185–186 row 12, 196–197 row 11, 205–206 row 12, a mushroom on each: their rims show in the dark) and two pairs of crumbles
  (189 row 13 / 192 row 12, 199 row 13 / 202 row 12: no rims, only light shows them); a `firefly-path` from col 181 over
  every stone, so a cat waiting at the edge sees the firefly kindle the way; a second hollow tree at col 211 (its fish
  `night:1`, the object last in the map so the marsh's keeps `night:0`) · F moths 218.5, crumbles over pit 220–227, toad
  232, hollow tree 238, raft (2 tiles) over pit 242–247 · G the toads' pond (36 columns put in at col 212, 2026-12-12;
  cols here after the mushroom path): pond 253–279, a raft (`platforms[1]`, 3 tiles, path 253–263) to a stump (264–265,
  top row 13, a toad on it) and a raft (`platforms[2]`, path 266–279) on to the far bank (a toad at 281); paths of
  different length, so the rafts meet at the stump at different times; a toad's catch douses the firefly and the next raft
  is hard to see in the dark (meow at them, claw the stump's one off); a second moth swarm over the second raft (272.5) ·
  H the hill (cols 291–307, top row 9), scene `swarm-lake` (col 299), scene `boat-bird` (col 308, moved here from the
  dusk forest), goal 311–313, `exit-lake.png`.
  Cues `NIGHT_CUES` → `Game.onNightCue()`, from Tiled rectangles `cue` (property `cue`, fire once a level as the cat walks
  through, no scene) or scene scripts: `toad-lick` (`Toad.lickNow()` on the toad nearest the cat; its catch, or a miss after
  `TOAD.SHOOT_MS`, = `Game.stunFirefly()` → `Firefly.stun()`: dark with no timer, kept through respawns, `douse()` ignored;
  event `firefly:stun`), `firefly-wake` (`wake()`), `swarm` (Tiled point `swarm` → `src/entities/Swarm.ts` over `Swarm` in `src/core/swarm.ts`,
  tuning `SWARM`; `arrive(skipped)`, event `swarm:arrive`; its `lift` drives `Darkness.strength` 1 → 0, which fades the
  night, rims and eyes), `firefly-lantern` (`Firefly.perchAt()` to the Tiled `place` `lantern`, phase `perched`; event
  `firefly:perch`). Hollow tree: Tiled point `hollow` → `src/entities/HollowTree.ts` over `Hollow` (`src/core/hollow.ts`,
  tuning `HOLLOW`): the treasure inside is hidden (body off) until a flash within `REVEAL_PX` (`hollow:reveal`). On the
  river the firefly sits on the boat's lantern (`River.lanternFirefly`). Test API `hollows`, `swarm`, `nightStrength`,
  `firefly.stunned`, `river.art.lanternFirefly`. Night specs read their spots from the map: `landmarks()` has `GLOWS`,
  `SPIDERS`, `TOADS`, `MOTHS`, `FIREFLY_PATHS`, `HOLLOWS`, `WEB`, `SCENES` (`script`), `CUES` (`cue`), `PLACES`, `SPAWN`; the
  firefly's flight to a teleported cat kindles every mushroom on its way and a cat standing within `SCOUT.REACH_PX` of a
  path start sends it scouting, so pick spots with that in mind (the flat ground at col ~12 is quiet). `route.spec` "level
  5 (the night)" (eight tests, the last on to the river; inline bots for the spiders' climb in C, the mushroom path in E and the pond in G), `tests/e2e/nightend.spec.ts`, `tests/unit/swarm.test.ts`.
  The dark (step 3): `PlatformLevelDef.darkness` → `src/systems/Darkness.ts` (tuning `NIGHT`): a world-space
  DynamicTexture (view + `MARGIN_PX`, redrawn on the scene's PRE_RENDER at the camera's scroll; call `render()` after the
  commands, Phaser 4), filled with the night and lights erased with the baked `night-light` texture (stamp with
  `BlendModes.ERASE`); over it at `DEPTH.NIGHT_GLOW` the terrain's moonlit rims (`rimEdges()`, drawn once, from tile
  indices so secret rooms are not given away) and the enemies' eyes (`NIGHT.EYES[kind]` from the sprite's top centre; fade
  out in light). Pure `src/core/light.ts`. `Game.catLight()`. Test API `night` (`lights`, `eyes`, `rims`);
  `night.spec.ts` reads rendered pixels with `renderer.snapshotPixel()` one at a time (it keeps one snapshot).
  The firefly (step 4): `PlatformLevelDef.firefly` → `src/entities/Firefly.ts` (`FireflyEntity`, greybox dot at
  `DEPTH.NIGHT_GLOW`) over `Firefly` in `src/core/firefly.ts` (pure: critically damped `springStep()` toward a spot
  ahead of / above the cat plus a weave, `flashScale()`, scouting phases following → out → hover → back along a
  `FlightPath`); tuning `FIREFLY`. Game: `catView()` (`still` = on the ground, not moving, not climbing / dying / in a
  scene), `updateFirefly()`, the meow calls `flash()`, a respawn `snapTo()`; its light is the second in `night.lights`.
  Tiled polylines `firefly-path` (`LEVEL.FIREFLY_PATH_TYPE`): standing `SCOUT.IDLE_MS` within `REACH_PX` of a start sends it.
  Events `firefly:flash|scout|home`; test API `firefly`; `tests/unit/firefly.test.ts`, `tests/e2e/firefly.spec.ts`.
  Night specs keep the cat's test spots away from paths (or it scouts) and mind that the firefly's light hides eyes.
  Glowing mushrooms (step 5): Tiled points `glow` → `src/entities/GlowMushrooms.ts` over `Glow` (`src/core/glow.ts`, pure:
  dark → kindling → lit; `nearCap()`, `glowPulse()`), tuning `GLOW`; `Game.updateFirefly()` kindles those within
  `IGNITE_PX` of the firefly (walking past is enough, its flight to a teleported cat kindles everything on the way); never
  reset on a respawn, only by the scene restart. `PlatformLevelDef.checkpoints` 'mushrooms': `Checkpoint` draws big
  mushrooms instead of the campfire (`lit` = current, `glowing` = reached; light `CHECKPOINT.RADIUS_PX` / `REACHED_PX`).
  `Game.nightLights()` = cat, firefly, lit glows, night checkpoints. Event `glow:kindle`; test API `glows`,
  `checkpointGlow`; `tests/unit/glow.test.ts`, `tests/e2e/glow.spec.ts`.
  The toad (step 6): Tiled point `toad` → `src/entities/Toad.ts` (an `Enemy`, kind 'toad', last in `enemies`, `harmful`
  always false, greybox textures baked in code) over `ToadTongue` (`src/core/toad.ts`, pure: sitting → aiming (tracks the
  firefly, gives up when it leaves `REACH_PX`) → shooting (target locked) → retracting, rest); tuning `TOAD`. Game gives it
  a `FireflyTarget` (`at()` null while the firefly is dark); a catch calls `Firefly.douse()` (`FIREFLY.DOUSE`: no light, no
  flash, no scouting, no kindling; `relight` event after). A meow scares it (`whileScared` stops the tongue), the claw drives
  it off; `respawnPlayer()` calls `Toad.reset()` (back even if driven off; `Enemy.calm()`). The tongue is quick: specs
  wait for `firefly.dark` / `toads[i].reach`, not the 'shooting' phase. Events `toad:aim|lick`, `firefly:douse|relight`;
  test API `toads`, `firefly.dark`; `tests/unit/toad.test.ts`, `tests/e2e/toad.spec.ts`.
  The spider (step 7): Tiled point `spider` (the thread's anchor) → `src/entities/Spider.ts` (an `Enemy`, kind 'spider',
  in `enemies` after the bats and before the toads; no gravity, positioned at anchor + `offset`; thread = a 1 px rect)
  over `SpiderDrop` (`src/core/spider.ts`, pure: hanging → twitching → dropping → holding → climbing → resting); tuning
  `SPIDER`. Game derives its `bottom` from `fallDistance()` (capped by `MAX_DROP_PX` over a pit); a meow = `climbBack()`;
  `respawnPlayer()` calls `Spider.reset()` (one driven off stays gone). Events `spider:twitch|drop`; test API `spiders`;
  `tests/unit/spider.test.ts`, `tests/e2e/spider.spec.ts` (the first spider, col 33.5; keep test spots more than
  `TRIGGER_X` away from spiders).
  The start (step 10): story scene `night` (set `woods`, before the night); Tiled rectangle `web` (col 9, bottom on the
  ground) → `src/entities/Web.ts` (tuning `WEB`): whole, with the firefly caught in it (`Firefly.catchAt()` / `free()`,
  phase 'caught', `FIREFLY.CAUGHT`: little light, no flash / scouting / kindling, toads and moths ignore it), only when the
  opening `night-web` plays (walks to the Tiled `place` 'web-near', line `nightDark`); otherwise (`?play`) torn. Whole,
  its zone blocks the way up to the level's top; a claw (`Game.onClaw`) tears it → `firefly:free` + scene
  `firefly-free` (speaker `firefly`: `ASSETS.PORTRAIT_FIREFLY`, voice `voice-firefly-1..3`). Events `web:tear`,
  `firefly:free`; test API `web`, `firefly.caught`; `tests/e2e/web.spec.ts`. Specs that reach the night from a screen and
  walk past col 9 must claw the web first.
  Look and sound (step 9): tiles `night` / `crumble-night` (tools/tiles.mjs, moss), `NIGHT_PARALLAX` (tools/parallax.mjs
  `night-*`), music `AUDIO.NIGHT_MUSIC`; the creatures and mushrooms come from `node tools/night.mjs` (→
  `public/assets/own/night/`: `FIREFLY.LOOK.SPRITE`, `MOTHS.LOOK`, `GLOW.LOOK.SMALL|BIG` sheets with frames DARK / LIT,
  toad / spider images under their `LOOK.KEYS` + `LOOK.URL`); sfx `chime`, `firefly-flash`, `douse`, `croak`, `tongue`,
  `skitter`, `spider-drop`, `moths`, `kindle` (creatures via `playNear`).
  Moths (step 8): Tiled point `moths` → `src/entities/Moths.ts` over `MothSwarm` (`src/core/moths.ts`, pure: idle →
  swarming (follows the lit firefly within `LEASH_PX` of home, `dim` eases to 1 while within `CLOSE_PX`) → scattering →
  gone); tuning `MOTHS`. `Game.updateFirefly()` updates the swarms; the meow's flash calls `flash(at)` on each;
  `Game.fireflyLight()` = the firefly's light × every swarm's `lightFactor` (`night.lights[1]`; `firefly.radius` stays
  undimmed); `respawnPlayer()` resets them. Events `moths:swarm|scatter`; test API `moths`; `tests/unit/moths.test.ts`,
  `tests/e2e/moths.spec.ts`. The night's first swarm is at col 182.5 row 11 (a second over the pond at 272.5 since 2026-12-12) (night specs that measure the firefly's light
  keep more than `LEASH_PX` from it).
- Up the hill (M15, ADR 0021): level 7 (`id` 'hill', map key `hill` = `src/levels/hill.json`, written by
  `node tools/hill-map.mjs` (the layout lives in the script), treasure ids `hill:<n>`), a platform level played in `Game`
  between the river and the dawn (8); `PROGRESS.INSERTED` version 4 (at 7) moves saves of the dawn on. The map (step 10,
  150 × 63, checkpoints 45, 71, 78, 113, 126; nothing kills but the owl and the snake): A 0–44 jetty, foot (flat cols 8–29,
  row 61), two steps under spruces · B 45–65 hedgehog 47–51, trunk col 53, the clearing (row 50, owl zone, spruce), vine
  col 65 · C 66–78 the rock wall: vine col 67, ledges rows 39 / 33, the crack (secret, entrance left) to the fish, thick
  overhang rows 27–30, lift cols 65–66 · D 79–113 crumbles over 87–90, zigzag ledges, yarn col 99, snake 105–109 · E
  114–125 steps to the ridge (spruce, owl) · F 126–149 the ridge (owl, wind 128–144 over shallow gaps), scene, goal 145–147.
  `route.spec` "level 7 (the hill)" (seven tests; bot `guard(on)` meows at every owl warning); `levels.spec` restarts it 10× from the results. Tall (step 2): `PlatformLevelDef.tall` → `CameraRig` leads vertically
  (`verticalLead()` in `src/core/tall.ts`, `CAMERA.TALL`: a little up on the ground, more while climbing / rising, down
  while falling fast; test API `camera.leadY`), `Parallax.setVerticalRange()` sinks each layer by `factorY` of the
  camera's climb (`layerOffsetY()`; its fill below moves along; test API `parallax[].y` / `fillY`), and the dawn follows
  the height (`setProgressRange(maxScrollY, 'y')`, `heightProgress()` in dawn.ts) with `skyColorTo` blending the camera's
  background (test API `skyColor`, `dawn` also without a sun). `tests/unit/tall.test.ts`,
  `tests/e2e/tall.spec.ts`.
  The landing (step 3): the hill starts on the jetty (`entrance-jetty`, `at: 'mapStart'`; map 150 × 63, cols 0–7 one row
  of planks, spawn x 72); opening `hill-landing` (`['new', 'next']`): `place` boat → jump to spawn → cue `firefly-bye`
  (`Firefly.unperch()` off the Tiled `place` `lantern`) → lines `fireflyBye` / `catThanksFirefly` → cue `firefly-home`
  (`leave()` toward `place` `firefly-home`; event `firefly:leave`, sfx chime) → bird `hill-start` chirps and flies off →
  cue `owl-far` (`owl:hoot`) → line `hillHigh`. `PlatformLevelDef.firefly: 'farewell'`: the firefly is perched on the
  lantern only while the opening plays, otherwise (`?play`, a skip) `leave(…, true)` = gone at once; phases `leaving`
  (`FIREFLY.LEAVE`, fades) and `gone` (no light, no flash, `snapTo` ignored); test API `firefly.fade`. The dawn starts on
  the ground (cols 0–8 of level5.json solid, no `boat` place): entrance `exit-hilltop.png` (tools/exit.mjs `hilltop`, on
  the floor, no `at`), opening `dawn-home` (sniff + `smellHome`, no boat; `jetty-home` is gone). Tests in
  `levelscenes.spec`, `levels.spec`, `cutscene.test`, `firefly.test`.
  The owl's attack (step 4): Tiled rectangles `owl-sky` (`LEVEL.OWL_SKY_TYPE`; on the map: cols 55–65 the clearing, 66–72
  the wall, 115–125 the steps, 127–137 the ridge) → `src/entities/OwlStrike.ts` (greybox; not in `enemies`, no claw) over `OwlStrike` in
  `src/core/owlStrike.ts` (pure: away → circling → warning → locked → swooping → leaving → resting; `aimPoint()` leads the
  cat by `leadS` = LOCK + SWOOP/2 on the surface there (climbing: along the vine); `swoopAt()` a parabola from behind,
  lowest at the target halfway; `sweptHits()` samples the way since the last step), tuning `OWL_STRIKE`.
  `Game.updateOwlStrike()`: active = cat in a zone, in control, not in a scene; a hit = `killPlayer('owl')`; any meow =
  `scare()` (warning / locked only); `respawnPlayer()` → `reset()` (away `RESPAWN_MS`). Events `owl:warn` (sfx hoot) |
  `lock` | `strike` | `miss` | `scare` (`owl:swoop` is level 1's owl). Test API `owlStrike`, `setOwlSky(zones)` (specs put
  their own zone over the flat foot, cols 8–29 row 61); landmarks `OWL_SKY`. Hill specs that stand in a zone longer
  than `PAUSE_MS` get attacked: keep test spots out of them. `tests/unit/owlStrike.test.ts`, `tests/e2e/owlstrike.spec.ts`.
  Cover (step 5): at the lock `StrikeInput.clear(from, to)` (Game: `lineClear()` over colliding ground tiles + Tiled
  `cover` rectangles = `Game.covers`, spruces at `DEPTH.FOREGROUND` since step 8) checks the straight line from the swoop's
  start (behind and above) to the target; blocked = `leaving` with `gaveUp`, event `owl:give-up` (sfx screech). On the map
  (step 10): four covers (two at the foot outside the owl's zones, cols 57–63 in the clearing, 119–125 on the steps), the
  overhang over the wall's second ledge (`owlstrike.spec` stands at col 71.5 row 33). The edge arrow:
  `comingFrom` (swoop start while warning / locked, the owl while swooping) → `edgeArrow()` (view px, `ARROW_INSET_PX`),
  a screen-fixed triangle; on the top edge it stands `ARROW_INSET_TOP_PX` down, under the HUD row (step 11; `owlstrike.spec`
  checks it stays clear of the touch buttons). Test API `owlStrike.gaveUp`, `arrow`, `covers`; landmarks `COVERS`. `owlstrike.spec` has a
  `patrol()` bot over the foot (turns at every lock / meows at every warning).
  Look and sound (step 6): the boss's side owl sheet (tools/dawn.mjs) has two more frames at its end, `swoop` (9) and `far`
  (10); `strikeLook()` (pure) picks frame / scale (`LOOK.FAR` 1 behind the terrain → `LOOK.NEAR` 2 in front after the lock) /
  alpha by phase; the swoop tilts along its path (`TILT_MAX`); the edge arrow = `ASSETS.OWL_EYES` + a pointer. Sounds: `owl:warn`
  → hoot, `owl:give-up` → screech, `owl:strike` → `whoosh` via `playNear` at its `target`. Test API `owlStrike.art`.
  Wind (step 7): Tiled rectangles `wind` (`LEVEL.WIND_TYPE`; props `dir` 'left' | 'right', `power` px/s, `offset` ms) →
  `src/entities/Wind.ts` (`WindZone`: streak and leaf particles in the part in view, more as the warning grows) over `Gust`
  in `src/core/wind.ts` (pure: calm → warning → gust → fading, time carried over; `windPush()`: × `AIR_MULT` in the air, 0
  while climbing), tuning `WIND`. `Game.updateWinds()` sets `Player.wind` (px/s) from the zone the cat's centre is in (0 in
  a scene, dying, completed, on the way home); `Player.blow()` moves the body directly once per physics step (WORLD_STEP,
  after the colliders: no momentum) unless `Game.windWall()` finds a colliding tile or the level's edge there. Events
  `wind:warn` (sfx breeze) | `wind:gust` (sfx gust), at the zone's point nearest the view's centre. Test API `winds`,
  `player.wind`, `setWinds(zones)` (specs put their own zone over the foot, cols 8–29; a zone with `offsetMs` just under
  `CALM_MS` warns at once); landmarks `WINDS`. The ridge has shallow gaps (floor row 16) at cols 131–133 and 138–139 under the zone
  (cols 128–144, blowing left). `tests/unit/wind.test.ts`, `tests/e2e/wind.spec.ts`.
  Look and sound (step 8): tiles `hill` / `crumble-hill` (tools/tiles.mjs: layered rock under turf, reddish scree),
  `HILL_PARALLAX` (tools/parallax.mjs `hill-sky` night over ridges, `hill-sky-dawn` fading in by height, its top = the dawn's
  sky colour; `hill-far` valley + river + mist, `hill-mid` pine slopes, `hill-near` rocks and heather; drawn in first light,
  `tint` darker at the foot → `tintTo`; screen-tall, no fills), music `AUDIO.HILL_MUSIC`. Props from `node tools/hill.mjs`
  (→ `public/assets/own/hill/`, `HILL`): Tiled points `prop` (`LEVEL.PROP_TYPE`, name = art in `HILL.PROPS`, bool `front`)
  → `placeProp()` in `src/entities/Props.ts`; each `cover` gets a spruce (`Cover`, art for a 7 × 3-tile zone standing on
  its bottom, see-through while the cat's centre is inside). The dry tree (`dead-tree`) on the ridge at col 143 is where the
  owl lands in step 9. Test API `props`, `coverArt`; landmarks `PROPS`; `tests/e2e/hilllook.spec.ts`.
  The story (step 9): story scene `hill` before it (`StorySceneDef.lift` raises the backdrop's layers, `Parallax.lift()`:
  a tall level's land sits low). Waiting birds: Tiled `bird` with bool `waits` + string `next` (`BIRD_PROP.WAIT`, pure
  `BirdWait` / `flightMs()` in birdFlight.ts): it chirps once the cat is near and flies to the `next` bird's perch, which is
  there only from then on (`PerchBird.next`; a bird named as a `next` starts away); bool `down` = `LEAVE_DOWN`. The
  hilltop scene `hill-top` (Tiled `scene` cols 140–141, `landing`; place `summit`): the owl (`src/entities/HilltopOwl.ts`,
  `BirdFlight` with `HILL.OWL`, Tiled point `owl-perch` = `LEVEL.OWL_PERCH_TYPE` on the dry tree, now col 143; cues
  `owl-land` / `owl-hoot` (`owl:hoot`) / `owl-off`; faces the cat while perched), line `owlNotOver`, cue `smoke`
  (`src/entities/ChimneySmoke.ts`, Tiled point `smoke` = `LEVEL.SMOKE_TYPE`, `HILL.SMOKE`: particles with the scroll
  factor of `hill-far`, depth just over it, the point is where it shows with the camera at the right end), line
  `chimneySmoke`, the bird `hill-top` in / chirp / off (down), walk into the goal (the level ends). The ridge drops
  to row 16 at cols 148–149. Test API `hilltopOwl`, `smoke`, `birds[].wait`; landmarks `BIRDS`, `OWL_PERCH`, `SMOKE`;
  `tests/e2e/hilltop.spec.ts`. Hill specs that walk near a waiting bird see it fly off. Hill specs that teleport up and read
  the owl's circling height wait for the camera first (the owl circles near the view's top).
- The bear's run (M13, ADR 0019): `ChaseLevelDef` (`kind: 'chase'`, route in `CHASE_ROUTES`, `src/levels/bear.json`),
  played in `src/scenes/Chase.ts` (`levelScene()` → 'Chase'); positions `x` across / `z` along as on the river, it reuses
  `steer()`, `keepOnRiver()` and `Hop`; tuning `CHASE`; pure logic `src/core/chase.ts`; events `chase:jump` / `chase:land`;
  test API `chase` (null elsewhere; `camDist`, `bands`), `teleport(x, z)`. View (step 2): `chaseProject()` = the river's
  `project()` with z mirrored (the eye is in front of the cat looking back; behind = up toward the vanishing point, ahead
  = down), `CHASE.VIEW`, the eye's distance derived from `REACTION_S` (`camDistFor()`); a greybox until step 5. No meow there: `levelHasMeow()` hides the HUD bar (`hud.meowShown`), Touch mode 'run' (the cross sideways,
  jump, pause). The bear (step 3): `BearChase` in `src/core/bear.ts` (pure; `gap` behind the cat, a stumble slows the cat
  and closes it, the cat draws away at `RECOVER_PX_S`, a second stumble while `close` = `caught`; lunges are looks only),
  tuning `CHASE.BEAR`; a catch = shrink if big, else a life and a respawn at `lastCheckpoint()` with the bear
  `RESPAWN_GAP_PX` back, invulnerable. Events `chase:stumble|caught|checkpoint`, `bear:roar`; test API `chase.bear`,
  `stumble()` (a stumble without an obstacle; specs needing two stumbles for a catch wait for `bear.gap === GAP_PX`).
  Obstacles (step 4): route things `boulder` (taller than a jump: a crash), `pebbles` / `root` (width; a stumble once
  each unless jumped), `crack` (across: jump or fall, a life even when big or blinking), `stalactite` (`StalactiteLife`
  from level 2; shakes `dropTrigger` px ahead of the cat, derived so it lands as a full-speed cat arrives; its shadow
  grows). Pure checks in chase.ts (`chaseObstacle()`, `hits()`, `overCrack()`, `under()`, `fallTimeS()`); tuning
  `CHASE.OBSTACLE|CRACK|STALACTITE`; every hurt goes through `Chase.hurt(cause)` (`HURT_MS`, `hurtCause`). Events
  `chase:crash|fall|stalactite`. Test API `chase.hurt`, `chase.things` (`phase`, `tripped`), `setChaseThings()`: specs
  put their own things in the run, so they do not follow the level design (`bear.json` is the real level since step 11).
  Look (step 5): art from `node tools/chase.mjs` (→ `public/assets/own/chase/`, `CHASE.ART`: cat / bear from the front with
  `frames`, boulder, pebbles and root as `TileSprite`s, crystal dim/lit; yarn and stalactite reuse `ASSETS.YARN` /
  `ASSETS.STALACTITE`). The tunnel stays Graphics (`CHASE.LOOK`, depth -Infinity: bands, specks, cracks, shadows, crystal
  light pools); sprites go through `Chase.place()` (`pixelScale()`, depth = z, fog tint). Wall crystals come from
  `wallCrystal()` into a pool; checkpoints = two crystals that light up; moonlight `moonLight()` + `mix()` over the last
  quarter. `thingArt` is rebuilt by `setThings()`. Test API `chase.art`; art changes show on the next frame, so specs
  wait for them (`waitForFunction`). Sound (step 6): `AUDIO.CHASE_MUSIC` (`chase` loop), sfx `paws` / `roar` /
  `stumble` / `bonk`; event `bear:step` every `CHASE.SOUND.STEP_EVERY_PX`; paws and roar × `bearLoudness()` (src/core/bear.ts).
  The den (step 8): `ChaseLevelDef.opening` `bear-den` (`new` / `next`) plays through the same `Cutscene` as the platform
  levels, with a `move` step (`moveAt`, `moveEnd()`: x / z over `ms`; Game just waits on it); `Chase.startOpening()` /
  `playOpening()` / `endOpening()`; tuning `CHASE.DEN` (poses `chase-sneak` / `chase-back` = frames of `CHASE.ART.CAT`, cues
  `pebble` / `bear-wake` / `bear-roar`; the bear's den frames `sleep` / `awake`); the eye looks from `max(DEN.EYE_Z, cat.z)`
  meanwhile (`eyeZ`), so the run's view takes over without a jump. Music silent until the roar; speaker `bear`
  (`portrait-bear`, voice `voice-bear-1..3`), `bear:snore`. Touch `mode` 'scene' there too. Test API `cutscene` / `zzz` read
  `Chase` as well, `chase.den`. Specs that start the run from the title or the cave's results call `skipStory()` (it
  skips the den).
  The living cave (step 9): `src/core/cave.ts` (pure, hashed slots: `wallBulge()` / `wallAt()` leaning walls, `caveDecor()`
  stalagmite / column / drips / rubble by the walls, `crystalShare()` stretches + `crystalLook()` colours, `puddle()`,
  `drop()`, `batRoost()` + `CaveBat` (takes off as the cat passes under it, flies toward the eye), `flockAt()` + `BatFlock`
  (up the tunnel)); tuning `CHASE.CAVE`; art `CHASE.ART.STALAGMITE|COLUMN|DRIPS|RUBBLE|BAT`, crystal `frames.hues`. Chase
  keeps pools (`decor`, `batSprites`), `caveBats` by slot (made only ahead of the cat while running, cleared in
  `freshLife()`), `denBats` (startled by the roar cue, dropped on a skip), `flocks`; the vignette (canvas
  `chase-vignette`, depth `VIGNETTE.DEPTH`) is over every sprite, so Chase gives `DialogueBox` a depth above it (new optional
  constructor argument). Events `cave:bats` (`count` > 1 = sfx `flutter`, else `bat`), `cave:drip`. Test API `chase.cave`.
  The end (step 10): `ChaseFinale` in `src/core/finale.ts` (pure; `route.length` = the chasm's near edge, then `chasmTo`,
  `mouthZ`; phases run → approach → leap → escape → done). From `approachFrom` (one hop before the edge, `ending(z)`)
  nothing hurts or trips the cat and it runs at full speed; a jump that would land in the chasm waits until
  `earliestLeap`, on the floor `TAKEOFF_PX` before the edge it jumps by itself (`leap` 'own' / 'auto'). `eyeZ` =
  `min(cat.z, finale.eyeStop)` (the end is seen from outside the mouth); the bear is drawn at `bearAt()` and roars once at
  `bearStop`; `finale.done` (`HOLD_MS` after the cat is `OUT_PX` past the mouth) completes the level, so a spec that
  teleports to `length - 10` waits ~2 s for the results. `Chase.drawEnd()` draws the chasm, the cliff with the arch and
  the ground outside (`CHASE.FINALE.LOOK`). Event `chase:escape`. Test API `chase.finale`; `tests/unit/finale.test.ts`,
  `tests/e2e/finale.spec.ts`.
  The level (step 11): `node tools/bear-route.mjs` writes `src/levels/bear.json` (24000 u = 30122 px since step 12, checkpoints at u 6000 / 12000 /
  18000: boulders → pebbles and roots → cracks (yarn at 12850) → stalactites, then everything; the last 700 px clear).
  Route thing `feather` (`value`, optional `h`: `CHASE.FEATHER.HIGH_PX` = only reached in a jump), `featherReach()`,
  `Chase.collected` (kept through catches), `countFeathers()` sets the totals (also after `setChaseThings`); 63 feathers
  = 80 points. `route.spec.ts` "level 3" runs it section by section with `__bot.run(toZ)` (lane choice like `sail()`, no
  lane through a boulder close ahead, stops where it would stop given its speed, jumps ~50 px before what lies across its
  lane); keep every section runnable by it.
  Deeper and faster (step 12): `ChaseRoute.descent` { slide, collapse } (in bear.json) + `CHASE.DESCENT`; pure
  `src/core/descent.ts`: `speedAt(z)` (200 → chute up to PEAK 380 → MID 250; from the cave-in → FAST 300), `floorAt(z)`
  (the chute drops DROP_PX, then a gentle SLOPE until the cave-in), `headroomAt(z)` (the ceiling stays up over the chute,
  so the view never ends up above it), `travelS()`, `rocksOf()` / `rockFall()` (the cave-in's rocks: looks only).
  Chase: `speed` (cat movement; the bear's gap still uses `CHASE.SPEED`, so a stumble costs the same), `project()` adds
  `floorAt(z) - camLevel` (the view follows the floor with a lag), `view.camDist` eases toward `camDistFor(min(speed, FAST))`,
  `dropTriggerAt(z)` per stalactite, the finale's hop from `speedAt(length)`; no jumping on the chute; `descend()` emits
  `chase:slide` / `chase:slide-end` / `chase:collapse` (+ `bear:roar`) / `chase:rockfall` as the cat passes each place
  (`lastZ`), all snapped in `freshLife()` (respawn / teleport). Shakes there move the view (`shakeView()`), not the camera
  (a strong camera shake shows the screen's edge). Art: cat / bear `slide` frames, `CHASE.ART.ROCK`; sfx `chute`, `cave-in`,
  `rockfall`. bear-route.mjs authors in "u" (px at 200 px/s) and maps through a copy of the profile (`zOf()`), so the
  gaps stay the same in time (30122 px, ~2 min; a unit test checks the checkpoints come every 30 s). Test API `chase.speed`,
  `floor`, `camLevel`, `descent`; the bot scales its distances by `speed / 200`. `tests/unit/descent.test.ts`,
  `tests/e2e/descent.spec.ts`.
  `tests/unit/chase.test.ts`, `tests/unit/bear.test.ts`, `tests/unit/cave.test.ts`, `tests/e2e/chase.spec.ts`, `tests/e2e/den.spec.ts`,
  `tests/e2e/cave.spec.ts`.
- Story (M12, ADR 0018): every level start from the title or the results goes through `startLevel(scene, level, entry)`
  (`src/scenes/Story.ts`); `storyBefore()` (`src/core/story.ts`, pure) puts the `Story` scene first for 'new' / 'next'
  when `STORY.SCENES` has one before that level (texts `texts().story[id]`), never for 'replay' / 'retry' / `?play`.
  `StoryPlayer` types the sentences out (Enter / tap = whole sentence or next, Esc = skip). Test API `story`. The animated shot (step 3): one `BeatDef` per
  sentence in `STORY_SHOTS[id]` (set from `STORY_SETS`, keyframed actors cat/bird/feather, `dark`, `cues` → events),
  drawn by `Story` from `shotAt()` / `actorAt()` / `cuesBetween()`; a sentence lasts at least its beat (`minMs`). zZz over a
  sleeper: `src/systems/Snore.ts` (`SNORE`). Test API `story.shot`. On a touch screen (step 11) a tap = Enter and
  "Preskočiť" (`skipButton()` in tap.ts, `TAP.SKIP`, text `skip`) = Esc: top-right in `Story` (`taps.Story.skip`); in a
  level scene the `Touch` scene drops the cross for that button under the dialogue box (`touch.mode` 'scene',
  `taps.Touch.skip`), only taps begun during the scene count. `language.spec.ts` checks every sentence and line fits. Specs that
  are not about the story call `skipStory(page)` (`tests/e2e/flow.ts`) after starting a level from a screen.
  The epilogue (step 10): `STORY.EPILOGUE` (`StorySceneDef`, before no level) — after the cottage door shuts, Game starts
  `Story` with `{ story: 'epilogue' }`, which leads into `Ending` (set `homecoming`: the cottage + `bowl`, `HOME.BOWL`;
  the cat `cat-eat`, the bird lands on the windowsill). Specs that reach the Ending call `skipEpilogue(page)`.
- Little scenes inside a level (M12 step 4): `Cutscene` in `src/core/cutscene.ts` (pure; steps `CutStep`: wait, pose, face,
  walk, jump, say, camera, cue) returns the cat's keys and the step just started; `Game.startCutscene(id)` /
  `playCutscene()` / `endCutscene()` do each step's side effect (`Player.pose` = an animation instead of its own,
  `CameraRig.look()` / `release()`, `cutscene:cue`, the `DialogueBox` in `src/systems/`). Meanwhile `killPlayer` does
  nothing, `state.timeMs` stands still and the Hud fades out (`state.inCutscene`); Enter hurries a line, Esc / P skips
  (`endOf()` = where the cat ends up; the cues left come with `skipped: true`). Scripts: `CUTSCENES`; lines
  `texts().dialogue`. Dialogue box (`DIALOGUE`): top of the screen (the cat stands near the bottom), the speaker's portrait
  left (`SPEAKERS`: portrait sheet, first frame per mood, mouth open = +1; no name plate), 24px text typing at the story's
  pace, the voice babbling (`dialogue:voice` every `VOICE_EVERY` letters → a random syllable of the speaker's voice).
  Portraits are drawn from shapes in `tools/sprites.mjs` (`catPortrait()`). Started by
  `PlatformLevelDef.opening` (`on`: the entries; `?play` passes `skipOpening`) and Tiled rectangles `scene` (property
  `script`, once a level). Level 1's opening (step 5) `forest-wake` (new game only): the cat asleep in the thicket
  (`PlatformLevelDef.thicket`, drawn on every start), zZz from `Snore` while `player.pose` is `ANIM.CAT_SLEEP` (test API
  `zzz`), wake (`cat-wake`), look round, stretch (`cat-stretch`), the `wake` line. `skipStory()` in flow.ts also
  skips a level opening (`skipOpening()`); `tests/e2e/opening.spec.ts` plays it. Level 1's ending (step 6) `owl-chase`:
  a Tiled `scene` just past the clearing's pit (cols 333–335, rows 13–14) with the bool property `landing`
  (`CUTSCENE.LANDING_PROPERTY`: starts only once the cat stands in it, so the thud of the jump wakes the owl), the owl's line
  `owlPrey` (speaker `owl` in `SPEAKERS`: `portrait-owl` from `owlPortrait()`, voice `voice-owl-1..3`), and a Tiled point `owl`
  → `src/entities/PerchOwl.ts` (its tree `ASSETS.OWL_TREE`, the boss sprite's `sleep` frame, its own `Snore`) over
  `OwlChase` (`src/core/owlChase.ts`, pure: asleep → waking → hooting → awake → diving → braking → leaving → gone), moved by
  the cues `owl-wake` / `owl-dive` (a skipped cue = gone); events `owl:wake` / `owl:swoop`; test API `perchOwl`;
  `tests/e2e/owlchase.spec.ts`. A walk step may go to a named place (`x: 'goal'`, `resolvePlaces()`) and dash (`run` →
  `Player.sprint`). The goal does not count during a scene; it does on the next step after. Level 1's `exit` is the rock with
  the hole (`exit-hole`, `at: 'mapEnd'`, `front`: in front of the cat, no fireflies), drawn over the old tile cave. Test API `cutscene` (`line`), `cutsceneLog`, `hud.shown`, `playCutscene(id, steps?)`; `tests/e2e/cutscene.spec.ts`.
  Level 2's opening (step 7) `cave-slide` (`on: ['new', 'next']`): a `slide` step (`Cutscene.slideAt` = 0..1 down the rock, t²;
  Game puts the cat on it with `Player.slideTo()` — gravity off, sprite tilted, `cat-slide` — and lets it fly off the lip with
  `endSlide()`; the step lasts until it lands) along `PlatformLevelDef.slide` (top/lip in px of the `entrance` image
  `cave-slide`, tools/exit.mjs `SLIDE`), then the `shake` cue + `cat-shake` and two lines. Events `slide:start`, `slide:dust`;
  test API `player.sliding`; `tests/e2e/slide.spec.ts`. The level's spawn (col 10) is where the cat lands.
  Seeds for levels 3–5 (step 9; no story scene before level 5, and level 3's opening has no line: the scene before it speaks):
  openings `dusk-arrive` (level 3: a `place` step puts the cat in the cave mouth, cue
  `emerge` fades it in, cue `glint` sparkles the Tiled `glint` points → `story:glint`) and `dawn-home` (the dawn: `sniff` cue +
  `cat-sniff`; from the boat as `jetty-home` until M15 step 3), both `['new', 'next']`; the dusk forest's Tiled `scene` `bird-woods` (col 310; `boat-bird` until M14). Named places:
  `goal`, `spawn` (`CUTSCENE.PLACE`) and Tiled `place` points by name. The blue bird in a level: Tiled point `bird` (name =
  id; bools `arrives`, `opening`) → `src/entities/PerchBird.ts` over `BirdFlight` (`src/core/birdFlight.ts`), cues
  `<id>:in|chirp|off` (`BIRD_PROP`). A scene whose last step walks / jumps into the goal ends with the level
  (`Cutscene.finishing`); a skip that ends in the goal completes it too. Speaker `bird`; the cat's moods `chatter`, `happy`
  and `SpeakerDef.moodVoice` (`dialogue:voice` carries the mood). Test API `birds`, `cutsceneLog.glints`;
  `tests/e2e/levelscenes.spec.ts`.
- Levels are data (M4): `LEVELS` in constants (map key, ground tiles, crumble strip, parallax layers, sky colour, name),
  maps imported in `src/levels/index.ts`. `Game.init({ level })` (1-based, clamped by `levelNumber()`), `state.level`
  carries it; results and game over restart `state.level`. Platform textures are baked per level in `Game.create`
  (`platformTexturePrefix(map)`, `crumbleTexturePrefix(map)`). The test API's `level` is the map size; the number is
  `levelNumber`. Specs use `landmarks(n)` from `tests/e2e/landmarks.ts` (the old named exports are level 1).
- Death is not instant: `Game.killPlayer()` → `Player.die()` (body off, controls off, hurt frame), the camera holds
  (`CameraRig.hold()`), Effects hops/spins/fades the sprite; after `DEATH.ANIM_MS` `Game.respawnPlayer()` puts the
  cat at the checkpoint, invulnerable for `DEATH.INVULNERABLE_MS` (blinks; a pit still kills) and with
  `awaitingRelease` (held arrows ignored until let go). `deaths` counts at the hit, the respawn comes later: specs
  that check the respawn wait for `!player.dying`.
- Lives: `state.lives` (start 3, up to 9: `LIVES` in constants); `state.loseLife()` counts the death and takes a life, and
  `Game` emits `lives:change` for the HUD (one cat head per life, top right; a lost one pops and fades). At 0, after the death animation, `Game`
  starts the `GameOver` scene (Enter/R = level from scratch with 3 lives, Esc = title); it stops the music
  (`music.stop()`) so the jingle plays alone, and the next `music.start()` brings the loop back. The results show
  "Životy n" instead of deaths.
- Moving between levels: `Game.init({ level, entry })` calls `state.enter(entry)` — 'new' (title, final screen, `?play`:
  3 lives, no points), 'next' (results Enter: lives kept, the level's points added to `state.runPoints`), 'replay'
  (results R: lives and run points as the level started, `state.levelStart`), 'retry' (game over: 3 lives, earlier
  levels' points kept). `state.reset()` in `Game.create` clears only per-level fields. The HUD and extra lives use
  `state.totalPoints` (run + level). R is a confirm key too, so the results check `replayPressed` first; virtual key
  `replay` in specs. After the last level the results are the final screen (`finalScreen` in the test API).
- Saved progress: `src/core/progress.ts` (pure, store injected; `browserStore()` returns null when localStorage is
  blocked) keeps the highest unlocked level under `PROGRESS.STORAGE_KEY`; `Game.completeLevel` unlocks the next one.
  The title starts the highest unlocked level; ←/→ (`leftPressed`/`rightPressed` edges in `Input`) choose among the
  unlocked ones. Each Playwright test has a fresh context (empty storage), but a spec that finishes level 1 and then goes
  through the title must pick level 1 again (press left) — the title continues at level 2. Each death plays a hurt cat (hiss + sad meow, `sfx/die`).
- Feathers are the collectible ("coin" in code: `Coin`, `state.coins`, `coin:collect`). Tiled points of type
  `feather` with an int property `value` (1 blue, 5 silver, 10 gold; `FEATHERS` in constants). `state.collect(value)`
  adds `points`; every `COIN.LIFE_EVERY` (50) points give a lost life back (`life:gain`). The HUD shows points,
  the results "Pierka: points/pointsTotal".
- Yarn ball (Tiled point `yarn`, `src/entities/Yarn.ts`): `Player.grow()` makes the cat `big` (sprite × `POWER.BIG_SCALE`,
  hitbox unchanged). `Game.killPlayer()` turns a non-pit hit on a big cat into `Player.shrink()` (no life lost,
  invulnerable `POWER.HURT_INVULNERABLE_MS`, `player:shrink`); a pit always kills; a respawn starts small. Effects
  scale around `player.baseScale` (squash/stretch, the grow/shrink flicker), so they never reset a big cat to 1.
- Pause: `Game` launches the `Pause` overlay and pauses itself (physics, timers, tweens, anims and particles
  freeze; the camera follow still runs in `preRender`). Any scene that opens on a key press calls
  `Input.reset()` so a still-held key is not read as a new press; `Game` does the same on `RESUME`.
  `getState()` keeps reading the level while it is paused (`paused: true`, `scene: 'Pause'`). The pause also
  pauses `Hud` (its tweens, e.g. the meow refill bar, run on the Hud clock).
  The pause menu (2026-12-12): every level scene launches `Pause` with `{ level: sceneKey }` (`Pause.init` drops the data
  after use); `PauseMenu` in `src/core/menu.ts` (pure; `PAUSE_ITEMS` resume · controls · settings · quit; Esc/P resume
  from the menu and go back from a screen, Q quits from any screen, M mutes). Controls = the rows of the level's kind
  (`Pause.kind` platform | boat | run): a platform level shows `TITLE.TEXT.CONTROLS` without the row tagged `boat`, the
  boat / the bear's run show `PAUSE.TEXT.CONTROLS_BOAT|RUN` (+ `_TOUCH`) plus the title's rows tagged `common`. Settings
  = `SettingsMenu(PAUSE_SETTINGS_ROWS)` (music · sfx · touch · back; no clearing, no language yet — backlog); a change
  applies at once (`setVolume()` → `music.refresh()`, still ducked) and is saved; a touch mode switch restarts the pause on
  that row (`settingsRow`). The screens are drawn by `src/systems/MenuScreens.ts` (`createScreen()`, `ControlsPanel`,
  `SettingsPanel`), shared with the Title; the pause's panel is `PAUSE.SCREEN` ("back" left of the touch pause button).
  On a touch screen the items are `tapButton`s (keys: texts with the blinking pointer plus click zones); taps by name in
  `taps.Pause` (`resume`, `controls`, `settings`, `quit`, `settings-<row>`, `bar-music`, `back-<heading>` …). Menu sounds
  come from the paused level's `SoundEffects` (Pause makes none). Test API `pause` ({ screen, item, settingsRow, kind,
  screenLines }); `paused` covers Chase too. `tests/e2e/pausemenu.spec.ts`, `tests/unit/menu.test.ts`.
- Meow (X): `Player` owns a `Cooldown` and emits `player:meow` with a `MeowWave` (head position, `dir`, `range`,
  `halfHeight`, `behind`); enemies decide with `inMeowRange()` from `src/core/meow.ts` (pure, unit-tested).
  Effects draw the wave arcs, Audio plays the meow, Hud shows readiness. Tuning: `MEOW` in constants.
- Claw (C): `Player` owns a `clawCooldown` and emits `player:claw` with a `ClawSwipe` (hitbox centre, `dir`, `reach` — longer
  by `CLAW.BIG_EXTRA_REACH_PX` while big,
  `behind`, `halfHeight`); `Game.onClaw` uses `clawHits()` / `clawOutcome()` from `src/core/claw.ts` (pure, unit-tested):
  a crow or a scared hedgehog gets `Enemy.flee(dir)` (`gone`: body off, no update or sprite sync, a tween runs it off and
  fades it, `enemy:flee`); an unscared hedgehog (`spiky`) pricks the cat (`killPlayer('enemy')`). A fled enemy stays
  gone through deaths and is back only when the level restarts. Tuning: `CLAW`, `FLEE`, `JUICE.CLAW`.
- Enemies (`src/entities/Enemy.ts`): invisible hitbox + sprite like the Player; the base owns the fright (`Scare`
  in `src/core/meow.ts`: frozen, shaking, harmless for `ENEMY.SCARE_MS`, recovers only once the cat is off it).
  `Game` routes `player:meow` to every enemy in reach and kills the cat on touching a `harmful` one. A hedgehog
  is a Tiled rectangle of type `hedgehog`: its width is the patrol range, its bottom edge the ground. A crow
  (type `crow`) flies its rectangle back and forth (wider than tall) or up and down, eased by `pingPong()`
  (`src/core/path.ts`), with no gravity (`body.moves = false`, positioned directly). Enemies keep patrolling
  after the cat dies; they reset only with the level. Level specs place the cat away from patrols.
- Snake (`src/entities/Snake.ts`, Tiled rectangle of type `snake` = patrol range on the ground): `fearless` (a meow
  does nothing), not `spiky` (the claw always drives it away). Its poison cycle is `Venom` in `src/core/venom.ts` (pure,
  unit-tested): calm (slithers) → warn (stops, hood up, `snake:warn`) → spray (`snake:spray`, a cloud `inCloud()` of
  `SNAKE.CLOUD_RADIUS_PX`). `Game.update` kills the cat with cause `poison` when any `Enemy.poisons(playerBounds)`.
  Audio plays its hiss/spray only when it is near the camera (`playNear`; Effects skips them too, via `nearView()` in `src/systems/view.ts`). Snakes come last in `enemies` (after crows);
  the test API adds `phase` and `cloud` (null for other enemies); specs use `snakeIndex()` from landmarks.
- Bat (`src/entities/Bat.ts`, Tiled point `bat` = where its feet grip; it draws its own branch stub): `BatFlight` in
  `src/core/bat.ts` (pure: hanging → waking → swooping → resting, `offset` = arc from the roost), positioned directly like
  the crow. `Enemy.whileScared()` (a hook, frozen by default) flutters it back to the roost. Bats come after the snakes in
  `enemies` (`batIndex()` in landmarks); the test API's `phase` covers bats too. Event `bat:swoop` (Audio near the camera).
  Since 2026-12-12 a bat leads a moving cat (`BAT.LEAD`: it reads the cat's speed every update and aims where the cat
  would be at the strike, within `MAX_REACH_X`), so a cat that keeps running is hit; braking or turning at the squeak, or a
  meow, gets it past. It hears a meow all around (`Enemy.hearsAround` → `inMeowCircle()` in meow.ts: it comes from straight
  above, often a little behind the head). The route bot (`runRight` with `meow`) meows at a bat swooping close, waits short
  of a sleeping bat while the meow recharges and stops for a waking one, backing away from a hedgehog walking up meanwhile.
- Moving platforms (`src/entities/MovingPlatform.ts`): Tiled rectangle of type `platform` = path (wider than tall =
  sideways), int property `tiles` = width; textures are baked from the tileset in Preload. An invisible immovable
  body moved by velocity (steered along `pingPong()`), so Arcade carries a rider sideways via `friction.x`, plus a
  tile image drawn at whole pixels. Gotchas (all found the hard way):
  - Arcade runs fixed 60 Hz steps, and on 120/144 Hz screens many frames run none. Anything that moves bodies or
    tracks contact works per physics step (`WORLD_STEP`, emitted after the colliders), never per frame: the
    platform sets its velocity there, and `Player` keeps "standing on a platform" from step to step.
  - Standing on another body sets no `blocked.down`, and overlaps with zones also set `touching`, so the platform
    collider calls `Player.standOnPlatform()`; it copies the platform's vertical speed (no drop each step on the
    way down, no fling at the top, no bounce on landing).
  - A rider's sprite snaps to the platform's drawn pixel grid, using `body.x` — `body.center` lags a step behind a
    friction carry — or cat and platform shimmer 1 px against each other.
  - To see frame-rate problems locally, launch Chromium with `--disable-gpu-vsync --disable-frame-rate-limit`.- Climbing (`src/core/climb.ts`, pure, unit-tested; `src/entities/Climbable.ts` draws them): Tiled rectangles of type
  `trunk` (bottom edge = ground) and `vine` (hangs from its top edge). `Game` passes them to `player.climbables`;
  `Player` grabs with `zoneAt()` + `wantsGrab()` (up, or for a trunk a jump against it), then `climbingOn` is set and the
  body's gravity is off (`setAllowGravity(false)`, back on in `letGo()`, `die()`, `respawn()`, `teleport()`).
  Input: the `up` action (↑/W) is separate from `jump` (space/Z) but still counts in `jumpPressed`; next to a climbable
  only `jumpButtonPressed` jumps; off a climbable it kicks to the side held, with no side the way the cat faces
  (2026-12-12 playtest; down + jump just lets go). Events `player:grab`, `player:climb-step`, `player:let-go` (`how`: jump/top/drop/
  ground/end); the test API has `player.climbing`, `climbables` and a `climb` log. Tuning: `CLIMB`, `JUICE.CLIMB`.
- Stalactites (`src/entities/Stalactite.ts`, Tiled point `stalactite` = where it hangs, top centre): phases in
  `StalactiteLife` (`src/core/stalactite.ts`, pure: hanging → shaking → falling → shattered), set off by `catUnder()`.
  No physics body: `Game` finds the fall distance (first colliding tile below, or out of the level over a pit), calls
  `update()` every frame and kills the cat (`'stalactite'`) when `hurts()`; respawn resets them. Events
  `stalactite:shake|fall|shatter`; Audio/Effects only near the camera. Tuning: `STALACTITE`, `JUICE.STALACTITE`.
- Secret rooms (`src/entities/Secret.ts`, Tiled rectangle `secret` + string property `entrance` left/right): the ground
  tiles inside keep their look but lose collision (`tile.setCollision(false…, true)`), fade to `SECRET.REVEAL_ALPHA`
  while the cat is really inside (not just touching), and in a `tight` room (Tiled bool property, only level 2's) a zone at the entrance collides while the cat is big.
  Treasures (`src/entities/Treasure.ts`, Tiled point `treasure`, a golden fish) sit at `DEPTH.TREASURE` (behind the
  tilemap, so the fake rock hides them); `state.treasures`/`treasuresTotal` per level, ids `<map>:<n>` saved with
  `saveFound()` under `PROGRESS.TREASURES_KEY`. Events `secret:reveal`, `treasure:collect`; test API `treasures`, `secrets`.
- Crumbling platforms (`src/entities/CrumblePlatform.ts`, Tiled type `crumble`, width = tiles): the phases live in
  `Crumble` (`src/core/crumble.ts`, pure: solid → shaking → falling → gone → solid). The body never moves; only
  the image shakes, falls and fades, and the collider's process callback skips it once it is not `solid`. Standing
  goes through the same `Player.standOnPlatform()` (any `Rideable`). `Game` resets them all when the cat
  respawns. Their look is a strip of their own (`ASSETS.CRUMBLE_TILES`, from `tools/tiles.mjs`), never the ground tiles.
- The in-app browser pane throttles the page when hidden (game time stops); verify with
  headless Playwright screenshots instead.
- Every e2e test fails on console errors/warnings; Chromium "GL Driver Message" lines are ignored
  (headless GPU noise).
- On Windows, Playwright launches Chromium on the real GPU (`--use-angle=d3d11` in `playwright.config.ts`);
  software GL (SwiftShader) drops frames with 4 workers and the physics tests flake. Ad-hoc screenshot scripts
  should pass the same args (plus `--mute-audio`: all browsers in tests are muted). E2e runs with `workers: 2`: input is sampled per frame, so heavy parallel load
  stretches frames and the traversal/jump tests flake. `performance.spec.ts` (FPS > 55) has retries, because
  FPS also depends on whatever else the machine is running.
- Phaser gotcha: `scene.start(key)` without data keeps the data of the scene's last start; a one-off flag in scene data
  (e.g. Title's `settingsRow`) must be cleared in `init()` (`this.sys.settings.data = {}`).
- Phaser gotcha: inside `create()` of a freshly started scene `this.time.now` is stale; time UI delays
  by summing `delta` in `update()`.
- Feel/polish that can't be asserted is marked "verified by playtest" in the gameplan.

## Architecture rules (from the skill; details in `references/architecture.md`)

- Planned layout: `src/config` (constants, game config), `src/core` (typed event bus, run state
  with `reset()`), `src/scenes` (Boot → Preload → Title → Game + parallel Hud → LevelComplete),
  `src/entities` (Player, etc.), `src/systems` (input, etc.).
- **Events, not cross-references:** gameplay emits events (`player:jump`, `player:die`,
  `coin:collect` …); effects, audio, and HUD subscribe. Gameplay never calls the effects layer.
- **Frame-rate independent:** movement via Arcade bodies; timers use `delta` or the scene clock,
  never frame counts.
- **Restart-safe:** reset per-run state in `init()` (scene instances are reused) and remove
  listeners on `shutdown`; restarting a level 10× must behave identically.
- Order of work: core loop (greybox OK) → jump feel → look (parallax, tiles) → juice → verify.
- **Player = invisible hitbox + cat sprite.** `Player` is a 18×14 Arcade rectangle (all physics/tests use it);
  the cat `sprite` is repositioned on `POST_UPDATE` (after the physics step). Put animation and squash & stretch
  on the sprite, never on the hitbox.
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
- Level 2 `src/levels/level2.json` "Jaskyňa" (ADR 0010): 288 cols, `cave` tile style (sections A–G); 0–29 entrance (the slide rock at cols 0–10, spawn col 10, first stalactite), 30–61 hedgehog + stalactites + pit 52–55, 62–97 chasm 66–84 (platform row 13, limestone crumbles,
  ledge 85–88, snake 92–95). Tuned 2026-12-11 (`route.spec` "level 2", seven tests, one per section):
  C 98–137 the bats (40 columns put in at col 98): a block hanging from the ceiling to row 8 over cols 103–108 with one bat
  (roost col 105.5 row 9) over flat floor, then a low corridor (the ceiling down to row 8, cols 115–134) with a bat at 118.5,
  pit 121–122 (silver over it) and a pair at 126.5 / 129.5; a bat wakes only within `BAT.TRIGGER_BELOW` of its roost, so
  cave bats need a low ceiling.
  D 138–173 the stalactite hall (36 columns put in at col 138): stalactites at uneven gaps over the floor (141.5, 143.5,
  144.5, 147.5; ceiling down to row 9), then pit 151–166 crossed on a moving platform (`platforms[1]`, 4 tiles, row 13)
  under stalactites at 155.5 / 157.5 (a pair) / 162.5 (ceiling down to row 8): the platform carries the cat under them, so
  it dodges along the platform (the route bot runs to the end farthest from where one will land).
  E 174–220 the cave-in (a rock wall from the ceiling down to row 12 over cols 179–184 leaves a passage two tiles high,
  plugged at its mouth by a `boulder` (cols 179–180, Tiled string property `look` 'cave' = `BOULDER.CAVE_ART`,
  `tools/dawn.mjs` `boulder-cave`): three claws or no way on; three blue feathers behind it) and the roots (cliff 195–206
  only via the root at col 193, a secret room inside it at cols 201–206 rows 12–14 entered from the floor on its right, root
  over pit 211–216).
  F 221–258 snake, yarn 233.5, pit 236–239, stalactite corridor 244–256 (a pillar from its ceiling down to row 12 over cols
  253–254 with a second cave `boulder` under it, right past the stalactite at 252.5: let it fall first, then claw through).
  G 259–287 two hedgehogs side by side (262–265, 267–271), crumbles over pit 272–279, goal at 286–287
  inside the dark mouth deeper into the cave (M13 step 7, `exit-tunnel`: claw marks, a tuft of fur; `LevelDef.exit` →
  `src/entities/CaveExit.ts`: art from `tools/exit.mjs`, anchored at the goal's bottom-right, `fireflies: false`, so no
  particles; the moonlit `exit-arch` is no longer used; test API `exit`). The way out: the bird `cave-end` waits on the
  floor by the tunnel (col 284.5; int properties `leaveDx` / `leaveDy` = its own way off, `BIRD_PROP.LEAVE_DX_PROPERTY`),
  the Tiled `scene` `cave-bird` (col 281) walks the cat to the `place` `cave-bird`, the bird chirps and flies in, line
  `caveBird`, the cat walks into the goal. The opening's lines are `slideClose` / `slideBird`.
  Signs of the bear (world building, no line): Tiled points `prop` named in `CAVE_SIGNS.PROPS` (bones, claw marks on the
  wall, fur on a rock, branches; art `node tools/exit.mjs … bear-*`, loaded under `propKey()`, placed by `placeProp()` like
  the hill's) in section G, and a point `snore` (`LEVEL.SNORE_TYPE`, col 287.5 in the tunnel): `Game.updateSnore()` emits
  `bear:snore` { loudness } every `CAVE_SIGNS.SNORE.EVERY_MS` while the cat is within `FAR_PX`, louder nearer
  (`bearLoudness()`). Test API `caveSnore`; `levelscenes.spec`.
  Checkpoints at 61, 98, 138, 174, 221, 259 (none in the entrance; the only yarn ball is at col 233.5). In cave maps, floors use the block's top + middle rows and ceilings/overhangs the middle + bottom rows:
  the bottom row hangs stalactites (transparent below), so never put it at the bottom of a floor.
- Boat ride (M6, ADR 0012): `LevelDef = PlatformLevelDef | RiverLevelDef` (`kind`); `PLATFORM_LEVELS` are the Tiled
  ones, `levelScene(n)` ('Game' | 'River' | 'Chase') is what every level start uses (Title, results, game over, `?play`). Pause
  gets `{ level: sceneKey }` and resumes/stops that scene. `src/scenes/River.ts` draws the river every frame with
  Graphics from `project()` in `src/core/river.ts` (pure, unit-tested: `x` across, 0 = the middle; `z` along; `h` up;
  scale 1 at the boat); `steer()`, `keepOnRiver()`, `Hop`. Routes are JSON in `RIVER_ROUTES` (`src/levels/index.ts`,
  `level4.json`). Tuning `RIVER`. Test API: `river` (null outside the ride), `teleport(x, z)` moves the boat;
  `tests/e2e/river.spec.ts`. Level 4 is the last level, so the final screen follows it. Route `things`: rock / log (width)
  / buoy; `crashes()` + `obstacleBox()` (a hop clears only what is lower than the boat is high), `lastBuoy()` = checkpoint
  (`state.checkpoint.y` = its z). A crash (`cause: crash`) stops the boat for `RIVER.CRASH_MS`, then it comes back at the
  buoy in the middle, invulnerable; a big cat only shrinks. Test API `river.crashing`, `invulnerable`, `things`.
  Look (step 3): art from `node tools/river.mjs` (→ `public/assets/own/river/`, `RIVER.ART`); the sky is the level-3
  `dusk-sky` texture offset so its treeline sits on the horizon and its moon above `RIVER.MOON_X`. Water/banks are
  Graphics (depth `DEPTH_WATER`), sprites get depth `-z` (nearer in front) and `pixelScale()`; bank decoration comes
  from `bankDecor()` (hash, same every ride) through a pool of images; the forest rows behind the strip from
  `forestTree()` (`RIVER.FOREST`, outer rows bigger and behind). Test API `river.art`. Sound (step 4): events
  `boat:hop`/`boat:land`/`boat:crash`/`buoy:pass` (the river emits `buoy:pass`, not `checkpoint:reach`) → sfx hop, splash,
  crash, buoy; the boat song `AUDIO.RIVER_MUSIC`. Feathers (step 5): route things `feather` (value), `reaches()`, picked
  ones in `River.collected` (kept through crashes), same `state.collect()` / `coin:collect` as the platformers.
  Waterfall (step 5b): route `falls: { z, drop }`; `waterLevel()` / `driftSpeed()` / `Plunge`; projections use
  `rel(z, h)` = water level + h - `camLevel` (the view follows the boat's level with a lag); water is drawn far to near
  (the lower water hides behind the brink); past the falls nothing above it is drawn (`aboveBehind`). Events
  `boat:fall`, `boat:plunge` (camera shake in River, sfx fall/plunge). Beavers (step 6): route `beaver` (x, z, span),
  `Beaver` in `src/core/beaver.ts` (pingPong across, dives via `Scare`), `meowReaches()`; River owns a meow `Cooldown` and
  emits `player:meow` (HUD bar), `beaver:dive` / `beaver:surface`. Test API `river.beavers`. Currents / whirlpools
  (step 7): route `current` (z, length, dir) and `whirlpool` (x, z, radius); `waterPush()` adds to the steering,
  `inWhirlEye()` is a crash; drawn in `drawFlow()` (Graphics, no sprites); `whirl:enter`; test API `river.push`.
  Level 4 route (step 8): 15000 px, falls at 6000, buoys 1800/4000/6300/9500/12500, yarn (`yarn` thing → `River.big`,
  boat drawn × `RIVER.BIG_SCALE`) at 6550; stretches: rocks → logs → currents + first beaver → (falls) fast water →
  whirlpools → finale. `route.spec.ts` "level 4" sails it buoy to buoy with `__bot.sail(toZ)` (clearest lane, hops logs
  in its lane, meows at beavers); keep every stretch sailable by it. The ride starts moored (`RIVER.CAST_OFF`: post +
  rope + the start jetty, `castOffFactor()`, `boat:cast-off`); any `teleport` skips it, so river specs teleport to z 0 in
  `beforeEach` (the cast-off has its own test). Beavers are drawn × `BEAVER.DRAW_SCALE`. The boat lantern's flicker is drawn over the sprite
  (`RIVER.LANTERN`, `drawLantern()`). Shore animals (step 8c): route `shore` (animal, side, z) → `ShoreVisit` in
  `src/core/shore.ts` (hidden/coming/acting/leaving/gone; trigger = `TRIGGER_S` × the drift speed there), drawn in
  `placeShore()`, `shore:act`; test API `river.shore`. Animals: hedgehog, beaver (`LEAVE_TO` < 0: leaps into the
  water, `shore:splash`), deer (`RIVER.SHORE.*`). Owls (route `owl`, `owlLook()`, `owl:hoot`) and fireflies
  (`drawFireflies()`, denser where `busyZ` has nothing near) — step 8e.
- Level 5 `src/levels/level5.json` "Svitanie" (M7, ADR 0013), the last level, 230 cols, `dawn` tile style. Built by a
  generator script kept outside the repo (the JSON is the source of truth). Starts on the ground at the foot of
  the hill (M15 step 3: `exit-hilltop.png` from `tools/exit.mjs` on the floor at the left edge; the jetty moved to the hill). 0–37 hedgehog 20–28, pit 34–35; 38–73 hedgehog 41–49, pit 51–53, a crow up
  and down at col 58, lift cols 63–64 (rows 8–14) up the cliff 65–80 (row 9); 74–111 three crumbles down (82, 85, 88),
  hedgehog 93–97, the boulder (cols 100–101 rows 13–14) in the mound 100–108 (row 12) with its room 102–105; 112–148 snake
  115–118, yarn 121.5, raft over pit 128–134, crow 140–146; 149–176 snake 151–154, hedgehog 165–171 under a crow, pit
  173–175; 180–209 the owl boss's arena (ledges 183–186 and 203–206 row 12, 192–197 row 9); a step 210–212 and the hill
  (row 11) with the cottage (goal 221–223). Checkpoints 38, 74 (on the cliff), 112, 149, 177. 90 feather points.
  `route.spec.ts` "level 5" (six tests; the last fights the owl with `fightOwl()` and walks home). The dawn: layers with
  `tintTo` / `fadeIn` and the level's `sun` follow the camera's progress through the level
  (`Parallax.setProgressRange()`, `applyProgress()`, `src/core/dawn.ts`); test API `dawn`. Props of level 5 are drawn by
  `node tools/dawn.mjs` (→ `public/assets/own/dawn/`). Boulder (step 6): Tiled `boulder` → `src/entities/Boulder.ts` (a
  static zone collider; `Game.onClaw` hits it, `BOULDER.HITS` breaks it; stays broken through deaths), usually in front of
  a `secret` with `hint` false (no crack, no dust).
  Owl boss (step 8b): Tiled rectangle `arena` (one screen wide) + point `owlBoss` (feet; its circling height) →
  `src/entities/OwlBoss.ts` (`OwlBossEntity`: invisible body, side-owl sprite × `OWL_BOSS.SCALE` (an eagle-owl since 2026-12-11: 32×32 frames, feet on row 30; HUD lives × `HUD_SCALE`), pulsing ground mark) over
  `OwlBoss` in `src/core/owlBoss.ts` (pure, unit-tested: waiting → circling → aiming → locked → diving → stuck/rising;
  hurt; fleeing → defeated). Not in `enemies` (no meow, its own overlap). `Game.updateBoss()` starts it when the cat is
  `START_INSET_PX` inside the arena: walls (zones + a collider toggled with `active`) and `CameraRig.lock()` (pan, then
  bounds = arena); `surfaceBelow()` gives the dive's strike point; `onClaw` calls `boss.hit()` (only while stuck). The cat
  dying mid-fight resets it (`boss.reset()`, arena opens); a won fight stays won. Events `boss:start|lock|dive|land|hit|
  defeat|reset`; the fight plays `AUDIO.BOSS_MUSIC` (crossfade at the start, the level's track back in `openArena()`); Hud shows its lives (owl icons, `hud.bossShown`); test API `boss` (phase, hp, target, `closed`,
  `cameraLocked`); landmarks `ARENA`, `OWL_BOSS`; `tests/e2e/boss.spec.ts`.
  Home (step 7): `PlatformLevelDef.home` (level 5) puts `src/entities/Cottage.ts` (art `tools/dawn.mjs`, `HOME`) with its
  door on the goal's centre; touching the goal starts `Homecoming` (`src/core/homecoming.ts`: walking → opening → entering
  → closing → home; Game feeds the Player `IDLE_INPUT` + left/right, `killPlayer` ignores everything once `completed`),
  events `home:door-open` / `home:door-shut`, then the `Ending` scene ("Mačka je doma!": run totals via
  `src/core/journey.ts` + `state.totalTimeMs`, credits after `ENDING.SUMMARY_MS`, Enter/Esc = title). No results screen
  after the last level any more. Test API `home`, `ending`; `tests/e2e/home.spec.ts`.
- Level 3 `src/levels/level3.json` "Les za súmraku" (ADR 0011; level 4 since M13): 326 cols, `dusk` tile style; starts at the cave
  mouth (`LevelDef.entrance`: an image on the floor at the left edge), 0–87 (A) the first bat (under a ledge too high to jump
  onto, row 11, cols 14–18, since 2026-12-12; its silver feather on the floor under it), then (20 columns put in at col 33,
  2026-12-12) a thick block over cols 40–46 (rows 10–12: too high to jump onto, too low under it to hop the hedgehog) with a bat
  under it (col 43.5) and a hedgehog patrolling under the bat (cols 40–46): one meow scares both (no feathers under the
  block: the obstacle alone); two silver feathers on the block (cols 42, 44), reached from the trunk (col 70) over floating
  steps (63–65 row 7, 56–58 row 8, 49–51 row 9, a blue feather on each); the hedgehog 58–66, the trunk to a high ledge (yarn
  ball, a bat under it) + pit 80–83. 88–195 (B) the marsh (platform over pit 94–110, crumbles 104–105 row 12 and 107–108
  row 11 with no bat — one there was unfair, ledge 111–114, snake 118–121), then the lift (32 columns put in at col 123,
  2026-12-12): pit 126–150, a lift (`platforms[1]`, 3 tiles, cols 127–129) from the floor (row 15) up to row 6 with a crow
  flying across its way (cols 124–132, row 10: meow at it, turned toward it, or time the ride), a ledge 131–140 (row 6) with a
  hedgehog (132–139; a silver feather over it), crumbles 143–144 (row 9) and 147–148 (row 12) down to the floor (151+); the
  mound 170–180 reached only by the vine at col 168 (secret room 170–173 rows 8–10, entrance left, its fish), a crow
  184–192. 196–291 (C) the bat grove (three canopy ledges 201–205, 209–214, 218–221 with bats under them, pits 206–208 and
  215–217; a vine at col 223 leads up so the canopy feathers can be collected on the way back; `bat.spec.ts` uses its first
  bat), the yarn ball at col 224.5 (where a campfire stood until 2026-12-12), then the high road over the big pit (40 columns
  put in, 2026-12-12): a tall trunk at col 229 (rows 5–14) with a crow flying across it (cols 226–232, row 9: climb between
  its passes), pit 231–259 (no way across below), a vine at col 234 (rows 0–9) caught in the jump off the trunk's top, two
  crumbles (238–239 and 243–244, row 7), a ledge 248–254 (row 8, a silver feather) under a bat (col 252.5, under a branch
  251–253 row 1: high enough not to bonk the jump onto the ledge) that hits a cat running on (meow or brake), a jump off its
  end down to the far bank (260+), a hedgehog 268–274. 277–325 (D, 34 columns put in at col 276, 2026-12-12): a campfire
  at col 277, a low canopy (cols 281–305, rows 8–9: no way over it, little room to jump under it) with three bats under it
  (284.5, 291.5, 298.5) and two hedgehogs between them (286–290, 293–298): the meow recharges too slowly for every one —
  meow, brake for a waking bat, back away from a hedgehog, meow again. Then (M14 step 2) the ground runs on to the map's
  end, into the deep woods: `exit-woods.png` (`exit.at: 'mapEnd'`, `front`: the cat fades into the dark gap), goal
  322–324 in the dark, scene `bird-woods` (col 310; the bird flies off into the woods, the cat's line `darkWoods`, it walks
  in; the two blue feathers by it went 2026-12-12: the scene could start first). The lake with the boat (`exit-lake.png`,
  script `boat-bird`) is at the night's end since M14 step 11. Checkpoints 88, 196, 277 (the ones at old cols 54, 128 and
  192 went 2026-12-12). `route.spec.ts` has a "level 4 (the dusk forest)" describe (four tests, one per section; inline bots for the lift —
  waits for its next arrival, turns to the crow and meows — and for the high road — waits at the trunk until the crow is at
  cols 227.5–231.5).
- Level `src/levels/level1.json` uses that tileset (autotiled 3×3 block); it opens in Tiled because the
  tileset image path is relative to the map. The JSON is the source of truth (edit it in Tiled or with a script).
  352 columns: cols 0–113 are the M1 course (run, pits, wall, climb); 113–136 hedgehogs (ground + ledge),
  136–157 moving platforms over a wide pit up to a cliff, 157–196 the grove (added 2026-12-11, 40 columns put in at col
  160: the cliff top to col 162, two steps down (rows 11, 13), the floor at row 15 with a snake 176–178 seen spraying from
  the steps, a hedgehog 182–187, a trunk at col 192 (rows 9–14) by the wall (cols 194+, row 9): a jump into it catches it,
  the pull-up lands by a gold feather, col 194), 197–229 the cliff (to col 216) and a crumbling bridge under a crow (two
  planks, cols 218–220 and 223–225, the crow flying cols 218–225 over them), 230–269 the finale (M12 step 6 rework: off
  the snake's cliff 233–235, hedgehog 240–246, an up-and-down crow at col 250, hedgehog 254–260, pit 264–266 with a silver
  feather), 270–321 the vines (added 2026-12-11: campfire 270, vine col 279 rows 5–13 with three blue feathers up to the
  ledge cols 281–285 row 5, a short pit 282–287 (silver over it on a full jump), the vine at col 289 rows 0–13 caught in
  that jump and climbed down to the ground, hedgehog 293–297 (gold over it), an up-and-down crow at col 303, snake
  309–311), 322–351 the owl's clearing (campfire 322, the owl's tree at col 326, pit 330–332, the scene 333–335, the rock
  with the small hole, `exit-hole`, cols 343–351, goal 345–346). Checkpoints at 56, 113, 157, 197, 270, 322 (sections
  A–G; the ones at cols 73, 136 and 190 (now 230) were removed 2026-12-11); a checkpoint's trigger reaches
  `CHECKPOINT.TRIGGER_TILES` above its campfire (a jump over it counts).
  M3 additions: a trunk at col 59 up to a ledge (row 7, cols 61–63, gold feather) over the wide pit; snakes at 76–79 and
  on the finale cliff (now 233–235). The start (L1-A) has nothing to climb since the tuning of 2026-12-11 (the trunk at
  col 1, its ledge and the vine at col 7 with their four feathers were removed: new moves come one by one); the second
  trunk is the grove's (section D), the vines come only in section F (climb.spec tests vines in the dusk forest, col 168).
  The plateau (cols 36–44) has a silver feather at col 36 (the yarn ball there until 2026-12-11; the first yarn is at col
  136, where the checkpoint was) and a gold one over its spikes at col 42. The silver feather on the cliff at col 228 was
  a yarn ball until 2026-12-11 (level 1 has one yarn ball). 126 feather points in all.
  Section B (cols 56–112) runs from the wide pit past the snake to the last pit since the checkpoint at col 73 went
  (2026-12-11); a hedgehog patrols cols 96–102 under the platforms (the second in `HEDGEHOGS`, `enemies[1]`); the highest of
  them (cols 103–106, row 6, a silver feather on it) crumbles since 2026-12-11, the first crumble the player meets, with
  flat empty ground under it (the crumble with the gold feather at col 110 is gone).
  Section C (cols 113–156) runs on past the yarn ball (col 136) over the moving platforms since the checkpoint at col
  136 went too. Section D is the grove (`route.spec` "grove"), E (cols 197–269) the bridge and the finale, F the vines
  (`route.spec` "vines"), G the clearing. First meetings made safe (2026-12-11): a secret room in the plateau (cols 41–44,
  rows 13–14, entrance right, a golden fish, `level1:0`; secret.spec "level 1"), a floor under the first moving platform
  (cols 138–146: a fall there is a step down; the vertical one at col 150 is still over a pit), the first crumble in
  section B over flat ground (cols 103–106, `crumbles[0]`, see above) and the grove's snake on open ground.
