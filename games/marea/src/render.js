// Renderizado de LUMA · Marea: cielo estrellado con luna, mar de luz con rayos y plancton,
// fondo de coral, aros luminosos, criaturas y tormentas. Canvas 2D con brillo aditivo.
import { hexToRgb, rgbStr, rgba, mix, drawGlow, drawGem, drawSpark, makeVignette } from './fx.js';

const TAU = Math.PI * 2;

export class Renderer {
  constructor(game) { this.g = game; this.pal = null; this.target = null; }

  setPalette(def, instant = false) {
    const conv = (d) => ({
      skyTop: hexToRgb(d.skyTop), skyBot: hexToRgb(d.skyBot), seaTop: hexToRgb(d.seaTop), seaBot: hexToRgb(d.seaBot),
      acc: hexToRgb(d.accent), glow: hexToRgb(d.glow), coral: hexToRgb(d.coral),
    });
    this.target = conv(def);
    if (instant || !this.pal) this.pal = conv(def);
  }

  onResize() {
    const { VW, VH } = this.g;
    this.stars = Array.from({ length: 90 }, () => ({ x: Math.random() * VW * 2, y: Math.random() * VH * 0.6, s: 0.5 + Math.random() * 1.4, ph: Math.random() * TAU }));
    this.plankton = Array.from({ length: 70 }, () => ({ x: Math.random() * VW, y: Math.random() * 520, s: 0.6 + Math.random() * 1.8, f: 0.3 + Math.random() * 0.6, ph: Math.random() * TAU }));
    this.vignette = makeVignette(VW, VH, 0.55);
  }

  // ------------------------------------------------------------ cielo (coordenadas de pantalla)
  drawSky(ctx, dt, camX, camY, t) {
    const { VW, VH } = this.g;
    const k = Math.min(1, dt * 1.1);
    for (const key in this.pal) this.pal[key] = mix(this.pal[key], this.target[key], k);
    const P = this.pal;
    const sy = -camY; // superficie en pantalla
    const sky = ctx.createLinearGradient(0, Math.min(0, sy - VH), 0, Math.max(1, sy));
    sky.addColorStop(0, rgbStr(P.skyTop)); sky.addColorStop(1, rgbStr(P.skyBot));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);

