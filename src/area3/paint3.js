// Painted scenery for area three: pictures drawn on canvases at load time and laid on flat planes (no files, no art pipeline).
// props3.js asks for them: the strata and distant vistas on the cut face of the rock, the shade in the corners of every room,
// the far side of a gulf, the night sky behind a rampart, the stone shaft of a tower, the hedges of the maze, the sheen of swamp water.
// Drawing only: nothing here reads the dice of the dungeon (it has a small generator of its own) or changes a cell.
import * as THREE from 'three';

export const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
export const textureOf = (c, wrap = false) => {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};
const rgba = (r, g, b, a) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
const lerp = (a, b, t) => a + (b - a) * t;
const hex3 = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

// Chebyshev distance from every cell to the nearest source cell (cap 9). Outside the floor counts as source when `edge` is set.
function distance(W, H, isSource, edge) {
  const w = W + 2, h = H + 2, INF = 99, d = new Uint8Array(w * h).fill(INF);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const border = x === 0 || y === 0 || x === w - 1 || y === h - 1;
    if (border ? edge : isSource(x - 1, y - 1)) d[y * w + x] = 0;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let m = d[i]; if (x) m = Math.min(m, d[i - 1] + 1); if (y) { m = Math.min(m, d[i - w] + 1); if (x) m = Math.min(m, d[i - w - 1] + 1); if (x < w - 1) m = Math.min(m, d[i - w + 1] + 1); } d[i] = m; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let m = d[i]; if (x < w - 1) m = Math.min(m, d[i + 1] + 1); if (y < h - 1) { m = Math.min(m, d[i + w] + 1); if (x < w - 1) m = Math.min(m, d[i + w + 1] + 1); if (x) m = Math.min(m, d[i + w - 1] + 1); } d[i] = m; }
  return (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : Math.min(9, d[(y + 1) * w + x + 1]));
}
export function fieldsOf(G, W, H) {
  const space = (x, y) => x >= 0 && x < W && y >= 0 && y < H && G.get(x, y) !== '#';
  return { space, rockD: distance(W, H, space, false), airD: distance(W, H, (x, y) => !space(x, y), true) };
}

// A field of one number a cell, blown up smoothly to the canvas (the cells blend into each other: no blocky edges)
function smoothField(W, H, S, colour, alphaAt) {
  const small = canvasOf(W, H), g = small.getContext('2d'), img = g.createImageData(W, H), [r, gg, b] = colour;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = ((H - 1 - y) * W + x) * 4; img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = b; img.data[o + 3] = Math.round(255 * Math.max(0, Math.min(1, alphaAt(x, y)))); }
  g.putImageData(img, 0, 0);
  const big = canvasOf(W * S, H * S), bg = big.getContext('2d'); bg.imageSmoothingEnabled = true; bg.imageSmoothingQuality = 'high'; bg.drawImage(small, 0, 0, W * S, H * S);
  return big;
}

