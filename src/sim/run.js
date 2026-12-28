// One adventurer's run through one dungeon, worked out step by step with no drawing at all.
// Whatever shows the run reads this.hero, this.mobs, this.floor and the list of this.events.
// The same dungeon, hero and seed always play out the same way.
//
// A dungeon is a list of floors. The adventurer works through each floor's stops in order
// (things to gather, chests, a spring, a place to rest) and takes the ladder down at the end.
// The last floor ends with a boss and the treasure.
import { Nav } from './grid.js';
import { rng } from './rng.js';
import { Narrator, misplaced } from './barks.js';
import { WEAPONS, PACKS, STACK, POTION, HARM_KIND, KNOW_AT, STYLES, KIN, DRUNK, slotsUsed, gearOf, kitOf, plainOf, armourFor, armourOf, armOf, draughtWorth, GOD_HAND } from './gear.js';
import { slur, talkNow } from './barks.js';
import { ART, ARTEFACTS, artefactsAt } from '../game/artefacts.js';
import { BUTT } from '../game/goats.js';
import { PETS, petGrow } from '../game/pets.js';

export const TICK = 1 / 30;
const WALK = 1.9, CLIMB = 1.9, GRAVITY = 22, ATTACK_CD = 0.72;
// In a party the creatures crowd round everyone, but most go for the leader at the front: LEAD_PULL is how much nearer
// the leader counts when a creature picks whom to go for, and LEAD_SHARE the share of blows nobody aimed (traps, falling
// rock) that the leader takes.
const LEAD_PULL = 2.8, LEAD_SHARE = 0.45;
// In a party anyone may say these; the rest belong to whoever it happened to. Lines never run into each other:
// after one, the others wait until it has been read. Now and then somebody answers with a word (BARKS.reply).
const CHATTER = new Set(['idle', 'idleHills', 'kill', 'cleanFight', 'deeper', 'place', 'arrive', 'stairs', 'treasure', 'bossHalf', 'bossSplit', 'trapSee', 'splash', 'mateOut', 'mateMissed']);
const SPEAK_ANYWAY = new Set(['fall', 'rise', 'mateOut', 'levelUp', 'retreat', 'tooHard', 'poked', 'lifted', 'dropped', 'pointed', 'pointTrap', 'pointBoss', 'pointMob', 'pointThing', 'pointArrive', 'smite']), REPLY = { chance: 0.3, after: 0.3 };
const LIFT = { most: 5, again: 10 };      // how long the hand may hold the adventurer up, and how long before it may again (seconds)
const MATE_GAP = 10;      // steps of the leader's trail between one member of a party and the next
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Levels are slow and each one matters: about a fifth more health and attack per level.
// Experience needed: about an hour of level 1 dungeons for level 2, each level after that about
// 30% longer than the last up to level 8, then a steady amount. (docs/progression.md has the table.)
export function xpToNext(level) { return Math.round(500 * Math.pow(1.6, Math.min(level, 8) - 1) / 10) * 10; }
export function xpForLevel(level) { let total = 0; for (let l = 1; l < level; l++) total += xpToNext(l); return total; }   // total needed to reach a level
// kit: what has been bought for them ({ atk, hp, def } in steps, and more: what their worn things add; see kitOf). mood: what their morale does to them,
// from -0.25 (miserable) to +0.05 (in high spirits), as a share of health and attack.
// When someone who manages their own pack drinks a healing draught: below this share of their health, by personality.
// The worried drink early; the hopeful and the furious leave it late.
export const DRINK_AT = { scared: 0.3, neurotic: 0.25, depressed: 0.22, rigid: 0.2, quiet: 0.19, chatty: 0.17, funny: 0.15, dark: 0.14, optimistic: 0.12, angry: 0.1 };
export const drinkAt = (voice) => DRINK_AT[voice] ?? 0.2;
// How they walk, by personality. walk: pace. every: [seconds, give or take] between stops on the way; stop: how long one lasts;
// say: what they say when they stop (barks.js). The scared stop often and briefly, the neurotic stop to think it over,
// the chatty stop to talk to whatever is there, the angry sulk along slowly, the depressed trudge; the dark and the optimistic step out briskly.
export const PACE = {
  scared:     { walk: 0.96, every: [9, 7], stop: 1.2, say: 'startle' },
  neurotic:   { every: [15, 9], stop: 2.2, say: 'think' },
  chatty:     { every: [17, 10], stop: 2.0, say: 'chatter' },
  angry:      { walk: 0.86, every: [26, 14], stop: 1.6, say: 'sulk' },
  depressed:  { walk: 0.8 },
  dark:       { walk: 1.12 },
  optimistic: { walk: 1.12 },
};
export function heroStats(level, traits = [], kit = {}, mood = 0) {
  const L = Math.max(1, level), grow = Math.pow(1.2, L - 1), more = kit.more || {};
  const hpMax = Math.round((30 * grow + (traits.includes('Sturdy') ? 4 : 0) + 6 * (kit.hp || 0) + (more.hp || 0)) * (1 + Math.min(0, mood)));
  const atk = Math.round((4 * grow + (kit.atk || 0) + (more.atk || 0) + (traits.includes('Strong') ? 1 : 0)) * (1 + mood) * 10) / 10, def = 1 + Math.floor((L - 1) / 2) + (kit.def || 0) + (more.def || 0) + (traits.includes('Veteran') ? 1 : 0);
  return { hpMax, atk, def, xpNext: xpForLevel(L + 1), xpFrom: xpForLevel(L) };
}
// One number for how much dungeon an adventurer can take: their health, attack and defence, a
// little for each further kind of blow they can deal and each healing draught. Dungeons are rated on the same scale.
const edgeOf = (weapons, who) => Math.max(0, ...weapons.map((w) => { const W = armOf(who, w); return W ? (W.atk || 0) + (W.swing ? 0.8 * (1 - W.swing) / (1 - WEAPONS[w].swing) : 0) : 0; }));      // what the best weapon carried is worth
const spareOf = (weapons) => Math.max(0, new Set(weapons.filter((w) => WEAPONS[w]).map((w) => WEAPONS[w].blow)).size - 1);
export function powerOf(stats, weapons = ['sword'], potions = 0, exact = false, who = null) { const p = (stats.hpMax / 10 + stats.atk + edgeOf(weapons, who) + stats.def) * 0.62 + 0.8 * spareOf(weapons) + draughtWorth(who) * potions; return exact ? p : Math.round(p); }
// The same for a saved adventurer: { level, traits, kit, worn, tonic, mood, weapons, potions }
export function heroPower(hero, exact = false) { return powerOf(heroStats(hero.level || 1, hero.traits, kitOf(hero), hero.mood), hero.weapons || ['sword'], hero.potions || 0, exact, hero); }
// And for several going down together: their powers added up. The dungeon's rating goes up to match (see ratedOf).
export function partyPower(heroes) { return heroes.reduce((a, h) => a + heroPower(h), 0); }

// How a dungeon answers a party: packs of creatures where there was one, and a share of gold and finds for everybody.
// count: how many of each creature there are, for one to five adventurers   tough: what each of the ordinary ones has against one met alone
//   boss: the boss's health, for each adventurer after the first
// learn: what each one learns against going alone   sweep: the share of a blow that others in its way take
export const CROWD = { count: [1, 3, 4, 5, 6], tough: [1, 0.9, 0.9, 0.9, 0.85], boss: 1, learn: 1.1, sweep: 0.6 };

// Creatures. weak / resist name a kind of blow: slash, bash or stab.
// mind: which behaviour they follow. brood: what a boss calls to its side at half health.
export const MOBS = {
  slime:      { hp: 8,  atk: 2, r: 0.45, xp: 1,  gold: 2,  weak: 'slash', resist: 'stab', speed: 1.3, period: 0.75, atkCd: 1.3, mind: 'slime' },
  slimelet:   { hp: 3,  atk: 1, r: 0.28, xp: 1,  gold: 1,  weak: 'slash', resist: 'stab', speed: 1.8, period: 0.55, atkCd: 1.1, mind: 'slime', like: 'slime' },
  bat:        { hp: 5,  atk: 2, r: 0.35, xp: 1,  gold: 3,  weak: 'stab', atkCd: 1.6, mind: 'bat', flies: true },
  spider:     { hp: 7,  atk: 3, r: 0.4,  xp: 2,  gold: 4,  weak: 'bash', atkCd: 1.5, mind: 'spider', flies: true },
  beetle:     { hp: 7,  atk: 3, r: 0.42, xp: 2,  gold: 3,  weak: 'bash', resist: 'slash', speed: 1.0, atkCd: 1.5, mind: 'beetle' },
  sporeling:  { hp: 6,  atk: 2, r: 0.36, xp: 2,  gold: 2,  weak: 'slash', resist: 'bash', speed: 0.9, atkCd: 1.6, mind: 'sporeling' },
  boss:       { hp: 45, atk: 3.2, r: 1.1,  xp: 6,  gold: 20, weak: 'slash', resist: 'bash', speed: 0.8, period: 1.0, atkCd: 2.9, crush: 0.3, among: 1.7, rank: 'boss', mind: 'boss' },
  bossBeetle: { hp: 22, atk: 4, r: 0.95, xp: 6,  gold: 20, weak: 'bash', resist: 'slash', speed: 1.1, atkCd: 1.6, crush: 2, among: 0.65, rank: 'boss', mind: 'beetle' },
  bossBat:    { hp: 26, atk: 3, r: 0.75, xp: 8,  gold: 25, weak: 'stab', atkCd: 1.5, crush: 0.8, rank: 'boss', mind: 'bat', flies: true, brood: 'bat' },
  bossSpider: { hp: 24, atk: 3, r: 0.8,  xp: 9,  gold: 30, weak: 'bash', atkCd: 1.7, among: 1.5, rank: 'boss', mind: 'spider', flies: true, brood: 'spider' },
  bossSpore:  { hp: 46, atk: 2, r: 0.9,  xp: 10, gold: 35, weak: 'slash', resist: 'bash', speed: 0.6, atkCd: 1.7, crush: 0.8, rank: 'boss', mind: 'sporeling', brood: 'sporeling' },
  // the Painted Hills
  wasp:       { hp: 5,  atk: 2, r: 0.32, xp: 2,  gold: 4,  weak: 'slash', atkCd: 1.3, mind: 'wasp', flies: true },
  frog:       { hp: 8,  atk: 2.4, r: 0.42, xp: 3, gold: 4, weak: 'stab', resist: 'bash', atkCd: 1.4, mind: 'frog' },
  crab:       { hp: 8,  atk: 2.5, r: 0.45, xp: 3, gold: 5, weak: 'bash', resist: 'slash', speed: 1.2, atkCd: 1.4, mind: 'crab' },
  mimic:      { hp: 10, atk: 3, r: 0.45, xp: 4,  gold: 14, weak: 'bash', speed: 1.5, period: 0.7, atkCd: 1.4, mind: 'mimic' },
  salamander: { hp: 8,  atk: 2.4, r: 0.45, xp: 4, gold: 6, weak: 'stab', speed: 0.9, atkCd: 1.6, mind: 'salamander' },
  wisp:       { hp: 7,  atk: 2.2, r: 0.35, xp: 4, gold: 6, weak: 'slash', resist: 'bash', atkCd: 1.5, mind: 'wisp', flies: true },
  golem:      { hp: 14, atk: 3.2, r: 0.5, xp: 5, gold: 8,  weak: 'bash', resist: 'stab', speed: 0.7, atkCd: 2.6, mind: 'golem' },
  bossWasp:   { hp: 34, atk: 2.8, r: 0.8, xp: 14, gold: 40, weak: 'slash', atkCd: 1.3, crush: 0.8, rank: 'boss', mind: 'wasp', flies: true, brood: 'wasp' },
  bossFrog:   { hp: 44, atk: 3.2, r: 1.1, xp: 16, gold: 45, weak: 'stab', resist: 'bash', atkCd: 1.5, crush: 2, rank: 'boss', mind: 'frog', brood: 'frog' },
  bossCrab:   { hp: 40, atk: 3.2, r: 1.1, xp: 18, gold: 50, weak: 'bash', resist: 'slash', speed: 1.0, atkCd: 1.4, rank: 'boss', mind: 'crab', brood: 'crab' },
  bossSalamander: { hp: 44, atk: 3, r: 1.1, xp: 20, gold: 55, weak: 'stab', speed: 0.7, atkCd: 1.6, rank: 'boss', mind: 'salamander', brood: 'salamander' },
  bossTile:   { hp: 46, atk: 3, r: 1.2, xp: 22, gold: 60, weak: 'bash', resist: 'slash', speed: 0.7, atkCd: 1.6, rank: 'boss', mind: 'salamander', brood: 'salamander' },
  bossWisp:   { hp: 42, atk: 3, r: 0.8, xp: 22, gold: 60, weak: 'slash', resist: 'bash', atkCd: 1.4, rank: 'boss', mind: 'wisp', flies: true, brood: 'wisp' },
  bossGargoyle: { hp: 60, atk: 3.6, r: 1.2, xp: 34, gold: 100, weak: 'bash', resist: 'stab', speed: 0.65, atkCd: 2.2, crush: 1.8, among: 1.3, rank: 'boss', mind: 'golem' },
  bossGolem:  { hp: 60, atk: 3.6, r: 1.2, xp: 28, gold: 80, weak: 'bash', resist: 'stab', speed: 0.6, atkCd: 2.4, crush: 1.6, among: 1.3, rank: 'boss', mind: 'golem' },
  bossMinotaur: { hp: 56, atk: 3.4, r: 1.3, xp: 36, gold: 110, weak: 'stab', resist: 'slash', speed: 0.7, atkCd: 2.2, crush: 1.8, among: 1.3, rank: 'boss', mind: 'golem' },       // area three, dungeon 15 (sheet in tools/area3-art/d15.js)
  // area three
  bossGarnet: { hp: 95, atk: 4.6, r: 1.25, xp: 60, gold: 160, weak: 'stab', resist: 'bash', speed: 0.65, atkCd: 2.1, crush: 1.8, among: 1.3, rank: 'boss', mind: 'golem' },
  // area four, the Far Wilds. Each kind follows the mind of an older creature, with a sheet of its own (tools/creature-art.js).
  wolf:       { hp: 11, atk: 3.2, r: 0.5, xp: 6, gold: 9, weak: 'slash', resist: 'bash', speed: 1.5, atkCd: 1.4, mind: 'beetle' },
  owl:        { hp: 8,  atk: 2.8, r: 0.38, xp: 6, gold: 9, weak: 'stab', resist: 'slash', atkCd: 1.4, mind: 'bat', flies: true },
  toadstool:  { hp: 10, atk: 2.6, r: 0.38, xp: 6, gold: 8, weak: 'slash', resist: 'stab', speed: 0.9, atkCd: 1.5, mind: 'sporeling' },
  mossback:   { hp: 18, atk: 3.6, r: 0.5, xp: 8, gold: 12, weak: 'bash', resist: 'stab', speed: 0.7, atkCd: 2.5, mind: 'golem' },
  scorpion:   { hp: 12, atk: 3.4, r: 0.5, xp: 7, gold: 10, weak: 'bash', resist: 'slash', speed: 1.3, atkCd: 1.4, mind: 'beetle' },
  vulture:    { hp: 9, atk: 3.0, r: 0.38, xp: 7, gold: 10, weak: 'stab', resist: 'bash', atkCd: 1.4, mind: 'bat', flies: true },
  cobra:      { hp: 10, atk: 2.9, r: 0.38, xp: 7, gold: 9, weak: 'slash', resist: 'bash', speed: 0.9, atkCd: 1.5, mind: 'sporeling' },
  clayman:    { hp: 20, atk: 3.9, r: 0.5, xp: 9, gold: 13, weak: 'bash', resist: 'stab', speed: 0.7, atkCd: 2.5, mind: 'golem' },
  bossScorpion: { hp: 125, atk: 5.2, r: 1.3, xp: 80, gold: 210, weak: 'bash', resist: 'slash', speed: 1.15, atkCd: 2.4, crush: 0.9, among: 1.2, rank: 'boss', mind: 'beetle', brood: 'scorpion' },
  puffling:   { hp: 10, atk: 3.05, r: 0.45, xp: 8, gold: 11, weak: 'slash', resist: 'bash', speed: 1.25, atkCd: 1.4, mind: 'beetle' },
  skyray:     { hp: 8, atk: 2.85, r: 0.42, xp: 8, gold: 11, weak: 'stab', resist: 'slash', atkCd: 1.4, mind: 'bat', flies: true },
  spark:      { hp: 7, atk: 2.75, r: 0.36, xp: 8, gold: 11, weak: 'bash', resist: 'stab', atkCd: 1.5, mind: 'wisp', flies: true },
  hailman:    { hp: 18, atk: 3.7, r: 0.5, xp: 10, gold: 14, weak: 'bash', resist: 'slash', speed: 0.7, atkCd: 2.5, mind: 'golem' },
  swift:      { hp: 7, atk: 2.75, r: 0.6, xp: 8, gold: 11, weak: 'slash', resist: 'bash', atkCd: 1.3, mind: 'wasp', flies: true },
  bossRoc:    { hp: 80, atk: 3.2, r: 1.3, xp: 90, gold: 230, weak: 'stab', resist: 'bash', atkCd: 2.6, crush: 0.9, rank: 'boss', mind: 'bat', flies: true, brood: 'spark' },
  moonmite:   { hp: 11, atk: 2.8, r: 0.8, xp: 9, gold: 12, weak: 'bash', resist: 'slash', speed: 1.3, atkCd: 1.4, mind: 'beetle' },
  starjelly:  { hp: 8, atk: 2.2, r: 0.7, xp: 9, gold: 12, weak: 'slash', resist: 'bash', atkCd: 1.6, mind: 'wasp', flies: true },
  voideye:    { hp: 8, atk: 2.5, r: 0.7, xp: 9, gold: 12, weak: 'stab', resist: 'bash', atkCd: 1.5, mind: 'wisp', flies: true },
  starmoth:   { hp: 8, atk: 2.4, r: 0.7, xp: 9, gold: 12, weak: 'slash', resist: 'stab', atkCd: 1.4, mind: 'bat', flies: true },
  drone:      { hp: 19, atk: 3.4, r: 0.5, xp: 11, gold: 15, weak: 'bash', resist: 'stab', speed: 0.7, atkCd: 2.5, mind: 'golem' },
  bossWarden: { hp: 96, atk: 4.4, r: 1.25, xp: 100, gold: 260, weak: 'bash', resist: 'slash', speed: 0.65, atkCd: 2.2, crush: 1.8, among: 1.3, rank: 'boss', mind: 'golem' },
  bossStag:   { hp: 110, atk: 4.8, r: 1.25, xp: 70, gold: 190, weak: 'stab', resist: 'bash', speed: 1.15, atkCd: 2.4, crush: 0.9, among: 1.2, rank: 'boss', mind: 'beetle', brood: 'wolf' },
};

// Traps. live: the seconds out of each round (every) that a trap on a timer is dangerous.
// Pits have spikes, water or embers at the bottom for whoever misses a jump.
export const TRAPS = {
  spikes: { every: 2.7, live: 1.0, atk: 3 }, flame: { every: 3.0, live: 1.2, atk: 3 }, blade: { every: 2.8, live: 0.9, atk: 4 },
  rock: { atk: 4 }, dart: { atk: 2.6 },
};
const PIT = { spikes: 3, embers: 2.5, water: 0 };
const MINI = { hp: 4.5, atk: 1.25, gold: 8, xp: 6 };          // a mini boss beside one of its own kind

