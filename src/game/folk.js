// Dungeon folk: the Dungeon Hiring Hall and the Creature Shop, and what the people and animals do in a settled dungeon.
//
// Three kinds of people can be hired (dwellers, painters, designers) and sent to any settled dungeon. They are paid a wage
// a day out of the pot while they are working. When the monsters come back and the dungeon is overrun, they wait in town:
// no work, no wage, and the garden stands still, until it is settled again, when they go back by themselves.
//
//   Dwellers   live in houses in the dungeon and grow flowers and herbs, which are cut and sold every day.
//   Designers  raise the dungeon's beauty. More beauty opens more kinds of flower and attracts more wild animals.
//   Painters   paint the walls, floor and trim in the colours the player picks, a little more each day.
//
// The garden cycle (stepGarden): flowers grow, and the growth is helped by droppings and by bees and butterflies (both help
// less and less as there are more, so there is a limit). Animals eat flowers (this has no limit, so a crowd of animals
// eats the garden bare). The dwellers cut a share of the flowers each day and sell them. So a few animals raise the harvest
// and many lower it: there is a best number, and the player balances designers (more animals), dwellers (more room for
// flowers) and the creatures bought at the Creature Shop.
//
// Everything is worked out in steps of one hour from a stored state, like the guards' wages (game/defences.js), so
// the same numbers come out whether the game was open or closed. Time away counts at most AWAY_CAP (state.js), as for runs.
//
// Stored in game.folk (see Game): { nextId, day, offers, hired, critters, pets, gardens, paint }.
import { DUNGEONS } from '../levels.js';
import { DEAR, decorOf } from './decor.js';
import { popOf } from './state.js';

export const HOUR = 3600e3, DAY = 24 * HOUR;
const round50 = (n) => Math.round(n / 50) * 50;

// ── the people ──
// price: for the first one; each one already hired makes the next cost 12% more of the base price (the hall fills up with folk).
// wage: gold a day from the pot, only while the dungeon they are in is settled. cap: the most of that kind in one dungeon.
export const KINDS = {
  dweller:  { name: 'Dweller', plural: 'Dwellers', price: 6000, wage: 150, cap: 6, job: 'Grows flowers and herbs in the dungeon, and sells them.' },
  painter:  { name: 'Painter', plural: 'Painters', price: 8000, wage: 200, cap: 3, job: 'Paints walls, floor and trim in the colours you pick.' },
  designer: { name: 'Designer', plural: 'Designers', price: 12000, wage: 300, cap: 4, job: 'Makes a dungeon more beautiful: new flowers, wild animals.' },
};
export const KIND_ORDER = ['dweller', 'painter', 'designer'];
export const HALL_SEATS = 20;                  // the most people on the books at once
export const OFFERS_EACH = 2;                  // for hire each day, of each kind
export const hirePrice = (kind, hired) => round50(KINDS[kind].price * (1 + 0.12 * hired));

