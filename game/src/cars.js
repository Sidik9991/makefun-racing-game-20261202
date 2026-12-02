// The cars of Duskfall Grand Prix: three machines the player can pick, and
// seven named rivals who fill out the eight-car grid.
//
// Handling is three numbers on each definition. topSpeed caps the car in
// world units per second, accel scales the shared acceleration, grip scales
// how hard the tyres hold the road sideways. The renderer also reads color,
// dark (the shaded trim), body (which silhouette to draw) and blurb (the
// one-line pitch on the title screen).
export const PLAYER_CARS = [
  {
    name: 'Vesper GT',
    blurb: 'Balanced all-rounder, kind on the brakes',
    topSpeed: 560,
    accel: 1.0,
    grip: 1.0,
    color: '#e8a33d',
    dark: '#8a5c14',
    body: 'coupe',
  },
  {
    name: 'Kestrel S',
    blurb: 'Fastest in a straight line, loose in corners',
    topSpeed: 600,
    accel: 0.92,
    grip: 0.88,
    color: '#3fa7ff',
    dark: '#14507f',
    body: 'speedster',
  },
  {
    name: 'Badger X',
    blurb: 'Grippy launch, sticks to the racing line',
    topSpeed: 530,
    accel: 1.12,
    grip: 1.15,
    color: '#58c96b',
    dark: '#1f6b2e',
    body: 'hatch',
  },
];

// The seven rivals. skill scales each driver's target speed in the AI and
// offset is the lateral line they hold across the road, so the field spreads
// out instead of queueing nose to tail.
export const RIVALS = [
  { number: 4, name: 'Iris', skill: 0.97, offset: -28 },
  { number: 11, name: 'Sable', skill: 0.95, offset: 24 },
  { number: 23, name: 'Juno', skill: 0.93, offset: -14 },
  { number: 8, name: 'Fenn', skill: 0.91, offset: 30 },
  { number: 17, name: 'Mara', skill: 0.89, offset: -6 },
  { number: 31, name: 'Kip', skill: 0.87, offset: 18 },
  { number: 9, name: 'Rook', skill: 0.85, offset: -22 },
];

/**
 * Build a live car from a definition. `def` is one of the player-car
 * definitions above (rivals borrow those bodies too, so every car on the
 * grid handles like a real machine). `number` is the roof number, `name`
 * the driver's name, `isPlayer` marks the car the human drives.
 *
 * Every field the physics step, the AI and the renderer touch is created
 * here, so a fresh car is always in a sane state before it is placed on
 * the grid — the grid step then fills in position, angle and lap state.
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
    lap: 1,
    progress: 0,
    distance: 0,
    sampleIndex: 0,
    checkpoints: 0,
    finished: false,
    finishMs: null,
    lastLapMs: null,
    bestLapMs: null,
    nitro: 100,
    boostMs: 0,
    offTrack: false,
    drift: false,
    skid: 0,
    lapStartMs: 0,
    wobble: 0,
    skill: 0.92,
    offset: 0,
  };
}
