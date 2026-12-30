// Plays the real game in a real browser. Fails on any error, any blank or purple screen, and anyone ending up outside the room.
// Family members, weapons and golden moments are read from js/config.js, so new ones are tested without changing this file.
const { describe, test, before, after } = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const GAME = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
let browser; before(async () => { browser = await chromium.launch(); }); after(() => browser?.close());

// Opens the game, runs the play, then checks nothing went wrong on the way
async function game(play, { query = '', ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: 480, height: 270 }, ...options }), wrong = [];
  try {
    // Nothing leaves the machine: no fonts, and no test runs in the player count
    await context.route(/^https?:/, r => { if (/goatcounter/.test(r.request().url())) wrong.push('A test run was sent to the player counter'); return r.fulfill({ body: '' }); });
    const page = await context.newPage(); page.setDefaultTimeout(120000);
    page.on('pageerror', e => wrong.push(e.stack || e.message)); page.on('console', m => { if (m.type() === 'error') wrong.push(m.text()); });
    page.on('requestfailed', r => { if (r.url().startsWith('file:')) wrong.push(`Missing file: ${r.url()}`); });
    await page.addInitScript({ path: path.join(__dirname, 'player.js') }); await page.goto(GAME + query);
    let failed; try { await play(page); } catch (e) { failed = e; }
    // A crash in the game explains a failed step better than the step does
    if (wrong.length) assert.fail(`The game broke:\n${[...new Set(wrong)].slice(0, 5).join('\n')}${failed ? `\n\nand then: ${failed.message}` : ''}`);
    if (failed) throw failed;
  } finally { await context.close(); }
}
// On the browser's own clock. Without a graphics card a frame can take a second, so only the tests about real frames use this
const playFor = (page, seconds) => page.evaluate(() => mozzie.G.time).then(t => page.waitForFunction(t => mozzie.G.time > t, t + seconds));
// On the test's clock, with the test's own keys, clicks and touches doing the flying
const takeOver = page => page.evaluate(() => Player.takeOver()), skip = (page, seconds) => page.evaluate(s => { Player.run(s, { hands: true }); }, seconds);

