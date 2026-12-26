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
  tickets:'https://mnmlevents.com/baseck',
  tagline:'a brain-defrag hyper-on-experience lazer rave',
  banner:"Cutups' 50th Birthday Bash",
  badge:'50 years',
};
// earlier defaults: a saved flyer still holding one of these takes the new default instead
const FLYER_OLD_DEFAULTS = {extra:['Lasers + visuals by Keebs'], details:['21+ · BYOB · $20']};
const FLYER_FIELDS = [
  ['presenter','Presented by'], ['heads','Headliners (one per line: Name | tag)', 'area'], ['support','Support'], ['extra','Extra line'],
  ['date','Date'], ['venue','Venue · city'], ['times','Times'], ['details','Entry details'], ['tickets','Tickets'],
  ['tagline','Tagline'], ['banner','Banner'], ['badge','Badge (a big word, then small ones)'],
];
// fonts the layouts use: all are inside the page (core in src/fonts/fonts.json), with system fallbacks
const FLYER_FONTS = {'Rubik Mono One':'400', 'Space Grotesk':'700', 'Bungee':'400', 'Archivo Black':'400', 'Anton':'400', 'Press Start 2P':'400',
  'Bebas Neue':'400', 'Monoton':'400', 'Orbitron':'900', 'Playfair Display':'900', 'Unbounded':'800', 'Bangers':'400', 'Luckiest Guy':'400', 'Creepster':'400'};
const FLYER_MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Courier New", monospace';

