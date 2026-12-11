// Shows a run: puts a sprite on every creature and thing the simulation knows about, and turns
// the simulation's events into sparks, sounds, numbers and speech.
import { PETS } from './game/pets.js';
import * as THREE from 'three';
import { PixelSprite, loadSprites, hasSheet } from './sprite.js';
import { softTex, PX, ASSETS } from './assets.js';
import { sfx, playMusic } from './audio.js';
import { WEAPONS, CREATURE } from './sim/gear.js';
import { secretsOf } from './sim/run.js';
import { TrapView } from './trapview.js';

const SPARK = {            // spark colours; values above 1 glow
  slime: [0.3, 1.7, 1.2], slimelet: [0.3, 1.7, 1.2], bat: [1.1, 0.5, 1.7], spider: [0.9, 0.3, 0.45], boss: [0.4, 1.7, 1.7],
  beetle: [0.5, 0.8, 1.6], sporeling: [1.7, 0.5, 1.3], bossBeetle: [0.5, 0.8, 1.6], bossBat: [1.1, 0.5, 1.7], bossSpider: [1.2, 0.3, 0.9], bossSpore: [1.7, 0.5, 1.3],
  white: [2.2, 2.0, 1.6], gold: [2.4, 1.7, 0.4], dust: [0.5, 0.48, 0.56], stone: [0.42, 0.4, 0.5], heal: [0.5, 2.2, 2.0], web: [1.5, 1.5, 1.7], moth: [2.4, 2.2, 1.0],
  wasp: [2.0, 1.4, 0.4], frog: [0.5, 1.3, 2.0], crab: [2.0, 0.8, 0.6], mimic: [1.6, 1.0, 0.4], salamander: [0.6, 0.8, 2.0], wisp: [2.2, 2.0, 1.0], golem: [1.6, 1.3, 0.5],
  bossWasp: [2.2, 0.8, 1.1], bossFrog: [0.5, 1.3, 2.0], bossCrab: [2.0, 0.8, 0.6], bossSalamander: [2.2, 1.0, 0.4], bossWisp: [2.2, 2.0, 1.0], bossGolem: [1.6, 1.3, 0.5], bossTile: [0.3, 1.8, 1.8], bossGargoyle: [2.4, 1.7, 0.5],
  bossMinotaur: [0.5, 1.9, 1.5], bossGarnet: [2.4, 0.5, 0.7],
  scorpion: [2.2, 1.1, 0.5], vulture: [1.2, 1.0, 1.4], cobra: [1.2, 2.0, 0.6], clayman: [2.2, 1.3, 0.8], bossScorpion: [1.6, 0.9, 2.4],
  puffling: [1.8, 1.9, 2.2], skyray: [0.8, 1.3, 2.4], spark: [2.4, 2.0, 0.8], hailman: [1.3, 1.9, 2.4], swift: [1.0, 1.6, 2.4], bossRoc: [1.0, 1.4, 2.6],
  moonmite: [1.2, 1.6, 2.4], starjelly: [2.2, 1.0, 2.4], voideye: [2.4, 0.6, 1.6], starmoth: [0.8, 2.2, 2.4], drone: [1.4, 1.8, 2.2], bossWarden: [0.8, 2.0, 2.4],
  wolf: [1.3, 1.5, 1.9], owl: [2.0, 1.5, 0.7], toadstool: [2.2, 0.6, 0.5], mossback: [0.7, 1.7, 0.8], bossStag: [0.5, 2.2, 1.5],
  fire: [2.6, 1.1, 0.3], water: [0.5, 1.6, 2.2], steel: [1.8, 1.8, 2.2],
  spores: [0.7, 1.6, 0.5], teal: [0.4, 2.0, 1.6], cyan: [0.6, 1.6, 2.4],
};
const LAMP = 22;
// Small pictures of the things people ask for, cut from the sheet the shops use.
const goods = { img: new Image(), meta: null, cut: new Map() };
export async function loadGoods() { goods.img.src = `${ASSETS}sprites/goods.png`; [goods.meta] = await Promise.all([fetch(`${ASSETS}sprites/goods.json`).then((r) => r.json()), goods.img.decode()]); }
export function goodsCanvas(id) {
  if (!goods.meta) return null;
  if (!goods.cut.has(id)) {
    const n = goods.meta.ids.indexOf(id), w = goods.meta.size, cv = document.createElement('canvas'); cv.width = cv.height = w;
    if (n >= 0) cv.getContext('2d').drawImage(goods.img, n * w, 0, w, w, 0, 0, w, w);
    goods.cut.set(id, cv);
  }
  return goods.cut.get(id);
}
// A curtain of web across a passage, as a little picture made on the spot: threads from a point
// near the top fanning out, tied together by sagging cross-threads.
function webTexture(blocksHigh) {
  const w = 20, h = Math.max(16, Math.round(blocksHigh * 16)), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'), line = (x0, y0, x1, y1, a) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); c.fillStyle = `rgba(226,222,240,${a})`; for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1); };
  const ax = w / 2, ends = [[0, 0], [w - 1, 0], [0, h * 0.5], [w - 1, h * 0.45], [0, h - 1], [w - 1, h - 1], [w * 0.3, h - 1], [w * 0.7, h - 1], [ax, 0]], ay = h * 0.3;
  for (const [ex, ey] of ends) line(ax, ay, ex, ey, 0.95);
  for (const k of [0.3, 0.55, 0.8]) for (let i = 0; i < ends.length; i++) { const a = ends[i], b = ends[(i + 2) % ends.length]; line(ax + (a[0] - ax) * k, ay + (a[1] - ay) * k, ax + (b[0] - ax) * k, ay + (b[1] - ay) * k + 1, 0.6); }
  const tex = new THREE.CanvasTexture(cv); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false;
  return tex;
}
// which picture a creature of the hills shows in each of its states, where the names differ
const POSE = {
  wasp: { sting: 'sting' }, frog: { crouch: 'crouch', leap: 'leap', tongue: 'tongue' }, crab: { walk: 'walk', shut: 'shut' }, mimic: { box: 'box', bite: 'bite' },
  salamander: { walk: 'walk', spit: 'spit' }, wisp: { faint: 'faint' }, golem: { idle: 'idle', rise: 'rise', walk: 'walk', windup: 'windup', recover: 'recover' },
};
const REST = { wisp: 'bright' };
const PROP = { treasure: 'chest', chest: 'chest', fountain: 'spring', cocoon: 'cocoon', rest: 'fire' };      // the sprite for each kind of stop