// A few at a time: each has its own page, and most of the time goes on drawing
describe('Mozzie', { concurrency: 2 }, () => {

test('a golden moment does not freeze the game or turn the screen purple', () => game(async page => {
  await page.click('#play'); await page.keyboard.down('KeyW'); await playFor(page, .3); await page.keyboard.up('KeyW');
  // Exactly as it comes up in play: enough points, and the wait is over
  await page.evaluate(() => { mozzie.G.points = 500; mozzie.hazards.find(h => h instanceof GoldenMoments).wait = 0; });
  await page.waitForFunction(() => mozzie.G.people.some(p => p.golden)); await playFor(page, .5); await page.evaluate(() => Player.nextPicture());
  await page.setViewportSize({ width: 560, height: 300 }); await playFor(page, .3); await page.evaluate(() => Player.nextPicture());
}));

test('start, pause, carry on, die and play again', () => game(async page => {
  await page.evaluate(() => Player.nextPicture()); await page.click('#play'); await playFor(page, .3);
  await page.keyboard.press('KeyP'); await page.click('#resume'); await playFor(page, .3); await page.evaluate(() => Player.nextPicture());
  await takeOver(page);
  await page.evaluate(() => { mozzie.G.points = 1234; mozzie.G.kill(mozzie.G.people[0], {}); }); await skip(page, 2);
  await page.waitForSelector('#over', { state: 'visible' }); assert.match(await page.textContent('#cause'), /by Uncle/); assert.match(await page.textContent('#final'), /1.?234/);
  await page.click('#again'); await skip(page, .3); assert.ok(await page.evaluate(() => mozzie.mode === 'play' && mozzie.G.points < 1234));
}));

test('plays on an upright phone', () => game(async page => {
  await takeOver(page); await page.tap('#play'); await skip(page, .1); const box = await page.locator('#stick').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2, from = await page.evaluate(() => mozzie.G.mosquito.pos.toArray());
  const cdp = await page.context().newCDPSession(page), touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', { x, y }); await touch('touchMove', { x: x + 40, y }); await skip(page, .5); await touch('touchEnd');
  const [moved, turned] = await page.evaluate(a => [mozzie.G.mosquito.pos.distanceTo(new THREE.Vector3(...a)), document.body.classList.contains('turned')], from);
  assert.ok(turned, 'the page should be turned to landscape'); assert.ok(moved > .1, 'the stick should fly the mosquito');
}, { viewport: { width: 270, height: 480 }, hasTouch: true, isMobile: true }));

test('golden moments, for everyone who has them', () => game(page => page.evaluate(() => {
  Player.takeOver();
  for (const p of mozzie.G.people) for (const o of p.outfits) for (const kind of p.def.golden || []) {
    try {
      // Once left alone until it passes, once bitten until they wake
      for (const bite of [false, true]) { Player.start({ safe: true }); Player.begin('golden', o.name, kind); if (!Player.run(40, { prey: bite ? p : mozzie.G.people.find(q => q !== p), until: () => !p.golden })) throw new Error('it never ended'); Player.run(1); }
    } catch (e) { e.message = `${o.name}, ${kind}: ${e.message}`; throw new Error(`${e.message}\n${e.stack}`); }
  }
})));

test('hunts, for everyone with every weapon', () => game(page => page.evaluate(() => {
  Player.takeOver(); const { G } = mozzie;
  for (const p of G.people) for (const o of p.outfits) for (const w of p.def.hunts || []) {
    try {
      Player.start({ safe: true }); Player.begin('hunts', o.name, w); if (!Player.run(60, { prey: p, until: () => !p.hunt })) throw new Error('the hunt never ended');
      // Again, and this time a hit counts. If they never land one, count one anyway to see the end screen
      Player.start(); Player.begin('hunts', o.name, w); if (!Player.run(15, { prey: p, until: () => G.mosquito.dead })) G.kill(p, { how: w === 'spray' ? 'spray' : p.tool?.how });
      if (!Player.run(3, { until: () => mozzie.mode === 'dead' })) throw new Error('no end screen');
      const cause = document.getElementById('cause').textContent; if (!cause || /undefined|null/.test(cause)) throw new Error(`the end screen says "${cause}"`);
    } catch (e) { throw new Error(`${o.name}, ${w}: ${e.message}\n${e.stack}`); }
  }
})));

test('the mosquito coil', () => game(page => page.evaluate(() => {
  Player.takeOver(); const coil = mozzie.hazards.find(h => h instanceof MosquitoCoil);
  Player.start({ safe: true, points: coil.from }); if (!Player.run(60, { until: () => coil.age >= 0 })) throw new Error('nobody lit the coil'); Player.run(40);
  Player.start(); if (coil.age >= 0) throw new Error('the coil is still burning in the next run'); Player.run(2);
})));

test('long runs from zero, with everything turning up by itself', () => game(async page => {
  for (const seed of [1, 2, 3]) {
    const r = await page.evaluate(seed => {
      if (!window.__manual) Player.takeOver(); Player.seed(seed); const { G, hazards } = mozzie, seen = { golden: false, hunt: false, coil: false }, coil = hazards.find(h => h instanceof MosquitoCoil);
      Player.start({ safe: true }); Player.run(300, { until: () => { for (const p of G.people) { if (p.golden) seen.golden = true; if (p.hunt) seen.hunt = true; } if (coil.age > 0) seen.coil = true; } });
      const r = { ...seen, bites: G.bites, points: Math.round(G.points), swats: Player.swats };
      G.kill = Player.realKill; r.ended = Player.run(120, { until: () => mozzie.mode === 'dead' }); return r;
    }, seed);
    // Otherwise the test would be passing without having played
    const said = JSON.stringify(r); assert.ok(r.bites > 5 && r.golden && r.hunt && r.coil && r.ended, `run ${seed} should have met everything: ${said}`);
  }
}));

test('every button in debug mode', () => game(async page => {
  await takeOver(page); const n = await page.locator('#debug .tries button').count(); assert.ok(n > 5);
  for (let i = 0; i < n; i++) { await page.keyboard.press('Backquote'); await page.locator('#debug .tries button').nth(i).click(); await skip(page, .5); }
}, { query: '?debug' }));

});
