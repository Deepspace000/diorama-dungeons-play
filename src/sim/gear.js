// What an adventurer can carry, wear and learn. Shared by the runs, the town and the shop.

// Weapons. Each deals one kind of blow; creatures are weak to some kinds and shrug off others.
// atk: added to their attack while it is in hand   swing: time between blows (lower is quicker)
// need: the level they must have reached   like: the plain weapon it is a better sort of
// tier: how good it is, from 1 to 5   shop: how far its maker's shop must have been built up (1 if not said)
// needs: what has to be brought back from the dungeons to make it, on top of the gold
export const TIERS = [null, { name: 'Plain', mark: 'I', color: '#8a744e' }, { name: 'Iron', mark: 'II', color: '#5c6478' }, { name: 'Steel', mark: 'III', color: '#2f6ab0' }, { name: 'Fire-steel', mark: 'IV', color: '#c8501c' }, { name: 'Citrine', mark: 'V', color: '#a88a00' }];
export const WEAPONS = {
  sword: { name: 'Rusty sword', short: 'Sword', blow: 'slash', tier: 1, cost: 0 },
  club:  { name: 'Oak club', short: 'Club', blow: 'bash', tier: 1, cost: 160 },
  spear: { name: 'Short spear', short: 'Spear', blow: 'stab', tier: 1, cost: 160 },
  ironSword: { name: 'Iron sword', short: 'Iron sword', blow: 'slash', like: 'sword', tier: 2, atk: 1, cost: 480 },
  mace:      { name: 'Iron mace', short: 'Mace', blow: 'bash', like: 'club', tier: 2, atk: 1, cost: 600 },
  boarSpear: { name: 'Boar spear', short: 'Boar spear', blow: 'stab', like: 'spear', tier: 2, atk: 1, cost: 600 },
  dagger:    { name: 'Quick dagger', short: 'Dagger', blow: 'stab', tier: 2, swing: 0.84, need: 2, cost: 800 },
  steelSword: { name: 'Steel sword', short: 'Steel sword', blow: 'slash', like: 'sword', tier: 3, atk: 2, need: 3, cost: 1700 },
  hammer:    { name: 'War hammer', short: 'Hammer', blow: 'bash', like: 'club', tier: 3, atk: 2, need: 3, cost: 1900 },
  pike:      { name: 'Long pike', short: 'Pike', blow: 'stab', like: 'spear', tier: 3, atk: 2, need: 3, cost: 1900 },
  rapier:    { name: 'Steel rapier', short: 'Rapier', blow: 'stab', tier: 3, atk: 1, swing: 0.84, need: 4, cost: 2400 },
  fireSword: { name: 'Fire-steel sword', short: 'Fire sword', blow: 'slash', like: 'sword', tier: 4, atk: 3.5, need: 4, shop: 2, cost: 6800, needs: { 'fire scale': 2 } },
  fireMaul:  { name: 'Fire-steel maul', short: 'Fire maul', blow: 'bash', like: 'club', tier: 4, atk: 3.5, need: 4, shop: 2, cost: 7200, needs: { 'crab claw': 3 } },
  fireLance: { name: 'Fire-steel lance', short: 'Fire lance', blow: 'stab', like: 'spear', tier: 4, atk: 3.5, need: 4, shop: 2, cost: 7200, needs: { 'wasp wing': 4 } },
  sunSword:  { name: 'Citrine sword', short: 'Citrine sword', blow: 'slash', like: 'sword', tier: 5, atk: 5.5, need: 5, shop: 3, cost: 27000, needs: { 'golem brick': 3, 'fire scale': 3 } },
  sunHammer: { name: 'Citrine hammer', short: 'Citrine hammer', blow: 'bash', like: 'club', tier: 5, atk: 5.5, need: 5, shop: 3, cost: 28800, needs: { 'golem brick': 4 } },
  sunLance:  { name: 'Citrine lance', short: 'Citrine lance', blow: 'stab', like: 'spear', tier: 5, atk: 5.5, need: 5, shop: 3, cost: 28800, needs: { 'golem brick': 3, 'lamp glass': 3 } },
};
export const plainOf = (w) => (WEAPONS[w] && WEAPONS[w].like) || w;

