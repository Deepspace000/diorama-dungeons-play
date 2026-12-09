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
import { useWords } from './script.js';
import { GOAT, GRAZE, freshGoats, allGoats, goatOf, goatGoes } from './goats.js';
import { WEAPONS, PACKS, KIT, POTION, draughtOf, roman, STYLES, CAST, NAMES, KIN, DRUNK, KNOW_AT, SKILLS, WORN, TONICS, kitCap, kitOf, gearOf } from '../sim/gear.js';
import { MOBS, HARD } from '../sim/run.js';
import { QUESTS, QUESTS_AT_ONCE, ASK_AGAIN, PLACES_HIDDEN, askOf, payOf, questsFor } from './quests.js';
import { BUILDINGS, ACTIVITIES, BREW, SHOPS, TEAS, UPGRADES, findsWorth, describe, levelOf, upgradeOf, lacking, some, spend } from './buildings.js';

export const HIRE_COST = 80;               // a typical price; each poster names its own
export const LOOKS = CAST.length - 1;      // how many different-looking adventurers there are sprites for
export const BEDS = 3;                       // a small tavern sleeps three; the loft takes it to five
export const MAX_HEROES = 5;                 // as many adventurers as there can be, for now
export const AWAY_CAP = 8 * 3600;            // runs make at most this many seconds of progress while the game is closed
export const AWAY_PAY = 0.5;                 // and a run that ends while it is closed brings home only this share of its gold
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
  for (const [minutes, words] of [[15, '15 min'], [60, '1 hour'], [240, '4 hours']]) out.push({ fall: 'retry', minutes, label: `Try again for ${words}`, hint: `Patch up and go straight back, for ${words === '15 min' ? 'a quarter of an hour' : words === '1 hour' ? 'an hour' : 'four hours'}.` });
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
export function shopList(hero, gold, built = { tavern: true }, finds = {}) {
  const out = [], kit = hero.kit || {}, cap = kitCap(hero.level), pack = { ...PACKS[hero.pack || 0], slots: slotsOf(hero) }, carried = hero.weapons.length + (hero.potions || 0);
  const add = (id, name, gives, cost, why, more = {}) => {
    const short = why ? null : lacking(more.needs, finds); if (short) why = `Needs ${some(short[1], short[0])}`;
    out.push({ id, name, gives, cost, ok: !why && gold >= cost, why: why || (gold < cost ? `Needs ${cost} gold` : ''), short: !!short, ...more });
  };
  const level = (id, it) => ((it.shop || 1) > levelOf(built, id) ? `Needs ${UPGRADES[id][it.shop - 2].name.toLowerCase()}` : '');
  const grown = (it) => (it.need && hero.level < it.need ? `Needs level ${it.need}` : ''), away = !!hero.runId || !!hero.haul;
  const wants = (id) => (built[id] ? '' : `Needs ${/^[aeiou]/i.test(BUILDINGS[id].name) ? 'an' : 'a'} ${BUILDINGS[id].name.toLowerCase()}`);
  for (const k of ['atk', 'hp', 'def']) {
    const step = kit[k] || 0, maker = k === 'atk' ? 'smith' : 'armourer';
    add('kit:' + k, `${KIT[k].name} ${roman(step + 1)}`, KIT[k].gives, KIT[k].costs[Math.min(step, KIT[k].costs.length - 1)], wants(maker) || (step >= cap ? `Needs level ${hero.level + 1}` : ''), { at: [maker], icon: k });      // the innkeeper has draughts and a satchel, and leaves the rest to the shops
  }
  for (const [id, w] of Object.entries(WEAPONS)) if (w.cost) {
    const have = hero.owned.includes(id), gives = `${w.blow}` + (w.atk ? `, +${w.atk} attack` : '') + (w.swing ? ', 19% faster' : '');
    add('weapon:' + id, w.name, gives, w.cost, have ? 'Has one' : wants('smith') || level('smith', w) || grown(w), { at: ['smith'], icon: id, have, tier: w.tier, needs: w.needs, past: !have && hero.owned.some((o) => WEAPONS[o].blow === w.blow && WEAPONS[o].tier > w.tier) });
  }
  for (const [id, it] of Object.entries(WORN)) if (!it.gift) {
    const now = (hero.worn || {})[it.place], have = now === id, old = !have && WORN[now] ? { name: WORN[now].name, worth: Math.floor(WORN[now].cost / 2) } : null;
    add('worn:' + id, it.name, it.does, Math.max(0, it.cost - (old ? old.worth : 0)), have ? 'Wearing it' : wants(it.at) || level(it.at, it) || grown(it), { at: [it.at], icon: id, have, old, place: it.place, tier: it.tier, needs: it.needs, past: !!it.plain && !!WORN[now] && WORN[now].tier > it.tier });
  }
  const D = draughtOf(built); add('potion', POTION.name, `heals ${D.heals}, takes a slot`, D.cost, carried >= pack.slots ? 'Pack is full' : '', { at: built.herbs ? ['herbs'] : ['tavern', 'herbs'], icon: 'potion' });
  for (const [id, t] of Object.entries(TONICS)) add('tonic:' + id, t.name, t.does, t.cost, wants('herbs') || level('herbs', t) || (hero.tonic === id ? 'Has this one' : hero.tonic ? 'One at a time' : ''), { at: ['herbs'], icon: id, have: hero.tonic === id });
  add('tea:clear', TEAS.clear.name, TEAS.clear.does, TEAS.clear.cost, wants('herbs') || (away ? 'Not in town' : !hero.drunkUntil || hero.drunkUntil <= (hero.moraleAt || 0) ? 'Not drunk' : ''), { at: ['herbs'], icon: 'clear' });
  add('tea:calm', TEAS.calm.name, TEAS.calm.does, TEAS.calm.cost, wants('herbs') || (away ? 'Not in town' : hero.morale >= MORALE.steady ? 'Mood is fine' : ''), { at: ['herbs'], icon: 'calm' });
  const next = PACKS[(hero.pack || 0) + 1];
  if (next) add('pack', next.name, `${next.slots + pack.slots - PACKS[hero.pack || 0].slots} slots (now ${pack.slots})`, next.cost, (hero.pack || 0) >= 1 ? wants('trader') || level('trader', next) : '', { needs: next.needs, at: (hero.pack || 0) >= 1 && built.trader ? ['trader'] : ['tavern', 'trader'], icon: 'pack' });
  return out;
}
// Hand something bought to an adventurer: it goes in the pack, on their head, or down their throat.
export function giveTo(hero, id) {
  const [kind, name] = id.split(':');
  if (kind === 'kit') hero.kit[name] = (hero.kit[name] || 0) + 1;
  else if (kind === 'weapon') {                         // a better one takes the place in the pack of a lesser one that deals the same blow
    const W = WEAPONS[name], lesser = W.atk ? hero.weapons.findIndex((w) => WEAPONS[w].blow === W.blow && (WEAPONS[w].atk || 0) < W.atk && (!WEAPONS[w].swing || W.atk > 2)) : -1;
    hero.owned.push(name);
    if (lesser >= 0) hero.weapons[lesser] = name; else if (hero.weapons.length + hero.potions < slotsOf(hero)) hero.weapons.push(name);
  }
  else if (kind === 'worn') hero.worn[WORN[name].place] = name;      // whatever was worn there has been traded in
  else if (kind === 'tonic') hero.tonic = name;
  else if (kind === 'tea') { if (name === 'clear') hero.drunkUntil = 0; else hero.morale = Math.max(hero.morale, MORALE.steady); }
  else if (kind === 'potion') hero.potions++;
  else if (kind === 'pack') hero.pack++;
}
// What stands on the shelves of one shop. Before it is built you can still see what it would sell, at its prices.
export function shelfOf(shop, hero, gold, built = { tavern: true }, finds = {}) {
  const open = !!built[shop], list = shopList(hero, gold, open ? built : { ...built, [shop]: true }, finds).filter((i) => i.at.includes(shop) && !i.past);
  return open ? list : list.map((i) => ({ ...i, ok: false, why: /^Needs (level|[a-z])/.test(i.why) && !i.short ? i.why : '' }));
}
export const shopsOpen = (built) => Object.keys(SHOPS).filter((id) => built[id]);

