# Shamutanti Sheet

A phone-friendly character sheet for the gamebook *Sorcery! The Shamutanti Hills* by Steve Jackson.
It tracks Skill, Stamina, Luck, gold, meals, equipment, curses and Libra, throws 3D dice, runs fights
and keeps a journal of references you can return to. It contains no book text and no spell list:
you need your own copy of the book.

## On your phone

Every push to `main` runs the tests and publishes `public/` to GitHub Pages
(`.github/workflows/deploy.yml`). Open the address, then add it to your home screen (Chrome:
⋮ → *Install app*; Safari: Share → *Add to Home Screen*). It then opens like an app and works offline.

Characters are stored only in each person's browser. Nothing is uploaded. **Menu → Save backup**
writes them to a file, and **Restore backup** brings them back or moves them to another phone.

The app updates itself: it checks for a new version when opened, when you return to it and every
15 minutes, then reloads once you're not typing or in a dialog. Saved characters are kept.

## Development

There is no build step: the app is `public/index.html`.

```bash
npm install
npm start     # http://localhost:8080
npm test      # drives the app in Chromium
```

## Notes

An unofficial fan project, not affiliated with or endorsed by the author or publishers of *Sorcery!*
Fonts: Alegreya Sans and Grenze Gotisch, under the SIL Open Font License (see `public/fonts/`).
