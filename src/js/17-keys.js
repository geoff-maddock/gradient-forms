/* every shortcut, grouped: the help overlay (? or the sidebar button) is built from this list */
// @reference-start
const K = (...keys) => keys.map(k => `<kbd>${k}</kbd>`).join(' ');   // fixed text only, no user input
const SHORTCUTS = [
  ['Playback', [[K('Space'), 'Play / pause'], [K('O'), 'Overview: visualizers, presets, combinations or scenes'], [K('F'), 'Clean output (live): panels hidden, fullscreen'], [K('Esc'), 'Close Overview, a dialog or clean output']]],
  ['Visualizers & presets', [[K('←', '→'), 'Previous / next visualizer'], [K('/'), 'Search visualizers and presets'], [K('1') + ' – ' + K('0'), 'Load preset 1–10'], [K('[', ']'), 'Previous / next preset'], [K('M'), 'Morph between presets on / off'], [K('R'), 'Randomise (see "Randomise keeps")'], [K('⇧R'), 'Randomise every unlocked layer (lock layers with 🔓)']]],
  ['Motion', [[K('T'), 'Motion on / off'], [K('⇧1') + ' – ' + K('⇧0'), 'Motion set 1–10 when available'], [K('{', '}'), 'Previous / next motion set']]],
  ['Layers', [[K('L'), 'Edit the next layer'], [K('⇧L'), 'Edit the previous layer'], [K(',', '.'), 'Previous / next scene (the Layers tab\'s list, as filtered)']]],
  ['Keyboard play', [[K('`'), 'Play from the keyboard on / off'], [K('Q') + ' – ' + K('O'), 'While playing: push a slider up'], [K('A') + ' – ' + K('L'), 'While playing: push it down'], [K('Z') + ' – ' + K('M'), 'While playing: pulse a layer'], [K('⇧') + ' letter', 'While playing: the letter\'s usual shortcut'], [K('⇧`'), 'Record what you play as a loop / cancel']]],
  ['Tempo', [[K('P'), 'Tap the tempo: three taps or more'], [K('⇧P'), 'Downbeat: this is beat one']]],
  ['Stage', [[K('B'),'Fade to black or restore in Stage / Live'], [K('G'), 'Stage mode on / off (Live tab)'], [K('1') + ' – ' + K('0'), 'In stage mode: fire slot 1–10'], [K('⇧1') + ' – ' + K('⇧0'), 'In stage mode: fire slot 11–20'], [K('[', ']') + ' or ' + K('←', '→'), 'In stage mode: previous / next slot']]],
  ['Output effects', [[K('Alt/⌥') + ' ' + K('1') + ' – ' + K('8'), 'Switch an output effect on / off'], [K('Alt/⌥') + ' ' + K('0'), 'Bypass them all, or bring them back']]],
  ['Edit', [[K('D'), 'Mouse over the image: off · drag · X–Y'], [K('⇧') + ' drag / scroll', 'Fine control (mouse mode)'], [K('Alt/⌥') + ' drag / scroll', 'Use the other mouse mode for that drag'], [K('Ctrl') + ' scroll', 'Zoom (mouse mode), like a trackpad pinch'], [K('Ctrl/⌘ Z'), 'Undo'], [K('Ctrl/⌘ ⇧Z') + ' or ' + K('Ctrl Y'), 'Redo'], ['Double-click a slider', 'Reset it to the preset']]],
  ['Save & export', [[K('S'), 'Save a PNG'], [K('E'), 'Export video, GIF or PNG frames']]],
  ['Timeline', [[K('Delete')+' / '+K('Backspace'), 'Remove selected clip with timeline focused'],[K('I')+' / '+K('O'), 'Mark In / Out for a partial export, with timeline focused'],[K('X'), 'Clear the In and Out markers, with timeline focused'],[K('Esc'),'Leave lane, then deselect clip']]],
  ['Help', [[K('K'),'Toggle shortcut reference'],[K('?'), 'Open help and guides']]],
];
// A single key should find its binding, not every description containing that letter.
function shortcutMatches(keys,description,query){
  const q=query.toLowerCase().trim().replace(/\s*\+\s*/g,' ');
  const k=keys.toLowerCase().replaceAll('⇧','shift ').replaceAll('ctrl/⌘','ctrl');
  if(/^\d$/.test(q)) return k.includes('1 – 0');
  if(q.length===1) return k.split(/\s+/).includes(q);
  if(/^shift \d$/.test(q)) return k.includes('shift 1 – shift 0');
  if(/^shift .$/.test(q)) return k.includes(q);
  return q.replace(/^(cmd|command|⌘) /,'ctrl ').split(/\s+/).every(term=>
    (k+' '+description.toLowerCase()).includes(term));
}
// @reference-end
const helpEl = document.getElementById('help');
function buildHelp(){
  helpEl.querySelector('.hgrid').innerHTML = SHORTCUTS.map(([g, items])=>`<section><h3>${esc(g)}</h3>${items.map(([k, d])=>`<div class="hk"><span>${k}</span><span>${esc(d)}</span></div>`).join('')}</section>`).join('');
}
let helpReturn;
function setHelp(v,shortcuts=false){
  if(v && helpEl.hidden) helpReturn = document.activeElement;
  helpEl.hidden = !v; modalFocus(helpEl, v);
  if(v){
    helpEl.classList.toggle('keysOnly',shortcuts);
    document.getElementById('helpKeys').setAttribute('aria-pressed',String(shortcuts));
    document.getElementById('helpGuides').setAttribute('aria-pressed',String(!shortcuts));
    document.getElementById('keyContext').textContent=stageMode ?
      'Stage is on. Number keys fire slots and arrows step through them. Press G in the editor to leave Stage.' :
      'Number keys load presets. Shortcuts pause while you type. A focused slider keeps its arrow keys. ⇧ means Shift.';
    helpSearch.placeholder=shortcuts ? 'Find a key or action' : 'Search help, e.g. loop length or audio';
    buildHelp();
    buildGuides(shortcuts);
    const focus=shortcuts ? document.getElementById('helpKeys') : helpSearch;
    focus.focus({preventScroll:true});
  }
  else { const b=helpReturn?.isConnected ? helpReturn : document.getElementById('helpBtn'); b?.focus(); }
}
for(const id of ['helpBtn','quickKeys','helpKeys']) document.getElementById(id).onclick=()=>setHelp(true,true);
document.getElementById('helpGuides').onclick=()=>setHelp(true);
// The downloaded studio runs without a sibling help file.
if(location.protocol==='file:'){
  const link=document.getElementById('helpPage');
  link.onclick=()=>{
    if(link.protocol==='blob:') return;
    const bytes=Uint8Array.from(atob('@@HELP_PAGE@@'),c=>c.charCodeAt(0));
    link.href=URL.createObjectURL(new Blob([bytes],{type:'text/html;charset=utf-8'}));
  };
}
document.getElementById('helpClose').onclick = ()=>setHelp(false);
helpEl.addEventListener('click', e=>{ if(e.target === helpEl) setHelp(false); });
function alertBox(msg){ errBox.style.display='block'; errBox.textContent=msg; setTimeout(()=>errBox.style.display='none', 4000); }

