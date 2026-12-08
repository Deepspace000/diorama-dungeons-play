// The whole game outside a single run: who you have hired, what you own, and who is out where.
// No drawing and no windows here, so it can be tested on its own.
//
// A run is never "played" by the window that shows it. It is fully decided by its level, the
// adventurer, a seed and any nudges, so anyone can work out where it has got to from the time
// it started. That is what lets a run carry on with its window closed, or with the game closed.
// What adventurers do between runs (rest, drink, head back out) is worked out from the clock in
// the same way, so a whole evening of it can be caught up in one go.
import { DungeonRun, TICK, heroStats, heroPower } from '../sim/run.js';
import { DUNGEONS, getLevel } from '../levels.js';
import { VOICES } from '../sim/barks.js';
import { WEAPONS, PACKS, KIT, POTION, STYLES, CAST, NAMES, KIN, DRUNK, KNOW_AT, kitCap } from '../sim/gear.js';
import { MOBS } from '../sim/run.js';
import { BUILDINGS, ACTIVITIES, BREW, findsWorth, describe } from './buildings.js';

export const HIRE_COST = 80;               // a typical price; each poster names its own
export const LOOKS = CAST.length - 1;      // how many different-looking adventurers there are sprites for
export const BEDS = 2;                       // a tiny tavern sleeps two
export const AWAY_CAP = 8 * 3600;            // runs make at most this many seconds of progress while the game is closed
const PATCH_UP = 90;                         // seconds of bandaging after being carried home
const TRAITS = ['Kind', 'Curious', 'Hasty', 'Sturdy'];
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
export const isDrunk = (hero, now) => (hero.drunkUntil || 0) > now;
// The kind of talker they are colours how hard a fall hits and where their spirits settle.
const FALL_FEEL = { optimistic: 0.7, angry: 0.75, rigid: 0.85, dark: 0.9, scared: 1.25, depressed: 1.15, neurotic: 1.15 };
const CALM_AT = { optimistic: 78, depressed: 60 };
const calmOf = (hero) => (CALM_AT[hero.voice] ?? MORALE.calm) + 2 * (hero.craft || 0);      // a restful skill, practised, leaves them calmer for good
// What their morale does to their health and attack on a run, as a share.
export function moodOf(hero) { const m = hero.morale ?? MORALE.start; return m < MORALE.spent ? -0.25 : hero.shaken ? -0.12 : m >= MORALE.well ? 0.05 : 0; }
export function moodWord(hero) { const m = hero.morale ?? MORALE.start; return m < MORALE.spent ? 'Worn out' : hero.shaken ? 'Shaken' : m >= MORALE.well ? 'High spirits' : m >= MORALE.steady ? 'Steady' : 'Uneasy'; }
// How a run's ending moves morale.
export function moraleChange(hero, result, firstClear) {
  if (result.kind === 'failed') return Math.round(MORALE.fall * (FALL_FEEL[hero.voice] ?? 1) * ((STYLES[hero.style] || {}).fallFeel ?? 1) * ((KIN[hero.kin] || {}).fallFeel ?? 1));
  if (result.kind === 'retreat') return MORALE.calledBack;
  return (firstClear ? MORALE.firstClear : MORALE.win) + (result.hero.levelsGained > 0 ? MORALE.levelUp : 0);
}

// ── what to do when a run goes badly, with nobody there to ask ──
// Rest, any pastime the town has a building for, or patch up and go straight back for a while.
export function plansFor(built = { tavern: true }) {
  const out = [{ fall: 'rest', label: 'Rest', hint: 'To bed until their spirits are back.' }];
  for (const [id, A] of Object.entries(ACTIVITIES)) if (id !== 'rest' && !A.company && built[A.at]) out.push({ fall: 'do', activity: id, label: A.name, hint: `${A.name}${A.cost ? ` (${A.cost} gold)` : ''}, then wait for you.` });
  for (const [minutes, words] of [[15, '15 min'], [60, '1 hour'], [240, '4 hours']]) out.push({ fall: 'retry', minutes, label: `Try again for ${words}`, hint: `Patch up and go straight back, for ${words === '15 min' ? 'a quarter of an hour' : words === '1 hour' ? 'an hour' : 'four hours'}.` });
  return out;
}
export const PLANS = plansFor();
export const planIndex = (hero, built) => { const p = hero.plan || {}; return Math.max(0, plansFor(built).findIndex((q) => q.fall === p.fall && (q.minutes || 0) === (p.minutes || 0) && (q.activity || '') === (p.activity || ''))); };

