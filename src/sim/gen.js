// Builds one floor of a dungeon from a recipe. The same recipe always gives the same floor, so
// a dungeon's layout is fixed even though nobody drew it block by block.
//
// A recipe names a shape, and each shape lays its passages out its own way:
//   zigzag  passages stacked one under another, joined by ladders at alternate ends. With one
//           passage it is a long level hall; with passages of different lengths, a funnel.
//           "entry" puts the way in part of the way along the first passage, not at its end.
//   stair   one long passage that keeps losing height, by steps and by sheer drops to jump down.
//   shaft   one long ladder straight down, with ledges branching off to either side.
//   ring    round the outside of a loop and then down into the room at its heart.
// "flip" turns any of them left to right, so the way in is on the other side.
import { Grid, Nav } from './grid.js';
import { rng } from './rng.js';

const MARGIN = 8, BASE = 3;

// recipe: { seed, shape, flip, creatures: [kinds in order met], gather, chests, fountain, rest, cocoon, secret,
//           boss: { kind, name, gold, materials, hangs } or null, glow: [colours], roof: 0-2 (how uneven), ...the shape's own settings }
export function makeFloor(recipe) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const floor = tryFloor({ ...recipe, seed: recipe.seed + attempt * 101 });
    if (floor) return floor;
  }
  throw new Error('no workable floor for seed ' + recipe.seed + ' (' + (recipe.shape || 'zigzag') + ')');
}

// ───────────────────────── building blocks ─────────────────────────
// Floor heights for a stretch of passage, one per column in walking order. Halves are steps.
// wander: how far it may stray above or below where it began. fall: blocks it must lose by the
// end. drops: the chance that part of a fall is a sheer drop, not a flight of steps.
function heights(r, n, y0, { wander = 1, fall = 0, drops = 0, lead = 4, tail = 5 } = {}) {
  const hs = []; let h = y0;
  const flat = (k) => { for (let i = 0; i < k; i++) hs.push(h); };
  const flight = (blocks, s) => { for (let i = 0; i < blocks * 2; i++) { h += s; hs.push(h); } };
  flat(lead);
  if (fall > 0) {
    const units = []; let rem = fall;
    while (rem > 0) {
      if (drops && rem >= 2 && r() < drops) { const d = Math.min(rem, 2 + Math.floor(r() * 2)); units.push({ drop: d }); rem -= d; }
      else { const k = Math.min(rem, r() < 0.4 ? 2 : 1); units.push({ steps: k }); rem -= k; }
    }
    const used = units.reduce((a, u) => a + (u.steps ? u.steps * 2 : 0), 0), free = n - lead - tail - used - units.length * 3;
    if (free < 0) return null;
    const extra = units.map(() => 0); for (let i = 0; i < free; i++) extra[Math.floor(r() * units.length)]++;
    units.forEach((u, i) => { if (u.steps) flight(u.steps, -0.5); else h -= u.drop; flat(3 + extra[i]); });
  } else {
    while (hs.length < n - tail) {
      const room = n - tail - hs.length, options = ['flat', 'flat'];
      if (wander > 0 && room >= 7) { if (h + 1 <= y0 + wander) options.push('up'); if (h - 1 >= y0 - wander) options.push('down'); }
      const next = options[Math.floor(r() * options.length)];
      if (next === 'flat') flat(Math.min(room, 3 + Math.floor(r() * 5)));
      else { const s = next === 'up' ? 0.5 : -0.5; flight(r() < 0.3 && room >= 9 && Math.abs(h + s * 4 - y0) <= wander ? 2 : 1, s); }
    }
  }
  while (hs.length < n) hs.push(h);
  return hs.length === n ? hs : null;
}

