# Sandsong

See your voice. A web toy by KYLE INSPIRES LLC.
A simulation based on the physics of vibrating plates.

Live: https://kyleinspires.github.io/sandsong/

- The website is the `docs` folder. It is plain files, no build step.
- The app name and address are in `docs/js/config.js`. After changing them, run `npm run apply-config`.
- Tests: `npm install`, `npx playwright install chromium webkit`, then `npm test`.
- After changing site files, bump `VERSION` in `docs/sw.js` so phones get the update.
