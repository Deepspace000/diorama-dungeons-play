// Builds one floor of a dungeon in area three: far larger and more winding than the floors of the Painted
// Hills (src/sim/rooms.js), which it borrows its ideas from. The same recipe always gives the same floor.
//
// A floor is a few long legs. A leg is a string of rooms (src/area3/pieces.js) walked in one direction; the
// rooms climb and fall as they go, so a leg may rise up a spire, cross the battlements and come down again. At the
// far end of a leg a ladder goes down to the start of the next, which runs back the other way, tucked in as close
// under (or round) the one before as the rock allows.
//
// recipe: {
//   seed,
//   legs: [ ['hall', ['chasm', { variant: 'pillar' }], 'spire', ...], ... ]       the rooms of each leg, in order. A name, or [name, options]
//   filler: 0.3                                                                   the chance of a short hall between two rooms
//   traps: ['spikes', ...], pit: 'water' | 'spikes' | 'embers',
//   creatures: ['wisp', ...], chests, chestGold, gather, fountain, rest, cocoon, secrets,
//   boss: { kind, name, gold, materials, hangs }, glow: [colours], gems: [colours],
//   rooms: { name: function }                                                     extra kinds of room, for a dungeon of its own
//   widest, tallest: the most the floor may measure in blocks
// }
// A floor comes out as the other generators' floors do ({ grid, start, mobs, stops, secrets, traps, decor }), and
// also carries `feats`: pieces of scenery for src/area3/props3.js to draw (windows, bridges, columns, water).
import { Grid, Nav } from '../sim/grid.js';
import { rng } from '../sim/rng.js';
import { PIECES, Leg, pick, stand } from './pieces.js';

const SIDE = 8, BASE = 3, TOP = 7, ROCK = 3;

export function makeCastle(recipe) {
  let last = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const floor = tryCastle({ ...recipe, seed: recipe.seed + attempt * 101 }, (why) => { last = why; });
    if (floor) return floor;
  }
  throw new Error('no workable floor for seed ' + recipe.seed + ': ' + last);
}

// the arena where a boss waits: a tall hall with a dais and a window at the end
const ARENA = {
  arena(L, a, y) {
    const w = 28, high = 14;
    L.air(a, a + w - 1, y, y + high - 1);
    for (let k = 0; k < 4; k++) stand(L, a + 16 + k, y + 0.5 * (k + 1), 2);
    for (let i = a + 20; i < a + w; i++) stand(L, i, y + 2, 3);
    for (const i of [4, 10, 16, 22]) L.feat('column', a + i, y, { top: y + high - 2, big: 1 });
    for (const i of [7, 13, 19]) L.feat('window', a + i, y + 6, { w: 2, h: 6, top: 'point' });
    L.feat('chandelier', a + 8, y + high - 1, { drop: 3 }); L.feat('chandelier', a + 18, y + high - 1, { drop: 3 });
    L.feat('hall', a, y, { i1: a + w - 1, top: y + high });
    L.place(a + 2, y, 7);
    return { w, y: y + 2 };
  },
};

