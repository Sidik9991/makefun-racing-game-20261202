// Duskfall Grand Prix — boot, fixed-step loop, screens and race flow.
// The modules each own one job (tracks, cars, physics, AI, rendering,
// sound, input, staged screenshots); this file is the glue: it builds a
// race from a track + car pick, steps it at 60 Hz, and paints whatever
// screen the player is on — title, countdown lights, racing, pause,
// or the results table. Staged screenshots (?shot=...) run the same
// race forward under the autopilot and paint one frame.
import { STEP, LAPS } from './config.js';
import { createRandom } from './random.js';
import { TRACK_DEFS, buildTrack } from './tracks.js';
import { PLAYER_CARS, RIVALS, makeCar } from './cars.js';
import { placeOnGrid, racePosition, stepCar, collideCars, formatMs } from './physics.js';
import { driveAI, driveAutopilot } from './ai.js';
import { createRenderer, getTitleLayout, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_PAUSED, SCREEN_RESULTS } from './render.js';
import { stageShot, shotScene } from './shots.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';

// Three seconds of red lights before the field is released.
const COUNTDOWN_MS = 3000;
// One best lap per circuit, kept in the browser between visits.
const BEST_KEY = 'duskfall-grand-prix-best-lap';
// Decorations and the title-screen preview use a fixed seed so the
// menu looks the same every time the game loads.
const PREVIEW_SEED = 11;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const timeParam = Number(params.get('t'));
const shotSeed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : null;
const shotSeconds = Number.isFinite(timeParam) && timeParam > 0 ? timeParam : undefined;

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 800;
const statusEl = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

// Sound needs a user gesture before the browser lets it start; any
// key or click anywhere unlocks it, and the audio module ignores the
// call entirely when there is no gesture yet (headless screenshots).
window.addEventListener('keydown', () => audio.unlock());
canvas.addEventListener('pointerdown', () => audio.unlock());

// The title screen shows all three circuits, so build them once here
// with fixed seeds: their names, lengths and mini-map outlines feed the
// menu cards, and each race re-uses the same outline set.
const titleTracks = TRACK_DEFS.map((def, i) => buildTrack(def, createRandom(101 + i * 17)));
const trackDefs = titleTracks.map((t) => ({ ...t.def, lengthKm: t.lengthKm }));
const trackOutlines = titleTracks.map((track) => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of track.pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const outline = [];
  for (let i = 0; i < track.pts.length; i += 6) {
    const p = track.pts[i];
    outline.push([(p.x - minX) / (maxX - minX), (p.y - minY) / (maxY - minY)]);
  }
  return outline;
});

function loadBest(trackId) {
  try {
    const raw = localStorage.getItem(`${BEST_KEY}:${trackId}`);
    return raw === null ? null : Number(raw);
  } catch (err) {
    return null;
  }
}

function saveBest(trackId, ms) {
  try {
    localStorage.setItem(`${BEST_KEY}:${trackId}`, String(ms));
  } catch (err) {
    // Private mode or no storage: the session best still shows.
  }
}

let trackIndex = 0;
let carIndex = 0;
let screen = SCREEN_TITLE;
let race = null;
let lastBeepSecond = -1;
let lastStatus = '';

// Build a fresh race: the picked circuit, the player in car 7 at the
// back of the grid, seven rivals ahead of them on the other seven
// slots, each rival driving a different player-car body so the field
// reads at a glance. The grid forms two abreast behind the line.
function createRace(pickedTrack, pickedCar, seed) {
  const track = buildTrack(TRACK_DEFS[pickedTrack], createRandom(seed));
  const cars = [];
  const player = makeCar(PLAYER_CARS[pickedCar], 7, 'YOU', true);
  cars.push(player);
  const rivalBodies = [PLAYER_CARS[1], PLAYER_CARS[0], PLAYER_CARS[2], PLAYER_CARS[0], PLAYER_CARS[1], PLAYER_CARS[2], PLAYER_CARS[0]];
  RIVALS.forEach((rival, i) => {
    const car = makeCar(rivalBodies[i], rival.number, rival.name, false);
    car.skill = rival.skill;
    car.offset = rival.offset;
    cars.push(car);
  });
  cars.forEach((car, i) => placeOnGrid(car, track, cars.length - 1 - i, cars.length));
  for (const car of cars) {
    car.lapStartMs = 0;
    car.wobble = 0;
  }
  return {
    track,
    trackIndex: pickedTrack,
    carIndex: pickedCar,
    trackDefs,
    trackOutlines,
    cars,
    player,
    standings: racePosition(cars),
    raceMs: 0,
    countdownMs: COUNTDOWN_MS,
    frame: 0,
    skids: [],
    particles: [],
    message: null,
    bestLapMs: loadBest(track.def.id),
    over: false,
    resultsAtMs: null,
  };
}

