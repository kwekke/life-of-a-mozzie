// Hidden achievements. The player only sees the ones they have earned: a toast at the time, and the list on the end screen.
//
// To add one, add a line to ACHIEVEMENTS, then either
//   give it `on` and `when`: `when(G, run, e)` is asked at each 'bite', 'dodge', 'swatted' or 'tick' and returns true once it is earned,
//   or leave those out and call G.earn('its id') from the feature's own code.
// `e` says what happened: bite {zone, person, taken, dry}, dodge {person, gap, racket}, swatted {person, biting}. `run` is this run's notes.
// Never change an `id` after release: it is what players' browsers remember.
const ACHIEVEMENTS = [
  { id: 'first-bite', name: 'First blood', how: 'Bit someone for the first time', on: 'bite', when: () => true },
  { id: 'dry', name: 'Last drop', how: 'Drank one spot dry', on: 'bite', when: (G, run, e) => e.dry },
  { id: 'family', name: 'Family meal', how: 'Bit everyone in the room in one run', on: 'bite', when: (G, run) => run.people.size === G.people.length },
  { id: 'head-toe', name: 'Head to toe', how: 'Bit a face and a foot in one run', on: 'bite', when: (G, run) => [/cheek|nose|ear$/, /foot|ankle/].every(part => [...run.spots].some(s => part.test(s))) },
  { id: 'bold', name: 'Bold move', how: 'Bit someone who was hunting you', on: 'bite', when: (G, run, e) => e.person.mode === 'hunt' },
  { id: 'smoke', name: 'Smoke break', how: 'Bit someone in the mosquito coil smoke', on: 'bite', when: G => G.mosquito.smoke > .35 },
  { id: 'unnoticed', name: 'Never noticed', how: 'Drank 10 µl before anyone got suspicious', on: 'tick', when: (G, run) => G.blood >= 10 && !run.noticed },
  { id: 'full', name: 'Full tank', how: 'Drank 50 µl in one run', on: 'tick', when: G => G.blood >= 50 },
  { id: 'close', name: 'Close shave', how: 'Dodged a swat that almost got you', on: 'dodge', when: (G, run, e) => e.gap < .2 },
  { id: 'dodge-10', name: "Can't catch me", how: 'Dodged 10 swats in one run', on: 'dodge', when: G => G.dodged >= 10 },
  { id: 'racket', name: 'Not today', how: 'Dodged an electric racket', on: 'dodge', when: (G, run, e) => e.racket },
  { id: 'all-up', name: 'Everybody up', how: 'Got the whole family on their feet at once', on: 'tick', when: G => G.people.every(p => p.mode !== 'sit' && p.st > .9) },
  { id: 'score-10k', name: 'Five figures', how: 'Scored 10,000 in one run', on: 'tick', when: G => G.points >= 10000 },
  { id: 'coil', name: 'Auntie has had enough', how: 'Made Auntie light a mosquito coil' }, // earned in js/coil.js
  { id: 'greedy', name: 'Worth it', how: 'Got swatted in the middle of a bite', on: 'swatted', when: (G, run, e) => e.biting }
];

{
  const { G, hazards } = window.mozzie, m = G.mosquito, $ = id => document.getElementById(id);
  const TOAST = 4.5, HURRY = 2.2; // seconds on screen, and when more are waiting
  // Debug runs keep their own list, so testing never fills in the real one
  const key = () => G.debug ? 'mozzie-achievements-debug' : 'mozzie-achievements';
  let earned = [], fresh = new Set(), run = {}, queue = [], left = 0;
  const load = () => { try { const a = JSON.parse(localStorage.getItem(key())); if (Array.isArray(a)) earned = a; else earned = []; } catch { } };
  const save = () => { try { localStorage.setItem(key(), JSON.stringify(earned)); } catch { } };

  G.earn = id => {
    const a = ACHIEVEMENTS.find(a => a.id === id); if (!a || earned.includes(id)) return;
    earned.push(id); fresh.add(id); save(); queue.push(a);
  };
  G.forgetAchievements = () => { earned = []; fresh.clear(); queue = []; left = 0; $('earned').classList.remove('on'); save(); if (m.dead) G.onOver(); };
  const tell = (on, e) => { for (const a of ACHIEVEMENTS) if (a.on === on && !earned.includes(a.id) && a.when(G, run, e)) G.earn(a.id); };

  // Listen in on the rules, without changing them
  const { bitten, missed, kill } = G;
  G.bitten = (z, taken, dry, ...more) => { bitten(z, taken, dry, ...more); run.people.add(z.person); run.spots.add(z.name); tell('bite', { zone: z, person: z.person, taken, dry }); };
  G.missed = (p, A, ...more) => { const n = G.dodged, gap = A.target.distanceTo(m.pos), racket = p.racketOut; missed(p, A, ...more); if (G.dodged > n) tell('dodge', { person: p, gap, racket }); };
  G.kill = (p, ...more) => { const was = m.dead, biting = !!m.latch; kill(p, ...more); if (m.dead && !was) tell('swatted', { person: p, biting }); };

  // Reset and updated along with everything else that happens during a run
  hazards.push({
    reset() { load(); fresh.clear(); run = { people: new Set(), spots: new Set(), noticed: false }; queue = []; left = 0; $('earned').classList.remove('on'); },
    update(dt) {
      if (!m.dead) { if (G.people.some(p => p.sus >= 40)) run.noticed = true; tell('tick'); }
      left -= dt; if (left < 0) $('earned').classList.remove('on');
      if (queue.length && left < -.3) { const a = queue.shift(); $('earned-name').textContent = a.name; $('earned-how').textContent = a.how; $('earned').classList.add('on'); left = queue.length ? HURRY : TOAST; [660, 880, 1100].forEach((f, i) => setTimeout(() => G.sound.note(f, .22), i * 90)); }
    }
  });

  // The end screen: this run's new ones first, then the rest, latest first
  G.onOver = () => {
    const el = (tag, className, ...kids) => { const e = document.createElement(tag); e.className = className; e.append(...kids); return e; };
    const got = earned.map(id => ACHIEVEMENTS.find(a => a.id === id)).filter(Boolean).reverse(), isNew = a => fresh.has(a.id);
    $('feats').style.display = got.length ? '' : 'none'; // nothing here may hint that there is more to find
    $('feats-list').replaceChildren(...[...got.filter(isNew), ...got.filter(a => !isNew(a))].map(a => el('li', isNew(a) ? 'new' : '', el('b', '', a.name), ...(isNew(a) ? [el('em', '', 'New')] : []), el('span', '', a.how))));
    $('feats-list').scrollTop = 0;
  };
}