// Bosses are never a sure thing. low to high: how far any blow of theirs swings either side of its usual strength.
// crush: the chance that one is a crushing blow, which also takes a share of the whole health of whoever it lands on, however strong they are.
// armour: how much of that share the right armour keeps out (armourOf in gear.js): it softens the blow, and never stops it
// through: the part of a boss's ordinary blow that always gets past defence
// temper: some days it is calm and some days it is raging: how many times likelier crushing blows are for the whole of one fight
// reach: how far round it a blow catches the rest of a party   among: the chance of a crushing blow on each of a party, against one alone
// A boss that lands few blows in a fight has a better chance with each (crush in MOBS, as a multiple); the first dungeon's has a worse one.
// among in MOBS: how much health a boss gains for each extra adventurer, as a multiple, where one is too easy or too hard on a party.
export const BOSS = { low: 0.2, high: 1.9, crush: 0.2, share: [0.3, 0.75], armour: 0.5, through: 0.4, reach: 1.5, temper: [0.35, 2.4], among: 1 };
// Defence softens a blow, but never stops it: at least this part of it always comes through.
export const THROUGH = 0.25;
const softened = (blow, def, through = THROUGH) => Math.max(blow - def, blow * through);

// A dungeon that has been beaten can be gone into again on a harder setting. tough: creatures and traps
// against the usual   power: the dungeon's rating against the usual   pay: gold   xp: experience   finds: what the treasure holds
export const HARD = [{ name: 'Normal', tough: 1, power: 1, pay: 1, xp: 1, finds: 1 }, { name: 'Hard', tough: 1.4, power: 1.4, pay: 1.3, xp: 1.7, finds: 2 }, { name: 'Very hard', tough: 1.9, power: 1.85, pay: 1.7, xp: 2.6, finds: 3 }, { name: 'Deadly', tough: 2.75, power: 2.6, pay: 2.2, xp: 4, finds: 4 }];
export const ratedOf = (level, hard = 0, many = 1) => level.power.map((p) => Math.round(p * HARD[hard].power) * many);      // many: how many go in together

// The hidden rooms on a floor. The older floors have one at most.
export const secretsOf = (f) => f.secrets || (f.secret ? [f.secret] : []);

export class DungeonRun {
  constructor(level, heroSave, seed = 1, opts = {}) {
    this.level = level;
    this.rand = rng(seed); this.artDice = rng(seed * 31 + level.id * 7919 + 3); this.voice = new Narrator(seed, heroSave.voice, heroSave.kin || null, heroSave.name || 'Me', heroSave.said || null);      // said: which lines they have used on earlier runs, so they are not heard again too soon
    this.voice.misplaced = misplaced(level);
    this.t = 0; this.events = []; this.finished = false; this.result = null; this.ending = null;
    this.allowNudges = opts.nudges !== false; this.nudgesUsed = 0; this.repeat = !!opts.repeat;
    this.timers = []; this.nextId = 1; this.clouds = [];

    const traits = heroSave.traits || ['Kind', 'Curious'], kit = kitOf(heroSave), gear = gearOf(heroSave), mood = heroSave.mood || 0, s = heroStats(heroSave.level || 1, traits, kit, mood);
    const weapons = (heroSave.weapons || []).filter((w) => WEAPONS[w]); if (!weapons.length) weapons.push('sword');
    this.many = Math.min(CROWD.count.length, 1 + (opts.mates || []).length); this.packs = CROWD.count[this.many - 1]; this.odd = 0;
    this.hard = HARD[opts.hard || 0]; this.hardness = opts.hard || 0;
    this.tough = (level.tough || 1) * this.hard.tough;          // how much hardier this dungeon's creatures are than the plain kind
    this.style = STYLES[heroSave.style] || STYLES.steady;
    this.form = 0.86 + this.rand() * 0.28;  // the day they are having: some days every blow lands, some days none do
    this.byHand = {}; this.learned = {}; this.felt = {}; this.fought = {}; this.left = { gold: 0, gems: 0, materials: {} }; this.armedFor = null;
    this.hero = {
      name: heroSave.name || 'Adventurer', x: 0, y: 0, px: 0, py: 0, face: 1,
      hp: s.hpMax, hpMax: s.hpMax, atk: s.atk, def: s.def, level: heroSave.level || 1, xp: Math.max(heroSave.xp || 0, s.xpFrom), xpNext: s.xpNext, xpFrom: s.xpFrom,
      gold: 0, gems: 0, materials: {}, weapons, wield: weapons[0], weapon: WEAPONS[weapons[0]].blow, traits, kit, gear, mood, lv: heroSave.lv || null, power: powerOf(s, weapons, heroSave.potions || 0, false, heroSave), potions: heroSave.potions || 0, heals: heroSave.heals || POTION.heals,
      shield: armourOf(heroSave.worn, armourFor(level, opts.hard || 0)), slots: heroSave.slots || PACKS[0].slots, auto: heroSave.auto !== false, drinkAt: drinkAt(heroSave.voice), knows: { ...(heroSave.knows || {}) }, look: heroSave.look || 1, voice: this.voice.voice, voiceKnown: heroSave.voiceKnown !== false, style: heroSave.style || 'steady', kin: heroSave.kin || null, speed: (traits.includes('Hasty') ? 1.08 : 1) * (this.style.walk || 1) * gear.walk * ((PACE[heroSave.voice] || {}).walk || 1),
      state: 'climb', node: null, vy: 0, falling: false, cd: 0.4, hurt: 0, web: 0, act: null, attack: null, dodge: null, guard: 0, stepT: 0,
    };
    if (level.goldStack || this.hard.pay > 1) this.hero.goldStack = Math.round((level.goldStack || STACK.gold) * this.hard.pay);
    this.quests = (opts.quests || []).map((q) => ({ ...q, got: 0, floors: this.spread(q, level) })); this.errands = [];
    if (heroSave.health !== undefined && heroSave.health < 1) this.hero.hp = Math.max(1, Math.round(s.hpMax * heroSave.health));      // they set out as hurt as they were
    this.drunkFor = heroSave.drunk || 0;    // seconds of the run they will still be feeling their last drink
    this.who = heroSave; this.limber = !!heroSave.limber;
    if (heroSave.limber) { this.hero.atk = Math.round(this.hero.atk * 1.05 * 10) / 10; this.hero.speed *= 1.06; }      // fresh from exercise
    if (opts.weak) { this.hero.hp = this.hero.hpMax = 9; this.hero.atk = 2; }      // testing aid: an underpowered hero
    this.hero.handsMax = GOD_HAND.strikes(heroSave.hand || 0); this.hero.hands = this.hero.handsMax; this.pointedAt = -9; this.goSee = null; this.goVia = null; this.orders = { given: 0, kept: 0 }; this.popLeft = opts.left > 0 ? opts.left : null;      // the player's hand: strikes left, when it last pointed, and what it sent them to look at
    this.startHp = this.hero.hpMax;
    // Companions who came along. They walk in the leader's steps, and when there is a fight each picks
    // their own creature and goes for it. Their spare pack slots carry for everyone.
    this.mates = (opts.mates || []).map((m, i) => this.makeMate(m, i));
    this.talkRand = rng(seed * 31 + 7); this.hushUntil = 0;      // who speaks has its own dice, so talk never changes how a run goes
    this.mates.forEach((c, i) => { const m = opts.mates[i]; c.talker = new Narrator(seed + 101 * (i + 1), m.voice, m.kin || null, m.name || 'Me', null); c.talker.misplaced = this.voice.misplaced; });
    this.trail = []; this.trailN = 0;
    // Goats that came with them. They are not counted as members of the party: the dungeon is no harder for them.
    this.goats = (opts.goats || []).map((g, i) => {      // a village goat, or a pet from the Pet shop (g.kind: src/game/pets.js)
      const P = PETS[g.kind], grow = P ? petGrow(g.xp) : 1, hp = Math.round(this.hero.hpMax * (P ? P.hp : BUTT.health) * grow);
      return { ...g, hp: Math.max(1, Math.round(hp * (g.health ?? 1))), hpMax: hp, might: (P ? P.might : BUTT.might) * grow, wait: P ? P.wait : BUTT.wait, reach: P ? P.reach : 3.2, cover: P ? P.cover : BUTT.cover, how: P ? P.how : 'bite', bash: !P || ['goat', 'boar', 'bear', 'beetle'].includes(g.kind), x: 0, y: 0, px: 0, py: 0, face: 1, state: 'climb', still: false, cd: this.petFirst(P) ? 0 : 0.8 + 0.5 * i, hurt: 0, butt: null, out: false, hits: 0, struck: new Set(), mend: 6 };
    });
    this.dots = [];                         // poison on creatures, from snakes
    this.steps = [];                        // where the leader has been, for the goats to follow
    this.share = this.many > 1 ? CROWD.learn / CROWD.count[this.many - 1] : 1;      // the share of a kill's experience each one gets: there are that many more to kill
    for (const c of this.mates) { this.hero.slots += Math.max(0, c.slots - c.weapons.length - c.potions); this.startHp += c.hpMax; }
    this.power = this.mates.length ? partyPower([heroSave, ...(opts.mates || [])]) : this.hero.power;

    this.stats = { taken: 0, kills: 0, spawned: 0, weakHits: 0, crits: 0, dodges: 0, cleanFights: 0, deeds: 0, deedsOffered: 0, goldPossible: 0, xp: 0, levels: 0, secrets: 0, potions: 0, swaps: 0, killed: {} };
    for (const f of level.floors) {                        // what the whole dungeon holds, for the treasure grade
      for (const st of f.stops) { if (st.gold) this.stats.goldPossible += this.paid(st.gold) * (st.type === 'treasure' && this.repeat ? 0.5 : 1); if (st.type === 'cocoon') this.stats.deedsOffered++; }
      for (const s of secretsOf(f)) this.stats.goldPossible += this.paid(s.gold) + s.gems * this.many * 15;
    }
    this.flags = { arrived: false, stairs: false, bossHalf: false, full: false };
    this.fight = null; this.replan = false; this.nextIdle = 9; this.nextMuse = 18 + this.rand() * 14; this.nextPause = 9;      // the first stop on the way (PACE); no draw from rand here, so a run's dice fall as before
    this.mobs = [];
    this.enterFloor(0);
    this.say(this.mates.length ? 'together' : this.repeat ? 'startAgain' : 'start');
    // not strong enough for this place? say so on the way in, while there is still time to be called back
    if (this.form < 0.92 || this.form > 1.08) this.after(7, () => { if (!this.ending) this.say(this.form < 1 ? 'formLow' : 'formHigh'); });
    if (this.quests.length) this.after(12, () => { if (!this.ending) this.say('questStart'); });
    if (level.power && this.power < ratedOf(level, this.hardness, this.many)[0]) this.after(3.5, () => { if (!this.ending && (this.say('tooHard') || !talkNow())) this.emit('warn', {}); });
  }

  // ── small helpers ──
  paid(n, many = this.many) { return (this.hard.pay === 1 ? n : Math.round(n * this.hard.pay)) * many; }      // many: a share for each of them
  emit(type, data = {}) { this.events.push({ type, t: this.t, ...data }); }
  drunk() { return this.t < this.drunkFor; }
  say(kind, about) {
    if (!this.mates.length) { const text = this.voice.line(kind, this.t, about); if (text) this.emit('say', { text: this.drunk() ? slur(text) : text, kind }); return !!text; }
    if (this.t < this.hushUntil && !SPEAK_ANYWAY.has(kind)) return false;      // somebody else is still talking
    let who = null; if (CHATTER.has(kind)) { const up = this.mates.filter((c) => !c.out), r = this.talkRand() * (up.length + 2); if (r >= 2) who = up[Math.floor(r - 2)]; }      // the leader twice as often as any one of the rest
    const v = who ? who.talker : this.voice; v.who = this.lost || null;
    const text = v.line(kind, this.t, about); if (!text) return false;
    this.spoken(text, kind, who);
    if (kind === 'mateOut' && /is dead\.$/.test(text)) { const name = this.lost; this.after(this.hushUntil - this.t + 0.2, () => { this.lost = name; this.answer(who, 'notDead'); }); return true; }      // somebody will not have that
    if (CHATTER.has(kind) && this.talkRand() < REPLY.chance) this.after(this.hushUntil - this.t + REPLY.after, () => this.answer(who));      // once the line has been read
    return true;
  }
  spoken(text, kind, who) { this.emit('say', { text: this.drunk() && !who ? slur(text) : text, kind, ...(who ? { who: who.mate } : {}) }); this.hushUntil = this.t + 1.4 + text.length * 0.055; }
  // Somebody else in the party answers whoever spoke last (by: a companion, or null for the leader)
  answer(by, kind = 'reply') {
    if (this.ending || (this.t < this.hushUntil && kind === 'reply')) return;
    const can = [...(by ? [null] : []), ...this.mates.filter((c) => !c.out && c !== by)]; if (!can.length) return;
    const who = can[Math.floor(this.talkRand() * can.length)], v = who ? who.talker : this.voice; v.who = this.lost || null;
    const text = v.line(kind, this.t); if (text) this.spoken(text, kind, who);
  }
  after(sec, fn) { this.timers.push({ at: this.t + sec, fn }); }
  drain() { const e = this.events; this.events = []; return e; }

  // ── what they know, and what they carry ──
  // Does the adventurer know what hurts this kind of creature?
  knowsOf(kind, who = this.hero) { const d = MOBS[kind]; return (who.knows[d.like || kind] || 0) >= KNOW_AT[d.rank === 'boss' ? 'boss' : 'normal']; }
  learn(kind, n = 1) {
    const d = MOBS[kind], k = d.like || kind, h = this.hero, before = this.knowsOf(kind), got = n * (h.traits.includes('Curious') ? 2 : 1) * (this.style.learn || 1) * h.gear.learn;
    h.knows[k] = (h.knows[k] || 0) + got; this.learned[k] = (this.learned[k] || 0) + got;
    if (!before && this.knowsOf(kind)) { this.armedFor = null; this.emit('learned', { kind: k, x: h.x, y: h.y }); this.say('learned', k); }
    for (const c of this.mates) if (!c.out) { const more = n * (c.traits.includes('Curious') ? 2 : 1) * c.gear.learn; c.knows[k] = (c.knows[k] || 0) + more; c.learned[k] = (c.learned[k] || 0) + more; }      // those alongside saw it too
  }
  equip(w, why) {
    const h = this.hero; if (w === h.wield || !h.weapons.includes(w)) return;
    h.wield = w; h.weapon = WEAPONS[w].blow; h.cd = Math.max(h.cd, 0.5); this.stats.swaps++;
    this.emit('equip', { weapon: w, why, x: h.x, y: h.y });
    // they always say so. If they have only just spoken (naming the creature, as a rule), the words about the weapon wait until that has been read
    this.weaponWords(h, w, why === 'try' ? 'tryOther' : 'equip');
  }
  // What somebody says about the weapon they have just taken up. Nobody is talked over for it: the words wait their turn (three times at most, then they are dropped).
  weaponWords(who, w, line, tries = 3) {
    const lead = who === this.hero, wait = Math.max(lead ? (this.voice.spoke ?? -9) + 2.4 - this.t : 0, this.mates.length ? this.hushUntil - this.t + 0.3 : 0);
    if (wait > 0) { if (tries > 0) this.after(wait, () => this.weaponWords(who, w, line, tries - 1)); return; }
    if (who.wield !== w || who.out || this.finished || this.ending) return;
    if (lead && !this.mates.length) { this.say(line, plainOf(w)); return; }
    const v = lead ? this.voice : who.talker, text = v && v.line(line, this.t, plainOf(w)); if (text) this.spoken(text, line, lead ? null : who);
  }
  // An order from the player's hand, for the report card: given, and whether it was kept (some are kept at once, some only later).
  order(kept) { this.orders.given++; if (kept) this.orders.kept++; }
  // How much harm a weapon would do a creature in someone's hands, and the attack they have with what they hold.
  worth(who, w, d) { const W = armOf(who, w), b = W.blow; return (who.atk + (W.atk || 0)) * (b === d.weak ? 1.5 : b === d.resist ? 0.5 : 1) / (W.swing || 1); }
  might(who) { return who.atk + (armOf(who, who.wield).atk || 0); }
  // Take up the best weapon carried for a creature, going by what the adventurer knows of it.
  arm(m) {
    const h = this.hero, d = MOBS[m.kind]; if (!h.auto || h.weapons.length < 2 || !this.knowsOf(m.kind)) return;
    const worth = (w) => this.worth(h, w, d);
    let best = h.wield; for (const w of h.weapons) if (worth(w) > worth(best)) best = w;
    this.equip(best, 'known');
  }
  drink() {
    const h = this.hero; if (h.potions <= 0 || h.hp <= 0 || h.hp >= h.hpMax) return false;
    h.potions--; this.stats.potions++; const n = Math.min(h.hpMax - h.hp, h.heals); h.hp += n;
    this.emit('heal', { x: h.x, y: h.y, amount: n, potion: true }); this.say('potion');
    return true;
  }
  packUsed() { return slotsUsed(this.hero); }
  // Put something found into the pack. Returns how much of it fitted; the rest stays where it lay.
  stow(what, n, item) {
    const h = this.hero, size = what === 'gold' ? h.goldStack || STACK.gold : what === 'gems' ? STACK.gems : STACK.material;
    const have = what === 'gold' ? h.gold : what === 'gems' ? h.gems : (h.materials[item] || 0);
    let room = (size - have % size) % size + Math.max(0, h.slots - this.packUsed()) * size;
    // coins and gems come first: mushrooms and shards are tipped out to make room for them
    while (room < n && what !== 'material') {
      const names = Object.keys(h.materials); if (!names.length) break;
      const odd = (k) => h.materials[k] % STACK.material || STACK.material, k = names.reduce((a, b) => (odd(b) < odd(a) ? b : a)), out = odd(k);
      h.materials[k] -= out; if (!h.materials[k]) delete h.materials[k];
      this.left.materials[k] = (this.left.materials[k] || 0) + out; room += size;
      this.emit('tipped', { item: k, amount: out, x: h.x, y: h.y }); this.say('tipped');
    }
    const kept = Math.min(n, room), lost = n - kept;
    if (what === 'gold') h.gold += kept; else if (what === 'gems') h.gems += kept; else if (kept) h.materials[item] = have + kept;
    if (lost > 0) {
      if (what === 'material') this.left.materials[item] = (this.left.materials[item] || 0) + lost; else this.left[what] += lost;
      this.flags.full = true; if (this.many < 2 || !(this.t < this.fullT)) { this.fullT = this.t + 8; this.emit('full', { x: h.x, y: h.y, what, item, lost }); this.say('packFull'); }
    }
    return kept;
  }

