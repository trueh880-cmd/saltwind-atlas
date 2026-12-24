// audio.js — procedural sound with WebAudio: soft wind, gulls, a plucked
// harp motif, beacon chimes and cart creaks. No audio files, no network.
// Everything starts on the first key press or click (browser policy).

export function createAudioEngine() {
  return { ctx: null, master: null, started: false, nextHarpNote: 0, noteIndex: 0 };
}

export function startAudio(engine) {
  if (engine.started) {
    // A context created outside a user gesture starts suspended; every
    // later key or click is a chance to wake it.
    if (engine.ctx.state === 'suspended') engine.ctx.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  engine.ctx = new AudioCtor();
  if (engine.ctx.state === 'suspended') engine.ctx.resume();
  engine.master = engine.ctx.createGain();
  engine.master.gain.value = 0.5;
  engine.master.connect(engine.ctx.destination);
  engine.started = true;
  startWindLoop(engine);
}

// Filtered noise that breathes like sea wind over the dunes.
function startWindLoop(engine) {
  const { ctx } = engine;
  const seconds = 3;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.97 + white * 0.03; // brown-ish, gentle
    data[i] = last * 3.2;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 480;
  filter.Q.value = 0.55;
  const gain = ctx.createGain();
  gain.gain.value = 0.16;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 190;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(engine.master);
  source.start();
  lfo.start();
}

// One plucked string: triangle wave with a fast decay and a soft fifth.
function pluckNote(engine, frequency, when, volume = 0.16) {
  const { ctx } = engine;
  for (const [mult, vol] of [[1, volume], [2, volume * 0.32], [3.01, volume * 0.1]]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = frequency * mult;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 1.7);
    osc.connect(gain);
    gain.connect(engine.master);
    osc.start(when);
    osc.stop(when + 1.8);
  }
}

// A slow wandering harp line in D major pentatonic, called from the loop.
const HARP_SCALE = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 739.99];
export function updateHarpMusic(engine, now, intensity) {
  if (!engine.started || now < engine.nextHarpNote) return;
  const step = [0, 2, 4, 3, 5, 4, 2, 1, 2, 4, 6, 4, 3, 2, 1, 0];
  const note = HARP_SCALE[step[engine.noteIndex % step.length] % HARP_SCALE.length];
  engine.noteIndex++;
  pluckNote(engine, note, engine.ctx.currentTime + 0.02, 0.10 + intensity * 0.05);
  if (engine.noteIndex % 8 === 0) {
    pluckNote(engine, 146.83, engine.ctx.currentTime + 0.02, 0.13); // low D anchor
  }
  engine.nextHarpNote = now + 0.62 + Math.random() * 0.55;
}

export function playBeaconChime(engine, litCount) {
  if (!engine.started) return;
  const base = 440 * Math.pow(2, litCount / 6);
  const t = engine.ctx.currentTime;
  [1, 1.25, 1.5, 2].forEach((mult, i) => {
    pluckNote(engine, base * mult, t + i * 0.13, 0.20);
  });
}

export function playShardSparkle(engine) {
  if (!engine.started) return;
  const t = engine.ctx.currentTime;
  pluckNote(engine, 1174.66, t, 0.13);
  pluckNote(engine, 1567.98, t + 0.07, 0.11);
}

export function playGullCry(engine) {
  if (!engine.started) return;
  const { ctx } = engine;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(1180, t);
  osc.frequency.exponentialRampToValueAtTime(760, t + 0.34);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1500;
  filter.Q.value = 2.4;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.045, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(engine.master);
  osc.start(t);
  osc.stop(t + 0.45);
}

export function playWinFanfare(engine) {
  if (!engine.started) return;
  const t = engine.ctx.currentTime;
  [293.66, 369.99, 440, 587.33, 739.99, 880].forEach((freq, i) => {
    pluckNote(engine, freq, t + i * 0.16, 0.20);
  });
}
