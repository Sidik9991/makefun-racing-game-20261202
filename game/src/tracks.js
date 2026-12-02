// The three circuits. Each is a closed Catmull-Rom loop through control points,
// sampled into a dense centreline the physics, AI and minimap all share, so the
// track you see is exactly the track you race on.
import { ROAD_HALF } from './config.js';

export const SAMPLES = 720;

// Control points are world coordinates (1600 x 1000). The loop closes.
export const TRACK_DEFS = [
  {
    id: 'coast',
    name: 'Sunset Coast',
    tagline: 'Seaside hairpin, long beach straight',
    points: [[300, 760], [215, 470], [295, 225], [600, 150], [950, 160], [1250, 225], [1405, 420], [1300, 600], [1400, 780], [1100, 865], [750, 855], [450, 835]],
    turns: 9,
    boostAt: [0.18, 0.62],
    ground: ['#c98f4e', '#b57a3e'],
    sea: true,
    asphalt: '#3a3f4a',
    edge: '#23262e',
    decor: 'palms',
    parLap: 34,
  },
  {
    id: 'docks',
    name: 'Neon Docks',
    tagline: 'Container chicanes under the cranes',
    points: [[300, 790], [255, 430], [400, 225], [800, 200], [905, 385], [1200, 320], [1385, 425], [1350, 700], [1100, 825], [750, 850], [520, 760], [380, 820]],
    turns: 12,
    boostAt: [0.3, 0.72],
    ground: ['#262a33', '#1e2129'],
    sea: false,
    asphalt: '#343943',
    edge: '#17191f',
    decor: 'containers',
    parLap: 38,
  },
  {
    id: 'alpine',
    name: 'Alpine Switchbacks',
    tagline: 'S-curves and hairpins over the pass',
    points: [[280, 785], [300, 550], [450, 480], [420, 300], [650, 220], [900, 280], [850, 450], [1100, 480], [1350, 380], [1420, 600], [1200, 700], [1250, 855], [900, 865], [600, 845]],
    turns: 14,
    boostAt: [0.12, 0.55],
    ground: ['#5d8a4a', '#4c7a3e'],
    sea: false,
    asphalt: '#3c4048',
    edge: '#23262c',
    decor: 'pines',
    parLap: 41,
  },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function sampleLoop(points, count) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const u = (i / count) * n;
    const seg = Math.floor(u) % n;
    const t = u - Math.floor(u);
    const p0 = points[(seg - 1 + n) % n];
    const p1 = points[seg];
    const p2 = points[(seg + 1) % n];
    const p3 = points[(seg + 2) % n];
    out.push({
      x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
      y: catmullRom(p0[1], p1[1], p2[1], p3[1], t),
    });
  }
  return out;
}

/** Build the sampled centreline, curvature, length and decorations for a track. */
export function buildTrack(def, random) {
  const pts = sampleLoop(def.points, SAMPLES);
  const cum = [0];
  for (let i = 1; i <= SAMPLES; i += 1) {
    const a = pts[i - 1];
    const b = pts[i % SAMPLES];
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const totalLength = cum[SAMPLES];
  // Tangent angle and curvature (radians per unit) at each sample.
  const angle = new Float64Array(SAMPLES);
  const curve = new Float64Array(SAMPLES);
  for (let i = 0; i < SAMPLES; i += 1) {
    const a = pts[(i - 2 + SAMPLES) % SAMPLES];
    const b = pts[(i + 2) % SAMPLES];
    angle[i] = Math.atan2(b.y - a.y, b.x - a.x);
    let d = angle[(i + 2) % SAMPLES] - angle[(i - 2 + SAMPLES) % SAMPLES];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    curve[i] = d / Math.max(1, cum[(i + 2) % SAMPLES] - cum[(i - 2 + SAMPLES) % SAMPLES] + 40);
  }
  // Start/finish sits at sample 0; the grid forms up just behind it.
  const start = pts[0];
  const startAngle = angle[0];
  const boostPads = def.boostAt.map((f) => Math.floor(f * SAMPLES));
  const decorations = scatterDecorations(def, pts, random);
  return {
    def, pts, cum, totalLength, angle, curve, start, startAngle, boostPads, decorations,
    lengthKm: (totalLength * 0.0012).toFixed(1),
  };
}

function distanceToCentreline(x, y, pts, stride) {
  let best = Infinity;
  for (let i = 0; i < pts.length; i += stride) {
    const dx = pts[i].x - x;
    const dy = pts[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function scatterDecorations(def, pts, random) {
  const items = [];
  const kinds = def.decor === 'palms' ? ['palm', 'palm', 'umbrella', 'rock']
    : def.decor === 'containers' ? ['container', 'container', 'crane', 'barrel']
    : ['pine', 'pine', 'pine', 'rock', 'snow'];
  const count = def.decor === 'containers' ? 46 : 60;
  for (let i = 0; i < count; i += 1) {
    const x = 60 + random() * 1480;
    const y = 60 + random() * 880;
    if (distanceToCentreline(x, y, pts, 6) < ROAD_HALF + 34) continue;
    items.push({ kind: kinds[Math.floor(random() * kinds.length)], x, y, r: 8 + random() * 14, rot: random() * Math.PI * 2 });
  }
  return items;
}

/** Centreline point + tangent at a distance along the loop. */
export function sampleAt(track, distance) {
  const d = ((distance % track.totalLength) + track.totalLength) % track.totalLength;
  let lo = 0;
  let hi = SAMPLES;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const span = track.cum[lo + 1] - track.cum[lo] || 1;
  const t = (d - track.cum[lo]) / span;
  const a = track.pts[lo];
  const b = track.pts[(lo + 1) % SAMPLES];
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: track.angle[lo], index: lo };
}

/** Nearest centreline sample to (x, y), searching around a previous index. */
export function nearestSample(track, x, y, lastIndex) {
  const search = (from, to) => {
    let best = -1;
    let bestD = Infinity;
    for (let i = from; i <= to; i += 1) {
      const idx = ((i % SAMPLES) + SAMPLES) % SAMPLES;
      const dx = track.pts[idx].x - x;
      const dy = track.pts[idx].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = idx;
      }
    }
    return { index: best, dist: Math.sqrt(bestD) };
  };
  let found = search(lastIndex - 36, lastIndex + 36);
  if (found.dist > 140) found = search(0, SAMPLES - 1);
  return found;
}
