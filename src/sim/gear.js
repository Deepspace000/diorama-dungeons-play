// What an adventurer can carry, wear and learn. Shared by the runs, the town and the shop.

// Weapons. Each deals one kind of blow; creatures are weak to some kinds and shrug off others.
// atk: added to their attack while it is in hand   swing: time between blows (lower is quicker)
// need: the level they must have reached   like: the plain weapon it is a better sort of
export const WEAPONS = {
  sword: { name: 'Rusty sword', short: 'Sword', blow: 'slash', cost: 0 },
  club:  { name: 'Oak club', short: 'Club', blow: 'bash', cost: 55 },
  spear: { name: 'Short spear', short: 'Spear', blow: 'stab', cost: 55 },
  ironSword: { name: 'Iron sword', short: 'Iron sword', blow: 'slash', like: 'sword', atk: 1, cost: 120 },
  mace:      { name: 'Iron mace', short: 'Mace', blow: 'bash', like: 'club', atk: 1, cost: 150 },
  boarSpear: { name: 'Boar spear', short: 'Boar spear', blow: 'stab', like: 'spear', atk: 1, cost: 150 },
  dagger:    { name: 'Quick dagger', short: 'Dagger', blow: 'stab', swing: 0.84, need: 2, cost: 200 },
  steelSword: { name: 'Steel sword', short: 'Steel sword', blow: 'slash', like: 'sword', atk: 2, need: 3, cost: 340 },
  hammer:    { name: 'War hammer', short: 'Hammer', blow: 'bash', like: 'club', atk: 2, need: 3, cost: 380 },
  pike:      { name: 'Long pike', short: 'Pike', blow: 'stab', like: 'spear', atk: 2, need: 3, cost: 380 },
};
export const plainOf = (w) => (WEAPONS[w] && WEAPONS[w].like) || w;

// Things to wear. One for each place: head, hands, feet, and one charm. They take no room in the
// pack. Buying another for the same place trades the old one in at half price.
//   hp, atk, def: added on   walk: speed on foot   swing: time between blows   web: how long webs hold them
//   luck: added chance of a lucky blow   learn: how fast they come to know creatures   spots: notices cracked walls
//   fallFeel: how hard a bad run hits their morale   keep: share of the gold kept when carried home (usually half)
export const WORN = {
  cap:       { at: 'armourer', place: 'head', name: 'Leather cap', does: '+3 health', cost: 45, hp: 3 },
  mask:      { at: 'armourer', place: 'head', name: 'Spore mask', does: 'spores do no harm', cost: 90, sporeProof: true },
  helm:      { at: 'armourer', place: 'head', name: 'Iron helm', does: '+8 health', cost: 160, need: 2, hp: 8 },
  gloves:    { at: 'armourer', place: 'hands', name: 'Grip gloves', does: 'swings 6% faster', cost: 80, swing: 0.94 },
  gauntlets: { at: 'armourer', place: 'hands', name: 'Iron gauntlets', does: '+1 defence', cost: 170, need: 2, def: 1 },
  boots:     { at: 'armourer', place: 'feet', name: 'Walking boots', does: 'walks 8% faster', cost: 60, walk: 1.08 },
  studs:     { at: 'armourer', place: 'feet', name: 'Studded boots', does: 'webs hold half as long', cost: 75, web: 0.5 },
  coin:      { at: 'trader', place: 'charm', name: 'Lucky coin', does: 'more lucky blows', cost: 110, luck: 0.06 },
  spyglass:  { at: 'trader', place: 'charm', name: 'Spyglass', does: 'can spot cracked walls', cost: 90, spots: true },
  scarf:     { at: 'trader', place: 'charm', name: 'Warm scarf', does: 'bad runs hurt mood less', cost: 70, fallFeel: 0.65 },
  guide:     { at: 'trader', place: 'charm', name: 'Field guide', does: 'learns creatures faster', cost: 100, learn: 2 },
  purse:     { at: 'trader', place: 'charm', name: 'Hidden purse', does: 'keeps 3/4 gold if beaten', cost: 85, keep: 0.75 },
};
export const PLACES = { head: 'Head', hands: 'Hands', feet: 'Feet', charm: 'Charm' };
// Tonics: one at a time, drunk on the way into the next dungeon, and gone when that run is over.
export const TONICS = {
  stone: { name: 'Stone tonic', does: '+1 defence, next run', cost: 25, def: 1 },
  fire:  { name: 'Fire tonic', does: '+1 attack, next run', cost: 25, atk: 1 },
  bear:  { name: 'Bear tonic', does: '+8 health, next run', cost: 25, hp: 8 },
  swift: { name: 'Swift tonic', does: '12% faster, next run', cost: 15, walk: 1.12 },
};
// Everything worn, and any tonic waiting to be drunk, added up.
export function gearOf(hero) {
  const g = { hp: 0, atk: 0, def: 0, walk: 1, swing: 1, web: 1, luck: 0, learn: 1, fallFeel: 1, keep: 0.5, spots: false, sporeProof: false };
  for (const it of [...Object.values(hero.worn || {}).map((id) => WORN[id]), TONICS[hero.tonic]]) {
    if (!it) continue;
    for (const k of ['hp', 'atk', 'def', 'luck']) g[k] += it[k] || 0;
    for (const k of ['walk', 'swing', 'web', 'learn', 'fallFeel']) g[k] *= it[k] || 1;
    g.keep = Math.max(g.keep, it.keep || 0); g.spots ||= !!it.spots; g.sporeProof ||= !!it.sporeProof;
  }
  return g;
}
// Their kit with what they wear added in, ready for heroStats.
export function kitOf(hero) { const g = gearOf(hero); return g.hp || g.atk || g.def ? { ...(hero.kit || {}), more: { hp: g.hp, atk: g.atk, def: g.def } } : hero.kit || {}; }
export const BLOW_NAMES = { slash: 'blades', bash: 'clubs', stab: 'spears' };

// Packs. Everything carried takes a slot: each weapon, each draught, and whatever is found on
// the way. What does not fit is left where it lay, coins included.
export const PACKS = [
  { name: 'Belt pouch', slots: 3, cost: 0 },
  { name: 'Satchel', slots: 5, cost: 40 },
  { name: 'Backpack', slots: 8, cost: 110 },
  { name: "Explorer's pack", slots: 12, cost: 280 },
];
export const STACK = { gold: 40, gems: 5, material: 5 };        // how much of each fits in one slot
// In the Painted Hills gold comes in bars, so more fits in a slot: each dungeon there has its own goldStack (src/levels.js).
export const POTION = { name: 'Healing draught', cost: 18, heals: 14 };

// Work done on an adventurer's own gear, a step at a time. Their level limits how many steps.
export const KIT = {
  atk: { name: 'Sharpening', gives: '+1 attack', costs: [30, 55, 90, 140, 200, 280, 380] },
  hp:  { name: 'Padded jerkin', gives: '+6 health', costs: [30, 55, 90, 140, 200, 280, 380] },
  def: { name: 'Buckler', gives: '+1 defence', costs: [45, 80, 130, 200, 290, 400, 540] },
};
export const kitCap = (level) => level + 1;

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
  bossWasp: 'the Rose Queen', bossFrog: 'Old Gulper', bossCrab: 'the Cistern King', bossSalamander: 'the Kilnmother', bossWisp: 'the Pale Lamp', bossGolem: 'the Keep Warden',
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
