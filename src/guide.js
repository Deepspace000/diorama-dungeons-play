// The Guide: the game's own wiki, opened from the Guide button on the town page (drawn by src/guidewin.js).
// Each topic is a list of entries, made afresh from the game's own tables, so that a price or a rule changed
// there is changed here too. Nothing in this file draws anything: tools/guide-text.mjs prints it all as text.
//   { h: 'A heading' }                                a heading inside a topic
//   { t: 'A paragraph.' }                             plain words
//   { n: 'A thing', d: 'what it does', c: '120', p: 'g:sword' }   a thing: its name, what it does, its price in gold, its picture
//   { gal: [{ n, c, p }, ...] }                       a gallery: many things side by side, a picture and a name each
//   { g: 'morale' }                                   a drawing made for the Guide (see GRAPHICS in guidewin.js)
// Pictures (p), all of them art the game already has:
//   g:<id>   from the goods sheet (everything the shops sell, finds, quest things)      s:<sheet>  a sprite sheet, moving
//   a:<kind> a peaceful animal   fl:<kind> a flower   p:<kind> one of the dungeon folk   d:<colour> a plain coloured gem
//   ps: how big the picture's box is, when not the usual size (bosses are big)
// Write plainly and say exactly what happens. Numbers come from the tables, never typed in here.
import { BELT, WEAPONS, WORN, TONICS, PACKS, DRAUGHT, GOD_HAND, KIT, TIERS, ITEM_LEVELS, LEVEL_PART, SKILLS, STYLES, KNOW_AT, PLACES, STACK, CREATURE, doesArm, doesWorn } from './sim/gear.js';
import { HARD, MOBS } from './sim/run.js';
import { BUILDINGS, UPGRADES, SHOPS, TEAS, ACTIVITIES, HUNT, BREW, PLOTS, MATERIAL_PRICE, FOUND_AT, needsList, some } from './game/buildings.js';
import { MORALE, TIRED, HEALTH, REWARD, BEDS, BED_COSTS, BUILD, CREEP, AWAY_CAP, AWAY_PAY, MAX_HEROES, AGAIN } from './game/state.js';
import { DEF } from './game/defences.js';
import { DECOR } from './game/decor.js';
import { HOUSES, BASE_POPULATION } from './game/houses.js';
import { PETS, PET_TAGS, PET_LIMIT } from './game/pets.js';
import { KINDS, SPECIES, SHELF, FLOWERS, HALL_SEATS, MOST_EACH, MOST_ALL } from './game/folk.js';
import { QUESTS, GIVERS, QUESTS_AT_ONCE } from './game/quests.js';
import { ART, COLLECTORS } from './game/artefacts.js';
import { VALUE } from './game/value.js';
import { DUNGEONS, AREAS } from './levels.js';
import { THEMES } from './themes.js';
import { PERSONALITIES } from './personalities.js';
import { DUNGEON_FACTS } from './guide-data.js';

