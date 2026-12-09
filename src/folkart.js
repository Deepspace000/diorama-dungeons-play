// Pictures of dungeon folk, the animals and the flowers, drawn in pixels when they are wanted (there are far too many
// different people to keep a file for each). Each is a sheet of two frames of 32 by 32 pixels, like the game's sprites
// (assets/sprites): a person is told apart by skin, hair, hat, build and the colours of their clothes.
// The drawing is in plain canvas, so the town (cards with portraits) and the visit (src/visit.js) both use it.
import { addSheet } from './sprite.js';

const INK = '#2b1d2a';
const SKIN = ['#f6d2b0', '#e8b48a', '#c98a5e', '#a8683c', '#7a4a2a', '#52321e'];
const HAIR = ['#2a1c18', '#5a3a22', '#8a5a2a', '#c8863a', '#e8c060', '#d8d0c8', '#a83a2a', '#3a2a6a', '#2a8a6a', '#e04a8a'];
const SHIRT = ['#e8453c', '#f08a24', '#f2c230', '#4cb04a', '#1fa89a', '#3b7be0', '#8a4fd8', '#e0549c', '#f4efe0', '#b8e04a', '#46c8e8', '#d86a2a'];
const PANTS = ['#3a3f78', '#5a3a28', '#2c6a4a', '#7a3a58', '#3a5a8a', '#8a6a2a', '#4a4a54', '#7a2a2a'];
const ACC = ['#ffd23a', '#ff5a8a', '#46c8e8', '#9a6aff', '#58d058', '#ff8a2a', '#f4f0e8', '#e8453c', '#2ab8a0', '#b8e04a'];
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

// A frame being drawn: points of colour, then a dark outline round everything.
class Pix {
  constructor(w = 32, h = 32) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); this.ox = 0; this.oy = 0; }
  px(x, y, c) { x = Math.round(x + this.ox); y = Math.round(y + this.oy); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); }
  ell(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x - cx) / (rx + 0.35)) ** 2 + ((y - cy) / (ry + 0.35)) ** 2 <= 1) this.px(x, y, c); }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.d[y * this.w + x]; }
  outline(c = INK) { const add = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.get(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => this.get(x + a, y + b))) add.push([x, y]); for (const [x, y] of add) this.d[y * this.w + x] = c; }
  paint(ctx, at) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = this.d[y * this.w + x]; if (c) { ctx.fillStyle = c; ctx.fillRect(at + x, y, 1, 1); } } }
}
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function sheet(draw, frames = 2, glowDraw = null) {
  const c = make(32 * frames, 32), g = make(32 * frames, 32), ctx = c.getContext('2d'), gctx = g.getContext('2d');
  for (let f = 0; f < frames; f++) { const P = new Pix(); draw(P, f); P.outline(); P.paint(ctx, f * 32); if (glowDraw) { const Q = new Pix(); glowDraw(Q, f); Q.paint(gctx, f * 32); } }
  return { c, g };
}
const META = (frames, anims, extra = {}) => ({ frameW: 32, frameH: 32, count: frames, pxPerUnit: 16, anchorX: 16, baseline: 30, anims, ...extra });
const kept = new Map();
function register(id, s, anims) { if (!kept.has(id)) { addSheet(id, s.c, s.g, META(s.c.width / 32, anims)); kept.set(id, s.c); } return id; }
const IDLE_WALK = { idle: { frames: [0, 0, 1, 1], fps: 3 }, walk: { frames: [0, 1], fps: 6 } };

