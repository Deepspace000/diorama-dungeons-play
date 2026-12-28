// What a settled dungeon looks like inside once it has been taken back: flowers growing all through it, on every floor, and
// one more thing for each decoration bought (src/game/decor.js). Called from makeVillage (src/village.js) with the same put/lamp/glass
// it builds the houses with, so everything is merged into the floor's Bricks and lit with the dungeon's own light.
//   always      carpets of flowers in drifts along every floor (a strip left clear to walk on), vines up the walls, down the ledges and from the ceilings, a flower lattice on a back wall
//   1 gardens   big gardens between the houses: stone-edged beds, tall flowers, a path, a rose trellis, vegetable patches
//   2 baskets   (hanging baskets and window boxes are on the houses themselves, in village.js) more lattices
//   3 hedges    trimmed hedges round the gardens and along the walkways, with round bushes in pots
//   4 benches   benches and decorative street lamps
//   5 fountain  a stone fountain on the busiest floor
//   6 art       framed paintings and tapestries on the back wall, a small statue on a plinth
//   7 iron      wrought iron gates at the ladders and floor ends, a flowering stone archway
// Nothing stands in front of z 0.3 except flat flowers (the walkers use z 0.38 to 0.95), no ladder or house is covered, and nothing hangs in air.
import * as THREE from 'three';
import { PALETTE } from './dressing.js';
import { rng } from './sim/rng.js';

const hx = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mixc = (a, b, k) => a.map((c, i) => c + (b[i] - c) * k), mul = (t, k) => t.map((c) => c * k);
const LP = 'leaves_pale', BACKZ = -1.34;
const WARM = ['#ffd23c', '#ff9a50', '#ff7a6a', '#fff0c8'].map(hx), GREEN = [0.43, 0.68, 0.29];
const IR = '#2c2833', GOLD = [1.55, 1.2, 0.4], STONE = [1.15, 1.12, 1.1];
const o = { gap: 0, bevel: 0.03 };

