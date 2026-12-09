// The rooms of dungeon 15, The Verdigris Labyrinth. Most are the rooms of pieces.js with their scenery swapped for copper and
// sea-glass ones (drawn by d15props.js); the maze, the drowned hall and the bull's court are this dungeon's own.
// Passed to makeCastle as `rooms`, so they replace the rooms of the same name (hall, longstair, ...) for this dungeon only.
import { PIECES, pick, HEAD } from './pieces.js';

const hueOf = (n) => (Math.abs(Math.round(n)) % 2 ? 'teal' : 'amber');

// Call a room of pieces.js, then change the scenery it named: map = { kind: (feat, index) => replacement kind or feat, or null to drop it }
function remake(piece, map, more) {
  return (L, a, y, r, o) => {
    const from = L.feats.length, made = piece(L, a, y, r, o);
    if (!made) return made;
    const kept = L.feats.slice(0, from);
    L.feats.slice(from).forEach((f, k) => {
      const m = map[f.kind], out = m ? m(f, k) : f;
      if (out) kept.push(out === f ? f : out);
    });
    L.feats = kept;
    if (more) more(L, a, y, r, o, made);
    return made;
  };
}
const lampToGlass = (f) => ({ ...f, kind: 'glamp', hue: hueOf(f.i + f.y) });

export const ROOMS = {
  hall: remake(PIECES.hall, { lamp: lampToGlass }),

  // a long stair with a copper rail and glass lamps
  longstair: remake(PIECES.longstair, { lamp: lampToGlass }),

  // the arcade, its alcoves holding copper statues that have gone green, with a pipe along the roof
  alcoves: remake(PIECES.arcade, {
    statue: (f, k) => ({ ...f, kind: 'cstatue', hue: hueOf(k) }), lampbay: (f) => ({ ...f, kind: 'cstatue', hue: 'amber', lamp: true }),
    column: (f) => ({ ...f, kind: 'cpipecol' }),
  }, (L, a, y, r, o, made) => { L.feat('cpipe', a + 1, y + HEAD + 0, { i1: a + made.w - 2, hue: 'teal', hangs: true }); }),

  // the fountain court, fed by copper pipes
  fountain: remake(PIECES.fountain, { lamp: lampToGlass, column: (f) => ({ ...f, kind: 'cpipecol' }) },
    (L, a, y) => { L.feat('cfeed', a + 12, y + 2, { top: y + 11, i1: a + 12, x0: a + 10, x1: a + 14 }); L.feat('cmist', a + 2, y, { i1: a + 22 }); }),

  // the ravine: a great pipe runs over it, with lamps hung from the pipe over the bridges
  chasm: remake(PIECES.chasm, { mist: (f) => ({ ...f, kind: 'cmist' }) }, (L, a, y, r, o, made) => {
    L.feat('cpipe', a, y + 11, { i1: a + made.w - 1, hue: 'amber', big: 1 });
    for (let i = a + 8; i < a + made.w - 7; i += 6) L.feat('glamp', i, y + 11, { hang: 7.4 + (i % 3) * 0.6, hue: hueOf((i - a) / 6) });
  }),

  // a tall pump hall: the atrium's stairs and balconies between great copper pipes
  pumphall: remake(PIECES.atrium, { column: (f) => ({ ...f, kind: 'cpipecol', big: 1 }) }, (L, a, y, r, o, made) => {
    L.feat('cpipe', a, y + 21, { i1: a + 33, hue: 'teal', big: 1 });
    L.feat('cpipe', a + 8, y + 17, { i1: a + 27, hue: 'amber' });
    for (const i of [11, 23]) L.feat('glamp', a + i, y + 21, { hang: 3, hue: hueOf(i) });
  }),

  // a drowned hall: the swamp's pools and stepping stones, with fireflies and hanging lanterns over the water
  fen: remake(PIECES.swamp, {}, (L, a, y, r, o, made) => {
    const w = made.w;
    L.feat('fen', a, y, { i1: a + w - 1, top: y + 8 });
    L.feat('cmist', a + 1, y, { i1: a + w - 2, low: 1 });
    for (let i = a + 6; i < a + w - 4; i += 8 + pick(r, 0, 3)) L.feat('glamp', i, y + 7, { hang: 1.5 + r() * 2, hue: hueOf(i) });
  }),

  // a lattice of little chambers: ladders up and down, doors across, dead ends with chests. opt: cols, rows
  maze(L, a, y, r, o) {
    const C = o.cols || pick(r, 8, 10), Rw = o.rows || 4, cw = 5, ch = 5, w = C * cw, rows = Rw;
    const er = pick(r, 0, rows - 1); let xr = pick(r, 0, rows - 1); if (xr === er && rows > 1 && r() < 0.8) xr = (er + 1 + pick(r, 0, rows - 2)) % rows;
    const base = (row) => y + (row - er) * ch, seen = new Set(), conn = new Set(), edge = (c0, r0, c1, r1) => c0 + ',' + r0 + '>' + c1 + ',' + r1;
    const nb = (c, rr) => [[c + 1, rr], [c - 1, rr], [c, rr + 1], [c, rr - 1]].filter(([cc, r2]) => cc >= 0 && cc < C && r2 >= 0 && r2 < rows);
    const stack = [[0, er]]; seen.add(0 + ',' + er); const deg = new Map(); const link = (p, q) => { conn.add(edge(...p, ...q)); conn.add(edge(...q, ...p)); deg.set(p + '', (deg.get(p + '') || 0) + 1); deg.set(q + '', (deg.get(q + '') || 0) + 1); };
    while (stack.length) {
      const [c, rr] = stack[stack.length - 1], opts = nb(c, rr).filter(([cc, r2]) => !seen.has(cc + ',' + r2));
      if (!opts.length) { stack.pop(); continue; }
      const [cc, r2] = opts[Math.floor(r() * opts.length)]; seen.add(cc + ',' + r2); link([c, rr], [cc, r2]); stack.push([cc, r2]);
    }
    for (let k = 0; k < 4; k++) { const c = pick(r, 0, C - 2), rr = pick(r, 0, rows - 1); if (!conn.has(edge(c, rr, c + 1, rr))) link([c, rr], [c + 1, rr]); }      // a few loops, so that there is more than one way
    for (let k = 0; k < 2; k++) { const c = pick(r, 1, C - 2), rr = pick(r, 0, rows - 2); if (!conn.has(edge(c, rr, c, rr + 1))) link([c, rr], [c, rr + 1]); }
    for (let rr = 0; rr < rows; rr++) for (let c = 0; c < C; c++) { const x0 = a + c * cw, b = base(rr); L.air(x0, x0 + cw - 2, b, b + ch - 2); }
    for (let rr = 0; rr < rows; rr++) for (let c = 0; c < C; c++) {
      const x0 = a + c * cw, b = base(rr);
      if (conn.has(edge(c, rr, c + 1, rr))) { L.air(x0 + cw - 1, x0 + cw - 1, b, b + 2); L.feat('mdoor', x0 + cw - 1, b, {}); }
      if (conn.has(edge(c, rr, c, rr + 1))) { const lx = x0 + 2; L.carve(lx, lx, b, b + ch); L.ladder(lx, b, b + ch); }
    }
    let n = 0;
    for (let c = 0; c < C; c++) for (let rr = 0; rr < rows; rr++) {
      const d = deg.get([c, rr] + '') || 0, x0 = a + c * cw, b = base(rr), dead = d === 1 && !(c === 0 && rr === er) && !(c === C - 1 && rr === xr);
      if (dead) { L.place(x0 + 1, b, 3, true); L.place(x0 + 3, b, 3, true); } else L.place(x0 + 3, b, 4);
      if (!dead && (c + rr) % 2 === 0) L.feat('glamp', x0 + 2, b + 3, { hang: 0.5, hue: hueOf(n++) });
      if (dead && (c + rr) % 2 === 0) L.feat('cstatue', x0 + 2, b, { hue: hueOf(c + rr), small: 1 });
    }
    L.air(a + w - 1, a + w - 1, base(xr), base(xr) + 3);
    L.feat('cmaze', a, y - er * ch, { i1: a + w - 1, top: y + (rows - er) * ch, cw, rows, ch, er, bases: Array.from({ length: rows }, (_, rr) => base(rr)) });
    L.nook(a, base(er), -1, true);
    return { w, y: base(xr) };
  },
};

