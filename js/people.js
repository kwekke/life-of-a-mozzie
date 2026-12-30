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

// sleeves: only when they differ from the top. The clothes painted in js/textures.js have their front at the edges of the picture
const LOOKS = {
  uncle: { skin: '#ab8069', age: 1, stubble: .55, top: () => mat('#fff', { map: TEX.singlet('#a0755f'), roughness: .95 }), shorts: () => mat('#fff', { map: TEX.pyjama(), roughness: .95 }), sleeve: 0, belly: .034, hair: 'bald', hairs: true, glasses: true },
  auntie: { skin: '#cda792', age: .6, stubble: 0, top: () => mat('#fff', { map: TEX.floral(), roughness: .9 }), shorts: () => mat('#fff', { map: TEX.floral(), roughness: .9 }), sleeve: .55, belly: .015, hair: 'perm', lips: '#b3243c' },
  boy: { skin: '#c19b83', age: 0, stubble: 0, top: () => mat('#fff', { map: TEX.greenTee(), roughness: .95 }), sleeves: () => mat('#fff', { map: TEX.plain('#3a5229'), roughness: .95 }), shorts: () => mat('#fff', { map: TEX.sports('#17181b', '#17181b'), roughness: .8 }), sleeve: .6, belly: 0, hair: 'crew' },
  // Shares the boy's body: only the clothes and hair are used
  girl: { top: () => mat('#fff', { map: TEX.classTee(), roughness: .95 }), sleeves: () => mat('#fff', { map: TEX.plain('#ffc94d') }), shorts: () => mat('#fff', { map: TEX.sports('#1c2f6b', '#f7f6f1'), roughness: .6 }), hair: 'ponytail' }
};

const T_CRACK = .15; // seconds a snapped towel stays straight

class Person {
  constructor(scene, def, room) {
    Object.assign(this, { def, room, name: def.name, k: def.scale });
    const L = this.look = LOOKS[def.look];
    this.root = new THREE.Group(); this.root.scale.setScalar(def.scale); scene.add(this.root);
    this.skin = Skin.material(L.skin, L.age);
    this.top = L.top(); this.sleeves = L.sleeves ? L.sleeves() : this.top; this.shorts = L.shorts(); this.zones = [];
    // Everyone who can turn up in this seat. They share one body, so the bite zones never change
    this.outfits = [def, def.or].filter(Boolean).map(o => { const l = LOOKS[o.look], own = l === L; return { name: o.name, voice: VOICES[o.look] || {}, map: own ? this.top.map : l.top().map, sleeves: l.sleeves && (own ? this.sleeves : l.sleeves()).map, shorts: own ? this.shorts.map : l.shorts().map, hair: new THREE.Group() }; });
    this.build(L); this.reset();
  }

  wear(o) { this.name = o.name; this.voice = o.voice; this.top.map = o.map; this.shorts.map = o.shorts; if (o.sleeves) this.sleeves.map = o.sleeves; for (const x of this.outfits) x.hair.visible = x === o; }

