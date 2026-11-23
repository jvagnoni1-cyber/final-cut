// FINAL CUT — synthesised audio. Every sound is generated in WebAudio (original, licence-free).
// Separate buses for music / effects; narration uses speechSynthesis (optional).

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz

export class Sound {
  constructor() {
    this.ctx = null;
    this.vol = { music: 0.6, sfx: 0.8 };
    this.track = null;
    this.seq = null;
    this.muted = false;
  }
  get ready() { return !!this.ctx; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    comp.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.connect(comp);
    this.sfxBus = ctx.createGain(); this.sfxBus.connect(comp);
    // a little room for everything
    const verb = ctx.createConvolver();
    const len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4); }
    verb.buffer = ir;
    this.verb = ctx.createGain(); this.verb.gain.value = 0.22;
    this.verb.connect(verb); verb.connect(comp);
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.setVolumes(this.vol);
  }
  setVolumes({ music, sfx }) {
    if (music != null) this.vol.music = music;
    if (sfx != null) this.vol.sfx = sfx;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.muted ? 0 : this.vol.music * 0.5, t, 0.1);
    this.sfxBus.gain.setTargetAtTime(this.muted ? 0 : this.vol.sfx, t, 0.05);
  }
  setMuted(m) { this.muted = m; this.setVolumes({}); }

  // ── primitives ──
  osc(type, freq, t, dur, { gain = 0.2, attack = 0.005, release = 0.1, dest, detune = 0, glide = null, filter = null } = {}) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, glide), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain, t + Math.max(attack, dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (filter) { const f = ctx.createBiquadFilter(); f.type = filter.type || 'lowpass'; f.frequency.value = filter.freq; f.Q.value = filter.q || 1; o.connect(f); node = f; }
    node.connect(g); g.connect(dest || this.sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
    return { o, g };
  }
  noise(t, dur, { gain = 0.2, type = 'bandpass', freq = 1000, q = 1, attack = 0.002, dest, sweep = null, release = null } = {}) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack);
    if (release != null) g.gain.setValueAtTime(gain, t + dur - release);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sfxBus);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
    return g;
  }
  wet(node) { node.connect(this.verb); return node; }

  // ── sound effects ──
  play(name) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + 0.01;
    const fx = SFX[name];
    if (fx) fx.call(this, t);
  }

  // ── question audio cues (Sound Design Disaster) ──
  cue(id) {
    if (!this.ctx) return 0;
    const t = this.ctx.currentTime + 0.05;
    const fn = CUES[id];
    return fn ? fn.call(this, t) : 0;
  }

  // ── music (step sequencer with look-ahead scheduling) ──
  music(name) {
    if (!this.ctx || name === this.track) return;
    this.track = name;
    if (this.seq) { clearInterval(this.seq.timer); const g = this.seq.gain; g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4); setTimeout(() => g.disconnect(), 2000); this.seq = null; }
    const song = SONGS[name];
    if (!song) return;
    const gain = this.ctx.createGain(); gain.gain.value = 0; gain.connect(this.musicBus);
    gain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.3);
    const stepDur = 60 / song.bpm / 4;
    const seq = { gain, step: 0, next: this.ctx.currentTime + 0.1, timer: null };
    seq.timer = setInterval(() => {
      while (seq.next < this.ctx.currentTime + 0.15) {
        song.step.call(this, seq.step, seq.next, stepDur, gain);
        seq.step++;
        seq.next += stepDur * (song.swing && seq.step % 2 ? 1 + song.swing : song.swing && !(seq.step % 2) ? 1 - song.swing : 1);
        if (song.once && seq.step >= song.once) { clearInterval(seq.timer); break; }
      }
    }, 30);
    this.seq = seq;
  }
  stopMusic() { this.music(null); this.track = null; }

  speak(text, { rate = 0.98, pitch = 0.75, volume = 1 } = {}) {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = rate; u.pitch = pitch; u.volume = volume;
    const v = window.speechSynthesis.getVoices().find((x) => /en[-_](GB|AU)/i.test(x.lang)) || window.speechSynthesis.getVoices().find((x) => /^en/i.test(x.lang));
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  }
}

