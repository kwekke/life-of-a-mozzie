// People: jointed bodies posed with simple IK, plus the brain that hears, itches and swats.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => k * k * (3 - 2 * k);

// Two-bone IK: returns [joint, end], end pulled in if the target is out of reach
function ik(a, target, l1, l2, pole) {
  const d = target.clone().sub(a); let L = d.length(); const max = (l1 + l2) * .998; d.normalize();
  L = clamp(L, Math.abs(l1 - l2) + .02, max);
  const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), s = Math.sqrt(Math.max(0, 1 - c * c));
  const p = pole.clone().addScaledVector(d, -pole.dot(d)); if (p.lengthSq() < 1e-5) p.set(0, 0, 1); p.normalize();
  return [a.clone().addScaledVector(d, l1 * c).addScaledVector(p, l1 * s), a.clone().addScaledVector(d, L)];
}

// What each person is made of. The body, and where clothes and hair sit on it, come from js/models/. hem and sleeve: how much of the thigh and upper arm is covered
const LOOKS = {
  uncle: { clothes: () => ({ singlet: Bodies.cloth({ map: TEX.rib(), hemWidth: .007 }), shorts: Bodies.cloth({ map: TEX.pyjama(), hem: '#b9cfe0', hemWidth: .018 }) }), sleeve: 0, hem: .62 },
  auntie: { glasses: 'round', clothes: () => { const map = TEX.floral(); return { tee: Bodies.cloth({ map, wrap: .3, hemWidth: .012, hem: '#8e2746' }), shorts: Bodies.cloth({ map, wrap: .3, hemWidth: .012, hem: '#8e2746' }) }; }, sleeve: .55, hem: .86 },
  boy: { clothes: () => ({ tee: Bodies.cloth({ color: '#3f5a2c', hem: '#3f5a2c', hemWidth: .016 }), shorts: Bodies.cloth({ color: '#17181b', hem: '#17181b' }) }), sleeve: .62, hem: .72, glasses: 'square' },
  girl: { clothes: () => ({ tee: Bodies.cloth({ color: '#f4f3ef', hem: '#f4f3ef', hemWidth: .016 }), shorts: Bodies.cloth({ map: TEX.sports('#1c2f6b', '#f7f6f1'), hem: '#f7f6f1', hemWidth: .007 }) }), sleeve: .66, hem: .74 }
};

const T_CRACK = .15; // seconds a snapped towel stays straight

class Person {
  constructor(scene, def, room) {
    Object.assign(this, { def, room, name: def.name, k: def.scale });
    this.root = new THREE.Group(); scene.add(this.root);
    // Everyone who can turn up in this seat. Each has their own body, and so their own bite spots
    this.outfits = [def, def.or].filter(Boolean).map(o => { this.build(o.look); return { name: o.name, voice: VOICES[o.look] || {}, body: this.body }; });
    this.props(); this.reset();
  }

  wear(o) { this.name = o.name; this.voice = o.voice; Object.assign(this, this.body = o.body); for (const x of this.outfits) x.body.group.visible = x === o; }

  // A part of the body that can be bumped into, and bitten where it is bare
  zone(name, o = {}) {
    const g = new THREE.Group(); this.body.group.add(g); const T = this.body.M.zones[name] ? this.body.B.tube(name) : {};
    const z = { name, person: this, g, skin: true, from: 0, blood: TUNE.zoneBlood, itch: spotOf(name).itch, side: 0, ...T, ...o }; this.body.zones.push(z); return z;
  }

  build(look) {
    const L = LOOKS[look], M = MODELS[look], b = this.body = { look, L, M, group: new THREE.Group(), zones: [], arms: [], legs: [] }; this.root.add(b.group); b.B = new Body(b.group, M, Bodies.skin(M.tex), L.clothes()); b.D = b.B.D;
    b.torso = this.zone('back', { skin: false }); b.hips = this.zone('hips', { skin: false, len: .2, r: () => .11 }); b.neck = this.zone('neck');
    for (const side of [-1, 1]) {
      const n = side < 0 ? 'right' : 'left', hand = new THREE.Group(); b.group.add(hand);
      const up = this.zone(n + ' upper arm', { side, from: L.sleeve ? L.sleeve + .05 : .1 }); b.arms.push({ side, up, lo: this.zone(n + ' forearm', { side }), hand, pos: V(), swing: 0 });
      const th = this.zone(n + ' thigh', { side, from: L.hem + .05 }), sh = this.zone(n + ' calf', { side });
      // The ankle is the thin end of the calf, a hair wider so it wins there
      const an = new THREE.Group(); an.position.y = sh.len * .775; sh.g.add(an); b.zones.push({ ...sh, name: n + ' ankle', g: an, len: sh.len * .225, r: t => sh.r(.775 + .225 * t) + .002, skinAt: (t, a) => sh.skinAt(.775 + .225 * t, a) + .002, itch: spotOf('ankle').itch });
      b.legs.push({ side, th, sh, ft: this.zone(n + ' foot', { side }) });
    }
    this.buildHead(b); this.dress(b);
  }

