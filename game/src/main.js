// Boot and the one loop: input every frame, the race advances in fixed 1/60 s
// steps, the renderer paints what is there. Screens: title, countdown, race,
// paused, results. ?seed=N fixes the world; ?shot=<name>&seed=N stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, COUNTDOWN_SECONDS, LAPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { TRACK_DEFS, buildTrack } from './tracks.js';
import { PLAYER_CARS, RIVALS, makeCar } from './cars.js';
import { collideCars, formatMs, placeOnGrid, racePosition, stepCar } from './physics.js';
import { driveAI, driveAutopilot } from './ai.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART } from './input.js';
import { createRenderer, getTitleLayout, SCREEN_COUNTDOWN, SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE } from './render.js';
import { stageShot, shotScene } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 800;
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

// Build all three circuits once (seeded) for the title screen and the races.
const trackCache = TRACK_DEFS.map((def, i) => buildTrack(def, createRandom(seed + i * 7919)));
const trackOutlines = trackCache.map((track) => {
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
  return track.pts.filter((_, i) => i % 12 === 0).map((p) => [(p.x - minX) / (maxX - minX), (p.y - minY) / (maxY - minY)]);
});
const trackDefs = TRACK_DEFS.map((def, i) => ({ ...def, lengthKm: trackCache[i].lengthKm }));

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best lap then lasts this visit only.
  }
}

function createRace(trackIndex, carIndex, raceSeed) {
  const track = trackCache[trackIndex];
  const cars = [];
  const rnd = createRandom(raceSeed ?? seed);
  const playerDef = PLAYER_CARS[carIndex];
  const player = makeCar(playerDef, 7, 'YOU', true);
  cars.push(player);
  const rivalDefs = [PLAYER_CARS[1], PLAYER_CARS[0], PLAYER_CARS[2], PLAYER_CARS[0], PLAYER_CARS[1], PLAYER_CARS[2], PLAYER_CARS[0]];
  RIVALS.forEach((r, i) => {
    const car = makeCar(rivalDefs[i], r.number, r.name, false);
    car.skill = r.skill;
    car.offset = r.offset;
    cars.push(car);
  });
  cars.forEach((car) => { car.wobble = rnd() * Math.PI * 2; });
  cars.forEach((car, i) => placeOnGrid(car, track, cars.length - 1 - i, cars.length));
  const race = {
    track, trackIndex, carIndex, cars, player,
    trackDefs, trackOutlines,
    raceMs: 0, countdownMs: COUNTDOWN_SECONDS * 1000, lastCount: COUNTDOWN_SECONDS + 1,
    phase: 'title', skids: [], particles: [], message: null,
    standings: racePosition(cars), bestLapMs: readBest() || null, frame: 0,
    finishPendingMs: null, over: false,
  };
  return race;
}

let race = createRace(0, 0);
let screen = SCREEN_TITLE;

function announce(message) {
  status.textContent = message;
}

function setMessage(text, sub, ms) {
  race.message = { text, sub: sub || null, until: race.raceMs + ms };
}

function addSkidsAndParticles(car) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;
  const rearX = car.x - fx * 14;
  const rearY = car.y - fy * 14;
  if (car.drift) {
    for (const side of [-1, 1]) {
      const wx = rearX + rx * side * 8;
      const wy = rearY + ry * side * 8;
      if (car.prevRear) {
        race.skids.push({ x1: car.prevRear[side < 0 ? 0 : 1].x, y1: car.prevRear[side < 0 ? 0 : 1].y, x2: wx, y2: wy, life: 1 });
      }
      race.particles.push({ x: wx, y: wy, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 500, maxLife: 500, color: '#cfc8bd', size: 5 });
    }
    car.prevRear = [{ x: rearX - rx * 8, y: rearY - ry * 8 }, { x: rearX + rx * 8, y: rearY + ry * 8 }];
    if (race.skids.length > 500) race.skids.splice(0, race.skids.length - 500);
  } else {
    car.prevRear = null;
  }
  if (car.offTrack && Math.abs(car.speed) > 100) {
    race.particles.push({ x: rearX, y: rearY, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, life: 350, maxLife: 350, color: '#b59a6a', size: 6 });
  }
  if (car.boostMs > 0) {
    race.particles.push({ x: rearX, y: rearY, vx: -fx * 120, vy: -fy * 120, life: 220, maxLife: 220, color: '#29e6ff', size: 6 });
    race.particles.push({ x: rearX, y: rearY, vx: -fx * 90, vy: -fy * 90, life: 180, maxLife: 180, color: '#ff9a3c', size: 4 });
  }
  if (race.particles.length > 300) race.particles.splice(0, race.particles.length - 300);
}

