// The mosquito coil: someone fetches it at a set score, puts it on the floor and lights it.
// Its smoke disorients the mosquito: mosquito.smoke (0 to 1) bends the view and pulls the controls about.
class MosquitoCoil {
  // o: {by: who lights it, from: score, spot: where it burns, stand: where they stand to put it down}
  constructor(scene, o) {
    Object.assign(this, o); const g = this.group = new THREE.Group(); scene.add(g); this.puffs = [];
    const tin = new THREE.Mesh(new THREE.CylinderGeometry(.085, .07, .012, 32), mat('#cfd3d4', { metalness: .8, roughness: .35 })); tin.position.y = .006;
    const pts = []; for (let i = 0; i <= 130; i++) { const a = i / 130 * Math.PI * 7, r = .012 + i / 130 * .06; pts.push(new THREE.Vector3(Math.cos(a) * r, .034, Math.sin(a) * r)); }
    const spiral = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, .0042, 8), mat('#2f7a45', { roughness: .95 }));
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.002, .002, .03, 6), tin.material); stem.position.set(.012, .02, 0);
    this.ember = new THREE.Mesh(new THREE.SphereGeometry(.0068, 12, 10), new THREE.MeshBasicMaterial({ color: '#ff5a1c' })); this.ember.position.copy(pts[130]);
    g.add(tin, spiral, stem, this.ember); g.traverse(x => { if (x !== this.ember) x.castShadow = true; });
    const map = TEX.smoke();
    for (let i = 0; i < 34; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#7f8c98', transparent: true, opacity: 0, depthWrite: false })); s.userData = { k: i / 34, a: rnd(6.283), r: rnd(1, .3), spin: rnd(.4, -.4) }; scene.add(s); this.puffs.push(s); }
    this.reset();
  }

  reset() { this.age = -1; this.who = null; this.warned = false; this.t = 0; this.group.visible = false; this.ember.visible = false; this.puffs.forEach(s => s.visible = false); }

  // Middle of the plume at a height. It leans further, and wanders more, the higher it gets
  plume(y) { const h = y / 2.6, t = this.t; return [this.spot.x + (.25 + Math.sin(t * .13) * .9) * h, this.spot.z + (.7 + Math.sin(t * .19 + 1) * .6) * h]; }

  // How thick the smoke is at a point, 0 to 1. The whole room gets hazy over the first half minute
  at(p) { if (this.age < 0) return 0; const [x, z] = this.plume(p.y), r = .55 + p.y * .22, d2 = ((p.x - x) ** 2 + (p.z - z) ** 2) / (r * r); return Math.min(1, .25 * clamp(this.age / 30, 0, 1) + clamp(this.age / 6, 0, 1) * Math.exp(-d2)); }

  update(dt, m, G) {
    this.t += dt;
    if (!this.who && G.points >= this.from && !m.dead) {
      this.who = G.people.find(p => p.name === this.by); this.group.visible = true;
      this.who.errand = { at: this.stand, spot: this.spot, lay: 0, done: () => this.light(G) }; this.carry();
    } else if (this.who && this.age < 0) this.carry();
    if (this.age >= 0) this.age += dt;
    const want = m.dead ? 0 : this.at(m.pos); m.smoke = lerp(m.smoke, want, 1 - Math.exp(-dt * (want > m.smoke ? .9 : .45)));
    if (!this.warned && m.smoke > .35) { this.warned = true; G.toast("Can't fly straight! Get out of the smoke", 3); }
    if (this.age >= 0) this.drift(G);
  }

  carry() { this.who.arms[1].hand.localToWorld(this.group.position.set(0, .09, .03)); }

  light(G) {
    this.age = 0; this.group.position.set(this.spot.x, 0, this.spot.z); this.ember.visible = true; this.puffs.forEach(s => s.visible = true);
    G.sound.strike(); G.say(this.who, 'coilLit', true); G.toast(`${this.by} lit a mosquito coil. Keep out of the smoke`, 3.5);
  }

  drift(G) {
    this.ember.material.color.setRGB(1, .3 + Math.sin(this.t * 3) * .1, .08);
    for (const s of this.puffs) {
      const u = s.userData, life = 11, born = this.age - u.k * life; if (born < 0) continue;
      const k = born % life / life, y = .05 + 2.45 * (1 - (1 - k) ** 1.4), [x, z] = this.plume(y), w = k * .5 * u.r, a = u.a + this.t * u.spin, size = .1 + k * 1;
      s.position.set(clamp(x + Math.cos(a) * w, -2.8, 2.8), y, clamp(z + Math.sin(a) * w, -2.35, 2.35)); s.scale.setScalar(size); s.material.rotation = a; s.material.color.setScalar(.2 + .5 * smooth(clamp((y - .7) / .8, 0, 1))); // darker low down, to show against the pale wall
      // Puffs right in front of the eye fade out; the screen haze takes over there
      s.material.opacity = Math.min(1, k * 12) * (1 - k) ** .7 * clamp((s.position.distanceTo(G.mosquito.pos) - size * .35) / .4, 0, 1);
    }
  }
}
