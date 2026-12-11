// A dungeon window: one adventurer's run, shown as it happens.
// The run itself is worked out by src/sim (no drawing); this file draws it and handles the player.
//
// In the game, a run belongs to the desktop app, which hands this window the run's record (level,
// adventurer, seed, start time, nudges). The window replays it from the start up to the present
// and then keeps pace with the clock, so it can be opened, closed and reopened at any point.
// Opened on its own (in a browser, or with ?solo=1) it plays a self-contained run instead.
import * as THREE from 'three';
import { getLevel } from './levels.js';
import { webDesk } from './webdesk.js';
import { DungeonRun, TICK, MOBS, heroStats, secretsOf, ratedOf, HARD } from './sim/run.js';
import { CREATURE, CAST, KNOW_AT, WEAPONS } from './sim/gear.js';
import { moraleChange, LOOKS, runOptions, againWhy, popOf } from './game/state.js';
import { conduct } from './game/conduct.js';
import { useWords } from './game/script.js';
import { progress, ready, painted } from './loading.js';
import { GOATS } from './game/goats.js';
import { PETS } from './game/pets.js';
import { lookOf, applyLook } from './look.js';
import { buildWorld } from './world.js';
import { THEMES } from './themes.js';
import { loadSprites } from './sprite.js';
import { RunView, loadGoods } from './view.js';
import { QUESTS, GIVERS } from './game/quests.js';
import { Sparks } from './fx.js';
import { Lens } from './post.js';
import { Governor } from './pace.js';
import { Hud, PARTY_H } from './hud.js';
import { sfx, setMuted, isMuted, playMusic } from './audio.js';
import { touch, onPinch } from './touch.js';
import { SAYINGS } from './game/talk.js';

window.addEventListener('error', (e) => console.error('page error:', e.message));
window.addEventListener('unhandledrejection', (e) => console.error('page error:', e.reason && (e.reason.stack || e.reason)));

const params = new URLSearchParams(location.search);
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rad = THREE.MathUtils.degToRad;
// the desktop app (reached through the town window when this is a frame inside it), or the browser's own copy of the game; null for a stand-alone test run
const parentDesk = (() => { try { return window.parent !== window ? window.parent.desk || null : null; } catch { return null; } })();
const desk = params.has('solo') ? null : (window.desk || parentDesk || webDesk());
const framed = (() => { try { return window.parent !== window && !!window.parent.__closeFrame; } catch { return false; } })();      // shown in a frame floating over the town page

// ── the picture ──
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true; window.__gl = renderer; window.__scene = () => scene;      // testing aids
renderer.toneMapping = { aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping }[params.get('tone')] || THREE.NeutralToneMapping;
renderer.toneMappingExposure = Number(params.get('exposure') || 1.0);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020106);
const FOV = 24, PITCH = rad(16);
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 3, 160);

// which run is this window for?
let game = desk ? await desk.state() : null;
useWords(game && game.settings);
let record = desk && params.has('run') ? (await desk.run(Number(params.get('run'))) || {}).rec || null : null;
const levelId = record ? record.levelId : Number(params.get('dungeon') || 1);
const level = getLevel(levelId);
const backdrop = () => { const A4 = THEMES[level.theme] && THEMES[level.theme].area4; if (A4) scene.background = new THREE.Color(world.openSky ? world.skyTint : 0x020106); };      // area four is outdoors, except its floors deep underground
if (level.area >= 3) { camera.far = 520; camera.updateProjectionMatrix(); }       // area three is wider and taller
// testing aids: ?floor=N starts the run on floor N, ?cam=x,y holds the camera there
const showOnly = null, holdCam = params.has('cam') ? params.get('cam').split(',').map(Number) : null;
await loadSprites([...Array.from({ length: LOOKS }, (_, i) => (i ? 'hero' + (i + 1) : 'hero')), ...GOATS.map((g) => g.coat), ...Object.keys(PETS).filter((k) => k !== 'goat').map((k) => 'pet_' + k), 'slime', 'slimelet', 'bat', 'spider', 'boss', 'beetle', 'sporeling', 'bossBeetle', 'bossBat', 'bossSpider', 'bossSpore',
  ...(level.area >= 2 ? ['wasp', 'frog', 'crab', 'mimic', 'salamander', 'wisp', 'golem', 'bossWasp', 'bossFrog', 'bossCrab', 'bossSalamander', 'bossWisp', 'bossGolem', 'bossTile', 'bossGargoyle', 'bossGarnet', 'jet', 'blade', 'boulder', 'dart', 'ember', 'brickbat'] : []),
  ...(level.sprites || []),                                  // a dungeon's own creatures (area three: the boss of dungeon 15)
  'chest', 'cocoon', 'spring', 'slash', 'glowcap', 'vein', 'fire', 'folk_brother']);
await loadGoods();
const lens = new Lens(renderer), governor = new Governor(renderer, lens);
const hud = new Hud(document.getElementById('hud'), { bigger: 0.4 });
const sparks = new Sparks(scene);
const view = new RunView(scene, sparks, hud);
let dayK = 1;                                                 // outdoors (area four): how much daylight the adventurer stands in, followed slowly, as eyes do

// The scenery is built one floor at a time, and rebuilt when the adventurer goes down a ladder.
progress(90); await painted();
const JOINED = (!!window.desk || !!parentDesk || params.has('joined'))      // the app's own window, or a dungeon window inside the app's town
  && !params.has('apart') && level.floors.length > 1, GAP = 0;      // no gap: each floor stands right on the one below
