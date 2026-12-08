// Builds one floor of a dungeon in the Painted Hills. Where the older floors (gen.js) are single
// passages, these are strings of rooms: halls, pits to jump, caverns crossed on platforms, walls
// climbed by ledges, balconies, cellars, trapped corridors, rope bridges. The same recipe always
// gives the same floor.
//
// A floor is a stack of storeys. Each is a string of rooms walked in one direction, and a ladder
// at its far end leads down to the next, which runs back the other way.
import { Grid, Nav } from './grid.js';
import { rng } from './rng.js';

const SIDE = 10, BASE = 3, TOP = 6, ROCK = 3;       // rock left at the sides, under and over everything, and between storeys

// recipe: { seed, storeys: [about how many blocks long each is], rooms: { name: how often }, traps: [kinds], pit: 'spikes' | 'water' | 'embers',
//           creatures, gather, chests, fountain, rest, cocoon, secrets, boss, glow, gems, flip }
export function makeRooms(recipe) {
  for (let attempt = 0; attempt < 600; attempt++) {
    const floor = tryRooms({ ...recipe, seed: recipe.seed + attempt * 101 });
    if (floor) return floor;
  }
  throw new Error('no workable floor for seed ' + recipe.seed);
}

// One storey while it is being laid out. i counts blocks along the way it is walked; y is height.
class Storey {
  constructor() { this.cells = new Map(); this.places = []; this.traps = []; this.nooks = []; this.hangs = []; this.len = 0; }
  put(i, y, c) { this.cells.set(i + ',' + y, [i, y, c]); }
  air(i0, i1, y0, y1) { for (let y = y0; y <= y1; y++) for (let i = i0; i <= i1; i++) { const k = i + ',' + y; if (!this.cells.has(k)) this.cells.set(k, [i, y, '.']); } }
  ladder(i, y0, y1) { for (let y = y0; y <= y1; y++) this.put(i, y, 'H'); }
  platform(i0, i1, y) { for (let i = i0; i <= i1; i++) this.put(i, y - 1, '-'); }
  // somewhere a creature or a thing could be. side: off the direct way. air: blocks of open height.
  place(i, y, high, side = false) { this.places.push({ i, y, high, side }); }
  nook(i, y, d, side = false) { this.nooks.push({ i, y, d, side }); }
}

