// Duskfall Grand Prix — boot, game loop and screens.
//
// This is the glue: it builds a race from the track and car modules, steps
// it forward in fixed sixtieth-of-a-second ticks, and hands each frame to
// the renderer. Screens are title, countdown, race, paused and results.
// A staged screenshot (?shot=cover&seed=3&t=30) plays the real rules
// forward with the autopilot driving every car, then paints one frame and
// sets window.__shotReady so a headless capture knows the frame is done.
import { BEST_KEY, COUNTDOWN_SECONDS, LAPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { TRACK_DEFS, buildTrack } from './tracks.js';
import { PLAYER_CARS, RIVALS, makeCar } from './cars.js';
import { collideCars, formatMs, placeOnGrid, racePosition, stepCar } from './physics.js';
import { driveAI, driveAutopilot } from './ai.js';
import {
  createRenderer,
  getTitleLayout,
  SCREEN_COUNTDOWN,
  SCREEN_PAUSED,
  SCREEN_RACE,
  SCREEN_RESULTS,
  SCREEN_TITLE,
} from './render.js';
import { shotScene, stageShot } from './shots.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const renderer = createRenderer(canvas);
canvas.width = renderer.VIEW_W;
canvas.height = renderer.VIEW_H;

const audio = createAudio();
const input = createInput(canvas);

// The title screen draws a mini outline of every circuit plus its length,
// so each track is built once up front (with a fixed seed) for those cards.
const trackPreviews = TRACK_DEFS.map((def, i) => {
  const built = buildTrack(def, createRandom(1000 + i * 31));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of built.pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const outline = built.pts.map((p) => [
    (p.x - minX) / Math.max(1, maxX - minX),
    (p.y - minY) / Math.max(1, maxY - minY),
  ]);
  return { lengthKm: built.lengthKm, outline };
});
const trackDefs = TRACK_DEFS.map((def, i) => ({ ...def, lengthKm: trackPreviews[i].lengthKm }));
const trackOutlines = trackPreviews.map((p) => p.outline);

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function bestKey(trackId, carName) {
  return `${BEST_KEY}:${trackId}:${carName}`;
}

function readBest(trackId, carName) {
  try {
    const raw = window.localStorage.getItem(bestKey(trackId, carName));
    const ms = raw === null ? null : Number(raw);
    return Number.isFinite(ms) && ms > 0 ? ms : null;
  } catch (err) {
    return null;
  }
}

function saveBest(trackId, carName, ms) {
  try {
    window.localStorage.setItem(bestKey(trackId, carName), String(ms));
  } catch (err) {
    // Private mode or no storage: the best lap just lives for the session.
  }
}

function randomSeed() {
  return Math.floor(Math.random() * 1000000);
}

/**
 * Build a fresh race: the chosen circuit, the player in car 7 at the back
 * of the grid, and the seven rivals ahead of them in two-abreast rows.
 * Rivals borrow the three player-car bodies in rotation so the field
 * handles like real machines, each with its own skill and racing line.
 */
function createRace(trackIndex, carIndex, seed) {
  const track = buildTrack(TRACK_DEFS[trackIndex], createRandom(seed));
  const cars = [];
  const player = makeCar(PLAYER_CARS[carIndex], 7, 'YOU', true);
  cars.push(player);
  const bodies = [
    PLAYER_CARS[1], PLAYER_CARS[0], PLAYER_CARS[2], PLAYER_CARS[0],
    PLAYER_CARS[1], PLAYER_CARS[2], PLAYER_CARS[0],
  ];
  RIVALS.forEach((rival, i) => {
    const car = makeCar(bodies[i % bodies.length], rival.number, rival.name, false);
    car.skill = rival.skill;
    car.offset = rival.offset;
    cars.push(car);
  });
  cars.forEach((car, i) => placeOnGrid(car, track, cars.length - 1 - i, cars.length));
  cars.forEach((car) => {
    car.lapStartMs = 0;
    car.wobble = 0;
  });
  return {
    track,
    trackDefs,
    trackOutlines,
    trackIndex,
    carIndex,
    cars,
    player,
    standings: racePosition(cars),
    raceMs: 0,
    countdownMs: COUNTDOWN_SECONDS * 1000,
    frame: 0,
    skids: [],
    particles: [],
    message: null,
    bestLapMs: readBest(TRACK_DEFS[trackIndex].id, PLAYER_CARS[carIndex].name),
  };
}

function addSkid(race, fromX, fromY, car) {
  race.skids.push({ x1: fromX, y1: fromY, x2: car.x, y2: car.y, life: 1 });
  if (race.skids.length > 320) race.skids.splice(0, race.skids.length - 320);
}

function addBurst(race, car, color, count, size) {
  const backX = Math.cos(car.angle);
  const backY = Math.sin(car.angle);
  for (let i = 0; i < count; i += 1) {
    race.particles.push({
      x: car.x - backX * 20 + (Math.random() - 0.5) * 14,
      y: car.y - backY * 20 + (Math.random() - 0.5) * 14,
      life: 0.35,
      maxLife: 0.35,
      color,
      size: size + Math.random() * 3,
    });
  }
  if (race.particles.length > 240) race.particles.splice(0, race.particles.length - 240);
}

function decayEffects(race, dt) {
  for (const s of race.skids) s.life -= dt * 0.55;
  race.skids = race.skids.filter((s) => s.life > 0);
  for (const p of race.particles) p.life -= dt;
  race.particles = race.particles.filter((p) => p.life > 0);
}

function recordBest(race) {
  const player = race.player;
  if (player.bestLapMs === null) return;
  if (race.bestLapMs === null || player.bestLapMs < race.bestLapMs) {
    race.bestLapMs = player.bestLapMs;
    saveBest(race.track.def.id, player.def.name, player.bestLapMs);
  }
}

/**
 * Advance the whole race one fixed tick. `playerDrive` is the human's
 * input, or null — with null the autopilot drives the player too, which is
 * how staged screenshots and the headless logic test play the game.
 * Lap and finish events raise the centre message and play the matching
 * sound; the screen change to results happens in the frame loop, not here,
 * so this stepper stays pure enough for the shot stager to call directly.
 */
function stepRace(race, dt, playerDrive) {
  const step = dt === undefined ? STEP : dt;
  race.raceMs += step * 1000;
  race.frame += 1;
  const player = race.player;
  for (const car of race.cars) {
    const prevX = car.x;
    const prevY = car.y;
    let drive;
    if (car.isPlayer) {
      drive = car.finished ? driveAutopilot(car, race.track) : (playerDrive || driveAutopilot(car, race.track));
    } else {
      const gap = car.distance - player.distance;
      drive = driveAI(car, race.track, car.skill, gap, Math.random);
    }
    const event = stepCar(car, race.track, drive, race.raceMs, step);
    if (car.drift) addSkid(race, prevX, prevY, car);
    if (car.boostMs > 0) addBurst(race, car, '#29e6ff', 2, 4);
    else if (car.offTrack && Math.abs(car.speed) > 120) addBurst(race, car, '#c8b48c', 1, 5);
    if (event === 'lap' && car.isPlayer) {
      race.message = { text: `LAP ${car.lap}`, sub: `Last ${formatMs(car.lastLapMs)}`, until: race.raceMs + 1600 };
      audio.lapChime();
      announce(`Lap ${car.lap} of ${LAPS}. Last lap ${formatMs(car.lastLapMs)}.`);
    }
    if (event === 'finish' && car.isPlayer) {
      recordBest(race);
      race.message = { text: 'FINISH!', sub: formatMs(car.finishMs), until: race.raceMs + 2600 };
      audio.fanfare();
      announce(`Finished in ${formatMs(car.finishMs)}.`);
    }
  }
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      collideCars(race.cars[i], race.cars[j]);
    }
  }
  race.standings = racePosition(race.cars);
  decayEffects(race, step);
}

