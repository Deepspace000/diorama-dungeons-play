// A line of comment on how an adventurer behaved on a run, in the manner of a school report:
// how it went, and then whatever it is about them that a teacher would mention.
const number = (text) => [...text].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);

export const WENT = {
  top: ['did splendidly', 'was a credit to the tavern', 'could hardly have done better'],
  good: ['was mostly well behaved', "did a solid day's work", 'did what was asked'],
  fair: ['muddled through', 'got there in the end', 'did the job, more or less'],
  failed: ['tried hard', 'gave it a proper go', 'meant well'],
  retreat: ['came back when called', 'did as told and came home'],
};
// what their way of working looks like from outside
export const STYLE = {
  brisk: ['and wasted no time about it', 'but rushed at everything'],
  plodding: ['but took a long time to do anything', 'and could not be hurried by anything'],
  fussy: ['but would not leave a chest until it had been checked twice', 'but tidied up as they went, which nobody asked for'],
  thinker: ['but stopped to think it over before every single fight', 'but thought about everything for far too long'],
  reckless: ['but swung first and looked second', "but treated their own safety as somebody else's problem"],
  dreamy: ['but kept stopping to stare at the scenery', 'but was miles away for half of it'],
  steady: ['and gave no trouble at all', 'and simply got on with it'],
};
// ...and their way of talking
export const VOICE = {
  quiet: ['and said about four words the whole way'], chatty: ['but did not stop talking once', 'and described the entire trip out loud'],
  funny: ['but treated the whole thing as a joke'], dark: ['but would keep on about death'], angry: ['but shouted at most of the wildlife'],
  scared: ['but jumped at every shadow'], neurotic: ['but counted every step, twice'], optimistic: ['and was cheerful throughout, which got wearing'],
  rigid: ['and followed procedure to the letter'], depressed: ['but sighed the whole way down'],
};
export const KIN = { orc: ['and broke only what needed breaking'], goblin: ['but tried to pocket things that were not treasure'], skeleton: ['and rattled the whole way'], undead: ['and was impeccably polite about it'] };

// result: what the run returned. hero: { name, style, voice, kin }
export function conduct(result, hero) {
  const n = number(hero.name + Math.round(result.time)), pick = (list, shift = 0) => list[(n >>> shift) % list.length];
  const went = result.kind === 'failed' ? WENT.failed : result.kind === 'retreat' ? WENT.retreat : 'SA'.includes(result.letter) ? WENT.top : result.letter === 'B' ? WENT.good : WENT.fair;
  // someone steady has no quirk of working to speak of, so their talk gets the mention; otherwise the way they work comes up most often
  const quirks = [...(hero.style && hero.style !== 'steady' ? [STYLE[hero.style], STYLE[hero.style]] : []), VOICE[hero.voice], KIN[hero.kin]].filter(Boolean);
  const about = quirks.length ? pick(quirks, 7) : STYLE.steady;
  let line = `${hero.name} ${pick(went)}, ${pick(about, 3)}.`;
  if (result.packFull && result.kind !== 'failed') line += ' Came home with pockets bulging.';
  else if (result.potionsUsed > 1) line += ' Drank everything in the pack.';
  return line;
}
