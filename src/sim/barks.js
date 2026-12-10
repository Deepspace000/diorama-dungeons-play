// What adventurers say as they go: a small database of lines, and the rules that keep them
// fitting the moment and not repeating. Add lines freely; nothing else needs to change.
// An adventurer remembers which lines they have already used, from one run to the next, and
// works through everything they could say at a given moment before any of it is heard again.
import { rng } from './rng.js';
import { HILL_BARKS, HILL_VOICES, HILL_KIN, HILL_RULES, addLines } from './barks2.js';
import { QUEST_BARKS, QUEST_VOICES, QUEST_RULES } from './barks3.js';

// How each kind of weakness is talked about. "fits" is said when the adventurer's own weapon
// matches the weakness, "lacks" when it does not.
export const WEAKNESS_LINES = {
  slash: {
    fits: ['A blade will work well here.', 'This is sword work.', 'Cut it and it comes apart.', 'An edge is what this wants.', 'Good thing I brought a blade.', 'Slice it. That is the trick.'],
    lacks: ['A blade would part it. I have none.', 'Wish I had an edge for this.', 'It wants cutting, and I have nothing sharp.', 'No blade. This will be slow.', 'A sword would make short work of it.', 'Something sharp would be handy.'],
  },
  bash: {
    fits: ['Crushing will work well here.', 'A good thump should do it.', 'This wants a club, and I have one.', 'Hit it hard and it cracks.', 'Something heavy. Got that.', 'Thump first, questions later.'],
    lacks: ['Crushing would work well here. I have nothing heavy.', 'A club would serve better than this.', 'It wants a good crack. Nothing to crack it with.', 'No club. This will take a while.', 'Something heavy would break it.', 'I am only scratching it.'],
  },
  stab: {
    fits: ['A quick thrust will do it.', 'Stick it and it drops.', 'A point is what this wants.', 'Good thing I brought something pointed.', 'Jab it. That is the trick.', 'One good poke should do it.'],
    lacks: ['A spear would skewer it. I did not bring one.', 'This would be easier with a spear.', 'It wants a spear, and mine is at home.', 'I have nothing pointed to stick it with.', 'A thrust would do it. I cannot.', 'Hard to hit without the reach.'],
  },
};