const TAU = Math.PI*2;
const fwave = (p, k, off) => Math.sin(TAU*(k*p + (off || 0)));
const ffract = x => x - Math.floor(x);
const fseg = (p, n) => ((Math.floor(p*n) % n) + n) % n;   // which of n equal steps of the loop
function fhash(i, salt){ return ffract(Math.sin((i + 1)*127.1 + (salt || 0)*311.7)*43758.5453); }
const fclamp = (x, a, b) => Math.max(a, Math.min(b, x));
function ffont(fam, size){
  if(fam === 'mono') return `700 ${Math.max(1, size).toFixed(1)}px ${FLYER_MONO}`;
  return `${FLYER_FONTS[fam] || '400'} ${Math.max(1, size).toFixed(1)}px ${FONTS_OUT.has(fam) ? '' : `"${fam}", `}"Arial Black", Impact, sans-serif`;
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
   if they don't fit, they're built again smaller. Spare room goes between rows (up to gapMax each), then to any
   {flex: true} rows (spacers); with none, the block is centred */
function fstack(build, y0, y1, gapMax){
  let rows = build(1);
  const room = y1 - y0, sum = rs => rs.reduce((t, r)=>t + r.h, 0);
  if(sum(rows) > room) rows = build(room/sum(rows));
  const solid = rows.filter(r => !r.flex).length, flex = rows.length - solid, tot = sum(rows);
  const gap = solid > 1 ? fclamp((room - tot)/(solid - 1), 0, gapMax) : 0, spare = Math.max(0, room - tot - gap*Math.max(0, solid - 1));
  let y = flex ? y0 : y0 + spare/2, first = true;
  for(const r of rows){
    if(r.flex){ y += spare/flex; continue; }
    if(!first) y += gap; first = false;
    r.draw(y + r.h/2); y += r.h;
  }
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

/* ---- the composer: every look describes its type as rows in two groups, the line-up (presenter, headliners,
   support, extra) and the details (date, venue, times, entry, tickets). A text layout (FLYER_ARRANGE) decides which
   regions of the frame hold which group, adapting to tall, square and wide frames; fstack fits each region's rows.
   A look (FLYER_LAYOUTS) supplies:
     theme   colours and faces, used for its banner, badge, tagline and card
     extras  which of banner, badge and tagline it shows unless the viewer says otherwise
     deco    full-frame backdrop (drawn first); post: drawn last over everything
     panel   a backing for each region (a board, a window); inset: the room inside it for the rows
     rows    (ctx, R, p, f, A, k, group) → rows for one group in region R at size k
     banner, tagline, badge   its own versions of the extras, where the generic ones don't suit it
     options settings of its own the viewer can change (see flyerOpts); their values reach deco, post and the badge
             as a last argument and everything else as R.o ---- */
const FLYER_EXTRAS = [['banner', 'Banner'], ['badge', 'Badge'], ['tagline', 'Tagline']];
const FLYER_ARRANGE = {
  stack: {name:'Stack', hint:'One column down the whole frame: the line-up at the top, the details at the bottom'},
  lower: {name:'Lower', hint:'The type in the lower part, leaving the visual clear above (a column on the right in wide frames)'},
  split: {name:'Split', hint:'The line-up and the details apart: top and bottom with the visual between in tall frames, side by side in wide ones'},
  card:  {name:'Card',  hint:'The type on an inset card, with the visual framing it'},
};
const fshape = (W, H) => W/H > 1.2 ? 'wide' : W/H < .85 ? 'tall' : 'square';
// the regions of a W × H frame for a text layout: [{x, y, w, h, groups}]
function flyerRegions(key, W, H){
  const sh = fshape(W, H), both = ['lineup', 'info'], r = (x, y, w, h, groups) => ({x: x*W, y: y*H, w: w*W, h: h*H, groups});
  if(key === 'lower') return sh === 'wide' ? [r(.44, 0, .56, 1, both)] : [r(0, sh === 'tall' ? .34 : .26, 1, sh === 'tall' ? .66 : .74, both)];
  if(key === 'split') return sh === 'wide' ? [r(0, 0, .5, 1, ['lineup']), r(.5, 0, .5, 1, ['info'])]
    : sh === 'tall' ? [r(0, 0, 1, .47, ['lineup']), r(0, .6, 1, .4, ['info'])] : [r(0, 0, 1, .53, ['lineup']), r(0, .55, 1, .45, ['info'])];
  if(key === 'card') return sh === 'wide' ? [r(.18, .07, .64, .86, both)] : [r(.07, sh === 'tall' ? .12 : .08, .86, sh === 'tall' ? .76 : .84, both)];
  return [r(0, 0, 1, 1, both)];
}
// a row hanging from a centre line: `up` above it and `down` below; draw gets the centre line
const frow = (up, down, draw) => ({h: up + down, draw: yc => draw(yc - (up + down)/2 + up)});
// several rows on one backing (a panel or card), as one row; back(top, height) draws the backing
function fpanel(rows, pad, gap, back){
  const h = rows.reduce((t, r)=>t + r.h, 0) + gap*Math.max(0, rows.length - 1) + 2*pad;
  return {h, draw: y => { back(y - h/2, h); let yy = y - h/2 + pad; for(const r of rows){ r.draw(yy + r.h/2); yy += r.h + gap; } }};
}
// the generic extras, in the look's theme: a ribbon banner, a quoted tagline, a spinning star badge
function fbannerRow(ctx, R, p, f, k, th){
  const s = R.s, t = up(String(f.banner).trim()), bh = 70*s*k;
  return {h: bh + 14*s*k, draw: y => {
    const bs = ffit(ctx, t, th.fam, 40*s*k, R.mw*.8, .04), bw = ctx.measureText(t).width + 60*s*k;
    ctx.save(); ctx.translate(R.cx, y); ctx.rotate(-.02 + .012*fwave(p, 2));
    ctx.fillStyle = th.b; frrect(ctx, -bw/2 + 7*s, -bh/2 + 7*s, bw, bh, 12*s); ctx.fill();
    ctx.fillStyle = th.a; frrect(ctx, -bw/2, -bh/2, bw, bh, 12*s); ctx.fill();
    ctx.fillStyle = th.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, bs*.05);
    ctx.restore();
  }};
}
function ftaglineRow(ctx, R, p, f, k, th){
  const s = R.s;
  return {h: 42*s*k, draw: y => ftext(ctx, '“' + String(f.tagline).trim() + '”', R.cx, y, {fam: th.body, size: 26*s*k, color: th.fg, maxW: R.mw, alpha: .85})};
}
function fbadge(ctx, x, y, br, p, f, th){
  const [big, ...rest] = String(f.badge || '').trim().split(/\s+/), k = 1 + .08*fkick(p, 8);
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = th.a; fstar(ctx, 0, 0, br*.78, br, 18, TAU*p); ctx.fill();
  ctx.fillStyle = th.b; fstar(ctx, 0, 0, br*.66, br*.84, 18, -TAU*p); ctx.fill();
  ctx.rotate(.12*fwave(p, 3) - .2);
  ftext(ctx, up(big), 0, -br*.12, {fam: th.fam, size: br*.7, color: th.ink, maxW: br*1.2});
  if(rest.length) ftext(ctx, up(rest.join(' ')), 0, br*.36, {fam: th.body, size: br*.24, color: th.ink, maxW: br*1.1, track: .1});
  ctx.restore();
}
/* moving parts by hand: each part (a row of the line-up or the details, the banner, tagline or badge) can be
   shifted by moves[key] = [dx, dy], fractions of the frame's width and height, so a move carries over to other
   sizes of the same shape. Keys: 'lineup0', 'lineup1', … and 'info0', … in the look's own row order, then 'banner',
   'tagline', 'badge'. A flyer keeps a set of moves per look and frame shape, as the layouts differ by shape */
const flyerMoveSet = (layout, W, H) => layout + '@' + fshape(W, H);
const FLYER_PART_KEY = /^(?:(?:lineup|info)\d{1,2}|banner|tagline|badge)$/;
function flyerMoveOf(moves, key){
  const m = moves && moves[key];
  return Array.isArray(m) && m.length === 2 && m.every(Number.isFinite) ? m : null;
}
// a row drawn shifted by its move; its box (in frame pixels, after the move) goes into boxes when asked
function fpart(ctx, row, key, R, moves, boxes){
  const m = flyerMoveOf(moves, key), dx = m ? m[0]*R.W : 0, dy = m ? m[1]*R.H : 0;
  return {h: row.h, draw: y => {
    if(dx || dy){ ctx.save(); ctx.translate(dx, dy); row.draw(y); ctx.restore(); } else row.draw(y);
    if(boxes) boxes.push({key, x: R.cx - R.mw/2 + dx, y: y - row.h/2 + dy, w: R.mw, h: row.h, dx: m ? m[0] : 0, dy: m ? m[1] : 0});
  }};
}
// the whole flyer: backdrop, then each region's rows, the badge, and anything drawn last
function flyerCompose(ctx, W, H, p, f, A, L, arrange, show, moves, boxes, opts){
  const s = Math.min(W, H*.8)/1000, th = L.theme, regions = flyerRegions(arrange, W, H), o = opts || {};
  if(L.deco) L.deco(ctx, W, H, p, f, A, s, o);
  regions.forEach((R0, ri)=>{
    Object.assign(R0, {s, W, H, ri, o, shape: fshape(R0.w, R0.h)});
    if(arrange === 'card' && th.card){ ctx.fillStyle = th.card; frrect(ctx, R0.x, R0.y, R0.w, R0.h, 28*s); ctx.fill(); }
    if(L.panel) L.panel(ctx, R0, p, f);
    const R = Object.assign({}, R0, L.inset ? L.inset(R0) : {y: R0.y + R0.h*.035, h: R0.h*.93});
    R.cx = R.x + R.w/2; R.mw = Math.min(R.w*(L.measure || .9), (L.maxW || 940)*s);
    fstack(k => {
      const rows = [];
      R0.groups.forEach((g, gi)=>{
        if(gi) rows.push({h: 0, flex: true});   // a region holding both groups puts the spare room between them
        const part = (row, key) => fpart(ctx, row, key, R, moves, boxes);
        if(g === 'lineup' && show.banner && String(f.banner || '').trim()) rows.push(part((L.banner || fbannerRow)(ctx, R, p, f, k, th), 'banner'));
        rows.push(...L.rows(ctx, R, p, f, A, k, g).map((row, i) => part(row, g + i)));
        if(g === 'info' && show.tagline && String(f.tagline || '').trim()) rows.push(part((L.tagline || ftaglineRow)(ctx, R, p, f, k, th), 'tagline'));
      });
      return rows;
    }, R.y, R.y + R.h, (L.gap || 30)*s);
  });
  if(show.badge && String(f.badge || '').trim()){   // a sticker at the top right of the first region
    const R = regions[0], br = 80*s, m = flyerMoveOf(moves, 'badge') || [0, 0];
    const x = R.x + R.w - Math.max(br*1.3, Math.min(R.w*.15, 150*s)) + m[0]*W, y = R.y + Math.max(br*1.5, R.h*.22) + m[1]*H;
    (L.badge || fbadge)(ctx, x, y, br, p, f, th, s, o);
    if(boxes) boxes.push({key: 'badge', x: x - br*1.1, y: y - br*1.1, w: br*2.2, h: br*2.2, dx: m[0], dy: m[1]});
  }
  if(L.post) L.post(ctx, W, H, p, s, o);
}
/* look options: a look may list settings of its own in L.options, [{key, label, type: 'range' | 'color' | 'check',
   min, max, step, def}]. A flyer keeps the viewer's values for each look in fl.opts[layout]; flyerOpt checks one
   value (undefined when it isn't usable) and flyerOpts gives every option of the current look, defaults filling in */
const FLYER_HEX = /^#[0-9a-f]{6}$/i;
function flyerOpt(o, v){
  if(o.type === 'color') return typeof v === 'string' && FLYER_HEX.test(v) ? v.toLowerCase() : undefined;
  if(o.type === 'check') return typeof v === 'boolean' ? v : undefined;
  return Number.isFinite(v) ? +fclamp(o.min + Math.round((v - o.min)/o.step)*o.step, o.min, o.max).toFixed(6) : undefined;
}
function flyerOpts(fl, L){
  const out = {}, own = fl && fl.opts && typeof fl.opts === 'object' ? fl.opts[fl.layout] : null, saved = own && typeof own === 'object' ? own : {};
  for(const o of (L && L.options) || []){ const v = flyerOpt(o, saved[o.key]); out[o.key] = v === undefined ? o.def : v; }
  return out;
}

/* ---- 01 Signal corruption: neon on black, names split into RGB and glitch ---- */
const flyerSignal = {
  theme: {fam:'Rubik Mono One', body:'Space Grotesk', a:'#ff2d95', b:'#00ffe0', ink:'#000000', fg:'#ffffff', card:'rgba(0,0,0,.55)'},
  extras: {tagline: true},
  deco(ctx, W, H, p, f, A, s){
    const cx = W/2;
    fshade(ctx, W, H, 0, H*.24, .7, 0); fshade(ctx, W, H, H*.58, H, 0, .85);
    fscan(ctx, W, H, s, p, .16);
    // grid floor: lines run towards the viewer, two rows per loop
    const gy = H*.875;
    ctx.save(); ctx.beginPath(); ctx.rect(0, gy, W, H - gy); ctx.clip();
    ctx.strokeStyle = 'rgba(0,255,224,.55)'; ctx.lineWidth = Math.max(1, 2*s);
    for(let i = -12; i <= 12; i++){ ctx.beginPath(); ctx.moveTo(cx + i*40*s, gy); ctx.lineTo(cx + i*260*s, H); ctx.stroke(); }
    for(let k = 0; k < 8; k++){ const t = ffract((k + ffract(p*2))/8), y = gy + (H - gy)*t*t; ctx.globalAlpha = .25 + .6*t; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.restore();
    // bars sliding across (whole passes per loop)
    [[.205, 3, 0, '#ff0040', 6], [.585, -2, .3, '#00ffe0', 4], [.855, 5, .6, '#ff2d95', 3]].forEach(([fy, k, off, col, h])=>{
      const bw = W*.38, t = ffract(k*p + off), x = (k > 0 ? t : 1 - t)*(W + bw) - bw;
      ctx.fillStyle = col; ctx.globalAlpha = .85; ctx.fillRect(x, H*fy, bw, h*s); ctx.globalAlpha = 1;
    });
  },
  inset: R => { const top = R.h*.035, bot = R.y + R.h > R.H - 1 ? R.H*.13 : R.h*.035; return {y: R.y + top, h: R.h - top - bot}; },   // clear of the grid floor
  rows(ctx, R, p, f, A, k, g){
    const {s, cx, mw, W, H} = R, rows = [];
    if(g === 'info'){
      rows.push({h: 78*s*k, draw: y => fpunch(ctx, cx, y, 1 + .06*fkick(p, 8), ()=>ftext(ctx, up(f.date), cx, y, {fam:'Rubik Mono One', size:58*s*k, color:'#ff2d95', maxW:mw, track:.04}))});
      rows.push({h: 62*s*k, draw: y => ftext(ctx, up(f.venue), cx, y, {fam:'Rubik Mono One', size:50*s*k, color:'#ff2d95', maxW:mw})});
      rows.push({h: 44*s*k, draw: y => ftext(ctx, up(f.times), cx, y, {fam:'Space Grotesk', size:32*s*k, color:'#ffffff', maxW:mw, track:.1})});
      rows.push({h: 42*s*k, draw: y => ftext(ctx, up(f.details) + '  ▶  ' + up(f.tickets), cx, y, {fam:'Space Grotesk', size:30*s*k, color:'#00ffe0', maxW:mw, track:.08})});
      return rows;
    }
    rows.push({h: 52*s*k, draw: y => ftext(ctx, up(f.presenter), cx, y, {fam:'Space Grotesk', size:34*s*k, color:'#00ffe0', maxW:mw, track:.28})});
    const seg = fseg(p, 32);
    flyerHeads(f).forEach((hd, i)=>{
      const gh = fhead(A, i, cx, mw, Math.min(200*s, H*.16)*k, 26*s), logo = A.logo(i), photo = A.photo(i), name = up(hd.name);
      const size0 = ffit(ctx, name, 'Rubik Mono One', 150*s*k, gh.nw*.92), b = logo ? flogoBox(A, logo, gh.nw*.92, Math.min(size0*1.8, H*.15)) : null, half0 = b ? b.h/2 : size0*.6;
      rows.push(frow(Math.max(half0, gh.ph/2 - 6*s) + 6*s*k, Math.max(half0 + (hd.tag ? 40*s*k : 0), gh.ph/2 + 6*s) + 6*s*k, y => {
        const size = ffit(ctx, name, 'Rubik Mono One', 150*s*k, gh.nw*.92);
        const hit = fkick(p - i/16, 8), burst = fhash(seg, 3 + i) > .72, jit = (3 + 3*fwave(p, 6, i*.37) + 9*hit)*s, dx = jit + (burst ? 16*s*fhash(seg, 9 + i) : 0);   // headliners take alternate half-beats
        ctx.save(); ctx.translate(gh.nx, y); ctx.scale(1 + .05*hit, 1 + .05*hit); ctx.translate(-gh.nx, -y);
        const sliced = (draw, top, hgt)=>{
          if(!burst){ draw(0); return; }
          const n = 5, hh = hgt/n;
          for(let q = 0; q < n; q++){ ctx.save(); ctx.beginPath(); ctx.rect(0, top + q*hh, W, hh + 1); ctx.clip(); draw((fhash(seg*7 + q, 11 + i) - .5)*60*s); ctx.restore(); }
        };
        if(photo){
          const pw = gh.pw, ph = gh.ph, x0 = gh.px - pw/2, y0 = y - ph/2 + 6*s, img = fduo(A, photo, ['#12001a', '#ff2d95', '#00ffe0'], 256, 256*ph/pw);
          sliced(ox => img ? ctx.drawImage(img, x0 + ox, y0, pw, ph) : fcover(ctx, photo, x0 + ox, y0, pw, ph), y0, ph);
          ctx.fillStyle = 'rgba(0,0,0,.3)'; for(let yy = y0; yy < y0 + ph; yy += 4*s) ctx.fillRect(x0, yy, pw, 1.5*s);
          ctx.lineWidth = 3*s; ctx.strokeStyle = '#ff0040'; ctx.strokeRect(x0 - dx, y0, pw, ph); ctx.strokeStyle = '#00ffe0'; ctx.strokeRect(x0 + dx, y0, pw, ph);
        }
        let half = size*.62;
        if(logo){
          const lx = gh.nx - b.w/2, ly = y - b.h/2;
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
          sliced(ox => { ctx.globalCompositeOperation = 'lighter'; for(const [c, px, py] of passes){ ctx.fillStyle = c; ctx.fillText(name, gh.nx + px + ox, y + py); } ctx.globalCompositeOperation = 'source-over'; }, y - size*.55, size*1.1);
        }
        if(hd.tag){
          const ts = ffit(ctx, up(hd.tag), 'Space Grotesk', 30*s*k, gh.nw*.86, .3), tw = ctx.measureText(up(hd.tag)).width, ty = y + half + 12*s*k;
          ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(gh.nx - tw/2 - 14*s, ty - ts*.75, tw + 28*s, ts*1.5);
          ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(hd.tag), gh.nx, ty);
        }
        ctx.restore();
      }));
    });
    rows.push({h: 56*s*k, draw: y => ftext(ctx, 'W/ ' + up(f.support), cx, y, {fam:'Space Grotesk', size:40*s*k, color:'#ffffff', maxW:mw, track:.12})});
    rows.push({h: 36*s*k, draw: y => ftext(ctx, up(f.extra), cx, y, {fam:'Space Grotesk', size:26*s*k, color:'#00ffe0', maxW:mw, track:.3})});
    return rows;
  },
};

/* ---- 02 Hypno vortex: names on wobbling labels that pop on the beat, tickers top and bottom ---- */
function fticker(ctx, W, y, h, text, fam, size, fg, bg, k, p){
  ctx.fillStyle = bg; ctx.fillRect(0, y - h/2, W, h);
  ctx.font = ffont(fam, size); ftrack(ctx, size*.06);
  const seg = Math.max(1, ctx.measureText(text).width), o = ffract(p*Math.abs(k))*seg, x0 = (k >= 0 ? -o : o) - seg;   // whole repeats per loop
  ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for(let x = x0; x < W + seg; x += seg) ctx.fillText(text, x, y);
}
const flyerHypno = {
  theme: {fam:'Bungee', body:'Archivo Black', a:'#ff4fa3', b:'#5fffc8', ink:'#0a0a0a', fg:'#ffffff', card:'rgba(10,10,10,.55)'},
  extras: {},
  deco(ctx, W, H, p, f, A, s){
    const tick = `${up(f.date)} ✦ ${flyerHeads(f).map(h => up(h.name)).join(' ✦ ')} ✦ ${up(f.venue)} ✦ `;
    fticker(ctx, W, 30*s, 60*s, tick, 'Archivo Black', 30*s, '#5fffc8', '#0a0a0a', 2, p);
    fticker(ctx, W, H - 30*s, 60*s, `TICKETS ✦ ${up(f.tickets)} ✦ ${up(f.details)} ✦ `, 'Archivo Black', 30*s, '#0a0a0a', '#ff4fa3', -2, p);
  },
  inset: R => { const top = R.y < 1 ? 78*R.s : R.h*.035, bot = R.y + R.h > R.H - 1 ? 78*R.s : R.h*.035; return {y: R.y + top, h: R.h - top - bot}; },   // clear of the tickers
  rows(ctx, R, p, f, A, k, g){
    const {s, cx, mw, H} = R, rows = [];
    if(g === 'info'){
      const line = (t, fam, size, color, track) => ({h: size*1.35*s*k, draw: y => ftext(ctx, t, cx, y, {fam, size:size*s*k, color, maxW:mw*.9, track})});
      rows.push(fpanel([line(up(f.date), 'Bungee', 62, '#ff4fa3'), line(up(f.venue), 'Archivo Black', 36, '#ffffff', .06),
        line(up(f.times) + ' · ' + up(f.details), 'Archivo Black', 26, '#5fffc8', .04), line(up(f.tickets), 'Archivo Black', 26, '#ffffff', .08)],
        16*s*k, 0, (top, h)=>{ ctx.fillStyle = 'rgba(10,10,10,.82)'; frrect(ctx, cx - mw/2, top, mw, h, 24*s); ctx.fill(); }));
      return rows;
    }
    rows.push({h: 66*s*k, draw: y => {   // presenter pill
      const ps = ffit(ctx, up(f.presenter), 'Archivo Black', 28*s*k, mw*.8, .14), pw = ctx.measureText(up(f.presenter)).width;
      ctx.fillStyle = '#ffffff'; frrect(ctx, cx - pw/2 - 22*s, y - ps*.85, pw + 44*s, ps*1.7, ps*.85); ctx.fill();
      ctx.fillStyle = '#0a0a0a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(f.presenter), cx, y);
    }});
    flyerHeads(f).forEach((hd, i)=>{
      const gh = fhead(A, i, cx, mw, Math.min(200*s, H*.16)*k, 34*s), logo = A.logo(i), photo = A.photo(i), name = up(hd.name);
      const size0 = ffit(ctx, name, 'Bungee', 120*s*k, gh.nw*.78), b = logo ? flogoBox(A, logo, gh.nw*.8, Math.min(size0*1.6, H*.13)) : null, lh = b ? b.h + 26*s*k : size0*1.25;
      rows.push(frow(Math.max(lh/2, gh.ph/2 + 6*s) + 8*s*k, Math.max(lh/2 + (hd.tag ? 48*s*k : 0), gh.ph/2 + 18*s) + 8*s*k, y => {
        const size = ffit(ctx, name, 'Bungee', 120*s*k, gh.nw*.78), w = ctx.measureText(name).width;
        const ang = .045*fwave(p, 2, i*.25), sc = 1 + .035*fwave(p, 4, i*.5) + .07*fkick(p - i/16, 8);   // wobble, and pop on alternate half-beats
        const lw = (b ? b.w : w) + 70*s;
        ctx.save(); ctx.translate(gh.nx, y); ctx.rotate(ang); ctx.scale(sc, sc);
        ctx.fillStyle = i % 2 ? '#5fffc8' : '#ff4fa3'; frrect(ctx, -lw/2 + 14*s, -lh/2 + 14*s, lw, lh, 18*s); ctx.fill();
        ctx.fillStyle = '#ffffff'; frrect(ctx, -lw/2, -lh/2, lw, lh, 18*s); ctx.fill();
        ctx.lineWidth = 5*s; ctx.strokeStyle = '#0a0a0a'; ctx.stroke();
        if(b) ctx.drawImage(logo, -b.w/2, -b.h/2, b.w, b.h);
        else { ctx.fillStyle = '#0a0a0a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(name, 0, size*.06); }
        ctx.restore();
        if(photo){
          const rx = gh.pw/2, ry = gh.ph/2, img = fduo(A, photo, ['#0a0a0a', '#0a0a0a', '#ff4fa3', '#ffffff'], 256, 256*ry/rx);
          const oval = d => { ctx.beginPath(); ctx.ellipse(0, 0, rx + d, ry + d, 0, 0, TAU); };   // a round sticker, or an oval one for a fitted photo
          ctx.save(); ctx.translate(gh.px, y + 6*s); ctx.rotate(-ang*1.6); ctx.scale(sc, sc);
          ctx.fillStyle = i % 2 ? '#ff4fa3' : '#5fffc8'; oval(12*s); ctx.fill();
          ctx.fillStyle = '#0a0a0a'; oval(5*s); ctx.fill();
          oval(0); ctx.clip();
          if(img) ctx.drawImage(img, -rx, -ry, 2*rx, 2*ry); else fcover(ctx, photo, -rx, -ry, 2*rx, 2*ry);
          ctx.restore();
        }
        if(hd.tag){
          const ts = ffit(ctx, up(hd.tag), 'Archivo Black', 26*s*k, gh.nw*.8, .12), tw = ctx.measureText(up(hd.tag)).width, ty = y + lh/2 + 26*s*k;
          ctx.fillStyle = '#0a0a0a'; frrect(ctx, gh.nx - tw/2 - 18*s, ty - ts*.8, tw + 36*s, ts*1.6, ts*.8); ctx.fill();
          ctx.fillStyle = '#5fffc8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(hd.tag), gh.nx, ty);
        }
      }));
    });
    rows.push({h: 76*s*k, draw: y => {   // support on a mint label, tilted the other way
      ctx.save(); ctx.translate(cx, y); ctx.rotate(-.03*fwave(p, 2, .5)); { const q = 1 + .05*fkick(p - .25/8, 8); ctx.scale(q, q); }
      const t = '+ ' + up(f.support), ss = ffit(ctx, t, 'Archivo Black', 40*s*k, mw*.86, .04), sw = ctx.measureText(t).width;
      ctx.fillStyle = '#5fffc8'; frrect(ctx, -sw/2 - 24*s, -ss*.85, sw + 48*s, ss*1.7, 10*s); ctx.fill(); ctx.lineWidth = 4*s; ctx.strokeStyle = '#0a0a0a'; ctx.stroke();
      ctx.fillStyle = '#0a0a0a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, 0);
      ctx.restore();
    }});
    rows.push({h: 50*s*k, draw: y => {   // on a black pill, so it stays crisp when long
      const t = up(f.extra), es = ffit(ctx, t, 'Archivo Black', 24*s*k, mw*.86, .1), ew = ctx.measureText(t).width;
      ctx.fillStyle = '#0a0a0a'; frrect(ctx, cx - ew/2 - 18*s, y - es*.85, ew + 36*s, es*1.7, es*.85); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, cx, y);
    }});
    return rows;
  },
};

/* ---- 03 Birthday blast: bouncing extruded names, spinning badge, confetti and sparkles ---- */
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
const flyerBlast = {
  theme: {fam:'Bungee', body:'Archivo Black', a:'#ff2e63', b:'#ffd000', ink:'#3b0d00', fg:'#ffffff', card:'rgba(59,13,0,.45)'},
  extras: {banner: true, badge: true},
  deco(ctx, W, H, p, f, A, s){
    for(let i = 0; i < 26; i++){   // confetti tumbling down: each piece falls one or two screens per loop
      const k = 1 + (i % 2), t = ffract(k*p + fhash(i, 21)), x = fhash(i, 22)*W + 24*s*fwave(p, 2*k, fhash(i, 23)), y = -40*s + t*(H + 80*s);
      ctx.save(); ctx.translate(x, y); ctx.rotate(TAU*(2*k*p + fhash(i, 24))); ctx.scale(1, fwave(p, 3*k, fhash(i, 25)));
      ctx.fillStyle = ['#ff2e63', '#fff3a0', '#ffffff', '#00c2ff', '#3b0d00'][i % 5]; ctx.fillRect(-9*s, -5*s, 18*s, 10*s);
      ctx.restore();
    }
    for(let i = 0; i < 16; i++){   // sparkles
      const x = fhash(i, 1)*W, y = H*(.04 + .9*fhash(i, 2)), tw = Math.pow(Math.max(0, fwave(p, 1 + (i % 3), fhash(i, 3))), 2);
      if(tw < .02) continue;
      ctx.fillStyle = i % 2 ? '#ffffff' : '#fff3a0'; ctx.globalAlpha = tw;
      fstar(ctx, x, y, 4*s*tw, 26*s*tw, 4, TAU*p); ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
  banner(ctx, R, p, f, k){   // a ribbon with swallowtail ends
    const s = R.s, t = up(String(f.banner).trim());
    ctx.font = ffont('Bungee', 46*s*k);
    const bs = ffit(ctx, t, 'Bungee', 46*s*k, R.mw*.74), bh = bs*1.6;
    return {h: bh + 30*s*k, draw: y => {
      ctx.save(); ctx.translate(R.cx, y); ctx.rotate(.025*fwave(p, 2));
      ffit(ctx, t, 'Bungee', 46*s*k, R.mw*.74); const bw = ctx.measureText(t).width + 70*s;
      ctx.fillStyle = '#b3002d';
      for(const sx of [-1, 1]){ ctx.beginPath(); const ex = sx*(bw/2 + 40*s); ctx.moveTo(sx*bw/2 - sx*10*s, -bh/2 + 12*s); ctx.lineTo(ex, -bh/2 + 12*s); ctx.lineTo(ex - sx*24*s, 12*s); ctx.lineTo(ex, bh/2 + 12*s); ctx.lineTo(sx*bw/2 - sx*10*s, bh/2 + 12*s); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#ff2e63'; ctx.fillRect(-bw/2, -bh/2, bw, bh);
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, bs*.05);
      ctx.restore();
    }};
  },
  rows(ctx, R, p, f, A, k, g){
    const {s, cx, mw, H} = R, rows = [];
    if(g === 'info'){
      const line = (t, fam, size, color, o) => ({h: size*1.4*s*k, draw: y => ftext(ctx, t, cx, y, Object.assign({fam, size:size*s*k, color, maxW:mw*.9}, o))});
      rows.push(fpanel([line(up(f.date), 'Bungee', 66, '#ffd000', {stroke:'#3b0d00', strokeW:.14}), line(up(f.venue), 'Archivo Black', 36, '#ffffff', {track:.06}),
        line(up(f.times), 'Archivo Black', 26, '#fff3a0', {track:.04}), line(up(f.details) + ' · ' + up(f.tickets), 'Archivo Black', 26, '#ffffff', {track:.04})],
        20*s*k, 0, (top, h)=>{ ctx.fillStyle = 'rgba(59,13,0,.78)'; frrect(ctx, cx - mw/2, top, mw, h, 28*s); ctx.fill(); }));
      return rows;
    }
    rows.push({h: 60*s*k, draw: y => {   // presenter pill
      const ps = ffit(ctx, up(f.presenter), 'Archivo Black', 26*s*k, mw*.7, .1), pw = ctx.measureText(up(f.presenter)).width;
      ctx.fillStyle = '#fff3a0'; frrect(ctx, cx - pw/2 - 20*s, y - ps*.8, pw + 40*s, ps*1.6, ps*.8); ctx.fill();
      ctx.fillStyle = '#3b0d00'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(f.presenter), cx, y);
    }});
    flyerHeads(f).forEach((hd, i)=>{
      const gh = fhead(A, i, cx, mw, Math.min(196*s, H*.155)*k, 26*s), logo = A.logo(i), photo = A.photo(i), name = up(hd.name);
      const size0 = ffit(ctx, name, 'Anton', 148*s*k, gh.nw*.86, .02), b = logo ? flogoBox(A, logo, gh.nw*.92, Math.min(size0*1.8, H*.16)) : null, half0 = b ? b.h/2 : size0*.58;
      rows.push(frow(Math.max(half0*1.15, gh.ph/2 + gh.P*.05), Math.max(half0 + (hd.tag ? 40*s*k : 0), gh.ph/2 + gh.P*.16) + 6*s*k, y => {
        const size = ffit(ctx, name, 'Anton', 148*s*k, gh.nw*.86, .02);
        if(photo){   // a polaroid, tilted and bouncing on the beat
          const P = gh.P, pw = gh.pw, ph = gh.ph, fh = ph + P*.16, ang = (i % 2 ? .08 : -.08) + .03*fwave(p, 2, i*.3), by = -Math.abs(Math.sin(Math.PI*(4*p + i*.5)))*P*.05;
          ctx.save(); ctx.translate(gh.px, y + by); ctx.rotate(ang);
          ctx.fillStyle = 'rgba(59,13,0,.55)'; ctx.fillRect(-pw/2 + 10*s, -ph/2 + 12*s, pw, fh);
          ctx.fillStyle = '#fffdf5'; ctx.fillRect(-pw/2, -ph/2, pw, fh);
          fcover(ctx, photo, -pw/2 + 10*s, -ph/2 + 10*s, pw - 20*s, ph - 20*s, .3);
          ctx.restore();
        }
        let half = size*.58;
        if(logo){   // the logo bounces as one piece, extruded like the type
          const by = -Math.abs(Math.sin(Math.PI*(4*p + i*.11)))*b.h*.1, x = gh.nx - b.w/2, yy = y - b.h/2 + by;
          const dark = ftint(A, logo, '#3b0d00'), mid = ftint(A, logo, '#8a2a00');
          for(let d = 8; d >= 1; d--){ const t = d === 8 ? dark : mid; if(t) ctx.drawImage(t, x + d*b.h*.012, yy + d*b.h*.012, b.w, b.h); }
          const rim = ftint(A, logo, '#fff3a0'), o = Math.max(2, b.h*.022);   // a cream sticker edge so red reads on orange
          if(rim) for(let q = 0; q < 8; q++) ctx.drawImage(rim, x + Math.cos(q*TAU/8)*o, yy + Math.sin(q*TAU/8)*o, b.w, b.h);
          ctx.drawImage(logo, x, yy, b.w, b.h);
          half = b.h/2;
        } else fbounce(ctx, name, gh.nx, y, size, p, 9, 2);
        if(hd.tag){
          const ts = ffit(ctx, up(hd.tag), 'Archivo Black', 26*s*k, gh.nw*.8, .12), tw = ctx.measureText(up(hd.tag)).width, ty = y + half + 16*s*k;
          ctx.fillStyle = '#3b0d00'; frrect(ctx, gh.nx - tw/2 - 18*s, ty - ts*.8, tw + 36*s, ts*1.6, ts*.8); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(hd.tag), gh.nx, ty);
        }
      }));
    });
    rows.push({h: 66*s*k, draw: y => ftext(ctx, '+ ' + up(f.support), cx, y, {fam:'Anton', size:52*s*k, color:'#ffffff', stroke:'#3b0d00', strokeW:.16, maxW:mw*.9, track:.04})});
    rows.push({h: 46*s*k, draw: y => {
      const t = up(f.extra), es = ffit(ctx, t, 'Archivo Black', 24*s*k, mw*.86, .12), ew = ctx.measureText(t).width;
      ctx.fillStyle = '#3b0d00'; frrect(ctx, cx - ew/2 - 18*s, y - es*.85, ew + 36*s, es*1.7, es*.85); ctx.fill();
      ctx.fillStyle = '#fff3a0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, cx, y);
    }});
    return rows;
  },
};

/* ---- 04 Terminal waveform: names type themselves out, EQ bars, falling glyphs, all in a window ---- */
const GLYPHS = '01#$%&*+<>/\\=:;{}[]ABCDEFXZ0123456789';   // ASCII only: every monospace font has these
const termMargin = R => Math.max(24*R.s, Math.min(R.w, R.h)*.045);   // follows the short side, so wide frames keep the title bar clear
const flyerTerminal = {
  theme: {fam:'mono', body:'mono', a:'#ffb000', b:'#39ff14', ink:'#000e04', fg:'#39ff14', card:null},
  extras: {},
  measure: 1, maxW: 1e5,
  deco(ctx, W, H, p, f, A, s){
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
  },
  panel(ctx, R, p){   // the window
    const s = R.s, m = termMargin(R), amber = '#ffb000';
    ctx.fillStyle = 'rgba(0,14,4,.74)'; frrect(ctx, R.x + m, R.y + m, R.w - 2*m, R.h - 2*m, 18*s); ctx.fill();
    ctx.lineWidth = 3*s; ctx.strokeStyle = amber; ctx.stroke();
    ctx.fillStyle = amber; ctx.fillRect(R.x + m, R.y + m + 50*s, R.w - 2*m, 2*s);
    ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, i)=>{ ctx.fillStyle = c; ctx.beginPath(); ctx.arc(R.x + m + 32*s + i*30*s, R.y + m + 25*s, 9*s, 0, TAU); ctx.fill(); });
    ftext(ctx, R.ri ? 'bxc@collapse: ~/shows/info' : 'bxc@collapse: ~/shows', R.x + R.w/2, R.y + m + 25*s, {fam:'mono', size:22*s, color:amber, maxW:R.w*.5});
  },
  inset: R => { const m = termMargin(R), s = R.s; return {x: R.x + m + 34*s, w: R.w - 2*(m + 34*s), y: R.y + m + 70*s, h: R.h - 2*m - 90*s}; },
  post(ctx, W, H, p, s){ fscan(ctx, W, H, s, p, .14); },
  banner(ctx, R, p, f, k){ return {h: 44*R.s*k, draw: y => ftext(ctx, '# ' + up(String(f.banner).trim()), R.x, y, {fam:'mono', size:28*R.s*k, color:'#ffb000', maxW:R.mw, align:'left'})}; },
  tagline(ctx, R, p, f, k){ return {h: 40*R.s*k, draw: y => ftext(ctx, '> "' + String(f.tagline).trim() + '"', R.x, y, {fam:'mono', size:24*R.s*k, color:'rgba(57,255,20,.7)', maxW:R.mw, align:'left'})}; },
  badge(ctx, x, y, br, p, f){   // a blinking bracketed tag
    const t = '[ ' + up(String(f.badge).trim()) + ' ]', s = br/80;
    const ts = ffit(ctx, t, 'mono', 26*s, br*2.4), tw = ctx.measureText(t).width;
    ctx.fillStyle = fseg(p, 8) % 2 ? '#ffb000' : '#000e04'; ctx.fillRect(x + br - tw - 20*s, y - ts, tw + 20*s, ts*2);
    ctx.lineWidth = 2*s; ctx.strokeStyle = '#ffb000'; ctx.strokeRect(x + br - tw - 20*s, y - ts, tw + 20*s, ts*2);
    ftext(ctx, t, x + br - tw/2 - 10*s, y, {fam:'mono', size:26*s, color: fseg(p, 8) % 2 ? '#000e04' : '#ffb000', maxW:br*2.4});
  },
  rows(ctx, R, p, f, A, k, g){
    const {s, x: x0, mw, H} = R, green = '#39ff14', amber = '#ffb000', dim = 'rgba(57,255,20,.55)', rows = [];
    const line = (t, col, size, h) => ({h: (h || 44)*s*k, draw: y => ftext(ctx, t, x0, y, {fam:'mono', size:(size || 28)*s*k, color:col, maxW:mw, align:'left'})});
    if(g === 'info'){
      rows.push(line('$ cat show.txt', amber));
      [['DATE', f.date], ['WHERE', f.venue], ['TIME', f.times], ['ENTRY', f.details]].filter(r => String(r[1] || '').trim())
        .forEach(([kk, v], i)=>rows.push(line(kk.padEnd(7, '.') + '.. ' + up(v), i === 0 ? '#c8ffbe' : green, 27, 42)));
      const tl = '$ open ' + String(f.tickets || '');
      rows.push({h: 50*s*k, draw: y => {
        ftext(ctx, tl, x0, y, {fam:'mono', size:30*s*k, color:amber, maxW:mw, align:'left'});
        if(fseg(p, 12) % 2 === 0){ ctx.font = ffont('mono', 30*s*k); ctx.fillStyle = amber; ctx.fillRect(x0 + Math.min(mw - 16*s, ctx.measureText(tl).width + 8*s), y - 15*s*k, 16*s*k, 30*s*k); }
      }});
      const eh = Math.min(R.h*.16, 130*s)*k;
      rows.push({h: eh + 10*s*k, draw: y => {   // EQ bars: sums of whole-cycle waves, jumping on the beat
        const n = 32, bw = mw/n, base = y + eh/2;
        for(let i = 0; i < n; i++){
          const v = fclamp(.4 + .28*fwave(p, 4, i*.13) + .2*fwave(p, 7, i*.37) + .12*fwave(p, 11, i*.71) + .2*fkick(p, 8)*(1 - Math.abs(i/(n - 1) - .5)), .05, 1), h = v*eh;   // the middle jumps highest on the beat
          const gg = ctx.createLinearGradient(0, base, 0, base - eh); gg.addColorStop(0, green); gg.addColorStop(.7, '#c6ff00'); gg.addColorStop(1, amber);
          ctx.fillStyle = gg;
          for(let yy = 0; yy < h; yy += 10*s) ctx.fillRect(x0 + i*bw + bw*.12, base - yy - 7*s, bw*.76, 7*s);
        }
      }});
      return rows;
    }
    rows.push(line('// ' + up(f.presenter), dim, 26));
    rows.push(line('$ ./lineup --headliners', amber));
    // names type out in the second half of the loop; the first half holds them (a still at phase 0 is complete)
    const heads = flyerHeads(f), total = heads.reduce((n, h) => n + h.name.length, 0) || 1;
    const typing = p >= .5 && p < .9, cleared = p >= .5 && p < .53, shown = typing ? Math.floor(fclamp((p - .53)/.3, 0, 1)*total) : total;
    let off = 0;
    heads.forEach((hd, i)=>{
      const name = up(hd.name), at = off; off += name.length;
      const n = cleared ? 0 : Math.min(name.length, Math.max(0, shown - at)), cursor = cleared ? i === 0 : n < name.length && shown >= at;
      const gh = fhead(A, i, x0 + mw/2, mw, Math.min(118*s, H*.074)*k, 24*s, 'right'), logo = A.logo(i), photo = A.photo(i);
      const size0 = ffit(ctx, name, 'Press Start 2P', 76*s*k, gh.nw*.92), b = logo ? flogoBox(A, logo, gh.nw*.8, Math.min(size0*1.7, H*.1)) : null, half0 = b ? b.h/2 : size0*.5;
      rows.push(frow(Math.max(half0, gh.ph/2 + 16*s) + 4*s*k, Math.max(half0 + (hd.tag ? 50*s*k : 0), gh.ph/2 + 10*s) + 8*s*k, y => {
        const size = ffit(ctx, name, 'Press Start 2P', 76*s*k, gh.nw*.92);
        let half = size*.5, cx1 = null;
        if(logo){   // the logo in phosphor green, revealed left to right as it "types"
          const t = ftint(A, logo, green), frac = n/Math.max(1, name.length);
          if(frac > 0){
            ctx.save(); ctx.beginPath(); ctx.rect(x0, y - b.h/2 - 4*s, b.w*frac, b.h + 8*s); ctx.clip();
            ctx.shadowColor = green; ctx.shadowBlur = 18*s; ctx.drawImage(t || logo, x0, y - b.h/2, b.w, b.h); ctx.restore(); ctx.shadowBlur = 0;
          }
          cx1 = x0 + b.w*frac; half = b.h/2;
        } else {
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.shadowColor = green; ctx.shadowBlur = 18*s; ctx.fillStyle = green; ctx.fillText(name.slice(0, n), x0, y); ctx.shadowBlur = 0;
          cx1 = x0 + ctx.measureText(name.slice(0, n)).width;
        }
        if(cursor && fseg(p, 16) % 2 === 0){ ctx.fillStyle = green; ctx.fillRect(cx1 + 4*s, y - size*.5, size*.6, size); }
        if(photo && !cleared){   // chunky green pixels in a framed box, named like a file
          const pw = gh.pw, ph = gh.ph, x1 = gh.px - pw/2, y1 = y - ph/2 + 10*s, img = fduo(A, photo, ['#001400', '#0b5a00', '#39ff14', '#d8ffcc'], 44, 44*ph/pw);
          ctx.save(); ctx.imageSmoothingEnabled = false; if(img) ctx.drawImage(img, x1, y1, pw, ph); else fcover(ctx, photo, x1, y1, pw, ph); ctx.restore();
          ctx.lineWidth = 2*s; ctx.strokeStyle = amber; ctx.strokeRect(x1, y1, pw, ph);
          ftext(ctx, (hd.name.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'img') + '.jpg', gh.px, y1 - 13*s, {fam:'mono', size:16*s, color:amber, maxW:pw*1.3});
        }
        if(hd.tag && n === name.length) ftext(ctx, '  > ' + up(hd.tag).replace(/ · /g, ' // '), x0, y + half + 28*s*k, {fam:'mono', size:24*s*k, color:amber, maxW:mw, align:'left'});
      }));
    });
    [['WITH', f.support], ['FX', f.extra]].filter(r => String(r[1] || '').trim()).forEach(([kk, v])=>rows.push(line(kk.padEnd(7, '.') + '.. ' + up(v), green, 27, 42)));
    return rows;
  },
};

