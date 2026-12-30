// Ties it together: input, rules, HUD, screens, rendering.
{
  const $ = id => document.getElementById(id), body = document.body, level = LEVELS[0];
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas: $('view'), powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#1c1230');
  const cam = new THREE.PerspectiveCamera(80, 1, .004, 30); cam.rotation.order = 'YXZ'; scene.add(cam);
  const room = level.build(scene);
  // Soft reflections taken from the room itself
  const pm = new THREE.PMREMGenerator(renderer), holder = new THREE.Scene(); holder.add(...scene.children.filter(o => o !== cam)); const env = pm.fromScene(holder, .03, .05, 20).texture; scene.add(...holder.children); scene.environment = env;
  scene.traverse(o => { if (o.material) o.material.envMapIntensity = .45; });
  const people = level.people.map(d => new Person(scene, d, room)), m = new Mosquito(cam), sound = new Sound(), hazards = level.hazards(scene); m.steady = calm;

  // Insect eye: a bulging view that breaks into facets toward the edge, and sways when you are dizzy
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const post = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: rt.texture }, asp: { value: 1 }, eye: { value: 1 }, dizzy: { value: 0 }, time: { value: 0 }, red: { value: 0 }, haze: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D t;uniform float asp,eye,dizzy,time,red,haze;
    vec4 hex(vec2 p){vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;vec4 h=vec4(p-c.xy*s,p-(c.zw+.5)*s);return dot(h.xy,h.xy)<dot(h.zw,h.zw)?vec4(h.xy,c.xy*s):vec4(h.zw,(c.zw+.5)*s);}
    vec2 bulge(vec2 p){float r=dot(p,p);return p*(.86+.17*r);}
    void main(){vec2 p=(v-.5)*2.;p+=dizzy*.05*vec2(sin(p.y*4.+time*3.),cos(p.x*4.+time*2.4));vec2 a=vec2(p.x*max(1.,asp)*.62,p.y*.9);float e=smoothstep(.8,1.3,length(a))*eye;
    vec4 h=hex(vec2(p.x*asp,p.y)*17.);vec2 c=h.zw/17.;c.x/=asp;vec2 q=mix(p,c+(p-c)*.35,step(.02,e)*e);q=bulge(q)*.5+.5;vec2 o=(p*.0025+dizzy*vec2(.02,.008)*sin(time*2.))*(.3+dot(p,p));
    vec3 k=vec3(texture2D(t,q+o).r,texture2D(t,q).g,texture2D(t,q-o).b);if(haze>0.){vec2 g=vec2(.035+.02*sin(time*1.3),.012*sin(time*1.7))*dizzy;k=mix(k,texture2D(t,q+g).rgb,.42*min(1.,dizzy*1.6));k=mix(k,vec3(.5,.52,.48),haze*.34);}vec2 u=abs(h.xy);float edge=max(dot(u,vec2(.5,.8660254)),u.x);k*=1.-e*.42*smoothstep(.38,.5,edge);k*=1.-.55*smoothstep(.75,1.6,length(a));k=mix(k,vec3(.35,.0,.0),red);gl_FragColor=vec4(k,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  let ratio = Math.min(devicePixelRatio || 1, 1.5);
  // Phones always play in landscape: if the screen is upright, the whole page is turned a quarter
  let turned = false, W = 1, H = 1;
  const size = () => {
    turned = body.classList.contains('is-touch') && innerHeight > innerWidth; W = turned ? innerHeight : innerWidth; H = turned ? innerWidth : innerHeight; const w = W, h = H;
    body.classList.toggle('turned', turned); body.classList.toggle('short', h <= 560); body.classList.toggle('narrow', w <= 700 && h > 560);
    body.style.setProperty('--vw', w / 100 + 'px'); body.style.setProperty('--w', w + 'px'); body.style.setProperty('--h', h + 'px'); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); rt.setSize(Math.round(w * ratio), Math.round(h * ratio)); cam.aspect = w / h; cam.fov = w < h ? 92 : w / h > 1.75 ? 70 : 80; cam.updateProjectionMatrix(); post.uniforms.asp.value = w / h;
  };
  const toGame = (dx, dy) => turned ? [dy, -dx] : [dx, dy]; // screen movement to game movement
  const sideways = () => { if (!body.classList.contains('is-touch')) return; try { const p = document.documentElement.requestFullscreen?.(); p?.then(() => screen.orientation?.lock?.('landscape')).catch(() => { }); } catch { } };
  addEventListener('resize', size); if (matchMedia('(pointer:coarse)').matches) body.classList.add('is-touch'); size();

  // Input
  const keys = {}, I = { fwd: 0, side: 0, up: 0, bite: false, glide: false }, T = { x: 0, y: 0 }; let mouseBite = false, dragLook = false, mode = 'menu';
  const setMode = x => { mode = x; for (const c of ['menu', 'play', 'paused', 'dead']) body.classList.toggle(c, c === x); };
  const look = (dx, dy, k) => { m.yaw -= dx * k; m.pitch = clamp(m.pitch - dy * k, -1.45, 1.45); };
  const grab = () => { if (body.classList.contains('is-touch')) return; const no = () => { dragLook = true; if (!dragTold) { dragTold = true; toast('Drag to look, hold E to bite', 4); } }; try { const p = $('view').requestPointerLock?.(); if (p?.catch) p.catch(no); else if (!$('view').requestPointerLock) no(); } catch { no(); } }; let dragTold = false;
  document.addEventListener('pointerlockerror', () => { dragLook = true; });
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) dragLook = false; else if (mode === 'play' && !m.dead && !dragLook) pause(); });
  addEventListener('keydown', e => { if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter') && mode !== 'play') return; keys[e.code] = true; if (mode === 'play' && /Space|Arrow/.test(e.code)) e.preventDefault(); if ((e.code === 'Escape' || e.code === 'KeyP') && mode === 'play' && !m.dead) { document.exitPointerLock?.(); pause(); } });
  addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseBite = false; if (mode === 'play' && !m.dead) pause(); });
  for (const x of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(x, () => { if (sound.c && (sound.c.state !== 'running' || sound.quiet?.paused)) sound.unlock(); }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { sound.sleep(); if (mode === 'play' && !m.dead) pause(); } else sound.unlock(); });
  const view = $('view'); let drag = null;
  addEventListener('mousemove', e => { if (mode === 'play' && !m.dead && (document.pointerLockElement || drag)) look(clamp(e.movementX, -150, 150), clamp(e.movementY, -150, 150), document.pointerLockElement ? .0021 : .005); });
  view.addEventListener('mousedown', e => { if (mode !== 'play' || e.button) return; if (document.pointerLockElement) mouseBite = true; else drag = true; }); addEventListener('mouseup', () => { mouseBite = false; drag = null; }); addEventListener('contextmenu', e => e.preventDefault());
  // Touch
  const tb = {}; let stickId = null, lookId = null, lx = 0, ly = 0;
  for (const k of ['bite', 'glide', 'up', 'down']) { const b = $('t-' + k); b.addEventListener('pointerdown', e => { e.preventDefault(); tb[k] = true; b.setPointerCapture(e.pointerId); }); for (const x of ['pointerup', 'pointercancel']) b.addEventListener(x, () => tb[k] = false); }
  const st = $('stick'), nub = st.firstElementChild, stickAt = e => { const r = st.getBoundingClientRect(); let [x, y] = toGame((e.clientX - r.left - r.width / 2) / 50, (e.clientY - r.top - r.height / 2) / 50); const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; } T.x = x; T.y = y; nub.style.transform = `translate(${x * 34}px,${y * 34}px)`; };
  st.addEventListener('pointerdown', e => { stickId = e.pointerId; st.setPointerCapture(e.pointerId); stickAt(e); }); st.addEventListener('pointermove', e => { if (e.pointerId === stickId) stickAt(e); }); for (const x of ['pointerup', 'pointercancel']) st.addEventListener(x, () => { stickId = null; T.x = T.y = 0; nub.style.transform = ''; });
  view.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { if (!body.classList.contains('is-touch')) { body.classList.add('is-touch'); size(); } lookId = e.pointerId; lx = e.clientX; ly = e.clientY; } }); view.addEventListener('pointermove', e => { if (e.pointerId === lookId && mode === 'play' && !m.dead) { look(...toGame(e.clientX - lx, e.clientY - ly), .0062); lx = e.clientX; ly = e.clientY; } }); for (const x of ['pointerup', 'pointercancel']) view.addEventListener(x, e => { if (e.pointerId === lookId) lookId = null; });
  // When the phone takes a touch away (home swipe, app switcher, a call), pause rather than fly on with nobody steering
  const letGo = () => { for (const k in tb) tb[k] = false; stickId = lookId = null; T.x = T.y = 0; nub.style.transform = ''; };
  addEventListener('pointercancel', e => { if (e.pointerType !== 'mouse' && mode === 'play' && !m.dead) pause(); });
  // Stops Safari's swipe back from the side edges
  for (const x of [view, $('touch'), $('edge')]) x.addEventListener('touchstart', e => { if (mode === 'play' && e.cancelable) e.preventDefault(); }, { passive: false });
  const readInput = () => { const k = (...a) => a.some(x => keys[x]) ? 1 : 0; I.fwd = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') - T.y; I.side = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + T.x; I.up = k('Space') - k('KeyC', 'KeyQ') + (tb.up ? 1 : 0) - (tb.down ? 1 : 0); I.bite = !!(mouseBite || k('KeyE') || tb.bite); I.glide = !!(k('ShiftLeft', 'ShiftRight') || tb.glide); };

  // HUD
  let toastT = 0; const toast = (s, d = 2) => { $('toast').textContent = s; $('toast').classList.add('on'); toastT = d; };
  $('people').innerHTML = people.map(p => `<div><p>${p.name}<span></span></p><div class="bar"><i></i></div></div>`).join('');
  const rows = [...$('people').children].map(r => ({ r, n: r.querySelector('p').firstChild, s: r.querySelector('span'), i: r.querySelector('i') }));
  const bubs = people.map(p => { const b = document.createElement('p'); $('bubbles').append(b); return { b, p, t: 0 }; });
  const say = (p, kind, force) => { const B = bubs.find(b => b.p === p); if (!force && G.time - p.said < 4) return; p.said = G.time; p.talk = 1.3; B.b.textContent = pick(p.voice[kind] || LINES[kind]); B.t = 2.4; };
  let best = 0; try { best = +localStorage.getItem('mozzie-best') || 0; } catch { }
  const showBest = () => $('best0').textContent = best ? `Your best: ${best.toLocaleString()}` : ''; showBest();

  // Rules
  const told = {};
  const G = {
    level, room, people, mosquito: m, sound, say, toast, time: 0, anger: 0, points: 0, blood: 0, bites: 0, dodged: 0, mult: 1, goldenBlood: 0, huntsSurvived: {}, shake: 0,
    first(k, s) { if (!told[k]) { told[k] = 1; toast(s, 3); } },
    drink(q, p) { G.blood += q; G.mult = Risk.mult(G, p); if (p.golden) { G.mult *= GOLDEN[p.golden.kind].worth; G.goldenBlood += q; } const pts = q * TUNE.pointsPerUl * G.mult; G.points += pts; Risk.sip(G, pts); m.belly = G.blood; G.anger = Math.min(1, G.blood / TUNE.fullAnger); if (m.full > .4) G.first('belly', 'Getting heavy. You are slower and louder'); },
    bitten(z, taken, dry) { G.bites++; sound.note(dry ? 660 : 520); toast(dry ? `+${Math.round(m.latch.earned).toLocaleString()}. ${z.person.name}'s ${z.name} is dry now` : `+${Math.round(m.latch.earned).toLocaleString()} from ${z.person.name}'s ${z.name}`, 1.8); },
    missed(p, A) { const d = A.target.distanceTo(m.pos); sound.slap(d < .5 ? .4 : 0); if (m.dead) return; if (d < .75) { const n = m.pos.clone().sub(A.target); if (n.lengthSq() < 1e-6) n.set(0, 1, 0); if (!m.latch) m.vel.addScaledVector(n.normalize(), 1.1 * (1 - d / .75)); m.dizzy = Math.max(m.dizzy, .4 * (1 - d / .75)); G.dodged++; const b = Math.round(150 * (1 - d / .75) + 25); G.points += b; toast(`Dodged! +${b}`, 1.2); } say(p, 'miss'); },
    kill(p, A) { if (m.dead) return; m.dead = true; G.killer = p; G.how = A.how || p.tool?.how || (m.latch ? 'bite' : A.clap ? 'clap' : 'air'); G.where = m.latch && m.latch.zone.name; m.sucking = false; m.latch = null; m.vel.set(0, -.2, 0); deadT = 0; if (A.how !== 'spray') sound.slap(1); if (G.how === 'zap') sound.zap(); say(p, 'kill', true); $('flash').style.background = G.how === 'zap' ? '#cfe8ff' : '#fff'; if (!calm) $('flash').style.opacity = .85; }
  };
  let deadT = 0;
  const RANKS = [[0, 'Wriggler. Barely out of the plant dish.'], [500, 'Void deck visitor. They will scratch once and forget you.'], [1500, 'Corridor regular. Somebody is buying a coil tomorrow.'], [3500, 'Neighbourhood problem. The Town Council has your description.'], [7000, 'Block 418 legend. Eggs in every flower pot.'], [12000, 'Public health matter. There are banners about you.'], [20000, 'Coil-proof. Auntie wants a stronger brand.']];
  const reset = () => { m.reset(level.spawn); people.forEach((p, i) => { p.reset(); rows[i].n.data = p.name; }); hazards.forEach(h => h.reset()); Object.assign(G, { time: 0, anger: 0, points: 0, blood: 0, bites: 0, dodged: 0, mult: 1, goldenBlood: 0, huntsSurvived: {} }); Risk.reset(G); bubs.forEach(b => b.t = 0); $('flash').style.opacity = 0; };
  const begin = () => { sound.start(); sound.note(520, .15); setTimeout(() => sound.note(780, .25), 110); sideways(); reset(); G.onStart?.(); setMode('play'); document.activeElement?.blur(); grab(); toast('Find some bare skin', 3); };
  const pause = () => { if (mode !== 'play') return; setMode('paused'); mouseBite = false; letGo(); };
  const resume = () => { sound.start(); setMode('play'); document.activeElement?.blur(); grab(); };
  const finish = () => {
    setMode('dead'); document.exitPointerLock?.(); const n = G.killer.name, s = Math.round(G.points);
    $('cause').textContent = { zap: `Zapped by ${n}'s mozzie bat`, slipper: `Done in by ${n}'s slipper`, duster: `Dusted off by ${n}`, towel: `Snapped out of the air by ${n}'s towel`, paper: `Flattened by ${n}'s newspaper`, spray: `Knocked out by ${n}'s repellent`, bite: `Slapped by ${n}, mid-drink on the ${G.where}`, clap: `Clapped flat by ${n}`, air: `Swatted out of the air by ${n}` }[G.how];
    $('final').textContent = s.toLocaleString(); const rec = !G.debug && s > best; if (rec) { best = s; try { localStorage.setItem('mozzie-best', s); } catch { } } showBest();
    $('rank').textContent = RANKS.filter(r => s >= r[0]).pop()[1] + (rec ? ' New best score.' : best ? ` Your best is ${best.toLocaleString()}.` : '');
    $('s-blood').textContent = G.blood.toFixed(1) + ' µl'; $('s-bites').textContent = G.bites; $('s-dodge').textContent = G.dodged; $('s-time').textContent = `${Math.floor(G.time / 60)}:${String(Math.floor(G.time % 60)).padStart(2, '0')}`; $('again').focus({ preventScroll: true });
    G.onOver?.();
  };
  $('play').onclick = $('again').onclick = begin; $('resume').onclick = resume; $('mute').onclick = () => { const o = !sound.off; sound.mute(o); $('mute').textContent = o ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', o); };

  let clock = 0; const v3 = V(), windNear = p => Math.max(0, ...room.winds.map(w => w.near ? w.near(p) : 0));
  function step(dt) {
    clock += dt; room.update(dt, clock);
    if (mode === 'play') {
      G.time += dt;
      if (!m.dead) { readInput(); m.update(dt, I, G); Risk.update(dt, G); }
      else { deadT += dt; m.vel.y -= dt * 3; m.pos.addScaledVector(m.vel, dt); m.pos.y = Math.max(.03, m.pos.y); m.dizzy = 1; m.pitch = lerp(m.pitch, 1.1, dt * 2); m.loud = 0; m.look(dt, I); cam.rotation.z += deadT * 1.4; if (deadT > 1.5) finish(); }
      people.forEach(p => p.think(dt, G)); hazards.forEach(h => h.update(dt, m, G));
    } else if (mode === 'menu') { people.forEach(p => { p.t += dt; p.moving = 0; p.pose(dt); }); const a = Math.sin(clock * .12) * .16; cam.position.set(1.0 + a, 1.6, .75); cam.rotation.set(-.27, .95 + a * .5, 0, 'YXZ'); }
    sound.tick(m, m.pos.distanceTo(v3.set(2.8, .95, -.45)), clock, mode === 'play', windNear(m.pos));
  }
  function hud(dt) {
    m.body.visible = mode !== 'menu'; $('pts').textContent = Math.round(G.points).toLocaleString(); $('mult').textContent = m.sucking ? '×' + G.mult.toFixed(1) : '';
    $('combo').classList.toggle('on', G.combo > 1); if (G.combo > 1) $('combo-n').textContent = `Combo ${G.combo}`; $('combo-t').style.transform = `scaleX(${clamp(G.comboLeft / TUNE.comboTime, 0, 1)})`;
    people.forEach((p, i) => { const w = rows[i]; w.i.style.transform = `scaleX(${p.sus / 100})`; w.r.className = p.attack || p.sus >= TUNE.attackAt ? 'hot' : p.golden ? 'gold' : p.sus >= 40 ? 'mid' : ''; if (w.s.textContent !== p.state) w.s.textContent = p.state; });
    const L = m.latch, z = L ? L.zone : m.target && m.target.zone, dry = z && !L && z.blood <= .5; $('aim').classList.toggle('on', !!z && !m.dead); if (z) $('aim').style.setProperty('--p', z.blood / TUNE.zoneBlood * 100 + '%');
    $('hint').textContent = m.dead || !z ? '' : L ? L.gust ? 'Wind! Steer into it to hang on' : windNear(m.pos) > .2 ? 'Wind coming. Hang on or let go' : 'Let go to escape' : dry ? 'Sucked dry! Bite somewhere else' : `Hold to bite ${z.person.name}'s ${z.name}, ×${spotOf(z.name).worth}`;
    $('buzzbar').style.transform = `scaleX(${Math.min(1, m.loud)})`; $('buzzword').textContent = m.landed ? 'Resting, silent' : m.latch ? 'Biting' : m.loud < .1 ? 'Gliding, silent' : 'Buzzing'; if (m.full >= .2) $('buzzword').textContent += `, ${Math.round(m.full * 100)}% full`; if ((toastT -= dt) < 0) $('toast').classList.remove('on');
    // Warn about the closest incoming swat, from the side it comes from
    let w = 0; for (const p of people) if (p.attack && p.attack.t < p.attack.wind + TUNE.strike && !m.dead) { const near = clamp(1.4 - p.attack.target.distanceTo(m.pos), 0, 1); w = Math.max(w, near * (.35 + .65 * p.attack.t / p.attack.wind)); const a = p.arms.find(a => a.side === p.attack.side).hand.getWorldPosition(v3); cam.worldToLocal(a); const s = Math.hypot(a.x, a.y) || 1; $('danger').style.setProperty('--dx', 50 - a.x / s * 38 + '%'); $('danger').style.setProperty('--dy', 50 + a.y / s * 38 + '%'); } if (G.threat && !m.dead) { w = Math.max(w, clamp(1.4 - G.threat.near.distanceTo(m.pos), 0, 1) * (.35 + .65 * G.threat.k)); const a = cam.worldToLocal(v3.copy(G.threat.from)), s = Math.hypot(a.x, a.y) || 1; $('danger').style.setProperty('--dx', 50 - a.x / s * 38 + '%'); $('danger').style.setProperty('--dy', 50 + a.y / s * 38 + '%'); }
    if (m.spray > w && !m.dead) { w = m.spray; $('danger').style.setProperty('--dx', '50%'); $('danger').style.setProperty('--dy', '50%'); } $('danger').style.opacity = w;
    const f = +$('flash').style.opacity; if (f > 0) $('flash').style.opacity = Math.max(0, f - dt * 3.5);
    bubs.forEach((b, i) => { b.t -= dt; const h = v3.copy(b.p.headPos); h.y += .24; h.project(cam); const on = b.t > 0 && h.z < 1 && Math.abs(h.x) < 1.25 && mode === 'play'; b.b.style.opacity = on ? 1 : 0; if (on) b.b.style.transform = `translate(${clamp((h.x + 1) / 2 * W, 8, W - 230)}px,${clamp((1 - h.y) / 2 * H - 40, H < 560 ? 60 + i * 40 : 90 + i * 44, H - 150)}px)`; });
  }
  function draw() { const u = post.uniforms; u.eye.value = mode === 'menu' ? 0 : 1; u.dizzy.value = mode === 'menu' || calm ? 0 : m.dizzy; u.haze.value = mode === 'menu' ? 0 : Math.max(m.smoke, m.spray); u.time.value = clock; u.red.value = m.dead && G.how !== 'zap' ? .45 : 0; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(qs, qc); }

  // Main loop, dropping resolution if the device struggles
  let last = 0, slow = 0, frames = 0;
  function frame(now) {
    if (!window.__manual) requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, Math.max(.001, raw));
    if (mode !== 'paused') { const n = dt > .025 ? 2 : 1; for (let i = 0; i < n; i++) step(dt / n); hud(dt); draw(); }
    if (raw < .5 && ++frames > 40) { slow = slow * .95 + raw * .05; if (slow > .03 && ratio > .6) { ratio = Math.max(.6, ratio * .8); size(); slow = 0; frames = 0; } }
  }
  window.mozzie = { G, hazards, begin, pause, resume, sound, step, hud, draw, setMode, reset, keys, cam, get mode() { return mode; } };
  setMode('menu'); requestAnimationFrame(frame); document.fonts?.ready.then(() => { }); 
}
