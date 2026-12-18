# Level 9 — the dawn "Svitanie", owl boss, cottage (`dawn`, `level5.json`)

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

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
