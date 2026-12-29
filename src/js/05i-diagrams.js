/* ============================================================================
   Data diagrams and Decoding names: two flat layers that work alone or as a pair. Items take turns down the frame, left and right,
   each one flicking through a few others before it settles. Both read the same places and the same clock, so with the same
   settings a name lands beside its diagram (SPOTS).
   Diagrams are drawn once, here, on a sheet of sixteen; names once as a sheet of letters and a table of who stands where. The
   shaders only choose which to show. With sound the items change on the beat, every so many of them.
   ========================================================================== */
const SPOTS = `
uniform float uLoopSec, uKickN; uniform vec4 uKickAges;
bool onBeat(){ return u_beat > .5 && uKickN >= 0. && uKickAges.x < 4.; }   // four seconds without a beat, and the loop takes over again
// the item that arrived o items ago, and how many seconds ago that was. slot: how long each one has
float itemAt(float o, out float age, out float slot){
  if(onBeat()){
    float every = floor(u_every + .5), it = floor(uKickN/every), late = uKickN - it*every; slot = 9.;
    age = o > .5 ? 99. : late < 3.5 ? uKickAges[int(late + .5)] : 99.; return mod(it - o + 2520., 2520.);
  }
  float n = floor(u_steps + .5), t = uPhase*n; slot = uLoopSec/n; age = (fract(t) + o)*slot; return mod(floor(t) - o + n, n);
}
float shown(){ return onBeat() ? floor(u_together + .5) : min(floor(u_together + .5), floor(u_steps + .5)); }
// where item i goes: top left, bottom right, top right, bottom left, and round again. up: 1 for the top ones, -1 for the others
vec2 spot(float i, out float up){
  float n = floor(u_steps + .5), c = mod(i, 4.); if(!onBeat() && n > 1.5 && i > n - 1.5 && c < .5) c = 2.;    // the last is never where the first will be
  vec2 h = hash33(vec3(mod(i, 97.), 5., floor(u_places + .5))).xy; up = mod(c, 2.) < .5 ? 1. : -1.;
  return vec2((c < .5 || c > 2.5 ? -1. : 1.)*uRes.x/uRes.y*u_wide*(.85 + .3*h.x), up*u_high*(.78 + .34*h.y));
}
`;
const SPOT_PARAMS = [
  ['steps','Items / loop',1,32,1,8,I], ['together','Showing at once',1,4,1,2,I], ['settle','Time spent changing (seconds)',0,3,.05,.6],
  ['beat','Change on the beat (live audio or an audio file)',0,1,1,1,B], ['every','On the beat: beats for each item',1,16,1,4,I],
  ['places','Places (same number, same places)',0,99,1,4,I], ['wide','Places: out to the sides',0,1,.01,.5], ['high','Places: up and down',0,1,.01,.52]];
const SPOT_GROUPS = {steps:'Animation', together:'Animation', settle:'Animation', beat:'Animation', every:'Animation', places:'Layout', wide:'Layout', high:'Layout'};

