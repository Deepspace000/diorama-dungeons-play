// What goes on an adventurer's poster at the tavern. The poster never says what kind of talker
// they are, but each kind writes its own poster in its own way, so a careful reader can tell.
import { SKILLS } from '../sim/gear.js';
export const STRENGTHS = Object.fromEntries(Object.entries(SKILLS).map(([k, v]) => [k, v.label]));

// Two possible posters per kind of talker: a headline and a few words underneath.
export const PITCHES = {
  quiet: [{ head: 'FOR HIRE.', body: 'Sword. Works.' }, { head: 'ADVENTURER.', body: 'Goes in. Comes out.' }],
  chatty: [
    { head: 'HELLO! YES, YOU!', body: 'I fight, I carry, I talk while doing both, I also cook, a bit, and once I met a duke, well, his cousin, and he said to me, he said' },
    { head: 'HIRE ME, OH DO!', body: 'You will not regret it, ask anyone, ask my mother, she will tell you, she tells everyone, at length, as do I, which reminds me' },
  ],
  funny: [{ head: 'WILL FIGHT FOR FOOD', body: 'Good food, mind. Slays most things. Slain by very few so far.' }, { head: 'HERO, LIGHTLY USED', body: 'One careful owner. Some dents. Squeaks when wet.' }],
  dark: [{ head: 'I KNOW WHAT WAITS BELOW', body: 'Hire me before it finds you. It finds everyone.' }, { head: 'YOUR DEAD WILL THANK YOU', body: 'I go where the lamps go out. Pay me and sleep soundly. Or try.' }],
  angry: [{ head: 'HIRE ME!! NOW!!', body: 'I HIT THINGS. HARD. No time-wasters!! You know who you are!' }, { head: 'WHAT ARE YOU LOOKING AT', body: 'Yes I am for hire. No I will not smile. Read the price.' }],
  scared: [{ head: 'available... maybe?', body: 'Small jobs. Daylight hours. Nothing with legs, please. Or wings.' }, { head: 'adventurer (careful)', body: 'I will go down if I must. Is it deep? It looks deep. Never mind.' }],
  neurotic: [
    { head: 'FOR HIRE (SEE NOTES)', body: 'Sword sharpened daily, twice on damp days. 3 references. Allergic: dust, bats(?). Left boot newer than right.' },
    { head: 'RELIABLE. VERY. (1)', body: '(1) 41 jobs, 41 returns. Boots: 2 pairs. Counted the steps here: 212. Will recount.' },
  ],
  optimistic: [{ head: 'EVERY DAY IS A QUEST!', body: 'Let us make wonderful memories together! Rain or slime, I bring the sunshine!' }, { head: 'BEST FRIENDS FOR HIRE!', body: 'I just know we will get along! A smile free with every delve!' }],
  rigid: [{ head: 'SERVICES OFFERED', body: '1. Combat. 2. Portage. Terms fixed. Punctual. No haggling.' }, { head: 'NOTICE OF AVAILABILITY', body: 'One adventurer, fit for duty. Apply in person. Form a line.' }],
  depressed: [{ head: 'adventurer. i suppose.', body: 'Hire me or do not. It will not change anything. The sword works.' }, { head: 'still here', body: 'Nobody has hired me yet. I understand. I would not either.' }],
};

// How each kind lays out and colours a poster: more quiet clues.
export const POSTER_STYLE = {
  quiet:      { paper: '#efe6cf', ink: '#3d2c22', head: '#3d2c22', rays: ['#d9cfb4', '#e6dcc2'], frills: '' },
  chatty:     { paper: '#fff2c9', ink: '#3d2c22', head: '#b8451e', rays: ['#ffd24a', '#ff9a3a'], frills: 'stars' },
  funny:      { paper: '#f6ecd2', ink: '#3d2c22', head: '#2f7a5a', rays: ['#8fe36a', '#ffe36a'], frills: 'stars' },
  dark:       { paper: '#2a2233', ink: '#c9bfd9', head: '#e0d6f0', rays: ['#3a2f4a', '#1c1626'], frills: '' },
  angry:      { paper: '#f2dccb', ink: '#4a1a14', head: '#c8201a', rays: ['#e0402a', '#8a1a14'], frills: 'slashes' },
  scared:     { paper: '#e9e6dc', ink: '#5a5560', head: '#5a5560', rays: ['#d2d6e0', '#e2e4ea'], frills: '' },
  neurotic:   { paper: '#f4f0e0', ink: '#2f3550', head: '#2f3550', rays: ['#c9d6f0', '#e4ecfa'], frills: 'rules' },
  optimistic: { paper: '#ffe9f2', ink: '#7a2f5a', head: '#e0408a', rays: ['#ff9ac8', '#ffd24a'], frills: 'hearts' },
  rigid:      { paper: '#eceadf', ink: '#22262e', head: '#22262e', rays: ['#b9bcc6', '#d6d8de'], frills: 'rules' },
  depressed:  { paper: '#d9d6d0', ink: '#6a666e', head: '#6a666e', rays: ['#bdbac0', '#cac7cc'], frills: '' },
};
