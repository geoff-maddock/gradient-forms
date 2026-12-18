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
5. Use Spiked shoulder and Sleeve coverage to go from plate armour to exposed bone. Open fingers controls the open-hand pose. Weapon alone hides the arm for the five held objects. An open hand remains visible with that switch on.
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