// ── people ──
function drawPerson(P, f, kind, L) {
  const skin = SKIN[L.s % SKIN.length], hair = HAIR[L.h % HAIR.length], shirt = SHIRT[L.sh % SHIRT.length], pants = PANTS[L.pa % PANTS.length], acc = ACC[L.ac % ACC.length], tw = [4, 5, 5][L.b % 3];
  const lx = 16 - tw, rx = 16 + tw - 1, up = f ? 1 : 0;
  // legs and boots, one lifted in the second frame
  P.rect(12, 23, 3, 6 - up, pants); P.rect(17, 23, 3, 6, pants); P.rect(11 + up, 29 - up, 4, 2, '#4a2e22'); P.rect(17, 29, 4, 2, '#4a2e22');
  // arms behind, torso, then the front
  P.rect(lx - 1, 15 + up, 2, 7, shade(shirt, 0.85)); P.rect(rx, 15 + (f ? 0 : 1), 2, 7, shade(shirt, 0.85)); P.rect(lx - 1, 22 + up, 2, 2, skin); P.rect(rx, 22 + (f ? 0 : 1), 2, 2, skin);
  P.rect(lx, 14, tw * 2, 9, shirt); P.rect(lx, 22, tw * 2, 1, shade(shirt, 0.72)); P.rect(15, 13, 2, 2, shade(skin, 0.9));
  if (kind === 'dweller') { P.rect(14, 16, 4, 7, '#f4efe0'); P.rect(15, 19, 2, 2, acc); P.rect(14, 16, 1, 1, '#d8d0c0'); P.rect(17, 16, 1, 1, '#d8d0c0'); }
  else if (kind === 'painter') { for (const [x, y, c] of [[lx + 1, 17, '#ff4fa3'], [rx - 2, 19, '#49c8ff'], [lx + 3, 21, '#ffd23a'], [rx - 1, 16, '#58d058']]) P.px(x, y, c); P.rect(lx, 18, tw * 2, 1, shade(shirt, 0.82)); }
  else { P.rect(lx, 14, tw * 2, 2, acc); P.rect(lx + 1, 16, 2, 2, acc); P.rect(15, 17, 2, 6, shade(shirt, 0.82)); for (let y = 18; y < 23; y += 2) P.px(16, y, acc); }
  // the head
  P.rect(12, 6, 8, 8, skin); P.rect(12, 13, 8, 1, shade(skin, 0.92)); P.px(14, 10, INK); P.px(17, 10, INK); P.px(13, 11, shade(skin, 1.0) === skin && L.s < 3 ? '#f0a0a0' : shade(skin, 0.8)); P.px(18, 11, L.s < 3 ? '#f0a0a0' : shade(skin, 0.8)); P.rect(15, 12, 2, 1, '#a04a4a');
  // hair
  const hs = L.hs % 5;
  if (hs !== 4) { P.rect(12, 5, 8, 3, hair); P.px(12, 8, hair); P.px(19, 8, hair); }
  if (hs === 1) { P.rect(11, 6, 2, 11, hair); P.rect(19, 6, 2, 11, hair); P.rect(12, 8, 1, 2, hair); P.rect(19, 8, 1, 2, hair); }
  if (hs === 2) { P.rect(14, 3, 4, 3, hair); P.rect(15, 2, 2, 1, hair); }
  if (hs === 3) { P.ell(15.5, 6.5, 6, 3.6, hair); P.rect(10, 8, 2, 3, hair); P.rect(20, 8, 2, 3, hair); }
  if (hs === 4) { P.rect(12, 7, 8, 1, hair); P.px(12, 8, hair); P.px(19, 8, hair); }
  // hats
  const hat = L.hat;
  if (hat === 1) { P.rect(13, 3, 6, 4, '#e8c870'); P.rect(13, 5, 6, 1, acc); P.rect(8, 7, 16, 1, '#d8b050'); }
  else if (hat === 2) { P.rect(12, 4, 8, 4, acc); P.rect(17, 7, 5, 1, shade(acc, 0.75)); P.px(15, 3, shade(acc, 0.8)); }
  else if (hat === 3) { P.ell(15.5, 5, 5.5, 2.4, acc); P.rect(15, 2, 2, 1, shade(acc, 0.7)); }
  else if (hat === 4) { P.rect(12, 5, 8, 3, acc); P.rect(20, 7, 2, 3, acc); P.px(21, 10, shade(acc, 0.8)); for (const x of [13, 16, 18]) P.px(x, 6, '#fff'); }
  else if (hat === 5) { for (let y = 0; y < 7; y++) { const h = 1 + y * 0.75; P.rect(Math.round(15.5 - h), y, Math.round(h * 2), 1, acc); } P.rect(10, 7, 12, 1, shade(acc, 0.75)); P.px(15, 3, '#ffe27a'); P.px(16, 3, '#ffe27a'); }
  else if (hat === 6) { P.rect(12, 5, 8, 1, '#4aa84a'); [[13, '#ff5a8a'], [15, '#ffd23a'], [17, '#fff'], [19, '#9a6aff']].forEach(([x, c]) => { P.px(x, 4, c); P.px(x, 5, c); }); }
  // what they carry, in the right hand
  if (kind === 'dweller') { P.rect(21, 22, 6, 4, '#a8743c'); P.rect(21, 24, 6, 1, '#7a5028'); P.rect(21, 20, 6, 2, '#5aa84e'); [[22, '#ff5a8a'], [24, '#ffd23a'], [26, '#9a6aff'], [23, '#fff']].forEach(([x, c], i) => P.px(x, 19 + (i % 2), c)); }
  else if (kind === 'painter') { P.rect(22, 14 + (f ? 1 : 0), 1, 9, '#8a5a34'); P.rect(21, 12 + (f ? 1 : 0), 3, 3, acc); P.px(22, 11 + (f ? 1 : 0), shade(acc, 1.15)); }
  else { P.rect(22, 17, 4, 7, '#f4efe0'); P.rect(22, 19, 4, 1, '#e8453c'); P.rect(23, 21, 2, 1, '#a89a7a'); P.rect(23, 23, 2, 1, '#a89a7a'); }
}
export function personSheet(person) { const L = person.look; return sheet((P, f) => drawPerson(P, f, person.kind, L)); }
export const personKey = (p) => 'folk_' + p.kind + '_' + Object.values(p.look).join('-');
export function personId(p) { return register(personKey(p), personSheet(p), IDLE_WALK); }
export function personCanvas(p) { personId(p); return kept.get(personKey(p)); }