// What a run needs to know besides its dungeon, its leader and its seed. The windows use this too, so that they show the same run.
export const runOptions = (rec) => ({ repeat: rec.repeat, mates: rec.mates || [], hard: rec.hard || 0, quests: rec.quests || [], goats: rec.goats || [] });
// The hardest setting a dungeon can be gone into on: one above the hardest it has been beaten on.
export const hardestOpen = (clear) => (clear && clear.count ? Math.min(HARD.length - 1, (clear.hard || 0) + 1) : 0);
export function levelName(id) { return DUNGEONS[id] ? DUNGEONS[id].name : 'somewhere'; }
// Several returns boiled down to one line per adventurer, for the "while you were away" notice.
export function summarise(done) {
  const by = new Map();
  for (const d of done) {
    const s = by.get(d.heroId) || { heroName: d.heroName, levelName: d.levelName, trips: 0, gold: 0, fame: 0, best: null, failed: 0, level: d.level, levelUp: false };
    s.trips++; s.gold += d.gold; if (d.halfPay) s.halfPay = true; s.fame += d.fame; s.level = d.level; s.levelUp = s.levelUp || d.levelUp; s.levelName = d.levelName;
    if (d.kind === 'failed') s.failed++;
    if (d.kind === 'won' && (!s.best || 'SABCD'.indexOf(d.letter) < 'SABCD'.indexOf(s.best))) s.best = d.letter;
    by.set(d.heroId, s);
  }
  return [...by.values()];
}

