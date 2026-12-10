// The outdoor rooms of area four. They are carved the same way as the rooms of area three (src/area3/pieces.js:
// read the top of that file for what a room may use), and strung into legs by the same generator (src/area3/gen3.js).
// A leg here is one level of the land: open air high above the path, and the ground of the level above as its roof.
// Each room names its scenery (`feat`s) for the dungeon's own drawing code.
import { stand, bridge, pick, HEAD } from '../area3/pieces.js';

const SKY = 9;                                                 // open blocks above an outdoor path
const ragged = (r, n, lo, hi) => { const out = []; let v = lo; for (let k = 0; k < n; k++) { v = Math.max(lo, Math.min(hi, v + (r() < 0.5 ? -1 : 1) * (r() < 0.55 ? 1 : 0))); out.push(v); } return out; };

// ───────── the Tangled Wood ─────────
export const WOOD = {
  // a path through the trees, over a low mound or two
  trail(L, a, y, r) {
    const w = pick(r, 13, 19), mound = r() < 0.7 ? pick(r, 3, w - 9) : -1;
    for (let k = 0; k < w; k++) {
      const m = k - mound, h = mound < 0 || m < 0 || m > 5 ? y : y + [0.5, 1, 1, 1, 0.5, 0][m];
      L.air(a + k, a + k, Math.ceil(h), y + SKY); stand(L, a + k, h, 3);
      if (k > 0 && k < w - 1 && h === y) L.place(a + k, y, 7);
    }
    for (let i = a + 2; i < a + w - 2; i += pick(r, 4, 6)) L.feat('tree', i, y, { size: 1 + r() * 0.8, sort: pick(r, 0, 2) });
    L.feat('undergrowth', a, y, { i1: a + w - 1 });
    return { w, y };
  },

  // a clearing: tall sky, a ring of old stones, somewhere to rest or drink
  glade(L, a, y, r) {
    const w = pick(r, 17, 23), mid = a + Math.floor(w / 2);
    L.air(a, a + w - 1, y, y + SKY + 4);
    for (let i = a + 1; i < a + w - 1; i++) if (Math.abs(i - mid) > 2) L.place(i, y, 7);
    L.feat('fountain', mid - 1, y, { i1: mid + 1, spring: true });
    L.feat('glade', a, y, { i1: a + w - 1, top: y + SKY + 4 });
    for (const i of [a + 3, a + w - 4]) L.feat('stone', i, y, { tall: 2 + r() * 1.5 });
    return { w, y };
  },

  // a vast chasm with a fallen trunk across it: one log, or two that meet on a pillar of rock with a tree on it
  logchasm(L, a, y, r, o) {
    const w = pick(r, 30, 42), D = pick(r, 22, 30), kind = o.variant || (r() < 0.5 ? 'log' : 'pillar'), L0 = a + 4, R0 = a + w - 5;
    L.air(a, a + w - 1, y, y + SKY + 3);
    const left = ragged(r, D, 0, 3), right = ragged(r, D, 0, 3);
    for (let k = 0; k < D; k++) { const yy = y - D + k, flat = k >= D - 2; L.air(L0 + (flat ? 0 : left[k]), R0 - (flat ? 0 : right[k]), yy, yy); }
    L.trap({ kind: o.pit, i: L0 + 3, to: R0 - 3, y: y - D });
    L.carve(R0, R0, y - D, y); L.ladder(R0, y - D, y);            // a hanging vine up the far side, for anyone who falls
    L.feat('gulf', L0, y - D, { i1: R0, top: y, depth: D });
    L.feat('vine', R0, y - D, { top: y });
    if (kind === 'log') { L.plank(L0, R0 - 1, y); L.feat('log', L0 - 1, y, { i1: R0 }); }
    else {
      const cm = Math.floor((L0 + R0) / 2), yp = y - pick(r, 2, 4);
      L.rock(cm - 1, cm + 1, y - D, yp - 1); L.rock(cm - 2, cm + 2, yp - 2, yp - 1);
      bridge(L, L0, cm - 3, y, yp, 0, { log: true }); bridge(L, cm + 3, R0 - 1, yp, y, 0, { log: true });
      L.place(cm, yp, 5); L.feat('pillar', cm - 2, yp, { i1: cm + 2, base: y - D }); L.feat('tree', cm, yp, { size: 1.3, sort: 1 });
    }
    L.place(a + 1, y, 7); L.place(a + w - 3, y, 7);
    L.feat('mist', L0 + 2, y - D + 1, { i1: R0 - 2 });
    return { w, y };
  },

  // ledges down a cliff to a lower part of the wood, or vines up one
  cliff(L, a, y, r, o) {
    const up = (o.want || -1) > 0, n = pick(r, 3, 5); let i = a, h = y;
    L.air(i, i + 2, h, h + SKY); L.place(i + 1, h, 7); i += 3;
    for (let k = 0; k < n; k++) {
      const d = pick(r, 2, 4), len = pick(r, 3, 5), to = h + (up ? d : -d);
      if (up) { L.air(i, i + len - 1, to, to + SKY); L.carve(i, i, h, to - 1); L.ladder(i, h, to); L.feat('vine', i, h, { top: to }); }      // a vine up the face
      else L.air(i, i + len - 1, to, h + SKY);
      for (let q = up ? 1 : 0; q < len; q++) stand(L, i + q, to, 3);
      L.place(i + len - 1, to, 6, k % 2 === 1);
      L.feat('ledge', i, to, { i1: i + len - 1, drop: d, up });
      i += len; h = to;
    }
    L.air(i, i + 2, h, h + SKY); L.place(i + 1, h, 7); i += 3;
    return { w: i - a, y: h };
  },

  // up a vine into the branches, along them, and down again. The path below goes on as well.
  canopy(L, a, y, r) {
    const w = pick(r, 16, 24), up = pick(r, 5, 7), i0 = a + 2, i1 = a + w - 3;
    L.air(a, a + w - 1, y, y + up + HEAD + 2);
    L.ladder(i0, y, y + up); L.ladder(i1, y, y + up);
    const gap = pick(r, i0 + 4, i1 - 6);                        // one hop between two branches
    for (let i = i0 + 1; i < i1; i++) if (i !== gap && i !== gap + 1) { L.put(i, y + up - 1, '-'); if ((i - i0) % 3 === 0) L.place(i, y + up, HEAD, true); }
    for (let i = a + 4; i < a + w - 4; i += 3) L.place(i, y, 5);
    L.feat('trunk', i0, y, { top: y + up + HEAD + 2 }); L.feat('trunk', i1, y, { top: y + up + HEAD + 2 });
    L.feat('branch', i0 + 1, y + up, { i1: gap - 1 }); L.feat('branch', gap + 2, y + up, { i1: i1 - 1 });
    L.feat('leaves', a, y + up + 2, { i1: a + w - 1 });
    return { w, y };
  },

  // a hollow under the roots of a great tree: low, dark, and lit by glowing caps
  hollow(L, a, y, r) {
    const w = pick(r, 10, 14);
    L.air(a, a + w - 1, y, y + 3); L.air(a + 2, a + w - 3, y + 4, y + 4);
    for (let i = a + 1; i < a + w - 1; i++) L.place(i, y, 4);
    L.nook(a + Math.floor(w / 2), y, r() < 0.5 ? -1 : 1, true);
    L.feat('hollow', a, y, { i1: a + w - 1, top: y + 5, cover: y + 8 });
    return { w, y };
  },

  // a stream to cross on stepping stones
  stream(L, a, y, r) {
    const pools = pick(r, 2, 3); let i = a;
    L.air(i, i + 2, y, y + SKY); i += 3;
    const from = i;
    for (let k = 0; k < pools; k++) {
      const gap = pick(r, 2, 3);
      L.air(i, i + gap + 1, y, y + SKY); L.air(i, i + gap - 1, y - 2, y - 1); L.ladder(i + gap - 1, y - 2, y);
      L.trap({ kind: 'water', i, to: i + gap - 2, y: y - 2 });
      L.place(i + gap, y, 7); i += gap + 2;
    }
    L.feat('water', from, y - 1, { i1: i - 3, stream: true });
    L.air(i, i + 1, y, y + SKY); i += 2;
    return { w: i - a, y };
  },

  // thorns and snares where the trees close in
  thicket(L, a, y, r, o) {
    const n = r() < 0.5 ? 2 : 1, w = n === 2 ? 15 : 10, high = 5;
    L.air(a, a + w - 1, y, y + high - 1);
    for (let k = 0; k < n; k++) { const kind = o.traps[Math.floor(r() * o.traps.length)], at = a + 4 + k * 5; L.trap({ kind, i: at, to: at + (kind === 'spikes' ? 1 : 0), y, roof: y + high, from: a, until: a + w - 1 }); }
    for (const i of [a + 1, a + w - 2]) L.place(i, y, high);
    L.feat('thicket', a, y, { i1: a + w - 1, top: y + high, cover: y + high + 1 });
    return { w, y };
  },

  // Under the wood: steps down a hole between the roots, a dark tunnel lit by hanging lanterns, with a wider den half way,
  // and then a rope ladder back up into the daylight ('up') or out at the foot of a cliff onto lower ground ('through').
  tunnel(L, a, y, r, o) {
    const D = pick(r, 8, 10), len = pick(r, 26, 38), high = 4, kind = o.variant || (r() < 0.5 ? 'up' : 'through'), f = y - D, i0 = a + 3, t0 = i0 + D, t1 = t0 + len - 1;
    L.air(a, a + 2, y, y + SKY); L.place(a + 1, y, 7);
    for (let k = 0; k < D; k++) { const h = y - 1 - k; if (k < 5) L.air(i0 + k, i0 + k, h, y + SKY); else L.air(i0 + k, i0 + k, h, h + high - 1); }      // the way down: one block a step, open to the sky until the earth closes over
    const den = t0 + Math.floor(len / 2) - 4, roof = ragged(r, len, 0, 1);
    for (let i = t0; i <= t1; i++) {
      const inDen = i >= den && i < den + 9, top = f + high - 1 + (inDen ? 2 : D >= 9 ? roof[i - t0] : 0);
      L.air(i, i, f, top);
      if (!inDen && (i - t0) % 9 === 6 && i < t1 - 2) { stand(L, i, f + 0.5, 2); stand(L, i + 1, f + 0.5, 2); }                     // a root to step over
      else if ((i - t0) % 2 === 0) L.place(i, f, inDen ? 6 : high, false);
      if ((i - t0) % 8 === 3) L.feat('lamp', i, top, { hang: inDen ? 1.6 : 0.9, lantern: true });
    }
    L.nook(den + 4, f, r() < 0.5 ? -1 : 1, true);
    L.feat('tunnel', i0 + 5, f, { i1: t1, top: f + high + 2, cover: y - 1, den, mouth: i0 });
    if (kind === 'up') {
      L.carve(t1, t1, f, y); L.ladder(t1, f, y);
      L.air(t1 + 1, t1 + 3, y, y + SKY); L.place(t1 + 2, y, 7);
      L.feat('vine', t1, f, { top: y });
      return { w: t1 + 4 - a, y };
    }
    L.air(t1 + 1, t1 + 4, f, f + SKY); L.place(t1 + 2, f, 7);
    return { w: t1 + 5 - a, y: f };
  },

  // A cavern under the great trees: down a rope ladder into the dark, across a wide chamber held up by roots, with a pool
  // in the middle and lanterns all the way, and up a ladder at the far end.
  cavern(L, a, y, r) {
    const D = pick(r, 11, 13), w = pick(r, 30, 40), high = 7, f = y - D, c0 = a + 3, c1 = c0 + w - 1, mid = c0 + Math.floor(w / 2), roof = ragged(r, w, 0, 2);
    L.air(a, a + 2, y, y + SKY); L.place(a + 1, y, 7);
    for (let i = c0; i <= c1; i++) L.air(i, i, f, f + high - 3 + roof[i - c0]);
    L.carve(c0, c0, f, y); L.ladder(c0, f, y); L.carve(c1, c1, f, y); L.ladder(c1, f, y);
    for (let i = mid - 2; i <= mid + 1; i++) L.air(i, i, f - 2, f - 1);                                                                // the pool: two blocks deep, with a way out
    L.ladder(mid + 1, f - 2, f); L.trap({ kind: 'water', i: mid - 2, to: mid, y: f - 2 });
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const i = mid + s * (7 + k); stand(L, i, f + (k === 1 ? 1 : 0.5), 2); }      // a mound either side of it
    for (let i = c0 + 2; i < c1 - 1; i += 2) if (Math.abs(i - mid) > 3) L.place(i, Math.abs(Math.abs(i - mid) - 8) <= 1 ? f + 1 : f, 5, false);
    for (let i = c0 + 4; i < c1; i += 8) L.feat('lamp', i, f + high - 3 + roof[i - c0], { hang: 1.4 + r(), lantern: true });
    L.nook(c0 + 1, f, -1, true); L.nook(c1 - 1, f, 1, true);
    L.feat('tunnel', c0 + 1, f, { i1: c1 - 1, top: f + high, cover: y - 1, den: c0 + 1, wide: true });
    L.feat('vine', c0, f, { top: y }); L.feat('vine', c1, f, { top: y });
    L.air(c1 + 1, c1 + 3, y, y + SKY); L.place(c1 + 2, y, 7);
    return { w: c1 + 4 - a, y };
  },

  // ── for the legs of a floor that lie deep underground (`deepFrom` in the recipe). The rooms above work there too: with no sky they are caves. ──
  // A forest that grows in the dark: a great cavern with a rolling floor, tall pale trees that glow, a pool, lanterns on posts
  // and on long chains, and two old trunks with a bough between them to climb along.
  underwood(L, a, y, r) {
    const w = pick(r, 60, 84), high = pick(r, 18, 22), roof = ragged(r, w, 0, 3), top = (k) => y + high - 1 - (k < 3 || k > w - 4 ? 8 - Math.min(k, w - 1 - k) * 2 : roof[k]);
    for (let k = 0; k < w; k++) L.air(a + k, a + k, y, top(k));
    const flat = new Array(w).fill(true), mound = (m) => { [0.5, 1, 1, 1, 0.5].forEach((d, j) => { stand(L, a + m + j, y + d, 3); flat[m + j] = false; }); L.place(a + m + 2, y + 1, 7); };
    mound(pick(r, 5, 8)); mound(w - 10);
    const pool = Math.floor(w * 0.36); L.air(a + pool, a + pool + 2, y - 1, y - 1); L.trap({ kind: 'water', i: a + pool, to: a + pool + 2, y: y - 1 }); for (let j = -1; j <= 3; j++) flat[pool + j] = false;      // shallow: one step in and one step out, either way
    const t0 = Math.floor(w * 0.5), t1 = t0 + pick(r, 9, 12), up = 6;                    // the bough
    L.ladder(a + t0, y, y + up); L.ladder(a + t1, y, y + up);
    for (let i = t0 + 1; i < t1; i++) { L.put(a + i, y + up - 1, '-'); if ((i - t0) % 3 === 0) L.place(a + i, y + up, HEAD, true); }
    L.feat('trunk', a + t0, y, { top: top(t0) - 1, under: true }); L.feat('trunk', a + t1, y, { top: top(t1) - 1, under: true }); L.feat('branch', a + t0 + 1, y + up, { i1: a + t1 - 1 });
    for (let k = 2; k < w - 2; k += 2) if (flat[k] && k !== t0 && k !== t1) L.place(a + k, y, 7);
    for (let k = 4; k < w - 4; k += pick(r, 4, 6)) if (flat[k] && Math.abs(k - t0) > 1 && Math.abs(k - t1) > 1) L.feat('tree', a + k, y, { size: 1.3 + r() * 0.9, sort: r() < 0.25 ? 1 : 0 });
    for (let k = 7; k < w - 6; k += 11) { if (flat[k]) L.feat('lamppost', a + k, y, {}); const j = k + 5; if (j < w - 4) L.feat('lamp', a + j, top(j), { hang: 3 + r() * 3, lantern: true }); }
    L.feat('underwood', a, y, { i1: a + w - 1, top: y + high });
    return { w, y };
  },

  // A burial ground in the underground forest: rows of old stones on a low rise, an iron fence and a gate, a crypt at the back,
  // dead trees, candles, and lanterns that burn cold.
  graveyard(L, a, y, r) {
    const w = pick(r, 36, 48), high = pick(r, 11, 13), roof = ragged(r, w, 0, 2), top = (k) => y + high - 1 - (k < 3 || k > w - 4 ? 6 - Math.min(k, w - 1 - k) * 2 : roof[k]);
    for (let k = 0; k < w; k++) L.air(a + k, a + k, y, top(k));
    const m = Math.floor(w / 2) - 5, rise = [0.5, 1, 1, 1, 1.5, 2, 2, 1.5, 1, 1, 0.5];          // the rise the oldest stones stand on
    rise.forEach((d, j) => stand(L, a + m + j, y + d, 3));
    L.place(a + m + 5, y + 2, 7); L.place(a + m + 2, y + 1, 7); L.place(a + m + 9, y + 1, 7);
    for (let k = 2; k < w - 2; k += 2) if (k < m - 1 || k > m + rise.length) L.place(a + k, y, 7);
    const ground = (k) => (k >= m && k < m + rise.length ? y + rise[k - m] : y);
    for (let k = 4; k < w - 3; k += pick(r, 2, 3)) { const g = ground(k); if (g === Math.floor(g)) L.feat('grave', a + k, g, { sort: pick(r, 0, 4), candle: r() < 0.3 }); }
    L.feat('crypt', a + (r() < 0.5 ? 6 : w - 12), y, {});
    L.feat('gate', a + 2, y, {}); L.feat('gate', a + w - 3, y, {});
    L.feat('fence', a + 3, y, { i1: a + m - 1 }); L.feat('fence', a + m + rise.length, y, { i1: a + w - 4 });
    for (const k of [pick(r, 9, 12), w - pick(r, 10, 13)]) L.feat('tree', a + k, y, { size: 1.5, sort: 3 });
    for (let k = 6; k < w - 5; k += 12) L.feat('lamp', a + k, top(k), { hang: 2.5 + r() * 2.5, lantern: true, cold: true });
    L.feat('graveyard', a, y, { i1: a + w - 1, top: y + high });
    return { w, y };
  },

  // the heart of the wood, where its lord waits: a wide clearing under one enormous tree
  arena(L, a, y, r, o) {
    const w = 30, deep = !!(o && o.deep);             // deep underground it is a hall of the dark forest, taller, with the great tree inside it
    L.air(a, a + w - 1, y, y + (deep ? 21 : 15));
    L.place(a + 2, y, 7);
    L.feat('greattree', a + 23, y, { top: y + 15 }); L.feat('glade', a, y, { i1: a + w - 1, top: y + 15 }); if (deep) for (const i of [4, 12, 19]) L.feat('lamp', a + i, y + 21, { hang: 5 + i % 3, lantern: true });
    for (const i of [a + 5, a + 11, a + 17]) L.feat('stone', i, y, { tall: 3 });
    return { w, y };
  },
};

