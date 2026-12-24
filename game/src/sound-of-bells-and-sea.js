// The sound of bells and sea: every noise is synthesised live with WebAudio —
// a struck bell with true inharmonic partials, gulls, surf, hoofbeats, a
// market murmur of plucked strings. No audio files, no network, original tunes.

let ctx = null, master = null;
export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    startSurfLoop(); startMusicLoop();
  } catch { /* silent is fine */ }
}
function tone(freq, dur, type = "sine", gain = 0.2, when = 0, slideTo = null) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + dur + 0.05);
}
export function ringBellSound(pitch = 392) {
  // Bell partials: hum, prime, tierce, quint, nominal — the real recipe.
  for (const [ratio, gain, dur] of [[0.5, 0.20, 4.2], [1, 0.30, 3.6], [1.19, 0.12, 2.4], [1.5, 0.10, 2.0], [2, 0.16, 2.8], [2.74, 0.05, 1.2]])
    tone(pitch * ratio, dur, "sine", gain);
  tone(pitch * 2, 0.4, "triangle", 0.06, 0.02);
}
export function pickupSound() { tone(880, 0.18, "triangle", 0.14); tone(1318, 0.3, "triangle", 0.12, 0.07); }
export function coinSound() { tone(1568, 0.12, "square", 0.05); tone(2093, 0.35, "square", 0.05, 0.06); }
export function gullCry() { tone(1450, 0.35, "sawtooth", 0.025, 0, 980); tone(1320, 0.3, "sawtooth", 0.02, 0.4, 900); }
export function hoofbeat() { tone(95, 0.09, "sine", 0.16, 0, 55); }
export function splashSound() { tone(420, 0.25, "sine", 0.08, 0, 140); }
function startSurfLoop() {
  if (!ctx) return;
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.02 * white) / 1.02; data[i] = last * 3.2; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 520;
  const g = ctx.createGain(); g.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain); lfoGain.connect(g.gain);
  src.connect(filter); filter.connect(g); g.connect(master); src.start(); lfo.start();
}
const MELODY = [392, 440, 494, 587, 494, 440, 392, 330, 392, 440, 494, 659, 587, 494, 440, 392];
function startMusicLoop() {
  let step = 0;
  setInterval(() => {
    if (!ctx || document.hidden) return;
    const note = MELODY[step % MELODY.length];
    tone(note, 1.1, "triangle", 0.055);
    if (step % 4 === 0) tone(note / 2, 2.2, "sine", 0.05);
    step++;
  }, 620);
}