// Dig a stretch of passage into the rock from column xs to column xe, and say what was dug.
// lift: how uneven the roof is. chamber: this many columns at the far end get a high roof.
// cap: a height (or a height for each column) the roof must stay under.
function dig(g, r, xs, xe, hs, { lift = 2, chamber = 0, cap = Infinity, tall = 0 } = {}) {
  const dir = xe >= xs ? 1 : -1, n = Math.abs(xe - xs) + 1, height = {}, roof = {}, cols = [];
  const capAt = (x) => (typeof cap === 'function' ? cap(x) : cap);
  let up = 0;
  for (let i = 0; i < n; i++) {
    const x = xs + dir * i;
    if (r() < 0.3) up = Math.floor(r() * (lift + 1));
    cols.push(x); height[x] = hs[i];
    roof[x] = Math.min(capAt(x), Math.ceil(hs[i]) + 2 + tall + (chamber && i >= n - chamber ? 2 : up));
  }
  for (let i = 0; i < n; i++) for (const j of [i - 1, i + 1]) if (j >= 0 && j < n) roof[cols[i]] = Math.max(roof[cols[i]], Math.min(capAt(cols[i]), Math.ceil(hs[j]) + 2));      // headroom where the floor changes height
  for (const x of cols) {
    const h = height[x];
    if (!Number.isInteger(h)) g.set(x, Math.floor(h), '=');
    for (let y = Math.ceil(h); y <= roof[x]; y++) g.set(x, y, '.');
  }
  return { xs, xe, dir, height, roof, chamber, cols };
}
// A ladder up a column, with some headroom dug out above its top.
function column(g, x, from, to, headroom = 0) {
  for (let y = from; y <= to; y++) g.set(x, y, 'H');
  for (let y = to + 1; y <= to + headroom; y++) if (g.solid(x, y)) g.set(x, y, '.');
}
// Level ground with level ground on both sides: where something can stand. Added in walking order.
function spots(P, band, places, skipStart = 3, skipEnd = null) {
  const end = skipEnd ?? (P.chamber ? P.chamber : 2);
  for (let i = skipStart; i < P.cols.length - 1 - end; i++) {
    const x = P.cols[i], h = P.height[x];
    if (Number.isInteger(h) && P.height[x - 1] === h && P.height[x + 1] === h) places.push({ x, h, roof: P.roof[x], dir: P.dir, band, used: false });
  }
}

