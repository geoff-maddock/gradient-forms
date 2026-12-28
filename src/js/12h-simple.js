/* ============================================================================
   Essentials first. A control marked .adv is hidden until All controls is on
   (the button in the top bar). Nothing is switched off by hiding it: the element
   is still built, so MIDI mappings, guides and saved looks keep working. Pass
   `used` when the look already relies on the control, and it is always shown.
   ========================================================================== */
const adv = (el, used) => { if(el) el.classList.toggle('adv', !used); return el; };
// run a builder, then mark whatever it added to box
function advAdded(box, used, build){ const n = box.children.length; build(); [...box.children].slice(n).forEach(el => adv(el, used)); }
function syncAllControls(){
  const on = !!SETTINGS.allControls, b = document.getElementById('allControls');
  document.body.classList.toggle('allControls', on);
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.title = on ? 'Go back to the essential controls' : 'Show the advanced controls too';
}
function setAllControls(on){ SETTINGS.allControls = !!on; saveSettings(); syncAllControls(); setTab(curTab()); }
document.getElementById('allControls').onclick = ()=>setAllControls(!SETTINGS.allControls);
syncAllControls();
// the last line of the panel: where the rest is
function buildMoreControls(){
  const p = document.createElement('p'); p.className = 'hint moreControls';
  p.innerHTML = 'These are the essentials. <button class="linkish">Show all controls</button>';
  p.querySelector('button').onclick = ()=>setAllControls(true);
  panel.appendChild(p);
}

/* File and View: one open at a time, and a click elsewhere, a choice or Escape closes them. A guide's Show control may have just opened one */
const barMenus = [...document.querySelectorAll('.barMenu')];
const closeBarMenus = except => barMenus.forEach(m => { if(m !== except) m.open = false; });
barMenus.forEach(m => m.addEventListener('toggle', ()=>{ if(m.open) closeBarMenus(m); }));
document.addEventListener('click', e => { if(e.target.closest('#walkShow')) return; const m = e.target.closest('.barMenu'); closeBarMenus(m && !e.target.closest('.barMenu button') ? m : null); });
document.addEventListener('keydown', e => {
  const m = e.key === 'Escape' && barMenus.find(m => m.open); if(!m) return;
  e.stopPropagation(); m.open = false; m.querySelector('summary').focus();
}, true);

/* Browse: the forms, or the scenes (09-layers.js fills #scenePick) */
function setBrowse(which){
  const scenes = which === 'scenes'; SETTINGS.browse = scenes ? 'scenes' : 'forms'; saveSettings(); syncBrowse();
}
function syncBrowse(){
  const scenes = SETTINGS.browse === 'scenes';
  document.getElementById('presets').hidden = scenes; document.getElementById('scenePick').hidden = !scenes;
  document.querySelectorAll('#browseTabs button').forEach(b => { const on = (b.dataset.b === 'scenes') === scenes; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
}
// open the Browse column on one of its lists
function showBrowse(which){
  document.body.classList.remove('hideBrowser'); document.getElementById('browse').setAttribute('aria-expanded', 'true');
  setBrowse(which); resize();
}
document.querySelectorAll('#browseTabs button').forEach(b => b.onclick = ()=>setBrowse(b.dataset.b));
// both lists in one order: by set and group, or by when things were added (06d-added.js). Overview and the , . keys follow
const browseSort = document.getElementById('browseSort');
browseSort.value = byDate() ? SETTINGS.browseSort : '';
browseSort.onchange = ()=>{
  SETTINGS.browseSort = browseSort.value; saveSettings();
  buildPresetList(); renderSceneGroups(document.getElementById('scGroups')); document.getElementById('left').scrollTop = 0;
  if(overviewOn) requestDraw();
};
document.getElementById('visSearch').addEventListener('input', ()=>{ if(SETTINGS.browse === 'scenes') setBrowse('forms'); });   // its results are in the forms list
syncBrowse();