function tryCastle(o, fail) {
  const r = rng(o.seed), kinds = { ...PIECES, ...ARENA, ...(o.rooms || {}) }, legs = [];
  const want = (name, y, lo, hi) => (name === 'longstair' ? (y > hi ? -1 : y < lo ? 1 : 0) : 0);
  o.legs.forEach((plan, b) => {
    const S = new Leg(); S.air(0, 3, 0, 4); S.place(2, 0, 5); S.nook(0, 0, -1);
    let a = 4, y = 0, before = '';
    const list = plan.slice(); if (b === o.legs.length - 1 && o.boss) list.push('arena');
    for (const item of list) {
      const [name, opt] = Array.isArray(item) ? item : [item, {}];
      if (!kinds[name]) throw new Error('no room called ' + name);
      if (before && before !== 'hall' && name !== 'hall' && r() < (o.filler ?? 0.3)) { const h = kinds.hall(S, a, y, r, o); a += h.w; }
      const made = kinds[name](S, a, y, r, { ...o, ...opt, deep: o.deepFrom !== undefined && b >= o.deepFrom, want: opt.want ?? want(name, y, -14, 14) });
      if (!made) { fail(name + ' would not fit'); return; }
      if (name === 'arena') S.arena = a;
      a += made.w; y = made.y; before = name;
    }
    S.air(a, a + 2, y, y + 4); S.place(a, y, 5); a += 3;
    S.len = a; S.end = y; legs.push(S);
  });
  if (legs.length !== o.legs.length) return null;

  // Where each leg goes: it starts under the end of the one before, as close up beneath it as the rock allows.
  let x = 0, dir = 1, lo = 0, hi = 0; const bottom = new Map();
  legs.forEach((S, b) => {
    S.x0 = x; S.dir = dir; S.y0 = 0;
    const up = new Map(), down = new Map();
    for (const [i, y, c] of S.cells.values()) { if (c === '#') continue; const cx = x + dir * i; up.set(cx, Math.max(up.get(cx) ?? -99, y)); down.set(cx, Math.min(down.get(cx) ?? 99, y)); }
    if (b > 0) {
      const A = legs[b - 1], deep = o.deepFrom !== undefined && b >= o.deepFrom; S.y0 = A.y0 + A.end - (deep ? o.deepDrop ?? 13 : 6) - (deep && o.outdoor ? Math.max(...up.values()) - 4 : 0);
      if (!o.outdoor) for (const [cx, t] of up) for (const near of [cx - 1, cx, cx + 1]) if (bottom.has(near)) S.y0 = Math.min(S.y0, bottom.get(near) - ROCK - t);
      if (o.deepFrom !== undefined && b >= o.deepFrom) {       // a leg deep underground (area four): the land above it goes on at the height it left, and the leg lies wholly beneath
        if (b === o.deepFrom) o.surface = A.y0 + A.end;
        if (o.deepFrom > 0) S.y0 = Math.min(S.y0, o.surface - (o.deepDrop ?? 13) - Math.max(...up.values()));
      }
    }
    for (const [cx, d] of down) bottom.set(cx, Math.min(bottom.get(cx) ?? 999, S.y0 + d));
    const end = x + dir * S.len; lo = Math.min(lo, x, end); hi = Math.max(hi, x, end);
    S.deep = o.deepFrom !== undefined && b >= o.deepFrom;
    S.xEnd = end; x = end; if (!o.outdoor) dir = -dir;         // outdoors (area four) the land runs on one way, each level lower than the last, under an open sky
  });
  let low = 999, high = -999;
  for (const S of legs) for (const [, y, c] of S.cells.values()) if (c !== '#') { low = Math.min(low, S.y0 + y); high = Math.max(high, S.y0 + y); }
  const W = hi - lo + 1 + SIDE * 2, H = high - low + 1 + BASE + TOP + 3, sx = SIDE - lo, sy = BASE - low + 3, g = new Grid(W, H);
  if (W > (o.widest || 170) || H > (o.tallest || 125)) { fail(`too big: ${W} x ${H}`); return null; }
  g.jumps = true;
  const places = [], traps = [], nooks = [], feats = [];
  legs.forEach((S, b) => {
    const X = (i) => S.x0 + S.dir * i + sx, Y = (y) => y + S.y0 + sy;
    for (const [i, y, c] of S.cells.values()) g.set(X(i), Y(y), c);
    for (const p of S.places) places.push({ x: X(p.i), h: Y(p.y), roof: Y(p.y) + p.high - 1, dir: S.dir, band: b, side: p.side, used: false });
    for (const t of S.traps) { const x0 = X(t.i), x1 = X(t.to), T = { kind: t.kind, x0: Math.min(x0, x1), x1: Math.max(x0, x1), y: Y(t.y), dir: S.dir }; if (t.roof !== undefined) { T.roof = Y(t.roof); T.back = X(t.from); T.ahead = X(t.until); } traps.push(T); }
    for (const k of S.nooks) if (k.d) nooks.push({ ax: X(k.i), h: Y(k.y), d: k.d * S.dir, side: k.side });
    for (const f of S.feats) {
      const e = { ...f, dir: S.dir }; e.x = X(f.i); if (f.i1 !== undefined) { const x1 = X(f.i1); e.x1 = Math.max(e.x, x1); e.x = Math.min(e.x, x1); }
      e.y = Y(f.y); for (const k of ['top', 'base', 'to', 'cover']) if (e[k] !== undefined) e[k] = Y(e[k]);
      for (const k of ['hs', 'floors', 'roofs']) if (e[k]) { e[k] = e[k].map(Y); if (S.dir < 0) e[k].reverse(); }
      delete e.i; delete e.i1; feats.push(e);
    }
  });
  // ladders: in from the top, down from leg to leg, and out at the bottom
  const column = (cx, from, to) => { for (let y = from; y <= to; y++) g.set(cx, y, 'H'); };
  const startX = legs[0].x0 + sx; column(startX, legs[0].y0 + sy, H - 1);
  for (let y = legs[0].y0 + sy + 1; y < H; y++) for (const dx of [-1, 1]) if (g.get(startX + dx, y) === '#' && y > legs[0].y0 + sy + 6) { /* the shaft stays narrow */ }
  for (let b = 0; b + 1 < legs.length; b++) { const A = legs[b], cx = A.xEnd + sx, top = A.y0 + A.end + sy; column(cx, legs[b + 1].y0 + sy, top); for (let y = top + 1; y <= top + 3; y++) g.set(cx, y, '.'); nooks.push({ ax: cx, h: top, d: A.dir }); }
  const last = legs[legs.length - 1]; let exit = null;
  if (!o.boss) { const cx = last.xEnd + sx, top = last.y0 + last.end + sy; column(cx, top - 6, top); for (let y = top + 1; y <= top + 3; y++) g.set(cx, y, '.'); exit = { x: cx, top }; }

  if (o.outdoor && o.deepFrom !== 0) {                         // open sky: nothing above the highest open block of each column, except where a room is covered over
    for (const S of legs) if (S.deep) feats.push({ kind: 'deep', x: S.x0 + sx, x1: S.xEnd + sx - 1, y: 0, cover: o.surface + sy - 1 });      // over a deep leg the sky starts at the land above it
    const cover = new Map(); for (const f of feats) if (f.cover !== undefined) for (let cx = f.x; cx <= (f.x1 ?? f.x); cx++) cover.set(cx, Math.max(cover.get(cx) ?? 0, f.cover));
    const sky = []; for (let cx = 0; cx < W; cx++) { let top = -1; for (let y = H - 1; y >= 0; y--) if (g.get(cx, y) !== '#') { top = y; break; } sky.push(top < 0 ? -1 : Math.max(top, cover.get(cx) ?? 0) + 1); }
    for (let cx = 1; cx < W; cx++) if (sky[cx] < 0 && sky[cx - 1] >= 0) sky[cx] = sky[cx - 1] + 2;                  // the land past either end: a bank a little higher than the path
    for (let cx = W - 2; cx >= 0; cx--) if (sky[cx] < 0 && sky[cx + 1] >= 0) sky[cx] = sky[cx + 1] + 2;
    for (let cx = 0; cx < W; cx++) for (let y = sky[cx]; y < H; y++) if (g.get(cx, y) === '#') g.set(cx, y, '.');
  }
  places.forEach((p, i) => { p.i = i; });
  const main = places.filter((p) => !p.side), side = places.filter((p) => p.side);
  if (main.length < o.creatures.length + 4) { fail('too few places'); return null; }
  const crowded = (p, room) => places.some((q) => q.used && Math.abs(q.h - p.h) < 3 && Math.abs(q.x - p.x) < room);
  const take = (list, from, to, gap) => {
    for (const room of [gap, 2, 1]) for (let tries = 0; tries < 30; tries++) {
      const p = list[Math.min(list.length - 1, Math.floor((from + r() * (to - from)) * list.length))];
      if (p && !p.used && !crowded(p, room)) { p.used = true; return p; }
    }
    return null;
  };
  const stops = [], nav0 = new Nav(g);
  const stand0 = (p, beside) => { for (const x of beside ? [p.x - p.dir, p.x + p.dir, p.x] : [p.x]) { const q = nav0.node(x, p.h); if (q && q.floor) return [x, p.h]; } return [p.x, p.h]; };
  const add = (type, list, from, to, extra) => { const p = take(list, from, to, 3); if (!p) return false; stops.push({ type, x: p.x + 0.5, y: p.h, standAt: stand0(p, true), at: p.i, roof: p.roof, ...extra }); return true; };
  // a fountain: where the fountain court is, or else anywhere
  const fount = feats.find((f) => f.kind === 'fountain');
  if (o.fountain) {
    if (fount) { const fx = Math.floor((fount.x + fount.x1) / 2); let near = null; for (const p of places) if (p.h === fount.y && Math.abs(p.x - fx) <= 3 && (!near || Math.abs(p.x - fx) < Math.abs(near.x - fx))) near = p; stops.push({ type: 'fountain', x: fx + 0.5, y: fount.y, standAt: [fx - 1, fount.y], at: near ? near.i : 0, roof: fount.y + 6 }); if (near) near.used = true; }
    else add('fountain', main, 0.4, 0.9, {});
  }
  const mobs = [], flies = { bat: 1, spider: 1, wasp: 1, wisp: 1 };
  o.creatures.forEach((c, i) => {                             // a creature is a kind, or { kind, name, mini }: a mini boss (area four)
    const p = take(main, i / o.creatures.length, (i + 1) / o.creatures.length, 3); if (!p) return;
    const kind = c.kind || c, how = (o.minds && o.minds[kind]) || kind;      // minds: a new kind is placed as the creature whose mind it has
    const y = how === 'bat' ? p.roof + 0.75 : how === 'spider' ? p.roof + 0.8 : flies[how] ? p.h + 1.5 : p.h;
    mobs.push(c.kind ? { kind, x: p.x + 0.5, y, name: c.name, mini: c.mini } : { kind, x: p.x + 0.5, y });
    stops.push({ type: 'prowl', x: p.x + 0.5, y: p.h, standAt: stand0(p, !(how === 'bat' || how === 'spider')), at: p.i + 0.5 });
  });
  for (let i = 0; i < (o.chests || 0); i++) { const gold = (o.chestGold || 14) + Math.floor(r() * 12); if (!add('chest', side, i / o.chests, (i + 1) / o.chests, { gold })) add('chest', main, 0.15 + 0.7 * i / o.chests, 0.15 + 0.7 * (i + 1) / o.chests, { gold }); }
  for (let i = 0; i < (o.gather || 0); i++) { const what = r() < 0.4 ? { item: 'glowcap', amount: 2 } : { item: 'crystal shard', amount: 1 + Math.floor(r() * 2) }; if (i % 2 || !add('gather', side, 0, 1, what)) add('gather', main, i / o.gather, (i + 1) / o.gather, what); }
  if (o.rest) add('rest', main, 0.3, 0.7, {});
  if (o.cocoon && add('cocoon', main, 0.2, 0.9, {})) { const s = stops[stops.length - 1]; s.y = s.roof + 1 - 0.8; }
  stops.sort((p, q) => p.at - q.at);
  if (exit) stops.push({ type: 'exit', x: exit.x + 0.5, y: exit.top, standAt: [exit.x, exit.top - 6] });
  else {
    const X = (i) => last.x0 + last.dir * i + sx, h = last.y0 + last.end + sy, hh = h, bx = X(last.arena + 22), tx = X(last.arena + 26);
    mobs.push({ kind: o.boss.kind, x: bx + 0.5, y: o.boss.hangs ? hh + 2.4 : hh, name: o.boss.name });
    stops.push({ type: 'treasure', x: tx + 0.5, y: hh, standAt: [tx - last.dir, hh], gold: o.boss.gold, materials: o.boss.materials || {} });
  }

  const floor = { grid: g, start: { x: startX, y: H - 1 }, mobs, stops, secret: null, secrets: [], traps, decor: [], feats, shape: 'castle', calm: true };
  const softs = feats.filter((f) => f.soft);                   // somewhere soft to land (a deep cloud): a fall of any height onto it is safe
  if (softs.length) { g.soft = new Set(); for (const f of softs) for (let cx = f.x; cx <= f.x1; cx++) g.soft.add(f.y * W + cx); }
  if (o.openAir) floor.openAir = true;                         // floating land: a flier may hang in the open air with ground straight below it
  if (o.theme) floor.theme = o.theme;                          // a floor in a theme of its own (the star ship at the end of the Star Reaches)
  if (o.shipAhead) floor.shipAhead = true;
  if (o.storm) { floor.storm = true; floor.dim = o.dim ?? 0.5; } else if (o.dim !== undefined) floor.dim = o.dim;       // under a thunderstorm from end to end: the day is dim (area four's sky floors)
  if (o.outdoor && o.deepFrom === 0) floor.sunless = true;      // a floor of area four that lies wholly under the ground: no sky anywhere, though its way in comes down from above
  const walk = () => {                                         // every standing place on the way through, or null if the way is broken
    const nav = new Nav(floor.grid), seen = new Set(), used = { jump: 0, drop: 0, climb: 0, hop: 0 }; let at = nav.node(floor.start.x, H - 1);
    for (const s of floor.stops) {
      const to = nav.node(s.standAt[0], s.standAt[1]), path = at && to ? nav.path(at, to) : null;
      if (!path) { fail(`no way to a ${s.type} at ${s.standAt}`); return null; }
      for (const step of path) { seen.add(step.node.key); if (used[step.kind] !== undefined) used[step.kind]++; } at = to;
    }
    floor.moves = used; return seen;
  };
  const way = walk(); if (!way) return null;
  const over = (m) => { if (!o.openAir) return false; for (let yy = Math.floor(m.y); yy >= Math.floor(m.y) - 8; yy--) { const n = nav0.node(Math.floor(m.x), yy); if (n && n.floor) return true; } return false; };       // a flier in the open air, with ground straight below it
  if (!mobs.every((m) => { const q = nav0.nearestFloor(m.x, m.y); return (q && Math.abs(q.x + 0.5 - m.x) < 4) || over(m); })) { fail('a creature is lost'); return null; }

  // hidden rooms, behind cracked walls at the ends of things
  const gems = o.gems || ['cyan', 'magenta'], glow = o.glow || ['teal', 'violet', 'pink'], decor = floor.decor;
  const order = nooks.map((k) => ({ ...k, passed: way.has(k.h * W + k.ax), dice: r() })).sort((p, q) => (q.passed - p.passed) || (p.dice - q.dice));
  for (const k of [...order, ...order.map((q) => ({ ...q, small: true }))]) {      // a second pass fits small closets where a big room would not go
    if (floor.secrets.length >= (o.secrets || 0)) break;
    if (k.small && floor.secrets.some((s) => s.standAt[0] === k.ax && s.standAt[1] === k.h)) continue;
    const long = k.small ? 3 : r() < 0.35 ? 7 : r() < 0.5 ? 5 : 4, high2 = long === 7 ? 4 : k.small ? 2 : 3, rim = k.small ? 1 : 2, cell = (i) => k.ax + k.d * i;
    let ok = nav0.node(k.ax, k.h) !== null && g.get(cell(1), k.h - 1) === '#';
    for (let i = 1; i <= long + rim && ok; i++) for (let y = k.h - rim; y <= k.h + high2 + rim - 1; y++) if (cell(i) < 1 || cell(i) > W - 2 || y < 1 || y >= H || g.get(cell(i), y) !== '#') { ok = false; break; }
    if (!ok) continue;
    const wall = [[cell(1), k.h], [cell(1), k.h + 1]]; for (const [x0, y0] of wall) g.set(x0, y0, '%');
    for (let i = 2; i <= long + 1; i++) for (let y = k.h; y < k.h + high2; y++) g.set(cell(i), y, '.');
    floor.secrets.push({ wall, standAt: [k.ax, k.h], noticeAt: [k.ax, k.h], chest: { x: cell(long) + 0.5, y: k.h }, chestStandAt: [cell(long - 1), k.h], gold: Math.round((o.chestGold || 14) * (long === 7 ? 3 : 2)) + Math.floor(r() * 15), gems: long === 7 ? 2 : r() < 0.6 ? 1 : 0 });
    if (long >= 5) decor.push({ kind: 'crystals', color: gems[floor.secrets.length % gems.length], x: cell(3) + 0.5, y: k.h, z: -0.9, count: 5, size: 0.9, light: 2.6 });
  }
  floor.secret = floor.secrets[0] || null;

  // a few glowing things on the ground, as lamps: the rest of the light is the scenery's (props3.js)
  const busy = (x, y) => stops.some((s) => Math.abs(s.x - x) < 1.1 && Math.abs(s.y - y) < 2) || traps.some((t) => x > t.x0 - 0.6 && x < t.x1 + 1.6 && Math.abs(t.y - y) < 1.5) || floor.secrets.some((s) => Math.abs(s.chest.x - x) < 1.2 && s.chest.y === y);
  const lamps = []; let c = Math.floor(r() * 3);
  const far = (x, y, d) => !lamps.some(([lx, ly]) => Math.abs(lx - x) < d && Math.abs(ly - y) < 4);
  const ground = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g.get(x, y) === '.' && g.get(x, y - 1) === '#' && g.get(x, y + 1) === '.' && way.has(y * W + x)) ground.push([x, y]);
  for (let i = ground.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ground[i], ground[j]] = [ground[j], ground[i]]; }
  for (const [x, y] of ground) {
    if (lamps.length > (o.lamps ?? 24)) break;
    if (!far(x, y, 9) || busy(x + 0.5, y)) continue;
    lamps.push([x, y]);
    if (r() < 0.5) decor.push({ kind: 'crystals', color: gems[r() < 0.6 ? 0 : gems.length - 1], x: x + 0.5, y, z: -1.0, count: 4 + Math.floor(r() * 3), size: 0.9 + r() * 0.4, light: 3 });
    else decor.push({ kind: 'mushrooms', color: glow[c++ % glow.length], x: x + 0.5, y, z: -0.9 - r() * 0.2, count: 3 + Math.floor(r() * 3), size: 0.9 + r() * 0.6, light: 3 + r() * 1.2 });
  }
  void pick;
  return floor;
}