// ───────────────────────── the shapes ─────────────────────────
// Each returns { g, startX, runs (every passage dug), places (in the order they are passed),
//   last (the passage the floor ends in), exit ({ x, top } of the ladder down, or null on a boss's floor),
//   nooks (dead ends a secret room could sit behind) }
const SHAPES = {
  zigzag(o, r) {
    const lens = o.lengths || Array.from({ length: o.bands || 1 }, () => o.length), n = lens.length, spacing = o.spacing || 7, lift = o.roof ?? 2;
    const spans = []; let x = 0, lo = 0, hi = 0;
    for (let b = 0; b < n; b++) { const dir = b % 2 ? -1 : 1, xe = x + dir * (lens[b] - 1); spans.push({ xs: x, xe, dir }); lo = Math.min(lo, x, xe); hi = Math.max(hi, x, xe); x = xe; }
    const W = hi - lo + 1 + MARGIN * 2, H = BASE + spacing * (n - 1) + 9 + (o.tall || 0), shift = MARGIN - lo, g = new Grid(W, H);
    const runs = [], places = [], nooks = [], main = [];
    let startX = 0;
    for (let b = 0; b < n; b++) {
      const { dir } = spans[b], xs = spans[b].xs + shift, xe = spans[b].xe + shift, y0 = BASE + spacing * (n - 1 - b), chamber = b === n - 1 && o.boss ? 13 : 0;
      const opts = { lift, chamber, cap: y0 + spacing - 3 + (o.tall || 0), tall: b === 0 ? 0 : 0 };
      let from = xs;
      if (b === 0 && o.entry) {
        // the way in comes down part of the way along: a dead end behind it, the rest of the floor ahead
        from = xs + dir * Math.max(6, Math.min(lens[0] - 12 - chamber, Math.round(o.entry * (lens[0] - 1))));
        const back = heights(r, Math.abs(from - dir - xs) + 1, y0, { lead: 3, tail: 3 }); if (!back) return null;
        const B = dig(g, r, from - dir, xs, back, opts); runs.push(B); spots(B, 'back', places, 2, 0);
        nooks.push({ ax: xs, h: B.height[xs], d: -dir });
        startX = from;
      } else if (b === 0) startX = xs - dir;
      const hs = heights(r, Math.abs(xe - from) + 1, y0, { tail: 5 + chamber }); if (!hs) return null;
      const P = dig(g, r, from, xe, hs, opts); runs.push(P); main.push(P); spots(P, b, places);
      if (b > 0) nooks.push({ ax: xs - dir, h: y0, d: -dir });
    }
    column(g, startX, main[0].height[o.entry ? startX : main[0].xs], H - 1);
    for (let b = 0; b < n - 1; b++) { const A = main[b], B = main[b + 1]; column(g, A.xe + A.dir, B.height[B.xs], A.height[A.xe], 2); }
    const last = main[n - 1];
    let exit = null;
    if (!o.boss) { const lx = last.xe + last.dir; column(g, lx, 0, last.height[last.xe], 2); exit = { x: lx, top: last.height[last.xe] }; }
    return { g, startX, runs, places, last, exit, nooks };
  },

  stair(o, r) {
    const n = o.length, fall = o.fall || 8, chamber = o.boss ? 13 : 0, W = n + MARGIN * 2, H = BASE + fall + 9, g = new Grid(W, H);
    const xs = MARGIN, xe = W - 1 - MARGIN, y0 = BASE + fall;
    const hs = heights(r, n, y0, { fall, drops: o.drops || 0, tail: 5 + chamber }); if (!hs) return null;
    const P = dig(g, r, xs, xe, hs, { lift: o.roof ?? 2, chamber }), places = [];
    spots(P, 0, places);
    column(g, xs - 1, y0, H - 1);
    let exit = null;
    if (!o.boss) { column(g, xe + 1, 0, P.height[xe], 2); exit = { x: xe + 1, top: P.height[xe] }; }
    return { g, startX: xs - 1, runs: [P], places, last: P, exit, nooks: [{ ax: xs - 1, h: y0, d: -1 }] };
  },

  shaft(o, r) {
    const count = o.ledges || 5, reach = o.reach || 8, gap = o.gap || 5, chamber = o.boss ? 13 : 0;
    const right = Math.max(reach, chamber ? 16 : 0), cx = MARGIN + reach, W = cx + right + 1 + MARGIN;
    const level = (k) => BASE + gap * (count - 1 - k + (chamber ? 1 : 0)), top = level(0), H = top + 9, g = new Grid(W, H);
    const low = chamber ? BASE : level(count - 1);
    g.fill(cx - 1, low, cx + 1, top + 3);
    const runs = [], places = [], nooks = [];
    let side = r() < 0.5 ? 1 : -1;
    for (let k = 0; k < count; k++) {
      const y = level(k), both = r() < 0.3;
      for (const s of both ? [side, -side] : [side]) {
        const len = 5 + Math.floor(r() * (reach - 4)), cols = [], height = {}, roof = {};
        for (let i = 0; i < len; i++) { const x = cx + s * (1 + i); cols.push(x); height[x] = y; roof[x] = y + Math.min(gap - 3, 2 + (r() < 0.3 ? 1 : 0)); for (let yy = y; yy <= roof[x]; yy++) g.set(x, yy, '.'); }
        g.set(cx + s, y - 1, '#');                                // the lip that reaches out to the ladder
        const P = { xs: cols[0], xe: cols[len - 1], dir: s, height, roof, chamber: 0, cols, lip: true };
        runs.push(P); spots(P, `${k}${s}`, places, 1, 0);
        nooks.push({ ax: cols[len - 1], h: y, d: s, notice: [cx + s, y] });
      }
      side = -side;
    }
    let last = runs[runs.length - 1], exit = null;
    if (chamber) {
      const hs = Array.from({ length: 16 }, () => BASE);
      last = dig(g, r, cx + 1, cx + 16, hs, { chamber }); runs.push(last);
      column(g, cx, BASE, H - 1);
    } else { column(g, cx, 0, H - 1); exit = { x: cx, top: low }; }
    return { g, startX: cx, runs, places, last, exit, nooks };
  },

  ring(o, r) {
    const F = o.boss ? 6 : 4, D = 4, a = F + 2 * D + 1 + Math.floor(r() * 2), cx = MARGIN + a + 1, W = cx * 2 + 1;
    const B = BASE, C = B + 6, T = B + 13, H = T + 9, g = new Grid(W, H);
    // how far a quarter of the loop has curved in, by distance from the middle: level, then steps, level again at the end
    const quarter = () => {
      const units = [...Array(D).fill('S'), ...Array(a - F - 2 * D - 1).fill('F')], t = [];
      for (let i = units.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [units[i], units[j]] = [units[j], units[i]]; }
      let v = 0; for (let i = 0; i <= F; i++) t.push(0);
      for (const u of units) { if (u === 'S') { v += 0.5; t.push(v); v += 0.5; t.push(v); } else t.push(v); }
      t.push(v); return t;
    };
    const tUR = quarter(), tUL = quarter(), tLR = quarter(), tLL = quarter(), lift = o.roof ?? 2;
    const upper = (x) => T - (x >= cx ? tUR : tUL)[Math.abs(x - cx)];
    const range = (from, to) => { const d = to >= from ? 1 : -1, out = []; for (let x = from; x !== to + d; x += d) out.push(x); return out; };
    // 1: from the way in, over the top to the right-hand end
    const c1 = range(cx - 1, cx + a), P1 = dig(g, r, cx - 1, cx + a, c1.map(upper), { lift });
    // 2: the whole underside, right to left
    const c2 = range(cx + a, cx - a), lowCap = (x) => (Math.abs(x - cx) <= F + 2 ? B + 3 : Math.floor(upper(x)) - 3);
    const P2 = dig(g, r, cx + a, cx - a, c2.map((x) => B + (x >= cx ? tLR : tLL)[Math.abs(x - cx)]), { lift, cap: lowCap });
    // 3: back over the top from the left-hand end, stopping short of the way in
    const c3 = range(cx - a, cx - F), P3 = dig(g, r, cx - a, cx - F, c3.map(upper), { lift });
    // 4: the room in the middle
    const coreEnd = o.boss ? cx + F : cx + F - 1, c4 = range(cx - F, coreEnd);
    const P4 = dig(g, r, cx - F, coreEnd, c4.map(() => C), { lift: Math.min(lift, 1), chamber: o.boss ? c4.length : 0 });
    column(g, cx + a + 1, P2.height[cx + a], P1.height[cx + a], 2);
    column(g, cx - a - 1, P2.height[cx - a], P3.height[cx - a], 2);
    column(g, cx - F, C, T, 0);
    column(g, cx, T, H - 1);
    let exit = null;
    if (!o.boss) { column(g, cx + F, 0, C, 2); exit = { x: cx + F, top: C }; }
    const places = [];
    spots(P1, 0, places); spots(P2, 1, places); spots(P3, 2, places); spots(P4, 3, places, 2);
    const nooks = [{ ax: cx + a + 1, h: P2.height[cx + a], d: 1 }, { ax: cx - a - 1, h: P2.height[cx - a], d: -1 }];
    return { g, startX: cx, runs: [P1, P2, P3, P4], places, last: P4, exit, nooks };
  },
};

