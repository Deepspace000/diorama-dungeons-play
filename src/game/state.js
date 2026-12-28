// The whole game outside a single run: who you have hired, what you own, and who is out where.
// No drawing and no windows here, so it can be tested on its own.
//
// A run is never "played" by the window that shows it. It is fully decided by its level, the
// adventurer, a seed and any nudges, so anyone can work out where it has got to from the time
// it started. That is what lets a run carry on with its window closed, or with the game closed.
// What adventurers do between runs (rest, drink, head back out) is worked out from the clock in
// the same way, so a whole evening of it can be caught up in one go.
import { DungeonRun, TICK, heroStats, heroPower, xpForLevel } from '../sim/run.js';
import { DUNGEONS, getLevel } from '../levels.js';
import { VOICES } from '../sim/barks.js';
import { decorOf, decorTotal } from './decor.js';
import { useWords } from './script.js';
import { GOAT, GRAZE, freshGoats, allGoats, goatOf, goatGoes } from './goats.js';
import { PETS, PET_TAGS, PET_LIMIT, PET_XP, PET_REST, petWell, nameFor, companionsOf, hasRoom } from './pets.js';
import { BELT, WEAPONS, PACKS, KIT, POTION, draughtOf, roman, STYLES, CAST, NAMES, KIN, DRUNK, KNOW_AT, SKILLS, WORN, TONICS, kitCap, kitOf, gearOf, ITEM_LEVELS, levelled, lvOf, levelCost, armAt, armOf, wornAt, wornOf, doesArm, doesWorn, DRAUGHT, draughtLv, OLD_PACKS, GOD_HAND } from '../sim/gear.js';
import { MOBS, HARD } from '../sim/run.js';
import { QUESTS, QUESTS_AT_ONCE, ASK_AGAIN, PLACES_HIDDEN, askOf, payOf, questsFor, GIVERS } from './quests.js';
import { DEF, defOf, span, overrunIn, priceOf, wageOf, TRAP, WARN_HOURS } from './defences.js';
import { tickVillagers } from './villagers.js';
import { fitFolk, advanceFolk, hireFolk, letGoFolk, sendFolk, buyCritter, releaseCritter, orderPaint, hiredIn } from './folk.js';
import { HOUSE_COUNT, HOUSE_SCORE, nextHouse, residentsOf, populationOf } from './houses.js';
import { BUILDINGS, ACTIVITIES, BREW, SHOPS, TEAS, UPGRADES, HUNT, catchWorth, findsWorth, describe, levelOf, upgradeOf, lacking, some, spend } from './buildings.js';
import { ARTEFACTS, artPay, collectorOf, wantedBy, setWorth, isArt } from './artefacts.js';
import { noteRun, priceFor } from './value.js';
import { antics, note, pastime } from './antics.js';

export const HIRE_COST = 240;              // a typical price; each poster names its own
export const LOOKS = CAST.length - 1;      // how many different-looking adventurers there are sprites for
export const BEDS = 3;                       // a small tavern sleeps three; the loft takes it to five
// Tiredness. Time down a dungeon wears an adventurer out: TIRED.hours of it fills the bar (hero.tired, 0 to 100). Once it is full
// they are weary and will not go out again until they have slept it all off, which takes as many hours in bed as they need
// (sleepNeed: their own figure, hero.sleep, a little less for each level past TIRED.from). Before that, any time in bed brings
// it down at the same rate. Sleep is real time: it counts in full while the game is closed.
export const TIRED = { hours: 4, sleep: [7, 7.5, 8, 8.5, 9], perLevel: 0.25, from: 4, least: 5 };
export const sleepNeed = (hero) => Math.max(TIRED.least, (hero.sleep || 8) - TIRED.perLevel * Math.max(0, (hero.level || 1) - TIRED.from));
export const sleepLeft = (hero) => (hero.tired || 0) / 100 * sleepNeed(hero);      // hours in bed until they are fresh
// Beds beyond the tavern's first three are bought one at a time. The first of them builds the upstairs.
export const BED_COSTS = [1000, 1500];
// Building takes time: BUILD.seconds of it with the game open (the counter runs on the plot), and BUILD.away times as long with it
// closed: five minutes, or an hour. What is going up is in game.works: { smith: { left, total } }, left in seconds of open game.
export const BUILD = { seconds: 300, away: 12 };
export const NEWCOMER_KIT = [{ atk: 0, hp: 0, def: 0 }, { atk: 1, hp: 1, def: 0 }, { atk: 1, hp: 1, def: 1 }, { atk: 2, hp: 2, def: 1 }, { atk: 2, hp: 2, def: 2 }];      // steps of sharpening, jerkin and buckler a level-1 newcomer arrives with, by how good the town is
export const MAX_HEROES = 5;                 // as many adventurers as there can be, for now
export const AWAY_CAP = 4 * 3600;            // runs make at most this many seconds of progress while the game is closed
// Monsters in each dungeon: each kill lowers the number, and at none the dungeon is settled and nobody is sent.
// They creep back, filling it again in CREEP.perLevel hours for each of its levels (the near ones fill fastest);
// once a quarter of them are back it is overrun and open again.
export const CREEP = { perLevel: 8, overrun: 0.25 };
export const creepHours = (id) => CREEP.perLevel * ((DUNGEONS[id] || {}).level || 1);
export function popOf(game, id, now) {
  const max = (DUNGEONS[id] || {}).pop || 100, p = (game.pop || {})[id], hours = creepHours(id), tower = defOf(game, id).tower;
  if (!p) return { n: max, left: max, max, settled: false, once: false, hours, tower, eta: Infinity, warn: false, guarded: false };
  const r = span(game, id, p, now, max, hours), n = r.n, settled = !!p.settled && n < max * CREEP.overrun, overrunAt = Math.ceil(max * CREEP.overrun);      // defences.js: gate, fortifications, traps and guards change the pace
  const eta = settled ? overrunIn(game, id, n, max, hours, overrunAt) : Infinity;
  return { n, left: Math.floor(n), max, settled, back: settled ? Math.floor(n) : 0, overrunAt, hours, once: !!p.once, tower, eta, warn: tower && settled && eta <= WARN_HOURS, guarded: r.guarded };
}
// An eradication pellet: how many monsters it takes off a dungeon, and what it costs. About one good trip's worth of kills.
const goldOf = {};
export function pelletOf(id) {
  const L = DUNGEONS[id]; if (!L) return null;
  if (!(id in goldOf)) { const mobs = getLevel(id).floors.flatMap((f) => f.mobs).map((m) => MOBS[m.kind]).filter((m) => m && m.rank !== 'boss'); goldOf[id] = mobs.reduce((a, m) => a + m.gold, 0) / Math.max(1, mobs.length); }
  const amount = Math.max(1, Math.round((L.pop || 100) * HUNT.share));
  return { amount, cost: Math.max(10, Math.round(amount * goldOf[id] * HUNT.pay)) };
}
export const AWAY_PAY = 0.2;                 // and a run that ends while it is closed brings home only this share of its gold
const PATCH_UP = 90;                         // seconds of bandaging after being carried home
const FAME = { S: 5, A: 4, B: 3, C: 2, D: 1 };
const REST_BETWEEN_REPEATS = 8;              // seconds at the tavern before going out again on a standing order
const VOICE_NAMES = Object.keys(VOICES), STYLE_NAMES = Object.keys(STYLES);
const nameNumber = (name) => [...name].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0;

// ── morale ──
// Every adventurer has morale from 0 to 100. Being carried home knocks it down hard, coming
// home with the treasure lifts it a little, and time at the tavern mends it. Under "low" they
// are shaken: weaker, until they are properly back on their feet ("steady"). Under "spent" they
// will not go out at all until they have rested and had some fun.
export const MORALE = {
  start: 70, fall: -22, calledBack: -6, win: 8, firstClear: 18, levelUp: 20,
  low: 45, steady: 60, spent: 20, well: 85,
  calm: 70, driftPerMin: 1.5, bedPerMin: 6, drink: 15, drinkSeconds: 120, drinkCost: 6,
};
// Health carries over from one run to the next, as a share of full health. It comes back slowly
// about the tavern, fast in bed, and with food or a draught. Nothing tops it up when they are
// sent out: they go as they are, however hurt. Someone on a standing order waits until they are "fit".
export const HEALTH = { carried: 0.08, idlePerMin: 0.2, bedPerMin: 0.55, drink: 0.15, fit: 0.9, least: 0.3 };
// A purse of gold pressed into their hand: spirits up at once, but not again until a while has passed.
export const REWARD = { cost: 25, morale: 15, every: 600 };
export const rewardWait = (hero, now) => Math.max(0, (hero.rewardedAt ?? -Infinity) + REWARD.every * 1000 - now) / 1000;
// Straight back down from the report card, without going home first: only with more than AGAIN of their
// health left. Returns what stands in the way, in a word or two for the button, or '' if they can go.
export const AGAIN = 0.25;
export function againWhy(heroes, levelId, now) {
  for (const h of heroes) {
    if (!h) return 'gone';
    if (h.runId) return 'out';
    if ((h.health ?? 1) <= AGAIN || h.morale < MORALE.spent) return 'needs rest';
    if (h.haul && h.haul.from !== levelId) return 'on the way home';
    if (h.doing && h.doing.until > now && h.doing.what !== 'rest') return 'busy';
  }
  return '';
}
// The power somebody must have before a quest can be accepted, or 0 if one of your adventurers has it already.
// It is the least its dungeon is rated for. A bad mood does not count against them.
export function questNeeds(quest, heroes) { const least = DUNGEONS[quest.level].power[0]; return heroes.some((h) => heroPower({ ...h, mood: 0 }) >= least) ? 0 : least; }
export const isDrunk = (hero, now) => (hero.drunkUntil || 0) > now;
// The kind of talker they are colours how hard a fall hits and where their spirits settle.
const FALL_FEEL = { optimistic: 0.7, angry: 0.75, rigid: 0.85, dark: 0.9, scared: 1.25, depressed: 1.15, neurotic: 1.15 };
const CALM_AT = { optimistic: 78, depressed: 60 };
// How many pack slots an adventurer has: their pack, and two more for someone who carries plenty.
export const slotsOf = (hero) => PACKS[hero.pack || 0].slots + ((hero.traits || []).includes('Packhorse') ? 2 : 0);
const calmOf = (hero) => (CALM_AT[hero.voice] ?? MORALE.calm) + 2 * (hero.craft || 0);      // a restful skill, practised, leaves them calmer for good
// What their morale does to their health and attack on a run, as a share.
export function moodOf(hero) { const m = hero.morale ?? MORALE.start; return m < MORALE.spent ? -0.25 : hero.shaken ? -0.12 : m >= MORALE.well ? 0.05 : 0; }
export function moodWord(hero) { const m = hero.morale ?? MORALE.start; return m < MORALE.spent ? 'Worn out' : hero.shaken ? 'Shaken' : m >= MORALE.well ? 'High spirits' : m >= MORALE.steady ? 'Steady' : 'Uneasy'; }
// How a run's ending moves morale.
export function moraleChange(hero, result, firstClear) {
  if (result.kind === 'failed') return Math.round(MORALE.fall * (FALL_FEEL[hero.voice] ?? 1) * ((STYLES[hero.style] || {}).fallFeel ?? 1) * ((KIN[hero.kin] || {}).fallFeel ?? 1) * gearOf(hero).fallFeel);
  if (result.kind === 'retreat') return MORALE.calledBack;
  return (firstClear ? MORALE.firstClear : MORALE.win) + (result.hero.levelsGained > 0 ? MORALE.levelUp : 0);
}

