// What is said on a visit to a settled dungeon (src/visit.js): VISIT_TALK by the adventurer who came to look round, about
// whatever they are looking at, and VILLAGER_TALK by the people who live and work there, when an adventurer stops to talk.
// VISIT_VOICE is each personality's own remarks, on top of the ones anybody may make. All of it can be changed in the dialogue editor.
export const VISIT_TALK = {
  hello: ['No monsters. I like it already.', 'I nearly died in this room. Nice curtains now.', 'It is so quiet down here now.', 'Look what they did with the place!'],
  going: ['That? I will go and look.', 'Over there? On my way.', 'What have you found?', 'Coming, coming.'],
  far: ['I can see it from here. Just about.', 'I do not see a way over there.', 'That is out of my reach.'],
  poked: ['Yes? I am on holiday.', 'Hello up there.', 'That tickles.', 'I am resting. This is how I rest.'],
  bye: ['Time to go home.', 'I feel much better.', 'I will come back soon.'],
  house: ['Somebody lives here now. With a door and everything.', 'I wonder what they are having for dinner.', 'Tidy little house.', 'The window boxes are lovely.'],
  shop: ['A shop! Down here!', 'What are you selling?', 'I am only looking.', 'Does this come in my size?'],
  villager: ['Good day to you.', 'Hello! How do you like it here?', 'Settled in all right?', 'Any monsters lately?'],
  worker: ['You have been busy.', 'This is good work.', 'Is it hard, working down here?'],
  animal: ['Hello, you.', 'May I stroke it?', 'It is looking at me.', 'This one does not bite. I think.'],
  insect: ['Look at it go.', 'It landed on my nose.', 'Small and harmless. My favourite kind of creature.'],
  goat: ['Hello, goat.', 'Do not eat my sleeve.', 'It ate my sleeve.'],
  flowers: ['They smell better than the monsters did.', 'I would pick one, but someone is watching.', 'So many colours.'],
  mushrooms: ['Are these the eating kind?', 'It glows. I will not eat it.', 'Big mushrooms. I have fought bigger.'],
  crystals: ['Shiny.', 'I can see my face in it. I need a wash.', 'Nobody has chipped any off. Good for them.'],
  ladder: ['I know this ladder. I fell off it once.', 'Somebody has dusted the ladder.', 'Up or down? Decisions.'],
  water: ['The water is lovely and clear.', 'I will just dip a toe in.', 'I threw in a coin. I want it back.'],
  fountain: ['A fountain! Very grand.', 'I threw in a coin. I want it back.', 'I could listen to that all day.'],
  statue: ['Is that supposed to be me?', 'Good nose on that statue.', 'He has not moved once. Very professional.'],
  bench: ['A place to sit down! At last.', 'Best seat in the dungeon.'],
  lamp: ['Nice and bright.', 'Mind the lamp.', 'We had to do this in the dark, you know.'],
  window: ['Look at the light coming through.', 'Who cleans a window that size?'],
  tree: ['A good strong tree.', 'I could climb that. I will not, but I could.'],
  grave: ['Quiet neighbours.', 'I will tread softly here.'],
  stonework: ['They knew how to build in those days.', 'Still standing. More or less like me.'],
  nothing: ['A wall. A good wall.', 'I am looking. What am I looking at?', 'There was a slime on that spot once.', 'Clean floor. That is new.'],
};
export const VILLAGER_TALK = {
  villager: ['You are the one who cleared this place! Thank you.', 'The rent is low and the ceiling is high.', 'The children found a sword under the stove. Is it yours?', 'We still check under the beds at night.', 'It is quiet, and it never rains.', 'We saw a bat last week. It was a small one.'],
  dweller: ['The flowers grow well down here. I talk to them.', 'Mind the beds, please. The flower beds.', 'Smell this one. Go on.'],
  painter: ['Wet paint! Do not lean on that.', 'I painted this wall twice. It deserved it.'],
  designer: ['It needs one more bush. It always needs one more bush.', 'I moved that lamp a hand to the left. Much better.'],
  bakery: ['Fresh bread! The oven used to be a trap.', 'Buns, still warm. Mind your fingers.', 'I bake at five. There is no sun down here, so I guess.'],
  hats: ['That helmet does nothing for you. Try a hat.', 'We have hats for big heads and hats for skeletons.', 'Every hat here has been tested on a goat.'],
  lamps: ['Lamps, lanterns, candles. It is dark down here, so business is good.', 'Buy a lamp and you will never stub your toe again.'],
  greens: ['Mushrooms, picked this morning. The safe ones are on the left.', 'Turnips! Grown without any sun at all. You can tell.'],
  curios: ['Everything here was found on the floor after you left.', 'This tooth is from a real monster. You may remember it.', 'One careful owner. It was a skeleton.'],
};
export const VISIT_VOICE = {
  quiet: ['Nice.', 'Hm. Good.', 'Peaceful.'],
  chatty: ['Oh, this reminds me of a story! It is quite long.', 'I must tell everybody at the tavern about this.'],
  funny: ['I came, I saw, I had a sit down.', 'Ten out of ten. Would be rescued from here again.'],
  dark: ['It was gloomier before. I miss it a little.', 'All of this will be dust one day. Lovely dust.'],
  angry: ['It is FINE. I am RELAXED.', 'Who put that there? It is nice. But WHO?'],
  scared: ['Did it move? No. Good.', 'There is nothing behind me. I checked. Twice.'],
  neurotic: ['It is very nice. Is it too nice?', 'I counted the exits. There are enough.'],
  optimistic: ['I knew it would turn out like this!', 'What a lovely thing to look at!'],
  rigid: ['Neatly done. All corners are square.', 'I have inspected it. It passes.'],
  depressed: ['It is pretty. It will not last, but it is pretty.', 'I nearly smiled just then.'],
};
// the shop on each floor of a village: its name, who keeps it, and what is on the counter
export const DUNGEON_SHOPS = {
  bakery: { name: 'Bakery', keeper: 'folk_miller', awning: ['#e8a050', '#fff4dc'], goods: ['#d8954a', '#c87a34', '#e8b468'] },
  hats: { name: 'Hat shop', keeper: 'folk_weaver', awning: ['#a47cf0', '#fff4dc'], goods: ['#c8402f', '#3a8ac0', '#4a9a5a'] },
  lamps: { name: 'Lamp shop', keeper: 'folk_lamplighter', awning: ['#3a6ac0', '#ffd23c'], goods: ['#ffd23c', '#ffb64a', '#fff2a8'] },
  greens: { name: 'Greengrocer', keeper: 'folk_nan', awning: ['#4a9a5a', '#fff4dc'], goods: ['#e08a2a', '#6fae4a', '#c8d0e8'] },
  curios: { name: 'Curio shop', keeper: 'folk_curios', awning: ['#c8402f', '#fff4dc'], goods: ['#d9d6cc', '#7ae0c8', '#c9a050'] },
};
const ORDER = Object.keys(DUNGEON_SHOPS);
export const shopOn = (dungeonId, floorIndex) => ORDER[(Number(dungeonId) + floorIndex) % ORDER.length];      // neighbouring floors have different ones