export class Game {
  constructor(save, now) {
    const s = save && save.version === 2 ? save : Game.fromOldSave(save);
    Object.assign(this, { gold: 0, gems: 0, fame: 0, materials: {}, heroes: [], runs: [], clears: {}, built: { tavern: true }, nextId: 1, away: [], settings: { nudges: true, notify: null, muted: false }, lastSeen: now, hard: {}, found: [], quests: { active: [], done: {}, wait: {} }, goats: freshGoats() }, s); this.goats = allGoats(this.goats);
    this.sims = new Map();                   // run id → the worked-out run so far (not saved)
    for (const h of this.heroes) Game.fit(h, now);
    if (!this.offers) this.offers = [];
    this.fillOffers(now);
    // time away from the game counts, but only up to a limit
    const gone = (now - this.lastSeen) / 1000;
    this.closed = gone > 60 ? { from: now - Math.min(gone, AWAY_CAP) * 1000, to: now } : null;      // the stretch counted while it was closed (not saved)
    if (gone > AWAY_CAP) {
      const shift = (gone - AWAY_CAP) * 1000;
      for (const r of this.runs) r.startedAt += shift;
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
    h.worn ||= {}; h.tonic ??= null;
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
    const hero = Game.fit({ id: this.nextId++, name, look: opts.look || 1, traits: opts.traits || ['Kind', 'Curious'], voice: opts.voice || VOICE_NAMES[nameNumber(name) % VOICE_NAMES.length], style: opts.style, level, xp: xpForLevel(level), runId: null, repeat: null, last: null, doing: null }, opts.now ?? this.lastSeen);
    if (hero.traits.includes('Scholar')) for (const [k, m] of Object.entries(MOBS)) if (!m.like && m.rank !== 'boss') hero.knows[k] = KNOW_AT.normal;      // well read: the common creatures hold no surprises
    this.heroes.push(hero); return hero;
  }
  // The town's score: one for every building standing, the tavern included. Each new point brings
  // a fresh set of posters: newcomers a little more seasoned than the last, and one of them with a
  // skill nobody had before.
  score() { return Object.keys(BUILDINGS).filter((id) => this.built[id]).length; }
  // Three adventurers looking for work, each with a poster on the tavern's notice board.
  // What kind of talker each one is stays unsaid; the wording of the poster gives it away.
  fillOffers(now) {
    const score = this.score(), known = Object.keys(SKILLS).filter((k) => (SKILLS[k].score || 1) <= score), newest = known.find((k) => SKILLS[k].score === score);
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
      const level = 1 + Math.floor((score - 1 + this.offers.length) / 3), rare = [a, b].filter((t) => SKILLS[t].score || t === 'Sturdy' || t === 'Hasty').length;
      const cost = 60 + 15 * rare + 70 * (level - 1) + pick([0, 5, 10, 15]);
      this.offers.push({ id: this.nextId++, name: pick(names.length ? names : pool), look, kin: CAST[look].kin || null, traits: [a, b], level, voice: pick(voices.length ? voices : VOICE_NAMES), style: pick(STYLE_NAMES), cost, pitch: pick([0, 1]) });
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
    this.fillOffers(now);                    // a new poster goes up in the gap
    return hero;
  }
  beds() { return Math.min(MAX_HEROES, BEDS + (this.built.loft ? 2 : 0)); }
  power(hero) { return heroPower({ ...hero, mood: moodOf(hero) }); }
  stats(hero) { return heroStats(hero.level, hero.traits, kitOf(hero), moodOf(hero)); }

  // What both kinds of window need to see of this, besides what they list for themselves.
  shared() { return { hard: this.hard, found: this.found, quests: this.quests, goats: this.goats }; }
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
    log.active = log.active.filter((e) => e !== entry); log.done[id] = (log.done[id] || 0) + 1; this.fame += again ? 1 : 4;
    if (Object.values(QUESTS).every((o) => o.by !== q.by || log.done[o.id])) log.wait[q.by] = now + ASK_AGAIN * 1000;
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
      if (!B || this.built[args[0]] || this.gold < B.cost) return false;
      this.gold -= B.cost; this.built[args[0]] = true;
      this.offers = []; this.fillOffers(now); this.newFaces = this.score();      // word gets round: new faces at the notice board
      return true;
    }
    if (what === 'feedgoat' || what === 'goatwith') {
      const g = this.goats.find((q) => q.id === args[0]); if (!g) return false;
      const out = this.runs.some((r) => (r.goats || []).some((q) => q.id === g.id));
      if (what === 'feedgoat') { if (out || g.fed >= 100 || this.gold < GOAT.cost) return false; this.gold -= GOAT.cost; g.fed = Math.min(100, g.fed + GOAT.gives); if (g.fed >= 100) g.tame = true; return true; }
      if (out || !g.tame || (args[1] && !this.hero(args[1]))) return false;
      for (const q of this.goats) if (args[1] && q !== g && q.with === args[1] && !this.runs.some((r) => (r.goats || []).some((p) => p.id === q.id))) q.with = null;      // one goat to an adventurer
      if (args[1] && this.goats.some((q) => q !== g && q.with === args[1])) return false;
      g.with = args[1] || null; return true;
    }
    if (what === 'quest') return this.quest(args[0], args[1], args[2], now);
    if (what === 'explore') {                           // somebody has looked behind the trees
      const P = PLACES_HIDDEN[args[0]]; if (!P || this.found.includes(args[0])) return false;
      this.found.push(args[0]); this.gold += P.gold || 0; this.gems += P.gems || 0; for (const [k, v] of Object.entries(P.finds || {})) this.materials[k] = (this.materials[k] || 0) + v;
      this.fame += 2; return true;
    }
    if (what === 'hard') { const L = Number(args[0]), n = Number(args[1]); if (!DUNGEONS[L] || !(n >= 0) || n > hardestOpen(this.clears[L])) return false; if (n) this.hard[L] = n; else delete this.hard[L]; return true; }
    if (what === 'seenboard') { if (!this.newFaces) return false; this.newFaces = 0; return true; }
    if (what === 'sellfinds') { const one = args[0], lot = one ? { [one]: this.materials[one] || 0 } : this.materials, sum = findsWorth(lot); if (!this.built.trader || !sum) return false; this.gold += sum; if (one) delete this.materials[one]; else this.materials = {}; return sum; }
    const hero = this.hero(args[0]); if (!hero) return false;
    this.settle(hero, now);
    if (what === 'plan') { const p = plansFor(this.built)[args[1]]; if (!p) return false; hero.plan = { fall: p.fall, ...(p.minutes ? { minutes: p.minutes } : {}), ...(p.activity ? { activity: p.activity } : {}) }; return true; }
    if (what === 'auto') { hero.auto = !hero.auto; return true; }
    if (what === 'dismiss') { if (this.heroes.length < 2 || hero.runId || hero.haul) return false; this.heroes = this.heroes.filter((h) => h !== hero); for (const g of this.goats) if (g.with === hero.id) g.with = null; return true; }
    const slots = slotsOf(hero);
    if (what === 'buy') {
      const item = shopList(hero, this.gold, this.built, this.materials).find((i) => i.id === args[1]); if (!item || !item.ok) return false;
      this.gold -= item.cost; spend(item.needs, this.materials);
      giveTo(hero, item.id); this.mark(hero);
      return true;
    }
    if (what === 'sell') {                              // the blacksmith gives half of what a weapon cost
      const w = args[1]; if (!this.built.smith || !hero.owned.includes(w) || hero.owned.length < 2) return false;
      hero.owned = hero.owned.filter((x) => x !== w); hero.weapons = hero.weapons.filter((x) => x !== w); if (!hero.weapons.length) hero.weapons = [hero.owned[0]];
      this.gold += Math.max(5, Math.floor(WEAPONS[w].cost / 2)); return true;
    }
    if (what === 'quaff') {                             // one of their own draughts, drunk here in town
      if (hero.runId || hero.haul || !hero.potions || hero.health >= 0.995) return false;
      hero.potions--; hero.health = Math.min(1, hero.health + draughtOf(this.built).heals / this.stats(hero).hpMax); return true;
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
    if (what === 'reward') {                            // gold from the pot, for them
      if (hero.runId || this.gold < REWARD.cost || hero.morale >= 99.5 || rewardWait(hero, now) > 0) return false;
      this.gold -= REWARD.cost; hero.morale = Math.min(100, hero.morale + REWARD.morale); hero.rewardedAt = now; this.mark(hero); return true;
    }
    if (what === 'treat') {
      if (hero.runId || hero.haul) return false;        // time off needs them here in town
      const d = hero.doing && hero.doing.until > now ? hero.doing : null;
      if (d && d.what !== 'rest') return false;         // let them finish what they are doing
      if (args[1] === 'rest') { if (hero.morale >= 99 && hero.health >= 0.995) return false; this.bed(hero, now, 100, 'treat', null); }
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
    if (hero.haul && againWhy([hero], levelId, now)) return { ok: false, why: `${hero.name} is still on the way to the pot.` };      // but they may turn round and go back down the same dungeon
    const d = hero.doing;
    if (d && d.until > now && d.what !== 'rest') return { ok: false, why: `${hero.name} is busy: ${ACTIVITIES[d.what].doing.toLowerCase()}.` };
    if (hero.morale < MORALE.spent) return { ok: false, why: `${hero.name} is worn out and needs rest.` };
    return { ok: true, why: '' };
  }
  // own: the adventurer went back out on their own, following their plan (the player's clock keeps running)
  // withIds: others who go along. The first one leads: they set the pace, and the run ends if they fall.
  send(heroId, levelId, now, own = false, withIds = []) {
    const hero = this.hero(heroId), mates = [...new Set(withIds || [])].filter((id) => id !== heroId).map((id) => this.hero(id));
    for (const h of [hero, ...mates]) if (h) this.settle(h, now);
    if (!this.canSend(hero, levelId, now).ok || mates.some((m) => !this.canSend(m, levelId, now).ok)) return null;
    const crew = [hero, ...mates];
    const snap = (h) => ({
      name: h.name, level: h.level, xp: h.xp, traits: h.traits, look: h.look, voice: h.voice, style: h.style, kin: h.kin, voiceKnown: !!h.last || h.heard || h.id === this.heroes[0].id,
      health: h.health, drunk: Math.max(0, (h.drunkUntil - now) / 1000), limber: h.limberUntil > now,
      kit: { ...h.kit }, worn: { ...h.worn }, tonic: h.tonic || null, mood: moodOf(h), weapons: [...h.weapons], potions: h.potions, heals: draughtOf(this.built).heals, slots: slotsOf(h), knows: { ...h.knows }, auto: h.auto, said: h.said || null,
    });
    for (const h of crew) { h.doing = null; h.treat = null; if (!own) h.tryingSince = now; if (mates.length) h.repeat = null; }      // a standing order is for someone going alone
    const rec = {
      id: this.nextId++, heroId, party: mates.map((m) => m.id), levelId, seed: (Math.floor(now) % 1000003) + heroId * 7919, startedAt: now, nudges: [],
      repeat: !!this.clears[levelId] && (this.clears[levelId].hard || 0) >= (this.hard[levelId] || 0), hero: snap(hero), mates: mates.map(snap),
    };
    if (this.hard[levelId]) rec.hard = this.hard[levelId];
    // someone going straight back down leaves what they found at the mouth, and picks it up on the way home
    for (const h of crew) if (h.haul) { h.stash = h.haul; h.haul = null; }
    const held = (id) => crew.reduce((n, h) => n + ((h.stash && h.stash.quests && h.stash.quests[id]) || 0), 0);
    const errands = questsFor(levelId, { ...this.quests, active: this.quests.active.map((e) => ({ ...e, got: e.got + held(e.id) })) }, this.runs); if (errands.length) rec.quests = errands;
    const goats = this.goats.filter((g) => goatGoes(g) && crew.some((h) => h.id === g.with)).map((g) => ({ id: g.id, name: goatOf(g.id).name, coat: goatOf(g.id).coat, health: g.health ?? 1 })); if (goats.length) rec.goats = goats;
    this.runs.push(rec); for (const h of crew) { h.runId = rec.id; h.tonic = null; }      // any tonic is drunk on the way in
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
    const sim = from || { run: new DungeonRun(getLevel(rec.levelId), rec.hero, rec.seed, runOptions(rec)), step: 0 };
    while (!sim.run.finished && (sim.step + 1) * TICK <= seconds) {
      for (const n of rec.nudges) if (n.step === sim.step) sim.run.nudge(n.kind);
      sim.run.tick(); sim.step++; sim.run.drain();
    }
    return sim;
  }
  // Bring every run, and everyone at the tavern, up to the present. Returns the runs that finished since last time.
  advance(now) {
    for (const g of this.goats) { if (!this.runs.some((r) => (r.goats || []).some((q) => q.id === g.id))) g.health = Math.min(1, (g.health ?? 1) + GRAZE.perMin * Math.max(0, now - (g.grazed ?? now)) / 60000); g.grazed = now; }      // grazing
    useWords(this.settings);           // any changes to the dialogue, before anybody speaks
    const done = [];
    for (let again = true, guard = 0; again && guard < 20000; guard++) {      // someone on repeat may fit in many trips
      again = false;
      for (const rec of [...this.runs]) {
        const sim = Game.play(rec, (now - rec.startedAt) / 1000, this.sims.get(rec.id));
        this.sims.set(rec.id, sim);
        const h = sim.run.hero;
        const floors = sim.run.level.floors.length, stops = Math.max(1, sim.run.floor.stops.length);
        rec.status = { t: sim.run.t, hp: h.hp, hpMax: h.hpMax, state: h.state, floor: sim.run.floorIndex + 1, floors, progress: (sim.run.floorIndex + Math.min(1, sim.run.stopAt / stops)) / floors, mates: sim.run.mates.map((c) => ({ hp: c.hp, hpMax: c.hpMax, out: c.out })) };      // progress: how far through the whole dungeon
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
      if (hero.haul) {                                    // still on the trail home: nothing mends and nothing counts until it is in the pot
        if (now < hero.haul.until) { hero.moraleAt = now; break; }
        hero.moraleAt = Math.max(hero.moraleAt, hero.haul.until); this.bank(hero); continue;
      }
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
  // Tip what they carried home into the pot. Only now is it the town's to spend.
  bank(hero) {
    const h = hero.haul; hero.haul = null; if (!h) return;
    this.gold += h.gold || 0; this.gems += h.gems || 0;
    for (const [id, n] of Object.entries(h.quests || {})) { const e = this.quests.active.find((q) => q.id === id); if (e) e.got = Math.min(QUESTS[id].n, e.got + n); }      // ready to be handed in once it is home
    for (const [k, v] of Object.entries(h.materials || {})) this.materials[k] = (this.materials[k] || 0) + v;
    hero.banked = { gold: h.gold || 0, at: h.until };
  }
  mark(hero) { if (hero.morale < MORALE.low) hero.shaken = true; else if (hero.morale >= MORALE.steady) hero.shaken = false; }
  // Worn out: a drink if the purse allows, then bed.
  recover(hero, at, retry) { if (!this.drink(hero, at, 'recover', retry)) this.bed(hero, at, MORALE.steady + 2, 'recover', retry); }
  // What an adventurer does when they finish resting or drinking. Returns true if they went back out.
  onward(hero, d, at) {
    hero.doing = null;
    if (hero.treat && d.why === 'treat' && !hero.treat.done) { hero.treat.done = at; hero.treat.to = { morale: hero.morale, health: hero.health }; }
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
  // A run is over. Nothing is in the pot yet: each one who went carries their share back along the
  // trail (hero.haul), and it counts when they tip it in. Whatever they do next starts after that.
  finish(rec, result, at) {
    const L = result.level.id, ids = [rec.heroId, ...(rec.party || [])], crew = ids.map((id) => this.hero(id)), walk = (DUNGEONS[L].walk || 20) * 1000, solo = ids.length === 1;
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
    for (const r of result.goats || []) { const g = this.goats.find((q) => q.id === r.id); if (g) { g.fed = Math.max(0, g.fed - GOAT.trip - (r.out ? GOAT.hurt : 0)); g.health = r.out ? GRAZE.home : r.health; g.grazed = at; } }      // hungry work, and they come home as hurt as they were
    this.runs = this.runs.filter((r) => r.id !== rec.id); this.sims.delete(rec.id);
    if (this.closed && at > this.closed.from && at <= this.closed.to) { result.loot.gold = Math.floor(result.loot.gold * AWAY_PAY); result.halfPay = true; }      // nobody was watching: half pay
    const there = crew.filter(Boolean).length || 1, each = Math.floor(result.loot.gold / there);
    let again = false, morale = 0, given = 0;
    crew.forEach((hero, i) => {
      if (!hero) return;
      const lead = i === 0, me = lead ? result.hero : (result.mates || [])[i - 1] || result.hero, fell = lead ? result.kind === 'failed' : !!me.out;
      const kind = fell ? 'failed' : result.kind === 'failed' ? 'retreat' : result.kind;      // someone who walked out of a lost run was not carried
      hero.level = me.level; hero.xp = me.xp; hero.runId = null;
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
      }
      hero.banked = null;
      if (fell) hero.doing = { what: 'rest', until: at + walk + PATCH_UP * 1000, why: 'patch', retry: solo ? L : null };
      else if (solo && hero.repeat && result.kind === 'won') {     // a standing order: rest until fit, then out again
        const wait = Math.max(REST_BETWEEN_REPEATS, (HEALTH.fit - hero.health) / HEALTH.bedPerMin * 60);
        hero.doing = { what: 'rest', until: at + walk + wait * 1000, why: 'mend', retry: hero.repeat }; hero.tryingSince = at; again = true;
      }
      else hero.repeat = null;
      if (lead) morale = change;
    });
    if (!given) { this.gold += result.loot.gold; this.gems += result.loot.gems; }      // nobody left to carry it: it is found at the door
    const errands = (result.quests || []).filter((q) => q.got >= q.n).map((q) => q.title);
    const names = crew.filter(Boolean).map((h) => h.name);
    return { runId: rec.id, heroId: rec.heroId, heroName: names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : rec.hero.name, levelName: result.level.name, kind: result.kind, letter: result.letter, gold: result.loot.gold, fame, at,
      level: result.hero.level, levelUp: result.hero.levelsGained > 0, again, morale, ...(result.halfPay ? { halfPay: true } : {}), ...(errands.length ? { quests: errands } : {}) };
  }
}

// A new game in place of this one. What was chosen in Settings stays as it was.
export function startOver(old, now) {
  const fresh = new Game(null, now), { toldFirst, ...kept } = (old && old.settings) || {};
  Object.assign(fresh.settings, kept); return fresh;
}
