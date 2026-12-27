/* The symbol alphabet: 24 drawn symbols in flat colour with an ink line, for any 2D scene to include
   (glsl: SYMBOL_LIB + `...`). Set syCol (the picture so far), syPx (a pixel, in symbol units) and syLw (half the
   ink line's width), then call syDraw(k, u, a, b, c, lid, look): symbol k in the square u from -1 to 1, in three
   colours. It paints straight onto syCol, so the background's share in .a stays right over a clear ground.
   A symbol never draws its own eye: it leaves one in syEye and syDraw paints it last, once for all of them. That,
   and calling syDraw from one place in a loop, keeps the shader quick to compile.
   Families are runs of the list: mystic 0-7, garden 7-11 (they share the moth), night sky 12-18, pop 19-23. */
const SYMBOLS = ['Eye', 'Hand', 'Key', 'Pyramid', 'Heart', 'Hourglass', 'Flame', 'Moth', 'Mushroom', 'Flower', 'Leaf', 'Cherries',
  'Moon', 'Sun', 'Star', 'Bolt', 'Planet', 'Comet', 'Cloud', 'Lips', 'Rainbow', 'Record', 'Dice', 'Crown'];
const SYMBOL_FAMILIES = [['all', 0, 24], ['mystic', 0, 8], ['night sky', 12, 7], ['garden', 7, 5], ['pop', 19, 5]];   // name, first, how many
const SYMBOL_LIB = `
vec4 syCol, syEye; vec3 syInk, syIris; float syPx, syLw;
const vec3 SY_PAPER = vec3(.97, .95, .9);
float syCov(float d){ return clamp(.5 - d/syPx, 0., 1.); }
void syFill(float d, vec3 c){ syCol = bgOver(syCol, c, syCov(d)); }
void syLine(float d, float w){ syCol = bgOver(syCol, syInk, syCov(abs(d) - w)); }
void syShape(float d, vec3 c){ syFill(d, c); syLine(d, syLw); }
void syClip(vec4 before, float d){ syCol = mix(before, syCol, syCov(d + syLw)); }   // keep what was painted since only inside d
float syBox(vec2 q, vec2 h){ vec2 d = abs(q) - h; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float sySeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba*clamp(dot(pa, ba)/dot(ba, ba), 0., 1.)); }
float syOval(vec2 p, vec2 r){ float k = length(p/r); return k*(k - 1.)/max(length(p/(r*r)), 1e-5); }
float syLens(vec2 q, float A, float B){ float k = (A*A - B*B)/(2.*B); return max(length(q + vec2(0., k)), length(q - vec2(0., k))) - (B + k); }
// a star of n points: tips at radius ro, notches at ri
float syStar(vec2 p, float n, float ro, float ri){
  float s = PI/n, a = abs(mod(atan(p.x, p.y) + s, 2.*s) - s);
  vec2 q = length(p)*vec2(cos(a), sin(a)), A = vec2(ro, 0.), e = ri*vec2(cos(s), sin(s)) - A;
  return dot(q - A, normalize(vec2(e.y, -e.x)));
}
void syParts(int k, vec2 u, vec3 a, vec3 b, vec3 c){
  vec2 m = vec2(abs(u.x), u.y); float r = length(u); vec4 was;
  syEye = vec4(0.); syIris = b;
  switch(k){
  case 0:                                         // eye
    for(int i = 0; i < 5; i++){ float t = -.9 + float(i)*.45; vec2 d = vec2(sin(t), cos(t)); syFill(sySeg(u, d*vec2(.6, .42), d*vec2(.95, .82)) - syLw*1.5, syInk); }
    syEye = vec4(0., 0., .88, .46); syIris = a; break;
  case 1: {                                       // hand, with an eye in the palm
    float d = min(sySeg(u, vec2(0., -.3), vec2(0., .78)) - .13, sySeg(m, vec2(.27, -.3), vec2(.29, .6)) - .125);
    d = min(d, syBox(u + vec2(0., .35), vec2(.28, .3)) - .12);
    d = min(d, min(sySeg(m, vec2(.36, -.5), vec2(.66, -.12)), sySeg(m, vec2(.66, -.12), vec2(.74, .14))) - .115);
    syShape(d, a); syFill(max(abs(m.x - .14) - syLw*.7, abs(u.y - .3) - .3), syInk);
    syEye = vec4(0., -.33, .32, .18); break; }
  case 2: {                                       // key
    vec2 q = rot(.6)*u; float d = abs(length(q - vec2(0., .5)) - .27) - .11;
    d = min(d, syBox(q + vec2(0., .28), vec2(.09, .55)));
    d = min(d, min(syBox(q - vec2(.22, -.7), vec2(.18, .08)), syBox(q - vec2(.18, -.42), vec2(.14, .07))));
    syShape(d, a); syFill(length(q - vec2(0., .5)) - .07, b); break; }
  case 3: {                                       // pyramid
    float d = max(dot(m - vec2(0., .8), vec2(.8509, .5253)), -u.y - .82);
    was = syCol; syFill(d, a); syFill(max(d, .12*(u.y + .1) - u.x), c);
    for(int i = 0; i < 4; i++) syFill(abs(u.y + .72 - float(i)*.27) - syLw*.6, syInk);
    syCol = mix(was, syCol, syCov(d)); syLine(d, syLw);
    syShape(length(u + vec2(0., .18)) - .24, SY_PAPER); syEye = vec4(0., -.18, .22, .13); break; }
  case 4: {                                       // heart
    float d = min(length(m - vec2(.3, .16)) - .4, syBox(rot(PI/4.)*(u + vec2(0., .12)), vec2(.4)));
    for(int i = 0; i < 9; i++){ float t = -1.6 + float(i)*.4; vec2 e = vec2(sin(t), cos(t)); syFill(sySeg(u, e*.76, e*(.92 + .06*mod(float(i), 2.))) - syLw*1.3, syInk); }
    syShape(d, a); syShape(d + .16, b); syEye = vec4(0., .05, .27, .15); syIris = c; break; }
  case 5: {                                       // hourglass
    float w = .08 + .5*smoothstep(0., .62, abs(u.y)), d = max(m.x - w, abs(u.y) - .72)*.8;
    syFill(d, SY_PAPER); was = syCol; syFill(max(u.y + .34 + .5*m.x, d), a); syFill(max(abs(u.y - .22) - .2, d), a); syFill(max(m.x - .03, u.y), a); syClip(was, d); syLine(d, syLw);
    syShape(syBox(vec2(u.x, abs(u.y) - .8), vec2(.62, .07)) - .03, b); break; }
  case 6:                                         // flame
    for(int i = 0; i < 3; i++){
      float s = 1. - float(i)*.29; vec2 q = (u + vec2(0., .86))/s; float t = clamp((q.y - .58)/1.18, 0., 1.)*PI*.5, w = .64*pow(max(cos(t), 0.), 1.3), dw = 1.108*pow(max(cos(t), 1e-3), .3)*sin(t);
      q.x -= .2*sin(clamp(q.y/1.76, 0., 1.)*5.2)*q.y/1.76;   // a round foot, then sides that lean and close in a tip
      syShape((q.y < .58 ? syOval(q - vec2(0., .58), vec2(.64, .58)) : max((abs(q.x) - w)/sqrt(1. + dw*dw), q.y - 1.76))*s, i == 0 ? a : i == 1 ? b : c); }
    break;
  case 7:                                         // moth
    syShape(syOval(rot(.35)*(m - vec2(.42, -.3)), vec2(.36, .42)), b); syShape(syOval(rot(-.55)*(m - vec2(.5, .26)), vec2(.5, .36)), a);
    syShape(length(m - vec2(.56, .26)) - .17, c); syFill(length(m - vec2(.56, .26)) - .075, syInk); syFill(length(m - vec2(.42, -.34)) - .09, syInk);
    syFill(max(abs(length(m - vec2(.34, .55)) - .3) - syLw, max(m.x - .3, .5 - u.y)), syInk);
    syShape(syOval(u + vec2(0., .04), vec2(.12, .56)), c); break;
  case 8: {                                       // mushroom
    syShape(syBox(u + vec2(0., .42), vec2(.17, .36)) - .06, SY_PAPER);
    float d = max(syOval(u - vec2(0., .02), vec2(.88, .8)), .02 - u.y); syShape(d, a);
    was = syCol; syFill(length(u - vec2(0., .5)) - .16, b); syFill(length(m - vec2(.45, .28)) - .13, b); syFill(length(m - vec2(.74, .1)) - .08, b); syClip(was, d); break; }
  case 9:                                         // flower
    for(int i = 0; i < 2; i++){
      float s = TAU/8., t = mod(atan(u.y, u.x) + float(i)*s*.5 + s*.5, s) - s*.5;
      syShape(syOval(r*vec2(cos(t), sin(t)) - vec2(.58 - .1*float(i), 0.), vec2(.36, .2)), i == 0 ? b : a); }
    syShape(r - .24, c); syFill(r - .09, syInk); break;
  case 10: {                                      // leaf
    vec2 q = rot(-.75)*u; float d = syLens(q - vec2(.08, 0.), .88, .45);
    syFill(sySeg(q, vec2(-1.1, 0.), vec2(-.7, 0.)) - syLw*1.6, syInk);
    syFill(d, a); syFill(max(d, q.y), b); was = syCol;
    float v = q.x - abs(q.y)*.75; syFill(max(abs(fract(v*3.6) - .5)/3.6*.8 - syLw*.55, -.72 - v), syInk); syFill(abs(q.y) - syLw*.8, syInk);
    syClip(was, d); syLine(d, syLw); break; }
  case 11:                                        // cherries
    syFill(min(sySeg(u, vec2(-.42, -.3), vec2(-.12, .3)), min(sySeg(u, vec2(-.12, .3), vec2(.2, .74)), min(sySeg(u, vec2(.44, -.22), vec2(.42, .3)), sySeg(u, vec2(.42, .3), vec2(.2, .74))))) - syLw*1.3, syInk);
    syShape(syLens(rot(.35)*(u - vec2(-.2, .72)), .42, .17), b);
    syShape(length(u - vec2(-.42, -.45)) - .37, a); syShape(length(u - vec2(.44, -.35)) - .37, a);
    syFill(min(syOval(rot(.7)*(u - vec2(-.55, -.31)), vec2(.05, .11)), syOval(rot(.7)*(u - vec2(.31, -.21)), vec2(.05, .11))), SY_PAPER); break;
  case 12:                                        // moon
    syShape(max(r - .82, .66 - length(u - vec2(.34, .12))), a); syShape(syStar(u - vec2(.36, .1), 5., .34, .14), b);
    syFill(length(u - vec2(-.52, .18)) - .05, syInk); syFill(max(abs(length(u - vec2(-.42, -.2)) - .11) - syLw*.7, u.y + .2), syInk); break;
  case 13:                                        // sun
    syShape(syStar(rot(PI/12.)*u, 12., .92, .56), b); syShape(syStar(u, 12., .95, .5), a); syShape(r - .5, c);
    syFill(length(m - vec2(.17, .1)) - .055, syInk); syFill(max(abs(length(u - vec2(0., .02)) - .26) - syLw, u.y + .1), syInk); break;
  case 14: {                                      // star
    syShape(syStar(rot(PI/4.)*u, 4., .68, .24), b); float d = syStar(u, 4., .95, .24);
    syFill(d, mod(floor(atan(u.x, u.y)/(PI/4.)), 2.) < .5 ? a : c); syLine(d, syLw); syShape(r - .13, SY_PAPER); break; }
  case 15: {                                      // bolt
    float up = max(max(abs(u.x - .02 - (u.y - .4)*.42) - .27, u.y - .92), -u.y - .08)*.9;
    float dn = max(max(-u.y - .92, u.y - .12), max(u.x - (.36 + (u.y - .12)*.62), -.12 - u.x + (.12 - u.y)*.16));
    syShape(min(up, dn), a); break; }
  case 16: {                                      // planet: the ring passes behind and in front
    vec2 q = rot(-.35)*u; float ring = abs(syOval(q, vec2(.92, .27))) - .055, d = r - .52;
    syShape(ring, b); syFill(d, a); was = syCol; syFill(abs(q.y - .2) - .07, c); syFill(abs(q.y + .22) - .05, c); syClip(was, d); syLine(d, syLw);
    was = syCol; syShape(ring, b); syCol = mix(was, syCol, step(q.y, 0.)); break; }
  case 17: {                                      // comet
    vec2 q = rot(-.72)*u; float t = clamp((q.x + .45)/1.4, 0., 1.);
    for(int i = 0; i < 3; i++){ float s = 1. - float(i)*.3, w = .4*s*(1. - .75*t); syShape(max(abs(q.y + .06*sin(t*7.)) - w, abs(q.x - .24 + .07*float(i)) - .69 + .07*float(i)), i == 0 ? a : i == 1 ? b : SY_PAPER); }
    syShape(syStar(q + vec2(.45, 0.), 5., .5, .24), c); break; }
  case 18: {                                      // cloud and rain
    for(int i = 0; i < 3; i++){ vec2 q = u - vec2(-.36 + float(i)*.38, -.52 - .12*mod(float(i), 2.)); syShape(sySeg(q, vec2(.05, .14), vec2(-.05, -.14)) - .07, b); }
    float d = min(length(u - vec2(-.1, .3)) - .42, min(length(u - vec2(-.52, .08)) - .3, length(u - vec2(.46, .12)) - .34)); d = min(d, syBox(u - vec2(-.03, -.05), vec2(.5, .17)));
    syShape(d, a); was = syCol; syFill(u.y + .02, c); syClip(was, d); break; }
  case 19: {                                      // lips
    syShape(max(syOval(u - vec2(0., .02), vec2(.93, .55)), u.y), a); syShape(max(syOval(m - vec2(.34, .02), vec2(.62, .4)), -u.y), a);
    float d = syOval(u, vec2(.66, .17)); syShape(d, syInk); syFill(max(d + syLw*2., .04 - u.y), SY_PAPER); break; }
  case 20:                                        // rainbow door
    for(int i = 0; i < 4; i++){ float s = 1. - float(i)*.23; vec2 q = (u + vec2(0., .88))/s;
      syShape(max(min(length(q - vec2(0., 1.1)) - .66, syBox(q - vec2(0., .55), vec2(.66, .55)))*s, -u.y - .88), i == 0 ? a : i == 1 ? b : i == 2 ? c : syInk); }
    syFill(length(u + vec2(0., .35)) - .08, SY_PAPER); break;
  case 21: {                                      // record
    syShape(r - .88, syInk); float t = abs(mod(atan(u.y, u.x) - .8, PI) - PI*.5);
    syFill(max(abs(fract(r*11.) - .5)/11. - .012, max(r - .8, .42 - r)), mix(syInk, a, t > 1.2 ? .95 : .4));
    syShape(r - .36, a); syFill(abs(r - .24) - .03, b); syFill(r - .06, SY_PAPER); break; }
  case 22: {                                      // dice
    vec2 q = rot(.2)*u, h = abs(q); syShape(syBox(q, vec2(.56)) - .16, a);
    syFill(min(length(q), length(h - .36)) - .14, SY_PAPER); syLine(min(length(q), length(h - .36)) - .14, syLw*.6); break; }
  default: {                                      // crown
    float d = max(max(m.x - .78, -u.y - .55), (u.y + .1 - .62*abs(fract(u.x/.78)*2. - 1.))*.53);
    syShape(d, a); syShape(max(syBox(u + vec2(0., .5), vec2(.78, .13)), -9.), b);
    syShape(min(length(u - vec2(0., .62)), length(m - vec2(.78, .62))) - .13, c); syFill(min(length(u + vec2(0., .5)), length(m - vec2(.45, -.5))) - .07, SY_PAPER); }
  }
}
// lid: 1 open to 0 shut; look: where the iris sits, -1 to 1
void syDraw(int k, vec2 u, vec3 a, vec3 b, vec3 c, float lid, vec2 look){
  syParts(k, u, a, b, c);
  if(syEye.z <= 0.) return;
  vec2 q = u - syEye.xy; float A = syEye.z, B = syEye.w, d = syLens(q, A, max(B*lid, B*.06));
  syFill(d, SY_PAPER); vec4 was = syCol; vec2 o = q - look*vec2(.3*A, .15*B); float r = length(o);
  syFill(r - B*.78, syIris); syLine(r - B*.78, syLw*.6); syFill(r - B*.38, syInk); syFill(length(o - vec2(-.25, .28)*B) - B*.16, vec3(1.));
  syClip(was, d); syLine(d, syLw);
}
`;
