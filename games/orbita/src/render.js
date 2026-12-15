// Renderizado con Canvas 2D: brillo aditivo, nebulosas, estrellas con paralaje,
// planetas con iluminación, estelas y partículas.
const TAU = Math.PI * 2;

// ---------- Utilidades de color ----------
const rgbCache = new Map();
export function hexToRgb(hex) {
  let c = rgbCache.get(hex);
  if (c) return c;
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  rgbCache.set(hex, c);
  return c;
}
const rgbStr = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const rgba = (hex, a) => rgbStr(hexToRgb(hex), a);
const mix = (c1, c2, k) => [c1[0] + (c2[0] - c1[0]) * k, c1[1] + (c2[1] - c1[1]) * k, c1[2] + (c2[2] - c1[2]) * k];
const lighten = (hex, k) => rgbStr(mix(hexToRgb(hex), [255, 255, 255], k));
const darken = (hex, k) => rgbStr(mix(hexToRgb(hex), [0, 0, 0], k));
export const hsl = (h, s = 100, l = 65, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

// ---------- Sprites de brillo precalculados ----------
const glowCache = new Map();
function glowSprite(color) {
  let c = glowCache.get(color);
  if (c) return c;
  const S = 128;
  c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  const rgb = color.startsWith('#') ? hexToRgb(color) : [255, 255, 255];
  grad.addColorStop(0, rgbStr(rgb, 1));
  grad.addColorStop(0.18, rgbStr(rgb, 0.55));
  grad.addColorStop(0.45, rgbStr(rgb, 0.16));
  grad.addColorStop(1, rgbStr(rgb, 0));
  g.fillStyle = grad; g.fillRect(0, 0, S, S);
  glowCache.set(color, c);
  return c;
}
export function drawGlow(ctx, color, x, y, r, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

// ---------- Partículas ----------
export class Particles {
  constructor() { this.list = []; }
  burst(x, y, color, n = 16, speed = 160, life = 0.7, size = 3) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.9);
      this.list.push({ t: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.6), max: life, size: size * (0.6 + Math.random() * 0.8), color, drag: 2.2 });
    }
  }
  ring(x, y, color, r0 = 10, r1 = 80, life = 0.5, width = 3) { this.list.push({ t: 'ring', x, y, r0, r1, life, max: life, color, width }); }
  text(x, y, str, color = '#ffffff', size = 18, life = 1.1) { this.list.push({ t: 'text', x, y, vy: -45, str, color, size, life, max: life }); }
  trailDot(x, y, color, size = 2) { this.list.push({ t: 'dot', x, y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 0.5, max: 0.5, size, color, drag: 1 }); }
  update(dt) {
    for (const p of this.list) {
      p.life -= dt;
      if (p.t === 'dot') { p.x += p.vx * dt; p.y += p.vy * dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
      else if (p.t === 'text') { p.y += p.vy * dt; p.vy *= Math.exp(-2 * dt); }
    }
    this.list = this.list.filter((p) => p.life > 0);
    if (this.list.length > 600) this.list.splice(0, this.list.length - 600);
  }
  draw(ctx) {
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      const k = Math.max(0, p.life / p.max);
      if (p.t === 'dot') drawGlow(ctx, p.color, p.x, p.y, p.size * 3.2, k);
      else if (p.t === 'ring') {
        const r = p.r1 + (p.r0 - p.r1) * k;
        ctx.strokeStyle = rgba(p.color, k * 0.8); ctx.lineWidth = p.width * k + 0.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const p of this.list) {
      if (p.t !== 'text') continue;
      const k = Math.max(0, p.life / p.max);
      const pop = 1 + Math.max(0, (k - 0.85) * 3);
      ctx.globalAlpha = Math.min(1, k * 1.8);
      ctx.font = `800 ${p.size * pop}px system-ui, -apple-system, Roboto, sans-serif`;
      ctx.textAlign = 'center';
      ctx.shadowColor = p.color; ctx.shadowBlur = 12;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(p.str, p.x, p.y);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }
}

// ---------- Renderizador ----------
export class Renderer {
  constructor(game) {
    this.g = game;
    this.pal = null;
    this.target = null;
    this.stars = [];
  }

  setPalette(def, instant = false) {
    const conv = (d) => ({ bgTop: hexToRgb(d.bgTop), bgBot: hexToRgb(d.bgBot), n0: hexToRgb(d.neb[0]), n1: hexToRgb(d.neb[1]), acc: hexToRgb(d.accent) });
    this.target = conv(def);
    this.accentHex = def.accent;
    if (instant || !this.pal) this.pal = conv(def);
  }

  onResize() {
    const { VW, VH } = this.g;
    this.stars = [0.08, 0.2, 0.45].map((f, layer) => Array.from({ length: 40 + layer * 15 }, () => ({
      x: Math.random() * VW, y: Math.random() * VH, s: (layer + 1) * 0.5 + Math.random() * 0.7, ph: Math.random() * TAU, f,
    })));
    // Viñeta precalculada
    const v = document.createElement('canvas');
    v.width = 256; v.height = Math.round(256 * VH / VW);
    const c = v.getContext('2d');
    const gr = c.createRadialGradient(v.width / 2, v.height * 0.45, v.width * 0.3, v.width / 2, v.height / 2, v.height * 0.75);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.6)');
    c.fillStyle = gr; c.fillRect(0, 0, v.width, v.height);
    this.vignette = v;
  }

  drawBackground(ctx, dt, camY, t) {
    const { VW, VH } = this.g;
    const k = Math.min(1, dt * 1.1);
    for (const key in this.pal) this.pal[key] = mix(this.pal[key], this.target[key], k);
    const P = this.pal;
    const bg = ctx.createLinearGradient(0, 0, 0, VH);
    bg.addColorStop(0, rgbStr(P.bgTop)); bg.addColorStop(1, rgbStr(P.bgBot));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, VH);

    // Nebulosas con paralaje lento
    ctx.globalCompositeOperation = 'lighter';
    const tile = VH * 1.6;
    const blobs = [[0.2, 0.15, P.n0, 0.85], [0.85, 0.65, P.n1, 0.95], [0.4, 1.1, P.acc, 0.6], [0.75, 1.45, P.n0, 0.7]];
    for (const [bx, by, col, rr] of blobs) {
      let y = (by * tile - camY * 0.12) % tile; if (y < 0) y += tile; y -= tile * 0.25;
      const x = bx * VW + Math.sin(t * 0.07 + by * 5) * 30;
      const r = VW * rr;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rgbStr(col, 0.2)); gr.addColorStop(0.5, rgbStr(col, 0.07)); gr.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Estrellas
    for (const layer of this.stars) {
      for (const s of layer) {
        let y = (s.y - camY * s.f) % VH; if (y < 0) y += VH;
        const tw = 0.55 + 0.45 * Math.sin(t * (1.2 + s.f * 3) + s.ph);
        ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * tw * s.f * 2})`;
        ctx.fillRect(s.x, y, s.s, s.s);
        if (s.s > 1.6) drawGlow(ctx, '#ffffff', s.x + s.s / 2, y + s.s / 2, s.s * 3, 0.25 * tw);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  drawVignette(ctx) { ctx.drawImage(this.vignette, 0, 0, this.g.VW, this.g.VH); }

  drawHole(ctx, h, t) {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, '#9b5cff', h.x, h.y, h.field * 0.75, 0.35);
    // Disco de acreción
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i === 0 ? 'rgba(255,150,240,0.7)' : `rgba(160,110,255,${0.4 - i * 0.1})`;
      ctx.lineWidth = 3 - i;
      ctx.beginPath();
      ctx.ellipse(h.x, h.y, h.r * (2.1 + i * 0.6), h.r * (0.75 + i * 0.25), h.rot * (0.4 + i * 0.2), 0, TAU);
      ctx.stroke();
    }
    // Partículas en espiral
    for (let i = 0; i < 14; i++) {
      const a = h.rot * 2.2 + i * (TAU / 14);
      const rr = h.r * (1.3 + ((i * 37 + t * 40) % 60) / 25);
      drawGlow(ctx, '#ff9bf0', h.x + Math.cos(a) * rr, h.y + Math.sin(a) * rr * 0.7, 4, 0.6);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,255,0.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 1, 0, TAU); ctx.stroke();
  }

  drawComet(ctx, c) {
    if (!c.active) {
      // Aviso de cometa entrante en el borde
      if (c.wait < 0.6) {
        const x = c.dir > 0 ? 10 : this.g.VW - 10;
        const a = 0.5 + 0.5 * Math.sin(c.wait * 30);
        ctx.fillStyle = `rgba(160,235,255,${a})`;
        ctx.beginPath();
        ctx.moveTo(x + c.dir * 8, c.y); ctx.lineTo(x - c.dir * 4, c.y - 7); ctx.lineTo(x - c.dir * 4, c.y + 7);
        ctx.fill();
      }
      return;
    }
    ctx.globalCompositeOperation = 'lighter';
    const L = 90;
    const gr = ctx.createLinearGradient(c.x, c.y, c.x - c.dir * L, c.y);
    gr.addColorStop(0, 'rgba(190,245,255,0.9)'); gr.addColorStop(1, 'rgba(90,180,255,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - c.r); ctx.lineTo(c.x - c.dir * L, c.y); ctx.lineTo(c.x, c.y + c.r); ctx.fill();
    drawGlow(ctx, '#a6f0ff', c.x, c.y, c.r * 4, 0.9);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#eaffff'; ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 0.7, 0, TAU); ctx.fill();
  }

  drawGem(ctx, g, t) {
    const a = g.taken ? Math.max(0, g.fade) : 1;
    if (a <= 0) return;
    const bob = Math.sin(t * 3 + g.ph) * 3;
    const s = 6 * (g.taken ? 1 + (1 - a) * 1.5 : 1);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, '#7ff9ff', g.x, g.y + bob, 18, 0.55 * a);
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.translate(g.x, g.y + bob);
    ctx.rotate(Math.sin(t * 2 + g.ph) * 0.3);
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.moveTo(0, -s * 1.2); ctx.lineTo(s, 0); ctx.lineTo(0, s * 1.2); ctx.lineTo(-s, 0); ctx.closePath();
    const gr = ctx.createLinearGradient(-s, -s, s, s);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#7ff9ff'); gr.addColorStop(1, '#3f8cff');
    ctx.fillStyle = gr; ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  drawBody(ctx, b, t, isTarget, assist) {
    const { x, y, R } = b;
    if (!b.alive) return;
    const col = b.color;
    let scale = 1;
    if (b.collapsing) { const k = b.collapseT / b.collapseDur; scale = 0.6 + 0.4 * k + Math.sin(t * (30 - k * 22)) * 0.04 * (1 - k); }
    const r = R * scale;

    // Órbita
    ctx.save();
    ctx.strokeStyle = rgba(col, isTarget ? 0.55 : 0.2);
    ctx.lineWidth = isTarget ? 2 : 1.3;
    ctx.setLineDash([3, 7]);
    ctx.lineDashOffset = -t * 12;
    ctx.beginPath(); ctx.arc(x, y, b.o, 0, TAU); ctx.stroke();
    ctx.restore();
    if (isTarget && assist) {
      ctx.strokeStyle = rgba(col, 0.12 + 0.08 * Math.sin(t * 5)); ctx.lineWidth = b.tol;
      ctx.beginPath(); ctx.arc(x, y, b.o + b.tol / 2, 0, TAU); ctx.stroke();
    }

    // Atmósfera
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, col, x, y, r * (b.style === 'star' ? 3.4 : 2.6), b.style === 'star' ? 0.8 : 0.5);
    if (b.pulse > 0) drawGlow(ctx, '#ffffff', x, y, r * (2 + (1 - b.pulse) * 2), b.pulse * 0.5);
    ctx.globalCompositeOperation = 'source-over';

    // Anillo trasero
    if (b.style === 'ringed' || b.style === 'gold') this._ring(ctx, b, r, true);

    // Esfera
    const gr = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.08, x, y, r);
    if (b.style === 'star') {
      gr.addColorStop(0, '#fffbe8'); gr.addColorStop(0.4, lighten(col, 0.3)); gr.addColorStop(1, col);
    } else {
      gr.addColorStop(0, lighten(col, 0.6)); gr.addColorStop(0.45, col); gr.addColorStop(1, darken(col, 0.65));
    }
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();

    if (b.style === 'banded') {
      ctx.save();
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
      ctx.translate(x, y); ctx.rotate(b.tilt);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      for (let i = -2; i <= 2; i++) ctx.fillRect(-r, i * r * 0.38 - r * 0.07 + Math.sin(b.spin + i) * 2, r * 2, r * 0.14);
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      ctx.fillRect(-r, r * 0.15, r * 2, r * 0.1);
      ctx.restore();
    }
    if (b.style === 'star') {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const a = b.spin * 2 + i * TAU / 6;
        drawGlow(ctx, '#ffd0a0', x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.5, 0.25);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // Luz de borde
    ctx.strokeStyle = rgba(this.accentHex || '#ffffff', 0.25);
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(x, y, r - 0.6, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();

    if (b.style === 'ringed' || b.style === 'gold') this._ring(ctx, b, r, false);

    if (b.gold) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const a = t * 1.5 + i * TAU / 4;
        drawGlow(ctx, '#fff2b0', x + Math.cos(a) * b.o, y + Math.sin(a) * b.o, 6, 0.7);
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // Temporizador de colapso
    if (b.collapsing) {
      const k = Math.max(0, b.collapseT / b.collapseDur);
      ctx.strokeStyle = k < 0.35 ? `rgba(255,70,70,${0.6 + 0.4 * Math.sin(t * 25)})` : 'rgba(255,150,120,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, b.o + 8, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
    } else if (b.collapseDur) {
      ctx.strokeStyle = 'rgba(255,140,110,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, b.o + 8, 0, TAU); ctx.stroke();
    }

    // Satélites (rocas)
    for (const s of b.sats) {
      const p = b.satPos(s);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, '#ffb070', p.x, p.y, s.size * 2.6, 0.35);
      ctx.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(s.rot + t * 1.5);
      ctx.beginPath();
      s.verts.forEach((v, i) => { const a = (i / s.verts.length) * TAU; const px = Math.cos(a) * s.size * v, py = Math.sin(a) * s.size * v; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
      ctx.closePath();
      const rg = ctx.createRadialGradient(-s.size * 0.3, -s.size * 0.3, 1, 0, 0, s.size);
      rg.addColorStop(0, '#d9b28c'); rg.addColorStop(1, '#5a3a24');
      ctx.fillStyle = rg; ctx.fill();
      ctx.strokeStyle = 'rgba(255,190,120,0.6)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }
  }

  _ring(ctx, b, r, back) {
    ctx.save();
    ctx.translate(b.x, b.y); ctx.rotate(b.tilt);
    ctx.strokeStyle = b.gold ? 'rgba(255,230,150,0.85)' : rgbStr(mix(hexToRgb(b.color), [255, 255, 255], 0.45), 0.5);
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    if (back) ctx.ellipse(0, 0, r * 1.75, r * 0.45, 0, Math.PI, TAU);
    else ctx.ellipse(0, 0, r * 1.75, r * 0.45, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  drawPlayer(ctx, p, skin, t) {
    const glow = skin.glow === 'rainbow' ? null : skin.glow;
    // Estela
    const tr = p.trail;
    if (tr.length > 1) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const wide = skin.trail === 'wide' ? 2 : 1;
      for (let i = 1; i < tr.length; i++) {
        const k = i / tr.length;
        let c = glow;
        if (skin.trail === 'rainbow') c = null;
        ctx.strokeStyle = c ? rgba(c, k * 0.75) : hsl((t * 120 + i * 12) % 360, 100, 65, k * 0.8);
        ctx.lineWidth = (1 + k * 5) * wide;
        ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
        if (skin.trail === 'dual') {
          ctx.strokeStyle = rgba(skin.glow2, k * 0.6);
          ctx.lineWidth = 1 + k * 3;
          const ox = Math.sin(i * 0.6 + t * 8) * 5;
          ctx.beginPath(); ctx.moveTo(tr[i - 1].x + ox, tr[i - 1].y - ox); ctx.lineTo(tr[i].x + ox, tr[i].y - ox); ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (p.inv > 0 && Math.floor(t * 12) % 2 === 0) return;
    // Núcleo y halo
    ctx.globalCompositeOperation = 'lighter';
    const gc = glow || '#ffffff';
    const hue = (t * 120) % 360;
    if (!glow) { ctx.fillStyle = hsl(hue, 100, 60, 0.35); ctx.beginPath(); ctx.arc(p.x, p.y, 22, 0, TAU); ctx.fill(); }
    drawGlow(ctx, gc, p.x, p.y, 34 + Math.sin(t * 6) * 2, glow ? 0.9 : 0.5);
    if (skin.glow2) drawGlow(ctx, skin.glow2, p.x + Math.cos(t * 7) * 6, p.y + Math.sin(t * 7) * 6, 18, 0.8);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = skin.core;
    ctx.beginPath(); ctx.arc(p.x, p.y, 5.2, 0, TAU); ctx.fill();
    if (skin.core !== '#ffffff') { ctx.strokeStyle = gc === '#ffffff' ? '#fff' : gc; ctx.lineWidth = 1.5; ctx.stroke(); }
  }

  drawAim(ctx, p, t) {
    const tx = -Math.sin(p.a) * p.dir, ty = Math.cos(p.a) * p.dir;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2; ctx.setLineDash([4, 8]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.moveTo(p.x + tx * 12, p.y + ty * 12); ctx.lineTo(p.x + tx * 110, p.y + ty * 110); ctx.stroke();
    ctx.restore();
  }
}
