// The rooms of area three. Each is a function (leg, a, y, r, o) that carves one room into a leg,
// entered at column a with its floor at height y, and says how wide it came out and at what height
// it leaves: { w, y }. A leg is one long string of rooms walked in one direction (see gen3.js).
//
// What a room may use:
//   leg.air(i0, i1, y0, y1)        open space (never over something already put there)
//   leg.carve(...)                 open space over anything
//   leg.put(i, y, c)               one cell: '#' rock  '.' air  '=' half step  'H' ladder  '-' thin plank (stand on top of it)  '%' cracked wall
//   stand(leg, i, h, thick)        a floor to stand on at height h (whole or half), thick blocks of rock under it
//   leg.place(i, y, high, side)    somewhere a creature or a thing may be; side: off the main way
//   leg.nook(i, y, d, side)        a place where a hidden room could open (d: -1 or 1, the way it goes)
//   leg.trap({ kind, i, to, y })   a pit or trap along the floor
//   leg.feat(kind, i, y, extra)    a thing to be drawn, no part of the walking (props3.js): windows, columns, bridges, water...
//
// Heights in a room count from its own floor. Floors are whole or half blocks; a half step is '='.
// Walking: level ground, half steps, one block hop up or down, a drop of up to five, a jump over up to
// three missing blocks, ladders. Anything a room builds must be walkable that way (gen3.js checks).
export const HEAD = 4;                                         // clear blocks above a floor, for anyone to walk under
export const pick = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));

export class Leg {
  constructor() { this.cells = new Map(); this.places = []; this.traps = []; this.nooks = []; this.hangs = []; this.feats = []; this.len = 0; }
  put(i, y, c) { this.cells.set(i + ',' + y, [i, y, c]); }
  get(i, y) { const c = this.cells.get(i + ',' + y); return c ? c[2] : '#'; }
  air(i0, i1, y0, y1) { for (let y = y0; y <= y1; y++) for (let i = i0; i <= i1; i++) { const k = i + ',' + y; if (!this.cells.has(k)) this.cells.set(k, [i, y, '.']); } }
  carve(i0, i1, y0, y1) { for (let y = y0; y <= y1; y++) for (let i = i0; i <= i1; i++) this.put(i, y, '.'); }
  rock(i0, i1, y0, y1) { for (let y = y0; y <= y1; y++) for (let i = i0; i <= i1; i++) this.put(i, y, '#'); }
  ladder(i, y0, y1) { for (let y = y0; y <= y1; y++) this.put(i, y, 'H'); }
  plank(i0, i1, y) { for (let i = i0; i <= i1; i++) this.put(i, y - 1, '-'); }          // a thin floor to stand on at height y
  place(i, y, high, side = false) { this.places.push({ i, y, high: Math.min(high, 7), side }); }
  nook(i, y, d, side = false) { this.nooks.push({ i, y, d, side }); }
  trap(t) { this.traps.push(t); }
  feat(kind, i, y, extra = {}) { this.feats.push({ kind, i, y, ...extra }); }
}

// A floor to stand on at height h in column i, with thick blocks of rock under it. Needs open air above.
export function stand(L, i, h, thick = 1) {
  const fl = Math.floor(h);
  if (h === fl) for (let k = 1; k <= thick; k++) L.put(i, h - k, '#');
  else { L.put(i, fl, '='); for (let k = 1; k <= thick; k++) L.put(i, fl - k, '#'); }
}
// A row of heights, one for each column, from i0 to i1: from h0 to h1 with a sag in the middle, no step bigger than one block.
function slung(i0, i1, h0, h1, sag) {
  const n = i1 - i0, out = [];
  for (let k = 0; k <= n; k++) { const t = n ? k / n : 0; out.push(Math.round(h0 + (h1 - h0) * t - sag * Math.sin(Math.PI * t))); }
  for (let k = 1; k <= n; k++) out[k] = Math.max(out[k - 1] - 1, Math.min(out[k - 1] + 1, out[k]));
  out[n] = h1; for (let k = n - 1; k >= 0; k--) out[k] = Math.max(out[k + 1] - 1, Math.min(out[k + 1] + 1, out[k]));
  return out;
}
// A rope bridge: planks to stand on, held up by ropes, from column i0 to i1, sagging by sag blocks.
export function bridge(L, i0, i1, h0, h1, sag, extra = {}) {
  const hs = slung(i0, i1, h0, h1, sag);
  hs.forEach((h, k) => L.put(i0 + k, h - 1, '-'));
  L.feat('bridge', i0, h0, { i1, hs, ...extra });
  return hs;
}
const ragged = (r, n, lo, hi) => { const out = []; let v = lo; for (let k = 0; k < n; k++) { v = Math.max(lo, Math.min(hi, v + (r() < 0.5 ? -1 : 1) * (r() < 0.55 ? 1 : 0))); out.push(v); } return out; };

