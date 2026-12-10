// What area four puts on its land. Area four is outdoors: there is a sky behind everything, far lines of trees,
// and the ground is dressed with grass, trees, flowers and fallen trunks. It draws what the rooms in pieces4.js name
// in `floor.feats`, and keeps the furnishings of src/hillprops.js (traps, pits). src/world.js calls plan4 when the theme has `area4`.
//
// A theme's `area4` says how its land looks: { sky: [top, middle, horizon], haze: [far, ..., near], leaves: [...], bark, blossom: [...] }.
// Every dungeon of area four gets the sky, the far land and the grass; the kinds of scenery drawn below are the Tangled Wood's.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { planHills } from '../hillprops.js';
import { PX } from '../assets.js';
import { rngOf, canvasOf, textureOf } from '../area3/paint3.js';
import { DESERT4 } from './desert4.js';
import { CLOUD4 } from './cloud4.js';
import { SPACE4 } from './space4.js';
// A dungeon whose theme names a `biome` dresses its own land (the sky, the lanterns and the helpers below are shared);
// with none, the land is the Tangled Wood's.
const BIOMES = { desert: DESERT4, cloud: CLOUD4, space: SPACE4 };
const px = (n) => n / PX, E = (x, y, z) => new THREE.Euler(x, y, z), hexOf = (c) => '#' + new THREE.Color(c).getHexString();

