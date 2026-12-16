# SANDSONG: BUILD SPEC FOR CLAUDE CODE

You are building a complete, published web toy for Kyle (KYLE INSPIRES LLC). Working title: **Sandsong**. This file is the whole brief. Kyle is not a programmer and does not want a conversation. Build it end to end.

## 1. Working rules

1. **Do not ask Kyle questions.** When something is unclear, pick the simplest option that fits this spec, write one line in `DECISIONS.md`, and keep going.
2. **First action:** create `CLAUDE.md` that says "Read SANDSONG_SPEC.md before doing anything" and names the current phase. Keep it updated. `git init` and commit after every phase.
3. **Zero cost.** Static files only. No server, no database, no accounts, no analytics, no ads, no paid services, no third-party network requests (bundle fonts locally).
4. **Original code.** Write the physics and audio analysis yourself. Any library must be MIT, BSD, or Apache licensed and listed in `LICENSES.md`.
5. **One name, one place.** Put the app name and site address in a single config file so the name can change later with one edit.
6. **Plain language.** Everything written for Kyle or for users uses short sentences and no jargon. Never use em dashes anywhere.
7. **Honest claims.** Describe it as "a simulation based on the physics of vibrating plates". Never say it shows the exact pattern a real plate would make, and never make healing, wellness, or "frequency" health claims.
8. **Stop conditions.** Stop and write the final report when every check in section 8 passes, or the same blocker has beaten three different fixes, or you have worked more than 4 hours (finish the current phase first).

## 2. What it is

See your voice. The screen is a dark metal plate covered in fine glowing sand. When you sing, hum, or say a name, the sand jumps and snaps into crisp geometric figures, the way real sand gathers on a vibrating plate (Chladni figures). Change the note and the figure reforms. Say a name and keep the print.

**The two-second test (the most important requirement):** a stranger who opens the link on a phone must see sand already forming a beautiful figure within two seconds, with zero taps and before any microphone permission. Use a soft built-in tone sweep for this. Then one big button: **Use my voice**.

Cymatics apps already exist, mostly paid iPhone apps built as visualizers. This must win on three things: it is a free link that works on any phone, it responds to the voice in a way that feels personal, and it produces keepsakes people want to send.

## 3. The experience

Four modes, chosen with large labeled buttons:

1. **Live.** Sing, hum, or talk and watch the sand respond in real time.
2. **Name Print.** The user types a name or short phrase, taps once, and says it (up to 4 seconds). The app builds one finished print from how their voice moved through that word. Show it as a square picture with the typed caption underneath and the site address small in a corner. Every take is one of a kind.
3. **Duet.** Two people record one after the other. Their prints overlay in two sand colors.
4. **Tone.** No microphone needed. A slider and a small keyboard play a pure tone and show its figure. This is also the fallback when the microphone is refused.

Sharing and saving:

- **Save picture:** 1080 pixel image, free.
- **Print quality picture:** 4096 pixels, sent through the entitlements module (see section 5).
- **Record clip:** only when the user taps Record, capture 6 seconds of the plate together with their voice as a video. Fall back to a picture where video recording is not supported.
- Use the phone's native share sheet when available, otherwise download the file.
- Three free looks (for example: silver sand on black, gold on deep blue, white on slate).

## 4. Physics and audio

- **Plate:** a square plate. Figures come from standing-wave modes described by two whole numbers (n, m) with symmetric and antisymmetric variants. Sand gathers along the still lines.
- **Sand:** 20,000 to 50,000 grains drawn with WebGL. Each grain jitters by an amount that grows with how hard the plate is shaking at its position, so grains wander off busy areas and settle on the still lines. Loudness controls how hard the plate shakes. In silence the sand settles and holds its figure.
- **From voice to figure:**
  - Capture the microphone with the Web Audio API. Start audio only after a tap (required on iPhone).
  - Detect pitch with your own autocorrelation or YIN code. Read the overtone strengths from the frequency spectrum.
  - Map pitch to a mode pair using a table ordered by complexity, so higher notes give more intricate figures.
  - Use the overtone pattern (which changes with vowels and from person to person) to choose the variant and to blend up to three modes. This is what makes two people saying the same word look different.
  - Stability: require a pitch to hold for about a tenth of a second before switching, and crossfade between figures so nothing flickers. Add a noise gate so room noise does nothing.
