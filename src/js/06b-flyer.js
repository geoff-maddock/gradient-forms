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
  extra:'Lasers + visuals by Keebs',
  date:'Sat Dec 12 2026',
  venue:'Collapse · Pittsburgh',
  times:'Doors 9:30 · Music 10PM–3AM',
  details:'21+ · BYOB · $20',
  tickets:'tickets.mnmlevents.com',
  tagline:'a brain-defrag hyper-on-experience lazer rave',
  banner:"Cutups' 50th Birthday Bash",
  badge:'50 years',
};
const FLYER_FIELDS = [
  ['presenter','Presented by'], ['heads','Headliners (one per line: Name | tag)', 'area'], ['support','Support'], ['extra','Extra line'],
  ['date','Date'], ['venue','Venue · city'], ['times','Times'], ['details','Entry details'], ['tickets','Tickets'],
  ['tagline','Tagline (Signal corruption)'], ['banner','Banner (Birthday blast)'], ['badge','Badge (Birthday blast)'],
];
// fonts the layouts use: all are in the page's Google Fonts link, with system fallbacks
const FLYER_FONTS = {'Rubik Mono One':'400', 'Space Grotesk':'700', 'Bungee':'400', 'Archivo Black':'400', 'Anton':'400', 'Press Start 2P':'400'};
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
function fshade(ctx, W, H, y0, y1, a0, a1, rgb){
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, `rgba(${rgb || '0,0,0'},${a0})`); g.addColorStop(1, `rgba(${rgb || '0,0,0'},${a1})`);
  ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
}

