// Renderizado de LUMA · Prisma: fondo con rayos de luz giratorios, zonas de color,
// haces refractados, cristales con estela y un prisma de vidrio con caras luminosas.
import { hexToRgb, rgbStr, rgba, mix, drawGlow, drawSpark, makeVignette } from './fx.js';

const TAU = Math.PI * 2;
const STEP = TAU / 3;

// Símbolo de cada color (accesibilidad para daltonismo): punto, anillo, barra
function glyph(ctx, idx, x, y, s, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = s * 0.45;
  if (idx === 0) { ctx.beginPath(); ctx.arc(0, 0, s * 0.55, 0, TAU); ctx.fill(); }
  else if (idx === 1) { ctx.beginPath(); ctx.arc(0, 0, s * 0.75, 0, TAU); ctx.stroke(); }
  else { ctx.fillRect(-s * 0.95, -s * 0.28, s * 1.9, s * 0.56); }
  ctx.restore();
}

export class Renderer {
  constructor(game) { this.g = game; this.pal = null; this.target = null; }

  setPalette(def, instant = false) {
    const conv = (d) => ({ bgTop: hexToRgb(d.bgTop), bgBot: hexToRgb(d.bgBot), n0: hexToRgb(d.neb[0]), n1: hexToRgb(d.neb[1]), acc: hexToRgb(d.accent),
      f0: hexToRgb(d.faces[0]), f1: hexToRgb(d.faces[1]), f2: hexToRgb(d.faces[2]) });
    this.target = conv(def);
    if (instant || !this.pal) this.pal = conv(def);
  }

  onResize() {
    const { VW, VH } = this.g;
    this.dust = Array.from({ length: 110 }, () => ({ a: Math.random() * TAU, r: 30 + Math.random() * Math.hypot(VW, VH) * 0.55, s: 0.5 + Math.random() * 1.5, w: (Math.random() - 0.5) * 0.08, ph: Math.random() * TAU }));
    this.vignette = makeVignette(VW, VH, 0.65);
  }

  faceRgb(i) { return this.pal[`f${i}`]; }

