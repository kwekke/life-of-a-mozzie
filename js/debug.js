// Debug mode, for testing without playing up to a score. Only runs when the address ends in ?debug.
// Every hazard in js/config.js that has a `from` score is listed by itself, so new ones need nothing here.
if (/[?&#]debug\b/.test(location.search + location.hash)) {
  const { G, hazards, begin, resume, pause } = window.mozzie, m = G.mosquito, body = document.body, KEY = 'mozzie-debug';
  const features = hazards.filter(h => h.from !== undefined).map(h => ({ h, name: h.name, normal: h.from }));
  const NORMAL = { score: 0, blood: 0, safe: false, from: {} };
  let opt = { ...NORMAL }; try { opt = { ...NORMAL, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { }
  const save = () => { for (const f of features) f.h.from = opt.from[f.name] ?? f.normal; try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch { } };
  save();

  // The game asks for these: no best scores from test runs, and every run starts where the panel says
  G.debug = true;
  const apply = () => { G.points = opt.score; G.blood = m.belly = opt.blood; G.anger = Math.min(1, opt.blood / TUNE.fullAnger); };
  G.onStart = () => { apply(); open(false); };
  const kill = G.kill; G.kill = (p, A) => { if (!opt.safe) return kill(p, A); if (!m.dead) G.toast(`${p.name} got you (debug: can't be killed)`, 1.5); };

  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const button = (text, onclick, className = '') => el('button', { type: 'button', textContent: text, onclick, className });
  const refresh = []; // puts the current settings back into the fields
  const number = (label, step, get, set) => {
    const i = el('input', { type: 'number', min: 0, step, inputMode: 'numeric' }), put = v => { set(Math.max(0, v)); save(); show(); };
    i.setAttribute('aria-label', label); i.onchange = () => put(i.value === '' ? NaN : +i.value); refresh.push(() => i.value = get());
    const nudge = (sign, word) => { const b = button(sign > 0 ? '+' : '−', () => put(get() + sign * step)); b.setAttribute('aria-label', `${label}: ${word} ${step}`); return b; };
    return el('div', { className: 'num' }, nudge(-1, 'less'), i, nudge(1, 'more'));
  };
  const show = () => refresh.forEach(f => f());
  const row = (label, ...kids) => el('div', { className: 'row' }, el('span', { textContent: label }), ...kids);

  const safe = el('input', { type: 'checkbox', onchange: () => { opt.safe = safe.checked; save(); } }); refresh.push(() => safe.checked = opt.safe);
  // Test runs keep their own list of achievements; this empties it, so all of them can be earned again
  let forgetT; const forget = button('Reset achievements', () => { G.forgetAchievements(); forget.textContent = 'Reset. Earn them again'; clearTimeout(forgetT); forgetT = setTimeout(() => forget.textContent = 'Reset achievements', 2500); }, 'main'); forget.setAttribute('aria-live', 'polite');
  const panel = el('section', { id: 'debug' },
    el('header', {}, el('h2', { textContent: 'Debug' }), button('Close', () => open(false))),
    row('Achievements', forget),
    el('h3', { textContent: 'Features that start at a score' }),
    ...features.flatMap(f => [row(f.name, number(`${f.name} starts at`, 1000, () => f.h.from, v => { opt.from[f.name] = isNaN(v) ? f.normal : v; }), button('Test it', () => { opt.score = f.h.from; save(); begin(); }, 'main')), ...(f.h.tries ? [el('div', { className: 'tries' }, ...f.h.tries.map(t => button(t.label, () => { begin(); t.run(G); })))] : [])]),
    el('h3', { textContent: 'Every run starts with' }),
    row('Score', number('Starting score', 1000, () => opt.score, v => { opt.score = v || 0; })),
    row('Blood, µl', number('Starting blood', 5, () => opt.blood, v => { opt.blood = v || 0; })),
    el('p', { textContent: `More blood makes the family angrier. Rackets come out above ${TUNE.racketFrom * TUNE.fullAnger} µl, and they are at their worst from ${TUNE.fullAnger} µl.` }),
    el('label', {}, safe, "Can't be killed"),
    el('footer', {}, button('Start new run', begin, 'main'), button('Use in this run', () => { apply(); open(false); resume(); }, 'running'), button('Back to normal', () => { opt = { ...NORMAL, from: {} }; save(); show(); }))
  );
  const open = on => { if (on) { pause(); document.exitPointerLock?.(); show(); } panel.classList.toggle('on', on); };
  const tab = button('Debug', () => open(!panel.classList.contains('on'))); tab.id = 'debug-tab';
  body.append(tab, panel);
  addEventListener('keydown', e => { if (e.code === 'Backquote' && !e.repeat) { e.preventDefault(); open(!panel.classList.contains('on')); } });
}