let world = buildWorld(showOnly || level.floors[0], { seed: level.id * 100, daylight: true, theme: level.theme, joined: JOINED }), shownFloor = -1, needFloor = false, veil = 0;
scene.add(world.group); backdrop();
// The Windows app joins the floors: all of them are built and hung one under another, a rope from each way down to the
// floor below, and the view can zoom out past the floor to the whole dungeon. The floor being played stays where it is
// (at the origin), so nothing else changes: the others are moved about it. The browser (iPad) keeps one floor at a time.
const stack = (() => {
  if (!JOINED) return null;
  const at = [{ x: 0, y: 0 }];
  for (let k = 1; k < level.floors.length; k++) {
    const prev = level.floors[k - 1], f = level.floors[k], exit = (prev.stops || []).find((s) => s.type === 'exit') || { x: prev.grid.w / 2, y: 1 };
    at[k] = { x: at[k - 1].x + exit.x - (f.start.x + 0.5), y: at[k - 1].y - f.grid.h - GAP, exit: [at[k - 1].x + exit.x, at[k - 1].y + (exit.standAt ? exit.standAt[1] : exit.y)] };
  }
  const xs = level.floors.flatMap((f, k) => [at[k].x, at[k].x + f.grid.w]), ys = level.floors.flatMap((f, k) => [at[k].y, at[k].y + f.grid.h]);
  return { at, box: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } };
})();
const built = new Map([[0, world]]), links = new THREE.Group(); let current = 0;
let slid = { x: 0, y: 0 }, shownWas = -1, camFrom = null, lastCam = null, camOff = null;      // joined floors: the move to the floor below, and the view gliding after it
if (JOINED) {
  scene.add(links);                                        // the ropes between the floors, in the stack's own frame
  const rope = new THREE.MeshStandardMaterial({ color: 0xc8a060, emissive: 0x6a4a20, emissiveIntensity: 0.6, roughness: 0.9 });
  for (let k = 1; k < level.floors.length; k++) {
    const [x, top] = stack.at[k].exit, bottom = stack.at[k].y + level.floors[k].start.y, m = new THREE.Mesh(new THREE.BoxGeometry(0.12, top - bottom, 0.12), rope);
    m.position.set(x, (top + bottom) / 2, 0.4); links.add(m);
    for (let y = bottom + 1; y < top; y += 2) { const knot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.26), rope); knot.position.set(x, y, 0.4); links.add(knot); }
  }
}
// where every floor stands, seen from the one being played, and only its lights on (the others keep the count the same, so nothing has to be made again)
function arrange() {
  if (!JOINED) return;
  const o = stack.at[current];
  for (const [k, w] of built) { w.group.position.set(stack.at[k].x - o.x, stack.at[k].y - o.y, 0); w.group.traverse((q) => { if (q.isLight) q.visible = k === current; }); }
  links.position.set(-o.x, -o.y, 0);
}
// the floors not yet built are made one at a time once the run is under way, so the start is no slower
function buildRest() {
  if (!JOINED) return;
  const k = level.floors.findIndex((f, i) => !built.has(i)); if (k < 0) return;
  const w = buildWorld(level.floors[k], { seed: level.id * 100 + k, daylight: k === 0, theme: level.theme, joined: JOINED }); built.set(k, w); scene.add(w.group); arrange();
  setTimeout(buildRest, 60);
}
if (JOINED) { arrange(); setTimeout(buildRest, 1500); }
function showFloor(slide = false) {      // slide: the run went down a rope just now, in sight (not on reopening a window)
  if (JOINED) {
    const was = current; current = run.floorIndex;
    slid = { x: stack.at[current].x - stack.at[was].x, y: stack.at[current].y - stack.at[was].y }; shownWas = was;      // where the new floor stood, seen from the old one
    if (!built.has(current)) { const w = buildWorld(run.floor, { seed: level.id * 100 + current, daylight: current === 0, theme: level.theme, joined: JOINED }); built.set(current, w); scene.add(w.group); }
    world = built.get(current); arrange(); backdrop();
  } else {
  world.dispose();
  world = buildWorld(showOnly || run.floor, { seed: level.id * 100 + run.floorIndex, daylight: run.floorIndex === 0, theme: level.theme, joined: JOINED }); backdrop();
  scene.add(world.group); }
  lens.warm();
  view.setFloor(world, run);
  shownFloor = run.floorIndex; needFloor = false; veil = JOINED ? 0 : 1;      // joined floors: no fade between them, it is all one place
  if (slide && JOINED && current === shownWas + 1 && stack.at[current].exit) {      // one floor down: slide down the rope, and the view glides after
    const [ex, ey] = stack.at[current].exit, sx = run.floor.start.x + 0.5, sy = run.floor.start.y;
    view.slideFrom(ex - stack.at[current].x - sx, ey - stack.at[current].y - sy);
    follow.x -= slid.x; follow.y -= slid.y; camFrom = lastCam && { x: lastCam.x - slid.x, y: lastCam.y - slid.y };
  } else follow.set(run.floor.start.x + 0.5, world.size.h - 2, 0);
}
// Pass an event from the run on to the picture. A change of floor swaps the scenery first.
function show(e, quiet) {
  if (e.type === 'floor') { if (e.index !== shownFloor) { if (quiet) needFloor = true; else showFloor(true); } return; }
  view.handle(e, run, quiet || needFloor);
  if (e.type === 'done') finishRun(e.result);
}

// ── saved progress when playing on its own ──
const blank = { name: '', level: 1, xp: 0, gold: 0, gems: 0, materials: {}, runs: 0, clears: {}, nudges: true };
let save = { ...blank };
if (!desk) { try { save = { ...blank, ...(JSON.parse(localStorage.getItem('diorama-save') || 'null') || {}) }; } catch { /* start fresh */ } }
const storeSave = () => { if (!desk && !params.has('nosave')) localStorage.setItem('diorama-save', JSON.stringify(save)); };
if (params.has('name')) save.name = params.get('name');
if (params.has('level')) save.level = Number(params.get('level')) || 1;      // a stand-alone dungeon with an adventurer of that level (for trying a late dungeon)

let run = null, mode = 'idle', acc = 0, step = 0, speed = Number(params.get('speed') || 1);
let nudges = desk ? game.settings.nudges !== false : save.nudges !== false;
if (params.has('mute') || (desk && game.settings.muted)) setMuted(true);
// light, colour and glow, as the player likes them. Every open dungeon follows along.
const EXPOSURE = renderer.toneMappingExposure; let look = lookOf(desk ? game.settings : save), lookOpen = params.has('lightcard'), sliding = null;
applyLook(renderer, lens, EXPOSURE, look);
function setLook(next) { look = next; applyLook(renderer, lens, EXPOSURE, look); if (desk) desk.setting('look', look); else { save.look = look; storeSave(); } }
function slide(cssX) { const k = sliding.slice(5), n = hud.slideAt(sliding, cssX); if (n !== look[k]) setLook({ ...look, [k]: n }); }
// how many monsters live in this dungeon right now: the count the town keeps, less the ones beaten on this run so far
function monstersLeft() { if (!game || !game.pop || !run || !run.stats) return null; const p = popOf(game, level.id, Date.now()), others = (game.runs || []).filter((r) => r.levelId === level.id && (!record || r.id !== record.id)).reduce((a, r) => a + ((r.status || {}).kills || 0), 0);      // everyone down here just now counts, so two windows on one dungeon agree
  return p.settled ? null : { left: Math.max(0, p.left - (run.stats.kills || 0) - others), max: p.max }; }
// A page shown in a frame over the town listens to the town's own desk. When the frame is shut it must stop listening and give its
// graphics back: left alone, the desk kept calling every shut frame twice a second for as long as the town stayed open, and held
// on to all of its scenery (every dungeon window opened and shut cost memory that never came back).
const heard = []; let gone = false;
const hear = (fn) => { const off = desk.onChange((s) => { if (!gone) fn(s); }); if (typeof off === 'function') heard.push(off); };
if (framed) { window.__bye = () => { if (gone) return; gone = true; for (const off of heard) off(); try { renderer.dispose(); renderer.forceContextLoss(); } catch { /* already lost */ } }; window.addEventListener('pagehide', window.__bye); }
if (desk) hear((s) => { game = s; useWords(s.settings); if (!sliding) { const l = lookOf(s.settings); if (JSON.stringify(l) !== JSON.stringify(look)) { look = l; applyLook(renderer, lens, EXPOSURE, look); } } });

// camera state: mouse wheel zooms between the whole cross-section and a close view of the adventurer
let zoom = clamp(Number(params.get('zoom') ?? 0.05), 0, 1), zoomTo = zoom, glide = false;      // glide: the slow zoom in at the start of a run; the player's own zooming stops when they stop

