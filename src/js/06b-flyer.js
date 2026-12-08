/* ============================================================================
   Flyers (the Gradient Flyers offshoot): show details set as animated type over
   the visual. Each layout is a pure function of a 2D context, the frame size
   and the loop phase, so it loops seamlessly and exports frame-exactly; 12c
   draws it into a canvas and lays it over every frame (preview, PNG, video, GIF).
   Motion uses whole cycles per loop: sin(TAU*(k*p + off)) with integer k,
   fract(k*p) for things that travel, and fseg() for stepwise glitches.
   ========================================================================== */
const FLYER_KEY = 'gradientFlyers.flyer.v1';
const FLYER_DEFAULT = {
  presenter:'BXC × LAZERCRUNK present',
  heads:'Baseck | Live · Los Angeles\nXanopticon | Live · San Francisco',
  support:'Frogonbough · Keebs · Cutups',
  extra:'Live + DJ sets all night · Lasers + visuals by Keebs',
  date:'Sat Dec 12 2026',
  venue:'Collapse · Pittsburgh',
  times:'Doors 9:30 · Music 10PM–3AM',
  details:'21+ · BYOB · $20 · Free water!',
  tickets:'tickets.mnmlevents.com',
  tagline:'a brain-defrag hyper-on-experience lazer rave',
  banner:"Cutups' 50th Birthday Bash",
  badge:'50 years',
};
// earlier defaults: a saved flyer still holding one of these takes the new default instead
const FLYER_OLD_DEFAULTS = {extra:['Lasers + visuals by Keebs'], details:['21+ · BYOB · $20']};
const FLYER_FIELDS = [
  ['presenter','Presented by'], ['heads','Headliners (one per line: Name | tag)', 'area'], ['support','Support'], ['extra','Extra line'],
  ['date','Date'], ['venue','Venue · city'], ['times','Times'], ['details','Entry details'], ['tickets','Tickets'],
  ['tagline','Tagline (Signal corruption)'], ['banner','Banner (Birthday blast)'], ['badge','Badge (Birthday blast)'],
];
// fonts the layouts use: all are in the page's Google Fonts link, with system fallbacks
const FLYER_FONTS = {'Rubik Mono One':'400', 'Space Grotesk':'700', 'Bungee':'400', 'Archivo Black':'400', 'Anton':'400', 'Press Start 2P':'400',
  'Bebas Neue':'400', 'Monoton':'400', 'Orbitron':'900', 'Playfair Display':'900'};
const FLYER_MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Courier New", monospace';

const TAU = Math.PI*2;
const fwave = (p, k, off) => Math.sin(TAU*(k*p + (off || 0)));
const ffract = x => x - Math.floor(x);
const fseg = (p, n) => ((Math.floor(p*n) % n) + n) % n;   // which of n equal steps of the loop
function fhash(i, salt){ return ffract(Math.sin((i + 1)*127.1 + (salt || 0)*311.7)*43758.5453); }
const fclamp = (x, a, b) => Math.max(a, Math.min(b, x));
function ffont(fam, size){
  if(fam === 'mono') return `700 ${Math.max(1, size).toFixed(1)}px ${FLYER_MONO}`;
  return `${FLYER_FONTS[fam] || '400'} ${Math.max(1, size).toFixed(1)}px "${fam}", "Arial Black", Impact, sans-serif`;
}
function ftrack(ctx, px){ if('letterSpacing' in ctx) ctx.letterSpacing = (px || 0).toFixed(1) + 'px'; }
// set the font, shrinking it until the text fits maxW; returns the size used
function ffit(ctx, text, fam, size, maxW, track){
  ctx.font = ffont(fam, size); ftrack(ctx, (track || 0)*size);
  const w = ctx.measureText(text).width;
  if(maxW && w > maxW){ size *= maxW/w; ctx.font = ffont(fam, size); ftrack(ctx, (track || 0)*size); }
  return size;
}
// one line of type: o = {fam, size, color, align, maxW, track, stroke, strokeW, alpha}
function ftext(ctx, text, x, y, o){
  const size = ffit(ctx, text, o.fam, o.size, o.maxW, o.track);
  ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
  if(o.alpha != null) ctx.globalAlpha = o.alpha;
  if(o.stroke){ ctx.lineJoin = 'round'; ctx.lineWidth = (o.strokeW || .12)*size; ctx.strokeStyle = o.stroke; ctx.strokeText(text, x, y); }
  if(o.color){ ctx.fillStyle = o.color; ctx.fillText(text, x, y); }
  if(o.alpha != null) ctx.globalAlpha = 1;
  return size;
}
function frrect(ctx, x, y, w, h, r){
  r = Math.min(r, w/2, h/2);
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// "Name | tag" lines → [{name, tag}]
function flyerHeads(f){
  return String(f.heads || '').split('\n').map(l => l.split('|')).map(([n, t]) => ({name: (n || '').trim(), tag: (t || '').trim()})).filter(h => h.name).slice(0, 4);
}
const up = s => String(s || '').toUpperCase();
// y centres for n items spread over [a, b] (fractions of H)
const fspread = (i, n, a, b) => n <= 1 ? (a + b)/2 : a + (b - a)*i/(n - 1);
// scanlines and a slow rolling bright band (one pass per loop)
function fscan(ctx, W, H, s, p, alpha){
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  const step = Math.max(2, 4*s);
  for(let y = 0; y < H; y += step) ctx.fillRect(0, y, W, step/2);
  const by = ffract(p)*H*1.2 - H*.1;
  const g = ctx.createLinearGradient(0, by - 60*s, 0, by + 60*s);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.06)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, by - 60*s, W, 120*s);
}
/* the beat: every look hits on whole beats per loop. Energy (the Flyer tab's Calm / Normal / Hype) scales how hard */
const FLYER_ENERGY = [['Calm', .45], ['Normal', 1], ['Hype', 1.8]];
let FLY_E = 1;   // set by drawFlyer for each frame
// 1 on each of n beats per loop, falling away before the next (times the energy)
const fkick = (p, n, pow) => FLY_E*Math.pow(1 - ffract(n*p), pow || 3);
// draw something scaled by k about (x, y)
function fpunch(ctx, x, y, k, draw){ ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y); draw(); ctx.restore(); }
/* rows stacked top to bottom between y0 and y1: build(k) returns rows [{h, draw(yCentre)}] at size k (1 = full size);
   if they don't fit, they're built again smaller, and spare room goes between them (up to gapMax) */
function fstack(build, y0, y1, gapMax){
  let rows = build(1);
  const room = y1 - y0, sum = rs => rs.reduce((t, r)=>t + r.h, 0);
  if(sum(rows) > room) rows = build(room/sum(rows));
  const tot = sum(rows), gap = rows.length > 1 ? fclamp((room - tot)/(rows.length - 1), 0, gapMax) : 0;
  let y = (y0 + y1)/2 - (tot + gap*(rows.length - 1))/2;
  for(const r of rows){ r.draw(y + r.h/2); y += r.h + gap; }
}
function fshade(ctx, W, H, y0, y1, a0, a1, rgb){
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, `rgba(${rgb || '0,0,0'},${a0})`); g.addColorStop(1, `rgba(${rgb || '0,0,0'},${a1})`);
  ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
}

/* ---- images: headliner logos and photos ----
   A = {logo(i), photo(i), mk(w, h) → canvas, cache: WeakMap}. Every image is optional: without one a layout
   sets the name in type as before. Treated versions (tints, duotones) are drawn once into small canvases. */
const FLYER_NO_ASSETS = {logo: ()=>null, photo: ()=>null, art: ()=>null, mk: null, cache: null};
function fcover(ctx, img, x, y, w, h, fy){
  const iw = img.width || 1, ih = img.height || 1, sc = Math.max(w/iw, h/ih), sw = w/sc, sh = h/sc;
  ctx.drawImage(img, (iw - sw)/2, (ih - sh)*(fy == null ? .3 : fy), sw, sh, x, y, w, h);
}
function ffitBox(img, maxW, maxH){ const sc = Math.min(maxW/(img.width || 1), maxH/(img.height || 1)); return {w: (img.width || 1)*sc, h: (img.height || 1)*sc}; }
function fcached(A, img, key, make){
  if(!A.mk || !A.cache) return null;
  let m = A.cache.get(img); if(!m) A.cache.set(img, m = {});
  return m[key] || (m[key] = make());
}
// the image as a flat silhouette in one colour (RGB passes, extrusions, phosphor)
function ftint(A, img, color){
  return fcached(A, img, 'tint' + color, ()=>{
    const c = A.mk(img.width, img.height), x = c.getContext('2d');
    x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, img.width, img.height);
    return c;
  });
}
// a w × h crop mapped through colour stops by brightness (a small w and h give chunky pixels)
function fduo(A, img, stops, w, h){
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h || w));
  return fcached(A, img, 'duo' + stops.join() + '|' + w + 'x' + h, ()=>{
    const c = A.mk(w, h), x = c.getContext('2d');
    fcover(x, img, 0, 0, w, h, .3);
    if(typeof x.getImageData === 'function'){
      const d = x.getImageData(0, 0, w, h), a = d.data, st = stops.map(h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)));
      for(let i = 0; i < a.length; i += 4){
        const l = Math.min(.9999, (a[i]*.299 + a[i + 1]*.587 + a[i + 2]*.114)/255)*(st.length - 1), k = Math.floor(l), t = l - k;
        for(let j = 0; j < 3; j++) a[i + j] = st[k][j] + (st[k + 1][j] - st[k][j])*t;
      }
      x.putImageData(d, 0, 0);
    }
    return c;
  });
}
/* "Fit layout to images" (A.fit): photo frames take the photo's own shape, logos are sized by area so a square or
   tall one isn't dwarfed by a wide one, and the headliner rows are spaced by their real heights. Off, it's all fixed. */
function fphotoBox(A, img, P){
  if(!A.fit || !img) return {pw: P, ph: P};
  const q = Math.sqrt(fclamp((img.width || 1)/(img.height || 1), .62, 1.6)), k = Math.min(1, P*1.2/(P/q), P*1.4/(P*q));
  return {pw: P*q*k, ph: P/q*k};
}
function flogoBox(A, logo, maxW, maxH){
  const b = ffitBox(logo, maxW, maxH);
  if(!A.fit) return b;
  const r = (logo.width || 1)/(logo.height || 1), area = maxH*maxH*2.2, w = Math.sqrt(area*r), h = Math.sqrt(area/r), k = Math.min(1, maxW/w, maxH*1.4/h);
  return w*h*k*k > b.w*b.h ? {w: w*k, h: h*k} : b;
}
// row centres: the layout's fixed spread, or (fit) rows of extent {up, down} stacked with even gaps, centred in the same
// band (or between lo and hi, fractions of H, where the layout has lines close above or below)
function frows(A, ext, a, b, H, lo, hi){
  const n = ext.length;
  if(!A.fit || !n) return ext.map((e, i)=>H*fspread(i, n, a, b));
  const pad = (b - a)*H/(2*Math.max(1, n - 1)), top = lo != null ? lo*H : a*H - pad, bot = hi != null ? hi*H : b*H + pad, sum = ext.reduce((t, e)=>t + e.up + e.down, 0);
  const gap = n > 1 ? fclamp((bot - top - sum)/(n - 1), 0, pad*.5) : 0;
  let y = (top + bot)/2 - (sum + gap*(n - 1))/2;
  return ext.map(e => { const c = y + e.up; y += e.up + e.down + gap; return c; });
}
// where headliner i's name sits when a photo goes beside it: alternating sides, or always 'right'
function fhead(A, i, cx, mw, P, gap, side){
  const img = A.photo(i);
  if(!img) return {nx: cx, nw: mw, px: 0, P: 0, pw: 0, ph: 0};
  const {pw, ph} = fphotoBox(A, img, P), right = side === 'right' || (side !== 'left' && i % 2 === 1), off = (pw + gap)/2;
  return {nx: right ? cx - off : cx + off, nw: mw - pw - gap, px: right ? cx + mw/2 - pw/2 : cx - mw/2 + pw/2, P, pw, ph};
}

