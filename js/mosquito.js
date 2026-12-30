// The player: flight, landing, biting, and the bits of your own body you can see.
class Mosquito {
  constructor(camera) { this.cam = camera; this.pos = V(); this.vel = V(); this.build(); this.reset({ x: 0, y: 1.5, z: 0, yaw: 0 }); }
  reset(s) { this.pos.set(s.x, s.y, s.z); this.vel.set(0, 0, 0); this.yaw = s.yaw; this.pitch = -.12; this.roll = 0; this.loud = 0; this.latch = null; this.sucking = false; this.landed = false; this.dead = false; this.dizzy = 0; this.smoke = 0; this.spray = 0; this.blood = 0; this.belly = 0; this.t = 0; this.poke = 0; this.target = null; this.lock = 0; }

  build() {
    this.wind = V(); const b = this.body = new THREE.Group(); this.cam.add(b); const blk = mat('#14110f', { roughness: .45 }), wht = mat('#f1ece0', { roughness: .5 });
    const seg = (a, c, r1, r2, m, p) => { const L = a.distanceTo(c), o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, L, 10), m); o.position.copy(a).lerp(c, .5); o.quaternion.setFromUnitVectors(UP, c.clone().sub(a).normalize()); p.add(o); return o; };
    this.nose = new THREE.Group(); b.add(this.nose); seg(V(0, -.0205, -.012), V(0, -.0095, -.05), .0011, .0006, blk, this.nose); this.straw = seg(V(0, -.0196, -.012), V(0, -.0088, -.05), .0005, .0004, new THREE.MeshBasicMaterial({ color: '#e0231c' }), this.nose);
    for (const s of [-1, 1]) { seg(V(s * .003, -.0195, -.013), V(s * .0032, -.0148, -.027), .0004, .0006, blk, this.nose); seg(V(s * .0032, -.0148, -.027), V(s * .0033, -.0142, -.029), .0006, .0005, wht, this.nose); }
    // Feathery antennae
    this.ant = []; for (const s of [-1, 1]) { const g = new THREE.Group(); b.add(g); let a = V(s * .006, -.017, -.014); for (let i = 1; i < 9; i++) { const c = V(s * (.006 + i * .0021), -.017 + i * .0009 - i * i * .00008, -.014 - i * .0036); seg(a, c, .0003, .00025, blk, g); for (let h = 0; h < 5; h++) { const q = h * 1.257 + i; seg(c, c.clone().add(V(Math.cos(q) * .0033, Math.sin(q) * .0033, -.0018)), .00012, .00004, blk, g); } a = c; } this.ant.push(g); }
    // Striped front legs
    this.legs = []; for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * .012, -.02, -.012); b.add(g); const pts = [V(), V(s * .013, .0085, -.012), V(s * .0165, -.004, -.026), V(s * .0155, -.0095, -.035)]; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) seg(pts[i].clone().lerp(pts[i + 1], j / 4), pts[i].clone().lerp(pts[i + 1], (j + 1) / 4), .00065 - i * .00012, .00065 - i * .00012, j === 3 || i === 2 && j === 1 ? wht : blk, g); this.legs.push(g); }
    // Wings, a blur at the edges of sight
    this.wings = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.CircleGeometry(.03, 24), new THREE.MeshBasicMaterial({ color: '#fff4dd', transparent: true, opacity: .1, side: THREE.DoubleSide, depthWrite: false })); m.scale.set(1.2, .36, 1); m.position.set(s * .056, .012, -.03); b.add(m); m.userData.s = s; return m; });
    b.traverse(o => { o.frustumCulled = false; });
  }

  get full() { return Math.min(1, this.belly / TUNE.fullBelly); }

  forward() { return V(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')); }

  update(dt, I, G) {
    this.t += dt; const T = TUNE; this.lock -= dt; this.dizzy = Math.max(this.smoke, this.spray * .8, this.dizzy - dt * .55);
    if (this.latch) this.feed(dt, I, G); else this.fly(dt, I, G);
    // Best skin in reach
    this.target = null; if (!this.latch) { let best = T.biteRange; for (const p of G.people) for (const z of p.zones) if (z.skin) { const q = zoneProbe(z, this.pos); if (q.t >= z.from && q.d < best) { best = q.d; this.target = q; } } }
    if (I.bite && this.target && !this.latch && this.lock < 0 && this.target.zone.blood > .5) this.land(this.target);
    this.look(dt, I);
  }

  fly(dt, I, G) {
    const T = TUNE, f = this.forward(), r = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), a = f.multiplyScalar(I.fwd).addScaledVector(r, I.side).add(V(0, I.up, 0)); if (a.length() > 1) a.normalize();
    // Moving air carries you with it: slower against it, faster along it, sideways across it
    const w = windAt(G.room.winds, this.pos, this.wind); if (!this.landed) this.vel.addScaledVector(I.glide ? V(w.x, 0, w.z) : w, dt * (I.glide ? .7 : T.drag)); if (w.length() > .6 && a.dot(w) < -.3) G.first('wind', 'Headwind! Go around it, or ride it');
    if (I.glide) { this.vel.multiplyScalar(Math.exp(-dt * .7)); if (!this.landed) this.vel.y = lerp(this.vel.y, w.y - T.glideSink, 1 - Math.exp(-dt * 3)); this.vel.addScaledVector(V(a.x, 0, a.z), dt * .6); } else { if (this.landed) { this.landed = false; if (a.length() < .1) this.vel.addScaledVector(this.wallN, .25); } this.vel.addScaledVector(a, T.accel * (1 - T.bellySlow * this.full) * dt).multiplyScalar(Math.exp(-dt * T.drag)); }
    if (this.landed) this.vel.set(0, 0, 0);
    // Disoriented by coil smoke: you veer off, and your heading wanders
    else if (this.smoke > .05) { const k = this.smoke * dt, t = this.t; this.vel.add(V(Math.sin(t * 1.3) * 2.6 * k, Math.sin(t * 1.9 + 1) * 1.7 * k, Math.cos(t * 1.1) * 2.6 * k)); this.yaw += Math.sin(t * .8) * .55 * k; this.pitch = clamp(this.pitch + Math.sin(t * 1.05 + 2) * .25 * k, -1.45, 1.45); }
    // Ceiling fan
    for (const F of G.room.fans) { const dx = this.pos.x - F.x, dz = this.pos.z - F.z, D = Math.hypot(dx, dz); if (D < F.r && D > .1 && Math.abs(this.pos.y - F.y) < .05 && this.lock < 0) { this.vel.set(-dz / D * 2.2, -1.2, dx / D * 2.2); this.dizzy = .9; this.lock = .5; G.sound.slap(.1); G.toast('The fan caught you'); } }
    this.pos.addScaledVector(this.vel, dt);
    let hit = null; const R = T.radius, p = this.pos, B = G.room.bounds;
    for (const x of ['x', 'y', 'z']) { if (p[x] < B.min[x] + R) { p[x] = B.min[x] + R; hit = V(); hit[x] = 1; } if (p[x] > B.max[x] - R) { p[x] = B.max[x] - R; hit = V(); hit[x] = -1; } }
    for (const b of G.room.boxes) { const c = p.clone().clamp(b.min, b.max), d = p.clone().sub(c), L = d.length(); if (L > 1e-6) { if (L < R) { d.divideScalar(L); p.copy(c).addScaledVector(d, R); hit = d; } } else { let m = 1e9, n = null; for (const x of ['x', 'y', 'z']) for (const s of [-1, 1]) { const q = s < 0 ? p[x] - b.min[x] : b.max[x] - p[x]; if (q < m) { m = q; n = V(); n[x] = s; } } p.addScaledVector(n, m + R); hit = n; } }
    for (const q of G.people) for (const z of q.zones) { const u = zoneProbe(z, p); if (u.d < R) { const n = u.n.clone().transformDirection(z.g.matrixWorld); p.addScaledVector(n, R - u.d); const vn = this.vel.dot(n); if (vn < 0) this.vel.addScaledVector(n, -vn); } }
    p.clamp(B.min, B.max); p.y = Math.max(p.y, B.min.y + .012); // a foot must not push you through the floor
    if (hit) { const vn = this.vel.dot(hit); if (vn < 0) this.vel.addScaledVector(hit, -vn); this.wallN = hit; if (I.glide && !this.landed) { this.landed = true; G.first('land', 'Landed. You are silent here.'); } }
    const flap = I.glide || this.landed ? 0 : (.38 + .62 * clamp(this.vel.length() / 1.4, 0, 1)) * (1 + T.bellyLoud * this.full); this.loud = lerp(this.loud, flap, 1 - Math.exp(-dt * 12));
  }

  land(q) {
    this.latch = { zone: q.zone, p: q.p, n: q.n, time: 0, taken: 0, w: null }; this.landed = false; this.vel.set(0, 0, 0);
  }

  feed(dt, I, G) {
    const L = this.latch, z = L.zone, T = TUNE, n = L.n.clone().transformDirection(z.g.matrixWorld), s = z.g.localToWorld(L.p.clone());
    // Wind tugs at you while you drink, and a strong gust works you loose. Steering into it helps you hold on
    const w = windAt(G.room.winds, this.pos, this.wind), a = this.forward().multiplyScalar(I.fwd).add(V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(I.side)), W = w.length(), brace = W > .01 ? clamp(-a.dot(w) / W, 0, 1) : 0, pull = W - T.windBrace * brace - T.windGrip;
    L.gust = W > T.windGrip; L.slip = clamp((L.slip || 0) + dt * (pull > 0 ? pull * T.windSlip : -.5), 0, 1); const tug = w.clone().addScaledVector(n, -Math.min(0, w.dot(n))).multiplyScalar((.008 + .012 * L.slip) * (1 + (this.steady ? 0 : .35 * Math.sin(this.t * 17))));
    this.pos.lerp(s.addScaledVector(n, .036).add(tug), 1 - Math.exp(-dt * 18)); this.loud = lerp(this.loud, 0, 1 - Math.exp(-dt * 14)); L.time += dt; this.sucking = L.time > .25 && z.blood > 0;
    if (this.sucking) { const q = Math.min(z.blood, T.suckRate * dt); z.blood -= q; L.taken += q; G.drink(q, z.person); if (!L.w && L.taken > .4) L.w = z.person.welt(z, L.p, L.n); if (L.w) { const g = .5 + Math.min(1, L.taken / 3); L.w.scale.set(g, .32 * g, g); } }
    if (L.slip >= 1) { if (L.taken > .4) G.bitten(z, L.taken, false); G.toast(L.earned ? `The fan blew you off. +${Math.round(L.earned).toLocaleString()}` : 'The fan blew you off', 1.8); this.latch = null; this.sucking = false; this.lock = .8; this.dizzy = Math.max(this.dizzy, .3); this.vel.copy(n).multiplyScalar(.8).add(w); this.pos.addScaledVector(n, .02); return; }
    if (!I.bite || z.blood <= 0) { if (L.taken > .4) G.bitten(z, L.taken, z.blood <= 0); this.latch = null; this.sucking = false; this.lock = .3; this.vel.copy(n).multiplyScalar(1.15); this.pos.addScaledVector(n, .02); }
  }

  look(dt, I) {
    const c = this.cam, buzz = this.loud * .0016, sideV = this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw); this.roll = lerp(this.roll, -sideV * .13, 1 - Math.exp(-dt * 6));
    const z = this.dizzy * (this.steady ? .2 : 1); c.position.copy(this.pos); c.position.y += Math.sin(this.t * 7) * .004 * this.loud + Math.sin(this.t * 90) * buzz * .4; c.rotation.set(this.pitch + Math.sin(this.t * 2.3) * .09 * z, this.yaw + Math.sin(this.t * 1.7) * .1 * z, this.roll + Math.sin(this.t * 2.9) * .28 * z, 'YXZ');
    this.poke = lerp(this.poke, this.latch ? 1 : 0, 1 - Math.exp(-dt * 10)); this.nose.position.z = -.007 * this.poke + (this.sucking ? Math.sin(this.t * 13) * .0007 : 0); this.nose.rotation.x = -.13 * this.poke; this.straw.visible = this.sucking;
    this.ant.forEach((g, i) => { g.rotation.z = Math.sin(this.t * 5 + i * 2) * .04; g.rotation.x = Math.sin(this.t * 3.7 + i) * .05; }); this.legs.forEach((g, i) => { const d = this.loud * .25; g.rotation.x = -.35 * (1 - this.loud) * .5 + Math.sin(this.t * 9 + i * 2) * .06 * (d + .15); g.rotation.z = (i ? -1 : 1) * .12 * this.loud; });
    this.wings.forEach(w => { w.material.opacity = this.loud * (.05 + Math.random() * .08); w.rotation.set(.9 + Math.random() * .9, 0, w.userData.s * (.2 + Math.random() * .3)); });
  }
}
