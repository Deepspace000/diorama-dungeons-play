// Quests. People about the town and the hills ask for things. Once you say yes, what they want turns
// up in one certain dungeon: something to pick up, somebody to bring home, or a creature to beat.
// Whoever goes there next sees to it on the way, and you hand it in for a reward.
//
//   type: find (pick up n of a thing), rescue (bring somebody back), hunt (beat one marked creature)
//   level: the dungeon   icon: a picture in sprites/goods.png ('who:' and a sprite for a rescue)
//   gift: something to wear that is not for sale (gift: true in src/sim/gear.js)
// Each person has their quests in order. When all are done they go on asking for the same ones, for less.

export const GIVERS = {
  jory:    { name: 'Jory, the postman', area: 1, sprite: 'folk_post', none: 'No letters today.' },
  dill:    { name: 'Farmer Dill', area: 1, sprite: 'folk_farmer', none: 'The fields are quiet for now.' },
  hettie:  { name: 'Hettie, the beekeeper', area: 1, sprite: 'folk_bees', none: 'The bees are busy. So am I.' },
  agnes:   { name: 'Agnes, the miller', area: 1, sprite: 'folk_miller', none: 'The mill is turning. All is well.' },
  orla:    { name: 'Orla, the orchard keeper', area: 1, place: 'orchard', sprite: 'folk_orchard', none: 'Come back when the apples are ripe.' },
  moss:    { name: 'Brother Moss', area: 1, place: 'shrine', sprite: 'folk_hermit', none: 'It is quiet here. I like it.' },
  nan:     { name: 'Nan Pike', area: 1, place: 'cove', sprite: 'folk_nan', none: 'Nothing to move today.' },
  ivo:     { name: 'Ivo, who minds the stones', area: 1, place: 'circle', sprite: 'folk_stones', none: 'The stones are quiet tonight.' },
  celeste: { name: 'Celeste, the painter', area: 2, sprite: 'folk_painter', none: 'The paint has to dry.' },
  rusk:    { name: 'Captain Rusk', area: 2, sprite: 'folk_captain', none: 'All quiet on the bridge.' },
  // Residents: they move in as the town's houses fill up (src/game/houses.js). people: how many residents it takes
  // (log.people, kept by Game); home: which house they live in, the one that tips the number over.
  mara:    { name: 'Mara, the weaver', area: 1, people: 5, home: 2, sprite: 'folk_weaver', none: 'Nothing today. The loom is busy.' },
  fenn:    { name: 'Fenn, the carpenter', area: 1, people: 15, home: 5, sprite: 'folk_carpenter', none: 'Nothing to mend today.' },
  edith:   { name: 'Edith, the schoolteacher', area: 1, people: 30, home: 9, sprite: 'folk_teacher', none: 'The children are at their letters. Nothing to ask.' },
  ada:     { name: 'Ada, the lamplighter', area: 1, people: 45, home: 12, sprite: 'folk_lamplighter', none: 'Every lamp in town is lit.' },
};