// ── what to do when a run goes badly, with nobody there to ask ──
// Rest, any pastime the town has a building for, or patch up and go straight back for a while.
export function plansFor(built = { tavern: true }) {
  const out = [{ fall: 'rest', label: 'Rest: to bed!', hint: 'To bed until their spirits are back.' }];
  for (const [id, A] of Object.entries(ACTIVITIES)) if (id !== 'rest' && !A.company && built[A.at]) out.push({ fall: 'do', activity: id, label: A.name, hint: `${A.name}${A.cost ? ` (${A.cost} gold)` : ''}, then wait for you.` });
  for (const [minutes, words, long] of [[15, '15 min', 'a quarter of an hour'], [60, '1 hour', 'an hour'], [240, '4 hours', 'four hours']])      /* four hours is the most: after that they need their rest */ out.push({ fall: 'retry', minutes, label: `Try again for ${words}`, hint: `Patch up, rest until fit, and go back. Keep trying for ${long}.` });
  return out;
}
export const PLANS = plansFor();
export const planIndex = (hero, built) => { const p = hero.plan || {}; return Math.max(0, plansFor(built).findIndex((q) => q.fall === p.fall && (q.minutes || 0) === (p.minutes || 0) && (q.activity || '') === (p.activity || ''))); };

// ── the shops ──
// Everything there is to buy for an adventurer, with its price and whether it can be had right now.
// The innkeeper sells a satchel and draughts. Anything else
// needs the building that makes it.
//   at: the shops that stock it   icon: its picture   have: they already have it   old: what is traded in for it
//   tier: how good it is, 1 to 5   needs: finds it takes besides the gold (finds: what the town has of them)
//   past: they have something better of the same sort, so there is no reason to show it
export function shopList(hero, gold, built = { tavern: true }, finds = {}, world = {}) {
  const out = [], kit = hero.kit || {}, cap = kitCap(hero.level), pack = { ...PACKS[hero.pack || 0], slots: slotsOf(hero) }, carried = hero.weapons.length + (hero.potions || 0);
  const add = (id, name, gives, full, why, more = {}) => {
    const cost = priceFor(hero, full);      // the shops take some off for a valued adventurer (value.js)
    const short = why ? null : lacking(more.needs, finds); if (short) why = `Needs ${some(short[1], short[0])}`;
    out.push({ id, name, gives, cost, full, ok: !why && gold >= cost, why: why || (gold < cost ? `Needs ${cost} gold` : ''), short: !!short, ...more });
  };
  const level = (id, it) => ((it.shop || 1) > levelOf(built, id) ? `Needs ${UPGRADES[id][it.shop - 2].name.toLowerCase()}` : '');
  const grown = (it) => (it.need && hero.level < it.need ? `Needs level ${it.need}` : ''), away = !!hero.runId || !!hero.haul;
  const wants = (id) => (built[id] ? '' : `Needs ${/^[aeiou]/i.test(BUILDINGS[id].name) ? 'an' : 'a'} ${BUILDINGS[id].name.toLowerCase()}`);
  add('belt', BELT.name, `+${BELT.atk} attack and +${BELT.hp} health: 1 more power`, BELT.cost, hero.belt ? 'Has one' : '', { at: ['tavern'], icon: 'belt', have: !!hero.belt });      // the first thing on the innkeeper's shelf
  for (const k of ['atk', 'hp', 'def']) {
    const step = kit[k] || 0, maker = k === 'atk' ? 'smith' : 'armourer';
    add('kit:' + k, `${KIT[k].name} ${roman(step + 1)}`, KIT[k].gives, KIT[k].costs[Math.min(step, KIT[k].costs.length - 1)], wants(maker) || (step >= cap ? `Needs level ${hero.level + 1}` : ''), { at: [maker], icon: k });      // the innkeeper has draughts and a satchel, and leaves the rest to the shops
  }
  const steps = (id, cost, at, does) => Array.from({ length: ITEM_LEVELS }, (_, i) => ({ level: i + 1, does: does(at(id, i + 1)), cost: levelCost(cost, i + 1) }));      // every level of a thing, for whoever points at it
  for (const [id, w] of Object.entries(WEAPONS)) if (w.cost) {
    const have = hero.owned.includes(id), plain = !levelled(id), L = have ? (plain ? ITEM_LEVELS : lvOf(hero, id)) : 0, top = L >= ITEM_LEVELS, to = plain ? 4 : Math.min(ITEM_LEVELS, L + 1);      // owned: the next level of it (a plain club or spear has none)
    add('weapon:' + id, have && !plain ? `${w.name} ${roman(to)}` : w.name, doesArm(armAt(id, to)), plain ? w.cost : levelCost(w.cost, to), top ? (plain ? 'Has one' : 'Top level') : wants('smith') || level('smith', w) || grown(w), { at: ['smith'], icon: id, have: top, owned: have, lv: L, to, now: have ? doesArm(armOf(hero, id)) : '', steps: plain ? null : steps(id, w.cost, armAt, doesArm), tier: w.tier, needs: have ? undefined : w.needs, past: !have && hero.owned.some((o) => WEAPONS[o].blow === w.blow && WEAPONS[o].tier > w.tier) });
  }
  for (const [id, it] of Object.entries(WORN)) if (!it.gift) {
    const now = (hero.worn || {})[it.place], have = now === id, L = have ? lvOf(hero, id) : 0, top = L >= ITEM_LEVELS, to = Math.min(ITEM_LEVELS, L + 1);
    const old = !have && WORN[now] ? { name: WORN[now].name, worth: Math.floor((WORN[now].gift ? WORN[now].cost : levelCost(WORN[now].cost, lvOf(hero, now))) / 2) } : null;      // traded in at half of what its last level cost
    add('worn:' + id, have ? `${it.name} ${roman(to)}` : it.name, doesWorn(wornAt(id, to)), Math.max(0, levelCost(it.cost, to) - (old ? old.worth : 0)), top ? 'Top level' : wants(it.at) || level(it.at, it) || grown(it), { at: [it.at], icon: id, have: top, owned: have, lv: L, to, now: have ? doesWorn(wornOf(hero, id)) : '', steps: steps(id, it.cost, wornAt, doesWorn), old, place: it.place, tier: it.tier, needs: have ? undefined : it.needs, past: !!it.plain && !!WORN[now] && WORN[now].tier > it.tier });
  }
  const D = draughtOf(built, hero), pc = (v) => `${Math.round(v * 100)}%`; add('potion', POTION.name, `heals ${pc(D.share)} of health, takes a slot`, D.cost, carried >= pack.slots ? 'Pack is full' : '', { at: built.herbs ? ['herbs'] : ['tavern', 'herbs'], icon: 'potion' });
  { const L = D.level, to = Math.min(DRAUGHT.most, L + 1), reach = DRAUGHT.reach[levelOf(built, 'herbs')] ?? DRAUGHT.reach[0], top = L >= DRAUGHT.most;      // stronger draughts for this adventurer, a level at a time
    add('draught', `Stronger draughts ${roman(to)}`, `their draughts heal ${pc(DRAUGHT.share * to)} of health`, DRAUGHT.steps[to], top ? 'Top level' : to > reach ? (built.herbs ? `Needs ${(UPGRADES.herbs[levelOf(built, 'herbs') - 1] || {}).name ? UPGRADES.herbs[levelOf(built, 'herbs') - 1].name.toLowerCase() : 'a better herbatorium'}` : 'Needs a herbatorium') : '', { at: built.herbs ? ['herbs'] : ['tavern', 'herbs'], icon: 'potion', have: top, owned: true, lv: L, to, now: `heal ${pc(D.share)}`, steps: Array.from({ length: DRAUGHT.most }, (_, i) => ({ level: i + 1, does: `heals ${pc(DRAUGHT.share * (i + 1))} of health`, cost: DRAUGHT.steps[i + 1] })) }); }
  for (const [id, t] of Object.entries(TONICS)) add('tonic:' + id, t.name, t.does, t.cost, wants('herbs') || level('herbs', t) || (hero.tonic === id ? 'Has this one' : hero.tonic ? 'One at a time' : ''), { at: ['herbs'], icon: id, have: hero.tonic === id });
  add('tea:clear', TEAS.clear.name, TEAS.clear.does, TEAS.clear.cost, wants('herbs') || (away ? 'Not in town' : !hero.drunkUntil || hero.drunkUntil <= (hero.moraleAt || 0) ? 'Not drunk' : ''), { at: ['herbs'], icon: 'clear' });
  add('tea:calm', TEAS.calm.name, TEAS.calm.does, TEAS.calm.cost, wants('herbs') || (away ? 'Not in town' : hero.morale >= MORALE.steady ? 'Mood is fine' : ''), { at: ['herbs'], icon: 'calm' });
  for (const [id, k, name, gives, each] of [['net', 'nets', 'Nets', 'catch a monster', HUNT.net], ['cage', 'cages', 'Cages', 'hold a catch', HUNT.cage]]) {
    const have = hero[k] || 0; add(id, name, `${gives}. You have ${have}`, each * HUNT.bundle, wants('hunter') || (have + HUNT.bundle > HUNT.max ? `Carrying the most (${HUNT.max})` : ''), { at: ['hunter'], icon: id });
  }
  for (const id of Object.keys(DUNGEONS)) {
    const P = pelletOf(id), p = popOf({ pop: world.pop }, id, world.now || 0);
    add('pellet:' + id, `Pellets: ${DUNGEONS[id].name}`, p.settled ? 'settled already' : `${P.amount} fewer monsters (${p.left} left)`, P.cost, wants('hunter') || (p.settled ? 'Settled' : ''), { at: ['hunter'], icon: 'pellet', amount: P.amount });
  }
  for (const [kind, P] of Object.entries(PETS)) {       // battle pets: up to PET_LIMIT companions each (village goats that follow them count), and room in the pens for all
    const have = world.have || 0, held = world.owned || 0, pens = PET_LIMIT * (world.heroes || 1);
    add('pet:' + kind, P.name, `${PET_TAGS[kind] || "Bites"}. Eats ${P.keep} ● a run`, P.price, wants('pets') || (hero.level < P.need ? `Needs level ${P.need}` : have >= PET_LIMIT ? `Has ${PET_LIMIT} companions` : held >= pens ? 'The stable is full' : ''), { at: ['pets'], icon: 'pet:' + kind, keep: P.keep });
  }
  { const L = hero.hand || 0, to = Math.min(GOD_HAND.most, L + 1), top = L >= GOD_HAND.most;      // the god hand: your own hand strikes a creature, so many times a run
    add('hand', `God hand ${roman(to)}`, `click a creature to strike it yourself, ${GOD_HAND.strikes(to)} times a run`, GOD_HAND.costs[to], top ? 'Top level' : wants('trader'), { at: ['trader'], icon: 'gloves', have: top, owned: L > 0, lv: L, to, now: L ? `${GOD_HAND.strikes(L)} strikes a run` : '', steps: Array.from({ length: GOD_HAND.most }, (_, i) => ({ level: i + 1, does: `${GOD_HAND.strikes(i + 1)} strikes a run`, cost: GOD_HAND.costs[i + 1] })) }); }
  const next = PACKS[(hero.pack || 0) + 1];
  if (next) add('pack', `${next.name}, ${next.slots} slots`, `one more slot (now ${pack.slots})`, next.cost, next.slots > 5 ? wants('trader') || level('trader', next) : '', { needs: next.needs, at: next.slots > 5 && built.trader ? ['trader'] : ['tavern', 'trader'], icon: 'pack', owned: true, lv: hero.pack || 0, to: (hero.pack || 0) + 1, now: `${pack.slots} slots`, steps: PACKS.slice(1).map((P, i) => ({ level: i + 1, does: `${P.slots} slots`, cost: P.cost })) });
  return out;
}
// Hand something bought to an adventurer: it goes in the pack, on their head, or down their throat.
export function giveTo(hero, id) {
  const [kind, name] = id.split(':');
  if (kind === 'kit') hero.kit[name] = (hero.kit[name] || 0) + 1;
  else if (kind === 'weapon') {                         // a better one takes the place in the pack of a lesser one that deals the same blow
    const W = WEAPONS[name], lesser = W.atk ? hero.weapons.findIndex((w) => WEAPONS[w].blow === W.blow && (WEAPONS[w].atk || 0) < W.atk && (!WEAPONS[w].swing || W.atk > 2)) : -1;
    if (hero.owned.includes(name)) { (hero.lv ||= {})[name] = Math.min(ITEM_LEVELS, lvOf(hero, name) + 1); return; }      // one they have: the next level of it
    hero.owned.push(name); if (levelled(name)) (hero.lv ||= {})[name] = 1;
    if (lesser >= 0) hero.weapons[lesser] = name; else if (hero.weapons.length + hero.potions < slotsOf(hero)) hero.weapons.push(name);
  }
  else if (kind === 'worn') {                             // the next level of what they wear, or something new at level 1 (whatever was worn there has been traded in)
    const place = WORN[name].place, was = hero.worn[place]; hero.lv ||= {};
    if (was === name) hero.lv[name] = Math.min(ITEM_LEVELS, lvOf(hero, name) + 1); else { delete hero.lv[was]; hero.worn[place] = name; hero.lv[name] = 1; }
  }
  else if (kind === 'draught') hero.draught = Math.min(DRAUGHT.most, draughtLv(hero) + 1);
  else if (kind === 'hand') hero.hand = Math.min(GOD_HAND.most, (hero.hand || 0) + 1);
  else if (kind === 'tonic') hero.tonic = name;
  else if (kind === 'tea') { if (name === 'clear') hero.drunkUntil = 0; else hero.morale = Math.max(hero.morale, MORALE.steady); }
  else if (kind === 'potion') hero.potions++;
  else if (kind === 'pack') hero.pack++;
  else if (kind === 'belt') hero.belt = true;
  else if (kind === 'net') hero.nets = (hero.nets || 0) + HUNT.bundle;
  else if (kind === 'cage') hero.cages = (hero.cages || 0) + HUNT.bundle;
}
// What stands on the shelves of one shop. Before it is built you can still see what it would sell, at its prices.
export function shelfOf(shop, hero, gold, built = { tavern: true }, finds = {}, world = {}) {
  const open = !!built[shop], list = shopList(hero, gold, open ? built : { ...built, [shop]: true }, finds, world).filter((i) => i.at.includes(shop) && !i.past);
  return open ? list : list.map((i) => ({ ...i, ok: false, why: /^Needs (level|[a-z])/.test(i.why) && !i.short ? i.why : '' }));
}
export const shopsOpen = (built) => Object.keys(SHOPS).filter((id) => built[id]);