// ── animals ──
const CAT = [['#e89a4a', '#b8602a'], ['#8a8a96', '#5a5a66'], ['#3a3440', '#24202a'], ['#f4f0e8', '#3a3440']], DOG = [['#b07840', '#7a4a22'], ['#3a3440', '#24202a'], ['#f0e8d8', '#8a5a34'], ['#e8b860', '#b07830']];
const BUTTER = [['#f08a24', '#3a2a2a'], ['#4a8af0', '#1c2a5a'], ['#f2d84a', '#8a5a1a']];
export const VARIANTS = { cat: CAT.length, dog: DOG.length, butterfly: BUTTER.length, goat: 6 };
function drawAnimal(P, f, kind, v) {
  const o = f ? 1 : 0;
  switch (kind) {
    case 'rabbit': P.oy = 7 - o * 0; P.ell(12, 17 - o, 6, 4, '#c8a078'); P.ell(11, 19 - o, 3, 2, '#f0e0c8'); P.ell(19, 14 - o, 3.5, 3, '#c8a078'); P.rect(18, 6 - o, 2, 7, '#c8a078'); P.rect(21, 7 - o + (f ? 1 : 0), 2, 6, '#b88c68'); P.px(18.5, 8 - o, '#e8a0a8'); P.ell(6, 16 - o, 2, 2, '#fff'); P.px(20, 13 - o, INK); P.px(22, 15 - o, '#e07a8a'); P.rect(9, 21 - o, 4, 2, '#b88c68'); P.rect(17, 21, 3, 2, '#b88c68'); break;
    case 'hedgehog': P.oy = 8; P.ell(13, 17, 8, 5, '#6a4a38'); for (let i = 0; i < 14; i++) P.px(7 + (i * 5) % 14, 12 + ((i * 3) % 5), '#a07850'); P.ell(21, 19, 3, 2.5, '#e8c8a0'); P.px(24, 19, INK); P.px(22, 18, INK); P.rect(9, 22, 3, 1 + o, '#c8a078'); P.rect(17, 22, 3, 1 + (1 - o), '#c8a078'); break;
    case 'duck': P.oy = 6; P.ell(13, 17, 6.5, 4, '#f2f0e8'); P.ell(12, 17, 4, 2, '#d8d4c8'); P.rect(18, 8 - o, 5, 5, '#2a8a5a'); P.rect(18, 13, 5, 1, '#fff'); P.rect(22, 10, 3, 2, '#f0a020'); P.px(21, 9 - o, INK); P.rect(11 + o, 21, 2, 2, '#e88a20'); P.rect(15 - o, 21, 2, 2, '#e88a20'); P.rect(5, 15, 3, 2, '#f2f0e8'); break;
    case 'tortoise': P.oy = 8; P.ell(14, 16, 8, 5.5, '#6a8a3a'); P.ell(14, 15, 5, 3, '#9ab85a'); for (const [x, y] of [[11, 14], [14, 12], [17, 14], [13, 17], [16, 17]]) P.px(x, y, '#4a6a2a'); P.ell(23, 19 + o, 2.5, 2, '#a8b060'); P.px(24, 18 + o, INK); P.rect(8, 21, 3, 2, '#8a9a50'); P.rect(17, 21, 3, 2, '#8a9a50'); break;
    case 'cat': { const [c, d] = CAT[v % CAT.length]; P.oy = 7; P.ell(13, 17, 6.5, 3.5, c); P.ell(20, 13, 3.6, 3.2, c); P.px(18, 9, c); P.px(18, 10, c); P.px(22, 9, c); P.px(22, 10, c); P.px(18, 9, d); P.px(22, 9, d); P.rect(5 + o, 9, 2, 9, c); P.rect(5 + o, 8, 2, 1, d); for (const x of [10, 13, 16]) P.rect(x, 14, 1, 3, d); P.px(19, 12, '#58d058'); P.px(22, 12, '#58d058'); P.px(21, 14, '#f08aa0'); if (v % CAT.length === 3) { P.ell(21, 15, 2, 1.5, '#fff'); P.rect(10, 19, 5, 2, '#fff'); } P.rect(9, 21, 2, 2 - o, c); P.rect(11, 21, 2, 2, c); P.rect(16, 21, 2, 2 - (1 - o), c); P.rect(18, 21, 2, 2, c); break; }
    case 'dog': { const [c, d] = DOG[v % DOG.length]; P.oy = 5; P.ell(13, 16, 7.5, 4, c); P.ell(21, 11, 3.6, 3.2, c); P.rect(22, 12, 4, 3, shade(c, 1.12)); P.px(25, 12, INK); P.px(21, 9, INK); P.rect(18, 9, 2, 5, d); P.rect(4, 10 - o, 2, 6, c); P.px(24, 15, '#f08aa0'); P.rect(8, 19, 2, 5 - o, c); P.rect(11, 19, 2, 5 - (1 - o), c); P.rect(16, 19, 2, 5 - o, c); P.rect(19, 19, 2, 5 - (1 - o), c); if (v % DOG.length === 2) { P.ell(11, 15, 2, 2, d); P.ell(16, 17, 1.5, 1.5, d); } break; }
    case 'goat': P.oy = 3; P.ell(12, 16, 7.5, 4.2, '#f0ece0'); P.ell(20, 10, 3.2, 3.2, '#f0ece0'); P.rect(22, 11, 3, 3, '#e0d8c4'); P.px(24, 12, INK); P.px(20, 9, INK); P.px(19, 5 - o, '#a89878'); P.px(18, 4 - o, '#a89878'); P.px(21, 5, '#a89878'); P.px(22, 4, '#a89878'); P.px(19, 7, '#d8d0bc'); P.px(24, 15, '#d8d0bc'); P.px(24, 16, '#d8d0bc'); P.rect(5, 12, 2, 2, '#f0ece0'); P.rect(7, 19, 2, 7 - o, '#d8d0bc'); P.rect(10, 19, 2, 7, '#d8d0bc'); P.rect(15, 19, 2, 7 - (1 - o), '#d8d0bc'); P.rect(18, 19, 2, 7, '#d8d0bc'); P.rect(9, 14, 5, 2, '#d8d0bc'); break;
    case 'deer': P.oy = 1; P.ell(12, 16, 7, 4, '#a8683c'); P.ell(11, 18, 4, 2, '#d8b088'); P.rect(18, 8, 3, 9, '#a8683c'); P.ell(21, 7, 3, 2.5, '#b87a48'); P.rect(23, 7, 3, 2, '#d8b088'); P.px(25, 7, INK); P.px(21, 6, INK); for (const [x, y] of [[8, 14], [11, 13], [14, 14], [16, 15]]) P.px(x, y, '#f0e0c8'); P.rect(5, 13, 2, 2, '#fff'); P.rect(7, 19, 1, 8 - o, '#7a4a22'); P.rect(10, 19, 1, 8, '#7a4a22'); P.rect(15, 19, 1, 8 - (1 - o), '#7a4a22'); P.rect(18, 19, 1, 8, '#7a4a22'); for (const [x, y] of [[19, 5], [19, 3], [18, 2], [20, 1], [22, 4], [23, 2], [24, 1], [22, 1]]) P.px(x, y, '#e8d8b0'); break; break;
    case 'butterfly': { const [a, b] = BUTTER[v % BUTTER.length]; P.oy = 5; P.rect(15, 10, 2, 7, '#3a2a2a'); P.px(14, 8, '#3a2a2a'); P.px(17, 8, '#3a2a2a'); if (!f) { P.ell(10, 11, 4.5, 4.5, a); P.ell(22, 11, 4.5, 4.5, a); P.ell(11, 17, 3, 3, shade(a, 0.85)); P.ell(21, 17, 3, 3, shade(a, 0.85)); for (const x of [9, 22]) P.px(x, 11, b); P.px(10, 9, '#fff'); P.px(21, 9, '#fff'); } else { P.ell(13, 11, 2.2, 5, a); P.ell(19, 11, 2.2, 5, a); P.px(13, 10, b); P.px(19, 10, b); } break; }
    case 'moth': P.oy = 5; P.rect(15, 10, 2, 7, '#6a5a48'); P.px(13, 8, '#8a7a68'); P.px(18, 8, '#8a7a68'); P.px(12, 7, '#8a7a68'); P.px(19, 7, '#8a7a68'); if (!f) { P.ell(10, 12, 5, 4, '#b8a888'); P.ell(22, 12, 5, 4, '#b8a888'); P.ell(10, 12, 2, 2, '#e8dcc0'); P.ell(22, 12, 2, 2, '#e8dcc0'); P.px(10, 12, '#5a4a38'); P.px(22, 12, '#5a4a38'); } else { P.ell(13, 12, 2.4, 5, '#b8a888'); P.ell(19, 12, 2.4, 5, '#b8a888'); } break;
    case 'ladybug': P.oy = 12; P.ell(16, 14, 4, 3, '#d8302a'); P.px(16, 11, INK); P.rect(16, 12, 1, 5, INK); for (const [x, y] of [[14, 13], [18, 13], [14, 15], [18, 15]]) P.px(x, y, INK); P.ell(20, 14, 1.4, 1.4, INK); P.px(14 - o, 17, INK); P.px(18 + o, 17, INK); break;
    case 'bee': P.oy = 8; P.ell(16, 14, 3.4, 2.6, '#f0c030'); P.rect(15, 12, 1, 5, INK); P.rect(18, 12, 1, 5, INK); P.ell(20, 14, 1.6, 1.6, '#3a2a2a'); P.px(22, 12, INK); P.px(22, 13, INK); P.rect(14, 16, 3, 1, '#3a2a2a'); if (!f) { P.ell(14, 10, 2.6, 1.6, '#d8ecff'); P.ell(18, 10, 2.6, 1.6, '#d8ecff'); } else { P.ell(14, 12, 1.4, 2.4, '#d8ecff'); P.ell(18, 12, 1.4, 2.4, '#d8ecff'); } break;
    case 'firefly': P.oy = 8; P.ell(18, 14, 2.4, 1.8, '#3a3a2a'); P.ell(13, 14, 2.4, 1.8, '#e8ff58'); P.px(21, 14, '#6a6a5a'); if (!f) { P.ell(17, 11, 2.2, 1.4, '#d8e8f0'); } else { P.ell(16, 12, 1.2, 2.2, '#d8e8f0'); } break;
    case 'snail': P.oy = 8; P.ell(13, 21, 6, 1.8, '#d8c8a0'); P.rect(19, 17, 2, 5, '#d8c8a0'); P.px(19, 16, '#d8c8a0'); P.px(21, 16 + o, '#d8c8a0'); P.ell(12, 18, 4.2, 4.2, '#c8783a'); P.ell(12, 18, 2.4, 2.4, '#e8a868'); P.px(12, 18, '#8a4a22'); break;
    case 'frog': P.oy = 7 - (f ? 1 : 0); P.ell(14, 19, 6.5, 3.6, '#4aa84a'); P.ell(14, 21, 4, 1.6, '#c8e890'); P.ell(20, 16, 3, 2.6, '#4aa84a'); P.rect(19, 13, 3, 2, '#5ac85a'); P.px(20, 14, '#fff'); P.px(21, 14, INK); P.rect(7, 21, 4, 2, '#3a8a3a'); P.rect(18, 22, 4, 1, '#3a8a3a'); P.px(22, 18, '#a83a3a'); break;
    case 'bird': P.oy = 6; P.ell(14, 17, 5.5, 4, '#6a8ac8'); P.ell(15, 19, 3, 2, '#e8e0d0'); P.ell(20, 13, 3, 3, '#6a8ac8'); P.rect(23, 13, 2, 1, '#f0a020'); P.px(21, 12, INK); P.rect(6, 17, 5, 2, '#4a68a8'); if (!f) P.ell(13, 15, 4, 2, '#4a68a8'); else { P.ell(12, 11, 2, 4, '#4a68a8'); } P.px(13, 21, '#a8683c'); P.px(16, 21, '#a8683c'); break;
    default: P.ell(16, 20, 5, 4, '#ccc');
  }
}
export function animalId(kind, variant = 0) {
  const id = `critter_${kind}_${variant}`, glowing = kind === 'firefly';
  if (!kept.has(id)) register(id, sheet((P, f) => drawAnimal(P, f, kind, variant), 2, glowing ? (P, f) => { P.oy = 8; P.ell(13, 14, 2.4, 1.8, '#e8ff58'); void f; } : null), { idle: { frames: [0, 0, 1, 1], fps: 3 }, walk: { frames: [0, 1], fps: 5 }, fly: { frames: [0, 1], fps: 9 } });
  return id;
}
// The goat is the game's own goat sprite (assets/sprites/goatN.png, frame 0), drawn into a portrait once the picture has loaded.
const goatPics = {};
function goatCanvas(v) {
  const n = 1 + (v % 6), have = goatPics[n]; if (have) return have.canvas;
  const canvas = document.createElement('canvas'); canvas.width = 64; canvas.height = 32; const img = new Image(); goatPics[n] = { canvas };
  img.onload = () => { const c = canvas.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(img, 0, 0, 30, 24, 1, 5, 30, 24); c.drawImage(img, 0, 0, 30, 24, 33, 5, 30, 24); };
  img.src = new URL('../assets/sprites/goat' + n + '.png', import.meta.url).href; return canvas;
}
export const animalCanvas = (kind, v = 0) => (kind === 'goat' ? goatCanvas(v) : kept.get(animalId(kind, v)));
export const FLYERS = new Set(['butterfly', 'moth', 'bee', 'firefly', 'bird']);