const SFX = {
  tick(t) { this.osc('square', 1800, t, 0.03, { gain: 0.05, filter: { type: 'highpass', freq: 1200 } }); },
  tock(t) { this.osc('square', 900, t, 0.05, { gain: 0.09 }); this.osc('sine', 120, t, 0.12, { gain: 0.2 }); },
  pop(t) { this.osc('sine', 500, t, 0.12, { gain: 0.25, glide: 1400 }); this.noise(t, 0.05, { gain: 0.1, freq: 3000 }); },
  lock(t) { this.noise(t, 0.04, { gain: 0.3, freq: 2500, q: 4 }); this.osc('sine', 220, t, 0.08, { gain: 0.15 }); },
  swipe(t) { this.noise(t, 0.18, { gain: 0.18, freq: 800, sweep: 4000, q: 2 }); },
  whoosh(t) { this.noise(t, 0.6, { gain: 0.35, freq: 300, sweep: 5000, q: 1.5, attack: 0.2 }); },
  correct(t) { [72, 76, 79, 84].forEach((n, i) => { const v = this.osc('triangle', NOTE(n), t + i * 0.07, 0.5, { gain: 0.16 }); this.wet(v.g); }); this.osc('square', NOTE(96), t + 0.28, 0.25, { gain: 0.04 }); },
  wrong(t) { // sad trombone-ish "wah-wah"
    [[63, 0], [62, 0.32], [61, 0.64]].forEach(([n, d]) => this.osc('sawtooth', NOTE(n - 12), t + d, 0.3, { gain: 0.12, filter: { freq: 900 } }));
    const v = this.osc('sawtooth', NOTE(48), t + 0.96, 0.9, { gain: 0.12, filter: { freq: 700 } });
    const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain(); lfo.frequency.value = 6; lg.gain.value = 18; lfo.connect(lg); lg.connect(v.o.detune); lfo.start(t + 0.96); lfo.stop(t + 2);
  },
  drumroll(t) { for (let i = 0; i < 28; i++) this.noise(t + i * 0.045, 0.06, { gain: 0.06 + i * 0.006, freq: 1800, q: 0.8 }); this.noise(t + 1.3, 1.4, { gain: 0.3, type: 'highpass', freq: 5000 }); this.osc('sine', 60, t + 1.3, 0.5, { gain: 0.5, glide: 40 }); },
  reveal(t) { this.osc('sine', 70, t, 0.5, { gain: 0.5, glide: 40 }); this.noise(t, 1.2, { gain: 0.22, type: 'highpass', freq: 6000 }); this.wet(this.osc('triangle', NOTE(79), t, 0.8, { gain: 0.08 }).g); },
  snip(t) { // scissors + slide whistle down
    this.noise(t, 0.05, { gain: 0.5, freq: 5000, q: 5 }); this.noise(t + 0.12, 0.05, { gain: 0.5, freq: 4200, q: 5 });
    this.wet(this.osc('sine', 1400, t + 0.2, 0.7, { gain: 0.14, glide: 220 }).g);
  },
  ghost(t) { [0, 0.15].forEach((d) => this.wet(this.osc('sine', NOTE(76), t + d, 1.5, { gain: 0.07, glide: NOTE(64), attack: 0.4 }).g)); },
  revive(t) { [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => this.wet(this.osc('triangle', NOTE(n), t + i * 0.06, 0.6, { gain: 0.1 }).g)); },
  step(t) { this.osc('sine', 110, t, 0.12, { gain: 0.35, glide: 60 }); this.noise(t, 0.05, { gain: 0.15, freq: 400 }); },
  stumble(t) { this.osc('sawtooth', 160, t, 0.3, { gain: 0.1, glide: 60, filter: { freq: 600 } }); },
  buzzer(t) { this.osc('square', 110, t, 0.5, { gain: 0.12, filter: { freq: 900 } }); this.osc('square', 116, t, 0.5, { gain: 0.12, filter: { freq: 900 } }); },
  projector(t) { for (let i = 0; i < 30; i++) this.noise(t + i * 0.042, 0.02, { gain: 0.12 * Math.min(1, i / 8), freq: 2200, q: 3 }); this.osc('sawtooth', 48, t, 1.3, { gain: 0.05, filter: { freq: 200 }, attack: 0.5 }); },
  sting(t) { [50, 51, 56, 62].forEach((n) => this.osc('sawtooth', NOTE(n), t, 1.1, { gain: 0.08, filter: { freq: 2400 } })); this.noise(t, 0.3, { gain: 0.25, freq: 3000 }); },
  fanfare(t) {
    const mel = [[67, 0, 0.18], [72, 0.2, 0.18], [76, 0.4, 0.18], [79, 0.6, 0.5], [76, 1.15, 0.18], [79, 1.35, 1.2]];
    mel.forEach(([n, d, l]) => { this.wet(this.osc('sawtooth', NOTE(n), t + d, l, { gain: 0.09, filter: { freq: 2600 } }).g); this.osc('square', NOTE(n - 12), t + d, l, { gain: 0.05, filter: { freq: 1200 } }); });
    this.noise(t + 1.35, 1.6, { gain: 0.25, type: 'highpass', freq: 6000 });
    this.osc('sine', 55, t + 1.35, 0.8, { gain: 0.5, glide: 35 });
  },
  twist(t) { this.osc('sawtooth', NOTE(40), t, 1.2, { gain: 0.14, glide: NOTE(52), filter: { freq: 1200 } }); this.noise(t, 1.2, { gain: 0.2, freq: 200, sweep: 3000 }); this.wet(this.osc('square', NOTE(76), t + 0.9, 0.4, { gain: 0.06 }).g); },
  page(t) { this.noise(t, 0.25, { gain: 0.15, freq: 2400, q: 0.6, attack: 0.05 }); },
};