// What a run needs to know besides its dungeon, its leader and its seed. The windows use this too, so that they show the same run.
export const runOptions = (rec) => ({ repeat: rec.repeat, mates: rec.mates || [], hard: rec.hard || 0, quests: rec.quests || [], goats: rec.goats || [], ...(rec.left ? { left: rec.left } : {}) });
// The hardest setting a dungeon can be gone into on: one above the hardest it has been beaten on.
// The harder settings wait until every dungeon has been settled at least once (pass the game to check that).
export const allSettledOnce = (game) => Object.values(DUNGEONS).filter((d) => (d.area || 1) < 3).map((d) => d.id).every((id) => ((game && game.pop) || {})[id]?.once);
export const hardestOpen = (clear, game) => (clear && clear.count && (!game || allSettledOnce(game)) ? Math.min(HARD.length - 1, (clear.hard || 0) + 1) : 0);
export function levelName(id) { return DUNGEONS[id] ? DUNGEONS[id].name : 'somewhere'; }
// Several returns boiled down to one line per adventurer, for the "while you were away" notice.
export function summarise(done) {
  const by = new Map();
  for (const d of done) {
    const s = by.get(d.heroId) || { heroName: d.heroName, levelName: d.levelName, trips: 0, gold: 0, fame: 0, best: null, failed: 0, level: d.level, levelUp: false };
    s.trips++; s.gold += d.gold; if (d.halfPay) s.halfPay = true; if (d.settled) s.settled = [...(s.settled || []), d.levelName]; s.fame += d.fame; s.level = d.level; s.levelUp = s.levelUp || d.levelUp; s.levelName = d.levelName;
    if (d.kind === 'failed') s.failed++;
    if (d.kind === 'won' && (!s.best || 'SABCD'.indexOf(d.letter) < 'SABCD'.indexOf(s.best))) s.best = d.letter;
    by.set(d.heroId, s);
  }
  return [...by.values()];
}

export class Game {
  constructor(save, now) {
    const s = save && save.version === 2 ? save : Game.fromOldSave(save);
    Object.assign(this, { gold: 0, gems: 0, fame: 0, materials: {}, heroes: [], runs: [], clears: {}, built: { tavern: true }, nextId: 1, away: [], settings: { nudges: true, notify: null, muted: false }, lastSeen: now, hard: {}, found: [], quests: { active: [], done: {}, wait: {} }, goats: freshGoats(), pop: {}, caught: {}, villagers: {}, defs: {}, decor: {}, houses: 0, folk: null, pets: [], nextPet: 1 }, s); this.goats = allGoats(this.goats);
    for (const [id, p] of Object.entries(this.pop || {})) { const max = (DUNGEONS[id] || {}).pop; if (p && max && p.n > max) p.n = max; }      // a dungeon that holds fewer monsters than it used to
    this.sims = new Map();                   // run id → the worked-out run so far (not saved)
    for (const h of this.heroes) Game.fit(h, now);
    this.folk = fitFolk(this.folk);      // older saves have no dungeon folk
    this.houses = Math.max(0, Math.min(HOUSE_COUNT, Number(this.houses) || 0)); this.quests.people = residentsOf(this.houses);      // older saves have no houses
    if (!this.offers) this.offers = [];
    this.fillOffers(now);
    // time away from the game counts, but only up to a limit
    const gone = (now - this.lastSeen) / 1000;
    this.works ||= {}; for (const w of Object.values(this.works)) w.left = Math.max(0, w.left - Math.max(0, gone) / BUILD.away);      // builders work on with the game closed, at their own pace
    this.worksAt = now;
    this.closed = gone > 60 ? { from: now - Math.min(gone, AWAY_CAP) * 1000, to: now } : null;      // the stretch counted while it was closed (not saved)
    if (gone > AWAY_CAP || gone < 0) {      // below 0: the computer's clock was put back; everything moves back with it, or runs and beds stood still until it caught up
      const shift = (gone < 0 ? gone : gone - AWAY_CAP) * 1000, from = this.lastSeen + AWAY_CAP * 1000;
      for (const r of this.runs) r.startedAt += shift;
      for (const g of Object.values(this.folk.gardens)) g.at += shift;      // gardens too: time away counts for at most AWAY_CAP
      for (const h of this.heroes) if (shift > 0 && !h.runId && h.doing && h.doing.what === 'rest') { const slept = Math.max(0, Math.min(h.doing.until, now) - from); h.tired = Math.max(0, (h.tired || 0) - slept / 3600e3 * 100 / sleepNeed(h)); if (h.tired <= 0.01) { h.tired = 0; h.weary = false; } }      // sleep is real time: what the cap leaves out still counts in bed
      for (const h of this.heroes) { h.moraleAt += shift; if (h.doing) h.doing.until += shift; if (h.tryingSince) h.tryingSince += shift; if (h.haul) { h.haul.since += shift; h.haul.until += shift; } }
    }
    this.lastSeen = now;
  }
  // Give an adventurer from an older save everything a newer one has.
  static fit(h, now) {
    if (!VOICES[h.voice]) h.voice = VOICE_NAMES[nameNumber(h.name) % VOICE_NAMES.length];
    h.kin ??= (CAST[h.look] || {}).kin || null;
    if (!STYLES[h.style]) h.style = STYLE_NAMES[nameNumber(h.name + ' at work') % STYLE_NAMES.length];
    h.kit ||= {}; h.owned ||= ['sword']; h.weapons ||= ['sword']; h.potions ||= 0; h.pack ||= 0; h.knows ||= {};
    h.worn ||= {}; h.tonic ??= null; h.nets ||= 0; h.cages ||= 0; h.tired ??= 0; h.weary ??= false; h.sleep ??= TIRED.sleep[nameNumber(h.name + ' asleep') % TIRED.sleep.length];
    if (h.plan && h.plan.minutes > 240) h.plan.minutes = 240;      // "try again for 8 hours" is gone
    if (!h.slotPacks) { h.pack = OLD_PACKS[h.pack || 0] ?? 0; h.slotPacks = true; }      // packs used to come six sizes: the same number of slots as before
    h.draught ??= 3;                                      // somebody from before draughts had levels: about what theirs healed
    h.health ??= 1; h.drunkUntil ??= 0; h.heard ??= false; h.craft ??= 0; h.limberUntil ??= 0; h.haul ??= null; h.traits ||= ['Kind', 'Curious']; h.said ??= null;
    if (h.plan && h.plan.fall === 'drink') h.plan = { fall: 'do', activity: 'drink' };
    h.morale ??= MORALE.start; h.moraleAt ??= now; h.shaken ??= false; h.plan ||= { fall: 'rest' }; h.auto ??= true;
    if (h.doing === undefined) h.doing = h.restUntil > now ? { what: 'rest', until: h.restUntil, why: 'patch', retry: null } : null;
    delete h.restUntil;
    return h;
  }
  // The first build kept a single adventurer in a flat file; carry that over.
  static fromOldSave(old) {
    if (!old || !old.name) return {};
    const c = old.clears && old.clears[1];
    return {
      gold: old.gold || 0, gems: old.gems || 0, materials: old.materials || {}, nextId: 2,
      heroes: [{ id: 1, name: old.name, look: 1, traits: ['Kind', 'Curious'], level: old.level || 1, xp: old.xp || 0, runId: null, last: null }],
      clears: c ? { 1: { best: { letter: c.letter, total: c.total }, count: 1, lastTime: c.time, bestTime: c.time } } : {},
      settings: { nudges: old.nudges !== false, notify: null, muted: false },
    };
  }
  toJSON() { const { sims, closed, ...rest } = this; return { version: 2, ...rest }; }
  hero(id) { return this.heroes.find((h) => h.id === id); }
  run(id) { return this.runs.find((r) => r.id === id); }

