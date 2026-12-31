// Banco de grabaciones: baja cada hoja cuando hace falta, busca la marca para saber cuánto la retrasó el MP3 y pone cada corte en su sitio y a su volumen.
import IDX from './muestras.json';
/** dónde suena algo: d metros y a radianes respecto a la mirada (0 delante, positivo a la izquierda); alc, hasta dónde se oye */
export interface Puesto { d?: number; a?: number; kg?: number; t?: number; alc?: number }
/** principio, duración y lo fuerte que suena (dB, medido al hornearlo) */
type Corte = [number, number, number]; interface Hoja { b: AudioBuffer; des: number }
const HOJAS = IDX.hojas as unknown as Record<string, Record<string, Corte[]>>, FONDOS = IDX.fondos as unknown as Record<string, Corte>;
const DONDE = new Map<string, [string, Corte[]]>(); for (const [h, ks] of Object.entries(HOJAS)) for (const [k, L] of Object.entries(ks)) DONDE.set(k, [h, L]);
export const MUESTRAS = [...DONDE.keys()], CORTES = DONDE, FONDO = FONDOS;
/** A cuántos dB sale cada grabación: lo propio, al oído; lo de los animales, a ocho metros. El tiro manda y lo demás se ordena por debajo */
export const NIV: Record<string, number> = {
  'tiro-escopeta': -12.5, 'tiro-rifle': -11.5, 'tiro-negra': -12, 'tiro-lejos': -10, arco: -20, ballesta: -17, lanzar: -24, vuelo: -23, zumba: -27, tensa: -30, encaja: -28, aljaba: -29, cartucho: -26, corredera: -22, cerrojo: -23, clic: -27, nuez: -26, virote: -28, baqueta: -29, tela: -32, cuchillo: -28,
  carne: -15, bala: -14, hueso: -14, madera: -17, piedra: -18, tierra: -20, chof: -18, caida: -20, golpe: -21, embiste: -11, rasga: -30, pasto: -23, camino: -21.5, labrado: -23, hojarasca: -21, cultivo: -22, barro: -23, agua: -21, ramita: -27, mata: -26,
  'pezuna-dura': -25, 'pezuna-blanda': -29, 'pezuna-agua': -25, zarpa: -31, tremor: -30, 'mata-grande': -23, grunido: -23, hoza: -30, bufa: -18, chillido: -17, mugido: -16, ladra: -15, latido: -16, gime: -26, alarma: -17, jilguero: -25, curruca: -27, 'zorzal-canta': -25, chochin: -27, canto: -26, pajarillo: -28, grajo: -16, 'ala-grande': -22, ala: -26, 'ala-chica': -33,
  perdiz: -17, berrea: -14, ronca: -14, cuac: -17, ansar: -16, aguila: -15, zorro: -16, aullido: -13, arrullo: -21, tortola: -23, codorniz: -19, zorzal: -28, relincho: -16, chuchea: -27, pinon: -25, titeo: -28, autillo: -20, chifle: -28, trueno: -16, racha: -25, rana: -24, lumbre: -28,
  hoja: -26, compra: -25, cobro: -23, limpio: -23, saber: -26, logro: -23, victoria: -21, rastro: -26, error: -26, fija: -30, campana: -24, 'campana-lejos': -6, cuerno: -21, silbido: -24, huella: -26, lento: -20, campanilla: -29, cascabel: -30
};
/** fondos, a todo lo que dan (media, no golpe) */
export const NIVF: Record<string, number> = { hojas: -30, dia: -31, noche: -32, grillos: -36, cigarras: -31, agua: -25, lluvia: -25 };
const R = Math.random, dB = (x: number) => Math.pow(10, x / 20);
/** cuántos dB pierde (o gana) algo por estar a d metros, con ocho como medida, y cómo se apaga al borde de su alcance */
export const lejania = (d: number, alc = 1e9) => { const q = Math.min(1, d / alc); return q >= 1 ? -99 : Math.min(4, -13 * Math.log10(Math.max(1, d) / 8)) + 20 * Math.log10(1 - q ** 5); };
interface Fondo { g: GainNode; p: StereoPannerNode; src: AudioBufferSourceNode; v: number; t0: number }
export interface Salidas { propio: AudioNode; mundo: AudioNode; amb: AudioNode; eco: AudioNode }
const VOCES = 32, TRES_D = 12, INAUDIBLE = -60;
export class Banco {
  private hs = new Map<string, Hoja | 'va' | 'no'>(); private ult = new Map<string, number>(); private fon = new Map<string, Fondo>(); private vivos: { g: GainNode; v: number; fin: number }[] = []; private tresD = 0; /** con altavoces basta el izquierda-derecha: la escucha en 3D está pensada para auriculares */ altavoces = false;
  constructor(private c: AudioContext, private s: Salidas) { }
  private async trae(n: string) {
    if (this.hs.has(n)) return; this.hs.set(n, 'va');
    try { const r = await fetch(`son/${n}.mp3`); if (!r.ok) throw 0; const b = await this.c.decodeAudioData(await r.arrayBuffer()); const x = b.getChannelData(0), lim = Math.min(x.length, Math.floor(b.sampleRate * .19)); let m = 0, k = 0; for (let i = 0; i < lim; i++) { const v = Math.abs(x[i]); if (v > m) { m = v; k = i; } } this.hs.set(n, { b, des: m > .15 ? k / b.sampleRate - .05 : 0 }); } catch { this.hs.set(n, 'no'); setTimeout(() => this.hs.delete(n), 8000); }
  }
  /** las hojas de uso continuo, una detrás de otra para no ahogar la carga */
  async calienta() { for (const h of ['avisos', 'pasos', 'armas', 'pisadas', 'impactos', 'manejo', 'fauna', 'voces', 'pajaros', 'tiempo']) if (HOJAS[h]) await this.trae(h); }
  hay(n: string) { const q = DONDE.get(n); if (!q) return false; const h = this.hs.get(q[0]); if (!h) { void this.trae(q[0]); return false; } return typeof h === 'object'; }
  /** suena un corte al azar sin repetir el anterior. v multiplica su volumen de tabla; devuelve lo que dura, o 0 si aún no ha llegado */
  toca(n: string, v: number, o: { p?: Puesto; pan?: number; t?: number; st?: number; eco?: number; i?: number } = {}): number {
    const q = DONDE.get(n); if (!q || !this.hay(n)) return 0; const h = this.hs.get(q[0]) as Hoja, c = this.c, L = q[1], p = o.p, d = p?.d ?? 0, fuera = p?.a !== undefined;
    const niv = (NIV[n] ?? -24) + 20 * Math.log10(Math.max(1e-4, v)) + (fuera ? lejania(d, p!.alc) : 0); if (niv < INAUDIBLE) return .1;
    let i = o.i ?? Math.floor(R() * L.length); if (o.i === undefined && L.length > 1 && i === this.ult.get(n)) i = (i + 1 + Math.floor(R() * (L.length - 1))) % L.length; this.ult.set(n, i); const [a, dur0, son] = L[i % L.length];
    const t0 = c.currentTime; this.vivos = this.vivos.filter(k => k.fin > t0); if (this.vivos.length >= VOCES) { let m = this.vivos[0]; for (const k of this.vivos) if (k.v < m.v) m = k; if (m.v > niv) return .1; m.g.gain.cancelScheduledValues(t0); m.g.gain.setTargetAtTime(0, t0, .015); m.fin = 0; }
    const s = c.createBufferSource(); s.buffer = h.b; const rate = Math.pow(2, ((o.st ?? 0) + (R() - .5) * (n.startsWith('tiro') ? .5 : h.b.duration && q[0] === 'avisos' ? 0 : 1)) / 12); s.playbackRate.value = rate; const dur = dur0 / rate, t = t0 + (o.t ?? 0) + (d > 30 ? d / 343 : 0);
    const g = c.createGain(); g.gain.value = dB(niv - son + (R() - .5) * 2); s.connect(g); let x: AudioNode = g;
    /* el aire se come primero los agudos */ if (d > 14) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = .2; l.frequency.value = Math.max(700, 5200 * Math.pow(100 / d, .6)); x.connect(l); x = l; }
    if (fuera && !this.altavoces && this.tresD < TRES_D && niv > -48) { this.tresD++; s.onended = () => { this.tresD--; }; const e = c.createPanner(); e.panningModel = 'HRTF'; e.distanceModel = 'linear'; e.rolloffFactor = 0; const r = Math.min(1, .25 + d / 4); e.positionX.value = -Math.sin(p!.a!) * r; e.positionY.value = 0; e.positionZ.value = -Math.cos(p!.a!) * r - .02; x.connect(e); x = e; }
    else if (fuera || o.pan) { const e = c.createStereoPanner(); e.pan.value = Math.max(-.85, Math.min(.85, fuera ? -Math.sin(p!.a!) * Math.min(1, d / 6) : o.pan!)); x.connect(e); x = e; }
    x.connect(fuera ? this.s.mundo : this.s.propio); const w = (o.eco ?? 0) + (fuera ? .04 + .5 * (1 - Math.exp(-d / 140)) : 0); if (w > .01) { const e = c.createGain(); e.gain.value = w; x.connect(e).connect(this.s.eco); }
    s.start(t, a + h.des, dur0 + .02); this.vivos.push({ g, v: niv, fin: t + dur }); return dur;
  }
  get voces() { return this.vivos.length; }
  /** fondo continuo en estéreo; v de 0 a 1 sobre su volumen de tabla */
  fondo(n: string, v: number, pan = 0) {
    const f0 = FONDOS[n]; if (!f0) return; let f = this.fon.get(n); const k = 'f-' + n, c = this.c, t = c.currentTime;
    if (!f) { if (v < .02) return; const h = this.hs.get(k); if (!h) { void this.trae(k); return; } if (typeof h !== 'object') return; const g = c.createGain(), p = c.createStereoPanner(), b = c.createBufferSource(); g.gain.value = 0; b.buffer = h.b; b.loop = true; b.loopStart = f0[0] + h.des; b.loopEnd = b.loopStart + f0[1]; b.connect(p).connect(g).connect(this.s.amb); b.start(0, b.loopStart + R() * f0[1] * .95); f = { g, p, src: b, v: 0, t0: 0 }; this.fon.set(n, f); }
    if (Math.abs(f.v - v) > .004 || (v === 0 && f.v)) { f.g.gain.setTargetAtTime(v < .02 ? 0 : v * dB((NIVF[n] ?? -32) - f0[2]), t, 1.1); f.v = v; } f.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, .4);
    if (v < .02) { if (!f.t0) f.t0 = t; else if (t - f.t0 > 9) { f.src.stop(); f.g.disconnect(); this.fon.delete(n); } } else f.t0 = 0;
  }
}
