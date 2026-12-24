# Level 9 — the dawn "Svitanie", owl boss, cottage (`dawn`, `level5.json`)

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Level 5 `src/levels/level5.json` "Svitanie" (M7, ADR 0013), the last level, 336 cols (230 until 2026-12-19), `dawn` tile style. Built by a
  generator script kept outside the repo (the JSON is the source of truth). Starts on the ground at the foot of
  the hill (M15 step 3; the jetty moved to the hill). Since 2026-12-19 the opening `dawn-home` (on `new` / `next`) first
  slides the cat down the last bank of the hill, wet with dew (entrance `dawn-slide.png`, 160×112, `tools/exit.mjs`
  `DAWN_SLIDE` = the level's `slide` top (10, 22) / lip (122, 90); the same `slide` step as level 2's `cave-slide`), off
  its lip onto the spawn (col 8.3, where it lands), then the sniff and `smellHome` as before (kept: the slide says where the
  cat came from, the sniff that home is near); `?play=dawn`, replay and retry start at the bank's foot. Specs:
  `slide.spec` (dawn tests), `levelscenes.spec`, `levels.spec`. (`exit-hilltop.png` until then.)
  Sections (checkpoints 74 on the cliff, 149, 243, 283; none at 38, 112 or 177 since 2026-12-19):
  A 0–73: hedgehog 20–28, pit 34–35, two hedgehogs on the next stretch (36–41 since 2026-12-20, right by the landing, and
  41–49), pit 51–53, a crow up and down at col 58, lift cols 63–64 (rows 8–14) up the cliff 65–80 (row 9), a crow back and
  forth over its top (row 8, cols 64–70, 2026-12-20) guarding the three feathers there.
  B 74–148: three crumbles down (82, 85, 88), hedgehog 93–97, the boulder (cols 100–101 rows 13–14) in the mound 100–108
  (row 12) with its room 102–105; snake 115–118, yarn 121.5, a trunk at col 126 (rows 7–14, 2026-12-20) and the raft over
  pit 128–134 up at row 10 (row 13 until then; its feathers with it): too high to jump onto from the floor, only off the
  trunk; crow 140–146.
  C 149–242: the big pit 153–170 (26 columns put in at col 151 on 2026-12-20): a jump onto the ledge 155–157 (row 12), the
  lift (`platforms[2]`, cols 160–161, rows 8–13, silver over its top), two crumbles (164 and 169, row 10) and a crow back and
  forth at the cat's height (row 9, cols 168–175) over the second one: jump off the first while the crow is over the second
  and flying away (too early or while it comes back, it gets the cat; the crumble holds only half a second, so the moment is
  picked on the lift), then off the second's end down onto the floor 171–176. Then snake 177–180, hedgehog 191–197 under a
  crow, pit 199–201; the old section E (put in 2026-12-19 at col 177): hedgehog 206–212, a raft (`platforms[3]`, path
  214–223) over pit 214–223 under a crow flying back and forth (row 10, cols 215–222), snake 228–231 (room to land off the
  raft before it), two crumbles (233, 236) over pit 232–238.
  D 243–282 (put in 2026-12-19): a lift (cols 248–249, rows 8–14) up to the shelf 250–257 (row 9) with a hedgehog on it
  (252–256), then pit 258–273 crossed on two rafts: raft 1 (row 10, path 258–266, one column longer than raft 2's so the two
  meet only now and then) hands over to raft 2 (row 12, path 266–273) under a crow flying up and down at col 265 (rows
  6–12), the gold over the handover (col 266 row 7); snake 276–280.
  E 283–335: a yarn ball at col 284.5 right before the arena on easy only (Tiled `difficulty` 'easy',
  `respawn`: back after a death, 2026-12-20; a swoop or a cone then only shrinks the cat); 286–315 the owl boss's arena (open since 2026-12-20: its three ledges and the feather over the high one
  removed, the owl's tree at col 312); a step 316–318 and the hill (row 11) with the cottage (goal 327–329). 145 feather
  points (130 until the arena's feather went, 2026-12-20; 125 until the added feathers below, 2026-12-24) (the gold over the crow at col 143 removed 2026-12-19: out
  of reach). Both insertions were one-off scripts; the JSON stays the source of truth.
  `route.spec.ts` "level 9 (the dawn)" (five tests, one per section; the last fights the owl with `fightOwl()` and walks home). The dawn: layers with
  `tintTo` / `fadeIn` and the level's `sun` follow the camera's progress through the level
  (`Parallax.setProgressRange()`, `applyProgress()`, `src/core/dawn.ts`); test API `dawn`. Props of level 5 are drawn by
  `node tools/dawn.mjs` (→ `public/assets/own/dawn/`). Boulder (step 6): Tiled `boulder` → `src/entities/Boulder.ts` (a
  static zone collider; `Game.onClaw` hits it, `BOULDER.HITS` breaks it; stays broken through deaths), usually in front of
  a `secret` with `hint` false (no crack, no dust).
  Owl boss (step 8b; reworked 2026-12-20, plan in `docs/gameplan.md` "Súboj so sovou — prestavba"): Tiled rectangle
  `arena` (one screen wide, open: no ledges) + point `owlBoss` (its feet on the branch of its tree: level 1's `OWL_TREE`,
  mirrored, drawn by the entity; it waits there and comes back after a death; it circles `CRUISE_PX` under the arena's top) → `src/entities/OwlBoss.ts` (`OwlBossEntity`: invisible body, side-owl sprite × `OWL_BOSS.SCALE`, pulsing ground
  mark, edge arrow (`edgeArrow()` with `ARROW_INSET_TOP_PX`, under the HUD), the held cone, the dazed stars, the falling
  cones with their growing shadows) over `OwlBoss` in `src/core/owlBoss.ts` (pure, unit-tested). Three owl lives
  (`HP`), three claw hits a life (`HITS`), each life loops its `PATTERNS` row: life 1 swoop, swoop, slam; life 2 throw,
  swoop, throw, slam; life 3 swoop, throw, swoop, swoop-back, slam. Attacks: **swoop** (departing → warning (edge arrow +
  hoot) → swoopLocked (mark) → swooping: a low parabola across the arena, `SWOOP.DX/DY/LOW_PX`; life 3 leads the cat,
  `LEAD`, `MAX_LEAD_PX`; swoop-back = straight back the other way; slowed 2026-12-22 for phones: `LOCK_MS` 650, `SWOOP_MS`
  1100, lock → owl over the mark 1.2 s) — only to dodge (jump it or run); **throw**
  (throwing: flies over the cat dropping a random `THROW.COUNT.MIN..MAX` (5–8; easy at most `PACE.easy.CONES_MAX` 6) pine cones every `EVERY_MS` × the pace's WARN — the logic takes a `random` for tests — `src/core/cone.ts` `FallingCone`: gravity fall,
  shadow growing on the ground; the cat steps out from under it); **slam** (circling → aiming (fast
  approach, hover `AIM_MS`) → locked (mark) → diving → stuck `STUCK_MS`): only stuck is `vulnerable`; `onClaw` →
  `boss.hit()` ('hit' | 'life' | 'beaten'); an unused slam keeps its hits and the pattern goes on. Difficulty `PACE`
  (easy / normal / hard: pause, warning, stuck time, one cone less on easy). `harmful` only diving / swooping;
  `conesHit()` kills. The cat dying: `boss.reset()` (lost lives kept, hits 0, pattern from the start, arena opens; the
  intro does not replay). Scenes (`systems/story.md`): `owl-arena` when the arena closes (cue `owl-boss-hoot`), `owl-defeat`
  at 0 lives (`Game.startBossFinale()`: two `PerchBird`s, `boss-bird` on the owl's head (`HEAD_PX`) pecking (cue `peck`,
  `ANIM.BIRD_PECK`, owl pose `duck`), hand-on to `boss-bird-cat` by the cat; cue `owl-boss-flee` → fleeing → defeated).
  Not in `enemies` (no meow, its own overlap). `Game.updateBoss()` closes the arena when the cat is `START_INSET_PX` inside:
  walls (zones + a collider toggled with `active`) and `CameraRig.lock()`; a won fight stays won. Events `boss:start|lock|
  dive|land|hit|defeat|reset|hoot|swoop-warn|swoop-lock|swoop|throw|drop|cone-land|beaten`, `bird:peck`; sounds `SLAM`,
  `CONE_FALL`, `CONE_CRACK`, `OWL_OUCH`, `PECK` (`tools/sfx.mjs`); art in `tools/dawn.mjs` (owl frames carry ×2 / dive / duck,
  `dazed` stars, the pine `cone`: the user picked the round pine cone of three designs), the bird's `peck` frame in
  `tools/sprites.mjs`. Music `AUDIO.BOSS_MUSIC` (crossfade at the start, the level's track back in `openArena()`). Hud: the
  owl's lives (icons, `hud.bossShown`) and hit pips under the current one (`hud.bossHits`). Test API `boss` (phase, attack,
  hp, hits, hitsPerLife, mark, arrow, carrying, dazed, cones[], target, `closed`, `cameraLocked`); landmarks `ARENA`,
  `OWL_BOSS`; `tests/e2e/boss.spec.ts`; a page-side bot `tests/e2e/owlBot.ts` (`installOwlBot`, `fightOwl`: dodges marks,
  steps out from under cones, claws) used by `boss.spec` and `route.spec`.
  Home (step 7): `PlatformLevelDef.home` (level 5) puts `src/entities/Cottage.ts` (art `tools/dawn.mjs`, `HOME`) with its
  door on the goal's centre; touching the goal starts `Homecoming` (`src/core/homecoming.ts`: walking → opening → entering
  → closing → home; Game feeds the Player `IDLE_INPUT` + left/right, `killPlayer` ignores everything once `completed`),
  events `home:door-open` / `home:door-shut`, then the `Ending` scene ("Mačka je doma!": run totals via
  `src/core/journey.ts` + `state.totalTimeMs`, credits after `ENDING.SUMMARY_MS`, Enter/Esc = title). No results screen
  after the last level any more. Test API `home`, `ending`; `tests/e2e/home.spec.ts`.

## Added feathers (2026-12-24, for the 1001-point badge)

The user picks the spots on the dev grid (`?play=dawn&at=<section>`, G); each feather is a Tiled point at the cell's
centre (`(col + 0.5) * 16`, `(row + 0.5) * 16`), inserted in level order. Gold = `value` 10, normal = 1.

- E: gold col 317 row 12 (over the step right of the arena, taken walking over it; outside the right arena wall, so only
  after the fight), gold col 321 row 8 (over the hill, a short hop; 6 cols before the goal).