  // Arrive at the top of a floor: its creatures wake nothing yet, and the way down starts with a ladder.
  enterFloor(index) {
    const h = this.hero, f = this.level.floors[index];
    this.floorIndex = index; this.floor = f; this.dots = [];      // poison stays on the floor left behind: it killed creatures there, and split slimes onto this one
    this.grid = f.grid.clone(); this.nav = new Nav(this.grid);
    this.mobs = []; this.clouds = []; this.bolts = [];
    this.traps = (f.traps || []).map((t, i) => ({ ...t, i, phase: this.rand() * 3, seen: false, rolled: false, spent: false, cool: 0, fall: null, waited: 0 }));
    this.emit('floor', { index, count: this.level.floors.length });
    for (const m of f.mobs) { const first = this.spawn(m.kind, m.x, m.y, m); if (this.many > 1) this.crowd(first, f.mobs); }
    this.secrets = secretsOf(f).map((at) => ({ at, state: 'hidden', rolled: false }));       // each: hidden → wanted → open → looted
    this.secret = this.secrets[0] || { at: null, state: 'none', rolled: false };             // the one being dealt with, or the first
    this.stopAt = 0; this.done = {};
    this.errands = this.quests.length ? this.placeErrands(index) : [];
    this.route = null; this.seg = 0; this.arriveDo = null; this.fight = null;
    h.node = null; h.x = f.start.x + 0.5; h.y = this.grid.h + 2.4; h.px = h.x; h.py = h.y;
    h.falling = false; h.vy = 0; h.act = null; h.attack = null; h.dodge = null; h.leap = null; h.web = 0; h.state = 'climb';
    this.trail = []; this.trailN = 0; this.steps = [];
    for (const g of this.goats || []) { g.x = g.px = h.x; g.y = g.py = h.y; g.butt = null; if (!g.out) { g.state = 'climb'; if (index > 0) g.hp = Math.min(g.hpMax, g.hp + Math.round(g.hpMax * 0.25)); } }
    for (const c of this.mates) { c.i = 0; c.free = null; c.foe = null; c.dodge = null; c.web = 0; c.x = c.px = h.x; c.y = c.py = h.y; if (!c.out) c.state = 'climb'; }
    if (index > 0) {
      const part = this.party().some((p) => p.traits.includes('Medic')) ? 0.3 : 0.15, heal = Math.min(h.hpMax - h.hp, Math.round(h.hpMax * (part + h.gear.mend)));      // a breather on the ladder
      if (heal > 0) { h.hp += heal; this.emit('heal', { x: h.x, y: this.grid.h - 2, amount: heal }); }
      for (const c of this.mates) if (!c.out) c.hp = Math.min(c.hpMax, c.hp + Math.round(c.hpMax * (part + c.gear.mend)));
      if (!this.level.area || !this.say('place', this.level.theme)) this.say('deeper');
    }
  }

