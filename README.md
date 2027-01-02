# Gradient Forms

**Try it:** https://geoff-maddock.github.io/gradient-forms/ (free, in your browser, no account)

[![Gradient Forms](site/og.jpg)](https://geoff-maddock.github.io/gradient-forms/)

Gradient Forms makes looping WebGL2 visuals, animated flyers and multi-lane motion graphics in one HTML file. Browse 133 visualizers, 27 layer effects and 306 starter scenes. It opens on a short **Essentials** list; the **Sets** button over the Browse list switches the rest on. Search for **Studio studies** or try **Mercury seal**, **Offset press**, **Ink tide**, **Afterimage** and **Spore atlas**.

## Sets of forms and effects

The app opens with 20 forms and 10 effects listed, not all of them. Press **Sets** over the Browse list to choose what you pick from:

- **Forms**: Essentials, 3D shapes, Tunnels & spaces, Liquid & glass, Maths & growth, Light & rhythm, Graphic design, Collage & illustration, Type, Robots & guardians, Painted rituals.
- **Effects**: Essential effects, Mirror & bend, Print & paint, Glitch & time.

Tick as many as you like, press **Only this** to work from one, or use **Essentials only** and **Everything on**. **Open one** picks a form straight from a set without switching it on.

The choice applies to the Browse list, the arrow keys, Overview, Add a layer, the output effects menu, the starter scenes and Explore combinations. A starter scene is listed when the forms it uses are on. Nothing is removed: links, projects, saved scenes and favourites that use a hidden form open as before, and a search looks through every set. The choice is kept in this browser.

**Sort**, over the Browse list, puts forms and scenes in the order they were added, newest or oldest first, under the day each one arrived. Your own scenes go by the time you saved them; those saved before this was added have no date and come last. Overview and the arrow keys follow the same order.

A new form, effect or starter scene needs its day in `src/js/06d-added.js`; `npm test` names any that are missing.

## Install it and work offline

Open the live site once with a connection. After a minute or so it has kept a copy of the page and of every font (about 7 MB), and it opens without a connection from then on. The **File** menu says **Works offline** when the copy is complete.

**File → Install app…** gives it its own window and icon. Chrome and Edge ask straight away. Elsewhere the menu shows the steps: Share → Add to Home Screen on an iPhone or iPad, File → Add to Dock in Safari on a Mac. Those two keep a separate library for the app, so choose **Save my library** first and load the file in the app. Firefox installs web apps only on Windows and Android, but the page works offline there too.

With a connection you always get the newest version. If the site takes more than four seconds to answer, the kept copy opens, and the newer one is there next time. Two things still need a connection: short share links (you get the full link instead) and pictures from a show pack.

## Help and reusable layers

Press **K** to look up a shortcut by key or action. Press **Esc** to return. Choose **Help → Help page** for a searchable, printable [Studio handbook](https://geoff-maddock.github.io/gradient-forms/help.html) in a separate tab. The build generates `dist/help.html` and embeds a copy in the offline studio.

Choose **Help** in the top bar or press **?** outside a text field. Start with the studio overview or search for a task such as “loop length”, “animated poster” or “split screen”. Choose **Follow along** to keep one step visible while editing. **Show control** locates the setting for that step. **Find** highlights an example scene, leaving your current work in place until you select it. Click the walkthrough title to collapse it. Instructions stay out of Live and exports. Escape closes help.

In **Layers → Reusable layers**, try **Marquee & marks**, **Pigment & embers** or **Winged pilgrim**. Choose **Insert on top** or **Above selected**. Undo removes the whole insertion.

To keep your own combination, expand **Save layers as a group**, check the rows, enter a name and choose **Save group**. Load a different scene and insert it there. Each copy keeps the layer order, masks, blend settings, relative rates and offsets. Palette links follow the destination’s bottom layer. Effects process the layers below them. The destination sets the overall loop length.

Use **Save project** to carry groups between sessions. Opening a project replaces the current group library. Deleting a group leaves inserted copies intact.

To contribute a how-to, add a title, search terms, ordered steps and an optional section title or control ID to HOW_TO in src/js/17a-guides.js. Optionally append an array of per-step destinations and a starter scene name. Use the exact visible control names and check that each destination opens.

## Visual recipes

Press **O → Explore combinations** and pick a recipe. **Acid press** pairs rotating stamps with a scrolling strip on a six-second loop. **Eclipse** combines a painted sky, a solar disc and an echo title over twelve seconds. **Phase scope** draws luminous curves behind contour lettering over eight seconds. **Robot poster** stands a machine built from Mech kit parts in front of a printed ground. **Fortune teller** hangs a wheel or a totem of glyphs before a wall or corridor of doorways.

Each seed produces nine numbered tiles. Choose a tile number under **Lock from** for each layer to keep, then press **Next seed**. Locked layers are identical across the next set, so their selectors show #1. Select **Vary** to unlock. With Subject unlocked, check **Character** and press **Generate** for a figure. Use the same recipe, seed and character choice with all locks released to replay the original set. Open a tile to edit its layers or save a project to preserve a custom mix.

## Typography

In any text visualizer, open **Look → Text → Words**. Use the arrows beside **Font** to audition 49 choices in eight groups. Try Syne for a wide headline, Barlow Condensed for tight columns, Rubik Glitch for distressed lettering or Pirata One for gothic titles. The sample shows your words without the visualizer effects. Seventeen of the fonts are inside the page and work offline: the ones the flyer looks use, plus Syne, Barlow Condensed and Pirata One. The rest, and letters outside Western European languages, come from Google Fonts. On the live site they are kept for offline use too. A page that has no copy of them marks those fonts **(online)** in the menu when there is no connection. Arial Black uses the system font when installed.

If a font or some of its letters can't be drawn, a note under the sample says so and offers the closest font that is inside the page. The export dialog does the same for everything in the export. An export that would use a stand-in font stops and tells you first; export again to go ahead anyway. A PNG does the same.

In **Echo press**, select an ink plate and check **Edit matching type together** before typing. This changes words and font on the listed layers with identical text, including hidden layers. Locked peers and image layers are skipped. Spacing, colors, placement and motion stay independent. Switching layers resets the checkbox.

## Type studies

Search **Type studies** in Browse for three eight-second, 4∶5 posters. Select a named layer in Layers and open **Look → Text → Words** to change the lettering.

- **Double bill** pairs a halftone Bodoni Moda ampersand with a scrolling Syne headline. Edit **Billing strip** to add a lineup. Use **Halftone ampersand** for a single initial or symbol.
- **Subcarrier** draws moving contours around a two-line Barlow Condensed title. Edit **Signal contours** and use Enter to set the line break. Toggle **Oscilloscope** to compare the title with and without the crossing trace.
- **Vesper tide** sets Pirata One against a moving sky. Edit **Molten title** and adjust Drip length. The **Solar crown** layer controls the rotating marks around the moon.

## Draw a motion path

Select a layer in **Layers → Shared motion**. Choose **+ New motion track** if needed, then **Draw path**. Draw with a mouse, pen or finger in the grid. Drag a dot to reshape the stroke or choose **Start over**. **Apply path** changes the whole track in one undo step. **Cancel** discards the draft.

The gold dot marks the start. Forward and Reverse join the last point to the first along the dashed segment. Swing eases to the end of the stroke and retraces it. The path uses distance along the normalized drawing, so pausing while drawing adds no delay. Adjust Horizontal and Vertical travel to change the width and height. **Edit path** revises the drawing and **Clear path** returns to Orbit.

## Layer modulation

Choose **Layers → Layer modulation**. Pick opacity, scale, X or Y offset, or rotation and click **Add route**. Set From and To, use Invert to swap them, and adjust smoothing in seconds. Each parameter accepts one source. Assign the same source to several parameters for coordinated changes. Bypass restores the underlying value without losing the route. Clear removes it. Timeline keyframes take precedence over routes.

Try a four-cycle oscillator on Scale and an inverted four-cycle oscillator on Opacity. Pointer X and Y respond to movement over the canvas. Bass, Mid, Treble, Level and Onset use the active audio input. Video and sequence exports use oscillators and optional baked audio bands. Unavailable inputs and pointer routes fall back to the base values during export.

## Layer detail

A layer scaled below the frame's size is drawn smaller too, which is faster. **Layers → Detail** sets this for the selected layer. **Auto** follows its size on screen, and draws in full for exports. **Full** always draws the whole size. **Half** and **Quarter** suit soft backgrounds: they are faster and slightly blurred, in exports as well, and can thicken fine lines. Effects always work at full size. On Auto, so do visualizers with lines or dots a set number of pixels wide.

## Layer studies

Open **Glass harbour** and expand **Layers → Scene camera**. Pan, zoom and rotate around a focal point on the main loop. Select each layer to change its depth. The near shore moves faster than the sky, while **Fixed overlay** anchors the viewfinder. Effects process the result in place. Scale up the background if its edges appear. Use **Frame proofs** to check the crop.

To make one look work in 9:16, 4:5, 1:1 and 16:9, expand **Layers → Format layout**. Turn on **Keep a focal point in every format** and drag the ring onto the subject. The format you set it in stays as it is; the others shift each layer's picture so the subject keeps its place. It is the point the scene camera turns around, too. Backgrounds, effects, fixed overlays, lettering and visualizers that already spread themselves across the frame are not shifted. For anything else, pick a format, select a layer and turn on **Only in 16:9** (or whichever format is showing) to give it its own scale, offsets and visibility there. Keyframes and layer modulation still replace those values while they run. Links, projects, stage slots, clips, proofs and exports all carry both.

Open **Night shift** for a kinetic poster. The headline enters letter by letter and the lower line moves word by word. Select either layer, edit **Text → Letter spacing**, then open **Form & motion** in Letter reveal. Adjust **Path bend** and **Baseline offset** to shape the title. Under **Animation**, choose **Path** for Entrance, set the direction and stagger, and leave enough **Hold** to read the whole title. Bounce applies to Ease out.

In **Engraved guardian**, select **Engraving** and open **Layers → Steering**. A hidden form turns this layer's own sliders at every point: here its brightness sets how thick each line is and how far it shifts. Steering can turn up to three things, from any smooth slider to zoom, position or time, and a 3D form can steer by its depth. Lines stay sharp, because the pattern is drawn with new numbers instead of being bent afterwards. Search **Steered figures** for six scenes, some of them folded with the **Fold** effect.

In **Pressure type**, select **Headline** and open **Layers → Displacement map**. The hidden **Current** layer bends only the scrolling text. Check **Preview field** to see its brightness, then uncheck it and try negative Horizontal or Vertical values to reverse the bend. Clip leaves gaps at the edges, Mirror reflects the image and Wrap brings it back from the opposite edge. Set both strengths to zero to bypass the map.

Try **Echo press**, an eight-second 4∶5 poster. The cyan and vermilion type drift around a fixed black impression. Select a plate, change its name under the stack and press Enter. Clear the field and press Enter to restore the visualizer name. **Duplicate** puts an editable copy above the selection. Copies keep shared motion and matte inputs. Existing layers continue to use the original matte source.

Search **Layer studies** in Browse. Open **Layers** to edit the stack, with the foreground at the top. Use the checkboxes to audition a layer, or hold **S** on its row to see it alone.

- **Sun dial** repeats two animated stamps into 16 outer teeth and nine inner petals. Select **Outer teeth → Layer repeater** to switch between Ring, Grid and Spiral. Set 2–24 copies, spread, scale, turn per copy or alternating reflections. Array turns move the arrangement around its center. Copy turns rotate each piece in place. Both use whole turns per main loop. Copies share one live image and one animation phase. For separate timing, duplicate a layer instead.
- **Counterform** sends ice-blue spirals and orange shapes around opposing orbits. Choose **Ice 1 → Shared motion → Path playback**. Forward follows the usual path, Reverse runs it backwards, and Swing travels halfway around and back with a smooth turnaround. Each layer keeps its own animation and phase offset. The diagram shows the selected layer’s route and the numbered members’ current offsets from their base positions. Scrub the main loop to inspect their timing.
- **Relay bloom** moves five rotating shapes along a figure eight. Select **Mint** and open **Shared motion**. Try Orbit, Figure 8, Triangle or Clover. **Sync** nests the shapes by setting phase offsets to zero. **Stagger** spaces them evenly in time from the bottom of the stack up. Both leave individual strengths intact. Use Undo to restore custom offsets.
- **Mirror press** pairs two moving fans with scrolling type. Select **Right fan** and open **Rotate & flip**. Each layer flips on its own axes before rotating around its center. Masks stay fixed to the frame. Linked wings and arms turn with the body. For a mirrored pair, duplicate the original, reverse its Offset X and rotation, and toggle Flip horizontal.
- **Liquid type** fills a scrolling marquee with a moving sky. **Night vessel** uses a hooded silhouette instead. Select layer 3 and open **Animated matte** below the blend menu. Alpha reads transparency and Luminance reads brightness. Invert swaps the revealed areas. Uncheck the source to hide its own artwork. Save both layers together when reusing the effect. Removing the source clears the matte. Effects and layers with their own mattes cannot be sources.
- **Tidal observatory** moves a distant sky, luminous curve and rotating stamps at different depths under a fixed frame. Select the fourth layer and open **Shared motion**. Adjust travel, zoom and rotation for the track, then try different Strength and Phase offset settings for each member. Raise the background scale if its edges appear.
- **Signal pilgrim** puts a small winged figure beside a rotating fan of combs and a luminous curve. In **Layers**, try **Place character → Left accent** or **Remove character**. Undo brings it back. Switching portraits in Character builder keeps the current placement. The landscape runs for 16 seconds while the curve cycles twice.
- **Phase loom** weaves two curves over a fine grid. Set the upper curve’s blend from **Difference** to **Screen** to turn dark crossings into highlights. The half discs make three revolutions per loop.
- **Soft circuit** uses a band mask to keep scrolling type readable over two moving stamp layers. Select **Type marquee**, switch to **Look** and replace the words. Adjust **Mask size** under **Layers** to widen the strip.

Placement moves the body, wings and held objects together. Unlock the figure parts to edit them. Removal needs another visualizer to remain in the stack. Independent weapons in solo mode stay in place.


**Made for:**
- **DJs and VJs.** Every loop is seamless. Layer looks with blend modes, drive them from a mic or a track, and play them full screen or on a projector with MIDI control.
- **Promoters.** The Flyer tab sets your line-up as moving type over a visual and exports it as an MP4 or GIF for a feed post or a story.
- **Anyone who wants a moving background.** Pick a look, recolour it, and export frame-exact MP4, WebM, GIF, HAP or PNG frames.

### Every visualizer

[![The Overview grid: every visualizer and layer effect](site/visualizers.jpg)](https://geoff-maddock.github.io/gradient-forms/)

Switch **Sets → Everything on**, then open **Overview** on the site to see this grid live. Click any tile to open it, or switch to **Explore combinations** for surprise mixes. In about half of them a hidden form steers the pattern, named like “Lines & grids (Guardian)”. Set **Click a tile to vary its** to **Steering** to try other links, or to link the layers of a tile that has none.

## Dark revelations

Search **Dark revelations** in Browse for three looping transformations. In **Layers → Character builder**, choose a hooded figure and set **Transform** to **Awaken**, **Unmask** or **Manual**. Try **Over the top** for a full crown and blazing eyes.

## Audio life forms

**Sound creature** (in the 3D shapes set) is a body of petals, tentacles and dust that grows out of the last ten seconds of sound. Each strand listens to one band of pitch, and a point further along it shows that band further back in time. A chirp starts as a bulge at the root and travels to the tip, and dust flies off at the moment of a loud note. It is inspired by artists who build animated creatures from field recordings, Andy Thomas among them.

Turn on a microphone or an audio file under **Motion → Audio** and it grows from that. While sound is on, a bar above Play has **Sensitivity**, from 0 (still) to 4, for everything that reacts to it, and for a file a slider to move through the song. With nothing playing it follows a made-up song that fits the loop exactly: pick chirps, a trill, a warble, a whistle, knocks or a chorus under **Look → Sound**. Five bodies arrange the strands: a burst, an orchid, a wreath (the last ten seconds laid round a circle), a rope and a tail. **Seconds for a sound to reach the tip** sets how slowly calls travel, and **Threads → petals** changes hair into feathers. The body is lit like a studio photograph: **Shadows and dark creases**, **Gloss**, **Glow**, **Speckles and fine skin** and **Blur what is far from the front** are under **Look → Colour & shading**. To export a creature moving to your file, tick **Bake file motion** in the export dialog.

**Sound totem** is a stack of discs, combs, rings and beads round a hollow ribbed column. Each hit in the sound throws one piece out, at a height set by its pitch and as far as it was loud. Over the next few seconds the piece shrinks, thickens, crumples, sags and is pulled back into the middle. **Combs**, **Plates**, **Rings** and **Beads** set the mix, **Seconds a piece lasts** sets how many you see at once, and **Hollowed out** eats windows into the column. It is modelled on a piece Andy Thomas made with particle simulations. This one works out each piece from its age instead, so it runs live, loops and exports the same way every time.

**Pigment tower** is a heap of coloured powder on a soft mound. A hit throws up a clump, a finger or a ball of dots, and some light a tangle of white wires that shines on the powder round it. **Loose powder**, **Smoke**, **Fans of light** and **Soft mound** set the air it sits in.

**Gilded bloom** is a grainy trunk studded with metal. A hit throws out a splash that tears into threads of liquid metal, or a ruffled petal, and some send off a fan of light. Dust drifts and gathers into threads round it. Both are modelled on Andy Thomas's sound pieces, and like the totem they work out every piece from its age instead of running a simulation. They draw a hundred thousand grains or more, so lower **Loose grains** if they run slowly.

Search **Audio life forms** in Browse for nine scenes built round the four.

## Liquid lettering

**Liquid lettering** swells your words into shiny tubes that run together like something wet. Type in the **Text** box, or use a logo picture there instead.

- **Flat ink → balloon → liquid metal** changes what the letters are made of.
- **Horns**, **Drips**, **Threads and drops** and **Coral twigs** grow out of them. **Another set of drips and twigs** moves them all.
- **Run together** joins each letter to the next. **Thinner → bolder** helps when the holes in a heavy font close up.
- **Outer letters reach up and down** gives the arched outline of a metal band's logo.
- **Melts away and back** takes the words off in patches once a loop.

The shape is worked out once for each word, which can take a moment when you drag one of the shape sliders. Motion can move the look of the letters but not their shape. Search **Shiny lettering** in Browse for six scenes.

## Fireworks and light trails

**Fireworks** are shells of dashes. The front of each dash is one colour and its tail another, so a new shell starts as a solid ball of the front colour, then opens into streaks that slow down and go out.

- **Dash length**, **Dash width** and **Front colour: share of the dash** set how a spark is drawn. **Lopsided** makes shells less even, and **Ball → flat ring** flattens them.
- **Fall** bends the sparks down like a willow, and **Rocket climbs first** sends up a streak before each shell.
- **Colours differ from shell to shell** gives each its own place in the palette.

**Light trails** are sheets of fine threads that flash out from the middle and curl, like a long exposure.

- **Separate threads → silk** and **One bright edge** change what a sheet is made of. **Start as a point → as a wide sheet** changes how it begins.
- **Point towards** and **Spread round** aim them, and **Colour goes by direction** ties the colour to where a sheet goes.
- Over other layers, set the layer's blend to **Screen** so that it only adds light.

Both run on the loop by themselves. With sound playing, each beat sets off new shells or flashes; turn that off with **Burst on the beat** or **Flash on the beat**. Search **Fireworks and light trails** in Browse for six scenes. **Bone carnival** has both too.

## Data diagrams and Decoding names

These two are flat layers that work alone or as a pair. Items take turns round the frame. Each one flicks through a few others, settles, then holds still.

**Data diagrams** draws molecules, bar charts, wire surfaces, dials, solids, graphs, threads and signals in thin lines.

- **Kind** picks one sort or mixes them, and **Set of drawings** gives you other ones.
- **Small print** adds the codes, crosses and labels. **Drawings flicked through** and **Torn while it changes** set how restless an item is before it settles.

**Decoding names** takes your own list from the **Text** box, one name a line, up to 32 names of 48 letters. Letters start wrong and settle one by one.

- **Show the whole list** puts every name up at once, like a departures board, and changes one line at a time.
- **Letter weight** and **Letter width** thin or widen any font. **Line up** and **Away from its place** move the names.

To pair them, use both as layers and give them the same **Items / loop**, **Showing at once** and **Places** settings: each name then lands beside its diagram. With sound playing, a new item comes every four beats; change that with **On the beat: beats for each item**. Search **Diagrams and names** in Browse for six scenes. **Bone carnival** has both too.

## Bones and bursts

**Rib fan** is one rib copied along a curve, each copy turned, grown and delayed a little more than the last, so a wave runs through the fan. It is made to be stacked with itself: in the scene **Bone carnival** it does the spine, two pairs of wings and the limbs.

- **Shape: bone → claw → tendril** changes what a rib is. **Shape changes as it moves** passes that change along the fan.
- **Smooth → open strands** takes each rib apart into seven strands you can see between.
- **How far the fan reaches**, **Fan climbs** and **Ribs point** make wings, a cage or a spine. For a wheel, set the reach near 0, **Turn from rib to rib** to 3 and **Ribs point** to -1.5.
- **Up or down** moves it without cutting it off at the edge of the layer.

**Clot burst** throws beads and lumps from the middle, over and over. **Loose → stuck together** gathers the beads into clots, **Beads → wet lumps** melts the clots into shiny solids, and **Pulled into strings** draws them out along their flight. With sound playing, **Kicked outwards by the beat** pushes them further. Neither form needs sound to move.

Search **Bones and bursts** in Browse for eight scenes built from the two.

## Poster city

**Neon crossing** looks up a city street through a very wide lens: posters of science-fiction anime people, visitors from elsewhere and machines, signs in Japanese, Korean and Chinese, black towers, blades along the kerb and a black sun in the middle of its orbits. Everything is printed flat, in six inks from the palette plus black and white. It is modelled on the crowded city collages of [Zabiwa](https://zabiwa.com/), with its own characters.

The posters can play the app's other visualizers. In Neon crossing or Hoarding, raise **Posters that play a form**, then choose what plays with **Forms**: favourites, patterns, tunnels, faces and monsters, light or living things. **Colours of the forms** keeps their own, takes the street's palette, or prints them in flat inks like the drawn posters. To play your own, set **Forms** to the last choice, add up to six layers and switch them off with the eye: each one plays on the posters just as you tuned it. Simulations, point clouds and trails can't play there. Search **Forms on the posters** for seven scenes.

- **Cast of posters** gives the pictures new grounds, colours and slogans for each number, and **Street plan** moves the buildings. There are 100 of each.
- There are three banks of posters: **Cyberpunk posters**, **Advertising posters** (drinks, noodles, shades, a lucky cat) and **Gonzo bizarro posters** (fur, teeth, eyeballs, a television for a head). Each slider sets how much of the street that bank gets, so all three can hang side by side. **Mix-ups** crosses them: the picture of one bank with the layout and words of another, often with one of its things pasted on. **Figures** picks whose people and giants stand in the street.
- The signs are real words. The cyberpunk ones are about cyberpunk cities and the politics of the galaxy: “votes for aliens”, “orbital parliament”, “don’t sell your memories”. The list, with the English, is `POSTER_WORDS` in `src/js/02t-posters.js`. After adding a character, run `tools/poster-art/words.py`.
- **In the middle** puts a column or a flying saucer in the street, **Someone close by** sets a figure in front of you, **Figures on the roofs** puts more above the shops, and **Head in the sky** hangs a giant in the smoke.
- Drag the picture to look round and use the wheel to walk. **Off** in the Look tab (Mouse over the image) stops that. **Look round**, **Look up**, **Walk down the street** and **Step to the side** are the same moves as sliders.
- **Drive down the street** takes you a whole number of blocks a loop. **Lens: long → wide** and **Look up** set how far the towers lean in.
- Drop a picture on the page to hang it among the posters. **Your picture on the posters** sets how many show it. A cut-out with a clear background can also stand on the column (**On top**) or close by (**Who**): choose **your picture**.

**Hoarding** is one of those posters on a lit board, a wall of them pasted over one another, or a figure cut out on a clear background to put over other layers.

**Poster ink** is an effect that redraws any layers the same way: flat inks, black shadows with sprayed edges, an ink line and a bright rim. **Colours: palette inks → its own** keeps the picture's own colours. Search **Poster city** or **Adverts and monsters** in Browse for ten scenes each.

## Your own video

Drop a video file on the page, or press **+ Add a video file…** in **Layers**. It becomes a **Video clip** layer, under any effects already on top, so Datamosh, Pattern ink, Kaleidoscope and the rest work on your own footage. Search **Your own video** in Browse for five scenes to drop a clip on.

- **From** and **To** pick the part to use. **At its own speed** plays it as filmed or at 0.1 to 8 times that; **In step with the loop** plays it a whole number of times in each loop, so the export repeats without a jump. **Make the loop … like the clip** matches the loop to the clip.
- The form can fill the frame or show all of the clip, change its brightness, contrast and colour, tint it with the palette, soften its edges, or cut out one colour such as a green screen.
- **Image cut-out**, **Picture dust**, **Fever room**, **Neon crossing** and **Hoarding** can show a clip instead of a picture: select the layer, then drop the file.
- On the timeline a clip starts from its **From** point where its timeline clip starts. Exports ask the file for each frame in turn, so no frame is dropped or repeated on a slow computer. That takes longer when the file has few key frames, as downloads often do; footage straight from a phone is quicker.
- The file never leaves your computer. The browser keeps a copy (up to 2 GB in all) so a saved look finds it again. Links and project files hold only its name and settings: on another computer, choose the same file again and it goes back where it was.
- Clips play without sound; add music in the export or on the timeline. MP4 with H.264 plays in every browser. Many browsers can't play HEVC or ProRes files, and the app says so.

## Unlikely pairs and Folded worlds

Search **Unlikely pairs** in Browse for fifteen scenes that set one form against another: an orchid of sound in a banknote's engraving, plasma beating inside a gold lattice, liquid chrome thrown out of a whirlpool. **Folded worlds** has ten more that look at a form through a fold, a mirror, a spiral or its own contours. Swap any layer's preset or palette in **Layers** to make your own version.

## Growth

**Growth** is an effect that keeps sharpening the picture below it until it grows into stripes, spots and mazes, like the skin of a fish or a camera pointed at its own screen. It works on any layers, and in **Output effects** in the Live tab. Search **Grown pictures** in Browse for six scenes made with it.

- **Pattern size** sets how wide the lines are, and **Spots → stripes → holes** how much of the picture they fill.
- **Holds to the picture** keeps bright parts full and dark parts empty. At 0 the pattern covers everything and ignores the picture's light and dark.
- **Runs across the outlines → along them** gives bristles on the left and contour lines on the right.
- **Pushes outwards**, **Turns** and **Crawls along the outlines** keep it moving, so it splits and joins as it goes.
- **Grows afresh** clears the pattern and grows it again that many times a loop, which is what makes the loop close. At 0 it never stops growing, which suits Live, but an exported loop shows a jump where it starts again.

## Hooded coven

Search **Mech yard** in Browse for six scenes that put several robots in one picture: a painted convoy, a duel, a drafting sheet, a kit box, four cards and a neon street. Every robot is its own layer, so select one in **Layers** to swap its parts, change its **Kit number** or move it. Several raymarched robots at once are heavy; lower the preview resolution if playback stutters.

Search **Shell collection** in Browse for three scenes built around the Seashell form: a collector's plate, a tide pool at night and a cutaway spiral with type running round it.

**Guardian** is a glossy face that fills the frame. Pick one to four eyes, a mouth (beak, trunk, tusks, grin or breathing mask) and a crown, then change the **Face number** for new proportions. **Soft to armoured** goes from moulded vinyl to cut plates, **Mood** tilts the brow and lids, and **Lacquer** sets the shine. Search **Guardians** for seven scenes built round it.

To cut a figure out of its background, open **Background**, just under **Presets**, and choose **Transparent**. It stays on while you try other presets of the same visualizer; **Reset to preset** brings the background back.

Guardian can also transform; the controls are under **Transform**:

- **Times round the faces / loop** turns the face into others and back to the start each loop. **Faces in the chain** sets how many. Face B has its own eyes, mouth, crown and number; a third and fourth are worked out from B's number. **Time held on each face** sets how quick each change is.
- **How it changes:** *melt* blends one face into the next, and one eye splits into two. *Wave* sweeps the new face out from the middle behind a ring of light. *Retract* folds the parts away and brings new ones out. *Turning slabs* cuts the head into slabs that spin round to the next face.
- **Open the head** swings the two halves apart round a giant eye inside.
- **Twist** wrings the head, and **Squash on the beat** flattens it on each beat.

At 0 times round, use **Blend by hand into face B**, or key it in the timeline.

In **Gradient brush** and **Gradient blends**, the **Eraser** controls turn some strokes into erasers that cut through the strokes below them. Pick the top stroke, every other stroke or all but the first, then set the eraser's size. **Eraser hollow** cuts rings instead of holes, and **Erase with one stamp in every** spaces them out along the stroke. On a transparent background the layer below shows through the cuts. Search **Brush studies** in Browse for examples.

Set **Brush** to **letters or picture** to stamp words or a logo instead of a shape. A **Text** section appears for the words, the font or the picture, and the gradient runs inward from each outline. **Letters** stamps the whole text each time or one letter after another, which spells the word out along the stroke. **Letters face** keeps them upright or turns them along the path. Dropping an image on the page while a Gradient brush layer is selected switches to this brush.

Open **Drawn strokes** in the same panel and choose **Draw on the picture** to paint with your own lines. Each line drawn over the canvas becomes one of up to four strokes, in the order you draw them. They draw on and wipe away once per loop; set **Draw** to **painted** to leave them up. Brush, gradient, mirror and eraser settings all apply to them. **Remove last** and **Clear** take strokes back, Undo steps through them, and links and saved scenes carry them.

Search **Wreckage** in Browse for six glitch collages. They are built from three visualizers and an effect:

- **Grid wreck** tears flat slabs of paint over bent wire grids. **Held steps** makes it move in jumps like stop-motion, and **Flood of one colour** pours over the frame and drains away.
- **Splinters** cuts one marbled sheet into hundreds of shards that burst, rake or whirl. **Held to a square** turns it into a picture bursting its edges.
- **Taffy pull** drags a square picture out into long tongues, as a smear tool would. **Echoes** repeats it in steps.
- **Fold** is an effect that bends the layers below through a mathematical map: inside out, petals, a two-ended spiral, a hyperbolic disc, a ball or arches. Plain stripes and grids turn into figures, so start with something simple.
- **Pixel pull** is an effect: it stretches the pixels of the layers below into curtains, drips or outward streaks. Add it over anything, and a mirror from **Kaleidoscope** after it.

Search **Fever rooms** in Browse for fourteen scenes made with five rooms and an effect:

- **Fever room** is a room hung with collaged screens, with a pale idol walking on legs of bone among pills, syringes and eyes on stalks. Drop a picture on the page and it goes up on the screens; **Your picture on the screens** sets how many show it. **Pictures pulled into threads** drags the walls, floor and mounds out into strands, **Pictures glow like neon** sets how brightly they shine, and **Colours pushed past the top** turns bright colours inside out. Set **Room** to none for the idol alone on a transparent background.
- **Static saint** is a tower of heads with up to 48 arms and an eye in every palm, in a tall round well with a halo of screens.
- **Drowned signal** is a jellyfish with a head in its bell, in a flooded room. **Murky water** and **Light through the water** set the mood.
- **Signal moth** has wings made of pictures, in a hive of six-sided screens. **Wings** picks a heat map, brain folds or threads.
- **Gullet** is a worm with rings of teeth and a head on its tongue, in a ribbed throat. **Mouth open** and **Tongue out** pose it.
- **Datamosh cut**, **Datamosh bloom** and **Datamosh smear** are the other classic datamoshes, made for **Output effects** in the Live tab. **Cut** acts when you change looks: the old picture stays and is dragged about by the new one's movement, then the new look comes back block by block. **Bloom** repeats one movement over and over, so the picture bursts open. **Smear** lets whatever moves wipe its colours over what stands still. Cut and Bloom can also start on the beat.
- **Datamosh** is an effect: blocks of the picture get stuck on an old frame and are dragged about by whatever moves below, as in a damaged video file. It works on any layers and shows most where there is movement. **How much is caught** sets how much breaks up, and **Middle left alone** protects the subject. A still picture has no earlier frames to use, so play it or export a video to see it properly.

**Mascots** draws twenty-one characters as clean vinyl toys. Twelve are out of books, films and folklore: the 1928 mouse, the 1927 rabbit, the 1919 cat, the 1929 sailor, the 1926 bear, Uncle Sam, Humpty Dumpty, the Cheshire cat, Pinocchio, Santa Claus, the Tin Woodman and Count Orlok. Six sold things: the 1898 tire man, the 1916 peanut, the 1898 gramophone dog, a 1904 soup kid, the 1907 Dutch boy and the 1914 salt girl. A gingerbread man, a dough baker and a circus clown are our own designs. Slide **Clean → weird** up to wring, melt, swell and slice them; the **Weird** controls under **Details** set how much of each. **Cross with the next one** breeds two of them, and **How many in a row** lines up the cast. Search **Mascots** for eight scenes.

The first eighteen are drawn after versions old enough to be in the public domain in the United States. Other countries' rules differ, and several names and likenesses are still trademarks, so check before you use one to sell something.

Search **Hooded coven** in Browse for six animated scenes, or swap just the figure in **Layers → Character builder → Hooded coven**. Start with The unspoken and try **Over the top** to wake the eyes and crown. See the [hood controls](docs/Painted-rituals.md#hooded-coven).

## Character builder

Open **Violet conduit**, then choose **Layers → Character builder**. Choose a **Night court** figure to replace just the character, or keep Violet conduit and split the pair of arms to give each hand its own grip and action. Save the figure by name, then try it in another scene. Use **Export figure** for a single character or **Export saved** to move your collection between browsers. See the [character guide](docs/Painted-rituals.md#character-builder).

## Spectral realms

Search **Spectral realms** for **Cinder lake**, **The hollow nave** and **Violet conduit**. Change Setting on Underworld to switch between volcanic terrain and a bone cathedral. Layer Phantom air behind or above the character for fog, embers and orbiting light. See [Spectral realms](docs/Painted-rituals.md#spectral-realms).

## Ritual gestures

Search **Ritual gestures** for **The chain warden**, **Keeper of embers** and **Moth invocation**. Select Relic bearer and try Action with different grips. Use Summon with an open hand for a floating light. See [Ritual gestures](docs/Painted-rituals.md#ritual-gestures) for controls.

## Living armoury

Search **Living armoury** and try **Marrow herald**, **Iron vesper** or **Coil keeper**. Select Bone oracle and change Body to swap the silhouette. Relic bearer arms follow the character while retaining their own weapons and gestures. See [moving a figure](docs/Painted-rituals.md#moving-a-figure).

## Charnel landscapes

Search **Charnel landscapes** for **Mouth of the pit**, **Basalt crossing** and **The last ember**. Select **Charnel bank** to reshape the valley in X–Y mode. Set Skull density to zero for bare rock. See the [foreground guide](docs/Painted-rituals.md#charnel-landscapes).

## Night altarpieces

Search **Night altarpieces** in Browse. Open **Moth cathedral**, select **Thorn wings** and change Wing to try bat, feather or moth. Select the upper **Sun reliquary** for the pendant or the lower one for the crown. Open **The drowned bell** to play the skyline with **Drowned keep** in X–Y mouse mode. The [scene guide](docs/Painted-rituals.md#night-altarpieces) covers all five compositions.

## Ritual armoury

Search **Ritual armoury** in Browse. Start with **The iron oath** for a crowned figure with two independently posed arms. In **Relic bearer**, change Grip to pick an implement or an open hand. Adjust Elbow out and Elbow bend for the pose, then Grip angle for the implement. Enable Weapon alone to lay it over another visualizer. In **Bone oracle**, change Head to a skull, helm, raven, ram, cyclops, stag or moth. See [Painted rituals](docs/Painted-rituals.md) for assembly and audio mappings.

## Paint workshop

Search **Paint workshop** in Browse. **Vesper host** places the paint effect under the candles and lightning. **King of rust** paints the entire stack. **Thorn reliquary** connects the eyes with vines, and **Marsh lights** layers two rows of candles in front of a distant procession. **Enamel garden** and **Silver current** apply the same finish to Flower and Liquid chrome.

On any scene, choose Add layer → Effects → **Brush & pigment**. Use **Ivory miniature** to protect lettering and eyes or **Palette knife** for bolder marks. Move the effect below a layer to leave that layer sharp. Start with **Paint mix** at zero and bring it up to compare. [The workshop notes](docs/Painted-rituals.md) cover the presets, live performance controls and scene construction.

## Motion graphics

Search **Motion graphics** in Browse. **Butterfly switch** opens a mirrored fan, **Carbon carousel** spins four serrated curls, and **Parts manifest** pairs a changing collage with a scrolling symbol strip. **Arc discharge** is square and **Violet relay** is vertical.

To build a sequence, try the three wide scenes in that order on the timeline. Use hard cuts between them. For a variation, keep the frame steady and change only the artwork.

- **Kinetic stamps** draws wings, bolts, curls, combs and half discs. Try the **Loose parts** preset, set **Poses / loop** to 8 and **Pulses / loop** to 4. Each pulse spans two poses. Reduce **Variation** for tighter alignment or set **Poses / loop** to 1 to hold the arrangement while it moves. **Advance on live kicks** uses detected hits during playback. Exports use the pose count.
- **Registration marks** adds crop marks, a rotating target, ticks, circuit traces, colour chips and an optional side strip. Add **Proof marks** as a transparent top layer. For a strip on the right, set **Side strip width** to 0.25 and **Horizontal centre** in the stamp layer to −0.25.
- **Cut-up collage** adds stepped and lightning shards. Raise **Shard gradient** and reduce **Shard shading** for clearer colour transitions.

The studies draw on the shifting scale and layout in [Struggle](https://www.instagram.com/p/DgbJsLQo0OV/), the paired details in [ANIMA](https://www.instagram.com/aa.mot1on/reel/DgfdC1st0hR/) and the panel cuts in [208](https://www.instagram.com/aa.mot1on/reel/DgLn3SkIKDf/). All shapes are generated in WebGL.

## Animated print studies

Search **print** in Browse. Each of these visualizers has six presets, six motion sets and a transparent background option.

- **Guilloché engine** draws fine rosettes. Adjust Phase spread to open the weave or tighten it into a single band.
- **Ribbon loom** alternates over and under at each crossing. Adjust Wave depth for movement and Satin sheen for highlights.
- **Signal orchard** draws contour bands around moving clusters. Increase Ink spread to join neighbouring shapes or raise Paper gaps to separate the rings.

## Pattern ink

Open **Layers → Pattern ink** for flat-ink rooms in which every surface has its own pattern:
- dashes that follow the form, leopard spots, wavy suit stripes, labyrinth worms, chevrons, blinds shadows and floating eyes
- black silhouettes with glowing eyes
- marks that boil like stop motion, and palettes that flip on the beat

- **Pattern rooms** draws five original tableaux: an armchair, a night watcher, a window cat, a big coat, and a witch and ghost. No picture is needed.
- **Pattern ink** is an effect layer that gives the same look to anything below it. Load **Your picture in pattern ink** and drop a photo into its cut-out.

[docs/pattern-ink.md](docs/pattern-ink.md) covers the rest:
- the workflow, from studying a reel with `tools/reel-study.sh` to exporting a 4:5 MP4
- which controls carry which part of the look
- how to add a room

The rooms follow the techniques in [darren.computer](https://www.instagram.com/darren.computer/)'s reels, such as [tired of waiting](https://www.instagram.com/p/DhBXSpfJP0q/).

## Studio workflow

The app opens with the essential controls. **All controls**, at the top right, adds the rest: layer tools such as steering, repeaters and shared motion, single motion transforms, finer colour settings and the loop's grain and seed. Whatever the selected layer already uses is shown either way, and following a guide turns the switch on when it needs to.

1. **Browse**, on the left, lists **Forms** and **Scenes** (stacks of layers, yours included). Try a search like “quiet portrait”. Picking one opens it, and the **Look** tab changes its shape, colours and motion.
2. **Layers** stacks forms and effects. Use **Loop** beside Play to change the duration in seconds. Each layer keeps its own cycle count. For musical timing, set **Tempo** in 4/4 bars and BPM. Four bars at 120 BPM sets an eight-second loop. **View → Margins and thirds** draws guides. Under **Colour**, with All controls on, open Stop positions and drag adjacent positions together for a hard edge. The first stop stays at zero.
   **Mouse over the image** (in Look) lets you play the image directly. Press **D** to go through the form's own options, **Shift+D** to go back. **Move**, the first, puts the form where you drag it while its background stays (**Position X** and **Y**, next to Zoom, are the same thing as sliders); a layer that is smaller than the frame, or already moved or turned, moves by its Offset instead. Then comes what suits the form: **Turn** for 3D forms, **Centre** for forms that have one, or **Spin**. The wheel or a two-finger pinch zooms. **X–Y** maps the pointer to two sliders, X left to right and Y bottom to top, while you press (or on hover). **More options** lists up to ten: every way to drag the form, its size, and further pairs of its sliders. For X–Y, each visualizer remembers its own pair, and the wheel plays Zoom or a third slider you pick. Hold **Shift** for fine control, **Alt/⌥** to use the other mode for one drag or scroll, and **Ctrl** while scrolling (or a trackpad pinch) to zoom. Each drag is one undo step, a locked layer stays put, flyer text still drags, and Live, Stage mode and Overview ignore it.

   **Auto setup**, in the same section, tests the form's sliders on small off-screen pictures and puts the ones that change it most on X, Y and the wheel, leaving out the part of a range that blanks the picture. **Shuffle** finds another strong combination, and a locked row stays as it is. With several layers, **Parallax**, **Fan**, **Scatter**, **Follow** and **All strongest** make every layer follow the pointer, on top of the look's own sliders; backgrounds, text, frame marks, effects and locked layers stay still. They write ordinary routes, which you can edit under **Layers → Layer modulation**, where a route can now drive any smooth slider of the form too. Pointer movement plays live and in clean output, and exports leave it out.

   **Play from the keyboard** (the **`** key, or its section in Look) turns the letters into an instrument. Hold **Q–O** to push a slider up or **A–L** to push it down, and it springs back when you let go. Tap **Z–M** to pulse a layer, on the beat if you like. The keys get the form's strongest sliders, spread across the layers, and each set of visualizers remembers its own. It works in clean output and Stage mode, where numbers still fire slots. **P** still taps the tempo, letters with **Shift** keep their usual shortcuts (so **Shift+B** is blackout), and **`** or **Esc** stops. Nothing you play is written to the look, and exports leave it out, unless you record it.

   **Record what you play** (**Shift+`**, or its section in Look) turns a performance into part of the loop. It waits for your first key or move, follows the keys, the mouse options, layers that follow the pointer and the panel's sliders for one whole loop, then blends the end into the start so it repeats without a jump. The sliders go back to where they were and the recording moves them from there, so you can still adjust them. Record again to add more, or clear one movement at a time. Recordings are part of the look: exports, links, projects, scenes, Undo and the timeline carry them. Output effects are not recorded.
3. **View → Finish and proofs** offers black point, highlight compression and output dithering below the flyer. Each is off by default. Preview four formats renders stills at one phase and flags flyer boxes near the edges. It restarts feedback trails. Click a proof to change aspect. **Save sheet PNG** downloads the four displayed stills and their margin warnings together without restarting trails. Choose **Preview four formats** again after edits to refresh the sheet.
4. **Timeline** places clips at specific times in four lanes that stack like layers: each lane is laid over the ones below with its blend mode, and clips on the same lane transition where they overlap. Pick a lane by its name to add to it, use its **+** button, or drag a visualizer onto it. **♪ Add music…** shows a track's waveform and beats under the ruler, plays it with the timeline and snaps clips to the beat. See [docs/timeline.md](docs/timeline.md), also under **?** in the timeline. Select a clip and open **Edit timing & keys…** to edit start, duration, source offset, fade in, fade out and active-layer opacity, scale or palette phase. Each key controls interpolation toward the next. Splits and trims retain source timing. Scrub to see the full composite.
5. **Export** offers Current look and Timeline when available. Play or seek the timeline first to select it automatically. Exporting a timeline covers its entire duration, including black gaps. To export part of one, set **In** and **Out** in the timeline or select a clip, then pick the **Part**. A timeline ignores loop repeats. MP4 and WebM use WebCodecs where available. The WebM recorder fallback runs in real time. GIF and zipped PNG frames omit grain.
   **HAP** makes a `.mov` for VJ apps such as Resolume, VDMX, MadMapper and TouchDesigner. Files are large, but many can play at once, and they can be transparent: set the background to Transparent (on the bottom layer of a stack). If edges look dark or bright in your app, change how it reads the clip's alpha, or pick the other kind under **Transparency**. Sides are rounded to multiples of 4, so 1080 × 1350 becomes 1080 × 1352. HAP files hold one loop, with no sound or grain.
6. **Live** is for performing. Prepare named Stage slots, choose a switch time and watch the private preview. Lock slots disables slot editing while leaving triggers available. Enable MIDI pickup to wait for mapped knobs to cross the current value. In Stage or clean output use B to fade the monitor and projector to black or restore them. Blackout does not affect exported files.

### Effects over everything

**Live → Output effects** applies up to eight effects, in order, to whatever is playing: one form, a stack of layers, a transition or the timeline. They stay when you change presets, scenes or Stage slots. Every layer effect is available, with its presets and sliders under **Edit**.

- **On / Off** switches one effect, over the **Fade** time. **Alt+1** to **Alt+8** do the same.
- **Hold** flips an effect only while you press it.
- **Amount** blends an effect with the clean picture. **Bypass all** (**Alt+0**) shows the clean picture and keeps every switch as it is.
- Right-click a switch, **Hold** or a slider to learn a MIDI control.
- **Copy to layers** adds the effects that are on to the look, as ordinary layers.

Flyer type stays on top, unless you turn on **Affect the flyer type too**. PNGs include the effects, and so do exports unless you untick **Output effects** in the export dialog. The browser remembers them and project files carry them. Look links and Stage slots leave them out.

### Cue a scene during a set

In **Live → Stage**, set **Switch** to **Manual** to audition a slot privately. Pick the destination transition and duration beside the slot. Click a slot, use a number key in Stage mode or trigger a learned MIDI pad. **Take now** fires immediately and **Cancel** clears the cue. Right-click either button to map it to MIDI.

For **Next beat** or **Next bar**, set the tempo and press **Downbeat now** (⇧P) on beat one. Type the BPM, or press **Tap** (P) along with the music, three times or more. A pause of two seconds starts the count again. Tap and Downbeat can be mapped to MIDI pads. This is a free-running four-beat clock. It does not analyse sound. A cue whose shaders are still loading waits for the next boundary. **Next loop** follows the visual loop while playing and fires immediately when paused. **Immediate** keeps the original behaviour.

To follow DJ software or a drum machine, press **Connect MIDI** in the Live section and choose the device under **Clock from**. Its Start message sets beat one. If you connect part-way through a song, press **Downbeat now** once. If the clock stops or the device is unplugged, the last tempo carries on. The Tempo status says where the tempo comes from and whether the clock is still arriving.

Only cues follow the tempo at first. Tick **Loop follows tempo** under **Tempo** to keep the main loop at the number of bars set there. The loop then speeds up or slows down by at most a tenth until its bars meet the beat, so the picture never jumps. It has no effect while a timeline plays. Strobe's flash cap still applies.

Under **Record scene changes**, press **Record** before the first switch. Stop recording to replay the starting look and timed changes, or use **Save take** to keep a separate JSON file with scene snapshots, phases and transitions. **Load take** restores a take without replacing your slots. Firing a slot interrupts replay. Microphone audio and live control movements are excluded.

## Benchmark

**View → Speed test**, shown with All controls on, times every visualizer's first preset and every starter scene at 960 pixels on the long edge. It uses the graphics card's own timer where the browser has one, and otherwise waits for a pixel to be read back, which is less exact. Shader compile time is listed apart from drawing. A shader that fails is named and the run carries on, and **Stop** keeps what was measured so far. An effect is timed over a plain gradient, since it can't be drawn alone.

The visualizer and scene lists then mark what is **medium** (2 to 6 ms a frame) or **heavy** (6 ms or more) on that computer. The marks stay in that browser until you choose **Clear my marks**. To ship marks with the page, choose **Save results**, save the file as `src/benchmark.json` and rebuild. Results from a software renderer are never shipped as marks.

## Keeping work

**File → Save project** downloads a versioned JSON file with the current look, resolved layer states, timeline, stage, flyer, inline pictures, finish and export settings. Open project validates and asks before replacing the current edit. Keep separate copies for different shows. Copy look link covers one look, and **File → Save my library** your presets, motion sets, scenes, saved timelines and gradients. Library and project files both carry your saved gradients. Opening one adds the gradients you don't have and never replaces yours; you can keep 24. Only the colours are saved, evenly spaced, and not uneven stop positions. **File → Autosave a backup** keeps one optional local recovery copy. Large embedded images can exceed browser storage. If a warning appears, download a project before leaving.

Audio files, MIDI mappings, hardware permissions and font files stay outside the project. Add the audio file again on another machine.

With an audio file loaded in **Motion**, Export offers two things:

- **Bake file motion** moves the export to the file. It covers the audio waves, layers that react to sound, scenes that count beats, Strobe (its flash cap still applies) and the Spectrum visualizer. It is worked out in 10 ms steps from the start of the file, so the result doesn't depend on the frame rate or on where the export starts. It uses the same **Sensitivity** as the live picture. Levels can differ a little from what you see live.
- **Include sound** puts the file in an MP4 or WebM, at its normal speed whatever the playback speed. MP4 uses AAC where the browser can encode it and Opus otherwise. WebM uses Opus. The sound ends with a quarter-second fade.

**Start at** sets where in the file both begin: type minutes and seconds, or choose **Now playing**. Part of a timeline starts as far into the file as it is into the whole piece. If the export outlasts the file, it can repeat or fall silent. GIFs, PNG frames, HAP files and real-time recordings have no sound, and the microphone is never exported.

Reduce flashes mutes the Strobe scene and brightness modulation in preview only. Other visuals may flash. The preview starts paused when the system requests reduced motion.

## The live site

The live site is GitHub Pages, deployed by `.github/workflows/pages.yml`. Every push to `main` runs `npm test` and draws every visualizer in headless Chrome (`npm run test:render -- --only=draws`). If both pass, it publishes the fresh `dist/index.html`. Pull requests run the same build and tests but don't deploy. The site has no show pack (`show-pack.json` stays out of the repo), so flyers there start without default pictures. Files in `site/` (the link-preview image and the README pictures) are copied beside the page when it deploys. The build itself writes the rest of the site: `sw.js`, the manifest, the icons and the fonts (from `src/app/` and `src/fonts/`).

## Flyers

The **Flyer** tab turns a visual into an animated show flyer. Your line-up is set as moving type over the looping visual, and the type goes into every PNG, MP4, WebM and GIF export. It's off until you pick one of the twelve ready-made looks. Each look loads a visual and a type layout together, or you can change only the type. The show details are saved in this browser. Set the poster shape with the aspect menu: 4:5 for a feed post, 9:16 for a story, 1:1 or 16:9. Export at 1350 px for 1080 × 1350.

- **Images.** Each headliner can have a logo, which replaces the name, and a photo, which sits beside it. Each look treats them its own way (a glitch duotone, a round sticker, a polaroid, green pixels). **Illustrated** makes your own illustrated flyer the hero: the art sits in a frame that punches on the beat and glitches in bursts, and the details it doesn't carry are set around it. **Fit layout to images** gives each photo frame its photo's shape, sizes logos by area, and spaces the headliner rows by their real heights.
- **Show pack.** A `show-pack.json` published beside the page supplies default pictures: `{"images": {"logo0": "data:image/png;base64,...", "photo0": ..., "art": ...}}`. The slots are `logo0`–`logo3` and `photo0`–`photo3` in headliner order, plus `art`. A show pack holds artists' pictures, so it's gitignored and never committed to this public repo.
- `src/js/06b-flyer.js`: the details, the type layouts (each a pure function of a 2D context, the frame size, the loop phase and the images), and the looks.
- `src/js/12c-flyer-overlay.js`: draws the layout into a canvas and lays it over each frame in `draw()`; loads the images and the show pack; and builds the Flyer tab.

## Working on it

No dependencies beyond Node 18+.

```bash
npm run build    # src/ → dist/index.html
npm run watch    # rebuild on every change in src/
npm run build:offline   # the same page with every font inside, in dist/offline.html
npm run build:single    # the usual page with the poster art inside, in dist/single.html
npm test         # build, then check data, motion sets, scenes and the GIF encoder
```

Open `dist/index.html` straight in a browser (no server needed). There are three builds:

- `npm run build` writes `dist/index.html`, the one on the live site. It holds the Latin letters of 17 core fonts (about 400 KB, the limit `npm test` checks) and loads the others from Google Fonts. The poster art of Neon crossing and Hoarding is beside it, in `dist/poster-art.js`, and is fetched when one of them is first drawn: keep the two files together.
- `npm run build:single` (`node build.js --single`) writes `dist/single.html`, the same page with that art inside, to pass on as one file.
- `npm run build:offline` (`node build.js --fonts=all`) writes `dist/offline.html`, about 6.4 MB. It holds every script of all 48 fonts and never contacts Google Fonts.

`npm run test:input` tries touch, modifier keys, image files, a stand-in microphone and MIDI controller, the output window and a browser with no video encoder. [Browser and hardware checks](docs/browser-checks.md) lists what has been tried and what still needs a real device. These tests and the drawing tests below also run in Safari's engine and in Chrome on Mac and Windows, and these run in Firefox too (`.github/workflows/browsers.yml`).

`npm run test:render` draws the page in headless Chrome with software WebGL2. It checks that every shader compiles and draws, that loops close, that the picture comes back after a lost graphics context, and that short exports have the right size and length. Add `-- --full` for every starter scene, or `-- --only=mechkit` for one thing. It needs Playwright, once: `npm install --prefix tests/render && npx --prefix tests/render playwright-core install chromium`. Pull requests run the quick set and the full set runs nightly (`.github/workflows/render.yml`). Pictures of failures go to `tests/render/out/`.

On Linux, `-- --angle=gl-egl` draws with Mesa (`apt install libegl-mesa0 libgl1-mesa-dri`), about four times faster on GitHub's machines, which use it. `-- --shard=1/3` runs one of three parts of equal length, going by the seconds in `tests/render/times.json`. `-- --times=FILE` writes the seconds of a run, to bring that file up to date.

The optional integration test `node tests/studio.cjs` runs after the build with jsdom installed. It simulates the DOM and graphics calls, exercises project import, timeline export and cancellation, and does not validate actual pixels or codec output. The regular test suite has no external dependencies. See [the review](docs/visualizer-review.md) for the original roadmap and hardware verification scenarios.

## Layout

- `src/index.html`: the page shell. `@@CSS@@` and `@@JS@@` are filled in by the build.
- `src/styles.css`: all styles.
- `src/js/NN-*.js`: the script, in parts concatenated in name order into one `<script>`. They share one scope, so order matters: data first (shaders, scenes, presets, banks), then state, motion, layers, rendering, UI, export, keys and boot last.
- `src/lib/gif-encoder.js`: the GIF encoder. `16-export.js` pulls it in with `/* @inline lib/gif-encoder.js */`, and the tests `require` it directly.
- `src/lib/hap-encoder.js`: the HAP encoder and `.mov` writer, shared the same way. `16b-hap.js` runs it in workers, and `tests/hap-read.js` reads its files back.
- `src/vendor/`: third-party libraries bundled into the page (the MP4 and WebM muxers, MIT, with their licences). The build stores each one compressed in an inert block, and export unpacks it on first use, so export works offline.
- `src/fonts/`: the web fonts as Google publishes them, each with its licence (SIL Open Font License or Apache 2.0). `fonts.json` marks the core ones. `node tools/fetch-fonts.js` refreshes the folder from npm, and needs running after you add a font to the link in `src/index.html`. The build puts the licences in the page with the fonts.
- `src/app/`: what makes the site installable and work offline. `sw.js` is the service worker: it serves the newest page when the site answers and the kept copy when it doesn’t, and stands in for Google Fonts. The build gives it a fingerprint of every file, so a new version downloads only what changed. The page’s side is `src/js/18g-offline.js`.
- `build.js`: the build script.
- `tests/run.js`: checks that need no browser.
- `tests/render/`: checks that draw in a browser.

## Adding things

- **A visualizer**: add its entry to `SCENES` (`02-scenes.js` for forms, `05-text-scenes.js` for text). Each parameter `[id, label, min, max, step, default, type]` becomes the uniform `u_<id>`. Then give it a preset bank in `06-banks.js` and motion sets in `MOTION_DEFS` (`08-motion.js`). `npm test` reports anything missing.
- **Its set**: put the id of a new visualizer or effect in one themed set in `06c-sets.js`, or `npm test` fails.
- **A starter layer scene**: `SCENE_DEFS` in `09-layers.js`.
