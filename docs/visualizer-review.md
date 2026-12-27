# Gradient Forms · Product and engineering review

Reviewed 14 December 2026 against `faa387f`. Scope covers authoring, motion, live performance, rendering, flyers, export, persistence, build and tests. The text below the status table is the review as written, so it describes problems that have since been fixed.

## Status on 23 December 2026

Checked against the code. **Launch** means the change was already in the public repository's first commit.

| Finding | Status | Where |
| --- | --- | --- |
| **1 · Protect a render in progress** | | |
| Resize, live controls and shader failures during export | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| Warm-up in steps, with progress and cancel | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| **2 · Restore the whole GPU state** | Done. Only a simulated loss has been tried | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b), [#310](https://github.com/geoff-maddock/gradient-forms/issues/310) |
| **3 · Make the export source explicit** | | |
| Look, Sequence or Timeline as the source | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| Export part of a timeline or sequence | Done | [#322](https://github.com/geoff-maddock/gradient-forms/pull/322) |
| **4 · Protect a complete show** | | |
| Project files, a warning when saving fails | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| Saved gradients in project and library files | Done | [#319](https://github.com/geoff-maddock/gradient-forms/pull/319) |
| **5 · Tell the truth about output** | | |
| Audio motion baked from a file | Done | [#323](https://github.com/geoff-maddock/gradient-forms/pull/323) |
| Soundtrack in MP4 and WebM | Built. The sound of an MP4 still needs a listen | [#323](https://github.com/geoff-maddock/gradient-forms/pull/323), [#303](https://github.com/geoff-maddock/gradient-forms/issues/303) |
| Fonts that work offline, and a list of missing ones | Open | [#309](https://github.com/geoff-maddock/gradient-forms/issues/309) |
| Grain left out of GIF and PNG, passes per frame, missing flyer images | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| **Editor** | | |
| Canvas-first layout on narrow screens | Done. The picture, transport and one panel fit without scrolling the page at 390 and 768 px | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| Search by mood, such as “quiet portrait” | Done with search words per visualizer. Newer visualizers have words for subject more than mood | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| Filters for density, energy and negative space | Dropped. Search words do the job with less to maintain | |
| Render cost in the lists | Marks and benchmark are built. They need results from a real graphics card | [#318](https://github.com/geoff-maddock/gradient-forms/pull/318), [#300](https://github.com/geoff-maddock/gradient-forms/issues/300) |
| Hold to compare, seeded variations | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| Keyframes for opacity, scale and palette phase | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| Keyframes for almost any slider | Done | [#324](https://github.com/geoff-maddock/gradient-forms/pull/324) |
| Seam warning for keyframes | Dropped. Keys sit on timeline clips, which play once, so their ends don't have to meet | |
| Stage queue, private preview, beat and bar cues | Done | [#293](https://github.com/geoff-maddock/gradient-forms/pull/293) |
| Tap tempo and MIDI clock | Done | [#307](https://github.com/geoff-maddock/gradient-forms/issues/307) |
| Protected mode, fade to black, MIDI pickup | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| Focus kept inside dialogs, reduced motion, flash reduction | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| **Controls to prototype** | | |
| Proofs in four formats, with margin warnings | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b), [#269](https://github.com/geoff-maddock/gradient-forms/pull/269) |
| One focal point for all formats, and per-format overrides | Done. Layers → Format layout: the scene camera's Focal X and Y now hold their place in every format, and a layer can have its own scale, offsets and visibility in one | [#334](https://github.com/geoff-maddock/gradient-forms/issues/334) |
| Stop positions and hard edges | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| Finish pass: black point, highlights, dithering | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| Loop length from bars and BPM | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| Five visual studies | Done | [launch](https://github.com/geoff-maddock/gradient-forms/commit/15c3d9b) |
| **Tests** | | |
| Browser tests: every shader compiles and draws, exports, input | Done | [#316](https://github.com/geoff-maddock/gradient-forms/pull/316), [#326](https://github.com/geoff-maddock/gradient-forms/pull/326), [#329](https://github.com/geoff-maddock/gradient-forms/pull/329) |
| The same tests in Firefox, Safari's engine, and Chrome on Mac and Windows | Done | [#349](https://github.com/geoff-maddock/gradient-forms/pull/349) |
| Safari and Firefox by hand, phones, projector and controller | Open. See [the list](browser-checks.md) | [#310](https://github.com/geoff-maddock/gradient-forms/issues/310) |

Work found after the review is tracked in [the roadmap](https://github.com/geoff-maddock/gradient-forms/issues/315).

**Make a finished composition as easy to deliver as a single loop.** The most consequential gap is that you can arrange a multi-lane piece, play it and then open Export and lose sight of the very edit you meant to render. Fix the render path first. Then use that same path to preview a delivery frame, proof a flyer and render a timeline.

## What the evidence supports

The build and all Node checks passed. The README's counts of visualizers and flyer looks were out of date. Generate these counts from the registry or drop the numbers. Document Sequence, Timeline and Stage with one example each.

This is a source and test review. Local browser access was blocked. The interaction risks below follow from the code. No hardware frame rates, browser screenshots, encoded video comparisons, projector behavior or MIDI tests were obtained. Treat art direction and layout changes as prototypes to validate. Paths below are relative to src/js unless stated.

Keep the single HTML build, old links, keyboard controls, fast preset changes and opt-in quality settings. There is strong work here already, including OKLab interpolation, shared palettes, seeded simulation loops, text mattes, preset stills, adaptive resolution, parallel shader compilation and frame sampling. Preserve these as compatibility fixtures before changing the renderer.

## Findings in delivery order

### 1 · Protect a render in progress — high

- **Resize changes the output.** In 16-export.js, startExport sets the shared canvas to the requested dimensions. The window listener in 15-transport-files.js calls resize unconditionally. In 12-render.js:105 it writes both backing dimensions from the stage. The encoders yield between frames. Start a long PNG sequence at 1350 px and resize the window halfway through. Inspect every PNG header for a size change. Defer backing-store resize until cleanup, apply the latest layout once, and assert size before every capture. Allow CSS-only scaling.
- **Live controls can affect output.** In 12-render.js:305 stepMorph runs before the recording guard. startExport cancels crossfades but an in-flight preset morph can still write parameters. seqExportPlan reads live SEQ.steps during sampling. Capture a deep, sanitized snapshot at confirmation including resolved parameters, step data, assets and dimensions. Freeze live mutations for the job, including MIDI, drag/drop and outstanding fades. Test repeated exports started at the same morph position with different UI scheduling. Compare raw frames before encoding.
- **Shader failure can count as ready.** waitForPrograms in 12-render.js:88 completes on success or failure. startExport skips known failures and drawSceneRaw can report an error and return. Require all enabled programs to succeed before frame zero. Name the offending scene and allow removal or retry. Honor cancel and context loss while polling. A failing upper layer must yield zero saved frames and an editable project.
- **Long jobs need interruption points.** warmFeedback renders up to six seconds synchronously (360 frames at 60 fps before additional samples). Chunk it, show warm-up progress, check cancellation on queue waits and release encoders and recorder tracks in finally. Exercise cancellation during compile, warm-up, encoding and saving. A second export must work without reloading.

### 2 · Restore the whole GPU state — high for live use

12b-context.js clears major caches, but 12c-flyer-overlay.js retains flyerTex, flyerProg and flyerKey. In 09-layers.js:520,581,650 the timeline buffers and layer-owned feedback sets can pass the same-size reuse test after restoration. Resetting feedback alone clears pixels using existing handles. It does not recreate those handles.

Give GPU allocations a context generation. On restore invalidate every previous generation, rebuild programs and textures lazily, force flyer upload and restart history. Include layers reachable through timeline overlays and outgoing transitions. Test with WEBGL_lose_context at unchanged dimensions on a flyer, a Trails stack and blended lanes. Require visible output, no invalid-handle errors, no duplicate listeners and successful subsequent export. If restoration fails, keep project download available.

### 3 · Make the export source explicit — high

16-export.js:47–55,75,112 offers current look or sequence. openExport calls tlStop(), which normally reapplies the pre-timeline look (14d-timeline.js:259). A paused timeline can therefore export a different picture. Immediately label the source with name, duration and frame count. Preserve the playhead on opening and cancel. Until timeline support ships, explain the limitation before switching sources.

**Implementation path**

1. Extract the time resolver from tlShow, tlResolve and tlOver. Input is a frozen arrangement and time. Output describes the base, outgoing clip, phases, transition weight, blank state and ordered overlays. Share it between playback and offline rendering. Keep DOM, history and local storage writes outside the resolver.
2. Add Look / Sequence / Timeline to exportPlan. Default to the active playback source. For a timeline sample at start + i × speed / fps, excluding the end. Round the total once, show actual duration and preflight the union of required programs. First ship full duration, then in/out points.
3. Re-evaluate all lanes for each shutter sample. Currently 12a-accumulate.js offsets a single phase. Do not smear the previous clip across a hard cut. Advance feedback once per output frame, reset at discontinuities, and explicitly define whether flyer type spans black gaps. Preserve the existing black-gap behavior by default.
4. Restore source, selection, phase, aspect and playhead on success, failure or cancellation. Do not add undo entries. Test all output paths against the same fixture.

**Golden edit** — 8 seconds at 30 fps. A runs 0–4 s, B runs 3–6 s with a dissolve, V2 adds a blended graphic 2–5 s, 6–7 s is empty and a trimmed C resumes at 7 s. Expect 240 frames. Compare preview and PNG at frames 0, 59, 60, 90, 105, 120, 150, 179, 180, 209, 210 and 239. Verify C retains its offset. Repeat with V2 muted or removed, speed 2× and a cancelled job.

### 4 · Protect a complete show — high

13-ui.js:412 saves a library of presets, motions and scenes. A look URL in 14-morph-random-hash.js and the separate sequence, stage, timeline and flyer stores serve different purposes. saveTl and saveSeq return false on write failure and several callers ignore it. A user moving to a gig laptop needs a way to verify what transferred.

- Add **Save project** beside the project name. Keep **Copy look link** and **Export preset library** distinct. Display Saved locally, Unsaved or Storage full with a download action. Test denied storage and quota errors by injecting a throwing storage adapter.
- Version a project manifest with current look, sequence, lane settings and clips, stage slots, flyer fields, export settings and asset references. Store resolved looks so future preset changes cannot alter an old show. Begin with JSON and a missing-assets report. Add an optional archive with deduplicated images and user-selected audio. Keep hardware bindings optional and exclude permissions.
- Validate into temporary state, show a summary, then swap atomically. Open on a clean profile offline. Compare clip timing, stage order, type metrics and three reference frames. Missing files must identify a slot and offer relink. A corrupt import must leave the current work intact.

### 5 · Tell the truth about output — medium to high

- 08a-audio.js:106 and 12-render.js:133,178 disable audio modulation and substitute a looping spectrum while recording. The file can differ from what the performer saw. Show **Live input excluded** and offer a five-second export preview. Later decode a selected file once, cache timestamped band envelopes and beat events with attack/release, and sample them by timeline time. Distinguish baking motion from muxing a soundtrack. Test a synthetic kick at known frame boundaries at 24, 30 and 60 fps.
- src/index.html requests external fonts. 12c-flyer-overlay.js catches load failures and 16-export.js waits only briefly. Pin resolved fonts and decoded images for the entire job. List missing families and assets, offer explicit fallback, and embed a small licensed offline font set. Test cold offline startup and a font arriving halfway through export.
- GIF and PNG sequences suppress grain. The PNG dialog should say so. 12a-accumulate.js can fall back to a single draw if targets fail. Show effective sample count, precision and alpha behavior. At 3840 × 2160 one RGBA16F target alone costs about 63 MiB. Estimate concurrent targets separately from compressed file size. Offer a smaller proof render before a costly job.

## Editor redesign

Design for three jobs that share one composition. Keep current shortcuts and retain the last panel, scroll position and selection per job. Prototype with layout presets before moving any controls permanently.

| Job | Left | Canvas and transport | Right |
|---|---|---|---|
| Explore | Searchable stills, favorites, recent, saved scenes | Large loop with hold-to-compare and phase lock | Six curated controls, palette and motion |
| Compose | Reorderable layer stack with visibility, lock and matte source | Guides, scrubber, timeline dock and selected clip range | Selected layer or flyer part, keyframes, output proof |
| Perform | Current and next slot, queue and readiness | Program monitor, beat and next switch countdown | Pinned MIDI controls, meters and output health |

**Layout.** src/styles.css:9 reserves 216 and 330 px. At 1024 px that leaves 478 px before canvas padding, about 251 px of 16:9 image height at best. Below 981 px the entire wrapped catalog precedes the stage. Start with a collapsible library rail and 300–360 px inspector. Collapse the library first when the preview would fall below 560 px wide. On phones place the canvas and play/scrub controls first, with a single bottom drawer for Browse, Edit or Output. Test at 390, 768, 980, 1024 and 1440 px and 200% zoom. A user should see the picture while adjusting a value.

**Hierarchy.** Replace the raymarching subtitle with the current project and save state. Pull aspect and effective preview resolution into a compact monitor header. Put play, time, loop length and scrub on one transport. Move PNG and video into a split Export button retaining S and E. Reserve accent blue for selected or active controls, amber for queued or degraded output. Give the active layer a persistent name above the inspector. Use tabular numbers and 13–14 px primary labels. Keep the dark surround neutral for judging gradients.

**Find a look.** Reuse 18c-thumbs.js, 09d-favourites.js and Overview. Add tags for silhouette, density, energy, negative space, type suitability and render cost. A search for “quiet portrait” should show a few curated compositions in the current aspect. Animate only the focused tile. Hold Compare to audition changes at identical phase and retain a previous snapshot across randomization. Keep randomization locks visible and add a reproducible seed plus four sibling variations.

**Edit motion.** Keep 08-motion.js periodic modulators for continuous movement. Add a small curve strip beside a modulated control with base value, range, source and final value. Start keyframes with layer opacity, scale and palette phase. Use clip-local seconds with hold, linear and eased segments. Apply base → automation → modulation → clamp. Show a seam warning for mismatched endpoints or slopes. Make a drag one undo step. Offer numeric clip start, duration and offset alongside pointer trimming.

**Perform.** Build on Stage and 18b-live.js. Show the queued slot with its actual transition, shader readiness and time to fire. Prewarm next before unrelated thumbnails. Provide a protected mode that disables destructive edits while preserving pad triggers, plus a deliberate fade-to-black and restore. Add MIDI soft takeover to avoid jumps after a slot change. Rehearse unplugging the controller, closing the projector and reconnecting without losing the current look. Keep all overlays out of clean output.

**Accessibility.** Give #scrub an accessible name and seconds value. Scope help and export dialogs to keyboard focus, make the background inert, and restore the invoking control. Provide list navigation equivalent to canvas-only tile picking. Offer a low-flash audition mode that suppresses strobe and fast luminance jumps until explicitly enabled. Verify keyboard-only browse → edit → export → return and a reduced-motion first launch.

## Visual direction and prototype briefs

Use a small collection of authored compositions to test changes. The new value should come from rhythm, framing, tonal control and variation across time. Each brief below can start as a stack of existing scenes. Proposed controls are follow-up work.

| Study | Build from existing parts | Art direction and movement | Acceptance check |
|---|---|---|---|
| Mercury seal | liquidChrome, sigil, fxPoster | Large asymmetric chrome mark on ink black, cool white reflections, one vermilion accent. Slow one-turn sweep against a stationary silhouette. | Shape reads at 160 px. Highlights retain separation after H.264 encoding. |
| Offset press | cutup, textHalftone, fxBoil | Cream stock, black type and fluorescent orange registration drift. Hold the title still for three beats, slip the art on beat four. | Artist names stay readable throughout. Compare stepped and smooth versions at 24 fps. |
| Ink tide | marbling, gradField, cutout | Indigo and bone with a thin coral vein. Leave the upper third quiet for details. Counter-rotate two scales at 1:2. | No distracting shift at the loop boundary. Inspect a dark gradient on a projector. |
| Afterimage | lissajous, fxTrails, fxEdge | Single green line blooms into a dense knot, then decays to a minimal trace. Keep the center clear for a logo. | Compare the first and second loop after warm-up at two frame rates. |
| Spore atlas | reactDiff, gradLens, textRing | Restrained two-tone cellular field with one circular magnification window and fine orbital lettering. | Repeated seeks reproduce the seed. Verify type and lens alignment in square and story crops. |

### Controls worth prototyping first

1. **Composition anchors.** One normalized focal point plus a protected rectangle shared across aspect variants. Display 1:1, 4:5, 9:16 and 16:9 proofs at the same phase. Allow per-aspect overrides. Use the existing flyer regions to flag overlaps and preview minimum margins with two long headliner names, a logo and four support names. Guides never reach output.
2. **Palette rhythm.** The stop shader in 01-glsl.js spaces stops evenly and wraps to the first. Add draggable stop positions, paired hard edges and a cyclic seam handle. Keep legacy uniform spacing as the default. Show an animated strip at the playhead. Test the final-to-first interval, coincident stops and linked layers in both color spaces.
3. **Finish.** Add a bypassable final pass with black point, highlight roll-off and subtle output dithering. Let users apply the finish below flyer text. Compare a smooth dark ramp, saturated chrome and flat ink at identical phase. Check for halos at transparent edges and banding after encoding. Preserve current defaults and measure extra GPU cost before enabling it live.
4. **Musical structure.** Provide bars, BPM and subdivision alongside seconds. Four bars of 4/4 at 120 BPM are eight seconds. Offer half-time, double-time, rests and stepped accents. Preview the last half-second followed by the first half-second. Distinguish cyclic motion, evolving feedback and nonrepeatable live input.

## Implementation plan

Effort bands are planning estimates for one developer including focused tests. S is 1–2 days, M is 3–5 days, L is 1–2 weeks. Re-estimate after the first browser fixtures. Each row is independently reviewable.

| Order | Increment | Effort | Exit condition |
|---|---|---|---|
| 1 | Update docs, label export source, warn on audio and missing assets, surface failed saves | M | No ambiguous render target or silent quota failure in test scenarios |
| 2 | Browser fixtures and render isolation, resize guard, shader preflight, cancellation | L | Stable frame dimensions and repeatable output through resize, errors and retry |
| 3 | GPU generation invalidation and live recovery drill | M | Same-size restore passes on all three affected compositions |
| 4 | Shared timeline resolver and export | L | Golden edit passes across encoders, cancel restores the playhead |
| 5 | Project manifest, import validation and relinking | L | Clean-profile round trip, old links and library files still open |
| 6 | Canvas-first layout, keyboard path, tags and comparison | L | Find and modify a saved look without losing sight of the preview |
| 7 | Five visual studies, multi-aspect proof and palette controls | L | Approved stills plus two loops per study at target size |
| 8 | Performance queue and MIDI takeover | M | Rehearsal succeeds on the intended projector and controller |
| 9 | Prototype clip automation and baked audio separately | L each | Boundary tests pass and preview aligns with exported beats |

Steps 3 and 4 depend on the fixtures in 2. Start 6 and the visual studies independently. Delay automation until timeline sampling and project versioning are stable. If the next use is a live show, move 8 directly after 3. Avoid a framework rewrite. Extract pure sampling, serialization and resource ownership first, preserving build.js and the single-file output.

## Verification and release

- Keep npm test fast and dependency-free. Add pure tests for the resolver, storage errors, migrations, stop wrapping and sample times. tests/run.js extracts some functions by counting braces. Move new pure logic into directly testable modules using the existing src/lib pattern.
- Add a separate optional browser suite against the built page. Compile every entry in its correct role, then render fixed-phase fixtures for a form, a pattern, text, alpha matte, flyer, simulation, feedback, multi-lane edit and sequence. Fail on shader errors, missing layers and unexpected blank output. Use tolerant visual comparisons across GPUs and raw pixel checks on a pinned runner.
- Review contact sheets at phases 0, ¼, ½ and ¾ plus two consecutive loops. Compare the wrap delta with neighboring frame deltas, excluding intended cuts. Inspect alpha over white and black. Decode exported files to check dimensions, frame count, duration and transition timing. Test the real-time fallback separately.
- Record browser, GPU, device pixel ratio, output dimensions and effective adaptive scale. Measure cold first picture, first slot switch, median and p95 frame time, dropped frames and export seconds per frame. Start with a 1080p/30 rehearsal target of 33.3 ms per frame, then test 60 fps at 16.7 ms. These are targets, not measured performance. Run a 30-minute two-window set with switching, live audio and reconnects.
- Release only after a clean offline launch, an old shared look, a library import, a project recovery, the golden edit and a cancelled render all work. Keep new color and motion behavior opt-in until legacy reference frames match.
