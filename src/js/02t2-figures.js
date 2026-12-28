/* The people on the posters of Neon crossing and Hoarding: long, sharp and half machine. Drawn with the pen and the inks of
   02t-posters.js: thin lines, black as the main colour, and airbrushed metal. Metal is a run of inks along the edges of the colour cube
   (black, violet, lavender, white and so on), so it stays clean whatever the palette.
   A head is drawn round the point between its eyes, about 36 wide, looking `turn` to the right (-1 to 1). */
const POSTER_RAMPS = {chrome:'kblw', fire:'kryw', rose:'krmw', orchid:'kbmw', acid:'kgyw', ice:'kglw'};
const posterTone = (ramp, t) => {   // t from 0 (black) to 1 (white) along a ramp
  const s = POSTER_RAMPS[ramp], q = Math.max(0, Math.min(.9999, t))*3, i = Math.floor(q), f = q - i, C = {k:[0,0,0], w:[1,1,1], r:[1,0,0], g:[0,1,0], b:[0,0,1], m:[1,0,1], y:[1,1,0], l:[0,1,1]};
  return 'rgb(' + C[s[i]].map((v, n) => Math.round(255*(v + (C[s[i + 1]][n] - v)*f))).join() + ')';
};
// an airbrushed run: stops are [place, tone]. Every corner of the ramp in between gets a stop of its own, so the colours stay on it
function posterRun(g, ramp, stops){
  stops.forEach(([p, t], i) => { g.addColorStop(p, posterTone(ramp, t)); const n = stops[i + 1]; if(!n || n[0] - p < .001) return; for(const c of [1/3, 2/3]) if((t - c)*(n[1] - c) < 0) g.addColorStop(p + (n[0] - p)*(c - t)/(n[1] - t), posterTone(ramp, c)); }); return g;
}
const RUN_METAL = [[0, .1], [.16, .95], [.3, .62], [.47, .42], [.5, .02], [.62, .2], [.8, .5], [.93, .82], [1, .3]], RUN_GLOSS = [[0, .02], [.3, .06], [.42, .7], [.48, .95], [.54, .6], [.66, .08], [1, .02]], RUN_SOFT = [[0, .95], [.35, .72], [.7, .4], [1, .08]];
const figRun = (P, x0, y0, x1, y1, ramp, stops) => posterRun(P.c.createLinearGradient(x0, y0, x1, y1), ramp, stops);
const figOrb = (P, x, y, r, ramp, stops, dx = -.35, dy = -.4) => posterRun(P.c.createRadialGradient(x + r*dx, y + r*dy, r*.04, x, y, r*1.02), ramp, stops || [[0, 1], [.18, .8], [.5, .42], [.78, .08], [.9, .1], [1, .55]]);
const cubicAt = (b, t) => { const u = 1 - t, q = k => u*u*u*b[k] + 3*u*u*t*b[k + 2] + 3*u*t*t*b[k + 4] + t*t*t*b[k + 6]; return [q(0), q(1)]; };
/* hair, cables, feathers: blades laid side by side between two curves A and B ([x0, y0, .. x3, y3]), each ending in a point.
   o: ramp, tone (0 to 1), gloss (where the light crosses, 0 to 1), ragged, line, over (how far each lies over the next) */
