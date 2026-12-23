/* ============================================================================
   Text visualizers. The string is rendered once into a signed distance field
   (R = distance in em, G = letter index) that every text shader samples.
   ========================================================================== */
const TEXT_CHARS = 48;   // letters whose centres the shaders get (uChars); later letters share the last one's
const TEXT_LIB = `
uniform sampler2D uText;
uniform vec4 uChars[${TEXT_CHARS}];   // each letter's centre (xy, in em, before uTextOff) and its width and line height (zw)
uniform vec2 uTextBox, uTextTexSize, uTextInk;
uniform float uTextFit, uCharCount;
uniform vec2 uTextOff;   // where the writing sits, in letter heights
vec2 textUV(vec2 q){ q -= uTextOff; vec2 h = uTextBox*.5; vec2 c = clamp(q, -h, h); return vec2(c.x/uTextBox.x + .5, .5 - c.y/uTextBox.y); }
float textSD(vec2 q){ q -= uTextOff; vec2 h = uTextBox*.5; vec2 c = clamp(q, -h, h); return texture(uText, vec2(c.x/uTextBox.x + .5, .5 - c.y/uTextBox.y)).r + length(q - c); }
float textId(vec2 q){ vec2 uv = textUV(q); ivec2 ip = ivec2(clamp(uv*uTextTexSize, vec2(0.), uTextTexSize - 1.)); return texelFetch(uText, ip, 0).g; }
float pxEm(float tsize){ return 2./(uRes.y*uZoom*uTextFit*tsize); }
`;

