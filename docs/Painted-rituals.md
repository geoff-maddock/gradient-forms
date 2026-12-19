# Painted rituals
## Building a moving record sleeve

Start with **Choir of ashes** in Browse → Painted rituals. Hide the top four layers. Watch the yellow ground move for a few seconds, then restore one layer at a time from the bottom. Change the sky palette while leaving the eyes alone. Finally mute the skull. If the composition still holds together, the other layers are doing their job.

### Reading the six supplied images

These are observations about visible marks. They don't establish the artist's actual materials or working process.

| Reference, in upload order | What carries the image | How to animate it |
| --- | --- | --- |
| 1 · White shroud | Two upward arcs act like a canopy. Dark roots run down in the opposite direction, towards a luminous opening. The pale head nearly disappears into the white electricity. | Anchor the wing elbows high, center the brightest sky below the chest and put the active eyes low. Let a pulse travel up one side. Reserve the opposite side for a crescent. |
| 2 · Black apparition | Orange swirls occupy much of the picture. The figure reads almost entirely from what the orange cannot enter. A few pale hooks give the silhouette direction. | Keep the body near black. Move the light behind its outline and hold the eyes steady. Use one oblique white stroke across the lower frame. |
| 3 · Axe bearer | The blue green upper sky, violet procession and red ground form three distinct horizontal distances. An upright figure and nearly vertical bolts connect them. | Give each plane its own motion speed. Keep the weapon still at the hand. Let the white stroke hit its tip while green smoke travels sideways near the floor. |
| 4 · Charnel arch | Teal thorns join very different scales of skull. The quiet red gap in the middle is as important as the crowds around it. Acid eyes punctuate the borders. | Place separate small masks along the edges. Leave a hole in the center. Open the eyes in sequence while the thorn connections carry a slower wave. |
| 5 · Candle vigil | The figure is a collection of disconnected lights in a large dark field. The upper symbols counterbalance a low line of small warm lights. | Reduce the membrane to its spars. Use long quiet intervals, sparse illumination and only one large gesture per loop. |
| 6 · Record sleeve | The title, high logo, dark figure and lateral eye occupy different zones. Lightning leads into the figure. The image also has perspective and glare from the sleeve photograph. | Protect the upper right and bottom for type. Use an independent image layer for a supplied logo. Treat the glare and surrounding carpet as properties of the photograph. |

### A shared paint vocabulary

At a distance the images reduce to three values. A colored weather field carries the midtones. A single connected dark mass holds the figure together. Short strokes of bone white identify a few surfaces. Try temporarily desaturating the result before adding accents. If the face disappears, change the light pool or bone value first.

The local contrast varies with the subject. The eye's highlight needs a sharper edge than its lid, the lid a sharper edge than its enclosing vine, and the vine a sharper edge than the field. In the study, the eye uses only part of the coordinate displacement that the thorn receives. The pupil and highlight share one gaze transform. Full-frame random noise would break that relationship.

A stroke has a direction, a changing width, a deposit of color and a broken edge. Tempest ground folds elongated pigment bands in a moving coordinate field. The coarser light falloff stays in scene coordinates. The other tools share a seeded displacement field, tapered lines and directional grain. Dark shadow and highlight colors come from each layer's palette. Leave palette cycling at zero for stable material colors. A restrained palette swap usually reads better than cycling the entire scene.

## Controls worth trying

All measurements are in the layer's local coordinates before the normal Gradient Forms transforms. The default canvas spans −1 to 1 vertically. The moon and lightning source use a fraction of the frame half-width for X. The other distances use the half-height so a round eye stays round in a wide frame.

