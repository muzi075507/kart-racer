// All drawing: gradient skies with sun/moon and parallax hills, the
// pseudo-3D road, procedural roadside props and vector karts.
import { ZONES, ROAD_W, LANES } from './track.js';

export const W = 1280, H = 720;

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

// AI-painted zone backdrops (local files, silent fallback to the
// procedural sky when absent). Cropped above the horizon so no
// foreground karts/street clash with the pseudo-3D road.
const bgImgs = ZONES.map(z => {
  if (!z.bg) return null;
  const img = new Image();
  img.onerror = () => { img.dataset.dead = '1'; };
  img.src = z.bg;
  return img;
});
const bgReady = zone => {
  const img = bgImgs[zone];
  return img && img.complete && img.naturalWidth > 0 && !img.dataset.dead;
};

export function drawSky(ctx, zone, skyOffset, hillOffset, time) {
  const z = ZONES[zone];
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, z.sky[0]); g.addColorStop(0.45, z.sky[1]);
  g.addColorStop(0.78, z.sky[2]); g.addColorStop(1, z.sky[3]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  if (bgReady(zone)) {
    // parallax backdrop: slightly wider than screen, wraps by mirroring
    const img = bgImgs[zone];
    const destH = H * 0.66, destW = W * 1.18;
    const off = -(((skyOffset % 1) + 1) % 1) * (destW - W)
      - Math.sin(hillOffset * Math.PI * 2) * 26;
    ctx.drawImage(img, off, 0, destW, destH);
    // fade the painting into the fog colour at the horizon
    const fade = ctx.createLinearGradient(0, destH * 0.62, 0, destH);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, z.sky[2]);
    ctx.globalAlpha = 0.92; ctx.fillStyle = fade;
    ctx.fillRect(0, destH * 0.62, W, destH * 0.38);
    ctx.globalAlpha = 1;
    skyFX(ctx, z, skyOffset, hillOffset, time);
    return;
  }

  // stars at night
  if (z.stars) {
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
  const moon = z.theme === 'neon' || z.theme === 'glacier';
  const sunX = W * 0.72 - (skyOffset % 1) * 60, sunY = moon ? 105 : 235;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  glow.addColorStop(0, moon ? 'rgba(220,230,255,0.5)' : 'rgba(255,190,90,0.65)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = z.sun; ctx.beginPath(); ctx.arc(sunX, sunY, moon ? 34 : 52, 0, 7); ctx.fill();
  if (moon) { ctx.fillStyle = z.sky[1]; ctx.beginPath(); ctx.arc(sunX + 16, sunY - 8, 30, 0, 7); ctx.fill(); }
  if (!moon) { // retro sun stripes
    ctx.fillStyle = z.sky[2];
    for (let i = 0; i < 4; i++) ctx.fillRect(sunX - 54, sunY + 14 + i * 11, 108, 3 + i);
  }
  // clouds
  ctx.fillStyle = moon ? 'rgba(60,50,110,0.5)' : 'rgba(255,235,220,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 311 - skyOffset * 90 - time * 4) % (W + 300) + W + 300) % (W + 300) - 150;
    const cy = 60 + (i * 53) % 170, s = 0.7 + (i % 3) * 0.35;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 24]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx * s, cy + dy * s, r * s * 1.5, r * s * 0.55, 0, 0, 7); ctx.fill();
    }
  }
  // parallax hill silhouettes (two layers)
  const layers = [
    { off: hillOffset * 0.35, base: 372, amp: 58, col: z.hills[0] },
    { off: hillOffset * 0.7, base: 408, amp: 40, col: z.hills[1] },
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
  skyFX(ctx, z, skyOffset, hillOffset, time);
  // sea strip on the coast
  if (zone === 0) {
    ctx.fillStyle = ZONES[0].sea; ctx.fillRect(0, 398, W, 26);
    ctx.fillStyle = 'rgba(255,220,160,0.8)';
    for (let i = 0; i < 40; i++) ctx.fillRect((i * 97 + time * 30) % W, 404 + (i % 4) * 5, 26, 2);
  }
}