  props() {
    // What they hold while they are calm
    const p = this.prop = new THREE.Group(); this.root.add(p);
    if (this.def.look !== 'uncle') {
      const w = this.def.look === 'boy' ? .17 : .075, h = this.def.look === 'boy' ? .08 : .15;
      p.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, .01), mat('#17181c', { roughness: .3 }))); const c = new THREE.Mesh(new THREE.PlaneGeometry(w * .8, h * .88), new THREE.MeshBasicMaterial({ color: this.def.look === 'boy' ? '#7fe0c0' : '#ffe3ea' })); c.position.z = -.006; c.rotation.y = Math.PI; p.add(c);
    } else p.add(Props.kopi());
    // The electric racket
    const r = this.racket = new THREE.Group(); r.visible = false; this.root.add(r);
    const rm = mat('#f2c200', { roughness: .35 }), wire = mat('#d9dee0', { metalness: .9, roughness: .3 });
    const hd = new THREE.Mesh(new THREE.CylinderGeometry(.016, .019, .2, 16), rm); hd.position.y = .04; r.add(hd);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.105, .009, 10, 40), rm); ring.scale.y = 1.25; ring.position.y = .27; r.add(ring);
    for (let i = -6; i <= 6; i++) { const u = i / 7, w = Math.sqrt(1 - u * u); const a = new THREE.Mesh(new THREE.CylinderGeometry(.0009, .0009, .262 * w, 4), wire); a.position.set(u * .105, .27, 0); const c = new THREE.Mesh(new THREE.CylinderGeometry(.0009, .0009, .21 * w, 4), wire); c.rotation.z = Math.PI / 2; c.position.set(0, .27 + u * .13, .003); r.add(a, c); }
    // The other things they hunt with. The newspaper is held like the racket; the can of repellent stands upright in the fist
    const bat = new THREE.Group(); bat.add(...r.children); r.add(bat);
    const n = new THREE.Group(), pm = mat('#fff', { map: TEX.news(), roughness: .95, side: THREE.DoubleSide }); r.add(n);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(.03, .022, .46, 20, 1, true), pm), core = new THREE.Mesh(new THREE.CylinderGeometry(.017, .012, .455, 16, 1, true), pm); roll.position.y = core.position.y = .15; n.add(roll, core);
    this.held = { racket: bat, newspaper: n, slipper: Props.slipper(), duster: Props.duster(), towel: Props.towel() }; r.add(this.held.slipper, this.held.duster, this.held.towel);
    const c = this.can = new THREE.Group(); c.visible = false; this.root.add(c);
    const tin = (r1, r2, h, y, m) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, h, 24), m); x.position.y = y; c.add(x); return x; };
    tin(.028, .028, .15, .075, mat('#1f8a5b', { roughness: .3, metalness: .3 })); tin(.0285, .0285, .035, .09, mat('#ffd23c', { roughness: .4 })); tin(.027, .014, .018, .159, mat('#cfd3d4', { metalness: .8, roughness: .3 })); tin(.013, .012, .026, .181, mat('#e2231a', { roughness: .4 }));
    const jet = new THREE.Mesh(new THREE.BoxGeometry(.006, .006, .008), mat('#2a1512')); jet.position.set(0, .187, .012); c.add(jet);
    c.traverse(o => o.castShadow = true); r.traverse(o => o.castShadow = true);
  }

  // Small extras. Kept thin and off the bite spots, since the mosquito can't feel them
  dress({ look, B, M, torso, neck, arms, head }) {
    const add = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; }, gold = () => mat('#e0a92e', { metalness: .85, roughness: .25 }), jade = () => mat('#3fa876', { roughness: .15 });
    // A ring that fits round a limb. at: how far along, thick: of the ring itself, loose: how far off the skin
    const ring = (z, at, thick, loose, m) => { const g = new THREE.Group(), w = z.skinAt(at, Math.PI / 2) + loose, d = z.skinAt(at, 0) + loose, o = add(g, new THREE.TorusGeometry(1, thick / w, 10, 40), m); o.rotation.x = Math.PI / 2; g.position.y = z.len * at; g.scale.set(w, w, d); z.g.add(g); return g; };
    if (look === 'uncle') {
      if (M.towel) { this.body.scarf = Props.scarf(M.towel); this.body.scarf.quaternion.setFromUnitVectors(B.up0, UP); torso.g.add(this.body.scarf); }
      const z = arms[1].lo; ring(z, .9, .0026, .001, gold()); add(z.g, new THREE.CylinderGeometry(.015, .015, .006, 24), gold(), 0, z.len * .9, -z.skinAt(.9, Math.PI) - .001).rotation.x = Math.PI / 2;
    } else if (look === 'auntie') {
      ring(arms[1].lo, .86, .0045, .006, jade()); for (const at of [.86, .885]) ring(arms[0].lo, at, .0016, .003, gold());
      for (const n in M.ears) { const e = M.ears[n]; add(head, new THREE.SphereGeometry(.0042, 12, 10), gold(), e[0] - B.centre.x - Math.sign(e[0]) * .008, e[1] - B.centre.y - .031, e[2] - B.centre.z + .012); }
    }
  }

  // Where the face can be bitten, and the glasses on it
  buildHead(b) {
    const g = b.head = new THREE.Group(), { L, B, M } = b; b.group.add(g); const C = B.centre, at = a => V(a[0], a[1], a[2]).sub(C), zone = (name, o, z) => b.zones.push({ name, person: this, g: o, len: .001, skin: true, from: 0, blood: TUNE.zoneBlood, itch: spotOf(name).itch, side: 0, ...z });
    zone('cheek', g, { r: () => .09, ball: d => B.ball(d) });
    const knob = (name, r, p) => { const o = new THREE.Group(); o.position.copy(p); g.add(o); zone(name, o, { r: () => r }); return o; };
    knob('nose', .016, at(M.nose).add(V(0, 0, -.0155))); for (const n in M.ears) knob(n, .018, at(M.ears[n]).add(V(.015 * (n[0] === 'r' ? 1 : -1), 0, 0)));
    if (L.glasses) {
      const f = mat(L.glasses === 'square' ? '#121316' : '#2a2320', { roughness: .3, metalness: .3 }), e = at(M.eye.c), z = e.z + M.eye.r + .006, put = (geo, x, y, zz) => { const o = new THREE.Mesh(geo, f); o.position.set(x, y, zz); o.castShadow = true; g.add(o); return o; };
      const bar = (a, b, r) => { const o = put(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), 0, 0, 0); o.position.copy(a).lerp(b, .5); o.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); };
      for (const s of [-1, 1]) {
        const x = s * (e.x + .002), sq = L.glasses === 'square', rim = put(sq ? new THREE.TorusGeometry(.0275, .0021, 8, 4).rotateZ(Math.PI / 4) : new THREE.TorusGeometry(.0225, .0013, 8, 40), x, e.y - .004, z); const f0 = M.eye.r / .0165; rim.scale.set((sq ? 1.15 : 1.08) * f0, (sq ? .82 : .92) * f0, 1); rim.rotation.y = s * .1;
        const lens = new THREE.Mesh(sq ? new THREE.PlaneGeometry(.038, .038) : new THREE.CircleGeometry(.0222, 32), new THREE.MeshStandardMaterial({ color: '#fff', roughness: .05, transparent: true, opacity: .03 })); rim.add(lens);
        const ear = at(M.ears[s < 0 ? 'right ear' : 'left ear']); bar(V(x + s * .024 * f0, e.y + .002, z - .002), V(ear.x - s * .012, e.y + .001, ear.z + .02), .0012);
      }
      { const w = e.x + .002 - .0238 * (M.eye.r / .0165); if (w > 0) bar(V(-w, e.y + .001, z + .001), V(w, e.y + .001, z + .001), .0013); }
    }
  }

  reset() {
    this.wear(pick(this.outfits)); const s = this.def.seat; this.pos = V(s.x, 0, s.z); this.yaw = s.yaw; this.st = 0; this.mode = 'sit';
    this.sus = 0; this.heard = V(); this.heardAgo = 99; this.attack = null; this.cool = 0; this.walk = 0; this.look_ = V(0, 0, 0); this.t = rnd(9); this.said = -9; this.lean = V(); this.weapon = null; this.golden = null; this.hunt = null; this.aim = null; this.cock = 0; this.empty = false; this.huntT = 0; this.errand = null; this.bend = 0; this.state = 'calm';
    for (const o of this.outfits) { for (const z of o.body.zones) { z.blood = TUNE.zoneBlood; z.welts?.forEach(w => w.removeFromParent()); z.welts = []; } for (const a of o.body.arms) a.now = a.n = null; }
    this.pose(0);
  }

  local(w) { return this.root.worldToLocal(w.clone()); }
  world(l) { return this.root.localToWorld(l.clone()); }
  get headPos() { return this.head.getWorldPosition(V()); }

  // game: {mosquito, anger, say, sound, slap}
  think(dt, G) {
    const m = G.mosquito, T = TUNE, hp = this.headPos, d = m.pos.distanceTo(hp), hard = G.anger; this.t += dt; this.heardAgo += dt; this.cool -= dt;
    const mine = m.latch && m.latch.zone.person === this, before = this.sus; let up = 0; const gold = this.golden && GOLDEN[this.golden.kind];
    // Hearing the whine
    const near = 1 / (1 + (d / T.noiseRange) ** 2), noise = m.loud * near; up += T.noise * Math.max(0, noise - .06) * (1 + hard * .7) * (gold ? gold.hear : 1);
    // Seeing you in front of the face
    const lp = this.head.worldToLocal(m.pos.clone()); if (!mine && lp.z > 0 && d < 1 && lp.z > Math.abs(lp.x) * .8) up += T.sight * (1 - d) * (.3 + m.loud) * (gold ? gold.see : 1);
    // Feeling the bite
    if (mine && m.sucking) up += (T.suckBase + T.suckGrow * m.latch.time) * m.latch.zone.itch * (1 + hard * .6) * (gold ? gold.itch : 1);
    if (noise > (this.mode === 'hunt' ? .02 : .06) || mine && m.latch.time > .8 || up > 6) { this.heard.copy(m.pos); this.heardAgo = 0; }
    const floor = gold ? 0 : hard * 38;
    if (up > .5) this.sus = Math.min(100, this.sus + up * dt); else if (this.sus > floor) this.sus = Math.max(floor, this.sus - T.calmDown * dt * (this.mode === 'hunt' ? .8 : 1)); else this.sus = Math.min(floor, this.sus + dt * 2);
    if (this.hunt && this.mode === 'hunt') this.track(dt, m, lp);
    if (before < 40 && this.sus >= 40) G.say(this, mine ? 'bite' : 'notice');
    this.state = this.attack ? 'swatting' : this.mode === 'errand' ? 'lighting a coil' : this.mode === 'hunt' || this.hunt ? WEAPONS[this.weapon || 'hand'].state : gold ? `${gold.state} ×${gold.worth}` : this.sus >= T.attackAt ? 'about to swat' : this.sus >= 40 ? 'suspicious' : 'calm';
    if (this.def.racket && !this.hunt && !this.weapon && hard > T.racketFrom && this.mode === 'hunt') { this.weapon = 'racket'; G.say(this, 'racket', true); }

    // Getting up, hunting, sitting down
    const W = this.room.walk, S = this.def.stand, seat = this.def.seat;
    if (this.mode === 'sit' && this.sus >= T.huntAt && !this.attack) { this.mode = 'rise'; G.say(this, 'hunt', true); }
    const turn = (x, z, sp) => { let a = Math.atan2(x - this.pos.x, z - this.pos.z) - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); this.yaw += clamp(a, -sp * dt, sp * dt); return Math.abs(a); };
    const go = (x, z, sp) => { const dx = x - this.pos.x, dz = z - this.pos.z, D = Math.hypot(dx, dz), s = Math.min(D, sp * dt); if (D > .001) { this.pos.x += dx / D * s; this.pos.z += dz / D * s; } this.walk += s * 5.2; this.moving = s / Math.max(dt, .001); return D < .03; };
    this.moving = 0;
    if (this.errand && this.mode !== 'errand' && !this.attack) { this.mode = 'errand'; this.errand.up = this.st >= 1; G.say(this, 'coil', true); }
    if (this.mode === 'errand') {
      // Fetching the mosquito coil: get up, walk over, crouch, light it, then go after you
      const E = this.errand;
      if (!E.up) { this.st = Math.min(1, this.st + dt * 1.7); E.up = go(S.x, S.z, .9) && this.st >= 1; }
      else if (!this.attack && (E.lay > 0 || go(E.at.x, E.at.z, 1))) { turn(E.spot.x, E.spot.z, 5); const was = E.lay; E.lay += dt; this.bend = smooth(clamp(E.lay < 1.3 ? E.lay / .7 : (2 - E.lay) / .7, 0, 1)); if (was < 1.2 && E.lay >= 1.2) E.done(); if (E.lay >= 2) { this.bend = 0; this.errand = null; this.mode = 'hunt'; this.huntT = 0; } }
      else turn(E.at.x, E.at.z, 5);
    } else if (this.mode === 'rise') { this.st = Math.min(1, this.st + dt * 1.7); if (go(S.x, S.z, .9) && this.st >= 1) { this.mode = 'hunt'; this.huntT = 0; } }
    else if (this.mode === 'hunt') {
      this.huntT += dt;
      if (this.heardAgo < 2.5) { turn(this.heard.x, this.heard.z, 3.4); const D = Math.hypot(this.heard.x - this.pos.x, this.heard.z - this.pos.z); if (D > .42 && !this.attack) { const x = clamp(this.heard.x, W.x0, W.x1), z = clamp(this.heard.z, W.z0, W.z1); go(x, z, .75 + hard * .45); } }
      else this.yaw += Math.sin(this.t * 1.3) * dt * 1.1;
      for (const o of G.people) if (o !== this && o.mode !== 'sit') { const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, D = Math.hypot(dx, dz); if (D < .55 && D > .001) { this.pos.x = clamp(this.pos.x + dx / D * dt, W.x0, W.x1); this.pos.z = clamp(this.pos.z + dz / D * dt, W.z0, W.z1); } }
      if (this.sus < Math.max(T.giveUpAt, floor + 4) && this.huntT > 3 && !this.attack) { this.mode = 'back'; G.say(this, 'calm', true); }
    } else if (this.mode === 'back') { turn(S.x, S.z, 4); if (go(S.x, S.z, .9)) this.mode = 'sitdown'; if (this.sus >= T.huntAt) this.mode = 'hunt'; }
    else if (this.mode === 'sitdown') { let a = seat.yaw - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); this.yaw += clamp(a, -5 * dt, 5 * dt); if (Math.abs(a) < .3) { this.st = Math.max(0, this.st - dt * 1.5); if (go(seat.x, seat.z, .7) && this.st <= 0) { this.mode = 'sit'; this.weapon = null; this.yaw = seat.yaw; } } }

    // Swatting
    if (!this.attack && this.cool < 0 && this.sus >= T.attackAt && this.heardAgo < .4 && this.mode !== 'sitdown' && this.mode !== 'rise' && (this.weapon !== 'spray' || mine) && !(this.errand && this.errand.lay > 0)) {
      const c = this.world(V(0, this.chestY, 0)), reach = (.72 + (this.tool?.reach || 0)) * this.k;
      if (c.distanceTo(m.pos) < reach) this.startAttack(m, mine, hard);
    }
    if (this.attack) this.runAttack(dt, G, mine);
    for (const z of this.zones) if (z.skin && !(m.latch && m.latch.zone === z)) z.blood = Math.min(T.zoneBlood, z.blood + dt * T.zoneBlood / T.zoneRefill);
    this.pose(dt, G);
  }

  // On a timed hunt they look for you themselves: anything flying in front of them, or a rough guess when they lose you
  track(dt, m, lp) {
    const H = this.hunt; H.left -= dt; if (H.left <= 0 && !this.attack) { this.hunt = null; this.sus = Math.min(this.sus, 35); return; }
    this.sus = Math.max(this.sus, TUNE.attackAt + 2);
    if (!m.landed && !m.dead && lp.z > Math.abs(lp.x) * .8 && lp.length() < 2.2 && (m.loud > .1 || m.latch || lp.length() < .7)) { this.heard.copy(m.pos); this.heardAgo = 0; }
    else if (this.heardAgo > 4) { this.heard.copy(m.pos).add(V(rnd(1, -1), rnd(.4, -.4), rnd(1, -1))); this.heardAgo = 1; }
  }

  // The swatting tool in hand, once they are on their feet
  get tool() { const w = this.st > .5 && WEAPONS[this.weapon]; return w && w.tip && !this.empty ? w : null; }
  get racketOut() { return this.tool === WEAPONS.racket; }

  startAttack(m, mine, hard) {
    const l = this.local(m.pos); let side = l.x < 0 ? -1 : 1; const z = mine && m.latch.zone;
    if (z && z.side && /arm/.test(z.name)) side = -z.side; if (this.tool) side = -1; if (this.weapon === 'spray') side = 1;
    const clap = !mine && !this.tool && l.z > .16 && Math.abs(l.x) < .24;
    this.attack = { t: 0, side, clap, wind: lerp(TUNE.windup, TUNE.windupHard, hard) * (this.tool?.wind || 1), target: m.pos.clone(), hit: false, mine, lead: .1 * hard };
  }

  runAttack(dt, G, mine) {
    const A = this.attack, m = G.mosquito, T = TUNE; const pt = A.t; A.t += dt;
    if (pt === 0) G.sound.whoosh(A.wind);
    if (A.t < A.wind - T.lock && this.heardAgo < .5) A.target.copy(m.pos).addScaledVector(m.vel, m.latch ? 0 : A.lead);
    A.p = clamp((A.t - A.wind) / T.strike, 0, 1); // 0 while winding up, 1 on contact
    if (A.t > A.wind + T.strike * .55 && A.t < A.wind + T.strike + .05 && !A.hit && !m.dead) {
      // Only counts where the hand really is
      const tool = this.tool, near = this.arms.filter(a => A.clap || a.side === A.side).some(a => { const h = tool ? this.racket.localToWorld(V(0, tool.edge ? clamp(this.racket.worldToLocal(m.pos.clone()).y, tool.edge, tool.tip) : tool.tip, 0)) : a.hand.localToWorld(V(0, .07, .01)); return h.distanceTo(m.pos) < (tool ? tool.radius : T.killRadius) * (.6 + .4 * this.k); });
      if (near) { A.hit = true; G.kill(this, A); }
    }
    if (pt < A.wind + T.strike && A.t >= A.wind + T.strike && !A.hit) { G.missed(this, A); this.sus = Math.max(this.sus - 16, 30); }
    if (A.t > A.wind + T.strike + .4) { this.attack = null; this.cool = lerp(1.15, .55, G.anger); }
  }

  pose(dt, G) {
    const s = smooth(this.st), R = this.root, t = this.t, A = this.attack; R.position.copy(this.pos); R.rotation.y = this.yaw; R.updateMatrixWorld(true);
    const m = G && G.mosquito, D = this.D, seatY = this.def.seat.y + D.sit, boy = this.def.look === 'boy', uncle = this.def.look === 'uncle';
    const bend = this.bend, py = lerp(lerp(seatY, D.stand, s), .42, bend) + Math.abs(Math.sin(this.walk)) * .012 * s;
    // Lean toward the thing being swatted
    let want = V(); if (A) { const l = this.local(A.target); l.y = 0; if (l.length() > .3) want.copy(l).normalize().multiplyScalar(.24 * smooth(clamp(A.t / A.wind, 0, 1))); } this.lean.lerp(want, 1 - Math.exp(-dt * 12));
    const lean0 = lerp(lerp(uncle ? -.2 : boy ? .2 : .1, .03, s), .8, bend), pel = V(0, py, 0), up = V(this.lean.x, 1, lean0 + this.lean.z).normalize(), B = this.B, at = v => pel.clone().addScaledVector(up, v.y).add(V(v.x, 0, 0)).addScaledVector(up.clone().cross(V(1, 0, 0)).negate().normalize(), v.z);
    this.place(this.hips, V(-.075, py, 0), V(1, 0, 0)); this.hips.g.position.x = -.1; this.place(this.torso, pel, up); const nb = at(D.neck), pose = { pel, up, neck: nb, R: {}, L: {} }; this.place(this.neck, nb, V(up.x, 1, up.z + .1).normalize()); this.chestY = nb.y - .1;
    // Legs
    for (const L of this.legs) {
      const x = L.side * D.hipX, hip = V(x, py + D.hipY, D.hipZ), ph = this.walk + (L.side > 0 ? Math.PI : 0), mv = Math.min(1, this.moving / .4 || 0) * s;
      const an = V(x + L.side * lerp(.03, .01, s), D.ankle + Math.max(0, Math.cos(ph)) * .07 * mv, lerp(boy ? .3 : .4, 0, s) + Math.sin(ph) * .17 * mv); if (boy && !this.st) an.y += Math.max(0, Math.sin(t * 6)) * .012 * (L.side > 0);
      const up1 = uncle && L.side > 0 ? 1 - smooth(clamp(this.st * 2.5, 0, 1)) : 0; if (up1) an.lerp(V(.17, seatY + .02, .27), up1); // one leg up on the seat
      const [kn, an2] = ik(hip, an, D.th, D.ca, V(L.side * (.12 + up1 * .5), .5 + up1, 1)); this.place(L.th, hip, kn.clone().sub(hip).normalize()); this.place(L.sh, kn, an2.clone().sub(kn).normalize()); this.place(L.ft, an2.clone().add(V(0, -.018, -.03)), V(L.side * .15, -.04, 1).normalize()); Object.assign(pose[L.side < 0 ? 'R' : 'L'], { hip, kn, an: an2, toe: V(L.side * .15, up1 ? -.25 * up1 : 0, 1).normalize() });
    }
    // Arms
    const doze = this.golden?.kind === 'doze', calmProp = !doze && !A && this.st < .3 && this.sus < 55; this.prop.visible = calmProp; if (this.scarf) this.scarf.visible = this.weapon !== 'towel';
    for (const a of this.arms) {
      const sh = at(D.sh[a.side < 0 ? 'R' : 'L']), swing = Math.sin(this.walk + (a.side > 0 ? 0 : Math.PI)) * .14 * s * Math.min(1, this.moving || 0);
      let w = V(a.side * .25, py - .02, .04 + swing).lerp(uncle ? a.side > 0 ? pose.L.kn.clone().add(V(.01, .055, -.03)) : V(-.17, seatY + (calmProp ? .3 : .12), .3) : boy ? V(a.side * .085, seatY + .22, .33) : a.side > 0 ? V(.06, seatY + .36, .3) : V(-.13, seatY + .27, .25), 1 - s), n = V(0, -1, 0), pole = V(a.side, -.7, -.35), rate = 9;
      if (!uncle && !this.st && calmProp) { n = V(-a.side * .8, 0, -.5); w.y += Math.sin(t * 9 + a.side) * .003; }
      if (this.mode === 'hunt' && !A) { w = V(a.side * .25, py + .25 + Math.sin(t * 2 + a.side) * .03, .36); n = V(-a.side, 0, .2); }
      if (!A && this.sus > 45 && this.st < .3 && a.side < 0 && Math.sin(t * .9) > .2) { w = nb.clone().add(V(-.17 + Math.sin(t * 9) * .05, .13, .1)); n = V(1, 0, 0); } // waving at the ear
      if (this.aim && a.side < 0) { const f = this.local(this.aim).sub(sh).normalize(); w = sh.clone().addScaledVector(f, .4).lerp(sh.clone().add(V(-.16, .3, -.12)), this.cock); n = V(0, -1, 0); pole = V(-1, -.7, -.2); if (this.weapon === 'slipper') { n = f; rate = this.cock ? 12 : 50; } } // the can, pointed at you
      if (this.golden?.kind === 'phone') { w.y += .07; w.z -= .06; } else if (this.golden) { w = V(a.side * .12, seatY + .12, .28); n = V(0, -1, 0); }
      if (this.errand && a.side > 0) { const E = this.errand; w = V(.1, py + .3, .34); if (E.lay > 0) { const f = this.local(V(E.spot.x, .1, E.spot.z)); w.lerp(f, bend); } n = V(0, 1, .2); } // the coil, held out in front
      if (A && (A.clap || a.side === A.side)) {
        const T = this.local(A.target), f = T.clone().sub(sh).normalize(), off = this.tool ? this.tool.tip + .03 : .075, hit = T.clone().addScaledVector(f, -off), wk = smooth(clamp(A.t / (A.wind * .75), 0, 1));
        const from = A.clap ? V(a.side * .34, .06, -.02) : V(a.side * .16, .24, -.16).addScaledVector(f, -.08); n = A.clap ? V(-a.side, 0, 0) : from.clone().multiplyScalar(-1).normalize(); if (A.clap) hit.add(V(a.side * .02, -.0, 0));
        w = w.lerp(hit.clone().add(from), wk).lerp(hit, A.p * A.p); rate = A.t > A.wind ? 90 : 16; pole = V(a.side, -.35, -.5);
      }
      if (a.now) a.now.lerp(w, 1 - Math.exp(-dt * rate)); else a.now = w.clone();
      const [el, wr] = ik(sh, a.now, D.ua, D.fa, pole), fd = wr.clone().sub(el).normalize(); this.place(a.up, sh, el.clone().sub(sh).normalize()); this.place(a.lo, el, fd);
      a.n = (a.n || n.clone()).lerp(n, 1 - Math.exp(-dt * 14)); const z = a.n.clone().addScaledVector(fd, -a.n.dot(fd)); if (z.lengthSq() < 1e-4) z.set(0, 0, 1); z.normalize(); const x = fd.clone().cross(z); a.hand.position.copy(wr); a.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, fd, z));
      // Fingers close round whatever they hold, and open to swat
      const grip = a.side < 0 ? calmProp || this.st > .5 && this.weapon && this.weapon !== 'hand' : !!this.errand; a.curl = lerp(a.curl ?? .3, grip ? 1.15 : A && (A.clap || a.side === A.side) ? .04 : .3, 1 - Math.exp(-dt * 12)); Object.assign(pose[a.side < 0 ? 'R' : 'L'], { sh, el, wr, hy: fd, hz: z, curl: a.curl });
      if (a.side < 0) { const o = this.st > .5 && this.weapon; this.racket.visible = !!this.tool; for (const k in this.held) this.held[k].visible = o === k; if (o === 'towel') this.held.towel.userData.flick(A && A.t > A.wind ? 1 - clamp((A.t - A.wind - T_CRACK) * 4, 0, 1) : .12 + Math.sin(t * 5) * .06); this.can.visible = o === 'spray'; this.racket.position.copy(wr).addScaledVector(fd, .06); this.racket.quaternion.copy(a.hand.quaternion);
        if (A && A.p && this.tool?.edge) { const y = V(0, 1, 0).applyQuaternion(this.racket.quaternion), to = this.local(A.target).sub(this.racket.position).normalize(); this.racket.quaternion.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(y, to), A.p)); } // a flick of the wrist brings long things onto the target
        if (o === 'towel') { const d = V(0, -1, 0).applyQuaternion(a.hand.quaternion.clone().invert()); this.held.towel.rotation.y = Math.atan2(d.x, d.z); } // hangs downward
        this.can.position.copy(wr).addScaledVector(fd, .085).addScaledVector(z, .035); const aim = this.aim ? this.local(this.aim).sub(this.can.position) : V(0, 0, 1); this.can.rotation.set(-Math.atan2(aim.y, Math.hypot(aim.x, aim.z)) * .6, Math.atan2(aim.x, aim.z), 0, 'YXZ'); this.can.position.addScaledVector(V(0, 1, 0).applyQuaternion(this.can.quaternion), -.1); }
    }
    if (this.prop.visible) { const a = this.arms[1].now, b = this.arms[0].now; this.prop.position.copy(uncle ? b.clone().add(V(0, -.012, .07)) : boy ? a.clone().lerp(b, .5).add(V(0, .05, .06)) : a.clone().add(V(-.03, .1, .05))); this.prop.rotation.set(uncle ? Math.sin(t * 1.1) * .06 : boy ? .7 : .35, 0, 0); }
    // Head: looks at the last place it heard you once suspicious
    let ly = Math.sin(t * .4) * .12, lx = uncle ? .0 : lerp(boy ? .5 : .35, 0, s);
    if (this.sus > 35 && this.heardAgo < 3) { const h = this.local(this.heard).sub(this.head.position); ly = clamp(Math.atan2(h.x, h.z), -1.25, 1.25); lx = clamp(-Math.atan2(h.y, Math.hypot(h.x, h.z)), -.7, .6); }
    if (this.golden) { ly = Math.sin(t * .5) * .06; lx = doze ? .5 + Math.sin(t * 1.1) * .07 : .3; }
    this.look_.x = lerp(this.look_.x, lx, 1 - Math.exp(-dt * 5)); this.look_.y = lerp(this.look_.y, ly, 1 - Math.exp(-dt * 5));
    this.head.rotation.set(this.look_.x, this.look_.y, 0, 'YXZ'); pose.head = nb.clone().add(D.head).add(V(up.x * .06, 0, up.z * .06)); this.head.position.copy(D.centre).applyQuaternion(this.head.quaternion).add(pose.head); pose.turn = this.head.quaternion;
    const cross = clamp((this.sus - 35) / 50, 0, 1), blink = doze || Math.sin(t * 1.3) > .992 || Math.sin(t * .77 + 1) > .995;
    B.pose(pose); B.face(blink ? 1 : cross * .22, this.talk > 0 ? Math.abs(Math.sin(t * 14)) * .6 : 0); for (const o of B.tail || []) o.rotation.set(-this.look_.x * .8, 0, Math.sin(t * 1.7) * .02 + Math.sin(this.walk) * .06 * s); this.follow(); this.talk -= dt; R.updateMatrixWorld(true);
  }
  // Bite zones ride on the model's bones
  follow() { const B = this.B, m = new THREE.Matrix4(); for (const z of this.zones) { const b = B.zoneAt(z.name); if (b) m.multiplyMatrices(b.bone.matrix, b.rest).decompose(z.g.position, z.g.quaternion, z.g.scale); } }
  place(z, p, dir) { z.g.position.copy(p); z.g.quaternion.setFromUnitVectors(UP, dir); }

  welt(zone, local, n) {
    const w = new THREE.Mesh(new THREE.SphereGeometry(.0075, 28, 16), mat('#c8493c', { roughness: .45, transparent: true, opacity: .85 })); w.scale.set(1, .32, 1); w.position.copy(local); w.quaternion.setFromUnitVectors(UP, n); zone.g.add(w); (zone.welts ||= []).push(w); return w;
  }
}

