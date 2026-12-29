// Moving air. A wind has at(pos, out), which adds its velocity at pos to out. A room lists its winds.
const windAt = (winds, pos, out) => { out.set(0, 0, 0); for (const w of winds) w.at(pos, out); return out; };

// A standing fan blows a widening cone out of its face (the head's +z), strongest up close and along the middle.
function standingWind(head, speed) {
  const from = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), d = new THREE.Vector3();
  const width = a => .26 + .2 * a, along = a => speed / (1 + (a * .3) ** 2);
  return {
    // Call after turning the head
    aim() { head.updateWorldMatrix(true, false); head.getWorldPosition(from); dir.set(0, 0, 1).transformDirection(head.matrixWorld); side.set(0, 1, 0).cross(dir).normalize(); up.copy(dir).cross(side); },
    // 0 to 1: how close pos is to the stream, from well outside it, so you can hear it coming
    near(pos) { d.copy(pos).sub(from); const a = d.dot(dir); return a <= 0 ? 0 : Math.max(0, 1 - Math.sqrt(Math.max(0, d.lengthSq() - a * a)) / (width(a) * 2.2)); },
    at(pos, out) { d.copy(pos).sub(from); const a = d.dot(dir); if (a <= 0) return; const r2 = Math.max(0, d.lengthSq() - a * a), k = 1 - r2 / width(a) ** 2; if (k > 0) out.addScaledVector(dir, along(a) * k); },
    // Faint streaks that show where the air goes and how fast
    streaks(scene) {
      if (matchMedia('(prefers-reduced-motion:reduce)').matches) return () => { };
      const N = 60, far = 5, p = new Float32Array(N * 6), c = new Float32Array(N * 8), g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(p, 3), col = new THREE.BufferAttribute(c, 4); g.setAttribute('position', pos); g.setAttribute('color', col);
      const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })); lines.frustumCulled = false; scene.add(lines);
      const q = Array.from({ length: N }, (_, i) => ({ a: .15 + far * i / N, r: Math.sqrt(Math.random()) * .8, t: Math.random() * 6.283 }));
      return dt => {
        q.forEach((s, i) => {
          s.a += along(s.a) * (1 - s.r * s.r) * dt; if (s.a > far) { s.a = .15; s.r = Math.sqrt(Math.random()) * .8; s.t = Math.random() * 6.283; }
          const v = along(s.a) * (1 - s.r * s.r), fade = .3 * Math.min(1, (s.a - .1) * 4, (far - s.a) * 1.5);
          for (let e = 0; e < 2; e++) { const a = s.a - (e ? .14 * v : 0), r = s.r * width(a); d.copy(from).addScaledVector(dir, a).addScaledVector(side, Math.cos(s.t) * r).addScaledVector(up, Math.sin(s.t) * r); d.toArray(p, i * 6 + e * 3); c.set([1, 1, 1, e ? 0 : Math.max(0, fade)], i * 8 + e * 4); }
        }); pos.needsUpdate = col.needsUpdate = true;
      };
    }
  };
}

// A ceiling fan pushes air straight down under its blades, fading toward the floor.
function ceilingWind(fan, speed) {
  return { at(pos, out) { const D = Math.hypot(pos.x - fan.x, pos.z - fan.z); if (D < fan.r * 1.3 && pos.y < fan.y) out.y -= speed * (1 - D / (fan.r * 1.3)) * pos.y / fan.y; } };
}