// ───────── the cut face of the rock: shade with depth, strata, cracks, and now and then a far-off hall ─────────
export function paintFace({ W, H, S, F, rng, glass, mazes, keepOut }) {
  const c = canvasOf(W * S, H * S), g = c.getContext('2d'), Y = (y) => (H - y) * S;
  const shade = [0, 0, 0.07, 0.17, 0.27, 0.35, 0.41, 0.45, 0.48, 0.5];
  g.drawImage(smoothField(W, H, S, [3, 3, 14], (x, y) => (F.space(x, y) ? 0 : shade[F.rockD(x, y)])), 0, 0);
  // strata: wavy bands, light and dark, that step sideways at faults
  const st = canvasOf(W * S, H * S), sg = st.getContext('2d');
  for (let y0 = rng() * 3; y0 < H; y0 += 1.4 + rng() * rng() * 9 + rng() * 2) {
    const t = 0.4 + rng() * rng() * 3.4, f = 0.03 + rng() * 0.14, ph = rng() * 6.3, amp = 0.2 + rng() * 1.5, dark = rng() < 0.6, warm = rng() < 0.5, faults = [];
    for (let k = 0; k < 3; k++) faults.push([rng() * W, (rng() - 0.5) * 1.4]);
    const at = (x) => y0 + Math.sin(x * f + ph) * amp + faults.reduce((s, [fx, fs]) => s + (x > fx ? fs : 0), 0);
    sg.beginPath(); for (let x = 0; x <= W; x += 0.5) sg.lineTo(x * S, Y(at(x) + t)); for (let x = W; x >= 0; x -= 0.5) sg.lineTo(x * S, Y(at(x))); sg.closePath();
    sg.fillStyle = dark ? (warm ? rgba(24, 8, 10, 0.2 + rng() * 0.2) : rgba(4, 6, 22, 0.22 + rng() * 0.2)) : (warm ? rgba(255, 220, 170, 0.07 + rng() * 0.08) : rgba(190, 210, 255, 0.06 + rng() * 0.07)); sg.fill();
    sg.beginPath(); for (let x = 0; x <= W; x += 0.5) sg.lineTo(x * S, Y(at(x))); sg.strokeStyle = dark ? rgba(4, 2, 14, 0.5) : rgba(255, 240, 220, 0.16); sg.lineWidth = 1; sg.stroke();
  }
  for (let k = 0, n = Math.floor(W * H / 420); k < n; k++) {             // cracks running down, with a pale lip
    let x = rng() * W, y = rng() * H; const len = 5 + Math.floor(rng() * 16); sg.beginPath(); sg.moveTo(x * S, Y(y));
    for (let i = 0; i < len; i++) { x += (rng() - 0.5) * 1.3; y -= 0.5 + rng() * 0.9; sg.lineTo(x * S, Y(y)); }
    sg.strokeStyle = rgba(3, 2, 12, 0.42); sg.lineWidth = 1.4; sg.stroke(); sg.translate(1, 0); sg.strokeStyle = rgba(255, 238, 215, 0.09); sg.lineWidth = 1; sg.stroke(); sg.setTransform(1, 0, 0, 1, 0, 0);
  }
  for (let k = 0, n = Math.floor(W * H / 150); k < n; k++) { const col = hex3(glass[Math.floor(rng() * glass.length)]); sg.fillStyle = rgba(...col.map((v) => lerp(v, 255, 0.4)), 0.16); sg.fillRect(rng() * W * S, rng() * H * S, 2, 2); }
  sg.globalCompositeOperation = 'destination-in';
  sg.drawImage(smoothField(W, H, S, [0, 0, 0], (x, y) => (F.space(x, y) ? 0 : Math.max(0, Math.min(1, (F.rockD(x, y) - 0.6) / 2.4)))), 0, 0);
  g.drawImage(st, 0, 0);
  // far-off halls seen through the dark of the rock: an arched opening with colonnades and a few lights in it
  const placed = [], deep = (x0, y0, w, h) => { for (let y = y0 - 1; y <= y0 + h + 1; y++) for (let x = x0 - 1; x <= x0 + w + 1; x++) if (F.rockD(x, y) < 4 || F.space(x, y)) return false; return !keepOut(x0 - 1, y0 - 1, w + 2, h + 2) && !placed.some((q) => x0 < q[0] + q[2] + 3 && x0 + w + 3 > q[0] && y0 < q[1] + q[3] + 3 && y0 + h + 3 > q[1]); };
  for (let tries = 0, want = Math.min(6, Math.floor(W * H / 2400)); tries < 500 && placed.length < want; tries++) {
    const wide = rng() < 0.55, w = wide ? 9 + Math.floor(rng() * 6) : 4 + Math.floor(rng() * 3), h = wide ? 3 + Math.floor(rng() * 2) : 6 + Math.floor(rng() * 4), x0 = 1 + Math.floor(rng() * (W - w - 2)), y0 = 1 + Math.floor(rng() * (H - h - 2));
    if (!deep(x0, y0, w, h)) continue;
    placed.push([x0, y0, w, h]); (wide ? gallery : vista)(g, x0 * S, Y(y0 + h), w * S, h * S, rng, glass);
  }
  void mazes;
  return c;
}
// a long arcaded gallery seen far off: a dark opening with a row of arches and a few lights
function gallery(g, x, y, w, h, rng, glass) {
  const r = Math.min(h * 0.35, 8), box = () => { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h); g.closePath(); };
  g.save(); box(); g.clip();
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#0b1028'); gr.addColorStop(1, '#03040e'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  for (const [tone, step, off] of [[26, 17, 0], [38, 25, 7]]) {
    g.fillStyle = rgba(tone * 0.8, tone * 0.9, tone * 1.5, 0.9);
    for (let px = x + off + 4; px < x + w - 6; px += step) { g.fillRect(px - 1.2, y + h * 0.35, 2.4, h); g.beginPath(); g.moveTo(px, y + h * 0.42); g.quadraticCurveTo(px + step * 0.5, y + h * 0.05, px + step, y + h * 0.42); g.lineTo(px + step - 2, y + h * 0.42); g.quadraticCurveTo(px + step * 0.5, y + h * 0.2, px + 2, y + h * 0.42); g.closePath(); g.fill(); }
  }
  for (let k = 0, n = 2 + Math.floor(rng() * 3); k < n; k++) {
    const lx = x + w * (0.05 + rng() * 0.9), ly = y + h * (0.45 + rng() * 0.4), warm = rng() < 0.65, col = warm ? [255, 196, 110] : hex3(glass[Math.floor(rng() * glass.length)]).map((v) => lerp(v, 255, 0.5));
    const rg = g.createRadialGradient(lx, ly, 0, lx, ly, 3.5); rg.addColorStop(0, rgba(...col, 0.4)); rg.addColorStop(1, rgba(...col, 0)); g.fillStyle = rg; g.fillRect(lx - 4, ly - 4, 8, 8); g.fillStyle = rgba(...col, 0.85); g.fillRect(lx - 0.5, ly - 1, 1.2, 2);
  }
  g.restore(); box(); g.strokeStyle = 'rgba(0,0,6,0.8)'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(190,200,255,0.14)'; g.lineWidth = 1; g.stroke();
}
function vista(g, x, y, w, h, rng, glass) {
  const arch = (px, py, pw, ph) => { const r = pw / 2; g.beginPath(); g.moveTo(px, py + ph); g.lineTo(px, py + r); g.quadraticCurveTo(px, py, px + r, py - r * 0.35); g.quadraticCurveTo(px + pw, py, px + pw, py + r); g.lineTo(px + pw, py + ph); g.closePath(); };
  g.save(); arch(x, y, w, h); g.clip();
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#0e1430'); gr.addColorStop(0.6, '#070a1c'); gr.addColorStop(1, '#030410'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  for (let layer = 0; layer < 3; layer++) {                         // colonnades, each further back dimmer, with arches between the columns
    const n = 2 + layer, cw = w / (n + 0.5), tone = [34, 24, 16][layer], top = y + h * (0.18 + layer * 0.12);
    g.fillStyle = rgba(tone * 0.7, tone * 0.9, tone * 2.2, 0.85);
    for (let i = 0; i <= n; i++) { const cx = x + cw * 0.25 + i * cw; g.fillRect(cx - 1.2, top + cw * 0.3, 2.4, h); if (i < n) { g.beginPath(); g.moveTo(cx, top + cw * 0.4); g.quadraticCurveTo(cx + cw * 0.5, top - cw * 0.3, cx + cw, top + cw * 0.4); g.lineTo(cx + cw - 2, top + cw * 0.4); g.quadraticCurveTo(cx + cw * 0.5, top - cw * 0.12, cx + 2, top + cw * 0.4); g.closePath(); g.fill(); } }
  }
  for (let k = 0, n = 2 + Math.floor(rng() * 2); k < n; k++) {      // lights: windows and lamps of a place far away
    const lx = x + w * (0.15 + rng() * 0.7), ly = y + h * (0.3 + rng() * 0.5), warm = rng() < 0.6, col = warm ? [255, 196, 110] : hex3(glass[Math.floor(rng() * glass.length)]).map((v) => lerp(v, 255, 0.5));
    const rg = g.createRadialGradient(lx, ly, 0, lx, ly, 3.5); rg.addColorStop(0, rgba(...col, 0.4)); rg.addColorStop(1, rgba(...col, 0)); g.fillStyle = rg; g.fillRect(lx - 4, ly - 4, 8, 8); g.fillStyle = rgba(...col, 0.85); g.fillRect(lx - 0.5, ly - 1, 1.2, 2);
  }
  const mist = g.createLinearGradient(0, y + h * 0.55, 0, y + h); mist.addColorStop(0, 'rgba(90,120,200,0)'); mist.addColorStop(1, 'rgba(90,120,200,0.22)'); g.fillStyle = mist; g.fillRect(x, y, w, h);
  g.restore();
  arch(x, y, w, h); g.strokeStyle = 'rgba(0,0,6,0.8)'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(190,200,255,0.16)'; g.lineWidth = 1; g.stroke();
}

