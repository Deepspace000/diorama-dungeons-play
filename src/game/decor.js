// Decorations bought for settled dungeons. Each dungeon has the same seven, bought in order; the n-th one owned
// is shown at the mouth and adds its score to the town while the dungeon is settled. When monsters overrun the
// dungeon they stay (and are kept in the save) but count for nothing and are hidden until it is settled again.
// A dearer dungeon costs more: the price is the base price times DEAR(id).
import { DUNGEONS } from '../levels.js';

export const DECOR = [
  { id: 'beds', name: 'Flower beds', cost: 300, score: 1, blurb: 'Two raised beds of flowers either side of the way in.', inside: 'Big gardens between the houses: stone-edged beds of flowers, tall flowers, a path through each, a rose trellis, and vegetable patches.' },
  { id: 'baskets', name: 'Hanging baskets', cost: 800, score: 1, blurb: 'Baskets of blooms hung from the doorway.', inside: 'Hanging baskets on the houses, fuller window boxes, and more flower lattices on the walls.' },
  { id: 'topiary', name: 'Clipped bushes', cost: 2000, score: 2, blurb: 'Round bushes in stone pots, trimmed by a patient gardener.', inside: 'Trimmed hedges round the gardens and along the walkways, and round bushes in stone pots.' },
  { id: 'benches', name: 'Benches and lamps', cost: 4500, score: 2, blurb: 'Two benches to sit on and lamps to light them.', inside: 'Benches and decorative iron street lamps along the walkways. Their warm light is added to the dungeon\'s own glow.' },
  { id: 'fountain', name: 'A fountain', cost: 9000, score: 3, blurb: 'A stone fountain on the lawn, always running.', inside: 'A stone fountain on the floor with the most houses.' },
  { id: 'statue', name: 'A statue', cost: 18000, score: 4, blurb: 'A stone statue of a brave adventurer on a plinth.', inside: 'Framed paintings and tapestries on the walls, and a small statue on a plinth.' },
  { id: 'arch', name: 'A flower arch', cost: 36000, score: 5, blurb: 'A great arch of leaves and blooms over the path, with lanterns.', inside: 'Wrought iron gates at the ladders and floor ends, and a flowering stone archway over the walkway.' },
];
export const DECOR_SCORE = DECOR.reduce((n, d) => n + d.score, 0);
export const DEAR = (dungeon) => 1 + 0.2 * (Math.max(1, Number(dungeon)) - 1);      // the first dungeon is cheapest; the eleventh costs three times as much
export const decorPrice = (dungeon, n) => (DECOR[n] ? Math.round((DECOR[n].cost * DEAR(dungeon)) / 50) * 50 : 0);

// What a dungeon has: how many are placed, the next one (if any) with its price, and the score it is giving now.
export function decorOf(game, dungeon, settled) {
  const n = Math.min(DECOR.length, Number(((game.decor || {})[dungeon]) || 0)), next = DECOR[n] || null;
  return { n, placed: DECOR.slice(0, n), next, price: next ? decorPrice(dungeon, n) : 0, score: settled ? DECOR.slice(0, n).reduce((t, d) => t + d.score, 0) : 0, all: n >= DECOR.length };
}
export const decorTotal = (game, settledOf) => Object.keys(DUNGEONS).reduce((t, id) => t + decorOf(game, id, settledOf(id)).score, 0);
