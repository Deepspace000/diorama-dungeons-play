// The buildings a town can grow, what each costs, and what each gives adventurers to do with
// their time off. The tavern is there from the start; the rest go up on the staked plots.
// They are dear on purpose: each is several good runs' worth of gold (docs/progression.md has the chart).
import { DRUNK } from '../sim/gear.js';
import { SHOP_COST } from './pets.js';

export const BUILDINGS = {
  tavern:   { name: 'The tavern', cost: 0, blurb: 'Socialise, booze, sleep.' },
  park:     { name: 'Park', cost: 1200, blurb: 'Somewhere to walk and to exercise, and a cat to make friends with.' },
  trader:   { name: 'Trader', cost: 1400, blurb: 'Sells bigger packs and charms, and buys what your adventurers find. Shopping cheers people up, too.' },
  smith:    { name: 'Blacksmith', cost: 1000, blurb: 'Sells swords, clubs and spears, sharpens them, and buys old ones back.' },
  armourer: { name: 'Armourer', cost: 1200, blurb: 'Sells helmets, gloves and boots, and better jerkins and bucklers than the innkeeper keeps.' },
  green:    { name: 'Outdoor area', cost: 1000, blurb: 'A quiet corner for drawing and other restful skills, which get better with practice.' },
  library:  { name: 'Library', cost: 2200, blurb: 'Reading up on creatures: knowledge without the bruises.' },
  herbs:    { name: 'Herbatorium', cost: 1800, blurb: 'Sells healing draughts for less than the bar asks, tonics for the next run, and teas. Brews draughts from glowcaps.' },
  hunter:   { name: 'Monster hunter', cost: 1600, blurb: 'Sells eradication pellets, nets and cages, and buys the monsters your adventurers catch.' },
  hall:     { name: 'Dungeon Hiring Hall', cost: 40000, blurb: 'Hires dungeon folk: dwellers who grow and sell flowers and herbs, designers who make a dungeon beautiful, and painters. Send them to dungeons that have no monsters left.' },
  creatures: { name: 'Creature Shop', cost: 30000, blurb: 'Sells peaceful animals to let loose in a settled dungeon: butterflies, rabbits, cats, dogs, deer and more.' },
  pets:     { name: 'Pet shop', cost: SHOP_COST, blurb: 'Sells battle pets that go down dungeons with an adventurer: up to 3 each. They need feeding on every run.' },
  loft:     { name: 'Tavern upstairs', cost: 1000, blurb: 'More beds, bought one at a time. The first one builds an upstairs, where everybody who is resting sleeps.' },
};
export const PLOTS = ['park', 'trader', 'smith', 'armourer', 'green', 'library', 'herbs', 'hunter', 'hall', 'creatures', 'pets'];      // one staked plot for each, in this order

