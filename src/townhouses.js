// Where the residents' houses go (src/game/houses.js says what they cost and bring).
//
// Each house gets a zone of ground at the edge of the town, worked out once when the town is built, whether
// or not the house has been bought yet:
//   - a 3 by 3 plot for the house itself, with its door facing one of four ways, and a garden round it,
//   - a lane from the door to the nearest trail or the lane of an earlier house,
//   - a fenced field of its own, close by (the bigger the later the house).
// town.js draws the zone in two states (woods, and house) and shows one or the other.
// This file has no drawing in it, so tests can run it.

const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];      // the way a door faces: south, east, north, west (the town looks south-east)
export const FIELD_SIZES = [[4, 3], [5, 4], [5, 4], [6, 4], [6, 5], [7, 5], [7, 5], [8, 5], [8, 6], [8, 6], [9, 6], [9, 7], [10, 7], [10, 8]];
export const EXTRA_SIZES = [[4, 3], [5, 3], [5, 4], [6, 4], [7, 5], [8, 5], [6, 6], [9, 6], [4, 7], [10, 6], [7, 7]];      // the sizes of the extra fields that come with each house
export const YARD = 1;                                // cells of garden round the 3 by 3 plot
const key = (x, z) => x + ',' + z;

// ctx: rand (a seeded 0..1 generator), out(x, z) how far out from the middle somewhere is, near (how far out the first house may be), count,
//   ok(x, z): ground nobody has a use for (land, not too near the edge, clear of trails, fields, shops and the rest),
//   trail(x, z): is there a trail here (a lane may join it), bounds: { x0, z0, x1, z1 } to look in.
export function planHouses(ctx) {
  const { rand, out, ok, trail, count, bounds } = ctx, zones = [], lanes = new Set(), taken = new Set();      // taken: every cell a zone uses
  const rectCells = (x0, z0, x1, z1) => { const c = []; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) c.push([x, z]); return c; };
  const clear = (cells, pad, not) => cells.every(([x, z]) => { if (!ok(x, z)) return false; for (let dz = -pad; dz <= pad; dz++) for (let dx = -pad; dx <= pad; dx++) if (taken.has(key(x + dx, z + dz)) || (not && not.has(key(x + dx, z + dz)))) return false; return true; });
  const nearTrail = (x, z) => { for (const [dx, dz] of DIRS) if (trail(x + dx, z + dz) || lanes.has(key(x + dx, z + dz))) return true; return false; };

  for (let n = 0; n < count; n++) {
    const tgt = ctx.near + 1 + n * (ctx.grow || 0.75);
    const sizes = FIELD_SIZES.slice(Math.max(0, n - 6), n + 1).reverse();       // the field it would like, then smaller ones if there is no room
    let best = null, tried = 0;
    for (let t = 0; t < 14000 && tried < 100; t++) {
      const px = bounds.x0 + Math.floor(rand() * (bounds.x1 - bounds.x0)), pz = bounds.z0 + Math.floor(rand() * (bounds.z1 - bounds.z0));
      if (out(px + 1.5, pz + 1.5) < ctx.near) continue;
      const yard = rectCells(px - YARD, pz - YARD, px + 2 + YARD, pz + 2 + YARD);
      if (!clear(yard, 1)) continue;
      const dir = Math.floor(rand() * 4), f = DIRS[dir], door = [px + 1 + f[0] * 2, pz + 1 + f[1] * 2];      // the cell in front of the door
      const inYard = (x, z) => x >= px - YARD && x <= px + 2 + YARD && z >= pz - YARD && z <= pz + 2 + YARD;
      const mine = new Set(yard.map(([x, z]) => key(x, z)));
      // a lane from the door to the nearest trail: the cheapest way over ground nothing else uses, a little crooked
      const lane = laneTo(door, (x, z) => (inYard(x, z) ? ok(x, z) && !taken.has(key(x, z)) : ok(x, z) && !taken.has(key(x, z)) && !mine.has(key(x, z))), nearTrail, rand);
      if (!lane) continue;
      // a field of its own near the house, on ground the house and its lane do not use
      const cx = px + 1.5, cz = pz + 1.5, used = new Set([...mine, ...lane.map(([x, z]) => key(x, z))]); let field = null, fd = 1e9;
      for (const [fw0, fd0] of sizes) {
        for (let a = 0; a < 70; a++) {
          const [ex, ez] = rand() < 0.5 ? [fw0, fd0] : [fd0, fw0], ang = rand() * 6.2832, dist = 5 + rand() * 9;
          const x0 = Math.round(cx + Math.cos(ang) * dist * 1.2 - ex / 2), z0 = Math.round(cz + Math.sin(ang) * dist - ez / 2), d = Math.hypot(x0 + ex / 2 - cx, z0 + ez / 2 - cz);
          if (d >= fd || !clear(rectCells(x0 - 1, z0 - 1, x0 + ex, z0 + ez), 1, used)) continue;
          field = { x0, z0, x1: x0 + ex - 1, z1: z0 + ez - 1 }; fd = d;
        }
        if (field) break;
      }
      if (!field) continue;
      tried++;
      const score = Math.abs(out(cx, cz) - tgt) * 1.5 + lane.length * 0.5 + fd * 0.35 + rand() * 3;      // each house a little further out than the last
      if (!best || score < best.score) best = { score, px, pz, dir, field, lane, yard };
    }
    if (!best) break;
    const { px, pz, dir, field, lane, yard } = best;
    for (const [x, z] of [...yard, ...rectCells(field.x0 - 1, field.z0 - 1, field.x1 + 1, field.z1 + 1), ...lane]) taken.add(key(x, z));
    for (const [x, z] of lane) lanes.add(key(x, z));
    const wide = field.x1 - field.x0 >= field.z1 - field.z0;
    zones.push({ n, px, pz, dir, yard: { x0: px - YARD, z0: pz - YARD, x1: px + 2 + YARD, z1: pz + 2 + YARD }, field, lane, wide, along: rand() < 0.6 ? wide : !wide, extras: [] });
  }
  return zones;
}