/* ---- 05 Illustrated: your own illustrated flyer is the hero, framed, punching on the beat and glitching in bursts, with
   the details it doesn't carry set around it. Without an illustration a type panel stands in, so it still says it all. ---- */
const flyerIllustrated = {
  theme: {fam:'Bungee', body:'Space Grotesk', a:'#ff2bd6', b:'#00e5ff', ink:'#ffffff', fg:'#ffffff', card:'rgba(18,3,24,.6)'},
  extras: {banner: true},
  banner(ctx, R, p, f, k){
    const s = R.s, t = up(String(f.banner).trim()), bh = 76*s*k;
    return {h: bh + 18*s*k, draw: y => {
      const bs = ffit(ctx, t, 'Bungee', 46*s*k, R.mw*.8, .02), bw = ctx.measureText(t).width + 70*s;
      ctx.save(); ctx.translate(R.cx, y); ctx.rotate(-.025 + .012*fwave(p, 2));
      ctx.fillStyle = '#00e5ff'; frrect(ctx, -bw/2 + 8*s, -bh/2 + 8*s, bw, bh, 14*s); ctx.fill();
      ctx.fillStyle = '#ff2bd6'; frrect(ctx, -bw/2, -bh/2, bw, bh, 14*s); ctx.fill(); ctx.lineWidth = 5*s; ctx.strokeStyle = '#120318'; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, bs*.05);
      ctx.restore();
    }};
  },
  rows(ctx, R, p, f, A, k, g){
    const {s, cx, mw} = R, wide = R.shape === 'wide', rows = [], kick = fkick(p, 8);
    if(g === 'info'){
      const info = wide ? [[up(f.times) + '  ·  ' + up(f.details), 30, '#ffffff'], [up(f.extra), 24, '#d7ff1f']]
                        : [[up(f.times), 34, '#ffffff'], [up(f.details), 34, '#ffffff'], [up(f.extra), 24, '#d7ff1f']];
      rows.push(fpanel(info.map(([t, q, col]) => ({h: q*s*k*1.6, draw: y => ftext(ctx, t, cx, y, {fam: q > 26 ? 'Archivo Black' : 'Space Grotesk', size:q*s*k, color:col, maxW:mw*.92, track:.06})})),
        12*s*k, 0, (top, h)=>{ ctx.fillStyle = 'rgba(18,3,24,.8)'; frrect(ctx, cx - mw/2, top, mw, h, 20*s); ctx.fill(); }));
      const tk = 64*s*k;
      rows.push({h: tk + 8*s*k, draw: y => {   // tickets, pulsing with the beat
        const ts = ffit(ctx, up(f.tickets), 'Archivo Black', 32*s*k, mw*.8, .08), tw = ctx.measureText(up(f.tickets)).width + 64*s, tsc = 1 + .04*kick;
        ctx.save(); ctx.translate(cx, y); ctx.scale(tsc, tsc);
        ctx.fillStyle = '#d7ff1f'; frrect(ctx, -tw/2, -tk/2, tw, tk, tk/2); ctx.fill(); ctx.lineWidth = 4*s; ctx.strokeStyle = '#120318'; ctx.stroke();
        ctx.fillStyle = '#120318'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(f.tickets), 0, ts*.05);
        ctx.restore();
      }});
      return rows;
    }
    // the art, in a thick frame with an offset shadow; it punches on every beat and slices sideways in bursts
    const art = A.art(), ar = art ? (art.width || 16)/(art.height || 9) : 16/9, fr = 9*s;
    const both = R.groups.length > 1, aw = Math.min(R.w*(wide ? .82 : .94), R.h*(wide ? .66 : both ? .5 : .78)*ar)*k, ah = aw/ar;
    rows.push({h: ah + 2*fr + 22*s*k, draw: ay => {
      const seg = fseg(p, 32), burst = fhash(seg, 41) > .76, sc = 1 + .022*kick, ang = .012*fwave(p, 1, .1);
      ctx.save(); ctx.translate(cx, ay); ctx.rotate(ang); ctx.scale(sc, sc);
      ctx.fillStyle = burst ? '#d7ff1f' : '#00e5ff'; ctx.fillRect(-aw/2 - fr + 18*s, -ah/2 - fr + 18*s, aw + 2*fr, ah + 2*fr);
      ctx.fillStyle = '#120318'; ctx.fillRect(-aw/2 - fr, -ah/2 - fr, aw + 2*fr, ah + 2*fr);
      const paint = ox => {
        if(art) fcover(ctx, art, -aw/2 + ox, -ah/2, aw, ah, .5);
        else {   // a type panel stands in for the illustration
          ctx.fillStyle = '#2a0a3a'; ctx.fillRect(-aw/2 + ox, -ah/2, aw, ah);
          const hs = flyerHeads(f), tw = aw*.86;
          ftext(ctx, up(f.presenter), ox, -ah*.38, {fam:'Space Grotesk', size:24*s*k, color:'#00e5ff', maxW:tw, track:.2});
          hs.forEach((hd, i) => ftext(ctx, up(hd.name), ox, ah*(fspread(i, hs.length, -.2, .06)), {fam:'Bungee', size:96*s*k, color:'#d7ff1f', maxW:tw, stroke:'#120318', strokeW:.14}));
          ftext(ctx, up(f.date), ox, ah*.24, {fam:'Rubik Mono One', size:40*s*k, color:'#ff2bd6', maxW:tw});
          ftext(ctx, up(f.venue), ox, ah*.38, {fam:'Archivo Black', size:30*s*k, color:'#ffffff', maxW:tw, track:.08});
        }
      };
      if(!burst) paint(0);
      else {
        const n = 7, hh = ah/n;
        for(let q = 0; q < n; q++){
          ctx.save(); ctx.beginPath(); ctx.rect(-aw/2, -ah/2 + q*hh, aw, hh + 1); ctx.clip();
          paint((fhash(seg*7 + q, 43) - .5)*56*s); ctx.restore();
        }
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35;
        for(let q = 0; q < 3; q++){ ctx.fillStyle = ['#ff2bd6', '#00e5ff', '#d7ff1f'][q]; ctx.fillRect(-aw/2, -ah/2 + ah*fhash(seg + q, 47), aw, 6*s + 18*s*fhash(seg + q, 53)); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    }});
    return rows;
  },
};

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
const flapMargin = R => Math.max(18*R.s, Math.min(R.w, R.h)*.035);
const flyerFlap = {
  theme: {fam:'Bebas Neue', body:'Space Grotesk', a:'#ffb000', b:'#1b1b1b', ink:'#0d0d0d', fg:'#fff4dc', card:null},
  extras: {},
  maxW: 980,
  panel(ctx, R){   // the board, bolted at the corners
    const s = R.s, m = flapMargin(R), x0 = R.x + m, y0 = R.y + m, w = R.w - 2*m, h = R.h - 2*m;
    ctx.fillStyle = 'rgba(10,10,10,.86)'; frrect(ctx, x0, y0, w, h, 22*s); ctx.fill();
    ctx.lineWidth = 3*s; ctx.strokeStyle = '#333333'; ctx.stroke();
    ctx.fillStyle = '#3a3a3a';
    for(const [bx, by] of [[x0 + 18*s, y0 + 18*s], [x0 + w - 18*s, y0 + 18*s], [x0 + 18*s, y0 + h - 18*s], [x0 + w - 18*s, y0 + h - 18*s]]){ ctx.beginPath(); ctx.arc(bx, by, 6*s, 0, TAU); ctx.fill(); }
  },
  inset: R => { const m = flapMargin(R) + 26*R.s; return {x: R.x + m, w: R.w - 2*m, y: R.y + m, h: R.h - 2*m}; },
  measure: 1,
  rows(ctx, R, p, f, A, k, g){
    const {s, cx, mw, H} = R, amber = '#ffb000', cream = '#fff4dc', heads = flyerHeads(f), rows = [];
    let r = g === 'lineup' ? 0 : heads.length*2 + 1;   // row numbers: the rows re-flip one after another, the line-up first
    const flap = (text, size, color, maxW, x) => { const rr = r++, t = up(text), tw = Math.min(size*k, (maxW || mw)/Math.max(1, [...t].length));
      return {h: tw*1.45, draw: y => flapRow(ctx, t, x || cx, y, tw, p, .5 + rr*.025, color, rr)}; };
    const label = t => ({h: 30*s*k, draw: y => ftext(ctx, t, cx - mw/2, y, {fam:'Space Grotesk', size:17*s*k, color:amber, align:'left', track:.3, maxW:mw})});
    if(g === 'info'){
      rows.push(label('WHEN · WHERE'), flap(f.date, 62*s, amber), flap(f.venue, 42*s, cream), flap(f.times, 30*s, cream), flap(f.details, 30*s, cream));
      rows.push(label('TICKETS'), flap(f.tickets, 34*s, amber));
      return rows;
    }
    rows.push({h: 46*s*k, draw: y => {
      ftext(ctx, up(f.presenter), cx, y, {fam:'Space Grotesk', size:26*s*k, color:amber, maxW:mw*.86, track:.25});
      if(fseg(p, 16) % 2 === 0){ ctx.fillStyle = amber; ctx.beginPath(); ctx.arc(cx + mw/2 - 8*s, y, 7*s*k, 0, TAU); ctx.fill(); }   // the status light blinks
    }});
    rows.push(label('NOW BOARDING'));
    heads.forEach((hd, i)=>{
      const gh = fhead(A, i, cx, mw, Math.min(160*s, H*.12)*k, 24*s, 'right'), logo = A.logo(i), photo = A.photo(i), t0 = .5 + r*.025;   // the name row's flip
      const name = flap(hd.name, 96*s, cream, gh.nw, gh.nx), tag = hd.tag ? flap(hd.tag, 30*s, amber, gh.nw*.9, gh.nx) : null;
      const b = logo ? flogoBox(A, logo, gh.nw*.92, Math.min(name.h*1.4, H*.13)) : null, mainH = b ? b.h : name.h, block = mainH + (tag ? tag.h + 10*s*k : 0);
      rows.push({h: Math.max(block, gh.ph) + 12*s*k, draw: y => {
        const top = y - block/2;
        if(b){   // the logo flips over with its row
          const q = (p - t0)/.08, sy = q >= 0 && q < 1 ? Math.max(.06, Math.abs(Math.cos(TAU*q))) : 1, ly = top + b.h/2;
          ctx.save(); ctx.translate(gh.nx, ly); ctx.scale(1, sy);
          ctx.fillStyle = '#1b1b1b'; frrect(ctx, -b.w/2 - 14*s, -b.h/2 - 8*s, b.w + 28*s, b.h + 16*s, 10*s); ctx.fill();
          ctx.drawImage(logo, -b.w/2, -b.h/2, b.w, b.h); ctx.restore();
        } else name.draw(top + name.h/2);
        if(tag) tag.draw(top + mainH + 10*s*k + tag.h/2);
        if(photo){
          const pw = gh.pw, ph = gh.ph, x0 = gh.px - pw/2, y0 = y - ph/2, img = fduo(A, photo, ['#0d0d0d', '#5a3a00', '#ffb000', '#fff4dc'], 160, 160*ph/pw);
          ctx.fillStyle = '#1b1b1b'; ctx.fillRect(x0 - 6*s, y0 - 6*s, pw + 12*s, ph + 12*s);
          if(img) ctx.drawImage(img, x0, y0, pw, ph); else fcover(ctx, photo, x0, y0, pw, ph);
          ctx.fillStyle = '#000000'; ctx.fillRect(x0, y0 + ph/2 - s, pw, 2*s);
        }
      }});
    });
    rows.push(label('WITH'), flap(f.support, 38*s, cream));
    rows.push({h: 34*s*k, draw: y => ftext(ctx, up(f.extra), cx, y, {fam:'Space Grotesk', size:20*s*k, color:cream, maxW:mw, track:.12})});
    return rows;
  },
};

