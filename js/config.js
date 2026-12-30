// Everything you would tweak to rebalance the game or add a level lives here.
// Your GoatCounter site code, the part before .goatcounter.com. Leave it empty to count nobody (js/counter.js)
const COUNTER_CODE = 'papers';

const LEVELS = [
  {
    id: 'living-room',
    name: 'Living room',
    build: scene => buildLivingRoom(scene), // returns {boxes, walk, fans, update}
    spawn: { x: -0.3, y: 2.0, z: 1.9, yaw: 0.35 },
    people: [
      { name: 'Uncle', look: 'uncle', scale: 1, seat: { x: -2.3, z: -0.35, y: 0.42, yaw: Math.PI / 2 }, stand: { x: -1.5, z: -0.35 }, racket: true, golden: ['doze'], hunts: ['hand', 'newspaper', 'slipper', 'towel', 'racket'] },
      { name: 'Auntie', look: 'auntie', scale: 0.94, seat: { x: 1.35, z: 1.2, y: 0.44, yaw: 0 }, stand: { x: 1.35, z: 0.7 }, racket: true, golden: ['doze', 'phone'], hunts: ['hand', 'slipper', 'duster', 'racket', 'spray'] },
      // `or`: someone else who may be in this seat instead. Each run picks between them at even odds
      { name: 'Ah Boy', look: 'boy', or: { name: 'Ah Girl', look: 'girl' }, scale: 0.8, seat: { x: 0.5, z: -1.85, y: 0.36, yaw: 0.5 }, stand: { x: 0.5, z: -1.3 }, racket: false, golden: ['phone'], hunts: ['hand', 'newspaper', 'slipper'] }
    ],
    // Things that turn up during a run. Each has reset() and update(dt, mosquito, game).
    hazards: scene => [
      new MosquitoCoil(scene, { name: 'Mosquito coil', by: 'Auntie', from: 5000, spot: { x: -0.6, z: -1.65 }, stand: { x: -0.6, z: -1.2 } }),
      new GoldenMoments(scene, { name: 'Golden moments', from: 500, first: 12, every: [28, 45], lasts: 14 }),
      new Hunts(scene, { name: 'Hunts', from: 2500, first: 8, every: [40, 60], lasts: 20 })
    ]
  }
];

const TUNE = {
  // flying
  maxSpeed: 1.55, accel: 7, drag: 4.2, glideSink: 0.32, radius: 0.03,
  // wind from the fans in metres per second, at its strongest. You fly at about 1.6, so more than that cannot be beaten head on
  standWind: 1.9, ceilingWind: 1.25,
  // the standing fan turns from side to side: middle and reach in radians, and seconds for a full sweep. It covers all three seats
  fanMiddle: -0.93, fanReach: 0.7, fanSweep: 16,
  // wind while biting: how strong before you start to slip, how fast you slip, and how much steering into it takes off
  windGrip: 0.45, windSlip: 0.8, windBrace: 0.6,
  // biting
  biteRange: 0.1, suckRate: 1.0, zoneBlood: 4, zoneRefill: 50, pointsPerUl: 75,
  // riskier bites (js/risk.js): what each adds to the score multiplier
  sipGrow: 0.4, sipMax: 1.5, comboStep: 0.25, comboMax: 2, comboTime: 6, comboSip: 0.8,
  // a full belly, in microlitres, and how much slower and louder it makes you
  fullBelly: 45, bellySlow: 0.25, bellyLoud: 0.35,
  // suspicion, in points per second out of 100
  noise: 27, noiseRange: 0.55, sight: 9, suckBase: 5, suckGrow: 4.5, calmDown: 6,
  attackAt: 70, huntAt: 98, giveUpAt: 42,
  // swatting
  windup: 0.72, windupHard: 0.46, lock: 0.12, strike: 0.1, killRadius: 0.115,
  // litres of patience: total blood at which the household is at its worst
  fullAnger: 45, racketFrom: 0.3
};

