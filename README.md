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
- start a golden moment (dozing, or on the phone) or a hunt (bare hands, newspaper, mozzie bat, repellent) straight away in a new run
- choose the score and blood that every run starts with
- turn on "Can't be killed"

The settings are remembered in that browser, only apply while `?debug` is in the address, and never count toward your best score. To change a feature's score for everyone, edit its `from` value in `js/config.js`.
