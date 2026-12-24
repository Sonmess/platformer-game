# Level 3 — the bear's run (`bear`, `bear.json`, Chase scene)

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- The bear's run (M13, ADR 0019): `ChaseLevelDef` (`kind: 'chase'`, route in `CHASE_ROUTES`, `src/levels/bear.json`),
  played in `src/scenes/Chase.ts` (`levelScene()` → 'Chase'); positions `x` across / `z` along as on the river, it reuses
  `steer()`, `keepOnRiver()` and `Hop`; tuning `CHASE`; pure logic `src/core/chase.ts`; events `chase:jump` / `chase:land`;
  test API `chase` (null elsewhere; `camDist`, `bands`), `teleport(x, z)`. View (step 2): `chaseProject()` = the river's
  `project()` with z mirrored (the eye is in front of the cat looking back; behind = up toward the vanishing point, ahead
  = down), `CHASE.VIEW`, the eye's distance derived from `REACTION_S` (`camDistFor()`); a greybox until step 5. Until 2026-12-18 no meow there; now the meow (X, `MEOW.COOLDOWN_MS`, HUD bar,
  touch button; Touch mode 'run' = the cross sideways, jump, meow, pause) sends the bats off roots (see Bats on roots
  below); the bear is not afraid of it. The bear (step 3): `BearChase` in `src/core/bear.ts` (pure; `gap` behind the cat, a stumble slows the cat
  and gives the bear `stumbleLoss()` = (GAP − CATCH) / (n − ½) px, n = `STUMBLES_TO_CATCH` of the difficulty read at
  each stumble (2026-12-18: easy 3, normal 2, hard 1; was 2 within ~1 s), so n in a row = `caught`, with under
  `FORGIVE_S` / 2 of clean running between them all; the cat wins back one stumble in `FORGIVE_S`, from farther back the
  bear closes in at `CLOSE_IN_PX_S`; lunges are looks only),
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
  `ASSETS.STALACTITE`). Since 2026-12-18 (picked from mock-ups): the bear is a scarred grizzly, 80×64 frames drawn
  × `CHASE.ART.BEAR.DRAW_SCALE` (4/3: 1:1 at `BEAR.GAP_PX`; `BEAR.WIDTH` / `HEIGHT` = its drawn size in world px, the den's
  cat sneaks past it at x 92 / 80, a unit test keeps the den's moves clear of it); roots have a `look` (`RootLook`
  'arches' | 'moss', `CHASE.ART.ROOT[look]`; bear-route.mjs alternates them). Test API `chase.art.bearScale`,
  `art.things[].key`. The pebbles are five separate round stones (2026-12-18: the old grey strip read as a third root).
  Bats on roots (2026-12-18, the user's idea): a route root with `bats: true` (bear-route.mjs `batRoot()`; at 7511, 9299,
  15553, 23597 since 2026-12-18 (sections A and B shortened), the first roots of section B stay plain) has bats sitting on it (`batsOnRoot()` one every
  `EVERY_PX`, frames `CHASE.ART.BAT.frames.perch` [open, blink]). Pure logic `src/core/rootBats.ts` (`RootBats`:
  perched → flying → gone, `flight()` of each bat, `meowReachesBats()`); tuning `CHASE.ROOT_BATS`. While they sit
  there the root counts as `BLOCK_HEIGHT` tall (more than a jump): jumping into them = a stumble (kind 'bats') and they
  flee. `Chase.meow()` (`player:meow`) scares every root's bats within `REACH_PX` ahead (≈ 1 s at the base speed);
  then the root is jumped as any other. They fly back over the cat and the bear (`cave:bats` = the flutter); the meow's
  arcs are drawn by `drawMeow()` (`meowGfx`, under the vignette). `freshLife()` sits them back down. Test API
  `meow.cooldownMs` (the run's too), `chase.things[].batsPhase`; the route bot meows when perched bats are < 190 px ahead.
  The tunnel stays Graphics (`CHASE.LOOK`, depth -Infinity: bands, specks, cracks, shadows, crystal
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
  The level (step 11): `node tools/bear-route.mjs` writes `src/levels/bear.json` (21300 u = 27122 px since 2026-12-18,
  was 24000 u = 30122 px; checkpoints at u 4500 / 9300 / 15300, sections of 22.5, 24, 30 and 30 s: boulders → pebbles and
  roots, ending in the root run (three roots across ~0.6 s apart) → cracks (yarn at u 10150; the section ends in the
  crack run: u 13900–15005, ten across-the-tunnel jumps 115–130 u (~0.6 s) apart, cracks with a root and full-width
  pebbles, while the speed ramps up after the cave-in; no jump buffer, so it is a rhythm) → stalactites (22 since
  2026-12-18, singles then pairs leaving one lane), then everything; the last 700 px clear). Unit tests check what lies
  across is at least a hop's air time + 0.05 s apart (in time, `travelS()`) and the section lengths.
  Route thing `feather` (`value`, optional `h`: `CHASE.FEATHER.HIGH_PX` = only reached in a jump), `featherReach()`,
  `Chase.collected` (kept through catches), `countFeathers()` sets the totals (also after `setChaseThings`); 62 feathers
  = 88 points (78 until 2026-12-24). `route.spec.ts` "level 3" runs it section by section with `__bot.run(toZ)` (lane choice like `sail()`, no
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
  gaps stay the same in time (27122 px, ~1:47; a unit test checks the sections' lengths). The chute is 10 s into
  section B (SLIDE_U 6500), the cave-in 20 s into section C (COLLAPSE_U 13300). Test API `chase.speed`,
  `floor`, `camLevel`, `descent`; the bot scales its distances by `speed / 200`. `tests/unit/descent.test.ts`,
  `tests/e2e/descent.spec.ts`.
  `tests/unit/chase.test.ts`, `tests/unit/bear.test.ts`, `tests/unit/cave.test.ts`, `tests/e2e/chase.spec.ts`, `tests/e2e/den.spec.ts`,
  `tests/e2e/cave.spec.ts`.

## Added feathers (2026-12-24, for the 1001-point badge)

Spots picked by the user from the dev overlay (`?play=bear&at=<section>`: z along the tunnel, x across, negative = left
on screen), added in `tools/bear-route.mjs` (in u; `zOf()` turns them into px) and the route regenerated.
`route.spec`'s check of the level's points allows 70–95 (70–85 until then).

- C: gold at z 16915 (u 14495), x −70: in the left lane on the ground, 45 px before the crack at z 16960 (the crack run;
  every crack spans the tunnel, so the lane is free to pick). Taken whether the cat takes off 34 or 58 px before the crack.
