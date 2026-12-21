/* ============================================================================
   Pattern ink: hand-inked pattern fills that boil like stop motion, after the
   flat-ink reels on https://www.instagram.com/darren.computer/ (for example
   https://www.instagram.com/p/DhBXSpfJP0q/): every surface of a room filled with
   its own pattern (dashes that follow the form, leopard spots, wavy suit stripes,
   labyrinth worms, a chevron rug, blinds shadows, floating eyes), solid black
   silhouettes with glowing eyes, two or three inks, and palette flips on the beat.

   - INK_LIB: the patterns, shared by both scenes below. Each returns ink cover
     (0 to 1) at a point, antialiased to the pixel; a boil step nudges the marks.
   - Pattern rooms (patternRoom): original tableaux drawn from shapes, every region
     filled with a pattern from INK_LIB. No picture needed.
   - Pattern ink (fxPatternInk): an effect that splits the layers below into
     brightness bands and fills each with a pattern, so a photo dropped into Image
     cut-out (or any visualizer) takes the same look.
   docs/pattern-ink.md has the workflow.
   ========================================================================== */
const INK_PATTERNS = ['flat', 'dashes', 'spots', 'rings', 'waves', 'labyrinth', 'chevrons', 'bands', 'speckle', 'eyes'];
const INK_LIB = `
// ---- Pattern ink library (05c-pattern-ink.js) ----
float inkAA(float d, float px){ return 1. - smoothstep(-px, px, d); }
// a boil step's small, random turn of a noise field: each step jitters round the same layout instead of
// drifting, so the patterns hold their shape and the loop's last step leads straight back to its first
float inkJit(float st, float b, float k){ return b*k*hash11(st*1.618 + .5); }
// a cell's mark centre: jittered in its cell, nudged a little each boil step (b: 0 still, 1 about a third of a cell)
vec2 inkCell(vec2 c, float cs, float st, float b, float salt){
  vec3 h = hash33(vec3(c, salt)), g = hash33(vec3(c, st*1.37 + salt + 17.)) - .5;
  return (c + .5 + (h.xy - .5)*.6 + g.xy*b*.3)*cs;
}
// dashes: a capsule per jittered cell, turned to angle a (each a little its own way), asp long × 1 wide
float inkDashes(vec2 p, float cs, float a, float asp, float fill, float st, float b, float px){
  vec2 gi = floor(p/cs); float cov = 0., r = 1./asp;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 c = gi + vec2(float(i), float(j));
    vec3 h = hash33(vec3(c, 5.3));
    vec2 cp = inkCell(c, cs, st, b, 1.);
    float sz = cs*.5*fill*(.75 + .35*h.z);
    float an = a + (h.z - .5)*.4 + (vnoise3(vec3(cp*2.5, 1.3)) - .5)*1.1 + (hash13(vec3(c, st + 9.)) - .5)*b*.35;
    vec2 q = rot(an)*(p - cp)/sz;
    float d = length(vec2(q.x - clamp(q.x, -1. + r, 1. - r), q.y)) - r;
    cov = max(cov, inkAA(d*sz, px));
  }
  return cov;
}
// spots: a ragged blob per cell; ring > 0 hollows each into a leopard rosette
float inkSpots(vec2 p, float cs, float fill, float ring, float st, float b, float px){
  vec2 gi = floor(p/cs); float cov = 0.;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 c = gi + vec2(float(i), float(j));
    vec3 h = hash33(vec3(c, 7.7));
    vec2 cp = inkCell(c, cs, st, b, 2.);
    float sz = cs*.42*fill*(.7 + .45*h.z);
    vec2 q = rot(h.y*TAU)*(p - cp)/sz, e = vec2(1., .55 + .35*h.x);
    float w = vnoise3(vec3(q*1.6 + c*7.1, inkJit(st, b, .8) + h.z*9.)) - .5;
    float d = (length(q/e) - 1. + w*.55)*e.y*sz;
    if(ring > 0.) d = max(d, -(d + ring*sz*.5));
    cov = max(cov, inkAA(d, px));
  }
  return cov;
}
// wavy stripes: bands along direction a, one every per, ink share w, squiggling and broken like a drawn line
float inkWaves(vec2 p, float per, float a, float w, float wob, float brk, float st, float b, float px){
  vec2 dv = vec2(cos(a), sin(a)), nv = vec2(-dv.y, dv.x);
  float s = dot(p, dv)/per, u = dot(p, nv)/per, bs = inkJit(st, b, .7);
  u += (vnoise3(vec3(p/per*.22, 2. + bs*.5)) - .5)*1.1;                 // the lines drift apart and together
  float li = floor(u), am = wob*(.07 + .09*vnoise3(vec3(s*.4, li*5.1, bs + 8.)));   // each line squiggles its own way (never past the gap, so no seams)
  u += am*((vnoise3(vec3(s*2.2, li*7.3, bs)) - .5)*1.6 + sin(s*(8. + 3.*vnoise3(vec3(s*.3, li, 2.))) + li*2.1)*.9);
  float d = (abs(fract(u) - .5) - .5*w*(.7 + .6*vnoise3(vec3(s*.7, u*.9, bs + 3.))))*per;
  float k = brk > 0. ? smoothstep(brk*.6, brk*.6 + .05, vnoise3(vec3(s*.9, floor(u)*3.7, bs))) : 1.;
  return inkAA(d, px*1.6)*k;
}
// labyrinth: the contour lines of a noise field, like reaction-diffusion worms; per sets the gap
float inkLabyF(vec2 q, float bs){ return vnoise3(vec3(q, bs)) + .5*vnoise3(vec3(q*2.03 + 3.1, bs*1.3 + 7.)); }
float inkLaby(vec2 p, float per, float w, float st, float b, float px){
  vec2 q = p/per*.5; float bs = inkJit(st, b, .5), e = .01;
  float f = inkLabyF(q, bs)*4.;
  vec2 g = vec2(inkLabyF(q + vec2(e, 0.), bs)*4. - f, inkLabyF(q + vec2(0., e), bs)*4. - f)/e*.5/per;   // its slope, per scene unit
  float d = abs(f - floor(f + .5))/max(length(g), 1e-3);                 // distance to the nearest whole-number contour
  return inkAA(d - per*w*.5, px);                                        // so every line is the same width
}
// chevrons: zigzag bands across direction a (a rug), one every per
float inkChevron(vec2 p, float per, float a, float w, float px){
  vec2 dv = vec2(cos(a), sin(a)), nv = vec2(-dv.y, dv.x);
  float u = dot(p, nv)/per + abs(fract(dot(p, dv)/per*.5) - .5)*2.;
  return inkAA((abs(fract(u) - .5) - .5*w)*per*.7, px);
}
// straight bands (blinds shadows), sliding shift whole bands; shift a whole number per loop and it loops
float inkBands(vec2 p, float per, float a, float w, float shift, float px){
  float u = dot(p, vec2(-sin(a), cos(a)))/per - shift;
  return inkAA((abs(fract(u) - .5) - .5*w)*per, px);
}
// speckle: a fine dot in a share dens of the cells (stars, grain)
float inkSpeckle(vec2 p, float cs, float dens, float st, float b, float px){
  vec2 c = floor(p/cs); vec3 h = hash33(vec3(c, 31.));
  if(h.z > dens) return 0.;
  vec2 cp = (c + .25 + .5*h.xy)*cs + (hash33(vec3(c, st + 2.)).xy - .5)*cs*b*.2;
  return inkAA(length(p - cp) - cs*(.09 + .08*hash13(vec3(c, 3.))), px);
}
// eye motifs: in a share dens of the cells an almond (ink) round a pupil (ground) that glances about; each eye
// bobs once a loop with a phase of its own
float inkEyes(vec2 p, float cs, float dens, float st, float b, float px){
  vec2 c = floor(p/cs); vec3 h = hash33(vec3(c, 41.));
  if(h.z > dens) return 0.;
  float s = cs*.36*(.65 + .35*h.y);
  vec2 q = p - (c + .5)*cs - (h.xy - .5)*cs*.15 - cs*.06*vec2(sin(T + h.x*TAU), cos(T + h.y*TAU));
  q = rot((h.x - .5)*.7)*q;
  float lens = max(length(q - vec2(0., .886*s)), length(q + vec2(0., .886*s))) - 1.336*s;   // two circles: an almond 2s wide, .9s tall
  vec2 g = (hash33(vec3(c, floor(uPhase*4.) + 5.)).xy - .5)*vec2(.8, .3)*s;   // a new glance each quarter loop
  float pupil = length(q - g) - s*.3;
  return inkAA(lens, px)*(1. - inkAA(pupil, px));
}
// pattern pat (INK_PATTERNS order) at p: size sc, angle a, ink share / density w, bands slid by shift
float inkPattern(float pat, vec2 p, float sc, float a, float w, float shift, float st, float b, float px){
  if(pat < .5) return 0.;
  if(pat < 1.5) return inkDashes(p, sc, a, 3.6, w, st, b, px);
  if(pat < 2.5) return inkSpots(p, sc, w, 0., st, b, px);
  if(pat < 3.5) return inkSpots(p, sc, w, .55, st, b, px);
  if(pat < 4.5) return inkWaves(p, sc, a, w, 1., .45, st, b, px);
  if(pat < 5.5) return inkLaby(p, sc, w, st, b, px);
  if(pat < 6.5) return inkChevron(p, sc, a, w, px);
  if(pat < 7.5) return inkBands(p, sc, a, w, shift, px);
  if(pat < 8.5) return inkSpeckle(p, sc, w, st, b, px);
  return inkEyes(p, sc, w, st, b, px);
}
// the beat flip: odd steps of flips per loop are flipped (0 = never)
float inkFlip(float flips){ float n = floor(flips + .5); return n > .5 ? mod(floor(uPhase*n), 2.) : 0.; }
`;