// Things to wear. One for each place: head, hands, feet, back, and one charm. They take no room in the
// pack. Buying another for the same place trades the old one in at half price.
//   hp, atk, def: added on   walk: speed on foot   swing: time between blows   web: how long webs hold them
//   luck: added chance of a lucky blow   learn: how fast they come to know creatures   spots: notices cracked walls
//   guard: the share of harm that gets through from some kinds of danger (see HARM_KIND)   mend: extra health back on each ladder, as a share
//   rise: once a run they get up again with this share of their health   plain: nothing but a lesser version of the next one up
//   fallFeel: how hard a bad run hits their morale   keep: share of the gold kept when carried home (usually half)
export const WORN = {
  cap:       { at: 'armourer', place: 'head', tier: 1, plain: true, name: 'Leather cap', does: '+3 health', cost: 70, hp: 3 },
  mask:      { at: 'armourer', place: 'head', tier: 1, name: 'Spore mask', does: 'spores do no harm', cost: 135, sporeProof: true },
  helm:      { at: 'armourer', place: 'head', tier: 2, plain: true, name: 'Iron helm', does: '+8 health', cost: 320, need: 2, hp: 8 },
  steelHelm: { at: 'armourer', place: 'head', tier: 3, plain: true, name: 'Steel helm', does: '+14 health', cost: 750, need: 3, hp: 14 },
  fireHelm:  { at: 'armourer', place: 'head', tier: 4, plain: true, name: 'Fire-steel helm', does: '+18 health, +1 defence', cost: 3000, need: 4, shop: 2, hp: 18, def: 1, needs: { 'beetle shell': 3, 'fire scale': 1 } },
  sunHelm:   { at: 'armourer', place: 'head', tier: 5, name: 'Citrine helm', does: '+28 health, +2 defence', cost: 11250, need: 5, shop: 3, hp: 28, def: 2, needs: { 'golem brick': 3 } },
  gloves:    { at: 'armourer', place: 'hands', tier: 1, plain: true, name: 'Grip gloves', does: 'swings 6% faster', cost: 120, swing: 0.94 },
  gauntlets: { at: 'armourer', place: 'hands', tier: 2, plain: true, name: 'Iron gauntlets', does: '+1 defence', cost: 340, need: 2, def: 1 },
  steelGrips: { at: 'armourer', place: 'hands', tier: 3, plain: true, name: 'Steel gauntlets', does: '+1 defence, quicker swings', cost: 820, need: 3, def: 1, swing: 0.94 },
  fireGrips: { at: 'armourer', place: 'hands', tier: 4, plain: true, name: 'Fire-steel gauntlets', does: '+1 attack, +1 defence, quicker swings', cost: 3250, need: 4, shop: 2, def: 1, atk: 1, swing: 0.92, needs: { 'crab claw': 2, 'spider silk': 2 } },
  sunGrips:  { at: 'armourer', place: 'hands', tier: 5, name: 'Citrine gauntlets', does: '+2 attack, +2 defence, quicker swings', cost: 11700, need: 5, shop: 3, def: 2, atk: 2, swing: 0.92, needs: { 'golem brick': 3 } },
  boots:     { at: 'armourer', place: 'feet', tier: 1, plain: true, name: 'Walking boots', does: 'walks 8% faster', cost: 90, walk: 1.08 },
  studs:     { at: 'armourer', place: 'feet', tier: 1, name: 'Studded boots', does: 'webs hold half as long', cost: 110, web: 0.5 },
  softBoots: { at: 'armourer', place: 'feet', tier: 2, name: 'Soft-soled boots', does: 'falls hurt half, 8% faster', cost: 300, need: 2, walk: 1.08, guard: { fall: 0.5 } },
  steelBoots: { at: 'armourer', place: 'feet', tier: 3, plain: true, name: 'Steel-capped boots', does: '+1 defence, walks 8% faster', cost: 780, need: 3, def: 1, walk: 1.08 },
  fireBoots: { at: 'armourer', place: 'feet', tier: 4, plain: true, name: 'Fire-steel boots', does: '+1 defence, 12% faster, less fire harm', cost: 3000, need: 4, shop: 2, def: 1, walk: 1.12, guard: { fire: 0.75 }, needs: { 'frog skin': 3 } },
  sunBoots:  { at: 'armourer', place: 'feet', tier: 5, name: 'Citrine boots', does: '+2 defence, 15% faster, falls hurt half', cost: 10800, need: 5, shop: 3, def: 2, walk: 1.15, guard: { fall: 0.5 }, needs: { 'golem brick': 2, 'frog skin': 3 } },
  cloak:     { at: 'armourer', place: 'back', tier: 1, plain: true, name: 'Wool cloak', does: '+2 health, cold hurts less', cost: 75, hp: 2, guard: { cold: 0.75 } },
  quilt:     { at: 'armourer', place: 'back', tier: 2, name: 'Quilted cloak', does: 'traps hurt 30% less', cost: 340, need: 2, guard: { trap: 0.7 } },
  waxed:     { at: 'armourer', place: 'back', tier: 3, name: 'Waxed cloak', does: 'stings and spit hurt 40% less', cost: 780, need: 3, guard: { sting: 0.6 }, needs: { 'wasp wing': 2 } },
  fireCloak: { at: 'armourer', place: 'back', tier: 4, name: 'Fire cloak', does: 'fire hurts half as much', cost: 2900, need: 4, shop: 2, guard: { fire: 0.5 }, hp: 6, needs: { 'fire scale': 2 } },
  lampCloak: { at: 'armourer', place: 'back', tier: 4, name: 'Lamplit cloak', does: 'cold and traps hurt 40% less', cost: 3100, need: 4, shop: 2, guard: { cold: 0.6, trap: 0.6 }, needs: { 'lamp glass': 2 } },
  sunCloak:  { at: 'armourer', place: 'back', tier: 5, name: 'Citrine cloak', does: 'traps, fire, cold, stings hurt 40% less', cost: 11700, need: 5, shop: 3, hp: 8, guard: { trap: 0.6, fire: 0.6, cold: 0.6, sting: 0.6 }, needs: { 'golem brick': 2, 'lamp glass': 2, 'fire scale': 2 } },
  coin:      { at: 'trader', place: 'charm', tier: 1, name: 'Lucky coin', does: 'more lucky blows', cost: 165, luck: 0.06 },
  spyglass:  { at: 'trader', place: 'charm', tier: 1, name: 'Spyglass', does: 'can spot cracked walls', cost: 135, spots: true },
  scarf:     { at: 'trader', place: 'charm', tier: 1, name: 'Warm scarf', does: 'bad runs hurt mood less', cost: 105, fallFeel: 0.65 },
  guide:     { at: 'trader', place: 'charm', tier: 1, name: 'Field guide', does: 'learns creatures faster', cost: 150, learn: 2 },
  purse:     { at: 'trader', place: 'charm', tier: 1, name: 'Hidden purse', does: 'keeps 3/4 gold if beaten', cost: 130, keep: 0.75 },
  horseshoe: { at: 'trader', place: 'charm', tier: 3, name: 'Silver horseshoe', does: 'many more lucky blows', cost: 800, need: 3, luck: 0.13 },
  locket:    { at: 'trader', place: 'charm', tier: 3, name: "Healer's locket", does: 'heals 10% more on each ladder', cost: 900, need: 3, mend: 0.1, needs: { 'spore cap': 2 } },
  lockbox:   { at: 'trader', place: 'charm', tier: 4, name: 'Iron lockbox', does: 'keeps all the gold if beaten', cost: 2600, need: 3, shop: 2, keep: 1, needs: { 'crab claw': 2 } },
  compass:   { at: 'trader', place: 'charm', tier: 4, name: 'Brass compass', does: 'spots most cracked walls, 5% faster', cost: 3000, need: 4, shop: 2, spots: true, keen: 0.85, walk: 1.05, needs: { 'lamp glass': 2 } },
  feather:   { at: 'trader', place: 'charm', tier: 5, name: 'Phoenix feather', does: 'if beaten, gets up again once a run', cost: 12600, need: 5, shop: 3, rise: 0.4, needs: { 'fire scale': 4, 'bat wing': 4 } },
  // given as thanks for a quest, never sold (src/game/quests.js)
  bell:      { gift: true, place: 'charm', tier: 3, name: 'Little brass bell', does: 'learns creatures fast, cold hurts less', cost: 300, learn: 2, guard: { cold: 0.7 } },
  honeyCap:  { gift: true, place: 'head', tier: 3, name: "Beekeeper's hat", does: '+14 health, stings hurt half', cost: 320, hp: 14, guard: { sting: 0.5 } },
  pathBoots: { gift: true, place: 'feet', tier: 4, name: "Wayfarer's boots", does: 'walks 20% faster, falls hurt half', cost: 560, walk: 1.2, guard: { fall: 0.5 } },
  patchCloak: { gift: true, place: 'back', tier: 4, name: 'Patchwork cloak', does: '+12 health, traps hurt 40% less', cost: 560, hp: 12, guard: { trap: 0.6 } },
  ring:      { gift: true, place: 'charm', tier: 5, name: 'Ring of the seven hills', does: '+2 attack, +1 defence, more lucky blows', cost: 1200, atk: 2, def: 1, luck: 0.08 },
};
// Armour against bosses. Every dungeon calls for a tier of it (armour in src/levels.js), one higher for each harder setting.
// The answer is from 0 to 1: how much of that is worn on head, hands, feet and back. A charm is not armour.
export const armourFor = (level, hard = 0) => Math.min(TIERS.length - 1, (level.armour || 1) + hard);
export const armourOf = (worn, want) => ['head', 'hands', 'feet', 'back'].reduce((a, p) => a + Math.min(1, ((WORN[(worn || {})[p]] || {}).tier || 0) / want), 0) / 4;
export const PLACES = { head: 'Head', hands: 'Hands', feet: 'Feet', back: 'Back', charm: 'Charm' };
// What sort of danger each kind of harm comes from, for cloaks and boots that keep some of it out.
export const HARM_KIND = { spikes: 'trap', blade: 'trap', rock: 'trap', dart: 'trap', flame: 'fire', embers: 'fire', ember: 'fire', fire: 'fire', fall: 'fall', chill: 'cold', sting: 'sting', tongue: 'sting' };
export const HARM_NAMES = { trap: 'traps', fire: 'fire', cold: 'cold', sting: 'stings and spit', fall: 'falls' };
// Tonics: one at a time, drunk on the way into the next dungeon, and gone when that run is over.
export const TONICS = {
  stone: { name: 'Stone tonic', does: '+1 defence, next run', cost: 25, def: 1 },
  fire:  { name: 'Fire tonic', does: '+1 attack, next run', cost: 25, atk: 1 },
  bear:  { name: 'Bear tonic', does: '+8 health, next run', cost: 25, hp: 8 },
  swift: { name: 'Swift tonic', does: '12% faster, next run', cost: 15, walk: 1.12 },
  cool:  { name: 'Cooling tonic', does: 'fire hurts half, next run', cost: 30, guard: { fire: 0.5 } },
  rock:  { name: 'Strong stone tonic', does: '+2 defence, next run', cost: 70, shop: 2, def: 2 },
  blaze: { name: 'Strong fire tonic', does: '+2 attack, next run', cost: 70, shop: 2, atk: 2 },
  giant: { name: 'Strong bear tonic', does: '+20 health, next run', cost: 70, shop: 2, hp: 20 },
  hero:  { name: "Hero's tonic", does: '+2 attack, +2 defence, +12 health', cost: 180, shop: 3, atk: 2, def: 2, hp: 12 },
};
// ── levels ──  Every weapon, and everything worn that is bought, has five levels. Buying one gives level 1, a small part of
// what it can do; each further level costs well over twice the last. Level 4 is the thing at full strength, as it was before
// there were levels (so whatever has no level written down counts as 4), and level 5 goes a quarter beyond.
// An adventurer's levels are kept by the thing's name: hero.lv = { ironSword: 2, cap: 1 }.
export const ITEM_LEVELS = 5, LEVEL_PART = [0, 0.5, 0.7, 0.85, 1, 1.25], LEVEL_COST = [0, 0.2, 0.5, 1.5, 5, 16];
export const lvOf = (who, id) => Math.max(1, Math.min(ITEM_LEVELS, Math.round(((who && who.lv) || {})[id] ?? 4)));
const tidyCost = (n) => (n < 200 ? Math.max(5, Math.round(n / 5) * 5) : n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 50) * 50);
export const levelCost = (base, level) => tidyCost(base * LEVEL_COST[level]);      // what that level costs, for a thing whose full price is base
const part = (v, f, places = 1) => { const k = Math.pow(10, places); return Math.round(v * f * k) / k; };
const toward = (v, f, places = 3) => { const k = Math.pow(10, places); return Math.round((1 + (v - 1) * f) * k) / k; };      // a multiplier, moved from 1 towards v
// A weapon as it is at one level: its attack and how quick it is. A plain one (a club, a spear) has neither, only its kind of blow, and so no levels.
export const levelled = (id) => !!WEAPONS[id] && !!(WEAPONS[id].atk || WEAPONS[id].swing);
export function armAt(id, level) {
  const W = WEAPONS[id]; if (!W) return null; const f = LEVEL_PART[level];
  return { ...W, level, ...(W.atk ? { atk: Math.max(0.2, part(W.atk, f)) } : {}), ...(W.swing ? { swing: toward(W.swing, f) } : {}) };
}
export const armOf = (who, id) => armAt(id, lvOf(who, id));
// Something worn as it is at one level. What it either does or does not do (spotting cracked walls, keeping spores out) it does at every level.
export function wornAt(id, level) {
  const it = WORN[id]; if (!it) return null; if (it.gift) return { ...it, level: 4 };
  const f = LEVEL_PART[level], o = { ...it, level };
  if (it.hp) o.hp = Math.max(1, Math.round(it.hp * f));
  for (const k of ['atk', 'def']) if (it[k]) o[k] = Math.max(0.2, part(it[k], f));
  for (const k of ['luck', 'mend', 'rise']) if (it[k]) o[k] = part(it[k], f, 3);
  if (it.keen) o.keen = part(0.5 + (it.keen - 0.5) * f, 1, 3);          // from an even chance up to what it gives
  if (it.keep) o.keep = Math.min(1, part(0.5 + (it.keep - 0.5) * f, 1, 3));      // from the usual half
  for (const k of ['walk', 'swing', 'web', 'learn', 'fallFeel']) if (it[k]) o[k] = toward(it[k], f);
  if (it.guard) o.guard = Object.fromEntries(Object.entries(it.guard).map(([k, v]) => [k, toward(v, f)]));
  return o;
}
export const wornOf = (who, id) => wornAt(id, lvOf(who, id));
// What a levelled thing does, in words, from its numbers.
const pct = (v) => `${Math.round(Math.abs(v) * 100)}%`, num = (v) => String(Math.round(v * 10) / 10);
export function doesWorn(o) {
  if (!o) return ''; const out = [];
  if (o.hp) out.push(`+${o.hp} health`); if (o.atk) out.push(`+${num(o.atk)} attack`); if (o.def) out.push(`+${num(o.def)} defence`);
  if (o.swing) out.push(`swings ${pct(1 - o.swing)} faster`); if (o.walk) out.push(`walks ${pct(o.walk - 1)} faster`);
  if (o.web) out.push(`webs hold ${pct(1 - o.web)} less long`); if (o.sporeProof) out.push('spores do no harm');
  for (const [k, v] of Object.entries(o.guard || {})) out.push(`${HARM_NAMES[k] || k} hurt ${pct(1 - v)} less`);
  if (o.luck) out.push(`${pct(o.luck)} more lucky blows`); if (o.spots) out.push(o.keen ? `spots cracked walls ${pct(o.keen)} of the time` : 'can spot cracked walls');
  if (o.fallFeel) out.push(`bad runs hurt mood ${pct(1 - o.fallFeel)} less`); if (o.learn) out.push(`learns creatures ${pct(o.learn - 1)} faster`);
  if (o.keep) out.push(`keeps ${pct(o.keep)} of the gold if beaten`); if (o.mend) out.push(`heals ${pct(o.mend)} more on each ladder`); if (o.rise) out.push(`if beaten, gets up once with ${pct(o.rise)} health`);
  return out.join(', ');
}
export function doesArm(o) { return o ? `${o.blow}` + (o.atk ? `, +${num(o.atk)} attack` : '') + (o.swing ? `, swings ${pct(1 - o.swing)} faster` : '') : ''; }

