// Each guide has a question, search synonyms, steps and an optional destination.
// Optional step destinations override the default. A final scene name adds a Find button.
// Use section titles or #control IDs. Navigation never loads a scene automatically.
// @reference-start
const HOW_TO=[
  ['Change the loop length','speed duration seconds bpm tempo bars timing',[
    'Enter 2 to 60 seconds in Loop beside Play. Press Enter to apply or Escape to cancel. With All controls on, ½ and 2× halve and double it.',
    'For music, open Tempo beside playback. Enter BPM and Bars, then choose Set loop. Four bars at 120 BPM give eight seconds. Tick Loop follows tempo to keep the loop at that many bars when the tempo changes.',
    'For a faster foreground, select an upper layer in Layers. Set Loops per main loop to 2. The background still plays once.'
  ],'#loopSeconds',['#loopSeconds','#bpm','Layers']],
  ['Choose which forms and effects are listed','sets hide show enable disable missing find more visualizers essentials everything simple',[
    'Press Sets over the Browse list. Tick the kinds you want to pick from. The app starts with Essentials, a few of each kind.',
    'Choose Only this to work from one set, or Everything on to list them all. Open one picks a form from a set without switching it on.',
    'Can’t find something? Search Browse. A search looks through every set, on or off. Saved work always opens, whatever is on.'
  ],'#setsBtn',['#setsBtn','#setsBtn','#visSearch']],
  ['See the newest forms and scenes','sort order date added recent latest new oldest what changed',[
    'Set Sort over the Browse list to Newest first. Forms and Scenes are then listed by the day they were added. Your own scenes go by the day you saved them.',
    'The newest may be in sets that are off. The note at the top of the list says how many are left out. Press Choose sets there to switch them on.',
    'Choose By set and group to go back to the usual lists.'
  ],'#browseSort',['#browseSort','#setsBtn','#browseSort']],
  ['Build a layered scene','compose background blend opacity abstract overlay',[
    'Start with a scene such as Phase loom. Open Layers to see the stack. Layer 1 is the background. The top row draws last.',
    'Use the Add a layer search below the stack to add a visualizer. Selecting one from Browse replaces the selected layer instead.',
    'Select the new row. Try Screen for bright lines over a dark base, then lower Opacity. Toggle its checkbox to compare. Drag the thumbnail to reorder.'
  ],'Layers',['Layers','#lyAdd','#lyBlend'],'Phase loom'],
  ['Build a robot','robot mech mecha machine kit parts legs body head arms pose swap randomise lock colours',[
    'Search Browse for Mech kit, or switch on Robots & guardians under Sets, and load the preset closest to what you want. In Form & motion → Layout, set Legs, Body, Head, Right arm, Left arm and Back one at a time. Kit number changes the panels, hatches and proportions of the same parts.',
    'Set the pose with Turn, Crouch, Stance width, Lean and Raise the arms. Steps / loop at 0 makes it stand still. Then change Hull width, Leg length and Limb bulk to give it a silhouette.',
    'When you like the colours, open the arrow beside Randomise and keep Colour. Randomise then changes only the form. Press Ctrl+Z to go back, and Save new to keep one.'
  ],'Form & motion',['Form & motion','Form & motion','#rnd'],'Kit box art'],
  ['Put several robots in one scene','robot mech mecha squad team duplicate multiple machines cast group layers',[
    'Set the robot’s Background to Transparent. In Layers, choose Duplicate, then change Offset X and Scale so the two stand apart. Smaller and paler reads as further away.',
    'Select the copy and change its Kit number and one or two parts. Move Time offset so the robots don’t step together.',
    'Set Layer colours to Match layer 1 to share a palette, or to one of the other links for a contrast. Every robot is drawn in full, so three or four is a sensible limit on a laptop.'
  ],'Layers',['Background','Form & motion','Layers'],'Dust convoy'],
  ['Generate a poster from a recipe','explore combinations robot mech mecha composition seed lock background subject texture title character fortune teller glyphs portal',[
    'Press O for Overview, then choose Explore combinations. Pick Acid press for a scrolling print, Eclipse for a slow solar scene, Phase scope for neon contours, Robot poster for a machine over a print, or Fortune teller for a wheel of glyphs before Portal’s doorways.',
    'Under Lock from, choose a tile number for each layer you want to keep. Try the background from #2 and type from #5. Next seed changes the other layers. Choose Vary to release a lock.',
    'Check Character and Generate to swap in a figure. Open a tile to edit its four layers in the Layers tab. To recreate a fresh set, use the same recipe, seed and Character setting with all locks on Vary.'
  ],'#exRecipe',['#exRecipe','#exRecipe','Layers']],
  ['Repeat one layer in a pattern','array clones copies grid spiral ring mirror sun dial',[
    'Open Sun dial. Select Outer teeth in Layers. One stamp makes the whole orange ring.',
    'In Layer repeater, try Grid and change Columns. Choose Spiral to reveal Spiral turns. Reduce Copy scale to separate overlapping copies.',
    'Set Array turns per loop to −1 to reverse the arrangement. Copy turns per loop spins each piece separately. Choose Off to return to the original layer.'
  ],'Layers',['Layers','#repeatMode','#layerRepeater'],'Sun dial'],
  ['Pulse a layer or steer it with the pointer','modulation oscillator audio react bass pointer scale opacity smooth',[
    'Open Counterform. Select Ice 1 in Layers and expand Layer modulation.',
    'Choose Scale and click Add route. The oscillator changes the size once per loop. Try four cycles. Add an Opacity route with four cycles and choose Invert to fade as the spiral grows.',
    'For live control, change the source to Pointer X and move across the canvas, or start audio and choose Bass. Bypass restores the base value. Clear removes the route.'
  ],'Layers',['Layers','#routeTarget','#layerRoutes'],'Counterform'],
  ['Reverse or swing a motion track','direction counterform path playback pendulum orbit backwards',[
    'Open Counterform. Select Ice 1 under Layers and open Shared motion. The numbered dots show travel from each layer’s base position.',
    'Set Path playback to Forward. The spirals now travel with the orange shapes. Choose Reverse to send them the other way. Their own spin stays the same.',
    'Try Swing. The spirals move halfway around the orbit and return. Increase Cycles per loop to repeat that movement while the orange track keeps its original speed.'
  ],'Layers',['Layers','#trackPlayback','#trackPlayback'],'Counterform'],
  ['Move a camera through a scene','camera parallax foreground overlay focal point pan zoom rotation depth',[
    'Open Glass harbour. Under Layers, expand Scene camera. Toggle Animate camera to compare the move with the original framing.',
    'Select Near shore and adjust Layer depth. Use low values for distant layers. Choose Fixed overlay on a title or frame to hold it in place.',
    'Set Focal X and Y to choose where the zoom and rotation centre. Check the four formats in View → Finish and proofs. If the background edges show, increase its Scale.'
  ],'Layers',['#sceneCamera','Layers','#previewProofs'],'Glass harbour'],
  ['Draw a custom motion path','freehand sketch route dots touch pencil swing relay bloom',[
    'Open Relay bloom. Select Mint in Layers and expand Shared motion.',
    'Choose Draw path and draw in the grid. Drag a dot to adjust a turn. The gold dot is the start. Choose Apply path to move all five shapes along your route.',
    'Use Swing to return along the stroke or Reverse to follow the closed loop backwards. Stagger spreads the layers. Clear path restores Orbit. Undo brings back the drawing.'
  ],'Layers',['Layers','#drawTrack','#trackPlayback'],'Relay bloom'],
  ['Stagger layers along a path','relay bloom shared motion orbit figure eight triangle clover sync timing',[
    'Open Relay bloom and select Mint in Layers. Expand Shared motion.',
    'Choose Clover or Triangle to change the route for all five colors. The frame stays still.',
    'Choose Sync to nest the shapes, then Stagger to send them around the path at equal time intervals. Undo restores your previous phase offsets.'
  ],'Layers',['Layers','#path-clover','#trackSync'],'Relay bloom'],
  ['Rotate or mirror a layer','flip horizontal vertical duplicate reflection symmetry angle mirror press',[
    'Open Mirror press and select Right fan under Layers.',
    'Open Rotate & flip. Toggle Flip horizontal to compare a reflection with a repeated shape. Try a different rotation, then double-click the Rotation label to return to zero.',
    'For your own pair, duplicate a layer. Flip the copy horizontally and set Offset X to the opposite value. If the original is tilted, reverse the sign of the rotation too.'
  ],'Layers',['Layers','#orientation','#layerDuplicate'],'Mirror press'],
  ['Move layers together','shared motion animation parallax track depth',[
    'Open Tidal observatory and select the fourth layer. Expand Shared motion under Layers. Use the checkboxes to add or remove layers from the track.',
    'Change Horizontal travel, Vertical travel, Zoom swing or Rotation for the whole track. Set Cycles per loop to repeat the movement.',
    'Set a low Strength for distant layers and a higher one for foreground shapes. Change Phase offset to stagger the motion. For a separate movement, select a layer and choose + New motion track.'
  ],'#sharedMotion',[],'Tidal observatory'],
  ['Reuse layers in another scene','groups save copy paste import marquee typography',[
    'In Layers → Reusable layers, expand Save layers as a group. Check the layers you want, give the group a name and choose Save group.',
    'Load a different scene. Select your group under Reusable layers and choose Insert on top or Above selected. Try the Marquee & marks starter for scrolling type.',
    'Each insertion is an independent copy. Undo removes the insertion. Use Save project to keep your groups between sessions.'
  ],'#layerGroups',['#groupName','#groupPick','#saveProject']],
  ['Animate a title along a curve','kinetic typography letter reveal path poster word timing stagger easing baseline',[
    'Open Night shift and select Headline in Layers. In Look → Text, enter your title and adjust Letter spacing. Use a line break for a second row on the same curve.',
    'In Form & motion, adjust Path bend and Baseline offset. Under Animation choose Path for Entrance. Set Timing to Letter or Word and try Smooth easing.',
    'Increase Hold for more reading time. Pair rightward travel with right to left Order so the farthest letters start first. Compare the opposite settings on Second line.'
  ],'Text',['Layers','#tStr','Form & motion'],'Night shift'],
  ['Bend type with a moving layer','displacement map warp distortion field edges',[
    'Open Pressure type and select Headline in Layers. Expand Displacement map. Current stays hidden while its moving light bends the letters.',
    'Check Preview field. Gray leaves pixels in place. Light and dark move them in opposite directions. Uncheck it and adjust Horizontal and Vertical. Set both to zero to see the original.',
    'Choose Clip for open edges, Mirror for reflections or Wrap to sample the opposite side. Select Current to edit the swirl without moving the frame.'
  ],'Layers',['Layers','#previewField','#displaceSource'],'Pressure type'],
  ['Let one layer steer another','steering steer drive modulate pattern lines depth brightness slider per pixel hidden form engraving relief',[
    'Open Engraved guardian and select Engraving in Layers. Expand Steering. The hidden guardian thickens the lines and shifts them, so its face appears in them.',
    'Change the amounts, or choose another slider under Turns. Each target can go either way. Softness smooths the steering picture. For a 3D source, choose depth to follow its relief instead of its light.',
    'To start your own, add a plain pattern and a form, select the pattern and pick the form as its Steering source. Uncheck the form in the stack to hide it. Add the Fold effect on top to multiply the result.',
    'For ideas, press O and choose Explore combinations. A tile named like Lines & grids (Guardian) has a hidden form steering its pattern. Choose Steering under Click a tile to vary its, then click a tile to see other links.'
  ],'Layers',['Layers','#steerSource','#steerSource'],'Engraved guardian'],
  ['Fill moving type with a texture','animated matte mask silhouette alpha luminance',[
    'Open Liquid type. In Layers, select layer 3, then expand Animated matte below the blend menu. The scrolling type on layer 2 reveals the texture on layer 3.',
    'Choose Alpha for transparent shapes or Luminance for bright areas. Try Invert matte and Edge softness. Uncheck the source layer to hide the original artwork while keeping its matte.',
    'Edit the hidden Type marquee layer under Look → Text. When saving a reusable group, include both layers. Try Night vessel for the same effect with a hooded silhouette.'
  ],'Layers',['Layers','#matteSource','Text'],'Liquid type'],
  ['Make an animated poster','type typography title text flyer design',[
    'Load Phase loom, open Layers and expand Reusable layers. Select Starter · Marquee & marks and choose Insert on top.',
    'Select Type marquee in the layer stack. In Look → Text, replace the words. In Form & motion, adjust Scroll to set how many words pass per loop.',
    'Return to Layers and change Mask size to widen the type strip. Toggle Registration marks to compare a clean poster with a print-style frame.'
  ],'#layerGroups',['#layerGroups','Text','Layers'],'Phase loom'],
  ['Create a split screen','panels diptych grid collage',[
    'Start with a single visualizer. In Layers, choose a gap first, then open Panels and select Side by side. The studio adds another preset for the second panel.',
    'Choose a layer row, then use Browse to swap its visualizer. Repeat for the other panel.',
    'Try Grid of four for a contact sheet. Undo restores the earlier layout. Off removes the panel masks but keeps the layers.'
  ],'#lyPanels',['#lyPanels','Layers','#lyPanels']],
  ['Record a hood transformation','character gesture reveal jaw pad animate',[
    'Open The silk butcher. In Layers choose Edit character, expand Transformation and choose Open transformation pad.',
    'Choose Record drag. Drag right to reveal the face and up to extend the jaw. Release to play the gesture in a loop.',
    'Choose Stop loop to pose the figure manually. Play loop resumes the recording. Save project keeps the gesture.'
  ],'Character builder',['Character builder','#revealPad','#playReveal'],'The silk butcher'],
  ['Place or remove a character','figure hood wings subject art',[
    'Start with Signal pilgrim, or choose Character builder in Layers and select a portrait to add a figure.',
    'In Layers, choose Left accent, Centre or Right accent under Place character. Try a different portrait to keep that placement.',
    'Choose Remove character to leave the other visuals in place. Unlock the character parts first. At least one other visualizer must remain.'
  ],'Layers',['Character builder','#figurePlace','Layers'],'Signal pilgrim'],
  ['Set up the mouse automatically','auto setup shuffle pointer parallax fan scatter follow strongest layers',[
    'Open Look → Mouse over the image and choose Auto setup. It tests this form’s sliders and puts the strongest on X, Y and the wheel. Press and move over the image to play them.',
    'Choose Shuffle for another combination. The lock beside a row keeps that slider.',
    'With several layers, choose Parallax, Fan, Scatter, Follow or All strongest, then move over the image. Fine-tune the routes under Layers → Layer modulation. Stop following the pointer takes them off. Exports leave out pointer movement.'
  ],'Mouse over the image'],
  ['Play from the keyboard','keys hold push slider pulse beat live perform spring auto setup',[
    'Press the ` key, or open Look → Play from the keyboard and turn it on. The strongest sliders are put on the keys and shown over the image.',
    'Hold Q to O to push a slider up, or A to L to push it down. Let go and it springs back. Tap Z to M to pulse a layer. Several keys work together.',
    'Change what a key plays in its menu, or choose Shuffle. Pulses can wait for the beat. Press ` or Esc to stop. Exports leave out what you play, unless you record it.'
  ],'Play from the keyboard'],
  ['Record a performance as a loop','record take loop mouse keys pointer slider perform export video capture',[
    'Set up what you want to play: the keys, any of the options under Mouse over the image, or a layer setup such as Parallax. With nothing set up, the keys are turned on for you.',
    'Press Shift+` or choose Look → Record what you play. It starts with your first key or move, follows one whole loop, and stops by itself.',
    'The recording repeats without a jump and shows in exports and links. Record more to add to it, or clear one movement with ×. Undo takes back the last recording. Output effects are not recorded.'
  ],'Record what you play'],
  ['Animate with the mouse','drag touch interaction x y pointer move position place text lettering',[
    'Select the layer you want to move, then open Look → Mouse over the image.',
    'Press D, or choose Move, and drag to put the form where you want it. Press D again for its other options, such as Turn, Centre or X–Y, which plays two sliders. Shift+D goes back.',
    'Turn on More options for up to ten, with further pairs of this form’s own sliders.',
    'Hold Shift for fine adjustments. Position X and Y are also sliders, next to Zoom.'
  ],'Mouse over the image'],
  ['Make a layer react to music','audio file mic bass pulse beat sound',[
    'Select a layer and open Look → Motion. Choose Audio file or Microphone. For a microphone, allow access in the browser.',
    'Choose add a bass pulse to drive zoom and brightness, or pick an Audio wave on a transform. Adjust the amount while listening.',
    'While sound is on, a bar above Play has Sensitivity. Raise it if the picture barely moves, or lower it if every sound sets it off. It covers beats too, and exports with Bake file motion.',
    'With an audio file, the same bar shows where you are in the song. Drag it to jump to another part.',
    'Stop releases the input. Save project keeps the motion settings but does not embed the audio file.'
  ],'Motion',['Motion','Motion','#audioGain','#audioScrub','#auStop']],
  ['Play looks one after another','timeline sequence playlist saved clips tracks transitions lanes arrange',[
    'Open Timeline in the top bar and choose + Add current look. Load another look and add it too: each goes after the last, two loops long. Drag a clip\'s end to change how long it plays.',
    'Drag a clip over the one before it to make a transition, as long as the overlap. Pick a higher lane to lay looks over one another. Press ▶ to play.',
    'Saved… keeps the timeline under a name. The ? button explains editing in detail.'
  ],'#tlBtn',['#tlBtn','#tlBtn','#tlSavedB']],
  ['Queue a scene on the beat','stage cue live midi clock sync tap tempo bpm downbeat projector bar transition preview',[
    'In Live → Stage, add at least two looks. Choose Manual under Switch. Click a slot or fire a mapped MIDI pad to see the private preview. Take now switches immediately. Cancel leaves the output alone.',
    'Choose Next beat or Next bar. Type the BPM or press Tap (P) along with the music, three times or more. Press Downbeat now (Shift P) on the first beat of a four-beat bar. The countdown uses this clock. A scene still loading waits for another boundary.',
    'Set the transition and seconds beside the destination slot. Right-click a slot, Take now or Cancel to learn a MIDI pad. Next loop follows the playing visual loop instead of BPM.',
    'To follow DJ software or a drum machine, open the Live section of the Live tab, press Connect MIDI and pick it under Clock from. If its clock stops, the last tempo carries on.'
  ],'Stage',['#cueTiming','#cueTiming','Stage','Live']],
  ['Record and replay Stage changes','live performance set take timing replay save audio',[
    'Open Live → Stage → Record scene changes. Start with a settled look, then press Record. Fire slots in order. The take logs completed switches and their timing, including the starting scene.',
    'Press Stop recording, then Replay. Firing a slot interrupts replay. Live input, knob moves and microphone audio are not recorded.',
    'Use Save take for a separate JSON file. Load take restores those scene snapshots even if you have changed the slots. Choose Replay to run it.'
  ],'#takeControls',['#takeControls','#takeReplay','#takeSave']],
  ['Run your own video through the effects','video clip footage movie film mp4 mov webm import datamosh glitch layer trim speed green screen chroma key',[
    'Drop a video file on the page, or press Add a video file in Layers. It becomes a layer under any effects already on top. MP4 with H.264 works in every browser. The clip stays on your computer and plays without sound.',
    'In the Look tab, From and To pick the part to use. At its own speed plays it as filmed. In step with the loop fits it to the loop, so an export repeats without a jump.',
    'Add an effect above it in Layers, such as Datamosh smear or Pattern ink, or open the Live tab and put one over everything. Image cut-out, Picture dust, Neon crossing and Hoarding can also show the clip: select the layer first, then drop the file.'
  ],'Layers',['#lyVideo','Look','#lyAdd'],'Your video, datamoshed'],
  ['Put effects over everything','output effects stack kaleidoscope trails glitch live perform vj hold bypass midi',[
    'Open Output effects in the Live tab. Pick one under + Add effect. It covers whatever is playing, one look or many layers, and stays when the look changes.',
    'Add more, up to eight. They apply from top to bottom, and the arrows change the order. Turn each one on or off with its switch or Alt+1 to Alt+8. Hold flips one only while you press it. Amount blends it with the clean picture.',
    'Bypass all, or Alt+0, shows the clean picture. Flyer type stays on top unless you turn on Affect the flyer type too. Exports include the effects unless you untick them in the export dialog. Copy to layers keeps them in the look itself.'
  ],'Output effects',['#fxAdd','Output effects','Output effects']],
  ['Perform full screen','vj projector live clean output stage',[
    'Open the Live tab. Prepare Stage slots before the show if you want to switch looks.',
    'Press F outside a text field to show clean output. There, B fades to black and B restores the image.',
    'Press Escape to leave full screen and return to the editor.'
  ],'#liveBtn',['Stage','#liveBtn','#liveBtn']],
  ['Save a project or export an animation','download render video mp4 gif png frames backup hap vj resolume transparent alpha',[
    'Choose File → Save project for editable work. Use File → Open project to restore the downloaded JSON, including the layer groups.',
    'Choose Save image for the current frame. For motion, open Export… and choose a format, size and frame rate. Start with a small preview.',
    'For Resolume and other VJ apps, choose HAP. Set the form’s Background to Transparent first to lay it over other clips.',
    'Check the downloaded loop at its start and end before rendering a larger version.'
  ],'#expBtn',['#saveProject','#expBtn','#expBtn']],
  ['Install the app and use it offline','offline internet connection wifi venue install desktop dock home screen phone pwa download',[
    'Open the live site once with a connection and leave it for a minute. It keeps a copy of itself and every font. File says Works offline when it is done.',
    'Choose File → Install app… for its own window and icon. Where the browser has its own way to install, the steps appear there. On an iPhone, an iPad and in Safari the app starts with an empty library, so save yours first and load it in the app.',
    'With a connection, the app opens the newest version. Without one, it opens the copy it kept. Your library stays in the browser, so save it to a file now and then.'
  ],'#installApp',['#installApp','#installApp','#libSave']],
  ['Save a four-format proof sheet','contact sheet compare crop aspect ratios flyer margins PNG',[
    'Pause on the frame you want to compare. Open View → Finish and proofs and scroll to Frame proofs.',
    'Choose Preview four formats. Check the flyer margins and click a proof to use that shape. Previewing restarts feedback trails.',
    'Choose Save sheet PNG to download the displayed stills together. If you changed your design, preview again before saving.'
  ],'#studioTools',['#studioTools','#previewProofs','#saveProofs']],
  ['Fit one look to every format','focal point subject crop aspect ratio portrait landscape square layout override only in 16:9 9:16',[
    'Pick the format you designed in. Under Layers, expand Format layout and turn on Keep a focal point in every format. Drag the ring onto your subject.',
    'Switch format. The picture shifts so the subject keeps its place. To adjust one layer further, select it and turn on Only in that format, then change its scale and offsets or hide it.',
    'Open View → Finish and proofs and choose Preview four formats to compare them. The other formats keep their own layout.'
  ],'Layers',['#formatLayout','#formatLayout','#previewProofs']],
  ['Make a two-act poster','double bill lineup marquee type studies flyer ampersand',[
    'Open Double bill. Select Billing strip under Layers, then switch to Look.',
    'Under Text → Words, replace DOUBLE BILL with two names separated by a slash. Add a slash at the end so the last name stays separate when the line repeats.',
    'Return to Layers and select Halftone ampersand. Switch to Look → Text and try a single initial in place of the ampersand. The billing strip keeps scrolling independently.'
  ],'Text',['Layers','#tStr','Layers'],'Double bill'],
  ['Try fonts across matching layers','type typography style words headline lettering echo press',[
    'Open Echo press and select Vermilion plate under Layers. Switch to Look and open Text → Words.',
    'Check Edit matching type together. The list names the other plates that will change. Replace ECHO with your headline.',
    'Try Syne for wide lettering, Fraunces for rounded serifs or Silkscreen for pixels. Use the arrows beside Font to step through the styles. Uncheck the box to edit just one plate.'
  ],'Text',['Layers','#tTogether','#tFont'],'Echo press'],
  ['Name and duplicate layers','copy clone rename offset ink poster echo press',[
    'Open Echo press. Select Vermilion plate in Layers, type Red ink below the stack and press Enter. Clear the field and press Enter to restore the visualizer name.',
    'Choose Duplicate. Red ink copy appears directly above Red ink and is selected. It shares the motion track, so the two impressions initially line up.',
    'Change the copy’s palette and horizontal offset to reveal a fourth ink. Toggle the copy off and on to compare it with the original poster.'
  ],'Layers',['#layerLabel','#layerDuplicate','Layers'],'Echo press']
];
// @reference-end
const helpSearch=document.getElementById('helpSearch');
function focusGuideControl(el){
  el.focus({preventScroll:true});
  el.classList.add('guideFocus');
  el.addEventListener('blur',()=>el.classList.remove('guideFocus'),{once:true});
  el.scrollIntoView({block:'center',inline:'nearest'});
}
function guideDestination(target){
  if(!helpEl.hidden) setHelp(false);
  if(liveOn) setLive(false);
  if(target==='#exRecipe'){
    exShow('Choose a recipe to generate nine editable variations.');
    focusGuideControl(document.getElementById('exRecipe'));
    return true;
  }
  if(overviewOn) setOverview(false);
  if(/^#(preview|save)Proofs$/.test(target) && !document.getElementById('studioDrawer')) studioEl('studioTools').click();
  const bySection=title=>[...panel.querySelectorAll('details[data-title]')].find(d=>d.dataset.title===title);
  const byTarget=()=>target.startsWith('#') ? document.getElementById(target.slice(1)) : bySection(target);
  const tab=byTarget()?.closest('details[data-tab]')?.dataset.tab;
  if(tab){
    setTab(tab);
    if(window.innerWidth<=980 && !document.body.classList.contains('hideBrowser')) studioEl('browse').click();
  }
  // Switching to Layers rebuilds the character controls, so resolve again.
  const dest=byTarget();
  if(dest?.closest('.adv') && !SETTINGS.allControls) setAllControls(true);
  if(!dest || dest.closest('[hidden]') || dest.disabled) return false;
  for(let el=dest;el;el=el.parentElement) if(el.tagName==='DETAILS') el.open=true;
  syncCollapseBtn();
  const focus=dest.querySelector('summary') || dest;
  focusGuideControl(focus);
  return true;
}

// Live outside the rebuilt settings panel so a scene change keeps the current step.
const walk=document.getElementById('walkthrough');
const walkEl=id=>walk.querySelector('#walk'+id);
let lesson=null, stepIndex=0;
function showStep(){
  const {title,steps,scene}=lesson;
  walkEl('Title').textContent=title;
  walkEl('Count').textContent=(stepIndex+1)+' / '+steps.length;
  walkEl('Step').textContent=steps[stepIndex];
  walkEl('Back').disabled=stepIndex===0;
  walkEl('Next').textContent=stepIndex===steps.length-1?'Done':'Next';
  walkEl('Example').hidden=!scene || stepIndex!==0;
  walkEl('Example').textContent=scene?'Find '+scene:'';
  walkEl('Show').textContent='Show control';
  walk.scrollTop=0;
}
function startLesson(title,steps,target,destinations,scene){
  setHelp(false);
  if(liveOn) setLive(false);
  lesson={title,steps,target,destinations,scene};
  stepIndex=0;
  walk.hidden=false;
  walkEl('Body').hidden=false;
  walkEl('Fold').setAttribute('aria-expanded','true');
  showStep();
  walkEl('Show').focus({preventScroll:true});
}
function closeLesson(){
  walk.hidden=true;
  lesson=null;
  document.getElementById('studioHelp').focus({preventScroll:true});
}
walkEl('Close').onclick=closeLesson;
walkEl('Fold').onclick=()=>{
  const body=walkEl('Body');
  body.hidden=!body.hidden;
  walkEl('Fold').setAttribute('aria-expanded',String(!body.hidden));
};
walkEl('Back').onclick=()=>{
  if(stepIndex>0) stepIndex--;
  showStep();
  if(!stepIndex) walkEl('Next').focus({preventScroll:true});
};
walkEl('Next').onclick=()=>{
  if(stepIndex+1===lesson.steps.length) return closeLesson();
  stepIndex++;
  showStep();
};
walkEl('Show').onclick=()=>{
  const target=lesson.destinations[stepIndex] || lesson.target;
  if(guideDestination(target)) return;
  // A control can be absent until the user selects a compatible layer.
  const [fallback,note]=({
    '#tlSavedB':['#tlBtn','Open Timeline first'],
    '#auStop':['Motion','Start audio first'],
    '#audioGain':['Motion','Start audio first'],
    '#audioScrub':['Motion','Play an audio file first'],
    '#revealPad':['Character builder','Open the pad first'],
    '#playReveal':['Character builder','Record a drag first'],
    '#installApp':['#fileMenu','Only on the live site'],
    '#loopSeconds':['#tlBtn','Stop the timeline first'],
    'Text':['Layers','Select a text layer'],
    '#previewField':['Layers','Select a layer with a displacement map'],
    '#steerSource':['Layers','Select the layer to steer'],
    '#matteSource':['Layers','Select the texture layer']
  })[target] || ['Layers','Check the current layer'];
  guideDestination(fallback);
  walkEl('Show').textContent=note;
};
walkEl('Example').onclick=()=>{
  if(overviewOn) setOverview(false);
  showBrowse('scenes');
  const index=SCENE_DEFS.findIndex(s=>s.name===lesson.scene);
  const find=()=>document.querySelector('#scGroups .bank button[data-i="'+index+'"]');
  if(!find()){
    const field=document.getElementById('scFilter');
    field.value=''; field.oninput();
    if(!find()){ field.value=lesson.scene; field.oninput(); }   // its set may be off: a search looks through every scene
  }
  const button=find();
  if(!button) return;
  button.closest('details').open=true;
  focusGuideControl(button);
};
function filterGuides(){
  if(helpEl.classList.contains('keysOnly')){
    const query=helpSearch.value.trim().toLowerCase();
    let found=false;
    for(const group of helpEl.querySelectorAll('.hgrid section')){
      const title=group.querySelector('h3').textContent.toLowerCase();
      for(const row of group.querySelectorAll('.hk')){
        row.hidden=!shortcutMatches(row.firstChild.textContent,title+' '+row.lastChild.textContent,query);
      }
      group.hidden=!group.querySelector('.hk:not([hidden])');
      if(!group.hidden) found=true;
    }
    document.getElementById('noGuides').hidden=found;
    helpEl.querySelector('.helpTopics').scrollTop=0;
    return;
  }
  const words=helpSearch.value.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w && !['how','do','i','the','a','to','my'].includes(w));
  let count=0;
  for(const d of helpEl.querySelectorAll('.helpTopics>details')){
    const text=(d.textContent+' '+(d.dataset.keywords||'')).toLowerCase();
    d.hidden=!words.every(word=>text.includes(word));
    if(!d.hidden) count++;
  }
  document.getElementById('noGuides').hidden=!!count;
  helpEl.querySelector('.helpTopics').scrollTop=0;
}
function buildGuides(shortcuts){
  const topics=helpEl.querySelector('.helpTopics');
  if(!topics.querySelector('.howTo')){
    for(const [title,keywords,steps,target,destinations=[],scene] of HOW_TO){
      const d=document.createElement('details');
      d.className='howTo'; d.dataset.keywords=keywords;
      d.innerHTML='<summary>'+esc(title)+'</summary><ol>'+steps.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>';
      if(target){
        const b=document.createElement('button');
        b.textContent=target.startsWith('#') ? 'Show control' : 'Go to '+target;
        b.onclick=()=>guideDestination(target);
        const follow=document.createElement('button');
        follow.textContent='Follow along';
        follow.className='followGuide';
        follow.onclick=()=>startLesson(title,steps,target,destinations,scene);
        d.append(b,follow);
      }
      topics.insertBefore(d,document.getElementById('shortcutGuide'));
    }
  }
  for(const d of topics.querySelectorAll('details')) d.open=d.id===(shortcuts?'shortcutGuide':'helpOverview');
  const keys=document.getElementById('shortcutGuide');
  keys.hidden=false;
  document.getElementById('noGuides').textContent=shortcuts ? 'No matching shortcuts.' : 'No matching guides. Try “layers”, “tempo” or “export”.';
  helpSearch.value='';
  filterGuides();
  if(shortcuts) document.getElementById('shortcutGuide').scrollIntoView({block:'start'});
}
helpSearch.oninput=filterGuides;
document.getElementById('studioHelp').onclick=()=>setHelp(true);
document.getElementById('timelineGuide').onclick=()=>{ setHelp(false); tlHelp(true); };
