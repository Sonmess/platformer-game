# Story: story scenes between levels, little scenes (cutscenes) inside levels, the dialogue box

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Story (M12, ADR 0018): every level start from the title or the results goes through `startLevel(scene, level, entry)`
  (`src/scenes/Story.ts`); `storyBefore()` (`src/core/story.ts`, pure) puts the `Story` scene first for 'new' / 'next'
  when `STORY.SCENES` has one before that level (texts `texts().story[id]`), never for 'replay' / 'retry' / `?play`.
  `StoryPlayer` types the sentences out (Enter / tap = whole sentence or next, Esc = skip). Test API `story`. The animated shot (step 3): one `BeatDef` per
  sentence in `STORY_SHOTS[id]` (set from `STORY_SETS`, keyframed actors cat/bird/feather, `dark`, `cues` → events),
  drawn by `Story` from `shotAt()` / `actorAt()` / `cuesBetween()`; a sentence lasts at least its beat (`minMs`). zZz over a
  sleeper: `src/systems/Snore.ts` (`SNORE`). Test API `story.shot`. On a touch screen (step 11) a tap = Enter and
  "Preskočiť" (`skipButton()` in tap.ts, `TAP.SKIP`, text `skip`) = Esc: top-right in `Story` (`taps.Story.skip`); in a
  level scene the `Touch` scene drops the cross for that button under the dialogue box (`touch.mode` 'scene',
  `taps.Touch.skip`), only taps begun during the scene count. `language.spec.ts` checks every sentence and line fits. Specs that
  are not about the story call `skipStory(page)` (`tests/e2e/flow.ts`) after starting a level from a screen.
  The epilogue (step 10): `STORY.EPILOGUE` (`StorySceneDef`, before no level) — after the cottage door shuts, Game starts
  `Story` with `{ story: 'epilogue' }`, which leads into `Ending` (set `homecoming`: the cottage + `bowl`, `HOME.BOWL`;
  the cat `cat-eat`, the bird lands on the windowsill). Specs that reach the Ending call `skipEpilogue(page)`.