export function dressInside(c) {
  const { put: put0, lamp, light, glass, floor, dungeonId, floorIndex, houses = [], taken = [], N = 0, busy = false, theme } = c;
  let bricks = 0; const put = (...a) => { bricks++; return put0(...a); };
  const R = rng(dungeonId * 4211 + floorIndex * 53 + 9), rr = (a, b) => a + (b - a) * R(), pick = (l) => l[Math.floor(R() * l.length)];
  const G = floor.grid, W = G.w, H = G.h, inb = (x, y) => x >= 0 && x < W && y >= 0 && y < H;
  const solid = (x, y) => inb(x, y) && G.get(x, y) === '#', air = (x, y) => inb(x, y) && G.get(x, y) === '.' && !G.ladder(x, y);
  const P = PALETTE[dungeonId] || PALETTE[2], BL = [...P.bloom.map(hx), hx(P.accent)], GRD = hx(P.ground);
  const leafT = () => { const k = 0.82 + R() * 0.3, g = mixc(GREEN, GRD, 0.18); return [g[0] * k, g[1] * k, g[2] * k]; };
  const boost = (t) => t.map((v) => v * 1.08);
  // drifts: a colour for each stretch of floor, so blooms gather in patches rather than confetti
  const drifts = []; for (let i = 0; i < 80; i++) drifts.push(R() < 0.1 ? pick(WARM) : pick(BL));
  const driftAt = (x, y) => drifts[(Math.floor(x / 2.3) * 7 + Math.floor(y) * 3 + dungeonId * 5 + 80 * 9) % 80];
  const mate = (t) => (R() < 0.12 ? pick(WARM) : t);
  const B = (m, x, y, z, w, h, d, tint, opt) => put(m, x, y + h / 2, z, w, h, d, { ...o, tint, ...opt });
  const iron = (x, y, z, w, h, d) => B(IR, x, y, z, w, h, d, [1.4, 1.35, 1.55], { gap: 0, bevel: 0.02 });
  const wood = (x, y, z, w, h, d, t = [1.1, 0.92, 0.8]) => B('planks', x, y, z, w, h, d, t, { gap: 0, bevel: 0.025 });
  const stone = (x, y, z, w, h, d, t = STONE, opt) => B("rock", x, y, z, w, h, d, t, { gap: 0.01, bevel: 0.045, ...opt });
  const leaf = (x, y, z, s = 1) => B(LP, x, y, z, 0.15 * s, 0.1 * s, 0.07, leafT(), { plain: true });
  const head = (x, y, z, col, s = 1) => { B(LP, x, y, z, 0.15 * s, 0.13 * s, 0.1 * s, boost(col), { gap: 0.005, bevel: 0.03 }); };
  const rose = (x, y, z, col) => { head(x, y, z, col, 1.15); B(LP, x, y + 0.02, z + 0.045, 0.08, 0.08, 0.05, boost(mul(col, 0.7)), { gap: 0, bevel: 0.02 }); };
  const star = (x, y, z, col) => { B(LP, x, y, z, 0.13, 0.04, 0.04, boost(col), { plain: true }); B(LP, x, y, z, 0.04, 0.13, 0.04, boost(col), { plain: true }); B(LP, x, y, z + 0.01, 0.05, 0.05, 0.05, [1.5, 1.3, 0.5], { plain: true }); };
  // a flower of the stalk kind, tall or short; kind picks the shape
  const flower = (x, y, z, col, h, kind = 0) => {
    const g = leafT(); B(LP, x, y, z, 0.04, h, 0.04, g, { plain: true });
    if (R() < 0.5) B(LP, x + (R() < 0.5 ? -0.06 : 0.06), y + h * 0.35, z, 0.11, 0.04, 0.05, leafT(), { plain: true });
    const yh = y + h;
    if (kind === 1) {                                           // sunflower: a brown disc with a ring of petals
      B(LP, x, yh - 0.04, z, 0.2, 0.2, 0.07, [0.55, 0.36, 0.18], { gap: 0, bevel: 0.03 });
      for (const [dx, dy] of [[0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]]) B(LP, x + dx, yh - 0.04 + dy, z - 0.01, dx ? 0.1 : 0.2, dy ? 0.1 : 0.2, 0.05, boost(hx('#ffd23c')), { gap: 0, bevel: 0.02 });
      for (const [dx, dy] of [[0.12, 0.12], [-0.12, 0.12], [0.12, -0.12], [-0.12, -0.12]]) B(LP, x + dx, yh - 0.04 + dy, z - 0.01, 0.09, 0.09, 0.05, boost(hx('#ffbe2a')), { gap: 0, bevel: 0.02 });
    } else if (kind === 2) {                                    // foxglove: bells stacked up the stalk
      for (let k = 0; k < 5; k++) { const w = 0.15 - k * 0.018; B(LP, x + (k % 2 ? 0.03 : -0.03), yh - 0.1 - k * 0.13, z, w, 0.11, w, boost(col), { gap: 0.005, bevel: 0.03 }); }
    } else if (kind === 3) { rose(x, yh, z, col); }
    else if (R() < 0.6) { B(LP, x, yh, z, 0.2, 0.08, 0.08, boost(col), { gap: 0.005, bevel: 0.025 }); B(LP, x, yh, z, 0.08, 0.2, 0.08, boost(col), { gap: 0.005, bevel: 0.025 }); B(LP, x, yh, z + 0.04, 0.09, 0.09, 0.05, [1.5, 1.25, 0.4], { gap: 0, bevel: 0.02 }); }
    else { B(LP, x, yh - 0.03, z, 0.12, 0.17, 0.12, boost(col), { gap: 0.005, bevel: 0.035 }); B(LP, x, yh + 0.07, z, 0.16, 0.05, 0.16, boost(mixc(col, [1, 1, 1], 0.3)), { gap: 0, bevel: 0.02 }); }
  };
  const tuft = (x, y, z) => { for (let k = 0; k < 2; k++) B(LP, x + (k - 0.5) * 0.08, y, z, 0.05, rr(0.1, 0.2), 0.05, leafT(), { plain: true }); };

  // ───────── the ground ─────────
  const blocked = new Set(), blk = (x0, x1, y0, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) blocked.add(y * 1000 + x); };
  const ladders = [], hangers = [];
  const back = new Set(), front = new Set();                 // cells where the dungeon's own plants and crystals stand at the back, or on the front lip: the flowers leave those rows alone
  const mark = (set, x0, x1, y) => { for (let x = x0; x <= x1; x++) set.add(y * 1000 + x); };
  for (const d of floor.decor || []) { if (d.hanging) { hangers.push(d.x); continue; } const cx = Math.floor(d.x), wide = d.count > 3 ? 2 : 1; mark(d.z > 0.2 ? front : back, cx - wide + 1 - (d.size > 1.2 ? 1 : 0), cx + wide, Math.floor(d.y)); }
  for (const st of floor.stops || []) if (st.type !== 'prowl') blk(Math.floor(st.x) - 1, Math.floor(st.x) + 1, Math.floor(st.y), Math.floor(st.y));
  for (const [tx, ty] of taken) mark(back, tx - 1, tx + 1, ty);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (G.ladder(x, y)) { blk(x - 1, x + 1, y, y + 1); if (!G.ladder(x, y - 1)) ladders.push({ x: x + 0.5, y }); }
  const clearUp = (x, y) => { let n = 0; while ((air(x, y + n) || y + n >= H) && n < 14) n++; return n; };
  const runs = [];
  for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) {
    const ok = (q) => air(q, y) && solid(q, y - 1) && !blocked.has(y * 1000 + q);
    if (!ok(x) || ok(x - 1)) continue;
    let b = x; while (ok(b + 1) && b + 2 < W) b++;
    if (b - x + 1 >= 2) runs.push({ y, a: x, b: b + 1, n: b - x + 1, res: [], wall: [], houses: 0 });
  }
  for (const h of houses) for (const r of runs) if (r.y === h.y && h.x + h.w / 2 > r.a && h.x - h.w / 2 < r.b) { r.res.push([h.x - h.w / 2 - 0.2, h.x + h.w / 2 + 0.2, 'house']); r.wall.push([h.x - h.w / 2 - 0.1, h.x + h.w / 2 + 0.1]); r.houses++; }
  for (const L of ladders) for (const r of runs) if (Math.abs(r.y - L.y) < 14) r.wall.push([L.x - 1.5, L.x + 1.5]);
  const widest = runs.reduce((m, r) => (!m || r.n > m.n ? r : m), null), focus = widest ? { x: (widest.a + widest.b) / 2, y: widest.y, w: widest.n } : null;
  const clearOver = (r, x) => clearUp(Math.max(r.a, Math.min(r.b - 1, Math.floor(x))), r.y);
  const gapsOf = (r, need, mc, list) => {
    const out = [], rs = list.slice().sort((p, q) => p[0] - q[0]); let cur = r.a + 0.15;
    const push = (s, e) => { if (e - s < need) return; for (let x = Math.floor(s); x < Math.ceil(e); x++) if (clearOver(r, x) < mc) return; out.push([s, e]); };
    for (const q of rs) { if (q[0] > cur) push(cur, q[0]); cur = Math.max(cur, q[1]); }
    push(cur, r.b - 0.15); return out;
  };
  const order = runs.slice().sort((p, q) => q.houses - p.houses || q.n - p.n);
  const place = (w, mc, tag = 'piece', limit) => {
    for (const r of order) { if (limit && !limit(r)) continue; const gs = gapsOf(r, w + 0.3, mc, r.res); if (!gs.length) continue; const [s, e] = pick(gs), x = s + (w + 0.3) / 2 + R() * Math.max(0, e - s - w - 0.3); r.res.push([x - w / 2 - 0.15, x + w / 2 + 0.15, tag]); return { x, y: r.y, r }; }
    return null;
  };
  const here = (r, x) => r.res.some((q) => x > q[0] && x < q[1]);

  // where the flower lattices go is worked out first, so the carpet of flowers leaves their feet clear
  const planned = [], latCount = (runs.some((r) => r.houses) ? 2 : 1) + Math.floor(N / 2) + (N >= 7 ? 1 : 0), KINDS = 6;
  for (let tries = 0; tries < 24 && planned.length < latCount; tries++) {
    const r = order[tries % Math.max(1, order.length)]; if (!r) break;
    const gs = gapsOf(r, 1.5, 3, r.wall); if (!gs.length) continue;
    const [s0, e0] = pick(gs), w = Math.min(rr(1.5, 2.3), e0 - s0 - 0.1), cx = s0 + (e0 - s0) / 2 + rr(-0.2, 0.2) * Math.max(0, e0 - s0 - w), h = Math.min(rr(1.7, 2.5), clearOver(r, cx) - 0.4);
    if (h < 1.5 || w < 1.3) continue;
    const forced = globalThis.location ? new URLSearchParams(globalThis.location.search).get('lat') : null, kind = forced !== null && forced !== '' ? Number(forced) % KINDS : (planned.length + dungeonId + floorIndex) % KINDS;
    planned.push({ kind, cx, w, h, r }); r.wall.push([cx - w / 2 - 0.3, cx + w / 2 + 0.3]);
  }
  const underLattice = (r, x) => planned.some((q) => q.r === r && Math.abs(x - q.cx) < q.w / 2 + 0.25);

  // ───────── flowers on the floor: drifts at the back, a clear strip to walk on, a low border along the front ─────────
  const carpetCols = (x) => { const base = driftAt(x, 0); return () => (R() < 0.9 ? base : pick(WARM)); };
  const glowAt = new Set();
  for (const r of runs) {
    for (let x = r.a + 0.2; x < r.b - 0.1; x += rr(0.22, 0.32)) {
      const gk = r.y * 1000 + Math.floor(x / 2.3); if (!glowAt.has(gk) && light) { glowAt.add(gk); const gc = driftAt(x, 0); light(new THREE.Color(gc[0], gc[1], gc[2]), x, r.y + 0.45, 0.6, 1.5, 3.4); }
      const col = carpetCols(x), reserved = here(r, x), walled = r.res.find((q) => x > q[0] && x < q[1]);
      const cellKey = r.y * 1000 + Math.floor(x), bare = ((Math.floor(x / 2.3) * 5 + r.y * 3 + dungeonId) % 7) === 0, rowsBack = reserved || bare ? [] : [-1.1, -0.9, -0.7, -0.5, -0.3, -0.1, 0.1, 0.3].filter((z0) => z0 > -0.55 || !(back.has(cellKey) || underLattice(r, x)));
      for (const z0 of rowsBack) {
        if (R() < 0.1) continue;
        if (R() < 0.35) B('leaves', x + (R() - 0.5) * 0.2, r.y, z0, 0.42, rr(0.1, 0.18), 0.34, [rr(0.3, 0.45), rr(0.45, 0.62), rr(0.28, 0.42)], { gap: 0, bevel: 0.12 });
        const px = x + (R() - 0.5) * 0.3, pz = z0 + (R() - 0.5) * 0.14, tall = z0 < -0.6 ? 1.5 : z0 < -0.2 ? 1.1 : 0.8, kind = R() < 0.07 && z0 < -0.2 ? 2 : R() < 0.1 ? 3 : 0;
        const dim = px < r.a + 0.1 || px > r.b - 0.1; if (dim) continue;
        flower(px, r.y, pz, col(), rr(0.14, 0.3) * tall + (kind === 2 ? 0.35 : 0), kind);
        if (R() < 0.35) tuft(px + 0.12, r.y, pz + 0.05);
      }
      if (!walled || walled[2] !== 'house') if (R() < 0.55 && !front.has(r.y * 1000 + Math.floor(x))) { const pz = rr(1.05, 1.32), px = x + (R() - 0.5) * 0.3; if (px > r.a + 0.1 && px < r.b - 0.1) flower(px, r.y, pz, col(), rr(0.08, 0.16)); }
      if (R() < 0.3) { const pz = rr(0.42, 0.9); if (!walled) tuft(x, r.y, pz); }
    }
  }

  // ───────── vines up the walls, down the ledges, from the ceilings ─────────
  const vine = (x, y, z, len, up, side) => {              // up: climbing from y; otherwise trailing down from y. side: +1 leaves lean right
    const steps = Math.round(len / 0.26), col = driftAt(x, y);
    for (let i = 0; i <= steps; i++) {
      const yy = up ? y + i * 0.26 : y - i * 0.26, wig = Math.sin(i * 1.7 + x) * 0.05;
      B(LP, x + wig, yy, z, 0.06, 0.3, 0.06, leafT(), { plain: true });
      leaf(x + side * 0.08 + wig, yy + 0.05, z + 0.03, 1.1); if (i % 2) leaf(x - side * 0.08 + wig, yy + 0.12, z - 0.02, 0.9);
      if (i % 2 === 0 && i > 0) head(x + side * 0.12 + wig, yy + 0.06, z + 0.06, R() < 0.8 ? col : pick(WARM), 0.9);
    }
  };
  let vines = 0;
  for (const r of runs) {
    for (const [wallX, side, cellX] of [[r.a, 1, r.a - 1], [r.b, -1, r.b]]) {
      if (!solid(cellX, r.y) || vines > 16) continue;
      let hgt = 0; while (solid(cellX, r.y + hgt) && hgt < 4 && air(cellX - side, r.y + hgt)) hgt++;
      if (hgt < 1 || R() < 0.15) continue;
      const len = Math.min(hgt - 0.3, rr(1.0, 2.4)); vines++;
      vine(wallX + side * 0.14, r.y + 0.05, rr(0.1, 0.8), len, true, side);
      for (let k = 0; k < 8; k++) flower(wallX + side * (0.3 + R() * 0.4), r.y, rr(0.0, 0.8), driftAt(wallX, 0), rr(0.2, 0.4));
    }
    for (const [edgeX, side, cell] of [[r.b, 1, r.b - 1], [r.a, -1, r.a]]) {      // ledges: where the floor ends over a drop
      const ex = side > 0 ? r.b : r.a, out = side > 0 ? r.b : r.a - 1;
      if (!air(out, r.y) || !air(out, r.y - 1) || !solid(cell, r.y - 1) || blocked.has(r.y * 1000 + out)) continue;
      let hgt = 0; while (solid(cell, r.y - 1 - hgt) && air(out, r.y - 1 - hgt) && hgt < 4) hgt++;
      if (hgt < 1) continue;
      vine(ex + side * 0.1, r.y, rr(0.1, 0.8), Math.min(hgt * 0.9, rr(0.6, 1.8)), false, side); void edgeX;
    }
  }
  let hung = 0;
  for (let y = 2; y < H; y++) for (let x = 1; x < W - 1; x++) {
    if (hung > 12 || !air(x, y - 1) || !solid(x, y) || blocked.has((y - 1) * 1000 + x) || R() > 0.22) continue;
    if (hangers.some((hxx) => Math.abs(hxx - x - 0.5) < 1.5) || houses.some((h) => Math.abs(h.x - (x + 0.5)) < h.w / 2 + 0.4 && h.y < y)) continue;
    let fy = y - 1; while (air(x, fy - 1)) fy--;
    const r = runs.find((q) => q.y === fy && x >= q.a && x < q.b); if (!r || here(r, x + 0.5)) continue;
    const len = Math.min(rr(0.5, 1.3), y - fy - 2.3); if (len < 0.4) continue;
    hung++; vine(x + 0.5 + rr(-0.2, 0.2), y - 0.05, rr(-0.5, 0.6), len, false, R() < 0.5 ? 1 : -1);
  }

  // ───────── flower lattices on the back wall ─────────
  const slat = (x0, y0, x1, y1, z, t = [1.1, 0.92, 0.8], th = 0.07) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.1)); for (let i = 0; i <= n; i++) wood(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n - th / 2, z, th, th, 0.07, t); };
  const frame = (cx, yb, z, w, h, t) => { wood(cx - w / 2, yb, z, 0.1, h, 0.13, t); wood(cx + w / 2, yb, z, 0.1, h, 0.13, t); wood(cx, yb + h - 0.05, z, w + 0.1, 0.1, 0.13, t); wood(cx, yb, z, w + 0.1, 0.08, 0.13, t); };
  const diamond = (cx, yb, z, w, h) => {                  // 1: wooden diamond trellis, climbing roses
    const t = [1.5, 1.25, 1.05]; frame(cx, yb, z, w, h, t); const s = 0.2, nx = Math.round(w / s), ny = Math.round(h / s);
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) if (((i + j) % 4 === 0 || (((i - j) % 4) + 4) % 4 === 0) && i > 0 && i < nx && j > 0 && j < ny) B('planks', cx - w / 2 + i * s, yb + j * s - 0.04, z + 0.01, 0.1, 0.1, 0.07, t, { plain: true });
    const cols = [hx(P.accent), pick(WARM)];
    for (let i = 1; i < nx; i++) for (let j = 1; j < ny; j++) {
      const lower = 1 - j / ny * 0.5, X = cx - w / 2 + i * s, Y = yb + j * s;
      if (R() < 0.85 * lower) leaf(X + rr(-0.06, 0.06), Y + rr(-0.05, 0.05), z + 0.08, 1.7);
      if (R() < 0.5 * lower) rose(X + rr(-0.06, 0.06), Y + rr(-0.04, 0.06), z + 0.12, i < nx / 2 ? cols[0] : cols[1]);
    }
  };
  const wisteria = (cx, yb, z, w, h) => {                 // 2: square lattice, drooping chains of blooms
    const t = [1.05, 0.95, 0.82]; frame(cx, yb, z, w, h, t);
    for (let y = yb + 0.3; y < yb + h - 0.1; y += 0.3) B('planks', cx, y, z + 0.01, w - 0.1, 0.05, 0.06, t, { plain: true });
    for (let x = cx - w / 2 + 0.35; x < cx + w / 2 - 0.2; x += 0.4) B('planks', x, yb + 0.05, z + 0.01, 0.05, h - 0.1, 0.06, t, { plain: true });
    wood(cx, yb + h - 0.02, z + 0.18, w + 0.3, 0.09, 0.14, t);
    const c1 = P.bloom[0], c2 = pick(BL), cols = [hx(c1), c2, mixc(c2, [1, 1, 1], 0.4)];
    for (let x = cx - w / 2 + 0.1; x < cx + w / 2; x += 0.17) {
      const len = rr(0.5, h * 0.8), n = Math.round(len / 0.1), col = cols[Math.floor(R() * 2)];
      for (let k = 0; k < n; k++) { const sc = 1 - k / (n + 2) * 0.55; B(LP, x + Math.sin(k + x) * 0.02, yb + h - 0.12 - k * 0.1, z + 0.2, 0.13 * sc, 0.12, 0.1 * sc, boost(mixc(col, cols[2], k / n * 0.6)), { gap: 0, bevel: 0.025 }); }
      leaf(x, yb + h - 0.06, z + 0.2, 1.2);
    }
    for (let i = 0; i < 40; i++) leaf(cx - w / 2 + R() * w, yb + 0.1 + R() * (h - 0.3), z + 0.09, 1.5);
  };
  const scroll = (cx, cy, r, z) => { for (let a = 0; a < 7; a++) { const ang = a / 7 * Math.PI * 1.75 + 0.4, rad = r * (0.45 + a / 12); iron(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, z, 0.05, 0.05, 0.05); } };
  const ironScroll = (cx, yb, z, w, h) => {              // 3: iron scroll trellis with ivy and small star flowers
    iron(cx - w / 2, yb, z, 0.07, h - 0.15, 0.08); iron(cx + w / 2, yb, z, 0.07, h - 0.15, 0.08);
    iron(cx, yb + h - 0.15, z, w + 0.07, 0.06, 0.08); iron(cx - w * 0.28, yb + h - 0.1, z, w * 0.45, 0.05, 0.08); iron(cx + w * 0.28, yb + h - 0.1, z, w * 0.45, 0.05, 0.08); iron(cx, yb + h - 0.05, z, w * 0.2, 0.05, 0.08);
    iron(cx, yb, z, w, 0.06, 0.08); iron(cx, yb + h * 0.45, z, w, 0.04, 0.08);
    for (let x = cx - w / 2 + 0.2; x < cx + w / 2 - 0.1; x += 0.2) iron(x, yb, z, 0.035, h - 0.2, 0.06);
    for (let x = cx - w / 2 + 0.3; x < cx + w / 2 - 0.2; x += 0.6) { scroll(x, yb + h * 0.7, 0.2, z + 0.02); scroll(x + 0.3, yb + h * 0.25, 0.17, z + 0.02); }
    const ivy = mixc(GREEN, [0.2, 0.5, 0.3], 0.4), sc = pick(WARM), st = [hx('#fff4dc'), sc];
    for (let x = cx - w / 2 + 0.1; x < cx + w / 2; x += 0.2) { const len = rr(h * 0.3, h * 0.95); for (let y = yb; y < yb + len; y += 0.17) { B(LP, x + Math.sin(y * 5 + x) * 0.05, y, z + 0.07, 0.12, 0.1, 0.06, mul(ivy, rr(0.8, 1.15)), { plain: true }); if (R() < 0.34) star(x + rr(-0.07, 0.07), y + 0.05, z + 0.11, pick(st)); } }
  };
  const living = (cx, yb, z, w, h) => {                   // 4: a living wall, a mossy panel packed with blooms in drifts
    wood(cx - w / 2 - 0.05, yb, z + 0.02, 0.1, h + 0.1, 0.2); wood(cx + w / 2 + 0.05, yb, z + 0.02, 0.1, h + 0.1, 0.2); wood(cx, yb - 0.05, z + 0.02, w + 0.2, 0.1, 0.2); wood(cx, yb + h, z + 0.02, w + 0.2, 0.1, 0.2);
    for (let x = cx - w / 2; x < cx + w / 2 - 0.1; x += 0.3) for (let y = yb + 0.05; y < yb + h - 0.1; y += 0.3) B('leaves', x + 0.15, y, z + 0.0, 0.31, 0.31, 0.12, [rr(0.8, 1.0), rr(0.95, 1.1), rr(0.75, 0.9)], { gap: 0.01, bevel: 0.1 });
    const a = hx(P.bloom[1] || P.bloom[0]), b = hx(P.accent);
    for (let x = cx - w / 2 + 0.1; x < cx + w / 2 - 0.05; x += 0.19) for (let y = yb + 0.12; y < yb + h - 0.08; y += 0.19) {
      const patch = Math.floor((x + 3) / 0.55 + y / 0.5 + dungeonId) % 5, col = patch === 0 ? b : a;
      if (R() < 0.32) leaf(x, y, z + 0.1, 1.2); else head(x + rr(-0.03, 0.03), y + rr(-0.03, 0.03), z + 0.08 + rr(0, 0.05), R() < 0.88 ? col : pick(WARM), 1.05);
    }
  };
  const archDoor = (cx, yb, z, w, h, win) => {            // 5: an arched trellis round a doorway (or a window)
    const dw = 0.78, dh = win ? 0.8 : 1.35, y0 = win ? yb + 0.5 : yb;
    stone(cx - dw / 2 - 0.1, y0, z + 0.02, 0.18, dh + 0.1, 0.14); stone(cx + dw / 2 + 0.1, y0, z + 0.02, 0.18, dh + 0.1, 0.14); stone(cx, y0 + dh + 0.05, z + 0.02, dw + 0.5, 0.2, 0.14); stone(cx, y0 + dh + 0.25, z + 0.02, dw + 0.12, 0.16, 0.14, [1.05, 1.02, 1.0]);
    if (win) { B('planks', cx, y0, z + 0.0, dw, dh, 0.06, [0.5, 0.4, 0.3], o); glass.push({ color: '#ffc866', x: cx, y: y0 + dh / 2, z: z + 0.05, w: dw - 0.1, h: dh - 0.1, d: 0.04 }); iron(cx, y0 + dh / 2, z + 0.1, 0.05, dh - 0.1, 0.03); iron(cx, y0 + dh / 2, z + 0.1, dw - 0.1, 0.05, 0.03); stone(cx, y0 - 0.1, z + 0.08, dw + 0.3, 0.1, 0.22); }
    else { B('planks', cx, y0, z, dw, dh, 0.07, [0.62, 0.42, 0.3], o); for (const sx of [-0.2, 0.2]) B('planks', cx + sx, y0 + 0.1, z + 0.05, 0.3, dh - 0.2, 0.03, [0.7, 0.48, 0.34], { gap: 0.02, bevel: 0.02 }); B('#e6b840', cx + 0.28, y0 + 0.65, z + 0.08, 0.07, 0.07, 0.04, undefined, { gap: 0, bevel: 0.02 }); stone(cx, y0, z + 0.15, dw + 0.4, 0.08, 0.3); }
    const rad = dw / 2 + 0.38, cy = y0 + dh * 0.7, cols = [hx(P.accent), pick(WARM)];            // the trellis arc round it
    for (let a = 0; a <= 24; a++) { const ang = Math.PI * a / 24, X = cx + Math.cos(ang) * rad, Y = cy + Math.sin(ang) * (rad + 0.35) * (dh + 0.35 > 1.4 ? 1 : 0.8); wood(X, Y - 0.05, z + 0.12, 0.11, 0.11, 0.09); leaf(X + rr(-0.06, 0.06), Y + rr(-0.05, 0.05), z + 0.18, 1.6); if (a % 2 === 0) rose(X + rr(-0.04, 0.04), Y + 0.03, z + 0.22, cols[a < 12 ? 0 : 1]); }
    for (const sx of [-1, 1]) for (let y = y0; y < cy; y += 0.16) { wood(cx + sx * rad, y, z + 0.12, 0.08, 0.2, 0.08); if (R() < 0.7) leaf(cx + sx * (rad + rr(-0.08, 0.08)), y + 0.05, z + 0.18, 1.3); if (R() < 0.35) rose(cx + sx * (rad + rr(-0.06, 0.06)), y + 0.08, z + 0.2, cols[sx < 0 ? 0 : 1]); }
  };
  const fan = (cx, yb, z, w, h) => {                      // 6: a fan trellis with a single colour of climber
    const col = R() < 0.5 ? hx(P.accent) : pick(WARM), t = [1.5, 1.25, 1.05], by = yb + 0.28;
    stone(cx, yb, z + 0.04, 0.44, 0.28, 0.3, [1.1, 0.95, 0.85]); B('dirt', cx, yb + 0.26, z + 0.04, 0.4, 0.05, 0.26, [0.7, 0.55, 0.45], o);
    for (let i = -4; i <= 4; i++) { const ang = Math.PI / 2 + i * 0.27, L = h - 0.3; slat(cx, by, cx + Math.cos(ang) * L * 1.25, by + Math.sin(ang) * L, z, t, 0.09); }
    for (const rf of [0.55, 0.85]) for (let a = -4; a <= 4; a += 0.5) { const ang = Math.PI / 2 + a * 0.27; B('planks', cx + Math.cos(ang) * (h - 0.3) * 1.25 * rf, by + Math.sin(ang) * (h - 0.3) * rf - 0.03, z + 0.01, 0.07, 0.07, 0.07, t, { plain: true }); }
    for (let k = 0; k < 150; k++) { const ang = Math.PI / 2 + rr(-1.1, 1.1), L = rr(0.15, 1) * (h - 0.3), X = cx + Math.cos(ang) * L * 1.25, Y = by + Math.sin(ang) * L; if (R() < 0.42) leaf(X, Y, z + 0.08, 1.5); else rose(X, Y, z + 0.1, R() < 0.85 ? col : pick(WARM)); }
  };
  const lattices = [diamond, wisteria, ironScroll, living, archDoor, fan];
  for (const L of planned) { const r = L.r; if (L.kind === 4) lattices[4](L.cx, r.y, BACKZ, L.w, L.h, (dungeonId + floorIndex) % 2 === 0); else lattices[L.kind](L.cx, r.y + (L.kind === 3 ? 0.4 : 0.05), BACKZ, L.w, L.kind === 3 ? Math.min(L.h, 1.5) : L.h); }

  if (N < 1) return focus;

  // ───────── 4..7 first: the pieces that stand on the floor ─────────
  const lampPost = (x, y, z = 0.1) => {
    B(IR, x, y, z, 0.24, 0.14, 0.24, [1.5, 1.45, 1.6], { gap: 0, bevel: 0.03 }); B(IR, x, y + 0.14, z, 0.16, 0.1, 0.16, [1.5, 1.45, 1.6], { gap: 0, bevel: 0.03 });
    iron(x, y + 0.24, z, 0.07, 1.16, 0.07); iron(x, y + 0.7, z, 0.13, 0.07, 0.13); iron(x, y + 1.38, z, 0.2, 0.06, 0.2);
    for (const sx of [-1, 1]) { iron(x + sx * 0.1, y + 0.52, z, 0.05, 0.05, 0.05); iron(x + sx * 0.15, y + 0.58, z, 0.05, 0.05, 0.05); iron(x + sx * 0.17, y + 0.66, z, 0.05, 0.05, 0.05); }
    B(IR, x, y + 1.4, z, 0.3, 0.07, 0.3, [1.5, 1.45, 1.6], { gap: 0, bevel: 0.03 }); B(IR, x, y + 1.46, z, 0.2, 0.08, 0.2, [1.5, 1.45, 1.6], { gap: 0, bevel: 0.03 }); B('#e6b840', x, y + 1.54, z, 0.08, 0.1, 0.08, undefined, o);
    for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) iron(x + dx * 0.1, y + 1.06, z + dz * 0.1, 0.03, 0.34, 0.03);
    glass.push({ color: '#ffc060', x, y: y + 1.23, z, w: 0.19, h: 0.3, d: 0.19 }); lamp('#ffb868', x, y + 1.25, z + 0.35, 1.3, 4.6, 1.4);
  };
  const bench = (x, y, z = -0.12) => {
    wood(x, y + 0.3, z, 1.1, 0.07, 0.36); wood(x, y + 0.45, z - 0.16, 1.1, 0.09, 0.05); wood(x, y + 0.58, z - 0.16, 1.1, 0.09, 0.05);
    for (const sx of [-0.48, 0.48]) { iron(x + sx, y, z, 0.07, 0.3, 0.3); iron(x + sx, y + 0.3, z - 0.16, 0.05, 0.4, 0.05); iron(x + sx, y + 0.36, z + 0.02, 0.06, 0.05, 0.28); }
    stone(x + 0.72, y, z, 0.26, 0.24, 0.26); for (let k = 0; k < 4; k++) flower(x + 0.72 + rr(-0.08, 0.08), y + 0.24, z + rr(-0.06, 0.06), pick(BL), rr(0.1, 0.25));
  };
  const hedge = (x0, x1, y, z = -0.5, hgt = 0.55) => {
    const w = x1 - x0, n = Math.max(1, Math.round(w / 0.42));
    for (let i = 0; i < n; i++) { const X = x0 + (i + 0.5) * w / n; B('leaves', X, y, z, w / n + 0.02, hgt + rr(-0.03, 0.03), 0.34, [rr(0.82, 0.95), rr(0.98, 1.1), rr(0.8, 0.9)], { gap: 0.005, bevel: 0.1 }); if (R() < 0.35) head(X + rr(-0.1, 0.1), y + hgt - 0.05, z + 0.19, mate(pick(BL)), 0.7); }
    return n;
  };
  const topiary = (x, y, z = -0.2) => { stone(x, y, z, 0.3, 0.22, 0.3); B(LP, x, y + 0.22, z, 0.05, 0.12, 0.05, [0.5, 0.35, 0.2], { plain: true }); B('leaves', x, y + 0.32, z, 0.36, 0.34, 0.34, [0.9, 1.05, 0.85], { gap: 0, bevel: 0.14 }); B('leaves', x, y + 0.6, z, 0.2, 0.16, 0.2, [0.95, 1.1, 0.9], { gap: 0, bevel: 0.08 }); };
  const fountain = (x, y, z = -0.2) => {
    stone(x, y, z, 1.5, 0.3, 0.84, [1.1, 1.08, 1.06]); stone(x, y + 0.3, z - 0.38, 1.5, 0.1, 0.1, [1.2, 1.16, 1.12]); stone(x, y + 0.3, z + 0.38, 1.5, 0.1, 0.1, [1.2, 1.16, 1.12]); stone(x - 0.7, y + 0.3, z, 0.1, 0.1, 0.84, [1.2, 1.16, 1.12]); stone(x + 0.7, y + 0.3, z, 0.1, 0.1, 0.84, [1.2, 1.16, 1.12]);
    glass.push({ color: '#58d0f0', x, y: y + 0.34, z, w: 1.3, h: 0.04, d: 0.66 });
    stone(x, y + 0.3, z, 0.26, 0.6, 0.26, [1.25, 1.2, 1.16]); stone(x, y + 0.88, z, 0.78, 0.12, 0.5, [1.2, 1.16, 1.12]); glass.push({ color: '#58d0f0', x, y: y + 0.96, z, w: 0.62, h: 0.04, d: 0.36 });
    stone(x, y + 0.98, z, 0.16, 0.22, 0.16, [1.3, 1.25, 1.2]); for (const sx of [-0.33, 0.33]) glass.push({ color: '#8ee4ff', x: x + sx, y: y + 0.65, z, w: 0.035, h: 0.62, d: 0.035 }); glass.push({ color: '#8ee4ff', x, y: y + 1.18, z, w: 0.06, h: 0.2, d: 0.06 });
    lamp('#78d8ff', x, y + 0.9, z + 0.5, 0.9, 3.4, 1.4);
    for (const sx of [-0.95, 0.95]) for (let k = 0; k < 3; k++) flower(x + sx + rr(-0.12, 0.12), y, z + rr(-0.3, 0.3), pick(BL), rr(0.15, 0.35));
  };
  const statue = (x, y, z = -0.2) => {
    const t = [1.2, 1.15, 1.1], t2 = [1.05, 1.02, 1.0];
    stone(x, y, z, 0.62, 0.26, 0.5, t2); stone(x, y + 0.26, z, 0.46, 0.34, 0.4, t); stone(x, y + 0.6, z, 0.56, 0.08, 0.46, t2);
    stone(x - 0.08, y + 0.68, z, 0.12, 0.36, 0.14, t); stone(x + 0.08, y + 0.68, z, 0.12, 0.36, 0.14, t); stone(x, y + 1.02, z, 0.3, 0.36, 0.2, t); stone(x, y + 1.4, z, 0.2, 0.2, 0.2, t2);
    stone(x - 0.2, y + 1.0, z, 0.1, 0.34, 0.1, t); stone(x + 0.2, y + 1.18, z, 0.1, 0.12, 0.1, t); stone(x + 0.27, y + 1.22, z, 0.05, 0.5, 0.05, [1.4, 1.38, 1.4]); stone(x + 0.27, y + 1.22, z, 0.14, 0.05, 0.05, GOLD);
    stone(x - 0.27, y + 0.96, z + 0.07, 0.04, 0.34, 0.22, [1.3, 1.1, 0.7]);
    for (const sx of [-0.4, 0.4]) for (let k = 0; k < 3; k++) flower(x + sx + rr(-0.08, 0.08), y, z + rr(-0.2, 0.25), pick(BL), rr(0.1, 0.3));
  };
  const painting = (x, y, z, w, h, k) => {
    const gold = [1.6, 1.25, 0.5], dk = [0.5, 0.36, 0.26];
    wood(x, y, z, w, h, 0.07, dk); B('planks', x, y, z + 0.04, w + 0.02, 0.06, 0.04, gold, o); B('planks', x, y + h - 0.06, z + 0.04, w + 0.02, 0.06, 0.04, gold, o); B('planks', x - w / 2 + 0.03, y, z + 0.04, 0.06, h, 0.04, gold, o); B('planks', x + w / 2 - 0.03, y, z + 0.04, 0.06, h, 0.04, gold, o);
    const iw = w - 0.2, ih = h - 0.2, ix = x - iw / 2, iy = y + 0.1, f = (hex, xx, yy, ww, hh, zz = 0.06) => B(hex, ix + xx, iy + yy, z + zz, ww, hh, 0.03, undefined, { gap: 0, bevel: 0.01 });
    if (k === 0) { f('#7ab8e8', iw / 2, 0, iw, ih); f('#fff2c0', iw * 0.75, ih * 0.6, 0.14, 0.14, 0.075); f('#5a9a58', iw * 0.3, 0, iw * 0.6, ih * 0.35, 0.075); f('#3f7a4a', iw * 0.72, 0, iw * 0.5, ih * 0.22, 0.09); }
    else if (k === 1) { f('#243a68', iw / 2, 0, iw, ih); f('#fff2c0', iw * 0.3, ih * 0.62, 0.12, 0.12, 0.075); f('#1a2848', iw / 2, 0, iw, ih * 0.3, 0.075); f('#4a6aa0', iw * 0.6, ih * 0.15, iw * 0.3, 0.05, 0.09); }
    else { f('#7a3a3a', iw / 2, 0, iw, ih); f('#f0c8a0', iw / 2, ih * 0.5, iw * 0.34, ih * 0.34, 0.075); f('#3a2a24', iw / 2, ih * 0.68, iw * 0.4, ih * 0.14, 0.09); f('#3f5a8a', iw / 2, 0, iw * 0.7, ih * 0.4, 0.075); }
  };
  const tapestry = (x, y, z, w, h) => {
    const a = pick(BL), b = pick(BL), dk = [0.5, 0.36, 0.26];
    B('planks', x, y + h, z, w + 0.2, 0.07, 0.08, dk, o); for (const sx of [-1, 1]) B('#e6b840', x + sx * (w / 2 + 0.1), y + h - 0.03, z, 0.09, 0.13, 0.09, undefined, o);
    B('plaster', x, y, z, w, h, 0.05, mul(mixc(a, GRD, 0.35), 0.8), { gap: 0, bevel: 0.02 });
    for (const s of [0.18, 0.18 + (w - 0.36) * 0.5, w - 0.18]) B('plaster', x - w / 2 + s, y + 0.12, z + 0.03, 0.1, h - 0.3, 0.03, boost(b), { gap: 0, bevel: 0.015 });
    for (let k = 0; k < 4; k++) { const ww = 0.34 - k * 0.07; B('#ffd23c', x, y + h * 0.5 + (k - 1.5) * 0.14, z + 0.04, ww, 0.1, 0.03, undefined, { gap: 0, bevel: 0.01 }); }
    for (let k = 0; k < Math.round(w / 0.12); k++) B('#e6c870', x - w / 2 + 0.06 + k * 0.12, y - 0.07, z + 0.01, 0.08, 0.14, 0.04, undefined, o);
  };
  const gateway = (x, y, z, hgt = 2.1) => {                // two posts, an open gate against each, an iron arch over the way
    for (const sx of [-1, 1]) {
      stone(x + sx * 1.0, y, z, 0.26, 0.3, 0.26); iron(x + sx * 1.0, y + 0.3, z, 0.15, hgt - 0.5, 0.15); B(IR, x + sx * 1.0, y + hgt - 0.2, z, 0.22, 0.12, 0.22, [1.5, 1.45, 1.6], { gap: 0, bevel: 0.03 }); B('#e6b840', x + sx * 1.0, y + hgt - 0.08, z, 0.12, 0.12, 0.12, undefined, o);
      iron(x + sx * 0.78, y + 0.15, z, 0.3, 0.05, 0.05); iron(x + sx * 0.78, y + 1.0, z, 0.3, 0.05, 0.05);
      for (let k = 0; k < 3; k++) { const bx = x + sx * (0.68 + k * 0.12); iron(bx, y + 0.15, z, 0.035, 0.95 + (k === 1 ? 0.12 : 0) + 0.05 * k, 0.05); B('#e6b840', bx, y + 1.13 + (k === 1 ? 0.12 : 0) + 0.05 * k, z, 0.06, 0.07, 0.06, undefined, o); }
      scroll(x + sx * 0.78, y + 0.58, 0.1, z + 0.02);
    }
    iron(x - 0.55, y + hgt - 0.3, z, 0.5, 0.06, 0.07); iron(x + 0.55, y + hgt - 0.3, z, 0.5, 0.06, 0.07); iron(x, y + hgt - 0.22, z, 0.5, 0.06, 0.07); iron(x, y + hgt - 0.14, z, 0.2, 0.06, 0.07);
    scroll(x - 0.55, y + hgt - 0.5, 0.15, z); scroll(x + 0.55, y + hgt - 0.5, 0.15, z);
    for (let k = 0; k < 6; k++) { const X = x + (k - 2.5) * 0.3; if (R() < 0.8) leaf(X, y + hgt - 0.22, z + 0.06, 1.2); if (R() < 0.55) head(X + 0.05, y + hgt - 0.26, z + 0.08, pick(BL), 0.9); }
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) flower(x + sx * rr(1.2, 1.45), y, z + rr(-0.1, 0.3), pick(BL), rr(0.15, 0.4));
  };
  const archway = (x, y, z, hgt) => {
    const t = [1.15, 1.1, 1.08];
    for (const sx of [-1, 1]) { stone(x + sx * 1.2, y, z, 0.42, 0.18, 0.5); stone(x + sx * 1.2, y + 0.18, z, 0.3, hgt - 0.18, 0.4, t); }
    stone(x, y + hgt, z, 2.9, 0.26, 0.4, t); stone(x, y + hgt + 0.26, z, 2.1, 0.26, 0.4, t); stone(x, y + hgt + 0.52, z, 1.1, 0.24, 0.4, [1.25, 1.2, 1.15]);
    B('#e6b840', x, y + hgt + 0.78, z, 0.2, 0.14, 0.2, undefined, o);
    const cols = [pick(BL), pick(BL), pick(WARM)];
    for (let k = 0; k < 22; k++) { const f = (k + 0.5) / 22, X = x + (f - 0.5) * 2.7, Y = y + hgt - 0.02 + (1 - Math.abs(f - 0.5) * 2) * 0.46; leaf(X, Y, z + 0.23, 1.4); if (k % 2) rose(X + 0.05, Y + 0.06, z + 0.26, cols[k % 3 === 0 ? 2 : k < 11 ? 0 : 1]); }
    for (const sx of [-1, 1]) for (let yy = y + 0.2; yy < y + hgt; yy += 0.2) { leaf(x + sx * (1.2 + rr(-0.16, 0.16)), yy, z + 0.23, 1.4); if (R() < 0.5) head(x + sx * (1.2 + rr(-0.12, 0.12)), yy + 0.06, z + 0.25, pick(BL), 1.0); }
    glass.push({ color: '#ffc060', x, y: y + hgt - 0.3, z: z + 0.1, w: 0.18, h: 0.26, d: 0.18 }); iron(x, y + hgt - 0.08, z + 0.1, 0.03, 0.12, 0.03); lamp('#ffb868', x, y + hgt - 0.3, z + 0.5, 1.5, 4.4, 1.4);
  };
  const veg = (x0, x1, y, k) => {                         // a vegetable patch: dirt rows with cabbages, carrots, beans or tomatoes
    const w = x1 - x0, cx = (x0 + x1) / 2; B('dirt', cx, y, -0.05, w, 0.1, 0.8, [0.75, 0.62, 0.55], { gap: 0, bevel: 0.03 });
    for (let i = 0; i <= Math.round(w / 0.22); i++) stone(x0 + 0.11 + i * 0.22 * (w - 0.22) / (Math.floor(w / 0.22) * 0.22 || 1), y, 0.43, 0.2, 0.15, 0.1, [0.95, 0.95, 1.0]);
    for (const [z, rowK] of [[-0.3, k], [0.0, (k + 1) % 3], [0.28, (k + 2) % 3]]) for (let x = x0 + 0.25; x < x1 - 0.1; x += 0.3) {
      if (rowK === 0) { B('leaves', x, y + 0.1, z, 0.26, 0.2, 0.24, [rr(0.7, 0.85), rr(1.0, 1.15), rr(0.8, 0.95)], { gap: 0, bevel: 0.09 }); B('leaves', x, y + 0.2, z, 0.16, 0.08, 0.16, [0.95, 1.2, 0.9], { gap: 0, bevel: 0.04 }); }
      else if (rowK === 1) { for (let q = 0; q < 3; q++) B(LP, x + (q - 1) * 0.07, y + 0.1, z, 0.05, rr(0.14, 0.24), 0.05, leafT(), { plain: true }); B('#f08a30', x, y + 0.1, z + 0.06, 0.06, 0.05, 0.06, undefined, o); }
      else { B(LP, x, y + 0.1, z, 0.03, 0.5, 0.03, [0.55, 0.4, 0.28], { plain: true }); leaf(x + 0.04, y + 0.3, z, 1.2); leaf(x - 0.04, y + 0.45, z, 1.1); B('#e8403c', x + 0.06, y + 0.26, z + 0.03, 0.08, 0.08, 0.08, undefined, o); B('#e8403c', x - 0.05, y + 0.4, z + 0.03, 0.07, 0.07, 0.07, undefined, o); }
    }
  };
  const bigGarden = (r, x0, x1, tier) => {                // a big garden: stone-edged bed, a path through it, tall flowers at the back, roses on a trellis, hedge round it
    const y = r.y, w = x1 - x0, cx = (x0 + x1) / 2, kinds = [1, 2, 0, 3];
    B('dirt', cx, y, -0.05, w, 0.1, 0.96, [0.8, 0.68, 0.62], { gap: 0, bevel: 0.03 });
    for (let i = 0; i * 0.22 < w; i++) { const X = x0 + 0.11 + i * 0.22; if (X < x1) stone(X, y, 0.5, 0.2, 0.17, 0.12, [0.95, 0.95, 1.0]); }
    for (const sx of [x0 + 0.08, x1 - 0.08]) for (let z = -0.45; z < 0.5; z += 0.22) stone(sx, y, z, 0.12, 0.15, 0.2, [0.95, 0.95, 1.0]);
    const half = [driftAt(x0, 1), driftAt(x1, 2)], pathX = cx;
    for (let z = 0.42; z > -0.5; z -= 0.3) stone(pathX + (z > 0 ? 0 : 0.0), y + 0.09, z, 0.5 - (z < -0.2 ? 0.12 : 0), 0.05, 0.26, [1.25, 1.2, 1.15], { gap: 0.02 });
    for (let z = 0.55; z < 0.95; z += 0.3) stone(pathX, y, z, 0.5, 0.06, 0.26, [1.15, 1.1, 1.08], { gap: 0.02 });
    for (let x = x0 + 0.22; x < x1 - 0.15; x += 0.26) {
      const left = x < pathX, col = half[left ? 0 : 1], near = Math.abs(x - pathX) < 0.36; if (near) continue;
      const kind = kinds[Math.floor(R() * 4)];
      flower(x + rr(-0.04, 0.04), y + 0.08, -0.42 + rr(-0.05, 0.05), R() < 0.8 ? col : pick(WARM), rr(0.55, 0.95), kind === 3 ? 2 : kind === 0 ? 1 : kind);
      flower(x + 0.1, y + 0.08, -0.12 + rr(-0.05, 0.05), R() < 0.85 ? col : pick(WARM), rr(0.3, 0.5), R() < 0.3 ? 3 : 0);
      for (const z of [0.12, 0.34]) { flower(x + rr(-0.06, 0.06), y + 0.08, z + rr(-0.03, 0.03), R() < 0.88 ? col : pick(WARM), rr(0.1, 0.2)); if (R() < 0.4) tuft(x + 0.1, y + 0.08, z); }
    }
    if (w > 2.2) diamond(cx, y + 0.08, -0.55, Math.min(1.1, w - 1.4), 1.6);
    if (tier >= 3) { hedge(x0 + 0.05, x1 - 0.05, y, -0.7, 0.5); for (const sx of [x0 + 0.1, x1 - 0.1]) { for (let z = -0.5; z < 0.35; z += 0.3) B('leaves', sx, y, z, 0.24, 0.42, 0.3, [0.88, 1.02, 0.85], { gap: 0, bevel: 0.1 }); } }
  };
  const small = N >= 6 ? 0.7 : 1;
  // order of allocation: big and narrow pieces first, then gardens in what is left
  const hubRun = order[0], onBusy = busy && hubRun;
  if (N >= 7) { const a = place(3.1, 3.2, 'piece', (r) => r.houses > 0 || !runs.some((q) => q.houses)); if (a) archway(a.x, a.y, -0.18, Math.min(2.0, clearOver(a.r, a.x) - 1.3)); }
  if (N >= 5 && onBusy) { const a = place(1.8, 2.5, 'piece', (r) => r === hubRun || r.houses > 0); if (a) { fountain(a.x, a.y); (c.things || []).push({ kind: 'fountain', x: a.x, y: a.y }); } }
  if (N >= 6) { const a = place(0.9, 2.4, 'piece', (r) => r.houses > 0 || !runs.some((q) => q.houses)); if (a) { statue(a.x, a.y); (c.things || []).push({ kind: 'statue', x: a.x, y: a.y }); } }
  if (N >= 4) { const nb = runs.some((r) => r.houses) ? 2 : 1; for (let i = 0; i < nb; i++) { const a = place(1.6, 1.4, 'piece'); if (a) { bench(a.x, a.y); (c.things || []).push({ kind: 'bench', x: a.x, y: a.y }); const l = place(0.5, 2.0, 'piece', (r) => r === a.r); if (l) lampPost(l.x, l.y); } } for (let i = 0; i < 2; i++) { const l = place(0.5, 2.0); if (l) lampPost(l.x, l.y); } }
  if (N >= 7) {
    for (const L of ladders) { const r = runs.find((q) => Math.abs(q.y - L.y) <= 1 && q.a <= L.x - 1 && q.b >= L.x + 1); if (!r || clearOver(r, L.x) < 2.6) continue; const lx = L.x; if (r.res.some((q) => lx + 1.05 > q[0] && lx - 1.05 < q[1])) continue; gateway(lx, r.y, -0.14, 2.1); r.res.push([lx - 1.3, lx + 1.3, 'gate']); }
    let ends = 0; for (const r of order) { if (ends > 1 || r.n < 4) continue; const gs = gapsOf(r, 2.6, 2.5, r.res); if (!gs.length) continue; const [s] = gs[0]; gateway(s + 1.3, r.y, -0.14, 2.1); r.res.push([s, s + 2.6, 'gate']); ends++; }
  }
  void small;
  // gardens: the free stretches between the houses, wholly filled; vegetable patches in the narrower ones
  let gard = 0;
  for (const r of order) {
    const gs = gapsOf(r, 1.3, 1.6, r.res);
    for (const [s, e] of gs) {
      const w = Math.min(e - s - 0.1, 5.2); if (w < 1.3 || (!r.houses && gard > 1)) continue;
      const x0 = s + (e - s - w) / 2 + 0.05, x1 = x0 + w - 0.1;
      if (w < 2.0 && (gard + dungeonId) % 2) veg(x0, x1, r.y, (gard + floorIndex) % 3); else bigGarden(r, x0, x1, N);
      r.res.push([x0 - 0.1, x1 + 0.1, 'garden']); gard++;
    }
  }
  if (N >= 3) { for (const r of order) { for (const [s, e] of gapsOf(r, 1.0, 1.4, r.res)) { if (e - s < 1.0) continue; const w = Math.min(e - s - 0.3, 3.2), x = s + (e - s) / 2; hedge(x - w / 2, x + w / 2, r.y, -0.45, 0.5); topiary(x - w / 2 - 0.1, r.y); topiary(x + w / 2 + 0.1, r.y); r.res.push([x - w / 2 - 0.3, x + w / 2 + 0.3, 'hedge']); } } }
  if (N >= 6) {                                           // art on the back wall, clear of the ladders and the houses' own roofs
    let art = 0;
    for (const r of order) for (const [s, e] of gapsOf(r, 1.0, 3, r.wall)) { if (art > 5) break; const x = (s + e) / 2 + rr(-0.15, 0.15); if (e - s < 1.0) continue; const k = (art + dungeonId) % 3; if (k === 2 && e - s > 1.3) tapestry(x, r.y + 0.9, BACKZ, 0.8, 1.2); else painting(x, r.y + 1.3, BACKZ, Math.min(1.0, e - s - 0.2), 0.75, art % 3); r.wall.push([x - 0.6, x + 0.6]); art++; }
  }
  void theme;
  return focus;
}