const CUES = {
  heartbeat(t) { for (let i = 0; i < 5; i++) { const b = t + i * 0.9; this.osc('sine', 55, b, 0.16, { gain: 0.9, glide: 35 }); this.osc('sine', 50, b + 0.22, 0.16, { gain: 0.6, glide: 32 }); } return 4.6; },
  drone(t) { [38, 38.12, 45.05].forEach((n) => this.osc('sawtooth', NOTE(n), t, 5, { gain: 0.08, attack: 2.5, release: 0.8, filter: { freq: 380, q: 2 } })); this.noise(t, 5, { gain: 0.05, type: 'lowpass', freq: 200, attack: 2 }); return 5; },
  stinger(t) { SFX.sting.call(this, t + 0.8); return 2; },
  footsteps(t) { for (let i = 0; i < 8; i++) { const s = t + i * 0.48; this.noise(s, 0.14, { gain: 0.45, freq: 1800, q: 0.7 }); this.noise(s + 0.03, 0.12, { gain: 0.2, freq: 4200, q: 1 }); } return 4; },
  sizzle(t) { this.noise(t, 4, { gain: 0.25, type: 'highpass', freq: 3500, attack: 0.3 }); for (let i = 0; i < 70; i++) this.noise(t + Math.random() * 3.8, 0.01, { gain: 0.35 * Math.random(), freq: 2500 + Math.random() * 4000, q: 6 }); return 4; },
  crunch(t) { [0, 1.3].forEach((d) => { for (let i = 0; i < 9; i++) this.noise(t + d + i * 0.018 + Math.random() * 0.01, 0.03, { gain: 0.6, freq: 1500 + Math.random() * 3000, q: 2 }); this.osc('sine', 140, t + d, 0.08, { gain: 0.4, glide: 60 }); }); return 2.2; },
  creak(t) {
    const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(38, t); o.frequency.linearRampToValueAtTime(70, t + 1.2); o.frequency.linearRampToValueAtTime(30, t + 2.6);
    f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1600, t + 1.5); f.Q.value = 8;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.6, t + 0.2); g.gain.setValueAtTime(0.6, t + 2.4); g.gain.exponentialRampToValueAtTime(0.001, t + 2.8);
    o.connect(f); f.connect(g); g.connect(this.sfxBus); this.wet(g); o.start(t); o.stop(t + 3);
    return 3;
  },
  musicbox(t) { [76, 79, 83, 81, 79, 76, 74, 76, 79, 76, 71, 72].forEach((n, i) => { const v = this.osc('sine', NOTE(n), t + i * 0.34, 0.9, { gain: 0.14, attack: 0.002 }); this.wet(v.g); this.osc('sine', NOTE(n + 12), t + i * 0.34, 0.3, { gain: 0.03 }); }); return 4.6; },
  phone(t) { for (let r = 0; r < 3; r++) { const s = t + r * 1.6; for (let i = 0; i < 20; i++) { this.osc('sine', 440, s + i * 0.04, 0.035, { gain: 0.12 }); this.osc('sine', 480, s + i * 0.04, 0.035, { gain: 0.12 }); } } return 4.6; },
  clock(t) { for (let i = 0; i < 10; i++) { const s = t + i * 0.5; this.osc('square', i % 2 ? 1500 : 1900, s, 0.02, { gain: 0.08 + i * 0.02, filter: { type: 'bandpass', freq: 2200, q: 4 } }); } return 5; },
  wind(t) { const g = this.noise(t, 4.5, { gain: 0.5, type: 'bandpass', freq: 400, sweep: 900, q: 0.8, attack: 0.6 }); void g; this.noise(t + 0.5, 3.5, { gain: 0.35, type: 'lowpass', freq: 160, attack: 0.3 }); for (let i = 0; i < 6; i++) this.noise(t + 0.4 + i * 0.6, 0.25, { gain: 0.5, type: 'lowpass', freq: 120 }); return 4.5; },
  whoosh(t) { SFX.whoosh.call(this, t); SFX.whoosh.call(this, t + 1.2); return 2; },
  thunder(t) { this.noise(t, 0.15, { gain: 0.6, freq: 2000, q: 0.5 }); this.noise(t + 0.05, 4.2, { gain: 0.9, type: 'lowpass', freq: 220, sweep: 60, attack: 0.08 }); this.osc('sine', 45, t, 2.5, { gain: 0.4, glide: 30 }); return 4.4; },
  static(t) { this.noise(t, 4, { gain: 0.18, freq: 2500, q: 0.5 }); for (let i = 0; i < 120; i++) this.noise(t + Math.random() * 3.8, 0.008, { gain: 0.5, type: 'highpass', freq: 3000 }); for (let i = 0; i < 6; i++) this.osc('square', 300 + Math.random() * 500, t + 0.4 + i * 0.6, 0.25, { gain: 0.04, filter: { type: 'bandpass', freq: 1200, q: 3 } }); return 4; },
  hooves(t) { for (let i = 0; i < 10; i++) { const s = t + i * 0.36; this.osc('sine', 820, s, 0.06, { gain: 0.35, glide: 600 }); this.noise(s, 0.03, { gain: 0.3, freq: 1200, q: 8 }); this.osc('sine', 680, s + 0.12, 0.06, { gain: 0.3, glide: 500 }); } return 3.8; },
  rain(t) { this.noise(t, 4, { gain: 0.3, type: 'highpass', freq: 2000, attack: 0.5 }); return 4; },
};