const FIRST = ['Poppy', 'Barnaby', 'Tansy', 'Hob', 'Willa', 'Orrin', 'Marigold', 'Fennel', 'Pip', 'Juniper', 'Dorrit', 'Bram', 'Clover', 'Edda', 'Garrick', 'Hazel', 'Ivo', 'Jessamy', 'Kit', 'Lark', 'Mabel', 'Nell', 'Osric', 'Petra', 'Quill', 'Rosalind', 'Sorrel', 'Tobias', 'Una', 'Vesper', 'Wilf', 'Yarrow', 'Zinnia', 'Alder', 'Bryony', 'Cass', 'Dill', 'Elm', 'Flora', 'Gus', 'Hettie', 'Isolde', 'Jory', 'Kestrel', 'Lupin', 'Moss', 'Nettle', 'Olive', 'Perrin', 'Rue', 'Sage', 'Thea', 'Ulric', 'Violet', 'Wren', 'Aubrey', 'Basil', 'Cora', 'Dunstan'];
const LAST = ['Thistle', 'Brambles', 'Mossbank', 'Underhill', 'Copperpot', 'Larkspur', 'Fernley', 'Hollowell', 'Pennywort', 'Rushworth', 'Stonecrop', 'Tumble', 'Wickham', 'Ashgrove', 'Burrow', 'Dunmore', 'Everly', 'Fairweather', 'Goodbody', 'Hartley', 'Ironside', 'Kettle', 'Lumley', 'Marrow', 'Nutley', 'Oakes', 'Pickle', 'Quince', 'Rook', 'Sedge'];
export const HATS = { dweller: [1, 4, 2, 0, 6], painter: [3, 2, 0, 5], designer: [3, 5, 6, 0, 2] };       // looks in src/folkart.js: 0 none, 1 straw, 2 cap, 3 beret, 4 kerchief, 5 pointed, 6 flower crown
export const LOOK_SIZES = { s: 6, h: 10, hs: 5, sh: 12, pa: 8, ac: 10, b: 3 };       // how many skin tones, hair colours, hair styles, shirts, trousers, accents, builds there are
const rngOf = (seed) => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// A person for hire: always the same for the same seed. They are told apart by name and by their look.
export function makePerson(kind, seed, id) {
  const r = rngOf(seed * 7919 + kind.length * 104729), pick = (n) => Math.floor(r() * n), hats = HATS[kind];
  const look = { s: pick(LOOK_SIZES.s), h: pick(LOOK_SIZES.h), hs: pick(LOOK_SIZES.hs), hat: hats[pick(hats.length)], sh: pick(LOOK_SIZES.sh), pa: pick(LOOK_SIZES.pa), ac: pick(LOOK_SIZES.ac), b: pick(LOOK_SIZES.b) };
  return { id, kind, name: `${FIRST[pick(FIRST.length)]} ${LAST[pick(LAST.length)]}`, look, at: null };
}
export const firstName = (p) => p.name.split(' ')[0];

