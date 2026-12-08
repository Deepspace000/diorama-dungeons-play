// What adventurers say as they go: a small database of lines, and the rules that keep them
// fitting the moment and not repeating. Add lines freely; nothing else needs to change.
import { rng } from './rng.js';

// How each kind of weakness is talked about. "fits" is said when the adventurer's own weapon
// matches the weakness, "lacks" when it does not.
export const WEAKNESS_LINES = {
  slash: { fits: ['A blade will work well here.', 'This is sword work.', 'Cut it and it comes apart.'], lacks: ['A blade would part it. I have none.', 'Wish I had an edge for this.'] },
  bash:  { fits: ['Crushing will work well here.', 'A good thump should do it.'], lacks: ['Crushing would work well here. I have nothing heavy.', 'A club would serve better than this.'] },
  stab:  { fits: ['A quick thrust will do it.', 'Stick it and it drops.'], lacks: ['A spear would skewer it. I did not bring one.', 'Hard to pin without a point.'] },
};

// Lines by moment. Entries under "see" and "kill" are per creature; "any" is the fallback.
export const BARKS = {
  start: ['Down we go.', 'Mind the rungs...', 'Deep breath. In I go.', 'Smells of moss and trouble.'],
  startAgain: ['Back again.', 'I know this ladder well.', 'Once more into the hollow.'],
  arrive: ['Look at them glow...', 'Pretty. Probably poisonous.', 'Mushrooms taller than me.'],
  see: {
    slime: ['A slime...', 'Slime ahead.', 'Something is wobbling over there.'],
    slimelet: ['Now there are two!', 'It split. Of course it split.', 'Little ones. Wonderful.'],
    bat: ['Bats. Keep your head down.', 'Wings in the dark...', 'Eyes on the ceiling.'],
    spider: ['Spider! Above me!', 'Urgh. Legs. So many legs.'],
    boss: ['That is a very large slime.', 'So you are the one in charge.', 'Those crystals look sharp.'],
    beetle: ['A beetle. Look at the shell on it.', 'Something armoured, coming this way.'],
    sporeling: ['A walking mushroom. Of course.', 'That toadstool has legs.'],
    bossBeetle: ['A beetle the size of a cart.', 'That shell could stop a ballista.'],
    bossBat: ['That is no ordinary bat.', 'The roof just unfolded its wings.'],
    bossSpider: ['So that is what spun all this.', 'The mother of every spider down here.'],
    bossSpore: ['The whole cave is one mushroom...', 'It is breathing. The room is breathing.'],
    any: ['Something moved.', 'Not alone down here.'],
  },
  seeAgain: {
    slime: ['Another slime.', 'More jelly.'], bat: ['More bats.', 'Flapping again.'], spider: ['Not another one.'], beetle: ['Another shell to crack.'], sporeling: ['More mushrooms on the move.'],
    any: ['Here comes another.', 'Again?'],
  },
  kill: {
    slime: ['Sticky.', 'I will be scraping that off for days.'], slimelet: ['Pop.', 'Squish.'],
    bat: ['Got you.', 'Back to roost. For good.'], spider: ['Never liked spiders.', 'Eight legs, no luck.'],
    boss: ['It is done. It is really done!', 'Old Shardback, shattered.'],
    beetle: ['Cracked it.', 'Like opening a walnut.'], sporeling: ['Chopped.', 'Hold your breath...'],
    bossBeetle: ['The shell gave in the end.'], bossBat: ['The roof is quiet now.'], bossSpider: ['No more spinning.'], bossSpore: ['It has stopped breathing. Good.'],
    any: ['That is that.', 'One less.', 'Down you go.', 'Next.'],
  },
  weakHit: ['It felt that!', 'Right where it is soft.', 'That is the way.'],
  crit: ['Ha!', 'Clean hit!', 'That is the stuff.'],
  hurt: ['Ow!', 'Ngh!', 'Careless...', 'That stung.'],
  lowHealth: ['I cannot take much more.', 'Getting dizzy...', 'I need a rest. Badly.'],
  cleanFight: ['Not a scratch.', 'Too easy.', 'Barely broke a sweat.'],
  web: ['Urk! Sticky!', 'Get... off... me!', 'I can barely lift my arm.'],
  dodge: ['Too slow!', 'Missed me!', 'Whoa. Close.'],
  slammed: ['Oof. Heavy.', 'My ribs...', 'It hits like a cart.'],
  bossSplit: ['It is shedding little ones!', 'More of them? Really?'],
  bossHalf: ['It is weakening!', 'Keep at it!'],
  hole: ['A hole. Here goes.', 'Only way on is down.'],
  drop: ['Looks dangerous.', 'Long way down.', 'Knees, do not fail me now.', 'No climbing back up that.'],
  stairs: ['Stairs. Somebody built these.', 'Who carves steps down here?', 'Careful. They are slick.'],
  drink: ['Cold and sweet. Much better.', 'Ahh. I needed that.'],
  springSkip: ['A spring. I am fine for now.'],
  secretNotice: ['Hm? That wall looks cracked.', 'There is a draught from that wall.'],
  secretNudge: ['You think so? I will have a look.', 'That wall? If you say so.'],
  secretOpen: ['I knew it!', 'A hidden room!'],
  secretLoot: ['Somebody stashed this. Mine now.', 'Finders keepers.'],
  cocoon: ['Hold still, little one.', 'There. Off you fly.'],
  treasure: ['There it is!', 'Gold! Actual gold!', 'Worth every bruise.'],
  levelUp: ['I feel stronger!', 'Now we are getting somewhere.'],
  tooHard: ['This looks too hard for me.', 'I do not like my chances here.', 'That thing could flatten me.'],
  retreat: ['Right. Back to the tavern.', 'Understood. Pulling out.', 'Discretion it is.'],
  noReach: ['I cannot get back there now.'],
  deeper: ['Deeper we go.', 'Down again.', 'How far does this go?', 'Another ladder. Naturally.', 'The air is thicker down here.'],
  gather: ['These will sell.', 'Into the pack.', 'Somebody will want these.', 'Careful with the roots.'],
  rest: ['A moment by the fire.', 'Just to catch my breath.'],
  spores: ['Cough! Spores!', 'Do not breathe it in.', 'My eyes!'],
  potion: ['Down the hatch!', 'That draught was worth every coin.', 'Bitter. Good.'],
  formLow: ['Not feeling my best today.', 'My arms are lead this morning.', 'Slept badly. It shows.'],
  formHigh: ['I feel sharp today.', 'Everything is landing today.', 'Light on my feet today.'],
  think: ['Hold on. Let me think about this.', 'Now, what is the best way to go about it?', 'Options. There are always options.', 'High or low? Left or right? Hm.'],
  muse: ['Hm? Oh. Sorry. Miles away.', 'Look at that. Just look at it.', 'I wonder who first came down here.', 'That rock looks like my aunt.'],
  drunkMiss: ['Whoops.', 'There are two of you. Hold still.', 'Hic. Missed.', 'The floor moved.'],
  unknown: ['No idea what hurts it.', 'Never fought one of these.', 'What are you weak to, I wonder?'],
  learned: ['I have the measure of these now.', 'Now I know how to deal with those.', 'Lesson learned. I will remember that.'],
  equip: { sword: ['Sword out.', 'Blade for this one.'], club: ['Club time.', 'Out comes the club.'], spear: ['Spear, I think.', 'Point first.'], any: ['Right tool for the job.'] },
  tryOther: ['That glanced off. Something else, then.', 'Not working. Let me try this.', 'It barely noticed. Change of plan.'],
  packFull: ['My pack is full. It will have to stay.', 'No room. What a waste.', 'I cannot carry another thing.'],
  noRoom: ['No room for that. Walking on.', 'Nowhere to put it.'],
  tipped: ['Out go the leftovers. Gold weighs the same.', 'Sorry, mushrooms. Coins come first.'],
  webCut: ['Urgh, web everywhere.', 'Through we go.', 'Thick as rope, this stuff.'],
  idle: ['Quiet down here.', 'Should have packed more bread.', 'I wonder who lit these mushrooms.', 'Drip. Drip. Drip.', 'The tavern feels far away.', 'My lantern likes it here.'],
  fall: ['Too... much...'],
};