// Lines by moment. Entries under "see", "seeAgain", "kill" and "equip" are per creature or
// weapon; "any" can be said of all of them.
export const BARKS = {
  start: ['Down we go.', 'Mind the rungs...', 'Deep breath. In I go.', 'Smells of moss and trouble.', 'Lantern lit. Nerves steady. Mostly.', 'Here goes nothing.', 'One rung at a time.',
    'Right. Into the dark.', 'If I scream, it was the echo.', 'Boots laced. Sword loose. Off I go.', 'It always looks deeper from the top.', 'No sense standing about up here.',
    'Let us see what is at the bottom.', 'Cold air coming up. Lovely.'],
  startAgain: ['Back again.', 'I know this ladder well.', 'Once more into the hollow.', 'Same hole, fresh legs.', 'This place again. Right.', 'I could do this ladder in my sleep.', 'Let us see if it remembers me.',
    'Second time lucky. Or third. I lost count.', 'Round we go again.', 'Nothing down here has moved, I expect.', 'I left a perfectly good sandwich down here.', 'Familiar damp. Almost homely.'],
  arrive: ['Look at them glow...', 'Pretty. Probably poisonous.', 'Mushrooms taller than me.', 'Well. It is certainly a cave.', 'Bigger than it looked from above.', 'Somebody should sweep down here.',
    'Listen to that echo.', 'So this is what is under the hill.', 'Dark, damp and unfriendly. As promised.', 'Mind the puddles.', 'Not a soul. I hope that is good.', 'It goes on a fair way.'],
  see: {
    slime: ['A slime...', 'Slime ahead.', 'Something is wobbling over there.', 'That puddle has opinions.', 'Jelly, and it is coming this way.', 'A slime. Mind the boots.', 'It wobbles. I do not trust it.', 'Green, wet and heading for me.'],
    slimelet: ['Now there are two!', 'It split. Of course it split.', 'Little ones. Wonderful.', 'Two for the price of one.', 'It had children. In the middle of a fight.', 'Smaller, but twice as many.', 'Oh, come on.', 'Halves. Angry halves.'],
    bat: ['Bats. Keep your head down.', 'Wings in the dark...', 'There are eyes on the ceiling.', 'Something leathery up there.', 'A bat. And it has seen me.', 'Squeaking. Never a good sign.', 'That is not a leaf hanging there.', 'Bats. Hat on, head down.'],
    spider: ['Spider! Above me!', 'Urgh. Legs. So many legs.', 'Something on a thread. Dropping.', 'Do not look up. I looked up.', 'A spider, and not a small one.', 'It was waiting for me. Rude.', 'Eight eyes, all on me.', 'That thread is thicker than my belt.'],
    boss: ['That is a very large slime.', 'So you are the one in charge.', 'Those crystals look sharp.', 'It fills half the room.', 'I have seen smaller ponds.', 'That is not a hill. It is breathing.', 'Big, glassy and awake. Splendid.', 'The floor shakes when it moves.'],
    beetle: ['A beetle. Look at the shell on it.', 'Something armoured, coming this way.', 'A beetle the size of a dog.', 'Hard shell, bad temper.', 'It is lowering its head. That means trouble.', 'Clicking. Something is clicking.', 'Six legs and a helmet.', 'A beetle. Mind the horn.'],
    sporeling: ['A walking mushroom. Of course.', 'That toadstool has legs.', 'The mushroom is looking at me.', 'A toadstool out for a stroll.', 'Fungus on the march.', 'It puffs. Do not stand near it.', 'Supper is walking towards me.', 'Something dusty, shuffling closer.'],
    bossBeetle: ['A beetle the size of a cart.', 'That shell could stop a cannonball.', 'That is a wall. With legs.', 'The biggest shell I ever saw.', 'It could carry a barn on its back.', 'Its horn is longer than I am.', 'So that is what dug these halls.', 'Armour all the way round. Lovely.'],
    bossBat: ['That is no ordinary bat.', 'The roof just unfolded its wings.', 'A bat with wings like a sail.', 'I thought that was part of the ceiling.', 'It blots out the whole roof.', 'Those ears heard me coming an hour ago.', 'The big one. The others do as it says.', 'Wings like barn doors.'],
    bossSpider: ['So that is what spun all this.', 'The mother of every spider down here.', 'All this web leads to her.', 'She is bigger than the door.', 'Eight legs, each as long as me.', 'The thread she hangs on is a rope.', 'I have found the weaver.', 'That is too much spider.'],
    bossSpore: ['The whole cave is one mushroom...', 'It is breathing. The room is breathing.', 'A toadstool the size of a house.', 'The air is thick with it.', 'So this is what the little ones grow into.', 'It has roots in every wall.', 'That cap could shade a village.', 'Old, huge and dusty. And awake.'],
    any: ['Something moved.', 'Not alone down here.', 'I heard that.', 'Company.', 'Something is coming.', 'There. In the shadow.', 'Whatever that is, it has seen me.', 'Trouble, dead ahead.', 'I knew it was too quiet.', 'Eyes. Over there.'],
  },
  seeAgain: {
    slime: ['Another slime.', 'More jelly.', 'Slime again.', 'Wobble, wobble.', 'They just keep oozing in.', 'Another puddle with ideas.', 'Sticky boots again, then.'],
    bat: ['More bats.', 'Flapping again.', 'Another one off the roof.', 'Wings again.', 'Do they ever sleep? Well. Yes.', 'More squeaking.', 'Head down, again.'],
    spider: ['Not another one.', 'More legs.', 'Another one on a thread.', 'Spiders. Plural.', 'They are queueing up there.', 'Look up. Always look up.', 'Again with the web.'],
    beetle: ['Another shell to crack.', 'More clicking.', 'Beetle. Again.', 'Another helmet on legs.', 'Here comes the next one.', 'Mind the horn, again.', 'They breed, clearly.'],
    sporeling: ['More mushrooms on the move.', 'Another puffer.', 'The fungus keeps coming.', 'Toadstool, shuffling up.', 'More dust on legs.', 'Hold your breath again.', 'Do they grow back?'],
    any: ['Here comes another.', 'Again?', 'More of them.', 'And another.', 'No rest, then.', 'They keep coming.', 'Next one, please.', 'Does it ever end?', 'One more for the pile.', 'Right. You as well.'],
  },
  kill: {
    slime: ['Sticky.', 'I will be scraping that off for days.', 'Splat.', 'That is my good boot.', 'Jelly everywhere.', 'It popped. They do that.', 'Wipe the blade. Move on.', 'One puddle fewer.'],
    slimelet: ['Pop.', 'Squish.', 'Splish.', 'Tiny splat.', 'Like stepping on a grape.', 'And the other half.', 'Small, but it counts.', 'Plip.'],
    bat: ['Got you.', 'Back to roost. For good.', 'Out of the air.', 'No more squeaking from that one.', 'Down it flutters.', 'Wings folded.', 'That one will not be in my hair.', 'Grounded.'],
    spider: ['Never liked spiders.', 'Eight legs, no luck.', 'Legs up. Good.', 'Curled up like they do.', 'One spider fewer.', 'I am checking my collar anyway.', 'Squashed. Thoroughly.', 'No more web from you.'],
    boss: ['It is done. It is really done!', 'Old Shardback, shattered.', 'Crystals everywhere. Mind your feet.', 'The big one is down!', 'That was the worst of it.', 'It will take a week to mop that up.', 'Biggest splat of my life.', 'I am still standing. It is not.'],
    beetle: ['Cracked it.', 'Like opening a walnut.', 'On its back. Legs waving.', 'Shell and all.', 'That helmet did not help.', 'Crunch.', 'One less to click at me.', 'Split down the middle.'],
    sporeling: ['Chopped.', 'Hold your breath...', 'Sliced, like for a stew.', 'Mind the dust.', 'Back to the compost.', 'One toadstool, felled.', 'Do not breathe yet.', 'It puffed its last.'],
    bossBeetle: ['The shell gave in the end.', 'Cracked. Finally cracked.', 'That was a lot of beetle.', 'It will not charge again.', 'My arms are ringing.', 'Down, shell and horn and all.'],
    bossBat: ['The roof is quiet now.', 'Grounded for good.', 'No more shadow overhead.', 'It folds up smaller than I thought.', 'The squeaking has stopped. All of it.', 'Out of the air at last.'],
    bossSpider: ['No more spinning.', 'She has spun her last.', 'The web has no owner now.', 'Legs curled. All eight.', 'I will dream about that one.', 'The weaver is done.'],
    bossSpore: ['It has stopped breathing. Good.', 'The big cap is down.', 'Felled, like an old tree.', 'The dust is settling at last.', 'No more puffing from that.', 'That was the root of it all.'],
    any: ['That is that.', 'One less.', 'Down you go.', 'Next.', 'Done.', 'And stay down.', 'Sorted.', 'That will do.', 'Another one down.', 'Off my list.', 'Good riddance.', 'No trouble at all. Well, some trouble.',
      'Where was I?', 'Right. Onwards.', 'Not so fierce now.', 'That settles that.'],
  },
  weakHit: ['It felt that!', 'Right where it is soft.', 'That is the way.', 'It did not like that one bit.', 'There is the soft spot.', 'Now that works.', 'Found the gap.', 'That went in deep.', 'Oh, it noticed that.',
    'Same again, I think.', 'So that is how.', 'It flinched!', 'Right tool, right place.', 'That is what hurts it.'],
  crit: ['Ha!', 'Clean hit!', 'That is the stuff.', 'Right on the nose!', 'Perfect.', 'It never saw that coming.', 'That one counted.', 'Square on!', 'I meant that one.', 'There!', 'Lovely swing.',
    'All of my weight behind that.', 'Just like I practised.', 'Now that was a hit.'],
  hurt: ['Ow!', 'Ngh!', 'Careless...', 'That stung.', 'Oof!', 'Hey!', 'Gah!', 'That will bruise.', 'Not the arm!', 'Watch it!', 'Argh. Right.', 'I felt that.', 'Too slow, me.', 'Ow. Fair hit.', 'My own fault.',
    'Hss! It bit me!', 'Mind the elbow!', 'Rude.', 'That one got through.', 'Agh!'],
  lowHealth: ['I cannot take much more.', 'Getting dizzy...', 'I need a rest. Badly.', 'One more of those and I am done.', 'Everything hurts.', 'My legs are going.', 'I am running on stubbornness.',
    'Seeing spots...', 'This is going badly.', 'Not much left in me.'],
  cleanFight: ['Not a scratch.', 'Too easy.', 'Barely broke a sweat.', 'It never laid a claw on me.', 'Clean as you like.', 'Untouched. Write it down.', 'That is how it should go.', 'Tidy work.',
    'Nothing landed. Good.', 'Not even a torn sleeve.'],
  web: ['Urk! Sticky!', 'Get... off... me!', 'I can barely lift my arm.', 'It is all over me!', 'Like wading through glue.', 'Stuck fast!', 'Webbed. Wonderful.', 'My sword arm is tied!', 'Pull... come on...',
    'I will be picking this off for days.'],
  dodge: ['Too slow!', 'Missed me!', 'Whoa. Close.', 'Nearly!', 'Not today.', 'Felt the wind of that.', 'Over here now!', 'Nice try.', 'Ha, wide!', 'That would have hurt.'],
  slammed: ['Oof. Heavy.', 'My ribs...', 'It hits like a cart.', 'Flattened. Briefly.', 'All the air went out of me.', 'I saw stars.', 'That rattled my teeth.', 'Like being sat on.', 'Up. Get up.', 'Ugh. Is that all you have?'],
  bossSplit: ['It is shedding little ones!', 'More of them? Really?', 'It called for help!', 'Now it has friends.', 'Here come the small ones!', 'That is cheating.', 'One was enough!', 'It is not alone any more.',
    'Reinforcements. Its, not mine.', 'Mind the little ones!'],
  bossHalf: ['It is weakening!', 'Keep at it!', 'It is slowing down!', 'Half way there!', 'It is hurting now.', 'Do not let up!', 'It felt that one!', 'It can bleed. Good.', 'Nearly had enough, have you?', 'Now it is worried.'],
  hole: ['A hole. Here goes.', 'Only way on is down.', 'No ladder. Just a hole.', 'Down the quick way.', 'I cannot see the bottom. Lovely.', 'Bend the knees.', 'One step and a prayer.', 'Somebody forgot the stairs.',
    'Jump first, think later.', 'In I drop.'],
  drop: ['That was as bad as it looked.', 'That was a long way down.', 'Knees, do not fail me now.', 'No climbing back up that.', 'That was further than I thought.', 'Landed. Mostly.', 'Oof. Solid ground.', 'Both ankles still work.',
    'I would not do that twice.', 'Down in one piece.'],
  stairs: ['Stairs. Somebody built these.', 'Who carves steps down here?', 'Careful. They are slick.', 'Proper steps. How civilised.', 'Worn smooth. Old feet.', 'Steps, at last. My knees approve.',
    'Somebody lived down here once.', 'Uneven. Mind the third one.', 'Stone steps. Fancy.', 'Whoever cut these never came back up.'],
  drink: ['Cold and sweet. Much better.', 'Ahh. I needed that.', 'That is better.', 'Good water. Cold as iron.', 'I could drink the whole spring.', 'Aches gone. Mostly.', 'Best drink in the whole cave.', 'Right as rain.',
    'Fresh. Suspiciously fresh.', 'Ahh. On we go.'],
  springSkip: ['A spring. I am fine for now.', 'Water. Not thirsty yet.', 'No need. Save it for later.', 'A spring. Good to know.', 'I am in one piece. Moving on.', 'Pretty. Not needed.', 'Nothing to mend. Onwards.',
    'I will remember where that is.'],
  secretNotice: ['Hm? That wall looks cracked.', 'There is a draught from that wall.', 'That wall does not sit right.', 'Hollow. I heard it.', 'Cracks. Fresh ones.', 'That mortar looks newer than the rest.',
    'That stone is a different colour.', 'Something behind there, I reckon.', 'Wait. That wall is thin.', 'A wall with a secret, I think.'],
  secretNudge: ['You think so? I will have a look.', 'That wall? If you say so.', 'There? All right.', 'Worth a knock, I suppose.', 'Fine. I will give it a thump.', 'If you insist. It is your wall.', 'Good eye. Let me see.',
    'Hm. Now you mention it.'],
  secretOpen: ['I knew it!', 'A hidden room!', 'Ha! Straight through!', 'There is a room back here!', 'Well, well, well.', 'Somebody bricked this up.', 'That was hiding something.', 'Down it comes!',
    'A way through. Thought so.', 'Sealed up tight. Until now.'],
  secretLoot: ['Somebody stashed this. Mine now.', 'Finders keepers.', 'Hidden for a reason. A shiny one.', 'Whoever hid this is not coming back.', 'Worth the sore shoulder.', 'Tucked away nicely. Thank you.',
    'Now that is a proper find.', 'A little something extra.', 'I do like a hidden chest.', 'Nobody tell the innkeeper.'],
  cocoon: ['Hold still, little one.', 'There. Off you fly.', 'Easy now. Nearly out.', 'Go on. Before she comes back.', 'One free moth.', 'There you go. Mind the webs.', 'Out you come.', 'Wings still work? Good.',
    'Nobody should end up as supper.', 'Fly somewhere nicer.'],
  treasure: ['There it is!', 'Gold! Actual gold!', 'Worth every bruise.', 'Now that is a chest.', 'The innkeeper will not believe this.', 'Heavy. Good heavy.', 'That is the lot. Time to go home.',
    'All that way for this. Worth it.', 'Look at it shine.', 'Count it later. Carry it now.', 'This will buy a few suppers.', 'Finally. The good part.'],
  levelUp: ['I feel stronger!', 'Now we are getting somewhere.', 'Something just clicked.', 'I am getting good at this.', 'Stronger. I can feel it.', 'That was worth learning.', 'An old dog with a new trick.',
    'My arm knows what to do now.', 'Better than yesterday.', 'Ha. Look at me go.'],
  tooHard: ['This looks too hard for me.', 'I do not like my chances here.', 'That thing could flatten me.', 'I am out of my depth here.', 'This is more than I can handle.', 'I should not be here yet.',
    'That is too much for me. Call me back?', 'I will not last long against this.', 'This one is beyond me.', 'Too strong for me. Just saying.'],
  retreat: ['Right. Back to the tavern.', 'Understood. Pulling out.', 'Better safe than sorry.', 'Coming back up.', 'No argument from me.', 'Good call. Going.', 'Home, then.', 'Another day.', 'Leaving. Gladly.',
    'Back up the ladder I go.'],
  noReach: ['I cannot get back there now.', 'No way back to that from here.', 'Too late for that. I am past it.', 'That is behind me now.', 'Cannot reach it from here.', 'I would have to climb. I cannot.'],
  deeper: ['Deeper we go.', 'Down again.', 'How far does this go?', 'Another ladder. Naturally.', 'The air is thicker down here.', 'Next floor.', 'Colder down here.', 'Still going down.', 'It just keeps going.',
    'One more level.', 'My ears popped.', 'Further from supper with every rung.'],
  gather: ['These will sell.', 'Into the pack.', 'Somebody will want these.', 'Careful. Do not break it.', 'Worth a few coins.', 'That is a good one.', 'Gently does it.', 'The trader likes these.', 'A handful will do.',
    'Picked. Packed.'],
  rest: ['A moment by the fire.', 'Just to catch my breath.', 'Sit. Breathe. Then on.', 'Five minutes. No more.', 'Somebody left a fire. Kind of them.', 'Warm hands, at last.', 'Boots off. Briefly.',
    'I have earned a sit down.'],
  spores: ['Cough! Spores!', 'Do not breathe it in.', 'My eyes!', 'Ack. It is in my throat.', 'Dust everywhere!', 'Hold your breath. Hold it.', 'It burns to breathe.', 'Out of the cloud. Out!', 'Cough... cough...',
    'I can taste mushroom.'],
  potion: ['Down the hatch!', 'That draught was worth every coin.', 'Bitter. Good.', 'Tastes foul. Works wonders.', 'Much better for that.', 'Glug. Back in the fight.', 'One fewer in the pack.', 'Warm all the way down.',
    'Just in time.', 'Bless whoever brewed that.'],
  formLow: ['Not feeling my best today.', 'My arms are lead this morning.', 'Slept badly. It shows.', 'Everything is a beat late today.', 'One of those days.', 'I cannot find my footing today.',
    'Stiff as a board this morning.', 'My swing is off.', 'Should have stayed in bed.', 'Clumsy today. Sorry.'],
  formHigh: ['I feel sharp today.', 'Everything is landing today.', 'Light on my feet today.', 'Good day for it. I can tell.', 'Slept like a stone. Ready.', 'My arm feels quick today.',
    'I could do this blindfolded. Today.', 'Everything is going my way.', 'Loose and limber.', 'Today nothing touches me.'],
  think: ['Hold on. Let me think about this.', 'Now, what is the best way to go about it?', 'Options. There are always options.', 'High or low? Left or right? Hm.', 'One moment. Planning.', 'Let me weigh this up.',
    'If I go in first... no. Wait.', 'There is a clever way. There must be.', 'Do not rush me.', 'Step one. What is step one?'],
  muse: ['Hm? Oh. Sorry. Miles away.', 'Look at that. Just look at it.', 'I wonder who first came down here.', 'That rock looks like my aunt.', 'How old is this place, I wonder.', 'Listen. Water, somewhere.',
    'Somebody scratched a name here.', 'The light does lovely things down here.', 'I should draw this. I cannot draw.', 'What was I doing? Ah. Yes.', 'Funny how quiet it gets.', 'I could live here. No. I could not.'],
  startle: ['What was that?', 'Did something move?', 'Just a shadow. Just a shadow.', 'Who is there?', 'I heard a noise. I did.', 'Wait. Listen.', 'Something is watching me.', 'Was that a drip or a growl?'],
  chatter: ['Hello, little mushroom.', 'Evening, wall. Good stonework, this.', 'And who are you? A beetle. Hello.', 'Nice moss. Very green.', 'Hello down there! Anyone? No?', 'You look like a friendly rock.', 'Lovely spot. Do you get many visitors?', 'Talk to me, cave. Talk to me.'],
  sulk: ['Hmph.', 'Stupid dungeon.', 'Nobody asked me if I wanted to come.', 'Fine. FINE.', 'I am not walking any faster.', 'Why is it always me?', 'Grr.', 'Do not talk to me.'],
  drunkMiss: ['Whoops.', 'There are two of you. Hold still.', 'Hic. Missed.', 'The floor moved.', 'That was the other one I meant.', 'Stand still, the pair of you.', 'My sword is heavy tonight.',
    'I never miss. Hic. Often.', 'Who moved the monster?', 'One more drink would fix my aim.'],
  unknown: ['No idea what hurts it.', 'Never fought one of these.', 'What are you weak to, I wonder?', 'I shall have to find out the hard way.', 'New to me, this one.', 'What does it not like? Let us see.',
    'No notion how to hurt it.', 'I will learn as I go.'],
  learned: ['I have the measure of these now.', 'Now I know how to deal with those.', 'Lesson learned. I will remember that.', 'So that is what hurts them.', 'I know their trick now.', 'Got it. Next time, quicker.',
    'That is one for the memory.', 'I see how it is done now.', 'These hold no more surprises.', 'Now I know where to hit.'],
  equip: {
    sword: ['Sword out.', 'Blade for this one.', 'This wants an edge.', 'Back to the sword.', 'Steel, I think.', 'Cutting work.'],
    club: ['Club time.', 'Out comes the club.', 'This wants a thump.', 'Something heavy for this.', 'The club will sort it.', 'A heavy one for this.'],
    spear: ['Spear, I think.', 'Point first.', 'This wants a point.', 'Spear out. Keep it at a distance.', 'A jab should do it.', 'Long reach for this one.'],
    any: ['Right tool for the job.', 'Change of weapon.', 'This one instead.', 'Swap.', 'This one will work better.', 'Let me get the other one.', 'Wrong one in hand. There.', 'That is more like it.'],
  },
  tryOther: ['That glanced off. Something else, then.', 'Not working. Let me try this.', 'It barely noticed. Change of plan.', 'Bounced right off. Hm.', 'Wrong tool. Next.', 'That did nothing. Other one.',
    'Like hitting a wall. Swap.', 'No good. Something different.', 'It shrugged that off. Right.', 'Not that, then.'],
  packFull: ['My pack is full. It will have to stay.', 'No room. What a waste.', 'I cannot carry another thing.', 'Full up. That stays behind.', 'Pack is full. I need a bigger one.', 'It will not fit. Not a chance.',
    'No space left. Leaving it.', 'Full pack. Painful to walk away.', 'I am leaving gold on the floor. Gold!', 'A bigger pack would have held that.'],
  noRoom: ['No room for that. Walking on.', 'Nowhere to put it.', 'Pack is full. Not worth the bother.', 'No space. Leave it there.', 'Cannot carry it. Moving on.', 'Full up. Pass.', 'It would not fit anyway.',
    'Not this trip. No room.'],
  tipped: ['Out go the mushrooms. Gold is worth more.', 'Sorry, mushrooms. Coins come first.', 'Out with the greens, in with the gold.', 'Making room. Something has to go.', 'Coins before plants.',
    'Tip it out. Gold first.', 'The gold comes with me. That stays here.', 'It is a shame to waste it, but gold is gold.'],
  webCut: ['Urgh, web everywhere.', 'Through we go.', 'Thick as rope, this stuff.', 'Cut. Pull. Cut.', 'It sticks to the blade.', 'Who has time to spin all this?', 'Like cutting curtains.', 'One more curtain down.',
    'I will be finding this in my hair.', 'Clear. For now.'],
  idle: ['Quiet down here.', 'Should have packed more bread.', 'I wonder who lit these mushrooms.', 'Drip. Drip. Drip.', 'The tavern feels far away.', 'My lantern is burning nicely here.', 'Left, I think. No. Right.',
    'My boots are wet. Again.', 'Is it day or night up there?', 'I should have brought a hat.', 'Something smells of old cabbage.', 'How do these lanterns stay lit?', 'I am fairly sure I have been here before.',
    'One day I will get a cart. And a horse.', 'Step, step, step. Thrilling.', 'I wonder what the innkeeper is cooking.', 'This pack does not get lighter.', 'Humming helps. Hm hm hmm.', 'There is a stone in my boot.',
    'Nobody mentioned the damp.', 'Could be worse. Could be raining.', 'Mind the low bit. Ow. The low bit.', 'Do slimes sleep? I hope so.', 'My nose is cold.', 'I should write home more.',
    'Who sweeps the cobwebs down here? Nobody.', 'Still got all my fingers. Good.', 'Walk, fight, walk. Well, it is a living.', 'It echoes when I whistle.', 'A chair. I would pay gold for a chair.',
    'If I get lost, I am blaming the map.', 'Supper cannot come soon enough.', 'Something dripped on me. Do not look up.', 'There must be an easier trade.', 'I keep hearing footsteps. Oh. They are mine.',
    'Not bad, for a hole in the ground.'],
  // {who} is the name of the companion who dropped out. mateMissed is said a while later; notDead answers "is dead".
  mateMissed: ['Did you notice {who} was missing?', 'Hey, where is {who}?', 'Aw, I miss {who}.', "We'll see {who} again.", '{who} will be in town, having a drink most likely.', "It's a shame about {who}."],
  notDead: ["{who} isn't dead, how dare you."],
  mateOut: ['Poor {who}.', 'They tried so hard.', "It's a shame about {who}.", '{who} is dead.', "We'll see {who} again.", '{who} will be in town, having a drink most likely.', 'Aw, I miss {who}.', 'One of us is down! Go back up and wait.', 'That is one fewer. Close up!', 'Get clear, we will manage.', 'Back up the ladder with you. We go on.', 'Down! Somebody is down!',
    'Wait at the entrance. We will fetch you.', 'They are out of it. Keep moving.', 'One of us is out. Stay close!', 'Go and sit down. That is an order.', 'We will finish this for you.'],
  // the player's hand, pointing: at nothing much, at a trap, at the boss, at some other creature, at something worth a look,
  // on getting there, and when the hand itself strikes a creature (the god hand, from the trader)
  // the hand taps the adventurer, picks them up, and sets them down again where they were
  poked: ["OK, OK, I'm moving.", 'Ouch!', 'Careful!', "You don't know your own strength!", "OK, I'm going.", "All right, I'm moving.", "Is there something you're trying to tell me?", 'Quit it!'],
  lifted: ['Put me down!', 'Whoa!', 'Hey! I was walking there!', 'I can see everything from up here.'],
  dropped: ['Oof.', 'Thank you. Please do not do that again.', 'Right. Where was I?'],
  pointed: ['Huh? Yes?', 'Yes?', 'Oh, OK.', 'Thank you for alerting me.', 'Are you showing me something?', 'Yes, what is it?', 'Oh, thank you for showing me.'],
  pointTrap: ['Thank you for showing me.', 'Oh! I would have walked right into that.', 'I see it now. Thank you.'],
  pointBoss: ["Yes, that's the boss. I'll do my best.", 'I had noticed, yes. It is rather large.', 'The big one. I know. I am working up to it.'],
  pointMob: ['Yes, I see it.', 'That one? I am on it.', 'It has seen me too, I think.'],
  pointThing: ['Oh? Let me have a look.', 'That does look interesting.', 'Over there? All right.'],
  pointArrive: ['Hm. So that is what it is.', 'Well spotted.', 'I see. Thank you for showing me.'],
  smite: ['Was that you?', 'Thank you! Whoever you are.', 'A hand from above. Good.', 'I will take the help.'],
  reply: ['Yes.', 'No.', 'Maybe.', 'I agree.', 'Such insight.', 'You think?', 'OK already.', 'Enough!', 'Whatever.', 'Bro...', 'If you think so...', 'Hmmm.'],
  together: ['Stay close, all of you.', 'Company, for once. Good.', 'Mind where you swing that.', 'Stick together. No wandering.', 'I lead. You follow. Simple.', 'More of us this time. Good.', 'Keep up back there.',
    'Watch each other. I will watch the front.', 'Nobody gets left behind. Not for long, anyway.', 'Right, you lot. Down we go.'],
  fall: ['Too... much...', 'Everything is going dark...', 'I... cannot...', 'Tell the innkeeper... I tried...', 'Ugh... not like this...', 'So close...', 'My legs... gone...', 'Somebody... carry me...'],
};

