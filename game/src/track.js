// Track building: a closed loop of segments with curves and hills,
// in three named scenery zones — Sunset Cove Sprint, Neon Alley Nights
// and Cinder Peak Caldera. Each segment carries roadside props, item
// boxes and hazards.

export const SEG_LEN = 200;          // world units per segment
export const RUMBLE = 3;             // segments per rumble stripe
export const ROAD_W = 2100;          // half-width of the road
export const LANES = 3;

export const ZONES = [
  { name: 'Sunset Cove Sprint', sky: ['#2b1055', '#7597de', '#ff9a8b', '#ffd194'], sun: '#ffe9b0',
    groundA: '#2e8b6e', groundB: '#27805f', sand: '#f6c177', sea: '#2ec4b6',
    roadA: '#4a4a55', roadB: '#454550', rumbleA: '#ef476f', rumbleB: '#fff3e2', lane: '#ffe9b0' },
  { name: 'Neon Alley Nights', sky: ['#050510', '#0d1030', '#1d1440', '#3a1c5e'], sun: '#f4f6ff',
    groundA: '#232946', groundB: '#121629', sand: '#1c1c34', sea: '#0a1a3a',
    roadA: '#2c2c3c', roadB: '#282836', rumbleA: '#ff70a6', rumbleB: '#70d6ff', lane: '#a5f3fc' },
  { name: 'Cinder Peak Caldera', sky: ['#160a2e', '#3b1155', '#7c2d4e', '#ff8500'], sun: '#ffd60a',
    groundA: '#2b2d42', groundB: '#23253a', sand: '#4a1942', sea: '#ff8500',
    roadA: '#1d1d28', roadB: '#191924', rumbleA: '#ff8500', rumbleB: '#ffd60a', lane: '#ffd60a' },
];

const CURVE = { NONE: 0, EASY: 2, MED: 4, HARD: 6 };
const HILL = { NONE: 0, LOW: 20, MED: 40, HIGH: 60 };
const LENGTH = { SHORT: 25, MED: 50, LONG: 100 };

let segments = [];
export const trackLength = () => segments.length * SEG_LEN;
export const getSegments = () => segments;

function lastY() { return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y; }

