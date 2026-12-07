/* ============================================================================
   Gradient lens (#139): the Lenses list. A lens is a slot of controls (l1… l6);
   the scene uses the first p.lenses of them, in order. The list adds, removes
   and reorders lenses by moving the slots' values, so presets, links, motion
   and morphs see ordinary parameters.
   ========================================================================== */
const LENS_FIELDS = ['Shape', 'Op', 'X', 'Y', 'Size', 'Amt', 'Soft', 'Rim', 'Orbit', 'Breathe'];
const LENS_SHAPES = ['Circle', 'Ring', 'Horizon arc', 'Ellipse'], LENS_OPS = ['offset', 'invert', 'scale', 'radial'], LENS_MAX = 6;
const lensCount = p => Math.max(1, Math.min(LENS_MAX, Math.round(+p.lenses || 1)));
function lensSwap(p, i, j){ for(const f of LENS_FIELDS){ const a = 'l' + (i + 1) + f, b = 'l' + (j + 1) + f; const t = p[a]; p[a] = p[b]; p[b] = t; } }
// remove lens i: the ones after it move up, and its values go to the last slot as a spare
function lensRemove(p, i){ const n = lensCount(p); if(n < 2 || i < 0 || i >= n) return false; for(let k = i; k < LENS_MAX - 1; k++) lensSwap(p, k, k + 1); p.lenses = n - 1; return true; }
// add a lens: the next slot comes into use with the values it holds
function lensAdd(p){ const n = lensCount(p); if(n >= LENS_MAX) return false; p.lenses = n + 1; return true; }
function lensMove(p, i, d){ const n = lensCount(p), j = i + d; if(i < 0 || i >= n || j < 0 || j >= n) return false; lensSwap(p, i, j); return true; }
function lensLabel(p, i){ const k = 'l' + (i + 1); return `${LENS_SHAPES[Math.round(+p[k + 'Shape']) | 0] || LENS_SHAPES[0]}, ${LENS_OPS[Math.round(+p[k + 'Op']) | 0] || LENS_OPS[0]}`; }
function buildLensList(sec){
  const n = lensCount(S.p), box = document.createElement('div'); box.className = 'lensList';
  const rows = Array.from({length: n}, (_, i) => `<div class="lensRow" data-i="${i}"><span class="ln"><b>Lens ${i + 1}</b> ${esc(lensLabel(S.p, i))}</span><span class="lbtns">`
    + `<button data-a="up" title="Apply earlier" aria-label="Move lens ${i + 1} up" ${i === 0 ? 'disabled' : ''}>↑</button>`
    + `<button data-a="dn" title="Apply later" aria-label="Move lens ${i + 1} down" ${i === n - 1 ? 'disabled' : ''}>↓</button>`
    + `<button data-a="x" title="Remove this lens" aria-label="Remove lens ${i + 1}" ${n < 2 ? 'disabled' : ''}>×</button></span></div>`).join('');
  box.innerHTML = `<div class="hint">Lenses, applied in order: each changes the gradient inside its shape.</div>${rows}<button id="lensAdd" ${n >= LENS_MAX ? 'disabled' : ''}>+ Add a lens</button>`;
  const act = f => { cancelMorph(); if(f()){ buildPanel(); saveHash(); } };
  box.querySelectorAll('.lensRow').forEach(r => { const i = +r.dataset.i; r.querySelectorAll('button').forEach(b => b.onclick = () => {
    const a = b.dataset.a; act(() => a === 'up' ? lensMove(S.p, i, -1) : a === 'dn' ? lensMove(S.p, i, 1) : lensRemove(S.p, i)); }); });
  box.querySelector('#lensAdd').onclick = () => act(() => lensAdd(S.p));
  sec.appendChild(box);
}