Object.assign(SCENES, {
textEcho: {
  name:'Contour echo', kind:'2d', bg:true, text:true, section:'text',
  params:[
    ['tsize','Text size',.2,2,.01,.8],
    ['copies','Echo copies',1,48,1,18,I], ['spacing','Echo spacing',0,.2,.001,.045], ['angle','Trail direction',-3.15,3.15,.01,-1.4],
    ['wave','Trail wave',0,.6,.005,.12], ['waveFreq','Wave per copy',0,1.5,.005,.22], ['waveCycles','Wave cycles / loop',-6,6,1,1,I],
    ['swirl','Twist per copy',-.3,.3,.001,0], ['shrink','Perspective per copy',-.06,.08,.001,.012],
    ['flow','Echo flow (copies / loop)',-8,8,1,2,I], ['lineW','Line width',.004,.12,.001,.022],
    ['occlude','Echoes hide what is behind',0,1,.01,1], ['fade','Fade with distance',0,1,.01,.35],
    ['front','Front: outline · filled · hidden',0,2,1,0,I], ['frontW','Front line width',.004,.15,.001,.03],
    ['colorPer','Colour step per copy',0,.2,.001,.035], ['frontShift','Front colour (palette pos)',0,1,.005,0],
    ['chroma','Colour fringing',0,.06,.001,.012], ['glow','Glow',0,2,.01,.5],
  ],
  glsl: `
float echoSD(vec2 q, float k){
  vec2 dir = vec2(cos(u_angle), sin(u_angle)), perp = vec2(-dir.y, dir.x);
  vec2 o = dir*k*u_spacing + perp*u_wave*sin(k*u_waveFreq*1.5708 - T*u_waveCycles)*min(k*.25, 1.);
  float s = 1./max(1. + k*u_shrink, .05);
  vec2 qq = rot(k*u_swirl)*(q - o);
  return textSD(qq/s)*s;
}
float lineM(float d, float w, float aa){ return 1. - smoothstep(w*.5 - aa, w*.5 + aa, abs(d)); }
vec3 image(vec2 uv){
  vec3 bgc = background(gl_FragCoord.xy/uRes);
  vec3 col = bgc, fill = bgc*.7;
  vec2 q = uv/(uTextFit*u_tsize);
  float aa = pxEm(u_tsize)*1.2;
  vec2 dir = vec2(cos(u_angle), sin(u_angle));
  vec2 cr = dir*u_chroma;
  float f = fract(uPhase*abs(u_flow));
  float N = u_copies;
  for(int i=48; i>=1; i--){
    float fi = float(i);
    if(fi > N) continue;
    float k = u_flow > 0. ? fi - 1. + f : (u_flow < 0. ? fi - f : fi);
    float vis = smoothstep(N, N - 1., k)*smoothstep(0., .6, k)*(1. - u_fade*k/N);
    if(vis <= 0.) continue;
    vec3 c = pal(k*u_colorPer + uPhase*uPalCycles);
    float d0 = echoSD(q, k);
    vec3 lm = vec3(lineM(d0, u_lineW, aa));
    if(u_chroma > 0.){ lm.r = lineM(echoSD(q - cr, k), u_lineW, aa); lm.b = lineM(echoSD(q + cr, k), u_lineW, aa); }
    col = mix(col, fill, smoothstep(aa, -aa, d0)*u_occlude*vis);
    col = mix(col, c, lm*vis);
    col += c*exp(-abs(d0)/.05)*u_glow*.06*vis;
  }
  if(u_front < 1.5){
    float d = textSD(q);
    vec3 fc = pal(u_frontShift + uPhase*uPalCycles);
    col += fc*exp(-max(d, 0.)/.08)*u_glow*.25;
    if(u_front < .5){
      col = mix(col, fill, smoothstep(aa, -aa, d)*u_occlude);
      col = mix(col, fc, lineM(d, u_frontW, aa));
    } else {
      vec3 g = mix(pal(u_frontShift + uPhase*uPalCycles), pal(u_frontShift + .35 + uPhase*uPalCycles), smoothstep(-.5, .5, q.y/max(uTextInk.y, .1)));
      col = mix(col, g, smoothstep(aa, -aa, d));
    }
  }
  return col;
}`
},
textNeon: {
  name:'Neon sign', kind:'2d', bg:true, text:true, section:'text',
  params:[
    ['tsize','Text size',.2,2,.01,.75],
    ['tube','Tube width',.005,.12,.001,.03], ['inset','Tube inset',-.1,.2,.001,.05], ['double','Double tube',0,1,1,0,B], ['gap','Double tube gap',0,.15,.001,.045],
    ['glow','Glow',0,3,.01,1.1], ['glowSize','Glow size',.02,.6,.005,.18], ['core','White-hot core',0,1,.01,.7], ['plate','Letter backing',0,1,.01,.12],
    ['flicker','Flicker',0,1,.01,.4], ['flickRate','Flicker changes / loop',1,96,1,24,I], ['broken','Faulty letters',0,1,.01,.2],
    ['seq','Power-on sweeps / loop',0,4,1,0,I], ['buzz','Buzz',0,.5,.005,.08],
    ['letterHue','Colour step per letter',0,1,.005,0], ['hueShift','Colour (palette pos)',0,1,.005,0],
    ['reflect','Floor reflection',0,1,.01,.35], ['floorY','Floor height',-1,0,.005,-.42],
  ],
  glsl: `
float letterOn(float id){
  float k = floor(uPhase*u_flickRate);
  float bro = step(hash11(id*7.7 + 3.), u_broken);
  float r = hash11(id*13.1 + k*1.37);
  float on = mix(1., step(.2, r), u_flicker*.7);
  on = mix(on, step(.55, r)*(.4 + .6*step(.5, hash11(id + k*3.1 + 9.))), bro*u_flicker);
  if(u_seq > 0.){ float s = fract(uPhase*u_seq); on *= step(id/max(uCharCount, 1.)*.6, s); }
  return on;
}
vec3 neonAt(vec2 q, float aa){
  float d = textSD(q), id = textId(q);
  float on = letterOn(id);
  vec3 c = pal(u_hueShift + id*u_letterHue + uPhase*uPalCycles);
  vec3 col = c*u_plate*.3*smoothstep(aa, -aa, d);
  float dt = abs(d + u_inset) - u_tube*.5;
  if(u_double > .5) dt = min(dt, abs(d + u_inset + u_tube + u_gap) - u_tube*.5);
  float tubeM = smoothstep(aa, -aa, dt);
  float buzz = 1. + u_buzz*(hash11(floor(uPhase*240.) + id*3.3) - .5)*2.;
  float gs = u_glowSize*1.5;
  float onHalo = (on*2. + letterOn(textId(q - vec2(gs, 0.))) + letterOn(textId(q + vec2(gs, 0.))))*.25;
  col += c*exp(-max(dt, 0.)/u_glowSize)*u_glow*onHalo*buzz*.55;
  vec3 lit = mix(c, vec3(1.), u_core*smoothstep(0., -u_tube*.45, dt));
  col += mix(c*.06, lit*1.1, on)*tubeM;
  return col;
}
vec3 image(vec2 uv){
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float s = uTextFit*u_tsize, aa = pxEm(u_tsize)*1.2;
  col.rgb += neonAt(uv/s, aa);
  if(u_reflect > 0. && uv.y < u_floorY){
    vec2 r = vec2(uv.x + (vnoise3(vec3(uv*vec2(4., 40.), 1.)) - .5)*.01, 2.*u_floorY - uv.y);
    col.rgb += neonAt(r/s, aa*5.)*u_reflect*exp(-(u_floorY - uv.y)*2.5)*.5;
  }
  return bgDone(col);
}`
},
textGlitch: {
  name:'Glitch type', kind:'2d', bg:true, text:true, section:'text',
  params:[
    ['tsize','Text size',.2,2,.01,.8],
    ['slices','Slices',2,80,1,26,I], ['amount','Glitch shift',0,1.2,.005,.35], ['events','Glitch bursts / loop',1,24,1,6,I], ['eventLen','Burst length',.05,1,.01,.3],
    ['rgb','RGB split',0,.15,.001,.04], ['jitter','Constant jitter',0,.06,.001,.01], ['dropout','Dropout',0,1,.01,.25], ['blocks','Block noise',0,1,.01,.35],
    ['fill','Fill: solid · outline · scanlines',0,2,1,2,I], ['stripeFreq','Scanline fill density',20,400,1,120], ['outlineW','Outline width',.005,.1,.001,.03],
    ['scan','Screen scanlines',0,1,.01,.3], ['scanFreq','Screen scanline density',50,900,1,400],
    ['glow','Glow',0,2,.01,.7], ['colorShift','Colour (palette pos)',0,1,.005,0],
  ],
  glsl: `
float fillMask(float d, vec2 uv, float aa){
  if(u_fill < .5) return smoothstep(aa, -aa, d);
  if(u_fill < 1.5) return 1. - smoothstep(u_outlineW*.5 - aa, u_outlineW*.5 + aa, abs(d));
  return smoothstep(aa, -aa, d)*step(.42, fract(uv.y*u_stripeFreq*.5));
}
vec3 image(vec2 uv){
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float e = floor(uPhase*u_events), fe = fract(uPhase*u_events);
  float I = step(fe, u_eventLen)*step(.25, hash11(e*3.7 + 1.))*(.4 + .6*hash11(e*9.1));
  float tq = floor(uPhase*u_events*12.);
  float s = uTextFit*u_tsize, aa = pxEm(u_tsize)*1.2;
  float band = floor((uv.y*.5 + .5)*u_slices);
  float shift = (hash11(band*1.31 + tq*7.7) - .5)*2.*u_amount*I*step(.45, hash11(band*5.3 + tq));
  shift += (hash11(band*2.1 + floor(uPhase*96.)) - .5)*u_jitter;
  vec2 cell = floor(uv*vec2(6., 18.) + hash11(tq)*3.);
  if(hash12(cell + tq) < u_blocks*I*.35) shift += (hash12(cell*1.7 + e) - .5)*u_amount*2.;
  float drop = step(hash11(band*3.9 + tq*1.3 + 5.), u_dropout*(.12 + I));
  float sp = u_rgb*(.3 + I);
  float mr = fillMask(textSD((uv + vec2(shift - sp, 0.))/s), uv, aa);
  float mg = fillMask(textSD((uv + vec2(shift, 0.))/s), uv, aa);
  float mb = fillMask(textSD((uv + vec2(shift + sp, 0.))/s), uv, aa);
  vec3 c = pal(u_colorShift + uPhase*uPalCycles);
  vec3 m = vec3(mr, mg, mb)*(1. - drop);
  vec4 col = bg + vec4(c*m.g + vec3(1., .12, .25)*max(m.r - m.g, 0.)*.9 + vec3(.15, .45, 1.)*max(m.b - m.g, 0.)*.9, 0.);
  col.rgb += c*exp(-max(textSD((uv + vec2(shift, 0.))/s), 0.)/.12)*u_glow*.3;
  col *= 1. - u_scan*.5*(1. + sin(uv.y*u_scanFreq*1.5708));
  return bgDone(col);
}`
},
textRing: {
  name:'Chrome text ring', kind:'3d', custom:true, text:true, section:'text', steps:220, step:.6,
  cam:{dist:6, fov:2.4, target:[0,0,0]},
  params:[
    ['mode','Mode: ring · roll',0,1,1,0,I], ['radius','Radius',.4,2,.01,1.1], ['repeats','Copies around',1,8,1,2,I],
    ['tsize','Letter height',.1,1.2,.01,.42], ['depth','Letter depth',.01,.4,.005,.12], ['spinCycles','Spin cycles / loop',-4,4,1,1,I],
    ['tilt','Tilt',-1.6,1.6,.01,.55], ['lean','Lean',-1.6,1.6,.01,.3], ['stagger','Row stagger (roll mode)',0,1,.01,0],
    ['wobble','Wobble',0,.6,.005,.06], ['wobbleCycles','Wobble cycles / loop',0,6,1,2,I],
    ['chrome','Chrome',0,1,.01,.8], ['faceShift','Face colour (palette pos)',0,1,.005,0], ['envShift','Reflection colours (palette pos)',0,1,.005,.25],
    ['sideDark','Side darkness',0,1,.01,.45], ['rim','Rim light',0,1.5,.01,.4], ['spark','Highlight band',0,1.5,.01,.6],
  ],
  glsl: `
#define CUSTOM_SHADE
#define FAR 14.
#define NEPS .004
vec3 ringFrame(vec3 p){ p.yz = rot(u_lean)*p.yz; p.xy = rot(u_tilt)*p.xy; return p; }
vec3 map(vec3 p){
  p = ringFrame(p);
  float R = u_radius, ang, r, h;
  if(u_mode < .5){ ang = atan(p.z, p.x) + T*u_spinCycles; r = length(p.xz); h = p.y; }
  else { ang = atan(p.z, p.y) + T*u_spinCycles; r = length(p.yz); h = p.x; }
  ang += u_wobble*sin(h*3. + T*u_wobbleCycles);
  float halfH = u_mode < .5 ? u_tsize*(uTextInk.y*.6 + abs(uTextOff.y)) + .1 : u_tsize*(uTextInk.x*.6 + abs(uTextOff.x)) + .2;
  float bound = max(abs(r - R) - u_depth - .06, abs(h) - halfH);
  if(bound > .25) return vec3(bound*.8, 0., 0.);
  float Lc = TAU*R/u_repeats, arc = ang*R;
  float k = floor(arc/Lc + .5), a = arc - k*Lc, sc;
  vec2 q;
  if(u_mode < .5){ sc = min(u_tsize, Lc*.94/max(uTextInk.x, .01)); q = vec2(-a, h)/sc; }
  else { sc = min(u_tsize, Lc*.9/max(uTextInk.y, .01)); q = vec2(h + (mod(k, 2.) - .5)*u_stagger*sc*uTextInk.x*.4, -a)/sc; }
  float d2 = textSD(q)*sc, dz = abs(r - R) - u_depth;
  float d = length(max(vec2(d2, dz), 0.)) + min(max(d2, dz), 0.);
  return vec3(d*.6, mod(k, u_repeats), 0.);
}
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  vec3 pp = ringFrame(p), nn = ringFrame(n);
  vec3 radial = u_mode < .5 ? normalize(vec3(pp.x, 0., pp.z)) : normalize(vec3(0., pp.y, pp.z));
  float face = smoothstep(.55, .8, abs(dot(nn, radial)));
  vec3 refl = reflect(rd, n);
  vec3 env = mix(pal(u_envShift + uPhase*uPalCycles), pal(u_envShift + .5 + uPhase*uPalCycles), smoothstep(-.6, .6, refl.x));
  env *= .45 + .9*smoothstep(-.4, .8, refl.y);
  env += vec3(1.)*pow(max(1. - abs(refl.y - .3)*5., 0.), 3.)*u_spark;
  vec3 base = pal(u_faceShift + m.y*.13 + uPhase*uPalCycles);
  vec3 col = mix(base*(.35 + .65*clamp(dot(n, normalize(vec3(.4, .7, .6))), 0., 1.)), env, u_chrome);
  col *= mix(1. - u_sideDark, 1., face);
  col += pow(1. - abs(dot(n, rd)), 3.)*u_rim*env;
  return col;
}`
},
textHalftone: {
  name:'Halftone type', kind:'2d', bg:true, text:true, section:'text',
  params:[
    ['tsize','Text size',.2,2.5,.01,.9],
    ['cell','Cell size',.006,.1,.001,.024], ['shape','Shape: dots · squares · lines · crosses',0,3,1,0,I], ['rot','Grid angle',-1.6,1.6,.01,.35],
    ['soft','Softness',0,.5,.005,.1], ['gain','Ink gain',.3,2,.01,1.15], ['bgDots','Background dots',0,1,.01,0],
    ['waveAmp','Wave distortion',0,.3,.002,.04], ['waveFreq','Wave frequency',.5,20,.05,5], ['waveCycles','Wave cycles / loop',-6,6,1,1,I], ['ripple','Ripple from centre',0,1.5,.01,0],
    ['layers','Ink layers',1,3,1,1,I], ['misreg','Misregistration',0,1.5,.01,.4], ['blend','Blend: glow · ink on paper',0,1,1,0,I], ['colorX','Colour across',0,2,.01,.4],
  ],
  glsl: `
vec2 htWarp(vec2 p){
  vec2 w = vec2(sin(p.y*u_waveFreq - T*u_waveCycles), sin(p.x*u_waveFreq*.7 + T*u_waveCycles + 1.3));
  w += normalize(p + 1e-4)*sin(length(p)*u_waveFreq*1.5 - T*u_waveCycles)*u_ripple;
  return p + w*u_waveAmp;
}
float htLayer(vec2 uv, float off, float aa){
  float a = u_rot + off;
  vec2 g = rot(a)*uv/u_cell;
  vec2 id = floor(g) + .5, l = g - id;
  vec2 c = rot(-a)*(id*u_cell);
  float sd = textSD(htWarp(c)/(uTextFit*u_tsize));
  float cov = max(smoothstep(u_soft + .01, -u_soft - .01, sd), u_bgDots*.18);
  float r = clamp(cov*u_gain, 0., 1.4), d;
  if(u_shape < .5) d = length(l) - .52*sqrt(r);
  else if(u_shape < 1.5) d = max(abs(l.x), abs(l.y)) - .5*sqrt(r);
  else if(u_shape < 2.5) d = abs(l.y) - .5*r;
  else d = min(max(abs(l.x) - .5*r*.35, abs(l.y) - .5*r), max(abs(l.y) - .5*r*.35, abs(l.x) - .5*r));
  float k = aa/u_cell;
  return smoothstep(k, -k, d);
}
vec3 image(vec2 uv){
  vec3 col = background(gl_FragCoord.xy/uRes);
  float aa = 2./(uRes.y*uZoom)*1.2;
  for(int i=0; i<3; i++){
    float fi = float(i);
    if(fi >= u_layers) break;
    vec2 o = u_layers > 1.5 ? vec2(fi - 1.)*u_misreg*u_cell*.6 : vec2(0.);
    float m = htLayer(uv + o, fi*.26, aa);
    vec3 c = u_layers > 1.5 ? pal(fi/u_layers + uPhase*uPalCycles) : pal(uv.x*u_colorX + uv.y*u_colorX*.5 + uPhase*uPalCycles);
    col = u_blend > .5 ? mix(col, col*c, m) : (u_layers > 1.5 ? col + c*m*.85 : mix(col, c, m));
  }
  return col;
}`
},
textDissolve: {
  name:'Particle dissolve', kind:'2d', bg:true, text:true, section:'text',
  params:[
    ['tsize','Text size',.2,2.5,.01,.85],
    ['sweepCycles','Dissolve and reform / loop',1,4,1,1,I], ['hold','Hold when formed',0,.8,.01,.25], ['angle','Sweep direction',-3.15,3.15,.01,0], ['width','Sweep width',.05,1.5,.01,.5],
    ['flow','Drift distance',0,1.5,.01,.55], ['turb','Turbulence scale',.3,8,.05,2.6], ['rise','Rise (negative falls)',-1,1,.01,.35],
    ['grain','Particle size',.002,.05,.0005,.008], ['density','Particle density',.1,1,.01,.85], ['ember','Ember glow',0,2.5,.01,1.1], ['sparkle','Sparkle',0,1,.01,.35],
    ['solidShift','Text colour (palette pos)',0,1,.005,0], ['heatShift','Particle colour (palette pos)',0,1,.005,.55],
  ],
  glsl: `
vec3 image(vec2 uv){
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  vec2 dir = vec2(cos(u_angle), sin(u_angle));
  float t = fract(uPhase*u_sweepCycles), tri = 1. - abs(t*2. - 1.);
  tri = clamp((tri - u_hold*.5)/max(1. - u_hold, .05), 0., 1.);
  float S = mix(-1.7, 1.7, smoothstep(0., 1., tri));
  float s = uTextFit*u_tsize, aa = pxEm(u_tsize)*1.5;
  float prog = clamp((S - dot(uv, dir))/u_width, 0., 1.), pe = prog*prog;
  vec3 cc = vec3(cos(T), sin(T), 0.)*.6;
  float an = vnoise3(vec3(uv*u_turb, 0.) + cc)*TAU*2.;
  vec2 disp = (vec2(cos(an), sin(an)) + vec2(0., u_rise) + dir*.4)*u_flow*pe;
  float cov = smoothstep(aa, -aa, textSD((uv - disp)/s));
  vec2 cell = floor(uv/u_grain);
  float keep = prog < .02 ? 1. : step(hash12(cell + floor(pe*5.)*17.), u_density*(1. - pe*.85));
  vec3 solid = pal(u_solidShift + uPhase*uPalCycles), heat = pal(u_heatShift + uPhase*uPalCycles);
  vec3 c = mix(solid, heat*(1. + u_ember*.6), smoothstep(0., .5, prog));
  col = bgOver(col, c, cov*keep);
  col.rgb += heat*step(1. - u_sparkle*.08, hash12(cell*1.3 + floor(uPhase*60.)))*prog*cov*2.;
  col.rgb += heat*u_ember*.3*exp(-abs(prog - .15)*8.)*smoothstep(0., .05, prog)*exp(-max(textSD(uv/s), 0.)/.08);
  return bgDone(col);
}`
},
textSynth: {
  name:'80s chrome title', kind:'2d', bg:true, text:true, section:'text',
  params:[
    ['tsize','Text size',.2,2,.01,.75], ['textY','Text height',-.8,.8,.005,.12],
    ['horizon','Horizon',-.9,.5,.005,-.2], ['gridDensity','Grid density',3,40,.1,12], ['gridScroll','Grid scroll (cells / loop)',0,24,1,6,I], ['gridW','Grid line width',.005,.15,.001,.03], ['gridGlow','Grid glow',0,2,.01,.8],
    ['sunSize','Sun size',0,.9,.005,.42], ['sunY','Sun height',-.3,.6,.005,.02], ['sunStripes','Sun stripes',0,16,1,7,I], ['stripeScroll','Stripe scroll / loop',0,4,1,1,I],
    ['mountains','Mountains',0,1,.01,.6], ['stars','Stars',0,1,.01,.5],
    ['outline','Outline width',0,.12,.001,.03], ['chromeBands','Chrome bands',.5,4,.01,1], ['shine','Shine sweeps / loop',0,4,1,1,I],
    ['textShift','Text colour (palette pos)',0,1,.005,.5], ['outlineShift','Outline colour (palette pos)',0,1,.005,0],
    ['gridShift','Grid colour (palette pos)',0,1,.005,0], ['sunShift','Sun colour (palette pos)',0,1,.005,0],
  ],
  glsl: `
vec3 image(vec2 uv){
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float hz = u_horizon, ar = uRes.x/uRes.y;
  vec4 sky0 = col;
  if(uv.y > hz && u_stars > 0.){ vec2 sc = floor(uv*90.); float h = hash12(sc); col.rgb += vec3(1.)*step(1. - u_stars*.035, h)*(.55 + .45*sin(T*2. + h*40.))*smoothstep(hz, hz + .5, uv.y); }
  if(u_sunSize > 0. && uv.y > hz){
    vec2 sp = uv - vec2(0., hz + u_sunY);
    float sd = length(sp) - u_sunSize;
    vec3 sc = mix(pal(u_sunShift + uPhase*uPalCycles), pal(u_sunShift + .3 + uPhase*uPalCycles), smoothstep(u_sunSize, -u_sunSize, sp.y));
    float stripes = 1.;
    if(u_sunStripes > 0.){
      float bot = max(hz, hz + u_sunY - u_sunSize), top = hz + u_sunY + u_sunSize;
      float yv = (uv.y - bot)/max(top - bot, 1e-3);
      float band = fract(yv*u_sunStripes*1.6 - uPhase*u_stripeScroll);
      stripes = yv > .62 ? 1. : step((.62 - yv)*1.1, band);
    }
    col = bgOver(col, sc, smoothstep(.004, -.004, sd)*stripes);
    col.rgb += sc*exp(-max(sd, 0.)*6.)*.22;
  }
  if(u_mountains > 0. && uv.y > hz){
    float mh = hz + u_mountains*(.13*vnoise3(vec3(uv.x*3., 0., 1.)) + .06*vnoise3(vec3(uv.x*9., 0., 2.)))*smoothstep(.15, .9, abs(uv.x)/ar*1.3);
    if(uv.y < mh) col = bgOver(col, sky0*.18, .92);
  }
  vec3 gc = pal(u_gridShift + uPhase*uPalCycles);
  if(uv.y < hz){
    float z = .35/max(hz - uv.y, 1e-3);
    vec2 g = vec2(uv.x*z, z)*u_gridDensity*.1 + vec2(0., uPhase*u_gridScroll);
    vec2 dl = .5 - abs(fract(g) - .5), fw = fwidth(g);
    vec2 lm = 1. - smoothstep(vec2(u_gridW), vec2(u_gridW) + fw*1.5, dl);
    float fog = exp(-z*.07);
    col = bgOver(col*.35, gc*1.1, max(lm.x, lm.y)*fog);
    col.rgb += gc*max(lm.x, lm.y)*u_gridGlow*.4*fog;
  }
  col.rgb += gc*exp(-abs(uv.y - hz)*25.)*u_gridGlow*.45;
  float s = uTextFit*u_tsize, aa = pxEm(u_tsize)*1.2;
  vec2 q = (uv - vec2(0., u_textY))/s;
  float d = textSD(q);
  float yy = fract(q.y/max(uTextInk.y, .1)*u_chromeBands + .5);
  vec3 cTop = mix(vec3(1.), pal(u_textShift + uPhase*uPalCycles), smoothstep(.5, 1., yy));
  vec3 cBot = mix(pal(u_textShift + .5 + uPhase*uPalCycles)*.2, pal(u_textShift + .55 + uPhase*uPalCycles)*1.2, smoothstep(.5, 0., yy));
  vec3 tc = yy > .5 ? cTop : cBot;
  if(u_shine > 0.){ float sw = fract(uPhase*u_shine)*3. - 1.5; tc += vec3(1.)*exp(-pow((q.x + q.y*.5)/max(uTextInk.x*.5, .1) - sw, 2.)*40.)*.8; }
  vec3 oc = pal(u_outlineShift + uPhase*uPalCycles);
  float fillM = smoothstep(aa, -aa, d + u_outline), allM = smoothstep(aa, -aa, d);
  col.rgb += oc*exp(-max(d, 0.)/.08)*.35;
  col = bgOver(col, oc*1.2, allM - fillM);
  col = bgOver(col, tc, fillM);
  return bgDone(col);
}`
},
});