const ROOMS = ['Armchair', 'Night watcher', 'Window cat', 'Big coat', 'Witch and ghost'];
const INK_COLOUR_PARAMS = [
  ['inkPos','Ink (palette pos)',0,1,.005,0], ['paperPos','Paper (palette pos)',0,1,.005,.125], ['accentPos','Accent (palette pos)',0,1,.005,.25],
];
const INK_FLIP_PARAMS = [
  ['flips','Flips / loop (0 = none)',0,32,1,0,I], ['flipMode','Flip: invert · shift the palette · lights off',0,2,1,0,I], ['flipShift','Palette shift on a flip',0,1,.005,.5],
];

Object.assign(SCENES, {
patternRoom: {
  name:'Pattern rooms', kind:'2d', group:'graphic',
  params:[
    ['room','Room: ' + ROOMS.join(' · ').toLowerCase(),0,ROOMS.length - 1,1,0,I], ['scale','Pattern size',.5,2,.01,1],
    ['steps','Boil steps / loop',1,240,1,96,I], ['boil','Boil (marks shift each step)',0,1,.01,.5], ['wobble','Edge wobble',0,1,.01,.35],
    ['light','Light bands slide (bands / loop)',-4,4,1,1,I], ['steam','Steam',0,1,.01,.8], ['blink','Blinks / loop',0,8,1,2,I],
    ['breathe','Breathe',0,.03,.001,.008], ['breaths','Breaths / loop',1,8,1,2,I], ['eyeGlow','Eye glow',0,2,.01,.6],
    ...INK_COLOUR_PARAMS, ['wallPos','Wall (palette pos)',0,1,.005,.5], ['wallSpan','Wall colour drift span',0,.5,.005,0],
    ['wallCycles','Wall drifts / loop',0,8,1,1,I], ['eyePos','Eyes (palette pos)',0,1,.005,.375],
    ...INK_FLIP_PARAMS, ['offset','Palette offset',0,1,.005,0], ['flow','Colour flow cycles / loop',-4,4,1,0,I],
  ],
  groups:{room:'Layout', scale:'Shape', steps:'Animation', boil:'Animation', wobble:'Shape', light:'Animation', steam:'Animation', blink:'Animation',
    breathe:'Animation', breaths:'Animation', eyeGlow:'Glow & effects', inkPos:'Colour & shading', paperPos:'Colour & shading', accentPos:'Colour & shading',
    wallPos:'Colour & shading', wallSpan:'Colour & shading', wallCycles:'Animation', eyePos:'Colour & shading', flips:'Animation', flipMode:'Colour & shading',
    flipShift:'Colour & shading', offset:'Colour & shading', flow:'Animation'},
  glsl: INK_LIB + `
// Pattern rooms: original tableaux in the flat-ink style. Each room is painted back to front from shapes
// (signed distances, so every edge is antialiased); each shape is a region with a pattern from INK_LIB,
// a ground colour and an ink colour: 0 ink, 1 paper, 2 accent, 3 the wall, 4 a shade of the ground, 5 a shade
// of the wall.
// Silhouettes are solid ink with glowing eyes. Each boil step the marks shift and the edges wobble.
// Seamless: boil steps, blinks, breaths and flips are whole numbers per loop, the light bands slide whole
// bands, the wall drifts there and back whole times, steam and floating eyes turn whole cycles.
struct Reg { float pat, ang, sc, gnd, ink, w; };
Reg reg(float pat, float ang, float sc, float gnd, float ink, float w){ Reg r; r.pat = pat; r.ang = ang; r.sc = sc; r.gnd = gnd; r.ink = ink; r.w = w; return r; }
vec3 gC[4]; vec3 gCol, gEye; float gPx, gSt, gB, gShift, gWob, gBlink, gBr;
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba*clamp(dot(pa, ba)/dot(ba, ba), 0., 1.)); }
float sdTap(vec2 p, vec2 a, vec2 b, float r1, float r2){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0., 1.); return length(pa - ba*h) - mix(r1, r2, h); }
float sdRBox(vec2 p, vec2 c, vec2 b, float r, float a){ vec2 q = abs(rot(a)*(p - c)) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float sdLine(vec2 p, vec2 a, vec2 b){ vec2 d = normalize(b - a); return (p.x - a.x)*d.y - (p.y - a.y)*d.x; }   // < 0 left of a → b
float dir(vec2 a, vec2 b){ return atan(b.y - a.y, b.x - a.x); }
// a horn: three tapering segments through four points
float sdHorn(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d, float r){
  return min(min(sdTap(p, a, b, r, r*.72), sdTap(p, b, c, r*.72, r*.45)), sdTap(p, c, d, r*.45, r*.12));
}
vec3 rmInk(float i, float g){ int k = int(i + .5); return k == 5 ? mix(gC[3], gC[0], .55) : k == 4 ? mix(gC[int(g + .5)], gC[0], .42) : gC[k]; }
// paint region r inside distance d (edges wobble with the boil)
void lay(float d, Reg r, vec2 p){
  d += gWob;
  if(d > gPx) return;
  vec3 g = rmInk(r.gnd, 0.);
  float cv = inkPattern(r.pat, p, r.sc*u_scale, r.ang, r.w, gShift, gSt, gB, gPx);
  gCol = mix(gCol, mix(g, rmInk(r.ink, r.gnd), cv), inkAA(d, gPx));
}
void fill(float d, float c){ d += gWob; if(d < gPx) gCol = mix(gCol, rmInk(c, 0.), inkAA(d, gPx)); }
// a thin line (an outline, a chair seam) in colour c
void stroke(float d, float w, float c){ fill(abs(d) - w, c); }
// fill with any colour; a triangle (corners anticlockwise); a letter z of half size s
void fillC(float d, vec3 c){ d += gWob; if(d < gPx) gCol = mix(gCol, c, inkAA(d, gPx)); }
float sdTri(vec2 p, vec2 a, vec2 b, vec2 c){ return max(max(sdLine(p, a, b), sdLine(p, b, c)), sdLine(p, c, a)); }
float sdZ(vec2 p, vec2 c, float s){ return min(min(sdSeg(p, c + vec2(-s, s), c + vec2(s, s)), sdSeg(p, c + vec2(s, s), c - vec2(s, s))), sdSeg(p, c - vec2(s, s), c + vec2(s, -s))); }
// a glowing eye: an almond at c, half width s, lid closing on a blink, with a halo
void eye(vec2 p, vec2 c, float s, float tilt){
  vec2 q = rot(tilt)*(p - c); q.y /= max(gBlink, .08);
  float lens = max(length(q - vec2(0., .886*s)), length(q + vec2(0., .886*s))) - 1.336*s;
  float a = inkAA(lens, gPx/max(gBlink, .08));
  gCol = mix(gCol, gEye, a*min(gBlink*2., 1.));
  gCol += gEye*exp(-max(length(p - c) - s, 0.)/(s*1.3))*.25*u_eyeGlow*gBlink;
}
// steam: two wavy wisps rising from b, fading as they go
void steam(vec2 p, vec2 b){
  if(u_steam <= 0.) return;
  for(int k = 0; k < 2; k++){
    float fk = float(k), y = p.y - b.y, h = .2;
    if(y < 0. || y > h) continue;
    float x = b.x + (fk - .5)*.022 + .012*sin(y*38. - T*2. + fk*2.1)*(.3 + y/h) + .006*sin(y*90. + T*3. + fk);
    float a = inkAA(abs(p.x - x) - .0022, gPx)*(1. - y/h)*u_steam;
    gCol = mix(gCol, mix(gC[3], gC[0], .6), a);
  }
}
// ---- Armchair: a horned figure in a suit of wavy stripes, sitting in a dashed armchair with a mug; blinds
// shadows across the wall and the door, a chevron rug
void roomArmchair(vec2 p){
  float A = .32;                                                             // the slope of the light through the blinds
  gCol = gC[3]; lay(-1., reg(7., A, .17, 3., 4., .42), p);                     // the wall and its blinds shadows
  lay(p.x - (-.63 + .035*p.y), reg(7., A, .17, 2., 4., .42), p);               // the door frame
  lay(-sdLine(p, vec2(-.8, -.36), vec2(-.15, -1.08)), reg(0., 0., 1., 2., 2., 0.), p);              // the floor
  lay(-sdLine(p, vec2(-.8, -.5), vec2(-.28, -1.08)), reg(6., -.85, .085, 1., 0., .5), p);           // the rug
  // the armchair: back, far arm, seat, near arm; dashes follow each surface
  float back = sdRBox(p, vec2(.1, .12), vec2(.62, .42), .16, .03) - .02*sin(p.x*9. + 1.);
  Reg chair = reg(1., 0., .036, 1., 0., .8);
  chair.ang = 1.35 + .35*p.x; lay(back, chair, p); stroke(back, .0022, 0.);
  float arm2 = sdRBox(p, vec2(.66, -.1), vec2(.24, .4), .14, -.12), seat = sdRBox(p, vec2(.18, -.68), vec2(.72, .36), .12, .05);
  float arm1 = sdRBox(p, vec2(-.55, -.2), vec2(.3, .3), .14, -.25);
  chair.ang = 1.05; lay(arm2, chair, p); stroke(arm2, .0022, 0.);
  chair.ang = .12 + .1*p.x; lay(seat, chair, p); stroke(seat, .0022, 0.);
  chair.ang = .3; lay(arm1, chair, p); stroke(arm1, .0022, 0.);
  // the figure
  vec2 f = p - vec2(0., gBr);
  Reg suit = reg(4., 0., .065, 0., 1., .34);
  vec2 hip2 = vec2(.17, -.24), kn2 = vec2(.06, -.5), ft2 = vec2(-.08, -1.06);
  suit.ang = dir(kn2, ft2); lay(sdTap(p, kn2, ft2, .1, .075), suit, p);
  suit.ang = dir(hip2, kn2); lay(sdTap(p, hip2, kn2, .12, .1), suit, p);
  suit.ang = 1.57; lay(smin(sdTap(f, vec2(.09, -.2), vec2(.09, .24), .21, .2), sdRBox(f, vec2(.09, .26), vec2(.25, .1), .08, 0.), .06), suit, p);
  vec2 hip = vec2(-.02, -.2), kn = vec2(-.6, -.3), ft = vec2(-.32, -.96);
  suit.ang = dir(hip, kn); lay(sdTap(p, hip, kn, .13, .11), suit, p);
  suit.ang = dir(kn, ft); lay(sdTap(p, kn, ft, .1, .07), suit, p);
  fill(length((p - ft - vec2(.03, -.04))*vec2(1., 1.7)) - .085, 0.);          // shoe
  vec2 s1 = vec2(-.13, .24) + vec2(0., gBr), e1 = vec2(-.22, .0), h1 = vec2(-.07, -.06);
  suit.ang = dir(s1, e1); lay(sdTap(p, s1, e1, .09, .08), suit, p);
  suit.ang = dir(e1, h1); lay(sdTap(p, e1, h1, .08, .07), suit, p);
  vec2 s2 = vec2(.32, .24) + vec2(0., gBr), e2 = vec2(.4, -.02), h2 = vec2(.2, -.2);
  suit.ang = dir(s2, e2); lay(sdTap(p, s2, e2, .09, .08), suit, p);
  suit.ang = dir(e2, h2); lay(sdTap(p, e2, h2, .08, .07), suit, p);
  fill(length(p - h2) - .055, 0.);
  // the mug, in the near hand, and its steam
  float mug = sdRBox(p, vec2(-.02, -.03), vec2(.055, .06), .015, 0.);
  fill(mug, 1.); stroke(mug, .003, 0.); stroke(length((p - vec2(-.02, .03))*vec2(1., 3.2)) - .05, .002, 0.);
  fill(length(p - h1 - vec2(-.02, -.02)) - .05, 0.);
  steam(p, vec2(-.02, .05));
  // head and horns
  float head = smin(length((f - vec2(.09, .5))*vec2(1., .85)) - .105, sdTap(f, vec2(.09, .38), vec2(.09, .3), .09, .16), .05);
  float horns = min(sdHorn(f, vec2(.04, .56), vec2(-.04, .64), vec2(-.08, .74), vec2(-.06, .84), .05),
                    sdHorn(f, vec2(.15, .56), vec2(.25, .64), vec2(.33, .74), vec2(.37, .86), .05));
  fill(min(head, horns) + .008*(vnoise3(vec3(f*55., 1.)) - .5), 0.);         // a bumpy, hand-cut edge
  eye(f, vec2(.055, .44), .019, .35); eye(f, vec2(.13, .44), .019, -.35);
}
// ---- Night watcher: a hooded figure leans on a crooked staff, its lantern swinging, and watches over a sleeper
// in a nightcap; eyes float on the walls, falling stars streak past, z's drift up
void roomWatcher(vec2 p){
  gCol = gC[3]; lay(-1., reg(9., 0., .24, 3., 2., .4), p);                                 // the back wall of floating eyes
  for(int k = 0; k < 3; k++){                                                               // falling stars, a whole number of passes a loop
    float fk = float(k), t = fract(uPhase*(1. + fk) + fk*.37);
    vec2 h = vec2(.9 - fk*.42, 1.15 + fk*.1) - t*vec2(.95, 1.55);
    fillC(sdTap(p, h, h + vec2(.2, .33), .007, .0005), mix(gC[2], gC[1], .3));
  }
  lay(sdLine(p, vec2(-.52, -1.), vec2(-.58, 1.)), reg(1., 1.52, .036, 3., 2., .75), p);  // the left wall, streaked
  lay(-sdLine(p, vec2(-1., -.26), vec2(1., -.32)), reg(8., 0., .03, 5., 2., .3), p);       // the floor
  fillC(length((p - vec2(.13, -.37))*vec2(1., 6.)) - .27, mix(gC[3], gC[0], .8));          // the watcher's shadow
  // the staff, crooked, ending in a hook; the lantern swings from the hook a whole number of times a loop
  float sw = .3*sin(T*floor(u_breaths + .5) + 1.);
  vec2 s0 = vec2(.43, -.38), s1 = vec2(.4, .12), s2 = vec2(.44, .56), hc = vec2(.5, .56), hk = vec2(.56, .56);
  fill(min(min(sdTap(p, s0, s1, .009, .012), sdTap(p, s1, s2, .012, .009)), max(abs(length(p - hc) - .06) - .009, hc.y - p.y)), 0.);
  vec2 lc = hk + vec2(sin(sw), -cos(sw))*.14;
  fill(sdSeg(p, hk, lc) - .003, 0.);
  float lan = sdRBox(p, lc - vec2(sin(sw), -cos(sw))*.045, vec2(.032, .045), .012, -sw);
  fillC(lan, mix(gC[2], gC[1], .35)); stroke(lan, .005, 0.);
  fill(sdTri(p, lc + vec2(-.035, -.01), lc + vec2(.035, -.01), lc + vec2(0., .025)), 0.);
  gCol += gC[2]*exp(-max(length(p - lc + vec2(0., .045)) - .03, 0.)/.09)*.4*u_eyeGlow;
  // the robe: sloping shoulders, flaring to a ragged hem; the hood bows toward the sleeper
  vec2 f = p - vec2(0., gBr);
  float hem = -.37 + .035*abs(fract(f.x*8. + .3) - .5)*2. + .012*vnoise3(vec3(f.x*20., 0., 3.));
  float robe = max(max(-sdLine(f, vec2(-.14, -.4), vec2(.01, .24)), sdLine(f, vec2(.38, -.4), vec2(.25, .24))), max(f.y - .24, hem - f.y));
  robe = smin(robe, length((f - vec2(.13, .19))*vec2(1., 1.7)) - .15, .05);
  vec2 H = vec2(.07, .35);
  float hood = smin(length((rot(.35)*(f - H))*vec2(1., .85)) - .1, sdTap(f, H + vec2(.04, .08), H + vec2(-.1, .05), .06, .008), .04);
  robe = smin(robe, hood, .05);
  robe = smin(robe, sdTap(f, vec2(.25, .16), vec2(.38, .05), .045, .06), .03);              // the sleeve, reaching for the staff
  fill(robe, 0.);
  fillC(max(abs(robe) - .003, .2 - f.x), mix(gC[0], gC[2], .4));                            // lantern light along its right side
  for(int k = 0; k < 3; k++){ float d = float(k)*.025; fill(sdTap(p, vec2(.37, .07 - d), vec2(.43, .065 - d), .011, .006), 0.); }   // bony fingers
  eye(f, H + vec2(-.06, -.02), .013, .45); eye(f, H + vec2(-.018, -.035), .013, .25);
  // the bed in perspective: a sheet, a pillow, the sleeper, an eye-patterned quilt over the edge
  float bed = max(-sdLine(p, vec2(-1., -.47), vec2(.34, -.56)), -sdLine(p, vec2(.34, -.56), vec2(.46, -1.)));
  float front = sdLine(p, vec2(-1., -.77), vec2(.42, -.83));
  fillC(max(bed, front), mix(gC[1], gC[3], .55));                                          // the sheet
  float pil = length((p - vec2(-.6, -.56))*vec2(1., 2.4)) - .17;
  fill(pil, 1.); stroke(pil, .004, 0.);
  vec2 hd = vec2(-.47, -.52);
  float head = length(p - hd) - .065;
  fill(head, 1.); stroke(head, .004, 0.);
  for(int k = 0; k < 2; k++){ vec2 e = hd + vec2(-.024 + float(k)*.04, .0); stroke(max(length(p - e) - .015, p.y - e.y), .0025, 0.); }   // closed eyes
  float cap = smin(sdTap(p, hd + vec2(.02, .05), hd + vec2(-.13, .1), .06, .025), sdTap(p, hd + vec2(-.13, .1), hd + vec2(-.2, .03), .025, .015), .02);
  lay(max(cap, -(length(p - hd) - .05)), reg(7., 1.2, .035, 1., 2., .5), p); stroke(max(cap, -(length(p - hd) - .05)), .003, 0.);   // a striped nightcap
  fill(length(p - hd - vec2(-.21, .015)) - .028, 2.);
  float hang = (-.8 - .045*(p.x + 1.) + .025*abs(sin(p.x*16.))) - p.y;
  float quilt = smin(max(max(bed, hang), -.42 - p.x), length((p - vec2(.0, -.56))*vec2(1., 4.)) - .38, .04);
  lay(quilt, reg(9., 0., .16, 0., 2., .75), p); stroke(quilt, .004, 2.);
  lay(max(max(bed, -front), -hang), reg(3., 0., .1, 0., 2., .9), p);                         // the bed's front
  for(int k = 0; k < 3; k++){                                                                 // z's drift up, two waves a loop
    float t = fract(uPhase*2. + float(k)/3.);
    vec2 c = vec2(-.4 + t*.2 + .02*sin(t*9.), -.4 + t*.5);
    float a = u_steam*sin(3.1416*t);
    gCol = mix(gCol, gC[1], inkAA(sdZ(p, c, .012 + .022*t) - .004, gPx)*a);
  }
}
// ---- Window cat: a cat seen from behind, watching a low sun through the window between dotted curtains
void roomWindow(vec2 p){
  gCol = gC[2]; lay(-1., reg(1., 1.4, .03, 2., 0., .55), p);                   // the wall
  float win = sdRBox(p, vec2(.05, .36), vec2(.4, .4), .0, 0.);
  lay(win, reg(8., 0., .025, 0., 1., .3), p);                                   // the night sky
  float sun = length(p - vec2(.22, .4)) - .1;
  lay(sun, reg(7., 0., .045, 2., 0., .22), p);                                  // the sun, cut by bands of cloud
  for(int k = 0; k < 7; k++){                                                   // plants on the sill
    float fk = float(k), x = -.3 + fk*.11, a = .5*sin(fk*2.3);
    vec2 top = vec2(x + .1*sin(a), .16 + .12*fract(fk*.37));
    float pl = sdSeg(p, vec2(x, 0.), top) - .005;                               // a stem and three leaves, lit against the night
    for(int l = 0; l < 3; l++){
      float fl = float(l), la = a + (fl - 1.)*.9 + 1.5708;
      vec2 lc = mix(vec2(x, 0.), top, .45 + .27*fl) + .035*vec2(cos(la), sin(la));
      pl = min(pl, length((rot(-la)*(p - lc))*vec2(1., 2.6)) - .04);
    }
    fill(pl, 2.);
  }
  stroke(win, .008, 0.); fill(sdSeg(p, vec2(.05, -.04), vec2(.05, .76)) - .006, 0.);
  lay(p.x + .42, reg(1., 1.57, .028, 2., 0., .8), p);                            // the curtains
  lay(-(p.x - .5), reg(1., 1.57, .028, 2., 0., .8), p);
  lay(p.y + .02, reg(3., 0., .07, 2., 0., .85), p);                              // the sofa's back, leopard
  lay(p.y + .5, reg(2., 0., .06, 0., 2., .8), p);                                // the floor, spotted
  vec2 f = p - vec2(0., gBr*.6);
  float ears = min(sdTap(f, vec2(-.1, -.36), vec2(-.13, -.22), .06, .005), sdTap(f, vec2(.1, -.36), vec2(.13, -.22), .06, .005));
  float cat = smin(smin(length((f - vec2(0., -.86))*vec2(1., .82)) - .32, length(f - vec2(0., -.44)) - .16, .08), ears, .03);
  lay(cat, reg(8., 0., .016, 0., 2., .12), p);
}
// ---- Big coat: a hulking figure lumbers toward you, collar up and hat pulled low, long arms swinging,
// big clawed hands, pale eyes glancing about over a crooked grin
void roomCoat(vec2 p){
  gCol = gC[3]; lay(-1., reg(8., 0., .03, 3., 0., .12), p);
  float wk = sin(T*floor(u_breaths + .5));                                                   // the walk: whole steps a loop
  vec2 f = p - vec2(.025*wk, gBr + .012*abs(wk));
  fillC(length((p - vec2(0., -.95))*vec2(1., 5.)) - .52, mix(gC[3], gC[0], .3));             // its shadow
  Reg pin = reg(7., 1.57, .05, 0., 1., .15), coat = reg(5., 0., .05, 0., 1., .42);
  for(int s = 0; s < 2; s++){                                                                 // legs in pinstripes, and boots
    float sg = float(s)*2. - 1., up = max(wk*sg, 0.);
    vec2 hp = vec2(.17*sg, -.35), kn = vec2(.27*sg, -.64 + .04*up), ft = vec2(.31*sg, -.9 + .03*up);
    lay(min(sdTap(f, hp, kn, .13, .11), sdTap(f, kn, ft, .11, .1)), pin, p);
    fill(length((f - ft - vec2(.03*sg, -.035))*vec2(.8, 1.7)) - .1, 0.);
  }
  // the coat: a hunched back that rises past the shoulders, flaring to a ragged hem
  float hem = -.5 - .06*(1. - abs(fract(f.x*2.6 + .25) - .5)*2.);
  float body = max(max(-sdLine(f, vec2(-.52, -.6), vec2(-.4, .38)), sdLine(f, vec2(.52, -.6), vec2(.4, .38))), max(f.y - .38, hem - f.y));
  body = smin(body, min(length((f - vec2(-.27, .36))*vec2(1., 1.3)) - .2, length((f - vec2(.27, .36))*vec2(1., 1.3)) - .2), .08);
  body = smin(body, length((f - vec2(0., .38))*vec2(1., 1.5)) - .22, .06);
  lay(body, coat, p);
  float pk = max(abs(f.x - .015 + .02*f.y) - .028, max(f.y - .36, hem + .01 - f.y));             // the coat's front, buttoned
  fill(pk, 0.); stroke(pk, .003, 1.);
  for(int k = 0; k < 3; k++) fill(length(f - vec2(.015 - .02*(.2 - float(k)*.22), .2 - float(k)*.22)) - .016, 1.);
  for(int s = 0; s < 2; s++){                                                                 // long arms, swinging against the legs
    float sg = float(s)*2. - 1.;
    vec2 sh = vec2(.42*sg, .3), el = vec2(.57*sg, -.08), wr = vec2(.55*sg, -.46 - .05*wk*sg);
    float sl = min(sdTap(f, sh, el, .13, .12), sdTap(f, el, wr, .12, .145));
    lay(sl, coat, p); stroke(sl, .004, 3.);
    float cuff = max(sl, length(f - wr) - .07);
    fill(cuff, 0.); stroke(cuff, .003, 1.);
    vec2 h = wr + vec2(0., -.1);
    float hand = length((f - h)*vec2(1., .9)) - .085;
    for(int k = 0; k < 4; k++){
      float fk = float(k) - 1.5; vec2 b = h + vec2(fk*.045, -.04), m = b + vec2(fk*.025, -.1), t = m + vec2(-.02*sg - fk*.01, -.06);
      hand = min(hand, min(sdTap(f, b, m, .024, .017), sdTap(f, m, t, .017, .004)));
    }
    hand = min(hand, sdTap(f, h + vec2(-.06*sg, .01), h + vec2(-.12*sg, -.07), .025, .006));   // the thumb
    fill(hand, 0.);
  }
  float col = min(sdTri(f, vec2(-.25, .35), vec2(-.08, .37), vec2(-.18, .6)), sdTri(f, vec2(.08, .37), vec2(.25, .35), vec2(.18, .6)));
  fill(col, 0.); stroke(col, .003, 1.);                                                       // the collar, turned up
  fill(length(f - vec2(0., .45)) - .11, 0.);                                                  // head, hat and its band
  fill(sdRBox(f, vec2(0., .535), vec2(.22, .02), .02, -.08), 0.);
  float crown = sdRBox(f, vec2(.006, .62), vec2(.12, .08), .04, -.08);
  fill(crown, 0.); fill(max(crown, abs(f.y - .57 - .008*f.x) - .013), 1.);
  vec2 e1 = vec2(-.045, .47), e2 = vec2(.045, .47), gl = vec2(.012*clamp(sin(T)*3., -1., 1.), -.004);
  eye(f, e1, .024, .15); eye(f, e2, .024, -.15);
  if(gBlink > .5){ fill(length(f - e1 - gl) - .009, 0.); fill(length(f - e2 - gl) - .009, 0.); }   // pupils, glancing once a loop
  vec2 q = rot(.12)*(f - vec2(0., .41));
  float grin = max(length(q) - .065, -(length(q - vec2(0., .028)) - .07));
  fillC(grin, gEye); fill(max(grin, abs(fract(q.x*48.) - .5)/48. - .0019), 0.);              // a crooked grin, teeth and gaps
}
// ---- Witch and ghost: a witch slumps in a wingback chair with her legs over the arm and a cup of tea, while a
// horned ghost rises behind her, arms up, trying its very best
void roomWitch(vec2 p){
  gCol = gC[3]; lay(-1., reg(8., 0., .025, 3., 1., .1), p);                                 // the wall (stars when the lights go off)
  lay(-sdLine(p, vec2(-1., -.42), vec2(1., -.36)), reg(2., 0., .1, 2., 0., .85), p);         // the floor, leopard spots
  // the ghost: it bobs and leans in, waving its arms; its hem ripples
  float nb = floor(u_breaths + .5), wv = sin(T*nb*2.);
  vec2 g = p - vec2(.38, .03*sin(T*nb)); g.x += .14*g.y;
  float hem = -.3 + .035*sin(g.x*22. - T*2.);
  float ghost = smin(length(g - vec2(0., .42)) - .2, max(abs(g.x) - .2 - .08*clamp(.4 - g.y, 0., 1.), max(g.y - .42, hem - g.y)), .05);
  ghost = smin(ghost, min(sdHorn(g, vec2(-.12, .55), vec2(-.22, .62), vec2(-.27, .75), vec2(-.22, .86), .045),
                          sdHorn(g, vec2(.12, .55), vec2(.22, .62), vec2(.27, .75), vec2(.22, .86), .045)), .02);
  for(int s = 0; s < 2; s++){
    float sg = float(s)*2. - 1.;
    vec2 a = vec2(.17*sg, .2), b = vec2(.34*sg, .36 + .02*wv*sg), c = vec2(.36*sg + .03*wv, .53);
    float arm = min(sdTap(g, a, b, .07, .045), sdTap(g, b, c, .045, .03));
    for(int k = 0; k < 3; k++){ float fk = float(k) - 1.; arm = min(arm, sdTap(g, c, c + vec2(fk*.035 + .01*sg, .05 - abs(fk)*.012), .02, .008)); }
    ghost = smin(ghost, arm, .04);
  }
  lay(ghost, reg(1., 1.57, .03, 3., 0., .75), p); stroke(ghost, .003, 0.);
  eye(g, vec2(-.07, .43), .032, .2); eye(g, vec2(.07, .43), .032, -.2);
  fill(length((g - vec2(0., .31))*vec2(1.3, 1. - .25*wv)) - .04, 0.);                       // its mouth: boo
  // the wingback chair
  Reg ch = reg(1., 1.45, .032, 2., 0., .55);
  float back = smin(sdRBox(p, vec2(-.24, 0.), vec2(.34, .32), .14, 0.), min(length(p - vec2(-.52, .25)) - .12, length(p - vec2(.04, .25)) - .12), .06);
  lay(back, ch, p); stroke(back, .004, 0.); stroke(sdRBox(p, vec2(-.24, -.03), vec2(.21, .23), .1, 0.), .003, 0.);
  float seat = sdRBox(p, vec2(-.24, -.36), vec2(.42, .1), .06, 0.);
  ch.ang = .1; lay(seat, ch, p); stroke(seat, .004, 0.);
  fill(min(sdTap(p, vec2(-.58, -.45), vec2(-.6, -.58), .025, .014), sdTap(p, vec2(.1, -.45), vec2(.12, -.58), .025, .014)), 0.);   // its feet
  ch.ang = 1.57;
  for(int s = 0; s < 2; s++){
    float x = s == 0 ? -.62 : .14;
    float arm = smin(sdRBox(p, vec2(x, -.3), vec2(.1, .15), .05, 0.), length(p - vec2(x, -.14)) - .11, .04);
    lay(arm, ch, p); stroke(arm, .004, 0.); stroke(length(p - vec2(x, -.14)) - .05, .003, 0.);
  }
  // the witch: a spotted dress, striped stockings, pointed boots; one leg hooked over the arm, swinging
  Reg dress = reg(2., 0., .045, 0., 1., .8), sock = reg(7., 0., .03, 0., 1., .5);
  vec2 k1 = vec2(.15, -.09), a1 = vec2(.33 + .03*sin(T*nb), -.45), k2 = vec2(-.05, -.42), a2 = vec2(-.04, -.78);
  sock.ang = dir(k2, a2) + 1.5708; lay(sdTap(p, k2, a2, .05, .04), sock, p);
  fill(min(sdTap(p, a2, a2 + vec2(.11, -.035), .045, .01), sdTap(p, a2 + vec2(.11, -.035), a2 + vec2(.14, .0), .01, .004)), 0.);
  lay(smin(sdTap(p, vec2(-.22, -.3), vec2(-.35, .04), .14, .1), sdTap(p, vec2(-.2, -.3), k1, .13, .08), .06), dress, p);
  sock.ang = dir(k1, a1) + 1.5708; lay(sdTap(p, k1, a1, .055, .04), sock, p);
  fill(min(sdTap(p, a1, a1 + vec2(.11, -.035), .045, .01), sdTap(p, a1 + vec2(.11, -.035), a1 + vec2(.14, .0), .01, .004)), 0.);
  vec2 sh = vec2(-.41, .02), el = vec2(-.62, -.1), wr = vec2(-.66, -.3);                     // an arm over the chair's arm, holding tea
  lay(min(sdTap(p, sh, el, .05, .045), sdTap(p, el, wr, .045, .035)), dress, p);
  float cup = sdRBox(p, vec2(-.67, -.38), vec2(.04, .035), .012, 0.);
  fill(cup, 1.); stroke(cup, .004, 0.); stroke(length(p - vec2(-.72, -.375)) - .018, .004, 0.);
  fill(length(p - wr - vec2(0., -.03)) - .035, 0.);
  steam(p, vec2(-.67, -.34));
  vec2 hd = vec2(-.41, .17);                                                                  // head, hair, nose, hat
  float hair = length(p - hd) - .075;
  for(int k = 0; k < 4; k++){ float fk = float(k); vec2 r = hd + vec2(-.06 + fk*.04 - step(1.5, fk)*.0, .0); hair = min(hair, sdTap(p, r, r + vec2((fk - 1.5)*.025, -.22 + abs(fk - 1.5)*.03), .025, .006)); }
  fill(hair, 0.);
  fill(sdTap(p, hd + vec2(.055, -.035), hd + vec2(.17, -.07), .025, .004), 0.);
  eye(p, hd + vec2(-.01, -.025), .019, .1); eye(p, hd + vec2(.045, -.025), .019, -.1);
  fill(length((rot(.25)*(p - hd - vec2(0., .06)))*vec2(1., 6.)) - .2, 0.);
  float cone = min(sdTap(p, hd + vec2(0., .07), hd + vec2(.05, .3), .095, .05), sdTap(p, hd + vec2(.05, .3), hd + vec2(.17, .34), .05, .006));
  fill(cone, 0.); fill(max(cone, abs(p.y - hd.y - .115) - .018), 1.);
}
vec3 image(vec2 p){
  gPx = length(fwidth(p))*.7 + 1e-6;              // once, outside every branch
  float N = floor(u_steps + .5);
  gSt = floor(uPhase*N); gB = u_boil;
  gShift = uPhase*floor(u_light + .5);
  gWob = (vnoise3(vec3(p*14., gSt*2.71)) - .5)*u_wobble*.022;
  float nb = floor(u_blink + .5), bp = fract(uPhase*nb + .37);
  gBlink = nb > .5 ? smoothstep(.0, .035, abs(bp - .5)) : 1.;
  gBr = u_breathe*sin(T*floor(u_breaths + .5));
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  float fl = inkFlip(u_flips), fm = floor(u_flipMode + .5);
  if(fl > .5 && fm > .5 && fm < 1.5) off += u_flipShift;
  gC[0] = pal(off + u_inkPos); gC[1] = pal(off + u_paperPos); gC[2] = pal(off + u_accentPos);
  gC[3] = pal(off + u_wallPos + u_wallSpan*(.5 - .5*cos(T*floor(u_wallCycles + .5))));
  gEye = pal(off + u_eyePos);
  if(fl > .5 && fm < .5){ vec3 t = gC[0]; gC[0] = gC[1]; gC[1] = t; gC[3] = t; }                       // invert: ink and paper swap, the wall goes dark
  if(fl > .5 && fm > 1.5){ gC[1] = mix(gC[1], gC[0], .8); gC[3] = mix(gC[3], gC[0], .85); }            // lights off
  float rm = floor(u_room + .5);
  if(rm < .5) roomArmchair(p);
  else if(rm < 1.5) roomWatcher(p);
  else if(rm < 2.5) roomWindow(p);
  else if(rm < 3.5) roomCoat(p);
  else roomWitch(p);
  return gCol;
}`
},
fxPatternInk: {
  name:'Pattern ink', kind:'fx', section:'fx', mips:true,
  params:[
    ['levels','Bands (brightness levels)',2,4,1,3,I], ['contrast','Contrast',.2,3,.01,1.2], ['crawl','Edge crawl',0,1,.01,.3],
    ['pat0','Darkest band: ' + INK_PATTERNS.join(' · '),0,9,1,4,I], ['pat1','Second band',0,9,1,1,I],
    ['pat2','Third band',0,9,1,8,I], ['pat3','Brightest band (of four)',0,9,1,0,I],
    ['mid','Second band ground: paper · accent',0,1,1,0,I],
    ['size','Pattern size',.01,.2,.001,.05], ['width','Ink share',.1,.95,.01,.45],
    ['dirMode','Marks follow: contours · one angle · flowing noise',0,2,1,0,I], ['angle','Angle (stripes, chevrons and bands always)',-3.14,3.14,.01,1.45], ['flowScale','Flow scale',.2,8,.05,2],
    ['steps','Boil steps / loop',1,240,1,96,I], ['boil','Boil (marks shift each step)',0,1,.01,.5], ['slide','Bands slide (bands / loop)',-4,4,1,0,I],
    ...INK_COLOUR_PARAMS.map(d => d[0] === 'paperPos' ? ['paperPos', d[1], 0, 1, .005, .3333] : d[0] === 'accentPos' ? ['accentPos', d[1], 0, 1, .005, .6667] : d),
    ...INK_FLIP_PARAMS, ['offset','Palette offset',0,1,.005,0], ['flow','Colour flow cycles / loop',-4,4,1,0,I], ['mix','Mix',0,1,.01,1],
  ],
  groups:{levels:'Shape', contrast:'Shape', crawl:'Shape', pat0:'Ink', pat1:'Ink', pat2:'Ink', pat3:'Ink', mid:'Ink',
    size:'Ink', width:'Ink', dirMode:'Layout', angle:'Layout', flowScale:'Layout', steps:'Animation', boil:'Animation', slide:'Animation',
    inkPos:'Colour & shading', paperPos:'Colour & shading', accentPos:'Colour & shading', flips:'Animation', flipMode:'Colour & shading',
    flipShift:'Colour & shading', offset:'Colour & shading', flow:'Animation', mix:'Colour & shading'},
  glsl: INK_LIB + `
// Pattern ink: the layers below split into two to four brightness bands, each filled with a pattern from
// INK_LIB in flat inks. The darkest band is ink with paper marks (a striped suit, a labyrinth coat); the
// others are paper (or the accent) with ink marks. Dashes and spots follow the picture's contours, one
// angle or a flowing noise; stripes, chevrons and bands keep one angle; each boil step (a whole number per loop) they shift and the band edges crawl.
// Seamless: steps and flips are whole numbers per loop, bands slide whole bands, colour flows whole turns.
vec3 image(vec2 p){
  float px = length(fwidth(p))*.7 + 1e-6;         // once, outside every branch
  float N = floor(u_steps + .5), st = floor(uPhase*N);
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  float fl = inkFlip(u_flips), fm = floor(u_flipMode + .5);
  if(fl > .5 && fm > .5 && fm < 1.5) off += u_flipShift;
  vec3 ink = pal(off + u_inkPos), paper = pal(off + u_paperPos), acc = pal(off + u_accentPos);
  if(fl > .5 && fm < .5){ vec3 t = ink; ink = paper; paper = t; }
  if(fl > .5 && fm > 1.5){ paper = mix(paper, ink, .8); acc = mix(acc, ink, .5); }
  float l = clamp((srcLumLod(p, 1.) - .5)*u_contrast + .5 + (vnoise3(vec3(p*30., st*3.1)) - .5)*u_crawl*.25, 0., .9999);
  float L = floor(u_levels + .5), k = floor(l*L);
  float a = u_angle, md = floor(u_dirMode + .5);
  if(md < .5){                                    // along the contours of a well-softened picture
    float e = max(u_size*2.5, 40./uRes.y);
    vec2 gr = vec2(srcLumLod(p + vec2(e, 0.), 4.5) - srcLumLod(p - vec2(e, 0.), 4.5), srcLumLod(p + vec2(0., e), 4.5) - srcLumLod(p - vec2(0., e), 4.5));
    // as a doubled angle (a line has no front or back, so no flips), leaning to the set angle where the picture is flat
    vec2 t = vec2(gr.x*gr.x - gr.y*gr.y, 2.*gr.x*gr.y) - .0006*vec2(cos(2.*u_angle), sin(2.*u_angle));
    a = .5*atan(t.y, t.x) + 1.5708;
  } else if(md > 1.5) a += TAU*vnoise3(vec3(p*u_flowScale, 1.7))*1.5;
  float pat = floor((k < .5 ? u_pat0 : k < 1.5 ? u_pat1 : k < 2.5 ? u_pat2 : u_pat3) + .5);
  if(pat > 3.5 && pat < 4.5 || pat > 5.5 && pat < 7.5) a = u_angle;   // stripes keep one angle: lines that turn with the picture pinch into seams
  vec3 gnd = k < .5 ? ink : (k < 1.5 && floor(u_mid + .5) > .5 ? acc : paper), mk = k < .5 ? paper : ink;
  float cv = inkPattern(pat, p, u_size, a, u_width, uPhase*floor(u_slide + .5), st, u_boil, px);
  return mix(src(p), mix(gnd, mk, cv), u_mix);
}`
},
});

