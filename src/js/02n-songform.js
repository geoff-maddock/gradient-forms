/* Sound creature: a body that grows out of the last few seconds of sound, after the "audio life forms" that
   animators build by feeding field recordings of birds into particle simulations.
   Every strand listens to one band of pitch. How far along a strand you are is how long ago you are listening to, so
   a chirp starts as a bulge at the root and runs out to the tip, and dust born during a loud moment flies off while the
   dust of a quiet one never shows. Nothing is stored between frames: the shape is a function of the sound's history
   (uSong, 08a1-song.js), so scrubbing and exports draw exactly what was heard.
   With no sound playing, a made-up song that repeats with the loop stands in.
   mesh: solid strips with depth and light (09f1-solids.js). points: the dust and haze round them (09f-points.js). */
const HITS = 32;                         // the most hits a form is told about (songHit, 08a1-song.js)
const HIT_SLOTS = 48;                    // and the places they take turns in, so particles can stay with their hit (hitSlots)
const SONG_LIB = `
uniform sampler2D uSong;                // pitch across, time down (wraps): r how loud that band was, g how loud everything was, b how high the pitch was, a the band again, smoothed
uniform float uSongNow, uSongRate;      // where now is in it, and how much of it a second covers
uniform float uLoopSec;
vec4 songAt(float band, float ago){ return textureLod(uSong, vec2(mix(.016, .984, clamp(band, 0., 1.)), uSongNow - ago*uSongRate), 0.); }
// how worked up a band is: jumps with a call, then takes a second or two to let go
float songSwell(float band){
  float m = 0.; for(int i = 0; i < 6; i++){ float a = .02 + .06*float(i*i); m = max(m, songAt(band, a).r*exp(-a*1.1)); }
  return m;
}
`;
// the finished picture of a form made of strips and dust that listens to the song (this one and 02o-totem.js): controls offset, haze and glow
const SOLID_IMAGE = `
#ifndef GROUND
#define GROUND(p, c) c        // a form can paint something behind itself
#endif
// a wide smooth blur of the body and its dust, from one of its smaller copies
vec3 soft(vec2 p, float lod){
  vec2 uv = ((p*uZoom - uShift)*uRes.y/uRes + 1.)*.5, e = exp2(lod)/uRes; vec3 c = vec3(0.);
  for(int i = 0; i < 9; i++){ vec2 o = vec2(i % 3, i/3) - 1.; c += textureLod(uPts, uv + o*e*.8, lod).rgb*(o.x == 0. ? 2. : 1.)*(o.y == 0. ? 2. : 1.); }
  return c/16.;
}
// the picture: the ground, a breath of light behind the body when it is loud, then the body, its dust and the glow of both
vec3 image(vec2 p){
  vec4 a = textureLod(uPts, ((p*uZoom - uShift)*uRes.y/uRes + 1.)*.5, 0.); float all = songAt(.5, .05).g + .6*songAt(.5, .3).g;
  vec4 c = vec4(GROUND(p, background(gl_FragCoord.xy/uRes)), 1.);
  c.rgb += pal(u_offset + .3)*u_haze*.16*(.35 + all)*exp(-dot(p, p)*1.6)*(1. - a.a);
  float l = log2(max(uRes.y, 64.)/1080.); vec3 g = vec3(0.);
  if(u_glow > .001){ g = soft(p, max(l + 3., 0.))*.2 + soft(p, max(l + 5., 0.))*.3 + soft(p, max(l + 6.6, 0.))*.5; g *= u_glow*(.35 + .5*all)*(1. - .92*a.a); }
  vec3 x = a.rgb + g; x /= 1. + max(0., max(x.r, max(x.g, x.b)) - .8)*.6;
  c = vec4(c.rgb*(1. - a.a) + x, 1. - a.a);
  return bgDone(c);
}
`;
const SONG_ROWS = 96, SONG_COLS = 13;
SCENES.songform = {
  name:'Sound creature', kind:'2d', group:'forms', bg:true, song:true,
  params:[
    ['body','Body: burst · orchid · wreath · rope · tail',0,4,1,0,I], ['strands','Strands',12,400,1,150,I], ['reach','Reach',.2,3,.01,1.7], ['rest','Size when quiet',0,1,.01,.28],
    ['width','Strand width',.002,.12,.001,.02], ['petal','Threads → petals',0,1,.01,.7], ['mixed','Threads among the petals',0,1,.01,.4], ['bulb','Beads at the tips',0,2,.01,.5], ['curl','Curl',-3,3,.01,.9], ['coil','Coils',0,1,.01,.15], ['coilTurns','Turns in a coil',1,12,.1,4], ['wild','Uneven',0,1,.01,.45],
    ['fold','Petals round (orchid)',3,16,1,6,I], ['core','Core size',0,.6,.005,.16], ['spikes','Core bristles with sound',0,2,.01,.8],
    ['travel','Seconds for a sound to reach the tip',.1,6,.05,1.4], ['swell','Sound swells the strands',0,4,.01,1.4], ['whip','Sound bends the strands',0,1,.01,.3], ['listen','Use the sound that is playing',0,1,1,1,B],
    ['call','Made-up song: chirps · trill · warble · whistle · knocks · chorus',0,5,1,0,I], ['calls','Calls / loop',1,16,1,5,I], ['tune','Tune number',0,99,1,3,I],
    ['dust','Dust (thousands)',0,300,1,70,I], ['dustSize','Dust size',.5,6,.05,1.8], ['throw','How far dust flies',0,3,.01,1.2], ['stir','Dust stirred by the air',0,2,.01,.7], ['drift','Dust falls or rises',-1,1,.01,.12], ['focus','Blur near and far dust',0,1,.01,.5], ['haze','Haze',0,1,.01,.35],
    ['scale','Size',.3,2,.01,.82], ['yaw','Turn angle',-3.142,3.142,.01,.3], ['tilt','Tilt',-1.571,1.571,.01,.25], ['persp','Perspective',0,1,.01,.45], ['turns','Turns / loop',-3,3,1,0,I], ['sway','Sway',0,1,.01,.35], ['swayCycles','Sway cycles / loop',1,6,1,1,I],
    ['colSpan','Colour span (palette)',0,3,.01,.8], ['along','Colour by pitch → along the strand',0,1,.01,.45], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-6,6,1,0,I],
    ['gloss','Gloss',0,2,.01,.8], ['shadow','Shadows and dark creases',0,1,.01,.85], ['lens','Blur what is far from the front',0,1,.01,.25], ['glow','Glow',0,2,.01,.5], ['sheen','Sheen of another colour',0,1.5,.01,.6], ['veins','Veins and bars',0,1,.01,.35], ['skin','Speckles and fine skin',0,1,.01,.5], ['shade','Dark inside',0,1,.01,.45], ['heat','Sound lights up',0,3,.01,.5], ['bright','Dust brightness',0,3,.01,1],
  ],
  groups:{body:'Shape', strands:'Shape', reach:'Shape', rest:'Shape', width:'Shape', petal:'Shape', mixed:'Shape', bulb:'Shape', curl:'Shape', coil:'Shape', coilTurns:'Shape', wild:'Shape', fold:'Shape', core:'Shape', spikes:'Sound',
    travel:'Sound', swell:'Sound', whip:'Sound', listen:'Sound', call:'Sound', calls:'Sound', tune:'Sound', dust:'Dust', dustSize:'Dust', throw:'Dust', stir:'Dust', drift:'Dust', focus:'Dust', haze:'Dust', bright:'Dust',
    scale:'Layout', yaw:'Layout', tilt:'Layout', persp:'Layout', turns:'Animation', sway:'Animation', swayCycles:'Animation', flow:'Animation',
    colSpan:'Colour & shading', along:'Colour & shading', offset:'Colour & shading', gloss:'Colour & shading', shadow:'Colour & shading', lens:'Colour & shading', glow:'Colour & shading', skin:'Colour & shading', sheen:'Colour & shading', veins:'Colour & shading', shade:'Colour & shading', heat:'Colour & shading'},
  // the core takes the first 8 strips, a slice of a ball each
  mesh: {rows: SONG_ROWS, cols: SONG_COLS, count: p => 8 + Math.round(+p.strands)},
  points: {keys: ['strands', 'dust', 'listen', 'call', 'calls', 'tune'], cpu: ['dust', 'listen', 'call', 'calls', 'tune'], count: p => [+p.dust*1000 + 1200, 1]},
  glsl: SONG_LIB + `
#define PT_MAX (90.*uRes.y/1080.)
#ifdef POINTS_VS
struct Strand { vec3 o, d, n; float band, swell, len, h, when, petal; };
float hs(int i, int k){ return ptHash(i, k); }
// where strand i leaves the body, which way it goes, the pitch it listens to and how long it is just now
Strand strand(int i, float N){
  Strand S; float fi = float(i), h1 = hs(i, 1), h2 = hs(i, 2), h3 = hs(i, 3), h4 = hs(i, 4); int body = int(u_body + .5);
  S.h = h1; S.when = -1.; S.o = vec3(0.); S.petal = u_petal*(hs(i, 6) < u_mixed ? .06 : 1.);
  if(body == 1){                                                     // orchid: rings of petals facing out of the picture, the inner ones standing up
    float n = floor(u_fold + .5), ring = floor(fi/n), R = max(1., ceil(N/n) - 1.), k = ring/R, a = TAU*(mod(fi, n) + .5*mod(ring, 2.))/n + k*u_wild*2. + (h1 - .5)*u_wild*.25, up = mix(-.15, 1.35, k);
    S.d = vec3(cos(a)*cos(up), sin(a)*cos(up), sin(up)); S.n = vec3(-cos(a)*sin(up), -sin(a)*sin(up), cos(up)); S.band = mix(.12, .95, k) + (h2 - .5)*.1; S.len = mix(1., .42, k);
  } else if(body == 2){                                              // wreath: the last seconds of sound laid round a circle, high notes nearer you
    float k = (fi + .5)/N, a = TAU*(.25 - k), ago = k*min(uSongRate > 0. ? .98/uSongRate : 1., 10.); vec4 s = songAt(.5, ago);
    vec3 r = vec3(cos(a), sin(a), 0.); float p = (s.b*2. - 1.)*.9 + (h2 - .5)*(.3 + 2.*u_wild);
    S.d = r*cos(p) + vec3(0., 0., sin(p)); S.n = -r*sin(p) + vec3(0., 0., cos(p)); S.o = r*.38; S.band = s.b; S.when = ago; S.len = .62;
  } else if(body == 4){                                              // tail: a fan opening upwards from one point
    float k = (fi + .5)/N*2. - 1., a = PI*.5 - k*1.35, z = (h2 - .5)*(.25 + u_wild);
    S.d = normalize(vec3(cos(a), sin(a), z)); S.n = vec3(0., 0., 1.); S.o = vec3(0., -.55, 0.); S.band = clamp(1. - abs(k) + (h3 - .5)*.2, 0., 1.); S.len = 1.15*mix(1., .72, abs(k))*mix(1., .55 + .45*h1, u_wild);
  } else {                                                           // burst: evenly over a ball
    float y = 1. - 2.*(fi + .5)/N, a = fi*2.39996323 + h1*u_wild*2., r = sqrt(max(0., 1. - y*y));
    S.d = normalize(vec3(cos(a)*r, y, sin(a)*r) + (vec3(h2, h3, h4) - .5)*u_wild*.7);
    vec3 up = abs(S.d.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.); S.n = normalize(cross(S.d, up)*cos(h4*TAU*u_wild) + cross(S.d, cross(S.d, up))*sin(h4*TAU*u_wild) + 1e-4);
    S.band = clamp(S.d.y*.42 + .5 + (h2 - .5)*.35, 0., 1.); S.len = mix(1., .45 + .75*h3, u_wild);
  }
  S.swell = S.when < 0. ? songSwell(S.band) : songAt(.5, S.when).g;
  S.len *= mix(1.2, 1., S.petal/max(u_petal, .001))*u_reach*(u_rest + (1. - u_rest)*S.swell);
  return S;
}
// what the strand holds at s: the sound that long ago, smoothed for petals and ropes, which can't bend as fast as a trill (a wreath's strand is one moment, low notes to high)
float heardAt(Strand S, float s){
  if(S.when >= 0.) return songAt(s, S.when).r;
  float a = .02 + s*u_travel, k = u_body > 2.5 && u_body < 3.5 ? 1. : .6 + .4*S.petal; vec4 v = songAt(S.band, a);
  return mix((songAt(S.band, a - .015).r + v.r + songAt(S.band, a + .02).r)/3., v.a, k);
}
// the middle of strand S, s of the way along (0 the root, 1 the tip)
vec3 middle(Strand S, int i, float N, float s, float heard){
  float sw = u_sway*sin(T*floor(u_swayCycles + .5) + S.h*TAU - s*2.2), ct = s*u_coilTurns*TAU + S.h*TAU;
  if(u_body > 2.5 && u_body < 3.5){                                  // rope: the strands run along one bending spine, wound round each other; a call swells the rope as it passes
    float x = (s*2. - 1.)*1.25*u_reach, a = TAU*float(i)/N + s*u_curl*9. + T*floor(u_swayCycles + .5), quiet = smoothstep(0., .12, s)*smoothstep(1., .75, s);
    float r = (.05 + u_core*.6)*(.35 + .9*u_rest) + (.05 + u_swell*.16)*heard; r *= quiet*(1. + u_wild*(S.h - .5)*1.2);
    vec3 c = vec3(x, .2*u_sway*sin(x*2.1 + T*floor(u_swayCycles + .5)) + .12*sin(x*1.3 + 1.), .2*sin(x*1.7));
    return c + r*vec3(0., cos(a), sin(a)) + u_coil*.12*quiet*vec3(cos(ct), sin(ct), cos(ct*1.3));
  }
  float c = u_curl*mix(1., .3 + 1.4*S.h, u_wild) + sw*1.1 + u_whip*(heard - .25)*1.6*(1. - .6*S.petal); c = abs(c) < .001 ? .001 : c;
  vec3 b = cross(S.d, S.n);
  vec3 p = S.o + S.d*u_core*.8*(u_body > 1.5 ? .2 : 1.) + S.len*(S.d*sin(c*s) + S.n*(1. - cos(c*s)))/c;              // an arc, so it bends without stretching
  p += b*S.len*(u_whip*.28*(1. - .75*S.petal)*sin(s*5. - S.h*9.)*heard + sw*.18)*s;
  return p + u_coil*.16*S.len*smoothstep(0., .3, s)*(1. + heard)*(S.n*cos(ct) + b*sin(ct));
}
vec3 toView(vec3 X){
  X *= u_scale; X.xz = rot(u_yaw + T*floor(u_turns + .5) + u_sway*.25*sin(T*floor(u_swayCycles + .5)))*X.xz; X.yz = rot(u_tilt)*X.yz; return X;
}
vec3 dirView(vec3 X){ return toView(X)/u_scale; }
vec3 project(vec3 X){ float k = 1./max(.3, 1. - X.z*u_persp*.5); return vec3(X.xy*k, X.z*k); }
#endif
float meshSize(){ return (1.2*u_reach + .55)*u_scale; }
#ifdef MESH_VS
centroid out vec3 vN, vP, vBase, vEdge, vK; centroid out vec4 vM;
// half the width and half the thickness of strand S at s, with sound h there; bl: its bead, which takes up the last tip of it
vec2 girth(Strand S, float s, float h, float bl, float tip){
  float thread = mix(1., .22, smoothstep(0., 1., s))*(1. + .5*exp(-s*14.))*(1. - smoothstep(.92, 1., s)*step(tip, .001)), leaf = 3.4*pow(max(sin(PI*pow(s, .75)), 0.), .8) + .15*(1. - s);
  float w = u_width*mix(thread, leaf, S.petal)*(1. + u_swell*h*(1. - .8*S.petal))*mix(1., .5 + S.h, u_wild)*smoothstep(0., .12, S.len), hgt = w*mix(1., .08, sqrt(S.petal));
  if(tip > .001 && s > 1. - tip - .001){ float q = clamp((s - 1. + tip)/tip, 0., 1.), r = bl*sqrt(max(0., 1. - pow(q*2. - 1., 2.))); w = max(w*(1. - q), r); hgt = max(hgt*(1. - q), r); }
  return vec2(w, hgt);
}
vec3 meshAt(int id, vec2 uv, float count){
  float N = count - 8.;
  if(id < 8){                                                        // the core: a ball that bristles where it is loud
    float a = (float(id) + uv.y)/8.*TAU, e = (uv.x - .5)*PI; vec3 d = vec3(cos(a)*cos(e), sin(e), sin(a)*cos(e)), w = d*7. + vec3(cos(T), sin(T), 0.)*.6;
    float n = vnoise3(w), hd = songAt(d.y*.42 + .5, .03).r, all = songAt(.5, .03).g, r = u_core*(.8 + .25*all + .3*(n - .5) + u_spikes*hd*.75*pow(abs(vnoise3(d*13. + 4.)*2. - 1.), 1.5));
    if(u_body > 1.5) r *= u_body > 3.5 ? .55 : 0.;
    vec3 P = toView(d*r + (u_body > 3.5 ? vec3(0., -.55, 0.) : vec3(0.)));
    vN = dirView(normalize(d + .5*(vec3(vnoise3(w + 9.), n, vnoise3(w + 17.)) - .5))); vP = gMeshAt = P; vM = vec4(.6, hd + .3*all, 0., 1.); vK = vec3(uv.x*3., float(id), 0.);
    vBase = pal(u_offset + .05 + n*.25 + uPhase*floor(u_flow + .5)); vEdge = pal(u_offset + .5 + uPhase*floor(u_flow + .5)); return project(P);
  }
  int i = id - 8; Strand S = strand(i, N); float bl = u_width*(1.1 + S.h)*u_bulb*(.7 + .8*S.swell), tip = clamp(2.*bl/max(S.len, .02), 0., .45);
  bool rope = u_body > 2.5 && u_body < 3.5; if(rope) tip = 0.;
  float cut = 1. - tip, s = tip < .001 ? uv.x : uv.x < .8 ? uv.x/.8*cut : mix(cut, 1., .5 - .5*cos(PI*(uv.x - .8)/.2)), e = .012;     // the last rows round off the bead
  float h0 = heardAt(S, s), h1 = heardAt(S, min(1., s + e)); vec3 m0 = middle(S, i, N, s, h0), m1 = middle(S, i, N, s + e, h1), run = m1 - m0, t = normalize(run + 1e-6);
  vec3 n = S.n - t*dot(S.n, t); n = normalize(n + 1e-5); vec3 b = cross(t, n);
  float tw = S.petal*u_wild*(S.h - .5)*2.5*s; vec3 n2 = n*cos(tw) + b*sin(tw); b = b*cos(tw) - n*sin(tw); n = n2;
  vec2 g = girth(S, s, h0, bl, tip), g1 = girth(S, s < 1. - e ? s + e : s - e, s < 1. - e ? h1 : h0, bl, tip); float slope = 0.;
  float a = uv.y*TAU, ca = cos(a), sa = sin(a), w = g.x, hgt = g.y;
  slope = clamp(dot((g1 - g)*(s < 1. - e ? 1. : -1.), vec2(ca*ca, sa*sa))/max(length(run), 1e-4), -6., 6.);
  if(uv.x > .999){ w = hgt = 0.; slope = -6.; }
  float fr = S.petal*w*smoothstep(.25, .8, s), wave = sin(s*(17. + 9.*S.h) + S.h*40. + (ca > 0. ? 0. : 2.)), cup = S.petal*.35*w*ca*ca + .13*fr*wave*ca*ca*ca*ca;    // a petal is hollow, and its rim waves
  vec3 P = m0 + b*ca*w + n*(sa*hgt + cup), nn = normalize(b*(ca*max(hgt, 1e-5) - sa*ca*(.7*S.petal*w + .52*fr*wave*ca*ca)) + n*sa*max(w, 1e-5)); nn = normalize(nn - t*slope);
  P = toView(P); vN = dirView(nn); vP = gMeshAt = P; vM = vec4(s, h0, ca, 1. - S.petal*smoothstep(1., .9, s/max(cut, .01))); vK = vec3(s*S.len/max(u_width, .002), S.h*50., sa);
  float x = u_offset + uPhase*floor(u_flow + .5) + (S.h - .5)*.1*u_wild;
  vBase = pal(x + u_colSpan*mix(S.band, s, u_along)); vEdge = pal(x + .42 + u_colSpan*.5*s);
  return project(P);
}
#endif
#ifdef MESH_FS
centroid in vec3 vN, vP, vBase, vEdge, vK; centroid in vec4 vM;
// the room the body hangs in, for reflections: a wide soft window above, a strip light behind, and dark elsewhere
vec3 room(vec3 r, float rough){
  float top = smoothstep(.45 - rough, .62 + rough, dot(r, normalize(vec3(-.45, .8, .35))))*smoothstep(-.02 - rough, .05 + rough, abs(r.x + .28) - .02), strip = smoothstep(.16 + rough*.6, .03, abs(r.x - .72))*smoothstep(-.7, -.2, r.y)*smoothstep(1., .4, r.y);
  return vec3(1., .97, .92)*top*1.5 + mix(vec3(.7, .85, 1.), vEdge, .35)*strip*1.1 + .05*(1. + r.y);
}
void meshCut(){}
vec4 meshShade(){
  vec3 V = normalize(vec3(-vP.xy*u_persp*.5, 1.)), N = normalize(vN); float thin = 1. - vM.w, s = vM.x, edge = abs(vM.z);
  N = normalize(N - V*min(dot(N, V), 0.)*1.02);                                                                                    // an edge seen side on, never from behind
  // the skin: ribs run the length of a petal and bars cross it, as on a feather; pores and speckles everywhere, finer than the strips
  vec3 k = vec3(vK.x*.9, vM.z*4., vK.z*1.5) + vK.y; float px = length(fwidth(k)), fine = u_skin*smoothstep(1.1, .25, px);
  float lump = vnoise3(k*1.7), pore = vnoise3(k*5.1 + 7.), spot = smoothstep(.60, .72, vnoise3(vec3(k.x*.55, k.yz*.8) + 3.));
  float rib = (sin(vM.z*(20. + 6.*sin(s*3.)) + 2.5*sin(s*5.)*vM.z) + .7*sin(vM.z*57. - sign(vM.z)*s*26. + lump*3.))*thin*smoothstep(0., .25, s)*smoothstep(1., .85, edge), bar = smoothstep(-.6, .9, sin(s*34. - edge*5. + 3.*vM.y))*2. - 1., mid = thin*exp(-edge*edge*260.);
  vec3 bump = vec3(rib*.2*u_veins, 0., 0.);
  N = normalize(N + bump + fine*.3*(vec3(lump, pore, vnoise3(k*2.3 + 19.)) - .5));
  vec3 base = pow(max(vBase, .004), vec3(2.5)), rim2 = pow(max(vEdge, .004), vec3(2.4));                                            // lit as light adds up, not as the screen shows it
  base = max(mix(vec3(dot(base, vec3(.3, .55, .15))), base, 1.3), 0.);
  base *= mix(1., .5 + .5*bar, u_veins*(.3 + .7*thin)*smoothstep(.1, .3, s))*(1. - .38*u_veins*max(rib, 0.) - .35*u_veins*mid);
  base = mix(base, mix(rim2, base*.25, .35), spot*fine*(.35 + .4*thin)*smoothstep(.95, .5, s)); base *= 1. + fine*(pore - .5)*.5;
  float nv = clamp(dot(N, V), 0., 1.), fres = pow(1. - nv, 5.);
  base = mix(base, rim2, u_sheen*.6*clamp(pow(1. - nv, 2.5) + .6*thin*smoothstep(.6, 1., edge), 0., 1.));
  vec2 sun = mix(vec2(1., .02), sunlight(vP, N, meshSize()), u_shadow); float nl = dot(N, SUN), deep = mix(1., smoothstep(-.1, .45, s)*.85 + .15, u_shade)*mix(1., .35 + .65*smoothstep(-.9, .5, vP.z), u_shade);
  vec3 soak = pow(max(vBase, .02), vec3(1.2));                                                                                     // light soaks in and comes out warmer, and through a petal from behind
  vec3 o = base*vec3(4.3, 3.8, 3.2)*max(nl, 0.)*sun.x + base*soak*.8*max(0., (nl + .4)/1.4 - max(nl, 0.))*mix(.35, 1., sun.x);
  o += base*soak*2.6*(.12 + .88*thin)*max(0., .25 - nl)*exp(-sun.y*mix(26., 9., thin)/max(u_scale, .1));
  o += base*mix(vec3(.12, .11, .15) + .15*rim2, vec3(.62, .72, .9), .5 + .5*N.y)*.24*deep;
  float back = max(0., dot(N, normalize(vec3(.72, .1, -.62)))); o += mix(rim2, vec3(.6, .8, 1.), .25)*(back*back*1.1 + pow(1. - nv, 3.)*.1)*deep;
  // gloss: the window and the strip light, mirrored, and a tight glint of the lamp itself
  float rough = .34 - .13*u_gloss + .25*fine*(pore - .4), f = .045 + .955*fres; vec3 R = reflect(-V, N), H = normalize(SUN + V); float hot = pow(max(dot(N, H), 0.), mix(60., 420., clamp(u_gloss*.6, 0., 1.)));
  o += u_gloss*(room(R, clamp(rough, .04, .6))*(f*2.4 + .05) + hot*sun.x*3.)*mix(1., deep, .7)*mix(.2, 1., sun.x);
  o += u_heat*vM.y*vM.y*(base*1.5 + rim2*.5);
  o *= mix(1., deep, .35);
  float top = max(o.r, max(o.g, o.b)); o = mix(o/(1. + o*.36), o/(1. + top*.36), .75);                                              // bright parts ease off but keep their colour
  return vec4(pow(o*1.1, vec3(1./2.2)), 1.);
}
#endif
#ifdef POINTS_VS
#ifndef MESH_VS
bool pointAt(int id, out vec2 q, out float size, out vec4 col){
  float N = floor(u_strands + .5), h1 = ptHash(id, 1), h2 = ptHash(id, 2), h3 = ptHash(id, 3), h4 = ptHash(id, 4), h5 = ptHash(id, 5); bool fog = id < 1200;
  if(fog && u_haze < .005) return false;
  int i = int(h1*N);
  // a grain lives a whole share of the loop and ages in real seconds, so the moment it was born stays the same while it flies
  float lives = max(1., floor(uLoopSec/(fog ? 4. : 2.4) + .5)), life = uLoopSec/lives, u = fract(uPhase*lives + h2), age = u*life;
  Strand S = strand(i, N); float born = S.when < 0. ? songAt(S.band, age + .03).r : S.swell, any = songAt(.5, age + .03).g;
  float loud = fog ? any*any : pow(max(born, .12*any), 1.3);
  float a = smoothstep(0., .04, u)*pow(1. - u, fog ? 1. : 1.6)*loud; if(a < .003) return false;
  bool rope = u_body > 2.5 && u_body < 3.5; float s0 = rope ? h3 : h3*h3*.8;
  vec3 p = middle(S, i, N, s0, born), j = normalize(vec3(h3, h4, h5) - .5 + 1e-4), d = rope ? j : normalize(S.d + j*(fog ? 1.2 : .55));
  float far = u_throw*(fog ? .3 : .3 + 1.1*h4*h4)*(.35 + born)*(1. - exp(-age*2.2));
  p += d*far; p.y += u_drift*age*age*.12;
  vec3 w = p*2.3 + vec3(0., h5*.4, 0.); float g = u_stir*.22*(1. - exp(-age));                                         // carried round by slow eddies: sines crossed so they swirl rather than bunch up
  p += g*vec3(sin(w.y*1.7 + 1.) + sin(w.z*2.9 + age), sin(w.z*1.9 + 2.) + sin(w.x*3.1 - age), sin(w.x*1.6 + 4.) + sin(w.y*2.7 + age));
  vec3 X = toView(p), Y = project(X); q = Y.xy; gPtZ = X.z;
  float k = Y.z/(abs(X.z) < 1e-4 ? 1e-4 : X.z), blur = u_focus*abs(X.z - .25)*7.*u_dustSize;
  size = (fog ? 85. : u_dustSize*(.55 + h5*h5*h5*h5*2.6))*k; float full = size; if(!fog){ size += blur*k; a *= max(full*full/(size*size), .03); }
  a *= fog ? .1*u_haze : 2.1*u_bright;
  vec3 c = pal(u_offset + uPhase*floor(u_flow + .5) + (fog ? .3 : .12*h4) + u_colSpan*mix(S.band, .3 + .7*u, u_along));
  col = vec4(fog ? c : c*(1.25 + .6*born) + .12*born, a); return true;
}
#endif
#endif
#ifndef POINTS_VS
#ifndef MESH_FS
` + SOLID_IMAGE + `#endif
#endif
`
};