function addSegment(curve, y) {
  const n = segments.length;
  segments.push({
    index: n, curve,
    p1: { world: { y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [], cars: [], items: [], bananas: [],
    color: Math.floor(n / RUMBLE) % 2, zone: 0, fog: 0, looped: false, clip: 0,
  });
}

function addRoad(enter, hold, leave, curve, y) {
  const startY = lastY(), endY = startY + y * SEG_LEN, total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}
const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

function addStraight(n = LENGTH.MED) { addRoad(n, n, n, CURVE.NONE, HILL.NONE); }
function addHill(n = LENGTH.MED, h = HILL.MED) { addRoad(n, n, n, CURVE.NONE, h); }
function addCurve(n = LENGTH.MED, c = CURVE.MED, h = HILL.NONE) { addRoad(n, n, n, c, h); }
function addSCurves() {
  addRoad(LENGTH.MED, LENGTH.MED, LENGTH.MED, -CURVE.EASY, HILL.NONE);
  addRoad(LENGTH.MED, LENGTH.MED, LENGTH.MED, CURVE.MED, HILL.MED);
  addRoad(LENGTH.MED, LENGTH.MED, LENGTH.MED, CURVE.EASY, -HILL.LOW);
  addRoad(LENGTH.MED, LENGTH.MED, LENGTH.MED, -CURVE.EASY, HILL.MED);
  addRoad(LENGTH.MED, LENGTH.MED, LENGTH.MED, -CURVE.MED, -HILL.MED);
}
function addDownhill(n = 200) { addRoad(n, n, n, -CURVE.EASY, -lastY() / SEG_LEN); }

// deterministic rng so screenshots and the minimap are stable
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildTrack() {
  segments = [];
  // Zone 0 — Sunset Cove Sprint: grid, pier straights, lighthouse bend
  addStraight(25);
  addCurve(LENGTH.MED, CURVE.EASY, HILL.LOW);
  addSCurves();
  addCurve(LENGTH.LONG, CURVE.MED, HILL.MED);
  addStraight();
  addHill(LENGTH.MED, HILL.HIGH);
  addCurve(LENGTH.MED, -CURVE.HARD, -HILL.LOW);
  // Zone 1 — Neon Alley Nights: alley esses and a hard hairpin
  addCurve(LENGTH.MED, CURVE.MED, HILL.NONE);
  addSCurves();
  addCurve(LENGTH.LONG, -CURVE.HARD, HILL.LOW);
  addStraight();
  addHill(LENGTH.MED, HILL.MED);
  addCurve(LENGTH.MED, CURVE.HARD, -HILL.MED);
  // Zone 2 — Cinder Peak Caldera: switchback climb, rim sweep home
  addCurve(LENGTH.LONG, CURVE.EASY, HILL.HIGH);
  addSCurves();
  addCurve(LENGTH.MED, -CURVE.MED, -HILL.LOW);
  addDownhill(60);

  const total = segments.length;
  const zoneOf = i => (i < total * 0.36 ? 0 : i < total * 0.68 ? 1 : 2);
  const rand = rng(20261223);
  const propsByZone = [
    ['palm', 'palm', 'sign', 'rock', 'umbrella', 'palm', 'billboard'],
    ['lamp', 'building', 'lamp', 'neon', 'building', 'sign'],
    ['basalt', 'emberpine', 'basalt', 'rock', 'sign', 'emberpine'],
  ];
  for (let n = 0; n < total; n++) {
    const seg = segments[n];
    seg.zone = zoneOf(n);
    const props = propsByZone[seg.zone];
    if (n % 3 === 0) seg.sprites.push({ type: props[Math.floor(rand() * props.length)], offset: -(1.6 + rand() * 2.2), seed: rand() });
    if (n % 3 === 1) seg.sprites.push({ type: props[Math.floor(rand() * props.length)], offset: 1.6 + rand() * 2.2, seed: rand() });
    // second, farther row so the horizon never looks empty
    if (n % 4 === 2) seg.sprites.push({ type: props[Math.floor(rand() * props.length)], offset: (n % 8 === 2 ? -1 : 1) * (3.4 + rand() * 1.8), seed: rand() });
    if (n % 17 === 8) seg.sprites.push({ type: 'sign', offset: n % 34 === 8 ? -1.35 : 1.35, seed: rand() });
    // crowd grandstands at regular intervals, alternating sides
    if (n % 230 === 90) seg.sprites.push({ type: 'grandstand', offset: (Math.floor(n / 230) % 2 ? 1.55 : -1.55), seed: rand() });
    // hot-air balloons drifting over the course
    if (n % 380 === 210) seg.sprites.push({ type: 'balloon', offset: (Math.floor(n / 380) % 2 ? -2.1 : 2.1), seed: rand() });
    // item box rows: three across the road
    if (n % 55 === 30) for (const off of [-0.55, 0, 0.55]) seg.items.push({ offset: off, taken: 0 });
    if (n % 90 === 60) seg.bananas.push({ offset: (rand() - 0.5) * 1.2, dropped: false });
  }
  // landmarks
  const put = (frac, type, offset) => segments[Math.floor(total * frac) % total].sprites.push({ type, offset, seed: 0.5 });
  put(0.10, 'lighthouse', -3.2); put(0.30, 'ferris', 3.4);
  put(0.48, 'tower', -3.0); put(0.62, 'neonarch', 0);
  put(0.815, 'volcano', -3.1); put(0.92, 'basalt', -2.4); put(0.005, 'arch', 0);
  // striped banner gantries over the road (sparse, purely decorative)
  for (const f of [0.16, 0.34, 0.52, 0.70, 0.88]) put(f, 'gantry', 0);
  return segments;
}

export function findSegment(z) {
  return segments[Math.floor(z / SEG_LEN) % segments.length];
}

// Minimap outline: integrate heading from curves once.
export function trackOutline() {
  const pts = []; let x = 0, y = 0, ang = -Math.PI / 2;
  for (const seg of segments) {
    ang += seg.curve * 0.0016;
    x += Math.cos(ang) * 2.2; y += Math.sin(ang) * 2.2;
    pts.push({ x, y });
  }
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  return { pts, minX, maxX, minY, maxY };
}