// Everything worn, and any tonic waiting to be drunk, added up.
// The innkeeper's one piece of kit, there from the first day: about one point of power. One for each adventurer.
export const BELT = { name: 'Stout belt', cost: 100, atk: 1, hp: 6 };
export function gearOf(hero) {
  const g = { hp: 0, atk: 0, def: 0, walk: 1, swing: 1, web: 1, luck: 0, learn: 1, fallFeel: 1, keep: 0.5, spots: false, sporeProof: false, mend: 0, rise: 0, keen: 0, guard: {} };
  for (const it of [...Object.values(hero.worn || {}).map((id) => wornOf(hero, id)), TONICS[hero.tonic]]) {
    if (!it) continue;
    for (const k of ['hp', 'atk', 'def', 'luck']) g[k] += it[k] || 0;
    for (const k of ['walk', 'swing', 'web', 'learn', 'fallFeel']) g[k] *= it[k] || 1;
    for (const k of ['mend', 'rise', 'keen']) g[k] = Math.max(g[k], it[k] || 0);
    for (const [k, v] of Object.entries(it.guard || {})) g.guard[k] = (g.guard[k] ?? 1) * v;
    g.keep = Math.max(g.keep, it.keep || 0); g.spots ||= !!it.spots; g.sporeProof ||= !!it.sporeProof;
  }
  if (hero.belt) { g.atk += BELT.atk; g.hp += BELT.hp; }
  return g;
}
// Their kit with what they wear added in, ready for heroStats.
export function kitOf(hero) { const g = gearOf(hero); return g.hp || g.atk || g.def ? { ...(hero.kit || {}), more: { hp: g.hp, atk: g.atk, def: g.def } } : hero.kit || {}; }
export const BLOW_NAMES = { slash: 'blades', bash: 'clubs', stab: 'spears' };