// ── starting a run ──
function begin(theRun) {
  run = theRun; acc = 0; step = 0; mode = 'run'; shownFloor = -1;
  if (params.has('floor')) run.enterFloor(Number(params.get('floor')) - 1);
  view.begin(run); hud.startRun(); showFloor();  window.__run = run; window.__at = (x, y) => project(x, y, 0.3);       // testing aids: the run, and where on the screen a place in the dungeon is
  if (!params.has('zoom')) { zoom = 0.05; zoomTo = 0.72; glide = true; }
}
// In the game: follow the run the desktop app holds, catching up on whatever has already happened.
function attach(rec) {
  record = rec;
  firstRun = rec.levelId === 1 && !rec.repeat && game.heroes.length <= 1 && !game.settings.toldFirst;       // the first adventurer's first time down
  if (framed) window.parent.__frameRun(window.frameElement, rec);
  begin(new DungeonRun(getLevel(rec.levelId), rec.hero, rec.seed, { nudges, ...runOptions(rec) }));
  run.drain();
  keepPace(true);
}
function keepPace(catchingUp) {
  const elapsed = (Date.now() - record.startedAt) / 1000;
  let guard = 0;
  catchingUp = catchingUp || elapsed - step * TICK > 2;       // the window was minimised for a while: skip the noise of what was missed
  while (!run.finished && (step + 1) * TICK <= elapsed && guard++ < 200000) {
    for (const n of record.nudges) if (n.step === step && !n.mine) run.nudge(n.kind);
    run.tick(); step++;
    const quiet = catchingUp && run.t < elapsed - 1.5;
    for (const e of run.drain()) show(e, quiet);
  }
  if (needFloor) showFloor();
  return clamp((elapsed - step * TICK) / TICK, 0, 1);
}
// On its own: a local run, with a few testing aids in the address.
function startSolo() {
  firstRun = levelId === 1 && save.runs === 0;
  const seed = Number(params.get('seed') || 0) || (save.runs * 7919 + Math.floor(Math.random() * 100000) + 1);
  // testing aids for the adventurer: pets=drake,unicorn,spider (battle pets)  kit=2,1,0 (attack, health, defence steps)  weapons=sword,club  potions=1  slots=5  knows=all  style=fussy  byhand  mates=5,7 (looks of companions)  traits=Nimble,Lucky
  const list = (k) => (params.get(k) || '').split(',').filter(Boolean), kit = list('kit').map(Number);
  const hero = { name: save.name, level: save.level, xp: params.has('xp') ? Number(params.get('xp')) : save.xp, voice: params.get('voice'), look: Number(params.get('look') || 1), kin: params.get('kin') || (CAST[Number(params.get('look') || 1)] || {}).kin || null, style: params.get('style') || undefined,
    kit: { atk: kit[0] || 0, hp: kit[1] || 0, def: kit[2] || 0 }, weapons: list('weapons'), potions: Number(params.get('potions') || 0), hand: Number(params.get('hand') || 0), slots: Number(params.get('slots') || 0) || undefined,
    knows: params.get('knows') === 'all' ? Object.fromEntries(Object.keys(MOBS).map((k) => [k, 9])) : {}, auto: !params.has('byhand'), ...(params.has('traits') ? { traits: list('traits') } : {}) };
  const mates = list('mates').map((look, i) => ({ name: ['Morg', 'Hester', 'Pim', 'Rook'][i % 4], level: save.level, look: Number(look) || 2, kin: (CAST[Number(look)] || {}).kin || null, weapons: ['sword'], health: params.has('matehurt') ? 0.2 : 1 }));
  const make = () => new DungeonRun(getLevel(levelId), structuredClone(hero), seed, { nudges, repeat: !!save.clears[levelId] || params.has('repeat'), weak: params.has('weak'), mates, goats: [...list('goats').map((g, i) => ({ id: i + 1, name: GOATS[g - 1].name, coat: 'goat' + g })), ...list('pets').map((k, i) => ({ id: 'p' + (i + 1), name: PETS[k].names[i % PETS[k].names.length], kind: k, coat: k === 'goat' ? 'goat' + (1 + i % 6) : 'pet_' + k, health: 1, xp: Number(params.get('petxp') || 0) }))], hard: Number(params.get('hard') || 0), quests: list('quests').map((id) => QUESTS[id]).filter(Boolean) });
  begin(make());
  run.drain();
  let skip = Number(params.get('ff') || 0);                     // jump ahead this many seconds
  if (params.has('before')) { const twin = make(); let at = 0; while (!twin.finished && !at) { twin.tick(); if (twin.drain().some((e) => e.type === params.get('before') || e[params.get('before')] === true)) at = twin.t; } skip = Math.max(0, at - Number(params.get('lead') || 3)); }      // or to just before something happens: before=crush, before=bossDown
  for (let i = 0; i < skip / TICK && !run.finished; i++) {
    run.tick();
    if (params.get('nudge') === 'secret' && Math.abs(run.t - 24) < TICK / 2) run.nudge('secret');
    if (params.has('callback') && Math.abs(run.t - Number(params.get('callback'))) < TICK / 2) run.nudge('retreat');
    const quiet = run.t < skip - 1.5;
    for (const e of run.drain()) show(e, quiet);
  }
  if (needFloor) showFloor();
}
function nudge(kind) {
  if (!run || mode !== 'run') return false;
  const ok = run.nudge(kind);
  if (ok && desk) { record.nudges.push({ step, kind, mine: true }); desk.nudge(record.id, step, kind); }
  return ok;
}
// The report card shuts by itself a minute after it comes up (the adventurer is already on the trail home with what
// they found); touching it starts the minute again. Timed by the clock, so it also shuts in a minimised window.
const SHUT_AFTER = 60; let shutAt = 0;
const shutIn = () => Math.max(0, Math.ceil((shutAt - Date.now()) / 1000)), closeButton = () => ({ id: 'close', label: 'Close', live: () => ({ label: `Close (${shutIn()})` }) });
setInterval(() => { if (shutAt && mode === 'report' && Date.now() >= shutAt) { shutAt = 0; leave('close'); } }, 500);
function finishRun(result) {
  mode = 'report';
  let buttons;
  if (desk) {
    const firstEver = game.heroes.length <= 1 && Object.keys(game.clears).length === 0 && params.has('intro');
    buttons = firstEver ? [{ id: 'town', label: 'To the tavern' }] : framed ? [{ id: 'again', label: 'Send again', live: againButton }, closeButton()] : [{ id: 'again', label: 'Send again', live: againButton }, { id: 'town', label: 'Tavern' }, closeButton()];
    shutAt = firstEver ? 0 : Date.now() + SHUT_AFTER * 1000;
  } else {
    save.gold += result.loot.gold; save.gems += result.loot.gems; save.level = result.hero.level; save.xp = result.hero.xp; save.runs++;
    for (const [k, v] of Object.entries(result.loot.materials)) save.materials[k] = (save.materials[k] || 0) + v;
    if (result.kind === 'won') { const best = save.clears[levelId]; if (!best || result.total > best.total) save.clears[levelId] = { letter: result.letter, total: result.total, time: Math.round(result.time) }; }
    storeSave();
    buttons = [{ id: 'again', label: result.kind === 'won' ? 'Run it again' : 'Try again' }];
  }
  // what else is worth knowing about how it went
  const notes = [], left = result.left || { materials: {} }, things = [left.gold ? `${left.gold} gold` : '', left.gems ? `${left.gems} gem${left.gems > 1 ? 's' : ''}` : '', ...Object.entries(left.materials).map(([k, v]) => `${v} ${k}`)].filter(Boolean);
  notes.push({ text: conduct(result, run.hero), color: '#5a3a7a' });          // a remark on their behaviour, as on a school report
  // carried home, or called back: what was kept, and what was gained all the same
  const found = result.found || { gold: 0, gems: 0, materials: {} }, plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (result.kind === 'failed') {
    const lost = [found.gold > result.loot.gold ? `${found.gold - result.loot.gold} gold` : '', found.gems ? plural(found.gems, 'gem') : '', ...Object.entries(found.materials).map(([k, v]) => `${v} ${k}`)].filter(Boolean);
    notes.push({ text: result.loot.gold ? `Kept: ${result.loot.gold} of the ${found.gold} gold they were carrying.` : found.gold || lost.length ? 'Kept: nothing.' : 'Kept: nothing. There was nothing to keep.', color: result.loot.gold ? '#3d2c22' : '#a8322a' });
    if (lost.length) notes.push({ text: `Dropped on the way home: ${lost.join(', ')}.`, color: '#a8322a' });
  }
  if (result.kind !== 'won') notes.push({ text: result.loot.xp > 0 ? `Gained all the same: ${result.loot.xp} experience.` : 'Gained: no experience this time.', color: result.loot.xp > 0 ? '#3d7a3a' : undefined });
  if (result.hero.levelsGained) {
    const was = heroStats(result.hero.level - result.hero.levelsGained, result.traits, result.kit, result.mood), now = heroStats(result.hero.level, result.traits, result.kit, result.mood);
    notes.push({ text: `Level ${result.hero.level}: health ${was.hpMax} to ${now.hpMax}, attack ${was.atk} to ${now.atk}` + (now.def > was.def ? `, defence ${was.def} to ${now.def}` : '') + '.', color: '#3d7a3a' });
  }
  const need = (k) => KNOW_AT[MOBS[k] && MOBS[k].rank === 'boss' ? 'boss' : 'normal'];
  const learning = Object.keys(result.learned || {}).filter((k) => CREATURE[k] && !(result.nowKnown || []).includes(k) && (result.knows[k] || 0) < need(k)).map((k) => `${CREATURE[k]} ${result.knows[k]}/${need(k)}`);
  if (learning.length) notes.push({ text: `Learning what hurts: ${learning.join(', ')}.`, color: '#3d7a3a' });
  if (things.length) notes.push({ text: `Left behind, no room in the pack: ${things.join(', ')}`, color: '#a8322a' });
  const many = 1 + (result.mates || []).length, rated = level.power && ratedOf(level, result.hard || 0, many), had = many > 1 ? result.power : result.hero.power;
  if (result.kind === 'failed' && rated && had < rated[1]) notes.push({ text: `This place is rated power ${rated[0]} to ${rated[1]}${result.hard ? ` on ${HARD[result.hard].name.toLowerCase()}` : ''}${many > 1 ? ` for ${many} together` : ''}; ${many > 1 ? 'the party' : result.hero.name} has ${had}.`, color: '#a8322a' });
  if (result.nowKnown && result.nowKnown.length) notes.push({ text: `Now knows what hurts ${result.nowKnown.map((k) => CREATURE[k] || k).join(', ')}.`, color: '#3d7a3a' });
  for (const q of result.quests || []) { const Q = QUESTS[q.id]; if (Q) notes.push(q.got >= q.n ? { text: `Quest done: ${Q.title}. Hand it in to ${GIVERS[Q.by].name.split(',')[0]}.`, color: '#3d7a3a' } : { text: `Quest not finished: ${Q.title}.`, color: '#a8322a' }); }
  if (result.form < 0.93) notes.push({ text: 'An off day: nothing landed right.' }); else if (result.form > 1.07) notes.push({ text: 'On fine form today.' });
  // those who went along
  for (const g of result.goats || []) notes.push(g.kind && g.kind !== 'goat' ? { text: `${g.name} the ${PETS[g.kind].name.toLowerCase()} fought ${g.hits} time${g.hits === 1 ? '' : 's'}` + (g.out ? ', then went home to rest until it is better.' : '.'), color: g.out ? '#a8322a' : '#3d7a3a' } : { text: `${g.name} the goat ${g.hits ? `butted ${g.hits} time${g.hits > 1 ? 's' : ''}` : 'watched'}` + (g.out ? ', then went home to graze until it feels better.' : '. Hungry now.'), color: g.out ? '#a8322a' : '#3d7a3a' });
  for (const m of result.mates || []) notes.push({ text: `${m.name}: ${m.out ? 'dropped out hurt' : result.kind === 'won' ? 'came through' : 'walked out'}` + (m.gained ? `, ${m.gained} experience` : '') + (m.levelsGained ? `, now level ${m.level}` : '') + '.', color: m.out ? '#a8322a' : '#3d7a3a' });
  if ((result.mates || []).length) notes.push({ text: `The gold is shared out ${result.mates.length + 1} ways for the walk to the pot.` });
  const me = desk && record ? game.heroes.find((h) => h.id === record.heroId) : null;
  if (me) { const d = moraleChange(me, result, result.kind === 'won' && !record.repeat); notes.push({ text: `Morale ${d >= 0 ? '+' : ''}${d}` + (result.kind === 'failed' ? ': they will need to rest.' : ''), color: d < 0 ? '#a8322a' : '#3d7a3a' }); }
  if (result.settledHere) {                                // the last monster of the dungeon fell on this run
    notes.unshift({ text: `DUNGEON SETTLED! You have vanquished the evil from ${level.name}! Great work. Now you can beautify the dungeon and make it a wonderful place.`, color: '#a8641a' },
      { text: 'Villagers move in. Press Visit on its card in the village to see them at home.', color: '#3d7a3a' },
      { text: 'Buy decorations for it there: flowers, gardens, lamps, fountains and more. Each one lifts the town score.', color: '#3d7a3a' },
      { text: 'Build defences, or the monsters creep back in time: a gate, walls, a lookout tower, traps and guards.', color: '#3d7a3a' },
      { text: 'Later the Dungeon Hiring Hall and the Creature Shop bring dwellers, designers, painters and animals.', color: '#3d7a3a' });
    hud.banner('DUNGEON SETTLED!'); sfx('levelup');
    const shells = [[2.6, 0.5, 1.4], [0.4, 2.4, 1.9], [2.6, 1.9, 0.4], [1.3, 0.7, 2.8], [0.5, 1.5, 2.8], [2.6, 0.9, 0.5], [0.6, 2.6, 0.9]], hx = run.hero.x, hy = run.hero.y;
    for (let i = 0; i < 16; i++) setTimeout(() => { sparks.firework(hx + (Math.random() - 0.5) * 9, hy + Math.random() * 2, 0.4, shells[i % shells.length]); sfx('whistle'); }, 200 + i * 380);
  }
  hud.showReport(result, buttons, notes);
  playMusic('report');
  if (result.kind === 'retreat') sfx('retreat');
}
// "Send again" as it stands: grey for anyone who must rest first, and with the health they would set out on if they are hurt.
function againButton() {
  const crew = [record.heroId, ...(record.party || [])].map((id) => game.heroes.find((h) => h.id === id)), why = againWhy(crew, record.levelId, Date.now());
  if (game.pop && popOf(game, record.levelId, Date.now()).settled) return { off: true, label: 'Settled: no monsters left' };      // nobody can be sent to a settled dungeon
  if (why) return { off: true, label: why === 'out' ? 'Send again' : `Send again: ${why}` };
  const low = Math.min(...crew.map((h) => h.health ?? 1));
  return { off: false, label: low < 0.995 ? `Send again at ${Math.round(low * 100)}% health` : 'Send again' };
}
async function again() {
  if (!desk) { startSolo(); return; }
  const out = await desk.send(record.heroId, record.levelId, 'here', record.party || []);
  if (out) attach(out.rec); else hud.say('Not just now.');
}

