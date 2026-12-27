/* ============================================================================
   The Sets window: switch sets of forms and effects on and off (06c-sets.js), and
   pick straight from any of them. Opened from the button over the Browse list.
   ========================================================================== */
const setsDialog = () => document.getElementById('setsDlg');
const setsOf = kind => SETS.filter(s => s.kind === kind);
const setsOn = kind => setsOf(kind).filter(s => SETTINGS.sets.includes(s.id));
// say what is on: a name or two, else how many
function setsSummary(kind){
  const on = setsOn(kind), all = setsOf(kind).filter(s => !isStartSet(s));
  return !on.length ? 'none' : all.every(s => on.includes(s)) ? 'all' : on.length < 3 ? on.map(s => s.name).join(', ') : `${on.length} sets`;
}
function syncSetsButton(){
  const b = document.getElementById('setsBtn'), n = offeredForms().length, all = PICK_ORDER().length;
  b.innerHTML = `<span>Sets: ${esc(setsSummary('form'))}</span><small>${n === all ? `all ${n}` : `${n} of ${all}`} forms</small>`;
}
// every list that shows forms or effects, after the choice changed
function setSets(list){
  SETTINGS.sets = cleanSets(list); saveSettings();
  buildPresetList(); syncSetsPanel();
  renderSceneGroups(document.getElementById('scGroups'));
  if(rackSec?.isConnected) rackShow();
  if(overviewOn) syncOverviewBar();
  requestDraw();
}
function toggleSet(id, on){
  const was = SETTINGS.sets, s = setById(id);
  if(!on && s.kind === 'form' && setsOn('form').length === 1){ syncSetsPanel('Keep at least one set of forms on. Switch another on first.'); return; }
  setSets(on ? was.concat(id) : was.filter(x => x !== id));
}
// just this set, among the forms or among the effects
function onlySet(id){ const kind = setById(id).kind; setSets(SETTINGS.sets.filter(x => setById(x).kind !== kind).concat(id)); }
const SET_STILLS = [0, 1, 2, 3];
// stills are drawn while idle (18c-thumbs.js): the listed forms, or with the window open one for every set, then the next, then the list
function thumbsWanted(){
  const listed = offeredForms();
  return setsDialog() ? [...new Set(SET_STILLS.flatMap(k => setsOf('form').flatMap(s => s.ids[k] || [])).concat(listed))] : listed;
}
function setCard(s){
  const what = s.kind === 'fx' ? 'effect' : 'form', still = id => `<span class="thumb" data-still="${id}"${thumbStyle(id)}>${esc(SCENES[id].name)}</span>`;
  return `<section class="setCard" data-set="${s.id}">
    <label><input type="checkbox"><span><b>${esc(s.name)}</b><small>${s.ids.length} ${what}s</small></span></label>
    <button class="only" title="Switch the other sets of ${what}s off" aria-label="Only ${esc(s.name)}">Only this</button>
    <p>${esc(s.about)}</p>
    ${s.kind === 'form' ? `<div class="stills" aria-hidden="true">${s.ids.slice(0, SET_STILLS.length).map(still).join('')}</div>` : ''}
    <details><summary>${s.kind === 'fx' ? 'Add one to this look' : 'Open one'}</summary><div class="btns">${s.ids.map(id => `<button data-pick="${id}">${esc(SCENES[id].name)}</button>`).join('')}</div></details>
  </section>`;
}
function openSets(){
  if(setsDialog()) return;
  const d = document.createElement('dialog'), back = document.activeElement;
  d.id = 'setsDlg'; d.setAttribute('aria-labelledby', 'setsTitle');
  d.innerHTML = `<header><h2 id="setsTitle">Sets of forms and effects</h2><button class="closeSets">Done</button></header>
    <p class="hint">Switch on the kinds you want to pick from. The rest stay out of the lists. Saved work that uses them still opens, and search still finds them.</p>
    <div class="btns"><button data-all="start">Essentials only</button><button data-all="all">Everything on</button><span class="hint" id="setsNote" role="status"></span></div>
    <h3>Forms</h3><div class="setGrid">${setsOf('form').map(setCard).join('')}</div>
    <h3>Effects</h3><div class="setGrid">${setsOf('fx').map(setCard).join('')}</div>`;
  d.querySelector('.closeSets').onclick = () => d.close();
  d.querySelector('[data-all=start]').onclick = () => setSets(SETS_START);
  d.querySelector('[data-all=all]').onclick = () => setSets(SETS.map(s => s.id));
  d.querySelectorAll('.setCard').forEach(c => {
    const id = c.dataset.set;
    c.querySelector('input').onchange = e => toggleSet(id, e.target.checked);
    c.querySelector('.only').onclick = () => onlySet(id);
  });
  d.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { d.close(); if(isFx(b.dataset.pick)) addLayer(b.dataset.pick, 0); else selectVisualizer(b.dataset.pick, 0); });
  d.onclick = e => { if(e.target === d) d.close(); };   // a click beside the window
  d.onclose = () => { d.remove(); (back?.isConnected ? back : document.getElementById('setsBtn')).focus(); };
  document.body.appendChild(d); syncSetsPanel(); d.showModal();
}
function syncSetsPanel(note){
  const d = setsDialog(); if(!d) return;
  d.querySelectorAll('.setCard').forEach(c => { const on = SETTINGS.sets.includes(c.dataset.set); c.classList.toggle('on', on); c.querySelector('input').checked = on; });
  d.querySelector('#setsNote').textContent = note || `Listed now: ${offeredForms().length} of ${PICK_ORDER().length} forms, ${rackEffects().filter(offered).length} of ${rackEffects().length} effects.`;
}
document.getElementById('setsBtn').onclick = openSets;
