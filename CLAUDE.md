# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# platformer-game

A professional-looking 2D side-scrolling platformer for the browser, with parallax backgrounds: "Zatúlaná mačka" /
"Lost Cat", nine levels, deployed on Vercel at https://lost-cat-game.vercel.app/.

**Status:** Milestones 1–19 are complete (each has its ADR in `docs/decisions/`): M1 the core (2026-11-05) · M2 (ADR
0007) · M3 game improvements (0008) · M4 the cave (0010) · M5 the dusk forest (0011) · M6 the boat ride (0012) · M7 the
dawn, owl boss, cottage ending (0013) · M8 the title screen (0014) · M9 mobile (0015) · M10 Slovak / English (0016) · M11
OGG + MP3 (0017) · M12 story (0018) · M13 the bear's run (0019) · M14 the night in the deep woods (0020) · M15 up the hill
(0021) · M16 the sled ride (0022) · M17 statistics (0023; 2026-12-21, PostHog EU, the death map step is in the backlog) · M18 badges and reward cats (0024; 2026-12-20, version 2.0.0) · M19 touch controls 2 (0025; 2026-12-21: the touch layer over the whole screen, looks, vibration, a floating cross option, thumb-sized menus; the iPhone check is still to come). Later: the pause menu (2026-12-12), the logo (2026-12-15), the iPhone home-screen hint
and Android install card (2026-12-18), the language and difficulty in Settings (2026-12-18), the About screen with the
changelog (2026-12-18; the game's version = the newest entry of `src/config/changelog.ts`), the level tuning of all nine
levels one by one (2026-12-09 – 2026-12-20; per-level notes in `docs/reference/levels/`), the owl fight reworked
(2026-12-20, `docs/gameplan.md` "Súboj so sovou — prestavba"), yarn balls on easy only (Tiled `difficulty`; 2026-12-20,
`docs/gameplan.md` "Pomôcky na ľahkej obťažnosti"; secret rooms let a big cat in), the L7 pit with spikes and the
hill owl's attack on the L9 swoop's model, the slower L9 swoop (2026-12-22, version 2.3.0; `docs/backlog.md`). Still to come: the playtest
of the whole game, the English playtest, the sound playtest (loop seams on an iPhone). The full history is in
`docs/reference/history.md`. Other ideas are in `docs/backlog.md`. Checklists in `docs/gameplan.md`.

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
- Project docs (`docs/`) are written in Slovak; keep new docs in the same language. `README.md` is the exception (since
  2026-12-18): a short English front page for GitHub with screenshots (`docs/images/`, `node tools/readme-shots.mjs`);
  the details live in `docs/hra.md` (the game), `docs/vyvoj.md` (development) and `docs/nasadenie.md` (deployment).
- Per-level and per-system details (maps, landmarks, cues, test API fields, specs) live in `docs/reference/` (index:
  `docs/reference/README.md`). Before working on a level or a system, read its file there, and keep it up to date when
  the feature changes. This file holds only what every session needs. The reference files stay in English, like this
  file (they are notes for Claude, not the project's Slovak docs).

## Commands

- `npm run dev` — dev server on http://localhost:8080 (exposes `window.__game`, dev only)
- `npm run build` — typecheck + production build
- `npm run typecheck` — `tsc --noEmit`
- `npm test` — unit (Vitest) then e2e (Playwright)
- `npm run test:unit` / `npm run test:watch` — Vitest, `tests/unit/**/*.test.ts`
- `npm run test:e2e` — Playwright, `tests/e2e/` (starts/reuses the dev server): `tools/e2e.mjs` runs project `game`
  (3 workers; `-- --workers 4` on a quiet machine), then project `performance` alone; extra arguments go to Playwright
- `npm run test:quick` — the same without `route.spec`, `language.spec`, the FPS checks and tests tagged `@slow`
  (day-to-day; the full suite at the end of a step or milestone)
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
- The game boots into the `Title` scene; level specs open `/?play` (dev-only, handled in `Preload`) to start
  straight in `Game` (level 1; `/?play=2` = level 2, `/?play=dusk` = the level of that id). Only `boot.spec.ts` and
  `title.spec.ts` open `/`.
- Specs that start a level from a screen (title, results) call `skipStory(page)` (`tests/e2e/flow.ts`; it also skips the
  level's opening scene); specs that reach the Ending call `skipEpilogue(page)` (see `docs/reference/systems/story.md`).
  Playwright runs with `locale: 'sk-SK'`, so specs compare with the Slovak texts; English specs use
  `test.use({ locale: 'en-US' })` + `TEXTS.en`.
- Level ids (M13): every `LevelDef` has an `id` (`LEVEL_ORDER`: forest · cave · bear · dusk · night · river · hill · sled · dawn; a unit test keeps
  `LEVELS` in that order); `levelOf(id)` = its number. Story data (`STORY.SCENES` `before` / `backdrop`, `STORY_SETS`) and
  specs name levels by id (`landmarks(levelOf('dusk'))`, `?play=river`), never by a bare number 3+, so a level put in
  between shifts nothing. Map / route keys did not move (`level3` = the dusk map, `level4` = the river route, `level5` = the
  dawn map; treasure ids are `<map>:<n>`). Saved progress from an older list: `migrateUnlocked()` in Preload moves the
  unlocked level on (`PROGRESS.INSERTED`, version under `PROGRESS.ORDER_KEY`, never cleared); a spec that seeds
  `STORAGE_KEY` with `addInitScript` before the first load must also seed `ORDER_KEY` (see `levelscenes.spec.ts`).
- The in-app browser pane throttles the page when hidden (game time stops); verify with
  headless Playwright screenshots instead.
- Every e2e test fails on console errors/warnings; Chromium "GL Driver Message" lines are ignored
  (headless GPU noise).
- On Windows, Playwright launches Chromium on the real GPU (`--use-angle=d3d11` in `playwright.config.ts`);
  software GL (SwiftShader) drops frames with 4 workers and the physics tests flake. Ad-hoc screenshot scripts
  should pass the same args (plus `--mute-audio`: all browsers in tests are muted). E2e runs `fullyParallel` with
  `workers: 3` (4 only on a quiet machine): input is sampled per frame, so heavier parallel load stretches frames and the
  traversal/jump tests flake. It needs Windows' power mode "Best performance": in "Best power efficiency" one browser
  alone gets ~45 FPS (the runner warns). `performance.spec.ts` (FPS > 55) is its own project, run alone after the rest,
  with retries; `route.spec.ts` (the bot) has one retry (a dodge lost by a frame under load). `E2E_PORT` moves the dev
  server off 8080 (a worktree's own server). Restart loops use `RESTARTS` (3) from `tests/e2e/flow.ts`; a long test
  (> ~40 s) gets `{ tag: '@slow' }` so `test:quick` leaves it out.
- Phaser gotcha: `scene.start(key)` without data keeps the data of the scene's last start; a one-off flag in scene data
  (e.g. Title's `settingsRow`) must be cleared in `init()` (`this.sys.settings.data = {}`).
- Phaser gotcha: inside `create()` of a freshly started scene `this.time.now` is stale; time UI delays
  by summing `delta` in `update()`.
- Feel/polish that can't be asserted is marked "verified by playtest" in the gameplan.

## Conventions every session needs (details in `docs/reference/`)

- **Texts:** every text the player sees is in `src/config/texts.ts` (`TEXTS.sk`, `TEXTS.en`; `en` has the type of `sk`,
  so a missing text fails the build). Constants expose them through getters that read `playerSettings.language`; never
  hard-code a player-facing string elsewhere, add every new text in both languages, menu rows lowercase (carons on 16px
  capitals read as dots). A text shown inside a level must re-text itself on the `language:change` event (the language
  can be switched in the pause). `tests/e2e/language.spec.ts` fails on a text sticking out of the screen or its panel.
  → `systems/menus.md`.
- **Levels and runs:** `LEVELS` / `LevelDef` (`kind` platform | river | chase), `levelScene(n)` = 'Game' | 'River' |
  'Chase'; every level start goes through `startLevel(scene, level, entry)` (src/scenes/Story.ts); `state.enter(entry)`
  'new' / 'next' / 'replay' / 'retry' decides lives and points (new / retry: `LIVES.BY_DIFFICULTY` of
  `playerSettings.difficulty`, 5 / 3 / 1; max 9, a life every 50 points); `state.reset()` clears per-level fields. Death
  is not instant (`Game.killPlayer()` → animation → `respawnPlayer()`): specs that check the respawn wait for
  `!player.dying`. → `systems/levels-and-runs.md`.
- **Physics steps:** Arcade runs fixed 60 Hz steps and on 120/144 Hz screens many frames run none: anything that moves
  bodies or tracks contact works per physics step (`WORLD_STEP`), never per frame. → `systems/mechanics.md` (moving
  platforms).
- **Pause and menus:** level scenes launch `Pause` with `{ level: sceneKey }` and pause themselves; the title's and the
  pause's screens are drawn by `src/systems/MenuScreens.ts`, the menu logic is pure in `src/core/menu.ts`
  (`TitleMenu`, `PauseMenu`, `SettingsMenu`, `AboutMenu`, `BadgesMenu`, `SETTINGS_ROWS`, `PAUSE_SETTINGS_ROWS`). Any scene that opens on
  a key press calls `Input.reset()`. The title's main menu: Play/Continue · Controls · Settings · Badges · About (About:
  `src/systems/AboutPanel.ts`, test API `title.about`; Badges: `src/systems/BadgesPanel.ts`, `title.badges`).
- **Versions:** `src/config/changelog.ts` (`CHANGELOG`, newest first, sk + en lines for players) is the only changelog;
  a release = a new entry on top + `package.json` `version` bumped to it (a unit test keeps them equal). → `systems/menus.md`.
- **Badges and skins (M18):** `src/systems/Badges.ts` listens to the bus and emits `badge:unlock`; the `Toast` scene shows
  it (waits in pauses, scenes, title, ending). Skins recolour the cat's textures at runtime: `SKINS.grey` must match the
  tools' cat palette (unit test). Clear progress also clears badges and the skin. → `systems/badges.md`.
- **Statistics (M17):** `src/systems/Analytics.ts` listens to the bus (+ page hide) and queues anonymous records
  (`src/core/analytics.ts`, catalogue in `docs/gameplan.md` M17); only a production build with `VITE_POSTHOG_KEY` sends
  them (`src/core/posthog.ts`, `/ingest/batch` → `vercel.json` rewrite to PostHog EU); dev and tests keep them in the
  test API `analytics`. Never add a player ID, device details or free text; a new event goes in the catalogue first.
  Settings row `stats` (off = nothing made). → `systems/analytics.md`, dashboard SQL in `docs/vyvoj.md`.
- **Touch:** the `Touch` scene (always running) draws the buttons when `touchControls()` (src/systems/tap.ts) is on;
  screens use `onTap()` / `tapButton()`, test API `taps` lists tappable centres by scene and name. Since M19 the buttons
  are drawn on their own 2D canvas over the whole screen (`TouchLayer`), laid out in CSS px (`src/core/touchLayout.ts`):
  on a phone the page has two canvases, so specs use `locator('canvas').first()`. → `systems/mobile.md`.
- **Assets:** the repo is public: never add assets whose license forbids redistribution. Project-owned art, tiles and
  sounds are text in `tools/*.mjs` (`node tools/sprites.mjs`, `tiles.mjs`, `sfx.mjs`, `music.mjs`, …) rendered into
  `public/assets/own/`; sounds ship as OGG + MP3, never WAV. → `systems/art-and-audio.md`.
- **Level data:** Tiled maps in `src/levels/*.json` are the source of truth (several are written by
  `tools/<level>-map.mjs`: edit the script and run it again); level specs read their spots from the map through
  `tests/e2e/landmarks.ts` (`landmarks(levelOf(id))`). When editing a level, keep the cat's test spots clear and keep every
  `route.spec.ts` section passable. → `levels/<id>.md`.

## Architecture rules (from the skill; details in `references/architecture.md`)

- Planned layout: `src/config` (constants, game config), `src/core` (typed event bus, run state
  with `reset()`), `src/scenes` (Boot → Preload → Title → Game + parallel Hud → LevelComplete),
  `src/entities` (Player, etc.), `src/systems` (input, etc.).
- **Events, not cross-references:** gameplay emits events (`player:jump`, `player:die`,
  `coin:collect` …); effects, audio, and HUD subscribe. Gameplay never calls the effects layer.
- **Frame-rate independent:** movement via Arcade bodies; timers use `delta` or the scene clock,
  never frame counts.
- **Restart-safe:** reset per-run state in `init()` (scene instances are reused) and remove
  listeners on `shutdown`; restarting a level again and again must behave identically (the specs restart 3×).
- Order of work: core loop (greybox OK) → jump feel → look (parallax, tiles) → juice → verify.
- **Player = invisible hitbox + cat sprite.** `Player` is a 18×14 Arcade rectangle (all physics/tests use it);
  the cat `sprite` is repositioned on `POST_UPDATE` (after the physics step). Put animation and squash & stretch
  on the sprite, never on the hitbox.
