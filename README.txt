SOFT HOURS — BOHEMIAN REVERIE
First working redesign, separate from the original Soft Hours project.

HOW TO OPEN
1. In the development checkout, run: node dev-server.js 8765
2. Open http://127.0.0.1:8765/ in a normal desktop browser (Chrome or
   Edge recommended). Alternatively, open index.html directly; this
   uses native HTML Audio instead of gapless MP3 decoding.
3. Click anywhere on a sound card except the volume slider to turn that
   sound on or off. Adjust the independent sliders, then try master pause
   and resume.
4. Use Atmosphere to choose Auto or a season, and turn decorations off if
   you want a quieter visual experience.
5. Radio and Lo-fi radio open the existing external live-stream link.

The four original local MP3 recordings are included. When opened directly
as a file, the browser is given the originals via native HTML Audio.
Native MP3 loops may have a slight encoder-delay gap. When served over HTTP
the app uses the existing Web Audio gapless decoding approach, with a
recording/synthesis fallback. Brown Noise is synthesized as in the original.
All sounds start only after a click. Volume preferences and atmosphere
choices use local browser storage; a different origin or file location
may have separate settings.

WHAT CHANGED
- Original Bohemian Reverie clay assets: reusable card plate, six sound
  illustrations, clay bead slider thumb, master button, crescent moon,
  moth, snail, and four seasonal botanical branches.
- A complete responsive visual layout using sculpted plate surfaces,
  earthy colors, a dusty plum background, a little geometric vintage
  ornament, amber sound indicators, and recessed sliders.
- Whole-card sound toggles, separate sliders, master pause/resume,
  season/decor popover, external Radio and Lo-fi radio links.
- Gentle seasonal and sound-responsive animation with reduced-motion
  support.
- Existing audio engines and original sound library retained. Wind was
  not added; Brown Noise remains.
- Corrected inconsistent gain scaling on the gapless/local and Brown Noise
  volume controls and guarded against a stale asynchronous fetch restarting
  a sound after it has been turned off.

STATUS AND LIMITATIONS
This is the separate, unpushed redesign/bohemian-reverie development
checkout, not the live version. The original main checkout and assets
remain unchanged. Run the offline checks:
  node test-reverie.js
  node test-audio-engine.js
  node test-dev-server.js
These verify control/state logic, the gapless control flow and cancellation,
and the development server's application and MP3 byte-range responses.
The local preview server started but the authoring environment's browser
could not connect to it. Actual screen rendering at 1366 x 768 and other
viewport sizes, audible audio levels, and gapless playback therefore
still require a real browser review. Compare the results against the
approved Bohemian Reverie hero before merging or publishing.
The seasonal celebration windows are retained from the original logic;
this first pass changes botanical decoration by season, not by each
individual celebration.

ORIGINAL AUDIO AND FONT ATTRIBUTION
Original local recordings retained from the existing Soft Hours folder:
- 595717__lynks__soft-rain-loop.mp3
- 729396__heckfricker__campfire-02.mp3
- 737954__qubodup__train-driving-by-loop.mp3
- 21043__acclivity__stormloop22jul06.mp3
Brown Noise is synthesized by the preserved application engine.
Cormorant Garamond font files and their original OFL.txt are included.
The new artwork was generated for Soft Hours. Confirm the original audio
licensing and any required attribution before a public release.
