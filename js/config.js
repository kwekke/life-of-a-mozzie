// Everything you would tweak to rebalance the game or add a level lives here.
const LEVELS = [
  {
    id: 'living-room',
    name: 'Living room',
    build: scene => buildLivingRoom(scene), // returns {boxes, walk, fans, update}
    spawn: { x: -0.3, y: 2.0, z: 1.9, yaw: 0.35 },
    people: [
      { name: 'Uncle', look: 'uncle', scale: 1, seat: { x: -2.3, z: -0.35, y: 0.42, yaw: Math.PI / 2 }, stand: { x: -1.5, z: -0.35 }, racket: true },
      { name: 'Auntie', look: 'auntie', scale: 0.94, seat: { x: 1.35, z: 1.2, y: 0.44, yaw: 0 }, stand: { x: 1.35, z: 0.7 }, racket: true },
      { name: 'Ah Boy', look: 'boy', scale: 0.8, seat: { x: 0.5, z: -1.85, y: 0.36, yaw: 0.5 }, stand: { x: 0.5, z: -1.3 }, racket: false }
    ],
    // Things that turn up during a run. Each has reset() and update(dt, mosquito, game).
    hazards: scene => [new MosquitoCoil(scene, { name: 'Mosquito coil', by: 'Auntie', from: 20000, spot: { x: -0.6, z: -1.65 }, stand: { x: -0.6, z: -1.2 } })]
  }
];

const TUNE = {
  // flying
  maxSpeed: 1.55, accel: 7, drag: 4.2, glideSink: 0.32, radius: 0.03,
  // wind from the fans in metres per second, at its strongest. You fly at about 1.6, so more than that cannot be beaten head on
  standWind: 1.9, ceilingWind: 1.25,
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
  windup: 0.72, windupHard: 0.46, lock: 0.12, strike: 0.1, killRadius: 0.115, racketRadius: 0.15,
  // litres of patience: total blood at which the household is at its worst
  fullAnger: 45, racketFrom: 0.3
};

const LINES = {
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