// --- screens ---------------------------------------------------------------

let selTrack = 0;
let selCar = 0;
let screen = SCREEN_TITLE;
let race = createRace(selTrack, selCar, randomSeed());
let lastCountSecond = COUNTDOWN_SECONDS + 1;

function setScreen(next, message) {
  screen = next;
  input.clearPresses();
  if (message) announce(message);
}

function startCountdown() {
  race = createRace(selTrack, selCar, randomSeed());
  lastCountSecond = COUNTDOWN_SECONDS + 1;
  audio.ensure();
  audio.setEngineOn(true);
  setScreen(SCREEN_COUNTDOWN, `Race starting on ${TRACK_DEFS[selTrack].name} in the ${PLAYER_CARS[selCar].name}.`);
}

function backToTitle() {
  race = createRace(selTrack, selCar, randomSeed());
  audio.setEngineOn(false);
  setScreen(SCREEN_TITLE, 'Duskfall Grand Prix. Pick a circuit and a car.');
}

function showResults() {
  const pos = race.standings.findIndex((c) => c === race.player) + 1;
  audio.setEngineOn(false);
  setScreen(
    SCREEN_RESULTS,
    pos === 1
      ? 'You win the Duskfall!'
      : `Race complete. You finished position ${pos} of ${race.cars.length}.`,
  );
}

function togglePause() {
  if (screen === SCREEN_RACE) {
    audio.setEngineOn(false);
    setScreen(SCREEN_PAUSED, 'Paused.');
  } else if (screen === SCREEN_PAUSED) {
    audio.ensure();
    audio.setEngineOn(true);
    setScreen(SCREEN_RACE, 'Race resumed.');
  }
}

function pickTrack(i) {
  if (i === selTrack) return;
  selTrack = i;
  race = createRace(selTrack, selCar, randomSeed());
}

function pickCar(i) {
  if (i === selCar) return;
  selCar = i;
  race = createRace(selTrack, selCar, randomSeed());
}

