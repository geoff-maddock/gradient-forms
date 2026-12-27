/* ============================================================================
   UI
   ========================================================================== */
const panel = document.getElementById('panel');
const fmt = (v, step) => { const d = step>=1 ? 0 : Math.min(3, (String(step).split('.')[1]||'').length); return (+v).toFixed(d); };

// the value a double-click restores: the loaded preset's value when the slider edits the
// current look, else the control's own default
function resetValue(def, obj){
  const id = def[0], fx = rackScope(obj);
  if(fx) return rackReset(fx, id) ?? null;   // an output effect: its own preset
  let ref = null;
  const ce = currentEntry();
  if(ce && S && (obj === S.p || obj === S.g || obj === S.text || obj === S.bg)){
    const st = stateFromEntry(ce, S.bank|0);
    ref = obj === S.p ? st.p : obj === S.g ? st.g : obj === S.text ? st.text : st.bg;
  }
  let v = ref && ref[id] !== undefined ? ref[id] : def[5];
  if(v === undefined && S && obj === S.text) v = TEXT_DEFAULT[id];
  return v === undefined || isNaN(+v) ? null : +v;
}
let ctlSeq = 0;   // unique ids, so each label is tied to its control (screen readers announce it)
// a whole-number setting labelled "Name: a · b · c", one name per value, is a choice of modes: shown as buttons, not a slider
function modeOptions(def){
  const [, label, min, max, step, , type] = def;
  if(type !== I || +step !== 1) return null;
  const i = String(label).indexOf(':'); if(i < 0) return null;
  const opts = label.slice(i + 1).split('·').map(s => s.trim()).filter(Boolean);
  return opts.length >= 2 && opts.length === max - min + 1 ? {name: label.slice(0, i).trim(), opts} : null;
}
function modeRow(def, obj, onChange, mo){
  const [id, label, min] = def;
  const row = document.createElement('div'), cid = 'ctl' + (++ctlSeq);
  const seg = mo.opts.length <= 5 && mo.opts.join('').length <= 32;   // short lists as buttons, longer ones as a menu
  row.className = 'row mode';
  const cur = () => Math.round(+obj[id]) - min;
  row.innerHTML = `<label ${seg ? '' : `for="${cid}"`} title="${esc(label)} · double-click to reset">${esc(mo.name)}</label>` + (seg
    ? `<div class="seg" role="group" aria-label="${esc(mo.name)}">${mo.opts.map((o, k)=>`<button type="button" data-k="${k}">${esc(o)}</button>`).join('')}</div>`
    : `<select id="${cid}">${mo.opts.map((o, k)=>`<option value="${k}">${esc(o)}</option>`).join('')}</select>`);
  const set = v => {
    const k = Math.round(+v) - min;
    if(seg) row.querySelectorAll('button').forEach(b=>{ const on = +b.dataset.k === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    else row.querySelector('select').value = String(k);
  };
  const pick = k => { cancelMorph(); obj[id] = min + k; set(obj[id]); keyDrag(obj, id); onChange && onChange(); };
  if(seg) row.querySelectorAll('button').forEach(b => b.onclick = ()=>pick(+b.dataset.k));
  else row.querySelector('select').onchange = e => pick(+e.target.value);
  row.querySelector('label').ondblclick = ()=>{ const v = resetValue(def, obj); if(v === null) return; pick(Math.round(v) - min); };
  set(obj[id]);
  sliderReg.push({obj, id, set, row, def});   // morphs, motion and MIDI update it through refreshSliders
  return row;
}
function sliderRow(def, obj, onChange){
  const [id,label,min,max,step,,type] = def;
  const mo = modeOptions(def); if(mo) return modeRow(def, obj, onChange, mo);
  const row = document.createElement('div'), cid = 'ctl' + (++ctlSeq);
  const tip = `${label} · double-click to reset`;
  if(type===B){
    row.className='row chk';
    row.innerHTML = `<label for="${cid}" title="${tip}">${label}</label><input type="checkbox" id="${cid}">`;
    const cb = row.querySelector('input'); cb.checked = +obj[id] > .5;
    cb.onchange = ()=>{ cancelMorph(); obj[id] = cb.checked?1:0; keyDrag(obj, id); onChange&&onChange(); };
    row.querySelector('label').ondblclick = ()=>{ const v = resetValue(def, obj); if(v === null) return; cancelMorph(); obj[id] = v > .5 ? 1 : 0; cb.checked = v > .5; keyDrag(obj, id); onChange&&onChange(); };
    sliderReg.push({obj, id, cb});
    return row;
  }
  row.className='row';
  row.innerHTML = `<label for="${cid}" title="${tip}">${label}</label><input type="range" id="${cid}" min="${min}" max="${max}" step="${step}" title="${tip}"><input class="v" type="text" aria-label="${esc(label)} value">`;
  const r = row.children[1], t = row.children[2];
  r.value = obj[id]; t.value = fmt(obj[id], step);
  r.oninput = ()=>{ cancelMorph(); obj[id] = +r.value; t.value = fmt(r.value, step); keyDrag(obj, id); onChange&&onChange(); };
  sliderReg.push({obj, id, r, t, step});
  t.onchange = ()=>{ cancelMorph(); const v = parseFloat(t.value); if(!isNaN(v)){ obj[id]=v; r.value=v; } t.value = fmt(obj[id], step); keyDrag(obj, id); onChange&&onChange(); };
  row.ondblclick = (e)=>{
    if(e.target === t) return;   // double-click in the number box selects its text as usual
    const v = resetValue(def, obj); if(v === null) return;
    cancelMorph(); obj[id] = v; r.value = v; t.value = fmt(v, step); keyDrag(obj, id); onChange&&onChange();
  };
  return row;
}
/* in a layered look only the bottom layer's Loop length counts (the readout, the loop, sequence steps, exports),
   so an upper layer's Loop length row sets that main loop instead of its own unused one */
const upperLayer = () => layered() && ACTIVE > 0;
function loopRow(def){
  if(!upperLayer()) return sliderRow(def, S.g, saveHashSoon);
  return sliderRow([def[0], 'Main loop (s)', ...def.slice(2)], LAYERS[0].st.g, saveHashSoon);
}
function loopNote(){
  const n = Math.max(1, Math.round(+LAYERS[ACTIVE].rate || 1));
  return `<b>Main loop</b> is Layer 1's loop, shared by every layer; this layer plays ${n === 1 ? 'once' : n + ' times'} per main loop (<b>Loops per main loop</b>, in Layers).`;
}
/* panel tabs: every section belongs to one; only the current tab's sections are shown */
const PANEL_TABS = [['look', 'Look'], ['layers', 'Layers'], ['sequence', 'Sequence'], ['live', 'Live'], ['flyer', 'Flyer']];
const TAB_OF = {'Character builder': 'layers', 'Flyer': 'flyer', 'Show details': 'flyer', 'Images': 'flyer', 'Layers': 'layers', 'Sequence': 'sequence', 'Stage': 'live', 'Live': 'live', 'Transitions': 'live', 'Output effects': 'live'};
const tabOf = title => TAB_OF[title] || 'look';
const curTab = () => SETTINGS.tab === 'stage' ? 'live' : PANEL_TABS.some(t => t[0] === SETTINGS.tab) ? SETTINGS.tab : 'look';   // Stage had a tab of its own before it joined Live
function setTab(t){
  SETTINGS.tab = t; saveSettings();
  if(t==='layers') refreshCharacterControls();
  panel.querySelectorAll(':scope > details[data-tab]').forEach(d => d.hidden = d.dataset.tab !== t);
  panel.querySelectorAll('.ptabs [role=tab]').forEach(b => { const on = b.dataset.tab === t; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; b.classList.toggle('on', on); });
  syncCollapseBtn();
}
// a small count or dot on a tab, so what's going on in the others stays visible
function tabBadge(t){
  if(t === 'layers') return LAYERS.length > 1 ? String(LAYERS.length) : '';
  if(t === 'sequence') return SEQ.steps.length ? String(SEQ.steps.length) + (seqPlay ? ' ▶' : '') : '';
  if(t === 'live'){   // the stage's slot count, and a dot while something here is on
    const n = STAGE.slots.length, on = liveOn || (outWin && !outWin.closed) || midiState === 'on' || SETTINGS.morph || stageMode;
    return (n ? String(n) : '') + (n && on ? ' ' : '') + (on ? '●' : '');
  }
  return '';
}
function buildTabBar(){
  const bar = document.createElement('div'); bar.className = 'ptabs'; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'Panel sections');
  const cur = curTab();
  bar.innerHTML = PANEL_TABS.map(([id, name])=>{ const b = tabBadge(id); return `<button role="tab" data-tab="${id}" aria-selected="${id === cur}" tabindex="${id === cur ? 0 : -1}" class="${id === cur ? 'on' : ''}">${name}${b ? ` <small>${esc(b)}</small>` : ''}</button>`; }).join('');
  const tabs = [...bar.querySelectorAll('[role=tab]')];
  tabs.forEach((b, i)=>{
    b.onclick = ()=>setTab(b.dataset.tab);
    b.onkeydown = e=>{   // arrow keys move between tabs, as tab lists do
      const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if(!k) return;
      e.preventDefault(); e.stopPropagation();
      const n = tabs[(i + k + tabs.length) % tabs.length]; setTab(n.dataset.tab); n.focus();
    };
  });
  panel.appendChild(bar);
}
// sections remember being opened / closed by hand, across rebuilds and visits
function section(title, open){
  const mem = SETTINGS.sections || {};
  if(title in mem) open = mem[title];
  const d = document.createElement('details'); if(open) d.open = true;
  d.dataset.title = title; d.dataset.tab = tabOf(title); d.hidden = d.dataset.tab !== curTab();
  d.innerHTML = `<summary>${title}</summary><div class="sec"></div>`;
  d.querySelector('summary').addEventListener('click', ()=>setTimeout(()=>{ (SETTINGS.sections || (SETTINGS.sections = {}))[title] = d.open; saveSettings(); syncCollapseBtn(); }, 0));
  panel.appendChild(d); return d.querySelector('.sec');
}
function syncCollapseBtn(){
  const b = document.getElementById('collapse'); if(!b) return;
  b.textContent = [...panel.querySelectorAll(':scope > details:not([hidden])')].some(d=>d.open) ? 'Collapse all' : 'Expand all';
}
function collapseAll(){
  const ds = [...panel.querySelectorAll(':scope > details:not([hidden])')], open = !ds.some(d=>d.open);   // the current tab's sections
  const mem = SETTINGS.sections || (SETTINGS.sections = {});
  for(const d of ds){ d.open = open; mem[d.dataset.title] = open; }
  saveSettings(); syncCollapseBtn();
}
const palJS = t => palSample(effectivePal(S), S.g.stopSoft, t);   // the current look's palette (a linked layer's derived one)
/* Gradient presets: a swatch grid of GRADIENT_SETS (06-banks.js) by family, plus the user's saved
   gradients (kept in this browser). A click sets this look's own palette to those stops. */
const UPAL_KEY = 'gradientForms.userPals.v1', UPAL_MAX = 24;
let USER_PALS = [];
try{ USER_PALS = JSON.parse(localStorage.getItem(UPAL_KEY) || '[]') || []; if(!Array.isArray(USER_PALS)) USER_PALS = []; }catch(e){ USER_PALS = []; }
// a stored gradient made safe, or null: 2 to 8 six-digit hex colours. Only the colours are kept, evenly spaced
const cleanPal = u => u && Array.isArray(u.stops) && u.stops.length >= 2 && u.stops.length <= 8 && u.stops.every(s => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s))
  ? {n: (typeof u.n === 'string' && u.n.trim() || 'Saved').slice(0, 60), stops: u.stops.slice()} : null;
