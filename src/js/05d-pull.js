/* Pixel pull: the picture's own pixels stretched out from a ragged line, the way a stuck row of pixels smears: straight
   curtains, wavering drips, or streaks running out from a point. */
Object.assign(SCENES, {
fxPull: {
  name:'Pixel pull', kind:'fx', section:'fx',
  params:[
    ['mode','Pull: curtains · drips · outwards',0,2,1,0,I], ['angle','Direction',-3.142,3.142,.01,-1.571], ['strips','Strips across',4,400,1,70,I], ['cover','Strips pulled',0,1,.01,.6], ['clump','Strips gather together',0,1,.01,.6],
    ['start','Where it starts',-1,1,.005,.1], ['rough','Ragged start',0,1.5,.01,.6], ['length','Length',.02,3,.01,.8], ['lengthVar','Uneven lengths',0,1,.01,.7],
    ['wave','Waver',0,1,.01,.35], ['taper','Drips narrow',0,1,.01,.7], ['cx','Centre X (outwards)',-1.5,1.5,.005,0], ['cy','Centre Y (outwards)',-1,1,.005,0],
    ['fringe','Colour fringe',0,1,.01,.3], ['shine','Lit edges',0,1,.01,.25], ['move','Starts slide',0,1,.01,.3], ['cycles','Slides / loop',1,8,1,1,I], ['steps','Held steps / loop (0: smooth)',0,96,1,0,I], ['grow','Pulled on the beat',0,1,.01,0], ['beats','Beats / loop',1,16,1,4,I], ['mix','Mix',0,1,.01,1],
  ],
  groups:{move:'Animation', cycles:'Animation', steps:'Animation', grow:'Beat', beats:'Beat', fringe:'Colour & shading', shine:'Colour & shading', mix:'Colour & shading'},
  glsl:`
vec3 image(vec2 p){
  vec3 base = src(p); int m = int(u_mode + .5);
  float n = floor(u_steps + .5), ph = n > .5 ? floor(uPhase*n)/n : uPhase, tt = TAU*ph*floor(u_cycles + .5), bt = fract(uPhase*floor(u_beats + .5));
  float beat = mix(1., .15 + .85*smoothstep(0., .12, bt)*(1. - .75*smoothstep(.12, 1., bt)), u_grow);
  vec2 dir = vec2(cos(u_angle), sin(u_angle)), nor = vec2(-dir.y, dir.x), c = vec2(u_cx, u_cy);
  float s, x, N = floor(u_strips + .5);                                                                    // s: along the pull, x: across it, 0 to N
  if(m == 2){ vec2 d = p - c; s = length(d); x = (atan(d.y, d.x)/TAU + .5)*N; }
  else { s = dot(p, dir); x = (dot(p, nor)*.5 + 1.)*N*.5; }
  float hit = 0., from = 0., sx = x, lit = 0.;
  for(int k = -1; k <= 1; k++){                                                                            // a wavering drip can lean into the next strip
    float w = m == 1 ? u_wave*(1.4*sin(s*7. + hash11(floor(x) + 3.)*0. + noise1(x*.13, 4.)*9.) + .8*sin(s*17. + x*.2))*smoothstep(0., .5, s - u_start + .5) : 0.;
    float xx = x + w, id = floor(xx) + float(k), wid = m == 2 ? mod(id, N) : id;
    float gather = noise1(wid*.09, 7.), r = hash11(wid*1.7 + 9.);
    if(m == 2) gather = .5 + .5*sin(wid/N*TAU*3. + 4.*sin(wid/N*TAU*2.));
    if(mix(r, 1. - gather + .25*(r - .5), u_clump) > u_cover) continue;
    float st = (m == 2 ? u_start*.5 + .5 : u_start) + u_rough*((m == 2 ? sin(wid/N*TAU*5. + 2.) *.25 : noise1(wid*.05, 11.) - .5) + .35*(hash11(wid*2.3) - .5)) + u_move*.35*sin(tt + hash11(wid*.37 + 2.)*TAU);
    float len = u_length*beat*mix(1., .1 + 1.3*hash11(wid*3.1 + 1.), u_lengthVar), t = (s - st)/len;
    if(t < 0. || t > 1.) continue;
    float hw = m == 1 ? .5*mix(1., sqrt(max(0., 1. - t)), u_taper) : .5, off = abs(xx - id - .5);
    if(off > hw + (m == 1 ? .02 : .0)) continue;
    hit = 1.; from = st; sx = m == 1 ? id + .5 : xx; lit = (xx - id - .5)/hw;
  }
  if(hit < .5) return base;
  vec2 q; float f = u_fringe*.03;
  if(m == 2){ float a = (sx/N - .5)*TAU; vec2 d = vec2(cos(a), sin(a)); vec3 k = vec3(src(c + d*(from + f)).r, src(c + d*from).g, src(c + d*(from - f)).b); return mix(base, k*(1. + u_shine*.6*lit*lit*sign(lit)), u_mix); }
  q = dir*from + nor*(sx/(N*.5) - 1.)*2.;
  vec3 k = vec3(src(q + (dir + nor*.5)*f).r, src(q).g, src(q - (dir + nor*.5)*f).b);
  return mix(base, clamp(k*(1. + u_shine*.6*lit*lit*sign(lit)), 0., 1.), u_mix);
}`
},
});