/* ---- 07 Strobe slam: black-and-white type filling the width; on every beat one line (each headliner, the date,
   the venue in turn) slams in inverted, with a shake. Flashes stay small and soft ---- */
const SLAM_RED = '#ff1f3d';
function slamBeat(p, f){
  const B = 16, beat = fseg(p, B), k = fkick(p, B, 4), targets = flyerHeads(f).map((h, i)=>'h' + i).concat(['date', 'venue']);
  return {beat, k, hit: targets[beat % targets.length], shake: (fhash(beat, 61) - .5)*18*k};
}
const flyerSlam = {
  theme: {fam:'Anton', body:'Space Grotesk', a:'#ffffff', b:SLAM_RED, ink:'#000000', fg:'#ffffff', card:'rgba(0,0,0,.6)'},
  extras: {},
  maxW: 1000,
  deco(ctx, W, H, p, f, A, s){
    const {beat, k} = slamBeat(p, f);
    ctx.fillStyle = 'rgba(0,0,0,.56)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = SLAM_RED; ctx.globalAlpha = .9; ctx.fillRect(0, H*(.08 + .84*fhash(beat, 63)), W, (4 + 10*k)*s); ctx.globalAlpha = 1;   // a cut bar that jumps each beat
    if(beat % 4 === 0){ ctx.fillStyle = `rgba(255,255,255,${(.1*Math.min(1, k)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }   // a soft lift on the bar's downbeat
  },
  rows(ctx, R, p, f, A, k, g){
    const {s, cx, mw, H} = R, {k: kick, hit} = slamBeat(p, f), shake = slamBeat(p, f).shake*s, rows = [];
    const fillSize = (t, fam, w, max) => { ctx.font = ffont(fam, 100); ftrack(ctx, 0); return Math.min(max, 100*w/Math.max(1, ctx.measureText(t).width)); };
    // a line of type at size; when it's the hit, it scales up, shakes and turns black on a solid block
    const line = (t, x, y, size, fam, color, on) => {
      const sc = on ? 1 + .12*kick : 1;
      ctx.save(); ctx.translate(x + (on ? shake : 0), y); ctx.scale(sc, sc);
      ctx.font = ffont(fam, size); ftrack(ctx, 0); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if(on){ const w = ctx.measureText(t).width; ctx.fillStyle = color; ctx.fillRect(-w/2 - 14*s, -size*.52, w + 28*s, size*1.04); }
      ctx.fillStyle = on ? '#000000' : color; ctx.fillText(t, 0, size*.05);
      ctx.restore();
    };
    if(g === 'info'){
      const ds = fillSize(up(f.date), 'Bebas Neue', mw, 170*s*k), vs = fillSize(up(f.venue), 'Anton', mw*.86, 72*s*k);
      rows.push({h: ds*1.02, draw: y => line(up(f.date), cx, y, ds, 'Bebas Neue', SLAM_RED, hit === 'date')});
      rows.push({h: vs*1.15, draw: y => line(up(f.venue), cx, y, vs, 'Anton', '#ffffff', hit === 'venue')});
      rows.push({h: 36*s*k, draw: y => ftext(ctx, up(f.times) + '  /  ' + up(f.details), cx, y, {fam:'Space Grotesk', size:24*s*k, color:'#ffffff', maxW:mw, track:.1})});
      rows.push({h: 64*s*k, draw: y => {
        const ts = ffit(ctx, up(f.tickets), 'Archivo Black', 30*s*k, mw*.8, .08), tw = ctx.measureText(up(f.tickets)).width + 48*s;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - tw/2, y - ts*1.05, tw, ts*2.1);
        ctx.fillStyle = '#000000'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(f.tickets), cx, y + ts*.05);
      }});
      return rows;
    }
    rows.push({h: 50*s*k, draw: y => { ftext(ctx, up(f.presenter), cx, y - 6*s, {fam:'Space Grotesk', size:26*s*k, color:'#ffffff', maxW:mw, track:.3}); ctx.fillStyle = SLAM_RED; ctx.fillRect(cx - 60*s, y + 16*s*k, 120*s, 5*s); }});
    flyerHeads(f).forEach((hd, i)=>{
      const gh = fhead(A, i, cx, mw, Math.min(220*s, H*.17)*k, 28*s), logo = A.logo(i), photo = A.photo(i), name = up(hd.name), on = hit === 'h' + i;
      const size = fillSize(name, 'Anton', gh.nw*.94, H*.15*k), b = logo ? flogoBox(A, logo, gh.nw*.94, Math.min(size*1.2, H*.15)*k) : null, mainH = b ? b.h : size*1.1, tagH = hd.tag ? 40*s*k : 0;
      rows.push({h: Math.max(mainH + tagH, gh.ph) + 10*s*k, draw: y => {
        const top = y - (mainH + tagH)/2, my = top + mainH/2;
        if(photo){
          const pw = gh.pw, ph = gh.ph, sx = shake*(on ? 1 : .3), x0 = gh.px - pw/2 + sx, y0 = y - ph/2, img = fduo(A, photo, ['#000000', '#000000', '#ffffff'], 200, 200*ph/pw);
          if(img) ctx.drawImage(img, x0, y0, pw, ph); else fcover(ctx, photo, x0, y0, pw, ph);
          ctx.lineWidth = 5*s; ctx.strokeStyle = on ? '#ffffff' : SLAM_RED; ctx.strokeRect(x0, y0, pw, ph);
        }
        if(b){
          const sc = on ? 1 + .12*kick : 1;
          ctx.save(); ctx.translate(gh.nx + (on ? shake : 0), my); ctx.scale(sc, sc);
          if(on){ ctx.fillStyle = '#ffffff'; ctx.fillRect(-b.w/2 - 14*s, -b.h/2 - 8*s, b.w + 28*s, b.h + 16*s); }
          const t = on ? ftint(A, logo, '#000000') : null; ctx.drawImage(t || logo, -b.w/2, -b.h/2, b.w, b.h);
          ctx.restore();
        } else line(name, gh.nx, my, size, 'Anton', '#ffffff', on);
        if(hd.tag){
          const ty = top + mainH + tagH/2, ts = ffit(ctx, up(hd.tag), 'Space Grotesk', 24*s*k, gh.nw*.8, .25), tw = ctx.measureText(up(hd.tag)).width;
          ctx.fillStyle = SLAM_RED; ctx.fillRect(gh.nx - tw/2 - 12*s, ty - ts*.75, tw + 24*s, ts*1.5);
          ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(hd.tag), gh.nx, ty);
        }
      }});
    });
    const sup = '+ ' + up(f.support), ss = fillSize(sup, 'Anton', mw*.8, 60*s*k);
    rows.push({h: ss*1.15, draw: y => line(sup, cx, y, ss, 'Anton', '#ffffff', false)});
    rows.push({h: 32*s*k, draw: y => ftext(ctx, up(f.extra), cx, y, {fam:'Space Grotesk', size:22*s*k, color:'#ffffff', maxW:mw, track:.2})});
    return rows;
  },
};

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
const flyerChrome = {
  theme: {fam:'Orbitron', body:'Space Grotesk', a:'#b14cff', b:'#ff9be6', ink:'#ffffff', fg:'#dfe8ff', card:'rgba(10,14,50,.55)'},
  extras: {},
  maxW: 960,
  deco(ctx, W, H, p, f, A, s){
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
  },
  rows(ctx, R, p, f, A, k, g){
    const {s, cx, mw, H} = R, pink = '#ff6ad5', amp = .06*(.5 + .5*FLY_E), kick = fkick(p, 8), rows = [];
    if(g === 'info'){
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
    }
    rows.push({h: 48*s*k, draw: y => { ctx.shadowColor = 'rgba(120,160,255,.9)'; ctx.shadowBlur = 14*s; ftext(ctx, up(f.presenter), cx, y, {fam:'Space Grotesk', size:26*s*k, color:'#ffffff', maxW:mw, track:.28}); ctx.shadowBlur = 0; }});
    flyerHeads(f).forEach((hd, i)=>{
      const gh = fhead(A, i, cx, mw, Math.min(200*s, H*.15)*k, 30*s), logo = A.logo(i), photo = A.photo(i), name = up(hd.name);
      const size = ffit(ctx, name, 'Orbitron', 118*s*k, gh.nw*.9, .02), b = logo ? flogoBox(A, logo, gh.nw*.9, Math.min(size*1.5, H*.14)) : null;
      const mainH = b ? b.h : size*(1.2 + 2*amp), tagH = hd.tag ? 46*s*k : 0;
      rows.push({h: Math.max(mainH + tagH, gh.ph) + 14*s*k, draw: y => {
        const top = y - (mainH + tagH)/2, my = top + mainH/2;
        if(photo){   // a chrome-rimmed bubble, bobbing
          const rx = gh.pw/2, ry = gh.ph/2, py = y + 10*s*fwave(p, 2, i*.5), img = fduo(A, photo, ['#0b1030', '#3d5bd6', '#b8ccff', '#ffffff'], 220, 220*ry/rx);
          const rim = ctx.createLinearGradient(0, py - ry, 0, py + ry); rim.addColorStop(0, '#ffffff'); rim.addColorStop(.5, '#26336b'); rim.addColorStop(1, '#eef3ff');
          ctx.save(); ctx.fillStyle = rim; ctx.beginPath(); ctx.ellipse(gh.px, py, rx + 8*s, ry + 8*s, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(gh.px, py, rx, ry, 0, 0, TAU); ctx.clip();
          if(img) ctx.drawImage(img, gh.px - rx, py - ry, 2*rx, 2*ry); else fcover(ctx, photo, gh.px - rx, py - ry, 2*rx, 2*ry);
          ctx.restore();
        }
        if(b){   // the logo rides the wave, with a glint passing over it on the beat
          const ly = my + amp*b.h*fwave(p, 2, i*.31) - b.h/2, gl = ftint(A, logo, '#ffffff');
          ctx.shadowColor = 'rgba(11,16,48,.8)'; ctx.shadowBlur = 16*s; ctx.drawImage(logo, gh.nx - b.w/2, ly, b.w, b.h); ctx.shadowBlur = 0;
          if(gl && kick > .02){ ctx.globalAlpha = Math.min(1, .5*kick); ctx.drawImage(gl, gh.nx - b.w/2, ly, b.w, b.h); ctx.globalAlpha = 1; }
        } else fchrome(ctx, name, gh.nx, my, size, p, 'Orbitron', amp, i);
        if(hd.tag){
          const ty = top + mainH + tagH/2, ts = ffit(ctx, up(hd.tag), 'Space Grotesk', 24*s*k, gh.nw*.8, .2), tw = ctx.measureText(up(hd.tag)).width;
          ctx.fillStyle = 'rgba(120,150,255,.28)'; frrect(ctx, gh.nx - tw/2 - 18*s, ty - ts*.85, tw + 36*s, ts*1.7, ts*.85); ctx.fill();
          ctx.lineWidth = 2*s; ctx.strokeStyle = 'rgba(230,240,255,.8)'; ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(up(hd.tag), gh.nx, ty);
        }
      }});
    });
    rows.push({h: 52*s*k, draw: y => ftext(ctx, 'WITH ' + up(f.support), cx, y, {fam:'Space Grotesk', size:36*s*k, color:'#ffffff', maxW:mw, track:.1})});
    rows.push({h: 34*s*k, draw: y => ftext(ctx, up(f.extra), cx, y, {fam:'Space Grotesk', size:22*s*k, color:pink, maxW:mw, track:.2})});
    return rows;
  },
};

/* ---- 09 Laser sweep: neon outline type under laser fans swinging from the bottom corners; a scan beam travels
   down and back up, lighting each row as it passes ---- */
const laserScan = (p, H) => H*(.5 - .46*Math.cos(TAU*p));   // the scan beam: down, then back up
const flyerLaser = {
  theme: {fam:'Monoton', body:'Space Grotesk', a:'#ff2bd6', b:'#00ff88', ink:'#000000', fg:'#00e5ff', card:'rgba(0,0,0,.55)'},
  extras: {},
  maxW: 960,
  deco(ctx, W, H, p, f, A, s){
    const green = '#00ff88', pink = '#ff2bd6', kick = fkick(p, 8);
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for(const side of [-1, 1]) for(let j = 0; j < 6; j++){   // two fans of beams, swinging twice per loop
      const a = -Math.PI/2 - side*(.12 + j*.11 + .32*(.5 + .5*fwave(p, 2, j*.04 + (side > 0 ? .5 : 0)))), ox = side < 0 ? 0 : W, len = H*1.8;
      ctx.strokeStyle = j % 2 ? pink : green; ctx.lineCap = 'round';
      ctx.globalAlpha = .1 + .12*kick; ctx.lineWidth = 14*s; ctx.beginPath(); ctx.moveTo(ox, H); ctx.lineTo(ox + Math.cos(a)*len, H + Math.sin(a)*len); ctx.stroke();
      ctx.globalAlpha = .7; ctx.lineWidth = 2.5*s; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const sy = laserScan(p, H);
    const sg = ctx.createLinearGradient(0, sy - 40*s, 0, sy + 40*s); sg.addColorStop(0, 'rgba(0,229,255,0)'); sg.addColorStop(.5, 'rgba(0,229,255,.35)'); sg.addColorStop(1, 'rgba(0,229,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, sy - 40*s, W, 80*s); ctx.fillStyle = 'rgba(200,255,255,.85)'; ctx.fillRect(0, sy - s, W, 2*s);
    ctx.globalCompositeOperation = 'source-over';
    fshade(ctx, W, H, H*.82, H, 0, .45, '0,40,30');   // haze on the floor
  },
  rows(ctx, R, p, f, A, k, g){
    const {s, cx, mw, H} = R, green = '#00ff88', pink = '#ff2bd6', cyan = '#00e5ff', kick = fkick(p, 8), sy = laserScan(p, H), rows = [];
    const lit = y => Math.exp(-Math.pow((y - sy)/(90*s), 2));
    const ws = 'wordSpacing' in ctx;   // Monoton's own space is a sliver: open the words up
    const neon = (t, y, o) => {
      const L = lit(y); ctx.shadowColor = o.color; ctx.shadowBlur = (10 + 34*L)*s;
      if(ws && o.fam === 'Monoton') ctx.wordSpacing = (o.size*.35).toFixed(1) + 'px';
      ftext(ctx, t, o.x || cx, y, Object.assign({}, o, {alpha: .72 + .28*L}));
      ctx.shadowBlur = 0; if(ws) ctx.wordSpacing = '0px';
    };
    if(g === 'info'){
      rows.push({h: 96*s*k, draw: y => fpunch(ctx, cx, y, 1 + .05*kick, ()=>neon(up(f.date), y, {fam:'Monoton', size:72*s*k, color:pink, maxW:mw*.95}))});
      rows.push({h: 54*s*k, draw: y => neon(up(f.venue), y, {fam:'Orbitron', size:36*s*k, color:'#ffffff', maxW:mw, track:.08})});
      rows.push({h: 40*s*k, draw: y => neon(up(f.times) + ' · ' + up(f.details), y, {fam:'Space Grotesk', size:24*s*k, color:green, maxW:mw, track:.06})});
      rows.push({h: 64*s*k, draw: y => {
        const ts = ffit(ctx, up(f.tickets), 'Space Grotesk', 28*s*k, mw*.8, .14), tw = ctx.measureText(up(f.tickets)).width + 50*s, L = lit(y);
        ctx.shadowColor = green; ctx.shadowBlur = (10 + 30*L)*s; ctx.lineWidth = 3*s; ctx.strokeStyle = green; ctx.strokeRect(cx - tw/2, y - ts, tw, ts*2); ctx.shadowBlur = 0;
        neon(up(f.tickets), y, {fam:'Space Grotesk', size:28*s*k, color:green, maxW:mw*.8, track:.14});
      }});
      return rows;
    }
    rows.push({h: 46*s*k, draw: y => neon(up(f.presenter), y, {fam:'Space Grotesk', size:26*s*k, color:cyan, maxW:mw, track:.3})});
    flyerHeads(f).forEach((hd, i)=>{
      const gh = fhead(A, i, cx, mw, Math.min(200*s, H*.15)*k, 30*s), logo = A.logo(i), photo = A.photo(i), name = up(hd.name), col = i % 2 ? pink : green;
      const size = ffit(ctx, name, 'Monoton', 130*s*k, gh.nw*.92, .02), b = logo ? flogoBox(A, logo, gh.nw*.9, Math.min(size*1.5, H*.14)) : null;
      const mainH = b ? b.h : size*1.15, tagH = hd.tag ? 40*s*k : 0;
      rows.push({h: Math.max(mainH + tagH, gh.ph) + 14*s*k, draw: y => {
        const top = y - (mainH + tagH)/2, my = top + mainH/2, L = lit(my);
        if(photo){   // phosphor-green pixels in a frame traced with corner brackets
          const pw = gh.pw, ph = gh.ph, x0 = gh.px - pw/2, y0 = y - ph/2, img = fduo(A, photo, ['#000000', '#003a1f', '#00ff88', '#e0fff0'], 120, 120*ph/pw), c = Math.min(pw, ph)*.22;
          ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = .75 + .25*lit(y); if(img) ctx.drawImage(img, x0, y0, pw, ph); else fcover(ctx, photo, x0, y0, pw, ph); ctx.restore();
          ctx.strokeStyle = col; ctx.lineWidth = 4*s; ctx.shadowColor = col; ctx.shadowBlur = (8 + 24*lit(y))*s;
          for(const [qx, qy] of [[0, 0], [1, 0], [0, 1], [1, 1]]){ const ex = x0 + qx*pw, ey = y0 + qy*ph, dx = qx ? -c : c, dy = qy ? -c : c; ctx.beginPath(); ctx.moveTo(ex + dx, ey); ctx.lineTo(ex, ey); ctx.lineTo(ex, ey + dy); ctx.stroke(); }
          ctx.shadowBlur = 0;
        }
        if(b){   // the logo as a neon silhouette under the real thing, flaring as the beam passes
          const t = ftint(A, logo, col), lx = gh.nx - b.w/2, ly = my - b.h/2;
          if(t){ ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = col; ctx.shadowBlur = (12 + 36*L)*s; ctx.globalAlpha = .5 + .5*L; ctx.drawImage(t, lx, ly, b.w, b.h); ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over'; }
          ctx.drawImage(logo, lx, ly, b.w, b.h);
        } else neon(name, my, {fam:'Monoton', size, color:col, maxW:gh.nw*.92, x:gh.nx, track:.02});
        if(hd.tag) neon(up(hd.tag), top + mainH + tagH/2, {fam:'Space Grotesk', size:24*s*k, color:'#ffffff', maxW:gh.nw*.86, x:gh.nx, track:.25});
      }});
    });
    rows.push({h: 52*s*k, draw: y => neon('W/ ' + up(f.support), y, {fam:'Space Grotesk', size:36*s*k, color:'#ffffff', maxW:mw, track:.12})});
    rows.push({h: 32*s*k, draw: y => neon(up(f.extra), y, {fam:'Space Grotesk', size:21*s*k, color:cyan, maxW:mw, track:.25})});
    return rows;
  },
};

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
const zineJig = (p, i, amt) => (fhash(fseg(p, ZINE_STEPS)*13 + i, 91) - .5)*amt*FLY_E;   // this step's wobble for strip i
const flyerZine = {
  theme: {fam:'Anton', body:'mono', a:'#ff5fa2', b:'#111111', ink:'#111111', fg:'#111111', card:'rgba(242,237,224,.85)'},
  extras: {},
  maxW: 960,
  deco(ctx, W, H, p, f, A, s){
    ctx.fillStyle = 'rgba(0,0,0,.18)';   // a corner of halftone dots
    for(let r = 0; r < 9; r++) for(let c = 0; c < 9; c++){ const rad = (1 - (r + c)/16)*9*s; if(rad > .5){ ctx.beginPath(); ctx.arc(W - 24*s - c*24*s, 24*s + r*24*s, rad, 0, TAU); ctx.fill(); } }
  },
  banner(ctx, R, p, f, k){   // a sticker strip
    const s = R.s, t = up(String(f.banner).trim());
    return {h: 76*s*k, draw: y => {
      const sz = ffit(ctx, t, 'Bungee', 36*s*k, R.mw*.8), w = ctx.measureText(t).width + sz*1.4, rot = -.03 + zineJig(p, 70, .02);
      fstrip(ctx, R.cx, y, w, sz*1.7, '#ff5fa2', rot, 71);
      ctx.save(); ctx.translate(R.cx, y); ctx.rotate(rot); ftext(ctx, t, 0, 0, {fam:'Bungee', size:36*s*k, color:'#111111', maxW:R.mw*.8}); ctx.restore();
    }};
  },
  tagline(ctx, R, p, f, k){   // typed on a slip
    const s = R.s, t = '“' + String(f.tagline).trim() + '”';
    return {h: 52*s*k, draw: y => {
      const sz = ffit(ctx, t, 'mono', 20*s*k, R.mw*.86), w = ctx.measureText(t).width + sz*1.4, rot = .015 + zineJig(p, 72, .02);
      fstrip(ctx, R.cx, y, w, sz*1.8, '#ffffff', rot, 73);
      ctx.save(); ctx.translate(R.cx, y); ctx.rotate(rot); ftext(ctx, t, 0, 0, {fam:'mono', size:20*s*k, color:'#111111', maxW:R.mw*.86}); ctx.restore();
    }};
  },
  rows(ctx, R, p, f, A, k, g){
    const {s, cx, mw, H} = R, rows = [];
    // one strip of text: paper, colour, type face and size
    const strip = (t, y, o, i) => {
      const sz = ffit(ctx, t, o.fam, o.size, o.maxW || mw*.86, o.track || 0), w = ctx.measureText(t).width + sz*1.4, rot = (o.rot || 0) + zineJig(p, i, .02), x = cx + zineJig(p, i + 50, 6*s);
      fstrip(ctx, x, y, w, sz*1.7, o.bg, rot, i + 3);
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ftext(ctx, t, 0, 0, {fam:o.fam, size:o.size, color:o.color, maxW:o.maxW || mw*.86, track:o.track}); ctx.restore();
    };
    if(g === 'info'){
      rows.push({h: 120*s*k, draw: y => {   // the date in cut-out letters, ringed in red marker
        const w = fransom(ctx, up(f.date), cx, y, 70*s*k, p, 41, mw*.86);
        ctx.strokeStyle = '#e8112d'; ctx.lineCap = 'round'; ctx.lineWidth = 6*s;
        for(let j = 0; j < 2; j++){ ctx.beginPath(); ctx.ellipse(cx + zineJig(p, 60 + j, 8*s), y + zineJig(p, 62 + j, 6*s), w/2 + 30*s, 62*s*k, zineJig(p, 64 + j, .06) - .03, .2 + j*.3, .2 + j*.3 + TAU*.94); ctx.stroke(); }
      }});
      rows.push({h: 74*s*k, draw: y => strip(up(f.venue), y, {fam:'Archivo Black', size:38*s*k, bg:'#ff3b30', color:'#ffffff', rot:.02, track:.04}, 7)});
      rows.push({h: 54*s*k, draw: y => strip(up(f.times) + ' · ' + up(f.details), y, {fam:'mono', size:22*s*k, bg:'#ffffff', color:'#111111', rot:-.01}, 8)});
      rows.push({h: 66*s*k, draw: y => strip(up(f.tickets), y, {fam:'Archivo Black', size:30*s*k, bg:'#111111', color:'#ffd60a', rot:.02, track:.06}, 9)});
      return rows;
    }
    rows.push({h: 58*s*k, draw: y => strip(up(f.presenter), y, {fam:'mono', size:24*s*k, bg:'#ffffff', color:'#111111', rot:-.02, track:.08}, 0)});
    flyerHeads(f).forEach((hd, i)=>{
      const gh = fhead(A, i, cx, mw, Math.min(210*s, H*.16)*k, 34*s), logo = A.logo(i), photo = A.photo(i), size = Math.min(112*s*k, H*.1);
      const b = logo ? flogoBox(A, logo, gh.nw*.86, Math.min(size*1.4, H*.13)) : null, mainH = b ? b.h + 24*s*k : size*1.3, tagH = hd.tag ? 46*s*k : 0;
      rows.push({h: Math.max(mainH + tagH, gh.ph + 20*s*k) + 10*s*k, draw: y => {
        const top = y - (mainH + tagH)/2, my = top + mainH/2;
        if(photo){   // a xeroxed print, taped down at a tilt
          const pw = gh.pw, ph = gh.ph, img = fduo(A, photo, ['#111111', '#111111', '#8a8578', '#f2ede0'], 200, 200*ph/pw);
          ctx.save(); ctx.translate(gh.px, y); ctx.rotate((i % 2 ? .06 : -.06) + zineJig(p, i + 20, .05));
          ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-pw/2 + 8*s, -ph/2 + 8*s, pw, ph);
          if(img) ctx.drawImage(img, -pw/2, -ph/2, pw, ph); else fcover(ctx, photo, -pw/2, -ph/2, pw, ph);
          ctx.fillStyle = 'rgba(255,250,215,.6)'; ctx.fillRect(-pw*.2, -ph/2 - 10*s, pw*.4, 22*s);
          ctx.restore();
        }
        if(b){   // the logo on a white scrap, taped
          ctx.save(); ctx.translate(gh.nx, my); ctx.rotate((i % 2 ? -.03 : .03) + zineJig(p, i + 30, .04));
          ctx.fillStyle = '#ffffff'; ctx.fillRect(-b.w/2 - 14*s, -b.h/2 - 12*s, b.w + 28*s, b.h + 24*s);
          ctx.drawImage(logo, -b.w/2, -b.h/2, b.w, b.h);
          ctx.fillStyle = 'rgba(255,250,215,.6)'; ctx.fillRect(b.w/2 - 30*s, -b.h/2 - 22*s, 60*s, 20*s);
          ctx.restore();
        } else fransom(ctx, up(hd.name), gh.nx, my, size, p, 11 + i*7, gh.nw*.94);
        if(hd.tag){
          const ty = top + mainH + tagH/2, t = up(hd.tag), ts = ffit(ctx, t, 'mono', 22*s*k, gh.nw*.8, .06), tw = ctx.measureText(t).width + 30*s;
          ctx.save(); ctx.translate(gh.nx, ty); ctx.rotate(zineJig(p, i + 40, .03)); ctx.fillStyle = '#111111'; ctx.fillRect(-tw/2, -ts*.8, tw, ts*1.6);
          ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, 0); ctx.restore();
        }
      }});
    });
    rows.push({h: 80*s*k, draw: y => strip('+ ' + up(f.support), y, {fam:'Anton', size:44*s*k, bg:'#ffd60a', color:'#111111', rot:-.025, track:.03}, 5)});
    rows.push({h: 48*s*k, draw: y => strip(up(f.extra), y, {fam:'mono', size:20*s*k, bg:'#ff5fa2', color:'#111111', rot:.015}, 6)});
    return rows;
  },
};

/* ---- 11 Ferrofluid: black-chrome lettering that grows ferrofluid spikes on the beat, in step with the crown's own
   spikes; a magnetic field of dashed lines curls round the crown, and headliner photos sit in rings of spikes ---- */
const FERRO = {mag:'#f72585', cyan:'#4cc9f0', lilac:'#c9b8ff', ink:'#05010a'};
// the spike kick for letter (or spike) i: each beat ripples along a word, one letter after the next
const ferroKick = (p, i) => fkick(p - i*.006, 8, 4);
// black chrome for type of this size centred on y: sky above the horizon, black at it, a magenta floor below
function ferroFill(ctx, y, size){
  const g = ctx.createLinearGradient(0, y - size*.6, 0, y + size*.45);
  [[0, '#ffffff'], [.26, FERRO.cyan], [.47, '#120a24'], [.56, FERRO.ink], [.8, FERRO.mag], [1, '#ffd1e8']].forEach(([o, c])=>g.addColorStop(o, c));
  return g;
}
// one spike rising h from a base of half-width bw centred on (x, y), filleted into the base
function ferroSpike(ctx, x, y, bw, h){
  ctx.beginPath(); ctx.moveTo(x - bw, y);
  ctx.quadraticCurveTo(x - bw*.2, y - h*.25, x, y - h); ctx.quadraticCurveTo(x + bw*.2, y - h*.25, x + bw, y);
  ctx.closePath();
}
// a word in black chrome; each letter grows a spike from its top on the beat and stretches up a touch
function ferroWord(ctx, text, cx, y, size, p, salt){
  const ch = [...text]; ctx.font = ffont('Unbounded', size); ftrack(ctx, size*.02);
  const ws = ch.map(c => ctx.measureText(c).width), total = ws.reduce((a, b)=>a + b, 0), base = y + size*.36, top = y - size*.36;
  const fill = ferroFill(ctx, y, size), bx = cx - total*.8 + ffract(p + salt*.21)*total*1.6, sh = ctx.createLinearGradient(bx - size, 0, bx + size, 0);
  sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(.5, 'rgba(255,255,255,.6)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1, size*.07); ctx.strokeStyle = FERRO.ink;
  let x = cx - total/2;
  ch.forEach((c, i)=>{
    const kk = ferroKick(p, i + salt*3), xc = x + ws[i]/2;
    ctx.save(); ctx.translate(xc, base); ctx.scale(1, 1 + .1*kk); ctx.translate(-xc, -base);
    if(c.trim()){ ctx.fillStyle = fill; ferroSpike(ctx, xc, top + size*.04, ws[i]*.2, size*(.05 + .3*kk)); ctx.fill(); }
    ctx.strokeText(c, x, base); ctx.fillStyle = fill; ctx.fillText(c, x, base); ctx.fillStyle = sh; ctx.fillText(c, x, base);   // the outline goes under the fill, so a variable font's overlapping contours don't show
    ctx.restore();
    x += ws[i];
  });
}
// the magnetic field round the crown: dipole field lines (r = L sin²θ, axis upright), dashed like iron filings,
// flowing from the north pole to the south six dash-lengths a loop and brightening on the beat
function ferroField(ctx, W, H, p, s){
  const cx = W/2, cy = H*.47, D = Math.min(W, H), dash = 16*s, kick = fkick(p, 8);
  ctx.save(); ctx.lineWidth = Math.max(1, 2.2*s); ctx.lineCap = 'round';
  if(ctx.setLineDash) ctx.setLineDash([3*s, dash - 3*s]);
  ctx.lineDashOffset = -6*dash*p;
  for(let j = 0; j < 5; j++){
    const L = D*(.34 + .2*j);
    ctx.strokeStyle = j % 2 ? FERRO.mag : FERRO.cyan; ctx.globalAlpha = (.2 + .35*kick)*(1 - .14*j);
    for(const side of [-1, 1]){
      ctx.beginPath();
      for(let q = 0; q <= 48; q++){
        const th = .32 + (Math.PI - .64)*q/48, r = L*Math.sin(th)*Math.sin(th), x = cx + side*r*Math.sin(th), y = cy - r*Math.cos(th);
        if(q) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }
  if(ctx.setLineDash) ctx.setLineDash([]);
  ctx.restore();
}
const flyerFerro = {
  theme: {fam:'Unbounded', body:'Space Grotesk', a:FERRO.mag, b:FERRO.cyan, ink:FERRO.ink, fg:'#ffffff', card:'rgba(5,1,10,.6)'},
  extras: {},
  maxW: 900,
  gap: 14,   // tight rows, so the line-up and the details hug the top and bottom and leave the crown the middle
  deco(ctx, W, H, p, f, A, s){
    fshade(ctx, W, H, 0, H*.32, .78, 0, '5,1,10'); fshade(ctx, W, H, H*.6, H, 0, .85, '5,1,10');   // dark top and bottom for the type; the crown stays bright between
    ferroField(ctx, W, H, p, s);
  },
  rows(ctx, R, p, f, A, k, g){
    const {s, cx, mw, H} = R, kick = fkick(p, 8), rows = [];
    if(g === 'info'){
      rows.push({h: 100*s*k, draw: y => ferroWord(ctx, up(f.date), cx, y, ffit(ctx, up(f.date), 'Unbounded', 60*s*k, mw*.92, .02), p, 7)});
      rows.push({h: 52*s*k, draw: y => ftext(ctx, up(f.venue), cx, y, {fam:'Unbounded', size:34*s*k, color:'#ffffff', maxW:mw, track:.04})});
      rows.push({h: 38*s*k, draw: y => ftext(ctx, up(f.times) + ' · ' + up(f.details), cx, y, {fam:'Space Grotesk', size:22*s*k, color:FERRO.lilac, maxW:mw, track:.08})});
      rows.push({h: 66*s*k, draw: y => {   // tickets on a magnet-coloured pill that glows on the beat
        const t = up(f.tickets), ts = ffit(ctx, t, 'Space Grotesk', 26*s*k, mw*.82, .1), tw = ctx.measureText(t).width + 54*s, th = ts*2.1;
        const gg = ctx.createLinearGradient(cx - tw/2, 0, cx + tw/2, 0); gg.addColorStop(0, FERRO.mag); gg.addColorStop(1, FERRO.cyan);
        ctx.shadowColor = FERRO.mag; ctx.shadowBlur = (6 + 22*kick)*s; ctx.lineWidth = 3*s; ctx.strokeStyle = gg;
        frrect(ctx, cx - tw/2, y - th/2, tw, th, th/2); ctx.stroke(); ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, cx, y);
      }});
      return rows;
    }
    rows.push({h: 44*s*k, draw: y => ftext(ctx, up(f.presenter), cx, y, {fam:'Space Grotesk', size:24*s*k, color:FERRO.lilac, maxW:mw, track:.3})});
    flyerHeads(f).forEach((hd, i)=>{
      const gh = fhead(A, i, cx, mw, Math.min(190*s, H*.14)*k, 40*s), logo = A.logo(i), photo = A.photo(i), name = up(hd.name);
      const size = ffit(ctx, name, 'Unbounded', 104*s*k, gh.nw*.92, .02), b = logo ? flogoBox(A, logo, gh.nw*.9, Math.min(size*1.5, H*.13)) : null;
      const spikeH = b ? 0 : size*.36, mainH = b ? b.h : size*1.2, tagH = hd.tag ? 40*s*k : 0;
      rows.push({h: Math.max(spikeH + mainH + tagH, gh.ph + 36*s*k) + 10*s*k, draw: y => {
        const top = y - (spikeH + mainH + tagH)/2 + spikeH, my = top + mainH/2;
        if(photo){   // a black-chrome ring of spikes round the photo, rising one after another on the beat and turning one spike a loop
          const rx = gh.pw/2, ry = gh.ph/2, n = 24, img = fduo(A, photo, [FERRO.ink, '#3a0ca3', FERRO.mag, '#ffd1e8'], 220, 220*ry/rx);
          ctx.fillStyle = FERRO.ink; ctx.strokeStyle = FERRO.lilac; ctx.lineWidth = Math.max(1, 1.5*s);
          for(let q = 0; q < n; q++){   // each spike stands on the oval's edge, along its outward normal
            const a = TAU*(q + p*(i % 2 ? -1 : 1))/n, ex = rx*Math.sin(a), ey = -ry*Math.cos(a);
            ctx.save(); ctx.translate(gh.px + ex, y + ey); ctx.rotate(Math.atan2(Math.sin(a)/rx, Math.cos(a)/ry));
            ferroSpike(ctx, 0, 2*s, Math.min(rx, ry)*TAU/n*.45, (6 + 30*ferroKick(p, q*.7))*s); ctx.fill(); ctx.stroke();
            ctx.restore();
          }
          ctx.save(); ctx.beginPath(); ctx.ellipse(gh.px, y, rx, ry, 0, 0, TAU); ctx.fill(); ctx.clip();
          if(img) ctx.drawImage(img, gh.px - rx, y - ry, 2*rx, 2*ry); else fcover(ctx, photo, gh.px - rx, y - ry, 2*rx, 2*ry);
          ctx.restore();
          ctx.lineWidth = 3*s; ctx.strokeStyle = FERRO.cyan; ctx.beginPath(); ctx.ellipse(gh.px, y, rx, ry, 0, 0, TAU); ctx.stroke();
        }
        if(b){   // the logo, glowing magenta and catching a glint on the beat
          const ly = my - b.h/2, gl = ftint(A, logo, '#ffffff');
          ctx.shadowColor = FERRO.mag; ctx.shadowBlur = (8 + 26*kick)*s; ctx.drawImage(logo, gh.nx - b.w/2, ly, b.w, b.h); ctx.shadowBlur = 0;
          if(gl && kick > .02){ ctx.globalAlpha = Math.min(1, .45*kick); ctx.drawImage(gl, gh.nx - b.w/2, ly, b.w, b.h); ctx.globalAlpha = 1; }
        } else ferroWord(ctx, name, gh.nx, my, size, p, i);
        if(hd.tag){   // the tag between two short rules
          const ty = top + mainH + tagH/2, t = up(hd.tag), ts = ffit(ctx, t, 'Space Grotesk', 22*s*k, gh.nw*.7, .24), tw = ctx.measureText(t).width;
          ctx.fillStyle = FERRO.cyan; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, gh.nx, ty);
          ctx.fillRect(gh.nx - tw/2 - 46*s, ty - s, 30*s, 2*s); ctx.fillRect(gh.nx + tw/2 + 16*s, ty - s, 30*s, 2*s);
        }
      }});
    });
    rows.push({h: 50*s*k, draw: y => ftext(ctx, 'WITH ' + up(f.support), cx, y, {fam:'Space Grotesk', size:34*s*k, color:'#ffffff', maxW:mw, track:.1})});
    rows.push({h: 32*s*k, draw: y => ftext(ctx, up(f.extra), cx, y, {fam:'Space Grotesk', size:20*s*k, color:FERRO.mag, maxW:mw, track:.22})});
    return rows;
  },
};

/* ---- 12 Cartoon mayhem: a hand-drawn gig poster come to life. Thick ink outlines and flat cel colour: the
   headliners on jagged starbursts, the date, presenters and support on retro CRT monitors, the times and venue in a
   slime puddle, one-eyed monsters clinging to the edges, cables snaking in and lightning striking. Every outline
   boils a little, redrawn TOON_STEPS times a loop like hand-drawn animation. Its colours, how many monsters, the
   wobble and the props are look options ---- */
const TOON = {ink:'#14061f', bezel:'#efe3c8', shade:'#c7b08a', names:['#19d7ff', '#ff3d1f'], cable:['#7a3cff', '#19d7ff', '#ff3d8b', '#d8f22a'],
  bolt:'#ffe81a', cream:'#fff6d8', tickets:'#d4147a', can:'#b9c2d6'};
const TOON_STEPS = 32;   // boil steps per loop: 4 a second on an 8 s loop, 4 to a beat
// this boil step's jitter for point i, from -.5 to .5
const toonJig = (p, i, salt) => fhash(fseg(p, TOON_STEPS)*37 + i, salt) - .5;
// a hex colour t of the way from a to b
function toonMix(a, b, t){
  const c = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)), A = c(a), B = c(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v)*t).toString(16).padStart(2, '0')).join('');
}
function toonInk(ctx, w){ ctx.strokeStyle = TOON.ink; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
// a hand-drawn box: a rounded rectangle whose corners shift by up to amt every boil step
function toonBox(ctx, x, y, w, h, r, p, salt, wob, amt){
  const j = i => toonJig(p, i, salt)*wob*amt, c = [[x + j(0), y + j(1)], [x + w + j(2), y + j(3)], [x + w + j(4), y + h + j(5)], [x + j(6), y + h + j(7)]];
  ctx.beginPath(); ctx.moveTo((c[0][0] + c[1][0])/2, (c[0][1] + c[1][1])/2);
  for(let q = 1; q <= 4; q++){ const a = c[q % 4], b = c[(q + 1) % 4]; ctx.arcTo(a[0], a[1], (a[0] + b[0])/2, (a[1] + b[1])/2, Math.min(r, w/3, h/3)); }
  ctx.closePath();
}
// a jagged starburst round an ellipse: spikes about sp long, spaced evenly round the edge, each boiling a little
function toonBurst(ctx, x, y, rx, ry, sp, p, salt, wob){
  const n = Math.max(9, Math.round(TAU*Math.sqrt((rx*rx + ry*ry)/2)/(sp*1.6)));
  ctx.beginPath();
  for(let i = 0; i < n*2; i++){
    const a = TAU*(i + .3*wob*toonJig(p, i, salt))/(n*2), ex = Math.cos(a)*rx, ey = Math.sin(a)*ry, l = Math.hypot(ex, ey) || 1;
    const d = i % 2 ? -sp*.12 : sp*(.7 + .5*fhash(i, salt) + .6*wob*toonJig(p, i + 101, salt));
    ctx.lineTo(x + ex + ex/l*d, y + ey + ey/l*d);
  }
  ctx.closePath();
}
// hand-lettered type, one letter at a time: each tipped and nudged a little (boiling with the outlines), with an
// ink drop shadow under a thick ink outline
function toonWord(ctx, text, cx, y, size, p, salt, color, wob, fam){
  const ch = [...text]; ctx.font = ffont(fam || 'Bangers', size); ftrack(ctx, size*.03);
  const ws = ch.map(c => ctx.measureText(c).width), total = ws.reduce((a, b) => a + b, 0);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size*.13; ctx.strokeStyle = TOON.ink;
  let x = cx - total/2;
  ch.forEach((c, i) => {
    const xc = x + ws[i]/2; x += ws[i];
    if(!c.trim()) return;
    const a = (fhash(i, salt*7 + 3) - .5)*.16 + toonJig(p, i, salt + 40)*.1*wob, dy = (fhash(i, salt*7 + 5) - .5)*size*.08 + toonJig(p, i + 60, salt)*size*.05*wob;
    ctx.save(); ctx.translate(xc, y + dy); ctx.rotate(a);
    ctx.fillStyle = TOON.ink; ctx.fillText(c, size*.05, size*.06);
    ctx.strokeText(c, 0, 0); ctx.fillStyle = color; ctx.fillText(c, 0, 0);
    ctx.restore();
  });
}
// a retro CRT monitor: a cream bezel with a cel-shaded lip and two knobs, rabbit-ear aerials if asked, and a screen
// in the screen colour. show(screen box) draws what's on it; then scanlines, a scan bar rolling down twice a loop,
// a flicker on the beat (flash) and a glare go over it
function toonCRT(ctx, x, y, w, h, s, o, p, salt, flash, ears, show){
  const wob = o.wobble, b = Math.min(14*s, h*.12), lip = Math.min(22*s, h*.17), scr = {x: x + b, y: y + b, w: w - 2*b, h: h - b - lip};
  if(ears) for(const side of [-1, 1]){   // aerials, swaying
    const a = side*(.5 + .1*fwave(p, 2, salt*.1 + (side > 0 ? .5 : 0))), L = 44*s, bx = x + w/2, tx = bx + Math.sin(a)*L, ty = y - Math.cos(a)*L;
    ctx.beginPath(); ctx.moveTo(bx, y + 2*s); ctx.lineTo(tx, ty); toonInk(ctx, 3.5*s);
    ctx.beginPath(); ctx.arc(tx, ty, 5.5*s, 0, TAU); ctx.fillStyle = o.monster; ctx.fill(); toonInk(ctx, 3*s);
  }
  toonBox(ctx, x, y, w, h, 16*s, p, salt, wob, 9*s); ctx.fillStyle = TOON.bezel; ctx.fill();
  ctx.save(); ctx.clip(); ctx.fillStyle = TOON.shade; ctx.fillRect(x - 12*s, y + h - lip*.75, w + 24*s, lip*2); ctx.restore();   // cel shade along the lip
  toonBox(ctx, x, y, w, h, 16*s, p, salt, wob, 9*s); toonInk(ctx, 4.5*s);
  for(let q = 0; q < 2; q++){ ctx.beginPath(); ctx.arc(x + w - b - (8 + q*20)*s, y + h - lip*.45, Math.min(6*s, lip*.28), 0, TAU); ctx.fillStyle = q ? o.monster : TOON.ink; ctx.fill(); }
  toonBox(ctx, scr.x, scr.y, scr.w, scr.h, 12*s, p, salt + 3, wob, 5*s); ctx.fillStyle = o.screen; ctx.fill();
  ctx.save(); ctx.clip();
  show(scr);
  ctx.fillStyle = 'rgba(20,6,31,.1)'; for(let ly = scr.y + 3*s; ly < scr.y + scr.h; ly += 7*s) ctx.fillRect(scr.x, ly, scr.w, 2*s);
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(scr.x, scr.y - 20*s + ffract(2*p + fhash(salt, 5))*(scr.h + 40*s) - 10*s, scr.w, 20*s);
  ctx.fillStyle = `rgba(255,255,255,${(.28*Math.min(1, flash)).toFixed(3)})`; ctx.fillRect(scr.x, scr.y, scr.w, scr.h);
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.moveTo(scr.x, scr.y); ctx.lineTo(scr.x + scr.w*.42, scr.y); ctx.lineTo(scr.x + scr.w*.2, scr.y + scr.h*.42); ctx.lineTo(scr.x, scr.y + scr.h*.5); ctx.closePath(); ctx.fill();
  ctx.restore();
  toonBox(ctx, scr.x, scr.y, scr.w, scr.h, 12*s, p, salt + 3, wob, 5*s); toonInk(ctx, 3.5*s);
  return scr;
}
// a text split into two lines of about the same length, at a space
function toonSplit(t){
  const sp = [...t.matchAll(/ /g)].map(m => m.index);
  if(t.length < 14 || !sp.length) return [t];
  const at = sp.reduce((a, b) => Math.abs(b - t.length/2) < Math.abs(a - t.length/2) ? b : a);
  return [t.slice(0, at), t.slice(at + 1)];
}
// the slime puddle: a wobbly blob with drips that stretch and let drops fall, bubbles rising in it and a gloss on
// top; outlined first and filled over, so the drips and the blob share one outline
function toonSlime(ctx, cx, cy, rx, ry, drip, s, o, p){
  const wob = o.wobble, n = 44, drips = [-.66, -.34, .02, .36, .7];
  const blob = () => {
    ctx.beginPath();
    for(let q = 0; q < n; q++){
      const a = TAU*q/n, c = Math.cos(a), sn = Math.sin(a), w = 1 + .035*Math.sin(3*a + TAU*p) + .025*Math.sin(5*a - 2*TAU*p) + .025*wob*toonJig(p, q, 71);
      const x = cx + rx*w*Math.sign(c)*Math.pow(Math.abs(c), .45), y = cy + ry*w*Math.sign(sn)*Math.pow(Math.abs(sn), .55);
      if(q) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
  };
  const drop = (q, u) => {   // drip q: a hanging tongue, and a drop falling from it twice a loop
    const x = cx + u*rx, top = cy + ry*.7, len = drip*(.35 + .25*(1 + Math.sin(TAU*(p + q*.23)))), dw = 9*s + 4*s*fhash(q, 72);
    ctx.beginPath(); ctx.moveTo(x - dw, top); ctx.lineTo(x - dw, top + len); ctx.arc(x, top + len, dw, Math.PI, 0, true); ctx.lineTo(x + dw, top); ctx.closePath();
    const f = ffract(2*p + fhash(q, 73)), dr = dw*.7*(1 - f*.6);
    ctx.moveTo(x + dr, top + len + dw + f*drip*.9); ctx.arc(x, top + len + dw + f*drip*.9, dr, 0, TAU);
  };
  ctx.lineJoin = 'round';
  blob(); ctx.strokeStyle = TOON.ink; ctx.lineWidth = 9*s; ctx.stroke();
  drips.forEach((u, q) => { drop(q, u); ctx.stroke(); });
  ctx.fillStyle = o.slime; blob(); ctx.fill(); drips.forEach((u, q) => { drop(q, u); ctx.fill(); });
  blob(); ctx.save(); ctx.clip();
  ctx.fillStyle = toonMix(o.slime, TOON.ink, .3); ctx.beginPath(); ctx.ellipse(cx + rx*.15, cy + ry*1.25, rx*1.25, ry*.75, 0, 0, TAU); ctx.fill();   // cel shade underneath
  ctx.strokeStyle = toonMix(o.slime, '#ffffff', .5); ctx.lineWidth = 2.5*s;
  for(let q = 0; q < 5; q++){   // bubbles rising through it
    const f = ffract(p*(1 + q % 2) + fhash(q, 74)), bx = cx + (fhash(q, 75) - .5)*rx*1.6 + 6*s*Math.sin(TAU*(2*p + q*.3)), by = cy + ry*(.8 - 1.6*f), br = (5 + 6*fhash(q, 76))*s;
    ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(cx - rx*.55, cy - ry*.62, rx*.16, ry*.09, -.15, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx - rx*.32, cy - ry*.7, rx*.05, ry*.05, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
// slime lettering: drippy letters bobbing one after another, whole bobs a loop, in a light slime with a dark shadow
function toonSlimeWord(ctx, text, cx, y, size, p, o){
  const ch = [...text], wob = o.wobble, light = toonMix(o.slime, '#ffffff', .55), dark = toonMix(o.slime, TOON.ink, .6);
  ctx.font = ffont('Creepster', size); ftrack(ctx, size*.02);
  const ws = ch.map(c => ctx.measureText(c).width), total = ws.reduce((a, b) => a + b, 0);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size*.12; ctx.strokeStyle = TOON.ink;
  let x = cx - total/2;
  ch.forEach((c, i) => {
    const xc = x + ws[i]/2; x += ws[i];
    if(!c.trim()) return;
    const by = Math.sin(TAU*(2*p + i*.09))*size*(.03 + .06*wob), a = Math.sin(TAU*(p + i*.13))*(.03 + .07*wob);
    ctx.save(); ctx.translate(xc, y + by); ctx.rotate(a);
    ctx.fillStyle = dark; ctx.fillText(c, size*.04, size*.06);
    ctx.strokeText(c, 0, 0); ctx.fillStyle = light; ctx.fillText(c, 0, 0);
    ctx.restore();
  });
}
// segmented tube cables snaking in from a side and back out: each sways once a loop and a bulge runs along it twice
function toonCables(ctx, W, H, p, s, o){
  const D = Math.min(W, H), tw = 20*s, N = 44;
  for(let c = 0; c < 4; c++){
    const side = c % 2 ? 1 : -1, ex = side < 0 ? -tw : W + tw, ya = H*[.2, .3, .62, .74][c], yb = H*[.44, .08, .9, .5][c], sway = D*.05*fwave(p, 1, c*.27);
    const reach = D*[.34, .3, .28, .36][c], pts = [];
    for(let q = 0; q <= N; q++){
      const t = q/N, u = 1 - t, bx = u*u*u*ex + 3*u*u*t*(ex - side*reach) + 3*u*t*t*(ex - side*reach) + t*t*t*ex;
      pts.push([bx, u*u*u*ya + 3*u*u*t*(ya - D*.08 + sway) + 3*u*t*t*(yb + D*.08 - sway) + t*t*t*yb]);
    }
    const line = () => { ctx.beginPath(); pts.forEach(([x, y], q) => q ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    line(); ctx.strokeStyle = TOON.ink; ctx.lineWidth = tw + 8*s; ctx.stroke();
    ctx.strokeStyle = TOON.cable[c]; ctx.lineWidth = tw; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = tw*.22; ctx.save(); ctx.translate(-2*s, -tw*.22); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = TOON.ink; ctx.lineWidth = 2.5*s;
    for(let q = 1; q < N; q += 2){   // the ribs, swelling as the bulge passes
      const [x0, y0] = pts[q - 1], [x1, y1] = pts[q + 1], l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0)/l, ny = (x1 - x0)/l;
      const r = tw*(.5 + .22*Math.max(0, Math.sin(TAU*(2*p - q/N*2 + c*.3)))), [x, y] = pts[q];
      ctx.beginPath(); ctx.moveTo(x - nx*r, y - ny*r); ctx.lineTo(x + nx*r, y + ny*r); ctx.stroke();
    }
  }
}
// zigzag lightning round the edges, each bolt striking on its own beats and fading, and starbursts twinkling
function toonBolts(ctx, W, H, p, s, o){
  const bolt = [[0, -1], [.5, -1], [.16, -.2], [.55, -.2], [-.25, 1], [.02, .08], [-.32, .08]];
  [[.17, .22], [.84, .3], [.13, .64], [.88, .76], [.4, .07], [.62, .93]].forEach(([u, v], i) => {
    const kk = fkick(p - i/32, 4, 2), sz = (38 + 18*fhash(i, 81))*s*(1 + .25*Math.min(1, kk)), rot = (fhash(i, 82) - .5)*1.2;
    ctx.save(); ctx.translate(u*W, v*H); ctx.rotate(rot); ctx.globalAlpha = Math.min(1, .3 + .8*kk);
    ctx.beginPath(); bolt.forEach(([x, y], q) => { const jx = x*sz*.6 + toonJig(p, q, 83 + i)*o.wobble*6*s, jy = y*sz + toonJig(p, q + 9, 83 + i)*o.wobble*6*s; if(q) ctx.lineTo(jx, jy); else ctx.moveTo(jx, jy); });
    ctx.closePath(); ctx.fillStyle = TOON.bolt; ctx.fill(); toonInk(ctx, 3.5*s);
    ctx.restore();
  });
  ctx.globalAlpha = 1;
  [[.28, .16], [.75, .12], [.08, .48], [.94, .52], [.25, .84], [.8, .86]].forEach(([u, v], i) => {
    const k = 1 + .45*fkick(p - .5/8 - i/48, 8, 3), r = (12 + 8*fhash(i, 84))*s*k;
    fstar(ctx, u*W, v*H, r*.42, r, 5 + (i % 2), TAU*fhash(i, 85) + .3*toonJig(p, i, 86)*o.wobble); ctx.fillStyle = TOON.bolt; ctx.fill(); toonInk(ctx, 3*s);
  });
}
// one-eyed horned monsters clinging round the edges: each hops on the beat (a beat of its own, a little behind the
// one before), squashes as it lands, waves both arms and blinks now and then, its eye on the middle of the frame
const TOON_SPOTS = [[.07, .82], [.93, .6], [.91, .17], [.09, .36], [.5, .975], [.08, .1], [.94, .9], [.93, .4], [.06, .58], [.28, .04], [.72, .965], [.73, .035]];
function toonImp(ctx, x, y, r, p, i, o, s, look){
  const wob = o.wobble, b = ffract(8*p - i*.29), kk = FLY_E*Math.pow(1 - b, 4), hop = r*.4*FLY_E*Math.sin(Math.PI*b), lw = Math.max(1.5, 3.2*s);
  const col = o.monster, dark = toonMix(col, TOON.ink, .35), sx = 1 + .14*kk, sy = 1 - .12*kk;
  ctx.save(); ctx.translate(x, y - hop); ctx.scale(sx, sy); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const limb = (x0, y0, x1, y1, w) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.strokeStyle = TOON.ink; ctx.lineWidth = w + 2*lw; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
  const blob = (bx, by, rx, ry) => { ctx.beginPath(); ctx.ellipse(bx, by, rx, ry, 0, 0, TAU); ctx.fillStyle = col; ctx.fill(); toonInk(ctx, lw); };
  for(const sd of [-1, 1]){ limb(sd*r*.35, r*.55, sd*r*.48, r*1.02, r*.26); blob(sd*r*.56, r*1.08, r*.22, r*.11); }
  for(const sd of [-1, 1]){   // arms, waving twice a loop, the two out of step
    const a = sd*(1.1 + .55*Math.sin(TAU*(2*p + i*.17 + (sd > 0 ? .5 : 0)))), ax = sd*r*.78, hx = ax + Math.sin(a)*r*.78, hy = -Math.cos(a)*r*.78;
    limb(ax, r*.05, hx, hy, r*.22); blob(hx, hy, r*.15, r*.15);
  }
  const body = () => {
    ctx.beginPath();
    for(let q = 0; q < 36; q++){
      const a = TAU*q/36 - Math.PI/2, dq = Math.min(Math.abs(q - 3), Math.abs(q - 33)), rr = r*(1 + .65*Math.pow(Math.max(0, 1 - dq/2), 1.5) + .04*wob*toonJig(p, q, 50 + i));
      if(q) ctx.lineTo(Math.cos(a)*rr, Math.sin(a)*rr*.92); else ctx.moveTo(Math.cos(a)*rr, Math.sin(a)*rr*.92);
    }
    ctx.closePath();
  };
  body(); ctx.fillStyle = col; ctx.fill();
  ctx.save(); ctx.clip(); ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(r*.45, r*.55, r, r*.8, 0, 0, TAU); ctx.fill(); ctx.restore();   // cel shade
  body(); toonInk(ctx, lw*1.2);
  const ey = -r*.12, er = r*.42, bl = fhash(fseg(p, TOON_STEPS), 60 + i) > .84 ? .12 : 1;   // a blink lasts one boil step
  ctx.beginPath(); ctx.ellipse(0, ey, er, er*bl, 0, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill(); toonInk(ctx, lw);
  const px = Math.cos(look)*er*.35, py = ey + Math.sin(look)*er*.35*bl;
  ctx.beginPath(); ctx.ellipse(px, py, er*.45, er*.45*bl, 0, 0, TAU); ctx.fillStyle = TOON.ink; ctx.fill();
  ctx.beginPath(); ctx.ellipse(px - er*.15, py - er*.15*bl, er*.13, er*.13*bl, 0, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, r*.3, r*.34, .18*Math.PI, .82*Math.PI); toonInk(ctx, lw);   // the grin, with two fangs
  if(r > 16){ ctx.fillStyle = '#ffffff'; for(const sd of [-1, 1]){ const fx = sd*r*.17, fy = r*.3 + r*.3; ctx.beginPath(); ctx.moveTo(fx - r*.07, fy - r*.02); ctx.lineTo(fx + r*.07, fy - r*.02); ctx.lineTo(fx, fy + r*.13); ctx.closePath(); ctx.fill(); toonInk(ctx, lw*.6); } }
  ctx.restore();
}
const flyerToon = {
  theme: {fam:'Bangers', body:'Luckiest Guy', a:'#d8f22a', b:'#ff3d8b', ink:TOON.ink, fg:'#ffffff', card:'rgba(42,11,69,.72)'},
  extras: {tagline: true},
  gap: 18,
  options: [
    {key:'monsters', label:'Monsters', type:'range', min:0, max:12, step:1, def:8},
    {key:'monster', label:'Monster colour', type:'color', def:'#ff7a1a'},
    {key:'burstA', label:'Burst colour 1', type:'color', def:'#d8f22a'},
    {key:'burstB', label:'Burst colour 2', type:'color', def:'#ffb21a'},
    {key:'screen', label:'Screen colour', type:'color', def:'#8af5c8'},
    {key:'slime', label:'Slime colour', type:'color', def:'#46d63a'},
    {key:'wobble', label:'Hand-drawn wobble', type:'range', min:0, max:1, step:.05, def:.5},
    {key:'cables', label:'Cables', type:'check', def:true},
    {key:'bolts', label:'Lightning and stars', type:'check', def:true},
  ],
  deco(ctx, W, H, p, f, A, s, o){
    fshade(ctx, W, H, 0, H*.22, .4, 0, '26,6,40'); fshade(ctx, W, H, H*.78, H, 0, .45, '26,6,40');
    if(o.cables) toonCables(ctx, W, H, p, s, o);
    if(o.bolts) toonBolts(ctx, W, H, p, s, o);
    for(let i = 0; i < Math.round(o.monsters || 0) && i < TOON_SPOTS.length; i++){
      const [u, v] = TOON_SPOTS[i], x = u*W, y = v*H;
      toonImp(ctx, x, y, (30 + 16*fhash(i, 13))*s, p, i, o, s, Math.atan2(H/2 - y, W/2 - x));
    }
  },
  rows(ctx, R, p, f, A, k, g){
    const {s, cx, mw, H, o} = R, kick = fkick(p, 8), rows = [];
    if(g === 'info'){
      const sw = mw*.94, sh = 170*s*k, drip = 56*s*k;
      rows.push({h: sh + drip, draw: y => {   // the times and the venue in the slime puddle
        const cy = y - drip/2;
        toonSlime(ctx, cx, cy, sw/2, sh/2, drip, s, o, p);
        if(String(f.times || '').trim()) ftext(ctx, up(f.times), cx, cy - sh*.25, {fam:'Luckiest Guy', size:26*s*k, color:TOON.ink, maxW:sw*.72, track:.04});
        const v = up(f.venue); toonSlimeWord(ctx, v, cx, cy + sh*.1, ffit(ctx, v, 'Creepster', 84*s*k, sw*.8, .02), p, o);
      }});
      const tw = mw*.84, th = 104*s*k;
      rows.push({h: th + 16*s*k, draw: y => {   // entry and tickets on a sticker, the tickets punching on the beat
        ctx.save(); ctx.translate(cx, y); ctx.rotate(-.035 + .012*fwave(p, 2)); ctx.translate(-cx, -y);
        ctx.fillStyle = TOON.ink; toonBox(ctx, cx - tw/2 + 8*s, y - th/2 + 9*s, tw, th, 22*s, p, 81, o.wobble, 9*s); ctx.fill();
        ctx.fillStyle = TOON.cream; toonBox(ctx, cx - tw/2, y - th/2, tw, th, 22*s, p, 81, o.wobble, 9*s); ctx.fill(); toonInk(ctx, 4.5*s);
        ftext(ctx, up(f.details), cx, y - th*.2, {fam:'Luckiest Guy', size:30*s*k, color:TOON.ink, maxW:tw*.88, track:.03});
        fpunch(ctx, cx, y + th*.22, 1 + .05*kick, () => ftext(ctx, up(f.tickets), cx, y + th*.22, {fam:'Luckiest Guy', size:24*s*k, color:TOON.tickets, maxW:tw*.86, track:.03}));
        ctx.restore();
      }});
      return rows;
    }
    const mh = 150*s*k, ear = 46*s, gap = 24*s*k, half = (mw - gap)/2;
    rows.push({h: mh + ear, draw: y => {   // two monitors: the date and the presenters
      const top = y - (mh + ear)/2 + ear;
      [up(f.date), up(f.presenter)].forEach((t, q) => {
        const x = cx - mw/2 + q*(half + gap), mx = x + half/2, my = top + mh/2;
        ctx.save(); ctx.translate(mx, my); ctx.rotate((q ? .03 : -.035) + .012*fwave(p, 2, q*.4)); ctx.translate(-mx, -my);
        toonCRT(ctx, x, top, half, mh, s, o, p, 11 + q*7, fkick(p - q/16, 8), true, scr => {
          const lines = q ? toonSplit(t) : [t], ls = Math.min(q ? 34 : 50, 120/lines.length)*s*k;
          lines.forEach((l, j) => ftext(ctx, l, scr.x + scr.w/2, scr.y + scr.h/2 + (j - (lines.length - 1)/2)*ls*1.15, {fam:'Luckiest Guy', size:ls, color:TOON.ink, maxW:scr.w*.86, track:.02}));
        });
        ctx.restore();
      });
    }});
    flyerHeads(f).forEach((hd, i) => {   // each headliner on a starburst, punching on its own beat
      const gh = fhead(A, i, cx, mw, Math.min(170*s, H*.12)*k, 34*s), logo = A.logo(i), photo = A.photo(i), name = up(hd.name);
      const sp = 24*s*k, pad = 26*s*k, room = (gh.nw - 2*(pad + sp*1.4))/1.2;
      const size = ffit(ctx, name, 'Bangers', 124*s*k, room, .03), tw = ctx.measureText(name).width;
      const b = logo ? flogoBox(A, logo, room, Math.min(size*1.15, H*.11)) : null, iw = b ? b.w : tw, ih = b ? b.h : size*.74;
      const rx = iw/2*1.2 + pad, ry = ih/2*1.75 + pad*.4, bh = 2*(ry + sp*1.3), tagH = hd.tag ? 40*s*k : 0, col = i % 2 ? o.burstB : o.burstA, salt = 21 + i*5;
      rows.push({h: Math.max(bh + tagH, gh.ph + 40*s) + 6*s*k, draw: y => {
        const by = y - (bh + tagH)/2 + bh/2, kk = fkick(p - i/16, 8);
        if(photo){   // the photo on a little monitor of its own
          const pb = 14*s, plip = 22*s;
          toonCRT(ctx, gh.px - gh.pw/2 - pb, y - gh.ph/2 - pb, gh.pw + 2*pb, gh.ph + pb + plip, s, o, p, 61 + i*3, kk, false, scr => {
            const img = fduo(A, photo, [TOON.ink, toonMix(o.screen, TOON.ink, .55), o.screen, '#ffffff'], 220, 220*gh.ph/gh.pw);
            if(img) ctx.drawImage(img, gh.px - gh.pw/2, y - gh.ph/2, gh.pw, gh.ph); else fcover(ctx, photo, gh.px - gh.pw/2, y - gh.ph/2, gh.pw, gh.ph);
          });
        }
        fpunch(ctx, gh.nx, by, 1 + .07*kk, () => {
          ctx.fillStyle = TOON.ink; toonBurst(ctx, gh.nx + 7*s, by + 9*s, rx, ry, sp, p, salt, o.wobble); ctx.fill();
          ctx.fillStyle = col; toonBurst(ctx, gh.nx, by, rx, ry, sp, p, salt, o.wobble); ctx.fill();
          ctx.save(); ctx.clip(); ctx.fillStyle = toonMix(col, TOON.ink, .2); ctx.beginPath(); ctx.ellipse(gh.nx + rx*.3, by + ry*1.05, rx*1.2, ry*.75, 0, 0, TAU); ctx.fill(); ctx.restore();   // cel shade
          toonBurst(ctx, gh.nx, by, rx, ry, sp, p, salt, o.wobble); toonInk(ctx, 5*s);
          if(b) ctx.drawImage(logo, gh.nx - b.w/2, by - b.h/2, b.w, b.h);
          else toonWord(ctx, name, gh.nx, by, size, p, i, TOON.names[i % 2], o.wobble);
        });
        if(hd.tag) ftext(ctx, up(hd.tag), gh.nx, by + bh/2 + tagH/2 - 4*s*k, {fam:'Luckiest Guy', size:26*s*k, color:'#ffffff', maxW:gh.nw*.8, stroke:TOON.ink, strokeW:.3, track:.04});
      }});
    });
    if(String(f.support || '').trim()){
      const sh = 96*s*k;
      rows.push({h: sh + 6*s*k, draw: y => {   // the support acts on a wide monitor
        const w = mw*.94;
        toonCRT(ctx, cx - w/2, y - sh/2, w, sh, s, o, p, 51, .6*fkick(p - .5/8, 8), false, scr => ftext(ctx, 'PLUS ' + up(f.support), scr.x + scr.w/2, scr.y + scr.h/2, {fam:'Luckiest Guy', size:38*s*k, color:TOON.ink, maxW:scr.w*.9, track:.03}));
      }});
    }
    if(String(f.extra || '').trim()) rows.push({h: 36*s*k, draw: y => ftext(ctx, up(f.extra), cx, y, {fam:'Luckiest Guy', size:23*s*k, color:'#ffffff', maxW:mw, stroke:TOON.ink, strokeW:.3, track:.04})});
    return rows;
  },
  // the tagline on the label of a tipped-over canister, slime oozing from its open end
  tagline(ctx, R, p, f, k){
    const {s, cx, mw, o} = R, t = '“' + up(String(f.tagline).trim()) + '”', ch = 76*s*k;
    return {h: ch + 34*s*k, draw: y => {
      const w = mw*.86, x0 = cx - w/2, r = ch/2, ex = r*.32, x1 = x0 + w;
      ctx.save(); ctx.translate(cx, y); ctx.rotate(-.06 + .015*fwave(p, 2, .2)); ctx.translate(-cx, -y);
      const ooze = 1 + .08*Math.sin(TAU*p);   // the puddle at the open end breathes once a loop
      ctx.beginPath(); ctx.ellipse(x1 + r*.1, y + r*.8, r*1.3*ooze, r*.38, 0, 0, TAU); ctx.fillStyle = o.slime; ctx.fill(); toonInk(ctx, 4*s);
      const can = () => { ctx.beginPath(); ctx.moveTo(x0 + ex, y - r); ctx.lineTo(x1 - ex, y - r); ctx.ellipse(x1 - ex, y, ex, r, 0, -Math.PI/2, Math.PI/2); ctx.lineTo(x0 + ex, y + r); ctx.ellipse(x0 + ex, y, ex, r, 0, Math.PI/2, Math.PI*1.5); ctx.closePath(); };
      can(); ctx.fillStyle = TOON.can; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = o.burstB; ctx.fillRect(x0 + w*.1, y - r, w*.8, ch);   // the label
      ctx.fillStyle = 'rgba(20,6,31,.22)'; ctx.fillRect(x0, y + r*.45, w, r);   // cel shade along the bottom
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(x0, y - r*.72, w, r*.16);
      ctx.restore();
      can(); toonInk(ctx, 4.5*s);
      ctx.beginPath(); ctx.ellipse(x1 - ex, y, ex*.8, r*.86, 0, 0, TAU); ctx.fillStyle = TOON.ink; ctx.fill();   // the open end, slime inside
      ctx.beginPath(); ctx.ellipse(x1 - ex, y + r*.3, ex*.6, r*.4, 0, 0, TAU); ctx.fillStyle = o.slime; ctx.fill();
      ftext(ctx, t, cx - w*.02, y, {fam:'Luckiest Guy', size:26*s*k, color:TOON.ink, maxW:w*.72, track:.02});
      ctx.restore();
    }};
  },
  badge(ctx, x, y, br, p, f, th, s, o){
    const [big, ...rest] = String(f.badge || '').trim().split(/\s+/), k = 1 + .1*fkick(p, 8);
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.fillStyle = TOON.ink; toonBurst(ctx, 6*s, 8*s, br*.74, br*.74, br*.22, p, 91, o.wobble); ctx.fill();
    ctx.fillStyle = o.burstB; toonBurst(ctx, 0, 0, br*.74, br*.74, br*.22, p, 91, o.wobble); ctx.fill(); toonInk(ctx, 4*s);
    ctx.rotate(-.18 + .06*fwave(p, 2));
    ftext(ctx, up(big), 0, -br*.1, {fam:'Bangers', size:br*.62, color:'#ffffff', maxW:br*1.1, stroke:TOON.ink, strokeW:.18});
    if(rest.length) ftext(ctx, up(rest.join(' ')), 0, br*.34, {fam:'Luckiest Guy', size:br*.22, color:TOON.ink, maxW:br*1.05, track:.05});
    ctx.restore();
  },
};

const FLYER_LAYOUTS = {
  signal:  Object.assign({name:'Signal corruption'}, flyerSignal),
  hypno:   Object.assign({name:'Hypno vortex'}, flyerHypno),
  blast:   Object.assign({name:'Birthday blast'}, flyerBlast),
  terminal:Object.assign({name:'Terminal waveform'}, flyerTerminal),
  illustrated:Object.assign({name:'Illustrated'}, flyerIllustrated),
  flap:    Object.assign({name:'Departure board'}, flyerFlap),
  slam:    Object.assign({name:'Strobe slam'}, flyerSlam),
  chrome:  Object.assign({name:'Liquid chrome'}, flyerChrome),
  laser:   Object.assign({name:'Laser sweep'}, flyerLaser),
  zine:    Object.assign({name:'Cut-and-paste zine'}, flyerZine),
  ferro:   Object.assign({name:'Ferrofluid'}, flyerFerro),
  toon:    Object.assign({name:'Cartoon mayhem'}, flyerToon),
};
// which extras a flyer shows: the viewer's choice where they made one, else the look's own defaults
function flyerShows(fl, L){
  const out = {};
  for(const [k] of FLYER_EXTRAS) out[k] = fl.show && typeof fl.show[k] === 'boolean' ? fl.show[k] : !!(L && L.extras || {})[k];
  return out;
}
// the whole overlay for one frame (p is the loop phase, 0..1)
function drawFlyer(ctx, W, H, p, fl, assets, boxes){
  const L = FLYER_LAYOUTS[fl.layout]; if(!L) return;
  const f = Object.assign({}, FLYER_DEFAULT, fl.fields);
  FLY_E = (FLYER_ENERGY[fl.energy] || FLYER_ENERGY[1])[1];
  const A = assets ? {logo: i => fl.useLogos !== false ? assets.logo(i) : null, photo: i => fl.usePhotos !== false ? assets.photo(i) : null, art: ()=>assets.art ? assets.art() : null, mk: assets.mk, cache: assets.cache, fit: fl.fit === true} : FLYER_NO_ASSETS;
  ctx.save(); flyerCompose(ctx, W, H, ffract(p), f, A, L, FLYER_ARRANGE[fl.arrange] ? fl.arrange : 'stack', flyerShows(fl, L), (fl.moves || {})[flyerMoveSet(fl.layout, W, H)], boxes, flyerOpts(fl, L)); ctx.restore();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
}

/* ready-made looks: a visual (layers as in SCENE_DEFS, plus pal: gradient stops and g: globals) and a layout */
const FLYER_LOOKS = [
  {name:'Signal corruption', layout:'signal', loop:8, layers:[
    {vis:'streakTunnel', preset:0, ...{blend:0, key:0}, p:{lines:80, glow:.9, wiggle:.6, flowCycles:4, core:.24}, pal:['#ff0040', '#000000', '#00ffe0', '#000000', '#2f6bff', '#ff2d95'], g:{stopSoft:.2, palCycles:1}},
    {vis:'fxRgb', preset:3, blend:0, key:0}]},
  {name:'Hypno vortex', layout:'hypno', loop:8, layers:[
    {vis:'jaggedRings', preset:4, blend:0, key:0, p:{twist:1.6, spinCycles:1, fold:6, lobes:6, lobeIn:.1, rings:9, gamma:.75, jag:.18, jagFreq:36, flowCycles:-4, beats:0, duty:.5, ringShift:.25}, pal:['#ff4fa3', '#0a0a0a', '#5fffc8', '#ffffff'], g:{stopSoft:0}}]},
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
  {name:'Ferrofluid', layout:'ferro', loop:8, layers:[   // the crown's spikes pulse 8 times a loop, with the type's
    {vis:'ferrofluid', preset:0, blend:0, key:0, p:{rings:12, spikeH:.55, sharp:2, spread:.85, hVar:.15, kick:.8, beats:8, kickDecay:7, grow:.2, spin:0,
      tint:.04, reflect:.7, rim:.9, envPos:.1, envBright:1.4, strips:4, envSpin:1}, pal:['#05010a', '#3a0ca3', '#f72585', '#4cc9f0', '#ffffff'], g:{zoom:.85, elev:.15}}]},
  {name:'Cartoon mayhem', layout:'toon', loop:8, layers:[   // pixel-sorted streaks: tiles in long vertical runs, sliced by a glitch split
    {vis:'tiles', preset:0, blend:0, key:0, p:{cells:40, empty:.05, glowFrac:.2, flips:96, runLen:8, ringShare:0, outer:.5, inner:.05, dot:0, glow:.3, haze:.2, rough:.2},
      pal:['#ff2bd6', '#7a1cff', '#1a0628', '#00e5ff', '#d7ff1f', '#ff5a1f', '#ff2b6a'], g:{stopSoft:.1}},
    {vis:'fxRgb', preset:2, blend:0, key:0, p:{slices:.5, sliceRows:60}}]},
];
/* images: per headliner slot (logo0, photo0, logo1, ...), as data URLs. A show pack (show-pack.json beside the
   published page) supplies defaults; FLYER.images holds the viewer's own choices, '' meaning "none". */
const FLYER_SLOT = /^((logo|photo)[0-3]|art)$/;   // art: an illustration for the Illustrated look
const FLYER_PACK = {images: {}};
// off until a look is picked on the Flyer tab
const emptyFlyer = ()=>({on:false, look:0, layout:'signal', fields:Object.assign({}, FLYER_DEFAULT), images:{}, useLogos:true, usePhotos:true, fit:false, energy:1,
  arrange:'stack', show:{}, moves:{}, opts:{}});
let FLYER = emptyFlyer();   // opts: per look, the viewer's look options ({toon: {monsters: 4}}); arrange: a FLYER_ARRANGE key; show: the viewer's banner / badge / tagline choices over the look's defaults;
  // moves: per look and frame shape ('signal@tall'), the parts dragged on the preview, as {partKey: [dx, dy]} in fractions of the frame
function flyerImageUrl(slot){
  const own = FLYER.images[slot];
  const u = typeof own === 'string' ? own : FLYER_PACK.images[slot];
  return u && SAFE_IMAGE.test(u) ? u : null;
}
function parseFlyer(saved, legacy = false){
  const FLYER = emptyFlyer();
  if(saved && typeof saved === 'object'){
    FLYER.on = saved.on !== false;
    if(Object.hasOwn(FLYER_LAYOUTS, saved.layout)) FLYER.layout = saved.layout;
    if(saved.look >= 0 && saved.look < FLYER_LOOKS.length) FLYER.look = saved.look|0;
    for(const [k] of FLYER_FIELDS){ const v = (saved.fields || {})[k]; if(typeof v === 'string' && (!legacy || !(FLYER_OLD_DEFAULTS[k] || []).includes(v))) FLYER.fields[k] = v; }
    for(const [k, v] of Object.entries(saved.images || {})) if(FLYER_SLOT.test(k) && typeof v === 'string' && (v === '' || SAFE_IMAGE.test(v))) FLYER.images[k] = v;
    FLYER.useLogos = saved.useLogos !== false; FLYER.usePhotos = saved.usePhotos !== false; FLYER.fit = saved.fit === true;
    if([0, 1, 2].includes(saved.energy)) FLYER.energy = saved.energy;
    if(Object.prototype.hasOwnProperty.call(FLYER_ARRANGE, saved.arrange)) FLYER.arrange = saved.arrange;
    for(const [k] of FLYER_EXTRAS) if(saved.show && typeof saved.show[k] === 'boolean') FLYER.show[k] = saved.show[k];
    if(saved.moves && typeof saved.moves === 'object') for(const lay of Object.keys(FLYER_LAYOUTS)) for(const shape of ['tall', 'square', 'wide']){
      const set = lay + '@' + shape, src = saved.moves[set]; if(!src || typeof src !== 'object') continue;
      const out = {};
      for(const key of Object.keys(src)){ const m = flyerMoveOf(src, key); if(FLYER_PART_KEY.test(key) && m) out[key] = m.map(v => fclamp(v, -1, 1)); }
      if(Object.keys(out).length) FLYER.moves[set] = out;
    }
    if(saved.opts && typeof saved.opts === 'object') for(const [lay, L] of Object.entries(FLYER_LAYOUTS)){
      const src = saved.opts[lay], out = {}; if(!src || typeof src !== 'object') continue;
      for(const o of L.options || []){ const v = flyerOpt(o, src[o.key]); if(v !== undefined) out[o.key] = v; }
      if(Object.keys(out).length) FLYER.opts[lay] = out;
    }
  }
  return FLYER;
}
try{ FLYER = parseFlyer(JSON.parse(localStorage.getItem(FLYER_KEY) || 'null'), true);}catch(e){}
function saveFlyer(){ if(SETTINGS.autoProject) scheduleProject(); try{ localStorage.setItem(FLYER_KEY, JSON.stringify(FLYER)); return true; }catch(e){ storageWarning(); return false; } }