const gp = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const pc = (v) => `${Math.round(v * 100)}%`;
const mins = (sec) => (sec % 60 ? `${Math.round(sec / 6) / 10} minutes` : sec === 60 ? '1 minute' : `${sec / 60} minutes`);
const up = (s) => s[0].toUpperCase() + s.slice(1);
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const hex = (n) => '#' + Number(n).toString(16).padStart(6, '0');
const needs = (o) => [o.need ? `adventurer level ${o.need}` : '', o.needs ? needsList(o.needs) : ''].filter(Boolean).join(', ');
// a thing on a shop's shelf: what it does, then what it takes to buy besides gold
const shelf = (o, does, shop, p) => ({ n: o.name, d: does + (needs(o) ? `. Needs ${needs(o)}` : '') + (o.shop > 1 && shop ? `. Needs the ${UPGRADES[shop][o.shop - 2].name.toLowerCase()}` : '') + '.', c: gp(o.cost), p });
const upgrades = (shop, gives = (u) => u.gives) => UPGRADES[shop].map((u, i) => ({ n: u.name, d: `Makes the shop bigger: ${gives(u, i)}. Needs ${needsList(u.needs)}.`, c: gp(u.cost), p: 'd:#d09a1e' }));
const levels = () => ({ t: `Everything here has ${ITEM_LEVELS} levels. The price shown is for level 4, its full strength. Level 1 gives ${pc(LEVEL_PART[1])} of the strength, level 2 ${pc(LEVEL_PART[2])}, level 3 ${pc(LEVEL_PART[3])}, level 4 ${pc(LEVEL_PART[4])} and level 5 ${pc(LEVEL_PART[5])}. The first levels are cheap and the last one is very dear. Point at a thing in the shop to see what each level costs.` });
const areaOf = (d) => d.area || 1;
const dungeonNames = (ids) => list(ids.map((id) => DUNGEONS[id].name));
const NO_FACTS = { floors: 0, kinds: [], bosses: [] };
const bossName = (id, kind) => ((DUNGEON_FACTS[id] || NO_FACTS).names || {})[kind] || CREATURE[kind];
const livesIn = (kind) => Object.keys(DUNGEONS).filter((id) => (DUNGEON_FACTS[id] || NO_FACTS)[kind.startsWith('boss') ? 'bosses' : 'kinds'].includes(kind));
// what a find is used for: every shop upgrade and thing for sale that asks for it
const usedFor = (k) => [...new Set([...Object.values(UPGRADES).flat(), ...Object.values(WEAPONS), ...Object.values(WORN), ...PACKS].filter((o) => o.needs && o.needs[k]).map((o) => o.name.toLowerCase()))];
const found = (ids) => (ids.length > 3 ? `In ${ids.length} dungeons, from ${DUNGEONS[ids[0]].name} on.` : `In ${dungeonNames(ids)}.`);
const hurts = (k) => `Weak to ${MOBS[k].weak}.` + (MOBS[k].resist ? ` ${up(MOBS[k].resist)} glances off.` : '');
const SKILL_PIC = { Kind: 'a:moth', Curious: 'g:spyglass', Hasty: 'g:boots', Sturdy: 'g:hp', Strong: 'g:atk', Lucky: 'g:coin', Nimble: 'g:softBoots', Packhorse: 'g:pack', Medic: 'g:locket', Scholar: 'g:guide', Veteran: 'g:def' };
const DO_PIC = { drink: 'g:potion', meal: 'g:q:apple', chat: 's:keeper', walk: 'fl:bluebells', exercise: 'g:boots', pet: 'a:cat', shop: 'g:purse', sketch: 'g:q:chalk', read: 'g:q:book' };
const BUILD_PIC = { park: 'a:cat', green: 'g:q:chalk', library: 'g:q:book', hall: 'p:designer', creatures: 'a:rabbit', loft: 'g:quilt' };
const DECOR_PIC = ['fl:foxgloves', 'fl:bluebells', 'fl:mint', 'g:q:stone', 'd:#40a8e0', 'g:q:stone', 'fl:caveroses'];
const HARD_TINT = ['#3d8a3a', '#c9981c', '#d0661c', '#b8322a'];

