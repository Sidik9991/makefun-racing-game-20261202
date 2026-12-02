# Duskfall Grand Prix — 3 circuits, 8 cars, 3-lap title chase

A complete top-down racing game for the make.fun bounty
**best-racing-game-20261202-2000**. Three original circuits, three cars that
drive differently, seven AI rivals, three laps, best-lap timing, boost pads,
nitro, drift and a live field that stays close to the flag.

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Sidik9991/makefun-racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Sidik9991/makefun-racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

## The game

- **3 circuits, each with its own shape and character:** Sunset Coast
  (9 turns, 4.1 km — seaside hairpin, long beach straight), Neon Docks
  (12 turns, 4.1 km — container chicanes under the cranes, at night) and
  Alpine Switchbacks (14 turns, 4.2 km — S-curves and hairpins over the pass).
- **3 cars, 3 silhouettes, 3 handling deals:** Vesper GT (balanced coupe),
  Kestrel S (long-nose speedster — fastest on the straights, loose in
  corners), Badger X (chunky rally hatch — grips and launches, tops out early).
- **8-car grid:** you + 7 named rivals (Mara, Juno, Kip, Sable, Rook, Iris,
  Fenn), each with its own colour, racing line and skill, rubber-banded so the
  field stays within ~2 seconds for the whole race.
- **A real race:** 3 laps, chequered start/finish line, checkpoints that stop
  shortcutting, live position (P1–P8), race time, last/best lap, live
  standings with gaps, minimap, speed in km/h, nitro meter.
- **Corners reward braking early:** corner speeds come from measured
  curvature, so the fast line is brake-early, cut in, power out. Handbrake
  (Space) drifts the car with skid marks and smoke; off the road the car
  bogs down; cyan boost pads and Shift-nitro add speed on the straights.
- **Feel:** 3-2-1-GO light countdown, speed lines at pace, camera shake,
  drift smoke, off-track dust, boost flames, and a synthesised engine hum,
  skid noise and lap chimes (WebAudio, no audio files).
- **Controls:** Arrows/WASD drive, Space drift, Shift nitro, P pause,
  R restart, M mute, mouse or 1/2/3 + Enter on the title screen.

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome. No network request, no build step, no libraries — plain ES modules
and canvas 2D. `?shot=cover|corner|finish|docks&seed=7` stages the four
deterministic mid-race frames in `screenshots/`.

## Measured

- Headless logic test (`.tmp/logic-test.mjs`, Node): all 9 track×car
  combinations finish 3 laps, 8/8 cars finish, no interpenetration
  (min gap 29.6 units vs 30-unit collision diameter), race time 65–71 s.
- Screenshots are real renders of this code in headless Chrome, 1280×800,
  all four in-flight with live instruments (see BUILD-STATUS.md, UJI section).

## Structure

- `game/src/config.js` — tuning and constants
- `game/src/tracks.js` — the three circuits (Catmull-Rom centreline, curvature, kerbs, boost pads)
- `game/src/cars.js` — the three player cars and the seven rivals
- `game/src/physics.js` — car physics, lap/checkpoint counting, collisions, positions
- `game/src/ai.js` — the AI drivers (racing line, early braking, rubber-band)
- `game/src/audio.js` — synthesised engine, skid, beeps and chimes
- `game/src/render.js` — track, cars, particles, HUD, minimap, menus
- `game/src/input.js` — keyboard + mouse
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/random.js` — seeded RNG
- `game/src/main.js` — boot, the one loop, screens
- `main.ts` — the kit's hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
