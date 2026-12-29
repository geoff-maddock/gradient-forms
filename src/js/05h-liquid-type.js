/* ============================================================================
   Liquid lettering: your words (or a logo picture) swollen into tubes of liquid metal, shiny balloon or flat ink, run together like
   something wet, with horns, drips and coral twigs growing out of them.
   The letters are shaped once, here, for each word and set of shape controls: joined, stretched, given their drips and twigs, and
   then blown up. Blowing up solves for the height of a stretched skin over the shape (minus its Laplacian is 2 everywhere), whose
   square root is a round tube on any stroke and one smooth swelling where strokes meet, with no crease down the middle as a bevel
   made from the distance to the edge would have. The shader only lights it, and lets it sway.
   ========================================================================== */
const LIQUID_KEYS = ['bold', 'arch', 'rough', 'webs', 'horns', 'drips', 'strings', 'twigs', 'twig', 'form'];
const liquidTex = new Map();   // word and shape -> {tex, box}, most recent last
const LIQUID_AREA = 560000;    // the most points a word is worked out on
const forgetLiquid = () => { for(const v of liquidTex.values()) gl.deleteTexture(v.tex); liquidTex.clear(); };   // a font or a picture has arrived: swell the words again

// a box blur, passes times, of a field that only counts where keep is set (the rest is filled from its neighbours)
function blurInside(a, keep, W, H, R, passes){
  const N = W*H, w = new Float32Array(N), t = new Float32Array(N), tw = new Float32Array(N); for(let i = 0; i < N; i++) w[i] = keep[i] ? 1 : 0;
  const line = (src, dst, o, step, len) => { let acc = 0; for(let k = 0; k <= R && k < len; k++) acc += src[o + k*step]; for(let k = 0; k < len; k++){ dst[o + k*step] = acc; if(k + R + 1 < len) acc += src[o + (k + R + 1)*step]; if(k - R >= 0) acc -= src[o + (k - R)*step]; } };
  for(let i = 0; i < N; i++) a[i] *= w[i];
  for(let p = 0; p < passes; p++){
    for(let y = 0; y < H; y++){ line(a, t, y*W, 1, W); line(w, tw, y*W, 1, W); }
    for(let x = 0; x < W; x++){ line(t, a, x, W, H); line(tw, w, x, W, H); }
    const k = 1/((2*R + 1)*(2*R + 1)); for(let i = 0; i < N; i++){ a[i] *= k; w[i] *= k; }
  }
  for(let i = 0; i < N; i++) a[i] = w[i] > 1e-3 ? a[i]/w[i] : 0;
}
// signed distance, in pixels, from a field that is negative inside and close to a distance near its edge
function trueDistance(d, W, H){
  const N = W*H, o = new Float64Array(N), n = new Float64Array(N), out = new Float32Array(N);
  for(let i = 0; i < N; i++){ o[i] = d[i] < 0 ? 0 : 1e20; n[i] = d[i] < 0 ? 1e20 : 0; }
  edt2d(o, W, H); edt2d(n, W, H); for(let i = 0; i < N; i++) out[i] = o[i] > 0 ? Math.sqrt(o[i]) - .5 : .5 - Math.sqrt(n[i]);
  return out;
}
const smoothMin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0)/k; return Math.min(a, b) - h*h*k*.25; };
function liquidShape(t, p, area = LIQUID_AREA){
  const T = buildTextField(t, 150, true), src = T.tex, SW = T.size[0], SH = T.size[1], SF = SW/T.box[0];
  const rnd = (i, k) => { const x = Math.sin(i*127.1 + k*311.7 + Math.round(p.form)*74.7)*43758.5453; return x - Math.floor(x); };
  const tall = 1 + Math.max(0, p.arch)*.75, up = .22 + .75*p.horns + .75*p.twig*(p.twigs > 0), down = .22 + 1.1*p.drips + .3*p.strings + .75*p.twig*(p.twigs > 0), sideW = .25 + .35*p.horns + .3*Math.abs(p.arch) + .85*p.twig*(p.twigs > 0);
  const bw = T.ink[0] + 2*sideW, bh = T.ink[1]*tall + up + down, F = Math.min(230, Math.sqrt(area/(bw*bh)), 3000/Math.max(bw, bh)), W = Math.ceil(bw*F), H = Math.ceil(bh*F), N = W*H, cx = sideW*F, cy = up*F + T.ink[1]*tall*F*.5;   // cx: the ink's left edge; cy: its middle
  const X = x => (x - W/2)/F, Y = y => (cy - y)/F;   // a pixel's place in em from the middle of the writing
  // slow noise from a few sines: the same everywhere, and smooth
  const wave = (x, y, k) => Math.sin(x*3.1 + 1.7*Math.sin(y*2.3 + k*1.9 + p.form) + k*4.1) * .6 + Math.sin(y*4.7 + 1.3*Math.sin(x*3.7 + k*2.7) + k*2.3 + p.form*1.3)*.4;
  const read = (x, y) => { let u = (x + T.box[0]/2)*SF - .5, v = (T.box[1]/2 - y)*SF - .5; const cu = Math.max(0, Math.min(SW - 1.001, u)), cv = Math.max(0, Math.min(SH - 1.001, v)), i = cu | 0, j = cv | 0, a = cu - i, b = cv - j, o = j*SW + i; return (src[o]*(1 - a) + src[o + 1]*a)*(1 - b) + (src[o + SW]*(1 - a) + src[o + SW + 1]*a)*b + Math.hypot(u - cu, v - cv)/SF; };
  // 1. the letters: outer ones taller and leaning out, every line a little unsteady
  let d = new Float32Array(N); const half = Math.max(.3, T.ink[0]/2);
  for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){
    let qx = X(x), qy = Y(y); const s = Math.min(1.2, Math.abs(qx)/half), g = 1 + p.arch*.75*s*s; qx -= p.arch*.22*Math.sign(qx)*s*s*(qy/g); qy /= g;
    const r = p.rough, o = y*W + x, guess = read(qx, qy)*Math.min(1, g); if(guess > .24 + .1*r){ d[o] = guess*F; continue; }   // nowhere near a letter
    qx += .055*r*wave(qx, qy, 1) + .018*r*wave(qx*2.7, qy*2.7, 3); qy += .055*r*wave(qx, qy, 2) + .018*r*wave(qx*2.7, qy*2.7, 4); d[y*W + x] = (read(qx, qy)*Math.min(1, g) - p.bold - .016*r*wave(qx*1.6, qy*1.6, 5))*F;
  }
  // 2. where strokes end: the lowest and highest ink of each stretch of columns
  const add = [];                                                        // tapering strokes to join on: x, y and radius at each point
  const ends = dir => { const out = []; const edge = new Int32Array(W).fill(-1); for(let x = 0; x < W; x++) for(let k = 0; k < H; k++){ const y = dir > 0 ? H - 1 - k : k; if(d[y*W + x] < -1){ edge[x] = y; break; } }
    const R = Math.round(.13*F); for(let x = 2; x < W - 2; x++){ if(edge[x] < 0) continue; let best = true, l = x, r = x; for(let k = -R; k <= R && best; k++){ const e = edge[x + k]; if(e === undefined || e < 0) continue; if((e - edge[x])*dir > 0 || (e === edge[x] && k < 0 && x + k > 0 && out.length && x + k <= out[out.length - 1].x)) best = false; } if(!best) continue; while(l > 0 && Math.abs(edge[l - 1] - edge[x]) < .02*F) l--; while(r < W - 1 && Math.abs(edge[r + 1] - edge[x]) < .02*F) r++; const m = (l + r) >> 1; if(out.length && m - out[out.length - 1].x < .09*F) continue; out.push({x: m, y: edge[m] < 0 ? edge[x] : edge[m], w: Math.min(.075*F, Math.max(.022*F, (r - l)*.5))}); } return out; };
  // horns: up from the tops, leaning away from the middle
  if(p.horns > .01) ends(-1).forEach((e, i) => { const side = Math.max(-1, Math.min(1, X(e.x)/half)), out = Math.abs(side), h = p.horns*F*(.16 + .5*out*out + .28*rnd(i, 1))*(rnd(i, 2) < .25 && out < .8 ? .25 : 1), lean = side*.5 + (rnd(i, 3) - .5)*.5, w = e.w*.95, pts = []; for(let k = 0; k <= 14; k++){ const s = k/14; pts.push([e.x + lean*h*s*(.5 + .6*s), e.y + w*1.3 - (h + w)*s, w*(1 - .62*s) + .006*F*Math.sin(s*7 + i)]); } add.push(pts); });
  // drips: a neck that thins, and what has gathered at its end
  const low = ends(1);
  if(p.drips > .01) low.forEach((e, i) => { if(rnd(i, 5) > .35 + p.drips*.65) return; const h = p.drips*F*(.14 + .75*rnd(i, 6)*rnd(i, 6) + .22*Math.abs(X(e.x)/half)), w = e.w*(.75 + .35*rnd(i, 7)), bead = w*(.25 + .32*rnd(i, 8)), pts = [], lean = X(e.x)/half*.22 + (rnd(i, 9) - .5)*.12; for(let k = 0; k <= 18; k++){ const s = k/18, neck = w*Math.pow(1 - s, 1.6)*1.05 + .009*F; pts.push([e.x + lean*h*s*s + .012*F*Math.sin(s*5 + i), e.y - w*1.2 + (h + w)*s, Math.max(neck, bead*Math.exp(-Math.pow((s - .95)*7, 2)))]); } add.push(pts); });
  // strings and drops: thin threads that hang between things, and what has already let go
  const loose = [];
  if(p.strings > .01) low.forEach((e, i) => { if(rnd(i, 11) > p.strings) return; const dir = rnd(i, 12) < .5 ? -1 : 1, L = F*(.14 + .16*rnd(i, 13)), pts = [], y0 = e.y - .1*F*(1 + rnd(i, 14)); for(let k = 0; k <= 16; k++){ const s = k/16, a = s*(1.9 + 1.1*rnd(i, 15)); pts.push([e.x + dir*L*.75*Math.sin(a), y0 + L*(1 - Math.cos(a)), F*(.007 + .014*Math.pow(1 - s, 3) + .008*Math.exp(-Math.pow((s - .97)*12, 2)))]); } add.push(pts);
    const r = F*(.011 + .016*rnd(i, 16)), dx = e.x - dir*F*(.1 + .1*rnd(i, 17)), dy = e.y - F*(.03 + .3*rnd(i, 18)); loose.push([dx, dy, r], [dx + F*.012, dy + F*.075, r*.55]); });
  // each stroke, a run of cones, joined with a soft edge
  const birth = new Float32Array(N), near = new Float32Array(N).fill(1e9);
  const lay = (pts, k, t0 = 0, t1 = 0) => { let x0 = W, x1 = 0, y0 = H, y1 = 0, rm = 0; for(const q of pts){ x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); rm = Math.max(rm, q[2]); } rm += k + 3; x0 = Math.max(0, Math.floor(x0 - rm)); x1 = Math.min(W - 1, Math.ceil(x1 + rm)); y0 = Math.max(0, Math.floor(y0 - rm)); y1 = Math.min(H - 1, Math.ceil(y1 + rm));
    for(let y = y0; y <= y1; y++) for(let x = x0; x <= x1; x++){ let b = 1e9, at = 0; for(let j = 0; j + 1 < pts.length || j === 0; j++){ const A = pts[j], B = pts[j + 1] || A, ex = B[0] - A[0], ey = B[1] - A[1], h = Math.max(0, Math.min(1, ((x - A[0])*ex + (y - A[1])*ey)/Math.max(ex*ex + ey*ey, 1e-6))), q = Math.hypot(x - A[0] - ex*h, y - A[1] - ey*h) - A[2] - (B[2] - A[2])*h; if(q < b){ b = q; at = j + h; } if(pts.length < 2) break; } const i = y*W + x; if(t1 && b < near[i] && b < 4){ near[i] = b; birth[i] = t0 + (t1 - t0)*at/(pts.length - 1); } if(b < k + 3) d[i] = k ? smoothMin(d[i], b, k) : Math.min(d[i], b); } };
  // bridges: a neck of metal from each letter to the next, where they come closest
  if(p.webs > .01) for(let c = 0; c + 1 < Math.min(T.chars, TEXT_CHARS); c++){ const A = T.pos.subarray(c*4, c*4 + 4), B = T.pos.subarray(c*4 + 4, c*4 + 8); if(Math.abs(A[1] - B[1]) > .3) continue;
    const mx = ((A[0] + A[2]/2 + B[0] - B[2]/2)/2), s = Math.min(1.2, Math.abs(mx)/half), g = 1 + p.arch*.75*s*s, spots = [];
    for(let k = 2; k < 23; k++){ const qy = A[1] + (k/24 - .5)*.95*A[3], x0 = Math.round((mx + p.arch*.22*Math.sign(mx)*s*s*qy)*F + W/2), y = Math.round(cy - qy*g*F), o = y*W; if(y < 2 || y > H - 3 || x0 < 2 || x0 > W - 3 || d[o + x0] < 0) continue; let l = x0, r = x0; const far = .32*F; while(l > 1 && x0 - l < far && d[o + l] > 0) l--; while(r < W - 2 && r - x0 < far && d[o + r] > 0) r++; if(x0 - l < far && r - x0 < far) spots.push([r - l + 6*rnd(c*31 + k, 31), l, r, y]); }
    spots.sort((a, b) => a[0] - b[0]); const best = spots[0]; if(!best) continue; const w = F*(.02 + .035*p.webs), tilt = (rnd(c, 32) - .5)*.08*F; for(const q of [best, ...(p.webs > .55 ? spots.filter(z => Math.abs(z[3] - best[3]) > .3*F).slice(0, 1) : [])]){ const pts = []; for(let k = 0; k <= 8; k++){ const t1 = k/8, e = 2*t1 - 1; pts.push([q[1] - w + (q[2] - q[1] + 2*w)*t1, q[3] + tilt*e + .02*F*(1 - e*e), w*(.42 + .75*e*e)]); } add.push(pts); } }
  for(const pts of add) lay(pts, .035*F);
  // 3. run together: gaps narrower than the webs fill in, but not the holes in the letters
  const web = p.webs*.055*F; let D = trueDistance(d, W, H);
  if(web > .6){
    const open = new Uint8Array(N), q = [0]; open[0] = 1; for(let h = 0; h < q.length; h++){ const i = q[h], x = i % W; for(const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if(j >= 0 && j < N && !open[j] && D[j] >= 0){ open[j] = 1; q.push(j); } }
    const far = new Float32Array(N); for(let i = 0; i < N; i++) far[i] = open[i] ? web - D[i] : 1; const back = trueDistance(far, W, H); for(let i = 0; i < N; i++) if(open[i]) D[i] = Math.min(D[i], Math.max(web - back[i], -2)); D = trueDistance(D, W, H);
  }
  // round off what is left, corners and all
  const all = new Uint8Array(N).fill(1), soft = Math.max(1, Math.round((.012 + .02*p.webs)*F*.6)); for(let i = 0; i < N; i++) D[i] = Math.max(-soft*3, Math.min(soft*3, D[i])); blurInside(D, all, W, H, soft, 3);
  // 4. coral: twigs that fork, set along the edge. They are drawn after the rounding, which would eat them
  d = D; const plain = trueDistance(D, W, H);
  if(p.twigs > .5 && p.twig > .01){
    const e2 = plain, rim = []; for(let y = 2; y < H - 2; y++) for(let x = 2; x < W - 2; x++) if(e2[y*W + x] < 0 && e2[y*W + x] > -1.2) rim.push(y*W + x); const used = [], body = e2, want = Math.round(p.twigs); d = D;
    for(let n = 0, tries = 0; n < want && tries < want*12 && rim.length; tries++){ const i = rim[Math.floor(rnd(tries, 21)*rim.length)], x = i % W, y = (i - x)/W, s = 4, gx = body[Math.min(N - 1, i + s)] - body[Math.max(0, i - s)], gy = (body[i + Math.min(s, H - 1 - y)*W] ?? 0) - (body[i - Math.min(s, y)*W] ?? 0), l = Math.hypot(gx, gy); if(l < .5 || used.some(u => Math.hypot(u[0] - x, u[1] - y) < .19*F)) continue; // how much room there is in front of it: a twig inside a letter stays small
      let room = 0; const reach = p.twig*F*.9; while(room < reach){ room += 3; const j = Math.round(y + gy/l*(room + 5))*W + Math.round(x + gx/l*(room + 5)); if(!(body[j] >= 0)) break; } const tip = body[Math.max(0, Math.min(H - 1, Math.round(y + gy/l*room*.55)))*W + Math.max(0, Math.min(W - 1, Math.round(x + gx/l*room*.55)))], clear = Math.min(room, tip*2.2); if(clear < .15*F) continue; used.push([x, y]); n++;
      const size = Math.min(p.twig*F*(.45 + .55*rnd(tries, 22)), clear*.8); let serial = tries*7;
      const branch = (bx, by, ang, len, w, deep, t0) => { const pts = [], bend = (rnd(++serial, 23) - .5)*1.5, steps = 7; let px = bx, py = by; for(let k = 0; k <= steps; k++){ const s = k/steps; pts.push([px, py, w*(1 - .38*s)*(1 + .14*Math.sin(k*2.4 + serial))]); const a = ang + bend*s + .22*Math.sin(k*1.9 + serial); px += Math.cos(a)*len/steps; py += Math.sin(a)*len/steps; }
        lay(pts, deep ? .004*F : .016*F, t0, t0 + .24);
        if(deep >= 3 || len < .05*F) return; const kids = deep < 2 ? 2 + (rnd(++serial, 24) < .55) : 2; for(let c = 0; c < kids; c++){ const from = c === 0 ? steps : Math.max(2, Math.round(steps*(.3 + .5*rnd(++serial, 25)))), at = pts[from], turn = (c === 0 ? .35 : c === 1 ? -.75 : .85)*(rnd(serial, 26) < .5 ? -1 : 1)*(.8 + .5*rnd(++serial, 27)); branch(at[0], at[1], ang + bend*.7 + turn, len*(.52 + .2*rnd(++serial, 28)), Math.max(w*.8, .0095*F), deep + 1, t0 + .24*from/steps); } };
      branch(x - gx/l*.02*F, y - gy/l*.02*F, Math.atan2(gy, gx), size*.6, Math.min(.021*F, size*.06 + .004*F), 0, .02); }
  }
  for(const q of loose) lay([q], 0);
  const far = trueDistance(d, W, H); for(let i = 0; i < N; i++) if(Math.abs(far[i]) > 2.5) d[i] = far[i];   // smooth by the edge, true away from it
  return {d, plain, birth, W, H, F, cx: W/2, cy};
}
// 5. blown up: solve for the skin, then smooth its slope so reflections run without a ripple
function liquidSwell(S){
  const {d, W, H} = S, N = W*H, u = new Float32Array(N), inside = new Uint8Array(N), red = [], black = [];
  for(let y = 1; y < H - 1; y++) for(let x = 1; x < W - 1; x++){ const i = y*W + x; if(d[i] < 0){ inside[i] = 1; ((x + y) & 1 ? red : black).push(i); } }
  const dist = trueDistance(d, W, H); for(let i = 0; i < N; i++) if(inside[i]) u[i] = -dist[i]*2;                 // somewhere to start from
  const om = 1.88; for(let k = 0; k < 90; k++) for(const L of [red, black]) for(let n = 0; n < L.length; n++){ const i = L[n]; u[i] += om*((u[i - 1] + u[i + 1] + u[i - W] + u[i + W] + 2)*.25 - u[i]); }
  const gx = new Float32Array(N), gy = new Float32Array(N), deep = new Uint8Array(N);
  for(const L of [red, black]) for(const i of L) if(inside[i - 1] && inside[i + 1] && inside[i - W] && inside[i + W]){ deep[i] = 1; gx[i] = (u[i + 1] - u[i - 1])*.5; gy[i] = (u[i + W] - u[i - W])*.5; }
  blurInside(gx, deep, W, H, 2, 3); blurInside(gy, deep, W, H, 2, 3); blurInside(u, inside, W, H, 1, 2);
  // close to the edge the height follows from the slope: on a tube of half width a, u = |slope| s + s² at s from the edge
  for(let i = 0; i < N; i++){ const s = Math.max(0, -d[i]), g = Math.hypot(gx[i], gy[i]), k = Math.min(1, s/5); u[i] = s <= 0 ? 0 : (g*s + s*s)*(1 - k) + u[i]*k; }
  return {u, gx, gy};
}
function liquidField(t, p, area){
  const S = liquidShape(t, p, area), {u, gx, gy} = liquidSwell(S), {W, H, F} = S, N = W*H, data = new Float32Array(N*8);
  // two pictures, one over the other: edge, height squared and slope; then when each part grew
  for(let i = 0; i < N; i++){ data[i*4] = S.d[i]/F; data[i*4 + 1] = u[i]/(F*F); data[i*4 + 2] = gx[i]/F; data[i*4 + 3] = -gy[i]/F; data[(N + i)*4] = S.birth[i]; data[(N + i)*4 + 1] = S.plain[i]/F; }
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H*2, 0, gl.RGBA, gl.FLOAT, data);
  for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return {tex, box:[W/F, H/F, S.cx/F, S.cy/F]};
}
// on unit 5 (12-render.js calls this for a form that reads uLiquid)
function bindLiquid(loc, st, ep){
  const t = st.text || TEXT_DEFAULT, p = Object.fromEntries(LIQUID_KEYS.map(k => [k, +ep[k] || 0])), key = textKey(t) + '\u0002' + LIQUID_KEYS.map(k => p[k].toFixed(3)).join(), dragging = !exportJob && !!document.querySelector('input[type=range]:active'); gl.activeTexture(gl.TEXTURE5);
  let e = liquidTex.get(key); liquidTex.delete(key); if(e && e.quick && !dragging){ gl.deleteTexture(e.tex); e = null; }
  if(!e || !gl.isTexture(e.tex)){ e = liquidField(t, p, dragging ? 110000 : undefined); e.quick = dragging; } else gl.bindTexture(gl.TEXTURE_2D, e.tex);   // coarse while a slider is held, so it keeps up
  liquidTex.set(key, e); while(liquidTex.size > 6){ const [k, v] = liquidTex.entries().next().value; gl.deleteTexture(v.tex); liquidTex.delete(k); }
  if(e.quick) setTimeout(requestDraw, 200);
  gl.uniform1i(loc.uLiquid, 5); if(loc.uLiquidBox) gl.uniform4fv(loc.uLiquidBox, e.box); gl.activeTexture(gl.TEXTURE0);
}
SCENES.liquidType = {
  name:'Liquid lettering', kind:'2d', bg:true, text:true, section:'text',
  params:[
    ['tsize','Text size',.2,2,.01,.8], ['stuff','Flat ink → balloon → liquid metal',0,2,.01,2], ['puff','How swollen',.2,2,.01,1],
    ['bold','Thinner → bolder',-.08,.12,.002,0,BUILT], ['arch','Outer letters reach up and down',-.6,1.2,.01,.35,BUILT], ['rough','Unsteady lines',0,2,.01,.8,BUILT], ['webs','Run together',0,1,.01,.4,BUILT],
    ['horns','Horns',0,1,.01,.45,BUILT], ['drips','Drips',0,1,.01,.45,BUILT], ['strings','Threads and drops',0,1,.01,.4,BUILT], ['twigs','Coral twigs',0,60,1,0,BUILT], ['twig','Twig length',.05,1,.01,.4,BUILT], ['form','Another set of drips and twigs',0,99,1,3,BUILT],
    ['sway','Letters flow',0,1,.01,.25], ['swayCycles','Flow cycles / loop',1,6,1,1,I], ['swim','Reflections move (cycles / loop)',0,6,1,1,I], ['liquid','Ripples in the reflections',0,1,.01,.25],
    ['appear','Melts away and back',0,1,.01,0], ['hold','Time shown',0,.95,.01,.6], ['grow','Twigs grow and draw back',0,1,.01,0],
    ['dark','Black in the metal',0,1,.01,.35], ['tint','Colour in the metal',0,1,.01,.4], ['spread','Colour span (palette)',0,2,.01,.8], ['ink','Colour (palette pos)',0,1,.005,0], ['gloss','Highlights',0,2,.01,1], ['halo','Shadow behind',0,1,.01,.55],
  ],
  groups:{tsize:'Layout', stuff:'Shape', puff:'Shape', bold:'Shape', arch:'Shape', rough:'Shape', webs:'Shape', horns:'Shape', drips:'Shape', strings:'Shape', twigs:'Shape', twig:'Shape', form:'Shape', sway:'Animation', swayCycles:'Animation', swim:'Animation', liquid:'Colour & shading', appear:'Animation', hold:'Animation', grow:'Animation', dark:'Colour & shading', tint:'Colour & shading', spread:'Colour & shading', ink:'Colour & shading', gloss:'Colour & shading', halo:'Colour & shading'},
  glsl: `
uniform sampler2D uLiquid;                                           // edge, height squared, slope; under it, when each part grew and the edge without twigs
uniform vec4 uLiquidBox;                                             // its size, and where the middle of the writing is in it, in letter heights
vec4 liquidAt(vec2 q, out vec2 born){
  q -= uTextOff; vec2 at = vec2(q.x + uLiquidBox.z, uLiquidBox.w - q.y), in1 = clamp(at, vec2(.004), uLiquidBox.xy - .004), uv = in1/uLiquidBox.xy; uv.y *= .5;
  vec4 o = texture(uLiquid, uv); born = texture(uLiquid, uv + vec2(0., .5)).rg; o.x += length(at - in1); return o;
}
// the room the metal reflects: a wide soft window above with a darker bar across it, a black band under the horizon, a thin bright
// line below that, and a dim floor. Round metal squeezes all of it into lines that run along each stroke
float room(vec3 R, float rip){
  float y = R.y*.78 - R.x*.36 + rip; float window = smoothstep(-.2, .16, y)*(.5 + .5*smoothstep(-.1, .34, y))*(1. - .55*smoothstep(.42, .95, y)), bar = smoothstep(.5, .58, y)*(1. - smoothstep(.62, .74, y));
  float line1 = smoothstep(-.5, -.43, y)*(1. - smoothstep(-.4, -.27, y)), line2 = smoothstep(-.86, -.8, y)*(1. - smoothstep(-.78, -.66, y)), floor1 = .2*smoothstep(-.3, -.75, y)*(1. - .7*smoothstep(-.8, -1., y));
  return window*.86 - bar*.42 + line1*.55 + line2*.42 + floor1 + .03;
}
vec3 image(vec2 p){
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.); float s = uTextFit*u_tsize, aa = pxEm(u_tsize)*.9, cyc = T*floor(u_swayCycles + .5); vec2 born, born2;
  vec2 q = p/s; vec2 w = vec2(sin(q.y*2.3 + cyc) + .5*sin(q.y*5.1 - cyc + 1.3 + q.x), sin(q.x*1.9 - cyc + .7) + .5*sin(q.x*4.3 + cyc + q.y*2.)); q += w*.035*u_sway;
  float x = abs(fract(uPhase + .5) - .5)*2., away = u_appear*smoothstep(u_hold, min(1., u_hold + .3), x), n1 = vnoise3(vec3(q*2.2, 4.)), n2 = vnoise3(vec3(q*7., 9.));
  q += (vec2(n1, vnoise3(vec3(q*2.2, 17.))) - .5)*.5*away*away; vec4 L = liquidAt(q, born); float d = L.x;
  float up = 1. - u_grow*(.5 - .5*cos(T)); if(u_grow > .001 && born.x > .001) d = max(d, (born.x - up)*.4);                                         // twigs shorter than they will be
  float gone = away*1.25, melt = smoothstep(gone - .25, gone + .001, n1*.75 + n2*.25 + .02) ; if(away > .001) d += (1. - melt)*.12*away;           // it goes in patches, thinning as it goes
  float cover = smoothstep(aa, -aa, d)*(away > .001 ? melt : 1.), low = liquidAt(q + vec2(-.012, .03), born2).x; float under = mix(exp(-max(born2.y, 0.)*13.), exp(-max(low, 0.)*13.), up*up);
  col = bgOver(col, vec3(0.), u_halo*.62*under*(1. - away)*(1. - .5*smoothstep(1., 0., u_stuff)));
  if(cover < .002) return bgDone(col);
  // on a tube the slope is -2x and the height is the root of a² - x², so this is the normal of a perfect round
  float h = sqrt(max(L.y, 0.)); vec3 N = normalize(vec3(-L.zw*.5*u_puff, h + .0015)), V = vec3(0., 0., 1.); float T1 = T*floor(u_swim + .5), slope = length(N.xy);
  float rip = (vnoise3(vec3(q*1.7 + .25*vec2(cos(T1), sin(T1)), 3.)) - .5)*1.1*u_liquid + (vnoise3(vec3(q*4.6, 7. + .5*sin(T1))) - .5)*.35*u_liquid + .1*sin(T1 + q.x*1.1)*step(.5, u_swim);
  vec3 R = reflect(-V, N); float edge = pow(1. - N.z, 3.), at = u_ink + u_spread*(.22*q.x/max(uTextInk.x*.5, .5) + .16*N.y + .18*rip + .1);
  float m = room(R, rip); vec3 hue1 = pal(at + uPhase*uPalCycles); hue1 /= max(max(hue1.r, max(hue1.g, hue1.b)), .2);
  m = mix(m, smoothstep(.1, .95, m)*m*1.25, u_dark); vec3 metal = m*mix(vec3(.93, .96, 1.), hue1, u_tint*(.35 + .65*(1. - smoothstep(.55, 1.05, m)))) + hue1*u_tint*.16*edge + .012;
  float spark = pow(max(dot(N, normalize(vec3(-.42, .62, .75))), 0.), 180.)*1.1 + .35*pow(max(dot(N, normalize(vec3(.5, -.45, .8))), 0.), 90.);
  metal += (spark*.7 + smoothstep(.86, .955, slope)*(1. - smoothstep(.965, .995, slope))*smoothstep(-aa*.6, -aa*2.4, d)*.5*(.6 + .4*N.y*N.y))*u_gloss;
  // balloon: its own colour, darker where it turns away, with a window and a glint in it
  vec3 own = pal(at*1. + uPhase*uPalCycles); float lamp = .5 + .5*dot(N, normalize(vec3(-.35, .75, .6))); vec3 skin = own*(.28 + .95*lamp*lamp) + own*own*.35*edge + (smoothstep(.55, .75, R.y*.9 - R.x*.4 + .4*rip)*.45*N.z + spark*1.2 + edge*.25)*u_gloss;
  vec3 flat1 = pal(u_ink + uPhase*uPalCycles)*(.95 + .07*N.y);
  vec3 c = u_stuff < 1. ? mix(flat1, skin, u_stuff) : mix(skin, metal, u_stuff - 1.); return bgDone(bgOver(col, clamp(c, 0., 1.), cover));
}`
};
PRESETS.push(
  TP('Bubble chrome','liquidType',{str:'MARROW',font:'Creepster',track:.03},{bold:-.02,horns:.55,drips:.55,arch:.5},['#7fd8d0','#d8a8e0','#6a7ae0','#f0c8e8'],{c0:'#033038',c1:'#0a5a72'},{loop:10,grain:0}),
  TP('Coral growth','liquidType',{str:'NYE',font:'Creepster',track:.2},{stuff:0,twigs:17,twig:.75,horns:0,drips:0,strings:0,arch:0,webs:0,bold:-.03,rough:1.3,sway:.35,halo:.5},['#e07cc8','#8a2a8a'],{c0:'#04424c',c1:'#1a86a8'},{loop:10,grain:0}),
  TP('Bubblegum balloon','liquidType',{str:'POP',font:'Luckiest Guy'},{stuff:1,horns:0,drips:0,strings:0,arch:.1,rough:.4,webs:.25,puff:1.1,bold:.03,spread:1.6,sway:.5},['#ff5fb0','#ff9ad8','#8a5cff','#5ad0ff'],{c0:'#fff0f8',c1:'#ffc8e6'},{loop:8,grain:0}),
  TP('Oil slick','liquidType',{str:'SLICK',font:'Creepster'},{tint:1,spread:2,dark:.75,liquid:.8,swim:2,arch:.5,drips:.7},['#19e0c8','#7a3cff','#ff4fa8','#ffb84a','#2a6cff'],{c0:'#050508',c1:'#16121f'},{loop:10,grain:0}),
  TP('Molten gold','liquidType',{str:'Honey',font:'UnifrakturCook'},{tint:1,spread:.3,ink:.1,dark:.35,drips:.8,horns:.2,strings:.6,webs:.5,arch:0},['#ffb52e','#ffe08a','#d8740c','#ffd05a'],{c0:'#1a0a06',c1:'#3a1a0a'},{loop:10,grain:0}),
  TP('Melting in and out','liquidType',{str:'Vapor',font:'Pacifico'},{appear:1,hold:.4,arch:.2,bold:-.01,sway:.5,tint:.5,spread:1.4},['#8ff5ea','#c08aff','#ff8ad0','#5a7aff'],{c0:'#12062a',c1:'#3a1258'},{loop:8,grain:0}),
);