// Turn a finished floor left to right.
function mirror(f) {
  const g = f.grid, W = g.w, out = new Grid(W, g.h), cell = (x) => W - 1 - x, at = (x) => W - x;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < W; x++) out.set(cell(x), y, g.get(x, y));
  f.grid = out; f.start.x = cell(f.start.x);
  for (const m of f.mobs) m.x = at(m.x);
  for (const s of f.stops) { s.x = at(s.x); s.standAt = [cell(s.standAt[0]), s.standAt[1]]; }
  for (const d of f.decor) d.x = at(d.x);
  for (const s of f.secrets || (f.secret ? [f.secret] : [])) {
    s.wall = s.wall.map(([x, y]) => [cell(x), y]);
    s.standAt = [cell(s.standAt[0]), s.standAt[1]]; s.noticeAt = [cell(s.noticeAt[0]), s.noticeAt[1]];
    s.chest = { x: at(s.chest.x), y: s.chest.y }; s.chestStandAt = [cell(s.chestStandAt[0]), s.chestStandAt[1]];
  }
}

function tryFloor(o) {
  const r = rng(o.seed), S = (SHAPES[o.shape] || SHAPES.zigzag)(o, r);
  if (!S) return null;
  const { g, places, last } = S, H = g.h;
  if (places.length < o.creatures.length + (o.gather || 0) + (o.chests || 0) + 3) return null;
  places.forEach((p, i) => { p.i = i; });
  const crowded = (p, room) => places.some((q) => q.used && q.band === p.band && Math.abs(q.x - p.x) < room);
  const take = (from, to, gap) => {                          // a free place in a stretch of the way, clear of its neighbours
    for (let tries = 0; tries < 40; tries++) {
      const p = places[Math.min(places.length - 1, Math.floor((from + r() * (to - from)) * places.length))];
      if (p.used || crowded(p, gap)) continue;
      p.used = true; return p;
    }
    // no luck at random: take the free place nearest the middle of the stretch, with less elbow room if need be
    for (const room of [gap, 2, 1]) {
      const mid = (from + to) / 2 * places.length, free = places.filter((p) => !p.used && !crowded(p, room));
      if (free.length) { const p = free.reduce((a, c) => (Math.abs(c.i - mid) < Math.abs(a.i - mid) ? c : a)); p.used = true; return p; }
    }
    return null;
  };

  // the spring comes first so there is always room for it; on a boss's floor it is the last thing before the chamber
  const stops = [];
  const add = (type, from, to, extra) => { const p = take(from, to, 3); if (p) stops.push({ type, x: p.x + 0.5, y: p.h, standAt: [p.x - p.dir, p.h], at: p.i, roof: p.roof, ...extra }); };
  if (o.fountain) add('fountain', o.boss ? 0.86 : 0.5, o.boss ? 1 : 0.9, {});

  // creatures, spread along the whole way in the order given. Each is also somewhere to go, so
  // that the ones lurking down a side passage are not simply walked past.
  const mobs = [];
  o.creatures.forEach((kind, i) => {
    const p = take(i / o.creatures.length, (i + 1) / o.creatures.length, 3); if (!p) return;
    const high = p.roof + 1, above = kind === 'bat' || kind === 'spider';
    if (kind === 'bat') mobs.push({ kind, x: p.x + 0.5, y: high - 0.25 });
    else if (kind === 'spider') mobs.push({ kind, x: p.x + 0.5, y: high - 0.2 });
    else mobs.push({ kind, x: p.x + 0.5, y: p.h });
    stops.push({ type: 'prowl', x: p.x + 0.5, y: p.h, standAt: [above ? p.x : p.x - p.dir, p.h], at: p.i + 0.5 });
  });

  // other things to stop at
  for (let i = 0; i < (o.gather || 0); i++) add('gather', i / o.gather, (i + 1) / o.gather, r() < 0.5 ? { item: 'glowcap', amount: 1 + Math.floor(r() * 2) } : { item: 'crystal shard', amount: 1 });
  for (let i = 0; i < (o.chests || 0); i++) add('chest', 0.15 + 0.7 * i / o.chests, 0.15 + 0.7 * (i + 1) / o.chests, { gold: 8 + Math.floor(r() * 9) });
  for (let i = 0; i < (o.webs || 0); i++) add('web', i / o.webs, (i + 1) / o.webs, {});          // curtains of web across the way, to be cut through
  if (o.rest) add('rest', 0.3, 0.7, {});
  if (o.cocoon) add('cocoon', 0.2, 0.9, {});
  for (const s of stops) if (s.type === 'cocoon') s.y = s.roof + 1 - 0.8;        // it hangs from the roof
  stops.sort((a, b) => a.at - b.at);

  // the end of the floor: a way down, or the boss and the treasure behind it
  if (S.exit) stops.push({ type: 'exit', x: S.exit.x + 0.5, y: S.exit.top, standAt: [S.exit.x, 0] });
  else {
    const bx = last.xe - last.dir * 5, h = last.height[last.xe];
    mobs.push({ kind: o.boss.kind, x: bx + 0.5, y: o.boss.hangs ? last.roof[bx] + 1 - 0.3 : h, name: o.boss.name });        // some bosses wait on the roof
    stops.push({ type: 'treasure', x: last.xe + 0.5, y: h, standAt: [last.xe - last.dir, h], gold: o.boss.gold, materials: o.boss.materials || {} });
  }

  // glowing things, each a lamp
  const decor = [], glow = o.glow || ['teal', 'violet', 'pink'], gems = o.gems || ['cyan', 'magenta'];
  for (const L of S.runs) {
    let n = Math.floor(r() * 3);
    const lo = Math.min(L.xs, L.xe), hi = Math.max(L.xs, L.xe);
    for (let x = lo + (L.lip ? 1 : 1 + Math.floor(r() * 3)); x < hi; x += 4 + Math.floor(r() * 4)) {
      const h = L.height[x], color = glow[n++ % glow.length];
      if (!Number.isInteger(h)) continue;
      if (r() < 0.3) decor.push({ kind: 'crystals', color: gems[r() < 0.5 ? 0 : 1], x: x + 0.5, y: L.roof[x] + 1, z: -0.2 - r() * 0.7, count: 4 + Math.floor(r() * 3), size: 0.8 + r() * 0.4, light: 3.4, hanging: true });
      else if (r() < 0.25) decor.push({ kind: 'crystals', color: gems[0], x: x + 0.5, y: h, z: -1.0, count: 4 + Math.floor(r() * 3), size: 0.9 + r() * 0.3, light: 4 });
      else decor.push({ kind: 'mushrooms', color, x: x + 0.5, y: h, z: -0.9 - r() * 0.2, count: 3 + Math.floor(r() * 3), size: 1.0 + r() * 0.5, light: 3.4 + r() * 1.6 });
      if (r() < 0.45 && L.height[x + 2] === h) decor.push({ kind: 'mushrooms', color: glow[n % glow.length], x: x + 2.3, y: h, z: 1.15, count: 3, size: 0.8, light: 1.3 });
    }
    if (L.lip && r() < 0.6) decor.push({ kind: 'crystals', color: gems[r() < 0.5 ? 0 : 1], x: L.xs + 0.5, y: L.height[L.xs] - 1, z: -0.3, count: 3, size: 0.7, light: 2.6, hanging: true });      // under the lip, lighting the shaft
  }

  // a secret room behind a dead end, for choice one the adventurer will walk right past
  const floor = { grid: g, start: { x: S.startX, y: H - 1 }, mobs, stops, secret: null, decor, shape: o.shape || 'zigzag' };
  const walk = () => {                                         // every standing place on the way through, or null if the way is broken
    const nav = new Nav(floor.grid), seen = new Set(); let at = nav.node(floor.start.x, H - 1);
    for (const s of floor.stops) {
      const to = nav.node(s.standAt[0], s.standAt[1]), path = at && to ? nav.path(at, to) : null;
      if (!path) return null;
      for (const step of path) seen.add(step.node.key); at = to;
    }
    return seen;
  };
  const way = walk(); if (!way) return null;
  floor.secrets = [];
  for (let want = o.secret === true ? 1 : o.secret || 0; floor.secrets.length < want;) {      // o.secret: how many hidden rooms (true: one)
    const fits = (k) => { for (let i = 1; i <= 6; i++) for (let y = k.h - 1; y <= k.h + 3; y++) { const x = k.ax + k.d * i; if (x < 1 || x > g.w - 2 || g.get(x, y) !== '#') return false; } return true; };
    const passed = (k) => { const c = k.notice || [k.ax, k.h]; return way.has(c[1] * g.w + c[0]); };
    const ok = S.nooks.filter(fits), k = ok.find(passed) || ok[0];
    if (!k) break;
    {
      g.set(k.ax + k.d, k.h, '%'); g.set(k.ax + k.d, k.h + 1, '%');
      g.fill(Math.min(k.ax + k.d * 2, k.ax + k.d * 5), k.h, Math.max(k.ax + k.d * 2, k.ax + k.d * 5), k.h + 2);
      floor.secrets.push({ wall: [[k.ax + k.d, k.h], [k.ax + k.d, k.h + 1]], standAt: [k.ax, k.h], noticeAt: k.notice || [k.ax, k.h], chest: { x: k.ax + k.d * 4 + 0.5, y: k.h }, chestStandAt: [k.ax + k.d * 3, k.h], gold: 20 + Math.floor(r() * 15), gems: r() < 0.5 ? 1 : 0 });
    }
  }
  floor.secret = floor.secrets[0] || null;
  if (o.flip) { mirror(floor); if (!walk()) return null; }
  return floor;
}