/* text presets: 6 per text visualizer, appended to PRESETS so the banks pick them up */
const TP = (name, scene, txt, p, pal, bg, g)=>({name, scene, txt, p, pal:{mode:1, stops:pal}, bg:Object.assign({mode:0, shift:0, cycles:0}, bg), g:Object.assign({loop:12, palCycles:0, stopSoft:.8, grain:.02, zoom:1}, g || {})});
const BG_BLACK = {c0:'#000000', c1:'#000000'};
PRESETS.push(
  TP('Contour echo','textEcho',{str:'TEXT',font:'Rubik Mono One'},{},['#f5ff3d','#8dff4a','#28e0ff','#5a6bff','#ff4fd8','#ff3d6e'],BG_BLACK,{palCycles:1}),
  TP('Retro stack','textEcho',{str:'RETRO',font:'Archivo Black'},{copies:12,spacing:.03,angle:-1.5708,wave:0,shrink:.02,front:1,colorPer:0,lineW:.018,chroma:0,glow:.8},['#9dff3a','#1f7a12','#d8ffb0','#4aff2e'],{c0:'#0c2a08',c1:'#020a01'}),
  TP('Ripple tunnel','textEcho',{str:'WAVE',font:'Bungee'},{copies:40,spacing:.012,angle:0,wave:.3,waveFreq:.5,shrink:.045,flow:3,colorPer:.02,occlude:.6,front:0},['#ff71ce','#01cdfe','#05ffa1','#b967ff','#fffb96'],{c0:'#12002a',c1:'#000000'},{palCycles:1}),
  TP('Rainbow spill','textEcho',{str:'BLEND',font:'Anton'},{copies:30,spacing:.025,angle:-2.4,wave:.2,colorPer:.03,front:1,lineW:.03,chroma:0,glow:0,fade:0},['#ef476f','#ffd166','#06d6a0','#118ab2','#073b4c'],{c0:'#f4efe6',c1:'#e8e0d2'}),
  TP('Ghost trail','textEcho',{str:'ECHO',font:'Bebas Neue'},{copies:8,spacing:.09,angle:0,shrink:-.02,wave:0,fade:.8,flow:1,colorPer:.08,occlude:.4},['#0b132b','#5bc0be','#e0fbfc','#9bb1ff'],{c0:'#0b0a18',c1:'#020205'}),
  TP('Spiral bloom','textEcho',{str:'SPIRAL',font:'Orbitron'},{copies:36,spacing:0,wave:0,shrink:.05,swirl:.06,flow:2,front:1,colorPer:.025,lineW:.016},['#2a0845','#ff2e63','#ff8a00','#ffd56b','#6a2c70'],{c0:'#1a0630',c1:'#04010a'},{palCycles:1}),

  TP('Neon sign','textNeon',{str:'TEXT',font:'Playfair Display'},{},['#29e7ff','#1a7dff'],{c0:'#03101e',c1:'#000308'}),
  TP('Late night','textNeon',{str:'open\nlate',font:'Pacifico'},{tsize:.85,inset:.035,tube:.026,letterHue:.5,flicker:.3,broken:.1,reflect:.5,floorY:-.6},['#ff3df2','#29e7ff'],{c0:'#120818',c1:'#05020a'},{stopSoft:0}),
  TP('Broken motel','textNeon',{str:'MOTEL',font:'Anton'},{inset:.06,double:1,broken:.45,flicker:.85,flickRate:40,glow:1.3},['#ff2a10','#ff7a1e'],{c0:'#160404',c1:'#030000'}),
  TP('Power on','textNeon',{str:'HELLO',font:'Orbitron'},{seq:1,flicker:.15,broken:0,plate:.35,inset:.04},['#39ff14','#0aff9d'],{c0:'#04120a',c1:'#000000'}),
  TP('Fire sign','textNeon',{str:'FIRE',font:'Rubik Mono One'},{letterHue:.25,glow:1.6,glowSize:.3,core:.9,inset:.07,broken:.1},['#ff2a00','#ffb000','#ff5a00'],{c0:'#1a0500',c1:'#000000'}),
  TP('Rainbow strip','textNeon',{str:'COLOUR',font:'Space Grotesk'},{letterHue:.17,double:1,reflect:.4,flicker:.2,broken:.05},['#ff2d95','#ffb000','#20e3b2','#2f6bff','#b84dff'],{c0:'#0b0a18',c1:'#020205'},{stopSoft:.3}),

  TP('Tech glitch','textGlitch',{str:'TECH',font:'Orbitron'},{},['#3ad8ff','#8af0ff'],{c0:'#00060c',c1:'#000000'}),
  TP('Data corrupt','textGlitch',{str:'ERROR',font:'Press Start 2P'},{fill:0,amount:.6,events:12,eventLen:.5,blocks:.7,dropout:.4,rgb:.06,tsize:.7},['#ff2040','#ffffff'],BG_BLACK,{stopSoft:0}),
  TP('VHS','textGlitch',{str:'PLAY',font:'Bebas Neue'},{fill:0,jitter:.03,rgb:.03,scan:.55,scanFreq:220,events:3,eventLen:.15,glow:.4},['#f0f0f0','#d8d8ff'],{c0:'#0a0c2a',c1:'#020310'},{grain:.1}),
  TP('Outline static','textGlitch',{str:'SIGNAL',font:'Space Grotesk'},{fill:1,slices:60,amount:.25,events:10,eventLen:.45,glow:.5},['#c6ff00','#00ffa3'],BG_BLACK),
  TP('Hard cut','textGlitch',{str:'CUT',font:'Anton'},{fill:0,slices:6,amount:.9,events:8,eventLen:.25,rgb:.1,dropout:.15,blocks:.1},['#ff2bd6','#ff8ae8'],{c0:'#14001a',c1:'#000000'}),
  TP('Soft shimmer','textGlitch',{str:'DREAM',font:'Pacifico'},{fill:0,jitter:.02,amount:.12,events:16,eventLen:.7,rgb:.02,scan:.15,glow:.3,dropout:.05,blocks:0},['#ff9cee','#7afcff'],{c0:'#e6dcff',c1:'#cfc0f5'}),

  TP('Text ring','textRing',{str:'BLEND',font:'Rubik Mono One'},{},['#7a5cff','#ff6a2a','#c8c0ff','#ff3d6e'],BG_BLACK,{elev:.15}),
  TP('Rolling chrome','textRing',{str:'BLENDED',font:'Archivo Black'},{mode:1,repeats:5,radius:1,tsize:.36,tilt:0,lean:0,wobble:0,chrome:.95,depth:.08,envShift:0,sideDark:.3},['#8fc7ff','#ffb347'],{c0:'#121418',c1:'#000000'},{stopSoft:1}),
  TP('Slot machine','textRing',{str:'WIN',font:'Bungee'},{mode:1,repeats:6,stagger:1,spinCycles:2,chrome:.35,tilt:0,lean:.2,wobble:0},['#ff5fa2','#ffe3f1','#7afcff','#feff9c'],{c0:'#1a0630',c1:'#04010a'}),
  TP('Halo','textRing',{str:'ORBIT · ',font:'Space Grotesk'},{repeats:1,radius:1.3,tsize:.3,depth:.04,tilt:.15,lean:.9,chrome:.3,wobble:0},['#d4a017','#fff3b0','#5c4314','#8a6d1e'],{c0:'#0d0a04',c1:'#000000'}),
  TP('Gyre','textRing',{str:'WAVE',font:'Anton'},{repeats:3,wobble:.4,wobbleCycles:3,chrome:.7},['#ff2d95','#ffb000','#20e3b2','#2f6bff','#b84dff'],{c0:'#0b0a18',c1:'#020205'}),
  TP('Ice drum','textRing',{str:'COLD',font:'Orbitron'},{mode:1,repeats:4,lean:.35,tilt:0,chrome:1,wobble:0},['#5bc0be','#e0fbfc','#1c2541','#9bb1ff'],{c0:'#0b132b',c1:'#000000'}),

  TP('Halftone','textHalftone',{str:'a',font:'Playfair Display'},{layers:3,misreg:1.1,tsize:1.05,cell:.013,soft:.015,gain:1.05,waveAmp:.025},['#ff3df2','#29e7ff','#f5ff3d'],BG_BLACK),
  TP('Wave lines','textHalftone',{str:'W',font:'Anton'},{shape:2,waveAmp:.12,waveFreq:3,cell:.018,tsize:.8,blend:1,rot:0},['#141414','#ff3d8a'],{c0:'#f4efe6',c1:'#e8e0d2'}),
  TP('Pop print','textHalftone',{str:'POP',font:'Bungee'},{layers:3,blend:1,misreg:.4,cell:.022},['#00b7ff','#ff2fa0','#ffe600'],{c0:'#fbf8f2',c1:'#f1ece2'}),
  TP('Pixel squares','textHalftone',{str:'PIXEL',font:'Press Start 2P'},{shape:1,cell:.03,waveAmp:0,rot:0,soft:.02},['#c6ff00','#00ffa3','#00b3ff','#ff00e6'],BG_BLACK),
  TP('Crosshatch','textHalftone',{str:'TYPE',font:'Anton'},{shape:3,rot:.785,waveAmp:.03,cell:.02,colorX:0},['#f4f4f4','#f4f4f4'],BG_BLACK),
  TP('Ripple dots','textHalftone',{str:'O',font:'Rubik Mono One'},{ripple:.9,waveAmp:.15,tsize:.85,colorX:1,bgDots:.4},['#2a0845','#ff2e63','#ff8a00','#ffd56b'],{c0:'#0d0418',c1:'#000000'},{palCycles:1}),

  TP('Ash drift','textDissolve',{str:'LOST',font:'Playfair Display'},{},['#cfe3ff','#8fb0ff','#ff9a4a','#ff5a1a'],{c0:'#05070e',c1:'#000000'}),
  TP('Sand','textDissolve',{str:'DUNE',font:'Anton'},{ember:0,sparkle:0,flow:.8,rise:-.25,grain:.006,turb:1.6,solidShift:0,heatShift:.5},['#e8c08a','#c08a4a','#a0612a','#f0d8a8'],{c0:'#2a1a0e',c1:'#0e0805'}),
  TP('Pixel fire','textDissolve',{str:'e',font:'Rubik Mono One'},{grain:.025,rise:.8,flow:.7,tsize:.85,ember:1.6,density:.7},['#ffd000','#ff9000','#ff3000','#ff6a00'],{c0:'#120200',c1:'#000000'}),
  TP('Wind','textDissolve',{str:'GONE',font:'Bebas Neue'},{angle:3.1416,rise:0,flow:1.2,turb:1.2,ember:0,sparkle:.1},['#f4f4f4','#9a9a9a'],{c0:'#1a1a1a',c1:'#050505'}),
  TP('Stardust','textDissolve',{str:'DREAM',font:'Pacifico'},{sparkle:1,grain:.005,rise:.15},['#ff71ce','#01cdfe','#05ffa1','#b967ff'],{c0:'#12002a',c1:'#000000'}),
  TP('Burn','textDissolve',{str:'BURN',font:'Orbitron'},{sweepCycles:2,width:.2,ember:2,hold:.1},['#ffe0a0','#ff2a00','#ff7a00','#ffd000'],BG_BLACK),

  TP('80s title','textSynth',{str:'BLEND',font:'Rubik Mono One'},{},['#ff2bd6','#ffb347','#2bd2ff','#7a2bff'],{c0:'#0b0420',c1:'#5a1060'}),
  TP('Outrun','textSynth',{str:'OUTRUN',font:'Bungee'},{sunStripes:10,sunSize:.55,mountains:.9,textY:.3,textShift:.25,outlineShift:.5},['#2a0845','#ff2e63','#ff8a00','#ffd56b','#6a2c70'],{c0:'#1a0630',c1:'#ff2e63'}),
  TP('Cyber grid','textSynth',{str:'RETRO',font:'Archivo Black'},{sunSize:0,mountains:0,gridDensity:20,textY:0,textShift:0,stars:0},['#39ff14','#0a3d00','#b6ff9a','#39ff14'],{c0:'#020c02',c1:'#0a2a06'}),
  TP('Arcade','textSynth',{str:'PLAYER 1',font:'Press Start 2P'},{sunSize:.3,stars:1,tsize:.6,chromeBands:2},['#ef476f','#ffd166','#06d6a0','#118ab2'],{c0:'#03051a',c1:'#14082e'}),
  TP('Miami','textSynth',{str:'Miami',font:'Pacifico'},{mountains:.4,textY:.2,tsize:.85,outline:.02},['#ff71ce','#ffd2a6','#01cdfe','#b967ff'],{c0:'#2a0a40',c1:'#ff71ce'}),
  TP('Ice horizon','textSynth',{str:'ARCTIC',font:'Orbitron'},{gridScroll:12,sunStripes:4,textShift:.25,mountains:.8},['#0b132b','#5bc0be','#e0fbfc','#9bb1ff'],{c0:'#050a1a',c1:'#3a5a9a'}),
);