let aside = 0;
const pan = { x: 0, y: 0 }; let pxWorld = 0.02, drag = null;      // joined floors: the view dragged away from the adventurer, and a drag under way
const mouse = { x: 0, y: 0 }, follow = new THREE.Vector3(level.floors[0].start.x + 0.5, level.floors[0].grid.h - 2, 0), focusPoint = new THREE.Vector3(), v3 = new THREE.Vector3();
function placeCamera(t, dt) {
  zoom += (zoomTo - zoom) * Math.min(1, dt * (glide ? 2.2 : 16));
  const h = run ? run.hero : null;
  const [ox, oy] = view.slideOffset();      // still coming down the rope from the floor above
  if (h) { follow.x += (h.x + ox - follow.x) * Math.min(1, dt * 4); follow.y += (Math.min(h.y + oy, world.size.h + 0.5) - follow.y) * Math.min(1, dt * 4); }
  if (holdCam) follow.set(holdCam[0], holdCam[1], 0);
  const wideH = Math.max(world.size.h + 3, (world.size.w + 2) / camera.aspect), closeH = 5.2;
  const zin = Math.max(0, zoom), out = JOINED ? Math.max(0, -zoom) : 0;      // out: past the floor to the whole dungeon (joined floors only)
  let sx = world.centre.x, sy = world.centre.y, stackH = wideH;
  if (JOINED && !world.daylightAt) {      // found once per floor, then set only when the zoom changes: walking the whole floor every frame cost time
    if (!world.dims) { world.dims = []; world.group.traverse((q) => { if (q.isAmbientLight || q.isDirectionalLight) { q.userData.base ??= q.intensity; world.dims.push(q); } }); }
    if (world.dimOut !== out) { world.dimOut = out; for (const q of world.dims) q.intensity = q.userData.base * (1 + 2.5 * out); }
  }      // the other floors are lit only by these, which reach everywhere: brighter as the view opens out
  if (out) { const o = stack.at[current], b = stack.box; sx = (b.x0 + b.x1) / 2 - o.x; sy = (b.y0 + b.y1) / 2 - o.y; stackH = Math.max(b.y1 - b.y0 + 4, (b.x1 - b.x0 + 4) / camera.aspect); }
  const viewH = out ? lerp(wideH, stackH, out) : lerp(wideH, closeH, zin), dist = viewH / (2 * Math.tan(rad(FOV / 2)));
  aside += ((mode === 'report' ? viewH * camera.aspect * 0.27 : 0) - aside) * Math.min(1, dt * 2);     // step aside so the report card does not cover the adventurer
  if (!JOINED) pan.x = pan.y = 0;
  pxWorld = viewH / window.innerHeight;      // how far one pixel of dragging moves the view
  const tx = pan.x + (out ? lerp(world.centre.x, sx, out) : lerp(world.centre.x, follow.x + (h ? h.face * 0.5 : 0), zin) + aside * zin), ty = pan.y + (out ? lerp(world.centre.y, sy, out) : lerp(world.centre.y, follow.y + 1.2, zin)) - (run && run.mates.length ? viewH * Math.min(0.5, (PARTY_H + 14) * hud.zoom / window.innerHeight) * 0.5 : 0);      // a party's boxes cover the foot of the window: everything is drawn higher, clear of them
  const swayX = Math.sin(t * 0.21) * 0.3 + mouse.x * 0.6 + (Math.random() - 0.5) * view.shake, swayY = Math.sin(t * 0.17 + 1) * 0.14 - mouse.y * 0.35 + (Math.random() - 0.5) * view.shake;
  if (dist * 1.15 + 120 > camera.far) { camera.far = dist * 1.15 + 120; camera.updateProjectionMatrix(); }      // zoomed right out over a very wide floor (area four) the camera stands further off than it could see: the screen went black
  if (camFrom) { camOff = { x: camFrom.x - tx, y: camFrom.y - ty }; camFrom = null; }      // a floor change: start from where the view was, then glide
  if (camOff) { const k = Math.exp(-dt * 3.2); camOff.x *= k; camOff.y *= k; if (!(Math.hypot(camOff.x, camOff.y) >= 0.01)) camOff = null; }      // NaN ends the glide too
  const cx = tx + (camOff ? camOff.x : 0), cy = ty + (camOff ? camOff.y : 0); lastCam = { x: cx, y: cy };
  camera.position.set(cx + swayX, cy + Math.sin(PITCH) * dist + swayY, Math.cos(PITCH) * dist);
  camera.lookAt(cx, cy, 0);
  camera.updateMatrixWorld();
  focusPoint.set(follow.x, follow.y + 0.8, 0).project(camera);
  return clamp(focusPoint.y * 0.5 + 0.5, 0.2, 0.8);
}
const project = (x, y, z = 0) => { v3.set(x, y, z).project(camera); return [(v3.x * 0.5 + 0.5) * window.innerWidth, (-v3.y * 0.5 + 0.5) * window.innerHeight]; };