  // ── quests: what somebody in town asked for, put where it can be reached ──
  // Which floors a quest is on: things to find are spread over the floors above the boss, one creature or one person is about half way down.
  spread(q, level) {
    const n = level.floors.length, open = Math.max(1, n - 1);
    return Array.from({ length: q.type === 'find' ? q.n : 1 }, (_, i) => Math.min(open - 1, Math.floor((i + 0.6) / (q.type === 'find' ? q.n : 1) * open)));
  }
  // Its own dice, so that a run with a quest is as fixed as any other.
  placeErrands(index) {
    const out = [], seq = [], nav = this.nav, stops = this.floor.stops, at = (s) => nav.node(s.standAt[0], s.standAt[1]), start = nav.node(this.floor.start.x, this.floor.start.y);
    const open = [...nav.nodes.values()].filter((n) => n.floor && !n.ladder && n.h % 1 === 0 && this.grid.air(n.x, n.y + 1) && [-1, 1].every((d) => { const m = nav.node(n.x + d, n.y); return m && m.floor && !m.ladder; })
      && !this.traps.some((t) => n.x >= t.x0 - 2 && n.x <= t.x1 + 2 && Math.abs(n.y - t.y) < 3) && !stops.some((s) => Math.abs(s.x - n.x - 0.5) < 3 && Math.abs(s.y - n.y) < 3) && Math.abs(n.x - this.floor.start.x) + Math.abs(n.y - this.floor.start.y) > 6);
    const loose = [...nav.nodes.values()].filter((n) => n.floor && !n.ladder && n.h % 1 === 0 && this.grid.air(n.x, n.y + 1) && !this.traps.some((t) => n.x >= t.x0 - 1 && n.x <= t.x1 + 1 && Math.abs(n.y - t.y) < 3) && !stops.some((s) => Math.abs(s.x - n.x - 0.5) < 1.4 && Math.abs(s.y - n.y) < 2));      // for floors that are all narrow ledges
    seq.push({ node: start }); for (const s of stops) seq.push({ node: at(s), stop: true });      // everywhere they will go on this floor, in order; each errand is slipped in between two of them
    this.quests.forEach((q, qi) => q.floors.forEach((f, piece) => {
      if (f !== index) return;
      const dice = rng(this.level.id * 1009 + index * 131 + qi * 17 + piece * 7 + 5);
      for (let tries = 0; tries < 160; tries++) {
        const from2 = tries < 60 && open.length ? open : loose, n = from2[Math.floor(dice() * from2.length)]; if (!n) break; if (out.some((e) => Math.abs(e.node.x - n.x) + Math.abs(e.node.y - n.y) < 5)) continue;
        // when to go for it: wherever it is least out of the way
        const near = seq.map((s, i) => [Math.abs(s.node.x - n.x) + Math.abs(s.node.y - n.y) * 2, i]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((p) => p[1]); let best = null;
        for (const i of near) for (const k of [i, i + 1]) {
          if (k < 1 || k >= seq.length) continue;
          const from = seq[k - 1].node, to = seq[k].node, there = nav.path(from, n), back = there && nav.path(n, to), usual = back && nav.path(from, to);
          if (usual && (!best || there.length + back.length - usual.length < best.cost)) best = { cost: there.length + back.length - usual.length, k };
        }
        if (!best) continue;
        const e = { q, type: q.type, node: n, x: n.x + 0.5, y: n.h, after: seq.slice(0, best.k).filter((s) => s.stop).length, state: 'wanted', since: 0, mob: null, id: out.length };
        if (q.type === 'hunt') {
          const m = this.spawn(q.mob, e.x, e.y + (MOBS[q.mob].flies ? 2 : 0), { name: q.name });
          this.stats.goldPossible += this.paid(MOBS[m.kind].gold * 4) - this.paid(MOBS[m.kind].gold) / this.packs; m.errand = e; m.big = 1.5; m.r *= 1.3; m.hp = m.hpMax = Math.round(m.hpMax * 3.2); m.atk *= 1.15; e.mob = m;
        }
        out.push(e); seq.splice(best.k, 0, { node: n, e }); break;
      }
    }));
    return seq.filter((s) => s.e).map((s) => s.e);
  }
  // They have reached what they were sent for.
  arriveErrand(e) {
    const h = this.hero;
    if (e.type === 'hunt') {
      if (!e.since) e.since = this.t;
      if (e.mob.dead) { e.state = 'done'; return; }
      if (!e.mob.awake) this.wake(e.mob);
      if (this.t - e.since > 30) e.state = 'lost';            // it has got itself somewhere they cannot follow
      return;
    }
    h.face = 1;
    this.doAct(e.type === 'rescue' ? 'reach' : 'loot', e.type === 'rescue' ? 1.6 : 1.0, () => this.gotErrand(e));
  }
  gotErrand(e) {
    if (e.state === 'done') return;
    e.state = 'done'; e.q.got++;
    this.emit('quest', { id: e.q.id, errand: e.id, kind: e.type, x: e.x, y: e.y, got: e.q.got, n: e.q.n, thing: e.q.thing || e.q.name, icon: e.q.icon });
    this.say(e.type === 'find' ? 'questFind' : e.type === 'rescue' ? 'questRescue' : 'questWon');
  }

  // With a party there is a pack of everything: several of each creature, close together, and what wakes one wakes them all.
  crowd(first, all) {
    if (first.rank === 'boss') return;
    const g = this.grid, d = MOBS[first.kind], cx = Math.floor(first.x), cy = Math.floor(first.y), walkers = all.filter((m) => !MOBS[m.kind].flies && !MOBS[m.kind].rank && m.kind !== 'mimic');
    first.pack = first.id;
    const spots = [];                                        // for those that fly or hang: cells like the first one's, nearest first
    if (d.flies) for (let dx = 1; dx <= 4; dx++) for (const s of [-1, 1]) if (g.air(cx + s * dx, cy) && g.clear(first.x, first.y, cx + s * dx + 0.5, cy + 0.5) && (d.mind === 'wasp' || d.mind === 'wisp' || g.solid(cx + s * dx, cy + 1) === g.solid(cx, cy + 1))) spots.push(cx + s * dx + 0.5);
    for (let k = 1; k < this.packs; k++) {
      const s = k % 2 ? 1 : -1, off = Math.ceil(k / 2) * (0.6 + this.rand() * 0.7) * s, hover = d.mind === 'wasp' || d.mind === 'wisp' ? (this.rand() - 0.5) * 1.3 : 0;
      // nobody believes in a whole row of chests: a mimic has some of the floor's other creatures round it
      const kind = first.kind === 'mimic' && walkers.length ? walkers[Math.floor(this.rand() * walkers.length)].kind : first.kind;
      const x = d.flies ? (spots.length ? spots[(k - 1) % spots.length] : first.x + off * 0.3) : clamp(first.x + off, first.span[0], first.span[1]);
      const y = d.flies ? (hover && g.air(Math.floor(x), Math.floor(first.y + hover)) && g.air(Math.floor(x), Math.floor(first.y + hover - 0.4)) ? first.y + hover : first.y) : this.nav.groundAt(x, first.ground), m = this.spawn(kind, x + (d.flies ? (this.rand() - 0.5) * 0.5 : 0), y);
      m.pack = first.id; m.t = this.rand() * 4; m.face = this.rand() < 0.5 ? 1 : -1;
    }
  }
  spawn(kind, x, y, extra = {}) {
    const d = MOBS[kind], tough = this.tough * (d.rank === 'boss' ? 1 : CROWD.tough[this.many - 1] ?? 1), hp = Math.round(d.hp * tough * (d.rank === 'boss' ? 1 + CROWD.boss * (d.among || 1) * (this.many - 1) : 1)), ground = d.flies ? null : this.nav.nearestFloor(x, y), span = ground ? this.nav.span(ground) : null;
    const m = {
      id: this.nextId++, kind, mind: d.mind, name: extra.name || kind, rank: d.rank || 'normal', x, y, px: x, py: y, homeX: x, homeY: y, ground: ground ? ground.h : y,
      hp, hpMax: hp, atk: d.atk * tough, r: d.r, face: -1, awake: !!extra.awake, state: extra.state || { bat: 'sleep', spider: 'lurk', boss: 'sleep', mimic: 'box' }[d.mind] || 'idle',
      t: 0, cd: extra.awake ? 0.5 : 0, cd2: 0, flash: 0, vx: extra.vx || 0, cycle: this.rand(), hop: 0, timer: 0, side: 1, dead: false, safe: extra.awake ? 0.25 : 0,
      span: span ? [span[0] - 0.5 + d.r * 0.7, span[1] + 0.5 - d.r * 0.7] : null, dropTo: extra.dropTo,
    };
    if (extra.mini) { m.mini = true; m.big = extra.mini; m.r *= 1.3; m.hp = m.hpMax = Math.round(m.hpMax * MINI.hp); m.atk *= MINI.atk; }      // a mini boss: one of the dungeon's own creatures, grown large and named
    this.mobs.push(m); this.stats.spawned++; this.stats.goldPossible += this.paid(d.gold * (m.mini ? MINI.gold : 1)) / (d.rank === 'boss' || m.mini ? 1 : this.packs);      // counted as kill() pays it, harder settings included
    this.emit('spawn', { id: m.id, kind });
    return m;
  }

  // The player's hand points at a place. A creature there is struck if there are god-hand strikes left; otherwise the adventurer
  // answers according to what it is, stops a moment if nothing is pressing (which costs them the time), and may walk over to
  // something worth a look. A trap pointed at is a trap seen.
  point(x, y) {
    const h = this.hero; if (!Number.isFinite(x) || !Number.isFinite(y) || this.t < this.pointedAt + 1.2) return false;
    this.pointedAt = this.t; this.nudgesUsed++;
    if (Math.abs(x - h.x) < 0.7 && y > h.y - 0.3 && y < h.y + 2.1) { this.say('poked'); h.hurt = Math.max(h.hurt, 0.12); return true; }      // a tap on the adventurer themself
    const calm = !this.fight && !h.act && !h.attack && !h.falling && !h.leap && !h.dodge && !h.downed && h.node && h.node.floor && !h.node.ladder && !this.nearestThreat();
    const stop = (sec) => { if (calm) { h.face = Math.sign(x - h.x) || h.face; this.doAct('muse', sec, () => {}); } };
    let m = null, md = Infinity;
    for (const q of this.mobs) { if (q.dead) continue; const d = Math.hypot(q.x - x, (q.span ? q.y + q.r * 0.7 : q.y) - y); if (d < q.r + 0.7 && d < md) { md = d; m = q; } }
    if (m && h.hands > 0 && m.awake && !(m.safe > 0)) {      // the god hand comes down on it
      const dmg = Math.max(2, Math.round(this.might(h) * GOD_HAND.hit * GOD_HAND.power(h.level)));      // stronger with every level the adventurer has gained
      h.hands--; m.hp -= dmg; m.flash = 0.2;
      this.emit('smite', { id: m.id, kind: m.kind, x: m.x, y: m.span ? m.y + m.r : m.y, dmg, left: h.hands });
      if (m.rank === 'boss' && !this.flags.bossHalf && m.hp > 0 && m.hp <= m.hpMax / 2) { this.flags.bossHalf = true; this.say('bossHalf'); } else this.say('smite');
      if (m.hp <= 0) this.kill(m);
      return true;
    }
    if (m) { if (!m.told) { m.told = true; this.order(false); } this.say(m.rank === 'boss' ? 'pointBoss' : 'pointMob'); stop(0.5); return true; }      // "that one": kept when it is beaten
    const t = this.traps.find((q) => !q.spent && x > q.x0 - 0.7 && x < q.x1 + 1.7 && Math.abs(q.y - y) < 1.6);
    if (t) { if (!t.seen) { t.rolled = true; t.seen = true; this.emit('trapSeen', { trap: t.i, x: (t.x0 + t.x1 + 1) / 2, y: t.y }); this.order(true); } this.say('pointTrap'); stop(0.7); return true; }
    // something worth walking over to: a ladder, or wherever the dungeon has a thing to stop at (a chest, a cocoon, a spring)
    const cx = Math.floor(x), cy = Math.floor(y); let ladder = [0, 1, -1].map((dy) => (this.grid.ladder(cx, cy + dy) ? this.nav.node(cx, cy + dy) : null)).find(Boolean), via = null;
    if (ladder) {                                              // a ladder pointed at is a ladder to climb: to the end of it nearer them, then along it to the other end (never a jump down beside it)
      let lo = ladder.y, hi = ladder.y; const on = (yy) => this.grid.ladder(cx, yy) && this.nav.node(cx, yy);
      while (on(lo - 1)) lo--; while (on(hi + 1)) hi++;
      const a = this.nav.node(cx, lo), b = this.nav.node(cx, hi), top = Math.abs(hi - h.y) < Math.abs(lo - h.y); via = top ? b : a; ladder = top ? a : b;
    }
    const thing = this.floor.stops.find((s) => s.standAt && Math.abs(s.standAt[0] + 0.5 - x) < 1.6 && Math.abs(s.standAt[1] - y) < 2);
    const to = ladder || (thing ? this.nav.node(thing.standAt[0], thing.standAt[1]) : null), near = via || to;
    if (to && calm && this.secret.state !== 'wanted' && this.secret.state !== 'open' && Math.abs(near.x + 0.5 - h.x) < 9 && Math.abs((near.h ?? near.y) - h.y) < 5 && (via ? via !== to : Math.abs(to.x + 0.5 - h.x) > 1.2) && this.nav.path(h.node, near)) {
      this.goSee = to; this.goVia = via; this.replan = true; this.order(false); this.say('pointThing'); return true;      // kept when they get there
    }
    if (to) this.order(false);                                 // sent to look at something, and too busy or too far off to go
    this.say(to ? 'pointThing' : 'pointed'); stop(to ? 0.6 : 0.9);
    return true;
  }
  // The hand picks the adventurer up. They hang there wriggling, safe from harm, while the clock runs on; set down, they
  // are back exactly where they were. Never for longer than LIFT.most seconds, nor again within LIFT.again.
  lift() {
    const h = this.hero; if (h.lifted || this.t < (this.liftedAt ?? -99) + LIFT.again || h.downed || h.falling || h.leap || h.dodge || !h.node || h.state === 'climb' || h.state === 'descend') return false;
    h.lifted = { t: 0 }; h.attack = null; this.liftedAt = this.t; this.nudgesUsed++; this.emit('lift', { x: h.x, y: h.y }); this.say('lifted'); return true;
  }
  setDown() { const h = this.hero; if (!h.lifted) return false; h.lifted = null; h.cd = Math.max(h.cd, 0.4); this.emit('land', { x: h.x, y: h.y, fall: 2 }); this.say('dropped'); return true; }
  // ── nudges from the player ──
  nudge(kind) {
    const pack = kind === 'potion' || kind === 'auto' || kind.startsWith('equip:');      // the player's own hand in the pack is always allowed, nudges or no
    if ((!this.allowNudges && !pack) || this.finished || this.ending) return false;
    if (kind === 'retreat') { this.retreat(); return true; }
    // the player's own hand in the pack: drink a draught, change weapon, or hand the pack back to the adventurer
    if (kind === 'potion') { if (!this.drink()) return false; this.nudgesUsed++; this.order(true); return true; }
    if (kind === 'auto') { this.hero.auto = !this.hero.auto; this.armedFor = null; this.emit('auto', { on: this.hero.auto }); return true; }
    if (kind.startsWith('equip:')) { const w = kind.slice(6), h = this.hero; if (w === h.wield || !h.weapons.includes(w)) return false; this.equip(w, 'told'); this.nudgesUsed++; this.order(true); return true; }
    if (kind === 'lift') return this.lift(); if (kind === 'drop') return this.setDown();
    if (kind.startsWith('point:')) { const [, x, y] = kind.split(':'); return this.point(Number(x), Number(y)); }      // the hand points at a place
    if (kind === 'secret' || kind.startsWith('secret:')) {      // 'secret:1' is the second hidden room of the floor
      const s = this.secrets[Number(kind.slice(7)) || 0];
      if (!s || s.state !== 'hidden' || this.secrets.some((q) => q.state === 'wanted' || q.state === 'open')) return false;
      const S = s.at, h = this.hero; this.secret = s;
      if (!h.node || !this.nav.path(h.node, this.nav.node(S.standAt[0], S.standAt[1]))) { this.say('noReach'); return false; }
      this.secret.state = 'wanted'; this.secret.told = true; this.order(false); this.nudgesUsed++; this.replan = true; this.say('secretNudge');      // kept when the wall comes down
      return true;
    }
    return false;
  }
  retreat() {
    if (this.finished || this.ending) return;
    this.nudgesUsed++; this.order(true); this.say('retreat');
    this.ending = { t: 0, kind: 'retreat', dur: 2.2 };
  }

  // ── one step of time ──
  tick() {
    if (this.finished) return;
    const dt = TICK; this.t += dt;
    for (let i = this.timers.length - 1; i >= 0; i--) if (this.timers[i].at <= this.t) this.timers.splice(i, 1)[0].fn();
    const h = this.hero; h.px = h.x; h.py = h.y;
    for (const m of this.mobs) { m.px = m.x; m.py = m.y; }
    this.tickMates(dt);
    if (this.goats.length) this.tickGoats(dt);

    if (this.ending) {
      this.ending.t += dt;
      h.state = { won: 'cheer', failed: 'down', retreat: 'retreat' }[this.ending.kind];
      if (this.ending.t >= this.ending.dur) { this.finished = true; this.result = this.grade(this.ending.kind); this.emit('done', { result: this.result }); }
      return;
    }
    this.tickHero(dt);
    for (const m of this.mobs) if (!m.dead) this.tickMob(m, dt);
    this.mobs = this.mobs.filter((m) => !m.dead);
    if (this.many > 1) this.jostle(dt);
    this.tickClouds(dt);
    if (this.traps.length) this.tickTraps(dt);
    if (this.bolts.length) this.tickBolts(dt);
  }

  // ── the adventurer ──
  tickHero(dt) {
    const h = this.hero;
    if (h.lifted) { h.lifted.t += dt; h.state = 'lifted'; h.hurt = Math.max(0, h.hurt - dt); if (h.lifted.t >= LIFT.most || this.ending) this.setDown(); return; }      // held up by the player's hand
    h.cd = Math.max(0, h.cd - dt); h.hurt = Math.max(0, h.hurt - dt);
    if (h.web > 0) h.web = Math.max(0, h.web - dt);

    if (h.dodge) {                                   // hopping clear of a blow
      const d = h.dodge; d.t += dt; const f = Math.min(1, d.t / d.dur);
      h.x = d.from + (d.to - d.from) * f; h.y = d.y + Math.sin(Math.PI * f) * 0.6; h.state = 'fall';
      if (f >= 1) { h.y = d.y; h.dodge = null; h.node = this.nav.nearestFloor(h.x, h.y); this.dropRoute(); }
      return;
    }
    if (h.falling) { this.follow(dt); return; }
    if (h.leap) { this.tickLeap(dt); return; }
    if (h.attack) {
      const a = h.attack; a.t += dt; h.state = 'attack';
      if (!a.hit && a.t >= 0.13) { a.hit = true; this.strike(a.target); }
      if (a.t >= 0.36) h.attack = null;
      return;
    }
    if (h.act) {
      h.act.t += dt; h.state = h.act.anim;
      if (h.act.t >= h.act.dur) { const a = h.act; h.act = null; a.done(); }
      return;
    }

    const onLadder = this.route && this.route[this.seg] && this.route[this.seg].kind === 'climb';
    const foe = onLadder || !h.node ? null : this.nearestThreat();
    if (foe) {
      if (!this.fight) this.fight = { taken: 0, kills: 0 };
      h.face = Math.sign(foe.x - h.x) || h.face;
      if (this.armedFor !== foe.id) {
        this.armedFor = foe.id; this.arm(foe);
        if (this.style.think && !foe.thought) { foe.thought = true; h.cd = Math.max(h.cd, this.style.think); this.say('think'); }      // an overthinker weighs it up first
      }
      if (this.many > 1 && this.mates.some((c) => !c.out && !c.free && c.state === 'climb' && Math.abs(c.x - h.x) < 2.2) && this.press(foe, dt)) return;
      if (h.cd <= 0 && h.hurt <= 0 && this.inReach(foe, 1)) {
        h.attack = { t: 0, target: foe, hit: false }; h.cd = ATTACK_CD * (this.style.swing || 1) * h.gear.swing * (armOf(h, h.wield).swing || 1) * (h.web > 0 ? 1.7 : 1); h.guard = 0; h.state = 'attack';
        this.emit('swing', { x: h.x, y: h.y, face: h.face });
      } else {
        h.state = 'guard'; h.guard += dt; foe.balk = this.inReach(foe, 1) ? 0 : (foe.balk || 0) + dt;
        if (this.many > 1 && foe.balk > 12) { foe.balk = 0; foe.ignore = this.t + 5; h.guard = 0; return; }      // stepping back and forth at the edge of its reach: enough of that
        if (h.guard > 6) { foe.ignore = this.t + 4; if (this.many > 1) for (const m of this.mobs) if (m.awake && !this.inReach(m, 1)) m.ignore = this.t + 4; h.guard = 0; return; }      // it will not come and cannot be reached: move on for now
        // nothing coming into reach? close the distance a little
        if (h.guard > 1.6 && !this.inReach(foe, 1) && Math.abs(foe.y - h.y) < 2.6) {
          const span = this.nav.span(this.nav.nearestFloor(h.x, h.y));
          const nx = clamp(h.x + h.face * WALK * 0.7 * dt, span[0], span[1]);
          if (Math.abs(nx - h.x) > 1e-4) { h.x = nx; h.state = 'walk'; h.node = this.nav.nearestFloor(h.x, h.y); h.y = h.node.h; this.dropRoute(); }
        }
      }
      return;
    }
    h.guard = 0;
    if (this.fight && !this.mobs.some((m) => m.awake && Math.abs(m.x - h.x) < 7 && Math.abs(m.y - h.y) < 4)) {
      if (this.fight.kills > 0 && this.fight.taken === 0) { this.stats.cleanFights++; this.say('cleanFight'); }
      this.fight = null;
    }

    this.watchSecret();
    if (this.replan) { this.replan = false; this.dropRoute(); }
    if (!this.route || this.seg >= this.route.length) {
      if (this.arriveDo) { const f = this.arriveDo; this.arriveDo = null; this.route = null; h.state = 'idle'; f(); return; }
      this.plan();
      if (!this.route) { h.state = 'idle'; return; }
    }
    this.follow(dt);
    const pace = PACE[this.voice.voice];
    if (pace && pace.every && this.t > this.nextPause && h.state === 'walk' && h.node && h.node.floor && !h.node.ladder && !this.fight) {      // their personality stops them on the way
      this.nextPause = this.t + pace.every[0] + this.rand() * pace.every[1]; this.say(pace.say); this.doAct('muse', pace.stop, () => {}); return;
    }
    if (this.style.muse && this.t > this.nextMuse && h.state === 'walk' && h.node && h.node.floor && !h.node.ladder && !this.fight) {      // a dreamer stops to look at something
      this.nextMuse = this.t + 22 + this.rand() * 16; this.say('muse'); this.doAct('muse', 2.4, () => {}); return;
    }
    if (this.t > this.nextIdle && h.state === 'walk') { this.nextIdle = this.t + 14 + this.rand() * 10; this.say(this.level.area && this.rand() < 0.6 ? 'idleHills' : 'idle'); }      // how often this really comes out depends on their voice
  }

  // The leader does not stop to fight at the head of a ladder with the rest still on it: between blows they shove forward and make room.
  press(foe, dt) {
    const h = this.hero; if (h.cd <= 0 && this.inReach(foe, 1)) return false;
    const span = this.nav.span(this.nav.nearestFloor(h.x, h.y)), nx = clamp(h.x + h.face * WALK * dt, span[0], span[1]); if (Math.abs(nx - h.x) < 1e-4) return false;
    h.x = nx; h.state = 'walk'; h.node = this.nav.nearestFloor(h.x, h.y); h.y = h.node.h; this.dropRoute(); return true;
  }
  nearestThreat() {
    const h = this.hero; let best = null, bd = Infinity;
    for (const m of this.mobs) {
      if (m.dead || !m.awake || m.ignore > this.t) continue;
      const dx = Math.abs(m.x - h.x) - m.r, dy = Math.abs(m.y - h.y);
      if (dx < 2.6 && dy < 3.6 && dx + dy * 0.3 < bd) { bd = dx + dy * 0.3; best = m; }
    }
    return best;
  }
  inReach(m, slack, h = this.hero) {
    const dx = Math.abs(m.x - h.x) - m.r, cy = (m.span ? m.y + m.r * 0.8 : m.y) - h.y;
    if (m.mind === 'boss' && m.y - m.ground > 0.9) return false;
    return dx <= 0.8 * slack && cy > -0.5 && cy < 2.35 * slack + (m.span ? 0 : m.r);
  }
  strike(m) {
    const h = this.hero;
    if (m.mind === 'crab' && m.state === 'shut' && !m.dead && this.inReach(m, 1.3)) { this.emit('block', { id: m.id, x: m.x, y: m.y + m.r }); this.say('blocked'); return; }      // rings off the shell
    if (m.dead || m.safe > 0 || !this.inReach(m, 1.3)) { this.emit('miss', { x: h.x + h.face * 0.9, y: h.y + 0.9 }); return; }
    if (this.drunk() && this.rand() < DRUNK.miss) { this.emit('miss', { x: h.x + h.face * 0.9, y: h.y + 0.9, drunk: true }); this.say('drunkMiss'); return; }      // the drink swings wide
    const d = MOBS[m.kind], weak = d.weak === h.weapon, resist = d.resist === h.weapon, crit = this.rand() < (h.traits.includes('Lucky') ? 0.2 : 0.1) + h.gear.luck;
    const raw = this.might(h) * this.form * (weak ? 1.5 : resist ? 0.5 : 1) * (0.8 + this.rand() * 0.4) * (crit ? 1.5 : 1);
    const dmg = Math.max(1, Math.round(raw));
    m.hp -= dmg; m.flash = 0.12; m.vx = (Math.sign(m.x - h.x) || h.face) * (m.rank === 'boss' ? 0.5 : m.span ? 3.0 : 1.2);
    const kin = d.like || m.kind;
    if (weak) {
      this.stats.weakHits++;
      if (!this.felt[kin]) { this.felt[kin] = true; this.say('weakHit'); if (m.rank !== 'boss') this.learn(m.kind); }      // seeing a blow really bite teaches something
    }
    // that glanced off, and they do not know why: try whatever else is in the pack
    if (resist && h.auto && !this.knowsOf(m.kind) && h.weapons.length > 1) {
      (m.tried ||= []).push(h.wield);
      const other = h.weapons.find((w) => !m.tried.some((q) => WEAPONS[q].blow === WEAPONS[w].blow)); if (other) this.equip(other, 'try');
    }
    if (crit) { this.stats.crits++; this.say('crit'); }
    this.emit('hit', { id: m.id, kind: m.kind, x: m.x, y: m.span ? m.y + m.r : m.y, dmg, weak, resist, crit });
    if (m.rank === 'boss' && !this.flags.bossHalf && m.hp > 0 && m.hp <= m.hpMax / 2) { this.flags.bossHalf = true; this.say('bossHalf'); }
    if (m.hp <= 0) this.kill(m);
    if (this.many > 1) this.sweep(h, m, dmg);
  }
  // In a crowd a blow carries on through: up to two more in front of whoever swung take part of it.
  sweep(who, m, dmg) {
    let n = 0; const part = Math.max(1, Math.round(dmg * CROWD.sweep));
    for (const q of this.mobs) {
      if (n >= 2) break;
      if (q === m || q.dead || !q.awake || q.safe > 0 || (q.mind === 'crab' && q.state === 'shut') || (q.x - who.x) * who.face < -0.3 || !this.inReach(q, 1.3, who)) continue;
      n++; q.hp -= part; q.flash = 0.12; if (q.rank !== 'boss') q.vx = who.face * (q.span ? 2.4 : 1);
      this.emit('hit', { id: q.id, kind: q.kind, x: q.x, y: q.span ? q.y + q.r : q.y, dmg: part, weak: false, resist: false, crit: false, sweep: true });
      if (q.hp <= 0) this.kill(q);
    }
  }
  kill(m) {
    const h = this.hero, d = MOBS[m.kind];
    m.dead = true; this.stats.kills++; if (this.fight) this.fight.kills++;
    if (m.told) this.orders.kept++;                           // the one the player's hand pointed out
    if (this.popLeft != null && this.stats.kills >= this.popLeft && !this.ending) { this.settledHere = true; this.ending = { t: 0, kind: 'won', dur: 2.8 }; }      // that was the last monster living here: the dungeon is settled, and the run is over
    if (m.rank !== 'boss') this.stats.killed[m.kind] = (this.stats.killed[m.kind] || 0) + 1;      // what was beaten, kind by kind: the monster hunter can turn some of them into catches
    const one = m.rank === 'boss' || m.errand || m.mini, each = (one ? this.packs : 1) * (m.mini ? MINI.xp : 1), worth = this.paid(m.errand ? d.gold * 4 : m.mini ? d.gold * MINI.gold : d.gold) / (one ? 1 : this.packs) + this.odd, coins = Math.floor(worth + 1e-6), gold = this.stow('gold', coins); this.odd = worth - coins;      // a pack between them pays everybody what one creature pays; a boss does that by itself
    this.emit('die', { id: m.id, kind: m.kind, rank: m.rank, x: m.x, y: m.span ? m.y + m.r * 0.6 : m.y, gold, xp: d.xp * each * (this.repeat ? 0.6 : 1) * this.share * this.hard.xp });
    if (m.rank !== 'boss') this.learn(m.kind);
    if (m.errand) this.gotErrand(m.errand);
    if (m.kind === 'slime') {
      for (const s of [-1, 1]) this.spawn('slimelet', clamp(m.x + s * 0.35, m.span[0], m.span[1]), m.ground, { awake: true, vx: s * 2.2 });
      this.say('see', 'slimelet');
    } else this.say('kill', m.kind);
    if (m.mind === 'sporeling') this.cloud(m.x, m.y + 0.5, m.r + 1.0, 2.2);        // a last puff of spores
    this.gainXp(d.xp * each);
  }
  gainXp(n) {
    const h = this.hero, got = n * (this.repeat ? 0.6 : 1) * this.share * this.hard.xp;        // a dungeon already beaten teaches less; a party shares it out
    h.xp += got; this.stats.xp += got;
    while (h.xp >= h.xpNext) {
      h.level++; this.stats.levels++;
      const s = heroStats(h.level, h.traits, h.kit, h.mood);
      h.hpMax = s.hpMax; h.hp = s.hpMax; h.atk = this.limber ? Math.round(s.atk * 1.05 * 10) / 10 : s.atk; h.def = s.def; h.power = powerOf(s, h.weapons, h.potions, false, this.who);      // fresh from exercise still counts
      h.xpNext = s.xpNext; h.xpFrom = s.xpFrom;      // a new level also restores health
      this.emit('levelUp', { level: h.level, x: h.x, y: h.y }); this.say('levelUp');
    }
    for (const c of this.mates) {
      if (c.out) continue;
      c.xp += got; c.gained += got;
      while (c.xp >= c.xpNext) {
        c.level++; c.levels++;
        const s = heroStats(c.level, c.traits, c.kit, c.mood);
        c.hpMax = s.hpMax; c.hp = s.hpMax; c.atk = c.limber ? Math.round(s.atk * 1.05 * 10) / 10 : s.atk; c.def = s.def; c.power = heroPower({ level: c.level, traits: c.traits, kit: c.kit, mood: c.mood, weapons: c.weapons, potions: c.potions }); c.xpNext = s.xpNext; c.xpFrom = s.xpFrom;
        this.emit('levelUp', { level: c.level, x: c.x, y: c.y, who: c.mate, name: c.name });
      }
    }
  }
  // What a boss's blow does: anything from a graze to far more than usual, and now and then a crushing one that only good armour softens.
  bossBlow(p, atk, d) {
    if (this.temper === undefined) this.temper = BOSS.temper[0] + (BOSS.temper[1] - BOSS.temper[0]) * Math.pow(this.rand(), 1.6);      // settled by its first blow, and kept for the whole fight
    const crush = this.rand() < BOSS.crush * this.temper * (this.many > 1 ? BOSS.among * Math.min(1, d.crush || 1) : d.crush || 1), part = crush ? (BOSS.share[0] + this.rand() * (BOSS.share[1] - BOSS.share[0])) * (1 - BOSS.armour * p.shield) : 0;
    this.crushed = crush;
    return Math.max(1, Math.round(softened(atk * (BOSS.low + this.rand() * (BOSS.high - BOSS.low)), p.def, BOSS.through) + p.hpMax * part));
  }
  // raw: the harm is not softened by defence (spores)
  hurtHero(atk, from, how, raw = false) {
    const h = this.hero;
    if (this.ending) return false;
    const aimed = this.many > 1 && from && from.prey;      // in a party a creature hits whoever it went for; traps and the like take whoever is nearest, as it falls out
    if (aimed && from.mind && from.rank === 'boss' && how !== 'charge') for (const p of this.party()) if (p !== from.prey && Math.abs(p.x - from.x) < from.r + BOSS.reach && Math.abs(p.y - from.y) < from.r + 1.6) this.hurtHero(atk, { kind: from.kind, rank: 'boss', prey: p }, how, raw);      // a boss's blow catches everyone standing close, unless it has put its head down and gone for one of them
    if (this.ending) return true;
    if (aimed && from.prey.mate) return from.prey.out || from.prey.dodge ? false : this.hurtMate(from.prey, atk, from, how, raw);
    if (h.dodge || h.downed || h.lifted) return false;
    if (from && this.goats.length) { for (const g of this.goats) if (!g.out && Math.abs(g.x - h.x) < 3 && Math.abs(g.y - h.y) < 1 && this.rand() < g.cover) return this.hurtGoat(g, atk, from, how); }      // the goat got in the way
    const up = this.mates.filter((c) => !c.out);
    if (!aimed && up.length && this.rand() < 1 - LEAD_SHARE) return this.hurtMate(up[Math.floor(this.rand() * up.length)], atk, from, how, raw);      // a companion takes this one
    if (!raw && h.traits.includes('Nimble') && this.rand() < 1 / 6) { this.stats.dodges++; this.emit('slip', { x: h.x, y: h.y + 1.2 }); return true; }      // light on the toes: it goes past
    const big = from && from.rank === 'boss', hard = atk * (h.gear.guard[HARM_KIND[how]] ?? 1) * (2 - this.form) * (this.style.harm || 1); this.crushed = false;
    const dmg = raw ? atk : big ? this.bossBlow(h, hard, MOBS[from.kind]) : Math.max(1, Math.round(softened(hard * (0.75 + this.rand() * 0.5), h.def)));        // blows land harder or softer
    h.hp -= dmg; h.hurt = 0.24; this.stats.taken += dmg; if (this.fight) this.fight.taken += dmg; else this.fight = { taken: dmg, kills: 0 };
    this.emit('hurt', { x: h.x, y: h.y + 1.2, dmg, by: from ? from.kind : how, how, ...(this.crushed ? { crush: true } : {}) });
    if (h.hp > 0 && h.hp / h.hpMax < h.drinkAt && h.auto) this.drink();          // a healing draught, drunk when their nerve says so (DRINK_AT)
    if (h.hp <= 0 && h.gear.rise && !h.risen) { h.risen = true; h.hp = Math.round(h.hpMax * h.gear.rise); this.emit('rise', { x: h.x, y: h.y, amount: h.hp }); this.say('rise'); return true; }      // the feather burns up, and they are back on their feet
    if (h.hp <= 0 && this.helper()) {                         // down, but not alone: somebody gets them back on their feet
      h.hp = 0; h.downed = true; h.attack = null; const was = h.act; this.emit('downed', { x: h.x, y: h.y, name: h.name });
      h.act = { t: 0, dur: 1.8, anim: 'down', done: () => {
        const c = this.helper(); h.downed = false;
        if (!c) { this.say('fall'); this.ending = { t: 0, kind: 'failed', dur: 2.6 }; return; }
        const n = Math.min(h.hpMax, Math.ceil(c.hp / 2)); c.hp -= n; h.hp = n; h.cd = 0; if (was) h.act = { ...was, t: 0 };
        this.emit('helpUp', { x: h.x, y: h.y, name: h.name, by: c.name, who: c.mate, amount: n });
      } };
      return true;
    }
    if (h.hp <= 0) { h.hp = 0; this.say('fall'); this.ending = { t: 0, kind: 'failed', dur: 2.6 }; return true; }
    if (h.hp / h.hpMax < 0.35) this.say('lowHealth'); else if (how === 'slam' || how === 'charge' || how === 'squash') this.say('slammed'); else if (how === 'spores') this.say('spores'); else this.say('hurt');
    return true;
  }

  // ── companions ──
  party() { return [this.hero, ...this.mates.filter((c) => !c.out)]; }
  // Whoever is fit enough to help the leader up: they give half of the health they have left.
  helper() { return this.mates.filter((c) => !c.out && c.hp >= c.hpMax * 0.2).sort((a, b) => b.hp - a.hp)[0] || null; }
  // A crowd takes up room: creatures shoulder one another aside rather than stand in the same spot.
  jostle(dt) {
    const up = this.mobs.filter((m) => m.awake && m.rank !== 'boss' && m.state !== 'leap' && m.state !== 'charge' && m.state !== 'dive' && m.state !== 'sting');
    for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) {
      const a = up[i], b = up[j], room = (a.r + b.r) * 0.85, dx = b.x - a.x; if (Math.abs(dx) >= room || Math.abs(a.y - b.y) > 0.7) continue;
      const push = Math.min(1.6 * dt, (room - Math.abs(dx)) / 2) * (dx > 0 || (dx === 0 && a.id < b.id) ? 1 : -1);
      a.x = a.span ? clamp(a.x - push, a.span[0], a.span[1]) : a.x - push; b.x = b.span ? clamp(b.x + push, b.span[0], b.span[1]) : b.x + push;
    }
  }
  // Who a creature is after. Alone, that is always the adventurer. In a party they spread out: the nearest, unless plenty are on them already.
  prey(m) {
    if (this.many < 2 || !m.awake) return this.hero;
    const fit = (p) => (p.mate ? !p.out && p.state !== 'climb' : !p.downed);
    if (!m.prey || !fit(m.prey) || this.t > m.preyT) {
      let best = null, bs = Infinity;
      for (const p of this.party()) {
        if (!fit(p)) continue;
        let on = 0; for (const q of this.mobs) if (q !== m && !q.dead && q.awake && q.prey === p) on++;
        const s = Math.abs(p.x - m.x) + Math.abs(p.y - m.y) * 1.5 + on * 0.7 - (p === this.hero ? LEAD_PULL : 0); if (s < bs) { bs = s; best = p; }
      }
      m.prey = best || this.hero; m.preyT = this.t + 2 + (m.id % 5) * 0.3;
    }
    return m.prey;
  }
  makeMate(save, i) {
    const traits = save.traits || [], kit = kitOf(save), gear = gearOf(save), mood = save.mood || 0, s = heroStats(save.level || 1, traits, kit, mood);
    const weapons = (save.weapons || []).filter((w) => WEAPONS[w]); if (!weapons.length) weapons.push('sword');
    const c = {
      mate: i + 1, lv: save.lv || null, name: save.name || 'Companion', look: save.look || 1, kin: save.kin || null, traits, kit, gear, mood, level: save.level || 1, xp: Math.max(save.xp || 0, s.xpFrom), xpNext: s.xpNext, xpFrom: s.xpFrom,
      hp: s.hpMax, hpMax: s.hpMax, atk: s.atk, def: s.def, weapons, wield: weapons[0], weapon: WEAPONS[weapons[0]].blow, potions: save.potions || 0, heals: save.heals || POTION.heals, potionsUsed: 0, drinkAt: drinkAt(save.voice), slots: save.slots || PACKS[0].slots,
      knows: { ...(save.knows || {}) }, learned: {}, x: 0, y: 0, px: 0, py: 0, i: 0, face: 1, state: 'climb', still: false, cd: 0.5 + 0.25 * i, hurt: 0, web: 0, dodge: null, falling: false, out: false, shield: armourOf(save.worn, armourFor(this.level, this.hardness)), levels: 0, gained: 0, free: null, foe: null, armedFor: null,
    };
    if (save.health !== undefined && save.health < 1) c.hp = Math.max(1, Math.round(s.hpMax * save.health));      // they set out as hurt as they were
    if (save.limber) { c.atk = Math.round(c.atk * 1.05 * 10) / 10; c.limber = true; }
    c.power = heroPower(save);
    return c;
  }
  // Each one walks where the leader walked a moment ago. With creatures about they leave that line, go for
  // one each along the floor they are on, and come back to it when there is nothing left to hit.
  tickMates(dt) {
    if (!this.mates.length) return;
    const h = this.hero, T = this.trail, last = T[T.length - 1];
    if (!last || Math.abs(last.x - h.x) + Math.abs(last.y - h.y) > 1e-4) { T.push({ x: h.x, y: h.y, state: h.state, face: h.face }); this.trailN++; if (T.length > 900) T.shift(); }
    const base = this.trailN - T.length;
    let k = 0;
    for (const c of this.mates) {
      c.px = c.x; c.py = c.y;
      if (c.out) continue;
      k++;
      c.cd = Math.max(0, c.cd - dt); c.hurt = Math.max(0, c.hurt - dt); c.web = Math.max(0, c.web - dt);
      if (this.ending) { c.state = { won: 'cheer', failed: 'idle', retreat: 'retreat' }[this.ending.kind]; continue; }
      if (c.dodge) { const d = c.dodge; d.t += dt; const f = Math.min(1, d.t / d.dur); c.x = d.from + (d.to - d.from) * f; c.y = d.y + Math.sin(Math.PI * f) * 0.6; c.state = 'fall'; if (f >= 1) { c.y = d.y; c.dodge = null; } continue; }
      const here = T[c.i - base], far = Math.abs(h.x - c.x) > 8 || Math.abs(h.y - c.y) > 4;
      if (!c.free && here && here.state !== 'climb' && here.state !== 'fall' && !far && this.mobs.some((m) => this.fair(c, m))) {
        const n = this.nav.nearestFloor(c.x, c.y); if (n && !n.ladder && Math.abs(n.h - c.y) < 0.6) c.free = this.nav.span(n);
      }
      if (c.free) { if (this.brawl(c, dt, k, far ? null : this.quarry(c, k), here || h)) continue; c.free = null; c.foe = null; }
      const want = this.trailN - 1 - k * MATE_GAP, gap = want - c.i;
      let i = Math.max(c.i + (gap <= 0 ? 0 : gap > 45 ? 3 : gap > 3 ? 2 : 1), base);      // quicker if they have fallen behind
      if (i === c.i && i < this.trailN - 1 && T[i - base] && T[i - base].state === 'fall') i++;      // never left hanging in mid-air when the leader stops
      const p = T[i - base] || h, moved = i !== c.i;
      c.i = i; c.x = p.x; c.y = p.y; c.still = !moved;
      if (moved) { c.state = p.state === 'climb' || p.state === 'fall' ? p.state : 'walk'; c.face = p.face; } else c.state = p.state === 'climb' ? 'climb' : 'idle';
    }
  }
  // Is this one a companion could have a go at from where they are?
  fair(c, m) { return m.awake && !m.dead && Math.abs(m.x - c.x) - m.r < 5 && Math.abs((m.span ? m.ground : m.y - 1) - c.y) < 1.8; }
  // Which creature a companion goes for: one near their place in the line that not too many others are busy with. They stay with the one they have started on.
  quarry(c, k) {
    const h = this.hero, spot = h.x + h.face * (1.3 * k - 0.3); let best = null, bs = Infinity;      // each wades in further than the last, so that they are not all in one heap
    for (const m of this.mobs) {
      if (!this.fair(c, m) || m.x < c.free[0] - 1 - m.r || m.x > c.free[1] + 1 + m.r) continue;
      const s = Math.abs(m.x - spot) + 0.4 * Math.abs(m.x - c.x) + (m === c.foe ? -1.5 : 0) + (m.rank === 'boss' ? 0 : 0.9 * this.mates.filter((q) => q !== c && !q.out && q.foe === m).length); if (s < bs) { bs = s; best = m; }
    }
    return best;
  }
  // One step of a companion's own fight, or of the walk back to the leader's line after it. False once they are back on it.
  brawl(c, dt, k, foe, home) {
    const step = WALK * 1.25 * c.gear.walk * (c.web > 0 ? 0.5 : 1) * dt, go = (x, near) => { const to = clamp(x, c.free[0], c.free[1]), d = to - c.x; if (Math.abs(d) <= near) return false; c.x += Math.sign(d) * Math.min(step, Math.abs(d)); c.y = this.nav.groundAt(c.x, c.y); c.still = false; c.state = 'walk'; return true; };
    c.foe = foe; c.still = true;
    if (!foe) { if (!go(home.x, 0.06)) return false; c.face = Math.sign(home.x - c.x) || c.face; return true; }
    if (c.armedFor !== foe.kind) { c.armedFor = foe.kind; this.armMate(c, foe); }
    c.face = Math.sign(foe.x - c.x) || c.face;
    const place = foe.x + (k % 2 ? 1 : -1) * (foe.r + 0.2 + 0.35 * Math.floor((k - 1) / 2));      // round a boss: some on either side of it
    if (foe.rank === 'boss' && foe.state !== 'leap' && c.cd > 0.2 && go(place, 0.3)) return true;
    if (this.inReach(foe, 1.15, c)) {
      c.state = 'guard';
      if (c.cd <= 0 && c.hurt <= 0) { c.cd = ATTACK_CD * c.gear.swing * (armOf(c, c.wield).swing || 1) * (c.web > 0 ? 1.7 : 1); c.state = 'attack'; this.emit('mateSwing', { who: c.mate, x: c.x, y: c.y, face: c.face }); this.strikeBy(c, foe); }
    } else if (!go(foe.x - c.face * (foe.r + 0.45 + 0.08 * k), 0.05)) c.state = 'guard';
    return true;
  }
  // A companion takes up the best weapon they carry for a creature they know.
  armMate(c, m) {
    if (c.weapons.length < 2 || !this.knowsOf(m.kind, c)) return;
    const d = MOBS[m.kind]; let best = c.wield; for (const w of c.weapons) if (this.worth(c, w, d) > this.worth(c, best, d)) best = w;
    this.matesWeapon(c, best, 'equip');
  }
  // A companion changes weapon: it shows in their hand, and they say so unless somebody is still talking.
  matesWeapon(c, w, line) {
    if (w === c.wield) return;
    c.wield = w; c.weapon = WEAPONS[w].blow; this.emit('equip', { weapon: w, why: line === 'equip' ? 'known' : 'try', x: c.x, y: c.y, who: c.mate });
    this.weaponWords(c, w, line);
  }
  strikeBy(c, m) {
    if (m.dead || m.safe > 0) return;
    if (m.mind === 'crab' && m.state === 'shut') { this.emit('block', { id: m.id, x: m.x, y: m.y + m.r }); return; }
    const d = MOBS[m.kind], weak = d.weak === c.weapon, resist = d.resist === c.weapon, crit = this.rand() < (c.traits.includes('Lucky') ? 0.2 : 0.1) + c.gear.luck;
    const dmg = Math.max(1, Math.round(this.might(c) * this.form * (weak ? 1.5 : resist ? 0.5 : 1) * (0.8 + this.rand() * 0.4) * (crit ? 1.5 : 1)));
    m.hp -= dmg; m.flash = 0.12; m.vx = c.face * (m.rank === 'boss' ? 0.3 : m.span ? 2.6 : 1.2);
    if (weak) this.stats.weakHits++;
    if (crit) this.stats.crits++;
    if (resist && c.weapons.length > 1 && !this.knowsOf(m.kind, c)) { const other = c.weapons.find((w) => WEAPONS[w].blow !== d.resist); if (other) this.matesWeapon(c, other, 'tryOther'); }      // that glanced off: try the other one
    this.emit('hit', { id: m.id, kind: m.kind, x: m.x, y: m.span ? m.y + m.r : m.y, dmg, weak, resist, crit, who: c.mate });
    if (m.rank === 'boss' && !this.flags.bossHalf && m.hp > 0 && m.hp <= m.hpMax / 2) { this.flags.bossHalf = true; this.say('bossHalf'); }
    if (m.hp <= 0) this.kill(m);
    this.sweep(c, m, dmg);
  }
  // A blow lands on a companion. At no health left they are out of it: back up to the mouth to wait.
  hurtMate(c, atk, from, how, raw) {
    if (how === 'spores' && ((KIN[c.kin] || {}).sporeProof || c.gear.sporeProof)) return false;
    if (!raw && c.traits.includes('Nimble') && this.rand() < 1 / 6) { this.emit('slip', { x: c.x, y: c.y + 1.2 }); return true; }
    const big = from && from.rank === 'boss', hard = atk * (c.gear.guard[HARM_KIND[how]] ?? 1) * (2 - this.form); this.crushed = false;
    const dmg = raw ? atk : big ? this.bossBlow(c, hard, MOBS[from.kind]) : Math.max(1, Math.round(softened(hard * (0.75 + this.rand() * 0.5), c.def)));
    c.hp -= dmg; c.hurt = 0.24; this.stats.taken += dmg; if (this.fight) this.fight.taken += dmg; else this.fight = { taken: dmg, kills: 0 };
    this.emit('hurt', { x: c.x, y: c.y + 1.2, dmg, by: from ? from.kind : how, how, who: c.mate, ...(this.crushed ? { crush: true } : {}) });
    if (c.hp > 0 && c.hp / c.hpMax < c.drinkAt && c.potions > 0) { c.potions--; c.potionsUsed++; const n = Math.min(c.hpMax - c.hp, c.heals); c.hp += n; this.emit('heal', { x: c.x, y: c.y, amount: n, potion: true }); }
    if (c.hp <= 0 && c.gear.rise && !c.risen) { c.risen = true; c.hp = Math.round(c.hpMax * c.gear.rise); this.emit('rise', { x: c.x, y: c.y, amount: c.hp, who: c.mate }); this.say('rise'); return true; }
    if (c.hp <= 0) { c.hp = 0; c.out = true; c.outAt = this.t; c.state = 'down'; this.emit('mateOut', { who: c.mate, name: c.name, x: c.x, y: c.y }); this.lost = c.name; this.say('mateOut');
      this.after(16 + this.talkRand() * 14, () => { if (!this.ending) { this.lost = c.name; this.say('mateMissed'); } }); }      // and a while later somebody notices the gap
    return true;
  }

