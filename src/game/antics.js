// What adventurers get up to in the village between runs. A few times a day, while one is at home, something may happen
// that goes in their record (hero.antics, the newest ANTICS.keep). Nothing comes of it: it is there to be read.
// Each personality has its own lines; ANY are for everybody. A line with `at` needs that building in the village.

import { DUNGEONS } from '../levels.js';

export const ANTICS = { keep: 150, gap: [4, 9], chance: 0.75, catchUp: 6 };      // gap: hours between chances; chance: that something happens

const ANY = [
  { t: 'Fell asleep in the bath at the tavern. Woke up very wrinkled.' },
  { t: 'Lost a staring contest with a goat. Wants a rematch.' },
  { t: 'Tried to pay for a drink with a dungeon pebble. It did not work.' },
  { t: 'Got their head stuck in a barrel looking for a coin. The innkeeper got them out.' },
  { t: 'Put their boots on the wrong feet and walked about like that all morning.' },
  { t: 'Told the notice board it was doing a good job.' },
  { t: 'Fed half a pie to a cat that is not theirs. The cat now follows them everywhere.' },
  { t: 'Spent an hour polishing their sword, then dropped it in the well.' },
  { t: 'Slept on the roof by mistake. Nobody knows how they got up there.' },
  { t: 'Sat on a hedgehog. Both are fine.' },
];

