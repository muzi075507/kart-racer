// All drawing: gradient skies with sun/moon and parallax hills, the
// pseudo-3D road, procedural roadside props and vector karts.
import { ZONES, ROAD_W, LANES } from './track.js';

export const W = 1280, H = 720;

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

export function drawSky(ctx, zone, skyOffset, hillOffset, time) {
  const z = ZONES[zone];
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, z.sky[0]); g.addColorStop(0.45, z.sky[1]);
  g.addColorStop(0.78, z.sky[2]); g.addColorStop(1, z.sky[3]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // stars at night
  if (zone === 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 173.3 - skyOffset * 40) % W + W) % W;
      const sy = (i * 97.7) % (H * 0.42);
      const tw = 0.5 + 0.5 * Math.sin(time * 2 + i);
      ctx.globalAlpha = 0.35 + 0.6 * tw;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // sun / moon with glow
  const sunX = W * 0.72 - (skyOffset % 1) * 60, sunY = zone === 1 ? 105 : 235;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  glow.addColorStop(0, zone === 1 ? 'rgba(220,230,255,0.5)' : 'rgba(255,190,90,0.65)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = z.sun; ctx.beginPath(); ctx.arc(sunX, sunY, zone === 1 ? 34 : 52, 0, 7); ctx.fill();
  if (zone === 1) { ctx.fillStyle = z.sky[1]; ctx.beginPath(); ctx.arc(sunX + 16, sunY - 8, 30, 0, 7); ctx.fill(); }
  if (zone !== 1) { // retro sun stripes
    ctx.fillStyle = z.sky[2];
    for (let i = 0; i < 4; i++) ctx.fillRect(sunX - 54, sunY + 14 + i * 11, 108, 3 + i);
  }
  // clouds
  ctx.fillStyle = zone === 1 ? 'rgba(60,50,110,0.5)' : 'rgba(255,235,220,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 311 - skyOffset * 90 - time * 4) % (W + 300) + W + 300) % (W + 300) - 150;
    const cy = 60 + (i * 53) % 170, s = 0.7 + (i % 3) * 0.35;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 24]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx * s, cy + dy * s, r * s * 1.5, r * s * 0.55, 0, 0, 7); ctx.fill();
    }
  }
  // parallax hill silhouettes (two layers)
  const layers = [
    { off: hillOffset * 0.35, base: 372, amp: 58, col: zone === 1 ? '#171233' : zone === 2 ? '#3a1c4e' : '#5b3a6e' },
    { off: hillOffset * 0.7, base: 408, amp: 40, col: zone === 1 ? '#100c26' : zone === 2 ? '#241031' : '#43305c' },
  ];
  for (const L of layers) {
    ctx.fillStyle = L.col; ctx.beginPath(); ctx.moveTo(0, H * 0.62);
    for (let x = 0; x <= W; x += 16) {
      const y = L.base - Math.abs(Math.sin((x + L.off * 320) * 0.004)) * L.amp
        - Math.sin((x + L.off * 320) * 0.011) * L.amp * 0.35;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H * 0.62); ctx.closePath(); ctx.fill();
  }
  // sea strip on the coast
  if (zone === 0) {
    ctx.fillStyle = ZONES[0].sea; ctx.fillRect(0, 398, W, 26);
    ctx.fillStyle = 'rgba(255,220,160,0.8)';
    for (let i = 0; i < 40; i++) ctx.fillRect((i * 97 + time * 30) % W, 404 + (i % 4) * 5, 26, 2);
  }
}