  // ── goats ──
  // A goat trots along behind everybody. When a creature is close and on the same floor it puts its head down and charges.
  petFirst(P) { return !!P && (P.how === 'first' || P.how === 'fire'); }
  tickGoats(dt) {
    for (const d of this.dots) { d.t += dt; while (d.t >= 1 && d.left > 0) { d.t -= 1; d.left--; if (!d.m.dead) this.petHit(null, d.m, d.each, { poison: true }); } }
    this.dots = this.dots.filter((d) => d.left > 0 && !d.m.dead);
    const h = this.hero, S = this.steps, last = S[S.length - 1];
    if (!last || Math.abs(last.x - h.x) + Math.abs(last.y - h.y) > 1e-4) { S.push({ x: h.x, y: h.y, state: h.state, face: h.face }); if (S.length > 600) { S.shift(); for (const g of this.goats) if (g.i > 0) g.i--; } }
    let k = this.mates.filter((c) => !c.out).length;
    for (const g of this.goats) {
      g.px = g.x; g.py = g.y; if (g.out) continue;
      k++; g.cd = Math.max(0, g.cd - dt); g.hurt = Math.max(0, g.hurt - dt);
      if (g.how === 'heal' && !this.ending && (g.mend -= dt) <= 0) { g.mend = 6; for (const w of [h, ...this.mates.filter((c) => !c.out)]) if (w.hp > 0 && w.hp < w.hpMax) { const n = Math.min(w.hpMax - w.hp, Math.max(1, Math.round(w.hpMax * 0.05))); w.hp += n; this.emit('heal', { x: w.x, y: w.y, amount: n, pet: g.id }); } }      // a unicorn heals whoever is hurt
      if (this.ending) { g.state = this.ending.kind === 'won' ? 'cheer' : this.ending.kind === 'retreat' ? 'retreat' : 'idle'; continue; }
      if (g.butt) {                                       // there and back again
        const b = g.butt; b.t += dt; const f = Math.min(1, b.t / 0.55); g.x = b.from + (b.to - b.from) * Math.sin(Math.PI * f); g.state = 'attack';
        if (!b.hit && f >= 0.5) { b.hit = true; this.buttBy(g, b.foe); }
        if (f >= 1) { g.x = b.from; g.butt = null; }
        continue;
      }
      if (g.i === undefined || g.i >= S.length) g.i = 0;
      const want = Math.max(0, S.length - 1 - k * MATE_GAP - 4), gap = want - g.i; let i = g.i + (gap <= 0 ? 0 : gap > 45 ? 3 : gap > 3 ? 2 : 1);
      if (i === g.i && i < S.length - 1 && S[i].state === 'fall') i++;
      const p = S[i], moved = i !== g.i; g.i = i; g.x = p.x; g.y = p.y; g.still = !moved;
      if (moved) { g.state = p.state === 'climb' || p.state === 'fall' ? p.state : 'walk'; g.face = p.face; } else g.state = p.state === 'climb' ? 'climb' : 'idle';
      if (g.cd > 0 || g.state === 'climb' || g.state === 'fall') continue;
      const node = this.nav.nearestFloor(g.x, g.y); if (!node || Math.abs(node.h - g.y) > 0.4) continue;
      const span = this.nav.span(node), foe = this.mobs.find((m) => this.fair(g, m) && !(m.safe > 0) && Math.abs(m.x - g.x) - m.r < g.reach && (m.span ? Math.abs(m.ground - g.y) < 0.7 : m.y - g.y < 1.7) && m.x > span[0] - 1 - m.r && m.x < span[1] + 1 + m.r);
      if (!foe) continue;
      g.face = Math.sign(foe.x - g.x) || g.face; g.cd = g.wait; g.butt = { t: 0, foe, from: g.x, to: g.how === 'fire' ? g.x : clamp(foe.x - g.face * (foe.r + 0.5), span[0], span[1]), hit: false };
      this.emit('goatSwing', { id: g.id, kind: g.kind, how: g.how, x: g.x, y: g.y, face: g.face });
    }
  }
  buttBy(g, m) {
    if (m.dead || m.safe > 0 || Math.abs(m.x - g.x) - m.r > (g.how === 'fire' ? g.reach : 1.3)) return;
    if (m.mind === 'crab' && m.state === 'shut') { this.emit('block', { id: m.id, x: m.x, y: m.y + m.r }); return; }
    const d = MOBS[m.kind], weak = g.bash && d.weak === 'bash', resist = g.bash && d.resist === 'bash', first = g.how === 'first' && !g.struck.has(m.id);
    g.struck.add(m.id);
    const dmg = Math.max(1, Math.round(this.might(this.hero) * g.might * (weak ? 1.5 : resist ? 0.5 : 1) * (first ? 2 : 1) * (0.8 + this.rand() * 0.4)));
    this.petHit(g, m, dmg, { weak, resist });
    if (m.dead) return;
    if (g.how === 'poison') { const old = this.dots.find((q) => q.m === m); if (old) { old.left = 4; old.each = Math.max(old.each, Math.max(1, Math.round(dmg * 0.25))); } else this.dots.push({ m, t: 0, left: 4, each: Math.max(1, Math.round(dmg * 0.25)) }); }      // a poisoned bite keeps hurting for 4 seconds
    else if (g.how === 'web' && typeof m.cd === 'number' && !(this.t - (m.webbed ?? -9) < 3)) { m.cd += 1; m.webbed = this.t; }      // webbed: its next attack comes later
    else if (g.how === 'fire') for (const o of this.mobs) if (o !== m && !o.dead && !(o.safe > 0) && Math.abs(o.x - m.x) < 2 && Math.abs((o.span ? o.ground : o.y) - (m.span ? m.ground : m.y)) < 1.5) this.petHit(g, o, Math.max(1, Math.round(dmg * 0.6)), {});      // the flames reach those standing close
  }
  // One blow from a goat or pet (g), or from poison (g is null)
  petHit(g, m, dmg, o) {
    m.hp -= dmg; m.flash = 0.12; if (g) { m.vx = g.face * (m.rank === 'boss' ? 0.4 : m.span ? 4 : 1.6) * (g.kind === 'boar' ? 1.6 : 1); g.hits++; }
    this.emit('hit', { id: m.id, kind: m.kind, x: m.x, y: m.span ? m.y + m.r : m.y, dmg, weak: !!o.weak, resist: !!o.resist, crit: false, ...(g ? { goat: g.id } : { poison: true }) });
    if (m.rank === 'boss' && !this.flags.bossHalf && m.hp > 0 && m.hp <= m.hpMax / 2) { this.flags.bossHalf = true; this.say('bossHalf'); }
    if (m.hp <= 0 && !m.dead) this.kill(m);
  }
  hurtGoat(g, atk, from, how) {
    const dmg = Math.max(1, Math.round(atk * (0.75 + this.rand() * 0.5))); g.hp -= dmg; g.hurt = 0.24;
    this.emit('hurt', { x: g.x, y: g.y + 0.7, dmg, by: from.kind, how, goat: g.id });
    if (g.hp <= 0) { g.hp = 0; g.out = true; g.butt = null; g.state = 'down'; this.emit('goatOut', { id: g.id, name: g.name, kind: g.kind, x: g.x, y: g.y }); }      // it has had enough, and trots off home
    return true;
  }