export const QUESTS = {
  // Jory, by the tavern
  letters: { by: 'jory', title: 'The lost letters', level: 1, type: 'find', n: 3, thing: 'letter', icon: 'q:letter', ask: 'A bat knocked my bag and three letters fell down Glowcap Hollow. Could somebody pick them up?', thanks: 'All three, and only one is damp.', gold: 70 },
  parcel:  { by: 'jory', title: 'A parcel for the burrow', level: 2, type: 'find', n: 1, thing: 'parcel', icon: 'q:parcel', ask: 'I left a parcel in Mossback Burrow. I thought it was a cellar. Please bring it back.', thanks: 'Still tied up. Thank you.', gold: 100, finds: { glowcap: 4 } },
  mailbag: { by: 'jory', title: 'The old mailbag', level: 7, type: 'find', n: 1, thing: 'mailbag', icon: 'q:mailbag', ask: 'The postman before me lost a whole mailbag in the Peachstone Steps. He left very good boots behind. They are yours if you find the bag.', thanks: 'Thirty years late.', gold: 300, gift: 'pathBoots' },
  // Farmer Dill, in the fields
  hen:     { by: 'dill', title: 'The missing hen', level: 2, type: 'rescue', n: 1, thing: 'hen', icon: 'q:hen', ask: 'My best hen walked into Mossback Burrow and has not come out. Bring her home.', thanks: 'There she is! And she laid an egg on the way.', gold: 110, gems: 1 },
  cabbage: { by: 'dill', title: 'The cabbage eater', level: 2, type: 'hunt', n: 1, mob: 'beetle', name: 'The Cabbage Eater', icon: 'find:beetle shell', ask: 'A big beetle eats my cabbages every night and sleeps in Mossback Burrow. Please get rid of it.', thanks: 'I can plant the far field again.', gold: 130, finds: { 'beetle shell': 3 } },
  barn:    { by: 'dill', title: 'The slime from the barn', level: 5, type: 'hunt', n: 1, mob: 'slime', name: 'The Barn Slime', icon: 'find:glowcap', ask: 'A slime got into my barn, ate the hay, grew enormous and went down Sporefall. It will be back when it is hungry.', thanks: 'No more slime in the hay. Good work.', gold: 380, gems: 3 },
  // Hettie, by the hives
  honey:   { by: 'hettie', title: 'Wild honey', level: 3, type: 'find', n: 2, thing: 'honeycomb', icon: 'q:honey', ask: 'There is wild honeycomb in Dusk Depths. Two pieces would see my hives through the winter.', thanks: 'Dark and sweet. Perfect.', gold: 170 },
  stripes: { by: 'hettie', title: 'The wrong sort of bee', level: 6, type: 'hunt', n: 1, mob: 'wasp', name: 'Old Stripes', icon: 'find:wasp wing', ask: 'One wasp from the Rosestone Cellars keeps robbing my hives. It is bigger than the rest. I will give you my spare hat.', thanks: 'The bees are calmer already. Here is the hat.', gold: 260, gift: 'honeyCap' },
  jelly:   { by: 'hettie', title: "The queen's jar", level: 6, type: 'find', n: 1, thing: 'jar of royal jelly', icon: 'q:jar', ask: 'Somebody left a jar of royal jelly in the Rosestone Cellars. I could use it.', thanks: 'Not a drop spilled.', gold: 320, finds: { 'wasp wing': 4 } },
  // Agnes, at the windmill
  flour:   { by: 'agnes', title: 'The bat in the mill', level: 3, type: 'hunt', n: 1, mob: 'bat', name: 'Flourwing', icon: 'find:bat wing', ask: 'A big white bat sleeps in my flour and goes home to Dusk Depths by day. I find footprints in the bread.', thanks: 'Clean flour at last.', gold: 180, finds: { 'bat wing': 3 } },
  brother: { by: 'agnes', title: "The miller's brother", level: 4, type: 'rescue', n: 1, thing: 'brother', icon: 'who:folk_brother', ask: "My brother Tam went into Spinner's Deep for a bet. That was on Tuesday.", thanks: 'Tam! You are in so much trouble.', gold: 350, gems: 2 },
  gear:    { by: 'agnes', title: 'A wheel for the windmill', level: 8, type: 'find', n: 1, thing: 'brass cogwheel', icon: 'q:cog', ask: 'The mill needs a new cogwheel. The pumps in the Turquoise Cistern use the same size. I made a cloak for whoever fetches one.', thanks: 'It fits. Listen to it turn!', gold: 420, gift: 'patchCloak' },
  // Orla, in the old orchard
  seeds:   { by: 'orla', title: 'Glowing seeds', level: 1, type: 'find', n: 4, thing: 'glowing seed', icon: 'q:seed', ask: 'I want to grow a tree that shines at night. There are glowing seeds in Glowcap Hollow. Four, please.', thanks: 'I will plant them tonight.', gold: 120, gems: 1 },
  apple:   { by: 'orla', title: 'The golden apple', level: 5, type: 'find', n: 1, thing: 'golden apple', icon: 'q:apple', ask: 'My grandfather threw a golden apple down Sporefall in a temper. I would like it back.', thanks: 'Heavier than I remember.', gold: 420, finds: { 'spore cap': 3 } },
  bell:    { by: 'orla', title: 'The orchard bell', level: 9, type: 'find', n: 1, thing: 'orchard bell', icon: 'bell', ask: 'They took the orchard bells to the Orange Kilns to melt them down. I think two are still there. Bring one to me and keep the other.', thanks: 'I will ring it every evening.', gold: 560, gift: 'bell' },
  // Brother Moss, at the hidden shrine
  blue:    { by: 'moss', title: 'Blue mushrooms', level: 5, type: 'find', n: 4, thing: 'blue mushroom', icon: 'q:blue', ask: 'Four blue mushrooms grow in Sporefall, and nowhere else. They are for soup.', thanks: 'Soup tonight. Thank you.', gold: 400, finds: { 'spore cap': 3 } },
  snail:   { by: 'moss', title: 'A slow friend', level: 7, type: 'rescue', n: 1, thing: 'snail', icon: 'q:snail', ask: 'My snail Harold set out for the Peachstone Steps last spring. He will have arrived by now. Please carry him back.', thanks: 'Harold! Tell me everything.', gold: 420, gems: 3 },
  book:    { by: 'moss', title: 'The borrowed book', level: 10, type: 'find', n: 1, thing: 'old book', icon: 'q:book', ask: 'I lent a book to a man in the Lilac Vaults. He has not finished it. He has had sixty years.', thanks: 'He has folded down the corners of the pages. Monster.', gold: 780, gems: 5 },
  // Nan Pike, in the cove
  crates:  { by: 'nan', title: 'Three crates', level: 8, type: 'find', n: 3, thing: 'crate', icon: 'q:crate', ask: 'I keep three crates in the Turquoise Cistern. Do not open them. Just bring them.', thanks: 'You did not look inside? Good.', gold: 560, finds: { 'crab claw': 2 } },
  purse:   { by: 'nan', title: 'The chest that ate my purse', level: 9, type: 'hunt', n: 1, mob: 'mimic', name: "Nan's Purse", icon: 'purse', ask: 'I put my purse in a chest in the Orange Kilns and the chest ate it. It has teeth. Beat it and we share.', thanks: 'Chewed, but all there. Your half.', gold: 800 },
  last:    { by: 'nan', title: 'One last crate', level: 11, type: 'find', n: 1, thing: 'locked crate', icon: 'q:crate', ask: 'There is one more crate, in the Citrine Keep. After this one I retire.', thanks: 'That is me finished. Probably.', gold: 1200, gems: 8 },
  // Ivo, at the stone circle
  stone1:  { by: 'ivo', title: 'The first missing stone', level: 3, type: 'find', n: 1, thing: 'carved stone', icon: 'q:stone', ask: 'Three carved stones are missing from this circle. The first is in Dusk Depths.', thanks: 'One back. Two to go.', gold: 200, finds: { 'crystal shard': 3 } },
  stone2:  { by: 'ivo', title: 'The second missing stone', level: 8, type: 'find', n: 1, thing: 'carved stone', icon: 'q:stone', ask: 'The second stone is under water, or near it, in the Turquoise Cistern.', thanks: 'Two. The circle is humming. Can you hear it?', gold: 500, gems: 3 },
  stone3:  { by: 'ivo', title: 'The last missing stone', level: 11, type: 'find', n: 1, thing: 'carved stone', icon: 'q:stone', ask: 'The last stone was built into the Citrine Keep. When the circle is whole I have a ring for you.', thanks: 'Whole again. The ring is yours.', gold: 900, gift: 'ring' },
  // Celeste, in the Painted Hills
  red:     { by: 'celeste', title: 'Red paint', level: 6, type: 'find', n: 3, thing: 'rose', icon: 'q:rose', ask: 'I make my paint myself. For red I need three roses from the Rosestone Cellars.', thanks: 'What a red!', gold: 330, finds: { 'wasp wing': 2 } },
  sky:     { by: 'celeste', title: 'Blue paint', level: 8, type: 'find', n: 3, thing: 'lump of blue clay', icon: 'q:clay', ask: 'For blue I need clay from the Turquoise Cistern. Three lumps.', thanks: 'Now I can do the sky.', gold: 520, finds: { 'crab claw': 3 } },
  yellow:  { by: 'celeste', title: 'Yellow paint', level: 11, type: 'find', n: 3, thing: 'yellow chalk', icon: 'q:chalk', ask: 'For yellow I need chalk from the Citrine Keep. Three pieces. I know it is a long way down.', thanks: 'The painting is finished. You are in it.', gold: 1100, finds: { 'lamp glass': 4 } },
  // Captain Rusk, by the bridge in the hills
  tom:     { by: 'rusk', title: 'Wanted: Long Tom', level: 7, type: 'hunt', n: 1, mob: 'frog', name: 'Long Tom', icon: 'find:frog skin', ask: 'Long Tom, a frog. Wanted for swallowing hats on the bridge. Last seen in the Peachstone Steps.', thanks: 'Eleven hats recovered.', gold: 420, finds: { 'frog skin': 3 } },
  cinder:  { by: 'rusk', title: 'Wanted: Cinder', level: 9, type: 'hunt', n: 1, mob: 'salamander', name: 'Cinder', icon: 'find:fire scale', ask: 'Cinder, a fire lizard. Wanted for burning down two hay carts and a toll booth. Hides in the Orange Kilns.', thanks: 'The hay carts are safe.', gold: 660, finds: { 'fire scale': 3 } },
  ninth:   { by: 'rusk', title: 'Wanted: the Ninth Guard', level: 11, type: 'hunt', n: 1, mob: 'golem', name: 'The Ninth Guard', icon: 'find:golem brick', ask: 'The Citrine Keep had eight stone guards. Somebody has counted nine. Find the extra one and stop it.', thanks: 'Eight again. I can sleep.', gold: 1300, finds: { 'golem brick': 4 } },
};
// The residents' quests. Pay is higher than the older ones because the dungeons they ask for are further on (levels 12 to 16 earn far more).
Object.assign(QUESTS, {
  // Mara, the weaver (5 people)
  silk:    { by: 'mara', title: 'Silk for the loom', level: 4, type: 'find', n: 4, thing: 'spool of silk thread', icon: 'find:spider silk', ask: 'I am out of silk thread, and the best is spun in Spinner\'s Deep. Four spools would keep the loom going all winter.', thanks: 'Strong and fine. Thank you.', gold: 700, finds: { 'spider silk': 4 } },
  cloth:   { by: 'mara', title: 'The lost bolt of cloth', level: 7, type: 'find', n: 1, thing: 'bolt of cloth', icon: 'q:parcel', ask: 'A bolt of blue cloth went down the Peachstone Steps on the back of a peddler. It was meant for a wedding dress.', thanks: 'A little damp, and the right blue. The wedding is saved.', gold: 1100, gems: 3 },
  // Fenn, the carpenter (15 people)
  nails:   { by: 'fenn', title: 'Nails for the new roofs', level: 9, type: 'find', n: 3, thing: 'bundle of nails', icon: 'q:crate', ask: 'The new houses need a great many nails. A smith in the Orange Kilns left three bundles behind. Please bring them.', thanks: 'Straight and sharp. That is two roofs.', gold: 1800, finds: { 'fire scale': 3 } },
  beam:    { by: 'fenn', title: 'The beam thief', level: 11, type: 'hunt', n: 1, mob: 'golem', name: 'The Beam Thief', icon: 'find:golem brick', ask: 'A stone guard in the Citrine Keep keeps carrying off my roof beams. Stop it, and I will not charge you for the next fence.', thanks: 'The beams are back. Most of them.', gold: 2600, gems: 4, finds: { 'golem brick': 4 } },
  // Edith, the schoolteacher (30 people)
  glass:   { by: 'edith', title: 'Glass for the window', level: 12, type: 'find', n: 3, thing: 'piece of coloured glass', icon: 'find:lamp glass', ask: 'The school window is plain, and the children would like it coloured. There is plenty of old glass in the Glass Cathedral. Three pieces, please.', thanks: 'The classroom is red and blue all morning now.', gold: 6000, gems: 6 },
  tortoise: { by: 'edith', title: 'The school tortoise', level: 13, type: 'rescue', n: 1, thing: 'school tortoise', icon: 'q:snail', ask: 'The class tortoise walked into the Mosaic Grottoes on the last day of term. It is slow, so it will not have got far. Please bring it back.', thanks: 'Gerald! The children will cheer.', gold: 8500, gems: 8 },
  // Ada, the lamplighter (45 people)
  oil:     { by: 'ada', title: 'Oil for the lamps', level: 14, type: 'find', n: 4, thing: 'jar of lamp oil', icon: 'q:jar', ask: 'The town has so many lamps now that I run out of oil. There are sealed jars of it in the Obsidian Spire. Four will last a month.', thanks: 'They burn clean and bright. The new streets look lovely.', gold: 12000, gems: 10 },
  snuffer: { by: 'ada', title: 'The lamp snuffer', level: 16, type: 'hunt', n: 1, mob: 'wisp', name: 'The Lamp Snuffer', icon: 'find:lamp glass', ask: 'A wisp comes out of the Garnet Citadel at night and puts out my lamps one by one. It lives down there. Beat it.', thanks: 'Not one lamp out tonight. Not one.', gold: 18000, gems: 12 },
});
for (const [id, q] of Object.entries(QUESTS)) q.id = id;
export const QUESTS_AT_ONCE = 4, ASK_AGAIN = 8 * 3600;      // how many can be under way together; seconds before a quest that has been done is asked for again
const listOf = (by) => Object.values(QUESTS).filter((q) => q.by === by);