function stepRace(r, dt, playerDrive) {
  if (r.phase === 'countdown') {
    r.countdownMs -= dt * 1000;
    const left = Math.ceil(r.countdownMs / 1000);
    if (left !== r.lastCount && left > 0) {
      r.lastCount = left;
      audio.countdown(false);
    }
    if (r.countdownMs <= 0) {
      r.phase = 'race';
      r.raceMs = 0;
      for (const car of r.cars) car.lapStartMs = 0;
      setMessage('GO!', null, 900);
      audio.countdown(true);
      announce('Go!');
    }
    return;
  }
  if (r.phase !== 'race') return;
  r.raceMs += dt * 1000;
  const playerDistance = r.player.distance ?? 0;
  for (const car of r.cars) {
    let drive;
    if (car.isPlayer) {
      drive = playerDrive || driveAutopilot(car, r.track);
    } else {
      const gap = (car.distance ?? 0) - playerDistance;
      drive = driveAI(car, r.track, car.skill, gap, Math.random);
    }
    const event = stepCar(car, r.track, drive, r.raceMs, dt);
    addSkidsAndParticles(car);
    if (event === 'lap' && car.isPlayer) {
      setMessage(car.lap >= LAPS ? 'FINAL LAP' : `LAP ${car.lap}`, car.lap >= LAPS ? 'Make it count' : `Best ${formatMs(car.bestLapMs)}`, 1800);
      audio.lap();
    }
    if (event === 'finish') {
      if (car.isPlayer) {
        setMessage('FINISH!', `Lap ${formatMs(car.lastLapMs)}`, 2500);
        audio.lap();
        r.finishPendingMs = 1600;
        if (car.bestLapMs && (!r.bestLapMs || car.bestLapMs < r.bestLapMs)) {
          r.bestLapMs = car.bestLapMs;
          saveBest(car.bestLapMs);
        }
      }
    }
  }
  for (let i = 0; i < r.cars.length; i += 1) {
    for (let j = i + 1; j < r.cars.length; j += 1) collideCars(r.cars[i], r.cars[j]);
  }
  r.standings = racePosition(r.cars);
  for (const s of r.skids) s.life -= dt / 6;
  r.skids = r.skids.filter((s) => s.life > 0);
  for (const p of r.particles) {
    p.life -= dt * 1000;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  r.particles = r.particles.filter((p) => p.life > 0);
  r.frame += 1;
  if (r.finishPendingMs !== null) {
    r.finishPendingMs -= dt * 1000;
    if (r.finishPendingMs <= 0) {
      r.finishPendingMs = null;
      r.phase = 'results';
      screen = SCREEN_RESULTS;
      announce(`Race over. You finished ${r.standings.findIndex((c) => c === r.player) + 1} of ${r.cars.length}.`);
    }
  }
  audio.engine(Math.min(1, Math.abs(r.player.speed) / 540), r.player.drift);
}

function startRace() {
  race = createRace(race.trackIndex, race.carIndex);
  race.phase = 'countdown';
  screen = SCREEN_COUNTDOWN;
  audio.unlock();
  audio.countdown(false);
  announce(`${race.track.def.name}. Get ready.`);
}

function backToTitle() {
  race = createRace(race.trackIndex, race.carIndex);
  race.phase = 'title';
  screen = SCREEN_TITLE;
  audio.idle();
  announce('Duskfall Grand Prix. Choose a circuit and a car.');
}

function runShot(name) {
  const scene = shotScene(name);
  const tParam = Number.parseInt(params.get('t') ?? '', 10);
  race = createRace(scene.track, scene.car, scene.seed ?? seed);
  race.phase = 'race';
  race.raceMs = 0;
  for (const car of race.cars) car.lapStartMs = 0;
  screen = SCREEN_RACE;
  stageShot(name, race, stepRace, Number.isInteger(tParam) ? tParam : null);
  let painted = 0;
  function paint() {
    renderer.draw(race, screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function handleTitleClicks() {
    const layout = getTitleLayout();
    for (const click of input.takeClicks()) {
      let hit = false;
      for (const card of layout.tracks) {
        if (click.x >= card.x && click.x <= card.x + card.w && click.y >= card.y && click.y <= card.y + card.h) {
          race.trackIndex = card.index;
          race = createRace(race.trackIndex, race.carIndex);
          race.phase = 'title';
          hit = true;
        }
      }
      for (const card of layout.cars) {
        if (click.x >= card.x && click.x <= card.x + card.w && click.y >= card.y && click.y <= card.y + card.h) {
          race.carIndex = card.index;
          race = createRace(race.trackIndex, race.carIndex);
          race.phase = 'title';
          hit = true;
        }
      }
      const b = layout.start;
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        audio.unlock();
        startRace();
        hit = true;
      }
      if (hit) return;
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      if (input.isHeld('up') || input.isHeld('down')) return;
      if (actions & ACTION_CONFIRM) startRace();
      handleTitleClicks();
      if (input.isHeld('1') || input.isHeld('2') || input.isHeld('3')) {
        // Number keys select a circuit (handled by keydown mapping below).
      }
      return;
    }
    if (screen === SCREEN_RESULTS) {
      if (actions & ACTION_CONFIRM) startRace();
      else if (actions & ACTION_RESTART) startRace();
      else {
        for (const click of input.takeClicks()) {
          if (click) startRace();
        }
      }
      if (input.isHeld('t') || input.isHeld('T')) backToTitle();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_RACE || screen === SCREEN_COUNTDOWN) {
        screen = SCREEN_PAUSED;
        audio.idle();
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = race.phase === 'countdown' ? SCREEN_COUNTDOWN : SCREEN_RACE;
        announce('Playing.');
      }
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_RACE || screen === SCREEN_PAUSED || screen === SCREEN_COUNTDOWN)) {
      startRace();
    }
    input.takeClicks();
  }

  // Number keys 1/2/3 pick a circuit on the title screen.
  window.addEventListener('keydown', (e) => {
    if (screen !== SCREEN_TITLE) return;
    if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') {
      race.trackIndex = Number(e.code.slice(-1)) - 1;
      race = createRace(race.trackIndex, race.carIndex);
      race.phase = 'title';
    }
    if (e.code === 'KeyT' && screen === SCREEN_RESULTS) backToTitle();
  });

  function step(dt) {
    if (screen === SCREEN_TITLE) {
      // Attract mode: the field circulates behind the menu.
      race.phase = 'race';
      race.raceMs += dt * 1000;
      for (const car of race.cars) {
        const gap = 0;
        const drive = car.isPlayer ? driveAutopilot(car, race.track) : driveAI(car, race.track, car.skill, gap, Math.random);
        stepCar(car, race.track, drive, race.raceMs, dt);
        addSkidsAndParticles(car);
      }
      for (let i = 0; i < race.cars.length; i += 1) {
        for (let j = i + 1; j < race.cars.length; j += 1) collideCars(race.cars[i], race.cars[j]);
      }
      race.standings = racePosition(race.cars);
      for (const s of race.skids) s.life -= dt / 6;
      race.skids = race.skids.filter((s) => s.life > 0);
      for (const p of race.particles) {
        p.life -= dt * 1000;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      race.particles = race.particles.filter((p) => p.life > 0);
      race.frame += 1;
      race.phase = 'title';
      return;
    }
    if (screen === SCREEN_RACE || screen === SCREEN_COUNTDOWN) {
      stepRace(race, dt, input.drive());
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_RACE || screen === SCREEN_COUNTDOWN) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_RACE || screen === SCREEN_COUNTDOWN)) {
        step(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(race, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (screen === SCREEN_RACE || screen === SCREEN_COUNTDOWN)) {
      screen = SCREEN_PAUSED;
      audio.idle();
      announce('Paused.');
    }
  });

  announce('Duskfall Grand Prix. Choose a circuit and a car.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
