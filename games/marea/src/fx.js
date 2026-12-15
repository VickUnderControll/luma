// Utilidades de dibujo compartidas: color, brillo aditivo precalculado y partículas.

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
export const rgbStr = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const rgba = (hex, a) => rgbStr(hexToRgb(hex), a);
export const mix = (c1, c2, k) => [c1[0] + (c2[0] - c1[0]) * k, c1[1] + (c2[1] - c1[1]) * k, c1[2] + (c2[2] - c1[2]) * k];
export const lighten = (hex, k) => rgbStr(mix(hexToRgb(hex), [255, 255, 255], k));
export const darken = (hex, k) => rgbStr(mix(hexToRgb(hex), [0, 0, 0], k));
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


// ---------- Elementos comunes de la serie LUMA ----------
export function drawGem(ctx, g, t, size = 6) {
  const a = g.taken ? Math.max(0, g.fade) : 1;
  if (a <= 0) return;
  const bob = Math.sin(t * 3 + (g.ph || 0)) * 3;
  const s = size * (g.taken ? 1 + (1 - a) * 1.5 : 1);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, '#7ff9ff', g.x, g.y + bob, s * 3, 0.55 * a);
  ctx.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.translate(g.x, g.y + bob);
  ctx.rotate(Math.sin(t * 2 + (g.ph || 0)) * 0.3);
  ctx.globalAlpha = a;
  ctx.beginPath(); ctx.moveTo(0, -s * 1.2); ctx.lineTo(s, 0); ctx.lineTo(0, s * 1.2); ctx.lineTo(-s, 0); ctx.closePath();
  const gr = ctx.createLinearGradient(-s, -s, s, s);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#7ff9ff'); gr.addColorStop(1, '#3f8cff');
  ctx.fillStyle = gr; ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

// La chispa del jugador con su estela según el aspecto elegido
export function drawSpark(ctx, p, skin, t, scale = 1) {
  const glow = skin.glow === 'rainbow' ? null : skin.glow;
  const tr = p.trail;
  if (tr && tr.length > 1) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const wide = skin.trail === 'wide' ? 2 : 1;
    for (let i = 1; i < tr.length; i++) {
      const k = i / tr.length;
      ctx.strokeStyle = glow && skin.trail !== 'rainbow' ? rgba(glow, k * 0.75) : hsl((t * 120 + i * 12) % 360, 100, 65, k * 0.8);
      ctx.lineWidth = (1 + k * 5) * wide * scale;
      ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
      if (skin.trail === 'dual') {
        ctx.strokeStyle = rgba(skin.glow2, k * 0.6);
        ctx.lineWidth = (1 + k * 3) * scale;
        const ox = Math.sin(i * 0.6 + t * 8) * 5;
        ctx.beginPath(); ctx.moveTo(tr[i - 1].x + ox, tr[i - 1].y - ox); ctx.lineTo(tr[i].x + ox, tr[i].y - ox); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (p.inv > 0 && Math.floor(t * 12) % 2 === 0) return;
  ctx.globalCompositeOperation = 'lighter';
  const gc = glow || '#ffffff';
  if (!glow) { ctx.fillStyle = hsl((t * 120) % 360, 100, 60, 0.35); ctx.beginPath(); ctx.arc(p.x, p.y, 22 * scale, 0, TAU); ctx.fill(); }
  drawGlow(ctx, gc, p.x, p.y, (34 + Math.sin(t * 6) * 2) * scale, glow ? 0.9 : 0.5);
  if (skin.glow2) drawGlow(ctx, skin.glow2, p.x + Math.cos(t * 7) * 6 * scale, p.y + Math.sin(t * 7) * 6 * scale, 18 * scale, 0.8);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = skin.core;
  ctx.beginPath(); ctx.arc(p.x, p.y, 5.2 * scale, 0, TAU); ctx.fill();
  if (skin.core !== '#ffffff') { ctx.strokeStyle = gc; ctx.lineWidth = 1.5; ctx.stroke(); }
}

export function makeVignette(VW, VH, strength = 0.6) {
  const v = document.createElement('canvas');
  v.width = 256; v.height = Math.max(1, Math.round(256 * VH / VW));
  const c = v.getContext('2d');
  const gr = c.createRadialGradient(v.width / 2, v.height * 0.45, v.width * 0.3, v.width / 2, v.height / 2, v.height * 0.75);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${strength})`);
  c.fillStyle = gr; c.fillRect(0, 0, v.width, v.height);
  return v;
}
