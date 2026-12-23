// TURBO TINY GP — Eight Karts. Zero Brakes.
// Pseudo-3D kart racer: race 7 named AI rivals over 3 laps through
// Sunset Cove Sprint, Neon Alley Nights and Cinder Peak Caldera.
// Drift for boost, grab item boxes (chili rocket / bubble shield /
// soap slick / magnet horseshoe / thunder drum / homing rocket) rolled
// from rubber-band position pools, finish first. Canvas 2D, zero
// assets, synthesized audio.
import { buildTrack, findSegment, trackLength, trackOutline, SEG_LEN, ROAD_W, ZONES } from './track.js';
import { drawSky, drawSegment, drawFog, drawProp, drawItemBox, drawBanana, drawSoap, drawKart, W, H } from './render.js';
import { initAudio, engine, sfx } from './audio.js';

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');

const CAM_H = 1080, CAM_DEPTH = 0.84, DRAW_DIST = 110, FOG_DENSITY = 4.2;
const PLAYER_Z = CAM_H * CAM_DEPTH;
const MAX_SPEED = SEG_LEN * 60;
const ACCEL = MAX_SPEED / 4.5, BRAKE = -MAX_SPEED, DECEL = -MAX_SPEED / 6;
const OFFROAD_DECEL = -MAX_SPEED / 1.1, OFFROAD_LIMIT = MAX_SPEED / 3.6;
const CENTRIFUGAL = 0.31;
const TOTAL_LAPS = 3;

// Rival racers (design pack): speed = top-speed factor, aggression =
// racing-line hunger, errorRate = chance per corner of a visible mistake.
const RACERS = [
  { id: 'vex',   name: 'VEX',   speed: 1.02, aggression: 0.9,  errorRate: 0.03, trashTalk: 'Second place suits you.' },
  { id: 'mochi', name: 'MOCHI', speed: 0.97, aggression: 0.7,  errorRate: 0.14, trashTalk: 'Oops! Was that your kart?' },
  { id: 'baron', name: 'BARON', speed: 1.00, aggression: 0.8,  errorRate: 0.08, trashTalk: 'Peasants, kindly move aside.' },
  { id: 'pippa', name: 'PIPPA', speed: 0.96, aggression: 0.6,  errorRate: 0.16, trashTalk: "I'm not small, I'm aerodynamic!" },
  { id: 'rusty', name: 'RUSTY', speed: 0.95, aggression: 0.4,  errorRate: 0.10, trashTalk: "This kart's older than you." },
  { id: 'nova',  name: 'NOVA',  speed: 0.99, aggression: 0.85, errorRate: 0.18, trashTalk: 'Watch this. No, seriously, watch.' },
  { id: 'grumb', name: 'GRUMB', speed: 0.98, aggression: 0.5,  errorRate: 0.05, trashTalk: 'Shortcuts are just cheating, kid.' },
];

// Playable racers for the title-screen picker: colorIdx into the kart
// palette, plus small stat trade-offs (top speed / accel / drift charge).
const PLAYABLE = [
  { name: 'RUBY',  role: 'Balanced',  stat: 'all-round ★★★', colorIdx: 0, top: 1.00, accel: 1.00, drift: 1.00 },
  { name: 'AZURE', role: 'Top-speed pro', stat: 'speed ★★★',     colorIdx: 1, top: 1.035, accel: 0.92, drift: 0.95 },
  { name: 'JADE',  role: 'Rocket start', stat: 'accel ★★★',    colorIdx: 2, top: 0.985, accel: 1.16, drift: 0.95 },
  { name: 'VIOLET', role: 'Drift artist', stat: 'drift ★★★',     colorIdx: 3, top: 0.995, accel: 0.97, drift: 1.35 },
];
// Track picker: each choice starts the race in a different scenery zone
// and nudges rival pace (difficulty). frac = start point along the loop.
const TRACK_CHOICES = [
  { name: 'SUNSET COVE', sub: 'Palm bends · easy',    frac: 0,    pace: 0.97, cols: ['#ff9a8b', '#2ec4b6'] },
  { name: 'NEON ALLEY',  sub: 'Hairpins · medium',    frac: 0.36, pace: 1.00, cols: ['#ff2e88', '#22d3ee'] },
  { name: 'CINDER PEAK', sub: 'Caldera rim · hard',   frac: 0.68, pace: 1.03, cols: ['#ff8500', '#ffd60a'] },
];
let selRacer = 0, selTrack = 0;
const playerSpec = () => PLAYABLE[selRacer];
const trackChoice = () => TRACK_CHOICES[selTrack];

// Items with rubber-band weights by position band: leader defends,
// mid mixes, back gets comeback tools. Weights sum to 100 per band.
const ITEMS = [
  { id: 'chili',   name: 'Chili Rocket',     icon: '🌶️', hud: 'CHILI ROCKET!',   weights: { leader: 0,  mid: 25, back: 20 } },
  { id: 'shield',  name: 'Bubble Shield',    icon: '🫧', hud: 'SHIELD UP!',      weights: { leader: 40, mid: 20, back: 5 } },
  { id: 'soap',    name: 'Soap Slick',       icon: '🧼', hud: 'SLICK DROPPED!',  weights: { leader: 35, mid: 15, back: 0 } },
  { id: 'magnet',  name: 'Magnet Horseshoe', icon: '🧲', hud: 'MAGNET LOCKED!',  weights: { leader: 0,  mid: 15, back: 25 } },
  { id: 'thunder', name: 'Thunder Drum',     icon: '🥁', hud: 'THUNDER DRUM!',   weights: { leader: 0,  mid: 0,  back: 20 } },
  { id: 'rocket',  name: 'Homing Rocket',    icon: '🚀', hud: 'ROCKET AWAY!',    weights: { leader: 25, mid: 25, back: 30 } },
];
const itemById = id => ITEMS.find(i => i.id === id);
function rollItem(rank) {
  const band = rank <= 1 ? 'leader' : rank <= 5 ? 'mid' : 'back';
  let roll = Math.random() * 100;
  for (const it of ITEMS) { roll -= it.weights[band]; if (roll <= 0) return it.id; }
  return 'chili';
}

const COPY = {
  title: 'TURBO TINY GP', subtitle: 'Eight Karts. Zero Brakes.',
  pitch: 'Eight tiny karts, three wild tracks, and a pocketful of dirty tricks.',
  controlsHint: 'Arrows / WASD to drive · SHIFT drift · SPACE for item',
  banners: ['FINAL LAP!', 'PHOTO FINISH!', 'NEW LEADER!', 'DRIFT KING!',
    'SHIELD SAVES THE DAY!', 'THE PACK IS BUNCHED!', 'ONE CORNER TO GLORY!'],
};

