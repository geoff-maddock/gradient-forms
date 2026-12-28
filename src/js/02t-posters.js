/* Poster art: the pictures and lettering on the hoardings of Neon crossing and Hoarding (02u-crossing.js), after the crowded city
   collages of Zabiwa: sleek, half-machine people, creatures that are part insect and part instrument, and signs in letters nobody
   can read. Nothing here is a picture file and none of it copies his characters: every poster is drawn with curves from a number, the
   "cast", so a new number is a new set. The people are in 02t2-figures.js, the machines and creatures in 02t3-machines.js.

   One picture holds a colour in each corner of the red, green and blue cube: black, white and six inks,
     r red · g lime · b violet · m (red + blue) magenta · y (red + green) amber · l (green + blue) lavender
   and the shader puts the palette's own colours there (POSTER_LIB). A colour between two corners is a mix of those inks, so edges
   stay smooth, and a run from black through one or two inks to white looks like airbrushed metal. That way posters follow the palette without being drawn again.
   Outside a cut-out the picture is clear black, which leaves no fringe round its black outline.

   Every poster has a second state (eyes shut, jaws closed) the shader can flick to. A poster is drawn on a 100 x 125 sheet, y down. */
const POSTER_KINDS = 24, POSTER_PX = 4096, POSTER_TALL = 4800;
// where each picture is on the sheet, on a grid of 4096 x 4800: [x, y, width, height]. A second state is a smaller copy: it is only seen for a blink
const POSTER_AT = {
  poster: (k, shut) => !shut ? [k % 8*512, (k >> 3)*640, 512, 640] : k < 16 ? [k*256, 4480, 256, 320] : [3072 + k % 4*256, 3840 + (k - 16 >> 2)*320, 256, 320],
  cut: (k, shut) => shut ? [512 + k*512, 3840, 512, 640] : k ? [(k - 1)*1024, 1920, 1024, 1280] : [0, 3840, 512, 640],
  sign: k => [k*512, 3200, 512, 640]
};
const POSTER_NAMES = ['Halo', 'Visor', 'Two eyes', 'Profile', 'Blade flower', 'Half machine', 'Long fingers', 'Standing figure', 'Wheel of eyes', 'Porcelain mask', 'Mantis', 'Machine snake', 'Long skull', 'Tall eye', 'Plated demon', 'Bell', 'Face to face', 'Hood', 'Winged', 'Helmet', 'Many arms', 'Spine', 'Blindfold', 'Three faces'];
const POSTER_CUTS = ['Plated demon', 'Mantis', 'Watcher', 'Wheel of eyes', 'Standing figure'];
const posterInk = (k, t = 0) => {   // an ink by letter, t of the way to white (or, under 0, to black)
  const c = {k:[0,0,0], w:[1,1,1], r:[1,0,0], g:[0,1,0], b:[0,0,1], m:[1,0,1], y:[1,1,0], l:[0,1,1]}[k];
  return 'rgb(' + c.map(v => Math.round(255*(t < 0 ? v*(1 + t) : v + (1 - v)*t))).join() + ')';
};
function posterPen(c, seed){
  let n = seed*7919 + 17; const rnd = () => { n = (n*1103515245 + 12345) % 2147483648; return (n >> 8)/8388608; };   // the same poster for the same number
  for(let i = 0; i < 4; i++) rnd();
  const P = {c, rnd, pick: a => a[Math.floor(rnd()*a.length)], span: (a, b) => a + rnd()*(b - a),
    path: d => d instanceof Path2D ? d : new Path2D(d),
    // a filled shape with an ink line round it
    fill(d, ink, w = 1.3, line = '#000'){ d = P.path(d); if(ink){ c.fillStyle = ink; c.fill(d); } if(w){ c.strokeStyle = line; c.lineWidth = w; c.stroke(d); } return d; },
    line(d, w = 1.3, ink = '#000'){ d = P.path(d); c.strokeStyle = ink; c.lineWidth = w; c.stroke(d); return d; },
    ell(x, y, rx, ry = rx, ink = '#fff', w = 1.3, line = '#000', turn = 0){ const d = new Path2D(); d.ellipse(x, y, Math.abs(rx), Math.abs(ry), turn, 0, 7); return P.fill(d, ink, w, line); },
    inside(d, f){ c.save(); c.clip(P.path(d)); f(); c.restore(); },
    // a stroke that swells and thins along a cubic: [x0, y0, ... x3, y3]. thin: how much of it tapers (1: from the middle out, 0: hardly)
    brush(b, w, ink = '#000', thin = .7){ const L = [], R = [], n = 16; for(let i = 0; i <= n; i++){ const t = i/n, u = 1 - t, q = k => u*u*u*b[k] + 3*u*u*t*b[k + 2] + 3*u*t*t*b[k + 4] + t*t*t*b[k + 6], g = k => 3*u*u*(b[k + 2] - b[k]) + 6*u*t*(b[k + 4] - b[k + 2]) + 3*t*t*(b[k + 6] - b[k + 4]), dx = g(0), dy = g(1), l = Math.hypot(dx, dy) || 1, h = w/2*Math.pow(Math.max(0, Math.sin(Math.PI*t)), thin), x = q(0), y = q(1); L.push(`${x - dy/l*h} ${y + dx/l*h}`); R.unshift(`${x + dy/l*h} ${y - dx/l*h}`); } P.fill('M' + L.concat(R).join('L') + 'Z', ink, 0); },
    // a limb: circles [x, y, r] and what lies between them, as one shape with one line round it. rim: a second line outside
    blob(a, ink, w = 1.3, rim){ const d = new Path2D(); a.forEach(([x, y, r], i) => { d.moveTo(x + r, y); d.arc(x, y, r, 0, 6.2832); if(!i) return; const [X, Y, Q] = a[i - 1], g = Math.atan2(y - Y, x - X), k = Math.acos(Math.max(-1, Math.min(1, (Q - r)/(Math.hypot(x - X, y - Y) || 1)))); d.moveTo(X + Q*Math.cos(g - k), Y + Q*Math.sin(g - k)); d.lineTo(x + r*Math.cos(g - k), y + r*Math.sin(g - k)); d.lineTo(x + r*Math.cos(g + k), y + r*Math.sin(g + k)); d.lineTo(X + Q*Math.cos(g + k), Y + Q*Math.sin(g + k)); d.closePath(); }); if(w){ if(rim){ c.strokeStyle = rim; c.lineWidth = w*4; c.stroke(d); } c.strokeStyle = '#000'; c.lineWidth = w*2; c.stroke(d); } c.fillStyle = ink; c.fill(d); return d; },
    at(x, y, turn, sx, f, sy = Math.abs(sx)){ c.save(); c.translate(x, y); c.rotate(turn); c.scale(sx, sy); f(); c.restore(); },
    both(f){ f(1); c.save(); c.scale(-1, 1); f(-1); c.restore(); },
    // a strand that starts w wide and ends in a point
    lock(x0, y0, x1, y1, x2, y2, w){ const dx = x2 - x0, dy = y2 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy/l*w/2, ny = dx/l*w/2; return `M${x0 - nx} ${y0 - ny} Q${x1 - nx} ${y1 - ny} ${x2} ${y2} Q${x1 + nx} ${y1 + ny} ${x0 + nx} ${y0 + ny}Z`; },
    // a ring of spikes or fur round an oval
    fur(x, y, rx, ry, count, deep, lean = .3){ let d = ''; for(let i = 0; i < count; i++){ const a = i/count*6.2832, b = (i + 1)/count*6.2832, m = a + (b - a)*(.5 + lean), k = 1 + deep*(.5 + rnd()*.8); d += (i ? 'L' : 'M') + `${x + Math.cos(a)*rx} ${y + Math.sin(a)*ry} L${x + Math.cos(m)*rx*k} ${y + Math.sin(m)*ry*k}`; } return d + 'Z'; },
    star(x, y, r, inner, points, turn = 0){ let d = ''; for(let i = 0; i < points*2; i++){ const a = turn + i*Math.PI/points - Math.PI/2, k = i % 2 ? inner : r; d += (i ? 'L' : 'M') + `${x + Math.cos(a)*k} ${y + Math.sin(a)*k}`; } return d + 'Z'; },
    heart: (x, y, s) => `M${x} ${y + s} C${x - s*1.5} ${y - s*.1} ${x - s*.9} ${y - s*1.1} ${x} ${y - s*.35} C${x + s*.9} ${y - s*1.1} ${x + s*1.5} ${y - s*.1} ${x} ${y + s}Z`,
    // a row of teeth between two corners along a curve, pointing down (up: -1)
    teeth(x0, y0, x1, y1, sag, count, long, up = 1, ink = '#fff', w = .9){ const q = t => [x0 + (x1 - x0)*t, y0 + (y1 - y0)*t + sag*4*t*(1 - t)]; for(let i = 0; i < count; i++){ const a = q(i/count), b = q((i + 1)/count), m = (i + .5)/count, l = long*(.7 + .5*rnd())*(Math.abs(m - .5) > .22 && Math.abs(m - .5) < .36 ? 1.45 : 1)*(.55 + 1.8*m*(1 - m)); P.fill(`M${a[0]} ${a[1]} Q${a[0] + .5} ${a[1] + up*l*.7} ${(a[0] + b[0])/2} ${(a[1] + b[1])/2 + up*l} Q${b[0] - .5} ${b[1] + up*l*.7} ${b[0]} ${b[1]}Z`, ink, w); } },
    // a wide staring eye
    glare(x, y, r, iris, o = {}){
      P.ell(x, y, r, r*(o.tall || 1), '#fff', o.w ?? 1.4); const d = new Path2D(); d.ellipse(x, y, r, r*(o.tall || 1), 0, 0, 7);
      P.inside(d, () => { c.fillStyle = posterInk('l', .35); c.beginPath(); c.ellipse(x, y - r*.95, r*1.3, r*.8, 0, 0, 7); c.fill();
        const ix = x + (o.dx || 0)*r, iy = y + (o.dy || 0)*r, k = r*(o.iris || .6); P.ell(ix, iy, k, k, iris, r*.06);
        if(o.rays) P.fill(P.star(ix, iy, k*.92, k*.6, 14), o.rays, 0);
        P.ell(ix, iy, k*.45, k*(o.slit ? .85 : .45)*1, '#000', 0); P.ell(ix - k*.35, iy - k*.42, k*.2, k*.2, '#fff', 0); P.ell(ix + k*.3, iy + k*.4, k*.1, k*.1, '#fff', 0); });
      P.ell(x, y, r, r*(o.tall || 1), null, o.w ?? 1.4);
    }};
  c.lineJoin = c.lineCap = 'round'; return P;
}
// behind the people: mostly dark, drawn with a ruler. r, q: two runs of ink
const POSTER_GROUNDS = {
  beams(P, r, q){ P.fill('M0 0H100V125H0Z', figRun(P, 0, 0, 0, 125, r, [[0, .03], [.6, .3], [1, .62]]), 0); const x = P.span(35, 65), y = P.span(40, 70); for(let i = 0; i < 72; i++) P.at(x, y, i*.08727, 1, () => P.fill(`M0 0 L${i % 6 ? -.35 : -3.4} -150 H${i % 6 ? .35 : 3.4}Z`, i % 6 ? posterTone(q, .5) : figRun(P, 0, 0, 0, -120, q, [[0, .02], [.5, .3], [1, .7]]), 0)); },
  sun(P, r, q){ P.fill('M0 0H100V125H0Z', figRun(P, 0, 0, 0, 125, r, [[0, .02], [.55, .2], [1, .5]]), 0); const x = P.span(30, 70), y = P.span(30, 50); P.ell(x, y, 40, 40, figRun(P, 0, y - 40, 0, y + 40, q, [[0, .96], [.5, .6], [1, .25]]), 0); for(let i = 0; i < 13; i++) P.fill(`M0 ${y - 4 + i*3.6} H100 v${.3 + i*.26} H0Z`, posterTone(r, .12 + i*.01), 0); },
  orbit(P, r, q){ P.fill('M0 0H100V125H0Z', P.pick(['#000', figRun(P, 0, 0, 100, 125, r, [[0, .02], [1, .45]])]), 0); const x = P.span(30, 70), y = P.span(35, 65); for(let i = 1; i < 12; i++) P.ell(x, y, i*8.4, i*8.4, null, i % 4 ? .35 : 1.4, posterTone(q, i % 4 ? .6 : .4)); for(let i = 0; i < 9; i++){ const a = P.span(0, 6.28), k = P.pick([2, 4, 5, 7, 8])*8.4, z = P.span(1, 4.6); P.ell(x + Math.cos(a)*k, y + Math.sin(a)*k, z, z, figOrb(P, x + Math.cos(a)*k, y + Math.sin(a)*k, z, q), .3); } },
  grid(P, r, q){ P.fill('M0 0H100V125H0Z', figRun(P, 0, 0, 0, 125, r, [[0, .02], [.55, .4], [.6, .75], [.61, .03], [1, .08]]), 0); for(let i = -14; i < 15; i++) P.line(`M${50 + i*4} 76 L${50 + i*26} 126`, .4, posterTone(q, .55)); for(let i = 0; i < 9; i++) P.line(`M0 ${76 + i*i*.8} H100`, .4, posterTone(q, .55)); for(let i = 0; i < 40; i++) P.ell(P.span(0, 100), P.span(0, 66), P.span(.15, .5), undefined, '#fff', 0); },
  waves(P, r, q){ P.fill('M0 0H100V125H0Z', posterTone(r, .04), 0); const a = P.span(0, 6), b = P.span(.05, .09); for(let j = 0; j < 34; j++){ let d = ''; for(let i = 0; i <= 25; i++){ const x = i*4, h = 13*Math.exp(-Math.pow((x - 50)/34, 2))*(Math.sin(x*b*2 + j*.42 + a) + .6*Math.sin(x*.21 - j*.3)); d += (i ? 'L' : 'M') + `${x} ${j*4 + h}`; } P.line(d, .3 + .9*(j % 5 === 0), posterTone(q, .25 + .5*(j/34))); } },
  gate(P, r, q){ P.fill('M0 0H100V125H0Z', figRun(P, 0, 125, 0, 0, r, [[0, .02], [1, .5]]), 0); for(let i = 9; i > 0; i--) P.at(50, 66, 0, i/6, () => P.fill('M0 -62 L26 -34 V52 H-26 V-34Z', i % 2 ? '#000' : figRun(P, -26, -40, 26, 40, q, RUN_METAL), .4)); },
};
/* made-up characters, cut like machine parts: straight strokes with slanted ends, a hair line here and there, rings and thorns.
   s: how tall. thin: drawn with fine lines and long thorns in place of blocks */