function inside(click, rect) {
  return click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h;
}

// Title screen: mouse clicks on the cards and the start button, keys
// 1/2/3 for circuits, left/right to swap cars, Enter to start the race.
function handleTitle() {
  const layout = getTitleLayout();
  for (const click of input.clicks()) {
    audio.ensure();
    let hit = false;
    layout.tracks.forEach((card) => {
      if (inside(click, card)) { pickTrack(card.index); hit = true; }
    });
    layout.cars.forEach((card) => {
      if (inside(click, card)) { pickCar(card.index); hit = true; }
    });
    if (inside(click, layout.start)) startCountdown();
    else if (!hit) audio.ensure();
  }
  if (input.pressed('Digit1')) pickTrack(0);
  if (input.pressed('Digit2')) pickTrack(1);
  if (input.pressed('Digit3')) pickTrack(2);
  if (input.pressed('ArrowLeft')) pickCar((selCar + PLAYER_CARS.length - 1) % PLAYER_CARS.length);
  if (input.pressed('ArrowRight')) pickCar((selCar + 1) % PLAYER_CARS.length);
  if (input.pressed('ArrowUp')) pickTrack((selTrack + TRACK_DEFS.length - 1) % TRACK_DEFS.length);
  if (input.pressed('ArrowDown')) pickTrack((selTrack + 1) % TRACK_DEFS.length);
  if (input.pressed('Enter')) startCountdown();
}

// The countdown runs on wall time, not race ticks: the cars hold still
// on the grid while the lights count down, then the field is released.
function tickCountdown(dtMs) {
  race.countdownMs -= dtMs;
  const whole = Math.ceil(race.countdownMs / 1000);
  if (whole !== lastCountSecond) {
    lastCountSecond = whole;
    if (whole > 0) audio.countdownTick(false);
  }
  if (race.countdownMs <= 0) {
    race.message = { text: 'GO!', sub: '', until: race.raceMs + 900 };
    audio.countdownTick(true);
    setScreen(SCREEN_RACE, 'Go!');
  }
}

function handlePaused() {
  if (input.pressed('KeyP') || input.pressed('Escape')) togglePause();
  if (input.pressed('KeyR')) startCountdown();
  if (input.pressed('KeyT')) backToTitle();
}

function handleResults() {
  if (input.pressed('KeyR')) startCountdown();
  if (input.pressed('KeyT')) backToTitle();
  for (const click of input.clicks()) {
    void click;
    startCountdown();
  }
}

// Mute works on every screen and never steals the other keys.
function handleGlobalKeys() {
  if (input.pressed('KeyM')) {
    audio.ensure();
    const nowMuted = audio.toggleMute();
    announce(nowMuted ? 'Sound muted.' : 'Sound on.');
  }
}

// --- frame loop -------------------------------------------------------------

let lastTime = 0;
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dtMs = Math.min(100, now - (lastTime || now));
  lastTime = now;
  accumulator += dtMs;
  handleGlobalKeys();
  if (screen === SCREEN_TITLE) {
    handleTitle();
  } else if (screen === SCREEN_COUNTDOWN) {
    tickCountdown(dtMs);
    if (input.pressed('KeyP') || input.pressed('Escape')) togglePause();
  } else if (screen === SCREEN_RACE) {
    let steps = 0;
    while (accumulator >= STEP * 1000 && steps < 5) {
      stepRace(race, STEP, input.drive());
      accumulator -= STEP * 1000;
      steps += 1;
    }
    if (steps === 5) accumulator = 0;
    const player = race.player;
    audio.updateEngine(
      Math.abs(player.speed) / player.def.topSpeed,
      player.boostMs > 0,
      player.drift,
    );
    if (input.pressed('KeyP') || input.pressed('Escape')) togglePause();
    if (input.pressed('KeyR')) startCountdown();
    if (player.finished && race.raceMs - player.finishMs > 1600) showResults();
  } else if (screen === SCREEN_PAUSED) {
    handlePaused();
  } else if (screen === SCREEN_RESULTS) {
    handleResults();
  }
  renderer.draw(race, screen);
}

// --- boot -------------------------------------------------------------------

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  // Staged screenshot: the scene picks the track, car and stop condition,
  // the seed (scene default, or ?seed=) fixes the decorations, and ?t=
  // overrides the scene length in seconds. No loop, no countdown — one
  // painted frame, then the ready flag for the capture.
  const scene = shotScene(shotName);
  const seedParam = params.get('seed');
  const seed = seedParam !== null ? Number(seedParam) : (scene.seed ?? 7);
  race = createRace(scene.track, scene.car, seed);
  screen = SCREEN_RACE;
  const secondsOverride = params.get('t') !== null ? Number(params.get('t')) : undefined;
  stageShot(shotName, race, stepRace, secondsOverride);
  renderer.draw(race, 'race');
  window.__shotReady = true;
} else {
  announce('Duskfall Grand Prix. Pick a circuit and a car.');
  requestAnimationFrame(frame);
}
