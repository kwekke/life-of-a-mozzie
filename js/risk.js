// Riskier bites score more. Everything that raises what a drop of blood is worth is here; the numbers are in TUNE.
// A drop pays: spot x (1 + suspicion + long sip + combo). The bonuses add up rather than multiply, so no single trick runs away with the score.
const SPOTS = { // worth: score multiplier, itch: how fast its owner notices
  foot: { worth: .5, itch: .6 }, ankle: { worth: .5, itch: .65 }, calf: { worth: .75, itch: .75 }, thigh: { worth: 1, itch: .9 },
  forearm: { worth: 1, itch: .95 }, 'upper arm': { worth: 1, itch: 1 }, neck: { worth: 1.5, itch: 1.35 }, cheek: { worth: 2, itch: 1.5 },
  ear: { worth: 2.5, itch: 1.9 }, nose: { worth: 3, itch: 2.2 }
};
const spotOf = name => SPOTS[name.replace(/^(left|right) /, '')] || { worth: 1, itch: 1 };

const Risk = {
  reset(G) { G.combo = G.comboLeft = G.bestCombo = 0; this.last = null; },

  // The combo clock stops while you drink
  update(dt, G) { if (!G.mosquito.latch && G.combo && (G.comboLeft -= dt) <= 0) { G.combo = G.comboLeft = 0; this.last = null; } },

  // What a drop from the current bite is worth
  mult(G, p) {
    const L = G.mosquito.latch, T = TUNE;
    return spotOf(L.zone.name).worth * (1 + p.sus / 50 + Math.min(T.sipMax, T.sipGrow * L.time) + Math.min(T.comboMax, T.comboStep * Math.max(0, G.combo - 1)));
  },

  // Called with every drop. A bite joins the combo once it is a proper sip from a different spot than the last one
  sip(G, points) {
    const L = G.mosquito.latch; L.earned = (L.earned || 0) + points;
    if (L.counted || L.taken < TUNE.comboSip || L.zone === this.last) return;
    L.counted = true; this.last = L.zone; G.combo++; G.comboLeft = TUNE.comboTime; G.bestCombo = Math.max(G.bestCombo, G.combo);
    if (G.combo > 1) G.sound.note(440 * 2 ** (Math.min(G.combo, 12) / 6), .16);
  }
};