const segments = buildTrack();
const TRACK_LEN = trackLength();
const outline = trackOutline();

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true; initAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (state === 'title') {
    // picker: ←/→ (or A/D) racer, ↑/↓ (or W/S) track, ENTER start
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') selRacer = (selRacer + PLAYABLE.length - 1) % PLAYABLE.length;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') selRacer = (selRacer + 1) % PLAYABLE.length;
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') selTrack = (selTrack + TRACK_CHOICES.length - 1) % TRACK_CHOICES.length;
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') selTrack = (selTrack + 1) % TRACK_CHOICES.length;
    else if (e.code === 'Enter' || e.code === 'Space') startCountdown();
  }
  else if (state === 'finish' && e.code === 'Enter') resetRace(), startCountdown();
  if (e.code === 'Space' && state === 'race') useItem();
});
addEventListener('keyup', e => { keys[e.code] = false; });
// Title-screen card geometry, shared by drawing and click hit-testing.
const RACER_CARDS = PLAYABLE.map((_, i) => ({ x: W / 2 - 401 + i * 204, y: 300, w: 190, h: 104 }));
const TRACK_CARDS = TRACK_CHOICES.map((_, i) => ({ x: W / 2 - 401 + i * 274, y: 448, w: 260, h: 72 }));
cv.addEventListener('pointerdown', e => {
  initAudio();
  if (state === 'title') {
    const rect = cv.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / rect.width * W;
    const my = (e.clientY - rect.top) / rect.height * H;
    const hit = (cards) => cards.findIndex(c => mx >= c.x && mx <= c.x + c.w && my >= c.y && my <= c.y + c.h);
    const ri = hit(RACER_CARDS), ti = hit(TRACK_CARDS);
    if (ri >= 0) selRacer = ri;
    else if (ti >= 0) selTrack = ti;
    else startCountdown();
  }
  else if (state === 'finish') { resetRace(); startCountdown(); }
});

let state = 'title';           // title | countdown | race | finish
let position = 0;              // camera z
let playerX = 0, speed = 0;
let skyOffset = 0, hillOffset = 0;
let lap = 1, raceTime = 0, lapStart = 0, lastLap = null, bestLap = null, raceDist = 0;
let countdown = 0, countShown = 4;
let item = null, boostT = 0, spinT = 0, driftCharge = 0, drifting = 0;
let shieldT = 0, magnetT = 0, prevRank = 8, talkCooldown = 0;
let banner = null, bannerT = 0, zoneShown = -1;
let finishOrder = [], playerRank = 8, demoT = 0;
let particles = [], rockets = [];
let shake = 0;

const racers = [];
const startZ = () => Math.floor(segments.length * trackChoice().frac) * SEG_LEN;
function resetRace() {
  racers.length = 0;
  for (let i = 0; i < 7; i++) {
    const spec = RACERS[i];
    racers.push({
      idx: i + 1, name: spec.name, spec,
      z: startZ() + PLAYER_Z + 500 + Math.floor(i / 2) * 1300 + (i % 2) * 450,
      dist: 500 + Math.floor(i / 2) * 1300 + (i % 2) * 450,
      offset: (i % 2 ? 0.45 : -0.45),
      speed: 0, topSpeed: MAX_SPEED * (0.90 + (spec.speed - 0.95) * 0.9) * trackChoice().pace,
      lanePhase: i * 1.7, spinT: 0, slowT: 0, mistakeT: 0, cornerCheck: 0,
      finished: false, finishTime: 0, lap: 1,
    });
  }
  position = startZ(); playerX = 0; speed = 0;
  lap = 1; raceTime = 0; lapStart = 0; lastLap = null; bestLap = null; raceDist = 0;
  item = null; boostT = 0; spinT = 0; driftCharge = 0; drifting = 0;
  shieldT = 0; magnetT = 0; prevRank = 8; talkCooldown = 0;
  finishOrder = []; particles = []; rockets = []; zoneShown = -1;
  for (const seg of segments) { seg.cars = []; for (const it of seg.items) it.taken = 0; }
}
resetRace();

