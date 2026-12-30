// Models of the household things people swat with. Each is held at the origin and points along +y.
const Props = {
  // The blue and white rubber slipper everyone has. Held by the heel
  slipper() {
    const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(-.03, 0); s.bezierCurveTo(-.034, .09, -.052, .15, -.046, .2); s.bezierCurveTo(-.04, .25, .036, .255, .044, .2); s.bezierCurveTo(.05, .14, .03, .09, .03, 0); s.bezierCurveTo(.028, -.035, -.028, -.035, -.03, 0);
    const slab = (z, h, c) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 16 }), mat(c, { roughness: .8 })); m.position.set(0, -.04, z); g.add(m); };
    slab(-.012, .012, '#2f6fc4'); slab(0, .007, '#f4f1e8');
    for (const x of [-1, 1]) { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, .15, .006), new THREE.Vector3(x * .03, .115, .05), new THREE.Vector3(x * .036, .05, .006)); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 14, .0055, 8), mat('#2f6fc4', { roughness: .7 }))); }
    return g;
  },
  // Rattan handle, brown chicken feathers
  duster() {
    const g = new THREE.Group(), stick = new THREE.Mesh(new THREE.CylinderGeometry(.006, .008, .36, 10), mat('#c99a52', { roughness: .6 })); stick.position.y = .1; g.add(stick);
    const n = 260, f = new THREE.InstancedMesh(new THREE.ConeGeometry(.011, .085, 5), mat('#fff', { roughness: .9 }), n), q = new THREE.Object3D(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) { const k = i / n, a = i * 2.4; q.position.set(Math.cos(a) * .028, .24 + k * .27, Math.sin(a) * .028); q.scale.set(1, 1, .35); q.quaternion.setFromUnitVectors(up, new THREE.Vector3(Math.cos(a), .9 + k * .6, Math.sin(a)).normalize()); q.updateMatrix(); f.setMatrixAt(i, q.matrix); f.setColorAt(i, col.set(pick(['#7a3d18', '#9a5222', '#52260f', '#b56a2c', '#2b1710']))); }
    g.add(f); return g;
  },
  // The white cotton towel with red words. userData.flick straightens it from hanging limp (0) to cracking (1)
  towel() {
    const g = new THREE.Group(), map = canvasTex(128, 512, (c, w, h) => { c.fillStyle = '#f7f4ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#cf2b22'; for (const y of [30, 46, h - 50, h - 34]) c.fillRect(0, y, w, 5); c.save(); c.translate(w / 2, h / 2); c.rotate(Math.PI / 2); c.font = '700 40px Georgia,serif'; c.textAlign = 'center'; c.fillText('Good Morning', 0, 12); c.restore(); });
    const N = 9, L = .46, geo = new THREE.PlaneGeometry(.085, L, 4, N), m = new THREE.Mesh(geo, mat('#fff', { map, roughness: .95, side: THREE.DoubleSide })); m.frustumCulled = false; g.add(m);
    const p = geo.attributes.position; g.userData.flick = k => { for (let r = 0, y = 0, z = 0; r <= N; r++) { const row = N - r, a = (1 - k) * Math.min(1.6, r * .6); for (let c = 0; c < 5; c++) { const i = row * 5 + c, x = (c / 4 - .5); p.setXYZ(i, x * (.045 + .05 * r / N), y, z + Math.cos(x * 9) * .008); } y += Math.cos(a) * L / N; z += Math.sin(a) * L / N; } p.needsUpdate = true; geo.computeVertexNormals(); };
    g.userData.flick(0); return g;
  },
  // Not for swatting: the same towel round the neck. Origin at the bottom of the back, +z is the front
  scarf() {
    const g = new THREE.Group(), map = canvasTex(1024, 128, (c, w, h) => { c.fillStyle = '#f7f4ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#cf2b22'; for (const x of [22, 44, w - 32, w - 54]) c.fillRect(x, 0, 10, h); c.font = '700 44px Georgia,serif'; c.textAlign = 'center'; for (const x of [215, w - 215]) c.fillText('Good Morning', x, 78); });
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z), half = [V3(0, .5, -.078), V3(.055, .497, -.06), V3(.088, .485, -.005), V3(.09, .455, .062), V3(.085, .4, .117), V3(.083, .33, .148), V3(.082, .25, .168), V3(.081, .19, .176)];
    const path = new THREE.CatmullRomCurve3([...half.slice(1).reverse().map(p => V3(-p.x, p.y, p.z)), ...half]), N = 60, pos = [], uv = [], ix = [];
    for (let i = 0; i <= N; i++) { const u = i / N, p = path.getPointAt(u), t = path.getTangentAt(u), out = V3(p.x * .35, .02 + Math.max(0, p.y - .42) * 2, p.z).normalize(), side = t.clone().cross(out).normalize(), k = .034; for (let j = 0; j <= 4; j++) { const v = j / 4 - .5, q = p.clone().addScaledVector(side, v * 2 * k).addScaledVector(out, .004 + Math.cos(v * 9) * .004); pos.push(q.x, q.y, q.z); uv.push(u, 1 - j / 4); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; ix.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat('#fff', { map, roughness: .95, side: THREE.DoubleSide })); m.castShadow = true; g.add(m); return g;
  },
  // Takeaway kopi: a plastic bag on a string, with a straw. Hangs down from the origin
  kopi() {
    const g = new THREE.Group(), v = (x, y) => new THREE.Vector2(x, y), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    add(new THREE.LatheGeometry([v(.001, -.175), v(.022, -.172), v(.034, -.155), v(.037, -.13), v(.033, -.105), v(.001, -.103)], 24), mat('#4a2309', { roughness: .2 }));
    add(new THREE.LatheGeometry([v(.001, -.179), v(.024, -.176), v(.037, -.157), v(.04, -.13), v(.034, -.095), v(.012, -.068), v(.009, -.06), v(.02, -.045)], 24), mat('#f3f7f8', { transparent: true, opacity: .14, roughness: .1, side: THREE.DoubleSide, depthWrite: false })).castShadow = false;
    const red = mat('#d8343f', { roughness: .6 }); add(new THREE.TorusGeometry(.0105, .003, 8, 20), red, 0, -.062).rotation.x = Math.PI / 2;
    const loop = add(new THREE.TorusGeometry(.03, .0018, 6, 28), red, 0, -.031); loop.scale.x = .55;
    add(new THREE.CylinderGeometry(.0035, .0035, .17, 10), mat('#f08fb0', { roughness: .5 }), .012, -.075, .006).rotation.z = -.16; return g;
  }
};
