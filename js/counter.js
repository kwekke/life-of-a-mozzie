// Counts players with GoatCounter (goatcounter.com): no cookies, no names, nothing kept in the player's browser.
// Off until COUNTER_CODE in js/config.js is filled in. Debug runs, local copies and the framed test version are never counted.
// js/count.js is GoatCounter's own script, unchanged. The dashboard shows:
//   "/"        people who opened the game
//   "played"   people who started at least one run (the same person counts once in about 8 hours)
//   "run"      every run started
if (COUNTER_CODE && !window.mozzie.G.debug) {
  const { G } = window.mozzie, before = G.onStart;
  window.goatcounter.endpoint = `https://${COUNTER_CODE}.goatcounter.com/count`;
  // Counting must never get in the way of playing, for example when the browser blocks storage
  const count = vars => { try { window.goatcounter.count(vars); } catch { } };
  let played = false;
  G.onStart = () => {
    before?.();
    if (!played) { played = true; count({ path: 'played', title: 'Played the game', event: true }); }
    count({ path: 'run', title: 'Runs started', event: true, no_session: true });
  };
  count({ path: '/', title: 'Opened the game' });
}