  drawBackground(ctx, dt, t) {
    const { VW, VH, cx, cy } = this.g;
    const k = Math.min(1, dt * 1.1);
    for (const key in this.pal) this.pal[key] = mix(this.pal[key], this.target[key], k);
    const P = this.pal;
    const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.hypot(VW, VH) * 0.6);
    bg.addColorStop(0, rgbStr(P.bgBot)); bg.addColorStop(1, rgbStr(P.bgTop));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, VH);

    ctx.globalCompositeOperation = 'lighter';
    // nebulosas
    for (const [bx, by, col, rr] of [[0.15, 0.18, P.n0, 0.9], [0.9, 0.82, P.n1, 1], [0.85, 0.1, P.acc, 0.5]]) {
      const x = bx * VW + Math.sin(t * 0.1 + by * 5) * 20, y = by * VH;
      const r = VW * rr;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rgbStr(col, 0.16)); gr.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // rayos de luz que giran lentamente alrededor del prisma
    const L = Math.hypot(VW, VH);
    for (let i = 0; i < 9; i++) {
      const a = t * 0.05 + i * (TAU / 9);
      const col = this.faceRgb(i % 3);
      ctx.fillStyle = rgbStr(col, 0.035);
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a - 0.06) * L, cy + Math.sin(a - 0.06) * L);
      ctx.lineTo(cx + Math.cos(a + 0.06) * L, cy + Math.sin(a + 0.06) * L);
      ctx.closePath(); ctx.fill();
    }
    // polvo estelar en espiral
    for (const d of this.dust) {
      const a = d.a + t * d.w;
      const x = cx + Math.cos(a) * d.r, y = cy + Math.sin(a) * d.r;
      if (x < -5 || x > VW + 5 || y < -5 || y > VH + 5) continue;
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + d.ph);
      ctx.fillStyle = `rgba(255,255,255,${0.2 + 0.5 * tw})`;
      ctx.fillRect(x, y, d.s, d.s);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Zonas: cuñas tenues que indican qué color mira hacia cada dirección
  drawZones(ctx, t) {
    const g = this.g, { cx, cy } = g;
    const L = Math.hypot(g.VW, g.VH);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const n = g.rotA - Math.PI / 2 + i * STEP;
      const col = this.faceRgb(i);
      const gr = ctx.createRadialGradient(cx, cy, g.R * 0.6, cx, cy, L * 0.55);
      gr.addColorStop(0, rgbStr(col, 0.16)); gr.addColorStop(0.35, rgbStr(col, 0.05)); gr.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, L, n - STEP / 2 + 0.03, n + STEP / 2 - 0.03); ctx.closePath(); ctx.fill();
      // bordes de zona (líneas de puntos)
      ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.setLineDash([3, 9]); ctx.lineWidth = 1;
      const b = n + STEP / 2;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(b) * g.R * 1.2, cy + Math.sin(b) * g.R * 1.2); ctx.lineTo(cx + Math.cos(b) * L, cy + Math.sin(b) * L); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  drawBeam(ctx, b) {
    const g = this.g, { cx, cy } = g;
    const k = b.life / b.max;
    const L = Math.hypot(g.VW, g.VH);
    const col = b.color;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const w = (b.w || 1) * 7 * k;
    for (const [lw, al] of [[w * 3, 0.15], [w, 0.7], [w * 0.3, 1]]) {
      ctx.strokeStyle = lw < w ? `rgba(255,255,255,${al * k})` : rgba(col, al * k);
      ctx.lineWidth = Math.max(0.5, lw); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(b.a) * g.R * 0.4, cy + Math.sin(b.a) * g.R * 0.4);
      ctx.lineTo(cx + Math.cos(b.a) * L, cy + Math.sin(b.a) * L); ctx.stroke();
    }
    // dispersión en arcoíris al salir
    for (let i = -1; i <= 1; i++) {
      ctx.strokeStyle = rgbStr(this.faceRgb(i + 1), 0.25 * k); ctx.lineWidth = 2;
      const a = b.a + i * 0.05;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(b.a) * g.R * 0.5, cy + Math.sin(b.a) * g.R * 0.5); ctx.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L); ctx.stroke();
    }
    ctx.restore();
  }

  drawShard(ctx, sh, pos, t) {
    const col = this.faceRgb(pos.color);
    const hex = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`;
    const dirIn = pos.a + Math.PI; // apunta hacia el centro
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // estela hacia fuera
    const tl = sh.kind === 'rush' && pos.u > 0.8 ? 90 : 40;
    const gr = ctx.createLinearGradient(pos.x, pos.y, pos.x + Math.cos(pos.a) * tl, pos.y + Math.sin(pos.a) * tl);
    gr.addColorStop(0, rgbStr(col, 0.6)); gr.addColorStop(1, rgbStr(col, 0));
    ctx.strokeStyle = gr; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(pos.x, pos.y); ctx.lineTo(pos.x + Math.cos(pos.a) * tl, pos.y + Math.sin(pos.a) * tl); ctx.stroke();
    const fl = pos.flicker ? 0.5 + 0.5 * Math.sin(t * 50) : 1;
    drawGlowRgb(ctx, col, pos.x, pos.y, 26, 0.6 * fl);
    if (sh.gold) drawGlow(ctx, '#ffd36b', pos.x, pos.y, 40, 0.8);
    ctx.globalCompositeOperation = 'source-over';
    // cuerpo del cristal (rombo alargado)
    ctx.translate(pos.x, pos.y); ctx.rotate(dirIn);
    const s = sh.gold ? 1.25 : 1;
    ctx.beginPath(); ctx.moveTo(15 * s, 0); ctx.lineTo(0, -8 * s); ctx.lineTo(-11 * s, 0); ctx.lineTo(0, 8 * s); ctx.closePath();
    const bg = ctx.createLinearGradient(-11, -8, 15, 8);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.45, hex); bg.addColorStop(1, rgbStr(mix(col, [0, 0, 0], 0.35)));
    ctx.globalAlpha = 0.65 + 0.35 * fl;
    ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = sh.gold ? '#ffe9a8' : 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(15 * s, 0); ctx.lineTo(-11 * s, 0); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
    glyph(ctx, pos.color, pos.x, pos.y, 3, 0);
    if (sh.gem) { ctx.fillStyle = '#7ff9ff'; ctx.beginPath(); ctx.arc(pos.x, pos.y - 14, 3, 0, TAU); ctx.fill(); }
  }

  drawPrism(ctx, t) {
    const g = this.g, { cx, cy, R } = g;
    const hurt = Math.max(0, g.hurt) * 2;
    const verts = [];
    for (let i = 0; i < 3; i++) {
      const n = g.rotA - Math.PI / 2 + i * STEP;
      verts.push([cx + Math.cos(n + STEP / 2) * R, cy + Math.sin(n + STEP / 2) * R]);
    }
    // halo
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlowRgb(ctx, this.pal.acc, cx, cy, R * 2.6, 0.35 + 0.08 * Math.sin(t * 2));
    ctx.globalCompositeOperation = 'source-over';
    // cuerpo de vidrio
    ctx.beginPath(); ctx.moveTo(...verts[0]); ctx.lineTo(...verts[1]); ctx.lineTo(...verts[2]); ctx.closePath();
    const gl = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    gl.addColorStop(0, 'rgba(255,255,255,0.28)'); gl.addColorStop(0.5, 'rgba(160,170,255,0.10)'); gl.addColorStop(1, 'rgba(255,255,255,0.20)');
    ctx.fillStyle = gl; ctx.fill();
    ctx.fillStyle = hurt > 0 ? `rgba(255,80,100,${0.35 * hurt})` : 'rgba(10,8,30,0.35)'; ctx.fill();
    // caras de color: cara i está entre el vértice i-1 y el i
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const a = verts[(i + 2) % 3], b = verts[i];
      const col = this.faceRgb(i);
      for (const [lw, al] of [[14, 0.22], [6, 0.9], [2, 1]]) {
        ctx.strokeStyle = lw === 2 ? 'rgba(255,255,255,0.9)' : rgbStr(col, al);
        ctx.lineWidth = lw; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    // reflejos internos
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const v = verts[i];
      ctx.beginPath(); ctx.moveTo(v[0], v[1]); ctx.lineTo(cx + (cx - v[0]) * 0.5, cy + (cy - v[1]) * 0.5); ctx.stroke();
    }
    // símbolos de las caras
    for (let i = 0; i < 3; i++) {
      const n = g.rotA - Math.PI / 2 + i * STEP;
      glyph(ctx, i, cx + Math.cos(n) * R * 0.32, cy + Math.sin(n) * R * 0.32, 3.2, n + Math.PI / 2);
    }
    // grietas según vidas perdidas
    const lost = 3 - g.lives;
    if (g.state === 'playing' && lost > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.3;
      const seeds = [[0.3, 1.9], [2.4, 4.2], [4.4, 0.9]];
      for (let c = 0; c < lost; c++) {
        let x = cx, y = cy;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let s = 0; s < 4; s++) {
          const a = seeds[c][0] + g.rotA + Math.sin(s * seeds[c][1]) * 0.6;
          x += Math.cos(a) * R * 0.18; y += Math.sin(a) * R * 0.18;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawCore(ctx, p, skin, t) { drawSpark(ctx, p, skin, t, 0.7); }

  drawLives(ctx, lives, max, t) {
    const g = this.g;
    const y = g.cy + g.R + 64;
    for (let i = 0; i < max; i++) {
      const x = g.cx + (i - (max - 1) / 2) * 22;
      ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 7, y + 5); ctx.lineTo(x - 7, y + 5); ctx.closePath();
      if (i < lives) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill(); }
      else { ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
  }

  // Ayuda visual en las primeras partidas: flechas de giro a cada lado
  drawTapHints(ctx, t) {
    const g = this.g;
    const a = 0.25 + 0.2 * Math.sin(t * 4);
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const x = g.cx + side * g.VW * 0.33, y = g.cy;
      ctx.beginPath(); ctx.arc(x, y, 22, side > 0 ? -2.4 : -0.7, side > 0 ? 0.6 : 2.3, side < 0); ctx.stroke();
      const ea = side > 0 ? 0.6 : 2.3;
      const ex = x + Math.cos(ea) * 22, ey = y + Math.sin(ea) * 22;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + side * -8, ey - 2); ctx.moveTo(ex, ey); ctx.lineTo(ex + 2, ey - side * 8 * -1 - 8); ctx.stroke();
    }
    ctx.restore();
  }

  drawVignette(ctx) { ctx.drawImage(this.vignette, 0, 0, this.g.VW, this.g.VH); }
}

function drawGlowRgb(ctx, c, x, y, r, a) {
  const hex = '#' + [c[0], c[1], c[2]].map((v) => Math.max(0, Math.min(255, Math.round(v / 16) * 16)).toString(16).padStart(2, '0').slice(0, 2)).join('');
  drawGlow(ctx, hex, x, y, r, a);
}