  // ── where to go next ──
  plan() {
    const h = this.hero, nav = this.nav, f = this.floor;
    if (!h.node) { this.route = [{ node: nav.node(f.start.x, f.start.y), kind: 'climb' }]; this.seg = 0; return; }
    const at = (xy) => nav.node(xy[0], xy[1]);
    if (this.goSee) {                                         // sent to look at something by the player's hand: there, a moment's look, and on
      const to = this.goSee, via = this.goVia; let way = nav.path(h.node, via || to); this.goSee = null; this.goVia = null;
      if (way && via) {                                        // a ladder: along it from the near end to the far one
        const rest = [], s = Math.sign(to.y - via.y); let from = via, whole = true;
        for (let yy = via.y + s; yy !== to.y + s; yy += s) { const n = nav.node(via.x, yy); if (!n || !n.ladder) { whole = false; break; } rest.push({ node: n, kind: 'climb', fall: 0, from }); from = n; }
        way = whole ? way.concat(rest) : nav.path(h.node, to);
      }
      if (way) { this.route = way; this.seg = 0; this.arriveDo = () => { this.orders.kept++; this.say('pointArrive'); this.doAct('muse', 1.0, () => {}); }; return; }
    }
    let target = null, act = null;
    const S = this.secret.at;
    if (this.secret.state === 'wanted') { target = at(S.standAt); act = () => { h.face = Math.sign(S.wall[0][0] + 0.5 - h.x) || -1; this.doAct('bash', 1.1, () => this.openSecret()); }; }
    else if (this.secret.state === 'open') { target = at(S.chestStandAt); act = () => { h.face = Math.sign(S.chest.x - h.x) || -1; this.doAct('loot', 0.9, () => this.lootSecret()); }; }
    else if (this.errands.some((e) => e.state === 'wanted' && e.after <= this.stopAt)) { const e = this.errands.find((q) => q.state === 'wanted' && q.after <= this.stopAt); target = e.node; act = () => this.arriveErrand(e); }
    else {
      const stop = f.stops[this.stopAt];
      if (!stop) return;
      target = at(stop.standAt);
      act = () => this.arriveAt(stop);
    }
    const path = nav.path(h.node, target);
    if (!path) { if (this.secret.state === 'wanted' || this.secret.state === 'open') this.secret.state = 'lost'; else { const e = this.errands.find((q) => q.state === 'wanted' && q.after <= this.stopAt); if (e) { if (this.stopAt < f.stops.length - 1) e.after = this.stopAt + 1; else e.state = 'lost'; } else this.stopAt++; } return; }
    this.route = path; this.seg = 0; this.arriveDo = act;
  }
  dropRoute() { this.route = null; this.arriveDo = null; }      // forget the current way; a new one is planned next step
  doAct(anim, dur, done) { this.hero.act = { anim, t: 0, dur: dur * (anim === 'descend' || anim === 'bash' || anim === 'muse' ? 1 : this.style.work || 1), done }; this.emit('act', { anim }); }

  watchSecret() {
    const h = this.hero;
    if (!h.node || this.secret.state === 'wanted' || this.secret.state === 'open') return;
    for (const s of this.secrets) {
      const S = s.at;
      if (s.state !== 'hidden' || s.rolled || h.node.x !== S.noticeAt[0] || h.node.y !== S.noticeAt[1]) continue;
      s.rolled = true;
      const keen = h.traits.includes('Curious') || h.gear.spots;
      if ((keen || this.level.area) && this.rand() < (h.gear.keen || (keen ? 0.5 : 0.15))) { s.state = 'wanted'; this.secret = s; this.replan = true; this.say('secretNotice'); return; }      // in the Painted Hills anyone may have a stroke of luck
    }
  }
  openSecret() {
    const S = this.secret.at;
    for (const [x, y] of S.wall) this.grid.set(x, y, '.');
    this.nav.build(); this.hero.node = this.nav.node(this.hero.node.x, this.hero.node.y);
    if (this.secret.told) { this.secret.told = false; this.orders.kept++; }
    this.secret.state = 'open'; this.emit('crumble', { cells: S.wall, which: this.secrets.indexOf(this.secret) }); this.say('secretOpen');
  }
  lootSecret() {
    const S = this.secret.at, h = this.hero;
    const gems = this.stow('gems', S.gems * this.many), gold = this.stow('gold', Math.round(this.paid(S.gold) * (this.style.finds || 1))); this.secret.state = 'looted'; this.stats.secrets++;
    const pool = artefactsAt(this.level.id), roll = this.artDice(), art = pool.length && roll < ART.chance ? pool[Math.floor(this.artDice() * pool.length)] : null;      // now and then an old thing lies with the gold (own dice, so the rest of the run goes as it would have)
    if (art) { this.byHand['art:' + art] = (this.byHand['art:' + art] || 0) + 1; this.stats.artefacts = (this.stats.artefacts || 0) + 1; }      // carried by hand: it takes no room in the pack
    this.emit('chest', { which: 'secret', secret: this.secrets.indexOf(this.secret), x: S.chest.x, y: S.chest.y, gold, gems, art: art ? ARTEFACTS[art].name : null }); this.say('secretLoot');
  }

  // Reaching one of the floor's stops. Each kind does its own thing; most then move on to the next.
  arriveAt(stop) {
    const h = this.hero, i = this.floor.stops.indexOf(stop), next = () => { this.stopAt = i + 1; };
    h.face = Math.sign(stop.x - h.x) || h.face;
    if (stop.type === 'cocoon') {
      next();
      if (!h.traits.includes('Kind') || this.mobs.some((m) => m.mind === 'spider' && m.awake)) return;
      this.doAct('reach', 1.1, () => { this.done[i] = true; this.stats.deeds++; this.emit('freed', { stop: i, x: stop.x, y: stop.y }); this.say('cocoon'); });
    } else if (stop.type === 'fountain') {
      next();
      if (h.hp >= h.hpMax && !this.mates.some((c) => !c.out && c.hp < c.hpMax)) { this.say('springSkip'); return; }
      this.doAct('drink', 1.3, () => { const n = h.hpMax - h.hp; h.hp = h.hpMax; for (const c of this.mates) if (!c.out) c.hp = c.hpMax; this.done[i] = true; this.emit('heal', { x: h.x, y: h.y, amount: n }); this.say('drink'); });
    } else if (stop.type === 'rest') {
      next();
      if (h.hp >= h.hpMax * 0.8 && !this.mates.some((c) => !c.out && c.hp < c.hpMax * 0.8)) return;
      this.say('rest');
      this.doAct('rest', 6, () => { const n = Math.min(h.hpMax - h.hp, Math.round(h.hpMax * 0.35)); h.hp += n; for (const c of this.mates) if (!c.out) c.hp = Math.min(c.hpMax, c.hp + Math.round(c.hpMax * 0.35)); this.done[i] = true; this.emit('heal', { x: h.x, y: h.y, amount: n }); });
    } else if (stop.type === 'gather') {
      next();
      if (this.packUsed() >= h.slots && (h.materials[stop.item] || 0) % STACK.material === 0) { if (this.say('noRoom')) this.emit('full', { x: h.x, y: h.y, what: 'material', item: stop.item, lost: 0 }); this.left.materials[stop.item] = (this.left.materials[stop.item] || 0) + stop.amount * this.many; return; }      // nowhere to put it: walk on
      this.doAct('gather', 4.5, () => { const amount = this.stow('material', stop.amount * this.many, stop.item); this.done[i] = true; this.emit('gather', { stop: i, x: stop.x, y: stop.y, item: stop.item, amount }); if (amount) this.say('gather'); });
    } else if (stop.type === 'chest') {
      next();
      this.doAct('loot', 0.9, () => { const gold = this.stow('gold', Math.round(this.paid(stop.gold) * (this.style.finds || 1))); this.done[i] = true; this.emit('chest', { which: 'small', stop: i, x: stop.x, y: stop.y, gold }); });
    } else if (stop.type === 'web') {
      next();
      this.doAct('cut', h.weapon === 'slash' ? 0.7 : 1.6, () => { this.done[i] = true; this.emit('cut', { stop: i, x: stop.x, y: stop.y }); this.say('webCut'); });      // a blade goes through web far quicker
    } else if (stop.type === 'exit') {
      next();
      this.doAct('descend', 0.5, () => this.enterFloor(this.floorIndex + 1));
    } else if (stop.type === 'treasure') {
      if (this.mobs.some((m) => m.rank === 'boss')) return;       // the boss stands in the way; the fight comes first
      next();
      this.doAct('loot', 1.0, () => {
        const gold = this.stow('gold', Math.round(this.paid(stop.gold) * (this.repeat ? 0.5 : 1))); this.done[i] = true;
        const materials = {};                             // what the treasure holds is carried out by hand: it needs no room in the pack, or gold would always crowd it out
        for (const [k, v] of Object.entries(stop.materials || {})) materials[k] = this.byHand[k] = v * this.hard.finds * this.many;
        this.emit('chest', { which: 'treasure', stop: i, x: stop.x, y: stop.y, gold, materials }); this.say('treasure');
        if (this.level.clearXp) this.gainXp(this.level.clearXp * this.packs);
        this.ending = { t: 0, kind: 'won', dur: 2.8 };
      });
    } else next();
  }

  // ── moving along the planned way ──
  follow(dt) {
    const h = this.hero, step = this.route && this.route[this.seg];
    if (!step) return;
    const B = step.node, A = h.node, bx = B.x + 0.5, slow = h.web > 0 ? 0.5 : 1;
    if (step.kind === 'climb') {
      h.state = 'climb'; h.x += (bx - h.x) * Math.min(1, dt * 12);
      const quick = (this.floor.feats || []).some((f) => f.bounce && f.x === B.x && B.y >= f.y && B.y <= f.top) ? 4 : 1;      // thrown up by a springy cloud
      const d = B.h - h.y, mv = CLIMB * quick * slow * dt;
      if (Math.abs(d) <= mv) { h.y = B.h; h.x = bx; this.arrive(B); } else h.y += Math.sign(d) * mv;
      return;
    }
    const ax = A.x + 0.5, dir = Math.sign(bx - ax) || h.face, mv = WALK * h.speed * slow * (this.drunk() ? DRUNK.slow : 1) * dt;
    h.face = dir;
    if (this.traps.length && this.holdFor(dir)) return;
    if (step.kind === 'jump') { this.leapTo(step); return; }
    if (step.kind === 'drop') {
      const edge = (ax + bx) / 2;
      if (!h.falling) {
        if (!step.warned) { step.warned = true; if (step.fall >= 3) this.say('hole'); }
        h.state = 'walk'; h.x += dir * mv; h.y = A.h;
        if ((h.x - edge) * dir >= 0) { h.falling = true; h.vy = 0; }
        return;
      }
      h.state = 'fall';
      h.x = Math.abs(bx - h.x) > mv ? h.x + dir * mv : bx;
      h.vy -= GRAVITY * dt; if (step.fall > 6) h.vy = Math.max(h.vy, -13);      // a long fall through the sky onto cloud is a slow one
      h.y += h.vy * dt;
      if (h.y <= B.h) {
        h.y = B.h; h.falling = false; h.vy = 0;
        this.emit('land', { x: h.x, y: h.y, fall: step.fall });
        this.arrive(B);
        if (step.fall >= 3) this.say('drop');
      }
      return;
    }
    h.state = 'walk'; h.stepT += dt;
    if (h.stepT > 0.3) { h.stepT = 0; this.emit('step', { x: h.x, y: h.y }); }
    if (Math.abs(bx - h.x) <= mv || (h.x - bx) * dir > 0) { h.x = bx; h.y = B.h; this.arrive(B); return; }      // there, or knocked past it
    h.x += dir * mv;
    const f = clamp((h.x - ax) / (bx - ax), 0, 1);
    h.y = A.h + (B.h - A.h) * f + (step.kind === 'hop' ? Math.sin(Math.PI * f) * 0.45 : 0);
  }
  arrive(node) {
    const h = this.hero, first = !h.node;
    h.node = node; this.seg++;
    if (first) return;
    if (!this.flags.arrived && node.floor && !node.ladder) { this.flags.arrived = true; if (this.level.area) this.say('place', this.level.theme); else this.say('arrive'); }
    if (!this.flags.stairs && node.h % 1 !== 0) { this.flags.stairs = true; this.say('stairs'); }
  }

