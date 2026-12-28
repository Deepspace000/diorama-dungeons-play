// A visit to a settled dungeon: the same cross-section as a run (src/dungeon.js), lit exactly as it is, with no hero and no
// monsters, and the little houses of the families who moved in (src/village.js), their people pottering about.
// Opened from the dungeon's card in the town (a frame like a run's), or on its own: visit.html?dungeon=3&houses=5
//   floor=<n> (counting from 0)   focus=<n> (which house to look at first)   zoom=<0..1>   houses=<n> shows that many houses, whoever lives there   mute=1
import * as THREE from 'three';
import { getLevel } from './levels.js';
import { webDesk } from './webdesk.js';
import { villagersOf, familyOf, VILLAGE } from './game/villagers.js';
import { popOf } from './game/state.js';
import { useWords } from './game/script.js';
import { progress, ready, painted } from './loading.js';
import { lookOf, applyLook } from './look.js';
import { buildWorld } from './world.js';
import { loadSprites, PixelSprite } from './sprite.js';
import { softTex } from './assets.js';
import { rng } from './sim/rng.js';
import { Sparks } from './fx.js';
import { Lens } from './post.js';
import { Governor } from './pace.js';
import { Hud, drawText, textWidth } from './hud.js';
import { sfx, setMuted } from './audio.js';
import { findSpots, villageFor, PER_FLOOR } from './village.js';
import { viewOf, paintMult, firstName, SPECIES, FLOWERS, PET_NAMES, demoGame } from './game/folk.js';
import { Visitors } from './visitors.js';
import { DUNGEON_SHOPS } from './game/visittalk.js';
import { ACTIVITIES } from './game/buildings.js';
import { talkNow } from './sim/barks.js';
import { personId, animalId, flowerId, FLYERS, VARIANTS } from './folkart.js';

window.addEventListener('error', (e) => console.error('page error:', e.message));
window.addEventListener('unhandledrejection', (e) => console.error('page error:', e.reason && (e.reason.stack || e.reason)));

const params = new URLSearchParams(location.search);
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), rad = THREE.MathUtils.degToRad;
const parentDesk = (() => { try { return window.parent !== window ? window.parent.desk || null : null; } catch { return null; } })();
const desk = params.has('solo') ? null : (window.desk || parentDesk || webDesk());
const framed = (() => { try { return window.parent !== window && !!window.parent.__closeFrame; } catch { return false; } })();

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.toneMapping = { aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping }[params.get('tone')] || THREE.NeutralToneMapping;
renderer.toneMappingExposure = Number(params.get('exposure') || 1.0);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020106);
const FOV = 24, PITCH = rad(16);
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 3, 160);

let game = desk ? await desk.state() : null;
const demo = params.has('demo');      // made-up dungeon folk, for pictures (demoGame in src/game/folk.js)
if (demo) game = { ...(game || {}), ...demoGame(Number(params.get('dungeon') || 1), params), settings: (game && game.settings) || {} };
if (game) useWords(game.settings);
const levelId = Number(params.get('dungeon') || 1), level = getLevel(levelId);
const FOLK = ['folk_farmer', 'folk_miller', 'folk_nan', 'folk_post', 'folk_hermit', 'folk_painter', 'folk_orchard', 'folk_captain', 'folk_bees'], KEEPERS = Object.values(DUNGEON_SHOPS).map((q) => q.keeper);
const LOOKS = ['hero2', 'hero3', 'hero5', 'hero6', 'hero9', 'hero10', 'hero11', 'hero13', 'hero14', 'hero15'];
await loadSprites([...new Set([...FOLK, ...KEEPERS]), ...LOOKS, 'goat1', 'goat2', 'goat3', 'goat4', 'goat5', 'goat6']);
const lens = new Lens(renderer), governor = new Governor(renderer, lens);
const hud = new Hud(document.getElementById('hud'), { bigger: 0.4 });
const sparks = new Sparks(scene);
if (params.has('mute') || (game && game.settings.muted)) setMuted(true);
const EXPOSURE = renderer.toneMappingExposure;
let look = lookOf(game ? game.settings : null);
applyLook(renderer, lens, EXPOSURE, look);

