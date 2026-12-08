// The town window: the hub of the game. Shows the island, who is at home and who is out, and
// lets the player hire adventurers and send them into dungeons. The game itself is kept by the
// desktop app; this window only shows it and passes on what the player asks for.
import * as THREE from 'three';
import { buildTown, YAW } from './town.js';
import { buildTavernInside } from './tavern.js';
import { loadSprites, PixelSprite } from './sprite.js';
import { softTex } from './assets.js';
import { Sparks } from './fx.js';
import { Lens } from './post.js';
import { Governor } from './pace.js';
import { Hud, drawText, textWidth, wrapText, drawIcon, drawSlot } from './hud.js';
import { DUNGEONS, sizeFeel } from './levels.js';
import { PITCHES, POSTER_STYLE, STRENGTHS } from './game/posters.js';
import { ASSETS } from './assets.js';
import { webDesk } from './webdesk.js';
import { VOICE_LINES, tongue } from './sim/barks.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { Game, moodOf, moodWord, shopList, plansFor, planIndex, MORALE, LOOKS, HEALTH, isDrunk } from './game/state.js';
import { BUILDINGS, ACTIVITIES, BREW, describe, findsWorth } from './game/buildings.js';
import { heroStats, heroPower, MOBS } from './sim/run.js';
import { WEAPONS, PACKS, KNOW_AT, CREATURE, STYLES, KIN } from './sim/gear.js';

window.addEventListener('error', (e) => console.error('page error:', e.message));
window.addEventListener('unhandledrejection', (e) => console.error('page error:', e.reason && (e.reason.stack || e.reason)));

const params = new URLSearchParams(location.search);
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), rad = THREE.MathUtils.degToRad;
const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

// Opened in a plain browser there is no desktop app behind the window, so show a sample town.
const sample = {
  now: Date.now(), gold: 125, gems: 1, fame: 8, materials: { glowcap: 3 }, runs: [], away: [], watching: [],
  heroes: [Game.fit({ id: 1, name: 'Wren', look: 1, voice: 'chatty', traits: ['Kind', 'Curious'], level: 1, xp: 18, runId: null, repeat: null, doing: null, kit: { atk: 1 }, owned: ['sword', 'club'], weapons: ['sword', 'club'], knows: { slime: 4, bat: 1 }, morale: 52 }, Date.now())],
  built: { tavern: true, smith: true, park: true }, clears: { 1: { best: { letter: 'A', total: 86 }, count: 1, lastTime: 69 } }, settings: { nudges: true, notify: false, muted: true }, hire: { cost: 80, beds: 2, ok: true, why: '' },
};
const nothing = async () => null;
const desk = params.has('sample') ? { state: async () => sample, onChange() {}, send: nothing, watch: nothing, hire: nothing, repeat: nothing, setting: nothing, awaySeen: nothing, act: nothing } : (window.desk || webDesk());

// ── the picture ──
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = Number(params.get('exposure') || 1.15);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0818);
const FOV = 20, PITCH = rad(36);
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 5, 400);

await loadSprites([...Array.from({ length: LOOKS }, (_, i) => (i ? 'hero' + (i + 1) : 'hero')), 'door', 'window', 'sign', 'fire', 'keeper']);
const spriteOf = (look) => (look > 1 ? 'hero' + look : 'hero');
const portraits = {};                 // the same sprite sheets as flat pictures, for the posters
for (let look = 1; look <= LOOKS; look++) { const img = new Image(); img.src = `${ASSETS}sprites/${spriteOf(look)}.png`; portraits[look] = img; }
const town = buildTown();
const inside = buildTavernInside();
scene.add(town.group, inside.group);
let place = params.get('place') === 'inside' ? 'inside' : 'outside', fade = 0;      // which of the two you are looking at
const sitesNow = () => (place === 'inside' ? inside.sites : town.sites);
function go(where) { place = where; fade = 1; chosen = null; hover = null; pan.set(0, 0, 0); zoomTo = 1; sfx('thud'); }
const lens = new Lens(renderer, { flat: true }), governor = new Governor(renderer, lens);
const sparks = new Sparks(scene);
const blobTex = softTex('fx/blob.png');

let state = await desk.state();
if (state.settings.muted || params.has('mute')) setMuted(true);

let chosen = null, hover = null;
let potGold = state.gold;                    // what is in the pot: it only goes up when someone walks back into town with it
const pour = () => { if (state.gold > potGold) { potGold = state.gold; sfx('chest'); sparks.burst(town.pot.x, town.pot.y + 0.4, town.pot.z, [2.4, 1.7, 0.4], { count: 26, speed: 2.6, up: 3.2, life: 1.2 }); } };
const powerOf = (h) => heroPower({ ...h, mood: moodOf(h) }) - (isDrunk(h, Date.now()) ? 1 : 0);        // their power as it stands: morale, drink and all
const free = (h, now) => !h.runId && !(h.doing && h.doing.until > now && h.doing.what !== 'rest') && h.morale >= MORALE.spent;      // anyone not busy may be sent, however hurt

// ── adventurers standing about, leaving and coming home ──
const TAVERN_TALK = ['Good stew tonight.', 'My boots are finally dry.', 'Any work going?', 'Best fire for miles.', 'I could sleep for a week.', 'Who snores? Somebody snores.'];
const HOME_AGAIN = { won: ['Back in one piece.', 'That went well.', 'Told you I would be back.'], failed: ['Do not ask.', 'I need a bed. Now.'], retreat: ['Good call, pulling me out.', 'Another day, then.'] };
const actors = new Map(), lightBuf = [0, 0, 0], noLight = [0, 0, 0];
// Left to themselves, adventurers wander off to wherever suits them: a walk from town.strolls, or a building if it has been built.
const LIKES = {
  quiet: ['pond', 'trail5', 'green'], chatty: ['trader', 'park'], funny: ['park', 'trail2'], dark: ['mine', 'trail3'], angry: ['road', 'smith', 'trail4'],
  scared: [], neurotic: ['library', 'trail1'], optimistic: ['park', 'trail2', 'pond'], rigid: ['road', 'armourer', 'trail1'], depressed: ['pond', 'mine'],
};
const AT_PLACE = { pond: ['Peaceful.', 'I like the water.'], mine: ['Who boarded this up? And why?', 'Something is down there.'], road: ['Nobody coming. Good.', 'Long road.'], park: ['Hello, cat.', 'Lovely evening.'],
  library: ['So many books.'], smith: ['That edge wants work.'], trader: ['How much? For that?'], green: ['The light is good here.'], armourer: ['Solid work, that.'] };