// Places off the trails that cannot be seen until somebody looks behind the trees. Each holds something, and somebody.
export const PLACES_HIDDEN = {
  orchard: { name: 'The old orchard', area: 1, hint: 'The trees stand in rows here, with bramble grown over them. It smells of apples.', blurb: 'An orchard nobody has picked for years. Orla has kept it going on her own.', gold: 15, finds: { glowcap: 3 } },
  shrine:  { name: 'The hidden shrine', area: 1, hint: 'There is a gap between these trees, and the sound of water.', blurb: 'A small pool with a stone shrine beside it. Brother Moss lives here. He says visitors are rare.', gold: 15, gems: 2 },
  cove:    { name: "Nan's cove", area: 1, hint: 'A plank is lying across the mud, and there is a lantern behind the trees.', blurb: 'A landing place at the edge of the island, with crates stacked under a sheet. Nan Pike would rather you had not seen it.', gold: 40 },
  circle:  { name: 'The stone circle', area: 1, hint: 'The air hums here. Something tall and grey stands behind the pines.', blurb: 'A ring of old stones with three gaps in it. Ivo looks after them.', gold: 15, finds: { 'crystal shard': 4 } },
  meadow:  { name: 'The quiet meadow', area: 1, hint: 'Petals are blowing out between these trunks.', blurb: 'A round meadow full of flowers. Adventurers come here when they want to be left alone.', gold: 10, gems: 3 },
  lake:    { name: 'The glass lake', area: 2, hint: 'Something bright is shining through the leaves.', blurb: 'A small lake, so still that it looks like glass. Old coins lie along the bottom.', gold: 50, gems: 2 },
  garden:  { name: "The painters' garden", area: 2, hint: 'Somebody has hung coloured cloth behind these trees.', blurb: 'Every flower here was planted by colour. This is where the hills got their paint.', gold: 30, finds: { 'lamp glass': 1, 'fire scale': 1 } },
};