- Little scenes inside a level (M12 step 4): `Cutscene` in `src/core/cutscene.ts` (pure; steps `CutStep`: wait, pose, face,
  walk, jump, say, camera, cue) returns the cat's keys and the step just started; `Game.startCutscene(id)` /
  `playCutscene()` / `endCutscene()` do each step's side effect (`Player.pose` = an animation instead of its own,
  `CameraRig.look()` / `release()`, `cutscene:cue`, the `DialogueBox` in `src/systems/`). Meanwhile `killPlayer` does
  nothing, `state.timeMs` stands still and the Hud fades out (`state.inCutscene`); Enter hurries a line, Esc / P skips
  (`endOf()` = where the cat ends up; the cues left come with `skipped: true`). Scripts: `CUTSCENES`; lines
  `texts().dialogue`. Dialogue box (`DIALOGUE`): top of the screen (the cat stands near the bottom), the speaker's portrait
  left (`SPEAKERS`: portrait sheet, first frame per mood, mouth open = +1; no name plate), 24px text typing at the story's
  pace, the voice babbling (`dialogue:voice` every `VOICE_EVERY` letters → a random syllable of the speaker's voice).
  Portraits are drawn from shapes in `tools/sprites.mjs` (`catPortrait()`). Started by
  `PlatformLevelDef.opening` (`on`: the entries; `?play` passes `skipOpening`) and Tiled rectangles `scene` (property
  `script`, once a level). Level 1's opening (step 5) `forest-wake` (new game only): the cat asleep in the thicket
  (`PlatformLevelDef.thicket`, drawn on every start), zZz from `Snore` while `player.pose` is `ANIM.CAT_SLEEP` (test API
  `zzz`), wake (`cat-wake`), look round, stretch (`cat-stretch`), the `wake` line. `skipStory()` in flow.ts also
  skips a level opening (`skipOpening()`); `tests/e2e/opening.spec.ts` plays it. Level 1's ending (step 6) `owl-chase`:
  a Tiled `scene` just past the clearing's pit (cols 333–335, rows 13–14) with the bool property `landing`
  (`CUTSCENE.LANDING_PROPERTY`: starts only once the cat stands in it, so the thud of the jump wakes the owl), the owl's line
  `owlPrey` (speaker `owl` in `SPEAKERS`: `portrait-owl` from `owlPortrait()`, voice `voice-owl-1..3`), and a Tiled point `owl`
  → `src/entities/PerchOwl.ts` (its tree `ASSETS.OWL_TREE`, the boss sprite's `sleep` frame, its own `Snore`) over
  `OwlChase` (`src/core/owlChase.ts`, pure: asleep → waking → hooting → awake → diving → braking → leaving → gone), moved by
  the cues `owl-wake` / `owl-dive` (a skipped cue = gone); events `owl:wake` / `owl:swoop`; test API `perchOwl`;
  `tests/e2e/owlchase.spec.ts`. A walk step may go to a named place (`x: 'goal'`, `resolvePlaces()`) and dash (`run` →
  `Player.sprint`). The goal does not count during a scene; it does on the next step after. Level 1's `exit` is the rock with
  the hole (`exit-hole`, `at: 'mapEnd'`, `front`: in front of the cat, no fireflies), drawn over the old tile cave. Test API `cutscene` (`line`), `cutsceneLog`, `hud.shown`, `playCutscene(id, steps?)`; `tests/e2e/cutscene.spec.ts`.
  Level 2's opening (step 7) `cave-slide` (`on: ['new', 'next']`): a `slide` step (`Cutscene.slideAt` = 0..1 down the rock, t²;
  Game puts the cat on it with `Player.slideTo()` — gravity off, sprite tilted, `cat-slide` — and lets it fly off the lip with
  `endSlide()`; the step lasts until it lands) along `PlatformLevelDef.slide` (top/lip in px of the `entrance` image
  `cave-slide`, tools/exit.mjs `SLIDE`), then the `shake` cue + `cat-shake` and two lines. Events `slide:start`, `slide:dust`;
  test API `player.sliding`; `tests/e2e/slide.spec.ts` (also the dawn's slide). The level's spawn (col 10) is where the cat lands.
  Seeds for levels 3–5 (step 9; no story scene before level 5, and level 3's opening has no line: the scene before it speaks):
  openings `dusk-arrive` (level 3: a `place` step puts the cat in the cave mouth, cue
  `emerge` fades it in, cue `glint` sparkles the Tiled `glint` points → `story:glint`) and `dawn-home` (the dawn: since 2026-12-19 first a `slide` step down the
  dewy bank `dawn-slide` (tools/exit.mjs `DAWN_SLIDE`, the same machinery as level 2's, spawn col 8.3 = where it lands), then the `sniff` cue +
  `cat-sniff`; from the boat as `jetty-home` until M15 step 3), both `['new', 'next']`; the dusk forest's Tiled `scene` `bird-woods` (col 310; `boat-bird` until M14). Named places:
  `goal`, `spawn` (`CUTSCENE.PLACE`) and Tiled `place` points by name. The blue bird in a level: Tiled point `bird` (name =
  id; bools `arrives`, `opening`) → `src/entities/PerchBird.ts` over `BirdFlight` (`src/core/birdFlight.ts`), cues
  `<id>:in|chirp|off` (`BIRD_PROP`). A scene whose last step walks / jumps into the goal ends with the level
  (`Cutscene.finishing`); a skip that ends in the goal completes it too. Speaker `bird`; the cat's moods `chatter`, `happy`
  and `SpeakerDef.moodVoice` (`dialogue:voice` carries the mood). Test API `birds`, `cutsceneLog.glints`;
  `tests/e2e/levelscenes.spec.ts`.
  The dawn's owl boss (2026-12-20): two scenes started from code, not from Tiled (`OWL_BOSS.SCENE`; the cutscene unit test
  counts them as played in a level with an `arena`). `owl-arena` once, when the arena first closes (owl `owlArena`, cat
  `catGoHome`; cue `owl-boss-hoot` = the owl's `hoot` pose; not replayed after a death, `Game.bossIntroDone`); `owl-defeat` at
  0 lives: `Game.startBossFinale()` makes two `PerchBird`s in code (`boss-bird` lands on the owl's head, cue `peck` →
  `ANIM.BIRD_PECK`, `bird:peck`, the owl ducks; its `next` = `boss-bird-cat`, which lands in front of the cat), then
  `owlGiveUp`, cue `owl-boss-flee` (→ `boss.flee()`; a skipped scene still lets the owl flee), the cat's `catThanksBird` and
  the bird's chirp. `tests/e2e/boss.spec.ts` plays both.
