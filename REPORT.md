# Sandsong: Final Report

## 1. The link

**https://kyleinspires.github.io/sandsong/**

The code is at https://github.com/kyleinspires/sandsong (public). Your `kyleinspires.github.io` repository was not touched.

## New in round 2

- **Real sand motion.** When the note changes, the plate throws the sand up, it scatters, and it gathers on the new lines over about a second. Nothing slides into place any more.
- **14 colors, up from 5.** New: Rose, Violet, Ocean, Lime, Desert, Sunset, Aurora, Candy, and Black sand on a pale plate. Tap **Color** to pick.
- **A hexagon plate.** It makes snowflake and star figures. Tap **Plate** to pick. New plates get fresh sand poured on.
- **Slow phones.** The opening figure now forms on time even when the device is slow.
- **After the Windows reinstall.** Nothing was lost. The missing files were restored from the saved history and matched the live site exactly.

## 2. What works

All checks from the spec passed on this PC, in Chromium (like Chrome on Android) and WebKit (like Safari on iPhone), on phone-sized screens.

1. **Opens clean and fast.** No errors. With zero taps, sand forms a crisp figure within 2 seconds (about 88 percent of grains are on the lines by then). This also passes on the live site.
2. **Pitch detection.** Within 3 percent at 110, 220, 440, and 880 Hz. Those four notes give four different figures.
3. **Voice to figure.** Test tone files played into a fake microphone: the figure changes when the note changes, and holds still during silence. Room noise alone does nothing.
4. **Figures look right.** Screenshots of 13 different figures on three plates, and all 14 colors, are in `test-shots`. I looked at them. The lines are crisp and the figures are clearly different.
5. **Speed.** About 57 frames per second or better with 20,000 grains and the processor slowed down 4 times. The grain count adjusts itself between 20,000 and 50,000.
6. **Name Print.** Makes a square 1080 pixel picture with the name underneath and the site address in the corner. Two different test voices saying "Maya" gave clearly different prints (see `test-shots/name-print-maya-voice-a.png` and `-b.png`).
7. **Duet, Tone, Save picture, Record clip.** All work. Print quality makes a 4096 pixel picture. Record clip makes a 6 second video where the browser allows it, and a picture where it does not. Saying no to the microphone opens Tone mode with a friendly message.
8. **Offline and small.** Works offline after one visit. First load is about 350 KB (the limit was 1 MB).
9. **Live site** passes check 1. The first load right after publishing was slow and missed the 2 second mark once. The next 12 fresh loads all passed.

Also: an About and Privacy page, install to home screen, link previews (title, text, and a 1200 by 630 picture), three plates, 14 colors, and the `entitlements` switch for future paid features (it says yes to everything for now).

## 3. What I could not verify without a real phone and a real voice

- How it feels with a real human voice. My tests used made-up voices and pure tones.
- The microphone on a real iPhone and Android phone, including the permission popup.
- Sound in Tone mode on a real phone. (iPhones in silent mode may mute it.)
- Video clips on a real iPhone. The WebKit test browser on Windows cannot record video, so there it fell back to a picture, as designed.
- The share sheet. Test browsers have none, so I tested the Save button instead.
- The frame rate on a real mid-range phone. I tested on this PC with the processor slowed down 4 times.
- Voice tests in WebKit. That test browser on Windows has no sound support at all, so those tests ran in Chromium only.
- How link previews look inside each messaging app. The tags and the picture are in place and load.

## 4. Decisions I made for you

- The opening sweep is silent. Phones block sound until you tap, so the sand moves as if a soft tone plays.
- The website files live in the `docs` folder of the repository.
- No downloaded fonts. It uses the phone's own fonts, which keeps it fast and free of font licenses.
- Pictures are PNG files. Clips are square, 720 by 720.
- An empty name gives the caption "My voice". A Duet caption is "Name + Name".
- The round plate has a small bolt in the middle, like a real mounted plate.
- Extra colors beyond the three free ones, the round and hexagon plates, Duet, and print quality all go through the `entitlements` switch.
- To rename the app: change `docs/js/config.js`, then run `npm run apply-config`. That updates the link preview tags too.

Smaller choices are listed in `DECISIONS.md`.

## 5. What Kyle does next

1. Open https://kyleinspires.github.io/sandsong/ on your phone.
2. Watch the sand form a figure without tapping anything.
3. Tap **Use my voice** and allow the microphone.
4. Hum a low note, then a high note. Watch the figure change.
5. Go quiet and watch the sand land and hold its shape. Then tap **Plate** and **Color** and try a few.
6. Tap **Name Print**, type your name, tap **Record and say it**, and say your name.
7. Tap **Share** and send the print to a friend.
8. Paste the link into a text message to check how the preview looks.
9. If anything feels off, send me your notes and I will fix them (round 3).