/* ---- 01 Signal corruption: neon on black, names split into RGB and glitch ---- */
function flyerSignal(ctx, W, H, p, f){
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
  ftext(ctx, up(f.date), cx, H*.135, {fam:'Rubik Mono One', size:58*s, color:'#ff2d95', maxW:mw, track:.04});
  // headliners: three offset colour passes, sliced sideways during glitch bursts
  const heads = flyerHeads(f), seg = fseg(p, 32);
  heads.forEach((hd, i)=>{
    const y = H*fspread(i, heads.length, .3, .47), name = up(hd.name);
    const size = ffit(ctx, name, 'Rubik Mono One', 150*s, mw*.92);
    const burst = fhash(seg, 3 + i) > .72, jit = (3 + 3*fwave(p, 6, i*.37))*s, dx = jit + (burst ? 16*s*fhash(seg, 9 + i) : 0);
    const passes = [['#ff0040', -dx, 0], ['#00ff6a', 0, burst ? -2*s : 0], ['#2f6bff', dx, 0]];
    const draw = ox => { ctx.globalCompositeOperation = 'lighter'; for(const [c, px, py] of passes){ ctx.fillStyle = c; ctx.fillText(name, cx + px + ox, y + py); } ctx.globalCompositeOperation = 'source-over'; };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if(!burst) draw(0);
    else {
      const n = 5, top = y - size*.55, hgt = size*1.1/n;
      for(let k = 0; k < n; k++){ ctx.save(); ctx.beginPath(); ctx.rect(0, top + k*hgt, W, hgt + 1); ctx.clip(); draw((fhash(seg*7 + k, 11 + i) - .5)*60*s); ctx.restore(); }
    }
    if(hd.tag){
      const ts = ffit(ctx, up(hd.tag), 'Space Grotesk', 30*s, mw*.8, .3), tw = ctx.measureText(up(hd.tag)).width, ty = y + size*.62 + 10*s;
      ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(cx - tw/2 - 14*s, ty - ts*.75, tw + 28*s, ts*1.5);
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText(up(hd.tag), cx, ty);
    }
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
function flyerHypno(ctx, W, H, p, f){
  const s = Math.min(W, H*.8)/1000, cx = W/2, mw = Math.min(W*.9, 940*s), heads = flyerHeads(f);
  const tick = `${up(f.date)} ✦ ${heads.map(h => up(h.name)).join(' ✦ ')} ✦ ${up(f.venue)} ✦ `;
  fticker(ctx, W, 30*s, 60*s, tick, 'Archivo Black', 30*s, '#5fffc8', '#0a0a0a', 2, p);
  // presenter pill
  const ps = ffit(ctx, up(f.presenter), 'Archivo Black', 28*s, mw*.8, .14), pw = ctx.measureText(up(f.presenter)).width;
  ctx.fillStyle = '#ffffff'; frrect(ctx, cx - pw/2 - 22*s, H*.115 - ps*.85, pw + 44*s, ps*1.7, ps*.85); ctx.fill();
  ctx.fillStyle = '#0a0a0a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(f.presenter), cx, H*.115);
  heads.forEach((hd, i)=>{
    const y = H*fspread(i, heads.length, .3, .49), name = up(hd.name);
    const size = ffit(ctx, name, 'Bungee', 120*s, mw*.78), w = ctx.measureText(name).width;
    const ang = .045*fwave(p, 2, i*.25), sc = 1 + .035*fwave(p, 4, i*.5);
    ctx.save(); ctx.translate(cx, y); ctx.rotate(ang); ctx.scale(sc, sc);
    const lw = w + 70*s, lh = size*1.25;
    ctx.fillStyle = i % 2 ? '#5fffc8' : '#ff4fa3'; frrect(ctx, -lw/2 + 14*s, -lh/2 + 14*s, lw, lh, 18*s); ctx.fill();
    ctx.fillStyle = '#ffffff'; frrect(ctx, -lw/2, -lh/2, lw, lh, 18*s); ctx.fill();
    ctx.lineWidth = 5*s; ctx.strokeStyle = '#0a0a0a'; ctx.stroke();
    ctx.fillStyle = '#0a0a0a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(name, 0, size*.06);
    ctx.restore();
    if(hd.tag){
      const ts = ffit(ctx, up(hd.tag), 'Archivo Black', 26*s, mw*.7, .12), tw = ctx.measureText(up(hd.tag)).width, ty = y + lh/2 + 26*s;
      ctx.fillStyle = '#0a0a0a'; frrect(ctx, cx - tw/2 - 18*s, ty - ts*.8, tw + 36*s, ts*1.6, ts*.8); ctx.fill();
      ctx.fillStyle = '#5fffc8'; ctx.textAlign = 'center'; ctx.fillText(up(hd.tag), cx, ty);
    }
  });
  // support on a mint label, tilted the other way
  ctx.save(); ctx.translate(cx, H*.635); ctx.rotate(-.03*fwave(p, 2, .5));
  const ss = ffit(ctx, '+ ' + up(f.support), 'Archivo Black', 40*s, mw*.86, .04), sw = ctx.measureText('+ ' + up(f.support)).width;
  ctx.fillStyle = '#5fffc8'; frrect(ctx, -sw/2 - 24*s, -ss*.85, sw + 48*s, ss*1.7, 10*s); ctx.fill(); ctx.lineWidth = 4*s; ctx.strokeStyle = '#0a0a0a'; ctx.stroke();
  ctx.fillStyle = '#0a0a0a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+ ' + up(f.support), 0, 0);
  ctx.restore();
  ftext(ctx, up(f.extra), cx, H*.69, {fam:'Archivo Black', size:26*s, color:'#ffffff', stroke:'#0a0a0a', strokeW:.2, maxW:mw, track:.1});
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
function flyerBlast(ctx, W, H, p, f){
  const s = Math.min(W, H*.8)/1000, cx = W/2, mw = Math.min(W*.9, 940*s), heads = flyerHeads(f);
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
  const [big, ...rest] = String(f.badge || '').trim().split(/\s+/), bx = W - Math.min(W*.15, 150*s), byy = H*.22, br = 80*s;
  if(big){
    ctx.save(); ctx.translate(bx, byy);
    ctx.fillStyle = '#ff2e63'; fstar(ctx, 0, 0, br*.78, br, 18, TAU*p); ctx.fill();
    ctx.fillStyle = '#ffd000'; fstar(ctx, 0, 0, br*.66, br*.84, 18, -TAU*p); ctx.fill();
    ctx.rotate(.12*fwave(p, 3) - .2);
    ftext(ctx, up(big), 0, -br*.12, {fam:'Bungee', size:br*.7, color:'#3b0d00', maxW:br*1.2});
    if(rest.length) ftext(ctx, up(rest.join(' ')), 0, br*.36, {fam:'Archivo Black', size:br*.24, color:'#3b0d00', maxW:br*1.1, track:.1});
    ctx.restore();
  }
  heads.forEach((hd, i)=>{
    const y = H*fspread(i, heads.length, .33, .525), name = up(hd.name);
    const size = ffit(ctx, name, 'Anton', 148*s, mw*.86, .02);
    fbounce(ctx, name, cx, y, size, p, 9, 2);
    if(hd.tag){
      const ts = ffit(ctx, up(hd.tag), 'Archivo Black', 26*s, mw*.7, .12), tw = ctx.measureText(up(hd.tag)).width, ty = y + size*.58 + 14*s;
      ctx.fillStyle = '#3b0d00'; frrect(ctx, cx - tw/2 - 18*s, ty - ts*.8, tw + 36*s, ts*1.6, ts*.8); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(hd.tag), cx, ty);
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
function flyerTerminal(ctx, W, H, p, f){
  const s = Math.min(W, H*.8)/1000, m = Math.max(24*s, W*.045), x0 = m + 34*s, mw = W - 2*x0;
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
  heads.forEach((hd, i)=>{
    const y = H*fspread(i, heads.length, .24, .345), name = up(hd.name);
    const n = cleared ? 0 : Math.min(name.length, Math.max(0, shown)); shown -= name.length;
    const size = ffit(ctx, name, 'Press Start 2P', 76*s, mw*.92);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.shadowColor = green; ctx.shadowBlur = 18*s; ctx.fillStyle = green; ctx.fillText(name.slice(0, n), x0, y); ctx.shadowBlur = 0;
    if(n < name.length && cursorAt === null) cursorAt = {x: x0 + ctx.measureText(name.slice(0, n)).width, y, size};
    if(hd.tag && n === name.length) line('  > ' + up(hd.tag).replace(/ · /g, ' // '), y + size*.95, amber, 24*s);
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
    const v = fclamp(.45 + .28*fwave(p, 4, i*.13) + .2*fwave(p, 7, i*.37) + .12*fwave(p, 11, i*.71), .05, 1), h = v*eh;
    const g = ctx.createLinearGradient(0, base, 0, base - eh); g.addColorStop(0, green); g.addColorStop(.7, '#c6ff00'); g.addColorStop(1, amber);
    ctx.fillStyle = g;
    for(let y = 0; y < h; y += 10*s) ctx.fillRect(bx + i*bw + bw*.12, base - y - 7*s, bw*.76, 7*s);
  }
  fscan(ctx, W, H, s, p, .14);
}

const FLYER_LAYOUTS = {
  signal:  {name:'Signal corruption', draw: flyerSignal},
  hypno:   {name:'Hypno vortex',      draw: flyerHypno},
  blast:   {name:'Birthday blast',    draw: flyerBlast},
  terminal:{name:'Terminal waveform', draw: flyerTerminal},
};
// the whole overlay for one frame (p is the loop phase, 0..1)
function drawFlyer(ctx, W, H, p, fl){
  const L = FLYER_LAYOUTS[fl.layout]; if(!L) return;
  const f = Object.assign({}, FLYER_DEFAULT, fl.fields);
  ctx.save(); L.draw(ctx, W, H, ffract(p), f); ctx.restore();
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
];
let FLYER = {on:true, look:0, layout:'signal', fields:Object.assign({}, FLYER_DEFAULT)};
try{
  const saved = JSON.parse(localStorage.getItem(FLYER_KEY) || 'null');
  if(saved && typeof saved === 'object'){
    FLYER.on = saved.on !== false;
    if(FLYER_LAYOUTS[saved.layout]) FLYER.layout = saved.layout;
    if(saved.look >= 0 && saved.look < FLYER_LOOKS.length) FLYER.look = saved.look|0;
    for(const [k] of FLYER_FIELDS) if(typeof (saved.fields || {})[k] === 'string') FLYER.fields[k] = saved.fields[k];
  }
}catch(e){}
function saveFlyer(){ try{ localStorage.setItem(FLYER_KEY, JSON.stringify(FLYER)); }catch(e){} }