export const PIECES = {
  // a plain hall, to draw breath in
  hall(L, a, y, r) {
    const w = pick(r, 6, 9), high = pick(r, 4, 6);
    L.air(a, a + w - 1, y, y + high - 1);
    for (let i = a + 1; i < a + w - 1; i++) L.place(i, y, high);
    if (r() < 0.5) L.feat('lamp', a + Math.floor(w / 2), y + high - 1, { hang: 1 + r() });
    return { w, y };
  },

  // a long straight stair, half a block to each step, up or down
  longstair(L, a, y, r, o) {
    const n = pick(r, 4, 9), up = o.want ? o.want : r() < 0.5 ? 1 : -1, w = 2 * n + 6; let h = y;
    for (let k = 0; k < w; k++) {
      if (k >= 2 && k < 2 + 2 * n) h += up * 0.5;
      L.air(a + k, a + k, Math.ceil(h), Math.ceil(h) + HEAD + (k % 6 === 3 ? 2 : 0)); stand(L, a + k, h, 2);
      if (k > 3 && k < w - 3 && k % 6 === 3) L.feat('lamp', a + k, Math.ceil(h) + HEAD + 1, { hang: 0.6 });
    }
    L.place(a + 1, y, 4); L.place(a + w - 2, h, 4);
    return { w, y: h };
  },

  // a corridor with deep arched alcoves in the roof and small niches in the floor, each with a statue, a lamp or a chest
  arcade(L, a, y, r) {
    const bays = pick(r, 4, 6), w = 6 + bays * 4;
    L.air(a, a + w - 1, y, y + HEAD);
    for (let b = 0; b < bays; b++) {
      const i = a + 4 + b * 4;
      L.air(i, i + 2, y + HEAD + 1, y + HEAD + 3); L.air(i + 1, i + 1, y + HEAD + 4, y + HEAD + 4);
      L.feat(b % 2 ? 'lampbay' : 'statue', i + 1, y + HEAD, { to: y + HEAD + 4 });
      L.feat('column', i - 1, y, { top: y + HEAD + 1 });
      if (b % 2 === 1) { L.air(i, i + 1, y - 1, y - 1); L.place(i, y - 1, HEAD + 1, true); L.nook(i + 2, y - 1, 1, true); }
      else for (let k = 0; k < 2; k++) L.place(i + k * 2, y, HEAD + 3);
    }
    L.feat('column', a + w - 5, y, { top: y + HEAD + 1 });
    L.place(a + 1, y, HEAD); L.place(a + w - 2, y, HEAD);
    return { w, y };
  },

  // a corridor crowded with traps
  trapped(L, a, y, r, o) {
    const n = r() < 0.5 ? 2 : 1, w = n === 2 ? 15 : 10, high = 5;
    L.air(a, a + w - 1, y, y + high - 1);
    for (let k = 0; k < n; k++) {
      const kind = o.traps[Math.floor(r() * o.traps.length)], at = a + 4 + k * 5;
      L.trap({ kind, i: at, to: at + (kind === 'spikes' ? 1 : 0), y, roof: y + high, from: a, until: a + w - 1 });
    }
    for (const i of [a + 1, a + w - 2]) L.place(i, y, high);
    return { w, y };
  },

  // a gap in the floor to be leapt, and a ladder up the far side for anyone who does not make it
  pit(L, a, y, r, o) {
    const gap = pick(r, 2, 3), deep = pick(r, 4, 5), w = gap + 7;
    L.air(a, a + w - 1, y, y + 4); L.air(a + 3, a + 2 + gap, y - deep, y - 1); L.ladder(a + 2 + gap, y - deep, y);
    L.trap({ kind: o.pit, i: a + 3, to: a + gap + 1, y: y - deep });
    L.nook(a + 3, y - deep, -1, true); L.place(a + 4 + gap, y, 5);
    return { w, y };
  },

  // a huge ravine, crossed on rope bridges that sag; some have a pillar of rock to rest on, or a second bridge far below
  chasm(L, a, y, r, o) {
    const w = pick(r, 36, 48), D = pick(r, 26, 34), top = 13, kind = o.variant || ['span', 'pillar', 'double'][pick(r, 0, 2)];
    const L0 = a + 4, R0 = a + w - 5, low = y - 9;
    L.air(a, a + w - 1, y, y + top);
    const left = ragged(r, D, 0, 3), right = ragged(r, D, 0, 3);
    for (let k = 0; k < D; k++) {                                 // k counts up from the floor of the gulf
      const yy = y - D + k, flat = k >= D - 2 || (kind === 'double' && yy >= low && yy <= low + 3);
      L.air(L0 + (flat ? 0 : left[k]), R0 - (flat ? 0 : right[k]), yy, yy);
    }
    L.trap({ kind: o.pit, i: L0 + 3, to: R0 - 3, y: y - D });
    L.carve(R0, R0, y - D, y); L.ladder(R0, y - D, y);            // a rope ladder down the far wall, for anyone who falls
    L.feat('gulf', L0, y - D, { i1: R0, top: y, depth: D });
    if (kind === 'span') {
      bridge(L, L0, R0 - 1, y, y, pick(r, 2, 4));
      L.place(a + 1, y, 6); L.place(a + w - 3, y, 6);
    } else if (kind === 'pillar') {
      const cm = Math.floor((L0 + R0) / 2), yp = y - pick(r, 3, 5);
      L.rock(cm - 1, cm + 1, y - D, yp - 1); L.rock(cm - 2, cm + 2, yp - 2, yp - 1);
      bridge(L, L0, cm - 3, y, yp, 1); bridge(L, cm + 3, R0 - 1, yp, y, 1);
      L.place(cm, yp, 5); L.place(a + 1, y, 6); L.place(a + w - 3, y, 6);
      L.feat('pillar', cm - 2, yp, { i1: cm + 2, base: y - D });
    } else {
      L.air(a, a + 3, low, low + 3); L.air(a + w - 4, a + w - 1, low, low + 3);
      L.carve(a + 1, a + 1, low, y - 1); L.ladder(a + 1, low, y);
      L.carve(a + w - 2, a + w - 2, low, y - 1); L.ladder(a + w - 2, low, y);
      bridge(L, L0, R0 - 1, y, y, pick(r, 2, 3));
      bridge(L, L0, R0 - 1, low, low, 1, { low: true });
      L.place(a + w - 3, low, 4, true); L.place(a + 2, low, 4, true); L.place(a + 1, y, 6); L.place(a + w - 3, y, 6);
    }
    L.feat('mist', L0 + 2, y - D + 1, { i1: R0 - 2 });
    return { w, y };
  },

  // a tower, with stairs that wind up inside it and a short ladder at each turn. It comes out at the top.
  spire(L, a, y, r, o) {
    const R = pick(r, 3, 4), Lad = 5, F = o.flights || (r() < 0.5 ? 3 : 5), w = 2 * R + 4, rise = F * R + (F - 1) * Lad;
    L.air(a, a + w - 1, y, y + rise + 5);
    let h = y, right = true;
    stand(L, a, y, 2);
    for (let f = 0; f < F; f++) {
      const from = right ? 1 : 2 * R + 2, to = right ? 2 * R + 2 : 1, dir = right ? 1 : -1;
      stand(L, a + from, h, 2);
      for (let k = 1; k <= 2 * R; k++) { const c = from + dir * k, hh = h + 0.5 * k; if (c !== to) stand(L, a + c, hh, 2); }
      h += R; stand(L, a + to, h, 3);
      if (f < F - 1) {
        const lc = right ? w - 1 : 0;
        L.ladder(a + lc, h, h + Lad); h += Lad; stand(L, a + to, h, 1);
        L.feat('lamp', a + (right ? w - 3 : 2), h + HEAD, { hang: 0.8 });
        if (f % 2 === 0) L.feat('slit', a + (right ? 0 : w - 1), h - Lad + 1, { tall: 3 });
        L.place(a + to, h, 5, f % 2 === 0);
      }
      right = !right;
    }
    stand(L, a + w - 1, h, 2);
    L.feat('tower', a, y, { i1: a + w - 1, top: h + 5 });
    L.nook(a, y, -1, true);
    return { w, y: h };
  },

  // a walkway along the top of a wall, with a notched edge, merlons to hop over and gaps to leap
  battlements(L, a, y, r, o) {
    const w = pick(r, 22, 32), high = 9;
    L.air(a, a + w - 1, y, y + high - 1);
    for (let i = a; i < a + w; i++) if ((i - a) % 4 < 2) L.air(i, i, y + high, y + high + 1);
    const gaps = [];
    for (let i = a + 4; i < a + w - 6; i += 7 + pick(r, 0, 2)) {
      if (r() < 0.5) { const g = pick(r, 2, 3); L.air(i, i + g - 1, y - 6, y - 1); L.trap({ kind: o.pit, i, to: i + g - 1, y: y - 6 }); L.nook(i, y - 6, -1, true); L.ladder(i + g, y - 6, y); i += g + 1; gaps.push(i); }
      else { L.put(i, y, '#'); L.put(i + 1, y, '#'); L.air(i, i + 1, y + 1, y + high - 1); i += 2; }
    }
    L.feat('rampart', a, y, { i1: a + w - 1, high });
    for (let i = a + 2; i < a + w - 2; i += 3) if (L.get(i, y) === '.') L.place(i, y, high);
    return { w, y };
  },

  // a very tall hall with a grand stair and balconies on several levels
  atrium(L, a, y, r, o) {
    const w = 34, rise = 10, top = y + rise + 12;
    L.air(a, a + w - 1, y, top);
    for (let k = 4; k <= 13; k++) stand(L, a + k, y + 0.5 * (k - 3), 2);
    for (let k = 14; k <= 19; k++) stand(L, a + k, y + 5, 3);
    for (let k = 20; k <= 29; k++) stand(L, a + k, y + 5 + 0.5 * (k - 19), 2);
    for (let k = 30; k < w; k++) stand(L, a + k, y + rise, 3);
    // a balcony at the left, up a ladder, with a chest
    L.ladder(a + 1, y, y + rise); for (let k = 2; k <= 11; k++) stand(L, a + k, y + rise, 2);
    L.place(a + 9, y + rise, 5, true);
    L.feat('balcony', a + 2, y + rise, { i1: a + 11 }); L.feat('balcony', a + 14, y + 5, { i1: a + 19 }); L.feat('balcony', a + 30, y + rise, { i1: a + w - 1 });
    for (const [i, h] of [[8, 0], [17, 0], [27, 0]]) L.feat('column', a + i, y + h, { top: y + rise + 10, big: 1 });
    for (const i of [5, 17, 28]) L.feat('chandelier', a + i, y + rise + 9, { drop: 3 });
    L.feat('hall', a, y, { i1: a + w - 1, top });
    for (const i of [2, 24]) L.place(a + i, y, 8);
    L.place(a + 16, y + 5, 6); L.place(a + 32, y + rise, 6);
    L.nook(a + w - 1, y + rise, 1, true);
    return { w, y: y + rise };
  },

  // a nave: columns and tall windows of coloured glass, galleries along the aisles, steps up to the altar
  cathedral(L, a, y, r, o) {
    const w = pick(r, 36, 42), high = 21, step = 2;
    L.air(a, a + w - 1, y, y + high - 1);
    for (let i = a; i < a + w; i++) { const bay = (i - a) % 6, lift = Math.round(3 * Math.sin(Math.PI * (bay + 0.5) / 6)); L.air(i, i, y + high, y + high + lift); }
    const up = 2 * step, i0 = a + w - 4 - up;
    for (let k = 0; k < up; k++) stand(L, i0 + k, y + 0.5 * (k + 1), 2);
    for (let i = i0 + up; i < a + w; i++) stand(L, i, y + step, 3);
    // galleries along both aisles, up ladders
    for (const [la, lb, lad] of [[a + 2, a + 12, a + 2], [a + w - 21, a + w - 12, a + w - 12]]) {
      L.ladder(lad, y, y + 8); for (let i = la; i <= lb; i++) if (i !== lad) L.plank(i, i, y + 8);
      L.air(la, lb, y + 9, y + 12); L.feat('gallery', la, y + 8, { i1: lb }); L.place(lb === lad ? la + 3 : lb - 3, y + 8, 4, true);
    }
    for (let i = a + 5; i < a + w - 6; i += 6) { L.feat('column', i, y, { top: y + high - 2, big: 1 }); L.feat('window', i + 3, y + 7, { w: 2, h: 10, top: 'point' }); }
    L.feat('rose', i0 - 1, y + 8, { r: 6 });
    for (let i = a + 3; i < i0 - 2; i += 6) L.feat('chandelier', i, y + high - 1, { drop: 4 });
    L.feat('altar', i0 + up + 1, y + step, {});
    L.feat('hall', a, y, { i1: a + w - 1, top: y + high });
    for (let i = a + 3; i < i0 - 2; i += 4) L.place(i, y, high);
    L.place(i0 + up + 3, y + step, 7);
    L.nook(a + w - 1, y + step, 1, true);
    return { w, y: y + step };
  },

  // a court with a fountain on a little stepped hill
  fountain(L, a, y, r, o) {
    const w = 25, high = 11;
    L.air(a, a + w - 1, y, y + high - 1);
    for (let k = 0; k < 4; k++) { stand(L, a + 6 + k, y + 0.5 * (k + 1), 2); stand(L, a + w - 7 - k, y + 0.5 * (k + 1), 2); }
    for (let i = a + 10; i <= a + 14; i++) stand(L, i, y + 2, 3);
    L.feat('fountain', a + 10, y + 2, { i1: a + 14 });
    L.place(a + 10, y + 2, 7); L.place(a + 14, y + 2, 7);
    for (const i of [3, 6, 18, 21]) L.feat('column', a + i, y, { top: y + high - 2 });
    for (const i of [5, 12, 19]) L.feat('lamp', a + i, y + high - 1, { hang: 1.5 });
    L.feat('court', a, y, { i1: a + w - 1, top: y + high });
    for (const i of [2, w - 3]) L.place(a + i, y, 6);
    L.place(a + 5, y, 6);
    L.nook(a + w - 1, y, 1, true);
    return { w, y };
  },

  // a cave that flows: floor and roof in long curves, with melted pillars and holes, tiled in broken colour
  gaudi(L, a, y, r, o) {
    const w = pick(r, 40, 52), end = pick(r, -2, 3), amp = 2.5 + r() * 2.5, ph = r() * 6.28, per = 11 + r() * 8;
    let h = y; const floorAt = [], roofAt = [];
    for (let k = 0; k < w; k++) {
      const t = k / (w - 1), want = y + (end * t) + amp * Math.sin(ph + k / per * 6.28) * Math.sin(Math.PI * t);
      if (k < 3 || k > w - 4) h = k < 3 ? y : y + end; else h += Math.max(-0.5, Math.min(0.5, Math.round((want - h) * 2) / 2));
      floorAt.push(h);
      roofAt.push(Math.ceil(h) + 5 + Math.round(2 + 2 * Math.sin(k / 4.3 + ph) + 1.5 * Math.sin(k / 2.1)));
    }
    floorAt[w - 1] = y + end; for (let k = w - 2; k >= 0; k--) floorAt[k] = Math.max(floorAt[k + 1] - 0.5, Math.min(floorAt[k + 1] + 0.5, floorAt[k]));
    for (let k = 0; k < 3; k++) floorAt[k] = y; for (let k = 3; k < w; k++) floorAt[k] = Math.max(floorAt[k - 1] - 0.5, Math.min(floorAt[k - 1] + 0.5, floorAt[k]));
    roofAt.forEach((v, k) => { roofAt[k] = Math.max(v, Math.ceil(floorAt[k]) + HEAD); });
    for (let k = 0; k < w; k++) { L.air(a + k, a + k, Math.ceil(floorAt[k]), roofAt[k]); stand(L, a + k, floorAt[k], 2); }
    // melted stalactites hanging from the roof, and mounds on the floor
    for (let k = 2; k < w - 2; k += 3 + pick(r, 0, 3)) {
      const len = pick(r, 1, 3), room = roofAt[k] - Math.ceil(floorAt[k]) - HEAD - 1;
      if (room >= len) for (let q = 0; q < len; q++) L.put(a + k, roofAt[k] - q, '#');
    }
    for (let k = 4; k < w - 4; k += 7) L.feat('gaudiPillar', a + k + pick(r, 0, 2), Math.ceil(floorAt[k]), { top: roofAt[k], holes: pick(r, 1, 3) });
    for (let k = 6; k < w - 6; k += 9) L.feat('bench', a + k, Math.ceil(floorAt[k]), { i1: a + k + 5 });
    for (let k = 3; k < w - 3; k += 5) if (Number.isInteger(floorAt[k]) && floorAt[k] === floorAt[k - 1] && floorAt[k] === floorAt[k + 1]) L.place(a + k, floorAt[k], 5, k % 2 === 1);
    L.feat('cavern', a, y, { i1: a + w - 1, floors: floorAt, roofs: roofAt });
    L.nook(a + w - 1, y + end, 1, true);
    return { w, y: y + end };
  },

  // shallow water, mud mounds, reeds, a deep pool to cross on stepping stones
  swamp(L, a, y, r, o) {
    const w = pick(r, 34, 42), high = 8;
    L.air(a, a + w - 1, y, y + high - 1);
    const pools = [];
    for (let i = a + 3; i < a + w - 9;) {
      const kind = r() < 0.4 ? 'deep' : 'shallow', len = kind === 'deep' ? 6 : pick(r, 5, 9);
      if (kind === 'deep') {                                       // stepping stones across a pool two blocks wide at the gaps
        L.air(i, i + len - 1, y - 3, y - 1); L.ladder(i + len - 1, y - 3, y);
        for (let k = 0; k < len - 1; k++) if (k % 3 === 1) { L.rock(i + k, i + k, y - 3, y - 2); }
        L.trap({ kind: 'water', i, to: i + len - 2, y: y - 3 }); L.nook(i, y - 3, -1, true);
        pools.push({ i0: i, i1: i + len - 1, top: y, deep: true });
      } else {
        L.air(i, i + len - 1, y - 1, y - 1); pools.push({ i0: i, i1: i + len - 1, top: y - 1 });
        for (let k = 1; k < len - 1; k += 3) { L.put(i + k, y - 1, '='); }
        if (len >= 7) L.place(i + 3, y - 1, 6, true);
      }
      i += len + pick(r, 3, 4);
    }
    for (const p of pools) L.feat('water', p.i0, p.top, { i1: p.i1, deep: !!p.deep });
    for (let k = 0; k < 4; k++) { L.feat('mound', a + 3 + Math.floor(r() * (w - 6)), y, { s: 0.8 + r() * 0.8 }); }
    L.feat('swampwood', a, y, { i1: a + w - 1, top: y + high });
    for (let i = a + 2; i < a + w - 2; i += 4) if (L.get(i, y) === '.' && L.get(i, y - 1) === '#') L.place(i, y, high);
    L.nook(a + w - 1, y, 1, true);
    return { w, y };
  },

  // a small maze of chambers on several levels, joined by ladders and doors; dead ends hold chests
  labyrinth(L, a, y, r, o) {
    const C = pick(r, 7, 9), Rw = 3, cw = 5, ch = 5, w = C * cw, rows = Rw;
    const er = pick(r, 0, rows - 1); let xr = pick(r, 0, rows - 1); if (xr === er && rows > 1 && r() < 0.8) xr = (er + 1 + pick(r, 0, rows - 2)) % rows;
    const base = (row) => y + (row - er) * ch, seen = new Set(), conn = new Set(), edge = (c0, r0, c1, r1) => c0 + ',' + r0 + '>' + c1 + ',' + r1;
    const nb = (c, rr) => [[c + 1, rr], [c - 1, rr], [c, rr + 1], [c, rr - 1]].filter(([cc, r2]) => cc >= 0 && cc < C && r2 >= 0 && r2 < rows);
    const stack = [[0, er]]; seen.add(0 + ',' + er); const deg = new Map(); const link = (p, q) => { conn.add(edge(...p, ...q)); conn.add(edge(...q, ...p)); deg.set(p + '', (deg.get(p + '') || 0) + 1); deg.set(q + '', (deg.get(q + '') || 0) + 1); };
    while (stack.length) {
      const [c, rr] = stack[stack.length - 1], opts = nb(c, rr).filter(([cc, r2]) => !seen.has(cc + ',' + r2));
      if (!opts.length) { stack.pop(); continue; }
      const [cc, r2] = opts[Math.floor(r() * opts.length)]; seen.add(cc + ',' + r2); link([c, rr], [cc, r2]); stack.push([cc, r2]);
    }
    for (let k = 0; k < 5; k++) { const c = pick(r, 0, C - 2), rr = pick(r, 0, rows - 1); if (!conn.has(edge(c, rr, c + 1, rr))) link([c, rr], [c + 1, rr]); }      // a few more doors: more than one way through
    for (let k = 0; k < 2; k++) { const c = pick(r, 1, C - 2), rr = pick(r, 0, rows - 2); if (!conn.has(edge(c, rr, c, rr + 1))) link([c, rr], [c, rr + 1]); }
    // the entry chamber is joined to the way in and the exit chamber to the way out
    for (let rr = 0; rr < rows; rr++) for (let c = 0; c < C; c++) { const x0 = a + c * cw, b = base(rr); L.air(x0, x0 + cw - 2, b, b + ch - 2); }
    for (let rr = 0; rr < rows; rr++) for (let c = 0; c < C; c++) {
      const x0 = a + c * cw, b = base(rr);
      if (conn.has(edge(c, rr, c + 1, rr))) L.air(x0 + cw - 1, x0 + cw - 1, b, b + 2);
      if (conn.has(edge(c, rr, c, rr + 1))) { const lx = x0 + 2; L.carve(lx, lx, b, b + ch); L.ladder(lx, b, b + ch); }
    }
    for (let c = 0; c < C; c++) for (let rr = 0; rr < rows; rr++) { const d = deg.get([c, rr] + '') || 0, x0 = a + c * cw, b = base(rr); if (d === 1 && !(c === 0 && rr === er) && !(c === C - 1 && rr === xr)) { L.place(x0 + 1, b, 3, true); L.place(x0 + 3, b, 3, true); } else L.place(x0 + 3, b, 4); if ((c + rr) % 3 === 0) L.feat('lamp', x0 + 2, b + 3, { hang: 0.5 }); }
    // the way out is the right wall of the exit chamber
    L.air(a + w - 1, a + w - 1, base(xr), base(xr) + 3);
    L.feat('maze', a, y - er * ch, { i1: a + w - 1, top: y + (rows - er) * ch });
    L.nook(a, base(er), -1, true);
    return { w, y: base(xr) };
  },
};