// ── the garden ──
// Flowers and herbs, in the order they open. at: the beauty it needs. price: gold for one cut, in the first dungeon (more in the dearer ones, see DEAR).
export const FLOWERS = [
  { id: 'mint', name: 'Mint', at: 0, price: 80, herb: true },
  { id: 'sage', name: 'Sage', at: 10, price: 120, herb: true },
  { id: 'lavender', name: 'Lavender', at: 20, price: 160, herb: true },
  { id: 'foxgloves', name: 'Foxgloves', at: 30, price: 220 },
  { id: 'bluebells', name: 'Bluebells', at: 40, price: 280 },
  { id: 'glowlilies', name: 'Glow lilies', at: 52, price: 360 },
  { id: 'caveroses', name: 'Cave roses', at: 64, price: 480 },
  { id: 'orchids', name: 'Orchids', at: 76, price: 640 },
  { id: 'poppies', name: 'Golden poppies', at: 88, price: 880 },
];
// Animals. eat: flowers eaten a day by one. dung: droppings a day. help: pollinating a day. wild: comes by itself once the beauty
// reaches `at`, about `base` of them. price: at the Creature Shop (none: not sold). pet: has a name.
export const SPECIES = {
  ladybug:   { name: 'Ladybug', plural: 'ladybugs', eat: 0.1, dung: 0.05, help: 0.1, price: 300, size: 0.8 },
  butterfly: { name: 'Butterfly', plural: 'butterflies', eat: 0.15, dung: 0.05, help: 0.6, price: 400, wild: { at: 14, base: 3 }, size: 1 },
  moth:      { name: 'Moth', plural: 'moths', eat: 0.15, dung: 0.05, help: 0.4, price: 400, size: 1 },
  bee:       { name: 'Bee', plural: 'bees', eat: 0.1, dung: 0.05, help: 0.9, price: 600, size: 0.8 },
  firefly:   { name: 'Firefly', plural: 'fireflies', eat: 0.1, dung: 0.05, help: 0.1, price: 800, size: 0.8 },
  snail:     { name: 'Snail', plural: 'snails', eat: 0.6, dung: 0.3, help: 0, wild: { at: 6, base: 2 }, size: 1 },
  frog:      { name: 'Frog', plural: 'frogs', eat: 0.3, dung: 0.5, help: 0, wild: { at: 24, base: 1.5 }, size: 1 },
  bird:      { name: 'Bird', plural: 'birds', eat: 0.5, dung: 0.4, help: 0.1, wild: { at: 34, base: 2 }, size: 1 },
  rabbit:    { name: 'Rabbit', plural: 'rabbits', eat: 1.5, dung: 1.0, help: 0, price: 1500, wild: { at: 44, base: 1.5 }, size: 1 },
  hedgehog:  { name: 'Hedgehog', plural: 'hedgehogs', eat: 0.6, dung: 0.8, help: 0, price: 2000, wild: { at: 56, base: 1.2 }, size: 1 },
  duck:      { name: 'Duck', plural: 'ducks', eat: 1.0, dung: 1.2, help: 0, price: 3000, size: 1 },
  tortoise:  { name: 'Tortoise', plural: 'tortoises', eat: 1.0, dung: 1.0, help: 0, price: 4000, size: 1 },
  cat:       { name: 'Cat', plural: 'cats', eat: 0.1, dung: 0.3, help: 0, price: 6000, pet: true, size: 1 },
  dog:       { name: 'Dog', plural: 'dogs', eat: 0.2, dung: 0.6, help: 0, price: 8000, pet: true, size: 1 },
  goat:      { name: 'Goat', plural: 'goats', eat: 4, dung: 2, help: 0, price: 12000, pet: true, size: 1 },
  deer:      { name: 'Deer', plural: 'deer', eat: 4, dung: 3, help: 0, price: 20000, wild: { at: 70, base: 1 }, size: 1 },
};
export const SHELF = Object.keys(SPECIES).filter((k) => SPECIES[k].price).sort((a, b) => SPECIES[a].price - SPECIES[b].price);     // what the shop sells, cheapest first
export const MOST_EACH = 8, MOST_ALL = 40;      // bought: the most of one kind in a dungeon, and the most in all
export const PET_NAMES = { cat: ['Biscuit', 'Soot', 'Mittens', 'Pepper', 'Ginger', 'Whisker', 'Tigger', 'Mothball', 'Sooty', 'Clementine'], dog: ['Rufus', 'Bonnie', 'Digger', 'Patch', 'Scout', 'Waffles', 'Bruno', 'Sausage', 'Nipper', 'Daisy'], goat: ['Gruff', 'Pudding', 'Nanny', 'Thistle', 'Clover', 'Bartholomew', 'Dumpling', 'Marmite', 'Hector', 'Juniper'] };

export const CAP_B = 100;
export const unlockedFlowers = (B) => FLOWERS.filter((f) => B >= f.at);
export const averagePrice = (B) => { const u = unlockedFlowers(B); return u.reduce((a, f) => a + f.price, 0) / u.length; };
export const beautyCap = (S, decor) => Math.min(CAP_B, 20 * S + 2 * decor);
export const roomFor = (D) => 12 + 40 * D;                      // flowers the beds hold: a few wild ones, and 40 for each dweller
const MODEL = { grow: 0.3, seed: 0.3, cut: 0.15, perDweller: 8, beautyPerDay: 6, wildRelax: 0.3, rate: 24, paintPerDay: 0.25 };