    ctx.globalCompositeOperation = 'lighter';
    // aurora suave
    for (let i = 0; i < 3; i++) {
      const x = ((i * 0.37 + 0.2) * VW * 1.6 - camX * 0.03) % (VW * 1.6);
      const y = sy - 330 + Math.sin(t * 0.2 + i) * 20;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, VW * 0.7);
      gr.addColorStop(0, rgbStr(i === 1 ? P.coral : P.glow, 0.12)); gr.addColorStop(1, rgbStr(P.glow, 0));
      ctx.fillStyle = gr; ctx.fillRect(x - VW, y - VW, VW * 2, VW * 2);
    }
    // estrellas con paralaje
    for (const s of this.stars) {
      let x = (s.x - camX * 0.04) % (VW * 2); if (x < 0) x += VW * 2;
      if (x > VW) continue;
      const y = sy - 40 - s.y;
      if (y < -4 || y > sy - 20) continue;
      const tw = 0.5 + 0.5 * Math.sin(t * 1.5 + s.ph);
      ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.55 * tw})`;
      ctx.fillRect(x, y, s.s, s.s);
    }
    // luna
    const mx = VW * 0.8, my = sy - 125;
    drawGlow(ctx, '#cfe9ff', mx, my, 120, 0.35);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(240,248,255,0.92)';
    ctx.beginPath(); ctx.arc(mx, my, 26, 0, TAU); ctx.fill();
    ctx.fillStyle = rgbStr(P.skyBot, 0.9);
    ctx.beginPath(); ctx.arc(mx + 11, my - 6, 23, 0, TAU); ctx.fill();
    this.moonX = mx;
  }

  // ------------------------------------------------------------ mar (coordenadas de mundo)
  drawSea(ctx, w, camX, camY, t) {
    const { VW, VH } = this.g;
    const P = this.pal;
    const x0 = camX - 20, x1 = camX + VW + 20, bottom = camY + VH + 20;
    ctx.beginPath();
    ctx.moveTo(x0, bottom);
    for (let x = x0; x <= x1; x += 8) ctx.lineTo(x, w.surfY(x, t));
    ctx.lineTo(x1, bottom); ctx.closePath();
    const sea = ctx.createLinearGradient(0, 0, 0, 520);
    sea.addColorStop(0, rgbStr(P.seaTop, 0.96)); sea.addColorStop(1, rgbStr(P.seaBot, 1));
    ctx.fillStyle = sea; ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    // rayos de luz desde la superficie
    const span = 260;
    const start = Math.floor((camX * 0.7) / span) - 1;
    for (let i = start; i < start + VW / span + 3; i++) {
      const bx = i * span / 0.7 + ((i * 97) % 120) + camX * 0.3;
      const sway = Math.sin(t * 0.6 + i) * 30;
      const wTop = 26 + ((i * 53) % 30);
      const gr = ctx.createLinearGradient(0, 0, 0, 420);
      gr.addColorStop(0, rgbStr(P.glow, 0.13)); gr.addColorStop(1, rgbStr(P.glow, 0));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(bx - wTop, 0); ctx.lineTo(bx + wTop, 0); ctx.lineTo(bx + wTop * 2.6 + sway + 120, 420); ctx.lineTo(bx - wTop + sway + 60, 420);
      ctx.closePath(); ctx.fill();
    }
    // reflejo de la luna
    const mwx = camX + (this.moonX || VW * 0.74);
    for (let i = 0; i < 9; i++) {
      const yy = 6 + i * 9;
      const ww = (28 - i * 2.4) * (0.7 + 0.3 * Math.sin(t * 3 + i * 1.7));
      ctx.fillStyle = `rgba(220,240,255,${0.22 - i * 0.02})`;
      ctx.fillRect(mwx - ww + Math.sin(t * 2 + i) * 4, w.surfY(mwx, t) + yy, ww * 2, 1.6);
    }
    // plancton con paralaje
    for (const p of this.plankton) {
      let sx = (p.x - camX * p.f) % VW; if (sx < 0) sx += VW;
      const x = camX + sx, y = 30 + p.y + Math.sin(t * 0.8 + p.ph) * 6;
      drawGlow(ctx, '#bff6ff', x, y, p.s * 4, 0.25 + 0.2 * Math.sin(t * 2 + p.ph));
    }
    ctx.restore();
  }

  drawFloor(ctx, w, camX, camY, t) {
    const { VW, VH } = this.g;
    const P = this.pal;
    const x0 = camX - 20, x1 = camX + VW + 20, bottom = camY + VH + 40;
    if (w.floorY(camX) - 60 > bottom) return;
    ctx.beginPath(); ctx.moveTo(x0, bottom);
    for (let x = x0; x <= x1; x += 10) ctx.lineTo(x, w.floorY(x));
    ctx.lineTo(x1, bottom); ctx.closePath();
    const gr = ctx.createLinearGradient(0, 380, 0, 560);
    gr.addColorStop(0, rgbStr(mix(P.seaBot, P.coral, 0.18))); gr.addColorStop(1, rgbStr(mix(P.seaBot, [0, 0, 0], 0.6)));
    ctx.fillStyle = gr; ctx.fill();
    // borde luminoso y corales
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgbStr(P.coral, 0.45); ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 10) { const y = w.floorY(x); if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    const step = 46, s0 = Math.floor(x0 / step);
    for (let i = s0; i < s0 + (VW + 40) / step + 1; i++) {
      const x = i * step + ((i * 31) % 20);
      const y = w.floorY(x);
      const h = 8 + ((i * 17) % 16);
      const pulse = 0.5 + 0.5 * Math.sin(t * 2 + i);
      ctx.strokeStyle = rgbStr(P.coral, 0.35 + 0.3 * pulse); ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.sin(t + i) * 5, y - h * 0.6, x + Math.sin(t * 1.3 + i) * 6, y - h); ctx.stroke();
      ctx.fillStyle = rgbStr(P.coral, 0.6 + 0.4 * pulse);
      ctx.beginPath(); ctx.arc(x + Math.sin(t * 1.3 + i) * 6, y - h, 2.2, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  drawRock(ctx, w, r, t) {
    const P = this.pal;
    const base = w.floorY(r.x) + 10;
    const top = w.floorY(r.x) - r.h;
    const hw = r.w / 2;
    ctx.beginPath();
    ctx.moveTo(r.x - hw - 8, base + 30);
    ctx.quadraticCurveTo(r.x - hw * 0.35, base - r.h * 0.45, r.x - 3, top);
    ctx.lineTo(r.x + 3, top);
    ctx.quadraticCurveTo(r.x + hw * 0.35, base - r.h * 0.45, r.x + hw + 8, base + 30);
    ctx.closePath();
    const gr = ctx.createLinearGradient(r.x - hw, 0, r.x + hw, 0);
    gr.addColorStop(0, rgbStr(mix(P.seaBot, P.coral, 0.32))); gr.addColorStop(1, rgbStr(mix(P.seaBot, [0, 0, 0], 0.4)));
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = rgbStr(P.coral, 0.75); ctx.lineWidth = 2; ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, '#ff9acb', r.x, top, 22, 0.55 + 0.25 * Math.sin(t * 3 + r.hue * 9));
    // vetas brillantes
    for (let i = 1; i < 4; i++) {
      const yy = top + (base - top) * (i / 4);
      drawGlow(ctx, '#ffd0ea', r.x + Math.sin(i * 2.3 + r.hue * 7) * hw * 0.25 * (i / 4), yy, 5, 0.5);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  drawCurrent(ctx, c, t, camY) {
    const P = this.pal;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const len = c.x1 - c.x;
    const gr = ctx.createLinearGradient(c.x, 0, c.x1, 0);
    gr.addColorStop(0, rgbStr(P.acc, 0)); gr.addColorStop(0.15, rgbStr(P.acc, 0.07)); gr.addColorStop(0.85, rgbStr(P.acc, 0.07)); gr.addColorStop(1, rgbStr(P.acc, 0));
    ctx.fillStyle = gr; ctx.fillRect(c.x, 10, len, 470);
    ctx.strokeStyle = rgbStr(P.acc, 0.35); ctx.lineWidth = 2; ctx.lineCap = 'round';
    const n = Math.floor(len / 34);
    for (let i = 0; i < n; i++) {
      const x = c.x + 17 + i * 34 + Math.sin(i * 1.7) * 8;
      for (let j = 0; j < 4; j++) {
        let y = ((j * 120 + i * 37 + c.dir * t * 160) % 480 + 480) % 480 + 20;
        const a = Math.sin((y / 480) * Math.PI);
        ctx.strokeStyle = rgbStr(P.acc, 0.45 * a);
        ctx.beginPath(); ctx.moveTo(x - 6, y - c.dir * 6); ctx.lineTo(x, y); ctx.lineTo(x + 6, y - c.dir * 6); ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawRingHalf(ctx, r, front) {
    if (r.fade <= 0) return;
    const a = r.done ? Math.max(0, r.fade) : 1;
    const grow = r.done && r.hit ? 1 + (1 - a) * 0.6 : 1;
    const col = r.gold ? [255, 211, 107] : (r.missed ? [136, 146, 184] : mix(this.pal.acc, [255, 255, 255], 0.25));
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const [lw, al] of [[9, 0.18], [3.5, 0.95]]) {
      ctx.strokeStyle = rgbStr(col, al * a);
      ctx.lineWidth = lw;
      ctx.beginPath();
      if (front) ctx.ellipse(0, 0, r.r * 0.32 * grow, r.r * grow, 0, Math.PI / 2, Math.PI * 1.5);
      else ctx.ellipse(0, 0, r.r * 0.32 * grow, r.r * grow, 0, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    }
    if (!front && !r.done) {
      // diana central tenue (zona PERFECTO)
      drawGlow(ctx, r.gold ? '#ffd36b' : '#ffffff', 0, 0, r.r * 0.55, 0.12);
    }
    ctx.restore();
  }

  drawJelly(ctx, j, t) {
    const P = this.pal;
    const pul = 1 + Math.sin(t * 4 + j.ph) * 0.12;
    ctx.save();
    ctx.translate(j.x, j.y);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, '#ff8ff0', 0, 0, 46, 0.45);
    // tentáculos
    ctx.strokeStyle = 'rgba(255,170,240,0.55)'; ctx.lineWidth = 1.6;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 5, 4);
      for (let s = 1; s <= 6; s++) ctx.lineTo(i * 5 + Math.sin(t * 3 + s * 0.9 + i + j.ph) * 4, 4 + s * 6);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    // campana
    ctx.beginPath();
    ctx.ellipse(0, 0, j.r * pul, j.r * 0.85 / pul, 0, Math.PI, TAU);
    ctx.quadraticCurveTo(j.r * 0.5, 6, 0, 3); ctx.quadraticCurveTo(-j.r * 0.5, 6, -j.r * pul, 0);
    const gr = ctx.createRadialGradient(-4, -8, 2, 0, 0, j.r * 1.2);
    gr.addColorStop(0, 'rgba(255,240,255,0.95)'); gr.addColorStop(0.5, 'rgba(255,120,220,0.75)'); gr.addColorStop(1, 'rgba(160,60,200,0.5)');
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,250,0.9)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }

  drawUrchin(ctx, u, t) {
    ctx.save();
    ctx.translate(u.x, u.y);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, '#ff7a3d', 0, 0, 42, 0.5);
    ctx.globalCompositeOperation = 'source-over';
    ctx.rotate(u.rot);
    ctx.strokeStyle = '#ffb36b'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, L = u.r + 7 + (i % 2) * 4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * u.r * 0.6, Math.sin(a) * u.r * 0.6); ctx.lineTo(Math.cos(a) * L, Math.sin(a) * L); ctx.stroke();
    }
    const gr = ctx.createRadialGradient(-3, -3, 1, 0, 0, u.r);
    gr.addColorStop(0, '#ffe2b0'); gr.addColorStop(0.6, '#ff6a3d'); gr.addColorStop(1, '#7a1d2a');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, u.r * 0.85, 0, TAU); ctx.fill();
    ctx.restore();
  }

  drawEel(ctx, e, t) {
    if (!e.active) return;
    ctx.globalCompositeOperation = 'lighter';
    const segs = 12;
    for (let i = segs; i >= 0; i--) {
      const k = i / segs;
      const x = e.x + k * e.len;
      const y = e.y + Math.sin(e.t * 9 - k * 5) * 9 * k;
      const rr = 9 * (1 - k * 0.7);
      drawGlow(ctx, '#9dff6b', x, y, rr * 3, 0.35);
      ctx.fillStyle = `rgba(${170 + k * 40},255,${120 + k * 60},${0.95 - k * 0.4})`;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0a1a08';
    ctx.beginPath(); ctx.arc(e.x - 3, e.y - 3, 2.2, 0, TAU); ctx.fill();
  }

  drawEelWarning(ctx, e, camX, camY, t) {
    if (e.active) return;
    const dist = e.x - camX - this.g.VW;
    if (dist > 420 || dist < -40) return;
    const x = this.g.VW - 14, y = e.y - camY;
    const a = 0.55 + 0.45 * Math.sin(t * 22);
    ctx.fillStyle = `rgba(190,255,140,${a})`;
    ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x, y - 9); ctx.lineTo(x, y + 9); ctx.fill();
    ctx.fillRect(x + 2, y - 2, 6, 4);
  }

  drawBolt(ctx, b, st, camY, t) {
    const top = camY - 20;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (!st.active) {
      // aviso: columna parpadeante que se intensifica
      const a = 0.05 + st.warn * 0.25 * (0.6 + 0.4 * Math.sin(t * 40));
      const gr = ctx.createLinearGradient(0, top, 0, b.depth);
      gr.addColorStop(0, `rgba(255,250,170,${a})`); gr.addColorStop(1, 'rgba(255,250,170,0)');
      ctx.fillStyle = gr; ctx.fillRect(b.x - 12, top, 24, b.depth - top);
      ctx.strokeStyle = `rgba(255,250,170,${0.15 + st.warn * 0.5})`; ctx.setLineDash([6, 8]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(b.x, top); ctx.lineTo(b.x, b.depth); ctx.stroke();
      ctx.restore();
      return;
    }
    drawGlow(ctx, '#fff7a0', b.x, b.depth * 0.3, 160, 0.25);
    const seed = Math.floor(t * 18) + b.seed;
    for (const [lw, al] of [[10, 0.25], [3, 1]]) {
      ctx.strokeStyle = `rgba(255,250,200,${al})`; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(b.x, top);
      let y = top, i = 0;
      while (y < b.depth) { y += 34; i++; ctx.lineTo(b.x + Math.sin(seed * 7.1 + i * 3.7) * 14, Math.min(y, b.depth)); }
      ctx.stroke();
    }
    drawGlow(ctx, '#ffffff', b.x, 0, 60, 0.7);
    ctx.restore();
  }

  drawSurface(ctx, w, camX, t) {
    const { VW } = this.g;
    const P = this.pal;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [lw, al] of [[8, 0.12], [2, 0.75]]) {
      ctx.strokeStyle = rgbStr(mix(P.acc, [255, 255, 255], 0.35), al); ctx.lineWidth = lw;
      ctx.beginPath();
      for (let x = camX - 20; x <= camX + VW + 20; x += 8) { const y = w.surfY(x, t); if (x === camX - 20) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawGem(ctx, g, t) { drawGem(ctx, g, t, 6); }

  drawPlayer(ctx, p, skin, t) { drawSpark(ctx, p, skin, t, 1); }

  drawVignette(ctx) { ctx.drawImage(this.vignette, 0, 0, this.g.VW, this.g.VH); }
}