// ── who lives here ──
const counts = () => (params.has('houses') ? { houses: Number(params.get('houses')), people: 0, cap: 8, next: null } : game ? villagersOf(game, levelId, game.now || Date.now()) : { houses: 0, people: 0, cap: 8, next: null });
let live = counts();
const spotsByFloor = level.floors.map((f, i) => findSpots(f, levelId, i));
// the dungeon folk (src/game/folk.js): who works here, the garden, the animals, the paint. Each dweller has a house of their own, and the painters and designers share a workshop house.
const folkNow = () => (game && game.folk ? viewOf(game, levelId, game.now || Date.now()) : null);
const extraHouses = () => { const v = folkNow(); return v && v.settled ? v.D + (v.P + v.S > 0 ? 1 : 0) : 0; };
function allocate(houses) {                      // the first floors fill first; each takes PER_FLOOR houses
  const out = level.floors.map(() => 0); let left = houses;
  for (let f = 0; f < out.length && left > 0; f++) { out[f] = Math.min(PER_FLOOR, spotsByFloor[f].length, left); left -= out[f]; }
  return out;
}
const decorOfGame = () => (params.has('decor') ? Number(params.get('decor')) : game && game.decor ? Number(game.decor[levelId] || 0) : 0);
let decorN = clamp(decorOfGame(), 0, 7);
let plan = allocate(live.houses + extraHouses()), floorNow = params.has('floor') ? clamp(Number(params.get('floor')), 0, level.floors.length - 1) : Math.max(0, plan.findIndex((n) => n > 0));
const busiestFloor = () => { let best = -1, f = 0; plan.forEach((n, i) => { if (n > best) { best = n; f = i; } }); return best > 0 ? f : -1; };
const dressed = () => params.has('houses') || !game || popOf(game, levelId, game.now || Date.now()).settled;      // flowers grow only while the dungeon is settled
const peopleOn = (f) => { let n = 0; for (let h = plan.slice(0, f).reduce((a, b) => a + b, 0), k = 0; k < plan[f]; k++) if (h + k < live.houses) n += familyOf(levelId, h + k); return n; };

// ── the scenery, one floor at a time ──
let fitW = 0, world = null, village = null, folk = [], beasts = [], bed = [], goat = null, floorBuilt = -1, builtWith = '';
const blob = softTex('fx/blob.png'), tmp = [0, 0, 0], pool = rng(levelId * 7 + 3);
const shadowOf = (w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, d * 0.8), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0.55 })); m.rotation.x = -Math.PI / 2; return m; };
const people = new THREE.Group(), SMALL = 0.72; scene.add(people);      // villagers are a little smaller than adventurers, so the houses are roomy

