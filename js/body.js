// The shape of each person. A model (js/models/) holds the skin, clothes and hair at rest, and where the joints are;
// this poses them from the joints that js/people.js works out, and says where the skin is so it can be landed on.
const Bodies = {
  bytes(s, T) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); },
  // Positions are packed into 16 bits over a box two metres wide
  points(s) { const u = this.bytes(s, Uint16Array), f = new Float32Array(u.length); for (let i = 0; i < u.length; i++) f[i] = u[i] / 65535 * 2 - (i % 3 === 1 ? .1 : 1); return f; },
  geometry(m) {
    const g = new THREE.BufferGeometry(), A = (n, a, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, k, norm));
    A('position', this.points(m.p), 3); const no = this.bytes(m.no, Int8Array), nf = new Float32Array(no.length); for (let i = 0; i < no.length; i++) nf[i] = no[i] / 127; A('normal', nf, 3);
    A('skinIndex', this.bytes(m.si, Uint8Array), 4); const sw = Float32Array.from(this.bytes(m.sw, Uint8Array)); for (let i = 0; i < sw.length; i += 4) { const t = sw[i] + sw[i + 1] + sw[i + 2] + sw[i + 3]; for (let k = 0; k < 4; k++) sw[i + k] /= t; } A('skinWeight', sw, 4); // exactly one in all, or the surface crinkles
    g.setIndex(new THREE.BufferAttribute(this.bytes(m.i, Uint16Array), 1));
    if (m.blush) { const b = this.bytes(m.blush, Uint8Array); for (let i = 3; i < b.length; i += 4) b[i] = 255 - b[i]; A('blush', b, 4, true); }
    if (m.uv) A('uv', this.bytes(m.uv, Float32Array), 2); if (m.edge) A('edge', this.bytes(m.edge, Float32Array), 1);
    if (m.morphs) { g.morphTargetsRelative = true; g.morphAttributes.position = Object.values(m.morphs).map(q => { const f = new Float32Array(m.n * 3), i = this.bytes(q.i, Uint16Array), d = this.bytes(q.d, Int16Array); i.forEach((v, k) => { for (let c = 0; c < 3; c++) f[v * 3 + c] = d[k * 3 + c] / 1e6; }); return new THREE.BufferAttribute(f, 3); }); }
    return g;
  },
  // Cloth is cut along a smooth line, whatever triangles it is made of, with a hem beside the cut
  // o.map: a pattern laid by the cloth's own coordinates, or repeated every o.wrap metres.
  cloth(o = {}) {
    const m = mat(o.color || '#fff', { map: o.map, roughness: o.rough || .95, side: THREE.DoubleSide, transparent: !!o.feather }), hem = new THREE.Color(o.hem || '#fff');
    m.onBeforeCompile = s => {
      s.uniforms.hem = { value: hem }; s.uniforms.hemW = { value: o.hemWidth || .011 };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float edge;varying float vE;varying vec3 vR,vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=edge;vR=position;vQ=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vE;varying vec3 vR,vQ;uniform vec3 hem;uniform float hemW;')
        .replace('#include <map_fragment>', o.wrap ? `vec3 cw=pow(abs(normalize(vQ)),vec3(12.));cw/=cw.x+cw.y+cw.z;diffuseColor.rgb*=texture2D(map,vR.zy/${o.wrap.toFixed(3)}).rgb*cw.x+texture2D(map,vR.xz/${o.wrap.toFixed(3)}).rgb*cw.y+texture2D(map,vR.xy/${o.wrap.toFixed(3)}).rgb*cw.z;` : '#include <map_fragment>')
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.feather ? `diffuseColor.a*=smoothstep(0.,${o.feather},vE);` : '') + 'if(vE<0.)discard;float hm=1.-smoothstep(hemW-.0006,hemW+.0006,vE);diffuseColor.rgb=mix(diffuseColor.rgb,hem,hm);diffuseColor.rgb*=1.-.3*exp(-pow((vE-hemW)/.0009,2.))-.35*exp(-vE/.0012);')
        // Soft folds
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat fo=sin(vR.x*95.+sin(vR.y*17.)*2.4+vR.z*40.)*.5+sin(vR.x*41.-vR.y*23.+vR.z*61.)*.5;normal=normalize(normal+vec3(dFdx(fo),dFdy(fo),0.)*.0+vec3(cos(vR.x*95.+sin(vR.y*17.)*2.4+vR.z*40.)*.07,cos(vR.x*41.-vR.y*23.+vR.z*61.)*.045,0.));');
    };
    m.customProgramCacheKey = () => 'cloth' + (o.wrap || '') + !!o.feather; return m;
  },
  // Pictures packed with a model. raw: slopes rather than colours
  picture(src, raw) { const t = new THREE.Texture(), i = new Image(); i.onload = () => { t.image = i; t.needsUpdate = true; }; i.src = src; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (!raw) t.colorSpace = THREE.SRGBColorSpace; return t; },
  painted(T, n, o = {}) { return mat(o.color || '#fff', { map: this.picture(T[n[0]]), normalMap: n[1] && this.picture(T[n[1]], true), normalScale: new THREE.Vector2(1, -1), roughness: .6, ...o }); },
  // Skin painted by the artist, with light that creeps past the edge of the shadow
  skin(T) {
    const m = this.painted(T, ['skin', 'skinN'], { roughness: .62 }), P = THREE.ShaderChunk.lights_physical_pars_fragment, lambert = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=vec3(1.5,1.4,1.36);').replace('#include <lights_physical_pars_fragment>', P.replace(lambert, 'vec3 skT=vec3(.4,.2,.14);vec3 skL=clamp((dot(geometryNormal,directLight.direction)+skT)/(1.+skT),0.,1.);reflectedLight.directDiffuse+=skL*skL*(1.+skT*.5)*directLight.color*BRDF_Lambert(material.diffuseColor);')); };
    m.customProgramCacheKey = () => 'painted'; return m;
  }
};

