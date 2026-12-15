// Música generativa propia de cada corredor (sintetizada, sin archivos):
//  - cumbre: aventura de montaña (cuerdas, flauta, campanas y timbales que entran con la velocidad)
//  - selva: tropical (marimba en ostinato, kalimba, bajo, shaker y congas, pájaros)
//  - duna: desierto (dron, laúd punteado tipo oud, flauta ney, darbuka con ritmo maqsum, crótalos)
// Melodías con motivos que se repiten y varían (A A' B A'') para que suene compuesta, no aleatoria.
// La intensidad (0..1) la marca el motor: en el menú solo suena la base; corriendo entra la percusión.

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const STYLES = {
  cumbre: {
    bpm: 96, scale: [0, 2, 3, 5, 7, 9, 10], // dórico
    prog: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-2, 2, 5]],         // i - VII - VI - VII
    rootShift: 0,
    lead: 'flute', leadOct: 12, rhythm: [[0, 3], [4, 2], [6, 2], [8, 4], [12, 4]],
    pad: 'strings', arp: 'bell', drums: 'taiko', bass: 'deep',
  },
  selva: {
    bpm: 112, scale: [0, 2, 4, 7, 9], // pentatónica mayor
    prog: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]],        // I - V - vi - IV
    rootShift: 3,
    lead: 'kalimba', leadOct: 24, rhythm: [[0, 1], [2, 1], [3, 1], [6, 2], [8, 1], [10, 1], [11, 1], [14, 2]],
    pad: 'soft', arp: 'marimba', drums: 'jungle', bass: 'pluck',
  },
  duna: {
    bpm: 92, scale: [0, 1, 4, 5, 7, 8, 10], // frigio dominante (hiyaz)
    prog: [[0, 4, 7], [0, 4, 7], [1, 5, 8], [0, 4, 7]],
    rootShift: -7,
    lead: 'oud', leadOct: 12, rhythm: [[0, 1], [1, 1], [2, 2], [4, 1], [5, 1], [6, 2], [8, 3], [11, 1], [12, 4]],
    pad: 'drone', arp: 'ney', drums: 'maqsum', bass: 'drone',
  },
};

export function installMusic(audio, id) {
  const S = STYLES[id];
  if (!S || audio._runMusic) return;
  const M = new RunMusic(audio, S);
  audio._runMusic = M;
  audio.intensity = 0.2;
  audio._schedule = function () {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const BAR = 240 / S.bpm;
    if (this._nextBar < c.currentTime) this._nextBar = c.currentTime + 0.05;
    while (this._nextBar < c.currentTime + 1.0) { M.bar(this._nextBar, BAR, this._bar++); this._nextBar += BAR; }
  };
  return M;
}

class RunMusic {
  constructor(audio, S) { this.a = audio; this.S = S; this.ks = new Map(); this.motif = null; this.motifB = null; this.lvl = 0.2; }

  get c() { return this.a.ctx; }
  get out() { return this.a.music; }
  _g(v, dest) { const g = this.c.createGain(); g.gain.value = v; g.connect(dest || this.out); return g; }
  _verb(node, amt) { if (!amt) return; const s = this.c.createGain(); s.gain.value = amt; node.connect(s); s.connect(this.a.verb); }

  // Escala: grado (puede ser negativo o > 7) -> semitonos
  deg(d) { const sc = this.S.scale, n = sc.length; const o = Math.floor(d / n); return sc[((d % n) + n) % n] + 12 * o; }

  // Motivo de 1 compás: lista de [paso16, duración16, grado]
  _makeMotif() {
    let d = pick([0, 2, 4]);
    return this.S.rhythm.map(([s, l]) => { d += pick([-2, -1, -1, 1, 1, 2, 0, 3]); d = Math.max(-2, Math.min(9, d)); return [s, l, d]; });
  }
  _vary(m) { return m.map(([s, l, d], i) => [s, l, i === m.length - 1 ? pick([0, 2, 4, 7]) : d + (Math.random() < 0.3 ? pick([-1, 1]) : 0)]); }

