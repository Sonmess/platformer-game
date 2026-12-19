# Level 5 — the night in the deep woods (`night`, `night.json`)

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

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
  `firefly-free` (speaker `firefly`: `ASSETS.PORTRAIT_FIREFLY`, voice `voice-firefly-1..3`; the portrait, `fireflyPortrait`
  in tools/night.mjs, since 2026-12-18 a faceless spirit of light with only two small eyes, frame 1 = its glow swells
  instead of a mouth). Events `web:tear`,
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