  // ── adventurers ──
  addHero(name, opts = {}) {
    const level = Math.max(1, opts.level || 1);
    const hero = Game.fit({ id: this.nextId++, name, look: opts.look || 1, traits: opts.traits || ['Kind', 'Curious'], voice: opts.voice || VOICE_NAMES[nameNumber(name) % VOICE_NAMES.length], style: opts.style, level, xp: xpForLevel(level), runId: null, repeat: null, last: null, doing: null, draught: 1, slotPacks: true }, opts.now ?? this.lastSeen);
    if (hero.traits.includes('Scholar')) for (const [k, m] of Object.entries(MOBS)) if (!m.like && m.rank !== 'boss') hero.knows[k] = KNOW_AT.normal;      // well read: the common creatures hold no surprises
    this.heroes.push(hero); return hero;
  }
  // The town's score: one for every building standing, the tavern included. Each new point brings
  // a fresh set of posters: newcomers a little more seasoned than the last, and one of them with a
  // skill nobody had before.
  score(now = Date.now()) { return this.buildScore() + decorTotal(this, (id) => popOf(this, id, now).settled); }      // buildings, plus decorations in settled dungeons
  buildScore() { return Object.keys(BUILDINGS).filter((id) => this.built[id]).length + (this.houses || 0) * HOUSE_SCORE; }      // buildings and residents' houses, one each: what draws new faces to town
  // Three adventurers looking for work, each with a poster on the tavern's notice board.
  // What kind of talker each one is stays unsaid; the wording of the poster gives it away.
  fillOffers(now) {
    const score = this.buildScore(), known = Object.keys(SKILLS).filter((k) => (SKILLS[k].score || 1) <= score), newest = known.find((k) => SKILLS[k].score === score);
    let k = (Math.floor(now) % 9973) + this.offers.length * 131 + this.nextId * 17;
    const pick = (list) => list[(k = (k * 31 + 7) % 9973) % list.length];
    const taken = (key) => [...this.heroes, ...this.offers].map((p) => p[key]);
    for (let guard = 0; this.offers.length < 3 && guard < 50; guard++) {
      const voices = VOICE_NAMES.filter((v) => !taken('voice').includes(v));
      const looks = Array.from({ length: LOOKS - 1 }, (_, i) => i + 2).filter((l) => !taken('look').includes(l));      // the first look belongs to the adventurer you start with
      const look = pick(looks.length ? looks : [2, 3, 4, 5, 6]), kin = KIN[CAST[look].kin], pool = NAMES[CAST[look].names], names = pool.filter((n) => !taken('name').includes(n));
      const onBoard = this.offers.flatMap((o) => o.traits), rest = known.filter((t) => !onBoard.includes(t)), from = rest.length > 2 ? rest : known;      // three posters, as little alike as can be
      let a = (kin && kin.trait) || pick(from), b = pick(from); while (b === a) b = pick(from);      // an orc is always sturdy, a goblin always quick
      if (newest && a !== newest && ![...this.heroes, ...this.offers].some((p) => (p.traits || []).includes(newest))) b = newest;      // the skill this score has drawn to town
      // The bigger the town, the better the newcomers. Until somebody has won a dungeon beyond the bridge that means level 1 with work
      // already done on their gear (it takes a long while to reach level 2, so a level-2 newcomer would be worth more than anyone trained
      // at home); after that they come at higher levels.
      const rank = Math.floor((score - 1 + this.offers.length) / 3), far = Object.entries(this.clears || {}).some(([id, c]) => c && c.count && (DUNGEONS[id] || {}).area >= 2);
      const level = far ? 1 + rank : 1, kit = far ? null : NEWCOMER_KIT[Math.min(rank, NEWCOMER_KIT.length - 1)], rare = [a, b].filter((t) => SKILLS[t].score || t === 'Sturdy' || t === 'Hasty').length;
      const cost = 180 + 45 * rare + 210 * rank + pick([0, 10, 20, 30, 40]);      // three times what it was before 0.0.24
      this.offers.push({ id: this.nextId++, name: pick(names.length ? names : pool), look, kin: CAST[look].kin || null, traits: [a, b], level, ...(kit && (kit.atk || kit.hp || kit.def) ? { kit: { ...kit } } : {}), voice: pick(voices.length ? voices : VOICE_NAMES), style: pick(STYLE_NAMES), cost, pitch: pick([0, 1]) });
    }
  }
  canHire(offerId) {
    const offer = this.offers.find((o) => o.id === offerId) || this.offers[0];
    if (this.heroes.length >= this.beds()) return { ok: false, why: `The tavern only has ${this.beds()} beds.` };
    if (!offer) return { ok: false, why: 'Nobody is looking for work today.' };
    if (this.gold < offer.cost) return { ok: false, why: `${offer.name} wants ${offer.cost} gold.` };
    return { ok: true, why: '' };
  }
  hire(now, offerId) {
    const offer = this.offers.find((o) => o.id === offerId) || this.offers[0];
    if (!this.canHire(offer && offer.id).ok) return null;
    this.gold -= offer.cost;
    this.offers = this.offers.filter((o) => o !== offer);
    const hero = this.addHero(offer.name, { look: offer.look, traits: offer.traits, voice: offer.voice, style: offer.style, level: offer.level, now });
    if (offer.kit) hero.kit = { ...offer.kit };                // the work already done on their gear comes with them
    this.fillOffers(now);                    // a new poster goes up in the gap
    return hero;
  }
  beds() { return Math.min(MAX_HEROES, BEDS + this.extraBeds()); }
  extraBeds() { return this.built.loft ? this.bedsBought ?? BED_COSTS.length : 0; }      // a loft from before beds were sold singly had both
  nextBed() { const n = this.extraBeds(); return !(this.works || {}).loft && n < BED_COSTS.length && BEDS + n < MAX_HEROES ? { n: n + 1, cost: BED_COSTS[n] } : null; }
  // Start on a building, or finish it at once if building takes no time
  begun(id, more, now) { const w = { left: BUILD.seconds, total: BUILD.seconds, ...more }; if (BUILD.seconds > 0) (this.works ||= {})[id] = w; else this.raise(id, w, now); }
  // A building is finished: it stands, and word gets round
  raise(id, w, now) {
    if (this.works) delete this.works[id];
    const first = !this.built[id]; this.built[id] = true; if (w.bed) this.bedsBought = w.bed;
    if (first) { this.offers = []; this.fillOffers(now); this.newFaces = this.buildScore(); }      // new faces at the notice board
    this.raised = [...(this.raised || []), id].slice(-6);      // for the page to make a show of
  }
  // Time down a dungeon makes them tired; a full bar makes them weary
  tire(hero, seconds) { hero.tired = Math.min(100, (hero.tired || 0) + Math.max(0, seconds) / (TIRED.hours * 36)); if (hero.tired >= 100) hero.weary = true; }
  // Weary: to bed until it is all slept off (from: when they reach the tavern). A standing order waits for them.
  sleepOff(hero, from, retry = null) {
    const until = from + sleepLeft(hero) * 3600e3 + 1000, d = hero.doing;
    hero.doing = { what: 'rest', until: Math.max(until, d && d.what === 'rest' ? d.until : 0), why: retry ? 'mend' : 'sleep', retry, since: d && d.what === 'rest' && d.since != null ? d.since : from };
  }
  power(hero) { return heroPower({ ...hero, mood: moodOf(hero) }); }
  stats(hero) { return heroStats(hero.level, hero.traits, kitOf(hero), moodOf(hero)); }

  // What both kinds of window need to see of this, besides what they list for themselves.
  shared() { return { hard: this.hard, found: this.found, quests: this.quests, goats: this.goats, pets: this.pets, caught: this.caught, collected: this.collected || {}, setsPaid: this.setsPaid || {}, houses: this.houses, folk: this.folk, nextBed: this.nextBed(), extraBeds: this.extraBeds(), works: this.works || {} }; }
  population() { return populationOf(this.houses); }
  // ── quests ──
  // quest: accept (who asks), drop (quest id) or handin (quest id, the adventurer who gets what is given to wear)
  quest(what, id, heroId, now) {
    const log = this.quests;
    if (what === 'accept') {
      const a = askOf(id, log, this.found, now); if (a.state !== 'offer' || log.active.length >= QUESTS_AT_ONCE || questNeeds(a.quest, this.heroes)) return false;
      log.active.push({ id: a.quest.id, got: 0, at: now }); return true;
    }
    const entry = log.active.find((e) => e.id === id), q = QUESTS[id]; if (!entry || !q) return false;
    if (what === 'drop') { log.active = log.active.filter((e) => e !== entry); return true; }
    if (what !== 'handin' || entry.got < q.n) return false;
    const again = !!log.done[id], pay = payOf(q, again), hero = this.hero(heroId);
    if (pay.gift && !hero) return false;
    this.gold += pay.gold; this.gems += pay.gems; for (const [k, v] of Object.entries(pay.finds)) this.materials[k] = (this.materials[k] || 0) + v;
    if (pay.gift) { const place = WORN[pay.gift].place, old = WORN[hero.worn[place]]; if (old) this.gold += Math.floor(old.cost / 2); hero.worn[place] = pay.gift; }      // what it takes the place of is sold
    if (hero) note(hero, now, `Handed in "${q.title}" for ${(GIVERS[q.by] || { name: 'a villager' }).name.split(',')[0]}${pay.gift ? ` and was given ${(WORN[pay.gift] || { name: 'a gift' }).name.toLowerCase()}` : ''}.`);
    log.active = log.active.filter((e) => e !== entry); log.done[id] = (log.done[id] || 0) + 1; this.fame += again ? 1 : 4;
    (log.back ||= {})[id] = now + ASK_AGAIN * 1000;      // not asked for again until a while has passed
    return true;
  }

