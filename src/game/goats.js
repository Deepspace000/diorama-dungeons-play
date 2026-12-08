// The village goats. Anybody can feed them, and it takes a great deal of feeding before one is ready to trust
// somebody. Then it picks up with an adventurer of your choosing, follows them about the town and goes down
// dungeons with them to fight. Each trip makes it hungry again; a hungry one stays at home.
export const GOATS = [{ id: 1, name: 'Bramble', coat: 'goat1' }, { id: 2, name: 'Nettle', coat: 'goat2' }, { id: 3, name: 'Duchess', coat: 'goat3' }];
export const GOAT = { cost: 10, gives: 4, trip: 12, hurt: 30, least: 40 };      // gold for a feed, what it adds out of 100, what a trip and being hurt take away, and the least it will set out on
export const freshGoats = () => GOATS.map((g) => ({ id: g.id, fed: 0, tame: false, with: null }));
export const goatOf = (id) => GOATS.find((g) => g.id === id);
export const goatGoes = (g) => g.tame && !!g.with && g.fed >= GOAT.least;