  // ── creatures ──
  wake(m) {
    const h = this.hero, d = MOBS[m.kind];
    m.awake = true;
    this.emit('wake', { id: m.id, kind: m.kind, x: m.x, y: m.y, name: m.name, rank: m.rank });
    const known = this.knowsOf(m.kind);
    const text = m.errand || (this.mates.length && this.t < this.hushUntil) ? null : this.voice.meet(m.kind, known ? d.weak : null, h.weapons.some((w) => WEAPONS[w].blow === d.weak), this.t);
    if (text) { this.emit('say', { text: this.drunk() ? slur(text) : text, kind: 'see' }); if (this.mates.length) this.hushUntil = this.t + 1.4 + text.length * 0.055; }
    if (m.errand) this.say('questHunt');
    if (m.pack) for (const q of this.mobs) if (q.pack === m.pack && !q.awake && q.mind !== 'bat' && q.mind !== 'spider' && q.mind !== 'mimic') { q.awake = true; q.cd = Math.max(q.cd, 0.4 + this.rand() * 0.9); this.emit('wake', { id: q.id, kind: q.kind, x: q.x, y: q.y, name: q.name, rank: q.rank }); }
    if (m.rank === 'boss') this.fought[m.kind] = true;
    // is this more than the adventurer can handle?
    const crew = this.party(), perHit = Math.max(1, Math.round(crew.reduce((a, p) => a + this.might(p), 0) * (d.weak === h.weapon ? 1.5 : d.resist === h.weapon ? 0.5 : 1)));
    const seconds = Math.ceil(m.hp / perHit) * ATTACK_CD + 1.5;
    const expected = seconds / d.atkCd * Math.max(1, m.atk - h.def);
    if (expected >= crew.reduce((a, p) => a + p.hp, 0) * 0.85) this.after(2.0, () => { if (!this.ending && (this.say('tooHard') || !talkNow())) this.emit('warn', { id: m.id }); });
  }
  tickMob(m, dt) {
    m.t += dt; m.flash = Math.max(0, m.flash - dt); m.cd = Math.max(0, m.cd - dt); m.cd2 = Math.max(0, m.cd2 - dt); m.safe = Math.max(0, m.safe - dt);
    if (m.vx) {
      m.x += m.vx * dt; m.vx *= Math.pow(0.004, dt); if (Math.abs(m.vx) < 0.05) m.vx = 0;
      if (m.span) m.x = clamp(m.x, m.span[0], m.span[1]);
    }
    this['mind_' + m.mind](m, dt);
    if (m.span && m.state !== 'leap') m.y = m.ground = this.nav.groundAt(m.x, m.ground);      // walkers follow steps and slopes
    // a boss at half health calls others of its kind
    const d = MOBS[m.kind];
    if (this.many > 1 && m.rank === 'boss' && !m.dead && m.awake && m.hp <= m.hpMax * (0.8 - 0.3 * (m.waves || 0))) { m.waves = (m.waves || 0) + 1; this.wave(m); }      // facing a party, it calls for help three times, and more come each time
    if (d.brood && !m.dead && m.awake && !m.brooded && m.hp <= m.hpMax / 2) {
      m.brooded = true;
      for (const s of [-1, 1]) {
        const bm = MOBS[d.brood].mind;                       // what it calls comes as its kind does: fliers in the air beside it
        if (bm === 'wasp' || bm === 'wisp') this.spawn(d.brood, m.x + s * 1.3, m.y + 0.3, { awake: true });
        else if (bm === 'bat') this.spawn(d.brood, m.x + s * 1.4, m.y + 0.4, { awake: true, state: 'hover' });
        else if (d.brood === 'spider') this.spawn('spider', this.hero.x + s * 1.6, m.homeY, { awake: true, state: 'drop', dropTo: this.hero.y + 1.15 });
        else this.spawn(d.brood, clamp(m.x + s * 1.2, m.span[0] - 0.4, m.span[1] + 0.4), m.ground, { awake: true, vx: s * 2.4 });
      }
      this.emit('bossSplit', { x: m.x, y: m.y }); this.say('bossSplit');
    }
  }
  wave(m) {
    const d = MOBS[m.kind], h = this.hero, like = this.floor.mobs.map((q) => q.kind).filter((q) => !MOBS[q].rank && !MOBS[q].flies && q !== 'mimic'), kind = m.kind === 'boss' ? 'slimelet' : d.brood || like[0] || 'slime', fly = MOBS[kind].flies;
    for (let k = 0; k < this.many; k++) {
      const s = k % 2 ? 1 : -1, off = s * (1 + Math.floor(k / 2) * 0.7);
      if (kind === 'spider') this.spawn(kind, h.x + off * 1.2, m.homeY, { awake: true, state: 'drop', dropTo: h.y + 1.15 });
      else if (fly) this.spawn(kind, m.x + off, m.y + 0.3, { awake: true, ...(kind === 'bat' ? { state: 'hover' } : {}) });
      else { const span = m.span || this.nav.span(this.nav.nearestFloor(h.x, h.y)); this.spawn(kind, clamp(m.x + off, span[0], span[1]), m.span ? m.ground : h.y, { awake: true, vx: s * 2.4 }); }
    }
    this.emit('bossSplit', { x: m.x, y: m.y });
  }
  mind_slime(m, dt) {
    const h = this.prey(m), d = MOBS[m.kind], dx = h.x - m.x, adx = Math.abs(dx), dy = Math.abs(h.y - m.y);
    if (!m.awake) { m.hop = 0; if (adx < 5.5 && dy < 1.6 && h.state !== 'climb' && !h.falling) this.wake(m); return; }
    m.face = Math.sign(dx) || m.face;
    m.cycle = (m.cycle + dt / d.period) % 1;
    const moving = m.cycle < 0.6, touch = m.r + 0.42;
    m.hop = moving ? m.cycle / 0.6 : 0;
    if (moving && adx > touch * 0.85 && dy < 2.2) m.x = clamp(m.x + m.face * d.speed * dt, m.span[0], m.span[1]);
    if (adx <= touch && dy < 1.0 && m.cd <= 0) { m.cd = d.atkCd; this.emit('lunge', { id: m.id }); this.hurtHero(m.atk, m, 'bump'); }
  }
  mind_bat(m, dt) {
    const h = this.prey(m), d = MOBS[m.kind], chest = { x: h.x, y: h.y + 0.9 };
    const toward = (tx, ty, speed) => { const ex = tx - m.x, ey = ty - m.y, l = Math.hypot(ex, ey) || 1, mv = Math.min(l, speed * dt); m.x += ex / l * mv; m.y += ey / l * mv; return l; };
    if (m.state === 'sleep') {
      if (Math.abs(h.x - m.x) < 3.4 + m.r && h.y < m.y && m.y - h.y < 5.5 && !h.falling && h.state !== 'climb') { this.wake(m); m.state = 'hover'; m.side = Math.sign(m.x - h.x) || 1; m.timer = 0.6 + this.rand() * 0.5; }
      return;
    }
    m.face = Math.sign(h.x - m.x) || m.face;
    if (m.state === 'hover') {
      const left = toward(h.x + m.side * (0.75 + m.r), Math.min(h.y + 2.0, m.homeY - 0.3) + Math.sin(m.t * 7) * 0.1, 3.6);
      m.timer -= dt;
      if (m.timer <= 0 && left < 0.5) { m.state = 'dive'; m.timer = 0; m.bit = false; const l = Math.hypot(chest.x - m.x, chest.y - m.y) || 1; m.dirX = (chest.x - m.x) / l; m.dirY = (chest.y - m.y) / l; this.emit('swoop', { id: m.id }); }
    } else if (m.state === 'dive') {
      m.x += m.dirX * 6 * dt; m.y += m.dirY * 6 * dt; m.timer += dt;
      if (!m.bit && Math.hypot(chest.x - m.x, chest.y - m.y) < 0.15 + m.r) { m.bit = true; this.hurtHero(m.atk, m, 'bite'); }
      if (m.timer > 0.5 || m.y < h.y + 0.35) { m.state = 'hover'; m.side = -m.side; m.timer = 0.8 + this.rand() * 0.6; }
    }
  }
  mind_spider(m, dt) {
    const h = this.prey(m), d = MOBS[m.kind];
    if (m.state === 'lurk') {
      if (Math.abs(h.x - m.x) < 1.1 + (m.rank === 'boss' ? 1.2 : 0) && h.y < m.y && m.y - h.y < 5.5 && !h.falling && h.state !== 'climb') { this.wake(m); m.state = 'drop'; m.dropTo = h.y + 1.15; }
      return;
    }
    m.face = Math.sign(h.x - m.x) || m.face;
    if (m.state === 'drop') {
      m.y = Math.max(m.dropTo, m.y - 7 * dt);
      if (m.y <= m.dropTo) { m.state = 'web'; m.timer = 0.3; }
    } else if (m.state === 'web') {
      m.timer -= dt;
      if (m.timer <= 0) { h.web = Math.max(h.web, 2.6 * h.gear.web); m.state = 'hang'; m.cd = 0.9; this.emit('web', { x: h.x, y: h.y + 1 }); this.say('web'); }
    } else {
      m.y = m.dropTo + Math.sin(m.t * 3) * 0.06;
      if (m.rank === 'boss' && m.cd2 <= 0) { m.cd2 = 9; h.web = Math.max(h.web, 2.0 * h.gear.web); this.emit('web', { x: h.x, y: h.y + 1 }); }      // the big one keeps spinning
      if (Math.abs(h.x - m.x) < 1.25 + m.r * 0.5 && m.cd <= 0) { m.cd = d.atkCd; this.emit('lunge', { id: m.id }); this.hurtHero(m.atk, m, 'bite'); }
    }
  }
  // Beetles: slow walkers that lower their head and charge, then stand dazed for a moment.
  mind_beetle(m, dt) {
    const h = this.prey(m), d = MOBS[m.kind], dx = h.x - m.x, adx = Math.abs(dx), dy = Math.abs(h.y - m.y);
    if (!m.awake) { if (adx < 5.5 + m.r && dy < 1.6 && h.state !== 'climb' && !h.falling) { this.wake(m); m.state = 'walk'; m.cd = 1.2; } return; }
    if (m.state === 'stun') { m.timer -= dt; if (m.timer <= 0) m.state = 'walk'; return; }
    if (m.state === 'windup') { m.timer -= dt; if (m.timer <= 0) { m.state = 'charge'; m.timer = 1.0; m.dir = Math.sign(dx) || m.face; m.face = m.dir; m.struck = false; this.emit('charge', { id: m.id }); } return; }
    if (m.state === 'charge') {
      const nx = clamp(m.x + m.dir * 4.4 * dt, m.span[0], m.span[1]); const blocked = Math.abs(nx - m.x) < 1e-4; m.x = nx; m.timer -= dt;
      if (!m.struck && Math.abs(h.x - m.x) < m.r + 0.35 && dy < 1) { m.struck = true; this.hurtHero(m.atk, m, 'charge'); m.state = 'stun'; m.timer = 0.9; }
      else if (m.timer <= 0 || blocked) { m.state = 'stun'; m.timer = 1.0; }
      return;
    }
    m.face = Math.sign(dx) || m.face;
    if (adx > m.r + 0.5 && dy < 2.2) m.x = clamp(m.x + m.face * d.speed * dt, m.span[0], m.span[1]);
    if (m.cd <= 0 && adx > 1.4 && adx < 5 && dy < 1) { m.state = 'windup'; m.timer = 0.5; m.cd = 3.4; this.emit('windup', { id: m.id }); }
    else if (adx <= m.r + 0.45 && dy < 1 && m.cd2 <= 0) { m.cd2 = d.atkCd; this.emit('lunge', { id: m.id }); this.hurtHero(m.atk - 1, m, 'bite'); }
  }
  // Sporelings: walking mushrooms that shuffle close and breathe out a cloud that hurts to stand in.
  mind_sporeling(m, dt) {
    const h = this.prey(m), d = MOBS[m.kind], dx = h.x - m.x, adx = Math.abs(dx), dy = Math.abs(h.y - m.y);
    if (!m.awake) { if (adx < 5.5 + m.r && dy < 1.6 && h.state !== 'climb' && !h.falling) { this.wake(m); m.state = 'walk'; m.cd = 1.5; } return; }
    if (m.state === 'puff') { m.timer -= dt; if (m.timer <= 0) { m.state = 'walk'; this.cloud(m.x, m.y + 0.5, m.r + 1.1, 2.6); } return; }
    m.face = Math.sign(dx) || m.face;
    if (adx > m.r + 0.5 && dy < 2.2) m.x = clamp(m.x + m.face * d.speed * dt, m.span[0], m.span[1]);
    if (m.cd <= 0 && adx < m.r + 1.6 && dy < 1.5) { m.cd = 5; m.state = 'puff'; m.timer = 0.45; this.emit('windup', { id: m.id }); }
    else if (adx <= m.r + (m.rank === 'boss' ? 0.7 : 0.45) && dy < 1 && m.cd2 <= 0) { m.cd2 = d.atkCd; this.emit('lunge', { id: m.id }); this.hurtHero(m.atk, m, 'bump'); }
  }
  // ── the Painted Hills: jumping ──
  leapTo(step) {
    const h = this.hero, A = h.node, B = step.node;
    h.x += Math.sign(A.x + 0.5 - h.x) * Math.min(Math.abs(A.x + 0.5 - h.x), 0.2);
    let slip = 0.05 + (this.drunk() ? 0.18 : 0) + (h.web > 0 ? 0.1 : 0) + (step.dist - 2) * 0.015;
    if (h.traits.includes('Nimble')) slip *= 0.3;
    let under = null;
    if (this.rand() < slip) {                             // short of the far side: down into whatever is below, if there is a way back out
      const col = Math.floor(A.x + 0.5 + Math.sign(B.x - A.x) * (step.dist * 0.6));
      for (let y = Math.min(A.y, B.y) - 2; y >= 0 && !under; y--) { const n = this.nav.node(col, y); if (n && n.floor) under = n; else if (this.grid.solid(col, y)) break; }
      if (under && !this.nav.path(under, B)) under = null;
    }
    h.leap = { t: 0, dur: 0.26 + 0.125 * step.dist, from: h.x, fromY: h.y, to: B.x + 0.5, node: B, under, vy: 0 };
    h.face = Math.sign(B.x - A.x) || h.face; h.state = 'fall'; this.stats.jumps = (this.stats.jumps || 0) + 1;
    this.emit('jump', { x: h.x, y: h.y }); this.say(under ? 'jumpMiss' : 'jump');
  }
  tickLeap(dt) {
    const h = this.hero, L = h.leap, f = Math.min(1, (L.t += dt) / L.dur); h.state = 'fall';
    if (L.under && f > 0.5) {
      const tx = L.under.x + 0.5; h.x += Math.sign(tx - h.x) * Math.min(Math.abs(tx - h.x), 2.4 * dt);
      L.vy -= GRAVITY * dt; h.y += L.vy * dt;
      if (h.y > L.under.h) return;
      const deep = L.fromY - L.under.h, pit = this.traps.find((t) => PIT[t.kind] !== undefined && t.roof === undefined && L.under.x >= t.x0 && L.under.x <= t.x1 && Math.abs(t.y - L.under.h) < 0.6), kind = pit ? pit.kind : 'fall';
      h.x = tx; h.y = L.under.h; h.leap = null; h.node = L.under; this.dropRoute();
      this.emit(kind === 'water' ? 'splash' : 'land', { x: h.x, y: h.y, fall: deep });
      const harm = pit ? PIT[kind] : 1; if (harm) this.hurtHero(harm * this.tough, null, kind === 'fall' ? 'fall' : kind); else this.say('splash');
      return;
    }
    const high = 0.55 + 0.16 * Math.abs(L.to - L.from);
    h.x = L.from + (L.to - L.from) * f; h.y = L.fromY + (L.node.h - L.fromY) * f + Math.sin(Math.PI * f) * high;
    if (f >= 1) { h.leap = null; h.x = L.to; h.y = L.node.h; this.emit('land', { x: h.x, y: h.y, fall: 1 }); this.arrive(L.node); }
  }

  // ── the Painted Hills: traps ──
  // Where a trap on a timer is in its round: 0 to 1 while dangerous, below 0 while safe (the seconds until it is not).
  trapPhase(t, at = this.t) { const T = TRAPS[t.kind], q = (at + t.phase) % T.every; return q < T.live ? q / T.live : q - T.every; }
  // Is there a trap just ahead that the adventurer has spotted and should wait for? True to stand still.
  holdFor(dir) {
    const h = this.hero;
    for (const t of this.traps) {
      if (t.roof === undefined || t.spent || Math.abs(t.y - h.y) > 1) continue;
      const near = dir > 0 ? t.x0 - h.x : h.x - (t.x1 + 1);             // blocks to its nearer edge
      if (near < 0.15 || near > 0.9) continue;
      if (!t.rolled) {
        t.rolled = true;
        const p = h.traits.includes('Curious') || h.gear.spots ? 0.92 : h.style === 'reckless' ? 0.35 : h.style === 'thinker' || h.style === 'fussy' ? 0.85 : h.style === 'dreamy' ? 0.45 : 0.62;
        t.seen = this.rand() < p * (this.drunk() ? 0.5 : 1);
        if (t.seen) { this.emit('trapSeen', { trap: t.i, x: (t.x0 + t.x1 + 1) / 2, y: t.y }); this.say('trapSee', t.kind); }
      }
      if (!t.seen) continue;
      if (t.kind === 'dart') { t.spent = true; t.dodged = true; this.stats.traps = (this.stats.traps || 0) + 1; this.say('trapDodge'); continue; }      // steps over the plate
      if (t.kind === 'rock') { if (!t.fall) { t.fall = { y: t.roof - 0.4, vy: 0, wait: 0.5 }; this.emit('trapStir', { trap: t.i, x: t.x0 + 0.5, y: t.roof }); } h.state = 'idle'; return true; }       // sets it off from a safe distance
      const cross = (t.x1 - t.x0 + 1.9) / (WALK * h.speed * (h.web > 0 ? 0.5 : 1) * (this.drunk() ? DRUNK.slow : 1)), q = this.trapPhase(t);
      if ((q >= 0 || -q < cross) && t.waited < 5) { t.waited += TICK; h.state = 'idle'; return true; }
      if (!t.dodged) { t.dodged = true; this.stats.traps = (this.stats.traps || 0) + 1; this.say('trapDodge'); }
    }
    return false;
  }
  tickTraps(dt) {
    const h = this.hero, on = (x0, x1, t) => h.x > x0 && h.x < x1 && h.y - t.y < 0.7 && h.y - t.y > -0.5 && !h.leap;
    for (const t of this.traps) {
      if (t.roof === undefined) continue;                                // a pit: only those who fall in it feel it
      t.cool = Math.max(0, t.cool - dt);
      const T = TRAPS[t.kind];
      if (t.kind === 'rock') {
        if (t.fall) {
          const F = t.fall; if (F.wait > 0) { F.wait -= dt; continue; }
          F.vy -= GRAVITY * 0.8 * dt; F.y += F.vy * dt;
          if (!F.hit && Math.abs(h.x - t.x0 - 0.5) < 0.62 && F.y < h.y + 1.8 && F.y > h.y - 0.4) { F.hit = true; this.hurtHero(T.atk * this.tough, null, 'rock'); this.sayTrap(t); }
          if (F.y <= t.y + 0.3) { t.fall = null; t.spent = true; this.emit('smash', { trap: t.i, x: t.x0 + 0.5, y: t.y }); }
        } else if (!t.spent && on(t.x0 - 0.2, t.x1 + 1.2, t)) { t.fall = { y: t.roof - 0.4, vy: 0, wait: 0.08 }; this.emit('trapStir', { trap: t.i, x: t.x0 + 0.5, y: t.roof }); }
      } else if (t.kind === 'dart') {
        if (!t.spent && on(t.x0 + 0.1, t.x1 + 0.9, t)) {
          t.spent = true; const face = h.face, wall = this.wallFrom(h.x, t.y + 1, face);
          this.emit('plate', { trap: t.i, x: t.x0 + 0.5, y: t.y }); for (let k = 0; k < 3; k++) this.after(0.15 + k * 0.28, () => this.shoot(wall - face * 0.3, t.y + 0.7 + (k % 2) * 0.3, -face * 9, 0, T.atk * this.tough, 'dart'));
        }
      } else {
        const q = this.trapPhase(t);
        if (q >= 0 && t.cool <= 0 && on(t.x0 - 0.1, t.x1 + 1.1, t)) { t.cool = T.live + 0.3; this.emit('trapHit', { trap: t.i, kind: t.kind, x: h.x, y: h.y }); this.hurtHero(T.atk * this.tough, null, t.kind); this.sayTrap(t); }
      }
    }
  }
  sayTrap(t) { if (!this.ending) this.say('trapHit', t.kind); }
  wallFrom(x, y, dir) { let cx = Math.floor(x); const cy = Math.floor(y); while (!this.grid.solid(cx, cy) && Math.abs(cx - x) < 14) cx += dir; return dir > 0 ? cx : cx + 1; }

  // ── things in flight: darts from the walls, fire from a lizard ──
  shoot(x, y, vx, vy, atk, kind, from = null) { if (this.ending || this.finished) return; this.bolts.push({ x, y, px: x, py: y, vx, vy, atk, kind, life: 2.4, from }); this.emit('shot', { x, y, kind }); }
  tickBolts(dt) {
    const h = this.hero;
    for (const b of this.bolts) {
      b.px = b.x; b.py = b.y; b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (this.grid.solid(Math.floor(b.x), Math.floor(b.y))) { b.life = 0; this.emit('fizzle', { x: b.px, y: b.py, kind: b.kind }); continue; }
      if (this.many > 1) {                                  // whoever is in its way
        const p = this.party().find((q) => !q.downed && Math.abs(b.x - q.x) <= 0.35 && b.y >= q.y - 0.1 && b.y <= q.y + 1.8); if (!p || b.past === p) continue;
        if (this.rand() < (p.traits.includes('Nimble') ? 0.5 : 0.28)) { b.past = p; this.stats.dodges++; continue; }
        b.life = 0; this.emit('fizzle', { x: b.x, y: b.y, kind: b.kind }); this.hurtHero(b.atk, { kind: b.from ? b.from.kind : b.kind, rank: b.from ? b.from.rank : null, prey: p }, b.kind); continue;
      }
      if (b.past || Math.abs(b.x - h.x) > 0.35 || b.y < h.y - 0.1 || b.y > h.y + 1.8) continue;
      if (!this.ending && this.rand() < (h.traits.includes('Nimble') ? 0.5 : 0.28)) { b.past = true; this.stats.dodges++; this.say('duck'); continue; }      // ducks under it
      b.life = 0; this.emit('fizzle', { x: b.x, y: b.y, kind: b.kind }); this.hurtHero(b.atk, b.from, b.kind); if (b.kind === 'dart' && !this.ending) this.say('trapHit', 'dart');
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);
  }