function wanderTo(a, hero) {
  const likes = (LIKES[hero.voice] || []).filter((k) => town.strolls[k] || (state.built && state.built[k] && town.places[k]));
  if (!likes.length) return false;
  const where = likes[Math.floor(Math.random() * likes.length)], out = town.strolls[where] ? town.strolls[where].map((p) => p.slice()) : [town.hub.slice(), town.places[where].slice()];
  a.roam = { where, back: out.slice(0, -1).reverse() }; a.way = out; a.mode = 'walking'; a.wait = 12 + Math.random() * 16;
  return true;
}
const right = new THREE.Vector3(Math.cos(YAW), 0, -Math.sin(YAW));        // which way is "right" on screen, on the ground
function freeSpot(but) {
  const taken = [...actors.values()].filter((a) => a !== but && a.spot !== undefined).map((a) => a.spot);
  const open = town.spots.map((s, i) => i).filter((i) => !taken.includes(i));
  return open.length ? open[Math.floor(Math.random() * open.length)] : 0;
}
function makeActor(hero, arriving) {
  const sprite = new PixelSprite(spriteOf(hero.look), { glow: 3 });
  sprite.group.rotation.set(-0.3, YAW, 0, 'YXZ');                          // faces the camera, leaning back a little
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.5 }));
  shadow.rotation.x = -Math.PI / 2;
  const a = { id: hero.id, sprite, shadow, x: 0, z: 0, way: [], mode: 'home', spot: undefined, wait: 4 + Math.random() * 8, line: null, hidden: false };
  a.spot = freeSpot(a);
  if (hero.runId) { a.mode = 'away'; a.hidden = true; [a.x, a.z] = town.wayToCave[3]; const r = state.runs.find((q) => q.id === hero.runId); a.dungeon = r ? r.levelId : 1; }
  else if (arriving) { [a.x, a.z] = town.roadIn[0]; a.way = [...town.roadIn.slice(1).map((p) => p.slice()), town.spots[a.spot]]; a.mode = 'walking'; }      // new arrivals come up the road
  else [a.x, a.z] = town.spots[a.spot];
  scene.add(sprite.group, shadow); actors.set(hero.id, a);
  return a;
}
function say(a, words) {                        // in their own tongue: orcs and goblins clip it, skeletons say it backwards
  const hero = state.heroes.find((h) => h.id === a.id), text = hero ? tongue(hero.kin, words, hero.name) : words;
  a.line = { text, lines: wrapText(text, 120), age: 0, hold: Math.max(2.4, 1.2 + text.length * 0.06) };
}
function sync(first) {
  for (const hero of state.heroes) {
    const a = actors.get(hero.id) || makeActor(hero, !first);
    if (hero.runId && (a.mode === 'home' || a.mode === 'walking')) {            // setting off
      const r = state.runs.find((q) => q.id === hero.runId); a.dungeon = r ? r.levelId : 1;
      a.mode = 'leaving'; a.roam = null; a.post = null; a.way = (town.ways[a.dungeon] || town.wayToCave).map((p) => p.slice());
    } else if (!hero.runId && (a.mode === 'away' || a.mode === 'leaving')) {    // home again, from whichever mouth they went in by
      const way = town.ways[a.dungeon] || town.wayToCave;
      a.hidden = false; a.mode = 'walking'; [a.x, a.z] = way[way.length - 1];
      a.spot = freeSpot(a); a.way = [...way.slice(0, -1).reverse().map((p) => p.slice()), town.spots[a.spot]]; a.carrying = true; a.roam = null;      // what they found goes in the pot when they get in
      const pool = HOME_AGAIN[(hero.last && hero.last.kind) || 'won']; say(a, pool[Math.floor(Math.random() * pool.length)]);
    }
  }
}
function moveActors(dt) {
  for (const a of actors.values()) {
    const s = a.sprite;
    if (a.way.length) {
      const [tx, tz] = a.way[0], dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), step = 1.7 * dt;
      if (d <= step) { a.x = tx; a.z = tz; a.way.shift(); if (!a.way.length) { if (a.mode === 'leaving') { a.mode = 'away'; a.hidden = true; } else { a.mode = 'home'; if (a.carrying) { a.carrying = false; pour(); } if (a.roam && a.roam.done) a.roam = null; } } }
      else { a.x += dx / d * step; a.z += dz / d * step; s.face(dx * right.x + dz * right.z >= 0 ? 1 : -1); }
      s.play('walk');
    } else {
      s.play('idle');
      if (a.mode === 'home' && !a.post) {                                    // now and then, wander or say something
        a.wait -= dt;
        const hero = state.heroes.find((h) => h.id === a.id), idle = hero && !(hero.doing && hero.doing.until > Date.now());
        if (a.wait <= 0 && a.roam) {                                         // been out long enough: say something, then home again
          if (!a.roam.said && AT_PLACE[a.roam.where] && Math.random() < 0.7) { a.roam.said = true; a.wait = 5; const pool = AT_PLACE[a.roam.where]; say(a, pool[Math.floor(Math.random() * pool.length)]); }
          else { a.spot = freeSpot(a); a.way = [...a.roam.back, town.spots[a.spot]]; a.roam.done = true; a.mode = 'walking'; a.wait = 8 + Math.random() * 10; }
        } else if (a.wait <= 0) {
          a.wait = 7 + Math.random() * 10;
          if (idle && Math.random() < 0.45 && wanderTo(a, hero)) { /* off they go */ }
          else if (Math.random() < 0.5) { a.spot = freeSpot(a); a.way = [town.spots[a.spot]]; a.mode = 'walking'; }
          else { const hero = state.heroes.find((h) => h.id === a.id), own = hero && VOICE_LINES[hero.voice] && VOICE_LINES[hero.voice].idle, pool = own && Math.random() < 0.6 ? own : TAVERN_TALK; say(a, pool[Math.floor(Math.random() * pool.length)]); }
        }
      }
    }
    // indoors you see whoever is at home, each at their usual place by the fire or a table
    const home = a.mode === 'home' || (a.mode === 'walking' && !a.hidden), who = state.heroes.find((h) => h.id === a.id), n = Math.max(0, state.heroes.indexOf(who));
    const d = who && who.doing && who.doing.until > Date.now() ? who.doing : null, at = d && ACTIVITIES[d.what] ? ACTIVITIES[d.what].at : null, out = at && at !== 'tavern' && town.places[at] ? at : null;
    // off to a building for their time off, and back again after
    if (out && a.post !== out && a.mode === 'home') { a.post = out; a.way = [town.places[out].slice()]; a.mode = 'walking'; }
    else if (!out && a.post && a.mode === 'home') { a.post = null; a.spot = freeSpot(a); a.way = [town.spots[a.spot]]; a.mode = 'walking'; }
    const abed = !!d && d.what === 'rest' && home, atBar = !!d && d.what === 'drink' && home, indoors = place === 'inside';
    const [ix, iz] = abed ? inside.beds[n % inside.beds.length] : atBar ? inside.bar[n % inside.bar.length] : inside.spots[a.spot % inside.spots.length];
    a.sx = indoors ? ix : a.x; a.sz = indoors ? iz : a.z; a.shown = indoors ? home && !a.post && !a.roam : !a.hidden && !abed && !atBar;       // someone in bed or at the bar is not out in the yard
    if (indoors && home) s.play(abed ? 'hurt' : 'idle');
    const lying = indoors && abed;                           // flat on the bed, head to the pillow
    if (lying) { s.group.rotation.set(-1.15, 0, 0, 'YXZ'); s.mesh.rotation.z = Math.PI / 2; } else { s.group.rotation.set(-0.3, YAW, 0, 'YXZ'); s.mesh.rotation.z = 0; }
    if (lying && Math.random() < dt * 2.2) sparks.burst(ix - 0.8, 1.0, iz, [0.5, 2.2, 1.2], { count: 1, speed: 0.25, up: 0.8, gravity: -0.4, life: 1.3, spread: 0.5 });      // mending
    if (!indoors && a.shown) s.setLight(town.spriteLight(a.sx, 0.8, a.sz, lightBuf)); else if (indoors) s.setLight(noLight);      // out of doors they stand in the stored lamplight
    s.group.visible = a.shown; a.shadow.visible = a.shown && !lying;
    s.group.position.set(a.sx, lying ? 0.68 : 0, a.sz); a.shadow.position.set(a.sx, 0.03, a.sz);
    s.update(dt);
    if (a.line) { a.line.age += dt; if (a.line.age > a.line.hold) a.line = null; }
  }
}

// ── camera: the wheel zooms, dragging slides the view ──
const VIEW = town.view;                       // how much of the island is in sight, top to bottom, before any zooming
let zoom = Number(params.get('zoom') || 1), zoomTo = zoom, drag = null;
const pan = new THREE.Vector3(), v3 = new THREE.Vector3(), mouse = { x: 0, y: 0, cx: -1, cy: -1 };
function placeCamera(t) {
  zoom += (zoomTo - zoom) * 0.12;
  const indoors = place === 'inside', centre = indoors ? inside.centre : town.centre;
  const viewH = (indoors ? Math.max(10.5, 15.5 / camera.aspect) : Math.max(VIEW, VIEW * 1.8 / camera.aspect)) / zoom, dist = viewH / (2 * Math.tan(rad(FOV / 2)));
  const tx = centre.x + (indoors ? 0 : pan.x) + mouse.x * 0.4, tz = centre.z + (indoors ? 0 : pan.z) - mouse.y * 0.4;
  camera.position.set(tx + Math.sin(YAW) * Math.cos(PITCH) * dist, Math.sin(PITCH) * dist + Math.sin(t * 0.2) * 0.1, tz + Math.cos(YAW) * Math.cos(PITCH) * dist);
  camera.lookAt(tx, 0.6, tz); camera.updateMatrixWorld();
}
const project = (x, y, z) => { v3.set(x, y, z).project(camera); return [(v3.x * 0.5 + 0.5) * window.innerWidth, (-v3.y * 0.5 + 0.5) * window.innerHeight]; };
function siteUnder(cx, cy) {
  let best = null, bd = Infinity;
  for (const s of sitesNow()) {
    const p = project(s.at.x, s.at.y, s.at.z), edge = project(s.at.x + right.x * s.reach, s.at.y, s.at.z + right.z * s.reach), r = Math.abs(edge[0] - p[0]);
    const d = Math.hypot(cx - p[0], (cy - p[1]) * 1.3);
    if (d < r && d < bd) { bd = d; best = s; }
  }
  return best;
}

