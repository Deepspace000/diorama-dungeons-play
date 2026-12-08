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