// How often each kind of line may come up: seconds before the same kind can be said again,
// and the chance it is said at all when its moment arrives. Urgent lines skip the general pause.
const RULES = {
  start: { urgent: true }, startAgain: { urgent: true }, arrive: { wait: 999 },
  see: { urgent: true }, seeAgain: { chance: 0.5, wait: 9 },
  kill: { chance: 0.45, wait: 7 }, weakHit: { chance: 0.6, wait: 25 }, crit: { chance: 0.5, wait: 12 },
  hurt: { chance: 0.3, wait: 9 }, lowHealth: { wait: 16, urgent: true }, cleanFight: { chance: 0.45, wait: 20 },
  web: { urgent: true }, dodge: { chance: 0.8, wait: 5 }, slammed: { chance: 0.7, wait: 6 },
  bossSplit: { urgent: true }, bossHalf: { wait: 999 }, hole: {}, drop: { chance: 0.9, wait: 4 }, stairs: { wait: 999 },
  drink: { urgent: true }, springSkip: {}, secretNotice: { urgent: true }, secretNudge: { urgent: true },
  secretOpen: { urgent: true }, secretLoot: {}, cocoon: { urgent: true }, treasure: { urgent: true },
  levelUp: { urgent: true }, tooHard: { urgent: true, wait: 12 }, retreat: { urgent: true }, noReach: { urgent: true },
  idle: { chance: 1, wait: 17 }, fall: { urgent: true },
  drunkMiss: { chance: 0.7, wait: 6 }, think: { chance: 0.7, wait: 14 }, muse: { urgent: true }, formLow: { wait: 999 }, formHigh: { wait: 999 }, unknown: { chance: 0.5 }, learned: { urgent: true }, equip: { chance: 0.6, wait: 8 }, tryOther: { urgent: true, wait: 6 }, packFull: { urgent: true, wait: 30 }, noRoom: { wait: 30 }, tipped: { wait: 30 }, webCut: { chance: 0.3, wait: 20 },
  potion: { urgent: true }, deeper: { chance: 0.7, wait: 20 }, gather: { chance: 0.5, wait: 25 }, rest: { urgent: true }, spores: { chance: 0.6, wait: 10 },
};
const PAUSE = 3.4;        // seconds of quiet after any line before an ordinary one may follow

