// An adventurer's value: everything they have brought home from the dungeons, counted as gold. A gem counts as
// VALUE.gem gold, finds count at the trader's price, artefacts at the collector's price, caught monsters at the
// hunter's. The more they are worth, the more the shops think of them: from VALUE.from on they get VALUE.least off
// everything bought for them, rising evenly on a long scale to VALUE.most off at VALUE.top.
// Every run they come home from is kept in hero.record (the newest VALUE.keep of them); hero.worth is the running total.
import { MATERIAL_PRICE } from './buildings.js';
import { ARTEFACTS } from './artefacts.js';

export const VALUE = { gem: 15, keep: 200, from: 250, top: 1000000, least: 0.01, most: 0.4 };

const findWorth = (k) => (k.startsWith('art:') ? (ARTEFACTS[k.slice(4)] || {}).price || 0 : MATERIAL_PRICE[k] || 3);
export const haulValue = (h) => Math.round((h.gold || 0) + (h.gems || 0) * VALUE.gem
  + Object.entries(h.materials || {}).reduce((a, [k, v]) => a + v * findWorth(k), 0)
  + Object.values(h.caught || {}).reduce((a, q) => a + (q.gold || 0), 0));

// what share comes off: 0, then 0.01 to 0.4 in whole percents
export function discountOf(hero) {
  const w = (hero && hero.worth) || 0; if (w < VALUE.from) return 0;
  const t = Math.min(1, Math.log(w / VALUE.from) / Math.log(VALUE.top / VALUE.from));
  return Math.floor((VALUE.least + (VALUE.most - VALUE.least) * t) * 100 + 1e-9) / 100;
}
// the value at which the next whole percent comes, or null at the top
export function nextDiscountAt(hero) {
  const now = discountOf(hero); if (now >= VALUE.most) return null;
  const p = now ? now + 0.01 : VALUE.least, t = (p - VALUE.least) / (VALUE.most - VALUE.least);
  return Math.ceil(VALUE.from * Math.pow(VALUE.top / VALUE.from, t));
}
export const priceFor = (hero, cost) => (cost > 0 ? Math.max(1, Math.round(cost * (1 - discountOf(hero)))) : cost);

// a run they have come home from: added to their record and their value
export function noteRun(hero, entry) {
  const value = haulValue(entry);
  hero.worth = (hero.worth || 0) + value;
  (hero.record ||= []).push({ ...entry, value });
  if (hero.record.length > VALUE.keep) hero.record.splice(0, hero.record.length - VALUE.keep);
  return value;
}