USER_PALS = USER_PALS.map(cleanPal).filter(Boolean);
// add gradients from a file: the same colours are skipped, a name already used gets " (2)", and none of yours are replaced
function mergePals(list){
  let added = 0, full = 0;
  for(const raw of (Array.isArray(list) ? list : [])){
    const u = cleanPal(raw); if(!u || USER_PALS.some(x => stopsKey(x.stops) === stopsKey(u.stops))) continue;
    if(USER_PALS.length >= UPAL_MAX){ full++; continue; }
    const base = u.n; for(let k = 2; USER_PALS.some(x => x.n === u.n); k++) u.n = `${base} (${k})`;
    USER_PALS.push(u); added++;
  }
  return {added, full};
}
// what a merge did, for the message after opening a file ('' when there is nothing to say)
const palsNote = r => (r.added ? ` Added ${r.added} saved gradient${r.added === 1 ? '' : 's'}.` : '') +
  (r.full ? ` ${r.full} gradient${r.full === 1 ? '' : 's'} didn't fit: you can keep ${UPAL_MAX}.` : '');
function saveUserPals(){ try{ localStorage.setItem(UPAL_KEY, JSON.stringify(USER_PALS)); return true; }catch(e){ return false; } }
const stopsKey = stops => stops.map(s => String(s).toLowerCase()).join();
const gradCss = stops => `linear-gradient(90deg, ${stops.concat(stops[0]).join(', ')})`;   // cyclic: it ends where it starts
// this look's own colours as stops: the stops themselves, or six samples of a cosine palette
const ownStops = () => S.pal.mode === 1 ? S.pal.stops.slice() : [0, 1, 2, 3, 4, 5].map(i => rgb2hex(palSample(S.pal, S.g.stopSoft, i/6)));
function applyGradient(stops){
  cancelMorph();
  delete S.pal.positions; S.pal.mode = 1; S.pal.stops = stops.slice();
  buildPanel(); saveHashSoon();
}
function saveGradient(){
  if(USER_PALS.length >= UPAL_MAX) return false;
  const stops = ownStops(), k = stopsKey(stops);
  if(USER_PALS.some(u => stopsKey(u.stops) === k)) return false;
  let n = USER_PALS.length + 1; while(USER_PALS.some(u => u.n === 'Saved ' + n)) n++;
  USER_PALS.push({n: 'Saved ' + n, stops});
  saveUserPals(); return true;
}
function palPresetsUI(){
  const key = 'Colour › Gradient presets', mem = SETTINGS.sections || {};
  const d = document.createElement('details'); d.className = 'sub palSets'; d.open = key in mem ? mem[key] : true;
  d.innerHTML = `<summary><span>Gradient presets</span></summary>`;
  d.querySelector('summary').addEventListener('click', ()=>setTimeout(()=>{ (SETTINGS.sections || (SETTINGS.sections = {}))[key] = d.open; saveSettings(); }, 0));
  const cur = S.pal.mode === 1 ? stopsKey(S.pal.stops) : '';
  const groups = GRADIENT_SETS.concat(USER_PALS.length ? [['Saved', USER_PALS.map(u => [u.n, u.stops, true])]] : []);
  for(const [g, list] of groups){
    const h = document.createElement('div'); h.className = 'palGroup'; h.textContent = g; d.appendChild(h);
    const grid = document.createElement('div'); grid.className = 'palGrid'; grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', g + ' gradients');
    list.forEach(([n, stops, user], i)=>{
      const it = document.createElement('span'); it.className = 'palItem';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'palSw';
      b.title = n; b.setAttribute('aria-label', n); b.style.background = gradCss(stops);
      const on = stopsKey(stops) === cur; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.onclick = ()=>applyGradient(stops);
      it.appendChild(b);
      if(user){
        const x = document.createElement('button'); x.type = 'button'; x.className = 'palDel'; x.textContent = '×';
        x.title = 'Remove ' + n; x.setAttribute('aria-label', 'Remove ' + n);
        x.onclick = ()=>{ USER_PALS.splice(i, 1); saveUserPals(); buildPanel(); };
        it.appendChild(x);
      }
      grid.appendChild(it);
    });
    d.appendChild(grid);
  }
  const bt = document.createElement('div'); bt.className = 'btns';
  const full = USER_PALS.length >= UPAL_MAX, have = USER_PALS.some(u => stopsKey(u.stops) === stopsKey(ownStops()));
  bt.innerHTML = `<button id="savePal"${full || have ? ' disabled' : ''}>Save these colours</button>`;
  bt.querySelector('#savePal').title = full ? `You have ${UPAL_MAX} saved gradients: remove one first` : have ? 'These colours are already saved' : 'Keep these colours as a gradient preset (in this browser)';
  bt.querySelector('#savePal').onclick = ()=>{ if(saveGradient()) buildPanel(); };
  d.appendChild(bt);
  return d;
}
function drawStrip(){
  const cv = document.getElementById('palStrip'); if(!cv) return;
  cv.width = 300; cv.height = 1; const c = cv.getContext('2d');
  for(let x=0;x<300;x++){ c.fillStyle = rgb2hex(palJS(x/300)); c.fillRect(x,0,1,1); }
}

