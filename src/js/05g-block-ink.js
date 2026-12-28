/* Poster ink: redraws the layers below the way Neon crossing's posters are drawn (02u-crossing.js): a few flat inks, black shadows
   whose edges break up into sprayed specks, a brush line round everything, and a bright line where the light catches an edge.
   Each patch of colour takes the ink of nearest hue, so a picture keeps its parts apart whatever the palette. */
SCENES.fxInk = {
  name:'Poster ink', kind:'fx', section:'fx', mips:true,
  params:[
    ['own','Colours: palette inks → its own',0,1,.01,0], ['simple','Simplify shapes',0,1,.01,.35], ['dark','How much is black',0,1,.01,.34], ['mid','Half shadows',0,1,.01,.5], ['light','How much is white',0,1,.01,.3], ['contrast','Contrast',.3,3,.01,1.25],
    ['line','Ink line',0,1.5,.01,.7], ['fine','Line: main edges → every edge',0,1,.01,.5], ['rim','Bright line on lit edges',0,1,.01,.5], ['rimInk','Bright line colour (palette)',0,5,1,1,I], ['angle','Where the light comes from',-3.142,3.142,.01,2.3],
    ['spray','Sprayed edges',0,1,.01,.35], ['wobble','Wobbly brush',0,1,.01,.3], ['steps','Redrawn: times / loop',0,48,1,16,I], ['paper','Paper grain',0,1,.01,.35], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-6,6,1,0,I], ['mix','Mix',0,1,.01,1],
  ],
  groups:{own:'Colour & shading', dark:'Colour & shading', mid:'Colour & shading', light:'Colour & shading', contrast:'Colour & shading', rimInk:'Colour & shading', offset:'Colour & shading', flow:'Colour & shading', mix:'Colour & shading', steps:'Animation'},
  glsl:`
vec3 inkNo(float i){ return pal((mod(i, float(uNStops)) + .02)/float(uNStops) + u_offset + uPhase*floor(u_flow + .5)); }
vec3 srcLod(vec2 p, float l){ return textureLod(uSrc, srcST(p), l).rgb; }
vec2 hueOf(vec3 c){ float g = dot(c, vec3(1./3.)); return vec2(c.r - (c.g + c.b)*.5, (c.g - c.b)*.866); }
vec3 image(vec2 p){
  vec3 base = src(p); float px = 2./uRes.y, k = uRes.y/1080., st = floor(u_steps + .5), n = st > .5 ? floor(uPhase*st) : 0.;
  vec2 q = p + u_wobble*.006*(vec2(vnoise3(vec3(p*9., n*3.1)), vnoise3(vec3(p*9. + 40., n*3.1))) - .5)*2.;
  float w = px*max(k, .35)*(1.2 + 3.2*u_simple), l0 = max(0., log2(max(k, .3)*(1. + 7.*u_simple*u_simple))), l1 = l0 + .6;
  // of four corners round the point, the calmest one: flattens patches and keeps their edges
  vec3 c = vec3(0.); float calm = 1e9; for(int i = LOOP0; i < 4; i++){ vec2 s = vec2(i % 2, i/2)*2. - 1.; vec3 a = srcLod(q + s*w*vec2(.6, .6), l0), b = srcLod(q + s*w*vec2(1.7, .5), l0), d = srcLod(q + s*w*vec2(.5, 1.7), l0), m = (a + b + d)/3., v = abs(a - m) + abs(b - m) + abs(d - m); float e = v.r + v.g + v.b; if(e < calm){ calm = e; c = m; } }
  vec3 flat3 = clamp((c - .5)*u_contrast + .5, 0., 1.); float l = dot(flat3, vec3(.299, .587, .114)), mx = max(flat3.r, max(flat3.g, flat3.b)), mn = min(flat3.r, min(flat3.g, flat3.b)), sat = mx - mn;
  float speck = (hash12(floor(gl_FragCoord.xy/max(1., k)) + 3.) - .5)*.32*u_spray, v = mx*.55 + l*.45, tone = v + speck;
  // the ink of nearest hue; greys go by how light they are
  vec2 h = hueOf(flat3); float near = -1e9; vec3 ink = inkNo(0.); int N = min(uNStops, 6); if(uPalMode == 0) N = 6;
  for(int i = 0; i < 6; i++){ if(i >= N) break; vec3 a = inkNo(float(i)); vec2 g = hueOf(a); float s = dot(normalize(h + 1e-5), normalize(g + 1e-5))*smoothstep(.03, .2, sat) - abs(dot(a, vec3(.299, .587, .114)) - l)*mix(1.6, .35, smoothstep(.03, .3, sat)); if(s > near){ near = s; ink = a; } }
  vec3 self = mn + (flat3 - mn)*min(1./max(mx, .05), 2.2); self = clamp(mix(vec3(dot(self, vec3(.333))), self, 1.35), 0., 1.); self = floor(self*5. + .5)/5.; ink = mix(ink, self, u_own);
  vec3 black = vec3(.028, .02, .042), white = vec3(.985, .972, .95), o = ink; float dk = u_dark*.62, md = dk + u_mid*.26, wh = 1.02 - u_light*.42, aa = .012;
  o = mix(ink*vec3(.42, .34, .5), o, smoothstep(md - aa, md + aa, tone)); o = mix(black, o, smoothstep(dk - aa, dk + aa, tone)); o = mix(o, white, smoothstep(wh - aa, wh + aa, tone)*smoothstep(.75, .3, sat));
  // the line, thicker on the side away from the light
  float lw = px*max(k, .4)*(1. + 1.7*u_line); vec2 L = vec2(cos(u_angle), sin(u_angle)); vec3 xx = srcLod(q + vec2(lw, 0.), l1) - srcLod(q - vec2(lw, 0.), l1), yy = srcLod(q + vec2(0., lw), l1) - srcLod(q - vec2(0., lw), l1);
  float ge = sqrt(dot(xx, xx) + dot(yy, yy))*u_contrast; vec2 g = vec2(dot(xx, vec3(.333)), dot(yy, vec3(.333))); float th = mix(.75, .12, u_fine); o = mix(o, black, smoothstep(th, th*1.35, ge)*min(1., u_line*2.));
  vec2 r = L*lw*3.2; float a1 = dot(srcLod(q, l1), vec3(.333)), a2 = dot(srcLod(q + r, l1), vec3(.333)), a3 = dot(srcLod(q - r*.4, l1), vec3(.333)); float lit = (a3 - a2)*u_contrast; o = mix(o, inkNo(u_rimInk), smoothstep(th*.55, th*.8, lit)*u_rim*(1. - smoothstep(th, th*1.35, ge)));
  float tooth = (hash12(floor(gl_FragCoord.xy/max(1., k))) - .5)*.6 + (vnoise3(vec3(gl_FragCoord.xy/max(1., k)*.33, 4.)) - .5); o = o*(1. + u_paper*.2*tooth) + u_paper*.02*tooth;
  return mix(base, o, u_mix);
}`
};
PRESETS.push(
 {name:'Six flat inks', scene:'fxInk',
  p:Object.fromEntries(SCENES.fxInk.params.map(d => [d[0], d[5]])),
  g:{loop:8,palCycles:0,palScale:1,fres:0,coord:0,idMix:1,light:0,ao:0,spec:0,glow:0,orbit:0,elev:0,zoom:1,grain:0,stopSoft:0},
  pal:{mode:1,stops:['#f01818','#c6e012','#3b30b8','#9a86e6','#f0209a','#f5a21a']}, bg:{mode:0,c0:'#000000',c1:'#000000',shift:0,cycles:0}});
