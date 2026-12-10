// The personalities an adventurer can have: how they talk (src/sim/barks.js) and how hard they take a beating.
// Kept apart from the HUD so that it can be read without a browser (the Guide's words are checked that way).
export const PERSONALITIES = {
  optimistic: { label: 'Optimistic', hint: 'Sure it will all work out. Thanks the slime for coming.' },
  angry:      { label: 'Angry', hint: 'Cross with everything. Shouts at ladders for being tall.' },
  funny:      { label: 'Funny', hint: 'Never serious. Has a pun ready for every spider.' },
  chatty:     { label: 'Chatty', hint: 'Talks to everyone. Asks the boss how its day has been.' },
  quiet:      { label: 'Quiet', hint: 'A person of few words. Nods at the boss and gets on.' },
  rigid:      { label: 'Rigid', hint: 'Does it by the book. Queues politely for the treasure.' },
  dark:       { label: 'Dark', hint: 'Finds doom delightful. Compliments a tomb on its decor.' },
  depressed:  { label: 'Depressed', hint: 'Expects the worst. Pleasantly surprised twice a year.' },
  neurotic:   { label: 'Neurotic', hint: 'Checks everything twice. Then checks the checking.' },
  scared:     { label: 'Scared', hint: 'Jumps at shadows. Then bravely pokes them anyway.' },
};