const pick = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
// Every room is entered at column a, height y, and says how wide it was and at what height it ends.
const ROOMS = {
  hall(S, a, y, r) {
    const w = pick(r, 6, 9), high = pick(r, 3, 5);
    S.air(a, a + w - 1, y, y + high - 1);
    for (let i = a + 1; i < a + w - 1; i++) S.place(i, y, high);
    return { w, y };
  },
  tunnel(S, a, y, r) { const w = pick(r, 4, 6); S.air(a, a + w - 1, y, y + 1); return { w, y }; },
  stairs(S, a, y, r) {
    const up = r() < 0.5 ? 1 : -1, blocks = pick(r, 1, 3), w = 4 + blocks * 2; let h = y;
    const top = Math.max(y, y + up * blocks) + 3;
    S.air(a, a + 1, y, top);
    for (let k = 0; k < blocks * 2; k++) { h += up * 0.5; const i = a + 2 + k; if (h % 1) S.put(i, Math.floor(h), '='); S.air(i, i, Math.ceil(h), top); }
    S.air(a + w - 2, a + w - 1, h, top);
    return { w, y: h };
  },
  // a gap to be leapt, with a ladder up the far side for anyone who does not make it
  pit(S, a, y, r, o) {
    const gap = pick(r, 2, 3), deep = pick(r, 3, 4), w = gap + 5;
    S.air(a, a + w - 1, y, y + 3);
    S.air(a + 2, a + 1 + gap, y - deep, y - 1);
    S.ladder(a + 1 + gap, y - deep, y);
    S.traps.push({ kind: o.pit, i: a + 2, to: a + gap, y: y - deep });
    S.nook(a + 2, y - deep, -1, true);
    S.place(a + 3 + gap, y, 4);
    return { w, y };
  },
  // two or three pits with stepping stones between
  stones(S, a, y, r, o) {
    const n = pick(r, 2, 3), deep = pick(r, 3, 4); let i = a + 2;
    for (let k = 0; k < n; k++) {
      const gap = 2; S.air(i, i + gap - 1, y - deep, y - 1); S.ladder(i + gap - 1, y - deep, y);
      S.traps.push({ kind: o.pit, i, to: i + gap - 2, y: y - deep }); i += gap + pick(r, 1, 2);
    }
    const w = i + 2 - a; S.air(a, a + w - 1, y, y + 3);
    return { w, y };
  },
  // a wide cavern crossed on hanging platforms
  platforms(S, a, y, r, o) {
    for (let tries = 0; tries < 40; tries++) {
      const w = pick(r, 14, 19), deep = pick(r, 4, 5), end = a + w - 2, list = []; let i = a + 1, h = y, ok = true;
      while (end - i > 3) {
        const from = i + pick(r, 2, 3), wide = pick(r, 1, 3), nh = Math.max(y - 1, Math.min(y + 2, h + pick(r, -1, 1)));
        if (from + wide - 1 > end - 2) { ok = end - i <= 3; break; }
        list.push([from, from + wide - 1, nh]); i = from + wide - 1; h = nh;
      }
      if (!ok || list.length < 3 || end - i < 2 || end - i > 3 || Math.abs(h - y) > 1) continue;
      S.air(a, a + w - 1, y, y + 5); S.air(a + 2, a + w - 3, y - deep, y - 1);
      S.ladder(a + w - 3, y - deep, y);
      for (const [p0, p1, ph] of list) { S.platform(p0, p1, ph); if (p1 - p0 === 2) S.place(p0 + 1, ph, 3); }
      S.traps.push({ kind: o.pit, i: a + 3, to: a + w - 5, y: y - deep });
      S.nook(a + 2, y - deep, -1, true);
      S.hangs.push([a + Math.floor(w / 3), y + 6], [a + Math.floor(w * 2 / 3), y + 6]);
      return { w, y };
    }
    return null;
  },
  // a wall climbed by ledges, jumping from one to the next
  climb(S, a, y, r) {
    const rise = pick(r, 2, 4), w = 4 + rise * 2 + 2;
    S.air(a, a + w - 1, y + rise, y + rise + 3);
    S.air(a, a + 2 + rise * 2, y, y + rise + 3);
    for (let k = 1; k < rise; k++) S.platform(a + 1 + k * 2, a + 1 + k * 2, y + k);
    S.put(a + 1 + rise * 2, y + rise - 1, '#'); for (let yy = y; yy < y + rise; yy++) for (let i = a + 1 + rise * 2; i < a + w; i++) S.put(i, yy, '#');
    S.nook(a, y, 0);
    return { w, y: y + rise };
  },
  drop(S, a, y, r) {
    const d = pick(r, 2, 4), w = 8;
    S.air(a, a + 2, y, y + 3); S.air(a + 3, a + w - 1, y - d, y + (d > 3 ? 1 : 2));
    S.place(a + 5, y - d, d + 2); S.place(a + 6, y - d, d + 2);
    return { w, y: y - d };
  },
  // a tall room with a gallery along the top, up a ladder
  balcony(S, a, y, r) {
    const w = pick(r, 9, 12);
    S.air(a, a + w - 1, y, y + 6); S.platform(a + 4, a + w - 2, y + 4); S.ladder(a + 3, y, y + 4);
    for (let i = a + 5; i < a + w - 2; i++) S.place(i, y + 4, 3, true);
    S.place(a + 1, y, 4); for (let i = a + 5; i < a + w - 1; i++) S.place(i, y, 3);
    S.put(a + w - 1, y + 4, '.'); S.platform(a + w - 1, a + w - 1, y + 4);
    S.nook(a + w - 1, y + 4, 1, true); S.hangs.push([a + 2, y + 7]);
    return { w, y };
  },
  // a hole in the floor with a small room under it
  cellar(S, a, y, r) {
    const w = 9, left = pick(r, 1, 3), right = pick(r, 2, 4), at = a + 4, low = y - 5;
    S.air(a, a + w - 1, y, y + 3); S.air(at - left, at + right, low, low + 2); S.ladder(at, low, y);
    for (let i = at + 1; i <= at + right; i++) S.place(i, low, 3, true);
    if (left > 1) S.place(at - left + 1, low, 3, true);
    S.place(a + 1, y, 4); S.place(a + w - 2, y, 4);
    S.nook(at + right, low, 1, true); S.nook(at - left, low, -1, true);
    return { w, y };
  },
  // planks on ropes over a drop
  bridge(S, a, y, r) {
    const w = pick(r, 9, 13);
    S.air(a, a + w - 1, y, y + 4); S.air(a + 2, a + w - 3, y - 4, y - 1); S.platform(a + 2, a + w - 3, y);
    S.place(a + Math.floor(w / 2), y, 5);
    S.hangs.push([a + Math.floor(w / 2), y + 5]);
    return { w, y };
  },
  trapped(S, a, y, r, o) {
    const n = r() < 0.45 ? 2 : 1, w = n === 2 ? 14 : 9, high = 4;
    S.air(a, a + w - 1, y, y + high - 1);
    for (let k = 0; k < n; k++) {
      const kind = o.traps[Math.floor(r() * o.traps.length)], at = a + 4 + k * 5;
      S.traps.push({ kind, i: at, to: at + (kind === 'spikes' ? 1 : 0), y, roof: y + high, from: a, until: a + w - 1 });
    }
    return { w, y };
  },
  arena(S, a, y) { const w = 17; S.air(a, a + w - 1, y, y + 6); S.hangs.push([a + 4, y + 7], [a + 12, y + 7]); return { w, y }; },
};

