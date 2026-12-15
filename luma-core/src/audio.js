// Motor de audio 100% sintetizado (sin archivos, sin licencias):
//  - Efectos de sonido generados con WebAudio.
//  - Música ambiental generativa e infinita que cambia de tonalidad según el sector.
//  - Las capturas tocan notas de una escala pentatónica: el jugador "compone" una melodía al jugar.

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.sfxOn = true;
    this.musicOn = true;
    this.root = 57; // La3
    this._musicTimer = null;
    this._nextBar = 0;
    this._bar = 0;
    this._ducked = false;
  }

  // Debe llamarse tras un gesto del usuario (política de autoplay).
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
      this.comp = c.createDynamicsCompressor(); this.comp.connect(this.master);
      this.sfx = c.createGain(); this.sfx.gain.value = this.sfxOn ? 0.55 : 0; this.sfx.connect(this.comp);
      this.music = c.createGain(); this.music.gain.value = this.musicOn ? 0.22 : 0; this.music.connect(this.comp);
      // Reverb por convolución con impulso generado
      this.verb = c.createConvolver(); this.verb.buffer = this._impulse(3.2, 2.4);
      this.verbGain = c.createGain(); this.verbGain.gain.value = 0.55;
      this.verb.connect(this.verbGain); this.verbGain.connect(this.comp);
      // Eco suave
      this.delay = c.createDelay(1.5); this.delay.delayTime.value = 0.375;
      this.fb = c.createGain(); this.fb.gain.value = 0.32;
      this.delay.connect(this.fb); this.fb.connect(this.delay); this.delay.connect(this.music);
      // La música lleva su propio envío a la reverb DESPUÉS de su volumen (así se silencia del todo)
      this.musicSend = c.createGain(); this.musicSend.gain.value = 0.7; this.music.connect(this.musicSend); this.musicSend.connect(this.verb);
      this.noiseBuf = this._noise(1.5);
      if (this._wantMusic) this.startMusic();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  _impulse(seconds, decay) {
    const c = this.ctx, len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
  _noise(seconds) {
    const c = this.ctx, len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  setSfx(on) { this.sfxOn = on; if (this.sfx) this.sfx.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.05); }
  setMusic(on) {
    this.musicOn = on;
    if (this.music) this.music.gain.setTargetAtTime(on && !this._ducked ? 0.22 : 0, this.ctx.currentTime, 0.3);
  }
  // Silencia todo (p. ej. mientras se muestra un anuncio).
  duck(on) {
    this._ducked = on;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(on ? 0 : 0.9, this.ctx.currentTime, 0.08);
  }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  resume() { if (this.ctx && this.ctx.state === 'suspended' && !this._ducked) this.ctx.resume().catch(() => {}); }

  // ---------- Primitivas ----------
  _tone({ freq = 440, type = 'sine', dur = 0.2, vol = 0.3, attack = 0.005, slideTo = 0, when = 0, dest, send = 0.2, detune = 0 }) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx);
    if (send) { const s = c.createGain(); s.gain.value = send; g.connect(s); s.connect(this.verb); }
    o.start(t); o.stop(t + dur + 0.05);
  }
  _noiseHit({ dur = 0.3, vol = 0.3, freq = 1200, q = 1, type = 'bandpass', slideTo = 0, when = 0, send = 0.2 }) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfx);
    if (send) { const s = c.createGain(); s.gain.value = send; g.connect(s); s.connect(this.verb); }
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }
  _bell(midi, vol = 0.22, when = 0, dest) {
    const f = mtof(midi);
    this._tone({ freq: f, type: 'sine', dur: 1.4, vol, when, dest, send: 0.5 });
    this._tone({ freq: f * 2.01, type: 'sine', dur: 0.6, vol: vol * 0.35, when, dest, send: 0.5 });
    this._tone({ freq: f * 3.98, type: 'triangle', dur: 0.25, vol: vol * 0.12, when, dest, send: 0.4 });
  }

  // ---------- Efectos del juego ----------
  click() { this._tone({ freq: 880, type: 'triangle', dur: 0.07, vol: 0.12, slideTo: 1300, send: 0.05 }); }
  launch() {
    this._noiseHit({ dur: 0.22, vol: 0.18, freq: 600, slideTo: 3200, q: 0.8 });
    this._tone({ freq: 300, type: 'sine', dur: 0.15, vol: 0.1, slideTo: 620, send: 0.1 });
  }
  // step = número de captura en la partida -> recorre la escala pentatónica
  capture(step, perfect = false) {
    const idx = step % PENTA.length;
    const midi = this.root + 12 + PENTA[idx];
    this._bell(midi, perfect ? 0.26 : 0.2);
    if (perfect) {
      this._bell(midi + 7, 0.12, 0.06);
      this._bell(midi + 12, 0.1, 0.12);
      this._noiseHit({ dur: 0.5, vol: 0.05, freq: 6000, type: 'highpass', send: 0.6 });
    }
  }
  softCapture() { this._bell(this.root + 12, 0.1); }
  gem() {
    this._tone({ freq: 1568, type: 'square', dur: 0.06, vol: 0.05, send: 0.3 });
    this._tone({ freq: 2093, type: 'sine', dur: 0.18, vol: 0.12, when: 0.05, send: 0.4 });
  }
  near() { this._tone({ freq: 500, type: 'sawtooth', dur: 0.25, vol: 0.05, slideTo: 1500, send: 0.4 }); }
  die() {
    this._noiseHit({ dur: 0.9, vol: 0.45, freq: 900, slideTo: 80, type: 'lowpass', q: 2, send: 0.5 });
    this._tone({ freq: 220, type: 'sawtooth', dur: 0.8, vol: 0.12, slideTo: 40, send: 0.3 });
    this._tone({ freq: 110, type: 'sine', dur: 0.9, vol: 0.3, slideTo: 30 });
  }
  implode() { this._tone({ freq: 160, type: 'sine', dur: 0.6, vol: 0.25, slideTo: 40, send: 0.4 }); this._noiseHit({ dur: 0.5, vol: 0.15, freq: 400, slideTo: 60, type: 'lowpass' }); }
  sector() {
    const r = this.root + 12;
    [0, 4, 7, 11, 14].forEach((n, i) => this._bell(r + n, 0.14, i * 0.09));
    this._noiseHit({ dur: 1.6, vol: 0.08, freq: 300, slideTo: 5000, q: 0.6, send: 0.8 });
  }
  coin() { [0, 7, 12].forEach((n, i) => this._tone({ freq: mtof(this.root + 24 + n), type: 'triangle', dur: 0.2, vol: 0.1, when: i * 0.06, send: 0.3 })); }
  revive() { [0, 5, 9, 12, 17].forEach((n, i) => this._bell(this.root + 12 + n, 0.12, i * 0.07)); }
  record() { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this._bell(this.root + 12 + n, 0.13, i * 0.08)); }

  // ---------- Música generativa ----------
  setKey(semitone) { const s = ((semitone % 12) + 12) % 12; this.root = 57 + (s > 6 ? s - 12 : s); }

  startMusic() {
    this._wantMusic = true;
    if (!this.ctx || this._musicTimer) return;
    this._nextBar = this.ctx.currentTime + 0.1;
    this._musicTimer = setInterval(() => this._schedule(), 200);
  }
  stopMusic() { this._wantMusic = false; clearInterval(this._musicTimer); this._musicTimer = null; }

  _schedule() {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const BAR = 4.8;
    while (this._nextBar < c.currentTime + 1.0) {
      this._playBar(this._nextBar, BAR, this._bar++);
      this._nextBar += BAR;
    }
  }

  _playBar(t, len, n) {
    // Progresión I - vi - IV - V con séptimas (sonido "espacial")
    const prog = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7]];
    const chord = prog[n % 4];
    const c = this.ctx;
    const base = this.root - 12;
    const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 700; filt.Q.value = 0.7;
    const lfo = c.createOscillator(), lfoG = c.createGain(); lfo.frequency.value = 0.15; lfoG.gain.value = 350;
    lfo.connect(lfoG); lfoG.connect(filt.frequency); lfo.start(t); lfo.stop(t + len + 2);
    const padGain = c.createGain(); padGain.gain.value = 0.5;
    filt.connect(padGain); padGain.connect(this.music);
    chord.forEach((iv) => {
      [-7, 7].forEach((det) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sawtooth'; o.frequency.value = mtof(base + 12 + iv); o.detune.value = det;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 1.6);
        g.gain.setValueAtTime(0.05, t + len - 0.6);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len + 1.6);
        o.connect(g); g.connect(filt); o.start(t); o.stop(t + len + 1.7);
      });
    });
    // Bajo
    const b = c.createOscillator(), bg = c.createGain();
    b.type = 'sine'; b.frequency.value = mtof(base + chord[0] - 12 + 12);
    bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(0.16, t + 0.8);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.5);
    b.connect(bg); bg.connect(this.music); b.start(t); b.stop(t + len + 0.6);
    // Destellos melódicos aleatorios (pentatónica)
    const notes = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < notes; i++) {
      const when = t - c.currentTime + Math.random() * len;
      const m = this.root + 12 + PENTA[Math.floor(Math.random() * 8)];
      this._tone({ freq: mtof(m), type: 'sine', dur: 1.8, vol: 0.05, when: Math.max(0, when), dest: this.music, send: 0 });
      this._echo(m, Math.max(0, when));
    }
  }
  _echo(m, when) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = mtof(m + 12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.02, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g); g.connect(this.delay); o.start(t); o.stop(t + 0.6);
  }
}