// The god hand: the player's own hand may strike a creature in the dungeon, so many times a run. Every run has 3 strikes free;
// each level bought from the trader adds one more.
// Each level bought allows one more strike (two at level 1). hit: how hard, against the adventurer's own blow.
export const GOD_HAND = { costs: [0, 2500, 6000, 15000, 40000, 100000], most: 5, hit: 2, free: 3, perLevel: 0.1, power: (level) => 1 + GOD_HAND.perLevel * Math.max(0, (level || 1) - 1), strikes: (level) => GOD_HAND.free + (level || 0) };

// Packs. Everything carried takes a slot: each weapon, each draught, and whatever is found on
// the way. What does not fit is left where it lay, coins included.
// A pack grows a slot at a time, each dearer than the last: PACKS[n] holds 3 + n slots. The innkeeper sells the first two
// slots; the rest come from the trader, the last eight once the trader has been improved.
export const PACK_NAMES = [[3, 'Belt pouch'], [5, 'Satchel'], [8, 'Backpack'], [12, "Explorer's pack"], [16, 'Carrying frame'], [20, 'Travelling trunk']];
export const PACKS = Array.from({ length: 18 }, (_, n) => {
  const slots = 3 + n, name = PACK_NAMES.find(([most]) => slots <= most)[1], cost = n ? (n < 6 ? Math.round(15 * Math.pow(1.6, n) / 5) * 5 : Math.round(15 * Math.pow(1.6, n) / 50) * 50) : 0;
  return { name, slots, cost, ...(slots > 16 ? { shop: 3 } : slots > 12 ? { shop: 2 } : {}), ...(slots === 13 ? { needs: { 'spider silk': 3 } } : slots === 17 ? { needs: { 'frog skin': 5 } } : {}) };
});
export const OLD_PACKS = [0, 2, 5, 9, 13, 17];      // where the six packs of before 0.0.32 now stand in PACKS
export const STACK = { gold: 40, gems: 5, material: 5 };        // how much of each fits in one slot
// In the Painted Hills gold comes in bars, so more fits in a slot: each dungeon there has its own goldStack (src/levels.js).
export const POTION = { name: 'Healing draught', cost: 18, heals: 14 };
// The better the herbatorium, the stronger every draught brewed there: what one heals and costs, by how far it has been built up.
// A healing draught gives back a share of full health: a tenth at first, and a tenth more for each level an adventurer
// buys (DRAUGHT.steps: what each further level costs them, once). A stronger draught costs more to buy each time. The
// herbatorium sells them cheaper, and the further it is built up the higher the level it can teach.
export const DRAUGHT = { share: 0.1, most: 5, steps: [0, 0, 30, 150, 2000, 12000], price: [0, 0.6, 0.9, 1.2, 1.8, 2.4], herbs: 12 / 18, reach: [2, 3, 4, 5] };
// What a draught carried adds to somebody's power: the full 0.6 for one that heals two fifths or more, less for a weaker one.
export const draughtWorth = (who) => (who && who.draught ? 0.6 * Math.min(1, DRAUGHT.share * Math.max(1, Math.min(DRAUGHT.most, who.draught)) / 0.4) : 0.6);
export const draughtLv = (who) => Math.max(1, Math.min(DRAUGHT.most, Math.round((who && who.draught) || 1)));
export const draughtOf = (built, who) => { const L = draughtLv(who); return { level: L, share: DRAUGHT.share * L, cost: Math.round(POTION.cost * DRAUGHT.price[L] * ((built || {}).herbs ? DRAUGHT.herbs : 1)) }; };