/* fonts available to text visualizers: some are inside the page, the rest come from Google Fonts (11a-fonts.js) */
const TEXT_FONT_GROUPS = {
  'Modern sans': ['Space Grotesk', 'Syne', 'Manrope', 'Outfit', 'Plus Jakarta Sans', 'Bricolage Grotesque', 'Archivo Black'],
  'Poster & condensed': ['Anton', 'Bebas Neue', 'Oswald', 'Barlow Condensed', 'Big Shoulders Display', 'Fjalla One', 'Staatliches'],
  'Futuristic': ['Unbounded', 'Orbitron', 'Audiowide', 'Michroma', 'Oxanium', 'Chakra Petch', 'Syncopate'],
  'Mono & pixel': ['Space Mono', 'IBM Plex Mono', 'Major Mono Display', 'Rubik Mono One', 'Silkscreen', 'Press Start 2P', 'VT323'],
  'Editorial & serif': ['Playfair Display', 'Bodoni Moda', 'Fraunces', 'DM Serif Display', 'Abril Fatface', 'Cinzel'],
  'Graphic & stencil': ['Bungee', 'Monoton', 'Black Ops One', 'Rubik Glitch', 'Rubik Wet Paint', 'Bungee Shade', 'Dela Gothic One'],
  'Hand & gothic': ['Pacifico', 'Permanent Marker', 'Bangers', 'Luckiest Guy', 'Creepster', 'Pirata One', 'UnifrakturCook'],
  'System': ['Arial Black'],
};
const TEXT_FONTS = Object.values(TEXT_FONT_GROUPS).flat();
const FONT_WEIGHT = {'Space Grotesk': '700', 'Syne': '800', 'Manrope': '800', 'Outfit': '900', 'Plus Jakarta Sans': '800', 'Bricolage Grotesque': '800', 'Oswald': '700', 'Barlow Condensed': '900', 'Big Shoulders Display': '900', 'Unbounded': '800', 'Orbitron': '900', 'Oxanium': '800', 'Chakra Petch': '700', 'Syncopate': '700', 'Space Mono': '700', 'IBM Plex Mono': '700', 'Silkscreen': '700', 'Playfair Display': '900', 'Bodoni Moda': '900', 'Fraunces': '900', 'Cinzel': '900', 'UnifrakturCook': '700'};
let FONTS_OUT = new Set();   // families an export does without: they were still loading when it started, and mustn't turn up halfway
const SAFE_IMAGE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/;
const TEXT_DEFAULT = {str:'TEXT', font:'Anton', track:.02, lineH:1, x:0, y:0, useImage:0, image:'', imgThresh:.5, imgInvert:0};   // image: a downscaled PNG data URL

/* Gradient type: raymarched puffy 3D text shaded with the same cyclic-gradient
   method as Flower (facing ratio + position + part -> palette, cycling per loop). */