// the bull's court: the same shape as gen3.js's arena (the boss and the treasure stand at fixed places), dressed in copper and sea glass
ROOMS.arena = (L, a, y, r, o) => {
  const w = 28, high = 14;
  L.air(a, a + w - 1, y, y + high - 1);
  const stand = (i, h, t) => { const fl = Math.floor(h); if (h === fl) for (let k = 1; k <= t; k++) L.put(i, h - k, '#'); else { L.put(i, fl, '='); for (let k = 1; k <= t; k++) L.put(i, fl - k, '#'); } };
  for (let k = 0; k < 4; k++) stand(a + 16 + k, y + 0.5 * (k + 1), 2);
  for (let i = a + 20; i < a + w; i++) stand(i, y + 2, 3);
  for (const i of [4, 10, 16, 22]) L.feat('cpipecol', a + i, y, { top: y + high - 2, big: 1 });
  L.feat('rose', a + 12, y + 4, { r: 7 });
  for (const i of [6, 20]) L.feat('window', a + i, y + 6, { w: 2, h: 6, top: 'point' });
  L.feat('chandelier', a + 8, y + high - 1, { drop: 3 }); L.feat('chandelier', a + 18, y + high - 1, { drop: 3 });
  L.feat('cpipe', a, y + high - 3, { i1: a + w - 1, hue: 'amber', big: 1 });
  L.feat('cstatue', a + 25, y + 2, { hue: 'teal', big: 1 });
  L.feat('hall', a, y, { i1: a + w - 1, top: y + high });
  L.place(a + 2, y, 7);
  return { w, y: y + 2 };
};