// ── lettering over the picture ──
class TownHud extends Hud {
  tag(text, sx, sy, color = '#f4f0ff') { const w = textWidth(text); this.ctx.fillStyle = 'rgba(12,8,26,0.72)'; this.ctx.fillRect(sx - w / 2 - 4, sy - 3, w + 8, 13); drawText(this.ctx, text, Math.round(sx - w / 2), sy, color); }
  drawTown(dt, view) {
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height, z = this.zoom, s = view.state, now = view.now;
    const at = (x, y, zz) => { const p = project(x, y, zz); return [Math.round(p[0] / z), Math.round(p[1] / z)]; };
    this.time += dt; c.clearRect(0, 0, W, H); this.buttons = []; this.pot = view.pot;

    // name tags on places: the two that matter always, the rest when pointed at or chosen
    for (const site of sitesNow()) {
      if (!(site.id === 'tavern' || site.dungeon || site.id === 'board' || site.id === 'door' || site.id === 'pot' || (site.building && (s.built || {})[site.building]) || site === view.hover || site === view.chosen)) continue;
      const [sx, sy] = at(site.at.x, site.at.y + (site.id === 'tavern' ? 4.2 : site.plot || place === 'inside' ? 1.4 : 2.2), site.at.z);
      const rated = site.dungeon && DUNGEONS[site.dungeon].power;
      this.tag(rated ? `${site.name}  ${rated[0]}-${rated[1]}` : site.id === 'pot' ? `● ${view.pot}` : site.name, sx, sy, site === view.chosen ? '#fff2a8' : site === view.hover ? '#ffffff' : '#cfc8e8');
    }
    // what people are saying
    for (const a of actors.values()) {
      if (!a.line || !a.shown) continue;
      const b = a.line, shown = Math.floor(b.age * 34); let left = shown;
      const bw = Math.max(...b.lines.map((l) => textWidth(l))) + 10, bh = b.lines.length * 10 + 7, [hx, hy] = at(a.sx, 2.1, a.sz);
      const bx = Math.max(3, Math.min(W - bw - 3, hx - Math.round(bw / 2))), by = Math.max(3, hy - bh - 5);
      c.fillStyle = '#17111f'; c.fillRect(bx - 1, by, bw + 2, bh); c.fillRect(bx, by - 1, bw, bh + 2);
      c.fillStyle = '#f6f0df'; c.fillRect(bx, by, bw, bh); c.fillRect(hx, by + bh, 3, 2);
      b.lines.forEach((line, i) => { drawText(c, line.slice(0, Math.max(0, left)), bx + 5, by + 5 + i * 10, '#2a2038', 1, false); left -= line.length + 1; });
    }

    // what you own
    drawText(c, `● ${view.pot}   ◆ ${s.gems}   ★ ${s.fame}`, 8, 8, '#ffcb52');
    if (s.gold > view.pot) drawText(c, `+${s.gold - view.pot} on its way home`, 8 + textWidth(`● ${view.pot}   ◆ ${s.gems}   ★ ${s.fame}`) + 10, 8, '#b9a458');
    const mats = Object.entries(s.materials).map(([k, v]) => `${v} ${k}`).join(', ');
    if (mats) drawText(c, mats, 8, 20, '#9fe8d8');

    // who you have
    let y = 38;
    drawText(c, `Adventurers  ${s.heroes.length}/${s.hire.beds}`, 8, y, '#cfc8e8'); y += 13;
    for (const h of s.heroes) {
      const runRec = s.runs.find((r) => r.id === h.runId), d = h.doing && h.doing.until > now ? h.doing : null;
      c.fillStyle = 'rgba(12,8,26,0.62)'; c.fillRect(6, y - 3, 180, 72);
      drawText(c, h.name, 10, y, '#ffffff'); if (h.last || h === s.heroes[0]) drawText(c, h.voice, 10 + textWidth(h.name) + 7, y, '#8f88aa');      // you learn what kind of talker they are by hearing them
      const pw = `Power ${powerOf(h)}`; drawText(c, pw, 182 - textWidth(pw), y, '#ffb86a');
      this.levelGauge(10, y + 11, { level: h.level, xp: h.xp, xpFrom: xpFrom(h.level), xpNext: xpFrom(h.level + 1) }, 0);
      // health: as it is down in the dungeon, or as it mends at home
      const full = runRec && runRec.status ? runRec.status.hpMax : heroStats(h.level, h.traits, h.kit, moodOf(h)).hpMax, hp = runRec && runRec.status ? Math.max(0, runRec.status.hp) : Math.round(full * (h.health ?? 1)), mending = !runRec && (h.health ?? 1) < 0.995;
      drawText(c, '♥', 10, y + 22, '#ff5a6e'); c.fillStyle = 'rgba(8,4,16,0.85)'; c.fillRect(20, y + 21, 52, 9); c.fillStyle = '#4a2130'; c.fillRect(21, y + 22, 50, 7);
      c.fillStyle = hp / full < 0.35 ? '#ff8a3a' : '#ff5a6e'; c.fillRect(21, y + 22, Math.round(50 * hp / full), 7); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(21, y + 22, Math.round(50 * hp / full), 2);
      drawText(c, `${hp}/${full}`, 76, y + 22, '#ff9aa8'); if (mending && Math.floor(this.time * 2) % 2) drawText(c, '+', 78 + textWidth(`${hp}/${full}`), y + 22, '#7dffb0');
      this.moraleBar(10, y + 33, h);
      let status = 'At the tavern', color = '#9fe8d8';
      if (runRec) { const t = Math.max(0, (now - runRec.startedAt) / 1000); status = t > 0 ? `${DUNGEONS[runRec.levelId].name}  ${runRec.status && runRec.status.floors > 1 ? `${runRec.status.floor}/${runRec.status.floors}  ` : ''}${clock(t)}` : 'Getting ready'; color = '#ffcb52'; }
      else if (d) { status = `${d.why === 'patch' ? 'Being patched up' : d.why === 'mend' ? 'Recuperating' : (ACTIVITIES[d.what] || ACTIVITIES.rest).doing}  ${clock((d.until - now) / 1000)}`; color = '#c98bff'; }
      else if (h.morale < MORALE.spent) { status = 'Worn out'; color = '#ff8a8a'; }
      else if (mending) { status = 'Recuperating'; color = '#7dffb0'; }
      if (!runRec && isDrunk(h, now)) status += `  drunk ${clock((h.drunkUntil - now) / 1000)}`;
      drawText(c, status, 10, y + 44, color);
      let bx = 10;
      if (runRec) bx += this.button(`watch:${runRec.id}`, 'Watch', bx, y + 54) + 3;
      else if (free(h, now)) bx += this.button(`pick:${h.id}`, 'Send', bx, y + 54) + 3;
      bx += this.button(`sheet:${h.id}`, 'Kit', bx, y + 54) + 3;
      if (s.clears[1]) this.button(`repeat:${h.id}`, h.repeat ? 'Repeat on' : 'Repeat off', bx, y + 54, h.repeat ? { fill: 'rgba(40,90,60,0.9)', edge: '#7fd857', color: '#eaffdc' } : undefined);
      y += 77;
    }

    // the card for whatever is chosen
    if (view.chosen && view.chosen.id === 'board') this.posters(s, W, H);
    else if (view.chosen && view.chosen.id === 'sheet') this.sheet(view.chosen, s, now, W, H);
    else if (view.chosen && view.chosen.id === 'where') this.chooser(view.chosen, s, now, W, H);
    else if (view.chosen) this.card(view.chosen, s, now, W, H, view);
    // news from while the game was closed
    if (s.away.length) {
      const w = 230, h = 44 + s.away.length * 22, x = Math.round((W - w) / 2), yy = Math.round((H - h) / 2) - 10;
      this.panel(x, yy, w, h);
      drawText(c, 'While you were away', x + Math.round((w - textWidth('While you were away')) / 2), yy + 10, '#3d2c22', 1, false);
      s.away.forEach((a, i) => {
        const trips = a.trips > 1 ? `${a.trips} trips` : 'one trip', best = a.best ? `, best grade ${a.best}` : '';
        drawText(c, `${a.heroName}: ${trips}${best}`, x + 12, yy + 26 + i * 22, '#3d2c22', 1, false);
        drawText(c, `+${a.gold} ●   +${a.fame} ★` + (a.levelUp ? `   now level ${a.level}!` : '') + (a.failed ? '   limped home' : ''), x + 12, yy + 36 + i * 22, '#7a5a3a', 1, false);
      });
      this.button('awayok', 'Good', x + Math.round((w - 32) / 2), yy + h - 17, { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' });
    } else if (s.settings.notify === null && s.heroes.length && window.desk && window.desk.state) {
      const w = 222, x = W - w - 8, yy = 26;
      this.panel(x, yy, w, 42);
      drawText(c, 'Tell you when adventurers come home?', x + 8, yy + 8, '#3d2c22', 1, false);
      const bw = this.button('notify:yes', 'Yes, notify me', x + 8, yy + 23, { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' });
      this.button('notify:no', 'No', x + 14 + bw, yy + 23, { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' });
    }
    // minimised runs: a box of facts each, down the right-hand side, with the adventurer on a progress bar
    let my = Math.round(miniTop / z);
    for (const [id] of minis) {
      const rec = s.runs.find((r) => r.id === id), hero = rec ? s.heroes.find((q) => q.id === rec.heroId) : s.heroes.find((q) => q.last && q.last.runId === id), bw = 158, bx0 = W - bw - 4, st = rec && rec.status;
      c.fillStyle = '#5a4c86'; c.fillRect(bx0 - 1, my - 1, bw + 2, 62); c.fillStyle = 'rgba(14,9,28,0.92)'; c.fillRect(bx0, my, bw, 60);
      if (rec && hero) {
        const L = DUNGEONS[rec.levelId], t = Math.max(0, (now - rec.startedAt) / 1000), hp = st ? Math.max(0, st.hp) : 0, full = st ? st.hpMax : 1, prog = st ? Math.min(1, st.progress || 0) : 0, tw = bw - 30;
        drawText(c, hero.name, bx0 + 5, my + 4, '#ffffff'); drawText(c, L.name, bx0 + bw - 5 - textWidth(L.name), my + 4, '#9fe8d8');
        drawText(c, '♥', bx0 + 5, my + 15, '#ff5a6e'); c.fillStyle = '#4a2130'; c.fillRect(bx0 + 15, my + 15, 44, 7); c.fillStyle = hp / full < 0.35 ? '#ff8a3a' : '#ff5a6e'; c.fillRect(bx0 + 15, my + 15, Math.round(44 * hp / full), 7);
        drawText(c, `${hp}/${full}`, bx0 + 63, my + 15, '#ff9aa8'); const when = (st && st.floors > 1 ? `${st.floor}/${st.floors}  ` : '') + clock(t); drawText(c, when, bx0 + bw - 5 - textWidth(when), my + 15, '#ffcb52');
        // the way through, with their face on it and the treasure at the end
        const tx = bx0 + 12, ty = my + 33; c.fillStyle = '#2c2646'; c.fillRect(tx, ty, tw, 5); c.fillStyle = '#7fd857'; c.fillRect(tx, ty, Math.round(tw * prog), 5); c.fillStyle = '#b6f08a'; c.fillRect(tx, ty, Math.round(tw * prog), 1);
        drawText(c, '●', tx + tw + 3, ty - 1, '#ffcb52');
        const face = portraits[hero.look]; c.imageSmoothingEnabled = false; if (face && face.complete) c.drawImage(face, 8, 2, 12, 11, tx + Math.round(tw * prog) - 6, ty - 9, 12, 11);
      } else drawText(c, hero && hero.last ? `${hero.name} is home: ${hero.last.kind === 'won' ? 'grade ' + hero.last.letter : hero.last.kind === 'failed' ? 'limped back' : 'called back'}` : 'Home again', bx0 + 5, my + 6, '#cfc8e8');
      let mx = bx0 + 5;
      if (rec) { mx += this.button(`mini:open:${id}`, 'Open', mx, my + 44) + 3; mx += this.button(`mini:side:${id}`, 'Side', mx, my + 44) + 3; }
      this.button(`mini:shut:${id}`, 'x', bx0 + bw - 5 - textWidth('x') - 8, my + 44);
      my += 66;
    }
    const mw = this.button('mute', view.muted ? '♪ off' : '♪ on', W - 6 - textWidth(view.muted ? '♪ off' : '♪ on') - 8, 5);
    if (desk.title) this.button('menu', 'Menu', W - 6 - mw - 3 - textWidth('Menu') - 8, 5);
    if (place === 'inside') this.button('outside', 'Step outside', Math.round((W - textWidth('Step outside') - 8) / 2), 5);
    if (fade > 0) { c.fillStyle = `rgba(4,2,10,${Math.min(1, fade)})`; c.fillRect(0, 0, W, H); }
  }
  // Morale as a bar, with marks where "shaken" and "worn out" begin, and a word for how they are.
  moraleBar(x, y, h, ink = false) {
    const c = this.ctx, m = Math.max(0, Math.min(100, h.morale ?? 70)), bw = 50, mood = moodOf(h);
    const col = m < MORALE.spent ? '#d8433a' : h.shaken ? '#e08a2a' : m >= MORALE.well ? '#4cc38a' : '#c9b458';
    c.fillStyle = ink ? '#3d2c22' : 'rgba(8,4,16,0.85)'; c.fillRect(x - 1, y - 1, bw + 2, 9);
    c.fillStyle = ink ? '#cbbd98' : '#3a2c3a'; c.fillRect(x, y, bw, 7);
    c.fillStyle = col; c.fillRect(x, y, Math.round(bw * m / 100), 7);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x, y, Math.round(bw * m / 100), 2);
    c.fillStyle = ink ? '#3d2c22' : 'rgba(8,4,16,0.9)'; for (const mark of [MORALE.spent, MORALE.low]) c.fillRect(x + Math.round(bw * mark / 100), y + 4, 1, 3);
    drawText(c, moodWord(h), x + bw + 5, y, ink ? (mood < 0 ? '#a8322a' : mood > 0 ? '#3d7a3a' : '#8a744e') : col, 1, !ink);
  }
  // "Where to?" for one adventurer: every dungeon they could set off for, and how its rating sits with their power
  chooser(site, s, now, W, H) {
    const c = this.ctx, hero = s.heroes.find((h) => h.id === site.heroId), list = Object.values(DUNGEONS);       // anyone may be sent anywhere; the ratings say how wise it is
    if (!hero) return;
    const w = Math.min(310, W - 12), h = 43 + list.length * 24, x = Math.round((W - w) / 2), y = Math.max(4, H - h - 10), mine = powerOf(hero);
    this.panel(x, y, w, h);
    drawText(c, `Where should ${hero.name} go?`, x + 10, y + 8, '#3d2c22', 1, false);
    const own = `${hero.name}'s power: ${mine}`; drawText(c, own, x + w - 10 - textWidth(own), y + 8, '#b8322a', 1, false);
    const hurt = (hero.health ?? 1) < 0.995 ? `At ${Math.round(hero.health * 100)}% health, and would set out like that.` + ((hero.health ?? 1) < 0.5 ? ' Food, a draught or rest first?' : '') : isDrunk(hero, now) ? 'Still drunk: swings will go wide.' : '';
    if (hurt) { c.fillStyle = '#eadfc4'; c.fillRect(x, y - 15, w, 13); c.fillStyle = '#3d2c22'; c.fillRect(x - 2, y - 17, w + 4, 2); c.fillRect(x - 2, y - 17, 2, 15); c.fillRect(x + w, y - 17, 2, 15); drawText(c, hurt, x + 10, y - 11, '#a8322a', 1, false); }
    list.forEach((d, i) => {
      const yy = y + 24 + i * 24, cl = s.clears[d.id], p = d.power, tag = `Power ${p[0]}-${p[1]}`;
      drawText(c, d.name, x + 10, yy, '#3d2c22', 1, false);
      drawText(c, tag, x + w - 48 - textWidth(tag), yy, mine < p[0] ? '#a8322a' : mine < p[1] ? '#b8741a' : '#3d7a3a', 1, false);
      drawText(c, cl ? `took ${clock(cl.lastTime)}, best grade ${cl.best ? cl.best.letter : '-'}` : sizeFeel(d.par), x + 10, yy + 10, '#8a744e', 1, false);
      this.button(`send:${hero.id}:${d.id}`, 'Send', x + w - 40, yy + 2, { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' });
    });
    drawText(c, w > 290 ? 'Red: too much for them. Amber: a gamble. Green: fine.' : 'Red: too much. Amber: a gamble.', x + 10, y + h - 17, '#8a744e', 1, false);
    this.buttons.push({ id: 'nothing', x, y, w, h });
  }
  // Everything about one adventurer: how they are, what they carry, what can be bought for them,
  // and what they should do if a run goes badly while nobody is watching. Two columns side by
  // side where there is room for them, one above the other in a narrow window.
  sheet(site, s, now, W, H) {
    const c = this.ctx, hero = s.heroes.find((h) => h.id === site.heroId); if (!hero) return;
    const ink = '#3d2c22', faint = '#8a744e', good = '#3d7a3a', bad = '#a8322a', dark = { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' };
    const mood = moodOf(hero), st = heroStats(hero.level, hero.traits, hero.kit, mood), pack = PACKS[hero.pack], away = !!hero.runId, style = STYLES[hero.style] || STYLES.steady;
    const built = s.built || { tavern: true }, plans = plansFor(built), plan = plans[planIndex(hero, built)];
    const items = shopList(hero, this.pot, built), w = Math.min(344, W - 8), two = w >= 330, colW = two ? 164 : w - 20;
    const need = (k) => KNOW_AT[MOBS[k].rank === 'boss' ? 'boss' : 'normal'], kinds = Object.keys(hero.knows).filter((k) => MOBS[k] && CREATURE[k]);
    const known = kinds.filter((k) => hero.knows[k] >= need(k)).map((k) => CREATURE[k]), learning = kinds.filter((k) => hero.knows[k] < need(k)).map((k) => `${CREATURE[k]} ${hero.knows[k]}/${need(k)}`);
    const lore = [...wrapText('Knows what hurts: ' + (known.join(', ') || 'nothing yet'), colW - 4).map((t) => [t, ink]), ...(learning.length ? wrapText('Learning: ' + learning.join(', '), colW - 4).map((t) => [t, faint]) : [])].slice(0, two ? 4 : 3);
    const styleLines = wrapText(`${style.label}. ${style.hint}`, colW - 4);
    const leftH = 12 + 10 + (mood ? 10 : 0) + 3 + styleLines.length * 10 + 4 + 11 + 16 + 13 + hero.owned.length * 14 + (hero.potions ? 13 : 0) + lore.length * 10, shopH = 13 + items.length * 19 + 11, ordersH = 54;
    const h = Math.min(H - 6, 44 + (two ? Math.max(leftH, shopH) : leftH + 8 + shopH) + ordersH), x = Math.round((W - w) / 2), y = Math.max(3, Math.round((H - h) / 2)), by = y + h - 47;
    c.fillStyle = 'rgba(8,4,16,0.5)'; c.fillRect(0, 0, W, H);
    this.panel(x, y, w, h);
    drawText(c, hero.name, x + 10, y + 9, ink, 2, false);
    drawText(c, `Level ${hero.level}` + (KIN[hero.kin] ? ` ${KIN[hero.kin].label}` : '') + (hero.last || hero === s.heroes[0] ? `  ${hero.voice}` : '') + (away ? '  (out on a run)' : ''), x + 10, y + 27, faint, 1, false);
    // their power, stamped in the corner, and their face beside it
    const pt = String(powerOf(hero)), px = x + w - 62, face = portraits[hero.look];
    c.fillStyle = '#b8322a'; c.fillRect(px, y + 7, 52, 31); c.fillStyle = '#eadfc4'; c.fillRect(px + 2, y + 9, 48, 27);
    drawText(c, 'POWER', px + 2 + Math.round((48 - textWidth('POWER')) / 2), y + 11, '#b8322a', 1, false);
    drawText(c, pt, px + 2 + Math.round((48 - textWidth(pt, 2)) / 2), y + 21, '#b8322a', 2, false);
    if (face && face.complete) { c.imageSmoothingEnabled = false; c.drawImage(face, 0, 0, 32, 32, px - 38, y + 4, 32, 32); }
    c.save(); c.beginPath(); c.rect(x + 2, y + 40, w - 4, Math.max(0, by - 6 - (y + 40))); c.clip();

    // how they are, and what they carry
    let ly = y + 44;
    const hpNow = Math.round(st.hpMax * (hero.health ?? 1)), drunk = isDrunk(hero, now);
    drawText(c, `♥ ${hpNow < st.hpMax ? hpNow + '/' : ''}${st.hpMax}   † ${st.atk}   ◊ ${st.def}` + (drunk ? `   drunk ${clock((hero.drunkUntil - now) / 1000)}` : ''), x + 10, ly, drunk || hpNow < st.hpMax ? bad : ink, 1, false); ly += 12;
    drawText(c, 'Morale', x + 10, ly, ink, 1, false); this.moraleBar(x + 46, ly, hero, true); ly += 10;
    if (mood) { drawText(c, mood < 0 ? `${Math.round(-mood * 100)}% weaker until steady again` : 'Hitting a little harder for it', x + 10, ly, mood < 0 ? bad : good, 1, false); ly += 10; }
    ly += 3;
    for (const l of styleLines) { drawText(c, l, x + 10, ly, faint, 1, false); ly += 10; }
    ly += 4;
    const used = hero.weapons.length + hero.potions;
    drawText(c, `${pack.name}, ${pack.slots} slots`, x + 10, ly, ink, 1, false); ly += 11;
    for (let i = 0; i < pack.slots; i++) drawSlot(c, x + 10 + i * 13, ly, i < hero.weapons.length ? hero.weapons[i] : i < used ? 'potion' : null, { dark: false, lit: i === 0 });
    ly += 16;
    drawText(c, `${pack.slots - used} left for what they find`, x + 10, ly, pack.slots - used < 2 ? bad : faint, 1, false); ly += 13;
    for (const id of hero.owned) {
      const wp = WEAPONS[id], carried = hero.weapons.includes(id), inHand = hero.weapons[0] === id;
      drawIcon(c, id, x + 10, ly - 1, carried ? ink : '#b9a67e'); drawText(c, `${wp.short}, ${wp.blow}`, x + 23, ly, carried ? ink : faint, 1, false);
      let bx = x + 10 + colW;
      const put = (bid, label) => { bx -= textWidth(label) + 8; this.button(bid, label, bx, ly - 3, dark); bx -= 2; };
      if (!carried) put(`carry:${hero.id}:${id}`, 'Take');
      else { if (hero.weapons.length > 1) put(`carry:${hero.id}:${id}`, 'Leave'); if (inHand) drawText(c, 'in hand', bx - textWidth('in hand') - 2, ly, faint, 1, false); else put(`favour:${hero.id}:${id}`, 'Hand'); }
      if (built.smith && hero.owned.length > 1 && !inHand) put(`sell:${hero.id}:${id}`, 'Sell');
      ly += 14;
    }
    if (hero.potions) {
      drawIcon(c, 'potion', x + 10, ly - 1); drawText(c, `${hero.potions} healing draught${hero.potions > 1 ? 's' : ''}`, x + 23, ly, ink, 1, false);
      if (!away && hpNow < st.hpMax) this.button(`quaff:${hero.id}`, 'Drink one', x + 10 + colW - textWidth('Drink one') - 8, ly - 3, dark);       // patch them up here, from their own pack
      ly += 13;
    }
    for (const [l, col] of lore) { drawText(c, l, x + 10, ly, col, 1, false); ly += 10; }       // what they have learned about the creatures

    // the shop
    let ry = two ? y + 44 : ly + 8; const rx = two ? x + 180 : x + 10, right = x + w - 10;
    if (!two) { c.fillStyle = '#b9a67e'; c.fillRect(x + 8, ry - 5, w - 16, 1); }
    drawText(c, Object.keys(built).length > 1 ? 'To buy' : "The innkeeper's shelf", rx, ry, ink, 1, false);
    const purse = `in the pot ● ${this.pot}`; drawText(c, purse, two ? rx : right - textWidth(purse), two ? ry + items.length * 19 + 14 : ry, faint, 1, false);
    ry += 13;
    for (const item of items) {
      drawText(c, item.name, rx, ry, ink, 1, false); drawText(c, item.gives, rx, ry + 9, faint, 1, false);
      const price = `${item.cost} ●`, blocked = item.why && !item.why.startsWith('Needs ' + item.cost);
      if (item.ok) this.button(`buy:${hero.id}:${item.id}`, price, right - textWidth(price) - 8, ry + 2, dark);
      else { const text = blocked ? item.why : price; drawText(c, text, right - textWidth(text), ry + 4, blocked ? bad : faint, 1, false); }
      ry += 19;
    }
    if (built.herbs) {                              // a draught brewed from what they gathered
      const have = s.materials[BREW.item] || 0, can = have >= BREW.amount && hero.weapons.length + hero.potions < pack.slots;
      drawText(c, 'Brew a draught', rx, ry, ink, 1, false); drawText(c, `${BREW.amount} ${BREW.item} (you have ${have})`, rx, ry + 9, faint, 1, false);
      if (can) this.button(`brew:${hero.id}`, 'Brew', right - textWidth('Brew') - 8, ry + 2, dark);
    }
    c.restore();

    // below: the standing instructions
    c.fillStyle = '#b9a67e'; c.fillRect(x + 8, by - 5, w - 16, 1);
    const ask = two ? 'If a run goes badly:' : 'After a fall:';
    drawText(c, ask, x + 10, by + 3, ink, 1, false);
    let bx = x + 10 + textWidth(ask) + 5;
    this.button(`plan:${hero.id}`, plan.label, bx, by, dark);
    const auto = hero.auto ? 'Pack: they manage it' : 'Pack: by your hand';
    this.button(`auto:${hero.id}`, auto, two ? right - textWidth(auto) - 8 : x + 10, two ? by : by + 15, dark);
    if (two) drawText(c, plan.hint, x + 10, by + 17, faint, 1, false);
    let tx = two ? x + 10 : x + 10 + textWidth(auto) + 12;
    if (!away) this.button(`ask:${hero.id}:list`, 'Time off...', x + 10, y + h - 18, dark);
    this.button('closecard', 'Done', x + w - 10 - textWidth('Done') - 8, y + h - 18, dark);
    // time off: first the list of what the town offers, then what the chosen thing does
    const todo = Object.entries(ACTIVITIES).filter(([, A]) => built[A.at]), about = site.ask && site.ask !== 'list' ? describe(site.ask, hero) : null;
    if (site.ask && !away) {
      this.buttons = this.buttons.filter((b) => b.id === 'mute' || b.id === 'menu');
      c.fillStyle = 'rgba(8,4,16,0.45)'; c.fillRect(x, y, w, h);
      const pw = Math.min(240, w - 16), px2 = Math.round(x + (w - pw) / 2);
      if (!about) {
        const ph = 34 + todo.length * 15 + 24, py = Math.max(y + 2, Math.round(y + (h - ph) / 2));
        this.panel(px2, py, pw, ph);
        drawText(c, `Time off for ${hero.name}`, px2 + Math.round((pw - textWidth(`Time off for ${hero.name}`)) / 2), py + 10, ink, 1, false);
        todo.forEach(([id, A], i) => {
          const ry2 = py + 28 + i * 15, price = A.cost ? `${A.cost} ●` : 'free';
          this.button(`ask:${hero.id}:${id}`, A.name, px2 + 10, ry2 - 3, dark);
          drawText(c, `${BUILDINGS[A.at].name === 'The tavern' ? 'tavern' : BUILDINGS[A.at].name.toLowerCase()}, ${price}`, px2 + pw - 10 - textWidth(`${BUILDINGS[A.at].name === 'The tavern' ? 'tavern' : BUILDINGS[A.at].name.toLowerCase()}, ${price}`), ry2, faint, 1, false);
        });
        this.button('asknot', 'Back', px2 + Math.round((pw - textWidth('Back') - 8) / 2), py + ph - 19, dark);
      } else {
        const lines = about.lines.flatMap((l) => wrapText(l, pw - 30).map((t, i) => [i ? '  ' + t : t, i === 0])), ph = 34 + lines.length * 10 + 24, py = Math.max(y + 2, Math.round(y + (h - ph) / 2));
        this.panel(px2, py, pw, ph);
        drawText(c, about.title, px2 + Math.round((pw - textWidth(about.title)) / 2), py + 10, ink, 1, false);
        lines.forEach(([t, first], i) => { if (first) { c.fillStyle = faint; c.fillRect(px2 + 12, py + 31 + i * 10, 3, 3); } drawText(c, t, px2 + 20, py + 28 + i * 10, ink, 1, false); });
        const total = textWidth(about.yes) + textWidth('Not now') + 16 + 8; let bx2 = px2 + Math.round((pw - total) / 2);
        bx2 += this.button(`treat:${hero.id}:${site.ask}`, about.yes, bx2, py + ph - 19, dark) + 8; this.button(`ask:${hero.id}:list`, 'Not now', bx2, py + ph - 19, dark);
      }
    }
    this.buttons.push({ id: 'nothing', x, y, w, h });
  }
  // The notice board: a poster for each adventurer looking for work.
  posters(s, W, H) {
    const c = this.ctx, pw = 104, ph = 168, per = Math.max(1, Math.min(3, Math.floor((W - 16) / (pw + 6)))), offers = s.offers || [];
    this.posterAt = Math.max(0, Math.min(this.posterAt || 0, Math.max(0, offers.length - per)));
    const shown = offers.slice(this.posterAt, this.posterAt + per), total = shown.length * (pw + 6) - 6, x0 = Math.round((W - total) / 2), y0 = Math.max(18, Math.round((H - ph - 20) / 2));
    c.fillStyle = 'rgba(8,4,16,0.55)'; c.fillRect(0, 0, W, H);
    shown.forEach((o, i) => this.poster(o, x0 + i * (pw + 6), y0, pw, ph, s));
    if (offers.length > per) {
      if (this.posterAt > 0) this.button('poster:-1', '<', x0 - 16 < 2 ? 2 : x0 - 16, y0 + 70);
      if (this.posterAt + per < offers.length) this.button('poster:1', '>', Math.min(W - 16, x0 + total + 4), y0 + 70);
    }
    const note = s.heroes.length >= s.hire.beds ? `No free bed: the tavern sleeps ${s.hire.beds}.` : 'Read them closely. A poster says a lot about its owner.';
    drawText(c, note, Math.round((W - textWidth(note)) / 2), y0 - 12, '#f4f0ff');
    this.button('closecard', 'Back', Math.round((W - 34) / 2), y0 + ph + 22);
  }
  poster(o, x, y, w, h, s) {
    const c = this.ctx, st = POSTER_STYLE[o.voice] || POSTER_STYLE.quiet, pitch = (PITCHES[o.voice] || PITCHES.quiet)[o.pitch % 2];
    const shy = o.voice === 'scared' || o.voice === 'depressed', loud = o.voice === 'angry' || o.voice === 'chatty';
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x + 3, y + 4, w, h);
    c.fillStyle = st.paper; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x, y + h - 2, w, 2); c.fillRect(x + w - 2, y, 2, h);
    c.fillStyle = '#d9c9a0'; c.fillRect(x + w / 2 - 9, y - 3, 18, 7);                                     // a strip of tape
    // the picture: the adventurer striking a pose in front of a sunburst
    const bx = x + 8, by = y + 9, bw = w - 16, bh = 54;
    c.save(); c.beginPath(); c.rect(bx, by, bw, bh); c.clip();
    c.fillStyle = st.rays[1]; c.fillRect(bx, by, bw, bh);
    c.fillStyle = st.rays[0];
    for (let k = 0; k < 12; k += 2) { const a0 = k / 12 * Math.PI * 2 + this.time * 0.25, a1 = (k + 1) / 12 * Math.PI * 2 + this.time * 0.25, cx = bx + bw / 2, cy = by + bh * 0.62; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a0) * 90, cy + Math.sin(a0) * 90); c.lineTo(cx + Math.cos(a1) * 90, cy + Math.sin(a1) * 90); c.fill(); }
    const img = portraits[o.look]; c.imageSmoothingEnabled = false;
    if (img && img.complete) c.drawImage(img, 14 * 32, 0, 32, 32, bx + Math.round((bw - 64) / 2) - 4, by + bh - 62, 64, 64);      // the "sword held high" frame, at double size
    c.restore();
    c.fillStyle = st.ink; c.fillRect(bx - 1, by - 1, bw + 2, 1); c.fillRect(bx - 1, by + bh, bw + 2, 1); c.fillRect(bx - 1, by, 1, bh); c.fillRect(bx + bw, by, 1, bh);
    if (st.frills === 'stars') for (const [dx, dy] of [[3, 3], [bw - 10, 6], [6, bh - 12]]) drawText(c, '✦', bx + dx, by + dy, '#ffffff', 1, false);
    if (st.frills === 'hearts') for (const [dx, dy] of [[3, 3], [bw - 10, 5], [bw - 12, bh - 12], [5, bh - 14]]) drawText(c, '♥', bx + dx, by + dy, '#ff5a8e', 1, false);
    if (st.frills === 'slashes') { c.fillStyle = '#c8201a'; for (let k = 0; k < 3; k++) for (let q = 0; q < 14; q++) c.fillRect(bx + bw - 8 - k * 5 - q, by + 3 + q, 2, 1); }
    // the name on a ribbon
    c.fillStyle = shy ? '#8a8690' : '#b8322a'; c.fillRect(x + 4, by + bh + 3, w - 8, 12);
    drawText(c, o.name, x + Math.round((w - textWidth(o.name)) / 2), by + bh + 5, '#fff6e6', 1, false);
    // the words, in their own voice
    let ty = by + bh + 20;
    const heads = wrapText(pitch.head, w - 12);
    for (const l of heads) { const hx = shy ? x + 8 : x + Math.round((w - textWidth(l)) / 2); drawText(c, l, hx, ty, st.head, 1, false); if (loud) drawText(c, l, hx + 1, ty, st.head, 1, false); ty += 10; }
    ty += 2;
    const bodyEnd = y + h - 38, lines = wrapText(pitch.body, w - 12);
    c.save(); c.beginPath(); c.rect(x + 2, ty - 1, w - 4, bodyEnd - ty + 1); c.clip();                   // too many words simply run off the page
    lines.forEach((l, i) => drawText(c, l, x + 6, ty + i * 9, st.ink, 1, false));
    c.restore();
    if (st.frills === 'rules') { c.fillStyle = st.ink; c.fillRect(x + 5, bodyEnd + 1, w - 10, 1); }
    // what they are good at, and the price
    const kin = KIN[o.kin], strengths = [...(kin ? [kin.perk] : []), ...o.traits.filter((t) => !kin || t !== kin.trait).map((t) => STRENGTHS[t] || t)].slice(0, 2);
    strengths.forEach((t, i) => drawText(c, t.length > 19 ? t.slice(0, t.indexOf(':')) : t, x + 6, bodyEnd + 2 + i * 9, st.ink, 1, false));
    if (STYLES[o.style]) drawText(c, STYLES[o.style].label, x + 6, bodyEnd + 20, st.ink, 1, false);
    const price = `${o.cost} ●`;
    c.fillStyle = shy ? st.paper : '#ffcb52'; c.fillRect(x + w - textWidth(price) - 12, y + h - 15, textWidth(price) + 8, 12);
    drawText(c, price, x + w - textWidth(price) - 8, y + h - 13, '#3d2c22', 1, false);
    const can = s.heroes.length < s.hire.beds && s.gold >= o.cost;
    if (can) this.button(`hire:${o.id}`, 'Hire', x + 4, y + h + 4, { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' });
    else drawText(c, s.heroes.length >= s.hire.beds ? 'no bed' : 'too dear', x + 6, y + h + 7, '#b9b0d6');
  }
  card(site, s, now, W, H, view) {
    const c = this.ctx, w = 270, lines = [], buttons = [];
    if (site.dungeon) {
      const L = DUNGEONS[site.dungeon], cl = s.clears[site.dungeon];
      lines.push(...wrapText(L.blurb, w - 20));
      lines.push(...wrapText(`Rated power ${L.power[0]} to ${L.power[1]}: under ${L.power[0]} is hopeless, ${L.power[1]} is comfortable.`, w - 20));
      lines.push(...wrapText(cl ? `Last trip took ${clock(cl.lastTime)}. Best grade ${cl.best ? cl.best.letter : '-'}. Cleared ${cl.count} time${cl.count === 1 ? '' : 's'}; going back pays and teaches less.` : sizeFeel(L.par), w - 20));
      for (const h of s.heroes) if (free(h, now)) buttons.push([`send:${h.id}:${site.dungeon}`, `Send ${h.name} (${powerOf(h)})`]);
      if (!buttons.length) lines.push('Nobody is free to go.');
    } else if (site.id === 'pot') {
      lines.push(...wrapText(`The pot holds ${view.pot} gold. Everything your adventurers bring home goes in here, and only what is in the pot can be spent. What they are carrying down in a dungeon does not count until they are back.`, w - 20));
      lines.push('', 'What building costs:');
      for (const [id, B] of Object.entries(BUILDINGS).sort((p, q) => p[1].cost - q[1].cost)) if (B.cost) lines.push([B.name, (s.built || {})[id] ? 'built' : `${B.cost} ●`]);      // a pair is set out in two columns
    } else if (site.id === 'keeper') {
      lines.push(...wrapText('"A bed, a bowl and a fair share. That is the deal for anyone you take on. The posters are on the board."', w - 20));
    } else if (site.id === 'boarded') lines.push(...wrapText('Nailed shut, and for good reason. Whatever is down there is beyond your adventurers for now.', w - 20));
    else if (site.id === 'road') lines.push(...wrapText('The road leads out to more caves fit for a beginner. It is not open yet.', w - 20));
    else if (site.building || site.id === 'beds') {
      const id = site.building || 'loft', B = BUILDINGS[id], up = !!(s.built || {})[id];
      if (site.id === 'beds') lines.push(...wrapText(`${s.hire.beds} beds, ${s.heroes.length} taken.`, w - 20));
      lines.push(...wrapText(B.blurb, w - 20));
      if (!up) { lines.push(`Costs ${B.cost} gold. The pot holds ${view.pot}.`); if (view.pot >= B.cost) buttons.push([`build:${id}`, site.id === 'beds' ? 'Build the loft' : `Build the ${B.name.toLowerCase()}`]); }
      else {
        const does = Object.values(ACTIVITIES).filter((A) => A.at === id).map((A) => A.name.toLowerCase());
        if (does.length) lines.push(...wrapText(`Time off here: ${does.join(', ')}. Open an adventurer's Kit to send them.`, w - 20));
        if (id === 'trader') { const worth = findsWorth(s.materials); lines.push(worth ? `Your finds would fetch ${worth} gold.` : 'You have no finds to sell.'); if (worth) buttons.push(['sellfinds', 'Sell all finds']); }
        if (id === 'smith' || id === 'armourer' || id === 'herbs' || id === 'trader') lines.push(...wrapText("Its goods are in each adventurer's Kit.", w - 20));
      }
    }
    else lines.push(...wrapText(`An empty plot, staked out for a ${site.name.toLowerCase()}. Nothing can be built yet.`, w - 20));
    const h = 26 + lines.length * 10 + (buttons.length ? 20 : 4), x = Math.round((W - w) / 2), y = H - h - 10;
    this.panel(x, y, w, h);
    drawText(c, site.level ? `${site.name}   Level ${site.level}` : site.name, x + 10, y + 8, '#3d2c22', 1, false);
    lines.forEach((l, i) => {
      if (!Array.isArray(l)) { drawText(c, l, x + 10, y + 22 + i * 10, '#7a5a3a', 1, false); return; }
      drawText(c, l[0], x + 18, y + 22 + i * 10, '#3d2c22', 1, false); drawText(c, l[1], x + 170 - textWidth(l[1]), y + 22 + i * 10, l[1] === 'built' ? '#3d7a3a' : '#7a5a3a', 1, false);
    });
    let bx = x + 10;
    for (const [id, label] of buttons) bx += this.button(id, label, bx, y + h - 19, { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' }) + 5;
  }
}
const hud = new TownHud(document.getElementById('hud'));
const xpFrom = (level) => { let t = 0; for (let l = 1; l < level; l++) t += Math.round(500 * Math.pow(1.6, Math.min(l, 8) - 1) / 10) * 10; return t; };

// ── the player's hands ──
window.addEventListener('wheel', (e) => { zoomTo = clamp(zoomTo - e.deltaY * 0.001, 0.7, 3.2); }, { passive: true });
window.addEventListener('pointermove', (e) => {
  mouse.x = e.clientX / window.innerWidth * 2 - 1; mouse.y = e.clientY / window.innerHeight * 2 - 1; mouse.cx = e.clientX; mouse.cy = e.clientY;
  if (drag) {
    const k = (Math.max(VIEW, VIEW * 1.8 / camera.aspect) / zoom) / window.innerHeight, dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k / Math.sin(PITCH);
    pan.x = clamp(drag.px - dx * right.x - dy * Math.sin(YAW), -town.size.w / 2, town.size.w / 2); pan.z = clamp(drag.pz - dx * right.z - dy * Math.cos(YAW), -town.size.d / 2, town.size.d / 2);
    if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) drag.moved = true;
  }
  const over = hud.click(e.clientX, e.clientY), overButton = !!over && over !== 'nothing'; hud.hover(e.clientX, e.clientY);
  hover = over ? null : siteUnder(e.clientX, e.clientY);
  document.body.style.cursor = overButton || hover ? 'pointer' : drag ? 'grabbing' : 'default';
});
window.addEventListener('pointerdown', async (e) => {
  const hit = hud.click(e.clientX, e.clientY);
  if (!hit) { drag = { x: e.clientX, y: e.clientY, px: pan.x, pz: pan.z, moved: false }; return; }
  if (hit === 'nothing') return;                                   // the parchment itself: not the town behind it
  sfx('click');
  const parts = hit.split(':'), [what, a, b] = parts;
  if (what === 'sheet') chosen = { id: 'sheet', name: 'Kit', heroId: Number(a), at: town.sites[0].at };
  else if (what === 'buy') { if (await desk.act('buy', Number(a), parts.slice(2).join(':'))) sfx('coin'); }
  else if (what === 'carry' || what === 'favour' || what === 'sell') { if (await desk.act(what, Number(a), b) && what === 'sell') sfx('coin'); }
  else if (what === 'brew' || what === 'quaff') { if (await desk.act(what, Number(a))) sfx('heal'); }
  else if (what === 'build') { if (await desk.act('build', a)) { sfx('chime'); chosen = null; } }
  else if (what === 'sellfinds') { if (await desk.act('sellfinds')) sfx('coin'); }
  else if (what === 'ask') { if (chosen) chosen.ask = b; }                    // a drink or a bed: show what it does first
  else if (what === 'asknot') { if (chosen) chosen.ask = null; }
  else if (what === 'treat') { if (await desk.act('treat', Number(a), b)) { sfx(ACTIVITIES[b] && ACTIVITIES[b].cost ? 'coin' : 'thud'); if (chosen) chosen.ask = null; } else if (chosen) chosen.ask = 'list'; }
  else if (what === 'plan') { const h = state.heroes.find((q) => q.id === Number(a)); desk.act('plan', Number(a), (planIndex(h, state.built) + 1) % plansFor(state.built).length); }
  else if (what === 'auto') desk.act('auto', Number(a));
  else if (what === 'send') { const out = await desk.send(Number(a), Number(b), false); if (out) openFrame(out.rec.id); chosen = null; }       // the run opens in a frame inside this window
  else if (what === 'mini') { const id = Number(b); if (a === 'shut') { minis.delete(id); layout(); } else openFrame(id, a === 'side' ? 'dock' : 'float'); }
  else if (what === 'watch') openFrame(Number(a));
  else if (what === 'hire') { const h = await desk.hire(Number(a)); if (h) { sfx('chime'); chosen = null; } }
  else if (what === 'pick') chosen = { id: 'where', name: 'Where to?', heroId: Number(a), at: town.sites[0].at };
  else if (what === 'poster') hud.posterAt = (hud.posterAt || 0) + Number(a);
  else if (what === 'closecard') chosen = null;
  else if (what === 'repeat') { const h = state.heroes.find((q) => q.id === Number(a)); desk.repeat(Number(a), h.repeat ? null : (h.last ? h.last.levelId : 1)); }
  else if (what === 'awayok') desk.awaySeen();
  else if (what === 'notify') desk.setting('notify', a === 'yes');
  else if (what === 'mute') { setMuted(!isMuted()); desk.setting('muted', isMuted()); }
  else if (what === 'outside') go('outside');
  else if (what === 'menu') desk.title();
});
window.addEventListener('pointerup', (e) => {
  if (drag && !drag.moved) {
    const s = siteUnder(e.clientX, e.clientY);
    if (s && s.id === 'tavern') go('inside'); else if (s && s.id === 'door') go('outside');       // through the door, either way
    else { chosen = s === chosen ? null : s; if (s) sfx('click'); }
  }
  drag = null;
});
window.addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M') setMuted(!isMuted()); if (e.key === 'Escape') chosen = null; });

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); lens.setSize(); hud.resize(w, h);
}
window.addEventListener('resize', resize);
resize();
if (params.has('choose')) chosen = sitesNow().find((s) => s.id === params.get('choose')) || null;       // testing aids
if (params.has('sheet')) chosen = { id: 'sheet', name: 'Kit', heroId: Number(params.get('sheet')) || state.heroes[0].id, at: town.sites[0].at, ask: params.get('ask') };
if (params.has('where')) chosen = { id: 'where', name: 'Where to?', heroId: Number(params.get('where')) || state.heroes[0].id, at: town.sites[0].at };

// ── dungeon runs, shown inside this window ──
// A run opens in a frame over the town. It can float (drag it by its bar, pull its corner),
// fill the window, sit small down the right-hand side, or be minimised to a box of facts with
// a progress bar and no picture at all. Closing it never stops the run.
const frames = new Map(), minis = new Map(); let topZ = 10, miniTop = 34;
const dockSize = () => { const w = Math.max(250, Math.min(430, Math.round(window.innerWidth * 0.29))); return [w, Math.round(w * 0.6) + 24]; };
function layout() {                                        // docked frames go down the right-hand side; minimised boxes follow under them
  const [dw, dh] = dockSize(); let y = 44;
  for (const box of frames.values()) {
    if (box.mode === 'dock') { Object.assign(box.style, { left: window.innerWidth - dw - 6 + 'px', top: y + 'px', width: dw + 'px', height: dh + 'px', resize: 'none' }); y += dh + 6; }
    else if (box.mode === 'max') Object.assign(box.style, { left: '0px', top: '0px', width: window.innerWidth + 'px', height: window.innerHeight + 'px', resize: 'none' });
    else Object.assign(box.style, { left: box.float.left + 'px', top: box.float.top + 'px', width: box.float.width + 'px', height: box.float.height + 'px', resize: 'both' });
    box.side.textContent = box.mode === 'dock' ? '<' : '>'; box.side.title = box.mode === 'dock' ? 'Float again' : 'Small, at the side';
    box.big.textContent = box.mode === 'max' ? '-' : '+'; box.big.title = box.mode === 'max' ? 'Back to a window' : 'Fill the window';
  }
  miniTop = y;
}
function setMode(box, mode) {
  if (box.mode === 'float') box.float = { left: box.offsetLeft, top: box.offsetTop, width: box.offsetWidth, height: box.offsetHeight };       // remember where it was floating
  box.mode = mode; box.style.zIndex = ++topZ; layout();
}
function openFrame(runId, mode = 'float') {
  minis.delete(runId);
  const had = frames.get(runId); if (had) { setMode(had, mode === 'float' ? had.mode : mode); return; }
  const rec = state.runs.find((r) => r.id === runId), n = [...frames.values()].filter((b) => b.mode === 'float').length, W = window.innerWidth, H = window.innerHeight;
  const make = (tag, cls, text, title) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (title) e.title = title; return e; };
  const box = make('div', 'runframe'), bar = make('div', 'bar'), name = make('span'), tools = make('span', 'tools'), frame = make('iframe');
  const small = make('button', '', '_', 'Minimise: just the facts'), side = make('button'), big = make('button'), shut = make('button', 'shut', 'x', 'Close (the run carries on)');
  const bw = Math.max(320, Math.min(720, Math.round(W * 0.5))), bh = Math.max(230, Math.min(470, Math.round(H * 0.56)));
  Object.assign(box, { mode, side, big, float: { width: bw, height: bh, left: Math.max(4, Math.min(W - bw - 6, Math.round(W * 0.4) + n * 26)), top: Math.max(4, Math.min(H - bh - 6, 40 + n * 26)) } });
  name.textContent = rec ? `${rec.hero.name} in ${DUNGEONS[rec.levelId].name}` : 'A dungeon run';
  frame.src = new URL(`./dungeon.html?run=${runId}` + (params.get('slot') ? `&slot=${params.get('slot')}` : ''), location.href).href;
  tools.append(small, side, big, shut); bar.append(name, tools); box.append(bar, frame); document.body.append(box); frames.set(runId, box);
  const idOf = () => [...frames].find(([, v]) => v === box)[0];
  const close = () => { box.remove(); frames.delete(idOf()); layout(); };
  shut.addEventListener('click', close);
  small.addEventListener('click', () => { const id = idOf(); close(); minis.set(id, {}); layout(); });
  side.addEventListener('click', () => setMode(box, box.mode === 'dock' ? 'float' : 'dock'));
  big.addEventListener('click', () => setMode(box, box.mode === 'max' ? 'float' : 'max'));
  bar.addEventListener('dblclick', (e) => { if (e.target === bar || e.target === name) setMode(box, box.mode === 'max' ? 'float' : 'max'); });
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel']) box.addEventListener(type, (e) => e.stopPropagation());      // none of this is a click on the town
  box.addEventListener('pointerdown', () => { box.style.zIndex = ++topZ; });
  let grab = null;
  bar.addEventListener('pointerdown', (e) => { if (e.target.tagName === 'BUTTON' || box.mode !== 'float') return; grab = { x: e.clientX - box.offsetLeft, y: e.clientY - box.offsetTop }; bar.setPointerCapture(e.pointerId); box.classList.add('moving'); });
  bar.addEventListener('pointermove', (e) => { if (!grab) return; box.style.left = clamp(e.clientX - grab.x, 40 - box.offsetWidth, window.innerWidth - 40) + 'px'; box.style.top = clamp(e.clientY - grab.y, 0, window.innerHeight - 24) + 'px'; });
  bar.addEventListener('pointerup', () => { if (grab) box.float = { left: box.offsetLeft, top: box.offsetTop, width: box.offsetWidth, height: box.offsetHeight }; grab = null; box.classList.remove('moving'); });
  box.shut = close; box.rename = (text) => { name.textContent = text; };
  box.style.zIndex = ++topZ; layout();
}
window.addEventListener('resize', layout);
// the page inside a frame tells us when it wants closing, or has moved on to a new run
window.__closeFrame = (el) => { const hit = [...frames.values()].find((box) => box.contains(el)); if (hit) hit.shut(); };
window.__frameRun = (el, rec) => {
  const hit = [...frames].find(([, box]) => box.contains(el)); if (!hit) return;
  frames.delete(hit[0]); frames.set(rec.id, hit[1]); hit[1].rename(`${rec.hero.name} in ${DUNGEONS[rec.levelId].name}`);
};
if (desk.setViewer) desk.setViewer(openFrame);
if (params.has('frame')) { const r = state.runs[0]; if (r) { if (params.get('frame') === 'min') { minis.set(r.id, {}); layout(); } else openFrame(r.id, params.get('frame')); } }       // testing aid: float, dock, max or min

desk.onChange((s) => {
  const was = state.gold; state = s; town.setBuilt(state.built); sync(false);
  if (state.gold < potGold) potGold = state.gold;                       // spent
  else if (state.gold > was && ![...actors.values()].some((a) => a.carrying)) potGold = state.gold;       // sold something: nobody has to carry it in
});
town.setBuilt(state.built); sync(true);
window.__town = town;                                   // testing aid

let last = performance.now(), t = 0, smoke = 0;
let turn = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // with a dungeon open in a frame on top, the town only needs drawing now and then: the run is what is being watched
  if (frames.size && turn++ % 4) return;
  if (!frames.size) governor.frame((now - last) / 1000);
  const dt = Math.min(frames.size ? 0.2 : 0.05, (now - last) / 1000); last = now; t += dt;
  moveActors(dt);
  smoke -= dt;
  if (smoke <= 0) { smoke = 0.22; sparks.burst(town.chimney.x, town.chimney.y, town.chimney.z, [0.42, 0.4, 0.5], { count: 1, speed: 0.25, up: 1.0, gravity: -0.35, life: 3.2, spread: 0.2, size: 3 }); }
  sparks.update(dt);
  placeCamera(t);
  town.update(t, dt, renderer.domElement.height, FOV); inside.update(t, dt);
  fade = Math.max(0, fade - dt * 2.5);
  lens.render(scene, camera, place === 'inside' ? 0.5 : 0.52, place === 'inside' ? 0.24 : 0.15);
  town.setGold(potGold);
  hud.drawTown(dt, { state, now: Date.now(), chosen, hover, muted: isMuted(), pot: Math.min(potGold, state.gold) });
  window.__frames = (window.__frames || 0) + 1;
}
requestAnimationFrame(frame);