// How often each kind of line may come up: seconds before the same kind can be said again,
// and the chance it is said at all when its moment arrives. Urgent lines skip the general pause.
const RULES = {
  poked: { urgent: true }, lifted: { urgent: true }, dropped: { urgent: true, chance: 0.6 }, pointed: { urgent: true }, pointTrap: { urgent: true }, pointBoss: { urgent: true }, pointMob: { urgent: true }, pointThing: { urgent: true }, pointArrive: { urgent: true }, smite: { urgent: true, chance: 0.7 },
  start: { urgent: true }, startAgain: { urgent: true }, arrive: { wait: 999 },
  see: { urgent: true }, seeAgain: { chance: 0.4, wait: 11 },
  kill: { chance: 0.38, wait: 8.5 }, weakHit: { chance: 0.5, wait: 30 }, crit: { chance: 0.42, wait: 14 },
  hurt: { chance: 0.25, wait: 11 }, lowHealth: { wait: 16, urgent: true }, cleanFight: { chance: 0.38, wait: 24 },
  web: { urgent: true }, dodge: { chance: 0.65, wait: 6 }, slammed: { chance: 0.58, wait: 7 },
  bossSplit: { urgent: true }, bossHalf: { wait: 999 }, hole: { chance: 0.85 }, drop: { chance: 0.75, wait: 5 }, stairs: { wait: 999 },
  drink: { urgent: true }, springSkip: { chance: 0.85 }, secretNotice: { urgent: true }, secretNudge: { urgent: true },
  secretOpen: { urgent: true }, secretLoot: {}, cocoon: { urgent: true }, treasure: { urgent: true },
  levelUp: { urgent: true }, tooHard: { urgent: true, wait: 12 }, retreat: { urgent: true }, noReach: { urgent: true },
  idle: { chance: 0.85, wait: 20 }, fall: { urgent: true }, mateOut: { urgent: true }, notDead: { urgent: true }, mateMissed: { urgent: true }, together: { urgent: true },
  drunkMiss: { chance: 0.58, wait: 7 }, think: { chance: 0.58, wait: 17 }, muse: { urgent: true }, startle: { urgent: true }, chatter: { urgent: true }, sulk: { urgent: true }, formLow: { wait: 999 }, formHigh: { wait: 999 }, unknown: { chance: 0.42 }, learned: { urgent: true },
  equip: { urgent: true, wait: 1.5 }, tryOther: { urgent: true, wait: 1.5 }, packFull: { urgent: true, wait: 30 }, noRoom: { wait: 36 }, tipped: { wait: 36 }, webCut: { chance: 0.25, wait: 24 },
  potion: { urgent: true }, deeper: { chance: 0.58, wait: 24 }, gather: { chance: 0.42, wait: 30 }, rest: { urgent: true }, spores: { chance: 0.5, wait: 12 },
};
const PAUSE = 4.0;        // seconds of quiet after any line before an ordinary one may follow

