// Skin: pores and fine lines, uneven colour, and light that softens through it. Everything is sized in metres,
// so it looks the same on a nose and on a shin, however the shape underneath was scaled or unwrapped.
const Skin = {
  // A tiling picture of points: distance to the nearest and second nearest, for the little plates that skin is made of
  cells(n, size, f) {
    const px = new Float32Array(n * n), py = new Float32Array(n * n), step = n / size; for (let i = 0; i < n * n; i++) { px[i] = Math.random(); py[i] = Math.random(); }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x * step, v = y * step, cx = Math.floor(u), cy = Math.floor(v); let a = 9, b = 9, id = 0;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (cy + j + n) % n * n + (cx + i + n) % n, dx = cx + i + px[k] - u, dy = cy + j + py[k] - v, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; id = k; } else if (d < b) b = d; }
      f(y * size + x, Math.sqrt(a), Math.sqrt(b), id);
    }
  },
  // Tiling cloud noise, 0 to 1
  cloud(size, first, octaves) {
    const out = new Float32Array(size * size); let amp = .5, sum = 0;
    for (let o = 0, n = first; o < octaves; o++, n *= 2, amp *= .5) {
      const g = Float32Array.from({ length: n * n }, () => Math.random()), step = n / size; sum += amp;
      for (let y = 0; y < size; y++) { const v = y * step, j = Math.floor(v), fy = smooth(v - j), r0 = j % n * n, r1 = (j + 1) % n * n; for (let x = 0; x < size; x++) { const u = x * step, i = Math.floor(u), fx = smooth(u - i), i1 = (i + 1) % n; out[y * size + x] += amp * lerp(lerp(g[r0 + i], g[r0 + i1], fx), lerp(g[r1 + i], g[r1 + i1], fx), fy); } }
    }
    return out.map(v => v / sum);
  },
  texture(size, data) { const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; },

  // Close up. Red and green: slope. Blue: height, so creases can be darker. Alpha: pores
  fine() {
    const S = 512, h = new Float32Array(S * S), pore = new Float32Array(S * S), d = new Uint8Array(S * S * 4);
    this.cells(40, S, (i, a, b) => { h[i] = .5 * Math.min(1, (b - a) * 2.6); });
    this.cells(13, S, (i, a, b) => { h[i] += .5 * Math.min(1, (b - a) * 7); });
    this.cells(17, S, (i, a, b, id) => { pore[i] = id % 3 ? 0 : 1 - smooth(clamp((a - .05) / .13, 0, 1)); h[i] -= pore[i] * .75; });
    const at = (x, y) => h[(y & S - 1) * S + (x & S - 1)];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, k = i * 4; d[k] = clamp(128 + (at(x + 1, y) - at(x - 1, y)) * 300, 0, 255); d[k + 1] = clamp(128 + (at(x, y + 1) - at(x, y - 1)) * 300, 0, 255); d[k + 2] = clamp(h[i] * 255, 0, 255); d[k + 3] = pore[i] * 255; }
    return this.texture(S, d);
  },
  // Further off. Red: flush. Green: tan, freckles and moles. Blue: oil. Alpha: veins
  broad() {
    const S = 256, d = new Uint8Array(S * S * 4), red = this.cloud(S, 5, 5), tan = this.cloud(S, 4, 5), oil = this.cloud(S, 9, 4), vein = this.cloud(S, 3, 3), spot = new Float32Array(S * S);
    this.cells(22, S, (i, a, b, id) => { const r = .1 + id % 7 * .035; spot[i] = id % 5 ? 0 : (1 - smooth(clamp((a - r * .4) / r, 0, 1))) * (id % 45 ? .4 : 1); });
    const wide = v => clamp((v - .5) * 2.6 + .5, 0, 1);
    for (let i = 0; i < S * S; i++) { d[i * 4] = wide(red[i]) * 255; d[i * 4 + 1] = clamp(wide(tan[i]) * .5 + spot[i] * .5, 0, 1) * 255; d[i * 4 + 2] = wide(oil[i]) * 255; d[i * 4 + 3] = smooth(clamp(1 - Math.abs(vein[i] - .5) * 26, 0, 1)) * 255; }
    return this.texture(S, d);
  },

  // colour: the plain tone. age: 0 for a child to 1 for the old, for deeper lines and more spots
  material(colour, age) {
    this.maps ||= { fine: this.fine(), broad: this.broad() };
    const m = mat(colour, { roughness: .5 }), P = THREE.ShaderChunk.lights_physical_pars_fragment, lambert = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { skFine: { value: this.maps.fine }, skBroad: { value: this.maps.broad }, skAge: { value: age } });
      // blush: x red, y shadowed, z stubble. Shapes that don't set it get none
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 blush;varying vec3 skP,skN,skB;varying mat3 skM;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 skS=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));skP=position*skS;skN=normal/skS;skB=blush;skM=mat3(viewMatrix)*mat3(modelMatrix[0].xyz/skS.x,modelMatrix[1].xyz/skS.y,modelMatrix[2].xyz/skS.z);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D skFine,skBroad;uniform float skAge;varying vec3 skP,skN,skB;varying mat3 skM;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 skW=pow(abs(normalize(skN)),vec3(6.));skW/=skW.x+skW.y+skW.z;vec3 q=skP/.03,Q=skP/.16;
        vec4 fx=texture2D(skFine,q.zy),fy=texture2D(skFine,q.xz),fz=texture2D(skFine,q.xy),fine=fx*skW.x+fy*skW.y+fz*skW.z;
        vec4 wide=texture2D(skBroad,Q.zy)*skW.x+texture2D(skBroad,Q.xz+.37)*skW.y+texture2D(skBroad,Q.xy+.71)*skW.z;
        vec3 skG=vec3(0.,fx.g-.502,fx.r-.502)*skW.x+vec3(fy.r-.502,0.,fy.g-.502)*skW.y+vec3(fz.r-.502,fz.g-.502,0.)*skW.z;
        float flush=wide.r-.45+skB.x*1.5,spots=max(0.,wide.g-.3)*(.55+skAge*.75);
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.06,.72,.7),clamp(flush,-.6,1.2)*.66);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.37,.27),spots);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.9,.95),wide.a*.42);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.5,.5),skB.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.13,.14),skB.z*(.2+.35*step(.55,fine.a)));
        diffuseColor.rgb*=.84+.2*fine.b-.26*fine.a;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(.66-.2*wide.b+.12*(1.-fine.b)-.06*skB.x,.3,1.);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal-skM*skG*(.52+skAge*.42));')
        // Light creeps past the edge of the shadow, red furthest
        .replace('#include <lights_physical_pars_fragment>', P.replace(lambert, 'vec3 skT=vec3(.42,.16,.1);vec3 skL=clamp((dot(geometryNormal,directLight.direction)+skT)/(1.+skT),0.,1.);reflectedLight.directDiffuse+=skL*skL*(1.+skT*.5)*directLight.color*BRDF_Lambert(material.diffuseColor);'));
    };
    m.customProgramCacheKey = () => 'skin'; return m;
  },
  // Marks where a shape is flushed, shadowed or stubbly: f(x, y, z) returns [red, shadow, stubble]
  blush(geo, f) { const p = geo.attributes.position, b = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) b.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3); geo.setAttribute('blush', new THREE.BufferAttribute(b, 3)); return geo; }
};