// The shops, in the order their names are shown. face: the shopkeeper's sprite.
export const SHOPS = {
  tavern:   { name: "Innkeeper's shelf", tab: 'Innkeeper', face: 'keeper', hello: 'A few useful things. For more, you need proper shops.', sold: 'Good choice.' },
  smith:    { name: 'Blacksmith', tab: 'Smith', face: 'keeper_smith', hello: 'Weapons and sharpening. I buy old weapons too.', sold: 'Mind the edge.' },
  armourer: { name: 'Armourer', tab: 'Armourer', face: 'keeper_armourer', hello: 'Head, hands and feet. I take old pieces in trade, at half price.', sold: 'A good fit.' },
  trader:   { name: 'Trader', tab: 'Trader', face: 'keeper_trader', hello: 'Packs and charms. I buy finds, and take old charms in trade.', sold: 'A pleasure.' },
  herbs:    { name: 'Herbatorium', tab: 'Herbs', face: 'keeper_herbs', hello: 'Draughts, tonics and teas, all fresh.', sold: 'Drink it all. It tastes awful.' },
  pets:     { name: 'Pet shop', tab: 'Pets', face: 'keeper_pets', hello: 'Battle pets. Each adventurer can have 3. They eat on every run, and a pet that is badly hurt goes home to rest.', sold: 'Look after it.' },
  hunter:   { name: 'Monster hunter', tab: 'Hunter', face: 'keeper_hunter', hello: 'Pellets thin a dungeon out. Nets and cages bring monsters home alive. I pay well for those.', sold: 'Good hunting.' },
};
// The monster hunter's goods. Pellets lower a dungeon's monsters at once by a share of all that live there (cost: that many
// monsters at twice the gold an average kill there pays, so they help and do not replace the adventurers). A net and an empty
// cage turn one beaten monster into one caught: it is taken home in the cage and sold to the hunter for catchTimes the gold a kill
// pays, and catchPlus more. Nets and cages come in bundles and are carried apart from the pack, up to max of each.
export const HUNT = { share: 1 / 40, pay: 2, bundle: 3, max: 9, net: 6, cage: 10, catchTimes: 5, catchPlus: 10 };
export const catchWorth = (gold, pay = 1) => Math.round((gold * HUNT.catchTimes + HUNT.catchPlus) * pay);
// Building a shop up: what it costs, what has to be brought back for it, and what it then sells. The first
// entry is the second level. A shop's level is kept in "built": true or 1 is a plain one, 2 and 3 the better ones.
export const UPGRADES = {
  smith: [
    { name: 'Bigger forge', cost: 4500, needs: { 'beetle shell': 4, 'crystal shard': 6 }, gives: 'sells fire-steel weapons' },
    { name: 'Great forge', cost: 15000, needs: { 'golem brick': 4, 'fire scale': 4 }, gives: 'sells citrine weapons' },
  ],
  armourer: [
    { name: 'Fitting room', cost: 4500, needs: { 'spider silk': 4, 'beetle shell': 4 }, gives: 'sells fire-steel armour' },
    { name: 'Armour hall', cost: 15000, needs: { 'golem brick': 4, 'crab claw': 4 }, gives: 'sells citrine armour' },
  ],
  trader: [
    { name: 'Back room', cost: 4000, needs: { 'bat wing': 4, 'wasp wing': 3 }, gives: 'sells a 16-slot pack, better charms' },
    { name: 'Warehouse', cost: 12500, needs: { 'lamp glass': 3, 'frog skin': 4 }, gives: 'sells a 20-slot pack, best charm' },
  ],
  herbs: [
    { name: 'Copper still', cost: 4000, needs: { 'spore cap': 4, glowcap: 8 }, gives: 'draughts heal 22, strong tonics' },
    { name: 'Distillery', cost: 12500, needs: { 'lamp glass': 3, 'wasp wing': 4 }, gives: "draughts heal 32, hero's tonic" },
  ],
};
export const levelOf = (built, id) => Number((built || {})[id]) || 0;
export const upgradeOf = (built, id) => (levelOf(built, id) ? (UPGRADES[id] || [])[levelOf(built, id) - 1] || null : null);
// Counting finds: "3 fire scales", "2 lamp glass"
export const some = (n, k) => `${n} ${n === 1 || k.endsWith('glass') || k.endsWith('silk') ? k : k + 's'}`;
export const lacking = (needs, have = {}) => Object.entries(needs || {}).find(([k, n]) => (have[k] || 0) < n) || null;
export const needsList = (needs) => Object.entries(needs || {}).map(([k, n]) => some(n, k)).join(', ');
export function spend(needs, have) { for (const [k, n] of Object.entries(needs || {})) { have[k] -= n; if (have[k] <= 0) delete have[k]; } }

export const TEAS = {
  clear: { name: 'Clear-head tea', does: 'sobers them up at once', cost: 5 },
  calm:  { name: 'Calming tea', does: 'lifts a low mood to Steady', cost: 18 },
};

