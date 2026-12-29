/* Fireworks and Light trails: two flat layers of light (2D shaders). Both run on the loop by themselves, and on the beat with sound:
   then the last four beats heard (uKickAges, seconds since each, the newest first) each send off a share of the shells or sheets.
   Fireworks: a spark is a dash between where it is and where it was a moment ago, so dashes bunch up in the middle, open out and slow
   down by themselves. The front of a dash is one colour and what is older than that another, so a new shell is all front colour.
   Light trails: sheets of fine parallel threads, like a long exposure, that flash out from the middle and curl. */
const FIRE_BEAT = `
uniform float uKickN; uniform vec4 uKickAges;
bool onBeat(){ return u_beat > .5 && uKickN >= 0. && uKickAges.x < 3.; }   // three seconds without a beat, and the loop takes over again
// light added to a picture. On a clear layer it has to cover as much as it shines, or it would come out grey
vec4 shineOn(vec4 c, vec3 l){ if(uTransp > .5) c *= 1. - clamp(max(l.r, max(l.g, l.b)), 0., 1.); c.rgb += l; return c; }
// how far through its life number b of n is (0 to 1; more: gone), and which firing this is
float lifeOf(float b, float n, float late, out float turn){
  if(onBeat()){ float i = floor(b/ceil(n/4.)); turn = mod(uKickN - i, 256.) + 40.; return uKickAges[int(i)]/u_life; }
  float N = floor(u_rate + .5), t = uPhase*N + mix(late, 0., u_together); turn = mod(floor(t), N); return fract(t);
}
`;
SCENES.fireworks = {
  name:'Fireworks', kind:'2d', group:'graphic', bg:true, kicks:true,
  params:[
    ['shells','Shells',1,16,1,8,I], ['rays','Sparks in a shell',12,240,4,120,I], ['size','Shell size',.05,1.5,.01,.5], ['vary','Shells differ in size',0,1,.01,.5], ['ring','Ball → flat ring',0,1,.01,0], ['lop','Lopsided',0,1,.01,.55],
    ['spreadX','Spread across',0,1.5,.01,.8], ['spreadY','Spread up and down',0,1.5,.01,.35], ['midY','Height',-1,1,.01,.5],
    ['dash','Dash length',.02,1,.01,.62], ['w','Dash width',.0005,.02,.0001,.0042], ['front','Front colour: share of the dash',0,1,.01,.4], ['frontPos','Front colour (palette pos)',0,1,.005,.5], ['tailPos','Tail colour (palette pos)',0,1,.005,0], ['shellCol','Colours differ from shell to shell',0,1,.01,0], ['offset','Colour offset (palette pos)',0,1,.005,0],
    ['fall','Fall',0,1,.01,.12], ['rise','Rocket climbs first',0,.6,.01,0], ['crackle','Crackle',0,1,.01,.25], ['glow','Glow',0,2,.01,.08], ['bright','Brightness',0,3,.01,1],
    ['rate','Bursts / loop (each shell)',1,16,1,4,I], ['together','Spread out → all at once',0,1,.01,0], ['beat','Burst on the beat (live audio or an audio file)',0,1,1,1,B], ['life','On the beat: a shell lasts (seconds)',.3,4,.05,1.8],
  ],
  groups:{shells:'Layout', spreadX:'Layout', spreadY:'Layout', midY:'Layout', size:'Shape', vary:'Shape', rays:'Shape', ring:'Shape', lop:'Shape', dash:'Shape', w:'Shape',
    front:'Colour & shading', frontPos:'Colour & shading', tailPos:'Colour & shading', shellCol:'Colour & shading', offset:'Colour & shading', glow:'Colour & shading', bright:'Colour & shading',
    fall:'Animation', rise:'Animation', crackle:'Animation', rate:'Animation', together:'Animation', beat:'Animation', life:'Animation'},
  glsl: FIRE_BEAT + `
float flown(float x){ return 1. - pow(1. - clamp(x, 0., 1.), 2.5); }              // how far out a spark is after x of its life
vec3 image(vec2 p){
  vec4 c = vec4(background(gl_FragCoord.xy/uRes), 1.); vec3 halo = vec3(0.);
  float px = 2./(uRes.y*uZoom), n = max(3., floor(u_rays/4. + .5)), many = floor(u_shells + .5);
  for(int b = 0; b < 16; b++){
    float fb = float(b), turn; if(fb >= many) break;
    float own = hash11(fb*7.7 + 1.), k = lifeOf(fb, many, fract(fb*.618 + own*.2), turn); if(k >= 1.) continue;
    vec3 h = hash33(vec3(fb*3.1, turn*1.7, 3.)), h2 = hash33(vec3(fb*3.1 + 50., turn*1.7, 8.));
    vec2 at = vec2((fract(fb*.7548 + h.x*.3 + turn*.57)*2. - 1.)*u_spreadX*uRes.x/uRes.y, u_midY + (h.y*2. - 1.)*u_spreadY), q0 = p - at;
    float R = u_size*mix(1., .45 + .95*h.z, u_vary), off = u_offset + h2.x*u_shellCol, up = onBeat() ? 0. : u_rise;
    vec3 inkF = pal(off + u_frontPos)*u_bright, inkT = pal(off + u_tailPos)*u_bright;
    if(k < up){                                                                  // the rocket: a thin streak that slows as it climbs
      float g = 1. - pow(1. - k/up, 2.), len = .5*(1. - g) + .015, y = q0.y + (1. - g)*(1.2 + at.y), x = abs(q0.x + .012*sin(y*22. + fb)*(1. - g)), f = clamp(1. + y/len, 0., 1.);
      if(y < 0. && y > -len) c = bgOver(c, mix(inkT, inkF, step(.6, f)), clamp((u_w*.8*f - x)/px + .5, 0., 1.)*f);
      continue;
    }
    k = (k - up)/(1. - up); if(length(q0) > R*1.35 + u_fall*R*1.2 + .05) continue;
    // every spark follows the same kind of arc, so undo the fall once and their paths are straight lines
    float late = max(k - .4, 0.), bend = u_fall*.45/R; vec2 q = q0; q.y += u_fall*R*1.6*late*late;
    if(bend > 1e-4){ float under = 1. - 4.*bend*(q.y + bend*q.x*q.x); if(under < 0.) continue; q.y = (1. - sqrt(under))/(2.*bend); }
    float gone = smoothstep(.55, 1., k), life = u_dash*.45*(1. - .6*gone), tl = min(life, k), frontAge = life*u_front*(1. - smoothstep(.72, .92, k)); vec3 shell = vec3(0.); vec2 lean = vec2(cos(h2.y*TAU), sin(h2.y*TAU));
    for(int s = 0; s < 4; s++){                                                  // four sets of sparks, from the rim of the ball to those that come at you
      float fs = float(s);
      float cell = atan(q.y, q.x)/TAU*n + fs*.25, id = floor(cell);
      for(int j = -1; j <= 1; j++){
        float i = mod(id + float(j), n); vec3 e = hash33(vec3(i + fs*131., fb*5. + 2., turn + 9.)), e2 = hash33(vec3(i + fs*131., fb*5. + 4., turn + 60.));
        float an = (id + float(j) + .5 + .8*(e.x - .5) - fs*.25)/n*TAU, z = (fs + e.y)*.25*(1. - u_ring); vec2 dir = vec2(cos(an), sin(an));
        float thin = u_lop*(.5 + .5*dot(dir, lean)); if(e2.x < thin*.75) continue;
        float Ri = R*sqrt(max(0., 1. - z*z))*(.72 + .4*e.z)*(1. - .45*thin), u = dot(q, dir), v = abs(dot(q, vec2(-dir.y, dir.x))), end = Ri*flown(k), from = min(Ri*flown(k - tl), end - px*1.5);
        if(u < 0.) continue;
        float f = (u - from)/(end - from), near = e2.y < .5 ? 1. + .5*z : 1. - .35*z, dies = 1. - smoothstep(.66 + .28*e2.z, .74 + .26*e2.z, k);
        float wd = u_w*near*(1. + 1.1*exp(-k*9.))*(1. - .5*k)*(.45 + .55*dies)*min(1., .45 + max(f, 0.)*.9)*sqrt(clamp((1. - f)*2.6, 0., 1.)), w1 = max(wd, px*.5);
        float m = clamp((w1 - v)/px + .5, 0., 1.)*min(1., wd/w1)*clamp(min(u - from, end - u)/px + .5, 0., 1.), tw = mix(1., step(.35, fract(k*17. + e.x*9.)), u_crackle*smoothstep(.35, .6, k)*step(.3, e.z))*mix(step(.6, e2.x), 1., dies);
        vec3 ink = (1. - f)*tl < frontAge ? inkF : inkT; c = bgOver(c, ink, m*tw);
        vec2 far = vec2(max(max(from - u, u - end), 0.), v); shell += ink*tw*dies*exp(-dot(far, far)/(.00012 + u_w*u_w*8.));
      }
    }
    shell += inkF*2.*exp(-dot(q0, q0)/(R*R*.02))*exp(-k*26.); halo += 1. - exp(-shell*.7);
  }
  return bgDone(shineOn(c, halo*u_glow*.55));
}`
};
SCENES.lightTrails = {
  name:'Light trails', kind:'2d', group:'graphic', bg:true, kicks:true,
  params:[
    ['sheets','Sheets of light',1,12,1,10,I], ['reach','How far they go',.1,2.5,.01,.95], ['curl','Curl',-4,4,.01,1.3], ['width','Sheet width',.02,1.5,.01,.42], ['wave','Threads wander',0,1,.01,.35], ['root','Start away from the middle',0,1,.01,.16], ['blunt','Start as a point → as a wide sheet',0,1.5,.01,.45],
    ['aim','Point towards',-3.14,3.14,.01,-1.57], ['fan','Spread round',0,3.14,.01,2.6], ['mirror','Mirror left and right',0,1,1,0,B],
    ['threads','Threads',4,240,1,90,I], ['silk','Separate threads → silk',0,1,.01,.55], ['edge','One bright edge',0,1,.01,.6], ['tips','Ragged tips',0,1,.01,.6], ['arcs','Thin arcs',0,1,.01,.12],
    ['byWay','Colour goes by direction',0,1,.01,.5], ['colSpan','Colours across a sheet',0,2,.01,.35], ['offset','Colour offset (palette pos)',0,1,.005,0], ['white','White where they cross',0,2,.01,.8], ['core','Bright middle',0,2,.01,.2], ['bright','Brightness',0,3,.01,1.9],
    ['rate','Flashes / loop (each sheet)',1,16,1,4,I], ['stay','How long a flash lasts',.1,1,.01,.75], ['swing','Swing as they flash',-2,2,.01,.5], ['together','Spread out → all at once',0,1,.01,.35], ['beat','Flash on the beat (live audio or an audio file)',0,1,1,1,B], ['life','On the beat: a flash lasts (seconds)',.1,3,.05,.7],
  ],
  groups:{sheets:'Layout', reach:'Layout', root:'Layout', blunt:'Shape', aim:'Layout', fan:'Layout', mirror:'Layout', curl:'Shape', width:'Shape', wave:'Shape', threads:'Shape', silk:'Shape', edge:'Shape', tips:'Shape', arcs:'Shape',
    byWay:'Colour & shading', colSpan:'Colour & shading', offset:'Colour & shading', white:'Colour & shading', core:'Colour & shading', bright:'Colour & shading',
    rate:'Animation', stay:'Animation', swing:'Animation', together:'Animation', beat:'Animation', life:'Animation'},
  glsl: FIRE_BEAT + `
vec3 image(vec2 p){
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.); vec3 c = vec3(0.); float px = 2./(uRes.y*uZoom), many = floor(u_sheets + .5), lamp = 0.; if(u_mirror > .5) p.x = abs(p.x);
  for(int b = 0; b < 12; b++){
    float fb = float(b), turn; if(fb >= many) break;
    float k = lifeOf(fb, many, fract(fb*.382 + .1*hash11(fb*3.1)), turn)/(onBeat() ? 1. : u_stay); if(k >= 1.) continue;
    vec3 h = hash33(vec3(fb*2.3, turn*1.9, 6.)), h2 = hash33(vec3(fb*2.3 + 40., turn*1.9, 11.)); float shine = smoothstep(0., .12, k)*pow(1. - k, 1.4)*1.5, side = h2.x < .5 ? -1. : 1.; lamp += shine;
    vec2 q = p - (h2.yz*2. - 1.)*u_root; float R = u_reach*(.6 + .6*h.y); if(length(q) > R*1.3) continue;
    float way = u_aim + (fract((fb + turn*.5)*.618 + h.x*.3)*2. - 1.)*u_fan, back = u_blunt*R*(.5 + h2.x);
    q += back*vec2(cos(way), sin(way)); float r = length(q), u = (r - back)/R; if(u < -.02 || u > 1.3) continue;       // threads part from a point behind the start, so a sheet starts wide
    float mid = way + side*(u_curl*u*u*.5 + u_swing*(k - .5)*(.35 + .65*u)), wa = u_width*(.45 + .55*u)*(.6 + .8*h.z);
    float x = (mod(atan(q.y, q.x) - mid + PI, TAU) - PI)/wa*side + u_wave*.5*(noise1(u*3.5 + h.x*9., fb + 20.) - .5)*u, dir = way + side*u_curl*.3;
    if(abs(x) < 1.02){
      float th = x*u_threads*.5 + h.x*50., thick = u_threads*.5*px/max(wa*r, 1e-4), n1 = noise1(th*.23, fb), n2 = mix(.5, noise1(th, fb + 3.), 1. - smoothstep(.3, .8, thick)), n3 = mix(.5, noise1(th*2.9, fb + 5.), 1. - smoothstep(.1, .28, thick));
      float line = mix(smoothstep(.55, .95, n2)*(.6 + .8*n3)*1.3, (.25 + .75*n1)*(.35 + .65*n2)*(.55 + .75*n3), u_silk);
      float soft = exp(-x*x*3.5)*(1. - smoothstep(.8, 1., abs(x))), cut = (1. - smoothstep(1. - 2.*px/max(wa*r, 1e-4), 1., x))*smoothstep(-1., .1, x)*(.25 + .75*exp((x - 1.)*1.5) + 1.6*exp((x - 1.)*28.)), over = mix(soft, cut, u_edge);
      float tip = 1. - u_tips*(.6*n1 + .25*noise1(th*.6, fb + 8.)), along = smoothstep(0., .1, u)*(1. - smoothstep(tip*.3, tip*1.15, u))*(.8 + 1.6*exp(-u*4.5))*smoothstep(0., .35, k*2.6 - u + .1);
      c += pal(u_offset + mix(h.y, .5 - .5*sin(dir + PI*.5*(1. - .4*sin(dir))), u_byWay) + (x*.5 + .5)*u_colSpan)*line*over*along*shine*1.5;
    }
    float Ra = R*(.35 + .5*h2.y); vec2 o = q - back*vec2(cos(way), sin(way)) - Ra*vec2(cos(dir + side*1.2), sin(dir + side*1.2)); float d = abs(length(o) - Ra), sweep = .5 + .5*cos(atan(o.y, o.x) - dir - 2.*k*side);      // a wide thin arc that starts where the sheet does
    c += pal(u_offset + h.y)*u_arcs*shine*sweep*sweep*(.5*exp(-d*d/(px*px*2.)) + .12*exp(-d*30.));
  }
  c += (pal(u_offset + .3)*.5 + .5)*u_core*min(lamp, 1.5)*.6*exp(-dot(p, p)*26./max(u_reach*u_reach, .05));
  c *= u_bright; c += max(max(c.r, max(c.g, c.b)) - .85, 0.)*u_white*.7; return bgDone(shineOn(bg, c));
}`
};
