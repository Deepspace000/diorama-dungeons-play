// The town window: the hub of the game. Shows the island, who is at home and who is out, and
// lets the player hire adventurers and send them into dungeons. The game itself is kept by the
// desktop app; this window only shows it and passes on what the player asks for.
import * as THREE from 'three';
import { buildTown, YAW } from './town.js';
import { buildTavernInside, buildTavernUpstairs } from './tavern.js';
import { buildRoom, hasRoom, ROOM_SPRITES } from './rooms.js';
import { loadSprites, PixelSprite } from './sprite.js';
import { softTex } from './assets.js';
import { Sparks } from './fx.js';
import { Lens } from './post.js';
import { Governor } from './pace.js';
import { defenceRows, defenceHeight, drawDefences } from './defcard.js';
import { drawHall, drawCritters, drawGarden, gardenLines } from './folkwin.js';
import { drawGuide } from './guidewin.js';
import { defOf } from './game/defences.js';
import { Hud, drawText, textWidth, wrapText, drawIcon, drawSlot } from './hud.js';
import { DUNGEONS, AREAS, sizeFeel } from './levels.js';
import { SETTLE } from './game/antics.js';
import { discountOf, nextDiscountAt } from './game/value.js';
import { PITCHES, POSTER_STYLE, STRENGTHS } from './game/posters.js';
import { ASSETS } from './assets.js';
import { webDesk } from './webdesk.js';
import { VOICE_LINES, BARKS, tongue, talkNow } from './sim/barks.js';
import { useWords } from './game/script.js';
import { progress, ready, painted } from './loading.js';
import { GOATS, GOAT, goatGoes, goatWell } from './game/goats.js';
import { PETS, PET_LIMIT, petLevel, petWell, companionsOf } from './game/pets.js';
import { TAVERN_TALK, HOME_AGAIN, AT_PLACE, THANKS, SAYINGS, TALES } from './game/talk.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { touch, onPinch } from './touch.js';
import { villageLine } from './game/villagers.js';
import { TIRED, sleepNeed, sleepLeft, Game, popOf, pelletOf, questNeeds, moodOf, moodWord, shelfOf, shopsOpen, giveTo, plansFor, planIndex, slotsOf, MORALE, LOOKS, HEALTH, isDrunk, REWARD, rewardWait, hardestOpen } from './game/state.js';
import { decorOf, DECOR, DECOR_SCORE } from './game/decor.js';
import { BUILDINGS, ACTIVITIES, BREW, SHOPS, MATERIAL_PRICE, describe, UPGRADES, FOUND_AT, levelOf, upgradeOf, lacking, some, needsList } from './game/buildings.js';
import { heroStats, heroPower, partyPower, MOBS, HARD, CROWD, ratedOf } from './sim/run.js';
import { HOUSES, HOUSE_COUNT, nextHouse, residentsOf, populationOf, gold as gp } from './game/houses.js';
import { GIVERS, QUESTS, PLACES_HIDDEN, QUESTS_AT_ONCE, askOf, payOf, taskOf } from './game/quests.js';
import { COLLECTORS, ARTEFACTS, wantedBy, artPay, setWorth } from './game/artefacts.js';
import { DRUNK, WEAPONS, PACKS, KNOW_AT, CREATURE, STYLES, KIN, SKILLS, WORN, PLACES, TONICS, KIT, TIERS, armourFor, HARM_NAMES, kitOf, roman, armOf, wornOf, doesWorn, levelled, lvOf } from './sim/gear.js';

window.addEventListener('error', (e) => console.error('page error:', e.message));
window.addEventListener('unhandledrejection', (e) => console.error('page error:', e.reason && (e.reason.stack || e.reason)));

const params = new URLSearchParams(location.search);
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), rad = THREE.MathUtils.degToRad;
const hoursText = (h) => (h >= 1.5 ? `${Math.round(h)} hours` : `${Math.max(1, Math.round(h * 60))} minutes`);
const clock = (sec) => (sec >= 3600 ? `${Math.floor(sec / 3600)}:${String(Math.floor(sec % 3600 / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}` : `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`);      // 4:05, or 8:59:18 from an hour up

// Opened in a plain browser there is no desktop app behind the window, so show a sample town.
const sample = {
  now: Date.now(), gold: 125, gems: 1, fame: 8, materials: { glowcap: 3 }, runs: [], away: [], watching: [],
  heroes: [Game.fit({ id: 1, name: 'Wren', look: 1, voice: 'chatty', traits: ['Kind', 'Curious'], level: 1, xp: 18, runId: null, repeat: null, doing: null, kit: { atk: 1 }, owned: ['sword', 'club'], weapons: ['sword', 'club'], knows: { slime: 4, bat: 1 }, morale: 52 }, Date.now())],
  built: { tavern: true, smith: true, park: true }, clears: { 1: { best: { letter: 'A', total: 86 }, count: 1, lastTime: 69 } }, settings: { nudges: true, notify: false, muted: true }, hire: { cost: 80, beds: 3, ok: true, why: '' }, score: 3, newFaces: 0, hard: {}, found: [], quests: { active: [], done: {}, wait: {} },
};
const nothing = async () => null;
const desk = params.has('sample') ? { state: async () => sample, onChange() {}, send: nothing, watch: nothing, hire: nothing, repeat: nothing, setting: nothing, awaySeen: nothing, act: nothing } : (window.desk || webDesk());

// ── the picture ──
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true; window.__gl = renderer; window.__scene = () => scene;      // testing aids
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = Number(params.get('exposure') || 1.15);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0818);
const FOV = 20, PITCH = rad(36);
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 10, 4000);      // far enough to see all four islands from the furthest zoom

await loadSprites([...Array.from({ length: LOOKS }, (_, i) => (i ? 'hero' + (i + 1) : 'hero')), 'door', 'window', 'sign', 'fire', 'keeper', ...GOATS.map((g) => g.coat), ...Object.values(GIVERS).map((g) => g.sprite), ...Object.values(COLLECTORS).map((g) => g.sprite), ...ROOM_SPRITES]);
const spriteOf = (look) => (look > 1 ? 'hero' + look : 'hero');
const portraits = {};                 // the same sprite sheets as flat pictures, for the posters
for (let look = 1; look <= LOOKS; look++) { const img = new Image(); img.src = `${ASSETS}sprites/${spriteOf(look)}.png`; portraits[look] = img; }
const DTINT = { glowcap: '#2dc8a0', burrow: '#a8743c', gallery: '#9a6ad8', web: '#e060a8', spore: '#78c040', rose: '#e8607a', peach: '#f0a070', cistern: '#40a8e0', kiln: '#f08030', lilac: '#b090e8', citrine: '#e8c030' };      // each dungeon's colour, for the hunter's shelf
const keepers = {};                   // the shopkeepers
for (const [id, S] of Object.entries(SHOPS)) { const img = new Image(); img.src = `${ASSETS}sprites/${S.face}.png`; keepers[id] = img; }
const goodsImg = new Image(), goodsMeta = await fetch(`${ASSETS}sprites/goods.json`).then((r) => r.json()); goodsImg.src = `${ASSETS}sprites/goods.png`;      // everything for sale, side by side
// Pets: a picture from their sheet (the first frame, or one asked for), fitted into a box with its feet on the bottom.
const petImg = {}, petMeta = {};
const goatImgId = (id) => GOATS.find((g) => g.id === id).coat;
const petSheet = (kind) => (kind === 'goat' ? 'goat1' : 'pet_' + kind);
function drawPet(c, id, x, y, bw, bh, frame = 0, pale = false) {
  if (!petImg[id]) { const i = new Image(); i.src = `${ASSETS}sprites/${id}.png`; petImg[id] = i; fetch(`${ASSETS}sprites/${id}.json`).then((r) => r.json()).then((m) => { petMeta[id] = m; }); }
  const i = petImg[id], m = petMeta[id]; if (!m || !i.complete) return;
  const k = Math.min(1, bw / m.frameW, (bh - 2) / (m.baseline + 3)); c.imageSmoothingEnabled = false; if (pale) c.globalAlpha = 0.45;
  c.drawImage(i, frame * m.frameW, 0, m.frameW, m.frameH, Math.round(x + (bw - m.frameW * k) / 2), Math.round(y + bh - 2 - m.baseline * k), Math.round(m.frameW * k), Math.round(m.frameH * k)); c.globalAlpha = 1;
}
function drawGoods(c, id, x, y, pale = false) {
  if (id.startsWith('pet:')) { drawPet(c, petSheet(id.slice(4)), x, y, 19, 19, 0, pale); return; }
  const n = goodsMeta.ids.indexOf(id), w = goodsMeta.size; if (n < 0 || !goodsImg.complete) return;
  c.imageSmoothingEnabled = false; if (pale) c.globalAlpha = 0.45; c.drawImage(goodsImg, n * w, 0, w, w, x, y, w, w); c.globalAlpha = 1;
}
// The same at just over half size, for lists of what something takes.
function drawSmall(c, id, x, y) { const n = goodsMeta.ids.indexOf(id), w = goodsMeta.size; if (n < 0 || !goodsImg.complete) return; c.imageSmoothingEnabled = false; c.drawImage(goodsImg, n * w, 0, w, w, x, y, 10, 10); }
progress(88); await painted();
const town = buildTown();
progress(94); await painted();
const inside = buildTavernInside(), upper = buildTavernUpstairs();
scene.add(town.group, inside.group, upper.group);
let place = params.get('place') === 'inside' || params.has('room') ? 'inside' : 'outside', fade = 0;      // which of the two you are looking at
// the other rooms you can go into (rooms.js): a shop or a residents' house, built the first time somebody goes in. roomKey: the one you are in, or null for the tavern
const rooms = new Map(); let roomKey = params.get('room') || null;
const roomOf = (k) => { if (!rooms.has(k)) { const r = buildRoom(k, rooms.size); rooms.set(k, r); scene.add(r.group); } return rooms.get(k); };
// People with something to ask stand about the town, at the farms and in the hidden places. They can be pointed at like anything else.
const folk = Object.entries(GIVERS).map(([id, G]) => ({ id: 'folk:' + id, giver: id, name: G.name, area: G.area, at: new THREE.Vector3(town.folk[id][0], 0.9, town.folk[id][1]), reach: 1.15 }));
// The collectors of artefacts, in front of the tavern (src/game/artefacts.js): always there, pointed at like the folk.
const dealers = Object.entries(COLLECTORS).map(([id, C]) => ({ id: 'collector:' + id, collector: id, name: C.name, at: new THREE.Vector3(town.collectors[id][0], 0.9, town.collectors[id][1]), reach: 1.15 }));
const foundIt = (id) => (state.found || []).includes(id), here = (s) => !s.giver || ((!GIVERS[s.giver].place || foundIt(GIVERS[s.giver].place)) && ((state.quests && state.quests.people) || 0) >= (GIVERS[s.giver].people || 0));      // the people who have moved in to the new houses are only there once the houses are
const sitesNow = () => (place === 'inside' && roomKey ? roomOf(roomKey).sites : place === 'inside' ? (floor && hasUp() ? upper.sites : hasUp() ? [...inside.sites.filter((q) => q.id !== 'beds'), inside.stairsSite] : inside.sites) : [...folk.filter(here), ...dealers, ...town.sites.filter((q) => !q.house || q.house <= (state.houses | 0) + 1)]);      // of the residents' houses, those standing (to go in) and the next one to buy
// who moves in as the houses fill: the people marked with a number of residents in quests.js
const nextMover = (before, after) => {
  const people = Object.values(GIVERS).filter((g) => g.people).sort((p, q) => p.people - q.people), now = people.find((g) => g.people > before && g.people <= after), later = people.find((g) => g.people > after);
  if (now) return `${now.name.replace(',', '')} moves in, and has something to ask of you.`;
  return later ? `${later.name.replace(',', '')} moves in once ${later.people} people live in the new houses.` : 'Nobody else is waiting to move in.';
};
const nameOf = (s) => (s.secret ? (foundIt(s.secret) ? PLACES_HIDDEN[s.secret].name : 'Something behind the trees') : s.name);
const hardOf = (L) => Math.min((state.hard && state.hard[L]) || 0, hardestOpen(state.clears[L], state)), ratingOf = (d, many = 1) => ratedOf(d, hardOf(d.id), many);        // how hard a dungeon is set, and what that makes it for so many going together
const TIMES = ['', '', 'twice', 'three times', 'four times', 'five times', 'six times'];
const wantedAt = (L) => state.quests.active.filter((e) => QUESTS[e.id] && QUESTS[e.id].level === L && e.got < QUESTS[e.id].n);
// The town and the Painted Hills are one picture: going from one to the other slides the view along the road.
let area = 1, glide = null, follow = null;                 // follow: the adventurer the view is staying with
const areaCentre = (n) => (n === 4 ? town.wilds.centre.z - town.centre.z : n === 3 ? town.crags.centre.z - town.centre.z : n === 2 ? town.hills.centre.z - town.centre.z : 0);
function lookTo(n) { follow = null; glide = { x: 0, z: areaCentre(n) }; chosen = null; hover = null; if (zoomTo > 1.6) zoomTo = 1; }
function go(where, key = null) { glide = null; follow = null; floor = 0; place = where; roomKey = where === 'inside' ? key : null; fade = 1; chosen = null; hover = null; pan.set(0, 0, 0); zoomTo = 1; sfx('thud'); }
const lens = new Lens(renderer, { flat: true }), governor = new Governor(renderer, lens);
const sparks = new Sparks(scene);
const blobTex = softTex('fx/blob.png');

let state = await desk.state(); useWords(state.settings);
let floor = params.get('floor') === '1' ? 1 : 0;                                             // inside the tavern: 0 the room below, 1 upstairs (once a bed has been bought beyond the first three)
const hasUp = () => !!(state && state.built && state.built.loft), room = () => (roomKey ? roomOf(roomKey) : floor && hasUp() ? upper : inside);
function goFloor(n) { floor = n && hasUp() ? 1 : 0; fade = 1; chosen = null; hover = null; pan.set(0, 0, 0); zoomTo = 1; sfx('step'); }
if (state.settings.muted || params.has('mute')) setMuted(true);

let chosen = null, hover = null, hoverWho = null, hoverGoat = null;
const guardsAll = [], guardsAt = new Map();      // the guards at the gates (see mindGuards)
// Gold reaches the pot when the one carrying it does: the game counts it at that moment, and here it spills in with a jingle.
const pour = (amount) => { sfx(amount >= 60 ? 'jinglebig' : 'jingle'); sparks.burst(town.pot.x, town.pot.y + 0.4, town.pot.z, [2.4, 1.7, 0.4], { count: 12 + Math.min(40, Math.round(amount / 3)), speed: 2.6, up: 3.2, life: 1.2 }); };
const exactPower = (h) => heroPower({ ...h, mood: moodOf(h) }, true);
const shorten = (text, room) => { if (textWidth(text) <= room) return text; let t = text; while (t && textWidth(t + '...') > room) t = t.slice(0, -1); return t.trimEnd().replace(/,$/, '') + '...'; };
const powerOf = (h) => heroPower({ ...h, mood: moodOf(h) }) - (isDrunk(h, Date.now()) ? 1 : 0);        // their power as it stands: morale, drink and all
const free = (h, now) => !h.runId && !h.haul && !(h.doing && h.doing.until > now && h.doing.what !== 'rest') && h.morale >= MORALE.spent && !h.weary;      // anyone not busy may be sent, however hurt

for (const f of [...folk, ...dealers]) {
  const sprite = new PixelSprite(f.giver ? GIVERS[f.giver].sprite : COLLECTORS[f.collector].sprite, { glow: 2.4 }), shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.55 })), [x, z] = f.giver ? town.folk[f.giver] : town.collectors[f.collector];
  sprite.group.position.set(x, 0.02, z); sprite.group.rotation.set(-0.3, YAW, 0, 'YXZ'); sprite.clock = Math.random(); sprite.setLight(town.spriteLight(x, 0.9, z, [0, 0, 0])); shadow.rotation.x = -Math.PI / 2; shadow.position.set(x, 0.04, z); scene.add(sprite.group, shadow); Object.assign(f, { sprite, shadow });
}
// Walk the view over to something, and open its card.
function showSite(site, card = true) { follow = null; place = 'outside'; glide = { x: site.at.x - town.centre.x, z: site.at.z - town.centre.z }; zoomTo = Math.max(zoomTo, 1.5); chosen = card ? site : null; hover = null; }

// ── adventurers standing about, leaving and coming home ──
const actors = new Map(), lightBuf = [0, 0, 0], noLight = [0, 0, 0];
// Left to themselves, adventurers wander off to wherever suits them: a walk from town.strolls, or a building if it has been built.
const LIKES = {
  quiet: ['pond', 'trail5', 'green', 'bridge', 'hives'], chatty: ['trader', 'park', 'barn', 'mill'], funny: ['park', 'trail2', 'barn'], dark: ['mine', 'trail3'], angry: ['road', 'smith', 'trail4'],
  scared: ['mill'], neurotic: ['library', 'trail1', 'hives'], optimistic: ['park', 'trail2', 'pond', 'bridge', 'mill'], rigid: ['road', 'armourer', 'trail1'], depressed: ['pond', 'mine', 'bridge'],
};
// Where somebody is. An adventurer is only ever in one place: in the tavern (within), somewhere out
// of doors (at x, z), or away down a dungeon (hidden). They go in and out by the tavern door.
function stepOut(a) { if (a.within) { a.within = false; [a.x, a.z] = town.door; } }
function walk(a, way) { stepOut(a); a.way = way.map((p) => p.slice()); a.mode = 'walking'; a.goal = null; }
// The way back to the yard from wherever they have got to: a stroll is retraced the way it was walked.
function wayBack(a) {
  if (a.within) return [];
  if (a.roam && !a.roam.done) return a.way.length ? a.roam.route.slice(0, a.roam.route.length - a.way.length).reverse() : a.roam.back;
  if (a.way.length > 1) return a.way.slice(0, -1);
  return a.post ? [town.hub] : [];
}
function goIn(a) { walk(a, [...wayBack(a), town.door]); a.goal = 'in'; a.roam = null; a.post = null; }
function toYard(a) { const back = wayBack(a); a.spot = freeSpot(a); walk(a, [...back, town.spots[a.spot]]); a.post = null; }
const doingNow = (hero, now = Date.now()) => (hero && hero.doing && hero.doing.until > now ? hero.doing : null);
// While you are buying for somebody with nothing else to do, they go along to the shop.
const shoppingAt = (hero) => (hero && chosen && chosen.id === 'shop' && chosen.heroId === hero.id && state.built[chosen.shop] && !hero.runId && !hero.haul && !doingNow(hero) ? chosen.shop : null);
const visiting = (hero, now = Date.now()) => { const d = doingNow(hero, now); return d && d.what === 'visit' && !hero.runId ? d : null; };      // off looking round a settled dungeon (src/visit.js), so not in town
const placeOf = (d) => (d ? (ACTIVITIES[d.what] || ACTIVITIES.rest).at : null);
function wanderTo(a, hero) {
  const likes = [...(LIKES[hero.voice] || []), ...(state.found || []).filter((k) => hero.voice !== 'scared' && town.strolls[k])].filter((k) => town.strolls[k] || (state.built && state.built[k] && town.places[k]));
  if (!likes.length) return false;
  const where = likes[Math.floor(Math.random() * likes.length)], out = town.strolls[where] ? town.strolls[where].map((p) => p.slice()) : [town.hub.slice(), town.places[where].slice()];
  walk(a, out); a.roam = { where, route: out, back: out.slice(0, -1).reverse() }; a.wait = 12 + Math.random() * 16;
  return true;
}
let yaw = YAW + rad(Number(params.get('turn') || 0)), spin = null;                        // which way the town is seen from: turned with the right mouse button
const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));        // which way is "right" on screen, on the ground
function turnTo(a) { yaw = a; right.set(Math.cos(yaw), 0, -Math.sin(yaw)); town.turn(yaw); for (const f of [...folk, ...dealers]) f.sprite.group.rotation.y = yaw; for (const g of guardsAll) g.sprite.group.rotation.y = yaw; }
turnTo(yaw);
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
  const a = { id: hero.id, sprite, shadow, x: 0, z: 0, way: [], mode: 'home', spot: undefined, wait: 4 + Math.random() * 8, line: null, hidden: false, within: false, goal: null };
  a.spot = freeSpot(a);
  if (hero.runId) { a.mode = 'away'; a.hidden = true; [a.x, a.z] = town.wayToCave[3]; const r = state.runs.find((q) => q.id === hero.runId); a.dungeon = r ? r.levelId : 1; }
  else if (visiting(hero)) { a.mode = 'away'; a.hidden = true; [a.x, a.z] = town.wayToCave[3]; a.dungeon = visiting(hero).where; }
  else if (hero.haul) { a.mode = 'hauling'; a.dungeon = hero.haul.from; }                              // on the trail home with what they found
  else if (arriving) { [a.x, a.z] = town.roadIn[0]; a.way = [...town.roadIn.slice(1).map((p) => p.slice()), town.spots[a.spot]]; a.mode = 'walking'; }      // new arrivals come up the road
  else {                                                                     // already here: wherever what they are doing has them
    const at = placeOf(doingNow(hero));
    if (at && at !== 'tavern' && town.places[at]) { a.post = at; [a.x, a.z] = town.places[at]; }
    else { [a.x, a.z] = town.spots[a.spot]; a.within = at === 'tavern' || Math.random() < 0.5; }
  }
  scene.add(sprite.group, shadow); actors.set(hero.id, a);
  return a;
}
// in their own tongue: orcs and goblins clip it, skeletons say it backwards. idle: only passing the time, so said less often the less talk is wanted
function say(a, words, idle = false) {
  if (!talkNow() || (idle && Math.random() * 10 > talkNow())) return;
  const hero = state.heroes.find((h) => h.id === a.id), text = hero ? tongue(hero.kin, words, hero.name) : words;
  a.line = { text, lines: wrapText(text, 120), age: 0, hold: Math.max(2.4, 1.2 + text.length * 0.06) };
}
// Straight to an adventurer, from their box in the list: into the tavern if that is where they are, out to them if
// not, and the view stays with them until it is moved. Someone down a dungeon is shown in their window.
function goTo(id) {
  const hero = state.heroes.find((h) => h.id === id), a = actors.get(id); if (!hero || !a) return;
  if (hero.runId) { openFrame(hero.runId, 'dock'); return; }
  if (visiting(hero)) { const L = visiting(hero).where; openFrame('visit' + L, 'float', L); return; }
  if (a.within) { if (place !== 'inside') go('inside'); } else { if (place === 'inside') go('outside'); follow = id; zoomTo = Math.max(zoomTo, 2); }
  chosen = { ...person(id), top: false };
}
// A treat still going on, or over within the last little while: { morale, health } it has brought or will bring, and whether it is over.
const treatNow = (h, now) => { const t = h.treat; if (!t || (t.done ? now > t.done + 15000 : now > t.until + 2000) || (!t.done && !doingNow(h, now))) return null; return { what: t.what, morale: Math.round(t.to.morale) - Math.round(t.from.morale), health: t.to.health - t.from.health, to: t.to, done: !!t.done }; };
function thank(id, what) { const a = actors.get(id), pool = THANKS[what]; if (a) say(a, pool[Math.floor(Math.random() * pool.length)]); }
// The way from a dungeon's mouth to the pot, with how far along it each point is. Those who
// went down together come back a step apart.
function haulPath(dungeon, order) {
  const way = town.ways[dungeon] || town.wayToCave, pts = [...way.slice().reverse().map((p) => [p[0] + 0.45 * order, p[1] + 0.3 * order]), [town.pot.x + 0.95 + 0.5 * order, town.pot.z + 0.55 + 0.25 * order]];
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum };
}
function along(path, k) {
  const d = k * path.cum[path.cum.length - 1]; let i = 1; while (i < path.cum.length - 1 && path.cum[i] < d) i++;
  const f = (d - path.cum[i - 1]) / Math.max(1e-6, path.cum[i] - path.cum[i - 1]), a = path.pts[i - 1], b = path.pts[i];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
function sync(first) {
  for (const id of [...actors.keys()]) if (!state.heroes.some((h) => h.id === id)) { const a = actors.get(id); scene.remove(a.sprite.group, a.shadow); actors.delete(id); }      // someone let go
  for (const hero of state.heroes) {
    const a = actors.get(hero.id) || makeActor(hero, !first);
    const out = visiting(hero);
    if ((hero.runId || out) && a.mode !== 'away') {                                      // down the dungeon from the moment the run starts, so gone from here at once
      const r = state.runs.find((q) => q.id === hero.runId); a.dungeon = r ? r.levelId : out ? out.where : 1;
      if (a.shown && place === 'outside') sparks.burst(a.x, 0.7, a.z, [1.1, 1.0, 0.8], { count: 12, speed: 1.1, up: 1.2, life: 0.7 });
      Object.assign(a, { mode: 'away', hidden: true, within: false, goal: null, roam: null, post: null, path: null, way: [], line: null });
    } else if (!hero.runId && hero.haul && a.mode !== 'hauling') {              // out of the dungeon: straight to the pot with what they carry
      a.mode = 'hauling'; a.hidden = false; a.within = false; a.goal = null; a.roam = null; a.post = null; a.way = []; a.path = null; a.dungeon = hero.haul.from;
      const pool = HOME_AGAIN[(hero.last && hero.last.kind) || 'won']; say(a, pool[Math.floor(Math.random() * pool.length)]);
    } else if (!hero.runId && !hero.haul && !out && a.mode === 'away') {    // home with nothing to carry (it was all tipped in while nobody watched)
      a.hidden = false; a.within = false; a.goal = null; a.mode = 'walking'; a.roam = null; [a.x, a.z] = [town.pot.x + 0.95, town.pot.z + 0.55];
      a.spot = freeSpot(a); a.way = [town.spots[a.spot]];
    }
  }
}
function moveActors(dt) {
  for (const a of actors.values()) {
    const s = a.sprite;
    if (a.mode === 'hauling') {                                 // walking in from the dungeon; where they are is worked out from the clock, like the run was
      const hero = state.heroes.find((h) => h.id === a.id);
      if (!hero || !hero.haul) {                                // there: in it goes
        const got = hero && hero.banked ? hero.banked.gold : 0;
        if (got > 0) pour(got); else say(a, SAYINGS.empty);
        a.mode = 'walking'; a.path = null; a.spot = freeSpot(a); a.way = [town.spots[a.spot]];
      } else {
        const order = state.heroes.filter((q) => q.haul && q.haul.since === hero.haul.since && q.id < hero.id).length;
        const path = a.path || (a.path = haulPath(a.dungeon, order)), p = along(path, clamp((Date.now() - hero.haul.since) / Math.max(1, hero.haul.until - hero.haul.since), 0, 1));
        const dx = p[0] - a.x, dz = p[1] - a.z; if (Math.abs(dx) + Math.abs(dz) > 1e-4) s.face(dx * right.x + dz * right.z >= 0 ? 1 : -1);
        a.x = p[0]; a.z = p[1]; s.play('walk');
      }
    } else if (a.way.length) {
      const [tx, tz] = a.way[0], dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), step = 1.7 * dt;
      if (d <= step) { a.x = tx; a.z = tz; a.way.shift(); if (!a.way.length) { a.mode = 'home'; if (a.goal === 'in') { a.within = true; a.goal = null; } if (a.roam && a.roam.done) a.roam = null; } }
      else { a.x += dx / d * step; a.z += dz / d * step; s.face(dx * right.x + dz * right.z >= 0 ? 1 : -1); }
      s.play('walk');
    } else {
      s.play('idle');
      if (a.mode === 'home' && !a.post) {                                    // now and then, wander or say something
        a.wait -= dt;
        const hero = state.heroes.find((h) => h.id === a.id), idle = hero && !(hero.doing && hero.doing.until > Date.now());
        if (a.wait <= 0 && a.roam) {                                         // been out long enough: say something, then home again
          if (!a.roam.said && AT_PLACE[a.roam.where] && Math.random() < 0.7) { a.roam.said = true; a.wait = 5; const pool = AT_PLACE[a.roam.where]; say(a, pool[Math.floor(Math.random() * pool.length)], true); }
          else { toYard(a); a.roam.done = true; a.wait = 8 + Math.random() * 10; }
        } else if (a.wait <= 0) {
          a.wait = 7 + Math.random() * 10;
          const dice = Math.random();
          if (idle && dice < 0.35 && wanderTo(a, hero)) { /* off they go */ }
          else if (idle && dice < 0.6) { if (a.within) toYard(a); else goIn(a); }      // in by the fire for a while, or out for some air
          else if (idle && dice < 0.75 && !a.within) toYard(a);
          else { const own = hero && VOICE_LINES[hero.voice] && VOICE_LINES[hero.voice].idle, pool = own && Math.random() < 0.6 ? own : TAVERN_TALK; say(a, pool[Math.floor(Math.random() * pool.length)], true); }
        }
      }
    }
    // what they are doing decides where they go: into the tavern, over to a building, or back again after
    const who = state.heroes.find((h) => h.id === a.id), n = Math.max(0, state.heroes.indexOf(who)), d = doingNow(who), at = placeOf(d) || shoppingAt(who), out = at && at !== 'tavern' && town.places[at] ? at : null;
    if (a.mode === 'home' || a.mode === 'walking') {
      if (at === 'tavern') { if (!a.within && a.goal !== 'in') goIn(a); }
      else if (out) { if (a.post !== out) { walk(a, [...wayBack(a), town.hub, town.places[out]]); a.roam = null; a.post = out; } }
      else if (a.post) toYard(a);
    }
    const abed = !!d && d.what === 'rest' && a.within, atBar = !!d && d.what === 'drink' && a.within, indoors = place === 'inside';
    const up = hasUp(), bedsNow = up ? upper.beds : inside.beds;      // with an upstairs, whoever is resting sleeps up there
    // a bed or a place at the bar each: counted among those doing the same now, not by place in the whole list (two drinkers
    // once stood on the one spot and flickered); more than there are places and the extra ones stand in between
    const rank = (what) => state.heroes.filter((h) => { const o = doingNow(h); return o && o.what === what; }).indexOf(who);
    const placeIn = (list, k, dx) => { const [x, z] = list[k % list.length]; return [x + dx * Math.floor(k / list.length), z]; };
    const [ix, iz] = abed ? placeIn(bedsNow, Math.max(0, rank('rest')), 0.45) : atBar ? placeIn(inside.bar, Math.max(0, rank('drink')), 0.85) : inside.spots[a.spot % inside.spots.length];
    a.sx = indoors ? ix : a.x; a.sz = indoors ? iz : a.z; a.shown = indoors ? a.within && (!up || (abed ? floor === 1 : floor === 0)) : !a.hidden && !a.within;       // in the tavern or out of doors, never both
    if (indoors && a.within) s.play(abed ? 'hurt' : 'idle');
    const lying = indoors && abed;                           // flat on the bed, head to the pillow
    if (lying) { s.group.rotation.set(-1.15, 0, 0, 'YXZ'); s.mesh.rotation.z = Math.PI / 2; } else { s.group.rotation.set(-0.3, place === 'inside' ? YAW : yaw, 0, 'YXZ'); s.mesh.rotation.z = 0; }
    if (lying && Math.random() < dt * 2.2) sparks.burst(ix - 0.8, 1.0, iz, [0.5, 2.2, 1.2], { count: 1, speed: 0.25, up: 0.8, gravity: -0.4, life: 1.3, spread: 0.5 });      // mending
    if (!indoors && a.shown) s.setLight(town.spriteLight(a.sx, 0.8, a.sz, lightBuf)); else if (indoors) s.setLight(noLight);      // out of doors they stand in the stored lamplight
    s.group.visible = a.shown; a.shadow.visible = a.shown && !lying;
    s.group.position.set(a.sx, lying ? 0.68 : 0, a.sz); a.shadow.position.set(a.sx, 0.03, a.sz);
    if (lifted === a) { const [gx, gz] = groundAt(mouse.cx, mouse.cy); const lt = performance.now() / 1000; s.group.position.set(gx, 0.9 + 0.12 * Math.sin(lt * 9), gz); s.mesh.rotation.z = Math.sin(lt * 19) * 0.32; s.play('hurt'); }      // in the hand, wriggling: they go back where they stood
    s.update(dt);
    if (a.line) { a.line.age += dt; if (a.line.age > a.line.hold) a.line = null; }
  }
}