// ───────── the Wave Rock Desert ─────────
// The shapes of the land are the wood's (a trail is a path over dunes here, a glade an oasis, a log chasm a canyon with a
// bridge of rock: src/area4/desert4.js draws them so), with two rooms of its own.
export const DESERT = {
  trail: WOOD.trail, glade: WOOD.glade, logchasm: WOOD.logchasm, cliff: WOOD.cliff, stream: WOOD.stream, hollow: WOOD.hollow,
  tunnel: WOOD.tunnel, cavern: WOOD.cavern, underwood: WOOD.underwood, arena: WOOD.arena,

  // the great wave: a wall of banded rock that rises behind the path and curls right over it
  waverock(L, a, y, r) {
    const w = pick(r, 34, 44), crest = pick(r, 15, 18), lip = Math.floor(w * 0.22);
    for (let k = 0; k < w; k++) {
      if (k < lip) { L.air(a + k, a + k, y, y + SKY + 4); stand(L, a + k, y, 3); if (k > 0 && k % 2 === 0) L.place(a + k, y, 7); continue; }
      const t = (k - lip) / (w - 1 - lip), under = y + 4 + Math.round((1 - t) ** 1.7 * (crest - 6)), top = y + crest - Math.round(t * t * 2);      // 0 at the tip of the curl, 1 at its foot
      L.air(a + k, a + k, y, under - 1); stand(L, a + k, y, 3);
      L.feat('cover', a + k, y, { cover: top });
      if (k % 2 === 0 && k < w - 1) L.place(a + k, y, Math.min(7, under - y));
    }
    L.feat('waverock', a + lip, y, { i1: a + w - 1, top: y + crest });
    return { w, y };
  },

  // an old city of clay: rooms to walk through at street level, flat roofs above them reached by ladders, planks from roof to roof
  claycity(L, a, y, r, o) {
    const n = pick(r, 3, 4), tall = o.deep ? 15 : SKY + 7, houses = []; let i = a + 4;
    for (let h = 0; h < n; h++) { const hw = pick(r, 7, 10); houses.push({ i0: i, i1: i + hw - 1, two: hw >= 8 && r() < 0.65 }); i += hw + 3; }
    const w = i - a + 1;
    L.air(a, a + w - 1, y, y + tall);
    houses.forEach((hs, h) => {
      L.rock(hs.i0, hs.i1, y + 4, y + 4); L.ladder(hs.i0 - 1, y, y + 5);                      // the roof, and the ladder up to it
      if (h > 0) L.plank(houses[h - 1].i1 + 1, hs.i0 - 2, y + 5);                              // planks over the alley
      for (let k = hs.i0 + 1; k < hs.i1; k += 2) L.place(k, y, 4);
      for (let k = hs.i0 + 2; k < hs.i1; k += 3) L.place(k, y + 5, HEAD, true);
      if (hs.two) { L.rock(hs.i0 + 2, hs.i1 - 1, y + 9, y + 9); L.ladder(hs.i0 + 1, y + 5, y + 10); L.place(hs.i0 + 4, y + 10, HEAD, true); }
      L.feat('house', hs.i0, y, { i1: hs.i1, two: hs.two, deep: !!o.deep });
    });
    L.place(a + 1, y, 7); L.place(a + w - 2, y, 7);
    L.feat('claycity', a, y, { i1: a + w - 1, top: y + tall });
    return { w, y };
  },
};