/* ---- the sheet of diagrams: sixteen drawings, white on black, four by four ---- */
const DIAGRAM_KINDS = ['molecule', 'bars', 'surface', 'polar', 'solid', 'graph', 'fan', 'circuit'], DIAGRAM_REACH = 1.45;   // reach: how far a drawing may go from its middle; its own size is 1
// draw one, in a space where the drawing goes from -1 to 1 and y runs down. rnd(): the next number from 0 to 1; w: the line's width
function drawDiagram(cx, kind, rnd, w, notes){
  const {sin, cos, PI, abs, hypot, floor, max, min} = Math, between = (a, b) => a + (b - a)*rnd(), pick = a => a[floor(rnd()*a.length)], hump = t => Math.exp(-t*t);
  const line = (pts, k = 1, close) => { cx.lineWidth = w*k; cx.beginPath(); pts.forEach(([x, y], i) => i ? cx.lineTo(x, y) : cx.moveTo(x, y)); if(close) cx.closePath(); cx.stroke(); };
  const ring = (x, y, r, k = 1) => { cx.lineWidth = w*k; cx.beginPath(); cx.arc(x, y, r, 0, 2*PI); cx.stroke(); }, dot = (x, y, r) => { cx.beginPath(); cx.arc(x, y, r, 0, 2*PI); cx.fill(); };
  const write = (s, x, y, h = .055, right) => { cx.font = `${100*h}px "IBM Plex Mono", "Courier New", monospace`; cx.textAlign = right ? 'right' : 'left'; cx.save(); cx.translate(x, y); cx.scale(.01, .01); cx.fillText(s, 0, 0); cx.restore(); };
  const code = n => Array.from({length: n}, () => pick([...'ABCDEFGHKLMNPRSTUXZ0123456789'])).join(''), num = () => (rnd()*90 + 1).toFixed(rnd() < .5 ? 1 : 2);
  // small print: a block of codes, a leader line out to a label, a cross
  const block = (x, y, rows, k = 7) => { if(notes > 0) for(let i = 0; i < rows; i++) write(code(3 + floor(rnd()*k)), x, y + i*.062, .05); };
  const label = (x, y, dx, dy) => { if(notes <= rnd()*.8) return; const a = x + dx, b = y + dy, s = dx < 0 ? -1 : 1; line([[x, y], [a, b], [a + s*.13, b]], .7); write(pick([num(), code(4), code(6)]), a + s*.15, b + .015, .05, s < 0); };
  const cross = (x, y, r = .04) => { if(notes > 0) line([[x - r, y], [x + r, y]], .8), line([[x, y - r], [x, y + r]], .8); };
  // the two axes of a chart, with ticks and figures
  const axes = (x0, y0, x1, y1) => {
    line([[x0, y1], [x0, y0], [x1, y0]], 1.2); const nx = 16, ny = 12; for(let i = 1; i <= nx; i++){ const x = x0 + (x1 - x0)*i/nx; line([[x, y0], [x, y0 + (i % 4 ? .025 : .05)]], .8); if(i % 4 === 0 && notes > 0) write(String(i*5), x - .03, y0 + .115, .05); }
    for(let i = 1; i <= ny; i++){ const y = y0 + (y1 - y0)*i/ny; line([[x0, y], [x0 - (i % 3 ? .025 : .05), y]], .8); if(i % 3 === 0 && notes > 0) write(String(i*10), x0 - .07, y + .018, .05, true); }
  };
  const mesh = (f, nu, nv, k) => { const P = (i, j) => f(i/nu, j/nv); for(let j = 0; j <= nv; j++) line(Array.from({length: nu*2 + 1}, (_, i) => P(i/2, j)), k); for(let i = 0; i <= nu; i++) line(Array.from({length: nv*2 + 1}, (_, j) => P(i, j/2)), k); };
  const turn = (a, b) => ([x, y, z]) => { const X = x*cos(a) + z*sin(a), Z = z*cos(a) - x*sin(a), k = 1/(1 - (y*sin(b) + Z*cos(b))*.12); return [X*k, (y*cos(b) - Z*sin(b))*k]; };
  if(kind === 'molecule'){
    // rings that share sides, walked out from the middle, then what hangs off them
    const R = .285, cells = new Set(['0,0']), dirs = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], want = 3 + floor(rnd()*3); let at = [0, 0]; for(let k = 0; cells.size < want && k < 60; k++){ const d = pick(dirs), n = [at[0] + d[0], at[1] + d[1]]; if(hypot(n[0] + n[1]/2, n[1]*.87) < 2.3){ cells.add(n.join()); at = rnd() < .7 ? n : at; } }
    const A = [], find = (x, y) => { let i = A.findIndex(a => hypot(a[0] - x, a[1] - y) < .05); if(i < 0){ i = A.length; A.push([x, y, []]); } return i; }, bonds = [], hearts = [];
    for(const c of cells){ const [q, r] = c.split(',').map(Number), X = R*1.732*(q + r/2), Y = R*1.5*r; hearts.push([X, Y]); const v = [0, 1, 2, 3, 4, 5].map(k => find(X + R*sin(k*PI/3), Y + R*cos(k*PI/3))); v.forEach((a, k) => { const b = v[(k + 1) % 6]; if(!A[a][2].includes(b)){ A[a][2].push(b); A[b][2].push(a); bonds.push([a, b, X, Y, k % 2]); } }); }
    const mx = A.reduce((s, a) => s + a[0], 0)/A.length, my = A.reduce((s, a) => s + a[1], 0)/A.length, spin = rnd()*PI, sq = between(.75, 1), T = ([x, y]) => { const a = x - mx, b = y - my; return [a*cos(spin) - b*sin(spin), (a*sin(spin) + b*cos(spin))*sq]; };
    const atom = (x, y, r) => { cx.save(); cx.globalCompositeOperation = 'destination-out'; dot(x, y, r); cx.restore(); ring(x, y, r, 1.3); for(let k = 0; k < 8; k++) line([[x + r*.3*cos(k*PI/4), y + r*.3*sin(k*PI/4)], [x + r*cos(k*PI/4), y + r*sin(k*PI/4)]], .8); dot(x, y, r*.3); };
    for(const [a, b, X, Y, two] of bonds){ const p = A[a], q = A[b]; line([T(p), T(q)], 2.1); if(two){ const s = .8, m = u => [X + (u[0] - X)*s, Y + (u[1] - Y)*s]; line([T(m(p)), T(m(q))], 1.1); } }
    if(rnd() < .6) for(const [X, Y] of hearts) if(rnd() < .6) for(let k = 0; k < 6; k += 2) line([T([X + R*sin(k*PI/3), Y + R*cos(k*PI/3)]), T([X + R*sin((k + 2)*PI/3), Y + R*cos((k + 2)*PI/3)])], .7);
    for(const a of A){ const t = T(a); if(a[2].length > 2 || rnd() < .35){ dot(t[0], t[1], .026); continue; } let dx = 0, dy = 0; for(const b of a[2]){ dx += a[0] - A[b][0]; dy += a[1] - A[b][1]; } const l = hypot(dx, dy) || 1, g = between(.2, .3), e = [a[0] + dx/l*g, a[1] + dy/l*g], u = T(e); line([t, u], 2.1); if(hypot(...u) < 1.15) atom(u[0], u[1], between(.055, .085)); }
    label(...A.map(T).reduce((a, b) => b[0] - b[1] > a[0] - a[1] ? b : a), between(.2, .35), -.3); cross(between(-1.1, -.7), .95); cross(1.05, between(-1, -.4)); block(-1.3, -1.12, 4);
  } else if(kind === 'bars'){
    axes(-1, .8, 1.05, -.85); const n = 40 + floor(rnd()*26), peak = between(.3, .7), wide = between(6, 11), many = rnd() < .45; let h = .3;
    for(let i = 0; i < n; i++){ const x = (i + .5)/n; h = h*.45 + rnd()*.55; const v = min(1.55, .05 + h*.32 + (.35 + .95*rnd())*1.25*(hump((x - peak)*wide) + (many ? .5*hump((x - peak*.35)*14) : 0))), X = -1 + 2*i/n, bw = 2/n*(rnd() < .8 ? .62 : .9); if(rnd() < .22){ cx.lineWidth = w*.8; cx.strokeRect(X, .8 - v, bw, v); } else cx.fillRect(X, .8 - v, bw, v); }
    if(rnd() < .5) line(Array.from({length: 41}, (_, i) => [-1 + i/20, .8 - .3 - 1.05*hump((i/40 - peak)*wide*.7)]), .8); label(-1 + 2*peak, -.6, between(.25, .5), -.35); block(.75, -.9, 5);
  } else if(kind === 'surface'){
    const v = floor(rnd()*3), a = rnd()*6, t = turn(a, between(.35, .6)), wob = between(1, 2.6);
    if(v === 0) mesh((u, q) => { const A = u*2*PI, r = .16 + .9*q, dip = .75*Math.exp(-q*5.5); return t([r*cos(A), dip + .09*sin(A*2 + wob)*q - .2, r*sin(A)]); }, 40, 13, .62);
    else if(v === 1) mesh((u, q) => { const A = u*2*PI, B1 = q*2*PI, r = .62 + (.27 + .08*sin(A*3 + wob))*cos(B1); return t([r*cos(A), (.3 + .1*cos(A*2))*sin(B1) + .16*sin(A*2 + wob), r*sin(A)]); }, 34, 14, .62);
    else mesh((u, q) => { const x = u*2 - 1, z = q*2 - 1; return t([x*.95, .25 - .85*Math.exp(-((x - .2)**2 + (z + .1)**2)*5) + .28*Math.exp(-((x + .5)**2 + (z - .3)**2)*9) + .05*sin(x*7*wob), z*.95]); }, 26, 26, .62);
    for(let i = 0; i < 6; i++){ const A = i*PI/3 + rnd(), x = .8*cos(A), y = .38*sin(A); label(x, y, (x < 0 ? -1 : 1)*between(.12, .3), (y < 0 ? -1 : 1)*between(.25, .5)); } block(.85, .72, 5, 5);
  } else if(kind === 'polar'){
    const rings = 12 + floor(rnd()*8), spokes = 36 + 12*floor(rnd()*3), thick = rnd()*6; for(let r = 1; r <= rings; r++) ring(0, 0, r/rings*.95, r === rings ? 1.6 : .62);
    for(let s = 0; s < spokes; s++){ const A = s/spokes*2*PI, i0 = s % 3 ? .3 : .08; line([[i0*cos(A), i0*sin(A)], [.95*cos(A), .95*sin(A)]], .6); } for(let k = 0; k < 7; k++){ const b = floor(rnd()*spokes), r = floor(between(3, rings)), g = .95/rings; cx.beginPath(); cx.arc(0, 0, r*g, b/spokes*2*PI, (b + 2)/spokes*2*PI); cx.arc(0, 0, (r - 1)*g, (b + 2)/spokes*2*PI, b/spokes*2*PI, true); cx.fill(); }
    cx.beginPath(); for(let s = 0; s <= 72; s++){ const A = s/72*2*PI, r = .2 + .07*sin(A*3 + thick) + .05*sin(A*7 + thick*2) + (s % 2)*.02; s ? cx.lineTo(r*cos(A), r*sin(A)) : cx.moveTo(r*cos(A), r*sin(A)); } cx.fill();
    line([[0, -1.1], [0, 1.1]], 1.5); line([[-1.1, 0], [1.1, 0]], 1.5); const A = between(2, 5); line([[0, 0], [1.1*cos(A), 1.1*sin(A)]], 1.7); dot(.8*cos(A), .8*sin(A), .035); if(notes > 0){ write('N', -.022, -1.13, .075); write('S', -.022, 1.2, .075); } label(-.6, -.3, -.45, -.1); label(.7, -.65, .2, -.2);
  } else if(kind === 'solid'){
    const v = floor(rnd()*3);
    if(v === 0){                                                         // a ball of triangles, back and front
      const g = 1.618, V = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(q => q.map(x => x/1.902)), t = turn(rnd()*6, between(.2, .9)), P = V.map(q => t(q.map(x => x*.86)));
      for(let i = 0; i < 12; i++) for(let j = i + 1; j < 12; j++){ const d = hypot(V[i][0] - V[j][0], V[i][1] - V[j][1], V[i][2] - V[j][2]); if(d < 1.1) line([P[i], P[j]], 1.5); else if(d < 1.8) line([P[i], P[j]], .55); } P.forEach(q => dot(q[0], q[1], .03)); ring(0, 0, 1, .8); ring(0, 0, 1.04, .5); label(P[3][0], P[3][1], .35, .3); cross(-1.15, -1); cross(1.15, 1);
    } else if(v === 1){                                                  // cubes in a honeycomb
      const s = .245; for(let r = -2; r <= 2; r++) for(let q = -2; q <= 2; q++){ if(abs(q + r) > 2 || rnd() < .18) continue; const X = s*1.732*(q + r/2), Y = s*1.5*r, c = k => [X + s*.94*sin(k*PI/3), Y - s*.94*cos(k*PI/3)]; line([0, 1, 2, 3, 4, 5].map(c), 1.5, true); for(const k of [1, 3, 5]) line([[X, Y], c(k)], 1.5); for(const k of [1, 3, 5]) line([[X, Y - s*.3], [c(k)[0]*.75 + X*.25, c(k)[1]*.75 + Y*.25]], .5); }
      label(.7, .3, .3, .4); block(-1.3, .72, 6); block(.75, .95, 3);
    } else {                                                             // triangles in triangles
      const c = k => { const A = -PI/2 + k*2*PI/3; return [cos(A)*1.1, sin(A)*1.1 + .18]; }, m = [between(-.12, .12), between(.1, .3)]; line([0, 1, 2].map(c), 2.4, true); line([0, 1, 2].map(k => c(k).map(x => x*.86 + .025)), 1, true); for(const k of [0, 1, 2]) line([m, c(k)], 1.8); dot(...m, .04);
      for(let i = 1; i < 6; i++) for(const k of [0, 1, 2]){ const a = c(k), b = c((k + 1) % 3), f = i/6, p = [m[0] + (a[0] - m[0])*f, m[1] + (a[1] - m[1])*f], q = [m[0] + (b[0] - m[0])*f, m[1] + (b[1] - m[1])*f]; cx.lineWidth = w*.9; cx.beginPath(); cx.moveTo(...p); cx.quadraticCurveTo((p[0] + q[0])/2 - (a[0] + b[0])*.09, (p[1] + q[1])/2 - (a[1] + b[1] - .36)*.09, ...q); cx.stroke(); } line([[0, -1.05], [0, 1.2]], .7); if(notes > 0) for(const k of [0, 1, 2]) write(pick(['A', 'B', 'K', 'Z']) + k, c(k)[0] + .05, c(k)[1], .08);
    }
  } else if(kind === 'graph'){
    axes(-1, .8, 1.1, -.95); const n = 8, xs = Array.from({length: n}, (_, i) => -.93 + 1.9*i/(n - 1)), high = floor(rnd()*n);
    if(rnd() < .45){                                                      // a net of triangles standing on the axes
      const P = [[-1, .8], [between(-.4, 0), -.85], [1, .55], [between(-.1, .3), between(0, .3)]]; for(let i = 0; i < 4; i++) for(let j = i + 1; j < 4; j++) line([P[i], P[j]], 1.4); const [a, b, c] = [P[0], P[1], P[3]]; for(let i = 1; i < 16; i++){ const f = i/16, L = (p, q) => [p[0] + (q[0] - p[0])*f, p[1] + (q[1] - p[1])*f]; line([L(a, b), L(c, b)], .6); line([L(b, a), L(b, c)], .6); } P.forEach(p => dot(...p, .035));
    } else for(let s = 0; s < 3; s++){ const ys = xs.map((_, i) => .72 - rnd()*(.25 + s*.2) - (s === 0 && i === high ? 1.15 : 0)), P = xs.map((x, i) => [x, ys[i]]); line(P, s ? 1 : 2); P.forEach(p => { if(s) ring(...p, .022, .8); else dot(...p, .03); }); if(!s) for(const p of P) line([p, [p[0], .8]], .45); }
    label(xs[2], .1, .2, -.4); label(.7, .3, .2, -.35); if(notes > 0){ const x = between(.35, .6); cx.lineWidth = w*.8; cx.strokeRect(x, -.95, .42, .34); for(let i = 0; i < 4; i++) cx.fillRect(x + .04, -.89 + i*.07, .1 + rnd()*.24, .035); }
  } else if(kind === 'fan'){
    // threads strung between two moving points, inside a dial
    const a0 = rnd()*6, k1 = pick([2, 3]), n = 58; ring(0, 0, 1, 1.4); ring(0, 0, .5, .9); for(let i = 0; i < 60; i++){ const A = i*PI/30; line([[cos(A)*(i % 5 ? .96 : .9), sin(A)*(i % 5 ? .96 : .9)], [cos(A), sin(A)]], .7); }
    for(let i = 0; i <= n; i++){ const A = a0 + i/n*between(1.95, 2.05), B1 = a0 + 2.4 + i/n*2*k1; line([[cos(A)*.98, sin(A)*.98], [cos(B1)*.5, sin(B1)*.5]], .8); } if(rnd() < .5) for(let i = 0; i < 6; i++) ring(.5*cos(i*PI/3), .5*sin(i*PI/3), .5, .8);
    line([[-1.15, 0], [1.15, 0]], .8); line([[0, -1.15], [0, 1.15]], .8); const A = a0 + 4; line([[cos(A), sin(A)], [cos(A)*1.25, sin(A)*1.25]], 1.4); dot(cos(A), sin(A), .04); block(-1.35, 1.02, 5); cross(1.2, -1.1);
  } else {
    // signals crossing a frame, with parts let into the lines
    cx.lineWidth = w; const x0 = -1.15, x1 = 1.15; line([[x0, -.7], [x0, -.8], [x1 - .3, -.8]], 1); line([[x1, .5], [x1, .72], [x0 + .4, .72]], 1);
    for(let s = 0; s < 6; s++){ const y = -.55 + s*.21, f = between(2, 5), h = rnd() < .5 ? .09 : .02, g = rnd()*6; line(Array.from({length: 61}, (_, i) => { const x = x0 + (x1 - x0)*i/60; return [x, y + h*sin(x*f + g) + h*.5*sin(x*f*2.3)]; }), s % 2 ? .8 : 1.5); for(let k = 0; k < 2; k++){ const x = between(-1, .9), wd = between(.08, .24); cx.save(); cx.globalCompositeOperation = 'destination-out'; cx.fillRect(x, y - .045, wd, .09); cx.restore(); cx.lineWidth = w; if(rnd() < .4) cx.fillRect(x, y - .045, wd, .09); else cx.strokeRect(x, y - .045, wd, .09); } }
    for(let k = 0; k < 5; k++){ const x = between(-1, 1); line([[x, -.8 + rnd()*.4], [x, .2 + rnd()*.5]], .7); dot(x, -.55 + floor(rnd()*6)*.21, .025); } label(-.8, -.8, .2, -.25); label(.6, .72, .2, .25); block(.95, -.72, 3, 4); block(-1.1, .95, 3);
  }
}
const diagramTex = new Map();   // settings -> texture, most recent last
function diagramSheet(p, T){
  const cv = document.createElement('canvas'); cv.width = cv.height = T*4; const cx = cv.getContext('2d'), k = T/2/DIAGRAM_REACH; cx.fillStyle = cx.strokeStyle = '#fff'; cx.lineJoin = cx.lineCap = 'round';
  for(let i = 0; i < 16; i++){
    let n = (Math.round(p.seed)*977 + i*7919 + 13) >>> 0; const rnd = () => { n = (n + 0x6D2B79F5) >>> 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0)/4294967296; };
    const x = i % 4*T, y = Math.floor(i/4)*T; cx.save(); cx.beginPath(); cx.rect(x + 2, y + 2, T - 4, T - 4); cx.clip(); cx.translate(x + T/2, y + T/2); cx.scale(k, k); for(let j = 0; j < 5; j++) rnd();
    drawDiagram(cx, DIAGRAM_KINDS[(Math.round(p.kind) || i % DIAGRAM_KINDS.length + 1) - 1], rnd, .0078*p.line, p.notes); cx.restore();
  }
  return cv;
}
// red channel only: a drawing is a stencil, coloured by the shader
function stencilTexture(cv, mips){
  const cx = cv.getContext('2d'); cx.globalCompositeOperation = 'destination-over'; cx.fillStyle = '#000'; cx.fillRect(0, 0, cv.width, cv.height);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, cv); if(mips) gl.generateMipmap(gl.TEXTURE_2D);
  for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return tex;
}
// on unit 5 (12-render.js calls this for a form that reads uDiagrams)
function bindDiagrams(loc, st, ep){
  const T = +st.p.size > .5 ? 1000 : 640, p = {kind: +ep.kind || 0, seed: +ep.seed || 0, line: +st.p.line || 1, notes: +st.p.notes || 0}, key = [T, Math.round(p.kind), Math.round(p.seed), p.line.toFixed(2), p.notes.toFixed(2)].join(); gl.activeTexture(gl.TEXTURE5);
  let e = diagramTex.get(key); diagramTex.delete(key); if(e && gl.isTexture(e)) gl.bindTexture(gl.TEXTURE_2D, e); else e = stencilTexture(diagramSheet(p, T), true);
  diagramTex.set(key, e); while(diagramTex.size > 4){ const [k, v] = diagramTex.entries().next().value; gl.deleteTexture(v); diagramTex.delete(k); }
  gl.uniform1i(loc.uDiagrams, 5); if(loc.uDiagramPx) gl.uniform1f(loc.uDiagramPx, T); gl.activeTexture(gl.TEXTURE0);
}
SCENES.diagrams = {
  name:'Data diagrams', kind:'2d', group:'graphic', bg:true, kicks:true,
  params:[
    ['kind','Kind: mixed · molecules · bars · surfaces · dials · solids · graphs · threads · signals',0,8,1,0,I], ['seed','Set of drawings',0,99,1,1,I], ['size','Size',.05,1.2,.01,.24], ['line','Line weight',.4,4,.1,1.6,BUILT], ['notes','Small print',0,1,.01,1,BUILT],
    ...SPOT_PARAMS, ['flips','Drawings flicked through',1,12,1,4,I], ['glitch','Torn while it changes',0,1,.01,.25],
    ['ink','Ink (palette pos)',0,1,.005,0], ['own','Each in its own colour',0,1,.01,0], ['faint','Older ones fade back',0,1,.01,0],
  ],
  groups:{kind:'Shape', seed:'Shape', size:'Layout', line:'Shape', notes:'Shape', ...SPOT_GROUPS, flips:'Animation', glitch:'Animation', ink:'Colour & shading', own:'Colour & shading', faint:'Colour & shading'},
  glsl: SPOTS + `
uniform sampler2D uDiagrams; uniform float uDiagramPx;                 // sixteen drawings, and how many pixels wide each is
vec3 image(vec2 p){
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.); float many = shown(), lod = max(0., log2(uDiagramPx/${(2*DIAGRAM_REACH).toFixed(2)}*2./(uRes.y*uZoom)/u_size) - .35);
  for(int o = 3; o >= 0; o--){                                          // the newest on top
    float fo = float(o), age, slot, up; if(fo >= many) continue; float i = itemAt(fo, age, slot); vec2 q = (p - spot(i, up))/u_size; if(max(abs(q.x), abs(q.y)) > ${(DIAGRAM_REACH + .3).toFixed(2)}) continue;
    float all = min(u_settle, slot*.8), step1 = floor(age/max(all, 1e-3)*floor(u_flips + .5)), tile = mod(i*5., 16.);
    if(age < all){ vec2 h = hash33(vec3(i, step1, 21.)).xy; tile = mod(tile + 1. + floor(h.x*14.99), 16.); float band = floor(q.y*7. + h.y*9.); q.x += (hash12(vec2(band, i + step1*7.)) - .5)*u_glitch*step(.55, hash12(vec2(band + 40., step1 + i*3.))); }
    vec2 at = q/${(2*DIAGRAM_REACH).toFixed(2)}; if(max(abs(at.x), abs(at.y)) > .495) continue;
    vec2 cell = vec2(mod(tile, 4.), floor(tile/4.)); float m = textureLod(uDiagrams, (cell + vec2(.5 + at.x, .5 - at.y))/4., min(lod, 5.)).r;
    col = bgOver(col, pal(u_ink + u_own*hash11(i + 3.)), m*(1. - u_faint*fo/max(many, 1.)));
  }
  return bgDone(col);
}`
};

