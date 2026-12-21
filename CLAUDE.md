# Sandsong

Read SANDSONG_SPEC.md before doing anything.

Current phase: Round 2 done (real sand motion, 14 colors, hexagon plate). Report is in REPORT.md. Next: Round 3 only if Kyle sends notes (fix, re-run all checks, publish, refresh REPORT.md).

Run the timing tests (`perf`, `load`) on their own. They fail falsely when other tests run at the same time.
To judge sand motion by eye: `npm run serve`, then `node tools/filmstrip.mjs square silver`.

Phases:
0. Setup (this file, git, config)
1. Plate physics and WebGL sand, intro tone sweep
2. Audio: pitch detection, overtones, Live and Tone modes
3. Name Print, Duet, looks, saving, sharing, clip recording
4. Install and offline, link previews, About and Privacy, entitlements
5. Playwright tests and tuning
6. Publish to GitHub Pages
7. Final report
