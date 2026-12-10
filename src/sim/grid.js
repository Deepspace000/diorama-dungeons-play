// The dungeon as a grid of blocks, and the map of where an adventurer can go in it.
// No drawing here: this is shared by the simulation and by whatever shows it.
//
// Cells:  '#' rock   '.' air   '=' half-height step   'H' ladder   '%' cracked wall (rock until broken)
//         '-' a thin platform: open air with a ledge along the top of the cell to stand on

export class Grid {
  constructor(w, h, fill = '#') { this.w = w; this.h = h; this.cells = new Array(w * h).fill(fill); }
  clone() { const g = new Grid(this.w, this.h); g.cells = this.cells.slice(); if (this.jumps) g.jumps = true; if (this.soft) g.soft = this.soft; return g; }
  get(x, y) {
    if (y >= this.h) return '.';                              // open sky above the dungeon
    if (x < 0 || x >= this.w || y < 0) return '#';
    return this.cells[y * this.w + x];
  }
  set(x, y, c) { if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.cells[y * this.w + x] = c; }
  fill(x0, y0, x1, y1, c = '.') { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, c); }
  solid(x, y) { const c = this.get(x, y); return c === '#' || c === '%'; }
  step(x, y) { return this.get(x, y) === '='; }
  ladder(x, y) { return this.get(x, y) === 'H'; }
  platform(x, y) { return this.get(x, y) === '-'; }
  air(x, y) { return !this.solid(x, y); }
  // Height someone stands at in this cell, or null if there is no footing.
  standHeight(x, y) {
    if (y >= this.h) return null;
    if (this.step(x, y)) return y + 0.5;
    if (this.platform(x, y)) return null;                     // no room to stand inside a platform
    if (this.air(x, y) && (this.solid(x, y - 1) || this.platform(x, y - 1))) return y;
    return null;
  }
  // Is the straight line between two points free of rock? Used for light and sight.
  clear(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 3));
    const ex = Math.floor(x1), ey = Math.floor(y1);
    for (let i = 1; i < n; i++) {
      const cx = Math.floor(x0 + dx * i / n), cy = Math.floor(y0 + dy * i / n);
      if (cx === ex && cy === ey) break;
      if (this.solid(cx, cy)) return false;
    }
    return true;
  }
  toText() {
    const rows = [];
    for (let y = this.h - 1; y >= 0; y--) rows.push(this.cells.slice(y * this.w, (y + 1) * this.w).join(''));
    return rows.join('\n');
  }
}

// Ways of getting from one standing place to the next.
//   walk: level ground or a half step     hop: a full block up or down
//   drop: step off an edge and fall       climb: up or down a ladder
//   jump: leap over a gap of one to three blocks, landing up to one block higher or two lower.
//         Only on floors laid out for it (grid.jumps), so the older floors are walked as they always were.
const MAX_SAFE_FALL = 5;     // adventurers will not step off anything higher than this