function startCountdown() {
  resetRace();
  state = 'countdown'; countdown = 3.6; countShown = 4;
}
function showBanner(text, sub = '') { banner = { text, sub }; bannerT = 2.6; }
// Top-centre toast announcements (item pickups, drift boost, rank
// changes): icon + short text in a pill that pops in and fades out.
let toast = null, toastT = 0;
const TOAST_DUR = 2.3;
function showToast(icon, text, sub = '') { toast = { icon, text, sub }; toastT = TOAST_DUR; }

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const overlap = (x1, w1, x2, w2, pct = 1) => {
  const h1 = w1 * pct / 2, h2 = w2 * pct / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
};
const increase = (start, inc, max) => { let r = start + inc; while (r >= max) r -= max; while (r < 0) r += max; return r; };
const fmtTime = t => {
  if (t == null) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');

function useItem() {
  if (state !== 'race' || !item || spinT > 0) return;
  const def = itemById(item);
  if (item === 'chili') { boostT = 2.2; sfx.boost(); burst('flame'); }
  else if (item === 'shield') { shieldT = 12; sfx.pickup(); burst('star'); }
  else if (item === 'soap') {
    const seg = findSegment(position + PLAYER_Z - SEG_LEN * 2);
    seg.bananas.push({ offset: playerX, dropped: true, type: 'soap' });
    sfx.pickup();
  } else if (item === 'magnet') { magnetT = 3; sfx.rocket(); }
  else if (item === 'thunder') {
    let hit = 0;
    for (const r of racers) if (racerProgress(r) > totalProgress()) { r.slowT = 2; hit++; }
    shake = Math.max(shake, 0.3); sfx.bump();
    showToast('🥁', 'THUNDER DRUM!', hit ? `${hit} rival${hit > 1 ? 's' : ''} slowed ahead` : 'nobody ahead to slow');
  } else if (item === 'rocket') {
    rockets.push({ z: position + PLAYER_Z + 400, offset: playerX, speed: MAX_SPEED * 1.5 });
    sfx.rocket();
  }
  if (item !== 'thunder') showToast(def.icon, def.hud, def.name);
  item = null;
}

function burst(kind) {
  for (let i = 0; i < 26; i++) particles.push({
    x: W / 2 + (Math.random() - 0.5) * 90, y: H - 90 + Math.random() * 30,
    vx: (Math.random() - 0.5) * 260, vy: Math.random() * 200 + 60,
    life: 0.5 + Math.random() * 0.4, kind,
  });
}

// Progress is distance travelled, so starting mid-loop (track picker)
// keeps ranks and laps honest in every zone.
function totalProgress() { return raceDist; }
function racerProgress(r) { return r.dist || 0; }

function update(dt) {
  const playerSegment = findSegment(position + PLAYER_Z);
  const speedPct = speed / MAX_SPEED;
  const dx = dt * 2.1 * speedPct;
  const startPosition = position;

  if (state === 'title') {
    demoT += dt;
    position = increase(position, MAX_SPEED * 0.52 * dt, TRACK_LEN);
    playerX = Math.sin(demoT * 0.35) * 0.4;
    speed = MAX_SPEED * 0.52;
    updateRacers(dt, true);
    skyOffset = increase(skyOffset, 0.0011 * (playerSegment.curve) * speedPct, 1);
    hillOffset = increase(hillOffset, 0.0022 * (playerSegment.curve) * speedPct, 1);
    return;
  }

  if (state === 'countdown') {
    countdown -= dt;
    const c = Math.ceil(countdown - 0.6);
    if (c !== countShown && c >= 0) { countShown = c; sfx.count(c === 0); }
    playerRank = 1 + racers.filter(r => racerProgress(r) > totalProgress()).length;
    if (countdown <= 0.6) {
      state = 'race';
      const talker = RACERS[Math.floor(Math.random() * RACERS.length)];
      showBanner('GO!', `${talker.name}: “${talker.trashTalk}”`);
      talkCooldown = 6;
    }
    updateRacers(dt, false, true);
    return;
  }

  if (state === 'finish') {
    speed = Math.max(0, speed + DECEL * dt);
    position = increase(position, dt * speed, TRACK_LEN);
    updateRacers(dt, false);
    engine(speed / MAX_SPEED, false);
    return;
  }

  // ---- race ----
  raceTime += dt;
  const steer = (keys.ArrowLeft || keys.KeyA ? -1 : 0) + (keys.ArrowRight || keys.KeyD ? 1 : 0);
  const wantDrift = (keys.ShiftLeft || keys.ShiftRight) && steer !== 0 && speed > MAX_SPEED * 0.45 && spinT <= 0;

  if (spinT > 0) { spinT -= dt; speed = Math.max(MAX_SPEED * 0.12, speed - MAX_SPEED * 1.6 * dt); }
  else {
    playerX += dx * steer * (wantDrift ? 1.55 : 1);
    playerX -= dx * speedPct * playerSegment.curve * CENTRIFUGAL;
    if (keys.ArrowUp || keys.KeyW) speed += ACCEL * playerSpec().accel * dt;
    else if (keys.ArrowDown || keys.KeyS) speed += BRAKE * dt;
    else speed += DECEL * dt;
  }
  drifting = wantDrift ? steer : 0;
  if (wantDrift) {
    driftCharge = Math.min(1.6, driftCharge + dt * playerSpec().drift);
    if (Math.random() < 0.6) sfx.drift();
    particles.push({ x: W / 2 - steer * 55, y: H - 78, vx: -steer * (120 + Math.random() * 160), vy: -40 - Math.random() * 90, life: 0.45, kind: driftCharge > 0.9 ? 'spark2' : 'spark' });
  } else if (driftCharge > 0.45) {
    const turbo = driftCharge > 0.9;
    boostT = Math.max(boostT, turbo ? 1.5 : 0.8);
    showToast('💨', turbo ? 'DRIFT TURBO!' : 'DRIFT BOOST!', turbo ? 'full charge — hold on!' : '');
    sfx.boost(); driftCharge = 0;
  } else driftCharge = 0;

  if (shieldT > 0) shieldT -= dt;
  if (talkCooldown > 0) talkCooldown -= dt;
  if (magnetT > 0) {
    magnetT -= dt;
    // Magnet Horseshoe: slingshot toward the kart ahead
    const ahead = racers.filter(r => racerProgress(r) > totalProgress())
      .sort((a, b) => racerProgress(a) - racerProgress(b))[0];
    if (ahead) playerX += clamp(ahead.offset - playerX, -dt * 1.6, dt * 1.6);
    speed += MAX_SPEED * 0.55 * dt;
    if (Math.random() < 0.5) particles.push({ x: W / 2 + (Math.random() - 0.5) * 130, y: H - 120, vx: 0, vy: -160, life: 0.35, kind: 'star' });
  }
  const offroad = Math.abs(playerX) > 1;
  if (offroad && speed > OFFROAD_LIMIT) speed += OFFROAD_DECEL * dt;
  if (boostT > 0) { boostT -= dt; speed += MAX_SPEED * 0.85 * dt; }
  playerX = clamp(playerX, -2.4, 2.4);
  speed = clamp(speed, 0, MAX_SPEED * playerSpec().top * (boostT > 0 ? 1.28 : magnetT > 0 ? 1.18 : 1));

  position = increase(position, dt * speed, TRACK_LEN);
  skyOffset = increase(skyOffset, 0.0011 * playerSegment.curve * speedPct, 1);
  hillOffset = increase(hillOffset, 0.0022 * playerSegment.curve * speedPct, 1);

  // lap crossing (by distance, so mid-loop starts still run full laps)
  raceDist += dt * speed;
  if (raceDist >= lap * TRACK_LEN && speed > 0) {
    const lt = raceTime - lapStart; lapStart = raceTime;
    if (lap >= 1 && raceTime > 5) { lastLap = lt; if (!bestLap || lt < bestLap) bestLap = lt; }
    lap++;
    if (lap > TOTAL_LAPS) {
      state = 'finish';
      finishOrder.push({ name: 'YOU', time: raceTime, idx: 0 });
      sfx.fanfare();
    } else {
      showBanner(lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${lap}`, `last ${fmtTime(lastLap)} · best ${fmtTime(bestLap)}`);
      sfx.lap();
    }
  }

  // zone banner
  const zone = playerSegment.zone;
  if (zone !== zoneShown && raceTime > 2) {
    zoneShown = zone;
    if (raceTime > 4) showBanner(ZONES[zone].name.toUpperCase(), ['pier straight · lighthouse hairpin', 'lantern tunnel · watch the hairpin', 'caldera rim · lava cracks below'][zone]);
  }

  // collisions: props, items, bananas, rivals
  if (Math.abs(playerX) > 1) {
    for (const spr of playerSegment.sprites) {
      if (['arch', 'neonarch', 'gantry', 'balloon', 'grandstand'].includes(spr.type)) continue;
      if (overlap(playerX, 0.62, spr.offset, 0.55, 0.8) && speed > MAX_SPEED * 0.18) {
        speed = MAX_SPEED * 0.18; shake = 0.35; sfx.bump();
      }
    }
  }
  for (const it of playerSegment.items) {
    if (!it.taken && overlap(playerX, 0.7, it.offset, 0.5, 1)) {
      it.taken = 6;
      if (!item) {
        item = rollItem(playerRank); // rubber-band pool by position
        sfx.pickup();
        showToast(itemById(item).icon, `GOT: ${itemById(item).name.toUpperCase()}!`, 'SPACE to use');
        particles.push(...Array.from({ length: 14 }, () => ({ x: W / 2 + (Math.random() - 0.5) * 120, y: H - 170, vx: (Math.random() - 0.5) * 200, vy: -120 - Math.random() * 120, life: 0.6, kind: 'star' })));
      }
    }
  }
  for (const seg of segments) for (const it of seg.items) if (it.taken > 0) it.taken = Math.max(0, it.taken - dt);
  for (let i = playerSegment.bananas.length - 1; i >= 0; i--) {
    const b = playerSegment.bananas[i];
    if (overlap(playerX, 0.6, b.offset, 0.42, 1) && spinT <= 0 && speed > MAX_SPEED * 0.2) {
      playerSegment.bananas.splice(i, 1);
      if (shieldT > 0) {
        shieldT = 0; sfx.pickup(); burst('star');
        showToast('🫧', 'BLOCKED!', 'SHIELD SAVES THE DAY!');
      } else {
        spinT = b.type === 'soap' ? 1.4 : 1.15; shake = 0.3; sfx.spin();
        showToast(b.type === 'soap' ? '🧼' : '🍌', 'SPUN OUT!', b.type === 'soap' ? 'soap slick got you' : 'banana peel got you');
      }
    }
  }

  updateRacers(dt, false);

  // rockets
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.z = increase(r.z, r.speed * dt, TRACK_LEN);
    r.life = (r.life || 0) + dt;
    let hit = false;
    for (const racer of racers) {
      const dz = ((racer.z - r.z) % TRACK_LEN + TRACK_LEN) % TRACK_LEN;
      if (dz < SEG_LEN * 1.4 && Math.abs(racer.offset - r.offset) < 0.55) {
        racer.spinT = 1.6; hit = true;
        showToast('🚀', 'ROCKET HIT!', `${racer.name} spins out`);
        break;
      }
    }
    if (hit || r.life > 2.6) rockets.splice(i, 1);
  }

  // rank + trash talk when a rival passes you (or you take the lead)
  const mine = totalProgress();
  playerRank = 1 + racers.filter(r => racerProgress(r) > mine).length;
  if (playerRank !== prevRank && raceTime > 4 && talkCooldown <= 0) {
    if (playerRank > prevRank) {
      const passer = racers.filter(r => racerProgress(r) > mine)
        .sort((a, b) => racerProgress(a) - racerProgress(b))[0];
      if (passer) showToast('⚠️', `${passer.name} PASSES YOU!`, `“${passer.spec.trashTalk}”`);
    } else if (playerRank < prevRank) {
      showToast(playerRank === 1 ? '👑' : '⬆️',
        playerRank === 1 ? 'NEW LEADER!' : `UP TO ${ordinal(playerRank).toUpperCase()}!`,
        playerRank === 1 ? 'ONE CORNER TO GLORY!' : `${8 - playerRank} kart${8 - playerRank === 1 ? '' : 's'} behind you`);
    }
    talkCooldown = 7;
  }
  prevRank = playerRank;

  if (bannerT > 0) bannerT -= dt;
  if (toastT > 0) toastT -= dt;
  if (shake > 0) shake -= dt;
  engine(speed / MAX_SPEED, true);
}

function updateRacers(dt, demo, frozen = false) {
  for (const seg of segments) seg.cars = [];
  for (const r of racers) {
    if (!frozen) {
      if (r.spinT > 0) { r.spinT -= dt; r.speed = Math.max(MAX_SPEED * 0.1, r.speed - MAX_SPEED * 1.4 * dt); }
      else {
        // mild rubber-banding keeps the pack in screenshot range
        const gap = totalProgress() - racerProgress(r);
        let target = r.topSpeed * clamp(1 + gap / (TRACK_LEN * 0.55), 0.9, 1.09);
        if (r.slowT > 0) { r.slowT -= dt; target *= 0.55; }        // thunder drum
        if (r.mistakeT > 0) { r.mistakeT -= dt; target *= 0.82; }  // visible error
        r.speed += clamp(target - r.speed, -MAX_SPEED * dt, ACCEL * 0.82 * dt);
      }
      r.z = increase(r.z, r.speed * dt, TRACK_LEN);
      r.dist = (r.dist || 0) + r.speed * dt;
      if (state === 'race' && r.dist >= r.lap * TRACK_LEN) {
        r.lap++;
        if (r.lap > TOTAL_LAPS && !r.finished) {
          r.finished = true; r.finishTime = raceTime;
          finishOrder.push({ name: r.name, time: raceTime, idx: r.idx });
        }
      }
      const seg = findSegment(r.z);
      // aggression: hungrier rivals hug the racing line and swap lanes faster
      const laneTarget = Math.sin(raceTime * (0.35 + r.spec.aggression * 0.4) + r.lanePhase)
        * (0.35 + r.spec.aggression * 0.3) - seg.curve * 0.06;
      r.offset += clamp(laneTarget - r.offset, -dt * (0.35 + r.spec.aggression * 0.5), dt * (0.35 + r.spec.aggression * 0.5));
      // errorRate: a chance per corner of running wide
      r.cornerCheck -= dt;
      if (Math.abs(seg.curve) >= 4 && r.cornerCheck <= 0) {
        r.cornerCheck = 2.5;
        if (Math.random() < r.spec.errorRate && r.spinT <= 0) {
          r.mistakeT = 1.1;
          r.offset = clamp(r.offset + (seg.curve > 0 ? -0.5 : 0.5), -0.95, 0.95);
        }
      }
      r.offset = clamp(r.offset, -0.82, 0.82);
      // banana hits for AI
      for (let i = seg.bananas.length - 1; i >= 0; i--) {
        if (Math.abs(seg.bananas[i].offset - r.offset) < 0.4 && r.spinT <= 0 && Math.random() < 0.75) {
          const hz = seg.bananas.splice(i, 1)[0]; r.spinT = hz.type === 'soap' ? 1.4 : 1.2;
        }
      }
    }
    findSegment(r.z).cars.push(r);
  }
  // player vs rival bump
  if (state === 'race' && spinT <= 0) {
    const pSeg = findSegment(position + PLAYER_Z);
    for (const r of pSeg.cars) {
      if (overlap(playerX, 0.66, r.offset, 0.66, 0.85) && speed > r.speed) {
        speed = r.speed * 0.92; shake = Math.max(shake, 0.18); sfx.bump();
        r.offset += (r.offset > playerX ? 1 : -1) * 0.12;
      }
    }
  }
}

// ---- projection + render ----
function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
}

function render(time) {
  const baseSegment = findSegment(position);
  const basePct = (position % SEG_LEN) / SEG_LEN;
  const playerSegment = findSegment(position + PLAYER_Z);
  const playerPct = ((position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPct;
  const maxY = H;

  drawSky(ctx, playerSegment.zone, skyOffset, hillOffset, time);

  let x = 0, dxCurve = -(baseSegment.curve * basePct);
  const shakeX = shake > 0 ? (Math.random() - 0.5) * 14 * shake * 3 : 0;
  const shakeY = shake > 0 ? (Math.random() - 0.5) * 10 * shake * 3 : 0;
  ctx.save(); ctx.translate(shakeX, shakeY);

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segments[(baseSegment.index + n) % segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2) * (FOG_DENSITY / 5);
    seg.clip = maxY;
    const camZ = position - (seg.looped ? TRACK_LEN : 0);
    project(seg.p1, playerX * ROAD_W - x, playerY + CAM_H, camZ);
    project(seg.p2, playerX * ROAD_W - x - dxCurve, playerY + CAM_H, camZ);
    x += dxCurve; dxCurve += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawSegment(ctx, seg, seg.zone);
    drawFog(ctx, seg.p2.screen.y, seg.p1.screen.y - seg.p2.screen.y, seg.fog, seg.zone);
  }

  for (let n = DRAW_DIST - 1; n > 0; n--) {
    const seg = segments[(baseSegment.index + n) % segments.length];
    const scale = seg.p1.screen.scale;
    const destY = seg.p1.screen.y;
    for (const spr of seg.sprites) {
      const destX = seg.p1.screen.x + scale * spr.offset * ROAD_W * W / 2;
      // near-camera scale cap: roadside decor never swallows the screen
      const cap = spr.type === 'balloon' ? 1.5 : spr.type === 'grandstand' ? 2.1
        : spr.type === 'gantry' || spr.type === 'arch' || spr.type === 'neonarch' ? 2.3 : 2.55;
      const s = Math.min(scale * W * 1.85, cap);
      if (destY < H + 140 && s > 0.004) drawProp(ctx, spr.type, destX, destY, s, spr.seed, time);
    }
    for (const it of seg.items) {
      if (it.taken) continue;
      const destX = seg.p1.screen.x + scale * it.offset * ROAD_W * W / 2;
      drawItemBox(ctx, destX, destY, Math.min(scale * W * 1.15, 0.82), time);
    }
    for (const b of seg.bananas) {
      const destX = seg.p1.screen.x + scale * b.offset * ROAD_W * W / 2;
      const bs = Math.min(scale * W * 1.1, 1.0);
      if (b.type === 'soap') drawSoap(ctx, destX, destY, bs, time);
      else drawBanana(ctx, destX, destY, bs);
    }
    for (const r of seg.cars) {
      const pct = ((r.z % SEG_LEN) / SEG_LEN);
      const destX = seg.p1.screen.x + scale * r.offset * ROAD_W * W / 2;
      const s = scale * W * 1.28;
      if (s > 0.01) drawKart(ctx, destX, destY + pct * 6, s, r.idx, {
        name: s > 0.16 && state !== 'title' ? r.name : null, spin: r.spinT > 0 ? 1 : 0, time,
        boost: r.speed > MAX_SPEED * 0.97,
      });
    }
    for (const r of rockets) {
      if (findSegment(r.z) === seg) {
        const destX = seg.p1.screen.x + scale * r.offset * ROAD_W * W / 2;
        drawRocket(destX, destY - 40 * scale * W, scale * W);
      }
    }
  }

  // player kart (hidden on title demo? no — hero shot)
  const bounce = Math.sin(time * 22) * (speed / MAX_SPEED) * 2.2;
  const steerVis = (keys.ArrowLeft || keys.KeyA ? -1 : 0) + (keys.ArrowRight || keys.KeyD ? 1 : 0);
  drawKart(ctx, W / 2 - (speed / MAX_SPEED) * steerVis * 6, H - 58 + bounce, 1.32, playerSpec().colorIdx, {
    steer: steerVis, drift: drifting, boost: boostT > 0, spin: spinT > 0 ? 1 : 0,
    name: state === 'countdown' ? 'YOU' : null, isPlayer: true, time, shield: shieldT > 0,
  });

  // speed lines at boost
  if (boostT > 0 || speed > MAX_SPEED * 1.02) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + time * 0.7;
      const r0 = 330 + (i % 3) * 60, r1 = r0 + 90;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r0 * 1.5, H / 2 + Math.sin(a) * r0 * 0.72);
      ctx.lineTo(W / 2 + Math.cos(a) * r1 * 1.5, H / 2 + Math.sin(a) * r1 * 0.72);
      ctx.stroke();
    }
  }
  ctx.restore();

  drawParticles();
  drawHUD(time);
  if (state === 'title') drawTitle(time);
  if (state === 'countdown') drawCountdown();
  if (state === 'finish') drawFinish();
}

function drawRocket(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(Math.max(0.05, s), Math.max(0.05, s));
  ctx.fillStyle = '#e5e7eb';
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 30, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8452c';
  ctx.beginPath(); ctx.moveTo(-13, 6); ctx.lineTo(-26, 30); ctx.lineTo(-8, 26); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(13, 6); ctx.lineTo(26, 30); ctx.lineTo(8, 26); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -12, 8, 0, 7); ctx.fill();
  const fl = 26 + Math.random() * 16;
  const g = ctx.createLinearGradient(0, 26, 0, 26 + fl);
  g.addColorStop(0, '#fff7cc'); g.addColorStop(1, 'rgba(232,69,44,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-8, 26); ctx.lineTo(8, 26); ctx.lineTo(0, 26 + fl); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life * 2, 0, 1);
    ctx.fillStyle = p.kind === 'spark2' ? '#22d3ee' : p.kind === 'spark' ? '#fbbf24' : p.kind === 'star' ? '#a5f3fc' : '#f59e0b';
    const r = p.kind === 'flame' ? 7 : 4;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function panel(x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(12,8,28,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,148,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
}

function drawHUD(time) {
  if (state === 'title') return;
  // position + lap (top-left)
  panel(22, 20, 208, 104);
  ctx.fillStyle = '#ffd194'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('POSITION', 40, 48);
  ctx.fillStyle = '#fff'; ctx.font = '900 52px system-ui';
  ctx.fillText(ordinal(playerRank), 38, 102);
  ctx.font = 'bold 19px system-ui'; ctx.fillStyle = '#a5f3fc';
  ctx.fillText(`/ 8`, 128, 102);
  ctx.fillStyle = '#ffd194'; ctx.font = 'bold 15px system-ui';
  ctx.fillText(`LAP ${Math.min(lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 168, 48);
  for (let i = 0; i < TOTAL_LAPS; i++) {
    ctx.fillStyle = i < lap - 1 ? '#4ade80' : i === lap - 1 ? '#facc15' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(176 + i * 18, 66, 6, 0, 7); ctx.fill();
  }
  // times (top-right)
  panel(W - 252, 20, 230, 104);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd194'; ctx.font = 'bold 14px system-ui';
  ctx.fillText('TIME', W - 42, 46);
  ctx.fillStyle = '#fff'; ctx.font = '900 34px ui-monospace, monospace';
  ctx.fillText(fmtTime(raceTime), W - 42, 82);
  ctx.font = 'bold 14px ui-monospace, monospace'; ctx.fillStyle = '#c4b5fd';
  ctx.fillText(`BEST ${fmtTime(bestLap)}`, W - 42, 108);
  // speed (bottom-right)
  const kmh = Math.round(speed / MAX_SPEED * 168);
  panel(W - 212, H - 118, 190, 96);
  ctx.fillStyle = boostT > 0 ? '#fbbf24' : '#fff';
  ctx.font = '900 56px system-ui'; ctx.textAlign = 'right';
  ctx.fillText(String(kmh), W - 92, H - 52);
  ctx.font = 'bold 17px system-ui'; ctx.fillStyle = '#ffd194';
  ctx.fillText('km/h', W - 40, H - 52);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(W - 192, H - 40, 150, 9, 5); ctx.fill();
  ctx.fillStyle = boostT > 0 ? '#f59e0b' : '#22d3ee';
  ctx.beginPath(); ctx.roundRect(W - 192, H - 40, 150 * clamp(speed / (MAX_SPEED * 1.28), 0, 1), 9, 5); ctx.fill();
  // item slot (bottom-left) — icon + English name, design-pack HUD copy
  panel(22, H - 118, 196, 96);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd194'; ctx.font = 'bold 13px system-ui';
  ctx.fillText('ITEM · SPACE', 120, H - 94);
  if (item) {
    const def = itemById(item);
    const bob = Math.sin(time * 4) * 3;
    ctx.font = '42px system-ui';
    ctx.fillText(def.icon, 120, H - 48 + bob);
    ctx.font = '900 16px system-ui'; ctx.fillStyle = '#fff';
    ctx.fillText(def.name.toUpperCase(), 120, H - 28);
  } else if (shieldT > 0) {
    ctx.font = '42px system-ui'; ctx.fillText('🫧', 120, H - 48);
    ctx.font = '900 16px system-ui'; ctx.fillStyle = '#a5f3fc';
    ctx.fillText(`SHIELD ${Math.ceil(shieldT)}s`, 120, H - 28);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(95, H - 84, 50, 50, 10); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = 'bold 26px system-ui';
    ctx.fillText('?', 120, H - 50);
  }
  // drift charge
  if (driftCharge > 0.05 || drifting) {
    ctx.fillStyle = 'rgba(12,8,28,0.6)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 110, H - 44, 220, 16, 8); ctx.fill();
    ctx.fillStyle = driftCharge > 0.9 ? '#22d3ee' : '#fbbf24';
    ctx.beginPath(); ctx.roundRect(W / 2 - 106, H - 40, 212 * clamp(driftCharge / 0.9, 0, 1), 8, 4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(driftCharge > 0.9 ? 'RELEASE FOR TURBO!' : 'DRIFTING…', W / 2, H - 52);
  }
  drawMinimap();
  drawStandings();
  // banner
  if (banner && bannerT > 0) {
    const a = clamp(bannerT / 0.5, 0, 1);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = '900 64px system-ui';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(banner.text, W / 2 + 3, 176);
    const g = ctx.createLinearGradient(0, 120, 0, 180);
    g.addColorStop(0, '#fff7cc'); g.addColorStop(1, '#f59e0b');
    ctx.fillStyle = g;
    ctx.fillText(banner.text, W / 2, 172);
    if (banner.sub) {
      ctx.font = 'bold 20px system-ui'; ctx.fillStyle = '#fff';
      ctx.fillText(banner.sub, W / 2, 206);
    }
    ctx.globalAlpha = 1;
  }
  // top-centre toast: pops in with a slight overshoot, then fades
  if (toast && toastT > 0) {
    const age = TOAST_DUR - toastT;
    const pop = age < 0.28 ? 0.7 + 0.3 * (1 - Math.pow(1 - age / 0.28, 3)) + Math.sin(age / 0.28 * Math.PI) * 0.06 : 1;
    const alpha = clamp(toastT / 0.45, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W / 2, 66); ctx.scale(pop, pop);
    ctx.font = '900 34px system-ui';
    const tw = ctx.measureText(toast.text).width;
    ctx.font = 'bold 15px system-ui';
    const sw = toast.sub ? ctx.measureText(toast.sub).width : 0;
    const pw = Math.max(tw + 92, sw + 56);
    ctx.fillStyle = 'rgba(12,8,28,0.82)';
    ctx.beginPath(); ctx.roundRect(-pw / 2, -34, pw, toast.sub ? 76 : 60, 30); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,148,0.85)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '34px system-ui';
    ctx.fillText(toast.icon, -tw / 2 - 30, 12);
    ctx.font = '900 34px system-ui';
    const tg2 = ctx.createLinearGradient(0, -24, 0, 14);
    tg2.addColorStop(0, '#fff7cc'); tg2.addColorStop(1, '#f59e0b');
    ctx.fillStyle = tg2;
    ctx.fillText(toast.text, 22, 12);
    if (toast.sub) {
      ctx.font = 'bold 15px system-ui'; ctx.fillStyle = '#e0f2fe';
      ctx.fillText(toast.sub, 0, 34);
    }
    ctx.restore();
  }
  // controls hint
  ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText(COPY.controlsHint, W / 2, H - 12);
}

function drawMinimap() {
  const mw = 168, mh = 128, mx = W - mw - 22, my = 140;
  panel(mx, my, mw, mh, 0.5);
  const sx = v => mx + 14 + (v - outline.minX) / (outline.maxX - outline.minX) * (mw - 28);
  const sy = v => my + 12 + (v - outline.minY) / (outline.maxY - outline.minY) * (mh - 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  outline.pts.forEach((p, i) => i ? ctx.lineTo(sx(p.x), sy(p.y)) : ctx.moveTo(sx(p.x), sy(p.y)));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = 'rgba(20,16,40,0.9)'; ctx.lineWidth = 2; ctx.stroke();
  const dot = (z, color, r) => {
    const p = outline.pts[Math.floor(((z % TRACK_LEN) + TRACK_LEN) % TRACK_LEN / SEG_LEN) % outline.pts.length];
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  };
  for (const r of racers) dot(r.z, ['#2563eb', '#16a34a', '#9333ea', '#f59e0b', '#db2777', '#0891b2', '#65a30d'][r.idx - 1], 4);
  dot(position + PLAYER_Z, '#e8452c', 6);
}

function drawStandings() {
  const rows = [{ name: 'YOU', prog: totalProgress(), idx: 0 },
    ...racers.map(r => ({ name: r.name, prog: racerProgress(r), idx: r.idx }))]
    .sort((a, b) => b.prog - a.prog);
  panel(22, 140, 150, 196, 0.5);
  ctx.textAlign = 'left'; ctx.font = 'bold 13px system-ui'; ctx.fillStyle = '#ffd194';
  ctx.fillText('STANDINGS', 38, 164);
  rows.forEach((r, i) => {
    const y = 188 + i * 19;
    ctx.fillStyle = r.idx === 0 ? '#fbbf24' : 'rgba(255,255,255,0.85)';
    ctx.font = r.idx === 0 ? '900 14px system-ui' : 'bold 13px system-ui';
    ctx.fillText(`${i + 1}. ${r.name}`, 38, y);
  });
}

function drawTitle(time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(10,4,26,0.62)'); g.addColorStop(0.4, 'rgba(10,4,26,0.18)');
  g.addColorStop(1, 'rgba(10,4,26,0.68)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 24px system-ui'; ctx.fillStyle = '#a5f3fc';
  ctx.fillText('★  E I G H T   K A R T S  ·  Z E R O   B R A K E S  ★', W / 2, 58);
  ctx.font = '900 92px system-ui';
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillText(COPY.title, W / 2 + 4, 146);
  const tg = ctx.createLinearGradient(0, 66, 0, 148);
  tg.addColorStop(0, '#fff7cc'); tg.addColorStop(0.55, '#ffb347'); tg.addColorStop(1, '#e8452c');
  ctx.fillStyle = tg; ctx.fillText(COPY.title, W / 2, 142);
  ctx.font = 'bold 21px system-ui'; ctx.fillStyle = '#fff';
  ctx.fillText(`${COPY.subtitle}  Sunset Cove → Neon Alley → Cinder Peak`, W / 2, 176);
  const pills = ['🏁 3 LAPS', '🌶️ 6 ITEMS', '🫧 BUBBLE SHIELD', '💨 DRIFT BOOST', '🏆 7 RIVALS'];
  ctx.font = 'bold 15px system-ui';
  const widths = pills.map(p => ctx.measureText(p).width + 28);
  let px = W / 2 - widths.reduce((a, b) => a + b + 10, -10) / 2;
  pills.forEach((p, i) => {
    ctx.fillStyle = 'rgba(12,8,28,0.78)';
    ctx.beginPath(); ctx.roundRect(px, 192, widths[i], 34, 17); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,148,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffe9b0'; ctx.fillText(p, px + widths[i] / 2, 214);
    px += widths[i] + 10;
  });
  // ---- racer picker cards (opaque, so demo nameplates never bleed through)
  ctx.font = '900 17px system-ui'; ctx.fillStyle = '#ffd194';
  ctx.fillText('—  C H O O S E   Y O U R   R A C E R   ← →  —', W / 2, 282);
  PLAYABLE.forEach((r, i) => {
    const c = RACER_CARDS[i], sel = i === selRacer;
    ctx.fillStyle = sel ? 'rgba(58,32,8,0.94)' : 'rgba(12,8,28,0.88)';
    ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 16); ctx.fill();
    ctx.strokeStyle = sel ? '#fbbf24' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = sel ? 3.5 : 1.5; ctx.stroke();
    drawKart(ctx, c.x + c.w / 2, c.y + 62, 0.42, r.colorIdx, { time });
    ctx.font = '900 19px system-ui';
    ctx.fillStyle = sel ? '#fbbf24' : '#fff';
    ctx.fillText(r.name, c.x + c.w / 2, c.y + 84);
    ctx.font = 'bold 12.5px system-ui'; ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillText(`${r.role} · ${r.stat}`, c.x + c.w / 2, c.y + 99);
  });
  // ---- track picker cards
  ctx.font = '900 17px system-ui'; ctx.fillStyle = '#ffd194';
  ctx.fillText('—  C H O O S E   Y O U R   T R A C K   ↑ ↓  —', W / 2, 432);
  TRACK_CHOICES.forEach((t, i) => {
    const c = TRACK_CARDS[i], sel = i === selTrack;
    ctx.fillStyle = sel ? 'rgba(58,32,8,0.94)' : 'rgba(12,8,28,0.88)';
    ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 16); ctx.fill();
    ctx.strokeStyle = sel ? '#fbbf24' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = sel ? 3.5 : 1.5; ctx.stroke();
    ctx.font = '900 20px system-ui';
    ctx.fillStyle = sel ? '#fbbf24' : '#fff';
    ctx.fillText(t.name, c.x + c.w / 2, c.y + 28);
    const bar = ctx.createLinearGradient(c.x + 26, 0, c.x + c.w - 26, 0);
    bar.addColorStop(0, t.cols[0]); bar.addColorStop(1, t.cols[1]);
    ctx.fillStyle = bar;
    ctx.beginPath(); ctx.roundRect(c.x + 26, c.y + 38, c.w - 52, 10, 5); ctx.fill();
    ctx.font = 'bold 13px system-ui'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(t.sub, c.x + c.w / 2, c.y + 64);
  });
  const pulse = 1 + Math.sin(time * 3.4) * 0.03;
  ctx.save(); ctx.translate(W / 2, 584); ctx.scale(pulse, pulse);
  const bg = ctx.createLinearGradient(0, -30, 0, 30);
  bg.addColorStop(0, '#ff7a45'); bg.addColorStop(1, '#e8452c');
  ctx.fillStyle = bg;
  ctx.shadowColor = 'rgba(232,69,44,0.8)'; ctx.shadowBlur = 30;
  ctx.beginPath(); ctx.roundRect(-180, -31, 360, 62, 31); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff'; ctx.font = '900 28px system-ui';
  ctx.fillText('▶  START RACE', 0, 10);
  ctx.restore();
  ctx.font = 'bold 15px system-ui'; ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(`${COPY.controlsHint} · ENTER start`, W / 2, 650);
}

function drawCountdown() {
  const c = Math.ceil(countdown - 0.6);
  ctx.textAlign = 'center';
  ctx.font = '900 170px system-ui';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(c > 0 ? String(c) : 'GO!', W / 2 + 5, 360);
  ctx.fillStyle = c > 0 ? '#fbbf24' : '#4ade80';
  ctx.fillText(c > 0 ? String(c) : 'GO!', W / 2, 354);
  // starting grid names
  ctx.font = 'bold 19px system-ui'; ctx.fillStyle = '#fff';
  ctx.fillText(`${trackChoice().name} · ${playerSpec().name} · 3 LAPS · ZERO BRAKES`, W / 2, 410);
}

function drawFinish() {
  ctx.fillStyle = 'rgba(8,4,20,0.58)'; ctx.fillRect(0, 0, W, H);
  const rows = [...finishOrder];
  const rest = racers.filter(r => !r.finished)
    .sort((a, b) => racerProgress(b) - racerProgress(a))
    .map(r => ({ name: r.name, time: null, idx: r.idx }));
  const all = [...rows, ...rest].slice(0, 8);
  const myPlace = all.findIndex(r => r.idx === 0) + 1;
  panel(W / 2 - 280, 92, 560, 470, 0.82);
  ctx.textAlign = 'center';
  ctx.font = '900 58px system-ui';
  const g = ctx.createLinearGradient(0, 110, 0, 175);
  g.addColorStop(0, '#fff7cc'); g.addColorStop(1, '#f59e0b');
  ctx.fillStyle = g;
  ctx.fillText(myPlace === 1 ? '🏆 YOU WIN!' : myPlace <= 3 ? `PODIUM! ${ordinal(myPlace).toUpperCase()}` : `SO CLOSE! ${ordinal(myPlace).toUpperCase()}`, W / 2, 168);
  ctx.font = 'bold 19px system-ui'; ctx.fillStyle = '#a5f3fc';
  ctx.fillText(`TURBO TINY GP · your time ${fmtTime(raceTime)} · best lap ${fmtTime(bestLap)}`, W / 2, 202);
  ctx.font = 'bold 13px system-ui'; ctx.fillStyle = '#ffd194'; ctx.textAlign = 'left';
  ctx.fillText('POS · RACER', W / 2 - 215, 228);
  ctx.textAlign = 'right'; ctx.fillText('TIME', W / 2 + 215, 228);
  all.forEach((r, i) => {
    const y = 252 + i * 36;
    if (r.idx === 0) {
      ctx.fillStyle = 'rgba(245,158,11,0.25)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 240, y - 26, 480, 34, 10); ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.font = r.idx === 0 ? '900 21px system-ui' : 'bold 19px system-ui';
    ctx.fillStyle = i === 0 ? '#fbbf24' : '#fff';
    ctx.fillText(`${i + 1}.  ${r.name}`, W / 2 - 215, y);
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 17px ui-monospace, monospace';
    ctx.fillText(r.time ? fmtTime(r.time) : '—', W / 2 + 215, y);
  });
  ctx.textAlign = 'center';
  ctx.font = '900 22px system-ui'; ctx.fillStyle = '#4ade80';
  ctx.fillText('ENTER — RACE AGAIN', W / 2, 592);
}

// ---- screenshot staging (?shot=title|grid|race|drift|night|finish) ----
function stageShot() {
  if (!shotMode) return;
  if (shotMode === 'title') {
    state = 'title'; position = SEG_LEN * 46; demoT = 2;
    racers.forEach((r, i) => { r.z = position + PLAYER_Z + 1400 + i * 950; r.offset = [-0.5, 0.35, -0.15, 0.6, -0.65, 0.1, 0.5][i]; r.speed = MAX_SPEED * 0.8; });
    updateRacers(0.001, true);
  } else if (shotMode === 'grid') {
    state = 'countdown'; countdown = 2.4; countShown = 2; position = 0; speed = 0;
    racers.forEach((r, i) => { r.z = 500 + Math.floor(i / 2) * 1300; r.offset = i % 2 ? 0.45 : -0.45; });
    updateRacers(0.001, false, true);
  } else if (shotMode === 'race' || shotMode === 'drift' || shotMode === 'night' || shotMode === 'cinder') {
    state = 'race'; raceTime = 107.3; lap = 2;
    bestLap = 58.4; lastLap = 61.2; lapStart = raceTime - 23;
    position = SEG_LEN * (shotMode === 'night' ? Math.floor(segments.length * 0.47) : shotMode === 'cinder' ? Math.floor(segments.length * 0.80) : shotMode === 'drift' ? 1620 : 88); // drift shot sits on the hard left downhill bend
    speed = MAX_SPEED * (shotMode === 'drift' ? 0.94 : 0.9);
    playerX = shotMode === 'drift' ? 0.25 : -0.1;
    item = shotMode === 'night' ? null : shotMode === 'drift' ? 'magnet' : shotMode === 'cinder' ? 'thunder' : 'chili';
    if (shotMode === 'night') shieldT = 9;
    if (shotMode === 'drift') { drifting = -1; driftCharge = 1.0; boostT = 0; keys.ArrowLeft = true; playerX = 0.35; }
    if (shotMode === 'race') boostT = 1.2;
    const offs = [-0.55, 0.4, -0.1, 0.65, -0.7, 0.15, 0.55];
    racers.forEach((r, i) => {
      r.z = position + PLAYER_Z + 900 + i * 1050;
      r.offset = offs[i]; r.speed = MAX_SPEED * 0.88;
      r.lap = i < 3 ? lap : lap - 1; // 3 ahead on lap 2, rest still on lap 1: player is 4th
    });
    const itemSeg = segments[(findSegment(position).index + 16) % segments.length];
    itemSeg.items = [-0.55, 0, 0.55].map(offset => ({ offset, taken: 0 }));
    const bananaSeg = segments[(findSegment(position).index + 9) % segments.length];
    bananaSeg.bananas = [{ offset: -0.35, dropped: true, type: 'soap' }, { offset: 0.5, dropped: true }];
    playerRank = 4;
    raceDist = TRACK_LEN + 4000;
    racers.forEach((r, i) => { r.dist = raceDist + (i < 3 ? (3 - i) * 900 : -(i - 2) * 800); });
    if (shotMode === 'race') showToast('🌶️', 'GOT: CHILI ROCKET!', 'SPACE to use');
    if (shotMode === 'drift') showToast('💨', 'DRIFT TURBO!', 'full charge — hold on!');
    if (shotMode === 'night' || shotMode === 'cinder') {
      showBanner(shotMode === 'night' ? 'NEON ALLEY NIGHTS' : 'CINDER PEAK CALDERA',
        shotMode === 'night' ? 'SHIELD UP! · lantern tunnel' : 'caldera rim · lava cracks below');
      showToast('🫧', 'BLOCKED!', 'SHIELD SAVES THE DAY!');
    }
    // stage the new roadside set pieces in frame
    const baseIdx = findSegment(position).index;
    const stage = (ahead, type, offset) => segments[(baseIdx + ahead) % segments.length].sprites.push({ type, offset, seed: 0.35 });
    if (shotMode === 'race') { stage(20, 'gantry', 0); stage(24, 'grandstand', 1.45); stage(30, 'balloon', -2.1); }
    if (shotMode === 'drift') { stage(22, 'grandstand', 1.6); stage(40, 'balloon', -2.1); }
    if (shotMode === 'night') { stage(16, 'grandstand', -1.6); stage(18, 'gantry', 0); }
    updateRacers(0.001, false, true);
    for (const seg of segments) seg.cars = [];
    for (const r of racers) findSegment(r.z).cars.push(r);
  } else if (shotMode === 'finish') {
    state = 'finish'; raceTime = 186.4; bestLap = 59.8; lap = 4;
    position = SEG_LEN * 30; speed = MAX_SPEED * 0.5;
    finishOrder = [
      { name: 'YOU', time: 186.4, idx: 0 }, { name: 'VEX', time: 188.1, idx: 1 },
      { name: 'NOVA', time: 190.6, idx: 7 }, { name: 'MOCHI', time: 193.2, idx: 2 },
    ];
    racers.forEach((r, i) => { r.z = position + PLAYER_Z + 1200 + i * 900; r.offset = [-0.4, 0.4, -0.6, 0.2, 0.6, -0.2, 0.5][i]; });
    updateRacers(0.001, false, true);
    for (const seg of segments) seg.cars = [];
    for (const r of racers) findSegment(r.z).cars.push(r);
  }
}
stageShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotMode) update(dt);
  else if (state === 'title') { demoT += dt; position = increase(position, MAX_SPEED * 0.52 * dt, TRACK_LEN); }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  if (shotMode === 'drift') {
    for (let i = 0; i < 5; i++) {
      particles.push({ x: W / 2 - 60 + Math.random() * 30, y: H - 80 + Math.random() * 16, vx: -(160 + Math.random() * 260), vy: -60 - Math.random() * 140, life: 0.55, kind: 'spark2' });
      particles.push({ x: W / 2 + 55, y: H - 74 + Math.random() * 14, vx: -(120 + Math.random() * 200), vy: -40 - Math.random() * 110, life: 0.5, kind: 'spark' });
    }
  }
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
