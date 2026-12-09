// The name of the game on the title page, made of gemstones: the pixel letters of the game's own font, each pixel
// replaced by a little cut stone, stuck down slightly crooked and in slightly different sizes, as if by hand.
// The stones are fixed by a seed, so they fall the same way every time the game opens. They are painted once for each
// window size onto a canvas of their own; the twinkling four-point stars are drawn over them every frame.
import { GLYPHS } from './hud.js';

const SEED = 4217;
const STONES = ['#e0115f', '#2a5de8', '#11a86e', '#9d4fe3', '#f2a12e', '#34c6d9', '#c0182f', '#e8c42c'];      // ruby, sapphire, emerald, amethyst, topaz, aquamarine, garnet, citrine
const ODD = ['#e8eefb', '#f2a12e', '#34c6d9'];
const KINDS = ['round', 'oval', 'emerald', 'hex', 'marquise'];
const LINES = ['DIORAMA', 'DUNGEONS'];
const glyph = (ch) => (GLYPHS[ch] || GLYPHS['?']).split('/');
const widthOf = (s) => [...s].reduce((w, ch) => w + (ch === ' ' ? 3 : glyph(ch)[0].length) + 1, 0) - 1;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// every stone and star, in units of one font pixel ("cells"), so that any size can be laid out from the same pick
function make(seed0) {
  let seed = seed0; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gems = [], stars = []; let n = 0;
  LINES.forEach((line, li) => {
    let x0 = 0;
    for (const ch of line) {
      const rows = glyph(ch), main = STONES[n % STONES.length], shape = KINDS[Math.floor(rnd() * KINDS.length)];
      rows.forEach((row, ry) => [...row].forEach((p, rx) => {
        if (p !== '#') return;
        const color = rnd() < 0.2 ? (rnd() < 0.5 ? ODD[Math.floor(rnd() * ODD.length)] : STONES[Math.floor(rnd() * STONES.length)]) : main;
        const kind = rnd() < 0.3 ? KINDS[Math.floor(rnd() * KINDS.length)] : shape;
        gems.push({ line: li, x: x0 + rx + 0.5 + (rnd() - 0.5) * 0.16, y: ry + 0.5 + (rnd() - 0.5) * 0.2, r: 0.62 + rnd() * 0.1, kind, color, rot: (rnd() - 0.5) * 0.9 });
      }));
      x0 += rows[0].length + 1; n++;
    }
  });
  for (let i = 0; i < 18; i++) { const g = gems[Math.floor(rnd() * gems.length)]; stars.push({ on: g, size: 0.45 + rnd() * 0.35, delay: rnd() * 3.4 }); }
  for (let i = 0; i < 14; i++) stars.push({ fx: 0.1 + rnd() * 0.8, fy: rnd() * 22 - 2, size: (6 + rnd() * 8) / 20, delay: rnd() * 3.4 });
  return { gems, stars };
}
const PICK = make(Number(new URLSearchParams(location.search).get('gemseed')) || SEED);       // gemseed: a testing aid, for choosing the seed

function shapeOf(kind) {
  if (kind === 'round') return Array.from({ length: 10 }, (_, i) => [Math.cos(i / 10 * 6.283), Math.sin(i / 10 * 6.283)]);
  if (kind === 'oval') return Array.from({ length: 10 }, (_, i) => [Math.cos(i / 10 * 6.283) * 0.78, Math.sin(i / 10 * 6.283) * 1.08]);
  if (kind === 'hex') return Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * 6.283 + 0.52), Math.sin(i / 6 * 6.283 + 0.52)]);
  if (kind === 'marquise') return [[0, -1.12], [0.45, -0.6], [0.62, 0], [0.45, 0.6], [0, 1.12], [-0.45, 0.6], [-0.62, 0], [-0.45, -0.6]];
  return [[-0.62, -0.92], [0.62, -0.92], [0.92, -0.62], [0.92, 0.62], [0.62, 0.92], [-0.62, 0.92], [-0.92, 0.62], [-0.92, -0.62]];      // emerald cut
}
// one stone: an outline, a table on top, and facets between them lit from the top left, a white highlight and a soft shadow
export function stone(ctx, x, y, r, kind, color, rot = 0) {
  const c = hex(color), cs = Math.cos(rot), sn = Math.sin(rot);
  const P = shapeOf(kind).map(([a, b]) => [x + (a * cs - b * sn) * r, y + (a * sn + b * cs) * r]);
  const T = P.map(([px, py]) => [x + (px - x) * 0.52 - r * 0.06, y + (py - y) * 0.52 - r * 0.08]);
  const poly = (pts) => { ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); };
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = r * 0.7; ctx.shadowOffsetY = r * 0.28; poly(P); ctx.fillStyle = css(mix(c, [0, 0, 0], 0.5)); ctx.fill(); ctx.restore();
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const lit = 0.5 + 0.5 * ((-(a[0] + b[0]) / 2 + x) * 0.7 + (-(a[1] + b[1]) / 2 + y) * 0.7) / r;          // facing the top left: brighter
    const col = lit > 0.62 ? mix(c, [255, 255, 255], (lit - 0.62) * 0.9) : mix([8, 6, 22], c, 0.35 + lit);
    poly([a, b, T[(i + 1) % P.length], T[i]]); ctx.fillStyle = css(col); ctx.fill();
  }
  const g = ctx.createLinearGradient(T[0][0] - r, T[0][1] - r, x + r * 0.4, y + r * 0.4);
  g.addColorStop(0, css(mix(c, [255, 255, 255], 0.55))); g.addColorStop(1, css(c));
  poly(T); ctx.fillStyle = g; ctx.fill();
  poly(P); ctx.strokeStyle = css(mix(c, [255, 255, 255], 0.35), 0.55); ctx.lineWidth = Math.max(0.8, r * 0.06); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.36, r * 0.2, r * 0.11, -0.6, 0, 6.283); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill();
}