// ───────── the shade in the corners of rooms: the back wall goes dark where it meets the rock, so the rooms have depth ─────────
export function paintCorners({ W, H, S, F }) {
  return smoothField(W, H, S, [2, 2, 10], (x, y) => (F.space(x, y) ? [0, 0.42, 0.2, 0.08][Math.min(3, F.airD(x, y))] : 0.5));
}

// ───────── the far side of a gulf: columns and arches fading into the dark, a few lights, mist, and nothing at the bottom ─────────
export function paintGulf({ w, h, S, rng, glass }) {
  const c = canvasOf(w * S, h * S), g = c.getContext('2d'), P = w * S, Q = h * S, up = (t) => Q * (1 - t);   // t: 0 at the bottom, 1 at the top
  g.fillStyle = '#04050f'; g.fillRect(0, 0, P, Q);
  for (let layer = 0; layer < 3; layer++) {
    const sp = (4.6 - layer * 0.8) * S, tone = [44, 30, 20][layer], base = 0.18 + layer * 0.06, tops = [0.78, 0.66, 0.56];
    g.fillStyle = rgba(tone * 0.75, tone * 0.85, tone * 1.35, 0.9);
    for (let x = ((layer * 1.7) % 3) * S; x < P; x += sp * (0.65 + rng() * 0.8)) {
      const th = tops[layer] * (0.55 + rng() * 0.5), cw = (0.5 + (2 - layer) * 0.15) * S, topY = up(th);
      g.fillRect(x - cw / 2, topY, cw, Q); g.fillRect(x - cw * 0.9, topY - 2, cw * 1.8, 3);
      if (rng() < 0.55) { g.beginPath(); g.moveTo(x, topY - 1); g.quadraticCurveTo(x + sp * 0.5, topY - sp * 0.55, x + sp, topY - 1); g.lineTo(x + sp, topY + 2); g.quadraticCurveTo(x + sp * 0.5, topY - sp * 0.4, x, topY + 2); g.closePath(); g.fill(); }
    }
    void base;
  }
  for (let k = 0, n = Math.floor(w / 4.5); k < n; k++) {
    const lx = rng() * P, ly = up(0.28 + rng() * 0.5), warm = rng() < 0.8, col = warm ? [255, 190, 105] : hex3(glass[Math.floor(rng() * glass.length)]).map((v) => lerp(v, 255, 0.45));
    const rg = g.createRadialGradient(lx, ly, 0, lx, ly, S * 0.7); rg.addColorStop(0, rgba(...col, 0.32)); rg.addColorStop(1, rgba(...col, 0)); g.fillStyle = rg; g.fillRect(lx - S * 0.7, ly - S * 0.7, S * 1.4, S * 1.4); g.fillStyle = rgba(...col, 0.8); g.fillRect(lx - 1, ly - 1.5, 2, 3);
  }
  for (const t of [0.62, 0.42, 0.26]) { const m = g.createLinearGradient(0, up(t) - S, 0, up(t) + S); m.addColorStop(0, 'rgba(120,160,230,0)'); m.addColorStop(0.5, 'rgba(120,160,230,0.1)'); m.addColorStop(1, 'rgba(120,160,230,0)'); g.fillStyle = m; g.fillRect(0, up(t) - S, P, S * 2); }
  const dark = g.createLinearGradient(0, up(0.5), 0, Q); dark.addColorStop(0, 'rgba(3,4,12,0)'); dark.addColorStop(1, 'rgba(3,4,12,0.96)'); g.fillStyle = dark; g.fillRect(0, up(0.5), P, Q);
  g.globalCompositeOperation = 'destination-in';                    // fades out towards the rim, where the hall's own wall takes over
  const fade = g.createLinearGradient(0, 0, 0, Q); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.22, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = fade; g.fillRect(0, 0, P, Q);
  return c;
}

