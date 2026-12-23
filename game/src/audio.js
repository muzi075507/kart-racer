// Synthesized audio: engine hum, item jingles, drift sparks, a little
// sunset synthwave loop. No audio files, everything is oscillators.
let ctx = null, master = null, engineOsc = null, engineGain = null, musicTimer = null, step = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 60;
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 700;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filt).connect(engineGain).connect(master); engineOsc.start();
    startMusic();
  } catch (e) { /* audio is optional */ }
}

export function engine(speedRatio, racing) {
  if (!ctx) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.045 + speedRatio * 0.05 : 0, t, 0.1);
}

function tone(freq, dur, type = 'sine', vol = 0.16, slide = 0, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}

export const sfx = {
  count(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.12); },
  pickup() { tone(660, 0.12, 'triangle', 0.18); tone(990, 0.16, 'triangle', 0.18, 0, 0.09); },
  boost() { tone(220, 0.45, 'sawtooth', 0.1, 660); },
  rocket() { tone(1200, 0.4, 'sawtooth', 0.08, -900); },
  spin() { tone(700, 0.5, 'square', 0.1, -550); },
  bump() { tone(120, 0.15, 'square', 0.14, -60); },
  drift() { tone(1800 + Math.random() * 600, 0.08, 'sawtooth', 0.025); },
  lap() { [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.16, 0, i * 0.1)); },
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.18, 0, i * 0.16)); },
};

// Am – F – C – G bass + sparkle arp, 112bpm eighth notes.
const BASS = [110, 87.3, 130.8, 98];
const ARP = [440, 523, 659, 880, 659, 523, 440, 349, 440, 523, 659, 784, 659, 587, 494, 587];
function startMusic() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const bar = Math.floor(step / 8) % 4;
    if (step % 8 === 0) tone(BASS[bar], 1.6, 'triangle', 0.14);
    if (step % 2 === 0) tone(ARP[step % 16], 0.22, 'square', 0.028);
    step++;
  }, 268);
}