// Cheapest crooked way from a start cell to any cell next to a trail, over cells that allow(x, z), as a list of cells (start first), or null.
function laneTo(start, allow, nearTrail, rand, limit = 40) {
  if (!allow(start[0], start[1])) return null;
  const dist = new Map([[key(start[0], start[1]), 0]]), from = new Map(), wob = new Map(), heap = [[0, start[0], start[1]]];
  const wobble = (x, z) => { const k = key(x, z); if (!wob.has(k)) wob.set(k, rand() * 0.9); return wob.get(k); };
  const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [d, x, z] = pop();
    if (d > dist.get(key(x, z)) + 1e-9) continue;
    if (nearTrail(x, z)) { const path = [[x, z]]; let k = key(x, z); while (from.has(k)) { const p = from.get(k); path.push(p); k = key(p[0], p[1]); } return path.reverse(); }
    if (d > limit) continue;
    for (const [dx, dz] of DIRS) {
      const nx = x + dx, nz = z + dz, k = key(nx, nz); if (!allow(nx, nz)) continue;
      const nd = d + 1 + wobble(nx, nz); if (nd < (dist.has(k) ? dist.get(k) : Infinity)) { dist.set(k, nd); from.set(k, [x, z]); push([nd, nx, nz]); }
    }
  }
  return null;
}

// The fence round a field: every cell touching it, except where a lane is. The gate is the middle of the side facing the house.
export function fenceOf(zone) {
  const { field: f, lane } = zone, inF = (x, z) => x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1, fence = new Set(), laneSet = new Set(lane.map(([x, z]) => key(x, z)));
  for (let z = f.z0 - 1; z <= f.z1 + 1; z++) for (let x = f.x0 - 1; x <= f.x1 + 1; x++) if (!inF(x, z) && !laneSet.has(key(x, z))) fence.add(key(x, z));
  const hx = zone.px + 1.5, hz = zone.pz + 1.5; let gate = null, gd = 1e9;
  for (const c of fence) {
    const [x, z] = c.split(',').map(Number), onX = x === f.x0 - 1 || x === f.x1 + 1, onZ = z === f.z0 - 1 || z === f.z1 + 1;
    if (onX === onZ) continue;           // not a corner
    const d = Math.hypot(x + 0.5 - hx, z + 0.5 - hz); if (d < gd) { gd = d; gate = c; }
  }
  if (gate) fence.delete(gate);
  return { fence, gate };
}

// Farmland beyond each house's first field: as many more fields, of every size, as the island has room for once the old farms are down, fenced like the first,
// and each belonging to the house whose turn it is to push the woods back that far (so they come with that house). Fills zone.extras.
// ctx: rand, out, ok(x, z) (free ground, clear of the zones too), zones, near, grow, bounds.
export function planExtras(ctx) {
  const { rand, out, ok, zones, bounds } = ctx, grow = ctx.grow || 0.75, count = zones.length, taken = new Set(), want = count * 3;
  const rectCells = (x0, z0, x1, z1) => { const c = []; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) c.push([x, z]); return c; };
  const clear = (cells) => cells.every(([x, z]) => ok(x, z) && !taken.has(key(x, z)));
  let made = 0; const list = [];
  for (let round = 0; round < want * 2 && made < want; round++) {
    let got = null, ex = 0, ez = 0;
    for (let a = 0, seen = 0; a < 3000 && seen < 25; a++) {
      if (a % 1000 === 0) { const [w0, d0] = EXTRA_SIZES[Math.max(0, Math.floor(rand() * EXTRA_SIZES.length) - Math.floor(a / 1000))]; [ex, ez] = rand() < 0.5 ? [w0, d0] : [d0, w0]; }
      const x0 = bounds.x0 + Math.floor(rand() * (bounds.x1 - bounds.x0 - ex)), z0 = bounds.z0 + Math.floor(rand() * (bounds.z1 - bounds.z0 - ez)), o = out(x0 + ex / 2, z0 + ez / 2);
      if (o < ctx.near + 0.5 || (got && o >= got.o) || !clear(rectCells(x0 - 1, z0 - 1, x0 + ex, z0 + ez))) continue;
      got = { x0, z0, x1: x0 + ex - 1, z1: z0 + ez - 1, o }; seen++;      // the nearest to the town of the places tried
    }
    if (!got) break;
    for (const [x, z] of rectCells(got.x0 - 1, got.z0 - 1, got.x1 + 1, got.z1 + 1)) taken.add(key(x, z));
    list.push(got); made++;
  }
  list.sort((p, q) => p.o - q.o);      // the nearest to the town come with the first houses, three to a house
  list.forEach((E, i) => { delete E.o; zones[Math.min(count - 1, Math.floor(i / 3))].extras.push({ ...E, hedge: rand() < 0.4, along: rand() < 0.5 }); });
  return made;
}
