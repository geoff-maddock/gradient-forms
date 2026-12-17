# Timeline: stacked lanes, lane focus, adding forms, clearer clip marks — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The timeline plays as a layer stack (every lane with a clip at the playhead is composited bottom to top with its lane's blend). You can focus one lane and add a visualizer to it with a button or by dragging. Transition and loop marks on clips explain themselves and open their editors. A help page documents all of it.

**Architecture:** All timeline logic stays in `src/js/14d-timeline.js`. The resolver changes: each lane resolves on its own, and the lowest lane playing is the base. Every lane above it goes into `TL_OVER`, which `drawTlOver` in `09-layers.js` already composites with a blend and an opacity. The renderer needs no change. UI work stays in `tlRender`/`tlPointerDown`. The help text lives in a new `src/js/14e-timeline-help.js` and is mirrored in `docs/timeline.md`.

**Tech Stack:** Vanilla JS split into `src/js/NN-*.js`, concatenated by `node build.js` into `dist/index.html`. WebGL2. Tests are `tests/run.js` (Node `vm`, no dependencies), run with `npm test`.

**Spec:** The user's requests of 2026-12-17, restated below.

## Requirements (from the user)

1. **R1 Stack blending.** When the timeline plays, the picture at the playhead is the stack of every clip under the playhead, bottom lane to top, each laid over the ones below with its lane's blend.
2. **R2 Lane focus.** You can select one lane (row) to work in. The UI shows clearly which lane is selected. You can deselect, which puts the controls back to acting on the timeline in general.
3. **R3 Adding to a lane.** There is a clear way to add a visualizer to a lane: a button where you pick the lane, or drag and drop.
4. **R4 Clip marks.** The marks drawn across clips are self-explanatory and lead to their editors. There are two: the diagonal transition ramp where clips overlap, and the thin vertical loop lines.
5. **R5 Help.** A help file describes how the timeline works. It can be opened in the app and read in the repo.

**Diagnosis behind R1.** The user's saved timeline was read-only checked on 2026-12-17:
- All four lanes are set to Normal (`lanes: [0,0,0,0]`).
- On Normal lanes, the current resolver (`tlAt` → `tlResolve` over every Normal-lane clip) shows only the top clip. It cross-fades between lanes across the whole overlap.
- So "Flower · Thorns" (V2, 4.83–60.83 s) slowly crossfades over "Petal vortex" (V1, 0–32 s) for 27 s and then hides it.
- The dock's own hint makes it worse. It says "where clips overlap they blend", but "blend" there means a transition.

## Global Constraints