/* ---- 01 Signal corruption: neon on black, names split into RGB and glitch ---- */
function flyerSignal(ctx, W, H, p, f, A){
  A = A || FLYER_NO_ASSETS;
  const s = Math.min(W, H*.8)/1000, cx = W/2, mw = Math.min(W*.9, 940*s);
  fshade(ctx, W, H, 0, H*.24, .7, 0); fshade(ctx, W, H, H*.58, H, 0, .85);
  fscan(ctx, W, H, s, p, .16);
  // grid floor: lines run towards the viewer, two rows per loop
  const gy = H*.875, vx = cx;
  ctx.save(); ctx.beginPath(); ctx.rect(0, gy, W, H - gy); ctx.clip();
  ctx.strokeStyle = 'rgba(0,255,224,.55)'; ctx.lineWidth = Math.max(1, 2*s);
  for(let i = -12; i <= 12; i++){ ctx.beginPath(); ctx.moveTo(vx + i*40*s, gy); ctx.lineTo(vx + i*260*s, H); ctx.stroke(); }
  for(let k = 0; k < 8; k++){ const t = ffract((k + ffract(p*2))/8), y = gy + (H - gy)*t*t; ctx.globalAlpha = .25 + .6*t; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.restore();
  // bars sliding across (whole passes per loop)
  [[.205, 3, 0, '#ff0040', 6], [.585, -2, .3, '#00ffe0', 4], [.855, 5, .6, '#ff2d95', 3]].forEach(([fy, k, off, col, h])=>{
    const bw = W*.38, t = ffract(k*p + off), x = (k > 0 ? t : 1 - t)*(W + bw) - bw;
    ctx.fillStyle = col; ctx.globalAlpha = .85; ctx.fillRect(x, H*fy, bw, h*s); ctx.globalAlpha = 1;
  });
  ftext(ctx, up(f.presenter), cx, H*.06, {fam:'Space Grotesk', size:34*s, color:'#00ffe0', maxW:mw, track:.28});
  fpunch(ctx, cx, H*.135, 1 + .06*fkick(p, 8), ()=>ftext(ctx, up(f.date), cx, H*.135, {fam:'Rubik Mono One', size:58*s, color:'#ff2d95', maxW:mw, track:.04}));
  // headliners: three offset colour passes, sliced sideways during glitch bursts
  const heads = flyerHeads(f), seg = fseg(p, 32);
  const geo = heads.map((hd, i)=>{
    const g = fhead(A, i, cx, mw, Math.min(200*s, H*.16), 26*s), logo = A.logo(i), size = ffit(ctx, up(hd.name), 'Rubik Mono One', 150*s, g.nw*.92);
    const b = logo ? flogoBox(A, logo, g.nw*.92, Math.min(size*1.8, H*.15)) : null, half = b ? b.h/2 : size*.6;
    return {g, b, up: Math.max(half, g.ph/2 - 6*s), down: Math.max(half + (hd.tag ? 34*s : 0), g.ph/2 + 6*s)};
  }), ys = frows(A, geo, .3, .47, H);
  heads.forEach((hd, i)=>{
    const y = ys[i], name = up(hd.name), logo = A.logo(i), photo = A.photo(i), g = geo[i].g;
    const size = ffit(ctx, name, 'Rubik Mono One', 150*s, g.nw*.92);
    const hit = fkick(p - i/16, 8), burst = fhash(seg, 3 + i) > .72, jit = (3 + 3*fwave(p, 6, i*.37) + 9*hit)*s, dx = jit + (burst ? 16*s*fhash(seg, 9 + i) : 0);   // headliners take alternate half-beats
    ctx.save(); ctx.translate(g.nx, y); ctx.scale(1 + .05*hit, 1 + .05*hit); ctx.translate(-g.nx, -y);
    const sliced = (draw, top, hgt)=>{
      if(!burst){ draw(0); return; }
      const n = 5, hh = hgt/n;
      for(let k = 0; k < n; k++){ ctx.save(); ctx.beginPath(); ctx.rect(0, top + k*hh, W, hh + 1); ctx.clip(); draw((fhash(seg*7 + k, 11 + i) - .5)*60*s); ctx.restore(); }
    };
    if(photo){
      const pw = g.pw, ph = g.ph, x0 = g.px - pw/2, y0 = y - ph/2 + 6*s, img = fduo(A, photo, ['#12001a', '#ff2d95', '#00ffe0'], 256, 256*ph/pw);
      sliced(ox => img ? ctx.drawImage(img, x0 + ox, y0, pw, ph) : fcover(ctx, photo, x0 + ox, y0, pw, ph), y0, ph);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; for(let yy = y0; yy < y0 + ph; yy += 4*s) ctx.fillRect(x0, yy, pw, 1.5*s);
      ctx.lineWidth = 3*s; ctx.strokeStyle = '#ff0040'; ctx.strokeRect(x0 - dx, y0, pw, ph); ctx.strokeStyle = '#00ffe0'; ctx.strokeRect(x0 + dx, y0, pw, ph);
    }
    let half = size*.62;
    if(logo){
      const b = geo[i].b, lx = g.nx - b.w/2, ly = y - b.h/2;
      const tints = [['#ff0040', -dx], ['#00ff6a', 0], ['#2f6bff', dx]].map(([c, o]) => [ftint(A, logo, c), o*1.6]);
      sliced(ox => {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .75;
        for(const [t, o] of tints) if(t) ctx.drawImage(t, lx + o + ox, ly, b.w, b.h);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 22*s; ctx.drawImage(logo, lx + ox, ly, b.w, b.h); ctx.shadowBlur = 0;
      }, ly, b.h);
      half = b.h/2;
    } else {
      const passes = [['#ff0040', -dx, 0], ['#00ff6a', 0, burst ? -2*s : 0], ['#2f6bff', dx, 0]];
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      sliced(ox => { ctx.globalCompositeOperation = 'lighter'; for(const [c, px, py] of passes){ ctx.fillStyle = c; ctx.fillText(name, g.nx + px + ox, y + py); } ctx.globalCompositeOperation = 'source-over'; }, y - size*.55, size*1.1);
    }
    if(hd.tag){
      const ts = ffit(ctx, up(hd.tag), 'Space Grotesk', 30*s, g.nw*.86, .3), tw = ctx.measureText(up(hd.tag)).width, ty = y + half + 10*s;
      ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(g.nx - tw/2 - 14*s, ty - ts*.75, tw + 28*s, ts*1.5);
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(hd.tag), g.nx, ty);
    }
    ctx.restore();
  });
  ftext(ctx, 'W/ ' + up(f.support), cx, H*.635, {fam:'Space Grotesk', size:40*s, color:'#ffffff', maxW:mw, track:.12});
  ftext(ctx, up(f.extra), cx, H*.675, {fam:'Space Grotesk', size:26*s, color:'#00ffe0', maxW:mw, track:.3});
  ftext(ctx, up(f.venue), cx, H*.735, {fam:'Rubik Mono One', size:50*s, color:'#ff2d95', maxW:mw});
  ftext(ctx, up(f.times), cx, H*.778, {fam:'Space Grotesk', size:32*s, color:'#ffffff', maxW:mw, track:.1});
  ftext(ctx, up(f.details) + '  ▶  ' + up(f.tickets), cx, H*.813, {fam:'Space Grotesk', size:30*s, color:'#00ffe0', maxW:mw, track:.08});
  ftext(ctx, '“' + String(f.tagline || '') + '”', cx, H*.848, {fam:'Space Grotesk', size:26*s, color:'rgba(255,255,255,.75)', maxW:mw});
}

/* ---- 02 Hypno vortex: names on wobbling labels, tickers top and bottom ---- */
function fticker(ctx, W, y, h, text, fam, size, fg, bg, k, p){
  ctx.fillStyle = bg; ctx.fillRect(0, y - h/2, W, h);
  ctx.font = ffont(fam, size); ftrack(ctx, size*.06);
  const seg = Math.max(1, ctx.measureText(text).width), o = ffract(p*Math.abs(k))*seg, x0 = (k >= 0 ? -o : o) - seg;   // whole repeats per loop
  ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for(let x = x0; x < W + seg; x += seg) ctx.fillText(text, x, y);
}
function flyerHypno(ctx, W, H, p, f, A){
  A = A || FLYER_NO_ASSETS;
  const s = Math.min(W, H*.8)/1000, cx = W/2, mw = Math.min(W*.9, 940*s), heads = flyerHeads(f);
  const tick = `${up(f.date)} ✦ ${heads.map(h => up(h.name)).join(' ✦ ')} ✦ ${up(f.venue)} ✦ `;
  fticker(ctx, W, 30*s, 60*s, tick, 'Archivo Black', 30*s, '#5fffc8', '#0a0a0a', 2, p);
  // presenter pill
  const ps = ffit(ctx, up(f.presenter), 'Archivo Black', 28*s, mw*.8, .14), pw = ctx.measureText(up(f.presenter)).width;
  ctx.fillStyle = '#ffffff'; frrect(ctx, cx - pw/2 - 22*s, H*.115 - ps*.85, pw + 44*s, ps*1.7, ps*.85); ctx.fill();
  ctx.fillStyle = '#0a0a0a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(f.presenter), cx, H*.115);
  const geo = heads.map((hd, i)=>{
    const g = fhead(A, i, cx, mw, Math.min(200*s, H*.16), 34*s), logo = A.logo(i), size = ffit(ctx, up(hd.name), 'Bungee', 120*s, g.nw*.78);
    const b = logo ? flogoBox(A, logo, g.nw*.8, Math.min(size*1.6, H*.13)) : null, lh = b ? b.h + 26*s : size*1.25;
    return {g, b, lh, up: Math.max(lh/2, g.ph/2 + 6*s), down: Math.max(lh/2 + (hd.tag ? 48*s : 0), g.ph/2 + 18*s)};
  }), ys = frows(A, geo, .3, .49, H);
  heads.forEach((hd, i)=>{
    const y = ys[i], name = up(hd.name), logo = A.logo(i), photo = A.photo(i), g = geo[i].g;
    const size = ffit(ctx, name, 'Bungee', 120*s, g.nw*.78), w = ctx.measureText(name).width;
    const ang = .045*fwave(p, 2, i*.25), sc = 1 + .035*fwave(p, 4, i*.5) + .07*fkick(p - i/16, 8);   // wobble, and pop on alternate half-beats
    const b = geo[i].b, lw = (b ? b.w : w) + 70*s, lh = geo[i].lh;
    ctx.save(); ctx.translate(g.nx, y); ctx.rotate(ang); ctx.scale(sc, sc);
    ctx.fillStyle = i % 2 ? '#5fffc8' : '#ff4fa3'; frrect(ctx, -lw/2 + 14*s, -lh/2 + 14*s, lw, lh, 18*s); ctx.fill();
    ctx.fillStyle = '#ffffff'; frrect(ctx, -lw/2, -lh/2, lw, lh, 18*s); ctx.fill();
    ctx.lineWidth = 5*s; ctx.strokeStyle = '#0a0a0a'; ctx.stroke();
    if(b) ctx.drawImage(logo, -b.w/2, -b.h/2, b.w, b.h);
    else { ctx.fillStyle = '#0a0a0a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(name, 0, size*.06); }
    ctx.restore();
    if(photo){
      const rx = g.pw/2, ry = g.ph/2, img = fduo(A, photo, ['#0a0a0a', '#0a0a0a', '#ff4fa3', '#ffffff'], 256, 256*ry/rx);
      const oval = d => { ctx.beginPath(); ctx.ellipse(0, 0, rx + d, ry + d, 0, 0, TAU); };   // a round sticker, or an oval one for a fitted photo
      ctx.save(); ctx.translate(g.px, y + 6*s); ctx.rotate(-ang*1.6); ctx.scale(sc, sc);
      ctx.fillStyle = i % 2 ? '#ff4fa3' : '#5fffc8'; oval(12*s); ctx.fill();
      ctx.fillStyle = '#0a0a0a'; oval(5*s); ctx.fill();
      oval(0); ctx.clip();
      if(img) ctx.drawImage(img, -rx, -ry, 2*rx, 2*ry); else fcover(ctx, photo, -rx, -ry, 2*rx, 2*ry);
      ctx.restore();
    }
    if(hd.tag){
      const ts = ffit(ctx, up(hd.tag), 'Archivo Black', 26*s, g.nw*.8, .12), tw = ctx.measureText(up(hd.tag)).width, ty = y + lh/2 + 26*s;
      ctx.fillStyle = '#0a0a0a'; frrect(ctx, g.nx - tw/2 - 18*s, ty - ts*.8, tw + 36*s, ts*1.6, ts*.8); ctx.fill();
      ctx.fillStyle = '#5fffc8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(hd.tag), g.nx, ty);
    }
  });
  // support on a mint label, tilted the other way
  ctx.save(); ctx.translate(cx, H*.635); ctx.rotate(-.03*fwave(p, 2, .5)); { const k = 1 + .05*fkick(p - .25/8, 8); ctx.scale(k, k); }
  const ss = ffit(ctx, '+ ' + up(f.support), 'Archivo Black', 40*s, mw*.86, .04), sw = ctx.measureText('+ ' + up(f.support)).width;
  ctx.fillStyle = '#5fffc8'; frrect(ctx, -sw/2 - 24*s, -ss*.85, sw + 48*s, ss*1.7, 10*s); ctx.fill(); ctx.lineWidth = 4*s; ctx.strokeStyle = '#0a0a0a'; ctx.stroke();
  ctx.fillStyle = '#0a0a0a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+ ' + up(f.support), 0, 0);
  ctx.restore();
  { const t = up(f.extra), es = ffit(ctx, t, 'Archivo Black', 24*s, mw*.86, .1), ew = ctx.measureText(t).width;   // on a black pill, so it stays crisp when long
    ctx.fillStyle = '#0a0a0a'; frrect(ctx, cx - ew/2 - 18*s, H*.69 - es*.85, ew + 36*s, es*1.7, es*.85); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, cx, H*.69); }
  // details panel
  ctx.fillStyle = 'rgba(10,10,10,.82)'; frrect(ctx, cx - mw/2, H*.725, mw, H*.2, 24*s); ctx.fill();
  ftext(ctx, up(f.date), cx, H*.775, {fam:'Bungee', size:62*s, color:'#ff4fa3', maxW:mw*.9});
  ftext(ctx, up(f.venue), cx, H*.83, {fam:'Archivo Black', size:36*s, color:'#ffffff', maxW:mw*.9, track:.06});
  ftext(ctx, up(f.times) + ' · ' + up(f.details), cx, H*.868, {fam:'Archivo Black', size:26*s, color:'#5fffc8', maxW:mw*.9, track:.04});
  ftext(ctx, up(f.tickets), cx, H*.902, {fam:'Archivo Black', size:26*s, color:'#ffffff', maxW:mw*.9, track:.08});
  fticker(ctx, W, H - 30*s, 60*s, `TICKETS ✦ ${up(f.tickets)} ✦ ${up(f.details)} ✦ `, 'Archivo Black', 30*s, '#0a0a0a', '#ff4fa3', -2, p);
}