SCENES.textBloom = {
  name:'Gradient type', kind:'3d', text:true, section:'text', steps:200, step:.7,
  cam:{dist:6, fov:2.4, target:[0,0,0]},
  params:[
    ['tsize','Text size',.2,1.6,.01,1],
    ['depth','Letter depth',.02,.6,.005,.16], ['round','Edge rounding',0,.2,.002,.07], ['inflate','Inflate',0,.08,.001,.015],
    ['spinCycles','Spin cycles / loop',-4,4,1,0,I], ['spinHold','Spin: pause when facing',0,1,.01,.5], ['swing','Swing',0,1.2,.01,.35], ['swingCycles','Swing cycles / loop',0,6,1,1,I],
    ['nod','Nod',0,.8,.01,.15], ['nodCycles','Nod cycles / loop',0,6,1,1,I],
    ['bob','Letter bob',0,.4,.002,.08], ['bobCycles','Bob cycles / loop',0,8,1,2,I], ['bobPhase','Bob delay per letter',0,3.2,.01,.7],
    ['wave','Flag wave',0,.4,.002,0], ['waveFreq','Wave frequency',.2,6,.05,1.5], ['waveCycles','Wave cycles / loop',-6,6,1,1,I],
    ['twist','Twist',-2,2,.01,0], ['twistCycles','Twist oscillations / loop (0 = fixed)',0,6,1,0,I],
    ['twistHold','Twist: pause when straight',0,1,.01,.6], ['bend','Bend into an arc',0,.6,.005,0],
    ['coordX','Colour along text',-2,2,.01,.5], ['coordY','Colour up the letters',-2,2,.01,0], ['coordZ','Colour through depth',-2,2,.01,.4],
    ['idStep','Colour step per letter',0,1,.005,.15],
  ],
  glsl: `
#define NEPS .006
vec3 map(vec3 p){
  // spin: each turn is eased so it lingers facing the camera and moves quickly past the back
  float sp = uPhase*u_spinCycles, se = fract(sp), s1 = se*se*(3. - 2.*se), s2 = s1*s1*(3. - 2.*s1);
  se = u_spinHold < .5 ? mix(se, s1, u_spinHold*2.) : mix(s1, s2, u_spinHold*2. - 1.);
  p.xz = rot(TAU*(floor(sp) + se) + sin(T*u_swingCycles)*u_swing)*p.xz;
  p.yz = rot(sin(T*u_nodCycles)*u_nod)*p.yz;
  float ar = uRes.x/uRes.y;
  float sc = u_tsize*min(5.*ar*.9/max(uTextInk.x, .1), 3.2/max(uTextInk.y, .1));   // scene units per em
  vec3 q = p/sc;
  if(u_bend > .01){ float R = 1./u_bend; vec2 c = vec2(q.x, q.z + R); q = vec3(atan(c.x, c.y)*R, q.y, length(c) - R); }
  // twist oscillation: time is eased per half swing so it lingers straight-on (readable) and moves quickly through the twist
  float tw = 1.;
  if(u_twistCycles > 0.){
    float s = T*u_twistCycles/PI, e = fract(s), e1 = e*e*(3. - 2.*e), e2 = e1*e1*(3. - 2.*e1);
    e = u_twistHold < .5 ? mix(e, e1, u_twistHold*2.) : mix(e1, e2, u_twistHold*2. - 1.);
    tw = sin(PI*(floor(s) + e));
  }
  q.yz = rot(q.x*u_twist*tw)*q.yz;
  q.y += sin(q.x*u_waveFreq - T*u_waveCycles)*u_wave;
  q.z += cos(q.x*u_waveFreq*.7 - T*u_waveCycles)*u_wave*.6;
  vec3 hb = vec3(uTextInk*.5 + u_bob + .25, u_depth + .25);
  float bb = length(max(abs(q - vec3(uTextOff, 0.)) - hb, 0.));
  if(bb > .3) return vec3(bb*sc*.8, 0., 0.);
  // per-letter bob: test the nearest letter and its neighbours at their own offsets
  float idc = textId(q.xy), d2 = 1e9, idSel = idc;
  for(int k=-1; k<=1; k++){
    float kid = idc + float(k);
    if(kid < 0. || kid > uCharCount - .5) continue;
    vec2 qq = q.xy - vec2(0., sin(T*u_bobCycles - kid*u_bobPhase)*u_bob);
    if(abs(textId(qq) - kid) > .5) continue;
    float dd = textSD(qq);
    if(dd < d2){ d2 = dd; idSel = kid; }
  }
  if(d2 > 1e8) d2 = textSD(q.xy);
  float r = min(u_round, u_depth*.95);
  vec2 w = vec2(d2 + r, abs(q.z) - u_depth + r);
  float d = length(max(w, 0.)) + min(max(w.x, w.y), 0.) - r - u_inflate;
  float coord = q.x/max(uTextInk.x, .1)*u_coordX + q.y/max(uTextInk.y, .1)*u_coordY + q.z/max(u_depth, .01)*u_coordZ*.5;
  return vec3(d*sc*.6, coord, idSel*u_idStep);
}`
};
PRESETS.push(
  TP('Gradient type','textBloom',{str:'BLOOM',font:'Archivo Black'},{},['#ff4f7a','#f3eee8','#3f9a1e','#4468ee','#0b1020','#c8103c'],{c0:'#d9dcef',c1:'#d4d8ec'},{loop:16,palCycles:4,stopSoft:.65,fres:.9,coord:.5,idMix:1,light:.08,ao:.35,elev:.1,grain:.015}),
  TP('Nocturnal type','textBloom',{str:'NIGHT',font:'Bungee'},{twist:.4,twistCycles:1,swing:.25,bob:.05,depth:.2},['#1c1a6e','#ff2a14','#ff7a1e','#c8d04a','#ff6a1c','#e0142a','#0a0820'],{c0:'#04030a',c1:'#1a2470'},{loop:16,palCycles:5,stopSoft:.7,fres:.85,coord:.45,idMix:1,light:.05,ao:.25,grain:.02}),
  TP('Thorns type','textBloom',{str:'WILD',font:'Rubik Mono One'},{wave:.15,waveCycles:2,bob:.04,swing:.2,depth:.12},['#ff2a2a','#ff8a1a','#ffd23a','#f6f2ff','#3a5cff','#22a65e','#ff4fd0'],{mode:1,c0:'#ff3a5a',c1:'#f0a060',shift:.45,cycles:6},{loop:24,palCycles:12,stopSoft:.7,fres:.75,coord:.55,idMix:1,light:.1,ao:.35,grain:.02}),
  TP('Candy ribbon','textBloom',{str:'sweet',font:'Pacifico'},{round:.1,inflate:.03,bend:.25,spinCycles:1,swing:0,bob:.06,depth:.14},['#ff5fa2','#ffe3f1','#7afcff','#feff9c','#ff9cee'],{c0:'#fff0f7',c1:'#e8dcff'},{loop:16,palCycles:3,stopSoft:.8,fres:1.1,coord:.3,idMix:1,light:.15,ao:.4,elev:.25,grain:.012}),
  TP('Contour bands','textBloom',{str:'FLOW',font:'Anton'},{round:.12,inflate:.02,depth:.2,swing:.5,bob:0,coordX:0,coordZ:0,idStep:0},['#0a0a0a','#f4f4f4','#5a6bff'],{c0:'#101014',c1:'#000000'},{loop:12,palCycles:6,stopSoft:.15,fres:2.4,coord:0,idMix:0,light:0,ao:.3,grain:.015}),
  TP('Petal twist','textBloom',{str:'TWIST',font:'Orbitron'},{twist:1.2,twistCycles:1,spinCycles:1,swing:0,nod:.1,bob:0,depth:.14},['#ff3a7a','#f2c6ff','#3a7cff','#17603a','#ff7a2a','#0a0a14','#d8a0ff'],{c0:'#d8dcef',c1:'#d4d8ec'},{loop:20,palCycles:4,stopSoft:.55,fres:.5,coord:1,idMix:.6,light:.12,ao:.4,grain:.015}),
);

/* Word warp: a remix of the app's own techniques - Petal vortex's tunnel flight,
   beat kicks, flash wave and warp streaks; Chrome text ring's circular text;
   Flower's facing-ratio gradient; Neon sign's per-letter flicker. */
