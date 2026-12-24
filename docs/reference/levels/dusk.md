# Level 4 — the dusk forest "Les za súmraku" (`dusk`, `level3.json`)

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Level 3 `src/levels/level3.json` "Les za súmraku" (ADR 0011; level 4 since M13): 326 cols, `dusk` tile style; starts at the cave
  mouth (`LevelDef.entrance`: an image on the floor at the left edge), 0–87 (A) the first bat (under a ledge too high to jump
  onto, row 11, cols 14–18, since 2026-12-12; its silver feather on the floor under it), then (20 columns put in at col 33,
  2026-12-12) a thick block over cols 40–46 (rows 10–12: too high to jump onto, too low under it to hop the hedgehog) with a bat
  under it (col 43.5) and a hedgehog patrolling under the bat (cols 40–46): one meow scares both (no feathers under the
  block: the obstacle alone); two silver feathers on the block (cols 42, 44), reached from the trunk (col 70) over floating
  steps (63–65 row 7, 56–58 row 8, 49–51 row 9, a blue feather on each); the hedgehog 58–66, the trunk to a high ledge (yarn
  ball, a bat under it) + pit 80–83. 88–195 (B) the marsh (platform over pit 94–110, crumbles 104–105 row 12 and 107–108
  row 11 with no bat — one there was unfair, ledge 111–114, snake 118–121), then the lift (32 columns put in at col 123,
  2026-12-12): pit 126–150, a lift (`platforms[1]`, 3 tiles, cols 127–129) from the floor (row 15) up to row 6 with a crow
  flying across its way (cols 124–132, row 10: meow at it, turned toward it, or time the ride), a ledge 131–140 (row 6) with a
  hedgehog (132–139; a silver feather over it), crumbles 143–144 (row 9) and 147–148 (row 12) down to the floor (151+); the
  mound 170–180 reached only by the vine at col 168 (secret room 170–173 rows 8–10, entrance left, its fish), a crow
  184–192. 196–291 (C) the bat grove (three canopy ledges 201–205, 209–214, 218–221 with bats under them, pits 206–208 and
  215–217; a vine at col 223 leads up so the canopy feathers can be collected on the way back; `bat.spec.ts` uses its first
  bat), the yarn ball at col 224.5 (where a campfire stood until 2026-12-12; easy only since 2026-12-20: Tiled
  `difficulty` 'easy', `respawn`; specs that need a big cat take the ledge's yarn at col 74.5), then the high road over the big pit (40 columns
  put in, 2026-12-12): a tall trunk at col 229 (rows 5–14) with a crow flying across it (cols 226–232, row 9: climb between
  its passes), pit 231–259 (no way across below), a vine at col 234 (rows 0–9) caught in the jump off the trunk's top, two
  crumbles (238–239 and 243–244, row 7), a ledge 248–254 (row 8, a silver feather) under a bat (col 252.5, under a branch
  251–253 row 1: high enough not to bonk the jump onto the ledge) that hits a cat running on (meow or brake), a jump off its
  end down to the far bank (260+), a hedgehog 268–274. 277–325 (D, 34 columns put in at col 276, 2026-12-12): a campfire
  at col 277, a low canopy (cols 281–305, rows 8–9: no way over it, little room to jump under it) with three bats under it
  (284.5, 291.5, 298.5) and two hedgehogs between them (286–290, 293–298): the meow recharges too slowly for every one —
  meow, brake for a waking bat, back away from a hedgehog, meow again. Then (M14 step 2) the ground runs on to the map's
  end, into the deep woods: `exit-woods.png` (`exit.at: 'mapEnd'`, `front`: the cat fades into the dark gap), goal
  322–324 in the dark, scene `bird-woods` (col 310; the bird flies off into the woods, the cat's line `darkWoods`, it walks
  in; the two blue feathers by it went 2026-12-12: the scene could start first). The lake with the boat (`exit-lake.png`,
  script `boat-bird`) is at the night's end since M14 step 11. Checkpoints 88, 196, 277 (the ones at old cols 54, 128 and
  192 went 2026-12-12). `route.spec.ts` has a "level 4 (the dusk forest)" describe (four tests, one per section; inline bots for the lift —
  waits for its next arrival, turns to the crow and meows — and for the high road — waits at the trunk until the crow is at
  cols 227.5–231.5).

## Added feathers (2026-12-24, for the 1001-point badge)

Spots picked by the user on the dev grid (`?play=dusk&at=<section>`, G); `level3.json` has no generator: a Tiled point at
the cell's centre, put in the objects after the canopy's feathers. The dusk forest now holds 129 feather points (119 before).

- C: gold col 226 row 3, high over the floor left of the tall trunk (col 229, top row 5): up the trunk between the crow's
  passes, then a jump to the left off its top takes it and lands on the floor at ~col 224.6 (the pit starts at 231).