// presets: the base of each here, five variants each in 06-banks.js
{
  const P = (scene, over) => Object.assign(Object.fromEntries(SCENES[scene].params.map(d => [d[0], d[5]])), over);
  PRESETS.push(
    // stops: ink, paper, accent, eyes, then four wall colours that the wall drifts across (stop k sits at k/8)
    {name:'Armchair, blinds', scene:'patternRoom', p:P('patternRoom', {room:0, wallSpan:.375, wallCycles:1, steps:128}),
      g:{loop:16, palCycles:0, palScale:1, grain:.02, stopSoft:0, zoom:1, invert:0},
      pal:{mode:1, stops:['#0b0a0a','#dcd8cf','#b8452c','#e0281e','#8e9aa6','#c4b49a','#a7ae9c','#b3a39e']},
      bg:{mode:0, c0:'#000000', c1:'#000000', shift:0, cycles:0}},
    {name:'Suit and dashes', scene:'fxPatternInk', p:P('fxPatternInk', {}),
      g:{loop:12, palCycles:0, palScale:1, grain:0, stopSoft:0, zoom:1},
      pal:{mode:1, stops:['#0b0a0a','#e3ddd2','#c8452e']},
      bg:{mode:0, c0:'#000', c1:'#000', shift:0, cycles:0}},
  );
}