window.addEventListener('keydown', e=>{
  if(document.querySelector('dialog[open]')) return;
  const quickKey=e.key.toLowerCase()==='k' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat;
  if(!helpEl.hidden){ if(e.key === 'Escape' || (quickKey && e.target!==helpSearch) || (e.key === '?' && e.target!==helpSearch)){ e.preventDefault(); setHelp(false); } return; }
  if(!expEl.hidden){ if(e.key==='Escape' && !exportJob) closeExport(); return; }
  if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type!=='range' && document.activeElement.type!=='checkbox') return;
  // Space and Enter belong to the focused control (buttons, checkboxes, list items, section headers)
  const ae = document.activeElement;
  if((e.code === 'Space' || e.key === 'Enter') && ae && ae !== document.body && ae.matches('button, summary, a, [role=button], input[type=checkbox]')) return;
  if(e.key === 'Escape' && headPop){ setHeadPop(null, true); return; }
  if(e.key === 'Escape' && overviewOn){ setOverview(false); return; }
  if(e.key === 'Escape' && liveOn){ setLive(false); return; }
  if(e.key === 'Escape' && typeof tlLane !== 'undefined' && tlLane !== null){ tlFocusLane(null); if(document.activeElement === document.body) tlDock?.focus({preventScroll: true}); return; }
  if(e.ctrlKey || e.metaKey){
    const k = e.key.toLowerCase();
    if(k === 'z'){ e.preventDefault(); histGo(e.shiftKey ? 1 : -1); }
    else if(k === 'y'){ e.preventDefault(); histGo(1); }
    return;   // leave every other browser shortcut alone (Ctrl+S used to save a PNG too)
  }
  if(rackKey(e) || e.altKey) return;   // Output effects (12g-output-rack.js)
  if(e.code === 'Backquote' && e.shiftKey){ e.preventDefault(); if(!e.repeat) perfRun ? perfStop() : perfArm(); return; }
  if(e.key === 'Escape' && perfRun){ perfStop(); return; }
  if(e.code === 'Backquote' && !e.shiftKey){ e.preventDefault(); if(!e.repeat) setKeyPlay(!keyPlayOn); return; }
  if(e.key === 'Escape' && keyPlayOn){ setKeyPlay(false); return; }
  if(keyPlayDown(e)) return;   // keyboard play has the letters while it is on
  if(quickKey){ e.preventDefault(); setHelp(true,true); return; }
  if(e.key === '?'){ e.preventDefault(); setHelp(true); return; }
  if(e.key === '/'){ e.preventDefault(); const b = document.getElementById('visSearch'); if(b && !b.offsetParent && !liveOn) studioEl('browse').click(); if(b && b.offsetParent){ b.focus(); b.select(); } return; }
  if(e.key.toLowerCase()==='b' && (stageMode || liveOn) && !e.repeat){ toggleBlackout(); return; }
  if(e.key === 'p' || e.key === 'P'){ if(!e.repeat) (e.shiftKey ? tempoDownbeat : tempoTap)(e.timeStamp); return; }
  if(e.key === 'g' || e.key === 'G'){ setStageMode(!stageMode); return; }
  if(stageMode && !(e.key.startsWith('Arrow') && document.activeElement.type === 'range')){   // a focused slider keeps its arrow keys
    const a = stageKey(e);
    if(a){ e.preventDefault(); if('fire' in a) stageFire(a.fire); else stageStep(a.step); return; }
  }
  if(e.code==='Space'){ e.preventDefault(); setPlaying(!playing); }
  else if(e.key==='r'||e.key==='R'){ if(e.shiftKey) randomiseAll(); else randomise(); }
  else if(e.key==='s'||e.key==='S') savePNG();
  else if(e.key==='o'||e.key==='O') setOverview(!overviewOn);
  else if(e.key==='f'||e.key==='F') setLive(!liveOn);
  else if(e.key==='e'||e.key==='E') openExport();
  else if(e.shiftKey && /^Digit[0-9]$/.test(e.code)){ const d = +e.code.slice(5); loadMotion(d === 0 ? 9 : d - 1); }
  else if(e.key === '}' || e.key === '{'){ const n = motionList(S.scene).length; if(n) loadMotion(((S.mo.set|0) + (e.key === '}' ? 1 : n - 1)) % n); }
  else if(e.key === 't' || e.key === 'T') setMotionOn(!S.mo.on);
  else if((e.key === 'l' || e.key === 'L') && layered()){ const n = LAYERS.length; setActiveLayer((ACTIVE + (e.shiftKey ? n - 1 : 1)) % n); }
  else if(e.key === ',' || e.key === '.') stepScene(e.key === '.' ? 1 : -1);   // through the scenes, as Overview's Scenes mode lists them
  else if(/^[0-9]$/.test(e.key)){ loadBank(e.key === '0' ? 9 : +e.key - 1); }
  else if(e.key === ']'){ const n = bankList(S.scene).length; loadBank(((S.bank|0) + 1) % n); }
  else if(e.key === '['){ const n = bankList(S.scene).length; loadBank(((S.bank|0) - 1 + n) % n); }
  else if(e.key==='d'||e.key==='D') setMouseMode(mouseNextMode(SETTINGS.mouseMode));   // 12e-mouse.js
  else if(e.key==='m'||e.key==='M'){ SETTINGS.morph = !SETTINGS.morph; saveSettings(); if(!SETTINGS.morph){ cancelMorph(); cancelXfade(); } buildPanel(); }
  else if((e.key==='ArrowRight' || e.key==='ArrowLeft') && document.activeElement.type !== 'range'){
    const L = PICK_ORDER(), i = L.indexOf(S.scene), n = L.length;
    selectVisualizer(L[(Math.max(i, 0) + (e.key==='ArrowRight' ? 1 : n - 1)) % n]);
  }
});