// ── flowers ──
function stem(P, x, top, base, col = '#3a8a3a') { P.rect(x, top, 1, base - top, col); }
function drawFlower(P, f, kind) {
  const s = f ? 1 : 0, g = '#3a8a3a', g2 = '#5ab84e', base = 29;
  const bloom = {
    mint() { for (const [x, y] of [[8, 24], [14, 22], [20, 24], [11, 26], [17, 26], [23, 27]]) { P.ell(x, y, 3, 2.4, g2); P.ell(x - 1, y - 1, 1.6, 1.2, '#8ad870'); } for (const x of [12, 19]) P.px(x + s, 20, '#d8c8f0'); },
    sage() { for (const [x, y] of [[9, 25], [15, 23], [21, 25], [12, 27], [19, 27]]) P.ell(x, y, 3, 2, '#8aa88a'); for (const x of [10, 16, 22]) { stem(P, x, 17, 25, '#6a8a6a'); P.rect(x - 1 + s, 14, 2, 4, '#8a6ad0'); P.px(x + s, 13, '#b89af0'); } },
    lavender() { for (const x of [8, 12, 16, 20, 24]) { stem(P, x, 18, base); const h = 10 + (x % 3) * 2; P.rect(x - 1 + s, 29 - h - 8, 2, 8, '#8a5ad8'); P.px(x + s, 29 - h - 9, '#b89af0'); P.px(x - 1 + s, 29 - h - 6, '#6a3ab8'); } },
    foxgloves() { for (const [x, h] of [[10, 20], [16, 24], [22, 18]]) { stem(P, x, 29 - h, base); for (let i = 0; i < 5; i++) { const y = 29 - h + 1 + i * 3; P.rect(x - 2 + s * (i > 2 ? 1 : 0), y, 2, 2, '#e8609a'); P.rect(x + 1 + s * (i > 2 ? 1 : 0), y + 1, 2, 2, '#f08ab8'); P.px(x + 1, y + 2, '#a8304a'); } P.px(x + s, 29 - h - 1, '#f08ab8'); } },
    bluebells() { for (const [x, h] of [[9, 16], [16, 20], [23, 15]]) { stem(P, x, 29 - h, base); P.rect(x + 1, 29 - h, 3 + s, 1, g); for (let i = 0; i < 3; i++) { const bx = x + 1 + i + s, by = 29 - h + 1 + i * 3; P.rect(bx, by, 3, 3, '#4a78e8'); P.px(bx + 1, by + 3, '#2a48a8'); P.px(bx, by, '#8aa8ff'); } } },
    glowlilies() { for (const [x, h] of [[9, 8], [16, 11], [23, 7]]) { stem(P, x, 29 - h, base, '#2a8a7a'); P.ell(x, 28 - h, 4, 2.6, '#7af0f0'); P.ell(x, 27 - h, 2.4, 1.8, '#fff'); P.rect(x - 4 + s, 27 - h, 1, 3, '#7af0f0'); P.rect(x + 3 - s, 27 - h, 1, 3, '#7af0f0'); } P.ell(12, 28, 4, 1.2, '#2a8a7a'); P.ell(21, 28, 4, 1.2, '#2a8a7a'); },
    caveroses() { for (const [x, h] of [[9, 12], [17, 16], [24, 11], [13, 8]]) { stem(P, x, 29 - h, base, '#2a6a2a'); P.px(x - 2, 29 - h / 2, g2); P.px(x + 2, 29 - h / 2 + 2, g2); P.ell(x + s * 0.6, 28 - h, 3.2, 3, '#c8283a'); P.ell(x + s * 0.6, 28 - h, 1.6, 1.4, '#f05a6a'); P.px(x + s * 0.6, 28 - h, '#8a1a2a'); } },
    orchids() { for (const [x, h] of [[10, 19], [17, 22], [23, 17]]) { stem(P, x, 29 - h, base, '#4a9a5a'); for (let i = 0; i < 3; i++) { const bx = x + s * (i > 0 ? 1 : 0) - 1, by = 29 - h + i * 4; P.ell(bx - 1, by + 1, 1.8, 1.5, '#f4eaff'); P.ell(bx + 3, by + 1, 1.8, 1.5, '#f4eaff'); P.ell(bx + 1, by + 3, 1.4, 1.4, '#d83aa8'); P.px(bx + 1, by + 1, '#ffd23a'); } } },
    poppies() { for (const [x, h] of [[9, 13], [16, 17], [23, 12]]) { stem(P, x, 29 - h, base, '#4a8a2a'); P.ell(x - 1 + s, 28 - h, 3, 3.2, '#ffd23a'); P.ell(x + 2 + s, 28 - h, 3, 3.2, '#ffc020'); P.ell(x + 0.5 + s, 28 - h, 1.8, 1.8, '#ff8a2a'); P.px(x + 0.5 + s, 28 - h, '#3a2a1a'); } },
  }[kind];
  if (kind === 'mint' || kind === 'sage') bloom(); else { P.ell(16, 28, 9, 1.6, '#2e7a32'); bloom(); }
}
export function flowerId(kind) {
  const id = 'flower_' + kind, glowing = kind === 'glowlilies';
  if (!kept.has(id)) register(id, sheet((P, f) => drawFlower(P, f, kind), 2, glowing ? (P, f) => { const v = new Pix(); drawFlower(v, f, kind); for (let i = 0; i < v.d.length; i++) if (v.d[i] === '#7af0f0' || v.d[i] === '#fff') P.d[i] = '#aaffff'; } : null), { idle: { frames: [0, 0, 1, 1], fps: 1.3 } });
  return id;
}
export const flowerCanvas = (kind) => kept.get(flowerId(kind));
