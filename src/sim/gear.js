// What an adventurer can carry, wear and learn. Shared by the runs, the town and the shop.

// Weapons. Each deals one kind of blow; creatures are weak to some kinds and shrug off others.
export const WEAPONS = {
  sword: { name: 'Rusty sword', short: 'Sword', blow: 'slash', cost: 0 },
  club:  { name: 'Oak club', short: 'Club', blow: 'bash', cost: 55 },
  spear: { name: 'Short spear', short: 'Spear', blow: 'stab', cost: 55 },
};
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
export const POTION = { name: 'Healing draught', cost: 18, heals: 14 };

// Work done on an adventurer's own gear, a step at a time. Their level limits how many steps.
export const KIT = {
  atk: { name: 'Sharpening', gives: '+1 attack', costs: [30, 55, 90, 140, 200, 280, 380] },
  hp:  { name: 'Padded jerkin', gives: '+6 health', costs: [30, 55, 90, 140, 200, 280, 380] },
  def: { name: 'Buckler', gives: '+1 defence', costs: [45, 80, 130, 200, 290, 400, 540] },
};
export const kitCap = (level) => level + 1;

// What each creature is called when talking about what an adventurer knows.
export const CREATURE = {
  slime: 'slimes', bat: 'bats', spider: 'spiders', beetle: 'beetles', sporeling: 'sporelings',
  boss: 'Old Shardback', bossBeetle: 'Old Ironshell', bossBat: 'the Dusk Mother', bossSpider: 'the Broodweaver', bossSpore: 'the Bloom',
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
  let n = (c.weapons ? c.weapons.length : 0) + (c.potions || 0) + Math.ceil((c.gold || 0) / STACK.gold) + Math.ceil((c.gems || 0) / STACK.gems);
  for (const v of Object.values(c.materials || {})) n += Math.ceil(v / STACK.material);
  return n;
}