// colour: the topic's own colour, for its header and headings. icon: its picture on the contents page.
export const TOPICS = [
  { id: 'game', name: 'How the game goes', colour: '#a8741a', icon: 'g:coin', build: () => [
    { t: 'You look after a village beside some dungeons. Adventurers come to the tavern looking for work. You hire them and send them down the dungeons. They fight the monsters there by themselves and bring gold home.' },
    { t: 'Gold goes into the pot in the village square. You spend it on buildings, on gear for the adventurers and on beds.' },
    { t: 'Every dungeon holds a number of monsters. Each one beaten lowers it. When none are left the dungeon is settled: villagers move in and you can make it beautiful.' },
    { h: 'While the game is closed' },
    { t: `Runs go on for up to ${AWAY_CAP / 3600} hours. A run that ends while the game is closed brings home ${pc(AWAY_PAY)} of its gold. Sleep counts in full. Building takes ${BUILD.away} times as long.` },
  ] },
  { id: 'heroes', name: 'Adventurers', colour: '#2a5f9e', icon: 's:hero', build: () => [
    { g: 'heroes' },
    { t: `New adventurers are on the notice board inside the tavern. Each needs a free bed. You can have ${MAX_HEROES} at most.` },
    { t: 'Power is one number for how strong an adventurer is: level, weapon, armour and mood together. Every dungeon shows the power it is rated for. Send somebody whose power is inside that range, or above it.' },
    { n: BELT.name, c: gp(BELT.cost), p: 'g:belt', d: `From the innkeeper, from the first day: go into the tavern and click the innkeeper, or press Shop on an adventurer. +${BELT.atk} attack and +${BELT.hp} health, which is 1 more power. One for each adventurer.` },
    { t: 'Send: choose a dungeon, and who goes along. Others can go with the leader as a party. The gold is shared between them.' },
    { t: 'Repeat: when it is on, the adventurer goes back to the same dungeon by themselves after each run, once they are fit.' },
    { t: `Health is kept from one run to the next. It comes back slowly about the village, faster in bed, and with a meal or a healing draught. Straight after a run they can be sent again only with more than ${pc(AGAIN)} of their health.` },
    { t: `An adventurer who loses all their health is carried home with ${pc(HEALTH.carried)} of it, and their morale falls.` },
    { h: 'Value and record' },
    { t: `Everything an adventurer brings home adds to their value: gold, gems at ${VALUE.gem} gold each, finds at the trader's price, artefacts at the collector's price and caught monsters at the hunter's. Their Kit page shows the value and a record of every run, dungeon by dungeon, with what each run brought home.` },
    { t: 'The record opens beside the Kit card. It starts at their first job: nothing is known about them before that. It lists, newest first, every job (failed ones in red, with the gold in its own line), and everything else they did: meals, drinks, sleep and how long, shopping, quests handed in, and every change you make on their Kit. A few times a day an adventurer in the village may also do something silly, in the way of their personality (in purple). That changes nothing. It is there to be read.' },
    { t: `From a value of ${VALUE.from} the shops take ${pc(VALUE.least)} off everything bought for them. It rises as the value grows, up to ${pc(VALUE.most)} off at a value of ${VALUE.top.toLocaleString('en-US')}.` },
    { h: 'Skills' },
    { t: 'Every adventurer has two skills. More kinds turn up as the town score grows.' },
    ...Object.entries(SKILLS).map(([k, s]) => ({ n: s.label, d: up(s.does) + '.' + (s.score ? ` Comes at town score ${s.score}.` : ''), p: SKILL_PIC[k] || 'd:#2a5f9e' })),
    { h: 'Ways of working' },
    { t: 'Every adventurer goes about the work in one of these ways.' },
    ...Object.values(STYLES).map((s) => ({ n: s.label, d: s.hint, p: 'd:#2a8a8a' })),
    { h: 'Personalities' },
    { t: 'A personality changes what an adventurer says, and how hard they take being beaten.' },
    ...Object.values(PERSONALITIES).map((s) => ({ n: s.label, d: s.hint, p: 'd:#8a4ab0' })),
    { h: 'Knowing creatures' },
    { t: `Each kind of creature is hurt more by one kind of blow (slash, bash or stab: it does 1.5 times the damage) and less by another (half the damage). An adventurer learns this after beating ${KNOW_AT.normal} of that creature, or a boss once. The library teaches it without a fight. The page Creatures lists them all.` },
  ] },
  { id: 'morale', name: 'Morale', colour: '#b8325a', icon: 'g:scarf', build: () => [
    { t: `Morale goes from 0 to 100. A newcomer starts at ${MORALE.start}.` },
    { g: 'morale', marks: [0, MORALE.spent, MORALE.low, MORALE.steady, MORALE.well, 100] },
    { n: `Under ${MORALE.spent}: worn out`, d: 'Hits 25% weaker, and will not go out at all.', p: 'd:#c8402f' },
    { n: `${MORALE.spent} to ${MORALE.low - 1}: shaken`, d: `Hits 12% weaker, and stays shaken until morale is back up to ${MORALE.steady}.`, p: 'd:#e08a2a' },
    { n: `${MORALE.low} to ${MORALE.well - 1}: uneasy, then steady`, d: 'Nothing lost, unless still shaken.', p: 'd:#d8c050' },
    { n: `${MORALE.well} and over: high spirits`, d: 'Hits 5% harder.', p: 'd:#4caf50' },
    { h: 'What moves it' },
    { n: 'Carried home beaten', d: `${MORALE.fall}. Some personalities take it harder or lighter.`, p: 'd:#c8402f' },
    { n: 'Called back by you', d: `${MORALE.calledBack}.`, p: 'd:#e08a2a' },
    { n: 'A dungeon won', d: `+${MORALE.win}, and +${MORALE.firstClear} the first time that dungeon is won.`, p: 's:chest' },
    { n: 'A new level', d: `+${MORALE.levelUp}.`, p: 'd:#4caf50' },
    { n: 'Time in the village', d: `Morale drifts towards ${MORALE.calm}, ${MORALE.driftPerMin} a minute. In bed it rises ${MORALE.bedPerMin} a minute.`, p: 'g:quilt' },
    { n: 'A purse of gold', d: `+${REWARD.morale}. The Reward button is on the adventurer's own card: click them in the village. Not again for ${mins(REWARD.every)}.`, c: gp(REWARD.cost), p: 'g:purse' },
    { h: 'Things to do in the village' },
    ...Object.entries(ACTIVITIES).filter(([, a]) => a.morale && BUILDINGS[a.at]).map(([k, a]) => ({ n: a.name, d: `At the ${BUILDINGS[a.at].name.replace(/^The /, '').toLowerCase()}. Morale +${a.morale}` + (a.health ? `, health +${pc(a.health)}` : '') + `. Takes ${mins(a.seconds)}.`, c: a.cost ? gp(a.cost) : 'free', p: DO_PIC[k] || 'd:#b8325a' })),
  ] },
  { id: 'tired', name: 'Tiredness and beds', colour: '#4a4a9e', icon: 'g:quilt', build: () => [
    { t: `Time down the dungeons makes an adventurer tired. ${TIRED.hours} hours of it fills the bar under their morale.` },
    { g: 'tired', label: `${TIRED.hours} hours` },
    { t: `When the bar is full they finish the run they are on, go to bed, and will not go out until they have slept it all off. That takes ${TIRED.sleep[0]} to ${TIRED.sleep[TIRED.sleep.length - 1]} hours, different for each adventurer, and a little less for each level past ${TIRED.from}.` },
    { t: 'A rest in bed before the bar is full brings it down at the same pace. Sleep is counted in real time, also while the game is closed.' },
    { h: 'Beds' },
    { t: `The tavern has ${BEDS} beds. Every adventurer needs one. More beds are bought one at a time at the tavern: the first costs ${gp(BED_COSTS[0])} gold and builds an upstairs, the next ${gp(BED_COSTS[1])}.` },
  ] },
  { id: 'hand', name: 'Your hand', colour: '#c2408a', icon: 'g:gloves', build: () => [
    { t: 'The Nudges button in a dungeon window turns your hand on and off. With it on, the pointer is a pink hand. It turns brighter over something it can touch.' },
    { n: 'Click a place', d: 'The adventurer looks there and answers. They may walk over to a ladder or a chest. Click a trap and they see it.', p: 'd:#e060a8' },
    { n: 'Tap the adventurer', d: 'They say something.', p: 'd:#e060a8' },
    { n: 'Hold the button on the adventurer', d: 'They are lifted out of harm, for 5 seconds at most, and not again for 10 seconds. Let go and they are back where they were.', p: 'd:#e060a8' },
    { n: 'Click a cracked wall', d: 'They break it down and find the hidden room.', p: 'd:#e060a8' },
    { t: 'A run finished without any help from your hand gets a hands-off bonus of 4 points on its report card.' },
    { h: 'God hand' },
    { t: `Every run has ${GOD_HAND.free} strikes free. Click a creature to strike it for ${GOD_HAND.hit} times the adventurer's own blow, and ${Math.round(GOD_HAND.perLevel * 100)}% harder for every level they have gained. The trader sells more, one more strike a run for each level, for one adventurer. The strikes left are shown over the pack.` },
    ...GOD_HAND.costs.slice(1).map((cost, i) => ({ n: `God hand level ${i + 1}`, d: `${GOD_HAND.strikes(i + 1)} strikes in each run (${GOD_HAND.free} free and ${i + 1} more).`, c: gp(cost), p: 'g:gloves' })),
  ] },
  { id: 'dungeons', name: 'Dungeons', colour: '#1f7a72', icon: 's:chest', build: () => [
    { t: 'A dungeon has one or more floors. The last one has a boss and the dungeon\'s treasure. Reaching the treasure wins the run.' },
    { t: 'The top line of the dungeon window shows how many monsters are left in the whole dungeon. When the last one is beaten the run ends at once and the dungeon is settled.' },
    { t: 'The report card grades the run from S down to D: speed, health kept, treasure found, monsters beaten, style, good deeds, and sticking to orders.' },
    { t: 'Sticking to orders: every click you make on something in the dungeon is an order. The mark is how many of your orders were carried out. If you gave none, that row does not count.' },
    { h: 'How hard' },
    { t: 'Once every dungeon has been settled at least once, you can choose how hard a dungeon is when you send somebody. Each setting opens when the one before it has been won there.' },
    ...HARD.map((h, i) => ({ n: h.name, d: h.tough === 1 ? 'As the dungeon is rated.' : `Monsters ${h.tough} times as tough. Gold ${h.pay} times, experience ${h.xp} times, finds ${h.finds} times.`, p: 'd:' + HARD_TINT[i] })),
    { h: 'The pack' },
    { t: `What they pick up goes in the pack, one slot for each ${STACK.gold} gold, ${STACK.gems} gems or ${STACK.material} of one find. When the pack is full the rest is left behind. A bigger pack comes from the trader.` },
    ...Object.entries(AREAS).flatMap(([a, name]) => [{ h: name }, ...Object.values(DUNGEONS).filter((d) => areaOf(d) === Number(a)).map((d) => {
      const f = DUNGEON_FACTS[d.id] || NO_FACTS, finds = Object.keys(FOUND_AT).filter((k) => FOUND_AT[k].includes(d.id));
      return { n: d.name, c: `power ${d.power[0]} to ${d.power[1]}`, p: 'd:' + hex(((THEMES[d.theme] || {}).washes || [0x8a8a8a])[0]),
        d: `${d.blurb} ${f.floors === 1 ? '1 floor' : `${f.floors} floors`}, ${gp(d.pop)} monsters. Creatures: ${list(f.kinds.map((k) => CREATURE[k]))}. Boss: ${list(f.bosses.map((k) => bossName(d.id, k)))}.` + (finds.length ? ` Its treasure holds ${list(finds.map((k) => some(2, k).replace(/^2 /, '')))}.` : '') };
    })]),
  ] },
  { id: 'creatures', name: 'Creatures', colour: '#2f7a3a', icon: 's:slime', build: () => [
    { t: 'What hurts each creature. A blow it is weak to does 1.5 times the damage. A blow that glances off does half.' },
    ...Object.keys(MOBS).filter((k) => CREATURE[k] && !k.startsWith('boss')).map((k) => ({ n: up(CREATURE[k]), p: 's:' + k, ps: 26, d: hurts(k) + (livesIn(k).length ? ' ' + found(livesIn(k)) : '') })),
    { h: 'Bosses' },
    { t: 'One waits on the last floor of each dungeon.' },
    ...Object.keys(MOBS).filter((k) => CREATURE[k] && k.startsWith('boss')).flatMap((k) => {      // one entry for each name the kind goes by: a dungeon can call its boss something of its own
      const by = new Map(); for (const id of livesIn(k)) { const n = bossName(id, k); by.set(n, [...(by.get(n) || []), id]); }
      return (by.size ? [...by] : [[CREATURE[k], []]]).map(([n, ids]) => ({ n: up(n), p: 's:' + k, ps: 56, d: (ids.length ? `The boss of ${dungeonNames(ids)}. ` : '') + hurts(k) }));
    }),
  ] },
  { id: 'settled', name: 'Settled dungeons', colour: '#5a8a2a', icon: 'fl:foxgloves', build: () => [
    { t: 'A dungeon with no monsters left is settled. There is nobody to fight there. Villagers move in: press Visit on its card to see them at home.' },
    { t: `In the Visit window, press an adventurer\'s name to bring them along for ${mins(ACTIVITIES.visit.seconds)}. Their health comes back faster than in bed, and their morale goes up a little. Send home ends the visit.` },
    { t: 'Visitors walk about by themselves. Click anything, such as a house, a shop, a villager, an animal, a flower or a ladder, and the nearest visitor goes over to look. Villagers and shopkeepers answer them.' },
    { t: `Monsters creep back in. Without defences a dungeon fills again in ${CREEP.perLevel} hours for each of its levels. Once ${pc(CREEP.overrun)} of them are back it is overrun and open again.` },
    { h: 'Defences' },
    { t: 'Bought on the dungeon\'s card. Dearer for the deeper dungeons.' },
    ...Object.entries(DEF).map(([k, d]) => ({ n: d.name, d: d.does, c: d.wage ? `from ${gp(d.wage)} a day` : `from ${gp(d.base)}`, p: k === 'trap' ? 'g:cage' : k === 'guards' ? 's:folk_captain' : 'd:#7a8aa0' })),
    { h: 'Decorations' },
    { t: 'Bought on the dungeon\'s card, in this order. Each one lifts the town score. Dearer for the deeper dungeons.' },
    ...DECOR.map((d, i) => ({ n: d.name, d: `${d.blurb} Town score +${d.score}.`, c: `from ${gp(d.cost)}`, p: DECOR_PIC[i] || 'd:#5a8a2a' })),
  ] },
  { id: 'buildings', name: 'Buildings', colour: '#8a5a2a', icon: 's:keeper', build: () => [
    { t: `Click an empty plot in the village to build. A building takes ${mins(BUILD.seconds)} to go up with the game open, and ${mins(BUILD.seconds * BUILD.away)} with it closed. The plot shows the time left.` },
    ...['tavern', ...PLOTS].map((id) => ({ n: BUILDINGS[id].name, d: BUILDINGS[id].blurb, c: BUILDINGS[id].cost ? gp(BUILDINGS[id].cost) : 'yours', p: SHOPS[id] ? 's:' + SHOPS[id].face : BUILD_PIC[id] || 'd:#8a5a2a', ps: SHOPS[id] ? 32 : 0 })),
    { h: 'Houses for residents' },
    { t: `${BASE_POPULATION} people live in the village at the start. Houses are built one at a time from the Next house sign. Each brings 2 to 5 people, a garden and a field, and lifts the town score. The first costs ${gp(HOUSES[0].price)} gold and the last of the ${HOUSES.length} costs ${gp(HOUSES[HOUSES.length - 1].price)}.` },
  ] },
  { id: 'smith', name: 'Blacksmith', colour: '#4a6a8a', icon: 'g:steelSword', build: () => [
    { t: 'Sells weapons, and buys old ones back. An adventurer can carry more than one: each takes a slot of the pack. Against a creature they know, they use the one that hurts it most.' },
    { t: 'Swords slash. Clubs, maces, hammers and mauls bash. Spears, pikes, lances, daggers and rapiers stab.' },
    levels(),
    { h: 'Weapons' },
    ...Object.entries(WEAPONS).filter(([, w]) => w.cost).map(([k, w]) => shelf(w, `${TIERS[w.tier].name}. ${up(doesArm(w))}`, 'smith', 'g:' + k)),
    { h: 'Work on the kit' },
    { n: KIT.atk.name, d: `${KIT.atk.gives} for each step, ${KIT.atk.costs.length} steps. Later steps need a higher level.`, c: `${gp(KIT.atk.costs[0])} to ${gp(KIT.atk.costs[KIT.atk.costs.length - 1])}`, p: 'g:atk' },
    { h: 'A bigger shop' },
    ...upgrades('smith'),
  ] },
  { id: 'armourer', name: 'Armourer', colour: '#6a5a9e', icon: 'g:steelHelm', build: () => [
    { t: 'Sells things to wear on the head, hands, feet and back, and takes old pieces in trade at half price. One thing can be worn in each place.' },
    levels(),
    ...['head', 'hands', 'feet', 'back'].flatMap((place) => { const here = Object.entries(WORN).filter(([, w]) => w.at === 'armourer' && w.place === place); return here.length ? [{ h: PLACES[place] }, ...here.map(([k, w]) => shelf(w, `${TIERS[w.tier].name}. ${up(doesWorn(w))}`, 'armourer', 'g:' + k))] : []; }),
    { h: 'Work on the kit' },
    { n: KIT.hp.name, d: `${KIT.hp.gives} for each step, ${KIT.hp.costs.length} steps. Later steps need a higher level.`, c: `${gp(KIT.hp.costs[0])} to ${gp(KIT.hp.costs[KIT.hp.costs.length - 1])}`, p: 'g:hp' },
    { n: KIT.def.name, d: `${KIT.def.gives} for each step, ${KIT.def.costs.length} steps. Later steps need a higher level.`, c: `${gp(KIT.def.costs[0])} to ${gp(KIT.def.costs[KIT.def.costs.length - 1])}`, p: 'g:def' },
    { h: 'A bigger shop' },
    ...upgrades('armourer'),
  ] },
  { id: 'trader', name: 'Trader', colour: '#9a6a10', icon: 'g:pack', build: () => [
    { t: 'Sells packs, charms and the god hand, and buys what your adventurers find.' },
    { h: 'Packs' },
    { n: 'A bigger pack', d: `A pack grows one slot at a time, from ${PACKS[0].slots} slots to ${PACKS[PACKS.length - 1].slots}.`, c: `${gp(PACKS[1].cost)} to ${gp(PACKS[PACKS.length - 1].cost)}`, p: 'g:pack' },
    { h: 'Charms' },
    { t: 'An adventurer wears one charm.' },
    ...Object.entries(WORN).filter(([, w]) => w.at === 'trader').map(([k, w]) => shelf(w, up(doesWorn(w)), 'trader', 'g:' + k)),
    { h: 'God hand' },
    { n: 'God hand', d: 'More strikes of your own hand in each run. See the page Your hand.', c: `from ${gp(GOD_HAND.costs[1])}`, p: 'g:gloves' },
    { h: 'A bigger shop' },
    ...upgrades('trader'),
  ] },
  { id: 'herbs', name: 'Herbatorium', colour: '#2f8a5a', icon: 'g:potion', build: () => [
    { t: 'Sells healing draughts, tonics and teas.' },
    { h: 'Healing draughts' },
    { n: 'Healing draught', d: `Carried in the pack and drunk in the dungeon when health is low. Gives back ${pc(DRAUGHT.share)} of full health. The herbatorium also brews one from ${BREW.amount} glowcaps.`, p: 'g:potion' },
    { n: 'Stronger draughts', d: `Each adventurer can pay once for stronger ones, a step at a time. The innkeeper goes up to ${pc(DRAUGHT.share * DRAUGHT.reach[0])}, the herbatorium to ${pc(DRAUGHT.share * DRAUGHT.reach[1])}, and a bigger herbatorium further.`, c: `${gp(DRAUGHT.steps[2])} to ${gp(DRAUGHT.steps[DRAUGHT.most])}`, p: 'g:potion' },
    { h: 'Tonics' },
    { t: 'A tonic lasts for the next run only.' },
    ...Object.entries(TONICS).map(([k, t]) => shelf(t, up(t.does), 'herbs', 'g:' + k)),
    { h: 'Teas' },
    ...Object.entries(TEAS).map(([k, t]) => ({ n: t.name, d: up(t.does) + '.', c: gp(t.cost), p: 'g:' + k })),
    { h: 'A bigger shop' },
    ...upgrades('herbs', (u, i) => `stronger draughts, up to ${pc(DRAUGHT.share * DRAUGHT.reach[i + 2])} of health, and ${i ? "the hero's tonic" : 'the strong tonics'}`),
  ] },
  { id: 'hunter', name: 'Monster hunter', colour: '#a8322a', icon: 'g:cage', build: () => [
    { t: 'Sells eradication pellets, nets and cages, and buys the monsters your adventurers catch.' },
    { n: 'Eradication pellet', d: `Takes one in ${Math.round(1 / HUNT.share)} of a dungeon's monsters off its count at once. The price goes by the dungeon.`, p: 'g:pellet' },
    { n: 'Nets', d: `A net catches a beaten monster. Sold in bundles of ${HUNT.bundle} and carried apart from the pack, ${HUNT.max} at most.`, c: `${gp(HUNT.net)} each`, p: 'g:net' },
    { n: 'Cages', d: `A cage holds the catch: one net and one cage bring one monster home alive. The hunter pays ${HUNT.catchTimes} times the gold a kill pays, and ${HUNT.catchPlus} more.`, c: `${gp(HUNT.cage)} each`, p: 'g:cage' },
  ] },
  { id: 'pets', name: 'Pet shop', colour: '#b5561c', icon: 's:pet_fox', build: () => [
    { t: `Battle pets go down the dungeons with their adventurer and fight beside them. Each adventurer can have ${PET_LIMIT}. A pet eats on every run, and one that is badly hurt goes home to rest until it is better. Pets get stronger with the runs they go on.` },
    ...Object.entries(PETS).map(([kind, p]) => ({ n: `${p.name}: ${(PET_TAGS[kind] || 'Bites').toLowerCase()}`, d: `${p.says} Eats ${gp(p.keep)} gold a run.` + (p.need > 1 ? ` Needs adventurer level ${p.need}.` : ''), c: gp(p.price), p: kind === 'goat' ? 's:goat1' : 's:pet_' + kind, ps: 40 })),
  ] },
  { id: 'folk', name: 'Dungeon folk', colour: '#7a4a9e', icon: 'p:dweller', build: () => [
    { t: `The Dungeon Hiring Hall hires people to live and work in a settled dungeon. Each has a price to hire and a wage every day. The hall keeps ${HALL_SEATS} people at most.` },
    { t: 'Each one already hired makes the next of that kind cost 12% more. Wages are paid only while their dungeon is settled.' },
    ...Object.entries(KINDS).map(([k, K]) => ({ n: K.name, d: `${K.job} ${K.wage} gold a day. Up to ${K.cap} in one dungeon.`, c: `from ${gp(K.price)}`, p: 'p:' + k, ps: 28 })),
    { h: 'Flowers and herbs' },
    { t: 'Dwellers grow these and sell them each day. Better kinds open as designers make the dungeon more beautiful. The price is for one cut in the first dungeon.' },
    { gal: FLOWERS.map((f) => ({ n: f.name, c: gp(f.price), p: 'fl:' + f.id })) },
    { h: 'Creature Shop' },
    { t: `Peaceful animals to let loose in a settled dungeon: up to ${MOST_EACH} of one kind and ${MOST_ALL} in all. They eat some of the flowers and their droppings feed the beds. A few animals raise the harvest, a crowd lowers it.` },
    { gal: SHELF.map((k) => ({ n: SPECIES[k].name, c: gp(SPECIES[k].price), p: 'a:' + k })) },
    { h: 'Wild animals' },
    { t: 'These come by themselves once a dungeon is beautiful enough.' },
    { gal: Object.keys(SPECIES).filter((k) => SPECIES[k].wild).map((k) => ({ n: SPECIES[k].name, c: '', p: 'a:' + k })) },
  ] },
  { id: 'finds', name: 'Finds', colour: '#1f7a9a', icon: 'g:find:crystal shard', build: () => [
    { t: 'Finds come out of a dungeon\'s treasure. The trader buys them. Some shop upgrades and the best gear need them, so keep what you will need.' },
    ...Object.keys(MATERIAL_PRICE).map((k) => ({ n: up(k), c: `sells for ${MATERIAL_PRICE[k]}`, p: 'g:find:' + k, d: (FOUND_AT[k] ? `From ${dungeonNames(FOUND_AT[k])}.` : 'From treasure.') + (usedFor(k).length ? ` Needed for the ${list(usedFor(k))}.` : '') })),
  ] },
  { id: 'artefacts', name: 'Artefacts', colour: '#2a7a9a', icon: 's:folk_antiquary', build: () => [
    { t: `Now and then a hidden room holds an artefact as well as its gold: an old thing somebody left behind. About ${pc(ART.chance)} of hidden rooms have one. It is carried home by hand and needs no room in the pack. An adventurer who fails a run loses it.` },
    { t: 'Four collectors stand in front of the tavern. Each one wants the artefacts of some of the dungeons. A blue mark over a collector means you have something they want.' },
    { t: `The first of each artefact goes into their collection and pays its full price. Any more of the same one pay ${pc(ART.again)}. A finished collection pays its whole worth again, once.` },
    ...Object.values(COLLECTORS).map((C) => ({ n: C.name, d: `Wants the artefacts from ${DUNGEONS[C.from[0]].name} to ${DUNGEONS[C.from[1]].name}.`, p: 's:' + C.sprite })),
  ] },
  { id: 'quests', name: 'Quests and score', colour: '#a8741a', icon: 'g:q:letter', build: () => [
    { t: `People in the village with a mark over their head have a job for you. Click them to hear it. You can have ${QUESTS_AT_ONCE} quests at once. The Quests button lists them.` },
    { t: 'A quest names a dungeon and something to find or beat there. Send somebody to that dungeon. When it is done, go back to the person for the pay.' },
    { h: 'Who has jobs' },
    { t: `${Object.keys(GIVERS).length} people, with ${Object.keys(QUESTS).length} quests between them.` },
    { gal: Object.values(GIVERS).map((g) => ({ n: g.name.replace(/,.*$/, ''), c: '', p: 's:' + g.sprite })) },
    { h: 'Town score' },
    { t: 'The town score is shown over the list of adventurers. Buildings, houses and decorations in settled dungeons lift it. A higher score brings better newcomers to the notice board, with new skills.' },
  ] },
];
export const topicOf = (id) => TOPICS.find((t) => t.id === id) || null;