  bar(t, len, n) {
    const S = this.S, a = this.a;
    const target = a.intensity ?? 0.3;
    this.lvl += (target - this.lvl) * 0.5;
    const L = this.lvl;
    const root = a.root + S.rootShift;
    const chord = S.prog[n % S.prog.length];
    const s16 = len / 16;
    // Motivos: se renuevan cada 8 compases
    if (!this.motif || n % 8 === 0) { this.motif = this._makeMotif(); this.motifB = this._makeMotif(); }
    const sec = Math.floor(n / 2) % 4; // A A' B A''
    const mot = sec === 2 ? this.motifB : sec === 0 ? this.motif : this._vary(this.motif);
    this._pad(t, len, root, chord, L, n === 0);
    this._bass(t, len, root, chord, L, s16);
    this._arp(t, len, root, chord, L, s16, n);
    // La melodía descansa algún compás para respirar
    if (n % 8 !== 7 && (L > 0.25 || n % 2 === 0)) this._melody(t, root, mot, s16, L);
    if (L > 0.3) this._drums(t, s16, L, n);
  }

  // ---------- Capas ----------
  _pad(t, len, root, chord, L, fast = false) {
    const c = this.c, kind = this.S.pad;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = kind === 'strings' ? 1300 : kind === 'drone' ? 900 : 700; f.Q.value = 0.6;
    const g = this._g(kind === 'soft' ? 0.35 : 0.5); f.connect(g); this._verb(g, 0.5);
    const notes = kind === 'drone' ? [0, 7, 12] : chord.map((x) => x + 12);
    for (const iv of notes) for (const det of kind === 'strings' ? [-9, 0, 9] : [-6, 6]) {
      const o = c.createOscillator(), e = c.createGain();
      o.type = kind === 'soft' ? 'triangle' : 'sawtooth';
      o.frequency.value = mtof(root - 12 + iv); o.detune.value = det;
      const v = kind === 'drone' ? 0.03 : 0.028;
      e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(v, t + (fast ? 0.12 : kind === 'drone' ? 0.4 : 1.1));
      e.gain.setValueAtTime(v, t + len - 0.3); e.gain.exponentialRampToValueAtTime(0.0001, t + len + 1.2);
      o.connect(e); e.connect(f); o.start(t); o.stop(t + len + 1.3);
    }
  }

  _bass(t, len, root, chord, L, s16) {
    const kind = this.S.bass, b = root - 24 + chord[0];
    if (kind === 'deep') { this._osc(mtof(b), 'sine', t, len * 0.95, 0.15, 0.3, 0); if (L > 0.5) this._osc(mtof(b), 'sine', t + s16 * 10, s16 * 6, 0.1, 0.02, 0); }
    else if (kind === 'pluck') { for (const st of [0, 3, 6, 8, 11, 14]) this._osc(mtof(b + (st === 8 ? 7 : st === 14 ? 12 : 0)), 'triangle', t + st * s16, s16 * 2.2, 0.14, 0.008, 0); }
    else { this._osc(mtof(b), 'sawtooth', t, len, 0.035, 0.3, 0, 500); this._osc(mtof(b), 'sine', t, len, 0.12, 0.3, 0); }
  }

  _arp(t, len, root, chord, L, s16, n) {
    const kind = this.S.arp;
    if (kind === 'marimba') {
      const pat = [0, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 3, 2, 1, 0, 1];
      pat.forEach((k, i) => { if (i % 2 && Math.random() < 0.25) return; const iv = k === 3 ? chord[0] + 12 : chord[k]; this._marimba(mtof(root + 12 + iv), t + i * s16, 0.07 + (i % 4 === 0 ? 0.03 : 0)); });
    } else if (kind === 'bell') {
      if (L < 0.2 && n % 2) return;
      [0, 1, 2, 1].forEach((k, i) => this._bellN(mtof(root + 24 + chord[k]), t + i * s16 * 4 + s16 * 2, 0.035));
    } else if (kind === 'ney') {
      // frase larga y aireada cada 4 compases
      if (n % 4 === 1) this._ney(mtof(root + 12 + this.deg(pick([4, 5, 7]))), t + s16 * 2, len * 0.9, 0.05);
      if (Math.random() < 0.5) this._zill(t + s16 * pick([4, 12]));
    }
  }

  _melody(t, root, mot, s16, L) {
    const kind = this.S.lead, base = root + this.S.leadOct;
    for (const [st, l, d] of mot) {
      const f = mtof(base + this.deg(d)), w = t + st * s16;
      if (kind === 'flute') this._flute(f, w, l * s16 * 1.05, 0.06);
      else if (kind === 'kalimba') this._kalimba(f, w, 0.09);
      else if (kind === 'oud') {
        this._pluck(base + this.deg(d), w, 0.13);
        if (l >= 2 && Math.random() < 0.6) this._pluck(base + this.deg(d), w + s16, 0.07); // trémolo típico del oud
        if (Math.random() < 0.2) this._pluck(base + this.deg(d + 1), w - s16 * 0.5, 0.05);   // adorno
      }
    }
  }

