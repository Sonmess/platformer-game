# Level 7 — up the hill (`hill`, `hill.json`)

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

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
