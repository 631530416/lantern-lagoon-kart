# Lantern Lagoon Kart

An original 8-kart browser racer (solo or 2P split-screen): drift corners to charge a turbo, grab
glowing item boxes, take the dirt shortcut, and finish first. Runs offline
from static files; sound is synthesised with WebAudio. MIT licensed.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

## Modes

- **Grand Prix** — 2/3/5 laps against seven rivals on two circuits
  (Lantern Lagoon, Moonmelon Ridge), live position, minimap, standings,
  race clock and best lap.
- **60s Sprint** (Dec 2026 update) — furthest distance in 60 seconds
  wins; HUD shows the countdown and live distance, and your top-5 sprint
  results are saved to a local leaderboard (localStorage) shown on the
  finish screen.
- **2P Split-Screen** (new, Dec 2026 update) — two humans on one keyboard
  plus six AI rivals, each human with their own half of the screen, camera
  and HUD. Pick 2/3/5 laps; the first human home wins the duel, and the
  other gets a 60-second grace period to finish before the result is
  settled. Both humans start side by side on the back row.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Drive |
| Shift (while steering) | Drift — release for a turbo, longer drift = mega turbo |
| Space / E, or click the item slot | Use item |
| Hold mouse | Steer toward the pointer (and accelerate) |
| R | Respawn on the racing line |
| P / Esc | Pause |
| M | Mute |

2P Split-Screen splits the keyboard:

| Player | Drive | Drift | Item | Respawn |
| --- | --- | --- | --- | --- |
| P1 (left) | WASD | Left Shift | E | R |
| P2 (right) | Arrow keys | Right Shift or / | . | , |

Tap the throttle right on **GO** for a rocket start; holding it through the
count-in spins your wheels.

## Layout

```
serve.ts             tiny local static server
game/index.html      the page
game/src/config.js   racers, tracks, items, tuning
game/src/track.js    spline centreline, surfaces, grid, scenery
game/src/kart.js     driving feel: drift, boost, spin-outs, contact
game/src/ai.js       rival drivers
game/src/items.js    item boxes, roulette, projectiles, traps, pads
game/src/audio.js    synthesised engine, music and cues
game/src/input.js    keyboard and mouse
game/src/render.js   world, karts, HUD, menu, finish/leaderboard
game/src/main.js     race state machine (Grand Prix + Sprint + 2P Split)
game/src/versus.js   2P duel rules (pure, unit-testable)
screenshots/         cover screenshots
```

## License

MIT — see `LICENSE`.
