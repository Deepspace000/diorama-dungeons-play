// The village goats. Anybody can feed them, and it takes a great deal of feeding before one is ready to trust
// somebody. Then it picks up with an adventurer of your choosing, follows them about the town and goes down
// dungeons with them to fight. Each trip makes it hungry again; a hungry one stays at home.
export const GOATS = ['Scratch', 'Lumpy', 'Gary', 'Biscuit', 'Blip', 'Chompy'].map((name, i) => ({ id: i + 1, name, coat: 'goat' + (i + 1) }));
export const GOAT = { cost: 20, gives: 4, trip: 12, hurt: 30, least: 40 };      // gold for a feed, what it adds out of 100, what a trip and being hurt take away, and the least it will set out on
// How good it is in a fight: a sidekick, not another adventurer. Its health and the weight of its butt are shares of its
// adventurer's; wait is the seconds between butts, and cover how often it gets in the way of a blow meant for them.
export const BUTT = { health: 0.4, might: 0.3, wait: 2.4, cover: 0.08 };
export const freshGoats = () => GOATS.map((g) => ({ id: g.id, fed: 0, tame: false, with: null, health: 1 }));
// a save from when there were fewer goats gets the others
export const allGoats = (have) => freshGoats().map((g) => (have || []).find((q) => q.id === g.id) || g);
export const goatOf = (id) => GOATS.find((g) => g.id === id);
// A goat never dies. One that has been hurt goes home and grazes until it is better: this much of its health a minute,
// and at least this much before it will follow anybody down again.
export const GRAZE = { perMin: 0.1, home: 0.1, least: 0.6 };
export const goatWell = (g) => (g.health ?? 1) >= GRAZE.least;
export const goatGoes = (g) => g.tame && !!g.with && g.fed >= GOAT.least && goatWell(g);
