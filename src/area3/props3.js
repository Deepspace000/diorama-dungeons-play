// What area three puts in its rooms: windows of coloured glass that throw their colours into the room, rope bridges,
// columns, balconies, chandeliers, fountains, reeds and water, and the mosaic-covered pillars of the caves.
// It draws what gen3.js and pieces.js name in `floor.feats` (see the kinds in pieces.js), in the same way as src/hillprops.js,
// whose furnishings (banners, traps, pits) it keeps. src/world.js calls plan3 in place of planHills when the theme has `area3`.
import * as THREE from 'three';
import { planHills } from '../hillprops.js';
import { PX } from '../assets.js';
import { rngOf, textureOf, fieldsOf, paintFace, paintCorners, paintGulf, paintSky, paintShaft, paintHedge, paintTrellis, paintTiles, paintSheen, paintSoft } from './paint3.js';
const px = (n) => n / PX, E = (x, y, z) => new THREE.Euler(x, y, z);

// where the braziers stand along a rampart (the light and the drawing must agree)
const braziersOf = (f) => { const out = []; for (let X = f.x + 9; X < f.x1 - 3; X += 13) out.push(X); return out; };

export function plan3(args) {
  const { T, level, G, W, H, dice, grounds, ceilings, addLight, halos } = args, A = T.area3 || {}, glass = A.glass || [0xe03a4a, 0x3a6ae0, 0xf0b030, 0x38b86a], feats = level.feats || [];
  const base = planHills(args);
  const col = (n) => new THREE.Color(glass[n % glass.length]);
  // light first: it has to be known before the stone is lit
  let n = 0;
  for (const f of feats) {
    if (f.kind === 'window') { const c = col(n++); addLight(c, f.x + f.w / 2, f.y + f.h * 0.55, 0.1, 14 + f.h, 9 + f.h * 0.8); addLight(c, f.x + f.w / 2 + 0.5, f.y + 1.2, 1.0, 7, 7); halos.push({ color: c, x: f.x + f.w / 2, y: f.y + f.h * 0.55, z: -1.2, size: 2 + f.w * 0.5 }); }
    else if (f.kind === 'rose') { for (let k = 0; k < 3; k++) addLight(col(n++), f.x + 0.5 + (k - 1) * f.r * 0.7, f.y + f.r + (k === 1 ? 1 : 0), 0.2, 10, 11); }
    else if (f.kind === 'gulf') addLight(new THREE.Color(A.gulf || 0x5ab0ff), (f.x + f.x1) / 2, f.y + 2, 0.6, 12, 16);
    else if (f.kind === 'slit') addLight(col(1), f.x + 0.5, f.y + f.tall / 2, 0.6, 3.5, 6);
    else if (f.kind === 'chandelier') { addLight(new THREE.Color(A.candle || 0xffc070), (f.x + 0.5), f.y + 1 - f.drop - 0.3, 0.3, 8, 10); halos.push({ color: 'gold', x: f.x + 0.5, y: f.y + 1 - f.drop - 0.2, z: 0.1, size: 3 }); }
    else if (f.kind === 'lamp') { addLight('lemon', f.x + 0.5, f.y + 1 - f.hang - 0.2, -0.3, 6, 8); halos.push({ color: 'lemon', x: f.x + 0.5, y: f.y + 1 - f.hang - 0.2, z: -0.3, size: 2.4 }); }
    else if (f.kind === 'lampbay') addLight('lemon', f.x + 0.5, f.y + 1.6, -0.8, 5, 7);
    else if (f.kind === 'fountain') { const cx = (f.x + f.x1 + 1) / 2; addLight('cyan', cx, f.y + 2.2, 0.4, 7, 9); halos.push({ color: 'cyan', x: cx, y: f.y + 2, z: 0.2, size: 3 }); }
    else if (f.kind === 'altar') { addLight(new THREE.Color(0xffd080), f.x + 0.5, f.y + 1.2, 0.2, 6, 7); }
    else if (f.kind === 'gaudiPillar') { n++; addLight(col(n), f.x + 0.5, f.y + 1.6, 0.8, 3.5, 6); }
    else if (f.kind === 'water' && !f.deep) addLight(new THREE.Color(A.water || 0x8ad8ff), (f.x + f.x1 + 1) / 2, f.y + 1.1, 0.4, 2.2, 7);
    else if (f.kind === 'bridge') for (const [k, s] of [[0, -1], [f.hs.length - 1, 1]]) { const lx = f.x + k + 0.5 + s * 0.3, ly = f.hs[k] + 1.3; addLight('lemon', lx, ly, 1.0, 5, 8); halos.push({ color: 'lemon', x: lx, y: ly, z: 0.9, size: 3 }); }
    else if (f.kind === 'rampart') for (const X of braziersOf(f)) { addLight('orange', X + 0.5, f.y + 1.5, -0.5, 5.5, 9); halos.push({ color: 'orange', x: X + 0.5, y: f.y + 1.5, z: -0.5, size: 2.4 }); }
    // the Garnet Citadel (d16.js): braziers on the floor and slits of cold moonlight
    else if (f.kind === 'brazier') { addLight(new THREE.Color(A.candle || 0xffb060), f.x + 0.5, f.y + 1.5, 0.5, 8, 9); halos.push({ color: 'gold', x: f.x + 0.5, y: f.y + 1.3, z: 0.2, size: 2.6 }); }
    else if (f.kind === 'moonslit') { addLight(new THREE.Color(0x8ab4ff), f.x + 0.5, f.y + f.tall / 2, 0.4, 9, 9); halos.push({ color: new THREE.Color(0x9ac0ff), x: f.x + 0.5, y: f.y + f.tall / 2, z: -1.2, size: 2.2 }); }
    else if (A.lights && A.lights[f.kind]) A.lights[f.kind](f, { addLight, halos, THREE, dice });           // a dungeon's own kinds of scenery (see d15.js)
  }

  const draw = (tools) => {
    base(tools);
    const { add, box, propRock, wood, rope, gemMats, group, takesBakedLight } = tools;
    const plain = (color, extra = {}) => takesBakedLight(new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...extra }), true);
    const B = (mat, w, h, d, x, y, z, rot) => add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rot);
    const lit = (c, k = 1.3, extra = {}) => { const cc = new THREE.Color(c); return takesBakedLight(new THREE.MeshStandardMaterial({ color: cc.clone().multiplyScalar(0.4), emissive: cc, emissiveIntensity: k, roughness: 0.25, ...extra }), true); };
    const panes = glass.map((c) => lit(c, 0.95)), tiles = glass.map((c) => lit(c, 0.55, { roughness: 0.4 })), lead = plain(0x1c1a26), light = plain(0xf4f0fa, { roughness: 0.8 });
    const water = takesBakedLight(new THREE.MeshStandardMaterial({ color: A.water || 0x8ad8ff, emissive: A.water || 0x8ad8ff, emissiveIntensity: 0.5, transparent: true, opacity: 0.6, roughness: 0.15 }), true);
    const reed = plain(0x6a9a4a, { emissive: 0x1c3a14, emissiveIntensity: 0.4 }), cattail = plain(0x7a4a2a), mud = plain(0x4a4030), moss = plain(0x4c7a3c, { emissive: 0x1a3010, emissiveIntensity: 0.4 }), pad = plain(0x5aa04a, { emissive: 0x204a18, emissiveIntensity: 0.5 });
    const gold = plain(0xe0b050, { metalness: 0.5, roughness: 0.35, emissive: 0x4a3410, emissiveIntensity: 0.4 }), flame = lit(0xffd070, 2);
    const sand = plain(0xdccab0), cloth = plain(0x8a2a4a, { side: THREE.DoubleSide });
    const seg = (mat, x0, y0, x1, y1, z, t = 0.06) => B(mat, Math.hypot(x1 - x0, y1 - y0) + 0.02, t, t, (x0 + x1) / 2, (y0 + y1) / 2, z, E(0, 0, Math.atan2(y1 - y0, x1 - x0)));
    const cyl = (mat, r0, r1, h, x, y, z, seg_ = 12) => add(mat, new THREE.CylinderGeometry(r1, r0, h, seg_), x, y + h / 2, z);
    let flip = 0;
    const veilMats = new Map(), veil = (c, op) => { const k = c + ':' + op; if (!veilMats.has(k)) veilMats.set(k, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false })); return veilMats.get(k); };
    const tint = (x0, x1, y0, y1, c, op) => add(veil(c, op), new THREE.PlaneGeometry(x1 - x0 + 1, y1 - y0 + 1), (x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2, -1.36);       // the wall of one room takes its own colour
    // ───────── what the whole floor gets: shade in the corners of every room, strata and far-off halls on the cut face of the rock ─────────
    const prng = rngOf(W * 7919 + H * 104729 + feats.length * 31), F = fieldsOf(G, W, H), S0 = 6;
    const flat = (canvas, x0, y0, w, h, z, o = {}) => {
      const mat = new THREE.MeshBasicMaterial({ map: o.map || textureOf(canvas), transparent: true, depthWrite: false, opacity: o.opacity ?? 1, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, side: o.side || THREE.FrontSide }), dispose = mat.dispose.bind(mat);
      mat.dispose = () => { if (mat.map) mat.map.dispose(); dispose(); };                // the world frees materials when a floor is left: the picture goes with it
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x0 + w / 2, y0 + h / 2, z); m.renderOrder = o.order || 0; group.add(m); return m;
    };
    const towers = feats.filter((q) => q.kind === 'tower'), mazes = feats.filter((q) => q.kind === 'maze');
    flat(paintCorners({ W, H, S: S0, F }), 0, 0, W, H, -1.3, { order: 1 });
    flat(paintFace({ W, H, S: S0, F, rng: prng, glass, mazes, keepOut: () => false }), 0, 0, W, H, 1.56, { order: 3 });
    if (mazes.length) flat(paintHedge({ W, H, S: S0, F, rng: prng, area: mazes }), 0, 0, W, H, 1.57, { order: 4, opacity: 0.86 });
    const swampWater = takesBakedLight(new THREE.MeshStandardMaterial({ color: 0x1a5a50, emissive: 0x137060, emissiveIntensity: 0.85, transparent: true, opacity: 0.88, roughness: 0.1, metalness: 0.2 }), true);
    const sheenTex = textureOf(paintSheen(prng), true), softTex3 = textureOf(paintSoft());
    const mud2 = plain(0x54452c), pad2 = plain(0x2f7a3e, { emissive: 0x143a1c, emissiveIntensity: 0.5, side: THREE.DoubleSide }), padMat = plain(0x4a9a48, { emissive: 0x1c4a1c, emissiveIntensity: 0.5, side: THREE.DoubleSide }), bark = plain(0x1d1812);
    const bloom = plain(0xf0a0c0, { emissive: 0x803858, emissiveIntensity: 0.8 }), wisp = new THREE.MeshBasicMaterial({ map: softTex3, color: 0x8fd4bc, transparent: true, depthWrite: false, opacity: 0.3 });
    const deckMats = [plain(0x7a4a28, { roughness: 1 }), plain(0x5c3820, { roughness: 1 }), plain(0x8a5a34, { roughness: 1 })], beam = plain(0x3e2814, { roughness: 1 }), hemp = plain(0xd8d0b8, { roughness: 1 }), iron = plain(0x3a3640, { metalness: 0.4, roughness: 0.6 });
    const flagMats = glass.map((c) => plain(new THREE.Color(c).multiplyScalar(0.8), { side: THREE.DoubleSide, emissive: new THREE.Color(c).multiplyScalar(0.12) }));
    const flies = [], tileMat = takesBakedLight(new THREE.MeshStandardMaterial({ map: textureOf(paintTiles(), true), roughness: 0.85, color: 0xc0b0a0 }), true);
    const flag = (x, y, z, len, hgt, mat) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(len, 0); s.lineTo(len * 0.82, -hgt / 2); s.lineTo(len, -hgt); s.lineTo(0, -hgt); s.closePath(); add(mat, new THREE.ShapeGeometry(s).rotateY(0.18), x, y, z); };
    const reeds = (x, y, n, z0) => {
      for (let i = 0; i < n; i++) {
        const hh = 1 + prng() * 1.5, X = x + (prng() - 0.5) * 0.9, Z = z0 + (prng() - 0.5) * 0.8, lean = (prng() - 0.5) * 0.3;
        B(reed, 0.05, hh, 0.05, X, y + hh / 2, Z, E(0, 0, lean)); B(reed, 0.17, 0.55, 0.02, X + 0.06, y + hh * 0.55, Z, E(0, 0.4, lean + (prng() - 0.5) * 0.6));
        if (prng() < 0.35) B(cattail, 0.09, 0.3, 0.09, X - lean * 0.15, y + hh + 0.05, Z);
      }
    };
    const deadTree = (x, y, h) => {
      const z = -1.12, lean = (prng() - 0.5) * 0.12;
      add(bark, new THREE.CylinderGeometry(0.09, 0.27, h * 0.78, 6), x, y + h * 0.39, z, E(0, 0, lean));
      for (let k = 0; k < 5; k++) {
        const dir = k % 2 ? 1 : -1, sy = y + h * (0.3 + k * 0.13 + prng() * 0.06), len = 0.9 + prng() * 1.4, ang = 0.55 + prng() * 0.5, ex = x + dir * len * Math.cos(ang) * 0.95, ey = sy + len * Math.sin(ang) * 0.95;
        B(bark, len, 0.1, 0.1, (x + ex) / 2, (sy + ey) / 2, z + (prng() - 0.5) * 0.2, E(0, 0, dir * ang)); B(bark, len * 0.5, 0.06, 0.06, ex + dir * len * 0.15, ey + len * 0.12, z, E(0, 0, dir * (ang + 0.5)));
        for (let m = 0, nm = 1 + Math.floor(prng() * 3); m < nm; m++) B(moss, 0.04, 0.6 + prng() * 1.1, 0.04, x + (ex - x) * (0.4 + m * 0.25), (sy + ey) / 2 - 0.3 - prng() * 0.5, z + 0.05);
      }
    };
    for (const f of feats) {
      if (f.kind === 'swampwood') tint(f.x, f.x1, f.y - 3, f.top, 0x143e2c, 0.5);
      else if (f.kind === 'maze') { const mw = f.x1 - f.x + 1, mh = f.top - f.y + 1; flat(paintTrellis({ w: mw, h: mh, S: 8, rng: prng }), f.x, f.y, mw, mh, -1.38, { order: 1, opacity: 0.88 }); }
      else if (f.kind === 'tower') { const tw = f.x1 - f.x + 1, th = f.top - f.y + 1, R = (tw - 4) / 2, ring = R + 5; flat(paintShaft({ w: tw, h: th, S: 10, rng: prng, R, flights: Math.round((f.top - f.y) / ring), ring, skyRows: 4.5, glass }), f.x, f.y, tw, th, -1.38, { order: 1 }); }
      else if (f.kind === 'cavern') { tint(f.x, f.x1, Math.min(...f.floors) - 2, Math.max(...f.roofs) + 1, 0xd06a30, 0.2); for (let k = 0; k < (f.x1 - f.x) * 3; k++) { const i = Math.floor(dice() * f.floors.length), yy = f.floors[i] + 1 + dice() * (f.roofs[i] - f.floors[i] - 1); B(tiles[Math.floor(dice() * tiles.length)], 0.34, 0.34, px(1.5), f.x + i + dice(), yy, -1.42, E(0, 0, dice() * 1.5)); } }
    }
    const veils = Array.from({ length: 10 }, (_, k) => new THREE.MeshBasicMaterial({ color: 0x0a0a1e, transparent: true, opacity: 0.9 * Math.pow(1 - (k + 1) / 11, 1.3), depthWrite: false }));       // bottom strip darkest
    const fog = new THREE.MeshBasicMaterial({ color: 0xc8d8ff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });

    for (const f of feats) {
      if (f.kind === 'window') {                                                  // a window of coloured glass, set in the back wall
        const { x, y, w, h } = f, nx = w * 2, ny = h * 2, z = -1.46, shoulder = f.top === 'point' ? h - w - 0.5 : h;
        B(lead, w + 0.1, h + 0.1, px(1), x + w / 2, y + h / 2, z - 0.03);
        const seed = flip++;
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const yy = y + j * 0.5 + 0.25, xx = x + i * 0.5 + 0.25;
          if (yy > shoulder + y) { const t = (yy - y - shoulder) / (h - shoulder), half = (w / 2) * (1 - Math.pow(t, 1.7)); if (Math.abs(xx - x - w / 2) > half) continue; }
          const A1 = seed % panes.length, B1 = (seed + 1 + (seed >> 2)) % panes.length, c = Math.abs(xx - x - w / 2) < 0.3 ? 2 : j > ny * 0.78 ? B1 : (Math.floor(i / 2) + Math.floor(j / 2)) % 2 ? A1 : B1;
          B(panes[c], 0.48, 0.48, px(1.5), xx, yy, z);
        }
        for (const s of [0, 1]) box(propRock, 0.22, h + 0.4, 0.3, x - 0.11 + s * (w + 0.22), y + h / 2 + 0.1, -1.38);
        box(propRock, w + 0.7, 0.2, 0.36, x + w / 2, y - 0.1, -1.36);
        if (f.top === 'point') for (let k = 0; k <= 7; k++) { const t = k / 7, hx = (w / 2 + 0.11) * (1 - Math.pow(t, 1.7)); for (const s of [-1, 1]) box(propRock, 0.22, 0.3, 0.3, x + w / 2 + s * hx, y + shoulder + t * (h - shoulder + 0.1) + 0.05, -1.38); }
        if (w >= 2) box(propRock, 0.1, h, 0.24, x + w / 2, y + h / 2 - 0.1, -1.4);
        for (let k = 1; k < 4; k++) box(propRock, w, 0.08, 0.24, x + w / 2, y + k * (shoulder / 4), -1.4);
      } else if (f.kind === 'rose') {                                             // a round window of many colours
        const cx = f.x + 0.5, cy = f.y + f.r, z = -1.46;
        for (let j = -f.r; j < f.r; j += 0.5) for (let i = -f.r; i < f.r; i += 0.5) {
          const d = Math.hypot(i + 0.25, j + 0.25); if (d <= f.r + 0.4) B(lead, 0.52, 0.52, px(1), cx + i + 0.25, cy + j + 0.25, z - 0.03); if (d > f.r) continue;
          const ang = Math.atan2(j + 0.25, i + 0.25), sector = Math.floor((ang + Math.PI) / (Math.PI / 6)), ring = d < f.r * 0.3 ? 0 : d < f.r * 0.66 ? 1 : 2, k = ring === 0 ? 2 : ring === 1 ? (sector % 2 ? 0 : 1) : (sector % 2 ? 3 : 4);
          B(panes[((k % panes.length) + panes.length) % panes.length], 0.48, 0.48, px(1.5), cx + i + 0.25, cy + j + 0.25, z);
        }
        for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2; box(propRock, 0.26, 0.26, 0.3, cx + Math.cos(a) * (f.r + 0.15), cy + Math.sin(a) * (f.r + 0.15), -1.38); }
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; B(light, f.r * 2 - 0.4, 0.1, 0.2, cx, cy, -1.4, E(0, 0, a)); }
      } else if (f.kind === 'slit') {
        if (towers.some((q) => f.x >= q.x && f.x <= q.x1 && f.y >= q.y && f.y <= q.top)) continue;                      // a tower has its own windows (paintShaft)
        B(lead, 0.5, f.tall + 0.1, px(1), f.x + 0.5, f.y + f.tall / 2, -1.48); for (let k = 0; k < f.tall * 2; k++) B(panes[1], 0.34, 0.44, px(1.5), f.x + 0.5, f.y + 0.25 + k * 0.5, -1.46);
      } else if (f.kind === 'column') {
        const r = f.big ? 0.52 : 0.36, h = f.top - f.y, cx = f.x + 0.5, z = -0.75;
        cyl(propRock, r + 0.2, r + 0.2, 0.3, cx, f.y, z, 10); cyl(propRock, r + 0.08, r + 0.08, 0.14, cx, f.y + 0.3, z, 10);
        add(propRock, new THREE.CylinderGeometry(r * 0.88, r, h - 1.1, 12).translate(0, (h - 1.1) / 2 + 0.44, 0), cx, f.y, z);
        cyl(propRock, r + 0.1, r + 0.1, 0.14, cx, f.y + h - 0.66, z, 10); box(propRock, r * 2 + 0.55, 0.26, r * 2 + 0.55, cx, f.y + h - 0.42, z); box(propRock, r * 2 + 0.85, 0.3, r * 2 + 0.85, cx, f.y + h - 0.14, z);
      } else if (f.kind === 'chandelier') {
        const cx = f.x + 0.5, top = f.y + 1, ry = top - f.drop - 0.3, z = -0.2;
        for (let y = top; y > ry + 0.1; y -= 0.2) B(gold, px(1), 0.16, px(1), cx, y - 0.08, z, E(0, (Math.round(y * 5) & 1) * 1.57, 0));
        add(gold, new THREE.TorusGeometry(0.62, 0.05, 6, 16).rotateX(Math.PI / 2), cx, ry, z);
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, X = cx + Math.cos(a) * 0.62, Z = z + Math.sin(a) * 0.62; B(light, 0.07, 0.2, 0.07, X, ry + 0.13, Z); B(flame, 0.06, 0.1, 0.06, X, ry + 0.28, Z); }
        B(gold, 0.12, 0.3, 0.12, cx, ry - 0.2, z);
      } else if (f.kind === 'lamp') {
        const cx = f.x + 0.5, top = f.y + 1, y = top - f.hang - 0.2, z = -0.4, iron = plain(0x55505f, { metalness: 0.3 });
        for (let yy = top - 0.06; yy > y + 0.3; yy -= 0.16) B(iron, px(1), px(1.6), px(1), cx, yy, z, E(0, (Math.round(yy * 6) & 1) * 1.57, 0));
        B(gemMats.lemon, 0.24, 0.3, 0.24, cx, y, z); B(iron, 0.36, px(1), 0.36, cx, y - 0.18, z); add(iron, new THREE.ConeGeometry(0.26, 0.18, 4).rotateY(Math.PI / 4), cx, y + 0.27, z);
      } else if (f.kind === 'bridge') {                                              // a rope bridge: planks with gaps, a beam each side, thick hand ropes, tall posts and a lantern at each end
        const { x, hs } = f, n = hs.length;
        for (let k = 0; k < n; k++) {
          const ang = Math.atan2((hs[Math.min(n - 1, k + 1)] - hs[Math.max(0, k - 1)]), 2), cx = x + k + 0.5, ty = hs[k] - 0.06;
          B(deckMats[(k * 7 + 3) % 3], 0.82, 0.14, 1.76 - (k % 3 === 0 ? 0.1 : 0), cx, ty, 0, E(0, 0, ang));
          if (k % 3 === 1) B(beam, 0.07, 0.15, 1.84, cx + 0.2, ty + 0.01, 0, E(0, 0, ang));                              // a cleat now and then
        }
        for (const z of [-0.86, 0.86]) {
          for (let k = 0; k + 1 < n; k++) {
            seg(hemp, x + k + 0.5, hs[k] + 1.05, x + k + 1.5, hs[k + 1] + 1.05, z, 0.11);                                // hand rope
            seg(hemp, x + k + 0.5, hs[k] + 0.55, x + k + 1.5, hs[k + 1] + 0.55, z, 0.05);
            seg(beam, x + k + 0.5, hs[k] - 0.2, x + k + 1.5, hs[k + 1] - 0.2, z * 0.86, 0.15);                         // the beam the planks lie on
          }
          for (let k = 1; k < n - 1; k += 2) B(hemp, 0.06, 1.05, 0.06, x + k + 0.5, hs[k] + 0.55, z);
          for (const [k, s] of [[0, -1], [n - 1, 1]]) {
            const px0 = x + k + 0.5; B(wood, 0.22, 2.0, 0.22, px0, hs[k] + 0.9, z); box(propRock, 0.34, 0.14, 0.34, px0, hs[k] + 1.97, z);
            if (z > 0) {                                                                                                // the lantern hangs from an arm on the front post
              const lx = px0 + s * 0.3, ly = hs[k] + 1.3;
              B(iron, 0.4, 0.06, 0.06, px0 + s * 0.15, hs[k] + 1.78, z); B(iron, 0.02, 0.2, 0.02, lx, hs[k] + 1.66, z);
              B(gemMats.lemon, 0.3, 0.42, 0.3, lx, ly, z); B(iron, 0.4, 0.05, 0.4, lx, ly - 0.25, z); B(iron, 0.4, 0.05, 0.4, lx, ly + 0.24, z); add(iron, new THREE.ConeGeometry(0.3, 0.2, 4).rotateY(Math.PI / 4), lx, ly + 0.36, z);
              for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(iron, 0.04, 0.45, 0.04, lx + sx * 0.15, ly, z + sz * 0.15);
            } else flag(px0 - 0.04, hs[k] + 1.9, z, 0.65, 0.3, flagMats[(k + 1) % flagMats.length]);
          }
        }
        for (const k of [0, n - 1]) B(wood, 0.16, 0.14, 1.9, x + k + 0.5, hs[k] + 1.62, 0);                              // a lintel across each end
      } else if (f.kind === 'tower') {                                             // the stair tower: a newel post, hand rails up every flight, banners, and flags at the top
        const w = f.x1 - f.x + 1, R = (w - 4) / 2, ring = R + 5, flights = Math.round((f.top - f.y) / ring), cx = f.x + w / 2, rise = f.top - 5 - f.y, rail = plain(0x4a3a2c, { roughness: 0.8 });
        add(propRock, new THREE.CylinderGeometry(0.24, 0.3, rise + 3.4, 10), cx, f.y + (rise + 3.4) / 2, -1.0);
        for (let i = 0; i <= flights; i++) { const yy = f.y + i * ring; if (yy > f.top - 3) break; add(propRock, new THREE.CylinderGeometry(0.4, 0.4, 0.22, 10), cx, yy + 0.4, -1.0); add(propRock, new THREE.CylinderGeometry(0.34, 0.4, 0.18, 10), cx, yy + 0.6, -1.0); }
        for (let i = 0; i < flights; i++) {
          const right = i % 2 === 0, from = right ? 1 : 2 * R + 2, dir = right ? 1 : -1, h0 = f.y + i * ring, X = (k) => f.x + from + dir * k + 0.5;
          seg(rail, X(0), h0 + 1.15, X(2 * R), h0 + R + 1.15, -0.62, 0.08); seg(rail, X(0), h0 + 0.62, X(2 * R), h0 + R + 0.62, -0.62, 0.04);
          for (let k = 0; k <= 2 * R; k += 2) B(rail, 0.05, 1.1, 0.05, X(k), h0 + 0.5 * k + 0.55, -0.62);
          if (i < flights - 1) { const bx = f.x + w * (i % 2 ? 0.3 : 0.7), by = h0 + R + 4.2; B(wood, 1.2, 0.07, 0.07, bx, by, -1.25); B(flagMats[i % flagMats.length], 0.95, 2.4, 0.03, bx, by - 1.25, -1.25); for (const s of [-1, 1]) B(gold, 0.04, 2.4, 0.04, bx + s * 0.48, by - 1.25, -1.24); B(gold, 0.95, 0.04, 0.04, bx, by - 2.42, -1.24); }
        }
        const last = (flights - 1) % 2 === 0 ? 2 * R + 2 : 1, hTop = f.y + rise;
        for (const [px0, k] of [[f.x + last + 0.5, 0], [f.x + w - 0.5, 1]]) { B(wood, 0.09, 3.4, 0.09, px0, hTop + 1.7, -1.15); add(gold, new THREE.SphereGeometry(0.1, 6, 5), px0, hTop + 3.45, -1.15); flag(px0 + 0.05, hTop + 3.3, -1.15, 1.0, 0.55, flagMats[(k + 2) % flagMats.length]); }
      } else if (f.kind === 'maze') {                                              // tiled floors in the chambers, so the ways through show against the hedge walls
        const rows = new Map();
        for (const [x, y] of grounds) if (x >= f.x && x <= f.x1 && y >= f.y && y <= f.top) { if (!rows.has(y)) rows.set(y, []); rows.get(y).push(x); }
        const run = (x0, x1, y) => {
          const len = x1 - x0 + 1, g = new THREE.PlaneGeometry(len, 2.7, len, 3).rotateX(-Math.PI / 2), uv = g.attributes.uv;
          for (let i = 0; i < uv.count; i++) { uv.setX(i, uv.getX(i) * len / 2); uv.setY(i, uv.getY(i) * 1.35); }
          add(tileMat, g, x0 + len / 2, y + 0.02, 0);
        };
        for (const [y, xs] of rows) { xs.sort((a, b) => a - b); let s = xs[0]; for (let i = 1; i <= xs.length; i++) if (xs[i] !== xs[i - 1] + 1) { run(s, xs[i - 1], y); s = xs[i]; } }
      } else if (f.kind === 'balcony' || f.kind === 'gallery') {
        const x1 = f.x1 + 1, z = -0.65;
        B(light, x1 - f.x, 0.09, 0.14, (f.x + x1) / 2, f.y + 0.95, z);
        for (let X = f.x + 0.2; X < x1; X += 0.42) { add(propRock, new THREE.CylinderGeometry(0.06, 0.08, 0.85, 6), X, f.y + 0.5, z); }
        B(propRock, x1 - f.x, 0.14, 0.34, (f.x + x1) / 2, f.y + 0.05, z);
        for (const X of [f.x + 0.1, x1 - 0.1]) { box(propRock, 0.22, 1.1, 0.22, X, f.y + 0.55, z); }
      } else if (f.kind === 'fountain') {
        const cx = (f.x + f.x1 + 1) / 2, wd = (f.x1 - f.x + 1) / 2, y = f.y, z = -0.2, rim = wd - 0.15;
        add(propRock, new THREE.LatheGeometry([[0.01, 0], [rim, 0], [rim, 0.46], [rim - 0.22, 0.46], [rim - 0.22, 0.34]].map(([a, b]) => new THREE.Vector2(a, b)), 18).scale(1, 1, 0.55), cx, y, z);
        add(water, new THREE.CylinderGeometry(rim - 0.22, rim - 0.22, 0.04, 18).scale(1, 1, 0.55), cx, y + 0.4, z);
        cyl(propRock, 0.3, 0.2, 1.2, cx, y + 0.3, z, 8); add(propRock, new THREE.LatheGeometry([[0.01, 0], [0.9, 0.2], [1.0, 0.34], [0.86, 0.3], [0.01, 0.12]].map(([a, b]) => new THREE.Vector2(a, b)), 14).scale(1, 1, 0.6), cx, y + 1.4, z);
        add(water, new THREE.CylinderGeometry(0.84, 0.84, 0.03, 14).scale(1, 1, 0.6), cx, y + 1.67, z);
        for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, v = 0.55 + dice() * 0.4; for (let t = 0.05; t < 1.9; t += 0.16) { const X = cx + Math.cos(a) * v * t * 0.8, Y = y + 2.0 + v * 1.5 * t - 0.9 * t * t, Z = z + Math.sin(a) * v * t * 0.45; B(water, 0.07, 0.07, 0.07, X, Y, Z); } }
      } else if (f.kind === 'altar') {
        box(propRock, 2.2, 0.5, 1.0, f.x + 0.5, f.y + 0.25, -0.4); box(propRock, 1.8, 0.14, 0.9, f.x + 0.5, f.y + 0.57, -0.4); B(cloth, 1.7, 0.5, 0.95, f.x + 0.5, f.y + 0.88, -0.4);
        for (const s of [-1, 1]) { B(gold, 0.08, 0.5, 0.08, f.x + 0.5 + s * 0.7, f.y + 1.4, -0.4); B(flame, 0.07, 0.12, 0.07, f.x + 0.5 + s * 0.7, f.y + 1.7, -0.4); }
        B(gold, 0.08, 0.9, 0.08, f.x + 0.5, f.y + 1.45, -0.9); B(gold, 0.5, 0.08, 0.08, f.x + 0.5, f.y + 1.75, -0.9);
      } else if (f.kind === 'statue') {
        const cx = f.x + 0.5, z = -1.05;
        box(propRock, 1.0, 0.5, 0.7, cx, f.y + 0.25, z); add(light, new THREE.LatheGeometry([[0.01, 0], [0.34, 0], [0.3, 0.5], [0.2, 1.0], [0.18, 1.3], [0.01, 1.35]].map(([a, b]) => new THREE.Vector2(a, b)), 10), cx, f.y + 0.5, z);
        add(light, new THREE.SphereGeometry(0.17, 8, 6), cx, f.y + 2.0, z); B(light, 0.7, 0.14, 0.18, cx, f.y + 1.62, z); B(gold, 0.04, 0.5, 0.04, cx + 0.38, f.y + 1.9, z);
      } else if (f.kind === 'lampbay') {
        B(lead, 0.8, 1.2, px(1.5), f.x + 0.5, f.y + 1.6, -1.46); B(gemMats.lemon, 0.3, 0.4, 0.2, f.x + 0.5, f.y + 1.6, -1.2);
      } else if (f.kind === 'water') {                                               // swamp water: dark green-teal, with a sheen, lily pads, reeds at the banks and mud
        const w = f.x1 - f.x + 1, y = f.y, sy = f.deep ? y - 1.7 + 0.03 : y + 0.5, ground = f.deep ? y : y + 1;
        if (!f.deep) add(swampWater, new THREE.BoxGeometry(w, 0.5, 2.9), f.x + w / 2, y + 0.25, 0); else add(swampWater, new THREE.BoxGeometry(w, 0.06, 2.9), f.x + w / 2, y - 1.7, 0);
        const sg = new THREE.PlaneGeometry(w, 2.9).rotateX(-Math.PI / 2), uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * w / 7);
        const sh = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: sheenTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 })); sh.position.set(f.x + w / 2, sy + 0.012, 0); sh.renderOrder = 2; group.add(sh);
        for (let c = 0, nc = Math.max(1, Math.round(w / 2.6)); c < nc; c++) {          // lily pads in clusters, a flower on some
          const cx = f.x + 0.7 + prng() * (w - 1.4), cz = -1 + prng() * 2;
          for (let k = 0, nk = 3 + Math.floor(prng() * 3); k < nk; k++) { const r = 0.17 + prng() * 0.15, X = cx + (prng() - 0.5) * 0.9, Z = cz + (prng() - 0.5) * 0.7; add(k & 1 ? padMat : pad2, new THREE.CircleGeometry(r, 10, prng() * 6, 5.6).rotateX(-Math.PI / 2), X, sy + 0.025, Z); if (prng() < 0.22) add(bloom, new THREE.ConeGeometry(0.07, 0.12, 5), X, sy + 0.08, Z); }
        }
        for (const [bx, s] of [[f.x - 0.15, -1], [f.x1 + 1.15, 1]]) {                    // mud banks and a clump of reeds at each end
          add(mud2, new THREE.SphereGeometry(0.85, 9, 6).scale(1.3, 0.4, 1.5), bx, ground - 0.06, -0.1 + prng() * 0.4);
          reeds(bx + s * 0.1, ground + 0.12, 8 + Math.floor(prng() * 4), -0.6 + prng() * 1.2);
        }
        if (f.deep) for (let X = f.x; X <= f.x1; X++) if (G.get(X, y - 2) === '#' && G.get(X, y - 1) !== '#') { add(moss, new THREE.SphereGeometry(0.55, 8, 5).scale(1, 0.28, 1.5), X + 0.5, y - 1 + 0.03, 0); reeds(X + 0.5, y - 1 + 0.08, 3, -0.7 + prng() * 1.4); }
        for (let k = 0, nk = Math.max(1, Math.round(w / 4)); k < nk; k++) flies.push([f.x + prng() * w, sy + 0.5 + prng() * 2.2, -1 + prng() * 2.2]);
      } else if (f.kind === 'mound') {
        const s = f.s, cx = f.x + 0.5; add(mud2, new THREE.SphereGeometry(0.8 * s, 9, 6).scale(1.4, 0.45, 1.1), cx, f.y, -0.45); add(moss, new THREE.SphereGeometry(0.45 * s, 7, 5).scale(1.3, 0.3, 1), cx + 0.2, f.y + 0.17 * s, -0.5);
        reeds(cx, f.y + 0.15, 6, -0.5);
      } else if (f.kind === 'swampwood') {                                           // the swamp itself: reeds, dead trees, hanging vines, mist and fireflies
        const w = f.x1 - f.x + 1;
        for (const [x, y] of grounds) {
          if (x < f.x || x > f.x1 || y < f.y - 1.1 || y > f.y + 0.1 || prng() > 0.3) continue;
          reeds(x + 0.2 + prng() * 0.6, y, prng() < 0.3 ? 8 + Math.floor(prng() * 5) : 1 + Math.floor(prng() * 3), -0.9 + prng() * 1.8);
        }
        for (let k = 0, nt = Math.max(3, Math.round(w / 9)); k < nt; k++) { const x = f.x + 3 + Math.floor(((k + prng() * 0.7) / nt) * (w - 6)); if (G.get(x, f.y - 1) === '#' && G.get(x, f.y) === '.') deadTree(x + 0.5, f.y, f.top - f.y - 0.8 - prng() * 1.2); }
        for (const [x, y] of ceilings) {
          if (x < f.x || x > f.x1 || prng() > 0.5) continue;
          const len = 0.8 + prng() * 2.6, X = x + prng(), Z = -1.1 + prng() * 1.7; B(moss, 0.05, len, 0.05, X, y + 1 - len / 2, Z);
          for (let m = 0; m < len; m += 0.45) B(m % 0.9 < 0.45 ? pad : moss, 0.16, 0.05, 0.12, X + (prng() - 0.5) * 0.12, y + 1 - m - 0.2, Z, E(0, prng() * 3, (prng() - 0.5) * 0.8));
        }
        for (let k = 0, nw = Math.round(w / 3.5); k < nw; k++) {                          // low drifts of mist
          const ww = 3 + prng() * 4, X = f.x + prng() * w, Y = f.y + 0.2 + prng() * 0.9, Z = [0.95, -0.2, 1.2][k % 3]; const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, 1.1 + prng() * 1.2), wisp); m.position.set(X, Y, Z); m.renderOrder = 2; group.add(m);
        }
        for (let k = 0, nf = Math.round(w * 0.7); k < nf; k++) flies.push([f.x + prng() * w, f.y + 0.4 + prng() * (f.top - f.y - 2), -1.2 + prng() * 2.4]);
      } else if (f.kind === 'gaudiPillar') {
        const h = f.top - f.y, cx = f.x + 0.5, z = -0.8, ph = dice() * 6, prof = [], rad = (t) => 0.5 + 0.28 * Math.sin(t * Math.PI * 2.3 + ph) + 0.55 * Math.pow(1 - t, 6) + 0.7 * Math.pow(t, 6);
        for (let t = 0; t <= 1.001; t += 0.04) prof.push(new THREE.Vector2(rad(t), t * h));
        add(sand, new THREE.LatheGeometry(prof, 12), cx, f.y, z);
        for (let k = 0; k < f.holes; k++) { const t = 0.25 + (k + 0.5) / f.holes * 0.5; add(lead, new THREE.SphereGeometry(0.22, 7, 6).scale(1, 1.5, 0.5), cx, f.y + t * h, z + rad(t) - 0.02); }
        for (let k = 0; k < 70; k++) { const t = dice(), a = (dice() - 0.5) * 2.6, r = rad(t); B(tiles[Math.floor(dice() * tiles.length)], 0.16, 0.14, px(1.5), cx + Math.sin(a) * r, f.y + t * h, z + Math.cos(a) * r, E(0, a, dice() * 3)); }
      } else if (f.kind === 'bench') {
        for (let X = f.x; X < f.x1; X += 0.5) { const Y = f.y + 0.3 + Math.sin((X - f.x) * 0.9) * 0.18, Z = -0.7 + Math.cos((X - f.x) * 0.6) * 0.3; B(sand, 0.55, 0.34, 0.7, X + 0.25, Y, Z); if (dice() < 0.6) B(tiles[Math.floor(dice() * tiles.length)], 0.18, 0.05, 0.18, X + dice() * 0.3, Y + 0.18, Z + dice() * 0.3); }
      } else if (f.kind === 'cavern') {
        for (let k = 0; k < f.floors.length; k += 2) for (let m = 0; m < 2; m++) if (dice() < 0.5) B(tiles[Math.floor(dice() * tiles.length)], 0.18, 0.04, 0.18, f.x + k + dice(), f.floors[k] + 0.03, -1.2 + dice() * 2.2, E(0, dice() * 3, 0));
      } else if (f.kind === 'gulf') {                                              // a gulf: the far side is columns and arches losing themselves in the dark; the further down, the darker, until the light gives out
        const w = f.x1 - f.x + 1, N = 10, D = f.depth;
        flat(paintGulf({ w, h: D + 3, S: 9, rng: prng, glass }), f.x, f.y, w, D + 3, -1.38, { order: 1 });
        for (let k = 0; k < N; k++) { const hgt = D / N, op = 0.9 * Math.pow(1 - (k + 1) / (N + 1), 1.3); add(veils[k], new THREE.PlaneGeometry(w, hgt + 0.02), f.x + w / 2, f.y + k * hgt + hgt / 2 + 0.2, 1.15); void op; }
      } else if (f.kind === 'mist') {
        const w = f.x1 - f.x + 1; for (const [z, hh, yy] of [[0.7, 1.6, 0.9], [-0.4, 2.4, 1.6], [0.2, 1.2, 0.2]]) add(fog, new THREE.PlaneGeometry(w, hh), f.x + w / 2, f.y + yy, z);
      } else if (f.kind === 'rampart') {                                           // a wall-walk under the night sky: a crenellated parapet, flags on tall poles, braziers
        const w = f.x1 - f.x + 1, y = f.y, pz = -0.95;
        flat(paintSky({ w, h: f.high + 2, S: 10, rng: prng }), f.x, y, w, f.high + 2, -1.38, { order: 1 });
        box(propRock, w, 0.85, 0.5, f.x + w / 2, y + 0.425, pz);
        for (let X = f.x + 0.4; X < f.x1 + 0.2; X += 1.5) box(propRock, 0.85, 0.6, 0.5, X + 0.425, y + 1.15, pz);
        for (let X = f.x + 4, k = 0; X < f.x1 - 2; X += 9, k++) { B(wood, 0.09, 3.6, 0.09, X + 0.5, y + 1.8, pz); add(gold, new THREE.SphereGeometry(0.09, 6, 5), X + 0.5, y + 3.65, pz); flag(X + 0.55, y + 3.45, pz, 1.1, 0.6, flagMats[k % flagMats.length]); }
        for (const X of braziersOf(f)) {
          const z = -0.55; add(iron, new THREE.CylinderGeometry(0.34, 0.16, 0.26, 8), X + 0.5, y + 1.0, z); B(iron, 0.06, 0.9, 0.06, X + 0.5, y + 0.5, z); for (const s of [-1, 1]) B(iron, 0.05, 0.5, 0.05, X + 0.5 + s * 0.18, y + 0.25, z, E(0, 0, -s * 0.5));
          for (let k = 0; k < 4; k++) B(flame, 0.12 + (k & 1) * 0.06, 0.22 + (k % 3) * 0.08, 0.12, X + 0.5 + (k - 1.5) * 0.1, y + 1.28 + (k % 2) * 0.05, z + (k & 1) * 0.04, E(0, k, 0.2 * (k - 1.5)));
        }
      // the Garnet Citadel (d16.js): a brazier, a long ruby banner, a slit of moonlight
      } else if (f.kind === 'brazier') {
        const cx = f.x + 0.5; B(gold, 0.1, 0.9, 0.1, cx - 0.22, f.y + 0.45, 0.4); B(gold, 0.1, 0.9, 0.1, cx + 0.22, f.y + 0.45, 0.4); cyl(gold, 0.16, 0.34, 0.32, cx, f.y + 0.85, 0.4); B(flame, 0.34, 0.42, 0.3, cx, f.y + 1.4, 0.4, E(0, 0.7, 0));
      } else if (f.kind === 'rubybanner') {
        const cx = f.x + 0.5, drop = f.drop || 4, ruby = plain(0x9c1a36, { side: THREE.DoubleSide, emissive: 0x2a0610, emissiveIntensity: 0.5 });
        B(gold, 1.5, 0.1, 0.12, cx, f.y + 0.95, -1.3); B(ruby, 1.2, drop, 0.04, cx, f.y + 0.9 - drop / 2, -1.28); B(gold, 1.2, 0.12, 0.05, cx, f.y + 0.9 - drop, -1.26); B(gold, 0.18, drop * 0.55, 0.05, cx, f.y + 0.9 - drop * 0.45, -1.25); B(flame, 0.5, 0.5, 0.05, cx, f.y + 0.9 - drop * 0.3, -1.24, E(0, 0, Math.PI / 4));
      } else if (f.kind === 'moonslit') {
        const cx = f.x + 0.5, tall = f.tall || 4, moon = lit(0xa8c4ff, 1.5); B(lead, 1.1, tall + 0.3, 0.14, cx, f.y + tall / 2, -1.3); B(moon, 0.6, tall, 0.14, cx, f.y + tall / 2, -1.27); B(lead, 0.6, 0.08, 0.16, cx, f.y + tall * 0.55, -1.26);
      }
    }
    if (A.draw) A.draw(feats, { THREE, tools, dice, grounds, ceilings, plain, lit, B, seg, cyl });         // a dungeon's own kinds of scenery (see d15.js)
    if (flies.length) {                                                            // fireflies: one soft point each, drifting and flickering
      const N = flies.length, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), seed = new Float32Array(N * 3), tints = [new THREE.Color(0xd8ff7a), new THREE.Color(0x9affc8), new THREE.Color(0xfff0a0)];
      flies.forEach((p, i) => { pos.set(p, i * 3); const c = tints[Math.floor(prng() * 3)]; col.set([c.r, c.g, c.b], i * 3); seed.set([prng(), 0.5 + prng(), 0.12 + prng() * 0.08], i * 3); });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
      const mat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uScale: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'attribute vec3 seed; attribute vec3 color; uniform float uTime, uScale; varying vec3 vC; varying float vA; void main() { vec3 p = position; p.x += sin(uTime * seed.y * 0.4 + seed.x * 6.28) * 0.5; p.y += sin(uTime * seed.y * 0.3 + seed.x * 17.0) * 0.35; p.z += cos(uTime * seed.y * 0.33 + seed.x * 3.0) * 0.3; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = seed.z * uScale / -mv.z; vA = 0.1 + 0.9 * pow(max(0.0, sin(uTime * seed.y * 1.1 + seed.x * 40.0)), 2.0); vC = color; }',
        fragmentShader: 'varying vec3 vC; varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * 1.8, pow(max(0.0, 1.0 - d), 2.0) * vA); }',
      });
      const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5;
      pts.onBeforeRender = (renderer, scene, camera) => { mat.uniforms.uTime.value = performance.now() / 1000; if (camera.fov) mat.uniforms.uScale.value = renderer.getSize(new THREE.Vector2()).y * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360)); };
      group.add(pts);
    }
  };
  draw.taken = base.taken;
  return draw;
}