function posterGlyph(P, x, y, s, ink, thin){
  const {rnd} = P, t = thin ? .055 : .125, q = [-.36, 0, .36], bar = (i, a = -.45, b = .45, w = t) => `M${a} ${q[i] - w/2} H${b - w*.5} L${b} ${q[i] + w/2} H${a + w*.5}Z`, stem = (i, a = -.5, b = .5, w = t) => `M${q[i] - w/2} ${a + w*.6} L${q[i] + w/2} ${a} V${b - w*.6} L${q[i] - w/2} ${b}Z`;
  const kinds = [() => bar(0), () => bar(2), () => bar(1, -.45, .2), () => stem(0), () => stem(2), () => stem(1), () => stem(2, -.1, .72), () => `M.42 -.5 L${.42 - t*1.4} -.5 L-.44 .5 H${-.44 + t*1.4}Z`, () => bar(1, -.5, .5, .035) + stem(1, -.74, .3, .05), () => { const r = .3, w = t*.8; return `M${r} 0 A${r} ${r} 0 1 1 ${-r} 0 A${r} ${r} 0 1 1 ${r} 0Z M${r - w} 0 A${r - w} ${r - w} 0 1 0 ${w - r} 0 A${r - w} ${r - w} 0 1 0 ${r - w} 0Z`; }, () => `M-.46 .1 L.1 .06 L.5 -.3 L.14 .2 L-.46 .22Z`, () => `M-.1 -.2 L0 -.8 L.1 -.2 L.06 .5 H-.06Z`];
  const used = new Set(), middle = [2, 5, 7, 8, 10, 11]; let d = '';   // a ring is never crossed: a cross in a circle is a real symbol, and not one to hang up
  for(let i = 0; i < 3 + Math.floor(rnd()*1.8); i++){ const k = Math.floor(rnd()*kinds.length); if(used.has(k) || (k === 9 ? middle.some(m => used.has(m)) : middle.includes(k) && used.has(9))) continue; used.add(k); d += kinds[k](); } P.at(x, y, 0, s*.92, () => P.fill(d, ink, 0));
}
// what a printer would add: corner ticks, a bar code, a column of characters, small print
function posterPrint(P, ink){
  const w = P.rnd() < .5 ? 7 : 93, n = 3 + Math.floor(P.rnd()*3); for(let i = 0; i < n; i++) posterGlyph(P, w, 14 + i*11, 9, ink, P.rnd() < .3); for(const [x, y, a, b] of [[4, 4, 1, 1], [96, 4, -1, 1], [4, 121, 1, -1], [96, 121, -1, -1]]) P.line(`M${x + a*5} ${y} H${x} V${y + b*5}`, .5, ink);
  const bx = 100 - w; let x = 0; P.fill(`M${bx - 6} 109 h12 v9 h-12Z`, '#000', .3, ink); while(x < 10){ const k = P.pick([.3, .5, .9]); P.fill(`M${bx - 5 + x} 110 h${k} v5.4 h${-k}Z`, ink, 0); x += k + P.pick([.4, .7]); } for(let i = 0; i < 2; i++) P.line(`M${bx - 5} ${116.2 + i*.9} h${P.span(5, 10)}`, .35, ink);
}
// one poster, 0 to POSTER_KINDS - 1, on a 100 x 125 sheet
function drawPoster(c, kind, cast, shut){
  const P = posterPen(c, cast*131 + kind*17 + 3), who = figPick(P), ramps = Object.keys(POSTER_RAMPS), r = P.pick(ramps.filter(k => k !== who.hair && k !== who.metal)), q = P.pick(ramps.filter(k => k !== r));
  POSTER_GROUNDS[P.pick(Object.keys(POSTER_GROUNDS))](P, r, q);
  if(kind < 8 || kind > 15){ const flip = P.rnd() < .4; P.at(flip ? 100 : 0, 0, 0, flip ? -1 : 1, () => (kind < 8 ? FIG_POSTERS[kind] : FIG_MORE[kind - 16])(P, shut, who)); } else P.at(50, 63, P.span(-.08, .08), kind === 8 || kind === 11 ? 1.05 : .92, () => Object.values(POSTER_BEASTS)[kind - 8](P, shut, who));
  posterPrint(posterPen(c, cast*31 + kind*7), P.pick(['#fff', who.trim, '#fff']));
}
function drawPosterCut(c, kind, cast, shut){ POSTER_CUT_ART[kind](posterPen(c, cast*77 + kind*13 + 5), shut); }
// lettering: four tall signs in each of the first cells and five wide ones in each of the rest. Every other tall one is bare letters on black, for walls
function drawPosterSigns(c, cell, cast){
  const P = posterPen(c, cast*57 + cell*29 + 11), I = posterInk, inks = ['r', 'g', 'b', 'm', 'y', 'l'], ramps = Object.keys(POSTER_RAMPS);
  const board = (x, y, w, h, tall, bare) => {
    const a = P.pick(inks), r = P.pick(ramps), n = Math.max(2, Math.round((tall ? h : w)/(tall ? w : h)*1.06)), way = bare ? 0 : P.pick([0, 0, 0, 1, 1, 2]), k = Math.min(tall ? w : h, (tall ? h : w)/n)*.74, thin = P.rnd() < .3, at = (i, f) => P.at(tall ? x + w/2 : x + w*(i + .5)/n, tall ? y + h*(i + .5)/n : y + h/2, 0, 1, f), seed = Math.floor(P.rnd()*9999), text = f => { for(let i = 0; i < n; i++) at(i, () => f(posterPen(c, seed + i*31), i)); }, edge = I(a, a === 'b' ? .15 : 0);
    P.fill(`M${x} ${y}h${w}v${h}h${-w}Z`, way === 1 ? figRun(P, x, y, x + w, y + h, r, [[0, .3], [.5, .62], [1, .4]]) : way === 2 ? '#fff' : '#000', 0);
    if(!bare){ P.fill(`M${x + 1} ${y + 1}h${w - 2}v${h - 2}h${2 - w}Z`, null, .5, way ? '#000' : edge); for(let i = 0; i < 9; i++){ const t = (i + .5)/9; tall ? P.line(`M${x + 1} ${y + h*t} h1.6`, .4, way ? '#000' : edge) : P.line(`M${x + w*t} ${y + 1} v1.6`, .4, way ? '#000' : edge); } }
    if(way) return text(Q => { posterGlyph(Q, 0, 0, k, '#000', thin); });
    if(!thin) text(Q => posterGlyph(Q, .9, 1, k, I(a, a === 'b' ? 0 : -.35), thin)); text(Q => posterGlyph(Q, 0, 0, k, P.rnd() < 2 && !bare ? '#fff' : figRun(P, -k/2, -k/2, k/2, k/2, r, [[0, .55], [.5, .98], [1, .6]]), thin));
  };
  if(cell < 4) for(let i = 0; i < 4; i++) board(i*25, 0, 25, 125, true, i % 2 === 0); else for(let i = 0; i < 5; i++) board(0, i*25, 100, 25, false);
}
function posterSheet(cast, size = POSTER_PX){
  const cv = document.createElement('canvas'); cv.width = size; cv.height = Math.round(size*POSTER_TALL/POSTER_PX); const c = cv.getContext('2d'), k = size/POSTER_PX;
  const put = ([x, y, w, h], f) => { c.save(); c.beginPath(); c.rect(x*k, y*k, w*k, h*k); c.clip(); c.translate(x*k, y*k); c.scale(w*k/100, h*k/125); f(); c.restore(); };
  for(const shut of [false, true]){ for(let i = 0; i < POSTER_KINDS; i++) put(POSTER_AT.poster(i, shut), () => drawPoster(c, i, cast, shut)); for(let i = 0; i < POSTER_CUTS.length; i++) put(POSTER_AT.cut(i, shut), () => drawPosterCut(c, i, cast, shut)); }
  for(let i = 0; i < 8; i++) put(POSTER_AT.sign(i), () => drawPosterSigns(c, i, cast)); return cv;
}