// ── state ──
export function freshFolk() { return { nextId: 1, day: -1, offers: [], hired: [], critters: {}, pets: {}, gardens: {}, paint: {} }; }
// Make whatever was saved (nothing, in an older save) complete.
export function fitFolk(f) {
  const o = { ...freshFolk(), ...(f || {}) };
  for (const k of ['offers', 'hired']) if (!Array.isArray(o[k])) o[k] = [];
  for (const k of ['critters', 'pets', 'gardens', 'paint']) if (!o[k] || typeof o[k] !== 'object') o[k] = {};
  return o;
}
export const hiredIn = (f, id, kind) => (f.hired || []).filter((p) => String(p.at) === String(id) && (!kind || p.kind === kind));
// How many of each kind are on the books and what they cost: hires, wages a day, the number at work in a dungeon, and so on.
export const wageOfAll = (f, id) => (f.hired || []).filter((p) => String(p.at) === String(id)).reduce((a, p) => a + KINDS[p.kind].wage, 0);
export const boughtOf = (f, id) => (f.critters || {})[id] || {};
export const boughtCount = (f, id) => Object.values(boughtOf(f, id)).reduce((a, n) => a + n, 0);
// Hire offers: refreshed every day, two of each kind, the same for everyone that day, minus those already taken.
export function refreshOffers(f, now) {
  const day = Math.floor(now / DAY); if (f.day === day) return false;
  f.day = day; f.offers = [];
  for (const kind of KIND_ORDER) for (let k = 0; k < OFFERS_EACH; k++) f.offers.push(makePerson(kind, day * 31 + k * 7 + KIND_ORDER.indexOf(kind) * 1009 + f.nextId, f.nextId++));
  return true;
}

// Plain counts for a dungeon at a stored garden state.
export function creaturesOf(f, id, g) {
  const out = {};
  for (const [k, n] of Object.entries((g && g.wild) || {})) if (n > 0.05) out[k] = { wild: n, bought: 0 };
  for (const [k, n] of Object.entries(boughtOf(f, id))) if (n > 0) (out[k] ||= { wild: 0, bought: 0 }).bought = n;
  return out;
}
const sumBy = (c, key) => Object.entries(c).reduce((a, [k, v]) => a + SPECIES[k][key] * (v.wild + v.bought), 0);
// One day's figures for a garden state: rates per day.
export function rates(f, id, g, D, working = true) {
  const K = roomFor(D), c = creaturesOf(f, id, g), m = sumBy(c, 'dung'), pol = sumBy(c, 'help'), want = sumBy(c, 'eat');
  const fert = 1 + 2.5 * m / (m + 0.05 * K), polf = 1 + 0.5 * pol / (pol + 0.05 * K), F = g.F;
  const eaten = Math.min(0.5 * F, F * want / 100), cut = working && D > 0 ? Math.min(MODEL.cut * F, MODEL.perDweller * D) : 0;
  const growth = MODEL.grow * fert * polf * F * (1 - F / K) + MODEL.seed;
  return { K, fert, polf, eaten, cut, growth, gold: cut * averagePrice(g.B) * DEAR(id), animals: Object.values(c).reduce((a, v) => a + v.wild + v.bought, 0) };
}
export const freshGarden = (now) => ({ at: now, F: 6, B: 0, wild: {}, earned: 0, owe: 0, coin: 0 });

// One hour of a garden. Pure on g (and the pot, which it returns the change of).
export function stepGarden(f, id, g, D, S, P, decor, working) {
  const dt = 1 / MODEL.rate, K = roomFor(D);
  g.B = Math.min(beautyCap(S, decor), g.B + (working ? MODEL.beautyPerDay * S * dt : 0));     // designers: step by step up to what their number allows
  if (g.B > beautyCap(S, decor)) g.B = beautyCap(S, decor);
  const food = Math.min(1, g.F / (0.35 * K));
  for (const [k, sp] of Object.entries(SPECIES)) {
    if (!sp.wild) continue;
    const goal = g.B >= sp.wild.at ? sp.wild.base * (1 + (g.B - sp.wild.at) / 30) * food : 0, now = g.wild[k] || 0;
    g.wild[k] = now + (goal - now) * (1 - Math.exp(-MODEL.wildRelax * dt));
  }
  const r = rates(f, id, g, D, working);
  g.F = Math.max(0, Math.min(K, g.F + (r.growth - r.eaten - r.cut) * dt));
  const made = r.gold * dt; g.earned += made; return made;
}