  // ── the Painted Hills: creatures ──
  sees(m, reach, tall = 2.2) { const h = this.hero; return Math.abs(h.x - m.x) < reach + m.r && Math.abs(h.y - m.y) < tall && h.state !== 'climb' && !h.falling && !h.leap && this.grid.clear(m.x, m.y + 0.5, h.x, h.y + 0.9); }
  // Wasps: never still. They circle at arm's length and dart straight in, again and again.
  mind_wasp(m, dt) {
    const h = this.prey(m), chest = h.y + 0.95;
    if (!m.awake) { m.y = m.homeY + Math.sin(m.t * 3) * 0.12; if (this.sees(m, 5, 3)) { this.wake(m); m.state = 'circle'; m.side = Math.sign(m.x - h.x) || 1; m.timer = 0.7; } return; }
    if (m.state !== 'sting') m.state = 'circle';
    m.face = Math.sign(h.x - m.x) || m.face;
    const toward = (tx, ty, v) => { const ex = tx - m.x, ey = ty - m.y, l = Math.hypot(ex, ey) || 1, mv = Math.min(l, v * dt); m.x += ex / l * mv; m.y += ey / l * mv; return l; };
    if (m.state === 'circle') {
      const l = toward(h.x + m.side * (0.95 + m.r), chest + 0.35 + Math.sin(m.t * 5) * 0.35, 4.2); m.timer -= dt;
      if (m.timer <= 0 && l < 0.6) { m.state = 'sting'; m.timer = 0.34; m.bit = false; this.emit('swoop', { id: m.id }); }
    } else {
      toward(h.x - m.side * 0.2, chest, 6.5); m.timer -= dt;
      if (!m.bit && Math.abs(h.x - m.x) < 0.3 + m.r && Math.abs(chest - m.y) < 0.8) { m.bit = true; this.hurtHero(m.atk, m, 'sting'); }
      if (m.timer <= 0) { m.state = 'circle'; if (this.rand() < 0.5) m.side = -m.side; m.timer = (m.rank === 'boss' ? 0.45 : 0.75) + this.rand() * 0.6; }
    }
  }
  // Frogs: sit, crouch, and come down on whoever is in front. From further off, the tongue.
  mind_frog(m, dt) {
    const h = this.prey(m), d = MOBS[m.kind], dx = h.x - m.x, adx = Math.abs(dx);
    if (!m.awake) { if (this.sees(m, 5, 1.8)) { this.wake(m); m.state = 'sit'; m.timer = 0.6; } return; }
    if (m.state === 'idle') m.state = 'sit';
    if (m.state !== 'leap') m.face = Math.sign(dx) || m.face;
    m.timer -= dt;
    if (m.state === 'sit' && m.timer <= 0) {
      if (adx > m.r + 1 && adx < m.r + 3.4 && Math.abs(h.y - m.y) < 1 && m.cd2 <= 0) { m.state = 'tongue'; m.timer = 0.4; m.cd2 = 3.2; m.bit = false; this.emit('tongue', { id: m.id }); }
      else if (adx < 7) { m.state = 'crouch'; m.timer = 0.32; this.emit('windup', { id: m.id }); } else m.timer = 0.4;
    } else if (m.state === 'tongue') {
      if (!m.bit && m.timer < 0.22) { m.bit = true; if (adx < m.r + 3.5 && Math.abs(h.y - m.y) < 1.2) this.hurtHero(m.atk * 0.8, m, 'tongue'); }
      if (m.timer <= 0) { m.state = 'sit'; m.timer = 0.7; }
    } else if (m.state === 'crouch' && m.timer <= 0) { m.state = 'leap'; m.timer = 0; m.air = 0; m.fromX = m.x; m.toX = clamp(m.x + m.face * Math.min(3, Math.max(0.6, adx - 0.3)), m.span[0], m.span[1]); this.emit('leap', { id: m.id }); }
    else if (m.state === 'leap') {
      m.air += dt; const f = Math.min(1, m.air / 0.5); m.x = m.fromX + (m.toX - m.fromX) * f; const g = this.nav.groundAt(m.x, m.ground); m.y = g + Math.sin(Math.PI * f) * (1.1 + m.r * 0.4);
      if (f >= 1) { m.y = m.ground = g; m.state = 'sit'; m.timer = d.atkCd * 0.6 + this.rand() * 0.4; if (m.rank === 'boss') this.emit('slam', { id: m.id, x: m.x, y: m.y }); if (Math.abs(h.x - m.x) < m.r + 0.45 && Math.abs(h.y - m.y) < 1) this.hurtHero(m.atk, m, 'squash'); }
    }
  }
  // Crabs: pinch, then pull everything in behind the shell, and nothing gets through until it opens again.
  mind_crab(m, dt) {
    const h = this.prey(m), d = MOBS[m.kind], dx = h.x - m.x, adx = Math.abs(dx), dy = Math.abs(h.y - m.y);
    if (!m.awake) { if (this.sees(m, 5, 1.8)) { this.wake(m); m.state = 'walk'; m.timer = 2; } return; }
    if (m.state === 'idle') { m.state = 'walk'; m.timer = 1.5; }
    m.timer -= dt; m.face = Math.sign(dx) || m.face;
    if (m.state === 'shut') { if (m.timer <= 0) { m.state = 'walk'; m.timer = 1.9 + this.rand() * 0.8; } return; }
    if (m.timer <= 0 && adx < 3) { m.state = 'shut'; m.timer = 0.95; this.emit('shut', { id: m.id }); return; }
    if (adx > m.r + 0.5 && dy < 2.2) m.x = clamp(m.x + m.face * d.speed * dt, m.span[0], m.span[1]);
    if (adx <= m.r + 0.55 && dy < 1 && m.cd <= 0) { m.cd = d.atkCd; this.emit('lunge', { id: m.id }); this.hurtHero(m.atk, m, 'pinch'); }
  }
  // Mimics: a chest, until somebody is close enough to open it.
  mind_mimic(m, dt) {
    const h = this.prey(m);
    if (!m.awake) { m.hop = 0; if (Math.abs(h.x - m.x) < 1.35 && Math.abs(h.y - m.y) < 1 && !h.falling && !h.leap) { this.wake(m); m.state = 'bite'; m.cd = 0.25; } return; }
    this.mind_slime(m, dt);
  }
  // Salamanders: stand off and spit fire along the passage; bite anyone who gets close.
  mind_salamander(m, dt) {
    const h = this.prey(m), d = MOBS[m.kind], dx = h.x - m.x, adx = Math.abs(dx), dy = Math.abs(h.y - m.y), big = m.rank === 'boss';
    if (!m.awake) { if (this.sees(m, 6, 1.8)) { this.wake(m); m.state = 'walk'; m.cd = 0.7; } return; }
    if (m.state === 'idle') m.state = 'walk';
    if (m.state === 'spit') {
      m.timer -= dt;
      if (m.timer <= 0) { m.state = 'walk'; const mx = m.x + m.face * m.r, my = m.y + (big ? 1.0 : 0.6), l = Math.max(1, adx), vy = clamp((h.y + 0.8 - my) / l * 5.5, -2, 2); for (let k = 0; k < (big ? 3 : 1); k++) this.after(k * 0.22, () => { if (!m.dead) this.shoot(mx, my, m.face * 5.5, vy, m.atk, 'fire', m); }); }
      return;
    }
    m.face = Math.sign(dx) || m.face;
    if (adx > 2.2 && dy < 2.2) m.x = clamp(m.x + m.face * d.speed * dt, m.span[0], m.span[1]);
    if (m.cd <= 0 && adx > 1.1 + m.r && adx < 7 && dy < 1.6 && this.grid.clear(m.x, m.y + 0.6, h.x, h.y + 0.8)) { m.cd = big ? 2.3 : 2.1; m.state = 'spit'; m.timer = 0.45; this.emit('windup', { id: m.id }); }
    else if (adx <= m.r + 0.6 && dy < 1 && m.cd2 <= 0) { m.cd2 = d.atkCd; this.emit('lunge', { id: m.id }); this.hurtHero(m.atk, m, 'bite'); }
  }
  // Wisps: a light that comes and goes. While it is faint nothing touches it, and it moves round behind.
  mind_wisp(m, dt) {
    const h = this.prey(m), d = MOBS[m.kind];
    if (!m.awake) { m.y = m.homeY + Math.sin(m.t * 1.4) * 0.15; if (this.sees(m, 4.5, 3)) { this.wake(m); m.state = 'bright'; m.timer = 2; m.side = Math.sign(m.x - h.x) || 1; } return; }
    if (m.state === 'idle') { m.state = 'bright'; m.timer = 1.6; }
    m.timer -= dt; m.face = Math.sign(h.x - m.x) || m.face;
    const tx = h.x + m.side * (0.6 + m.r), ty = h.y + 0.95 + Math.sin(m.t * 2.2) * 0.2, l = Math.hypot(tx - m.x, ty - m.y) || 1, mv = Math.min(l, (m.state === 'faint' ? 3.2 : 1.9) * dt); m.x += (tx - m.x) / l * mv; m.y += (ty - m.y) / l * mv;
    if (m.state === 'faint') { m.safe = 0.1; if (m.timer <= 0) { m.state = 'bright'; m.timer = 2.0 + this.rand() * 0.8; m.cd = 0.45; m.safe = 0; } return; }
    if (m.cd <= 0 && Math.abs(h.x - m.x) < m.r + 0.75 && Math.abs(h.y + 0.95 - m.y) < 1) { m.cd = d.atkCd; this.emit('lunge', { id: m.id }); this.hurtHero(m.atk, m, 'chill'); }
    if (m.timer <= 0) { m.state = 'faint'; m.timer = 1.0; m.side = -m.side; this.emit('fade', { id: m.id, x: m.x, y: m.y }); }
  }
  // Golems: slow, heavy, and they let you know it is coming. The biggest throws bricks at anyone who stands off.
  mind_golem(m, dt) {
    const h = this.prey(m), d = MOBS[m.kind], dx = h.x - m.x, adx = Math.abs(dx), dy = Math.abs(h.y - m.y), big = m.rank === 'boss', reach = m.r + 0.9;
    if (!m.awake) { if (this.sees(m, 3.2, 1.8)) { this.wake(m); m.state = 'rise'; m.timer = 0.7; } return; }
    m.timer -= dt;
    if (m.state === 'rise' || m.state === 'recover') { if (m.timer <= 0) { m.state = 'walk'; m.cd = Math.max(m.cd, 0.3); } return; }
    if (m.state === 'windup') {
      if (m.timer > 0) return;
      m.state = 'recover'; m.timer = big && m.hp < m.hpMax / 2 ? 0.6 : 0.95; this.emit('slam', { id: m.id, x: m.x + m.face * 0.6, y: m.y });
      if (adx < reach + 0.25 && dy < 1) { if (!h.attack && !h.act && h.web <= 0 && this.rand() < 0.3) { this.stats.dodges++; this.say('dodge'); } else this.hurtHero(m.atk, m, 'slam'); }
      return;
    }
    if (m.state === 'idle') m.state = 'walk';
    m.face = Math.sign(dx) || m.face;
    if (adx > reach - 0.3 && dy < 2.2) m.x = clamp(m.x + m.face * d.speed * dt, m.span[0], m.span[1]);
    if (adx < reach && dy < 1 && m.cd <= 0) { m.state = 'windup'; m.timer = 0.6; m.cd = d.atkCd; this.emit('windup', { id: m.id }); }
    else if (big && adx > 2.6 && adx < 9 && m.cd2 <= 0) { m.cd2 = 2.8; this.shoot(m.x + m.face * m.r, m.y + 1.5, m.face * 6, 0, m.atk * 0.8, 'brick', m); }
  }
  cloud(x, y, r, dur) { this.clouds.push({ x, y, r, left: dur, beat: 0.5 }); this.emit('cloud', { x, y, r, dur }); }
  tickClouds(dt) {
    const h = this.hero;
    for (const c of this.clouds) {
      c.left -= dt; c.beat -= dt;
      if (c.beat <= 0) { c.beat = 0.9; if (Math.abs(h.x - c.x) < c.r && Math.abs(h.y + 0.8 - c.y) < 1.6 && !this.ending && !(KIN[h.kin] || {}).sporeProof && !h.gear.sporeProof && !(this.many > 1 && this.t < this.choked)) { this.choked = this.t + 0.9 / this.many; this.hurtHero(1, null, 'spores', true); } }      // no lungs, no harm
    }
    this.clouds = this.clouds.filter((c) => c.left > 0);
  }
  mind_boss(m, dt) {
    const h = this.prey(m), d = MOBS.boss, dx = h.x - m.x, adx = Math.abs(dx);
    if (m.state === 'sleep') { m.hop = 0; if (adx < 6.5 && Math.abs(h.y - m.y) < 3) { this.wake(m); m.state = 'roar'; m.timer = 0.9; } return; }
    if (m.state !== 'leap') m.face = Math.sign(dx) || m.face;
    if (!m.split && m.hp <= m.hpMax / 2) {
      m.split = true;
      for (const s of [-1, 1]) this.spawn('slimelet', clamp(m.x + s * 1.0, m.span[0] - 0.5, m.span[1] + 0.5), m.ground, { awake: true, vx: s * 2.6 });
      this.emit('bossSplit', { x: m.x, y: m.y }); this.say('bossSplit');
    }
    if (m.state === 'roar') { m.timer -= dt; if (m.timer <= 0) { m.state = 'chase'; m.cd = 0.8; } return; }
    if (m.state === 'chase') {
      m.cycle = (m.cycle + dt / d.period) % 1; const moving = m.cycle < 0.55; m.hop = moving ? m.cycle / 0.55 : 0;
      if (moving && adx > m.r + 0.55) m.x = clamp(m.x + m.face * d.speed * dt, m.span[0], m.span[1]);
      if (m.cd <= 0 && adx < 4.4 && m.hop === 0) { m.state = 'windup'; m.timer = 0.55; m.hop = 0; this.emit('windup', { id: m.id }); }
      return;
    }
    if (m.state === 'windup') {
      m.timer -= dt;
      if (m.timer <= 0) {
        m.state = 'leap'; m.timer = 0; m.fromX = m.x; m.toX = clamp(h.x - m.face * 1.15, m.span[0], m.span[1]);
        this.emit('leap', { id: m.id });
        if (!h.attack && !h.act && !h.falling && !h.leap && !h.lifted && !h.downed && h.web <= 0 && h.hurt <= 0 && this.rand() < 0.4) {       // the adventurer sees it coming (not in mid-air: a dodge there dropped the way down and left them hanging for good)
          const span = this.nav.span(this.nav.nearestFloor(h.x, h.y));
          const to = clamp(h.x - m.face * 1.9, span[0], span[1]);
          if (Math.abs(to - m.toX) > 1.6) h.dodge = { t: 0, dur: 0.4, from: h.x, to, y: h.y };
        }
      }
      return;
    }
    if (m.state === 'leap') {
      m.timer += dt; const f = Math.min(1, m.timer / 0.62);
      m.x = m.fromX + (m.toX - m.fromX) * f; m.y = m.ground + Math.sin(Math.PI * f) * 1.7;
      if (f >= 1) {
        m.y = m.ground; m.state = 'recover'; m.timer = 0.75;
        this.emit('slam', { id: m.id, x: m.x, y: m.y });
        const hit = Math.abs(h.x - m.x) < m.r + 0.4 && !h.dodge && this.hurtHero(m.atk, m, 'slam');
        if (!hit) { this.stats.dodges++; this.say('dodge'); }
      }
      return;
    }
    if (m.state === 'recover') { m.timer -= dt; if (m.timer <= 0) { m.state = 'chase'; m.cd = 1.4; } }
  }

  // ── the report card ──
  grade(kind) {
    const h = this.hero, s = this.stats, L = this.level;
    const score = (v) => Math.max(0, Math.min(100, Math.round(v)));
    const letter = (v) => (v >= 92 ? 'S' : v >= 80 ? 'A' : v >= 65 ? 'B' : v >= 50 ? 'C' : 'D');
    const mm = Math.floor(this.t / 60), ss = String(Math.floor(this.t % 60)).padStart(2, '0');
    const found = h.gold + h.gems * 15, floors = L.floors.length;
    const rows = [
      { name: 'Speed', weight: 20, score: kind === 'won' ? score(100 - Math.max(0, this.t - L.par * 0.9) / (L.par * 0.6) * 60) : null, note: kind === 'won' ? `${mm}:${ss}` : 'not finished' },
      { name: 'Health kept', weight: 20, score: score(105 - 70 * s.taken / (this.startHp * (0.6 + 0.4 * floors))), note: `${s.taken} lost` },
      { name: 'Treasure found', weight: 20, score: score(100 * found / Math.max(1, s.goldPossible)), note: s.secrets ? (s.secrets > 1 ? `${s.secrets} secrets` : 'secret found') : '' },
      { name: 'Monsters beaten', weight: 15, score: score(this.settledHere ? 100 : 100 * s.kills / Math.max(1, s.spawned)), note: this.settledHere ? `${s.kills}, the last of them` : `${s.kills}/${s.spawned}` },      // the last monsters living there count as all of them
      { name: 'Style and flair', weight: 15, score: score(100 * (s.weakHits * 3 + s.crits * 4 + s.cleanFights * 6 + s.dodges * 8) / ((55 + 25 * floors) * this.many)), note: '' },
      { name: 'Good deeds', weight: 10, score: s.deedsOffered ? score(30 + 70 * s.deeds / s.deedsOffered) : null, note: s.deeds ? (s.deeds > 1 ? `${s.deeds} moths freed` : 'moth freed') : s.deedsOffered ? '' : 'none to do' },
      ...(this.quests.length ? [{ name: 'Quest', weight: 10, score: score(100 * this.quests.reduce((a, q) => a + q.got, 0) / this.quests.reduce((a, q) => a + q.floors.length, 0)), note: this.quests.every((q) => q.got >= q.floors.length) ? 'done' : 'not done' }] : []),
      // what the player's hand asked for (a creature pointed out, a thing to go and look at, a trap, a hidden room, a weapon, a draught, the way home) and how much of it was done
      { name: 'Sticking to orders', weight: this.orders.given ? 10 : 0, score: this.orders.given ? score(100 * this.orders.kept / this.orders.given) : null, note: this.orders.given ? `${this.orders.kept} of ${this.orders.given} done` : 'no orders given' },
    ];
    for (const r of rows) r.letter = r.score === null ? '-' : letter(r.score);
    const graded = rows.filter((r) => r.score !== null);
    const handsOff = this.nudgesUsed === 0 ? 4 : 0;
    const total = score(graded.reduce((a, r) => a + r.score * r.weight, 0) / graded.reduce((a, r) => a + r.weight, 0) + handsOff);
    const finds = { ...h.materials }; for (const [k, v] of Object.entries(this.byHand)) finds[k] = (finds[k] || 0) + v;
    const keep = kind === 'failed' ? h.gear.keep : 1;                // limping home costs half the gold, or less with a hidden purse
    for (const k of Object.keys(this.fought)) if (!this.knowsOf(k)) { h.knows[k] = (h.knows[k] || 0) + 1; this.learned[k] = (this.learned[k] || 0) + 1; }      // having faced a boss, they know it next time
    for (const k of Object.keys(this.fought)) for (const c of this.mates) if (!c.out && !this.knowsOf(k, c)) { c.knows[k] = (c.knows[k] || 0) + 1; c.learned[k] = (c.learned[k] || 0) + 1; }
    const nowKnown = Object.keys(this.learned).filter((k) => this.knowsOf(k) && (h.knows[k] - this.learned[k]) < KNOW_AT[MOBS[k].rank === 'boss' ? 'boss' : 'normal']);
    return {
      kind, time: this.t, rows, handsOff, total, kills: s.kills, killed: { ...s.killed },
      letter: kind === 'won' ? letter(total) : kind === 'failed' ? 'D' : '-',
      loot: { gold: Math.round(h.gold * keep), gems: kind === 'failed' ? 0 : h.gems, materials: kind === 'failed' ? {} : finds, xp: Math.round(s.xp * 10) / 10 },
      hero: { name: h.name, level: h.level, xp: h.xp, xpFrom: h.xpFrom, xpNext: h.xpNext, levelsGained: s.levels, hp: h.hp, hpMax: h.hpMax, power: h.power, potions: h.potions, auto: h.auto },
      found: { gold: h.gold, gems: h.gems, materials: { ...finds } }, knows: { ...h.knows }, kit: h.kit, traits: h.traits, mood: h.mood,      // what they were carrying before any was lost, and what they now know
      form: this.form, potionsUsed: s.potions, learned: { ...this.learned }, nowKnown, left: { gold: Math.round(this.left.gold), gems: this.left.gems, materials: { ...this.left.materials } }, packFull: this.flags.full,
      said: this.voice.said || null,
      ...(this.goats.length ? { goats: this.goats.map((g) => ({ id: g.id, name: g.name, ...(g.kind ? { kind: g.kind } : {}), out: g.out, hits: g.hits, health: Math.max(0, g.hp / g.hpMax) })) } : {}),
      ...(this.settledHere ? { settledHere: true } : {}),
      mates: this.mates.map((c) => ({ name: c.name, level: c.level, xp: c.xp, levelsGained: c.levels, hp: c.hp, hpMax: c.hpMax, out: c.out, potionsUsed: c.potionsUsed, learned: { ...c.learned }, gained: Math.round(c.gained * 10) / 10 })), power: this.power,
      ...(this.quests.length ? { quests: this.quests.map((q) => ({ id: q.id, title: q.title, got: kind === 'failed' && q.type === 'find' ? 0 : q.got, n: q.n })) } : {}), hard: this.hardness, level: { id: L.id, name: L.name, level: L.level }, floor: this.floorIndex + 1, floors, secret: s.secrets ? 'looted' : 'none', nudgesUsed: this.nudgesUsed,
    };
  }
}
