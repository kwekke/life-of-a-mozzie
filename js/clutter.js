// The stuff that makes the room lived in. Everything static is painted into a couple of
// shared meshes, so a hundred small objects cost the phone only a few draw calls.
function furnish({ scene, solid, blob, pic, updates }) {
  const parts = { matte: [], shiny: [] }, H = Math.PI / 2, dummy = new THREE.Object3D();
  const put = (geo, c, x, y, z, o = {}) => {
    dummy.position.set(x, y, z); dummy.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); dummy.scale.set(...(o.s || [1, 1, 1])); dummy.updateMatrix();
    geo.applyMatrix4(dummy.matrix); (o.to || parts[o.shiny ? 'shiny' : 'matte']).push([geo, new THREE.Color(c)]);
  };
  const box = (w, h, d, c, x, y, z, o) => put(new THREE.BoxGeometry(w, h, d), c, x, y, z, o);
  const cyl = (r1, r2, h, c, x, y, z, o = {}) => put(new THREE.CylinderGeometry(r1, r2, h, o.n || 16), c, x, y, z, o);
  const ball = (r, c, x, y, z, o = {}) => put(new THREE.SphereGeometry(r, o.n || 14, 10), c, x, y, z, o);
  const ring = (r, t, c, x, y, z, o = {}) => put(new THREE.TorusGeometry(r, t, 6, o.n || 24, o.arc || Math.PI * 2), c, x, y, z, o);
  const merge = (list, m, shadow = true) => {
    const P = [], N = [], C = [], I = []; let at = 0;
    for (const [g, c] of list) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); } for (const i of g.index.array) I.push(i + at); at += p.count; g.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = shadow; scene.add(o); return o;
  };
  const painted = (o = {}) => mat('#fff', { vertexColors: true, ...o });
  const wood = '#8a5a34', pale = '#c79a63', red = '#b3231f', gold = '#e0a92e', white = '#f2efe6', ink = '#1d1c20';
  // A row of books along x, or along z when turned
  const books = (x, y, z, n, along, d = .16) => { const cs = ['#d8433a', '#2f79b9', '#f0b429', '#3f8f5a', '#efe8da', '#7a4c93', '#e98a2b']; let p = 0; for (let i = 0; i < n; i++) { const t = .018 + (i * 7 % 5) * .005, h = .17 + (i * 5 % 4) * .018; along === 'x' ? box(t, h, d, cs[i % 7], x + p + t / 2, y + h / 2, z) : box(d, h, t, cs[i % 7], x, y + h / 2, z + p + t / 2); p += t + .002; } };

  // Rug
  const rug = new THREE.Mesh(new THREE.BoxGeometry(2.3, .008, 1.5), mat('#fff', { map: TEX.rug(), roughness: .98 })); rug.position.set(.25, .005, -.35); rug.receiveShadow = true; scene.add(rug);

  // Fridge, covered in magnets
  box(.6, 1.62, .54, '#dfe3e2', .39, .83, 2.21, { shiny: true }); box(.6, .012, .55, '#8f9594', .39, 1.13, 2.205); for (const y of [.92, 1.3]) box(.025, .26, .03, '#9aa09f', .65, y, 1.915, { shiny: true });
  pic(TEX.fridge(), .5, 1.5, .35, .85, 1.952, Math.PI, null);
  box(.3, .2, .24, '#c9a06a', .3, 1.74, 2.25); box(.302, .03, .05, '#e8d9b0', .3, 1.8, 2.25); cyl(.09, .09, .16, red, .56, 1.72, 2.25, { shiny: true }); cyl(.093, .093, .02, gold, .56, 1.81, 2.25, { shiny: true });
  solid(.09, .69, 0, 1.64, 1.9, 2.5); solid(.15, .65, 1.64, 1.84, 2.13, 2.37); blob(.39, 2.2, 1, 1);

  // Steel door of the household shelter
  box(.8, 2.0, .03, '#c4cac6', 2.55, 1.02, 2.488); box(.68, 1.88, .03, '#e6eae5', 2.55, 1.0, 2.472, { shiny: true });
  for (const y of [.55, 1.45]) { box(.16, .035, .03, '#7c8583', 2.29, y, 2.445, { rz: .5, shiny: true }); cyl(.025, .025, .04, '#7c8583', 2.24, y - .02, 2.45, { rx: H, shiny: true }); }
  pic(TEX.shelter(), .3, .2, 2.6, 1.6, 2.452, Math.PI, null);

  // Family altar under the aircon
  box(.42, .9, .72, '#7c1d17', 2.79, .45, 1.08); box(.46, .035, .78, '#9c2a1f', 2.77, .915, 1.08, { shiny: true }); for (const z of [.9, 1.26]) { box(.012, .6, .3, '#a8352a', 2.575, .45, z); ball(.014, gold, 2.565, .5, z + (z < 1 ? .11 : -.11), { shiny: true }); }
  box(.03, .72, .62, '#8e1f18', 2.97, 1.29, 1.08); for (const z of [.76, 1.4]) box(.05, .76, .03, gold, 2.96, 1.31, z, { shiny: true }); box(.06, .04, .7, gold, 2.96, 1.68, 1.08, { shiny: true });
  pic(TEX.altar(), .5, .56, 2.95, 1.31, 1.08, -H, null);
  cyl(.06, .045, .07, gold, 2.75, .967, 1.08, { shiny: true }); cyl(.052, .052, .004, '#b9b0a2', 2.75, 1.003, 1.08); for (const k of [-1, 0, 1]) { cyl(.0018, .0018, .15, '#c0392b', 2.75, 1.07, 1.08 + k * .018, { n: 5, rx: k * .08 }); ball(.003, '#ff8a3c', 2.75, 1.146, 1.08 + k * .024, { n: 6 }); }
  for (const s of [-1, 1]) { cyl(.05, .035, .02, white, 2.74, .945, 1.08 + s * .17); [[0, 0, 0], [.03, 0, .02], [-.03, 0, .02], [0, .036, .012]].forEach(([a, b, c]) => ball(.024, '#ee7d1b', 2.74 + c, .975 + b, 1.08 + s * .17 + a)); }
  const lampG = []; for (const s of [-1, 1]) { cyl(.025, .032, .05, gold, 2.8, .957, 1.08 + s * .3, { shiny: true }); ball(.03, '#fff', 2.8, 1.01, 1.08 + s * .3, { to: lampG, s: [1, 1.35, 1] }); }
  merge(lampG, new THREE.MeshStandardMaterial({ color: '#ff4a30', emissive: '#ff2a12', emissiveIntensity: 1.6 }), false);
  solid(2.54, 3, 0, .935, .69, 1.47); solid(2.66, 2.86, .93, 1.05, .82, 1.34); blob(2.7, 1.08, 1, 1.2);

  // Display cabinet in the corner by the door
  box(.36, .7, .86, wood, -2.81, .35, 1.88); box(.02, 1.2, .86, '#5f3a20', -2.98, 1.3, 1.88); for (const z of [1.46, 2.3]) box(.34, 1.2, .025, wood, -2.82, 1.3, z); for (const y of [.71, 1.1, 1.5, 1.9]) box(.36, .025, .87, wood, -2.81, y, 1.88);
  for (const z of [1.67, 2.09]) { box(.012, .58, .38, '#9b683e', -2.625, .36, z); ball(.014, gold, -2.612, .4, z + (z < 1.8 ? .15 : -.15), { shiny: true }); }
  [[1.58, .16], [1.74, .2], [1.9, .14]].forEach(([z, h]) => { box(.07, .03, .07, ink, -2.8, .74, z); cyl(.008, .012, h * .5, gold, -2.8, .755 + h * .25, z, { shiny: true, n: 8 }); cyl(.04, .015, h * .5, gold, -2.8, .755 + h * .75, z, { shiny: true }); for (const s of [-1, 1]) ring(.02, .004, gold, -2.8, .76 + h * .78, z + s * .045, { ry: H, shiny: true, n: 12 }); });
  books(-2.82, .723, 2.02, 9, 'z'); books(-2.82, 1.113, 1.5, 14, 'z');
  cyl(.055, .035, .13, '#2c6fa8', -2.8, 1.18, 2.0, { shiny: true }); cyl(.025, .05, .06, '#2c6fa8', -2.8, 1.275, 2.0, { shiny: true }); // vase
  cyl(.05, .05, .15, '#d9b441', -2.8, 1.19, 2.18, { shiny: true }); cyl(.052, .052, .015, red, -2.8, 1.27, 2.18, { shiny: true });
  for (const z of [1.6, 1.86, 2.12]) { cyl(.1, .1, .012, white, -2.92, 1.61, z, { rz: H - .2, shiny: true, n: 24 }); ring(.082, .004, '#2c6fa8', -2.911, 1.612, z, { ry: H, rz: 0, shiny: true }); }
  for (const z of [1.7, 1.78, 1.98]) { cyl(.024, .018, .045, '#5c8f73', -2.74, 1.535, z, { shiny: true, n: 12 }); }
  box(.28, .16, .36, '#b98a55', -2.81, 1.99, 1.7); box(.24, .1, .3, '#d6d0c4', -2.81, 1.96, 2.1);
  solid(-3, -2.62, 0, 1.92, 1.44, 2.32); solid(-2.96, -2.66, 1.9, 2.08, 1.5, 2.26); blob(-2.75, 1.88, .9, 1.3);

  // Low shelf under the window with school books, toys and the fish tank
  for (const y of [.02, .3, .6]) box(1.2, .025, .3, pale, -1.2, y, -2.33); for (const x of [-1.8, -1.2, -.6]) box(.025, .6, .3, pale, x, .3, -2.33);
  books(-1.77, .313, -2.32, 18, 'x'); books(-1.15, .033, -2.32, 12, 'x'); box(.42, .2, .24, '#4aa3c7', -1.5, .135, -2.31); box(.43, .025, .25, '#2f7fa3', -1.5, .245, -2.31);
  ball(.075, '#8d5b36', -.95, .39, -2.3); ball(.055, '#8d5b36', -.95, .505, -2.29); for (const s of [-1, 1]) { ball(.022, '#6e4425', -.95 + s * .042, .55, -2.3); ball(.028, '#6e4425', -.95 + s * .07, .35, -2.23); } ball(.02, '#e7c79a', -.95, .495, -2.238); // bear, watching
  for (const [x, c] of [[-.76, '#d8342c'], [-.68, '#f0b429']]) { box(.06, .035, .11, c, x, .345, -2.27); box(.05, .03, .055, '#22303a', x, .375, -2.275); }
  solid(-1.82, -.58, 0, .615, -2.5, -2.17); blob(-1.2, -2.3, 1.6, .7);
  // Fish tank
  const tx = -1.42, ty = .615, tz = -2.33; box(.56, .012, .26, ink, tx, ty + .006, tz); box(.54, .03, .24, '#d8b98a', tx, ty + .027, tz); box(.57, .035, .27, ink, tx, ty + .3, tz);
  for (let i = 0; i < 9; i++) box(.012, .09 + (i * 5 % 4) * .03, .003, i % 2 ? '#3f9a4c' : '#6dbb58', tx - .23 + (i * 3 % 9) * .055, ty + .09 + (i * 5 % 4) * .015, tz - .06 + (i % 3) * .05, { rz: Math.sin(i) * .25, ry: i }); box(.54, .26, .008, '#1b6f9c', tx, ty + .155, tz - .12); ball(.04, '#7d7a75', tx + .12, ty + .05, tz, { s: [1.3, .8, 1] });
  const water = new THREE.Mesh(new THREE.BoxGeometry(.54, .24, .24), new THREE.MeshBasicMaterial({ color: '#2f9fd0', transparent: true, opacity: .16, depthWrite: false })); water.position.set(tx, ty + .155, tz); scene.add(water);
  const fg = new THREE.SphereGeometry(1, 10, 8); fg.scale(.024, .013, .007); const fp = fg.attributes.position; for (let i = 0; i < fp.count; i++) if (fp.getX(i) < -.016) { fp.setX(i, fp.getX(i) - .012); fp.setY(i, fp.getY(i) * 3); }
  const fish = new THREE.InstancedMesh(fg, mat('#fff', { emissive: '#ffffff', emissiveIntensity: .06, roughness: .4 }), 6); fish.frustumCulled = false; ['#ff7a1f', '#ff5a1a', '#ffc23d', '#f4f0e6', '#ff7a1f', '#e8362a'].forEach((c, i) => fish.setColorAt(i, new THREE.Color(c))); scene.add(fish);
  updates.push((dt, t) => { for (let i = 0; i < 6; i++) { const w = .35 + i * .06, a = t * w + i * 1.9; dummy.position.set(tx + Math.sin(a) * .2, ty + .1 + i * .022 + Math.sin(t * .7 + i) * .012, tz + Math.cos(a) * .075); dummy.rotation.set(0, Math.atan2(Math.sin(a) * .075, Math.cos(a) * .2) + Math.sin(t * 9 + i) * .12, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); fish.setMatrixAt(i, dummy.matrix); } fish.instanceMatrix.needsUpdate = true; });
  solid(tx - .285, tx + .285, ty, ty + .32, tz - .135, tz + .135);

  // Red, white and blue bag, newspapers for the karung guni man, school bag, football
  const bag = new THREE.Mesh(new THREE.BoxGeometry(.52, .36, .27), mat('#fff', { map: TEX.rwb(), roughness: .6 })); bag.position.set(1.32, .18, -2.31); bag.castShadow = bag.receiveShadow = true; scene.add(bag); for (const z of [-2.24, -2.38]) ring(.09, .007, '#26437a', 1.32, .36, z, { arc: Math.PI });
  for (let i = 0; i < 11; i++) box(.3, .02, .22, i % 3 ? '#dcd7ca' : '#c9c3b4', 1.8 + Math.sin(i * 3) * .006, .011 + i * .0205, -2.32 + Math.cos(i * 2) * .006); box(.012, .232, .232, '#d8433a', 1.8, .115, -2.32); box(.31, .232, .012, '#d8433a', 1.8, .115, -2.32);
  solid(1.05, 1.59, 0, .37, -2.46, -2.17); solid(1.64, 1.96, 0, .24, -2.44, -2.2); blob(1.5, -2.3, 1.4, .7);
  ball(.11, '#f3f1ea', .98, .11, -1.98, { n: 20 }); for (const [x, y, z] of [[0, 1, 0], [.8, .3, .5], [-.8, .3, .5], [0, .2, 1], [.6, -.5, .6], [-.5, -.5, .7], [0, .4, -.9]]) { const L = Math.hypot(x, y, z); ball(.034, ink, .98 + x / L * .083, .11 + y / L * .083, -1.98 + z / L * .083, { n: 8 }); } solid(.9, 1.06, 0, .19, -2.06, -1.9);
  box(.28, .34, .13, '#24519a', -.2, .18, -2.36, { rx: -.14 }); box(.2, .15, .05, '#e98a2b', -.2, .13, -2.27, { rx: -.14 }); ring(.035, .007, ink, -.2, .355, -2.39); solid(-.35, -.05, 0, .36, -2.5, -2.23);

  // On the TV console: lucky cat, router, tissue box, game console, remote
  const cz = .36, cx = 2.74, cy = .48; box(.09, .02, .11, red, cx, cy + .01, cz); ball(.05, gold, cx, cy + .065, cz, { shiny: true, s: [.9, 1.05, 1] }); ball(.042, gold, cx - .005, cy + .14, cz, { shiny: true, s: [.95, .9, 1.1] }); for (const s of [-1, 1]) { put(new THREE.ConeGeometry(.015, .03, 8), gold, cx, cy + .182, cz + s * .026, { shiny: true }); ball(.005, ink, cx - .042, cy + .145, cz + s * .017, { n: 8 }); ball(.018, gold, cx - .035, cy + .03, cz + s * .025, { shiny: true }); } ring(.034, .005, red, cx - .003, cy + .107, cz, { rx: H }); ball(.009, '#fff', cx - .04, cy + .1, cz, { n: 8 });
  const pawG = []; cyl(.011, .013, .07, gold, 0, .035, 0, { to: pawG, n: 10 }); ball(.016, gold, 0, .075, 0, { to: pawG }); const paw = merge(pawG, painted({ metalness: .35, roughness: .3 })); paw.position.set(cx - .01, cy + .095, cz - .052); updates.push((dt, t) => paw.rotation.z = .35 + Math.sin(t * 3.2) * .45);
  box(.12, .025, .18, ink, 2.72, .494, -1.24); for (const z of [-1.31, -1.17]) cyl(.004, .005, .15, ink, 2.77, .57, z, { n: 6 }); const ledG = []; for (let i = 0; i < 4; i++) box(.002, .005, .008, '#fff', 2.659, .497, -1.29 + i * .03, { to: ledG }); const led = merge(ledG, new THREE.MeshBasicMaterial({ color: '#4dff7a' }), false); updates.push((dt, t) => led.visible = Math.sin(t * 13) + Math.sin(t * 5.3) > -.8);
  box(.12, .07, .22, '#e58fb0', 2.62, .515, -.95); box(.05, .035, .06, '#fff', 2.62, .56, -.95, { rz: .3 }); box(.2, .045, .15, white, 2.63, .503, -.02, { shiny: true }); box(.045, .015, .15, ink, 2.58, .488, -.6, { ry: .3 });
  solid(2.67, 2.8, .48, .68, .29, .43);

  // More on the dining table: food cover, chilli sauce, tissue packet, thermos
  const cover = new THREE.Mesh(new THREE.SphereGeometry(.17, 24, 10, 0, Math.PI * 2, 0, H), mat('#e4577d', { wireframe: true })); cover.scale.y = .75; cover.position.set(1.36, .746, 2.08); scene.add(cover); ring(.17, .006, '#e4577d', 1.36, .75, 2.08, { rx: H }); ball(.013, '#e4577d', 1.36, .88, 2.08); cyl(.11, .07, .025, white, 1.36, .757, 2.08); for (let i = 0; i < 7; i++) ball(.026, i % 2 ? '#5b9a3c' : '#c98544', 1.36 + Math.cos(i * 2.2) * .05, .785, 2.08 + Math.sin(i * 2.2) * .05);
  solid(1.21, 1.51, .74, .87, 1.93, 2.23);
  cyl(.024, .026, .13, '#d32a1c', 1.62, .81, 2.22, { shiny: true }); cyl(.009, .02, .05, '#2f9a48', 1.62, .9, 2.22); box(.1, .022, .055, '#8fd0ee', 1.42, .757, 1.72, { ry: .4 }); cyl(.052, .056, .24, '#cf4f6b', .95, .865, 2.18, { shiny: true }); cyl(.035, .05, .05, white, .95, 1.005, 2.18); ring(.05, .008, white, .95, .87, 2.24, { ry: H });
  solid(.89, 1.01, .74, 1.03, 2.12, 2.24);

  // By the gate: doormat, slippers, umbrella, hooks, kick scooter
  box(.72, .012, .42, '#6d5a45', -1.7, .008, 2.1); box(.62, .013, .32, '#8a745a', -1.7, .009, 2.1);
  for (const [x, z, c, a] of [[-1.3, 1.72, '#2f79b9', .3], [-1.18, 1.76, '#2f79b9', .1], [-2.12, 1.62, '#e4577d', -.4], [-2.0, 1.66, '#e4577d', -.2]]) { cyl(.045, .045, .018, c, x, .01, z, { s: [1, 1, 2.5], ry: a }); ring(.034, .007, white, x, .018, z - .02, { ry: a, arc: Math.PI }); }
  cyl(.028, .012, .72, '#26437a', -1.08, .38, 2.42, { rx: .12, n: 10 }); ring(.035, .008, wood, -1.045, .75, 2.46, { arc: Math.PI });
  box(.62, .05, .02, wood, -.36, 1.78, 2.485); for (const x of [-.58, -.43, -.28, -.13]) cyl(.006, .006, .05, '#a9afae', x, 1.77, 2.455, { rx: H, n: 8, shiny: true });
  box(.24, .3, .035, '#ddcfae', -.55, 1.42, 2.455); for (const s of [-1, 1]) cyl(.005, .005, .22, '#ddcfae', -.55 + s * .035, 1.67, 2.45, { rz: s * .28, n: 6 }); box(.12, .1, .004, red, -.55, 1.42, 2.435);
  ball(.085, '#24519a', -.28, 1.7, 2.42, { s: [1, .75, .6] }); box(.12, .008, .08, '#24519a', -.28, 1.66, 2.35); ring(.016, .002, gold, -.13, 1.73, 2.43, { shiny: true }); for (const s of [-1, 1]) box(.012, .05, .003, '#c8b04a', -.13 + s * .008, 1.69, 2.43, { rz: s * .2, shiny: true }); solid(-.68, -.42, 1.26, 1.58, 2.43, 2.5);
  const sz = 1.98; box(.42, .025, .1, '#3aa67a', -.52, .09, sz); for (const x of [-.8, -.27]) cyl(.05, .05, .03, ink, x, .05, sz, { rx: H }); cyl(.013, .013, .72, '#cfd3d4', -.775, .43, sz, { rz: .06, shiny: true }); cyl(.012, .012, .34, ink, -.8, .79, sz, { rx: H }); solid(-.86, -.22, 0, .105, sz - .05, sz + .05); solid(-.82, -.75, .1, .8, sz - .03, sz + .03); blob(-.52, sz, .8, .35);

  // Walls: lucky character, graduation photo, height chart, radio shelf
  pic(TEX.fu(), .34, .34, -2.985, 1.72, -1.5, H, null); pic(TEX.grad(), .34, .44, -2.98, 1.66, .5, H, mat('#5f3a20'));
  pic(TEX.height(), .16, 1.1, 2.985, 1.0, 1.72, -H, null);
  box(.2, .022, .62, wood, 2.9, 1.62, 2.06); for (const z of [1.84, 2.28]) box(.16, .1, .015, wood, 2.91, 1.56, z); box(.09, .14, .24, '#a8482f', 2.9, 1.7, 1.93); cyl(.045, .045, .01, '#e6d8b8', 2.85, 1.7, 1.87, { rz: H }); box(.004, .05, .09, '#e6d8b8', 2.853, 1.72, 1.98); cyl(.003, .003, .22, '#cfd3d4', 2.92, 1.86, 2.0, { rx: .3, n: 6 });
  cyl(.055, .055, .12, '#d9b441', 2.89, 1.69, 2.14, { shiny: true }); cyl(.057, .057, .015, red, 2.89, 1.757, 2.14); cyl(.04, .03, .06, '#a9502f', 2.89, 1.66, 2.28); for (let i = 0; i < 7; i++) ball(.03, '#4f9a4c', 2.89 + Math.cos(i * 2.4) * .03, 1.72 + (i % 3) * .02, 2.28 + Math.sin(i * 2.4) * .03, { n: 6, s: [.5, 1, .5] });
  solid(2.8, 3, 1.52, 1.8, 1.75, 2.37);

  // Second cushion and a folded blanket on the sofa
  box(.3, .05, .42, '#d98a9b', -2.47, .45, .22); box(.3, .035, .42, '#e9b3bd', -2.47, .49, .22); solid(-2.62, -2.32, .42, .51, .01, .43);

  // Laundry on the pole outside the window
  cyl(.014, .014, 3.6, '#c9a55c', 0, 2.08, -3.1, { rz: H, n: 8 }); const wash = [];
  const tee = (x, c, k) => { const s = new THREE.Shape([[-.09, 0], [-.24, -.08], [-.2, -.2], [-.14, -.17], [-.14, -.5], [.14, -.5], [.14, -.17], [.2, -.2], [.24, -.08], [.09, 0], [0, -.04]].map(p => new THREE.Vector2(p[0] * k, p[1] * k))); const g = new THREE.ShapeGeometry(s); put(g, c, x, 0, 0, { to: wash }); };
  tee(-1.35, '#f0b429', .85); tee(-.85, '#f2efe6', 1.1); tee(1.3, '#5fa8c9', 1); const flat = (w, h, c, x) => put(new THREE.PlaneGeometry(w, h), c, x, -h / 2, 0, { to: wash }); flat(.38, .62, '#e96f5b', .78); flat(.38, .06, '#fff1e4', .78); flat(.11, .24, '#2f6d68', -.42); flat(.11, .24, '#2f6d68', -.28);
  const line = merge(wash, painted({ side: THREE.DoubleSide, roughness: .95 }), false); line.position.set(0, 2.07, -3.1); updates.push((dt, t) => line.rotation.x = Math.sin(t * .9) * .05 + Math.sin(t * 2.1) * .02);

  merge(parts.matte, painted({ roughness: .8 })); merge(parts.shiny, painted({ metalness: .2, roughness: .3 }));
}

