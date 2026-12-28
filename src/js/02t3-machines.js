/* The rest of what hangs in Neon crossing: whole figures in armour, creatures that are half insect or half machine, the sixteen posters
   of people and the five cut-outs. Uses the metal, blades and heads of 02t2-figures.js. */
const machMetal = (P, r, x0, y0, x1, y1, run = RUN_METAL) => figRun(P, x0, y0, x1, y1, r, run);
// a plated limb between two joints: thin at the ends, light running along it. w0, w1: half widths
function machLimb(P, x0, y0, w0, x1, y1, w1, ramp, o = {}){
  const l = Math.hypot(x1 - x0, y1 - y0) || 1, a = Math.atan2(x0 - x1, y1 - y0), b = o.bulge ?? 1.35, s = o.side || 1; P.at(x0, y0, a, 1, () => {
    const d = `M${-w0} 0 C${-w0*b} ${l*.25} ${-w1*b} ${l*.55} ${-w1} ${l} L${w1} ${l} C${w1*1.1} ${l*.6} ${w0*b*1.15} ${l*.3} ${w0} 0Z`, W = Math.max(w0, w1)*b; if(o.edge) P.line(d, 2, o.edge); P.fill(d, o.black ? '#000' : figRun(P, -W*s, 0, W*s, 0, ramp, RUN_METAL), .5);
    P.inside(d, () => { if(o.black){ P.brush([-w0*.6*s, l*.05, -w0*b*.7*s, l*.3, -w1*b*.6*s, l*.6, -w1*.5*s, l*.96], W*.42, posterTone(ramp, .72), .5); P.brush([w0*.8*s, l*.1, w0*b*s, l*.3, w1*b*.8*s, l*.6, w1*.7*s, l], W*.2, o.edge || posterTone(ramp, .4), .5); } P.line(`M${-W} ${l*.2} Q0 ${l*.32} ${W} ${l*.2} M${-W} ${l*.84} Q0 ${l*.74} ${W} ${l*.84}`, .4, o.black ? posterTone(ramp, .45) : '#000'); });
  });
  P.ell(x1, y1, w1*1.25, w1*1.25, '#000', .4); P.ell(x1, y1, w1*.8, w1*.8, figOrb(P, x1, y1, w1*.8, ramp), .3);
}
// long fingers from the wrist, pointing along a. kind: open, point, claw
function machHand(P, x, y, a, k, ramp, kind = 'open', nails = '#fff'){
  P.at(x, y, a, k, () => { const f = {open: [[-2.4, 11, -.34], [-.9, 14, -.1], [.8, 14, .1], [2.3, 11.6, .32]], point: [[-.8, 16, 0], [.9, 6, .5], [1.9, 5.4, .7], [2.6, 4.6, .9]], claw: [[-3, 12, -.7], [-1, 14, -.25], [1, 14, .2], [3, 12, .6]]}[kind];
    P.fill('M-2 -1 L-3.4 -5 L-2.4 -7.4 H2.4 L3.4 -5 L2 -1Z', machMetal(P, ramp, -3, -6, 3, -2), .5); f.forEach(([dx, l, t]) => { figSpike(P, dx, -6.4, t, 0, l, 1.35, ramp, {root: .7, belly: .3, line: .4, bend: kind === 'claw' ? -t*3 : 0}); P.at(dx, -6.4, t, 1, () => P.line(`M-.9 ${-l*.42} h1.8`, .35)); }); figSpike(P, -3, -4, kind === 'point' ? -.5 : -1.05, 0, 9, 1.4, ramp, {root: .7, line: .4}); });
}
// a narrow boot on a blade. The ankle is at x, y; a turns it; s: which way it points
function machFoot(P, x, y, a, k, s, ramp, trim){ P.at(x, y, a, s*k, () => { const d = 'M-2.6 -5 L-3.2 2 L-5 9.4 L-3.8 9.6 L-1 5 C2 7.6 6 9 13 9.6 C10 5 5 3 2.8 -5Z'; P.fill(d, machMetal(P, ramp, -5, -2, 8, 8), .5); P.line('M-1 5 C1 1 2 -2 1.6 -5', .4); P.line('M0 6.4 C4 8.8 8 9.4 13 9.6', .7, trim); }); }
/* a whole figure. J: neck [x, y], hip [x, y], arms [[elbow, wrist, turn, kind], ..], legs [[knee, ankle, turn, side], ..], head (for figHead), k (head size),
   coat: [spread to the left, to the right, length], wings, wears. Arms may be more than two */
