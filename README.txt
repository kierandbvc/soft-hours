SOFT HOURS — BOHEMIAN REVERIE
Four-season Quiet Woodland Mixer iteration, separate from the original Soft Hours project.

HOW TO OPEN
1. In the development checkout, run: node dev-server.js 8765
2. Open http://127.0.0.1:8765/ in a normal desktop browser (Chrome or
   Edge recommended). Alternatively, open index.html directly; this
   uses native HTML Audio instead of gapless MP3 decoding.
3. Click anywhere on a sound card except the volume slider to turn that
   sound on or off. Adjust the independent sliders, then try master pause
   and resume.
4. Use Atmosphere to choose Auto or any of the four seasons. Auto follows the
   Northern Hemisphere equinoxes and solstices, using UTC event times;
   a manual choice stays in place until you change it or select Auto again.
   Set Decorations = None to hide the scenery and critters without affecting
   sound playback or rain/thunder/snow weather animation.
5. The Radio card opens the existing external lo-fi live-stream link.

The four original local MP3 recordings are included. When opened directly
as a file, the browser is given the originals via native HTML Audio.
Native MP3 loops may have a slight encoder-delay gap. When served over HTTP
the app uses the existing Web Audio gapless decoding approach, with a
recording/synthesis fallback. Brown Noise is synthesized as in the original.
All sounds start only after a click. Volume preferences and atmosphere
choices use local browser storage; a different origin or file location
may have separate settings.

WHAT CHANGED
- The authoritative visual references are the approved Quiet Winter Mixer
  concept and its four matched seasonal backgrounds:
  assets/reverie/landscape-{winter,spring,summer,autumn}.png.
  All four approved PNGs are copied byte-for-byte; the earlier plum winter
  masters remain archived in the project.
- The actual mixer controls remain interactive HTML and CSS over the scene.
  Side trees, seasonal skies, and ground vegetation are on the landscape
  layer. Snow/rain, moon, critters and gently drifting particles remain
  independent. Winter has a chickadee, spring a butterfly and petals,
  summer a dragonfly and fireflies, autumn the original moth and oak leaves.
- The permanent campfire clearing is embedded in the lower-right ground
  with three stump seats, unlit logs and a stone ring in every season. Only the
  snail, flame, glow and sparks are separate layers, positioned relative to
  the artwork so they remain aligned when the scene scales. Click Fire to
  light it; volume affects the glow, and master pause or muting leaves dim,
  still coals. The original Fire recording and the rest of the mixer remain.
- Responsive clay cards, deeply muted antique ochre Radio, amber sound
  indicators and recessed sliders. Desktop proportions reserve space for
  the scenery on each side and beneath the master controls.
- Whole-card sound toggles, separate sliders, master pause/resume,
  season/decor popover, external lo-fi stream via the Radio card.
- Gentle seasonal and sound-responsive animation with reduced-motion
  support.
- Auto checks the astronomical season on launch, every minute and when the
  browser becomes visible. Published UTC event times 2025-2035 from
  https://www.timeanddate.com/calendar/seasons.html?lang=en&n=1440
  are built in; beyond that, a local approximation (Meeus, Astronomical
  Algorithms ch. 27; NASA Delta T polynomial) avoids external dependencies.
  No location permission or network requests are needed for season selection.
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
The authoring environment's browser blocks local file URLs; the earlier
preview-server connection also failed. Actual screen rendering at 1366 x 768
and other viewport sizes, audible audio levels, and gapless playback still
require a real browser review. Compare the refreshed app against the
approved Quiet Winter Mixer hero before merging or publishing.
The original seasonal celebration date logic and archived botanical artwork
are retained. The approved landscapes and optimized RGBA sprites were checked
in a composited art preview; real browser rendering still needs review.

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