// ── the shop (the innkeeper's back shelf, until there is a smith) ──
// Everything an adventurer could be bought right now, with its price and whether it can be had.
// The innkeeper sells the first step of each kind of kit, a satchel and draughts. Anything better
// needs the building that makes it.
export function shopList(hero, gold, built = { tavern: true }) {
  const out = [], kit = hero.kit || {}, cap = kitCap(hero.level), pack = PACKS[hero.pack || 0], carried = hero.weapons.length + (hero.potions || 0);
  const add = (id, name, gives, cost, why) => out.push({ id, name, gives, cost, ok: !why && gold >= cost, why: why || (gold < cost ? `Needs ${cost} gold` : '') });
  const wants = (id) => (built[id] ? '' : `Needs ${/^[aeiou]/i.test(BUILDINGS[id].name) ? 'an' : 'a'} ${BUILDINGS[id].name.toLowerCase()}`);
  for (const k of ['atk', 'hp', 'def']) {
    const step = kit[k] || 0;
    add('kit:' + k, `${KIT[k].name} ${'I'.repeat(step + 1)}`, KIT[k].gives, KIT[k].costs[Math.min(step, KIT[k].costs.length - 1)], step >= cap ? `Needs level ${hero.level + 1}` : step >= 1 ? wants(k === 'atk' ? 'smith' : 'armourer') : '');
  }
  for (const [id, w] of Object.entries(WEAPONS)) if (!hero.owned.includes(id)) add('weapon:' + id, w.name, `deals ${w.blow} blows`, w.cost, wants('smith'));
  add('potion', POTION.name, `heals ${POTION.heals}, takes a slot`, built.herbs ? 12 : POTION.cost, carried >= pack.slots ? 'Pack is full' : '');
  const next = PACKS[(hero.pack || 0) + 1];
  if (next) add('pack', next.name, `${next.slots} slots (now ${pack.slots})`, next.cost, (hero.pack || 0) >= 1 ? wants('trader') : '');
  return out;
}

export function levelName(id) { return DUNGEONS[id] ? DUNGEONS[id].name : 'somewhere'; }
// Several returns boiled down to one line per adventurer, for the "while you were away" notice.
export function summarise(done) {
  const by = new Map();
  for (const d of done) {
    const s = by.get(d.heroId) || { heroName: d.heroName, levelName: d.levelName, trips: 0, gold: 0, fame: 0, best: null, failed: 0, level: d.level, levelUp: false };
    s.trips++; s.gold += d.gold; s.fame += d.fame; s.level = d.level; s.levelUp = s.levelUp || d.levelUp; s.levelName = d.levelName;
    if (d.kind === 'failed') s.failed++;
    if (d.kind === 'won' && (!s.best || 'SABCD'.indexOf(d.letter) < 'SABCD'.indexOf(s.best))) s.best = d.letter;
    by.set(d.heroId, s);
  }
  return [...by.values()];
}