export class Nav {
  constructor(grid) { this.grid = grid; this.build(); }
  build() {
    const g = this.grid; this.nodes = new Map();
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const h = g.standHeight(x, y), ladder = g.ladder(x, y);
      if (h !== null || ladder) this.nodes.set(y * g.w + x, { x, y, h: h ?? y, floor: h !== null, ladder, key: y * g.w + x });
    }
  }
  node(x, y) { return this.nodes.get(y * this.grid.w + x) || null; }
  edges(n) {
    const g = this.grid, out = [];
    if (n.ladder) for (const dy of [1, -1]) { const m = this.node(n.x, n.y + dy); if (m && m.ladder) out.push({ to: m, kind: 'climb', cost: 1.1 }); }
    for (const dir of [-1, 1]) {
      const nx = n.x + dir; let hit = null;
      for (const yy of [n.y, n.y - 1, n.y + 1]) { const m = this.node(nx, yy); if (m && Math.abs(m.h - n.h) <= 0.51) { hit = { to: m, kind: 'walk', cost: 1 }; break; } }
      if (!hit) for (const yy of [n.y + 1, n.y - 1]) { const m = this.node(nx, yy); if (m && m.floor && Math.abs(Math.abs(m.h - n.h) - 1) < 0.01 && g.air(n.x, n.y + 1)) { hit = { to: m, kind: 'hop', cost: 1.6 }; break; } }
      if (!hit && n.floor && g.air(nx, n.y) && !g.step(nx, n.y)) {      // nobody lets go of a ladder half way down
        for (let yy = n.y - 1; yy >= 0; yy--) {
          const m = this.node(nx, yy);
          if (m && m.floor) { if (n.h - m.h > 1 && (n.h - m.h <= MAX_SAFE_FALL || (g.soft && g.soft.has(m.key)))) hit = { to: m, kind: 'drop', cost: 1.5 + (n.h - m.h) * 0.3, fall: n.h - m.h }; break; }
          if (g.solid(nx, yy)) break;
        }
      }
      if (hit) out.push(hit);
      if (g.jumps && n.floor && !(hit && (hit.kind === 'walk' || hit.kind === 'hop'))) { const j = this.jumpFrom(n, dir); if (j) out.push(j); }
    }
    return out;
  }
  // The nearest footing across a gap, if it can be leapt.
  jumpFrom(n, dir) {
    const g = this.grid;
    for (let d = 1; d <= 4; d++) {
      const x = n.x + dir * d;
      if (d > 1) for (const yy of [n.y + 1, n.y, n.y - 1, n.y - 2]) {
        const m = this.node(x, yy);
        if (!m || !m.floor || m.h % 1 !== 0 || (yy > n.y && d > 3)) continue;
        if (yy > n.y && !g.air(n.x, n.y + 2)) continue;
        if (!g.air(x, yy + 1)) continue;
        return { to: m, kind: 'jump', cost: 2 + d * 0.7, dist: d };
      }
      for (let yy = n.y; yy <= n.y + 2; yy++) if (!g.air(x, yy) || g.platform(x, yy)) return null;      // something in the way
    }
    return null;
  }
  // Shortest way from one standing place to another, as a list of moves. null if there is none.
  path(from, to) {
    if (!from || !to) return null;
    if (from.key === to.key) return [];
    const dist = new Map([[from.key, 0]]), prev = new Map(), open = [from];
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (dist.get(open[i].key) < dist.get(open[bi].key)) bi = i;
      const n = open.splice(bi, 1)[0];
      if (n.key === to.key) break;
      for (const e of this.edges(n)) {
        const d = dist.get(n.key) + e.cost;
        if (d < (dist.get(e.to.key) ?? Infinity)) { dist.set(e.to.key, d); prev.set(e.to.key, { from: n, edge: e }); open.push(e.to); }
      }
    }
    if (!prev.has(to.key)) return null;
    const steps = [];
    for (let k = to.key; prev.has(k); k = prev.get(k).from.key) { const p = prev.get(k); steps.unshift({ node: p.edge.to, kind: p.edge.kind, fall: p.edge.fall || 0, from: p.from, ...(p.edge.dist ? { dist: p.edge.dist } : {}) }); }
    return steps;
  }
  // The stretch of floor a creature can shuffle along without climbing or falling: [left, right] in block units.
  span(n) {
    let lo = n, hi = n;
    for (;;) { const e = this.edges(lo).find((q) => q.kind === 'walk' && q.to.x < lo.x); if (!e) break; lo = e.to; }
    for (;;) { const e = this.edges(hi).find((q) => q.kind === 'walk' && q.to.x > hi.x); if (!e) break; hi = e.to; }
    return [lo.x + 0.5, hi.x + 0.5];
  }
  // Height of the ground under a point, for something walking along it (slopes included).
  groundAt(x, y) {
    const near = (cx) => { let best = null; for (const yy of [Math.floor(y), Math.floor(y) - 1, Math.floor(y) + 1]) { const n = this.node(cx, yy); if (n && n.floor && (best === null || Math.abs(n.h - y) < Math.abs(best - y))) best = n.h; } return best; };
    const c0 = Math.floor(x - 0.5), h0 = near(c0), h1 = near(c0 + 1), f = x - 0.5 - c0;
    if (h0 === null) return h1 === null ? y : h1;
    return h1 === null ? h0 : h0 + (h1 - h0) * f;
  }
  nearestFloor(x, y) {
    let best = null, bd = Infinity;
    for (const n of this.nodes.values()) { if (!n.floor) continue; const d = Math.abs(n.x + 0.5 - x) + Math.abs(n.h - y) * 2; if (d < bd) { bd = d; best = n; } }
    return best;
  }
}
