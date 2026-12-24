# Level 2 — the cave "Jaskyňa" (`cave`, `level2.json`)

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Level 2 `src/levels/level2.json` "Jaskyňa" (ADR 0010): 288 cols, `cave` tile style (sections A–G); 0–29 entrance (the slide rock at cols 0–10, spawn col 10, first stalactite), 30–61 hedgehog + stalactites + pit 52–55, 62–97 chasm 66–84 (platform row 13, limestone crumbles,
  ledge 85–88, snake 92–95). Tuned 2026-12-11 (`route.spec` "level 2", seven tests, one per section):
  C 98–137 the bats (40 columns put in at col 98): a block hanging from the ceiling to row 8 over cols 103–108 with one bat
  (roost col 105.5 row 9) over flat floor, a yarn ball up at col 112.5 row 12.5 (every difficulty, 2026-12-20; levels.spec's
  restart takes it), then a low corridor (the ceiling down to row 8, cols 115–134) with a bat at 118.5,
  pit 121–122 (silver over it) and a pair at 126.5 / 129.5; a bat wakes only within `BAT.TRIGGER_BELOW` of its roost, so
  cave bats need a low ceiling.
  D 138–173 the stalactite hall (36 columns put in at col 138): stalactites at uneven gaps over the floor (141.5, 143.5,
  144.5, 147.5; ceiling down to row 9), then pit 151–166 crossed on a moving platform (`platforms[1]`, 4 tiles, row 13)
  under stalactites at 155.5 / 157.5 (a pair) / 162.5 (ceiling down to row 8): the platform carries the cat under them, so
  it dodges along the platform (the route bot runs to the end farthest from where one will land).
  E 174–220 the cave-in (a rock wall from the ceiling down to row 12 over cols 179–184 leaves a passage two tiles high,
  plugged at its mouth by a `boulder` (cols 179–180, Tiled string property `look` 'cave' = `BOULDER.CAVE_ART`,
  `tools/dawn.mjs` `boulder-cave`): three claws or no way on; three blue feathers behind it) and the roots (cliff 195–206
  only via the root at col 193, a secret room inside it at cols 201–206 rows 12–14 entered from the floor on its right (a big cat too since 2026-12-20), root
  over pit 211–216).
  F 221–258 snake, yarn 233.5 (easy only since 2026-12-20: Tiled `difficulty` 'easy', `respawn`), pit 236–239, stalactite corridor 244–256 (a pillar from its ceiling down to row 12 over cols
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
  Checkpoints at 61, 98, 138, 174, 221, 259 (none in the entrance; yarn balls at col 112.5, every difficulty, and 233.5, easy only). In cave maps, floors use the block's top + middle rows and ceilings/overhangs the middle + bottom rows:
  the bottom row hangs stalactites (transparent below), so never put it at the bottom of a floor.

## Added feathers (2026-12-24, for the 1001-point badge)

`level2.json` has no generator: the Tiled JSON is edited. The cave now holds 110 feather points (106 before).

- F: the blue feather over the hedgehogs (id 59, x col 266.0, row 11.5; on the grid cols 265/266) made silver (`value` 5).
