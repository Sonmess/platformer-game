import Phaser from 'phaser';

// Gameplay emits; effects, audio and HUD subscribe. Names use `domain:action`.
// Subscribers must unsubscribe on Phaser.Scenes.Events.SHUTDOWN.
export const EV = {
    PLAYER_JUMP: 'player:jump',
    PLAYER_LAND: 'player:land',
    PLAYER_MEOW: 'player:meow',         // MeowWave & { cooldownMs }
    PLAYER_CLAW: 'player:claw',         // ClawSwipe & { cooldownMs }
    PLAYER_GRAB: 'player:grab',         // { x, y, kind } (took hold of a vine or trunk; x, y = the paws)
    PLAYER_CLIMB_STEP: 'player:climb-step', // { x, y, kind } (every CLIMB.STEP_PX climbed)
    PLAYER_LET_GO: 'player:let-go',     // { x, y, kind, how } (how: 'jump' | 'top' | 'drop' | 'ground' | 'end')
    SLED_BOARD: 'sled:board',           // { x, y } (the cat sits on the sled: the start of the sled ride, a respawn; M16)
    SLED_TAKEOFF: 'sled:takeoff',       // { x, y, vx, vy } (off an edge, a kicker or into a pit: flying)
    SLED_LAND: 'sled:land',             // { x, y, impact, hard } (impact = px/s into the slope; hard = it lost speed)
    SLED_BRAKE: 'sled:brake',           // { x, y } (the brake goes on while the sled moves)
    SLED_JUMP: 'sled:jump',             // { x, y } (a jump with the sled, step 4)
    SLED_DUCK: 'sled:duck',             // { x, y } (↓: the cat lies low)
    SLED_STUMBLE: 'sled:stumble',       // { x, y, kind } (a bump: slower, the cat wobbles)
    SLED_CRASH: 'sled:crash',           // { x, y, kind } (into a thing or a wall; kind 'wall' for a wall; then player:die or player:shrink)
    SLED_SURFACE: 'sled:surface',       // { x, y, kind } (onto another surface, step 6; kind null = back on snow)
    SLED_STOP: 'sled:stop',             // { x, y } (the sled stops dead in the leaves at the foot and the cat flies off, step 10)
    SLED_SWISH: 'sled:swish',           // { x, y, speed, snow } (every SLED_SOUND.EVERY_PX the sled runs on the ground, step 9)
    SNOWCAP_SHAKE: 'snowcap:shake',     // { x, y } (the branch shakes: the snow will fall)
    SNOWCAP_DROP: 'snowcap:drop',       // { x, y }
    SNOWCAP_LAND: 'snowcap:land',       // { x, y } (a pile on the track; a hit on the cat is sled:stumble with kind 'snow')
    CROSSER_ENTER: 'crosser:enter',     // { x, y, kind } (an animal runs out onto the sled track, step 7)
    CROSSER_FLEE: 'crosser:flee',       // { x, y, kind, scared } (off it leaps: scared by a meow, or bumped: then sled:crash)
    PLAYER_DIE: 'player:die',           // { x, y, cause, lives } (lives left after this death)
    GAME_OVER: 'game:over',             // { coins, coinsTotal, timeMs }
    LIVES_CHANGE: 'lives:change',       // { lives }
    PLAYER_RESPAWN: 'player:respawn',   // { x, y }
    CHECKPOINT_REACH: 'checkpoint:reach', // { x, y }
    COIN_COLLECT: 'coin:collect',       // { x, y, value, kind, coins, coinsTotal, points } (a feather)
    LIFE_GAIN: 'life:gain',             // { x, y } (enough points for a life back)
    PLAYER_GROW: 'player:grow',         // { x, y } (picked up a yarn ball)
    PLAYER_SHRINK: 'player:shrink',     // { x, y, cause } (hit while big: no life lost)
    LEVEL_COMPLETE: 'level:complete',   // { coins, coinsTotal, deaths, timeMs }
    ENEMY_SCARE: 'enemy:scare',         // { x, y, kind }
    ENEMY_RECOVER: 'enemy:recover',     // { x, y, kind }
    ENEMY_FLEE: 'enemy:flee',           // { x, y, kind, dir } (clawed: leaves the level until it restarts)
    SNAKE_WARN: 'snake:warn',           // { x, y } (stops and puffs up its hood: a spray is coming)
    SNAKE_SPRAY: 'snake:spray',         // { x, y, radius, ms } (the poison cloud: centre, radius, how long it hurts)
    STALACTITE_SHAKE: 'stalactite:shake',   // { x, y } (top centre; the warning before it falls)
    STALACTITE_FALL: 'stalactite:fall',     // { x, y }
    STALACTITE_SHATTER: 'stalactite:shatter', // { x, y } (where it landed: its tip on the floor)
    BAT_SWOOP: 'bat:swoop',             // { x, y } (a bat wakes on its branch: it swoops a moment later)
    SECRET_REVEAL: 'secret:reveal',     // { x, y } (the cat stepped into a secret room for the first time this life of the level)
    TREASURE_COLLECT: 'treasure:collect', // { x, y, id, firstTime } (a golden fish; firstTime = never found before)
    CRUMBLE_SHAKE: 'crumble:shake',     // { x, y, width } (top-left corner)
    CRUMBLE_FALL: 'crumble:fall',       // { x, y, width }
    CHASE_JUMP: 'chase:jump',           // { x, z } (the running cat jumps; x across, z along the tunnel, M13)
    CHASE_LAND: 'chase:land',           // { x, z } (back on the floor)
    CHASE_STUMBLE: 'chase:stumble',     // { x, z, close, kind } (the cat trips and slows; close = the bear is close now; kind: pebbles | root | null)
    CHASE_CAUGHT: 'chase:caught',       // { x, z } (the bear has the cat; followed by player:die or player:shrink)
    CHASE_CHECKPOINT: 'chase:checkpoint', // { z } (a checkpoint passed: it lights up, the run goes on from there)
    CHASE_CRASH: 'chase:crash',         // { x, z, cause } (into a boulder, or a stalactite fell on the cat; then player:die or player:shrink)
    CHASE_ESCAPE: 'chase:escape',       // { x, z } (the cat runs out of the cave mouth at the run's end, M13 step 10)
    CHASE_FALL: 'chase:fall',           // { x, z } (into a crack: a life, even for a big cat; then player:die)
    CHASE_STALACTITE: 'chase:stalactite', // { x, z, phase } (a stalactite in the tunnel: shaking (its shadow shows), falling, shattered)
    CHASE_SLIDE: 'chase:slide',         // { x, z, ms } (the floor breaks into the chute: the cat slides down it for about ms, M13 step 12)
    CHASE_SLIDE_END: 'chase:slide-end', // { x, z } (at the chute's bottom: running again, faster)
    CHASE_COLLAPSE: 'chase:collapse',   // { x, z } (the ceiling caves in behind the cat; then bear:roar; faster from here)
    CHASE_ROCKFALL: 'chase:rockfall',   // { x, z, size } (a rock of the cave-in hits the floor near the cat; looks only)
    BEAR_ROAR: 'bear:roar',             // { x, z, gap } (the bear lunges with a roar; looks only; also its roar in the den)
    BEAR_SNORE: 'bear:snore',           // { x, z } (the bear asleep in its den, M13 step 8); { x, y, loudness } from level 2's tunnel
    CAVE_BATS: 'cave:bats',             // { x, z, count } (bats take off or a flock goes by in the run's tunnel, M13 step 9)
    CAVE_DRIP: 'cave:drip',             // { x, z } (a drop of water lands near the running cat)
    BEAR_STEP: 'bear:step',             // { x, z, gap } (a heavy paw hits the ground: every CHASE.SOUND.STEP_EVERY_PX the bear runs)
    BOAT_HOP: 'boat:hop',              // { x, z } (the boat jumps, e.g. over a log; x across, z along the river)
    BOAT_LAND: 'boat:land',             // { x, z } (back on the water)
    BOAT_CRASH: 'boat:crash',           // { x, z } (into a rock or log; followed by player:die or player:shrink)
    BUOY_PASS: 'buoy:pass',             // { x, z } (a buoy passed: its lantern lights, it is the new checkpoint)
    BOAT_FALL: 'boat:fall',             // { x, z } (over the brink of the waterfall)
    BOAT_PLUNGE: 'boat:plunge',         // { x, z } (down at its foot: a big splash, then the faster water)
    BEAVER_DIVE: 'beaver:dive',         // { x, z } (a meow sent it under)
    BEAVER_SURFACE: 'beaver:surface',   // { x, z } (up again, chattering)
    WHIRL_ENTER: 'whirl:enter',         // { x, z } (the boat is caught in a whirlpool's pull)
    BOAT_CAST_OFF: 'boat:cast-off',     // { x, z } (the rope to the mooring post snaps: the ride begins)
    SHORE_ACT: 'shore:act',             // { animal, side, z } (an animal on the bank reached the water: sniffs, drinks…)
    SHORE_SPLASH: 'shore:splash',       // { animal, side, z } (a beaver from the bank leapt into the water)
    OWL_HOOT: 'owl:hoot',               // { side, z } (an owl on the bank hoots as the boat comes)
    OWL_WAKE: 'owl:wake',               // { x, y } (the owl at the end of level 1 wakes and hoots, M12)
    OWL_SWOOP: 'owl:swoop',             // { x, y } (… and dives at the cat)
    OWL_WARN: 'owl:warn',               // { x, y } (the hill's owl hoots and aims at the cat, M15; x, y = the owl)
    OWL_LOCK: 'owl:lock',               // { x, y } (… locks the spot it will swoop through)
    OWL_STRIKE: 'owl:strike',           // { x, y, dir, target } (… swoops; `owl:swoop` is level 1's owl)
    OWL_MISS: 'owl:miss',               // { x, y } (… the swoop missed the cat)
    OWL_SCARE: 'owl:scare',             // { x, y } (… a meow scared it off while it aimed)
    WIND_WARN: 'wind:warn',             // { x, y, dir } (M15 step 7: a gust is coming; the point of its zone nearest the view's centre)
    WIND_GUST: 'wind:gust',             // { x, y, dir } (… and it blows)
    OWL_GIVE_UP: 'owl:give-up',         // { x, y } (… the cat was under cover at the lock: it pulls up, screeching)
    MENU_MOVE: 'menu:move',             // {} (the title menu's selection moved, or the level choice changed)
    MENU_SELECT: 'menu:select',         // {} (an item was chosen: a screen opens or closes, the game starts)
    BOSS_START: 'boss:start',           // { hp } (the cat walked into the arena: the screen locks, the fight is on)
    BOSS_LOCK: 'boss:lock',             // { x, y } (it marks the spot it will dive at: a hoot)
    BOSS_DIVE: 'boss:dive',             // { x, y }
    BOSS_LAND: 'boss:land',             // { x, y, stuck } (it hits the ground; stuck = its talons stay in, the claw can hurt it)
    BOSS_HIT: 'boss:hit',               // { x, y, hp } (a claw hit it; hp = lives left)
    BOSS_DEFEAT: 'boss:defeat',         // { x, y } (its last life: it flees, the walls open)
    BOSS_RESET: 'boss:reset',           // { hp } (the cat died: the fight starts over when it comes back)
    BOULDER_HIT: 'boulder:hit',         // { x, y, hits } (a claw cracked it more)
    BOULDER_BREAK: 'boulder:break',     // { x, y } (the last hit: it bursts and the hidden room is open)
    HOME_DOOR_OPEN: 'home:door-open',   // { x, y } (the cat is at the cottage door: it opens)
    HOME_DOOR_SHUT: 'home:door-shut',   // { x, y } (the cat is inside: the door shuts, the game ends)
    BIRD_CHIRP: 'bird:chirp',           // {} (the blue bird of the story sings, M12; in a level { x, y })
    STORY_GLINT: 'story:glint',         // { x, y } (a scene's `glint` cue: something far off catches the light, M12 step 9)
    CUTSCENE_START: 'cutscene:start',   // { id } (a little scene inside the level takes the cat over, M12 step 4)
    CUTSCENE_END: 'cutscene:end',       // { id, skipped } (the controls are back)
    CUTSCENE_SKIP: 'cutscene:skip',     // { id } (Esc: just before the end)
    SLIDE_START: 'slide:start',         // { x, y } (level 2's opening: the cat comes out of the tunnel onto the rock)
    SLIDE_DUST: 'slide:dust',           // { x, y } (every CUTSCENE.SLIDE.DUST_EVERY_PX of the slide: the cat's feet)
    CUTSCENE_CUE: 'cutscene:cue',       // { id, cue, skipped } (a prop's moment; on a skip the cues left come at once, skipped: true)
    DIALOGUE_SHOW: 'dialogue:show',     // { text, who, mood } (a line in the dialogue box: text = a key of texts().dialogue)
    DIALOGUE_VOICE: 'dialogue:voice',   // { who, mood } (a syllable of the speaker's voice while the line types)
    FIREFLY_FLASH: 'firefly:flash',     // { x, y } (the cat meowed: the firefly's light swells for a moment, M14)
    FIREFLY_SCOUT: 'firefly:scout',     // { x, y, path } (the cat stands still: the firefly flies a path ahead)
    FIREFLY_HOME: 'firefly:home',       // { x, y } (it turns back to the cat: the path is done, or the cat moved)
    FIREFLY_DOUSE: 'firefly:douse',     // { x, y } (a toad's tongue caught it: dark for FIREFLY.DOUSE.DARK_MS, M14 step 6)
    FIREFLY_RELIGHT: 'firefly:relight', // { x, y } (its light comes back after a douse)
    MOTHS_SWARM: 'moths:swarm',         // { x, y } (the firefly came near: the moths fly to it, M14 step 8)
    MOTHS_SCATTER: 'moths:scatter',     // { x, y } (the flash scattered them)
    SPIDER_TWITCH: 'spider:twitch',     // { x, y } (the cat is under it: it drops a moment later, M14 step 7)
    SPIDER_DROP: 'spider:drop',         // { x, y }
    TOAD_AIM: 'toad:aim',               // { x, y } (the firefly came near: the toad puffs up, its tongue comes next)
    TOAD_LICK: 'toad:lick',             // { x, y } (the tongue shoots out)
    WEB_TEAR: 'web:tear',               // { x, y } (the claw tore the web at the night's start, M14 step 10)
    FIREFLY_FREE: 'firefly:free',       // { x, y } (out of the web: it flies with the cat from now on)
    HOLLOW_REVEAL: 'hollow:reveal',     // { x, y } (a flash showed the hollow tree's fish, M14 step 11)
    FIREFLY_STUN: 'firefly:stun',       // { x, y } (the toad of a `cue` zone stunned it: dark until it wakes)
    SWARM_ARRIVE: 'swarm:arrive',       // { x, y } (the firefly's swarm comes at the night's end)
    FIREFLY_PERCH: 'firefly:perch',     // { x, y } (it flies to the boat's lantern)
    FIREFLY_LEAVE: 'firefly:leave',     // { x, y } (it flies home to its swarm at the hill's foot, M15)
    GLOW_KINDLE: 'glow:kindle'          // { x, y, checkpoint } (glowing mushrooms start to glow: the firefly came near, or a night checkpoint)
} as const;

export type DeathCause = 'pit' | 'spikes' | 'enemy' | 'poison' | 'stalactite' | 'crash' | 'bear' | 'boulder' | 'crack' | 'owl';

export const events = new Phaser.Events.EventEmitter();