const BY_VOICE = {
  optimistic: [
    { t: 'Thanked the rain for coming. Got very wet.' },
    { t: 'Gave the innkeeper a gold star for the soup. The soup was cold.' },
    { t: 'Started a sing-along at the tavern. Nobody joined in. Sang all three verses anyway.' },
    { t: 'Waved at every villager in the square, twice. Their arm is tired now.' },
    { t: 'Planted a flower in a crack in the road. A cart ran it over. Planted another one.' },
    { t: 'Told a crying child that slimes are mostly friendly. They are not.' },
    { t: 'Signed up to every job on the notice board, including one for a baker.' },
  ],
  angry: [
    { t: 'Had a tantrum and broke the inn sign. Feels bad now.' },
    { t: 'Shouted at a chicken for looking at them. The chicken won.' },
    { t: 'Kicked a bucket. It was full. Mopped the tavern floor after.' },
    { t: 'Argued with the notice board for ten minutes. The notice board did not answer.' },
    { t: 'Slammed the tavern door so hard the door fell off. Put it back on, upside down.' },
    { t: 'Told the weather to stop it. It did not stop it.' },
    { t: 'Threw a mug at a wasp. Missed the wasp. Hit the innkeeper. Paid for the mug.' },
    { t: 'Was banned from the bar for one hour for growling at the darts.' },
  ],
  funny: [
    { t: 'Annoyed a villager by cracking jokes. Was asked politely to leave.' },
    { t: 'Put a slime in the innkeeper\'s bed as a joke. The slime did not find it funny either.' },
    { t: 'Told the same joke about a skeleton eleven times. Laughed every time.' },
    { t: 'Swapped every sign in the village around. The tavern is now the blacksmith.' },
    { t: 'Wore a bucket as a hat to dinner. Kept it on all night.' },
    { t: 'Did impressions of the monsters at the tavern. A child cried at the bat one.' },
    { t: 'Tried to teach the park cat a trick. The cat taught them one instead.', at: 'park' },
    { t: 'Asked the blacksmith for a sword made of cheese. Was not given one.', at: 'smith' },
  ],
  chatty: [
    { t: 'Talked to a villager for three hours. The villager fell asleep at hour two.' },
    { t: 'Told the innkeeper their whole life story. Then started it again from the top.' },
    { t: 'Made friends with a fence post. Told it about the last dungeon in detail.' },
    { t: 'Kept the trader talking so long the shop missed lunch.', at: 'trader' },
    { t: 'Asked every person in the square how their day was. Wrote the answers down.' },
    { t: 'Talked through the whole of a quiet evening at the tavern. It was meant to be quiet.' },
    { t: 'Followed a villager on their errands to keep chatting. Carried their shopping home for them.' },
  ],
  quiet: [
    { t: 'Sat in the corner of the tavern all day. Said "yes" once.' },
    { t: 'Nodded at a goat. The goat nodded back. Best talk they had all week.' },
    { t: 'Was so quiet at dinner that the innkeeper cleared their plate while they were still eating.' },
    { t: 'Hid behind a barrel when somebody waved. Came out an hour later.' },
    { t: 'Wrote "hello" on a note and left it for the innkeeper. Then took it back.' },
    { t: 'Fixed the squeaky tavern door without telling anyone. Nobody noticed.' },
    { t: 'Read a whole book in the library without turning on a lamp.', at: 'library' },
  ],
  rigid: [
    { t: 'Straightened every picture in the tavern. Then measured them.' },
    { t: 'Queued for the bar for twenty minutes. There was nobody else there.' },
    { t: 'Wrote a list of rules for the park bench. Pinned it to the bench.', at: 'park' },
    { t: 'Reported a villager for walking on the left. There is no rule about this.' },
    { t: 'Refused to eat soup that was not exactly hot. Waited for the next pot.' },
    { t: 'Sorted the tavern\'s spoons by size. The innkeeper cannot find any spoons now.' },
    { t: 'Asked the blacksmith for a receipt for looking at a sword.', at: 'smith' },
  ],
  dark: [
    { t: 'Asked a villager where they would like to be buried. Then asked where the villager would like to be buried.' },
    { t: 'Painted their room black. The innkeeper painted it back. They painted it black again.' },
    { t: 'Told the children a bedtime story. The children are still awake.' },
    { t: 'Brought a skull to dinner as a guest. Set a place for it.' },
    { t: 'Said the sunset looked like the end of the world. Meant it as a compliment.' },
    { t: 'Wrote a poem about a dead moth. Read it out at the tavern. Two people clapped.' },
    { t: 'Asked the trader if they sell coffins in small. Bought a candle instead.', at: 'trader' },
  ],
  depressed: [
    { t: 'Sighed so loudly at breakfast that the innkeeper gave them a free egg.' },
    { t: 'Sat in the rain on purpose. Said it suited the mood.' },
    { t: 'Was told a joke. Said "that is sad, really". The teller agreed.' },
    { t: 'Won a game of cards at the tavern. Said it would not last.' },
    { t: 'Stared at the well for an hour. The well did not cheer them up.' },
    { t: 'Was given a flower by a child. Said thank you and cried a bit.' },
    { t: 'Went for a walk in the park. Came back sadder, but with a nice stick.', at: 'park' },
  ],
  neurotic: [
    { t: 'Checked the tavern door was locked nine times. It was a different door.' },
    { t: 'Washed their hands until the soap ran out. Then worried about the soap.' },
    { t: 'Counted their gold, then counted it again, then asked the innkeeper to count it.' },
    { t: 'Could not sleep because the bed was facing the wrong way. Turned the bed round.' },
    { t: 'Read the label on a healing draught forty times. Did not drink it.' },
    { t: 'Asked the blacksmith if their sword was too sharp. Then if it was too blunt.', at: 'smith' },
    { t: 'Made a list of everything that could go wrong next run. It took all day.' },
  ],
  scared: [
    { t: 'Screamed at their own shadow in the square. Then said sorry to it.' },
    { t: 'Slept with a candle on, under the bed, holding a spoon.' },
    { t: 'Ran from a mouse in the tavern kitchen. The mouse also ran.' },
    { t: 'Asked a villager to walk them to the well. In the daytime.' },
    { t: 'Hid in a barrel during a thunderstorm. Came out when the innkeeper rolled it.' },
    { t: 'Was startled by a butterfly in the park and fell in the pond.', at: 'park' },
    { t: 'Jumped when the dinner bell rang at the tavern. Then jumped again at the next ring.' },
  ],
};

export const anticLines = (voice) => [...(BY_VOICE[voice] || []), ...ANY];
export const ALL_ANTICS = { ANY, ...BY_VOICE };