| Layer | Structural controls | Motion and material |
| --- | --- | --- |
| **Tempest ground** | Light height −1 to 1, radius 0.1–2, swirl −3 to 3, moon radius 0–0.5, crescent phase | Wind changes the movement of the pigment. Paint ridges and canvas tooth separate streaks from surface grain. Use Lone crescent with a transparent background to move the moon independently. |
| **Thorn wings** | Reach 0.25–2.4, elbow height 0–1.4, trailing length 0.1–1.6, 2–11 fingers | Wing stroke 0–0.6, tip delay 0–3, asymmetry 0–0.5. The elbow is shared by the upper arm and fan. Turn membrane down for a skeletal outline. |
| **Bone oracle** | Horn length 0–1.2, sweep −0.36 to 0.6, jaw opening 0–0.35, 2–10 teeth per side | The horns follow the head while the mantle follows the chest. Mantle at zero gives a floating head. Horn length zero plus a large head scale gives a skull close-up. |
| **Watching briar** | 1–16 eyes, arc 0–1 turn, radius 0–1.6, stretch 0.2–2 | Each eye gets its own blink phase. Pupil width, gaze, blink depth and lateral branches have separate controls. Use one eye with radius and drift zero to pin it at the center. |
| **Fork fire** | Source, direction in radians, 1–9 main strokes, fork spread 0–0.8, reach 0.1–3 | Width 0.002–0.07 and wander 0–0.5 move from a hairline crack to a painted ribbon. Strike contrast zero keeps it visible between beats. Lower extra light for less contrast on hits. |

### Composing for a mix

The five starters use a 12-second cycle. At 160 BPM that is eight bars of 4/4. At 120 BPM set the loop to 16 seconds for the same eight bars. The general duration in seconds is 240 × bars / BPM. Live envelope reactions change the amplitude of gestures. They do not automatically align the loop to a downbeat.

**Choir of ashes** uses the first motion set on each layer. Bass lifts the wing root-to-elbow distance and widens the backlight. Mids work the jaw. Treble changes the pupil width. Onsets illuminate the eye sockets and forked strokes. These are frequency bands, so a dense guitar or synth can open the mouth just as a vocal can. Turn off the Voice motion set if that distracts. The head, sky, eyes and wing tips continue moving in silence.

For a quieter arrangement, begin with **Under a dead moon**. Set Fork fire opacity low and blink once per loop. Bring in the **Pitch familiar** silhouette for the first bass phrase. Cut to **The watchers** on the next phrase and let the eye ring spread sideways. Use **Ossuary** for a short close-up. The starters deliberately demonstrate different frame shapes. Choose a common output aspect and reframe them before making a single timeline.

### Paint workshop

**Brush & pigment** samples the composite directly below it. It places irregular dabs on a seeded grid, takes a local brightness gradient at each dab center and pulls the brush along the contour. Detail protection favors the source when a stroke would overwrite a strong color change. Dry edges separate bristles, bleed pulls adjacent color through the gaps and relief shades raised deposits. At small output sizes the fine bristles and woven texture fade to reduce aliasing.

| Preset | Best use | First adjustment |
| --- | --- | --- |
| Dragged oil | A general finish for figure and ground | Raise detail protection to keep small eyes recognizable |
| Ivory miniature | Fine type and intricate bone detail | Increase brush scale slightly for large exports |
| Palette knife | Broad planes, silhouettes and clouds | Lower paint mix if the subject loses definition |
| Scumbling | Broken edges and rough surfaces | Lower dry edges to fill the gaps |
| Wet gouache | Distant crowds and soft transitions | Reduce colour bleed around high contrast outlines |
| Crosswind | Sweeping, directional motion | Reduce brush swing for a calmer surface |

**Vesper host** demonstrates selective painting. The first layers supply the sky, distant figures, wings and shroud. Brush & pigment treats them as a single surface. A nearer row of candles and a forked stroke sit above the effect. Move the effect to the top, then toggle it to see why those placements differ. To use an original illustration, put Image cut-out between the wings and the effect, then hide Bone oracle.

**Vigil** places hooded figures or candles along a curve. Count is per depth plane. The middle opening excludes positions near the center, so set it to zero for a single central subject. Ground opacity adds a dark bank and reflected flame color. The wax, wick, light and flame share an anchor. Use **Beat light** for extra brightness on onsets. For a long procession, increase count before adding depth planes. Work at half resolution if the stack gets slow.

**Bone oracle** gains an adjustable shroud, pale cloth, wind, fold delay, face angle and horn imbalance. Try Vesper host with shroud coverage at zero, then bring it to one. Use eye fire to show or hide the gaze in the opening. The mantle follows the chest, with the hem moving later than the collar. The face angle shifts the sockets and muzzle in a frontal drawing. It does not provide a full side profile.

**Watching briar** gains Connect eyes. Use the full arc for a closed wreath or reduce it to leave an opening. Positive and negative curvature bend the links in opposite directions. The endpoints track the eyes even during independent drift. Barbs per span changes the silhouette without moving the eye centers.