// ───────── a night sky with a moon, far walls and towers, for the battlements and the top of a tower ─────────
function sky(g, x, y, w, h, S, rng, { moon = true, far = true } = {}) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#04050f'); gr.addColorStop(0.55, '#0c1230'); gr.addColorStop(1, '#25335e'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  for (let k = 0, n = Math.floor(w * h / (S * S) * 0.8); k < n; k++) { const sx = x + rng() * w, sy = y + rng() * h * 0.85, a = 0.25 + rng() * 0.6; g.fillStyle = rgba(225, 232, 255, a * (1 - (sy - y) / h * 0.6)); g.fillRect(sx, sy, rng() < 0.15 ? 2 : 1, rng() < 0.15 ? 2 : 1); }
  if (moon) { const mx = x + w * (0.65 + rng() * 0.25), my = y + h * 0.3, r = Math.min(h * 0.17, S * 1.1); const rg = g.createRadialGradient(mx, my, r * 0.5, mx, my, r * 4); rg.addColorStop(0, 'rgba(190,210,255,0.4)'); rg.addColorStop(1, 'rgba(190,210,255,0)'); g.fillStyle = rg; g.fillRect(mx - r * 4, my - r * 4, r * 8, r * 8); g.fillStyle = '#e8eeff'; g.beginPath(); g.arc(mx, my, r, 0, 6.3); g.fill(); g.fillStyle = '#0b1030'; g.beginPath(); g.arc(mx + r * 0.45, my - r * 0.1, r * 0.88, 0, 6.3); g.fill(); }
  if (far) for (const [tone, ground, hs] of [[[28, 38, 78], 0.1, 0.5], [[16, 22, 50], 0.02, 0.38]]) {   // two ranks of far walls, towers and flags
    g.fillStyle = rgba(...tone, 1); const baseY = y + h * (1 - ground);
    for (let tx = x - S; tx < x + w; tx += S * (5 + rng() * 5)) {
      const tw = S * (1.6 + rng() * 1.4), th = h * hs * (0.5 + rng() * 0.5), top = baseY - th; g.fillRect(tx, top, tw, baseY - top + 2);
      for (let m = 0; m < tw; m += S * 0.55) g.fillRect(tx + m, top - S * 0.3, S * 0.3, S * 0.32);
      if (rng() < 0.4) { g.beginPath(); g.moveTo(tx - 2, top - S * 0.3); g.lineTo(tx + tw / 2, top - S * 1.6); g.lineTo(tx + tw + 2, top - S * 0.3); g.fill(); }
      if (rng() < 0.5) { g.fillRect(tx + tw / 2, top - S * 2.4, 1, S * 1.4); g.beginPath(); g.moveTo(tx + tw / 2, top - S * 2.4); g.lineTo(tx + tw / 2 + S * 0.8, top - S * 2.15); g.lineTo(tx + tw / 2, top - S * 1.9); g.fill(); }
      for (let k = 0, n = Math.floor(rng() * 3); k < n; k++) { g.fillStyle = 'rgba(255,200,115,0.85)'; g.fillRect(tx + tw * (0.2 + rng() * 0.5), top + th * (0.2 + rng() * 0.6), 2, 3); g.fillStyle = rgba(...tone, 1); }
      tx += tw;
    }
    g.fillRect(x, baseY - h * hs * 0.25, w, h);
  }
  const haze = g.createLinearGradient(0, y + h * 0.6, 0, y + h); haze.addColorStop(0, 'rgba(110,140,210,0)'); haze.addColorStop(1, 'rgba(110,140,210,0.3)'); g.fillStyle = haze; g.fillRect(x, y, w, h);
  g.restore();
}
export function paintSky({ w, h, S, rng }) { const c = canvasOf(w * S, h * S); sky(c.getContext('2d'), 0, 0, w * S, h * S, S, rng); return c; }

