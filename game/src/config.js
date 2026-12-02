// Duskfall Grand Prix — tuning constants.
//
// One file owns every magic number so the physics, the AI and the renderer
// all agree on the same track width, car size and lap count. The simulation
// advances in fixed steps of one sixtieth of a second; everything else in
// the game is expressed per second so the numbers below read naturally.
export const STEP = 1 / 60;

// A race is three laps of the circuit.
export const LAPS = 3;

// The start lights count down from three before the field is released.
export const COUNTDOWN_SECONDS = 3;

// Local-storage key for the driver's all-time best lap on a circuit.
export const BEST_KEY = 'duskfall-grand-prix-best-lap';

// Half the width of the drivable road, in world units. The world itself is
// 1600 by 1000, so a road this wide leaves room for three cars abreast.
export const ROAD_HALF = 46;

// The car footprint the renderer draws and the collision code separates.
export const CAR_LENGTH = 34;
export const CAR_WIDTH = 20;
export const CAR_RADIUS = 17;

// Cyan chevrons on the road: a short surge of speed when a car crosses one.
export const BOOST_PAD = { time: 1.2, cap: 720, add: 260 };

// Nitro (Shift): a stronger push that drains the tank, refills slowly while
// cruising, and tops up a little every time a lap line is crossed.
export const NITRO = { accel: 1.45, drain: 34, refill: 7, lapBonus: 35 };

// The shared handling model. Each car definition scales accel and grip.
export const PLAYER = {
  accel: 320,
  brake: 520,
  drag: 0.55,
  steer: 2.6,
  grip: 6.5,
  driftGrip: 2.2,
  offTrackMax: 0.55,
};
