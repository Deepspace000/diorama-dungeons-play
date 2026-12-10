// Artefacts: old things found now and then in a hidden room, carried home and sold to the collectors who stand about
// the village. Each collector wants the artefacts of a run of dungeons. The first of each one a collector is given goes
// into their collection and pays its full price; any more of it pays half. A finished collection pays its whole worth
// again, once.
// In a run an artefact is carried out by hand like the treasure's finds (src/sim/run.js lootSecret), as a find named
// 'art:<id>'; at home it sits among the finds (game.materials) until it is sold. game.collected[id] marks the ones given.

export const ART = { chance: 0.3, again: 0.5 };      // how often a hidden room holds one; what a second one of a kind pays

export const COLLECTORS = {
  wynn:  { name: 'Old Wynn, the antiquary', sprite: 'folk_antiquary', from: [1, 5], hello: 'I buy old things from under the hills. Bring me what you find behind the cracked walls.', done: 'Every piece is here. Thank you. I can die happy, but not yet.' },
  rosa:  { name: 'Rosa, the curio dealer', sprite: 'folk_curios', from: [6, 11], hello: 'Painted cellars and old keeps hide pretty things. I pay well for them.', done: 'The whole set. My shop has never looked so good.' },
  quill: { name: 'Professor Quill', sprite: 'folk_professor', from: [12, 16], hello: 'The castles hold relics of the people who built them. I am writing a book about them.', done: 'The book is finished. Your name is in it.' },
  nova:  { name: 'Nova, the star-gazer', sprite: 'folk_stargazer', from: [17, 20], hello: 'Things from the Far Wilds, and from the sky. I want all of them.', done: 'All of them. Now I can see the whole sky.' },
};

// [id, name, what it is, dungeon]
const LIST = [
  ['acorn', 'Glowing acorn', 'A carved wooden acorn that glows in the dark.', 1],
  ['badge', 'Burrow badge', 'A tin badge with a mole on it.', 2],
  ['spoon', 'Root spoon', 'A spoon carved from one long root.', 2],
  ['lantern', 'Tiny lantern', 'A lantern the size of a thumb. It still works.', 3],
  ['dice', 'Bone dice', 'Two dice made of bone. One always rolls a six.', 3],
  ['spindle', 'Silver spindle', 'A spindle wound with very fine silk.', 4],
  ['brooch', 'Spider brooch', 'A brooch shaped like a spider, with eight tiny gems.', 4],
  ['jar', 'Spore jar', 'A sealed jar with a glowing cloud inside.', 5],
  ['flute', 'Mushroom flute', 'A flute cut from a dried mushroom stem.', 5],
  ['cork', 'Gold cork', 'A cork from a very old bottle of wine, painted gold.', 6],
  ['goblet', 'Rose goblet', 'A pink stone goblet.', 6],
  ['tile', 'Peach tile', 'A floor tile with a painted peach.', 7],
  ['bell', 'Step bell', 'A small brass bell that rang on the stairs.', 7],
  ['shell', 'Turquoise shell', 'A sea shell from a cistern far from the sea.', 8],
  ['tap', 'Brass tap', 'A tap from the old water pipes.', 8],
  ['pot', 'Little kiln pot', 'A clay pot, still warm.', 9],
  ['stamp', "Potter's stamp", 'The stamp a potter pressed into every pot.', 9],
  ['key', 'Lilac key', 'A key to a vault nobody can find.', 10],
  ['vial', 'Scent vial', 'A glass vial. It smells of lilac.', 10],
  ['seal', 'Citrine seal', 'A yellow stone seal with a crown cut into it.', 11],
  ['chess', 'Chess knight', 'A knight from a chess set. The rest are lost.', 11],
  ['pane', 'Stained glass pane', 'A small pane of coloured glass from a window.', 12],
  ['censer', 'Silver censer', 'A swinging pot for burning sweet smoke.', 12],
  ['mosaic', 'Mosaic fish', 'A fish made of tiny coloured stones.', 13],
  ['cup', 'Grotto cup', 'A cup made from a shell.', 13],
  ['mirror', 'Black mirror', 'A mirror of polished obsidian.', 14],
  ['crown', 'Spire crown', 'A small black crown.', 14],
  ['compass', 'Green compass', 'A copper compass gone green. It points to the way out.', 15],
  ['map', 'Labyrinth map', 'A map of the labyrinth. It is wrong.', 15],
  ['ring', 'Garnet ring', 'A gold ring with a dark red stone.', 16],
  ['banner', 'Citadel banner', 'A torn banner from the walls.', 16],
  ['nest', 'Bird nest', 'A nest woven from silver grass.', 17],
  ['carving', 'Wood carving', 'A carving of a bear, made by someone long gone.', 17],
  ['glass', 'Desert glass', 'Green glass made when lightning hit the sand.', 18],
  ['scarab', 'Stone scarab', 'A beetle carved in red stone.', 18],
  ['feather', 'Storm feather', 'A grey feather that crackles when you touch it.', 19],
  ['kite', 'Lost kite', 'A child\'s kite that flew up to the clouds.', 19],
  ['meteor', 'Star stone', 'A small black stone that fell from the sky.', 20],
  ['lens', 'Moon lens', 'A glass lens. Through it the moon looks close.', 20],
];

export const ARTEFACTS = Object.fromEntries(LIST.map(([id, name, does, at]) => [id, { id, name, does, at, price: Math.round((25 + at * at * 2) / 5) * 5 }]));
export const artefactsAt = (dungeon) => Object.values(ARTEFACTS).filter((a) => a.at === dungeon).map((a) => a.id);
export const collectorOf = (id) => Object.keys(COLLECTORS).find((k) => { const [lo, hi] = COLLECTORS[k].from; return ARTEFACTS[id].at >= lo && ARTEFACTS[id].at <= hi; });
export const wantedBy = (c) => Object.values(ARTEFACTS).filter((a) => a.at >= COLLECTORS[c].from[0] && a.at <= COLLECTORS[c].from[1]);
export const isArt = (find) => find.startsWith('art:');
// what a collector pays for one, given what they already have
export const artPay = (id, collected) => (collected && collected[id] ? Math.round(ARTEFACTS[id].price * ART.again) : ARTEFACTS[id].price);
export const setWorth = (c) => wantedBy(c).reduce((a, x) => a + x.price, 0);
