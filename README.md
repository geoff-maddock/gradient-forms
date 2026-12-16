# Gradient Forms

Seamlessly looping WebGL2 visualizers coloured by cyclic gradients: 35 visualizers (raymarched forms, 2D patterns and text), 6 presets and 6 motion sets each, layering with crossfades, a sequencer, live mode (clean output, a projector window, MIDI learn), and frame-exact MP4 / WebM / GIF / PNG-sequence export. The output is a single self-contained HTML file.

**Try it:** https://geoff-maddock.github.io/gradient-forms/

The live site is GitHub Pages, deployed by `.github/workflows/pages.yml`. Every push to `main` runs `npm test` and, if it passes, publishes the fresh `dist/index.html`. Pull requests run the same build and tests but don't deploy. The site has no show pack (`show-pack.json` stays out of the repo), so flyers there start without default pictures.

## Flyers

The **Flyer** tab turns a visual into an animated show flyer. Your line-up is set as moving type over the looping visual, and the type goes into every PNG, MP4, WebM and GIF export. It's off until you pick one of the five ready-made looks (Signal corruption, Hypno vortex, Birthday blast, Terminal waveform, Illustrated). Each look loads a visual and a type layout together, or you can change only the type. The show details are saved in this browser. Set the poster shape with the aspect menu: 4:5 for a feed post, 9:16 for a story, 1:1 or 16:9. Export at 1350 px for 1080 × 1350.

- **Images.** Each headliner can have a logo, which replaces the name, and a photo, which sits beside it. Each look treats them its own way (a glitch duotone, a round sticker, a polaroid, green pixels). **Illustrated** makes your own illustrated flyer the hero: the art sits in a frame that punches on the beat and glitches in bursts, and the details it doesn't carry are set around it. **Fit layout to images** gives each photo frame its photo's shape, sizes logos by area, and spaces the headliner rows by their real heights.
- **Show pack.** A `show-pack.json` published beside the page supplies default pictures: `{"images": {"logo0": "data:image/png;base64,...", "photo0": ..., "art": ...}}`. The slots are `logo0`–`logo3` and `photo0`–`photo3` in headliner order, plus `art`. A show pack holds artists' pictures, so it's gitignored and never committed to this public repo.
- `src/js/06b-flyer.js`: the details, the five type layouts (each a pure function of a 2D context, the frame size, the loop phase and the images), and the looks.
- `src/js/12c-flyer-overlay.js`: draws the layout into a canvas and lays it over each frame in `draw()`; loads the images and the show pack; and builds the Flyer tab.

## Working on it

No dependencies beyond Node 18+.

```bash
npm run build    # src/ → dist/index.html
npm run watch    # rebuild on every change in src/
npm test         # build, then check data, motion sets, scenes and the GIF encoder
```

Open `dist/index.html` straight in a browser (no server needed).

## Layout

- `src/index.html`: the page shell. `@@CSS@@` and `@@JS@@` are filled in by the build.
- `src/styles.css`: all styles.
- `src/js/NN-*.js`: the script, in parts concatenated in name order into one `<script>`. They share one scope, so order matters: data first (shaders, scenes, presets, banks), then state, motion, layers, rendering, UI, export, keys and boot last.
- `src/lib/gif-encoder.js`: the GIF encoder. `16-export.js` pulls it in with `/* @inline lib/gif-encoder.js */`, and the tests `require` it directly.
- `src/vendor/`: third-party libraries bundled into the page (the MP4 and WebM muxers, MIT, with their licences). The build stores each one compressed in an inert block, and export unpacks it on first use, so export works offline.
- `build.js`: the build script.
- `tests/run.js`: checks that need no browser.

## Adding things

- **A visualizer**: add its entry to `SCENES` (`02-scenes.js` for forms, `05-text-scenes.js` for text). Each parameter `[id, label, min, max, step, default, type]` becomes the uniform `u_<id>`. Then give it a preset bank in `06-banks.js` and motion sets in `MOTION_DEFS` (`08-motion.js`). `npm test` reports anything missing.
- **A starter layer scene**: `SCENE_DEFS` in `09-layers.js`.