// library controls shared by presets, motion sets and scenes
// two-step delete: the first click arms the button (red "Confirm", or a shorter label, for 5 s), the second runs onConfirm
function confirmDelete(btn, onConfirm, armed = 'Confirm'){
  if(btn.dataset.armed === '1'){ onConfirm(); return; }
  const label = btn.textContent;   // put the button's own label back if it isn't confirmed in time
  btn.dataset.armed = '1'; btn.textContent = armed; btn.classList.add('danger');
  setTimeout(()=>{ btn.dataset.armed = ''; btn.textContent = label; btn.classList.remove('danger'); }, 5000);
}
const saveOnEnter = (input, button)=> input.addEventListener('keydown', e=>{ if(e.key === 'Enter') button.click(); });
function esc(t){ return String(t).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
/* the header's pop-ups (#57): which one is open survives buildPanel (a Keeps toggle rebuilds the panel) */
let headPop = null;   // null | 'rnd' | 'more'
function syncHeadPop(){
  for(const [k, pop, btn] of [['rnd', 'rndPop', 'rndMore'], ['more', 'moreMenu', 'more']]){
    const p = document.getElementById(pop), b = document.getElementById(btn); if(!p || !b) continue;
    p.hidden = headPop !== k; b.setAttribute('aria-expanded', headPop === k ? 'true' : 'false'); b.classList.toggle('on', headPop === k);
  }
}
// refocus: put the focus back on the button that opened it (Escape, or a menu item that closes it)
function setHeadPop(k, refocus){
  const was = headPop; headPop = k; syncHeadPop();
  if(k === 'more'){ const f = document.querySelector('#moreMenu button'); if(f) f.focus(); }
  else if(!k && refocus && was){ const b = document.getElementById(was === 'rnd' ? 'rndMore' : 'more'); if(b) b.focus(); }
}
// a click anywhere else closes it
document.addEventListener('click', e=>{ if(headPop && !e.target.closest('.pop, #rndMore, #more')) setHeadPop(null); });
// a scene's live panel note (sc.panelNote), refreshed as any control moves
let NOTE_REFRESH = null;
document.addEventListener('input', ()=>{ if(NOTE_REFRESH) NOTE_REFRESH(); });
setInterval(()=>{ if(NOTE_REFRESH) NOTE_REFRESH(); }, 400);   // and while a preset morphs, which moves values without input events
function buildPanel(){
  syncLoopControls();
  panel.innerHTML = '';
  sliderReg.length = 0;
  const sc = SCENES[S.scene];
  const entry = currentEntry();
  const head = document.createElement('div'); head.className = 'phead';
  // the header (#57): Undo / Redo icons, Randomise with its options behind ▾, everything else behind ⋯
  head.innerHTML = `<h1>${esc(sc.name)}</h1><div class="sub">${layered() ? `Layer ${ACTIVE + 1} of ${LAYERS.length} · ` : ''}Preset: ${esc(entry ? entry.name : 'Custom')}${entry && entry.user ? ' (yours)' : ''} · ${sc.kind.toUpperCase()}</div>
    <div class="sec headBar">
      <button id="undo" class="icon" aria-label="Undo" title="Undo (Ctrl+Z / ⌘Z)">↶</button><button id="redo" class="icon" aria-label="Redo" title="Redo (Ctrl+Shift+Z / ⌘⇧Z)">↷</button>
      <span class="split"><button id="rnd" title="${layered() ? 'Randomise this layer (R) · all layers: Shift+R' : 'Randomise (R)'}">Randomise</button><button id="rndMore" class="arrow" aria-haspopup="dialog" aria-controls="rndPop" aria-label="Randomise options" title="What Randomise keeps, how far it goes, a random palette">▾</button></span>
      <button id="more" class="icon" aria-haspopup="menu" aria-controls="moreMenu" aria-label="More: reset, copy link, copy short link, copy JSON, collapse all" title="Reset, copy link, copy short link, copy JSON, collapse all">⋯</button>
    </div>
    <div id="rndPop" class="pop" role="dialog" aria-label="Randomise options" hidden></div>
    <div id="moreMenu" class="pop menu" role="menu" hidden><button role="menuitem" id="reset" title="Back to the preset as saved">Reset to preset</button><button role="menuitem" id="share" title="A link to this look, with every setting and layer">Copy look link</button><button role="menuitem" id="shortShare" title="A short is.gd link to this look, with every setting and layer; your own pictures are left out">Copy short link</button><button role="menuitem" id="json">Copy JSON</button><button role="menuitem" id="collapse" title="Collapse or expand every section on this tab">Collapse all</button></div>`;
  panel.appendChild(head);
  head.querySelector('#rnd').onclick = randomise;
  // the Randomise pop-up: what Randomise keeps (toggles remembered across visits), how far it moves the form, a random palette
  const keepRow = document.createElement('div'); keepRow.className = 'keepRow';
  const groups = [['form','Form'], ['colour','Colour'], ['motion','Motion']].concat(textShown(S) ? [['text','Text']] : []);
  keepRow.innerHTML = `<span class="hint">Randomise keeps</span><div class="seg">${groups.map(([k, t])=>`<button data-k="${k}" class="${SETTINGS.keep[k] ? 'on' : ''}" aria-pressed="${SETTINGS.keep[k] ? 'true' : 'false'}" title="${SETTINGS.keep[k] ? 'Kept: Randomise leaves' : 'Randomise changes'} the ${t.toLowerCase()}">${SETTINGS.keep[k] ? '🔒 ' : ''}${t}</button>`).join('')}</div>`;
  keepRow.querySelectorAll('button').forEach(b=>b.onclick = ()=>{ SETTINGS.keep[b.dataset.k] = !SETTINGS.keep[b.dataset.k]; saveSettings(); buildPanel(); });
  keepRow.appendChild(sliderRow(['variation','Variation',0,1,.01,.5], SETTINGS, saveSettings));
  const rp = head.querySelector('#rndPop');
  rp.appendChild(keepRow);
  rp.insertAdjacentHTML('beforeend', `<div class="btns">${layered() ? '<button id="rndAll" title="Randomise every unlocked layer (Shift+R); lock a layer with 🔓 in the Layers tab">Randomise all layers</button>' : ''}<button id="rndPal">Random palette</button></div>`);
  if(layered()) head.querySelector('#rndAll').onclick = ()=>randomiseAll();
  head.querySelector('#rndPal').onclick = ()=>{ cancelMorph(); randomPalette(); buildPanel(); saveHash(); };
  head.querySelector('#rndMore').onclick = ()=>setHeadPop(headPop === 'rnd' ? null : 'rnd');
  head.querySelector('#more').onclick = ()=>setHeadPop(headPop === 'more' ? null : 'more');
  // menu items: Reset and Collapse close the menu; the copies stay open long enough to show "Copied"
  head.querySelector('#reset').onclick = ()=>{ setHeadPop(null, true); loadBank(S.bank|0, {instant:true}); };
  head.querySelector('#share').onclick = async ()=>{ copyText(await linkForNow(), '#share'); };
  head.querySelector('#shortShare').onclick = ()=>{ flash('#shortShare', 'Shortening…', 8000); copyLater(shortLinkForNow(), '#shortShare'); };
  head.querySelector('#json').onclick = ()=>{ copyText(JSON.stringify(S,null,1),'#json'); };
  head.querySelector('#collapse').onclick = ()=>{ collapseAll(); setHeadPop(null, true); };
  head.querySelector('#moreMenu').onkeydown = e=>{   // arrow keys move through the menu
    if(e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...head.querySelectorAll('#moreMenu button')], n = items.length, k = items.indexOf(document.activeElement), down = e.key === 'ArrowDown';
    items[k < 0 ? (down ? 0 : n - 1) : (k + (down ? 1 : n - 1)) % n].focus();
  };
  head.querySelector('#undo').onclick = ()=>histGo(-1);
  head.querySelector('#redo').onclick = ()=>histGo(1);
  syncHeadPop();
  syncUndoBtns();
  buildTabBar();

  buildFlyerSection();
  buildLayersSection();
  buildSequenceSection();
  buildStageSection();
  buildRackSection();   // 12g-output-rack.js
  buildBankSection();
  if(sc.kind !== 'fx' && hasBg(S.scene)) bgSection();   // near the top: below the form's sliders it was hard to find
  buildMotionSection();
  if(textShown(S)) buildTextSection();
  if(sc.drawn) buildDrawnSection(); else syncDrawPad();
  if(sc.image) buildImageSection();
  const s1 = section('Form & motion', true);
  if(sc.lenses) buildLensList(s1);   // Gradient lens: add, remove and reorder its lenses
  if(sc.params.length > 15) buildGroupedParams(s1, S.scene);
  else for(const p of sc.params) s1.appendChild(sliderRow(p, S.p, saveHashSoon));
  NOTE_REFRESH = null;
  if(sc.panelNote){   // a live note at the top of the controls (Strobe: its real flash rate and the safety warning)
    const n = document.createElement('div'); n.className = 'hint sceneNote';
    s1.prepend(n);   // above the slider filter and every group
    NOTE_REFRESH = ()=>{ const h = sc.panelNote(S, layered() ? LAYERS[ACTIVE] : null); if(h !== n.innerHTML) n.innerHTML = h; };
    NOTE_REFRESH();
  }

  if(sc.kind === 'fx'){   // an effect layer works on the picture below: no palette, view or background of its own
    const s5 = section('Timing & output', true);
    for(const d of GLOBAL.filter(d=>['loop','seed'].includes(d[0]))) s5.appendChild(d[0] === 'loop' ? loopRow(d) : sliderRow(d, S.g, saveHashSoon));
    const h = document.createElement('div'); h.className='hint';
    h.innerHTML = `An effect changes the layers below it. ${upperLayer() ? loopNote() : `<b>Loop length</b> sets the loop.${layered() ? ' <b>It is the bottom layer, so it has nothing to work on yet:</b> add a visualizer below it (↓).' : ''}`}`;
    s5.appendChild(h);
    buildMouseSection();   // the mouse over the image (12e-mouse.js)
    buildKeySection();     // keyboard play (12e2-key-play.js)
    buildPerfSection();    // recorded performances (12e3-performance.js)
    buildLiveSection(); buildTransitionsSection(); buildLibrarySection(); syncCollapseBtn();
    return;
  }
  const s2 = section('Colour', true);
  s2.innerHTML = `<canvas id="palStrip"></canvas>
    <div class="seg"><button data-m="1">Gradient stops</button><button data-m="0">Cosine (IQ)</button></div><div id="palBody"></div>`;
  s2.querySelectorAll('.seg button').forEach(b=>{ b.classList.toggle('on', +b.dataset.m===S.pal.mode); b.onclick=()=>{ cancelMorph(); S.pal.mode=+b.dataset.m; buildPanel(); saveHashSoon(); }; });
  const linkedL = layered() && ACTIVE > 0 && linkSpec(LAYERS[ACTIVE]) ? LAYERS[ACTIVE] : null;
  if(linkedL){
    const n = document.createElement('div'); n.className = 'hint linkNote';
    n.innerHTML = `These colours come from layer 1 (<b>${esc(linkLabel(linkedL))}</b>). Edit layer 1's palette to change them, or pick <b>Own palette</b> under Layers. The controls below edit this layer's own palette, used when it's unlinked.`;
    s2.querySelector('#palStrip').after(n);
  }
  const body = s2.querySelector('#palBody');
  body.before(palPresetsUI());
  if(S.pal.mode===1){
    const sp = document.createElement('div'); sp.className = 'seg';
    sp.innerHTML = `<button data-s="0" title="Blend neighbouring stops in RGB (the original look)">Blend in RGB</button><button data-s="1" title="Blend in OKLab: midpoints keep their brightness and saturation">Perceptual blend</button>`;
    sp.querySelectorAll('button').forEach(b=>{ b.classList.toggle('on', +b.dataset.s === (S.pal.space === 1 ? 1 : 0)); b.onclick = ()=>{ cancelMorph(); S.pal.space = +b.dataset.s; buildPanel(); saveHashSoon(); }; });
    body.appendChild(sp);
    const wrap = document.createElement('div'); wrap.className='stops';
    S.pal.stops.forEach((h,i)=>{ const inp=document.createElement('input'); inp.type='color'; inp.value=h; inp.oninput=()=>{ cancelMorph(); S.pal.stops[i]=inp.value; drawStrip(); saveHashSoon(); }; wrap.appendChild(inp); });
    body.appendChild(wrap);
    stopEditor(body);
    const bt = document.createElement('div'); bt.className='btns';
    bt.innerHTML = `<button id="addS">+ stop</button><button id="remS">− stop</button><button id="revS">Reverse</button><button id="rotS">Rotate</button>`;
    bt.querySelector('#addS').onclick=()=>{ if(S.pal.stops.length<8){ cancelMorph(); delete S.pal.positions; S.pal.stops.push(rgb2hex(palJS(Math.random()))); buildPanel(); saveHashSoon(); } };
    bt.querySelector('#remS').onclick=()=>{ if(S.pal.stops.length>2){ cancelMorph(); delete S.pal.positions; S.pal.stops.pop(); buildPanel(); saveHashSoon(); } };
    bt.querySelector('#revS').onclick=()=>{ cancelMorph(); S.pal.stops.reverse(); buildPanel(); saveHashSoon(); };
    bt.querySelector('#rotS').onclick=()=>{ cancelMorph(); S.pal.stops.push(S.pal.stops.shift()); buildPanel(); saveHashSoon(); };
    body.appendChild(bt);
    const h = document.createElement('div'); h.className='hint'; h.textContent='The gradient is cyclic: the last stop blends back into the first.'; body.appendChild(h);
  } else {
    const sel = document.createElement('select'); sel.innerHTML = '<option value="">Cosine preset…</option>' + Object.keys(COSINE_PRESETS).map(k=>`<option>${k}</option>`).join('');
    sel.onchange = ()=>{ const v = COSINE_PRESETS[sel.value]; if(v){ cancelMorph(); [S.pal.a,S.pal.b,S.pal.c,S.pal.d] = clone(v); buildPanel(); saveHashSoon(); } };
    body.appendChild(sel);
    const hint = document.createElement('div'); hint.className='hint'; hint.textContent='colour(t) = a + b·cos(2π(c·t + d)), per RGB channel.'; body.appendChild(hint);
    for(const key of ['a','b','c','d']){
      const r = document.createElement('div'); r.className='tri';
      r.innerHTML = `<span>${key}</span>` + [0,1,2].map(i=>`<input type="range" min="${key==='c'?0:key==='d'?0:-0.5}" max="${key==='c'?3:key==='d'?1:1.5}" step="0.01" value="${S.pal[key][i]}" title="${'rgb'[i]}">`).join('');
      r.querySelectorAll('input').forEach((inp,i)=>inp.oninput=()=>{ cancelMorph(); S.pal[key][i]=+inp.value; drawStrip(); saveHashSoon(); });
      body.appendChild(r);
    }
  }
  const colourDefs = GLOBAL.filter(d=>['palCycles','palScale','stopSoft','fres','coord','idMix'].includes(d[0]) && (d[7]==='all'||d[7]===sc.kind) && !(sc.custom && ['palScale','fres','coord','idMix'].includes(d[0])));
  for(const d of colourDefs) s2.appendChild(sliderRow(d, S.g, ()=>{ drawStrip(); saveHashSoon(); }));

  if(sc.kind==='3d'){
    const s3 = section('Shading & camera', false);
    for(const d of GLOBAL.filter(d=>(sc.custom ? ['zoom','elev','azim','orbit'] : ['light','ao','spec','glow','zoom','elev','azim','orbit']).includes(d[0]))) s3.appendChild(sliderRow(d, S.g, saveHashSoon));
  } else {
    const s3 = section('View', false);
    s3.appendChild(sliderRow(GLOBAL.find(d=>d[0]==='zoom'), S.g, saveHashSoon));
  }
  function bgSection(){
    const s4 = section('Background', textShown(S) || S.bg.mode===2);
    // ink-on-paper scenes (bgPaper) paint their own paper from the palette: the choice is paper or none
    const paperOnly = !!sc.bgPaper, on = m => paperOnly ? (m === 2) === (S.bg.mode === 2) : m === S.bg.mode;
    s4.innerHTML = paperOnly
      ? `<div class="seg"><button data-m="0">Paper colour</button><button data-m="2">Transparent</button></div>`
      : `<div class="seg"><button data-m="0">Fixed</button><button data-m="1">From palette</button><button data-m="2">Transparent</button></div>`;
    s4.querySelectorAll('.seg button').forEach(b=>{ b.classList.toggle('on', on(+b.dataset.m)); b.onclick=()=>{ cancelMorph(); S.bg.mode=+b.dataset.m; buildPanel(); saveHashSoon(); }; });
    if(paperOnly && S.bg.mode!==2){
      const h = document.createElement('div'); h.className='hint';
      h.innerHTML = 'The paper is <b>Paper colour (palette pos)</b> under Form &amp; motion. <b>Transparent</b> drops it, keeping the ink, shadows and line work with soft edges.';
      s4.appendChild(h);
    } else if(S.bg.mode===0){
      const w = document.createElement('div'); w.className='stops';
      w.innerHTML = `<label class="hint" style="margin-right:6px">top</label><input type="color" value="${S.bg.c0}"><label class="hint" style="margin:0 6px">bottom</label><input type="color" value="${S.bg.c1}">`;
      const [a,b] = w.querySelectorAll('input'); a.oninput=()=>{cancelMorph(); S.bg.c0=a.value; saveHashSoon();}; b.oninput=()=>{cancelMorph(); S.bg.c1=b.value; saveHashSoon();};
      s4.appendChild(w);
    } else if(S.bg.mode===2){
      const h = document.createElement('div'); h.className='hint';
      h.innerHTML = 'No background: only the visualizer itself is drawn, with soft edges on glows. <b>PNG</b> saves with transparency, and in <b>Layers</b> this layer blends by its own shape, so no key is needed. Video and GIF exports put it over black. It stays on when you pick another preset of this visualizer; <b>Reset to preset</b> brings the background back.';
      s4.appendChild(h);
    } else {
      s4.appendChild(sliderRow(['shift','Palette offset',0,1,.005], S.bg, saveHashSoon));
      s4.appendChild(sliderRow(['cycles','Cycles / loop',-16,16,1,0,I], S.bg, saveHashSoon));
    }
  }
  const s5 = section('Timing & output', true);
  for(const d of GLOBAL.filter(d=>['loop','grain','seed','invert'].includes(d[0]))) s5.appendChild(d[0] === 'loop' ? loopRow(d) : sliderRow(d, S.g, saveHashSoon));
  s5.appendChild(sliderRow(['showFps','Show frame rate',0,1,1,0,B], SETTINGS, saveSettings));   // shown next to the time code
  const h = document.createElement('div'); h.className='hint';
  h.innerHTML = (upperLayer() ? loopNote() + ' ' : '') + 'Every motion is a whole number of cycles per loop, so the loop is always seamless. <b>Export…</b> renders whole loops to MP4, WebM or an animated GIF at any size.';
  s5.appendChild(h);
  buildMouseSection();   // the mouse over the image (12e-mouse.js)
  buildKeySection();     // keyboard play (12e2-key-play.js)
    buildPerfSection();    // recorded performances (12e3-performance.js)
  buildLiveSection();
  buildTransitionsSection();
  buildLibrarySection();
  drawStrip();
  syncCollapseBtn();
  markMidi();   // the MIDI badges (18b-live.js)
  refreshKeys();   // the keyframed ones (14f-keyframes.js)
}
/* library file: your presets, motion sets and scenes in one JSON file, for backup or another
   browser. Loading also opens a single look (Copy JSON) or a layered one (the link's contents). */
function buildLibrarySection(){
  const sec = section('Library', false);
  const nP = Object.values(USER).reduce((a, l)=>a + (l ? l.length : 0), 0), nM = Object.values(USER_MO).reduce((a, l)=>a + (l ? l.length : 0), 0);
  sec.innerHTML = `<div class="btns"><button id="libSave">Save library file</button><button id="libLoad">Load file…</button><button id="libPasteTog">Paste…</button><input type="file" id="libFile" accept=".json,application/json" hidden></div>
    <div id="libPaste" hidden><textarea id="libText" rows="4" spellcheck="false" placeholder="Paste a library file's contents, or a look from Copy JSON" aria-label="Library or look JSON"></textarea><div class="btns"><button id="libOpen" class="primary">Open pasted JSON</button></div></div>
    <div class="hint" id="libMsg">You have ${nP} saved preset${nP === 1 ? '' : 's'}, ${nM} motion set${nM === 1 ? '' : 's'}, ${USER_SCN.length} scene${USER_SCN.length === 1 ? '' : 's'}, ${SEQ_LIB.length} sequence${SEQ_LIB.length === 1 ? '' : 's'} and ${USER_PALS.length} gradient${USER_PALS.length === 1 ? '' : 's'}, kept only in this browser. Save them to a file to back them up or move them. <b>Load file…</b> (or drop a .json file anywhere on the page) adds a library to yours, skipping exact duplicates, or opens a look saved with <b>Copy JSON</b> or adds a sequence file. <b>Paste…</b> does the same with pasted text. Favourites, scene groups, saved characters, MIDI mappings and settings aren't in the file.</div>`;
  const msg = t=>{ const m = sec.querySelector('#libMsg'); if(m) m.textContent = t; };
  sec.querySelector('#libSave').onclick = async ()=>{
    const lib = {app:'gradient-forms', kind:'library', v:1, saved:new Date().toISOString(), presets:USER, motions:USER_MO, scenes:USER_SCN, sequences:SEQ_LIB, gradients:USER_PALS};
    const res = await saveFile('gradient-forms-library.json', new Blob([JSON.stringify(lib, null, 1)], {type:'application/json'}));
    msg(res === 'saved' ? 'Saved gradient-forms-library.json.' : res === 'declined' ? 'Save cancelled.' : 'The library file could not be saved.');
  };
  const file = sec.querySelector('#libFile');
  sec.querySelector('#libLoad').onclick = ()=>file.click();
  file.onchange = async ()=>{ const f = file.files && file.files[0]; file.value = ''; if(f) openLibraryFile(f); };
  const box = sec.querySelector('#libPaste'), ta = sec.querySelector('#libText');
  sec.querySelector('#libPasteTog').onclick = ()=>{ box.hidden = !box.hidden; if(!box.hidden) ta.focus(); };
  sec.querySelector('#libOpen').onclick = ()=>{ if(ta.value.trim()) showLibraryMsg(openLibraryText(ta.value)); };
}
// the panel is rebuilt after loading, so find the message line again and make sure it is visible
function showLibraryMsg(text){
  const d = panel.querySelector('details[data-title="Library"]'); if(d) d.open = true;
  const m = document.getElementById('libMsg'); if(m){ m.textContent = text; m.scrollIntoView({block:'nearest'}); }
}
async function openLibraryFile(f){
  let text = '';
  try{ text = await f.text(); }catch(e){ showLibraryMsg('Could not read that file.'); return; }
  showLibraryMsg(openLibraryText(text));
}
// drop a library or look .json anywhere on the page
window.addEventListener('dragover', e=>{ if(e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
window.addEventListener('drop', e=>{
  if(!expEl.hidden){ e.preventDefault(); return; }
  const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if(!f) return;
  e.preventDefault();
  if(/\.json$/i.test(f.name) || f.type === 'application/json') openLibraryFile(f);
  else if(/^image\//.test(f.type)) useImageFile(f);   // a picture for the image cut-out, or a logo for the text visualizers
  else showLibraryMsg(`"${f.name}" is not a .json or image file.`);
});
function openLibraryText(text){
  let o; try{ o = JSON.parse(text); }catch(e){ return 'That file is not valid JSON.'; }
  if(!o || typeof o !== 'object') return 'That is not a Gradient Forms file.';
  if(o.kind === 'project') return openProject(o);
  if(o.kind === 'library'){
    const isEntry = e => e && typeof e === 'object' && typeof e.name === 'string';
    const addAll = (dst, src, ok)=>{ let n = 0; const seen = new Set(dst.map(e=>JSON.stringify(e))); for(const e of (Array.isArray(src) ? src : [])){ if(!ok(e)) continue; const k = JSON.stringify(e); if(seen.has(k)) continue; seen.add(k); dst.push(e); n++; } return n; };
    let nP = 0, nM = 0, nS = 0;
    for(const [scn, list] of Object.entries(o.presets || {})) if(SCENES[scn]) nP += addAll(USER[scn] || (USER[scn] = []), list, e=>isEntry(e) && e.p && typeof e.p === 'object');
    for(const [scn, list] of Object.entries(o.motions || {})) if(SCENES[scn]) nM += addAll(USER_MO[scn] || (USER_MO[scn] = []), list, e=>isEntry(e) && Array.isArray(e.mods));
    nS = addAll(USER_SCN, o.scenes, e=>isEntry(e) && Array.isArray(e.layers) && e.layers.some(l=>l && l.st && SCENES[l.st.scene]));
    const nQ = seqLibMerge(o.sequences).added;
    const pals = mergePals(o.gradients);
    const stored = saveUserPals() & saveUser() & saveUserMo() & saveUserScn() & saveSeqLib();
    buildPresetList(); buildPanel();
    return `Added ${nP} preset${nP === 1 ? '' : 's'}, ${nM} motion set${nM === 1 ? '' : 's'}, ${nS} scene${nS === 1 ? '' : 's'} and ${nQ} sequence${nQ === 1 ? '' : 's'}.` + palsNote(pals) + (stored ? '' : ' This browser is blocking storage, so they last for this session only.');
  }
  if(o.kind === 'sequence'){ const t = seqImport(o); buildPanel(); return t; }
  if(o.v === 2 && Array.isArray(o.layers)){
    const list = o.layers.map(l=>{ const st = l && sanitizeState(l.st); return st ? newLayer(st, layerProps(l)) : null; }).filter(Boolean);
    if(!list.length) return 'That file has no layers this version can open.';
    CUR_SCENE = -1; setLayers(list, Math.min(list.length - 1, o.active|0));
    return `Opened a ${list.length}-layer look.`;
  }
  if(o.scene){
    const st = sanitizeState(o);
    if(!st) return `Unknown visualizer "${String(o.scene).slice(0, 40)}".`;
    CUR_SCENE = -1; setLayers([newLayer(st, BOTTOM)], 0);
    return `Opened a ${SCENES[st.scene].name} look.`;
  }
  return 'That is not a Gradient Forms file.';
}
/* Long slider lists are grouped by their labels (a scene can override with groups:{id:'Group'}),
   each group a collapsible sub-section, with a filter box on top. */
const PARAM_GROUPS = ['Shape', 'Layout', 'Details', 'Lips', 'Paint', 'Ink', 'Carving', 'Gems & light', 'Wall', 'Lens 1', 'Lens 2', 'Lens 3', 'Lens 4', 'Lens 5', 'Lens 6', 'Eraser', 'Transform', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'];
const GROUP_RULES = [
  ['Beat', /beat|kick|flash|pop on|strike/],
  ['Colour & shading', /colou?r|palette pos/],
  ['Animation', /loop|cycle|spin|speed|evolve|\bflow\b|flow-through|scroll|sway|swing|\bnod|wobble|flicker|drift|breath|pulse|\bbob|pause/],
  ['Glow & effects', /glow|bloom|tightness|halo|plasma|bolt|spark|streak|core|vein|smoke|trail|discharge|end-of-tunnel/],
  ['Colour & shading', /fres|facing|irid|accent|bright|\brim\b|shad|\blight\b|highlight|\bspec|ambient|occlusion|cavity|depth fade|fog|gradient|\bink\b|hue|tint|gloss|chrome|shift/],
];
function paramGroup(sceneId, def){
  const o = SCENES[sceneId].groups; if(o && o[def[0]]) return o[def[0]];
  const t = String(def[1]).toLowerCase();
  for(const [g, re] of GROUP_RULES) if(re.test(t)) return g;
  return 'Shape';
}
// with the scene's values p, a lens scene (Gradient lens) shows only the lenses in use, and its Lenses list sets how many
function groupParams(sceneId, p){
  const by = {}, sc = SCENES[sceneId], n = sc.lenses && p ? lensCount(p) : Infinity;
  for(const d of sc.params){ if(n < Infinity && d[0] === 'lenses') continue; (by[paramGroup(sceneId, d)] = by[paramGroup(sceneId, d)] || []).push(d); }
  return PARAM_GROUPS.filter(g => by[g] && !(/^Lens \d+$/.test(g) && +g.slice(5) > n)).map(g => [g, by[g]]);
}
// the setting that brings the Text section in or out (textFor): rebuild the panel when it does, and keep the keyboard on it
function textForChanged(id){
  const was = textShown(S);
  return ()=>{
    if(textShown(S) !== was){ buildPanel(); const r = sliderReg.find(r => r.obj === S.p && r.id === id)?.row; r?.querySelector('select, button.on')?.focus({preventScroll: true}); }
    saveHashSoon();
  };
}
function buildGroupedParams(sec, sceneId){
  const filter = document.createElement('input');
  filter.type = 'search'; filter.className = 'pfilter'; filter.placeholder = 'Filter sliders…'; filter.setAttribute('aria-label', 'Filter sliders');
  sec.appendChild(filter);
  const mem = SETTINGS.sections || {}, subs = [], hides = SCENES[sceneId].hides;   // hides(p): sliders that do nothing with the values p
  for(const [g, defs] of groupParams(sceneId, S.p)){
    const key = 'Form & motion › ' + g, d = document.createElement('details');
    d.className = 'sub'; d.dataset.title = key; d.open = key in mem ? mem[key] : true;
    d.innerHTML = `<summary><span>${g}${/^Lens \d+$/.test(g) ? ' · ' + esc(lensLabel(S.p, +g.slice(5) - 1)) : ''} <small>${defs.length}</small></span></summary>`;
    d.querySelector('summary').addEventListener('click', ()=>setTimeout(()=>{ if(filter.value) return; (SETTINGS.sections || (SETTINGS.sections = {}))[key] = d.open; saveSettings(); syncCollapseBtn(); }, 0));
    for(const p of defs){
      const changed = SCENES[sceneId].textFor?.[0] === p[0] ? textForChanged(p[0]) : saveHashSoon;
      const r = sliderRow(p, S.p, hides ? () => { changed(); show(); } : changed);
      r.dataset.param = p[0]; d.appendChild(r);
    }
    sec.appendChild(d); subs.push(d);
  }
  function show(){
    const q = filter.value.trim().toLowerCase(), off = hides ? hides(S.p) : [];
    for(const d of subs){
      let any = false, n = 0;
      d.querySelectorAll('.row').forEach(r=>{ const used = !off.includes(r.dataset.param), hit = used && (!q || r.querySelector('label').textContent.toLowerCase().includes(q)); r.hidden = !hit; any = any || hit; if(used) n++; });
      d.hidden = !any;
      if(hides) d.querySelector('summary small').textContent = n;
      d.open = q ? true : (d.dataset.title in (SETTINGS.sections || {}) ? SETTINGS.sections[d.dataset.title] : true);
    }
  }
  filter.oninput = show;
  if(hides) show();
}
// how looks change: morph between presets, and the transition between visualizers and scenes (global settings)
function buildTransitionsSection(){
  const sec = section('Transitions', true);
  sec.innerHTML = `
    <div class="morphRow">
      <label class="tog"><input type="checkbox" id="morphTog" ${SETTINGS.morph?'checked':''}> Morph between presets</label>
      <input type="range" id="morphDur" min="0.2" max="12" step="0.1" value="${SETTINGS.morphDur}" aria-label="Morph time"><span id="morphDurV">${(+SETTINGS.morphDur).toFixed(1)}s</span>
    </div>
    <div class="erow" title="With Morph on, switching to another visualizer or a starter scene uses this transition, over the same time"><label for="xfKind">Between visualizers</label><select id="xfKind">${XF_KINDS.concat([['cut', 'Cut']]).map(([v, t])=>`<option value="${v}" ${v === SETTINGS.xfKind ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <div class="hint">With Morph on, a preset of the same visualizer morphs its sliders over the time set here (<kbd>M</kbd> toggles it), and another visualizer or a starter scene uses the transition above. Motion sets cross-fade over the same time.</div>`;
  sec.querySelector('#morphTog').onchange = e=>{ SETTINGS.morph = e.target.checked; saveSettings(); if(!SETTINGS.morph){ cancelMorph(); cancelXfade(); } buildPanel(); };
  sec.querySelector('#xfKind').onchange = e=>{ SETTINGS.xfKind = e.target.value; saveSettings(); };
  const md = sec.querySelector('#morphDur'), mdv = sec.querySelector('#morphDurV');
  md.oninput = ()=>{ SETTINGS.morphDur = +md.value; mdv.textContent = (+md.value).toFixed(1) + 's'; saveSettings(); };
  md.onchange = ()=>buildPanel();   // refresh the note in Presets and the Live tab's dot
}
function buildBankSection(){
  const sec = section('Presets', true);
  const L = bankList(S.scene), cur = S.bank|0;
  const keyFor = i => i < 9 ? String(i+1) : (i === 9 ? '0' : '');
  const favs = favList(), curFav = !!L[cur] && isFav(favs, S.scene, L[cur].name);
  const still = (e, i) => { const d = PTHUMBS[presetThumbKey(S.scene, i, e)]; return `<i class="pth" aria-hidden="true"${d ? ` style="background-image:url(${d})"` : ''}></i>`; };
  sec.innerHTML = `
    <div class="bank" id="bank">${L.map((e,i)=>`<button data-i="${i}" class="${i===cur?'on':''}${e.user?' user':''}" title="${esc(e.name)}${keyFor(i)?' (key '+keyFor(i)+')':''}${isFav(favs, S.scene, e.name)?' · favourite':''}">${still(e, i)}${keyFor(i)?`<kbd>${keyFor(i)}</kbd>`:''}<span>${esc(e.name)}</span>${isFav(favs, S.scene, e.name)?'<b class="pstar" aria-label="favourite">★</b>':''}</button>`).join('')}</div>
    <div class="hint morphNote">${SETTINGS.morph ? `Morph on · ${(+SETTINGS.morphDur).toFixed(1)} s` : 'Presets switch instantly'} · <button class="linkish" id="toTrans">Transitions…</button></div>
    <div class="prog mprog"><div id="morphProg"></div></div>
    <div class="saveRow">
      <input type="text" id="pName" placeholder="Name for a new preset" maxlength="40">
      <button id="pSave">Save new</button>
    </div>
    <div class="btns"><button id="pOver" ${L[cur]&&L[cur].user?'':'disabled'}>Overwrite this preset</button><button id="pDel" ${L[cur]&&L[cur].user?'':'disabled'}>Delete</button><button id="pFav" aria-pressed="${curFav}" title="Star this preset: favourites head the visualizer list">${curFav ? '★ Favourite' : '☆ Favourite'}</button></div>
    <div class="hint" id="pMsg"><kbd>1</kbd>–<kbd>0</kbd> load · <kbd>[</kbd> <kbd>]</kbd> previous / next · <kbd>M</kbd> morph on/off · <kbd>←</kbd> <kbd>→</kbd> visualizers. Your presets are saved in this browser.</div>`;
  sec.querySelectorAll('#bank button').forEach(b=>b.onclick = ()=>loadBank(+b.dataset.i));
  sec.querySelector('#pFav').onclick = ()=>{ const e = L[cur]; if(!e) return; toggleFav(favList(), S.scene, e.name); saveSettings(); buildPresetList(); buildPanel(); };
  sec.querySelector('#toTrans').onclick = ()=>{ setTab('live'); const t = panel.querySelector('details[data-title="Transitions"]'); if(t){ t.open = true; t.scrollIntoView({block: 'start'}); } };
  const msg = t=>{ sec.querySelector('#pMsg').textContent = t; };
  const snapshot = name=>{
    const {stay, ...bg} = clone(S.bg);   // whether Transparent carries over is about this session, not the preset
    return {name, p:clone(S.p), g:clone(S.g), pal:clone(S.pal), bg, txt:S.text ? clone(S.text) : undefined, drawn:S.drawn ? clone(S.drawn) : undefined};
  };
  sec.querySelector('#pSave').onclick = ()=>{
    cancelMorph();
    const inp = sec.querySelector('#pName');
    const list = USER[S.scene] || (USER[S.scene] = []);
    const name = inp.value.trim() || `${sc_name()} ${BANKS[S.scene].length + list.length + 1}`;
    list.push(snapshot(name));
    const ok = saveUser();
    S.bank = BANKS[S.scene].length + list.length - 1;
    buildPresetList(); buildPanel(); saveHash();
    if(!ok){ const m = document.getElementById('pMsg'); if(m) m.textContent = 'Saved for this session only: this browser is blocking storage.'; }
  };
  saveOnEnter(sec.querySelector('#pName'), sec.querySelector('#pSave'));
  sec.querySelector('#pOver').onclick = ()=>{
    const e = L[cur]; if(!e || !e.user) return;
    const ui = cur - BANKS[S.scene].length;
    USER[S.scene][ui] = snapshot(e.name); saveUser(); msg(`Updated "${e.name}".`);
  };
  sec.querySelector('#pDel').onclick = ()=>{
    const e = L[cur]; if(!e || !e.user) return;
    confirmDelete(sec.querySelector('#pDel'), ()=>{
      USER[S.scene].splice(cur - BANKS[S.scene].length, 1); saveUser();
      loadBank(Math.max(0, cur - 1), {instant:true, asSaved:true});   // show the preset that is now selected, not the deleted one's look
    });
  };
}
function showTypeSample(sec, font, str){
  const sample = sec.querySelector('#tSample');
  sample.style.fontFamily = '"'+font+'", "Arial Black", sans-serif';
  sample.style.fontWeight = FONT_WEIGHT[font] || '400';
  sample.textContent = str.trim() || 'Aa 0123';
  fontNote(sec.querySelector('#tFontNote'), font, str, near => { const fs = sec.querySelector('#tFont'); fs.value = near; fs.onchange(); });
}
function buildTextSection(){
  const sec = section('Text', true), img = +S.text.useImage === 1, offline = offlineFonts();
  sec.innerHTML = `<div class="seg" id="tSrc"><button data-v="0" class="${img ? '' : 'on'}">Words</button><button data-v="1" class="${img ? 'on' : ''}">Image</button></div>
    <div id="tWords" ${img ? 'hidden' : ''}><textarea id="tStr" rows="2" maxlength="80" spellcheck="false" aria-label="Text to show"></textarea>
    <div class="typePicker">
      <label for="tFont">Font</label>
      <select id="tFont">${Object.entries(TEXT_FONT_GROUPS).map(([group, fonts])=>
        `<optgroup label="${esc(group)}">${fonts.map(f=>`<option value="${esc(f)}">${esc(f)}${offline.includes(f) ? ' (online)' : ''}</option>`).join('')}</optgroup>`).join('')}</select>
      <button id="tPrev" aria-label="Previous font" title="Previous font">‹</button>
      <button id="tNext" aria-label="Next font" title="Next font">›</button>
    </div>
    <div id="tSample" aria-hidden="true"></div>
    <div class="hint warn fontGaps" id="tFontNote" role="status" hidden></div>
    <div id="tBatch" hidden>
      <label><input type="checkbox" id="tTogether"> Edit matching type together</label>
      <div class="hint" id="tTargets"></div>
    </div></div>
    <div id="tImage" ${img ? '' : 'hidden'}><div class="btns"><button id="tPick">${S.text.image ? 'Change image…' : 'Choose image…'}</button><input type="file" id="tFile" accept="image/*" hidden></div>
      ${S.text.image ? `<img class="tthumb" src="${esc(S.text.image)}" alt="Current image">` : ''}
      <div class="hint" id="tImgMsg">A logo or picture instead of words: PNG with transparency works best; on solid backgrounds the shape is found by brightness (use Invert if it comes out reversed). Drop an image on the page to load it too. It's stored with the look, scaled to 256 px.</div></div>`;
  sec.querySelectorAll('#tSrc button').forEach(b=>b.onclick = ()=>{ cancelMorph(); S.text.useImage = +b.dataset.v; buildPanel(); saveHashSoon(); });
  const ta = sec.querySelector('#tStr'), fs = sec.querySelector('#tFont');
  ta.value = S.text.str; fs.value = S.text.font;
  const together = sec.querySelector('#tTogether'), batch = sec.querySelector('#tBatch');
  // Freeze the selection while checked. Typing through another layer's text
  // must never bring that layer into a batch without the user's knowledge.
  let peers = [];
  function refreshType(){
    showTypeSample(sec,fs.value,ta.value);
    if(together.checked) return;
    peers = LAYERS.filter(l=>l.st!==S && !l.lock && textShown(l.st) && !+l.st.text.useImage && l.st.text.str===S.text.str);
    batch.hidden = !peers.length;
    sec.querySelector('#tTargets').textContent = 'Also change words and font on '+
      peers.map(l=>(LAYERS.indexOf(l)+1)+'. '+layerLabel(l)+(l.on?'':' (hidden)')).join(', ');
  }
  together.onchange = refreshType;
  function editType(key,value){
    cancelMorph();
    S.text[key] = value;
    if(together.checked) for(const l of peers) l.st.text[key] = value;
    refreshType();
    saveHashSoon();
  }
  // Update the model before a layer switch or project save. Only history is debounced.
  ta.oninput = ()=>editType('str',ta.value || ' ');
  fs.onchange = ()=>editType('font',fs.value);
  function stepFont(delta){
    fs.selectedIndex = (fs.selectedIndex + delta + fs.length) % fs.length;
    fs.onchange();
  }
  sec.querySelector('#tPrev').onclick = ()=>stepFont(-1);
  sec.querySelector('#tNext').onclick = ()=>stepFont(1);
  refreshType();
  const file = sec.querySelector('#tFile');
  sec.querySelector('#tPick').onclick = ()=>file.click();
  file.onchange = async ()=>{ const f = file.files && file.files[0]; file.value = ''; if(f) await useImageFile(f); };
  const words = sec.querySelector('#tWords'), image = sec.querySelector('#tImage');
  words.appendChild(sliderRow(['track','Letter spacing',-.1,.5,.005], S.text, saveHashSoon));
  words.appendChild(sliderRow(['lineH','Line height',.6,1.6,.01], S.text, saveHashSoon));
  image.appendChild(sliderRow(['imgThresh','Threshold',.02,.98,.01,.5], S.text, saveHashSoon));
  image.appendChild(sliderRow(['imgInvert','Invert',0,1,1,0,B], S.text, saveHashSoon));
  sec.appendChild(sliderRow(['x','Offset X',-3,3,.01], S.text, saveHashSoon));
  sec.appendChild(sliderRow(['y','Offset Y',-3,3,.01], S.text, saveHashSoon));
  if(!img){ const h = document.createElement('div'); h.className = 'hint'; h.textContent = 'Press Enter for a new line (up to 6 lines).'; words.appendChild(h); }
}
// an image file becomes a small data URL: a PNG (longest side 256 px) for the text visualizers; for the
// image cut-out a WebP with its transparency (longest side CUTOUT_MAX), PNG where WebP can't be written
const CUTOUT_MAX = 640;
async function imageFileToDataURL(f, max, type){
  const url = URL.createObjectURL(f);
  try{
    const img = await new Promise((res, rej)=>{ const i = new Image(); i.onload = ()=>res(i); i.onerror = ()=>rej(new Error('not an image this browser can read')); i.src = url; });
    const w = img.naturalWidth || 512, h = img.naturalHeight || 512, k = Math.min(1, (max || 256)/Math.max(w, h));
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w*k)); cv.height = Math.max(1, Math.round(h*k));
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return type === 'image/webp' ? cv.toDataURL('image/webp', .9) : cv.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}
async function useImageFile(f){
  const sc = SCENES[S.scene];
  if(sc.image){
    try{ const data = await imageFileToDataURL(f, CUTOUT_MAX, 'image/webp'); cancelMorph(); S.img = data; buildPanel(); saveHash(); }
    catch(e){ const m = document.getElementById('iMsg'); if(m) m.textContent = 'Couldn\u2019t use that file (' + e.message + ').'; }
    return;
  }
  if(!sc.text){ showLibraryMsg('Images work on Image cut-out, Gradient brush and the text visualizers: pick one (e.g. Image cut-out) and drop the image again.'); return; }
  try{ const data = await imageFileToDataURL(f); cancelMorph(); Object.assign(S.text, {useImage: 1, image: data}); if(sc.textFor) S.p[sc.textFor[0]] = sc.textFor[1]; buildPanel(); saveHash(); }
  catch(e){ const m = document.getElementById('tImgMsg'); if(m) m.textContent = 'Couldn\u2019t use that file (' + e.message + ').'; }
}
function buildImageSection(){
  const sec = section('Image', true), has = !!S.img;
  sec.innerHTML = `<div class="btns"><button id="iPick">${has ? 'Change image\u2026' : 'Choose image\u2026'}</button>${has ? '<button id="iClear">Remove</button>' : ''}<input type="file" id="iFile" accept="image/*" hidden></div>
    ${has ? `<img class="tthumb" src="${esc(S.img)}" alt="Current image">` : ''}
    <div class="hint" id="iMsg">A PNG cut-out with transparency works best; a picture on a plain ground can be keyed out with the layer's Key out controls. Drop an image on the page to load it too. It's kept with the look, its links and scenes, scaled to ${CUTOUT_MAX} px on the longest side.${has ? '' : ' Until you choose one, a stand-in figure shows.'}</div>`;
  const file = sec.querySelector('#iFile');
  sec.querySelector('#iPick').onclick = ()=>file.click();
  file.onchange = async ()=>{ const f = file.files && file.files[0]; file.value = ''; if(f) await useImageFile(f); };
  const clr = sec.querySelector('#iClear');
  if(clr) clr.onclick = ()=>{ cancelMorph(); S.img = ''; buildPanel(); saveHash(); };
}
function syncTextUI(){
  const ta = document.getElementById('tStr'), fs = document.getElementById('tFont');
  if(ta && document.activeElement !== ta) ta.value = S.text.str;
  if(fs){
    fs.value = S.text.font;
    showTypeSample(fs.closest('.sec'),fs.value,ta.value);
  }
}
function sc_name(){ return SCENES[S.scene].name; }
function copyText(txt, sel){ try{ navigator.clipboard.writeText(txt).then(()=>flash(sel,'Copied'), ()=>flash(sel,'Blocked')); }catch(e){ flash(sel,'Blocked'); } }
// copy text that is still on its way ({url, note}). Safari only lets a click copy if the write starts
// during the click, so the clipboard gets the promise; elsewhere, or if that's refused, copy once it arrives.
function copyLater(p, sel){
  const done = r => flash(sel, (r.url.length < 40 ? 'Copied ' + r.url.replace(/^https:\/\//, '') : 'Copied') + (r.note ? ' (' + r.note + ')' : ''), 3500);
  const plain = () => p.then(r => navigator.clipboard.writeText(r.url).then(() => done(r))).catch(() => flash(sel, 'Blocked'));
  try{
    if(typeof ClipboardItem !== 'function' || !navigator.clipboard.write) return plain();
    navigator.clipboard.write([new ClipboardItem({'text/plain': p.then(r => new Blob([r.url], {type: 'text/plain'}))})]).then(() => p.then(done), plain);
  }catch(e){ plain(); }
}
const flashBack = new WeakMap();   // a button's own label, kept while a flash shows, so flashes can overlap
function flash(sel, txt, ms = 900){
  const b = panel.querySelector(sel); if(!b) return;
  const f = flashBack.get(b) || {label: b.textContent};
  clearTimeout(f.timer); b.textContent = txt;
  f.timer = setTimeout(() => { b.textContent = f.label; flashBack.delete(b); }, ms);
  flashBack.set(b, f);
}

/* the visualizer list (#56): grouped, searchable, with a still of each visualizer (18c-thumbs.js) */
let visQuery = '';
const THUMBS = {};   // scene id -> data URL of its still
const thumbStyle = sc => THUMBS[sc] ? ` style="background-image:url(${THUMBS[sc]})"` : '';
function buildPresetList(){
  const ul = document.getElementById('presets'); ul.innerHTML='';
  let shown = 0;
  syncSetsButton();
  const hdr = t => { const h = document.createElement('li'); h.className = 'hdr'; h.setAttribute('role', 'presentation'); h.textContent = t; ul.appendChild(h); };
  // your starred presets first (#74), from any visualizer
  const favs = favEntries(favList(), visQuery);
  if(favs.length){ const h = document.createElement('li'); h.className = 'hdr'; h.setAttribute('role', 'presentation'); h.textContent = 'Favourites'; ul.appendChild(h); }
  for(const f of favs){
    const li = document.createElement('li'), on = !!S && S.scene === f.sc && (S.bank|0) === f.i, d = PTHUMBS[f.key] || THUMBS[f.sc];
    li.dataset.fav = f.key;
    li.draggable = true;   // onto a timeline lane, on this preset
    li.ondragstart = e => { e.dataTransfer.setData('text/x-gf-vis', f.sc + ':' + f.i); e.dataTransfer.effectAllowed = 'copy'; };
    li.innerHTML = `<span class="thumb"${d ? ` style="background-image:url(${d})"` : ''}></span><span class="nm"><span>${esc(f.name)}</span><small>\u2605 ${esc(SCENES[f.sc].name)}</small></span>`;
    li.title = `${f.name} \u00b7 ${SCENES[f.sc].name} \u00b7 favourite`;
    li.classList.toggle('on', on);
    li.tabIndex = 0; li.setAttribute('role', 'button'); li.setAttribute('aria-pressed', on ? 'true' : 'false');
    li.setAttribute('aria-label', `Favourite: ${SCENES[f.sc].name}, preset ${f.name}`);
    li.onclick = ()=>selectVisualizer(f.sc, f.i);
    li.onkeydown = e=>{ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); selectVisualizer(f.sc, f.i); } };
    ul.appendChild(li); shown++;
  }
  // then the forms, set by set (06c-sets.js). The one that is open is always listed; a search also finds those in sets that are off
  const on = offeredSets(), all = on.flatMap(s => s.ids), off = PICK_ORDER().filter(sc => !all.includes(sc));
  const lists = on.map(s => [s.name, s.ids]);
  if(visQuery.trim()) lists.push(['From sets that are off', off]);
  else if(S && off.includes(S.scene)) lists.unshift(['Open now', [S.scene]]);
  for(const [head, ids] of lists){ let headed = false; for(const sc of ids){
    const names = bankList(sc).map(e => e.name), m = visMatch(visQuery, SCENES[sc].name + ' ' + (DISCOVERY[sc] || ''), names);
    if(!m) continue;
    if(!headed){ headed = true; hdr(head); }
    const li = document.createElement('li'), on = !!S && S.scene===sc, n = names.length, pi = Math.max(0, m.preset);
    const sub = m.preset >= 0 ? '\u21b3 ' + esc(names[m.preset]) : `${n} presets`;   // a search that matched a preset opens it
    li.dataset.sc = sc;
    li.draggable = true;   // onto a timeline lane (14d-timeline.js)
    li.ondragstart = e => { e.dataTransfer.setData('text/x-gf-vis', sc + ':' + pi); e.dataTransfer.effectAllowed = 'copy'; };
    li.innerHTML = `<span class="thumb"${thumbStyle(sc)}></span><span class="nm"><span>${esc(SCENES[sc].name)}</span><small>${sub}${costTag(visCost(sc))}</small></span>`;
    li.title = `${SCENES[sc].name} \u00b7 ${SCENES[sc].kind === '3d' ? '3D' : '2D'} \u00b7 ${n} presets${costNote(visCost(sc))}`;
    li.classList.toggle('on', on);
    li.classList.toggle('inlayer', layered() && LAYERS.some(l=>l.st.scene===sc));
    // a real control for keyboards and screen readers: Tab to it, Enter or Space to open
    li.tabIndex = 0; li.setAttribute('role', 'button'); li.setAttribute('aria-pressed', on ? 'true' : 'false');
    li.setAttribute('aria-label', m.preset >= 0 ? `${SCENES[sc].name}, preset ${names[m.preset]}` : `${SCENES[sc].name}, ${n} presets${costNote(visCost(sc)).replace(' ·', ',')}`);
    li.onclick = ()=>selectVisualizer(sc, pi);
    li.onkeydown = e=>{ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); selectVisualizer(sc, pi); const n = document.querySelector('#presets li.on'); if(n) n.focus(); } };
    ul.appendChild(li); shown++;
  } }
  // matching scenes (starters and yours) follow the visualizers; clicking one loads it
  const scn = sceneList(), hits = sceneMatches(visQuery, scn, groupScenes(SCENE_DEFS, USER_SCN, STARTER_GROUPS, USER_GROUPS, SETTINGS.scFav));
  if(hits.length){ const h = document.createElement('li'); h.className = 'hdr'; h.setAttribute('role', 'presentation'); h.textContent = 'Scenes'; ul.appendChild(h); }
  for(const {i, group} of hits){
    const e = scn[i], n = e.layers.length, base = e.layers[0].vis || e.layers[0].st.scene, on = i === CUR_SCENE, cost = e.user ? '' : sceneCost(e.name);
    const li = document.createElement('li');
    li.dataset.scn = i;
    li.innerHTML = `<span class="thumb"${thumbStyle(base)}></span><span class="nm"><span>${esc(e.name)}</span><small>${esc(group || 'Scene')} \u00b7 ${n} layers${costTag(cost)}</small></span>`;
    li.title = `${e.name} \u00b7 scene \u00b7 ${n} layers${costNote(cost)}`;
    li.classList.toggle('on', on);
    li.tabIndex = 0; li.setAttribute('role', 'button'); li.setAttribute('aria-pressed', on ? 'true' : 'false');
    li.setAttribute('aria-label', `Scene ${e.name}, ${n} layers${costNote(cost).replace(' ·', ',')}`);
    li.onclick = ()=>loadScene(i);
    li.onkeydown = ev=>{ if(ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); loadScene(i); const k = document.querySelector('#presets li.on[data-scn]'); if(k) k.focus(); } };
    ul.appendChild(li); shown++;
  }
  if(!shown){ const li = document.createElement('li'); li.className = 'none'; li.textContent = 'No visualizer, preset or scene matches.'; ul.appendChild(li); }
  else if(!visQuery.trim() && off.length){
    const li = document.createElement('li'); li.className = 'none';
    li.innerHTML = `${off.length} more forms are in sets that are off. <button class="linkish">Choose sets</button>`;
    li.querySelector('button').onclick = openSets; ul.appendChild(li);
  }
  markMidi();
}
// the search box: type to filter, Enter opens the first match, \u2193 moves into the list, Esc clears
{
  const box = document.getElementById('visSearch');
  box.oninput = ()=>{ visQuery = box.value; buildPresetList(); };
  box.onkeydown = e=>{
    const first = document.querySelector('#presets li[data-sc], #presets li[data-scn]');   // the first match, visualizer or scene
    if(e.key === 'Enter' && first){ e.preventDefault(); first.click(); }
    else if(e.key === 'ArrowDown' && first){ e.preventDefault(); first.focus(); }
    else if(e.key === 'Escape'){ e.preventDefault(); if(box.value){ box.value = ''; visQuery = ''; buildPresetList(); } else box.blur(); }
  };
}
function applyState(next){
  next.aspect = S ? S.aspect : next.aspect; next.res = S ? S.res : next.res;
  if(S && S.scene === next.scene && SCENES[next.scene].image && !next.img) next.img = S.img || '';   // another preset keeps the picture
  if(S && S.scene === next.scene && S.drawn && !next.drawn) next.drawn = S.drawn;   // and your drawing
  if(!next.mo){
    if(S && S.mo && S.scene === next.scene) next.mo = S.mo;
    else { next.mo = motionFromSet(next.scene, 0, !!(S && S.mo && S.mo.on)); moFade = null; }
  }
  if(S && S.scene !== next.scene) perfKeepLayer(LAYERS[ACTIVE]);
  S = next;
  if(LAYERS[ACTIVE]) LAYERS[ACTIVE].st = S; else { LAYERS = [newLayer(S, BOTTOM)]; ACTIVE = 0; }
  buildPresetList(); buildPanel(); resize(); saveHash();
}
// Another preset of the same visualizer keeps a background you made transparent. One that was transparent in the
// preset itself is not your choice and stays behind; bg.stay remembers yours while passing through such a preset.
// Loading the same preset again (Reset to preset) brings its own background back.
function keepTransparent(next){
  if(!S || S.scene !== next.scene || (S.bank|0) === next.bank || !hasBg(S.scene)) return next;
  const now = morph ? morph.to.bg : S.bg, own = currentEntry().bg;
  if(now.mode === 2 && (now.stay || !own || own.mode !== 2)) Object.assign(next.bg, {mode: 2, stay: 1});
  return next;
}
function selectVisualizer(sc, idx){
  const next = keepTransparent(stateFromEntry(bankList(sc)[idx||0], idx||0));
  cancelMorph();
  // with Morph on, a different visualizer crossfades in (Between visualizers) instead of cutting
  const from = SETTINGS.morph && SETTINGS.xfKind !== 'cut' && sc !== S.scene && !recording ? xfSnapshot() : null;
  applyState(next);
  if(from) startXfade(from, SETTINGS.xfKind, SETTINGS.morphDur*1000);
}
function loadBank(idx, opts){
  const L = bankList(S.scene);
  if(idx < 0 || idx >= L.length) return;
  const target = stateFromEntry(L[idx], idx);
  if(!(opts && opts.asSaved)) keepTransparent(target);
  const instant = opts && opts.instant;
  if(SETTINGS.morph && !instant && target.scene === S.scene) startMorph(target);
  else { cancelMorph(); applyState(target); }
}
function loadPreset(i){ const pr = PRESETS[i]; selectVisualizer(pr.scene, BANKS[pr.scene].indexOf(pr)); }

