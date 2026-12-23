# Levels and runs: level data, death, lives and difficulty, moving between levels, saved progress, level tuning tools

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Level tuning (dev tools, 2026-12-09; `docs/vyvoj.md` "Ladenie levelov", moved out of README 2026-12-18): the user names places as `L<level>-<section> st. <col>
  r. <row>`. Sections (`src/core/sections.ts`, pure): A = start → first checkpoint, B = → second, …; on a platform level a
  section starts with the column its checkpoint stands in (`tileAt(respawn.x)`), on the river at a buoy's z, in the bear's
  run at a checkpoint's z; each level scene has `sectionStarts`. `&at=C` (with `?play`) → scene data `section` →
  `sectionStart()`: Game puts the cat at that checkpoint (current, `state.checkpoint`), River / Chase `teleport()` there.
  `src/scenes/DevOverlay.ts` (only in the dev scene list, after Touch; launched by Preload): G or `?grid` shows the
  label, column ruler, grid, section borders and the tile under the mouse (`DEV_TOOLS`; monospace font, Pixelify's C
  reads as 0), and (2026-12-20) the level's time bottom-right (`state.timeMs` via `formatTime`, as on the results
  screen: no cutscenes, no pause, it stops at the goal; Game no longer counts the last level's walk home); after the level
  (results, game over, the Ending) "L<n> · čas …" in the top-left corner, so the dawn, which has no results screen, can
  be timed. Test API `devOverlay` (filled in a level even while hidden; `time`). `node tools/level-maps.mjs [id|n]` (dev server
  running) draws `tools/out/maps/L<n>-<id>.png`: one band per section with real tiles + object markers (platform levels)
  or a schematic from above (river, bear). When the user sends notes per section, edit that section, then run the
  `route.spec` test for it and look at its map / an `?at=` screenshot. `tests/e2e/devtools.spec.ts`, `tests/unit/sections.test.ts`.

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

- Lives: `state.lives` (start by the difficulty, up to 9: `LIVES` in constants); `state.loseLife()` counts the death and takes a life, and
  `Game` emits `lives:change` for the HUD (one cat head per life, top right; a lost one pops and fades). At 0, after the death animation, `Game`
  starts the `GameOver` scene (Enter/R = level from scratch with the difficulty's lives, Esc = title); it stops the music
  (`music.stop()`) so the jingle plays alone, and the next `music.start()` brings the loop back. The results show
  "Životy n" instead of deaths.
  Difficulty (2026-12-18): `playerSettings.difficulty` 'story' | 'easy' | 'normal' | 'hard' (story since 2026-12-23, see below; default normal, saved with the settings;
  `stepDifficulty()`, `easierOf()` in settings.ts), Settings row `difficulty` on the title and in the pause (taps
  `settings-difficulty`, `difficulty-value`; `stepDifficultySetting()` in MenuScreens). `state.enter('new' | 'retry')`
  reads it then: `LIVES.BY_DIFFICULTY` 5 / 3 / 1 (`LIVES.START` = normal's 3); a change in the pause keeps this run's
  lives and counts from the next new game or retry (`TITLE.TEXT.DIFFICULTY_NOTE` under the pause's rows while it is
  chosen, `PAUSE.SETTINGS.NOTE_Y`). Extra lives and the max of 9 are the same on every difficulty. Not chosen at the start
  of a game; `state.difficulty` = the easiest of the run (a retry on an easier one counts), the Ending's last line. Test API
  `settings.difficulty`; specs in `lives.spec` (5 / 3 / 1, retry, pause), `title.spec`, `pausemenu.spec`.
  Story (2026-12-23, `docs/gameplan.md` "Obťažnosť „Príbeh“"): `DIFFICULTIES` = story · easy · normal · hard (easiest
  first, so `easierOf` and the Settings arrows wrap through it). `tuningOf()` (settings.ts) = story → easy
  (`STORY_TUNED_AS`): `LIVES.BY_DIFFICULTY`, `OWL_BOSS.PACE` and `CHASE.BEAR.STUMBLES_TO_CATCH` are keyed by `Tuning`
  (no story entry) and read through it; `onDifficulty()` lets story have what easy has. `endlessLives()` → `state.endless`,
  set by `enter('new' | 'retry')` only (kept by next / replay): `loseLife()` counts the death and takes nothing,
  `gainLife()` gives nothing, so `gameOver` never comes, on every kind of level. The HUD shows the rightmost head and
  `HUD.LIVES_ENDLESS` (∞) left of it (`onLives` ignored); results and the Ending show "Životy: ∞". Test API `endless`,
  `hud.livesEndless`; `tests/e2e/storymode.spec.ts` (deaths in a pit, on the river, in the bear's crack, results, 3× restart).
  The link `?story` (step 2; not dev-only): Preload, right after loading the settings, finds it with `storyLink()`
  (settings.ts, pure: any value, the other parameters kept as written), sets and saves story and takes the parameter out
  with `history.replaceState` (`SETTINGS.STORY_PARAM`); `?play&story` works in dev. An iPhone home-screen icon has
  storage of its own, so a link opened in Safari does not reach it. The Ending adds `ENDING.TEXT.STORY_NOTE` (16px, under
  the summary, fades with it; also in `ending.lines`) when `state.difficulty` is story; the Slovak one wraps to two
  lines, so the summary then starts `ENDING.STORY_LIFT` px higher. Production check in
  `tests/prod/build.spec.ts`.
  Map objects by difficulty (2026-12-20): any Tiled object with the string property `difficulty`
  (`LEVEL.DIFFICULTY_PROPERTY`, comma-separated, e.g. 'easy,normal') is in the level only on those (`onDifficulty()` in
  settings.ts, applied in `Game.objectsOfType()` when the level starts; a change in the pause counts from the next start).
  First use: the dawn's yarn before the owl (easy only). Not for feathers: the ending's totals (`journey.ts`) count every one in the
  map. `tests/e2e/landmarks.ts` lists every object whatever its difficulty.

- Moving between levels: `Game.init({ level, entry })` calls `state.enter(entry)` — 'new' (title, final screen, `?play`:
  the difficulty's lives, no points), 'next' (results Enter: lives kept, the level's points added to `state.runPoints`), 'replay'
  (results R, and since 2026-12-22 "Level odznova" in the pause after its question: lives and run points as the level
  started, `state.levelStart`; no story scene, no opening), 'retry' (game over: the difficulty's lives, earlier
  levels' points kept). `state.reset()` in `Game.create` clears only per-level fields. The HUD and extra lives use
  `state.totalPoints` (run + level). R is a confirm key too, so the results check `replayPressed` first; virtual key
  `replay` in specs. After the last level the results are the final screen (`finalScreen` in the test API).

- Saved progress: `src/core/progress.ts` (pure, store injected; `browserStore()` returns null when localStorage is
  blocked) keeps the highest unlocked level under `PROGRESS.STORAGE_KEY`; `Game.completeLevel` unlocks the next one.
  The title starts the highest unlocked level; ←/→ (`leftPressed`/`rightPressed` edges in `Input`) choose among the
  unlocked ones. Each Playwright test has a fresh context (empty storage), but a spec that finishes level 1 and then goes
  through the title must pick level 1 again (press left) — the title continues at level 2. Each death plays a hurt cat (hiss + sad meow, `sfx/die`).