For a restrained live set, keep eye fire and the number of strikes low. Let bass open the wings and onsets catch the candle flames. In a denser passage use Pressure on the paint layer to raise the ridges. These mappings use the existing Motion controls. Static pictures and silent exports retain the underlying periodic movement.

### Ritual armoury

**The iron oath** combines a left sword and a right open hand. Select each Relic bearer layer separately. The left arm uses the Strike motion set. Bass lifts the elbow and detected hits brighten the sword tip. The right arm has its own slower-looking sweep. Switch off Strike to see the underlying loop. For a restrained performance, reduce Gesture and Wrist swing before increasing the audio amount.

**Carrion moon** places a scythe over a raven head. **Censer rite** pairs a ram mask with two open hands. **The forked tide** uses separate axe and trident layers so their movements can diverge. **Astral key** demonstrates the staff as a standalone object surrounded by moving eyes.

#### Assemble a figure

1. Add Bone oracle and choose a head. Set Horn length to zero for an unobstructed crown, bill or ram coil. Set Shroud coverage to zero to expose the selected head. Use Crown, bill or coil to vary its proportions. The jaw control belongs to the original skull.
2. Add Relic bearer with a transparent background. Use the same loop duration, layer speed and time offset as the chest. Start with shoulder height about 0.30 below the head height at head scale 1. Match Breathing on both layers. Adjust Shoulder spacing to suit the silhouette.
3. Choose one side, or choose both for a mirrored pair. Control the timing difference with Second arm delay. For two different objects, duplicate the layer and change the side and grip on the copy.
4. Pose the shoulder and elbow before adjusting Grip angle. Arm lengths stay fixed through a gesture. The palm and weapon move in the same wrist coordinate frame. Gesture controls elbow travel while Wrist swing rotates the implement slightly later.
5. Use Spiked shoulder and Sleeve coverage to go from plate armour to exposed bone. Open fingers controls the open-hand pose. Weapon alone hides the arm for the eight held objects. An open hand remains visible with that switch on.
6. Place Brush & pigment above the figure, with detail protection around 0.8. Keep a separate front layer of candles or lightning if the smallest marks become too soft.

The geometry is drawn from procedural strokes in a frontal view. Moving a head layer independently does not move a separate arm layer. For whole-character moves, match the layer transforms. Check the outside of the swing after changing the aspect, especially with a long scythe. The presets use different amounts of headroom.

### Night altarpieces

Search the group name in Browse or the scene overview. Each composition changes the frame shape when loaded. Save a copy before experimenting with another starter.

| Scene | Frame | What to try |
| --- | --- | --- |
| Moth cathedral | 4∶5 | The two gold circles frame the face and the hands. The crown sits beneath the paint, while the pendant stays crisp above it. Set Hanging strands to zero on the top layer for a floating ring. Lower Tips or eyespots to pull the focus back to the eyes. |
| The drowned bell | 16∶9 | Two skylines surround a single candle. Widen Central opening on the nearer ruins before raising the far spires. Window glow responds to mids. Choose Rain to move the reflection with treble. |
| Snow carrion | Square | The scythe echoes the red wheel. Change Feather sweep to fan the tips out from under the blade. Raise Contour lines opacity to bring out the pale lines in the sky. |
| Pilgrims at dusk | 16∶9 | Distant figures sit beneath Mark field and the paint layer. The foreground walkers stay dark. Reverse Passes / loop to send the birds back through the sun or set Birds to zero to quiet the sky. |
| Reliquary of salt | Square | The outer arc of the horns almost meets the frame. Reduce the head size to show the full sun. Raise the Watch briar arc to wrap the eyes around the jaw. |

Choose X–Y in mouse mode with a layer selected. Hold Shift for smaller adjustments. The two axes change span and arch on Thorn wings, opening and height on Drowned keep, or radius and ray length on Sun reliquary. On Relic bearer they change grip angle and elbow position. These controls act on the selected layer only.

For a performance, start with Bass lift on Thorn wings. Add Radiance on the crown for bass-driven rays and a moving highlight on attacks. Use a slower Pendulum motion on the pendant to keep the two gold shapes moving independently. To make a transparent ornament, set Disc opacity to zero and choose a clear background. Adjust Visible arc and Start angle for a fragment of a crown.

### Charnel landscapes