function storey(r, o, want) {
  const S = new Storey(), names = Object.keys(o.rooms), total = names.reduce((s, n) => s + o.rooms[n], 0);
  S.air(0, 3, 0, 3); S.nook(0, 0, -1);                    // the foot of the ladder
  let a = 4, y = 0, before = '';
  while (a < want) {
    let t = r() * total, name = names[0]; for (const n of names) { t -= o.rooms[n]; if (t < 0) { name = n; break; } }
    if (name === before && name !== 'trapped') continue;                       // never the same room twice running
    if ((name === 'climb' && y > 2) || (name === 'drop' && y < -2)) continue;
    const made = ROOMS[name](S, a, y, r, o); if (!made) return null;
    a += made.w; y = made.y; before = name;
    if (name !== 'hall' && name !== 'tunnel' && a < want && r() < 0.35) { const h = ROOMS.hall(S, a, y, r); a += h.w; }
  }
  S.air(a, a + 2, y, y + 3); S.place(a, y, 4); a += 3;
  S.len = a; S.end = y;
  return S;
}

function tryRooms(o) {
  const r = rng(o.seed), n = o.storeys.length, stack = [];
  for (let b = 0; b < n; b++) {
    const S = storey(r, o, o.storeys[b]); if (!S) return null;
    if (b === n - 1 && o.boss) { S.arena = S.len; ROOMS.arena(S, S.len, S.end); S.len += 17; }
    stack.push(S);
  }
  // Where each storey goes: straight under the end of the one before, as close up beneath it as the rock allows.
  let x = 0, dir = 1, lo = 0, hi = 0; const bottom = new Map();
  stack.forEach((S, b) => {
    S.x0 = x; S.dir = dir; S.y0 = 0;
    const up = new Map(), down = new Map();
    for (const [i, y, c] of S.cells.values()) { if (c === '#') continue; const cx = x + dir * i; up.set(cx, Math.max(up.get(cx) ?? -99, y)); down.set(cx, Math.min(down.get(cx) ?? 99, y)); }
    if (b > 0) {
      const A = stack[b - 1]; S.y0 = A.y0 + A.end - 4;
      for (const [cx, t] of up) for (const near of [cx - 1, cx, cx + 1]) if (bottom.has(near)) S.y0 = Math.min(S.y0, bottom.get(near) - ROCK - t);
    }
    for (const [cx, d] of down) bottom.set(cx, Math.min(bottom.get(cx) ?? 999, S.y0 + d));
    const end = x + dir * S.len; lo = Math.min(lo, x, end); hi = Math.max(hi, x, end);
    S.xEnd = end; x = end; dir = -dir;
  });
  let low = 999, high = -999;
  for (const S of stack) for (const [, y, c] of S.cells.values()) if (c !== '#') { low = Math.min(low, S.y0 + y); high = Math.max(high, S.y0 + y); }
  const W = hi - lo + 1 + SIDE * 2, H = high - low + 1 + BASE + TOP, sx = SIDE - lo, sy = BASE - low, g = new Grid(W, H);
  if (W > (o.widest || 96) || H > (o.tallest || 64)) return null;
  g.jumps = true;
  const places = [], traps = [], nooks = [], hangs = [];
  stack.forEach((S, b) => {
    const X = (i) => S.x0 + S.dir * i + sx, Y = (y) => y + S.y0 + sy;
    for (const [i, y, c] of S.cells.values()) g.set(X(i), Y(y), c);
    for (const p of S.places) places.push({ x: X(p.i), h: Y(p.y), roof: Y(p.y) + p.high - 1, dir: S.dir, band: b, side: p.side, used: false });
    for (const t of S.traps) { const x0 = X(t.i), x1 = X(t.to), T = { kind: t.kind, x0: Math.min(x0, x1), x1: Math.max(x0, x1), y: Y(t.y), dir: S.dir }; if (t.roof !== undefined) { T.roof = Y(t.roof); T.back = X(t.from); T.ahead = X(t.until); } traps.push(T); }
    for (const k of S.nooks) if (k.d) nooks.push({ ax: X(k.i), h: Y(k.y), d: k.d * S.dir, side: k.side });
    for (const [i, y] of S.hangs) hangs.push([X(i), Y(y)]);
  });
  // ladders: in from the top, down from storey to storey, and out at the bottom
  const column = (cx, from, to) => { for (let y = from; y <= to; y++) g.set(cx, y, 'H'); };
  const startX = stack[0].x0 + sx; column(startX, stack[0].y0 + sy, H - 1);
  for (let b = 0; b + 1 < n; b++) { const A = stack[b], cx = A.xEnd + sx, top = A.y0 + A.end + sy; column(cx, stack[b + 1].y0 + sy, top); for (let y = top + 1; y <= top + 2; y++) g.set(cx, y, '.'); nooks.push({ ax: cx, h: top, d: A.dir }); }
  const last = stack[n - 1]; let exit = null;
  if (!o.boss) { const cx = last.xEnd + sx, top = last.y0 + last.end + sy; column(cx, 0, top); for (let y = top + 1; y <= top + 2; y++) g.set(cx, y, '.'); exit = { x: cx, top }; nooks.push({ ax: cx, h: top, d: last.dir }); }

  places.forEach((p, i) => { p.i = i; });
  const main = places.filter((p) => !p.side), side = places.filter((p) => p.side);
  if (main.length < o.creatures.length + 4) return null;
  const crowded = (p, room) => places.some((q) => q.used && Math.abs(q.h - p.h) < 3 && Math.abs(q.x - p.x) < room);
  const take = (list, from, to, gap) => {
    for (const room of [gap, 2, 1]) for (let tries = 0; tries < 30; tries++) {
      const p = list[Math.min(list.length - 1, Math.floor((from + r() * (to - from)) * list.length))];
      if (p && !p.used && !crowded(p, room)) { p.used = true; return p; }
    }
    return null;
  };
  const stops = [], nav0 = new Nav(g);
  const stand = (p, beside) => { for (const x of beside ? [p.x - p.dir, p.x + p.dir, p.x] : [p.x]) { const q = nav0.node(x, p.h); if (q && q.floor) return [x, p.h]; } return [p.x, p.h]; };
  const add = (type, list, from, to, extra) => { const p = take(list, from, to, 3); if (!p) return false; stops.push({ type, x: p.x + 0.5, y: p.h, standAt: stand(p, true), at: p.i, roof: p.roof, ...extra }); return true; };
  if (o.fountain) add('fountain', main, o.boss ? 0.86 : 0.45, o.boss ? 1 : 0.85, {});
  const mobs = [], flies = { bat: 1, spider: 1, wasp: 1, wisp: 1 };
  o.creatures.forEach((kind, i) => {
    const p = take(main, i / o.creatures.length, (i + 1) / o.creatures.length, 3); if (!p) return;
    const y = kind === 'bat' ? p.roof + 0.75 : kind === 'spider' ? p.roof + 0.8 : flies[kind] ? p.h + 1.5 : p.h;
    mobs.push({ kind, x: p.x + 0.5, y });
    stops.push({ type: 'prowl', x: p.x + 0.5, y: p.h, standAt: stand(p, !(kind === 'bat' || kind === 'spider')), at: p.i + 0.5 });
  });
  // chests go up on the galleries and down in the cellars first, then anywhere
  for (let i = 0; i < (o.chests || 0); i++) { const gold = (o.chestGold || 14) + Math.floor(r() * 12); if (!add('chest', side, i / o.chests, (i + 1) / o.chests, { gold })) add('chest', main, 0.15 + 0.7 * i / o.chests, 0.15 + 0.7 * (i + 1) / o.chests, { gold }); }
  for (let i = 0; i < (o.gather || 0); i++) { const what = r() < 0.4 ? { item: 'glowcap', amount: 2 } : { item: 'crystal shard', amount: 1 + Math.floor(r() * 2) }; if (i % 2 || !add('gather', side, 0, 1, what)) add('gather', main, i / o.gather, (i + 1) / o.gather, what); }
  if (o.rest) add('rest', main, 0.3, 0.7, {});
  if (o.cocoon && add('cocoon', main, 0.2, 0.9, {})) { const s = stops[stops.length - 1]; s.y = s.roof + 1 - 0.8; }
  stops.sort((a, b) => a.at - b.at);
  if (exit) stops.push({ type: 'exit', x: exit.x + 0.5, y: exit.top, standAt: [exit.x, 0] });
  else {
    const X = (i) => last.x0 + last.dir * i + sx, h = last.y0 + last.end + sy, bx = X(last.arena + 10), tx = X(last.arena + 16);
    mobs.push({ kind: o.boss.kind, x: bx + 0.5, y: o.boss.hangs ? h + 2.4 : h, name: o.boss.name });
    stops.push({ type: 'treasure', x: tx + 0.5, y: h, standAt: [tx - last.dir, h], gold: o.boss.gold, materials: o.boss.materials || {} });
  }

  const floor = { grid: g, start: { x: startX, y: H - 1 }, mobs, stops, secret: null, secrets: [], traps, decor: [], shape: 'rooms' };
  const walk = () => {                                         // every standing place on the way through, or null if the way is broken
    const nav = new Nav(floor.grid), seen = new Set(), used = { jump: 0, drop: 0, climb: 0 }; let at = nav.node(floor.start.x, H - 1);
    for (const s of floor.stops) {
      const to = nav.node(s.standAt[0], s.standAt[1]), path = at && to ? nav.path(at, to) : null;
      if (!path) return null;
      for (const step of path) { seen.add(step.node.key); if (used[step.kind] !== undefined) used[step.kind]++; } at = to;
    }
    floor.moves = used; return seen;
  };
  const way = walk(); if (!way) return null;
  if (floor.moves.jump < (o.boss ? 2 : 4) || traps.filter((t) => t.roof !== undefined).length < (o.boss ? 1 : 3)) return null;      // never a floor without jumps and traps

  // hidden rooms, behind cracked walls at the ends of things: those passed on the way first, then those off to the side
  const decor = floor.decor, gems = o.gems || ['cyan', 'magenta'], glow = o.glow || ['teal', 'violet', 'pink'];
  const order = nooks.map((k) => ({ ...k, passed: way.has(k.h * W + k.ax), dice: r() })).sort((p, q) => (q.passed - p.passed) || (p.dice - q.dice));
  for (const k of order) {
    if (floor.secrets.length >= (o.secrets || 0)) break;
    const long = r() < 0.35 ? 7 : r() < 0.5 ? 5 : 4, high = long === 7 ? 4 : 3, cell = (i) => k.ax + k.d * i;
    let ok = nav0.node(k.ax, k.h) !== null && g.get(cell(1), k.h - 1) === '#';
    for (let i = 1; i <= long + 2 && ok; i++) for (let y = k.h - 2; y <= k.h + high + 1; y++) if (cell(i) < 1 || cell(i) > W - 2 || y < 1 || y >= H || g.get(cell(i), y) !== '#') { ok = false; break; }
    if (!ok) continue;
    const wall = [[cell(1), k.h], [cell(1), k.h + 1]]; for (const [x0, y0] of wall) g.set(x0, y0, '%');
    for (let i = 2; i <= long + 1; i++) for (let y = k.h; y < k.h + high; y++) g.set(cell(i), y, '.');
    floor.secrets.push({ wall, standAt: [k.ax, k.h], noticeAt: [k.ax, k.h], chest: { x: cell(long) + 0.5, y: k.h }, chestStandAt: [cell(long - 1), k.h], gold: Math.round((o.chestGold || 14) * (long === 7 ? 3 : 2)) + Math.floor(r() * 15), gems: long === 7 ? 2 : r() < 0.6 ? 1 : 0 });
    if (long >= 5) decor.push({ kind: 'crystals', color: gems[floor.secrets.length % gems.length], x: cell(3) + 0.5, y: k.h, z: -0.9, count: 5, size: 0.9, light: 2.6 });
  }
  if (floor.secrets.length < Math.min(1, o.secrets || 0)) return null;
  floor.secret = floor.secrets[0] || null;

  // glowing things, each a lamp, spread over every bit of ground and the roofs of the big rooms
  const busy = (x, y) => stops.some((s) => Math.abs(s.x - x) < 1.1 && Math.abs(s.y - y) < 2) || traps.some((t) => x > t.x0 - 0.6 && x < t.x1 + 1.6 && Math.abs(t.y - y) < 1.5) || floor.secrets.some((s) => Math.abs(s.chest.x - x) < 1.2 && s.chest.y === y);
  const lamps = []; let c = Math.floor(r() * 3);
  const far = (x, y, d) => !lamps.some(([lx, ly]) => Math.abs(lx - x) < d && Math.abs(ly - y) < 4);
  for (const [x, y] of hangs) if (g.get(x, y) === '#' && g.get(x, y - 1) === '.') { decor.push({ kind: 'crystals', color: gems[c++ % gems.length], x: x + 0.5, y, z: -0.3, count: 6, size: 1.3, light: 4.6, hanging: true }); lamps.push([x, y - 1]); }
  const ground = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g.get(x, y) === '.' && g.get(x, y - 1) === '#' && g.get(x, y + 1) === '.') ground.push([x, y]);
  for (let i = ground.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ground[i], ground[j]] = [ground[j], ground[i]]; }
  for (const [x, y] of ground) {
    if (lamps.length > 46) break;
    if (!far(x, y, 5) || busy(x + 0.5, y)) continue;
    lamps.push([x, y]); const color = glow[c++ % glow.length];
    if (r() < 0.3) decor.push({ kind: 'crystals', color: gems[r() < 0.6 ? 0 : gems.length - 1], x: x + 0.5, y, z: -1.0, count: 4 + Math.floor(r() * 3), size: 0.9 + r() * 0.4, light: 4 });
    else decor.push({ kind: 'mushrooms', color, x: x + 0.5, y, z: -0.9 - r() * 0.2, count: 3 + Math.floor(r() * 3), size: 0.9 + r() * 0.6, light: 3.4 + r() * 1.4 });
  }
  if (o.flip) { turn(floor); if (!walk()) return null; }
  return floor;
}

// Turn a finished floor left to right.
function turn(f) {
  const g = f.grid, W = g.w, out = new Grid(W, g.h), cell = (x) => W - 1 - x, at = (x) => W - x, spot = (p) => [cell(p[0]), p[1]]; out.jumps = true;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < W; x++) out.set(cell(x), y, g.get(x, y));
  f.grid = out; f.start.x = cell(f.start.x);
  for (const m of f.mobs) m.x = at(m.x);
  for (const s of f.stops) { s.x = at(s.x); s.standAt = spot(s.standAt); }
  for (const d of f.decor) d.x = at(d.x);
  for (const t of f.traps) { [t.x0, t.x1] = [cell(t.x1), cell(t.x0)]; t.dir = -t.dir; if (t.back !== undefined) { t.back = cell(t.back); t.ahead = cell(t.ahead); } }
  for (const s of f.secrets) { s.wall = s.wall.map(spot); s.standAt = spot(s.standAt); s.noticeAt = spot(s.noticeAt); s.chest = { x: at(s.chest.x), y: s.chest.y }; s.chestStandAt = spot(s.chestStandAt); }
}