// What an adventurer can do with time off. at: the building it needs. seconds: how long it takes.
// morale and health (a share of full health) come in steadily over that time; the rest happen as noted.
export const ACTIVITIES = {
  rest:     { at: 'tavern', name: 'Rest: to bed!', doing: 'In bed', yes: 'To bed!' },
  drink:    { at: 'tavern', name: 'A drink at the bar', doing: 'Having a drink', yes: 'Buy the drink', cost: 6, seconds: 120, morale: 15, health: 0.15, drunk: true, heard: true },
  meal:     { at: 'tavern', name: 'A hot meal', doing: 'Eating', yes: 'Order the meal', cost: 8, seconds: 60, morale: 4, health: 0.35 },
  chat:     { at: 'tavern', name: 'An evening of talk', doing: 'Talking by the fire', yes: 'Pull up a chair', cost: 0, seconds: 180, morale: 10, heard: true, company: true },
  walk:     { at: 'park', name: 'A walk in the park', doing: 'Walking in the park', yes: 'Go for a walk', cost: 0, seconds: 240, morale: 16, health: 0.1 },
  exercise: { at: 'park', name: 'Exercise in the park', doing: 'Exercising', yes: 'Go and exercise', cost: 0, seconds: 300, morale: 4, limber: 1200 },
  pet:      { at: 'park', name: 'Time with the park cat', doing: 'With the park cat', yes: 'Find the cat', cost: 4, seconds: 180, morale: 22 },
  shop:     { at: 'trader', name: 'Retail therapy', doing: 'Shopping', yes: 'Go shopping', cost: 25, seconds: 150, morale: 20 },
  sketch:   { at: 'green', name: 'Sketching outdoors', doing: 'Sketching', yes: 'Go and draw', cost: 2, seconds: 300, morale: 12, craft: true },
  visit:    { at: 'dungeon', name: 'A visit to a settled dungeon', doing: 'Looking round', yes: 'Go and look', cost: 0, seconds: 300, morale: 12, health: 4 },      // in a settled dungeon (src/visit.js), not in town: health comes back faster than in bed, spirits a little
  read:     { at: 'library', name: 'Reading up on creatures', doing: 'Reading', yes: 'Go and read', cost: 10, seconds: 300, morale: 4, learn: 2 },
};
export const MATERIAL_PRICE = { glowcap: 4, 'crystal shard': 8, 'beetle shell': 10, 'bat wing': 10, 'spider silk': 12, 'spore cap': 12, 'wasp wing': 16, 'frog skin': 18, 'crab claw': 20, 'fire scale': 24, 'lamp glass': 28, 'golem brick': 34 };      // what the trader pays
export const FOUND_AT = { glowcap: [1, 5], 'crystal shard': [3, 4], 'beetle shell': [2], 'bat wing': [3], 'spider silk': [4], 'spore cap': [5], 'wasp wing': [6], 'frog skin': [7], 'crab claw': [8], 'fire scale': [9], 'lamp glass': [10], 'golem brick': [11] };      // the dungeons whose treasure holds it
export const BREW = { item: 'glowcap', amount: 3 };              // what the herbatorium needs for one healing draught
export const findsWorth = (materials) => Object.entries(materials || {}).reduce((a, [k, v]) => a + (k.startsWith('art:') ? 0 : v * (MATERIAL_PRICE[k] || 3)), 0);      // artefacts (art:) go to the collectors, not the trader

// What a pastime does, in words, for the player to read before choosing it.
export function describe(id, hero = {}) {
  const A = ACTIVITIES[id]; if (!A) return null;
  if (id === 'rest') return { title: A.name, yes: A.yes, lines: ['Health comes back fast: about 2 minutes from nothing', 'Morale up 6 a minute', 'Sleeps off any drink', 'They stay in bed until they are right again. Sending them out wakes them.', 'Costs nothing.'] };
  const lines = [], craft = hero.craft || 0;
  if (A.morale) lines.push(`Morale up ${A.morale + (A.craft ? 2 * craft : 0)}` + (A.craft && craft ? ' (the practice shows)' : ''));
  if (A.health) lines.push(`Health up ${Math.round(A.health * 100)}%`);
  if (A.heard) lines.push('You hear how they talk, if you have not yet');
  if (A.drunk) lines.push(`Then drunk for ${DRUNK.seconds / 60} minutes: about one swing in six goes wide, slower on their feet, slurred speech`);
  if (A.limber) lines.push(`Limber for ${A.limber / 60} minutes after: a little quicker, and hits a little harder`);
  if (A.craft) lines.push(`They get better at it each time (now ${craft} of 5), and each step leaves them a little calmer for good`);
  if (A.learn) lines.push('They read up on a creature they do not know yet: as good as beating two of them');
  if (A.company) lines.push('Needs someone else at the tavern to talk to');
  lines.push(`Takes ${Math.round(A.seconds / 60 * 10) / 10} minutes. ` + (A.cost ? `Costs ${A.cost} gold.` : 'Costs nothing.'));
  return { title: A.name, yes: A.yes, lines };
}