// ── the very first thing a new player is told (SAYINGS.first), and a remark a little way into their first run (SAYINGS.second) ──
let firstRun = false, remarked = false;
const hintsOn = () => (desk ? game.settings.hints !== false : save.hints !== false) && !params.has('nohints');
let firstName = '', firstVoice = null;
// The name is given: say what kind of game this is (unless hints are off), then set off.
function named(name) {
  firstName = name; mode = 'picking'; hud.askVoice(name);
}
function picked(voice) {
  firstVoice = voice; hud.picking = null;
  if (hintsOn()) { mode = 'hint'; hud.showHint(SAYINGS.first); } else setOff();
}
async function setOff() {
  mode = 'idle'; hud.hint = null;
  if (desk) attach((await desk.begin(firstName, firstVoice)).rec); else { save.name = firstName; save.voice = firstVoice; storeSave(); startSolo(); }
}

// ── the player's hands ──
// A cracked wall can be clicked to send the adventurer to look at it. Gives the number of the hidden room behind it, or -1.
function overSecretWall(cx, cy) { return !run || !nudges || mode !== 'run' ? -1 : secretsOf(run.floor).findIndex((s, i) => run.secrets[i].state === 'hidden' && overWall(s, cx, cy)); }
function overWall(secret, cx, cy) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [wx, wy] of secret.wall) for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const p = project(wx + ox, wy + oy, 1.5); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
  }
  const near = touch.on ? 20 : 8;
  return cx > x0 - near && cx < x1 + near && cy > y0 - near && cy < y1 + near;
}
// ── the player's hand ──  With nudges on, the pointer over the dungeon is a pink hand that taps the air. A click with it
// points at a place: the adventurer answers, may stop or walk over, and a creature is struck if there is god hand left.
const HAND = ['........11......', '.......1221.....', '.......1221.....', '.......1221.....', '.......1221.....', '.......122111...', '....11.12212211.', '...121.122122121', '...1221222222221', '....122222222221', '....122222222221', '.....12222222221', '.....1222222221.', '......122222221.', '.......1222221..', '.......1111111..'];
const handFrames = [0, 1, 2, 1].map((lift) => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 40; const g = cv.getContext('2d'), s = 2;
  HAND.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; g.fillStyle = ch === '1' ? '#5a1038' : y < 6 ? '#ff9ad0' : '#ff5fb4'; g.fillRect(x * s, (y + lift) * s + 2, s, s); }));
  if (lift === 0) { g.fillStyle = '#fff2a8'; for (const [x, y] of [[4, 1], [12, 1], [2, 5]]) g.fillRect(x * s, y * s, s, s); }      // a twinkle as the finger comes down
  return `url(${cv.toDataURL()}) ${8 * s + 1} ${2 + lift * s}, pointer`;
});
const hotFrames = [0, 2, 0, 2].map((lift, n) => {              // over something it can touch: brighter, quicker, with sparks round the fingertip
  const cv = document.createElement('canvas'); cv.width = cv.height = 40; const g = cv.getContext('2d'), s = 2;
  HAND.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; g.fillStyle = ch === '1' ? '#7a1048' : y < 6 ? '#fff2a8' : '#ff8ad0'; g.fillRect(x * s, (y + lift) * s + 2, s, s); }));
  g.fillStyle = n % 2 ? '#ffffff' : '#ffd76a'; for (const [x, y] of n % 2 ? [[3, 2], [13, 2], [8, 0]] : [[4, 0], [12, 0], [2, 4], [14, 4]]) g.fillRect(x * s, y * s, s, s);
  return `url(${cv.toDataURL()}) ${8 * s + 1} ${2 + lift * s}, pointer`;
});
let handOn = false, handHot = false;
const handNow = () => (handHot ? hotFrames[Math.floor(performance.now() / 110) % hotFrames.length] : handFrames[Math.floor(performance.now() / 170) % handFrames.length]);
setInterval(() => { if (handOn) document.body.style.cursor = handNow(); }, 55);
// Whether the hand is over something that answers to it: the adventurer, a creature, a trap, a ladder, a chest or the like, a cracked wall.
function overThing(cx, cy) {
  if (!run || mode !== 'run') return false; if (overHero(cx, cy) || overSecretWall(cx, cy) >= 0) return true;
  const [x, y] = worldAt(cx, cy), gx = Math.floor(x), gy = Math.floor(y);
  return run.mobs.some((m) => !m.dead && Math.hypot(m.x - x, (m.span ? m.y + m.r * 0.7 : m.y) - y) < m.r + 0.7) || run.traps.some((q) => !q.spent && x > q.x0 - 0.7 && x < q.x1 + 1.7 && Math.abs(q.y - y) < 1.6)
    || [0, 1, -1].some((dy) => run.grid.ladder(gx, gy + dy)) || run.floor.stops.some((s) => s.standAt && Math.abs(s.standAt[0] + 0.5 - x) < 1.6 && Math.abs(s.standAt[1] - y) < 2);
}
// The creature the pointer is on, for the note of what hurts it and what glances off. (A mimic that has not stirred is still a chest.)
// A finger has no hovering, so a tap on a creature holds its note up for a few seconds.
let pointerOnHud = false, tipHold = null;
function mobUnder(cx, cy) {
  const [x, y] = worldAt(cx, cy); let m = null, md = Infinity;
  for (const q of run.mobs) { if (q.dead || (q.mind === 'mimic' && !q.awake)) continue; const d = Math.hypot(q.x - x, (q.span ? q.y + q.r * 0.7 : q.y) - y); if (d < q.r + 0.6 && d < md) { md = d; m = q; } }
  return m;
}
function creatureTip() {
  if (!run || mode !== 'run' || run.ending) return null;
  let m = null;
  if (tipHold && performance.now() < tipHold.until) m = run.mobs.find((q) => q.id === tipHold.id && !q.dead) || null;
  else if (!touch.on && !pointerOnHud && !holding) m = mobUnder(pointerAt.x, pointerAt.y);
  if (!m) return null;
  const d = MOBS[m.kind], h = run.hero, boss = d.rank === 'boss', called = CREATURE[m.kind] || (d.like && CREATURE[d.like] ? m.kind + 's' : m.kind + 's'), name = m.mini ? m.name : boss ? called : called.replace(/ves$/, 'f').replace(/s$/, '');
  return { name: name[0].toUpperCase() + name.slice(1), weak: d.weak || null, resist: d.resist || null, x: m.x, y: m.y + (m.span ? m.r : 0.1), r: m.r, top: m.y + m.r * 2.4 * (m.big || 1) + 0.5, heroX: h.x, heroTop: h.y + 2.6, hp: Math.max(0, Math.ceil(m.hp)), hpMax: Math.ceil(m.hpMax || m.hp),
    known: run.knowsOf(m.kind), who: h.name || 'The adventurer', has: !!d.weak && h.weapons.some((w) => WEAPONS[w].blow === d.weak), wields: h.weapon };
}
// joined floors: when the adventurer is out of sight, an arrow at the edge of the window points the way to them
function awayArrow() {
  const h = run.hero, [x, y] = project(h.x, h.y + 0.9, 0.3), W = window.innerWidth, H = window.innerHeight, m = 30, top = 44 * hud.zoom, foot = 70 * hud.zoom;      // clear of the buttons along the top and the adventurer's box at the foot
  if (x > m && x < W - m && y > top && y < H - foot) return null;
  const cx = W / 2, cy = (top + H - foot) / 2, dx = x - cx, dy = y - cy, k = Math.min((W / 2 - m) / Math.max(1e-3, Math.abs(dx)), ((H - foot - top) / 2) / Math.max(1e-3, Math.abs(dy)));
  return { x: cx + dx * k, y: cy + dy * k, a: Math.atan2(dy, dx) };
}
// The adventurer only notices what is on their own floor and near them: further off than REACH, they hear something, but not what.
const REACH = 30, UNHEARD = ['What was that?', 'Huh?', "I didn't hear that.", "Sorry, you're a bit far away.", 'Did I just hear something?', 'Hello? Anyone there?',
  'Was that the wind?', 'Speak up!', "Can't hear you from here.", 'Somebody say something?', 'Probably nothing.', "Was that a bat? I'll pretend it was a bat.",
  'Pardon?', 'Hmm? Too far off.', 'Something squeaked. Not my problem.', 'Come closer if you mean me.'];