function figBlades(P, A, B, n, o = {}){
  const ramp = o.ramp || 'chrome', tone = o.tone ?? .2, gl = o.gloss ?? .3, rag = o.ragged ?? .2, mix = u => A.map((a, i) => a + (B[i] - a)*u), order = [...Array(n).keys()]; if(o.flip) order.reverse();
  for(const i of order){
    const u = (i + .5)/n, w = (1 + (o.over ?? .5))/n/2, L = mix(u - w), R = mix(u + w), M = mix(u + P.span(-.2, .2)/n), end = 1 - rag*P.rnd(), j = P.span(-.06, .06), lift = P.span(-.1, .1), N = 14; let a = '', b = '';
    for(let k = 0; k <= N; k++){ const t = k/N*end, s = Math.pow(1 - k/N, .55), [mx, my] = cubicAt(M, t), [lx, ly] = cubicAt(L, t), [rx, ry] = cubicAt(R, t); a += (k ? 'L' : 'M') + `${mx + (lx - mx)*s} ${my + (ly - my)*s}`; b = `L${mx + (rx - mx)*s} ${my + (ry - my)*s}` + b; }
    const [x0, y0] = cubicAt(M, 0), [x1, y1] = cubicAt(M, end), T = v => Math.max(0, Math.min(1, v)), g = gl + j;
    P.fill(a + b + 'Z', figRun(P, x0, y0, x1, y1, ramp, [[0, T(tone*.35)], [T(g - .16), T(tone + lift)], [T(g - .03), T(tone + .5 + lift)], [T(g + .02), T(tone + .62)], [T(g + .07), T(tone + .35)], [T(g + .2), T(tone*.7 + lift)], [.86, T(tone + .12 + lift)], [1, T(tone + .3)]].map((s, k, all) => [Math.max(s[0], k ? all[k - 1][0] : 0), s[1]])), o.line ?? .45);
  }
}
const FIG_SKINS = [['#fff', ['l', .1], ['b', .1]], ['#fff', ['l', .35], ['m', .2]], [['l', .55], ['b', .15], ['b', -.5]], [['y', .7], ['y', -.12], ['r', -.3]], [['y', -.28], ['r', -.62], ['r', -.8]], [['b', -.45], '#000', '#000']];
const figPick = P => {   // one person: skin (light, shade, deep), ramps for hair and metal, and an ink for marks
  const I = posterInk, {pick} = P, ink = v => typeof v === 'string' ? v : I(...v), skin = pick([0, 0, 1, 1, 2, 3, 4, 5]), hair = pick(['chrome', 'fire', 'rose', 'orchid', 'acid', 'ice', 'chrome', 'fire']);
  return {skin: FIG_SKINS[skin].map(ink), dark: skin === 5, hair, tone: pick([.02, .02, .3, .3, .12, .42]), metal: pick(['chrome', 'chrome', 'chrome', 'rose', 'fire', 'orchid']), trim: I(pick(['r', 'r', 'g', 'm', 'y'])), iris: pick(['fire', 'acid', 'rose', 'ice', 'orchid'])};
};
// a narrow eye. x, y: its middle; s: 1 for the one on the right; o.look -1 to 1, o.open 0 to 1.4, o.blank: no pupil
function figEye(P, x, y, s, k, who, o = {}){
  const I = posterInk, h = o.shut ? 0 : (o.open ?? 1); P.at(x, y, 0, s*k, () => {
    const e = `M-5 1.9 C-3.6 ${.2 - 1.6*h} -1.4 ${-.2 - 2.9*h} 1.6 ${-.5 - 2.7*h} C3.8 ${-.6 - 2.3*h} 5.4 -2.2 6.6 -1.9 C5.6 1.2 3 2.9 .2 3 C-2 3 -3.8 2.6 -5 1.9Z`;
    if(!o.shut){ P.fill(e, who.dark ? '#000' : '#fff', 0); P.inside(e, () => {
      const ix = (o.look || 0)*s*1.9 + .5, iy = -.1; if(o.blank) P.fill(e, figRun(P, 0, -4, 0, 3, who.iris, [[0, .5], [1, 1]]), 0);
      else { P.ell(ix, iy, 2.9, 3.5, figRun(P, 0, iy - 3.5, 0, iy + 3.5, who.iris, [[0, .02], [.4, .2], [.62, .5], [1, .92]]), .5); P.ell(ix, iy, 1.75, 2.2, null, .28, '#000'); P.ell(ix, iy, .62, 1.7, '#000', 0); P.ell(ix - 1.2*s, iy - 1.5, .62, .8, '#fff', 0); P.line(`M${ix - 1.8} ${iy + 1.7} A2.4 2.8 0 0 0 ${ix + 1.8} ${iy + 1.7}`, .35, '#fff'); }
      P.fill('M-7 -6 H9 V-1.6 C5 -2.6 0 -2.9 -5.4 1.4Z', who.skin[1], 0); }); }
    const y0 = o.shut ? 1.4 : -.5 - 2.7*h;   // the lid: a wedge that ends in a long wing
    P.fill(o.shut ? 'M-5.4 1.4 C-2 3.6 3 3.4 7 -.6 L11.4 -3.4 L7.6 1.2 C3.4 4.6 -2.4 4.6 -5.4 1.4Z' : `M-6 2.8 C-4 ${.2 - 1.6*h} -1.6 ${y0 + .1} 1.6 ${y0 - .5} C4 ${y0 - .4} 6 -3.2 7.4 -3.4 L12.6 -6.2 L8.4 -1.6 L10.6 -1.6 L6.8 -.2 C5.6 -1.8 3.6 ${y0 + 1.1} 1.4 ${y0 + 1.2} C-1.4 ${y0 + 1.5} -3.6 ${1 - .8*h} -6 2.8Z`, '#000', 0);
    P.brush([-3.6, 2.7, -1, 3.8, 3, 3.6, 7.6, .4], .55); P.brush([-3.4, -2.2 - 1.2*h, 0, -5.4 - h, 4, -5 - .6*h, 8, -5.2], .5);
    P.fill(`M3 4.4 L4 4.2 L4.8 ${o.tear || 7}Z`, '#000', 0);
  });
}
/* the face: back() is what goes behind the neck, face() the face itself, front() hair and headgear over it.
   o: turn, tilt of the mouth, look, open, shut, style (hair), wears, mark, half (a machine half), eyes (false: none) */
