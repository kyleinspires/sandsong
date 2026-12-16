# Decisions

One line per choice made without asking.

- The website files live in the `docs` folder. GitHub Pages can serve that folder, and test tools stay out of the public site.
- No downloaded fonts. The app uses the phone's own fonts, so nothing extra loads and there are no font licenses to track.
- The opening tone sweep is silent. Browsers block sound until the first tap, so the sand moves as if a soft tone sweeps, and real sound starts only after a tap.
- Square plate shapes use pairs of whole numbers that are both even or both odd. These give the classic balanced figures. Plain diagonal grids beyond the first two are left out because they look alike.
- The table has 36 shapes per plate, spread over voice notes from about 70 Hz to 1100 Hz.
- Sand count starts at 30,000 and moves between 20,000 and 50,000 to keep the frame rate up.
- Only a voice shakes the plate. Steady room noise with no clear pitch does nothing.
- Name Print and Duet pictures place each grain straight onto the still lines instead of re-running the live simulation. This is fast at any size, including 4096 pixels.
- If no name is typed, the Name Print caption says "My voice". A Duet caption is "Name + Name".
- The round plate uses Bessel function shapes (rings and spokes). It is on in version 1 and goes through the entitlements module.
- Extra looks (beyond the three free ones) are Ember and Jade. They go through the entitlements module.
- The name lives in `docs/js/config.js`. Link preview tags must be plain text for chat apps, so `npm run apply-config` copies the name into them.
- The link preview image is a JPEG (about 100 KB) to keep the site small.
- Clips are square, 720 by 720 pixels, with the site address in the corner.
- Blended shapes come only from the same family (same evenness, same variant), so figures stay symmetric instead of turning into tangles.
- A Name Print keeps up to 4 figures, and a Duet up to 3 per voice. The longest-held figure is brightest.
- The round plate has a small bolt drawn in the middle, like a real mounted plate, and sand slides off it.
- The print quality picture opens in the same preview with Share and Save buttons, because iPhones only allow sharing from a fresh tap.
- Voice tests run in Chromium. The WebKit test browser on Windows has no Web Audio at all, so voice checks there are skipped; WebKit still runs every other check.