// Nearest surface point of a zone to a world point: {d (metres), t, n (local normal), p (local point)}
function zoneProbe(z, w) {
  if (z.ball || z.skinAt) return shapeProbe(z, w);
  const l = z.g.worldToLocal(w.clone()), y = clamp(l.y, 0, z.len), t = y / z.len, q = V(l.x, l.y - y, l.z), L = q.length() || 1e-5; q.divideScalar(L);
  return { zone: z, d: L - z.r(t), t, n: q, p: q.clone().multiplyScalar(z.r(t)).add(V(0, y, 0)) };
}

// The same for a shape measured from a model: how far the skin is from the bone, by height and angle. Slopes come from looking a little to each side
function shapeProbe(z, w) {
  const l = z.g.worldToLocal(w.clone()), y = z.ball ? 0 : clamp(l.y, 0, z.len), t = y / z.len, q = V(l.x, l.y - y, l.z), L = q.length() || 1e-5; q.divideScalar(L); let R, n;
  if (z.ball) { R = z.ball(q); const a = V(q.z, 0, -q.x); if (a.lengthSq() < 1e-6) a.set(1, 0, 0); a.normalize(); const b = q.clone().cross(a), e = .12; n = q.clone(); for (const u of [a, b]) n.addScaledVector(u, -clamp((z.ball(q.clone().addScaledVector(u, e).normalize()) - z.ball(q.clone().addScaledVector(u, -e).normalize())) / (2 * e * R), -1, 1)); }
  else { const a = Math.atan2(l.x, l.z), e = .16, h = .06; R = z.skinAt(t, a); n = q.clone().addScaledVector(V(Math.cos(a), 0, -Math.sin(a)), -clamp((z.skinAt(t, a + e) - z.skinAt(t, a - e)) / (2 * e * R), -1, 1)); n.y -= clamp((z.skinAt(Math.min(1, t + h), a) - z.skinAt(Math.max(0, t - h), a)) / ((Math.min(1, t + h) - Math.max(0, t - h)) * z.len), -1, 1); }
  n.normalize(); return { zone: z, d: (L - R) * n.dot(q), t, n, p: V(q.x * R, y + q.y * R, q.z * R) };
}