  _drums(t, s16, L, n) {
    const kind = this.S.drums, v = Math.min(1, (L - 0.3) / 0.5);
    if (kind === 'taiko') {
      [0, 6, 8, 11].forEach((s, i) => this._tom(t + s * s16, i === 0 ? 70 : 95, 0.32 * v * (i === 0 ? 1 : 0.6)));
      if (L > 0.6) [4, 12].forEach((s) => this._snare(t + s * s16, 0.1 * v));
      if (L > 0.75) for (let i = 0; i < 16; i += 2) this._hat(t + i * s16, 0.03 * v);
      if (n % 8 === 7) for (let i = 12; i < 16; i++) this._tom(t + i * s16, 120 - i * 3, 0.2 * v);
    } else if (kind === 'jungle') {
      this._kick(t, 0.3 * v); this._kick(t + 8 * s16, 0.25 * v);
      for (let i = 0; i < 16; i++) this._shaker(t + i * s16 + (i % 2 ? s16 * 0.12 : 0), (i % 4 === 2 ? 0.05 : 0.025) * v);
      [3, 6, 10, 14].forEach((s, i) => this._tom(t + s * s16, i % 2 ? 210 : 170, 0.14 * v, 0.18));
      if (L > 0.65) [4, 12].forEach((s) => this._clap(t + s * s16, 0.07 * v));
      if (Math.random() < 0.3) this._bird(t + Math.random() * 16 * s16);
    } else {
      // maqsum: D T . T D . T . | D T . T D . T .
      const D = [0, 6, 8, 14], T = [2, 4, 10, 12];
      D.forEach((s) => this._doum(t + s * s16, 0.3 * v));
      T.forEach((s) => this._tek(t + s * s16, 0.09 * v));
      if (L > 0.6) [1, 5, 9, 13, 15].forEach((s) => this._tek(t + s * s16, 0.035 * v));
      if (L > 0.75) for (let i = 0; i < 16; i += 2) this._hat(t + i * s16, 0.02 * v);
    }
  }