// Work done on an adventurer's own gear, a step at a time. Their level limits how many steps.
export const KIT = {
  atk: { name: 'Sharpening', gives: '+1 attack', costs: [45, 95, 180, 320, 500, 770, 1150] },
  hp:  { name: 'Padded jerkin', gives: '+6 health', costs: [45, 95, 180, 320, 500, 770, 1150] },
  def: { name: 'Buckler', gives: '+1 defence', costs: [70, 140, 260, 450, 720, 1100, 1600] },
};
export const kitCap = (level) => level + 1;
export const roman = (n) => (n >= 10 ? 'X' + roman(n - 10) : n === 9 ? 'IX' : n >= 5 ? 'V' + roman(n - 5) : n === 4 ? 'IV' : 'I'.repeat(n));

// Skills: what an adventurer is good at. Each has two. The first four can turn up from the
// start; the rest come to a town once its score has reached the number given (see state.js).
export const SKILLS = {
  Kind:      { label: 'Gentle soul', does: 'frees trapped moths' },
  Curious:   { label: 'Sharp eyes', does: 'learns creatures twice as fast, spots cracked walls' },
  Hasty:     { label: 'Fast feet', does: 'walks faster' },
  Sturdy:    { label: 'Tough as oak', does: '+4 health' },
  Strong:    { label: 'Strong arm', does: '+1 attack', score: 2 },
  Lucky:     { label: 'Born lucky', does: 'twice the lucky blows', score: 3 },
  Nimble:    { label: 'Light on the toes', does: 'slips one blow in six', score: 4 },
  Packhorse: { label: 'Carries plenty', does: '+2 pack slots', score: 5 },
  Medic:     { label: 'Knows wounds', does: 'twice the mending between floors, for the whole party', score: 6 },
  Scholar:   { label: 'Well read', does: 'already knows the common creatures', score: 7 },
  Veteran:   { label: 'Old hand', does: '+1 defence', score: 8 },
};