Add **Charnel bank** above a skyline and below Brush & pigment. Choose **Basalt pass** for bare cliffs or **Ghost embers** for a skull pile with glowing sockets. Raising Parallax moves the front row farther than the back row. Set it to zero to lock the silhouette while light moves across the rock. Change Formation seed to rearrange the stones.

In **Mouth of the pit**, change Valley floor to reveal the chest. In **Basalt crossing**, use X–Y to widen the pass and raise the cliffs. In **The last ember**, choose Ignition and reduce Socket light to leave room for peaks on live hits. The candle and distant disc stay centered while the foreground moves.

### Further illustration work

- Connect shoulder and hand anchors across layers so a single transform can move the entire figure. Use those anchors to attach imported parts or a moving source for Fork fire.
- Check the heaviest stacks at projector resolution on target hardware before live use.

### Moving a figure

Open **The iron oath** and select **Bone oracle** in Layers. In Look, expand **Mouse over the image**, choose **Drag** and enable **Move whole figure**. Drag to reposition the character and scroll or pinch to scale around the body layer origin. Shift gives finer control. Alt temporarily plays X–Y on the selected part.

The selection includes one Bone oracle and all Relic bearer and Thorn wings layers, including hidden parts. Unlock them all before moving. Sky, lighting, crowns, effects and foregrounds stay in place. The toggle is temporary. The layer offsets and scales save with the project.

**Fit arms to shoulders** works on unlinked arms. It copies the body position, scale, zoom, timing and breathing to the arms and estimates shoulder placement from head height and size. Set the grip and elbow independently afterward. Fit again after changing body proportions. This is a one-time alignment.

### Living armoury

**Marrow herald** has an open rib cage, **Iron vesper** wears overlapping plates, and **Coil keeper** moves on a scaled tail. Select Bone oracle, then change Body independently of Head. Mantle controls body opacity across all four shapes. Shroud coverage applies to the original mantle.

In the whole figure controls, choose **Link arms to body** for a live connection. For one arm, select its Relic bearer layer and toggle **Follow Bone oracle shoulders**. Change Grip to swap weapons while keeping the attachment. Try changing Head scale and Head height while the scene plays. Shoulder spacing, elbow, wrist, weapon and gesture remain adjustable independently. Linked arms use the body’s position, scale, zoom, timing and breathing. Detaching restores their independent settings.

The link requires exactly one Bone oracle in the stack. With no body, multiple bodies or Weapon alone enabled the arm renders independently. Wings move with whole-figure dragging and scaling but do not follow changes to Head scale. Separate distortion effects on individual parts can still pull them out of alignment.

### Ritual gestures

Open **The chain warden** and select Relic bearer. **Action** changes how the shoulder, elbow and wrist move during each gesture. **Sway** keeps the original motion. **Strike** winds up, extends the elbow and snaps the wrist a little later. **Summon** lifts the forearm gradually. Set Arm to Both and Second arm delay to zero for a synchronized pose, or near 3.14 for alternating gestures. Use Gestures / loop to set the count. **Strike** in the Motion panel is a separate audio mapping for bass and onsets.

- **The chain warden** pairs a cyclops with two flails. Increase Wrist swing to widen the arc. The seven links follow a delayed wave and the spiked weight follows the last link. Check the outer swing after changing weapon length.
- **Keeper of embers** has separate arms for the spear and lantern. Change Grip on either one. Try Grip angle and Elbow out in X–Y mode, holding Shift to make small adjustments. Tip light controls the flare. The lantern flame flickers independently.
- **Moth invocation** pairs a moth mask with two open hands. Choose Summon and raise Tip light to reveal the floating lights. Set it to zero to keep just the gesture.

On Bone oracle, use Crown, bill or coil to extend the cyclops horns, grow the stag antlers or lengthen the moth antennae. Eye fire changes their illumination. The original Horn length is independent and starts at zero in these scenes.

### Spectral realms

Open **Cinder lake** and select **Underworld**. Switch Setting from Caldera to Bone cathedral to replace the landscape while keeping the sky, procession and embers. The first preset has a solid background for standalone use. The other five presets are transparent. In X–Y mouse mode move horizontally to change Central opening and vertically to change Peak or vault height. In the caldera this spreads the peaks. In the cathedral it widens the aisle. Reduce Camera sway to zero for a fixed view.

