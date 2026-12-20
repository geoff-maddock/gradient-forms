// Each guide has a question, search synonyms, steps and an optional destination.
// Panel destinations are section titles. Prefix a control ID with # to focus it.
const HOW_TO=[
  ['Change the loop length','speed duration seconds bpm tempo bars timing',[
    'Enter 2 to 60 seconds in Loop beside Play. Press Enter to apply or Escape to cancel. Try ½ for half the duration or 2× for twice the duration. Look → Timing & output edits the same loop.',
    'For music, open Tempo beside playback. Enter BPM and Bars, then choose Set loop. Four bars at 120 BPM give eight seconds.',
    'For a faster foreground, select an upper layer in Layers. Set Loops per main loop to 2. The background still plays once.'
  ],'Timing & output'],
  ['Build a layered scene','compose background blend opacity abstract overlay',[
    'Start with a scene such as Phase loom. Choose Compose to see the stack. Layer 1 is the background. The top row draws last.',
    'Use the Add a layer search below the stack to add a visualizer. Selecting one from Browse replaces the selected layer instead.',
    'Select the new row. Try Screen for bright lines over a dark base, then lower Opacity. Toggle its checkbox to compare. Drag the thumbnail to reorder.'
  ],'Layers'],
  ['Move layers together','shared motion animation parallax track depth',[
    'Open Tidal observatory and select the fourth layer. Expand Shared motion under Layers. Use the checkboxes to add or remove layers from the track.',
    'Change Horizontal travel, Vertical travel, Zoom swing or Rotation for the whole track. Set Cycles per loop to repeat the movement.',
    'Set a low Strength for distant layers and a higher one for foreground shapes. Change Phase offset to stagger the motion. For a separate movement, select a layer and choose + New motion track.'
  ],'#sharedMotion'],
  ['Reuse layers in another scene','groups save copy paste import marquee typography',[
    'In Layers → Reusable layers, expand Save layers as a group. Check the layers you want, give the group a name and choose Save group.',
    'Load a different scene. Select your group under Reusable layers and choose Insert on top or Above selected. Try the Marquee & marks starter for scrolling type.',
    'Each insertion is an independent copy. Undo removes the insertion. Use Save project to keep your groups between sessions.'
  ],'#layerGroups'],
  ['Fill moving type with a texture','animated matte mask silhouette alpha luminance',[
    'Open Liquid type. In Layers, select layer 3, then expand Animated matte below the blend menu. The scrolling type on layer 2 reveals the texture on layer 3.',
    'Choose Alpha for transparent shapes or Luminance for bright areas. Try Invert matte and Edge softness. Uncheck the source layer to hide the original artwork while keeping its matte.',
    'Edit the hidden Type marquee layer under Look → Text. When saving a reusable group, include both layers. Try Night vessel for the same effect with a hooded silhouette.'
  ],'Layers'],
  ['Make an animated poster','type typography title text flyer design',[
    'Load Phase loom, choose Compose and expand Reusable layers. Select Starter · Marquee & marks and choose Insert on top.',
    'Select Type marquee in the layer stack. In Look → Text, replace the words. In Form & motion, adjust Scroll to set how many words pass per loop.',
    'Return to Layers and change Mask size to widen the type strip. Toggle Registration marks to compare a clean poster with a print-style frame.'
  ],'#layerGroups'],
  ['Create a split screen','panels diptych grid collage',[
    'Start with a single visualizer. In Layers, choose a gap first, then open Panels and select Side by side. The studio adds another preset for the second panel.',
    'Choose a layer row, then use Browse to swap its visualizer. Repeat for the other panel.',
    'Try Grid of four for a contact sheet. Undo restores the earlier layout. Off removes the panel masks but keeps the layers.'
  ],'#lyPanels'],
  ['Record a hood transformation','character gesture reveal jaw pad animate',[
    'Open The silk butcher. In Layers choose Edit character, expand Transformation and choose Open transformation pad.',
    'Choose Record drag. Drag right to reveal the face and up to extend the jaw. Release to play the gesture in a loop.',
    'Choose Stop loop to pose the figure manually. Play loop resumes the recording. Save project keeps the gesture.'
  ],'Character builder'],
  ['Place or remove a character','figure hood wings subject art',[
    'Start with Signal pilgrim, or choose Character builder in Layers and select a portrait to add a figure.',
    'In Layers, choose Left accent, Centre or Right accent under Place character. Try a different portrait to keep that placement.',
    'Choose Remove character to leave the other visuals in place. Unlock the character parts first. At least one other visualizer must remain.'
  ],'Layers'],
  ['Animate with the mouse','drag touch interaction x y pointer',[
    'Select the layer you want to move, then open Look → Mouse over the image.',
    'Use Drag to move or turn the visualizer. In X–Y mode, assign a different parameter to each axis and move across the canvas.',
    'Hold Shift for fine adjustments. Press D outside a text field to cycle mouse modes.'
  ],'Mouse over the image'],
  ['Make a layer react to music','audio file mic bass pulse beat sound',[
    'Select a layer and open Look → Motion. Choose Audio file or Microphone. For a microphone, allow access in the browser.',
    'Choose add a bass pulse to drive zoom and brightness, or pick an Audio wave on a transform. Adjust the amount while listening.',
    'Stop releases the input. Save project keeps the motion settings but does not embed the audio file.'
  ],'Motion'],
  ['Sequence looks or edit a timeline','clips tracks transitions lanes arrange',[
    'For a playlist, open Sequence and choose + Add current look. Load another look and repeat. Each step lasts its Loop seconds multiplied by its loop count.',
    'For overlapping visuals, open Timeline beside playback. Select a lane, position the playhead and choose + Add current look. Higher lanes draw over lower ones.',
    'Use the ? button in Timeline for detailed editing instructions.'
  ],'Sequence'],
  ['Perform full screen','vj projector live clean output stage',[
    'Choose Perform to reach the Live tab. Prepare Stage slots before the show if you want to switch looks.',
    'Press F outside a text field to show clean output. In Live, B fades to black and B restores the image.',
    'Press Escape to leave Live and return to the editor.'
  ],'#liveBtn'],
  ['Save a project or export an animation','download render video mp4 gif png frames backup',[
    'Choose Save project for editable work. Use Open project to restore the downloaded JSON, including the layer groups.',
    'Choose PNG for the current frame. For motion, open Export… and choose a format, size and frame rate. Start with a small preview.',
    'Check the downloaded loop at its start and end before rendering a larger version.'
  ],'#expBtn']
];
const helpSearch=document.getElementById('helpSearch');
function guideDestination(target){
  setHelp(false);
  if(liveOn) setLive(false);
  if(overviewOn) setOverview(false);
  if(['Layers','Character builder','#layerGroups','#lyPanels','#sharedMotion'].includes(target)) workspace('compose');
  else if(!target.startsWith('#')){
    setTab(tabOf(target));
    if(window.innerWidth<=980 && !document.body.classList.contains('hideBrowser')) studioEl('browse').click();
  }
  const dest=target.startsWith('#') ? document.getElementById(target.slice(1)) :
    [...panel.querySelectorAll('details[data-title]')].find(d=>d.dataset.title===target);
  if(!dest) return;
  for(let el=dest;el;el=el.parentElement) if(el.tagName==='DETAILS') el.open=true;
  syncCollapseBtn();
  const focus=dest.querySelector('summary') || dest;
  focus.focus({preventScroll:true});
  focus.scrollIntoView({block:'center',inline:'nearest'});
}
function filterGuides(){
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
    for(const [title,keywords,steps,target] of HOW_TO){
      const d=document.createElement('details');
      d.className='howTo'; d.dataset.keywords=keywords;
      d.innerHTML='<summary>'+esc(title)+'</summary><ol>'+steps.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>';
      if(target){
        const b=document.createElement('button');
        b.textContent=target.startsWith('#') ? 'Show control' : 'Go to '+target;
        b.onclick=()=>guideDestination(target);
        d.appendChild(b);
      }
      topics.insertBefore(d,document.getElementById('shortcutGuide'));
    }
  }
  for(const d of topics.querySelectorAll('details')) d.open=d.id===(shortcuts?'shortcutGuide':'helpOverview');
  helpSearch.value='';
  filterGuides();
  if(shortcuts) document.getElementById('shortcutGuide').scrollIntoView({block:'start'});
}
helpSearch.oninput=filterGuides;
document.getElementById('studioHelp').onclick=()=>setHelp(true);
document.getElementById('timelineGuide').onclick=()=>{ setHelp(false); tlHelp(true); };