  // ── things the player does for an adventurer at the tavern ──
  // build: (building id) put it up, or build a shop up a level   sellfinds: (a kind, or nothing for all of them) what was gathered goes to the trader
  // buy: (heroId, item from shopList)   sell: (heroId, weapon)   brew: (heroId) a draught from glowcaps
  // carry: (heroId, weapon) takes it along or leaves it behind   favour: (heroId, weapon) the one in hand
  // plan: (heroId, index into plansFor)   auto: (heroId) whether they manage their own pack
  // treat: (heroId, a pastime from ACTIVITIES)   reward: (heroId) a gift of gold   dismiss: (heroId) let them go, to make room for someone new
  act(what, args, now) {
    if (what === 'build') {
      const B = BUILDINGS[args[0]], U = upgradeOf(this.built, args[0]);
      if (U) { if (this.gold < U.cost || lacking(U.needs, this.materials)) return false; this.gold -= U.cost; spend(U.needs, this.materials); this.built[args[0]] = levelOf(this.built, args[0]) + 1; return true; }
      if (args[0] === 'loft') {                            // beds are bought one at a time; the first of them builds the upstairs
        const bed = this.nextBed(), first = !this.built.loft; if (!bed || this.gold < bed.cost) return false;
        this.gold -= bed.cost; this.begun('loft', { bed: bed.n }, now);
        return true;
      }
      if (!B || this.built[args[0]] || (this.works || {})[args[0]] || this.gold < B.cost) return false;
      this.gold -= B.cost; this.begun(args[0], {}, now);
      return true;
    }
    if (what === 'folkhire') return hireFolk(this, Number(args[0]));      // dungeon folk (game/folk.js): hire from the hall, let go, send to a dungeon (0: back to town), buy and let go creatures, order paint
    if (what === 'folkgo') return letGoFolk(this, Number(args[0]));
    if (what === 'folksend') return sendFolk(this, Number(args[0]), Number(args[1]), now);
    if (what === 'critter') return buyCritter(this, String(args[0]), Number(args[1]), now);
    if (what === 'release') return releaseCritter(this, String(args[0]), Number(args[1]));
    if (what === 'paint') return hiredIn(this.folk, args[0], 'painter').length > 0 && orderPaint(this.folk, args[0], String(args[1]), String(args[2]));
    if (what === 'house') {      // the next residents' house, bought from the pot (src/game/houses.js)
      const next = nextHouse(this.houses); if (!next || this.gold < next.price) return false;
      this.gold -= next.price; this.houses = next.n; this.quests.people = residentsOf(this.houses);
      this.offers = []; this.fillOffers(now); this.newFaces = this.buildScore();      // as with any building: new faces at the notice board
      return true;
    }
    if (what === 'petwith') {                          // a pet goes about with an adventurer (or, with 0, back to the pens)
      const p = this.pets.find((q) => q.id === args[0]); if (!p || this.petOut(p) || (args[1] && !this.hero(args[1]))) return false;
      if (args[1] && p.with !== args[1] && !hasRoom(this, args[1])) return false;
      const was = p.with; p.with = args[1] || null; if (p.with) note(this.hero(p.with), now, `Was given ${p.name} the ${p.kind} to go about with.`, 'did', 'pet:' + p.id); else if (was && this.hero(was)) note(this.hero(was), now, `${p.name} the ${p.kind} went back to the pens.`, 'did', 'pet:' + p.id); return true;
    }
    if (what === 'feedgoat' || what === 'goatwith') {
      const g = this.goats.find((q) => q.id === args[0]); if (!g) return false;
      const out = this.runs.some((r) => (r.goats || []).some((q) => q.id === g.id));
      if (what === 'feedgoat') { if (out || g.fed >= 100 || this.gold < GOAT.cost) return false; this.gold -= GOAT.cost; g.fed = Math.min(100, g.fed + GOAT.gives); if (g.fed >= 100) g.tame = true; return true; }
      if (out || !g.tame || (args[1] && !this.hero(args[1]))) return false;
      for (const q of this.goats) if (args[1] && q !== g && q.with === args[1] && !this.runs.some((r) => (r.goats || []).some((p) => p.id === q.id))) q.with = null;      // one goat to an adventurer
      if (args[1] && this.goats.some((q) => q !== g && q.with === args[1])) return false;
      if (args[1] && g.with !== args[1] && !hasRoom(this, args[1])) return false;      // up to PET_LIMIT companions, goats and pets together
      const was = g.with; g.with = args[1] || null; if (g.with) note(this.hero(g.with), now, `Was given ${g.name || 'a goat'} the goat to go about with.`, 'did', 'goat:' + g.id); else if (was && this.hero(was)) note(this.hero(was), now, `${g.name || 'Their goat'} went back to the village.`, 'did', 'goat:' + g.id); return true;
    }
    if (what === 'decorate') {                         // buy the next decoration for a settled dungeon
      const L = Number(args[0]); if (!DUNGEONS[L] || !popOf(this, L, now).settled) return false;
      const D = decorOf(this, L, true); if (!D.next || this.gold < D.price) return false;
      this.gold -= D.price; this.decor = { ...(this.decor || {}), [L]: D.n + 1 }; return true;
    }
    if (what === 'quest') return this.quest(args[0], args[1], args[2], now);
    if (what === 'defend') return this.defend(args[0], Number(args[1]), now);
    if (what === 'pellet') {                            // a pellet scattered in a dungeon, straight from the dungeon's card
      const P = pelletOf(args[0]); if (!P || !this.built.hunter || popOf(this, args[0], now).settled || this.gold < P.cost) return false;
      this.gold -= P.cost; this.lower(args[0], P.amount, now); return true;
    }
    if (what === 'sellcaught') {                        // every caged monster at home goes to the hunter
      const sum = Object.values(this.caught).reduce((a, c) => a + c.gold, 0); if (!this.built.hunter || !sum) return false;
      this.gold += sum; this.caught = {}; return sum;
    }
    if (what === 'explore') {                           // somebody has looked behind the trees
      const P = PLACES_HIDDEN[args[0]]; if (!P || this.found.includes(args[0])) return false;
      this.found.push(args[0]); this.gold += P.gold || 0; this.gems += P.gems || 0; for (const [k, v] of Object.entries(P.finds || {})) this.materials[k] = (this.materials[k] || 0) + v;
      this.fame += 2; return true;
    }
    if (what === 'hard') { const L = Number(args[0]), n = Number(args[1]); if (!DUNGEONS[L] || !(n >= 0) || n > hardestOpen(this.clears[L], this)) return false; if (n) this.hard[L] = n; else delete this.hard[L]; return true; }
    if (what === 'seenboard') { if (!this.newFaces) return false; this.newFaces = 0; return true; }
    if (what === 'sellfinds') { const one = args[0], lot = one ? { [one]: this.materials[one] || 0 } : this.materials, sum = findsWorth(lot); if (!this.built.trader || !sum) return false; this.gold += sum; if (one) delete this.materials[one]; else for (const k of Object.keys(this.materials)) if (!isArt(k)) delete this.materials[k]; return sum; }
    if (what === 'sellart') {                            // one artefact to the collector who wants it: full price the first time, half after; a finished set pays its worth again, once
      const id = args[0], A = ARTEFACTS[id], k = 'art:' + id; if (!A || !(this.materials[k] > 0)) return false;
      this.collected ||= {}; this.setsPaid ||= {};
      let gold = artPay(id, this.collected); this.collected[id] = true; this.materials[k]--; if (!this.materials[k]) delete this.materials[k];
      const c = collectorOf(id), done = wantedBy(c).every((a) => this.collected[a.id]); let bonus = 0;
      if (done && !this.setsPaid[c]) { this.setsPaid[c] = true; bonus = setWorth(c); }
      this.gold += gold + bonus; return { gold, bonus };
    }
    const hero = this.hero(args[0]); if (!hero) return false;
    this.settle(hero, now);
    if (what === 'plan') { const p = plansFor(this.built)[args[1]]; if (!p) return false; hero.plan = { fall: p.fall, ...(p.minutes ? { minutes: p.minutes } : {}), ...(p.activity ? { activity: p.activity } : {}) }; note(hero, now, `Was told what to do if a run goes badly: ${p.label.replace(/[.!]$/, '')}.`, 'did', 'plan'); return true; }
    if (what === 'auto') { hero.auto = !hero.auto; note(hero, now, hero.auto ? 'Was told to manage their own pack.' : 'Was told you will pack for them.', 'did', 'auto'); return true; }
    if (what === 'dismiss') { if (this.heroes.length < 2 || hero.runId || hero.haul) return false; this.heroes = this.heroes.filter((h) => h !== hero); for (const g of this.goats) if (g.with === hero.id) g.with = null; for (const p of this.pets) if (p.with === hero.id) p.with = null; return true; }
    const slots = slotsOf(hero);
    if (what === 'buy') {
      const item = shopList(hero, this.gold, this.built, this.materials, { pop: this.pop, now, have: companionsOf(this, hero.id).length, owned: this.pets.length, heroes: this.heroes.length }).find((i) => i.id === args[1]); if (!item || !item.ok) return false;
      this.gold -= item.cost; spend(item.needs, this.materials);
      if (item.id.startsWith('pet:')) { this.addPet(item.id.slice(4), hero.id); return true; }
      if (item.id.startsWith('pellet:')) { this.lower(Number(item.id.slice(7)), item.amount, now); return true; }
      giveTo(hero, item.id); this.mark(hero); note(hero, now, `Received ${item.name.charAt(0).toLowerCase() + item.name.slice(1)}${item.cost ? ` (${item.cost.toLocaleString('en-US')} gold)` : ''}.`);
      return true;
    }
    if (what === 'sell') {                              // the blacksmith gives half of what a weapon cost
      const w = args[1]; if (!this.built.smith || !hero.owned.includes(w) || hero.owned.length < 2) return false;
      hero.owned = hero.owned.filter((x) => x !== w); hero.weapons = hero.weapons.filter((x) => x !== w); if (!hero.weapons.length) hero.weapons = [hero.owned[0]];
      note(hero, now, `Sold their ${(WEAPONS[w] || { name: w }).name.toLowerCase()} to the blacksmith.`);
      this.gold += Math.max(5, Math.floor((levelled(w) ? levelCost(WEAPONS[w].cost, lvOf(hero, w)) : WEAPONS[w].cost) / 2)); if (hero.lv) delete hero.lv[w]; return true;      // half of what its last level cost
    }
    if (what === 'quaff') {                             // one of their own draughts, drunk here in town
      if (hero.runId || hero.haul || !hero.potions || hero.health >= 0.995) return false;
      hero.potions--; hero.health = Math.min(1, hero.health + draughtOf(this.built, hero).share); note(hero, now, 'Drank a healing draught in town.'); return true;
    }
    if (what === 'brew') {
      if (!this.built.herbs || (this.materials[BREW.item] || 0) < BREW.amount || hero.weapons.length + hero.potions >= slots) return false;
      this.materials[BREW.item] -= BREW.amount; if (!this.materials[BREW.item]) delete this.materials[BREW.item]; hero.potions++; note(hero, now, 'Had a healing draught brewed for them at the herbatorium.'); return true;
    }
    if (what === 'carry') {
      const w = args[1]; if (!hero.owned.includes(w)) return false;
      const wn = (WEAPONS[w] || { name: w }).name.toLowerCase();
      if (hero.weapons.includes(w)) { if (hero.weapons.length < 2) return false; hero.weapons = hero.weapons.filter((x) => x !== w); note(hero, now, `Was told to leave their ${wn} at home.`, 'did', 'carry:' + w); return true; }
      if (hero.weapons.length + hero.potions >= slots) return false;
      hero.weapons.push(w); note(hero, now, `Was told to take their ${wn} along.`, 'did', 'carry:' + w); return true;
    }
    if (what === 'favour') { const w = args[1]; if (!hero.weapons.includes(w)) return false; hero.weapons = [w, ...hero.weapons.filter((x) => x !== w)]; note(hero, now, `Was told to fight with their ${(WEAPONS[w] || { name: w }).name.toLowerCase()} in hand.`, 'did', 'favour'); return true; }      // the one they start with in hand
    if (what === 'reward') {                            // gold from the pot, for them
      if (hero.runId || this.gold < REWARD.cost || hero.morale >= 99.5 || rewardWait(hero, now) > 0) return false;
      this.gold -= REWARD.cost; hero.morale = Math.min(100, hero.morale + REWARD.morale); hero.rewardedAt = now; this.mark(hero); note(hero, now, `Was given ${REWARD.cost} gold as a reward. Cheered up.`); return true;
    }
    // visit: (heroId, dungeon) off to look round a settled dungeon: health mends faster there than in bed, and morale goes up a little.   visithome: (heroId) back again
    if (what === 'visit') {
      const L = Number(args[1]); if (!DUNGEONS[L] || !popOf(this, L, now).settled || hero.runId || hero.haul || hero.weary) return false;
      const d = hero.doing && hero.doing.until > now ? hero.doing : null; if (d && d.what !== 'rest' && !(d.what === 'visit' && d.where !== L)) return false;
      hero.repeat = null; hero.treat = null; hero.doing = { what: 'visit', where: L, until: now + ACTIVITIES.visit.seconds * 1000, why: 'visit', retry: null, since: now }; return true;
    }
    if (what === 'visithome') { if (!hero.doing || hero.doing.what !== 'visit') return false; pastime(hero, hero.doing, now); hero.doing = null; return true; }
    if (what === 'treat') {
      if (hero.runId || hero.haul) return false;        // time off needs them here in town
      const d = hero.doing && hero.doing.until > now ? hero.doing : null;
      if (d && d.what !== 'rest') return false;         // let them finish what they are doing
      if (args[1] === 'rest') { if (hero.morale >= 99 && hero.health >= 0.995 && (hero.tired || 0) < 1) return false; this.bed(hero, now, 100, 'treat', null); }
      else if (!this.begin(hero, args[1], now, 'treat', null)) return false;
      // what it will do for them, kept so that it can be shown: from, and to when it is over
      const A = ACTIVITIES[args[1]], abed = args[1] === 'rest', mins = (hero.doing.until - now) / 60000;
      hero.treat = { what: args[1], at: now, until: hero.doing.until, done: 0, from: { morale: hero.morale, health: hero.health }, to: {
        morale: Math.min(100, hero.morale + (abed ? MORALE.bedPerMin * mins : A.morale + (A.craft ? 2 * hero.craft : 0))), health: Math.min(1, hero.health + (abed ? HEALTH.bedPerMin : (A.health || 0) / (A.seconds / 60) + HEALTH.idlePerMin / 2) * mins) } };
      return true;
    }
    return false;
  }
  // Start a pastime: it must have its building, its price, and (for talk) someone to do it with.
  begin(hero, id, at, why, retry = null) {
    const A = ACTIVITIES[id]; if (!A || !this.built[A.at]) return false;
    if (id === 'rest') { this.bed(hero, at, calmOf(hero), why, retry); return true; }
    if (A.company && this.heroes.filter((h) => !h.runId).length < 2) return false;
    if (this.gold < (A.cost || 0)) return false;
    this.gold -= A.cost || 0;
    hero.doing = { what: id, until: at + A.seconds * 1000, why, retry, since: at };
    if (A.drunk) hero.drunkUntil = at + (A.seconds + DRUNK.seconds) * 1000;       // it stays with them a while
    if (A.heard) hero.heard = true;                                               // and loosens the tongue
    return true;
  }
  drink(hero, at, why, retry) { return this.begin(hero, 'drink', at, why, retry); }
  // The creature an adventurer would read up on: the first one, dungeon by dungeon, that they do not know yet.
  toStudy(hero) {
    for (const d of Object.values(DUNGEONS)) {
      for (const f of getLevel(d.id).floors) for (const m of f.mobs) { const k = MOBS[m.kind].like || m.kind; if ((hero.knows[k] || 0) < KNOW_AT[MOBS[k].rank === 'boss' ? 'boss' : 'normal']) return k; }
    }
    return null;
  }
  bed(hero, at, target, why, retry) {
    const minutes = Math.max(0, (target - hero.morale) / MORALE.bedPerMin, (1 - hero.health) / HEALTH.bedPerMin, hero.weary || why === 'treat' ? sleepLeft(hero) * 60 : 0);      // until spirits and body are both mended, and (sent to bed, or weary) until they are fresh
    hero.doing = { what: 'rest', until: at + minutes * 60000, why, retry, since: at };
    if (minutes > 0) hero.drunkUntil = Math.min(hero.drunkUntil, at + minutes * 60000);       // and they sleep off the drink
  }

