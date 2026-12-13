// Moonmarket Angler — every sound is synthesized with WebAudio at play time.
// No audio files, no network: a cast whoosh, a splash, nibble blips, the reel
// clicking under load, a catch chime that climbs with rarity, market coins.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() { return muted; }

function tone({ freq = 440, end = null, type = 'sine', dur = 0.2, gain = 0.2, delay = 0 }) {
  if (!ensureAudio() || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.3, gain = 0.2, filterFreq = 1200, endFreq = null, delay = 0, type = 'bandpass' }) {
  if (!ensureAudio() || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(filterFreq, t0);
  if (endFreq !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  cast() { noise({ dur: 0.45, gain: 0.16, filterFreq: 500, endFreq: 2400 }); },
  splash(big = false) {
    noise({ dur: big ? 0.6 : 0.35, gain: big ? 0.3 : 0.18, filterFreq: 900, endFreq: 250, type: 'lowpass' });
    tone({ freq: 320, end: 90, type: 'sine', dur: 0.25, gain: 0.1 });
  },
  nibble() { tone({ freq: 880, end: 660, type: 'triangle', dur: 0.09, gain: 0.12 }); },
  bite() {
    tone({ freq: 1175, type: 'square', dur: 0.1, gain: 0.1 });
    tone({ freq: 1568, type: 'square', dur: 0.16, gain: 0.1, delay: 0.09 });
  },
  hook(perfect = false) {
    noise({ dur: 0.2, gain: 0.2, filterFreq: 1800, endFreq: 600 });
    tone({ freq: perfect ? 1046 : 784, type: 'triangle', dur: 0.22, gain: 0.16 });
    if (perfect) tone({ freq: 1568, type: 'triangle', dur: 0.3, gain: 0.14, delay: 0.08 });
  },
  reelClick(tension = 0.5) {
    tone({ freq: 1400 + tension * 900, type: 'square', dur: 0.03, gain: 0.045 });
  },
  surge() { noise({ dur: 0.5, gain: 0.2, filterFreq: 700, endFreq: 180, type: 'lowpass' }); },
  snap() {
    noise({ dur: 0.15, gain: 0.3, filterFreq: 3200, endFreq: 400 });
    tone({ freq: 220, end: 55, type: 'sawtooth', dur: 0.4, gain: 0.12, delay: 0.05 });
  },
  escape() { tone({ freq: 520, end: 180, type: 'triangle', dur: 0.45, gain: 0.14 }); },
  catchChime(rarity = 1) {
    const base = [523, 587, 659, 784, 880, 1046];
    const steps = 2 + rarity;
    for (let i = 0; i < steps; i++) {
      tone({ freq: base[Math.min(i, base.length - 1)] * (rarity >= 5 ? 1.5 : 1), type: 'triangle', dur: 0.35, gain: 0.15, delay: i * 0.09 });
    }
    if (rarity >= 4) noise({ dur: 0.8, gain: 0.06, filterFreq: 6000, endFreq: 9000 });
  },
  coin() {
    tone({ freq: 1568, type: 'square', dur: 0.07, gain: 0.07 });
    tone({ freq: 2093, type: 'square', dur: 0.18, gain: 0.07, delay: 0.06 });
  },
  buy() { sfx.coin(); tone({ freq: 784, type: 'triangle', dur: 0.25, gain: 0.12, delay: 0.12 }); },
  denied() { tone({ freq: 196, type: 'square', dur: 0.18, gain: 0.1 }); },
  ui() { tone({ freq: 660, type: 'triangle', dur: 0.07, gain: 0.08 }); },
  dayEnd() {
    [392, 494, 587, 784].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.6, gain: 0.13, delay: i * 0.16 }));
  },
};

// A soft canal ambience loop: filtered noise swells like water against wood,
// with an occasional distant market bell. Started on first interaction.
let ambienceOn = false;
export function startAmbience() {
  if (ambienceOn || !ensureAudio()) return;
  ambienceOn = true;
  const len = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04;
    data[i] = last * 2.4;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.value = 0.055;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.13;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start();
  lfo.start();
}