SCENES.wordWarp = {
  name:'Word warp', kind:'3d', groups:{rings:'Shape'}, custom:true, text:true, section:'text', steps:190, step:.65,
  cam:{dist:.01, fov:1.3, target:[0,0,0]},
  params:[
    ['rings','Rings per loop',4,30,1,12,I], ['spacing','Ring spacing',.3,2,.01,.9], ['radius','Ring radius',.4,2,.01,1.1],
    ['repeats','Words per ring',1,6,1,2,I], ['tsize','Letter size',.08,1,.005,.32], ['depth','Letter depth',.01,.3,.005,.06],
    ['maxSpin','Fastest ring spin (cycles / loop)',0,6,1,2,I], ['twist','Twist between rings',0,3.2,.01,.5], ['rollCycles','Tunnel roll cycles / loop',-4,4,1,1,I],
    ['breathe','Breathing',0,.6,.005,.2], ['breathCycles','Breaths per loop',0,8,1,2,I], ['waves','Breath waves down the tunnel',0,6,1,2,I],
    ['beats','Beats per loop',0,32,1,8,I], ['kickDecay','Beat decay',1,20,.1,6], ['pop','Ring pop on beat',0,.6,.005,.2],
    ['flash','Flash wave',0,2,.01,1], ['flashSharp','Flash wave sharpness',.2,4,.01,1.1], ['waveRange','Flash wave reach',2,30,.1,12],
    ['flicker','Letter flicker',0,1,.01,0], ['accentFrac','Glowing rings',0,1,.01,.25], ['glow','Glow',0,3,.01,1.2], ['glowFall','Glow tightness',3,40,.5,10],
    ['fres','Facing ratio → colour',-3,3,.01,.8], ['ringColor','Colour cycles down the tunnel',0,8,1,2,I], ['idStep','Colour step per letter',0,1,.005,.08],
    ['accentShift','Glow colour (palette pos)',0,1,.005,.5], ['rim','Rim light',0,1.5,.01,.4], ['fog','Depth fade',0,.4,.005,.06],
    ['streaks','Warp streaks',0,200,1,80,I], ['streakAmt','Streak brightness',0,2,.01,.7], ['core','End-of-tunnel light',0,2,.01,.8],
  ],
  glsl: `
#define CUSTOM_SHADE
#define SCENE_GLOW
#define SCENE_BG
#define FAR 30.
#define NEPS .003
float gGlowD = 1e9, gFlare = 0., gLetter = 0.;
float beatKick(){ return u_beats > 0. ? exp(-fract(uPhase*u_beats)*u_kickDecay) : 0.; }
vec3 map(vec3 p){
  float sp = u_spacing, M = u_rings;
  p.xy = rot(T*u_rollCycles)*p.xy;
  float z = p.z - uPhase*M*sp;                 // rings fly toward the camera, M rings per loop
  float id0 = round(z/sp);
  float r = length(p.xy), ang0 = atan(p.y, p.x);
  float kick = beatKick(), front = -fract(uPhase*max(u_beats, 1.))*u_waveRange;
  vec3 res = vec3(1e9, 0., 0.);
  gGlowD = 1e9;
  for(int k=-1; k<=1; k++){
    float id = id0 + float(k), m = mod(id, M);
    vec3 h = hash33(vec3(m, 7.3, 1.9));
    float spin = floor((h.x*2. - 1.)*(u_maxSpin + .999));
    if(spin == 0. && u_maxSpin > 0.) spin = h.x > .5 ? 1. : -1.;
    float zl = z - id*sp;
    float R = u_radius*(1. + u_breathe*sin(T*u_breathCycles - m*TAU*u_waves/M) + u_pop*kick);
    float Lc = TAU*R/u_repeats;
    float sc = min(u_tsize, Lc*.92/max(uTextInk.x, .01));
    float arc = (ang0 + T*spin + m*u_twist)*R;
    float a = arc - floor(arc/Lc + .5)*Lc;
    vec2 q = vec2(-a, r - R)/sc;                // letters stand upright around the ring, tops outward
    float d2 = textSD(q)*sc, dz = abs(zl) - u_depth;
    float d = length(max(vec2(d2, dz), 0.)) + min(max(d2, dz), 0.);
    float acc = step(h.y, u_accentFrac);
    float zr = id*sp + uPhase*M*sp;
    float fl = u_beats > 0. ? u_flash*exp(-pow((zr - front)*u_flashSharp, 2.)) : 0.;
    if(d < res.x){ res = vec3(d, m, acc*10. + h.z); gFlare = fl; gLetter = textId(q); }
    if(acc > .5 || fl > .35) gGlowD = min(gGlowD, d + gMarchT*u_fog*.5 + (acc > .5 ? 0. : (1. - fl)*.3));
  }
  return vec3(res.x*.8, res.yz);
}
float sceneGlowFall(){ return u_glowFall; }
vec3 sceneGlowColor(){ return pal(u_accentShift + uPhase*uPalCycles)*u_glow*.8; }
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  float fr = 1. - abs(dot(n, rd));
  bool acc = m.z >= 10.;
  float ringCol = m.y/u_rings*u_ringColor;
  vec3 col = pal(fr*u_fres + ringCol + gLetter*u_idStep + uPhase*uPalCycles);
  col *= .55 + .55*abs(dot(n, normalize(vec3(.4, .7, .6))));
  vec3 accC = pal(u_accentShift + ringCol + uPhase*uPalCycles);
  if(acc) col = accC*1.3 + fr*fr*.4;
  float fk = floor(uPhase*max(u_beats, 1.)*4.);
  col *= mix(1., step(.3, hash11(gLetter*7.1 + m.y*3.3 + fk)), u_flicker);
  col += accC*gFlare*(.6 + fr);
  col += pow(fr, 3.)*u_rim*pal(u_accentShift + .25 + uPhase*uPalCycles);
  return col*exp(-gMarchT*u_fog);
}
vec3 sceneBackground(vec2 uv, vec3 rd){
  vec3 col = background(gl_FragCoord.xy/uRes);
  uv = rot(-T*u_rollCycles)*uv;
  float r = length(uv), a = atan(uv.y, uv.x), kick = beatKick();
  if(u_streaks > 0.){
    float N = u_streaks, z = 1./max(r, .002), px = 2./uRes.y;
    float i0 = floor(a/TAU*N + .5);
    for(int k=-1; k<=1; k++){
      float id = mod(i0 + float(k), N);
      float ang = (id + (hash11(id*1.7) - .5)*.8)/N*TAU;
      float d = abs(mod(a - ang + PI, TAU) - PI)*r/px;
      float sd = fract(z*.35 + uPhase*u_rings*.5 + hash11(id*3.1));
      float c = exp(-d*d/1.6)*smoothstep(0., .05, sd)*smoothstep(.55, .45, sd)*(.35 + .65*hash11(id*5.3));
      col += pal(hash11(id*2.3)*.6 + r*.4 + uPhase*uPalCycles)*c*u_streakAmt*smoothstep(.05, .5, r);
    }
  }
  vec3 cc = pal(u_accentShift + uPhase*uPalCycles);
  col += cc*u_core*(1. + 2.2*kick)*(exp(-r*r*40.) + .25*exp(-r*5.));
  col += vec3(1.)*u_core*(1. + kick)*exp(-r*r*260.)*.8;
  return col;
}`
};
PRESETS.push(
  TP('Word warp','wordWarp',{str:'WARP',font:'Archivo Black'},{},['#ff2d95','#ffb000','#20e3b2','#2f6bff','#b84dff'],{c0:'#0b0616',c1:'#000000'},{loop:16,palCycles:1}),
  TP('Hypnotic','wordWarp',{str:'LOOP',font:'Rubik Mono One'},{rings:16,spacing:.6,maxSpin:3,beats:0,accentFrac:0,streaks:0,core:.3,fres:2,ringColor:0,idStep:0,breathe:.1},['#f4f4f4','#0a0a0a'],{c0:'#000000',c1:'#000000'},{loop:12,stopSoft:.1}),
  TP('Rave tunnel','wordWarp',{str:'BASS',font:'Bungee'},{beats:16,pop:.35,flash:2,flicker:.5,maxSpin:4,accentFrac:.35},['#c6ff00','#00ffa3','#00b3ff','#ff00e6','#fffb00'],{c0:'#05000a',c1:'#000000'},{loop:12,palCycles:2}),
  TP('Sunset drive','wordWarp',{str:'drive',font:'Pacifico'},{breathe:.35,beats:4,repeats:3,tsize:.28,twist:.2},['#2a0845','#ff2e63','#ff8a00','#ffd56b','#6a2c70'],{c0:'#1a0630',c1:'#04010a'},{loop:16,palCycles:1}),
  TP('Data ring','wordWarp',{str:'DATA 01',font:'Press Start 2P'},{repeats:3,tsize:.2,rings:20,spacing:.5,flicker:.6,beats:8,ringColor:1},['#39ff14','#0a3d00','#b6ff9a','#00ff9d'],{c0:'#010801',c1:'#000000'},{loop:12}),
  TP('Gold coins','wordWarp',{str:'GOLD',font:'Playfair Display'},{depth:.15,maxSpin:1,twist:0,radius:.8,beats:0,accentFrac:.3,fog:.1,streaks:30,breathe:.05},['#1a1206','#5c4314','#d4a017','#fff3b0','#8a6d1e'],{c0:'#0d0a04',c1:'#000000'},{loop:16}),
);


