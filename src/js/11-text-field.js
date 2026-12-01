/* ---- text: signed distance field generation and GPU texture cache ---- */
const textCache = new Map();
const fontsRequested = new Set();
function textKey(t){ return [t.str, t.font, (+t.track).toFixed(3), (+t.lineH).toFixed(3)].join('\u0001'); }
function edt2d(grid, W, H){
  const n = Math.max(W, H), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const pass = (len)=>{
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for(let q = 1; q < len; q++){
      let s = ((f[q] + q*q) - (f[v[k]] + v[k]*v[k]))/(2*q - 2*v[k]);
      while(s <= z[k]){ k--; s = ((f[q] + q*q) - (f[v[k]] + v[k]*v[k]))/(2*q - 2*v[k]); }
      k++; v[k] = q; z[k] = s; z[k+1] = 1e20;
    }
    k = 0;
    for(let q = 0; q < len; q++){ while(z[k+1] < q) k++; d[q] = (q - v[k])*(q - v[k]) + f[v[k]]; }
  };
  for(let x = 0; x < W; x++){ for(let y = 0; y < H; y++) f[y] = grid[y*W + x]; pass(H); for(let y = 0; y < H; y++) grid[y*W + x] = d[y]; }
  for(let y = 0; y < H; y++){ for(let x = 0; x < W; x++) f[x] = grid[y*W + x]; pass(W); for(let x = 0; x < W; x++) grid[y*W + x] = d[x]; }
}
function buildTextField(t, F){
  F = F || 150;
  const fam = TEXT_FONTS.includes(t.font) ? t.font : 'Anton';
  const font = `${FONT_WEIGHT[fam] || '400'} ${F}px "${fam}", "Arial Black", sans-serif`;
  if(fam !== 'Arial Black' && document.fonts && !document.fonts.check(font) && !fontsRequested.has(font)){
    fontsRequested.add(font);
    document.fonts.load(font).then(()=>{ for(const [k, v] of textCache){ if(k.includes('\u0001' + t.font + '\u0001')){ gl.deleteTexture(v.tex); textCache.delete(k); } } requestDraw(); }).catch(()=>{});
  }
  const cv = document.createElement('canvas'), cx = cv.getContext('2d');
  cx.font = font;
  const lines = String(t.str || ' ').split('\n').slice(0, 6).map(l => l.length ? l : ' ');
  const track = (+t.track || 0)*F, lineH = (+t.lineH || 1)*F*1.15;
  let id = 0;
  const layout = lines.map(line=>{
    const pos = []; let x = 0;
    for(const ch of [...line]){ const w = cx.measureText(ch).width; pos.push({ch, x, w, id: ch.trim() ? id++ : -1}); x += w + track; }
    return {pos, w: Math.max(1, x - track)};
  });
  const inkW = Math.max(...layout.map(l => l.w)), inkH = lines.length*lineH;
  const pad = Math.round(F*.55);
  const W = Math.ceil(inkW + 2*pad), H = Math.ceil(inkH + 2*pad);
  if(W > 2048 && F > 40) return buildTextField(t, Math.floor(F*2000/W));
  cv.width = W; cv.height = H;
  cx.font = font; cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H); cx.fillStyle = '#fff'; cx.textBaseline = 'middle';
  const idRow = [];
  layout.forEach((l, li)=>{
    const y = pad + (li + .5)*lineH, x0 = pad + (inkW - l.w)/2;
    for(const p of l.pos) if(p.id >= 0) cx.fillText(p.ch, x0 + p.x, y);
    const row = new Float32Array(W), vis = l.pos.filter(p => p.id >= 0);
    for(let x = 0; x < W; x++){
      let best = 0, bd = 1e9;
      for(const p of vis){ const c = x0 + p.x + p.w/2, dd = Math.abs(x - c) - p.w/2; if(dd < bd){ bd = dd; best = p.id; } }
      row[x] = best;
    }
    idRow.push(row);
  });
  const px = cx.getImageData(0, 0, W, H).data;
  const N = W*H, outG = new Float64Array(N), inG = new Float64Array(N);
  for(let i = 0; i < N; i++){ const inside = px[i*4] > 127; outG[i] = inside ? 0 : 1e20; inG[i] = inside ? 1e20 : 0; }
  edt2d(outG, W, H); edt2d(inG, W, H);
  // signed distance in pixels, then smoothed to remove the stair-steps a binary edge leaves on curves
  let sdf = new Float32Array(N);
  for(let i = 0; i < N; i++) sdf[i] = outG[i] > 0 ? Math.sqrt(outG[i]) - .5 : -(Math.sqrt(inG[i]) - .5);
  const tmp = new Float32Array(N), R = 2, inv = 1/(2*R + 1);
  for(let pass = 0; pass < 2; pass++){
    for(let y = 0; y < H; y++){ const o = y*W; for(let x = 0; x < W; x++){ let acc = 0; for(let k = -R; k <= R; k++){ const xx = Math.min(W - 1, Math.max(0, x + k)); acc += sdf[o + xx]; } tmp[o + x] = acc*inv; } }
    for(let x = 0; x < W; x++){ for(let y = 0; y < H; y++){ let acc = 0; for(let k = -R; k <= R; k++){ const yy = Math.min(H - 1, Math.max(0, y + k)); acc += tmp[yy*W + x]; } sdf[y*W + x] = acc*inv; } }
  }
  const data = new Float32Array(N*2);
  for(let y = 0; y < H; y++){
    const li = Math.max(0, Math.min(lines.length - 1, Math.floor((y - pad)/lineH)));
    const row = idRow[li];
    for(let x = 0; x < W; x++){
      const i = y*W + x;
      data[i*2] = sdf[i]/F; data[i*2 + 1] = row[x];
    }
  }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, W, H, 0, gl.RG, gl.FLOAT, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return {tex, box:[W/F, H/F], size:[W, H], ink:[inkW/F, inkH/F], chars:id};
}
function getTextField(t){
  const key = textKey(t);
  let e = textCache.get(key);
  if(e){ textCache.delete(key); textCache.set(key, e); return e; }
  e = buildTextField(t);
  textCache.set(key, e);
  while(textCache.size > 24){ const [k, v] = textCache.entries().next().value; gl.deleteTexture(v.tex); textCache.delete(k); }
  return e;
}
function bindText(st, loc){
  const T = getTextField(st.text || TEXT_DEFAULT);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, T.tex);
  if(loc.uText) gl.uniform1i(loc.uText, 0);
  if(loc.uTextBox) gl.uniform2f(loc.uTextBox, T.box[0], T.box[1]);
  if(loc.uTextTexSize) gl.uniform2f(loc.uTextTexSize, T.size[0], T.size[1]);
  if(loc.uTextInk) gl.uniform2f(loc.uTextInk, T.ink[0], T.ink[1]);
  if(loc.uCharCount) gl.uniform1f(loc.uCharCount, T.chars);
  const tx = st.text || TEXT_DEFAULT;
  if(loc.uTextOff) gl.uniform2f(loc.uTextOff, +tx.x || 0, +tx.y || 0);
  const ar = viewW()/viewH();
  if(loc.uTextFit) gl.uniform1f(loc.uTextFit, Math.min(.88*ar/(T.ink[0]/2), .62/(T.ink[1]/2)));
}
