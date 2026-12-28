/* The people on the posters of Neon crossing and Hoarding, and the one who stands on the column. Each of the eight posters is its own
   picture (a hand to the cheek, a face in a monster's mouth, a drink, a close-up and so on); the cast number picks the colours, the
   hair, what they wear and which way they face. Drawn with the pen and the inks of 02t-posters.js, with light from the upper left:
   flat colour, one hard shadow, a sliver of rim light on the dark side, glossy highlights on black.
   A head is drawn round its own middle, about 40 wide, looking `turn` to the right (-1 to 1). */
const figPick = P => {   // one person: colours, hair and a temper
  const I = posterInk, {pick, span} = P;
  const skin = pick([['#fff', I('l', .3), I('m', .6)], ['#fff', I('m', .5), I('m', .3)], [I('y', .72), I('y', -.02), I('r', .5)], [I('y', .5), I('y', -.32), I('r', .3)], [I('y', -.12), I('y', -.58), I('r', .1)], [I('g', .06), I('g', -.42), I('y', .1)], [I('l', .6), I('b', .25), I('m', .3)]]);
  const hair = pick(['r', 'k', 'g', 'y', 'm', 'w', 'k', 'r']), coat = pick(['k', 'k', 'k', 'r', 'b']), trim = pick(['r', 'g', 'y', 'm', 'l'].filter(k => k !== coat && k !== hair));
  return {skin, iris: pick(['r', 'm', 'y', 'g', 'b'].filter(k => k !== hair)), trim: I(trim), coat,
    H: hair === 'k' ? '#000' : hair === 'w' ? '#fff' : I(hair), dim: hair === 'k' ? I('b', -.62) : hair === 'w' ? I('l', .15) : I(hair, -.48), lit: hair === 'g' ? I('y', .5) : hair === 'k' ? I(pick(['b', 'm', 'l']), .05) : hair === 'w' ? I('l', .6) : I(hair, .62), edge: hair === 'k' ? I(trim) : null,
    turn: span(.45, .95), mood: pick(['calm', 'calm', 'o', 'smirk', 'lips'])};
};
// a wavy lower edge of hair: clumps between x0 and x1 that end in points. Returns the path and the notches between them
function figFringe(P, x0, x1, n, notch, tip, lean){
  let d = `L${x0} ${notch(0)} `; const cuts = [];
  for(let i = 0; i < n; i++){
    const a = x0 + (x1 - x0)*i/n, b = x0 + (x1 - x0)*(i + 1)/n, w = b - a, ty = tip((i + .5)/n) + P.span(-1.4, 1.4), tx = (a + b)/2 + lean*w, ny = notch((i + 1)/n);
    d += `Q${a + w*.02} ${(notch(i/n) + ty)/2 + 1.5*Math.sign(w)} ${tx} ${ty} Q${b - w*.05} ${(ny + ty)/2} ${b} ${ny} `; if(i < n - 1) cuts.push([b, ny]);
  }
  return {d, cuts};
}
function figEye(P, x, y, s, k, who, o){
  const {c} = P, I = posterInk;
  P.at(x, y, 0, s*k, () => {
    if(o.shut){ P.brush([-6.2, .4, -3, 5, 3.4, 4.8, 7.4, .2], 2.2, '#000', .35); P.brush([6.4, 1.4, 8, 2.6, 9, 2.8, 10.4, 2.4], 1.1); P.brush([3.6, 3.6, 5, 5, 6, 5.6, 7.4, 5.8], 1); return; }
    P.fill('M-6 -1 C-4 -9 5 -11 10.6 -5.6 L7 -1 C3 -6 -3 -5 -6 -1Z', who.lid || who.skin[2], 0);
    const e = 'M-5.8 1.9 C-4.8 -5.4 3.2 -7 6.8 -2.4 C6.4 2.6 3.2 5.7 -1 5.7 C-3.9 5.7 -5.5 3.9 -5.8 1.9Z'; P.fill(e, '#fff', 0);
    P.inside(e, () => {
      const ix = (o.look || 0)*s*2.1 + .3, iy = -.3 + (o.up || 0); P.fill('M-8 -9 H9 V-2.4 C4 -4.6 -3 -4 -8 1Z', I('l', .1), 0);
      P.ell(ix, iy, 4, 5.3, I(who.iris, -.45), .9); c.save(); const q = new Path2D(); q.ellipse(ix, iy, 3.8, 5.1, 0, 0, 7); c.clip(q); P.ell(ix, iy + 3.6, 3.7, 4.2, I(who.iris, .12), 0); P.ell(ix, iy + 5, 2.7, 2.6, I(who.iris, .68), 0); c.restore();
      P.ell(ix, iy - .2, 1.7, 2.5, '#000', 0); P.ell(ix - 1.6*s, iy - 2.5, 1.5, 1.8, '#fff', 0); P.ell(ix + 1.6*s, iy + 2.1, .75, .9, '#fff', 0);
    });
    P.fill('M-6.9 3 C-6 -7 3.2 -9.2 7.2 -4 L10.8 -6.8 L9.4 -3.2 L12 -3.6 L9.2 -.9 L7.2 -.4 C4.8 -4.7 -2.8 -5.2 -6.9 3Z', '#000', 0);
    P.brush([-4.8, -6.6, -1, -10.2, 4.6, -10, 8.6, -7.4], .8); P.brush([-2.4, 6, 1, 7.2, 4.4, 6, 6.6, 2.6], .9); P.line('M4.6 5 l1.5 1.4', .6);
  });
}
function figMouth(P, x, y, mood, shut, who){
  const I = posterInk; P.at(x, y, 0, 1, () => {
    if(mood === 'shout'){
      const m = shut ? 'M-6 -1 C-2 .6 3 .6 7 -1.6 C5 3 -3 4 -6 -1Z' : 'M-6.4 -3.4 C-2 -4.8 4 -4.8 7.6 -4.4 C7.6 4 4 8.4 .4 8.2 C-3.8 8 -6.2 3 -6.4 -3.4Z'; P.fill(m, I('r', -.68), 1.4);
      P.inside(m, () => { P.fill('M-8 -6 H9 V-2.4 C4 -1.4 -3 -1.4 -8 -2.2Z', '#fff', .5); P.ell(1, 8.4, 4.6, 4, I('r', .35), .7); P.fill('M-4.6 -3 l1.2 3.8 l1.6 -3.6Z M4.6 -3.4 l-.8 4 l-1.6 -3.4Z', '#fff', .5); }); P.brush([-6.6, -3.6, -2, -5.6, 4, -5.4, 8, -4.6], 1.2); return;
    }
    if(mood === 'o'){ P.fill('M-2.6 -.4 C-1.4 -2.2 1.6 -2.2 2.8 -.4 C3 2.8 1.6 4 0 4 C-1.8 4 -2.8 2.4 -2.6 -.4Z', I('r', -.6), 1); P.brush([-2, 4.6, -.6, 5.6, 1, 5.6, 2.2, 4.6], .8); return; }
    if(mood === 'smirk'){ P.brush([-4.6, .8, -1, 2.4, 4, 1.4, 6.6, -2.4], 1.4); P.fill('M2.2 1.5 l1.4 2.9 l1.2 -3.6Z', '#fff', .6); P.brush([-1.4, 4.4, 0, 5, 1.6, 4.8, 2.8, 4], .7); return; }
    if(mood === 'lips'){ P.fill('M-4.8 .2 C-3 -2.4 -1.2 -2.7 .1 -1.7 C1.3 -2.7 3 -2.5 5 0 C3 .8 -2.6 1 -4.8 .2Z', who.lips || I('r', -.18), .5); P.fill('M-4.8 .2 C-2.4 1 2.8 .8 5 0 C3.4 4.2 -2.6 4.4 -4.8 .2Z', who.lips || I('r', .08), .5); P.brush([-5.2, 0, -2, 1.2, 2.6, 1, 5.4, -.4], .9); P.fill('M-1.6 1.9 h2.8 l-.5 .9 h-1.8Z', '#fff', 0); return; }
    P.brush([-3.4, 0, -1, 1, 2, .9, 4, -.4], 1.1); P.brush([-1.2, 2.9, 0, 3.4, 1.2, 3.3, 2, 2.8], .8);
  });
}
/* a head. style: bob, long, wild, side (one eye behind the hair). back() goes under the body, front() over it */
function figHead(P, who, o = {}){
  const {c} = P, I = posterInk, {skin, H, dim, lit} = who, X = (o.turn ?? who.turn)*4.6, style = o.style || 'bob', mood = o.mood || who.mood, shut = !!o.shut;
  const face = `M-18.6 -10 C-19.8 2 ${-17.8 + X*.25} 9 ${-14.8 + X*.45} 14 C${-11 + X*.7} 20 ${-4.2 + X} 26.6 ${X*1.15} 28.2 C${4 + X} 26.8 ${11 + X*.55} 20 ${14.4 + X*.3} 13.4 C${17 + X*.12} 8 19.2 2 18.6 -10 C18.6 -30 -18.6 -30 -18.6 -10Z`;
  const strands = (cuts, x, y, w = 1) => { for(const [a, b] of cuts) P.brush([a, b, a*1.04, b - 8, x + (a - x)*.75, y + 9, x + (a - x)*.35, y + 1], w, dim, 1); };
  return {
    back(){
      const L = o.long || (style === 'long' ? 74 : style === 'side' ? 30 : style === 'wild' ? 20 : 27);
      if(style === 'wild'){ for(let i = 0; i < 15; i++){ const a = -3.5 + i*.275, r = 45 + (i % 3)*7 + P.span(-3, 3); P.fill(P.lock(Math.cos(a)*15, Math.sin(a)*15 - 4, Math.cos(a - .12)*r*.7, Math.sin(a - .12)*r*.7 - 7, Math.cos(a + .1)*r, Math.sin(a + .1)*r - 5, 15), i % 2 ? dim : H, 1.5); } return; }
      const f = figFringe(P, 27, -27, style === 'long' ? 7 : 6, () => L - 9, () => L + 3, .12), d = `M-25 -8 C-31 8 -33 ${L*.55} -27 ${L - 9} ` + `M27 ${L - 9} ` + f.d; const e = `M-24 -14 C-33 6 -34 ${L*.6} -27 ${L - 9} ${figFringe(P, -27, 27, style === 'long' ? 7 : 6, () => L - 9, () => L + 4, .15).d} C34 ${L*.6} 33 6 24 -14Z`;
      P.fill(e, dim, 1.6); P.inside(e, () => { for(let i = 0; i < 11; i++){ const x = -28 + i*5.6; P.brush([x*.8, -4, x*1.05, L*.3, x*1.12, L*.6, x + P.span(-1, 1), L + 2], i % 3 ? 1.7 : 3.4, i % 3 ? '#000' : H, .6); } });
    },
    face(){
      P.at(-17.5 + X*.2, 5, 0, 1, () => { P.fill('M2 -6 C-5 -9 -6 0 -3 5 C-1.4 8 2 7 3 5Z', skin[0], 1.3); P.brush([1, -3, -3, -4, -3, 1, -.6, 3], 1, skin[1]); if(o.ring !== 0){ P.ell(-2.4, 10.4, 3, 3.4, null, 2.6); P.ell(-2.4, 10.4, 3, 3.4, null, 1.2); P.line('M-4.6 9 a3 3.4 0 0 1 3 -2', 1.2, who.trim); } });
      P.fill(face, skin[0], 0);
      P.inside(face, () => {
        P.fill(`M20 -20 C16 -6 ${15 + X*.2} 4 ${10 + X*.6} 11 C${7 + X*.8} 17 ${6 + X} 21 ${2 + X*1.2} 30 H30 V-20Z`, skin[1], 0);                       // the side away from the light
        P.fill(`M19.4 -8 C19 3 ${16 + X*.2} 9 ${13.4 + X*.35} 13.6 C${10.4 + X*.55} 19 ${6 + X} 24.4 ${3.4 + X} 26.4 C${8 + X*.7} 21 ${12.4 + X*.3} 15 ${14 + X*.2} 8 C15.6 3 17 -2 17.4 -8Z`, o.rim || who.trim, 0);   // and a sliver of light coming round it
        P.fill('M-24 -34 H24 V-2 C20 -3 18 -6 15 -2 C12 -7 8 -6 5 -1 C2 -6 -3 -5 -5 0 C-8 -5 -12 -5 -14 1 C-17 -3 -20 -2 -24 2Z', skin[1], 0);         // under the fringe
        P.ell(-10 + X*.9, 13, 4.6, 2.2, skin[2], 0); for(let i = 0; i < 3; i++) P.line(`M${-12.4 + X*.9 + i*2.2} 14 l1 -2`, .6);
        P.fill(`M${-12 + X} 9.6 C${-10 + X} 8 ${-7 + X} 8 ${-5 + X} 9 C${-7 + X} 10 ${-10 + X} 10.6 ${-12 + X} 9.6Z`, '#fff', 0);
      });
      P.line(face, 1.5);
      const e = o.eyes ?? 1, far = 1 - .2*Math.abs(X)/4.6;
      if(o.shades){ const g = o.shades; for(const s of [1, -1]) P.at(9.6*s + X*1.1, 6.4, -.05, s*(s > 0 ? far : 1), () => { const q = 'M-7.8 -5.2 C-2 -7.6 8 -8.4 12.4 -7.4 C13 1 9 8.4 1.6 8.8 C-5.4 9 -8.6 3 -7.8 -5.2Z'; P.fill(q, g, 1.8); P.inside(q, () => { P.fill('M-10 2 C0 -3 8 0 14 -5 V12 H-10Z', I('m', -.7), 0); P.fill('M-8 -10 L2 -10 L-5 12 L-13 12Z M5 -10 L7.6 -10 L.8 12 L-1.4 12Z', '#fff', 0); }); P.line(q, 1.8); }); P.line(`M${X*1.1 - 3} 1.4 h5.4`, 2.2); }
      else for(const s of [1, -1]){ if(o.style === 'side' && s > 0) continue; figEye(P, 8.9*s + X*1.1, 3.4, s, e*(s > 0 ? far : 1), who, o); }
      const tense = mood === 'shout' || mood === 'smirk' ? 1 : 0; if(!o.shades) for(const s of [1, -1]) P.at(8.9*s + X*1.1, -8, 0, s*(s > 0 ? far : 1), () => tense ? P.brush([-5.6, 4, -2, 1.4, 4, -2, 9, -2.6], 2.1, '#000', .35) : P.brush([-5, .6, -1, -2.6, 5, -2.8, 9.4, .8], 1.7, '#000', .35));
      const nx = X*1.75; P.fill(`M${nx - .4} 10 C${nx + 1.2} 11.6 ${nx + 2} 13 ${nx + 1.6} 14.4 L${nx - 1.6} 14.8 C${nx - .4} 13.6 ${nx - .2} 12 ${nx - .4} 10Z`, skin[1], 0); P.brush([nx - 1.8, 14.6, nx - .6, 15.2, nx + .8, 15, nx + 1.7, 13.8], .9); P.ell(nx - .8, 12.2, .7, 1, '#fff', 0);
      figMouth(P, X*1.32, 19.6, mood, shut, who);
      if(o.mark) P.fill(o.mark === 'star' ? P.star(-9.5 + X, 16, 2.7, 1.1, 5) : o.mark === 'heart' ? P.heart(-9.5 + X, 16, 2) : `M${-11 + X} 10 l3.4 0 l-1.7 8Z`, '#000', 0);
    },
    front(){
      const cx = X*.35, cap = `M-25 4 C-31 -45 30 -46 25 2 `, spiky = style === 'wild', f = figFringe(P, 25, -25, spiky ? 6 : o.blunt ? 9 : 7, t => (o.blunt ? -4 : -10 + 5*Math.abs(t - .5)) - (spiky ? 4 : 0), t => (o.blunt ? -.4 : 2.5 - 7*Math.sin(t*3.14) + 9*Math.abs(t - .5)) - (spiky ? 1 : 0), o.blunt ? 0 : .22), d = cap + f.d + 'Z';
      const side = s => { const l = style === 'long' ? 58 : style === 'side' ? 27 : spiky ? 15 : 23, a = `M${25*s} -8 C${29*s} ${l*.35} ${28*s} ${l*.72} ${19.5*s + X*.4} ${l + 7} C${21*s} ${l*.75} ${15.5*s + X*.3} ${l*.5} ${17.6*s} -9Z`; P.fill(a, H, 1.5, '#000'); P.inside(a, () => { P.brush([23*s, -6, 25.6*s, l*.3, 25*s, l*.6, 21*s, l], 1.5, s > 0 ? dim : lit, .8); P.brush([19.6*s, -4, 21.4*s, l*.3, 21*s, l*.6, 20*s, l*.8], 1.1, dim, .8); }); };
      side(1); side(-1);
      if(style === 'side') P.fill(`M-4 -34 C14 -30 24 -14 22 14 C21 22 17 25 ${12 + X} 27 C15 20 13 13 ${6 + X} 8 C4 -4 -2 -14 -12 -18Z`, H, 1.5);
      P.fill(d, H, 1.6);
      P.inside(d, () => {
        P.fill('M27 8 V-46 H4 C20 -36 21 -18 16 2Z', dim, 0); strands(f.cuts, cx, -37, 1.5);
        // the gloss: a band with teeth above and below, broken by strands
        const n = 13; let up = '', dn = ''; for(let i = 0; i <= n*2; i++){ const t = i/(n*2), x = -23 + 37*t, arch = -17 - 9*Math.sin((x + 24)/48*3.14), odd = i % 2; up += `L${x} ${arch - (odd ? 4.6 : .6) } `; dn = `L${x} ${arch + (odd ? 4.4 : .4) + 1.4} ` + dn; } P.fill('M' + up.slice(1) + dn + 'Z', lit, 0);
        if(H !== '#fff'){ let w = ''; for(let i = 0; i < 5; i++){ const x = -17 + i*4.2, y = -18.4 - 9*Math.sin((x + 24)/48*3.14); w += `M${x} ${y} l1.3 -3 l1.3 3 l-1.3 3.4Z`; } P.fill(w, '#fff', 0); }
        P.brush([-23, 0, -27, -20, -18, -38, 2, -40], 2, who.edge || lit, .5);
      });
      if(style === 'side'){ P.brush([2, -34, 17, -26, 21, -8, 17, 18], 1.8, dim, .7); P.brush([-4, -30, 10, -22, 16, -6, 14, 16], 1.4, lit, .7); }
      for(let i = 0; i < 3; i++) P.brush([cx - 5 + i*5, -39, cx - 9 + i*7, -43, cx - 12 + i*8, -44, cx - 17 + i*11, -42 - i], 1.3, '#000', .9);   // loose hairs
      if(o.wears) FIG_WEARS[o.wears](P, who, X);
    }
  };
}
const FIG_WEARS = {
  horns(P, who){ P.both(s => { P.c.translate(3, -9); P.c.scale(.74, .74); const h = 'M8 -33 C10 -44 24 -48 25 -68 C36 -54 34 -34 20 -26 C15 -24 8 -28 8 -33Z'; P.fill(h, who.trim, 1.6); P.inside(h, () => { P.fill(s > 0 ? 'M36 -72 V-20 H12 C28 -30 32 -46 25 -72Z' : 'M8 -28 C20 -30 28 -40 30 -56 L38 -40 L20 -20Z', posterInk('k'), 0); for(let i = 0; i < 4; i++) P.brush([9 + i*3.4, -40 - i*6, 14 + i*3, -37 - i*5.6, 20 + i*2, -38 - i*5, 26 + i*2, -42 - i*5], 1.1); }); P.brush([12, -34, 15, -44, 24, -48, 25.6, -61], 1.7, '#fff', .6); }); },
  phones(P, who, X){ P.line('M-25 -2 C-33 -53 33 -53 25 -2', 7.5); P.line('M-25 -2 C-33 -53 33 -53 25 -2', 4.6, who.trim); P.brush([-26, -10, -28, -34, -12, -42, 6, -41], 1.6, '#fff', .6); P.both(s => { P.fill('M21 -13 C36 -16 37 17 22 15Z', '#000', 1.6); P.ell(28, 1, 5.6, 10.5, who.trim, 1.4); P.ell(28.6, 1, 3, 6.4, '#000', 0); P.brush([25, -5, 26, -9, 28, -10, 30, -8], 1.2, '#fff', .5); }); },
  halo(P){ P.ell(0, -50, 22, 6, null, 7.6); P.ell(0, -50, 22, 6, null, 7.6); const e = new Path2D(); e.ellipse(0, -50, 22, 6, 0, 0, 7); P.line(e, 4.6, '#fff'); P.line('M-20 -47.6 C-10 -43 10 -43 20 -47.6', 1.3, posterInk('m', .3)); },
  cap(P, who){ const b = 'M-28 -12 C-31 -47 28 -50 28 -14 C12 -22 -12 -21 -28 -12Z'; P.fill(b, who.trim, 1.7); P.inside(b, () => { P.fill('M30 -8 V-50 H8 C22 -40 22 -24 18 -10Z', '#000', 0); P.brush([-23, -18, -24, -34, -12, -42, 0, -43], 2.2, '#fff', .6); P.line('M-1 -44 C-3 -34 -3 -26 -2 -18', 1.1); }); P.ell(-1, -45.4, 3, 1.8, '#000', 1); P.at(-3, -29.5, -.06, 1, () => { for(let i = 0; i < 3; i++) posterGlyph(P, -9 + i*9, 0, 9, '#fff', false); });
    const v = 'M-28 -12 C-12 -21 12 -22 28 -14 C35 -11 40 -5 40 -1 C26 -10 -10 -11 -33 -2 C-34 -6 -32 -10 -28 -12Z'; P.fill(v, '#000', 1.6); P.brush([-28, -8, -10, -16, 14, -16, 33, -7], 1.6, who.trim, .5); },
  ears(P, who){ P.both(s => { const e = 'M5 -36 C12 -52 22 -60 30 -65 C34 -46 33 -30 25 -18Z'; P.fill(e, who.H, 1.6); P.fill('M13 -37 C18 -46 23 -51 28 -54 C30 -42 29 -32 24.6 -25Z', posterInk('m', .15), .9); P.brush([10, -38, 15, -48, 22, -56, 28, -61], 1.5, who.lit, .6); P.fill(P.lock(14, -32, 19, -38, 21, -47, 5), who.H, .8); }); },
  goggles(P, who){ P.line('M-26 -18 C-12 -28 12 -28 26 -18', 7); P.line('M-26 -18 C-12 -28 12 -28 26 -18', 4, who.trim); for(const s of [1, -1]) P.at(10.5*s, -25, s*.12, 1, () => { P.ell(0, 0, 10.5, 9, who.trim, 1.7); P.ell(0, 0, 7.6, 6.3, posterInk('b', -.2), 1.3); P.fill('M-7 1 C-6 -6 3 -8 6 -4 C1 -5 -3 -2 -5 3Z', '#fff', 0); P.ell(3.4, 3, 1.4, 1, posterInk('l', .5), 0); }); },
  bow(P, who){ P.at(13, -34, .25, 1, () => { for(const s of [1, -1]) P.at(0, 0, 0, s, () => { P.fill('M0 0 C6 -11 18 -12 20 -7 C21 -1 20 7 17 9 C11 8 4 4 0 0Z', who.trim, 1.5); P.fill('M1 0 C8 0 13 2 17 8 C11 8 4 4 1 0Z', '#000', 0); P.brush([5, -4, 9, -8, 14, -9, 17, -7], 1.3, '#fff', .5); }); P.ell(0, 0, 3.8, 4.4, who.trim, 1.5); }); },
};
// from the neck down, round the pit of the neck. what: leather, stripes, hood
function figBody(P, who, what){
  const I = posterInk, {skin, trim, coat} = who, C = coat === 'k' || what === 'leather' ? '#000' : I(coat), dark = C === '#000' ? I('b', -.72) : I(coat, -.52), shine = C === '#000' ? I('l', .35) : I(coat, .7);
  const neck = 'M-8.4 -22 L-9 -2 C-8 6 8 6 9 -2 L8.4 -22Z', t = 'M-10 -1 C-17 4 -31 5 -39 11 C-48 18 -52 40 -54 70 H54 C52 40 48 18 39 11 C31 5 17 4 10 -1 C5 5 -5 5 -10 -1Z';
  P.fill(t, C, 1.8, C === '#000' ? trim : '#000');
  P.inside(t, () => {
    P.fill('M54 0 H24 C36 14 38 36 34 72 H60Z', dark, 0);
    if(what === 'stripes'){ for(let i = 0; i < 9; i++) P.line(`M-56 ${16 + i*8} C-30 ${6 + i*8} 30 ${6 + i*8} 56 ${16 + i*8}`, 4, i % 2 ? trim : I(coat === 'k' ? 'g' : coat, .1)); P.fill('M54 0 H30 C38 16 38 36 35 72 H60Z', '#000', 0); }
    P.both(s => { P.brush([29, 24, 32, 38, 32, 54, 30, 72], 1.8); P.brush([22, 14, 26, 18, 29, 24, 30, 31], 1.2); });                                          // where the arms leave the body
    if(what !== 'stripes'){
      P.fill('M-41 14 C-34 9 -27 8 -21 8 C-28 11 -35 15 -40 23 C-44 30 -46 40 -47 50 C-48 36 -47 22 -41 14Z', shine, 0); P.fill('M-37 15 C-32 11.4 -27 10.4 -24 10 C-30 13 -34 17 -37 21Z', '#fff', 0); P.brush([-36, 30, -38, 42, -38, 54, -37, 70], 2.6, shine, .5);
      P.brush([27, 11, 35, 13, 41, 19, 44, 30], 2, who.trim, .5); P.brush([-22, 34, -25, 44, -25, 56, -22, 66], 1.6, shine, .5); P.brush([-14, 50, -8, 54, 0, 54, 8, 50], 1.2, shine, .5);
    }
  });
  P.fill(neck, skin[0], 1.4); P.inside(neck, () => { P.fill('M-12 -24 H12 V-9 C6 -6 -2 -8 -10 -15Z', skin[1], 0); P.fill('M3 -24 H12 V6 H4 C6 -4 5 -12 3 -24Z', skin[1], 0); P.brush([-3, 4, -4, 0, -5, -4, -5.6, -9], .8, skin[1]); });
  if(what === 'leather'){
    P.fill('M-9 -3 C-5 3 5 3 9 -3 L15 26 C6 32 -6 32 -15 26Z', I(coat === 'k' ? 'w' : coat, coat === 'k' ? 0 : -.1), 1.3); P.inside('M-9 -3 C-5 3 5 3 9 -3 L15 26 C6 32 -6 32 -15 26Z', () => { P.fill('M6 -4 H18 V34 H4 C9 20 9 8 6 -4Z', coat === 'k' ? I('l', 0) : I(coat, -.5), 0); P.at(-1, 16, 0, 1, () => posterGlyph(P, 0, 0, 11, coat === 'k' ? trim : '#fff', true)); });
    P.both(s => { const l = 'M8.5 -6 C15 -4 21 2 24 8 L17 13 L23 17 L13 40 C12 24 9 10 7.6 1Z'; P.fill(l, '#000', 1.7, trim); P.brush([11, 0, 15, 3, 18, 6, 20.5, 8.6], s < 0 ? 2.2 : 1.2, s < 0 ? '#fff' : shine, .5); P.brush([13, 18, 14, 25, 14, 30, 13.4, 35], 1.4, shine, .5); });
    P.line('M13 40 V72 M-13 40 V72', 1.1, trim); P.line('M0 33 V72', 2, I('l', .5)); for(let i = 0; i < 6; i++) P.line(`M-1.6 ${36 + i*6} h3.2`, .8);
    P.both(() => { for(const [x, y] of [[33, 14], [39, 19]]) P.fill(`M${x - 2.6} ${y + 1.4} L${x + 1.6} ${y - 7} L${x + 3.2} ${y + 3}Z`, I('y', .3), 1.1); });
  }
  if(what === 'hood'){ P.both(s => { P.fill('M4 0 C14 -8 27 -4 28 6 C26 16 12 19 1 17 C6 12 8 6 4 0Z', C === '#000' ? dark : C, 1.6); P.brush([10, 0, 18, -3, 24, 1, 24, 7], 1.8, shine, .5); P.line('M7 16 C8 24 7 30 8 37', 2.6); P.line('M7 16 C8 24 7 30 8 37', 1.3, trim); }); P.at(0, 48, 0, 1, () => { P.ell(0, 0, 14, 14, trim, 1.5); P.ell(0, 0, 9.4, 9.4, '#fff', 1.2); P.ell(0, 0, 4.4, 4.4, '#000', 0); }); }
  // a choker, with studs or spikes
  const k = 'M-9.4 -11 C-5 -6.4 5 -6.4 9.4 -11 L9.8 -4.6 C5 .4 -5 .4 -9.8 -4.6Z'; P.fill(k, '#000', 1.2); P.brush([-8, -7.6, -4, -4.4, 0, -4, 4, -4.8], 1, shine, .5); for(let i = -2; i < 3; i++){ const x = i*3.9, y = -4.6 - Math.abs(i)*Math.abs(i)*.75; P.fill(`M${x - 1.5} ${y} L${x} ${y + 5.4} L${x + 1.5} ${y}Z`, i < 1 ? '#fff' : I('l', .2), .8); }
}
// a hand with the wrist at 0, 0 and the fingers going up. spread 0: together. nails: an ink
function figHand(P, who, nails, spread = .1, curl = 0){
  const [a, b] = who.skin; const f = [[-4.4, -9, -2.2], [-1.5, -10.4, -.8], [1.5, -10, .7], [4.2, -8.4, 2.1]];
  f.forEach(([x, y, l], i) => { const dx = l*spread*4, ex = x + dx, ey = y - 9 + Math.abs(i - 1.3)*1.5 + curl*6; P.blob([[x, y + 3, 2.1], [x + dx*.5, y - 3 + curl*2, 1.95], [ex, ey, 1.6]], a, 1.1); P.blob([[x + .9, y + 2, .8], [ex + .7, ey + 1, .6]], b, 0); P.ell(ex, ey - .6, 1.15, 1.9, nails, .5, l*.05); });
  P.blob([[-2.6, -1, 3.6], [-2, -7.4, 4.2], [2.2, -7, 4], [2, -1, 3.6]], a, 1.2); P.fill('M2.4 1 C6 -3 6.6 -8 5.4 -11 L3 -10 C4 -6 2.4 -2 .4 1Z', b, 0);
  P.blob([[-4.4, -2.4, 2.4], [-8, -6.4, 2.1], [-8.4, -11, 1.6]], a, 1.1); P.ell(-8.4, -11.6, 1.1, 1.6, nails, .5);
  for(let i = 0; i < 3; i++) P.line(`M${-3 + i*3} -10.6 l0 1.8`, .6);
}
// a sleeve from the elbow to the wrist, ringed
function figSleeve(P, x0, y0, x1, y1, w0, w1, a, b, rings = 7){
  const pts = [[x0, y0, w0], [(x0 + x1)/2, (y0 + y1)/2, (w0 + w1)/2 + .6], [x1, y1, w1]], d = P.blob(pts, a, 1.6), dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy/l, ny = dx/l;
  P.inside(d, () => { for(let i = 0; i < rings; i++){ const t = (i + .3)/rings, cx = x0 + dx*t, cy = y0 + dy*t; P.line(`M${cx + nx*w0*1.6} ${cy + ny*w0*1.6} Q${cx + dx/l*4} ${cy + dy/l*4} ${cx - nx*w0*1.6} ${cy - ny*w0*1.6}`, l/rings*.52, b); } const s = nx > 0 ? 1 : -1; P.line(`M${x0 + nx*s*w0*.75} ${y0 + ny*s*w0*.75} L${x1 + nx*s*w1*.8} ${y1 + ny*s*w1*.8}`, w0*.62, '#000'); });
}
const FIG_POSTERS = [
  // horns, wings, chin on a hand in striped sleeves
  function rest(P, shut, who){
    const I = posterInk; P.at(52, 84, 0, 1.2, () => P.both(() => { for(let i = 0; i < 8; i++) P.fill(P.lock(12, 12 - i*2, 42, 12 - i*10, 58 - i*2.4, 34 - i*17, 14), i % 2 ? I('l', .45) : '#fff', 1.6); }));
    const h = figHead(P, who, {shut, style: P.pick(['long', 'long', 'bob']), wears: P.pick(['horns', 'horns', 'ears', 'halo']), look: -.5, blunt: P.rnd() < .5, mark: 'heart'});
    P.at(50, 54, .1, 1.16, h.back); P.at(50, 96, 0, 1.05, () => figBody(P, who, 'stripes'));
    P.at(50, 54, .1, 1.16, () => { h.face(); h.front(); });
    figSleeve(P, 96, 132, 73, 95, 11, 7, who.trim, '#000'); P.at(71.5, 92, -.42, 1.25, () => figHand(P, who, '#000', .06)); P.line('M66 97 L78 89', 5); P.line('M66 97 L78 89', 2.4, who.trim); figSleeve(P, 4, 138, 40, 118, 11, 7.5, who.trim, '#000');
  },
  // a shining high collar and a look over the shoulder
  function gloss(P, shut, who){
    const h = figHead(P, who, {shut, style: P.pick(['bob', 'side']), look: .55, up: -.5, mood: P.pick(['lips', 'o']), wears: P.pick([null, 'bow', 'phones']), blunt: P.rnd() < .6});
    P.at(47, 52, -.1, 1.32, h.back); P.at(50, 98, .04, 1.18, () => figBody(P, who, 'leather')); P.at(47, 52, -.1, 1.32, () => { h.face(); h.front(); });
  },
  // hard light, dark glasses
  function shades(P, shut, who){
    const I = posterInk, w = {...who, skin: ['#fff', '#000', '#fff'], H: '#000', dim: I('b', -.7), lit: I('l', .1), edge: who.trim, lips: '#000'}, h = figHead(P, w, {shut, style: 'long', blunt: true, shades: P.pick([I('m'), I('r'), I('y')]), mood: 'calm', wears: P.pick(['halo', 'phones', null]), rim: '#fff', ring: 0});
    P.at(49, 55, .06, 1.42, h.back); P.at(50, 105, 0, 1.2, () => figBody(P, {...w, skin: ['#fff', '#000', '#fff']}, 'leather')); P.at(49, 55, .06, 1.42, () => { h.face(); h.front(); });
  },
  // a face looking out of something's mouth
  function maw(P, shut, who){
    const I = posterInk, C = who.trim, b = P.fur(50, 62, 50, 58, 34, .09), hole = 'M50 22 C80 22 92 46 88 74 C84 104 66 116 48 114 C26 112 10 98 12 68 C14 40 26 22 50 22Z';
    P.fill(b, C, 2.2); P.inside(b, () => { P.fill('M110 0 V130 H70 C96 100 100 40 78 0Z', '#000', 0); for(let i = 0; i < 60; i++){ const a = P.span(0, 6.28), r = P.span(44, 58); P.brush([50 + Math.cos(a)*r, 62 + Math.sin(a)*r, 50 + Math.cos(a)*r + 2, 62 + Math.sin(a)*r + 2, 51 + Math.cos(a)*r*1.05, 63 + Math.sin(a)*r*1.05, 50 + Math.cos(a)*r*1.1, 62 + Math.sin(a)*r*1.1], 1.6, i % 3 ? '#000' : '#fff', .8); } });
    P.glare(24, 13, 12, I(who.iris), {rays: I('y'), dx: .2, dy: .2, iris: shut ? .3 : .6}); P.glare(74, 12, 14, I(who.iris), {rays: I('y'), dx: -.2, dy: .2, iris: shut ? .3 : .6});
    P.fill(hole, I('r', -.75), 3); P.inside(hole, () => { const h = figHead(P, who, {shut, style: 'bob', mood: 'o', look: .2, turn: -.5}); P.at(50, 74, .08, 1.22, h.back); P.at(52, 120, 0, 1.1, () => figBody(P, who, 'hood')); P.at(50, 74, .08, 1.22, () => { h.face(); h.front(); }); });
    for(let i = 0; i < 22; i++){ const a = i/22*6.2832 + .1, ca = Math.cos(a), sa = Math.sin(a), x = 50 + ca*39, y = 68 + sa*47, l = (i % 3 ? 11 : 17)*(sa < 0 ? 1.1 : sa > .75 ? .5 : .85), nx = -sa*4.4, ny = ca*4.4, d = `M${x - nx} ${y - ny} Q${x - ca*l*.5 - nx*.7} ${y - sa*l*.5 - ny*.7} ${x - ca*l} ${y - sa*l} Q${x - ca*l*.5 + nx*.8} ${y - sa*l*.5 + ny*.8} ${x + nx} ${y + ny}Z`; P.fill(d, '#fff', 1.4); P.inside(d, () => P.fill(`M${x + nx} ${y + ny} L${x - ca*l} ${y - sa*l} L${x} ${y}Z`, I('l'), 0)); }
    P.line(hole, 4.4); P.line(hole, 2, I('r'));
  },
  // a cap and a drink
  function drink(P, shut, who){
    const I = posterInk, h = figHead(P, who, {shut, style: P.pick(['bob', 'long']), wears: 'cap', look: .8, up: -.6, mood: 'o', mark: P.pick([null, 'star'])});
    P.at(45, 56, -.06, 1.2, h.back); P.at(46, 98, 0, 1.12, () => figBody(P, who, 'hood')); P.at(45, 56, -.06, 1.2, () => { h.face(); h.front(); });
    P.at(75, 92, .5, 1, () => { P.line('M0 -12 L-9 -26 L-17 -27', 3.8); P.line('M0 -12 L-9 -26 L-17 -27', 1.9, '#fff'); const d = 'M-9.5 -11 L-8 -14 H8 L9.5 -11 V21 L8 24 H-8 L-9.5 21Z'; P.fill(d, who.trim, 1.7); P.inside(d, () => { P.fill('M4 -16 H12 V26 H3Z', '#000', 0); P.fill('M-12 -4 L12 2 V15 L-12 9Z', '#fff', 1); P.brush([-7, -12, -7.4, 0, -7.4, 12, -7, 22], 2, '#fff', .4); for(let i = 0; i < 2; i++) posterGlyph(P, -4 + i*7.4, 5.6, 6.6, '#000', false); }); P.ell(0, -13, 8, 2.2, I('l', .5), 1.2); });
    figSleeve(P, 98, 138, 84, 112, 12, 8, who.coat === 'k' ? I('b') : I(who.coat), '#000', 5); P.at(80, 109, -.95, 1.2, () => { P.blob([[-1, 1, 4.6], [0, -7, 5.2], [3, -8, 4.6]], who.skin[0], 1.3); for(let i = 0; i < 4; i++) P.blob([[-5 + i*3.8, -9, 2.2], [-6.4 + i*3.6, -14.6 - (i % 3), 1.9]], who.skin[0], 1.2); for(let i = 0; i < 4; i++) P.ell(-6.5 + i*3.6, -15.4 - (i % 3), 1.2, 1.5, I('r'), .5); });
  },
  // very close: one eye, a nose and red lips
  function close(P, shut, who){
    const I = posterInk, [a, b] = who.skin, {H, dim, lit} = who;
    P.fill('M0 0H100V125H0Z', a, 0); P.fill('M62 0 H100 V125 H70 C80 112 84 104 76 94 C70 84 76 72 68 60 C60 48 70 30 62 0Z', b, 0); P.fill('M0 96 C16 112 40 124 62 125 H0Z', '#000', 0); P.brush([0, 95, 18, 112, 42, 123, 66, 126], 2.4);
    P.at(30, 44, .1, 2.75, () => { figEye(P, 0, 0, -1, 1, {...who, lid: I('m', .1)}, {shut, look: -.9, up: -.7}); if(!shut) for(let i = 0; i < 5; i++) P.brush([-5 - i*1.5, -6 + i*1.1, -7 - i*1.5, -8.6 + i*1.2, -9 - i*1.4, -9.6 + i*1.4, -11.4 - i*1.2, -9.4 + i*1.7], .9, '#000', 1); });
    P.at(84, 45, .06, 2.4, () => figEye(P, 0, 0, 1, .82, {...who, lid: I('m', .1)}, {shut, look: -.6, up: -.7}));
    P.brush([4, 24, 18, 10, 34, 12, 49, 21], 6, '#000', .4); P.brush([72, 21, 82, 14, 92, 14, 104, 20], 5, '#000', .4);
    P.fill('M58 40 C62 56 68 66 67 73 C64 79 56 80 51 77 C58 74 60 70 58 62 C57 54 56 48 58 40Z', b, 0); P.brush([49, 74, 52, 79, 60, 80, 67, 74], 2.2); P.brush([62, 77, 65, 75, 68, 74, 69, 70], 1.6); P.fill('M46 56 C48 62 50 66 50 70 L47 66Z', '#fff', 0); P.ell(50.4, 78, 3.6, 4.2, null, 2.6); P.ell(50.4, 78, 3.6, 4.2, null, 1.3); P.line('M47 77 a3.6 4.2 0 0 0 5 5', 1.3, I('y', .5));
    const R = I('r', .02); P.fill('M33 97 C41 89 49 86 55 89 C61 86 70 89 77 96 C66 99 44 100 33 97Z', I('r', -.35), 1); P.fill('M33 97 C44 100 66 99 77 96 C71 109 60 113 53 112 C45 111 38 106 33 97Z', R, 1); P.brush([31, 96.4, 44, 100.6, 64, 100, 79, 95], 2.6); P.fill('M43 103 C48 102.4 54 102.4 59 102.8 C56 105.6 47 106 43 103Z', '#fff', 0); P.fill('M62 103 l5 -1 l-3 3Z', '#fff', 0);
    P.fill(P.star(17, 76, 7, 2.8, 5, .2), '#000', 0); P.fill('M8 60 C14 57 22 57 28 60 C22 63 14 64 8 60Z', '#fff', 0);
    const f = figFringe(P, 104, -4, 8, () => 8, t => 24 - 16*Math.sin(t*3.14), .3); P.fill('M-4 -4 H104 ' + f.d + 'Z', H, 2); P.inside('M-4 -4 H104 ' + f.d + 'Z', () => { for(const [x, y] of f.cuts) P.brush([x, y, x + 1, y - 5, x + 3, y - 9, x + 6, y - 16], 2.2, dim, 1); });
    for(const s of [0, 1]) P.at(s ? 100 : 0, 0, 0, s ? -1 : 1, () => { const d = 'M-4 -4 H18 C12 22 4 44 9 70 C11 92 4 108 -4 126Z'; P.fill(d, H, 2.2); P.inside(d, () => { P.brush([12, 0, 5, 24, -1, 46, 4, 74], 4, s ? dim : lit, .7); P.brush([6, 10, 1, 30, -2, 50, 0, 90], 2.4, dim, .7); if(!s) P.brush([14.6, 2, 9, 18, 5, 32, 5, 46], 1.5, '#fff', .7); }); });
  },
  // wild hair and a shout
  function shout(P, shut, who){
    const I = posterInk, h = figHead(P, who, {shut, style: 'wild', mood: 'shout', look: -.2, wears: P.pick(['goggles', 'horns', null, 'goggles']), mark: 'fang', turn: P.span(.2, .6)});
    P.at(49, 58, -.14, 1.22, h.back); P.at(52, 101, 0, 1.12, () => figBody(P, who, 'leather')); P.at(49, 58, -.14, 1.22, () => { h.face(); h.front(); });
    figSleeve(P, -4, 136, 16, 102, 12, 8, '#000', who.trim, 4); P.at(17, 98, .12, 1.25, () => { P.blob([[-3, -2, 5], [3, -3, 5], [3, -9, 5], [-3, -9, 5]], who.skin[0], 1.4); for(let i = 0; i < 4; i++) P.blob([[-5.4 + i*3.7, -12, 2.4], [-5 + i*3.6, -6.6, 2.2]], who.skin[0], 1.2); P.blob([[-7, -4, 2.3], [0, -4.6, 2.2]], who.skin[0], 1.2); for(let i = 0; i < 4; i++) P.fill(`M${-7 + i*3.7} -13 l1.7 -6 l1.8 6Z`, I('y', .3), 1); });
  },
  // from head to boots
  function whole(P, shut, who){ P.at(8, 5, 0, .84, () => figStand(P, shut, who)); }
];
/* someone standing with their boots apart and a hand in the air, seen from below: small head, long legs, big boots. On 100 x 125 */
function figStand(P, shut, who){
  const I = posterInk, {trim, skin, H, dim, lit} = who, two = who.coat === 'k' ? I('r') : I(who.coat);
  // hair blown to one side
  P.at(48, 26, 0, 1, () => { for(let i = 0; i < 9; i++){ const y = -4 + i*4.2, L = 44 - Math.abs(i - 3)*4; P.fill(`M${2 - i*.3} ${-6 + i*1.2} C${-14 - i} ${y - 9} ${-L*.62} ${y + 9} ${-L} ${y - 5 + (i % 2)*8} C${-L*.7} ${y + 15} ${-13} ${y + 7} ${1} ${4 + i*2.2}Z`, i % 3 === 1 ? dim : H, 1.1); P.brush([-3, i*1.6, -14, y - 4, -L*.5, y + 8, -L*.86, y - 1], .9, i % 3 === 1 ? '#000' : lit, .7); } });
  // legs, far one first
  for(const s of [1, -1]){
    const hx = 50 + s*5.4, kx = 50 + s*16, ky = 82, fx = 50 + s*29, fy = 107, D = P.blob([[hx, 60, 6.4], [kx, ky, 6.6], [fx - s*1.5, fy - 6, 9.6]], '#000', 1.4, two);
    P.inside(D, () => { P.brush([hx - 4.6, 62, kx - 5.6 - s*2, 74, kx - 6, 86, fx - 9 - s*2, 101], 2.6, I('l', .2), .4); P.brush([hx + 3, 64, kx + 3, 76, kx + 4, 88, fx + 6, 101], 1.6, trim, .5); for(let i = 0; i < 3; i++) P.fill(i === 1 ? P.star(kx + s*2*i, 78 + i*9, 4.4, 1.9, 5, s*.2) : P.heart(kx - 1 + s*4*i, 76 + i*9.4, 2.7), i % 2 ? trim : I('g'), .8); P.brush([kx - 5, 84, kx, 88, kx + 4, 87, kx + 7, 83], 1, I('l')); });
    P.at(fx, fy, s*.06, s, () => { const b = 'M-10 -8 C-4 -10 6 -10 9 -7 L11 1 C17 3 21 6 21 12 V16 H-11 V4Z'; P.fill(b, two, 1.8); P.inside(b, () => { P.fill('M-14 7 C-4 3 6 6 9 14 V18 H-14Z', '#000', 0); P.brush([-7, -6, -8, -2, -8, 2, -7, 5], 1.8, '#fff', .5); }); P.fill('M-13 13.4 H22 V18.4 H-13Z', '#fff', 1.6); for(let i = 0; i < 6; i++) P.line(`M${-9 + i*5.4} 15 v3`, 1.4); P.fill('M-11 -10.6 C-4 -13 6 -13 10 -9.6 L10.6 -5 C4 -8 -4 -8 -11 -5.6Z', trim, 1.4); for(let i = 0; i < 3; i++) P.line(`M${1 + i*2.4} ${-3 + i*3} l6 -1.6`, 1.5, '#fff'); P.ell(16, 9, 2.4, 2, '#fff', 0); });
  }
  // the raised arm, then the body, then the arm on the hip
  P.blob([[58, 38, 4.4], [66, 27, 4], [69, 14, 3.4]], '#000', 1.3, two); P.brush([56, 37, 63, 27, 65, 22, 66.6, 14], 1.6, I('l', .3), .5); P.blob([[69, 15, 3.8], [69.4, 11.6, 3.8]], trim, 1.2);
  P.at(69.6, 9.4, .06, .62, () => { P.blob([[-2.6, 0, 3.4], [2.6, 0, 3.4], [2.4, -6, 3.6], [-2.4, -6, 3.6]], skin[0], 1.7); P.blob([[-3, -7, 2.1], [-3.4, -14, 1.9], [-3.6, -21, 1.5]], skin[0], 1.6); for(let i = 0; i < 3; i++) P.blob([[.2 + i*2.5, -8, 1.9], [0 + i*2.4, -4, 1.7]], skin[0], 1.4); });
  P.blob([[50, 58, 9], [50, 62, 9.6]], '#000', 1.4, two);
  const t = 'M41.4 35 C45 32.6 55 32.6 58.6 35 C60 42 58 50 58.6 58 H41.4 C42 50 40 42 41.4 35Z'; P.fill(t, who.coat === 'k' ? trim : '#fff', 1.4); P.inside(t, () => { P.fill('M62 30 V60 H53 C57 50 57 42 54 30Z', '#000', 0); posterGlyph(P, 48.6, 44, 8.6, '#000', true); });
  P.both(() => {}); for(const s of [1, -1]){ const j = `M${50 + s*3} 33 C${50 + s*8} 32 ${50 + s*12} 34 ${50 + s*13.4} 38 C${50 + s*13} 44 ${50 + s*11} 49 ${50 + s*11.6} 54 L${50 + s*6.4} 55 C${50 + s*7.4} 47 ${50 + s*6.4} 39 ${50 + s*3} 33Z`; P.fill(j, '#000', 1.5, two); P.brush([50 + s*6, 34.4, 50 + s*10, 35, 50 + s*11.6, 38, 50 + s*11, 44], s < 0 ? 1.8 : 1, s < 0 ? '#fff' : trim, .5); }
  P.line('M40.6 57.6 C46 60 54 60 59.4 57.6', 4.2); P.line('M40.6 57.6 C46 60 54 60 59.4 57.6', 2.4, I('y', .2)); P.ell(50, 59.4, 2.8, 2.6, '#fff', 1.2); P.brush([42, 61, 36, 66, 36, 72, 42, 73], 1.2, I('y', .4), .3);
  P.blob([[39, 38.6, 4.4], [29.6, 47, 4.2], [38.6, 56.6, 3.6]], '#000', 1.4, two); P.brush([37, 36.6, 31, 41, 27, 44, 27.4, 49], 1.7, I('l', .3), .5); P.blob([[39, 56.4, 3.6], [41.6, 58, 3]], skin[0], 1.2);
  P.at(50, 22.6, .1, .47, () => { const h = figHead(P, who, {shut, style: 'bob', long: 24, mood: 'shout', look: .1, turn: .35, wears: P.pick(['horns', 'bow', 'ears']), eyes: 1.12}); P.blob([[0, 20, 7.6], [0, 30, 8]], skin[1], 2); P.line('M-8 27 C-3 31 3 31 8 27', 5); h.face(); h.front(); });
}