/* ---- 03 Birthday blast: bouncing extruded names, spinning badge, sparkles ---- */
function fstar(ctx, x, y, r0, r1, n, rot){
  ctx.beginPath();
  for(let i = 0; i < n*2; i++){ const a = rot + i*Math.PI/n, r = i % 2 ? r0 : r1; ctx.lineTo(x + Math.cos(a)*r, y + Math.sin(a)*r); }
  ctx.closePath();
}
// letters bounce one after another; whole bounces per loop keep the seam invisible
function fbounce(ctx, text, cx, y, size, p, depth, k){
  const chars = [...text], ws = chars.map(c => ctx.measureText(c).width), total = ws.reduce((a, b) => a + b, 0);
  let x = cx - total/2;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  chars.forEach((c, i)=>{
    const by = -Math.abs(Math.sin(Math.PI*(k*p*2 + i*.11)))*size*.14;
    for(let d = depth; d >= 1; d--){ ctx.fillStyle = d === depth ? '#3b0d00' : '#8a2a00'; ctx.fillText(c, x + d*size*.012, y + by + d*size*.012); }
    const g = ctx.createLinearGradient(0, y + by - size*.45, 0, y + by + size*.45);
    g.addColorStop(0, '#fffbe0'); g.addColorStop(.55, '#ffd000'); g.addColorStop(1, '#ff7a00');
    ctx.lineWidth = size*.05; ctx.strokeStyle = '#3b0d00'; ctx.lineJoin = 'round'; ctx.strokeText(c, x, y + by);
    ctx.fillStyle = g; ctx.fillText(c, x, y + by);
    x += ws[i];
  });
}
function flyerBlast(ctx, W, H, p, f, A){
  A = A || FLYER_NO_ASSETS;
  const s = Math.min(W, H*.8)/1000, cx = W/2, mw = Math.min(W*.9, 940*s), heads = flyerHeads(f);
  // confetti tumbling down: each piece falls one or two screens per loop
  for(let i = 0; i < 26; i++){
    const k = 1 + (i % 2), t = ffract(k*p + fhash(i, 21)), x = fhash(i, 22)*W + 24*s*fwave(p, 2*k, fhash(i, 23)), y = -40*s + t*(H + 80*s);
    ctx.save(); ctx.translate(x, y); ctx.rotate(TAU*(2*k*p + fhash(i, 24))); ctx.scale(1, fwave(p, 3*k, fhash(i, 25)));
    ctx.fillStyle = ['#ff2e63', '#fff3a0', '#ffffff', '#00c2ff', '#3b0d00'][i % 5]; ctx.fillRect(-9*s, -5*s, 18*s, 10*s);
    ctx.restore();
  }
  // sparkles
  for(let i = 0; i < 16; i++){
    const x = fhash(i, 1)*W, y = H*(.04 + .9*fhash(i, 2)), tw = Math.pow(Math.max(0, fwave(p, 1 + (i % 3), fhash(i, 3))), 2);
    if(tw < .02) continue;
    ctx.fillStyle = i % 2 ? '#ffffff' : '#fff3a0'; ctx.globalAlpha = tw;
    fstar(ctx, x, y, 4*s*tw, 26*s*tw, 4, TAU*p); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // banner ribbon
  ctx.save(); ctx.translate(cx, H*.085); ctx.rotate(.025*fwave(p, 2));
  const bs = ffit(ctx, up(f.banner), 'Bungee', 46*s, mw*.78), bw = ctx.measureText(up(f.banner)).width + 70*s, bh = bs*1.6;
  ctx.fillStyle = '#b3002d';
  for(const sx of [-1, 1]){ ctx.beginPath(); const ex = sx*(bw/2 + 40*s); ctx.moveTo(sx*bw/2 - sx*10*s, -bh/2 + 12*s); ctx.lineTo(ex, -bh/2 + 12*s); ctx.lineTo(ex - sx*24*s, 12*s); ctx.lineTo(ex, bh/2 + 12*s); ctx.lineTo(sx*bw/2 - sx*10*s, bh/2 + 12*s); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = '#ff2e63'; ctx.fillRect(-bw/2, -bh/2, bw, bh);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(f.banner), 0, bs*.05);
  ctx.restore();
  // presenter pill
  const ps = ffit(ctx, up(f.presenter), 'Archivo Black', 26*s, mw*.7, .1), pw = ctx.measureText(up(f.presenter)).width;
  ctx.fillStyle = '#fff3a0'; frrect(ctx, cx - pw/2 - 20*s, H*.165 - ps*.8, pw + 40*s, ps*1.6, ps*.8); ctx.fill();
  ctx.fillStyle = '#3b0d00'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(f.presenter), cx, H*.165);
  // spinning badge
  const [big, ...rest] = String(f.badge || '').trim().split(/\s+/), bx = W - Math.min(W*.15, 150*s), byy = H*.22, br = 80*s*(1 + .08*fkick(p, 8));
  if(big){
    ctx.save(); ctx.translate(bx, byy);
    ctx.fillStyle = '#ff2e63'; fstar(ctx, 0, 0, br*.78, br, 18, TAU*p); ctx.fill();
    ctx.fillStyle = '#ffd000'; fstar(ctx, 0, 0, br*.66, br*.84, 18, -TAU*p); ctx.fill();
    ctx.rotate(.12*fwave(p, 3) - .2);
    ftext(ctx, up(big), 0, -br*.12, {fam:'Bungee', size:br*.7, color:'#3b0d00', maxW:br*1.2});
    if(rest.length) ftext(ctx, up(rest.join(' ')), 0, br*.36, {fam:'Archivo Black', size:br*.24, color:'#3b0d00', maxW:br*1.1, track:.1});
    ctx.restore();
  }
  const geo = heads.map((hd, i)=>{
    const g = fhead(A, i, cx, mw, Math.min(196*s, H*.155), 26*s), logo = A.logo(i), size = ffit(ctx, up(hd.name), 'Anton', 148*s, g.nw*.86, .02);
    const b = logo ? flogoBox(A, logo, g.nw*.92, Math.min(size*1.8, H*.16)) : null, half = b ? b.h/2 : size*.58;
    return {g, b, up: Math.max(half*1.1, g.ph/2 + g.P*.05), down: Math.max(half + (hd.tag ? 36*s : 0), g.ph/2 + g.P*.16)};
  }), ys = frows(A, geo, .33, .525, H);
  heads.forEach((hd, i)=>{
    const y = ys[i], name = up(hd.name), logo = A.logo(i), photo = A.photo(i), g = geo[i].g;
    const size = ffit(ctx, name, 'Anton', 148*s, g.nw*.86, .02);
    if(photo){   // a polaroid, tilted and bouncing on the beat
      const P = g.P, pw = g.pw, ph = g.ph, fh = ph + P*.16, ang = (i % 2 ? .08 : -.08) + .03*fwave(p, 2, i*.3), by = -Math.abs(Math.sin(Math.PI*(4*p + i*.5)))*P*.05;
      ctx.save(); ctx.translate(g.px, y + by); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(59,13,0,.55)'; ctx.fillRect(-pw/2 + 10*s, -ph/2 + 12*s, pw, fh);
      ctx.fillStyle = '#fffdf5'; ctx.fillRect(-pw/2, -ph/2, pw, fh);
      fcover(ctx, photo, -pw/2 + 10*s, -ph/2 + 10*s, pw - 20*s, ph - 20*s, .3);
      ctx.restore();
    }
    let half = size*.58;
    if(logo){   // the logo bounces as one piece, extruded like the type
      const b = geo[i].b, by = -Math.abs(Math.sin(Math.PI*(4*p + i*.11)))*b.h*.1, x = g.nx - b.w/2, yy = y - b.h/2 + by;
      const dark = ftint(A, logo, '#3b0d00'), mid = ftint(A, logo, '#8a2a00');
      for(let d = 8; d >= 1; d--){ const t = d === 8 ? dark : mid; if(t) ctx.drawImage(t, x + d*b.h*.012, yy + d*b.h*.012, b.w, b.h); }
      const rim = ftint(A, logo, '#fff3a0'), o = Math.max(2, b.h*.022);   // a cream sticker edge so red reads on orange
      if(rim) for(let k = 0; k < 8; k++) ctx.drawImage(rim, x + Math.cos(k*TAU/8)*o, yy + Math.sin(k*TAU/8)*o, b.w, b.h);
      ctx.drawImage(logo, x, yy, b.w, b.h);
      half = b.h/2;
    } else fbounce(ctx, name, g.nx, y, size, p, 9, 2);
    if(hd.tag){
      const ts = ffit(ctx, up(hd.tag), 'Archivo Black', 26*s, g.nw*.8, .12), tw = ctx.measureText(up(hd.tag)).width, ty = y + half + 14*s;
      ctx.fillStyle = '#3b0d00'; frrect(ctx, g.nx - tw/2 - 18*s, ty - ts*.8, tw + 36*s, ts*1.6, ts*.8); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(hd.tag), g.nx, ty);
    }
  });
  ctx.fillStyle = 'rgba(59,13,0,.78)'; frrect(ctx, cx - mw/2, H*.63, mw, H*.31, 28*s); ctx.fill();
  ftext(ctx, '+ ' + up(f.support), cx, H*.672, {fam:'Anton', size:52*s, color:'#ffffff', maxW:mw*.9, track:.04});
  ftext(ctx, up(f.extra), cx, H*.712, {fam:'Archivo Black', size:24*s, color:'#fff3a0', maxW:mw*.9, track:.12});
  ftext(ctx, up(f.date), cx, H*.775, {fam:'Bungee', size:66*s, color:'#ffd000', stroke:'#3b0d00', strokeW:.14, maxW:mw*.9});
  ftext(ctx, up(f.venue), cx, H*.833, {fam:'Archivo Black', size:36*s, color:'#ffffff', maxW:mw*.9, track:.06});
  ftext(ctx, up(f.times), cx, H*.87, {fam:'Archivo Black', size:26*s, color:'#fff3a0', maxW:mw*.9, track:.04});
  ftext(ctx, up(f.details) + ' · ' + up(f.tickets), cx, H*.905, {fam:'Archivo Black', size:26*s, color:'#ffffff', maxW:mw*.9, track:.04});
}