In **The hollow nave** the fog is between the pillars and the stag. Move **Phantom air** above the stag to obscure the lower body. Choose Ghost fog for mist alone, Ash fall for drifting sparks or Witch ring for just the energy field. To reverse the sparks change the sign of Passes per loop. At zero the sparks still flicker. Wind affects both fog and sparks.

**Violet conduit** uses two copies of Phantom air. Select the lower one and use X–Y to adjust Ring radius and Ring height. The upper one adds fireflies and haze in front of the tail. Reduce Ember density to zero to isolate the haze.

For audio, try Kindle on the landscape for bass-driven light, Smoke on the fog for bass-driven opacity or Flare on the embers for treble-driven size. Orbit pulse expands the ring on bass. Conjure increases Energy on onsets, so set Energy below one to leave room for peaks. Use a transparent layer with only the desired element enabled when stacking multiple copies.

### Character builder

1. Load **Violet conduit** and open **Layers → Character builder**. To start from scenery instead, open **Cinder lake** and choose **Add character**.
2. Choose **Head**, **Body** and **Wings**. Try a raven head, plate body and feather wings. The detailed sliders for each part remain available in Look. If a shroud hides the head, reduce Shroud coverage on Bone oracle.
3. Choose **Split pair**. Give the right hand a lantern and the left a spear. Set the left action to Strike. Each arm can be linked, detached or hidden separately. A standalone weapon stays outside the character.
4. Try **Randomise character**. Lock any parts you want to keep in the layer list. Undo restores the previous combination. **Pose with mouse** selects the body and opens Drag mode for the whole figure. Unlock all parts before posing.
5. Choose **Caldera** or **Cathedral** to change the terrain. **No terrain** hides the Underworld layer. Other scenery stays in place. When a scene has multiple Underworld layers, change their settings individually.
6. Name the character and press **Save**. Switch to another scene, choose the name under Saved, then press **Load character** or **Replace character**. The saved figure includes Bone oracle, Thorn wings and the arm layers, with their palettes, gestures and layer transforms. The destination keeps its own frame shape. Check the outer edges when moving from a wide to a narrow frame.

The builder works with one Bone oracle per scene. It treats all wings and non-standalone arms as parts of that figure. A replacement groups those parts at the body’s position in the layer stack. Check any effects that originally sat between them.

Saved names are local to this browser and page origin. Opening a different standalone file can give you a different list. Use **Save project** to take an entire scene with you.

### Night court and portable characters

Choose a figure from **Night court** to try it in the current scene. Use Undo to return to your previous figure. These six built-in choices are always available, including in a fresh browser.

| Figure | Parts |
| --- | --- |
| Glass cantor | Crowned helm, feather wings, staff and lantern |
| Ash collector | Raven mask, bat wings, scythe and open hand |
| Orchid oracle | Moth mask, serpent body and two summoning hands |
| Salt knight | Ram horns, plate armour, axe and spear |
| Gilded witness | Cyclops, moth wings, flail and staff |
| Polar huntsman | Stag antlers, feather wings, trident and sword |

**Export figure** downloads the character currently on the canvas. Enter a name first or the file will use Character. **Export saved** downloads all named characters stored in this browser. Save any unsaved edits before exporting the collection.

In the destination build, open **Layers → Character builder → Import figures** and select a .characters.json file. The builder checks the full file before adding anything. Duplicate names get a number. Your canvas remains unchanged until you choose a name under Saved and click **Load character** or **Replace character**. The destination supplies the sky, terrain, effects, frame shape and project timeline.

### Hooded coven

Browse **Hooded coven** for complete scenes. To leave the setting intact, open **Layers → Character builder** and pick a villain in the **Hooded coven** menu. New figures replace the current character. Undo restores it.

| Character | Try this |
| --- | --- |
| The unspoken | Keep the face empty for a silhouette. Press Over the top for six eyes, chains and a crown. |
| Red confessor | Change the mitre to a crooked hood and choose horns. Use Grip angle to lower the staff. |
| Wormwood | Reduce Eye fire and watch the six eyes recede into the opening. |
| The hollow sun | Try an eclipse headdress with the single eye. Choose Summon on both hands. |
| Winter heretic | Switch feather wings to bat wings or turn them off to see the torn cloak. |
| Mother of teeth | Switch between the moth wings and the bare silhouette against the spiked halo. |

