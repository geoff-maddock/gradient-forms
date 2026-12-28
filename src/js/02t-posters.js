/* Poster art: the faces, creatures and lettering on the hoardings of Neon crossing and Hoarding (02u-crossing.js), after the crowded
   city collages of Zabiwa. Nothing here is a picture file and none of it copies his characters: every poster is drawn with curves
   from a number, the "cast", so a new number is a new set of faces.

   One picture holds a colour in each corner of the red, green and blue cube: black, white and six inks,
     r red · g lime · b violet · m (red + blue) magenta · y (red + green) amber · l (green + blue) lavender
   and the shader puts the palette's own colours there (POSTER_LIB). A colour between two corners is a mix of those inks, so edges
   stay smooth, and tan is amber most of the way to white. That way posters follow the palette without being drawn again.
   Outside a cut-out the picture is clear black, which leaves no fringe round its black outline.

   Every poster has a second state (eyes shut, jaws closed) the shader can flick to. A poster is drawn on a 100 x 125 sheet, y down. */
const POSTER_W = 384, POSTER_H = 480, POSTER_COLS = 8, POSTER_ROWS = 6, POSTER_KINDS = 16;   // rows: two of posters, the same two again in their second state, cut-outs, lettering
const POSTER_NAMES = ['Face 1', 'Face 2', 'Face 3', 'Face 4', 'Face 5', 'Face 6', 'Face 7', 'Face 8', 'Eyeball beast', 'Grinning cat', 'Big mouth', 'Temple beast', 'Owl', 'Skull', 'One eye', 'Robot'];
const POSTER_CUTS = ['Smoke demon', 'Street beast', 'Watcher', 'Eyeball beast'];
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
// a head and shoulders, by number. shut: the second state
function posterFace(P, shut, o = {}){
  const {c, pick, span} = P, I = posterInk;
  const skin = pick([['#fff', I('l', .45)], ['#fff', I('m', .55)], [I('y', .62), I('y', .1)], [I('y', .38), I('y', -.35)], [I('g', .5), I('g', -.25)], [I('l', .55), I('b', .35)]]);
  const hair = pick(['r', 'k', 'g', 'y', 'm', 'w', 'b', 'k']), H = hair === 'k' ? '#000' : I(hair, hair === 'w' ? 0 : .04), dim = hair === 'k' ? I('b', -.55) : hair === 'w' ? I('l', .3) : I(hair, -.5), lit = hair === 'k' ? I(pick(['b', 'm', 'r']), .1) : hair === 'w' ? I('l', .7) : I(hair, .7);
  const iris = pick(['r', 'm', 'y', 'g', 'b']), coat = pick(['k', 'k', 'r', 'm', 'b', 'g']), trim = I(pick(['r', 'g', 'y', 'm', 'l'].filter(k => k !== coat))), C = I(coat);
  const cut = pick(['bob', 'long', 'twin', 'spiky', 'bob', 'long']), wears = o.wears || pick(['horns', 'phones', 'halo', 'cap', 'shades', 'ears', 'goggles', 'horns', 'star']), mouth = pick(['line', 'o', 'shout', 'smirk', 'lips', 'tongue']);
  const lean = span(-.22, .22), turn = span(-1, 1), look = turn*.9 + span(-.4, .4), k = 1.2;
  // wings or a big sign behind some of them
  if(P.rnd() < .35) P.at(50, 84, 0, 1, () => P.both(() => { for(let i = 0; i < 6; i++) P.fill(P.lock(14, 14 - i*1.5, 44, 10 - i*9, 56 - i*1.5, 26 - i*15, 13), i % 2 ? I('l', .55) : '#fff', 1.4); }));
  P.at(50 - turn*3, 67, lean, k, () => {
    const X = turn*3.4;                                              // features slide as the head turns
    // hair behind
    if(cut === 'long') P.fill(`M-25 -8 C-32 14 -33 44 -30 72 L-20 60 L-14 76 L-4 62 L6 76 L14 60 L22 74 L30 58 C33 40 32 14 25 -8Z`, dim, 1.2);
    else if(cut === 'twin') P.both(s => { P.fill(`M19 -17 C44 -30 50 0 41 24 C40 34 45 41 47 46 C38 44 33 38 32 28 C30 34 31 38 33 43 C24 34 23 16 24 6 C24 -2 21 -8 19 -17Z`, H, 1.2); P.line('M27 -11 C38 -8 39 8 35 24 M24 -8 C32 -2 32 10 30 18', 1, dim); P.ell(21, -15, 3.6, 3.6, trim, 1); });
    else if(cut === 'spiky') P.fill(P.fur(0, -6, 25, 24, 13, .55), dim, 1.2);
    else P.fill('M-26 -8 C-29 10 -29 20 -25 29 L-17 24 L-12 31 L12 31 L17 24 L25 29 C29 20 29 10 26 -8Z', dim, 1.2);
    // shoulders: a high-collared jacket, always done up
    P.fill('M-46 78 C-44 46 -30 41 -12 38 L12 38 C30 41 44 46 46 78 L46 90 H-46Z', C, 1.4);
    P.inside('M-46 78 C-44 46 -30 41 -12 38 L12 38 C30 41 44 46 46 78 L46 90 H-46Z', () => { P.fill('M46 90 L46 44 L30 44 C34 56 33 74 28 90Z', coat === 'k' ? I('b', -.45) : I(coat, -.5), 0); P.line('M-38 52 C-34 47 -30 45 -24 44', 2.4, coat === 'k' ? I('l', .5) : I(coat, .75)); P.both(() => P.line('M12 40 C20 52 24 66 24 90', 2.2, trim)); });
    P.fill('M-9 16 V38 C-5 43 5 43 9 38 V16Z', skin[1], 1.2);
    P.fill(`M-15 34 C-9 40 9 40 15 34 L17 45 C8 51 -8 51 -17 45Z`, trim, 1.3); P.line('M0 47 V88', 1.6);
    for(let i = -2; i < 3; i++) P.ell(i*6, 43.5 - Math.abs(i)*.9, 1.5, 1.5, '#fff', .8);
    // face
    const face = `M-19 -8 C-20 6 ${-17 + X*.3} 15 ${-9 + X*.7} 21.5 C${-5 + X*.8} 25 ${-2.5 + X} 28 ${X} 28 C${2.5 + X} 28 ${5 + X*.8} 25 ${9 + X*.7} 21.5 C${17 + X*.3} 15 20 6 19 -8 C19 -26 -19 -26 -19 -8Z`;
    P.both(s => { if(s*turn < .5){ P.ell(20, 4, 4, 6, skin[0], 1.1, .2); P.line('M20 1 C22 3 21 6 19 7', .8); } });
    P.fill(face, skin[0], 1.3);
    P.inside(face, () => { P.fill('M-22 -30 H22 V-3 L15 -1 L10 -5 L4 0 L-2 -4 L-9 1 L-14 -3 L-22 2Z', skin[1], 0); P.fill(`M${X - 9} 30 C${X + 6} 25 14 14 16 0 L24 0 V34Z`, skin[1], 0); });
    // eyes
    const E = s => {
      const x = 9.3*s + X, narrow = 1 - .16*Math.max(0, s*turn);
      P.at(x, 4, 0, s*narrow, () => {
        if(shut){ P.line('M-6 2 C-3 5.5 3 5.5 6 1.5', 2); P.line('M5.6 2 L9 2.6 M4 4 L7 6', 1); return; }
        const eye = 'M-6 1 C-5 -7 4 -8 6.4 -1.6 C6.4 4 3 7.4 -1 7.4 C-4.4 7.4 -6 5 -6 1Z';
        P.fill(eye, '#fff', 0);
        P.inside(eye, () => { const ix = look*2.2*s; P.ell(ix, .4, 4.5, 6.2, I(iris, -.25), .8); P.ell(ix, 3, 3.5, 3.4, I(iris, .35), 0); P.ell(ix, .4, 2, 2.9, '#000', 0); P.ell(ix - 1.7*s, -2.7, 1.8, 2, '#fff', 0); P.ell(ix + 1.8*s, 3.4, .9, .9, '#fff', 0); P.fill('M-8 -10 H9 V-5.4 C4 -7 -4 -5.5 -8 -2Z', '#000', 0); });
        P.fill('M-6.6 1.4 C-6 -7.8 4 -9.6 7 -2.6 L10.6 -4.4 L8.6 -.4 L11 .2 L7.4 2 C6 -4.4 -3 -6.4 -6.6 1.4Z', '#000', 0); P.line('M-2 7.6 C1 8 4 6.6 5.6 4', .7);
      });
    };
    E(1); E(-1);
    const angry = mouth === 'shout' || mouth === 'smirk'; for(const s of [-1, 1]) P.at(9.3*s + X, -7.5, 0, s, () => P.line(angry ? 'M-5 1.8 L6 -2.2' : 'M-5 -1 C-1 -3.4 3 -3 6 -.6', 1.3));
    P.line(`M${X*1.35 - .3} 12 l1.6 1.4 l-1.4 .5`, .8);
    if(P.rnd() < .5) P.both(s => { P.ell(12*1 + X*s, 13, 3.2, 1.6, I('m', .45), 0); });
    P.at(X*1.1, 19, 0, 1, () => {
      if(mouth === 'line') P.line('M-3.4 0 C-1 1 2 .8 3.4 -.4 M-1 2.6 H1.4', 1);
      else if(mouth === 'o') P.ell(0, .4, 2, 2.8, I('r', -.35), 1);
      else if(mouth === 'lips'){ P.fill('M-4.4 0 C-2.6 -2.4 -1 -2.4 0 -1.4 C1 -2.4 2.6 -2.4 4.4 0 C2.4 3.6 -2.4 3.6 -4.4 0Z', I('r', .1), .8); P.line('M-4 0 C-1 .8 1 .8 4 0', .8); P.line('M-1 2 h1.8', .7, '#fff'); }
      else if(mouth === 'smirk'){ P.line('M-4 1 C0 2.6 4 .8 5.6 -2', 1.1); P.fill('M2.6 1.2 l1.7 2.4 l.5 -3.4Z', '#fff', .6); }
      else if(shut) P.line('M-4 0 C-2 1.8 2 1.8 4 0', 1.1);
      else { const m = 'M-5.4 -2 C-2 -3 3 -3 5.6 -2.4 C5 4.6 2 6.4 -.6 6.4 C-3.6 6.2 -5.2 2 -5.4 -2Z'; P.fill(m, I('r', -.6), 1.1); P.inside(m, () => { P.fill('M-6 -4 H6 V-1.4 H-6Z', '#fff', .5); P.ell(0, 6, 4, 3.2, I('r', .45), .6); P.fill('M-4 -1.6 l1 2.6 l1.2 -2.6Z M4.2 -1.8 l-1 2.6 l-1.2 -2.6Z', '#fff', .5); }); if(mouth === 'tongue') P.fill('M-2.6 3 C-3 9 -2 12 0 12 C2.4 12 3 9 2.6 3Z', I('m', .25), .9); }
    });
    if(P.rnd() < .5) P.fill(pick([P.heart(13 + X*.6, 14, 2.4), P.star(-12 + X*.6, 14, 3, 1.2, 5), `M${11 + X*.6} 11 l3 7 l-3.4 -1Z`]), trim, .7);
    // hair in front
    const top = 'M-26 2 C-32 -40 32 -40 26 2 ';
    const fr = pick([[22, -4, 15, 3, 8, -6, 1, 1, -6, -6, -14, 2, -21, -5], [21, 2, 20, -4, 7, -5, -7, -5, -19, -4, -20, 2, -22, -3], [22, 5, 12, -10, -4, -13, -10, -6, -14, 3, -18, -4, -21, 5]]);
    let d = top; for(let i = 0; i < fr.length; i += 2) d += `L${fr[i]} ${fr[i + 1]} `; const cap = d + 'Z';
    P.fill(cap, H, 1.3);
    P.inside(cap, () => { P.fill('M-24 -14 L-19 -20 L-16 -14 L-11 -21 L-7 -16 L-2 -22 L3 -17 L9 -21 L12 -16 L17 -19 L19 -23 C8 -27 -10 -28 -22 -20Z', lit, 0); P.line('M-6 -34 C-10 -22 -10 -14 -8 -7 M6 -34 C12 -24 12 -14 9 -7 M-16 -30 C-21 -18 -21 -10 -18 -4 M16 -30 C22 -18 22 -10 19 -4', .9, dim); });
    P.both(s => { const l = cut === 'long' ? 42 : cut === 'twin' ? 14 : 21; P.fill(`M26 0 C28 ${l*.5} 27 ${l*.8} 21 ${l + 6} C22 ${l*.6} 19 10 19.4 -6Z`, H, 1.2); P.line(`M24 2 C25 ${l*.5} 24.4 ${l*.7} 22.6 ${l}`, .8, lit); });
    if(cut === 'spiky') for(let i = 0; i < 7; i++) P.fill(P.lock(-18 + i*6, -25 - 4*Math.sin((i + .5)/7*3.14), -26 + i*9, -36, -34 + i*11.5, -38 - 11*Math.sin((i + .5)/7*3.14), 9), H, 1.2);
    // what they wear
    const W = {
      horns(){ const h = I(pick(['r', 'g', 'y'])); P.both(() => { P.fill('M9 -27 C10 -42 22 -46 27 -60 C32 -44 28 -28 18 -21 C15 -20 9 -22 9 -27Z', h, 1.3); P.line('M14 -30 C18 -38 24 -42 26.4 -51', 1.6, '#fff'); }); },
      phones(){ P.line('M-27 -2 C-32 -44 32 -44 27 -2', 6); P.line('M-27 -2 C-32 -44 32 -44 27 -2', 3.4, trim); P.both(() => { P.fill('M23 -9 C34 -11 35 13 24 13Z', trim, 1.3); P.ell(27.5, 2, 3, 5, '#000', 0); }); },
      halo(){ P.ell(0, -42, 19, 5.4, null, 6.2); const e = new Path2D(); e.ellipse(0, -42, 19, 5.4, 0, 0, 7); P.line(e, 3.4, '#fff'); },
      cap(){ P.fill('M-27 -13 C-28 -42 26 -44 27 -14 C10 -20 -12 -20 -27 -13Z', trim, 1.4); P.fill('M-27 -13 C-12 -21 12 -21 27 -14 C36 -13 42 -9 43 -5 C28 -11 -8 -14 -27 -7Z', '#000', 1.3, '#000'); P.at(0, -26, 0, 1, () => P.fill(P.star(0, 0, 6, 2.6, 5), '#fff', 1)); },
      shades(){ const g = I(pick(['m', 'r', 'y'])); for(const s of [-1, 1]) P.at(9.6*s + X, 4, 0, s, () => { const e = 'M-7.6 -4 L9.6 -6 C10 3 6 8 0 8 C-6 8 -8 2 -7.6 -4Z'; P.fill(e, g, 1.6); P.inside(e, () => P.fill('M-8 -8 L1 -8 L-5 10 L-12 10Z M4 -8 L6.5 -8 L.5 10 L-2 10Z', '#fff', 0)); }); P.line(`M${X - 2.5} 1 h5`, 1.8); },
      ears(){ P.both(() => { P.fill('M7 -29 L25 -54 L28 -15Z', H, 1.3); P.fill('M13 -30 L23 -45 L24.6 -22Z', I('m', .3), .9); }); },
      goggles(){ P.line('M-27 -16 C-12 -24 12 -24 27 -16', 5); P.line('M-27 -16 C-12 -24 12 -24 27 -16', 2.4, trim); for(const s of [-1, 1]){ P.ell(9*s, -20, 8, 7, trim, 1.4); P.ell(9*s, -20, 5.4, 4.8, I('b'), 1.1); P.line(`M${9*s - 3} -22 l3.4 -1.6`, 1.4, '#fff'); } },
      star(){ P.at(16, -24, .3, 1, () => P.fill(P.star(0, 0, 9, 4, 5), trim, 1.3)); P.both(() => { P.line('M21 11 v5', 1); P.ell(21, 19, 3, 3, trim, 1); }); },
    };
    W[wears]();
  });
}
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
    P.fill('M-4 5 H4 L0 9Z', I('m'), 0); P.both(() => P.line('M-30 2 L-50 -2 M-31 6 L-51 9', 1.4, I('l')));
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
    P.fill('M-7 0 C-3 -5 3 -5 7 0 L0 15Z', I('r', .1), 1.4);
  },
  skull(P, shut){
    const I = posterInk, d = 'M-38 -10 C-40 -52 40 -52 38 -10 C38 4 32 12 25 15 L24 34 C14 40 -14 40 -24 34 L-25 15 C-32 12 -38 4 -38 -10Z'; P.fill(d, '#fff', 2); P.inside(d, () => P.fill('M44 -50 V44 H12 C34 26 34 -20 18 -44Z', I('l'), 0)); P.line(d, 2);
    for(const s of [-1, 1]) if(shut){ P.line(`M${17*s - 9} -4 l18 0 M${17*s - 7} -11 l14 14 M${17*s + 7} -11 l-14 14`, 3.2); } else { P.fill(P.heart(17*s, -5, 11), I('r'), 1.8); P.line(`M${17*s - 7} -8 q0 -4 3 -5`, 1.8, '#fff'); }
    P.fill('M0 6 L-5 15 H5Z', '#000', 1); P.line('M-22 24 C-10 28 10 28 22 24', 1.6); for(let i = -3; i < 4; i++) P.line(`M${i*6.2} 19 V34`, 1.5);
    P.fill('M20 -44 L25 -26 L19 -22 L27 -10', null, 1.5); P.both(() => { for(const [x, y] of [[-40, 22], [-46, 30]]) P.fill(P.star(x, y, 5, 2, 4), I('y'), 1); });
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
    const I = posterInk; P.at(50, 66, 0, .93, () => {
      P.both(() => { const h = 'M-16 -26 C-22 -44 -40 -42 -44 -62 C-52 -44 -48 -22 -30 -16Z'; P.fill(h, I('l'), 2); P.inside(h, () => { for(let i = 0; i < 7; i++) P.line(`M${-52 + i*3} ${-50 + i*6} C${-40 + i*2} ${-48 + i*5} ${-34 + i*2} ${-54 + i*6} ${-28 + i*2} ${-58 + i*6}`, 2.4); }); for(let i = 0; i < 4; i++) P.fill(P.lock(-30, -6 + i*12, -42, -8 + i*13, -51 + i*3, -14 + i*16, 10), i % 2 ? '#000' : I('g', -.35), 1.3); });
      const d = 'M-31 -20 C-18 -34 18 -34 31 -20 C36 -6 33 12 27 24 C24 40 12 51 0 54 C-12 51 -24 40 -27 24 C-33 12 -36 -6 -31 -20Z'; P.fill(d, I('g', -.4), 2);
      P.inside(d, () => { P.fill('M44 -40 V60 H8 C28 30 30 -10 14 -34Z', '#000', 0); P.both(() => { P.line('M-30 4 C-22 0 -20 8 -25 9 C-28 9 -27 5 -24 6 M-6 -27 C-14 -27 -14 -19 -8 -20 M-29 -13 C-24 -21 -18 -22 -12 -19', 1.6, I('l')); }); });
      P.glare(0, -19, 6.4, I('r'), {iris: .62}); for(const s of [-1, 1]) if(shut) P.line(`M${17*s - 8} -5 q8 6 16 0`, 2.4, I('r')); else P.at(17*s, -5, .22*s, 1, () => { P.ell(0, 0, 11, 8.6, I('r'), 1.6); P.glare(0, 0, 7.4, I('y'), {iris: .6, slit: 1}); });
      P.fill('M-8 9 C-6 2 6 2 8 9 C4 12 -4 12 -8 9Z', I('r', -.2), 1.4); const m = shut ? 'M-26 18 C-10 14 10 14 26 18 C16 30 -16 30 -26 18Z' : 'M-27 16 C-10 11 10 11 27 16 C26 34 14 47 0 48 C-14 47 -26 34 -27 16Z';
      P.fill(m, '#000', 2.6, I('r')); P.inside(m, () => { if(!shut) P.fill('M-10 48 C-12 30 -3 27 0 34 C4 26 13 30 10 48Z', I('r'), 1.2); P.teeth(-27, 15, 27, 15, -2, 9, shut ? 7 : 15); if(!shut) P.teeth(-22, 40, 22, 40, 8, 8, 13, -1); });
      for(let i = 0; i < 7; i++) P.fill(P.lock(-15 + i*5, 47 - Math.abs(i - 3)*2.6, -18 + i*6, 58, -14 + i*4.6, 63 - Math.abs(i - 3)*2, 6), i % 2 ? '#000' : I('g', -.35), 1); });
  },
  function street(P, shut){                                           // spikes, two eyes that don't match, too many teeth
    const I = posterInk; P.at(50, 66, 0, 1, () => {
      const f = P.fur(0, 4, 32, 36, 23, .62, .1); P.fill(f, '#000', 5, I('b')); P.fill(f, '#000', 1); for(let i = 0; i < 30; i++){ const a = P.span(-3.1, 0), r = P.span(24, 36); P.line(`M${Math.cos(a)*r} ${Math.sin(a)*r} l${Math.cos(a)*8} ${Math.sin(a)*8}`, 1.3, I('b')); }
      if(shut) P.both(() => P.line('M-25 -5 C-18 3 -10 3 -4 -4', 3, I('g'))); else { P.glare(-15, -5, 13.5, I('g'), {iris: .5, dx: .1}); P.glare(15, -7, 11, I('g'), {iris: .42, dx: -.2, dy: .15}); P.fill('M-31 -13 L-4 -5 L-4 -21 L-30 -23Z M30 -15 L5 -7 L5 -22 L30 -24Z', '#000', 1); }
      const m = 'M-30 15 C-12 21 12 21 30 15 C28 40 -28 40 -30 15Z'; P.fill(m, I('m', -.6), 2.2, I('m')); P.inside(m, () => { P.teeth(-30, 16, 30, 16, 4, 11, shut ? 15 : 10); if(!shut) P.teeth(-25, 33, 25, 33, 4, 9, 9, -1); }); });
  },
  function watcher(P, shut){                                          // someone with their back to us: a hood with ears, a big collar, a patched jacket
    const I = posterInk; P.at(50, 60, 0, 1, () => {
      const j = 'M-50 66 C-50 30 -38 18 -22 13 L22 13 C38 18 50 30 50 66Z'; P.fill(j, '#000', 4.6, I('r')); P.fill(j, '#000', 1);
      P.inside(j, () => { P.fill('M-50 30 C-40 20 -34 18 -26 16 C-36 30 -38 46 -36 66 H-52Z M30 17 C38 24 42 40 42 66 H36 C38 44 36 28 26 17Z', I('r', -.25), 0); P.ell(0, 47, 17, 17, null, 2.4); P.ell(0, 47, 16, 16, I('r'), 1); P.ell(0, 47, 12, 12, '#000', 0); shut ? P.line('M-8 47 q8 6 16 0', 2.4, I('r')) : (P.ell(0, 47, 9, 6, '#fff', 0), P.ell(0, 47, 4, 5, I('r'), 0), P.ell(0, 47, 1.7, 3.4, '#000', 0)); });
      P.fill('M-29 20 C-34 4 -30 -4 -24 -8 L24 -8 C30 -4 34 4 29 20 C14 28 -14 28 -29 20Z', I('r'), 2); P.line('M-25 17 C-10 24 10 24 25 17', 1.6);
      const h = 'M-25 -8 C-30 -22 -27 -34 -23 -39 L-30 -60 L-10 -48 C-4 -50 4 -50 10 -48 L30 -60 L23 -39 C27 -34 30 -22 25 -8 C16 6 -16 6 -25 -8Z'; P.fill(h, '#000', 4.2, I('r')); P.fill(h, '#000', 1);
      P.inside(h, () => { P.line('M0 -50 V2 M-13 -47 C-19 -30 -18 -14 -12 2 M13 -47 C19 -30 18 -14 12 2', 1.4, I('b')); P.line('M-25 -50 L-22 -40 M24 -50 L22 -40', 2, I('m')); }); P.both(() => { P.ell(-26, -18, 5, 8, I('b'), 1.7); P.ell(-27, -18, 2, 4, shut ? '#000' : I('g'), 0); }); });
  },
  function beast(P, shut){ P.at(50, 56, 0, .82, () => POSTER_BEASTS.eyeball(P, shut, {legs: 1})); },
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
  if(kind < 8) posterFace(P, shut); else P.at(50, 64, P.span(-.14, .14), .9, () => POSTER_BEASTS[names[kind - 8]](P, shut));
  if(P.rnd() < .5){ const x = P.rnd() < .5 ? 11 : 89, ink = P.pick(['#fff', I('y'), I('g'), I('r')]); for(let i = 0; i < 4; i++) for(const [col, k] of [['#000', 1.9], [ink, 1]]){ const R = posterPen(c, cast*31 + kind*7 + i); R.c.save(); R.c.translate(x, 14 + i*16); if(k > 1) { R.c.shadowColor = '#000'; } posterGlyph(R, k > 1 ? .9 : 0, k > 1 ? 1.1 : 0, 15, col, true); R.c.restore(); } }
}
function drawPosterCut(c, kind, cast, shut){ POSTER_CUT_ART[kind](posterPen(c, cast*77 + kind*13 + 5), shut); }
// lettering: five tall signs in the first cells and four wide ones in each of the rest
function drawPosterSigns(c, cell, cast){
  const P = posterPen(c, cast*57 + cell*29 + 11), I = posterInk, inks = ['r', 'g', 'b', 'm', 'y', 'l'];
  const board = (x, y, w, h, tall) => {
    const a = P.pick(inks), dark = P.rnd() < .5, ground = dark ? '#000' : P.pick([I(a), '#fff', I(a)]), text = dark ? I(a, .12) : ground === '#fff' ? I(a === 'l' || a === 'y' ? 'r' : a) : P.pick(['#fff', '#000', '#fff']), n = Math.max(2, Math.round((tall ? h : w)/(tall ? w : h)*1.02)), round = P.rnd() < .6;
    P.fill(`M${x} ${y}h${w}v${h}h${-w}Z`, ground, 0); P.fill(`M${x + 1.2} ${y + 1.2}h${w - 2.4}v${h - 2.4}h${2.4 - w}Z`, null, 1, dark ? text : '#000');
    for(let i = 0; i < n; i++) posterGlyph(P, tall ? x + w/2 : x + w*(i + .5)/n, tall ? y + h*(i + .5)/n : y + h/2, Math.min(tall ? w : h, (tall ? h : w)/n)*.84, text, round);
  };
  if(cell < 4) for(let i = 0; i < 4; i++) board(i*25, 0, 25, 125, true); else for(let i = 0; i < 5; i++) board(0, i*25, 100, 25, false);
}
function posterSheet(cast){
  const cv = document.createElement('canvas'); cv.width = POSTER_W*POSTER_COLS; cv.height = POSTER_H*POSTER_ROWS; const c = cv.getContext('2d'), k = POSTER_W/100;
  const cell = (col, row, f) => { c.save(); c.beginPath(); c.rect(col*POSTER_W, row*POSTER_H, POSTER_W, POSTER_H); c.clip(); c.translate(col*POSTER_W, row*POSTER_H); c.scale(k, k); f(); c.restore(); };
  for(let s = 0; s < 2; s++){ for(let i = 0; i < POSTER_KINDS; i++) cell(i % 8, (i >> 3) + s*2, () => drawPoster(c, i, cast, !!s)); for(let i = 0; i < 4; i++) cell(i + s*4, 4, () => drawPosterCut(c, i, cast, !!s)); }
  for(let i = 0; i < 8; i++) cell(i, 5, () => drawPosterSigns(c, i, cast)); return cv;
}