function figHead(P, who, o = {}){
  const I = posterInk, {c} = P, [lit, shade, deep] = who.skin, X = o.turn || 0, near = -1, f = X*3.4;
  // an oval that narrows to a small chin; on the far side the cheekbone shows
  const face = `M-17 -14 C-17.8 -4 ${-17.2 + X} 4 ${-15.2 + X*1.4} 11 C${-13.6 + X*2} 17.4 ${-7.4 + X*3.6} 25.4 ${-2.4 + X*4.6} 29.4 C${-.8 + X*4.8} 30.6 ${1 + X*4.8} 30.6 ${2.6 + X*4.6} 29.2 C${8 + X*3.2} 24.6 ${12.4 + X*1.4} 18 ${14.4 + X*.4} 11.4 C${15.8 - X*.6} 7.6 ${17.4 - X*.6} 4 ${16.4 - X*1.6} -1 C17.4 -6 17.4 -10 17 -14 C17 -38 -17 -38 -17 -14Z`;
  const metal = (x0, y0, x1, y1, run = RUN_METAL, r = who.metal) => figRun(P, x0, y0, x1, y1, r, run);
  const H = {ramp: who.hair, tone: who.tone}, style = o.style || 'sheet';
  return {
    back(){
      if(style === 'sheet' || style === 'veil') for(const s of [-1, 1]) figBlades(P, [2*s, -30, 26*s, -34, 25*s, 6, 25*s, 78], [14*s, -28, 34*s, -20, 38*s, 20, 42*s, 92], 7, {...H, tone: who.tone*.5, gloss: .42, flip: s < 0});
      if(style === 'bob') for(const s of [-1, 1]) figBlades(P, [2*s, -30, 20*s, -34, 22*s, 0, 16*s, 34], [10*s, -30, 32*s, -26, 33*s, 6, 25*s, 38], 6, {...H, tone: who.tone*.5, gloss: .45, ragged: .08});
      if(style === 'crest') figBlades(P, [-16, -22, -30, -48, -26, -66, -50, -84], [16, -22, 30, -48, 26, -66, 50, -84], 15, {...H, gloss: .4, ragged: .45});
      if(style === 'wind') figBlades(P, [6, -32, 26, -46, 52, -30, 96, -52], [10, 14, 34, 10, 54, 28, 88, 20], 14, {...H, gloss: .3, ragged: .4});
    },
    face(){
      P.fill(face, lit, .7);
      P.inside(face, () => {
        // shade: one hard edge down the far side, leaving a sharp piece of light on the cheek
        P.fill(`M22 -40 H${4 + f} C${7 + f} -26 ${10 + f} -14 ${9.6 + f} -7 L${15.4 + f*.6} -4.6 L${12.4 + f*.7} 6 L${7.4 + f} 3.4 C${8.4 + f} 9 ${8.6 + f*1.1} 14 ${6.4 + f*1.3} 19 C${5.4 + f*1.4} 23 ${3.4 + f*1.5} 27 ${1 + f*1.6} 33 H26Z`, shade, 0);
        P.fill(`M24 -20 C${16 + f*.2} 0 ${13 + f*.6} 13 ${8 + f} 21 L${4 + f*1.3} 30 H28Z`, metal(8 + f, 0, 18, 6, [[0, .34], [.4, .1], [.72, .02], [.86, .7], [1, .95]], 'chrome'), 0);        // the edge turns to metal, with light from behind
        P.fill('M-24 -40 H24 V-12 L15 -4 L11 -14 L6 -5.4 L2 -15 L-3 -6.4 L-7 -15 L-11 -4.6 L-14 -13 L-18 -2 H-24Z', shade, 0);     // under the hair
        P.fill(`M-14 7.4 L${-6 + f} 5.6 L${-9 + f*.8} 9.4Z`, I('w'), 0);
      });
      P.line(face, .7);
      // nose: a wedge of shade and two small marks. Mouth: narrow, glossy
      const nx = f*1.5; P.fill(`M${nx*.62 + 1.2} -1 C${nx*.8 + 1.4} 5 ${nx + 1.8} 9 ${nx + 2.4} 12 C${nx + 1.6} 13.8 ${nx - .6} 14 ${nx - 1} 13.2 L${nx + .2} 11.6 C${nx*.9} 7 ${nx*.7 + .4} 3 ${nx*.62 + 1.2} -1Z`, shade, 0); P.brush([nx - 1.6, 13, nx - .4, 14, nx + 1, 14, nx + 2.6, 12.4], .7); P.fill(`M${nx - .4} 9 l.7 3 l-1.2 -.4Z`, '#fff', 0);
      if(o.mouth !== 0){ const lip = who.dark ? posterTone(who.metal, .6) : who.lip || I('r', -.25); P.at(f*1.42, 20, (o.sneer || 0), 1, () => {
        P.fill('M-4.4 .3 C-2.8 -1.2 -1.2 -2 -.5 -1.7 L.2 -1.2 L.9 -1.7 C1.7 -2 3 -1.1 4.4 .1 C2 .3 -2 .5 -4.4 .3Z', lip, 0); P.fill('M-3.6 .5 C-1.6 .8 1.8 .7 3.8 .3 C2.8 2.6 1.4 3.1 .2 3.1 C-1.2 3.1 -2.6 2.4 -3.6 .5Z', who.dark ? posterTone(who.metal, .4) : I('r', -.55), 0);
        P.brush([-5.2, .1, -2, .9, 2, .7, 5.2, -.5], .7); P.fill('M-1.4 1.7 L.8 1.6 L.4 2 L-1 2.1Z', posterInk('m', .6), 0); P.brush([-1.6, 4.6, 0, 5.2, 1, 5, 2, 4.4], .5); }); }
      if(o.eyes !== 0) for(const s of [1, -1]) figEye(P, 8.3*s + f*.95, 0, s, (s*X > 0 ? 1 - .22*Math.abs(X) : 1)*1.05, who, o);
      if(o.eyes !== 0) for(const s of [1, -1]) P.at(8.3*s + f*.95, -7.6, 0, s, () => P.brush([-4.6, 1.8, -1, -.6, 4, -1.8, 9, -1.4], 1, '#000', .35));
      // marks: a line and a stone on the forehead, seams on the cheek
      const m = o.mark || 'seam'; if(m === 'seam' || m === 'all'){ P.line(`M${-15.4 + f*.4} 3 L${-10 + f*.6} 8 L${-9 + f*.9} 17 L${-5 + f*1.3} 25`, .45, deep); P.ell(-10 + f*.6, 8, .8, .8, who.trim, .35); P.ell(-9 + f*.9, 17, .55, .55, '#000', 0); }
      if(m === 'stone' || m === 'all') P.at(f*1.1, -15, 0, 1, () => { P.fill('M0 -7 L1.9 0 L0 7 L-1.9 0Z', metal(-2, -6, 2, 6), .5); P.line('M0 7 V10 M-3.6 0 H-5.6 M3.6 0 H5.6', .4, deep); P.ell(0, 0, .8, .8, who.trim, 0); });
      if(m === 'bars'){ for(const s of [-1, 1]) for(let i = 0; i < 3; i++) P.fill(`M${8.3*s + f - 2.6 + i*2} 6 h1 l-.2 ${9 - Math.abs(i - 1)*3} h-.6Z`, who.trim, 0); }
    },
    ear(s = -1){   // a machine where the ear would be: rings, a fin, a cable
      P.at(17*s + X*1.2, 2, 0, s, () => { P.fill('M0 -8 L5 -11 L15 -34 L9 -2 L6 9 L0 8Z', metal(2, -30, 10, 8), .5); P.ell(1.6, 0, 5, 7, '#000', .5); P.ell(2, 0, 4, 5.8, metal(-2, -6, 5, 6), .4); P.ell(2.4, 0, 2.5, 3.8, '#000', .4); P.ell(2.6, 0, 1.2, 2, who.trim, 0); });
    },
    front(){
      if(style === 'crest'){ P.fill('M-17.6 -6 C-20 -40 20 -40 17.6 -6 L14.6 -15 C10 -21 4 -22 0 -15 C-4 -22 -10 -21 -14.6 -15Z', metal(-12, -34, 10, -8, RUN_GLOSS, who.hair), .6); return; }
      if(style === 'bare'){ return; }
      const long = style === 'sheet' || style === 'veil';
      for(const s of [1, -1]){   // the locks beside the face, then the fringe
        figBlades(P, [6*s, -33, 19*s, -30, (15.4 + s*X)*s, -4, (long ? 13.6 : 13)*s + X*2, long ? 46 : 25], [10*s, -34, 25*s, -32, 25*s, 2, (long ? 24 : 20)*s, long ? 66 : 33], long ? 5 : 5, {...H, gloss: .3, ragged: long ? .25 : .12, flip: s > 0});
      }
      P.fill('M-18 -3 C-22 -43 22 -43 18 -3 L15.6 -15 C10 -24 -10 -24 -15.6 -15Z', figRun(P, -6, -38, 4, -12, who.hair, [[0, Math.min(1, who.tone + .25)], [.4, who.tone*.8], [1, 0]]), .6);
      if(style === 'wind') figBlades(P, [-17, -8, -16, -38, 10, -42, 26, -8], [2, -37, 14, -44, 32, -34, 48, -14], 11, {...H, gloss: .32, ragged: .3});
      else if(style === 'veil'){ for(const s of [-1, 1]) figBlades(P, [0, -36, 3*s, -30, 3*s, -20, 1*s, -4], [0, -36, 21*s, -36, 21*s, -14, 16.6*s, 1], 9, {...H, gloss: .5, ragged: .06, over: .8, flip: s > 0}); }
      else { figBlades(P, [3, -36, -16, -37, -20, -18, -18, 2], [4, -36, 9, -28, 8, -14, 3, -5], 10, {...H, gloss: .45, ragged: .3, over: .7}); figBlades(P, [4, -36, 10, -28, 11, -14, 6, -5], [4, -36, 21, -37, 22, -16, 18, 2], 6, {...H, gloss: .45, ragged: .25, over: .7, flip: true}); }
    }
  };
}
// neck, high collar and sloping shoulders, round the point between the collar bones. Black, with light sliding over it
function figBust(P, who, o = {}){
  const I = posterInk, metal = (x0, y0, x1, y1, run = RUN_METAL, r = who.metal) => figRun(P, x0, y0, x1, y1, r, run), [lit, shade] = who.skin;
  const n = 'M-6.4 -26 C-6 -14 -6.6 -8 -11 -3 L0 8 L11 -3 C6.6 -8 6 -14 6.4 -26Z'; P.fill(n, lit, .6); P.inside(n, () => { P.fill('M-8 -28 H12 V8 H4 C6 -4 4 -12 -7 -17Z', shade, 0); P.fill('M6 -28 H14 V6 H7Z', '#000', 0); });
  const t = 'M-9 -5 C-20 1 -34 3 -42 13 C-48 22 -50 44 -51 72 H51 C50 44 48 22 42 13 C34 3 20 1 9 -5 L0 9Z'; P.fill(t, '#000', .7); P.line(t, .7, who.trim);
  P.inside(t, () => {
    P.fill('M-60 70 V10 C-44 2 -34 2 -26 1 C-36 10 -40 30 -40 74Z', metal(-52, 18, -34, 30, [[0, .3], [.3, .96], [.42, .6], [.58, .2], [1, .02]]), 0); P.fill('M60 70 V20 C50 8 40 8 34 6 C44 16 45 40 45 74Z', metal(40, 20, 56, 30, [[0, .02], [.4, .3], [.7, .8], [1, .4]]), 0);
    for(let i = 0; i < 6; i++) P.both(s => P.brush([5 + i*1.5, 12 + i*6, 16 + i*2, 10 + i*7, 26, 14 + i*8, 34 - i, 24 + i*9], 1.5, posterTone(who.metal, s < 0 ? .62 - i*.05 : .32), .6));   // ribs of light
    P.fill('M-2.6 8 L0 4 L2.6 8 L1.4 74 H-1.4Z', metal(-2.4, 0, 2.4, 0), .4); P.both(() => { P.line('M9 -4 C14 8 14 30 11 74', .5, who.trim); P.line('M30 4 C38 14 38 40 36 74', .45, posterTone(who.metal, .5)); });
    P.at(0, 26, 0, 1, () => figSigil(P, 0, 0, 8.4, who.trim, who.metal, o.sigil ?? 1));
  });
  // the collar: plates that stand up round the neck
  P.both(s => { for(let i = 0; i < 3; i++){ const q = `M${2 + i} ${8 - i*2.4} L${10 + i*4.4} ${-3 - i*2} L${12 + i*6} ${-15 - i*3.4} L${15 + i*6.6} ${-1 - i*1.6} L${9 + i*4} ${9 - i}Z`; P.fill(q, i === 1 ? '#000' : metal(4 + i*3, -10, 20 + i*4, 4, s < 0 ? RUN_METAL : [[0, .02], [.5, .3], [.8, .7], [1, .1]]), .6); if(i === 1) P.line(q, .45, who.trim); } });
}
// a sign with no meaning: rings, ticks and points round a middle
function figSigil(P, x, y, r, ink, ramp, kind = 1, w = 1){
  P.at(x, y, 0, r/10, () => { const l = .5*w*10/r*Math.max(.8, r/14); P.ell(0, 0, 9, 9, null, l*1.3, ink); P.ell(0, 0, 7.4, 7.4, null, l*.6, ink); for(let i = 0; i < 24; i++) if(i % 6) P.at(0, 0, i*Math.PI/12, 1, () => P.line(`M0 -7.4 V${i % 3 ? -8.2 : -9}`, l*.7, ink));
    if(kind === 1){ for(let i = 0; i < 3; i++) P.at(0, 0, i*2.0944, 1, () => P.fill('M0 -13 L1.5 -3 L0 -1.4 L-1.5 -3Z', ink, 0)); P.ell(0, 0, 2.6, 2.6, '#000', l, ink); P.ell(0, 0, 1, 1, ink, 0); }
    else if(kind === 2){ for(let i = 0; i < 3; i++) P.at(0, 0, i*2.0944, 1, () => { P.line('M0 -7.4 L6.4 3.7', l*1.2, ink); P.ell(0, -7.4, 1.4, 1.4, ink, 0); P.fill('M-.8 -9 L0 -15 L.8 -9Z', ink, 0); }); P.fill('M-4 0 C-2 -2.6 2 -2.6 4 0 C2 2.6 -2 2.6 -4 0Z', null, l, ink); P.ell(0, 0, 1.2, 1.2, ink, 0); }
    else { P.line('M-3.4 -12 V5 M3.4 -5 V12 M-9 0 C-5 -7 5 7 9 0', l*1.5, ink); P.fill('M-3.4 5 l-1.8 3 l1.8 5 l1.8 -5Z M3.4 -5 l-1.8 -3 l1.8 -5 l1.8 5Z', ink, 0); } });
}