**Hood** hides the previous head. Choose Off to reveal it. The crooked hood bends with the wind, the round hood has a broad mantle and the mitre has raised shoulders. **Gaze** and **Headdress** can be mixed independently. **Over the top** on the slider changes the proportions and ornament size continuously. The three buttons also change cloth sweep, tatters, jewels, levitation, eye light and audio response. The strongest button adds six eyes or a crown when either is missing. Undo takes you back to the previous design.

Select Bone oracle in Layers, then open Look for Hood height, Eye fire, Pale cloth, Tattered hem and Chains and gem. Levitation moves the body, linked arms and wings together. Onset reaction catches detected attacks in music, brightening the gaze and lifting linked arms. The silent loop still moves without audio. On narrow frames check horn and wing tips after resizing.

### Dark revelations

Search **Dark revelations** in Browse. In **The last confession**, a skull emerges from a crowned hood. **Green hunger** grows horns while keeping the face hidden. **Eclipse of the seer** opens a single eye beneath a radiant halo.

With a hood selected in **Layers → Character builder**, use **Transform** to set the timing.

- **Off** keeps the original look and its idle movement.
- **Awaken** opens the eyes and grows the chosen headdress. Set **Transformations / loop** from 1 to 8.
- **Unmask** also splits the shadow at the peak of each cycle. Choose a head in **Behind hood**.
- **Manual** lets you drag **Manual reveal** from an empty hood to an exposed face. Save the character to keep that moment while the cloth and figure continue moving.

For a dramatic entrance, choose **Over the top** and **Unmask** together. To keep the figure mysterious, switch to **Awaken** and leave the face concealed.

### Summoning circles and live reveals

In **Layers → Character builder**, choose **Randomise extreme villain** to replace the figure while keeping the setting. Each roll changes the circle and combines a fitted pose and palette with a random hood, headdress, hidden face and body. Some poses include wings or a weapon. Locking a character layer disables replacement. Undo restores the previous figure.

For a hooded figure, **Summoning circle** offers rotating runes, watching eyes and crescent moons. The circle follows the torso and travels with the character when saved. Select **Off** to remove it.

Set **Transform → Audio** and play a track with a strong bass attack. A hit reveals the face, then the hood closes as the pulse fades. Silence leaves the face hidden. For a self-contained loop without audio, use **Unmask** instead.

### Conjurations

Search **Conjurations** in Browse to try three animated companions.

- **The bone flock** sends two winged skulls bobbing beside the hood. Their jaws open as sparks drop toward the water.
- **The drowned grimoire** floats an open book in front of the caster. A leaf turns across the spine as light rises from the binding.
- **Hands of the hollow** raises two spectral hands. Their fingers spread beneath pulsing rings.

Choose a hood in **Layers → Character builder**, then change **Companion** to swap the animation. Set **Spell light** to zero to keep the companion moving without sparks. **Off** removes the companion. The choice and light level travel with the saved character. The companion shares the torso layer, so moving the caster also moves its spell. Weapons on foreground layers can overlap it.

### Casting spells

In **Layers → Character builder**, choose a hood and companion. **Spell** lets any companion cast sparks, forked lightning, a crystal fan or ghost fire. Try lightning from the book or crystals above the spectral hands. **Spell light** controls brightness independently of the companion.

- **Continuous** keeps the effect active throughout the animation.
- **Loop** pulses the spell from one to eight times per loop. A cast peaks halfway through each interval.
- **Audio** casts on detected bass hits. The companion stays visible in silence. Use **Loop** for a silent video with visible spells.

The hood's **Transform** setting is independent. Set it to **Unmask** with one transformation and choose three casts per loop to line up the second spell with the reveal.

### Dark vestments

Search **Dark vestments** in Browse. **The ivory scourge** swings a flail between split banners, **The sunken emperor** wears engraved sun plate and a scalloped cape, and **The ash herald** carries a spear above a burning hem.

In **Layers → Character builder**, pick a hood, then choose **Armour** and **Cape** independently. Increase **Cape billow** for wider sweeps. Try bone cage with cinder veil, or keep the sun plate and switch the cape off to show the wings behind it.

Both pieces belong to the torso. They follow mouse poses and travel with saved characters. Removing the hood hides both pieces and keeps your selections for the next time you enable it.