// ───────────────────────── kinds of talker ─────────────────────────
// Every adventurer has a voice. It sets how much they say (talk: 1 is average) and gives them
// their own lines for many moments; where a voice has no line of its own, the plain ones above
// are used. Someone marked "only" keeps to their own lines wherever they have any. Later this
// is also what party conversations will be built from.
export const VOICES = {
  quiet:      { talk: 0.35, label: 'quiet', only: true },
  chatty:     { talk: 1.8,  label: 'chatty' },
  funny:      { talk: 1.2,  label: 'funny' },
  dark:       { talk: 0.9,  label: 'dark' },
  angry:      { talk: 1.1,  label: 'angry' },
  scared:     { talk: 1.2,  label: 'scared' },
  neurotic:   { talk: 1.3,  label: 'neurotic' },
  optimistic: { talk: 1.2,  label: 'optimistic' },
  rigid:      { talk: 0.9,  label: 'rigid' },
  depressed:  { talk: 0.8,  label: 'depressed' },
};
export const VOICE_LINES = {
  quiet: {
    poked: ["...Ow.", "Hm.", "Moving.", "...Why."], lifted: ["...Down. Please.", "..."],
    start: ['Hm.', 'Down.', 'Right.', 'Go.', 'Ladder.'], see: { boss: ['Big.', 'Hm. Large.'], any: ['...', 'There.', 'Hm.', 'One of them.', 'Trouble.'] }, kill: { any: ['Done.', 'Mm.', 'Next.', 'So there.', 'Good.'] },
    hurt: ['Tch.', 'Hn.', 'Mph.', 'Ow.'], lowHealth: ['Bad.'], drop: ['Deep.'], drink: ['Good.'], treasure: ['Gold.', 'Good.', 'There.', 'Worth it.'], levelUp: ['Stronger.'],
    idle: ['...', 'Hm.', 'Damp.', 'Quiet.', 'Mm.', 'Cold.', 'Dark.', 'Long way.'],
    web: ['Stuck.'], dodge: ['Close.'], secretOpen: ['Ah.'], cleanFight: ['Easy.'], tooHard: ['Too much.'], retreat: ['Going.'], arrive: ['Bright.'],
    fall: ['Ah.', '...no.', 'Hn...'], deeper: ['Deeper.', 'Down.', 'More.', 'Hm.'],
  },
  chatty: {
    poked: ["Oh! Hello! Did you want something? I was just saying...", "A poke! That reminds me of my aunt.", "Yes yes, moving, but first let me tell you...", "You could just ask, you know. I love being asked."], lifted: ["Oh my, this is high. Have I told you about heights?", "Up! I am up! Is everyone seeing this?"],
    start: ['Right, ladder, here we go, did I pack the rope?', 'Off we go! I love a good cave. Mostly.', 'Did I ever tell you about my first cave? No? Later, then.', 'Ladder! I love a ladder. Well. I like a ladder.',
      'Down we go, mind your head, I never do.'],
    arrive: ['Ooh, look at the colours. Look at them!'],
    see: { slime: ['Oh, a slime! My cousin kept one. Briefly.'], bat: ['Bats! They get in your hair, you know.'], spider: ['Spider! Big one! I am fine. Totally fine.'], boss: ['Well, would you look at the size of that.'],
      any: ['Company! Not the friendly sort, I think.', 'Ooh, hello! No, wait, not hello. Sword. Where is my sword?', 'Something is there, and it has not said a word. Rude.', 'Visitors! Or I am the visitor. One of the two.'] },
    kill: { any: ['And that is how you do it. Did you see that?', 'Another one down. I should keep count. Five? Six?', 'There! Done! Did I mention I am rather good at this?', 'Sorry about that. Well. A bit sorry. Not very.',
      'Next! Is there a next? There is usually a next.'] },
    hurt: ['Ow! Rude. Very rude.', 'Ow, ow, ow. That is going in my letter home.', 'Excuse me! I was in the middle of a thought.', 'That hurt! I bruise like a peach, you know.'],
    lowHealth: ['I would quite like to sit down now, if that is all right.'], drop: ['That was further than it looked. It always is.'],
    drink: ['Oh, that is lovely. Is it meant to tingle?'],
    treasure: ['Treasure! Real treasure! Wait till they hear about this.', 'Gold! I shall buy a hat. Two hats. A hat for the hat.', 'Oh, I cannot wait to tell everyone. Twice.', 'Look at it! Look at it! Are you looking?'],
    levelUp: ['Did you feel that? I felt that. I feel amazing.'],
    idle: ['Did I leave the kettle on? No. Maybe. No.', 'Quiet, is it not? Too quiet. I will fill it.', 'This reminds me of a story. A long one.', 'I wonder what is for supper. Stew, I hope.',
      'My aunt had a cellar like this. Fewer monsters. Slightly.', 'Is anyone else hungry? Just me? Just me.', 'I talk when I am nervous. And when I am not.', 'Left boot squeaks. Hear that? Squeak. There it is.',
      'What rhymes with stalagmite? Nothing useful.'],
    web: ['Urgh, it is in my hair, it is in my HAIR.'], dodge: ['Ha! Did you see me move? I did not know I could.'], secretOpen: ['A secret room! I love a secret room!'],
    cleanFight: ['Not a scratch! Not one! Write that down.'], tooHard: ['I do not mean to fuss, but this looks too hard for me.'], retreat: ['Coming, coming! Tell them to warm the stew.'],
    fall: ['Oh dear. I think I need a little lie down...', 'Tell them I was... very brave... and tall...', 'Well, this is... embarrassing...'],
    deeper: ['More ladder! How deep is this? Nobody ever says.', 'Down again. My ears have popped, have yours?', 'Another floor. I shall name this one Gerald.', 'Deeper! It smells different. Worse, I think.'],
  },
  funny: {
    poked: ["Careful, I bruise like a peach.", "Is this a poke or a proposal?", "Ow. My one good spot.", "Yes, I am the adventurer. Well found."], lifted: ["I can see my house from here.", "So this is how it ends. Wriggling."],
    start: ['After you. No? Fine. After me.', 'If I am not back by supper, eat mine.', 'Last one down buys supper. That is me. Alone.', 'Into the hole. Like a very brave rabbit.', 'If it has teeth, I was never here.'],
    see: { slime: ['A slime. Somebody sneezed a big one.'], bat: ['Bats. Mice with ambition.'], spider: ['A spider. I have boots older than you.'], boss: ['I have seen puddings like you. Smaller, though.'],
      any: ['Hello. Are you friendly? No? Shame.', 'Oh good. Something to disappoint.', 'You must be the welcoming party.', 'Is this your cave? Lovely what you have not done with it.'] },
    kill: { any: ['Do not get up.', 'Was it something I said?', 'I would say sorry, but I am not.', 'Tell your friends. Actually, do not.', 'And that is why I get paid. Badly.'] },
    hurt: ['Not the face! I need that.', 'Ow. I was using that.', 'That is coming out of your tip.', 'Careful! This tunic is nearly clean.'],
    lowHealth: ['I am fine. This is my blood, but not all of it.'], drop: ['Stuck the landing. Nobody saw. Typical.'],
    drink: ['Notes of moss. A cheeky little spring.'],
    treasure: ['I am rich! Well. Richer. Well. Less poor.', 'Gold! I shall spend it wisely. Ha. No.', 'Finally, something down here that likes me.', 'Heavy. The good kind of back pain.'],
    levelUp: ['I have grown. Inwardly.'],
    idle: ['I spy with my little eye... rock.', 'Note to self: bring a snack. And a friend.', 'Nice cave. Needs a window.', 'I came for the gold. I stay for the damp.', 'Twelve rocks so far. All of them rocks.',
      'My lantern and I are not speaking.', 'Day one in the dungeon. Still handsome.'],
    web: ['I look like a badly wrapped present.'], dodge: ['Missed! Want another go? No? Good.'], secretOpen: ['A hidden room. And I did not even knock.'],
    cleanFight: ['Flawless. I should charge more.'], tooHard: ['That looks too hard for me, and I am an optimist.'], retreat: ['Tactical supper break. Understood.'],
    fall: ['I will just... rest my eyes...', 'Tell them it was... at least three of them...', 'Not... my best work...'],
    deeper: ['Down again. I am starting to see a pattern.', 'Another ladder. They must get them cheap.', 'Lower. Like my expectations.', 'Further down. The rent must be nothing.'],
  },
  dark: {
    poked: ["The hand of fate. It pokes.", "One day you will poke and I will not be here.", "Even the gods are bored.", "Yes. Hurry me to my doom."], lifted: ["Taken at last. Oh. Only lifted.", "So this is the afterlife. It wriggles."],
    start: ["Every cave is somebody's grave.", 'Down into the dark. It suits me.', 'The dark was here first. It will be here after.', 'Down, where the light gives up.', 'Something below already knows I am coming.'],
    see: { slime: ['A slime. It digests things slowly.'], bat: ['Bats. They wait for you to stop moving.'], spider: ['It was watching me the whole time.'], boss: ['It has eaten better adventurers than me.'],
      any: ['Something hungry is near.', 'There you are. I felt you watching.', 'It has been waiting. They always wait.', 'Another thing that will not see morning.'] },
    kill: { any: ['Dust, like the rest of us one day.', 'It will not be missed.', 'Quiet again. As it should be.', 'One more for the dark to keep.', 'It ends the same for all of us.'] },
    hurt: ['Pain. An old friend.', 'Blood. Mine, this time.', 'Good. I can still feel.', 'A small taste of the end.'],
    lowHealth: ['So this is how it ends.'], drop: ['Others fell here. I can tell.'], drink: ['Cold as a grave. Refreshing.'],
    treasure: ['Gold outlasts its owners. Always.', 'Paid for in bones. Not mine, yet.', 'The dead have no use for it.', 'It shines. Nothing else down here does.'],
    levelUp: ['Stronger. It only delays things.'],
    idle: ['The dark has a sound, if you listen.', 'Somebody died down here. Probably several.', 'Something is breathing. Not me.', 'These walls have heard screams.', 'No birds sing down here. Wise birds.',
      'The lantern only makes the dark angrier.', 'Cold. Like a hand on my neck.'],
    web: ['Wrapped for later. How thoughtful.'], dodge: ['Not today.'], secretOpen: ['Sealed for a reason, no doubt.'], cleanFight: ['They never stood a chance.'],
    tooHard: ['This one ends with me in the ground.'], retreat: ['The grave can wait another day.'],
    fall: ['At last... the dark...', 'So it was... today...', 'I am not... surprised...'],
    deeper: ['Deeper. Nearer to whatever is at the bottom.', 'Down, where the old things are.', 'Every ladder is a little burial.', 'Lower. The dark thickens.'],
  },
  angry: {
    poked: ["QUIT IT!", "Poke me again. Go on.", "I AM MOVING!", "Hands OFF!"], lifted: ["PUT. ME. DOWN.", "I will remember this!"],
    start: ['Let us get this over with.', 'Who put a cave HERE?', 'Right. Who wants some?', 'Stupid ladder. Stupid cave.', 'This had better be worth it.'],
    see: { slime: ['A slime. I HATE slimes.'], bat: ['Bats! Get out of my cave!'], spider: ['Come down here and say that!'], boss: ['Oh, you think you are big?'],
      any: ['You picked the wrong day.', 'What are YOU looking at?', 'Oh, good. Something to hit.', 'Out of my way!'] },
    kill: { any: ['And STAY down!', 'Who is next? WHO?', 'That is what you get!', 'Anyone ELSE?', 'Should have stayed in your hole!'] },
    hurt: ['You will pay for that!', 'OW! Right. That is it!', 'Now I am ANGRY.', 'Big mistake!'],
    lowHealth: ['I am not done! Not even close!'], drop: ['Stupid hole.'], drink: ['About time.'],
    treasure: ['Finally. Mine. All of it.', 'About time! I earned this!', 'Touch it and lose a hand.', 'This had better be all of it.'],
    levelUp: ['Now I can hit HARDER.'],
    idle: ['Whoever built this place owes me boots.', 'It is damp. I hate damp.', 'Who leaves a cave this untidy?', 'My feet hurt. Somebody will pay.', 'I have had it with dripping.',
      'If one more thing jumps out at me...'],
    web: ['GET IT OFF!'], dodge: ['Too slow, you lump!'],
    secretOpen: ['Hiding things from ME?'], cleanFight: ['That is what you get.'], tooHard: ['I hate to say it. This is too much.'], retreat: ['Fine! FINE. I am coming.'],
    fall: ['This is NOT... over...', 'I will be back... for ALL of you...', 'Cheats... the lot of you...'],
    deeper: ['MORE ladder? Unbelievable.', 'Down again. Of course. Why not.', 'How deep IS this stupid hole?', 'Fine. Lower. See if I care.'],
  },
  scared: {
    poked: ["Eek!", "Do not hurt me!", "I am going, I am going!", "What was that?!"], lifted: ["Aaah! Put me down!", "I do not like it up here!"],
    start: ['It is very dark down there...', 'I can do this. I can do this.', 'Do I have to go first? There is only me. Oh.', 'One rung. Two rungs. Do not look down.', 'It is fine. It is only a hole. A deep, dark hole.'],
    see: { slime: ['Eek! It is moving!'], bat: ['Oh no, oh no, bats.'], spider: ['S-s-spider!'], boss: ['Oh no. Oh no no no.'],
      any: ['W-what was that?', 'S-something is there!', 'Do not move. Maybe it has not seen me.', 'Oh no. It is looking at me.'] },
    kill: { any: ['Is it dead? Is it really dead?', 'I did it? I did it!', 'Do not get up. Please do not get up.', 'Oh. Oh! I am all right!', 'Stay down. Stay down. Good.'] },
    hurt: ['Aah! It got me!', 'Ow! Stop it! Stop!', 'I am bleeding! Am I bleeding?', 'Eek! Not again!'],
    lowHealth: ['I want to go home.'], drop: ['I did not look. I could not look.'], drink: ['Safe. Just for a moment.'],
    treasure: ['I made it? I made it!', 'Can I go home now? Please?', 'It was real! And nothing ate me!', 'I am holding gold. My hands are shaking.'],
    levelUp: ['Maybe I am braver than I thought.'],
    idle: ['Was that a noise? That was a noise.', 'Just the wind. Caves have wind. Probably.', 'It is too quiet. I do not like quiet.', 'Did that shadow move? It moved.', 'I can hear my own heart.',
      'What if the lantern goes out?', 'Keep walking. Do not think. Keep walking.'],
    web: ['It has me! IT HAS ME!'], dodge: ['Eep!'],
    secretOpen: ['W-what if something lives in there?'], cleanFight: ['It did not even touch me!'], tooHard: ['I cannot do this. It is too hard.'], retreat: ['Oh, thank goodness. Coming!'],
    fall: ['I knew it... I knew...', 'M-mother...', 'Not... the dark...'],
    deeper: ['Further down? Oh dear.', 'It gets darker. Why does it get darker?', 'Another ladder. My hands are wet.', 'I am very far from the door now.'],
  },
  neurotic: {
    poked: ["What? What is it? What did I do?", "Was that a sign? Is that a bad sign?", "Do not do that! My nerves!", "I am going! Am I going the right way?"], lifted: ["Too high! Too high! Is this safe?", "I did not check my straps for this!"],
    start: ['Rope, lantern, sword. Rope, lantern, sword.', 'Left foot first. It has to be left.', 'Twelve rungs. I counted from the top.', 'Check the knots. Check them again.', 'Right hand, left hand. Never two at once.'],
    see: { slime: ['Slime. Do not touch it. Do NOT touch it.'], bat: ['Bats carry things. Illnesses. Lots.'], spider: ['It touched me. Did it touch me?'], boss: ['This was not in the plan. Where is the plan?'],
      any: ['That is seven things wrong now.', 'Unexpected. I hate unexpected.', 'That was not there a moment ago. I checked.', 'One of them. Possibly more. Definitely more.'] },
    kill: { any: ['I will need to wash this sword. Twice.', 'One more. I am counting. I have to count.', 'That is four. Or five. I must start again.', 'It touched my sleeve. This sleeve. Here.', 'Dead? Check. Check again. Dead.'] },
    hurt: ['Is it bleeding? It is bleeding.', 'That will go septic. I know it.', 'Ow. Left side. It is always the left side.', 'Was that claw clean? It was not clean.'],
    lowHealth: ['This is bad. This is very, very bad.'], drop: ['My ankle clicked. It never clicks.'], drink: ['Is this clean? It is not clean. Too late.'],
    treasure: ['Count it. Count it again.', 'Forty coins. Forty-one. Start again.', 'Is it all here? Some is missing. I can tell.', 'Do not drop it. Do not drop it.'],
    levelUp: ['Something changed. I do not like change.'],
    idle: ['Did I lock the door? I locked the door.', 'Sixty-one steps. No. Sixty-two.', 'Three drips, a pause, two drips. Why two?', 'My left boot is tighter than my right.', 'I packed the bandages. Did I? I did.',
      'Ninety steps since the ladder. Ninety-one.', 'The lantern has about an hour of oil. About.'],
    web: ['Sticky. Sticky. Sticky. Sticky.'], dodge: ['Too close. Far too close.'], secretOpen: ['An unlisted room. That worries me.'], cleanFight: ['Clean. For once.'],
    tooHard: ['I have thought it through. This is too hard.'], retreat: ['Yes. Good. Back the way we came. Exactly.'],
    fall: ['I said... this would happen...', 'Not clean... this floor...', 'Eleven... no, twelve... wounds...'],
    deeper: ['Fourteen rungs this time. Not twelve.', 'Lower. The air has less air in it.', 'Deeper. That is further to carry me back.', 'Another level. I did not plan for another level.'],
  },
  optimistic: {
    poked: ["Ha! That tickles.", "Oh, hello up there!", "A friendly prod. Lovely.", "I'm going, I'm going. Happily!"], lifted: ["Whee! What a view!", "Up we go! How nice."],
    start: ['What a day for it!', 'I have a good feeling about this one.', 'Today is the day. I can feel it!', 'Fresh air, deep hole, good boots. Perfect.', 'Something wonderful is down there. Probably.'],
    arrive: ['Oh, it is beautiful down here!'],
    see: { slime: ['A slime! They are sort of cute.'], bat: ['Bats! That means fresh air nearby.'], spider: ['A spider. Good luck, some say!'], boss: ['Big one! Big ones guard big treasure.'],
      any: ['A challenge! Lovely.', 'A new friend! No? Never mind.', 'Oh, good. I was getting bored.', 'Hello there! Shall we?'] },
    kill: { any: ['Well fought, little one.', 'We are making great time!', 'Nicely done, me!', 'Onwards! It only gets better.', 'That went well, I thought.'] },
    hurt: ['Only a scratch!', 'Ow! Builds character.', 'Nothing a hot supper will not fix!', 'Good hit! Yours, I mean.'],
    lowHealth: ['Still standing! That counts.'], drop: ['Whee!'], drink: ['Good as new!'],
    treasure: ['I knew it would work out!', 'Look at that! Best day ever.', 'See? It always works out.', 'Gold! And such a pretty chest, too.'],
    levelUp: ['Onwards and upwards!'],
    idle: ['Lovely echo down here.', 'I bet the next room is the good one.', 'What a charming drip.', 'I think the cave likes me.', 'Every step is a step nearer treasure!', 'Lovely and cool down here.',
      'I have a feeling about that corner.'],
    web: ['Free silk!'], dodge: ['Missed! Lucky me.'], secretOpen: ['A bonus room! Today is our day.'],
    cleanFight: ['Perfect! As planned.'], tooHard: ['I love a challenge, but this looks too hard.'], retreat: ['Next time for sure!'],
    fall: ['Nearly... had it...', 'Next time... for sure...', 'Good try... me...'],
    deeper: ['Further down! The best bits are always at the bottom.', 'Another floor! What luck.', 'Deeper. More to see!', 'Down again. I am getting good at ladders.'],
  },
  rigid: {
    poked: ["That is not regulation.", "Poking is not in the rules.", "Noted. Proceeding.", "I shall file a complaint."], lifted: ["This is highly irregular!", "Put me down in an orderly fashion."],
    start: ['Descent begun. On schedule.', 'Proceeding as instructed.', 'Equipment checked. Commencing.', 'Entering. Time noted.', 'Orders are clear. Descending.'],
    see: { slime: ['Slime, common. Engaging.'], bat: ['Bats sighted. Holding position.'], spider: ['Ambush from above. Noted.'], boss: ['Primary target located.'],
      any: ['Hostile. Engaging.', 'Contact ahead.', 'Unknown creature. Assessing.', 'Obstacle sighted. Clearing it.'] },
    kill: { any: ['Target down. Proceeding.', 'Threat removed.', 'Cleared. Moving on.', 'One accounted for.', 'Resistance ended.'] },
    hurt: ['Hit taken. Continuing.', 'Minor wound. Noted.', 'Struck. Within tolerance.', 'Damage logged.'],
    lowHealth: ['Condition poor. Continuing regardless.'], drop: ['Drop completed. No injury.'], drink: ['Health restored. Resuming.'],
    treasure: ['Objective secured.', 'Chest located. Contents secured.', 'Task complete. Returning.', 'Payment recovered. As agreed.'],
    levelUp: ['Improvement confirmed.'],
    idle: ['Pace is acceptable.', 'Lantern oil: sufficient.', 'Route is clear. Continuing.', 'No change to report.', 'Boots: serviceable.', 'Maintaining course.', 'Step count on target.'],
    web: ['Movement impaired. Adjusting.'], dodge: ['Evaded.'], secretOpen: ['Unmapped room. Recording it.'],
    cleanFight: ['No damage taken. As required.'], tooHard: ['Assessment: this is too hard for me.'], retreat: ['Order received. Withdrawing.'],
    fall: ['Unable... to continue...', 'Mission... incomplete...', 'Request... retrieval...'],
    deeper: ['Next level. Proceeding.', 'Descending further. As planned.', 'Depth increased. Noted.', 'Ladder located. Continuing down.'],
  },
  depressed: {
    poked: ["Of course. Poke the sad one.", "I deserved that, probably.", "Fine. I will go.", "Even the sky prods me."], lifted: ["Higher, and still no better.", "Drop me. It hardly matters."],
    start: ['Another hole in the ground.', 'Might as well.', 'Down, then. It is where I belong.', 'Nobody waved me off. Fine.', 'Let us get the disappointment started.'],
    see: { slime: ['A slime. We have a lot in common.'], bat: ['Bats. At least they have each other.'], spider: ['Of course there is a spider.'], boss: ['Sure. Why not. A big one.'],
      any: ['Oh good. More of this.', 'Something that wants me dead. Join the queue.', 'There it is. The next bad thing.', 'It looks about as glad as I am.'] },
    kill: { any: ['That did not help.', 'It was probably happier than me.', 'One of us had to lose. For once not me.', 'I feel nothing. As expected.', 'It is over. Until the next one.'] },
    hurt: ['Figures.', 'Ow. Deserved, probably.', 'Go on. Everyone else does.', 'Pain. Something, at least.'],
    lowHealth: ['I suppose this is it.'], drop: ['Still falling, in a way.'], drink: ['Better. Not good. Better.'],
    treasure: ['Gold. It will not fix anything.', 'A chest. It will be gone by Tuesday.', 'Riches. And still nobody to tell.', 'I found it. Nobody will believe me.'],
    levelUp: ['Stronger. Still me, though.'],
    idle: ['Nobody asked how I am.', 'The mushrooms glow. I do not.', 'The damp understands me.', 'I had a dream once. It left.', 'Even my shadow keeps its distance.', 'Dripping. At least something is trying.',
      'I would sigh, but what is the point.'],
    web: ['Stuck. Story of my life.'], dodge: ['Missed. That makes a change.'],
    secretOpen: ['A hidden room. Even rooms hide from me.'], cleanFight: ['Nothing touched me. As usual.'], tooHard: ['This is too hard. Most things are.'], retreat: ['Back to bed, then.'],
    fall: ['Of course...', 'I expected... this...', 'Leave me... it is fine...'],
    deeper: ['Lower. Like everything else.', 'Deeper. Naturally.', 'Another floor of this.', 'Down again. No surprise.'],
  },
};
// ───────────────────────── other tongues ─────────────────────────
// Orcs and goblins speak in clipped, telegraphic sentences: no small words, and never "I".
// An orc says "Me"; a goblin talks about itself by name. Each has lines of its own for most
// moments ({me} stands for the speaker); anything else is boiled down by telegraph() below.
// Skeletons say everything backwards. The restless dead are terribly well spoken: courtly,
// roundabout, and unbothered by being dead. They too have lines of their own, and fancy() dresses up the rest.
export const KIN_LINES = {
  undead: {
    start: ['Shall we descend? After you. No? Very well.', "Once more into the depths, with one's compliments.", 'Downward, then. One has all the time in the world.', 'Do lead on, ladder.', 'A descent before supper. How bracing.'],
    startAgain: ['How delightful. This ladder again.', 'We meet again, dear ladder.', 'Familiar depths. One feels almost welcome.', 'Once more, with feeling. Or without.'],
    arrive: ['What exquisite luminescence.', 'Charming. Quite the grotto.', 'A fine vault. One has lain in worse.', 'Agreeably gloomy.'],
    see: { slime: ['A gelatinous person approaches. How forward.', 'A jelly of some presumption.', 'Do keep your distance, sir. The waistcoat.'], slimelet: ['It has divided. How terribly vulgar.', 'Twins. My condolences.'],
      bat: ['Chiroptera, I believe. Do mind the hair.', 'A winged gentleman of the roof.'], spider: ['An arachnid of some ambition, I see.', 'Madam, you are overdressed in legs.'],
      beetle: ['A beetle in full armour. How formal.', 'A knight of the dung heap, fully plated.'], sporeling: ['A perambulating fungus. One has seen stranger.', 'A mushroom taking the air. How novel.'],
      boss: ['Ah. The proprietor, I presume.', 'The master of the house. Do forgive the hour.', 'What a remarkably large person.'], bossBeetle: ['A most distinguished carapace, sir.', 'Sir, your armour is beyond reproach.'],
      bossBat: ['Madam. Do forgive the intrusion.', 'The dowager of the rafters, I presume.'], bossSpider: ['The lady of the house, I take it.', 'Such needlework. Such appetite.'],
      bossSpore: ['My word. The room itself is our host.', 'A parasol of quite improper size.'],
      any: ['We have company. Do forgive my appearance.', 'A caller. And one is not dressed for it.', 'Pray, who goes there?', 'One is observed. How flattering.'] },
    seeAgain: { any: ['Another caller. One is so popular.', 'More guests. How taxing.', 'Another. One hardly knows where to look.', 'Yet more company. The season is upon us.', 'Do form an orderly queue.'] },
    kill: { any: ['Do give my regards to the hereafter.', 'I do apologise. It had to be done.', 'Rest well. I can recommend it.', 'Do forgive the mess.', 'One trusts that was not personal.', 'Welcome to the club, as it were.',
      'Sleep well. I never could.'] },
    weakHit: ['Ah, a tender spot. How indelicate of me.', 'One has found the weak point. How gauche.', 'There. Precisely where it smarts.'],
    crit: ['Exquisitely done, if I say so myself.', 'A stroke worthy of the fencing salon.', 'Bravo, me.'],
    hurt: ['I say! That was uncalled for.', 'Mind the waistcoat, if you please.', 'Sir! I have only the one ribcage.', 'How uncouth.', 'That was nearly fatal. Again.'],
    lowHealth: ['I fear I am coming apart. Again.', 'One feels positively mortal.', 'I am rather less than I was.'], cleanFight: ['Not a thread out of place.', 'Immaculate. As one prefers.'],
    web: ['Most adhesive. Most unwelcome.', 'I am being upholstered.'], dodge: ['A near thing. How bracing.', 'After you. I insist.'], slammed: ['Oof. Quite without ceremony.', 'One has been flattened. Do excuse me.'],
    bossSplit: ['It multiplies. How very ill-bred.', 'Offspring. In the middle of a duel.'], bossHalf: ['It flags. Courage, old bones.', 'One detects a certain weariness in it.'],
    hole: ['A void beckons. One obliges.', 'One simply steps off. How liberating.'], drop: ['A graceless descent. Pray do not mention it.', 'I landed on my dignity.'],
    stairs: ['Steps. Somebody had standards.', 'A staircase. Civilisation was here.'], drink: ['A most restorative vintage.', 'Most refreshing. One nearly felt it.'],
    springSkip: ['Water. I am quite well, thank you.', 'A spring. Charming, but no.'],
    secretNotice: ['That wall has the look of a secret.', 'That masonry is keeping something from us.'], secretNudge: ['As you wish. I shall enquire of the wall.', 'Very well. One shall knock.'],
    secretOpen: ['A concealed chamber! How deliciously gothic.', 'A hidden chamber. I once had three.'], secretLoot: ['I shall hold this in trust. Indefinitely.', 'Unclaimed property. How convenient.'],
    cocoon: ['Fly, little one. Do write.', 'Off you go, dear thing. Avoid lanterns.'],
    treasure: ['Remuneration at last. How gratifying.', 'Gold. It does outlast one, you know.', 'A tidy sum. One may rest in style.', 'Ah, the inheritance.'],
    levelUp: ['I feel quite reinvigorated. Relatively speaking.', 'One improves with age. Considerable age.'],
    tooHard: ['I must respectfully decline. This is beyond me.', 'With regret, this exceeds my talents.', 'I fear this would be the death of me. Again.'], retreat: ['A dignified withdrawal. Naturally.', 'One withdraws, unhurried.'],
    noReach: ['Alas, that way is closed to me now.'],
    deeper: ['Deeper still. One feels quite at home.', 'Lower still. Nearer the old neighbourhood.', 'One does enjoy a cellar.', 'Further down. The company improves.'],
    gather: ['A specimen for the collection.', 'For the pressing book.'], rest: ['A moment by the fire, if I may.', 'One shall sit. The bones insist.'],
    spores: ['Spores. How fortunate that I seldom breathe.', 'A cloud. I held my breath a century ago.'], potion: ['A tonic. To my health, such as it is.', 'A cordial. Quite reviving.'],
    unknown: ['I confess I am not acquainted with its kind.', 'We have not been introduced, it and I.'], learned: ['I believe I have the measure of them now.', 'One knows their manners now.'],
    equip: { club: ['The cudgel. Crude, but persuasive.'], spear: ['The spear. One does like to keep a distance.'], sword: ['The blade. A classic.'], any: ['The proper instrument, I think.', 'A change of instrument.'] },
    tryOther: ['Ineffective. Permit me another approach.', 'That made no impression. How awkward.'],
    packFull: ['My luggage is quite full. A pity.', 'One cannot carry another farthing.'], noRoom: ['No room, I fear. One must leave it.'], tipped: ['The botany must go. Coin takes precedence.'],
    webCut: ['Do excuse me. Coming through.', 'Such drapery. Out of the way, please.'],
    think: ['Permit me a moment of reflection.', 'One moment. I am considering the etiquette.'], muse: ['That reminds me of my own funeral. Lovely day.', 'I was buried somewhere rather like this.'],
    formLow: ['I am not at my best. Rigor, you understand.', 'A touch of the grave about me today.'], formHigh: ['I feel positively lively today.', 'One has not felt this spry in decades.'],
    idle: ['Such restful gloom.', 'I had a house like this once. Smaller.', 'One does miss having a pulse.', 'Dreadfully quiet. I approve.', 'One forgets how the living hurry.', 'My compliments to whoever dug this.',
      'The damp does wonders for the complexion.', 'I do miss tea. And tasting it.'],
    mateOut: ['One of our party is indisposed. Do carry on.', 'Do go up and rest, dear friend. We shall manage.'], together: ['Do keep up, dear friends.', 'Company. How long it has been.'],
    fall: ['Not again... how tiresome...', 'How tedious... dying twice...', 'Do excuse me... I must lie down...'],
  },
  orc: {
    start: ['Me go down.', 'Dark hole. Good.', 'Orc go. Things die.', 'Down. Now.', 'Me first. Always.', 'Hole deep. Orc not care.'], startAgain: ['Hole again.', 'Me know hole.', 'Same hole. More smash.', 'Orc back.'],
    arrive: ['Shiny rocks.', 'Glow. Pretty. No tell other orcs.', 'Big cave. Good echo.', 'Dark. Wet. Fine.'],
    see: { slime: ['Jelly. Me cut.', 'Wet thing. Smash wet thing.'], slimelet: ['Two now! Bah!', 'Small jelly. Stomp.'], bat: ['Flappers. Bah.', 'Wing rat. Come here!'], spider: ['Leg-thing! Smash!', 'Many legs. Pull off.'],
      beetle: ['Shell bug. Crack it.', 'Hard back. Hit harder.'], sporeling: ['Walking food.', 'Mushroom walk. Wrong.'], boss: ['Big jelly. Good fight.', 'Biggest jelly. Mine.'],
      bossBeetle: ['Big shell. Big crack.', 'Shell like wall. Break wall.'], bossBat: ['Big flapper. Come down!', 'Roof thing! Fight orc!'], bossSpider: ['Mother leg-thing. Smash big.', 'Web mother. Me not scared.'],
      bossSpore: ['Big mushroom. Chop.', 'Mushroom king. Fall now.'], any: ['Thing there. Hit thing.', 'Enemy. Good.', 'Something. Smash it.', 'You. Fight.'] },
    seeAgain: { any: ['More. Good.', 'Again hit.', 'More smash.', 'Another. Ha.', 'Keep coming.'] }, kill: { any: ['Dead.', 'Smashed.', 'Next.', 'Ha.', 'Broke it.', 'Orc win.', 'Flat now.', 'Good smash.'] },
    weakHit: ['It feel that.', 'Soft spot. Ha!', 'That hurt it. More.'], crit: ['HA!', 'Good hit.', 'Big hit!', 'Orc strong!'], hurt: ['Ow. Angry now.', 'Hurt. Hit back.', 'Grr. Blood.', 'That all? Ha.', 'Me feel that.'],
    lowHealth: ['Me bleed much.', 'Orc tired.', 'Arms heavy. Bad.'], cleanFight: ['No scratch.', 'Too easy.', 'It not touch orc.'],
    web: ['Sticky! Bah!', 'Web. Me hate web.'], dodge: ['Miss. Ha.', 'Slow thing.'], slammed: ['Oof. Heavy.', 'Ugh. Good hit.'], bossSplit: ['It make small ones!', 'More small ones. Stomp all.'], bossHalf: ['It weak now!', 'It bleed. Hit more!'],
    hole: ['Hole. Jump.', 'No ladder. Jump.'], drop: ['Long fall. Knees hurt.', 'Land hard. Fine.'], stairs: ['Steps. Who make?', 'Stone steps. Old.'], drink: ['Water good.', 'Cold. Good.'], springSkip: ['Water. No need.', 'Not thirsty.'],
    secretNotice: ['Wall broke. Look.', 'Wall wrong. Thin.'], secretNudge: ['You say. Me hit wall.', 'Hit wall? Me hit wall.'], secretOpen: ['Hidden room. Ha!', 'Wall fall. Room!'], secretLoot: ['Mine now.', 'Hidden gold. Orc gold now.'],
    cocoon: ['Small wing free. Go.', 'Little thing go. Not food.'],
    treasure: ['Gold! Much gold!', 'Shiny. Mine.', 'Heavy box. Good box.', 'Gold. Buy meat.'], levelUp: ['Orc stronger!', 'Me bigger now!'], tooHard: ['Too big. Even for orc.', 'Bad fight. Me say it.', 'Too strong. Me no lie.'],
    retreat: ['Go back. Fine.', 'Me go. Not happy.'], noReach: ['No can go back.'],
    deeper: ['More down.', 'Deep. Good.', 'Down again. Good.', 'Deeper. More fight.'], gather: ['Take plant.', 'In bag.', 'Pick. Sell.'], rest: ['Sit. Fire.', 'Rest. Short.'], spores: ['Cough! Bad dust!', 'Bad air. Ack!'],
    potion: ['Drink. Better.', 'Bitter. Strong now.'],
    unknown: ['What hurt it? Hit and see.', 'New thing. Me learn by hit.'], learned: ['Me know these now.', 'Now me know soft spot.'],
    equip: { club: ['Club. Good.'], spear: ['Pointy stick.'], sword: ['Blade.'], any: ['This one.', 'Change stick.'] }, tryOther: ['No work. Other one.', 'Bounce off. Bah. Swap.'],
    packFull: ['Bag full. Bah.', 'No room. Orc sad.'], noRoom: ['No room. Leave.'], tipped: ['Plants out. Gold in.'], webCut: ['Cut web.', 'Web gone.'], think: ['Me think. Hurts.', 'Wait. Think. Done.'],
    muse: ['Rock look like goat.', 'Me remember old fight.'],
    formLow: ['Bad sleep. Arm slow.', 'Head hurt today.'], formHigh: ['Good day. Smash day.', 'Me strong today!'],
    idle: ['Quiet. No like.', 'Hungry.', 'Where fight?', 'Boots wet. Bah.', 'Walk. Walk. Bah.', 'Me want meat.', 'Too quiet. Bad quiet.', 'Cave smell like home.'],
    mateOut: ['Friend hurt. Friend go home.', 'Friend fall. We fight on.'], together: ['Stay near. Me lead.', 'Many go. Good.'],
    fall: ['Orc... fall...', 'Good... fight...', 'Me... sleep now...'],
  },
  goblin: {
    start: ['{me} go down-down!', 'Dark! {me} like dark.', '{me} first! {me} always first!', 'Down the hole-hole. Hee!', 'Sneaky feet. Go!'], startAgain: ['Hole again, yes-yes.', '{me} know this hole!', 'Back-back again!'],
    arrive: ['Ooh! Glowy!', 'Shinies everywhere!', 'Big dark! {me} like.', 'Echo! Echo-echo! Hee.'],
    see: { slime: ['Wobble-thing! Poke it!', 'Jelly-jelly! Eww!'], slimelet: ['Two wobbles! No fair!', 'Baby wobbles! Stomp-stomp!'], bat: ['Flap-flaps! Duck!', 'Wing thing! No bite {me}!'],
      spider: ['Legs! Too many legs!', 'Creepy legs! Away-away!'], beetle: ['Hard bug. No bite it.', 'Clicky bug! Hard-hard.'], sporeling: ['Walky mushroom! Hee!', 'Mushroom got feet! Why?'],
      boss: ['Big wobble. Very big. Oh no.', 'Too big! {me} too small!'], bossBeetle: ['Biggest bug! {me} small!', 'Bug like house! Oh no-no.'], bossBat: ['Big flap-flap! Hide!', 'Sky monster! In cave!'],
      bossSpider: ['Mama legs! No-no-no!', 'Web mama see {me}. Bad.'], bossSpore: ['Big mushroom breathe. {me} no like.', 'Giant puffy! No breathe!'],
      any: ['Thing! Stab thing!', 'Eek! Thing!', 'Something! {me} poke it.', 'Who there? Who-who?'] },
    seeAgain: { any: ['More things!', 'Again-again!', 'More? More-more!', 'Another! {me} busy!', 'Too many things!'] },
    kill: { any: ['Hee! Dead!', '{me} win!', 'Stabby-stab. Done.', '{me} best stabber!', 'Dead-dead. Hee!', 'Poke, poke, done.', 'It fall down!'] },
    weakHit: ['Ooh, it squeak!', 'Ooh! Soft bit!', 'It no like that! Again!'], crit: ['Hee hee!', 'Big stab! Hee!', '{me} so good!'], hurt: ['Eek! Ow-ow!', 'No hit {me}!', 'Ow! Mean!', 'That hurt-hurt!', '{me} tell on you!'],
    lowHealth: ['{me} leak. Bad-bad.', '{me} want go home.', '{me} wobbly. Bad wobbly.'], cleanFight: ['No touch {me}! Hee!', '{me} too quick! Hee hee!'],
    web: ['Sticky! Get off-off!', 'Stuck-stuck! Help {me}!'], dodge: ['Miss! Too slow!', 'Hee! No catch {me}!'], slammed: ['Squish! Ow!', 'Flat {me}! Ow-ow.'], bossSplit: ['It make babies!', 'More small ones! No fair-fair!'],
    bossHalf: ['It tired! Stab more!', 'It ouchy now! More stab!'],
    hole: ['Hole! Jump-jump!', 'No ladder! Wheee!'], drop: ['Wheee! Ow.', 'Bump! {me} fine.'], stairs: ['Steps. Too big steps.', 'Steps! Hop-hop.'], drink: ['Slurp. Good water.', 'Glug-glug. Ahh.'],
    springSkip: ['Water. {me} fine.', 'No thirsty. Later.'],
    secretNotice: ['Wall crack! Secret?', 'Wall funny! {me} see crack.'], secretNudge: ['You say poke wall? {me} poke.', 'Poke wall? Yes-yes.'], secretOpen: ['Secret hole! Hee!', 'Wall go boom! Hee!'],
    secretLoot: ['Finders keepers!', 'Hidden shinies! {me} keep!'], cocoon: ['Fly, small wing. Go-go.', 'Bye-bye, flutter!'],
    treasure: ['SHINIES! All shinies!', 'Gold-gold-gold!', 'Big box! Big-big box!', '{me} rich! Rich-rich!'], levelUp: ['{me} bigger! Inside.', '{me} stronger! Fear {me}!'],
    tooHard: ['Too big-scary. {me} say no.', 'Bad idea. Very bad.', 'Too strong for {me}. No-no.'], retreat: ['Run-run! Yes!', 'Go home! Good idea!'], noReach: ['No way back-back.'],
    deeper: ['Down more. Down-down.', 'More down! Wheee!', 'Deeper-deeper. Dark-dark.', 'Down again. {me} dizzy.'], gather: ['Grab-grab.', 'In sack!', 'Pick-pick. Sell-sell.'], rest: ['Sit by warm.', 'Warm! {me} sit.'],
    spores: ['Sneezy dust! Achoo!', 'Bad dust! Cough-cough!'], potion: ['Glug! Yuck. Good.', 'Bleh! Better now.'],
    unknown: ['What it scared of? {me} not know.', 'New thing! {me} not know.'], learned: ['{me} know trick now!', '{me} clever! Know them now.'],
    equip: { club: ['Bonk stick!'], spear: ['Poke stick!'], sword: ['Slicey!'], any: ['This one!', 'Other stick!'] }, tryOther: ['No work! Other stick!', 'It bounce! Swap-swap!'],
    packFull: ['Sack full! No fair!', 'No more room! {me} cry.'], noRoom: ['No room. Sad {me}.'], tipped: ['Plants out, shinies in!'], webCut: ['Snip-snip.', 'Cut-cut. Sticky.'],
    think: ['{me} think... think... ow.', 'Hmm-hmm. {me} got plan. No. Gone.'], muse: ['Ooh. Pretty rock.', 'Ooh. Drip make music.'],
    formLow: ['{me} sleepy today.', '{me} clumsy today.'], formHigh: ['{me} quick-quick today!', '{me} sharp-sharp today!'],
    idle: ['Too quiet. {me} hum.', '{me} hungry.', 'Any shinies here?', 'Feet cold. {me} no like.', '{me} bored. Bored-bored.', 'Smell that? {me} smell that.', '{me} sing? No? Fine.', 'Walk, walk, walk. Hmph.'],
    mateOut: ['Friend fall down! Go up-up!', 'One gone! Stay close-close!'], together: ['Stay with {me}! {me} boss!', 'Many friends! Hee!'],
    fall: ['{me}... squished...', 'Ow... all dark...', '{me}... go sleep...'],
  },
};
// Words a telegraphic speaker swaps or leaves out ('' means left out).
const SMALL = { a: '', an: '', the: '', is: '', are: '', am: '', was: '', were: '', be: '', been: '', being: '', will: '', would: '', shall: '', should: '', could: '', may: '', might: '',
  do: '', does: '', did: '', of: '', to: '', it: '', its: '', that: '', this: '', there: '', very: '', really: '', just: '', quite: '', so: '', too: '', for: '', with: '', at: '', in: '', on: '', as: '', by: '',
  and: '', but: '', or: '', if: '', then: '', than: '', actual: '', actually: '', only: '', oh: '', well: '', have: 'got', has: 'got', had: 'got', not: 'no', never: 'no', cannot: 'no can', nothing: 'no thing',
  probably: 'maybe', somebody: 'who', something: 'thing', better: 'good', lovely: 'good', i: '{me}', me: '{me}', my: '{me}', mine: '{me}', myself: '{me}', we: '{me}', our: '{me}', your: 'you' };
