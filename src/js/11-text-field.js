/* ---- text: signed distance field generation and GPU texture cache ---- */
const textCache = new Map();
// forget the fields drawn with a font, so they're drawn again
function dropText(fam){
  for(const [k, v] of textCache) if(k.includes('\u0001' + fam + '\u0001')){ gl.deleteTexture(v.tex); textCache.delete(k); }
  forgetLiquid(); forgetNames(); requestDraw();
}
let hashMemo = ['', 0];
function strHash(s){ if(hashMemo[0] === s) return hashMemo[1]; let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } hashMemo = [s, h >>> 0]; return h >>> 0; }
function textKey(t){
  if(+t.useImage && t.image && SAFE_IMAGE.test(t.image)) return ['img', strHash(t.image), t.image.length, (+t.imgThresh).toFixed(3), +t.imgInvert ? 1 : 0].join('\u0001');
  return [t.str, t.font, (+t.track).toFixed(3), (+t.lineH).toFixed(3)].join('\u0001');
}
/* images for the text visualizers: decoded once per data URL; when one finishes loading, the
   placeholder fields are dropped so the real one is built on the next frame */
const imageCache = new Map();
function getImage(url){
  let e = imageCache.get(url);
  if(!e){
    e = {img: new Image(), ok: false};
    e.img.onload = ()=>{ e.ok = true; for(const [k, v] of textCache) if(k.startsWith('img\u0001')){ gl.deleteTexture(v.tex); textCache.delete(k); } forgetLiquid(); requestDraw(); };
    e.img.src = url; imageCache.set(url, e);
  }
  return e.ok ? e.img : null;
}
// connected shapes of a mask, left to right; each column gets the index of the nearest shape (like letters)
function labelParts(inside, W, H){
  const N = W*H, lab = new Int32Array(N).fill(-1), parts = [], stack = [], minArea = Math.max(12, N*.0004);
  for(let i = 0; i < N; i++){
    if(!inside[i] || lab[i] >= 0) continue;
    const id = parts.length; let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0; stack.push(i); lab[i] = id;
    while(stack.length){
      const j = stack.pop(), x = j % W, y = (j - x)/W; n++; if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y;
      for(const k of [j - 1, j + 1, j - W, j + W]){ if(k < 0 || k >= N || (k === j - 1 && x === 0) || (k === j + 1 && x === W - 1)) continue; if(inside[k] && lab[k] < 0){ lab[k] = id; stack.push(k); } }
    }
    parts.push({n, x0, x1, y0, y1});
  }
  const big = parts.filter(p => p.n >= minArea).sort((a, b)=>(a.x0 + a.x1) - (b.x0 + b.x1));
  const col = new Float32Array(W);
  for(let x = 0; x < W; x++){ let best = 0, bd = 1e9; big.forEach((p, i)=>{ const d = x < p.x0 ? p.x0 - x : x > p.x1 ? x - p.x1 : 0; if(d < bd){ bd = d; best = i; } }); col[x] = best; }
  return {count: Math.max(1, big.length), col, big};
}
// a logo or picture as a distance field: the image height is one em (unless very wide); inside is
// opaque pixels for images with transparency, else bright pixels (dark-on-light is detected from
// the border), and Invert flips it
function buildImageField(t, img, keep){
  const F = 220, iw = img.naturalWidth || 512, ih = img.naturalHeight || 512, ar = iw/ih;
  let dh = F, dw = F*ar; if(dw > 1800){ dw = 1800; dh = dw/ar; }
  const pad = Math.round(F*.55), W = Math.ceil(dw + 2*pad), H = Math.ceil(dh + 2*pad);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', {willReadFrequently: true}); cx.drawImage(img, pad, pad, dw, dh);
  const px = cx.getImageData(0, 0, W, H).data, N = W*H;
  let clear = 0, border = 0, bn = 0;
  for(let y = pad; y < pad + dh; y++) for(let x = pad; x < pad + dw; x++){
    const i = (Math.floor(y)*W + Math.floor(x))*4; if(px[i + 3] < 250) clear++;
    if(y < pad + 2 || y > pad + dh - 3 || x < pad + 2 || x > pad + dw - 3){ border += (px[i] + px[i + 1] + px[i + 2])/765; bn++; }
  }
  const useAlpha = clear > dw*dh*.05, darkOnLight = !useAlpha && bn && border/bn > .5;
  const flip = (darkOnLight ? 1 : 0) ^ (+t.imgInvert ? 1 : 0), thr = Math.max(.01, Math.min(.99, +t.imgThresh || .5)), inside = new Uint8Array(N);
  for(let i = 0; i < N; i++){
    const a = px[i*4 + 3]/255, m = useAlpha ? a : a*(.299*px[i*4] + .587*px[i*4 + 1] + .114*px[i*4 + 2])/255 + (1 - a)*(darkOnLight ? 1 : 0);
    inside[i] = ((flip ? 1 - m : m) > thr) ? 1 : 0;
  }
  const parts = labelParts(inside, W, H);
  const tex = sdfTexture(inside, x => parts.col[x], W, H, F, keep);
  const pos = charBuf(); parts.big.forEach((p, i)=>setChar(pos, i, ((p.x0 + p.x1 + 1)/2 - W/2)/F, (H/2 - (p.y0 + p.y1 + 1)/2)/F, (p.x1 - p.x0 + 1)/F, (p.y1 - p.y0 + 1)/F));
  return {tex, box:[W/F, H/F], size:[W, H], ink:[dw/F, dh/F], chars: parts.count, pos};
}
// each letter's (or shape's) centre, width and height in em from the field's centre, for uChars
const charBuf = () => new Float32Array(TEXT_CHARS*4);
function setChar(buf, i, x, y, w, h){ if(i < 0 || i >= TEXT_CHARS) return; buf.set([x, y, w, h], i*4); }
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
// signed distance field texture from an inside/outside mask: R = distance in em (negative inside),
// G = part index (letter, or connected shape of an image) from idAt(x, y)
// keep: give the numbers back instead of a texture (Liquid lettering builds on them, 05h-liquid-type.js)
function sdfTexture(inside, idAt, W, H, F, keep){
  const N = W*H, outG = new Float64Array(N), inG = new Float64Array(N);
  for(let i = 0; i < N; i++){ outG[i] = inside[i] ? 0 : 1e20; inG[i] = inside[i] ? 1e20 : 0; }
  edt2d(outG, W, H); edt2d(inG, W, H);
  // signed distance in pixels, then smoothed to remove the stair-steps a binary edge leaves on curves
  let sdf = new Float32Array(N);
  for(let i = 0; i < N; i++) sdf[i] = outG[i] > 0 ? Math.sqrt(outG[i]) - .5 : -(Math.sqrt(inG[i]) - .5);
  const tmp = new Float32Array(N), R = 2, inv = 1/(2*R + 1);
  for(let pass = 0; pass < 2; pass++){
    for(let y = 0; y < H; y++){ const o = y*W; for(let x = 0; x < W; x++){ let acc = 0; for(let k = -R; k <= R; k++){ const xx = Math.min(W - 1, Math.max(0, x + k)); acc += sdf[o + xx]; } tmp[o + x] = acc*inv; } }
    for(let x = 0; x < W; x++){ for(let y = 0; y < H; y++){ let acc = 0; for(let k = -R; k <= R; k++){ const yy = Math.min(H - 1, Math.max(0, y + k)); acc += tmp[yy*W + x]; } sdf[y*W + x] = acc*inv; } }
  }
  if(keep){ for(let i = 0; i < N; i++) sdf[i] /= F; return sdf; }
  const data = new Float32Array(N*2);
  for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){ const i = y*W + x; data[i*2] = sdf[i]/F; data[i*2 + 1] = idAt(x, y); }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, W, H, 0, gl.RG, gl.FLOAT, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}
