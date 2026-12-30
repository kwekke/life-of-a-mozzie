// All textures are painted at load, so the game ships with no image files.
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const pick = a => a[Math.floor(Math.random() * a.length)];
function speckle(g, w, h, n, colours, r0, r1, alpha = 1) {
  g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) { g.fillStyle = pick(colours); g.beginPath(); g.ellipse(rnd(w), rnd(h), rnd(r1, r0), rnd(r1, r0), rnd(3), 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
const TEX = {
  floor: () => canvasTex(1024, 1024, (g, w, h) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = pick(['#d9cfbd', '#d5cab6', '#dcd3c3']); g.fillRect(i * 512, j * 512, 512, 512); }
    speckle(g, w, h, 5200, ['#a58d6e', '#8e8577', '#efe8da', '#b9a083', '#7c6a58'], 1, 5, .55);
    g.strokeStyle = '#8f8574'; g.lineWidth = 5;
    for (const p of [0, 512, 1024]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); }
  }, [5, 4.2]),
  wall: (base, dots) => canvasTex(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); speckle(g, w, h, 2600, dots, 1, 7, .1); }, [3, 1.5]),
  wood: (base, dark, rep) => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.strokeStyle = dark;
    for (let y = 0; y < h; y += 5) { g.globalAlpha = rnd(.38, .06); g.lineWidth = rnd(3, .6); g.beginPath(); const p = rnd(6), a = rnd(9); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / 80 + p) * a); g.stroke(); }
  }, rep || [1, 1]),
  weave: (a, b, rep) => canvasTex(128, 128, (g, w, h) => {
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * 8, y * 8, 8, 8); g.fillStyle = 'rgba(0,0,0,.14)'; (x + y) % 2 ? g.fillRect(x * 8, y * 8 + 6, 8, 2) : g.fillRect(x * 8 + 6, y * 8, 2, 8); }
  }, rep),
  skin: (base, dots) => canvasTex(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); speckle(g, w, h, 900, dots, 3, 16, .07); speckle(g, w, h, 5000, dots, .6, 1.5, .3); }, [2, 2]),
  pores: () => { const t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#999'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1700, ['#444', '#666', '#ccc'], .8, 2.4, .6); }, [5, 9]); t.colorSpace = THREE.NoColorSpace; return t; },
  floral: () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#b03a5b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { const x = rnd(w), y = rnd(h), r = rnd(30, 14); g.fillStyle = pick(['#ffd9a0', '#fff1e4', '#f58f7c', '#6fb7a8']); for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * 1.257) * r * .6, y + Math.sin(k * 1.257) * r * .6, r * .5, r * .34, k * 1.257, 0, 7); g.fill(); } g.fillStyle = '#7c1f3b'; g.beginPath(); g.arc(x, y, r * .2, 0, 7); g.fill(); }
  }, [2, 1]),
  // Tops drawn to fit the body once around: the front is at the left and right edges, the back in the middle, the shoulders in the top quarter
  singlet: skin => canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,115,100,.16)'; g.lineWidth = 2; for (let x = 0; x < w; x += 9) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    const hole = (x, y, rx, ry) => { g.fillStyle = skin; g.strokeStyle = '#d5d1c2'; g.lineWidth = 7; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.stroke(); };
    for (const x of [256, 768]) hole(x, 40, 92, 118); for (const x of [0, w]) hole(x, 30, 100, 122); hole(512, 20, 100, 70); g.fillStyle = skin; g.fillRect(0, 0, w, 26);
  }),
  pyjama: () => canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#c9dcea'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { g.fillStyle = '#2f5f9a'; g.fillRect(x, 0, 11, h); g.fillStyle = '#fff'; g.fillRect(x + 19, 0, 4, h); } }, [2, 1]),
  plain: c => canvasTex(8, 8, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); }),
  greenTee: () => canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#3a5229'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, ['#2f4521', '#476233'], 1, 3, .25); g.fillStyle = '#0d1409'; g.textAlign = 'center'; g.font = '900 62px "Passion One",Arial Black,sans-serif'; for (const x of [0, w]) g.fillText('ARMY', x, 268); }),
  classTee: () => canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#ffc94d'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; for (const x of [0, w]) { g.fillStyle = '#d8343f'; g.font = '900 104px "Passion One",Arial Black,sans-serif'; g.fillText('4E2', x, 232); g.font = '700 27px sans-serif'; g.fillText('best class', x, 266); } }),
  // Running shorts with piping down the sides and round the hem
  sports: (c, trim) => canvasTex(512, 128, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = trim; for (const x of [128, 384]) g.fillRect(x - 13, 0, 26, h); g.fillRect(0, 0, w, 9); }),
  blob: () => canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(30,18,10,.62)'); r.addColorStop(1, 'rgba(30,18,10,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }),
  news: () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e4dfd1'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2926'; g.fillRect(12, 14, 232, 26); g.fillRect(12, 50, 150, 12); g.fillStyle = '#8f8a80'; g.fillRect(172, 50, 72, 70); g.fillStyle = '#77736b'; for (let x = 12; x < 240; x += 80) for (let y = 72; y < 248; y += 7) if (x < 160 || y > 128) g.fillRect(x, y, 60 + rnd(10), 2.5); }),
  smoke: () => canvasTex(128, 128, (g, w) => { for (let i = 0; i < 26; i++) { const x = 64 + rnd(26, -26), y = 64 + rnd(26, -26), q = rnd(36, 16), r = g.createRadialGradient(x, y, 0, x, y, q); r.addColorStop(0, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); } }),
  // The block opposite, at night, with its common corridors
  outside: () => canvasTex(2048, 1024, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#131a3d'); s.addColorStop(.55, '#4a3560'); s.addColorStop(1, '#c4694f'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    const block = (x, bw, top, col, num, fh) => {
      g.fillStyle = col; g.fillRect(x, top, bw, h - top);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + bw * .9, top, bw * .1, h);
      for (let y = top + 34; y < h; y += fh) {
        g.fillStyle = '#2a2233'; g.fillRect(x + 10, y, bw * .88, fh * .56);
        for (let u = x + 16; u < x + bw * .86; u += 46) {
          const lit = Math.random();
          g.fillStyle = lit > .62 ? pick(['#ffd98a', '#fff0c9', '#cfe6ff', '#ffc46b']) : '#3b3148'; g.fillRect(u, y + 5, 26, fh * .4);
          g.fillStyle = 'rgba(20,14,28,.6)'; g.fillRect(u + 12, y + 5, 2, fh * .4);
          if (Math.random() > .86) for (let k = 0; k < 4; k++) { g.fillStyle = pick(['#e96f5b', '#f4e9d8', '#5fa8c9', '#f2c14e']); g.fillRect(u + k * 9, y + fh * .5, 7, 15); }
        }
        g.fillStyle = 'rgba(255,240,220,.35)'; g.fillRect(x, y + fh * .56, bw * .9, 5);
      }
      g.fillStyle = '#fff3df'; g.font = '900 88px "Passion One",Arial Black,sans-serif'; g.fillText(num, x + bw * .9 - 160, top + 118);
    };
    block(40, 620, 250, '#a8604f', '417', 58); block(760, 760, 90, '#c98c5f', '418', 66); block(1580, 440, 330, '#7d6a8f', '420', 50);
    g.fillStyle = '#121c1a'; for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(rnd(w), h - rnd(70), rnd(80, 30), 0, 7); g.fill(); }
  }),
  calendar: () => canvasTex(256, 384, (g, w, h) => {
    g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#c3202b'; g.fillRect(0, 0, w, 74);
    g.fillStyle = '#fbe3a2'; g.font = '700 32px sans-serif'; g.textAlign = 'center'; g.fillText('福  AUGUST', w / 2, 49);
    g.fillStyle = '#c3202b'; g.font = '900 190px "Passion One",Arial Black,sans-serif'; g.fillText('9', w / 2, 256);
    g.font = '700 27px sans-serif'; g.fillText('National Day', w / 2, 304); g.fillStyle = '#555'; g.font = '20px sans-serif'; g.fillText('Public holiday', w / 2, 342);
  }),
  flyer: () => canvasTex(256, 360, (g, w, h) => {
    g.fillStyle = '#f6d21f'; g.fillRect(0, 0, w, h); g.fillStyle = '#16130a'; g.textAlign = 'center'; g.font = '900 54px "Passion One",Arial Black,sans-serif'; g.fillText('DENGUE', w / 2, 64); g.fillText('ALERT', w / 2, 116);
    g.lineWidth = 6; g.strokeStyle = '#16130a'; g.beginPath(); g.ellipse(128, 206, 13, 42, .5, 0, 7); g.fill(); for (const k of [-1, 1]) for (const y of [-22, 0, 22]) { g.beginPath(); g.moveTo(128, 200 + y * .4); g.lineTo(128 + k * 44, 184 + y); g.lineTo(128 + k * 60, 226 + y); g.stroke(); }
    g.font = '700 22px sans-serif'; g.fillText('Tip out standing water', w / 2, 310); g.fillText('every week', w / 2, 338);
  }),
  photo: k => canvasTex(256, 192, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, ['#8fc6e0', '#e8b27d'][k]); s.addColorStop(1, ['#4d8b57', '#8c4a3e'][k]); g.fillStyle = s; g.fillRect(0, 0, w, h);
    [[70, 40], [122, 36], [172, 26]].forEach(([x, r], i) => { g.fillStyle = ['#e9e3d6', '#b03a5b', '#f0b429'][i]; g.beginPath(); g.ellipse(x, 192, r, r * 1.7, 0, 0, 7); g.fill(); g.fillStyle = '#c98f67'; g.beginPath(); g.arc(x, 188 - r * 2, r * .58, 0, 7); g.fill(); g.fillStyle = i ? '#1c1512' : '#ddd'; g.beginPath(); g.arc(x, 183 - r * 2, r * .6, Math.PI, 7); g.fill(); });
  })
};