// What each creature is called when talking about what an adventurer knows.
export const CREATURE = {
  slime: 'slimes', bat: 'bats', spider: 'spiders', beetle: 'beetles', sporeling: 'sporelings',
  boss: 'Old Shardback', bossBeetle: 'Old Ironshell', bossBat: 'the Dusk Mother', bossSpider: 'the Broodweaver', bossSpore: 'the Bloom',
  wasp: 'wasps', frog: 'frogs', crab: 'crabs', mimic: 'mimics', salamander: 'salamanders', wisp: 'wisps', golem: 'golems',
  bossWasp: 'the Rose Queen', bossFrog: 'Old Gulper', bossCrab: 'the Cistern King', bossSalamander: 'the Kilnmother', bossWisp: 'the Pale Lamp', bossGolem: 'the Keep Warden', bossTile: 'the Tile Wyrm', bossGargoyle: 'the Obsidian Gargoyle',
  bossMinotaur: 'the Brazen Minotaur', bossGarnet: 'the Garnet King',
  wolf: 'wolves', owl: 'owls', toadstool: 'toadstools', mossback: 'mossbacks', bossStag: 'the Stag of the Old Wood',
  scorpion: 'scorpions', vulture: 'vultures', cobra: 'cobras', clayman: 'clay guardians', bossScorpion: 'the Scorpion Queen',
  puffling: 'cloud sprites', skyray: 'sky rays', spark: 'sparks', hailman: 'hail giants', swift: 'storm swifts', bossRoc: 'the Thunder Roc',
  moonmite: 'moon mites', starjelly: 'star jellies', voideye: 'void eyes', starmoth: 'star moths', drone: 'drones', bossWarden: 'the Warden of the Ship',
};

