# Level 7 — up the hill (`hill`, `hill.json`)

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Up the hill (M15, ADR 0021): level 7 (`id` 'hill', map key `hill` = `src/levels/hill.json`, written by
  `node tools/hill-map.mjs` (the layout lives in the script), treasure ids `hill:<n>`), a platform level played in `Game`
  between the river and the dawn (8); `PROGRESS.INSERTED` version 4 (at 7) moves saves of the dawn on. The map (step 10;
  since 2026-12-18 250 × 63, twice as long: the checkpoints at cols 45, 115 and 180 gone, two stretches where the owl hunts
  the cat put in, crows, the wind in four places, the ravine with a vine in the wind before the summit; checkpoints 85, 122, 157, 210 = dev sections B–E; what kills: the owl,
  the crows, the hedgehog, the snake and the spikes in C's pit and the ridge's gaps; gaps 3 columns wide, their far side at most 3 rows
  over their floor). Section A: 0–43 jetty, foot (flat cols 8–29, row 61), two steps under spruces · 44–85 the owl waiting on a dry tree (col 50, scene `owl-wake`, below), hedgehog 48–52, trunk
  col 53, the clearing (row 50, spruce 57–63) and the long run on to col 76 (crow over it at row 48, cols 66–75), gap
  77–79 in the wind (cols 72–82, against the cat), platform row 49 with a spruce (82–88; checkpoint 85 under it, out of the
  owl's sky) · B: 86–109 gap 93–95 with an up-and-down crow (col 94), platform row 48 with a spruce (97–103), step row 46;
  110–122 the rock wall: vine col 111,
  ledges rows 39 / 33, the crack (secret, entrance left) to the fish, thick overhang rows 27–30, lift cols 109–110 · C:
  122–157 the pit 132–134 (floor row 30, Tiled `spikes` on it: a fall is the end; jumped from the wall's top, row 27 to
  col 131, up onto the scree floor, row 25 from col 135; until 2026-12-22 crumbles over a 4-wide hollow 131–134 that a
  cat could not climb out of), zigzag ledges (the cover from the owl; the first, cols 126–132, at row 22 since
  2026-12-22 so the jump over the pit does not bump into it), yarn col 143, snake 149–153 · D: 157–209 the high meadow (row 19, crow over
  160–167 at row 17; gap 171–173 with an up-and-down crow, col 172; platform row 18 with a spruce 177–183; gap 187–189 in
  the wind (cols 183–196, against the cat, `offset` 1800); row 17 with a crow over 191–199 at row 15), the steps to the
  ridge (spruce 203–209) · E: 210–249 the ridge (owl, wind 212–226 over two gaps with spikes on their floors, Tiled
  `spikes` as in level 1: a fall is the end), off it into the ravine (cols 227–235, floor row 22), up its far wall on the
  vine at col 235 (rows 13–22) in the wind (cols 227–235, rows 8–22, `offset` 2000: a gust tears the cat off the vine,
  below), the summit (row 13 from col 236): scene cols 237–238, the dry tree col 240, props `snow` / `snow-small` and
  `sign` at col 243.6 (the same old signpost the sled ride starts by, drawn in tools/hill.mjs as `sign` because the key
  `signpost` is the sled's; place `signpost` col 242.7), goal 245–247, the drop at 248–249. Owl skies: 55–83 (rows 34–53),
  88–116 (rows 18–53: on to the wall and up it), 124–155 (rows 6–30, the scree: since the 2026-12-18 playtest, the owl
  never came between C and D), 159–209 (the meadow and the steps), 211–221 the ridge.
  `route.spec` "level 7 (the hill)" (A–E, a test per section; C jumps the pit from col 131.4; the winds waited out too; bot `guard(on)` meows at every owl warning, the crows
  waited out: `crowUp` / `crowLeftOf` / `crowRightOf`); `levels.spec` restarts it from the results (`RESTARTS`, 3×).
  The owl waiting at the slope's foot (2026-12-18): Tiled `owl-perch` named 'owl-wake' with bool `perched`
  (`HILL.OWL.PERCHED_PROPERTY`) on the dry tree at col 50 (`HilltopOwl`, one per `owl-perch`, its cues
  `<name>-land|hoot|off`; `Game.hillOwls`, `hilltopOwl` = the one named 'owl', null since the hilltop's owl went on 2026-12-18); landing on the slope (Tiled `scene` cols
  44–46, `landing`) plays `owl-wake`: cue `owl-wake-hoot`, line `owlAgain` (owl, sly), cue `owl-wake-off` (it flies off
  up the hill). The owl's strikes do not wait for it (the skies are all past it). Test API `hillOwls`; landmarks
  `WAKE_PERCH` (`OWL_PERCH` = the hilltop's, null now). Tall (step 2): `PlatformLevelDef.tall` → `CameraRig` leads vertically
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
  cue `owl-far` (`owl:hoot`) → lines `hillHigh` / `hillGuard`. `PlatformLevelDef.firefly: 'farewell'`: the firefly is perched on the
  lantern only while the opening plays, otherwise (`?play`, a skip) `leave(…, true)` = gone at once; phases `leaving`
  (`FIREFLY.LEAVE`, fades) and `gone` (no light, no flash, `snapTo` ignored); test API `firefly.fade`. The dawn starts on
  the ground (cols 0–8 of level5.json solid, no `boat` place): entrance `exit-hilltop.png` (tools/exit.mjs `hilltop`, on
  the floor, no `at`; replaced by `dawn-slide.png` on 2026-12-19), opening `dawn-home` (sniff + `smellHome`, no boat; since 2026-12-19 a slide down the dewy bank first, see dawn.md; `jetty-home` is gone). Tests in
  `levelscenes.spec`, `levels.spec`, `cutscene.test`, `firefly.test`.
  The owl's attack (step 4): Tiled rectangles `owl-sky` (`LEVEL.OWL_SKY_TYPE`; on the map: see above) → `src/entities/OwlStrike.ts` (greybox; not in `enemies`, no claw) over `OwlStrike` in
  `src/core/owlStrike.ts` (pure: away → circling → departing → warning → locked → swooping → leaving → resting; `aimPoint()` leads the
  cat by `leadS` = LOCK + SWOOP/2 on the surface there (climbing: along the vine); `swoopAt()` a parabola from behind,
  lowest at the target halfway; `sweptHits()` samples the way since the last step), tuning `OWL_STRIKE`.
  `Game.updateOwlStrike()`: active = cat in a zone, in control, not in a scene; busy = down, in a scene, level over; a
  hit = `killPlayer('owl')`; any meow = `scare()` (departing / warning / locked only); `respawnPlayer()` → `reset()`
  (away `RESPAWN_MS`). **Reworked 2026-12-22** (playtest: "it looks about to come, then vanishes"; cause: under a spruce or
  a ledge it warned a full second, then gave up at the lock and faded on the spot, 3 of 3 times at such spots) on the
  model of the dawn boss's swoop (dawn.md): after `PAUSE_MS` it picks its side (`side()`: behind the cat = `facing` if
  that line of attack is clear, else the front; covered both ways = it keeps circling, no attack), hoots and flies up off
  the view to the swoop's start (`departing`, `DEPART_SPEED` 300, at most `DEPART_MAX_MS`; it grows from far to near
  over `LOOK.GROW_MS`), waits there following the start as the aim moves (`warning`, `WARN_MS`; the side never changes),
  locks (cover checked again: the cat ran under cover = it gives up) and swoops; once locked only `busy` calls it off
  (leaving the zone does not). `comingFrom` = the owl itself (departing, warning, locked, the swoop's way in, and leaving
  an attack it called off, the arrow fading with it). The hill's arrow: `OWL_STRIKE.LOOK.TELL` (eyes × 1.5 on a warm
  halo, pointer just outside it, side inset `TELL.INSET_PX`); the boss keeps `LOOK.ARROW` / `ARROW_INSET_PX`. Shared with
  the boss: `aimPoint()`, `swoopAt()`, `edgeArrow()` (unchanged). Events `owl:warn` (sfx hoot, now on `departing`) |
  `lock` | `strike` | `miss` | `scare` (`owl:swoop` is level 1's owl). Test API `owlStrike`, `setOwlSky(zones)` (specs put
  their own zone over the flat foot, cols 8–29 row 61); landmarks `OWL_SKY`. Hill specs that stand in a zone longer
  than `PAUSE_MS` get attacked: keep test spots out of them. `tests/unit/owlStrike.test.ts`, `tests/e2e/owlstrike.spec.ts`.
  Cover (step 5): at the lock `StrikeInput.clear(from, to)` (Game: `lineClear()` over colliding ground tiles + Tiled
  `cover` rectangles = `Game.covers`, spruces at `DEPTH.FOREGROUND` since step 8) checks the straight line from the swoop's
  start (behind and above) to the target; blocked = `leaving` with `gaveUp`, event `owl:give-up` (sfx screech). On the map
  (step 10; 2026-12-18; since 2026-12-22 a cat under cover is not attacked at all, see above): seven covers (two at the foot outside the owl's zones, cols 57–63 in the clearing, 82–88 and
  97–103 on the way to the wall, 177–183 on the meadow, 203–209 on the steps), the overhang over the wall's second ledge
  (`owlstrike.spec` stands at col 115.5 row 33). Landmarks `SPIKES`. The edge arrow:
  `comingFrom` (swoop start while warning / locked, the owl while swooping) → `edgeArrow()` (view px, `ARROW_INSET_PX`),
  a screen-fixed triangle; on the top edge it stands `ARROW_INSET_TOP_PX` down, under the HUD row (step 11; `owlstrike.spec`
  checks it stays clear of the touch buttons). Test API `owlStrike.gaveUp`, `arrow`, `covers`; landmarks `COVERS`. `owlstrike.spec` has a
  `patrol()` bot over the foot (runs away from the mark at every lock, or stops when the mark is ahead and there is no room / meows at every warning).
  Look and sound (step 6): the boss's side owl sheet (tools/dawn.mjs) has two more frames at its end, `swoop` (9) and `far`
  (10); `strikeLook()` (pure) picks frame / scale (`LOOK.FAR` 1 behind the terrain while it circles → `LOOK.NEAR` 2 as it departs, in front from the warning on) /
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
  `CALM_MS` warns at once); landmarks `WINDS`. The ridge has gaps (floor row 16, spikes on it since 2026-12-18) at cols 215–217 and
  222–223 under the zone (cols 212–226, blowing left); three more zones since 2026-12-18 (cols 72–82, 183–196 and the
  ravine's 227–235, all left). Specs read the ridge's as `winds[2]`, the ravine's as `winds[3]`. A gust tears a cat off a
  vine (2026-12-18; never off a trunk): pure `blowsOffVine(kind, strength, WIND.VINE.BLOW_OFF)` in src/core/wind.ts, checked
  in `Game.updateWinds()` → `Player.blowOff(dir)` (lets go, `how` 'wind' in `player:let-go` / test API
  `climb.lastLetGo`, flung `WIND.VINE.KICK_SPEED` along the wind; then the air push). `tests/unit/wind.test.ts`, `tests/e2e/wind.spec.ts`.
  Look and sound (step 8): tiles `hill` / `crumble-hill` (tools/tiles.mjs: layered rock under turf, reddish scree),
  `HILL_PARALLAX` (tools/parallax.mjs `hill-sky` night over ridges, `hill-sky-dawn` fading in by height, its top = the dawn's
  sky colour; `hill-far` valley + river + mist, `hill-mid` pine slopes, `hill-near` rocks and heather; drawn in first light,
  `tint` darker at the foot → `tintTo`; screen-tall, no fills), music `AUDIO.HILL_MUSIC`. Props from `node tools/hill.mjs`
  (→ `public/assets/own/hill/`, `HILL`): Tiled points `prop` (`LEVEL.PROP_TYPE`, name = art in `HILL.PROPS`, bool `front`)
  → `placeProp()` in `src/entities/Props.ts`; each `cover` gets a spruce (`Cover`, art for a 7 × 3-tile zone standing on
  its bottom, see-through while the cat's centre is inside). The dry tree (`dead-tree`) on the summit at col 240 (the owl landed on it until
  2026-12-18; another one at the slope's foot, col 50, where the owl waits). Test API `props`, `coverArt`; landmarks `PROPS`; `tests/e2e/hilllook.spec.ts`.
  The story (step 9): story scene `hill` before it (`StorySceneDef.lift` raises the backdrop's layers, `Parallax.lift()`:
  a tall level's land sits low). Waiting birds: Tiled `bird` with bool `waits` + string `next` (`BIRD_PROP.WAIT`, pure
  `BirdWait` / `flightMs()` in birdFlight.ts): it chirps once the cat is near and flies to the `next` bird's perch, which is
  there only from then on (`PerchBird.next`; a bird named as a `next` starts away); bool `down` = `LEAVE_DOWN`. The
  last waiting bird (`wait-3`, the meadow's boulder) flies off up the hill on its own (`leaveDx` / `leaveDy`, since
  2026-12-18). The hilltop scene `hill-top` (Tiled `scene` cols 237–238, `landing`; place `summit`; since 2026-12-18 no
  owl and no line about the smoke, it leads into the sled ride): walk to the place `signpost`, cue `smoke`
  (`src/entities/ChimneySmoke.ts`, Tiled point `smoke` = `LEVEL.SMOKE_TYPE`, `HILL.SMOKE`: particles with the scroll
  factor of `hill-far`, depth just over it, the point is where it shows with the camera at the right end), the bird
  `hill-top` (`arrives`, `down`; its point on the sign's top board) in / chirp, line `hillSign` (the cat reads the sign:
  „Tadiaľto domov.“), chirp / off (down the far side), walk into the goal after it (the level ends). The ridge drops
  to row 16 at cols 248–249. Test API `hilltopOwl`, `smoke`, `birds[].wait`; landmarks `BIRDS`, `OWL_PERCH`, `SMOKE`;
  `tests/e2e/hilltop.spec.ts`. Hill specs that walk near a waiting bird see it fly off. Hill specs that teleport up and read
  the owl's circling height wait for the camera first (the owl circles near the view's top).

## Added feathers (2026-12-24, for the 1001-point badge)

Spots picked by the user on the dev grid (`?play=hill&at=<section>`, G), added in `tools/hill-map.mjs` at the cell's
centre (`feather(col + 0.5, row + 0.5, value)`) and the map regenerated. The hill now holds 112 feather points (102 before).

- E: gold col 230 row 12, over the ravine at the ridge's height: a full jump off the ridge's end (col 226) in calm air
  takes it; in a gust or with a short hop the cat falls short into the ravine (its floor, no death: the way on anyway).