  // ── sending someone out ──
  canSend(hero, levelId, now) {
    if (!hero || !DUNGEONS[levelId]) return { ok: false, why: 'No such place.' };
    if (hero.runId) return { ok: false, why: `${hero.name} is already out.` };
    if (hero.haul && againWhy([hero], levelId, now)) return { ok: false, why: `${hero.name} is still on the way to the pot.` };      // but they may turn round and go back down the same dungeon
    const d = hero.doing;
    if (d && d.until > now && d.what !== 'rest' && d.what !== 'visit') return { ok: false, why: `${hero.name} is busy: ${ACTIVITIES[d.what].doing.toLowerCase()}.` };
    if (hero.morale < MORALE.spent) return { ok: false, why: `${hero.name} is worn out and needs rest.` };
    if (hero.weary) { const h = sleepLeft(hero); return { ok: false, why: `${hero.name} is too tired, and must sleep for ${h >= 1 ? `${Math.ceil(h * 2) / 2} more hours` : `${Math.max(1, Math.ceil(h * 60))} more minutes`}.` }; }
    if (popOf(this, levelId, now).settled) return { ok: false, why: `${DUNGEONS[levelId].name} is settled. There are no monsters left to fight.` };
    return { ok: true, why: '' };
  }
  // own: the adventurer went back out on their own, following their plan (the player's clock keeps running)
  // withIds: others who go along. The first one leads: they set the pace, and the run ends if they fall.
  send(heroId, levelId, now, own = false, withIds = []) {
    const hero = this.hero(heroId), mates = [...new Set(withIds || [])].filter((id) => id !== heroId).map((id) => this.hero(id));
    for (const h of [hero, ...mates]) if (h) this.settle(h, now);
    if (!this.canSend(hero, levelId, now).ok || mates.some((m) => !this.canSend(m, levelId, now).ok)) return null;
    const crew = [hero, ...mates], hardNow = Math.min(this.hard[levelId] || 0, hardestOpen(this.clears[levelId], this));      // a setting chosen before they were locked away counts as Normal
    const snap = (h) => ({
      name: h.name, level: h.level, xp: h.xp, traits: h.traits, look: h.look, voice: h.voice, style: h.style, kin: h.kin, voiceKnown: !!h.last || h.heard || h.id === this.heroes[0].id,
      health: h.health, drunk: Math.max(0, (h.drunkUntil - now) / 1000), limber: h.limberUntil > now,
      kit: { ...h.kit }, worn: { ...h.worn }, tonic: h.tonic || null, mood: moodOf(h), weapons: [...h.weapons], potions: h.potions, nets: h.nets || 0, cages: h.cages || 0, lv: h.lv ? { ...h.lv } : null, draught: h.draught || 1, ...(h.hand ? { hand: h.hand } : {}), ...(h.belt ? { belt: true } : {}), heals: Math.max(1, Math.round(this.stats(h).hpMax * draughtOf(this.built, h).share)), slots: slotsOf(h), knows: { ...h.knows }, auto: h.auto, said: h.said || null,
    });
    for (const h of crew) { h.doing = null; h.treat = null; if (!own) h.tryingSince = now; if (mates.length) h.repeat = null; }      // a standing order is for someone going alone
    const rec = {
      id: this.nextId++, heroId, party: mates.map((m) => m.id), levelId, seed: (Math.floor(now) % 1000003) + heroId * 7919, startedAt: now, nudges: [],
      repeat: !!this.clears[levelId] && (this.clears[levelId].hard || 0) >= hardNow, hero: snap(hero), mates: mates.map(snap),
      ...(popOf(this, levelId, now).left > 0 ? { left: popOf(this, levelId, now).left } : {}),      // the monsters living there now: the run ends when the last of them falls
    };
    if (hardNow) rec.hard = hardNow;
    // someone going straight back down leaves what they found at the mouth, and picks it up on the way home
    for (const h of crew) if (h.haul) { h.stash = h.haul; h.haul = null; }
    const held = (id) => crew.reduce((n, h) => n + ((h.stash && h.stash.quests && h.stash.quests[id]) || 0), 0);
    const errands = questsFor(levelId, { ...this.quests, active: this.quests.active.map((e) => ({ ...e, got: e.got + held(e.id) })) }, this.runs); if (errands.length) rec.quests = errands;
    const goats = this.goats.filter((g) => goatGoes(g) && crew.some((h) => h.id === g.with)).map((g) => ({ id: g.id, name: goatOf(g.id).name, coat: goatOf(g.id).coat, health: g.health ?? 1 })); const pets = [];      // pets from the Pet shop; each eats on the way out (PETS.keep), and one that cannot be fed stays at home
    for (const p of this.pets) if (p.with && crew.some((h) => h.id === p.with) && petWell(p) && !this.petOut(p) && this.gold >= PETS[p.kind].keep) { this.gold -= PETS[p.kind].keep; pets.push({ id: p.id, name: p.name, kind: p.kind, coat: this.petCoat(p), health: p.health ?? 1, xp: p.xp || 0 }); }
    if (goats.length || pets.length) rec.goats = [...goats, ...pets];
    this.runs.push(rec); for (const h of crew) { h.runId = rec.id; h.tonic = null; }      // any tonic is drunk on the way in
    return rec;
  }
  addPet(kind, heroId) { const n = this.nextPet++, p = { id: 'p' + n, kind, name: nameFor(kind, n), with: heroId, health: 1, xp: 0 }; if (kind === 'goat') p.coat = 'goat' + (1 + (n % 6)); this.pets.push(p); return p; }
  petCoat(p) { return p.kind === 'goat' ? p.coat || 'goat1' : 'pet_' + p.kind; }
  petOut(p) { return this.runs.some((r) => (r.goats || []).some((q) => q.id === p.id)); }
  // A nudge the player gave, noted by the step of the run it landed on, so it replays exactly.
  nudge(runId, step, kind) {
    const rec = this.run(runId); if (!rec) return false;
    rec.nudges.push({ step, kind }); rec.nudges.sort((a, b) => a.step - b.step);
    this.sims.delete(runId);                 // work the run out afresh with the nudge in place
    return true;
  }