// ---- v5 exaggerated sky: mega-landmark silhouettes, aurora / eruption /
// god-rays, cloud sea and drifting glow particles per theme ----
function megaSilhouette(ctx, z, hillOffset, time) {
  const base = H * 0.635, drift = -((hillOffset % 1 + 1) % 1) * 300;
  ctx.save();
  const sil = 'rgba(24,8,48,0.55)', rim = z.accent || '#ffd166';
  const glowDot = (x, y, r, col) => {
    const g = ctx.createRadialGradient(x, y, 1, x, y, r * 4);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 7); ctx.fill();
  };
  if (z.theme === 'seaside') { // colossal lighthouse + ferris wheel
    const lx = 150 + drift * 0.5;
    ctx.fillStyle = sil;
    ctx.beginPath(); ctx.moveTo(lx - 34, base); ctx.lineTo(lx - 16, base - 300);
    ctx.lineTo(lx + 16, base - 300); ctx.lineTo(lx + 34, base); ctx.closePath(); ctx.fill();
    ctx.fillRect(lx - 22, base - 330, 44, 34);
    const beamA = Math.sin(time * 0.5) * 0.35;
    for (const dir of [1, -1]) {
      const bg = ctx.createLinearGradient(lx, base - 312, lx + dir * 430, base - 312 + beamA * dir * 160);
      bg.addColorStop(0, 'rgba(255,240,180,0.5)'); bg.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(lx, base - 312);
      ctx.lineTo(lx + dir * 430, base - 380 + beamA * dir * 160);
      ctx.lineTo(lx + dir * 430, base - 244 + beamA * dir * 160); ctx.closePath(); ctx.fill();
    }
    glowDot(lx, base - 312, 13, 'rgba(255,240,180,0.95)');
    const fx = 1085 + drift * 0.5, fy = base - 168, R = 152, rot = time * 0.07;
    ctx.strokeStyle = sil; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(fx - 95, base); ctx.lineTo(fx, fy); ctx.lineTo(fx + 95, base); ctx.stroke();
    ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(fx, fy, R, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(fx, fy, R * 0.7, 0, 7); ctx.stroke();
    const cols = ['#ff2e88', '#22d3ee', '#ffd60a', '#4ade80'];
    for (let i = 0; i < 12; i++) {
      const a = rot + i * Math.PI / 6, gx = fx + Math.cos(a) * R, gy = fy + Math.sin(a) * R;
      ctx.strokeStyle = 'rgba(24,8,48,0.4)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(gx, gy); ctx.stroke();
      ctx.fillStyle = cols[i % 4];
      ctx.beginPath(); ctx.roundRect(gx - 13, gy - 2, 26, 20, 6); ctx.fill();
      glowDot(gx, gy + 8, 5, cols[i % 4]);
    }
  } else if (z.theme === 'desert') { // pyramids + seated colossus
    ctx.fillStyle = sil;
    for (const [px, pw, ph] of [[210, 340, 230], [430, 230, 155]]) {
      const x = px + drift * 0.5;
      ctx.beginPath(); ctx.moveTo(x - pw / 2, base); ctx.lineTo(x, base - ph); ctx.lineTo(x + pw / 2, base); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,214,10,0.85)';
      ctx.beginPath(); ctx.moveTo(x - 20, base - ph + 27); ctx.lineTo(x, base - ph); ctx.lineTo(x + 20, base - ph + 27); ctx.closePath(); ctx.fill();
      ctx.fillStyle = sil;
    }
    const cx = 975 + drift * 0.5;
    ctx.fillRect(cx - 95, base - 60, 190, 60);              // plinth
    ctx.beginPath(); ctx.moveTo(cx - 62, base - 60); ctx.lineTo(cx - 44, base - 215);
    ctx.lineTo(cx + 44, base - 215); ctx.lineTo(cx + 62, base - 60); ctx.closePath(); ctx.fill(); // torso
    ctx.beginPath(); ctx.arc(cx, base - 252, 40, 0, 7); ctx.fill();  // head
    ctx.beginPath(); ctx.moveTo(cx - 52, base - 300); ctx.lineTo(cx + 52, base - 300);
    ctx.lineTo(cx + 34, base - 228); ctx.lineTo(cx - 34, base - 228); ctx.closePath(); ctx.fill(); // headdress
    ctx.fillStyle = '#ffd60a'; ctx.fillRect(cx - 52, base - 306, 104, 9);
    glowDot(cx - 15, base - 256, 5, 'rgba(255,214,10,0.95)');
    glowDot(cx + 15, base - 256, 5, 'rgba(255,214,10,0.95)');
  } else if (z.theme === 'forest') { // world tree canopy over everything
    const tx = 175 + drift * 0.5;
    ctx.fillStyle = 'rgba(6,40,24,0.62)';
    ctx.beginPath(); ctx.moveTo(tx - 42, base); ctx.quadraticCurveTo(tx - 18, base - 190, tx - 70, base - 300);
    ctx.lineTo(tx - 34, base - 312); ctx.quadraticCurveTo(tx, base - 220, tx + 34, base - 312);
    ctx.lineTo(tx + 70, base - 300); ctx.quadraticCurveTo(tx + 18, base - 190, tx + 42, base); ctx.closePath(); ctx.fill();
    const blobs = [[0, -345, 128], [-118, -300, 92], [118, -302, 96], [-58, -392, 88], [64, -390, 84], [0, -425, 74]];
    const greens = ['rgba(10,80,42,0.66)', 'rgba(16,110,56,0.62)', 'rgba(24,140,70,0.58)'];
    blobs.forEach(([dx, dy, r], i) => {
      ctx.fillStyle = greens[i % 3];
      ctx.beginPath(); ctx.arc(tx + dx, base + dy, r, 0, 7); ctx.fill();
    });
    for (let i = 0; i < 16; i++) { // hanging lanterns / fireflies in canopy
      const lx = tx + Math.sin(i * 2.7) * 150, ly = base - 300 - Math.abs(Math.sin(i * 1.9)) * 110 + Math.sin(time * 1.6 + i) * 5;
      glowDot(lx, ly, 4.5, i % 2 ? 'rgba(255,214,10,0.9)' : 'rgba(163,230,53,0.9)');
    }
    const tx2 = 1120 + drift * 0.5; // second giant, right edge
    ctx.fillStyle = 'rgba(6,40,24,0.5)';
    ctx.fillRect(tx2 - 26, base - 240, 52, 240);
    ctx.beginPath(); ctx.arc(tx2, base - 300, 118, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(tx2 - 85, base - 255, 78, 0, 7); ctx.fill();
  } else if (z.theme === 'glacier') { // crystal mountain cluster
    const shards = [[120, 300, '#0ea5e9'], [215, 385, '#38bdf8'], [315, 255, '#22d3ee'],
                    [960, 270, '#22d3ee'], [1065, 360, '#38bdf8'], [1160, 240, '#0ea5e9']];
    for (const [px, ph, col] of shards) {
      const x = px + drift * 0.5;
      const g = ctx.createLinearGradient(x, base - ph, x, base);
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(30,58,138,0.55)');
      ctx.globalAlpha = 0.62; ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - ph * 0.24, base); ctx.lineTo(x - ph * 0.05, base - ph);
      ctx.lineTo(x + ph * 0.09, base - ph * 0.82); ctx.lineTo(x + ph * 0.26, base); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.moveTo(x - ph * 0.05, base - ph); ctx.lineTo(x + ph * 0.09, base - ph * 0.82);
      ctx.lineTo(x + ph * 0.02, base - ph * 0.45); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      glowDot(x, base - ph, 7, 'rgba(165,243,252,0.9)');
    }
  } else if (z.theme === 'volcano') { // erupting mega cone
    const vx = 215 + drift * 0.5;
    ctx.fillStyle = 'rgba(30,8,44,0.66)';
    ctx.beginPath(); ctx.moveTo(vx - 265, base); ctx.lineTo(vx - 62, base - 315);
    ctx.lineTo(vx + 62, base - 315); ctx.lineTo(vx + 265, base); ctx.closePath(); ctx.fill();
    const lava = ctx.createLinearGradient(0, base - 320, 0, base);
    lava.addColorStop(0, '#ffd60a'); lava.addColorStop(0.45, '#ff8500'); lava.addColorStop(1, '#dc2626');
    ctx.fillStyle = lava;
    ctx.beginPath(); ctx.ellipse(vx, base - 315, 66, 15, 0, 0, 7); ctx.fill();
    for (const [off, wdt] of [[-28, 17], [16, 13], [44, 9]]) { // lava rivers
      ctx.beginPath(); ctx.moveTo(vx + off, base - 308);
      ctx.quadraticCurveTo(vx + off * 2.6, base - 170, vx + off * 4.4, base);
      ctx.lineTo(vx + off * 4.4 + wdt, base);
      ctx.quadraticCurveTo(vx + off * 2.6 + wdt, base - 170, vx + off + wdt, base - 308);
      ctx.closePath(); ctx.fill();
    }
    glowDot(vx, base - 318, 34, 'rgba(255,133,0,0.85)');
    for (let i = 0; i < 26; i++) { // eruption fountain: lava bombs on arcs
      const ph = (time * 0.55 + i / 26) % 1, ang = -Math.PI / 2 + Math.sin(i * 7.3) * 0.55;
      const dist = ph * 300, bx = vx + Math.cos(ang) * dist * 0.62;
      const by = base - 318 + Math.sin(ang) * dist + ph * ph * 260;
      ctx.fillStyle = ph < 0.4 ? '#ffd60a' : '#ff8500';
      ctx.beginPath(); ctx.arc(bx, by, 5.5 - ph * 2.6, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(80,60,110,0.5)'; // ash cloud
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(vx + 30 + i * 34 + Math.sin(time * 0.5 + i) * 10, base - 360 - i * 17, 52 + i * 15, 20 + i * 5, 0, 0, 7);
      ctx.fill();
    }
    const vx2 = 1090 + drift * 0.5; // second cone, right
    ctx.fillStyle = 'rgba(30,8,44,0.55)';
    ctx.beginPath(); ctx.moveTo(vx2 - 190, base); ctx.lineTo(vx2 - 44, base - 225);
    ctx.lineTo(vx2 + 44, base - 225); ctx.lineTo(vx2 + 190, base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = lava; ctx.beginPath(); ctx.ellipse(vx2, base - 225, 47, 11, 0, 0, 7); ctx.fill();
    glowDot(vx2, base - 228, 22, 'rgba(255,133,0,0.8)');
  } else if (z.theme === 'neon') { // neon skyline + hologram ring
    const towers = [[70, 250], [150, 340], [238, 205], [1020, 300], [1115, 390], [1205, 235]];
    const cols = ['#ff2e88', '#22d3ee', '#ffd60a'];
    towers.forEach(([px, ph], ti) => {
      const x = px + drift * 0.5;
      ctx.fillStyle = 'rgba(10,8,36,0.72)'; ctx.fillRect(x - 34, base - ph, 68, ph);
      ctx.fillStyle = cols[ti % 3]; ctx.fillRect(x - 34, base - ph, 68, 5);
      for (let r = 0; r < Math.floor(ph / 26); r++) for (let c = 0; c < 3; c++) {
        if (Math.sin(ti * 91 + r * 17 + c * 29) > -0.25) {
          ctx.fillStyle = (r + c) % 3 ? 'rgba(255,217,122,0.9)' : 'rgba(165,243,252,0.9)';
          ctx.fillRect(x - 24 + c * 19, base - ph + 16 + r * 26, 11, 14);
        }
      }
    });
    const hx = 640 + drift * 0.3, hy = 150 + Math.sin(time * 0.8) * 8;
    ctx.strokeStyle = 'rgba(34,211,238,0.75)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(hx, hy, 118, 30, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,46,136,0.65)';
    ctx.beginPath(); ctx.ellipse(hx, hy, 88, 21, 0, time % 6.28, time % 6.28 + 4.2); ctx.stroke();
    glowDot(hx, hy, 10, 'rgba(34,211,238,0.8)');
  }
  ctx.restore();
}

function skyFX(ctx, z, skyOffset, hillOffset, time) {
  const theme = z.theme;
  // aurora ribbons (glacier strong, neon faint)
  if (theme === 'glacier' || theme === 'neon') {
    const bands = theme === 'glacier'
      ? [['rgba(52,211,153,', 0.34, 92], ['rgba(34,211,238,', 0.26, 138], ['rgba(167,139,250,', 0.2, 182]]
      : [['rgba(52,211,153,', 0.13, 80], ['rgba(255,46,136,', 0.1, 124]];
    for (const [col, alpha, yBase] of bands) {
      for (let layer = 0; layer < 3; layer++) {
        ctx.beginPath();
        for (let x = -20; x <= W + 20; x += 32) {
          const y = yBase + Math.sin(x * 0.006 + time * 0.45 + yBase) * 34
            + Math.sin(x * 0.017 - time * 0.3) * 13 + layer * 15;
          x === -20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.strokeStyle = col + (alpha * (1 - layer * 0.3)) + ')';
        ctx.lineWidth = 26 - layer * 7; ctx.lineCap = 'round'; ctx.stroke();
      }
    }
    // shooting star every ~7s
    const ph = (time % 7) / 7;
    if (ph < 0.09) {
      const sx = 180 + ph * 5200, sy = 60 + ph * 1500;
      const g = ctx.createLinearGradient(sx, sy, sx - 130, sy - 38);
      g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 130, sy - 38); ctx.stroke();
    }
  }
  // god rays from the sun (day zones)
  if (theme === 'seaside' || theme === 'desert' || theme === 'forest') {
    const sunX = W * 0.72 - (skyOffset % 1) * 60, sunY = 235;
    ctx.save(); ctx.translate(sunX, sunY); ctx.rotate(time * 0.02);
    for (let i = 0; i < 9; i++) {
      ctx.rotate(Math.PI * 2 / 9);
      const g = ctx.createLinearGradient(0, 0, 620, 0);
      g.addColorStop(0, 'rgba(255,230,160,0.20)'); g.addColorStop(1, 'rgba(255,230,160,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(620, -34); ctx.lineTo(620, 34); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    const halo = ctx.createRadialGradient(sunX, sunY, 30, sunX, sunY, 330);
    halo.addColorStop(0, 'rgba(255,220,150,0.4)'); halo.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = halo; ctx.fillRect(sunX - 340, sunY - 340, 680, 680);
  }
  megaSilhouette(ctx, z, hillOffset, time);
  // cloud sea hugging the horizon
  const cloudCol = theme === 'glacier' ? 'rgba(224,242,254,' : theme === 'volcano' ? 'rgba(255,170,120,'
    : theme === 'neon' ? 'rgba(167,139,250,' : 'rgba(255,240,225,';
  for (let i = 0; i < 11; i++) {
    const cx = ((i * 173 - skyOffset * 260 - time * 7) % (W + 420) + W + 420) % (W + 420) - 210;
    const cy = H * 0.615 + Math.sin(i * 2.3 + time * 0.4) * 7, r = 74 + (i % 4) * 30;
    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, r);
    g.addColorStop(0, cloudCol + '0.42)'); g.addColorStop(1, cloudCol + '0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.7, r * 0.42, 0, 0, 7); ctx.fill();
  }
  // horizon bloom
  const bloom = ctx.createLinearGradient(0, H * 0.5, 0, H * 0.66);
  bloom.addColorStop(0, 'rgba(0,0,0,0)');
  bloom.addColorStop(1, (z.accent || '#ffd166') + '55');
  ctx.fillStyle = bloom; ctx.fillRect(0, H * 0.5, W, H * 0.16);
  // drifting glow particles: embers / snow / fireflies / petals / motes
  const pCols = { seaside: '#ffe9b0', desert: '#ffd166', forest: '#a3e635',
                  glacier: '#e0f2fe', volcano: '#ff8500', neon: '#22d3ee' };
  ctx.fillStyle = pCols[theme] || '#fff';
  for (let i = 0; i < 64; i++) {
    const speed = theme === 'volcano' ? -26 : theme === 'glacier' ? 20 : 9;
    const px = ((i * 197.3 - skyOffset * 420 + Math.sin(time * 0.9 + i * 1.7) * 26) % W + W) % W;
    const py = ((i * 131.7 + time * speed * (0.6 + (i % 5) * 0.16)) % (H * 0.78) + H * 0.78) % (H * 0.78);
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.2 + i * 2.4));
    ctx.globalAlpha = tw * 0.85;
    const r = 1.6 + (i % 4) * 0.9;
    ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
    if (i % 7 === 0) { ctx.globalAlpha = tw * 0.22; ctx.beginPath(); ctx.arc(px, py, r * 3.6, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  // birds (day zones)
  if (theme === 'seaside' || theme === 'forest' || theme === 'desert') {
    ctx.strokeStyle = 'rgba(30,16,48,0.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const bx = ((i * 263 + time * 34) % (W + 240)) - 120;
      const by = 96 + (i % 3) * 44 + Math.sin(time * 1.8 + i * 2) * 9;
      const flap = Math.sin(time * 9 + i * 1.6) * 7;
      ctx.beginPath();
      ctx.moveTo(bx - 15, by + flap); ctx.quadraticCurveTo(bx - 5, by - 5, bx, by);
      ctx.quadraticCurveTo(bx + 5, by - 5, bx + 15, by + flap); ctx.stroke();
    }
  }

  // P0 three-layer parallax, near layer: themed horizon silhouettes
  // scrolling fastest, in front of the mega landmarks / cloud sea.
  {
    const spacing = 148, off = -(((hillOffset * 1400) % spacing) + spacing) % spacing;
    const baseY = H * 0.652;
    ctx.fillStyle = 'rgba(16,6,36,0.5)';
    for (let x = off - spacing; x < W + spacing; x += spacing) {
      const i = Math.round((x - off) / spacing), hgt = 34 + ((i * 37) % 3) * 17;
      if (theme === 'seaside' || theme === 'desert') { // palm / cactus silhouette
        ctx.fillRect(x - 3, baseY - hgt, 6, hgt);
        ctx.beginPath(); ctx.ellipse(x, baseY - hgt - 8, 30, 13, 0, 0, 7); ctx.fill();
      } else if (theme === 'forest' || theme === 'glacier') { // pine / crystal spike
        ctx.beginPath(); ctx.moveTo(x - 24, baseY); ctx.lineTo(x, baseY - hgt - 34);
        ctx.lineTo(x + 24, baseY); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 15, baseY - hgt * 0.45); ctx.lineTo(x, baseY - hgt - 52);
        ctx.lineTo(x + 15, baseY - hgt * 0.45); ctx.closePath(); ctx.fill();
      } else if (theme === 'volcano') { // basalt spire
        ctx.beginPath(); ctx.moveTo(x - 20, baseY); ctx.lineTo(x - 5, baseY - hgt - 26);
        ctx.lineTo(x + 8, baseY - hgt - 12); ctx.lineTo(x + 22, baseY); ctx.closePath(); ctx.fill();
      } else { // neon lamp posts
        ctx.fillRect(x - 2.5, baseY - hgt - 22, 5, hgt + 22);
        ctx.fillStyle = i % 2 ? 'rgba(255,46,136,0.85)' : 'rgba(34,211,238,0.85)';
        ctx.beginPath(); ctx.arc(x, baseY - hgt - 28, 7, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(16,6,36,0.5)';
      }
    }
  }
  // saturated colour grade + vignette
  const grade = ctx.createLinearGradient(0, 0, 0, H);
  grade.addColorStop(0, (z.accent || '#ffd166') + '14');
  grade.addColorStop(0.55, 'rgba(0,0,0,0)');
  grade.addColorStop(1, 'rgba(10,4,30,0.20)');
  ctx.fillStyle = grade; ctx.fillRect(0, 0, W, H);
}

export function drawSegment(ctx, seg, zone) {
  const z = ZONES[zone];
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const r1 = p1.w / 7, r2 = p2.w / 7, l1 = p1.w / 30, l2 = p2.w / 30; // wide bright lane lines
  ctx.fillStyle = seg.color ? z.groundA : z.groundB;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  if (z.theme === 'seaside' || z.theme === 'desert' || z.theme === 'glacier') { // sand/snow shoulder
    ctx.fillStyle = z.sand;
    poly(ctx, p1.x - p1.w - r1 * 3.2, p1.y, p1.x - p1.w - r1, p1.y, p2.x - p2.w - r2, p2.y, p2.x - p2.w - r2 * 3.2, p2.y, z.sand);
    poly(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w + r1 * 3.2, p1.y, p2.x + p2.w + r2 * 3.2, p2.y, p2.x + p2.w + r2, p2.y, z.sand);
  }
  // P0 barrier walls: low themed wall outside each rumble strip,
  // alternating colours, lit top edge — reads as a real circuit.
  if (p1.y - p2.y > 2.5) {
    const wh1 = Math.max(2, p1.w * 0.055), wh2 = Math.max(1, p2.w * 0.055);
    const wallCol = seg.color ? z.rumbleA : z.rumbleB;
    const wallDark = seg.color ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.18)';
    for (const dir of [-1, 1]) {
      const ax1 = p1.x + dir * (p1.w + r1), ax2 = p2.x + dir * (p2.w + r2);
      poly(ctx, ax1, p1.y, ax1, p1.y - wh1, ax2, p2.y - wh2, ax2, p2.y, wallCol);
      poly(ctx, ax1, p1.y, ax1, p1.y - wh1 * 0.45, ax2, p2.y - wh2 * 0.45, ax2, p2.y, wallDark);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = Math.max(1, wh1 * 0.14);
      ctx.beginPath(); ctx.moveTo(ax1, p1.y - wh1); ctx.lineTo(ax2, p2.y - wh2); ctx.stroke();
    }
  }
  poly(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, seg.color ? z.rumbleA : z.rumbleB);
  poly(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, seg.color ? z.rumbleA : z.rumbleB);
  poly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, seg.color ? z.roadA : z.roadB);
  // v5 rendering: ground texture speckle + contact shadow at road edges
  const segH = p1.y - p2.y;
  if (segH > 5) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let i = 0; i < 5; i++) {
      const hsh = Math.sin(seg.index * 127.1 + i * 311.7) * 43758.5453;
      const fx = (hsh - Math.floor(hsh)) * W;
      if (Math.abs(fx - p1.x) > p1.w * 1.25) ctx.fillRect(fx, p2.y + segH * 0.35, Math.max(2, segH * 0.5), Math.max(1.5, segH * 0.16));
    }
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    for (let i = 0; i < 3; i++) {
      const hsh = Math.sin(seg.index * 269.5 + i * 183.3) * 28001.8384;
      const fx = (hsh - Math.floor(hsh)) * W;
      if (Math.abs(fx - p1.x) > p1.w * 1.3) ctx.fillRect(fx, p2.y + segH * 0.6, Math.max(2, segH * 0.4), Math.max(1.5, segH * 0.13));
    }
  }
  // wet-look centre sheen (flat strips — a gradient per segment was
  // the frame-cost hot spot; same read at segment height)
  poly(ctx, p1.x - p1.w * 0.34, p1.y, p1.x + p1.w * 0.34, p1.y, p2.x + p2.w * 0.34, p2.y, p2.x - p2.w * 0.34, p2.y, 'rgba(255,255,255,0.10)');
  poly(ctx, p1.x - p1.w, p1.y, p1.x - p1.w * 0.78, p1.y, p2.x - p2.w * 0.78, p2.y, p2.x - p2.w, p2.y, 'rgba(0,0,0,0.18)');
  poly(ctx, p1.x + p1.w * 0.78, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w * 0.78, p2.y, 'rgba(0,0,0,0.18)');
  ctx.globalAlpha = 0.35;
  poly(ctx, p1.x - p1.w, p1.y, p1.x - p1.w * 0.86, p1.y, p2.x - p2.w * 0.86, p2.y, p2.x - p2.w, p2.y, z.rumbleA);
  poly(ctx, p1.x + p1.w * 0.86, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w * 0.86, p2.y, z.rumbleA);
  ctx.globalAlpha = 1;
  // glowing edge lines (neon / volcano / glacier ice-light)
  if (z.theme === 'neon' || z.theme === 'volcano' || z.theme === 'glacier') {
    const ec = z.theme === 'neon' ? '#22d3ee' : z.theme === 'volcano' ? '#ff8500' : '#7dd3fc';
    ctx.globalAlpha = seg.color ? 0.95 : 0.55;
    poly(ctx, p1.x - p1.w * 1.005, p1.y, p1.x - p1.w * 0.985, p1.y, p2.x - p2.w * 0.985, p2.y, p2.x - p2.w * 1.005, p2.y, ec);
    poly(ctx, p1.x + p1.w * 0.985, p1.y, p1.x + p1.w * 1.005, p1.y, p2.x + p2.w * 1.005, p2.y, p2.x + p2.w * 0.985, p2.y, ec);
    ctx.globalAlpha = 1;
  }
  // lava cracks crawling across the volcano road / ice sparkle on glacier
  if (segH > 7 && (z.theme === 'volcano' || z.theme === 'glacier')) {
    const hsh = Math.sin(seg.index * 91.7) * 24634.63, fr = hsh - Math.floor(hsh);
    if (fr > 0.45) {
      ctx.strokeStyle = z.theme === 'volcano' ? 'rgba(255,133,0,0.85)' : 'rgba(186,230,253,0.8)';
      ctx.lineWidth = Math.max(1.2, segH * 0.09); ctx.lineCap = 'round';
      const cx1 = p1.x + (fr - 0.7) * p1.w, cx2 = p2.x + (fr - 0.7) * p2.w;
      ctx.beginPath(); ctx.moveTo(cx1, p1.y);
      ctx.lineTo((cx1 + cx2) / 2 + p1.w * 0.08, (p1.y + p2.y) / 2);
      ctx.lineTo(cx2, p2.y); ctx.stroke();
    }
  }
  if (seg.color) {
    const lw1 = p1.w * 2 / LANES, lw2 = p2.w * 2 / LANES;
    let lx1 = p1.x - p1.w + lw1, lx2 = p2.x - p2.w + lw2;
    for (let lane = 1; lane < LANES; lane++) {
      ctx.globalAlpha = 0.35;
      poly(ctx, lx1 - l1 * 1.1, p1.y, lx1 + l1 * 1.1, p1.y, lx2 + l2 * 1.1, p2.y, lx2 - l2 * 1.1, p2.y, z.lane);
      ctx.globalAlpha = 1;
      poly(ctx, lx1 - l1 / 2, p1.y, lx1 + l1 / 2, p1.y, lx2 + l2 / 2, p2.y, lx2 - l2 / 2, p2.y, z.lane);
      lx1 += lw1; lx2 += lw2;
    }
  }
  if (seg.index < 3 || seg.checker) { // start + zone-gate checker strips
    const cols = 8;
    for (let i = 0; i < cols; i++) {
      const fx1 = p1.x - p1.w + (2 * p1.w * i) / cols, fx2 = p1.x - p1.w + (2 * p1.w * (i + 1)) / cols;
      const gx1 = p2.x - p2.w + (2 * p2.w * i) / cols, gx2 = p2.x - p2.w + (2 * p2.w * (i + 1)) / cols;
      poly(ctx, fx1, p1.y, fx2, p1.y, gx2, p2.y, gx1, p2.y, (i + seg.index) % 2 ? '#111' : '#fff');
    }
  }
}