// a blade from the middle out: a feather, a spike, a petal
function figSpike(P, x, y, a, r0, r1, w, ramp, o = {}){ P.at(x, y, a, 1, () => { const b = o.bend || 0, m = r0 + (r1 - r0)*(o.belly ?? .35), d = `M${-w*(o.root ?? .3)} ${-r0} C${-w*1.1} ${-m} ${-w*.5 + b*.5} ${-(m + r1)/2} ${b} ${-r1} C${w*.5 + b*.5} ${-(m + r1)/2} ${w*1.1} ${-m} ${w*(o.root ?? .3)} ${-r0}Z`; P.fill(d, o.along ? figRun(P, 0, -r0, 0, -r1, ramp, o.along) : figRun(P, -w, -m, w, -m, ramp, o.run || RUN_METAL), o.line ?? .5, o.edge); if(o.rib) P.line(`M0 ${-r0} Q${b*.2} ${-m} ${b*.96} ${-r1*.97}`, .4, o.rib); }); }
// a fan of them from angle a0 to a1 (0 is up)
function figFan(P, x, y, a0, a1, r0, r1, n, w, ramp, o = {}){ const mid = (n - 1)/2, list = [...Array(n).keys()].sort((a, b) => Math.abs(b - mid) - Math.abs(a - mid)); for(const i of o.row ? list.sort((a, b) => a - b) : list){ const t = n > 1 ? i/(n - 1) : .5, k = o.shape ? o.shape(t) : 1; figSpike(P, x, y, a0 + (a1 - a0)*t, r0, r1*k, w, ramp, {...o, bend: (o.bend || 0)*(o.mirror ? Math.sign(t - .5) : 1)}); } }
// a ring of metal seen at a slant, w thick
function figRing(P, x, y, rx, ry, w, ramp, o = {}){ const d = new Path2D(); d.ellipse(x, y, rx, ry, o.turn || 0, o.from || 0, o.to || 6.2832); P.line(d, w + 1, '#000'); P.line(d, w, figRun(P, x - rx, y - ry, x + rx, y + ry, ramp, [[0, .9], [.2, .5], [.38, .1], [.5, .8], [.6, .35], [.8, .05], [1, .7]])); if(o.trim) P.line(d, w*.18, o.trim); }
const FIG_WEARS = {
  visor(P, who, X){ const f = X*3.4, d = `M-19 -8 C-8 ${-12} 8 -12 19 -8 L20 0 C14 6 ${6 + f} 8 ${1.4 + f} 4.4 C${-4 + f} 8 -14 6 -20 0Z`; P.fill(d, figRun(P, -16, -10, 14, 8, who.iris, [[0, .1], [.25, .45], [.36, .95], [.42, .5], [.7, .3], [1, .02]]), .8); P.inside(d, () => { P.fill('M-22 -13 H22 V-7 C8 -10 -8 -10 -22 -5Z', '#000', 0); for(let i = 0; i < 5; i++) P.line(`M-20 ${-3 + i*2} H20`, .22, '#000'); P.fill('M-13 -10 L-9 -10 L-15 8 L-18 8Z M-7 -10 L-6 -10 L-12 8 L-13 8Z', '#fff', 0); }); P.line(d, .8); P.ell(11, -1.4, 2.6, 2.6, null, .5, '#fff'); P.line('M11 -5.4 V-4 M7 1 L8.4 .2 M15 1 L13.6 .2', .4, '#fff'); },
  crown(P, who){ figFan(P, 0, -12, -1.05, 1.05, 24, 62, 11, 3.4, who.metal, {shape: t => .72 + .5*Math.pow(1 - Math.abs(t - .5)*2, 1.4) + (Math.round(t*10) % 2 ? -.16 : 0), belly: .2}); P.fill('M-19 -15 C-14 -27 14 -27 19 -15 L17.6 -11 C10 -21 -10 -21 -17.6 -11Z', figRun(P, -16, -24, 14, -12, who.metal, RUN_METAL), .6); P.fill('M0 -28 L2.6 -20.6 L0 -13 L-2.6 -20.6Z', who.trim, .6); P.fill('M0 -26 L1 -20.6 L-.8 -20Z', '#fff', 0); },
  horns(P, who){ P.both(s => { const d = 'M9 -29 C14 -42 34 -42 35 -62 C36 -74 28 -82 18 -88 C44 -84 52 -62 44 -46 C38 -34 24 -28 17 -21Z'; P.fill(d, figRun(P, s > 0 ? 46 : 14, -50, s > 0 ? 12 : 44, -44, who.metal, RUN_METAL), .7); P.inside(d, () => { for(let i = 0; i < 13; i++) P.brush([12 + i*2.6, -46 - i*2.6, 20 + i*2, -40 - i*3, 26 + i*2, -36 - i*3.2, 36 + i*1.4, -32 - i*3.4], .6); }); }); },
  halo(P, who){ P.ell(0, -8, 38, 38, null, 2.2, '#000'); P.ell(0, -8, 38, 38, null, 1.2, who.trim); P.ell(0, -8, 42, 42, null, .5, who.trim); for(let i = 0; i < 36; i++) P.at(0, -8, i*Math.PI/18, 1, () => i % 3 ? P.line('M0 -42 V-44', .4, who.trim) : P.fill('M0 -53 L1.1 -44 L0 -39 L-1.1 -44Z', i % 9 ? who.trim : '#fff', .3)); },
  helmet(P, who, X){ const f = X*3, d = `M-19 2 C-24 -44 24 -44 19 2 L15 -8 C10 -19 ${4 + f} -16 ${f} -8 C${-4 + f} -16 -10 -19 -15 -8Z`; P.fill(d, figRun(P, -20, -34, 18, -4, who.metal, [[0, .1], [.2, .5], [.3, .98], [.38, .5], [.5, .06], [.7, .2], [.86, .55], [1, .05]]), .7); P.inside(d, () => { P.fill(`M${f - 2.4} -44 L${f + 2.4} -44 L${f + 1} -8 H${f - 1}Z`, '#000', 0); P.line(`M${f} -40 V-10`, .7, who.trim); P.both(() => { P.line('M8 -36 C16 -26 18 -14 17 -2', .5); P.line('M12 -30 C16 -24 17.4 -16 17 -8', .9, who.trim); }); }); P.at(f*.8, -30, 0, 1, () => figSpike(P, 0, 0, 0, 0, 34, 3, who.metal)); P.both(() => { figSpike(P, 17, -14, .5, 0, 36, 3.6, who.metal, {bend: 5}); P.ell(18, -6, 4.4, 6.4, figOrb(P, 18, -6, 6, who.metal), .6); P.ell(18, -6, 1.6, 2.4, who.trim, .4); }); },
  blind(P, who, X){ const f = X*3.4, d = 'M-18.4 -6 C-8 -9 8 -9 18.4 -6 L18 5 C8 8 -8 8 -18 5Z'; P.fill(d, '#000', .7, who.trim); P.brush([-16, -4, -6, -6.4, 4, -6.4, 12, -5], 1, posterTone(who.metal, .6), .6); P.at(f, 0, 0, 1, () => { P.fill('M-7 0 C-3 -5 3 -5 7 0 C3 5 -3 5 -7 0Z', null, .7, who.trim); P.ell(0, 0, 2.4, 2.4, who.trim, 0); P.ell(0, 0, 1, 1, '#000', 0); for(let i = 0; i < 7; i++) P.at(0, 0, -1.05 + i*.35, 1, () => P.line('M0 -5 V-8.6', .5, who.trim)); P.line('M0 5 V15', .6, who.trim); }); },
  mask(P, who, X){ const f = X*3.4, d = `M-16.4 5 C-9 8 ${-4 + f} 7 ${f} 4.4 C${4 + f} 7 9 8 16 5 C16 14 ${10 + f} 24 ${3 + f*1.4} 32 L${f*1.4} 34 L${-3 + f*1.4} 32 C${-10 + f} 24 -16 14 -16.4 5Z`; P.fill(d, figRun(P, -14, 6, 12, 26, who.metal, RUN_METAL), .7); P.inside(d, () => { P.fill(`M${f - 1.4} 4 h2.8 l1 32 h-4.8Z`, '#000', 0); for(let i = 0; i < 5; i++) P.both(s => P.fill(`M${3 + s*f} ${12 + i*3.4} L${12 - i*1.4 + s*f} ${10 + i*3} L${11 - i*1.4 + s*f} ${11.2 + i*3} L${3 + s*f} ${13.6 + i*3.4}Z`, '#000', 0)); P.line(`M${f} 6 V34`, .6, who.trim); }); P.both(() => { P.ell(15, 13, 4, 4.8, '#000', .6); P.ell(15, 13, 2.8, 3.4, figOrb(P, 15, 13, 3.4, who.metal), .4); for(let i = 0; i < 3; i++) P.line(`M${17 + i} ${15 + i} C${26 + i*2} ${22 + i*2} ${22 + i*2} 36 ${15 + i*3} ${48 - i*2}`, 1.7 - i*.2); for(let i = 0; i < 3; i++) P.line(`M${17 + i} ${15 + i} C${26 + i*2} ${22 + i*2} ${22 + i*2} 36 ${15 + i*3} ${48 - i*2}`, .7, i === 1 ? who.trim : posterTone(who.metal, .6)); }); },
};
// head and shoulders. o: what figHead takes, and x, y, k, tilt, wears (a list), sigil, ear
function figShot(P, shut, who, o = {}){
  const h = figHead(P, who, {...o, shut}), X = o.turn || 0, x = o.x ?? 50, y = o.y ?? 52, k = o.k ?? 1.2, w = o.wears || [], at = f => P.at(x, y, o.tilt || 0, k, f);
  at(() => { if(w.includes('halo')) FIG_WEARS.halo(P, who, X); h.back(); if(w.includes('crown')) FIG_WEARS.crown(P, who, X); }); if(o.body !== 0) P.at(x + (o.bx || 0), y + 40*k*(o.neck ?? .92), 0, k*.9, () => figBust(P, who, o));
  at(() => { h.face(); if(o.ear !== 0){ h.ear(-1); } h.front(); for(const n of w) if(n !== 'halo' && n !== 'crown') FIG_WEARS[n](P, who, X); });
}
// the head from the side, looking left
function figProfile(P, who, o = {}){
  const [lit, shade, deep] = who.skin, H = {ramp: who.hair, tone: who.tone}, metal = (x0, y0, x1, y1, run = RUN_METAL) => figRun(P, x0, y0, x1, y1, who.metal, run);
  if(!o.bald) figBlades(P, [-6, -34, 30, -46, 40, -20, 46, 40], [4, 0, 14, 6, 14, 30, 8, 60], 13, {...H, gloss: .35, ragged: .3});
  const n = 'M2 14 C2 26 -2 34 -8 44 L26 50 C20 38 18 22 20 8Z'; P.fill(n, lit, .6); P.inside(n, () => { P.fill('M-10 52 L4 12 L30 0 V54 H12 C12 40 10 30 2 24Z', shade, 0); P.fill('M16 4 H30 V54 H20Z', '#000', 0); });
  const f = 'M-12 -26 C-16.6 -20 -17.4 -13 -16.6 -7 C-16.8 -4.6 -18 -3 -19.4 1 C-20.6 4.6 -23.4 8 -23.6 9.4 C-23.6 10.6 -20.6 10.8 -20.2 11.8 C-20 13 -22.2 14 -22.2 15.2 C-22.2 16 -20.4 16.2 -20.4 16.8 C-20.4 17.6 -21.6 18.2 -21 19.4 C-19.6 21 -19 21.4 -19 23.4 C-19 27 -15 28 -11 26.6 C-2 23 6 17 10 9 C16 -2 14 -20 4 -30Z'; P.fill(f, lit, .7);
  P.inside(f, () => { P.fill('M16 -34 V14 C8 22 -2 28 -14 29 C-8 22 -4 16 -3.4 9 L-9 5 L-1.6 1 C-.6 -10 -2 -22 -6 -32Z', shade, 0); P.fill('M16 -10 C12 8 2 20 -12 28 L20 30Z', metal(0, 8, 12, 20, [[0, .3], [.5, .04], [.8, .7], [1, .95]]), 0); P.fill('M-24 -36 H12 V-6 L4 -12 L0 -3 L-5 -13 L-9 -5 L-13 -14 L-18 -8Z', shade, 0); });
  P.line(f, .7); if(o.shut) P.brush([-16.4, 0, -14, 2.4, -10, 2, -5, -1.6], 1.4, '#000', .5); else { const e = 'M-16 1.6 C-15.6 -2 -12.6 -3.4 -7.4 -2.4 C-9 1 -12 2.8 -16 1.6Z'; P.fill(e, who.dark ? '#000' : '#fff', 0); P.inside(e, () => { P.ell(-13.8, -.4, 1.9, 3.2, figRun(P, 0, -4, 0, 3, who.iris, [[0, .02], [.5, .4], [1, .95]]), .4); P.ell(-14.2, -.4, .5, 1.6, '#000', 0); P.ell(-13.4, -1.8, .5, .7, '#fff', 0); }); P.fill('M-17.6 .6 C-15.6 -4.4 -11.6 -4.6 -6.4 -3.6 L-.6 -6.4 L-4.4 -1.8 L-6.8 -1.4 C-11 -3 -14.6 -3 -17.6 .6Z', '#000', 0); }
  P.brush([-17.4, -7.4, -14, -9.6, -9, -9.8, -3, -7.6], .9, '#000', .35); P.fill('M-22.2 15.2 L-15.6 16 L-20.4 16.8Z', '#000', 0); P.fill('M-22 15 C-20.4 13 -18 13.6 -16.4 15.6 L-20 16Z M-21.2 17.2 L-16.4 16.6 C-17.6 19 -19.6 19.6 -21 19Z', who.dark ? posterTone(who.metal, .5) : posterInk('r', -.35), 0);
  P.line('M-12 3 L-9 9 L-10 17', .4, deep); P.ell(-9, 9, .7, .7, who.trim, .3);
  P.at(6, 1, 0, 1, () => { figSpike(P, 2, -4, .75, 0, 40, 4, who.metal, {bend: 3}); P.ell(0, 0, 6.6, 7.6, '#000', .5); P.ell(0, 0, 5.4, 6.2, metal(-4, -5, 4, 6), .4); P.ell(0, 0, 3.4, 4, '#000', .4); P.ell(0, 0, 1.6, 1.9, who.trim, 0); for(let i = 0; i < 4; i++){ P.line(`M${1 + i*2} 6 C${4 + i*4} 20 ${10 + i*4} 26 ${12 + i*4} 48`, 2.2); P.line(`M${1 + i*2} 6 C${4 + i*4} 20 ${10 + i*4} 26 ${12 + i*4} 48`, .9, i % 2 ? who.trim : posterTone(who.metal, .7 - i*.1)); } });
  if(o.bald){ const d = 'M-15 -14 C-14 -42 26 -44 24 -8 C22 -2 18 0 13 -8 C8 -16 -4 -18 -15 -14Z'; P.fill(d, metal(-10, -34, 20, -6, [[0, .2], [.2, .98], [.34, .5], [.5, .04], [.75, .3], [.9, .8], [1, .1]]), .7); figFan(P, 8, -14, -.5, 1.6, 20, 46, 8, 3, who.metal, {bend: 6}); }
  else { figBlades(P, [-2, -36, -18, -34, -18, -20, -17.6, -5], [0, -37, 6, -26, 2, -12, -4, -3], 7, {...H, gloss: .45, ragged: .3, over: .7}); figBlades(P, [-2, -36, 6, -28, 4, -10, 2, 26], [0, -37, 26, -38, 28, -10, 20, 34], 8, {...H, gloss: .35, ragged: .2, over: .7, flip: true}); }
}