export class Game {
  constructor(save, now) {
    const s = save && save.version === 2 ? save : Game.fromOldSave(save);
    Object.assign(this, { gold: 0, gems: 0, fame: 0, materials: {}, heroes: [], runs: [], clears: {}, built: { tavern: true }, nextId: 1, away: [], settings: { nudges: true, notify: null, muted: false }, lastSeen: now }, s);
    this.sims = new Map();                   // run id → the worked-out run so far (not saved)
    for (const h of this.heroes) Game.fit(h, now);
    if (!this.offers) this.offers = [];
    this.fillOffers(now);
    // time away from the game counts, but only up to a limit
    const gone = (now - this.lastSeen) / 1000;
    if (gone > AWAY_CAP) {
      const shift = (gone - AWAY_CAP) * 1000;
      for (const r of this.runs) r.startedAt += shift;
      for (const h of this.heroes) { h.moraleAt += shift; if (h.doing) h.doing.until += shift; if (h.tryingSince) h.tryingSince += shift; }
    }
    this.lastSeen = now;
  }
  // Give an adventurer from an older save everything a newer one has.
  static fit(h, now) {
    if (!VOICES[h.voice]) h.voice = VOICE_NAMES[nameNumber(h.name) % VOICE_NAMES.length];
    h.kin ??= (CAST[h.look] || {}).kin || null;
    if (!STYLES[h.style]) h.style = STYLE_NAMES[nameNumber(h.name + ' at work') % STYLE_NAMES.length];
    h.kit ||= {}; h.owned ||= ['sword']; h.weapons ||= ['sword']; h.potions ||= 0; h.pack ||= 0; h.knows ||= {};
    h.health ??= 1; h.drunkUntil ??= 0; h.heard ??= false; h.craft ??= 0; h.limberUntil ??= 0;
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
  toJSON() { const { sims, ...rest } = this; return { version: 2, ...rest }; }
  hero(id) { return this.heroes.find((h) => h.id === id); }
  run(id) { return this.runs.find((r) => r.id === id); }

  // ── adventurers ──
  addHero(name, opts = {}) {
    const hero = Game.fit({ id: this.nextId++, name, look: opts.look || 1, traits: opts.traits || ['Kind', 'Curious'], voice: opts.voice || VOICE_NAMES[nameNumber(name) % VOICE_NAMES.length], style: opts.style, level: 1, xp: 0, runId: null, repeat: null, last: null, doing: null }, opts.now ?? this.lastSeen);
    this.heroes.push(hero); return hero;
  }
  // Three adventurers looking for work, each with a poster on the tavern's notice board.
  // What kind of talker each one is stays unsaid; the wording of the poster gives it away.
  fillOffers(now) {
    let k = (Math.floor(now) % 9973) + this.offers.length * 131 + this.nextId * 17;
    const pick = (list) => list[(k = (k * 31 + 7) % 9973) % list.length];
    const taken = (key) => [...this.heroes, ...this.offers].map((p) => p[key]);
    for (let guard = 0; this.offers.length < 3 && guard < 50; guard++) {
      const voices = VOICE_NAMES.filter((v) => !taken('voice').includes(v));
      const looks = Array.from({ length: LOOKS - 1 }, (_, i) => i + 2).filter((l) => !taken('look').includes(l));      // the first look belongs to the adventurer you start with
      const look = pick(looks.length ? looks : [2, 3, 4, 5, 6]), kin = KIN[CAST[look].kin], pool = NAMES[CAST[look].names], names = pool.filter((n) => !taken('name').includes(n));
      let a = (kin && kin.trait) || pick(TRAITS), b = pick(TRAITS); while (b === a) b = pick(TRAITS);      // an orc is always sturdy, a goblin always quick
      const cost = 60 + ([a, b].includes('Sturdy') ? 15 : 0) + ([a, b].includes('Hasty') ? 15 : 0) + pick([0, 5, 10, 15]);
      this.offers.push({ id: this.nextId++, name: pick(names.length ? names : pool), look, kin: CAST[look].kin || null, traits: [a, b], voice: pick(voices.length ? voices : VOICE_NAMES), style: pick(STYLE_NAMES), cost, pitch: pick([0, 1]) });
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
    const hero = this.addHero(offer.name, { look: offer.look, traits: offer.traits, voice: offer.voice, style: offer.style, now });
    this.fillOffers(now);                    // a new poster goes up in the gap
    return hero;
  }
  beds() { return BEDS + (this.built.loft ? 2 : 0); }
  power(hero) { return heroPower({ ...hero, mood: moodOf(hero) }); }
  stats(hero) { return heroStats(hero.level, hero.traits, hero.kit, moodOf(hero)); }

  // ── things the player does for an adventurer at the tavern ──
  // build: (building id)   sellfinds: () everything gathered goes to the trader
  // buy: (heroId, item from shopList)   sell: (heroId, weapon)   brew: (heroId) a draught from glowcaps
  // carry: (heroId, weapon) takes it along or leaves it behind   favour: (heroId, weapon) the one in hand
  // plan: (heroId, index into plansFor)   auto: (heroId) whether they manage their own pack
  // treat: (heroId, a pastime from ACTIVITIES)
  act(what, args, now) {
    if (what === 'build') { const B = BUILDINGS[args[0]]; if (!B || this.built[args[0]] || this.gold < B.cost) return false; this.gold -= B.cost; this.built[args[0]] = true; return true; }
    if (what === 'sellfinds') { const sum = findsWorth(this.materials); if (!this.built.trader || !sum) return false; this.gold += sum; this.materials = {}; return sum; }
    const hero = this.hero(args[0]); if (!hero) return false;
    this.settle(hero, now);
    if (what === 'plan') { const p = plansFor(this.built)[args[1]]; if (!p) return false; hero.plan = { fall: p.fall, ...(p.minutes ? { minutes: p.minutes } : {}), ...(p.activity ? { activity: p.activity } : {}) }; return true; }
    if (what === 'auto') { hero.auto = !hero.auto; return true; }
    const slots = PACKS[hero.pack].slots;
    if (what === 'buy') {
      const item = shopList(hero, this.gold, this.built).find((i) => i.id === args[1]); if (!item || !item.ok) return false;
      this.gold -= item.cost;
      const [kind, name] = item.id.split(':');
      if (kind === 'kit') hero.kit[name] = (hero.kit[name] || 0) + 1;
      else if (kind === 'weapon') { hero.owned.push(name); if (hero.weapons.length + hero.potions < slots) hero.weapons.push(name); }
      else if (kind === 'potion') hero.potions++;
      else if (kind === 'pack') hero.pack++;
      return true;
    }
    if (what === 'sell') {                              // the blacksmith gives half of what a weapon cost
      const w = args[1]; if (!this.built.smith || !hero.owned.includes(w) || hero.owned.length < 2) return false;
      hero.owned = hero.owned.filter((x) => x !== w); hero.weapons = hero.weapons.filter((x) => x !== w); if (!hero.weapons.length) hero.weapons = [hero.owned[0]];
      this.gold += Math.max(5, Math.floor(WEAPONS[w].cost / 2)); return true;
    }
    if (what === 'quaff') {                             // one of their own draughts, drunk here in town
      if (hero.runId || !hero.potions || hero.health >= 0.995) return false;
      hero.potions--; hero.health = Math.min(1, hero.health + POTION.heals / this.stats(hero).hpMax); return true;
    }
    if (what === 'brew') {
      if (!this.built.herbs || (this.materials[BREW.item] || 0) < BREW.amount || hero.weapons.length + hero.potions >= slots) return false;
      this.materials[BREW.item] -= BREW.amount; if (!this.materials[BREW.item]) delete this.materials[BREW.item]; hero.potions++; return true;
    }
    if (what === 'carry') {
      const w = args[1]; if (!hero.owned.includes(w)) return false;
      if (hero.weapons.includes(w)) { if (hero.weapons.length < 2) return false; hero.weapons = hero.weapons.filter((x) => x !== w); return true; }
      if (hero.weapons.length + hero.potions >= slots) return false;
      hero.weapons.push(w); return true;
    }
    if (what === 'favour') { const w = args[1]; if (!hero.weapons.includes(w)) return false; hero.weapons = [w, ...hero.weapons.filter((x) => x !== w)]; return true; }      // the one they start with in hand
    if (what === 'treat') {
      if (hero.runId) return false;                     // time off needs them here in town
      const d = hero.doing && hero.doing.until > now ? hero.doing : null;
      if (d && d.what !== 'rest') return false;         // let them finish what they are doing
      if (args[1] === 'rest') { if (hero.morale >= 99 && hero.health >= 0.995) return false; this.bed(hero, now, 100, 'treat', null); return true; }
      return this.begin(hero, args[1], now, 'treat', null);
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
    hero.doing = { what: id, until: at + A.seconds * 1000, why, retry };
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
    const minutes = Math.max(0, (target - hero.morale) / MORALE.bedPerMin, (1 - hero.health) / HEALTH.bedPerMin);      // until spirits and body are both mended
    hero.doing = { what: 'rest', until: at + minutes * 60000, why, retry };
    if (minutes > 0) hero.drunkUntil = Math.min(hero.drunkUntil, at + minutes * 60000);       // and they sleep off the drink
  }

  // ── sending someone out ──
  canSend(hero, levelId, now) {
    if (!hero || !DUNGEONS[levelId]) return { ok: false, why: 'No such place.' };
    if (hero.runId) return { ok: false, why: `${hero.name} is already out.` };
    const d = hero.doing;
    if (d && d.until > now && d.what !== 'rest') return { ok: false, why: `${hero.name} is busy: ${ACTIVITIES[d.what].doing.toLowerCase()}.` };
    if (hero.morale < MORALE.spent) return { ok: false, why: `${hero.name} is worn out and needs rest.` };
    return { ok: true, why: '' };
  }
  // own: the adventurer went back out on their own, following their plan (the player's clock keeps running)
  send(heroId, levelId, now, own = false) {
    const hero = this.hero(heroId);
    if (hero) this.settle(hero, now);
    if (!this.canSend(hero, levelId, now).ok) return null;
    hero.doing = null;
    if (!own) hero.tryingSince = now;
    const rec = {
      id: this.nextId++, heroId, levelId, seed: (Math.floor(now) % 1000003) + heroId * 7919, startedAt: now, nudges: [],
      repeat: !!this.clears[levelId],
      hero: {
        name: hero.name, level: hero.level, xp: hero.xp, traits: hero.traits, look: hero.look, voice: hero.voice, style: hero.style, kin: hero.kin, voiceKnown: !!hero.last || hero.heard || hero.id === this.heroes[0].id,
        health: hero.health, drunk: Math.max(0, (hero.drunkUntil - now) / 1000), limber: hero.limberUntil > now,
        kit: { ...hero.kit }, mood: moodOf(hero), weapons: [...hero.weapons], potions: hero.potions, slots: PACKS[hero.pack].slots, knows: { ...hero.knows }, auto: hero.auto,
      },
    };
    this.runs.push(rec); hero.runId = rec.id;
    return rec;
  }
  // A nudge the player gave, noted by the step of the run it landed on, so it replays exactly.
  nudge(runId, step, kind) {
    const rec = this.run(runId); if (!rec) return false;
    rec.nudges.push({ step, kind }); rec.nudges.sort((a, b) => a.step - b.step);
    this.sims.delete(runId);                 // work the run out afresh with the nudge in place
    return true;
  }

  // ── working out where a run has got to ──
  static play(rec, seconds, from) {
    const sim = from || { run: new DungeonRun(getLevel(rec.levelId), rec.hero, rec.seed, { repeat: rec.repeat }), step: 0 };
    while (!sim.run.finished && (sim.step + 1) * TICK <= seconds) {
      for (const n of rec.nudges) if (n.step === sim.step) sim.run.nudge(n.kind);
      sim.run.tick(); sim.step++; sim.run.drain();
    }
    return sim;
  }
  // Bring every run, and everyone at the tavern, up to the present. Returns the runs that finished since last time.
  advance(now) {
    const done = [];
    for (let again = true, guard = 0; again && guard < 20000; guard++) {      // someone on repeat may fit in many trips
      again = false;
      for (const rec of [...this.runs]) {
        const sim = Game.play(rec, (now - rec.startedAt) / 1000, this.sims.get(rec.id));
        this.sims.set(rec.id, sim);
        const h = sim.run.hero;
        const floors = sim.run.level.floors.length, stops = Math.max(1, sim.run.floor.stops.length);
        rec.status = { t: sim.run.t, hp: h.hp, hpMax: h.hpMax, state: h.state, floor: sim.run.floorIndex + 1, floors, progress: (sim.run.floorIndex + Math.min(1, sim.run.stopAt / stops)) / floors };      // progress: how far through the whole dungeon
        if (sim.run.finished) { done.push(this.finish(rec, sim.run.result, rec.startedAt + sim.run.t * 1000)); again = true; }
      }
      for (const hero of this.heroes) if (this.settle(hero, now)) again = true;
    }
    this.lastSeen = now;
    return done;
  }
  // Bring one adventurer's morale and whatever they are doing at the tavern up to a moment.
  // Returns true if they set off on a run of their own accord.
  settle(hero, now) {
    let left = false;
    hero.moraleAt ??= now;
    for (let guard = 0; hero.moraleAt < now && !hero.runId && guard < 200; guard++) {
      const d = hero.doing, t = hero.moraleAt;
      if (d) {
        const end = Math.max(t, Math.min(now, d.until));
        const A = ACTIVITIES[d.what] || ACTIVITIES.rest, abed = d.what === 'rest', mins = (end - t) / 60000;
        hero.morale = Math.min(100, hero.morale + (abed ? MORALE.bedPerMin : (A.morale + (A.craft ? 2 * hero.craft : 0)) / (A.seconds / 60)) * mins);
        hero.health = Math.min(1, hero.health + (abed ? HEALTH.bedPerMin : (A.health || 0) / (A.seconds / 60) + HEALTH.idlePerMin / 2) * mins);
        hero.moraleAt = end; this.mark(hero);
        if (now >= d.until) left = this.onward(hero, d, end) || left;
      } else {
        // nothing to do: spirits drift back towards where this one usually sits
        const gap = calmOf(hero) - hero.morale;
        hero.morale += Math.sign(gap) * Math.min(Math.abs(gap), MORALE.driftPerMin * (now - t) / 60000);
        hero.health = Math.min(1, hero.health + HEALTH.idlePerMin * (now - t) / 60000);
        hero.moraleAt = now; this.mark(hero);
        if (hero.morale < MORALE.spent) this.recover(hero, now, null);       // worn out, and nobody told them to rest: they see to it themselves
      }
    }
    return left;
  }
  mark(hero) { if (hero.morale < MORALE.low) hero.shaken = true; else if (hero.morale >= MORALE.steady) hero.shaken = false; }
  // Worn out: a drink if the purse allows, then bed.
  recover(hero, at, retry) { if (!this.drink(hero, at, 'recover', retry)) this.bed(hero, at, MORALE.steady + 2, 'recover', retry); }
  // What an adventurer does when they finish resting or drinking. Returns true if they went back out.
  onward(hero, d, at) {
    hero.doing = null;
    const A = ACTIVITIES[d.what];                             // what the pastime leaves them with
    if (A && d.what !== 'rest') {
      if (A.limber) hero.limberUntil = at + A.limber * 1000;
      if (A.craft) hero.craft = Math.min(5, (hero.craft || 0) + 1);
      if (A.learn) { const k = this.toStudy(hero); if (k) { hero.knows[k] = (hero.knows[k] || 0) + A.learn; hero.read = k; } }
    }
    if (d.why === 'mend') { if (hero.repeat && this.send(hero.id, hero.repeat, at, true)) return true; hero.repeat = null; return false; }      // fit again: back out on the standing order
    const plan = hero.plan || { fall: 'rest' };
    const open = d.retry && plan.fall === 'retry' && at - (hero.tryingSince ?? at) < plan.minutes * 60000;      // still inside the time they were told to keep trying
    if (d.why === 'recover' && d.what === 'drink') { this.bed(hero, at, MORALE.steady + 2, 'recover', d.retry); return false; }
    if (d.why === 'patch' && hero.morale < MORALE.spent) { this.recover(hero, at, d.retry); return false; }
    if ((d.why === 'patch' || d.why === 'recover') && open && this.send(hero.id, d.retry, at, true)) return true;
    if (d.why === 'patch') {
      hero.repeat = null;                                   // the standing order ends with a fall, unless they were told to keep trying
      const wants = plan.fall === 'drink' ? 'drink' : plan.fall === 'do' ? plan.activity : null;
      if (wants && this.begin(hero, wants, at, 'plan', null)) return false;
      if (hero.morale < calmOf(hero)) this.bed(hero, at, calmOf(hero), 'plan', null);
    }
    return false;
  }
  finish(rec, result, at) {
    const hero = this.hero(rec.heroId), L = result.level.id;
    this.gold += result.loot.gold; this.gems += result.loot.gems;
    for (const [k, v] of Object.entries(result.loot.materials)) this.materials[k] = (this.materials[k] || 0) + v;
    let fame = 0, first = false;
    if (result.kind === 'won') {
      const c = this.clears[L] || (this.clears[L] = { best: null, count: 0, lastTime: 0, bestTime: Infinity });
      first = c.count === 0;
      fame = FAME[result.letter] * (first ? 2 : 1);
      c.count++; c.lastTime = Math.round(result.time); c.bestTime = Math.min(c.bestTime ?? Infinity, c.lastTime);
      if (!c.best || result.total > c.best.total) c.best = { letter: result.letter, total: result.total };
    }
    this.fame += fame;
    let again = false, morale = 0;
    if (hero) {
      hero.level = result.hero.level; hero.xp = result.hero.xp; hero.runId = null;
      hero.potions = Math.max(0, hero.potions - (result.potionsUsed || 0)); if (result.hero.auto !== undefined) hero.auto = result.hero.auto;      // any bought while they were out are waiting for them
      hero.health = result.kind === 'failed' ? HEALTH.carried : Math.max(0.05, Math.min(1, result.hero.hp / result.hero.hpMax));      // they come home as hurt as they ended
      for (const [k, v] of Object.entries(result.learned || {})) hero.knows[k] = (hero.knows[k] || 0) + v;      // what they learned about the creatures stays with them
      morale = moraleChange(hero, result, first);
      hero.morale = Math.max(0, Math.min(100, hero.morale + morale)); hero.moraleAt = at; this.mark(hero);
      hero.last = { runId: rec.id, levelId: L, kind: result.kind, letter: result.letter, at, morale, left: result.left || null, nowKnown: result.nowKnown || [] };
      this.runs = this.runs.filter((r) => r.id !== rec.id); this.sims.delete(rec.id);
      if (result.kind === 'failed') hero.doing = { what: 'rest', until: at + PATCH_UP * 1000, why: 'patch', retry: L };
      else if (hero.repeat && result.kind === 'won') {             // a standing order: rest until fit, then out again
        const wait = Math.max(REST_BETWEEN_REPEATS, (HEALTH.fit - hero.health) / HEALTH.bedPerMin * 60);
        hero.doing = { what: 'rest', until: at + wait * 1000, why: 'mend', retry: hero.repeat }; hero.tryingSince = at; again = true;
      }
      else hero.repeat = null;
    } else { this.runs = this.runs.filter((r) => r.id !== rec.id); this.sims.delete(rec.id); }
    return { runId: rec.id, heroId: rec.heroId, heroName: rec.hero.name, levelName: result.level.name, kind: result.kind, letter: result.letter, gold: result.loot.gold, fame, at,
      level: result.hero.level, levelUp: result.hero.levelsGained > 0, again, morale };
  }
}
