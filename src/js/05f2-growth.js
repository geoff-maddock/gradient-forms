/* Growth: the layer's own last frame, sharpened over and over. Every spot is pulled towards what lies close round it and
   pushed away from what lies a little further off, so any unevenness swells into stripes, spots and mazes of one width,
   as on a fish's skin or in a camera pointed at its own screen. The picture below decides where: bright parts fill up,
   dark parts empty, and what is between them grows a pattern that runs along the outlines.
   How full each spot is (0 to 1) travels in the picture's alpha, which nothing else reads from an effect (keeps:true, see
   buildSource), so the colours can be anything. All rates are per second, so it grows alike at any frame rate. */
Object.assign(SCENES, {
fxGrowth: {
  name:'Growth', kind:'fx', section:'fx', feedback:true, keeps:true, mips:true, kicks:true,
  params:[
    ['size','Pattern size (pixels at 1080p)',10,160,1,40], ['vary','Finer in the dark → finer in the light',-1,1,.01,.35],
    ['fill','Spots → stripes → holes',-1,1,.01,0], ['hold','Holds to the picture',0,1,.01,.5], ['follow','Runs across the outlines → along them',-1,1,.01,.6], ['sharp','Sharpness',0,1,.01,.5],
    ['speed','Growth speed',.5,30,.1,9], ['fresh','Grows afresh (times / loop, 0 = never)',0,8,1,1,I], ['cover','Time to spread and to clear (seconds)',0,6,.05,1.2],
    ['zoom','Pushes outwards (per second)',-1,1,.005,.06], ['spin','Turns (radians per second)',-2,2,.005,0], ['crawl','Crawls along the outlines',-1,1,.01,.15],
    ['colours','Colours: picture · palette · ink on the picture · opposites',0,3,1,0,I], ['gaps','Gaps: dark → picture',0,1,.01,.1], ['relief','Raised and lit',0,1,.01,.35], ['mix','Mix',0,1,.01,1],
  ],
  groups:{speed:'Animation', fresh:'Animation', cover:'Animation', zoom:'Animation', spin:'Animation', crawl:'Animation', colours:'Colour & shading', gaps:'Colour & shading', relief:'Colour & shading', mix:'Colour & shading'},
  glsl:`
uniform sampler2D uPrev;
uniform float uFbDt, uLoopSec;
float was(vec2 px){ return texture(uPrev, 1. - abs(1. - mod(px/uRes, 2.))).a; }
float light(vec2 px, float lod){ return sqrt(clamp(dot(textureLod(uSrc, 1. - abs(1. - mod(px/uRes, 2.)), lod).rgb, vec3(.299, .587, .114)), 0., 1.)); }
// what a grown pattern looks like, at once: waves of one length from all sides. For a still, which has no frames before it
float guess(vec2 px, float R){
  float s = 0.; for(int i = 0; i < 11; i++){ vec3 h = hash33(vec3(float(i), 4., 9.)); float a = (float(i) + h.x)*PI/11.; s += cos(dot(px, vec2(cos(a), sin(a)))*3.5/R + h.y*TAU); }
  return s*.3;
}
vec3 image(vec2 p){
  vec2 px = srcST(p)*uRes; vec3 s = src(p); float unit = uRes.y/1080.;
  float wide = max(u_size*unit, 5.), lod = log2(max(wide*.35, 1.)), lit = light(px, lod);
  float R = max(wide*.56*exp2(-u_vary*(lit - .5)*1.6), 2.5);
  // the way the outlines run here, and how clearly
  float e = wide*.6; vec2 g = vec2(light(px + vec2(e, 0.), lod) - light(px - vec2(e, 0.), lod), light(px + vec2(0., e), lod) - light(px - vec2(0., e), lod));
  float n = length(g); vec2 along = n > 1e-5 ? vec2(-g.y, g.x)/n : vec2(1., 0.); float clear = smoothstep(.01, .12, n);
  float gain = mix(3.5, 14., u_sharp*u_sharp), lean = u_hold*(lit*1.9 - .85) + u_fill*.45;   // which way a spot leans before its neighbours have a say
  // growing afresh: the pattern clears patch by patch, all of it is forgotten at one moment while none of it shows, and it
  // comes back patch by patch. Forgetting it all at once is what closes the loop: a patch left over would steer its neighbours
  float N = floor(u_fresh + .5), u, age = 1e3, shown = 1.;
  if(N > .5){
    float all = uLoopSec/N, c = min(u_cover, all*.45), o = clamp(vnoise3(vec3(p*1.6, 3.))*1.4 - .2, 0., 1.)*.6;
    age = fract(uPhase*N)*all; if(c > 0.) shown = smoothstep(o*c, (o + .4)*c, age)*smoothstep(o*c, (o + .4)*c, all - age);
  }
  if(uFbDt <= 0.) u = .5 + .5*tanh(gain*.5*(guess(px, R) + lean*1.4));
  else if(age < uFbDt*.999) u = clamp(lit*1.2 - .1, 0., 1.);
  else {
    // where this spot of the pattern was one frame ago
    vec2 c = .5*uRes, q = (rot(u_spin*uFbDt)*(px - c))*exp(-u_zoom*uFbDt) + c - along*clear*u_crawl*wide*4.*uFbDt;
    float near = was(q), far = 0.; vec2 way = u_follow < 0. ? vec2(-along.y, along.x) : along; float longer = abs(u_follow)*clear*1.5;   // reaching further one way for what helps it draws the pattern out that way
    for(int i = 0; i < 14; i++){
      float a = float(i)*TAU/14.; vec2 d = vec2(cos(a), sin(a))*R; 
      far += was(q + d); if(i%2 == 0){ d = d.yx*vec2(-.4, .4); near += was(q + d + way*dot(d, way)*longer); }
    }
    float want = .5 + .5*tanh(gain*(near/8. - far/14. + lean*.5));
    u = mix(was(q), want, 1. - exp(-u_speed*uFbDt));
  }
  gKeep = u;
  if(u_mix <= 0.) return s;
  float full = smoothstep(.3, .7, u), cm = floor(u_colours + .5);
  vec3 c = textureLod(uSrc, srcST(p), lod*.6).rgb, on, off;
  if(cm < .5){ on = c*1.15 + .03; off = mix(c*.12, s, u_gaps); }
  else if(cm < 1.5){ float k = uPhase*uPalCycles; on = pal(fxRamp(.25 + .75*lit) + k); off = mix(pal(k), s, u_gaps); }
  else if(cm < 2.5){ on = pal(uPhase*uPalCycles); off = s; }
  else { on = c*1.1; off = mix(max(1. - c.gbr, 0.)*.8, s, u_gaps); }
  vec3 o = mix(off, on, full);
  if(u_relief > 0. && uFbDt > 0.){
    float h = max(1.5, R*.18); vec2 d = vec2(was(px + vec2(h, 0.)) - was(px - vec2(h, 0.)), was(px + vec2(0., h)) - was(px - vec2(0., h)));
    vec3 m = normalize(vec3(-d*1.3, .8)); float dif = dot(m, normalize(vec3(-.45, .65, .6)));
    o *= mix(1., .45 + .9*max(dif, 0.), u_relief); o += u_relief*.55*pow(max(dot(m, normalize(vec3(-.25, .4, 1.))), 0.), 40.)*full*length(d);
  }
  return mix(s, o, u_mix*shown);
}`
},
});