// A puff of tyre smoke behind a drifting car.
function spawnSmoke(race, car) {
  const backX = car.x - Math.cos(car.angle) * 14;
  const backY = car.y - Math.sin(car.angle) * 14;
  for (let i = 0; i < 2; i += 1) {
    race.particles.push({
      x: backX + (Math.random() - 0.5) * 14,
      y: backY + (Math.random() - 0.5) * 14,
      life: 700,
      maxLife: 700,
      color: 'rgba(200,200,200,0.8)',
      size: 5 + Math.random() * 5,
    });
  }
}

// Boost flames licking from the exhaust while a pad is active.
function spawnFlame(race, car) {
  const backX = car.x - Math.cos(car.angle) * 18;
  const backY = car.y - Math.sin(car.angle) * 18;
  race.particles.push({
    x: backX + (Math.random() - 0.5) * 8,
    y: backY + (Math.random() - 0.5) * 8,
    life: 260,
    maxLife: 260,
    color: Math.random() < 0.5 ? '#29e6ff' : '#ffb347',
    size: 4 + Math.random() * 4,
  });
}

// Advance the whole race one fixed step. `driveInput` steers the
// player; when it is null (staged screenshots) the autopilot drives
// every car, so the frame is a real race under the real rules.
export function stepRace(race, dt, driveInput) {
  race.raceMs += dt * 1000;
  race.frame += 1;
  for (const car of race.cars) {
    car.prevX = car.x;
    car.prevY = car.y;
    const drive = car.isPlayer
      ? (driveInput ?? driveAutopilot(car, race.track))
      : driveAI(car, race.track, car.skill, car.distance - race.player.distance, Math.random);
    const event = stepCar(car, race.track, drive, race.raceMs, dt);
    if (event === 'lap' && car.isPlayer) {
      race.message = { text: `LAP ${car.lap}/${LAPS}`, sub: formatMs(car.lastLapMs), until: race.raceMs + 1800 };
      audio.lapChime();
    }
    if (event === 'finish' && car.isPlayer) {
      const pos = racePosition(race.cars).findIndex((c) => c === car) + 1;
      race.message = { text: 'FINISH!', sub: `P${pos} — ${formatMs(car.finishMs)}`, until: race.raceMs + 2600 };
      audio.fanfare();
      if (car.bestLapMs !== null && (race.bestLapMs === null || car.bestLapMs < race.bestLapMs)) {
        race.bestLapMs = car.bestLapMs;
        saveBest(race.track.def.id, car.bestLapMs);
      }
    }
    if (car.drift) {
      race.skids.push({ x1: car.prevX, y1: car.prevY, x2: car.x, y2: car.y, life: 1 });
      spawnSmoke(race, car);
    }
    if (car.boostMs > 0) spawnFlame(race, car);
  }
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      collideCars(race.cars[i], race.cars[j]);
    }
  }
  for (const skid of race.skids) skid.life -= dt * 0.25;
  race.skids = race.skids.filter((s) => s.life > 0).slice(-400);
  for (const p of race.particles) p.life -= dt * 1000;
  race.particles = race.particles.filter((p) => p.life > 0).slice(-300);
  race.standings = racePosition(race.cars);
  if (!race.over && race.cars.every((c) => c.finished)) {
    race.over = true;
    race.resultsAtMs = race.raceMs + 1200;
  }
}

// Light the countdown for the current picks. The race seed changes
// every start so no two races share the same decorations.
function startRace() {
  const seed = shotSeed ?? (Date.now() % 100000);
  race = createRace(trackIndex, carIndex, seed);
  screen = SCREEN_COUNTDOWN;
  lastBeepSecond = -1;
  audio.unlock();
  audio.click();
}

// Title-screen picks. Clicking a card or pressing its key rebuilds the
// preview race behind the menu, so the circuit and car on show are
// always the ones you would race.
function pickTrack(i) {
  if (i === trackIndex) return;
  trackIndex = i;
  race = createRace(trackIndex, carIndex, PREVIEW_SEED);
  audio.click();
}

function pickCar(i) {
  if (i === carIndex) return;
  carIndex = i;
  race = createRace(trackIndex, carIndex, PREVIEW_SEED);
  audio.click();
}

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

function handleTitleInput() {
  if (input.pressed('Digit1')) pickTrack(0);
  if (input.pressed('Digit2')) pickTrack(1);
  if (input.pressed('Digit3')) pickTrack(2);
  if (input.pressed('ArrowUp')) pickTrack((trackIndex + 2) % 3);
  if (input.pressed('ArrowDown')) pickTrack((trackIndex + 1) % 3);
  if (input.pressed('ArrowLeft')) pickCar((carIndex + 2) % 3);
  if (input.pressed('ArrowRight')) pickCar((carIndex + 1) % 3);
  if (input.pressed('Enter')) {
    startRace();
    return;
  }
  let point;
  while ((point = input.click()) !== null) {
    const layout = getTitleLayout();
    let used = false;
    for (const card of layout.tracks) {
      if (inside(point, card)) {
        pickTrack(card.index);
        used = true;
      }
    }
    for (const card of layout.cars) {
      if (inside(point, card)) {
        pickCar(card.index);
        used = true;
      }
    }
    if (!used && inside(point, layout.start)) startRace();
  }
}