export function drawFog(ctx, y, h, alpha, zone) {
  if (alpha <= 0.03 || h <= 0) return; // near segments: fog invisible
  const z = ZONES[zone];
  ctx.globalAlpha = Math.min(0.92, alpha);
  ctx.fillStyle = z.sky[2]; // flat: gradient over a few px read the same
  ctx.fillRect(0, y, W, h);
  ctx.globalAlpha = 1;
}

// ---- procedural sprites (drawn at dest x,y with scale s) ----
export function drawProp(ctx, type, x, y, s, seed, time) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const u = 100; // sprite unit: ~100px tall at scale 1
  if (!['arch', 'neonarch', 'gantry', 'balloon'].includes(type)) { // soft contact shadow
    const mega = type.startsWith('mega') || ['worldtree', 'colossus', 'pyramid', 'crystalcluster', 'lavafall', 'neontower'].includes(type);
    ctx.fillStyle = 'rgba(8,4,24,0.30)';
    ctx.beginPath(); ctx.ellipse(10, 3, mega ? 150 : 48, mega ? 20 : 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(8,4,24,0.16)';
    ctx.beginPath(); ctx.ellipse(16, 5, mega ? 205 : 66, mega ? 27 : 13, 0, 0, 7); ctx.fill();
  }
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
    case 'cactus': {
      ctx.fillStyle = '#2e8b57';
      ctx.beginPath(); ctx.roundRect(-9, -u * 1.05, 18, u * 1.05, 9); ctx.fill();
      ctx.beginPath(); ctx.roundRect(-34, -u * 0.78, 13, 42, 6); ctx.fill();
      ctx.beginPath(); ctx.roundRect(-34, -u * 0.42, 26, 12, 6); ctx.fill();
      ctx.beginPath(); ctx.roundRect(21, -u * 0.92, 13, 48, 6); ctx.fill();
      ctx.beginPath(); ctx.roundRect(8, -u * 0.52, 26, 12, 6); ctx.fill();
      ctx.fillStyle = '#ff2e88'; ctx.beginPath(); ctx.arc(0, -u * 1.08, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.arc(0, -u * 1.08, 3, 0, 7); ctx.fill();
      break;
    }
    case 'dune': {
      ctx.fillStyle = '#eec27f';
      ctx.beginPath(); ctx.ellipse(0, 0, 86, 30, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#e2ab5e';
      ctx.beginPath(); ctx.ellipse(18, 0, 58, 20, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(160,100,40,0.6)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-70, -12); ctx.quadraticCurveTo(0, -30, 70, -10); ctx.stroke();
      break;
    }
    case 'oak': {
      ctx.fillStyle = '#5d4028';
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(-5, -u * 0.55, -16, -u * 0.8);
      ctx.lineTo(-6, -u * 0.85); ctx.quadraticCurveTo(0, -u * 0.6, 6, -u * 0.85);
      ctx.lineTo(16, -u * 0.8); ctx.quadraticCurveTo(5, -u * 0.55, 8, 0); ctx.closePath(); ctx.fill();
      const greens = ['#1d6b3f', '#27854f', '#35a05e', '#4cb56e'];
      [[0, -1.25, 46], [-38, -1.02, 34], [38, -1.02, 34], [-16, -1.42, 32], [18, -1.4, 30]].forEach(([dx, dy, r], i) => {
        ctx.fillStyle = greens[i % greens.length];
        ctx.beginPath(); ctx.arc(dx, u * dy, r, 0, 7); ctx.fill();
      });
      ctx.fillStyle = '#e8452c';
      for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(Math.sin(seed * 30 + i * 2.2) * 36, -u * (1.05 + (i % 3) * 0.18), 4, 0, 7); ctx.fill(); }
      break;
    }
    case 'mushroom': {
      ctx.fillStyle = '#f5ead6'; ctx.beginPath(); ctx.roundRect(-9, -34, 18, 34, 7); ctx.fill();
      ctx.fillStyle = '#e8452c';
      ctx.beginPath(); ctx.ellipse(0, -34, 40, 26, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      for (const [dx, dy, r] of [[-18, -46, 6], [4, -56, 7], [20, -42, 5], [-2, -40, 4]]) {
        ctx.beginPath(); ctx.arc(dx, dy, r, 0, 7); ctx.fill();
      }
      break;
    }
    case 'crystal': {
      const shards = [[-20, 0.62, '#7dd3fc'], [0, 1.05, '#38bdf8'], [20, 0.78, '#a5f3fc']];
      for (const [dx, hf, col] of shards) {
        ctx.fillStyle = col; ctx.globalAlpha = 0.92;
        ctx.beginPath(); ctx.moveTo(dx - 13, 0); ctx.lineTo(dx - 4, -u * hf);
        ctx.lineTo(dx + 6, -u * (hf + 0.14)); ctx.lineTo(dx + 14, 0); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.moveTo(dx - 4, -u * hf); ctx.lineTo(dx + 6, -u * (hf + 0.14));
        ctx.lineTo(dx + 3, -u * hf * 0.55); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#e8f2fb';
      ctx.beginPath(); ctx.ellipse(0, 0, 42, 10, 0, Math.PI, 0); ctx.fill();
      break;
    }
    case 'snowman': {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, -20, 24, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -56, 17, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -84, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8452c'; ctx.fillRect(-13, -74, 26, 7);
      ctx.fillRect(6, -74, 7, 22);
      ctx.fillStyle = '#1f2937'; ctx.fillRect(-11, -104, 22, 5); ctx.fillRect(-8, -122, 16, 19);
      ctx.fillStyle = '#ff8500';
      ctx.beginPath(); ctx.moveTo(0, -86); ctx.lineTo(20, -82); ctx.lineTo(0, -79); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(-5, -90, 2.2, 0, 7); ctx.arc(4, -90, 2.2, 0, 7); ctx.fill();
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-15, -58); ctx.lineTo(-38, -76); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(15, -58); ctx.lineTo(38, -72); ctx.stroke();
      break;
    }

    case 'megalighthouse': { // colossal striped lighthouse, twin rotating beams
      ctx.fillStyle = '#334155'; // rocky islet + foam
      ctx.beginPath(); ctx.ellipse(0, 0, 105, 26, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(0, -2, 118, 15, 0, 0.15, Math.PI - 0.15); ctx.stroke();
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = i % 2 ? '#e11d48' : '#fff7ed';
        const wB = 76 - i * 6.5, wT = 76 - (i + 1) * 6.5, yB = -i * 62, yT = -(i + 1) * 62;
        ctx.beginPath(); ctx.moveTo(-wB / 2, yB); ctx.lineTo(-wT / 2, yT);
        ctx.lineTo(wT / 2, yT); ctx.lineTo(wB / 2, yB); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.fillRect(0, yT, wT / 2, 62);
      }
      ctx.fillStyle = '#1e293b'; ctx.fillRect(-34, -478, 68, 16); // gallery
      for (let i = 0; i < 7; i++) ctx.fillRect(-32 + i * 10.5, -496, 4, 20);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-24, -512, 48, 38); // lamp room
      const lampG = ctx.createRadialGradient(0, -493, 3, 0, -493, 60);
      lampG.addColorStop(0, 'rgba(255,243,176,1)'); lampG.addColorStop(1, 'rgba(255,243,176,0)');
      ctx.fillStyle = lampG; ctx.beginPath(); ctx.arc(0, -493, 60, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(0, -493, 15, 0, 7); ctx.fill();
      ctx.fillStyle = '#e11d48';
      ctx.beginPath(); ctx.moveTo(-30, -512); ctx.lineTo(0, -548); ctx.lineTo(30, -512); ctx.closePath(); ctx.fill();
      const sweep = Math.sin(time * 0.7 + seed * 6) * 0.5;
      for (const dir of [1, -1]) {
        const bg = ctx.createLinearGradient(0, -493, dir * 520, -493 + sweep * dir * 190);
        bg.addColorStop(0, 'rgba(255,240,180,0.55)'); bg.addColorStop(1, 'rgba(255,240,180,0)');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, -493);
        ctx.lineTo(dir * 520, -575 + sweep * dir * 190);
        ctx.lineTo(dir * 520, -411 + sweep * dir * 190); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ffd60a'; // lit windows up the tower
      for (let i = 0; i < 5; i++) ctx.fillRect(-6, -90 - i * 78, 12, 18);
      break;
    }
    case 'megaferris': { // giant neon-rimmed ferris wheel
      const R = 235, cy = -300, rot = time * 0.1;
      ctx.strokeStyle = '#312e81'; ctx.lineWidth = 17; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-150, 0); ctx.lineTo(0, cy); ctx.lineTo(150, 0); ctx.stroke();
      ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-150, 0); ctx.lineTo(150, 0); ctx.stroke();
      const cols = ['#ff2e88', '#22d3ee', '#ffd60a', '#4ade80', '#a78bfa', '#ff8500'];
      ctx.strokeStyle = '#fda4af'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, cy, R, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(253,164,175,0.55)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, cy, R * 0.68, 0, 7); ctx.stroke();
      for (let i = 0; i < 24; i++) { // chasing rim bulbs
        const a = rot * 2 + i * Math.PI / 12;
        ctx.fillStyle = cols[(i + Math.floor(time * 4)) % cols.length];
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(Math.cos(a) * R, cy + Math.sin(a) * R, 6.5, 0, 7); ctx.fill();
      }
      ctx.shadowBlur = 0;
      for (let i = 0; i < 12; i++) {
        const a = rot + i * Math.PI / 6, gx = Math.cos(a) * R, gy = cy + Math.sin(a) * R;
        ctx.strokeStyle = 'rgba(255,209,148,0.65)'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(gx, gy); ctx.stroke();
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath(); ctx.roundRect(gx - 19, gy - 3, 38, 30, 9); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(gx - 13, gy + 3, 26, 11);
      }
      const hub = ctx.createRadialGradient(0, cy, 2, 0, cy, 52);
      hub.addColorStop(0, 'rgba(255,214,10,0.95)'); hub.addColorStop(1, 'rgba(255,214,10,0)');
      ctx.fillStyle = hub; ctx.beginPath(); ctx.arc(0, cy, 52, 0, 7); ctx.fill();
      break;
    }
    case 'pyramid': { // golden-capped pyramid with sun disc
      const g = ctx.createLinearGradient(-190, 0, 190, 0);
      g.addColorStop(0, '#b45309'); g.addColorStop(0.5, '#f59e0b'); g.addColorStop(1, '#92400e');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-205, 0); ctx.lineTo(0, -330); ctx.lineTo(205, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      ctx.beginPath(); ctx.moveTo(0, -330); ctx.lineTo(205, 0); ctx.lineTo(38, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(120,53,15,0.55)'; ctx.lineWidth = 4;
      for (let i = 1; i < 7; i++) {
        const y = -330 + i * 47, hw = 205 * (1 - i / 7);
        ctx.beginPath(); ctx.moveTo(-hw, y); ctx.lineTo(hw, y); ctx.stroke();
      }
      ctx.fillStyle = '#ffd60a'; ctx.shadowColor = '#ffd60a'; ctx.shadowBlur = 26;
      ctx.beginPath(); ctx.moveTo(-34, -275); ctx.lineTo(0, -330); ctx.lineTo(34, -275); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -392, 30, 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#78350f'; // doorway
      ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(0, -72); ctx.lineTo(24, 0); ctx.closePath(); ctx.fill();
      break;
    }
    case 'colossus': { // seated desert colossus, glowing eyes
      ctx.fillStyle = '#92400e'; ctx.fillRect(-128, -52, 256, 52); // plinth
      ctx.fillStyle = '#b45309'; ctx.fillRect(-128, -52, 256, 12);
      const stone = ctx.createLinearGradient(-80, 0, 80, 0);
      stone.addColorStop(0, '#d97706'); stone.addColorStop(0.5, '#f59e0b'); stone.addColorStop(1, '#b45309');
      ctx.fillStyle = stone;
      ctx.beginPath(); ctx.moveTo(-78, -52); ctx.lineTo(-56, -292); ctx.lineTo(56, -292);
      ctx.lineTo(78, -52); ctx.closePath(); ctx.fill(); // torso
      ctx.fillRect(-104, -268, 34, 190); ctx.fillRect(70, -268, 34, 190); // arms
      ctx.beginPath(); ctx.arc(-87, -62, 24, 0, 7); ctx.arc(87, -62, 24, 0, 7); ctx.fill(); // fists
      ctx.beginPath(); ctx.arc(0, -340, 54, 0, 7); ctx.fill(); // head
      ctx.fillStyle = '#1e3a8a'; // striped headdress
      ctx.beginPath(); ctx.moveTo(-76, -418); ctx.lineTo(76, -418); ctx.lineTo(52, -296);
      ctx.lineTo(-52, -296); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd60a';
      for (let i = 0; i < 5; i++) ctx.fillRect(-70 + i * 4, -404 + i * 24, 140 - i * 8, 9);
      ctx.fillRect(-76, -428, 152, 13);
      ctx.beginPath(); ctx.arc(0, -452, 19, 0, 7); ctx.fill(); // sun disc
      ctx.shadowColor = '#ffd60a'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(-20, -346, 7, 0, 7); ctx.arc(20, -346, 7, 0, 7); ctx.fill(); // eyes
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#78350f'; ctx.fillRect(-17, -312, 34, 8); // mouth
      ctx.fillStyle = '#0ea5e9'; ctx.beginPath(); ctx.arc(0, -238, 21, 0, 7); ctx.fill(); // chest gem
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(-7, -246, 6, 0, 7); ctx.fill();
      break;
    }
    case 'worldtree': { // ancient giant tree, lantern canopy, root arch
      ctx.fillStyle = '#4a2c14';
      ctx.beginPath(); ctx.moveTo(-52, 0); ctx.quadraticCurveTo(-30, -240, -95, -390);
      ctx.lineTo(-52, -402); ctx.quadraticCurveTo(-8, -300, 0, -330);
      ctx.quadraticCurveTo(8, -300, 52, -402); ctx.lineTo(95, -390);
      ctx.quadraticCurveTo(30, -240, 52, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 6; // bark grooves
      for (const dx of [-26, 0, 26]) {
        ctx.beginPath(); ctx.moveTo(dx, -8); ctx.quadraticCurveTo(dx * 0.6, -180, dx * 1.7, -350); ctx.stroke();
      }
      ctx.fillStyle = '#3a2210'; // roots
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(dir * 34, -60);
        ctx.quadraticCurveTo(dir * 110, -26, dir * 152, 0); ctx.lineTo(dir * 44, 0); ctx.closePath(); ctx.fill();
      }
      const blobs = [[0, -470, 150], [-140, -405, 108], [140, -408, 112], [-70, -535, 104], [76, -532, 100], [0, -578, 88]];
      const greens = ['#14532d', '#166534', '#16a34a', '#22c55e'];
      blobs.forEach(([dx, dy, r], i) => {
        const g = ctx.createRadialGradient(dx - r * 0.3, dy - r * 0.3, r * 0.15, dx, dy, r);
        g.addColorStop(0, greens[(i + 2) % 4]); g.addColorStop(1, greens[i % 2]);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(dx, dy, r, 0, 7); ctx.fill();
      });
      for (let i = 0; i < 14; i++) { // hanging lanterns on strings
        const lx = Math.sin(i * 2.39 + seed * 9) * 168;
        const ly = -392 - Math.abs(Math.sin(i * 1.71)) * 120 + Math.sin(time * 1.5 + i) * 6;
        ctx.strokeStyle = 'rgba(60,40,20,0.7)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(lx, ly - 34); ctx.lineTo(lx, ly); ctx.stroke();
        ctx.fillStyle = i % 2 ? '#ffd60a' : '#ff8500';
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.ellipse(lx, ly + 11, 10, 13, 0, 0, 7); ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffd60a'; // hollow door glow
      ctx.beginPath(); ctx.moveTo(-21, 0); ctx.quadraticCurveTo(-21, -74, 0, -80);
      ctx.quadraticCurveTo(21, -74, 21, 0); ctx.closePath(); ctx.fill();
      break;
    }
    case 'crystalcluster': { // towering glowing ice crystals
      const shards = [[-88, 300, '#0284c7'], [-38, 470, '#38bdf8'], [22, 560, '#7dd3fc'],
                      [78, 390, '#22d3ee'], [122, 250, '#0ea5e9']];
      for (const [dx, hgt, col] of shards) {
        const pulse = 0.75 + 0.25 * Math.sin(time * 1.8 + dx);
        const g = ctx.createLinearGradient(dx, -hgt, dx, 0);
        g.addColorStop(0, '#f0f9ff'); g.addColorStop(0.35, col); g.addColorStop(1, '#1e3a8a');
        ctx.globalAlpha = 0.94; ctx.fillStyle = g;
        ctx.shadowColor = col; ctx.shadowBlur = 24 * pulse;
        ctx.beginPath(); ctx.moveTo(dx - 34, 0); ctx.lineTo(dx - 9, -hgt);
        ctx.lineTo(dx + 17, -hgt * 0.84); ctx.lineTo(dx + 38, 0); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0; ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; // facet highlight
        ctx.beginPath(); ctx.moveTo(dx - 9, -hgt); ctx.lineTo(dx + 17, -hgt * 0.84);
        ctx.lineTo(dx + 5, -hgt * 0.42); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#e0f2fe'; // snow base
      ctx.beginPath(); ctx.ellipse(10, 0, 168, 30, 0, Math.PI, 0); ctx.fill();
      for (let i = 0; i < 9; i++) { // orbiting sparkles
        const a = time * 1.3 + i * 0.7;
        ctx.fillStyle = '#a5f3fc'; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 3 + i * 2);
        ctx.beginPath(); ctx.arc(Math.cos(a) * 105, -260 + Math.sin(a) * 150, 4.5, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'megavolcano': { // erupting cone, lava rivers, bomb fountain
      const rock = ctx.createLinearGradient(-240, 0, 240, 0);
      rock.addColorStop(0, '#2e1065'); rock.addColorStop(0.5, '#4c1d95'); rock.addColorStop(1, '#1e1033');
      ctx.fillStyle = rock;
      ctx.beginPath(); ctx.moveTo(-252, 0); ctx.lineTo(-64, -372); ctx.lineTo(64, -372);
      ctx.lineTo(252, 0); ctx.closePath(); ctx.fill();
      const lava = ctx.createLinearGradient(0, -378, 0, 0);
      lava.addColorStop(0, '#ffd60a'); lava.addColorStop(0.4, '#ff8500'); lava.addColorStop(1, '#dc2626');
      ctx.fillStyle = lava; ctx.shadowColor = '#ff8500'; ctx.shadowBlur = 22;
      ctx.beginPath(); ctx.ellipse(0, -372, 70, 17, 0, 0, 7); ctx.fill();
      for (const [off, wdt] of [[-34, 21], [8, 16], [42, 11]]) {
        ctx.beginPath(); ctx.moveTo(off, -362);
        ctx.quadraticCurveTo(off * 2.7, -190, off * 4.6, 0);
        ctx.lineTo(off * 4.6 + wdt, 0);
        ctx.quadraticCurveTo(off * 2.7 + wdt, -190, off + wdt, -362);
        ctx.closePath(); ctx.fill();
      }
      ctx.shadowBlur = 0;
      for (let i = 0; i < 22; i++) { // lava bombs
        const ph = (time * 0.6 + i / 22) % 1, ang = -Math.PI / 2 + Math.sin(i * 6.1 + seed * 8) * 0.6;
        const dist = ph * 350;
        const bx = Math.cos(ang) * dist * 0.66, by = -378 + Math.sin(ang) * dist + ph * ph * 300;
        ctx.fillStyle = ph < 0.35 ? '#ffd60a' : ph < 0.7 ? '#ff8500' : '#dc2626';
        ctx.shadowColor = '#ff8500'; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(bx, by, 7 - ph * 3.4, 0, 7); ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(90,70,120,0.55)'; // ash plume
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(24 + i * 36 + Math.sin(time * 0.6 + i) * 11, -428 - i * 21, 56 + i * 16, 22 + i * 5, 0, 0, 7);
        ctx.fill();
      }
      break;
    }
    case 'lavafall': { // basalt cliff with a lava waterfall + pool
      ctx.fillStyle = '#241031';
      ctx.beginPath(); ctx.moveTo(-118, 0); ctx.lineTo(-96, -430); ctx.lineTo(96, -430);
      ctx.lineTo(118, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#341a47';
      ctx.beginPath(); ctx.moveTo(-96, -430); ctx.lineTo(-20, -430); ctx.lineTo(-34, 0); ctx.lineTo(-118, 0); ctx.closePath(); ctx.fill();
      const fall = ctx.createLinearGradient(0, -430, 0, 0);
      fall.addColorStop(0, '#ffd60a'); fall.addColorStop(0.55, '#ff8500'); fall.addColorStop(1, '#dc2626');
      ctx.fillStyle = fall; ctx.shadowColor = '#ff8500'; ctx.shadowBlur = 26;
      const wob = Math.sin(time * 3.2) * 4;
      ctx.beginPath(); ctx.moveTo(-27, -430);
      ctx.quadraticCurveTo(-33 + wob, -220, -40, -18);
      ctx.lineTo(40, -18); ctx.quadraticCurveTo(33 - wob, -220, 27, -430); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,243,176,0.85)'; // bright core streaks
      for (const dx of [-13, 4, 17]) ctx.fillRect(dx + Math.sin(time * 5 + dx) * 2.5, -424, 5, 392);
      ctx.beginPath(); ctx.ellipse(0, -6, 108, 21, 0, 0, 7); ctx.fill(); // lava pool
      ctx.shadowBlur = 0;
      for (let i = 0; i < 10; i++) { // rising embers
        const ph = (time * 0.5 + i / 10) % 1;
        ctx.fillStyle = '#ffb703'; ctx.globalAlpha = 1 - ph;
        ctx.beginPath(); ctx.arc(Math.sin(i * 4.7) * 46, -20 - ph * 300, 4.4 - ph * 2, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'neontower': { // mega neon tower + hologram ring
      const hgt = 520;
      ctx.fillStyle = '#12102e'; ctx.fillRect(-58, -hgt, 116, hgt);
      ctx.fillStyle = '#1e1b4b'; ctx.fillRect(-58, -hgt, 40, hgt);
      const edge = seed > 0.5 ? '#ff2e88' : '#22d3ee';
      ctx.fillStyle = edge; ctx.shadowColor = edge; ctx.shadowBlur = 16;
      ctx.fillRect(-58, -hgt, 116, 7); ctx.fillRect(-58, -hgt, 6, hgt); ctx.fillRect(52, -hgt, 6, hgt);
      ctx.shadowBlur = 0;
      for (let r = 0; r < 19; r++) for (let c = 0; c < 4; c++) {
        const lit = Math.sin(seed * 733 + r * 23 + c * 41) > -0.3;
        ctx.fillStyle = lit ? ((r + c) % 3 ? '#ffd97a' : '#a5f3fc') : '#232046';
        ctx.fillRect(-44 + c * 25, -hgt + 22 + r * 26, 16, 17);
      }
      ctx.strokeStyle = edge; ctx.lineWidth = 5; ctx.shadowColor = edge; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.ellipse(0, -hgt - 46 + Math.sin(time * 1.4) * 7, 92, 24, 0, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#ffd60a';
      ctx.beginPath(); ctx.ellipse(0, -hgt - 46 + Math.sin(time * 1.4) * 7, 62, 16, 0, time % 6.28, time % 6.28 + 4.4); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = edge; ctx.font = 'bold 34px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('GP', 0, -hgt + 64);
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
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 40, 26, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = `rgba(255,255,255,${0.55 + Math.sin(time * 5) * 0.3})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 34 + Math.sin(time * 5) * 3, 0, 7); ctx.stroke();
  ctx.rotate(Math.sin(time * 2.2) * 0.16);
  const bg = ctx.createLinearGradient(-22, -22, 22, 22);
  bg.addColorStop(0, '#67e8f9'); bg.addColorStop(0.5, '#0ea5e9'); bg.addColorStop(1, '#6366f1');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(-22, -22, 44, 44, 9); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '900 34px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('?', 0, 12);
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

// ---- kart v7 "帅化": wide-body aero racer — sculpted fenders, double-
// element rear wing on a shark fin, fat rear slicks, metallic clearcoat
// paint, neon underglow, titanium exhausts, LED rain light, aero helmet.
// Same drawKart() serves player, all seven rivals and the title hero kart;
// colourway + livery variant come from colorIdx, pose from steer/drift.
export const KART_COLORS = [
  ['#e8452c', '#ffd194'], ['#2563eb', '#bfdbfe'], ['#16a34a', '#bbf7d0'],
  ['#9333ea', '#e9d5ff'], ['#f59e0b', '#fef3c7'], ['#db2777', '#fbcfe8'],
  ['#0891b2', '#cffafe'], ['#65a30d', '#ecfccb'],
];
export const RACER_NAMES = ['YOU', 'VEX', 'MOCHI', 'BARON', 'PIPPA', 'RUSTY', 'NOVA', 'GRUMB'];

export function drawKart(ctx, x, y, s, colorIdx, opts = {}) {
  const { steer = 0, drift = 0, boost = false, spin = 0, name = null, nameDy = 0,
    isPlayer = false, hero = false, time = 0, shield = false } = opts;
  const [body, accent] = KART_COLORS[colorIdx % KART_COLORS.length];
  const variant = colorIdx % 3; // livery: 0 centre stripe, 1 twin stripes, 2 chevron
  const dark = shade(body, -52), mid = shade(body, -18), lite = shade(body, 42);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (spin) ctx.rotate(Math.sin(spin * 14) * 0.5);
  // drift pose: whole kart yaws, body rolls against it, nose hunts the apex
  ctx.rotate(drift * 0.20 + steer * 0.035);
  ctx.transform(1, 0, drift * -0.06, 1, drift * 4, 0);
  const bob = Math.sin(time * 17 + colorIdx * 2.3) * (isPlayer || hero ? 0.6 : 1.1);
  ctx.translate(0, bob);

  if (isPlayer || hero) { // hero halo: brightest object in frame
    const halo = ctx.createRadialGradient(0, -58, 10, 0, -58, 132);
    halo.addColorStop(0, 'rgba(255,240,190,0.52)');
    halo.addColorStop(0.6, 'rgba(255,180,90,0.20)');
    halo.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.ellipse(0, -58, 132, 116, 0, 0, 7); ctx.fill();
  }
  // contact shadow + neon underglow (pulsing, colour-matched, light streaks)
  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.beginPath(); ctx.ellipse(0, 5, 72, 14, 0, 0, 7); ctx.fill();
  const pulse = 0.78 + Math.sin(time * 6 + colorIdx) * 0.22;
  const ug = ctx.createRadialGradient(0, 5, 6, 0, 5, 96);
  ug.addColorStop(0, body + 'cc'); ug.addColorStop(0.55, body + '55'); ug.addColorStop(1, body + '00');
  ctx.save(); ctx.globalAlpha = pulse; ctx.fillStyle = ug;
  ctx.beginPath(); ctx.ellipse(0, 6, 96, 20, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2.4; ctx.globalAlpha = 0.75 * pulse;
  for (const dx of [-58, 58]) { // underglow streaks spilling past the slicks
    ctx.beginPath(); ctx.moveTo(dx - 26, 10); ctx.lineTo(dx + 26, 10); ctx.stroke();
  }
  ctx.restore();
  if (isPlayer || hero) {
    ctx.strokeStyle = `rgba(255,220,130,${0.65 + Math.sin(time * 4) * 0.25})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 3, 94, 22, 0, 0, 7); ctx.stroke();
  }

  // drift tire smoke: soft puffs peeling off the loaded rear slick
  if (drift) {
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const px = -drift * (52 + i * 13), py = -4 - i * 5 + Math.sin(time * 9 + i * 2) * 3;
      const r = 9 + i * 5;
      const sg = ctx.createRadialGradient(px, py, 1, px, py, r);
      sg.addColorStop(0, 'rgba(241,245,249,0.55)'); sg.addColorStop(1, 'rgba(241,245,249,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  // front wheels peeking ahead of the side pods, turned with the steering
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(side * 60, -34); ctx.rotate(steer * 0.30 + drift * 0.42);
    ctx.fillStyle = '#101016';
    ctx.beginPath(); ctx.roundRect(-10, -17, 20, 34, 7); ctx.fill();
    ctx.fillStyle = '#26262f'; ctx.beginPath(); ctx.roundRect(-10, -17, 20, 8, 5); ctx.fill();
    const rim = ctx.createRadialGradient(-2, -3, 1, 0, 0, 8);
    rim.addColorStop(0, '#f8fafc'); rim.addColorStop(0.6, '#94a3b8'); rim.addColorStop(1, '#475569');
    ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill();
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, 7); ctx.fill();
    ctx.restore();
    // suspension arm reaching in to the chassis
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(side * 56, -40); ctx.lineTo(side * 34, -50); ctx.stroke();
  }

  // fat rear slicks: cambered, chevron tread scrolling, metallic spoked rims
  for (const side of [-1, 1]) {
    const dx = side * 57;
    ctx.save(); ctx.translate(dx, 0); ctx.transform(1, 0, side * -0.05, 1, 0, 0);
    const tg = ctx.createLinearGradient(-19, 0, 19, 0);
    tg.addColorStop(0, '#0b0b10'); tg.addColorStop(0.5, '#23232d'); tg.addColorStop(1, '#0b0b10');
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.roundRect(-19, -54, 38, 56, 11); ctx.fill();
    // tread chevrons
    ctx.strokeStyle = 'rgba(148,163,184,0.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const scroll = ((time * 90 + colorIdx * 7) % 13);
    for (let i = 0; i < 5; i++) {
      const ty = -50 + i * 13 + scroll - 6;
      if (ty > -4) continue;
      ctx.beginPath(); ctx.moveTo(-13, ty); ctx.lineTo(0, ty + 6); ctx.lineTo(13, ty); ctx.stroke();
    }
    // sidewall ring + lettering dots in accent
    ctx.strokeStyle = accent; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, -26, 13.5, 17, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = accent;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + time * 2.2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 13.5, -26 + Math.sin(a) * 17, 1.7, 0, 7); ctx.fill();
    }
    // rim: polished lip, five spokes, coloured centre-lock nut
    const rim = ctx.createRadialGradient(-4, -32, 2, 0, -26, 14);
    rim.addColorStop(0, '#ffffff'); rim.addColorStop(0.55, '#cbd5e1'); rim.addColorStop(1, '#64748b');
    ctx.fillStyle = rim; ctx.beginPath(); ctx.ellipse(0, -26, 11, 14, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#1e293b';
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + time * 3.1 + colorIdx;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 6.4, -26 + Math.sin(a) * 8.4, 3.1, 4.2, a, 0, 7); ctx.fill();
    }
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, -26, 4.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-1.4, -27.6, 1.5, 0, 7); ctx.fill();
    ctx.restore();
  }

  // carbon diffuser between the slicks, with strakes and the rain light
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.moveTo(-44, -4); ctx.lineTo(-38, -26); ctx.lineTo(38, -26); ctx.lineTo(44, -4);
  ctx.quadraticCurveTo(0, 3, -44, -4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(148,163,184,0.65)'; ctx.lineWidth = 2.4;
  for (const fx of [-30, -15, 15, 30]) {
    ctx.beginPath(); ctx.moveTo(fx, -24); ctx.lineTo(fx * 1.14, -5); ctx.stroke();
  }
  const rainOn = boost ? (Math.sin(time * 26) > -0.2) : true;
  ctx.save();
  if (rainOn) { ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 16; }
  ctx.fillStyle = rainOn ? '#ef4444' : '#7f1d1d';
  ctx.beginPath(); ctx.roundRect(-4.5, -22, 9, 15, 3); ctx.fill();
  ctx.restore();

  // ---- sculpted wide body: fender humps over the slicks, pinched waist,
  // metallic paint (dark base -> body -> hot highlight band -> deep shade)
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(-66, -14);
    ctx.bezierCurveTo(-70, -38, -62, -56, -44, -62);   // left fender hump
    ctx.bezierCurveTo(-30, -66, -24, -60, -18, -54);   // waist pinch
    ctx.lineTo(18, -54);
    ctx.bezierCurveTo(24, -60, 30, -66, 44, -62);
    ctx.bezierCurveTo(62, -56, 70, -38, 66, -14);      // right fender hump
    ctx.bezierCurveTo(52, -4, 30, -2, 0, -2);
    ctx.bezierCurveTo(-30, -2, -52, -4, -66, -14);
    ctx.closePath();
  };
  const paint = ctx.createLinearGradient(0, -70, 0, 0);
  paint.addColorStop(0, lite); paint.addColorStop(0.32, body);
  paint.addColorStop(0.72, mid); paint.addColorStop(1, dark);
  bodyPath(); ctx.fillStyle = paint; ctx.fill();
  ctx.save(); bodyPath(); ctx.clip();
  // clearcoat specular bands sweeping the fenders
  for (const side of [-1, 1]) {
    const sp = ctx.createLinearGradient(side * 66, -64, side * 18, -6);
    sp.addColorStop(0, 'rgba(255,255,255,0)');
    sp.addColorStop(0.5, 'rgba(255,255,255,0.38)');
    sp.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sp;
    ctx.beginPath();
    ctx.moveTo(side * 68, -58); ctx.lineTo(side * 40, -66);
    ctx.lineTo(side * 22, -8); ctx.lineTo(side * 46, -4);
    ctx.closePath(); ctx.fill();
  }
  // animated shine sweep for player / hero
  if (isPlayer || hero) {
    const sx = -90 + ((time * 0.55 + colorIdx * 0.2) % 1.7) * 130;
    const sh = ctx.createLinearGradient(sx - 26, 0, sx + 26, 0);
    sh.addColorStop(0, 'rgba(255,255,255,0)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0.30)');
    sh.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh;
    ctx.save(); ctx.transform(1, 0, -0.45, 1, 0, 0); ctx.fillRect(sx - 26, -72, 52, 76); ctx.restore();
  }
  // side-pod intakes with slats, tucked into each fender
  for (const side of [-1, 1]) {
    ctx.fillStyle = 'rgba(8,10,18,0.88)';
    ctx.beginPath();
    ctx.moveTo(side * 62, -44); ctx.lineTo(side * 40, -50);
    ctx.lineTo(side * 36, -34); ctx.lineTo(side * 58, -28);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(side * (58 - i * 2), -41 + i * 5);
      ctx.lineTo(side * (40 - i), -45 + i * 5);
      ctx.stroke();
    }
  }
  ctx.restore();
  bodyPath(); ctx.strokeStyle = 'rgba(10,10,20,0.45)'; ctx.lineWidth = 2; ctx.stroke();

  // livery: centre stripe / twin stripes / chevron, flowing over the spine
  ctx.save(); bodyPath(); ctx.clip(); ctx.fillStyle = accent;
  if (variant === 0) { ctx.fillRect(-7, -68, 14, 66); }
  else if (variant === 1) { ctx.fillRect(-16, -68, 8, 66); ctx.fillRect(8, -68, 8, 66); }
  else {
    ctx.beginPath(); ctx.moveTo(-24, -66); ctx.lineTo(0, -40); ctx.lineTo(24, -66);
    ctx.lineTo(24, -54); ctx.lineTo(0, -28); ctx.lineTo(-24, -54); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // accent pinstripe swoosh along the lower body edge
  ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-64, -18); ctx.quadraticCurveTo(0, -6, 64, -18); ctx.stroke();

  // LED tail-light strip across the rear, glowing with the boost
  ctx.save();
  ctx.shadowColor = '#f43f5e'; ctx.shadowBlur = boost ? 20 : 10;
  const led = ctx.createLinearGradient(-52, 0, 52, 0);
  led.addColorStop(0, 'rgba(244,63,94,0.15)'); led.addColorStop(0.5, '#fb7185');
  led.addColorStop(1, 'rgba(244,63,94,0.15)');
  ctx.fillStyle = led;
  ctx.beginPath(); ctx.roundRect(-52, -16, 104, 5.5, 2.75); ctx.fill();
  ctx.restore();

  // number plate: angled shark-fin plate over the spine
  ctx.save(); ctx.translate(0, -38); ctx.transform(1, 0, -0.10, 1, 0, 0);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.roundRect(-15, -16, 30, 30, 7); ctx.fill();
  ctx.strokeStyle = body; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-15, -16, 30, 30, 7); ctx.stroke();
  ctx.fillStyle = '#0f172a'; ctx.font = '900 21px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(String(colorIdx + 1), 0, 7);
  ctx.restore();

  // titanium exhausts: burnt-blue tips, glowing throats
  for (const dx of [-23, 23]) {
    const tip = ctx.createLinearGradient(dx - 8, 0, dx + 8, 0);
    tip.addColorStop(0, '#334155'); tip.addColorStop(0.35, '#cbd5e1');
    tip.addColorStop(0.62, '#818cf8'); tip.addColorStop(0.85, '#c084fc'); tip.addColorStop(1, '#334155');
    ctx.fillStyle = tip;
    ctx.beginPath(); ctx.roundRect(dx - 8.5, -15, 17, 13, 4); ctx.fill();
    ctx.fillStyle = boost ? '#fde68a' : '#0f172a';
    ctx.beginPath(); ctx.ellipse(dx, -8.5, 5.4, 4.4, 0, 0, 7); ctx.fill();
    if (boost) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(dx, -8.5, 2.6, 2.1, 0, 0, 7); ctx.fill();
    }
  }

  // boost flames: blue-white core, orange sheath, shock diamonds, side licks;
  // they bend away from the drift so the slide reads in the exhaust too
  if (boost) {
    for (const dx of [-23, 23]) {
      const fl = (hero ? 74 : 60) + Math.sin(time * 46 + dx) * 17 + Math.sin(time * 91 + dx * 3) * 8;
      const bend = -drift * 26 + Math.sin(time * 31 + dx) * 4;
      ctx.save();
      ctx.shadowColor = '#ff8500'; ctx.shadowBlur = isPlayer || hero ? 26 : 14;
      const g = ctx.createLinearGradient(dx, -6, dx + bend, fl + 18);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.22, '#bae6fd');
      g.addColorStop(0.45, '#fbbf24'); g.addColorStop(0.75, '#f97316');
      g.addColorStop(1, 'rgba(232,69,44,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(dx - 16, -4);
      ctx.quadraticCurveTo(dx - 19 + bend * 0.4, fl * 0.5, dx + bend, fl + 18);
      ctx.quadraticCurveTo(dx + 19 + bend * 0.4, fl * 0.5, dx + 16, -4); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      // mach diamonds down the core
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (let i = 0; i < 3; i++) {
        const dy = 8 + i * fl * 0.24, dw = 6.5 - i * 1.7, cx = dx + bend * (dy / (fl + 18));
        ctx.beginPath(); ctx.moveTo(cx, dy - 7); ctx.lineTo(cx + dw, dy);
        ctx.lineTo(cx, dy + 7); ctx.lineTo(cx - dw, dy); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(56,189,248,0.85)'; // electric-blue root
      ctx.beginPath(); ctx.moveTo(dx - 7, -4); ctx.lineTo(dx + 7, -4);
      ctx.lineTo(dx + bend * 0.3, fl * 0.42); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // shark fin from engine cover up to the wing, accent-edged
  ctx.fillStyle = mid;
  ctx.beginPath();
  ctx.moveTo(-3, -54); ctx.quadraticCurveTo(2, -84, 10, -92);
  ctx.lineTo(16, -92); ctx.quadraticCurveTo(10, -70, 12, -54);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-3, -54); ctx.quadraticCurveTo(2, -84, 10, -92); ctx.stroke();

  // double-element rear wing: swan-neck mounts, curved main plane, top
  // flap with gurney lip, tall endplates — flexes a touch under boost
  const flex = boost ? Math.sin(time * 22) * 1.6 : 0;
  ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 13, -56);
    ctx.quadraticCurveTo(side * 20, -76, side * 26, -86 + flex); ctx.stroke();
  }
  const wingGrad = ctx.createLinearGradient(0, -104, 0, -80);
  wingGrad.addColorStop(0, lite); wingGrad.addColorStop(0.45, body); wingGrad.addColorStop(1, dark);
  // main plane
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-72, -84 + flex);
  ctx.quadraticCurveTo(0, -96 + flex, 72, -84 + flex);
  ctx.lineTo(72, -76 + flex);
  ctx.quadraticCurveTo(0, -86 + flex, -72, -76 + flex);
  ctx.closePath(); ctx.fill();
  // top flap, kicked up at the trailing edge
  ctx.beginPath();
  ctx.moveTo(-66, -94 + flex);
  ctx.quadraticCurveTo(0, -106 + flex, 66, -94 + flex);
  ctx.lineTo(66, -88 + flex);
  ctx.quadraticCurveTo(0, -98 + flex, -66, -88 + flex);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-66, -94 + flex);
  ctx.quadraticCurveTo(0, -106 + flex, 66, -94 + flex); ctx.stroke();
  // endplates with accent slash
  for (const side of [-1, 1]) {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(side * 72, -102 + flex); ctx.lineTo(side * 78, -96 + flex);
    ctx.lineTo(side * 78, -72 + flex); ctx.lineTo(side * 70, -74 + flex);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(side * 71, -100 + flex); ctx.lineTo(side * 77, -75 + flex); ctx.stroke();
  }

  // ---- driver: sculpted seat, race suit, HANS collar, gloves, aero helmet
  const lean = drift * 5 + steer * 2.5;
  ctx.fillStyle = '#141824'; // seat shell with headrest wings
  ctx.beginPath();
  ctx.moveTo(-24, -52); ctx.quadraticCurveTo(-27, -86, -14, -92);
  ctx.lineTo(14, -92); ctx.quadraticCurveTo(27, -86, 24, -52);
  ctx.quadraticCurveTo(0, -46, -24, -52); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(148,163,184,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-24, -60); ctx.quadraticCurveTo(0, -52, 24, -60); ctx.stroke();
  // suit torso + shoulder pads, leaning into the drift
  ctx.save(); ctx.translate(lean * 0.5, 0); ctx.rotate(drift * 0.07);
  const suit = ctx.createLinearGradient(0, -98, 0, -58);
  suit.addColorStop(0, lite); suit.addColorStop(1, mid);
  ctx.fillStyle = suit;
  ctx.beginPath();
  ctx.moveTo(-20, -58); ctx.quadraticCurveTo(-23, -84, -13, -92);
  ctx.lineTo(13, -92); ctx.quadraticCurveTo(23, -84, 20, -58);
  ctx.quadraticCurveTo(0, -52, -20, -58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = accent; // chest band + shoulder flashes
  ctx.fillRect(-19, -74, 38, 6);
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 17, -86, 8, 6, side * 0.5, 0, 7); ctx.fill();
  }
  // arms reaching forward to the wheel, gloved hands
  ctx.strokeStyle = mid; ctx.lineWidth = 9; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 16, -84);
    ctx.quadraticCurveTo(side * 27, -76, side * 24 + steer * 4, -66); ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(side * 24 + steer * 4, -66, 5.6, 0, 7); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(side * 24 + steer * 4, -68.5, 2.2, 0, 7); ctx.fill();
  }
  // HANS collar
  ctx.fillStyle = '#1e293b';
  ctx.beginPath(); ctx.roundRect(-15, -98, 30, 9, 4.5); ctx.fill();
  ctx.fillStyle = accent; ctx.fillRect(-15, -94.5, 30, 2.4);
  ctx.restore();

  // aero helmet: elongated shell, centre fin, rear spoiler lip, iridescent
  // visor band with tear-off posts, chin vent — leans with the driver
  ctx.save(); ctx.translate(lean, 0); ctx.rotate(drift * 0.10 + steer * 0.04);
  const hg = ctx.createRadialGradient(-8, -118, 4, 0, -106, 32);
  hg.addColorStop(0, '#ffffff'); hg.addColorStop(0.30, lite);
  hg.addColorStop(0.68, body); hg.addColorStop(1, dark);
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(0, -106, 21, 23, 0, 0, 7); ctx.fill();
  // centre fin stripe, front to back
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-4.5, -128); ctx.quadraticCurveTo(0, -132, 4.5, -128);
  ctx.lineTo(3.4, -92); ctx.lineTo(-3.4, -92); ctx.closePath(); ctx.fill();
  // side swooshes
  ctx.strokeStyle = accent; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 19, -98);
    ctx.quadraticCurveTo(side * 13, -110, side * 6, -120); ctx.stroke();
  }
  // rear spoiler lip
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.roundRect(-17, -92, 34, 6, 3); ctx.fill();
  ctx.fillStyle = accent; ctx.fillRect(-17, -92, 34, 2.2);
  // iridescent visor
  const visor = ctx.createLinearGradient(-17, -116, 17, -104);
  visor.addColorStop(0, '#0ea5e9'); visor.addColorStop(0.35, '#1e1b4b');
  visor.addColorStop(0.62, '#7c3aed'); visor.addColorStop(1, '#0f172a');
  ctx.fillStyle = visor;
  ctx.beginPath(); ctx.roundRect(-17, -116, 34, 11, 5.5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.roundRect(-13, -114.5, 13, 3.4, 1.7); ctx.fill();
  ctx.fillStyle = '#e2e8f0'; // tear-off posts
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(side * 16, -110.5, 2, 0, 7); ctx.fill(); }
  // chin vent
  ctx.fillStyle = 'rgba(8,10,18,0.85)';
  ctx.beginPath(); ctx.roundRect(-8, -100, 16, 5, 2.5); ctx.fill();
  ctx.restore();

  if (shield) { // Bubble Shield: translucent bubble with highlight + rim sparkles
    const bub = ctx.createRadialGradient(-28, -108, 8, 0, -60, 104);
    bub.addColorStop(0, 'rgba(224,242,254,0.10)');
    bub.addColorStop(0.75, 'rgba(125,211,252,0.16)');
    bub.addColorStop(1, 'rgba(56,189,248,0.42)');
    ctx.fillStyle = bub;
    ctx.beginPath(); ctx.ellipse(0, -60, 94, 86, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(186,230,253,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -60, 94, 86, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(0, -60, 79, 72, 0, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
    ctx.fillStyle = '#f9a8d4';
    for (let i = 0; i < 5; i++) {
      const a = time * 1.6 + i * (Math.PI * 2 / 5);
      ctx.beginPath(); ctx.arc(Math.cos(a) * 94, -60 + Math.sin(a) * 86, 3.2, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
  if (name) {
    ctx.save();
    ctx.font = `bold ${Math.max(11, Math.min(18, 15 * s))}px system-ui`; ctx.textAlign = 'center';
    const wdt = ctx.measureText(name).width + 16;
    const ny = y - 144 * s + nameDy;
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