function star(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.18, y - s * 0.18); ctx.lineTo(x + s, y); ctx.lineTo(x + s * 0.18, y + s * 0.18);
  ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.18, y + s * 0.18); ctx.lineTo(x - s, y); ctx.lineTo(x - s * 0.18, y - s * 0.18); ctx.closePath(); ctx.fill();
}

export class GemTitle {
  // back: the canvas the stones are painted on (once for each size); front: the one the stars twinkle on
  constructor(back, front) { this.back = back; this.front = front; this.key = ''; this.stars = []; this.box = { top: 0, bottom: 0, cell: 1 }; this.dpr = 1; this.W = 1; this.H = 1; }
  // How big the letters can be: about a third of the height, or most of the width, and never so big that the menu below (menuPx tall) does not fit.
  size(W, H, menuPx) {
    const top = Math.round(H * 0.05), gap = Math.round(H * 0.045), foot = 34;
    const cell = Math.max(2, Math.min(W * 0.84 / widthOf('DUNGEONS'), H * 0.36 / 16, (H - menuPx - foot - top - gap) / 16));
    return { cell, top, bottom: top + cell * 16 + gap };         // bottom: where the menu may start
  }
  paint(W, H, dpr, menuPx) {
    const key = [W, H, dpr, menuPx].join(); if (key === this.key) return this.box;
    this.key = key;
    const { cell, top, bottom } = this.size(W, H, menuPx); this.box = { top, bottom, cell };
    for (const cv of [this.back, this.front]) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const ctx = this.back.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    // a shade over the picture: dark at the edges and a little at the top and foot, so the letters and the menu stand out
    let g = ctx.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, Math.max(W, H) * 0.75); g.addColorStop(0, 'rgba(4,5,16,0)'); g.addColorStop(0.6, 'rgba(4,5,16,0.4)'); g.addColorStop(1, 'rgba(4,5,16,0.6)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(4,5,16,0.5)'); g.addColorStop(0.38, 'rgba(4,5,16,0)'); g.addColorStop(0.7, 'rgba(4,5,16,0)'); g.addColorStop(1, 'rgba(4,5,16,0.73)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const at = LINES.map((l, li) => [(W - widthOf(l) * cell) / 2, top + li * cell * 9]);
    const gems = PICK.gems.map((s) => ({ x: at[s.line][0] + s.x * cell, y: at[s.line][1] + s.y * cell, r: s.r * cell, kind: s.kind, color: s.color, rot: s.rot, src: s }));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';                  // a soft glow behind the stones
    for (const s of gems) { const gr = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.6); gr.addColorStop(0, css(hex(s.color), 0.16)); gr.addColorStop(1, css(hex(s.color), 0)); ctx.fillStyle = gr; ctx.fillRect(s.x - s.r * 3, s.y - s.r * 3, s.r * 6, s.r * 6); }
    ctx.restore();
    for (const s of [...gems].sort((a, b) => a.y - b.y)) stone(ctx, s.x, s.y, s.r, s.kind, s.color, s.rot);
    const by = new Map(gems.map((s) => [s.src, s]));
    this.stars = PICK.stars.map((s) => s.on ? { x: by.get(s.on).x - by.get(s.on).r * 0.3, y: by.get(s.on).y - by.get(s.on).r * 0.35, size: cell * s.size, delay: s.delay }
      : { x: W * s.fx, y: top + s.fy * cell, size: s.size * cell, delay: s.delay });
    this.dpr = dpr; this.W = W; this.H = H;
    return this.box;
  }
  // the stars come and go: each one is dark most of the time, swells to a point and fades, every 3.4 seconds
  frame(t, hot) {
    const ctx = this.front.getContext('2d'); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); ctx.clearRect(0, 0, this.W, this.H);
    if (hot) { stone(ctx, hot.x1, hot.y, hot.r, 'round', '#f2a12e', 0); stone(ctx, hot.x2, hot.y, hot.r, 'round', '#f2a12e', 0); }      // a gem on each side of the chosen item
    ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(190,210,255,0.9)';
    for (const s of this.stars) {
      const p = (((t - s.delay) / 3.4) % 1 + 1) % 1; if (p < 0.62) continue;
      const k = p < 0.76 ? (p - 0.62) / 0.14 : 1 - (p - 0.76) / 0.24, e = k * k * (3 - 2 * k), sc = 0.2 + 0.8 * e;
      ctx.globalAlpha = e; ctx.shadowBlur = s.size * 0.5; ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(0.35 * (p - 0.62) / 0.38); star(ctx, 0, 0, s.size * sc); ctx.restore();
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }
}