function buildTextField(t, F, keep){
  if(+t.useImage && t.image && SAFE_IMAGE.test(t.image)){ const img = getImage(t.image); if(img) return buildImageField(t, img, keep); t = Object.assign({}, t, {str: ' '}); }   // blank until the image has loaded
  F = F || 150;
  const fam = TEXT_FONTS.includes(t.font) ? t.font : 'Anton';
  const font = `${FONT_WEIGHT[fam] || '400'} ${F}px ${FONTS_OUT.has(fam) ? '' : `"${fam}", `}"Arial Black", sans-serif`;
  if(!fontReady(fam, t.str)) loadFont(fam, t.str).then(()=>dropText(t.font));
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
  if(W > 2048 && F > 40) return buildTextField(t, Math.floor(F*2000/W), keep);
  cv.width = W; cv.height = H;
  cx.font = font; cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H); cx.fillStyle = '#fff'; cx.textBaseline = 'middle';
  const idRow = [], pos = charBuf();
  layout.forEach((l, li)=>{
    const y = pad + (li + .5)*lineH, x0 = pad + (inkW - l.w)/2;
    for(const p of l.pos) if(p.id >= 0){ cx.fillText(p.ch, x0 + p.x, y); setChar(pos, p.id, (x0 + p.x + p.w/2 - W/2)/F, (H/2 - y)/F, p.w/F, lineH/F); }
    const row = new Float32Array(W), vis = l.pos.filter(p => p.id >= 0);
    for(let x = 0; x < W; x++){
      let best = 0, bd = 1e9;
      for(const p of vis){ const c = x0 + p.x + p.w/2, dd = Math.abs(x - c) - p.w/2; if(dd < bd){ bd = dd; best = p.id; } }
      row[x] = best;
    }
    idRow.push(row);
  });
  const px = cx.getImageData(0, 0, W, H).data, N = W*H, inside = new Uint8Array(N);
  for(let i = 0; i < N; i++) inside[i] = px[i*4] > 127 ? 1 : 0;
  const tex = sdfTexture(inside, (x, y)=>idRow[Math.max(0, Math.min(lines.length - 1, Math.floor((y - pad)/lineH)))][x], W, H, F, keep);
  return {tex, box:[W/F, H/F], size:[W, H], ink:[inkW/F, inkH/F], chars:id, pos};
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
// Match buildTextField's non-space glyph IDs across all six lines.
// Pack the editor's 80 characters into 20 vec4 uniforms.
function revealWords(str){
  const ids=new Float32Array(80);
  let count=0, i=0;
  for(const word of str.split('\n').slice(0,6).join(' ').match(/\S+/gu) || []){
    for(const ch of word) ids[i++]=count;
    count++;
  }
  return {ids,count};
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
  if(loc.uChars) gl.uniform4fv(loc.uChars, T.pos);
  const tx = st.text || TEXT_DEFAULT;
  if(loc.uWordIds){
    const words=T.words ||= revealWords(+tx.useImage && tx.image ? '' : String(tx.str || ''));
    gl.uniform4fv(loc.uWordIds,words.ids);
    gl.uniform1f(loc.uWordCount,words.count);
  }
  if(loc.uTextOff) gl.uniform2f(loc.uTextOff, +tx.x || 0, +tx.y || 0);
  const ar = viewW()/viewH();
  if(loc.uTextFit) gl.uniform1f(loc.uTextFit, Math.min(.88*ar/(T.ink[0]/2), .62/(T.ink[1]/2)));
}

