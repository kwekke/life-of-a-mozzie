// Hunts: every so often one person gets up and comes after the mosquito for a while, whether or not it has annoyed them.
// person.hunt is {weapon, left} while it lasts. The swatting itself is in js/people.js; the repellent spray is here.
class Hunts {
  // o: {from: score, first: seconds before the first one, every: [min, max] seconds of peace between them, lasts: seconds}
  constructor(scene, o) {
    Object.assign(this, o); this.mist = []; this.next = 0;
    this.tries = Object.entries(WEAPONS).map(([k, w]) => ({ label: w.label, run: G => this.start(G, k) })); // buttons in debug mode
    const map = TEX.smoke();
    for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#dff3ee', transparent: true, opacity: 0, depthWrite: false })); s.visible = false; s.userData = { v: V(), age: 99 }; scene.add(s); this.mist.push(s); }
    this.air = V(); this.reset();
  }

  reset() { this.who = null; this.wait = this.first; this.jet = null; this.cool = 0; this.mist.forEach(s => { s.visible = false; s.userData.age = 99; }); }

  start(G, weapon) {
    if (this.who) return;
    const kinds = p => (p.def.hunts || []).filter(w => weapon ? w === weapon : G.points >= WEAPONS[w].from);
    // Someone already up and cross goes first, so there is one hunter at a time where possible
    const free = G.people.filter(p => (p.mode === 'sit' || p.mode === 'hunt') && !p.golden && !p.errand && !p.attack && kinds(p).length), up = free.filter(p => p.mode === 'hunt');
    if (!free.length) { this.wait = 2; return; }
    const p = this.who = pick(up.length ? up : free), w = pick(kinds(p)), W = WEAPONS[w]; this.cool = 1;
    p.hunt = { weapon: w, left: this.lasts }; p.weapon = w; if (p.mode === 'sit') p.mode = 'rise'; p.sus = Math.max(p.sus, 60);
    G.say(p, W.line, true); G.toast(`${p.name} ${W.starts}`, 3); G.sound.note(220, .25); setTimeout(() => G.sound.note(175, .4), 160);
  }

  update(dt, m, G) {
    const p = this.who;
    if (!p) { if (!m.dead && G.points >= this.from && (this.wait -= dt) < 0) this.start(G); }
    else if (!p.hunt) { this.who = null; this.wait = rnd(this.every[1], this.every[0]); if (!m.dead) { const w = this.weapon; G.huntsSurvived[w] = (G.huntsSurvived[w] || 0) + 1; } }
    else this.weapon = p.hunt.weapon;
    this.spray(dt, m, G); this.drift(dt, m, G);
  }

  // Lines up for a moment, which is the time to move, then sprays where you were, following slowly
  spray(dt, m, G) {
    this.cool -= dt; const p = G.people.find(q => q.weapon === 'spray' && q.mode === 'hunt'), W = WEAPONS.spray; if (!p || p.attack || m.dead) { if (this.jet) this.jet.p.aim = null; this.jet = null; return; }
    if (!this.jet) {
      const d = p.world(V(0, p.chestY, 0)).distanceTo(m.pos); if (this.cool > 0 || p.heardAgo > .4 || d > W.range || m.latch?.zone.person === p) return;
      this.jet = { p, t: 0, n: 0, aim: m.pos.clone() }; G.sound.burst('highpass', 900, 1400, 3, .25, W.windup, .1);
    }
    const J = this.jet, was = J.t; J.t += dt; p.aim = J.aim;
    const lag = 1 - Math.exp(-dt * (J.t < W.windup ? 9 : 1.4)); if (p.heardAgo < .5) J.aim.lerp(m.pos, lag);
    if (J.t < W.windup) return;
    if (was < W.windup) G.sound.burst('highpass', 3200, 2600, .7, .45, W.burst, .04);
    for (; J.n < (J.t - W.windup) / .06; J.n++) { // each puff loses speed as it goes, and settles about where it was aimed
      const s = this.mist[this.next++ % this.mist.length], u = s.userData; p.can.localToWorld(s.position.set(0, .2, .02));
      u.v.copy(J.aim).sub(s.position); const far = u.v.length(); u.v.normalize().multiplyScalar(clamp(far * 2.6, 1.2, 3.8)).add(V(rnd(.35, -.35), rnd(.35, -.35), rnd(.35, -.35))); u.age = 0; s.material.rotation = rnd(6.283);
    }
    if (J.t > W.windup + W.burst) { p.aim = null; this.jet = null; this.cool = W.rest; }
  }

  // The mist hangs about, spreads and rides the fans. Breathing it adds up in mosquito.spray; at 1 you drop
  drift(dt, m, G) {
    let thick = 0;
    for (const s of this.mist) {
      const u = s.userData, life = 4.5; u.age += dt; s.visible = u.age < life; if (!s.visible) continue;
      u.v.multiplyScalar(Math.exp(-dt * 2.2)); u.v.y -= dt * .05; s.position.addScaledVector(u.v, dt).addScaledVector(windAt(G.room.winds, s.position, this.air), dt * .5).clamp(G.room.bounds.min, G.room.bounds.max);
      const r = .07 + .3 * Math.min(1, u.age / 1.6), fade = Math.min(1, u.age * 12) * (1 - u.age / life), d = s.position.distanceTo(m.pos);
      s.scale.setScalar(r * 2.4); s.material.opacity = .5 * fade * clamp((d - r * .4) / .3, 0, 1); thick += fade * Math.exp(-((d / r) ** 2));
    }
    if (m.dead) return;
    thick = Math.min(1, thick * .4); m.spray = clamp(m.spray + dt * (thick > .04 ? thick * WEAPONS.spray.strength : -.2), 0, 1);
    if (m.spray >= 1) { m.spray = .5; G.kill(this.last || G.people[0], { how: 'spray' }); }
    if (this.jet) this.last = this.jet.p;
  }
}