let unheardAt = 0, unheardLast = -1;
function inReach(wx, wy) {
  if (!(wx >= 0 && wx <= world.size.w && wy >= 0 && wy <= world.size.h)) return false;      // another floor (joined floors), or outside this one
  const h = run.hero; if (Math.hypot(wx - h.x, wy - h.y) <= REACH) return true;
  if (performance.now() - unheardAt > 1800) { let i; do i = Math.floor(Math.random() * UNHEARD.length); while (i === unheardLast); unheardLast = i; unheardAt = performance.now(); hud.say(UNHEARD[i]); }
  return false;
}
// Where in the dungeon the pointer is: on the plane the adventurers walk in.
function worldAt(cx, cy) {
  v3.set(cx / window.innerWidth * 2 - 1, -(cy / window.innerHeight) * 2 + 1, 0.5).unproject(camera); v3.sub(camera.position).normalize();
  const k = (0.3 - camera.position.z) / v3.z; return [camera.position.x + v3.x * k, camera.position.y + v3.y * k];
}
// Holding the button down on the adventurer picks them up: they hang from the hand, wriggling, and go back where they were when let go.
let holdTimer = null, holdTap = null, holding = false; const pointerAt = { x: 0, y: 0 };
function overHero(cx, cy) { if (!run || !nudges || mode !== 'run') return false; const h = run.hero, a = project(h.x, h.y, 0.3), b = project(h.x, h.y + 1.9, 0.3), tall = Math.max(24, a[1] - b[1]); return Math.abs(cx - a[0]) < tall * 0.45 && cy < a[1] + 6 && cy > b[1] - 6; }
function letGo() { holdTap = null; if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } if (holding) { holding = false; nudge('drop'); return true; } return false; }
let pull = null;                                             // the report card being dragged up or down
window.addEventListener('wheel', (e) => { if (mode === 'report' && shutAt) shutAt = Date.now() + SHUT_AFTER * 1000; if (mode === 'report' && hud.scrollReport(e.deltaY * 0.3)) return; glide = false; zoomTo = clamp(zoomTo - e.deltaY * 0.0012, JOINED ? -1 : 0, 1); }, { passive: true });
onPinch(() => { pull = null; }, (ratio) => { glide = false; zoomTo = clamp(zoomTo + Math.log(ratio) * 0.9, JOINED ? -1 : 0, 1); });       // two fingers zoom, as the wheel does
window.addEventListener('pointermove', (e) => {
  pointerAt.x = e.clientX; pointerAt.y = e.clientY;
  if (sliding) { slide(e.clientX); return; }
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) > 7) drag.moved = true; if (drag.moved) { pan.x -= dx * pxWorld; pan.y += dy * pxWorld; drag.x = e.clientX; drag.y = e.clientY; document.body.style.cursor = 'grabbing'; return; } }
  if (e.pointerType !== 'touch') { mouse.x = e.clientX / window.innerWidth * 2 - 1; mouse.y = e.clientY / window.innerHeight * 2 - 1; }
  if (pull && hud.report) { const R = hud.report, d = (e.clientY - pull.y) / hud.zoom; pull.y = e.clientY; hud.scrollReport(pull.bar && R.bar ? d * R.max / R.bar.travel : -d); }
  if (e.pointerType === 'touch') return;
  const overButton = hud.hover(e.clientX, e.clientY); pointerOnHud = !!overButton; handOn = !overButton && nudges && mode === 'run' && !!run && !run.ending; handHot = handOn && overThing(e.clientX, e.clientY);
  document.body.style.cursor = handOn ? handNow() : overButton || overSecretWall(e.clientX, e.clientY) >= 0 ? 'pointer' : 'default';
});
function leave(how) {                                 // done with this run: its window closes, or the town opens
  if (framed) window.parent.__closeFrame(window.frameElement);
  else if (how === 'town') desk.town(params.has('intro'));
  else if (window.desk) window.close(); else desk.town();
}
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;      // only the left button: a right-click or wheel-click pointed and spent the god hand
  const finger = e.pointerType === 'touch', before = hud.armed, hit = finger ? hud.tap(e.clientX, e.clientY) : hud.click(e.clientX, e.clientY);
  if (hit) sfx('click');
  if (finger && run && mode === 'run') { const m = hit ? null : mobUnder(e.clientX, e.clientY); tipHold = m ? { id: m.id, until: performance.now() + 3500 } : null; }
  if (mode === 'naming') { if (hit === 'setoff') nameDone(); return; }
  if (mode === 'picking') { if (hit && hit.startsWith('voice:')) picked(hit.slice(6)); return; }
  hud.armed = null;
  if (finger && hit && /^pack:(equip|potion)/.test(hit) && before !== hit) { hud.armed = hit; return; }       // no pointer to hold over it: the first tap says what it is, the second uses it
  if (mode === 'hint') { if (hud.hint.age > 0.3) setOff(); return; }       // any click starts
  if (hit && hit.startsWith('look:')) { sliding = hit; slide(e.clientX); return; }
  if (hit === 'look') { lookOpen = !lookOpen; return; }
  if (hit === 'lookreset') { setLook(lookOf(null)); return; }
  const off = hit ? null : hud.outside(e.clientX, e.clientY);              // a click outside a box closes it
  if (hit === 'hintbox' || off === 'hintbox') { hud.hint = null; return; }
  if (hit === 'lookshut' || off === 'lookshut') { lookOpen = false; return; }
  if (mode === 'report' && shutAt) shutAt = Date.now() + SHUT_AFTER * 1000;      // still being looked at
  if (off && mode === 'report' && hud.report.age > 1.5) { sfx('click'); leave(off); return; }
  if (!hit && mode === 'report' && hud.report && hud.report.max) { const b = hud.report.bar, x = e.clientX / hud.zoom; pull = { y: e.clientY, bar: !!b && x >= b.x && x < b.x + b.w }; document.body.setPointerCapture(e.pointerId); return; }
  if (hit === 'again') again();
  else if (hit === 'town' || hit === 'close') leave(hit);
  else if (hit && hit.startsWith('pack:')) { const k = hit.slice(5); if (!nudge(k) && k === 'potion' && run && mode === 'run') hud.float(run.hero.hp >= run.hero.hpMax ? 'Not hurt: nothing to heal' : 'Cannot drink just now', run.hero.x, run.hero.y + 2.2, '#ffe36a'); }       // a draught to drink, a weapon to take up, or the pack handed back to the adventurer
  else if (hit === 'retreat') nudge('retreat');
  else if (hit === 'centre') { pan.x = pan.y = 0; glide = false; if (zoomTo < 0.5) zoomTo = 0.72; }
  else if (hit === 'nudges') { nudges = !nudges; if (run) run.allowNudges = nudges; if (desk) desk.setting('nudges', nudges); else { save.nudges = nudges; storeSave(); } }
  else if (hit === 'speed') speed = speed >= 4 ? 1 : speed * 2;
  else if (hit === 'mute') { setMuted(!isMuted()); if (desk) desk.setting('muted', isMuted()); }
  else if (!hit) {
    const i = overSecretWall(e.clientX, e.clientY);
    if (JOINED && i < 0 && !(nudges && run && mode === 'run')) drag = { x: e.clientX, y: e.clientY, moved: false, then: null };      // nothing to point at: the press can only drag the view
    if (i >= 0 && inReach(...secretsOf(run.floor)[i].wall[0]) && nudge(i ? 'secret:' + i : 'secret')) { const [wx, wy] = secretsOf(run.floor)[i].wall[0]; sfx('click'); sparks.burst(wx + 0.5, wy + 1, 1.6, [2.2, 2.0, 1.2], { count: 12, speed: 1.6, life: 0.6 }); }
    else if (i < 0 && nudges && run && mode === 'run') {      // the hand points: wherever it is, the adventurer is told
      pointerAt.x = e.clientX; pointerAt.y = e.clientY;
      if (overHero(e.clientX, e.clientY)) { const x0 = e.clientX, y0 = e.clientY; holdTimer = setTimeout(() => { holdTimer = null; holdTap = null; if (nudge('lift')) { holding = true; sfx('jump'); } }, 260); holdTap = () => { const [px, py] = worldAt(x0, y0); if (nudge(`point:${px.toFixed(1)}:${py.toFixed(1)}`)) sfx('click'); }; return; }      // a quick tap pokes them; holding lifts them
      const [wx, wy] = worldAt(e.clientX, e.clientY), onFloor = wx >= 0 && wx <= world.size.w && wy >= 0 && wy <= world.size.h;      // another floor is out of the adventurer's reach: a click there tells them nothing
      const point = () => { if (onFloor && inReach(wx, wy) && nudge(`point:${wx.toFixed(1)}:${wy.toFixed(1)}`)) { sfx('click'); sparks.burst(wx, wy, 0.6, [2.4, 0.7, 1.6], { count: 10, speed: 1.4, up: 0.6, life: 0.5 }); } };
      if (JOINED) drag = { x: e.clientX, y: e.clientY, moved: false, then: point }; else point();      // joined floors: a press may be the start of a drag, so the pointing waits for the button to come up
    }
  }
});
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (e) => { if (drag) { const d = drag; drag = null; if (!d.moved && d.then && e.type === 'pointerup') d.then(); }
  pull = null; sliding = null; if (holdTimer && holdTap) { const tap = holdTap; clearTimeout(holdTimer); holdTimer = null; holdTap = null; tap(); } else letGo(); });      // the tap is kept beside the timer: in a browser a timer is a number, and a number cannot carry it
