// What adventurers say around the town, and the two remarks made to a new player.
// What they say down in the dungeons is in src/sim/barks.js, barks2.js and barks3.js. `node tools/dialogue.mjs` lists all of it.
export const TAVERN_TALK = ['Good stew tonight.', 'My boots are finally dry.', 'Any work going?', 'Best fire for miles.', 'I could sleep for a week.', 'Who snores? Somebody snores.'];
export const HOME_AGAIN = { won: ['Back in one piece.', 'That went well.', 'Told you I would be back.'], failed: ['Do not ask.', 'I need a bed. Now.'], retreat: ['Good call, pulling me out.', 'Another day, then.'] };
export const AT_PLACE = { mill: ['Round and round.', 'It smells of bread.'], barn: ['Hello, hens.', 'That is a lot of hay.'], hives: ['I will not touch anything.', 'They sound busy.'], orchard: ['One apple. Just one.', 'These are good apples.'], shrine: ['It is very quiet here.', 'The water is warm.'], cove: ['I saw nothing.', 'What is in the crates?'], circle: ['The stones are humming.', 'I counted them twice.'], meadow: ['I could stay here all day.', 'So many flowers.'], lake: ['You can see the bottom.', 'Somebody threw coins in.'], garden: ['All sorted by colour.', 'Mind the flower beds.'],
  pond: ['Peaceful.', 'I like the water.'], mine: ['Who boarded this up? And why?', 'Something is down there.'], road: ['Nobody coming. Good.', 'Long road.'], bridge: ['You can see the Painted Hills from here.', 'Six more dungeons over there.', 'This bridge creaks.'], park: ['Hello, cat.', 'Lovely evening.'],
  library: ['So many books.'], smith: ['That edge wants work.'], trader: ['How much? For that?'], green: ['The light is good here.'], armourer: ['Solid work, that.'] };
export const THANKS = { feed: ['Hot food! Thank you.', 'I was starving.', 'Is there more?'], treat: ['For me? Thank you.', 'I needed this.', 'Time off. Lovely.'], reward: ['Gold! Thank you.', 'That is very kind.', 'I will spend it badly.'] };
export const SAYINGS = {
  // at the pot, with nothing to put in it
  empty: 'Nothing for the pot this time.',
  // the very first thing a new player is told, before the first run
  first: 'This is an idle game. Your adventurer will explore dungeons for you, and you can choose to help, or let them do it by themselves. You can even log off, and your adventurer will continue without you. This first dungeon is very short, so stick around for now...',
  // a remark a little way into it, while it carries on underneath
  second: "This is your first adventurer. He's rubbish, clearly. But you can train him by running him through dungeons. Look at the poor soul. Actually... he's managing ok for now. Don't tell him that the next dungeon is much harder.",
};
// What a treat was like, told when it is given. {name} is whoever it is for.
export const TALES = {
  rest: ['{name} falls into bed with both boots on, and is snoring before the candle is out.', '{name} finds the good pillow. Nobody is getting it back tonight.'],
  drink: ['{name} takes the stool at the end of the bar and tells the innkeeper a story. It gets longer with every sip.', 'The innkeeper slides one across. {name} slides it back, empty. This goes on for a while.'],
  meal: ['Stew, bread, and more stew. {name} does not look up until the bowl is clean.', '{name} eats as if somebody might take it away. Seconds arrive without being asked for.'],
  chat: ['The fire is low and the chairs are close. {name} talks about home, and somebody listens all the way to the end.', 'Stories go round the fire. {name} tells the one about the bat, and this time everybody laughs.'],
  walk: ['{name} goes once round the park, then once more the long way, looking at nothing in particular.', 'The path is soft and the lamps are lit. {name} walks until the dungeon feels far away.'],
  exercise: ['{name} jumps over the bench, under the bench, and once into the bench.', 'Press-ups on the grass. {name} counts out loud and skips a few numbers.'],
  pet: ['The park cat considers {name} for a long time, then sits down on their foot. It is a great honour.', '{name} finds the spot behind the ear. The whole park can hear the purring.'],
  shop: ['{name} tries on eleven hats and buys a spoon. It is a very nice spoon.', '{name} only went in to look, and comes out with a parcel under each arm.'],
  sketch: ['{name} draws the same tree four times. The last one looks like a tree.', 'Charcoal on both hands and one cheek. {name} holds the page at arm\'s length and nods.'],
  read: ['{name} reads with one finger under the words, and goes "oh" out loud twice.', 'Page after page of things with teeth. {name} takes notes, and a few precautions.'],
};