// ───────────────────────── kinds of talker ─────────────────────────
// Every adventurer has a voice. It sets how much they say (talk: 1 is average) and gives them
// their own lines for many moments; where a voice has no line of its own, the plain ones above
// are used. Later this is also what party conversations will be built from.
export const VOICES = {
  quiet:      { talk: 0.35, label: 'quiet' },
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
    start: ['Hm.', 'Down.'], see: { boss: ['Big.'], any: ['...', 'There.'] }, kill: { any: ['Done.', 'Mm.'] },
    hurt: ['Tch.'], lowHealth: ['Bad.'], drop: ['Deep.'], drink: ['Good.'], treasure: ['Gold.'], levelUp: ['Stronger.'], idle: ['...', 'Hm.'],
    web: ['Stuck.'], dodge: ['Close.'], secretOpen: ['Ah.'], cleanFight: ['Easy.'], tooHard: ['Too much.'], retreat: ['Going.'], arrive: ['Bright.'],
  },
  chatty: {
    start: ['Right, ladder, here we go, did I pack the rope?', 'Off we go! I love a good cave. Mostly.'],
    arrive: ['Ooh, look at the colours. Look at them!'],
    see: { slime: ['Oh, a slime! My cousin kept one. Briefly.'], bat: ['Bats! They get in your hair, you know.'], spider: ['Spider! Big one! I am fine. Totally fine.'], boss: ['Well, would you look at the size of that.'], any: ['Company! Not the friendly sort, I think.'] },
    kill: { any: ['And that is how you do it. Did you see that?', 'Another one down. I should keep count. Five? Six?'] },
    hurt: ['Ow! Rude. Very rude.'], lowHealth: ['I would quite like to sit down now, if that is all right.'], drop: ['That was further than it looked. They always are.'],
    drink: ['Oh, that is lovely. Is it meant to tingle?'], treasure: ['Treasure! Real treasure! Wait till they hear about this.'], levelUp: ['Did you feel that? I felt that. I feel amazing.'],
    idle: ['Did I leave the kettle on? No. Maybe. No.', 'Quiet, is it not? Too quiet. I will fill it.', 'This reminds me of a story. A long one.', 'I wonder what is for supper. Stew, I hope.'],
    web: ['Urgh, it is in my hair, it is in my HAIR.'], dodge: ['Ha! Did you see me move? I did not know I could.'], secretOpen: ['A secret room! I love a secret room!'],
    cleanFight: ['Not a scratch! Not one! Write that down.'], tooHard: ['I do not mean to fuss, but this looks too hard for me.'], retreat: ['Coming, coming! Tell them to warm the stew.'],
  },
  funny: {
    start: ['After you. No? Fine. After me.', 'If I am not back by supper, eat mine.'],
    see: { slime: ['A slime. Somebody sneezed a big one.'], bat: ['Bats. Mice with ambition.'], spider: ['A spider. I have boots older than you.'], boss: ['I have seen puddings like you. Smaller, though.'], any: ['Hello. Are you friendly? No? Shame.'] },
    kill: { any: ['Do not get up.', 'Was it something I said?'] },
    hurt: ['Not the face! I need that.'], lowHealth: ['I am fine. This is my blood, but not all of it.'], drop: ['Stuck the landing. Nobody saw. Typical.'],
    drink: ['Notes of moss. A cheeky little spring.'], treasure: ['I am rich! Well. Richer. Well. Less poor.'], levelUp: ['I have grown. Inwardly.'],
    idle: ['I spy with my little eye... rock.', 'Note to self: bring a snack. And a self.'],
    web: ['I look like a badly wrapped present.'], dodge: ['Missed! Want another go? No? Good.'], secretOpen: ['A hidden room. I do love an old trick.'],
    cleanFight: ['Flawless. I should charge more.'], tooHard: ['That looks too hard for me, and I am an optimist.'], retreat: ['Tactical supper break. Understood.'],
  },
  dark: {
    start: ["Every cave is somebody's grave.", 'Down into the dark. It suits me.'],
    see: { slime: ['A slime. It digests things slowly.'], bat: ['Bats. They wait for you to stop moving.'], spider: ['It was watching me the whole time.'], boss: ['It has eaten better adventurers than me.'], any: ['Something hungry is near.'] },
    kill: { any: ['Dust, like the rest of us one day.', 'It will not be missed.'] },
    hurt: ['Pain. An old friend.'], lowHealth: ['So this is how it ends.'], drop: ['Others fell here. I can tell.'], drink: ['Cold as a grave. Refreshing.'],
    treasure: ['Gold outlasts its owners. Always.'], levelUp: ['Stronger. It only delays things.'], idle: ['The dark has a sound, if you listen.', 'Somebody died down here. Probably several.'],
    web: ['Wrapped for later. How thoughtful.'], dodge: ['Not today.'], secretOpen: ['Sealed for a reason, no doubt.'], cleanFight: ['They never stood a chance.'],
    tooHard: ['This one ends with me in the ground.'], retreat: ['The grave can wait another day.'],
  },
  angry: {
    start: ['Let us get this over with.', 'Who put a cave HERE?'],
    see: { slime: ['A slime. I HATE slimes.'], bat: ['Bats! Get out of my cave!'], spider: ['Come down here and say that!'], boss: ['Oh, you think you are big?'], any: ['You picked the wrong day.'] },
    kill: { any: ['And STAY down!', 'Who is next? WHO?'] },
    hurt: ['You will pay for that!'], lowHealth: ['I am not done! Not even close!'], drop: ['Stupid hole.'], drink: ['About time.'], treasure: ['Finally. Mine. All of it.'],
    levelUp: ['Now I can hit HARDER.'], idle: ['Whoever built this place owes me boots.', 'It is damp. I hate damp.'], web: ['GET IT OFF!'], dodge: ['Too slow, you lump!'],
    secretOpen: ['Hiding things from ME?'], cleanFight: ['That is what you get.'], tooHard: ['I hate to say it. This is too much.'], retreat: ['Fine! FINE. I am coming.'],
  },
  scared: {
    start: ['It is very dark down there...', 'I can do this. I can do this.'],
    see: { slime: ['Eek! It is moving!'], bat: ['Oh no, oh no, bats.'], spider: ['S-s-spider!'], boss: ['Oh no. Oh no no no.'], any: ['W-what was that?'] },
    kill: { any: ['Is it dead? Is it really dead?', 'I did it? I did it!'] },
    hurt: ['Aah! It got me!'], lowHealth: ['I want to go home.'], drop: ['I did not look. I could not look.'], drink: ['Safe. Just for a moment.'], treasure: ['I made it? I made it!'],
    levelUp: ['Maybe I am braver than I thought.'], idle: ['Was that a noise? That was a noise.', 'Just the wind. Caves have wind. Probably.'], web: ['It has me! IT HAS ME!'], dodge: ['Eep!'],
    secretOpen: ['W-what if something lives in there?'], cleanFight: ['It did not even touch me!'], tooHard: ['I cannot do this. It is too hard.'], retreat: ['Oh, thank goodness. Coming!'],
  },
  neurotic: {
    start: ['Rope, lantern, sword. Rope, lantern, sword.', 'Left foot first. It has to be left.'],
    see: { slime: ['Slime. Do not touch it. Do NOT touch it.'], bat: ['Bats carry things. Illnesses. Lots.'], spider: ['It touched me. Did it touch me?'], boss: ['This was not in the plan. Where is the plan?'], any: ['That is seven things wrong now.'] },
    kill: { any: ['I will need to wash this sword. Twice.', 'One more. I am counting. I have to count.'] },
    hurt: ['Is it bleeding? It is bleeding.'], lowHealth: ['This is bad. This is very, very bad.'], drop: ['My ankle clicked. It never clicks.'], drink: ['Is this clean? It is not clean. Too late.'],
    treasure: ['Count it. Count it again.'], levelUp: ['Something changed. I do not like change.'], idle: ['Did I lock the door? I locked the door.', 'Sixty-one steps. No. Sixty-two.'],
    web: ['Sticky. Sticky. Sticky. Sticky.'], dodge: ['Too close. Far too close.'], secretOpen: ['An unlisted room. That worries me.'], cleanFight: ['Clean. For once.'],
    tooHard: ['I have thought it through. This is too hard.'], retreat: ['Yes. Good. Back the way we came. Exactly.'],
  },
  optimistic: {
    start: ['What a day for it!', 'I have a good feeling about this one.'], arrive: ['Oh, it is beautiful down here!'],
    see: { slime: ['A slime! They are sort of cute.'], bat: ['Bats! That means fresh air nearby.'], spider: ['A spider. Good luck, some say!'], boss: ['Big one! Big ones guard big treasure.'], any: ['A challenge! Lovely.'] },
    kill: { any: ['Well fought, little one.', 'We are making great time!'] },
    hurt: ['Only a scratch!'], lowHealth: ['Still standing! That counts.'], drop: ['Whee!'], drink: ['Good as new!'], treasure: ['I knew it would work out!'], levelUp: ['Onwards and upwards!'],
    idle: ['Lovely echo down here.', 'I bet the next room is the good one.'], web: ['Free silk!'], dodge: ['Missed! Lucky me.'], secretOpen: ['A bonus room! Today is our day.'],
    cleanFight: ['Perfect! As planned.'], tooHard: ['I love a challenge, but this looks too hard.'], retreat: ['Next time for sure!'],
  },
  rigid: {
    start: ['Descent begun. On schedule.', 'Proceeding as instructed.'],
    see: { slime: ['Slime, common. Engaging.'], bat: ['Bats sighted. Holding position.'], spider: ['Ambush from above. Noted.'], boss: ['Primary target located.'], any: ['Hostile. Engaging.'] },
    kill: { any: ['Target down. Proceeding.', 'Threat removed.'] },
    hurt: ['Hit taken. Continuing.'], lowHealth: ['Condition poor. Continuing regardless.'], drop: ['Drop completed. No injury.'], drink: ['Health restored. Resuming.'], treasure: ['Objective secured.'],
    levelUp: ['Improvement confirmed.'], idle: ['Pace is acceptable.', 'Lantern oil: sufficient.'], web: ['Movement impaired. Adjusting.'], dodge: ['Evaded.'], secretOpen: ['Unmapped room. Recording it.'],
    cleanFight: ['No damage taken. As required.'], tooHard: ['Assessment: this is too hard for me.'], retreat: ['Order received. Withdrawing.'],
  },
  depressed: {
    start: ['Another hole in the ground.', 'Might as well.'],
    see: { slime: ['A slime. We have a lot in common.'], bat: ['Bats. At least they have each other.'], spider: ['Of course there is a spider.'], boss: ['Sure. Why not. A big one.'], any: ['Oh good. More of this.'] },
    kill: { any: ['That did not help.', 'It was probably happier than me.'] },
    hurt: ['Figures.'], lowHealth: ['I suppose this is it.'], drop: ['Still falling, in a way.'], drink: ['Better. Not good. Better.'], treasure: ['Gold. It will not fix anything.'],
    levelUp: ['Stronger. Still me, though.'], idle: ['Nobody asked how I am.', 'The mushrooms glow. I do not.'], web: ['Stuck. Story of my life.'], dodge: ['Missed. Pity.'],
    secretOpen: ['A hidden room. Even rooms hide from me.'], cleanFight: ['Nothing touched me. As usual.'], tooHard: ['This is too hard. Most things are.'], retreat: ['Back to bed, then.'],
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
    start: ['Shall we descend? After you. No? Very well.', "Once more into the depths, with one's compliments."], startAgain: ['How delightful. This ladder again.'],
    arrive: ['What exquisite luminescence.', 'Charming. Quite the grotto.'],
    see: { slime: ['A gelatinous person approaches. How forward.'], slimelet: ['It has divided. How terribly vulgar.'], bat: ['Chiroptera, I believe. Do mind the hair.'], spider: ['An arachnid of some ambition, I see.'],
      beetle: ['A beetle in full armour. How formal.'], sporeling: ['A perambulating fungus. One has seen stranger.'], boss: ['Ah. The proprietor, I presume.'], bossBeetle: ['A most distinguished carapace, sir.'],
      bossBat: ['Madam. Do forgive the intrusion.'], bossSpider: ['The lady of the house, I take it.'], bossSpore: ['My word. The room itself is our host.'], any: ['We have company. Do forgive my appearance.'] },
    seeAgain: { any: ['Another caller. One is so popular.', 'More guests. How taxing.'] },
    kill: { any: ['Do give my regards to the hereafter.', 'I do apologise. It had to be done.', 'Rest well. I can recommend it.'] },
    weakHit: ['Ah, a tender spot. How indelicate of me.'], crit: ['Exquisitely done, if I say so myself.'], hurt: ['I say! That was uncalled for.', 'Mind the waistcoat, if you please.'],
    lowHealth: ['I fear I am coming apart. Again.', 'One feels positively mortal.'], cleanFight: ['Not a thread out of place.'], web: ['Most adhesive. Most unwelcome.'], dodge: ['A near thing. How bracing.'], slammed: ['Oof. Quite without ceremony.'],
    bossSplit: ['It multiplies. How very ill-bred.'], bossHalf: ['It flags. Courage, old bones.'],
    hole: ['A void beckons. One obliges.'], drop: ['A graceless descent. Pray do not mention it.'], stairs: ['Steps. Somebody had standards.'], drink: ['A most restorative vintage.'], springSkip: ['Water. I am quite well, thank you.'],
    secretNotice: ['That wall has the look of a secret.'], secretNudge: ['As you wish. I shall enquire of the wall.'], secretOpen: ['A concealed chamber! How deliciously gothic.'], secretLoot: ['I shall hold this in trust. Indefinitely.'], cocoon: ['Fly, little one. Do write.'],
    treasure: ['Remuneration at last. How gratifying.', 'Gold. It does outlast one, you know.'], levelUp: ['I feel quite reinvigorated. Relatively speaking.'],
    tooHard: ['I must respectfully decline. This is beyond me.', 'With regret, this exceeds my talents.'], retreat: ['A dignified withdrawal. Naturally.'], noReach: ['Alas, that way is closed to me now.'],
    deeper: ['Deeper still. One feels quite at home.'], gather: ['A specimen for the collection.'], rest: ['A moment by the fire, if I may.'], spores: ['Spores. How fortunate that I seldom breathe.'], potion: ['A tonic. To my health, such as it is.'],
    unknown: ['I confess I am not acquainted with its kind.'], learned: ['I believe I have the measure of them now.'],
    equip: { club: ['The cudgel. Crude, but persuasive.'], spear: ['The spear. One does like to keep a distance.'], sword: ['The blade. A classic.'], any: ['The proper instrument, I think.'] }, tryOther: ['Ineffective. Permit me another approach.'],
    packFull: ['My luggage is quite full. A pity.'], noRoom: ['No room, I fear. One must leave it.'], tipped: ['The botany must go. Coin takes precedence.'], webCut: ['Do excuse me. Coming through.'],
    think: ['Permit me a moment of reflection.'], muse: ['That reminds me of my own funeral. Lovely day.'], formLow: ['I am not at my best. Rigor, you understand.'], formHigh: ['I feel positively lively today.'],
    idle: ['Such restful gloom.', 'I had a house like this once. Smaller.', 'One does miss having a pulse.', 'Dreadfully quiet. I approve.'], fall: ['Not again... how tiresome...'],
  },
  orc: {
    start: ['Me go down.', 'Dark hole. Good.', 'Orc go. Things die.'], startAgain: ['Hole again.', 'Me know hole.'], arrive: ['Shiny rocks.', 'Glow. Pretty. No tell.'],
    see: { slime: ['Jelly. Me cut.'], slimelet: ['Two now! Bah!'], bat: ['Flappers. Bah.'], spider: ['Leg-thing! Smash!'], beetle: ['Shell bug. Crack it.'], sporeling: ['Walking food.'], boss: ['Big jelly. Good fight.'],
      bossBeetle: ['Big shell. Big crack.'], bossBat: ['Big flapper. Come down!'], bossSpider: ['Mother leg-thing. Smash big.'], bossSpore: ['Big mushroom. Chop.'], any: ['Thing there. Hit thing.'] },
    seeAgain: { any: ['More. Good.', 'Again hit.'] }, kill: { any: ['Dead.', 'Smashed.', 'Next.', 'Ha.'] },
    weakHit: ['It feel that.'], crit: ['HA!', 'Good hit.'], hurt: ['Ow. Angry now.', 'Hurt. Hit back.'], lowHealth: ['Me bleed much.', 'Orc tired.'], cleanFight: ['No scratch.', 'Too easy.'],
    web: ['Sticky! Bah!'], dodge: ['Miss. Ha.'], slammed: ['Oof. Heavy.'], bossSplit: ['It make small ones!'], bossHalf: ['It weak now!'],
    hole: ['Hole. Jump.'], drop: ['Long fall. Knees hurt.'], stairs: ['Steps. Who make?'], drink: ['Water good.'], springSkip: ['Water. No need.'],
    secretNotice: ['Wall broke. Look.'], secretNudge: ['You say. Me hit wall.'], secretOpen: ['Hidden room. Ha!'], secretLoot: ['Mine now.'], cocoon: ['Small wing free. Go.'],
    treasure: ['Gold! Much gold!', 'Shiny. Mine.'], levelUp: ['Orc stronger!'], tooHard: ['Too big. Even for orc.', 'Bad fight. Me say it.'], retreat: ['Go back. Fine.'], noReach: ['No can go back.'],
    deeper: ['More down.', 'Deep. Good.'], gather: ['Take plant.', 'In bag.'], rest: ['Sit. Fire.'], spores: ['Cough! Bad dust!'], potion: ['Drink. Better.'],
    unknown: ['What hurt it? Hit and see.'], learned: ['Me know these now.'], equip: { club: ['Club. Good.'], spear: ['Pointy stick.'], sword: ['Blade.'], any: ['This one.'] }, tryOther: ['No work. Other one.'],
    packFull: ['Bag full. Bah.'], noRoom: ['No room. Leave.'], tipped: ['Plants out. Gold in.'], webCut: ['Cut web.'], think: ['Me think. Hurts.'], muse: ['Rock look like goat.'],
    formLow: ['Bad sleep. Arm slow.'], formHigh: ['Good day. Smash day.'], idle: ['Quiet. No like.', 'Hungry.', 'Where fight?', 'Boots wet. Bah.'], fall: ['Orc... fall...'],
  },
  goblin: {
    start: ['{me} go down-down!', 'Dark! {me} like dark.'], startAgain: ['Hole again, yes-yes.'], arrive: ['Ooh! Glowy!', 'Shinies everywhere!'],
    see: { slime: ['Wobble-thing! Poke it!'], slimelet: ['Two wobbles! No fair!'], bat: ['Flap-flaps! Duck!'], spider: ['Legs! Too many legs!'], beetle: ['Hard bug. No bite it.'], sporeling: ['Walky mushroom! Hee!'], boss: ['Big wobble. Very big. Oh no.'],
      bossBeetle: ['Biggest bug! {me} small!'], bossBat: ['Big flap-flap! Hide!'], bossSpider: ['Mama legs! No-no-no!'], bossSpore: ['Big mushroom breathe. {me} no like.'], any: ['Thing! Stab thing!'] },
    seeAgain: { any: ['More things!', 'Again-again!'] }, kill: { any: ['Hee! Dead!', '{me} win!', 'Stabby-stab. Done.'] },
    weakHit: ['Ooh, it squeak!'], crit: ['Hee hee!'], hurt: ['Eek! Ow-ow!', 'No hit {me}!'], lowHealth: ['{me} leak. Bad-bad.', '{me} want go home.'], cleanFight: ['No touch {me}! Hee!'],
    web: ['Sticky! Get off-off!'], dodge: ['Miss! Too slow!'], slammed: ['Squish! Ow!'], bossSplit: ['It make babies!'], bossHalf: ['It tired! Stab more!'],
    hole: ['Hole! Jump-jump!'], drop: ['Wheee! Ow.'], stairs: ['Steps. Too big steps.'], drink: ['Slurp. Good water.'], springSkip: ['Water. {me} fine.'],
    secretNotice: ['Wall crack! Secret?'], secretNudge: ['You say poke wall? {me} poke.'], secretOpen: ['Secret hole! Hee!'], secretLoot: ['Finders keepers!'], cocoon: ['Fly, small wing. Go-go.'],
    treasure: ['SHINIES! All shinies!', 'Gold-gold-gold!'], levelUp: ['{me} bigger! Inside.'], tooHard: ['Too big-scary. {me} say no.', 'Bad idea. Very bad.'], retreat: ['Run-run! Yes!'], noReach: ['No way back-back.'],
    deeper: ['Down more. Down-down.'], gather: ['Grab-grab.', 'In sack!'], rest: ['Sit by warm.'], spores: ['Sneezy dust! Achoo!'], potion: ['Glug! Yuck. Good.'],
    unknown: ['What it scared of? {me} not know.'], learned: ['{me} know trick now!'], equip: { club: ['Bonk stick!'], spear: ['Poke stick!'], sword: ['Slicey!'], any: ['This one!'] }, tryOther: ['No work! Other stick!'],
    packFull: ['Sack full! No fair!'], noRoom: ['No room. Sad {me}.'], tipped: ['Plants out, shinies in!'], webCut: ['Snip-snip.'], think: ['{me} think... think... ow.'], muse: ['Ooh. Pretty rock.'],
    formLow: ['{me} sleepy today.'], formHigh: ['{me} quick-quick today!'], idle: ['Too quiet. {me} hum.', '{me} hungry.', 'Any shinies here?', 'Feet cold. {me} no like.'], fall: ['{me}... squished...'],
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

const ALWAYS_SAID = { tooHard: 1, retreat: 1, see: 1, treasure: 1 };      // even the quiet ones say these

export class Narrator {
  // kin: what the speaker is, if not human (it changes how they talk). name: their name, which a goblin uses for itself.
  constructor(seed, voice, kin = null, name = 'Me') { this.rand = rng(seed * 7919 + 13); this.voice = VOICES[voice] ? voice : 'optimistic'; this.kin = kin; this.name = name; this.quietUntil = 0; this.last = {}; this.used = {}; this.seen = {}; }
  // Returns a line for this moment, or null if staying quiet is better.
  line(kind, t, about) {
    const rule = RULES[kind] || {}, talk = VOICES[this.voice].talk;
    if (!rule.urgent && t < this.quietUntil) return null;
    if (t < (this.last[kind] ?? -999) + (rule.wait ?? 0) / Math.max(0.6, talk)) return null;
    const chance = Math.min(1, (rule.chance ?? 1) * (rule.urgent && talk >= 0.5 ? 1 : talk) + (ALWAYS_SAID[kind] ? 1 : 0));
    if (this.rand() > chance) return null;
    const fromPool = (set) => { let p = set && set[kind]; if (p && !Array.isArray(p)) p = p[about] || p.any; return p && p.length ? p : null; };
    const own = fromPool(VOICE_LINES[this.voice]), plain = fromPool(BARKS), kin = fromPool(KIN_LINES[this.kin]);
    const native = !!kin && this.rand() < 0.9;                                // an orc or goblin mostly uses its own people's lines
    const pool = native ? kin : own && (!plain || this.rand() < 0.8) ? own : plain;          // otherwise mostly their own way of putting it
    if (!pool) return null;
    // work through every line of a pool before any is heard twice
    const tag = kind + ':' + (about || '');
    let left = pool.filter((s) => !(this.used[tag] || []).includes(s));
    if (!left.length) { this.used[tag] = []; left = pool; }
    const picked = left[Math.floor(this.rand() * left.length)];
    (this.used[tag] ||= []).push(picked);
    const text = native ? picked.replaceAll('{me}', this.name) : tongue(this.kin, picked, this.name);
    this.last[kind] = t; this.quietUntil = t + (PAUSE + text.length * 0.03) / Math.min(1.6, Math.max(0.6, talk));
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
    const said = (list) => tongue(this.kin, list[Math.floor(this.rand() * list.length)], this.name).replaceAll('{me}', this.name);
    if (!hints) return this.rand() < 0.4 ? opener + ' ' + said((KIN_LINES[this.kin] || {}).unknown || BARKS.unknown) : opener;
    return opener + ' ' + said(carries ? hints.fits : hints.lacks);
  }
}