/* Text forms (#232): Type marquee, Topo type, Letter reveal and Drip type. */
Object.assign(SCENES, {
textMarquee: {
  name:'Type marquee', kind:'2d', bg:true, text:true, section:'text',
  params:[
    ['tsize','Row height',.05,1,.005,.3], ['rowGap','Row gap',0,1.5,.01,.18], ['wordGap','Gap between words',0,3,.01,.5],
    ['scroll','Scroll (words / loop)',0,8,1,1,I], ['speedStep','Speed variety (words / loop)',0,4,1,0,I], ['alt','Alternate row directions',0,1,1,1,B],
    ['fill','Fill: solid · outline · rows · words',0,3,1,2,I], ['lineW','Outline width',.005,.12,.001,.03],
    ['angle','Angle',-1.6,1.6,.01,0], ['skew','Slant',-1,1,.01,0],
    ['wave','Wave',0,1,.01,0], ['waveFreq','Wave frequency',.1,4,.01,1], ['waveCycles','Wave cycles / loop',-6,6,1,1,I],
    ['curve','Cylinder curve',0,1,.01,0],
    ['rowHue','Colour step per row',0,1,.005,.17], ['wordHue','Colour step per word',0,1,.005,0], ['colorShift','Colour (palette pos)',0,1,.005,0],
    ['shadow','Drop shadow',0,1,.01,0], ['glow','Glow',0,2,.01,0],
  ],
  glsl: `
// the nearest copy of the text in a row of copies per em apart (and which copy it is)
float mqSD(vec2 q, float per, out float k){
  k = floor(q.x/per + .5);
  float x = q.x - k*per;
  return min(textSD(vec2(x, q.y)), min(textSD(vec2(x - per, q.y)), textSD(vec2(x + per, q.y))));
}
vec3 image(vec2 uv){
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float ar = uRes.x/uRes.y;
  vec2 p = rot(u_angle)*uv;
  // wrapped round a drum: squeezed towards the sides, smaller and darker there
  float u = clamp(p.x/(ar*1.05), -.999, .999), z = sqrt(1. - u*u), persp = mix(1., .55 + .45*z, u_curve);
  p = vec2(mix(p.x, asin(u)*ar*1.05*.75, u_curve), p.y/persp);
  float lh = max(uTextInk.y, .1), s = u_tsize/lh;   // one line of the text fills a row
  vec2 q = p/s;
  float pitch = lh*(1. + u_rowGap), row = floor(q.y/pitch + .5);
  q.y -= row*pitch;
  q.y += sin(p.x*u_waveFreq*3.1416 - T*u_waveCycles + row*1.3)*u_wave*lh*.5;
  q.x += q.y*u_skew;
  float per = uTextInk.x + u_wordGap*lh;
  float dir = u_alt > .5 && mod(row, 2.) > .5 ? -1. : 1.;
  q.x += (uPhase*(u_scroll + u_speedStep*mod(abs(row), 3.))*dir + hash11(row*.37 + 5.))*per;
  float k, d = mqSD(q, per, k);
  float aa = 2./(uRes.y*uZoom*s*persp)*1.2;
  float outl = u_fill < .5 ? 0. : u_fill < 1.5 ? 1. : u_fill < 2.5 ? mod(row, 2.) : mod(k, 2.);
  vec3 c = pal(u_colorShift + row*u_rowHue + k*u_wordHue + uPhase*uPalCycles)*mix(1., .3 + .7*z, u_curve);
  if(u_shadow > 0.){ float ks, ds = mqSD(q + vec2(-.07, .07), per, ks); col = bgOver(col, col*.12, smoothstep(.05, -.05, ds)*u_shadow*(1. - outl*.6)); }
  col.rgb += c*exp(-max(d, 0.)/.06)*u_glow*.25;
  float fillM = smoothstep(aa, -aa, d), lineM = 1. - smoothstep(u_lineW*.5 - aa, u_lineW*.5 + aa, abs(d));
  return bgDone(bgOver(col, c, mix(fillM, lineM, outl)));
}`
},
textTopo: {
  name:'Topo type', kind:'2d', bg:true, text:true, section:'text',
  params:[
    ['tsize','Text size',.2,2,.01,.7],
    ['spacing','Line spacing',.01,.3,.001,.05], ['lineW','Line thickness',.03,.9,.01,.22],
    ['flow','Flow (steps / loop)',-6,6,1,1,I], ['index','Bold line every',0,10,1,5,I],
    ['reach','Reach',.1,4,.01,1.6], ['fade','Fade with distance',0,1,.01,.7],
    ['warp','Noise warp',0,.6,.005,.08], ['warpScale','Warp scale',.2,6,.05,1.4], ['warpCycles','Warp drift / loop',0,4,1,1,I],
    ['style','Style: lines · bands',0,1,1,0,I], ['inside','Letters: solid · lines · empty',0,2,1,0,I], ['edge','Letter outline',0,.1,.001,.012],
    ['colorPer','Colour step per line',0,.5,.002,.06], ['colorShift','Line colour (palette pos)',0,1,.005,.2], ['fillShift','Letter colour (palette pos)',0,1,.005,0],
    ['glow','Glow',0,2,.01,.3],
  ],
  glsl: `
vec3 image(vec2 uv){
  vec4 bgc = vec4(background(gl_FragCoord.xy/uRes), 1.), col = bgc;
  float s = uTextFit*u_tsize, aa = pxEm(u_tsize)*1.2;
  vec2 q = uv/s;
  float d0 = textSD(q);
  // the lines wander with looping noise, more the further they are from the letters
  vec3 cc = vec3(cos(T*u_warpCycles), sin(T*u_warpCycles), 0.)*.8;
  vec2 w = vec2(vnoise3(vec3(q*u_warpScale, 0.) + cc), vnoise3(vec3(q*u_warpScale, 5.2) + cc)) - .5;
  float d = textSD(q + w*2.*u_warp*smoothstep(0., .4, d0));
  if(d0 < 0.) d = d0;
  // lines move out by whole index groups each loop, so the bold lines and colours meet at the seam
  float grp = max(u_index, 1.), S = u_flow*grp;
  float v = d/u_spacing - uPhase*S, n = floor(v + .5), f = fract(v);
  float bold = u_index > .5 && abs(mod(n, grp)) < .5 ? 2.2 : 1.;
  float vis = 1. - u_fade*smoothstep(0., u_reach, d);
  if(d0 < 0. && u_inside > 1.5) vis = 0.;
  if(u_style < .5){
    float lw = clamp(u_lineW*bold, 0., 1.)*.5, ld = abs(v - n), fw = max(fwidth(v), 1e-4)*.75;
    vec3 c = pal(u_colorShift + (n + uPhase*S)*u_colorPer + uPhase*uPalCycles);
    col = bgOver(col, c, (1. - smoothstep(lw - fw, lw + fw, ld))*vis);
  } else {
    float b = floor(v);
    vec3 c = pal(u_colorShift + (b + .5 + uPhase*S)*u_colorPer + uPhase*uPalCycles)*(.8 + .25*f);
    if(u_index > .5 && abs(mod(b, grp)) < .5) c *= .82;
    col = bgOver(col, c, vis);
  }
  vec3 fc = pal(u_fillShift + uPhase*uPalCycles);
  if(u_inside < .5) col = bgOver(col, fc, smoothstep(aa, -aa, d0));
  col = bgOver(col, fc, (1. - smoothstep(u_edge*.5 - aa, u_edge*.5 + aa, abs(d0)))*step(.0001, u_edge));
  col.rgb += fc*exp(-abs(d0)/.06)*u_glow*.25;
  return bgDone(col);
}`
},
textReveal: {
  groups:{mode:'Animation',exit:'Animation',timing:'Animation',easing:'Animation',order:'Animation',direction:'Animation',hold:'Animation',stagger:'Animation',dist:'Animation',bounce:'Animation'},
  name:'Letter reveal', kind:'2d', bg:true, text:true, section:'text',
  params:[
    ['tsize','Text size',.2,2,.01,.8],
    ['mode','Entrance: rise · drop · pop · spin · slide · type · path',0,6,1,0,I], ['exit','Exit: reverse · onward',0,1,1,1,I],
    ['timing','Timing: letter · word',0,1,1,0,I], ['easing','Easing: ease out · smooth · linear',0,2,1,0,I],
    ['bend','Path bend',-2,2,.01,0], ['baseline','Baseline offset',-2,2,.01,0],
    ['direction','Path direction: right · left',0,1,1,0,I],
    ['order','Order: left to right · right to left · centre out · random',0,3,1,0,I],
    ['reveals','Reveals / loop',1,4,1,1,I], ['hold','Hold',0,.9,.01,.4], ['stagger','Stagger',0,.95,.01,.6],
    ['dist','Travel',0,2,.01,.7], ['bounce','Bounce',0,1,.01,.4],
    ['fill','Fill: solid · outline',0,1,1,0,I], ['lineW','Outline width',.005,.1,.001,.03], ['cursor','Cursor',0,1,1,0,B],
    ['colorStep','Colour step per letter',0,1,.005,.08], ['colorShift','Colour (palette pos)',0,1,.005,0], ['glow','Glow',0,2,.01,.3],
  ],
  glsl: `
uniform vec4 uWordIds[20];
uniform float uWordCount;
float rvWord(float k){
  int i=int(clamp(k,0.,79.));
  return uWordIds[i/4][i%4];
}
// when each letter goes: 0 first, 1 last
float rvRank(float k){
  float n = max(uCharCount - 1., 1.);
  if(u_timing > .5 && uWordCount > 0.){
    k = rvWord(k);
    n = max(uWordCount - 1., 1.);
  }
  if(u_order < .5) return k/n;
  if(u_order < 1.5) return 1. - k/n;
  if(u_order < 2.5) return abs(k - n*.5)/max(n*.5, .5);
  return hash11(k*7.31 + 2.);
}
// a letter's progress: -1 waiting to come in, 0 in place, then out to 1 (onward) or back to -1 (reverse)
float rvState(float k){
  float t = fract(uPhase*u_reveals), L = max((1. - u_hold)*.5, .02), st = u_stagger, r = rvRank(k), span = max(1. - st, .05);
  float pin = clamp((t/L - r*st)/span, 0., 1.), pout = clamp(((t - 1. + L)/L - r*st)/span, 0., 1.);
  return pout > 0. ? (u_exit > .5 ? pout : -pout) : pin - 1.;
}
float rvEase(float u){
  if(u_easing > 1.5) return u;
  if(u_easing > .5) return u*u*(3.-2.*u);
  float c = u_bounce*2.6, v = u - 1.; return 1. + (c + 1.)*v*v*v + c*v*v; }   // ease out, overshooting with Bounce
vec4 rvChar(float k){ return uChars[int(clamp(k, 0., ${TEXT_CHARS - 1}.))]; }
void rvLetter(vec2 q, float k, float aa, inout vec4 col){
  if(k < 0. || k > uCharCount - .5) return;
  float g = rvState(k), u = 1. - abs(g);
  if(u <= 0.) return;
  float sg = g < 0. ? -1. : 1., ue = rvEase(u), m = 1. - ue, a = smoothstep(0., .3, u), sc = 1., ang = 0., sh = 0.;
  vec4 ch = rvChar(k);
  vec2 c = ch.xy + uTextOff, off = vec2(0.);
  if(u_mode < .5) off.y = sg*u_dist*m*ch.w;                       // rise: up from below
  else if(u_mode < 1.5) off.y = -sg*u_dist*m*ch.w;                // drop: down from above
  else if(u_mode < 2.5) sc = sg < 0. ? ue : 1. + m*u_dist*1.5;    // pop: grow from nothing (onward: swell away)
  else if(u_mode < 3.5){ ang = sg*m*3.1416*max(u_dist, .25); sc = ue; }   // spin in
  else if(u_mode < 4.5){ off.x = -sg*u_dist*m; sh = -sg*m*.6; }   // slide in from the right, leaning into the move
  else if(u_mode < 5.5){ a = step(.5, u); }   // type: each letter appears at once
  else off.x = sg*u_dist*m*(u_direction > .5 ? -1. : 1.);
  sc = max(sc, .02);
  vec2 p = q - off - c;
  p.x -= p.y*sh;
  vec2 qk = c + rot(-ang)*p/sc;
  if(u_mode > 5.5 && uCharCount <= ${TEXT_CHARS}. && abs(p.x) > ch.z*.5+.55) return;
  if(abs(textId(qk) - k) > .5) return;
  float d = textSD(qk)*sc;
  vec3 lc = pal(u_colorShift + k*u_colorStep + uPhase*uPalCycles);
  float fillM = smoothstep(aa, -aa, d), lineM = 1. - smoothstep(u_lineW*.5 - aa, u_lineW*.5 + aa, abs(d));
  col.rgb += lc*exp(-max(d, 0.)/.05)*u_glow*.2*a;
  col = bgOver(col, lc, (u_fill < .5 ? fillM : lineM)*a);
}
vec3 image(vec2 uv){
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float s = uTextFit*u_tsize, aa = pxEm(u_tsize)*1.2;
  vec2 q = uv/s;
  // Invert the curved baseline before sampling, including for the cursor.
  float x = (q.x-uTextOff.x)*2./max(.01,uTextInk.x);
  q.y -= u_baseline + u_bend*(.5-x*x);
  float idc = textId(q);
  bool moving = abs(fract(uPhase*u_reveals)-.5) > .5*u_hold;
  if(moving && (u_mode > 5.5 || (u_timing > .5 && uWordCount > 0.))){
    // A moving word can travel beyond the five nearest glyphs.
    for(int i=0; i<80; i++){
      if(float(i)>=uCharCount) break;
      rvLetter(q,float(i),aa,col);
    }
  } else for(int j=-2; j<=2; j++) rvLetter(q, idc + float(j), aa, col);
  if(u_cursor > .5){
    // the cursor sits after the last letter showing: steady while letters move, blinking when they're still
    float kc = -1., busy = 0.;
    for(int i=0; i<${TEXT_CHARS}; i++){
      float fi = float(i);
      if(fi > uCharCount - .5) break;
      float g = abs(rvState(fi));
      if(g < .5) kc = fi;
      if(g > .001 && g < .999) busy = 1.;
    }
    vec4 ch = rvChar(max(kc, 0.));
    vec2 cp = vec2(kc < 0. ? ch.x - ch.z*.5 : ch.x + ch.z*.5 + .07, ch.y) + uTextOff;
    float on = busy > .5 ? 1. : step(.5, fract(fract(uPhase*u_reveals)*6.));
    vec2 bd = abs(q - cp - vec2(.04, 0.)) - vec2(.04, ch.w*.36);
    float cd = length(max(bd, 0.)) + min(max(bd.x, bd.y), 0.);
    col = bgOver(col, pal(u_colorShift + uPhase*uPalCycles), smoothstep(aa, -aa, cd)*on);
  }
  return bgDone(col);
}`
},
textDrip: {
  name:'Drip type', kind:'2d', bg:true, text:true, section:'text',
  params:[
    ['tsize','Text size',.2,2,.01,.75],
    ['drips','Drip density',1,14,.1,5], ['chance','Drip chance',0,1,.01,.6], ['len','Drip length',.1,2.5,.01,1], ['width','Drip width',.02,.25,.002,.07],
    ['cycles','Drip cycles / loop',1,4,1,1,I], ['goo','Gooeyness',0,.25,.002,.07], ['drops','Falling drops',0,1.5,.01,1],
    ['wobble','Wobble',0,.15,.001,.015], ['wobCycles','Wobble cycles / loop',0,4,1,1,I],
    ['bevel','Bevel width',.01,.25,.002,.07], ['gloss','Gloss',0,1.5,.01,.8],
    ['colorY','Colour down the drips',0,2,.01,.6], ['colorShift','Colour (palette pos)',0,1,.005,0],
  ],
  glsl: `
vec3 image(vec2 uv){
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float s = uTextFit*u_tsize, px = pxEm(u_tsize), aa = px*1.2;
  vec2 q = uv/s;
  q.x += sin(q.y*4. + T*u_wobCycles)*u_wobble*.5;
  q.y += sin(q.x*3. - T*u_wobCycles)*u_wobble;
  float d = textSD(q), cw = 1./u_drips, ci = floor(q.x/cw);
  for(int j=-1; j<=1; j++){
    float id = ci + float(j);
    if(hash11(id*3.17 + 1.3) > u_chance) continue;
    float x = (id + .2 + .6*hash11(id*5.1 + 7.))*cw;
    float ph = fract(uPhase*u_cycles + hash11(id*1.7 + 4.)), len = u_len*(.35 + .65*hash11(id*2.9 + 8.));
    // grow, let a drop go, pull back up (nothing left at the seam)
    float L = len*smoothstep(0., .72, ph)*(1. - smoothstep(.74, 1., ph));
    float w = u_width*(.6 + .8*hash11(id*9.7 + 2.))*smoothstep(0., .15, L/max(len, 1e-3));
    float fall = ph > .72 ? pow((ph - .72)/.28, 2.)*(1.2 + len) : -1.;
    // where it hangs: the underside of the lowest ink in its column, marched up from the bottom of the
    // text's box (the same for every pixel, so drips are never cut off and leave no seams)
    float top = uTextOff.y + uTextBox.y*.5, yA = uTextOff.y - uTextBox.y*.5;
    bool found = false;
    for(int i=0; i<32; i++){
      float e = textSD(vec2(x, yA));
      if(e < .003){ found = true; break; }
      yA += max(e, .008);
      if(yA > top) break;
    }
    if(!found) continue;
    if(w > 1e-4){
      vec2 a = vec2(x, yA + w), b = vec2(x, yA - L), pa = q - a, ba = b - a;
      float h = clamp(dot(pa, ba)/max(dot(ba, ba), 1e-6), 0., 1.);
      float stem = length(pa - ba*h) - w*mix(.55, .9, h), bead = length(q - b) - w;
      d = smin(d, min(stem, bead), u_goo + 1e-4);
    }
    if(fall >= 0. && u_drops > 0.){
      float r = u_width*(.6 + .8*hash11(id*9.7 + 2.))*u_drops*(1. - smoothstep(.8, 1., ph));
      vec2 dq = q - vec2(x, yA - len - fall); dq.y *= .8;
      d = min(d, length(dq) - r);
    }
  }
  // a glossy bevel from the shape's own slope
  float fill = smoothstep(aa, -aa, d), hgt = smoothstep(0., -u_bevel, d);
  vec2 gr = vec2(dFdx(hgt), dFdy(hgt))*u_bevel/max(px, 1e-5);
  vec3 n = normalize(vec3(-gr*1.5, 1.)), ld = normalize(vec3(-.5, .6, .8));
  float diff = max(dot(n, ld), 0.), spec = pow(max(dot(reflect(-ld, n), vec3(0., 0., 1.)), 0.), 24.)*u_gloss;
  vec3 c = pal(u_colorShift + (uTextInk.y*.5 - q.y)/max(uTextInk.y, .1)*u_colorY*.5 + uPhase*uPalCycles);
  return bgDone(bgOver(col, c*(.5 + .55*diff) + vec3(spec), fill));
}`
},
});
PRESETS.push(
  TP('Type marquee','textMarquee',{str:'LOOP',font:'Anton'},{},['#f5ff3d','#ff3d6e','#28e0ff','#ffffff'],BG_BLACK),
  TP('Ticker tape','textMarquee',{str:'BREAKING NEWS',font:'Bebas Neue'},{tsize:.16,rowGap:.5,fill:0,scroll:2,rowHue:.5},['#ff2a2a','#ffffff'],{c0:'#0a0a0a',c1:'#000000'},{stopSoft:0}),
  TP('Tilted wall','textMarquee',{str:'RAVE',font:'Rubik Mono One'},{tsize:.22,rowGap:.1,angle:-.35,fill:3,rowHue:.12},['#ff2bd6','#ffb347','#2bd2ff','#7a2bff'],BG_BLACK),
  TP('Drum','textMarquee',{str:'SPIN',font:'Archivo Black'},{tsize:.2,curve:.85,scroll:2,alt:0,rowHue:.25,wordGap:.3},['#c8c0ff','#7a5cff','#ff6a2a'],BG_BLACK),
  TP('Wave rows','textMarquee',{str:'flow',font:'Pacifico'},{tsize:.25,wave:.35,waveFreq:1.2,fill:0,rowHue:.2,shadow:.6,rowGap:.05},['#ff71ce','#01cdfe','#05ffa1','#b967ff','#fffb96'],{c0:'#fff4e8',c1:'#f6e7ff'}),
  TP('Speed lines','textMarquee',{str:'FAST',font:'Unbounded'},{tsize:.12,rowGap:.25,skew:-.45,speedStep:2,alt:0,fill:1,lineW:.04,glow:.6},['#39ff14','#0aff9d','#b6ff9a'],{c0:'#02100a',c1:'#000000'}),

  TP('Topo type','textTopo',{str:'TOPO',font:'Archivo Black'},{},['#f4f4f4','#5bc0be','#3a506b','#9bb1ff'],{c0:'#0b132b',c1:'#050814'}),
  TP('Survey map','textTopo',{str:'MAP',font:'Space Grotesk'},{spacing:.04,warp:.15,warpScale:1,colorPer:0,inside:2,edge:.02,fade:.3,colorShift:0,glow:0},['#6a4a2a','#a0522d','#3a2a1a'],{c0:'#f1e6cf',c1:'#e6d6b5'}),
  TP('Terraces','textTopo',{str:'ISLE',font:'Rubik Mono One'},{style:1,spacing:.07,colorPer:.08,reach:2.5,fade:.5,warp:.12,fillShift:.95,colorShift:0},['#0a2463','#3e92cc','#a7d7c5','#f4e285','#c96f3b','#ffffff'],{c0:'#06102a',c1:'#000000'}),
  TP('Sonar','textTopo',{str:'PING',font:'Orbitron'},{spacing:.12,lineW:.12,flow:2,index:0,warp:0,fade:.9,reach:1.2,glow:1,inside:1,colorPer:0},['#39ff14','#0a3d00'],BG_BLACK),
  TP('Psychedelic','textTopo',{str:'TRIP',font:'Bungee'},{spacing:.035,lineW:.5,colorPer:.06,flow:2,index:0,warp:.25,warpScale:2.2,fade:0,inside:1,edge:0},['#ff2d95','#ffb000','#20e3b2','#2f6bff','#b84dff'],BG_BLACK),
  TP('Fingerprint','textTopo',{str:'ID',font:'Anton'},{spacing:.025,lineW:.45,index:0,warp:.06,warpScale:4,colorPer:0,fade:.4,reach:2,inside:1,edge:.03,glow:0},['#1a1a1a','#3a3a3a'],{c0:'#f2efe9',c1:'#e8e3da'}),

  TP('Letter reveal','textReveal',{str:'HELLO',font:'Archivo Black'},{},['#ff4f7a','#ffd166','#06d6a0','#118ab2'],{c0:'#0b1020',c1:'#000000'}),
  TP('Typewriter','textReveal',{str:'hello world',font:'Major Mono Display'},{mode:5,stagger:.9,hold:.35,cursor:1,colorStep:0,glow:.1,exit:0},['#e8e8e8','#39ff14'],{c0:'#101010',c1:'#000000'}),
  TP('Drop in','textReveal',{str:'BOOM',font:'Bangers'},{mode:1,bounce:.8,dist:1.2,stagger:.5,colorStep:.15,glow:0},['#ffd23a','#ff2a2a','#ff8a1a','#3a5cff'],{c0:'#fff4d6',c1:'#ffe2a8'}),
  TP('Pop up','textReveal',{str:'POP!',font:'Luckiest Guy'},{mode:2,bounce:.9,order:2,stagger:.55,exit:0,colorStep:.2},['#ff5fa2','#7afcff','#feff9c','#ff9cee'],{c0:'#2a0a40',c1:'#12002a'}),
  TP('Spin cycle','textReveal',{str:'SPIN',font:'Unbounded'},{mode:3,dist:1,order:3,stagger:.7,bounce:.3,fill:1,lineW:.035,glow:.8},['#29e7ff','#ff3df2'],BG_BLACK),
  TP('Slide show','textReveal',{str:'NEXT\nUP',font:'Bebas Neue'},{mode:4,dist:1.2,stagger:.4,bounce:.2,colorStep:.05,glow:0},['#f4f4f4','#ff3d6e'],{c0:'#141414',c1:'#000000'}),

  TP('Drip type','textDrip',{str:'DRIP',font:'Anton'},{},['#ff2a6d','#d1f7ff','#05d9e8','#ff2a6d'],{c0:'#1a0a14',c1:'#000000'}),
  TP('Horror','textDrip',{str:'FEAR',font:'Creepster'},{len:1.4,width:.06,chance:.75,colorY:.2,gloss:1.1},['#b3001b','#5a000c','#ff2a2a'],{c0:'#0a0000',c1:'#000000'}),
  TP('Slime','textDrip',{str:'GOO',font:'Luckiest Guy'},{width:.11,goo:.14,len:.8,drips:3.5,wobble:.04,gloss:1.2,colorY:.8},['#9dff3a','#2bd94a','#d8ffb0','#1f7a12'],{c0:'#14001a',c1:'#05000a'}),
  TP('Wet paint','textDrip',{str:'FRESH',font:'Archivo Black'},{width:.05,len:.6,drips:7,chance:.5,goo:.04,gloss:.6,bevel:.04,colorY:.3},['#ff4f00','#ffd000','#00a2ff'],{c0:'#f4efe6',c1:'#e8e0d2'}),
  TP('Honey','textDrip',{str:'sweet',font:'Pacifico'},{width:.09,goo:.12,len:1.2,drops:1.2,wobble:.02,gloss:1.4,colorY:.5},['#ffb000','#ff7a00','#ffe08a'],{c0:'#2a1400',c1:'#0a0500'}),
  TP('Melting chrome','textDrip',{str:'MELT',font:'Unbounded'},{width:.07,len:1.6,drips:4,wobble:.06,wobCycles:2,gloss:1.5,bevel:.12,colorY:1.4,cycles:2},['#f4f4f4','#5a6bff','#0a0a0a','#c8c0ff'],BG_BLACK),
);