export function drawSegment(ctx, seg, zone) {
  const z = ZONES[zone];
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const r1 = p1.w / 7, r2 = p2.w / 7, l1 = p1.w / 42, l2 = p2.w / 42;
  ctx.fillStyle = seg.color ? z.groundA : z.groundB;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  if (zone === 0) { // sand shoulder
    ctx.fillStyle = z.sand;
    poly(ctx, p1.x - p1.w - r1 * 3.2, p1.y, p1.x - p1.w - r1, p1.y, p2.x - p2.w - r2, p2.y, p2.x - p2.w - r2 * 3.2, p2.y, z.sand);
    poly(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w + r1 * 3.2, p1.y, p2.x + p2.w + r2 * 3.2, p2.y, p2.x + p2.w + r2, p2.y, z.sand);
  }
  poly(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, seg.color ? z.rumbleA : z.rumbleB);
  poly(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, seg.color ? z.rumbleA : z.rumbleB);
  poly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, seg.color ? z.roadA : z.roadB);
  if (seg.color) {
    const lw1 = p1.w * 2 / LANES, lw2 = p2.w * 2 / LANES;
    let lx1 = p1.x - p1.w + lw1, lx2 = p2.x - p2.w + lw2;
    for (let lane = 1; lane < LANES; lane++) {
      poly(ctx, lx1 - l1 / 2, p1.y, lx1 + l1 / 2, p1.y, lx2 + l2 / 2, p2.y, lx2 - l2 / 2, p2.y, z.lane);
      lx1 += lw1; lx2 += lw2;
    }
  }
  if (seg.index < 3) { // start/finish checker strip
    const cols = 8;
    for (let i = 0; i < cols; i++) {
      const fx1 = p1.x - p1.w + (2 * p1.w * i) / cols, fx2 = p1.x - p1.w + (2 * p1.w * (i + 1)) / cols;
      const gx1 = p2.x - p2.w + (2 * p2.w * i) / cols, gx2 = p2.x - p2.w + (2 * p2.w * (i + 1)) / cols;
      poly(ctx, fx1, p1.y, fx2, p1.y, gx2, p2.y, gx1, p2.y, (i + seg.index) % 2 ? '#111' : '#fff');
    }
  }
}

export function drawFog(ctx, y, h, alpha, zone) {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = Math.min(0.92, alpha);
  ctx.fillStyle = ZONES[zone].sky[2];
  ctx.fillRect(0, y, W, h);
  ctx.globalAlpha = 1;
}