export class RunView {
  constructor(scene, sparks, hud) {
    this.scene = scene; this.sparks = sparks; this.hud = hud;
    this.root = new THREE.Group(); scene.add(this.root);
    this.mobs = new Map(); this.props = []; this.shake = 0; this.freeze = 0; this.tmp = [0, 0, 0]; this.lampAt = new THREE.Vector3();
    this.blobTex = softTex('fx/blob.png'); this.world = null; this.floor = null;

    this.heroId = 'hero'; this.hero = new PixelSprite('hero', { glow: 3.2 });
    this.heroShadow = this.shadow(1.2, 0.7);
    this.slash = new PixelSprite('slash', { lit: false, glow: 1.6 }); this.slash.group.visible = false;
    this.lantern = new THREE.PointLight(0xffb46a, LAMP, 17, 1.5);
    this.lantern.castShadow = true; this.lantern.shadow.mapSize.set(1024, 1024);
    this.lantern.shadow.bias = -0.004; this.lantern.shadow.normalBias = 0.03; this.lantern.shadow.radius = 4;
    this.lantern.shadow.camera.near = 0.1; this.lantern.shadow.camera.far = 18;
    this.lantern.shadow.autoUpdate = false; this.shadowTurn = 0;       // its shadows are redrawn every other frame: six views of the whole floor is the dearest thing on screen
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex('fx/halo.png'), color: 0xffb46a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.14 }));
    this.halo.scale.setScalar(3.2);
    this.root.add(this.hero.group, this.heroShadow, this.slash.group, this.lantern, this.halo);
    this.traps = new TrapView(this.root, sparks);
  }
  free(v) { v.sprite.dispose(); v.shadow.geometry.dispose(); v.shadow.material.dispose(); }      // a goat or companion of the last run, gone
  shadow(w, d) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false, opacity: 0.6 }));
    m.rotation.x = -Math.PI / 2; return m;
  }

  // What an adventurer holds shows in their hand: the sword they are drawn with, or the same figure with a club or a spear.
  // (Those sheets are fetched the first time somebody needs one.)
  dress(sprite, look, wield) {
    const base = look > 1 ? 'hero' + look : 'hero', blow = (WEAPONS[wield] || {}).blow, id = blow === 'bash' || blow === 'stab' ? `${base}_${blow}` : base;
    sprite.wants = id;
    if (hasSheet(id)) sprite.setSheet(id); else loadSprites([id]).then(() => { if (sprite.wants === id) sprite.setSheet(id); }).catch(() => {});
  }
  // ── a fresh run: the right colours for this adventurer ──
  begin(run) {
    const look = run.hero.look > 1 ? 'hero' + run.hero.look : 'hero';
    if (look !== this.heroId) { this.root.remove(this.hero.group); this.hero.dispose(); this.heroId = look; this.hero = new PixelSprite(look, { glow: 3.2 }); this.root.add(this.hero.group); }
    this.shake = 0; this.freeze = 0; this.attackT = 0; this.bashT = 0;
    for (const v of this.goats || []) { this.root.remove(v.sprite.group, v.shadow); this.free(v); }
    this.goats = (run.goats || []).map((g) => { const v = { sprite: new PixelSprite(g.coat, { glow: 0 }), shadow: this.shadow(1.2, 0.6), gone: 0 }; this.root.add(v.sprite.group, v.shadow); return v; });
    for (const v of this.mates || []) { this.root.remove(v.sprite.group, v.shadow, v.slash.group); this.free(v); v.slash.dispose(); }       // anyone who came along last time
    this.mates = (run.mates || []).map((c) => { const v = { sprite: new PixelSprite(c.look > 1 ? 'hero' + c.look : 'hero', { glow: 1.5 }), shadow: this.shadow(1.1, 0.65), attackT: 0, gone: 0, slash: new PixelSprite('slash', { lit: false, glow: 0.7 }) }; v.slash.group.visible = false; this.root.add(v.sprite.group, v.shadow, v.slash.group); return v; });
    this.dress(this.hero, run.hero.look, run.hero.wield); (run.mates || []).forEach((c, i) => this.dress(this.mates[i].sprite, c.look, c.wield));
    this.hero.mesh.rotation.z = 0; this.hero.face(1, true); this.hero.play('climb');
    playMusic('cave');
  }
  // ── a new floor: its scenery, the things on it, and whatever is living there now ──
  // Joined floors: the adventurer (and the party) come down the rope from the way out of the floor above, rather than
  // appearing at the top of the new one. dx, dy: from where they will stand to the foot of the rope's top, in this floor's terms.
  slideFrom(dx, dy) { this.slide = { dx, dy, t: 0, T: Math.min(1.6, 0.35 + Math.hypot(dx, dy) * 0.08) }; }
  slideOffset() { const s = this.slide; if (!s) return [0, 0]; const k = Math.min(1, s.t / s.T), left = 1 - k * k * (3 - 2 * k); return [s.dx * left, s.dy * left]; }
  slideStep(dt) { const s = this.slide; if (!s) return [0, 0]; const o = this.slideOffset(); s.t += dt; if (s.t >= s.T) this.slide = null; return o; }
  setFloor(world, run) {
    this.slide = null;
    const f = run.floor;
    this.world = world; this.floor = f;
    for (const v of this.mobs.values()) this.dropMob(v);
    this.mobs.clear();
    for (const p of this.props) { this.root.remove(p.sprite.group); p.sprite.dispose(); }
    for (const p of this.wanted || []) this.dropWanted(p);
    for (const w of this.webs || []) { this.root.remove(w.mesh); w.mesh.geometry.dispose(); w.mesh.material.map.dispose(); w.mesh.material.dispose(); }
    this.props = []; this.webs = []; this.wanted = [];
    for (const e of run.errands || []) if (e.type !== 'hunt' && e.state !== 'done') this.addWanted(e);
    f.stops.forEach((s, i) => {
      if (s.type === 'web') {                                // a curtain from floor to roof
        const tall = Math.max(2, (s.roof ?? s.y + 2) + 1 - s.y), light = world.spriteLight(s.x, s.y + tall / 2, this.tmp), k = 0.35 + 0.25 * Math.min(2, Math.max(light[0], light[1], light[2]));
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.25, tall), new THREE.MeshBasicMaterial({ map: webTexture(tall), transparent: true, depthWrite: false, color: new THREE.Color(k, k, k * 1.08), side: THREE.DoubleSide, forceSinglePass: true }));
        mesh.position.set(s.x, s.y + tall / 2, 0.35); mesh.visible = !run.done[i];
        this.root.add(mesh); this.webs.push({ stop: i, mesh });
        return;
      }
      const id = s.type === 'gather' ? (s.item === 'glowcap' ? 'glowcap' : 'vein') : PROP[s.type];
      if (!id) return;
      const sprite = new PixelSprite(id, { glow: id === 'fire' ? 3.2 : 2.2 }), y = s.type === 'cocoon' ? Math.ceil(s.y) : s.type === 'rest' ? s.y + 0.1 : s.y;
      sprite.group.position.set(s.x, y, s.type === 'fountain' ? -0.55 : -0.35);
      sprite.face(s.standAt[0] + 0.5 < s.x ? -1 : 1, true); sprite.setLight(world.spriteLight(s.x, y + 0.4, this.tmp));
      if (run.done[i]) sprite.play({ chest: 'open', treasure: 'open', cocoon: 'empty', gather: 'picked' }[s.type] || 'idle');
      this.root.add(sprite.group); this.props.push({ stop: i, type: s.type, sprite, x: s.x, y });
    });
    this.secretChests = secretsOf(f).map((secret, i) => {
      const c = secret.chest, state = run.secrets[i].state, sprite = new PixelSprite('chest', { glow: 2.2 });
      sprite.group.position.set(c.x, c.y, -0.35); sprite.setLight(world.spriteLight(c.x, c.y + 0.4, this.tmp));
      if (state === 'looted') sprite.play('open');
      world.secretWalls[i].visible = !(state === 'open' || state === 'looted');
      this.root.add(sprite.group); this.props.push({ stop: -1, type: 'secret', sprite, x: c.x, y: c.y }); return sprite;
    });
    this.traps.setFloor(world, run);
    for (const m of run.mobs) this.addMob(m);
  }
  // Something somebody in town has asked for: a picture that bobs in a soft light, or a person who waits.
  addWanted(e) {
    const p = { id: e.id, x: e.x, y: e.y, halo: new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex('fx/halo.png'), color: 0xffe08a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4 })) };
    p.halo.scale.setScalar(2.2); p.halo.position.set(e.x, e.y + 0.6, -0.1); this.root.add(p.halo);
    if (e.q.icon.startsWith('who:')) {
      p.sprite = new PixelSprite(e.q.icon.slice(4), { glow: 2 }); p.sprite.group.position.set(e.x, e.y, 0.02); p.sprite.setLight(this.world.spriteLight(e.x, e.y + 0.8, this.tmp)); this.root.add(p.sprite.group);
    } else {
      const cv = goodsCanvas(e.q.icon); if (!cv) { this.wanted.push(p); return; }
      const tex = new THREE.CanvasTexture(cv), size = cv.width / PX * 0.85; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
      p.mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide })); p.mesh.position.set(e.x, e.y + 0.55, 0.05); this.root.add(p.mesh);
    }
    this.wanted.push(p);
  }
  dropWanted(p) { this.root.remove(p.halo); p.halo.material.dispose(); if (p.sprite) { this.root.remove(p.sprite.group); p.sprite.dispose(); } if (p.mesh) { this.root.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.map.dispose(); p.mesh.material.dispose(); } }
  propFor(stop) { return this.props.find((p) => p.stop === stop); }
  addMob(m) {
    if (this.mobs.has(m.id)) return;
    const big = m.rank === 'boss';
    const sprite = new PixelSprite(m.kind, { glow: m.mind === 'bat' || m.mind === 'spider' ? 3 : m.kind === 'boss' ? 1.6 : m.mind === 'slime' ? 1.0 : m.kind === 'bossWisp' ? 0.8 : m.mind === 'wisp' ? 1.8 : 1.4 });
    const v = { sprite, kind: m.kind, shadow: null, thread: null, errand: !!m.errand };
    if (m.big) sprite.group.scale.setScalar(m.big);            // the one creature a quest is about is larger than its kind
    if (m.span) { v.shadow = this.shadow(m.r * 2.6, m.r * 1.3); this.root.add(v.shadow); }
    if (m.mind === 'spider') {
      v.thread = new THREE.Mesh(new THREE.BoxGeometry((big ? 2 : 1) / PX, 1, 1 / PX), new THREE.MeshBasicMaterial({ color: 0x8a86a0 }));
      v.thread.visible = false; this.root.add(v.thread);
    }
    sprite.group.position.set(m.x, m.y, big ? -0.25 : 0.1 + (m.id % 5) * 0.03);
    this.root.add(sprite.group); this.mobs.set(m.id, v);
  }
  dropMob(v) { this.root.remove(v.sprite.group); v.sprite.dispose(); if (v.shadow) { this.root.remove(v.shadow); v.shadow.geometry.dispose(); } if (v.thread) { this.root.remove(v.thread); v.thread.geometry.dispose(); } }

  // ── every frame: put everything where the simulation says it is ──
  frame(run, alpha, dt, t) {
    if (!this.world) return;
    const h = run.hero, mix = (a, b) => a + (b - a) * alpha, hero = this.hero;
    const [sox, soy] = this.slideStep(dt);                  // joined floors: still sliding down the rope from the floor above
    const hx = mix(h.px, h.x) + sox, hy = mix(h.py, h.y) + soy;
    this.heroBob = (this.heroBob || 0) + (this.world.bobAt(hx, hy) - (this.heroBob || 0)) * Math.min(1, dt * 12);      // standing on a rock that bobs
    hero.group.position.set(hx, hy + this.heroBob, 0); this.world.hero.x = hx; this.world.hero.y = hy;
    this.attackT = Math.max(0, this.attackT - dt);
    let anim = { walk: 'walk', climb: 'climb', fall: 'fall', guard: 'guard', idle: 'idle', cheer: 'cheer', retreat: 'walk', down: 'hurt', loot: 'work', reach: 'work', drink: 'work',
      gather: 'work', rest: 'idle', descend: 'climb', attack: 'attack', bash: 'attack', cut: 'attack', muse: 'idle', lifted: 'fall' }[h.state] || 'idle';
    if (h.state === 'lifted') { const at = this.liftAt || [hx, hy + 2.2]; hero.group.position.set(at[0], at[1] - 1.0, 0.4); }      // in the player's hand: wherever the pointer is, or just overhead
    if (h.state === 'bash') {                              // hammering at the cracked wall
      this.bashT -= dt;
      if (this.bashT <= 0) { this.bashT = 0.36; hero.play('attack', true); sfx('thud'); this.sparks.burst(hx + h.face * 0.8, hy + 0.9, 0.6, SPARK.stone, { count: 6, speed: 2 }); }
    } else if (this.attackT > 0) anim = 'attack';
    else if (h.hurt > 0.08 && h.state !== 'attack') anim = 'hurt';
    if (h.state === 'gather' && Math.random() < dt * 6) this.sparks.burst(hx + h.face * 0.7, hy + 0.4, 0.2, SPARK.teal, { count: 1, speed: 1.2, life: 0.4 });
    const lift = (h.state === 'climb' || h.state === 'descend') ? (run.floor.feats || []).find((f) => f.lift && f.x === Math.floor(h.x) && h.y > f.y + 0.3 && h.y < f.top - 0.2) : null;
    const whirled = !!lift && !lift.ride, riding = !!lift && !!lift.ride;       // carried by a whirlwind, or standing on a rock that rises and sinks: not climbing
    if (whirled || (lift && lift.bounce)) anim = 'fall'; else if (riding) anim = 'idle';
    if (lift && lift.bounce) { const k = (hy - lift.y) / (lift.top - lift.y); hero.group.position.y = lift.y + (lift.top - lift.y) * (1 - (1 - k) * (1 - k)); }      // fast off the cloud, slowing to the top
    if (this.slide && h.state !== 'lifted') anim = 'climb';
    if (anim !== 'attack' || hero.anim !== 'attack') hero.play(anim);
    const ladder = h.state === 'climb' || h.state === 'descend' || !!this.slide;
    hero.face(whirled ? (Math.sin(t * 14) > 0 ? 1 : -1) : riding ? h.face : ladder ? 1 : h.state === 'retreat' ? -h.face : h.face, ladder && !riding);
    if (whirled) hero.mesh.rotation.z = Math.sin(t * 9) * 0.5;
    else if (h.state === 'lifted') hero.mesh.rotation.z = Math.sin(t * 19) * 0.32;      // wriggling
    else hero.mesh.rotation.z += ((h.state === 'down' ? -Math.PI / 2 : 0) - hero.mesh.rotation.z) * Math.min(1, dt * 8);
    hero.flash = h.hurt > 0.14 ? 0.8 : 0;
    hero.update(dt);
    hero.setLight(this.world.spriteLight(hx, hy + 0.8, this.tmp));
    this.heroShadow.position.set(hx, (h.falling || h.dodge ? h.y - 0.3 : hy) + 0.02 + this.heroBob, 0);
    this.heroShadow.visible = !ladder && !h.falling && !h.leap;

    hero.group.updateMatrixWorld(true);
    const lp = hero.lightPixel(); hero.pixelToWorld(lp[0], lp[1], this.lampAt);
    const flicker = 1 + 0.05 * Math.sin(t * 11.3) + 0.035 * Math.sin(t * 17.7 + 1.3) + 0.03 * Math.sin(t * 5.1 + 0.4);
    this.lantern.position.set(this.lampAt.x, this.lampAt.y + 0.1, 0.55);
    this.lantern.intensity = LAMP * flicker * (h.state === 'down' ? 0.35 : 1) * (this.lampK ?? 1);      // lampK: outdoors, in daylight, the lantern hardly shows
    if (this.shadowTurn++ % 2 === 0) this.lantern.shadow.needsUpdate = true;
    this.halo.position.set(this.lampAt.x, this.lampAt.y, 0.3); this.halo.material.opacity = 0.14 * flicker;

    let lineUp = 1.9;                                      // companions trail behind the leader in a line, big ones with more room
    (run.goats || []).forEach((g, i) => {
      const v = this.goats[i]; if (!v) return;
      const pk = PETS[g.kind] || PETS.goat, room = pk.room || 1.4;
      let x = mix(g.px, g.x); const y = mix(g.py, g.y);
      if (!g.out) { const at = lineUp + room / 2; lineUp += room; if (!g.butt && g.state !== 'climb' && g.state !== 'fall' && Math.abs(g.y - run.hero.y) < 0.6) x = run.hero.x - (run.hero.face || 1) * at; }
      const s = v.sprite, ladder = g.state === 'climb'; if (g.out) v.gone += dt;
      const show = !g.out || v.gone < 1.6; s.group.visible = show; v.shadow.visible = show && !ladder && g.state !== 'fall'; if (!show) return;
      const off = g.out ? -g.face * v.gone * 3 : 0;          // hurt: it bolts back the way it came
      s.group.position.set(x + off, y + (pk.fly && !ladder ? 0.45 : 0), -0.3 - 0.05 * i); s.group.scale.setScalar(pk.size || 1);
      if (!g.out && (!g.kind || g.kind === 'goat') && Math.random() < dt / 28) { this.hud.float('Baah', x, y + 1.1, '#f4f0ff'); sfx('bleat'); }      // now and then, for no reason
      const pose = g.out || g.state === 'retreat' ? 'walk' : g.hurt > 0.08 ? 'hurt' : { walk: 'walk', climb: 'climb', fall: 'fall', attack: 'attack', cheer: 'cheer' }[g.state] || 'idle';
      s.play(pose); s.face(g.out || g.state === 'retreat' ? -g.face : g.face); s.flash = g.hurt > 0.14 ? 0.8 : 0; s.update(ladder && g.still ? 0 : dt);
      s.setLight(this.world.spriteLight(x, y + 0.5, this.tmp)); v.shadow.position.set(x + off, y + 0.02, 0.1);
    });
    // companions: in the leader's steps, or off fighting something of their own
    (run.mates || []).forEach((c, i) => {
      const v = this.mates[i]; if (!v) return;
      const s = v.sprite, x = mix(c.px, c.x) + sox, y = mix(c.py, c.y) + soy, ladder = c.state === 'climb' || !!this.slide;
      v.attackT = Math.max(0, v.attackT - dt); if (c.out) v.gone += dt;
      if (v.slash.group.visible) { v.slash.update(dt); if (v.slash.ended) v.slash.group.visible = false; }
      const show = !c.out || v.gone < 2.4;                   // someone out of it sits down, then makes their way back up
      s.group.visible = show; v.shadow.visible = show && !ladder && c.state !== 'fall';
      if (!show) return;
      s.group.position.set(x, y, -0.07 - 0.04 * i);
      let pose = { walk: 'walk', climb: 'climb', fall: 'fall', guard: 'guard', idle: 'idle', cheer: 'cheer', retreat: 'walk', down: 'hurt' }[c.state] || 'idle';
      if (v.attackT > 0) pose = 'attack'; else if (c.hurt > 0.08) pose = 'hurt';
      if (pose !== 'attack' || s.anim !== 'attack') s.play(pose);
      s.face(ladder ? 1 : c.state === 'retreat' ? -c.face : c.face, ladder);
      s.mesh.rotation.z += ((c.out ? -Math.PI / 2 : 0) - s.mesh.rotation.z) * Math.min(1, dt * 8);
      s.flash = c.hurt > 0.14 ? 0.8 : 0;
      s.update(ladder && c.still ? 0 : dt);
      s.setLight(this.world.spriteLight(x, y + 0.8, this.tmp));
      v.shadow.position.set(x, y + 0.02, -0.07);
    });
    if (this.slash.group.visible) { this.slash.update(dt); if (this.slash.ended) this.slash.group.visible = false; }

    for (const m of run.mobs) {
      const v = this.mobs.get(m.id); if (!v) continue;
      const s = v.sprite, mx = mix(m.px, m.x), my = mix(m.py, m.y), hop = m.hop ? Math.sin(Math.PI * m.hop) * 0.32 : 0;
      const bob = this.world.bobAt(mx, m.ground ?? my);
      s.group.position.x = mx; s.group.position.y = my + hop + bob;
      if (m.mind === 'bat') s.play(m.state === 'sleep' ? 'hang' : 'fly');
      else if (m.mind === 'boss') s.play(m.state === 'windup' ? 'windup' : m.state === 'leap' ? 'leap' : m.state === 'recover' ? 'slam' : 'idle');
      else if (m.mind === 'spider') s.play('idle');
      else if (m.mind === 'beetle') s.play(m.state === 'charge' ? 'charge' : m.state === 'windup' ? 'windup' : m.state === 'walk' ? 'walk' : 'idle');
      else if (POSE[m.mind]) s.play(POSE[m.mind][m.state] || REST[m.mind] || 'idle');
      else if (m.mind === 'sporeling') s.play(m.state === 'puff' ? 'puff' : m.awake ? 'walk' : 'idle');
      else s.play(m.hop ? 'hop' : 'idle');
      s.face(m.mind === 'bat' && m.state === 'sleep' ? 1 : m.face);
      s.flash = m.flash > 0 ? (run.many > 1 ? 0.35 : run.level.area && m.rank === 'boss' ? 0.3 : 0.85) : m.state === 'windup' || m.state === 'puff' || m.state === 'crouch' || m.state === 'spit' ? 0.1 + 0.1 * Math.sin(t * 30) : 0;      // a flicker warns of what is coming
      s.update(dt);
      s.setLight(this.world.spriteLight(mx, my + 0.4, this.tmp));
      if (v.shadow) { v.shadow.position.set(mx, m.ground + 0.02 + bob, s.group.position.z); const k = 1 - Math.min(0.6, (my + hop - m.ground) * 0.3); v.shadow.scale.set(k, k, 1); }
      if (v.thread) {
        v.thread.visible = m.state !== 'lurk';
        const len = Math.max(0.05, m.homeY + 0.2 - my);
        v.thread.scale.y = len; v.thread.position.set(mx, my + len / 2, s.group.position.z - 0.02);
      }
    }
    for (const p of this.props) {
      p.sprite.update(dt); p.sprite.group.position.y = p.y + this.world.bobAt(p.x, p.y);
      if (p.type === 'fountain' && Math.random() < dt * 5) this.sparks.burst(p.x, p.y + 0.75, -0.5, SPARK.heal, { count: 1, speed: 0.3, up: 0.9, gravity: -0.5, life: 0.9, spread: 0.5 });
    }
    for (const p of this.wanted || []) {
      p.halo.material.opacity = 0.34 + 0.1 * Math.sin(t * 2.6 + p.x);
      if (p.mesh) p.mesh.position.y = p.y + 0.55 + Math.round(Math.sin(t * 2.2 + p.x) * 1.4) / PX;
      if (p.sprite) { p.sprite.update(dt); p.sprite.face(hx < p.x ? -1 : 1); }
      if (Math.random() < dt * 2.5) this.sparks.burst(p.x, p.y + 0.6, 0.2, SPARK.gold, { count: 1, speed: 0.3, up: 0.6, gravity: -0.3, life: 0.9, spread: 0.6 });
    }
    for (const m of run.mobs) if (m.errand && Math.random() < dt * 5) this.sparks.burst(m.x, m.y + m.r, 0.25, SPARK.gold, { count: 1, speed: 0.4, up: 0.5, gravity: -0.3, life: 0.8, spread: m.r });
    this.traps.frame(run, mix, alpha, dt, t);
    // spore clouds hang in the air while they last
    for (const c of run.clouds) if (Math.random() < dt * 26) this.sparks.burst(c.x + (Math.random() - 0.5) * c.r * 1.6, c.y + (Math.random() - 0.5) * 1.6, 0.3, SPARK.spores, { count: 1, speed: 0.3, up: 0.25, gravity: -0.2, life: 1.0, spread: 0.2, size: 2 });
    this.shake = Math.max(0, this.shake - dt * 3.2); this.freeze = Math.max(0, this.freeze - dt);
  }

  // ── something happened ──  quiet: catching up, so change what is shown but make no fuss
  handle(e, run, quiet = false) {
    if (!this.world) return;
    const h = run.hero, hud = this.hud, sp = this.sparks, home = () => ({ x: h.x, y: h.y + 0.9, z: 0.1 });
    switch (e.type) {
      case 'spawn': { const m = run.mobs.find((q) => q.id === e.id); if (m) this.addMob(m); break; }
      case 'die': { const v = this.mobs.get(e.id); if (v) { this.dropMob(v); this.mobs.delete(e.id); } break; }
      case 'crumble': { const wall = this.world.secretWalls[e.which || 0]; if (wall) wall.visible = false; break; }      // while catching up, the floor on show may not be the one this happened on
      case 'quest': { const p = (this.wanted || []).find((q) => q.id === e.errand); if (p) { this.dropWanted(p); this.wanted.splice(this.wanted.indexOf(p), 1); } break; }
      case 'chest': { const p = e.which === 'secret' ? { sprite: this.secretChests[e.secret || 0] } : this.propFor(e.stop); if (p && p.sprite) p.sprite.play('open'); break; }
      case 'freed': { const p = this.propFor(e.stop); if (p) p.sprite.play('empty'); break; }
      case 'gather': { const p = this.propFor(e.stop); if (p) p.sprite.play('picked'); break; }
      case 'cut': { const w = (this.webs || []).find((q) => q.stop === e.stop); if (w) w.mesh.visible = false; break; }
    }
    if (quiet) return;
    switch (e.type) {
      case 'say': hud.say(e.text, e.who || 0); break;
      case 'swing': {
        this.attackT = 0.36; this.hero.play('attack', true); sfx('swing');
        this.slash.group.position.set(e.x + e.face * 0.35, e.y + 0.72, 0.25); this.slash.face(e.face, true); this.slash.play('sweep', true); this.slash.group.visible = true;
        break;
      }
      case 'hit': {
        const few = run.many > 1;                            // with everyone swinging at once, fewer sparks each, or they hide the fight
        if (!few || e.crit) sp.burst(e.x, e.y, 0.3, SPARK.white, { count: few ? 4 : e.crit ? 14 : 7, speed: 3.2, life: 0.35 });
        sp.burst(e.x, e.y, 0.3, SPARK[e.kind] || SPARK.white, { count: few ? 2 : 6, speed: 2.4 });
        hud.float(e.dmg + (e.weak ? '!' : ''), e.x, e.y + 0.3, e.poison ? '#8ae85a' : e.crit ? '#ff9a3a' : e.weak ? '#ffe36a' : e.resist ? '#9aa0b8' : '#ffffff', e.crit);
        sfx(e.crit ? 'crit' : e.weak ? 'weak' : 'hit'); if (!e.who && !e.sweep && !e.poison) this.freeze = e.crit ? 0.07 : 0.035; this.shake = Math.max(this.shake, e.crit ? 0.14 : 0.05);
        break;
      }
      case 'miss': sp.burst(e.x, e.y, 0.3, SPARK.dust, { count: 3, speed: 1.2, life: 0.3 }); break;
      case 'goatSwing': { const g = run.goats.find((q) => q.id === e.id), goat = !e.kind || e.kind === 'goat'; sfx(goat ? 'bleat' : e.how === 'fire' ? 'crit' : 'swing'); if (goat && g && Math.random() < 0.4) hud.float('Baah!', g.x, g.y + 1.2, '#ffffff'); if (e.how === 'fire') sp.burst(e.x + e.face * 2.2, e.y + 0.9, 0.3, SPARK.fire, { count: 26, speed: 3.4, life: 0.5, spread: 0.5 }); break; }
      case 'goatOut': hud.float(`${e.name} goes home to ${!e.kind || e.kind === 'goat' ? 'graze' : 'rest'}`, e.x, e.y + 1.5, '#ff8a6a'); sfx('bleat'); break;
      case 'mateSwing': { const v = this.mates[e.who - 1]; if (v) { v.attackT = 0.36; v.sprite.play('attack', true); sfx('swing'); if (e.face) { v.slash.group.position.set(e.x + e.face * 0.35, e.y + 0.72, 0.22); v.slash.face(e.face, true); v.slash.play('sweep', true); v.slash.group.visible = true; } } break; }
      case 'downed': hud.float(`${e.name} is down`, e.x, e.y + 2.0, '#ff8a6a', true); sp.burst(e.x, e.y + 0.6, 0.3, SPARK.dust, { count: 14, speed: 1.8, up: 0.8, life: 0.7 }); sfx('retreat'); this.shake = 0.2; break;
      case 'helpUp': hud.float(`${e.by} helps ${e.name} up, +${e.amount} ♥`, e.x, e.y + 2.0, '#92e56c'); sp.burst(e.x, e.y + 0.8, 0.3, SPARK.heal, { count: 20, speed: 1.6, up: 1.6, gravity: -0.6, life: 0.9, spread: 0.5 }); sfx('levelup'); break;
      case 'mateOut': hud.float(`${e.name} is out of it`, e.x, e.y + 2.0, '#ff8a6a'); sp.burst(e.x, e.y + 0.6, 0.3, SPARK.dust, { count: 12, speed: 1.6, up: 0.8, life: 0.7 }); sfx('retreat'); break;
      case 'slip': hud.float('slipped it', e.x, e.y + 0.6, '#9fe8d8'); sp.burst(e.x, e.y, 0.3, SPARK.dust, { count: 4, speed: 1.4, life: 0.3 }); break;
      case 'die': {
        const big = e.rank === 'boss', small = e.kind === 'slimelet';
        sp.burst(e.x, e.y, 0.3, SPARK[e.kind] || SPARK.white, { count: big ? 70 : run.many > 1 ? 8 : small ? 10 : 20, speed: big ? 6 : 3.4, life: big ? 1.1 : 0.7, spread: big ? 1.6 : 0.4, size: big ? 2 : 1 });
        sp.burst(e.x, e.y, 0.3, SPARK.gold, { count: Math.min(run.many > 1 && !big ? 3 : 14, e.gold * 2), speed: 3, up: 3.5, life: 2, home });
        if (e.gold) hud.float(`+${e.gold} ●`, e.x, e.y + 0.7, '#ffcb52');
        if (run.many > 1) hud.beaten(); if (run.many < 2 || big) hud.float(`+${Math.round(e.xp * 10) / 10} xp`, e.x, e.y + 1.15, '#92e56c');      // in a crowd the numbers would bury the fight: count them instead
        sfx(big ? 'crumble' : e.kind === 'bat' ? 'squeak' : 'pop'); setTimeout(() => sfx('coin'), 380);
        if (big) { this.shake = 0.5; playMusic('cave'); }
        break;
      }
      case 'hurt': if (e.crush) { hud.float(`Crushing blow! -${e.dmg}`, e.x, e.y + 2, '#ff3b4e', true); sp.burst(e.x, e.y - 0.3, 0.3, [3.0, 0.7, 0.3], { count: 26, speed: 4.2, up: 1.4, life: 0.7, spread: 0.5 }); sfx('slam'); sfx('hurt'); this.shake = Math.max(this.shake, 0.4); break; }
        hud.float(`-${e.dmg}`, e.x, e.y + 0.5, e.how === 'spores' ? '#b6f08a' : '#ff5a6e'); sp.burst(e.x, e.y - 0.3, 0.3, e.how === 'spores' ? SPARK.spores : [2.0, 0.4, 0.4], { count: 6, speed: 2.4 }); sfx('hurt'); this.shake = Math.max(this.shake, e.how === 'charge' ? 0.3 : 0.12); break;
      case 'lunge': sfx('squish'); break;
      case 'jump': sfx('jump'); break;
      case 'splash': sp.burst(e.x, e.y + 0.7, 0.4, SPARK.water, { count: 24, speed: 2.4, up: 3, life: 0.8, spread: 0.6 }); sfx('splash'); break;
      case 'trapSeen': hud.float('!', e.x, e.y + 1.5, '#ffe36a', true); sfx('notice'); break;
      case 'trapStir': sp.burst(e.x, e.y - 0.2, 0.3, SPARK.dust, { count: 10, speed: 0.8, up: -0.4, life: 0.7, spread: 0.6 }); sfx('crackle'); break;
      case 'trapHit': sp.burst(e.x, e.y + 0.6, 0.3, e.kind === 'flame' ? SPARK.fire : SPARK.steel, { count: 14, speed: 2.8 }); sfx({ spikes: 'clank', flame: 'flame', blade: 'blade' }[e.kind] || 'clank'); this.shake = Math.max(this.shake, 0.14); break;
      case 'plate': hud.float('click', e.x, e.y + 0.6, '#c8c4d8'); sfx('plate'); break;
      case 'smash': sp.burst(e.x, e.y + 0.3, 0.3, SPARK.stone, { count: 30, speed: 3.6, up: 1.8, life: 0.8, spread: 0.6, size: 2 }); sfx('slam'); this.shake = Math.max(this.shake, 0.25); break;
      case 'shot': sfx(e.kind === 'fire' ? 'flame' : e.kind === 'brick' ? 'swing' : 'dart'); break;
      case 'fizzle': sp.burst(e.x, e.y, 0.25, e.kind === 'fire' ? SPARK.fire : e.kind === 'brick' ? SPARK.golem : SPARK.steel, { count: e.kind === 'dart' ? 5 : 12, speed: 2 }); break;
      case 'block': sp.burst(e.x, e.y, 0.3, SPARK.steel, { count: 8, speed: 2.6, life: 0.3 }); hud.float('clang', e.x, e.y + 0.6, '#c8c4d8'); sfx('clank'); break;
      case 'shut': sfx('thud'); break;
      case 'tongue': sfx('web'); break;
      case 'leap': sfx('jump'); break;
      case 'fade': sp.burst(e.x, e.y, 0.3, SPARK.wisp, { count: 8, speed: 0.8, up: 0.5, gravity: -0.4, life: 0.8, spread: 0.4 }); sfx('fade'); break;
      case 'swoop': sfx('squeak'); break;
      case 'charge': sfx('swing'); break;
      case 'step': sfx('step'); break;
      case 'land': sp.burst(e.x, e.y + 0.05, 0.4, SPARK.dust, { count: 6 + e.fall * 3, speed: 1.6, up: 0.8, life: 0.5 }); sfx('land'); if (e.fall >= 3) this.shake = Math.max(this.shake, 0.16); break;
      case 'wake': sfx(e.rank === 'boss' ? 'roar' : { bat: 'squeak', spider: 'hiss', wasp: 'buzz', frog: 'croak', crab: 'clank', mimic: 'crackle', salamander: 'hiss', wisp: 'fade', golem: 'crackle' }[e.kind] || 'squish'); if (e.rank === 'boss') { playMusic('boss'); this.shake = 0.2; } break;
      case 'web': sp.burst(e.x, e.y, 0.3, SPARK.web, { count: 16, speed: 1.6, up: 0.4, life: 0.8 }); sfx('web'); break;
      case 'windup': sfx('windup'); break;
      case 'slam': sp.burst(e.x, e.y + 0.05, 0.4, SPARK.dust, { count: 26, speed: 4, up: 1.2, life: 0.6, spread: 1.6 }); sfx('slam'); this.shake = 0.42; break;
      case 'bossSplit': sp.burst(e.x, e.y + 0.8, 0.3, SPARK.white, { count: run.many > 1 ? 10 : 24, speed: 4 }); sfx('pop'); break;
      case 'cloud': sp.burst(e.x, e.y, 0.3, SPARK.spores, { count: 26, speed: 1.6, up: 0.4, gravity: 0, life: 1.4, spread: e.r, size: 2 }); sfx('hiss'); break;
      case 'smite': sp.burst(e.x, e.y, 0.4, [2.6, 0.7, 1.8], { count: 34, speed: 4.4, up: 1.2, life: 0.7, spread: 0.5, size: 2 }); hud.strike(e.x, e.y, e.dmg); sfx('slam'); this.shake = Math.max(this.shake, 0.22); break;      // the player's own hand comes down
      case 'heal': sp.burst(e.x, e.y + 0.8, 0.3, SPARK.heal, { count: 22, speed: 1.4, up: 2.2, gravity: -1, life: 1.1, spread: 0.7 }); hud.float(`+${e.amount} ♥`, e.x, e.y + 1.6, '#7dffb0'); sfx('heal'); break;
      case 'levelUp': {                                    // rare, so make a show of it
        sp.burst(e.x, e.y + 0.9, 0.3, SPARK.gold, { count: 40, speed: 3.4, up: 2.6, gravity: 2, life: 1.0 });
        const shells = [[2.6, 0.5, 1.4], [0.4, 2.4, 1.9], [2.6, 1.9, 0.4], [1.3, 0.7, 2.8], [0.5, 1.5, 2.8], [2.6, 0.9, 0.5], [0.6, 2.6, 0.9]];
        sp.onBang = () => sfx('bang');
        shells.slice(0, e.who ? 3 : 7).forEach((c, i) => setTimeout(() => { sp.firework(h.x, h.y, 0.4, c); sfx('whistle'); }, i * 330));
        hud.banner(e.who ? `${e.name}: LEVEL ${e.level}!` : `LEVEL ${e.level}!`); sfx('levelup'); this.shake = 0.2;
        break;
      }
      case 'crumble': {
        for (const [cx, cy] of e.cells) sp.burst(cx + 0.5, cy + 0.5, 0.5, SPARK.stone, { count: 26, speed: 3.4, up: 1.4, life: 0.9, spread: 0.9, size: 2 });
        sfx('crumble'); this.shake = 0.36; break;
      }
      case 'chest': {
        sp.burst(e.x, e.y + 0.6, 0.2, SPARK.gold, { count: e.which === 'treasure' ? 40 : e.which === 'secret' ? 22 : 12, speed: 3.6, up: 5, life: 2.4, home });
        hud.float(`+${e.gold} ●` + (e.gems ? `  +${e.gems} ◆` : ''), e.x, e.y + 1.2, '#ffcb52', e.which !== 'small'); sfx(e.which === 'small' ? 'coin' : 'chest');
        if (e.art) { hud.float(`Artefact: ${e.art}`, e.x, e.y + 2.2, '#9af0ff', true); sfx('chime'); }      // an old thing for a collector in the village
        break;
      }
      case 'gather': sp.burst(e.x, e.y + 0.4, 0.2, e.item === 'glowcap' ? SPARK.teal : SPARK.cyan, { count: 12, speed: 2.4, up: 3, life: 1.6, home }); hud.float(`+${e.amount} ${e.item}`, e.x, e.y + 1.1, '#9fe8d8'); sfx('coin'); break;
      case 'freed': sp.burst(e.x, e.y, -0.2, SPARK.moth, { count: 10, speed: 0.8, up: 1.8, gravity: -1.5, life: 2.2, spread: 0.3 }); sfx('chime'); break;
      case 'quest': {
        sp.burst(e.x, e.y + 0.7, 0.3, SPARK.gold, { count: 26, speed: 2.4, up: 2.4, life: 1.1, spread: 0.4 });
        hud.float(e.kind === 'hunt' ? `${e.thing} beaten` : e.kind === 'rescue' ? `Found the ${e.thing}` : `${e.thing}${e.n > 1 ? ` ${e.got}/${e.n}` : ''}`, e.x, e.y + 1.9, '#ffe36a', true); sfx('chime'); setTimeout(() => sfx('coin'), 160);
        break;
      }
      case 'rise': sp.burst(e.x, e.y + 0.9, 0.3, SPARK.fire, { count: 40, speed: 2.6, up: 2.6, gravity: -1, life: 1.2, spread: 0.5 }); hud.float(`Back on their feet, +${e.amount} ♥`, e.x, e.y + 2.0, '#ffcb52', true); sfx('levelup'); this.shake = 0.2; break;
      case 'warn': hud.warn(); sfx('warn'); break;
      case 'equip': { const c = e.who ? (run.mates || [])[e.who - 1] : run.hero, v = e.who ? this.mates[e.who - 1] : null; if (c && (v || !e.who)) this.dress(v ? v.sprite : this.hero, c.look, e.weapon); }
        hud.float(WEAPONS[e.weapon].short, e.x, e.y + 2.0, '#8fd0ff'); sp.burst(e.x, e.y + 1.0, 0.2, SPARK.white, { count: 5, speed: 1.4, life: 0.3 }); sfx('click'); break;
      case 'learned': hud.float(`Knows ${CREATURE[e.kind] || e.kind} now`, e.x, e.y + 2.3, '#b6f08a'); sp.burst(e.x, e.y + 1.4, 0.2, SPARK.teal, { count: 16, speed: 1.6, up: 1.6, gravity: -0.5, life: 1.0 }); sfx('chime'); break;
      case 'full': hud.float(e.lost ? `Pack full: left ${e.lost} ${e.what === 'gold' ? '●' : e.what === 'gems' ? '◆' : e.item}` : 'Pack full', e.x, e.y + 2.0, '#ff8a6a'); sfx('thud'); break;
      case 'tipped': hud.float(`Tipped out ${e.amount} ${e.item}`, e.x, e.y + 1.7, '#9aa0b8'); break;
      case 'cut': sp.burst(e.x, e.y + 1.2, 0.3, SPARK.web, { count: 22, speed: 2.2, up: 0.6, life: 0.9, spread: 0.5 }); sfx('swing'); break;
    }
  }
}