// What somebody has to say at the moment: { state: 'offer' | 'active' | 'ready' | 'wait' | 'none', quest, entry, again }
export function askOf(by, log, found = [], now = 0) {
  const G = GIVERS[by]; if (!G || (G.place && !found.includes(G.place)) || (G.people && (log.people || 0) < G.people)) return { state: 'none' };      // a resident has not moved in yet
  const list = listOf(by), entry = log.active.find((e) => QUESTS[e.id] && QUESTS[e.id].by === by);
  if (entry) { const quest = QUESTS[entry.id]; return { state: entry.got >= quest.n ? 'ready' : 'active', quest, entry, again: !!log.done[entry.id] }; }
  const fresh = list.find((q) => !log.done[q.id]); if (fresh) return { state: 'offer', quest: fresh, again: false };
  const left = (q) => ((log.back || {})[q.id] || 0) - now, ready = list.filter((q) => left(q) <= 0);      // each one done comes round again after a while
  if (!ready.length) return { state: 'wait', wait: Math.min(...list.map(left)) };
  const quest = ready[ready.reduce((n, q) => n + log.done[q.id], 0) % ready.length];
  return { state: 'offer', quest, again: true };
}
// What a quest pays. One done before pays half the gold, and nothing that cannot be had twice.
export function payOf(quest, again) { return again ? { gold: Math.round(quest.gold / 2 / 10) * 10, gems: 0, finds: quest.finds || {}, gift: null } : { gold: quest.gold, gems: quest.gems || 0, finds: quest.finds || {}, gift: quest.gift || null }; }
export const taskOf = (q) => (q.type === 'find' ? `Find ${q.n > 1 ? `${q.n} ${q.thing.startsWith('lump') ? 'lumps of blue clay' : q.thing === 'yellow chalk' ? 'pieces of yellow chalk' : q.thing.includes(' of ') ? q.thing.replace(' of ', 's of ') : q.thing + 's'}` : `the ${q.thing}`}` : q.type === 'rescue' ? `Bring home the ${q.thing}` : `Beat ${q.name}`);
// The quests that go along with a run of a dungeon: what is still wanted there, unless somebody is already out after it.
export function questsFor(level, log, runs) {
  return log.active.filter((e) => QUESTS[e.id] && QUESTS[e.id].level === level && e.got < QUESTS[e.id].n && !runs.some((r) => (r.quests || []).some((q) => q.id === e.id)))
    .map((e) => { const q = QUESTS[e.id]; return { id: q.id, type: q.type, n: q.n - e.got, icon: q.icon, title: q.title, ...(q.thing ? { thing: q.thing } : {}), ...(q.mob ? { mob: q.mob, name: q.name } : {}) }; });
}
