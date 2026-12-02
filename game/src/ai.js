// The AI drivers: follow the racing line, brake early for corners (the fast
// way round), and rubber-band gently so the field stays close for a whole race.
import { sampleAt } from './tracks.js';

/** How fast a corner of this curvature can be taken (lateral grip budget). */
export function cornerSpeed(track, index, lookAhead) {
  let worst = 0;
  for (let i = 0; i < lookAhead; i += 6) {
    const c = Math.abs(track.curve[(index + i) % 720]);
    if (c > worst) worst = c;
  }
  if (worst < 0.0004) return 620;
  return Math.max(150, Math.min(620, Math.sqrt(2.6 / worst)));
}

/**
 * Drive input for an AI car. `skill` scales its target speed; `gapToPlayer`
 * (positive when ahead) drives the rubber-band. Returns a drive object shaped
 * like the player's.
 */
export function driveAI(car, track, skill, gapToPlayer, random) {
  const speed = Math.abs(car.speed);
  const look = 130 + speed * 0.35;
  let ahead;
  let lateral = car.offset ?? 0;
  if (car.offTrack) {
    // Recovery: aim back at the centreline just ahead, no lateral offset.
    ahead = sampleAt(track, car.progress + 60);
    lateral = 0;
  } else {
    ahead = sampleAt(track, car.progress + look);
  }
  // Each driver holds their own line across the road, with a slow wobble.
  car.wobble += 0.008;
  const wobble = car.offTrack ? 0 : Math.sin(car.wobble) * 3;
  const nx = Math.cos(ahead.angle + Math.PI / 2);
  const ny = Math.sin(ahead.angle + Math.PI / 2);
  const tx = ahead.x + nx * (lateral + wobble);
  const ty = ahead.y + ny * (lateral + wobble);
  const dx = tx - car.x;
  const dy = ty - car.y;
  const targetAngle = Math.atan2(dy, dx);
  let diff = targetAngle - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 3.2));

  let target = cornerSpeed(track, car.sampleIndex, 150) * skill;
  if (car.offTrack) target = Math.min(target, 200);
  // Rubber-band: leaders ease off, trailers push, so the pack never strings out.
  if (gapToPlayer > 500) target *= 0.94;
  else if (gapToPlayer < -500) target *= 1.05;
  target = Math.min(target, car.def.topSpeed * 0.98);
  const throttle = speed < target ? 1 : 0;
  const brake = speed > target + 25 ? 1 : 0;
  const handbrake = Math.abs(diff) > 1.1 && speed > 260;
  return { steer, throttle, brake, handbrake, nitro: false };
}

/** The autopilot that stages screenshot scenes: a clean, fast, mistake-free run. */
export function driveAutopilot(car, track) {
  return driveAI(car, track, 1.06, 0, Math.random);
}
