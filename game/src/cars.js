// The three player cars and the seven AI rivals. Each car is a distinct
// silhouette and a distinct handling trade-off, so the choice changes how the
// race plays, and each rival has a name, a colour and a skill level.
export const PLAYER_CARS = [
  {
    id: 'vesper',
    name: 'Vesper GT',
    body: 'coupe',
    color: '#2fd4c4',
    dark: '#0f7a70',
    topSpeed: 540,
    accel: 1.0,
    grip: 1.0,
    blurb: 'Balanced coupe — quick everywhere, forgiving in the hairpins.',
  },
  {
    id: 'kestrel',
    name: 'Kestrel S',
    body: 'speedster',
    color: '#ff5a3c',
    dark: '#a92c14',
    topSpeed: 595,
    accel: 0.92,
    grip: 0.86,
    blurb: 'Long-nose speedster — fastest on the straights, loose in corners.',
  },
  {
    id: 'badger',
    name: 'Badger X',
    body: 'hatch',
    color: '#ffc93c',
    dark: '#a87c0e',
    topSpeed: 505,
    accel: 1.12,
    grip: 1.14,
    blurb: 'Chunky rally hatch — grips and launches, tops out early.',
  },
];

export const RIVALS = [
  { name: 'Mara', color: '#e84c8a', number: 2, skill: 0.99, offset: -7 },
  { name: 'Juno', color: '#7a5cff', number: 3, skill: 0.97, offset: 6 },
  { name: 'Kip', color: '#3fa7ff', number: 4, skill: 0.95, offset: -4 },
  { name: 'Sable', color: '#9aa3ad', number: 5, skill: 0.93, offset: 8 },
  { name: 'Rook', color: '#ff8a3c', number: 6, skill: 0.91, offset: -9 },
  { name: 'Iris', color: '#58d68d', number: 8, skill: 0.89, offset: 4 },
  { name: 'Fenn', color: '#f2f2f2', number: 9, skill: 0.87, offset: -3 },
];

export function makeCar(def, number, name, isPlayer) {
  return {
    def, number, name, isPlayer,
    x: 0, y: 0, angle: 0, speed: 0,
    velX: 0, velY: 0,
    lap: 1, progress: 0, sampleIndex: 0, offTrack: false,
    lastLapMs: null, bestLapMs: null, lapStartMs: 0, finished: false, finishMs: null,
    checkpoints: 0, drift: false, boostMs: 0, nitro: 100,
    skid: 0, wobble: 0,
  };
}
