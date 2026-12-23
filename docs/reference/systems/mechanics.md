# Platformer mechanics: feathers, yarn, meow, claw, enemies, moving / crumbling platforms, climbing, stalactites, secret rooms

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Feathers are the collectible ("coin" in code: `Coin`, `state.coins`, `coin:collect`). Tiled points of type
  `feather` with an int property `value` (1 blue, 5 silver, 10 gold; `FEATHERS` in constants). `state.collect(value)`
  adds `points`; every `COIN.LIFE_EVERY` (50) points give a lost life back (`life:gain`). The HUD shows points,
  the results "Pierka: points/pointsTotal". Pickup box: `COIN.HITBOX` 14 px square on the point (2026-12-23, was 10:
  as wide as the art, after children's playtests); the river's `RIVER.FEATHER` 22 × 22 and the bear's run's
  `CHASE.FEATHER` 20 × 20 (across × along) grew 2 px a side with it.

- Yarn ball (Tiled point `yarn`, `src/entities/Yarn.ts`): `Player.grow()` makes the cat `big` (sprite × `POWER.BIG_SCALE`,
  hitbox unchanged). `Game.killPlayer()` turns a non-pit hit on a big cat into `Player.shrink()` (no life lost,
  invulnerable `POWER.HURT_INVULNERABLE_MS`, `player:shrink`); a pit always kills; a respawn starts small. On the sled (2026-12-22) a crash into a pit's far side (a wall with
  no ground under the sled) kills a big cat too: `Game.crashSled()` → `killPlayer('crash', fatal)`. Effects
  scale around `player.baseScale` (squash/stretch, the grow/shrink flicker), so they never reset a big cat to 1.
  A yarn with the bool `respawn` (2026-12-20, `LEVEL.YARN_RESPAWN_PROPERTY`) is put back at each respawn if it was taken
  (`Game.yarnRespawns`): the one before the owl's arena, so every try at the fight can start big.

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
  - To see frame-rate problems locally, launch Chromium with `--disable-gpu-vsync --disable-frame-rate-limit`.

- Climbing (`src/core/climb.ts`, pure, unit-tested; `src/entities/Climbable.ts` draws them): Tiled rectangles of type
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
  while the cat is really inside (not just touching). A big cat (yarn ball) gets in too: the `tight` property (a zone at
  level 2's entrance that stopped a big cat) was removed 2026-12-20 at the user's wish.
  Treasures (`src/entities/Treasure.ts`, Tiled point `treasure`, a golden fish) sit at `DEPTH.TREASURE` (behind the
  tilemap, so the fake rock hides them); `state.treasures`/`treasuresTotal` per level, ids `<map>:<n>` saved with
  `saveFound()` under `PROGRESS.TREASURES_KEY`. Events `secret:reveal`, `treasure:collect`; test API `treasures`, `secrets`.

- Crumbling platforms (`src/entities/CrumblePlatform.ts`, Tiled type `crumble`, width = tiles): the phases live in
  `Crumble` (`src/core/crumble.ts`, pure: solid → shaking → falling → gone → solid). The body never moves; only
  the image shakes, falls and fades, and the collider's process callback skips it once it is not `solid`. Standing
  goes through the same `Player.standOnPlatform()` (any `Rideable`). `Game` resets them all when the cat
  respawns. Their look is a strip of their own (`ASSETS.CRUMBLE_TILES`, from `tools/tiles.mjs`), never the ground tiles.
