// Every sound is synthesised, so there are no audio files.
class Sound {
  // Phones start or leave audio suspended until a finished touch, so this runs on every tap until it is really running.
  unlock() {
    if (!this.c) return;
    if (this.c.state !== 'running') this.c.resume()?.catch?.(() => { });
    // iPhones treat Web Audio like a ringtone and mute it with the silent switch. Ask to be treated like media instead,
    // and keep a silent clip playing for iOS versions that lack that setting.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
    if (/iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1) {
      if (!this.quiet) {
        const n = 8000, b = new Uint8Array(44 + n).fill(128), d = new DataView(b.buffer), s = (o, t) => [...t].forEach((c, i) => b[o + i] = c.charCodeAt(0));
        s(0, 'RIFF'); d.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); s(36, 'data'); d.setUint32(40, n, true);
        this.quiet = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); this.quiet.loop = true;
      }
      if (this.quiet.paused && !this.off) this.quiet.play().catch(() => { });
    }
  }
  sleep() { this.quiet?.pause(); this.c?.suspend(); }
  start() {
    if (this.c) { this.unlock(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.c = new AC(), o = this.out = c.createGain(); this.level = matchMedia('(pointer:coarse)').matches ? 1.9 : .7; // phone speakers are small
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 12; o.gain.value = this.off ? 0 : this.level; o.connect(lim); lim.connect(c.destination);
    const nb = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.wg = c.createGain(); this.wg.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600; f.connect(this.wg); this.wg.connect(o);
    this.w = [['sawtooth', 1, .5], ['triangle', 2.01, .35], ['sawtooth', 1.007, .35]].map(([t, m, g]) => { const s = c.createOscillator(), a = c.createGain(); s.type = t; a.gain.value = g; s.connect(a); a.connect(f); s.start(); return [s, m]; });
    const loop = (type, fr, q, g) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = fr; b.Q.value = q; a.gain.value = g; s.connect(b); b.connect(a); a.connect(o); s.start(); return a; };
    loop('lowpass', 160, .5, .16); this.tv = loop('bandpass', 700, 1.4, .02); this.gulp = loop('bandpass', 380, 6, 0); this.air = loop('bandpass', 420, .6, 0);
    this.unlock();
  }
  mute(m) { this.off = m; if (this.c) this.out.gain.value = m ? 0 : this.level; if (m) this.quiet?.pause(); else this.unlock(); }
  tick(m, tvDist, t, live, near = 0) {
    if (!this.c) return; const n = this.c.currentTime, f = 395 + m.vel.length() * 95 + Math.sin(t * 23) * 9 + Math.sin(t * 2.6) * 70 * m.smoke;
    this.w.forEach(([s, k]) => s.frequency.setTargetAtTime(f * k, n, .04)); this.wg.gain.setTargetAtTime(live && !m.dead ? m.loud * .13 : 0, n, .05);
    this.air.gain.setTargetAtTime(live && !m.dead ? Math.max(Math.min(2, m.wind.length()), near * .6) * .12 : 0, n, .15);
    this.tv.gain.setTargetAtTime(.05 / (1 + tvDist * tvDist) * (1 + Math.sin(t * 7) * .5 * Math.sin(t * 2.3)), n, .1); this.gulp.gain.setTargetAtTime(m.sucking ? Math.max(0, Math.sin(t * 13)) * .5 : 0, n, .02);
  }
  burst(type, f0, f1, q, g, dur, att = .003) { if (!this.c) return; const c = this.c, n = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, n); b.frequency.exponentialRampToValueAtTime(f1, n + dur); a.gain.setValueAtTime(.0001, n); a.gain.exponentialRampToValueAtTime(g, n + att); a.gain.exponentialRampToValueAtTime(.0001, n + dur); s.connect(b); b.connect(a); a.connect(this.out); s.start(n, Math.random()); s.stop(n + dur + .05); }
  whoosh(d) { this.burst('bandpass', 200, 1500, 1.6, .5, d + .12, d * .95); }
  slap(near) { this.burst('bandpass', 1900, 500, .7, .5 + near, .13); this.burst('lowpass', 260, 60, .7, .6 + near, .2); }
  strike() { this.burst('highpass', 1800, 4200, .8, .5, .35, .02); }
  zap() { for (let i = 0; i < 6; i++) setTimeout(() => this.burst('highpass', 3000, 6000, 1, .7, .05), i * 55); }
  note(f, d = .12, g = .12) { if (!this.c) return; const c = this.c, n = c.currentTime, s = c.createOscillator(), a = c.createGain(); s.type = 'triangle'; s.frequency.value = f; a.gain.setValueAtTime(g, n); a.gain.exponentialRampToValueAtTime(.0001, n + d); s.connect(a); a.connect(this.out); s.start(); s.stop(n + d); }
}
