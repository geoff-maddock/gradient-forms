# Browser and hardware checks

What has been tried, and what still needs a person with a device ([#310](https://github.com/geoff-maddock/gradient-forms/issues/310)). Open an issue for each bug found and link it here.

## Tried automatically

`npm run test:render` and `npm run test:input` repeat these in headless Chromium on Linux, with software WebGL2. `.github/workflows/browsers.yml` runs the same tests on GitHub's machines in Firefox, WebKit (the engine Safari is built on) and Chrome on a Mac, and in Chrome on Windows, where shaders compile through Direct3D. Firefox draws in software there: the first picture of Guardian, Mecha kit or Bone oracle takes 8 to 14 minutes. So its drawing tests run only when started by hand, and those three run out of time. Add `-- --browser=firefox`, `webkit` or `chrome` to run them in another browser here. They stand in for real devices, so a tick here doesn't close the matching line below.

| What | How it was tried |
| --- | --- |
| First load, every shader, starter scenes | Drawn one by one; `--full` covers all of them |
| WebM, GIF, PNG and HAP export | Size, frame count and length of a short file; cancelling one |
| HAP with transparency, and without workers | The first picture matches what was drawn, and its clear parts stay clear |
| Part of a timeline as WebM, GIF, PNG and HAP | The saved file's pictures match the same stretch of the whole timeline, with motion from an audio file, a transition and trails |
| WebM without a video encoder | Recorded in real time; each frame lasts as long as it should |
| Sound in WebM and MP4 | Opus everywhere; AAC in Chrome and Safari's engine on a Mac. Chromium on Linux has no AAC encoder |
| No video encoder | MP4 is refused with a message, GIF still exports |
| Project and gradient files | Saved, opened and compared |
| Touch: drag and pinch in mouse mode | Emulated touch points; each gesture is one undo step |
| Shift, Alt and Ctrl in mouse mode | Real key and mouse events |
| Image picker, drag and drop, WebP conversion | Size and transparency of the result |
| Video files as layers | A short clip that shows its own frame number: dropped, played, exported frame by frame, on the timeline, after a reload, and with its file gone |
| Microphone, audio file | Chrome's fake microphone; a generated tone |
| MIDI learn, pickup, unplug, reconnect | A stand-in for the browser's MIDI, no controller |
| MIDI clock: lock on, start, drop out | Generated messages with timing jitter, no device |
| Output window: open, close, reopen | A second window in headless mode, no projector |
| Installed copy without a connection | The site switched off, slow, broken and updated; every font, the help page and a shared link |
| Lost graphics context | Simulated |
| Scene changes with audio, one minute | Memory, textures and time per frame stayed level |

## Still needs a person

Write the browser, version and device beside each line.

- [ ] Safari on macOS and on iOS: first load, ten starter scenes with Mech yard, exports, project and library files, text and flyers with web fonts
- [ ] Firefox on desktop: the same list. On a Mac, see how long Bone oracle, Guardian and Mecha kit take to appear
- [ ] Chrome on Android: the same list
- [ ] Chrome on Windows: the same list. Shaders compile through Direct3D there
- [ ] MP4 with sound in Chrome or Safari, played in QuickTime, a phone and an editor. AAC adds a short delay at the start that the app measures and removes, which has only run on GitHub's Macs
- [ ] Pinch and drag in mouse mode on a phone and a tablet
- [ ] Your own footage as a layer: a phone clip (upright, and HEVC from an iPhone), a 4K clip, and two clips at once
- [ ] A real microphone
- [ ] A real MIDI controller: learn, pickup, unplug and reconnect
- [ ] MIDI clock from DJ software or a drum machine: tempo, start, stop, and unplugging it mid-set
- [ ] The output window full screen on a projector: close it and open it again
- [ ] Install the app from the live site on a computer, an iPhone and an Android phone, then open it in airplane mode
- [ ] Thirty minutes of scene changes with audio on a real graphics card (`node tests/render/input.js --soak=1800` does it on the software renderer)
- [ ] Sleep and wake, or a graphics driver reset
- [ ] The benchmark on a real graphics card: View → Speed test (turn on All controls)

## Supported browsers

No person has checked a browser other than Chromium yet; the tests above run in the others. The app needs WebGL2. MP4 and frame-by-frame WebM export also need WebCodecs. Other browsers are listed in the README once they have passed the list above.
