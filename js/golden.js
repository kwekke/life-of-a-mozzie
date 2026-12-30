// Golden moments: now and then someone seated dozes off or gets lost in their phone. They notice less, and their blood
// is worth double until it passes or they wake up. person.golden is {kind, left} while it lasts, otherwise null.
class GoldenMoments {
  // o: {from: score, first: seconds before the first one, every: [min, max] seconds between them, lasts: seconds}
  constructor(scene, o) {
    Object.assign(this, o); this.bits = [];
    this.tries = Object.entries(GOLDEN).map(([kind, g]) => ({ label: g.label, run: G => this.start(G, kind) })); // buttons in debug mode
    const glint = canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,244,205,1)'); r.addColorStop(.3, 'rgba(255,196,60,.75)'); r.addColorStop(1, 'rgba(255,180,40,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    const zed = canvasTex(64, 64, g => { g.font = '900 54px "Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = 'rgba(40,20,50,.8)'; g.strokeText('Z', 32, 34); g.fillStyle = '#ffe08a'; g.fillText('Z', 32, 34); });
    for (let i = 0; i < 17; i++) { const z = i < 3, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: z ? zed : glint, transparent: true, opacity: 0, depthWrite: false })); s.userData = { z, k: z ? i / 3 : (i - 3) / 14, a: rnd(6.283), r: rnd(.3, .16) }; s.visible = false; scene.add(s); this.bits.push(s); }
    this.reset();
  }

  reset() { if (this.who) this.shine(0); this.who = null; this.wait = this.first; this.t = 0; this.bits.forEach(s => s.visible = false); }

  shine(k) { const s = this.lit; s.emissive.set('#ff9d1e'); s.emissiveIntensity = k; }

  start(G, kind) {
    if (this.who) return;
    const free = G.people.filter(p => p.mode === 'sit' && !p.attack && !p.errand && !p.hunt && p.sus < 65 && (kind ? p.def.golden?.includes(kind) : p.def.golden?.length));
    if (!free.length) { this.wait = 2; return; }
    const p = this.who = pick(free); this.lit = p.B.skin.material; kind ||= pick(p.def.golden); p.golden = { kind, left: this.lasts }; p.sus = Math.min(p.sus, 15); this.t = 0;
    G.toast(`${p.name} ${GOLDEN[kind].starts}. Double points!`, 3); G.say(p, kind, true); G.sound.note(660, .2); setTimeout(() => G.sound.note(990, .35), 120);
  }

  end(G, woken) { const p = this.who; this.shine(0); p.golden = null; this.who = null; this.wait = rnd(this.every[1], this.every[0]); this.bits.forEach(s => s.visible = false); if (!G.mosquito.dead) G.say(p, woken ? 'woken' : 'goldenOver', true); }

  update(dt, m, G) {
    const p = this.who;
    if (!p) { if (!m.dead && G.points >= this.from && (this.wait -= dt) < 0) this.start(G); return; }
    const D = p.golden; D.left -= dt; this.t += dt;
    // A bite that goes on too long, or anything that gets them up, breaks the spell
    const woken = p.sus >= TUNE.attackAt || p.mode !== 'sit' || p.attack; if (woken || D.left <= 0) { this.end(G, woken); return; }
    this.shine((.2 + Math.sin(this.t * 4) * .07) * Math.min(1, this.t * 2, D.left));
    if (D.kind === 'doze' && (this.t % 3.2) < dt) G.sound.burst('lowpass', 140, 330, 3, .5 / (1 + 3 * m.pos.distanceTo(p.headPos)), 1.1, .7); // a snore
    const h = p.headPos;
    for (const s of this.bits) {
      const u = s.userData; s.visible = !u.z || D.kind === 'doze'; const k = (this.t * (u.z ? .33 : .28) + u.k) % 1;
      if (u.z) { s.position.set(h.x + .1 + k * .1 + Math.sin(k * 7) * .02, h.y + .1 + k * .32, h.z); s.scale.setScalar(.035 + k * .06); }
      else { s.position.set(h.x + Math.cos(u.a + this.t * .5) * u.r, h.y - .45 + k * .85, h.z + Math.sin(u.a + this.t * .5) * u.r); s.scale.setScalar(.05); }
      s.material.opacity = Math.sin(Math.PI * k) * Math.min(1, s.position.distanceTo(m.pos) * 5);
    }
  }
}