// ---- procedural sprites (drawn at dest x,y with scale s) ----
export function drawProp(ctx, type, x, y, s, seed, time) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const u = 100; // sprite unit: ~100px tall at scale 1
  switch (type) {
    case 'palm': {
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 7; ctx.beginPath();
      ctx.moveTo(0, 0); ctx.quadraticCurveTo(10, -u * 0.6, 26, -u * 1.05); ctx.stroke();
      ctx.strokeStyle = '#1f9d63'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const a = -0.3 - i * 0.42 + Math.sin(time * 1.4 + seed * 9 + i) * 0.05;
        ctx.beginPath(); ctx.moveTo(26, -u * 1.05);
        ctx.quadraticCurveTo(26 + Math.cos(a) * 42, -u * 1.05 + Math.sin(a) * 42 - 12,
          26 + Math.cos(a) * 66, -u * 1.05 + Math.sin(a) * 66 + 18); ctx.stroke();
      }
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath(); ctx.arc(20, -u * 1.0, 6, 0, 7); ctx.arc(32, -u * 0.98, 6, 0, 7); ctx.fill();
      break;
    }
    case 'pine': {
      ctx.fillStyle = '#5d4028'; ctx.fillRect(-4, -22, 8, 22);
      const greens = ['#14532d', '#166534', '#15803d'];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = greens[i];
        const wdt = 52 - i * 13, top = -u * (0.55 + i * 0.32);
        ctx.beginPath(); ctx.moveTo(-wdt / 2, top + 44); ctx.lineTo(0, top); ctx.lineTo(wdt / 2, top + 44); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.moveTo(-9, -u * 1.12); ctx.lineTo(0, -u * 1.24); ctx.lineTo(9, -u * 1.12); ctx.closePath(); ctx.fill();
      break;
    }
    case 'lamp': {
      ctx.fillStyle = '#2a2a3a'; ctx.fillRect(-2.5, -u * 1.15, 5, u * 1.15);
      ctx.fillRect(-2.5, -u * 1.15, 26, 4);
      const g = ctx.createRadialGradient(24, -u * 1.1, 2, 24, -u * 1.1, 42);
      g.addColorStop(0, 'rgba(165,243,252,0.95)'); g.addColorStop(1, 'rgba(165,243,252,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(24, -u * 1.1, 42, 0, 7); ctx.fill();
      ctx.fillStyle = '#e0faff'; ctx.beginPath(); ctx.arc(24, -u * 1.1, 5, 0, 7); ctx.fill();
      break;
    }
    case 'building': {
      const hgt = u * (1.9 + seed * 1.9), wdt = 112;
      ctx.fillStyle = seed > 0.5 ? '#1a1a30' : '#221a3a'; ctx.fillRect(-wdt / 2, -hgt, wdt, hgt);
      ctx.fillStyle = seed > 0.5 ? '#ff2e88' : '#22d3ee'; ctx.fillRect(-wdt / 2, -hgt, wdt, 4);
      for (let r = 0; r < Math.floor(hgt / 19); r++) for (let c = 0; c < 5; c++) {
        const lit = Math.sin(seed * 997 + r * 31 + c * 17) > -0.15;
        ctx.fillStyle = lit ? (c % 2 ? '#ffd97a' : '#a5f3fc') : '#262640';
        ctx.fillRect(-wdt / 2 + 10 + c * 21, -hgt + 14 + r * 19, 13, 12);
      }
      break;
    }
    case 'neon': {
      ctx.fillStyle = '#2a2a3a'; ctx.fillRect(-3, -u * 0.9, 6, u * 0.9);
      const cols = ['#ff2e88', '#22d3ee', '#facc15'];
      const col = cols[Math.floor(seed * 3) % 3];
      ctx.strokeStyle = col; ctx.lineWidth = 4;
      ctx.shadowColor = col; ctx.shadowBlur = 16;
      ctx.strokeRect(-30, -u * 1.5, 60, 52);
      ctx.fillStyle = col; ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(['GP', '★', '24H'][Math.floor(seed * 3) % 3], 0, -u * 1.5 + 37);
      ctx.shadowBlur = 0;
      break;
    }
    case 'sign': {
      ctx.fillStyle = '#6b7280'; ctx.fillRect(-2, -46, 4, 46);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.moveTo(0, -84); ctx.lineTo(26, -58); ctx.lineTo(-26, -58); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#111'; ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(seed > 0.5 ? '›' : '‹', 0, -60);
      break;
    }
    case 'rock': {
      ctx.fillStyle = '#6e6259';
      ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-20, -34); ctx.lineTo(4, -48); ctx.lineTo(30, -26); ctx.lineTo(36, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#857768';
      ctx.beginPath(); ctx.moveTo(-20, -34); ctx.lineTo(4, -48); ctx.lineTo(12, -20); ctx.lineTo(-6, -8); ctx.closePath(); ctx.fill();
      break;
    }
    case 'umbrella': {
      ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(6, -52); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#fff' : '#e8452c';
        ctx.beginPath(); ctx.moveTo(6, -56);
        ctx.arc(6, -52, 42, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'billboard': {
      ctx.fillStyle = '#4b3a2a'; ctx.fillRect(-4, -60, 8, 60);
      const cols = [['#ff2e88', 'TURBO!'], ['#0ea5e9', 'TINY GP'], ['#f59e0b', 'DRIFT★']];
      const [bg, txt] = cols[Math.floor(seed * 3) % 3];
      ctx.fillStyle = bg; ctx.fillRect(-58, -118, 116, 58);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeRect(-58, -118, 116, 58);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 24px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(txt, 0, -80);
      break;
    }
    case 'lighthouse': {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#e8452c' : '#f5f0e6';
        const wdt = 44 - i * 4;
        ctx.fillRect(-wdt / 2, -u * (0.5 + i * 0.42), wdt, u * 0.42);
      }
      ctx.fillStyle = '#222'; ctx.fillRect(-13, -u * 2.75, 26, 20);
      const beam = ctx.createLinearGradient(0, -u * 2.65, 190, -u * 2.3);
      beam.addColorStop(0, 'rgba(255,240,180,0.75)'); beam.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(0, -u * 2.68); ctx.lineTo(200, -u * 2.15); ctx.lineTo(200, -u * 2.75); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(0, -u * 2.65, 8, 0, 7); ctx.fill();
      break;
    }
    case 'ferris': {
      ctx.strokeStyle = '#3a2a55'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(0, -u * 1.5); ctx.lineTo(42, 0); ctx.stroke();
      const R = u * 1.05, cy = -u * 1.55, rot = time * 0.12;
      ctx.strokeStyle = '#ffd194'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, cy, R, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, cy, R * 0.72, 0, 7); ctx.stroke();
      const cols = ['#ff2e88', '#22d3ee', '#facc15', '#4ade80'];
      for (let i = 0; i < 8; i++) {
        const a = rot + i * Math.PI / 4;
        const gx = Math.cos(a) * R, gy = cy + Math.sin(a) * R;
        ctx.strokeStyle = 'rgba(255,209,148,0.6)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(gx, gy); ctx.stroke();
        ctx.fillStyle = cols[i % 4]; ctx.fillRect(gx - 9, gy, 18, 14);
      }
      break;
    }
    case 'tower': {
      ctx.fillStyle = '#191930'; ctx.fillRect(-26, -u * 3.1, 52, u * 3.1);
      for (let r = 0; r < 16; r++) for (let c = 0; c < 3; c++) {
        ctx.fillStyle = Math.sin(r * 13 + c * 29) > 0 ? '#ffd97a' : '#23233e';
        ctx.fillRect(-19 + c * 15, -u * 3.1 + 10 + r * 18, 9, 11);
      }
      ctx.fillStyle = '#ff2e88'; ctx.shadowColor = '#ff2e88'; ctx.shadowBlur = 18;
      ctx.font = 'bold 30px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('NEON', 0, -u * 3.25); ctx.shadowBlur = 0;
      break;
    }
    case 'cabin': {
      ctx.fillStyle = '#7a5230'; ctx.fillRect(-42, -52, 84, 52);
      ctx.fillStyle = '#4a3220';
      ctx.beginPath(); ctx.moveTo(-52, -52); ctx.lineTo(0, -88); ctx.lineTo(52, -52); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd97a'; ctx.fillRect(-26, -40, 18, 18); ctx.fillRect(12, -40, 18, 18);
      ctx.fillStyle = '#3a2818'; ctx.fillRect(-7, -34, 14, 34);
      break;
    }
    case 'arch': case 'neonarch': {
      const neon = type === 'neonarch';
      const col = neon ? '#22d3ee' : '#e8452c';
      ctx.fillStyle = neon ? '#1a1a30' : '#374151';
      ctx.fillRect(-ROAD_W / 9.5, -u * 1.7, 16, u * 1.7);
      ctx.fillRect(ROAD_W / 9.5 - 16, -u * 1.7, 16, u * 1.7);
      ctx.fillStyle = col;
      if (neon) { ctx.shadowColor = col; ctx.shadowBlur = 20; }
      ctx.fillRect(-ROAD_W / 9.5 - 8, -u * 1.95, ROAD_W / 4.75 + 16, 34);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff'; ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(neon ? '★ NEON ALLEY ★' : '★ TURBO TINY GP ★', 0, -u * 1.95 + 26);
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = i % 2 ? '#111' : '#fff';
        ctx.fillRect(-ROAD_W / 9.5 - 8 + i * (ROAD_W / 4.75 + 16) / 12, -u * 1.95 + 34, (ROAD_W / 4.75 + 16) / 12, 9);
      }
      break;
    }
    case 'basalt': { // obsidian spire with glowing lava cracks
      ctx.fillStyle = '#1c1c2a';
      ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-14, -u * 1.25); ctx.lineTo(2, -u * 1.5);
      ctx.lineTo(20, -u * 1.05); ctx.lineTo(32, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2b2d42';
      ctx.beginPath(); ctx.moveTo(-14, -u * 1.25); ctx.lineTo(2, -u * 1.5); ctx.lineTo(8, -u * 0.6);
      ctx.lineTo(-6, -u * 0.3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ff8500'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.shadowColor = '#ff8500'; ctx.shadowBlur = 9;
      ctx.beginPath(); ctx.moveTo(-4, -u * 1.3); ctx.lineTo(3, -u * 0.9); ctx.lineTo(-3, -u * 0.45); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -u * 0.8); ctx.lineTo(18, -u * 0.35); ctx.stroke();
      ctx.shadowBlur = 0;
      break;
    }
    case 'emberpine': { // scorched pine, ember tips
      ctx.fillStyle = '#2a1a12'; ctx.fillRect(-4, -22, 8, 22);
      const darks = ['#1a1426', '#221832', '#2b1d3a'];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = darks[i];
        const wdt = 52 - i * 13, top = -u * (0.55 + i * 0.32);
        ctx.beginPath(); ctx.moveTo(-wdt / 2, top + 44); ctx.lineTo(0, top); ctx.lineTo(wdt / 2, top + 44); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ff8500'; ctx.shadowColor = '#ff8500'; ctx.shadowBlur = 8;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(Math.sin(seed * 40 + i * 2.4) * 16, -u * (0.6 + i * 0.11), 2.4, 0, 7); ctx.fill();
      }
      ctx.shadowBlur = 0;
      break;
    }
    case 'volcano': { // caldera cone with lava flow + plume
      ctx.fillStyle = '#241031';
      ctx.beginPath(); ctx.moveTo(-150, 0); ctx.lineTo(-38, -u * 1.9); ctx.lineTo(38, -u * 1.9);
      ctx.lineTo(150, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#341a47';
      ctx.beginPath(); ctx.moveTo(-38, -u * 1.9); ctx.lineTo(0, -u * 1.9); ctx.lineTo(30, 0);
      ctx.lineTo(-60, 0); ctx.closePath(); ctx.fill();
      const lava = ctx.createLinearGradient(0, -u * 1.9, 0, 0);
      lava.addColorStop(0, '#ffd60a'); lava.addColorStop(0.5, '#ff8500'); lava.addColorStop(1, '#e8452c');
      ctx.fillStyle = lava; ctx.shadowColor = '#ff8500'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.ellipse(0, -u * 1.9, 40, 10, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-9, -u * 1.86); ctx.quadraticCurveTo(6, -u * 1.1, -14, -u * 0.35);
      ctx.lineTo(4, -u * 0.35); ctx.quadraticCurveTo(16, -u * 1.1, 10, -u * 1.86); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(90,70,110,0.55)'; // ash plume
      for (let i = 0; i < 5; i++) {
        const px2 = Math.sin(time * 0.6 + i * 1.7) * 14 + i * 9;
        ctx.beginPath(); ctx.ellipse(px2, -u * (2.05 + i * 0.22), 26 + i * 9, 13 + i * 4, 0, 0, 7); ctx.fill();
      }
      break;
    }
    case 'grandstand': { // tiered crowd stand with bobbing fans + flags
      const flip = seed > 0.5 ? 1 : -1;
      ctx.fillStyle = '#3a2a55';
      ctx.beginPath(); ctx.moveTo(-95, 0); ctx.lineTo(-78, -86); ctx.lineTo(78, -86); ctx.lineTo(95, 0); ctx.closePath(); ctx.fill();
      const fanCols = ['#ff2e88', '#22d3ee', '#facc15', '#4ade80', '#f5f0e6', '#ff8500'];
      for (let row = 0; row < 4; row++) {
        const ry = -18 - row * 18, rw = 82 - row * 5;
        ctx.fillStyle = row % 2 ? '#4a3570' : '#43305c';
        ctx.fillRect(-rw, ry - 7, rw * 2, 9);
        for (let i = 0; i < 13; i++) {
          const fx = -rw + 8 + i * (rw * 2 - 16) / 12;
          const bob = Math.abs(Math.sin(time * 3.2 + seed * 30 + i * 1.3 + row)) * 4;
          ctx.fillStyle = fanCols[(i + row * 2) % fanCols.length];
          ctx.beginPath(); ctx.arc(fx, ry - 9 - bob, 4.6, 0, 7); ctx.fill();
          ctx.fillRect(fx - 3.6, ry - 6 - bob, 7.2, 7);
        }
      }
      ctx.fillStyle = '#2b1d47'; ctx.fillRect(-88, -104, 176, 10); // roof
      ctx.fillStyle = '#ffd194'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('★ TURBO TINY GP ★', 0, -96);
      for (const dx of [-80, 80]) { // pennant flags
        ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(dx, -104); ctx.lineTo(dx, -132); ctx.stroke();
        ctx.fillStyle = dx < 0 ? '#ff2e88' : '#22d3ee';
        const wave = Math.sin(time * 5 + dx) * 3;
        ctx.beginPath(); ctx.moveTo(dx, -132); ctx.lineTo(dx + flip * 26, -126 + wave); ctx.lineTo(dx, -118); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'balloon': { // hot-air balloon floating high over the course
      const cols = [['#e8452c', '#ffd194'], ['#9333ea', '#22d3ee'], ['#0ea5e9', '#facc15']];
      const [c1, c2] = cols[Math.floor(seed * 3) % 3];
      const by = -u * 3.1 + Math.sin(time * 0.7 + seed * 20) * 7;
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? c1 : c2;
        ctx.beginPath();
        ctx.ellipse(0, by, 44, 52, 0, Math.PI * (0.5 + i / 6), Math.PI * (0.5 + (i + 1) / 6));
        ctx.lineTo(0, by + 52); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.ellipse(0, by, 15, 52, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,20,0.8)'; ctx.lineWidth = 2.5;
      for (const dx of [-18, 18]) {
        ctx.beginPath(); ctx.moveTo(dx * 1.6, by + 38); ctx.lineTo(dx * 0.7, by + 74); ctx.stroke();
      }
      ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-15, by + 74, 30, 20);
      ctx.fillStyle = '#6e4520'; ctx.fillRect(-15, by + 74, 30, 6);
      break;
    }
    case 'gantry': { // striped banner gantry spanning the road
      const half = ROAD_W / 9.5;
      ctx.fillStyle = '#374151';
      ctx.fillRect(-half, -u * 1.55, 13, u * 1.55);
      ctx.fillRect(half - 13, -u * 1.55, 13, u * 1.55);
      const stripes = ['#ff2e88', '#ffd60a', '#22d3ee', '#ff8500'];
      const bw = (half * 2 + 20) / 10;
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = stripes[i % stripes.length];
        ctx.fillRect(-half - 10 + i * bw, -u * 1.82, bw, 30);
      }
      ctx.fillStyle = 'rgba(12,8,28,0.88)';
      ctx.beginPath(); ctx.roundRect(-118, -u * 1.82 + 4, 236, 22, 11); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('★ TURBO TINY GP ★', 0, -u * 1.82 + 20);
      for (let i = 0; i < 12; i++) { // checker fringe
        ctx.fillStyle = i % 2 ? '#111' : '#fff';
        ctx.fillRect(-half - 10 + i * (half * 2 + 20) / 12, -u * 1.82 + 30, (half * 2 + 20) / 12, 8);
      }
      break;
    }
    default: break;
  }
  ctx.restore();
}