class Body {
  constructor(into, M, skin, cloths) {
    const v = a => V(a[0], a[1], a[2]); this.M = M; this.J = Object.fromEntries(Object.entries(M.joints).map(([k, a]) => [k, v(a)])); const J = this.J;
    this.bones = M.bones.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; into.add(b); return b; }); this.at = Object.fromEntries(M.bones.map((n, i) => [n, this.bones[i]]));
    const sk = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())), wear = (g, m) => { const s = new THREE.SkinnedMesh(g, m); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; into.add(s); s.bind(sk, new THREE.Matrix4()); return s; };
    this.skin = wear(Bodies.geometry(M.skin), skin); this.clothes = M.clothes.map(c => wear(Bodies.geometry(c), cloths[c.name]));
    // Lengths the pose needs
    const L = (a, b) => J[a].distanceTo(J[b]); this.D = { ua: L('shR', 'elR'), fa: L('elR', 'wrR'), th: L('hipR', 'knR'), ca: L('knR', 'anR'), hipX: J.hipL.x, hipY: J.hipL.y - J.pel.y, hipZ: J.hipL.z - J.pel.z, ankle: J.anL.y, foot: J.toeL.z - J.anL.z, sit: .1 };
    this.D.stand = (this.D.th + this.D.ca) * .992 + this.D.ankle - this.D.hipY;
    // Rest frames, to be undone before each pose
    this.F = new THREE.Matrix4(); this.rest = {}; const keep = (n, p, y, z) => this.rest[n] = this.frame(p, y, z).clone().invert(), d = (a, b) => J[b].clone().sub(J[a]), fwd = V(0, 0, 1);
    this.up0 = d('pel', 'neck').normalize(); keep('hips', J.pel, this.up0, fwd); keep('chest', J.pel, this.up0, fwd); keep('neck', J.neck, d('neck', 'head'), fwd); keep('head', J.head, UP, fwd);
    const inChest = p => p.clone().applyMatrix4(this.rest.chest); this.D.sh = { R: inChest(J.shR), L: inChest(J.shL) }; this.D.neck = inChest(J.neck); this.D.head = J.head.clone().sub(J.neck); this.centre = v(M.ball.c); this.D.centre = this.centre.clone().sub(J.head);
    for (const s of 'RL') {
      const bend = (a, b, c) => J[b].clone().sub(J[a].clone().add(J[c]).multiplyScalar(.5)), e = bend('sh' + s, 'el' + s, 'wr' + s), toe = d('an' + s, 'toe' + s).setY(0), palm = d('wr' + s, 'f21' + s).cross(d('wr' + s, 'f51' + s)).multiplyScalar(s === 'R' ? 1 : -1).normalize();
      keep('uarm' + s, J['sh' + s], d('sh' + s, 'el' + s), e); keep('farm' + s, J['el' + s], d('el' + s, 'wr' + s), e); keep('hand' + s, J['wr' + s], d('wr' + s, 'f31' + s), palm);
      keep('thigh' + s, J['hip' + s], d('hip' + s, 'kn' + s), fwd); keep('calf' + s, J['kn' + s], d('kn' + s, 'an' + s), fwd); keep('foot' + s, J['an' + s], UP, toe);
      // Each finger bends toward the palm, at the knuckle and again further along
      this['fingers' + s] = [1, 2, 3, 4, 5].map(f => { const a = J[`f${f}1${s}`], b = J[`f${f}2${s}`], c = J[`f${f}4${s}`], k = f === 1 ? palm.clone().multiplyScalar(.5).add(d('f11' + s, 'f51' + s).normalize()).normalize() : palm; return { f, a, b, x: b.clone().sub(a).cross(k).normalize(), y: c.clone().sub(b).cross(k).normalize() }; });
    }
    // Hair, brows and eyes sit on the head bone, in rest coordinates
    this.eyes = []; for (const a of M.art) {
      const g = new THREE.BufferGeometry(), p = Bodies.points(a.p), n = Bodies.bytes(a.no, Int8Array); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(n, q => q / 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Bodies.bytes(a.uv, Float32Array), 2)); g.setIndex(new THREE.BufferAttribute(Bodies.bytes(a.i, Uint16Array), 1));
      const eye = a.name === 'eye', tail = a.name === 'tail', o = new THREE.Mesh(g, eye ? Bodies.painted(M.tex, ['eye'], { roughness: .12 }) : Bodies.painted(M.tex, ['hair' + a.t, 'hairN' + a.t], { color: a.c, roughness: .55, side: THREE.DoubleSide })); o.castShadow = tail || a.name === 'hair'; o.receiveShadow = !eye; this.at.head.add(o);
      if (eye) { g.translate(-a.at[0], -a.at[1], -a.at[2]); o.position.set(...a.at); this.eyes.push(o); }
      if (tail) { g.translate(-a.at[0], -a.at[1], -a.at[2]); o.position.set(...a.at); (this.tail ||= []).push(o); } // hangs from its tie
    }
  }

  frame(p, y, z) { const Y = y.clone().normalize(), Z = z.clone().addScaledVector(Y, -z.dot(Y)); if (Z.lengthSq() < 1e-8) Z.set(0, Y.z, -Y.y); Z.normalize(); return this.F.makeBasis(Y.clone().cross(Z), Y, Z).setPosition(p); }
  set(n, p, y, z) { this.at[n].matrix.multiplyMatrices(this.frame(p, y, z), this.rest[n]); }

  // The bone a bite zone rides on, and the zone's own frame at rest
  zoneAt(name) {
    this.zoneRest ||= {}; if (name in this.zoneRest) return this.zoneRest[name]; const J = this.J, s = name[0] === 'r' ? 'R' : 'L', kind = name.replace(/^(left|right) /, ''), fwd = V(0, 0, 1), F = (bone, a, b, z) => ({ bone: this.at[bone], rest: this.frame(a, b.clone().sub(a), z).clone() }), arm = () => J['el' + s].clone().sub(J['sh' + s].clone().add(J['wr' + s]).multiplyScalar(.5));
    const make = { 'upper arm': () => F('uarm' + s, J['sh' + s], J['el' + s], arm()), forearm: () => F('farm' + s, J['el' + s], J['wr' + s], arm()), thigh: () => F('thigh' + s, J['hip' + s], J['kn' + s], fwd), calf: () => F('calf' + s, J['kn' + s], J['an' + s], fwd),
      foot: () => { const a = J['an' + s], t = J['toe' + s]; return F('foot' + s, a.clone().add(V(0, -.018, 0)), V(t.x, a.y - .03, t.z + .03), UP); }, neck: () => F('neck', J.neck, J.head, fwd), back: () => F('chest', J.pel, J.neck, fwd) }[kind];
    return this.zoneRest[name] = make && make();
  }

  // Where the skin is around one bone, for zoneProbe: distance out from it by height and by angle
  tube(name, from = 0, to = 1) {
    const z = this.M.zones[name], rows = z.r.length / 20; const at = (t, a) => { const y = clamp(lerp(from, to, t), 0, 1) * (rows - 1), i = Math.min(rows - 2, Math.floor(y)), f = y - i, u = ((a / (2 * Math.PI)) % 1 + 1) % 1 * 20, j = Math.floor(u) % 20, g = u - Math.floor(u), k = (j + 1) % 20, R = z.r; return lerp(lerp(R[i * 20 + j], R[i * 20 + k], g), lerp(R[i * 20 + 20 + j], R[i * 20 + 20 + k], g), f); };
    return { len: z.len * (to - from), skinAt: at, r: t => (at(t, 0) + at(t, 1.571) + at(t, 3.142) + at(t, 4.712)) / 4 };
  }
  ball(dir, R = this.M.ball.r) { const y = clamp((Math.acos(clamp(dir.y, -1, 1)) - .02) / (Math.PI - .04), 0, 1) * 13, i = Math.min(12, Math.floor(y)), f = y - i, u = (Math.atan2(dir.x, dir.z) / (2 * Math.PI) + 1) % 1 * 24, j = Math.floor(u) % 24, g = u - Math.floor(u), k = (j + 1) % 24; return lerp(lerp(R[i * 24 + j], R[i * 24 + k], g), lerp(R[i * 24 + 24 + j], R[i * 24 + 24 + k], g), f); }

  // P: pel, up, neck, head (joint), turn (head quaternion), and for each side sh el wr hand(x, y, z) hip kn an toe curl
  pose(P) {
    const fwd = V(0, 0, 1), half = P.up.clone().add(UP).normalize(); this.set('hips', P.pel, half, fwd); this.set('chest', P.pel, P.up, fwd); this.set('neck', P.neck, P.head.clone().sub(P.neck), fwd.clone().applyQuaternion(P.turn).add(fwd));
    this.at.head.matrix.multiplyMatrices(this.F.compose(P.head, P.turn, V(1, 1, 1)), this.rest.head); this.at.jaw.matrix.copy(this.at.head.matrix);
    for (const s of 'RL') {
      const a = P[s], mid = (x, y, z) => y.clone().sub(x.clone().add(z).multiplyScalar(.5)), e = mid(a.sh, a.el, a.wr), k = mid(a.hip, a.kn, a.an);
      this.set('uarm' + s, a.sh, a.el.clone().sub(a.sh), e); this.set('farm' + s, a.el, a.wr.clone().sub(a.el), e); this.set('hand' + s, a.wr, a.hy, a.hz);
      this.set('thigh' + s, a.hip, a.kn.clone().sub(a.hip), k); this.set('calf' + s, a.kn, a.an.clone().sub(a.kn), k); this.set('foot' + s, a.an, V(0, 1, 0).addScaledVector(a.toe, -a.toe.y), a.toe);
      const H = this.at['hand' + s].matrix, m = new THREE.Matrix4(), turn = (p, x, r) => new THREE.Matrix4().makeRotationAxis(x, r).setPosition(p).multiply(m.makeTranslation(-p.x, -p.y, -p.z));
      for (const f of this['fingers' + s]) { const c = f.f === 1 ? a.curl * .5 : a.curl, A = this.at[`fa${f.f}${s}`].matrix.multiplyMatrices(H, turn(f.a, f.x, c * .9)); this.at[`fb${f.f}${s}`].matrix.multiplyMatrices(A, turn(f.b, f.y, c * 1.25)); }
    }
    for (const b of this.bones) b.matrixWorldNeedsUpdate = true;
  }
  face(blink, talk) { const i = this.skin.morphTargetInfluences; i[0] = i[1] = blink; i[2] = talk; }
  look(x, y) { for (const e of this.eyes) e.rotation.set(x, y, 0); }
}
