/* Seashell: a raymarched 3D form grown like a real shell. A tube winds round the y axis on a logarithmic
   spiral, swelling by `expansion` each whorl and sliding down the axis by `spire` (in proportion to its
   radius, as shells grow). One set of sliders reaches a nautilus, an ammonite, a conch, a turret shell,
   a spiny murex or an ear-flat abalone: whorl rate, spire, the tube's cross-section and flared lip, ribs,
   spiral cords and spines. Each whorl is its own hollow tube, so the cutaway shows the inner spiral and,
   with septa, the chambers of a nautilus. Shading is the default facing-ratio palette, like Flower; the
   inside of the shell is a different part (m.z) so the nacre can take another colour.
   Seamless: the spin, the rock, the ribs' flow along the whorls and the spines' beat all run in whole
   cycles per loop. */
SCENES.seashell = {
  name:'Seashell', kind:'3d', steps:220, step:.6,
  cam:{dist:4.8, fov:2.2, target:[0,0,0]},
  params:[
    ['size','Size',.4,1.4,.01,.85], ['expansion','Expansion per whorl',1.15,60,.01,3], ['whorls','Whorls',.5,12,.01,3.5],
    ['spire','Spire height',-.6,4,.01,0], ['tubeR','Tube radius',.15,1.3,.005,.5], ['aspect','Tube width ÷ height',.3,2.5,.01,1],
    ['tubeTilt','Tube tilt',-1.6,1.6,.01,0], ['lip','Lip flare',0,1.5,.01,0], ['thk','Shell thickness (0 = solid)',0,.12,.001,.03],
    ['sinistral','Coil the other way',0,1,1,0,B],
    ['ribs','Ribs per whorl',0,48,1,0,I], ['ribAmp','Rib height',0,.3,.005,.06], ['cords','Spiral cords',0,40,1,0,I], ['cordAmp','Cord height',0,.2,.005,.04],
    ['spines','Spines per whorl',0,16,1,0,I], ['spineLen','Spine length',0,1.2,.01,.4], ['spinePos','Spine position',-3.14,3.14,.01,.6],
    ['septa','Chambers per whorl',0,32,1,0,I], ['cut','Cut away',0,1,.01,0],
    ['stripes','Growth stripes (colour)',0,40,1,0,I], ['bands','Spiral bands (colour)',0,24,1,0,I], ['zigzag','Zigzag (colour)',0,2,.01,0],
    ['turn','Turn',-3.14,3.14,.01,.4], ['tilt','Tilt',-1.6,1.6,.01,.35],
    ['spinCycles','Spin cycles / loop',-4,4,1,1,I], ['rock','Rock',0,.8,.01,0], ['rockCycles','Rock cycles / loop',0,6,1,1,I],
    ['ribCycles','Rib flow cycles / loop',-8,8,1,0,I], ['spineKick','Spine pulse',0,1.5,.01,0], ['beats','Spine beats / loop',1,16,1,4,I],
  ],
  groups:{ribs:'Details', ribAmp:'Details', cords:'Details', cordAmp:'Details', spines:'Details', spineLen:'Details', spinePos:'Details',
    septa:'Layout', cut:'Layout', turn:'Layout', tilt:'Layout', spineKick:'Beat', beats:'Beat'},
  glsl: `
float shB, shS, shLen, shSpine;   // growth rate (log-spiral b), aperture radius, angle the shell spans, spine length now
// one whorl's tube at spiral angle th (th <= 0; the aperture is at th = 0): distance, colour coord, part
vec3 shTube(vec3 p, float r, float th){
  float rc = shS*exp(shB*th), yc = -u_spire*rc;
  float rho = u_tubeR*rc*(1. + u_lip*pow(smoothstep(-2.4, 0., min(th, 0.)), 2.));
  vec2 e = rot(u_tubeTilt)*vec2(r - rc, p.y - yc);
  float psi = atan(e.y, e.x);
  float flow = T*floor(u_ribCycles + .5);
  float nr = floor(u_ribs + .5), nc = floor(u_cords + .5), ns = floor(u_spines + .5);
  float bump = 1.;
  if(nr > .5) bump += u_ribAmp*smoothstep(.55, 1., .5 + .5*cos(th*nr + flow));
  if(nc > .5) bump += u_cordAmp*smoothstep(.4, 1., .5 + .5*cos(psi*nc));
  vec2 ab = rho*vec2(u_aspect, 1.)*bump;
  float k0 = length(e/ab), k1 = length(e/(ab*ab));
  float d = k0*(k0 - 1.)/max(k1, 1e-6);
  float inside = d < 0. ? 1. : 0.;
  if(u_thk > 0.){
    float solid = d;
    d = abs(d + u_thk*rc) - u_thk*rc;                                   // hollow: the wall lies just inside the surface
    float ncs = floor(u_septa + .5);
    if(ncs > .5 && th < -TAU*.3){                                       // chamber walls, all but the open body chamber
      float sp = TAU/ncs, w = abs(mod(th, sp) - sp*.5);
      float wall = (sp*.5 - w)*rc*sqrt(1. + shB*shB) - u_thk*rc*.7;
      d = min(d, max(wall, solid));
    }
  }
  if(ns > .5 && shSpine > 0.){                                         // spines: cones standing out of the tube at the nearest spine angle
    float tk = (floor((th*ns + flow)/TAU + .5)*TAU - flow)/ns;
    if(tk <= 0. && tk >= -shLen){
      float rk = shS*exp(shB*tk), rhk = u_tubeR*rk*(1. + u_lip*pow(smoothstep(-2.4, 0., tk), 2.));
      vec2 ak = rhk*vec2(u_aspect, 1.), ep = ak*vec2(cos(u_spinePos), sin(u_spinePos));
      vec2 uv = rot(-u_tubeTilt)*ep, nv = rot(-u_tubeTilt)*normalize(ep/(ak*ak));
      vec3 er = vec3(cos(tk), 0., sin(tk)), tg = vec3(-er.z, 0., er.x);
      vec3 base = er*(rk + uv.x) + vec3(0., -u_spire*rk + uv.y, 0.);
      vec3 dir = normalize(er*nv.x + vec3(0., nv.y, 0.) - tg*.3);
      float sd = sdTaper(p, base - dir*.08*rk, base + dir*shSpine*rk, min(.2, 1.4/ns)*rk, .004);
      if(sd < d) d = sd;
    }
  }
  float col = th/TAU*.15;
  float ns2 = floor(u_stripes + .5), nb = floor(u_bands + .5);
  if(ns2 > .5) col += .35*smoothstep(-.2, .2, sin(th*ns2 + flow))*(1. - smoothstep(-2.2, -.4, th));   // stripes fade before the lip
  if(nb > .5) col += .35*smoothstep(-.2, .2, sin(psi*nb + u_zigzag*abs(fract(th*max(ns2, 6.)/TAU) - .5)*4.));
  return vec3(d, col, inside*.5);
}
vec3 shShell(vec3 p){
  float r = length(p.xz), phi = atan(p.z, p.x);
  float re = max((r - u_spire*p.y)/(1. + u_spire*u_spire), 1e-4);     // radius of the nearest point on the spiral's cone
  float n0 = floor((log(re/shS)/shB - phi)/TAU + .5);
  // if no whorl qualifies (near the tip of a tall spire) fall back on the distance to the tip, so no ray leaps past the shell
  vec3 res = vec3(max(length(p) - shS*exp(-shB*shLen)*(1. + u_tubeR)*2., .01), 0., 0.);
  for(int k = -2; k <= 2; k++){
    float th = phi + TAU*(n0 + float(k));
    if(th < -shLen) continue;
    vec3 c;
    if(th > 0.){                                                         // past the aperture: cut the tube off flat there
      if(th > PI*.6) continue;
      c = shTube(p, r, th);
      c.x = max(c.x, p.z);
    } else c = shTube(p, r, th);
    if(c.x < res.x) res = c;
  }
  return res;
}
vec3 map(vec3 p){
  shB = log(u_expansion)/TAU;
  shS = u_size;
  shLen = u_whorls*TAU;
  float bt = fract(uPhase*floor(u_beats + .5));
  shSpine = u_spineLen*(1. + u_spineKick*exp(-bt*7.));
  // bounding sphere round the whole shell
  float reach = shS*(1. + u_tubeR*max(u_aspect, 1.)*(1. + u_lip)*(1. + u_ribAmp + u_cordAmp + shSpine)) + abs(u_spire)*shS*.6 + .15;
  float lp = length(p) - reach;
  if(lp > .3) return vec3(lp, 0., 0.);
  vec3 q = p;
  q.y -= u_spire*shS*.45;                                                 // centre a tall spire on the screen
  q.yz = rot(u_tilt + u_rock*sin(T*floor(u_rockCycles + .5)))*q.yz;
  q.xz = rot(u_turn + T*floor(u_spinCycles + .5))*q.xz;
  if(u_sinistral > .5) q.z = -q.z;
  vec3 res = shShell(q);
  res.x = min(res.x/sqrt(1. + shB*shB*(1. + u_spire*u_spire)), .5);
  if(u_cut > 0.){                                                         // slice off the half facing the camera
    float c = mix(reach, 0., u_cut);
    if(p.z - c > res.x){ res.x = p.z - c; res.z = .5; }
  }
  return res;
}`
};
