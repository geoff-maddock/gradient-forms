# The timeline

The timeline lays looks out in four lanes, like a video editor, so you can build a set that changes over time and export it as a video. Open it with the **Timeline** button at the top. The **?** button in the timeline's header shows this same guide inside the app.

## Lanes stack like layers

The timeline has four lanes, V1 at the bottom to V4 at the top. At any moment, every lane with a clip under the playhead is part of the picture, stacked like layers.

- The lowest lane playing is the base. It draws as itself.
- Every lane above it is laid over the picture below with that lane's blend mode, chosen from the menu beside the lane's name. Upper lanes start on **Screen**, the same as Add a layer.
- **Normal** covers whatever is below. Screen, Add, Lighten and the others mix with it. An effect clip changes the lanes under it.
- Each clip is a whole look, so a clip with its own layers keeps its own blends inside it.
- Where nothing plays, the picture is black.

## Working in a lane

Click a lane's name (**V1**…**V4**) to work in that lane. Its row lights up and the header says **Working in V3**. **+ Add current look** then puts clips in that lane, at the playhead.

Click the lane's name again, click ✕ in the header, or press `Esc` to go back to the whole timeline. Add then uses the lowest lane with room again.

## Adding clips

- **+ Add current look** adds the look on screen at the playhead, two of its loops long. It goes in the lane you're working in, or else the lowest lane with room.
- Each lane's **+** button opens a picker for that lane. Choose **Current look**, or search for any visualizer or preset and pick it.
- Drag a visualizer or a favourite from the list on the left onto a lane. It lands where you drop it, snapped to nearby edges and the playhead (hold `Alt` to place it freely).
- A clip added over another one in the same lane transitions from it. One added in a different lane stacks on it.

## Arranging clips

- Drag a clip to move it, and drag it up or down to change its lane.
- Drag either end of a clip to trim it. Trimming the start keeps the picture where it was.
- **Split** cuts the selected clip at the playhead. **Duplicate** copies it after itself. **Delete** (or `Delete`) removes it.
- **Snap** pulls clips to other clips' edges, the playhead and loop ends. Hold `Alt` while dragging to turn it off for that drag.
- Zoom with **−** and **+**, or `Ctrl/⌘` and the mouse wheel over the lanes. The timeline holds up to 60 clips and an hour.

## Transitions

Two clips in the same lane hand over where they overlap. The one that starts later comes in using its transition: Crossfade, Wipe, Luma fade, Iris, Dip to black, or Cut.

- The overlap shows as a diagonal ramp with the transition's name on it. Click the name to change the transition.
- Or select the incoming clip and use **Comes in with** in the header. That menu is greyed out when the clip doesn't overlap anything in its lane.
- The transition lasts as long as the overlap. Drag either clip's edge to make it longer or shorter.
- Clips in different lanes never transition: they stack (see the first section).
- Every kind works on every lane. On a lane above the lowest one playing, **Dip to black** dips to the lanes below instead, so they keep playing.

A clip can also fade in and out by itself, where it doesn't overlap another clip in its lane. Point at the clip and drag the round handle at its top left or top right corner, or type the seconds in **Edit timing & keys…**. The lowest lane playing fades from and to black; a lane above it fades from and to the lanes below. **Split** leaves the fades on the outer ends.

## Music and beats

Press **♪ Add music…** in the header, or drop an audio file on the page while the timeline is open. A file already loaded in Motion shows up by itself.

- The waveform runs under the ruler, and the track plays along with the timeline. Moving the playhead moves the track. ■ gives the track back to Motion.
- The tempo and the first beat are found for you when the track has a steady beat. Faint lines through the lanes mark the beats, and brighter ones the bars. Zoomed out, only bars show.
- While **Snap** is on, clips, their ends and the playhead snap to beats. Hold `Alt` to place them freely.
- Click **♪** at the left of the waveform to type the tempo, halve or double it, or choose **Beat one at playhead** if the bars start in the wrong place. **Track starts at** begins the timeline partway into the track.
- The beats expect one steady tempo. For a track that speeds up or slows down, turn **Snap** off or clear the tempo.
- To hear the track in an MP4 or WebM, tick **Include sound** in the Export dialog. It starts at the same place. At a playback speed other than 1× the sound keeps its own speed, so the beats no longer match.
- The track itself isn't saved in the browser, in saved timelines or in project files, only its name and beat settings. Load the file again after opening one. Opening a timeline made for a different track lets go of the one that is loaded.

## Loop lines

The thin dashed lines inside a clip mark where its look loops round, once per Loop length. They are only a guide and can't be edited. Trimming a clip's end snaps to them, so you can end a clip on a whole loop.

## Keyframes

A clip can change almost any slider over time, on any of its layers.

- Click the clip to put it on screen, move the playhead, then right-click a slider and choose **Add keyframe** (long-press it on a touch screen). A yellow diamond marks each slider that has keys.
- Move the playhead and drag the slider again: that adds a key there, or changes the one already there. Playback pauses while you do it. Undo takes back one drag at a time.
- Right-click it again to remove the key at the playhead, or all of its keys.
- Whole-number, choice and on/off settings jump from one key to the next. Loop length, cycles per loop, text and picture settings, and the settings that restart a simulation can't be keyed.
- Keys take the place of the slider's own value. Motion and modulation still move it from there. While a slider has keys, a preset or a MIDI knob only changes the value underneath.
- Keys stay with their layer when you reorder layers, and go when you delete it.

- Select the clip and press **Edit timing & keys…** to set its start, length, offset and fades, and to edit keys, grouped by the slider they move. You can also add keys for the active layer's opacity, scale and palette phase there. Each key has a time from the clip's start, a value and a curve (Linear, Smooth or Hold) that leads to the next key.
- Keys show as small diamonds along the bottom of the clip. Click a diamond (or `Tab` to it and press `Enter`) to open the editor on that key.

## Playing and editing

- Press ▶ to play from the playhead, or click the ruler or an empty part of a lane to move the playhead. The timeline goes on screen and loops at its end.
- ■ stops the timeline and puts back the look you had before.
- While the timeline is on screen, changes you make to the look go into the base clip on screen.
- Click a clip to show it on its own, paused, and open the Look tab to tweak it. Playing or moving the playhead shows the whole stack again.

## Saved timelines

**Saved…** in the header keeps the whole timeline under a name in this browser. Open a saved one to put it in place of the current one, or start a new empty timeline there. **File → Save my library** takes them all to another browser.

Sequences made before the timeline took them over are here too. Each step became a clip as long as its loops, and a step that morphed in now crossfades.

## Exporting

Play the timeline or move its playhead, then press Export: the timeline is selected for you. You can also choose **Timeline** in the Export dialog yourself. The export covers the whole timeline, black gaps included, with the same stacking, blends, transitions and fades you see when it plays. Loop repeats don't apply to a timeline export.

To export only part of it, move the playhead and press **In** and **Out** in the header. The marked stretch is shaded on the ruler, and Export then offers **In to out** first. **Selected clip** covers the time that clip plays, with everything on the other lanes. Each frame is the same as in a full export, transitions and keyframes included. Trails get up to six seconds of the picture before the start, so a longer trail can differ slightly. The markers are saved with the timeline and in project files.

## Keyboard

- `Esc`: leave the lane you're working in, then deselect the clip.
- `Delete` or `Backspace`: remove the selected clip.
- `I` and `O`: mark In and Out at the playhead. `X`: clear them.
- `Alt` while dragging a clip or a visualizer: place it without snapping.
- `Ctrl/⌘` + mouse wheel over the lanes: zoom.
- `?` (outside the timeline): every other keyboard shortcut.
