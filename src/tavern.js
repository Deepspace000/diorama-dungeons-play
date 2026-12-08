// The inside of the tavern: a doll's-house room with the two near walls left off, so you look
// straight in. A hearth, a bar with the innkeeper, two tables, two beds, the notice board.
// It is built well away from the island so the two never light each other.
import * as THREE from 'three';
import { softTex, PX } from './assets.js';
import { rng } from './sim/rng.js';
import { Bricks, YAW } from './town.js';
import { PixelSprite } from './sprite.js';

export function buildTavernInside(ox = 200, oz = 200) {
  const W = 9, D = 7, group = new THREE.Group(), rand = rng(77), B = new Bricks(rand), px = (n) => n / PX;
  const shade = (lo = 0.9) => { const k = lo + rand() * (1 - lo); return [k, k, k]; };
  const o = { gap: 0, bevel: 0.03 }, beam = '#4a3020', wood = '#8a5c38', wood2 = '#6f4830';
  const X = (x) => ox + x, Z = (z) => oz + z;

  // floorboards on a stone footing
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x += 3) B.add('planks', X(x + 1.5), -0.15, Z(z + 0.5), 3, 0.3, 1, { tint: shade(), bevel: 0.03, gap: 0.02 });
  for (let z = -1; z <= D; z++) for (let x = -1; x <= W; x++) if (x < 0 || z < 0 || x === W || z === D) B.add('rock', X(x + 0.5), -0.3, Z(z + 0.5), 1, 0.6, 1, { tint: shade(0.75) });
  // the two far walls, plastered between dark beams; the near ones are only a low kerb
  for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) B.add('plaster', X(x + 0.5), 0.6 + k * 1.1, Z(-0.5), 1, 1.1, 1, { tint: shade(0.94) });
  for (let z = 0; z < D; z++) for (let k = 0; k < 3; k++) B.add('plaster', X(-0.5), 0.6 + k * 1.1, Z(z + 0.5), 1, 1.1, 1, { tint: shade(0.94) });
  for (const x of [0, 3, 6, 9]) B.add(beam, X(x), 1.65, Z(0.03), 0.2, 3.3, 0.14, o);
  for (const z of [0, 3.5, 7]) B.add(beam, X(0.03), 1.65, Z(z), 0.14, 3.3, 0.2, o);
  for (const y of [0.12, 3.25]) { B.add(beam, X(W / 2), y, Z(0.04), W, 0.2, 0.16, o); B.add(beam, X(0.04), y, Z(D / 2), 0.16, 0.2, D, o); }
  for (const x of [1.5, 4.5, 7.5]) B.add(beam, X(x), 3.25, Z(D / 2), 0.22, 0.24, D, o);                       // rafters overhead

  // the hearth on the west wall
  B.add('rock', X(0.45), 0.2, Z(4.3), 0.9, 0.4, 2.4, { tint: shade(0.8) });
  B.add('rock', X(0.3), 0.9, Z(3.3), 0.6, 1.4, 0.5, { tint: shade(0.8) }); B.add('rock', X(0.3), 0.9, Z(5.3), 0.6, 1.4, 0.5, { tint: shade(0.8) });
  B.add('rock', X(0.35), 1.85, Z(4.3), 0.7, 0.5, 2.5, { tint: shade(0.8) }); B.add('rock', X(0.25), 2.75, Z(4.3), 0.5, 1.3, 1.5, { tint: shade(0.8) });
  B.add('#1a1014', X(0.12), 0.95, Z(4.3), 0.2, 1.3, 1.5, { gap: 0, bevel: 0 });
  B.add('#7a2a2a', X(2.3), 0.02, Z(4.3), 2.2, 0.04, 2.6, { gap: 0, bevel: 0.01 }); B.add('#a84a3a', X(2.3), 0.03, Z(4.3), 1.7, 0.04, 2.1, { gap: 0, bevel: 0.01 });      // a rug

  // the bar along the north wall, with barrels and a shelf of bottles behind it
  B.add('planks', X(6.2), 0.5, Z(1.5), 4.4, 1.0, 0.6, { bevel: 0.04 }); B.add(wood2, X(6.2), 1.04, Z(1.5), 4.6, 0.1, 0.8, o);
  for (const x of [4.6, 5.5]) { B.add('planks', X(x), 0.42, Z(0.5), 0.8, 0.84, 0.8, { bevel: 0.12 }); B.add('#3a2a22', X(x), 0.25, Z(0.5), 0.84, 0.08, 0.84, o); B.add('#3a2a22', X(x), 0.6, Z(0.5), 0.84, 0.08, 0.84, o); }
  B.add(wood2, X(7.2), 1.9, Z(0.2), 2.6, 0.08, 0.34, o); B.add(wood2, X(7.2), 2.5, Z(0.2), 2.6, 0.08, 0.34, o);
  const bottle = ['#2dffc8', '#ff4fa3', '#9a5cff', '#49c8ff', '#ffd27a'];
  for (let i = 0; i < 9; i++) B.add(bottle[i % 5], X(6.1 + (i % 5) * 0.52 + (i > 4 ? 0.26 : 0)), (i > 4 ? 2.5 : 1.9) + 0.2, Z(0.2), px(2.5), px(4 + (i % 3)), px(2.5), { gap: 0, bevel: 0.01 });
  for (const x of [5.2, 6.4, 7.5]) B.add('#e9c56c', X(x), 1.16, Z(1.55), px(2.5), px(3), px(2.5), { gap: 0, bevel: 0.01 });                 // mugs on the bar

  // two tables with stools
  for (const [tx, tz] of [[3.6, 2.4], [5.6, 4.9]]) {
    B.add(wood, X(tx), 0.72, Z(tz), 1.3, 0.1, 1.3, { gap: 0, bevel: 0.04 }); B.add(wood2, X(tx), 0.34, Z(tz), 0.2, 0.68, 0.2, o);
    for (const [sx, sz] of [[-0.95, 0], [0.95, 0.1], [0, 0.95]]) B.add(wood2, X(tx + sx), 0.2, Z(tz + sz), 0.38, 0.4, 0.38, { gap: 0, bevel: 0.05 });
    B.add('#e9c56c', X(tx + 0.25), 0.84, Z(tz - 0.2), px(2.5), px(3), px(2.5), { gap: 0, bevel: 0.01 }); B.add('#ffd27a', X(tx - 0.2), 0.86, Z(tz + 0.2), px(2), px(4), px(2), { gap: 0, bevel: 0.01 });
  }
  // two beds in the far corner
  for (const [bz, blanket] of [[0.9, '#3f6fb0'], [2.3, '#b0453f']]) {
    B.add(wood2, X(1.25), 0.22, Z(bz), 2.2, 0.3, 1.0, { gap: 0, bevel: 0.04 }); B.add('#efe6d0', X(1.25), 0.44, Z(bz), 2.1, 0.16, 0.9, { gap: 0, bevel: 0.05 });
    B.add(blanket, X(1.6), 0.5, Z(bz), 1.4, 0.14, 0.94, { gap: 0, bevel: 0.05 }); B.add('#ffffff', X(0.5), 0.56, Z(bz), 0.5, 0.14, 0.6, { gap: 0, bevel: 0.06 });
    B.add(wood2, X(0.18), 0.5, Z(bz), 0.12, 0.9, 1.0, o);
  }
  // notice board on the north wall, hanging lamps from the rafters
  B.add('planks', X(3.4), 1.7, Z(0.1), 1.5, 1.0, 0.08, { gap: 0, bevel: 0.02 });
  B.add('#f1e8cf', X(3.1), 1.8, Z(0.16), 0.34, 0.44, 0.02, o); B.add('#e8dcba', X(3.65), 1.62, Z(0.16), 0.3, 0.38, 0.02, o); B.add('#f6efd8', X(3.75), 2.0, Z(0.16), 0.26, 0.24, 0.02, o);
  const lamps = [[4.5, 3.5], [7.5, 5.2], [1.5, 1.8]];
  for (const [lx, lz] of lamps) { B.add('#3a3340', X(lx), 2.95, Z(lz), 0.04, 0.4, 0.04, o); B.add('#ffd27a', X(lx), 2.62, Z(lz), 0.26, 0.3, 0.26, { gap: 0, bevel: 0.05 }); }
  const lit = { '#ffd27a': { emissive: new THREE.Color(0xffb050), emissiveIntensity: 2.6 } };
  for (const c of bottle.slice(0, 4)) lit[c] = { emissive: new THREE.Color(c), emissiveIntensity: 1.4 };
  B.build(group, lit);

  // sprites: the fire, windows on the north wall, the innkeeper
  const put = (id, x, y, z, turn, glow) => { const s = new PixelSprite(id, { glow }); s.group.position.set(X(x), y, Z(z)); s.group.rotation.set(turn === YAW ? -0.3 : 0, turn, 0, 'YXZ'); s.mesh.castShadow = false; group.add(s.group); return s; };
  const flame = put('fire', 0.45, 0.4, 4.3, Math.PI / 2, 3.4);
  put('window', 1.5, 1.5, 0.06, 0, 1.2); put('window', 8.3, 2.1, 0.06, 0, 1.2); put('window', 0.06, 1.5, 1.6, Math.PI / 2, 1.2);
  const keeper = put('keeper', 6.6, 0, 0.85, YAW, 0);

  const haloTex = softTex('fx/halo.png');
  const lamp = (hex, x, y, z, power, reach, haze) => {
    const l = new THREE.PointLight(hex, power, reach, 1.6); l.position.set(X(x), y, Z(z)); group.add(l);
    if (haze) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: hex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.08 })); s.position.copy(l.position); s.scale.setScalar(haze); group.add(s); }
    return l;
  };
  const fireLight = lamp(0xff9440, 1.3, 1.0, 4.3, 16, 9, 4);
  for (const [lx, lz] of lamps) lamp(0xffc070, lx, 2.4, lz, 7, 7, 2.6);
  lamp(0x2dffc8, 6.4, 2.3, 0.7, 3.5, 4, 0); lamp(0xff4fa3, 7.8, 2.3, 0.7, 3.5, 4, 0);                       // the bottles glow a little

  return {
    group, centre: new THREE.Vector3(X(W / 2 - 0.3), 0, Z(D / 2 - 0.2)),
    spots: [[2.2, 3.6], [3.4, 5.2], [4.5, 2.6], [5.0, 5.9], [2.6, 1.6]].map(([x, z]) => [X(x), Z(z)]),
    beds: [[2.2, 0.9], [2.2, 2.3]].map(([x, z]) => [X(x), Z(z)]),          // where the feet go; the pillow is towards the wall
    bar: [[5.3, 2.35], [7.0, 2.35]].map(([x, z]) => [X(x), Z(z)]),          // standing at the bar
    sites: [
      { id: 'board', name: 'Notice board', at: new THREE.Vector3(X(3.4), 1.7, Z(0.3)), reach: 1.2 },
      { id: 'keeper', name: 'The innkeeper', at: new THREE.Vector3(X(6.6), 1.0, Z(0.9)), reach: 1.2 },
      { id: 'beds', name: 'Beds', at: new THREE.Vector3(X(1.3), 0.6, Z(1.6)), reach: 1.5 },
      { id: 'door', name: 'Step outside', at: new THREE.Vector3(X(7.6), 0.3, Z(6.6)), reach: 1.3 },
    ],
    update(t, dt) {
      flame.update(dt); keeper.update(dt);
      fireLight.intensity = 16 * (1 + 0.08 * Math.sin(t * 12.1) + 0.06 * Math.sin(t * 19.3 + 1) + 0.05 * Math.sin(t * 5.3));
    },
  };
}