// ── what a dungeon has and does, for the card and the visit ──
export function viewOf(game, id, now) {
  const f = game.folk || freshFolk(), g = (f.gardens || {})[id], p = popOf(game, id, now), settled = !!p.settled;
  const D = hiredIn(f, id, 'dweller').length, S = hiredIn(f, id, 'designer').length, P = hiredIn(f, id, 'painter').length, decor = Math.min(7, Number(((game.decor || {})[id]) || 0));
  const stored = g || freshGarden(now), working = settled && ((stored.owe || 0) < wageOfAll(f, id) || wageOfAll(f, id) === 0);
  const r = rates(f, id, stored, D, working), kinds = unlockedFlowers(stored.B);
  return { settled, D, S, P, decor, g: stored, started: !!g, B: stored.B, beautyCap: beautyCap(S, decor), kinds, K: r.K, flowers: stored.F, creatures: creaturesOf(f, id, stored), animals: r.animals, harvest: r.cut, gold: r.gold, wages: settled ? wageOfAll(f, id) : 0, net: r.gold - (settled ? wageOfAll(f, id) : 0), working, rates: r, people: (f.hired || []).filter((q) => String(q.at) === String(id)), bought: boughtOf(f, id), pets: (f.pets || {})[id] || [] };
}

// ── time passing: called from Game.advance ──
export function advanceFolk(game, now) {
  const f = (game.folk = fitFolk(game.folk)); refreshOffers(f, now);
  for (const id of Object.keys(DUNGEONS)) {
    const mine = hiredIn(f, id), bought = boughtCount(f, id), settled = !!popOf(game, id, now).settled;
    let g = f.gardens[id];
    if (!g) { if (!settled || (!mine.length && !bought)) continue; g = f.gardens[id] = freshGarden(now); }
    if (!settled) { g.at = now; continue; }                   // overrun: everything waits where it is
    const D = mine.filter((p) => p.kind === 'dweller').length, S = mine.filter((p) => p.kind === 'designer').length, P = mine.filter((p) => p.kind === 'painter').length, decor = Math.min(7, Number(((game.decor || {})[id]) || 0)), wage = wageOfAll(f, id);
    let steps = 0;
    for (; g.at + HOUR <= now && steps < 500; steps++) {
      g.at += HOUR;
      const working = wage === 0 || (g.owe || 0) < wage;     // behind with more than a day's wages: they stop until it is paid
      const made = stepGarden(f, id, g, D, S, P, decor, working);
      // wages first, then the sale: both go through the pot, and what the pot cannot pay is owed
      const owed = (g.owe || 0) + (working ? wage / MODEL.rate : 0); const pay = Math.min(owed, Math.max(0, game.gold)); game.gold -= pay; g.owe = owed - pay;
      g.coin = (g.coin || 0) + made; const whole = Math.floor(g.coin); if (whole > 0) { game.gold += whole; g.coin -= whole; }
      if (P > 0 && working) paintStep(f, id, P / MODEL.rate);
    }
    if (g.at + HOUR <= now) g.at = now;                         // far too long ago: do not catch up
  }
  return f;
}

