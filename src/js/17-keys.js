/* every shortcut, grouped: the help overlay (? or the sidebar button) is built from this list */
const K = (...keys) => keys.map(k => `<kbd>${k}</kbd>`).join(' ');   // fixed text only, no user input
const SHORTCUTS = [
  ['Playback', [[K('Space'), 'Play / pause'], [K('O'), 'Overview: visualizers, presets, combinations or scenes'], [K('F'), 'Clean output (live): panels hidden, fullscreen'], [K('Esc'), 'Close Overview, a dialog or clean output']]],
  ['Visualizers & presets', [[K('←', '→'), 'Previous / next visualizer'], [K('/'), 'Search visualizers and presets'], [K('1') + ' – ' + K('0'), 'Load preset 1–10'], [K('[', ']'), 'Previous / next preset'], [K('M'), 'Morph between presets on / off'], [K('R'), 'Randomise (see "Randomise keeps")'], [K('⇧R'), 'Randomise every unlocked layer (lock layers with 🔓)']]],
  ['Motion', [[K('T'), 'Motion on / off'], [K('⇧1') + ' – ' + K('⇧6'), 'Motion set 1–6'], [K('{', '}'), 'Previous / next motion set']]],
  ['Layers', [[K('L'), 'Edit the next layer'], [K('⇧L'), 'Edit the previous layer'], [K(',', '.'), 'Previous / next scene (the Layers tab\'s list, as filtered)']]],
  ['Stage', [[K('B'),'Fade to black or restore in Stage / Live'], [K('G'), 'Stage mode on / off (Live tab)'], [K('1') + ' – ' + K('0'), 'In stage mode: fire slot 1–10'], [K('⇧1') + ' – ' + K('⇧0'), 'In stage mode: fire slot 11–20'], [K('[', ']') + ' or ' + K('←', '→'), 'In stage mode: previous / next slot']]],
  ['Edit', [[K('D'), 'Mouse over the image: off · drag · X–Y'], [K('⇧') + ' drag / scroll', 'Fine control (mouse mode)'], [K('Alt/⌥') + ' drag / scroll', 'Use the other mouse mode for that drag'], [K('Ctrl') + ' scroll', 'Zoom (mouse mode), like a trackpad pinch'], [K('Ctrl/⌘ Z'), 'Undo'], [K('Ctrl/⌘ ⇧Z') + ' or ' + K('Ctrl Y'), 'Redo'], ['Double-click a slider', 'Reset it to the preset']]],
  ['Save & export', [[K('S'), 'Save a PNG'], [K('E'), 'Export video, GIF or PNG frames']]],
  ['Help', [[K('?'), 'Open help and guides']]],
];
const helpEl = document.getElementById('help');
function buildHelp(){
  helpEl.querySelector('.hgrid').innerHTML = SHORTCUTS.map(([g, items])=>`<section><h3>${esc(g)}</h3>${items.map(([k, d])=>`<div class="hk"><span>${k}</span><span>${esc(d)}</span></div>`).join('')}</section>`).join('');
}
let helpReturn;
function setHelp(v,shortcuts=false){
  if(v) helpReturn = document.activeElement;
  helpEl.hidden = !v; modalFocus(helpEl, v);
  if(v){
    buildHelp();
    buildGuides(shortcuts);
    const focus=shortcuts ? document.querySelector('#shortcutGuide summary') : helpSearch;
    focus.focus({preventScroll:true});
  }
  else { const b=helpReturn?.isConnected ? helpReturn : document.getElementById('helpBtn'); b?.focus(); }
}
document.getElementById('helpBtn').onclick = ()=>setHelp(true,true);
document.getElementById('helpClose').onclick = ()=>setHelp(false);
helpEl.addEventListener('click', e=>{ if(e.target === helpEl) setHelp(false); });
function alertBox(msg){ errBox.style.display='block'; errBox.textContent=msg; setTimeout(()=>errBox.style.display='none', 4000); }

window.addEventListener('keydown', e=>{
  if(document.querySelector('dialog[open]')) return;
  if(!helpEl.hidden){ if(e.key === 'Escape' || (e.key === '?' && e.target!==helpSearch)){ e.preventDefault(); setHelp(false); } return; }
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
  if(e.altKey) return;
  if(e.key === '?'){ e.preventDefault(); setHelp(true); return; }
  if(e.key === '/'){ e.preventDefault(); const b = document.getElementById('visSearch'); if(b && !b.offsetParent && !liveOn) studioEl('browse').click(); if(b && b.offsetParent){ b.focus(); b.select(); } return; }
  if(e.key.toLowerCase()==='b' && (stageMode || liveOn) && !e.repeat){ toggleBlackout(); return; }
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