// How an adventurer goes about the work, apart from how they talk. Each has an upside and a cost,
// and most of them change how long a dungeon takes.
//   walk: speed on foot   work: time spent at chests, plants, springs (lower is quicker)
//   swing: time between blows   harm: share of each blow they take   think: seconds of hesitation before each fight
//   learn: how fast they come to know creatures   finds: share of the gold in a chest they turn up   muse: stops to daydream
export const STYLES = {
  brisk:    { label: 'Brisk', hint: 'Quick on their feet and quick about the work.', walk: 1.16, work: 0.75 },
  plodding: { label: 'Plodding', hint: 'Slow on their feet, and very hard to knock down.', walk: 0.84, harm: 0.88 },
  fussy:    { label: 'Fussy', hint: 'Checks everything twice. Slow at every chest, but misses nothing in it.', work: 1.6, finds: 1.25 },
  thinker:  { label: 'Overthinker', hint: 'Stops to think before every fight. Learns creatures twice as fast.', think: 1.3, learn: 2 },
  reckless: { label: 'Reckless', hint: 'Swings fast and guards badly.', swing: 0.84, harm: 1.14 },
  dreamy:   { label: 'Dreamy', hint: 'Drifts off and stops to look at things. A fall never troubles them for long.', muse: true, fallFeel: 0.75 },
  steady:   { label: 'Steady', hint: 'No hurry and no fuss. Does the job as it comes.' },
};