// ── paint ──
export const PARTS = { wall: 'Walls', floor: 'Floor', trim: 'Trim' };
export const PART_ORDER = ['wall', 'floor', 'trim'];
export const PALETTE = [
  ['Red', '#d8343a'], ['Orange', '#ec7a22'], ['Yellow', '#f0c82a'], ['Green', '#4aa84a'], ['Teal', '#22a89a'], ['Blue', '#3a74d8'],
  ['Violet', '#8a4ad0'], ['Pink', '#ec5a9c'], ['White', '#f4f0e8'], ['Cream', '#e8d8b0'], ['Grey', '#8a8a94'], ['Brown', '#8a5a34'],
];
export const hexOk = (h) => typeof h === 'string' && /^#[0-9a-fA-F]{6}$/.test(h);
export const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
export const mixHex = (a, b, k) => { const x = rgbOf(a), y = rgbOf(b); return toHex(x.map((v, i) => v + (y[i] - v) * k)); };
export const nameOfColour = (h) => { const hit = PALETTE.find(([, c]) => c.toLowerCase() === String(h).toLowerCase()); return hit ? hit[0] : 'Custom'; };
// What colour a part has now: the old colour slowly turning into the new one as the painters work. null: not painted.
export function paintNow(f, id, part) {
  const e = ((f.paint || {})[id] || {})[part]; if (!e) return null;
  const from = e.from, to = e.to, p = Math.max(0, Math.min(1, e.p));
  if (!to) return p >= 1 || !from ? null : { hex: from, k: 1 - p };           // painting back to the original: the old colour fades
  if (!from) return { hex: to, k: p };                                        // the new colour coming over the bare stone
  return { hex: mixHex(from, to, p), k: 1 };
}
// How much to multiply the stone's colour by, for each part: [r, g, b], or null for the plain stone. See buildWorld in src/world.js.
export function paintMult(f, id) {
  const out = {};
  for (const part of PART_ORDER) {
    const n = paintNow(f, id, part);
    if (!n) { out[part] = null; continue; }
    const hex = n.hex, k = n.k, c = rgbOf(hex), lum = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    const m = c.map((v) => Math.max(0.06, v * 3.6 - 0.15 + lum * 0));          // strong: a colour must show on dark stone too; paler paint lifts the stone, darker paint darkens it
    out[part] = m.map((v) => 1 + (v - 1) * k);
  }
  return out;
}
export const painting = (f, id) => PART_ORDER.some((part) => { const e = ((f.paint || {})[id] || {})[part]; return e && e.p < 1; });
function paintStep(f, id, days) {
  const mine = (f.paint[id] ||= {});
  let left = MODEL.paintPerDay * days;                               // the painters finish one part before they start the next
  for (const part of PART_ORDER) { const e = mine[part]; if (!e || e.p >= 1) continue; const d = Math.min(left, 1 - e.p); e.p += d; left -= d; if (left <= 0) break; }
}
// Order a part to be painted a colour (hex), or back to the stone ('none'). The old colour is remembered while the new one spreads.
export function orderPaint(f, id, part, hex) {
  if (!PARTS[part] || (hex !== 'none' && !hexOk(hex))) return false;
  const mine = (f.paint[id] ||= {}), now = paintNow(f, id, part), from = now && now.k >= 0.5 ? now.hex : null;
  const to = hex === 'none' ? null : hex.toLowerCase();
  if (!to && !from) { delete mine[part]; return true; }
  mine[part] = { from, to, p: 0 }; return true;
}

