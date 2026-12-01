function alertBox(msg){ errBox.style.display='block'; errBox.textContent=msg; setTimeout(()=>errBox.style.display='none', 4000); }

window.addEventListener('keydown', e=>{
  if(!expEl.hidden){ if(e.key==='Escape' && !exportJob) expEl.hidden = true; return; }
  if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type!=='range' && document.activeElement.type!=='checkbox') return;
  // Space and Enter belong to the focused control (buttons, checkboxes, list items, section headers)
  const ae = document.activeElement;
  if((e.code === 'Space' || e.key === 'Enter') && ae && ae !== document.body && ae.matches('button, summary, a, [role=button], input[type=checkbox]')) return;
  if(e.key === 'Escape' && overviewOn){ setOverview(false); return; }
  if(e.ctrlKey || e.metaKey){
    const k = e.key.toLowerCase();
    if(k === 'z'){ e.preventDefault(); histGo(e.shiftKey ? 1 : -1); }
    else if(k === 'y'){ e.preventDefault(); histGo(1); }
    return;   // leave every other browser shortcut alone (Ctrl+S used to save a PNG too)
  }
  if(e.altKey) return;
  if(e.code==='Space'){ e.preventDefault(); setPlaying(!playing); }
  else if(e.key==='r'||e.key==='R') randomise();
  else if(e.key==='s'||e.key==='S') savePNG();
  else if(e.key==='o'||e.key==='O') setOverview(!overviewOn);
  else if(e.key==='e'||e.key==='E') openExport();
  else if(e.shiftKey && /^Digit[0-9]$/.test(e.code)){ const d = +e.code.slice(5); loadMotion(d === 0 ? 9 : d - 1); }
  else if(e.key === '}' || e.key === '{'){ const n = motionList(S.scene).length; if(n) loadMotion(((S.mo.set|0) + (e.key === '}' ? 1 : n - 1)) % n); }
  else if(e.key === 't' || e.key === 'T') setMotionOn(!S.mo.on);
  else if((e.key === 'l' || e.key === 'L') && layered()){ const n = LAYERS.length; setActiveLayer((ACTIVE + (e.shiftKey ? n - 1 : 1)) % n); }
  else if(/^[0-9]$/.test(e.key)){ loadBank(e.key === '0' ? 9 : +e.key - 1); }
  else if(e.key === ']'){ const n = bankList(S.scene).length; loadBank(((S.bank|0) + 1) % n); }
  else if(e.key === '['){ const n = bankList(S.scene).length; loadBank(((S.bank|0) - 1 + n) % n); }
  else if(e.key==='m'||e.key==='M'){ SETTINGS.morph = !SETTINGS.morph; saveSettings(); if(!SETTINGS.morph) cancelMorph(); const t = document.getElementById('morphTog'); if(t) t.checked = SETTINGS.morph; }
  else if((e.key==='ArrowRight' || e.key==='ArrowLeft') && document.activeElement.type !== 'range'){
    const i = VIS_ORDER.indexOf(S.scene), n = VIS_ORDER.length;
    selectVisualizer(VIS_ORDER[(i + (e.key==='ArrowRight' ? 1 : n - 1)) % n]);
  }
});