// ── the dungeon folk, their animals and their flowers on this floor ──
const paintOf = () => (game && game.folk && dressed() ? paintMult(game.folk, levelId) : null);
const hashOf = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const nameTags = () => [...folk.filter((v) => v.name), ...beasts.filter((v) => v.name)];
function addWorkers(first) {
  const v = folkNow(); if (!v || !v.settled) return;
  const homes = village.info.houses, dwellers = v.people.filter((p) => p.kind === 'dweller'), others = v.people.filter((p) => p.kind !== 'dweller');
  const at = (idx) => (idx >= first && idx < first + homes.length ? homes[idx - first] : null);
  const place = (p, home, k) => {
    const sprite = new PixelSprite(personId(p), { glow: 1.2 }), shadow = shadowOf(0.9, 0.5);
    const w = { sprite, shadow, home, name: firstName(p), kind: p.kind, x: clamp(home.x + (k - 1) * 1.1 + (pool() - 0.5) * 0.6, home.a, home.b), y: home.y, z: 0.45 + (k % 3) * 0.15, state: 'wait', t: pool() * 3, tx: 0, speed: 0.34 + pool() * 0.16, walks: true };
    sprite.group.scale.setScalar(SMALL * 1.12); sprite.face(pool() < 0.5 ? -1 : 1, true); people.add(sprite.group, shadow); folk.push(w);
  };
  dwellers.forEach((p, j) => { const home = at(live.houses + j); if (home) place(p, home, 0); });
  const shop = at(live.houses + dwellers.length); if (shop) others.forEach((p, k) => place(p, shop, k));
}
const VAR = { ...VARIANTS, goat: 6 };      // the game's own goat sprites have six coats
// how big each animal is next to a person (a person is 0.8): insects tiny, cat and rabbit small, dog about knee to waist, goat waist, deer about a person
const BEAST_SIZE = { ladybug: 0.22, bee: 0.28, firefly: 0.3, butterfly: 0.38, moth: 0.38, snail: 0.28, frog: 0.3, bird: 0.38, rabbit: 0.4, hedgehog: 0.36, duck: 0.4, tortoise: 0.36, cat: 0.42, dog: 0.55, goat: 0.72, deer: 0.8 };
function addBeasts(f) {
  const v = folkNow(); if (!v || !v.settled) return;
  const homes = village.info.houses, share = Math.max(0.15, plan[f] / Math.max(1, plan.reduce((a, b) => a + b, 0))), list = [];
  const pets = { cat: [], dog: [], goat: [] }; for (const p of v.pets) pets[p.kind].push(p.name);
  for (const [kind, c] of Object.entries(v.creatures)) {
    const n = Math.round(c.wild) + c.bought; let named = [...(pets[kind] || [])];
    for (let i = 0; i < n; i++) { const bought = i < c.bought, name = bought && SPECIES[kind].pet ? named.shift() : null; list.push({ kind, name, variant: name ? hashOf(name) % (VAR[kind] || 1) : (i % (VAR[kind] || 1)) }); }
  }
  const shown = Math.min(list.length, 46), step = list.length / Math.max(1, shown), mine = Math.max(1, Math.round(shown * share));
  const chosen = []; for (let i = 0; i < shown; i++) chosen.push(list[Math.floor(i * step)]);
  const named = chosen.filter((c) => c.name), plain = chosen.filter((c) => !c.name), take = [...named, ...plain.slice(0, Math.max(0, mine - named.length))];
  take.forEach((c, i) => {
    const home = homes[(i + hashOf(c.kind)) % homes.length], flying = FLYERS.has(c.kind), sprite = new PixelSprite(c.kind === 'goat' ? 'goat' + (1 + c.variant % 6) : animalId(c.kind, c.variant), { glow: c.kind === 'firefly' ? 2.6 : c.kind === 'goat' ? 0 : 1.2 });
    const sc = BEAST_SIZE[c.kind] || 0.4, shadow = flying ? null : shadowOf(2.2 * sc, 0.9 * sc), spot = (i * 0.6180339 + hashOf(c.kind) * 0.0007) % 1;
    const b = { sprite, shadow, home, name: c.name, kind: c.kind, flying, x: clamp(home.a + 0.6 + spot * Math.max(1, home.b - home.a - 1.2), home.a, home.b), y: home.y, z: 0.4 + (i % 5) * 0.12, tagH: 0.3 + sc * 1.3, state: 'wait', t: pool() * 3, tx: 0, speed: ({ snail: 0.06, tortoise: 0.1, ladybug: 0.12, frog: 0.3, hedgehog: 0.2, duck: 0.3, deer: 0.45, goat: 0.4, dog: 0.55, cat: 0.4, rabbit: 0.5 })[c.kind] || 0.3, ph: pool() * 6.28, sp: 0.5 + pool() * 0.7, rx: 1.5 + pool() * 3, lift: kindLift(c.kind), cx: clamp(home.x + (pool() - 0.5) * 8, home.a, home.b), last: 0 };
    sprite.group.scale.setScalar(sc); sprite.face(pool() < 0.5 ? -1 : 1, true); people.add(sprite.group); if (shadow) people.add(shadow);
    if (c.kind === 'firefly') { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(0.55, 0.75, 0.1) })); b.glowMesh = m; people.add(m); }
    beasts.push(b);
  });
}
const kindLift = (k) => ({ bird: 2.6, butterfly: 1.5, moth: 1.9, bee: 1.2, firefly: 1.6 })[k] || 0;
function addFlowers(f) {
  const v = folkNow(); if (!v || !v.settled || !dressed()) return;
  const homes = village.info.houses, kinds = v.kinds, n = clamp(Math.round(v.flowers / 3.2), 0, 64); if (!homes.length || !kinds.length) return;
  for (let i = 0; i < n; i++) {
    const home = homes[i % homes.length], kind = kinds[(i * 5 + (i >> 2)) % kinds.length].id, sprite = new PixelSprite(flowerId(kind), { glow: kind === 'glowlilies' ? 2.2 : 1.0 });
    sprite.group.position.set(clamp(home.a + 0.5 + ((i * 0.6180339 + hashOf(kind) * 0.001) % 1) * Math.max(1, home.b - home.a - 1), home.a, home.b), home.y, 0.1 + (i % 3) * 0.09); sprite.group.scale.setScalar(0.62 + (i % 4) * 0.07);
    sprite.setLight(world.spriteLight(sprite.group.position.x, home.y + 0.5, tmp)); people.add(sprite.group); bed.push({ sprite, t: i * 0.7 });
  }
}
function beastFrame(dt, t) {
  for (const b of beasts) {
    const spr = b.sprite;
    if (b.flying) {
      const k = t * b.sp + b.ph, x = b.cx + Math.sin(k) * b.rx, y = b.home.y + b.lift + Math.sin(k * 1.7) * 0.45, z = 0.5 + 0.35 * Math.sin(k * 0.8 + 1);
      spr.face(x - b.x); b.x = x; b.y = y; b.z = z; spr.play('fly'); spr.update(dt); spr.group.position.set(x, y, z);
      if (b.glowMesh) { b.glowMesh.position.set(x - 0.15, y + 0.02, z + 0.05); b.glowMesh.scale.setScalar(0.7 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.2 + b.ph))); }
    } else {
      const h = b.home; b.t -= dt;
      if (b.state === 'wait' && b.t <= 0) { b.tx = clamp(b.x + (pool() - 0.5) * 3.5, h.a, h.b); b.state = 'walk'; b.z = clamp(b.z + (pool() - 0.5) * 0.25, 0.38, 0.95); }
      else if (b.state === 'walk') { const d = b.tx - b.x, step = b.speed * dt; if (Math.abs(d) <= step) { b.x = b.tx; b.state = 'wait'; b.t = 2 + pool() * 6; } else { b.x += Math.sign(d) * step; spr.face(d); } }
      spr.play(b.state === 'walk' ? 'walk' : 'idle'); spr.update(dt);
      const hop = b.state === 'walk' && ['rabbit', 'frog'].includes(b.kind) ? Math.abs(Math.sin(t * 8 + b.ph)) * 0.18 : 0;
      spr.group.position.set(b.x, b.y + hop, b.z); if (b.shadow) b.shadow.position.set(b.x, b.y + 0.03, b.z);
    }
    spr.setLight(world.spriteLight(b.x, b.y + 0.7, tmp));
  }
  for (const f of bed) { f.sprite.play('idle'); f.sprite.update(dt); }
}
function showFloor(f) {
  if (world) world.dispose();
  for (const v of [...folk, ...beasts, ...bed]) { people.remove(v.sprite.group); if (v.shadow) people.remove(v.shadow); if (v.glowMesh) people.remove(v.glowMesh); } if (goat) people.remove(goat.sprite.group, goat.shadow);
  folk = []; beasts = []; bed = []; goat = null;
  const first = plan.slice(0, f).reduce((a, b) => a + b, 0), here = plan[f] > 0 ? spotsByFloor[f] : [];
  world = buildWorld(Object.create(level.floors[f], { traps: { value: [] }, calm: { value: true } }), { seed: level.id * 100 + f, daylight: f === 0, theme: level.theme, paint: paintOf(), village: villageFor(here, plan[f], levelId, f, level.theme, { floor: level.floors[f], N: decorN, busy: f === busiestFloor(), dress: dressed() }) });
  village = world.village && world.village.houses.length ? { info: world.village } : null;
  scene.add(world.group); lens.warm();
  floorNow = f; floorBuilt = f; builtWith = plan.join(',');
  if (village) village.info.houses.forEach((h, i) => {                         // the family of each house
    const sizeOf = first + i < live.houses ? familyOf(levelId, first + i) : 0;      // the houses after the families' are the dwellers' own
    for (let k = 0; k < sizeOf; k++) {
      const id = k === 0 || pool() < 0.75 ? FOLK[Math.floor(pool() * FOLK.length)] : LOOKS[Math.floor(pool() * LOOKS.length)], sprite = new PixelSprite(id, { glow: 1.4 }), shadow = shadowOf(0.9, 0.5);
      const v = { sprite, shadow, home: h, x: h.x + (k - (sizeOf - 1) / 2) * 1.3 + (pool() - 0.5) * 0.4, y: h.y, z: 0.4 + (k % 3) * 0.2 + pool() * 0.1, state: 'wait', t: pool() * 4, tx: 0, speed: 0.38 + pool() * 0.2, walks: id.startsWith('hero') };
      v.x = clamp(v.x, h.a, h.b); sprite.group.scale.setScalar(SMALL); sprite.face(pool() < 0.5 ? -1 : 1, true); people.add(sprite.group, shadow); folk.push(v);
    }
  });
  if (village) { addWorkers(first); addBeasts(f); addFlowers(f); }
  relax();
  if (village && village.info.houses.length >= 2) {                                // and a goat, if the village is big enough to keep one
    const h = village.info.houses[0], sprite = new PixelSprite(levelId % 2 ? 'goat1' : 'goat3', { glow: 0 }), shadow = shadowOf(1.0, 0.5);
    goat = { kind: 'goat', sprite, shadow, home: h, x: clamp(h.doorX + 1.2, h.a, h.b), y: h.y, z: 0.6, state: 'wait', t: 2, tx: 0, speed: 0.5 };
    sprite.group.scale.setScalar(0.85); people.add(sprite.group, shadow);
  }
  const middle = village ? village.info.houses[0] : world.centre;
  guests.setFloor(f, level.floors[f], village && { ...village.info, things: world.village.things }, {
    folk: () => folk, beasts: () => (goat ? [...beasts, goat] : beasts),
    keep: (shop) => {                               // the shopkeeper stays by the counter
      const sprite = new PixelSprite(DUNGEON_SHOPS[shop.id].keeper, { glow: 1.4 }), shadow = shadowOf(0.9, 0.5), x = shop.keeperX;
      folk.push({ sprite, shadow, home: { x, y: shop.y, a: x, b: x, doorX: x }, name: shop.name, shop, x, y: shop.y, z: 0.62, state: 'wait', t: 1e9, tx: x, speed: 0, walks: false }); sprite.group.scale.setScalar(SMALL); sprite.face(shop.x > x ? 1 : -1, true); people.add(sprite.group, shadow);
    },
  }, middle, dressed());
  // frame the busiest cluster of houses on this floor
  const hs = village ? village.info.houses : [], near = (a, c) => Math.abs(a.y - c.y) < 1.5 && Math.abs(a.x - c.x) <= 7;
  const lead = hs.length ? hs.map((h, i) => ({ h, i, n: hs.filter((o) => near(h, o)).length })).sort((p, q) => q.n - p.n || p.i - q.i)[Math.min(hs.length - 1, Number(params.get('focus') || 0))].h : null;
  const group = lead ? hs.filter((o) => near(lead, o)) : [], lo = group.length ? Math.min(...group.map((o) => o.x - o.w / 2)) : 0, hi = group.length ? Math.max(...group.map((o) => o.x + o.w / 2)) : 0;
  fitW = group.length ? hi - lo : 0;
  const fo = params.has("atx") ? { x: Number(params.get("atx")), y: Number(params.get("aty")), w: Number(params.get("atw") || 9) } : world.village && world.village.focus;      // atx, aty, atw: look at a place, for pictures
  if (!lead && fo) fitW = Math.min(fo.w, 9);
  const at = lead ? (lo + hi) / 2 : fo ? fo.x : world.centre.x, atY = lead ? lead.y + 1.3 : fo ? fo.y + 1.3 : world.centre.y;
  cam.x = at; cam.y = atY; cam.toX = at; cam.toY = atY;
}
const cam = { x: 0, y: 0, toX: 0, toY: 0 };
const guests = new Visitors({ root: people, project: (x, y, z) => project(x, y, z), sparks, light: (x, y, out) => world.spriteLight(x, y, out), shadowOf, talk: talkNow });
let zoom = clamp(Number(params.get('zoom') ?? 1), 0, 1), zoomTo = zoom;

