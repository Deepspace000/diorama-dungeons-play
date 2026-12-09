// Battle pets, sold at the Pet shop. Each adventurer can have up to PET_LIMIT companions: these, plus a village goat that has
// taken to them (src/game/goats.js). Like goats they are not members of the party, so a dungeon is no harder for them, and
// they never die: one that is hurt too badly goes home and recovers.
// Everything about how a pet fights is here. The fight itself is in tickGoats() in src/sim/run.js (pets ride the goat code).
export const PET_LIMIT = 3;
export const SHOP_COST = 45000;          // the Pet shop itself (BUILDINGS.pets takes it from here)
// hp, might and wait: as for goats (BUTT in goats.js): a share of the adventurer's health and of their attack, and seconds between blows.
// reach: how far away it will go for a creature (3.2 for a goat). cover: how often it gets in the way of a blow meant for its adventurer.
// price: gold. need: the adventurer's level it takes to have one. keep: gold of food each time it goes down a dungeon.
// how: 'bite' plain / 'poison' / 'web' / 'first' / 'fire' / 'heal'. says: what it does, for the player to read.
export const PETS = {
  cat:     { name: 'Cat', price: 3000, need: 1, keep: 10, hp: 0.15, might: 0.1, wait: 1.2, reach: 3.2, cover: 0.04, how: 'bite', says: 'Quick scratches. Light on its feet.', names: ['Mittens', 'Soot', 'Pepper', 'Dumpling', 'Marmalade', 'Biscuit'] },
  dog:     { name: 'Dog', price: 4500, need: 1, keep: 14, hp: 0.2, might: 0.14, wait: 1.6, reach: 3.2, cover: 0.14, how: 'bite', says: 'Bites, and often gets in the way of blows meant for its adventurer.', names: ['Rufus', 'Bramble', 'Biff', 'Scout', 'Nutmeg', 'Pickle'] },
  goat:    { name: 'Goat', price: 3500, need: 1, keep: 12, hp: 0.45, might: 0.3, wait: 2.4, reach: 3.2, cover: 0.08, how: 'bite', says: 'Butts hard against stone and armour.', names: ['Gruff', 'Nanny', 'Clover', 'Bumble', 'Hobnail', 'Thistle'] },
  fox:     { name: 'Fox', price: 7000, need: 2, keep: 22, hp: 0.18, might: 0.11, wait: 1.3, reach: 3.6, cover: 0.05, how: 'bite', says: 'Fast and sharp. Not much health.', names: ['Rusty', 'Ember', 'Sorrel', 'Tansy', 'Flick', 'Copper'] },
  snake:   { name: 'Snake', price: 9000, need: 3, keep: 28, hp: 0.15, might: 0.1, wait: 1.6, reach: 3.2, cover: 0.03, how: 'poison', says: 'Its bite poisons: the creature keeps taking damage for 4 seconds.', names: ['Slither', 'Noodle', 'Hiss', 'Basil', 'Coil', 'Ribbon'] },
  owl:     { name: 'Owl', price: 12000, need: 4, keep: 36, hp: 0.15, might: 0.13, wait: 1.5, reach: 4.6, cover: 0.03, how: 'first', says: 'Strikes from further away, and the first blow on each creature does double.', names: ['Hoot', 'Wick', 'Dusk', 'Thimble', 'Quill', 'Mossy'] },
  spider:  { name: 'Spider', price: 15000, need: 4, keep: 45, hp: 0.18, might: 0.11, wait: 1.6, reach: 3.2, cover: 0.05, how: 'web', says: 'Webs the creature it bites: its next attack comes 1 second later (at most once every 3 seconds for each creature).', names: ['Webster', 'Lacey', 'Tick', 'Spindle', 'Fang', 'Wisp'] },
  badger:  { name: 'Badger', price: 20000, need: 5, keep: 60, hp: 0.35, might: 0.18, wait: 1.8, reach: 3.2, cover: 0.1, how: 'bite', says: 'Tough, with a hard bite.', names: ['Burrow', 'Stripe', 'Grumble', 'Digger', 'Brock', 'Moss'] },
  wolf:    { name: 'Wolf', price: 30000, need: 6, keep: 90, hp: 0.24, might: 0.16, wait: 1.4, reach: 3.6, cover: 0.08, how: 'bite', says: 'Fast, strong bites.', names: ['Fenris', 'Ghost', 'Ash', 'Greyfang', 'Howl', 'Tundra'] },
  boar:    { name: 'Boar', price: 38000, need: 7, keep: 115, hp: 0.24, might: 0.2, wait: 1.9, reach: 3.2, cover: 0.1, how: 'bite', says: 'Charges in with its tusks and knocks creatures back.', names: ['Tusker', 'Bristle', 'Hogarth', 'Truffle', 'Gorse', 'Rumble'] },
  beetle:  { name: 'Giant beetle', price: 48000, need: 8, keep: 145, hp: 0.35, might: 0.14, wait: 1.6, reach: 3.2, cover: 0.2, how: 'bite', says: 'A hard shell: lots of health, and it takes many blows meant for its adventurer.', names: ['Clank', 'Plate', 'Scarab', 'Button', 'Bronze', 'Shelly'] },
  bear:    { name: 'Bear', price: 80000, need: 9, keep: 240, hp: 0.24, might: 0.24, wait: 2.2, reach: 3.2, cover: 0.12, how: 'bite', says: 'Slow, heavy blows and plenty of health.', names: ['Bruno', 'Honey', 'Grizzle', 'Barnaby', 'Mountain', 'Teddy'] },
  unicorn: { name: 'Unicorn', price: 160000, need: 10, keep: 480, hp: 0.16, might: 0.1, wait: 2.0, reach: 3.2, cover: 0.05, how: 'heal', says: 'Heals its adventurer by 5% of their health every 6 seconds when they are hurt.', names: ['Starlight', 'Lumen', 'Opal', 'Pearl', 'Moonbeam', 'Aurelia'] },
  drake:   { name: 'Drake', price: 260000, need: 11, keep: 780, hp: 0.18, might: 0.19, wait: 2.0, reach: 5, cover: 0.06, how: 'fire', says: 'Breathes fire from a distance. The flames also burn creatures standing close to the target.', names: ['Cinder', 'Smaug Jr', 'Ember', 'Scorch', 'Blaze', 'Pyre'] },
  griffin: { name: 'Griffin', price: 400000, need: 12, keep: 1200, hp: 0.19, might: 0.2, wait: 1.8, reach: 5, cover: 0.08, how: 'first', says: 'Swoops on creatures from far off, and the first blow on each one does double.', names: ['Gale', 'Talon', 'Zephyr', 'Aquila', 'Skye', 'Regal'] },
};
// How a pet is drawn: size (1 = as drawn), room (how far apart in the line behind the leader), fly (hovers a little higher).
const LOOK = { cat: [0.55, 0.9], dog: [0.65, 1.0], goat: [0.7, 1.1], fox: [0.65, 1.0], snake: [0.65, 1.0], owl: [0.65, 1.0, 1], spider: [0.7, 1.4], badger: [0.7, 1.4], wolf: [0.75, 1.6], boar: [0.75, 1.6], beetle: [0.7, 1.3], bear: [0.85, 2.3], unicorn: [0.75, 2.2], drake: [0.85, 2.7], griffin: [0.8, 2.3, 1] };
for (const [k, [size, room, fly]] of Object.entries(LOOK)) Object.assign(PETS[k], { size, room, fly: !!fly });
export const PET_KINDS = Object.keys(PETS);
export const PET_TAGS = { goat: 'Butts', dog: 'Guards', cat: 'Quick', fox: 'Quick', snake: 'Poison', owl: 'Strikes first', spider: 'Webs', boar: 'Charges', beetle: 'Shell', unicorn: 'Heals', drake: 'Fire', griffin: 'Strikes first' };       // one or two words on the shop shelf
export const petSprite = (kind) => 'pet_' + kind;
// Experience: a pet earns 1 for every run it comes home from, 2 for a win. Every 4 is a level, to level 5. Each level adds 7% to its health and strength.
export const PET_XP = { run: 1, win: 2, perLevel: 4, top: 5, grow: 0.07 };
export const petLevel = (xp) => Math.min(PET_XP.top, 1 + Math.floor((xp || 0) / PET_XP.perLevel));
export const petGrow = (xp) => 1 + PET_XP.grow * (petLevel(xp) - 1);
// A pet that has been hurt recovers at home: this much of its health a minute, and it will go out again from this much.
export const PET_REST = { perMin: 0.1, home: 0.1, least: 0.6 };
export const petWell = (p) => (p.health ?? 1) >= PET_REST.least;
export const nameFor = (kind, n) => PETS[kind].names[n % PETS[kind].names.length];
// Pets a hero has, counting a village goat that has taken to them (that one counts as one of the three).
export const companionsOf = (game, heroId) => [...(game.goats || []).filter((g) => g.tame && g.with === heroId).map((g) => ({ goat: true, id: g.id })), ...(game.pets || []).filter((p) => p.with === heroId).map((p) => ({ pet: true, id: p.id }))];
export const hasRoom = (game, heroId) => companionsOf(game, heroId).length < PET_LIMIT;
