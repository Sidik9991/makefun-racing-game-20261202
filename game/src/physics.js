// Car physics and race progress: one step per car per fixed tick. Steering,
// grip, drift, off-track slowdown, boost pads and lap/checkpoint counting live
// here, so the renderer and the AI both read the same truth.
import { BOOST_PAD, CAR_LENGTH, CAR_RADIUS, CAR_WIDTH, LAPS, NITRO, PLAYER, ROAD_HALF, STEP } from './config.js';
import { nearestSample, sampleAt } from './tracks.js';

const CHECKPOINTS = [0.25, 0.5, 0.75];

export function placeOnGrid(car, track, slot, totalSlots) {
  // Grid forms two abreast behind the start line, player at the back of it.
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const back = track.totalLength - 30 - row * (CAR_LENGTH + 14);
  const p = sampleAt(track, back);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  car.x = p.x + nx * side * (ROAD_HALF * 0.45);
  car.y = p.y + ny * side * (ROAD_HALF * 0.45);
  car.angle = p.angle;
  car.speed = 0;
  car.velX = 0;
  car.velY = 0;
  car.lap = 1;
  car.progress = back;
  car.distance = back - track.totalLength;
  car.sampleIndex = p.index;
  car.checkpoints = 0;
  car.finished = false;
  car.finishMs = null;
  car.lastLapMs = null;
  car.bestLapMs = null;
  car.nitro = 100;
  car.boostMs = 0;
}

/**
 * Advance one car. `drive` is { steer (-1..1), throttle (0..1), brake (0..1),
 * handbrake (bool), nitro (bool) }. Returns events: 'lap' | 'finish' | null.
 */
export function stepCar(car, track, drive, raceMs, dt = STEP) {
  const def = car.def;
  const topSpeed = def.topSpeed * (car.boostMs > 0 ? 1.18 : 1);
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.offTrack = near.dist > ROAD_HALF + 6;
  // Progress is the TRUE distance along the loop (cum[]), not the sample
  // index: samples are not evenly spaced in arc length, and mixing the two
  // makes the AI aim behind the car on unevenly-spaced tracks.

  // --- longitudinal ---
  let accel = 0;
  if (drive.throttle > 0) accel += PLAYER.accel * def.accel * drive.throttle;
  if (drive.brake > 0) accel -= PLAYER.brake * drive.brake;
  if (drive.nitro && car.nitro > 0 && car.speed > 40) {
    accel *= NITRO.accel;
    car.nitro = Math.max(0, car.nitro - NITRO.drain * dt);
  } else {
    car.nitro = Math.min(100, car.nitro + NITRO.refill * dt);
  }
  if (car.boostMs > 0) {
    car.boostMs -= dt * 1000;
    accel += 260;
  }
  if (car.offTrack) accel *= 0.45;
  car.speed += accel * dt;
  // Drag + rolling resistance, heavier off the road.
  const drag = PLAYER.drag * (car.offTrack ? 2.6 : 1);
  car.speed -= car.speed * drag * dt * 0.45;
  const maxSpeed = topSpeed * (car.offTrack ? PLAYER.offTrackMax : 1);
  if (car.speed > maxSpeed) car.speed = maxSpeed;
  if (car.speed < -170) car.speed = -170;
  if (!drive.throttle && !drive.brake && Math.abs(car.speed) < 12) car.speed = 0;

  // --- steering: sharper when slow, lazier at speed; handbrake loosens the rear ---
  const speedFactor = 1 - Math.min(0.55, Math.abs(car.speed) / 1100);
  const steerRate = PLAYER.steer * speedFactor * (drive.handbrake ? 1.4 : 1) * (car.speed < 0 ? -1 : 1);
  car.angle += drive.steer * steerRate * dt * Math.min(1, Math.abs(car.speed) / 60 + 0.25);

  // --- velocity: forward along the nose, lateral bled by grip ---
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;
  const fSpeed = car.velX * fx + car.velY * fy;
  const rSpeed = car.velX * rx + car.velY * ry;
  const grip = (drive.handbrake ? PLAYER.driftGrip : PLAYER.grip) * def.grip * (car.offTrack ? 0.55 : 1);
  const newFSpeed = fSpeed + (car.speed - fSpeed) * Math.min(1, 10 * dt);
  const newRSpeed = rSpeed * Math.max(0, 1 - grip * dt);
  car.velX = fx * newFSpeed + rx * newRSpeed;
  car.velY = fy * newFSpeed + ry * newRSpeed;
  car.x += car.velX * dt;
  car.y += car.velY * dt;
  car.drift = drive.handbrake && Math.abs(car.speed) > 120 && Math.abs(newRSpeed) > 40;
  car.skid = car.drift ? 1 : Math.max(0, car.skid - dt * 2);

  // --- boost pads ---
  for (const pad of track.boostPads) {
    if (Math.abs(near.index - pad) < 3 && car.boostMs <= 0 && car.speed > 60) {
      car.boostMs = BOOST_PAD.time * 1000;
      car.speed = Math.min(BOOST_PAD.cap, car.speed + BOOST_PAD.add * 0.4);
    }
  }

  // --- lap + checkpoint progress ---
  let event = null;
  const prevProgress = car.progress;
  const progress = track.cum[near.index];
  car.progress = progress;
  // Unwrapped distance travelled (progress wraps at the start line).
  let delta = progress - prevProgress;
  if (delta < -track.totalLength / 2) delta += track.totalLength;
  if (delta > track.totalLength / 2) delta -= track.totalLength;
  car.distance = (car.distance ?? 0) + delta;
  for (let i = 0; i < CHECKPOINTS.length; i += 1) {
    const at = CHECKPOINTS[i] * track.totalLength;
    if (prevProgress < at && progress >= at && car.checkpoints === i) car.checkpoints = i + 1;
  }
  // Crossed the start line with all checkpoints done.
  if (prevProgress > track.totalLength * 0.92 && progress < track.totalLength * 0.08 && car.checkpoints === 3) {
    car.checkpoints = 0;
    const lapMs = raceMs - car.lapStartMs;
    car.lastLapMs = lapMs;
    if (car.bestLapMs === null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
    car.lapStartMs = raceMs;
    car.nitro = Math.min(100, car.nitro + NITRO.lapBonus);
    if (car.lap >= LAPS) {
      car.finished = true;
      car.finishMs = raceMs;
      event = 'finish';
    } else {
      car.lap += 1;
      event = 'lap';
    }
  }
  return event;
}

/** Push two overlapping cars apart and trade a little speed. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR_RADIUS * 2 - 4;
  if (d >= min || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const rel = (b.velX - a.velX) * nx + (b.velY - a.velY) * ny;
  if (rel < 0) {
    const impulse = -rel * 0.4;
    a.velX -= nx * impulse;
    a.velY -= ny * impulse;
    b.velX += nx * impulse;
    b.velY += ny * impulse;
    a.speed *= 0.96;
    b.speed *= 0.96;
  }
}

export function racePosition(cars) {
  const score = (c) => (c.finished ? 1e9 - (c.finishMs ?? 0) : (c.distance ?? 0));
  return [...cars].sort((a, b) => score(b) - score(a));
}

export function formatMs(ms) {
  if (ms === null || ms === undefined) return '--:--.--';
  const total = Math.max(0, Math.floor(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const c = Math.floor((total % 1000) / 10);
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}