function machFigure(P, shut, who, J){
  const [nx, ny] = J.neck, [hx, hy] = J.hip, a = Math.atan2(nx - hx, hy - ny), L = Math.hypot(hx - nx, hy - ny), m = who.metal, trim = who.trim, h = figHead(P, who, {...J.head, shut}), k = J.k || .34, at = f => P.at(nx + (J.dx || 0), ny - 25*k, J.tilt || 0, k, f), on = (x, y) => [nx + x*Math.cos(a) - y*Math.sin(a), ny + x*Math.sin(a) + y*Math.cos(a)];
  const wears = J.wears || [];
  if(J.wings) for(const s of [-1, 1]) P.at(nx, ny + 6, a, s, () => { for(let r = 0; r < 2; r++) figFan(P, 0, 0, .5 + r*.35, 2.35, 5, (J.wings*(1 - r*.34)), 8 - r, 3.4, r ? m : who.hair, {bend: 4, line: .4, shape: t => .72 + .4*Math.sin(t*3)}); });
  at(() => { if(wears.includes('halo')) FIG_WEARS.halo(P, who, 0); h.back(); });
  if(J.coat){ const [l, r, len] = J.coat; figBlades(P, [hx - 3, hy - 4, hx - 5, hy + len*.3, hx + l*.8, hy + len*.5, hx + l, hy + len], [hx + 3, hy - 4, hx + 5, hy + len*.3, hx + r*.8, hy + len*.5, hx + r, hy + len], 12, {ramp: m, tone: .06, gloss: .4, ragged: .18, over: 1}); }
  const arm = ([e, w, t, kind], i) => { const s = e[0] < nx ? -1 : 1, [x, y] = on(6*s, 3.6 + (i > 1 ? 2.4 : 0)); machLimb(P, x, y, 1.8, ...e, 1.5, m, {black: 1, edge: trim, side: s}); machLimb(P, ...e, 2.1, ...w, 1.1, m, {side: s, bulge: 1.5}); machHand(P, ...w, Math.atan2(w[0] - e[0], e[1] - w[1]) + (t || 0), J.hand || .62, m, kind); }, leg = ([q, f, t, s]) => { const side = q[0] < hx ? -1 : 1, [x, y] = [hx + 2.8*side, hy + 1]; machLimb(P, x, y, 3.4, ...q, 2, m, {black: 1, edge: trim, side}); machLimb(P, ...q, 2.8, ...f, 1.3, m, {side, bulge: 1.5}); figSpike(P, ...q, side*.4, -1, 5, 1.6, m); machFoot(P, ...f, t || 0, .8, s || side, m, trim); };
  J.arms.slice(2).forEach((q, i) => arm(q, i + 2)); if(J.back) arm(J.arms[J.back - 1], 0); J.legs.forEach(leg);
  // hips, a narrow waist, the chest, plates on the shoulders
  P.at(nx, ny, a, 1, () => { const u = L/26, d = `M-3 -1 C-6 0 -8 1.6 -7.4 5 C-6.8 ${9*u} -3.6 ${12*u} -3 ${16*u} C-3 ${19*u} -4.8 ${22*u} -5.4 ${25*u} L0 ${32*u} L5.4 ${25*u} C4.8 ${22*u} 3 ${19*u} 3 ${16*u} C3.6 ${12*u} 6.8 ${9*u} 7.4 5 C8 1.6 6 0 3 -1Z`; P.line(d, 1.8, trim); P.fill(d, '#000', .5);
    P.inside(d, () => { P.fill(`M-9 0 H-2 C-4 ${8*u} -1.6 ${14*u} -1.8 ${18*u} L-3 ${30*u} H-9Z`, machMetal(P, m, -7, 4, -1, 10, [[0, .4], [.3, .95], [.55, .4], [1, .03]]), 0); for(let i = 0; i < 6; i++) P.both(s => P.brush([.6, (3 + i*2.6)*u, 2.4, (2.2 + i*2.8)*u, 4.4, (3 + i*2.7)*u, 6 - i*.4, (5.4 + i*2.6)*u], .7, posterTone(m, s < 0 ? .1 : .5), .6)); P.line(`M0 0 V${32*u}`, .5, trim); P.ell(0, 5*u, 1.5, 1.5, trim, .4); P.fill(`M-6 ${24*u} L0 ${28*u} L6 ${24*u} L0 ${33*u}Z`, machMetal(P, m, -4, 24*u, 4, 30*u), .4); });
    P.both(s => { for(let i = 0; i < 3; i++) figSpike(P, 5.6 + i*.6, 3 + i, .7 + i*.42, -2, 9.4 - i*1.8, 2.6, m, {root: .8, line: .4, run: s < 0 ? RUN_METAL : [[0, .02], [.5, .3], [.8, .75], [1, .1]]}); }); P.fill('M-1.7 -8 L-2 0 L0 3 L2 0 L1.7 -8Z', who.skin[1], .4); P.both(() => P.fill('M1.4 1.4 L3.4 -1 L4.6 -6 L5.4 -.6Z', machMetal(P, m, 1, -4, 5, 2), .4)); });
  at(() => { if(wears.includes('crown')) FIG_WEARS.crown(P, who, 0); h.face(); h.ear(-1); h.front(); for(const w of wears) if(w !== 'halo' && w !== 'crown') FIG_WEARS[w](P, who, J.head.turn || 0); });
  J.arms.slice(0, 2).forEach((q, i) => { if(J.back !== i + 1) arm(q, i); });
}
// someone standing over us, legs apart, one hand pointing at the sky. On 100 x 125
const figStand = (P, shut, who) => machFigure(P, shut, who, {neck: [49, 34], hip: [52, 60], k: .37, tilt: -.06, coat: [-46, 26, 58], back: 0, head: {style: 'wind', turn: .5, look: .2, mouth: 1}, wears: [P.pick(['horns', 'helmet', 'visor'])], hand: .7, arms: [[[33, 45], [42, 58], .8, 'claw'], [[63, 26], [66, 11], 0, 'point']], legs: [[[36, 84], [23, 112], .1, -1], [[69, 84], [82, 112], -.1, 1]]});
/* the creatures, each round its own middle, about -45 to 45 across. w: colours, as for a person */
const machEye = (P, x, y, r, iris, shut, lid = '#000') => { P.ell(x, y, r*1.08, r*1.08, '#000', 0); if(shut){ P.ell(x, y, r, r, lid, 0); P.brush([x - r, y, x - r*.4, y + r*.5, x + r*.4, y + r*.5, x + r, y], r*.22, '#fff', .5); return; } P.ell(x, y, r, r, '#fff', 0); P.ell(x, y, r*.78, r*.78, figOrb(P, x, y, r*.78, iris, [[0, .02], [.3, .05], [.42, .9], [.6, .55], [.85, .3], [1, .02]], 0, 0), 0); for(let i = 0; i < 18; i++) P.at(x, y, i*.349, 1, () => P.line(`M0 ${-r*.36} V${-r*.7}`, r*.035)); P.ell(x, y, r*.12, r*.34, '#000', 0); P.ell(x - r*.3, y - r*.34, r*.13, r*.1, '#fff', 0); };
const machTeeth = (P, x0, y0, x1, y1, sag, n, len, up = 1) => { for(let i = 0; i < n; i++){ const t = (i + .5)/n, x = x0 + (x1 - x0)*t, y = y0 + (y1 - y0)*t + sag*4*t*(1 - t), l = len*(.6 + .4*P.rnd())*(1 - .5*Math.abs(t - .5)); figSpike(P, x, y, up > 0 ? 3.1416 : 0, -1, l, (x1 - x0)/n*.62, 'chrome', {root: .8, line: .3, along: [[0, .5], [.4, .97], [1, .9]]}); } };
const POSTER_BEASTS = {
  // rings inside rings, eyes on all of them, and wings
  wheel(P, shut, w){
    for(let r = 0; r < 3; r++) figFan(P, 0, 0, -1.95 + r*.16, 1.95 - r*.16, 10, 58 - r*11, 17 - r*4, 4.2, r === 1 ? w.metal : w.hair, {mirror: 1, bend: 7, line: .4, shape: t => .7 + .36*Math.abs(Math.sin(t*6.28))}); figFan(P, 0, 6, 2.5, 3.78, 8, 60, 7, 3, w.metal, {line: .4});
    for(const [rx, ry, t] of [[36, 13, .5], [36, 13, -.5], [31, 31, 0]]){ figRing(P, 0, 0, rx, ry, 4.4, w.metal, {turn: t, trim: w.trim}); for(let i = 0; i < 10; i++){ const a = i*.628 + t, x = Math.cos(a)*rx, y = Math.sin(a)*ry; machEye(P, x*Math.cos(t) - y*Math.sin(t), x*Math.sin(t) + y*Math.cos(t), 2.7, w.iris, shut && i % 2); } }
    P.ell(0, 0, 17.5, 17.5, '#000', .6, w.trim); machEye(P, 0, 0, 14.6, w.iris, shut, posterTone(w.metal, .25));
  },
  // a white mask with six eyes in a hood of blades
  porcelain(P, shut, w){
    figFan(P, 0, 2, -2.5, 2.5, 22, 62, 27, 4.6, w.hair, {line: .4, bend: 6, mirror: 1}); P.fill('M0 -44 C24 -44 32 -20 28 6 C24 32 10 50 0 58 C-10 50 -24 32 -28 6 C-32 -20 -24 -44 0 -44Z', '#000', .6, w.trim);
    const d = 'M0 -38 C19 -38 25 -18 22 4 C19 26 8 42 0 52 C-8 42 -19 26 -22 4 C-25 -18 -19 -38 0 -38Z'; P.fill(d, '#fff', .7); P.inside(d, () => { P.fill('M26 -40 H5 C13 -26 12 -8 7 2 L12 10 L6 18 C8 32 4 44 0 54 H26Z', posterInk('l', .1), 0); P.fill('M28 -20 C24 14 14 34 2 54 H28Z', machMetal(P, 'chrome', 8, 10, 24, 22, [[0, .55], [.5, .1], [.8, .6], [1, .95]]), 0); P.line('M-22 -20 L-12 -15 L-14 -8 L-7 -4 M-9 40 L-3 30 L-6 24', .5); });
    for(let r = 0; r < 3; r++) for(const s of [-1, 1]) P.at((10.4 - r*1.8)*s, -20 + r*11.4, .1*s, s*(1.05 - r*.2), () => { P.fill('M-7.4 2.6 C-4 -3 3 -5 11 -5.4 C6.4 2.4 0 4.8 -7.4 2.6Z', '#000', 0); if(!(shut && r !== 1)){ P.fill('M-4 1.6 C-1 -1.8 3 -3 7.4 -3.4 C4.4 1.4 0 2.8 -4 1.6Z', figRun(P, -4, 0, 7, -2, w.iris, [[0, .3], [1, .95]]), 0); P.ell(2, -.8, .6, 1.9, '#000', 0); } P.line('M-5 4 L-7 14', .5, w.trim); });
    P.fill('M0 -36 L2.4 -27 L0 -18 L-2.4 -27Z', w.trim, .5); P.brush([-6, 32, -2, 30.6, 2, 30.6, 6, 32], 1); for(let i = -2; i < 3; i++) P.line(`M${i*2.2} 28.6 v5.4`, .5); P.line('M0 36 V50', .5, w.trim);
  },
  // an insect in armour
  mantis(P, shut, w){
    P.both(() => { P.line('M6 -30 C14 -60 36 -66 56 -58', 1.8); P.line('M6 -30 C14 -60 36 -66 56 -58', .7, posterTone(w.metal, .7)); for(let i = 0; i < 4; i++) figSpike(P, 8 + i*3, 30 + i*5, 2.1 + i*.16, -6, 48 - i*7, 4, w.metal, {bend: -8, line: .4}); figFan(P, 0, 26, 1.5, 2.6, 12, 60, 5, 5, w.hair, {bend: 5}); });
    const d = 'M0 -40 C10 -40 16 -32 34 -26 C40 -10 26 6 14 22 L5 44 H-5 L-14 22 C-26 6 -40 -10 -34 -26 C-16 -32 -10 -40 0 -40Z'; P.fill(d, '#000', .7, w.trim); P.inside(d, () => { P.fill('M-12 -40 H12 L5 6 L8 44 H-8 L-5 6Z', machMetal(P, w.metal, -9, -10, 9, 0), .4); P.line('M0 -40 V44', .7); for(let i = 0; i < 9; i++) P.line(`M-9 ${-32 + i*8} Q0 ${-27 + i*8} 9 ${-32 + i*8}`, .4); });
    P.both(s => { const e = 'M6 -14 C8 -32 24 -36 33 -26 C38 -12 26 2 14 8 C8 4 5 -4 6 -14Z'; P.fill(e, shut ? '#000' : figRun(P, s > 0 ? 34 : 8, -30, s > 0 ? 8 : 34, 6, w.iris, [[0, .3], [.2, .96], [.34, .6], [.6, .2], [.8, .5], [1, .05]]), .8, shut ? w.trim : '#000'); P.inside(e, () => { for(let i = 0; i < 9; i++){ P.line(`M${2 + i*4} -40 L${-10 + i*4} 12`, .22); P.line(`M4 ${-36 + i*5.4} L40 ${-30 + i*5.4}`, .22); } P.brush([13, -8, 12, -20, 18, -28, 25, -29], 1.6, '#fff', .5); }); });
    P.both(s => { for(let i = 0; i < 3; i++) figSpike(P, 5 + i*2, 26 - i*5, 2.5 - i*.34 + (shut ? .34 : 0), 0, 30 - i*5, 2.6, i % 2 ? w.hair : 'chrome', {bend: 8, line: .4}); }); for(const [x, y] of [[0, -28], [-3.4, -22], [3.4, -22]]) P.ell(x, y, 1.7, 1.7, w.trim, .5);
  },
  // a machine snake in coils
  serpent(P, shut, w){
    const q = [], N = 74; for(let i = 0; i < N; i++){ const t = i/(N - 1), a = 1.2 + t*9.6, r = 47 - 38*Math.pow(t, .9); q.push([Math.cos(a)*r, Math.sin(a)*r*.98 + 4, a, 2 + 9*Math.sin(Math.min(1, t*1.5)*1.45)*(1 - t*.22)]); }
    q.forEach(([x, y, a, r], i) => P.at(x, y, a, 1, () => { if(i % 6 === 0) figSpike(P, r*.6, 0, 1.57, 0, r*1.5, 2, w.hair, {line: .3, bend: 3}); P.fill(`M${-r} 2.6 C${-r*.8} -3.6 ${r*.8} -3.6 ${r} 2.6 C${r*.6} 1 ${-r*.6} 1 ${-r} 2.6Z M${-r} 2.6 L${-r*.9} 5 C${-r*.5} 3.4 ${r*.5} 3.4 ${r*.9} 5 L${r} 2.6Z`, '#000', .5); P.fill(`M${-r} 3 C${-r*.8} -3.4 ${r*.8} -3.4 ${r} 3 C${r*.6} 1.4 ${-r*.6} 1.4 ${-r} 3Z`, figRun(P, -r, 0, r, 0, i % 9 === 4 ? w.hair : w.metal, RUN_METAL), .3); }));
    P.at(0, 0, .18, 1.12, () => { figFan(P, 0, 2, -2.2, 2.2, 8, 30, 11, 3.4, w.hair, {bend: 3, mirror: 1, line: .4}); const d = 'M0 -19 C9 -19 16 -11 15 -2 C14 8 7 14 4 23 L0 26 L-4 23 C-7 14 -14 8 -15 -2 C-16 -11 -9 -19 0 -19Z'; P.fill(d, figRun(P, -12, -14, 12, 14, w.metal, RUN_METAL), .7); P.inside(d, () => { P.fill('M0 -20 L3 -4 L1 26 H-1 L-3 -4Z', '#000', 0); P.line('M0 -18 V25', .6, w.trim); }); for(const s of [-1, 1]) P.at(8*s, -1, .5*s, s, () => { P.fill('M-6 2.4 C-3 -3.4 3 -4 8 -4.4 C5 2.4 0 4.6 -6 2.4Z', '#000', 0); if(!shut) P.fill('M-3.6 1.4 C-1 -2 3 -2.6 5.6 -3 C3.4 1.4 0 2.6 -3.6 1.4Z', w.trim, 0); }); P.both(() => { P.ell(2.4, 17, .8, 1.3, '#000', 0); figSpike(P, 3.4, 22, 3.02, 0, 13, 1.1, 'chrome', {line: .3}); }); P.line('M0 25 V36 L-3 42 M0 36 L3 42', .8, w.trim); });
  },
  // a long skull with pipes
  skull(P, shut, w){
    P.both(() => { for(let i = 0; i < 6; i++){ const d = `M${12 + i*2} ${22 - i*6} C${40 + i*3} ${26 - i*5} ${34 + i*5} ${46 + i*2} ${18 + i*6} 66`; P.line(d, 4.4); P.line(d, 3.2, posterTone(w.metal, .3 + i*.05)); P.c.setLineDash([.8, 1.5]); P.c.lineCap = 'butt'; P.line(d, 3.2, posterTone(w.metal, .75)); P.c.setLineDash([]); P.c.lineCap = 'round'; } });
    const d = 'M0 -60 C24 -60 35 -36 31 -12 C30 -3 24 2 22 9 C21 18 15 24 13 32 H-13 C-15 24 -21 18 -22 9 C-24 2 -30 -3 -31 -12 C-35 -36 -24 -60 0 -60Z'; P.fill(d, figRun(P, -20, -58, 16, 18, w.metal, [[0, .1], [.1, .5], [.17, .98], [.23, .6], [.4, .12], [.56, .03], [.72, .4], [.82, .12], [1, .6]]), .8);
    P.inside(d, () => { for(let i = 0; i < 6; i++) P.both(() => P.line(`M${2 + i*4.6} -64 C${5 + i*6} -40 ${6 + i*5.4} -24 ${5 + i*4} -10`, .35)); P.line('M0 -60 V-6', .8, w.trim); });
    for(const s of [-1, 1]) P.at(12.6*s, -5, .22*s, s, () => { P.fill('M-9 3 C-7 -7 5 -10 13 -7 C13 3 6 10 -2 9.4 C-6 9 -9 7 -9 3Z', '#000', .5); if(!shut){ P.ell(1, .6, 4.2, 4.2, null, .7, w.trim); P.ell(1, .6, 2, 2, w.trim, 0); P.ell(1, .6, .8, .8, '#fff', 0); } else P.line('M-5 2 L8 -1', .9, w.trim); }); P.fill('M0 4 L4 14 L1 13 L0 10 L-1 13 L-4 14Z', '#000', 0);
    P.fill('M-16 18 C-8 22 8 22 16 18 L13 40 C6 45 -6 45 -13 40Z', '#000', .6, w.trim); machTeeth(P, -14, 19, 14, 19, 1.4, 13, 14); machTeeth(P, -12, 41, 12, 41, 1, 11, 11, -1); P.both(() => figSpike(P, 24, -30, .9, -4, 32, 4, w.metal, {bend: 9}));
  },
  // one tall eye with blades for lashes
  eye(P, shut, w){
    figFan(P, 0, 0, -1.35, 1.35, 20, 58, 17, 3.2, w.metal, {line: .4, bend: 4, mirror: 1, shape: t => .72 + .3*Math.sin(t*3.14)}); figFan(P, 0, 0, 1.8, 4.48, 18, 48, 15, 2.6, w.hair, {line: .4});
    const d = 'M-46 2 C-26 -30 24 -34 48 -6 C28 26 -24 32 -46 2Z'; P.fill('M-52 4 C-30 -38 28 -42 54 -10 C32 32 -28 40 -52 4Z', '#000', .6, w.trim); if(shut){ P.fill(d, figRun(P, 0, -24, 0, 24, w.metal, RUN_METAL), .7); P.brush([-47, 2, -24, 22, 26, 20, 49, -7], 3); for(let i = 0; i < 5; i++) P.line(`M${-34 + i*4} ${-4 - i*2} C-12 ${-16 - i} 16 ${-17 - i} ${36 - i*3} ${-9 - i}`, .4); return; }
    P.fill(d, '#fff', .8); P.inside(d, () => { P.fill('M-50 -40 H52 V-13 C20 -25 -18 -22 -50 7Z', posterInk('l', .1), 0); P.at(0, -2, 0, 1, () => { P.ell(0, 0, 25, 25, '#000', 0); P.ell(0, 0, 23.6, 23.6, figOrb(P, 0, 0, 23.6, w.iris, [[0, .02], [.3, .06], [.36, .95], [.52, .62], [.74, .34], [.9, .1], [1, .3]], 0, 0), 0); for(let i = 0; i < 48; i++) P.at(0, 0, i*.1309, 1, () => P.fill(`M-.5 ${i % 4 ? -13 : -10} L0 -22 L.5 ${i % 4 ? -13 : -10}Z`, i % 4 ? '#000' : '#fff', 0)); P.ell(0, 0, 9, 9, null, .8, '#fff'); figSigil(P, 0, 0, 5.6, '#fff', w.metal, 2, .7); P.ell(-9, -11, 5, 3.4, '#fff', 0); P.ell(9, 10, 2, 1.4, '#fff', 0); }); }); P.line(d, 1);
    P.both(() => {}); for(let i = 0; i < 3; i++) P.fill(`M${-6 + i*6} 24 L${-5 + i*6} ${46 + (i % 2)*12} L${-7.4 + i*6} 25Z`, w.trim, .4);
  },
  // a demon of plates
  oni(P, shut, w){
    figFan(P, 0, 4, -2.7, 2.7, 24, 60, 25, 4.4, w.hair, {line: .4, bend: 6, mirror: 1, shape: t => .78 + .26*Math.abs(Math.cos(t*9))});
    P.both(s => { const h = 'M8 -24 C16 -36 38 -32 40 -52 C41 -62 36 -68 28 -74 C50 -70 58 -50 48 -36 C40 -24 26 -22 16 -14Z'; P.fill(h, figRun(P, s > 0 ? 50 : 14, -46, s > 0 ? 14 : 50, -34, 'chrome', RUN_METAL), .7); P.inside(h, () => { for(let i = 0; i < 12; i++) P.brush([14 + i*2.6, -34 - i*2.8, 22 + i*2.4, -29 - i*3, 30 + i*2.4, -26 - i*3.2, 40 + i*1.6, -22 - i*3.6], .55); }); });
    const d = 'M0 -30 L12 -34 L27 -22 L31 -2 L25 12 L27 24 L14 44 L0 52 L-14 44 L-27 24 L-25 12 L-31 -2 L-27 -22 L-12 -34Z'; P.fill(d, '#000', .8, w.trim); P.inside(d, () => { P.both(s => { const run = s < 0 ? RUN_METAL : [[0, .05], [.3, .3], [.45, .7], [.55, .1], [1, .35]]; P.fill('M2 -28 L12 -32 L25 -21 L18 -14 L5 -9Z', machMetal(P, w.metal, 4, -30, 22, -10, run), .5); P.fill('M29 -4 L23 11 L14 8 L8 14 L6 4 L18 -1Z', machMetal(P, w.metal, 8, 0, 26, 12, run), .5); P.fill('M25 14 L25 23 L13 42 L2 49 L3 42 L15 34 L18 18Z', machMetal(P, w.metal, 6, 20, 24, 44, run), .5); P.line('M22 -18 L14 -13 M26 2 L16 5 M20 30 L10 41', .4, w.trim); }); });
    for(const s of [-1, 1]) P.at(12.4*s, -7, 0, s, () => { P.fill('M-9 4 L12 -8 L10 3 L-2 6.4Z', '#000', .4); if(shut) P.line('M-6 3.4 L9 -4', .9, w.trim); else { P.fill('M-6 3.4 L9.6 -5 L8 1.8 L-1.4 4.6Z', figRun(P, -6, 0, 9, 0, w.iris, [[0, .35], [1, .98]]), 0); P.ell(2.6, .3, .8, 2.4, '#000', 0); } }); P.fill('M0 -8 L4 9 L7 12 L0 14 L-7 12 L-4 9Z', machMetal(P, w.metal, -5, 0, 5, 12), .5); P.fill('M0 -27 L2.4 -19 L0 -10 L-2.4 -19Z', w.trim, .5);
    const m = shut ? 'M-17 20 C-8 23 8 23 17 20 C10 27 -10 27 -17 20Z' : 'M-18 18 C-8 21 8 21 18 18 L13 36 C6 41 -6 41 -13 36Z'; P.fill(m, posterTone('fire', .12), .7, w.trim); if(shut) machTeeth(P, -15, 20, 15, 20, 1, 13, 5); else { machTeeth(P, -17, 18.6, 17, 18.6, 1.6, 13, 13); machTeeth(P, -13, 37, 13, 37, 1.6, 11, 9, -1); P.both(() => figSpike(P, 15, 36, .22, 0, 30, 2.6, 'chrome', {bend: 3})); }
  },
  // a bell with a face in it and long trailing arms
  bell(P, shut, w){
    for(const s of [1, -1]) figBlades(P, [2*s, 0, 6*s, 26, 2*s, 40, 10*s, 70], [22*s, -4, 30*s, 20, 26*s, 46, 50*s, 62], 9, {ramp: w.hair, tone: .15, gloss: .45, ragged: .35, over: .3}); for(let i = 0; i < 7; i++){ const x = -18 + i*6, d = `M${x} 0 C${x*1.4 + 6} 20 ${x*1.2 - 8} 40 ${x*1.7} 66`; P.line(d, 1.5); P.line(d, .6, i % 2 ? w.trim : posterTone(w.metal, .8)); }
    const h = figHead(P, w, {shut, style: 'bare', mark: 'all', turn: 0, open: .8}); P.at(0, 4, 0, .74, () => { h.face(); }); const d = 'M0 -58 C34 -58 46 -28 42 -4 C34 2 30 -6 24 -2 C18 4 14 -8 9 -14 C4 -20 -4 -20 -9 -14 C-14 -8 -18 4 -24 -2 C-30 -6 -34 2 -42 -4 C-46 -28 -34 -58 0 -58Z';
    P.fill(d, figRun(P, -26, -54, 20, 2, w.metal, [[0, .15], [.16, .98], [.26, .55], [.42, .1], [.6, .04], [.78, .5], [1, .8]]), .8); P.inside(d, () => { for(let i = -5; i < 6; i++) P.line(`M0 -60 C${i*4} -48 ${i*8} -30 ${i*8.6} 4`, .4); for(let i = 0; i < 3; i++) P.line(`M-50 ${-6 - i*3} C-30 ${-14 - i*6} 30 ${-14 - i*6} 50 ${-6 - i*3}`, .7, w.trim); }); P.at(0, -38, 0, 1, () => figSigil(P, 0, 0, 8, '#fff', w.metal, 2)); figFan(P, 0, -40, -.9, .9, 16, 30, 7, 2, w.metal, {line: .4});
  },
};
const FIG_POSTERS = [
  (P, z, w) => figShot(P, z, w, {turn: .8, tilt: .1, x: 46, look: .5, style: 'sheet', wears: ['halo'], mark: 'seam', sigil: 1}),
  (P, z, w) => figShot(P, z, w, {turn: -.6, tilt: -.12, x: 53, k: 1.36, y: 56, style: 'bob', wears: ['visor'], mark: 'none', sigil: 2}),
  // very close: a pair of eyes, the rest falls away
  (P, z, w) => { const o = {turn: .3, look: -.7, open: 1.15, style: 'sheet', mark: 'all', shut: z}, h = figHead(P, w, o); P.at(43, 62, .1, 2.75, () => { h.back(); h.face(); h.front(); }); },
  // from the side
  (P, z, w) => { P.at(58, 98, 0, 1, () => figBust(P, w, {sigil: 3})); P.at(58, 58, -.05, 1.36, () => figProfile(P, w, {shut: z})); },
  // a face in a flower of blades
  (P, z, w) => { for(let r = 0; r < 4; r++) figFan(P, 50, 62, r*.13, 6.2832*(1 - 1/(22 - r*3)) + r*.13, 16, 92 - r*17, 22 - r*3, 7 - r*.8, r % 2 ? w.metal : w.hair, {line: .5, row: 1}); P.ell(50, 62, 33, 38, '#000', .7, w.trim); const h = figHead(P, w, {shut: z, style: 'veil', mark: 'stone', turn: 0}); P.at(50, 62, 0, 1.08, () => { h.face(); h.front(); }); },
  // half a face, half what is under it
  (P, z, w) => { const q = {...w, skin: FIG_SKINS[0].map(v => typeof v === 'string' ? v : posterInk(...v)), dark: false}; figShot(P, z, q, {turn: 0, style: 'veil', y: 54, k: 1.24, mark: 'stone', wears: []}); P.inside('M50 0 L52 26 L48 44 L53 60 L49 80 L50 92 H100 V0Z', () => { P.fill('M0 0H100V125H0Z', '#000', 0); P.at(50, 60, 0, 1.02, () => POSTER_BEASTS.skull(P, z, w)); }); P.line('M50 0 L52 26 L48 44 L53 60 L49 80 L50 92 H100', 1.1, w.trim); },
  // long fingers over the mouth
  (P, z, w) => { figShot(P, z, w, {turn: -.3, tilt: .08, y: 50, k: 1.3, style: 'wind', look: -.2, wears: P.pick([['horns'], ['crown'], []]), mark: 'bars', mouth: 0}); machLimb(P, 104, 128, 8, 74, 104, 4.4, w.metal, {black: 1, edge: w.trim}); machHand(P, 74, 104, -.95, 2.5, w.metal, 'claw'); },
  (P, z, w) => P.at(6, 3, 0, .9, () => figStand(P, z, w)),
];
const FIG_MORE = [
  // two of them, face to face
  (P, z, w) => { const v = figPick(P); for(const [q, s, b] of [[w, 1, 0], [v, -1, 1]]) P.at(50, 0, 0, s, () => { P.at(28, 104, 0, .8, () => figBust(P, q, {sigil: 2})); P.at(30, 60, 0, .98, () => figProfile(P, q, {shut: z, bald: b})); }); P.line('M50 4 V34 M50 88 V122', .7, w.trim); P.at(50, 24, 0, 1, () => figSigil(P, 0, 0, 7, w.trim, w.metal, 1)); },
  // a hood, and in it only light
  (P, z, w) => { P.at(50, 104, 0, 1.14, () => figBust(P, w, {sigil: 3})); figFan(P, 50, 56, -2.3, 2.3, 26, 66, 19, 5, w.metal, {line: .5, bend: 5, mirror: 1}); const d = 'M50 4 C78 14 88 44 82 74 C78 92 64 104 50 112 C36 104 22 92 18 74 C12 44 22 14 50 4Z'; P.fill(d, figRun(P, 20, 14, 80, 90, w.hair, RUN_METAL), .8); P.fill('M50 20 C70 28 76 50 72 72 C68 88 58 96 50 102 C42 96 32 88 28 72 C24 50 30 28 50 20Z', '#000', .8, w.trim); if(!z) for(const s of [-1, 1]) P.at(50 + 11*s, 58, 0, s, () => { P.fill('M-8 3 C-3 -3 5 -5 12 -6 C8 3 0 6 -8 3Z', figRun(P, -8, 0, 12, 0, w.iris, [[0, .4], [.6, .98], [1, .7]]), 0); P.line('M0 6 V26', .5, w.trim); }); for(let i = 0; i < 6; i++) P.line(`M${38 + i*.8} ${74 + i*3.4} H${62 - i*.8}`, .5, posterTone(w.metal, .5 - i*.05)); },
  // in the air on wings of blades
  (P, z, w) => machFigure(P, z, w, {neck: [47, 40], hip: [55, 63], k: .4, tilt: -.14, wings: 58, coat: [6, 40, 46], head: {style: 'wind', turn: -.6, look: -.3}, wears: ['halo'], arms: [[[33, 50], [20, 40], .2, 'claw'], [[62, 52], [74, 40], .2, 'open']], legs: [[[41, 78], [53, 95], .5, 1], [[62, 88], [72, 113], .4, 1]]}),
  (P, z, w) => figShot(P, z, w, {turn: .5, tilt: -.08, x: 48, k: 1.3, y: 50, style: 'veil', wears: ['mask', 'helmet'], mark: 'none', sigil: 2, ear: 0}),
  // many arms, legs folded
  (P, z, w) => { P.ell(50, 50, 43, 43, null, 1.6, w.trim); figFan(P, 50, 50, 0, 6.11, 34, 49, 36, 1.5, w.metal, {line: .3, row: 1}); const S = f => [f(-1), f(1)], a = (x, y, X, Y, t, k) => S(s => [[50 + x*s, y], [50 + X*s, Y], t*s, k]); machFigure(P, z, w, {neck: [50, 48], hip: [50, 76], k: .46, head: {style: 'sheet', turn: 0, mark: 'all'}, wears: ['crown'], hand: .7, coat: [-34, 34, 34], arms: [...a(17, 66, 5, 76, -.2, 'open'), ...a(28, 54, 40, 40, 0, 'open'), ...a(24, 40, 30, 20, 0, 'point'), ...a(29, 68, 42, 68, .2, 'claw')], legs: [[[17, 94], [58, 104], 1.2, 1], [[83, 94], [42, 104], -1.2, -1]]}); },
  // from behind: a spine of plates
  (P, z, w) => { P.at(50, 56, 0, .94, () => machBack(P, z, w)); },
  (P, z, w) => figShot(P, z, w, {turn: 0, y: 58, k: 1.3, style: 'crest', wears: ['blind', 'halo'], mark: 'none', sigil: 1}),
  // the same face three times
  (P, z, w) => { for(const [y, k, o] of [[27, .62, {style: 'crest', mark: 'stone'}], [61, .74, {style: 'crest', mark: 'bars'}], [98, .9, {style: 'veil', mark: 'all'}]]){ const h = figHead(P, w, {...o, turn: 0, shut: z !== (y === 61)}); P.at(50, y, 0, k, () => { h.back(); figFan(P, 0, 0, 1, 2.2, 10, 44, 6, 4, w.metal, {line: .4}); P.both(() => figFan(P, 0, 0, 1, 2.2, 10, 44, 6, 4, w.metal, {line: .4})); h.face(); h.front(); }); } },
];
// someone seen from behind: a helmet with fins, pipes, a collar and a spine
function machBack(P, shut, w){
  const m = w.metal, j = 'M-54 74 C-56 44 -50 32 -34 26 L-14 16 H14 L34 26 C50 32 56 44 54 74Z'; P.line(j, 2.4, w.trim); P.fill(j, '#000', .6); P.inside(j, () => { P.both(s => { P.fill('M22 24 C40 30 48 44 46 76 H34 C38 54 34 38 20 28Z', machMetal(P, m, 24, 34, 48, 44, s < 0 ? RUN_METAL : [[0, .02], [.4, .3], [.7, .7], [1, .1]]), .4); P.line('M12 22 C24 34 26 52 22 76', .6, w.trim); }); for(let i = 0; i < 7; i++) P.at(0, 24 + i*7.4, 0, 1 - i*.03, () => { P.both(() => figSpike(P, 2, 0, 1.25, 0, 13, 2.4, m, {line: .4, bend: 3})); P.fill('M0 -4.4 L4 0 L0 6 L-4 0Z', machMetal(P, m, -3, -3, 3, 4), .5); }); });
  P.both(() => { for(let i = 0; i < 4; i++){ const d = `M${8 + i*2.4} ${-6 + i} C${24 + i*4} ${4 + i*2} ${26 + i*4} 24 ${14 + i*5} ${40 + i*4}`; P.line(d, 2.6); P.line(d, 1.3, i === 2 ? w.trim : posterTone(m, .7 - i*.12)); } });
  figFan(P, 0, -22, -1.2, 1.2, 18, 46, 13, 3.8, w.hair, {line: .5, bend: 7, mirror: 1}); const h = 'M0 -54 C22 -54 29 -34 26 -14 C24 0 16 10 12 18 H-12 C-16 10 -24 0 -26 -14 C-29 -34 -22 -54 0 -54Z'; P.line(h, 2.2, w.trim); P.fill(h, figRun(P, -22, -50, 20, 10, m, [[0, .06], [.18, .5], [.26, .98], [.33, .5], [.45, .05], [.62, .02], [.8, .35], [.9, .75], [1, .1]]), .6);
  P.inside(h, () => { P.fill('M-3 -56 H3 L5 -10 L3 20 H-3 L-5 -10Z', '#000', 0); P.line('M0 -54 V18', .8, w.trim); P.both(() => { P.line('M8 -56 C18 -40 18 -14 9 18', .5); P.line('M27 -20 C18 -16 10 -8 6 4', .5); }); }); if(!shut) P.at(0, -26, 0, 1, () => { P.ell(0, 0, 7, 7, '#000', .5); figSigil(P, 0, 0, 6.4, w.trim, m, 1); });
  P.both(s => { for(let i = 0; i < 3; i++) figSpike(P, 8 + i*6, 24 - i*1.4, .5 + i*.3, -2, 24 - i*2, 5, m, {line: .5, root: .8, run: s < 0 ? RUN_METAL : [[0, .02], [.5, .3], [.8, .75], [1, .1]]}); figSpike(P, 25, -20, .35, -4, 40, 3.6, m, {line: .5, bend: 8}); });
}
// what stands in the street: 0 in the sky, 1 at the end of the road, 2 close by with its back to us, 3 on the column or a roof, 4 a figure
const POSTER_CUT_ART = [
  (P, shut) => P.at(50, 66, 0, .84, () => POSTER_BEASTS.oni(P, shut, {...figPick(P), metal: 'acid', hair: 'acid', iris: 'fire', trim: posterInk('r')})),
  (P, shut) => { const w = {...figPick(P), metal: 'chrome', hair: 'orchid', trim: posterInk('r')}; P.at(50, 58, 0, .82, () => { P.both(() => { for(let i = 0; i < 4; i++) machHand(P, 30 + i*4, 56 - i*4, 2.6 - i*.3, 1.3, w.metal, 'claw'); }); POSTER_BEASTS.mantis(P, shut, w); }); },
  (P, shut) => P.at(50, 62, 0, .92, () => machBack(P, shut, {...figPick(P), metal: 'chrome', hair: P.pick(['rose', 'fire', 'orchid']), trim: posterInk('r')})),
  (P, shut) => P.at(50, 62, 0, .8, () => POSTER_BEASTS.wheel(P, shut, {...figPick(P), metal: P.pick(['chrome', 'acid']), hair: P.pick(['acid', 'fire'])})),
  (P, shut) => figStand(P, shut, figPick(P)),
];
