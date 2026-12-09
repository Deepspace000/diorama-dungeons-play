// Residents' houses: the money sink for the late game. They are bought one at a time, in this order.
// Each one puts up a house on new ground at the edge of the town, with a garden and a fenced field of its
// own, pushes the woods back, brings in a family, and adds to the town score. As the number of people
// grows, new people move in who have jobs to ask for (the givers marked `people` in quests.js).
// The town's drawing of all this is in src/town.js (the zones) and src/townwin.js (the card).

// price: gold from the pot. people: how many move in. The prices go up by about half each time.
export const HOUSES = [
  { price: 2500, people: 2 },
  { price: 3800, people: 3 },
  { price: 5600, people: 3 },
  { price: 8400, people: 3 },
  { price: 12500, people: 4 },
  { price: 19000, people: 4 },
  { price: 28000, people: 4 },
  { price: 43000, people: 5 },
  { price: 64000, people: 5 },
  { price: 96000, people: 5 },
  { price: 145000, people: 4 },
  { price: 215000, people: 5 },
  { price: 325000, people: 5 },
  { price: 490000, people: 5 },
];
export const HOUSE_COUNT = HOUSES.length;
export const BASE_POPULATION = 20;          // who lives in the town before any of this: the cottages round the square

// How many people live in the first n residents' houses.
export const residentsOf = (n) => HOUSES.slice(0, Math.max(0, Math.min(HOUSE_COUNT, n | 0))).reduce((a, h) => a + h.people, 0);
export const populationOf = (n) => BASE_POPULATION + residentsOf(n);
// The next house to buy, with its number (1 to HOUSE_COUNT), or null when all are built.
export const nextHouse = (n) => (n >= HOUSE_COUNT ? null : { n: n + 1, ...HOUSES[n] });
// The score each house adds to the town's: one, like any other building.
export const HOUSE_SCORE = 1;
export const gold = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');      // 12500 -> "12,500"

// A residents' number in a plain sentence, for the card.
export function houseWords(built) {
  const next = nextHouse(built);
  if (!next) return `All ${HOUSE_COUNT} houses are built. ${populationOf(built)} people live in the town.`;
  return `House ${next.n} of ${HOUSE_COUNT}: ${gold(next.price)} gold. ${next.people} people would move in.`;
}
