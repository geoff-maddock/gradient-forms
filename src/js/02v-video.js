/* Video clip: your own footage as a layer. The frame arrives as the picture other forms already take (IMAGE_LIB; the
   player is 11b-video.js), so Image cut-out, Picture dust, Fever room and the poster forms can show a clip too. Here it
   fills the frame, and can be regraded, tinted with the palette or cut out by colour. Until a clip is chosen a film
   leader runs, one that moves, so effects laid over it can be judged. */
SCENES.video = {
  name:'Video clip', kind:'2d', group:'layer', bg:true, image:true, clip:true,
  params:[
    ['fit','Fills the frame → shows all of it',0,1,.01,0], ['size','Size',.1,4,.01,1], ['x','Position X',-1.5,1.5,.005,0], ['y','Position Y',-1.5,1.5,.005,0],
    ['rot','Rotation',-3.1416,3.1416,.005,0], ['flip','Flip left / right',0,1,1,0,B], ['edge','Soft edges',0,1,.01,0],
    ['light','Brightness',0,3,.01,1], ['contrast','Contrast',0,3,.01,1], ['sat','Colour: grey → as filmed → strong',0,3,.01,1],
    ['tint','Palette colours, dark to light',0,1,.01,0], ['tintSpan','How much of the palette it uses',0,1,.01,.8], ['tintPos','Palette start',0,1,.005,0],
    ['key','Cut out a colour',0,1,.01,0], ['keyHue','Colour to cut out (.33 green, .67 blue)',0,1,.005,.3333], ['keySoft','Cut-out softness',0,1,.01,.35],
  ],
  groups:{fit:'Layout', size:'Layout', x:'Layout', y:'Layout', rot:'Layout', flip:'Layout', edge:'Layout',
    light:'Colour & shading', contrast:'Colour & shading', sat:'Colour & shading', tint:'Colour & shading', tintSpan:'Colour & shading', tintPos:'Colour & shading',
    key:'Glow & effects', keyHue:'Glow & effects', keySoft:'Glow & effects'},
  glsl: `
const vec3 VC_LUMA = vec3(.299, .587, .114);
// the leader, in uv 0 to 1 of a 16:9 frame: a hand sweeping round a ring, crossed lines and a play mark
vec3 vcLeader(vec2 uv, float px){
  vec2 q = (uv - .5)*vec2(16./9., 1.); float r = length(q), a = fract(atan(q.x, q.y)/TAU - uPhase*4.);
  vec3 lo = pal(0.), hi = pal(.5);
  vec3 c = mix(lo, hi, .16 + .5*a*a + .1*uv.y);
  float line = min(abs(q.x), abs(q.y)); c = mix(c, lo*.35, 1. - smoothstep(px, 2.5*px, line - .0015));
  for(int i = 0; i < 2; i++) c = mix(c, pal(.83), 1. - smoothstep(px, 2.5*px, abs(r - .4 + .05*float(i)) - .004));
  c = mix(c, pal(.33), 1. - smoothstep(-px, px, r - .2));
  vec2 t = q - vec2(-.02, 0.); float tri = max(-t.x - .07, dot(vec2(abs(t.y), t.x), normalize(vec2(1.732, 1.))) - .07);
  return mix(c, pal(.83), 1. - smoothstep(-px, px, tri));
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6, asp = uRes.x/uRes.y; vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float ia = uImgOn > .5 ? uImgSize.x/max(uImgSize.y, 1.) : 16./9.;
  float H = 2.*mix(max(1., asp/ia), min(1., asp/ia), u_fit)*u_size;               // the picture's height; the frame runs from -1 to 1
  vec2 d = p - vec2(u_x*asp, u_y); float cs = cos(u_rot), sn = sin(u_rot); d = vec2(cs*d.x + sn*d.y, cs*d.y - sn*d.x)/H;
  if(u_flip > .5) d.x = -d.x;
  vec2 uv = vec2(d.x/ia, d.y) + .5, e = min(uv, 1. - uv)*vec2(ia, 1.); float pxI = px/H;
  float a = clamp(min(e.x, e.y)/pxI + .5, 0., 1.)*(u_edge > 0. ? smoothstep(0., .5*u_edge, min(e.x, e.y)) : 1.);
  if(a <= 0. || uImgOn < -.5) return bgDone(col);
  vec4 s = uImgOn > .5 ? textureLod(uImg, uv, max(0., log2(pxI*uImgSize.y))) : vec4(vcLeader(uv, pxI), 1.);
  vec3 c = s.a > 0. ? s.rgb/s.a : vec3(0.); a *= s.a;
  if(u_key > 0.){                                                                 // how far a colour leans towards the one to cut out, less how far it leans aside
    vec3 k = clamp(abs(fract(u_keyHue + vec3(0., 2./3., 1./3.))*6. - 3.) - 1., 0., 1.); k = normalize(k - dot(k, VC_LUMA));
    vec3 v = c - dot(c, VC_LUMA); float on = dot(v, k), lean = on - 1.2*length(v - k*on), edge = mix(.5, .02, u_key);
    a *= 1. - smoothstep(edge, edge + .02 + .3*u_keySoft, lean);
    c = max(c - k*max(0., lean), 0.);                                             // and the light it threw on what stays
  }
  c = mix(vec3(dot(c, VC_LUMA)), c, u_sat); c = max((c - .5)*u_contrast + .5, 0.)*u_light;
  if(u_tint > 0.) c = mix(c, pal(u_tintPos + clamp(dot(c, VC_LUMA), 0., 1.)*u_tintSpan + uPhase*uPalCycles), u_tint);
  return bgDone(bgOver(col, min(c, 1.), a));
}`
};
