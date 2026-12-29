// The HDB living room. Units are metres: x -3..3, y 0..2.6, z -2.5..2.5.
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, ...o });

function buildLivingRoom(scene) {
  const boxes = [], updates = [];
  const add = (geo, m, x, y, z, p = scene) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const box = (w, h, d, m, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const cyl = (r1, r2, h, m, x, y, z, p, s = 24) => add(new THREE.CylinderGeometry(r1, r2, h, s), m, x, y, z, p);
  const solid = (x0, x1, y0, y1, z0, z1) => boxes.push({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });
  // A box with soft edges, for cushions and appliances
  const soft = (w, h, d, r, m, x, y, z, p) => {
    const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
    s.absarc(a, b, r * .6, 0, Math.PI / 2); s.absarc(-a, b, r * .6, Math.PI / 2, Math.PI); s.absarc(-a, -b, r * .6, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r * .6, Math.PI * 1.5, Math.PI * 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: d - r * .8, bevelSize: r * .4, bevelThickness: r * .4, bevelSegments: 4, curveSegments: 6 }); g.center();
    return add(g, m, x, y, z, p);
  };
  const blobT = TEX.blob();
  const blob = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .004, z); scene.add(m); };

  // Shell
  const plane = (w, h, m, x, y, z, rx, ry) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.receiveShadow = true; scene.add(o); return o; };
  const cream = mat('#fff', { map: TEX.wall('#efe3cb', ['#c9b48d', '#fff']), roughness: .92 });
  const teal = mat('#fff', { map: TEX.wall('#5fa39a', ['#2f6d68', '#9fd0c6']), roughness: .92 });
  const ceil = mat('#f4efe4', { roughness: .95 });
  plane(6, 5, mat('#fff', { map: TEX.floor(), roughness: .32 }), 0, 0, 0, -Math.PI / 2, 0);
  plane(6, 5, ceil, 0, 2.6, 0, Math.PI / 2, 0);
  plane(5, 2.6, teal, -3, 1.3, 0, 0, Math.PI / 2);
  plane(5, 2.6, cream, 3, 1.3, 0, 0, -Math.PI / 2);
  plane(6, 2.6, cream, 0, 1.3, 2.5, 0, Math.PI);
  // Window wall, with a hole for the window: x -1.7..1.7, y .95..2.25
  plane(6, .95, cream, 0, .475, -2.5, 0, 0); plane(6, .35, cream, 0, 2.425, -2.5, 0, 0);
  plane(1.3, 1.3, cream, -2.35, 1.6, -2.5, 0, 0); plane(1.3, 1.3, cream, 2.35, 1.6, -2.5, 0, 0);
  const out = plane(20, 10, new THREE.MeshBasicMaterial({ map: TEX.outside() }), 0, 1.4, -10, 0, 0); out.receiveShadow = false;
  const white = mat('#f3f0e8', { roughness: .4 }), steel = mat('#cfd3d4', { metalness: .8, roughness: .35 }), dark = mat('#1b1a1c', { roughness: .45 });
  box(3.5, .06, .22, white, 0, .93, -2.5); box(3.5, .06, .12, white, 0, 2.27, -2.52); for (const x of [-1.72, 0, 1.72]) box(.06, 1.34, .1, white, x, 1.6, -2.52);
  for (let x = -1.55; x < 1.7; x += .155) cyl(.008, .008, 1.3, white, x, 1.6, -2.47, scene, 8);
  for (const y of [1.25, 1.6, 1.95]) box(3.4, .018, .012, white, 0, y, -2.47);
  // Curtains, pushed open
  const drape = mat('#d9793f', { side: THREE.DoubleSide, roughness: .95 });
  for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(.62, 1.75, 48, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 62) * .032); g.computeVertexNormals(); add(g, drape, s * 1.95, 1.5, -2.38); }
  cyl(.014, .014, 4.6, steel, 0, 2.4, -2.38, scene, 10).rotation.z = Math.PI / 2;
  // Skirting
  const skirt = mat('#8d6a4a'); box(6, .08, .02, skirt, 0, .04, -2.49); box(6, .08, .02, skirt, 0, .04, 2.49); box(.02, .08, 5, skirt, -2.99, .04, 0); box(.02, .08, 5, skirt, 2.99, .04, 0);

  // Door and metal gate
  const doorM = mat('#fff', { map: TEX.wood('#8a4f2c', '#4a2512', [1, 2]) });
  box(1.02, 2.12, .05, white, -1.7, 1.06, 2.49); box(.9, 2.05, .06, doorM, -1.7, 1.02, 2.47);
  const gate = mat('#e8e4da', { metalness: .3, roughness: .4 });
  for (let i = 0; i < 9; i++) box(.014, 1.98, .014, gate, -2.1 + i * .1, 1.01, 2.4); for (const y of [.04, .5, 1.0, 1.05, 1.55, 2]) box(.86, .025, .02, gate, -1.7, y, 2.4);
  for (let i = 0; i < 4; i++) { const t = add(new THREE.TorusGeometry(.085, .008, 8, 24), gate, -2 + i * .2, 1.28, 2.4); t.castShadow = false; }
  add(new THREE.SphereGeometry(.028, 16, 12), steel, -1.32, 1.02, 2.38);
  solid(-2.2, -1.2, 0, 2.12, 2.36, 2.5);
  // Shoe rack
  const pine = mat('#fff', { map: TEX.wood('#c79a63', '#8a6035', [2, 1]) });
  for (const y of [.12, .36, .6]) box(.9, .025, .3, pine, -.5, y, 2.32); for (const x of [-.95, -.05]) box(.025, .62, .3, pine, x, .31, 2.32);
  [['#d3392f', -.8, .14], ['#1f5d8c', -.45, .14], ['#26231f', -.75, .38], ['#f4f1ea', -.3, .38], ['#e98a2b', -.5, .62]].forEach(([c, x, y]) => [0, .1].forEach(o => { const s = add(new THREE.SphereGeometry(1, 16, 10), mat(c), x + o, y + .035, 2.3); s.scale.set(.04, .034, .12); }));
  solid(-.96, -.04, 0, .64, 2.16, 2.5); blob(-.5, 2.3, 1.3, .7);

  // Sofa, against the teal wall
  const rattan = mat('#fff', { map: TEX.wood('#7a4526', '#3b1d0d', [2, 1]), roughness: .4 }), cush = mat('#fff', { map: TEX.weave('#2f6f86', '#3c8199', [5, 5]), roughness: .95 });
  const sofa = new THREE.Group(); scene.add(sofa);
  box(.82, .1, 2.3, rattan, -2.5, .22, -.5, sofa);
  for (const z of [-1.62, .62]) { box(.8, .06, .09, rattan, -2.5, .62, z, sofa); for (const x of [-2.84, -2.14]) box(.07, .62, .07, rattan, x, .31, z, sofa); for (const x of [-2.66, -2.5, -2.32]) box(.025, .36, .03, rattan, x, .42, z, sofa); }
  for (let i = 0; i < 3; i++) { soft(.72, .15, .72, .05, cush, -2.46, .345, -1.22 + i * .73, sofa); const b = soft(.15, .5, .7, .05, cush, -2.82, .66, -1.22 + i * .73, sofa); b.rotation.z = .14; }
  const pill = soft(.38, .38, .13, .06, mat('#fff', { map: TEX.weave('#e5a93c', '#c98a24', [6, 6]) }), -2.6, .6, -1.4, sofa); pill.rotation.set(-.3, 1.2, .2);
  solid(-2.92, -2.1, 0, .42, -1.6, .6); solid(-3, -2.72, 0, .92, -1.6, .6); solid(-2.9, -2.1, 0, .65, -1.67, -1.57); solid(-2.9, -2.1, 0, .65, .57, .67);
  blob(-2.45, -.5, 1.5, 3);

  // Side table, lamp, kopi
  box(.46, .03, .46, rattan, -2.6, .5, 1.05); for (const x of [-2.79, -2.41]) for (const z of [.86, 1.24]) box(.035, .5, .035, rattan, x, .25, z);
  solid(-2.83, -2.37, 0, .515, .82, 1.28); blob(-2.6, 1.05, .8, .8);
  cyl(.075, .09, .03, steel, -2.7, .53, 1.12); cyl(.012, .012, .3, steel, -2.7, .68, 1.12);
  add(new THREE.CylinderGeometry(.09, .16, .2, 32, 1, true), new THREE.MeshStandardMaterial({ color: '#f6d9a4', emissive: '#ffb45c', emissiveIntensity: 1.1, side: THREE.DoubleSide }), -2.7, .9, 1.12).castShadow = false;
  solid(-2.85, -2.55, .5, 1, .97, 1.27);
  const china = mat('#f7f3e8', { roughness: .2 });
  const cup = (x, y, z) => { cyl(.07, .05, .012, china, x, y + .006, z); cyl(.04, .028, .06, china, x, y + .042, z); cyl(.036, .036, .004, mat('#4a2410', { roughness: .15 }), x, y + .071, z); const h = add(new THREE.TorusGeometry(.018, .005, 8, 16), china, x + .046, y + .045, z); const b = add(new THREE.TorusGeometry(.0385, .0025, 6, 32), mat('#2c7a4b'), x, y + .06, z); b.rotation.x = Math.PI / 2; };
  cup(-2.5, .515, .98);

  // TV console and TV
  box(.44, .42, 1.9, pine, 2.76, .27, -.45); box(.45, .02, .02, dark, 2.75, .06, -.45); for (const z of [-1.08, -.45, .18]) { box(.012, .34, .6, rattan, 2.535, .27, z); box(.02, .02, .12, steel, 2.52, .3, z); }
  solid(2.53, 3, 0, .48, -1.4, .5); blob(2.7, -.45, 1.1, 2.5);
  box(.05, .74, 1.24, dark, 2.86, .95, -.45); box(.2, .02, .5, dark, 2.8, .49, -.45); box(.04, .1, .1, dark, 2.86, .55, -.45); solid(2.83, 2.9, .5, 1.33, -1.08, .18);
  const tvC = document.createElement('canvas'); tvC.width = 256; tvC.height = 144; const tg = tvC.getContext('2d'), tvT = new THREE.CanvasTexture(tvC); tvT.colorSpace = THREE.SRGBColorSpace;
  const tvM = new THREE.MeshBasicMaterial({ map: tvT, color: '#fff' }); plane(1.18, .67, tvM, 2.832, .955, -.45, 0, -Math.PI / 2);
  const men = Array.from({ length: 16 }, (_, i) => ({ x: rnd(256), y: 40 + rnd(90), c: i % 2 ? '#e5322d' : '#f5f5f5', p: rnd(9) })); let ft = 0;
  updates.push((dt, t) => {
    if ((ft -= dt) > 0) return; ft = .08;
    const pan = Math.sin(t * .35) * 50;
    tg.fillStyle = '#3c9a46'; tg.fillRect(0, 0, 256, 144); tg.fillStyle = '#48aa52'; for (let i = -2; i < 8; i++) tg.fillRect(i * 64 - pan % 64, 0, 32, 144);
    tg.fillStyle = '#23405e'; tg.fillRect(0, 0, 256, 26); tg.fillStyle = 'rgba(255,255,255,.75)'; tg.fillRect(0, 26, 256, 2); tg.fillRect(128 - pan, 26, 2, 120); tg.strokeStyle = 'rgba(255,255,255,.75)'; tg.lineWidth = 2; tg.beginPath(); tg.ellipse(129 - pan, 86, 34, 20, 0, 0, 7); tg.stroke();
    const bx = 128 + Math.sin(t * .9) * 70, by = 84 + Math.sin(t * 1.7) * 30;
    for (const m of men) { m.x += (bx - m.x) * .02 + Math.sin(t * 2 + m.p) * 1.2; m.y += (by - m.y) * .01 + Math.cos(t * 1.6 + m.p * 2) * .9; tg.fillStyle = m.c; tg.fillRect(m.x, m.y, 5, 8); tg.fillStyle = '#7a4a30'; tg.fillRect(m.x + 1, m.y - 4, 3, 4); tg.fillStyle = '#222'; tg.fillRect(m.x + 1, m.y + 8, 3, 4); }
    tg.fillStyle = '#fff'; tg.beginPath(); tg.arc(bx, by, 2.4, 0, 7); tg.fill();
    tg.fillStyle = '#101426'; tg.fillRect(10, 8, 88, 15); tg.fillStyle = '#fff'; tg.font = 'bold 11px sans-serif'; tg.fillText('RED 1 - 1 WHT', 14, 19); tvT.needsUpdate = true;
    tvL.intensity = 1.5 + Math.random() * .35;
  });
  const tvL = new THREE.PointLight('#8fc4ff', 1.6, 4.5, 1.6); tvL.position.set(2.3, 1, -.45); scene.add(tvL);

  // Dining table
  const oil = mat('#fff', { map: TEX.weave('#f3ead6', '#d8574a', [9, 7]), roughness: .35 });
  box(1.3, .035, .72, pine, 1.45, .72, 1.95); box(1.32, .006, .74, oil, 1.45, .741, 1.95); for (const x of [.88, 2.02]) for (const z of [1.66, 2.24]) box(.05, .72, .05, pine, x, .36, z);
  solid(.8, 2.1, .69, .745, 1.59, 2.31); blob(1.45, 1.95, 1.8, 1.2); cup(1.1, .745, 1.85);
  const plate = (x, z) => { cyl(.1, .06, .02, china, x, .756, z); }; plate(1.72, 2); for (let i = 0; i < 6; i++) { const f = add(new THREE.SphereGeometry(.026, 14, 10), mat('#d9762c'), 1.72 + Math.cos(i) * .045, .787 + (i > 4 ? .035 : 0), 2 + Math.sin(i * 1.3) * .045); }
  const tub = cyl(.055, .05, .15, mat('#d8342c', { roughness: .3 }), 1.98, .82, 1.75); add(new THREE.CylinderGeometry(.058, .058, .02, 24), mat('#f2c14e'), 1.98, .905, 1.75);
  // Plastic stools
  const stool = (x, z, h, c) => { const m = mat(c, { roughness: .35 }); cyl(.15, .16, .03, m, x, h - .015, z); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78, l = cyl(.02, .024, h, m, x + Math.cos(a) * .15, h / 2, z + Math.sin(a) * .15, scene, 10); l.rotation.set(Math.sin(a) * .16, 0, -Math.cos(a) * -.16); } const r = add(new THREE.TorusGeometry(.16, .01, 8, 28), m, x, h * .45, z); r.rotation.x = Math.PI / 2; solid(x - .15, x + .15, 0, h, z - .15, z + .15); blob(x, z, .7, .7); };
  stool(1.35, 1.2, .43, '#d3392f'); stool(.5, -1.85, .35, '#2f79b9'); stool(2.45, 1.95, .43, '#d3392f');

  // Standing fan in the corner
  const fanC = mat('#e9edf0', { roughness: .35 }); cyl(.18, .2, .04, fanC, 2.55, .02, -2); cyl(.018, .022, 1.05, steel, 2.55, .55, -2); const fh = new THREE.Group(); fh.position.set(2.5, 1.15, -1.93); scene.add(fh);
  cyl(.06, .07, .16, fanC, 0, 0, -.1, fh).rotation.x = Math.PI / 2; for (const z of [0, .09]) for (const r of [.07, .13, .19, .235]) add(new THREE.TorusGeometry(r, .003, 6, 40), steel, 0, 0, z, fh); for (let i = 0; i < 20; i++) { const s = add(new THREE.CylinderGeometry(.0016, .0016, .235, 5), steel, 0, 0, .09, fh); s.rotation.z = i * Math.PI / 10; s.position.set(-Math.sin(s.rotation.z) * .118, Math.cos(s.rotation.z) * .118, .09); }
  const fb = new THREE.Group(); fb.position.z = .045; fh.add(fb); for (let i = 0; i < 3; i++) { const b = add(new THREE.CircleGeometry(.1, 20), mat('#4b9ec4', { side: THREE.DoubleSide, transparent: true, opacity: .75 }), 0, 0, 0, fb); const a = i * 2.094; b.position.set(Math.cos(a) * .11, Math.sin(a) * .11, 0); b.scale.set(1, .75, 1); b.rotation.set(0, .35, a); }
  const breeze = standingWind(fh, TUNE.standWind), streaks = breeze.streaks(scene), turn = t => { fh.rotation.y = TUNE.fanMiddle + TUNE.fanReach * Math.sin(t / TUNE.fanSweep * Math.PI * 2); breeze.aim(); }; turn(0); updates.push((dt, t) => { turn(t); streaks(dt); });
  solid(2.25, 2.8, .88, 1.42, -2.15, -1.7); solid(2.38, 2.72, 0, .05, -2.17, -1.83); blob(2.55, -2, .8, .8);

  // Money plant standing in a dish of water, which is where you came from
  const pot = mat('#a9502f', { roughness: .85 }); cyl(.24, .2, .035, pot, -2.55, .02, -2.08); cyl(.225, .225, .004, mat('#7fa8a8', { roughness: .05, metalness: .2 }), -2.55, .034, -2.08); cyl(.17, .125, .3, pot, -2.55, .18, -2.08); cyl(.155, .155, .01, mat('#2e1d12'), -2.55, .325, -2.08);
  const lg = new THREE.SphereGeometry(1, 10, 8), leafs = [mat('#3e8b45', { roughness: .4 }), mat('#5fa64b', { roughness: .4 }), mat('#2f6f3b', { roughness: .4 })];
  for (let i = 0; i < 44; i++) { const a = i * 2.4, r = .06 + rnd(.28), y = .42 + rnd(.75) - r * .4; const l = add(lg, leafs[i % 3], -2.55 + Math.cos(a) * r, y, -2.08 + Math.sin(a) * r); l.scale.set(.07, .005, .1); l.rotation.set(rnd(.9, -.3), -a + 1.57, rnd(.4, -.4)); }
  for (let i = 0; i < 6; i++) { const s = cyl(.006, .01, .8, leafs[2], -2.55 + rnd(.1, -.1), .7, -2.08 + rnd(.1, -.1), scene, 6); s.rotation.set(rnd(.25, -.25), 0, rnd(.25, -.25)); }
  solid(-2.72, -2.38, 0, .33, -2.25, -1.91); blob(-2.55, -2.08, .9, .9);

  // On the walls
  const pic = (t, w, h, x, y, z, ry, frame) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); if (frame) box(w + .06, h + .06, .025, frame, 0, 0, .0, g); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#fff', { map: t, transparent: true })); p.position.z = .015; g.add(p); };
  pic(TEX.photo(0), .62, .46, -2.98, 1.62, -.85, Math.PI / 2, rattan); pic(TEX.photo(1), .42, .32, -2.98, 1.58, -.1, Math.PI / 2, rattan);
  pic(TEX.calendar(), .32, .48, 1.0, 1.55, 2.48, Math.PI, null); pic(TEX.flyer(), .24, .34, -.75, 1.45, 2.485, Math.PI, null);
  const ck = new THREE.Group(); ck.position.set(2.97, 1.95, -.45); ck.rotation.y = -Math.PI / 2; scene.add(ck); cyl(.16, .16, .03, dark, 0, 0, 0, ck, 40).rotation.x = Math.PI / 2; cyl(.145, .145, .034, white, 0, 0, 0, ck, 40).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; box(.006, i % 3 ? .012 : .024, .004, dark, Math.sin(a) * .125, Math.cos(a) * .125, .018, ck).rotation.z = -a; } const hand = (l, w, a) => { const h = new THREE.Group(); h.rotation.z = -a; ck.add(h); box(w, l, .004, dark, 0, l / 2 - .01, .021, h); return h; }; hand(.08, .009, 4.6); hand(.115, .006, 4.9); const sec = hand(.12, .0025, 0); updates.push((dt, t) => sec.rotation.z = -Math.floor(t) * Math.PI / 30);
  // Aircon
  soft(.24, .28, .86, .05, white, 2.86, 2.3, 1.2); box(.02, .03, .76, mat('#c9ccc8'), 2.73, 2.19, 1.2); solid(2.72, 3, 2.14, 2.46, .77, 1.63);
  // Switches
  box(.09, .09, .012, white, -.98, 1.25, 2.49); box(.03, .05, .016, mat('#ddd8cb'), -.98, 1.25, 2.485);

  // Ceiling fan: its downdraft pushes you, its blades knock you about
  const cf = { x: 0, y: 2.27, z: -.3, r: .62 }; const cg = new THREE.Group(); cg.position.set(cf.x, cf.y, cf.z); scene.add(cg); cyl(.018, .018, .3, steel, cf.x, 2.45, cf.z); cyl(.07, .05, .05, white, cf.x, 2.575, cf.z); cyl(.1, .085, .1, rattan, 0, 0, 0, cg);
  for (let i = 0; i < 3; i++) { const a = new THREE.Group(); a.rotation.y = i * 2.094; cg.add(a); const b = box(.5, .01, .13, rattan, .36, -.01, 0, a); b.rotation.x = .2; }
  updates.push((dt) => { cg.rotation.y -= dt * 5.5; fb.rotation.z -= dt * 22; });
  // Ceiling light
  cyl(.24, .24, .06, new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff1d6', emissiveIntensity: 2.2 }), 1.1, 2.57, .9, scene, 40).castShadow = false; add(new THREE.TorusGeometry(.245, .014, 10, 48), steel, 1.1, 2.565, .9).rotation.x = Math.PI / 2;

  // Everything else a family collects
  furnish({ scene, solid, blob, pic, updates });

  // Light
  const key = new THREE.SpotLight('#ffe6bf', 46, 9, 1.32, .9, 1.5); key.position.set(.75, 2.52, .6); key.target.position.set(.2, 0, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = .1; key.shadow.camera.far = 6; key.shadow.bias = -.0006; key.shadow.normalBias = .012; key.shadow.radius = 5; scene.add(key, key.target);
  const lamp = new THREE.PointLight('#ff9d47', 2.6, 3.5, 1.6); lamp.position.set(-2.55, 1.02, 1.05); scene.add(lamp);
  scene.add(new THREE.HemisphereLight('#ffeed6', '#c2a688', 1.35));
  const dusk = new THREE.PointLight('#7f79d6', 2, 3.5, 1.5); dusk.position.set(0, 1.6, -2.3); scene.add(dusk);

  return {
    boxes, bounds: { min: new THREE.Vector3(-3, 0, -2.5), max: new THREE.Vector3(3, 2.6, 2.5) },
    walk: { x0: -1.55, x1: 1.95, z0: -1.35, z1: .85 }, fans: [cf], winds: [breeze, ceilingWind(cf, TUNE.ceilingWind)],
    update: (dt, t) => updates.forEach(f => f(dt, t))
  };
}