- **Name Print:** during the take, record only the numbers (pitch, loudness, overtone weights over time), never the audio. Build the final picture by layering the figures the voice passed through, weighted by how long each lasted.
- **Performance:** at least 45 frames per second with 20,000 grains on a mid-range phone. Adjust grain count automatically. Cap pixel density at 2. Pause when the tab is hidden.

## 5. Technology and hosting

- Plain HTML, CSS, and JavaScript modules. No framework needed. Prefer no build step. If you use one, the output must be static files.
- Works on Chrome for Android, Safari on iPhone (current and previous major version), and desktop browsers.
- Installable and offline capable (web app manifest and service worker).
- Link previews: add Open Graph and Twitter card tags and a 1200 x 630 preview image so the link looks good when pasted into texts and social apps.
- An About and Privacy page in plain words: the microphone is processed inside the browser, sound is never uploaded, and nothing is stored unless the user records a clip, which stays on their own device. Contact: kyleinspires@proton.me. Credit: KYLE INSPIRES LLC.
- **Future paid features (do not build payments now):** create one small module, `entitlements`, with a function that answers "is this feature unlocked?". In version 1 it always says yes. Route these through it so they can be locked later: print quality export, extra looks, a round plate, Duet.

## 6. Safety and accessibility

- Ask for the microphone only after the user taps **Use my voice**, and explain why in one sentence first.
- No rapid full-screen flashing. Every button has a text label for screen readers. Strong contrast. Large touch targets.

## 7. Publishing

- Create a **new public GitHub repository named `sandsong`** under the account logged in on this PC, push the site, and turn on GitHub Pages. Expected address: `https://kyleinspires.github.io/sandsong/`.
- **Never touch the existing `kyleinspires.github.io` repository.** It holds live privacy pages for Kyle's published apps.
- Add a `LICENSE` file that says "Copyright KYLE INSPIRES LLC. All rights reserved."
- Check the live address loads and works. If there are no working GitHub credentials on this PC, do not publish. Instead write exact click-by-click steps in the report.

## 8. Acceptance checks (test with Playwright in Chromium and WebKit, phone-sized screens)

1. The page loads with no console errors, and a figure is visibly forming within two seconds with no taps.
2. Unit tests: the pitch detector is within 3 percent on pure tones at 110, 220, 440, and 880 Hz, and those four tones map to four different figures.
3. Feed fake microphone audio (test tone files) through the browser and confirm the figure changes when the tone changes and holds during silence.
4. Save screenshots of at least six different figures into `test-shots\`. Look at them yourself. Lines must be crisp and the figures clearly different. If not, keep tuning.
5. Frame rate meets the target with 4x CPU slowdown.
6. Name Print produces a captioned square picture. Two different test recordings of the same word give visibly different prints.
7. Duet, Tone, Save picture, and Record clip (or its fallback) all work. Refusing the microphone leads to Tone mode with a friendly message.
8. The site loads offline after one visit. First load is under 1 MB.
9. The live published address passes check 1.

## 9. Final report (write to `REPORT.md` and print it)

1. **The link** (or the steps to publish if you could not).
2. **What works.**
3. **What I could not verify without a real phone and a real voice.**
4. **Decisions I made for you** (important ones only).
5. **What Kyle does next,** as numbered single actions. Include: open the link on his phone, tap Use my voice, hum a low note then a high note, make a Name Print, and send it to a friend.

## 10. Round 2 (only if Kyle comes back with notes)

Fix what his notes describe, re-run every check in section 8, publish the update, and refresh `REPORT.md`.

## 11. Out of scope for version 1

Payments, accounts, cloud saving, online galleries, music streaming input, native Android or iPhone apps, ads.