// ── music: each step(stepIndex, time, stepDur, dest) ──
const SONGS = {
  lobby: { bpm: 92, swing: 0.16, step(i, t, d, out) {
    const bar = Math.floor(i / 16) % 4, s = i % 16;
    const roots = [50, 55, 46, 45]; // D min → G min → Bb → A
    const r = roots[bar];
    if (s % 4 === 0) this.osc('triangle', NOTE(r - 12 + [0, 3, 7, 10][s / 4]), t, d * 3.6, { gain: 0.32, dest: out, filter: { freq: 700 } });
    if (s === 0 || s === 8) [0, 3, 7].forEach((iv) => this.osc('square', NOTE(r + 12 + iv + (bar === 3 && iv === 3 ? 1 : 0)), t, d * 7, { gain: 0.035, dest: out, attack: 0.03, filter: { freq: 1600 } }));
    if (s === 4 || s === 12) this.noise(t, 0.12, { gain: 0.05, freq: 6000, dest: out });
    if (s % 2 === 0) this.noise(t, 0.04, { gain: 0.018, type: 'highpass', freq: 8000, dest: out });
    const mel = [74, null, 77, 76, null, 74, 72, null, 69, null, 70, 72, 74, null, null, null];
    if (bar % 2 === 1 && mel[s]) this.wet(this.osc('sine', NOTE(mel[s] + (bar === 3 ? -2 : 0)), t, d * 1.8, { gain: 0.06, dest: out }).g);
  } },
  question: { bpm: 112, step(i, t, d, out) {
    const s = i % 16, bar = Math.floor(i / 16) % 4;
    const r = [38, 38, 39, 37][bar];
    if (s % 2 === 0) this.osc('sawtooth', NOTE(r), t, d * 1.6, { gain: 0.13, dest: out, filter: { freq: 380, q: 4 } });
    if (s % 4 === 0) this.noise(t, 0.05, { gain: 0.06, freq: 2500, q: 6, dest: out });
    if (s === 0) [62, 65, 69].forEach((n) => this.osc('triangle', NOTE(n + (bar === 2 ? 1 : 0)), t, d * 15, { gain: 0.02, dest: out, attack: 0.5 }));
    if (s === 14 && bar === 3) this.osc('sine', NOTE(86), t, d * 2, { gain: 0.04, dest: out });
  } },
  challenge: { bpm: 150, step(i, t, d, out) {
    const s = i % 16, bar = Math.floor(i / 16) % 4;
    const r = [40, 40, 43, 38][bar];
    const bass = [0, null, 0, 12, null, 0, 10, null, 0, null, 0, 12, 7, null, 10, null];
    if (bass[s] != null) this.osc('square', NOTE(r + bass[s] - 12), t, d * 0.9, { gain: 0.11, dest: out, filter: { freq: 900 } });
    if (s % 4 === 0) this.osc('sine', 90, t, 0.12, { gain: 0.35, glide: 45, dest: out });
    if (s % 8 === 4) this.noise(t, 0.12, { gain: 0.12, freq: 1800, dest: out });
    if (s % 2 === 1) this.noise(t, 0.03, { gain: 0.03, type: 'highpass', freq: 7000, dest: out });
    const lead = [64, null, 67, null, 71, 70, null, 67, 64, null, 62, null, 64, null, null, null];
    if (bar >= 2 && lead[s]) for (let k = 0; k < 3; k++) this.osc('sawtooth', NOTE(lead[s] + (bar === 3 ? -2 : 0)), t + k * d / 3, d / 3.2, { gain: 0.035, dest: out, filter: { freq: 2200 } });
  } },
  finale: { bpm: 168, step(i, t, d, out) {
    const s = i % 16, bar = Math.floor(i / 16) % 4;
    const r = [45, 45, 41, 43][bar];
    this.osc('sawtooth', NOTE(r - 12 + (s % 4 === 3 ? 12 : 0)), t, d * 0.8, { gain: 0.09, dest: out, filter: { freq: 800 } });
    if (s % 4 === 0) this.osc('sine', 80, t, 0.14, { gain: 0.4, glide: 40, dest: out });
    if (s === 4 || s === 12) this.noise(t, 0.12, { gain: 0.13, freq: 1600, dest: out });
    if (s === 0 || s === 6 || s === 10) [0, 3, 7].forEach((iv) => this.osc('square', NOTE(r + 12 + iv), t, d * 1.5, { gain: 0.03, dest: out, filter: { freq: 2400 } }));
  } },
  results: { bpm: 84, step(i, t, d, out) {
    const s = i % 12, bar = Math.floor(i / 12) % 4;
    const r = [57, 52, 53, 52][bar];
    if (s === 0) this.osc('triangle', NOTE(r - 24), t, d * 10, { gain: 0.22, dest: out });
    if (s === 4 || s === 8) [3, 7].forEach((iv) => this.osc('triangle', NOTE(r - 12 + iv), t, d * 3, { gain: 0.06, dest: out }));
    const mel = [69, null, 72, 71, null, 69, 68, null, 64, null, null, null];
    if (mel[s]) this.wet(this.osc('sine', NOTE(mel[s] + (bar % 2 ? -5 : 0)), t, d * 2.5, { gain: 0.07, dest: out }).g);
  } },
  victory: { bpm: 120, once: 64, step(i, t, d, out) {
    const s = i % 16, bar = Math.floor(i / 16);
    const r = [60, 65, 67, 60][bar];
    if (s === 0) [0, 4, 7, 12].forEach((iv) => this.osc('sawtooth', NOTE(r + iv), t, d * 15, { gain: 0.04, dest: out, filter: { freq: 2400 }, attack: 0.05 }));
    if (s % 4 === 0) this.osc('sine', NOTE(r - 24), t, d * 3, { gain: 0.25, dest: out });
    if (s % 8 === 4) this.noise(t, 0.2, { gain: 0.12, freq: 1800, dest: out });
  } },
};
