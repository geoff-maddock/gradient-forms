/* Melting cut: the best known datamosh. At a cut the video's key frame goes missing, so the new shot's movement is applied to
   the picture that was already there. Datamosh (05f-mosh.js) looks for each block of the new picture in the old one, which
   finds nothing once the two are different pictures. This one measures how the picture below moved since its own last frame
   (uWas → uSrc, one Lucas-Kanade step per block) and pushes what is on show (uPrev) along by that, whole pixels at a time so
   it stays sharp. It starts when the look changes, on the beat, or runs all the time. */
Object.assign(SCENES, {
fxCarry: {
  name:'Melting cut', kind:'fx', section:'fx', feedback:true, below:true, kicks:true,
  params:[
    ['when','Starts: always → new look → beat',0,2,1,1,I], ['hold','Old picture lasts (seconds)',.2,12,.1,4], ['heal','Comes back block by block',0,1,.01,.7],
    ['block','Block size (pixels at 1080p)',4,96,4,20,I], ['push','Strength of the movement',0,6,.05,1.6], ['smooth','Blocks → smooth',0,1,.01,0],
    ['leak','New outlines burn in',0,1,.01,.25], ['fall','Drips down',0,1,.01,0], ['mix','Mix',0,1,.01,1],
  ],
  glsl: `
uniform sampler2D uPrev, uWas;
uniform float uFbDt, uLookAge, uLoopSec, uKickN, uKickAge;
const vec3 LUMA = vec3(.299, .587, .114);
vec2 fold(vec2 px){ return 1. - abs(1. - mod(px/uRes, 2.)); }
float lumNow(vec2 px){ return dot(texture(uSrc, fold(px)).rgb, LUMA); }
float lumWas(vec2 px){ return dot(texture(uWas, fold(px)).rgb, LUMA); }
// how far the picture round c moved since its last frame, in pixels; nothing where it is flat
vec2 moved(vec2 c, float z){
  float g = max(1.5, z*.1); vec3 A = vec3(0.); vec2 b = vec2(0.);
  for(int j = 0; j < 9; j++){
    vec2 q = c + (vec2(float(j%3), float(j/3)) - 1.)*z*.42;
    vec2 d = vec2(lumNow(q + vec2(g, 0.)) - lumNow(q - vec2(g, 0.)), lumNow(q + vec2(0., g)) - lumNow(q - vec2(0., g)))/(2.*g);
    float t = lumNow(q) - lumWas(q); A += vec3(d.x*d.x, d.x*d.y, d.y*d.y); b -= d*t;
  }
  A.xz += 2e-5; float det = A.x*A.z - A.y*A.y; vec2 v = vec2(A.z*b.x - A.y*b.y, A.x*b.y - A.y*b.x)/det;
  return v*min(1., z*1.5/max(length(v), 1e-4));
}
vec3 image(vec2 p){
  vec2 px = srcST(p)*uRes; vec3 s = src(p); if(u_mix <= 0. || uFbDt <= 0.) return s;
  float unit = uRes.y/1080., z = max(2., floor(u_block*unit + .5)); vec2 b = floor(px/z), mid = (b + .5)*z;
  float own = hash12(b + 17.3), left;   // left: is this block still going without its key frame
  if(u_when < .5){ float N = max(1., floor(uLoopSec/u_hold + .5)); left = fract(uPhase*N + own*u_heal)*uLoopSec/N - uFbDt; }
  else { float age = u_when < 1.5 ? uLookAge : uKickN < 0. ? fract(uPhase*4.)*uLoopSec/4. : uKickAge; left = u_hold*mix(1., .2 + .8*own, u_heal) - age; }
  if(left <= 0.) return s;
  vec2 v = uLookAge <= 0. ? vec2(0.) : moved(u_smooth > hash12(b + 3.1) ? px : mid, z);   // the jump of the cut itself is no movement
  v = v*u_push + vec2(0., -1.)*u_fall*uFbDt*uRes.y*.35*own*own;
  // rounded up or down by chance, but the same way everywhere this frame, so blocks that move together stay together
  vec3 o = texture(uPrev, fold(px - floor(v + hash33(vec3(floor(fract(uTime*.137)*9973.))).xy))).rgb;
  if(u_leak > 0.){   // only the edges the old picture hasn't got yet, and only their light
    float e = 2.*max(1., unit), n = lumNow(px)*4., w = dot(o, LUMA)*4.;
    for(int i = 0; i < 4; i++){ vec2 d = i == 0 ? vec2(e, 0.) : i == 1 ? vec2(-e, 0.) : i == 2 ? vec2(0., e) : vec2(0., -e); n -= lumNow(px + d); w -= dot(texture(uPrev, fold(px + d)).rgb, LUMA); }
    float add = abs(n) > abs(w) ? n - w : 0.; o = clamp(o + (abs(add) > .12 ? add*.25*u_leak : 0.), 0., 1.);
  }
  return mix(s, o, u_mix);
}`
},
});