// One line for screen readers, updated only when it changes.
function updateStatus() {
  let text = '';
  if (screen === SCREEN_TITLE) {
    text = `Duskfall Grand Prix title screen. ${trackDefs[trackIndex].name}, ${PLAYER_CARS[carIndex].name}. Press Enter to race.`;
  } else if (screen === SCREEN_COUNTDOWN) {
    text = `Starting on ${trackDefs[trackIndex].name} in ${PLAYER_CARS[carIndex].name}.`;
  } else if (screen === SCREEN_RACE || screen === SCREEN_PAUSED) {
    const pos = race.standings.findIndex((c) => c === race.player) + 1;
    text = `Lap ${Math.min(race.player.lap, LAPS)} of ${LAPS}, position ${pos} of ${race.cars.length}, ${Math.round(Math.abs(race.player.speed) * 0.55)} kilometres per hour.`;
    if (screen === SCREEN_PAUSED) text = `Paused. ${text}`;
  } else if (screen === SCREEN_RESULTS) {
    const pos = race.standings.findIndex((c) => c === race.player) + 1;
    text = `Race complete. You finished position ${pos} of ${race.cars.length} on ${race.track.def.name}. Press R to race again.`;
  }
  if (text !== lastStatus) {
    lastStatus = text;
    statusEl.textContent = text;
  }
}

// One fixed step of game logic for the screen we are on.
function tick(dt) {
  if (input.pressed('KeyM')) {
    const nowMuted = audio.toggleMute();
    race.message = { text: nowMuted ? 'SOUND OFF' : 'SOUND ON', sub: '', until: race.raceMs + 900 };
  }
  if (screen === SCREEN_TITLE) {
    handleTitleInput();
  } else if (screen === SCREEN_COUNTDOWN) {
    race.countdownMs -= dt * 1000;
    const left = Math.max(0, Math.ceil(race.countdownMs / 1000));
    if (left !== lastBeepSecond) {
      lastBeepSecond = left;
      audio.beep(left === 0);
    }
    if (race.countdownMs <= 0) {
      screen = SCREEN_RACE;
      race.message = { text: 'GO!', sub: '', until: race.raceMs + 900 };
    }
  } else if (screen === SCREEN_RACE) {
    stepRace(race, dt, input.drive());
    if (input.pressed('KeyP')) {
      screen = SCREEN_PAUSED;
    } else if (race.over && race.raceMs >= race.resultsAtMs) {
      screen = SCREEN_RESULTS;
    }
  } else if (screen === SCREEN_PAUSED) {
    if (input.pressed('KeyP')) screen = SCREEN_RACE;
    if (input.pressed('KeyR')) startRace();
  } else if (screen === SCREEN_RESULTS) {
    if (input.pressed('KeyR')) startRace();
    if (input.pressed('KeyT')) {
      race = createRace(trackIndex, carIndex, PREVIEW_SEED);
      screen = SCREEN_TITLE;
    }
    if (input.click() !== null) startRace();
  }
  audio.update(race.player.speed, race.player.drift, screen === SCREEN_RACE);
}

// Fixed-step loop: the simulation always advances in 1/60 s slices,
// however fast or slow the display refreshes, so handling feels the
// same on every machine. A slow frame runs at most five slices, then
// drops the backlog instead of spiralling.
let lastNow = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastNow) / 1000;
  lastNow = now;
  if (dt > 0.25) dt = 0.25;
  accumulator += dt;
  let steps = 0;
  while (accumulator >= STEP && steps < 5) {
    tick(STEP);
    accumulator -= STEP;
    steps += 1;
  }
  if (steps === 5) accumulator = 0;
  renderer.draw(race, screen);
  updateStatus();
}

// Staged screenshot mode (?shot=cover&seed=3&t=30): build the scene's
// race, play it forward under the autopilot until the scene's stop
// condition, paint that one frame, and say so. No loop runs here —
// the frame is the deliverable, and it must not keep changing.
if (shotName) {
  const scene = shotScene(shotName);
  const seed = scene.seed ?? shotSeed ?? 7;
  race = createRace(scene.track, scene.car, seed);
  screen = SCREEN_RACE;
  stageShot(shotName, race, stepRace, shotSeconds);
  renderer.draw(race, screen);
  updateStatus();
  window.__shotReady = true;
} else {
  race = createRace(trackIndex, carIndex, PREVIEW_SEED);
  requestAnimationFrame(frame);
}