/* ---- names: a sheet of letters, and a table with a row for each name ---- */
const NAME_ROWS = 32, NAME_LETTERS = 48, NAME_CELL = 1.5, NAME_COLS = 16, NAME_LINES = 10;   // cell: a letter's square on the sheet, in letter heights
const NAME_ABC = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'];
const nameList = str => { const l = String(str || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, NAME_ROWS).map(s => [...s].slice(0, NAME_LETTERS)); return l.length ? l : [[' ']]; };
// which letters are on the sheet, and for each letter of each name: its number there, its middle and width, and the run of letters it may be mistaken for
function nameTable(names, width, track){
  const sheet = [...NAME_ABC], room = NAME_COLS*NAME_LINES; for(const n of names) for(const ch of n) if(ch.trim() && !sheet.includes(ch) && sheet.length < room) sheet.push(ch);
  const data = new Float32Array((NAME_LETTERS + 1)*NAME_ROWS*4), extra = sheet.length - 62;
  const run = ch => /[0-9]/.test(ch) ? [52, 10] : ch.toLowerCase() === ch.toUpperCase() ? /\p{L}/u.test(ch) ? [62, extra] : [0, 0] : /[\u0370-\uffff]/.test(ch) ? [62, extra] : ch === ch.toUpperCase() ? [0, 26] : [26, 26];
  names.forEach((n, r) => { let x = 0; n.forEach((ch, c) => { const w = width(ch), id = sheet.indexOf(ch), [from, many] = run(ch); data.set([ch.trim() ? id : -1, x + w/2, w, from*256 + many], (r*(NAME_LETTERS + 1) + c + 1)*4); x += w + track; }); data.set([n.length, Math.max(.01, x - track)], r*(NAME_LETTERS + 1)*4); });
  return {sheet, data};
}
const namesTex = new Map(), forgetNames = () => { for(const e of namesTex.values()){ gl.deleteTexture(e.tex); gl.deleteTexture(e.table); } namesTex.clear(); };
function namesFor(t, F, weight){
  const fam = TEXT_FONTS.includes(t.font) ? t.font : 'Anton', font = px => `${FONT_WEIGHT[fam] || '400'} ${px}px ${FONTS_OUT.has(fam) ? '' : `"${fam}", `}"Arial Black", sans-serif`, names = nameList(t.str), all = NAME_ABC.join('') + t.str;
  if(!fontReady(fam, all)) loadFont(fam, all).then(() => dropText(t.font));
  const C = Math.round(F*NAME_CELL), cv = document.createElement('canvas'); cv.width = C*NAME_COLS; cv.height = C*NAME_LINES; const cx = cv.getContext('2d'); cx.font = font(F);
  const {sheet, data} = nameTable(names, ch => cx.measureText(ch).width/F, +t.track || 0); cx.fillStyle = cx.strokeStyle = '#fff'; cx.lineJoin = 'round'; cx.textBaseline = 'middle'; cx.textAlign = 'center';
  sheet.forEach((ch, i) => { const x = i % NAME_COLS*C, y = Math.floor(i/NAME_COLS)*C; cx.save(); cx.beginPath(); cx.rect(x + 1, y + 1, C - 2, C - 2); cx.clip(); cx.fillText(ch, x + C/2, y + C/2); if(weight){ cx.lineWidth = Math.abs(weight)*F*(weight < 0 ? .09 : .14); if(weight < 0) cx.globalCompositeOperation = 'destination-out'; cx.strokeText(ch, x + C/2, y + C/2); } cx.restore(); });   // a line round the edge, taken away or added
  const tex = stencilTexture(cv, true), table = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, table); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, NAME_LETTERS + 1, NAME_ROWS, 0, gl.RGBA, gl.FLOAT, data);
  for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return {tex, table, many: names.length, px: C};
}
// on units 0 and 5 (12-render.js calls this for a form with a list of names)
function bindNames(loc, st){
  const t = st.text || TEXT_DEFAULT, F = +st.p.tsize > .22 ? 200 : 96, weight = +st.p.weight || 0, key = [F, weight.toFixed(2), t.font, (+t.track || 0).toFixed(3), t.str].join('\u0001'); let e = namesTex.get(key); namesTex.delete(key);
  gl.activeTexture(gl.TEXTURE5); if(!e || !gl.isTexture(e.tex)) e = namesFor(t, F, weight); namesTex.set(key, e);
  while(namesTex.size > 6){ const [k, v] = namesTex.entries().next().value; gl.deleteTexture(v.tex); gl.deleteTexture(v.table); namesTex.delete(k); }
  gl.bindTexture(gl.TEXTURE_2D, e.table); gl.uniform1i(loc.uTable1, 5); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.tex); gl.uniform1i(loc.uLetters, 0);
  if(loc.uNames) gl.uniform2f(loc.uNames, e.many, e.px); if(loc.uNamesOff) gl.uniform3f(loc.uNamesOff, +t.x || 0, +t.y || 0, +t.lineH || 1);
}
SCENES.decode = {
  name:'Decoding names', kind:'2d', bg:true, text:true, list:true, section:'text', kicks:true,
  params:[
    ['tsize','Text size',.02,1,.005,.05], ['narrow','Letter width',.4,1.6,.01,.8], ['weight','Letter weight: thin → heavy',-1,1,.01,-.45,BUILT], ['list','Show the whole list',0,1,1,0,B], ['align','Line up: by the edges · left · middle · right',0,3,1,0,I], ['above','Away from its place',-1,1,.005,.31],
    ...SPOT_PARAMS, ['wrong','Letters start wrong',0,1,.01,1], ['flips','Changes a second',2,40,1,12,I], ['near','Settle one by one → together',0,1,.01,0],
    ['ink','Ink (palette pos)',0,1,.005,0], ['own','Each in its own colour',0,1,.01,0], ['wild','Wrong letters: colour (palette pos)',0,1,.005,0], ['faint','Older ones fade back',0,1,.01,0],
  ],
  groups:{tsize:'Layout', narrow:'Layout', weight:'Layout', list:'Layout', align:'Layout', above:'Layout', ...SPOT_GROUPS, wrong:'Animation', flips:'Animation', near:'Animation', ink:'Colour & shading', own:'Colour & shading', wild:'Colour & shading', faint:'Colour & shading'},
  glsl: SPOTS + `
uniform sampler2D uLetters; uniform highp sampler2D uTable1; uniform vec2 uNames; uniform vec3 uNamesOff;   // how many names, and a letter square's pixels; the offset and line height from the Text panel
float letter(float g, vec2 q, float lod, float zoom){                  // letter g, q in letter heights from its middle
  if(g < 0. || max(abs(q.x), abs(q.y)) > ${(NAME_CELL*.49).toFixed(3)}) return 0.; vec2 cell = vec2(mod(g, ${NAME_COLS}.), floor(g/${NAME_COLS}.));
  float v = textureLod(uLetters, (cell + .5 + vec2(q.x, -q.y)/${NAME_CELL.toFixed(2)})/vec2(${NAME_COLS}., ${NAME_LINES}.), lod).r; return clamp((v - .5)*zoom + .5, 0., 1.);
}
// name r at q (letter heights, from the start of the name), item i, age seconds in; all: when it has settled
vec2 nameAt(float r, vec2 q, float i, float age, float all, float lod, float zoom){
  float n = texelFetch(uTable1, ivec2(0, int(r)), 0).x; vec2 best = vec2(0.);
  for(int c = 1; c <= ${NAME_LETTERS}; c++){
    if(float(c) > n) break; vec4 L = texelFetch(uTable1, ivec2(c, int(r)), 0); float dx = q.x - L.y; if(abs(dx) > ${(NAME_CELL*.5).toFixed(2)}) continue;
    float fc = float(c), g = L.x, from = floor(L.w/256.), many = L.w - from*256., done = all*mix(.25 + .75*hash12(vec2(fc*1.7, i*3.1 + 2.)), 1., u_near), off = 0.;
    if(age < done && many > .5 && hash12(vec2(fc*3.3, i + 9.)) < u_wrong){ g = from + floor(hash33(vec3(fc, i, floor(age*u_flips + hash11(fc)))).x*many*.9999); off = 1.; }
    float m = letter(g, vec2(dx, q.y), lod, zoom); if(m > best.x) best = vec2(m, off);
  }
  return best;
}
vec3 image(vec2 p){
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.); float s = u_tsize*2., sx = s*u_narrow, asp = uRes.x/uRes.y, edge = asp*.93, pick = floor(u_align + .5), age, slot, up; p -= uNamesOff.xy*s;
  float texel = uNames.y/${NAME_CELL.toFixed(2)}*2./(uRes.y*uZoom)/s, lod = clamp(log2(texel) - .2, 0., 5.), zoom = max(1., .8/texel);
  if(u_list > .5){
    float high = uNamesOff.z*1.25*s, row = floor(uNames.x*.5 - p.y/high), i = itemAt(0., age, slot); if(row < 0. || row >= uNames.x) return bgDone(col);
    float wide = texelFetch(uTable1, ivec2(0, int(row)), 0).y*sx, x = pick < .5 || pick > 1.5 && pick < 2.5 ? -wide*.5 : pick < 1.5 ? -edge : edge - wide; bool turn = abs(mod(i, uNames.x) - row) < .5;
    vec2 m = nameAt(row, vec2(p.x - x, p.y - ((uNames.x - 1.)*.5 - row)*high)/vec2(sx, s), i, turn ? age : 99., min(u_settle, slot*.8), lod, zoom);
    return bgDone(bgOver(col, mix(pal(u_ink + u_own*hash11(row + 3.)), pal(u_wild), m.y), m.x*(turn ? 1. : 1. - u_faint*.75)));
  }
  float many = shown();
  for(int o = 3; o >= 0; o--){
    float fo = float(o); if(fo >= many) continue; float i = itemAt(fo, age, slot), r = mod(i, uNames.x); vec2 at = spot(i, up); at.y += up*u_above; at.y = clamp(at.y, min(-1. + s*.6, 0.), max(1. - s*.6, 0.)); vec2 q = p - at; if(abs(q.y) > s*.8) continue;
    float wide = texelFetch(uTable1, ivec2(0, int(r)), 0).y*sx, x = pick > .5 && pick < 1.5 ? -edge : pick > 2.5 ? edge - wide : clamp(at.x - wide*.5, min(-edge, edge - wide), max(edge - wide, -edge));   // by the edges: beside its place, but never off the frame
    vec2 m = nameAt(r, vec2(p.x - x, q.y)/vec2(sx, s), i, age, min(u_settle, slot*.8), lod, zoom); col = bgOver(col, mix(pal(u_ink + u_own*hash11(i + 3.)), pal(u_wild), m.y), m.x*(1. - u_faint*fo/max(many, 1.)));
  }
  return bgDone(col);
}`
};
{
  const crew = 'Night Orchid\nVelvet Static\nMOTHWING\nDJ Low Tide\nKelp & Bone\nSaint Vertigo\nOXBOW\nMara Quill', G = {loop:12, grain:0};
  PRESETS.push(
    TP('Line-up','decode',{str:crew,font:'Space Mono',track:0},{},['#ffffff','#19e3d8'],{c0:'#011a20',c1:'#0a5a72'},G),
    TP('Departures board','decode',{str:'GATE 01  MOONRISE\nGATE 02  STATIC CITY\nGATE 03  HARBOUR 9\nGATE 04  GLASS FIELDS\nGATE 05  NOWHERE\nGATE 06  LAST TRAIN',font:'VT323',track:.03,lineH:1},{list:1,align:1,narrow:1,weight:0,tsize:.085,steps:6,settle:1.6,flips:18,wild:.5,near:.2},['#ffc23a','#fff0c0'],{c0:'#0c0b09',c1:'#17140e'},G),
    TP('One big word','decode',{str:'SIGNAL\nMIRROR\nTEMPLE\nOCTAVE',font:'Rubik Mono One',track:0},{narrow:1,weight:0,tsize:.16,wide:0,high:0,above:0,together:1,steps:4,settle:1.2,own:1,flips:20},['#101010','#d8263a','#1f4fd8'],{c0:'#f4efe4',c1:'#e4dccb'},{loop:8,grain:0}),
    TP('Console green','decode',{str:'> open archive\n> 4 files found\n> decoding\n> do not reply\n> signal lost',font:'IBM Plex Mono',track:0,lineH:1.2},{list:1,align:1,narrow:1,weight:0,tsize:.07,steps:5,settle:2,wrong:.8,faint:.6,wild:.5},['#5cff8a','#d8ffe2'],{c0:'#020a05',c1:'#06180c'},{loop:15,grain:.02}),
    TP('Marquee names','decode',{str:crew,font:'Bebas Neue',track:.04},{narrow:1,weight:0,tsize:.16,together:2,high:.5,above:0,settle:.9,own:1,align:2,steps:12},['#ff4fa8','#ffd23f','#3be0d0','#ffffff'],{c0:'#160a2a',c1:'#3a1458'},G),
    TP('Whispered list','decode',{str:crew,font:'Playfair Display',track:.02,lineH:1.05},{list:1,align:2,narrow:1,weight:0,tsize:.08,steps:8,settle:1.1,wrong:.6,flips:9,faint:.7,wild:.5},['#3a2a22','#b8482e'],{c0:'#f3ebdf',c1:'#e6d8c6'},{loop:16,grain:0}),
  );
}