// a name can be typed straight in, or in the text box a tablet needs before it will show its keyboard
const nameBox = document.getElementById('name');
function nameDone() { const name = hud.key({ key: 'Enter' }); nameBox.blur(); nameBox.style.display = 'none'; window.scrollTo(0, 0); if (name) { sfx('click'); named(name); } }
nameBox.addEventListener('input', () => { const text = hud.typeName(nameBox.value); if (nameBox.value !== text) nameBox.value = text; });
nameBox.addEventListener('blur', () => window.scrollTo(0, 0));
nameBox.addEventListener('pointerdown', (e) => e.stopPropagation());
function placeNameBox() {
  const box = mode === 'naming' && hud.naming && hud.naming.box; if (!box) { if (nameBox.style.display === 'block') nameBox.style.display = 'none'; return; }
  const [x, y, w, h] = box; Object.assign(nameBox.style, { display: 'block', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  if (document.activeElement !== nameBox) nameBox.value = hud.naming.text;
}
window.addEventListener('keydown', async (e) => {
  if (mode === 'naming' && document.activeElement === nameBox) { if (e.key === 'Enter') { e.preventDefault(); nameDone(); } return; }
  const by = { ArrowUp: -14, ArrowDown: 14, PageUp: -80, PageDown: 80, Home: -9999, End: 9999 }[e.key];
  if (by && mode === 'report' && hud.scrollReport(by)) { e.preventDefault(); return; }
  if (mode === 'naming') {
    e.preventDefault(); if (e.key === 'Enter') nameDone(); else hud.key(e);
    return;
  }
  if (mode === 'hint') { e.preventDefault(); if (!e.repeat && hud.hint.age > 0.3) { sfx('click'); setOff(); } return; }       // any key
  if (e.key === 'm' || e.key === 'M') setMuted(!isMuted());
  if (!desk) { if (e.key === '1') speed = 1; if (e.key === '2') speed = 2; if (e.key === '3') speed = 4; }
});

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  lens.setSize(); hud.resize(w, h);
}
window.addEventListener('resize', resize);
resize();

// ── which way in? ──
if (record) attach(record);
else if (desk && game.heroes.length && game.heroes[0].runId) attach((await desk.run(game.heroes[0].runId)).rec);
else if (desk && !params.has('intro')) { hud.say('That adventurer is already home.'); setTimeout(() => window.close(), 2500); }
else if (!desk && save.name) startSolo();
else { mode = 'naming'; hud.askName(''); }

window.__hud = hud;                                         // testing aid

// ── every frame ──
let last = performance.now(), t = 0, talked = 0;
function frame(now) {
  requestAnimationFrame(frame);      // asked first: one error in a frame no longer stops the picture for good
  if (framed && window.frameElement && window.frameElement.parentElement.classList.contains('min')) { last = now; return; }      // minimised: nothing to draw, and it catches up when it is opened again
  governor.frame((now - last) / 1000);
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;      // never backwards: the first frame after a long load can carry a time from before it
  t += dt;
  let alpha = 1;
  if (mode === 'run' && run) {
    if (view.freeze > 0 && (desk || speed === 1)) view.freeze -= dt;      // a held breath when a blow lands
    else if (desk) alpha = keepPace(false);
    else {
      acc += dt * speed;
      while (acc >= TICK && !run.finished) {
        run.tick(); acc -= TICK; step++;
        for (const e of run.drain()) show(e, false);
      }
      alpha = clamp(acc / TICK, 0, 1);
    }
  }
  if (mode === 'run' && run && firstRun && !remarked && run.t > 9 && !run.ending) {       // a word about the newcomer, once
    remarked = true;
    if (run.t < 45 && hintsOn()) { hud.showHint(SAYINGS.second, touch.on ? 'Tap here to close' : 'Click here to close', true); if (desk) desk.setting('toldFirst', true); }
  }
  if (run) view.liftAt = holding && run && run.hero.lifted ? worldAt(pointerAt.x, pointerAt.y) : null; if (holding && run && !run.hero.lifted) holding = false;      /* the sim set them down by itself */
    view.frame(run, mode === 'run' ? alpha : 1, dt, t);
  // a glint on the cracked wall now and then, so a watchful player may think to click it
  if (mode === 'run' && nudges) for (const [i, s] of secretsOf(run.floor).entries()) if (run.secrets[i].state === 'hidden' && Math.random() < dt * 1.4) {
    const wall = s.wall, [wx, wy] = wall[Math.floor(Math.random() * wall.length)];
    sparks.burst(wx + 0.5, wy + 0.5, 1.6, [2.4, 2.2, 1.4], { count: 1, speed: 0.3, up: 0.2, gravity: 0, life: 0.7, spread: 0.8 });
  }
  sparks.update(dt);
  const focusY = placeCamera(t, dt);
  if (world.daylightAt) { dayK += (world.daylightAt(run.hero.x, run.hero.y + 0.6) - dayK) * 0.05; world.setDay(dayK); view.lampK = lerp(1, 0.22, dayK); }      // in a tunnel the day goes out and the lantern comes into its own
  world.update(t, renderer.domElement.height, FOV, camera);
  lens.render(scene, camera, focusY, zoom < 0 || Math.hypot(pan.x, pan.y) > 1 ? lerp(level.area >= 3 ? 0.42 : 0.3, 1.2, Math.min(1, Math.max(-zoom * 2, Math.hypot(pan.x, pan.y) / 6))) : lerp(level.area >= 3 ? 0.42 : 0.3, 0.17, zoom));      // over the whole dungeon everything is in focus

  veil = Math.max(0, veil - dt * 2.2);
  hud.draw(dt, { project, running: !!run && mode !== 'naming' && mode !== 'picking', hero: run && run.hero, mobs: run ? run.mobs : [], level, time: run ? run.t : 0, speed: desk ? null : speed, nudges, muted: isMuted(),
    floor: run ? run.floorIndex + 1 : 1, floors: level.floors.length, rated: run && level.power ? ratedOf(level, run.hardness, run.many) : level.power, hard: run ? HARD[run.hardness].name : '', quests: run ? run.quests : [], tip: creatureTip(), veil, drunk: !!run && mode === 'run' && run.drunk(), mates: run ? run.mates : [], goats: run ? run.goats : [], look: lookOpen && mode === 'run' ? look : null, power: run ? run.power : 0, monsters: monstersLeft(), centre: JOINED && !!run && (Math.hypot(pan.x, pan.y) > 1 || zoom < -0.05), away: JOINED && run ? awayArrow() : null });
  if (hud.hint && hud.hint.floating && hud.hint.typed > (hud.hint.ticked || 0) + 2) { hud.hint.ticked = hud.hint.typed; sfx('talk'); }
  if (hud.bubble && hud.bubble.typed > talked + 2) { talked = hud.bubble.typed; sfx('talk'); } else if (!hud.bubble || hud.bubble.typed < talked) talked = 0;
  placeNameBox();
  if (hud.reportSound) { sfx(hud.reportSound); hud.reportSound = null; }
  window.__frames = (window.__frames || 0) + 1; if (window.__frames === 2) ready();
}
requestAnimationFrame(frame);