export function drawItemBox(ctx, x, y, s, time) {
  const bob = Math.sin(time * 3 + x * 0.01) * 6 * s;
  ctx.save(); ctx.translate(x, y - 34 * s + bob); ctx.scale(s, s);
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
  g.addColorStop(0, 'rgba(34,211,238,0.55)'); g.addColorStop(1, 'rgba(34,211,238,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); ctx.fill();
  ctx.rotate(Math.sin(time * 2.2) * 0.16);
  const bg = ctx.createLinearGradient(-22, -22, 22, 22);
  bg.addColorStop(0, '#67e8f9'); bg.addColorStop(0.5, '#0ea5e9'); bg.addColorStop(1, '#6366f1');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(-22, -22, 44, 44, 9); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('?', 0, 11);
  ctx.restore();
}

export function drawBanana(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 2, 20, 5, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  for (const a of [-0.7, 0, 0.7]) {
    ctx.beginPath(); ctx.moveTo(0, -4);
    ctx.quadraticCurveTo(Math.sin(a) * 18, -16, Math.sin(a) * 24, -4 + Math.abs(a) * 6); ctx.stroke();
  }
  ctx.fillStyle = '#a16207'; ctx.fillRect(-3, -12, 6, 8);
  ctx.restore();
}

export function drawSoap(ctx, x, y, s, time = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(0, 3, 30, 7, 0, 0, 7); ctx.fill();
  // foam patch with rainbow bubbles
  ctx.fillStyle = 'rgba(224,242,254,0.92)';
  ctx.beginPath(); ctx.ellipse(0, -2, 30, 10, 0, 0, 7); ctx.fill();
  const cols = ['#f9a8d4', '#a5f3fc', '#fde68a', '#bbf7d0', '#ddd6fe'];
  for (let i = 0; i < 9; i++) {
    const bx = -22 + i * 5.5, by = -6 - Math.abs(Math.sin(i * 2.1)) * 8;
    ctx.fillStyle = cols[i % cols.length];
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(bx, by, 5.5 + (i % 3) * 1.6, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(bx - 2, by - 2, 1.8, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// ---- kart: chunky vector racer with driver, spoiler, exhaust ----
export const KART_COLORS = [
  ['#e8452c', '#ffd194'], ['#2563eb', '#bfdbfe'], ['#16a34a', '#bbf7d0'],
  ['#9333ea', '#e9d5ff'], ['#f59e0b', '#fef3c7'], ['#db2777', '#fbcfe8'],
  ['#0891b2', '#cffafe'], ['#65a30d', '#ecfccb'],
];
export const RACER_NAMES = ['YOU', 'VEX', 'MOCHI', 'BARON', 'PIPPA', 'RUSTY', 'NOVA', 'GRUMB'];

export function drawKart(ctx, x, y, s, colorIdx, opts = {}) {
  const { steer = 0, drift = 0, boost = false, spin = 0, name = null, isPlayer = false, time = 0, shield = false } = opts;
  const [body, accent] = KART_COLORS[colorIdx % KART_COLORS.length];
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (spin) ctx.rotate(Math.sin(spin * 14) * 0.5);
  ctx.rotate(drift * 0.16 + steer * 0.03);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 4, 58, 13, 0, 0, 7); ctx.fill();
  // boost flames
  if (boost) {
    for (const dx of [-20, 20]) {
      const fl = 34 + Math.sin(time * 40 + dx) * 12;
      const g = ctx.createLinearGradient(dx, 0, dx, fl + 16);
      g.addColorStop(0, '#fff7cc'); g.addColorStop(0.4, '#f59e0b'); g.addColorStop(1, 'rgba(232,69,44,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(dx - 9, 2); ctx.lineTo(dx + 9, 2); ctx.lineTo(dx, fl + 16); ctx.closePath(); ctx.fill();
    }
  }
  // rear wheels
  for (const dx of [-46, 46]) {
    ctx.fillStyle = '#16161c';
    ctx.beginPath(); ctx.roundRect(dx - 15, -34, 30, 38, 8); ctx.fill();
    ctx.fillStyle = '#2c2c36'; ctx.beginPath(); ctx.roundRect(dx - 15, -34, 30, 10, 6); ctx.fill();
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(dx, -14, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#16161c'; ctx.beginPath(); ctx.arc(dx, -14, 3.5, 0, 7); ctx.fill();
  }
  // body
  const bg = ctx.createLinearGradient(0, -64, 0, 0);
  bg.addColorStop(0, body); bg.addColorStop(1, shade(body, -38));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-44, -6); ctx.quadraticCurveTo(-48, -40, -30, -48);
  ctx.lineTo(30, -48); ctx.quadraticCurveTo(48, -40, 44, -6);
  ctx.quadraticCurveTo(0, 4, -44, -6); ctx.closePath(); ctx.fill();
  // stripe + number roundel
  ctx.fillStyle = accent; ctx.fillRect(-7, -48, 14, 42);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -26, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#111'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(String(colorIdx + 1), 0, -20);
  // exhausts
  for (const dx of [-20, 20]) {
    ctx.fillStyle = '#9ca3af'; ctx.beginPath(); ctx.roundRect(dx - 6, -12, 12, 12, 3); ctx.fill();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(dx, -6, 3.6, 0, 7); ctx.fill();
  }
  // spoiler
  ctx.fillStyle = shade(body, -22);
  ctx.fillRect(-34, -66, 7, 20); ctx.fillRect(27, -66, 7, 20);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.roundRect(-52, -80, 104, 15, 6); ctx.fill();
  ctx.fillStyle = accent; ctx.fillRect(-52, -80, 104, 5);
  // seat + driver
  ctx.fillStyle = '#1f2937';
  ctx.beginPath(); ctx.roundRect(-19, -78, 38, 34, 9); ctx.fill();
  ctx.fillStyle = shade(body, 18); // suit
  ctx.beginPath(); ctx.roundRect(-15, -88, 30, 26, 9); ctx.fill();
  ctx.fillStyle = accent; ctx.fillRect(-15, -76, 30, 6);
  // arms to wheel
  ctx.strokeStyle = shade(body, 18); ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-13, -80); ctx.lineTo(-19 + steer * 5, -66); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(13, -80); ctx.lineTo(19 + steer * 5, -66); ctx.stroke();
  // helmet
  const hg = ctx.createRadialGradient(-6, -104, 4, 0, -96, 26);
  hg.addColorStop(0, '#ffffff'); hg.addColorStop(0.35, body); hg.addColorStop(1, shade(body, -30));
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(steer * 3, -96, 19, 0, 7); ctx.fill();
  ctx.fillStyle = accent; ctx.fillRect(steer * 3 - 4, -115, 8, 20);
  ctx.fillStyle = 'rgba(15,23,42,0.92)'; // visor
  ctx.beginPath(); ctx.roundRect(steer * 3 - 15, -102, 30, 9, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(steer * 3 - 11, -100, 9, 3);
  if (shield) { // Bubble Shield: translucent bubble with highlight + rim sparkles
    const bub = ctx.createRadialGradient(-24, -96, 8, 0, -52, 92);
    bub.addColorStop(0, 'rgba(224,242,254,0.10)');
    bub.addColorStop(0.75, 'rgba(125,211,252,0.16)');
    bub.addColorStop(1, 'rgba(56,189,248,0.42)');
    ctx.fillStyle = bub;
    ctx.beginPath(); ctx.ellipse(0, -52, 82, 76, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(186,230,253,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -52, 82, 76, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(0, -52, 68, 62, 0, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
    ctx.fillStyle = '#f9a8d4';
    for (let i = 0; i < 5; i++) {
      const a = time * 1.6 + i * (Math.PI * 2 / 5);
      ctx.beginPath(); ctx.arc(Math.cos(a) * 82, -52 + Math.sin(a) * 76, 3.2, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
  if (name) {
    ctx.save();
    ctx.font = `bold ${Math.max(11, 15 * s)}px system-ui`; ctx.textAlign = 'center';
    const wdt = ctx.measureText(name).width + 16;
    const ny = y - 132 * s;
    ctx.fillStyle = isPlayer ? 'rgba(232,69,44,0.92)' : 'rgba(10,10,24,0.72)';
    ctx.beginPath(); ctx.roundRect(x - wdt / 2, ny - 15, wdt, 21, 10); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(name, x, ny);
    ctx.restore();
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}