/* ---- 04 Terminal waveform: names type themselves out, EQ bars, falling glyphs ---- */
const GLYPHS = '01#$%&*+<>/\\=:;{}[]ABCDEFXZ0123456789';   // ASCII only: every monospace font has these
function flyerTerminal(ctx, W, H, p, f, A){
  A = A || FLYER_NO_ASSETS;
  const s = Math.min(W, H*.8)/1000, m = Math.max(24*s, Math.min(W, H)*.045), x0 = m + 34*s, mw = W - 2*x0;   // the margin follows the short side, so wide frames keep the title bar clear
  const green = '#39ff14', amber = '#ffb000', dim = 'rgba(57,255,20,.55)';
  ctx.fillStyle = 'rgba(0,10,2,.62)'; ctx.fillRect(0, 0, W, H);
  // falling glyphs: each column falls a whole number of screens per loop
  const cw = 30*s, cols = Math.ceil(W/cw);
  ctx.font = ffont('mono', 22*s); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ftrack(ctx, 0);
  for(let c = 0; c < cols; c++){
    const k = 1 + Math.floor(fhash(c, 4)*3), head = ffract(k*p + fhash(c, 5))*(H + 400*s) - 200*s;
    for(let j = 0; j < 12; j++){
      const y = head - j*cw; if(y < -cw || y > H + cw) continue;
      ctx.fillStyle = j ? `rgba(57,255,20,${(.32*(1 - j/12)).toFixed(3)})` : 'rgba(200,255,190,.6)';
      ctx.fillText(GLYPHS[Math.floor(fhash(c*31 + j + fseg(p, 24)*7, 6)*GLYPHS.length)], c*cw + cw/2, y);
    }
  }
  // window
  ctx.fillStyle = 'rgba(0,14,4,.74)'; frrect(ctx, m, m, W - 2*m, H - 2*m, 18*s); ctx.fill();
  ctx.lineWidth = 3*s; ctx.strokeStyle = amber; ctx.stroke();
  ctx.fillStyle = amber; ctx.fillRect(m, m + 50*s, W - 2*m, 2*s);
  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, i)=>{ ctx.fillStyle = c; ctx.beginPath(); ctx.arc(m + 32*s + i*30*s, m + 25*s, 9*s, 0, TAU); ctx.fill(); });
  ftext(ctx, 'bxc@collapse: ~/shows', W/2, m + 25*s, {fam:'mono', size:22*s, color:amber, maxW:W*.5});
  const line = (t, y, col, size, align) => ftext(ctx, t, align === 'center' ? W/2 : x0, y, {fam:'mono', size:size || 28*s, color:col, maxW:mw, align: align || 'left'});
  line('// ' + up(f.presenter), H*.125, dim, 26*s);
  line('$ ./lineup --headliners', H*.17, amber);
  // names type out in the second half of the loop; the first half holds them (a still at phase 0 is complete)
  const heads = flyerHeads(f), total = heads.reduce((n, h) => n + h.name.length, 0) || 1;
  const typing = p >= .5 && p < .9, cleared = p >= .5 && p < .53;
  let shown = typing ? Math.floor(fclamp((p - .53)/.3, 0, 1)*total) : total, cursorAt = null;
  const geo = heads.map((hd, i)=>{
    const g = fhead(A, i, W/2, mw, Math.min(118*s, H*.074), 24*s, 'right'), logo = A.logo(i), size = ffit(ctx, up(hd.name), 'Press Start 2P', 76*s, g.nw*.92);
    const b = logo ? flogoBox(A, logo, g.nw*.8, Math.min(size*1.7, H*.1)) : null, half = b ? b.h/2 : size*.5;
    return {g, b, up: Math.max(half, g.ph/2 + 16*s), down: Math.max(half + (hd.tag ? 40*s : 0), g.ph/2 + 10*s)};
  }), ys = frows({fit: true}, geo, .24, .345, H, .19, .43);   // always by real heights: the fixed spread crowds a logo and its tag in short frames
  heads.forEach((hd, i)=>{
    const y = ys[i], name = up(hd.name), logo = A.logo(i), photo = A.photo(i), g = geo[i].g;
    const n = cleared ? 0 : Math.min(name.length, Math.max(0, shown)); shown -= name.length;
    const size = ffit(ctx, name, 'Press Start 2P', 76*s, g.nw*.92);
    let half = size*.5;
    if(logo){   // the logo in phosphor green, revealed left to right as it "types"
      const b = geo[i].b, t = ftint(A, logo, green), frac = n/Math.max(1, name.length);
      if(frac > 0){
        ctx.save(); ctx.beginPath(); ctx.rect(x0, y - b.h/2 - 4*s, b.w*frac, b.h + 8*s); ctx.clip();
        ctx.shadowColor = green; ctx.shadowBlur = 18*s; ctx.drawImage(t || logo, x0, y - b.h/2, b.w, b.h); ctx.restore(); ctx.shadowBlur = 0;
      }
      if(n < name.length && cursorAt === null) cursorAt = {x: x0 + b.w*frac, y, size};
      half = b.h/2;
    } else {
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.shadowColor = green; ctx.shadowBlur = 18*s; ctx.fillStyle = green; ctx.fillText(name.slice(0, n), x0, y); ctx.shadowBlur = 0;
      if(n < name.length && cursorAt === null) cursorAt = {x: x0 + ctx.measureText(name.slice(0, n)).width, y, size};
    }
    if(photo && !cleared){   // chunky green pixels in a framed box, named like a file
      const pw = g.pw, ph = g.ph, x1 = g.px - pw/2, y1 = y - ph/2 + 10*s, img = fduo(A, photo, ['#001400', '#0b5a00', '#39ff14', '#d8ffcc'], 44, 44*ph/pw);
      ctx.save(); ctx.imageSmoothingEnabled = false; if(img) ctx.drawImage(img, x1, y1, pw, ph); else fcover(ctx, photo, x1, y1, pw, ph); ctx.restore();
      ctx.lineWidth = 2*s; ctx.strokeStyle = amber; ctx.strokeRect(x1, y1, pw, ph);
      ftext(ctx, (hd.name.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'img') + '.jpg', g.px, y1 - 13*s, {fam:'mono', size:16*s, color:amber, maxW:pw*1.3});
    }
    if(hd.tag && n === name.length) line('  > ' + up(hd.tag).replace(/ · /g, ' // '), y + half + 26*s, amber, 24*s);
  });
  if(cursorAt && fseg(p, 16) % 2 === 0){ ctx.fillStyle = green; ctx.fillRect(cursorAt.x + 4*s, cursorAt.y - cursorAt.size*.5, cursorAt.size*.6, cursorAt.size); }
  line('$ cat show.txt', H*.475, amber);
  const kv = [['DATE', f.date], ['WHERE', f.venue], ['TIME', f.times], ['ENTRY', f.details], ['WITH', f.support], ['FX', f.extra]].filter(r => String(r[1] || '').trim());
  kv.forEach(([k, v], i)=> line(k.padEnd(7, '.') + '.. ' + up(v), H*(.52 + i*.041), i === 0 ? '#c8ffbe' : green, 27*s));
  const ty = H*(.538 + kv.length*.041);
  line('$ open ' + String(f.tickets || ''), ty, amber, 30*s);
  if(fseg(p, 12) % 2 === 0){ ctx.font = ffont('mono', 30*s); ctx.fillStyle = amber; ctx.fillRect(x0 + ctx.measureText('$ open ' + String(f.tickets || '')).width + 8*s, ty - 15*s, 16*s, 30*s); }
  // EQ bars: sums of whole-cycle waves
  const n = 32, bx = x0, bw = mw/n, base = H - m - 40*s, eh = Math.min(H*.12, (base - ty - 40*s));
  for(let i = 0; i < n; i++){
    const v = fclamp(.4 + .28*fwave(p, 4, i*.13) + .2*fwave(p, 7, i*.37) + .12*fwave(p, 11, i*.71) + .2*fkick(p, 8)*(1 - Math.abs(i/(n - 1) - .5)), .05, 1), h = v*eh;   // the middle jumps highest on the beat
    const g = ctx.createLinearGradient(0, base, 0, base - eh); g.addColorStop(0, green); g.addColorStop(.7, '#c6ff00'); g.addColorStop(1, amber);
    ctx.fillStyle = g;
    for(let y = 0; y < h; y += 10*s) ctx.fillRect(bx + i*bw + bw*.12, base - y - 7*s, bw*.76, 7*s);
  }
  fscan(ctx, W, H, s, p, .14);
}

/* ---- 05 Illustrated: your own illustrated flyer is the hero, framed, punching on the beat and glitching in bursts, with
   the details it doesn't carry set around it. Without an illustration a type panel stands in, so it still says it all. ---- */