/* the image cut-out (#125): its picture as an RGBA texture on unit 3, premultiplied (so filtering doesn't
   fringe the edges), mipmapped (so it shrinks cleanly) and flipped (uv.y runs up). A few are kept. */
const cutoutTex = new Map();
let cutoutOk = '';   // the last picture that passed the data-URL check (checked once, not every frame)
function getCutoutTex(url){
  let e = cutoutTex.get(url);
  if(e){ cutoutTex.delete(url); cutoutTex.set(url, e); return e; }
  const img = getImage(url); if(!img) return null;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  e = {tex, w: img.naturalWidth || 1, h: img.naturalHeight || 1};
  cutoutTex.set(url, e);
  while(cutoutTex.size > 6){ const [k, v] = cutoutTex.entries().next().value; gl.deleteTexture(v.tex); cutoutTex.delete(k); }
  return e;
}
function bindCutout(st, loc, ph){
  const clip = st.video ? videoPicture(st, ph) : null;   // a video file takes the picture's place (11b-video.js)
  let url = !st.video && typeof st.img === 'string' ? st.img : '';
  if(url && url !== cutoutOk){ if(SAFE_IMAGE.test(url)) cutoutOk = url; else url = ''; }
  const e = clip?.tex ? clip : url ? getCutoutTex(url) : null; if(clip === 'wait') url = clip;
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, e ? e.tex : null); gl.activeTexture(gl.TEXTURE0);
  if(loc.uImg) gl.uniform1i(loc.uImg, 3);
  if(loc.uImgSize) gl.uniform2f(loc.uImgSize, e ? e.w : 512, e ? e.h : 512);
  if(loc.uImgOn) gl.uniform1f(loc.uImgOn, e ? 1 : url ? -1 : 0);
}
