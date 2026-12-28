/* Poster art: the faces, creatures and lettering on the hoardings of Neon crossing and Hoarding (02u-crossing.js), after the crowded
   city collages of Zabiwa. Nothing here is a picture file and none of it copies his characters: every poster is drawn with curves
   from a number, the "cast", so a new number is a new set of faces.

   One picture holds a colour in each corner of the red, green and blue cube: black, white and six inks,
     r red · g lime · b violet · m (red + blue) magenta · y (red + green) amber · l (green + blue) lavender
   and the shader puts the palette's own colours there (POSTER_LIB). A colour between two corners is a mix of those inks, so edges
   stay smooth, and tan is amber most of the way to white. That way posters follow the palette without being drawn again.
   Outside a cut-out the picture is clear black, which leaves no fringe round its black outline.

   Every poster has a second state (eyes shut, jaws closed) the shader can flick to. A poster is drawn on a 100 x 125 sheet, y down. */
const POSTER_KINDS = 16, POSTER_PX = 4096;
// where each picture is on the sheet, on a grid of 4096: [x, y, width, height]. A second state is a smaller copy: it is only seen for a blink
const POSTER_AT = {
  poster: (k, shut) => shut ? [k % 8*256, 2560 + (k >> 3)*320, 256, 320] : [k % 8*512, (k >> 3)*640, 512, 640],
  cut: (k, shut) => k ? (shut ? (k === 2 ? [256, 3840, 204.8, 256] : [2560 + (k > 2 ? k - 2 : 0)*512, 2560, 512, 640]) : [(k - 1)*1024, 1280, 1024, 1280]) : shut ? [0, 3840, 204.8, 256] : [2048, 2560, 512, 640],
  sign: k => [k*512, 3200, 512, 640]
};
const POSTER_NAMES = ['Face 1', 'Face 2', 'Face 3', 'Face 4', 'Face 5', 'Face 6', 'Face 7', 'Face 8', 'Eyeball beast', 'Grinning cat', 'Big mouth', 'Temple beast', 'Owl', 'Skull', 'One eye', 'Robot'];
const POSTER_CUTS = ['Smoke demon', 'Street beast', 'Watcher', 'Eyeball beast', 'Standing figure'];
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
    ell(x, y, rx, ry = rx, ink = '#fff', w = 1.3, turn = 0){ const d = new Path2D(); d.ellipse(x, y, Math.abs(rx), Math.abs(ry), turn, 0, 7); return P.fill(d, ink, w); },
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
const POSTER_GROUNDS = {
  rays(P, a, b){ P.fill('M0 0H100V125H0Z', a, 0); const x = P.span(30, 70), y = P.span(35, 75), t = P.rnd(), n = 14; for(let i = 0; i < n; i++){ const u = (i + t)/n*6.2832, v = u + 3.1416/n; P.fill(`M${x} ${y} L${x + 170*Math.cos(u)} ${y + 170*Math.sin(u)} L${x + 170*Math.cos(v)} ${y + 170*Math.sin(v)}Z`, b, 0); } },
  dots(P, a, b){ P.fill('M0 0H100V125H0Z', a, 0); for(let j = 0; j < 19; j++) for(let i = 0; i < 15; i++){ const r = 3.7*Math.max(0, 1 - j/17); if(r > .4) P.ell(i*7.4 + (j % 2)*3.7, 125 - j*6.4, r, r, b, 0); } },
  hearts(P, a, b){ P.fill('M0 0H100V125H0Z', a, 0); for(let i = 0; i < 17; i++){ const x = (i*37 + 9) % 100, y = (i*53 + 12) % 125; P.at(x, y, P.span(-.4, .4), 1, () => P.fill(P.heart(0, 0, P.span(3, 7)), b, 1)); } },
  drips(P, a, b){ P.fill('M0 0H100V125H0Z', a, 0); let d = 'M0 0H100V20'; for(let i = 9; i >= 0; i--){ const y = P.span(14, 74), x = i*10; d += ` V${y} C${x + 10} ${y + 7} ${x + 4} ${y + 7} ${x + 4} ${y} V${12 + (i % 3)*4} C${x + 4} ${8 + (i % 3)*4} ${x} ${8 + (i % 3)*4} ${x} ${12 + (i % 3)*4}`; } P.fill(d + 'Z', b, 1.2); },
  checks(P, a, b){ P.fill('M0 0H100V125H0Z', a, 0); P.at(50, 60, .5, 1, () => { for(let j = -9; j < 9; j++) for(let i = -9; i < 9; i++) if((i + j) & 1) P.fill(`M${i*11} ${j*11}h11v11h-11Z`, b, 0); }); },
  ring(P, a, b){ P.fill('M0 0H100V125H0Z', a, 0); for(let i = 5; i > 0; i--) P.ell(50, 52, i*14, i*14, i % 2 ? b : a, 0); },
  swirl(P, a, b){ P.fill('M0 0H100V125H0Z', a, 0); for(let k = 0; k < 7; k++){ let d = '', e = ''; for(let i = 0; i <= 40; i++){ const r = 3*Math.pow(1.105, i), t = k*.8976 + i*.1; d += (i ? 'L' : 'M') + `${50 + r*Math.cos(t)} ${50 + r*Math.sin(t)}`; e = `L${50 + r*Math.cos(t + .45)} ${50 + r*Math.sin(t + .45)}` + e; } P.fill(d + e + 'Z', b, 0); } },
};
// the creatures, each on its own middle (about -45 to 45)
const POSTER_BEASTS = {
  eyeball(P, shut, o = {}){
    const I = posterInk, body = P.fur(0, 4, 40, 42, 46, .13);
    if(o.legs) P.both(() => { P.fill('M12 38 C12 56 16 62 14 70 L4 78 H30 L26 62 L26 38Z', I('g', -.45), 1.6); for(let i = 0; i < 3; i++) P.fill(`M${5 + i*9} 73 q4 -4 8 2 l-4 9Z`, '#fff', 1.2); P.fill('M34 6 C54 10 56 30 48 44 L40 40 C46 28 42 20 32 18Z', I('g', -.2), 1.6); });
    P.both(() => P.fill('M18 -34 C20 -46 24 -52 22 -62 C32 -56 38 -42 33 -26Z', I('g', -.45), 1.5));
    P.fill(body, I('g'), 1.8);
    P.inside(body, () => { P.fill('M-60 60 V26 C-40 40 -20 20 0 34 C20 20 40 40 60 22 V60Z', I('b', -.35), 0); P.fill('M52 -50 V60 H26 C44 30 42 -10 22 -42Z', I('g', -.45), 0); for(let i = 0; i < 90; i++){ const x = P.span(-42, 42), y = P.span(-40, 44); P.line(`M${x} ${y} q1.4 2.4 .4 4.4`, 1.2, i % 4 ? I('g', -.7) : I('g', .75)); } });
    P.at(0, -9, 0, 1, () => { P.ell(0, 1, 26, 26, I('g', -.75), 0); if(shut){ P.ell(0, 0, 23, 23, I('g', -.3), 1.6); P.line('M-23 3 C-10 13 10 13 23 3', 2.4); } else P.glare(0, 0, 23, I('r'), {rays: I('y'), iris: .62, dx: P.span(-.18, .18), dy: .05}); });
    const m = shut ? 'M-34 24 C-14 34 14 34 34 24 C16 40 -16 40 -34 24Z' : 'M-35 20 C-14 30 14 30 35 20 C30 46 -30 46 -35 20Z';
    P.fill(m, I('m', -.7), 1.7); P.inside(m, () => { if(!shut) P.ell(3, 45, 16, 10, I('m', .1), 1); P.teeth(-34, 21, 34, 21, 6.5, 9, shut ? 7 : 11); if(!shut) P.teeth(-28, 38, 28, 38, 5, 8, 8, -1); }); P.line(m, 1.7);
  },
  cat(P, shut){
    const I = posterInk, d = 'M-38 -6 L-43 -48 L-17 -30 C-6 -34 6 -34 17 -30 L43 -48 L38 -6 C46 26 28 46 0 46 C-28 46 -46 26 -38 -6Z';
    P.fill(d, '#000', 5.5, I('m')); P.fill(d, '#000', 1); P.both(() => P.fill('M-35 -18 L-38 -39 L-24 -28Z', I('m'), 0));
    P.both(() => shut ? P.line('M-26 -4 C-22 -12 -12 -12 -8 -4', 3.2, I('g')) : (P.ell(-17, -7, 11, 10, I('g'), 0), P.ell(-17, -7, 7, 6.4, '#fff', 0), P.ell(-16, -6.5, 2.6, 5.4, '#000', 0)));
    const m = 'M-34 10 C-16 19 16 19 34 10 C30 38 -30 38 -34 10Z'; P.fill(m, '#fff', 2.4, I('g')); P.inside(m, () => { for(let i = -5; i < 6; i++) P.line(`M${i*6.2} 8 L${i*5.2} 38`, 1.3); P.line('M-40 20 C-16 28 16 28 40 20', 1.4); });
    P.brush([-26, -24, -14, -30, 10, -31, 24, -26], 2.6, I('b', .1), .5); P.brush([33, -10, 40, 6, 36, 28, 20, 38], 3, I('b'), .5); for(let i = 0; i < 5; i++) P.brush([-10 + i*5, -30, -9 + i*4.6, -26, -8 + i*4, -23, -6 + i*3.2, -19], 1.7, I('m'), .7); P.at(0, 50, 0, 1, () => { P.fill('M-24 -9 C-10 0 10 0 24 -9 L25 -2 C10 8 -10 8 -25 -2Z', I('r'), 1.5); P.ell(0, 5, 6, 6, I('y'), 1.5); P.line('M-4 5 h8 M0 6 v4', 1.3); }); P.fill('M-4 5 H4 L0 9Z', I('m'), 0); P.both(() => P.line('M-30 2 L-50 -2 M-31 6 L-51 9', 1.4, I('l')));
  },
  mouth(P, shut){
    const I = posterInk, body = P.fur(0, 0, 44, 46, 30, .1); P.fill(body, I('r'), 1.9); P.inside(body, () => { P.fill('M52 -60 V60 H20 C46 30 46 -20 24 -52Z', I('r', -.45), 0); P.line('M-34 -18 C-30 -32 -20 -38 -12 -40', 3, '#fff'); });
    for(const [x, y, r] of [[-19, -37, 13], [16, -40, 15], [37, -20, 8]]) P.glare(x, y, r, I('y'), {iris: shut ? .35 : .58, dx: P.span(-.25, .25), dy: .2});
    const m = shut ? 'M-37 -4 C-14 8 16 8 38 -6 C34 14 -30 18 -37 -4Z' : 'M-38 -10 C-16 -2 16 -2 38 -12 C40 34 20 44 0 44 C-22 44 -40 30 -38 -10Z';
    P.fill(m, '#000', 2); P.inside(m, () => { if(!shut){ P.fill('M-22 46 C-24 14 22 8 24 46Z', I('m', .15), 1.4); P.line('M1 24 V46', 1.3, I('m', -.5)); for(let i = 0; i < 9; i++) P.ell(P.span(-14, 15), P.span(26, 40), 1.1, .8, I('m', .7), 0); } P.teeth(-38, -9, 38, -11, 7, 9, shut ? 9 : 17); if(!shut) P.teeth(-32, 34, 32, 34, 12, 9, 13, -1); }); P.line(m, 2);
  },
  temple(P, shut){
    const I = posterInk; for(let r = 0; r < 2; r++) for(let i = 0; i < 17; i++){ const a = Math.PI*(.86 + 1.28*i/16), l = r ? 47 : 60, w = r ? 11 : 13, ca = Math.cos(a), sa = Math.sin(a); P.fill(P.lock(ca*24, sa*24, ca*l*.8 + sa*7, sa*l*.8 - ca*7, ca*l, sa*l, w), r ? I('b', .05) : '#000', 1.3); if(r) P.line(P.lock(ca*30, sa*30, ca*l*.7 + sa*5, sa*l*.7 - ca*5, ca*l*.86, sa*l*.86, 2), 1, I('r', .15)); }
    const d = 'M-34 -20 C-20 -34 20 -34 34 -20 C42 0 40 26 26 40 C12 48 -12 48 -26 40 C-40 26 -42 0 -34 -20Z'; P.fill(d, I('b'), 1.9); P.inside(d, () => { P.fill('M44 -40 V50 H14 C36 30 34 -10 20 -36Z', I('b', -.6), 0); P.both(() => { for(let i = 0; i < 4; i++) P.line(`M-40 ${10 + i*6} C-32 ${8 + i*6} -30 ${12 + i*6} -26 ${16 + i*5}`, 1.7, I('r')); }); });
    P.both(s => { P.fill('M-5 -17 C-12 -34 -30 -36 -38 -26 C-31 -27 -30 -22 -33 -18 C-24 -22 -14 -18 -9 -9Z', I('r', .1), 1.5); P.line('M-11 -18 C-17 -28 -27 -30 -32 -27 M-13 -14 C-18 -21 -24 -23 -29 -21', 1.4, '#fff'); if(shut) P.line('M-28 -4 C-22 3 -14 3 -9 -2', 2.6); });
    if(!shut) for(const s of [-1, 1]) P.glare(18*s, -5, 10.5, I('y'), {iris: .5, dx: .12*s*P.pick([-1, 1]), dy: .1});
    P.fill('M-13 9 C-18 0 -7 -4 0 2 C7 -4 18 0 13 9 C8 15 -8 15 -13 9Z', I('r', .1), 1.6); P.both(() => P.ell(-6, 8, 2.6, 1.7, '#000', 0));
    const m = shut ? 'M-31 17 C-14 24 14 24 31 17 C24 30 -24 30 -31 17Z' : 'M-32 15 C-14 23 14 23 32 15 C30 42 -30 42 -32 15Z'; P.fill(m, I('r', -.65), 1.8, '#000'); P.inside(m, () => { if(!shut) P.ell(0, 38, 15, 9, I('r', .3), 1.2); P.teeth(-31, 17, 31, 17, 4.5, 10, 7); if(!shut) P.teeth(-26, 34, 26, 34, 5, 9, 7, -1); }); P.line(m, 2.2, I('r')); P.line(m, 1);
    P.both(() => P.fill('M-30 33 C-34 22 -30 12 -25 6 C-19 16 -18 26 -21 34Z', '#fff', 1.4));
  },
  owl(P, shut){
    const I = posterInk, d = 'M-33 -28 L-39 -52 L-14 -38 H14 L39 -52 L33 -28 C46 8 36 44 0 48 C-36 44 -46 8 -33 -28Z'; P.fill(d, '#000', 5, I('r')); P.fill(d, '#000', 1);
    P.inside(d, () => { for(let j = 0; j < 5; j++) for(let i = -5; i < 6; i++) P.line(`M${i*9 + (j % 2)*4.5 - 4} ${18 + j*7} q4 6 8 0`, 1.6, I(j % 2 ? 'm' : 'b')); });
    for(const s of [-1, 1]){ P.ell(19*s, -10, 19, 19, I('y'), 1.4); P.ell(19*s, -10, 14, 14, '#fff', 1); if(shut) P.fill(`M${19*s - 19} -10 A19 19 0 0 1 ${19*s + 19} -10Z`, I('r'), 1.5); else P.ell(19*s, -10, 9.5, 9.5, I('r'), 1); P.ell(19*s, -10, 4.4, shut ? 1.4 : 4.4, '#000', 0); if(!shut) P.ell(19*s - 3, -14, 2, 2, '#fff', 0); }
    P.fill('M-34 -30 C-20 -32 -8 -24 0 -12 C8 -24 20 -32 34 -30 L38 -44 C22 -42 8 -36 0 -26 C-8 -36 -22 -42 -38 -44Z', I('b'), 1.5); P.brush([-32, -37, -20, -37, -8, -30, 0, -20], 1.7, '#fff', .6); P.fill('M-7 0 C-3 -5 3 -5 7 0 L0 15Z', I('r', .1), 1.4); P.brush([-4, 0, -3, 3, -2, 6, 0, 10], 1.3, '#fff', .5); P.both(() => { for(let i = 0; i < 3; i++) P.fill(`M${-20 + i*6} 45 c-4 6 -3 9 0 12 c3 -3 4 -7 3 -12Z`, I('y'), 1.3); });
  },
  skull(P, shut){
    const I = posterInk, d = 'M-38 -10 C-40 -52 40 -52 38 -10 C38 4 32 12 25 15 L24 34 C14 40 -14 40 -24 34 L-25 15 C-32 12 -38 4 -38 -10Z'; P.fill(d, '#fff', 2); P.inside(d, () => P.fill('M44 -50 V44 H12 C34 26 34 -20 18 -44Z', I('l'), 0)); P.line(d, 2);
    for(const s of [-1, 1]) if(shut){ P.line(`M${17*s - 9} -4 l18 0 M${17*s - 7} -11 l14 14 M${17*s + 7} -11 l-14 14`, 3.2); } else { P.fill(P.heart(17*s, -5, 11), I('r'), 1.8); P.line(`M${17*s - 7} -8 q0 -4 3 -5`, 1.8, '#fff'); }
    P.fill('M0 6 L-5 15 H5Z', '#000', 1); P.line('M-22 24 C-10 28 10 28 22 24', 1.6); for(let i = -3; i < 4; i++) P.line(`M${i*6.2} 19 V34`, 1.5);
    P.fill('M20 -44 L25 -26 L19 -22 L27 -10', null, 1.5); for(const [x, y, k, q] of [[-22, -40, 11, 'r'], [-5, -46, 13, 'm'], [13, -42, 10, 'r']]){ for(let i = 0; i < 5; i++) P.fill(P.lock(x - 8 + i*4, y + 5, x - 12 + i*6, y - 4, x - 15 + i*7.5, y + 10 - (i % 2)*3, 6), I('g', -.35), .9); for(let q2 = 0; q2 < 3; q2++) P.fill(P.star(x, y, k*(1 - q2*.27), k*(.74 - q2*.2), 7 - q2, q2*.5), I(q, q2*.2 - .2), 1.2); P.ell(x, y, 1.8, 1.8, I('y'), .8); } P.brush([-33, -10, -34, -24, -28, -33, -20, -36], 2.4, '#fff', .5); P.both(() => { for(const [x, y] of [[-40, 22], [-46, 30]]) P.fill(P.star(x, y, 5, 2, 4), I('y'), 1); });
  },
  eye(P, shut){
    const I = posterInk; for(let i = 0; i < 9; i++){ const a = -2.7 + i*.285, x = Math.cos(a), y = Math.sin(a); P.fill(P.lock(x*34, y*20 + 1, x*46 + 4*x, y*40 - 4, x*(57 + (i % 2)*5), y*52 - 6, 9), '#000', .6); }
    const d = 'M-46 4 C-28 -30 24 -34 47 -4 C30 32 -24 34 -46 4Z'; P.fill(d, shut ? I('m') : '#fff', 3.4); if(shut){ P.line('M-46 4 C-24 22 24 20 47 -4', 3.4); return; }
    P.inside(d, () => { P.fill('M-50 -40 H50 V-12 C20 -24 -20 -22 -50 6Z', I('l'), 0); P.ell(0, -1, 24, 24, I('r'), 2); P.fill(P.star(0, -1, 22, 15, 20), I('r', -.4), 0); P.ell(0, -1, 14, 14, I('y'), 1.2); P.ell(0, -1, 8, 8, '#000', 0); P.ell(-9, -11, 5, 5, '#fff', 0); P.ell(8, 8, 2.4, 2.4, '#fff', 0); for(const s of [-1, 1]) P.line(`M${46*s} 0 C${38*s} 2 ${36*s} -4 ${29*s} -2 M${40*s} 1 l${-6*s} 6`, .9, I('r')); }); P.line(d, 3.4);
  },
  robot(P, shut){
    const I = posterInk; P.line('M0 -40 V-54', 3); P.ell(0, -56, 5, 5, I('r'), 1.5); P.both(() => { P.fill('M-37 -16 H-46 V12 H-37Z', I('r'), 1.6); P.line('M-42 -10 V6', 1.4); });
    const d = 'M-38 -30 C-38 -38 -34 -41 -28 -41 H28 C34 -41 38 -38 38 -30 V28 C38 38 32 42 24 42 H-24 C-32 42 -38 38 -38 28Z'; P.fill(d, I('y'), 2); P.inside(d, () => { P.fill('M44 -44 V46 H18 C32 30 32 -30 24 -44Z', I('y', -.45), 0); P.line('M-31 -20 V-28 C-31 -33 -28 -34 -22 -34', 3, '#fff'); });
    P.fill('M-30 -22 C-30 -27 -27 -28 -23 -28 H23 C27 -28 30 -27 30 -22 V-2 C30 3 27 4 23 4 H-23 C-27 4 -30 3 -30 -2Z', '#000', 1.6);
    for(const s of [-1, 1]) if(shut) P.line(`M${14*s - 8} -12 h16`, 3.4, I('g')); else { P.ell(14*s, -12, 9, 9, I('g'), 0); P.ell(14*s, -12, 5.4, 5.4, '#fff', 0); P.ell(14*s, -12, 2.6, 2.6, '#000', 0); }
    P.fill('M-24 14 H24 V32 H-24Z', '#000', 1.6); for(let i = 0; i < 6; i++) P.fill(`M${-21 + i*7.4} ${shut ? 21 : 16} h5 v${shut ? 4 : 14} h-5Z`, i % 2 ? I('r') : '#fff', 0);
  },
};
const POSTER_CUT_ART = [
  function demon(P, shut){                                            // a horned head for the smoke to hang from
    const I = posterInk, G = I('g', -.34), D = I('g', -.68), L = I('l', .1); P.at(50, 64, 0, .92, () => {
      for(let r = 0; r < 2; r++) P.both(() => { for(let i = 0; i < 6; i++) P.fill(P.lock(-24, -12 + i*9, -40 - r*3, -14 + i*11, -53 + i*2.4 + r*7, -26 + i*16 + r*5, 12), r ? G : '#000', 1.3); });
      P.both(s => { const h = 'M-13 -27 C-19 -46 -38 -42 -41 -66 C-54 -46 -50 -20 -29 -15Z'; P.fill(h, '#fff', 2.1); P.inside(h, () => { P.fill(s > 0 ? 'M-41 -66 C-46 -44 -40 -28 -20 -20 L-26 -10 L-60 -20Z' : 'M-41 -66 C-34 -46 -22 -44 -14 -26 L0 -30 L-20 -70Z', L, 0); for(let i = 0; i < 9; i++) P.brush([-54 + i*3.4, -52 + i*4.6, -46 + i*3, -50 + i*4.4, -40 + i*2.8, -54 + i*4.4, -33 + i*2.4, -58 + i*4.4], 3, '#000', .5); }); });
      const d = 'M-32 -18 C-26 -34 -10 -31 0 -27 C10 -31 26 -34 32 -18 C38 -10 33 -2 36 6 C36 16 29 20 28 27 C25 42 13 53 0 56 C-13 53 -25 42 -28 27 C-29 20 -36 16 -36 6 C-33 -2 -38 -10 -32 -18Z'; P.fill(d, G, 2.2);
      P.inside(d, () => {
        P.fill('M44 -40 V60 H4 C26 36 30 8 27 -4 C24 -16 18 -24 6 -30Z', D, 0); P.fill('M44 -40 V60 H14 C32 36 36 12 33 -4Z', '#000', 0);
        P.both(s => { const q = s > 0 ? L : I('b'); P.brush([-31, 5, -22, -1, -18, 8, -24, 11], 1.7, q, .5); P.brush([-24, 11, -29, 12, -29, 7, -25, 7], 1.6, q, .5); P.brush([-3, -26, -14, -32, -18, -22, -10, -20], 1.7, q, .5); P.brush([-10, -20, -5, -20, -6, -25, -10, -24], 1.5, q, .5); P.brush([-32, -12, -27, -23, -18, -24, -11, -15], 2, q, .5); P.brush([-33, 13, -28, 17, -27, 22, -27, 30], 1.6, q, .5); for(let i = 0; i < 4; i++) P.ell(-30.5 + i*1.2, 17 + i*4.4, 1, 1, q, 0); });
        P.fill('M-6 -16 C-3 -10 -4 -2 -9 4 L9 4 C4 -2 3 -10 6 -16Z', D, 0); P.brush([-4, -14, -2, -6, -3, 0, -7, 4], 1.6, '#fff', .6);
      });
      P.glare(0, -20, 5.6, I('r'), {iris: .62}); P.ell(0, -20, 7.4, 7.4, null, 1.6);
      for(const s of [-1, 1]) if(shut) P.line(`M${17*s - 8} -5 q8 6 16 0`, 2.4, I('r')); else P.at(17*s, -5, .24*s, 1, () => { for(let i = 0; i < 3; i++) P.ell(0, 0, 12.6 - i*1.7, 9.8 - i*1.4, i === 1 ? I('y', .3) : I('r'), 1.2); P.glare(0, 0, 7.4, I('y'), {iris: .58, slit: 1}); });
      P.both(s => { P.fill('M-4 -9 C-12 -18 -26 -20 -34 -12 C-27 -14 -18 -12 -7 -3Z', s > 0 ? G : D, 1.6); P.brush([-7, -8, -14, -14, -22, -16, -29, -14], 1.5, s > 0 ? '#fff' : L, .6); });
      P.fill('M-11 10 C-15 2 -5 0 0 4 C5 0 15 2 11 10 C6 15 -6 15 -11 10Z', I('r', -.15), 1.6); P.brush([-10, 6, -8, 3, -5, 3, -2, 5], 1.3, '#fff', .5); P.both(() => P.ell(-5.4, 9.6, 2.4, 1.5, '#000', 0));
      const m = shut ? 'M-27 19 C-10 15 10 15 27 19 C16 31 -16 31 -27 19Z' : 'M-29 14 C-20 19 -10 15 0 15 C10 15 20 19 29 14 C28 34 15 49 0 50 C-15 49 -28 34 -29 14Z'; P.fill(m, '#000', 5.4); P.fill(m, '#000', 3.2, I('r'));
      P.inside(m, () => { if(!shut){ P.fill('M-12 52 C-14 32 -4 27 0 34 C5 26 15 30 12 52Z', I('r'), 1.3); P.brush([1, 35, 0, 40, 1, 45, 0, 50], 1.6, I('r', -.6), .5); P.brush([-8, 40, -8, 36, -6, 33, -3, 34], 1.5, '#fff', .5); } P.teeth(-28, 15, 28, 15, 1.4, 10, shut ? 7 : 15); if(!shut) P.teeth(-23, 40, 23, 40, 8, 9, 13, -1); }); P.both(() => P.fill('M-27 16 C-31 24 -29 31 -26 35 C-22 30 -20 24 -21 17Z', '#fff', 1.4));
      for(let r = 0; r < 2; r++) for(let i = 0; i < 9; i++) P.fill(P.lock(-18 + i*4.5, 46 - Math.abs(i - 4)*2.8 + r*3, -22 + i*5.4, 56, -17 + i*4.4 + P.span(-2, 2), 66 - Math.abs(i - 4)*2.4 - r*4, 6), (i + r) % 3 === 0 ? L : (i + r) % 2 ? '#000' : G, 1); });
  },
  function street(P, shut){                                           // a crouching thing with a painted mane, tusks and its claws on the road
    const I = posterInk; P.at(50, 62, 0, 1, () => {
      const R = I('r', .08), Y = I('y', .1), B = I('l', .05); let f = P.fur(0, -2, 33, 36, 27, .52, .12); P.fill(f, '#000', 5.4, I('b', .05)); P.fill(f, '#000', 1);
      for(let i = 0; i < 88; i++){ const a = P.span(-3.7, .56), r = P.span(20, 36), l = P.span(8, 15), ca = Math.cos(a), sa = Math.sin(a), t = a + .22; P.brush([ca*r, -2 + sa*r, ca*(r + l*.4), -2 + sa*(r + l*.4), Math.cos(t)*(r + l*.7), -2 + Math.sin(t)*(r + l*.7), Math.cos(t + .05)*(r + l), -2 + Math.sin(t + .05)*(r + l)], P.span(1, 2.4), i % 5 === 0 ? '#fff' : ca < -.1 ? (i % 2 ? B : I('b')) : i % 2 ? R : I('r', -.4), .9); }
      P.both(s => { const h = 'M14 -30 C17 -42 27 -44 28 -58 C38 -46 36 -30 25 -23Z'; P.fill(h, s > 0 ? R : B, 1.7); P.inside(h, () => { for(let i = 0; i < 6; i++) P.brush([15 + i*3, -34 - i*4, 20 + i*2.6, -32 - i*4, 26 + i*2, -34 - i*4, 34 + i, -38 - i*4], 1.7); }); });
      const face = 'M-30 -14 C-22 -26 22 -26 30 -14 C37 0 35 20 27 30 C14 39 -14 39 -27 30 C-35 20 -37 0 -30 -14Z'; P.fill(face, I('b', -.42), 1.8); P.inside(face, () => { P.fill('M40 -30 V44 H10 C28 28 30 -4 20 -24Z', '#000', 0); P.both(s => { for(let i = 0; i < 4; i++) P.brush([-34, 4 + i*5, -28, 2 + i*5, -24, 5 + i*5, -21, 10 + i*4], 1.6, s > 0 ? B : R, .5); }); });
      P.both(s => { P.fill('M-3 -9 C-9 -25 -24 -29 -35 -22 C-30 -21 -29 -18 -31 -14 C-22 -17 -13 -13 -8 -4Z', s > 0 ? R : I('r', -.2), 1.7); for(let i = 0; i < 3; i++) P.brush([-8 - i, -9 - i*3, -14 - i*2, -17 - i*2.4, -21 - i*2, -19 - i*2, -27 - i*2, -16.4 - i*2.4], 1.4, i % 2 ? Y : '#fff', .5); });
      for(const s of [-1, 1]) if(shut) P.brush([16*s - 9, -4, 16*s - 4, 3, 16*s + 4, 3, 16*s + 9, -4], 3, I('g')); else { P.ell(16*s, -3, 11.4, 10.4, Y, 1.5); P.glare(16*s, -3, 8.8, I('g'), {iris: .52, dx: s > 0 ? -.22 : .05, dy: .1}); }
      P.fill('M-12 11 C-18 2 -7 -3 0 2 C7 -3 18 2 12 11 C7 16 -7 16 -12 11Z', R, 1.7); P.both(() => P.ell(-6, 9.4, 2.7, 1.9, '#000', 0)); P.brush([-12, 6, -10, 2, -6, 2, -3, 4], 1.4, '#fff', .5);
      const m = shut ? 'M-29 18 C-12 24 12 24 29 18 C20 30 -20 30 -29 18Z' : 'M-30 16 C-14 22 14 22 30 16 C29 42 -29 42 -30 16Z'; P.fill(m, I('r', -.68), 4.8); P.fill(m, I('r', -.68), 2.6, R); P.inside(m, () => { if(!shut){ P.ell(2, 39, 14, 9, I('r', .22), 1.2); P.brush([-6, 35, -2, 32, 4, 32, 8, 34], 1.3, '#fff', .5); } P.teeth(-29, 17, 29, 17, 4.4, 11, shut ? 9 : 8); if(!shut) P.teeth(-25, 35, 25, 35, 4, 9, 8, -1); });
      P.both(s => { const t = 'M-28 33 C-34 22 -32 9 -25 1 C-20 11 -17 24 -19 34Z'; P.fill(t, '#fff', 1.6); P.inside(t, () => P.fill('M-17 0 V36 H-24 C-21 24 -21 12 -25 1Z', B, 0)); });
      P.both(s => { for(let i = 0; i < 4; i++){ const x = -46 + i*8.4, y = 47 + Math.abs(i - 1.4)*2; P.blob([[-32, 38, 5], [x, y, 4.6]], s > 0 ? I('b', -.1) : I('b', -.5), 1.4); P.fill(`M${x - 3.6} ${y - .6} C${x - 4.6} ${y + 8} ${x - 1} ${y + 13} ${x + 3} ${y + 15} C${x + 4.6} ${y + 9} ${x + 4.6} ${y + 3} ${x + 3.4} ${y - 1}Z`, i % 2 ? R : Y, 1.4); P.brush([x - 2, y + 1, x - 2.4, y + 6, x - .6, y + 9, x + 1.4, y + 12], 1.2, '#fff', .5); } });
    });
  },
  function watcher(P, shut){                                          // someone with their back to us: hair on end, a big turned-up collar, a ring on the jacket
    const I = posterInk; P.at(50, 60, 0, 1, () => {
      const j = 'M-55 68 C-56 38 -50 26 -36 20 C-26 16 -20 14 -14 13 H14 C20 14 26 16 36 20 C50 26 56 38 55 68Z'; P.fill(j, '#000', 5, I('r')); P.fill(j, '#000', 1);
      P.inside(j, () => {
        P.both(s => { P.fill('M34 68 C36 52 34 40 27 30 C36 34 41 48 41 68Z', I('r', -.1), 0); P.brush([30, 20, 42, 23, 50, 34, 51, 52], s > 0 ? 3 : 2, I('r'), .5); P.brush([44, 40, 41, 50, 44, 58, 42, 68], 1.8, I('b'), .5); P.brush([14, 22, 22, 30, 24, 46, 22, 68], 1.6, I('b', -.2), .5); });
        P.ell(0, 47, 18.5, 18.5, I('r'), 0); P.ell(0, 47, 14.6, 14.6, '#000', 0); for(let i = 0; i < 4; i++) P.at(0, 47, i*1.5708 + .5, 1, () => P.fill('M-3 -20 h6 v8 h-6Z', '#000', 0)); P.ell(0, 47, 10.6, 10.6, I('r'), 0); P.ell(0, 47, 7.6, 7.6, '#000', 0);
        shut ? P.line('M-6 47 q6 4 12 0', 2, I('r')) : (P.ell(0, 47, 5.4, 5.4, '#fff', 0), P.ell(0, 47, 2.4, 3.6, '#000', 0));
      });
      // hair, then the collar in front of its ends
      let h = ''; const n = 17; for(let i = 0; i < n; i++){ const a = -3.75 + i*(4.36/(n - 1)), b = a + .12, r = 35 + (i % 2 ? 7 : 0) + P.span(-3, 3), q = 25; h += (i ? 'L' : 'M') + `${Math.cos(a - .1)*q} ${-25 + Math.sin(a - .1)*q} Q${Math.cos(a)*r*.8} ${-25 + Math.sin(a)*r*.8} ${Math.cos(b + .1)*r} ${-25 + Math.sin(b + .1)*r} Q${Math.cos(b + .06)*r*.7} ${-25 + Math.sin(b + .06)*r*.7} ${Math.cos(a + .2)*q} ${-25 + Math.sin(a + .2)*q}`; }
      h += 'L27 -18 C29 -8 24 0 21 9 H-21 C-24 0 -29 -8 -27 -18Z'; P.both(s => { P.fill('M19 -20 C28 -27 32 -16 27 -9 C25 -5 21 -5 18 -8Z', I('b', -.4), 1.6); P.brush([21, -17, 27, -21, 28, -14, 24, -10], 1.2, I('r'), .5); }); P.fill(h, '#000', 3.6, I('r')); P.fill(h, '#000', .8);
      P.inside(h, () => { for(let i = 0; i < 26; i++){ const a = -3.4 + i*.142, r0 = P.span(6, 15), r1 = P.span(22, 35); P.brush([Math.cos(a)*r0, -25 + Math.sin(a)*r0, Math.cos(a)*r0*1.5, -25 + Math.sin(a)*r0*1.5, Math.cos(a + .1)*r1*.8, -25 + Math.sin(a + .1)*r1*.8, Math.cos(a + .16)*r1, -25 + Math.sin(a + .16)*r1], i % 4 ? 1.1 : 2, i % 4 ? I('b', -.25) : i < 9 ? I('l') : I('m'), .9); } });
      P.both(() => { P.ell(24, -4, 2, 2, null, 1.4); P.ell(24, -4, 2, 2, null, .7); });
      const k = 'M-37 22 C-42 13 -41 5 -35 -1 C-22 9 22 9 35 -1 C41 5 42 13 37 22 C18 30 -18 30 -37 21Z'; P.fill(k, I('r'), 2.4); P.inside(k, () => { P.fill('M44 -14 V32 H12 C26 24 31 8 27 -12Z', I('r', -.5), 0); P.brush([-34, 10, -36, 2, -34, -5, -30, -7], 2.2, I('r', .75), .5); P.brush([-32, 16, -14, 24, 14, 24, 32, 16], 2, '#000', .3); P.both(() => P.brush([14, -4, 17, 4, 18, 14, 16, 24], 1.3, '#000', .6)); }); P.line(k, 2.4);
    });
  },
  function beast(P, shut){ P.at(50, 56, 0, .82, () => POSTER_BEASTS.eyeball(P, shut, {legs: 1})); },
  function stand(P, shut){ figStand(P, shut, figPick(P)); }
];
// made-up characters: a few thick strokes on a small grid, with now and then a box, a hook or a pair of dots
function posterGlyph(P, x, y, s, ink, round){
  const {c} = P, q = v => (v - 1)*s*.34, A = [], n = 2 + Math.floor(P.rnd()*2.4);
  const kinds = [() => { const r = Math.floor(P.rnd()*3); return `M${q(0)} ${q(r)} H${q(2)}`; }, () => { const r = Math.floor(P.rnd()*3); return `M${q(r)} ${q(0)} V${q(2)}`; }, () => `M${q(2)} ${q(0)} L${q(P.rnd()*.8)} ${q(2)}`, () => `M${q(0)} ${q(0)} H${q(2)} C${q(2)} ${q(1.2)} ${q(1.4)} ${q(2)} ${q(.5)} ${q(2)}`,
    () => `M${q(.1)} ${q(.3)} l${s*.1} ${s*.14} M${q(1.2)} ${q(0)} l${s*.08} ${s*.14}`, () => `M${q(.2)} ${q(.2)} H${q(1.8)} V${q(1.8)} H${q(.2)}Z`, () => `M${q(0)} ${q(.4)} V${q(1.3)} C${q(0)} ${q(2.1)} ${q(1)} ${q(2.1)} ${q(2)} ${q(1.8)}`];
  for(let i = 0; i < n; i++) A.push(P.pick(kinds)()); c.save(); c.translate(x, y); c.lineCap = c.lineJoin = round ? 'round' : 'miter'; if(!round) c.lineCap = 'butt'; c.strokeStyle = ink; c.lineWidth = s*(round ? .2 : .17); c.stroke(new Path2D(A.join(' '))); c.restore();
}
// one poster, 0 to POSTER_KINDS - 1, on a 100 x 125 sheet
function drawPoster(c, kind, cast, shut){
  const P = posterPen(c, cast*131 + kind*17 + 3), I = posterInk, names = Object.keys(POSTER_BEASTS), g = P.pick(['rays', 'dots', 'hearts', 'drips', 'checks', 'ring', 'swirl']);
  const pairs = [[I('b'), I('l')], [I('r'), I('r', -.5)], [I('l'), I('b')], [I('g'), I('y')], [I('m'), I('r')], [I('y'), I('g')], [I('b', -.4), I('m')], ['#fff', I('l', .4)], ['#000', I('r')], ['#fff', I('r')]], two = P.pick(pairs);
  POSTER_GROUNDS[g](P, ...two);
  if(kind < 8){ const who = figPick(P), flip = P.rnd() < .4; P.at(flip ? 100 : 0, 0, 0, flip ? -1 : 1, () => FIG_POSTERS[kind](P, shut, who)); } else P.at(50, 64, P.span(-.14, .14), .9, () => POSTER_BEASTS[names[kind - 8]](P, shut));
  if(P.rnd() < .5){ const x = P.rnd() < .5 ? 11 : 89, ink = P.pick(['#fff', I('y'), I('g'), I('r')]); for(let i = 0; i < 4; i++) for(const [col, k] of [['#000', 1.9], [ink, 1]]){ const R = posterPen(c, cast*31 + kind*7 + i); R.c.save(); R.c.translate(x, 14 + i*16); if(k > 1) { R.c.shadowColor = '#000'; } posterGlyph(R, k > 1 ? .9 : 0, k > 1 ? 1.1 : 0, 15, col, true); R.c.restore(); } }
}
function drawPosterCut(c, kind, cast, shut){ POSTER_CUT_ART[kind](posterPen(c, cast*77 + kind*13 + 5), shut); }
// lettering: five tall signs in the first cells and four wide ones in each of the rest
function drawPosterSigns(c, cell, cast){
  const P = posterPen(c, cast*57 + cell*29 + 11), I = posterInk, inks = ['r', 'g', 'b', 'm', 'y', 'l'];
  const board = (x, y, w, h, tall) => {
    const a = P.pick(inks), dark = P.rnd() < .5, ground = dark ? '#000' : P.pick([I(a), '#fff', I(a)]), text = dark ? I(a, .12) : ground === '#fff' ? I(a === 'l' || a === 'y' ? 'r' : a) : P.pick(['#fff', '#000', '#fff']), n = Math.max(2, Math.round((tall ? h : w)/(tall ? w : h)*1.02)), round = P.rnd() < .6;
    P.fill(`M${x} ${y}h${w}v${h}h${-w}Z`, ground, 0); P.fill(`M${x + 1.2} ${y + 1.2}h${w - 2.4}v${h - 2.4}h${2.4 - w}Z`, null, 1, dark ? text : '#000');
    const lean = tall ? 0 : P.span(-.12, .12), fancy = P.rnd() < .55, back = fancy ? I(P.pick(inks.filter(k => k !== a)), dark ? -.1 : 0) : null, seed = Math.floor(P.rnd()*9999);
    for(const pass of fancy ? [2, 1, 0] : [0]) for(let i = 0; i < n; i++){                // the same characters three times: a thick back, its shadow, the face
      const Q = posterPen(c, seed + i*31), s = Math.min(tall ? w : h, (tall ? h : w)/n)*(fancy ? .78 : .86); c.save(); c.translate((tall ? x + w/2 : x + w*(i + .5)/n) + pass*.7, (tall ? y + h*(i + .5)/n : y + h/2) + pass*.8); c.rotate(lean); c.transform(1, 0, tall ? 0 : -.16, 1, 0, 0); posterGlyph(Q, 0, 0, s, pass ? (pass > 1 ? back : ground === '#000' ? back : '#000') : text, round); c.restore();
    }
  };
  if(cell < 4) for(let i = 0; i < 4; i++) board(i*25, 0, 25, 125, true); else for(let i = 0; i < 5; i++) board(0, i*25, 100, 25, false);
}
function posterSheet(cast, size = POSTER_PX){
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d'), k = size/POSTER_PX;
  const put = ([x, y, w, h], f) => { c.save(); c.beginPath(); c.rect(x*k, y*k, w*k, h*k); c.clip(); c.translate(x*k, y*k); c.scale(w*k/100, h*k/125); f(); c.restore(); };
  for(const shut of [false, true]){ for(let i = 0; i < POSTER_KINDS; i++) put(POSTER_AT.poster(i, shut), () => drawPoster(c, i, cast, shut)); for(let i = 0; i < POSTER_CUTS.length; i++) put(POSTER_AT.cut(i, shut), () => drawPosterCut(c, i, cast, shut)); }
  for(let i = 0; i < 8; i++) put(POSTER_AT.sign(i), () => drawPosterSigns(c, i, cast)); return cv;
}
