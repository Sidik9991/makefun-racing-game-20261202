// Tuning constants for Duskfall Grand Prix: every module reads the
// same numbers, so handling moves together instead of drifting apart.

export const STEP = 1 / 60; // one fixed simulation step: 60 ticks a second.

export const LAPS = 3; // a race is three laps of the circuit.

// Half the road width, in world units: the AI, the off-track check
// and the renderer all measure from the same centreline.
export const ROAD_HALF = 34;

// Car footprint, in world units. Collision diameter is twice the
// radius minus a small overlap allowance, so cars can sit bumper to
// bumper without ever passing through each other.
export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;
export const CAR_RADIUS = 17;

export const BOOST_PAD = { // cyan chevron pads: a short shove of speed
  time: 1.2, // seconds of boosted acceleration
  cap: 640, // speed ceiling while the pad is active
  add: 120, // instant speed added on contact
};

// Nitro: Shift spends it for a stronger pull, it trickles back while
// you drive, and every lap line hands you a bonus top-up.
export const NITRO = {
  accel: 1.45, // acceleration multiplier while nitro is burning
  drain: 38, // meter points spent per second
  refill: 9, // meter points recovered per second
  lapBonus: 30, // meter points awarded for crossing the line
};

// Base player-car handling. Each car definition multiplies accel
// and grip, so the three cars feel different from one chassis.
export const PLAYER = {
  accel: 380, // forward push at full throttle
  brake: 620, // stopping push at full brake
  drag: 0.5, // air drag; off the road it bites harder
  steer: 2.6, // radians per second of yaw at full lock, low speed
  grip: 6.5, // how fast sideways slide is bled away
  driftGrip: 2.2, // grip while the handbrake is held (tail loose)
  offTrackMax: 0.62, // top-speed fraction allowed on the grass
};
