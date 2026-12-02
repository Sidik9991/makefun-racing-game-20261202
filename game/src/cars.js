// The cars: three you can pick from, seven rivals who fill the grid.
// A car definition is plain data — name, looks, and three handling
// numbers — and makeCar turns one into a live race car the physics
// module can step. The renderer draws `body` shapes; the physics reads
// `topSpeed`, `accel` and `grip`.

// The three player cars. Top speed is world units per second; accel and
// grip multiply the shared PLAYER base, so 1.0 means "the standard car".
export const PLAYER_CARS = [
  {
    name: 'Vesper GT',
    blurb: 'Balanced all-rounder',
    color: '#ff5a3c',
    dark: '#8f2f1d',
    body: 'coupe',
    topSpeed: 600,
    accel: 1.0,
    grip: 1.0,
  },
  {
    name: 'Kestrel S',
    blurb: 'Top speed, loose tail',
    color: '#29e6ff',
    dark: '#146a78',
    body: 'speedster',
    topSpeed: 640,
    accel: 0.92,
    grip: 0.86,
  },
  {
    name: 'Badger X',
    blurb: 'Grip and launch',
    color: '#ffd94d',
    dark: '#8a6d1a',
    body: 'hatch',
    topSpeed: 575,
    accel: 1.12,
    grip: 1.12,
  },
];

// The seven rivals. Skill scales the AI's target speed (1.0 is a clean
// racing-line drive); offset is where each driver holds their line
// across the road, so the pack spreads instead of single-filing.
export const RIVALS = [
  { number: 12, name: 'Iris', skill: 0.99, offset: -14 },
  { number: 23, name: 'Sable', skill: 0.97, offset: 10 },
  { number: 34, name: 'Juno', skill: 1.0, offset: -6 },
  { number: 45, name: 'Fenn', skill: 0.96, offset: 16 },
  { number: 56, name: 'Mara', skill: 0.98, offset: -18 },
  { number: 67, name: 'Kip', skill: 0.95, offset: 6 },
  { number: 78, name: 'Rook', skill: 0.97, offset: -2 },
];

/**
 * Build a live race car from a definition. `number` is painted on the
 * roof, `name` shows in the standings, `isPlayer` marks the car you
 * drive. Every field the physics step touches starts here, so a car is
 * safe to step the moment it exists; placeOnGrid then moves it onto
 * the start line.
 */
export function makeCar(def, number, name, isPlayer) {
  return {
    def,
    number,
    name,
    isPlayer,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    velX: 0,
    velY: 0,
    prevX: 0,
    prevY: 0,
    lap: 1,
    progress: 0,
    distance: 0,
    sampleIndex: 0,
    checkpoints: 0,
    finished: false,
    finishMs: null,
    lastLapMs: null,
    bestLapMs: null,
    lapStartMs: 0,
    nitro: 100,
    boostMs: 0,
    offTrack: false,
    drift: false,
    skid: 0,
    wobble: 0,
    skill: 1,
    offset: 0,
  };
}
