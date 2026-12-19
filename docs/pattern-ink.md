# Pattern ink: building flat-ink pattern reels

This is a workflow for loops in the style of [darren.computer](https://www.instagram.com/darren.computer/)'s reels, for example [tired of waiting](https://www.instagram.com/p/DhBXSpfJP0q/). Their look has five parts:

- **Inks.** Two or three flat inks: black, an off-white and one hot colour.
- **Patterns.** Every surface is filled with its own pattern: dashes that follow the form, leopard spots, wavy suit stripes, labyrinth worms, a chevron rug, blinds shadows, floating eyes.
- **Silhouettes.** Figures are solid black with small glowing eyes.
- **Boil.** The marks redraw themselves about 8–12 times a second while the shapes hold still.
- **Light and colour.** A wall colour drifts, light bands slide, and on the beat the palette flips (inverts, swaps red for blue, or the lights go off).

Gradient Forms builds this in two ways:

| Tool | What it is | Use it for |
|---|---|---|
| **Pattern rooms** (visualizer, Graphic & glyph) | Original tableaux drawn from shapes, each region filled with a pattern | A finished loop with no source picture |
| **Pattern ink** (effect layer) | Splits the layers below into brightness bands and fills each band with a pattern | Your own photo (in **Image cut-out**) or any visualizer |

Both use the same pattern library (`INK_LIB` in `src/js/05c-pattern-ink.js`). Pattern ink and the older **Mark field** effect go well together: Mark field draws marks only, and Pattern ink adds stripes, labyrinths, chevrons, bands, speckle and eyes.

## 1. Study the reel

`tools/reel-study.sh` downloads a public post with `yt-dlp` and lays it out with `ffmpeg`, both of which must be on your PATH:

```bash
tools/reel-study.sh https://www.instagram.com/p/DhBXSpfJP0q/ /tmp/reel-study
```

It writes five things:

- `sheet.png`: one frame per second, which shows the cuts, the palette flips and the light drifting.
- `boil.png`: a centre crop at 10 frames a second over 0.8 s, which shows how fast the marks redraw and how far they move.
- `frame.png`: one full-size frame, to read shapes and layout from.
- `palette.png`: the eight colours the reel uses most, to set your inks from.
- The video and its metadata (`info.json`).

Keep the downloads for study. Don't put them in the repository or republish them.

Then write down five things:

1. **Inks.** Note the ink, the paper and the accent, and whether the eyes are a fourth colour.
2. **Regions and patterns.** Which surface gets which pattern, and the direction of its marks.
3. **Boil rate.** Count the redraws a second in `boil.png`. Boil steps per loop = rate × loop length.
4. **Flips.** Count the flips per loop and their kind: invert, palette swap or lights off.
5. **Slow motion.** Note the light bands, the wall colour, steam and blinks.

## 2. Build it with Pattern rooms

Open **Layers → Pattern ink**. Its starters (Armchair, blinds · Night watcher · Window cat · Big coat · Witch and ghost) are all 4:5, the shape of a feed post.

| Reel | Starter | What carries over |
|---|---|---|
| [tired of waiting](https://www.instagram.com/p/DhBXSpfJP0q/) | Armchair, blinds | wavy suit, dashed armchair, chevron rug, blinds shadows sliding, the wall drifting grey-blue → beige → green, steam, red eyes |
| [learning to accept what i'm here to do](https://www.instagram.com/reel/Dg_La2zuliH/) | Night watcher | hooded figure with a staff, eyes floating on a dark wall, eye-patterned bed |
| [he's out of the bag](https://www.instagram.com/reel/DhEGZWSppZz/) | Window cat | cat from behind, low sun banded by cloud, dotted curtains, leopard sofa |
| [they're always playing w my thermostat](https://www.instagram.com/reel/DhEe4IeOXdB/) | Big coat | labyrinth coat, clawed hands, an orange ⇄ black inversion every beat |
| [can i bring a friend](https://www.instagram.com/reel/DhDmt7kpELz/) | Witch and ghost | witch in an outlined armchair, horned ghost of dashes, leopard floor, lights going off on the beat |

The rooms are original compositions built from simple shapes. They take the reels' structure and techniques, not their drawings.

The controls that matter most:

- **Room** picks the tableau. **Pattern size** scales every pattern together.
- **Boil steps / loop** and **Boil** set how often and how far the marks shift. **Edge wobble** makes the outlines crawl with each step.
  - At 16 seconds a loop, 128 steps is 8 a second.
- **Light bands slide** moves the blinds shadows a whole number of bands per loop. **Wall colour drift span** and **Wall drifts / loop** sweep the wall across palette stops 5–8 and back.
- **Flips / loop** and **Flip** set the beat flips:
  - **invert** swaps ink and paper, and the wall goes dark.
  - **shift the palette** moves every colour by **Palette shift on a flip**.
  - **lights off** darkens the paper and the wall but keeps the accent.
- **Steam**, **Blinks / loop**, **Breathe** and **Eye glow** add the small life.

### Room palettes

A room uses eight palette stops, which sit at k/8:

| Stop | Use |
|---|---|
| 0 | ink |
| 1 | paper |
| 2 | accent |
| 3 | eyes |
| 4–7 | four wall colours that the wall drifts across |

Pick the colours from the reel's `palette.png`. Set a duotone by making the accent and the wall the same hue.

## 3. Build it from your own picture

1. Load the **Your picture in pattern ink** starter.
2. Drop a photo into its **Image cut-out** layer. A PNG with the background removed works best, because the figure becomes the silhouette.
3. The cut-out is tinted dark (**Tint toward the palette** = 1), so the figure lands in the darkest band. Lower the tint to bring back its own light and dark.
4. In **Pattern ink**:
   - **Bands** splits the picture into 2–4 brightness levels.
   - **Darkest band … Brightest band** picks a pattern for each level. The darkest band is ink with paper marks (a suit, a coat). The others are paper, or the accent if **Second band ground** is set, with ink marks.
   - **Marks follow** turns dashes and spots along the picture's contours, a single angle or flowing noise.
     - Stripes, chevrons and bands always keep the one **Angle**. Stripes that turn with the picture pinch into seams.
   - **Contrast** and **Edge crawl** set how cleanly the bands split and how much their edges crawl.
5. Set the loop length and the boil steps from your study notes, and the flips to match the beat.
6. Choose **Export → MP4** at 4:5.

You can stack more than one Pattern ink layer with masks (Layers → Mask) to give different parts of the frame different patterns.

## 4. Add a room

A room is a function in `src/js/05c-pattern-ink.js` that paints back to front. The helpers:

- **`lay(d, reg(pattern, angle, size, ground, ink, share), p)`** fills the shape whose signed distance is `d` with a pattern.
  - Pattern numbers follow `INK_PATTERNS`: 0 flat, 1 dashes, 2 spots, 3 rings, 4 waves, 5 labyrinth, 6 chevrons, 7 bands, 8 speckle, 9 eyes.
  - Colour numbers: 0 ink, 1 paper, 2 accent, 3 wall, 4 a shade of the ground.
- **`fill(d, colour)`** and **`stroke(d, width, colour)`** draw solid shapes and outlines.
- **`eye(p, centre, size, tilt)`** draws a glowing, blinking eye.
- **`steam(p, base)`** draws two rising wisps.
- **`sdTap`**, **`sdRBox`**, **`sdLine`** and **`sdHorn`** are the shapes.

To add one:

1. Write the room's function.
2. Add its name to `ROOMS` and a branch in `image()`.
3. Give it a preset variant in `06-banks.js` and a starter in `09-layers.js`.

`npm test` checks that every room is drawn, chosen and has a preset.

To keep the loop seamless, everything that moves must move a whole number of times per loop. Use `floor(...)` on any per-loop count, as the existing rooms do. The boil uses `inkJit`, which jitters the patterns round one layout instead of drifting, so the last step leads straight back to the first.