// ───────── the stone shaft of a tower: courses of ashlar, rings at each flight, arched windows on the night, a crenellated top under open sky ─────────
export function paintShaft({ w, h, S, rng, R, flights, ring, skyRows, glass }) {
  const c = canvasOf(w * S, h * S), g = c.getContext('2d'), Y = (y) => (h - y) * S;
  g.fillStyle = '#1c2646'; g.fillRect(0, 0, w * S, h * S);
  for (let y = 0; y < h; y += 0.7) {                                // courses
    const row = Math.floor(y / 0.7), tone = 30 + ((row * 7) % 5) * 3; g.fillStyle = rgba(tone * 0.8, tone, tone * 1.8, 0.5); g.fillRect(0, Y(y + 0.68), w * S, S * 0.68);
    g.fillStyle = rgba(6, 8, 24, 0.55); g.fillRect(0, Y(y + 0.7) - 1, w * S, 1.4);
    for (let x = (row % 2) * 0.8; x < w; x += 1.6) g.fillRect(x * S, Y(y + 0.7), 1.4, S * 0.7);
  }
  const wall = skyRows ? h - skyRows : h;
  for (let f = 0; f < flights; f++) {                               // each flight: a corbelled ring, and a tall window on the night
    const y0 = f * ring;
    g.fillStyle = 'rgba(10,14,34,0.85)'; g.fillRect(0, Y(y0 + 0.5), w * S, S * 0.42); g.fillStyle = 'rgba(120,140,200,0.35)'; g.fillRect(0, Y(y0 + 0.5), w * S, 2);
    const side = f % 2 ? 0.28 : 0.72, wx = w * side * S, ww = S * 1.9, wh = S * 4.4, wy = Y(y0 + 1.2 + R * 0.35) - wh;
    if (wy < 0 || y0 + 1.2 + R * 0.35 + 4.4 > wall) continue;
    const wa = (inset) => { g.beginPath(); g.moveTo(wx - ww / 2 + inset, wy + wh); g.lineTo(wx - ww / 2 + inset, wy + ww / 2); g.quadraticCurveTo(wx - ww / 2 + inset, wy + inset, wx, wy + inset - ww * 0.12); g.quadraticCurveTo(wx + ww / 2 - inset, wy + inset, wx + ww / 2 - inset, wy + ww / 2); g.lineTo(wx + ww / 2 - inset, wy + wh); g.closePath(); };
    const beam = g.createLinearGradient(0, wy + wh, 0, wy + wh + S * 4); beam.addColorStop(0, 'rgba(150,185,255,0.20)'); beam.addColorStop(1, 'rgba(150,185,255,0)');   // moonlight lying on the wall below
    g.fillStyle = beam; g.beginPath(); g.moveTo(wx - ww / 2, wy + wh); g.lineTo(wx + ww / 2, wy + wh); g.lineTo(wx + ww * 1.3 * (side > 0.5 ? -1 : 1) + ww / 2, wy + wh + S * 4); g.lineTo(wx - ww / 2 + ww * 0.1, wy + wh + S * 4); g.fill();
    wa(0); g.fillStyle = '#6a7cb8'; g.fill(); wa(3); g.save(); g.clip(); sky(g, wx - ww, wy, ww * 2, wh, S * 0.8, rng, { far: false, moon: f === 1 }); g.restore();
    wa(3); g.strokeStyle = 'rgba(10,14,34,0.9)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(wx, wy + 2); g.lineTo(wx, wy + wh); g.moveTo(wx - ww / 2, wy + wh * 0.5); g.lineTo(wx + ww / 2, wy + wh * 0.5); g.stroke();
    g.fillStyle = '#6a7cb8'; g.fillRect(wx - ww / 2 - 3, wy + wh, ww + 6, 3);
  }
  if (skyRows) {                                                     // the top: the wall ends in merlons and the sky is open
    const topY = Y(wall), merl = S * 1.1; sky(g, 0, 0, w * S, topY - 0, S, rng, { far: true });
    g.fillStyle = '#1c2646'; g.fillRect(0, topY, w * S, 1);
    for (let x = 0; x < w * S; x += merl * 2) { g.fillStyle = '#243058'; g.fillRect(x, topY - S * 0.8, merl, S * 0.8 + 2); g.fillStyle = 'rgba(160,180,240,0.3)'; g.fillRect(x, topY - S * 0.8, merl, 2); }
  }
  const edge = g.createLinearGradient(0, 0, w * S, 0); edge.addColorStop(0, 'rgba(2,3,12,0.6)'); edge.addColorStop(0.12, 'rgba(2,3,12,0)'); edge.addColorStop(0.88, 'rgba(2,3,12,0)'); edge.addColorStop(1, 'rgba(2,3,12,0.6)'); g.fillStyle = edge; g.fillRect(0, 0, w * S, h * S);
  void glass;
  return c;
}