Object.assign(TEX, {
  rug: () => canvasTex(512, 340, (g, w, h) => {
    g.fillStyle = '#8f3b35'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8cf9b'; g.lineWidth = 6; g.strokeRect(16, 16, w - 32, h - 32); g.fillStyle = '#2f5a62'; g.fillRect(34, 34, w - 68, h - 68); g.lineWidth = 3; g.strokeRect(46, 46, w - 92, h - 92);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const x = 90 + i * 66, y = 88 + j * 82; g.fillStyle = (i + j) % 2 ? '#d9843f' : '#e8cf9b'; g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x + 24, y); g.lineTo(x, y + 26); g.lineTo(x - 24, y); g.fill(); g.fillStyle = '#8f3b35'; g.fillRect(x - 6, y - 6, 12, 12); }
    speckle(g, w, h, 5000, ['#000', '#fff'], .5, 1.4, .1);
  }),
  rwb: () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f1efe8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (const [c, o, t] of [['#c9302c', 0, 9], ['#2b4f9e', 13, 5]]) { g.globalAlpha = .75; g.fillStyle = c; g.fillRect(i * 32 + o, 0, t, h); g.fillRect(0, i * 32 + o, w, t); } g.globalAlpha = 1; }, [2, 1.4]),
  fu: () => canvasTex(256, 256, (g, w) => { g.clearRect(0, 0, w, w); g.translate(128, 128); g.save(); g.rotate(Math.PI / 4); g.fillStyle = '#c3202b'; g.fillRect(-88, -88, 176, 176); g.strokeStyle = '#f0c25a'; g.lineWidth = 6; g.strokeRect(-77, -77, 154, 154); g.restore(); g.fillStyle = '#f0c25a'; g.font = '700 112px "Noto Serif CJK SC","Songti SC",SimSun,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('福', 0, 4); }),
  altar: () => canvasTex(256, 288, (g, w, h) => { const s = g.createRadialGradient(128, 130, 10, 128, 130, 170); s.addColorStop(0, '#f6c14a'); s.addColorStop(1, '#a11d1a'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.strokeStyle = '#f0c25a'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#a11d1a'; g.font = '700 58px "Noto Serif CJK SC","Songti SC",SimSun,serif'; g.textAlign = 'center'; [...'平安'].forEach((c, i) => g.fillText(c, 128, 128 + i * 74)); }),
  shelter: () => canvasTex(300, 200, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c6b45'; g.fillRect(0, 0, w, 58); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 27px sans-serif'; g.fillText('HOUSEHOLD SHELTER', w / 2, 39, 276); g.fillStyle = '#333'; g.font = '20px sans-serif'; ['Do not drill or hack', 'the walls or this door.', '(Now it is a store room)'].forEach((s, i) => g.fillText(s, w / 2, 94 + i * 34)); }),
  height: () => canvasTex(96, 660, (g, w, h) => { g.fillStyle = '#ffe9a8'; g.fillRect(0, 0, w, h); g.fillStyle = '#7a4c22'; g.font = '700 20px sans-serif'; for (let i = 0; i <= 22; i++) { const y = h - 8 - i * 29; g.fillRect(0, y, i % 2 ? 16 : 30, 3); if (i % 2 === 0) g.fillText(45 + i * 5, 36, y + 8); } g.fillStyle = '#d8342c'; for (const y of [360, 270, 205]) g.fillRect(0, y, w, 4); }),
  grad: () => canvasTex(256, 330, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#6d87a8'); s.addColorStop(1, '#39485f'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#17171c'; g.beginPath(); g.ellipse(128, 330, 92, 130, 0, 0, 7); g.fill(); g.fillStyle = '#c3202b'; g.beginPath(); g.moveTo(92, 214); g.lineTo(128, 290); g.lineTo(164, 214); g.fill(); g.fillStyle = '#cf9a70'; g.beginPath(); g.ellipse(128, 152, 38, 48, 0, 0, 7); g.fill(); g.fillStyle = '#17171c'; g.fillRect(90, 98, 76, 26); g.beginPath(); g.moveTo(60, 98); g.lineTo(128, 74); g.lineTo(196, 98); g.lineTo(128, 120); g.fill(); g.strokeStyle = '#e0a92e'; g.lineWidth = 4; g.beginPath(); g.moveTo(182, 100); g.lineTo(186, 150); g.stroke(); g.strokeStyle = '#7d2f2a'; g.lineWidth = 3; g.beginPath(); g.arc(128, 164, 16, .3, 2.8); g.stroke(); g.fillStyle = '#17171c'; for (const x of [113, 143]) { g.beginPath(); g.arc(x, 146, 4, 0, 7); g.fill(); } }),
  // Transparent, so the fridge shows between the magnets
  fridge: () => canvasTex(340, 1020, (g, w, h) => {
    g.fillStyle = '#e1e5e4'; g.fillRect(0, 0, w, h); g.fillStyle = '#8f9594'; g.fillRect(0, 316, w, 8);
    const note = (x, y, a, bw, bh, c, f) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(4, 5, bw, bh); g.fillStyle = c; g.fillRect(0, 0, bw, bh); f && f(); g.restore(); };
    note(30, 60, -.05, 150, 110, '#fff', () => { g.strokeStyle = '#2f79b9'; g.lineWidth = 5; g.strokeRect(20, 40, 50, 55); g.strokeStyle = '#d8342c'; g.beginPath(); g.arc(112, 45, 13, 0, 7); g.moveTo(112, 58); g.lineTo(112, 84); g.lineTo(100, 102); g.moveTo(112, 84); g.lineTo(124, 102); g.moveTo(94, 68); g.lineTo(130, 68); g.stroke(); g.fillStyle = '#f0b429'; g.beginPath(); g.arc(20, 18, 11, 0, 7); g.fill(); });
    note(200, 90, .06, 110, 140, '#fdf0a6', () => { g.fillStyle = '#333'; g.font = '700 21px sans-serif'; ['Buy:', 'kopi', 'eggs', 'coil!!'].forEach((s, i) => g.fillText(s, 14, 32 + i * 29)); });
    note(40, 390, .04, 130, 170, '#fff', () => { g.fillStyle = '#c3202b'; g.fillRect(0, 0, 130, 34); g.fillStyle = '#333'; g.font = '700 17px sans-serif'; g.fillText('SPELLING', 20, 24); for (let i = 0; i < 5; i++) { g.fillRect(16, 54 + i * 21, 80 - i * 7, 3); } g.fillStyle = '#d8342c'; g.font = '700 30px sans-serif'; g.fillText('8/10', 56, 158); });
    note(210, 420, -.08, 90, 120, '#cfe6ff', () => { g.fillStyle = '#27496d'; g.font = '700 16px sans-serif'; ['PUB bill', 'pay by', '15th'].forEach((s, i) => g.fillText(s, 10, 30 + i * 28)); });
    [['#d8342c', 100, 58], ['#2f9a48', 254, 92], ['#f0b429', 106, 392], ['#e4577d', 250, 420], ['#2f79b9', 60, 240], ['#d8342c', 120, 262], ['#7a4c93', 90, 620], ['#e98a2b', 230, 590]].forEach(([c, x, y], i) => { g.fillStyle = c; g.beginPath(); i % 2 ? g.arc(x, y, 14, 0, 7) : g.rect(x - 15, y - 12, 30, 24); g.fill(); });
  })
});