  // A rounded, tapering limb along +y. It is also the shape the mosquito collides with and bites.
  limb(name, len, r1, r2, bulge, o = {}) {
    const g = new THREE.Group(); this.root.add(g);
    const r = t => lerp(r1, r2, t) + bulge * Math.sin(Math.PI * t);
    const lathe = (t0, t1, grow, m) => {
      const p = [];
      const cap = (y, rr, s) => { for (let i = 0; i <= 8; i++) { const a = (s < 0 ? i : 8 - i) * Math.PI / 16; p.push(new THREE.Vector2(Math.max(.0001, Math.sin(a) * rr), y + s * Math.cos(a) * rr)); } };
      cap(0, r1 + grow, -1);
      for (let i = 1; i < 14; i++) { const t = lerp(t0, t1, i / 14); p.push(new THREE.Vector2(r(t) + grow, t * len)); }
      if (grow) p.push(new THREE.Vector2(r(t1) + grow, t1 * len), new THREE.Vector2(r(t1) - .002, t1 * len)); else cap(len, r2, 1);
      const x = new THREE.Mesh(new THREE.LatheGeometry(p, 28), m); x.castShadow = x.receiveShadow = true; g.add(x); return x;
    };
    if (o.cloth) lathe(0, 1, 0, o.cloth).scale.set(o.wide || 1, 1, o.deep || 1); else Skin.blush(lathe(0, 1, 0, this.skin).geometry, (x, y) => [/calf|forearm/.test(name) ? .32 * Math.exp(-((y / .05) ** 2)) : /foot/.test(name) ? .2 : 0, 0, 0]);
    if (o.cover) lathe(0, o.cover, .013, o.coverMat);
    if (o.hairs) {
      // Dark hairs on the hairy, down on everyone else. Each one tapers and bends
      const dark = o.hairs === true, n = dark ? 420 : 320, geo = new THREE.CylinderGeometry(.00002, dark ? .00016 : .00007, 1, 4, 4), bp = geo.attributes.position; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i) + .5; bp.setXYZ(i, bp.getX(i) + y * y * .0025, y, bp.getZ(i)); }
      const h = new THREE.InstancedMesh(geo, mat(dark ? '#1d130d' : '#6b4a33', { roughness: .6 }), n), q = new THREE.Object3D();
      for (let i = 0; i < n; i++) { const t = rnd(.95, .08), a = rnd(6.283), R = r(t) * (.995); q.position.set(Math.cos(a) * R, t * len, Math.sin(a) * R); q.quaternion.setFromUnitVectors(UP, V(Math.cos(a) + rnd(.3, -.3), 1.5 + rnd(1.2), Math.sin(a) + rnd(.3, -.3)).normalize()); q.scale.set(1, dark ? rnd(.015, .006) : rnd(.006, .003), 1); q.updateMatrix(); h.setMatrixAt(i, q.matrix); }
      g.add(h);
    }
    const z = { name, person: this, g, len, r, skin: !o.cloth, from: o.cover ? o.cover + .05 : 0, blood: TUNE.zoneBlood, itch: spotOf(name).itch, wide: o.wide || 1, deep: o.deep || 1, side: o.side || 0 };
    this.zones.push(z); return z;
  }

  build(L) {
    const s = L.sleeve, b = L.belly;
    this.torso = this.limb('back', .4, .125, .1, .022 + b, { cloth: this.top, wide: 1.3, deep: .92 });
    this.hips = this.limb('hips', .2, .1, .1, 0, { cloth: this.shorts }); this.neck = this.limb('neck', .07, .058, .052, 0);
    this.arms = []; this.legs = [];
    for (const side of [-1, 1]) {
      const n = side < 0 ? 'right' : 'left';
      const up = this.limb(n + ' upper arm', .27, .05, .038, .004, { side, cover: s, coverMat: this.sleeves });
      const lo = this.limb(n + ' forearm', .235, .039, .026, .005, { side, hairs: L.hairs || 'down' });
      const h = this.hand(side); this.arms.push({ side, up, lo, hand: h, pos: V(), swing: 0 });
      const th = this.limb(n + ' thigh', .42, .078, .056, .004, { side, cover: .72, coverMat: this.shorts });
      const sh = this.limb(n + ' calf', .4, .05, .034, .014, { side, hairs: L.hairs || 'down' });
      // The ankle is the thin end of the calf, a hair wider so it wins there
      const an = new THREE.Group(); an.position.y = .31; sh.g.add(an); this.zones.push({ ...sh, name: n + ' ankle', g: an, len: .09, r: t => sh.r(.775 + .225 * t) + .002, itch: spotOf('ankle').itch });
      const ft = this.limb(n + ' foot', .15, .036, .03, .004, { side });
      for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), this.skin); t.scale.set(.0095 - i * .0008, .02, .0095); t.position.set((i - 2) * .0135 * -side, .186 - i * .005, -.006); t.castShadow = true; ft.g.add(t); }
      this.legs.push({ side, th, sh, ft });
    }
    this.buildHead(L); this.dress();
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
  dress() {
    const add = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    const ring = (g, r, w, m, y, x = 0, z = 0) => { const o = add(g, new THREE.TorusGeometry(r, w, 10, 36), m, x, y, z); o.rotation.x = Math.PI / 2; return o; }, gold = () => mat('#e0a92e', { metalness: .85, roughness: .25 });
    if (this.def.look === 'uncle') { this.scarf = Props.scarf(); this.torso.g.add(this.scarf); ring(this.arms[1].lo.g, .031, .0035, gold(), .212); const face = add(this.arms[1].lo.g, new THREE.CylinderGeometry(.015, .015, .007, 20), gold(), 0, .212, .034); face.rotation.x = Math.PI / 2; }
    else if (this.def.look === 'auntie') {
      ring(this.arms[1].lo.g, .036, .0055, mat('#3fa876', { roughness: .15 }), .2); ring(this.arms[0].lo.g, .031, .002, gold(), .205); ring(this.arms[0].lo.g, .032, .002, gold(), .197);
      ring(this.neck.g, .06, .0026, gold(), .044).rotation.x = Math.PI / 2 + .25; add(this.torso.g, new THREE.SphereGeometry(.011, 16, 12), mat('#3fa876', { roughness: .15 }), 0, .43, .093).scale.z = .5;
      for (const s of [-1, 1]) add(this.head, new THREE.SphereGeometry(.0045, 12, 10), gold(), s * .082, -.018, .004);
    }
  }

  hand(side) {
    const g = new THREE.Group(); this.root.add(g);
    const part = (geo, x, y, z, sx, sy, sz, rz = 0) => { const m = new THREE.Mesh(geo, this.skin); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.z = rz; m.castShadow = true; g.add(m); return m; };
    const ball = new THREE.SphereGeometry(1, 18, 14), cap = new THREE.CapsuleGeometry(1, 3.6, 6, 12);
    part(ball, 0, .045, 0, .04, .052, .017); const tipped = Skin.blush(cap.clone(), () => [.3, 0, 0]);
    [[-.028, .068], [-.0095, .078], [.0095, .074], [.027, .06]].forEach(([x, l]) => { part(cap, x, .09 + l * .22, .001, .0088, l * .1, .0085); part(tipped, x * 1.05, .092 + l * .62, .004, .0078, l * .09, .0076); });
    part(cap, side * .043, .05, .008, .0098, .0098, .0098, -side * .6); return g;
  }

  buildHead(L) {
    const g = new THREE.Group(); this.root.add(g); this.head = g;
    const shape = (gr, f) => { const q = new THREE.SphereGeometry(1, 48, 36), p = q.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const jaw = y < 0 ? 1 + y * .27 : 1; z *= z > 0 ? 1 - .1 * Math.max(0, z - .6) : 1.06; p.setXYZ(i, x * .078 * jaw * gr, y * .112 * gr, z * .092 * (y < 0 ? 1 + y * .1 : 1) * gr); } if (f) { const ix = q.index.array, o = []; for (let i = 0; i < ix.length; i += 3) { let ok = true; for (let j = 0; j < 3; j++) { const v = ix[i + j]; if (!f(p.getX(v) / .078, p.getY(v) / .112, p.getZ(v) / .092)) ok = false; } if (ok) o.push(ix[i], ix[i + 1], ix[i + 2]); } q.setIndex(o); } q.computeVertexNormals(); return q; };
    let into = g; const put = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; into.add(o); return o; };
    const ball = new THREE.SphereGeometry(1, 20, 16), white = mat('#f7f2ea', { roughness: .15 }), dk = mat('#1b100b', { roughness: .1 }), hairM = mat(L.hair === 'bald' ? '#b9b4ab' : L.hair === 'perm' ? '#54231c' : '#15110f', { roughness: .8, side: THREE.DoubleSide });
    // Cheeks, eye sockets and beard, in head heights and widths
    const spot = (x, y, z, X, Y, Z, w) => Math.exp(-((x - X) ** 2 + (y - Y) ** 2 + (z - Z) ** 2) / w), rosy = Skin.blush(ball.clone(), () => [.24, 0, 0]), socket = Skin.blush(ball.clone(), () => [.12, .22, 0]);
    put(Skin.blush(shape(1), (x, y, z) => { const a = Math.abs(x) / .078, b = y / .112, c = z / .092; return [.5 * spot(a, b, c, .6, -.22, .75, .09) + .15 * spot(a, b, c, 0, -.7, .7, .1), .4 * spot(a, b, c, .38, .1, .9, .025) + .12 * spot(a, b, c, 0, -.62, .8, .03), L.stubble * smooth(clamp((-.3 - b) / .25, 0, 1)) * smooth(clamp((c + .1) / .4, 0, 1))]; }), this.skin, 0, 0, 0);
    put(rosy, this.skin, 0, -.018, .092, .0165, .013, .015); put(ball, this.skin, 0, .004, .086, .009, .026, .011); for (const s of [-1, 1]) put(rosy, this.skin, s * .012, -.021, .088, .009, .008, .009);
    this.lids = [];
    for (const s of [-1, 1]) {
      put(ball, white, s * .029, .016, .071, .0145, .0105, .012); put(ball, dk, s * .028, .015, .0805, .0058, .0062, .0035);
      this.lids.push(put(socket, this.skin, s * .029, .0235, .0715, .0165, .0085, .0135)); put(socket, this.skin, s * .029, .006, .071, .015, .004, .0115);
      const br = put(ball, hairM, s * .031, .04, .079, .018, .0032, .005); br.rotation.z = -s * .12; (this.brows ||= []).push(br);
      const ear = put(Skin.blush(new THREE.TorusGeometry(.014, .0055, 10, 20), () => [.4, 0, 0]), this.skin, s * .079, .003, -.004, .85, 1.35, 1); ear.rotation.y = s * 1.25; put(rosy, this.skin, s * .076, .003, -.004, .005, .016, .011);
    }
    const lip = mat(L.lips || '#96493c', { roughness: .5 }); this.mouth = put(ball, lip, 0, -.052, .08, .022, .0042, .008); put(ball, L.lips ? lip : mat('#a85a49'), 0, -.058, .079, .017, .0045, .008);
    into = this.outfits[0].hair; g.add(into);
    const fringe = (n, x, y, z, w) => { for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) / ((n - 1) / 2), f = put(ball, hairM, u * x, y - u * u * .004, z - u * u * .026, w, .021, .008); f.rotation.set(-.35, u * .8, 0); } };
    if (L.hair === 'bald') {
      put(shape(1.05, (x, y, z) => y < .52 && y > -.35 && z < .18 && !(Math.abs(x) > .7 && y < .15 && z > -.35)), hairM, 0, 0, 0);
      const strand = mat('#4b443d', { roughness: .6 }); // combed across the top
      for (let i = 0; i < 9; i++) { const z = .036 - i * .0105, q = Math.sqrt(1 - (z / .097) ** 2), p = []; for (let k = 0; k <= 12; k++) { const a = lerp(.42, 2.75, k / 12); p.push(V(Math.cos(a) * .0795 * q, Math.sin(a) * .1145 * q, z + Math.sin(k * .5 + i) * .0022)); } put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 24, .0026, 5), strand, 0, 0, 0); }
      for (const s of [-1, 1]) put(ball, hairM, s * .012, -.0405, .087, .0145, .0042, .005).rotation.z = -s * .28; // moustache
    }
    if (L.hair === 'crew') {
      put(shape(1.025, (x, y, z) => y > (z > .3 ? .56 : z > -.1 ? .22 : -.35)), mat('#1d1917', { roughness: 1, side: THREE.DoubleSide }), 0, 0, 0);
      const f = mat('#15161a', { roughness: .3 }); for (const s of [-1, 1]) { const q = put(new THREE.TorusGeometry(.0205, .0032, 8, 4), f, s * .029, .014, .096, 1.12, .92); q.geometry.rotateZ(Math.PI / 4); const a = put(new THREE.CylinderGeometry(.0024, .0024, .1, 6), f, s * .068, .018, .047); a.rotation.x = Math.PI / 2; a.rotation.z = s * .35; } put(new THREE.CylinderGeometry(.0026, .0026, .018, 6), f, 0, .018, .097).rotation.z = Math.PI / 2;
    }
    if (L.hair === 'perm') for (let i = 0; i < 420; i++) { const v = V(rnd(1, -1), rnd(1, -.45), rnd(1, -1)).normalize(); if (v.z > .25 && v.y < .55 || Math.abs(v.x) > .8 && v.z > -.1 && v.y < .2) continue; const r = rnd(.024, .016); put(ball, hairM, v.x * .087, v.y * .122 + .004, v.z * .1, r, r, r); }
    if (this.def.or && LOOKS[this.def.or.look].hair === 'ponytail') {
      into = this.outfits[1].hair; g.add(into); const tie = mat('#f0567d', { roughness: .5 });
      put(shape(1.08, (x, y, z) => y > (z > .35 ? .5 : z > -.15 ? .2 : -.5)), hairM, 0, .003, 0);
      fringe(9, .054, .064, .082, .0105);
      // One tail, tied high at the back, clear of the ears, which can be bitten
      put(new THREE.TorusGeometry(.017, .008, 10, 20), tie, 0, .072, -.092).rotation.x = -.75;
      const tail = new THREE.CatmullRomCurve3([V(0, .066, -.082), V(0, .088, -.122), V(0, .062, -.158), V(0, .002, -.166), V(0, -.06, -.15), V(0, -.1, -.138)]);
      for (let i = 0; i <= 22; i++) { const k = i / 22, p = tail.getPoint(k), r = .013 + .017 * Math.sin(Math.PI * Math.min(1, k * .8 + .12)) - .009 * k; put(ball, hairM, p.x, p.y, p.z, r * 1.1, r, r); }
    }
    into = g;
    if (L.glasses) { const f = mat('#2a2320', { roughness: .3 }); for (const s of [-1, 1]) { put(new THREE.TorusGeometry(.021, .0019, 8, 28), f, s * .029, .014, .095); const a = put(new THREE.CylinderGeometry(.0016, .0016, .1, 6), f, s * .067, .018, .046); a.rotation.x = Math.PI / 2; a.rotation.z = s * .35; } put(new THREE.CylinderGeometry(.0017, .0017, .017, 6), f, 0, .017, .096).rotation.z = Math.PI / 2; }
    // Head as a bite zone
    const hz = { name: 'cheek', person: this, g, len: .07, r: () => .083, off: -.04, skin: true, from: 0, blood: TUNE.zoneBlood, itch: spotOf('cheek').itch, wide: .95, deep: 1.08, side: 0 }; this.zones.push(hz);
    // Small, risky spots that stick out of it
    const knob = (name, r, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); g.add(o); this.zones.push({ name, person: this, g: o, len: .001, r: () => r, skin: true, from: 0, blood: TUNE.zoneBlood, itch: spotOf(name).itch, wide: 1, deep: 1, side: 0 }); };
    knob('nose', .018, 0, -.016, .092); for (const s of [-1, 1]) knob(s < 0 ? 'right ear' : 'left ear', .021, s * .08, .003, -.004);
  }

  reset() {
    this.wear(pick(this.outfits)); const s = this.def.seat; this.pos = V(s.x, 0, s.z); this.yaw = s.yaw; this.st = 0; this.mode = 'sit';
    this.sus = 0; this.heard = V(); this.heardAgo = 99; this.attack = null; this.cool = 0; this.walk = 0; this.look_ = V(0, 0, 0); this.t = rnd(9); this.said = -9; this.lean = V(); this.weapon = null; this.golden = null; this.hunt = null; this.aim = null; this.cock = 0; this.empty = false; this.huntT = 0; this.errand = null; this.bend = 0; this.state = 'calm';
    for (const z of this.zones) { z.blood = TUNE.zoneBlood; z.welts?.forEach(w => w.removeFromParent()); z.welts = []; }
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
    const k = this.k, s = smooth(this.st), R = this.root, t = this.t, A = this.attack; R.position.copy(this.pos); R.rotation.y = this.yaw; R.updateMatrixWorld(true);
    const m = G && G.mosquito, seatY = (this.def.seat.y + .085) / k, boy = this.def.look === 'boy', uncle = this.def.look === 'uncle';
    const bend = this.bend, py = lerp(lerp(seatY, .9, s), .42, bend) + Math.abs(Math.sin(this.walk)) * .012 * s, breath = Math.sin(t * 1.7) * .004;
    // Lean toward the thing being swatted
    let want = V(); if (A) { const l = this.local(A.target); l.y = 0; if (l.length() > .3) want.copy(l).normalize().multiplyScalar(.24 * smooth(clamp(A.t / A.wind, 0, 1))); } this.lean.lerp(want, 1 - Math.exp(-dt * 12));
    const lean0 = lerp(lerp(uncle ? -.2 : boy ? .2 : .1, .03, s), .8, bend), pel = V(0, py, 0), up = V(this.lean.x, 1, lean0 + this.lean.z).normalize(), at = (h, x = 0, z = 0) => pel.clone().addScaledVector(up, h).add(V(x, 0, z));
    this.place(this.hips, V(-.075, py, 0), V(1, 0, 0)); this.hips.g.position.x = -.1; this.place(this.torso, at(.04), up); this.torso.g.scale.setScalar(1 + breath); const nb = at(.5); this.place(this.neck, nb, V(up.x, 1, up.z + .1).normalize()); this.chestY = nb.y - .1;
    // Legs
    for (const L of this.legs) {
      const x = L.side * .092, hip = V(x, py - .01, .01), ph = this.walk + (L.side > 0 ? Math.PI : 0), mv = Math.min(1, this.moving / .4 || 0) * s;
      const an = V(x + L.side * lerp(.03, .01, s), .055 + Math.max(0, Math.cos(ph)) * .07 * mv, lerp(boy ? .3 : .4, 0, s) + Math.sin(ph) * .17 * mv); if (boy && !this.st) an.y += Math.max(0, Math.sin(t * 6)) * .012 * (L.side > 0);
      const up1 = uncle && L.side > 0 ? 1 - smooth(clamp(this.st * 2.5, 0, 1)) : 0; if (up1) an.lerp(V(.17, seatY + .02, .27), up1); // one leg up on the seat
      const [kn, an2] = ik(hip, an, .42, .4, V(L.side * (.12 + up1 * .5), .5 + up1, 1)); this.place(L.th, hip, kn.clone().sub(hip).normalize()); this.place(L.sh, kn, an2.clone().sub(kn).normalize()); this.place(L.ft, an2.clone().add(V(0, -.018, -.03)), V(L.side * .15, -.04, 1).normalize());
    }
    // Arms
    const doze = this.golden?.kind === 'doze', calmProp = !doze && !A && this.st < .3 && this.sus < 55; this.prop.visible = calmProp; if (this.scarf) this.scarf.visible = this.weapon !== 'towel';
    for (const a of this.arms) {
      const sh = at(.455, 0, 0).add(V(a.side * .168, 0, 0)), swing = Math.sin(this.walk + (a.side > 0 ? 0 : Math.PI)) * .14 * s * Math.min(1, this.moving || 0);
      let w = V(a.side * .25, py - .02, .04 + swing).lerp(uncle ? a.side > 0 ? V(.24, seatY + .4, .3) : V(-.17, seatY + (calmProp ? .3 : .12), .3) : boy ? V(a.side * .085, seatY + .22, .33) : a.side > 0 ? V(.06, seatY + .36, .3) : V(-.13, seatY + .27, .25), 1 - s), n = V(0, -1, 0), pole = V(a.side, -.7, -.35), rate = 9;
      if (!uncle && !this.st && calmProp) { n = V(-a.side * .8, 0, -.5); w.y += Math.sin(t * 9 + a.side) * .003; }
      if (this.mode === 'hunt' && !A) { w = V(a.side * .22, py + .25 + Math.sin(t * 2 + a.side) * .03, .3); n = V(-a.side, 0, .2); }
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
      const [el, wr] = ik(sh, a.now, .27, .235, pole), fd = wr.clone().sub(el).normalize(); this.place(a.up, sh, el.clone().sub(sh).normalize()); this.place(a.lo, el, fd);
      a.n = (a.n || n.clone()).lerp(n, 1 - Math.exp(-dt * 14)); const z = a.n.clone().addScaledVector(fd, -a.n.dot(fd)); if (z.lengthSq() < 1e-4) z.set(0, 0, 1); z.normalize(); const x = fd.clone().cross(z); a.hand.position.copy(wr); a.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, fd, z));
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
    this.head.position.copy(nb).add(V(up.x * .1, .15, .035 + up.z * .1)); this.head.rotation.set(this.look_.x, this.look_.y, 0, 'YXZ');
    const cross = clamp((this.sus - 35) / 50, 0, 1), blink = doze || Math.sin(t * 1.3) > .992 || Math.sin(t * .77 + 1) > .995; this.lids.forEach(l => { l.position.y = blink ? .016 : .0235; l.scale.y = blink ? .0125 : .0085; }); this.brows.forEach((b, i) => { const sd = i ? 1 : -1; b.rotation.z = lerp(-sd * .12, sd * .45, cross); b.position.y = .04 - cross * .006; }); this.mouth.scale.y = .0042 + (this.talk > 0 ? Math.abs(Math.sin(t * 14)) * .008 : 0); this.talk -= dt;
    R.updateMatrixWorld(true);
  }
  place(z, p, dir) { z.g.position.copy(p); z.g.quaternion.setFromUnitVectors(UP, dir); }

  welt(zone, local, n) {
    const w = new THREE.Mesh(new THREE.SphereGeometry(.0075, 28, 16), mat('#c8493c', { roughness: .45, transparent: true, opacity: .85 })); w.scale.set(1, .32, 1); w.position.copy(local); w.quaternion.setFromUnitVectors(UP, n); zone.g.add(w); (zone.welts ||= []).push(w); return w;
  }
}

// Nearest surface point of a zone to a world point: {d (metres), t, n (local normal), p (local point)}
function zoneProbe(z, w) {
  const l = z.g.worldToLocal(w.clone()), k = z.person.k, off = z.off || 0, y = clamp(l.y - off, 0, z.len), t = y / z.len, q = V(l.x / z.wide, l.y - off - y, l.z / z.deep), L = q.length() || 1e-5; q.divideScalar(L);
  const p = V(q.x * z.r(t) * z.wide, y + off + q.y * z.r(t), q.z * z.r(t) * z.deep), n = V(q.x / z.wide, q.y, q.z / z.deep).normalize(), inside = L < z.r(t);
  return { zone: z, d: l.distanceTo(p) * k * (inside ? -1 : 1), t, n, p };
}