// ───────── the maze: hedge on the face of every wall, a trellis behind the chambers ─────────
export function paintHedge({ W, H, S, F, rng, area }) {
  const c = canvasOf(W * S, H * S), g = c.getContext('2d'), Y = (y) => (H - y) * S, greens = [[16, 30, 20], [22, 40, 24], [30, 54, 30], [44, 70, 36]];
  for (const m of area) for (let y = m.y; y <= m.top; y++) for (let x = m.x; x <= m.x1; x++) {
    if (F.space(x, y)) continue;
    const px = x * S, py = Y(y + 1); g.fillStyle = '#0a160c'; g.fillRect(px, py, S, S);
    for (let k = 0; k < 14; k++) { const gcol = greens[Math.floor(rng() * greens.length)]; g.fillStyle = rgba(...gcol, 0.92); g.beginPath(); g.arc(px + rng() * S, py + rng() * S, 1.6 + rng() * 2.4, 0, 6.3); g.fill(); }
    if (F.space(x, y + 1)) for (let k = 0; k < 5; k++) { g.fillStyle = rgba(...greens[2 + (k & 1)], 0.95); g.beginPath(); g.arc(px + (k + 0.5) * S / 5, py + 0.5, 2.2 + rng() * 1.4, 0, 6.3); g.fill(); }   // a rounded, lighter top
    if (F.space(x - 1, y)) { g.fillStyle = 'rgba(2,10,6,0.45)'; g.fillRect(px, py, 2, S); }
    if (F.space(x + 1, y)) { g.fillStyle = 'rgba(2,10,6,0.45)'; g.fillRect(px + S - 2, py, 2, S); }
    if (rng() < 0.05) { g.fillStyle = rgba(232, 120 + rng() * 80, 150, 0.9); g.fillRect(px + rng() * S, py + rng() * S, 2, 2); }   // a few blossoms
  }
  return c;
}
export function paintTrellis({ w, h, S, rng }) {
  const c = canvasOf(w * S, h * S), g = c.getContext('2d');
  g.fillStyle = '#1a1208'; g.fillRect(0, 0, w * S, h * S);
  g.strokeStyle = 'rgba(150,100,50,0.5)'; g.lineWidth = 1.4;
  for (let i = -h; i < w + h; i += 1.1) { g.beginPath(); g.moveTo(i * S, 0); g.lineTo((i + h) * S, h * S); g.moveTo(i * S, 0); g.lineTo((i - h) * S, h * S); g.stroke(); }
  for (let k = 0, n = Math.floor(w * h * 0.9); k < n; k++) { g.fillStyle = rgba(30 + rng() * 30, 70 + rng() * 50, 36, 0.8); g.beginPath(); g.arc(rng() * w * S, rng() * h * S, 1.2 + rng() * 1.8, 0, 6.3); g.fill(); }
  return c;
}
export function paintTiles() {
  const c = canvasOf(64, 64), g = c.getContext('2d'); g.fillStyle = '#d8c8a0'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#a45a3a'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32);
  g.fillStyle = 'rgba(40,24,12,0.55)'; for (const p of [0, 32]) { g.fillRect(p, 0, 2, 64); g.fillRect(0, p, 64, 2); }
  g.fillStyle = 'rgba(255,240,200,0.12)'; g.fillRect(2, 2, 28, 3); g.fillRect(34, 34, 28, 3);
  return c;
}

// ───────── swamp: the sheen on the water, and the soft white of mist and fireflies ─────────
export function paintSheen(rng) {
  const c = canvasOf(256, 64), g = c.getContext('2d');
  for (let k = 0; k < 16; k++) { const y = 4 + rng() * 56, x = rng() * 256, len = 30 + rng() * 90, gr = g.createLinearGradient(x, 0, x + len, 0); gr.addColorStop(0, 'rgba(150,230,200,0)'); gr.addColorStop(0.5, rgba(150, 235, 205, 0.35 + rng() * 0.4)); gr.addColorStop(1, 'rgba(150,230,200,0)'); g.fillStyle = gr; g.fillRect(x, y, len, 1.5 + rng() * 1.5); }
  g.lineWidth = 1; for (let k = 0; k < 7; k++) { const x = rng() * 256, y = 8 + rng() * 48; for (let r = 1; r < 4; r++) { g.strokeStyle = rgba(170, 240, 215, 0.34 / r); g.beginPath(); g.ellipse(x, y, r * 5, r * 1.6, 0, 0, 6.3); g.stroke(); } }
  return c;
}
export function paintSoft() {
  const c = canvasOf(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return c;
}