// ───────── the Cloud Fields ─────────
// The land floats (the theme's `floating`): under a path only a few blocks of cloud are drawn, and sky below that.
// A feat with `soft: true` is somewhere soft to land: a fall of any height onto it is safe (gen3.js, grid.js).
// A `void` feat marks a gap that is open sky right down (its bottom is deep enough that nobody steps into it).
const DEEP = 9;
export const CLOUD = {
  // a small cloud that rises and sinks between two ledges and carries the adventurer (cloud4.js draws it)
  cloudlift(L, a, y, r, o) { return SPACE.rocklift(L, a, y, r, o); },
  // a springy cloud: whoever steps on it is thrown up to a high ledge (to the game a ladder that is climbed very fast)
  bounce(L, a, y, r) {
    const U = pick(r, 6, 10), w = pick(r, 12, 15), y1 = y + U;
    for (let k = a; k <= a + 4; k++) { L.air(k, k, y, y1 + SKY); stand(L, k, y, 3); }
    L.carve(a + 5, a + 5, y, y1 + SKY); L.ladder(a + 5, y, y1);
    for (let k = a + 6; k < a + w; k++) { L.air(k, k, y1, y1 + SKY); stand(L, k, y1, 3); if (k > a + 7 && k % 2 === 0 && k < a + w - 1) L.place(k, y1, 7); }
    L.place(a + 1, y, 7);
    L.feat('bounce', a + 5, y, { top: y1, lift: true, ride: true, bounce: true });
    return { w, y: y1 };
  },
  // a high thin walk with open sky right down under it: narrow slabs of cloud one block thick, short gaps to leap
  highwalk(L, a, y, r) {
    const n = pick(r, 3, 5), spans = []; let i = a + 3, h = y;
    for (let k = 0; k < n; k++) { const gap = k ? pick(r, 1, 2) : 0, pw = pick(r, 4, 8); if (k) h = Math.max(y - 1, Math.min(y + 2, h + pick(r, -1, 1))); spans.push({ i0: i + gap, i1: i + gap + pw - 1, h }); i += gap + pw; }
    const w = i - a + 3, end = spans[spans.length - 1].h;
    L.air(a, a + w - 1, y - 2, y + SKY + 3);
    for (let k = a; k < a + 3; k++) stand(L, k, y, 3);
    L.carve(a + 3, a + w - 4, y - DEEP - 2, y + 2);
    for (const s of spans) { for (let k = s.i0; k <= s.i1; k++) { L.rock(k, k, s.h - 1, s.h - 1); L.carve(k, k, s.h, y + SKY + 3); } if (s.i1 - s.i0 >= 4) L.place(s.i0 + 2, s.h, 7); }
    for (let k = a + w - 3; k < a + w; k++) { L.carve(k, k, end, y + SKY + 3); L.rock(k, k, end - 3, end - 1); }
    L.feat('highwalk', a + 3, y, { i1: a + w - 4, top: y + SKY }); L.feat('void', a + 3, y - DEEP - 2, { i1: a + w - 4 });
    return { w, y: end };
  },
  trail: WOOD.trail, glade: WOOD.glade, cliff: WOOD.cliff, stream: WOOD.stream, arena: WOOD.arena,

  // a bridge of rainbow over open sky
  rainbow(L, a, y, r) {
    const w = pick(r, 24, 36), L0 = a + 4, R0 = a + w - 5;
    L.air(a, a + w - 1, y, y + SKY + 3);
    for (let k = a; k < a + w; k++) if (k < L0 || k > R0) stand(L, k, y, 3);
    L.carve(L0, R0, y - DEEP, y - 1); L.plank(L0, R0, y);
    L.place(a + 1, y, 7); L.place(a + w - 2, y, 7);
    L.feat('log', L0 - 1, y, { i1: R0 }); L.feat('void', L0, y - DEEP, { i1: R0 });
    return { w, y };
  },

  // small clouds in a row with open sky between them, to leap from one to the next (a leap of three is only made on the level)
  cloudhop(L, a, y, r) {
    const n = pick(r, 4, 6), spans = []; let i = a + 3, h = y;
    for (let k = 0; k < n; k++) { const gap = pick(r, 2, 3), pw = pick(r, 3, 5); if (gap < 3) h = Math.max(y - 2, Math.min(y + 2, h + pick(r, -1, 1))); spans.push({ i0: i + gap, i1: i + gap + pw - 1, h }); i += gap + pw; }
    const last = spans[spans.length - 1], gap = pick(r, 2, 3), w = i - a + gap + 3, end = last.h;
    L.air(a, a + w - 1, y - 2, y + SKY + 3);
    for (let k = a; k < a + 3; k++) stand(L, k, y, 3);
    L.carve(a + 3, a + w - 4, y - DEEP - 2, y + 1);
    for (const s of spans) { for (let k = s.i0; k <= s.i1; k++) { L.rock(k, k, s.h - 2, s.h - 1); L.carve(k, k, s.h, y + SKY + 3); } L.place(s.i0 + 1, s.h, 7); }
    for (let k = a + w - 3; k < a + w; k++) { L.carve(k, k, end, y + SKY + 3); L.rock(k, k, end - 3, end - 1); }
    L.feat('cloudhop', a + 3, y, { i1: a + w - 4, top: y + SKY }); L.feat('void', a + 3, y - DEEP - 2, { i1: a + w - 4 });
    return { w, y: end };
  },

  // the edge of a cloud, and a long fall through the sky onto a deep one far below (a rope ladder hangs down for the way back)
  skyfall(L, a, y, r) {
    const w = pick(r, 18, 24), D = pick(r, 22, 34), f = y - D;
    L.air(a, a + w - 1, f, y + SKY);
    for (let k = a; k <= a + 4; k++) stand(L, k, y, 3);
    L.ladder(a + 2, f, y);
    for (let k = a; k < a + w; k++) stand(L, k, f, 3);
    for (let k = a + 8; k < a + w - 1; k += 2) L.place(k, f, 7);
    L.feat('skyfall', a + 5, f, { i1: a + w - 1, top: y, soft: true });
    return { w, y: f };
  },

  // a whirlwind: step into it and it carries you up to a higher cloud
  tornado(L, a, y, r) {
    const w = pick(r, 14, 18), U = pick(r, 9, 14);
    L.air(a, a + 4, y, y + U + SKY);
    for (let k = a; k <= a + 4; k++) stand(L, k, y, 3);
    L.ladder(a + 4, y, y + U);
    for (let k = a + 5; k < a + w; k++) { L.air(k, k, y + U, y + U + SKY); stand(L, k, y + U, 3); if (k > a + 6 && k % 2 === 0 && k < a + w - 1) L.place(k, y + U, 7); }
    L.place(a + 1, y, 7);
    L.feat('tornado', a + 4, y, { top: y + U, lift: true });
    return { w, y: y + U };
  },

  // a stretch under a thundercloud: rain, and lightning
  stormcell(L, a, y, r) {
    const w = pick(r, 22, 30), hump = pick(r, 6, w - 10);
    for (let k = 0; k < w; k++) { const m = k - hump, h = m < 0 || m > 4 ? y : y + [0.5, 1, 1, 1, 0.5][m]; L.air(a + k, a + k, Math.ceil(h), y + SKY + 2); stand(L, a + k, h, 3); if (k > 0 && k < w - 1 && h === y && k % 2 === 0) L.place(a + k, y, 7); }
    L.feat('storm', a, y, { i1: a + w - 1, top: y + SKY + 2 });
    return { w, y };
  },
};

