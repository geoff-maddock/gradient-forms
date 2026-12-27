/* The symbol alphabet: 80 drawn symbols in flat colour with an ink line, for any 2D scene to include
   (glsl: SYMBOL_LIB + `...`). Set syCol (the picture so far), syPx (a pixel, in symbol units) and syLw (half the
   ink line's width), then call syDraw(k, u, a, b, c, lid, look): symbol k in the square u from -1 to 1, in three
   colours. It paints straight onto syCol, so the background's share in .a stays right over a clear ground.
   A symbol never draws its own eye: it leaves one in syEye and syDraw paints it last, once for all of them. That,
   and calling syDraw from one place in a loop, keeps the shader quick to compile.
   Families are runs of the list: mystic 0-7, garden 7-11 (they share the moth), night sky 12-18, pop 19-23, then
   eights of faces, creatures, things, food and letters, and sixteen occult ones. A saved look keeps its symbols only while its family's run stays
   the same, so the first family is still the first 24, and new symbols go on the end. */
const SYMBOLS = ['Eye', 'Hand', 'Key', 'Pyramid', 'Heart', 'Hourglass', 'Flame', 'Moth', 'Mushroom', 'Flower', 'Leaf', 'Cherries',
  'Moon', 'Sun', 'Star', 'Bolt', 'Planet', 'Comet', 'Cloud', 'Lips', 'Rainbow', 'Record', 'Dice', 'Crown',
  'Face', 'Skull', 'Ear', 'Tooth', 'Pointing hand', 'Leg', 'Glasses', 'Mask', 'Bird', 'Fish', 'Beetle', 'Snake', 'Cat', 'Snail', 'Jellyfish', 'Shell',
  'Scissors', 'Camera', 'Television', 'Umbrella', 'Light bulb', 'Teacup', 'Clock', 'Envelope', 'Lemon', 'Pear', 'Ice cream', 'Egg', 'Watermelon', 'Pineapple', 'Bottle', 'Carrot',
  'A', 'R', 'K', 'S', 'E', '5', '?', '!',
  'Pentagram', 'Triple moon', 'Ankh', 'Goat skull', 'Candle', 'Cauldron', 'Crystal ball', 'Tarot card', 'Planchette', 'Potion', 'Dagger', 'Ouroboros', "Philosopher's stone", 'Eye of Horus', 'Bat', 'Spider'];