const sentences = (text) => text.match(/[^.!?]+[.!?]*\s*/g) || [text];
function telegraph(text, me) {
  return sentences(text).map((part) => {
    const end = (part.match(/[.!?]+\s*$/) || ['.'])[0].trim(), words = part.replace(/[.!?]+\s*$/, '').trim().split(/\s+/);
    const kept = words.map((w) => { const plain = w.toLowerCase().replace(/[^a-z'-]/g, ''), swap = SMALL[plain]; return swap === undefined ? w.replace(/,$/, '') : swap.replace('{me}', me); }).filter(Boolean);
    const out = (kept.length ? kept : [words.reduce((a, b) => (b.length > a.length ? b : a), '')]).join(' ');
    return out.charAt(0).toUpperCase() + out.slice(1) + (end.includes('!') ? '!' : end.includes('?') ? '?' : end.length > 1 ? '...' : '.');
  }).join(' ');
}
// Each sentence said back to front, letter by letter.
function backwards(text) {
  return sentences(text).map((part) => {
    const end = (part.match(/[.!?]+\s*$/) || [''])[0].trim(), body = [...part.replace(/[.!?]+\s*$/, '').trim()].reverse().join('').toLowerCase();
    const tidy = body.replace(/ ,/g, ',').replace(/,(?=[^ ])/g, ', ');          // a comma still follows its word
    return tidy.charAt(0).toUpperCase() + tidy.slice(1) + end;
  }).join(' ');
}
// A plain line dressed up: grander words where there are any, and a flourish at one end.
const GRAND = { very: 'most', big: 'considerable', good: 'splendid', great: 'splendid', nice: 'agreeable', bad: 'regrettable', small: 'modest', little: 'modest', hate: 'deplore', love: 'adore',
  want: 'should like', need: 'require', think: 'rather think', stew: 'bouillon', bed: 'bedchamber', sleep: 'slumber', boots: 'footwear' };
const AFTER = [', if you please.', ', upon my word.', ', I must confess.', ', quite.'], BEFORE = ['I say! ', 'Dear me. ', 'Good heavens. ', 'Upon my soul! '];
function fancy(text) {
  const grand = text.replace(/[A-Za-z']+/g, (w) => { const g = GRAND[w.toLowerCase()]; return !g ? w : w[0] === w[0].toUpperCase() ? g.charAt(0).toUpperCase() + g.slice(1) : g; });
  const pick = text.length % 4;
  return grand.endsWith('.') && !grand.endsWith('..') ? grand.slice(0, -1) + AFTER[pick] : BEFORE[pick] + grand;      // a flourish after a plain statement, an exclamation before anything else
}
// A line said by someone who has had a drink: every other s is slushy, and now and then a hiccup.
export function slur(text) {
  let n = 0;
  const out = text.replace(/s(?=[a-z])/g, (m) => (n++ % 2 ? m : 'sh'));
  return text.length % 3 === 0 ? out.replace(/[.!?]*$/, '... hic!') : out;
}
// What a line becomes in the mouth of this kind of speaker.
export function tongue(kin, text, name = 'Me') {
  if (kin === 'undead') return fancy(text);
  if (kin === 'skeleton') return backwards(text);
  if (kin === 'orc') return telegraph(text, 'Me');
  if (kin === 'goblin') return telegraph(text, name);
  return text;
}

// The lines for the Painted Hills are kept in their own file.
addLines(BARKS, HILL_BARKS); addLines(VOICE_LINES, HILL_VOICES); addLines(KIN_LINES, HILL_KIN); Object.assign(RULES, HILL_RULES);
addLines(BARKS, QUEST_BARKS); addLines(VOICE_LINES, QUEST_VOICES); Object.assign(RULES, QUEST_RULES);

const ALWAYS_SAID = { equip: 1, tryOther: 1, poked: 1, lifted: 1, pointed: 1, pointTrap: 1, pointBoss: 1, pointMob: 1, pointThing: 1, pointArrive: 1, tooHard: 1, retreat: 1, see: 1, treasure: 1, questFind: 1, questRescue: 1, questHunt: 1, rise: 1 };      // even the quiet ones say these
// A line is remembered as a short number worked out from its words, so the memory stays small
// and lines can be added or reworded freely.
const mark = (text) => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } h >>>= 0; return (h ^ (h >>> 20)) & 0xfffff; };
const OWN = 2.5, NATIVE = 3;       // how much likelier a line of their own voice, or of their own people, is than a plain one
const REMEMBER = 240;              // lines kept in mind for any one kind of moment

// How much adventurers talk, from 0 (not at all) to 10, as set on the title page. Below 10 there is a quiet
// spell after anything said, longer the lower it is; only a few things are worth breaking it for.
export const TALK = 3;                    // what it is until somebody changes it
let talkLevel = 10;
export const setTalk = (n) => { talkLevel = Math.max(0, Math.min(10, Number(n ?? TALK))); };
export const talkNow = () => talkLevel;
const quietSpell = () => 60 * ((10 - talkLevel) / 10) ** 2;
const MUST_SAY = new Set(['equip', 'tryOther', 'tooHard', 'levelUp', 'retreat', 'fall', 'poked', 'lifted', 'dropped', 'pointed', 'pointTrap', 'pointBoss', 'pointMob', 'pointThing', 'pointArrive', 'smite']);

// Lines that would be out of place in a dungeon, going by what they mention: the hollow is Glowcap
// Hollow, the Painted Hills are built of brick and are no caves, and not every dungeon has slimes.
export function misplaced(level) {
  const no = [];
  if (level.theme !== 'glowcap') no.push(/\bthe hollow\b/i);
  if (level.area) no.push(/\bcaves?\b/i);
  if (level.floors && !level.floors.some((f) => (f.mobs || []).some((m) => m.kind === 'slime'))) no.push(/\bslimes\b/i);
  return no;
}

export class Narrator {
  // kin: what the speaker is, if not human (it changes how they talk). name: their name, which a goblin uses for itself.
  // said: what they remember having said on earlier runs, as this.said gave it back then (or null).
  // It is copied, never changed. this.said is the memory as it now stands: plain data, { kind of moment: [numbers] }.
  constructor(seed, voice, kin = null, name = 'Me', said = null) {
    this.rand = rng(seed * 7919 + 13); this.voice = VOICES[voice] ? voice : 'optimistic'; this.kin = kin; this.name = name; this.quietUntil = 0; this.last = {}; this.seen = {}; this.misplaced = [];
    this.said = {};
    if (said && typeof said === 'object') for (const [k, v] of Object.entries(said)) if (Array.isArray(v)) this.said[k] = v.filter((n) => Number.isInteger(n)).slice(-REMEMBER);
  }
  // Everything this speaker could say at such a moment: their own people's lines, their own
  // voice's, and the plain ones. On first sight of a creature only lines about that creature
  // count where there are any; elsewhere the ones that fit anything are added in.
  choices(kind, about) {
    const from = (set, w, native) => {
      const p = set && set[kind]; if (!p) return [];
      const list = Array.isArray(p) ? p : p[about] && kind === 'see' ? p[about] : [...(p[about] || []), ...(p.any || [])];
      return list.map((text) => ({ text, w, native }));
    };
    const kin = from(KIN_LINES[this.kin], NATIVE, true), own = from(VOICE_LINES[this.voice], OWN, false);
    const plain = VOICES[this.voice].only && own.length ? [] : from(BARKS, 1, false);
    const all = [...kin, ...own, ...plain], fit = all.filter((c) => !this.misplaced.some((re) => re.test(c.text)));
    return fit.length ? fit : all;
  }
  // One of the choices that has not been said yet. Once every one of them has been, they are
  // all open again (but the last one said is not the first one back).
  pick(key, choices) {
    const seen = new Set(), list = [];
    for (const c of choices) { const n = mark(c.text); if (!seen.has(n)) { seen.add(n); list.push({ ...c, n }); } }
    if (!list.length) return null;
    let mem = this.said[key] || [], left = list.filter((c) => !mem.includes(c.n));
    if (!left.length) {
      const latest = mem[mem.length - 1];
      mem = mem.filter((n) => !seen.has(n));
      if (list.length > 1 && seen.has(latest)) mem.push(latest);
      left = list.filter((c) => !mem.includes(c.n));
    }
    let total = 0; for (const c of left) total += c.w;
    let r = this.rand() * total, chosen = left[left.length - 1];
    for (const c of left) { r -= c.w; if (r < 0) { chosen = c; break; } }
    mem.push(chosen.n); this.said[key] = mem.slice(-REMEMBER);
    return chosen;
  }
  // Returns a line for this moment, or null if staying quiet is better.
  line(kind, t, about) {
    const rule = RULES[kind] || {}, talk = VOICES[this.voice].talk;
    if (!talkLevel || (t < (this.spoke ?? -999) + quietSpell() / Math.max(0.7, Math.min(1.4, talk)) && !MUST_SAY.has(kind))) return null;
    if (!rule.urgent && t < this.quietUntil) return null;
    if (t < (this.last[kind] ?? -999) + (rule.wait ?? 0) / Math.max(0.6, talk)) return null;
    const chance = Math.min(1, (rule.chance ?? 1) * (rule.urgent && talk >= 0.5 ? 1 : talk) + (ALWAYS_SAID[kind] ? 1 : 0));
    if (this.rand() > chance) return null;
    const picked = this.pick(kind, this.choices(kind, about));
    if (!picked) return null;
    const words = picked.text.replaceAll('{who}', this.who || 'our friend');      // who: the companion being talked about, set by the run
    const text = picked.native ? words.replaceAll('{me}', this.name) : tongue(this.kin, words, this.name);      // their own people's lines are already in their tongue
    this.last[kind] = t; this.spoke = t; this.quietUntil = t + (PAUSE + text.length * 0.03) / Math.min(1.6, Math.max(0.6, talk));
    return text;
  }
  // First meeting with a kind of creature on this run: name it and, if the adventurer knows what
  // hurts it (weakness is given), say whether they are carrying the thing for the job.
  meet(mobKind, weakness, carries, t) {
    const first = !this.seen[mobKind]; this.seen[mobKind] = true;
    if (!first) return this.line('seeAgain', t, mobKind);
    const opener = this.line('see', t, mobKind);
    if (!opener || mobKind === 'slimelet') return opener;
    const hints = WEAKNESS_LINES[weakness];
    const add = (key, list, native) => { const c = this.pick(key, list.map((text) => ({ text, w: 1, native }))); return native ? c.text.replaceAll('{me}', this.name) : tongue(this.kin, c.text, this.name).replaceAll('{me}', this.name); };
    if (!hints) { if (this.rand() >= 0.33) return opener; const theirs = (KIN_LINES[this.kin] || {}).unknown; return opener + ' ' + add('unknown', theirs || BARKS.unknown, !!theirs); }
    return opener + ' ' + add((carries ? 'fits:' : 'lacks:') + weakness, carries ? hints.fits : hints.lacks, false);
  }
}
