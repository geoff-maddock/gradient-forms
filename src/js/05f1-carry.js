/* Three more well-known datamoshes, beside Datamosh (05f-mosh.js), which looks for each block of the new picture in the old
   one and so finds nothing once the two are different pictures. These measure how the picture below moved between two of its
   frames (uWas → NOW, one Lucas-Kanade step per block) and push what is on show (uPrev) along by that, whole pixels at a
   time so it stays sharp.
   Cut: at a cut the video's key frame goes missing, so the new shot's movement is applied to the picture that was there.
   Bloom: one frame of movement is repeated over and over, so the picture keeps going the way it was heading and bursts open.
   Smear: only what moves loses its key frames, so it wipes its colours over what stands still. */
const MOSH_LIB = `const vec3 LUMA = vec3(.299, .587, .114);
vec2 fold(vec2 px){ return 1. - abs(1. - mod(px/uRes, 2.)); }
float lumNow(vec2 px){ return dot(texture(NOW, fold(px)).rgb, LUMA); }
float lumWas(vec2 px){ return dot(texture(uWas, fold(px)).rgb, LUMA); }
// how far the picture round c moved since its last frame, in pixels; nothing where it is flat
vec2 moved(vec2 c, float z){
  float g = max(1.5, z*.1); vec3 A = vec3(0.); vec2 b = vec2(0.), D = vec2(0.); float S = 0., tiny = 3e-5*pow(1080./uRes.y, 2.);
  for(int j = 0; j < 9; j++){
    vec2 q = c + (vec2(float(j%3), float(j/3)) - 1.)*z*.42;
    vec2 d = vec2(lumNow(q + vec2(g, 0.)) - lumNow(q - vec2(g, 0.)), lumNow(q + vec2(0., g)) - lumNow(q - vec2(0., g)))/(2.*g);
    float t = lumNow(q) - lumWas(q); A += vec3(d.x*d.x, d.x*d.y, d.y*d.y); b -= d*t; D += d; S += t;
  }
  A -= vec3(D.x*D.x, D.x*D.y, D.y*D.y)/9.; b += D*S/9.;   // a block that only gets lighter or darker has not moved
  A.xz += tiny; float det = A.x*A.z - A.y*A.y; vec2 v = vec2(A.z*b.x - A.y*b.y, A.x*b.y - A.y*b.x)/det;
  return v*min(1., z*1.5/max(length(v), 1e-4));
}
// rounded up or down by chance, but the same way everywhere this frame, so blocks that move together stay together
vec3 carried(vec2 px, vec2 v){ return texture(uPrev, fold(px - floor(v + hash33(vec3(floor(fract(uTime*.137)*9973.))).xy))).rgb; }
`;
Object.assign(SCENES, {
fxCarry: {
  name:'Datamosh cut', kind:'fx', section:'fx', feedback:true, below:true, kicks:true,
  params:[
    ['when','Starts: always → new look → beat',0,2,1,1,I], ['hold','Old picture lasts (seconds)',.2,12,.1,4], ['heal','Comes back block by block',0,1,.01,.7],
    ['block','Block size (pixels at 1080p)',4,96,4,20,I], ['push','Strength of the movement',0,6,.05,1.6], ['smooth','Blocks → smooth',0,1,.01,0],
    ['leak','New outlines burn in',0,1,.01,.25], ['fall','Drips down',0,1,.01,0], ['mix','Mix',0,1,.01,1],
  ],
  glsl: `
uniform sampler2D uPrev, uWas;
uniform float uFbDt, uLookAge, uLoopSec, uKickN, uKickAge;
#define NOW uSrc
${MOSH_LIB}vec3 image(vec2 p){
  vec2 px = srcST(p)*uRes; vec3 s = src(p); if(u_mix <= 0. || uFbDt <= 0.) return s;
  float unit = uRes.y/1080., z = max(2., floor(u_block*unit + .5)); vec2 b = floor(px/z), mid = (b + .5)*z;
  float own = hash12(b + 17.3), left;   // left: is this block still going without its key frame
  if(u_when < .5){ float N = max(1., floor(uLoopSec/u_hold + .5)); left = fract(uPhase*N + own*u_heal)*uLoopSec/N - uFbDt; }
  else { float age = u_when < 1.5 ? uLookAge : uKickN < 0. ? fract(uPhase*4.)*uLoopSec/4. : uKickAge; left = u_hold*mix(1., .2 + .8*own, u_heal) - age; }
  if(left <= 0.) return s;
  vec2 v = uLookAge <= 0. ? vec2(0.) : moved(u_smooth > hash12(b + 3.1) ? px : mid, z);   // the jump of the cut itself is no movement
  v = v*u_push + vec2(0., -1.)*u_fall*uFbDt*uRes.y*.35*own*own;
  vec3 o = carried(px, v);
  if(u_leak > 0.){   // only the edges the old picture hasn't got yet, and only their light
    float e = 2.*max(1., unit), n = lumNow(px)*4., w = dot(o, LUMA)*4.;
    for(int i = 0; i < 4; i++){ vec2 d = i == 0 ? vec2(e, 0.) : i == 1 ? vec2(-e, 0.) : i == 2 ? vec2(0., e) : vec2(0., -e); n -= lumNow(px + d); w -= dot(texture(uPrev, fold(px + d)).rgb, LUMA); }
    float add = abs(n) > abs(w) ? n - w : 0.; o = clamp(o + (abs(add) > .12 ? add*.25*u_leak : 0.), 0., 1.);
  }
  return mix(s, o, u_mix);
}`
},
fxBloom: {
  name:'Datamosh bloom', kind:'fx', section:'fx', feedback:true, below:'stuck', kicks:true,
  params:[
    ['when','Starts: times a loop → new look → beat',0,2,1,0,I], ['cuts','Times a loop',1,16,1,3,I], ['hold','Lasts (seconds)',.2,8,.1,1.8], ['heal','Comes back block by block',0,1,.01,.6],
    ['block','Block size (pixels at 1080p)',4,96,4,16,I], ['push','Strength of the movement',0,8,.05,2.5], ['grow','Speeds up',0,1,.01,.3],
    ['burst','Bursts outwards',-1,1,.01,.15], ['mix','Mix',0,1,.01,1],
  ],
  glsl: `
uniform sampler2D uPrev, uWas, uThen;
uniform float uFbDt, uStuck, uStuckDt;
#define NOW uThen
${MOSH_LIB}
vec3 image(vec2 p){
  vec2 px = srcST(p)*uRes; vec3 s = src(p); if(u_mix <= 0. || uFbDt <= 0. || uStuck <= 0.) return s;
  float z = max(2., floor(u_block*uRes.y/1080. + .5)); vec2 b = floor(px/z), mid = (b + .5)*z;
  if(uStuck > u_hold*mix(1., .3 + .7*hash12(b + 17.3), u_heal)) return s;
  vec2 v = moved(mid, z)/max(uStuckDt, .004)*u_push + (mid - .5*uRes)*u_burst*1.5;   // pixels a second, the same every frame
  return mix(s, carried(px, v*uFbDt*(1. + u_grow*uStuck*2.)), u_mix);
}`
},
fxSmear: {
  name:'Datamosh smear', kind:'fx', section:'fx', feedback:true, below:true,
  params:[
    ['least','Movement it takes (pixels a second at 1080p)',0,600,5,60], ['hang','Smears last (seconds)',.1,12,.1,2.5], ['still','What stands still clears faster',0,1,.01,.5],
    ['block','Block size (pixels at 1080p)',4,96,4,16,I], ['push','Strength of the movement',-4,6,.05,1.5], ['lost','Blocks with a wrong movement',0,1,.01,.1], ['mix','Mix',0,1,.01,1],
  ],
  glsl: `
uniform sampler2D uPrev, uWas;
uniform float uFbDt, uLookAge;
#define NOW uSrc
${MOSH_LIB}
vec3 image(vec2 p){
  vec2 px = srcST(p)*uRes; vec3 s = src(p); if(u_mix <= 0. || uFbDt <= 0. || uLookAge <= 0.) return s;
  float unit = uRes.y/1080., z = max(2., floor(u_block*unit + .5)); vec2 b = floor(px/z), mid = (b + .5)*z;
  vec3 h = hash33(vec3(b, floor(fract(uTime*.137)*9973.) + 3.)); float own = hash12(b + 41.7);
  vec2 v = moved(own < u_lost*.5 ? mid + (floor(hash33(vec3(b, 8.)).xy*7.) - 3.)*z : mid, z);
  float go = smoothstep(u_least*.5, u_least + 1., length(v)/unit/uFbDt);
  if(h.x < 1. - exp(-uFbDt/u_hang*mix(1. + u_still*12., 1., go))) return s;   // this block's key frame arrives
  return mix(s, carried(px, v*u_push), u_mix);
}`
},
});