// Golden moments: how much of the usual noise, sight and itch gets through, and what the blood is worth
const GOLDEN = {
  doze: { label: 'Dozing', starts: 'dozed off', state: 'dozing', hear: .3, see: 0, itch: .5, worth: 2 },
  phone: { label: 'On the phone', starts: 'is glued to the phone', state: 'on the phone', hear: .45, see: .2, itch: .6, worth: 2 }
};

// What people hunt with. from: score before it turns up in a hunt. reach is added to the arm, tip is where along it the hit lands.
// wind: how long the swing takes to line up, 1 being usual. edge: long things hit anywhere from here to the tip
const WEAPONS = {
  hand: { label: 'Bare hands', from: 0, line: 'hunt', starts: 'is coming for you', state: 'hunting' },
  newspaper: { label: 'Newspaper', from: 0, line: 'newspaper', starts: 'rolled up a newspaper', state: 'has a newspaper', reach: .24, radius: .135, tip: .27, how: 'paper' },
  // Swung up close, thrown when you are further off: throwWind seconds to line up, then speed in metres per second
  slipper: { label: 'Slipper', from: 0, line: 'slipper', starts: 'took off a slipper. It can fly too', state: 'has a slipper', reach: .13, radius: .125, tip: .15, how: 'slipper', range: 2.8, throwWind: .7, speed: 5, hit: .1, rest: 2.6 },
  duster: { label: 'Feather duster', from: 4000, line: 'duster', starts: 'has the feather duster', state: 'has the duster', reach: .34, radius: .12, tip: .4, edge: .1, wind: 1.15, how: 'duster' },
  towel: { label: 'Towel', from: 5000, line: 'towel', starts: 'is snapping a towel', state: 'has a towel', reach: .28, radius: .1, tip: .36, edge: .1, wind: .75, how: 'towel' },
  racket: { label: 'Mozzie bat', from: 6000, line: 'racket', starts: 'has the mozzie bat', state: 'has the bat', reach: .27, radius: .15, tip: .27, how: 'zap' },
  spray: { label: 'Repellent', from: 9000, line: 'spray', starts: 'has the repellent. Stay out of the mist', state: 'has repellent', range: 1.7, windup: .65, burst: 1.1, rest: 2.4, strength: 1.1 }
};

// What anyone says, unless VOICES below has their own words for it
const LINES = {
  doze: ['Zzz...', 'I just close my eyes a while...'],
  phone: ['Wah, this one damn funny.', 'Wait, wait, last one.'],
  woken: ['Huh? What? Who?', 'Eh! Something bite me!'],
  goldenOver: ['Eh, what time already?', 'Okay, enough.'],
  newspaper: ['Newspaper also can kill you.', "Yesterday's paper, today's weapon."],
  slipper: ['You see my slipper?', 'One slipper, one mosquito.'],
  duster: ['Last time I use this on the children.', 'Come here, I dust you.'],
  towel: ['Good morning to you ah.', 'Towel faster than hand.'],
  spray: ['Come, come. I spray you.', 'Everybody close your mouth ah.'],
  notice: ['Eh, got mosquito ah?', 'You hear that or not?', 'Something buzzing sia.', 'Aiyoh, who never close the window?'],
  bite: ['Why so itchy ah?', 'Alamak, itchy!', 'Eh? Something poke me.'],
  hunt: ['Stand up, stand up. I settle.', 'Tonight you die, mosquito.', 'Nobody move!'],
  miss: ['Wah lau, miss!', 'Where did it go?', 'So fast one!', 'Tsk. Nearly.'],
  racket: ['Where is my racket? Ah, here.'],
  calm: ['Never mind lah.', 'Gone already.', 'Okay, okay. Back to my show.'],
  coil: ['Enough! Where is my mosquito coil?', 'Aiyah, I take out the coil already.'],
  coilLit: ['There. See how you fly now.', 'Smoke you out, then you know.'],
  kill: ['Got it!']
};