// ── buying and moving ──
export function canHire(game, offerId) {
  const f = game.folk, o = f.offers.find((q) => q.id === offerId); if (!o) return { ok: false, why: 'That person has gone.' };
  if (!game.built || !game.built.hall) return { ok: false, why: 'Build the Dungeon Hiring Hall first.' };
  if (f.hired.length >= HALL_SEATS) return { ok: false, why: `The hall keeps ${HALL_SEATS} people on its books at most.` };
  const cost = hirePrice(o.kind, f.hired.length);
  if (game.gold < cost) return { ok: false, why: `${firstName(o)} wants ${cost} gold.` };
  return { ok: true, cost, why: '' };
}
export function hireFolk(game, offerId) {
  const f = game.folk, c = canHire(game, offerId); if (!c.ok) return false;
  const o = f.offers.find((q) => q.id === offerId); game.gold -= c.cost; f.offers = f.offers.filter((q) => q !== o);
  f.hired.push({ ...o, at: null, price: c.cost }); return true;
}
export function letGoFolk(game, personId) {
  const f = game.folk, p = f.hired.find((q) => q.id === personId); if (!p) return false;
  f.hired = f.hired.filter((q) => q !== p); return true;
}
// Send somebody to a settled dungeon (id) or back to town (0). A dungeon takes only so many of each kind.
export function sendFolk(game, personId, id, now) {
  const f = game.folk, p = f.hired.find((q) => q.id === personId); if (!p) return false;
  if (!id) { p.at = null; return true; }
  if (!DUNGEONS[id] || !popOf(game, id, now).settled || String(p.at) === String(id)) return false;
  if (hiredIn(f, id, p.kind).length >= KINDS[p.kind].cap) return false;
  p.at = Number(id); if (!f.gardens[id]) f.gardens[id] = freshGarden(now); return true;
}
export function buyCritter(game, kind, id, now) {
  const f = game.folk, sp = SPECIES[kind]; if (!sp || !sp.price || !game.built || !game.built.creatures || !DUNGEONS[id] || !popOf(game, id, now).settled) return false;
  const have = boughtOf(f, id); if ((have[kind] || 0) >= MOST_EACH || boughtCount(f, id) >= MOST_ALL || game.gold < sp.price) return false;
  game.gold -= sp.price; (f.critters[id] ||= {})[kind] = (have[kind] || 0) + 1;
  if (sp.pet) { const list = (f.pets[id] ||= []), names = PET_NAMES[kind], used = list.map((q) => q.name); list.push({ kind, name: names.find((n) => !used.includes(n)) || names[list.length % names.length] }); }
  if (!f.gardens[id]) f.gardens[id] = freshGarden(now); return true;
}
// Let one go: no gold back.
export function releaseCritter(game, kind, id) {
  const f = game.folk, have = boughtOf(f, id); if (!have[kind]) return false;
  have[kind]--; if (!have[kind]) delete have[kind];
  if (SPECIES[kind].pet) { const list = f.pets[id] || [], i = list.map((q) => q.kind).lastIndexOf(kind); if (i >= 0) list.splice(i, 1); }
  return true;
}

// A made-up game for pictures and tests (visit.html?demo=1&dungeon=3&dw=3&de=3&pa=1&decor=7&bought=rabbit:2,cat:1&paint=wall:%23d8343a): a settled dungeon with this many
// dwellers (dw), designers (de) and painters (pa), the garden left to settle for a month, creatures bought, and paint already on.
export function demoGame(id, q) {
  const now = Date.now(), f = freshFolk(), num = (k, d = 0) => (q.has(k) ? Number(q.get(k)) : d), decor = num('decor', 0);
  const game = { now, folk: f, pop: { [id]: { n: 0, at: now, settled: true, once: true } }, defs: {}, decor: { [id]: decor }, built: { hall: true, creatures: true }, gold: num('gold', 1e6) };
  for (const [kind, key] of [['dweller', 'dw'], ['designer', 'de'], ['painter', 'pa']]) for (let i = 0; i < num(key); i++) f.hired.push({ ...makePerson(kind, num('seed', 1) * 50 + i * 17 + KIND_ORDER.indexOf(kind), f.nextId++), at: Number(id) });
  for (const part of String(q.get('bought') || '').split(',').filter(Boolean)) { const [k, n] = part.split(':'); for (let i = 0; i < Number(n || 1); i++) buyCritter(game, k, Number(id), now); }
  const g = (f.gardens[id] = freshGarden(now)); g.B = num('beauty', 0);
  const D = hiredIn(f, id, 'dweller').length, S = Math.max(hiredIn(f, id, 'designer').length, Math.ceil((g.B - 2 * decor) / 20));
  for (let h = 0; h < 24 * 40; h++) stepGarden(f, id, g, D, S, 0, decor, true);
  g.B = Math.max(g.B, num('beauty', 0)); g.at = now;
  for (const part of String(q.get('paint') || '').split(',').filter(Boolean)) { const [k, hex] = part.split(/:(.*)/); if (PARTS[k] && hexOk(hex)) (f.paint[id] ||= {})[k] = { from: null, to: hex.toLowerCase(), p: 1 }; }
  return game;
}