function flyerIllustrated(ctx, W, H, p, f, A){
  A = A || FLYER_NO_ASSETS;
  const s = Math.min(W, H*.8)/1000, cx = W/2, wide = W/H > 1.2, art = A.art(), ar = art ? (art.width || 16)/(art.height || 9) : 16/9;
  const mw = wide ? W*.9 : Math.min(W*.92, 980*s);
  const info = wide ? [[up(f.times) + '  ·  ' + up(f.details), 30, '#ffffff'], [up(f.extra), 24, '#d7ff1f']]
                    : [[up(f.times), 34, '#ffffff'], [up(f.details), 34, '#ffffff'], [up(f.extra), 24, '#d7ff1f']];
  const banner = up(String(f.banner || '').trim()), bh = banner ? 76*s : 0, tk = 64*s;
  let gap = 26*s;
  const infoH = info.reduce((t, l) => t + l[1]*s*1.6, 0) + 24*s;
  let aw = Math.min(W*(wide ? .82 : .94), H*(wide ? .66 : .5)*ar), ah = aw/ar;
  const stack = () => bh + (bh ? gap : 0) + ah + gap*1.4 + infoH + gap*.7 + tk;
  if(stack() > H*.95){ ah = Math.max(ah*.6, ah - (stack() - H*.95)); aw = ah*ar; }   // short frames give up some art
  gap += fclamp((H*.86 - stack())/((bh ? 1 : 0) + 2.1), 0, 70*s);   // tall frames breathe
  let y = (H - stack())/2;
  const kick = fkick(p, 8), seg = fseg(p, 32), burst = fhash(seg, 41) > .76;
  // banner ribbon
  if(banner){
    const bs = ffit(ctx, banner, 'Bungee', 46*s, mw*.8, .02), bw = ctx.measureText(banner).width + 70*s;
    ctx.save(); ctx.translate(cx, y + bh/2); ctx.rotate(-.025 + .012*fwave(p, 2));
    ctx.fillStyle = '#00e5ff'; frrect(ctx, -bw/2 + 8*s, -bh/2 + 8*s, bw, bh, 14*s); ctx.fill();
    ctx.fillStyle = '#ff2bd6'; frrect(ctx, -bw/2, -bh/2, bw, bh, 14*s); ctx.fill(); ctx.lineWidth = 5*s; ctx.strokeStyle = '#120318'; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(banner, 0, bs*.05);
    ctx.restore();
    y += bh + gap;
  }
  // the art, in a thick frame with an offset shadow; it punches on every beat and slices sideways in bursts
  const ay = y + ah/2, sc = 1 + .022*kick, ang = .012*fwave(p, 1, .1), fr = 9*s;
  ctx.save(); ctx.translate(cx, ay); ctx.rotate(ang); ctx.scale(sc, sc);
  ctx.fillStyle = burst ? '#d7ff1f' : '#00e5ff'; ctx.fillRect(-aw/2 - fr + 18*s, -ah/2 - fr + 18*s, aw + 2*fr, ah + 2*fr);
  ctx.fillStyle = '#120318'; ctx.fillRect(-aw/2 - fr, -ah/2 - fr, aw + 2*fr, ah + 2*fr);
  const paint = ox => {
    if(art) fcover(ctx, art, -aw/2 + ox, -ah/2, aw, ah, .5);
    else {   // a type panel stands in for the illustration
      ctx.fillStyle = '#2a0a3a'; ctx.fillRect(-aw/2 + ox, -ah/2, aw, ah);
      const hs = flyerHeads(f), tw = aw*.86;
      ftext(ctx, up(f.presenter), ox, -ah*.38, {fam:'Space Grotesk', size:24*s, color:'#00e5ff', maxW:tw, track:.2});
      hs.forEach((hd, i) => ftext(ctx, up(hd.name), ox, ah*(fspread(i, hs.length, -.2, .06)), {fam:'Bungee', size:96*s, color:'#d7ff1f', maxW:tw, stroke:'#120318', strokeW:.14}));
      ftext(ctx, up(f.date), ox, ah*.24, {fam:'Rubik Mono One', size:40*s, color:'#ff2bd6', maxW:tw});
      ftext(ctx, up(f.venue), ox, ah*.38, {fam:'Archivo Black', size:30*s, color:'#ffffff', maxW:tw, track:.08});
    }
  };
  if(!burst) paint(0);
  else {
    const n = 7, hh = ah/n;
    for(let k = 0; k < n; k++){
      ctx.save(); ctx.beginPath(); ctx.rect(-aw/2, -ah/2 + k*hh, aw, hh + 1); ctx.clip();
      paint((fhash(seg*7 + k, 43) - .5)*56*s); ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35;
    for(let k = 0; k < 3; k++){ ctx.fillStyle = ['#ff2bd6', '#00e5ff', '#d7ff1f'][k]; ctx.fillRect(-aw/2, -ah/2 + ah*fhash(seg + k, 47), aw, 6*s + 18*s*fhash(seg + k, 53)); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
  y += ah + gap*1.4;
  // what the art doesn't say, on a dark card
  ctx.fillStyle = 'rgba(18,3,24,.8)'; frrect(ctx, cx - mw/2, y - 12*s, mw, infoH, 20*s); ctx.fill();
  let ly = y;
  for(const [t, k, col] of info){ const h = k*s*1.6; ftext(ctx, t, cx, ly + h/2, {fam: k > 26 ? 'Archivo Black' : 'Space Grotesk', size:k*s, color:col, maxW:mw*.92, track:.06}); ly += h; }
  y += infoH - 12*s + gap*.7;
  // tickets, pulsing with the beat
  const ts = ffit(ctx, up(f.tickets), 'Archivo Black', 32*s, mw*.8, .08), tw = ctx.measureText(up(f.tickets)).width + 64*s, tsc = 1 + .04*kick;
  ctx.save(); ctx.translate(cx, y + tk/2); ctx.scale(tsc, tsc);
  ctx.fillStyle = '#d7ff1f'; frrect(ctx, -tw/2, -tk/2, tw, tk, tk/2); ctx.fill(); ctx.lineWidth = 4*s; ctx.strokeStyle = '#120318'; ctx.stroke();
  ctx.fillStyle = '#120318'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(f.tickets), 0, ts*.05);
  ctx.restore();
}

/* ---- 06 Departure board: a split-flap board. It holds for the first half of the loop (a still at phase 0 is
   complete), then row after row clatters through the alphabet and settles again ---- */
const FLAP_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
// one row of flap tiles, tw wide each; the row flips from phase t0, each tile settling a little after the last
function flapRow(ctx, t, cx, y, tw, p, t0, color, salt){
  const ch = [...t], th = tw*1.45, gap = Math.max(1, tw*.08);
  let x = cx - ch.length*tw/2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = ffont('Bebas Neue', th*.8); ftrack(ctx, 0);
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1, th*.03); ctx.strokeStyle = '#000000';
  ch.forEach((c, i)=>{
    const q = (p - t0)*200, flip = p >= t0 && p < t0 + .05 + i*.004 && c !== ' ';
    const shown = flip ? FLAP_CHARS[Math.floor(fhash(Math.floor(q)*17 + i, salt + 5)*FLAP_CHARS.length)] : c;
    const yy = y + (flip ? (fhash(Math.floor(q)*7 + i, salt + 9) - .5)*th*.06*FLY_E : 0);   // a flipping tile rattles (harder with more energy)
    ctx.fillStyle = '#1b1b1b'; frrect(ctx, x + gap/2, yy - th/2, tw - gap, th, tw*.1); ctx.fill();
    ctx.fillStyle = '#242424'; ctx.fillRect(x + gap/2 + tw*.06, yy - th/2 + tw*.06, tw - gap - tw*.12, th/2 - tw*.06);
    ctx.strokeText(shown, x + tw/2, yy + th*.04);   // letter by letter: the outline also lets the checks read the row
    ctx.fillStyle = color; ctx.fillText(shown, x + tw/2, yy + th*.04);
    ctx.fillStyle = '#000000'; ctx.fillRect(x + gap/2, yy - Math.max(.5, th*.012), tw - gap, Math.max(1, th*.024));   // the split
    if(flip){ const k = ffract(q); ctx.fillStyle = `rgba(0,0,0,${(.6*(1 - k)).toFixed(3)})`; ctx.fillRect(x + gap/2, yy - th/2, tw - gap, th/2*(1 - k)); }   // the falling flap
    x += tw;
  });
}
function flyerFlap(ctx, W, H, p, f, A){
  A = A || FLYER_NO_ASSETS;
  const s = Math.min(W, H*.8)/1000, cx = W/2, m = Math.max(18*s, Math.min(W, H)*.035), mw = Math.min(W - 2*m - 48*s, 980*s), heads = flyerHeads(f);
  const amber = '#ffb000', cream = '#fff4dc';
  ctx.fillStyle = 'rgba(10,10,10,.86)'; frrect(ctx, m, m, W - 2*m, H - 2*m, 22*s); ctx.fill();
  ctx.lineWidth = 3*s; ctx.strokeStyle = '#333333'; ctx.stroke();
  ctx.fillStyle = '#3a3a3a';
  for(const [bx, by] of [[m + 18*s, m + 18*s], [W - m - 18*s, m + 18*s], [m + 18*s, H - m - 18*s], [W - m - 18*s, H - m - 18*s]]){ ctx.beginPath(); ctx.arc(bx, by, 6*s, 0, TAU); ctx.fill(); }
  fstack(k => {
    const rows = []; let r = 0;
    const flap = (text, size, color, maxW, x) => { const rr = r++, t = up(text), tw = Math.min(size*k, (maxW || mw)/Math.max(1, [...t].length));
      return {h: tw*1.45, draw: y => flapRow(ctx, t, x || cx, y, tw, p, .5 + rr*.025, color, rr)}; };
    const label = t => ({h: 30*s*k, draw: y => ftext(ctx, t, cx - mw/2, y, {fam:'Space Grotesk', size:17*s*k, color:amber, align:'left', track:.3, maxW:mw})});
    rows.push({h: 46*s*k, draw: y => {
      ftext(ctx, up(f.presenter), cx, y, {fam:'Space Grotesk', size:26*s*k, color:amber, maxW:mw*.86, track:.25});
      if(fseg(p, 16) % 2 === 0){ ctx.fillStyle = amber; ctx.beginPath(); ctx.arc(cx + mw/2 - 8*s, y, 7*s*k, 0, TAU); ctx.fill(); }   // the status light blinks
    }});
    rows.push(label('NOW BOARDING'));
    heads.forEach((hd, i)=>{
      const g = fhead(A, i, cx, mw, Math.min(160*s, H*.12)*k, 24*s, 'right'), logo = A.logo(i), photo = A.photo(i), t0 = .5 + r*.025;   // the name row's flip
      const name = flap(hd.name, 96*s, cream, g.nw, g.nx), tag = hd.tag ? flap(hd.tag, 30*s, amber, g.nw*.9, g.nx) : null;
      const b = logo ? flogoBox(A, logo, g.nw*.92, Math.min(name.h*1.4, H*.13)) : null, mainH = b ? b.h : name.h, block = mainH + (tag ? tag.h + 10*s*k : 0);
      rows.push({h: Math.max(block, g.ph) + 12*s*k, draw: y => {
        const top = y - block/2;
        if(b){   // the logo flips over with its row
          const q = (p - t0)/.08, sy = q >= 0 && q < 1 ? Math.max(.06, Math.abs(Math.cos(TAU*q))) : 1, ly = top + b.h/2;
          ctx.save(); ctx.translate(g.nx, ly); ctx.scale(1, sy);
          ctx.fillStyle = '#1b1b1b'; frrect(ctx, -b.w/2 - 14*s, -b.h/2 - 8*s, b.w + 28*s, b.h + 16*s, 10*s); ctx.fill();
          ctx.drawImage(logo, -b.w/2, -b.h/2, b.w, b.h); ctx.restore();
        } else name.draw(top + name.h/2);
        if(tag) tag.draw(top + mainH + 10*s*k + tag.h/2);
        if(photo){
          const pw = g.pw, ph = g.ph, x0 = g.px - pw/2, y0 = y - ph/2, img = fduo(A, photo, ['#0d0d0d', '#5a3a00', '#ffb000', '#fff4dc'], 160, 160*ph/pw);
          ctx.fillStyle = '#1b1b1b'; ctx.fillRect(x0 - 6*s, y0 - 6*s, pw + 12*s, ph + 12*s);
          if(img) ctx.drawImage(img, x0, y0, pw, ph); else fcover(ctx, photo, x0, y0, pw, ph);
          ctx.fillStyle = '#000000'; ctx.fillRect(x0, y0 + ph/2 - s, pw, 2*s);
        }
      }});
    });
    rows.push(label('WITH'), flap(f.support, 38*s, cream));
    rows.push({h: 34*s*k, draw: y => ftext(ctx, up(f.extra), cx, y, {fam:'Space Grotesk', size:20*s*k, color:cream, maxW:mw, track:.12})});
    rows.push(label('WHEN · WHERE'), flap(f.date, 62*s, amber), flap(f.venue, 42*s, cream), flap(f.times, 30*s, cream), flap(f.details, 30*s, cream));
    rows.push(label('TICKETS'), flap(f.tickets, 34*s, amber));
    return rows;
  }, m + 26*s, H - m - 26*s, 26*s);
}

/* ---- 07 Strobe slam: black-and-white type filling the width; on every beat one line (each headliner, the date,
   the venue in turn) slams in inverted, with a shake. Flashes stay small and soft ---- */
function flyerSlam(ctx, W, H, p, f, A){
  A = A || FLYER_NO_ASSETS;
  const s = Math.min(W, H*.8)/1000, cx = W/2, mw = Math.min(W*.9, 1000*s), heads = flyerHeads(f), red = '#ff1f3d';
  const B = 16, beat = fseg(p, B), k = fkick(p, B, 4), targets = heads.map((h, i)=>'h' + i).concat(['date', 'venue']), hit = targets[beat % targets.length];
  const shake = (fhash(beat, 61) - .5)*18*s*k;
  ctx.fillStyle = 'rgba(0,0,0,.56)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = red; ctx.globalAlpha = .9; ctx.fillRect(0, H*(.08 + .84*fhash(beat, 63)), W, (4 + 10*k)*s); ctx.globalAlpha = 1;   // a cut bar that jumps each beat
  if(beat % 4 === 0){ ctx.fillStyle = `rgba(255,255,255,${(.1*Math.min(1, k)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }   // a soft lift on the bar's downbeat
  const fillSize = (t, fam, w, max) => { ctx.font = ffont(fam, 100); ftrack(ctx, 0); return Math.min(max, 100*w/Math.max(1, ctx.measureText(t).width)); };
  // a line of type at size; when it's the hit, it scales up, shakes and turns black on a solid block
  const line = (t, x, y, size, fam, color, on) => {
    const sc = on ? 1 + .12*k : 1;
    ctx.save(); ctx.translate(x + (on ? shake : 0), y); ctx.scale(sc, sc);
    ctx.font = ffont(fam, size); ftrack(ctx, 0); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if(on){ const w = ctx.measureText(t).width; ctx.fillStyle = color; ctx.fillRect(-w/2 - 14*s, -size*.52, w + 28*s, size*1.04); }
    ctx.fillStyle = on ? '#000000' : color; ctx.fillText(t, 0, size*.05);
    ctx.restore();
  };
  fstack(kk => {
    const rows = [];
    rows.push({h: 50*s*kk, draw: y => { ftext(ctx, up(f.presenter), cx, y - 6*s, {fam:'Space Grotesk', size:26*s*kk, color:'#ffffff', maxW:mw, track:.3}); ctx.fillStyle = red; ctx.fillRect(cx - 60*s, y + 16*s*kk, 120*s, 5*s); }});
    heads.forEach((hd, i)=>{
      const g = fhead(A, i, cx, mw, Math.min(220*s, H*.17)*kk, 28*s), logo = A.logo(i), photo = A.photo(i), name = up(hd.name), on = hit === 'h' + i;
      const size = fillSize(name, 'Anton', g.nw*.94, H*.15*kk), b = logo ? flogoBox(A, logo, g.nw*.94, Math.min(size*1.2, H*.15)*kk) : null, mainH = b ? b.h : size*1.1, tagH = hd.tag ? 40*s*kk : 0;
      rows.push({h: Math.max(mainH + tagH, g.ph) + 10*s*kk, draw: y => {
        const top = y - (mainH + tagH)/2, my = top + mainH/2;
        if(photo){
          const pw = g.pw, ph = g.ph, sx = shake*(on ? 1 : .3), x0 = g.px - pw/2 + sx, y0 = y - ph/2, img = fduo(A, photo, ['#000000', '#000000', '#ffffff'], 200, 200*ph/pw);
          if(img) ctx.drawImage(img, x0, y0, pw, ph); else fcover(ctx, photo, x0, y0, pw, ph);
          ctx.lineWidth = 5*s; ctx.strokeStyle = on ? '#ffffff' : red; ctx.strokeRect(x0, y0, pw, ph);
        }
        if(b){
          const sc = on ? 1 + .12*k : 1;
          ctx.save(); ctx.translate(g.nx + (on ? shake : 0), my); ctx.scale(sc, sc);
          if(on){ ctx.fillStyle = '#ffffff'; ctx.fillRect(-b.w/2 - 14*s, -b.h/2 - 8*s, b.w + 28*s, b.h + 16*s); }
          const t = on ? ftint(A, logo, '#000000') : null; ctx.drawImage(t || logo, -b.w/2, -b.h/2, b.w, b.h);
          ctx.restore();
        } else line(name, g.nx, my, size, 'Anton', '#ffffff', on);
        if(hd.tag){
          const ty = top + mainH + tagH/2, ts = ffit(ctx, up(hd.tag), 'Space Grotesk', 24*s*kk, g.nw*.8, .25), tw = ctx.measureText(up(hd.tag)).width;
          ctx.fillStyle = red; ctx.fillRect(g.nx - tw/2 - 12*s, ty - ts*.75, tw + 24*s, ts*1.5);
          ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(hd.tag), g.nx, ty);
        }
      }});
    });
    const sup = '+ ' + up(f.support), ss = fillSize(sup, 'Anton', mw*.8, 60*s*kk);
    rows.push({h: ss*1.15, draw: y => line(sup, cx, y, ss, 'Anton', '#ffffff', false)});
    rows.push({h: 32*s*kk, draw: y => ftext(ctx, up(f.extra), cx, y, {fam:'Space Grotesk', size:22*s*kk, color:'#ffffff', maxW:mw, track:.2})});
    const ds = fillSize(up(f.date), 'Bebas Neue', mw, 170*s*kk), vs = fillSize(up(f.venue), 'Anton', mw*.86, 72*s*kk);
    rows.push({h: ds*1.02, draw: y => line(up(f.date), cx, y, ds, 'Bebas Neue', red, hit === 'date')});
    rows.push({h: vs*1.15, draw: y => line(up(f.venue), cx, y, vs, 'Anton', '#ffffff', hit === 'venue')});
    rows.push({h: 36*s*kk, draw: y => ftext(ctx, up(f.times) + '  /  ' + up(f.details), cx, y, {fam:'Space Grotesk', size:24*s*kk, color:'#ffffff', maxW:mw, track:.1})});
    rows.push({h: 64*s*kk, draw: y => {
      const ts = ffit(ctx, up(f.tickets), 'Archivo Black', 30*s*kk, mw*.8, .08), tw = ctx.measureText(up(f.tickets)).width + 48*s;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - tw/2, y - ts*1.05, tw, ts*2.1);
      ctx.fillStyle = '#000000'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(f.tickets), cx, y + ts*.05);
    }});
    return rows;
  }, H*.04, H*.96, 30*s);
}

/* ---- 08 Liquid chrome: Y2K chrome lettering rippling letter by letter under a sweep of light, with rising bubbles
   and twinkling sparkles ---- */
// letters on a travelling wave (whole cycles per loop), chrome-filled with a light band crossing them
function fchrome(ctx, text, cx, y, size, p, fam, amp, salt){
  const ch = [...text]; ctx.font = ffont(fam, size); ftrack(ctx, size*.02);
  const ws = ch.map(c => ctx.measureText(c).width), total = ws.reduce((a, b)=>a + b, 0), x0 = cx - total/2;
  const g = ctx.createLinearGradient(0, y - size*.6, 0, y + size*.6);
  [[0, '#ffffff'], [.32, '#b8ccff'], [.48, '#26336b'], [.53, '#eef3ff'], [.78, '#8ea4dc'], [1, '#ffffff']].forEach(([o, c])=>g.addColorStop(o, c));
  const bx = x0 - total*.3 + ffract(2*p + salt*.17)*total*1.6, sh = ctx.createLinearGradient(bx - size, 0, bx + size, 0);
  sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(.5, 'rgba(255,255,255,.85)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size*.1; ctx.strokeStyle = '#0b1030';
  let x = x0;
  ch.forEach((c, i)=>{
    const yy = y + amp*size*fwave(p, 2, -i*.07 + salt*.31);
    ctx.strokeText(c, x, yy); ctx.fillStyle = g; ctx.fillText(c, x, yy); ctx.fillStyle = sh; ctx.fillText(c, x, yy);
    x += ws[i];
  });
}
function flyerChrome(ctx, W, H, p, f, A){
  A = A || FLYER_NO_ASSETS;
  const s = Math.min(W, H*.8)/1000, cx = W/2, mw = Math.min(W*.9, 960*s), heads = flyerHeads(f), pink = '#ff6ad5', amp = .06*(.5 + .5*FLY_E);
  fshade(ctx, W, H, 0, H, .25, .45, '8,10,40');
  for(let i = 0; i < 14; i++){   // bubbles rising one or two screens per loop
    const k = 1 + (i % 2), t = ffract(k*p + fhash(i, 71)), r = (14 + 30*fhash(i, 72))*s, x = fhash(i, 73)*W + 18*s*fwave(p, 2, fhash(i, 74)), y = H + r - t*(H + 2*r);
    ctx.lineWidth = 2*s; ctx.strokeStyle = 'rgba(220,235,255,.35)'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(x - r*.35, y - r*.35, r*.18, 0, TAU); ctx.fill();
  }
  for(let i = 0; i < 12; i++){   // sparkles twinkling on and off
    const tw = Math.pow(Math.max(0, fwave(p, 1 + (i % 3), fhash(i, 75))), 3); if(tw < .02) continue;
    ctx.fillStyle = i % 2 ? '#ffffff' : '#cfe0ff'; ctx.globalAlpha = tw; fstar(ctx, fhash(i, 76)*W, H*(.03 + .94*fhash(i, 77)), 3*s*tw, 30*s*tw, 4, TAU*p*(i % 2 ? 1 : -1)); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const kick = fkick(p, 8);
  fstack(k => {
    const rows = [];
    rows.push({h: 48*s*k, draw: y => { ctx.shadowColor = 'rgba(120,160,255,.9)'; ctx.shadowBlur = 14*s; ftext(ctx, up(f.presenter), cx, y, {fam:'Space Grotesk', size:26*s*k, color:'#ffffff', maxW:mw, track:.28}); ctx.shadowBlur = 0; }});
    heads.forEach((hd, i)=>{
      const g = fhead(A, i, cx, mw, Math.min(200*s, H*.15)*k, 30*s), logo = A.logo(i), photo = A.photo(i), name = up(hd.name);
      const size = ffit(ctx, name, 'Orbitron', 118*s*k, g.nw*.9, .02), b = logo ? flogoBox(A, logo, g.nw*.9, Math.min(size*1.5, H*.14)) : null;
      const mainH = b ? b.h : size*(1.2 + 2*amp), tagH = hd.tag ? 46*s*k : 0;
      rows.push({h: Math.max(mainH + tagH, g.ph) + 14*s*k, draw: y => {
        const top = y - (mainH + tagH)/2, my = top + mainH/2;
        if(photo){   // a chrome-rimmed bubble, bobbing
          const rx = g.pw/2, ry = g.ph/2, py = y + 10*s*fwave(p, 2, i*.5), img = fduo(A, photo, ['#0b1030', '#3d5bd6', '#b8ccff', '#ffffff'], 220, 220*ry/rx);
          const rim = ctx.createLinearGradient(0, py - ry, 0, py + ry); rim.addColorStop(0, '#ffffff'); rim.addColorStop(.5, '#26336b'); rim.addColorStop(1, '#eef3ff');
          ctx.save(); ctx.fillStyle = rim; ctx.beginPath(); ctx.ellipse(g.px, py, rx + 8*s, ry + 8*s, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(g.px, py, rx, ry, 0, 0, TAU); ctx.clip();
          if(img) ctx.drawImage(img, g.px - rx, py - ry, 2*rx, 2*ry); else fcover(ctx, photo, g.px - rx, py - ry, 2*rx, 2*ry);
          ctx.restore();
        }
        if(b){   // the logo rides the wave, with a glint passing over it on the beat
          const ly = my + amp*b.h*fwave(p, 2, i*.31) - b.h/2, gl = ftint(A, logo, '#ffffff');
          ctx.shadowColor = 'rgba(11,16,48,.8)'; ctx.shadowBlur = 16*s; ctx.drawImage(logo, g.nx - b.w/2, ly, b.w, b.h); ctx.shadowBlur = 0;
          if(gl && kick > .02){ ctx.globalAlpha = Math.min(1, .5*kick); ctx.drawImage(gl, g.nx - b.w/2, ly, b.w, b.h); ctx.globalAlpha = 1; }
        } else fchrome(ctx, name, g.nx, my, size, p, 'Orbitron', amp, i);
        if(hd.tag){
          const ty = top + mainH + tagH/2, ts = ffit(ctx, up(hd.tag), 'Space Grotesk', 24*s*k, g.nw*.8, .2), tw = ctx.measureText(up(hd.tag)).width;
          ctx.fillStyle = 'rgba(120,150,255,.28)'; frrect(ctx, g.nx - tw/2 - 18*s, ty - ts*.85, tw + 36*s, ts*1.7, ts*.85); ctx.fill();
          ctx.lineWidth = 2*s; ctx.strokeStyle = 'rgba(230,240,255,.8)'; ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(hd.tag), g.nx, ty);
        }
      }});
    });
    rows.push({h: 52*s*k, draw: y => ftext(ctx, 'WITH ' + up(f.support), cx, y, {fam:'Space Grotesk', size:36*s*k, color:'#ffffff', maxW:mw, track:.1})});
    rows.push({h: 34*s*k, draw: y => ftext(ctx, up(f.extra), cx, y, {fam:'Space Grotesk', size:22*s*k, color:pink, maxW:mw, track:.2})});
    rows.push({h: 110*s*k, draw: y => {   // the date on a glossy pill that swells on the beat
      const ds = ffit(ctx, up(f.date), 'Orbitron', 52*s*k, mw*.8, .04), dw = ctx.measureText(up(f.date)).width + 70*s, dh = ds*2;
      fpunch(ctx, cx, y, 1 + .04*kick, ()=>{
        const gg = ctx.createLinearGradient(0, y - dh/2, 0, y + dh/2); gg.addColorStop(0, '#ff9be6'); gg.addColorStop(.5, '#b14cff'); gg.addColorStop(1, '#5b2bff');
        ctx.fillStyle = gg; frrect(ctx, cx - dw/2, y - dh/2, dw, dh, dh/2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)'; frrect(ctx, cx - dw/2 + dh*.3, y - dh/2 + dh*.1, dw - dh*.6, dh*.32, dh*.16); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(f.date), cx, y + ds*.05);
      });
    }});
    rows.push({h: 56*s*k, draw: y => ftext(ctx, up(f.venue), cx, y, {fam:'Orbitron', size:38*s*k, color:'#ffffff', maxW:mw, track:.06})});
    rows.push({h: 40*s*k, draw: y => ftext(ctx, up(f.times) + ' · ' + up(f.details), cx, y, {fam:'Space Grotesk', size:24*s*k, color:'#dfe8ff', maxW:mw, track:.06})});
    rows.push({h: 62*s*k, draw: y => {
      const ts = ffit(ctx, up(f.tickets), 'Space Grotesk', 28*s*k, mw*.8, .12), tw = ctx.measureText(up(f.tickets)).width + 50*s;
      ctx.lineWidth = 3*s; ctx.strokeStyle = '#ffffff'; frrect(ctx, cx - tw/2, y - ts, tw, ts*2, ts); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(f.tickets), cx, y);
    }});
    return rows;
  }, H*.04, H*.96, 34*s);
}

/* ---- 09 Laser sweep: neon outline type under laser fans swinging from the bottom corners; a scan beam travels
   down and back up, lighting each row as it passes ---- */
function flyerLaser(ctx, W, H, p, f, A){
  A = A || FLYER_NO_ASSETS;
  const s = Math.min(W, H*.8)/1000, cx = W/2, mw = Math.min(W*.9, 960*s), heads = flyerHeads(f);
  const green = '#00ff88', pink = '#ff2bd6', cyan = '#00e5ff', kick = fkick(p, 8);
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  for(const side of [-1, 1]) for(let j = 0; j < 6; j++){   // two fans of beams, swinging twice per loop
    const a = -Math.PI/2 - side*(.12 + j*.11 + .32*(.5 + .5*fwave(p, 2, j*.04 + (side > 0 ? .5 : 0)))), ox = side < 0 ? 0 : W, len = H*1.8;
    const col = j % 2 ? pink : green;
    ctx.strokeStyle = col; ctx.lineCap = 'round';
    ctx.globalAlpha = .1 + .12*kick; ctx.lineWidth = 14*s; ctx.beginPath(); ctx.moveTo(ox, H); ctx.lineTo(ox + Math.cos(a)*len, H + Math.sin(a)*len); ctx.stroke();
    ctx.globalAlpha = .7; ctx.lineWidth = 2.5*s; ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const sy = H*(.5 - .46*Math.cos(TAU*p));   // the scan beam: down, then back up
  const sg = ctx.createLinearGradient(0, sy - 40*s, 0, sy + 40*s); sg.addColorStop(0, 'rgba(0,229,255,0)'); sg.addColorStop(.5, 'rgba(0,229,255,.35)'); sg.addColorStop(1, 'rgba(0,229,255,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, sy - 40*s, W, 80*s); ctx.fillStyle = 'rgba(200,255,255,.85)'; ctx.fillRect(0, sy - s, W, 2*s);
  ctx.globalCompositeOperation = 'source-over';
  fshade(ctx, W, H, H*.82, H, 0, .45, '0,40,30');   // haze on the floor
  const lit = y => Math.exp(-Math.pow((y - sy)/(90*s), 2));
  const ws = 'wordSpacing' in ctx;   // Monoton's own space is a sliver: open the words up
  const neon = (t, y, o) => {
    const L = lit(y); ctx.shadowColor = o.color; ctx.shadowBlur = (10 + 34*L)*s;
    if(ws && o.fam === 'Monoton') ctx.wordSpacing = (o.size*.35).toFixed(1) + 'px';
    ftext(ctx, t, o.x || cx, y, Object.assign({}, o, {alpha: .72 + .28*L}));
    ctx.shadowBlur = 0; if(ws) ctx.wordSpacing = '0px';
  };
  fstack(k => {
    const rows = [];
    rows.push({h: 46*s*k, draw: y => neon(up(f.presenter), y, {fam:'Space Grotesk', size:26*s*k, color:cyan, maxW:mw, track:.3})});
    heads.forEach((hd, i)=>{
      const g = fhead(A, i, cx, mw, Math.min(200*s, H*.15)*k, 30*s), logo = A.logo(i), photo = A.photo(i), name = up(hd.name), col = i % 2 ? pink : green;
      const size = ffit(ctx, name, 'Monoton', 130*s*k, g.nw*.92, .02), b = logo ? flogoBox(A, logo, g.nw*.9, Math.min(size*1.5, H*.14)) : null;
      const mainH = b ? b.h : size*1.15, tagH = hd.tag ? 40*s*k : 0;
      rows.push({h: Math.max(mainH + tagH, g.ph) + 14*s*k, draw: y => {
        const top = y - (mainH + tagH)/2, my = top + mainH/2, L = lit(my);
        if(photo){   // phosphor-green pixels in a frame traced with corner brackets
          const pw = g.pw, ph = g.ph, x0 = g.px - pw/2, y0 = y - ph/2, img = fduo(A, photo, ['#000000', '#003a1f', '#00ff88', '#e0fff0'], 120, 120*ph/pw), c = Math.min(pw, ph)*.22;
          ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = .75 + .25*lit(y); if(img) ctx.drawImage(img, x0, y0, pw, ph); else fcover(ctx, photo, x0, y0, pw, ph); ctx.restore();
          ctx.strokeStyle = col; ctx.lineWidth = 4*s; ctx.shadowColor = col; ctx.shadowBlur = (8 + 24*lit(y))*s;
          for(const [qx, qy] of [[0, 0], [1, 0], [0, 1], [1, 1]]){ const ex = x0 + qx*pw, ey = y0 + qy*ph, dx = qx ? -c : c, dy = qy ? -c : c; ctx.beginPath(); ctx.moveTo(ex + dx, ey); ctx.lineTo(ex, ey); ctx.lineTo(ex, ey + dy); ctx.stroke(); }
          ctx.shadowBlur = 0;
        }
        if(b){   // the logo as a neon silhouette under the real thing, flaring as the beam passes
          const t = ftint(A, logo, col), lx = g.nx - b.w/2, ly = my - b.h/2;
          if(t){ ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = col; ctx.shadowBlur = (12 + 36*L)*s; ctx.globalAlpha = .5 + .5*L; ctx.drawImage(t, lx, ly, b.w, b.h); ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over'; }
          ctx.drawImage(logo, lx, ly, b.w, b.h);
        } else neon(name, my, {fam:'Monoton', size, color:col, maxW:g.nw*.92, x:g.nx, track:.02});
        if(hd.tag) neon(up(hd.tag), top + mainH + tagH/2, {fam:'Space Grotesk', size:24*s*k, color:'#ffffff', maxW:g.nw*.86, x:g.nx, track:.25});
      }});
    });
    rows.push({h: 52*s*k, draw: y => neon('W/ ' + up(f.support), y, {fam:'Space Grotesk', size:36*s*k, color:'#ffffff', maxW:mw, track:.12})});
    rows.push({h: 32*s*k, draw: y => neon(up(f.extra), y, {fam:'Space Grotesk', size:21*s*k, color:cyan, maxW:mw, track:.25})});
    rows.push({h: 96*s*k, draw: y => fpunch(ctx, cx, y, 1 + .05*kick, ()=>neon(up(f.date), y, {fam:'Monoton', size:72*s*k, color:pink, maxW:mw*.95}))});
    rows.push({h: 54*s*k, draw: y => neon(up(f.venue), y, {fam:'Orbitron', size:36*s*k, color:'#ffffff', maxW:mw, track:.08})});
    rows.push({h: 40*s*k, draw: y => neon(up(f.times) + ' · ' + up(f.details), y, {fam:'Space Grotesk', size:24*s*k, color:green, maxW:mw, track:.06})});
    rows.push({h: 64*s*k, draw: y => {
      const ts = ffit(ctx, up(f.tickets), 'Space Grotesk', 28*s*k, mw*.8, .14), tw = ctx.measureText(up(f.tickets)).width + 50*s, L = lit(y);
      ctx.shadowColor = green; ctx.shadowBlur = (10 + 30*L)*s; ctx.lineWidth = 3*s; ctx.strokeStyle = green; ctx.strokeRect(cx - tw/2, y - ts, tw, ts*2); ctx.shadowBlur = 0;
      neon(up(f.tickets), y, {fam:'Space Grotesk', size:28*s*k, color:green, maxW:mw*.8, track:.14});
    }});
    return rows;
  }, H*.04, H*.94, 34*s);
}

/* ---- 10 Cut-and-paste zine: ransom-note letters on paper scraps, torn strips with tape and a marker ring round
   the date, all boiling stop-motion style: still between steps, jumping on each one ---- */
const ZINE_FONTS = ['Anton', 'Bungee', 'Playfair Display', 'Archivo Black', 'Rubik Mono One', 'Bebas Neue'];
const ZINE_PAPER = [['#ffffff', '#111111'], ['#ffd60a', '#111111'], ['#111111', '#ffffff'], ['#ff5fa2', '#111111'], ['#ff3b30', '#ffffff'], ['#f2ede0', '#c8102e']];
const ZINE_STEPS = 48;   // boil steps per loop (6 a second on an 8 s loop)
// letters cut from different papers and faces; returns the width used. Each letter keeps its face and paper; only the jitter boils
function fransom(ctx, text, cx, y, size, p, salt, maxW){
  const ch = [...text], st = fseg(p, ZINE_STEPS);
  const widths = sz => ch.map((c, i)=>{ if(c === ' ') return sz*.35; ctx.font = ffont(ZINE_FONTS[Math.floor(fhash(i, salt)*ZINE_FONTS.length)], sz); ftrack(ctx, 0); return ctx.measureText(c).width + sz*.3; });
  let ws = widths(size), total = ws.reduce((a, b)=>a + b, 0);
  if(maxW && total > maxW){ size *= maxW/total; ws = widths(size); total = ws.reduce((a, b)=>a + b, 0); }
  let x = cx - total/2;
  ch.forEach((c, i)=>{
    const w = ws[i];
    ctx.save(); ctx.translate(x + w/2 + (fhash(st*17 + i, salt + 5) - .5)*size*.05*FLY_E, y + (fhash(st*23 + i, salt + 6) - .5)*size*.05*FLY_E);
    ctx.rotate((fhash(i, salt + 3) - .5)*.26 + (fhash(st*31 + i, salt + 4) - .5)*.07*FLY_E);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if(c === ' '){ ctx.strokeText(' ', 0, 0); ctx.restore(); x += w; return; }
    const [bg, fg] = ZINE_PAPER[Math.floor(fhash(i, salt + 1)*ZINE_PAPER.length)], sz = size*(.82 + .3*fhash(i, salt + 2));
    ctx.font = ffont(ZINE_FONTS[Math.floor(fhash(i, salt)*ZINE_FONTS.length)], sz); ftrack(ctx, 0);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-w/2 + size*.07, -sz*.55 + size*.05, w - size*.06, sz*1.1);
    ctx.fillStyle = bg; ctx.fillRect(-w/2 + size*.03, -sz*.58, w - size*.06, sz*1.12);
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1, sz*.015); ctx.strokeStyle = fg; ctx.strokeText(c, 0, sz*.04);   // letter by letter: the outline also lets the checks read it
    ctx.fillStyle = fg; ctx.fillText(c, 0, sz*.04);
    ctx.restore(); x += w;
  });
  return total;
}
// a torn paper strip with a strip of tape on it, w × h centred on (x, y)
function fstrip(ctx, x, y, w, h, color, rot, salt){
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-w/2 + 6, -h/2 + 6, w, h);
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-w/2, -h/2);
  const n = 14;
  for(let i = 1; i <= n; i++) ctx.lineTo(-w/2 + w*i/n, -h/2 + (fhash(i, salt)*.12 - .04)*h);
  for(let i = n; i >= 0; i--) ctx.lineTo(-w/2 + w*i/n, h/2 - (fhash(i, salt + 9)*.12 - .04)*h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,250,215,.55)'; ctx.save(); ctx.translate(-w/2 + h*.3, -h/2); ctx.rotate(-.5); ctx.fillRect(-h*.45, -h*.14, h*.9, h*.28); ctx.restore();
  ctx.restore();
}
function flyerZine(ctx, W, H, p, f, A){
  A = A || FLYER_NO_ASSETS;
  const s = Math.min(W, H*.8)/1000, cx = W/2, mw = Math.min(W*.9, 960*s), heads = flyerHeads(f), st = fseg(p, ZINE_STEPS);
  const jig = (i, amt) => (fhash(st*13 + i, 91) - .5)*amt*FLY_E;   // this step's wobble for strip i
  ctx.fillStyle = 'rgba(0,0,0,.18)';   // a corner of halftone dots
  for(let r = 0; r < 9; r++) for(let c = 0; c < 9; c++){ const rad = (1 - (r + c)/16)*9*s; if(rad > .5){ ctx.beginPath(); ctx.arc(W - 24*s - c*24*s, 24*s + r*24*s, rad, 0, TAU); ctx.fill(); } }
  // one strip of text: paper, colour, type face and size
  const strip = (t, y, o, i) => {
    const sz = ffit(ctx, t, o.fam, o.size, o.maxW || mw*.86, o.track || 0), w = ctx.measureText(t).width + sz*1.4, rot = (o.rot || 0) + jig(i, .02);
    fstrip(ctx, cx + jig(i + 50, 6*s), y, w, sz*1.7, o.bg, rot, i + 3);
    ctx.save(); ctx.translate(cx + jig(i + 50, 6*s), y); ctx.rotate(rot); ftext(ctx, t, 0, 0, {fam:o.fam, size:o.size, color:o.color, maxW:o.maxW || mw*.86, track:o.track}); ctx.restore();
  };
  fstack(k => {
    const rows = [];
    rows.push({h: 58*s*k, draw: y => strip(up(f.presenter), y, {fam:'mono', size:24*s*k, bg:'#ffffff', color:'#111111', rot:-.02, track:.08}, 0)});
    heads.forEach((hd, i)=>{
      const g = fhead(A, i, cx, mw, Math.min(210*s, H*.16)*k, 34*s), logo = A.logo(i), photo = A.photo(i), size = Math.min(112*s*k, H*.1);
      const b = logo ? flogoBox(A, logo, g.nw*.86, Math.min(size*1.4, H*.13)) : null, mainH = b ? b.h + 24*s*k : size*1.3, tagH = hd.tag ? 46*s*k : 0;
      rows.push({h: Math.max(mainH + tagH, g.ph + 20*s*k) + 10*s*k, draw: y => {
        const top = y - (mainH + tagH)/2, my = top + mainH/2;
        if(photo){   // a xeroxed print, taped down at a tilt
          const pw = g.pw, ph = g.ph, img = fduo(A, photo, ['#111111', '#111111', '#8a8578', '#f2ede0'], 200, 200*ph/pw);
          ctx.save(); ctx.translate(g.px, y); ctx.rotate((i % 2 ? .06 : -.06) + jig(i + 20, .05));
          ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-pw/2 + 8*s, -ph/2 + 8*s, pw, ph);
          if(img) ctx.drawImage(img, -pw/2, -ph/2, pw, ph); else fcover(ctx, photo, -pw/2, -ph/2, pw, ph);
          ctx.fillStyle = 'rgba(255,250,215,.6)'; ctx.fillRect(-pw*.2, -ph/2 - 10*s, pw*.4, 22*s);
          ctx.restore();
        }
        if(b){   // the logo on a white scrap, taped
          ctx.save(); ctx.translate(g.nx, my); ctx.rotate((i % 2 ? -.03 : .03) + jig(i + 30, .04));
          ctx.fillStyle = '#ffffff'; ctx.fillRect(-b.w/2 - 14*s, -b.h/2 - 12*s, b.w + 28*s, b.h + 24*s);
          ctx.drawImage(logo, -b.w/2, -b.h/2, b.w, b.h);
          ctx.fillStyle = 'rgba(255,250,215,.6)'; ctx.fillRect(b.w/2 - 30*s, -b.h/2 - 22*s, 60*s, 20*s);
          ctx.restore();
        } else fransom(ctx, up(hd.name), g.nx, my, size, p, 11 + i*7, g.nw*.94);
        if(hd.tag){
          const ty = top + mainH + tagH/2, t = up(hd.tag), ts = ffit(ctx, t, 'mono', 22*s*k, g.nw*.8, .06), tw = ctx.measureText(t).width + 30*s;
          ctx.save(); ctx.translate(g.nx, ty); ctx.rotate(jig(i + 40, .03)); ctx.fillStyle = '#111111'; ctx.fillRect(-tw/2, -ts*.8, tw, ts*1.6);
          ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, 0); ctx.restore();
        }
      }});
    });
    rows.push({h: 80*s*k, draw: y => strip('+ ' + up(f.support), y, {fam:'Anton', size:44*s*k, bg:'#ffd60a', color:'#111111', rot:-.025, track:.03}, 5)});
    rows.push({h: 48*s*k, draw: y => strip(up(f.extra), y, {fam:'mono', size:20*s*k, bg:'#ff5fa2', color:'#111111', rot:.015}, 6)});
    rows.push({h: 120*s*k, draw: y => {   // the date in cut-out letters, ringed in red marker
      const w = fransom(ctx, up(f.date), cx, y, 70*s*k, p, 41, mw*.86);
      ctx.strokeStyle = '#e8112d'; ctx.lineCap = 'round'; ctx.lineWidth = 6*s;
      for(let j = 0; j < 2; j++){ ctx.beginPath(); ctx.ellipse(cx + jig(60 + j, 8*s), y + jig(62 + j, 6*s), w/2 + 30*s, 62*s*k, jig(64 + j, .06) - .03, .2 + j*.3, .2 + j*.3 + TAU*.94); ctx.stroke(); }
    }});
    rows.push({h: 74*s*k, draw: y => strip(up(f.venue), y, {fam:'Archivo Black', size:38*s*k, bg:'#ff3b30', color:'#ffffff', rot:.02, track:.04}, 7)});
    rows.push({h: 54*s*k, draw: y => strip(up(f.times) + ' · ' + up(f.details), y, {fam:'mono', size:22*s*k, bg:'#ffffff', color:'#111111', rot:-.01}, 8)});
    rows.push({h: 66*s*k, draw: y => strip(up(f.tickets), y, {fam:'Archivo Black', size:30*s*k, bg:'#111111', color:'#ffd60a', rot:.02, track:.06}, 9)});
    return rows;
  }, H*.04, H*.96, 28*s);
}

const FLYER_LAYOUTS = {
  signal:  {name:'Signal corruption', draw: flyerSignal},
  hypno:   {name:'Hypno vortex',      draw: flyerHypno},
  blast:   {name:'Birthday blast',    draw: flyerBlast},
  terminal:{name:'Terminal waveform', draw: flyerTerminal},
  illustrated:{name:'Illustrated',   draw: flyerIllustrated},
  flap:    {name:'Departure board',   draw: flyerFlap},
  slam:    {name:'Strobe slam',       draw: flyerSlam},
  chrome:  {name:'Liquid chrome',     draw: flyerChrome},
  laser:   {name:'Laser sweep',       draw: flyerLaser},
  zine:    {name:'Cut-and-paste zine', draw: flyerZine},
};
// the whole overlay for one frame (p is the loop phase, 0..1)
function drawFlyer(ctx, W, H, p, fl, assets){
  const L = FLYER_LAYOUTS[fl.layout]; if(!L) return;
  const f = Object.assign({}, FLYER_DEFAULT, fl.fields);
  FLY_E = (FLYER_ENERGY[fl.energy] || FLYER_ENERGY[1])[1];
  const A = assets ? {logo: i => fl.useLogos !== false ? assets.logo(i) : null, photo: i => fl.usePhotos !== false ? assets.photo(i) : null, art: ()=>assets.art ? assets.art() : null, mk: assets.mk, cache: assets.cache, fit: fl.fit === true} : FLYER_NO_ASSETS;
  ctx.save(); L.draw(ctx, W, H, ffract(p), f, A); ctx.restore();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
}

/* ready-made looks: a visual (layers as in SCENE_DEFS, plus pal: gradient stops and g: globals) and a layout */
const FLYER_LOOKS = [
  {name:'Signal corruption', layout:'signal', loop:8, layers:[
    {vis:'streakTunnel', preset:0, ...{blend:0, key:0}, p:{lines:80, glow:.9, wiggle:.6, flowCycles:4, core:.24}, pal:['#ff0040', '#000000', '#00ffe0', '#000000', '#2f6bff', '#ff2d95'], g:{stopSoft:.2, palCycles:1}},
    {vis:'fxRgb', preset:3, blend:0, key:0}]},
  {name:'Hypno vortex', layout:'hypno', loop:8, layers:[
    {vis:'jaggedRings', preset:4, blend:0, key:0, p:{twist:1.6, spinCycles:1, fold:6, lobes:6, lobeIn:.1, rings:9, gamma:.75, jag:.18, jagFreq:36, flowCycles:-2, beats:0, duty:.5, ringShift:.25}, pal:['#ff4fa3', '#0a0a0a', '#5fffc8', '#ffffff'], g:{stopSoft:0}}]},
  {name:'Birthday blast', layout:'blast', loop:8, layers:[
    {vis:'jaggedRings', preset:0, blend:0, key:0, p:{fold:16, lobes:16, lobeOut:.7, lobeSharp:5, lobeIn:0, lobeCycles:2, rings:7, gamma:.55, jag:.25, flowCycles:2, spinCycles:1, ringShift:.5, beats:0}, pal:['#ff7a00', '#ffd000', '#ff3d00', '#fff3a0'], g:{stopSoft:.15}}]},
  {name:'Terminal waveform', layout:'terminal', loop:8, layers:[
    {vis:'tiles', preset:1, blend:0, key:0, p:{cells:24, empty:.7, glowFrac:.25, haze:.15}, pal:['#0b3d0b', '#39ff14', '#ffb000'], g:{stopSoft:.3}}]},
  {name:'Illustrated', layout:'illustrated', loop:8, layers:[
    {vis:'tiles', preset:0, blend:0, key:0, p:{cells:30, empty:.5, glowFrac:.15, flips:96, runLen:3, ringShare:.25, glow:.8, haze:.1}, pal:['#1a0628', '#ff2bd6', '#00e5ff', '#d7ff1f', '#ff5a1f', '#7a1cff'], g:{stopSoft:.1}}]},
  {name:'Departure board', layout:'flap', loop:8, layers:[
    {vis:'truchet', preset:0, blend:0, key:0, p:{flips:8, onBeat:1, beats:16, glow:.4}, pal:['#0d0d0d', '#262626', '#ffb000', '#1a1a1a'], g:{stopSoft:.2}}]},
  {name:'Strobe slam', layout:'slam', loop:8, layers:[
    {vis:'cutup', preset:0, blend:0, key:0, p:{cuts:16, punch:.3, flash:.3}, pal:['#000000', '#ffffff', '#ff1f3d', '#000000'], g:{stopSoft:0}}]},
  {name:'Liquid chrome', layout:'chrome', loop:8, layers:[
    {vis:'liquidChrome', preset:0, blend:0, key:0, pal:['#0b1030', '#7fa7ff', '#e8f0ff', '#ff6ad5', '#ffffff'], g:{stopSoft:.3}}]},
  {name:'Laser sweep', layout:'laser', loop:8, layers:[
    {vis:'lissajous', preset:0, blend:0, key:0, p:{glow:1.2}, pal:['#000000', '#00ff88', '#ff2bd6', '#00e5ff'], g:{stopSoft:.2}}]},
  {name:'Cut-and-paste zine', layout:'zine', loop:8, layers:[
    {vis:'inkPaint', preset:0, blend:0, key:0, p:{boil:1, boilSteps:48}, pal:['#f2ede0', '#111111', '#ff3b30', '#ffd60a', '#ff5fa2'], g:{stopSoft:.1}}]},
];
/* images: per headliner slot (logo0, photo0, logo1, ...), as data URLs. A show pack (show-pack.json beside the
   published page) supplies defaults; FLYER.images holds the viewer's own choices, '' meaning "none". */
const FLYER_SLOT = /^((logo|photo)[0-3]|art)$/;   // art: an illustration for the Illustrated look
const FLYER_PACK = {images: {}};
// off until a look is picked on the Flyer tab
let FLYER = {on:false, look:0, layout:'signal', fields:Object.assign({}, FLYER_DEFAULT), images:{}, useLogos:true, usePhotos:true, fit:false, energy:1};
function flyerImageUrl(slot){
  const own = FLYER.images[slot];
  const u = typeof own === 'string' ? own : FLYER_PACK.images[slot];
  return u && SAFE_IMAGE.test(u) ? u : null;
}
try{
  const saved = JSON.parse(localStorage.getItem(FLYER_KEY) || 'null');
  if(saved && typeof saved === 'object'){
    FLYER.on = saved.on !== false;
    if(FLYER_LAYOUTS[saved.layout]) FLYER.layout = saved.layout;
    if(saved.look >= 0 && saved.look < FLYER_LOOKS.length) FLYER.look = saved.look|0;
    for(const [k] of FLYER_FIELDS){ const v = (saved.fields || {})[k]; if(typeof v === 'string' && !(FLYER_OLD_DEFAULTS[k] || []).includes(v)) FLYER.fields[k] = v; }
    for(const [k, v] of Object.entries(saved.images || {})) if(FLYER_SLOT.test(k) && typeof v === 'string' && (v === '' || SAFE_IMAGE.test(v))) FLYER.images[k] = v;
    FLYER.useLogos = saved.useLogos !== false; FLYER.usePhotos = saved.usePhotos !== false; FLYER.fit = saved.fit === true;
    if([0, 1, 2].includes(saved.energy)) FLYER.energy = saved.energy;
  }
}catch(e){}
function saveFlyer(){ try{ localStorage.setItem(FLYER_KEY, JSON.stringify(FLYER)); return true; }catch(e){ return false; } }
