/**
 * Angleška knjižnica odzivov. Vsak vnos: [ostrina, besedilo, pogoji?]. Slovenska je samostojna, v library-sl.ts.
 * Ostrina: 1 diskretno, 2 sarkastično, 3 najostreje. Pogoji morajo vsi veljati (glej context.ts); bolj natančen vnos ima prednost.
 * Identiteta posnetka je skupina in zaporedna številka, zato nove vnose dodajajte na konec.
 */
export type Tone = 1 | 2 | 3;
export type Entry = readonly [Tone, string, (readonly string[])?];
export const LIBRARY = {
  rain: [
    [1, 'The clouds have made their position quite clear.', ['today']],
    [1, 'On the bright side, the plants have arranged their own catering.'],
    [2, 'Your hair has my sympathy.'],
    [2, 'You could ignore me and get wet. It would not be the first time.'],
    [2, 'An umbrella is a marvellous invention. It works best when taken along.'],
    [2, 'The sky has scheduled a delivery. Nobody ordered it, nobody can refuse it.'],
    [3, 'I mention it now, so that you can act surprised later.'],
    [3, 'Do wear the good shoes. The puddles have been waiting.'],
    [2, 'It appears the weekend was too good an idea to be left alone.', ['weekend']],
    [1, 'A fine evening for a book and a roof.', ['evening']],
  ],
  fine: [
    [1, 'Even the atmosphere is cooperating, for once.'],
    [1, 'It would be a pity to spend it admiring a weather application.'],
    [2, 'No excuses from the sky. You will have to invent your own.'],
    [2, 'Take the umbrella anyway, if you enjoy carrying things.'],
    [2, 'Even I am running out of things to complain about. It is unsettling.'],
    [3, 'The weather has done its part. The rest, regrettably, depends on you.'],
    [3, 'I give it a day before somebody complains that it is too dry.'],
    [2, 'A free weekend and decent weather. Somebody must have made a mistake.', ['weekend']],
  ],
  wind: [
    [1, 'Light objects may develop an interest in travel.'],
    [2, 'Your garden chairs may be about to see more of the world than you do.'],
    [2, 'An excellent day to find out what you forgot to tie down.'],
    [2, 'An umbrella would be a brave choice. Not a clever one.'],
    [3, 'Any hairstyle attempted today should be regarded as temporary.'],
    [3, 'Should you find a stranger\'s laundry in the garden, do be gracious.'],
  ],
  bora: [
    [1, 'The bora is in good form. Few others will be.'],
    [2, 'The bora is coming to inspect how well you store your belongings.'],
    [2, 'Istria is being aired. Thoroughly.'],
    [3, 'If your bin leaves, let it go. It has made its choice.'],
    [3, 'Local advice is to lean into it and pretend that nothing is happening.'],
  ],
  cold: [
    [1, 'Several layers are advisable. A revolutionary concept, I know.'],
    [2, 'Fresh, as people say when they mean unpleasant.'],
    [2, 'A coat. It is that thing you always regret leaving behind.'],
    [2, 'Your nose will be the first to file a complaint.'],
    [3, 'You may call it bracing. Your fingers will use another word.'],
    [2, 'The bed is making a very strong argument this morning.', ['morning']],
  ],
  heat: [
    [1, 'I suggest lowering your physical ambitions accordingly.'],
    [2, 'You wanted summer. Kindly stop complaining about it.'],
    [2, 'By noon the car will be ready to bake bread.'],
    [3, 'The sun is growing overconfident. It must have seen your sunscreen.'],
    [3, 'Black clothing would be a bold decision. I shall watch with interest.'],
  ],
  fog: [
    [1, 'Somewhere behind it there is a landscape. Allegedly.'],
    [2, 'The view will be excellent, provided you admire fog.'],
    [2, 'The landscape has asked for some privacy.'],
    [3, 'Think of it as a cloud that could not be bothered to get up.'],
  ],
  snow: [
    [1, 'Pretty to look at. Less so with a shovel in your hand.'],
    [2, 'Naturally, everyone will be astonished that winter contains snow.'],
    [2, 'Somewhere, a set of winter tyres is still in a garage. I trust it is not yours.'],
    [3, 'Traffic will now be conducted by people who learned to drive in July.'],
  ],
  uncertain: [
    [1, 'I could sound more confident, but we both prefer accuracy.'],
    [1, 'I suggest flexible plans and modest expectations.'],
    [2, 'The forecast is showing a remarkable talent for indecision.'],
    [2, 'The atmosphere has not finished its plans. It has that in common with you.'],
    [3, 'Toss a coin, by all means. It would at least sound sure of itself.'],
  ],
  grey: [
    [1, 'The sun has declined to comment.'],
    [2, 'A sky with all the charm of a waiting room.'],
    [2, 'Today the palette is grey. That is the whole palette.', ['today']],
    [3, 'Neither good nor bad. The weather equivalent of a shrug.'],
  ],
  calm: [
    [1, 'Not even the leaves can be bothered.'],
    [2, 'The air is doing nothing whatsoever. I find that relatable.'],
    [3, 'If something falls over, you cannot blame the wind.'],
  ],
  worse: [
    [1, 'I would do the chores early.'],
    [2, 'It had to happen. Things were going suspiciously well.'],
    [2, 'Enjoy the present. It is the best part of the forecast.'],
    [3, 'You now have a deadline. We both know how you feel about those.'],
  ],
  better: [
    [1, 'Even the weather gets tired of itself eventually.'],
    [2, 'It will improve entirely on its own, without a single meeting.'],
    [3, 'Patience. I know, it is not your strongest quality.'],
  ],
  steady: [
    [1, 'The drama is postponed until further notice.'],
    [2, 'Nothing will change. Much like your unread messages.'],
    [3, 'Thrilling, I know. Do contain yourself.'],
  ],
  noalerts: [
    [1, 'I looked for something dramatic. The sky was not cooperative.'],
    [2, 'Any trouble today will be entirely your own work.'],
    [3, 'You are free to panic about something else.'],
  ],
  compare: [
    [1, 'I have done the sums. You may now ignore them.'],
    [2, 'Choose wisely. Or choose first and blame me later.'],
    [3, 'I would explain the difference again, but I suspect you had decided already.'],
  ],
  water: [
    [1, 'The plants have asked me to mention it. Politely, for now.'],
    [2, 'The tomatoes remember everything.', ['warm']],
    [3, 'Yes, that means getting up.'],
  ],
  nowater: [
    [1, 'Nature is doing your chores. Do say thank you.'],
    [2, 'Congratulations. Laziness is, for once, the correct strategy.'],
    [3, 'You may put the hose down and look busy elsewhere.'],
  ],
  unclear: [
    [1, 'I understand the sky. People remain a challenge.'],
    [2, 'Impressive. Even the fog is clearer than that.'],
    [3, 'I could guess, but that is what uncles are for.'],
  ],
  trivia: [
    [1, 'Now you know. Do use this power responsibly.'],
    [2, 'That should carry you through at least one dull conversation.'],
    [3, 'You are welcome. I had nothing better to compute.'],
  ],
  good: [
    [1, 'I see no objections, which is frankly refreshing.'],
    [2, 'Do try to look surprised. I am occasionally useful.'],
    [2, 'Please enjoy it before somebody ruins it with a cloud.'],
    [3, 'I shall pretend you would have planned it this well without me.'],
    [2, 'Remarkable. A sensible plan. I shall note the date.'],
    [1, 'A piece of your weekend that requires no apology.', ['weekend']],
  ],
  bad: [
    [1, 'The sofa, on the other hand, is reporting ideal conditions.'],
    [2, 'I admire the optimism. I do not share it.'],
    [2, 'You may of course proceed. I shall keep a record, for the anniversary.'],
    [3, 'Do it anyway, and we shall call it character building.'],
    [3, 'There are worse ideas. Give me a moment to find one.'],
  ],
  /* Dejavnosti: natančnejše od splošnih skupin good in bad. */
  picnic: [
    [1, 'The ants have been informed.', ['good']],
    [2, 'Pack for four. Three people and one wasp.', ['good', 'warm']],
    [2, 'A sandwich tastes much the same indoors, only drier.', ['bad', 'rainy']],
    [3, 'A picnic in this is simply lunch with regrets.', ['bad']],
  ],
  peka: [
    [1, 'The pizza has no objections. Neither do I.', ['good']],
    [2, 'If it burns, that will not be a meteorological matter.', ['good']],
    [2, 'The oven would like to remain a dry object.', ['bad', 'rainy']],
    [3, 'There are people who deliver pizza. In weather like this they deserve a tip.', ['bad']],
  ],
  bbq: [
    [1, 'Kindly keep the smoke pointed at someone you dislike.', ['good']],
    [2, 'The weather will not be to blame for the steak. Consider that a warning.', ['good']],
    [2, 'Technically possible, if you intended to make soup.', ['bad', 'rainy']],
    [3, 'The wind would like to take part in the cooking. It has no training.', ['bad', 'windy']],
    [2, 'The kitchen has a roof. I merely mention it.', ['bad']],
  ],
  gardening: [
    [1, 'The weeds had been hoping for rain. How disappointing for them.', ['good']],
    [3, 'The weeds, I regret to say, never check the forecast.', ['good']],
    [2, 'The garden will manage without you. It has done so before.', ['bad']],
  ],
  mowing: [
    [1, 'The neighbours will know precisely when you started.', ['good']],
    [2, 'The grass is ready. I make no assumptions about you.', ['good']],
    [2, 'You have a scientific reason not to mow. Frame it.', ['bad']],
    [3, 'Mow it wet, if you prefer to do it twice.', ['bad', 'rainy']],
  ],
  cycling: [
    [1, 'Even the headwind appears to have taken the day off.', ['good']],
    [2, 'The hills, I am afraid, remain exactly where they were.', ['good']],
    [2, 'The wind will be against you in both directions. It always is.', ['bad', 'windy']],
    [3, 'Do go. Someone has to clean the road with their back.', ['bad', 'rainy']],
  ],
  running: [
    [1, 'Conditions are ideal. Motivation is not included.', ['good']],
    [2, 'I have removed the weather from your list of excuses.', ['good']],
    [3, 'You will at least run faster. Everyone does, towards shelter.', ['bad', 'rainy']],
    [2, 'A rest day. Your knees wrote to thank me.', ['bad']],
  ],
  tennis: [
    [1, 'Should you lose, the wind will not testify in your favour.', ['good']],
    [2, 'The ball may have opinions of its own.', ['bad', 'windy']],
    [2, 'The court is better suited to rowing.', ['bad', 'rainy']],
    [3, 'Postpone it. Your backhand can use the time.', ['bad']],
  ],
  walking: [
    [1, 'One foot, then the other. The weather will handle the rest.', ['good']],
    [2, 'If you own a dog, it has already read this forecast.', ['good']],
    [3, 'The hallway is dry, level and sadly underrated.', ['bad']],
  ],
  hiking: [
    [1, 'The mountain will not move. You may take your time.', ['good']],
    [2, 'Do take water. Admiration of the view does not hydrate.', ['good']],
    [2, 'The summit will still be there next week. I should like the same for you.', ['bad']],
    [3, 'Mountain rescuers have hobbies too. Let them enjoy the day.', ['bad']],
  ],
  sea: [
    [1, 'The sea is ready. The parking spaces are another matter.', ['good']],
    [2, 'Half of the country had the same idea. You are merely better informed.', ['good', 'weekend']],
    [2, 'The sea is lovely from behind a window.', ['bad']],
    [3, 'Sunscreen will not be required. Optimism will.', ['bad', 'chilly']],
  ],
  photo: [
    [1, 'The light will do most of the work. You may take the credit.', ['good']],
    [2, 'Lens cap off, this time.', ['good']],
    [3, 'Call it moody, and nobody will ask any questions.', ['bad']],
  ],
  fishing: [
    [1, 'The weather is on your side. The fish have not confirmed.', ['good']],
    [2, 'Ideal conditions for sitting still and calling it a sport.', ['good']],
    [3, 'The fish are already wet. You need not join them.', ['bad']],
  ],
  event: [
    [1, 'The guests will have nothing to complain about but the music.', ['good']],
    [2, 'A tent is cheaper than an apology.', ['bad', 'rainy']],
    [3, 'Do hold it outdoors. People remember disasters longer.', ['bad']],
  ],
  /* Pogovor z uporabnikom. */
  defy: [
    [1, 'As you wish. I have been wrong before. I simply cannot recall when.'],
    [2, 'An ambitious decision, wholly untouched by evidence.', ['bad']],
    [2, 'I give advice. You collect experiences. We each have a role.', ['bad']],
    [3, 'Splendid. I shall prepare a towel and a short speech.', ['bad', 'rainy']],
    [3, 'You and the forecast have agreed to differ. The forecast is rarely the one who gets wet.', ['bad', 'rainy']],
    [2, 'For once your stubbornness and the forecast agree. Do savour it.', ['good']],
  ],
  dontcare: [
    [1, 'Understood. The weather feels the same way about you.'],
    [2, 'Noted. The consequences, as usual, remain in your care.'],
    [3, 'Admirable. Indifference is waterproof, I am told.', ['rainy']],
    [3, 'And yet you asked. I find that touching.'],
  ],
  goout: [
    [1, 'You have my blessing, for whatever it is worth to a door.', ['good']],
    [2, 'Certainly. Outdoors is the large room without a ceiling.', ['good']],
    [2, 'You are free to. Freedom and wisdom are separate departments.', ['bad']],
    [3, 'Of course. I would never come between you and a poor decision.', ['bad']],
  ],
  isgood: [
    [1, 'That rather depends on how low you set the bar.', ['bad']],
    [2, 'Good is a flexible word. The sky is stretching it.', ['bad']],
    [2, 'Yes. I checked twice, as I did not believe it either.', ['good']],
    [3, 'Good enough to make you feel guilty about staying in.', ['good']],
  ],
  repeat: [
    [1, 'The answer has not changed in the meantime.'],
    [2, 'You asked that a moment ago. The sky has been consulted again, and is mildly offended.'],
    [3, 'Asking twice does not count as a second opinion.'],
  ],
  thanks: [
    [1, 'A pleasure. The sunshine was my idea, the rain was not.'],
    [2, 'Gratitude. How unexpected. I shall need a moment.'],
    [3, 'You may express it by following my advice, for once.'],
  ],
  praise: [
    [1, 'I had suspected as much, but it is pleasant to have it confirmed.'],
    [3, 'Your judgement is improving. I take full credit.'],
  ],
  insult: [
    [1, 'Your feedback has been filed under weather, unpleasant.'],
    [2, 'I have been called worse, by people standing in the rain I predicted.'],
    [3, 'And yet, of the two of us, only one checked the forecast.'],
  ],
  /* Pozdravi za dnevno poročilo. */
  morning: [
    [1, 'I trust the coffee has already been consulted.'],
    [2, 'You are awake. The forecast did not see that coming.'],
    [2, 'I have been up all night. Nobody asked, but there it is.'],
    [3, 'The day has started without you. It hardly noticed.'],
  ],
  day: [
    [1, 'Let us see what the sky has been up to.'],
    [2, 'How nice of you to check before going out. For a change.'],
    [3, 'There is a window nearby, but very well, ask me.'],
  ],
  evening: [
    [1, 'Let us see what tomorrow intends to do to your plans.'],
    [2, 'Another day survived. I am as surprised as you are.'],
    [3, 'Time to plan tomorrow, so that the weather has something to spoil.'],
  ],
  night: [
    [1, 'The weather is resting. You might try it.'],
    [2, 'It is dark outside. That will be all, unless you insist.'],
    [3, 'Nothing good was ever planned at this hour.'],
  ],
  /* Zaključki poročila. */
  closeGood: [
    [1, 'I would use the opportunity while it lasts.'],
    [2, 'In short, no complaints. I shall try again tomorrow.'],
    [3, 'That is the forecast. What you do with it is between you and your conscience.'],
  ],
  closeBad: [
    [1, 'In other words, the atmosphere has declined your invitation.'],
    [2, 'I recommend tea, a roof and lowered expectations.'],
    [3, 'Do not thank me. I merely deliver the disappointment.'],
  ],
  /* Resne razmere: samo zelo zadržano in vedno šele za opozorilom in nasvetom. */
  severeWind: [
    [2, 'I would not attempt to negotiate with it.'],
    [2, 'This is one argument the wind will win.'],
  ],
  severeStorm: [
    [2, 'Admire it from indoors, if you must.'],
    [2, 'The errands will forgive you.'],
  ],
  severeTemp: [
    [2, 'Heroics may be postponed.'],
    [2, 'For once, doing less is the professional choice.'],
  ],
  severeSnow: [
    [2, 'Arriving late remains better than not arriving.'],
    [2, 'The journey can wait. The snow certainly will.'],
  ],
} as const satisfies Record<string, readonly Entry[]>;
export type Category = keyof typeof LIBRARY;

/** Praktično priporočilo za konec odgovora: [angleško, slovensko]. */
export const TIPS = {
  rain: ['I recommend an umbrella, and finishing outdoor errands beforehand.', 'Priporočam dežnik in da zunanje opravke končate prej.'],
  wind: ['I recommend securing anything light outdoors.', 'Priporočam, da zunaj pospravite vse lahke predmete.'],
  cold: ['I recommend dressing warmly.', 'Priporočam topla oblačila.'],
  heat: ['I recommend shade, water and an early start.', 'Priporočam senco, vodo in zgodnji začetek dneva.'],
  fog: ['On the road, allow for poor visibility.', 'Na cesti računajte na slabo vidljivost.'],
  snow: ['Allow extra time for travel.', 'Za pot si vzemite več časa.'],
  fine: ['I recommend making use of it.', 'Priporočam, da to izkoristite.'],
  uncertain: ['I recommend checking again closer to the time.', 'Priporočam, da bližje dnevu preverite znova.'],
  indoor: ['I recommend an indoor alternative.', 'Priporočam rezervni načrt pod streho.'],
} as const;
export type Tip = keyof typeof TIPS;