// nobody stands shoulder to shoulder: push apart anyone closer than a body's width on the same floor
function relax() {
  const all = [...folk]; all.sort((p, q) => p.x - q.x);
  for (let it = 0; it < 30; it++) for (let i = 1; i < all.length; i++) { const p = all[i - 1], q = all[i], gap = q.x - p.x; if (p.y === q.y && gap < 1.5) { const m = (1.5 - gap) / 2; p.x = clamp(p.x - m, p.home.a, p.home.b); q.x = clamp(q.x + m, q.home.a, q.home.b); } }
}
const crowded = (v, x) => [...folk, ...(goat ? [goat] : [])].some((o) => o !== v && o.y === v.y && (Math.abs(o.x - x) < 1.5 || (o.state !== 'wait' && o.state !== 'in' && Math.abs(o.tx - x) < 1.5)));
// ── what people do: wander along the floor, stop to chat, go in at the door and come out a while later ──
function pace(v, dt, run) {
  const h = v.home;
  if (v.shop) return;
  if (v.state === 'in') { v.t -= dt; if (v.t <= 0) { v.state = 'wait'; v.t = 1 + pool() * 3; if (v.sprite) { v.sprite.group.visible = true; v.shadow.visible = true; } } return; }
  if (v.state === 'wait') {
    v.t -= dt;
    if (v.t <= 0) {
      const r = pool();
      if (r < 0.2 && !v.isGoat && !crowded(v, h.doorX)) { v.tx = h.doorX; v.state = 'toDoor'; }
      else { let x = v.x; for (let k = 0; k < 8; k++) { x = clamp(h.x + (pool() - 0.5) * Math.min(h.b - h.a, 8) * 0.95, h.a, h.b); if (!crowded(v, x)) break; } v.tx = x; v.state = 'walk'; v.z = clamp(0.38 + pool() * 0.5, 0.38, 0.9); }
    }
    return;
  }
  const d = v.tx - v.x, step = v.speed * dt;
  if (Math.abs(d) <= step) {
    v.x = v.tx;
    if (v.state === 'toDoor') { v.state = 'in'; v.t = 4 + pool() * 7; v.sprite.group.visible = false; v.shadow.visible = false; }
    else { v.state = 'wait'; v.t = 2 + pool() * 6; }
  } else { v.x += Math.sign(d) * step; v.sprite.face(d); }
  void run;
}
function peopleFrame(dt, t) {
  const all = [...folk, ...(goat ? [goat] : [])];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {            // a gentle shove, so nobody stands on anyone
    const p = all[i], q = all[j]; if (p.y !== q.y || p.state === 'in' || q.state === 'in') continue;
    const gap = q.x - p.x, ad = Math.abs(gap); if (ad < 1.2) { const m = (1.2 - ad) * Math.min(1, dt * 1.5) * 0.5 * (gap >= 0 ? 1 : -1); p.x = clamp(p.x - m, p.home.a, p.home.b); q.x = clamp(q.x + m, q.home.a, q.home.b); }
  }
  for (const v of [...folk, ...(goat ? [goat] : [])]) {
    v.isGoat = v === goat; pace(v, dt);
    const moving = v.state === 'walk' || v.state === 'toDoor', spr = v.sprite;
    spr.play(v.isGoat ? (moving ? 'walk' : v.t > 2.5 ? 'graze' : 'idle') : moving && v.walks ? 'walk' : 'idle'); spr.update(dt);
    const bob = moving && !v.walks && !v.isGoat ? Math.abs(Math.sin(t * 7 + v.x * 3)) * 0.035 : 0;
    spr.group.position.set(v.x, v.y + bob, v.z); v.shadow.position.set(v.x, v.y + 0.03, v.z);
    spr.setLight(world.spriteLight(v.x, v.y + 0.7, tmp));
  }
}