// Each person's own way of saying it, by look
const VOICES = {
  uncle: {
    doze: ['Zzz... first prize... huat ah...', 'I never sleep. I rest my eyes only.'],
    woken: ['Huh? Toto open already ah?', 'Oi! Who disturb me?'],
    goldenOver: ['Wah, shiok. Good nap.', 'Eh, my kopi cold already.'],
    notice: ['Eh, got mosquito ah?', 'Last time kampung also not so noisy.', 'Wah lau, drink kopi also cannot in peace.'],
    bite: ['Wah lau eh, itchy sia!', 'Oi! My blood all kopi one, you know?'],
    hunt: ['Stand up, stand up. Uncle settle.', 'You mosquito, I chope you already.', 'Tonight you die, mosquito.'],
    miss: ['Wah lau, miss! Like my 4D.', 'So near! One number only!', 'Aiyah, last time I very fast one.'],
    calm: ['Never mind lah. Drink kopi.', 'Gone already. Heng ah.'],
    kill: ['Huat ah!', 'Settle. What number to buy?']
  },
  auntie: {
    doze: ['Zzz... two dollar only... cheap...', 'I just close my eyes a while...'],
    phone: ['Wah, this one got lobang!', 'I forward to the family group first.'],
    woken: ['Aiyoh! Give me a heart attack!', 'Who? Who? What happen?'],
    goldenOver: ['Alamak, my soup still on the fire!', 'Okay, enough. Eyes pain already.'],
    notice: ['Aiyoh, who never close the window?', 'Got mosquito! Who never pour away the water?', 'I say already, always never listen.'],
    bite: ['Aiyoh, so itchy! Where is my medicated oil?', 'Alamak! Later dengue then how?'],
    hunt: ['You don\'t run ah, you!', 'Wait ah. You wait.', 'My house you also dare to come?'],
    miss: ['Aiyoh! Run so fast for what?', 'Tsk! Wasted.', 'You come back here!'],
    racket: ['Buy one, free one. Now can use.'],
    calm: ['Never mind. I go and mop the floor.', 'Haiz. Every day like that.'],
    kill: ['There! Now who mop the floor? Me lah.', 'Nah! Serve you right.']
  },
  boy: {
    phone: ['Wait lah, last game before I book in!', 'Five more minutes. Promise.'],
    woken: ['Walao! Make me lose!', 'Ow! Who poke me?'],
    goldenOver: ['Sian. Tonight must book in.', 'Haiz, battery flat.'],
    notice: ['Eh, bunk got mosquito, home also got mosquito.', 'Eh, what sound sia?'],
    bite: ['Walao, worse than Tekong!', 'Wah, itchy sia!'],
    hunt: ['Own time, own target, carry on!', 'Mosquito, you fall in now!'],
    newspaper: ['Newspaper, load!'],
    slipper: ['Slipper out!'],
    miss: ['Bobo shooter, me.', 'Not counted, not counted!', 'Walao, lag sia!'],
    calm: ['Okay, stand down.', 'Never mind. Carry on my game.'],
    kill: ['Target down!', 'Ma! I kill the mosquito!']
  },
  girl: {
    phone: ['Wait ah, last video. Really.', 'Shh, this part damn exciting.'],
    woken: ['Eee! Something bite me!', 'Ma! Got insect!'],
    goldenOver: ['Alamak, tomorrow got test!', 'Later Ma scold me.'],
    notice: ['Ma! Got mosquito!', 'Eee, what is that sound?'],
    bite: ['Eee! So itchy!', 'My leg! All mosquito bites already!'],
    hunt: ['I not scared of you, okay!', 'I run 2.4 one, you think you can escape?'],
    newspaper: ['This one is for art class. Now is for you.'],
    slipper: ['Ma teach me this one.'],
    miss: ['Not fair! You can fly!', 'Eh, don\'t run!'],
    calm: ['Hmph. I ignore you.', 'Okay lah, friend friend.'],
    kill: ['Yay! I got it!', 'Ma! See! I got it!']
  }
};