- **Blend modes:** `BLENDS` in `09-layers.js` (index 0 = Normal, 2 = Screen). The new default lane blend for V2–V4 is **Screen (2)**, the same default Add a layer gives (`newLayer` blend 2). V1 has no blend of its own.
- **Lane limits:** `TL_TRACKS` stays 4, `TL_MAX` stays 60, and `TL_KEY` stays `'gradientForms.timeline.v1'`. Versioning goes inside the stored object (`v: 2`), so old browsers' data still loads.
- **No new dependencies** and no build changes: the new `src/js/14e-timeline-help.js` part is picked up by name order.
- **UI copy:** British spellings as in the rest of the app (colour, favourite). Write "visualizer" (the app's spelling). Don't use "blend" for transitions: transitions are "transitions"; blends are lane and layer blend modes.
- **Accessibility:** every new control is a real `<button>`/`<select>` with an `aria-label`. Lane selection uses `aria-pressed`. Keyboard: Esc in the dock clears the lane focus first, then the clip selection.
- **Commits:** end messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Work on branch `timeline-stack`, and update it by rebasing on `origin/main`.

## Review Focus

1. **Gaps under upper lanes.** At a time when V1 is empty but V3 has a clip, V3 becomes the base and draws as itself, not blended over black. Expect it to look like the clip, not a darkened one. Test in Task 1.
2. **Old saved timelines and projects.** A v1 store or a project file whose `timeline` has no `v` migrates Normal upper lanes to Screen once, and keeps any non-Normal blend. A v2 store keeps a deliberate Normal. Test in Task 1.
3. **Export matches playback.** `timelinePlan` and `sampleAt` must give the same stack as live playback. The shutter cut rule compares base clips, so a clip starting on an upper lane must not smear. Test in Task 1.
4. **Lane focus vs. clip selection vs. global keys.** Delete/Backspace still deletes the selected clip. Esc clears lane focus before the clip selection, and neither steals Esc from open dialogs. Keys typed in the picker search never reach `17-keys.js`. Test in Task 2.
5. **Dropping where it can't go.** A drop past the hour, at `TL_MAX` clips, or of something that isn't a visualizer does nothing, and nothing else is changed. Test in Task 3.

---

### Task 1: Stack model — every lane at the playhead composites with its blend (R1)

**Files:**
- Modify: `src/js/14d-timeline.js:1-19` (header comment), `:20-22` (`TL`), `:74` (`sanitizeLanes`), `:76-77` (load/save), `:155-201` (`tlMeet`/`tlResolve`/`tlAt`/`tlOver`/`tlZones`), `:226-247` (`tlShow`), `:262` (`sampleAt`), `:326-330` (`tlStatus`)
- Modify: `src/js/18d-studio.js` `parseProject` (pass the timeline's `v` into `sanitizeLanes`), `openProject` (`TL = {v: 2, …}`)
- Test: `tests/run.js` section `timeline` (≈ lines 5953–6215). Rewrite the cross-lane hand-over asserts at ≈ 6105–6126 and 6187–6202, and add the new ones below.

**Interfaces:**
- Produces:
  - `TL_LANE_DEFAULT = 2`
  - `sanitizeLanes(a, v)` → `number[4]`. `v !== 2` migrates upper lanes that are 0 to `TL_LANE_DEFAULT`. A missing or short array gives `[0, 2, 2, 2]`.
  - `tlLaneAt(track, t)` → the `tlResolve` result for that lane's clips only.
  - `tlAt(t)` → `{inc, out, k, ph, phOut, track}` for the **lowest lane with a clip at t** (`track: -1` and `inc: null` in a full gap).
  - `tlOver(t, under)` → `[{clip, ph, op}]` for every lane above `under` with a clip at t, bottom to top. It never skips a lane for being Normal.
  - `tlZones()` → same-lane overlaps only.
  - The stored shape is `{v: 2, clips, lanes}`.
- Consumes: `drawTlOver` / `TL_OVER` entries `{look, ph, blend, op}` (unchanged), and `BLENDS`.

- [ ] **Step 1: Write the failing tests** in the `timeline` section (export `tlLaneAt`, `TL_LANE_DEFAULT` on `G` too):
  - `ok(G.sanitizeLanes(undefined).join() === '0,2,2,2', 'new timelines stack upper lanes with Screen')`
  - `ok(G.sanitizeLanes([0,0,6,0]).join() === '0,2,6,2', 'an old timeline\'s Normal upper lanes become Screen; chosen blends stay')`
  - `ok(G.sanitizeLanes([0,0,6,0], 2).join() === '0,0,6,0', 'a v2 timeline keeps a deliberate Normal')`
  - The user's case:
    - Set up V1 0–32 and V2 4.83–60.83, lanes `[0,2,2,2]`, both `trans: 'fade'`.
    - `a = G.tlAt(10)` → `a.inc` is the V1 clip, `!a.out`, `a.track === 0`.
    - `G.tlOver(10, 0)` → one entry, the V2 clip, `op === 1`.
    - Message: `'overlapping lanes stack: V1 is the base, V2 is laid over it'`.
  - `ok(G.tlAt(40).inc === v2clip && G.tlAt(40).track === 1 && G.tlOver(40, 1).length === 0, 'where only V2 plays it is the base and draws as itself')`
  - `ok(G.tlZones().length === 0, 'clips on different lanes make no transition')`
  - On one lane, two overlapping clips still transition: keep the existing asserts at ≈ 6095–6104 unchanged.
  - Lane set to Normal (`tlSetLane(1, 0)`): `tlOver(10, 0)[0]` still exists. `drawTlOver` then draws it with blend 0, which covers. Message: `'a Normal upper lane covers the ones below, without a hand-over'`.
  - Persistence:
    - `JSON.parse(mem['gradientForms.timeline.v1']).v === 2`.
    - A store `{clips: [...], lanes: [0,0,0,0]}` (no `v`) loads as `[0,2,2,2]`.
  - Export:
    - With the fixture at ≈ 5978 updated to the new model, `t.over.length` counts every upper lane playing.
    - For the hard-cut shutter assert, `sampleAt` compares `tlAt(...).inc` of the **base** lane.
- [ ] **Step 2: Run the tests to check they fail.** Run `npm test 2>&1 | grep -E "FAIL|not ok" | head`. Expected: the new asserts fail. Existing cross-lane asserts still pass, because they aren't rewritten yet.
- [ ] **Step 3: Implement.**
  - `tlLaneAt(track, t) = tlResolve(TL.clips.filter(c => c.track === track), t)`.
  - `tlAt(t)` loops `track` from 0 up and returns the first lane whose result has `inc`, with `track` added.
  - `tlOver(t, under)` loops `k` from `under + 1` to `TL_TRACKS - 1` and pushes `out`/`inc` entries exactly as today, but without the `if(!TL.lanes[k]) continue`.
  - Delete `tlBlended`.
  - In `tlZones`, keep only `A.track === B.track` pairs.
  - In `tlShow`, `tlOver(t, a.track)`; the blend is still `TL.lanes[o.clip.track]`.
  - `tlStatus` → ``Timeline 12.0 / 60.8s · V1 Petal vortex + V2 Flower · Thorns (Screen)``: base name, then each over entry's lane, name and blend.
  - Rewrite the header comment to describe the stack.
  - Change the copy in `tlRender`'s empty-state `info` string to: "Set up a look and press **+ Add current look**, or pick a lane and add a visualizer to it. Lanes stack like layers: each lane is laid over the ones below with its blend (left). Clips on the same lane transition where they overlap."
- [ ] **Step 4: Rewrite the old cross-lane asserts** (≈ 6105–6126, 6168, 6187–6202) so they state the stack behaviour. Each lane plays its own clip; the higher one is in `tlOver`, not `tlAt`. Keep every within-lane assert.
- [ ] **Step 5: Run the tests to check they pass.** Run `npm test`. Expected: the last line reports 0 failures.
- [ ] **Step 6: Commit.** `git add src/js/14d-timeline.js src/js/18d-studio.js tests/run.js && git commit -m "Timeline: lanes stack like layers, each laid over the ones below with its blend"`

### Task 2: Lane focus — select a row, see it, deselect (R2)

**Files:**
- Modify: `src/js/14d-timeline.js`:
  - state: add `let tlLane = null;` next to `tlSel`
  - `tlRender` gutter at `:366` and lanes at `:376-387`
  - header at `:352-364`
  - `tlAdd` at `:92-100`
  - `tlDock.onkeydown` at `:461-463`
- Modify: `src/styles.css` near `:253-265` (new `.tlGut .cur`, `.tlLane.cur`, `.tlCtx`)
- Test: `tests/run.js` `timeline` section

**Interfaces:**
- Produces:
  - `tlFocusLane(track | null)` → boolean. It sets `tlLane` (toggles off when it's already that lane) and re-renders.
  - `tlAdd(track?)`: when `track` is a lane index, the clip goes **in that lane at the playhead**, even if it overlaps a clip there (that overlap becomes a same-lane transition). Without it, it goes in the lowest free lane, as today.
  - The **+ Add current look** button calls `tlAdd(tlLane ?? undefined)`.
- Consumes: `tlSetLane`, `BLENDS`.

- [ ] **Step 1: Write the failing tests.**
  - `G.head = 3; const f = G.tlAdd(2); ok(f.track === 2 && f.start === 3, 'Add with a lane picked goes in that lane at the playhead')`
  - `ok(G.tlFocusLane(1) && G.lane === 1 && G.tlFocusLane(1) && G.lane === null, 'clicking the picked lane again clears it')`
  - Source-regex checks (the file's existing `fnSource` pattern) for:
    - the gutter lane label rendered as `<button class="tlLaneB…" aria-pressed=…>V${tr + 1}</button>`
    - `.tlLane.cur` on the focused row
    - Esc in `tlDock.onkeydown` clearing `tlLane` before `tlSel`, and `stopPropagation()` so `17-keys.js` doesn't also act
- [ ] **Step 2: Run the tests to check they fail.** Run `npm test`. Expected: those asserts fail.
- [ ] **Step 3: Implement.**
  - **Gutter row:**
    - The `V1`…`V4` label becomes a toggle button.
    - Next to it, a small **+** button ("Add a visualizer to V3"), wired in Task 3.
    - For V2–V4, keep the blend select.
  - **Focused row:**
    - Gets `.cur` in both the gutter and the lane.
    - Accent: a left border in `#d4dcff` and a lane background of `rgba(212,220,255,.07)`.
  - **Header context bar, while a lane is focused:** a `<span class="tlCtx">` before the info text, reading `Working in V3 · Screen ▾ · ✕`.
    - The ✕ is a `button#tlLaneClear` labelled "Stop working in V3 (Esc)".
    - The **+ Add current look** label becomes **+ Add current look to V3**.
  - **Unfocused:** the header is exactly as today.
  - `tlLane` is not saved, and resets to `null` in `tlOpen(false)` and `openProject`.
- [ ] **Step 4: Run the tests to check they pass.** Run `npm test`. Expected: 0 failures.
- [ ] **Step 5: Commit.** `git commit -am "Timeline: pick a lane to work in, shown in the gutter, row and header; Esc or ✕ to leave it"`

### Task 3: Add a visualizer to a lane — picker button and drag and drop (R3)

**Files:**
- Modify: `src/js/14d-timeline.js` (new `tlAddVis`, the picker, drop handling in `tlRender`)
- Modify: `src/js/13-ui.js:708-716`: sidebar `li` gets `draggable = true` and an `ondragstart` that sets `'text/x-gf-vis'` to `sc + ':' + pi`
- Modify: `src/js/09-layers.js:801-811`: reuse `layerAddMatches(q)` and the `layerAddSearch(box, ul)` pattern. Generalise `layerAddSearch(box, ul, onPick = (vis, preset) => addLayer(vis, preset))` so the timeline can pass its own `onPick`.
- Modify: `src/styles.css` (`.tlPick` popover, `.tlLane.drop` highlight)
- Test: `tests/run.js` `timeline` section

**Interfaces:**
- Produces: `tlAddVis(vis, preset, track, t)` → clip | null.
  - The look is `{active: 0, layers: [{...layerProps(newLayer(st, BOTTOM)), st}]}`, where `st = stateFromEntry(bankList(vis)[p], p)` and `st.mo = motionFromSet(vis, 0, false)` (as `addLayer` does).
  - The clip is two of its loops long at `tlClamp(t, 0, TL_LONGEST - len)`, in lane `track`.
  - Its still is `THUMBS[vis] || ''`, and its name is `describeLook(look)`.
  - It's selected, and the playhead moves to its end. It returns null at `TL_MAX`, for an unknown `vis`, or for a lane outside 0–3.
- Consumes: `tlFocusLane`, `layerAddMatches`, `layerAddSearch`.

- [ ] **Step 1: Write the failing tests.**
  - `const v = G.tlAddVis('molten', 1, 2, 5); ok(v.track === 2 && v.start === 5 && v.look.layers.length === 1 && v.look.layers[0].st.scene === 'molten' && v.look.layers[0].st.bank === 1, 'a visualizer goes into the lane picked, at the time given, on its preset')`
  - `ok(G.tlAddVis('nope', 0, 0, 0) === null && G.tlAddVis('molten', 0, 7, 0) === null, 'unknown visualizers and lanes are refused')`
  - At `TL_MAX`: `G.tlAddVis(...) === null`, and the clip count is unchanged.
  - Source checks:
    - `ondrop` on `.tlLane` reads `'text/x-gf-vis'`, computes `t` from `clientX`, and calls `tlAddVis`.
    - `ondragover` calls `preventDefault` only when that type is present, so file drops still reach `13-ui.js:444`.
    - Sidebar `li` sets `draggable` and that type.
- [ ] **Step 2: Run the tests to check they fail.** Run `npm test`. Expected: they fail.
- [ ] **Step 3: Implement.**
  - **The gutter's + button:**
    - Focuses that lane (`tlFocusLane(track)`, without toggling off).
    - Opens a `.tlPick` popover anchored to the button, containing:
      - a first item, **Current look**, which calls `tlAdd(track)`
      - a search box and list built with `layerAddSearch(box, ul, (vis, p) => { tlAddVis(vis, p, track, tlHead); … })`
    - Esc or picking closes it.
  - **Drag and drop:**
    - While dragging over a lane, add `.drop` to the lane and draw a ghost marker at the drop time.
    - On drop, call `tlAddVis` at the snapped time (`tlSnap` with `tlTargets(null)`, unless Alt is held), then `tlFocusLane(track)`.
  - Update the info hint to mention both ways.
- [ ] **Step 4: Run the tests to check they pass.** Run `npm test`. Expected: 0 failures.
- [ ] **Step 5: Commit.** `git commit -am "Timeline: add a visualizer to a lane from its + button or by dragging it from the list"`

### Task 4: Clip marks explain themselves and open their editors (R4)

**Files:**
- Modify: `src/js/14d-timeline.js:375-388` (zones, loop marks, key markers), `:357-359` (selected-clip controls), `:418-459` (pointer handling)
- Modify: `src/js/18d-studio.js` `editClipTiming` (optional `focusKey` argument scrolls to and highlights that key row)
- Modify: `src/styles.css:261-265`
- Test: `tests/run.js` `timeline` section

**Interfaces:**
- Produces:
  - `tlZoneAt(clip)` → the same-lane zone where `clip` comes in, or null.
  - `editClipTiming(c, focusKey?)`.
- Consumes: `tlZones()` (same-lane only, from Task 1), `xfLabel`, `XF_KINDS`.

- [ ] **Step 1: Write the failing tests.** Source and markup checks on `tlRender` output, rendered with a fake `tlDock` as in the existing render tests if present; otherwise use `fnSource` regexes:
  - **Zones:**
    - A zone is a `<button class="tlZone" data-i=…>` with an `aria-label` of `` `${xfLabel(kind)} from A to B, 2s` ``.
    - It shows a text label (`<b>Crossfade</b>`) when it's at least 48 px wide.
  - **Loop lines:** they keep `pointer-events:none` and are listed in the clip's `title` as "thin lines: where its loop repeats".
  - **Key markers:**
    - A clip with `keys` renders one `<i class="tlKey" data-k=…>` per key at `left: (k.t - c.off)*pps`.
    - Clicking one calls `editClipTiming(c, k)`.
  - **Transition select:**
    - Labelled "Comes in with".
    - Disabled, with title "Only clips on the same lane overlap with a transition", when `!tlZoneAt(sel)`.
- [ ] **Step 2: Run the tests to check they fail.** Run `npm test`. Expected: they fail.
- [ ] **Step 3: Implement.**
  - **Zones:**
    - Keep the diagonal ramp, and add the kind label.
    - Clicking a zone selects the incoming clip and opens a small `.tlPick` popover with the kind select (Cut plus `XF_KINDS`).
    - Add the note: "Length = the overlap. Drag either clip's edge to change it."
  - **Loop lines:** make them dashed and subtler (`rgba(255,255,255,.16)`).
  - **Key markers:** small diamonds along the clip's bottom edge.
  - **Rename:** **Timing & keys** becomes **Edit timing & keys…**.
- [ ] **Step 4: Run the tests to check they pass.** Run `npm test`. Expected: 0 failures.
- [ ] **Step 5: Commit.** `git commit -am "Timeline: label transitions and loop lines, show keyframes on clips, click any of them to edit"`

### Task 5: Help — in-app page and docs/timeline.md (R5)

**Files:**
- Create: `src/js/14e-timeline-help.js`, which exports:
  - `TL_HELP`, an array of `[heading, html]` sections
  - `tlHelp(open)`, which shows a `dialog.tlHelpDlg`
- Create: `docs/timeline.md`, with the same sections in Markdown
- Modify: `src/js/14d-timeline.js` header: add a `?` button `#tlHelpB` ("How the timeline works"). The empty-state hint links to it.
- Modify: `README.md:33`: link `docs/timeline.md` and describe the stack in one sentence.
- `build.js` needs no change: it globs `src/js/*.js` in name order (14e sorts after 14d). Each part must end with a newline.
- Test: `tests/run.js`

**Interfaces:**
- Produces: `TL_HELP: Array<[string, string]>`, `tlHelp(open: boolean)`.
- Consumes: nothing from the earlier tasks except their copy.

The help must cover, in this order:
1. Lanes stack like layers (base = lowest lane playing; blends; Normal covers)
2. Working in a lane (pick, header, Esc)
3. Adding (Add current look, the lane's +, drag from the list)
4. Moving, trimming, split, duplicate, delete, snap, zoom
5. Transitions (same lane only; the labelled ramp; click to change)
6. Loop lines
7. Keyframes (diamonds; Edit timing & keys)
8. Playing, stopping and editing the clip on screen
9. Exporting the timeline
10. Keyboard

- [ ] **Step 1: Write the failing test.**
  - `const heads = TL_HELP.map(s => s[0]); const md = fs.readFileSync('docs/timeline.md', 'utf8'); ok(heads.length === 10 && heads.every(h => md.includes('## ' + h)), 'the in-app timeline help and docs/timeline.md have the same sections')`
  - A source check that `#tlHelpB` calls `tlHelp(true)`.
- [ ] **Step 2: Run the test to check it fails.** Run `npm test`. Expected: it fails (no `TL_HELP`).
- [ ] **Step 3: Write the help in both files, and the button.** The dialog closes on Esc and on its Close button. It also links to `https://github.com/geoff-maddock/gradient-forms/blob/main/docs/timeline.md`.
- [ ] **Step 4: Run the tests to check they pass.** Run `npm test`. Expected: 0 failures.
- [ ] **Step 5: Commit.** `git add docs/timeline.md src/js/14e-timeline-help.js && git commit -am "Timeline: help page in the app and docs/timeline.md"`

### Task 6: Check it in a browser

- [ ] **Step 1: Publish and set up.**
  - Build, and publish `dist/index.html` to the private test artifact "Gradient Forms (short links test)" (slug `17142fec-c758-443b-8e14-c4ba590a1111`). It's a separate origin, so the user's saved timeline isn't touched.
  - Recreate the user's case: Petal vortex on V1 0–32, Flower · Thorns on V2 4.83–60.83.
- [ ] **Step 2: Check, with a screenshot of each.**
  - At 10 s, both are visible and screened together.
  - Setting V2 to Normal covers V1.
  - Picking V3 highlights the row and header, and Esc clears it.
  - The + picker and a sidebar drag each put Molten sculpture on V3 at the right time.
  - The zone label, key diamonds and the help dialog all open what they say.
  - The console shows no errors.
- [ ] **Step 3: Open the PR.** Use the repo's PR sections (Summary, What this does, Changes, Notes, Checks). In Notes, call out the behaviour change: Normal lanes now cover without a cross-lane hand-over, and old timelines' Normal upper lanes become Screen.

## Open question for the user

On a Normal or blended upper lane, a clip now appears and disappears with a cut, unless you give it opacity keys. Should each clip also get a simple "fade in / fade out (s)" on its edges? The plan leaves this out (YAGNI) until you say so.