export function plan4(args) {
  const { T, level, G, W, H, grounds, addLight, halos, busy, cellKey, upFrom } = args, A = T.area4 || {}, feats = level.feats || [];
  const base = planHills(args);
  // the top of the land in each column: the lowest block with nothing but open sky above it
  const surf = []; for (let x = 0; x < W; x++) { let y = H; while (!level.sunless && y > 0 && G.get(x, y - 1) !== '#') y--; surf.push(y); }
  const anyOpen = surf.some((v) => v < H);                    // false on a floor that lies wholly deep underground: no sky is drawn there
  const surfAt = (x) => surf[Math.max(0, Math.min(W - 1, Math.round(x)))];
  const inGulf = (x) => feats.some((f) => f.kind === 'gulf' && x >= f.x - 1 && x <= f.x1 + 1) || (level.traps || []).some((t) => t.roof === undefined && x >= t.x0 - 1 && x <= t.x1 + 1);
  const sunC = new THREE.Color(A.sun || 0xfff0c0), biome = BIOMES[A.biome], GLOW = A.glowSet || ['teal', 'mint', 'cyan', 'violet', 'lime'];

  // light first: it has to be known before the land is lit
  for (const f of feats) {
    if (f.kind === 'fountain') { const cx = (f.x + f.x1 + 1) / 2; addLight('cyan', cx, f.y + 1.6, 0.4, 6, 8); halos.push({ color: 'cyan', x: cx, y: f.y + 1.2, z: 0.2, size: 3 }); }
    else if (f.kind === 'gulf') { addLight(new THREE.Color(A.gulf || 0x6ad0c0), (f.x + f.x1) / 2, f.y + 3, 0.6, 14, 18); addLight(new THREE.Color(A.gulf || 0x6ad0c0), (f.x + f.x1) / 2, f.y + f.depth * 0.55, 1.2, 10, 16); }
    else if (f.kind === 'hollow') { const cx = (f.x + f.x1 + 1) / 2; for (const [dx, c] of [[-2.5, 'lime'], [2.5, 'teal']]) { addLight(c, cx + dx, f.y + 1.2, -0.6, 5, 7); halos.push({ color: c, x: cx + dx, y: f.y + 0.8, z: -0.8, size: 2.2 }); } }
    else if (f.kind === 'glade') { if (f.y >= surfAt(f.x)) addLight(sunC, (f.x + f.x1) / 2, f.y + 7, 2.5, 16, 15); else for (let x = f.x + 3; x < f.x1; x += 7) addLight('mint', x, f.y + 6, 1.5, 7, 11); }
    else if (f.kind === 'underwood') for (let x = f.x + 3; x < f.x1 - 1; x += 6) { const c = GLOW[Math.floor(x / 6) % GLOW.length]; addLight(c, x + 0.5, f.y + 3 + (x % 4), -0.8, 5, 9); }
    else if (f.kind === 'graveyard') for (let x = f.x + 3; x < f.x1 - 1; x += 6) addLight(x % 12 < 6 ? 'ice' : 'sky', x + 0.5, f.y + 3.5, 0.6, 6.5, 9);
    else if (f.kind === 'grave' && f.candle) { addLight('gold', f.x + 0.9, f.y + 0.5, -0.6, 1.8, 3.2); halos.push({ color: 'gold', x: f.x + 0.9, y: f.y + 0.4, z: -0.6, size: 1.1 }); }
    else if (f.kind === 'crypt') { addLight('sky', f.x + 3, f.y + 1.6, 0, 6, 7); halos.push({ color: 'sky', x: f.x + 3, y: f.y + 1.5, z: -0.4, size: 2.6 }); }
    else if (f.kind === 'lamp') { const c = f.cold ? 'ice' : f.lantern ? 'gold' : 'lemon', y = f.y + 1 - f.hang - 0.25; addLight(c, f.x + 0.5, y, 0.1, f.lantern ? 8 : 6, f.lantern ? 7 : 8); if (f.lantern) addLight(f.cold ? 'sky' : 'amber', f.x + 0.5, y - 0.6, 0.9, 3, 4.5); halos.push({ color: c, x: f.x + 0.5, y, z: 0.1, size: f.lantern ? 3.4 : 2.4 }); }
    else if (f.kind === 'tunnel') for (let x = f.x + 4; x < f.x1 - 2; x += 7) { const c = GLOW[Math.floor(x / 7) % GLOW.length]; addLight(c, x + 0.5, f.y + 0.7, -0.9, 2.6, 4.5); halos.push({ color: c, x: x + 0.5, y: f.y + 0.5, z: -1, size: 1.8 }); }
    else if (f.kind === 'stone') addLight(GLOW[1], f.x + 0.5, f.y + 1.2, -0.3, 2.4, 4.5);
  }
  if (biome && biome.lights) biome.lights({ THREE, A, level, feats, addLight, halos, surfAt, GLOW });

  // lantern posts: where a room asks for one, and along any covered path that has no lantern near (so no way underground is wholly dark)
  const posts = feats.filter((f) => f.kind === 'lamppost').map((f) => [f.x, f.y]), lit = [...posts, ...feats.filter((f) => f.kind === 'lamp').map((f) => [f.x, f.y - 3])];
  for (const [x, y] of (A.floating ? [] : grounds).filter(([x, y]) => y < surf[x] && !busy.has(cellKey(x, y)) && upFrom(x, y) >= 4 && G.get(x, y) === '.' && G.get(x - 1, y) === '.' && G.get(x + 1, y) === '.').sort((p, q) => p[1] - q[1] || p[0] - q[0]))
    if (!lit.some(([lx, ly]) => Math.abs(lx - x) < 9 && Math.abs(ly - y) < 7)) { posts.push([x, y]); lit.push([x, y]); }
  for (const [x, y] of posts) { addLight('gold', x + 0.5, y + 2.3, 0.2, 7.5, 7.5); addLight('amber', x + 0.5, y + 1.4, 0.9, 2.6, 4); halos.push({ color: 'gold', x: x + 0.5, y: y + 2.3, z: 0, size: 3.2 }); }

  const draw = (tools) => {
    base(tools);
    const { add, propRock, capMats, gemMats, group, takesBakedLight } = tools;
    const r = rngOf(W * 7919 + H * 104729 + feats.length * 31), R = (a, b) => a + r() * (b - a), pickOf = (list) => list[Math.floor(r() * list.length)];
    const plain = (color, extra = {}) => takesBakedLight(new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...extra }), true);
    const soft = (c, k = 0.22) => plain(c, { emissive: c, emissiveIntensity: k, flatShading: true });       // leaves: never quite black in the shade
    const B = (mat, w, h, d, x, y, z, rot) => add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rot);
    const cyl = (mat, r0, r1, h, x, y, z, n = 8, rot) => add(mat, new THREE.CylinderGeometry(r1, r0, h, n).translate(0, h / 2, 0), x, y, z, rot);
    const blob = (mat, rx, ry, rz, x, y, z, fine = 1) => add(mat, new THREE.IcosahedronGeometry(1, fine).scale(rx, ry, rz).rotateY(r() * 6.28), x, y, z);
    const along = (mat, x0, y0, x1, y1, z, r0, r1 = r0, n = 8) => add(mat, new THREE.CylinderGeometry(r1, r0, Math.hypot(x1 - x0, y1 - y0), n), (x0 + x1) / 2, (y0 + y1) / 2, z, E(0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2));
    const LEAFU = (A.underLeaves || [0x0f3a3a, 0x146a5a, 0x1f9a7a, 0x38d0a0, 0x90ffd8]).map((c) => soft(c, 0.55)), grassU = [0x1a5a4a, 0x248a6a, 0x3ab890].map((c) => soft(c, 0.45)), barkGhost = plain(0x8a8a90), graveM = plain(0xa0a0ae), graveDark = plain(0x60606e);
    const coldFlame = takesBakedLight(new THREE.MeshStandardMaterial({ color: 0x20406a, emissive: 0xa0d8ff, emissiveIntensity: 2.2, roughness: 0.3 }), true);
    const LEAF = (A.leaves || [0x1f5a34, 0x2f7a3a, 0x4a9a44, 0x78c058, 0xa8dc70]).map((c) => soft(c)), GOLDLEAF = (A.turning || [0xe0a040, 0xd8703a]).map((c) => soft(c, 0.3));
    const bark = plain(A.bark || 0x6a4a30), barkDark = plain(0x46301f), barkPale = plain(0xd4ccbc), heart = plain(0xc8a070), mossM = soft(0x5a9a3a, 0.3), mossPale = soft(0x9ad060, 0.3);
    const grassM = [0x3f8a3a, 0x5aa844, 0x86cc58].map((c) => soft(c, 0.3)), fern = soft(0x2f7a4a, 0.25);
    const blossom = (A.blossom || [0xfff4f8, 0xffb0d0, 0xffe070, 0xb8a0ff]).map((c) => plain(c, { emissive: c, emissiveIntensity: 0.75 }));
    const iron = plain(0x3a3640, { roughness: 0.6, metalness: 0.4 }), timber = plain(0x7a5a3a), flame = takesBakedLight(new THREE.MeshStandardMaterial({ color: 0x6a4a10, emissive: 0xffc860, emissiveIntensity: 2.2, roughness: 0.3 }), true);
    const roofOver = (x, y) => { const cx = Math.floor(x); let n = Math.floor(y); while (n < H - 1 && G.get(cx, n) !== '#') n++; return n; }, groundUnder = (x, y) => { const cx = Math.floor(x); let n = Math.floor(y) + 2; while (n > 0 && G.get(cx, n - 1) !== '#') n--; return n; };
    const water = takesBakedLight(new THREE.MeshStandardMaterial({ color: 0x8ad8ff, emissive: 0x8ad8ff, emissiveIntensity: 0.6, transparent: true, opacity: 0.65, roughness: 0.15 }), true);

    // ───────── things that stand far behind: they take no light and throw no shadow ─────────
    const farBatches = new Map(), far = (mat, geo, x, y, z) => { if (!farBatches.has(mat)) farBatches.set(mat, []); farBatches.get(mat).push(geo.translate(x, y, z)); };
    const unlit = (c) => new THREE.MeshBasicMaterial({ color: c });
    if (anyOpen) {                                           // the sky: one tall picture, and the sun low in it
      const sky = (level.storm && A.stormSky) || A.sky || [0x3a8ad8, 0x8accf0, 0xe8f6d8], c = canvasOf(4, 256), g = c.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, hexOf(sky[0])); grad.addColorStop(0.5, hexOf(sky[1])); grad.addColorStop(0.82, hexOf(sky[2])); grad.addColorStop(1, hexOf(sky[2]));
      g.fillStyle = grad; g.fillRect(0, 0, 4, 256);
      const mat = new THREE.MeshBasicMaterial({ map: textureOf(c) }), dispose = mat.dispose.bind(mat); mat.dispose = () => { mat.map.dispose(); dispose(); };
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W + 400, H + 220), mat); m.position.set(W / 2, H / 2 + 10, -70); group.add(m);
      const sc = canvasOf(128, 128), sg = sc.getContext('2d'), glow = sg.createRadialGradient(64, 64, 2, 64, 64, 64);
      glow.addColorStop(0, 'rgba(255,252,230,1)'); glow.addColorStop(0.12, 'rgba(255,244,200,0.9)'); glow.addColorStop(0.4, 'rgba(255,236,170,0.25)'); glow.addColorStop(1, 'rgba(255,236,170,0)');
      sg.fillStyle = glow; sg.fillRect(0, 0, 128, 128);
      const smat = new THREE.MeshBasicMaterial({ map: textureOf(sc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), sd = smat.dispose.bind(smat); smat.dispose = () => { smat.map.dispose(); sd(); };
      for (let x = 30; x < W + 40 && !level.storm; x += 150) { const s = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), smat); s.position.set(x, surfAt(Math.min(W - 1, x)) + 26, -68); group.add(s); }
      // clouds: soft white bars high up
      const cl = unlit(0xffffff); cl.transparent = true; cl.opacity = 0.55; cl.depthWrite = false;
      for (let k = 0; k < W / 9 * (A.clouds ?? 1); k++) { const x = R(-40, W + 40), y = surfAt(Math.max(0, Math.min(W - 1, x))) + R(20, 60), w = R(10, 26); for (let j = 0; j < 4; j++) far(cl, new THREE.IcosahedronGeometry(1, 1).scale(w * R(0.25, 0.5), R(1.2, 2.6), 1), x + R(-w, w) * 0.4, y + R(-1, 1), -62 + j * 0.2); }
    }
    if (anyOpen && A.far !== 'none') {                       // far lines of land, paler the farther off, each with trees along its top
      const haze = A.haze || [0xb4d8c4, 0x86bc9c, 0x5a9a78, 0x35704e], wide = [0, 0, 0, 0];
      const smooth = (span, lift) => { const out = []; for (let x = -60; x <= W + 60; x += 2) { let s = 0, n = 0, top = 0; for (let k = -span; k <= span; k += 2) { const v = surfAt(x + k); s += v; n++; top = Math.max(top, v); } out.push([x, (s / n) * 0.6 + top * 0.4 + lift]); } return out; };
      haze.forEach((c, k) => {
        const z = [-44, -30, -18, -8.5][k], lift = [16, 9, 4, 0.5][k], line = smooth([40, 28, 18, 10][k], lift), mat = unlit(c), dark = unlit(new THREE.Color(c).multiplyScalar(0.72)), ph = r() * 9;
        const tops = line.map(([x, y]) => y + Math.sin(x * 0.05 + ph) * (4 - k) + Math.sin(x * 0.17 + ph * 2) * 1.2), pos = [];
        for (let i = 0; i + 1 < line.length; i++) { const x0 = line[i][0], x1 = line[i + 1][0]; pos.push(x0, -40, 0, x1, -40, 0, x1, tops[i + 1], 0, x0, -40, 0, x1, tops[i + 1], 0, x0, tops[i], 0); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
        far(mat, geo, 0, 0, z);
        const step = [5, 3.4, 2.4, 1.7][k], size = [1.5, 1.25, 1.1, 1][k];
        if (A.far === 'mesa') { for (let x = -56; x < W + 56; x += step * R(3, 9)) {       // table rocks and spires along the line, no trees
          const i = Math.max(0, Math.min(line.length - 2, Math.floor((x + 60) / 2))), y = tops[i] - 1, h = R(6, 20) * size, w = r() < 0.3 ? R(1.5, 3) * size : R(6, 18) * size, m = r() < 0.5 ? dark : mat, zz = z + R(0.1, 1.2);
          far(m, new THREE.BoxGeometry(w, h, 0.1), x, y + h / 2, zz); far(m, new THREE.BoxGeometry(w * 1.25, h * 0.5, 0.1), x, y + h * 0.25, zz); far(m, new THREE.BoxGeometry(w * 1.6, h * 0.22, 0.1), x, y + h * 0.11, zz); if (w > 6 * size && r() < 0.5) far(m, new THREE.BoxGeometry(w * 0.3, h * 0.22, 0.1), x + R(-0.3, 0.3) * w, y + h * 1.1, zz);
        } return; }
        for (let x = -56; x < W + 56; x += step * R(0.6, 1.4)) {
          const i = Math.max(0, Math.min(line.length - 2, Math.floor((x + 60) / 2))), y = tops[i] - 0.6, h = R(7, 13) * size, w = R(2.2, 3.6) * size, m = r() < 0.3 ? dark : mat, zz = z + R(0.1, 1.2);
          far(dark, new THREE.BoxGeometry(w * 0.16, h * 0.6, 0.1), x, y + h * 0.3, zz);
          if (r() < 0.4) for (let t = 0; t < 3; t++) far(m, new THREE.CylinderGeometry(0, w * (0.95 - t * 0.22), h * 0.42, 5), x, y + h * (0.48 + t * 0.2), zz);      // a fir
          else for (let t = 0; t < 3; t++) far(m, new THREE.IcosahedronGeometry(1, 1).scale(w * R(0.6, 0.9), w * R(0.55, 0.8), 0.6), x + R(-0.5, 0.5) * w * 0.6, y + h * R(0.6, 0.95), zz);
        }
      });
    }
    for (const [mat, list] of farBatches) { const m = new THREE.Mesh(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), mat); m.matrixAutoUpdate = false; group.add(m); }

    // ───────── trees ─────────
    const roots = (x, y, z, rad, n) => { for (let k = 0; k < n; k++) { const a = (k / n) * 6.28 + r(), len = rad * R(1.6, 2.6); along(bark, x + Math.cos(a) * rad * 0.5, y + rad * 0.9, x + Math.cos(a) * len, y - 0.05, z + Math.sin(a) * rad * 0.8, rad * 0.34, rad * 0.14, 5); } };
    const crown = (x, y, z, w, h, n, flat = false, LF = LEAF) => {
      for (let k = 0; k < n; k++) {
        const a = r() * 6.28, d = Math.sqrt(r()), up = r(), s = w * R(0.34, 0.56) * (1 - up * 0.3), m = up > 0.7 ? LF[3 + (r() < 0.4 ? 1 : 0)] : up > 0.35 ? LF[2] : LF[r() < 0.5 ? 1 : 0];
        blob(LF === LEAF && r() < (A.turn ?? 0.05) ? pickOf(GOLDLEAF) : m, s, s * R(0.6, 0.85), s * (flat ? 0.5 : 0.9), x + Math.cos(a) * d * w * 0.55, y + (up - 0.35) * h, z + Math.sin(a) * d * (flat ? 0.3 : 0.6));
      }
    };
    const tree = (x, y, z, s0, sort = 0) => {               // under a roof a tree is no taller than its cave, has pale bark and leaves that glow; sort 3 is dead and bare
      const under = y < surfAt(Math.floor(x)), s = under ? Math.min(s0, (roofOver(x, y) - y - 0.6) / 9) : s0, LF = under ? LEAFU : LEAF; if (s < 0.45) return;
      const h = R(4.4, 6.6) * s, rad = 0.2 * s + 0.08, lean = R(-0.5, 0.5), m = sort === 3 ? barkGhost : sort === 1 ? barkPale : under ? (r() < 0.5 ? barkGhost : barkDark) : r() < 0.4 ? barkDark : bark;
      let cx = x, cy = y;
      for (let k = 0; k < 4; k++) { const nx = cx + lean * (k + 1) * 0.12, ny = cy + h / 4; along(m, cx, cy - 0.05, nx, ny + 0.05, z, rad * (1 - k * 0.16), rad * (1 - (k + 1) * 0.16), 7); cx = nx; cy = ny; }
      roots(x, y, z, rad * 1.5, 4);
      if (sort === 1) for (let k = 0; k < 5; k++) B(barkDark, rad * 1.4, px(1), rad * 1.4, lerp(x, cx, k / 5), y + h * (0.12 + k * 0.17), z + 0.02);      // a birch: dark rings on pale bark
      if (sort === 2) { for (let t = 0; t < 5; t++) add(LF[t > 3 ? 3 : t > 1 ? 2 : 1], new THREE.CylinderGeometry(0, (1.9 - t * 0.3) * s, 2.0 * s, 7).translate(0, s, 0), cx - lean * 0.1 * (4 - t), y + h * 0.42 + t * 1.05 * s, z); return; }      // a fir
      for (let k = 0; k < 3; k++) { const a = R(-1, 1), by = y + h * R(0.55, 0.85); along(m, lerp(x, cx, 0.7), by, cx + a * 1.4 * s, by + R(0.6, 1.3) * s, z, rad * 0.4, rad * 0.2, 5); }
      if (sort === 3) { for (let k = 0; k < 6; k++) { const a = R(-1.2, 1.2), by = y + h * R(0.45, 1), len = R(0.8, 1.8) * s; along(m, lerp(x, cx, 0.8), by, cx + a * len, by + len * R(0.3, 0.9), z, rad * 0.3, rad * 0.08, 5); } return; }
      crown(cx, cy + 0.6 * s, z, 3.4 * s, 2.6 * s, Math.round(9 * s), false, LF);
    };
    const lerp = (a, b, t) => a + (b - a) * t;
    const inYard = (x) => feats.some((f) => f.kind === 'graveyard' && x >= f.x && x <= f.x1);
    const tuft = (x, y, z, s = 1, set = grassM) => { const m = pickOf(set); for (let k = 0; k < 3; k++) B(m, px(1.4), R(0.18, 0.42) * s, px(1.4), x + (k - 1) * 0.09, y + 0.12 * s, z, E(R(-0.25, 0.25), 0, (k - 1) * 0.35 + R(-0.15, 0.15))); };
    const flower = (x, y, z) => { const hgt = R(0.22, 0.5); B(grassM[0], px(0.8), hgt, px(0.8), x, y + hgt / 2, z); B(pickOf(blossom), px(2.6), px(2.2), px(2.6), x, y + hgt + px(1), z); };
    const bush = (x, y, z, s) => { for (let k = 0; k < 4; k++) blob(LEAF[1 + Math.floor(r() * 3)], s * R(0.35, 0.55), s * R(0.3, 0.45), s * 0.45, x + R(-0.5, 0.5) * s, y + s * R(0.2, 0.5), z, 0); if (r() < 0.5) for (let k = 0; k < 3; k++) B(pickOf(blossom), px(2), px(2), px(2), x + R(-0.5, 0.5) * s, y + s * R(0.4, 0.8), z + s * 0.4); };
    const shroom = (x, y, z, c, s = 1) => { const hgt = R(0.2, 0.5) * s; B(barkPale, px(1.6) * s, hgt, px(1.6) * s, x, y + hgt / 2, z); add(capMats[c], new THREE.CylinderGeometry(px(1.5) * s, px(4.5) * s, px(3) * s, 7), x, y + hgt + px(1.2) * s, z); };
    const fernAt = (x, y, z) => { for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.5; B(fern, px(2.2), R(0.5, 0.8), px(1), x + Math.sin(a) * 0.22, y + 0.28, z, E(0.2, 0, -a * 0.9)); } };

    const lanternAt = (x, y, z, cold) => {                    // an iron cage with a flame in it; y is its top
      B(iron, 0.36, px(1), 0.36, x, y, z); B(iron, 0.3, px(1), 0.3, x, y - 0.44, z); add(iron, new THREE.CylinderGeometry(0.03, 0.2, 0.12, 4), x, y + 0.07, z);
      for (const [dx, dz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) B(iron, px(0.8), 0.42, px(0.8), x + dx, y - 0.22, z + dz);
      B(cold ? coldFlame : flame, 0.2, 0.3, 0.2, x, y - 0.22, z); B(cold ? gemMats.ice : gemMats.gold, 0.1, 0.16, 0.1, x, y - 0.14, z);
    };
    for (const [x, y] of posts) {                             // a post of timber with a lantern on its arm
      const z = -0.85; B(timber, 0.2, 2.9, 0.2, x + 0.85, y + 1.45, z); B(timber, 0.34, 0.14, 0.34, x + 0.85, y + 0.07, z); along(timber, x + 0.85, y + 2.75, x + 0.42, y + 2.85, z + 0.4, 0.07, 0.06, 5); along(timber, x + 0.85, y + 2.2, x + 0.6, y + 2.8, z + 0.2, 0.05, 0.05, 5);
      B(iron, px(0.8), 0.3, px(0.8), x + 0.5, y + 2.7, 0); lanternAt(x + 0.5, y + 2.55, 0, false);
    }
    const hang = (f) => {                                    // a lamp from the roof: a plain glow on a thread, or a lantern on a chain from a root
      if (!f.lantern) { const y = f.y + 1 - f.hang; B(barkDark, px(1), f.hang, px(1), f.x + 0.5, f.y + 1 - f.hang / 2, -0.3); B(gemMats.lemon, 0.26, 0.3, 0.26, f.x + 0.5, y - 0.15, -0.3); return; }
      const x = f.x + 0.5, y = f.y + 1 - f.hang, z = 0.1;
      along(barkDark, x - 0.5, f.y + 1.05, x + 0.4, f.y + 0.9, z, 0.12, 0.07, 5);
      for (let k = 0; k < f.hang / 0.16; k++) B(iron, px(k % 2 ? 1.6 : 0.8), px(1.6), px(k % 2 ? 0.8 : 1.6), x, f.y + 0.9 - k * 0.16, z);
      lanternAt(x, y, z, f.cold);
    };
    if (biome) {                                             // another land than the wood: it dresses itself with these tools
      biome.dress({ THREE, A, T, level, G, W, H, feats, grounds, surf, surfAt, anyOpen, inGulf, roofOver, groundUnder, r, R, pickOf, E, px, lerp, add, B, cyl, blob, along, plain, soft, unlit, group, gemMats, capMats, propRock, takesBakedLight, iron, timber, flame, water, LEAFU, lanternAt, hang, canvasOf, textureOf, GLOW, onFrame: tools.onFrame, bobs: tools.bobs || [], who: tools.who || { x: -99, y: -99 } });
      return;
    }

    // ───────── the ground everywhere: grass along both edges, flowers, ferns, bushes, and a second row of trees behind the path ─────────
    const open = (x, y) => y >= surf[x];
    for (const [x, y] of grounds) {
      if (open(x, y)) {
        for (let k = 0; k < 3; k++) tuft(x + r(), y, 1.38 + R(-0.08, 0.06), R(0.7, 1.2));
        for (let k = 0; k < 2; k++) tuft(x + r(), y, R(-1.35, -0.75));
        if (r() < 0.5) flower(x + r(), y, r() < 0.5 ? R(1.05, 1.35) : R(-1.3, -0.8));
        if (r() < 0.12) fernAt(x + 0.5, y, r() < 0.4 ? 1.2 : -1.15);
        if (r() < 0.07 && !inGulf(x)) bush(x + 0.5, y, -1.15, R(0.8, 1.3));
        if (r() < 0.04) shroom(x + r(), y, 1.15, pickOf(['pink', 'amber', 'lemon']), R(0.7, 1.1));
        B(mossM, 1.02, px(1.5), px(3), x + 0.5, y - px(0.4), 1.5);                      // a lip of turf over the cut face of the ground
      } else if (roofOver(x, y) - y >= 7) {                  // a forest under the earth: dark grass, flowers and caps that glow, now and then a tree
        for (let k = 0; k < 2; k++) tuft(x + r(), y, 1.38 + R(-0.08, 0.06), R(0.7, 1.1), grassU); tuft(x + r(), y, R(-1.35, -0.75), 1, grassU);
        if (r() < 0.35) flower(x + r(), y, r() < 0.5 ? R(1.05, 1.35) : R(-1.3, -0.8));
        if (r() < 0.2) shroom(x + r(), y, R(-1.2, -0.6), pickOf(['lime', 'teal', 'mint', 'violet']), R(0.8, 1.8));
        if (r() < 0.12) fernAt(x + 0.5, y, -1.15);
        if (r() < 0.09 && !inYard(x)) tree(x + 0.5, y, R(-1.3, -1.0), R(1.1, 1.9), r() < 0.2 ? 3 : 0);
        B(grassU[1], 1.02, px(1.5), px(3), x + 0.5, y - px(0.4), 1.5);
      } else {
        if (r() < 0.35) shroom(x + r(), y, R(-1.2, -0.6), pickOf(['lime', 'teal', 'mint']), R(0.8, 1.6));
        if (r() < 0.3) fernAt(x + 0.5, y, -1.1);
      }
    }
    for (let x = 2; x < W - 2; x += R(2.2, 4.4)) {            // the second row: taller, darker, close behind
      const cx = Math.floor(x), y = surf[cx]; if (inGulf(cx) || y <= 1 || y >= H || G.get(cx, y - 1) !== '#') continue;
      tree(cx + 0.5, y, R(-2.3, -1.75), R(1.25, 1.9), r() < 0.3 ? 2 : r() < 0.25 ? 1 : 0);
    }

    // ───────── what the rooms name ─────────
    const logOf = (x0, y0, x1, y1, rad) => {                 // a fallen trunk to walk on: (x, y) is where feet go
      const ang = Math.atan2(y1 - y0, x1 - x0), nx = Math.sin(ang), ny = -Math.cos(ang), cx0 = x0 + nx * rad, cy0 = y0 + ny * rad, cx1 = x1 + nx * rad, cy1 = y1 + ny * rad, len = Math.hypot(x1 - x0, y1 - y0);
      along(bark, cx0, cy0, cx1, cy1, 0, rad, rad * 0.86, 10);
      for (const [ex, ey, rr] of [[cx0, cy0, rad], [cx1, cy1, rad * 0.86]]) for (const [m, k, t] of [[barkDark, 1.03, 0.1], [heart, 0.8, 0.14]]) add(m, new THREE.CylinderGeometry(rr * k, rr * k, t, 10), ex, ey, 0, E(0, 0, ang - Math.PI / 2));
      for (let d = 0.8; d < len - 0.6; d += R(0.9, 2.2)) {
        const x = x0 + Math.cos(ang) * d, y = y0 + Math.sin(ang) * d, what = r();
        if (what < 0.5) blob(r() < 0.5 ? mossM : mossPale, R(0.35, 0.7), 0.09, R(0.3, 0.5), x, y - 0.03, R(-0.3, 0.3), 0);
        else if (what < 0.7) for (let k = 0; k < 3; k++) add(capMats[pickOf(['amber', 'pink', 'lemon'])], new THREE.CylinderGeometry(0.2, 0.2, px(1.4), 7), x + k * 0.1, y - rad * (0.5 + k * 0.28), rad * 0.92);      // shelf fungus on its side
        else if (what < 0.85) along(bark, x, y - rad * 0.6, x + R(-0.5, 0.5), y + R(0.4, 1.1), -rad * 0.7, rad * 0.22, rad * 0.1, 5);                                           // the stub of a bough
        else for (let k = 0; k < 3; k++) B(mossM, px(1), R(0.5, 1.4), px(1), x + k * 0.14, y - rad * 2 - 0.3, R(-0.3, 0.3));                                                   // moss hanging under it
      }
    };
    const trunk = (x, y, top, rad, z) => {                   // a great tree to climb or to stand under
      cyl(bark, rad, rad * 0.72, top - y + 0.4, x, y - 0.2, z, 12);
      for (let k = 0; k < rad * 9; k++) { const a = r() * 6.28; B(barkDark, px(1.6), R(1.2, 3.4), px(1.6), x + Math.cos(a) * rad * 0.93, R(y + 1, top - 1), z + Math.sin(a) * rad * 0.93); }
      roots(x, y, z, rad * 1.1, 7);
      for (let k = 0; k < 3; k++) blob(mossM, rad * 0.5, rad * 0.3, 0.12, x + R(-0.4, 0.4) * rad, R(y + 0.6, y + 3), z + rad * 0.96, 0);
    };
    const grave = (f) => {
      const x = f.x + 0.5 + R(-0.2, 0.2), y = f.y, z = R(-1.2, -0.5), lean = R(-0.14, 0.14), k = R(1.5, 2.3), rot = E(R(-0.08, 0.05), R(-0.3, 0.3), lean);
      if (f.sort === 0) { add(graveM, new THREE.BoxGeometry(0.62 * k, 0.8 * k, 0.16), x, y + 0.38 * k, z, rot); add(graveM, new THREE.CylinderGeometry(0.31 * k, 0.31 * k, 0.16, 10).rotateX(Math.PI / 2), x - lean * 0.5, y + 0.78 * k, z, rot); B(graveDark, 0.3 * k, px(1), px(0.6), x, y + 0.55 * k, z + 0.09); B(graveDark, 0.22 * k, px(1), px(0.6), x, y + 0.42 * k, z + 0.09); }
      else if (f.sort === 1) { add(graveM, new THREE.BoxGeometry(0.17, 1.15 * k, 0.15), x, y + 0.55 * k, z, rot); add(graveM, new THREE.BoxGeometry(0.62 * k, 0.17, 0.15), x - lean * 0.6, y + 0.8 * k, z, rot); B(graveDark, 0.4, 0.12, 0.3, x, y + 0.05, z); }
      else if (f.sort === 2) { add(graveM, new THREE.CylinderGeometry(0.07, 0.24, 1.6 * k, 4).rotateY(Math.PI / 4), x, y + 0.8 * k + 0.2, z, E(0, 0, lean * 0.5)); B(graveDark, 0.6, 0.24, 0.5, x, y + 0.12, z); }
      else if (f.sort === 3) { B(graveM, 0.8, 0.16, 1.2, x, y + 0.07, -0.85, E(0, R(-0.1, 0.1), 0)); add(graveDark, new THREE.BoxGeometry(0.5, 0.5, 0.14), x, y + 0.25, -1.4, rot); }
      else { add(graveM, new THREE.BoxGeometry(0.58, 0.42, 0.16), x, y + 0.18, z, E(0, 0, lean * 2.5)); for (let j = 0; j < 3; j++) add(graveDark, new THREE.BoxGeometry(R(0.12, 0.26), R(0.1, 0.2), R(0.12, 0.2)), x + R(-0.5, 0.5), y + 0.07, z + R(-0.1, 0.3), E(R(0, 1), R(0, 1), R(0, 1))); }
      if (r() < 0.45) blob(mossM, R(0.2, 0.34), 0.07, 0.14, x, y + (f.sort === 3 ? 0.17 : 0.2), f.sort === 3 ? -0.85 : z + 0.06, 0);
      if (f.candle) { B(barkPale, px(1.2), 0.2, px(1.2), f.x + 0.9, y + 0.1, -0.6); B(flame, px(1), px(1.6), px(1), f.x + 0.9, y + 0.25, -0.6); }
    };
    for (const f of feats) {
      if (f.kind === 'tree') tree(f.x + 0.5, f.y, R(-1.25, -0.85), f.size, f.sort);
      else if (f.kind === 'log') logOf(f.x - 0.4, f.y, f.x1 + 1.4, f.y, 0.62);
      else if (f.kind === 'bridge') logOf(f.x - 0.5, f.hs[0], f.x + f.hs.length + 0.5, f.hs[f.hs.length - 1], 0.5);
      else if (f.kind === 'branch') { along(bark, f.x - 0.6, f.y - 0.34, f.x1 + 1.3, f.y - 0.3, 0, 0.34, 0.24, 8); for (let x = f.x; x <= f.x1; x += R(0.8, 1.6)) { along(barkDark, x, f.y - 0.4, x + R(-0.5, 0.5), f.y - R(0.9, 1.5), R(-0.4, 0.4), 0.09, 0.04, 5); if (r() < 0.6) blob(pickOf(LEAF), R(0.3, 0.6), R(0.25, 0.4), 0.4, x, f.y - R(1, 1.6), R(-0.9, -0.3), 0); } }
      else if (f.kind === 'trunk') trunk(f.x + 0.5, f.y, f.top + (f.under ? 0.6 : 2), 0.8, -0.95);
      else if (f.kind === 'grave') grave(f);
      else if (f.kind === 'crypt') {                         // a house of stone for the dead, with a cold light behind its door
        const x = f.x + 3, z = -0.95;
        B(graveM, 6.0, 4.2, 0.9, x, f.y + 2.1, z); B(graveDark, 6.6, 0.3, 1.1, x, f.y + 4.35, z); add(graveDark, new THREE.CylinderGeometry(0, 4.5, 2.0, 4).rotateY(Math.PI / 4).scale(1, 1, 0.3), x, f.y + 5.5, z); B(graveM, 0.16, 0.9, 0.14, x, f.y + 6.8, z); B(graveM, 0.6, 0.16, 0.14, x, f.y + 6.95, z);
        B(graveDark, 1.8, 3.0, 0.1, x, f.y + 1.5, z + 0.47); B(gemMats.sky, 0.14, 2.2, 0.05, x, f.y + 1.5, z + 0.53); B(graveDark, 3.2, 0.24, 0.6, x, f.y + 0.12, z + 0.7); B(graveDark, 2.4, 0.2, 0.5, x, f.y + 0.34, z + 0.6);
        for (const sx of [-2.5, -1.3, 1.3, 2.5]) cyl(graveM, 0.2, 0.18, 4.2, x + sx, f.y, z + 0.5, 8);
        for (let k = 0; k < 7; k++) blob(mossM, R(0.3, 0.7), 0.08, 0.2, x + R(-3, 3), f.y + 4.54, z + 0.2, 0);
        for (let k = 0; k < 5; k++) { const vx = x + R(-2.8, 2.8), len = R(0.8, 2.6); B(LEAFU[2], px(1.2), len, px(1), vx, f.y + 4.2 - len / 2, z + 0.47); }
      } else if (f.kind === 'gate') {                        // two stone posts and an arch of iron over the path
        const x = f.x + 0.5;
        for (const z of [-1.25, 1.25]) { B(graveM, 0.42, 3.0, 0.42, x, f.y + 1.5, z); B(graveDark, 0.56, 0.16, 0.56, x, f.y + 3.08, z); B(gemMats.ice, 0.14, 0.2, 0.14, x, f.y + 3.3, z); }
        B(iron, 0.1, 0.1, 2.3, x, f.y + 2.95, 0); for (let z = -0.9; z <= 0.9; z += 0.3) B(iron, px(0.8), 0.3 + 0.2 * Math.cos(z * 1.6), px(0.8), x, f.y + 3.15, z);
      } else if (f.kind === 'fence') {                       // iron railings along the back
        const z = -1.4, len = f.x1 - f.x + 1; for (const h of [0.3, 0.85]) B(iron, len, px(1), px(1), f.x + len / 2, f.y + h, z);
        for (let x = f.x + 0.1; x < f.x1 + 1; x += 0.34) { const lean = R(-0.03, 0.03); B(iron, px(0.9), 1.1, px(0.9), x, f.y + 0.55, z, E(0, 0, lean)); add(iron, new THREE.CylinderGeometry(0, 0.05, 0.14, 4), x, f.y + 1.17, z); }
      } else if (f.kind === 'graveyard') {
        const mx = (f.x + f.x1) / 2 + 0.5, my = f.y + 2, z = -1.0;      // on the rise: a tall stone cross on three steps
        B(graveDark, 2.6, 0.3, 1.0, mx, my + 0.15, z); B(graveDark, 1.9, 0.3, 0.8, mx, my + 0.45, z); B(graveM, 1.2, 0.5, 0.6, mx, my + 0.85, z);
        B(graveM, 0.36, 4.2, 0.3, mx, my + 3.2, z); B(graveM, 2.2, 0.36, 0.3, mx, my + 4.2, z); add(graveM, new THREE.TorusGeometry(0.72, 0.1, 6, 16), mx, my + 4.2, z); blob(mossM, 0.5, 0.1, 0.2, mx - 0.5, my + 4.42, z + 0.1, 0);
        for (let x = f.x + 1; x < f.x1; x += R(1.2, 2.2)) { const m = new THREE.MeshBasicMaterial({ color: 0x9ad8e8, transparent: true, opacity: R(0.05, 0.11), depthWrite: false }); const q = new THREE.Mesh(new THREE.PlaneGeometry(R(3, 6), R(0.5, 1.1)), m); q.position.set(x, groundUnder(x, f.y) + R(0.3, 0.9), R(0.6, 1.45)); group.add(q); }      // low mist over the graves
      }
      if (f.kind === 'graveyard') for (let k = 0; k < (f.x1 - f.x) / 5; k++) B(gemMats.ice, px(1.4), px(1.4), px(1.4), R(f.x + 2, f.x1 - 2), f.y + R(1.4, 4.5), R(-1.2, 1.2));       // pale lights adrift over the stones
      else if (f.kind === 'leaves') { const w = f.x1 - f.x + 1; for (let k = 0; k < w * 0.4; k++) crown(f.x + R(0, w), f.y + R(1.4, 4), R(-2.0, -1.0), R(3.5, 5), R(2.4, 3.2), 8); for (let k = 0; k < w * 0.25; k++) crown(f.x + R(0, w), f.y + R(3.4, 5), R(0.5, 1.2), R(2.5, 3.5), 1.6, 5, true); }
      else if (f.kind === 'vine') for (let y = f.y + 0.2; y < f.top + 0.6; y += R(0.3, 0.6)) B(pickOf(LEAF.slice(2)), px(3), px(2), px(1), f.x + 0.5 + (r() < 0.5 ? -0.34 : 0.34) + R(-0.06, 0.06), y, -0.5, E(0, 0, R(-0.8, 0.8)));
      else if (f.kind === 'stone') {
        const tall = f.tall, x = f.x + 0.5, z = -0.85, lean = R(-0.08, 0.08);
        add(propRock, new THREE.BoxGeometry(0.8, tall, 0.5), x, f.y + tall / 2 - 0.05, z, E(0, R(-0.3, 0.3), lean)); B(propRock, 0.6, 0.3, 0.42, x + lean * tall, f.y + tall + 0.08, z, E(0, 0, lean * 2));
        blob(mossM, 0.5, 0.14, 0.3, x + lean * tall, f.y + tall + 0.25, z, 0);
        for (let k = 0; k < 3; k++) B(gemMats.mint, px(1), px(3), px(0.6), x + (k - 1) * 0.16, f.y + tall * 0.6 + (k % 2) * 0.14, z + 0.27);
      } else if (f.kind === 'glade') {
        const w = f.x1 - f.x + 1;
        for (let k = 0; k < w * 2.2; k++) flower(f.x + R(0, w), f.y, r() < 0.5 ? R(0.9, 1.4) : R(-1.4, -0.7));
        const c = canvasOf(32, 128), g = c.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 128); grad.addColorStop(0, 'rgba(255,246,200,0.5)'); grad.addColorStop(1, 'rgba(255,246,200,0)'); g.fillStyle = grad; g.fillRect(0, 0, 32, 128);
        const side = g.createLinearGradient(0, 0, 32, 0); side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(0.5, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = side; g.fillRect(0, 0, 32, 128);
        const mat = new THREE.MeshBasicMaterial({ map: textureOf(c), color: f.y >= surfAt(f.x) ? 0xffffff : 0x90ffd8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), dm = mat.dispose.bind(mat); mat.dispose = () => { mat.map.dispose(); dm(); };
        for (let k = 0; k < Math.max(3, w / 5); k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(R(1.6, 3.2), 13), mat); m.position.set(f.x + R(1, w - 1), f.y + 6, R(-1.2, 1)); m.rotation.z = -0.32; m.renderOrder = 3; group.add(m); }
      } else if (f.kind === 'fountain') {                    // a spring: a ring of stones, and water welling up in it
        const cx = (f.x + f.x1 + 1) / 2;
        for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28; add(propRock, new THREE.BoxGeometry(R(0.36, 0.5), R(0.3, 0.5), R(0.36, 0.5)), cx + Math.cos(a) * 1.15, f.y + 0.16, Math.sin(a) * 0.85, E(0, a, R(-0.2, 0.2))); }
        add(water, new THREE.CylinderGeometry(1.0, 1.0, 0.26, 12).scale(1, 1, 0.75), cx, f.y + 0.14, 0); add(water, new THREE.CylinderGeometry(0.12, 0.3, 0.7, 8), cx, f.y + 0.5, -0.1);
        for (let k = 0; k < 6; k++) flower(cx + R(-2.2, 2.2), f.y, R(-1.3, -0.95));
      } else if (f.kind === 'hollow') {                      // the mound above it carries a great old tree, with its roots down both sides
        const cx = (f.x + f.x1 + 1) / 2, top = surfAt(cx);
        trunk(cx, top, top + 9, 1.5, -0.4); crown(cx, top + 10, -0.6, 9, 5, 26);
        for (const s of [-1, 1]) { const ex = s < 0 ? f.x : f.x1 + 1; for (let k = 0; k < 3; k++) along(bark, cx + s * (1 + k * 0.6), top + 0.4, ex + s * R(0.2, 0.9), f.y + R(0, 1.5), 1.3 - k * 1.1, 0.3, 0.12, 6); along(barkDark, ex, f.y + 3.9, ex + s * 0.5, f.y - 0.1, 1.42, 0.22, 0.14, 6); }
        for (let k = 0; k < 8; k++) B(barkDark, px(1.2), R(0.5, 1.6), px(1.2), R(f.x + 0.5, f.x1 + 0.5), f.y + 4 - R(0, 0.6), R(-1.2, 1.2));                 // rootlets through the roof
      } else if (f.kind === 'thicket') {                     // a bough across the path, hung with thorns
        const y = f.top, x0 = f.x - 0.5, x1 = f.x1 + 1.5;
        along(barkDark, x0, y - 0.4, x1, y + 0.3, -0.5, 0.42, 0.3, 8); along(barkDark, x0 + 1, y + 0.6, x1 - 1, y - 0.5, 0.5, 0.3, 0.2, 8);
        for (let x = x0 + 0.6; x < x1; x += R(0.5, 1.1)) { const len = R(0.6, 2.2), z = R(-0.9, 0.9), sway = R(-0.4, 0.4); along(barkDark, x, y, x + sway, y - len, z, 0.07, 0.03, 5); for (let k = 0; k < len * 3; k++) B(gemMats.pink, px(1), px(1), px(2.6), x + sway * k / (len * 3), y - k / 3, z, E(R(0, 3), R(0, 3), 0)); }
        for (let k = 0; k < (x1 - x0) * 0.5; k++) crown(R(x0, x1), y + R(0.6, 1.6), R(-1.6, -0.6), 2.6, 1.6, 5);
        for (const x of [x0 - 0.4, x1 + 0.4]) tree(x, f.y < surfAt(f.x) ? groundUnder(x, f.y) : surfAt(x), -1.3, 1.5, 0);
      } else if (f.kind === 'greattree' && f.y < surfAt(f.x)) { const top = roofOver(f.x + 0.5, f.y); trunk(f.x + 0.5, f.y, top + 0.5, 1.6, -1.75); crown(f.x + 0.5, top - 3, -2.0, 15, 4.5, 40, false, LEAFU); for (let k = 0; k < 16; k++) { const x = f.x + R(-10, 6), len = R(1.5, 6); B(LEAFU[3], px(1.2), len, px(1.2), x, top - 5 - len / 2, R(-1.4, -0.4)); } }
      else if (f.kind === 'greattree') { trunk(f.x + 0.5, f.y, f.top + 6, 2.2, -2.7); crown(f.x + 0.5, f.top + 7, -2.6, 22, 9, 60); for (let k = 0; k < 14; k++) { const x = f.x + R(-9, 5), len = R(2, 7); B(mossPale, px(1.2), len, px(1.2), x, f.top + 3 - len / 2, R(-1.5, -0.4)); } }
      else if (f.kind === 'pillar') { for (let k = 0; k < 4; k++) blob(mossM, R(0.5, 0.9), 0.12, 0.5, R(f.x, f.x1 + 1), f.y + 0.02, R(0.6, 1.3), 0); }
      else if (f.kind === 'gulf') {                          // creepers down both lips
        for (const ex of [f.x - 0.02, f.x1 + 1.02]) for (let k = 0; k < 7; k++) { const len = R(1.5, 6), z = R(-1.3, 1.4); B(pickOf(LEAF.slice(1, 4)), px(1.4), len, px(1.4), ex + R(-0.1, 0.1), f.top - len / 2, z); if (r() < 0.6) B(pickOf(blossom), px(2), px(2), px(2), ex, f.top - len, z); }
      } else if (f.kind === 'water') { for (let x = f.x; x <= f.x1 + 1; x += R(0.4, 0.9)) if (surfAt(x) > f.y) for (let k = 0; k < 3; k++) B(fern, px(1), R(0.6, 1.3), px(1), x + k * 0.07, surfAt(x) + 0.4, R(-1.3, -0.9), E(0, 0, R(-0.15, 0.15))); }
      else if (f.kind === 'lamp') hang(f);
      else if (f.kind === 'tunnel') {                      // under the roots: roots through the roof and down the back wall, glowing caps, old props of timber
        for (let x = f.x; x <= f.x1; x += R(0.5, 1.3)) { const top = roofOver(x, f.y), len = R(0.3, 1.5); if (top > f.y + 2) B(r() < 0.3 ? barkPale : barkDark, px(R(1, 2)), len, px(1.4), x, top - len / 2, R(-1.3, 1.3)); }
        for (let x = f.x + 1; x < f.x1 - 1; x += R(3.5, 6)) { const top = roofOver(x, f.y); along(bark, x + R(-1.5, 1.5), top + 0.2, x + R(-2, 2), f.y - 0.1, -1.36, R(0.16, 0.34), 0.1, 6); if (r() < 0.5) along(barkDark, x, top + 0.1, x + R(1.5, 3), f.y + R(0.5, 2), -1.3, 0.14, 0.06, 5); }
        for (let x = f.x + 4; x < f.x1 - 2; x += 7) { const c = ['teal', 'lime', 'mint', 'violet'][Math.floor(x / 7) % 4]; for (let k = 0; k < 5; k++) shroom(x + R(-0.9, 1.4), groundUnder(x, f.y), R(-1.3, -0.7), c, R(0.8, 1.9)); }
        if (!f.wide) for (let x = f.x + 5; x < f.x1 - 3; x += 12) { const g = groundUnder(x, f.y), top = roofOver(x, f.y); if (top - g < 3) continue; for (const z of [-1.25, 1.25]) B(timber, 0.24, top - g, 0.24, x + 0.5, (top + g) / 2, z); B(timber, 0.3, 0.24, 2.9, x + 0.5, top - 0.12, 0); }      // pit props
        if (f.wide) for (let x = f.x + 5; x < f.x1 - 4; x += R(7, 10)) { const g = groundUnder(x, f.y), top = roofOver(x, f.y); cyl(bark, 0.5, 0.34, top - g + 0.3, x + 0.5, g - 0.1, -1.0, 8); roots(x + 0.5, g, -1.0, 0.6, 5); }                                         // great roots hold the cavern up
        if (f.mouth !== undefined) for (const s of [-0.6, 5.2]) along(bark, f.mouth + s, f.cover + 1.2, f.mouth + s + R(-0.4, 0.4), f.cover - R(1, 3), 1.2, 0.22, 0.08, 6);
      }
    }
    // a dead bough for each owl to sleep under
    for (const m of level.mobs) if (m.kind === 'owl') { const gx = Math.floor(m.x) + 1, gy = surfAt(gx), z = -0.9; cyl(barkPale, 0.2, 0.12, m.y + 0.9 - gy, gx + 0.6, gy, z, 6); along(barkPale, gx + 0.6, m.y + 0.5, m.x - 0.7, m.y + 0.42, z + 0.5, 0.1, 0.06, 5); }
  };
  draw.taken = base.taken;
  return draw;
}
