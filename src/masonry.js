// How the Painted Hills were built: each dungeon has bricks of one shape, laid in one way. Sizes here are
// in half blocks. A bond says how far the brick covering a half-block reaches to the right and upward.
const mod = (a, n) => ((a % n) + n) % n;

export const BONDS = {
  // long thin bricks, each over the joint of the two below: 2 x 1/2 blocks
  thin: (x, y) => [4 - mod(x + (y & 1) * 2, 4), 1],
  // great slabs, 2 x 2 and 3 x 2 blocks by turns
  slabs: (x, y) => { const row = Math.floor(y / 4), at = mod(x + row * 3, 10); return [(at < 4 ? 4 : 10) - at, 4 - mod(y, 4)]; },
  // narrow tiles standing on end: 1/2 x 2 blocks
  upright: (x, y) => [1, 4 - mod(y + (x & 1) * 2, 4)],
  // beams of stone, 4 x 1 blocks
  beams: (x, y) => { const row = Math.floor(y / 2); return [8 - mod(x + mod(row, 3) * 3, 8), 2 - mod(y, 2)]; },
  // a giant block, 3 x 3, with a border of single blocks
  giants: (x, y) => { const row = Math.floor(y / 8), ax = mod(x + (row & 1) * 4, 8), ay = mod(y, 8); return ax < 6 && ay < 6 ? [6 - ax, 6 - ay] : [2 - mod(ax, 2), 2 - mod(ay, 2)]; },
  // woven: three short bricks lying down, then three standing up: 1 1/2 x 1/2 blocks
  woven: (x, y) => (mod(Math.floor(x / 3) + Math.floor(y / 3), 2) ? [3 - mod(x, 3), 1] : [1, 3 - mod(y, 3)]),
};

// Covers a set of blocks with bricks. kindOf(x, y): blocks of different kinds never share a brick.
// put(x, y, w, h) is called for each, in blocks.
export function layBricks(bond, cells, kindOf, put) {
  const free = new Map(), key = (x, y) => (y + 64) * 4096 + x + 64;
  for (const [x, y] of cells) { const k = kindOf(x, y); for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) free.set(key(x * 2 + dx, y * 2 + dy), k); }
  for (const at of [...free.keys()].sort((a, b) => a - b)) {
    if (!free.has(at)) continue;
    const x = at % 4096 - 64, y = Math.floor(at / 4096) - 64, kind = free.get(at), [mw, mh] = bond(x, y);
    let w = 1, h = 1;
    while (w < mw && free.get(key(x + w, y)) === kind) w++;
    grow: while (h < mh) { for (let i = 0; i < w; i++) if (free.get(key(x + i, y + h)) !== kind) break grow; h++; }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) free.delete(key(x + i, y + j));
    put(x / 2, y / 2, w / 2, h / 2);
  }
}

// Cuts long triangles in two until none is longer than most. Light is stored at corners, so big bricks need more of them.
export function cutTris(tris, most) {
  const out = [], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const cut = (a, b, c, n) => {
    const ab = len(a, b), bc = len(b, c), ca = len(c, a), top = Math.max(ab, bc, ca);
    if (top <= most) { out.push({ p: [a, b, c], n }); return; }
    if (top === ab) { const m = mid(a, b); cut(a, m, c, n); cut(m, b, c, n); } else if (top === bc) { const m = mid(b, c); cut(a, b, m, n); cut(a, m, c, n); } else { const m = mid(c, a); cut(a, b, m, n); cut(m, b, c, n); }
  };
  for (const t of tris) cut(t.p[0], t.p[1], t.p[2], t.n);
  return out;
}
