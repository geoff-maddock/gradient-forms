/* Datamosh: what a video file looks like when its key frames go missing. A codec sends most frames only as "take this block
   from there in the last picture"; with the picture it meant gone, the blocks go on carrying an old one along with the new
   movement. This does the same: a caught block looks for its best match in the layer's own last frame (uPrev, the feedback
   that Trails uses) and copies that, so whatever moves below drags the old picture about. Every block is let go and caught
   again a whole number of times per loop, so a loop closes once it has played through. */
Object.assign(SCENES, {
fxMosh: {
  name:'Datamosh', kind:'fx', section:'fx', feedback:true,
  params:[
    ['cover','How much is caught',0,1,.01,.45], ['cuts','Blocks let go / loop',1,48,1,8,I], ['patch','Size of the caught patches',.1,3,.01,.8],
    ['keep','Middle left alone',0,1,.01,.5], ['block','Block size (pixels at 1080p)',8,128,4,48,I], ['split','Blocks split into smaller ones',0,1,.01,.6],
    ['drag','Old picture hangs on',0,1,.01,.92], ['search','How far a block looks (pixels at 1080p)',1,60,1,18,I], ['slide','Blocks slide',0,1,.01,.2], ['fall','Slide: any way → down',0,1,.01,.3],
    ['melt','Blocks drawn out into lines',0,1,.01,.25], ['swap','Blocks from elsewhere',0,1,.01,.2], ['torn','Blocks with torn colours',0,1,.01,.2], ['mix','Mix',0,1,.01,1],
  ],
  glsl: `
uniform sampler2D uPrev;
uniform float uFbDt;
vec3 was(vec2 px){ return texture(uPrev, 1. - abs(1. - mod(px/uRes, 2.))).rgb; }
vec3 now(vec2 px){ return texture(uSrc, 1. - abs(1. - mod(px/uRes, 2.))).rgb; }
vec3 image(vec2 p){
  vec2 px = srcST(p)*uRes; vec3 s = src(p); if(u_mix <= 0.) return s;
  float unit = uRes.y/1080., big = max(2., floor(u_block*unit + .5)), N = floor(u_cuts + .5);
  // which block: some split in four, and some of those again
  vec2 b = floor(px/big); float z = big; if(hash12(b + 5.7) < u_split){ z = max(2., big*.5); b = floor(px/z); if(hash12(b + 91.3) < u_split*.6){ z = max(2., big*.25); b = floor(px/z); } }
  vec2 mid = (b + .5)*z, big0 = floor(mid/big); float own = hash12(big0 + 23.1), at = uPhase*N + own, slot = mod(floor(at), N);
  // caught or not: patches that move on with every slot, their edges eaten away block by block, and fewer of them in the middle
  float n = vnoise3(vec3((mid/uRes.y)*2.6/u_patch, slot*3.7)), caught = n*.86 + .14*hash13(vec3(b, slot)) + u_keep*.45*(1. - smoothstep(.15, .75, length((mid*2. - uRes)/min(uRes.x, uRes.y))));
  if(caught > .5 + (u_cover - .5)*.75 + (u_cover > .995 ? 1. : 0.) || u_cover <= 0.) return s;
  vec3 h = hash33(vec3(b, slot + 7.)), k = hash33(vec3(big0, slot + 31.)), o; float age = fract(at)/N;
  vec2 way = normalize(mix(vec2(cos(k.x*TAU), sin(k.x*TAU)), vec2(0., -1.), u_fall) + 1e-4);
  if(k.y < u_swap*.6) o = now(px + floor((k.zx - .5)*uRes*.9));                                       // the right block of the wrong place
  else if(uFbDt <= 0.) o = now(px - floor(way*(.3 + h.x)*(u_slide*1.2 + .25)*z));                     // no last frame to go by: a still's best guess
  else {
    vec3 want[5]; vec2 pt[5]; pt[0] = vec2(0.); pt[1] = vec2(-.3, -.3); pt[2] = vec2(.3, -.3); pt[3] = vec2(-.3, .3); pt[4] = vec2(.3, .3); for(int i = 0; i < 5; i++) want[i] = now(mid + pt[i]*z);
    // the best match for this block in the last picture: still, then eight ways near and eight ways far
    vec2 best = vec2(0.); float least = 1e9; for(int j = 0; j < 17; j++){
      float a = float(j)*TAU/8. + (j > 8 ? .39 : 0.); vec2 v = j == 0 ? vec2(0.) : floor(vec2(cos(a), sin(a))*u_search*unit*(j > 8 ? 1. : .4)*(.5 + h.y) + .5); float e = j == 0 ? 0. : .02; for(int i = 0; i < 5; i++){ vec3 d = was(mid + pt[i]*z + v) - want[i]; e += dot(d, d); } if(e < least){ least = e; best = v; } }
    // how far it slides this frame: whole pixels, some frames more than others, so the picture stays sharp
    vec2 go = way*u_slide*uFbDt*uRes.y*(.05 + .5*h.z*h.z), step1 = floor(go + hash33(vec3(big0, floor(fract(uPhase)*9973.))).xy);
    vec2 from = px + best - step1; if(h.x < u_melt*.55){ if(k.z < .5) from.x = (b.x + .5)*z; else from.y = (b.y + .5)*z; }   // one row or column of it, drawn out
    o = mix(was(from), s, 1. - exp(-uFbDt*9.*pow(1. - u_drag, 1.6)));
  }
  if(k.z < u_torn*.5 && uFbDt >= 0.){ vec3 t = 1. - abs(1. - mod(s*(1.3 + 1.6*k) + k.yzx*.6, 2.)); o = h.z < .5 ? t : mix(o, t.brg, .7); }
  return mix(s, o, u_mix);
}`
},
});
