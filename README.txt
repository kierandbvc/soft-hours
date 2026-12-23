SOFT HOURS — BOHEMIAN REVERIE
Quiet Winter Mixer iteration, separate from the original Soft Hours project.

HOW TO OPEN
1. In the development checkout, run: node dev-server.js 8765
2. Open http://127.0.0.1:8765/ in a normal desktop browser (Chrome or
   Edge recommended). Alternatively, open index.html directly; this
   uses native HTML Audio instead of gapless MP3 decoding.
3. Click anywhere on a sound card except the volume slider to turn that
   sound on or off. Adjust the independent sliders, then try master pause
   and resume.
4. Use Atmosphere to choose Auto or a season. For the approved winter scene,
   select Winter (or Auto during winter) and Decorations = Auto. Set
   Decorations = None to hide the scenery and critters without affecting
   sound playback or the weather animation.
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
- The authoritative visual reference is the approved "Soft Hours: Quiet
  Winter Mixer.png" concept. The clean 1672 x 941 landscape plate at
  assets/reverie/quiet-winter-clearing.png is the approved winter landscape
  with built-in stumps, logs, and stone ring. The previous master is retained
  as quiet-winter.png. It is not a flattened mockup.
- The actual mixer controls remain interactive HTML and CSS over the scene.
  Side trees, dusty plum sky, snowy ground and grasses are on the landscape
  layer; full-height snow/rain, moon, moth and snail are separate layers.
- The permanent winter campfire clearing is embedded in the lower-right
  snowbank with three stump seats, unlit logs and a stone ring. Only the
  snail, flame, glow and sparks are separate layers, positioned relative to
  the artwork so they remain aligned when the scene scales. Click Fire to
  light it; volume affects the glow, and master pause or muting leaves dim,
  still coals. The original Fire recording and the rest of the mixer remain.
- Responsive clay cards, deeply muted antique ochre Radio, amber sound
  indicators and recessed sliders. Desktop proportions reserve space for
  the scenery on each side and beneath the master controls.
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
The authoring environment's browser blocks local file URLs; the earlier
preview-server connection also failed. Actual screen rendering at 1366 x 768
and other viewport sizes, audible audio levels, and gapless playback still
require a real browser review. Compare the refreshed app against the
approved Quiet Winter Mixer hero before merging or publishing.
Winter is the approved master landscape. Spring, summer, and autumn retain
their functional season-dependent palettes, softly floating particles, and
weather behavior without the winter scene. Their matched landscape plates
will be produced after the winter master has been reviewed. The original
seasonal celebration date logic and archived botanical artwork are retained.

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
