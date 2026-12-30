# life-of-a-mozzie

Mozzie is a browser game where you play a mosquito in a Singapore HDB living room.

Play it at https://kwekke.github.io/life-of-a-mozzie/

## Publishing

GitHub Pages serves the `main` branch as it is, with no build step. Any change merged into `main` goes live at the link above within a few minutes.

## Running it locally

Open `index.html` in a browser.

## Debug mode

Add `?debug` to the address, for example https://kwekke.github.io/life-of-a-mozzie/?debug (or `index.html?debug` locally). A Debug button appears at the top of the screen; on a keyboard, the backtick key opens it too. From there you can:

- jump straight to a feature that starts at a score, or change that score
- start a golden moment (dozing, or on the phone) or a hunt (bare hands, newspaper, slipper, feather duster, towel, mozzie bat, repellent) straight away in a new run
- choose the score and blood that every run starts with
- turn on "Can't be killed"
- press "Reset achievements" to clear the ones earned in test runs and earn them again

The settings are remembered in that browser, only apply while `?debug` is in the address, and never count toward your best score. To change a feature's score for everyone, edit its `from` value in `js/config.js`.

## Achievements

Players find these by playing: a toast appears when one is earned, and the end screen lists all the ones they have earned, with the new ones marked. They are listed in `js/achievements.js`, with notes at the top on how to add one. Test runs in debug mode keep a separate list, so they never fill in the real one.

## Tests

The tests play the real game in a browser and fail if anything breaks: an error, a blank or purple screen, or anyone ending up outside the room. They cover golden moments, every person with every weapon, the coil, long runs, the end screen, an upright phone and debug mode. GitHub runs them on every pull request. New people, weapons and golden moments in `js/config.js` are picked up by themselves. To run them yourself, which takes about two minutes, with [Node](https://nodejs.org) installed:

```
cd tests
npm install
npx playwright install chromium
npm test
```

Test runs never reach the player count.

## Counting players

`js/counter.js` counts players with [GoatCounter](https://www.goatcounter.com), which uses no cookies and does not identify anyone. It is off until `COUNTER_CODE` in `js/config.js` holds a GoatCounter site code. The numbers are then at `https://<code>.goatcounter.com`:

- `/`: people who opened the game
- `played`: people who started at least one run
- `run`: all runs started

The same person coming back after about 8 hours, or on another device, counts again. Debug runs and local copies are not counted. To leave out your own visits, open the game once with `#toggle-goatcounter` at the end of the address, on each device you use.
