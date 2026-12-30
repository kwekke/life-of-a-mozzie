// Runs inside the game's page, before the game loads. Gives the tests a clock they can fast-forward and a mosquito that flies itself.
window.Player = {
  // Takes over from the browser's clock: from here the game only moves when run() says so, and "random" is the same every time
  takeOver(seed = 1) {
    window.__manual = true; this.now = 0; this.timers = []; this.id = 0;
    window.setTimeout = (fn, ms = 0) => { this.timers.push({ id: ++this.id, at: this.now + ms / 1000, fn }); return this.id; };
    window.clearTimeout = id => { this.timers = this.timers.filter(t => t.id !== id); };
    this.seed(seed);
  },
  seed(s) { Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },

  // A new run. safe: swats land but don't end it
  start({ safe = false, points = 0 } = {}) {
    const { G, keys } = mozzie; this.realKill ||= G.kill; this.swats = 0;
    G.kill = (p, A) => { this.swats++; if (!safe) this.realKill(p, A); };
    for (const k in keys) keys[k] = false;
    this.bot = null; mozzie.begin(); G.points = points;
  },

  // Plays for some seconds of game time, or until something happens. Any error in the game comes straight out of here.
  // hands: leaves the controls to the test
  run(seconds, { prey, until, hands = false } = {}) {
    const dt = 1 / 60, { G } = mozzie;
    for (let i = 0; i < seconds * 60; i++) {
      if (until?.()) return true;
      this.now += dt; for (const t of this.timers.filter(t => t.at <= this.now)) { this.timers.splice(this.timers.indexOf(t), 1); t.fn(); }
      if (!hands && mozzie.mode === 'play' && !G.mosquito.dead) this.fly(dt, prey);
      mozzie.step(dt); this.checkPlace();
      if (i % 6 === 0) mozzie.hud(dt * 6);
      if (i % 600 === 599) { mozzie.draw(); this.checkPicture(); }
    }
    mozzie.draw(); this.checkPicture(); return !!until?.();
  },

  // Flies to bare skin, drinks a while, darts off, comes back
  fly(dt, prey) {
    const { G, keys } = mozzie, m = G.mosquito, b = this.bot ||= { left: 0 };
    if ((b.left -= dt) < 0) {
      b.away = !b.away; b.left = b.away ? 1.5 : 7; const B = G.room.bounds;
      b.spot = new THREE.Vector3(...['x', 'y', 'z'].map(k => B.min[k] + (B.max[k] - B.min[k]) * (.2 + .6 * Math.random())));
      const p = prey || G.people[Math.floor(Math.random() * G.people.length)], bare = p.zones.filter(z => z.skin && z.blood > 1); b.zone = bare[Math.floor(Math.random() * bare.length)];
    }
    const to = b.away || !b.zone ? b.spot : b.zone.g.localToWorld(new THREE.Vector3(0, b.zone.len * .8, 0)), d = to.clone().sub(m.pos);
    if (!m.latch) { m.yaw = Math.atan2(-d.x, -d.z); m.pitch = Math.max(-1.45, Math.min(1.45, Math.atan2(d.y, Math.hypot(d.x, d.z)))); }
    keys.KeyW = !m.latch && d.length() > .03; keys.KeyE = !b.away; keys.ShiftLeft = b.away && b.left < .3;
  },

  checkPlace() {
    const { G, cam } = mozzie, B = G.room.bounds, slack = .06, out = (v, k) => !(v[k] >= B.min[k] - slack && v[k] <= B.max[k] + slack);
    for (const [what, v] of [['The camera', cam.position], ...G.people.map(p => [p.name, p.pos])]) for (const k of ['x', 'y', 'z']) if (out(v, k)) throw new Error(`${what} is outside the room: ${k} = ${v[k]}`);
  },

  // Call right after the game draws. Fails when there is no picture: one flat colour, or nothing but the purple behind the room
  checkPicture() {
    const w = 48, h = 27, c = this.small ||= Object.assign(document.createElement('canvas'), { width: w, height: h }), g = this.pen ||= c.getContext('2d', { willReadFrequently: true });
    g.clearRect(0, 0, w, h); g.drawImage(document.getElementById('view'), 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data;
    let lo = 255, hi = 0, purple = 0; for (let i = 0; i < d.length; i += 4) { const [r, gr, b] = [d[i], d[i + 1], d[i + 2]]; lo = Math.min(lo, r, gr, b); hi = Math.max(hi, r, gr, b); if (b > r * 1.15 && r > gr * 1.15) purple++; }
    if (hi - lo < 12) throw new Error('The screen is blank: one flat colour'); if (purple / (w * h) > .9) throw new Error('The screen is all purple');
  },

  // For the real clock: looks right after the game's own frames. A single empty frame is normal, since the game clears
  // the canvas when it changes size or lowers its resolution, but a picture must be back within a few
  async nextPicture() {
    for (let tries = 10; ; tries--) { await new Promise(requestAnimationFrame); try { return this.checkPicture(); } catch (e) { if (!tries) throw e; } }
  },

  person(name) { return mozzie.G.people.find(p => p.outfits.some(o => o.name === name)); },

  // Starts a golden moment or a hunt with this person, dressed as this family member
  begin(list, name, kind) {
    const { G, hazards } = mozzie, h = hazards.find(h => h.tries && (list === 'golden' ? h instanceof GoldenMoments : h instanceof Hunts)), p = this.person(name), o = p.outfits.find(o => o.name === name);
    p.wear(o); p.pose(0); const others = G.people.filter(q => q !== p).map(q => [q, q.def]);
    for (const [q, def] of others) q.def = { ...def, golden: [], hunts: [] };
    try { h.start(G, kind); } finally { for (const [q, def] of others) q.def = def; }
    if (!p[list === 'golden' ? 'golden' : 'hunt']) throw new Error(`${name}: ${kind} did not start`); return p;
  }
};