// ── the goats ──  They potter about the village, eating. One that has taken to an adventurer goes where they go.
const goatImg = Object.fromEntries(GOATS.map((g) => { const i = new Image(); i.src = `${ASSETS}sprites/${g.coat}.png`; return [g.id, i]; }));
const herd = GOATS.map((g, i) => {
  const sprite = new PixelSprite(g.coat, { glow: 0 }), shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.5 }));
  shadow.rotation.x = -Math.PI / 2; scene.add(sprite.group, shadow);
  const a = { goat: g.id, name: g.name, sprite, shadow, x: town.hub[0], z: town.hub[1], to: null, wait: 1 + i * 2, line: null, shown: true, tall: 1.35 };
  for (let k = 0; k < 80; k++) { const x = town.hub[0] + (Math.random() - 0.5) * 22, z = town.hub[1] + (Math.random() - 0.5) * 18; if (town.openTo(x, z)) { a.x = x; a.z = z; break; } }
  return a;
});
const goatNow = (id) => (state.goats || []).find((g) => g.id === id) || { id, fed: 0, tame: false, with: null };
const goatOut = (id) => state.runs.some((r) => (r.goats || []).some((g) => g.id === id));
const straight = (a, x, z) => { const n = Math.ceil(Math.hypot(x - a.x, z - a.z) / 0.35); for (let i = 1; i <= n; i++) if (!town.openTo(a.x + (x - a.x) * i / n, a.z + (z - a.z) * i / n)) return false; return true; };
const BAAH = ['Baah.', 'Baaah.', 'Baah?', 'Baaaaah!']; let baahIn = 8 + Math.random() * 10;      // seconds until one of them next has something to say
function moveGoats(dt) {
  if ((baahIn -= dt) <= 0) { baahIn = 14 + Math.random() * 22; const about = herd.filter((a) => a.shown && !a.line); if (about.length && place !== 'inside') bleat(about[Math.floor(Math.random() * about.length)], BAAH[Math.floor(Math.random() * BAAH.length)]); }
  for (const a of herd) {
    const g = goatNow(a.goat), s = a.sprite, who = g.with && actors.get(g.with), near = who && goatWell(g) && who.mode !== 'away' && !who.hidden && !who.within; let speed = 0.8, heel = false;
    a.shown = place !== 'inside' && !goatOut(a.goat);
    if (near && a.shown) {                                     // at somebody's heels
      const d = Math.hypot(who.x - a.x, who.z - a.z); heel = true;
      if (d > 14) { a.x = who.x + 0.9; a.z = who.z + 0.5; a.to = null; } else if (d > 1.7) { a.to = [who.x, who.z]; speed = d > 4 ? 2.6 : 1.75; } else a.to = null;
    } else if (!a.to && (a.wait -= dt) <= 0) {
      a.wait = 4 + Math.random() * 9;
      for (let k = 0; k < 12; k++) { const t = Math.random() * 6.283, r = 1.5 + Math.random() * 5, x = a.x + Math.cos(t) * r, z = a.z + Math.sin(t) * r; if (Math.hypot(x - town.hub[0], z - town.hub[1]) < 15 && straight(a, x, z)) { a.to = [x, z]; break; } }
      if (!a.to && !town.openTo(a.x, a.z)) { a.x = town.hub[0] + 1; a.z = town.hub[1] + 1; }       // left somewhere tight by whoever it was following
    }
    if (a.to) {
      const dx = a.to[0] - a.x, dz = a.to[1] - a.z, d = Math.hypot(dx, dz), step = speed * dt;
      if (d <= step) { a.x = a.to[0]; a.z = a.to[1]; a.to = null; } else { a.x += dx / d * step; a.z += dz / d * step; }
      if (Math.abs(dx * right.x + dz * right.z) > 0.02) s.face(dx * right.x + dz * right.z >= 0 ? 1 : -1);
      s.play('walk');
    } else s.play(heel || a.wait < 1.2 || a.line ? 'idle' : 'graze');
    a.sx = a.x; a.sz = a.z; s.group.visible = a.shadow.visible = a.shown;
    if (a.shown) { s.group.rotation.set(-0.3, yaw, 0, 'YXZ'); s.group.position.set(a.x, 0.02, a.z); a.shadow.position.set(a.x, 0.035, a.z); s.setLight(town.spriteLight(a.x, 0.5, a.z, lightBuf)); s.update(dt); }
    if (a.line) { a.line.age += dt; if (a.line.age > a.line.hold) a.line = null; }
  }
}
function bleat(a, text) { a.line = { text, lines: [text], age: 0, hold: 2.2 }; sfx('bleat'); }
function goatUnder(cx, cy) {
  let best = null, bd = 1;
  for (const a of herd) { if (!a.shown) continue; const p = project(a.x, 0.55, a.z), q = project(a.x, 1.1, a.z), r = Math.max(touch.on ? 24 : 13, Math.abs(p[1] - q[1]) * 1.25), d = Math.hypot(cx - p[0], cy - p[1]) / r; if (d < bd) { bd = d; best = a; } }
  return best;
}

// ── plots ──  With the pot's card open, every plot there is gold enough to build on lights up with the outline of a house.
const ghosts = town.sites.filter((q) => (q.plot && q.building) || q.house).map((site) => {
  const g = new THREE.Group(), m = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffcb52, opacity: 0, side: THREE.DoubleSide, forceSinglePass: true, ...o }), line = new THREE.LineBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3.5), m()), walls = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 3), m()), top = new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.3, 4), m()); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.06; walls.position.y = 1.05; top.position.y = 2.7; top.rotation.y = Math.PI / 4;
  const e1 = new THREE.LineSegments(new THREE.EdgesGeometry(walls.geometry), line), e2 = new THREE.LineSegments(new THREE.EdgesGeometry(top.geometry), line); e1.position.copy(walls.position); e2.position.copy(top.position); e2.rotation.copy(top.rotation);
  g.add(floor, walls, top, e1, e2); g.position.set(site.at.x, 0, site.at.z); g.visible = false; scene.add(g);
  return { site, g, floor, walls, top, line, k: 0 };
});
const building = () => place !== 'inside' && !!chosen && (chosen.id === 'pot' || (chosen.plot && chosen.building && !state.built[chosen.building]) || !!chosen.house);      // choosing what to build
const canBuild = (site) => site.house ? site.house === (state.houses | 0) + 1 && state.gold >= HOUSES[site.house - 1].price : !!site.plot && !!site.building && !state.built[site.building] && !(state.works || {})[site.building] && state.gold >= BUILDINGS[site.building].cost;
function glowPlots(t, dt) {
  for (const q of ghosts) {
    const on = building() && canBuild(q.site), hot = on && (hover === q.site || chosen === q.site), to = !on ? 0 : hot ? 1 : 0.45 + 0.12 * Math.sin(t * 3 + q.site.at.x); q.k += (to - q.k) * Math.min(1, dt * 8);
    q.g.visible = q.k > 0.02; if (!q.g.visible) continue;
    q.floor.material.opacity = 0.5 * q.k; q.walls.material.opacity = q.top.material.opacity = (hot ? 0.3 : 0.1) * q.k; q.line.opacity = q.k; q.g.scale.y = hot ? 1 + 0.03 * Math.sin(t * 6) : 1;
  }
}

// ── camera: the wheel zooms, dragging slides the view ──
const VIEW = town.view;                       // how much of the island is in sight, top to bottom, before any zooming
let zoom = Number(params.get('zoom') || 1), zoomTo = zoom, drag = null;
// On a window taller than it is wide the town is drawn lower down, clear of the list of adventurers, and a little bigger.
const upright = () => window.innerHeight > window.innerWidth * 1.05, LOWER = 0.14;
const wholeTown = () => Math.max(VIEW, VIEW * (upright() ? 1.5 : 1.8) / camera.aspect);
const pan = new THREE.Vector3(), v3 = new THREE.Vector3(), mouse = { x: 0, y: 0, cx: -1, cy: -1 };
function placeCamera(t) {
  zoom += (zoomTo - zoom) * 0.12;
  if (follow) { const a = actors.get(follow); if (!a || a.hidden || a.within || place === 'inside') follow = null; else glide = { x: a.x - town.centre.x, z: a.z - town.centre.z }; }
  if (glide) { pan.x += (glide.x - pan.x) * 0.07; pan.z += (glide.z - pan.z) * 0.07; if (Math.hypot(glide.x - pan.x, glide.z - pan.z) < 0.05) glide = null; }
  if (place !== 'inside') area = town.lookAt(town.centre.z + pan.z);
  const indoors = place === 'inside', centre = indoors ? room().centre : town.centre; inside.upstairs(hasUp());
  const viewH = (indoors ? Math.max(10.5, 15.5 / camera.aspect) : wholeTown()) / zoom, dist = viewH / (2 * Math.tan(rad(FOV / 2)));
  const tx = centre.x + (indoors ? 0 : pan.x) + mouse.x * 0.4, tz = centre.z + (indoors ? 0 : pan.z) - mouse.y * 0.4;
  const look = indoors ? YAW : yaw;
  camera.position.set(tx + Math.sin(look) * Math.cos(PITCH) * dist, Math.sin(PITCH) * dist + Math.sin(t * 0.2) * 0.1, tz + Math.cos(look) * Math.cos(PITCH) * dist);
  camera.lookAt(tx, 0.6, tz); camera.updateMatrixWorld();
}
const project = (x, y, z) => { v3.set(x, y, z).project(camera); return [(v3.x * 0.5 + 0.5) * window.innerWidth, (-v3.y * 0.5 + 0.5) * window.innerHeight]; };
function actorUnder(cx, cy) {                              // the adventurer under the pointer, if there is one
  let best = null, bd = Infinity;
  for (const a of actors.values()) {
    if (!a.shown) continue;
    const foot = project(a.sx, 0, a.sz), head = project(a.sx, 1.9, a.sz), tall = Math.max(touch.on ? 44 : 22, foot[1] - head[1]), d = Math.hypot((cx - foot[0]) / Math.max(touch.on ? 22 : 12, tall * 0.42), (cy - (foot[1] + head[1]) / 2) / (tall * 0.62));
    if (d < 1 && d < bd) { bd = d; best = a; }
  }
  return best;
}
let lifted = null, liftTimer = null;                        // the adventurer picked up by the pointer in the village, and the wait before a press counts as picking up
function groundAt(cx, cy) { v3.set(cx / window.innerWidth * 2 - 1, -(cy / window.innerHeight) * 2 + 1, 0.5).unproject(camera); v3.sub(camera.position).normalize(); const k = (0.9 - camera.position.y) / v3.y; return [camera.position.x + v3.x * k, camera.position.z + v3.z * k]; }
const linesFor = (heroId, kind) => { const h = state.heroes.find((q) => q.id === heroId), own = h && VOICE_LINES[h.voice] && VOICE_LINES[h.voice][kind]; return own && own.length ? own : BARKS[kind] || []; };
const guide = { open: false, topic: null, page: 0, dx: 0, dy: 0 };      // the Guide's card (src/guidewin.js): open or not, the page showing, how far it has been dragged
let guideTurned = 0;
let cardDrag = null;                                        // the card being dragged, and where it and the pointer were when that began
let customer = null;                                        // who you last bought for
const shopAt = (shop, heroId, from) => { const h = state.heroes.find((q) => q.id === (heroId || customer)) || state.heroes.find((q) => !q.runId) || state.heroes[0]; customer = h ? h.id : null; return { id: 'shop', name: SHOPS[shop].name, shop, heroId: customer, from: from || '', page: 0, at: town.sites[0].at }; };
const person = (id) => ({ id: 'person', name: 'Adventurer', heroId: id, at: town.sites[0].at });
function siteUnder(cx, cy) {
  let best = null, bd = Infinity;
  // a place's name is as good as the place: the tag, and a few pixels round it
  { const hx = cx / hud.zoom, hy = cy / hud.zoom, now = sitesNow(); for (const t of hud.siteTags || []) if (t.site && now.includes(t.site) && Math.abs(hx - t.x) <= t.w / 2 + 3 && hy >= t.y - 6 && hy <= t.y + 13) return t.site; }
  for (const s of sitesNow()) {
    const p = project(s.at.x, s.at.y, s.at.z), edge = project(s.at.x + right.x * s.reach, s.at.y, s.at.z + right.z * s.reach), r = Math.abs(edge[0] - p[0]);
    const d = Math.hypot(cx - p[0], (cy - p[1]) * 1.3);
    if (d < r * 1.25 + 6 && d < bd) { bd = d; best = s; }      // a little beyond its edge still counts
  }
  return best;
}

