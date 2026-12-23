// Track building: a closed loop of segments with curves and hills,
// in six named scenery zones (anchors: MAP 1/6 Sunset Cove seaside,
// MAP 2/6 Sahara desert, MAP 3/6 Emerald Forest, MAP 4/6 Glacier Pass,
// MAP 5/6 Cinder Peak volcano, MAP 6/6 Neon Alley). Each segment
// carries roadside props, item boxes and hazards.

export const SEG_LEN = 200;          // world units per segment
export const RUMBLE = 3;             // segments per rumble stripe
export const ROAD_W = 2100;          // half-width of the road
export const LANES = 3;

// Six themed maps around one loop: seaside, desert, forest, glacier,
// volcano, neon night market. bg = AI-painted backdrop (null = procedural).
export const ZONES = [
  { /* MAP 1/6 seaside */ name: 'Sunset Cove Sprint', theme: 'seaside', bg: 'assets/bg-sunset.jpg',
    sky: ['#2a0a5e', '#6d6fe0', '#ff7e67', '#ffd166'], sun: '#fff3b0', hills: ['#6d28a8', '#4c1d95'], accent: '#ff2e88',
    groundA: '#00a878', groundB: '#00916e', sand: '#ffd166', sea: '#00c2a8',
    roadA: '#3d405b', roadB: '#353850', rumbleA: '#ff2e88', rumbleB: '#fff3e2', lane: '#ffe66d' },
  { /* MAP 2/6 desert */ name: 'Sahara Dune Dash', theme: 'desert', bg: null,
    sky: ['#3b0764', '#d6336c', '#ff7b00', '#ffe29a'], sun: '#fff3c4', hills: ['#c2410c', '#9a3412'], accent: '#ffd60a',
    groundA: '#f4a259', groundB: '#ee964b', sand: '#ffd166', sea: '#f4a259',
    roadA: '#5c4033', roadB: '#52382c', rumbleA: '#ef233c', rumbleB: '#fff3e2', lane: '#fff7cc' },
  { /* MAP 3/6 forest */ name: 'Emerald Forest Run', theme: 'forest', bg: null,
    sky: ['#062e5e', '#0e7490', '#22c55e', '#ecfccb'], sun: '#fff7cc', hills: ['#166534', '#14532d'], accent: '#a3e635',
    groundA: '#16a34a', groundB: '#15803d', sand: '#a16207', sea: '#0e7490',
    roadA: '#44403c', roadB: '#3d3833', rumbleA: '#facc15', rumbleB: '#f5f0e6', lane: '#fef9c3' },
  { /* MAP 4/6 glacier */ name: 'Glacier Pass GP', theme: 'glacier', bg: null, stars: true,
    sky: ['#020617', '#1e3a8a', '#0284c7', '#bae6fd'], sun: '#f4f6ff', hills: ['#38bdf8', '#2563eb'], accent: '#34d399',
    groundA: '#f0f9ff', groundB: '#e0f2fe', sand: '#bae6fd', sea: '#38bdf8',
    roadA: '#155e75', roadB: '#164e63', rumbleA: '#22d3ee', rumbleB: '#ffffff', lane: '#ffffff' },
  { /* MAP 5/6 volcano */ name: 'Cinder Peak Caldera', theme: 'volcano', bg: 'assets/bg-cinder.jpg',
    sky: ['#12002e', '#4c0519', '#9d0208', '#ff8500'], sun: '#ffd60a', hills: ['#581c87', '#2e1065'], accent: '#ff8500',
    groundA: '#312e4a', groundB: '#26243d', sand: '#6d28d9', sea: '#ff8500',
    roadA: '#17141f', roadB: '#120f18', rumbleA: '#ff8500', rumbleB: '#ffd60a', lane: '#ffd60a' },
  { /* MAP 6/6 neon */ name: 'Neon Alley Nights', theme: 'neon', bg: 'assets/bg-neon.jpg', stars: true,
    sky: ['#030014', '#1e1b4b', '#4c1d95', '#831843'], sun: '#f4f6ff', hills: ['#312e81', '#1e1b4b'], accent: '#22d3ee',
    groundA: '#2e2a5e', groundB: '#1e1b4b', sand: '#4c1d95', sea: '#0a1a3a',
    roadA: '#1f1f38', roadB: '#1a1a30', rumbleA: '#ff2e88', rumbleB: '#22d3ee', lane: '#a5f3fc' },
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
  // Geometry A — grid, pier straights, lighthouse bend (zones are
  // assigned by loop fraction below: MAP 1/6..6/6 each take 1/6)
  addStraight(25);
  addCurve(LENGTH.MED, CURVE.EASY, HILL.LOW);
  addSCurves();
  addCurve(LENGTH.LONG, CURVE.MED, HILL.MED);
  addStraight();
  addHill(LENGTH.MED, HILL.HIGH);
  addCurve(LENGTH.MED, -CURVE.HARD, -HILL.LOW);
  // Geometry B — esses and a hard hairpin
  addCurve(LENGTH.MED, CURVE.MED, HILL.NONE);
  addSCurves();
  addCurve(LENGTH.LONG, -CURVE.HARD, HILL.LOW);
  addStraight();
  addHill(LENGTH.MED, HILL.MED);
  addCurve(LENGTH.MED, CURVE.HARD, -HILL.MED);
  // Geometry C — switchback climb, rim sweep home
  addCurve(LENGTH.LONG, CURVE.EASY, HILL.HIGH);
  addSCurves();
  addCurve(LENGTH.MED, -CURVE.MED, -HILL.LOW);
  addDownhill(60);

  const total = segments.length;
  const zoneOf = i => Math.min(ZONES.length - 1, Math.floor(i / total * ZONES.length));
  const rand = rng(20261223);
  const propsByZone = [
    ['palm', 'palm', 'sign', 'rock', 'umbrella', 'palm', 'billboard'],
    ['cactus', 'rock', 'cactus', 'sign', 'dune', 'cactus', 'billboard'],
    ['oak', 'pine', 'oak', 'mushroom', 'pine', 'sign', 'cabin'],
    ['pine', 'crystal', 'snowman', 'pine', 'crystal', 'sign', 'cabin'],
    ['basalt', 'emberpine', 'basalt', 'rock', 'sign', 'emberpine'],
    ['lamp', 'building', 'lamp', 'neon', 'building', 'sign'],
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
  // mega landmarks: one colossal set piece per zone side, seen from afar
  put(0.045, 'megalighthouse', -3.3); put(0.115, 'megaferris', 3.5);
  put(0.205, 'pyramid', -3.6); put(0.275, 'colossus', 3.4);
  put(0.375, 'worldtree', -3.5); put(0.445, 'worldtree', 3.8);
  put(0.545, 'crystalcluster', -3.3); put(0.605, 'crystalcluster', 3.6);
  put(0.705, 'megavolcano', -3.6); put(0.765, 'lavafall', 3.4);
  put(0.875, 'neontower', -3.4); put(0.935, 'neontower', 3.5);
  put(0.86, 'neonarch', 0); put(0.005, 'arch', 0);
  // striped banner gantries over the road (sparse, purely decorative)
  for (const f of [0.16, 0.34, 0.52, 0.70, 0.88]) put(f, 'gantry', 0);
  // checker gate strips where each themed map begins
  for (let zi = 1; zi < ZONES.length; zi++) {
    const at = Math.floor(total * zi / ZONES.length);
    for (let k = 0; k < 3; k++) segments[(at + k) % total].checker = true;
  }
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