// The cast: every look an adventurer can have (assets/sprites/hero.png, hero2.png and so on).
// names: which list their name comes from. kin: what they are, if not human.
export const CAST = [
  null,
  { names: 'any' },                    // 1  the one you start with
  { names: 'her' },                    // 2  a cloud of ginger frizz
  { names: 'him' },                    // 3  the pompadour
  { names: 'orc', kin: 'orc' },        // 4
  { names: 'her' },                    // 5  ponytail
  { names: 'him' },                    // 6  bald, with the moustache
  { names: 'goblin', kin: 'goblin' },  // 7
  { names: 'bones', kin: 'skeleton' }, // 8
  { names: 'any' },                    // 9  hooded
  { names: 'him' },                    // 10 the old wizard
  { names: 'her' },                    // 11 the elf
  { names: 'dead', kin: 'undead' },    // 12
  { names: 'any' },                    // 13 pink mohawk
  { names: 'her' },                    // 14 the bob
  { names: 'him' },                    // 15 red beard
];
export const NAMES = {
  her: ['Odile', 'Marigold', 'Hester', 'Sable', 'Vesper', 'Isolde', 'Brenna', 'Tansy'],
  him: ['Bram', 'Tobin', 'Ansel', 'Rook', 'Garrick', 'Osric', 'Dunstan', 'Alban'],
  any: ['Quill', 'Pim', 'Fenn', 'Ash', 'Robin', 'Sparrow'],
  orc: ['Grubnak', 'Uzza', 'Morg', 'Thokk'], goblin: ['Snik', 'Pibble', 'Zizz', 'Nub'],
  bones: ['Clatter', 'Sir Ribs', 'Rattlebone', 'Knuckles'], dead: ['Mort', 'Grave Ethel', 'Old Tom', 'Moulder'],
};
// What comes with being something other than human. trait: a strength they always have.
export const KIN = {
  orc:      { label: 'orc', perk: 'Orc: tough as oak', trait: 'Sturdy' },
  goblin:   { label: 'goblin', perk: 'Goblin: fast feet', trait: 'Hasty' },
  skeleton: { label: 'skeleton', perk: 'No lungs: spores do nothing', sporeProof: true },
  undead:   { label: 'restless dead', perk: 'Already dead: hard to dishearten', fallFeel: 0.6 },
};

// Drunk: for a few minutes after a drink, swings sometimes go wide and they are slower on their feet.
export const DRUNK = { seconds: 300, miss: 0.17, slow: 0.9 };

// How many of a creature must be beaten before an adventurer knows what hurts it.
export const KNOW_AT = { normal: 3, boss: 1 };

// Slots taken by a load: { weapons: [...], potions, gold, gems, materials: { name: count } }
export function slotsUsed(c) {
  let n = (c.weapons ? c.weapons.length : 0) + (c.potions || 0) + Math.ceil((c.gold || 0) / (c.goldStack || STACK.gold)) + Math.ceil((c.gems || 0) / STACK.gems);
  for (const v of Object.values(c.materials || {})) n += Math.ceil(v / STACK.material);
  return n;
}