### Metamorphoses

Search **Metamorphoses** in Browse. **The silk butcher** unfolds six hooked limbs, **Saint of the last flight** raises skeletal wings, and **The winter hart** grows a branching rack of antlers.

Choose a hood in **Layers → Character builder** and set **Mutation**. Adjust **Jaw extension** independently to add a fanged mouth to any hood. Zero keeps the original mouth. The extreme villain randomizer includes these options.

**Transform** controls when the mutation appears. **Off** holds the fully grown shape. **Awaken** grows and retracts it on a loop. **Unmask** also reveals the face. Use **Manual** to scrub through growth, or **Audio** to trigger it with bass hits. A jaw or mutation can cover other details. Try switching the headdress or the separate wings layer off to give the new silhouette room.

### Transformation pad

Choose a hooded figure and click **Open transformation pad** in **Layers → Character builder**. This switches **Transform** to **Manual**. Drag right to grow the mutation and up to extend the jaw. For the clearest change, start with **The silk butcher** and drag across the top edge. The jaw appears in the second half of the reveal.

The pad also accepts touch or arrow keys. Hold Shift with an arrow key for one-percent adjustments. Undo reverses a drag in one step. Save the character to keep both values. Select **Awaken** or **Unmask** to resume looping.

The pad works independently of canvas input. **Set canvas X–Y to reveal + jaw** selects the body layer, switches mouse mode to X–Y and saves these two axes as the Bone oracle mapping. The wheel setting stays the same. Change or reset the mapping under **Look → Mouse over the image**.

### Record a transformation

In Manual mode, click **Record drag**, then press and drag across the transformation pad. Release to start looping the gesture. The recorded stroke replaces the previous path. Undo restores it. Recording captures the pad only.

On a phone, turn to landscape to keep the preview beside the controls. The first finger to touch the pad controls the gesture. An interrupted drag or a single tap while recording restores the previous pose and playback state without adding an undo step.

In **Motion**, **Stop** also cancels a pending audio start. If a microphone permission prompt stays open, granting access afterward releases the stream immediately. Start the microphone again to use it.

The first seven eighths of each layer cycle follow the gesture, including pauses. The final eighth eases back to the start. Layer timing controls playback in previews and exports. **Stop loop** returns to the manual sliders and **Play loop** resumes the path. A new manual pad drag stops playback but keeps the recording. **Clear path** removes it.

Save the character or copy a look link to keep the path. Switching Transform away from Manual suspends playback.

### Framing a character

Choose **Layers → Character builder → Fit to frame** after changing the aspect ratio or bringing in a character from another scene. It centres the figure and resets character layer positions, scales and zoom. The scene stays in place. Undo restores the previous composition. Unlock all character parts before fitting.

**Randomise extreme villain** now fits the new figure to the current aspect ratio. The generator pairs antlers with the eclipse headdress, skips a second wing layer when skeletal wings emerge, and gives weapon bearers a central spellbook to leave space beside the hands. You can still combine these parts manually.

The fit leaves space for a typical extreme pose. Long weapons, unusually large custom parts and movement at the edges may still need adjustment. Check the whole loop before export.

### Character gallery and shortcuts

Open **Layers → Character builder → Choose a character**. Switch between **Hooded coven** and **Night court**, then select a portrait to replace the figure. The scenery stays in place. **Choose by name** provides the same twelve figures in keyboard-friendly lists. Portraits show the default figures on a neutral background. The live canvas uses the current scene.

Use **Jump to…** to open a group and move straight to it, or **Collapse all** to close the builder groups. The browser remembers open groups and the last collection. Hooded figures have additional **Transformation** and **Companions & spells** groups. Choose a hood under **Body & clothing** to reveal them. Use **Save & import** for your own characters.

### Preview a beat without sound

Open **Character builder → Transformation** on a hooded figure. Choose **Reveal on beat** or, with a companion, **Reveal and cast on beat**. This sets the transformation and any companion casting to Audio in one undoable change. It keeps your recorded path available in Manual mode.

Tap **Test beat** to preview one bass hit, even while paused. Linked arms follow the same pulse as the body. The button under **Companions & spells** triggers the same preview when casting is set to Audio. The test does not open the microphone, drive other layers’ audio inputs, change undo history or appear in exports. To use real audio, start a microphone or file under **Motion**.