// What somebody is doing, in words, and the colour to say it in.
function statusOf(h, s, now) {
  const runRec = s.runs.find((r) => r.id === h.runId), d = doingNow(h, now), mateAt = runRec ? (runRec.party || []).indexOf(h.id) : -1, lead = mateAt >= 0 ? s.heroes.find((q) => q.id === runRec.heroId) : null;
  const live = runRec && runRec.status ? (mateAt >= 0 ? (runRec.status.mates || [])[mateAt] : runRec.status) : null, mending = !runRec && !h.haul && (h.health ?? 1) < 0.995, a = actors.get(h.id);
  let status = !a || a.within || a.goal === 'in' ? 'At the tavern' : a.post && SHOPS[a.post] ? `At the ${BUILDINGS[a.post].name.toLowerCase()}` : a.roam ? 'Out for a stroll' : 'In the yard', color = '#9fe8d8';
  if (runRec) { const t = Math.max(0, (now - runRec.startedAt) / 1000); status = t > 0 ? `${lead ? `With ${lead.name}: ` : ''}${DUNGEONS[runRec.levelId].name}  ${!lead && runRec.status && runRec.status.floors > 1 ? `${runRec.status.floor}/${runRec.status.floors}  ` : ''}${clock(t)}` : 'Getting ready'; color = '#ffcb52'; if (live && live.out) { status = 'Out of it: waiting up top'; color = '#ff8a8a'; } }
  else if (h.haul) { status = `${h.haul.gold ? `To the pot with ${h.haul.gold} ●` : 'Coming home empty-handed'}  ${clock(Math.max(0, h.haul.until - now) / 1000)}`; color = '#ffcb52'; }
  else if (d) { status = `${h.weary ? 'Asleep, worn out' : d.why === 'patch' ? 'Being patched up' : d.why === 'mend' ? 'Recuperating' : d.what === 'visit' && DUNGEONS[d.where] ? `Visiting ${DUNGEONS[d.where].name}` : (ACTIVITIES[d.what] || ACTIVITIES.rest).doing}  ${clock((d.until - now) / 1000)}`; color = '#c98bff'; }
  else if (h.morale < MORALE.spent) { status = 'Worn out'; color = '#ff8a8a'; }
  else if (mending) { status = 'Recuperating'; color = '#7dffb0'; }
  if (!runRec && !h.haul && isDrunk(h, now)) status += `  drunk ${clock((h.drunkUntil - now) / 1000)}`;
  return [status, color];
}
// ── lettering over the picture ──
class TownHud extends Hud {
  tag(text, sx, sy, color = '#f4f0ff') { const w = textWidth(text); this.ctx.fillStyle = 'rgba(12,8,26,0.72)'; this.ctx.fillRect(sx - w / 2 - 4, sy - 3, w + 8, 13); drawText(this.ctx, text, Math.round(sx - w / 2), sy, color); }
  drawTown(dt, view) {
    if (this.sheetSmall && !(view.chosen && view.chosen.id === 'sheet')) { this.sheetSmall = false; this.shrink = 0; this.resize(...this.css); }      // the Kit page is shut: the lettering goes back to its own size
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height, z = this.zoom, s = view.state, now = view.now;
    const at = (x, y, zz) => { const p = project(x, y, zz); return [Math.round(p[0] / z), Math.round(p[1] / z)]; };
    this.time += dt; c.clearRect(0, 0, W, H); this.buttons = []; this.dialog = null; this.pot = view.pot;

    // name tags on places: the two that matter always, the rest when pointed at or chosen
    const tags = []; this.siteTags = tags;      // each name tag is also somewhere to click: see siteUnder
    for (const site of sitesNow()) {
      if (place !== 'inside' && (site.area || 1) !== area && site !== view.hover) continue;                // the other island's names wait until you look that way
      if (!(site.id === 'tavern' || site.dungeon || site.id === 'board' || site.id === 'door' || site.id === 'pot' || site.house || (site.building && (s.built || {})[site.building]) || (site.secret && foundIt(site.secret)) || (site.plot && site.building && (building() || (s.works || {})[site.building])) || site === view.hover || site === view.chosen)) continue;
      if (site.house && zoom < 0.5 && site !== view.hover && site !== view.chosen) continue;      // too many names when the whole island is in view
      if (site.house && site.house <= (s.houses | 0) && site !== view.hover) continue;      // a house that stands is named only when pointed at
      if (site.giver || site.collector) continue;                              // people have marks of their own, below
      let [sx, sy] = at(site.at.x, site.at.y + (site.id === 'tavern' ? 4.2 : site.plot || site.house || place === 'inside' ? 1.4 : 2.2), site.at.z);
      const listed = 51 + s.heroes.length * 77, pinned = site === view.chosen || site === view.hover;
      if (!pinned && (sx < 0 || sx > W || sy < 34 || sy > H - 4 || (sx < 130 && sy < listed && s.heroes.length))) continue;      // off the edge, or well behind the list of adventurers
      const rated = site.dungeon && ratingOf(DUNGEONS[site.dungeon]), wanted = site.dungeon && wantedAt(site.dungeon).length > 0, title = (wanted ? '★ ' : '') + nameOf(site);
      const fresh = s.newFaces && (site.id === 'tavern' || site.id === 'board');      // word has got round: there are new posters up
      { const label = rated ? `${title}  ${rated[0]}-${rated[1]}` : title, half = textWidth(label) / 2 + 6; if (sy < 55 + s.heroes.length * 77 && sx - half < 190) sx = Math.round(190 + half); }      // never tucked under the list of adventurers
      const empty = (site.plot && site.building && !(s.built || {})[site.building]) || (!!site.house && site.house > (s.houses | 0)), can = empty && canBuild(site), hot = can && building() && (site === view.hover || site === view.chosen), low = (site.name || '').toLowerCase();      // an empty plot: what can go there, and for how much
      if (can && building()) sy -= 26;
      const work = site.building && (s.works || {})[site.building];      // going up: the name and how long is left
      const text = work ? `${site.name}: building  ${clock(Math.max(0, work.left))}` : site.house && site.house <= (s.houses | 0) ? `${site.name}: go in` : site.house ? (hot ? `Build house ${site.house} here?  ${gp(HOUSES[site.house - 1].price)} ●` : `Next house  ${gp(HOUSES[site.house - 1].price)} ●`) : hot ? `Build ${/^[aeiou]/.test(low) ? 'an' : 'a'} ${low} here?  ${BUILDINGS[site.building].cost} ●` : empty ? `${site.name}  ${BUILDINGS[site.building].cost} ●` : rated ? `${title}  ${rated[0]}-${rated[1]}` : site.id === 'pot' ? `● ${view.pot}` : fresh ? `${site.name}: new faces!` : title, wide = textWidth(text) / 2 + 5;
      for (let n = 0; n < 6; n++) { const hit = tags.find((q) => Math.abs(q.x - sx) < q.wide + wide && Math.abs(q.y - sy) < 14); if (!hit) break; sy = hit.y + (sy >= hit.y ? 14 : -14); }      // never one on top of another
      tags.push({ x: sx, y: sy, wide, site, w: textWidth(text) + 8 });
      this.tag(text, sx, sy, hot ? '#ffffff' : can ? '#ffcb52' : empty ? '#8f88aa' : fresh ? (Math.floor(this.time * 2) % 2 ? '#fff2a8' : '#ffcb52') : site === view.chosen ? '#fff2a8' : site === view.hover ? '#ffffff' : wanted ? '#ffe36a' : '#cfc8e8');
    }
    // over anyone with a quest: a yellow mark for one to offer, a green star when it is done and can be handed in
    if (place !== 'inside') for (const f of folk) {
      if (!here(f) || (f.area !== area && f !== view.hover)) continue;
      const a = askOf(f.giver, s.quests, s.found, now), [fx, fy] = at(f.at.x, 2.3, f.at.z), bob = Math.round(Math.sin(this.time * 4 + f.at.x) * 1.5), under = fx < 190 && fy < 51 + s.heroes.length * 77, mark = a.state === 'offer' ? ['!', questNeeds(a.quest, s.heroes) ? '#8f88aa' : '#ffe36a'] : a.state === 'ready' ? ['★', '#92e56c'] : a.state === 'active' && !GIVERS[f.giver].people ? ['...', '#9aa0b8'] : null;      // a resident shows a mark only with a quest to offer or to hand in
      if (mark && !under && (zoom >= 0.7 || f === view.hover)) { const w2 = textWidth(mark[0]); c.fillStyle = mark[1]; c.fillRect(fx - 6, fy - 9 + bob, 13, 13); c.fillRect(fx - 1, fy + 4 + bob, 3, 2); c.fillStyle = 'rgba(16,10,32,0.95)'; c.fillRect(fx - 5, fy - 8 + bob, 11, 11); drawText(c, mark[0], Math.round(fx + 1 - w2 / 2), fy - 6 + bob, mark[1]); }
      if (f === view.hover || f === view.chosen) this.tag(f.name, fx, fy - 22, '#fff2a8');
    }
    if (place !== 'inside') for (const f of dealers) {          // a collector shows a mark when something they want is waiting at home
      const [fx, fy] = at(f.at.x, 2.3, f.at.z), bob = Math.round(Math.sin(this.time * 4 + f.at.x) * 1.5), has = wantedBy(f.collector).some((a) => (s.materials || {})['art:' + a.id] > 0);
      if (has && (zoom >= 0.7 || f === view.hover)) { c.fillStyle = '#9af0ff'; c.fillRect(fx - 6, fy - 9 + bob, 13, 13); c.fillRect(fx - 1, fy + 4 + bob, 3, 2); c.fillStyle = 'rgba(16,10,32,0.95)'; c.fillRect(fx - 5, fy - 8 + bob, 11, 11); drawText(c, '◆', Math.round(fx + 1 - textWidth('◆') / 2), fy - 6 + bob, '#9af0ff'); }
      if (f === view.hover || f === view.chosen) this.tag(f.name, fx, fy - 22, '#fff2a8');
    }
    const potSite = place === 'inside' ? null : sitesNow().find((q) => q.id === 'pot'), pw0 = textWidth(`● ${view.pot}`) + 8; this.potTag = null;
    if (potSite) { const [px0, py0] = at(potSite.at.x, potSite.at.y + 2.2, potSite.at.z); this.potTag = { x: px0 - pw0 / 2, y: py0, w: pw0 }; }
    // everyone's name over their head, so they can be told apart; yellow on a dark strip for whoever is pointed at or chosen
    const names = [], listW = 190, listH = 51 + s.heroes.length * 77;
    for (const a of [...actors.values()].filter((q) => q.shown).map((q) => [q, at(q.sx, 2.1, q.sz)]).sort((p, q) => q[1][1] - p[1][1])) {
      const [who, [nx, ny]] = a, hero = s.heroes.find((h) => h.id === who.id); if (!hero) continue;
      const lit = who === hoverWho || (view.chosen && view.chosen.id === 'person' && view.chosen.heroId === who.id), w = textWidth(hero.name), x = Math.round(nx - w / 2);
      let y = ny - 9; for (let again = true; again;) { again = false; for (const n of names) if (x < n.x + n.w + 3 && x + w + 3 > n.x && Math.abs(y - n.y) < 9) { y = n.y - 9; again = true; } }      // people standing close: one name above the other
      if (this.potTag && Math.abs(y - this.potTag.y) < 11 && x < this.potTag.x + this.potTag.w && x + w > this.potTag.x) y = this.potTag.y - 12;      // clear of the number over the pot
      names.push({ x, y, w }); who.nameY = y;
      if (x < listW && y < listH) continue;                  // behind the list of adventurers
      if (lit) this.tag(hero.name, nx, y, '#fff2a8'); else drawText(c, hero.name, x, y, '#ffffff');
    }
    // the goats: a name for one pointed at or chosen, and a little bar over any that is part of the way to being ready
    for (const a of herd) {
      const g = goatNow(a.goat), lit = a === hoverGoat || (view.chosen && view.chosen.goat === a.goat), [gx, gy] = at(a.sx, a.tall, a.sz); if (!a.shown || (gx < 190 && gy < 51 + s.heroes.length * 77)) continue;
      if (g.fed > 0 && (!g.tame || g.fed < GOAT.least || lit)) { c.fillStyle = 'rgba(8,4,16,0.85)'; c.fillRect(gx - 11, gy - 3, 22, 4); c.fillStyle = g.tame ? (g.fed < GOAT.least ? '#ff8a3a' : '#92e56c') : '#ffcb52'; c.fillRect(gx - 10, gy - 2, Math.round(20 * g.fed / 100), 2); }
      if (lit) this.tag(a.name, gx, gy - 15, '#fff2a8');
    }
    // what people are saying
    for (const a of [...actors.values(), ...herd]) {
      if (!a.line || !a.shown) continue;
      const b = a.line, shown = Math.floor(b.age * 34); let left = shown;
      const bw = Math.max(...b.lines.map((l) => textWidth(l))) + 10, bh = b.lines.length * 10 + 7, [hx, hy] = at(a.sx, a.tall || 2.1, a.sz);
      const bx = Math.max(3, Math.min(W - bw - 3, hx - Math.round(bw / 2))), by = Math.max(3, (a.nameY ?? hy) - bh - 4);
      c.fillStyle = '#17111f'; c.fillRect(bx - 1, by, bw + 2, bh); c.fillRect(bx, by - 1, bw, bh + 2);
      c.fillStyle = '#f6f0df'; c.fillRect(bx, by, bw, bh); c.fillRect(hx, by + bh, 3, 2);
      b.lines.forEach((line, i) => { drawText(c, line.slice(0, Math.max(0, left)), bx + 5, by + 5 + i * 10, '#2a2038', 1, false); left -= line.length + 1; });
    }

    // what you own
    drawText(c, `● ${view.pot}   ◆ ${s.gems}   ★ ${s.fame}`, 8, 8, '#ffcb52');
    const coming = s.heroes.reduce((n, h) => n + (h.haul ? h.haul.gold : 0) + (h.stash ? h.stash.gold : 0), 0);
    if (coming) drawText(c, `+${coming} on the trail home`, 8 + textWidth(`● ${view.pot}   ◆ ${s.gems}   ★ ${s.fame}`) + 10, 8, '#b9a458');
    let mx = 8; for (const k of Object.keys(MATERIAL_PRICE)) { const v = s.materials[k]; if (!v) continue; drawSmall(c, 'find:' + k, mx, 19); drawText(c, String(v), mx + 12, 20, '#9fe8d8'); const lw = 12 + textWidth(String(v)); if (this.mouse.y >= 17 && this.mouse.y < 31 && this.mouse.x >= mx && this.mouse.x < mx + lw + 4) this.findTip = [some(v, k), mx]; mx += lw + 7; }      // what has been brought home, a picture and a number each
    if (this.findTip) { const [t, tx] = this.findTip, tw = textWidth(t) + 8; c.fillStyle = 'rgba(12,8,26,0.92)'; c.fillRect(tx, 31, tw, 12); drawText(c, t, tx + 4, 33, '#fff2a8'); this.findTip = null; }

    // who you have: a card each. With four or five of them the level is tucked in beside the health so they all fit.
    let y = 38;
    const tight = 51 + s.heroes.length * 77 > H, o = tight ? { hp: 11, mor: 22, st: 33, btn: 43, h: 57, step: 61 } : { hp: 22, mor: 33, st: 44, btn: 54, h: 72, step: 77 };
    drawText(c, `Adventurers  ${s.heroes.length}/${s.hire.beds}`, 8, y, '#cfc8e8');
    const scoreText = `Town score ${s.score || 1}`; drawText(c, scoreText, 186 - textWidth(scoreText), y, '#ffcb52'); y += 13;
    const boxes = [];                                      // a click on somebody's box goes to them, unless it is on one of its buttons or a card over it
    for (const h of s.heroes) {
      const runRec = s.runs.find((r) => r.id === h.runId), d = h.doing && h.doing.until > now ? h.doing : null, mateAt = runRec ? (runRec.party || []).indexOf(h.id) : -1, lead = mateAt >= 0 ? s.heroes.find((q) => q.id === runRec.heroId) : null;
      const treat = treatNow(h, now), over = this.mouse.x >= 6 && this.mouse.x < 186 && this.mouse.y >= y - 3 && this.mouse.y < y - 3 + o.h, picked = view.chosen && view.chosen.heroId === h.id; boxes.push({ id: `goto:${h.id}`, x: 6, y: y - 3, w: 180, h: o.h });
      c.fillStyle = over ? 'rgba(44,34,84,0.75)' : 'rgba(12,8,26,0.62)'; c.fillRect(6, y - 3, 180, o.h); if (picked) { c.fillStyle = '#ffcb52'; c.fillRect(6, y - 3, 2, o.h); }
      drawText(c, h.name, 10, y, '#ffffff'); if (h.last || h === s.heroes[0]) drawText(c, h.voice, 10 + textWidth(h.name) + 7, y, '#8f88aa');      // you learn what kind of talker they are by hearing them
      const pw = `Power ${powerOf(h)}`; drawText(c, pw, 182 - textWidth(pw), y, '#ffb86a');
      if (!tight) this.levelGauge(10, y + 11, { level: h.level, xp: h.xp, xpFrom: xpFrom(h.level), xpNext: xpFrom(h.level + 1) }, 0);
      // health: as it is down in the dungeon, or as it mends at home
      const live = runRec && runRec.status ? (mateAt >= 0 ? (runRec.status.mates || [])[mateAt] : runRec.status) : null;
      const full = live ? live.hpMax : heroStats(h.level, h.traits, kitOf(h), moodOf(h)).hpMax, hp = live ? Math.max(0, live.hp) : Math.round(full * (h.health ?? 1)), mending = !runRec && !h.haul && (h.health ?? 1) < 0.995;
      drawText(c, '♥', 10, y + o.hp, '#ff5a6e'); c.fillStyle = 'rgba(8,4,16,0.85)'; c.fillRect(20, y + o.hp - 1, 52, 9); c.fillStyle = '#4a2130'; c.fillRect(21, y + o.hp, 50, 7);
      c.fillStyle = hp / full < 0.35 ? '#ff8a3a' : '#ff5a6e'; c.fillRect(21, y + o.hp, Math.round(50 * hp / full), 7); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(21, y + o.hp, Math.round(50 * hp / full), 2);
      drawText(c, `${hp}/${full}`, 76, y + o.hp, '#ff9aa8'); if (mending && !(treat && Math.round(full * treat.health) > 0) && Math.floor(this.time * 2) % 2) drawText(c, '+', 78 + textWidth(`${hp}/${full}`), y + o.hp, '#7dffb0');
      if (tight) { const lv = `Lv ${h.level}`; drawText(c, lv, 182 - textWidth(lv), y + o.hp, '#92e56c'); }
      this.moraleBar(10, y + o.mor, h); this.tiredBar(10, y + o.mor + 8, h, s, now, true);      // and under it, how tired they are
      // morale as a number; a treat lights it up, with how much it brings, and shows on the bars how far they will get
      const mt = String(Math.round(h.morale ?? 70)), glow = treat && Math.floor(this.time * 3) % 2, lit = (text, x1, yy) => { const tw = textWidth(text); c.fillStyle = treat.done ? 'rgba(90,200,90,0.55)' : `rgba(255,203,82,${glow ? 0.5 : 0.25})`; c.fillRect(x1 - 2, yy - 2, tw + 4, 11); drawText(c, text, x1, yy, treat.done || glow ? '#ffffff' : '#fff2a8'); };
      if (treat && treat.morale > 0) { const text = `${mt}  +${treat.morale}`; lit(text, 182 - textWidth(text), y + o.mor); const a = Math.round(50 * h.morale / 100), b = Math.round(50 * treat.to.morale / 100); if (b > a) { c.fillStyle = `rgba(255,242,168,${glow ? 0.75 : 0.4})`; c.fillRect(10 + a, y + o.mor, b - a, 7); } }
      else drawText(c, mt, 182 - textWidth(mt), y + o.mor, '#9a92b8');
      const more = treat ? Math.round(full * treat.health) : 0;
      if (more > 0) { lit(`+${more}`, 84 + textWidth(`${hp}/${full}`), y + o.hp); const a = Math.round(50 * hp / full), b = Math.round(50 * treat.to.health); if (b > a) { c.fillStyle = `rgba(255,242,168,${glow ? 0.75 : 0.4})`; c.fillRect(21 + a, y + o.hp, b - a, 7); } }
      const [status, color] = statusOf(h, s, now);
      drawText(c, status, 10, y + o.st, color);
      let bx = 10;
      if (runRec) bx += this.button(`watch:${runRec.id}`, 'Watch', bx, y + o.btn) + 3;
      else if (free(h, now)) bx += this.button(`pick:${h.id}`, 'Send', bx, y + o.btn) + 3;
      bx += this.button(`sheet:${h.id}`, 'Kit', bx, y + o.btn) + 3;
      if (s.clears[1]) this.button(`repeat:${h.id}`, h.repeat ? 'Repeat on' : 'Repeat off', bx, y + o.btn, h.repeat ? { fill: 'rgba(40,90,60,0.9)', edge: '#7fd857', color: '#eaffdc' } : undefined);
      y += o.step;
    }

    // the card for whatever is chosen. It can be dragged about by any empty part of it (chosen.dx, chosen.dy, in lettering pixels):
    // it is drawn shifted, with the pointer shifted the other way while it draws, and its buttons moved after.
    const cd = view.chosen, cdx = cd ? Math.round(cd.dx || 0) : 0, cdy = cd ? Math.round(cd.dy || 0) : 0, listBefore = this.buttons, countBefore = this.buttons.length, boxBefore = this.dialog;
    if (cdx || cdy) { c.save(); c.translate(cdx, cdy); this.mouse.x -= cdx; this.mouse.y -= cdy; }
    if (view.chosen && view.chosen.id === 'board') this.posters(s, W, H);
    else if (view.chosen && view.chosen.id === 'sheet') this.sheet(view.chosen, s, now, W, H);
    else if (view.chosen && view.chosen.id === 'shop') this.shop(view.chosen, s, now, W, H);
    else if (view.chosen && view.chosen.id === 'where') this.chooser(view.chosen, s, now, W, H);
    else if (view.chosen && view.chosen.id === 'event') this.event(view.chosen, s, now, W, H);
    else if (view.chosen && view.chosen.goat) this.goat(view.chosen, s, W, H);
    else if (view.chosen && view.chosen.id === 'person') this.person(view.chosen, s, now, W, H);
    else if (view.chosen && view.chosen.id === 'quests') this.questList(s, now, W, H);
    else if (view.chosen && view.chosen.id === 'hall') drawHall(this, s, view.chosen, W, H, now, view.pot);
    else if (view.chosen && view.chosen.id === 'critters') drawCritters(this, s, view.chosen, W, H, now, view.pot);
    else if (view.chosen && view.chosen.id === 'garden') drawGarden(this, s, view.chosen, W, H, now, view.pot);
    else if (view.chosen && view.chosen.giver) this.giver(view.chosen, s, now, W, H);
    else if (view.chosen && view.chosen.collector) this.collector(view.chosen, s, W, H);
    else if (view.chosen) this.card(view.chosen, s, now, W, H, view);
    if (cdx || cdy) { c.restore(); this.mouse.x += cdx; this.mouse.y += cdy; for (let i = this.buttons === listBefore ? countBefore : 0; i < this.buttons.length; i++) { this.buttons[i].x += cdx; this.buttons[i].y += cdy; } if (this.dialog && this.dialog !== boxBefore) this.dialog = { ...this.dialog, x: this.dialog.x + cdx, y: this.dialog.y + cdy }; }
    // news from while the game was closed
    if (s.away.length) {
      const half = s.away.some((a) => a.halfPay), quietNow = [...new Set(s.away.flatMap((a) => a.settled || []))], w = 230, h = 44 + s.away.length * 22 + (half ? 12 : 0) + quietNow.length * 12, x = Math.round((W - w) / 2), yy = Math.round((H - h) / 2) - 10;
      this.panel(x, yy, w, h, 'awayok');
      drawText(c, 'While you were away', x + Math.round((w - textWidth('While you were away')) / 2), yy + 10, '#3d2c22', 1, false);
      s.away.forEach((a, i) => {
        const trips = a.trips > 1 ? `${a.trips} trips` : 'one trip', best = a.best ? `, best grade ${a.best}` : '';
        drawText(c, `${a.heroName}: ${trips}${best}`, x + 12, yy + 26 + i * 22, '#3d2c22', 1, false);
        drawText(c, `+${a.gold} ●   +${a.fame} ★` + (a.levelUp ? `   now level ${a.level}!` : '') + (a.failed ? '   limped home' : ''), x + 12, yy + 36 + i * 22, '#7a5a3a', 1, false);
      });
      if (half) drawText(c, 'A fifth of the gold while the game was closed', x + 12, yy + 26 + s.away.length * 22, '#9a7a5a', 1, false);
      quietNow.forEach((name, i) => drawText(c, shorten(`${name} is settled: no monsters left`, w - 24), x + 12, yy + 26 + s.away.length * 22 + (half ? 12 : 0) + i * 12, '#3d7a3a', 1, false));
      this.button('awayok', 'Good', x + Math.round((w - 32) / 2), yy + h - 17, { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' });
    } else if (s.settings.notify === null && !(view.chosen && ['sheet', 'shop', 'quests', 'where', 'board', 'hall', 'critters', 'garden'].includes(view.chosen.id)) && s.heroes.length && window.desk && window.desk.state) {
      const w = 222, x = W - w - 8, yy = 26;
      this.panel(x, yy, w, 42); this.cross('notify:no', x + w, yy);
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
        const who = hero.name + ((rec.mates || []).length ? ` +${rec.mates.length}` : ''); drawText(c, who, bx0 + 5, my + 4, '#ffffff'); drawText(c, L.name, bx0 + bw - 5 - textWidth(L.name), my + 4, '#9fe8d8');
        drawText(c, '♥', bx0 + 5, my + 15, '#ff5a6e'); c.fillStyle = '#4a2130'; c.fillRect(bx0 + 15, my + 15, 44, 7); c.fillStyle = hp / full < 0.35 ? '#ff8a3a' : '#ff5a6e'; c.fillRect(bx0 + 15, my + 15, Math.round(44 * hp / full), 7);
        drawText(c, `${hp}/${full}`, bx0 + 63, my + 15, '#ff9aa8'); const when = (st && st.floors > 1 ? `${st.floor}/${st.floors}  ` : '') + clock(t); drawText(c, when, bx0 + bw - 5 - textWidth(when), my + 15, '#ffcb52');
        // the way through, with their face on it and the treasure at the end
        const tx = bx0 + 12, ty = my + 33; c.fillStyle = '#2c2646'; c.fillRect(tx, ty, tw, 5); c.fillStyle = '#7fd857'; c.fillRect(tx, ty, Math.round(tw * prog), 5); c.fillStyle = '#b6f08a'; c.fillRect(tx, ty, Math.round(tw * prog), 1);
        drawText(c, '●', tx + tw + 3, ty - 1, '#ffcb52');
        const face = portraits[hero.look]; c.imageSmoothingEnabled = false; if (face && face.complete) c.drawImage(face, 8, 2, 12, 11, tx + Math.round(tw * prog) - 6, ty - 9, 12, 11);
      } else drawText(c, hero && hero.last ? `${hero.name} is home: ${hero.last.kind === 'won' ? 'grade ' + hero.last.letter : hero.last.kind === 'failed' ? 'limped back' : 'called back'}` : 'Home again', bx0 + 5, my + 6, '#cfc8e8');
      let mx = bx0 + 5;
      if (rec || frames.has(id)) mx += this.button(`mini:open:${id}`, rec ? 'Open' : 'Report card', mx, my + 44) + 3;
      if (rec) mx += this.button(`mini:side:${id}`, 'Side', mx, my + 44) + 3;
      this.button(`mini:shut:${id}`, 'x', bx0 + bw - 5 - textWidth('x') - 8, my + 44);
      this.buttons.push({ id: rec || frames.has(id) ? `mini:open:${id}` : 'nothing', x: bx0, y: my, w: bw, h: 60 });      // a click anywhere on it opens it
      my += 66;
    }
    const under = !!view.chosen && ['sheet', 'shop', 'where', 'board', 'hall', 'critters', 'garden'].includes(view.chosen.id);      // a big card is open: it reaches the top of the window, so the buttons there wait
    if (!under) {
    const mw = this.button('mute', view.muted ? '♪ off' : '♪ on', W - 6 - textWidth(view.muted ? '♪ off' : '♪ on') - 8, 5);
    let left = W - 6 - mw - 3; if (desk.title) { left -= textWidth('Menu') + 8; this.button('menu', 'Menu', left, 5); left -= 3; }
    { left -= textWidth('Wiki') + 8; this.button('guide', 'Wiki', left, 5, view.guide && view.guide.open ? { fill: 'rgba(40,90,60,0.9)', edge: '#92e56c', color: '#eaffdc' } : {}); left -= 3; }      // the game's own wiki (src/guide.js)
    { const ready = s.quests.active.filter((e) => QUESTS[e.id] && e.got >= QUESTS[e.id].n).length, label = `Quests ${s.quests.active.length}/${QUESTS_AT_ONCE}`, lw = textWidth(label) + 8; left -= lw; this.button('quests', label, left, 5, ready ? { fill: 'rgba(40,90,60,0.9)', edge: '#92e56c', color: '#eaffdc' } : { edge: '#ffe36a' }); left -= 3; }
    if (place !== 'inside') { const goes = area === 2 ? [[1, 'Go to the town'], [3, 'Go to the High Crags']] : area === 3 ? [[2, 'Go to the Painted Hills'], [4, 'Go to the Far Wilds']] : area === 4 ? [[3, 'Go to the High Crags']] : [[2, 'Go to the Painted Hills']]; let at = left, row = 5; for (const [n, label] of goes) { const lw = textWidth(label) + 8; if (at - lw <= 190) { at = W - 6; row = 21; } at -= lw; this.button(`look:${n}`, label, at, row, { edge: '#ffb86a' }); at -= 3; } }
    }
    if (place === 'inside' && !roomKey && hasUp()) this.button(floor ? 'floor:0' : 'floor:1', floor ? 'Downstairs' : 'Upstairs', Math.round((W + textWidth('Step outside') + 8) / 2) + 6, 5);
    if (place === 'inside') this.button('outside', 'Step outside', Math.round((W - textWidth('Step outside') - 8) / 2), 5);
    this.buttons.push(...boxes);
    if (view.guide && view.guide.open) drawGuide(this, view.guide, W, H);      // the Guide, over whatever else is open
    if (this.moraleTip) {                                   // what the part of a morale bar under the pointer does, over everything else
      const { lines, x: mx0, y: my0 } = this.moraleTip, tw = Math.max(...lines.map(([t]) => textWidth(t))) + 10, th = lines.length * 10 + 5, tx = Math.max(3, Math.min(W - tw - 3, mx0)), ty = my0 + 12 + th < H ? my0 + 12 : my0 - th - 4;
      c.fillStyle = 'rgba(12,8,26,0.95)'; c.fillRect(tx, ty, tw, th); c.fillStyle = '#8a744e'; c.fillRect(tx, ty, tw, 1);
      lines.forEach(([t, col], i) => drawText(c, t, tx + 5, ty + 4 + i * 10, col)); this.moraleTip = null;
    }
    if (fade > 0) { c.fillStyle = `rgba(4,2,10,${Math.min(1, fade)})`; c.fillRect(0, 0, W, H); }
  }
  // How tired they are: a bar that fills with time down the dungeons (a run in progress is counted as it goes) and empties in bed.
  // thin: a sliver under the morale bar, for the list. Pointing at it says how long they can still go, and how much sleep they need.
  tiredBar(x, y, h, s, now, thin = false, ink = false) {
    const c = this.ctx, bw = 50, run = s.runs.find((q) => q.id === h.runId), live = Math.min(100, (h.tired || 0) + (run ? Math.max(0, now - run.startedAt) / (TIRED.hours * 36000) : 0)), tall = thin ? 3 : 7;
    const col = h.weary || live >= 100 ? '#d8433a' : live >= 75 ? '#e08a2a' : '#6a8ae8';
    c.fillStyle = ink ? '#3d2c22' : 'rgba(8,4,16,0.85)'; c.fillRect(x - 1, y - 1, bw + 2, tall + 2); c.fillStyle = ink ? '#cbbd98' : '#2a2c44'; c.fillRect(x, y, bw, tall);
    c.fillStyle = col; c.fillRect(x, y, Math.round(bw * live / 100), tall);
    const need = sleepNeed(h), hours = (v) => (v >= 1 ? `${Math.round(v * 2) / 2} hours` : `${Math.max(1, Math.round(v * 60))} minutes`), left = TIRED.hours * (100 - live) / 100;
    if (!thin) drawText(c, h.weary ? `must sleep ${hours(sleepLeft(h))}` : live >= 100 ? 'worn out' : `${Math.round(live)}%`, x + bw + 5, y, ink ? (h.weary || live >= 75 ? '#a8322a' : '#8a744e') : col, 1, !ink);
    if (this.mouse.x >= x - 1 && this.mouse.x <= x + bw + 1 && this.mouse.y >= y - 2 && this.mouse.y <= y + tall + 2)
      this.moraleTip = { lines: [[`Tired: ${Math.round(live)}%. ` + (h.weary ? `${h.name} must sleep ${hours(sleepLeft(h))} more before going out again` : live >= 100 ? `${h.name} goes to bed after this run` : `${h.name} can adventure for ${hours(left)} more`), h.weary || live >= 75 ? '#ffb46a' : '#c8d4ff'], [`After ${TIRED.hours} hours of dungeons ${h.name} needs ${need} hours of sleep. Resting sooner helps.`, '#ffffff']], x: this.mouse.x - 20, y };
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
    // pointing along the bar says what morale in that part of it does, and what it is doing to them now
    if (this.mouse.x >= x - 1 && this.mouse.x <= x + bw + 1 && this.mouse.y >= y - 2 && this.mouse.y <= y + 9) {
      const at = Math.max(0, Math.min(100, Math.round((this.mouse.x - x) / bw * 100))), pc = (v) => `${Math.round(Math.abs(v) * 100)}%`;
      const there = at < MORALE.spent ? [`Under ${MORALE.spent}, worn out: ${pc(0.25)} weaker, and will not go out`, '#ff8a7a']
        : at < MORALE.low ? [`${MORALE.spent} to ${MORALE.low - 1}, shaken: ${pc(0.12)} weaker, until back up to ${MORALE.steady}`, '#ffb46a']
        : at < MORALE.steady ? [`${MORALE.low} to ${MORALE.steady - 1}, uneasy: nothing lost, unless still shaken`, '#f2e6a8']
        : at < MORALE.well ? [`${MORALE.steady} to ${MORALE.well - 1}, steady: nothing lost`, '#f2e6a8']
        : [`${MORALE.well} and over, high spirits: hits ${pc(0.05)} harder`, '#9ff0b8'];
      const now = `${h.name} is at ${Math.round(m)}, ${moodWord(h).toLowerCase()}: ` + (mood < 0 ? `${pc(mood)} weaker now` + (m >= MORALE.spent ? `, until ${MORALE.steady}` : '') : mood > 0 ? `hitting ${pc(mood)} harder now` : 'nothing lost now');
      this.moraleTip = { lines: [there, [now, mood < 0 ? '#ff8a7a' : mood > 0 ? '#9ff0b8' : '#ffffff']], x: this.mouse.x - 20, y };
    }
  }
  // "Where to?" for one adventurer: every dungeon they could set off for, and how its rating sits with their power
  chooser(site, s, now, W, H) {
    const c = this.ctx, hero = s.heroes.find((h) => h.id === site.heroId), page = site.page || area, list = Object.values(DUNGEONS).filter((d) => (d.area || 1) === page);       // anyone may be sent anywhere; the ratings say how wise it is
    if (!hero) return;
    const others = s.heroes.filter((q) => q.id !== hero.id && free(q, now)), going = (site.with || []).filter((id) => others.some((q) => q.id === id)), crew = [hero, ...going.map((id) => s.heroes.find((q) => q.id === id))];
    const row = others.length ? 15 : 0, w = Math.min(Math.max(310, 20 + Object.values(AREAS).reduce((a, n) => a + textWidth(n) + 14, 0)), W - 12), h = 59 + row + list.length * 24, x = Math.round((W - w) / 2), y = Math.max(4, H - h - 10);
    const mine = crew.length > 1 ? partyPower(crew.map((q) => ({ ...q, mood: moodOf(q) }))) : powerOf(hero), dark = { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' };
    this.panel(x, y, w, h, 'closecard');
    drawText(c, crew.length > 1 ? `Where should ${hero.name} lead them?` : `Where should ${hero.name} go?`, x + 10, y + 8, '#3d2c22', 1, false);
    const own = crew.length > 1 ? `Party power: ${mine}` : `${hero.name}'s power: ${mine}`; drawText(c, own, x + w - 10 - textWidth(own), y + 8, '#b8322a', 1, false);
    if (others.length) {                               // anyone else at a loose end can go along
      drawText(c, 'Send with them:', x + 10, y + 22, '#8a744e', 1, false);
      let bx = x + 10 + textWidth('Send with them:') + 5;
      for (const q of others) bx += this.button(`with:${q.id}`, q.name, bx, y + 19, going.includes(q.id) ? { fill: '#3d7a3a', edge: '#b6f08a', color: '#f6fff0' } : { fill: '#cbbd98', edge: '#8a744e', color: '#3d2c22', flat: true }) + 3;
    }
    const hurtOne = crew.find((q) => (q.health ?? 1) < 0.995), hurt = hurtOne ? `${hurtOne.name} is at ${Math.round(hurtOne.health * 100)}% health, and would set out like that.` + ((hurtOne.health ?? 1) < 0.5 ? ' Food or rest first?' : '') : isDrunk(hero, now) ? 'Still drunk: swings will go wide.' : '';
    if (hurt) { c.fillStyle = '#eadfc4'; c.fillRect(x, y - 15, w, 13); c.fillStyle = '#3d2c22'; c.fillRect(x - 2, y - 17, w + 4, 2); c.fillRect(x - 2, y - 17, 2, 15); c.fillRect(x + w, y - 17, 2, 15); drawText(c, hurt, x + 10, y - 11, '#a8322a', 1, false); }
    { let bx = x + 10; for (const [n, name] of Object.entries(AREAS)) bx += this.button(`page:${n}`, name, bx, y + 21 + row, Number(n) === page ? { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' } : { fill: '#cbbd98', edge: '#8a744e', color: '#3d2c22', flat: true }) + 4; }       // one page for each area
    list.forEach((d, i) => {
      const yy = y + 40 + row + i * 24, cl = s.clears[d.id], p = ratingOf(d, crew.length), tag = `${hardOf(d.id) ? HARD[hardOf(d.id)].name + '  ' : ''}Power ${p[0]}-${p[1]}`, asks = wantedAt(d.id).length;
      drawText(c, d.name, x + 10, yy, '#3d2c22', 1, false); if (asks) drawText(c, asks > 1 ? `★ ${asks} quests` : '★ quest', x + 16 + textWidth(d.name), yy, '#a8641a', 1, false);
      drawText(c, tag, x + w - 48 - textWidth(tag), yy, mine < p[0] ? '#a8322a' : mine < p[1] ? '#b8741a' : '#3d7a3a', 1, false);
      drawText(c, cl ? `took ${clock(cl.lastTime)}, best grade ${cl.best ? cl.best.letter : '-'}` : sizeFeel(d.par), x + 10, yy + 10, '#8a744e', 1, false);
      this.button(`send:${hero.id}:${d.id}`, 'Send', x + w - 40, yy + 2, dark);
    });
    drawText(c, crew.length > 1 ? `${crew.length} together: ${TIMES[crew.length]} the rating, ${TIMES[CROWD.count[crew.length - 1]]} the monsters.` : w > 290 ? 'Red: too much for them. Amber: a gamble. Green: fine.' : 'Red: too much. Amber: a gamble.', x + 10, y + h - 17, '#8a744e', 1, false);
    this.buttons.push({ id: 'nothing', x, y, w, h });
  }
  // Everything about one adventurer: how they are, what they carry, what can be bought for them,
  // and what they should do if a run goes badly while nobody is watching. Two columns side by
  // side where there is room for them, one above the other in a narrow window.
  // An adventurer's record: their value, what it takes off in the shops, then every dungeon they have been down (the
  // last one first) with each run there and what it brought home. It scrolls: wheel, finger or mouse drag (site.scroll).
  record(site, hero, x, y, w, h, alone) {
    const c = this.ctx, ink = '#3d2c22', faint = '#8a744e', good = '#3d7a3a', bad = '#a8322a', dark = { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' };
    const n = (v) => Math.round(v).toLocaleString('en-US'), off = discountOf(hero), next = nextDiscountAt(hero), runs = hero.record || [];
    this.panel(x, y, w, h, alone ? `record:${hero.id}` : null);
    drawText(c, alone ? `${hero.name}: record` : 'Record', x + 10, y + 9, ink, alone ? 1 : 1, false);
    if (!runs.length) { drawText(c, 'No jobs yet.', x + 10, y + 23, faint, 1, false); drawText(c, 'Nothing is known about them', x + 10, y + 35, faint, 1, false); drawText(c, 'until their first job.', x + 10, y + 45, faint, 1, false); if (alone) this.button(`record:${hero.id}`, 'Back', x + w - 10 - textWidth('Back') - 8, y + h - 18, dark); return; }
    drawText(c, `Value ${n(hero.worth || 0)} ●`, x + 10, y + 21, ink, 1, false);
    drawText(c, off ? `${Math.round(off * 100)}% off in the shops` : 'No discount in the shops yet', x + 10, y + 31, off ? good : faint, 1, false);
    if (next) drawText(c, `${Math.round((off || 0.0) * 100) + 1}% off at value ${n(next)}`, x + 10, y + 41, faint, 1, false);
    const top = y + 54, bottom = y + h - (alone ? 24 : 6);
    c.fillStyle = '#b9a67e'; c.fillRect(x + 8, top - 4, w - 16, 1);
    // the lines to show: a heading for each dungeon, then its runs, newest first
    const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], two = (v) => String(v).padStart(2, '0');
    const when = (t) => { const d = new Date(t), hr = d.getHours(); return `${d.getDate()} ${MONTH[d.getMonth()]} ${hr % 12 || 12}:${two(d.getMinutes())}${hr < 12 ? 'am' : 'pm'}`; };
    const how = (r) => (r.kind === 'won' ? `Won${r.letter ? ' ' + r.letter : ''}` : r.kind === 'failed' ? 'Carried home' : r.kind === 'retreat' ? 'Came back early' : 'Came home');
    const found = (r) => { const bits = []; if (r.gems) bits.push(`${r.gems} gem${r.gems > 1 ? 's' : ''}`);
      for (const [k, v] of Object.entries(r.materials || {})) bits.push(k.startsWith('art:') ? `artefact: ${(ARTEFACTS[k.slice(4)] || { name: k }).name}${v > 1 ? ' x' + v : ''}` : some(v, k));
      for (const [k, q] of Object.entries(r.caught || {})) bits.push(`caught ${q.n > 1 ? q.n + ' ' : ''}${k}`); return bits.join(', '); };
    // everything in time order, newest first: the jobs (failed ones in red) and the diary of what they did at home (game/antics.js)
    const lines = [], quest = (r) => Object.entries(r.quests || {}).map(([id, k]) => `quest: ${QUESTS[id] ? QUESTS[id].title : id}${k > 1 ? ' x' + k : ''}`);
    const all = [...runs.map((r) => ({ at: r.at, r })), ...(runs.length ? (hero.antics || []).filter((e) => !e.key || Date.now() - e.at >= SETTLE) : [])].sort((a, b) => b.at - a.at);
    for (const e of all) {
      if (e.r) { const r = e.r, D = DUNGEONS[r.levelId], what = [found(r), ...quest(r)].filter(Boolean).join(', '), fail = r.kind === 'failed';
        lines.push({ t: when(r.at), r: '', col: faint }); lines.push({ t: D ? D.name : 'Dungeon ' + r.levelId, r: `${n(r.value || 0)} ●`, col: fail ? bad : good });
        lines.push({ t: `${how(r)}${r.together ? ' (in a party)' : ''}.`, small: true, col: fail ? bad : faint });
        lines.push({ t: `${n(r.gold || 0)} gold`, small: true, col: '#b07a10' });
        if (what) lines.push({ t: `${what[0].toUpperCase()}${what.slice(1)}.`, small: true, col: faint }); }
      else { lines.push({ t: when(e.at), r: '', col: faint }); lines.push({ t: e.t, small: true, col: e.kind === 'silly' ? '#7a3a8a' : ink }); }
    }
    if (!runs.length) lines.push({ t: 'No jobs yet. Nothing is known about them until their first job.', small: true });
    // wrap the long lines of finds
    const rows = []; for (const l of lines) { if (l.small) { const ts = wrapText(l.t, w - 26); ts.forEach((t, i) => rows.push({ ...l, t, h: i === ts.length - 1 ? 13 : 10 })); } else rows.push({ ...l, h: l.head ? 16 : 11 }); }
    const full = rows.reduce((a, r) => a + r.h, 0) + 4, view = bottom - top, most = Math.max(0, full - view);
    site.scroll = Math.max(0, Math.min(most, site.scroll || 0)); site.scrollMost = most;
    c.save(); c.beginPath(); c.rect(x + 2, top - 2, w - 4, view + 2); c.clip();
    let ry = top + 2 - site.scroll;
    for (const r of rows) {
      if (ry + r.h > top - 12 && ry < bottom + 2) {
        if (r.head) { c.fillStyle = '#dccfac'; c.fillRect(x + 6, ry - 3, w - 14, 13); drawText(c, shorten(r.t, w - 24 - textWidth(r.r)), x + 9, ry, ink, 1, false); drawText(c, r.r, x + w - 12 - textWidth(r.r), ry, faint, 1, false); }
        else if (r.small) drawText(c, r.t, x + 18, ry, r.col || faint, 1, false);
        else { drawText(c, shorten(r.t, w - 30 - textWidth(r.r)), x + 12, ry, r.col || ink, 1, false); drawText(c, r.r, x + w - 12 - textWidth(r.r), ry, ink, 1, false); }
      }
      ry += r.h;
    }
    c.restore();
    if (most > 0) { const bh = Math.max(14, Math.round(view * view / full)), bt = top + Math.round((view - bh) * site.scroll / most); c.fillStyle = '#cbbd98'; c.fillRect(x + w - 6, top, 3, view); c.fillStyle = '#8a744e'; c.fillRect(x + w - 6, bt, 3, bh); }
    if (alone) { this.button(`record:${hero.id}`, 'Back', x + w - 10 - textWidth('Back') - 8, y + h - 18, dark); this.buttons.push({ id: 'nothing', x, y: y + h - 22, w, h: 22 }); }
    this.buttons.push({ id: 'recordbody', x, y: top - 4, w, h: view + 4 });
  }
  sheet(site, s, now, W, H) {
    const c = this.ctx, hero = s.heroes.find((h) => h.id === site.heroId); if (!hero) return;
    const ink = '#3d2c22', faint = '#8a744e', good = '#3d7a3a', bad = '#a8322a', dark = { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' };
    const mood = moodOf(hero), st = heroStats(hero.level, hero.traits, kitOf(hero), mood), pack = { ...PACKS[hero.pack], slots: slotsOf(hero) }, away = !!hero.runId || !!hero.haul, style = STYLES[hero.style] || STYLES.steady;
    const built = s.built || { tavern: true }, plans = plansFor(built), plan = plans[planIndex(hero, built)];
    const edge = armOf(hero, hero.weapons[0]).atk || 0, arms = [...hero.weapons, ...hero.owned.filter((id) => !hero.weapons.includes(id))], armsShown = arms.slice(0, 5), open = shopsOpen(built);
    const w = Math.min(344, W - 8), two = w >= 330, colW = two ? 164 : w - 20;
    const need = (k) => KNOW_AT[MOBS[k].rank === 'boss' ? 'boss' : 'normal'], kinds = Object.keys(hero.knows).filter((k) => MOBS[k] && CREATURE[k]);
    const known = kinds.filter((k) => hero.knows[k] >= need(k)).map((k) => CREATURE[k]), learning = kinds.filter((k) => hero.knows[k] < need(k)).map((k) => `${CREATURE[k]} ${hero.knows[k]}/${need(k)}`);
    const lore = [...wrapText('Knows what hurts: ' + (known.join(', ') || 'nothing yet'), colW - 4).map((t) => [t, ink]), ...(learning.length ? wrapText('Learning: ' + learning.join(', '), colW - 4).map((t) => [t, faint]) : [])].slice(0, two ? 4 : 3);
    const comps = companionsOf(s, hero.id).map((q) => (q.goat ? { goat: s.goats.find((g) => g.id === q.id) } : { pet: s.pets.find((p) => p.id === q.id) })), pens = (s.pets || []).filter((p) => !p.with), askPets = comps.length > 0 || pens.length > 0 || !!built.pets;      // the village goat that follows them counts as one of the PET_LIMIT
    const styleLines = [...hero.traits.filter((t) => SKILLS[t]).flatMap((t) => wrapText(`${SKILLS[t].label}: ${SKILLS[t].does}.`, colW - 4)), ...wrapText(`${style.label}. ${style.hint}`, colW - 4)];      // what they are good at, and how they go about things
    const leftH = 12 + 20 + (mood ? 10 : 0) + 3 + styleLines.length * 10 + 4 + 11 + 16 + 13 + (Math.ceil(pack.slots / 12) - 1) * 13 + armsShown.length * 14 + (arms.length > 5 ? 10 : 0) + (hero.potions ? 13 : 0) + (askPets ? 13 + comps.length * 23 + (comps.length < PET_LIMIT ? Math.min(3, pens.length) * 14 : 0) : 0) + lore.length * 10, shopH = 13 + 9 * 20 + 14 + Math.max(1, Math.ceil(open.length / 3)) * 16, ordersH = 54;
    const full = 44 + (two ? Math.max(leftH, shopH) : leftH + 8 + shopH) + ordersH;
    if (full > H - 6 && this.zoom > 1 && two) { this.shrink = (this.shrink || 0) + 1; this.sheetSmall = true; this.resize(...this.css); return; }      // too tall for this window: smaller lettering until the page is shut (see drawTown)
    const recW = 150, side = W >= w + recW + 14, below = !side && H - Math.min(H - 6, full) >= 118;      // their record opens with the card: beside it, under it, or (no room for either) in its place when asked for
    if (!side && !below && site.record) { const rh = Math.min(H - 6, 360), rx0 = Math.round((W - w) / 2), ry0 = Math.max(3, Math.round((H - rh) / 2)); c.fillStyle = 'rgba(8,4,16,0.5)'; c.fillRect(0, 0, W, H); this.record(site, hero, rx0, ry0, w, rh, true); return; }
    const h = Math.min(H - 6, full), x = Math.round((W - w - (side ? recW + 6 : 0)) / 2), y = below ? Math.max(3, Math.round((H - h - Math.min(170, H - h - 9) - 6) / 2)) : Math.max(3, Math.round((H - h) / 2)), by = y + h - 47;
    c.fillStyle = 'rgba(8,4,16,0.5)'; c.fillRect(0, 0, W, H);
    this.panel(x, y, w, h, 'closecard');
    drawText(c, hero.name, x + 10, y + 9, ink, 2, false);
    drawText(c, `Level ${hero.level}` + (KIN[hero.kin] ? ` ${KIN[hero.kin].label}` : '') + (hero.last || hero === s.heroes[0] ? `  ${hero.voice}` : '') + (hero.runId ? '  (out on a run)' : hero.haul ? '  (on the way home)' : ''), x + 10, y + 27, faint, 1, false);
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
    drawText(c, `♥ ${hpNow < st.hpMax ? hpNow + '/' : ''}${st.hpMax}   † ${Math.round((st.atk + edge) * 10) / 10}   ◊ ${st.def}` + (drunk ? `   drunk ${clock((hero.drunkUntil - now) / 1000)}` : ''), x + 10, ly, drunk || hpNow < st.hpMax ? bad : ink, 1, false); ly += 12;
    drawText(c, 'Morale', x + 10, ly, ink, 1, false); this.moraleBar(x + 46, ly, hero, true); ly += 10;
    drawText(c, 'Tired', x + 10, ly, ink, 1, false); this.tiredBar(x + 46, ly, hero, s, now, false, true); ly += 10;
    if (mood) { drawText(c, mood < 0 ? `${Math.round(-mood * 100)}% weaker until steady again` : 'Hitting a little harder for it', x + 10, ly, mood < 0 ? bad : good, 1, false); ly += 10; }
    ly += 3;
    for (const l of styleLines) { drawText(c, l, x + 10, ly, faint, 1, false); ly += 10; }
    ly += 4;
    const used = hero.weapons.length + hero.potions;
    drawText(c, `${pack.name}, ${pack.slots} slots`, x + 10, ly, ink, 1, false); ly += 11;
    for (let i = 0; i < pack.slots; i++) drawSlot(c, x + 10 + (i % 12) * 13, ly + Math.floor(i / 12) * 13, i < hero.weapons.length ? hero.weapons[i] : i < used ? 'potion' : null, { dark: false, lit: i === 0 });
    ly += 16 + (Math.ceil(pack.slots / 12) - 1) * 13;
    drawText(c, `${pack.slots - used} left for what they find`, x + 10, ly, pack.slots - used < 2 ? bad : faint, 1, false); ly += 13;
    for (const id of armsShown) {
      const wp = WEAPONS[id], carried = hero.weapons.includes(id), inHand = hero.weapons[0] === id;
      drawIcon(c, id, x + 10, ly - 1, carried ? ink : '#b9a67e'); { const lvl = levelled(id) ? ' ' + roman(lvOf(hero, id)) : ''; drawText(c, (wp.short.length > 6 ? wp.short : `${wp.short}, ${wp.blow}`) + lvl, x + 23, ly, carried ? ink : faint, 1, false); }      // with its level
      let bx = x + 10 + colW;
      const put = (bid, label) => { bx -= textWidth(label) + 8; this.button(bid, label, bx, ly - 3, dark); bx -= 2; };
      if (!carried) put(`carry:${hero.id}:${id}`, 'Take');
      else { if (hero.weapons.length > 1) put(`carry:${hero.id}:${id}`, 'Leave'); if (inHand) drawText(c, 'in hand', bx - textWidth('in hand') - 2, ly, faint, 1, false); else put(`favour:${hero.id}:${id}`, 'Hand'); }
      if (built.smith && hero.owned.length > 1 && !inHand) put(`sell:${hero.id}:${id}`, 'Sell');
      ly += 14;
    }
    if (arms.length > 5) { drawText(c, `and ${arms.length - 5} more at home`, x + 23, ly, faint, 1, false); ly += 10; }
    if (hero.potions) {
      drawIcon(c, 'potion', x + 10, ly - 1); drawText(c, `${hero.potions} healing draught${hero.potions > 1 ? 's' : ''}`, x + 23, ly, ink, 1, false);
      if (!away && hpNow < st.hpMax) this.button(`quaff:${hero.id}`, 'Drink one', x + 10 + colW - textWidth('Drink one') - 8, ly - 3, dark);       // patch them up here, from their own pack
      ly += 13;
    }
    if (askPets) {                                          // up to PET_LIMIT companions: the goat that goes about with them, and pets from the Pet shop
      drawText(c, `Companions ${comps.length} of ${PET_LIMIT}`, x + 10, ly, ink, 1, false); ly += 13;
      for (const q of comps) {                              // a small picture, the name and kind, then health, level and how it is
        const isGoat = !!q.goat, p = isGoat ? q.goat : q.pet, kind = isGoat ? 'goat' : p.kind, name = isGoat ? GOATS.find((g) => g.id === p.id).name : p.name, hp = Math.round(100 * (p.health ?? 1));
        const out = isGoat ? goatOut(p.id) : s.runs.some((r) => (r.goats || []).some((g) => g.id === p.id)), well = isGoat ? goatWell(p) : petWell(p), how = out ? 'with them' : !well ? (isGoat ? 'grazing' : 'resting') : isGoat && p.fed < GOAT.least ? 'hungry' : 'ready';
        c.fillStyle = '#b8c88a'; c.fillRect(x + 10, ly, 28, 20); drawPet(c, isGoat ? goatImgId(p.id) : p.kind === 'goat' ? p.coat || 'goat1' : 'pet_' + p.kind, x + 10, ly, 28, 20, !out && !well ? 3 : 0);
        drawText(c, shorten(`${name}, ${PETS[kind].name.toLowerCase()}`, colW - 36 - textWidth('Stable') - 12), x + 42, ly + 1, ink, 1, false);
        if (isGoat) this.button(`seegoat:${p.id}`, 'See', x + 10 + colW - textWidth('See') - 8, ly - 2, dark); else if (!out) this.button(`petwith:${p.id}:0`, 'Stable', x + 10 + colW - textWidth('Stable') - 8, ly - 2, dark);
        c.fillStyle = ink; c.fillRect(x + 42, ly + 11, 32, 5); c.fillStyle = '#cbbd98'; c.fillRect(x + 43, ly + 12, 30, 3); c.fillStyle = '#e0506a'; c.fillRect(x + 43, ly + 12, Math.round(30 * hp / 100), 3);
        drawText(c, `${isGoat ? '' : 'Lv ' + petLevel(p.xp) + ', '}${how}`, x + 79, ly + 11, how === 'ready' || how === 'with them' ? good : bad, 1, false);
        ly += 23;
      }
      if (comps.length < PET_LIMIT && !away) for (const p of pens.slice(0, 3)) { drawText(c, `${p.name} the ${PETS[p.kind].name.toLowerCase()}`, x + 10, ly + 1, faint, 1, false); this.button(`petwith:${p.id}:${hero.id}`, 'Take', x + 10 + colW - textWidth('Take') - 8, ly - 2, dark); ly += 14; }
    }
    for (const [l, col] of lore) { drawText(c, l, x + 10, ly, col, 1, false); ly += 10; }       // what they have learned about the creatures

    // what has been bought for them: work on their gear, what they wear, and the way to the shops
    let ry = two ? y + 44 : ly + 8; const rx = two ? x + 180 : x + 10, right = x + w - 10;
    if (!two) { c.fillStyle = '#b9a67e'; c.fillRect(x + 8, ry - 5, w - 16, 1); }
    drawText(c, 'Gear', rx, ry, ink, 1, false); ry += 12;
    const line = (icon, name, does, have) => { if (icon) drawGoods(c, icon, rx - 1, ry - 1, !have); drawText(c, name, rx + 21, ry, have ? ink : '#b9a67e', 1, false); if (does) drawText(c, does, rx + 21, ry + 9, faint, 1, false); ry += 20; };
    for (const k of ['atk', 'hp', 'def']) { const n = (hero.kit || {})[k] || 0; line(k, n ? `${KIT[k].name} ${roman(n)}` : KIT[k].name, n ? `${KIT[k].gives.replace(/\d+/, (v) => v * n)}` : 'none yet', n > 0); }
    for (const [at, label] of Object.entries(PLACES)) { const id = (hero.worn || {})[at], it = wornOf(hero, id); line(it ? id : null, it ? it.name + (it.gift ? '' : ' ' + roman(it.level)) : label, it ? doesWorn(it) : 'nothing', !!it); }      // as it is at its level
    const tonic = TONICS[hero.tonic]; line(tonic ? hero.tonic : null, tonic ? tonic.name : 'Tonic', tonic ? tonic.does : 'none', !!tonic);
    drawText(c, 'Buy for them at:', rx, ry + 2, ink, 1, false); ry += 13;
    let sx = rx; for (const id of open) { const lw = textWidth(SHOPS[id].tab) + 8; if (sx + lw > right) { sx = rx; ry += 15; } sx += this.button(`shop:${id}:${hero.id}:sheet`, SHOPS[id].tab, sx, ry, dark) + 3; }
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
    if (!away) { const tw = this.button(`ask:${hero.id}:list`, 'Time off...', x + 10, y + h - 18, dark); if (s.heroes.length > 1) this.button(`ask:${hero.id}:letgo`, 'Let go...', x + 14 + tw, y + h - 18, dark); }
    { const dw = this.button('closecard', 'Done', x + w - 10 - textWidth('Done') - 8, y + h - 18, dark); if (!side && !below) this.button(`record:${hero.id}`, 'Record', x + w - 10 - textWidth('Done') - 8 - textWidth('Record') - 12, y + h - 18, dark); void dw; }
    if (side) this.record(site, hero, x + w + 6, y, recW, Math.min(h, 230), false);
    else if (below) { const rw = Math.min(w, 240), rh = Math.min(170, H - y - h - 9); this.record(site, hero, x + Math.round((w - rw) / 2), y + h + 6, rw, rh, false); }
    // time off: first the list of what the town offers, then what the chosen thing does
    const todo = Object.entries(ACTIVITIES).filter(([, A]) => built[A.at]), about = site.ask === 'letgo' ? { title: `Let ${hero.name} go?`, lines: [`${hero.name} leaves town for good, kit and all.`, 'Their bed is free for someone new from the notice board.', 'Nothing is paid back.'], yes: 'Let them go' } : site.ask && site.ask !== 'list' ? describe(site.ask, hero) : null;
    if (site.ask && !away) {
      this.buttons = this.buttons.filter((b) => b.id === 'mute' || b.id === 'menu');
      c.fillStyle = 'rgba(8,4,16,0.45)'; c.fillRect(x, y, w, h);
      const pw = Math.min(240, w - 16), px2 = Math.round(x + (w - pw) / 2);
      if (!about) {
        const ph = 34 + todo.length * 15 + 24, py = Math.max(y + 2, Math.round(y + (h - ph) / 2));
        this.panel(px2, py, pw, ph, 'asknot');
        drawText(c, `Time off for ${hero.name}`, px2 + Math.round((pw - textWidth(`Time off for ${hero.name}`)) / 2), py + 10, ink, 1, false);
        todo.forEach(([id, A], i) => {
          const ry2 = py + 28 + i * 15, price = A.cost ? `${A.cost} ●` : 'free';
          this.button(`ask:${hero.id}:${id}`, A.name, px2 + 10, ry2 - 3, dark);
          drawText(c, `${BUILDINGS[A.at].name === 'The tavern' ? 'tavern' : BUILDINGS[A.at].name.toLowerCase()}, ${price}`, px2 + pw - 10 - textWidth(`${BUILDINGS[A.at].name === 'The tavern' ? 'tavern' : BUILDINGS[A.at].name.toLowerCase()}, ${price}`), ry2, faint, 1, false);
        });
        this.button('asknot', 'Back', px2 + Math.round((pw - textWidth('Back') - 8) / 2), py + ph - 19, dark);
      } else {
        const lines = about.lines.flatMap((l) => wrapText(l, pw - 30).map((t, i) => [i ? '  ' + t : t, i === 0])), ph = 34 + lines.length * 10 + 24, py = Math.max(y + 2, Math.round(y + (h - ph) / 2));
        this.panel(px2, py, pw, ph, 'asknot');
        drawText(c, about.title, px2 + Math.round((pw - textWidth(about.title)) / 2), py + 10, ink, 1, false);
        lines.forEach(([t, first], i) => { if (first) { c.fillStyle = faint; c.fillRect(px2 + 12, py + 31 + i * 10, 3, 3); } drawText(c, t, px2 + 20, py + 28 + i * 10, ink, 1, false); });
        const total = textWidth(about.yes) + textWidth('Not now') + 16 + 8; let bx2 = px2 + Math.round((pw - total) / 2);
        bx2 += this.button(site.ask === 'letgo' ? `dismiss:${hero.id}` : `treat:${hero.id}:${site.ask}`, about.yes, bx2, py + ph - 19, dark) + 8; this.button(`ask:${hero.id}:list`, 'Not now', bx2, py + ph - 19, dark);
      }
    }
    this.buttons.push({ id: 'nothing', x, y, w, h });
  }
  // A shop: who is behind the counter, who you are buying for, and what is on the shelves. A shop
  // that has not been built can be looked at, but nothing can be bought there.
  shop(site, s, now, W, H) {
    const c = this.ctx, built = s.built || { tavern: true }, S = SHOPS[site.shop], open = !!built[site.shop], hero = s.heroes.find((h) => h.id === site.heroId) || s.heroes[0]; if (!hero) return;
    const ink = '#3d2c22', faint = '#8a744e', good = '#3d7a3a', bad = '#a8322a', dark = { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' }, pale = { fill: '#cbbd98', edge: '#8a744e', color: '#3d2c22', flat: true }, lit = { fill: '#3d7a3a', edge: '#b6f08a', color: '#f6fff0' };
    const w = Math.min(520, W - 8), two = w >= 330, cols = two ? 2 : 1, colW = Math.floor((w - 16) / cols), cellH = 24;
    // what you can bring to the counter: old weapons, finds, glowcaps to brew from
    const bring = [];
    if (open && site.shop === 'smith') for (const id of hero.owned) if (hero.owned.length > 1 && hero.weapons[0] !== id) bring.push({ icon: id, name: WEAPONS[id].name, gives: hero.weapons.includes(id) ? 'in the pack' : 'left at home', act: `sell:${hero.id}:${id}`, label: `Sell ${Math.max(5, Math.floor(WEAPONS[id].cost / 2))} ●`, ok: true });
    if (open && site.shop === 'trader') for (const [k, v] of Object.entries(s.materials)) if (v && !k.startsWith('art:')) bring.push({ icon: 'find:' + k, name: some(v, k), gives: `${MATERIAL_PRICE[k] || 3} ● each`, act: `sellfinds:${k}`, label: `Sell ${v * (MATERIAL_PRICE[k] || 3)} ●`, ok: true });
    if (open && site.shop === 'herbs') { const have = s.materials[BREW.item] || 0, room = hero.weapons.length + hero.potions < slotsOf(hero); bring.push({ icon: 'potion', name: 'Brew a draught', gives: `${BREW.amount} ${BREW.item}s, you have ${have}`, act: `brew:${hero.id}`, label: 'Brew', ok: have >= BREW.amount && room, why: have >= BREW.amount ? 'Pack is full' : '' }); }
    if (open && site.shop === 'hunter') {                // caged monsters waiting to be sold
      const held = Object.entries(s.caught || {}), n = held.reduce((a, [, q]) => a + q.n, 0), gold = held.reduce((a, [, q]) => a + q.gold, 0);
      bring.push({ icon: 'cage', name: n ? `Caught: ${n} in cages` : 'Nothing caught yet', gives: n ? held.map(([k, q]) => (q.n > 1 ? `${q.n} ` : '') + k).join(', ') : 'A net and a cage turn a beaten monster into a catch', act: 'sellcaught', label: `Sell ${gold} ●`, ok: n > 0, why: n ? '' : 'None yet' });
    }
    const up = upgradeOf(built, site.shop);              // building the shop up comes first on the list: it is how better things get onto the shelves
    const before = powerOf(hero), wares = shelfOf(site.shop, hero, this.pot, built, s.materials, { pop: s.pop, now, have: companionsOf(s, hero.id).length, owned: (s.pets || []).length, heroes: s.heroes.length }).map((i) => {
      let gain = 0; if (!i.have) { const copy = JSON.parse(JSON.stringify(hero)); giveTo(copy, i.id); gain = Math.round((exactPower(copy) - exactPower(hero)) * 10) / 10; }      // what it would do for their power
      return { ...i, gain, act: `buy:${hero.id}:${i.id}`, label: `${i.cost} ●` };
    });
    // better things are further down, but whatever would do them most good for its price is marked
    const best = wares.filter((i) => i.ok && i.gain > 0).sort((a, b) => b.gain / b.cost - a.gain / a.cost)[0]; if (best) best.best = true;
    const order = Object.keys(PLACES); if (site.shop === 'armourer') wares.sort((a, b) => (a.tier ? 1 : 0) - (b.tier ? 1 : 0) || (a.tier || 0) - (b.tier || 0) || order.indexOf(a.place) - order.indexOf(b.place)); else if (site.shop === 'smith') wares.sort((a, b) => (a.tier || 0) - (b.tier || 0));
    if (up && open) { const lack = lacking(up.needs, s.materials); wares.unshift({ id: 'up', icon: 'up', name: `Build: ${up.name}`, gives: up.gives, cost: up.cost, needs: up.needs, ok: !lack && this.pot >= up.cost, short: !!lack, why: lack ? `Needs ${some(lack[1], lack[0])}` : `Needs ${up.cost} gold`, act: `build:${site.shop}`, label: `${up.cost} ●`, gain: 0, wide: true }); }
    if (site.shop === 'hunter') { const goods = wares.filter((i) => !i.id.startsWith('pellet:')), pellets = wares.filter((i) => i.id.startsWith('pellet:')).map((i) => ({ ...i, tint: DTINT[DUNGEONS[Number(i.id.slice(7))].theme] })), band = [...goods, ...bring]; if (band.length % 2) band.push({ filler: true }); wares.length = 0; wares.push(...band, ...pellets); bring.length = 0; }
    const all = [...wares, ...bring], top = 62, foot = 25, rowsMax = Math.max(1, Math.floor((H - 8 - top - foot) / cellH)), per = rowsMax * cols, pages = Math.ceil(all.length / per), page = Math.min(site.page || 0, pages - 1), shown = all.slice(page * per, page * per + per);
    const rows = Math.ceil((pages > 1 ? per : all.length) / cols), h = top + rows * cellH + foot, x = Math.round((W - w) / 2), y = Math.max(4, Math.round((H - h) / 2));
    this.buttons = [];                                  // the list of adventurers behind the counter is out of reach
    c.fillStyle = 'rgba(8,4,16,0.5)'; c.fillRect(0, 0, W, H);
    this.panel(x, y, w, h, 'closeshop');
    // the shopkeeper, and what they have to say
    const face = keepers[site.shop]; c.fillStyle = '#4a3550'; c.fillRect(x + 8, y + 8, 32, 33); c.fillStyle = '#6a4a5a'; c.fillRect(x + 8, y + 8, 32, 14);
    if (face && face.complete) { c.save(); c.beginPath(); c.rect(x + 8, y + 8, 32, 33); c.clip(); c.imageSmoothingEnabled = false; c.drawImage(face, (Math.floor(this.time * 1.5) % 2) * 32, 0, 32, 32, x + 2, y + 5, 48, 48); c.restore(); }
    c.fillStyle = '#8a5c38'; c.fillRect(x + 6, y + 38, 36, 5); c.fillStyle = '#b98652'; c.fillRect(x + 6, y + 38, 36, 1);
    const grade = levelOf(built, site.shop), shopName = grade > 1 && UPGRADES[site.shop] ? `${S.name} ${roman(grade)}` : S.name; drawText(c, shopName, x + 48, y + 9, ink, 2, false);
    const purse = `● ${this.pot}`; drawText(c, purse, x + w - 10 - textWidth(purse), y + 10, '#a8741a', 1, false);
    const talk = !open ? `Not built yet. Costs ${BUILDINGS[site.shop].cost} gold. This is what it would sell.` : site.sold && this.time - site.sold < 4 ? S.sold : S.hello;
    wrapText(open ? `"${talk}"` : talk, w - 60).slice(0, 2).forEach((l, i) => drawText(c, l, x + 48, y + 26 + i * 9, open ? faint : bad, 1, false));
    // who it is for
    let bx = x + 10; drawText(c, 'For:', bx, y + 49, ink, 1, false); bx += textWidth('For:') + 5;
    for (const q of s.heroes) { if (bx + textWidth(q.name) + 8 > x + w - 8) break; bx += this.button(`shopfor:${q.id}`, q.name, bx, y + 46, q === hero ? lit : pale) + 3; }
    const cut = discountOf(hero), pw = `Level ${hero.level}, power ${before}` + (cut ? `, ${Math.round(cut * 100)}% off` : '');      // a valued adventurer pays less (game/value.js) if (bx + textWidth(pw) + 8 < x + w - 10) drawText(c, pw, x + w - 10 - textWidth(pw), y + 49, faint, 1, false);
    // the shelves
    shown.forEach((it, i) => {
      const cx = x + 8 + (i % cols) * colW, cy = y + top + Math.floor(i / cols) * cellH, r = cx + colW - 4, hot = this.mouse.x >= cx && this.mouse.x < cx + colW - 2 && this.mouse.y >= cy && this.mouse.y < cy + cellH - 2;
      if (it.filler) return;
      c.fillStyle = bring.includes(it) ? '#d9cfae' : '#dccfac'; c.fillRect(cx, cy, colW - 2, cellH - 2); if (it.tint) { c.globalAlpha = 0.4; c.fillStyle = it.tint; c.fillRect(cx, cy, colW - 2, cellH - 2); c.globalAlpha = 1; c.fillStyle = it.tint; c.fillRect(cx, cy, 3, cellH - 2); } if (hot) { c.fillStyle = '#f2e9cf'; c.fillRect(cx, cy, colW - 2, cellH - 2); }
      c.fillStyle = '#b9a67e'; c.fillRect(cx, cy + cellH - 3, colW - 2, 1);
      if (it.icon === 'up') { c.fillStyle = '#3d7a3a'; c.fillRect(cx + 3, cy + 3, 15, 15); c.fillStyle = '#f6fff0'; for (let k = 0; k < 4; k++) c.fillRect(cx + 10 - k, cy + 6 + k, 1 + k * 2, 1); c.fillRect(cx + 9, cy + 10, 3, 5); }
      else drawGoods(c, it.icon, cx + 1, cy + 1, (!it.ok && !!it.why && !it.have && open && !it.short && !it.why.endsWith('gold')));
      const tier = TIERS[it.tier]; let nx = cx + 22;
      if (tier) { const tw = textWidth(tier.mark) + 4; c.fillStyle = tier.color; c.fillRect(nx, cy + 2, tw, 9); drawText(c, tier.mark, nx + 2, cy + 3, '#fffbe8', 1, false); nx += tw + 3; }
      drawText(c, it.name, nx, cy + 3, ink, 1, false);
      if (it.best) { const bw = textWidth('best buy') + 6; if (nx + textWidth(it.name) + 4 + bw < r - textWidth(it.label) - 12) { const px = nx + textWidth(it.name) + 4; c.fillStyle = '#d8a020'; c.fillRect(px, cy + 2, bw, 9); drawText(c, 'best buy', px + 3, cy + 3, '#3d2c22', 1, false); } }
      const blocked = it.why && !it.short && !it.why.endsWith(' gold');
      if (it.ok) this.button(it.act, it.label, r - textWidth(it.label) - 8, cy + 4, dark);
      else { const t = blocked ? it.why : it.label; drawText(c, t, r - textWidth(t), cy + 3, it.have ? good : blocked ? bad : faint, 1, false); }
      const btn = it.ok ? textWidth(it.label) + 12 : 0, needs = Object.entries(it.needs || {}); let end = r - btn;       // the finds it takes: a small picture and how many, red where there are too few
      if (needs.length && !blocked && !it.have) { let qx = end; for (const [k, n] of [...needs].reverse()) { const enough = (s.materials[k] || 0) >= n; qx -= 11; drawSmall(c, 'find:' + k, qx, cy + 12); qx -= textWidth(String(n)) + 1; drawText(c, String(n), qx, cy + 13, enough ? good : bad, 1, false); qx -= 3; } end = qx; if (it.gain > 0 && !it.best) { const t = `+${it.gain}`, tx = r - textWidth(it.label) - 14 - textWidth(t); if (tx > nx + textWidth(it.name) + 4) drawText(c, t, tx, cy + 3, good, 1, false); } }
      else if (it.gain > 0 && !blocked) { const t = `+${it.gain} power`, tx = end - textWidth(t); if (tx > cx + 26 + textWidth(it.gives)) { drawText(c, t, tx, cy + 12, good, 1, false); end = tx; } }
      drawText(c, shorten(it.gives, end - cx - 25), cx + 22, cy + 12, faint, 1, false);
      if (hot) site.tip = [it.id.startsWith('pet:') ? `${it.name}: ${PETS[it.id.slice(4)].says} Eats ${it.keep} ● every run. Needs level ${PETS[it.id.slice(4)].need}.` : needs.length && !it.have ? `${it.name}: ${it.cost} ● and ${needsList(it.needs)}. You have ${needs.map(([k]) => s.materials[k] || 0).join(', ')}. Found in ${[...new Set(needs.map(([k]) => DUNGEONS[(FOUND_AT[k] || [1])[0]].name))].join(', ')}.` : it.old ? `${it.name}: ${it.old.name} is traded in for ${it.old.worth} ●` : it.have ? `${hero.name} has this at its top level` : it.gain > 0 ? `${it.name}: ${it.gives}. ${hero.name} gains ${it.gain} power` : `${it.name}: ${it.gives}`, this.time, it.steps ? it : null];
    });
    // the foot of the page: more about whatever is pointed at, and the other shops
    const by = y + h - 20; let ox = x + 10;
    for (const id of Object.keys(SHOPS)) if (id !== site.shop && (built[id] || !open)) ox += this.button(`shop:${id}:${hero.id}:${site.from || ''}`, SHOPS[id].tab, ox, by, pale) + 3;
    let ex = x + w - 10 - textWidth('Done') - 8; this.button('closeshop', 'Done', ex, by, dark);
    if (pages > 1) { ex -= textWidth('More') + 11; this.button(`shoppage:${(page + 1) % pages}`, 'More', ex, by, dark); }
    if (!open && !(s.works || {})[site.shop] && this.pot >= BUILDINGS[site.shop].cost) { ex -= textWidth('Build') + 11; this.button(`build:${site.shop}`, 'Build', ex, by, dark); }
    if (site.tip && this.time - site.tip[1] < 0.1 && site.tip[2]) {      // something with levels: each level, what it does and costs, with the one they have and the one on offer marked
      const it = site.tip[2], from = Math.max(0, Math.min(it.steps.length - 6, (it.lv || 0) - 2)), shown = it.steps.slice(from, from + 6);
      const rows = shown.map((st) => [roman(st.level), st.does, st.cost ? `${st.cost} ●` : '', st.level <= (it.lv || 0) ? (st.level === it.lv ? 'has this' : '') : st.level === it.to && !it.have ? 'next' : '', st.level <= (it.lv || 0) ? '#9ff0b8' : st.level === it.to && !it.have ? '#fff2a8' : '#b8b0cc']);
      const head = site.tip[0] + (it.now && !it.have ? `. Now: ${it.now}` : ''), w0 = Math.max(...rows.map((r) => textWidth(r[0]))) + 8, w1 = Math.max(...rows.map((r) => textWidth(r[1]))) + 10, w2 = Math.max(...rows.map((r) => textWidth(r[2]))) + 8, w3 = Math.max(...rows.map((r) => textWidth(r[3])));
      const heads = wrapText(head, Math.max(w0 + w1 + w2 + w3, 220)), tw = Math.max(w0 + w1 + w2 + w3, ...heads.map((l) => textWidth(l))) + 12, th = heads.length * 10 + rows.length * 10 + 9;
      const tx = Math.max(3, Math.min(W - tw - 3, this.mouse.x + 12)), ty = this.mouse.y + 14 + th < H ? this.mouse.y + 14 : Math.max(3, this.mouse.y - th - 6);
      c.fillStyle = 'rgba(12,8,26,0.96)'; c.fillRect(tx, ty, tw, th); c.fillStyle = '#8a744e'; c.fillRect(tx, ty, tw, 1); c.fillRect(tx, ty + th - 1, tw, 1); c.fillRect(tx, ty, 1, th); c.fillRect(tx + tw - 1, ty, 1, th);
      heads.forEach((l, i) => drawText(c, l, tx + 6, ty + 4 + i * 10, '#fff2a8'));
      rows.forEach(([lv, does, cost, mark, col], i) => { const ry = ty + 6 + heads.length * 10 + i * 10; drawText(c, lv, tx + 6, ry, col); drawText(c, does, tx + 6 + w0, ry, col); drawText(c, cost, tx + 6 + w0 + w1 + w2 - 8 - textWidth(cost), ry, col); drawText(c, mark, tx + 6 + w0 + w1 + w2, ry, col); });
    } else
    if (site.tip && this.time - site.tip[1] < 0.1) { const tw = textWidth(site.tip[0]) + 10, tx = Math.round((W - tw) / 2), ty = y + h + 18 < H ? y + h + 5 : y - 1; c.fillStyle = 'rgba(12,8,26,0.92)'; c.fillRect(tx, ty, tw, 13); drawText(c, site.tip[0], tx + 5, ty + 3, '#fff2a8'); }
    this.buttons.push({ id: 'nothing', x, y, w, h });
  }
  // Somebody you clicked on: how they are, what they are doing, and what you can do for them.
  // A treat just given: what happened, and what it does for them.
  event(site, s, now, W, H) {
    const c = this.ctx, hero = s.heroes.find((h) => h.id === site.heroId), t = hero && hero.treat; if (!t) return;
    const A = ACTIVITIES[t.what], ink = '#3d2c22', faint = '#8a744e', good = '#3d7a3a', bad = '#a8322a', dark = { fill: ink, edge: '#8a744e', color: '#f6f0df' }, w = Math.min(300, W - 8), full = heroStats(hero.level, hero.traits, kitOf(hero), moodOf(hero)).hpMax;
    const tale = wrapText(site.tale, w - 62), rows = [['Morale', Math.round(t.from.morale), Math.round(t.to.morale), 100], ['Health', Math.round(full * t.from.health), Math.round(full * t.to.health), full]], extra = [];
    if (A.drunk) extra.push([`Drunk for ${DRUNK.seconds / 60} minutes after: some swings go wide.`, bad]); if (A.limber) extra.push([`Limber for ${A.limber / 60} minutes after: quicker, and hits harder.`, good]);
    if (A.craft) extra.push([`Drawing: step ${Math.min(5, (hero.craft || 0) + (t.done ? 0 : 1))} of 5. Calmer for good.`, good]); if (A.learn) extra.push([t.done && hero.read ? `Read up on: ${CREATURE[hero.read] || hero.read}.` : 'Learns about a creature they do not know.', good]);
    const top = Math.max(44, 24 + tale.length * 10), h = top + rows.length * 15 + extra.length * 11 + 40, x = Math.round((W - w) / 2), y = H - h - 8, face = portraits[hero.look]; let yy = y + top;
    this.panel(x, y, w, h, 'eventshut'); drawText(c, `${hero.name}: ${A.name.replace(/^Rest: /, '')}`, x + 10, y + 9, '#a8641a', 1, false);
    tale.forEach((l, i) => drawText(c, l, x + 10, y + 22 + i * 10, ink, 1, false)); if (face && face.complete) { c.imageSmoothingEnabled = false; c.fillStyle = '#d6c8a6'; c.fillRect(x + w - 46, y + 8, 36, 36); c.drawImage(face, 0, 0, 32, 32, x + w - 44, y + 10, 32, 32); }
    for (const [label, a, b, of] of rows) {                 // where they were, what it adds, and where that gets them
      const bx = x + 50, bw = w - 60 - 98, k = Math.min(1, site.age = (site.age || 0) + 0.02), p = Math.round(bw * a / of), q = Math.round(bw * (a + (b - a) * k) / of), up = b - a, text = up > 0 ? `${a} to ${b}` : `${b}`;
      drawText(c, label, x + 10, yy + 2, ink, 1, false); c.fillStyle = ink; c.fillRect(bx - 1, yy, bw + 2, 11); c.fillStyle = '#cbbd98'; c.fillRect(bx, yy + 1, bw, 9); c.fillStyle = label === 'Morale' ? '#c9a838' : '#e0506a'; c.fillRect(bx, yy + 1, p, 9); if (q > p) { c.fillStyle = Math.floor(this.time * 3) % 2 ? '#7fd857' : '#a8f080'; c.fillRect(bx + p, yy + 1, q - p, 9); }
      drawText(c, text, bx + bw + 6, yy + 2, ink, 1, false); const plus = up > 0 ? `+${up}` : 'no change'; drawText(c, plus, x + w - 10 - textWidth(plus), yy + 2, up > 0 ? good : faint, 1, false); yy += 15;
    }
    for (const [l, col] of extra) { drawText(c, l, x + 10, yy + 1, col, 1, false); yy += 11; }
    drawText(c, t.done ? 'All done.' : `It builds up over the next ${clock(Math.max(0, t.until - now) / 1000)}.`, x + 10, yy + 3, faint, 1, false);
    this.button('eventshut', 'Good', x + w - 10 - textWidth('Good') - 8, y + h - 19, dark); this.buttons.push({ id: 'nothing', x, y, w, h });
  }
  // A goat: how far it is from being ready, feeding it, and whom it goes about with.
  goat(site, s, W, H) {
    const c = this.ctx, G = GOATS.find((q) => q.id === site.goat), g = goatNow(G.id), out = goatOut(G.id), who = s.heroes.find((h) => h.id === g.with), ink = '#3d2c22', faint = '#7a5a3a', dark = { fill: ink, edge: '#8a744e', color: '#f6f0df' }, grey = { fill: '#cfc3a4', edge: '#b9ab88', color: '#978a6c', flat: true };
    const w = Math.min(292, W - 8), text = out ? `${G.name} is down a dungeon with ${who ? who.name : 'somebody'}.` : !g.tame ? `${G.name} would do anything for food. A lot of food. Fill the bar, and ${G.name} will follow an adventurer anywhere, even down a dungeon to fight.` : !who ? `${G.name} is ready. Who should ${G.name} follow?` : !goatWell(g) ? `${G.name} came home hurt, and is grazing until it feels better. Then it will be back with ${who.name}.` : g.fed < GOAT.least ? `${G.name} goes about with ${who.name}, but is too hungry for a dungeon.` : `${G.name} goes about with ${who.name}, and will fight beside them. Every trip is hungry work.`;
    const lines = wrapText(text, w - 70), pick = g.tame && !out ? s.heroes : [], rows = []; let across = w;
    for (const h of pick) { const bw = textWidth(h.name) + 12; if (across + bw > w - 12) { rows.push([]); across = 10; } rows[rows.length - 1].push([h, across]); across += bw; }
    const h = Math.max(52, 24 + lines.length * 10) + 20 + (g.tame ? 15 : 0) + (rows.length ? 12 + rows.length * 16 : 0) + 22, x = Math.round((W - w) / 2), y = H - h - 8; let yy = y + Math.max(52, 24 + lines.length * 10);
    this.panel(x, y, w, h, 'closecard');
    drawText(c, `${G.name} the goat`, x + 10, y + 9, '#a8641a', 1, false); lines.forEach((t, i) => drawText(c, t, x + 10, y + 22 + i * 10, ink, 1, false));
    const img = goatImg[G.id]; c.fillStyle = '#b8c88a'; c.fillRect(x + w - 54, y + 12, 44, 36); if (img && img.complete) { c.imageSmoothingEnabled = false; c.drawImage(img, (g.fed < 100 && !out ? 3 + Math.floor(this.time * 3) % 2 : 0) * 30, 0, 30, 24, x + w - 47, y + 19, 30, 24); }
    // the bar: yellow on the way to being ready, then green, or orange when hungry, with a mark at the least it will set out on
    const label = g.tame ? (g.fed < GOAT.least ? 'Hungry' : 'Ready') : 'Readiness', bx = x + 10 + textWidth('Readiness') + 6, bw = w - 20 - textWidth('Readiness') - 6 - 30, n = `${g.fed}%`;
    drawText(c, label, x + 10, yy + 5, ink, 1, false); c.fillStyle = ink; c.fillRect(bx - 1, yy + 3, bw + 2, 11); c.fillStyle = '#cbbd98'; c.fillRect(bx, yy + 4, bw, 9);
    c.fillStyle = !g.tame ? '#e8a82a' : g.fed < GOAT.least ? '#e0702a' : '#5aa84a'; c.fillRect(bx, yy + 4, Math.round(bw * g.fed / 100), 9); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(bx, yy + 4, Math.round(bw * g.fed / 100), 3);
    if (g.tame) { c.fillStyle = ink; c.fillRect(bx + Math.round(bw * GOAT.least / 100), yy + 9, 1, 4); } drawText(c, n, x + w - 10 - textWidth(n), yy + 5, ink, 1, false); yy += 20;
    if (g.tame) { const hp = Math.round(100 * (g.health ?? 1)), t2 = `${hp}%`; yy -= 5; drawText(c, 'Health', x + 10, yy + 5, ink, 1, false); c.fillStyle = ink; c.fillRect(bx - 1, yy + 3, bw + 2, 11); c.fillStyle = '#cbbd98'; c.fillRect(bx, yy + 4, bw, 9); c.fillStyle = goatWell(g) ? '#e0506a' : '#e08a3a'; c.fillRect(bx, yy + 4, Math.round(bw * hp / 100), 9); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(bx, yy + 4, Math.round(bw * hp / 100), 3); drawText(c, t2, x + w - 10 - textWidth(t2), yy + 5, ink, 1, false); yy += 20; }
    if (rows.length) { drawText(c, 'Follows:', x + 10, yy + 1, faint, 1, false); yy += 12; for (const r of rows) { for (const [q, dx] of r) this.button(`goatwith:${G.id}:${q.id === g.with ? 0 : q.id}`, q.name, x + dx, yy, q.id === g.with ? { fill: '#3d7a3a', edge: '#b6f08a', color: '#f6fff0' } : { fill: '#cbbd98', edge: '#8a744e', color: ink, flat: true }); yy += 16; } }
    const can = !out && g.fed < 100 && s.gold >= GOAT.cost; this.button(can ? `feedgoat:${G.id}` : 'nothing', `Feed ${GOAT.cost} ●`, x + 10, yy + 2, can ? dark : grey);
    const why = out ? '' : g.fed >= 100 ? 'Full.' : s.gold < GOAT.cost ? 'Not enough gold in the pot.' : `${Math.ceil((100 - g.fed) / GOAT.gives)} more feeds to fill up.`; drawText(c, why, x + 22 + textWidth(`Feed ${GOAT.cost} ●`), yy + 5, faint, 1, false);
    this.buttons.push({ id: 'nothing', x, y, w, h });
  }
  person(site, s, now, W, H) {
    const c = this.ctx, hero = s.heroes.find((h) => h.id === site.heroId); if (!hero) return;
    const ink = '#3d2c22', faint = '#8a744e', good = '#3d7a3a', bad = '#a8322a', dark = { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' };
    const w = Math.min(292, W - 8), h = 136, x = Math.round((W - w) / 2), right = x + w - 10, face = portraits[hero.look];
    if (site.top === undefined) { const a = actors.get(hero.id), p = a && a.shown ? project(a.sx, 0.9, a.sz) : null; site.top = !!p && p[1] / this.zoom > H - h - 24 && Math.abs(p[0] / this.zoom - W / 2) < w / 2 + 10; }      // not on top of the one it is about
    const y = site.top ? 24 : H - h - 8;
    const d = doingNow(hero, now), away = !!hero.runId, busy = !!d && d.what !== 'rest', mood = moodOf(hero), full = heroStats(hero.level, hero.traits, kitOf(hero), mood).hpMax, hp = Math.round(full * (hero.health ?? 1));
    this.panel(x, y, w, h, 'closecard');
    if (face && face.complete) { c.imageSmoothingEnabled = false; c.drawImage(face, 0, 0, 32, 32, x + 8, y + 7, 32, 32); }
    drawText(c, hero.name, x + 44, y + 9, ink, 2, false);
    drawText(c, `Level ${hero.level}` + (KIN[hero.kin] ? ` ${KIN[hero.kin].label}` : '') + (hero.last || hero === s.heroes[0] ? `  ${hero.voice}` : ''), x + 44, y + 28, faint, 1, false);
    const pw = `Power ${powerOf(hero)}`; drawText(c, pw, right - textWidth(pw), y + 10, bad, 1, false);
    const row = (label, i) => { drawText(c, label, x + 10, y + 44 + i * 12, faint, 1, false); return y + 44 + i * 12; };
    drawText(c, statusOf(hero, s, now)[0], x + 58, row('Doing', 0), ink, 1, false);
    this.moraleBar(x + 58, row('Mood', 1), hero, true);
    if (mood) { const t = mood < 0 ? `${Math.round(-mood * 100)}% weaker` : 'hits harder'; drawText(c, t, right - textWidth(t), y + 56, mood < 0 ? bad : good, 1, false); }
    if (!away) drawText(c, `${hp}/${full}` + (hp < full ? (hero.haul ? ', hurt' : ', mending') : ''), x + 58, row('Health', 2), hp / full < 0.35 ? bad : ink, 1, false);
    const l = hero.last; drawText(c, l ? `${DUNGEONS[l.levelId].name}, ${l.kind === 'won' ? `grade ${l.letter}` : l.kind === 'failed' ? 'carried home' : 'called back'}` : 'none yet', x + 58, row('Last run', 3), ink, 1, false);
    // what you can do for them; when something cannot be done, the line above says why
    const wait = rewardWait(hero, now), meal = ACTIVITIES.meal, why = away ? 'They are down a dungeon.' : hero.haul ? 'Food and treats must wait until they are home.' : busy ? 'Food and treats must wait until they have finished.' : wait > 0 ? `You can reward them again in ${clock(wait)}.` : s.gold < meal.cost ? 'There is no gold in the pot for this.' : '';
    drawText(c, why || `A meal heals. A reward lifts their mood by ${REWARD.morale}.`, x + 10, y + 95, faint, 1, false);
    let bx = x + 10; const by = y + h - 25, off = { fill: '#cbbd98', edge: '#b9a67e', color: '#8a744e', flat: true };
    const put = (id, label, ok) => { bx += this.button(ok ? id : 'nothing', label, bx, by, ok ? dark : off) + 4; };
    put(`sheet:${hero.id}`, 'Kit', true);
    put(`feed:${hero.id}`, `Feed ${meal.cost} ●`, !away && !hero.haul && !busy && s.gold >= meal.cost);
    put(`treats:${hero.id}`, 'Treat...', !away && !hero.haul && !busy);
    put(`reward:${hero.id}`, `Reward ${REWARD.cost} ●`, !away && !(wait > 0) && s.gold >= REWARD.cost && hero.morale < 99.5);
    put(`shop:${(!hero.belt && 'tavern') || shopsOpen(s.built || { tavern: true }).find((id) => id !== 'tavern') || 'tavern'}:${hero.id}:person`, 'Shop', true);      // the innkeeper first, while they have no stout belt
    if (away) put(`watch:${hero.runId}`, 'Watch', true); else put(`pick:${hero.id}`, 'Send', free(hero, now));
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
    const note = s.newFaces ? `Town score ${s.score}: word has got round, and new faces have turned up.` : s.heroes.length >= s.hire.beds ? `No free bed: the tavern sleeps ${s.hire.beds}.` + ((s.works || {}).loft ? ' Another bed is being built.' : s.nextBed ? ` Another bed costs ${s.nextBed.cost} gold.` : '') : 'Read them closely. A poster says a lot about its owner.';
    this.tag(note, Math.round(W / 2), y0 - 14);
    this.button('closecard', 'Back', Math.round((W - 34) / 2), y0 + ph + 22);
    this.dialog = { id: 'closecard', x: x0, y: y0, w: total, h: ph + 20 }; this.cross('closecard', x0 + total, y0);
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
    const title = (o.level || 1) > 1 ? `${o.name}  Lv ${o.level}` : o.kit ? `${o.name}  Power ${heroPower({ level: 1, traits: o.traits, kit: o.kit, weapons: ['sword'] })}` : o.name;      // a newcomer with work done on their gear says how strong that makes them
    drawText(c, title, x + Math.round((w - textWidth(title)) / 2), by + bh + 5, '#fff6e6', 1, false);
    // the words, in their own voice
    let ty = by + bh + 20;
    const heads = wrapText(pitch.head, w - 12);
    for (const l of heads) { const hx = shy ? x + 8 : x + Math.round((w - textWidth(l)) / 2); drawText(c, l, hx, ty, st.head, 1, false); if (loud) drawText(c, l, hx + 1, ty, st.head, 1, false); ty += 10; }
    ty += 2;
    const bodyEnd = y + h - 38, lines = wrapText(pitch.body, w - 12);
    lines.slice(0, Math.max(1, Math.floor((bodyEnd - ty) / 9))).forEach((l, i) => drawText(c, l, x + 6, ty + i * 9, st.ink, 1, false));      // too many words simply run off the page, a whole line at a time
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
    else drawText(c, s.heroes.length >= s.hire.beds ? 'no bed' : 'too expensive', x + 6, y + h + 7, '#b9b0d6');
  }
  // Somebody with a quest: what they want, where it is, what they give for it.
  // A collector of artefacts: what they want, which they have, and a Sell button for any waiting at home.
  collector(site, s, W, H) {
    const c = this.ctx, C = COLLECTORS[site.collector], got = s.collected || {}, paid = (s.setsPaid || {})[site.collector], ink = '#3d2c22', soft = '#7a5a3a', good = '#3d7a3a', dark = { fill: ink, edge: '#8a744e', color: '#f6f0df' };
    const list = wantedBy(site.collector), w = Math.min(340, W - 8), tw = w - 62, words = wrapText(paid ? C.done : C.hello, tw), rowH = 14;
    const have = list.filter((a) => got[a.id]).length, foot = paid ? `The whole collection: ${have} of ${list.length}.` : `${have} of ${list.length}. The whole collection pays ${setWorth(site.collector)} ● more.`;
    const h = 30 + Math.max(3, words.length) * 10 + 6 + list.length * rowH + 16, x = Math.round((W - w) / 2), y = Math.max(4, H - h - 8);
    this.panel(x, y, w, h, 'closecard'); drawText(c, C.name, x + 10, y + 8, '#a8641a', 1, false);
    c.fillStyle = '#d6c8a6'; c.fillRect(x + w - 46, y + 8, 36, 36); const img = folkImg[C.sprite]; if (img && img.complete) { c.imageSmoothingEnabled = false; c.drawImage(img, 0, 0, 32, 32, x + w - 44, y + 10, 32, 32); }
    words.forEach((t, i) => drawText(c, t, x + 10, y + 22 + i * 10, ink, 1, false));
    let yy = y + 28 + Math.max(3, words.length) * 10;
    for (const a of list) {
      const n = (s.materials || {})['art:' + a.id] || 0, mine = got[a.id];
      c.fillStyle = mine ? '#cfe0b0' : '#d9cfae'; c.fillRect(x + 8, yy, w - 16, rowH - 2);
      drawText(c, mine ? '✓' : '·', x + 12, yy + 3, mine ? good : soft, 1, false);
      drawText(c, a.name, x + 22, yy + 3, mine ? good : ink, 1, false);
      drawText(c, shorten(DUNGEONS[a.at].name, 108), x + 22 + 104, yy + 3, soft, 1, false);
      if (n) { const label = `Sell ${artPay(a.id, got)} ●${n > 1 ? ` (${n})` : ''}`; this.button(`sellart:${a.id}`, label, x + w - 14 - textWidth(label) - 8, yy, { fill: good, edge: '#b6f08a', color: '#f6fff0' }); }
      else { const t = mine ? 'In the collection' : `${a.price} ●`; drawText(c, t, x + w - 14 - textWidth(t), yy + 3, mine ? good : soft, 1, false); }
      yy += rowH;
    }
    drawText(c, shorten(foot, w - 20), x + 10, yy + 3, paid ? good : soft, 1, false);
    this.buttons.push({ id: 'nothing', x, y, w, h });
  }
  giver(site, s, now, W, H) {
    const c = this.ctx, G = GIVERS[site.giver], a = askOf(site.giver, s.quests, s.found, now), q = a.quest, ink = '#3d2c22', soft = '#7a5a3a', dark = { fill: ink, edge: '#8a744e', color: '#f6f0df' }, w = Math.min(292, W - 8), tw = w - 62, lines = [], buttons = [];
    let gift = null;
    const say = (t, col = ink) => lines.push(...wrapText(t, lines.length < 4 ? tw : w - 20).map((x) => [x, col]));
    if (site.thanked) { say(site.thanked.words); lines.push(['', ink]); say(`You were given: ${site.thanked.got}.`, '#3d7a3a'); if (a.state === 'offer') buttons.push(['talkon', 'Anything else?']); }
    else if (!q) say(a.state === 'wait' ? `${G.none} (Asks again in ${hoursText(a.wait / 3600e3)}.)` : G.none);
    else {
      const pay = payOf(q, a.again), L = DUNGEONS[q.level], R = ratingOf(L), full = s.quests.active.length >= QUESTS_AT_ONCE; gift = pay.gift;
      say(a.state === 'ready' ? 'You have done it!' : q.ask); while (lines.length < 3) lines.push(['', ink]);
      say(a.state === 'ready' ? `Done: ${taskOf(q)}.` : `${taskOf(q)} in ${L.name} (power ${R[0]} to ${R[1]}).`, '#a8641a');
      if (a.state === 'active') say((q.n > 1 ? `${a.entry.got} of ${q.n} so far. ` : 'Not done yet. ') + `Anyone you send to ${L.name} will see to it on the way.`, soft);
      say('Pays ' + [`${pay.gold} gold`, pay.gems ? `${pay.gems} gem${pay.gems > 1 ? 's' : ''}` : '', needsList(pay.finds), gift ? `and the ${WORN[gift].name}: ${WORN[gift].does}` : ''].filter(Boolean).join(', ').replace(', and', ' and') + '.' + (a.again ? ' You have done this one before, so it pays half.' : ''), '#3d7a3a');
      if (a.state === 'offer') { if (full) say(`You already have ${QUESTS_AT_ONCE} quests. Finish one first, or give one up.`, '#a8322a'); else if (questNeeds(q, s.heroes)) { say(`Too hard for now: one of your adventurers needs power ${questNeeds(q, s.heroes)} first.`, '#a8322a'); buttons.push(['nothing', 'Accept']); } else buttons.push([`quest:accept:${site.giver}`, 'Accept']); }
      if (a.state === 'offer' || a.state === 'active') buttons.push([`showdungeon:${q.level}`, `Show ${L.name}`]);
      if (a.state === 'active') buttons.push([`quest:drop:${q.id}`, 'Give up']);
      if (a.state === 'ready' && gift) { say(`Who should have the ${WORN[gift].name}? It is worn ${{ head: 'on the head', hands: 'on the hands', feet: 'on the feet', back: 'on the back', charm: 'as a charm' }[WORN[gift].place]}. What they wear there now is sold for half.`, soft); for (const h of s.heroes) buttons.push([`quest:handin:${q.id}:${h.id}`, h.name]); }
      else if (a.state === 'ready') buttons.push([`quest:handin:${q.id}:${s.heroes[0] ? s.heroes[0].id : 0}`, 'Hand it in']);
    }
    const rows = [[]]; let across = 10; for (const b of buttons) { const bw = textWidth(b[1]) + 13; if (across + bw > w - 6) { rows.push([]); across = 10; } rows[rows.length - 1].push([...b, across]); across += bw; }
    const h = Math.max(64, 28 + lines.length * 10 + (buttons.length ? rows.length * 16 + 2 : 2)), x = Math.round((W - w) / 2), y = H - h - 8;
    this.panel(x, y, w, h, 'closecard'); drawText(c, q && !site.thanked ? `${G.name}: ${q.title}` : G.name, x + 10, y + 8, '#a8641a', 1, false);
    const icon = q && !site.thanked ? (q.icon.startsWith('who:') ? null : q.icon) : null; c.fillStyle = '#d6c8a6'; c.fillRect(x + w - 46, y + 20, 36, 36); c.fillStyle = '#b9a67e'; c.fillRect(x + w - 46, y + 20, 36, 1);
    if (icon) { const n = goodsMeta.ids.indexOf(icon), k = goodsMeta.size; if (n >= 0) { c.imageSmoothingEnabled = false; c.drawImage(goodsImg, n * k, 0, k, k, x + w - 46, y + 20, 36, 36); } }
    else { const img = folkImg[q && q.icon.startsWith('who:') && !site.thanked ? q.icon.slice(4) : G.sprite]; if (img && img.complete) { c.imageSmoothingEnabled = false; c.drawImage(img, 0, 0, 32, 32, x + w - 44, y + 22, 32, 32); } }
    lines.forEach(([t, col], i) => drawText(c, t, x + 10, y + 22 + i * 10, col, 1, false));
    rows.forEach((r, i) => r.forEach(([id, label, dx]) => this.button(id, label, x + dx, y + h - 3 - (rows.length - i) * 16, id === 'nothing' ? { fill: '#cfc3a4', edge: '#b9ab88', color: '#978a6c', flat: true } : dark)));
    this.buttons.push({ id: 'nothing', x, y, w, h });
  }
  // Every quest under way, then everybody else with something to ask.
  questList(s, now, W, H) {
    const c = this.ctx, ink = '#3d2c22', soft = '#7a5a3a', dark = { fill: ink, edge: '#8a744e', color: '#f6f0df' }, w = Math.min(320, W - 8), active = s.quests.active.filter((e) => QUESTS[e.id]), asking = Object.keys(GIVERS).filter((id) => askOf(id, s.quests, s.found, now).state === 'offer');
    const shown = asking.slice(0, Math.max(2, Math.floor((H - 120 - active.length * 25) / 14))), h = 60 + Math.max(1, active.length) * 25 + (shown.length ? 14 + shown.length * 14 : 0) + (asking.length > shown.length ? 10 : 0), x = Math.round((W - w) / 2), y = Math.max(4, Math.round((H - h) / 2));
    this.panel(x, y, w, h, 'closecard'); drawText(c, `Quests under way: ${active.length} of ${QUESTS_AT_ONCE}`, x + 10, y + 8, ink, 1, false);
    let yy = y + 24; if (!active.length) { drawText(c, 'None. Look for people with a yellow mark over them.', x + 10, yy, soft, 1, false); yy += 25; }
    for (const e of active) {
      const q = QUESTS[e.id], done = e.got >= q.n, out = s.runs.some((r) => (r.quests || []).some((k) => k.id === e.id)); if (!q.icon.startsWith('who:')) drawGoods(c, q.icon, x + 8, yy - 1);
      drawText(c, shorten(q.title, w - 90), x + 30, yy, ink, 1, false);
      drawText(c, done ? `Done. Go back to ${GIVERS[q.by].name.split(',')[0]}.` : shorten(`${taskOf(q)}${q.n > 1 ? ` (${e.got}/${q.n})` : ''}, ${DUNGEONS[q.level].name}${out ? '. On it now' : ''}`, w - 84), x + 30, yy + 10, done ? '#3d7a3a' : soft, 1, false);
      const label = done ? 'Hand in' : 'Show'; this.button(done ? `showfolk:${q.by}` : `showdungeon:${q.level}`, label, x + w - 18 - textWidth(label), yy + 1, done ? { fill: '#3d7a3a', edge: '#b6f08a', color: '#f6fff0' } : dark); yy += 25;
    }
    if (shown.length) { drawText(c, 'People with something to ask:', x + 10, yy, ink, 1, false); yy += 13; for (const id of shown) { const q = askOf(id, s.quests, s.found, now).quest; drawText(c, shorten(`${GIVERS[id].name}: ${DUNGEONS[q.level].name}`, w - 60), x + 14, yy + 1, soft, 1, false); this.button(`showfolk:${id}`, 'Show', x + w - 18 - textWidth('Show'), yy - 2, dark); yy += 14; } if (asking.length > shown.length) { drawText(c, `and ${asking.length - shown.length} more`, x + 14, yy, soft, 1, false); yy += 10; } }
    const all = Object.keys(PLACES_HIDDEN).length, more = (s.found || []).length < all; drawText(c, `Hidden places found: ${(s.found || []).length} of ${all}.`, x + 10, y + h - (more ? 28 : 18), soft, 1, false); if (more) drawText(c, 'Look for lights that rise out of thick trees.', x + 10, y + h - 18, soft, 1, false);
    this.buttons.push({ id: 'nothing', x, y, w, h });
  }
  card(site, s, now, W, H, view) {
    const c = this.ctx, w = site.id === 'pot' ? 196 : site.dungeon && popOf(s, site.dungeon, now).settled ? Math.max(270, Math.min(400, W - 210)) : 270, lines = [], buttons = []; let who = null, crew = [], after = [], levels = null;
    if (site.dungeon) {
      const L = DUNGEONS[site.dungeon], cl = s.clears[site.dungeon], P = ratingOf(L), open = hardestOpen(cl, s), set = hardOf(L.id), finds = Object.keys(FOUND_AT).filter((k) => FOUND_AT[k].includes(L.id));
      lines.push(...wrapText(L.blurb, w - 20));
      const pop = popOf(s, site.dungeon, now);
      if (pop.settled) { lines.push(...wrapText(`Settled: no monsters left to fight. ${pop.tower ? (pop.eta === Infinity ? `The guards are keeping the monsters out. ${pop.back} are back.` : `Monsters are creeping back: ${pop.back} so far. At ${pop.overrunAt} it is overrun and can be cleared again, in about ${hoursText(pop.eta)}.`) : pop.guarded ? 'The guards are keeping the monsters out.' : 'Monsters are creeping back, but nobody is watching. A lookout tower would show how many.'}`, w - 20)); lines.push(...wrapText(villageLine(s, site.dungeon, now), w - 20)); }
      else lines.push(...wrapText(`Monsters: ${pop.left} of ${pop.max}. Each one beaten is one fewer. At none the dungeon is settled.`, w - 20));
      if (pop.warn) lines.push([`Warning: overrun in about ${hoursText(pop.eta)}.`]);
      const fight = !pop.settled;      // what only matters to somebody going down to fight is left out of a settled dungeon's card
      if (fight) lines.push(...wrapText(`Rated power ${P[0]} to ${P[1]}. Under ${P[0]} is hopeless.`, w - 20));
      const want = armourFor(L, set), fitted = (h) => ['head', 'hands', 'feet', 'back'].filter((p) => ((WORN[(h.worn || {})[p]] || {}).tier || 0) >= want).length;
      if (fight) lines.push(...wrapText(`The boss can beat anyone on a bad day. ${TIERS[want].name} armour (${TIERS[want].mark})${want < TIERS.length - 1 ? ' or better' : ''} softens its blows.`, w - 20));
      if (fight) lines.push(...wrapText(cl ? `Last trip took ${clock(cl.lastTime)}. Best grade ${cl.best ? cl.best.letter : '-'}. Cleared ${cl.count} time${cl.count === 1 ? '' : 's'}; going back pays and teaches less.` : sizeFeel(L.par), w - 20));
      if (fight && L.dangers) lines.push(...wrapText(`Dangers: ${L.dangers.map((k) => HARM_NAMES[k] || k).join(', ')}.`, w - 20));
      if (finds.length) lines.push(...wrapText(`Found here: ${finds.map((k) => (k.endsWith('glass') || k.endsWith('silk') ? k : k + 's')).join(', ')}.`, w - 20));
      for (const e of wantedAt(L.id)) lines.push(...wrapText(`★ Quest: ${taskOf(QUESTS[e.id])}${QUESTS[e.id].n > 1 ? ` (${e.got} so far)` : ''}.`, w - 20).map((t) => [t]));
      levels = open ? HARD.map((q, n) => [q, n]) : null; if (levels) lines.push(...wrapText(set ? `${HARD[set].name}: everything is tougher. ${Math.round((HARD[set].pay - 1) * 100)}% more gold, and ${['', '', 'twice', 'three times', 'four times'][HARD[set].finds]} the finds.` : 'Beaten once, so it can be made harder for better pay.', w - 20));
      if (fight && !levels && cl && cl.count) lines.push(...wrapText('Harder settings open once every dungeon has been settled.', w - 20));
      if (levels && HARD[open + 1]) lines.push(...wrapText(`Beat it on ${HARD[open].name} to open ${HARD[open + 1].name}.`, w - 20));
      const there = s.runs.filter((r) => r.levelId === site.dungeon).flatMap((r) => [r.hero.name, ...(r.mates || []).map((m) => m.name)]); if (there.length) lines.push(...wrapText(`Down there now: ${there.join(', ')}.`, w - 20));
      const ready = s.heroes.filter((h) => free(h, now)); crew = (site.with || []).map((id) => ready.find((h) => h.id === id)).filter(Boolean); if (ready.length === 1) crew = ready;
      const pel = pelletOf(site.dungeon); if (!pop.settled && (s.built || {}).hunter && view.pot >= pel.cost) buttons.push([`pellet:${site.dungeon}`, `Use pellets: ${pel.amount} fewer monsters, ${pel.cost} gold`]);
      if (pop.settled) { const in_ = s.heroes.filter((h) => { const v = visiting(h, now); return v && v.where === site.dungeon; }).map((h) => h.name); lines.push(...wrapText(in_.length ? `Visiting now: ${in_.join(', ')}.` : 'Press Visit to bring adventurers here to heal.', w - 20)); buttons.push([`visit:${site.dungeon}`, 'Visit']); }      // nothing to fight: look at the village instead (src/visit.js)
      else if (!ready.length) lines.push('Nobody is free to go.');
      else if (ready.length === 1) buttons.push([`send:${ready[0].id}:${site.dungeon}`, `Send ${ready[0].name} (${powerOf(ready[0])})`]);
      else {
        who = ready;
        if (crew.length > 1) { const p = partyPower(crew.map((q) => ({ ...q, mood: moodOf(q) }))); const T = ratingOf(L, crew.length); after = [[`Together: power ${p}, rated ${T[0]} to ${T[1]} for ${crew.length}.`, p < T[0] ? '#a8322a' : p < T[1] ? '#b8741a' : '#3d7a3a'], [`${TIMES[CROWD.count[crew.length - 1]].replace(/^./, (a) => a.toUpperCase())} the monsters. ${crew[0].name} leads.`, '#7a5a3a'], ['Each alone: a run of their own for everyone.', '#7a5a3a']]; buttons.push([`crew:${site.dungeon}:together`, 'Send together'], [`crew:${site.dungeon}:alone`, 'Send each alone']); }
        else if (crew.length) { const p = powerOf(crew[0]); after = [[`${crew[0].name} alone: power ${p}.`, p < P[0] ? '#a8322a' : p < P[1] ? '#b8741a' : '#3d7a3a']]; buttons.push([`send:${crew[0].id}:${site.dungeon}`, `Send ${crew[0].name}`]); }
        else after = [['Pick one or more of them.', '#7a5a3a']];
      }
      // ── decorating: what is placed, and the next thing to buy ──
      const D = decorOf(s, site.dungeon, pop.settled);
      if (pop.settled) {
        lines.push(['Decorations'], ...wrapText(D.n ? `${D.n} of ${DECOR.length} placed, adding ${D.score} to the town score: ${D.placed.map((d) => d.name.toLowerCase()).join(', ')}.` : 'None yet. Settled dungeons can be dressed with flowers and gardens, and each one adds to the town score.', w - 20));
        lines.push(...wrapText(`Flowers grow all through a settled dungeon. ${D.placed.length ? 'Inside, the decorations add: ' + D.placed.map((d) => d.inside).join(' ') : 'Each decoration also shows inside.'}`, w - 20));
        if (!D.next) lines.push('Fully decorated. Nothing more to buy here.');
        else if (s.gold >= D.price) { lines.push(...wrapText(`Next: ${D.next.name}. ${D.next.blurb} Inside: ${D.next.inside} Score +${D.next.score}, ${D.price} gold.`, w - 20)); buttons.push([`decorate:${site.dungeon}`, `Buy ${D.next.name.toLowerCase()} (${D.price})`]); }
        else lines.push(...wrapText(`Next: ${D.next.name}. ${D.next.blurb} Inside: ${D.next.inside} Score +${D.next.score}, ${D.price} gold. ${D.price - s.gold} more gold needed.`, w - 20));
        lines.push(...gardenLines(s, site.dungeon, now).flatMap((t) => wrapText(t, w - 20)));
        if (s.built && (s.built.hall || s.built.creatures)) buttons.push([`gardenof:${site.dungeon}`, 'Garden']);
      } else if (D.n) lines.push(...wrapText(`${D.n} decorations are put away while monsters hold the place. They count for nothing until it is settled again.`, w - 20));
      const bare = crew.map(fitted), on = crew.length ? wrapText(`${TIERS[want].name} armour worn: ${crew.map((h, i) => `${h.name} ${bare[i]} of 4`).join(', ')}.`, w - 20) : [], tint = Math.min(...bare) >= 4 ? '#3d7a3a' : Math.max(...bare) > 0 ? '#b8741a' : '#a8322a';
      if (who) after.push(...on.map((t) => [t, tint])); else lines.push(...on);
    } else if (site.secret) {
      const P = PLACES_HIDDEN[site.secret], got = [P.gold ? `${P.gold} gold` : '', P.gems ? `${P.gems} gem${P.gems > 1 ? 's' : ''}` : '', needsList(P.finds)].filter(Boolean).join(', ');
      if (foundIt(site.secret)) { lines.push(...wrapText(P.blurb, w - 20)); if (site.fresh) lines.push(...wrapText(`Lying about here: ${got}.`, w - 20).map((t) => [t])); }
      else { lines.push(...wrapText(P.hint, w - 20)); buttons.push([`explore:${site.secret}`, 'Look behind the trees']); }
    } else if (site.id === 'pot') {
      lines.push(...wrapText(`${view.pot} gold. It counts once an adventurer has carried it home and tipped it in.`, w - 20), '');
      lines.push(...wrapText(town.sites.some(canBuild) ? 'What you can build is lit up in the village. Point at a plot, then click it.' : 'Not enough to build anything new yet.', w - 20).map((t) => [t]), '');
      { const hn = s.houses | 0, nx = nextHouse(hn); lines.push([nx ? 'Next house' : 'Houses', nx ? `${gp(nx.price)} ●` : 'built', nx ? 'showplot:house' : null]); }
      for (const [id, B] of Object.entries(BUILDINGS).sort((p, q) => p[1].cost - q[1].cost)) if (B.cost) { const bed = id === 'loft' ? s.nextBed : null, done = id === 'loft' ? !bed : !!(s.built || {})[id]; lines.push([id === 'loft' ? 'Another bed' : B.name, done ? 'built' : `${bed ? bed.cost : B.cost} ●`, done ? null : `showplot:${id}`]); }      // set out in two columns, with a way straight to it
    } else if (site.house) {
      const n = site.house, Hs = HOUSES[n - 1], who = nextMover(residentsOf(n - 1), residentsOf(n));
      lines.push(...wrapText(`A new house for ${Hs.people} people, on ground cleared at the edge of the woods. It comes with a garden and a fenced field.`, w - 20), '');
      lines.push(`Costs ${gp(Hs.price)} gold. The pot holds ${gp(view.pot)}.`);
      lines.push(`People in the town: ${populationOf(n - 1)} now, ${populationOf(n)} after.`);
      lines.push(...wrapText(who, w - 20));
      if (view.pot >= Hs.price) buttons.push([`house:${n}`, `Build house ${n} of ${HOUSE_COUNT}`]);
    } else if (site.id === 'boarded') lines.push(...wrapText('Nailed shut, and for good reason. Whatever is down there is beyond your adventurers for now.', w - 20));
    else if (site.id === 'road') { lines.push(...wrapText('The road goes over a bridge to the Painted Hills. There are six dungeons there. They are harder than the five around the town, with more traps, jumps and hidden rooms.', w - 20)); buttons.push(['look:2', 'Go to the Painted Hills']); }
    else if (site.id === 'roadnorth') { lines.push(...wrapText('The bridge goes on to the High Crags. Five huge dungeons stand among spires and ruins there, for the strongest adventurers.', w - 20)); buttons.push(['look:3', 'Go to the High Crags']); }
    else if (site.id === 'librarian') lines.push(...wrapText('Shelves of books about every creature in the dungeons. An adventurer with time off can come here to read up on one they do not know yet: choose Time off on their card, then Reading up on creatures.', w - 20));
    else if (site.id === 'roadnorth4') { lines.push(...wrapText('The bridge goes on to the Far Wilds: a forest, a desert, the clouds and the stars, with a dungeon in each. They are the hardest of all.', w - 20)); buttons.push(['look:4', 'Go to the Far Wilds']); }
    else if (site.id === 'roadback4') { lines.push(...wrapText('The bridge leads back to the High Crags.', w - 20)); buttons.push(['look:3', 'Go to the High Crags']); }
    else if (site.id === 'roadback3') { lines.push(...wrapText('The bridge leads back to the Painted Hills.', w - 20)); buttons.push(['look:2', 'Go to the Painted Hills']); }
    else if (site.id === 'roadback') { lines.push(...wrapText('The bridge leads back to the town.', w - 20)); buttons.push(['look:1', 'Go to the town']); }
    else if (site.id === 'beds') {
      const abed = s.heroes.filter((h) => !h.runId && h.doing && h.doing.until > now && h.doing.what === 'rest');
      lines.push(...wrapText(`${s.hire.beds} beds, ${s.heroes.length} taken. ` + (abed.length ? `Resting now: ${abed.map((h) => h.name).join(', ')}.` : 'Nobody is resting just now.'), w - 20));
      if ((s.works || {}).loft) lines.push(...wrapText(`A bed is being built: ${clock(Math.max(0, s.works.loft.left))} to go.`, w - 20));
      else if (s.nextBed) { lines.push(...wrapText(`Another bed costs ${s.nextBed.cost} gold, and makes room for one more adventurer.` + (s.extraBeds ? '' : ' The first one builds an upstairs, where everybody who is resting sleeps.') + ` The pot holds ${view.pot}.`, w - 20)); if (view.pot >= s.nextBed.cost) buttons.push(['build:loft', `Buy a bed: ${s.nextBed.cost} gold`]); }
      else lines.push(...wrapText('The tavern has all the beds it can hold.', w - 20));
    }
    else if (site.building) {
      const id = site.building, B = BUILDINGS[id], up = !!(s.built || {})[id];
      lines.push(...wrapText(B.blurb, w - 20));
      if (!up && (s.works || {})[id]) lines.push(...wrapText(`The builders are at work: ${clock(Math.max(0, s.works[id].left))} to go. It takes five minutes with the game open, an hour with it closed.`, w - 20));
      else if (!up) { lines.push(`Costs ${B.cost} gold. The pot holds ${view.pot}.`); if (view.pot >= B.cost) buttons.push([`build:${id}`, site.id === 'beds' ? 'Build the loft' : `Build the ${B.name.toLowerCase()}`]); if (SHOPS[id]) buttons.push([`shop:${id}::`, 'See what it sells']); }
      else {
        const does = Object.values(ACTIVITIES).filter((A) => A.at === id).map((A) => A.name.toLowerCase());
        if (id === 'hall' || id === 'creatures') buttons.push([`fopen:${id}`, id === 'hall' ? 'Open the hall' : 'Open the shop']);
        if (does.length) lines.push(...wrapText(`Time off here:${does.join(', ')}. Open an adventurer's Kit to send them.`, w - 20));
      }
    }
    else lines.push(...wrapText(`An empty plot, staked out for a ${site.name.toLowerCase()}. Nothing can be built yet.`, w - 20));
    // the names to pick from, as many to a line as fit
    const defRows = site.dungeon && popOf(s, site.dungeon, now).once ? defenceRows(s, site.dungeon, w) : [], defH = defRows.length ? defenceHeight(defRows) : 0;      // the Defences block, once the dungeon has been settled
    const picks = []; let across = 10, down = 0;
    for (const q of who || []) { const label = `${q.name} (${powerOf(q)})`, lw = textWidth(label) + 8; if (across + lw > w - 8) { across = 10; down++; } picks.push([q, label, across, down]); across += lw + 3; }
    const whoH = who ? 13 + (down + 1) * 15 + after.length * 10 + 3 : 0;
    const lvH = levels ? 17 : 0, h = 26 + lines.length * 10 + lvH + whoH + defH + (buttons.length ? 20 : 4), x = site.id === 'pot' ? W - w - 10 : Math.round((W - w) / 2), y = H - h - 10;
    this.panel(x, y, w, h, 'closecard');
    if (who) {
      const wy = y + 24 + lines.length * 10 + lvH; drawText(c, 'Who goes?', x + 10, wy, '#3d2c22', 1, false);
      for (const [q, label, dx, row] of picks) this.button(`with:${q.id}`, label, x + dx, wy + 10 + row * 15, crew.includes(q) ? { fill: '#3d7a3a', edge: '#b6f08a', color: '#f6fff0' } : { fill: '#cbbd98', edge: '#8a744e', color: '#3d2c22', flat: true });
      after.forEach(([t, col], i) => drawText(c, t, x + 10, wy + 13 + (down + 1) * 15 + i * 10, col, 1, false));
    }
    if (levels) { let bx = x + 10; const open = hardestOpen(s.clears[site.dungeon], s), set = hardOf(site.dungeon); for (const [q, n] of levels) if (n <= open) bx += this.button(`hard:${site.dungeon}:${n}`, q.name, bx, y + 23 + lines.length * 10, n === set ? { fill: ['#3d7a3a', '#a8641a', '#a8322a', '#5a2a7a'][n], edge: '#f6efd8', color: '#fffaf0' } : { fill: '#cbbd98', edge: '#8a744e', color: '#3d2c22', flat: true }) + 3; }
    drawText(c, site.level ? `${site.name}   Level ${site.level}` : nameOf(site), x + 10, y + 8, '#3d2c22', 1, false);
    lines.forEach((l, i) => {
      if (!Array.isArray(l)) { drawText(c, l, x + 10, y + 22 + i * 10, '#7a5a3a', 1, false); return; }
      if (l.length === 1) { drawText(c, l[0], x + 10, y + 22 + i * 10, '#a8641a', 1, false); return; }
      drawText(c, l[0], x + 18, y + 22 + i * 10, '#3d2c22', 1, false); drawText(c, l[1], x + 146 - textWidth(l[1]), y + 22 + i * 10, l[1] === 'built' ? '#3d7a3a' : l[2] && s.gold >= parseInt(l[1].replace(/,/g, ''), 10) ? '#b8641a' : '#9a8460', 1, false);
      if (l[2]) { const tx = x + 154, ty = y + 21 + i * 10, tw = textWidth('Show'), hot = this.mouse.x >= tx - 2 && this.mouse.x < tx + tw + 2 && this.mouse.y >= ty && this.mouse.y < ty + 10; drawText(c, 'Show', tx, ty + 1, hot ? '#e0702a' : '#7a5a3a', 1, false); c.fillStyle = hot ? '#e0702a' : '#b9a67e'; c.fillRect(tx, ty + 9, tw, 1); this.buttons.push({ id: l[2], x: tx - 2, y: ty, w: tw + 4, h: 10 }); }
    });
    if (defH) drawDefences(this, c, s, site.dungeon, x, y + h - (buttons.length ? 20 : 4) - defH, w, defRows);
    let bx = x + 10;
    for (const [id, label] of buttons) bx += this.button(id, label, bx, y + h - 19, { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' }) + 5;
    this.buttons.push({ id: 'nothing', x, y, w, h });
  }
}
const folkImg = Object.fromEntries([...Object.values(GIVERS).map((g) => g.sprite), ...Object.values(COLLECTORS).map((g) => g.sprite), 'folk_brother'].map((id) => { const i = new Image(); i.src = `${ASSETS}sprites/${id}.png`; return [id, i]; }));
const hud = new TownHud(document.getElementById('hud'), { least: 420 });
const xpFrom = (level) => { let t = 0; for (let l = 1; l < level; l++) t += Math.round(500 * Math.pow(1.6, Math.min(l, 8) - 1) / 10) * 10; return t; };

// ── the player's hands ──
window.addEventListener('wheel', (e) => { if (chosen && hud.click(e.clientX, e.clientY) === 'recordbody') { chosen.scroll = Math.max(0, Math.min(chosen.scrollMost || 0, (chosen.scroll || 0) + Math.sign(e.deltaY) * 27)); return; }      // an adventurer's record scrolls
  if (guide.open && String(hud.click(e.clientX, e.clientY) || '').startsWith('guide')) { if (guide.topic && e.timeStamp - guideTurned > 160) { guideTurned = e.timeStamp; guide.page = Math.max(0, guide.page + (e.deltaY > 0 ? 1 : -1)); } return; }      // over the Guide the wheel turns its pages
  zoomTo = clamp(zoomTo * Math.exp(-e.deltaY * 0.0011), FARTHEST, 3.2); }, { passive: true });
const FARTHEST = 0.34;                                       // the whole island at once
// two fingers: the spot of town between them stays between them
const scaleAt = (z) => wholeTown() / z / window.innerHeight;       // how far across the town one screen pixel goes
function slide(fromX, fromZ, px, py, k) {
  glide = null; follow = null;
  const dx = px * k, dy = py * k / Math.sin(PITCH);
  pan.x = clamp(fromX - dx * right.x - dy * Math.sin(yaw), town.bounds.x0 - town.centre.x + 6, town.bounds.x1 - town.centre.x - 6); pan.z = clamp(fromZ - dx * right.z - dy * Math.cos(yaw), town.bounds.z0 - town.centre.z + 4, town.wilds.far - town.centre.z);
}
onPinch(() => { drag = null; }, (ratio, x, y, dx, dy) => {
  const old = zoom; zoom = zoomTo = clamp(zoom * ratio, FARTHEST, 3.2);
  slide(pan.x, pan.z, window.innerWidth / 2 - x, window.innerHeight * (upright() ? 0.5 + LOWER : 0.5) - y, scaleAt(old) - scaleAt(zoom));
  slide(pan.x, pan.z, dx, dy, scaleAt(zoom));
});
window.addEventListener('pointermove', (e) => {
  const finger = e.pointerType === 'touch';
  if (!finger) mouse.x = e.clientX / window.innerWidth * 2 - 1, mouse.y = e.clientY / window.innerHeight * 2 - 1, mouse.cx = e.clientX, mouse.cy = e.clientY;
  if (spin) { if (e.buttons & 2) turnTo(spin.yaw - (e.clientX - spin.x) * 0.008); else spin = null; return; }
  if (cardDrag) {                                                    // a card being dragged by its parchment
    if (e.pointerType !== 'touch' && !(e.buttons & 1)) cardDrag = null;
    else if (cardDrag.scrolling) cardDrag.of.scroll = Math.max(0, Math.min(cardDrag.of.scrollMost || 0, cardDrag.scroll - (e.clientY - cardDrag.y) / hud.zoom));      // dragging a record up and down
    else if (cardDrag.turn) {                                   // swiped or dragged across a page of the Guide: up or left for the next page, down or right for the one before
      const ax = (e.clientX - cardDrag.x) / hud.zoom, ay = (e.clientY - cardDrag.y) / hud.zoom, d = Math.abs(ax) > Math.abs(ay) ? ax : ay;
      if (Math.abs(d) > 34) { guide.page = Math.max(0, (guide.page || 0) + (d < 0 ? 1 : -1)); cardDrag.x = e.clientX; cardDrag.y = e.clientY; sfx('click'); }
      return;
    }
    else { const W = hud.canvas.width, H = hud.canvas.height, c = cardDrag.of; c.dx = Math.max(-W * 0.45, Math.min(W * 0.45, cardDrag.dx + (e.clientX - cardDrag.x) / hud.zoom)); c.dy = Math.max(-H * 0.45, Math.min(H * 0.45, cardDrag.dy + (e.clientY - cardDrag.y) / hud.zoom)); document.body.style.cursor = 'grabbing'; return; }
  }
  if (lifted) { document.body.style.cursor = 'grabbing'; return; }
  if (drag) {
    if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > (finger ? 12 : 6)) drag.moved = true;
    if (drag.moved || !finger) slide(drag.px, drag.pz, e.clientX - drag.x, e.clientY - drag.y, scaleAt(zoom));
  }
  if (finger) return;
  const over = hud.click(e.clientX, e.clientY), overButton = !!over && over !== 'nothing' && over !== 'guidebody'; hud.hover(e.clientX, e.clientY);
  hoverWho = over ? null : actorUnder(e.clientX, e.clientY); hoverGoat = over || hoverWho ? null : goatUnder(e.clientX, e.clientY); hover = over || hoverWho || hoverGoat ? null : siteUnder(e.clientX, e.clientY);
  document.body.style.cursor = overButton || hover || hoverWho || hoverGoat ? 'pointer' : drag ? 'grabbing' : 'default';
});
window.addEventListener('pointerdown', async (e) => {
  if (e.pointerType === 'touch' && !e.isPrimary) return;             // the second finger of two
  if (e.button === 2) { if (place !== 'inside') { spin = { x: e.clientX, yaw }; drag = null; document.body.style.cursor = 'ew-resize'; } return; }
  if (e.button > 0) return;
  const hit = e.pointerType === 'touch' ? hud.tap(e.clientX, e.clientY) : hud.click(e.clientX, e.clientY);
  if (!hit) {
    drag = { x: e.clientX, y: e.clientY, px: pan.x, pz: pan.z, moved: false };
    const who = actorUnder(e.clientX, e.clientY);            // held down on an adventurer: up they come
    if (who && !who.within) liftTimer = setTimeout(() => { liftTimer = null; if (drag && drag.moved) return; lifted = who; drag = null; sfx('jump'); const pool = linesFor(who.id, 'lifted'); if (pool.length) say(who, pool[Math.floor(Math.random() * pool.length)]); }, 280);
    return;
  }
  if (hit === 'recordbody' && chosen) { cardDrag = { x: e.clientX, y: e.clientY, of: chosen, scroll: chosen.scroll || 0, scrolling: true }; return; }
  if (hit === 'guidebody') { cardDrag = { x: e.clientX, y: e.clientY, dx: guide.dx, dy: guide.dy, of: guide, turn: !!guide.topic && e.clientY / hud.zoom > guide.top }; return; }      // the Guide's paper: on a topic's pages a swipe or drag turns the page, by its title bar it moves the card      // the Guide's paper: drag it, and leave whatever is under it alone
  if (hit === 'nothing') { const off = hud.outside(e.clientX, e.clientY); if (off) press(off); else if (chosen) cardDrag = { x: e.clientX, y: e.clientY, dx: chosen.dx || 0, dy: chosen.dy || 0, of: chosen }; return; }      // the parchment itself, not the town behind it; but beside a box on top of it closes that box
  press(hit);
});
async function press(hit) {
  sfx('click');
  const parts = hit.split(':'), [what, a, b] = parts;
  if (what === 'guide') { if (!a) guide.open = !guide.open; else if (a === 'shut') guide.open = false; else if (a === 'home') { guide.topic = null; guide.page = 0; } else if (a === 'go') { guide.topic = b; guide.page = 0; } else if (a === 'page') guide.page = Number(b) || 0; return; }      // the Guide turns its own pages and closes nothing else
  if (what === 'record') { if (chosen && chosen.id === 'sheet') { chosen.record = !chosen.record; chosen.scroll = 0; } sfx('click'); return; }
  if (what === 'sheet') chosen = { id: 'sheet', name: 'Kit', heroId: Number(a), at: town.sites[0].at };
  else if (what === 'buy') { const shop = chosen; if (await desk.act('buy', Number(a), parts.slice(2).join(':'))) { sfx('coin'); if (shop && shop.id === 'shop') shop.sold = hud.time; } }
  else if (what === 'shop') { const was = chosen; chosen = shopAt(a, Number(b), parts[3]); if (was && was.id === 'shop') { chosen.dx = was.dx; chosen.dy = was.dy; } }      // another shop opens where this one was dragged to
  else if (what === 'shopfor') { if (chosen) { chosen.heroId = customer = Number(a); chosen.page = 0; } }
  else if (what === 'shoppage') { if (chosen) chosen.page = Number(a); }
  else if (what === 'closeshop') { const c = chosen; chosen = c && c.from === 'person' ? person(c.heroId) : c && c.from === 'sheet' ? { id: 'sheet', name: 'Kit', heroId: c.heroId, at: town.sites[0].at } : null; }
  else if (what === 'crew') {                                        // several from a dungeon's card: one party, or a run each
    const ids = (chosen && chosen.with || []).filter((id) => { const h = state.heroes.find((q) => q.id === id); return h && free(h, Date.now()); }), sets = b === 'together' ? [ids] : ids.map((id) => [id]);
    if (chosen) chosen.with = []; chosen = null;
    for (const set of sets) { const out = set.length ? await desk.send(set[0], Number(a), false, set.slice(1)) : null; if (out) openFrame(out.rec.id, 'dock'); }
  }
  else if (what === 'carry' || what === 'favour' || what === 'sell') { if (await desk.act(what, Number(a), b) && what === 'sell') sfx('coin'); }
  else if (what === 'brew' || what === 'quaff') { if (await desk.act(what, Number(a))) sfx('heal'); }
  else if (what === 'build') { const shop = chosen && chosen.id === 'shop'; if (await desk.act('build', a)) { sfx('chime'); if (!shop) chosen = null; } }
  else if (what === 'sellfinds') { if (await desk.act('sellfinds', a)) sfx('coin'); }
  else if (what === 'sellcaught') { if (await desk.act('sellcaught')) sfx('coin'); }
  else if (what === 'sellart') { const r = await desk.act('sellart', a); if (r) { sfx('coin'); if (r.bonus) { sfx('jinglebig'); sfx('chime'); } } }
  else if (what === 'pellet') { if (await desk.act('pellet', Number(a))) sfx('chime'); }
  else if (what === 'ask') { if (chosen) chosen.ask = b; }                    // a drink or a bed: show what it does first
  else if (what === 'asknot') { if (chosen && chosen.from === 'person') chosen = person(chosen.heroId); else if (chosen) chosen.ask = null; }
  else if (what === 'treats') chosen = { id: 'sheet', name: 'Kit', heroId: Number(a), at: town.sites[0].at, ask: 'list', from: 'person' };       // the list of treats, and back to their card after
  else if (what === 'feedgoat') {
    const goat = Number(a), q0 = herd.find((q) => q.goat === goat), was = goatNow(goat).tame;
    if (await desk.act('feedgoat', goat)) { const full = !was && (await desk.state()).goats.find((g) => g.id === goat).tame; q0.to = null; q0.wait = 5; if (full) { sfx('chime'); bleat(q0, 'BAAAAAH!'); sparks.burst(q0.x, 1.2, q0.z, [2.4, 0.8, 1.2], { count: 26, speed: 1.6, up: 2.4, life: 1.2 }); } else { sfx('coin'); if (Math.random() < 0.3) bleat(q0, ['Nom.', 'Baah!', 'More.'][Math.floor(Math.random() * 3)]); } }
  }
  else if (what === 'petwith') { if (await desk.act('petwith', a, Number(b))) sfx('chime'); }
  else if (what === 'goatwith') { if (await desk.act('goatwith', Number(a), Number(b))) { sfx('chime'); const q = herd.find((k) => k.goat === Number(a)); if (q && Number(b)) bleat(q, 'Baah!'); } }
  else if (what === 'feed') { if (await desk.act('treat', Number(a), 'meal')) { sfx('coin'); thank(Number(a), 'feed'); } }
  else if (what === 'reward') { if (await desk.act('reward', Number(a))) { sfx('jingle'); thank(Number(a), 'reward'); } }
  else if (what === 'treat') { if (await desk.act('treat', Number(a), b)) { sfx(ACTIVITIES[b] && ACTIVITIES[b].cost ? 'coin' : 'thud'); thank(Number(a), 'treat'); state = await desk.state(); const h = state.heroes.find((q) => q.id === Number(a)), pool = TALES[b] || ['{name} takes some time off.']; chosen = { id: 'event', name: 'Treat', heroId: h.id, at: town.sites[0].at, tale: pool[Math.floor(Math.random() * pool.length)].replaceAll('{name}', h.name) }; } else if (chosen) chosen.ask = 'list'; }
  else if (what === 'eventshut') chosen = chosen ? person(chosen.heroId) : null;
  else if (what === 'goto') goTo(Number(a));
  else if (what === 'seegoat') { const q = herd.find((k) => k.goat === Number(a)); chosen = { id: 'goat', name: q.name, goat: q.goat, at: town.sites[0].at }; if (q.shown || place === 'inside') { if (place === 'inside') { const keep = chosen; go('outside'); chosen = keep; } follow = null; glide = { x: q.x - town.centre.x, z: q.z - town.centre.z }; zoomTo = Math.max(zoomTo, 2); } }
  else if (what === 'fopen') chosen = { id: a === 'hall' ? 'hall' : 'critters', name: a, at: town.sites[0].at, tab: 'hire' };      // dungeon folk (src/folkwin.js)
  else if (what === 'fshow') { if (chosen) { chosen.tab = a; chosen.send = null; chosen.page = 0; } }
  else if (what === 'fpage') { if (chosen) chosen.page = Number(a); }
  else if (what === 'fhire') { if (await desk.act('folkhire', Number(a))) { sfx('chime'); sfx('coin'); } }
  else if (what === 'fgo') { if (await desk.act('folkgo', Number(a))) sfx('thud'); }
  else if (what === 'fpick') { if (chosen) chosen.send = chosen.send === Number(a) ? null : Number(a); }
  else if (what === 'fsend') { if (await desk.act('folksend', Number(a), Number(b))) { sfx('chime'); if (chosen) chosen.send = null; } }
  else if (what === 'cdungeon') { if (chosen) chosen.dungeon = Number(a); }
  else if (what === 'critter') { if (await desk.act('critter', a, Number(b))) sfx('coin'); }
  else if (what === 'release') { if (await desk.act('release', a, Number(b))) sfx('thud'); }
  else if (what === 'gardenof') chosen = { id: 'garden', name: 'Garden', dungeon: Number(a), at: town.sites[0].at };
  else if (what === 'ppick') { if (chosen) chosen.pick = chosen.pick === a ? null : a; }
  else if (what === 'phue') { if (chosen) chosen.hue = Number(a); }
  else if (what === 'paint') { if (await desk.act('paint', Number(a), b, parts.slice(3).join(':'))) sfx('chime'); }
  else if (what === 'house') { if (await desk.act('house')) { sfx('chime'); sfx('jingle'); chosen = null; } }
  else if (what === 'showplot') { if (a === 'house') { const site = town.sites.find((k) => k.house === (state.houses | 0) + 1); if (site) showSite(site); } else if (a === 'loft') { go('inside'); if (hasUp()) floor = 1; chosen = room().sites.find((k) => k.id === 'beds') || null; } else { const site = town.sites.find((k) => k.building === a); if (site) showSite(site); } }
  else if (what === 'plan') { const h = state.heroes.find((q) => q.id === Number(a)); desk.act('plan', Number(a), (planIndex(h, state.built) + 1) % plansFor(state.built).length); }
  else if (what === 'auto') desk.act('auto', Number(a));
  else if (what === 'send') { const out = await desk.send(Number(a), Number(b), false, chosen && chosen.id === 'where' ? chosen.with || [] : []); if (out) openFrame(out.rec.id, 'dock'); chosen = null; }       // the run opens in a frame inside this window
  else if (what === 'with') { if (chosen) { const id = Number(a), list = chosen.with || []; chosen.with = list.includes(id) ? list.filter((q) => q !== id) : [...list, id]; } }      // someone to go along, or not after all
  else if (what === 'dismiss') { if (await desk.act('dismiss', Number(a))) { sfx('thud'); chosen = null; } }
  else if (what === 'mini') { const id = Number(b); if (a === 'shut') { minis.delete(id); const f = frames.get(id); if (f) f.shut(); else layout(); } else openFrame(id, a === 'side' ? 'dock' : 'float'); }
  else if (what === 'watch') openFrame(Number(a));
  else if (what === 'visit') { chosen = null; openFrame('visit' + a, 'float', Number(a)); }       // the village in a settled dungeon, in a frame like a run's
  else if (what === 'hire') { const h = await desk.hire(Number(a)); if (h) { sfx('chime'); chosen = null; } }
  else if (what === 'pick') chosen = { id: 'where', name: 'Where to?', heroId: Number(a), at: town.sites[0].at };
  else if (what === 'poster') hud.posterAt = (hud.posterAt || 0) + Number(a);
  else if (what === 'closecard') chosen = null;
  else if (what === 'decorate') { if (await desk.act('decorate', Number(a))) sfx('chime'); }
  else if (what === 'repeat') { const h = state.heroes.find((q) => q.id === Number(a)); desk.repeat(Number(a), h.repeat ? null : (h.last ? h.last.levelId : 1)); }
  else if (what === 'defend') { if (await desk.act('defend', a, Number(b))) sfx(a === 'dismiss' ? 'thud' : 'chime'); }
  else if (what === 'awayok') desk.awaySeen();
  else if (what === 'notify') desk.setting('notify', a === 'yes');
  else if (what === 'mute') { setMuted(!isMuted()); desk.setting('muted', isMuted()); }
  else if (what === 'look') lookTo(Number(a));
  else if (what === 'quests') chosen = chosen && chosen.id === 'quests' ? null : { id: 'quests', name: 'Quests', at: town.sites[0].at };
  else if (what === 'quest') {
    const q = QUESTS[b], again = q && !!state.quests.done[b];
    if (await desk.act('quest', a, b, Number(parts[3]))) {
      if (a === 'handin') { const p = payOf(q, again); sfx('jinglebig'); sfx('chime'); const f = folk.find((k) => k.giver === q.by); sparks.burst(f.at.x, 1.6, f.at.z, [2.4, 1.7, 0.4], { count: 46, speed: 2.8, up: 3.4, life: 1.4 }); if (chosen && chosen.giver) chosen.thanked = { words: q.thanks, got: [`${p.gold} gold`, p.gems ? `${p.gems} gem${p.gems > 1 ? 's' : ''}` : '', needsList(p.finds), p.gift ? `the ${WORN[p.gift].name}` : ''].filter(Boolean).join(', ') }; }
      else if (a === 'accept') sfx('chime');
    }
  }
  else if (what === 'talkon') { if (chosen) chosen.thanked = null; }
  else if (what === 'showdungeon') { const site = town.sites.find((k) => k.dungeon === Number(a)); if (site) { site.with = []; showSite(site); } }
  else if (what === 'showfolk') { const f = folk.find((k) => k.giver === a); if (f) { f.thanked = null; showSite(f); } }
  else if (what === 'explore') { const site = chosen; if (await desk.act('explore', a)) { sfx('chime'); sfx('jingle'); if (site) { site.fresh = true; for (let i = 0; i < 5; i++) sparks.burst(site.at.x + (Math.random() - 0.5) * 7, 1.5, site.at.z + (Math.random() - 0.5) * 7, [0.6, 1.8, 0.6], { count: 26, speed: 2.6, up: 2.6, life: 1.3, spread: 1.6 }); } } }
  else if (what === 'hard') desk.act('hard', Number(a), Number(b));
  else if (what === 'page') { if (chosen) chosen.page = Number(a); }
  else if (what === 'outside') go('outside');
  else if (what === 'floor') goFloor(Number(a));
  else if (what === 'menu') desk.title();
}
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('pointerup', (e) => {
  if (liftTimer) { clearTimeout(liftTimer); liftTimer = null; }
  if (lifted) { const a = lifted; lifted = null; sfx('land'); sparks.burst(a.x, 0.2, a.z, [1.1, 1.0, 0.8], { count: 10, speed: 1.2, up: 0.8, life: 0.5 }); const pool = linesFor(a.id, 'dropped'); if (pool.length && Math.random() < 0.6) say(a, pool[Math.floor(Math.random() * pool.length)]); document.body.style.cursor = 'default'; return; }
  if (cardDrag) { cardDrag = null; document.body.style.cursor = 'default'; return; }
  if (e.button === 2) { spin = null; document.body.style.cursor = 'default'; return; }
  const off = drag && !drag.moved && hud.outside(e.clientX, e.clientY), big = state.away.length || (chosen && ['sheet', 'shop', 'quests', 'where', 'board', 'hall', 'critters', 'garden'].includes(chosen.id));
  if (off && big) press(off);                                        // a click outside a big window only closes it; with a small card up it may also pick the next place or person
  else if (drag && !drag.moved) {
    const pot = siteUnder(e.clientX, e.clientY), onPot = !!pot && pot.id === 'pot', who = onPot ? null : actorUnder(e.clientX, e.clientY), goat = who || onPot ? null : goatUnder(e.clientX, e.clientY), s = who || goat ? null : siteUnder(e.clientX, e.clientY);
    if (goat) { if (chosen && chosen.goat === goat.goat) chosen = null; else { chosen = { id: 'goat', name: goat.name, goat: goat.goat, at: town.sites[0].at }; bleat(goat, BAAH[Math.floor(Math.random() * 3)]); } drag = null; return; }
    if (who) { chosen = chosen && chosen.id === 'person' && chosen.heroId === who.id ? null : person(who.id); sfx('click'); }
    else if (s && s.id === 'tavern') go('inside'); else if (s && s.id === 'door') go('outside'); else if (s && s.id === 'stairs') goFloor(1); else if (s && s.id === 'down') goFloor(0);
    else if (s && place !== 'inside' && s.building && state.built[s.building] && hasRoom(s.building)) go('inside', s.building);      // into the shop: the keeper is inside (rooms.js)
    else if (s && place !== 'inside' && s.house && s.house <= (state.houses | 0)) go('inside', 'house:' + s.house);
    else if (s && s.id === 'librarian') { chosen = s; sfx('click'); }
    else if (s && (s.building === 'hall' || s.building === 'creatures') && state.built[s.building]) { chosen = { id: s.building === 'hall' ? 'hall' : 'critters', name: s.name, at: s.at, tab: 'hire' }; sfx('click'); }       // through the door, either way
    else if (s && (s.id === 'keeper' || (SHOPS[s.building] && state.built[s.building]))) { chosen = shopAt(s.building || 'tavern'); sfx('click'); }      // straight to the counter
    else { chosen = s === chosen ? null : s; if (s) { s.with = []; s.thanked = null; s.fresh = false; sfx('click'); } if (s && s.id === 'board' && state.newFaces) setTimeout(() => desk.act('seenboard'), 6000); }      // the news has been read
  }
  drag = null;
});
window.addEventListener('pointercancel', () => { drag = null; });
window.addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M') setMuted(!isMuted()); if (e.key === 'Escape') { if (chosen) chosen = null; else guide.open = false; } });

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; if (upright()) camera.setViewOffset(w, h, 0, -h * LOWER, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); lens.setSize(); hud.resize(w, h);
}
window.addEventListener('resize', resize);
resize();
if (params.get('area') === '2') pan.z = areaCentre(2);
if (params.get('area') === '3') pan.z = areaCentre(3);
if (params.get('area') === '4') pan.z = areaCentre(4);
if (params.has('at')) { const [ax, az] = params.get('at').split(',').map(Number); pan.set(ax - town.centre.x, 0, az - town.centre.z); }       // testing aid: look at this spot
if (params.has('house')) { const hz = town.zones[Number(params.get('house')) - 1]; if (hz) { glide = { x: hz.px + 1.5 - town.centre.x, z: hz.pz + 1.5 - town.centre.z }; follow = null; } }       // testing aid: look at this residents' house
if (params.has('guide')) { guide.open = true; guide.topic = params.get('guide') || null; guide.page = Number(params.get('gpage')) || 0; guide.dx = Number(params.get('gdx')) || 0; }      // testing aid: the Guide open at a page
if (params.has('choose')) chosen = sitesNow().find((s) => s.id === params.get('choose')) || null;       // testing aids
if (params.has('shop')) chosen = shopAt(params.get('shop'), Number(params.get('for'))); if (chosen && params.has('dx')) { chosen.dx = Number(params.get('dx')); chosen.dy = Number(params.get('dy') || 0); }      // testing aid: the card dragged to one side
if (params.has('with') && chosen && chosen.dungeon) chosen.with = params.get('with').split(',').filter(Boolean).map(Number);
if (params.has('see')) { const site = town.sites.find((k) => k.building === params.get('see')); if (site) showSite(site, false); }       // testing aid: look at a building
if (params.has('folk')) { const [k, d] = params.get('folk').split(':'); chosen = { id: k, name: k, at: town.sites[0].at, tab: params.get('tab') || 'hire', dungeon: Number(d) || undefined, send: Number(params.get('send')) || null, pick: params.get('pick') || null, hue: Number(params.get('hue') || 0) }; }       // testing aid: hall, critters or garden:<dungeon>
if (params.has('person')) chosen = person(Number(params.get('person')) || state.heroes[0].id);
if (params.has('goat')) chosen = { id: 'goat', name: 'Goat', goat: Number(params.get('goat')), at: town.sites[0].at };
if (params.has('sheet')) chosen = { id: 'sheet', name: 'Kit', heroId: Number(params.get('sheet')) || state.heroes[0].id, at: town.sites[0].at, ask: params.get('ask') };
if (params.has('where')) chosen = { id: 'where', name: 'Where to?', heroId: Number(params.get('where')) || state.heroes[0].id, at: town.sites[0].at, with: (params.get('with') || '').split(',').filter(Boolean).map(Number) };

// ── dungeon runs, shown inside this window ──
// A run opens in a frame over the town. It can float (drag it by its bar, pull any corner or side),
// fill the window, sit small down the right-hand side, or be minimised to a box of facts with
// a progress bar and no picture at all. A minimised one also has a tab along the foot of the window,
// which nothing can cover; its page is kept, so its report card is still there after the run.
// Closing it never stops the run.
const frames = new Map(), minis = new Map(); let topZ = 10, miniTop = 34;
const runTitle = (rec) => { const n = (rec.mates || []).length; return `${rec.hero.name}${n === 1 ? ` and ${rec.mates[0].name}` : n ? ` and ${n} others` : ''} in ${DUNGEONS[rec.levelId].name}`; };
const headRoom = () => Math.max(44, hud.zoom * 20 + 4);          // clear of the Menu and sound buttons, which grow with the lettering
const barHeight = () => (touch.on ? 44 : 24);
const dockSize = () => { const w = Math.max(250, Math.min(430, Math.round(window.innerWidth * 0.29))); return [w, Math.round(w * 0.6) + barHeight()]; };
function layout() {                                        // docked frames go down the right-hand side; minimised boxes follow under them
  const [dw0, dh0] = dockSize(), docked = [...frames.values()].filter((b) => b.mode === 'dock').length, head = headRoom(), room = window.innerHeight - head - 6;
  // as many as five: they shrink to fit, and go two abreast only when they would get too small to watch
  let cols = 1, rows = Math.max(1, docked), dh = Math.min(dh0, Math.floor(room / rows) - 6);
  if (dh < 125 && docked > 3) { cols = 2; rows = Math.ceil(docked / 2); dh = Math.min(dh0, Math.floor(room / rows) - 6); }
  const dw = Math.min(dw0, Math.round((dh - barHeight()) / 0.6)), keep = (v, lo, hi) => Math.max(lo, Math.min(hi, v)); let n = 0;
  for (const box of frames.values()) {
    box.classList.toggle('min', box.mode === 'min'); box.classList.toggle('max', box.mode === 'max');
    if (box.mode === 'min') continue;
    const f = box.float; f.left = keep(f.left, 60 - f.width, window.innerWidth - 60); f.top = keep(f.top, 0, Math.max(0, window.innerHeight - 30));      // never lost off the edge when the game's own window shrinks
    if (box.mode === 'dock') { Object.assign(box.style, { left: window.innerWidth - (cols - n % cols) * (dw + 6) + 'px', top: head + Math.floor(n / cols) * (dh + 6) + 'px', width: dw + 'px', height: dh + 'px' }); n++; }
    else if (box.mode === 'max') Object.assign(box.style, { left: '0px', top: '0px', width: window.innerWidth + 'px', height: window.innerHeight + 'px' });
    else Object.assign(box.style, { left: box.float.left + 'px', top: box.float.top + 'px', width: box.float.width + 'px', height: box.float.height + 'px' });
    box.side.textContent = box.mode === 'dock' ? '<' : '>'; box.side.title = box.mode === 'dock' ? 'Float again' : 'Small, at the side';
    box.big.textContent = box.mode === 'max' ? '-' : '+'; box.big.title = box.mode === 'max' ? 'Back to a window' : 'Fill the window';
  }
  miniTop = docked ? head + rows * (dh + 6) : head;
  tabs();
}
// the tabs for minimised runs: press one and its window is back as it was
const tabBar = document.getElementById('tabs'); let tabsNow = '';
function tabs() {
  const list = [...minis.keys()].map((id) => { const rec = state.runs.find((r) => r.id === id), box = frames.get(id); return { id, box, home: !rec, text: rec ? runTitle(rec) : box ? `${box.who} is home: report card` : '' }; }).filter((q) => q.text);
  const key = JSON.stringify(list.map((q) => [q.id, q.text])); if (key === tabsNow) return; tabsNow = key;
  tabBar.replaceChildren(...list.map((q) => { const b = document.createElement('button'); b.textContent = q.text; b.title = 'Open this window again'; if (q.home) b.className = 'home'; b.addEventListener('click', () => { sfx('click'); openFrame(q.id); }); return b; }));
}
for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel']) tabBar.addEventListener(type, (e) => e.stopPropagation());
function setMode(box, mode) {
  if (box.mode === 'float') box.float = { left: box.offsetLeft, top: box.offsetTop, width: box.offsetWidth, height: box.offsetHeight };       // remember where it was floating
  box.mode = mode; box.style.zIndex = ++topZ; layout();
}
function openFrame(runId, mode = 'float', visit = 0) {
  minis.delete(runId);
  const had = frames.get(runId); if (had) { setMode(had, mode !== 'float' ? mode : had.mode === 'min' ? had.was : had.mode); return; }
  const rec = visit ? null : state.runs.find((r) => r.id === runId), n = [...frames.values()].filter((b) => b.mode === 'float').length, W = window.innerWidth, H = window.innerHeight;
  const make = (tag, cls, text, title) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (title) e.title = title; return e; };
  const box = make('div', 'runframe'), bar = make('div', 'bar'), name = make('span'), tools = make('span', 'tools'), frame = make('iframe');
  const small = make('button', '', '_', 'Minimise: just the facts'), side = make('button'), big = make('button'), shut = make('button', 'shut', 'x', 'Close (the run carries on)');
  const share = touch.on ? 0.66 : 0.5, bw = Math.max(320, Math.min(touch.on ? 940 : 720, Math.round(W * share))), bh = Math.max(230, Math.min(touch.on ? 740 : 470, Math.round(H * (touch.on ? 0.68 : 0.56))));       // bigger on a tablet, so that its buttons are
  Object.assign(box, { mode, side, big, who: rec ? rec.hero.name : 'Your adventurer', float: { width: bw, height: bh, left: Math.max(4, Math.min(W - bw - 6, Math.round(W * 0.4) + n * 26)), top: Math.max(4, Math.min(H - bh - 6, headRoom() + n * 26)) } });
  if (touch.on && upright()) box.float = { width: W - 24, height: Math.min(bh, Math.round(H * 0.5)), left: 12, top: Math.max(4, H - Math.min(bh, Math.round(H * 0.5)) - 58 - n * 26) };       // a tablet held upright: across the foot of the page
  name.textContent = visit ? `A visit to ${DUNGEONS[visit].name}` : rec ? runTitle(rec) : 'A dungeon run';
  frame.src = new URL((visit ? `./visit.html?dungeon=${visit}` : `./dungeon.html?run=${runId}`) + (params.get('slot') ? `&slot=${params.get('slot')}` : ''), location.href).href;
  if (visit) small.style.display = 'none';
  tools.append(small, side, big, shut); bar.append(name, tools); box.append(bar, frame); document.body.append(box); frames.set(runId, box);
  const idOf = () => [...frames].find(([, v]) => v === box)[0];
  const close = () => { try { if (frame.contentWindow && frame.contentWindow.__bye) frame.contentWindow.__bye(); } catch { /* it has gone already */ } box.remove(); frames.delete(idOf()); layout(); };
  shut.addEventListener('click', close);
  small.addEventListener('click', () => { const was = box.mode; minis.set(idOf(), {}); setMode(box, 'min'); box.was = was; });
  side.addEventListener('click', () => setMode(box, box.mode === 'dock' ? 'float' : 'dock'));
  big.addEventListener('click', () => setMode(box, box.mode === 'max' ? 'float' : 'max'));
  bar.addEventListener('dblclick', (e) => { if (e.target === bar || e.target === name) setMode(box, box.mode === 'max' ? 'float' : 'max'); });
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel']) box.addEventListener(type, (e) => e.stopPropagation());      // none of this is a click on the town
  box.addEventListener('pointerdown', () => { box.style.zIndex = ++topZ; });
  // the bar moves it; the corners and sides change its size. One at the side of the window comes loose when pulled.
  let grab = null;
  const hold = (el, e, how) => { grab = { how, x: e.clientX, y: e.clientY, from: null }; el.setPointerCapture(e.pointerId); document.body.classList.add('pulling'); e.preventDefault(); };
  const move = (e) => {
    if (!grab) return;
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y, how = grab.how, small = [Math.min(300, window.innerWidth), 200];
    if (!grab.from) {
      if (Math.abs(dx) + Math.abs(dy) < 4) return;
      grab.from = { left: box.offsetLeft, top: box.offsetTop, width: box.offsetWidth, height: box.offsetHeight };
      if (box.mode === 'dock') { box.float = { ...grab.from }; box.mode = 'float'; layout(); }
    }
    const s = grab.from, f = { ...s };
    if (how === 'move') { f.left = clamp(s.left + dx, 60 - s.width, window.innerWidth - 60); f.top = clamp(s.top + dy, 0, window.innerHeight - 30); }
    else {
      if (how.includes('e')) f.width = Math.max(small[0], Math.min(window.innerWidth, s.width + dx));
      if (how.includes('s')) f.height = Math.max(small[1], Math.min(window.innerHeight, s.height + dy));
      if (how.includes('w')) { const right = s.left + s.width; f.width = Math.max(small[0], Math.min(right, s.width - dx)); f.left = right - f.width; }
      if (how.includes('n')) { const foot = s.top + s.height; f.height = Math.max(small[1], Math.min(foot, s.height - dy)); f.top = foot - f.height; }
    }
    box.float = f; Object.assign(box.style, { left: f.left + 'px', top: f.top + 'px', width: f.width + 'px', height: f.height + 'px' });
  };
  const drop = () => { grab = null; document.body.classList.remove('pulling'); };
  for (const how of ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se']) { const el = make('div', 'pull ' + how); el.addEventListener('pointerdown', (e) => hold(el, e, how)); box.append(el); }
  bar.addEventListener('pointerdown', (e) => { if (e.target.tagName !== 'BUTTON' && box.mode !== 'max') hold(bar, e, 'move'); });
  box.addEventListener('pointermove', move); for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, drop);
  box.shut = close; box.rename = (text) => { name.textContent = text; };
  box.style.zIndex = ++topZ; layout();
}
window.addEventListener('resize', layout);
// the page inside a frame tells us when it wants closing, or has moved on to a new run
window.__closeFrame = (el) => { const hit = [...frames.values()].find((box) => box.contains(el)); if (hit) hit.shut(); };
window.__frameRun = (el, rec) => {
  const hit = [...frames].find(([, box]) => box.contains(el)); if (!hit) return;
  frames.delete(hit[0]); frames.set(rec.id, hit[1]); hit[1].who = rec.hero.name; hit[1].rename(runTitle(rec));
};
if (desk.setViewer) desk.setViewer(openFrame);
if (params.has('frame')) { const r = state.runs[0]; if (r) { if (params.get('frame') === 'min') { minis.set(r.id, {}); layout(); } else openFrame(r.id, params.get('frame')); } }       // testing aid: float, dock, max or min

// Guards, hired for a dungeon: two sprites standing at its gate (spots from town.setDefences; the rules are in game/defences.js)
const defsNow = () => Object.fromEntries(Object.keys(DUNGEONS).map((id) => { const d = defOf(state, id), p = popOf(state, id, Date.now()); return [id, { gate: d.gate, fort: d.fort, tower: d.tower, traps: d.traps, guards: !!d.guards && p.guarded, warn: p.warn }]; }));
function mindGuards() {
  town.setDefences(defsNow());
  for (const site of town.sites) {
    if (!site.dungeon) continue;
    const have = guardsAt.get(site.dungeon) || [], want = site.guardSpots;
    if (have.length && (!want || have.spots !== want)) { for (const g of have) { scene.remove(g.sprite.group, g.shadow); g.sprite.dispose(); g.shadow.geometry.dispose(); g.shadow.material.dispose(); guardsAll.splice(guardsAll.indexOf(g), 1); } guardsAt.delete(site.dungeon); have.length = 0; }
    if (want && !guardsAt.has(site.dungeon)) {
      const list = want.map(([x, y, z], i) => {
        const sprite = new PixelSprite('folk_captain', { glow: 2.4 }), shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.55 }));
        sprite.group.position.set(x, y + 0.02, z); sprite.group.rotation.set(-0.3, yaw, 0, 'YXZ'); sprite.clock = Math.random() * 2; sprite.face(i ? -1 : 1, true); sprite.setLight(town.spriteLight(x, 0.9, z, [0, 0, 0])); shadow.rotation.x = -Math.PI / 2; shadow.position.set(x, y + 0.04, z); scene.add(sprite.group, shadow);
        const g = { sprite, shadow }; guardsAll.push(g); return g;
      });
      list.spots = want; guardsAt.set(site.dungeon, list);
    }
  }
}
const quiet = () => Object.keys(DUNGEONS).filter((id) => popOf(state, id, Date.now()).settled);      // settled dungeons
const settled = () => { town.setHouses(state.houses | 0); town.setSettled(quiet(), state.decor); town.setBuilt(state.built); town.setCaught(state.caught); mindGuards(); town.setFound(state.found, state.quests.done); for (const f of folk) f.sprite.group.visible = f.shadow.visible = here(f); };
desk.onChange((s) => {
  for (const h of s.heroes) { const was = state.heroes.find((q) => q.id === h.id), a = actors.get(h.id); if (h.treat && h.treat.done && was && was.treat && !was.treat.done && was.treat.at === h.treat.at) { sfx('heal'); if (a && a.shown) sparks.burst(a.sx, 1.4, a.sz, [1.2, 2.4, 0.8], { count: 18, speed: 1.0, up: 1.8, gravity: -0.6, life: 1.1 }); } }      // a treat is over
  state = s; useWords(s.settings); settled(); sync(false); tabs(); });
settled(); sync(true);
if (params.has('lengths')) console.log('error lengths ' + JSON.stringify(Object.fromEntries(Object.entries(town.ways).map(([k, w]) => [k, Math.round(w.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - w[i - 1][0], p[1] - w[i - 1][1]) : 0), 0))]))), Math.round(performance.now()));
window.__guide = guide;
window.__go = (where, key = null) => go(where, key); window.__desk = desk; window.__runBoxes = frames;      // for the videos: into the tavern or a room, and runs sent and framed from a script
window.__sendFramed = async (leader, level, mates = [], mode = 'float') => { const out = await desk.send(leader, level, false, mates); if (out) openFrame(out.rec.id, mode); return out ? out.rec.id : null; };
window.__room = (key) => go(key ? 'inside' : 'outside', key || null);      // for testing: into a room (rooms.js), or with nothing back outside
window.__show = (id, card = true, z = 1.8) => { const site = [...town.sites, ...folk, ...dealers].find((q) => q.id === id); if (site) { showSite(site, card); zoomTo = z; } return !!site; }; window.__herd = herd; window.__town = town; window.__hud = hud; window.__actors = actors; window.__project = project; window.__showAll = (mode) => { for (const r of state.runs) openFrame(r.id, mode); };       // testing aids

let last = performance.now(), t = 0, smoke = 0;
let turn = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // with a dungeon open in a frame on top, the town only needs drawing now and then: the run is what is being watched
  const open = [...frames.values()].some((b) => b.mode !== 'min');
  if (open && turn++ % 4) return;
  if (!open) governor.frame((now - last) / 1000);
  const dt = Math.max(0, Math.min(open ? 0.2 : 0.05, (now - last) / 1000)); last = now;      // never backwards: the first frame after a long load can carry a time from before it
  t += dt;
  moveActors(dt); moveGoats(dt); glowPlots(t, dt); for (const f of [...folk, ...dealers]) f.sprite.update(dt); for (const g of guardsAll) g.sprite.update(dt);
  smoke -= dt;
  if (Math.random() < dt * 1.6 && place !== 'inside') { const s = town.sites.filter((q) => q.secret && !foundIt(q.secret)); if (s.length) { const q = s[Math.floor(Math.random() * s.length)]; sparks.burst(q.at.x + (Math.random() - 0.5) * 5, 3.4, q.at.z + (Math.random() - 0.5) * 5, [2.2, 2.0, 1.0], { count: 3, speed: 0.4, up: 0.8, gravity: -0.3, life: 1.6, spread: 0.6 }); } }      // now and then something glints behind the trees
  if (smoke <= 0 && area === 2) { const k = town.hills.chimney; sparks.burst(k.x, k.y, k.z, [0.6, 0.42, 0.34], { count: 1, speed: 0.25, up: 1.0, gravity: -0.35, life: 3.2, spread: 0.2, size: 3 }); }
  if (smoke <= 0) { smoke = 0.22; sparks.burst(town.chimney.x, town.chimney.y, town.chimney.z, [0.42, 0.4, 0.5], { count: 1, speed: 0.25, up: 1.0, gravity: -0.35, life: 3.2, spread: 0.2, size: 3 }); }
  sparks.update(dt);
  placeCamera(t);
  town.update(t, dt, renderer.domElement.height, FOV); inside.update(t, dt); if (roomKey) roomOf(roomKey).update(t, dt);
  fade = Math.max(0, fade - dt * 2.5);
  lens.render(scene, camera, (place === 'inside' ? 0.5 : 0.52) - (upright() ? LOWER : 0), place === 'inside' ? 0.24 : 0.15 + Math.max(0, 1 - zoom) * 0.75);
  town.setGold(state.gold); if ((window.__frames || 0) % 600 === 0) { town.setSettled(quiet(), state.decor); mindGuards(); }      // monsters creep back in over time
  hud.drawTown(dt, { state, now: Date.now(), chosen, hover, muted: isMuted(), pot: state.gold, guide });
  window.__frames = (window.__frames || 0) + 1; if (window.__frames === 2) ready();
}
requestAnimationFrame(frame);