// ── adventurers on a visit (src/visitors.js) ──  Whoever is here is on the floor being looked at.
const fakes = () => (params.get('with') || '').split(',').filter(Boolean).map((name, i) => ({ id: 900 + i, name, look: i * 3 + 1, voice: ['chatty', 'funny', 'scared'][i % 3], weapons: ['sword'], health: 0.6, morale: 55, doing: { what: 'visit', where: levelId, until: Date.now() + 200000 } }));      // with=Bram,Wren: made-up ones, for pictures
const FAKES = fakes(), settledNow = () => !!game && popOf(game, levelId, Date.now()).settled;
const heroesNow = () => (FAKES.length ? FAKES : (game && game.heroes) || []);
const canCome = (h, now) => !h.runId && !h.haul && !h.weary && !(h.doing && h.doing.until > now && h.doing.what !== 'rest');

// ── the picture, the camera, the hands ──
const mouse = { x: 0, y: 0 }, focusPoint = new THREE.Vector3(), v3 = new THREE.Vector3();
let aspect = 0, drag = null;
function placeCamera(t, dt) {
  const lead = !drag && guests.follow != null ? guests.list.get(guests.follow) : null; if (lead && lead.shown) { cam.toX = clamp(lead.x, 0, world.size.w); cam.toY = clamp(lead.y + 1.3, 0, world.size.h); }      // the view goes with the one who was asked, until it is dragged
  zoom += (zoomTo - zoom) * Math.min(1, dt * 2.2);
  cam.x += (cam.toX - cam.x) * Math.min(1, dt * 4); cam.y += (cam.toY - cam.y) * Math.min(1, dt * 4);
  const wideH = Math.max(world.size.h + 3, (world.size.w + 2) / camera.aspect), closeH = clamp((fitW + 5) / camera.aspect, 5.2, 10), viewH = lerp(wideH, closeH, zoom), dist = viewH / (2 * Math.tan(rad(FOV / 2)));
  const tx = lerp(world.centre.x, cam.x, zoom), ty = lerp(world.centre.y, cam.y, zoom);
  const swayX = Math.sin(t * 0.21) * 0.3 + mouse.x * 0.6, swayY = Math.sin(t * 0.17 + 1) * 0.14 - mouse.y * 0.35;
  camera.position.set(tx + swayX, ty + Math.sin(PITCH) * dist + swayY, Math.cos(PITCH) * dist);
  camera.lookAt(tx, ty, 0); camera.updateMatrixWorld();
  focusPoint.set(tx, ty + 0.2, 0).project(camera);
  aspect = viewH;
  return clamp(focusPoint.y * 0.5 + 0.5, 0.2, 0.8);
}
const project = (x, y, z = 0) => { v3.set(x, y, z).project(camera); return [(v3.x * 0.5 + 0.5) * window.innerWidth, (-v3.y * 0.5 + 0.5) * window.innerHeight]; };
window.addEventListener('wheel', (e) => { zoomTo = clamp(zoomTo - e.deltaY * 0.0012, 0, 1); }, { passive: true });
window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch') { mouse.x = e.clientX / window.innerWidth * 2 - 1; mouse.y = e.clientY / window.innerHeight * 2 - 1; }
  if (drag && !drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < (e.pointerType === 'touch' ? 12 : 6)) return;      // a click, so far
  if (drag) { drag.moved = true; guests.follow = null; const per = aspect / window.innerHeight; cam.toX = clamp(drag.x - (e.clientX - drag.cx) * per, 0, world.size.w); cam.toY = clamp(drag.y + (e.clientY - drag.cy) * per, 0, world.size.h); cam.x = cam.toX; cam.y = cam.toY; return; }
  if (e.pointerType !== 'touch') document.body.style.cursor = hud.hover(e.clientX, e.clientY) ? 'pointer' : 'default';
});
// where on the dungeon's cross-section the pointer is
const ray = new THREE.Raycaster(), flat = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.3), hitAt = new THREE.Vector3(), ndc = new THREE.Vector2();
function pointAt(cx, cy) {
  ndc.set(cx / window.innerWidth * 2 - 1, 1 - cy / window.innerHeight * 2); ray.setFromCamera(ndc, camera);
  if (ray.ray.intersectPlane(flat, hitAt) && guests.point(cx, cy, hitAt.x, hitAt.y)) sfx('click');
}
async function ask(what, id) { if (!desk || demo) return; try { await desk.act(what, id, levelId); const s = await desk.state(); if (s && !gone) game = s; } catch (e) { console.error('visit:', e.message); } }
function leave() { if (framed) window.parent.__closeFrame(window.frameElement); else if (window.desk) window.close(); else if (desk) desk.town(); }
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const hit = e.pointerType === 'touch' ? hud.tap(e.clientX, e.clientY) : hud.click(e.clientX, e.clientY);
  if (hit) sfx('click');
  if (hit === 'close') leave(); else if (hit && hit.startsWith('floor:')) showFloor(Number(hit.slice(6)));
  else if (hit && hit.startsWith('come:')) ask('visit', Number(hit.slice(5))); else if (hit && hit.startsWith('home:')) ask('visithome', Number(hit.slice(5)));
  else if (hit && hit.startsWith('see:')) { guests.follow = Number(hit.slice(4)); guests.stick = true; }
  else if (!hit) drag = { cx: e.clientX, cy: e.clientY, x: cam.toX, y: cam.toY };
});
window.addEventListener('pointerup', (e) => { const d = drag; drag = null; if (d && !d.moved) pointAt(e.clientX, e.clientY); });
window.addEventListener('pointercancel', () => { drag = null; });
window.addEventListener('keydown', (e) => {
  const pan = { ArrowLeft: [-1.2, 0], ArrowRight: [1.2, 0], ArrowUp: [0, 1.2], ArrowDown: [0, -1.2] }[e.key];
  if (pan) { guests.follow = null; cam.toX = clamp(cam.toX + pan[0], 0, world.size.w); cam.toY = clamp(cam.toY + pan[1], 0, world.size.h); }
  if (e.key === '+' || e.key === '=') zoomTo = clamp(zoomTo + 0.1, 0, 1); if (e.key === '-') zoomTo = clamp(zoomTo - 0.1, 0, 1);
  if (e.key === 'Escape') leave();
  if (/^[1-9]$/.test(e.key) && Number(e.key) <= level.floors.length) showFloor(Number(e.key) - 1);
});
function resize() { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); lens.setSize(); hud.resize(w, h); }
window.addEventListener('resize', resize); resize();
let builtFolk = '';
const folkKey = () => { const v = folkNow(); if (!v) return ''; const q = (n) => Math.round(n * 4) / 4; return JSON.stringify([v.settled, v.people.map((p) => p.id), Object.entries(v.creatures).map(([k, c]) => [k, Math.round(c.wild), c.bought]), Math.round(v.flowers / 4), v.kinds.length, v.pets.map((p) => p.name), game.folk ? Object.entries(game.folk.paint[levelId] || {}).map(([k, e]) => [k, e.to, q(e.p * 4)]) : 0]); };
// A page shown in a frame over the town listens to the town's own desk. When the frame is shut it must stop listening and give its
// graphics back: left alone, the desk kept calling every shut frame twice a second for as long as the town stayed open, and held
// on to all of its scenery (every dungeon window opened and shut cost memory that never came back).
const heard = []; let gone = false;
const hear = (fn) => { const off = desk.onChange((s) => { if (!gone) fn(s); }); if (typeof off === 'function') heard.push(off); };
if (framed) { window.__bye = () => { if (gone) return; gone = true; for (const off of heard) off(); try { renderer.dispose(); renderer.forceContextLoss(); } catch { /* already lost */ } }; window.addEventListener('pagehide', window.__bye); }
if (desk) hear((s) => { if (!demo) game = s; useWords(s.settings); const fk = folkKey(); if (fk !== builtFolk && !params.has('houses') && floorBuilt >= 0) { builtFolk = fk; plan = allocate(live.houses + extraHouses()); showFloor(clamp(floorNow, 0, level.floors.length - 1)); } const dn = clamp(decorOfGame(), 0, 7); if (dn !== decorN) { decorN = dn; showFloor(clamp(floorNow, 0, level.floors.length - 1)); } if (!params.has('houses')) { const was = live.houses; live = counts(); if (live.houses !== was) { plan = allocate(live.houses + extraHouses()); showFloor(clamp(floorNow, 0, level.floors.length - 1)); } } });
if (desk) hear((s) => { if (!hud.sliding) { const l = lookOf(s.settings); if (JSON.stringify(l) !== JSON.stringify(look)) { look = l; applyLook(renderer, lens, EXPOSURE, look); } } });