// ───────── the Star Reaches ─────────
// Floating land again (see the Cloud Fields): asteroids to walk and leap along, trails of stars to cross on, small planets
// to climb over, and black holes that carry whoever steps in to another height (`lift`, as the whirlwind does).
export const SPACE = {
  trail: WOOD.trail, glade: WOOD.glade, cliff: WOOD.cliff, arena: WOOD.arena, asteroids: CLOUD.cloudhop, drift: CLOUD.skyfall,

  // a trail of stars across the dark, sagging a little, to another rock higher or lower
  startrail(L, a, y, r, o) {
    const w = pick(r, 26, 40), L0 = a + 3, R0 = a + w - 4, want = o.want || 0, y1 = y + (want > 0 ? pick(r, 1, 4) : want < 0 ? -pick(r, 1, 4) : 0), lo = Math.min(y, y1), hi = Math.max(y, y1);
    L.carve(L0, R0, lo - DEEP - 3, hi + SKY + 3);
    for (let k = a; k < L0; k++) { L.air(k, k, y, hi + SKY + 3); stand(L, k, y, 3); }
    for (let k = R0 + 1; k < a + w; k++) { L.air(k, k, y1, hi + SKY + 3); stand(L, k, y1, 3); }
    bridge(L, L0, R0, y, y1, pick(r, 1, 3), { star: true });
    L.place(a + 1, y, 7); L.place(a + w - 2, y1, 7);
    L.feat('void', L0, lo - DEEP - 3, { i1: R0 });
    return { w, y: y1 };
  },

  // a small planet: the path goes up over the top of it and down the other side
  planet(L, a, y, r) {
    const Rr = pick(r, 8, 11), half = Rr - 2, w = half * 2 + 7, cx = a + 3 + half, rim = Math.sqrt(Rr * Rr - half * half), top = Rr - rim;
    for (let k = 0; k < w; k++) {
      const i = a + k, d = Math.abs(i - cx), h = d > half ? y : y + Math.round(Math.sqrt(Rr * Rr - d * d) - rim);
      L.air(i, i, h, y + Math.ceil(top) + SKY); stand(L, i, h, 3);
    }
    L.place(a + 1, y, 7); L.place(cx, y + Math.round(top), 7); L.place(a + w - 2, y, 7);
    L.feat('planet', cx - half, y, { i1: cx + half, R: Rr, base: y + top - Rr, sort: pick(r, 0, 3) });
    return { w, y };
  },

  // a black hole: step in, and come out of another one higher up or lower down
  // a rock that rises and sinks between two ledges and carries the adventurer (to the game a ladder; space4.js draws the rock)
  rocklift(L, a, y, r, o) {
    const up = (o.want || 1) > 0, U = pick(r, 7, 12), w = pick(r, 13, 16), y1 = up ? y + U : y - U, lo = Math.min(y, y1), hi = Math.max(y, y1);
    for (let k = a; k <= a + 4; k++) { L.air(k, k, y, hi + SKY); stand(L, k, y, 3); }
    L.carve(a + 5, a + 5, lo, hi + SKY); L.ladder(a + 5, lo, hi);
    for (let k = a + 6; k < a + w; k++) { L.air(k, k, y1, hi + SKY); stand(L, k, y1, 3); if (k > a + 7 && k % 2 === 0 && k < a + w - 1) L.place(k, y1, 7); }
    L.place(a + 1, y, 7);
    L.feat('rocklift', a + 5, lo, { top: hi, lift: true, ride: true });
    return { w, y: y1 };
  },
  blackhole(L, a, y, r, o) {
    const up = (o.want || 1) > 0, U = pick(r, 10, 16), w = pick(r, 14, 18), y1 = up ? y + U : y - U, lo = Math.min(y, y1), hi = Math.max(y, y1);
    for (let k = a; k <= a + 4; k++) { L.air(k, k, y, hi + SKY); stand(L, k, y, 3); }
    L.carve(a + 5, a + 5, lo, hi + SKY); L.ladder(a + 5, lo, hi);
    for (let k = a + 6; k < a + w; k++) { L.air(k, k, y1, hi + SKY); stand(L, k, y1, 3); if (k > a + 7 && k % 2 === 0 && k < a + w - 1) L.place(k, y1, 7); }
    L.place(a + 1, y, 7);
    L.feat('blackhole', a + 5, lo, { top: hi, lift: true, up });
    return { w, y: y1 };
  },
};
