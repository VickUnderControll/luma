// Utilidades de interfaz: pantallas, paneles modales, avisos y animación de números.
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function show(id, on = true) { const el = document.getElementById(id); if (el) el.classList.toggle('show', on); }
export function hide(id) { show(id, false); }
export function isShown(id) { const el = document.getElementById(id); return !!el && el.classList.contains('show'); }

let toastTimer = null;
export function toast(text, ms = 1900) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; (document.getElementById('app') || document.body).appendChild(el); }
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

export function countUp(el, to, ms = 700, from = 0) {
  const start = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - start) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = Math.round(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function confirmDialog({ title, text, ok, cancel }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'modal show confirm';
    wrap.innerHTML = `<div class="panel"><h2></h2><p></p><div class="row"><button class="btn ghost" data-r="0"></button><button class="btn primary" data-r="1"></button></div></div>`;
    wrap.querySelector('h2').textContent = title;
    wrap.querySelector('p').textContent = text;
    wrap.querySelector('[data-r="0"]').textContent = cancel;
    wrap.querySelector('[data-r="1"]').textContent = ok;
    wrap.addEventListener('click', (e) => {
      const r = e.target.closest('[data-r]');
      if (!r) return;
      wrap.remove();
      resolve(r.dataset.r === '1');
    });
    (document.getElementById('app') || document.body).appendChild(wrap);
  });
}