const SYMBOL_FAMILIES = [['classics', 0, 24], ['mystic', 0, 8], ['night sky', 12, 7], ['garden', 7, 5], ['pop', 19, 5],
  ['faces', 24, 8], ['creatures', 32, 8], ['things', 40, 8], ['food', 48, 8], ['letters', 56, 8], ['occult', 64, 16], ['everything', 0, 80]];   // name, first, how many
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
// a heavy letter: A R K S E 5 ? !
float syType(int k, vec2 u){
  float w = .15, st = sySeg(u, vec2(-.4, -.68), vec2(-.4, .68)) - w;
  switch(k){
  case 0: return min(sySeg(vec2(abs(u.x), u.y), vec2(.02, .68), vec2(.52, -.68)) - w, sySeg(u, vec2(-.3, -.22), vec2(.3, -.22)) - w*.8);
  case 1: return min(min(st, max(abs(syBox(u - vec2(-.06, .34), vec2(.18, .06)) - .28) - w, -.55 - u.x)), sySeg(u, vec2(-.05, 0.), vec2(.42, -.68)) - w);
  case 2: return min(st, min(sySeg(u, vec2(-.36, -.08), vec2(.42, .68)), sySeg(u, vec2(-.1, .14), vec2(.46, -.68))) - w);
  case 3: case 5: {
    float lo = max(abs(length(u - vec2(0., -.34)) - .36) - w, min(-u.x, u.y + .34)), hi = max(abs(length(u - vec2(0., .36)) - .34) - w, min(u.x, .36 - u.y));
    if(k == 5) hi = min(sySeg(u, vec2(-.32, .68), vec2(.36, .68)), min(sySeg(u, vec2(-.32, .68), vec2(-.36, .06)), sySeg(u, vec2(-.36, .04), vec2(0., .02)))) - w;
    return min(min(lo, hi), min(length(u + vec2(.36, .34)), k == 5 ? 9. : length(u - vec2(.34, .36))) - w); }
  case 4: return min(st, min(sySeg(vec2(u.x, abs(u.y)), vec2(-.4, .68), vec2(.4, .68)), sySeg(u, vec2(-.4, 0.), vec2(.26, 0.))) - w);
  case 6: return min(max(abs(length(u - vec2(0., .36)) - .34) - w, min(-u.x, .36 - u.y)), min(min(length(u - vec2(-.34, .36)), sySeg(u, vec2(0., .02), vec2(0., -.2))) - w, length(u + vec2(0., .68)) - .18));
  }
  return min(max(abs(u.x) - .1 - .12*(u.y + .3), abs(u.y - .27) - .6)*.98, length(u + vec2(0., .68)) - .19);
}
// symbols 24 and up
void syMore(int k, vec2 u, vec3 a, vec3 b, vec3 c){
  vec2 m = vec2(abs(u.x), u.y); float r = length(u); vec4 was;
  syEye = vec4(0.); syIris = b;
  switch(k){
  case 24: {                                      // a face in two halves, one eye open
    syShape(syOval(u - vec2(0., .14), vec2(.8, .8)), b); syShape(syBox(u + vec2(0., .74), vec2(.17, .2)), c);
    float d = syOval(u + vec2(0., .06), vec2(.58, .78)); was = syCol; syFill(d, a); syFill(max(d, -u.x), c); syFill(max(d, .44 + .3*u.x - u.y), b); syCol = mix(was, syCol, syCov(d)); syLine(d, syLw);
    syFill(min(sySeg(u, vec2(.02, .2), vec2(.13, -.2)), sySeg(u, vec2(.13, -.2), vec2(0., -.22))) - syLw, syInk);
    syFill(max(abs(length(u - vec2(.29, .2)) - .15) - syLw, u.y - .15), syInk); syShape(syLens(u + vec2(0., .46), .22, .085), b); syLine(max(abs(u.y + .46), m.x - .2), syLw*.6);
    syEye = vec4(-.26, .1, .22, .13); break; }
  case 25: {                                      // skull
    float d = min(syOval(u - vec2(0., .2), vec2(.72, .64)), syBox(u + vec2(0., .5), vec2(.32, .26)) - .08); syShape(d, SY_PAPER);
    syShape(syOval(m - vec2(.29, .08), vec2(.19, .22)), a); syFill(length(m - vec2(.29, .08)) - .07, syInk);
    syFill(max(m.x - (.16 + u.y)*-.6 - .06, abs(u.y + .22) - .1), syInk); syFill(max(abs(abs(m.x - .13) - .1) - syLw*.7, abs(u.y + .62) - .15), syInk);
    syShape(syStar(u - vec2(0., .56), 4., .17, .07), b); break; }
  case 26: {                                      // ear
    float d = min(syOval(rot(.15)*(u - vec2(-.02, .22)), vec2(.56, .66)), syOval(u - vec2(-.16, -.52), vec2(.3, .36))); syShape(d, a);
    syFill(max(abs(syOval(rot(.15)*(u - vec2(.0, .24)), vec2(.36, .44))) - syLw*1.3, -.1 - u.y - .3*u.x), syInk);
    syShape(syOval(rot(.3)*(u - vec2(.04, .08)), vec2(.2, .3)), b); syShape(length(u - vec2(-.2, -.62)) - .1, c); break; }
  case 27: {                                      // tooth
    float d = max(min(syBox(u - vec2(0., .3), vec2(.4, .25)) - .22, syOval(m - vec2(.33, -.26), vec2(.25, .62))), .26 - length((u + vec2(0., .84))*vec2(1.35, .5)) + .1); syShape(d, SY_PAPER);
    was = syCol; syFill(u.y - .1 - .06*sin(u.x*9.), a); syClip(was, max(d, .02 - u.y)); syShape(syStar(u - vec2(.3, .48), 4., .22, .07), b); break; }
  case 28: {                                      // a hand that points
    syShape(syBox(u - vec2(-.72, -.12), vec2(.17, .4)), b); syFill(length(u - vec2(-.72, -.36)) - .05, SY_PAPER);
    float d = min(syBox(u - vec2(-.2, -.1), vec2(.28, .26)) - .1, sySeg(u, vec2(.0, .14), vec2(.8, .14)) - .12); d = min(d, sySeg(u, vec2(-.2, .22), vec2(.12, .5)) - .11); syShape(d, a);
    for(int i = 0; i < 3; i++) syShape(syBox(u - vec2(.13, -.07 - .16*float(i)), vec2(.1 - .02*float(i), .02)) - .06, a);
    syFill(syBox(u - vec2(.84, .15), vec2(.03, .02)) - .04, c); break; }
  case 29: {                                      // a stockinged leg
    float t = clamp((.9 - u.y)/1.5, 0., 1.), x = -.2 + .2*t + .08*sin(t*5.), w = mix(.3, .1, t) + .07*exp(-pow((t - .58)*6., 2.)), d = max(abs(u.x - x) - w, max(u.y - .9, -u.y - .66))*.92; syShape(d, c);
    was = syCol; syFill(u.y - .5, a); syFill(abs(u.y - .52) - .07, b); syClip(was, d); syLine(d, syLw);
    d = min(min(sySeg(u, vec2(-.02, -.56), vec2(.38, -.78)) - .13, sySeg(u, vec2(.36, -.82), vec2(.66, -.84)) - .09), max(abs(u.x + .1 - .04*u.y) - .05, abs(u.y + .74) - .19)); syShape(max(d, max(.3 - length((u - vec2(.16, -.38))*vec2(1., 1.4)), -9.)), b); break; }
  case 30:                                        // glasses
    syFill(sySeg(m, vec2(.84, .1), vec2(.96, .32)) - .05, syInk); syFill(max(abs(length(u - vec2(0., -.02)) - .13) - .04, -u.y), syInk);
    syShape(syBox(m - vec2(.47, .0), vec2(.2, .14)) - .2, a); syShape(syBox(m - vec2(.47, .0), vec2(.17, .11)) - .13, b);
    syFill(max(abs(dot(u - vec2(u.x < 0. ? -.5 : .44, 0.), vec2(.8, -.6))) - .06, syBox(m - vec2(.47, 0.), vec2(.17, .11)) - .09), SY_PAPER); break;
  case 31: {                                      // carnival mask
    for(int i = 0; i < 5; i++){ float t = -.8 + .4*float(i); vec2 q = rot(t)*(u - vec2(0., .05)); syShape(syOval(q - vec2(0., .6), vec2(.15, .36)), mod(float(i), 2.) < .5 ? b : c); }
    float d = max(syOval(m - vec2(.4, -.08), vec2(.52, .38)), -9.); syShape(d, a); syShape(syLens(rot(-.2)*(m - vec2(.4, -.04)), .26, .13), syInk);
    syShape(syStar(u - vec2(0., .22), 4., .17, .08), c); break; }
  case 32: {                                      // bird
    syFill(min(sySeg(u, vec2(-.04, -.5), vec2(-.1, -.88)), sySeg(u, vec2(.16, -.5), vec2(.14, -.88))) - syLw*1.3, syInk);
    vec2 q = rot(-.42)*(u - vec2(-.62, -.3)); syShape(max(abs(q.y) - .12 + .1*(q.x + .1), abs(q.x) - .36), b); syShape(max(abs(u.y - .42) - (.96 - u.x)*.32, .62 - u.x)*.95, b);
    syShape(min(syOval(rot(.4)*(u - vec2(.0, -.12)), vec2(.62, .44)), length(u - vec2(.44, .42)) - .3), a);
    q = rot(.3)*(u - vec2(-.12, -.1)); syShape(max(syOval(q, vec2(.42, .27)), q.y - .12), c); syShape(length(u - vec2(.5, .46)) - .085, SY_PAPER); syFill(length(u - vec2(.52, .46)) - .04, syInk); break; }
  case 33: {                                      // fish
    syShape(max(abs(u.y) - (-.42 - u.x)*.85, -.92 - u.x)*.76, b); syShape(max(syOval(u - vec2(.05, .24), vec2(.36, .3)), .1 - u.y), b);
    float d = syLens(u - vec2(.14, 0.), .74, .42); was = syCol; syFill(d, a); syFill(max(abs(fract(u.x*3.4 + .06*cos(u.y*6.)) - .5) - .2, u.x - .36), c); syClip(was, d); syLine(d, syLw);
    syFill(max(abs(length(u - vec2(.82, 0.)) - .42) - syLw, d), syInk); syShape(length(u - vec2(.56, .1)) - .11, SY_PAPER); syFill(length(u - vec2(.58, .1)) - .05, syInk); break; }
  case 34:                                        // beetle
    for(int i = 0; i < 3; i++){ float y = .28 - .36*float(i); syFill(min(sySeg(m, vec2(.3, y), vec2(.72, y + .1)), sySeg(m, vec2(.72, y + .1), vec2(.84, y - .14))) - syLw*1.6, syInk); }
    syFill(sySeg(m, vec2(.1, .7), vec2(.3, .95)) - syLw*1.3, syInk); syShape(length(u - vec2(0., .58)) - .24, b); syShape(syOval(u + vec2(0., .14), vec2(.52, .68)), a);
    syFill(max(m.x - syLw*.8, abs(u.y + .16) - .62), syInk); syFill(min(length(m - vec2(.26, .12)) - .1, min(length(m - vec2(.28, -.24)) - .12, length(m - vec2(.17, -.56)) - .07)), c); syLine(max(abs(u.y - .3), m.x - .38), syLw); break;
  case 35: {                                      // snake
    float d = 9., t = 0.; vec2 A = vec2(-.74, -.7);
    for(int i = 1; i <= 18; i++){ float f = float(i)/18.; vec2 B = vec2(.12*f - .74*cos(f*PI*3.)*(1. - .45*f), -.7 + 1.25*f); float e = sySeg(u, A, B) - .04 - .1*min(f*2.5, 1.); if(e < d){ d = e; t = f; } A = B; }
    syFill(min(sySeg(u, A, A + vec2(.3, .1)), min(sySeg(u, A + vec2(.3, .1), A + vec2(.4, .2)), sySeg(u, A + vec2(.3, .1), A + vec2(.42, .06)))) - syLw, syInk);
    syFill(d, a); was = syCol; syFill(abs(fract(u.x*3.4 + u.y*.8) - .5) - .2, b); syClip(was, d); syLine(d, syLw); syShape(syOval(rot(-.3)*(u - A), vec2(.22, .17)), a); syFill(length(u - A - vec2(.06, .06)) - .04, syInk); break; }
  case 36: {                                      // cat
    float e = max(dot(m - vec2(.46, .92), vec2(.92, .39)), dot(m - vec2(.46, .92), vec2(-.75, .66))); syShape(max(e, .1 - u.y), b); syShape(syOval(u + vec2(0., .1), vec2(.76, .66)), a);
    for(int i = 0; i < 3; i++) syFill(sySeg(m, vec2(.34, -.26 - .04*float(i)), vec2(.96, -.12 - .17*float(i))) - syLw*.7, syInk);
    syShape(syLens(rot(.25)*(m - vec2(.32, .04)), .2, .14), c); syFill(syOval(m - vec2(.32, .04), vec2(.04, .12)), syInk);
    syFill(max(m.x*.9 - (u.y + .3)*.9, u.y + .17), syInk); syFill(max(abs(length(m - vec2(.12, -.32)) - .12) - syLw*.9, u.y + .32), syInk); break; }
  case 37: {                                      // snail
    syFill(min(sySeg(u, vec2(.6, -.1), vec2(.52, .34)), sySeg(u, vec2(.68, -.1), vec2(.82, .3))) - syLw*1.4, syInk); syFill(min(length(u - vec2(.52, .36)), length(u - vec2(.83, .32))) - .06, syInk);
    syShape(max(min(sySeg(u, vec2(-.75, -.6), vec2(.5, -.6)) - .17, sySeg(u, vec2(.5, -.55), vec2(.66, -.14)) - .16), -.7 - u.y), a);
    vec2 q = u - vec2(-.16, .06); float l = length(q), d = l - .6; syShape(d, b); was = syCol; float sp = fract(l*5.4 - atan(q.y, q.x)/TAU); syFill(max(sp - .42, d), c); syFill((abs(sp - .5) - .5 + .07)*-.18, syInk); syClip(was, d); syLine(d, syLw); break; }
  case 38: {                                      // jellyfish
    for(int i = 0; i < 5; i++){ float x = -.46 + .23*float(i), w = .055 - .03*clamp(-u.y, 0., 1.); syFill(max(abs(u.x - x - .07*sin(u.y*9. + float(i))) - w, max(u.y - .1, -u.y - .7 - .2*mod(float(i), 2.)))*.85, i == 2 ? c : b); }
    float d = max(syOval(u - vec2(0., .06), vec2(.72, .8)), .06 + .05*cos(u.x*17.) - u.y); syShape(d, a); was = syCol; syFill(abs(syOval(u - vec2(0., .0), vec2(.44, .56))) - .05, c); syClip(was, max(d, .16 - u.y)); break; }
  case 39: {                                      // shell
    vec2 q = (u + vec2(0., .7))*1.1; float t = atan(q.x, q.y), l = length(q), d = max(l - 1.42 - .06*cos(t*14.), abs(t)*l - l*1.02 + .02)*.9; syShape(syBox(q - vec2(0., .04), vec2(.26, .1)) - .04, b);
    was = syCol; syFill(d, a); syFill(max(d, abs(fract(l*2.6) - .5) - .17), c); syFill(max(abs(fract(t*14./TAU) - .5)*l*TAU/14. - syLw*.7, .12 - l), syInk); syCol = mix(was, syCol, syCov(d)); syLine(d, syLw); break; }
  case 40: {                                      // scissors
    for(int i = 0; i < 2; i++){ vec2 q = rot(i == 0 ? .3 : -.3)*(u + vec2(0., .1))*1.16; float s = i == 0 ? 1. : -1.; q.x *= s;
      syShape(max(max(abs(q.x) - .11, -q.x*.96 + (q.y - .9)*.28), -q.y - .16)*.86, SY_PAPER); syShape(min(abs(syOval(q - vec2(.07, -.55), vec2(.2, .27))) - .06, syBox(q + vec2(.0, .22), vec2(.06, .1))), i == 0 ? a : b); }
    syShape(length(u + vec2(0., .1)) - .06, c); break; }
  case 41:                                        // camera
    syShape(syBox(u - vec2(-.02, .46), vec2(.26, .12)) - .04, b); syShape(syBox(u - vec2(-.62, .44), vec2(.1, .06)), c); syShape(syBox(u + vec2(0., .08), vec2(.8, .42)) - .1, a);
    syFill(max(abs(u.y - .2) - .06, m.x - .88), b); syShape(length(u + vec2(0., .12)) - .4, SY_PAPER); syShape(length(u + vec2(0., .12)) - .29, c); syFill(length(u + vec2(0., .12)) - .14, syInk); syFill(length(u - vec2(-.1, .0)) - .06, vec3(1.));
    syShape(length(u - vec2(.68, .2)) - .08, SY_PAPER); break;
  case 42: {                                      // television
    syFill(min(sySeg(m, vec2(0., .5), vec2(.42, .94)), sySeg(m, vec2(.4, -.6), vec2(.52, -.92))) - syLw*1.6, syInk); syShape(syBox(u + vec2(0., .08), vec2(.8, .52)) - .08, a);
    float d = syBox(u - vec2(-.18, -.08), vec2(.44, .34)) - .1; was = syCol; syFill(d, SY_PAPER); for(int j = 0; j < 3; j++) syFill(max(d, abs(mod(u.x + .72 - .18*float(j), .72) - .27) - .09), j == 0 ? b : j == 1 ? c : syInk); syFill(max(d, u.y + .3), b); syCol = mix(was, syCol, syCov(d)); syLine(d, syLw);
    syShape(min(length(u - vec2(.62, .16)), length(u - vec2(.62, -.1))) - .09, c); syFill(syBox(u - vec2(.62, -.38), vec2(.09, .08)), syInk); break; }
  case 43: {                                      // umbrella
    syFill(min(sySeg(u, vec2(0., .9), vec2(0., -.62)), max(abs(length(u - vec2(.14, -.62)) - .14), u.y + .62)) - syLw*1.7, syInk);
    float t = u.x/max(.9*sqrt(max(1. - pow((u.y + .02)/.8, 2.), .02)), .15), d = max(syOval(u + vec2(0., .02), vec2(.9, .8)), .03 + .07*abs(sin(u.x*PI/.45)) - u.y); was = syCol; float i = floor(t/.36 + 2.5);
    syFill(d, i < .5 || i > 3.5 ? b : abs(i - 2.) < .5 ? c : a); for(int j = 0; j < 4; j++){ float e = (float(j) - 1.5)*.36; syFill(abs(syOval(u + vec2(0., .02), vec2(max(abs(e), .01)*.9, .8))) - syLw*.4 + step(u.x*e, 0.), syInk); } syCol = mix(was, syCol, syCov(d)); syLine(d, syLw); break; }
  case 44: {                                      // light bulb
    for(int i = 0; i < 7; i++){ float t = -1.5 + .5*float(i); vec2 e = vec2(sin(t), cos(t)); syFill(sySeg(u - vec2(0., .2), e*.68, e*.8) - syLw*1.5, syInk); }
    float d = min(length(u - vec2(0., .2)) - .52, max(m.x - .24 - .3*max(u.y + .2, 0.), abs(u.y + .28) - .22)); syShape(d, a); syFill(min(sySeg(m, vec2(.08, -.45), vec2(.16, .16)), min(sySeg(m, vec2(.16, .16), vec2(.08, .3)), sySeg(m, vec2(.08, .3), vec2(0., .14)))) - syLw, syInk);
    syShape(syBox(u + vec2(0., .64), vec2(.22, .14)) - .03, b); syLine(max(abs(u.y + .64), m.x - .24), syLw); syShape(syBox(u + vec2(0., .87), vec2(.1, .03)) - .03, c); break; }
  case 45: {                                      // teacup
    for(int i = 0; i < 3; i++) syFill(max(abs(u.x + .34 - .26*float(i) - .06*sin(u.y*11.)) - syLw*1.3, abs(u.y - .66) - .22)*.8, syInk);
    syShape(syOval(u + vec2(.08, .68), vec2(.84, .15)), b); syShape(abs(syOval(u - vec2(.6, -.06), vec2(.24, .24))) - .06, a);
    float d = max(syOval(u - vec2(-.08, .3), vec2(.66, .96)), max(u.y - .3, -.66 - u.y)); syShape(d, a); was = syCol; syFill(abs(u.y + .02 + .05*sin(u.x*16.)) - .07, c); syClip(was, d); syShape(syOval(u - vec2(-.08, .3), vec2(.64, .11)), b); break; }
  case 46: {                                      // alarm clock
    syFill(sySeg(m, vec2(.4, -.5), vec2(.6, -.88)) - .06, syInk); syShape(max(length(m - vec2(.45, .62)) - .25, dot(m - vec2(.4, .55), -vec2(.6, .8))), b); syShape(r - .72, a); syShape(r - .55, SY_PAPER);
    float t = mod(atan(u.y, u.x) + TAU/24., TAU/12.) - TAU/24.; syFill(max(abs(t)*r - .02, abs(r - .47) - .04), syInk); syFill(min(sySeg(u, vec2(0.), vec2(-.2, .2)), sySeg(u, vec2(0.), vec2(.13, .36))) - .035, syInk); syFill(r - .07, c); break; }
  case 47: {                                      // envelope
    vec2 q = rot(.12)*u, n = vec2(abs(q.x), q.y); float d = syBox(q, vec2(.84, .56)); was = syCol; syFill(d, SY_PAPER); float e = fract((q.x + q.y)*3.2); syFill(max(d, -.09 - d), e < .33 ? a : e < .5 ? SY_PAPER : e < .83 ? b : SY_PAPER);
    syCol = mix(was, syCol, syCov(d)); syFill(max(d, min(abs(n.y - .56 + (.84 - n.x)*.72)*.81, max(abs(n.y + .56 - (.84 - n.x)*.62)*.85, n.x*-1. + .22)) - syLw*.8), syInk); syLine(d, syLw); syShape(length(q - vec2(0., -.04)) - .17, c); break; }
  case 48: {                                      // a slice of lemon
    syShape(r - .86, a); syFill(r - .74, SY_PAPER); float t = mod(atan(u.y, u.x), TAU/8.) - TAU/16.; vec2 q = r*vec2(cos(t), sin(t));
    syShape(max(max(abs(q.y) - (q.x - .1)*.36, r - .68), .12 - q.x), b); syFill(syOval(q - vec2(.42, 0.), vec2(.07, .03)), c); break; }
  case 49: {                                      // pear
    syFill(sySeg(u, vec2(.0, .55), vec2(.1, .95)) - syLw*1.8, syInk); syShape(syLens(rot(-.5)*(u - vec2(.36, .78)), .28, .1), b);
    float h = clamp(.5 + .5*(length(u + vec2(0., .32)) - .56 - length(u - vec2(0., .34)) + .3)/.42, 0., 1.), d = mix(length(u + vec2(0., .32)) - .56, length(u - vec2(0., .34)) - .3, h) - .42*h*(1. - h); syShape(d, a);
    was = syCol; syFill(-(length(u - vec2(-.2, .06)) - .82), c); syClip(was, d); syFill(syOval(rot(.4)*(u - vec2(-.28, -.18)), vec2(.06, .16)), SY_PAPER); break; }
  case 50: {                                      // ice cream
    float d = max(dot(m - vec2(.42, .02), vec2(.915, -.4)), u.y - .04); was = syCol; syFill(d, b); syFill(min(abs(fract((u.x + u.y*.55)*4.5) - .5), abs(fract((u.x - u.y*.55)*4.5) - .5))/4.5 - syLw*.6, syInk); syCol = mix(was, syCol, syCov(d)); syLine(d, syLw);
    syShape(length(m - vec2(.25, .18)) - .3, a); syShape(max(length(u - vec2(0., .52)) - .33, -9.), c); syShape(length(u - vec2(.04, .87)) - .1, a); syFill(min(sySeg(u, vec2(-.12, .6), vec2(-.04, .66)), sySeg(u, vec2(.1, .44), vec2(.16, .52))) - .025, SY_PAPER); break; }
  case 51: {                                      // fried egg
    float t = atan(u.y, u.x), d = r - .7 - .1*sin(t*3. + .6) - .07*sin(t*5. + 2.); syShape(d*.85, SY_PAPER); syShape(length(u - vec2(-.06, .06)) - .33, a); syFill(max(abs(length(u - vec2(-.06, .06)) - .22) - .03, u.x + .5*u.y + .1 > 0. ? 1. : -1.), SY_PAPER);
    for(int i = 0; i < 6; i++) syFill(length(u - vec2(cos(float(i)*2.4), sin(float(i)*2.4))*(.45 + .02*float(i))) - .025, i < 3 ? b : syInk); break; }
  case 52: {                                      // watermelon
    vec2 q = rot(-.2)*u + vec2(0., -.4); float l = length(q), d = max(l - .98, q.y); syShape(d, b); syFill(max(l - .86, q.y + .01), SY_PAPER); syFill(max(l - .78, q.y + .01), a);
    float t = mod(atan(q.x, -q.y) + .2, .4) - .2; syFill(max(syOval(l*vec2(sin(t), cos(t)) - vec2(0., .56), vec2(.035, .075)), q.y + .05), syInk); syLine(d, syLw); break; }
  case 53: {                                      // pineapple
    for(int i = 0; i < 5; i++){ int j = i == 4 ? 2 : i > 1 ? i + 1 : i; float t = -.9 + .45*float(j); syShape(syLens((rot(t)*(u - vec2(0., .2))).yx - vec2(.4, 0.), .4, .1), i == 4 ? c : b); }
    float d = syOval(u + vec2(0., .34), vec2(.46, .58)); was = syCol; syFill(d, a); vec2 q = fract(vec2(u.x + u.y*.8, u.x - u.y*.8)*3.6) - .5; syFill((.5 - max(abs(q.x), abs(q.y)))/3.6 - syLw*.6, syInk); syFill(length(q) - .13, c); syCol = mix(was, syCol, syCov(d)); syLine(d, syLw); break; }
  case 54: {                                      // bottle
    float w = mix(.14, .36, smoothstep(.42, .1, u.y)), d = max(m.x - w, max(u.y - .72, -.92 - u.y))*.85; syShape(d, a); was = syCol; syFill(abs(u.y + .38) - .26, SY_PAPER); syFill(abs(abs(u.y + .38) - .22) - .025, b); syClip(was, d); syShape(syStar(u + vec2(0., .38), 5., .17, .075), c);
    syShape(syBox(u - vec2(0., .8), vec2(.15, .09)) - .02, b); syFill(max(abs(u.x + w - .1) - .025, abs(u.y - .02) - .12), SY_PAPER); break; }
  case 55: {                                      // carrot
    vec2 q = rot(-.5)*u; for(int i = 0; i < 3; i++) syShape(syOval(rot(-.5 + .5*float(i))*(q - vec2(0., .36)) - vec2(0., .32), vec2(.1, .32)), i == 1 ? c : b);
    float w = .27*sqrt(clamp((q.y + .98)/1.3, 0., 1.)), d = max(abs(q.x) - w, max(q.y - .38, -q.y - .94))*.85; syShape(d, a); syFill(max(max(abs(fract(q.y*3.4) - .5)/3.4 - syLw*.7, d), q.x*(mod(floor(q.y*3.4), 2.)*2. - 1.) - .02), syInk); break; }
  default:                                        // letters, with a block shadow
    for(int i = 0; i < 2; i++){ float d = syType(k - 56, u - (i == 0 ? vec2(.09, -.09) : vec2(-.05, .05))); syShape(d, i == 0 ? b : a); }
  }
}
float syMoon(vec2 u, float s){ return max(length(u) - .42, .36 - length(u - vec2(.2*s, 0.))); }   // a thin crescent, its horns toward s
// symbols 64 and up
void syOccult(int k, vec2 u, vec3 a, vec3 b, vec3 c){
  vec2 m = vec2(abs(u.x), u.y); float r = length(u); vec4 was;
  syEye = vec4(0.); syIris = b;
  switch(k){
  case 64: {                                      // pentagram in a ring, an eye at its heart
    syShape(r - .92, a); syShape(r - .76, b); float d = 9.;
    for(int i = 0; i < 5; i++){ float t = float(i)*TAU/5., e = t + TAU*.4; d = min(d, sySeg(u, .74*vec2(sin(t), cos(t)), .74*vec2(sin(e), cos(e)))); }
    syShape(d - .05, c); for(int i = 0; i < 5; i++){ float t = (float(i) + .5)*TAU/5.; syFill(length(u - .84*vec2(sin(t), cos(t))) - .035, syInk); }
    syEye = vec4(0., 0., .23, .13); break; }
  case 65:                                        // waxing, full and waning moon
    syShape(syMoon(u - vec2(-.56, 0.), 1.), b); syShape(syMoon(u - vec2(.56, 0.), -1.), b); syShape(r - .4, a);
    syFill(min(length(u - vec2(-.13, .12)) - .08, min(length(u - vec2(.14, -.06)) - .11, length(u - vec2(-.1, -.19)) - .05)), c);
    syShape(syStar(u - vec2(0., .72), 4., .22, .06), c); syShape(syStar(u + vec2(0., .72), 4., .22, .06), c); break;
  case 66: {                                      // ankh
    float d = abs(syOval(u - vec2(0., .42), vec2(.27, .36))) - .095; d = min(d, min(syBox(u + vec2(0., .4), vec2(.08 + .05*smoothstep(-.2, -.9, u.y), .5)), syBox(u + vec2(0., .02), vec2(.56, .08 + .05*smoothstep(.2, .6, m.x)))));
    for(int i = 0; i < 7; i++){ float t = -1.8 + .6*float(i); vec2 e = vec2(sin(t), cos(t)); syFill(sySeg(u - vec2(0., .4), e*.56, e*.68) - syLw*1.4, syInk); }
    syShape(d*.9, a); syShape(length(u + vec2(0., .02)) - .1, b); break; }
  case 67: {                                      // goat skull
    float h = 9., g = 0.; vec2 A = vec2(.14, .3);
    for(int i = 1; i <= 8; i++){ float t = float(i)/8.; vec2 B = vec2(.14 + .74*sin(t*2.2), .3 + .78*t - .5*t*t*t); float e = sySeg(m, A, B) - .15*(1. - .82*t); if(e < h){ h = e; g = t; } A = B; }
    syFill(h, a); was = syCol; syFill(abs(fract(length(m - vec2(.1, .1))*5.) - .5) - .16, c); syClip(was, h); syLine(h, syLw);
    syShape(syOval(rot(-.5)*(m - vec2(.44, .16)), vec2(.25, .1)), b);
    float d = max(min(m.x - .34 + .26*smoothstep(.2, -.62, u.y), 9.), max(u.y - .4 + .5*m.x*m.x, -.88 - u.y))*.93; syShape(d, SY_PAPER);
    syShape(syOval(rot(-.4)*(m - vec2(.19, .06)), vec2(.09, .13)), syInk); syFill(syOval(rot(.25)*(m - vec2(.05, -.7)), vec2(.028, .1)), syInk); syFill(max(abs(u.x) - syLw*.7, abs(u.y + .36) - .16), syInk);
    syShape(syStar(u - vec2(0., .24), 5., .13, .055), a); break; }
  case 68: {                                      // candle
    for(int i = 0; i < 7; i++){ float t = -1.5 + .5*float(i); vec2 e = vec2(sin(t), cos(t)); syFill(sySeg(u - vec2(0., .5), e*.38, e*.5) - syLw*1.2, syInk); }
    syShape(syOval(u + vec2(0., .74), vec2(.66, .15)), b); syShape(abs(length(u - vec2(.68, -.62)) - .13) - .045, b);
    float d = max(m.x - .24, abs(u.y + .28) - .46); syShape(d, SY_PAPER); d = max(m.x - .26, max(u.y - .2, .07 + .15*sin(u.x*15. + 1.) - u.y - .03))*.6; syShape(d, a);
    syFill(sySeg(u, vec2(0., .18), vec2(0., .34)) - syLw, syInk); syShape(max(length(m + vec2(.12, 0.) - vec2(0., .5)) - .25, .3 - u.y), c); syFill(syOval(u - vec2(0., .44), vec2(.05, .1)), SY_PAPER); break; }
  case 69: {                                      // cauldron
    for(int i = 0; i < 3; i++){ float x = -.34 + .34*float(i); syShape(length(u - vec2(x, .5 + .17*mod(float(i), 2.))) - .1 - .035*float(i), c); }
    syFill(sySeg(m, vec2(.34, -.62), vec2(.46, -.92)) - .06, syInk); syShape(abs(length(m - vec2(.72, .08)) - .14) - .04, b);
    float d = max(syOval(u + vec2(0., .2), vec2(.74, .64)), u.y - .28); syShape(d, a); syShape(syOval(u - vec2(0., .27), vec2(.66, .15)), b); syFill(syOval(u - vec2(0., .25), vec2(.54, .08)), c);
    syShape(syMoon((u + vec2(.05, .26))*1.6, 1.)/1.6, SY_PAPER); break; }
  case 70: {                                      // crystal ball
    syShape(max(m.x - .4 - .3*(-.5 - u.y), abs(u.y + .7) - .18)*.9, b); syShape(syBox(u + vec2(0., .88), vec2(.58, .03)) - .03, c);
    float d = length(u - vec2(0., .16)) - .66; syFill(d, a); was = syCol; syFill(u.y + .1 + .09*sin(u.x*7.), c); syClip(was, d); syLine(d, syLw);
    syShape(syStar(u - vec2(-.3, .5), 4., .15, .04), SY_PAPER); syShape(syStar(u - vec2(.34, .46), 4., .1, .03), SY_PAPER); syEye = vec4(0., .12, .38, .21); break; }
  case 71: {                                      // tarot card: a sun over a moon's horns
    vec2 q = rot(-.12)*u, n = vec2(abs(q.x), q.y); syShape(syBox(q, vec2(.52, .82)) - .08, SY_PAPER); float d = syBox(q, vec2(.45, .75)); syShape(d, a);
    syShape(syStar(q - vec2(0., .26), 12., .36, .24), b); syShape(length(q - vec2(0., .26)) - .19, c); syFill(length(n - vec2(.07, .29)) - .03, syInk); syFill(max(abs(length(q - vec2(0., .26)) - .1) - syLw*.7, q.y - .22), syInk);
    vec2 h = (q + vec2(0., .26))*1.15; syShape(syMoon(vec2(h.y, h.x), 1.)/1.15, b); syFill(min(length(n - vec2(.32, -.64)), min(length(n - vec2(.34, .64)), length(q + vec2(0., .24)))) - .045, SY_PAPER); break; }
  case 72: {                                      // planchette
    float h = .6*sqrt(max(1. - pow((u.y - .3)/.56, 2.), 0.)), d = u.y > .3 ? syOval(u - vec2(0., .3), vec2(.64, .54)) : max(m.x - .64*pow(clamp((u.y + .94)/1.24, 0., 1.), .72), -u.y - .94)*.82; syShape(d, a);
    syLine(d + .1, syLw*.5); syShape(length(u - vec2(0., .22)) - .3, b); syShape(length(u - vec2(0., .22)) - .21, SY_PAPER); syShape(syStar(u + vec2(0., .42), 4., .16, .05), c); syFill(length(m - vec2(.4, .5)) - .045, syInk); syEye = vec4(0., .22, .19, .11); break; }
  case 73: {                                      // potion
    float d = min(length(u + vec2(0., .28)) - .56, syBox(u - vec2(0., .42), vec2(.15, .3))); syFill(d, SY_PAPER); was = syCol; syFill(u.y + .2 + .06*sin(u.x*8.), a); syFill(min(length(u - vec2(-.2, -.42)) - .08, min(length(u - vec2(.24, -.36)) - .06, length(u - vec2(.12, -.62)) - .05)), SY_PAPER); syClip(was, d); syLine(d, syLw);
    syShape(syBox(u - vec2(0., .82), vec2(.13, .1)) - .02, b); syShape(syBox(u - vec2(0., .64), vec2(.2, .03)) - .03, c); syShape(length(u + vec2(0., .32)) - .2, SY_PAPER);
    syFill(min(length(u + vec2(0., .28)) - .115, syBox(u + vec2(0., .41), vec2(.05, .05))), syInk); syFill(length(m - vec2(.045, -.28)) - .03, SY_PAPER); break; }
  case 74: {                                      // dagger
    vec2 q = rot(.5)*u; float x = abs(q.x), d = max(max(x - .15, q.y - .3), dot(vec2(x, -q.y - .96), vec2(.94, .34)));
    was = syCol; syFill(d, SY_PAPER); syFill(max(d, q.x), c); syCol = mix(was, syCol, syCov(d)); syLine(d, syLw); syShape(syBox(q - vec2(0., .6), vec2(.07, .24)) - .02, a); for(int i = 0; i < 3; i++) syFill(max(abs(q.y - .5 - .11*float(i) - .4*q.x) - syLw*.8, x - .08), syInk);
    syShape(sySeg(vec2(x, q.y), vec2(0., .33), vec2(.36, .27 + .0*x)) - .075, b); syShape(length(q - vec2(0., .88)) - .11, b); break; }
  case 75: {                                      // ouroboros: a snake that eats its tail
    float t = mod(atan(u.x, u.y) - .35, TAU)/TAU, w = .05 + .1*smoothstep(0., .35, t), d = abs(r - .68) - w; syFill(d, a); was = syCol; float e = fract(t*18. + abs(r - .68)*2.); syFill(max(.22 - abs(e - .5) > 0. ? -1. : 1., d), b); syClip(was, d); syLine(d, syLw);
    vec2 q = rot(-.12)*(u - vec2(.12, .7)); syShape(max(syOval(q, vec2(.28, .2)), -9.), a); syFill(length(q - vec2(.03, .07)) - .045, syInk); syFill(max(abs(q.y + .05 + .12*q.x) - syLw*.8, abs(q.x - .14) - .11), syInk);
    syShape(syStar(u, 8., .36, .17), c); syEye = vec4(0., 0., .2, .12); break; }
  case 76: {                                      // the philosopher's stone: circle, square, triangle, circle
    syShape(r - .9, a); syFill(abs(r - .8) - syLw*.5, syInk); vec2 v = m - vec2(0., .74); float t = max(dot(v, vec2(.866, .5)), -u.y - .37); syShape(t, b);
    syShape(syBox(u + vec2(0., .06), vec2(.3)), SY_PAPER); syShape(length(u + vec2(0., .06)) - .28, c); syEye = vec4(0., -.06, .22, .13); break; }
  case 77: {                                      // eye of Horus
    syFill(max(abs(length((u - vec2(0., -.28))*vec2(.8, 1.)) - .84) - .055, .38 - u.y), syInk); float d = sySeg(u, vec2(-.06, -.1), vec2(-.14, -.72)) - .06;
    float t = clamp((u.x + .1)/.9, 0., 1.); d = min(d, max(abs(u.y + .12 + .6*t*t) - .05, max(-.1 - u.x, u.x - .72))*.75); d = min(d, max(abs(length(u - vec2(.72, -.46)) - .17) - .05, min(.72 - u.x, u.y + .46))); syShape(d, a);
    syShape(sySeg(u, vec2(.5, .15), vec2(.92, .1)) - .05, a); syIris = c; syEye = vec4(-.08, .15, .74, .32); break; }
  case 78: {                                      // bat
    vec2 q = m; float top = .3 + .34*q.x - .5*q.x*q.x + .2*exp(-pow((q.x - .52)*7., 2.)), low = -.3 + .5*q.x*q.x*.6 + .2*abs(sin(q.x*PI/.32)); float d = max(max(u.y - top, low - u.y)*.7, q.x - .95); syShape(d, a);
    was = syCol; syFill(min(sySeg(m, vec2(.52, .46), vec2(.32, -.28)), sySeg(m, vec2(.52, .46), vec2(.64, -.18))) - syLw*.7, syInk); syClip(was, d);
    syShape(max(dot(m - vec2(.17, .68), vec2(.9, .43)), max(dot(m - vec2(.17, .68), vec2(-.85, .53)), .3 - u.y)), b); syShape(min(length(u - vec2(0., .3)) - .21, syOval(u + vec2(0., .14), vec2(.17, .38))), b);
    syFill(length(m - vec2(.085, .32)) - .045, c); syFill(max(abs(m.x - .06) - .025 + .4*(.17 - u.y), abs(u.y - .15) - .05), SY_PAPER); break; }
  default: {                                      // spider in a web
    float t = mod(atan(u.y, u.x), TAU/8.) - TAU/16., l = r*cos(t)/cos(TAU/16.); syFill(max(min(abs(fract(l*3.6) - .5)/3.6, r*(TAU/16. - abs(t))) - syLw*.45, l - .97), mix(syInk, a, .25));
    for(int i = 0; i < 4; i++){ float y = .2 - .17*float(i), z = i < 2 ? 1. : -1.; vec2 e = vec2(.4 + .06*float(i == 1 || i == 2 ? 1 : 0), y + .24*z), f = vec2(.66, y + (i == 0 ? .52 : i == 1 ? .06 : i == 2 ? -.12 : -.5)); syFill(min(sySeg(m, vec2(.1, y*.5 + .06), e), sySeg(m, e, f)) - syLw*1.7, syInk); }
    syShape(syOval(u + vec2(0., .22), vec2(.3, .36)), b); syShape(length(u - vec2(0., .22)) - .19, a); syFill(length(m - vec2(.07, .27)) - .04, SY_PAPER);
    syFill(max(m.x - .035 - .55*abs(u.y + .22), abs(u.y + .22) - .17), c); }
  }
}
// lid: 1 open to 0 shut; look: where the iris sits, -1 to 1
void syDraw(int k, vec2 u, vec3 a, vec3 b, vec3 c, float lid, vec2 look){
  if(k < 24) syParts(k, u, a, b, c); else if(k < 64) syMore(k, u, a, b, c); else syOccult(k, u, a, b, c);
  if(syEye.z <= 0.) return;
  vec2 q = u - syEye.xy; float A = syEye.z, B = syEye.w, d = syLens(q, A, max(B*lid, B*.06));
  syFill(d, SY_PAPER); vec4 was = syCol; vec2 o = q - look*vec2(.3*A, .15*B); float r = length(o);
  syFill(r - B*.78, syIris); syLine(r - B*.78, syLw*.6); syFill(r - B*.38, syInk); syFill(length(o - vec2(-.25, .28)*B) - B*.16, vec3(1.));
  syClip(was, d); syLine(d, syLw);
}
`;