  // ── working out where a run has got to ──
  static play(rec, seconds, from) {
    const sim = from || { run: new DungeonRun(getLevel(rec.levelId), rec.hero, rec.seed, runOptions(rec)), step: 0 };
    while (!sim.run.finished && (sim.step + 1) * TICK <= seconds) {
      for (const n of rec.nudges) if (n.step === sim.step) sim.run.nudge(n.kind);
      sim.run.tick(); sim.step++; sim.run.drain();
    }
    return sim;
  }
  // ── defences (rules in game/defences.js) ──
  // Bring a dungeon's defences up to a moment: pay the guards for the time that has gone (they leave if the pot runs dry),
  // take the gold the traps made, and store the monsters as they stand now, so a later change starts a fresh stretch.
  mind(id, now) {
    const p = this.pop[id], d = (this.defs || {})[id]; if (!p || !d) return;
    const at = Math.max(now, p.at), r = span(this, id, p, at, DUNGEONS[id].pop, creepHours(id));
    if (d.guards) { d.owe = (d.owe || 0) + r.wage; const due = Math.min(this.gold, Math.floor(d.owe)); this.gold -= due; d.owe -= due; if (r.quit) { d.guards = null; d.left = r.quit; d.owe = 0; } }
    if (r.gold) { d.coin = (d.coin || 0) + r.gold; const whole = Math.floor(d.coin); this.gold += whole; d.coin -= whole; }
    this.pop[id] = { ...p, n: r.n, at };
  }
  mindAll(now) { for (const id of Object.keys(this.defs || {})) { const d = this.defs[id]; if (d.guards || d.traps) this.mind(id, now); } }
  // defend: (kind, dungeon) buy it for a dungeon that has been settled: tower, gate, fort, trap, guards (hire), dismiss (guards go)
  defend(kind, id, now) {
    const L = DUNGEONS[id], p = this.pop[id]; if (!L || !p || !p.once) return false;
    this.defs ||= {}; const d = this.defs[id] ||= {}; this.mind(id, now); const have = defOf(this, id);
    if (kind === 'dismiss') { if (!have.guards) return false; d.guards = null; d.owe = 0; return true; }
    if (kind === 'guards') { if (have.guards || this.gold < wageOf(id)) return false; d.guards = { since: now }; d.left = 0; return true; }
    const cost = DEF[kind] && kind !== 'guards' ? priceOf(kind, id) : 0;
    if (!cost || this.gold < cost || (kind === 'tower' && have.tower) || (kind === 'gate' && have.gate) || (kind === 'fort' && (have.fort || !have.gate)) || (kind === 'trap' && have.traps >= TRAP.max)) return false;
    this.gold -= cost; if (kind === 'trap') d.traps = have.traps + 1; else d[kind] = 1; return true;
  }
  // Bring every run, and everyone at the tavern, up to the present. Returns the runs that finished since last time.
  advance(now) {
    { const dt = Math.max(0, now - (this.worksAt ?? now)) / 1000; this.worksAt = now;      // what is being built gets nearer done, and is finished when nothing is left to do
      for (const [id, w] of Object.entries(this.works || {})) { w.left -= dt; if (w.left <= 0) this.raise(id, w, now); } }
    for (const g of this.goats) { if (!this.runs.some((r) => (r.goats || []).some((q) => q.id === g.id))) g.health = Math.min(1, (g.health ?? 1) + GRAZE.perMin * Math.max(0, now - (g.grazed ?? now)) / 60000); g.grazed = now; }      // grazing
    for (const p of this.pets) { if (!this.petOut(p)) p.health = Math.min(1, (p.health ?? 1) + PET_REST.perMin * Math.max(0, now - (p.grazed ?? now)) / 60000); p.grazed = now; }      // pets rest at home
    useWords(this.settings);           // any changes to the dialogue, before anybody speaks
    const done = [];
    for (let again = true, guard = 0; again && guard < 20000; guard++) {      // someone on repeat may fit in many trips
      again = false;
      for (const rec of [...this.runs]) {
        const sim = Game.play(rec, (now - rec.startedAt) / 1000, this.sims.get(rec.id));
        this.sims.set(rec.id, sim);
        const h = sim.run.hero;
        const floors = sim.run.level.floors.length, stops = Math.max(1, sim.run.floor.stops.length);
        rec.status = { t: sim.run.t, hp: h.hp, hpMax: h.hpMax, state: h.state, floor: sim.run.floorIndex + 1, floors, progress: (sim.run.floorIndex + Math.min(1, sim.run.stopAt / stops)) / floors, mates: sim.run.mates.map((c) => ({ hp: c.hp, hpMax: c.hpMax, out: c.out })), kills: sim.run.stats.kills || 0 };      // progress: how far through the whole dungeon
        sim.run.mates.forEach((c, i) => { if (c.out && !(rec.gone || []).includes(rec.party[i])) this.leave(rec, i, c, rec.startedAt + (c.outAt ?? sim.run.t) * 1000); });      // whoever dropped out is home already
        if (sim.run.finished) { done.push(this.finish(rec, sim.run.result, rec.startedAt + sim.run.t * 1000)); again = true; }
      }
      for (const hero of this.heroes) if (this.settle(hero, now)) again = true;
    }
    for (const hero of this.heroes) antics(hero, this.built, now);      // what they get up to at home, for their record (antics.js)
    tickVillagers(this, now);          // families move into what is settled, and out of what is overrun
    this.mindAll(now);                 // wages and traps, also for the time the game was closed
    advanceFolk(this, now);            // gardens, wild animals, wages and paint in settled dungeons (game/folk.js)
    this.lastSeen = now;
    return done;
  }
  // Bring one adventurer's morale and whatever they are doing at the tavern up to a moment.
  // Returns true if they set off on a run of their own accord.
  settle(hero, now) {
    let left = false;
    hero.moraleAt ??= now;
    for (let guard = 0; hero.moraleAt < now && !hero.runId && guard < 200; guard++) {
      if (hero.haul) {                                    // still on the trail home: nothing mends and nothing counts until it is in the pot
        if (now < hero.haul.until) { hero.moraleAt = now; break; }
        hero.moraleAt = Math.max(hero.moraleAt, hero.haul.until); this.bank(hero); continue;
      }
      if (hero.doing && hero.doing.what === 'visit' && !popOf(this, hero.doing.where, now).settled) { pastime(hero, hero.doing, hero.moraleAt); hero.doing = null; }      // the monsters came back: everybody out
      const d = hero.doing, t = hero.moraleAt;
      if (d) {
        const end = Math.max(t, Math.min(now, d.until));
        const A = ACTIVITIES[d.what] || ACTIVITIES.rest, abed = d.what === 'rest', mins = (end - t) / 60000;
        hero.morale = Math.min(100, hero.morale + (abed ? MORALE.bedPerMin : (A.morale + (A.craft ? 2 * hero.craft : 0)) / (A.seconds / 60)) * mins);
        hero.health = Math.min(1, hero.health + (abed ? HEALTH.bedPerMin : (A.health || 0) / (A.seconds / 60) + HEALTH.idlePerMin / 2) * mins);
        hero.moraleAt = end; this.mark(hero);
        if (abed) { hero.tired = Math.max(0, (hero.tired || 0) - mins / 60 * 100 / sleepNeed(hero)); if (hero.tired <= 0.01) { hero.tired = 0; hero.weary = false; } }      // sleep takes the tiredness off
        if (now >= d.until) left = this.onward(hero, d, end) || left;
      } else {
        // nothing to do: spirits drift back towards where this one usually sits
        const gap = calmOf(hero) - hero.morale;
        hero.morale += Math.sign(gap) * Math.min(Math.abs(gap), MORALE.driftPerMin * (now - t) / 60000);
        hero.health = Math.min(1, hero.health + HEALTH.idlePerMin * (now - t) / 60000);
        hero.moraleAt = now; this.mark(hero);
        if (hero.morale < MORALE.spent) this.recover(hero, now, null);       // worn out, and nobody told them to rest: they see to it themselves
        else if (hero.weary) this.sleepOff(hero, now);                         // too tired to stand: to bed
      }
    }
    return left;
  }
  // Tip what they carried home into the pot. Only now is it the town's to spend.
  bank(hero) {
    const h = hero.haul; hero.haul = null; if (!h) return;
    this.gold += h.gold || 0; this.gems += h.gems || 0;
    for (const [id, n] of Object.entries(h.quests || {})) { const e = this.quests.active.find((q) => q.id === id); if (e) e.got = Math.min(QUESTS[id].n, e.got + n); }      // ready to be handed in once it is home
    for (const [k, v] of Object.entries(h.materials || {})) this.materials[k] = (this.materials[k] || 0) + v;
    for (const [k, v] of Object.entries(h.caught || {})) { const c = (this.caught[k] ||= { n: 0, gold: 0 }); c.n += v.n; c.gold += v.gold; }      // caged monsters wait at the hunter's to be sold
    hero.banked = { gold: h.gold || 0, at: h.until };
  }
  mark(hero) { if (hero.morale < MORALE.low) hero.shaken = true; else if (hero.morale >= MORALE.steady) hero.shaken = false; }
  // Worn out: a drink if the purse allows, then bed.
  recover(hero, at, retry) { if (!this.drink(hero, at, 'recover', retry)) this.bed(hero, at, MORALE.steady + 2, 'recover', retry); }
  // What an adventurer does when they finish resting or drinking. Returns true if they went back out.
  onward(hero, d, at) {
    hero.doing = null;
    pastime(hero, d, at);      // into their diary (antics.js)
    if (hero.treat && d.why === 'treat' && !hero.treat.done) { hero.treat.done = at; hero.treat.to = { morale: hero.morale, health: hero.health }; }
    const A = ACTIVITIES[d.what];                             // what the pastime leaves them with
    if (A && d.what !== 'rest') {
      if (A.limber) hero.limberUntil = at + A.limber * 1000;
      if (A.craft) hero.craft = Math.min(5, (hero.craft || 0) + 1);
      if (A.learn) { const k = this.toStudy(hero); if (k) { hero.knows[k] = (hero.knows[k] || 0) + A.learn; hero.read = k; } }
    }
    if (d.why === 'mend') {                                 // fit again: back out on the standing order
      if (hero.repeat && hero.morale < MORALE.spent) { this.recover(hero, at, hero.repeat); return false; }
      if (hero.repeat && this.send(hero.id, hero.repeat, at, true)) return true;
      hero.repeat = null; return false;
    }
    const plan = hero.plan || { fall: 'rest' };
    const open = d.retry && (hero.repeat === d.retry || (plan.fall === 'retry' && at - (hero.tryingSince ?? at) < plan.minutes * 60000));      // on a standing order, or still inside the time they were told to keep trying
    if (d.why === 'recover' && d.what === 'drink') { this.bed(hero, at, MORALE.steady + 2, 'recover', d.retry); return false; }
    if (d.why === 'patch' && hero.morale < MORALE.spent) { this.recover(hero, at, d.retry); return false; }
    if (d.why === 'patch' && open && hero.morale < MORALE.steady) { this.bed(hero, at, MORALE.steady, 'recover', d.retry); return false; }      // rest until they can keep going
    if ((d.why === 'patch' || d.why === 'recover') && open && this.send(hero.id, d.retry, at, true)) return true;
    if (d.why === 'recover' && d.retry && hero.repeat === d.retry) hero.repeat = null;      // could not go back after all
    if (d.why === 'patch') {
      hero.repeat = null;                                   // could not go back: the standing order ends
      const wants = plan.fall === 'drink' ? 'drink' : plan.fall === 'do' ? plan.activity : null;
      if (wants && this.begin(hero, wants, at, 'plan', null)) return false;
      if (hero.morale < calmOf(hero)) this.bed(hero, at, calmOf(hero), 'plan', null);
    }
    return false;
  }
  // Take monsters off a dungeon's count, at once (pellets) or when a run ends (kills). Returns true if that settled it.
  lower(L, n, at) {
    this.mind(L, at);                                     // wages and traps up to now, under whatever defences stand
    at = Math.max(at, (this.pop[L] || {}).at || 0);      // runs can end out of order: the count never goes back in time
    const was = popOf(this, L, at), gone = was.n - n < 1, left = gone ? 0 : was.n - n, settledNow = !was.settled && gone;      // less than one monster is none: a few creep back while a run is going on
    this.pop[L] = { n: left, at, settled: was.settled || settledNow, ...(was.once || settledNow ? { once: true } : {}) };
    return settledNow;
  }
  // Which of a run's kills were catches: each net and empty cage carried (as they were when the run began) turns one beaten monster
  // into a catch, the dearest kinds first. Nothing is caught if the leader was carried home. One entry for each of the crew.
  catches(rec, result, crew) {
    const out = crew.map(() => null); if (result.kind === 'failed' || !result.killed) return out;
    const snaps = [rec.hero, ...(rec.mates || [])], pay = (HARD[rec.hard || 0] || HARD[0]).pay;
    const kinds = Object.entries(result.killed).flatMap(([k, n]) => Array(n).fill(k)).filter((k) => MOBS[k]).sort((a, b) => MOBS[b].gold - MOBS[a].gold || (a < b ? -1 : 1));
    crew.forEach((hero, i) => {
      const me = i ? (result.mates || [])[i - 1] : result.hero, s = snaps[i] || {}; if (!hero || (i && me && me.out)) return;
      for (let n = Math.min(s.nets || 0, s.cages || 0); n > 0 && kinds.length; n--) {
        const k = kinds.shift(), t = (out[i] ||= { n: 0, kinds: {} }), c = (t.kinds[k] ||= { n: 0, gold: 0 }); t.n++; c.n++; c.gold += catchWorth(MOBS[k].gold, pay);
      }
    });
    return out;
  }
  // A run is over. Nothing is in the pot yet: each one who went carries their share back along the
  // trail (hero.haul), and it counts when they tip it in. Whatever they do next starts after that.
  // A companion who lost all their health leaves the party there and then: carried home and put to bed, with what they
  // learned and the experience they had earned, but no share of what the others go on to find.
  leave(rec, i, c, at) {
    const hero = this.hero(rec.party[i]); rec.gone = [...(rec.gone || []), rec.party[i]]; if (!hero || hero.runId !== rec.id) return;
    hero.level = c.level; hero.xp = c.xp; hero.runId = null; hero.potions = Math.max(0, hero.potions - (c.potionsUsed || 0)); hero.health = HEALTH.carried;
    for (const [k, v] of Object.entries(c.learned || {})) hero.knows[k] = (hero.knows[k] || 0) + v;
    const change = moraleChange(hero, { kind: 'failed', hero: { levelsGained: c.levels || 0 } }, false);
    hero.morale = Math.max(0, Math.min(100, hero.morale + change)); hero.moraleAt = at; this.mark(hero);
    hero.last = { runId: rec.id, levelId: rec.levelId, kind: 'failed', letter: null, at, morale: change, left: null, nowKnown: [], together: true };
    noteRun(hero, { at: Math.round(at), levelId: rec.levelId, kind: 'failed', letter: null, gold: 0, gems: 0, materials: {}, together: true });      // dropped out: a failed job in their record
    hero.haul = hero.stash ? { gold: 0, gems: 0, ...hero.stash, materials: { ...(hero.stash.materials || {}) }, from: rec.levelId, since: at, until: at } : null; hero.stash = null;      // what they left at the mouth last time still comes home
    hero.banked = null; hero.repeat = null; hero.doing = { what: 'rest', until: at + PATCH_UP * 1000, why: 'patch', retry: null, since: at };
    this.tire(hero, c.outAt || 0); if (hero.weary) this.sleepOff(hero, at);
  }
  finish(rec, result, at) {
    const L = result.level.id, ids = [rec.heroId, ...(rec.party || [])], crew = ids.map((id) => ((rec.gone || []).includes(id) ? null : this.hero(id))), walk = (DUNGEONS[L].walk || 20) * 1000, solo = ids.length === 1;
    let fame = 0, first = false;
    if (result.kind === 'won') {
      const c = this.clears[L] || (this.clears[L] = { best: null, count: 0, lastTime: 0, bestTime: Infinity });
      first = c.count === 0 || (rec.hard || 0) > (c.hard || 0);
      if (rec.hard) c.hard = Math.max(c.hard || 0, rec.hard);
      fame = FAME[result.letter] * (first ? 2 : 1) * (1 + (rec.hard || 0));
      c.count++; c.lastTime = Math.round(result.time); c.bestTime = Math.min(c.bestTime ?? Infinity, c.lastTime);
      if (!c.best || result.total > c.best.total) c.best = { letter: result.letter, total: result.total };
    }
    this.fame += fame;
    for (const r of result.goats || []) { const pt = this.pets.find((q) => q.id === r.id); if (pt) { pt.health = r.out ? PET_REST.home : r.health; pt.grazed = at; pt.xp = (pt.xp || 0) + (result.kind === 'won' ? PET_XP.win : PET_XP.run); continue; } const g = this.goats.find((q) => q.id === r.id); if (g) { g.fed = Math.max(0, g.fed - GOAT.trip - (r.out ? GOAT.hurt : 0)); g.health = r.out ? GRAZE.home : r.health; g.grazed = at; } }      // hungry work, and they come home as hurt as they were
    this.runs = this.runs.filter((r) => r.id !== rec.id); this.sims.delete(rec.id);
    const settledNow = this.lower(L, result.kills || 0, at), took = this.catches(rec, result, crew);      // fewer monsters live there now; some of the beaten ones may be caught
    if (this.closed && at > this.closed.from && at <= this.closed.to) { result.loot.gold = Math.floor(result.loot.gold * AWAY_PAY); result.halfPay = true; }      // nobody was watching: a share of the pay (AWAY_PAY)
    const there = crew.filter(Boolean).length || 1, each = Math.floor(result.loot.gold / there);
    let again = false, morale = 0, given = 0;
    crew.forEach((hero, i) => {
      if (!hero) return;
      const lead = i === 0, me = lead ? result.hero : (result.mates || [])[i - 1] || result.hero, fell = lead ? result.kind === 'failed' : !!me.out;
      const kind = fell ? 'failed' : result.kind === 'failed' ? 'retreat' : result.kind;      // someone who walked out of a lost run was not carried
      hero.level = me.level; hero.xp = me.xp; hero.runId = null; this.tire(hero, result.time || 0);
      hero.potions = Math.max(0, hero.potions - ((lead ? result.potionsUsed : me.potionsUsed) || 0));      // any bought while they were out are waiting for them
      if (lead && result.hero.auto !== undefined) hero.auto = result.hero.auto;
      if (lead && result.said) hero.said = result.said;
      hero.health = fell ? HEALTH.carried : Math.max(0.05, Math.min(1, me.hp / me.hpMax));      // they come home as hurt as they ended
      for (const [k, v] of Object.entries((lead ? result.learned : me.learned) || {})) hero.knows[k] = (hero.knows[k] || 0) + v;      // what they learned about the creatures stays with them
      const change = moraleChange(hero, { kind, hero: { levelsGained: me.levelsGained } }, first);
      hero.morale = Math.max(0, Math.min(100, hero.morale + change)); hero.moraleAt = at; this.mark(hero);
      hero.last = { runId: rec.id, levelId: L, kind, letter: result.letter, at, morale: change, left: lead ? result.left || null : null, nowKnown: lead ? result.nowKnown || [] : [], together: !solo };
      const gold = lead ? result.loot.gold - each * (there - 1) : each; given += gold;
      hero.haul = { gold, gems: lead ? result.loot.gems : 0, materials: lead ? { ...result.loot.materials } : {}, from: L, since: at, until: at + walk };
      if (lead && result.quests) { const got = Object.fromEntries(result.quests.filter((q) => q.got).map((q) => [q.id, q.got])); if (Object.keys(got).length) hero.haul.quests = got; }
      if (hero.stash) {                                     // and what was left at the mouth the last time
        const s = hero.stash, add = (to, from) => { for (const [k, v] of Object.entries(from || {})) to[k] = (to[k] || 0) + v; return to; }; hero.stash = null;
        hero.haul.gold += s.gold || 0; hero.haul.gems += s.gems || 0; add(hero.haul.materials, s.materials); if (s.quests) hero.haul.quests = add(hero.haul.quests || {}, s.quests);
        for (const [k, v] of Object.entries(s.caught || {})) { const t = (hero.haul.caught ||= {}); t[k] = { n: (t[k] ? t[k].n : 0) + v.n, gold: (t[k] ? t[k].gold : 0) + v.gold }; }
      }
      if (took[i]) { hero.nets = Math.max(0, (hero.nets || 0) - took[i].n); hero.cages = Math.max(0, (hero.cages || 0) - took[i].n); hero.haul.caught = took[i].kinds; }
      { const H = hero.haul; noteRun(hero, { at: Math.round(at), levelId: L, kind, letter: result.letter || null, gold: H.gold, gems: H.gems, materials: { ...H.materials }, ...(H.caught ? { caught: H.caught } : {}), ...(H.quests ? { quests: { ...H.quests } } : {}), ...(solo ? {} : { together: true }) }); }      // their record, and their value
      hero.banked = null;
      if (fell) hero.doing = { what: 'rest', until: at + walk + PATCH_UP * 1000, why: 'patch', retry: solo ? L : null, since: at + walk };
      else if (solo && hero.repeat && (result.kind === 'won' || result.kind === 'retreat')) {     // a standing order: rest until fit, then out again
        const wait = Math.max(REST_BETWEEN_REPEATS, (HEALTH.fit - hero.health) / HEALTH.bedPerMin * 60);
        hero.doing = { what: 'rest', until: at + walk + wait * 1000, why: 'mend', retry: hero.repeat, since: at + walk }; hero.tryingSince = at; again = true;
      }
      else hero.repeat = null;
      if (hero.weary) { this.sleepOff(hero, at + walk, solo && result.kind === 'won' ? hero.repeat || null : null); if (!hero.repeat) again = again && false; }      // a full bar: nothing more until they have slept
      if (lead) morale = change;
    });
    if (!crew.some(Boolean)) { this.gold += result.loot.gold; this.gems += result.loot.gems; }      // nobody left to carry it: it is found at the door
    const errands = (result.quests || []).filter((q) => q.got >= q.n).map((q) => q.title);
    const names = crew.filter(Boolean).map((h) => h.name);
    return { runId: rec.id, heroId: rec.heroId, heroName: names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : rec.hero.name, levelName: result.level.name, kind: result.kind, letter: result.letter, gold: result.loot.gold, fame, at,
      level: result.hero.level, levelUp: result.hero.levelsGained > 0, again, morale, ...(took.some(Boolean) ? { caught: took.reduce((a, t) => a + (t ? t.n : 0), 0) } : {}), ...(result.halfPay ? { halfPay: true } : {}), ...(settledNow ? { settled: true } : {}), ...(errands.length ? { quests: errands } : {}) };
  }
}

// A new game in place of this one. What was chosen in Settings stays as it was.
export function startOver(old, now) {
  const fresh = new Game(null, now), { toldFirst, ...kept } = (old && old.settings) || {};
  Object.assign(fresh.settings, kept); return fresh;
}