  // ---------- Instrumentos ----------
  _osc(freq, type, t, dur, vol, att = 0.01, send = 0.2, lp = 0) {
    const c = this.c, o = c.createOscillator(), e = c.createGain();
    o.type = type; o.frequency.value = freq;
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + att); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let n = o; if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); n = f; }
    n.connect(e); e.connect(this.out); this._verb(e, send);
    o.start(t); o.stop(t + dur + 0.05);
  }
  _flute(f, t, dur, vol) {
    const c = this.c, o = c.createOscillator(), e = c.createGain(), vib = c.createOscillator(), vg = c.createGain();
    o.type = 'sine'; o.frequency.value = f; vib.frequency.value = 5.2; vg.gain.value = f * 0.006;
    vib.connect(vg); vg.connect(o.frequency);
    const d = Math.max(0.25, dur);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + 0.07); e.gain.setValueAtTime(vol * 0.85, t + d * 0.7); e.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25);
    o.connect(e); e.connect(this.out); this._verb(e, 0.55);
    const o2 = c.createOscillator(), e2 = c.createGain(); o2.type = 'triangle'; o2.frequency.value = f * 2; e2.gain.value = 0.12; o2.connect(e2); e2.connect(e);
    o.start(t); o2.start(t); vib.start(t + 0.12); o.stop(t + d + 0.3); o2.stop(t + d + 0.3); vib.stop(t + d + 0.3);
    this._breath(t, 0.12, vol * 0.5, f * 2);
  }
  _ney(f, t, dur, vol) {
    const c = this.c, o = c.createOscillator(), e = c.createGain(), vib = c.createOscillator(), vg = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.25);
    vib.frequency.value = 4.5; vg.gain.value = f * 0.01; vib.connect(vg); vg.connect(o.frequency);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + 0.35); e.gain.setValueAtTime(vol, t + dur * 0.7); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(e); e.connect(this.out); this._verb(e, 0.7);
    o.start(t); vib.start(t + 0.3); o.stop(t + dur + 0.1); vib.stop(t + dur + 0.1);
    this._breath(t, dur * 0.8, vol * 0.6, f * 1.5);
  }
  _breath(t, dur, vol, freq) {
    const c = this.c, src = c.createBufferSource(); src.buffer = this.a.noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 2.5;
    const e = c.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + 0.04); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(e); e.connect(this.out); src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  _marimba(f, t, vol) {
    this._osc(f, 'sine', t, 0.45, vol, 0.004, 0.25);
    this._osc(f * 3.93, 'sine', t, 0.08, vol * 0.35, 0.002, 0.1);
    this._osc(f * 9.4, 'sine', t, 0.03, vol * 0.1, 0.001, 0);
  }
  _kalimba(f, t, vol) {
    this._osc(f, 'sine', t, 1.1, vol, 0.003, 0.4);
    this._osc(f * 5.4, 'sine', t, 0.12, vol * 0.25, 0.001, 0.2);
    this._osc(f * 2.01, 'triangle', t, 0.3, vol * 0.15, 0.002, 0.2);
  }
  _bellN(f, t, vol) { this._osc(f, 'sine', t, 1.6, vol, 0.004, 0.6); this._osc(f * 2.76, 'sine', t, 0.5, vol * 0.3, 0.002, 0.5); }
  // Cuerda punteada (Karplus-Strong), cacheada por nota
  _pluck(midi, t, vol) {
    const c = this.c; let buf = this.ks.get(midi);
    if (!buf) {
      const sr = c.sampleRate, f = mtof(midi), N = Math.max(2, Math.round(sr / f)), len = Math.floor(sr * 1.3);
      buf = c.createBuffer(1, len, sr); const d = buf.getChannelData(0);
      for (let i = 0; i < N; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / N * Math.PI));
      const damp = 0.996 - Math.min(0.01, f / 80000);
      for (let i = N; i < len; i++) d[i] = damp * 0.5 * (d[i - N] + d[i - N + 1]);
      this.ks.set(midi, buf);
    }
    const src = c.createBufferSource(); src.buffer = buf;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = 1.2;
    const pk = c.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 900; pk.gain.value = 5; pk.Q.value = 1.5; // cuerpo del oud
    const e = c.createGain(); e.gain.setValueAtTime(vol, t); e.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
    src.connect(lp); lp.connect(pk); pk.connect(e); e.connect(this.out); this._verb(e, 0.35);
    src.start(t); src.stop(t + 1.3);
  }
  _noise(t, dur, vol, type, freq, q = 1, send = 0.1) {
    const c = this.c, src = c.createBufferSource(); src.buffer = this.a.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const e = c.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + 0.003); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(e); e.connect(this.out); this._verb(e, send);
    src.start(t, Math.random() * 0.8); src.stop(t + dur + 0.05);
  }
  _pitchDrop(t, f0, f1, dur, vol, send = 0.15) {
    const c = this.c, o = c.createOscillator(), e = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e); e.connect(this.out); this._verb(e, send); o.start(t); o.stop(t + dur + 0.05);
  }
  _kick(t, v) { this._pitchDrop(t, 130, 45, 0.35, v, 0.05); }
  _tom(t, f, v, dur = 0.5) { this._pitchDrop(t, f * 1.5, f, dur, v, 0.35); this._noise(t, 0.06, v * 0.25, 'lowpass', 800); }
  _snare(t, v) { this._noise(t, 0.18, v, 'bandpass', 1800, 0.8, 0.3); this._pitchDrop(t, 240, 180, 0.1, v * 0.5); }
  _clap(t, v) { for (let i = 0; i < 3; i++) this._noise(t + i * 0.011, 0.09, v, 'bandpass', 1400, 1.2, 0.3); }
  _hat(t, v) { this._noise(t, 0.04, v, 'highpass', 8000, 0.7, 0.05); }
  _shaker(t, v) { this._noise(t, 0.06, v, 'highpass', 6000, 0.8, 0.05); }
  _doum(t, v) { this._pitchDrop(t, 110, 62, 0.45, v, 0.2); this._noise(t, 0.05, v * 0.3, 'lowpass', 500); }
  _tek(t, v) { this._noise(t, 0.05, v, 'bandpass', 3200, 2.5, 0.2); this._pitchDrop(t, 900, 700, 0.04, v * 0.3, 0.1); }
  _zill(t) { this._osc(2630, 'sine', t, 1.2, 0.02, 0.002, 0.6); this._osc(3710, 'sine', t, 0.8, 0.012, 0.002, 0.6); }
  _bird(t) {
    const c = this.c, o = c.createOscillator(), e = c.createGain();
    const f = 2200 + Math.random() * 1500;
    o.type = 'sine'; o.frequency.setValueAtTime(f, t);
    for (let i = 0; i < 3; i++) { o.frequency.exponentialRampToValueAtTime(f * 1.4, t + i * 0.09 + 0.04); o.frequency.exponentialRampToValueAtTime(f, t + i * 0.09 + 0.08); }
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(0.015, t + 0.02); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(e); e.connect(this.out); this._verb(e, 0.6); o.start(t); o.stop(t + 0.35);
  }
}