// a number from 0 to 1 that is always the same for the same adventurer at the same moment
const dice = (a, b) => { let h = (a * 374761393 + Math.floor(b / 1000) * 668265263) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Bring one adventurer's antics up to now. At most ANTICS.catchUp come from a long time with the game closed.
export function antics(hero, built, now) {
  if (!(hero.record || []).length) return;      // nothing is known about them until their first job
  const H = 3600 * 1000, gap = (t) => (ANTICS.gap[0] + dice(hero.id + 7, t) * (ANTICS.gap[1] - ANTICS.gap[0])) * H;
  if (hero.anticAt == null) { hero.anticAt = now + gap(now); return; }
  if (now - hero.anticAt > ANTICS.catchUp * ANTICS.gap[1] * H) hero.anticAt = now - ANTICS.catchUp * ANTICS.gap[0] * H;      // a long time away: only the last few chances
  for (let n = 0; hero.anticAt <= now && n < 50; n++) {
    const at = hero.anticAt, home = !hero.runId && !hero.haul;
    if (home && dice(hero.id, at) < ANTICS.chance) {
      const own = dice(hero.id + 5, at) < 0.7 && BY_VOICE[hero.voice];      // mostly their own sort of thing
      const lines = (own ? BY_VOICE[hero.voice] : ANY).filter((l) => !l.at || (built || {})[l.at]), last = (hero.antics || []).slice(-6).map((a) => a.t);
      const fresh = lines.filter((l) => !last.includes(l.t)), pick = (fresh.length ? fresh : lines)[Math.floor(dice(hero.id + 3, at) * (fresh.length ? fresh : lines).length)];
      if (pick) { note(hero, at, pick.t, 'silly'); }
    }
    hero.anticAt = at + gap(at);
  }
}

// One line in an adventurer's diary (hero.antics): what they did, or were told to do. kind: 'did' or 'silly'.
// Kept only from their first job on.
export const SETTLE = 5000;      // a change on the Kit goes in the record only once it has stood this long (ms): flicking through buttons leaves only the last
export function note(hero, at, t, kind = 'did', key = null) {      // key: a change of mind before it has settled replaces the last line of the same key
  if (!(hero.record || []).length) return;
  const list = (hero.antics ||= []), last = list[list.length - 1];
  if (key && last && last.key === key && at - last.at < SETTLE) { last.at = Math.round(at); last.t = t; return; }
  list.push({ at: Math.round(at), t, kind, ...(key ? { key } : {}) });
  if (hero.antics.length > ANTICS.keep) hero.antics.splice(0, hero.antics.length - ANTICS.keep);
}
// "1 hour 20 minutes", "5 minutes", "40 seconds"
export const lasted = (ms) => { const m = Math.round(ms / 60000); if (m < 1) return `${Math.max(1, Math.round(ms / 1000))} seconds`; const h = Math.floor(m / 60), r = m % 60; return [h ? `${h} hour${h > 1 ? 's' : ''}` : '', r ? `${r} minute${r > 1 ? 's' : ''}` : ''].filter(Boolean).join(' '); };
// what a pastime looks like in the diary, once it is over
const PASTIME = { drink: 'Had a drink at the bar', meal: 'Ate a hot meal at the tavern', chat: 'Spent an evening talking by the fire', walk: 'Went for a walk in the park', exercise: 'Exercised in the park',
  pet: 'Played with the park cat', shop: 'Went shopping at the trader\'s', sketch: 'Sketched in the outdoor area', read: 'Read up on creatures in the library' };
export function pastime(hero, d, at, extra = '') {
  const long = d.since != null ? lasted(at - d.since) : null;
  if (d.what === 'rest') {
    const why = { treat: 'Sent to bed by you', patch: 'Came home hurt and was patched up in bed', recover: 'Worn out, went to bed', mend: 'Rested in bed between runs', sleep: 'Went to bed' }[d.why] || 'Went to bed';
    if (!long || at - d.since < 30000) return; note(hero, at, `${why}. Slept for ${long}.`);
  } else if (d.what === 'visit') note(hero, at, `Looked round ${DUNGEONS[d.where] ? DUNGEONS[d.where].name : 'a settled dungeon'}, now that it is settled${long ? `, for ${long}` : ''}.`);
  else if (PASTIME[d.what]) note(hero, at, `${PASTIME[d.what]}${long ? ` for ${long}` : ''}.${d.why === 'treat' ? ' You sent them.' : ''}${extra}`);
}
