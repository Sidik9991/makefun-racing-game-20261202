// Tuning and constants for Duskfall Grand Prix. One place for every number the
// physics, race and HUD agree on, so a balance change is a one-line edit.
export const STEP = 1 / 60;
export const LAPS = 3;
export const WORLD = { width: 1600, height: 1000 };
export const ROAD_HALF = 46;
export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;
export const CAR_RADIUS = 17;
export const BEST_KEY = 'duskfall-grand-prix-best-lap-v1';

// Speeds are world units per second. Displayed km/h multiplies by KMH.
export const KMH = 0.55;
export const PLAYER = {
  accel: 400,
  brake: 760,
  reverseAccel: 300,
  reverseMax: 170,
  steer: 2.7,
  grip: 6.5,
  driftGrip: 2.1,
  offTrackGrip: 3.0,
  offTrackMax: 0.55,
  drag: 0.35,
};
export const BOOST_PAD = { add: 230, cap: 700, time: 1.1 };
export const NITRO = { accel: 1.55, drain: 34, refill: 7, lapBonus: 30 };
export const COUNTDOWN_SECONDS = 3;