progress(90); await painted();
builtFolk = folkKey();
showFloor(floorNow);
window.__world = () => world; window.__village = () => village; window.__hud = hud; window.__floor = showFloor; window.__guests = guests; window.__point = pointAt; window.__project = project;      // testing aids

// ── what is written over it ──
const INK = '#3d2c22', SOFT = '#7a6a52';
function drawHud(dt) {
  hud.time += dt; const c = hud.ctx, W = hud.canvas.width, H = hud.canvas.height; c.clearRect(0, 0, W, H); hud.buttons = [];
  const gv = folkNow(), gardenLines = gv && gv.settled && (gv.D || gv.S || gv.P || gv.animals > 0.5 || Object.keys(gv.bought).length) ? [`${Math.round(gv.flowers)} flowers of ${gv.kinds.length} kinds, ${Math.round(gv.animals)} animals.`, `Cut each day: ${Math.round(gv.harvest)} flowers, ${Math.round(gv.gold)} gold. Wages ${gv.wages}.`] : [];
  const title = level.name, houses = live.houses, folks = (() => { let n = 0; for (let h = 0; h < houses; h++) n += familyOf(levelId, h); return n; })();
  const lines = houses ? [`${houses} ${houses === 1 ? 'house' : 'houses'}, ${folks} ${folks === 1 ? 'person lives' : 'people live'} here.`, floorLine()].filter(Boolean) : [game && !params.has('houses') && !popOf(game, levelId, game.now || Date.now()).settled ? 'The monsters came back, and everyone has left.' : live.next != null ? `Nobody has moved in yet. The first family comes in about ${Math.max(1, Math.ceil(live.next))} minutes.` : 'Nobody lives here.'];
  if (gv && gv.settled && (gv.D || gv.S || gv.P) && lines[0] === 'Nobody lives here.') lines[0] = `Working here: ${gv.D} dwellers, ${gv.S} designers, ${gv.P} painters.`;
  lines.push(...gardenLines);
  const w = Math.max(textWidth(title, 2), ...lines.map((q) => textWidth(q))) + 22, h = 28 + 11 * lines.length + 8;
  hud.panel(8, 8, w, h); drawText(c, title, 18, 16, INK, 2, false); lines.forEach((q, i) => drawText(c, q, 18, 36 + i * 11, i ? SOFT : INK, 1, false));
  hud.button('close', 'Close', W - textWidth('Close') - 16, 8); guestList(W);
  const placed = []; for (const v of nameTags()) { if (v.state === 'in') continue; const [sx, sy] = project(v.x, v.y + (v.tagH || 1.25), v.z), z = hud.zoom || 1, nm = v.name, tw = textWidth(nm); const tx = Math.round(sx / z - tw / 2); let ty = Math.round(sy / z); for (let k = 0; k < 6 && placed.some((q) => Math.abs(q[1] - ty) < 9 && tx < q[0] + q[2] && q[0] < tx + tw); k++) ty += 9; placed.push([tx, ty, tw]); drawText(c, nm, tx, ty, v.kind === 'dweller' ? '#c8f0a0' : v.kind === 'painter' ? '#ffc0e0' : v.kind === 'designer' ? '#b8e4ff' : '#fff2c8', 1, true); }
  guests.draw(hud, W, H);
  if (level.floors.length > 1) {
    const labels = level.floors.map((_, i) => String(i + 1)), bw = labels.map((l) => textWidth(l) + 10), total = bw.reduce((a, b) => a + b + 3, -3);
    let x = Math.round((W - total) / 2); const y = H - 22; drawText(c, 'Floor', x - textWidth('Floor') - 8, y + 3, '#d6ccf2');
    labels.forEach((l, i) => { const mine = i === floorNow, homes = plan[i] > 0; x += hud.button(`floor:${i}`, l, x, y, mine ? { fill: 'rgba(90,60,20,0.92)', edge: '#ffcb52', color: '#fff2a8' } : homes ? { fill: 'rgba(60,40,20,0.85)', edge: '#c9a050', color: '#ffe9b0' } : undefined) + 3; });
  }
}
// Down the right-hand side: who is here on a visit and how they are, and who could come
function guestList(W) {
  const now = Date.now(), all = heroesNow(), here = all.filter((h) => guests.list.has(h.id)), free = settledNow() && !demo ? all.filter((h) => !guests.list.has(h.id) && canCome(h, now)) : [], c = hud.ctx;
  let y = 28; const right = W - 8, dark = (x, yy, w, h) => { c.fillStyle = 'rgba(12,8,26,0.62)'; c.fillRect(x, yy, w, h); };
  const line = (text, color) => { const w = textWidth(text); dark(right - w - 8, y - 2, w + 8, 12); drawText(c, text, right - w - 4, y, color); y += 12; };
  for (const h of here) {
    const left = Math.max(0, Math.ceil((h.doing.until - now) / 1000));
    line(`${h.name}  ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, '#fff2a8'); line(`Health ${Math.round((h.health ?? 1) * 100)}%  Morale ${Math.round(h.morale)}`, '#b6f08a');
    const a = 'Send home', b = 'Show', wa = textWidth(a) + 8; hud.button(`home:${h.id}`, a, right - wa, y); hud.button(`see:${h.id}`, b, right - wa - textWidth(b) - 12, y); y += 19;
  }
  if (here.length) { line('Click anything and the', '#d6ccf2'); line('nearest one goes to look.', '#d6ccf2'); y += 5; }
  if (free.length) { line('Bring along:', '#d6ccf2'); y += 1; for (const h of free.slice(0, 8)) { hud.button(`come:${h.id}`, h.name, right - textWidth(h.name) - 8, y); y += 15; } }
  else if (!here.length && settledNow() && !demo) line('Nobody is free to visit.', '#d6ccf2');
}
function floorLine() { const n = plan[floorNow]; return level.floors.length > 1 ? `Floor ${floorNow + 1} of ${level.floors.length}: ${n ? `${n} ${n === 1 ? 'house' : 'houses'}, ${peopleOn(floorNow)} people` : 'nobody here'}.` : ''; }

// ── every frame ──
let last = performance.now(), t = 0, smoke = 0, guestsIn = 0;
function frame(now) {
  requestAnimationFrame(frame);
  governor.frame((now - last) / 1000);
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;      // never backwards: the first frame after a long load can carry a time from before it
  t += dt;
  peopleFrame(dt, t); beastFrame(dt, t);
  if ((guestsIn -= dt) <= 0) { guestsIn = 0.25; guests.sync(settledNow() || FAKES.length ? heroesNow() : [], levelId, Date.now()); }
  guests.frame(dt, Date.now());
  smoke -= dt;
  if (smoke <= 0 && village) { smoke = 0.35; const k = village.info.chimneys[Math.floor(Math.random() * village.info.chimneys.length)]; if (k) sparks.burst(k.x, k.y, k.z, [0.16, 0.15, 0.18], { count: 1, speed: 0.12, up: 0.6, gravity: -0.3, life: 2.2, spread: 0.1, size: 1.1 }); }
  sparks.update(dt);
  const focusY = placeCamera(t, dt);
  world.update(t, renderer.domElement.height, FOV);
  lens.render(scene, camera, focusY, lerp(0.5, 0.4, zoom));
  drawHud(dt);
  window.__frames = (window.__frames || 0) + 1; if (window.__frames === 2) ready();
}
requestAnimationFrame(frame);
void VILLAGE;
