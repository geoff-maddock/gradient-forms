/* Neon crossing and Hoarding, after the crowded city collages of Zabiwa: a street looked up at through a very wide lens, hung with
   posters, lettering and figures in a handful of flat inks. The posters are in 02t-posters.js.
   Neon crossing is ray traced, not marched: the street is cut into blocks, each block holds a shop, a tower, a poster on a slant and
   two signs, and a ray walks from block to block until it hits something. Nearly every pixel stops within a few blocks.
   Every pixel gets two samples, and only one with an edge in it gets two more.
   Loops: the drive covers a whole number of blocks and the street repeats after as many; everything else turns, blinks or swaps a
   whole number of times. */
const posterTex = new Map();   // 'sheet cast' or 'one kind cast' -> texture, most recent last
function posterTexture(key, draw){
  let tex = posterTex.get(key); posterTex.delete(key);
  if(!tex){
    const cv = draw(), P = gl.pixelStorei.bind(gl); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    P(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv); P(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    gl.generateMipmap(gl.TEXTURE_2D);
    for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    cv.width = cv.height = 0;   // give the drawing's memory back now
  }
  posterTex.set(key, tex);
  while(posterTex.size > 3){ const [k, t] = posterTex.entries().next().value; gl.deleteTexture(t); posterTex.delete(k); }
  return tex;
}
const posterSize = () => Math.min(POSTER_PX, gl.getParameter(gl.MAX_TEXTURE_SIZE), matchMedia('(pointer: coarse)').matches ? 2048 : POSTER_PX);   // 75 MB at full size, a quarter of that on a phone
// the style controls both forms share: how much of each bank, how many posters are crossed, and (street only) whose figures
const POSTER_MIX = [['cyber','Cyberpunk posters',0,1,.25,1], ['ads','Advertising posters',0,1,.25,0], ['gonzo','Gonzo bizarro posters',0,1,.25,0], ['cross','Mix-ups: the picture of one style, the layout and words of another',0,1,.1,0]];
// posters that play the app's other forms (02u1-live-posters.js)
const POSTER_LIVE = [['live','Posters that play a form',0,1,.01,0], ['reel','Forms: favourites · patterns · tunnels · faces and monsters · light · living things · your own switched-off layers',0,6,1,0,I], ['solo','Which of the six: all · only the first, second …',0,6,1,0,I], ['liveInk','Colours of the forms: their own · the street\u2019s · flat inks',0,2,1,0,I], ['label','Forms with lettering',0,1,.01,.45], ['liveRate','Forms run: times / loop',1,8,1,1,I]];
const LIVE_GROUPS = {live:'Shape', reel:'Shape', solo:'Shape', liveInk:'Colour & shading', label:'Shape', liveRate:'Animation'};
const posterMix = ep => { const q = (v, s) => Math.round((+v || 0)/s)*s; return {w:[q(ep.cyber ?? 1, .25), q(ep.ads, .25), q(ep.gonzo, .25)], cross:q(ep.cross, .1), crew:Math.round(+ep.crew) || 0}; };
const POSTER_WHO = POSTER_KINDS + POSTER_CUTS.length;                    // how many numbers each bank has in Hoarding: 16 posters, the cut-outs, 8 more
const posterOne = (who, cast, mix) => { const W = 1024, H = 1280, cv = document.createElement('canvas'); cv.width = W*2; cv.height = H; const c = cv.getContext('2d'); for(let s = 0; s < 2; s++){ c.save(); c.beginPath(); c.rect(s*W, 0, W, H); c.clip(); c.translate(s*W, 0); c.scale(W/100, W/100); const n = POSTER_CUTS.length, bank = Math.min(2, Math.floor(who/POSTER_WHO)), kind = who % POSTER_WHO; kind > 15 && kind < 16 + n ? drawPosterCut(c, kind - 16, cast, !!s, bank) : drawPoster(c, kind < 16 ? kind : kind - n, cast, !!s, bank, mix.dress ? mix.dress - 1 : bank); c.restore(); } return cv; };
// on unit 5 (12-render.js calls this for a form that reads uPosters)
function bindPosters(loc, sc, ep){
  const cast = Math.round(+ep.cast) || 0, mix = {...posterMix(ep), dress:Math.round(+ep.dress) || 0}, key = `${cast} ${mix.w} ${mix.cross} ${mix.crew}`; gl.activeTexture(gl.TEXTURE5);
  gl.bindTexture(gl.TEXTURE_2D, (typeof sc.posters === 'function' ? sc.posters(ep) : sc.posters) === 'one' ? posterTexture(`one ${Math.round(+ep.who)} ${cast} ${mix.dress}`, () => posterOne(Math.round(+ep.who), cast, mix)) : posterTexture('sheet ' + key, () => posterSheet(cast, posterSize(), mix)));
  gl.uniform1i(loc.uPosters, 5); gl.activeTexture(gl.TEXTURE0);
}
const POSTER_LIB = `
uniform sampler2D uPosters;
vec3 gInk[8];                                                         // the corners of the cube: black, r, g, y, b, m, l, white
vec3 stopInk(float i){ return pal((mod(i, float(uNStops)) + .02)/float(uNStops) + u_offset + uPhase*floor(u_flow + .5)); }
void mixInks(){
  gInk[1] = stopInk(0.); gInk[2] = stopInk(1.); gInk[4] = stopInk(2.); gInk[6] = stopInk(3.); gInk[5] = stopInk(4.); gInk[3] = stopInk(5.);
  gInk[0] = mix(vec3(.022, .016, .035), gInk[4]*.18, .4); gInk[7] = vec3(.985, .972, .95);
}
vec4 readSheet(vec4 at, vec2 st, float f){                              // at: a place on the sheet. st: from its top left. f: the part of its height one pixel covers
  vec2 size = vec2(textureSize(uPosters, 0)); at /= vec4(4096., 4800., 4096., 4800.); float l = clamp(log2(max(f*at.w*size.y, 1.)), 0., 4.); vec2 pad = exp2(l)*.6/(at.zw*size); return textureLod(uPosters, at.xy + clamp(st, pad, 1. - pad)*at.zw, l);
}
vec4 posterAt(float k, bool shut){ return shut ? (k < 15.5 ? vec4(k*256., 4480., 256., 320.) : vec4(3072. + mod(k, 4.)*256., 3840. + floor((k - 16.)/4.)*320., 256., 320.)) : vec4(mod(k, 8.)*512., floor(k/8.)*640., 512., 640.); }
vec4 cutAt(float k, bool shut){ return shut ? vec4(512. + k*512., 3840., 512., 640.) : k < .5 ? vec4(0., 3840., 512., 640.) : vec4((k - 1.)*1024., 1920., 1024., 1280.); }
vec3 inks(vec3 c){ return mix(mix(mix(gInk[0], gInk[1], c.r), mix(gInk[2], gInk[3], c.r), c.g), mix(mix(gInk[4], gInk[5], c.r), mix(gInk[6], gInk[7], c.r), c.g), c.b); }
vec3 toned(float t){ return t < .2 ? gInk[0] : t < .5 ? gInk[4] : t < .8 ? gInk[6] : gInk[7]; }   // black, violet, lavender or white, with nothing between
float sheen(float s){ s = fract(s); return s < .16 ? mix(.1, .95, s/.16) : s < .47 ? mix(.95, .4, (s - .16)/.31) : s < .5 ? mix(.4, .02, (s - .47)/.03) : s < .8 ? mix(.02, .45, (s - .5)/.3) : mix(.45, .1, (s - .8)/.2); }                      // light on a tube of metal
// a form playing on a poster. k, 0 to 1: which one. lab, id: whether it carries lettering, and what
uniform highp sampler2DArray uShows; uniform float uShowN;
float gLive = 0.;
vec3 nearInk(vec3 c){ vec3 b = gInk[0]; float m = 1e3; for(int i = 0; i < 8; i++){ vec3 e = c - gInk[i]; float d = dot(e*e, vec3(1., 1.3, .8)); if(d < m){ m = d; b = gInk[i]; } } return b; }
vec3 liveForm(float k, float lab, float id, vec2 st, float f){
  gLive = 1.; k = u_solo > .5 ? min(floor(u_solo + .5), uShowN) - 1. : min(floor(k*uShowN), uShowN - 1.);
  if(lab < .62*u_label){ if(st.y > .8) return inks(readSheet(vec4(2048. + floor(mod(id, 20.)/5.)*512., 3200. + mod(floor(id), 5.)*128., 512., 128.), vec2(st.x, (st.y - .8)*5.), f*5.).rgb); }
  else if(lab < u_label && st.x > .75){ float n = mod(floor(id), 16.); return inks(readSheet(vec4(floor(n/4.)*512. + mod(n, 4.)*128., 3200., 128., 640.), vec2((st.x - .75)*4., st.y), f).rgb); }
  vec4 c = textureLod(uShows, vec3(st.x, 1. - st.y, k), log2(max(1., f*float(textureSize(uShows, 0).y)))); vec3 col = c.rgb + (1. - c.a)*stopInk(k + 1.);
  return u_liveInk > 1.5 ? nearInk(col) : col;
}
float line01(float d, float w, float px){ return 1. - smoothstep(w - px, w + px, abs(d)); }
// paint blown on through a stencil: a soft edge that breaks into specks
float speck(){ return hash12(floor(gl_FragCoord.xy*max(1., 1080./uRes.y)*.75) + 7.); }
float spray(float k, float rough){ k = clamp(k, 0., 1.); return rough > .9 ? step(gSpeck, k) : floor(k*4. + .5)*.25; }   // flat steps; printed as dots where rough
`.replace('float speck()', 'float gSpeck = .5;\nfloat speck()');
SCENES.crossing = {
  name:'Neon crossing', kind:'2d', group:'forms', bg:true, image:true, posters:'sheet',
  params:[
    ['cast','Cast of posters',0,99,1,5,I], ...POSTER_MIX, ['crew','Figures: as the posters · cyberpunk · advertising · gonzo',0,3,1,0,I], ['plan','Street plan',0,99,1,26,I], ['street','Street width',1.6,7,.05,4], ['tall','How tall the towers are',.2,2,.01,1], ['slant','Posters turned to face you',0,1,.01,.62], ['tilt','Posters hung crooked',0,1,.01,.45], ['boards','Poster size',.4,2,.01,1.4], ['signs','Signs',0,1,.01,.85], ['bulbs','Bulbs round the frames',0,1,.01,.12], ['yours','Your picture on the posters',0,1,.01,.5], ...POSTER_LIVE,
    ['middle','In the middle: nothing · column · saucer',0,2,1,1,I], ['midX','Middle: left → right',-3,3,.01,.1], ['midZ','Middle: how far away',5,30,.1,9], ['midH','Middle: height',.4,2,.01,1], ['rider','On top: nobody · halo · figure · your picture',0,3,1,2,I], ['bolt','Lightning',0,1.5,.01,.8], ['beast','Idol at the end of the street',0,2,.01,1], ['watcher','Someone close by',0,2,.01,.8], ['guest','Who: envoy · idol · someone from behind · halo · figure · your picture',0,5,1,2,I], ['watchX','Watcher: left → right',-1,1,.01,.72], ['bushes','Along the kerb: how high',0,1.5,.01,.8], ['kerb','Along the kerb: blades · black clouds',0,1,1,0,I], ['perch','Figures on the roofs',0,1,.01,.4],
    ['sky','Sky: black sun · smoke and a giant · rays · night',0,3,1,0,I], ['curl','Sky: calm → busy',0,1,.01,.75], ['demon','Head in the sky',0,1.5,.01,.9], ['zebra','Crossing',0,1,.01,1], ['dry','Dry brush on the road',0,1,.01,0], ['crossAt','Crossing: how far away',-2,12,.05,-2], ['patches','Coloured patches on the road',0,1,.01,.7], ['bend','Road bends',-1,1,.01,0],
    ['wide','Lens: long → wide',.5,3,.01,1.75], ['look','Look up',-.6,1.5,.005,.56], ['yaw','Look round: left → right',-3.142,3.142,.005,0], ['walk','Walk down the street',-60,140,.05,0], ['step','Step to the side',-1,1,.01,0], ['roll','Head on one side',-.8,.8,.005,0], ['eye','Eye height',.3,9,.05,1.5],
    ['drive','Drive down the street: blocks / loop',0,12,1,0,I], ['sway','Sway',0,1,.01,.4], ['swayCycles','Sway cycles / loop',1,6,1,1,I], ['blinks','Blinks / loop',0,8,1,2,I], ['swaps','Posters change: times / loop',0,16,1,2,I], ['skyTurns','Sky turns / loop',-3,3,1,1,I], ['twinkle','Lights go on and off',0,1,.01,.5], ['jolts','Lightning strikes / loop',1,32,1,12,I],
    ['walls','Walls: black → coloured',0,1,.01,.06], ['lights','Lit windows',0,1,.01,.4], ['haze','Haze down the street',0,1,.01,.45], ['shade','Sprayed shadows',0,1,.01,.12], ['paper','Paper grain',0,1,.01,.06], ['glow','Glow',0,1.5,.01,.6], ['roadInk','Crossing colour: white, then the palette',0,6,1,0,I], ['skyInk','Sky colour (palette)',0,6,1,3,I], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-6,6,1,0,I],
  ],
  groups:{...LIVE_GROUPS, cast:'Shape', cyber:'Shape', ads:'Shape', gonzo:'Shape', cross:'Shape', crew:'Shape', kerb:'Details', plan:'Shape', street:'Shape', tall:'Shape', slant:'Shape', tilt:'Shape', boards:'Shape', signs:'Shape', bulbs:'Shape', yours:'Shape', middle:'Details', midX:'Details', midZ:'Details', midH:'Details', rider:'Details', bolt:'Details', beast:'Details', watcher:'Details', guest:'Details', watchX:'Details', bushes:'Details', perch:'Details',
    sky:'Wall', curl:'Wall', demon:'Wall', zebra:'Wall', crossAt:'Wall', dry:'Wall', patches:'Wall', bend:'Wall', wide:'Layout', look:'Layout', yaw:'Layout', walk:'Layout', step:'Layout', roll:'Layout', eye:'Layout',
    drive:'Animation', sway:'Animation', swayCycles:'Animation', blinks:'Animation', swaps:'Animation', skyTurns:'Animation', twinkle:'Animation', jolts:'Animation',
    walls:'Colour & shading', lights:'Colour & shading', haze:'Colour & shading', shade:'Colour & shading', paper:'Glow & effects', glow:'Glow & effects', roadInk:'Colour & shading', skyInk:'Colour & shading', offset:'Colour & shading', flow:'Colour & shading'},
  glsl: POSTER_LIB + `
#define BLOCK 7.
#define AHEAD 13
float gAsk, gDrive, gGlow = 0.;                                        // size of a pixel at distance 1; blocks the street repeats after
vec3 gRo; float gFrom;                                                 // gFrom: how far the drive has come. The crossing and what stands in the middle keep their place when you walk
float h1(float a, float b){ vec3 p = fract(vec3(a, b, u_plan)*vec3(.1031, .1103, .0973) + .317); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y)*p.z); }
vec4 inked(vec4 c){ return vec4(inks(c.rgb), c.a); }
// f, everywhere below: the part of the picture's height one pixel covers
bool shut(float id){ float b = floor(u_blinks + .5); return b > .5 && fract(uPhase*b + h1(id, 71.)) < .055; }
// a cut-out; 5 is your own picture, standing on its lower edge
vec4 cut(float k, vec2 q, float f, bool closed){
  vec2 st = vec2(q.x, -q.y)*.5 + .5; if(any(greaterThan(abs(q), vec2(1.)))) return vec4(0.);
  if(k > 4.5){ if(uImgOn < .5) return vec4(0.); float a = uImgSize.x/max(uImgSize.y, 1.)/.8; st = a > 1. ? vec2(st.x, 1. - (1. - st.y)*a) : vec2((st.x - .5)/a + .5, st.y); if(st.x < 0. || st.x > 1. || st.y < 0.) return vec4(0.); vec4 c = textureLod(uImg, vec2(st.x, 1. - st.y), log2(max(1., f*uImgSize.y))); return vec4(c.rgb/max(c.a, .001), c.a); }
  return inked(readSheet(cutAt(k, closed), st, f));
}
// a tall sign (st across, down) or a wide one
vec3 tallSign(float id, vec2 st, float f){ float n = floor(h1(id, 3.)*16.); return inks(readSheet(vec4(floor(n/4.)*512. + mod(n, 4.)*128., 3200., 128., 640.), st, f).rgb); }
// the same letters painted straight on a wall w: the dark signs, without their ground
vec3 painted(vec3 w, float id, vec2 st, float f){ float n = floor(h1(id, 3.)*8.)*2.; vec3 c = readSheet(vec4(floor(n/4.)*512. + mod(n, 4.)*128., 3200., 128., 640.), st, f).rgb; float a = max(c.r, max(c.g, c.b))*step(.06, min(st.x, 1. - st.x))*step(.012, min(st.y, 1. - st.y)); return mix(w, inks(c/max(a, .01)), a); }
vec3 wideSign(float id, vec2 st, float f){ float n = floor(h1(id, 5.)*20.); return inks(readSheet(vec4(2048. + floor(n/5.)*512., 3200. + mod(n, 5.)*128., 512., 128.), st, f).rgb); }
// a poster: st from its top left. It slides up to the next one when its time comes
vec3 poster(float id, float pick, vec2 st, float texels){
  float sw = floor(u_swaps + .5), t = sw > .5 ? fract(uPhase + h1(id, 8.))*sw : 0., turn = sw > .5 ? smoothstep(.93, 1., fract(t)) : 0., n = floor(t);
  st.y += turn; if(st.y > 1.){ st.y -= 1.; n = mod(n + 1., max(sw, 1.)); } if(turn > 0. && turn < 1. && st.y < .012) return gInk[0];
  float pid = id + n*13.7, k = h1(pid, 9.);
  if(uShowN > .5 && h1(pid, 12.) < u_live) return liveForm(h1(pid, 13.), h1(pid, 14.), h1(pid, 15.)*20., st, texels);
  if(uImgOn > .5 && h1(pid, 10.) < u_yours){ vec2 q = st - .5; float a = uImgSize.x/max(uImgSize.y, 1.)/.8; q *= a > 1. ? vec2(1./a, 1.) : vec2(1., a); vec4 c = textureLod(uImg, vec2(q.x + .5, .5 - q.y), log2(max(1., texels*uImgSize.y))); return mix(gInk[7], c.rgb/max(c.a, .001), c.a); }
  k = pick < 0. ? floor(k*${POSTER_KINDS}.) : mod(pick + n*7., ${POSTER_KINDS}.); return inks(readSheet(posterAt(k, shut(pid)), st, texels).rgb);
}
float grid(vec2 u, vec2 w, float px){ vec2 f = abs(fract(u) - .5); vec2 a = px*vec2(1.); vec2 k = 1. - smoothstep(w*.5 - a, w*.5 + a, f); return k.x*k.y; }
// a wall of black glass: light slides over it, and what is lit is thin: strips along the floors, tubes up the side, or points.
// u: along it and up, in units; lit: this side catches the light; px: a pixel's size there
vec3 wall(vec2 u, float id, bool lit, float px){
  float kind = floor(h1(id, 20.)*4.), hue = h1(id, 21.), a = min(1., px*9.), sweep = pow(.5 + .5*sin(u.x*.55 + u.y*.21 + id*3.), lit ? 5. : 9.); vec3 lamp = hue < .3 ? gInk[1] : hue < .5 ? gInk[3] : hue < .62 ? gInk[2] : hue < .8 ? gInk[7] : gInk[5];
  vec3 o = toned((lit ? .05 + .75*u_walls : .02 + .2*u_walls) + (lit ? .42 : .2)*sweep*(.35 + u_walls)); float e = max(px, .006), k = u_lights*1.5, tw = 1.;
  vec2 s = kind < 1. ? vec2(2.6, .46) : kind < 2. ? vec2(.62, 3.4) : kind < 3. ? vec2(1.7, 1.1) : vec2(.24, .3), c = u/s, i = floor(c), q = (fract(c) - .5)*s; float h = hash12(i + id*3.7), room = vnoise3(vec3(i*vec2(.37, .29), id*7.1)), on = step(.72 - .5*u_lights*(.6 + .8*h1(id, 22.)), room)*step(.25, h); if(fract(h*91.) < u_twinkle*.4) on *= step(.35, fract(uPhase*floor(2. + 6.*fract(h*57.)) + h*13.));
  float m = kind < 1. ? smoothstep(e, -e, abs(q.y) - .035)*smoothstep(e, -e, abs(q.x) - s.x*(.2 + .28*fract(h*7.))) : kind < 2. ? smoothstep(e, -e, abs(q.x) - .032)*smoothstep(e, -e, abs(q.y) - s.y*(.15 + .33*fract(h*7.))) : kind < 3. ? smoothstep(e, -e, max(abs(q.x)/s.x, abs(q.y)/s.y) - .43)*.55*(.4 + .6*smoothstep(-.5, .5, q.y/s.y + q.x/s.x)) : smoothstep(e, -e, max(abs(q.x), abs(q.y)) - .045);
  float g = kind < 1. ? exp(-abs(q.y)*11.) : kind < 2. ? exp(-abs(q.x)*11.) : 0.; o = mix(o, lamp, min(1., on*step(.02, u_lights)*mix(m, .1, a*a)*(kind < 3. ? 1. : .9))); o += lamp*g*on*.16*k*u_glow;
  float line = kind < 2. ? min(abs(fract(u.x/2.6) - .5)*2.6, 9.) : min((.5 - abs(q.x)/s.x)*s.x, (.5 - abs(q.y)/s.y)*s.y); if(kind < 3.) o = mix(o, lit ? toned(.62) : toned(.3), (1. - a)*.6*smoothstep(e, -e, line - .012));
  float fl = 5.5 + floor(4.*h1(id, 24.)), y = u.y - fl*floor(u.y/fl); return mix(o, lit ? gInk[7] : gInk[4], .8*smoothstep(e, -e, abs(y - .2) - .022));
}
// a shop: signs on boards between dark openings and lit windows
vec3 shop(vec2 u, float id, float px){
  float row = floor(u.y/1.05), y = fract(u.y/1.05); if(row < .5) { float x = fract(u.x/.5) - .5, h = h1(id + floor(u.x/.5), 31.), e = max(px, .006); return gInk[0] + (h < .5 ? gInk[1] : h < .7 ? gInk[7] : gInk[4])*(smoothstep(e, -e, abs(x)*.5 - .02) + .3*u_glow*exp(-abs(x)*9.))*smoothstep(.95, .8, y)*step(h, .85); }
  if(h1(id + row, 36.) < .3){                                         // a row of small posters
    float c = floor(u.x/.9), m = id*5. + c*3.1 + row*7.7; if(h1(m, 37.) < .8) return poster(m, -1., vec2(clamp((fract(u.x/.9) - .04)/.92, 0., 1.), 1. - clamp((y - .03)/.94, 0., 1.)), px/1.05); return wall(u, id + 9., false, px);
  }
  float len = 1.8 + 2.*h1(id + row, 32.), x = u.x/len + h1(id + row, 33.), k = id*3. + row*5.3 + floor(x)*2.1; vec2 st = vec2(fract(x), 1. - y);
  if(h1(k, 34.) > .35 + .65*u_signs || y < .1) return wall(u, id + 9., false, px);
  return wideSign(k, vec2(st.x, st.y/.9), px/.945);
}
vec2 hitBox(vec3 ro, vec3 inv, vec3 a, vec3 b, out float axis){ vec3 p = (a - ro)*inv, q = (b - ro)*inv, n = min(p, q), f = max(p, q); float t0 = max(n.x, max(n.y, n.z)), t1 = min(f.x, min(f.y, f.z)); axis = t0 == n.x ? 0. : t0 == n.y ? 1. : 2.; return vec2(t0, t1); }
// along the kerb: black shards that lean on one another, lit on one side, with a bright edge. u: along and up
vec4 bushes(vec2 u, float id, float px){
  vec4 o = vec4(0.); float e0 = max(px, .006);
  if(u_kerb > .5){                                                     // clouds: black, heaped up, each with a bright rim on the side of the light
    for(int j = 0; j < 3; j++){ float fj = float(j), s = .62 - .1*fj; for(int i = -2; i < 3; i++){ float k = floor(u.x/s) + float(i), a = h1(k + id, 40. + fj), b = h1(k + id, 50. + fj), r = s*(.55 + .4*a); vec2 c = vec2((k + .5 + (b - .5)*.5)*s, (1.05 - .4*fj)*u_bushes*(.45 + .55*b)*(.7 + .3*sin(k*.6 + id))), q = u - c; float d = length(q); if(d > r && !(abs(q.x) < r && q.y < 0.)) continue;
      float lit = dot(q/max(d, .001), vec2(-.5, .86)), rim = smoothstep(-e0, e0, d - r + .045*smoothstep(-.1, .9, lit)), arc = smoothstep(e0, -e0, abs(d - r*.66) - .012)*step(.72, lit); vec3 z = mix(gInk[0], b > .3 ? gInk[2] : gInk[6], (q.y > -.2*r ? 1. : 0.)*step(d, r)*step(-.1, lit)*max(rim, arc)); o = vec4(z, 1.); } }
    return o;
  }
  for(int j = 0; j < 3; j++){ float fj = float(j), s = .3 + .07*fj; for(int i = -2; i < 3; i++){ float k = floor(u.x/s) + float(i), a = h1(k + id, 40. + fj), b = h1(k + id, 50. + fj), H = (.35 + 1.15*b*b + .28*(2. - fj))*u_bushes*(.55 + .45*sin(k*.7 + fj*2.)*sin(k*.23)), lean = (a - .5)*.75, y = u.y/H; if(y > 1.) continue;
    float w = s*(.32 + .3*a)*(1. - y)*(.6 + 1.3*y), x = u.x - (k + .5)*s - lean*u.y*(.5 + .5*y); if(abs(x) > w + px) continue; vec3 c = x < -w*.15 ? toned(.12 + .75*pow(y, 1.6) + .16*a) : mix(gInk[0], b > .75 ? gInk[1] : gInk[4], .75*y*y); float e = max(px, .008); c = mix(c, mix(gInk[2], gInk[7], y), smoothstep(e, -e, abs(x + w*.15) - .008)*(.35 + .65*y)*smoothstep(.3, .05, px)); o = mix(o, vec4(c, 1.), smoothstep(px, -px, abs(x) - w)); } }
  return o;
}
// the sky, seen in direction d
vec3 skyAt(vec3 d, float px){
  float kind = floor(u_sky + .5), a0 = T*floor(u_skyTurns + .5); vec3 ink = u_skyInk < .5 ? gInk[0] : stopInk(floor(u_skyInk + .5) - 1.);
  float ce = .5, se = sqrt(1. - ce*ce); vec3 q3 = vec3(d.x, d.y*ce - d.z*se, d.y*se + d.z*ce); vec2 q = q3.xy/(1. + max(q3.z, -.9))*2.; float r = length(q), a = atan(q.x, q.y);   // flat, round a point high ahead
  if(kind < .5){                                                       // a black sun with thorns, hair-thin orbits and long blades of light turning round it
    float w = px*1.4, r0 = .19; vec3 c = mix(mix(gInk[0], ink, .55), ink, smoothstep(1.7, .3, r)); c = mix(c, mix(ink, gInk[6], .8), spray(smoothstep(.42, -.05, d.y), .35)); c = mix(c, gInk[6], .75*exp(-max(0., r - r0)*3.4)); if(r < r0 - w) return gInk[0];
    float n = 48., st = a - a0/n*0., tk = abs(fract(st/TAU*n) - .5)*TAU/n*r;                                        // orbits, with ticks on some
    for(int i = 0; i < 6; i++){ float f = float(i), R = r0 + .09 + f*(.1 + .035*f), wide = i % 3 == 1 ? .006 : .0016, dst = abs(r - R); c = mix(c, i == 3 ? gInk[1] : gInk[7], (i % 3 == 1 ? .9 : .6)*smoothstep(w, -w, dst - wide)); if(i % 2 == 1) c = mix(c, gInk[7], .8*smoothstep(w, -w, tk - .0015)*smoothstep(w, -w, abs(r - R - .02) - .012)); float pa = h1(f, 70.)*TAU + a0*(i % 2 == 0 ? 1. : -1.), pr = .012 + .03*h1(f, 71.); vec2 pv = q - R*vec2(sin(pa), cos(pa)); float pd = length(pv); if(pd < pr + w) c = mix(c, toned(sheen(.5*dot(pv, vec2(.7, -.7))/pr + .42)), smoothstep(w, -w, pd - pr)); }
    float m = 24., sp = abs(fract(a/TAU*m) - .5)*TAU/m*r, id2 = floor(a/TAU*m), long_ = (mod(id2, 6.) < .5 ? .5 : mod(id2, 2.) < .5 ? .16 : .08); float th = .013*(1. - (r - r0)/long_); if(r < r0 + long_) c = mix(c, gInk[7], smoothstep(w, -w, sp - th));
    for(int i = 0; i < 9; i++){                                        // the blades
      float f = float(i), g1 = h1(f, 60.), g2 = h1(f, 61.), g3 = h1(f, 62.); if(g3 > .3 + u_curl) continue; float R = .42 + .16*f, start = g1*TAU + a0*(g2 < .5 ? 1. : 2.), len = 1.1 + 2.1*g2, sA = mod(a - start, TAU)/len; if(sA > 1.) continue; bool thin = i % 3 == 2;
      float body = (thin ? .016 : .05 + .075*g3)*(.65 + .55*u_curl)*pow(sA, .7)*sqrt(max(0., 1. - pow(sA, 9.))), off = r - R*(1. + .3*sA), k = off/max(body, 1e-4), mm = smoothstep(w, -w, abs(off) - body); if(mm <= 0.) continue;
      vec3 z = thin ? (i == 5 ? gInk[1] : gInk[2]) : k > .1 ? toned(.62 + .38*smoothstep(.1, .5, k)*sA + .2*sA) : mix(ink*.55, gInk[6], spray(smoothstep(-1., .1, k)*.8, .2)); c = mix(c, z, mm*(thin ? 1. : smoothstep(0., .25, sA)));
    }
    return mix(c, gInk[0], smoothstep(w, -w, r - r0));
  }
  if(kind < 1.5){                                                      // night, with ribbons of smoke pouring off a horned head
    vec2 u = vec2(q.x*(1.6 + 1.1*max(0., -q.y)), q.y); float dn = -q.y; vec2 at = vec2(u.x*2.6, u.y*1.5 + uPhase*0.); float t1 = a0;
    float n = vnoise3(vec3(at*1.3 + vec2(0., 0.), 2. + .55*cos(t1))) + .5*vnoise3(vec3(at*2.7 + 4., 5. + .55*sin(t1))); u.x += .5*(n - .75) + .09*sin(u.y*8. + t1 + u.x*3.) + .06*sin(u.y*17. - t1 + u.x*6.) + .025*sin(u.y*37. + 2.*t1);
    float band = u.x*(5. + 6.*u_curl) + 1.3*sin(u.y*3.1 + t1 + u.x*2.) + .5*sin(u.y*6.3 - t1), body = smoothstep(.2, 1.9, abs(q.x))*.55 + .5*smoothstep(.55, 1.6, dn), w = px*9.; float ln = abs(fract(band) - .5), tone2 = fract(band*.5);
    vec3 c = mix(gInk[0], gInk[2], .75*spray(pow(tone2, 3.), .25)*(1. - body)); c = mix(c, mix(gInk[2], gInk[7], .5), smoothstep(w, -w, ln - .012)*(1. - body)); c = mix(c, gInk[0], smoothstep(-w, w, ln - .4)*.0); return c;
  }
  if(kind < 2.5){                                                      // rays from the end of the street, coarse dots over them
    vec2 u = d.xy/max(d.z, .05); float n = 9. + floor(u_curl*14.), ra = fract((atan(u.x, u.y + .1) + a0/n)/TAU*n), w = n*px/max(length(u), .1)*.3; vec3 c = mix(mix(ink, gInk[1], smoothstep(1.4, .1, r)), gInk[0], smoothstep(-w, w, .5*smoothstep(.1, 1.8, length(u)) - abs(ra - .5))*.85); c = mix(c, gInk[7], smoothstep(w, -w, abs(ra - .5) - .012));
    vec2 sq = q - vec2(0., .1); float sun = length(sq) - .42, cutl = abs(fract(sq.y*15.) - .5) - .5*smoothstep(.36, -.42, sq.y); c = mix(c, gInk[7], .8*smoothstep(px, -px, abs(sun - .07) - .003)); return mix(c, mix(gInk[3], gInk[7], smoothstep(-.4, .4, sq.y)), smoothstep(px, -px, sun)*smoothstep(-px*15., px*15., -cutl));
  }
  vec3 c = mix(gInk[0], ink, spray(smoothstep(.75, 0., d.y), .8)*.75); vec2 g = q*9.; vec2 i = floor(g), f = fract(g) - .5; float s = hash12(i + 3.), tw = .5 + .5*sin(T*floor(1. + 4.*fract(s*17.)) + s*40.); f -= (vec2(fract(s*7.), fract(s*13.)) - .5)*.6; float star = min(abs(f.x), abs(f.y))*7. + length(f); if(s < .15 + .35*u_curl) c = mix(c, gInk[7], smoothstep(.02, 0., star - .1*(.6 + tw*u_twinkle)));
  float ml = length(q - vec2(-.3, .25)), moon = ml - .24; c += gInk[3]*.5*u_glow*exp(-max(0., moon)*9.); c = mix(c, gInk[0], smoothstep(px, -px, moon)); return mix(c, mix(gInk[3], gInk[7], .5), max(smoothstep(px, -px, abs(moon) - .004 - .02*max(0., dot(q - vec2(-.3, .25), vec2(.7, .7)))), .6*smoothstep(px, -px, abs(ml - .33) - .0015)));
}
// what stands far off, past the end of the street: roofs, slabs and a few needles
vec4 skyline(vec3 d, float px){
  d.z = abs(d.z); if(d.z < .05 || d.y < 0.) return vec4(0.); vec2 u = d.xy/d.z; float w = px/d.z; vec4 o = vec4(0.); if(abs(u.x) > 3.) return o;
  for(int j = 0; j < 3; j++){ float s = .3 - .08*float(j), i = floor(u.x/s + float(j)*.37), h = h1(i, 90. + float(j)), x = fract(u.x/s + float(j)*.37), top = (.18 + .5*h*h)*(1. - .27*float(j))*u_tall; vec3 c = j == 0 ? mix(gInk[4], gInk[6], .35) : j == 1 ? mix(gInk[0], gInk[4], .55) : gInk[0];
    float in1 = min(x - .06, .94 - x)*s; if(h > .72){ top *= 1.7; in1 = min(in1, (top - u.y)*.09 + .001 - abs(x - .5)*s + .01); if(h > .84) c = gInk[1]; } float m = smoothstep(-w, w, min(in1, top - u.y)); vec2 g = vec2(x*s, u.y)/.026; float on = step(1. - .5*u_lights, hash12(floor(g) + i*7. + float(j))); if(h <= .84) c = mix(c, h > .4 ? gInk[3] : gInk[7], on*grid(g, vec2(.5, .6), min(.5, w/.026))*smoothstep(.02, .006, w)); o = mix(o, vec4(c, 1.), m); }
  return o;
}
// the column or the saucer: discs on one axis. Returns distance, part, height and angle on it, or a big distance
#define DISCS 6
vec4 disc(int i){ float H = u_midH; return u_middle < 1.5 ? (i == 0 ? vec4(1.15, 0., 5.3*H, 0.) : i == 1 ? vec4(1.3, 5.3*H, 5.3*H + .25, 1.) : i == 2 ? vec4(2.25, 5.3*H + .25, 5.3*H + 1.05, 2.) : i == 3 ? vec4(2.32, 5.3*H + 1.05, 5.3*H + 1.18, 1.) : vec4(0., 0., 0., -1.))
  : (i == 0 ? vec4(3.1, 6.2*H, 6.2*H + .85, 3.) : i == 1 ? vec4(2.1, 6.2*H - .55, 6.2*H - .12, 2.) : i == 2 ? vec4(1.25, 6.2*H - 1.15, 6.2*H - .62, 4.) : i == 3 ? vec4(1., 6.2*H - 1.6, 6.2*H - 1.24, 4.) : i == 4 ? vec4(.72, 6.2*H - 1.98, 6.2*H - 1.7, 4.) : vec4(.09, 0., 6.2*H - 1.9, 5.)); }
vec4 stack(vec3 ro, vec3 rd, vec2 c, out vec3 N){
  float best = 1e6, part = -1., h = 0., rr = 0.; N = vec3(0.); vec2 o = ro.xz - c, d = rd.xz; float A = dot(d, d);
  for(int i = 0; i < DISCS; i++){ vec4 k = disc(i); if(k.w < 0.) continue; float B = dot(o, d), C = dot(o, o) - k.x*k.x, D = B*B - A*C;
    if(D > 0.){ float t = (-B - sqrt(D))/A, y = ro.y + rd.y*t; if(t > 0. && y > k.y && y < k.z && t < best){ best = t; part = k.w; h = (y - k.y)/(k.z - k.y); rr = 1.; vec2 n = (o + d*t)/k.x; N = vec3(n.x, 0., n.y); } }
    float yb = rd.y > 0. ? k.y : k.z, t = (yb - ro.y)/rd.y; if(t > 0. && t < best){ vec2 q = o + d*t; if(dot(q, q) < k.x*k.x){ best = t; part = k.w + 10.; rr = length(q)/k.x; h = atan(q.x, q.y); N = vec3(0., -sign(rd.y), 0.); } } }
  return vec4(best, part, h, rr);
}
vec4 look(vec2 p){
  // stereographic lens: circles stay round however wide it gets, and tall buildings lean in
  float k = u_wide*.5, r = length(p), th = 2.*atan(r*k), sw = u_sway; float sc = floor(u_swayCycles + .5); vec3 rd = vec3(p/max(r, 1e-5)*sin(th), cos(th));
  rd.xy = rot(u_roll + .05*sw*sin(T*sc + 1.))*rd.xy; float up = u_look + .06*sw*sin(T*sc); rd.yz = rot(up)*rd.yz; rd.xz = rot(u_yaw + .13*sw*cos(T*sc))*rd.xz;
  gAsk = 2./uRes.y/uZoom*k*2.; float dr = floor(u_drive + .5); gDrive = dr; gFrom = uPhase*dr*BLOCK; vec3 ro = vec3(.55*sw*sin(T*sc)*min(1., u_street*.3) + u_step*(u_street - 1.1), u_eye + .25*sw*sin(T*sc + 2.), gFrom + u_walk); gRo = ro;
  vec3 inv = 1./(rd + vec3(1e-6)*step(abs(rd), vec3(1e-6))); float tH = 1e6, side = rd.x < 0. ? -1. : 1.; vec3 col = vec3(0.); float cover = 0., own = 0., W = u_street;
  vec3 R = vec3(rd.x*side, rd.yz), O = vec3(ro.x*side, ro.yz), I = 1./(R + vec3(1e-6)*step(abs(R), vec3(1e-6)));
  // the road
  if(rd.y < 0.){
    float t = -ro.y*inv.y; vec3 P = ro + rd*t; float px = gAsk*t/max(-rd.y, .05), z = P.z, x = P.x - u_bend*.045*(P.z - ro.z)*(P.z - ro.z); float per = dr > .5 ? dr*BLOCK : 6.*BLOCK, seam = dr > .5 ? 1.5 : 7.; float zz = mod(z + seam, per) - seam, zp = zz + u_plan*3.7; tH = t; cover = 1.;
    vec3 paint = u_roadInk < .5 ? gInk[7] : stopInk(floor(u_roadInk + .5) - 1.); float rag = (vnoise3(vec3(x*.9, zp*3.1, 1.)) - .5)*.55 + (vnoise3(vec3(x*1.6, zp*11., 4.)) - .5)*.5*smoothstep(.35, .7, vnoise3(vec3(x*1.3, zp*1.7, 9.))) + (vnoise3(vec3(x*5., zz*37., 6.)) - .5)*.16; rag *= u_dry; float e = max(px, .012);
    col = gInk[0]; float far = zz + rag*2.; float skew = x*.8 + zz*.22; vec2 cl = floor(vec2(skew + rag*1.3 + 40., zz*.45 - x*.12 + rag*.5 + 20.)); float cp = hash12(cl); if(cp < u_patches && far > 4.) col = cp < u_patches*.45 ? gInk[6] : cp < u_patches*.62 ? mix(gInk[1], gInk[3], .45) : cp < u_patches*.72 ? gInk[7] : gInk[0];
    col = mix(col, gInk[4], .85*u_haze*spray(smoothstep(.42, .75, vnoise3(vec3(x*.5, zz*.22, 7.)))*smoothstep(1., 5., zz), .8));
    col += (vnoise3(vec3(x*2.3, zz*.13, 3.)) < .5 ? gInk[1] : gInk[4])*.5*u_glow*pow(vnoise3(vec3(x*3.1, zz*.16, 12.)), 3.)*smoothstep(3., 14., zz);   // wet: the lights drawn out in long streaks
    float w = 1.05, st = abs(fract(x/w + .25 + rag*.45) - .5)*w, band = smoothstep(e, -e, st - .29)*smoothstep(-e, e, 10.3 + max(0., u_crossAt)*.8 - far)*smoothstep(-e, e, far - u_crossAt)*step(abs(x), W*mix(.4, 1.02, u_zebra)); band *= 1. - step(.01, u_dry)*smoothstep(.96 - .2*u_dry, .975 - .2*u_dry, vnoise3(vec3(x*7., zp*.9, 2.)) + .16*vnoise3(vec3(x*31., zp*7., 2.))); col = mix(col, paint, band*step(.01, u_zebra)); float st2 = abs(st - .4); col = mix(col, paint, .85*smoothstep(e, -e, st2 - .012)*smoothstep(-e, e, 10.3 + max(0., u_crossAt)*.8 - far)*smoothstep(-e, e, far - u_crossAt)*step(abs(x), W*mix(.4, 1.02, u_zebra))*step(.01, u_zebra)*step(e, .06));
    float dash = smoothstep(e, -e, abs(x + rag*.1) - .09)*step(fract(z/BLOCK*2.), .45)*step(12.5 + max(0., u_crossAt)*.8, far); col = mix(col, gInk[7], dash); float kerb = smoothstep(e, -e, abs(abs(x) - W + .55) - .07); col = mix(col, mix(gInk[6], gInk[7], .4), kerb); if(abs(x) > W - .48) col = mix(gInk[6], gInk[4], .5)*mix(1., .8, step(.5, fract(z/BLOCK*4.)));
    col = mix(col, gInk[0], u_shade*spray(smoothstep(4.6, .6, length(P.xz - ro.xz)), 1.)*.9);
  }
  // from block to block, on the one side this ray can reach
  float dir = R.z < 0. ? -1. : 1., b0 = floor(O.z/BLOCK);
  for(int n = 0; n < AHEAD; n++){
    float b = b0 + dir*float(n), z0 = b*BLOCK, tin = ((dir > 0. ? z0 : z0 + BLOCK) - O.z)*I.z; if(n > 0 && tin > tH) break;
    if(O.x + R.x*(tin + BLOCK*abs(I.z)) < W - 1.4 - 4.4*u_boards) continue;   // still over the road
    float id = (dr > .5 ? mod(b, dr) : b + 50.) + (side > 0. ? 131. : 0.), ax; vec2 h;
    float hp = 2.6 + 2.6*h1(id, 1.), big = h1(id, 7.), setb = 1.2 + 3.6*h1(id, 2.), ht = (big < .22 ? 6. + 3.*h1(id, 4.) : big < .62 ? 12. + 9.*h1(id, 4.) : 20. + 16.*h1(id, 4.))*u_tall, hw = 3.4 + 2.6*h1(id, 11.);
    // nearest things first, so what they hide is never painted
    if(u_perch > h1(id, 43.)){                                         // a figure on the roof of the shop, turned to face us
      vec2 c = vec2(W + 1.1 + .8*h1(id, 44.), z0 + 2. + 3.*h1(id, 45.)), F = normalize(c - O.xz); float den = dot(R.xz, F), t = dot(c - O.xz, F)/den, s = 1.5 + 1.1*h1(id, 46.), k = h1(id, 47.); if(den > .05 && t > 0. && t < tH){ vec3 P = O + R*t; vec2 q = vec2(dot(P.xz - c, vec2(F.y, -F.x))*side, P.y - hp - s*1.12 - .1*u_sway*sin(T*2. + id))/s; k = k < .3 ? 0. : k < .55 ? 1. : k < .85 ? 3. : 4.; vec4 g = cut(k, q/vec2(1., 1.25), gAsk*t/(2.5*s), shut(id + 7.)); if(g.a > .5){ tH = t; col = g.rgb; own = .5; cover = 1.; } }
    }
    if(u_bushes > .01){ float t = (W - .42 - O.x)*I.x; vec3 P = O + R*t; if(t > 0. && t < tH && P.z > z0 && P.z < z0 + BLOCK && P.y < 1.6*u_bushes && abs(P.z - O.z) < 26.){ vec4 g = bushes(vec2(mod(P.z, dr > .5 ? dr*BLOCK : 1e5), P.y), side*7., gAsk*t/max(abs(R.x), .15)); if(g.a > .5){ tH = t; col = g.rgb; own = 0.; cover = 1.; } } }
    // a sign sticking out over the pavement, facing down the street. Signs seen almost edge-on are left out and posters shrink away: this lens bends them into dark streaks
    for(int j = 0; j < 2; j++){ float g = float(j), zs = z0 + .4 + g*3.4, t = (zs - O.z)*I.z, sw3 = .75 + .35*h1(id + g, 23.), sh = min(sw3*5., hp + .2), y0 = max(1.5, hp + .1 + .9*h1(id + g, 24.) - sh); vec3 P = O + R*t; if(R.z > .16 && t > 0. && t < tH && h1(id + g, 25.) < u_signs && P.x > W - sw3 && P.x < W && P.y > y0 && P.y < y0 + sh){ vec2 st = vec2((P.x - W + sw3)/sw3, 1. - (P.y - y0)/sh); if(side < 0.) st.x = 1. - st.x; tH = t; cover = 1.; float px = gAsk*t/max(R.z, .2); col = tallSign(id + 70. + g, st, px/sh); float off = h1(id + g, 26.); own = .6; if(off < u_twinkle*.3 && fract(uPhase*floor(3. + 8.*off) + off*9.) < .12){ col = mix(gInk[0], col, .25); own = 0.; } } }
    // posters: boards on a slant, so you see them from down the street. Sometimes a second one above the first
    float up1 = 0.;
    for(int j = 0; j < 3; j++){                                         // the third faces the other way, for when you turn round
      float g = id + float(j)*61.; if(j == 1 && h1(id, 38.) > .55) continue; if(j == 2 && h1(id, 39.) > .6) break;
      float A = mix(.12, 1.25, u_slant*(.7 + .5*h1(g, 17.))), pw = (2.9 + 1.9*h1(g, 18.))*u_boards*min(1.15, .55 + W*.14), ph = pw*1.25, py = j != 1 ? hp + .3 + ph*.5 + 1.6*h1(g, 19.)*u_tall : up1 + ph*.52; up1 = py + ph*.5;
      float bk = j == 2 ? -1. : 1.; vec3 ex = vec3(-sin(A)*bk, 0., cos(A)), nn = vec3(-cos(A), 0., -sin(A)*bk), C = vec3(W + .9 - sin(A)*pw*.28, py, z0 + BLOCK*(j == 2 ? .3 : .62 - .1*float(j))); float face = smoothstep(.1, .34, dot(normalize(O - C), nn)); if(face <= 0.) continue; pw *= face; ph *= face; float den = dot(R, nn), t = dot(C - O, nn)/den; if(den >= -.03 || t <= 0. || t >= tH) continue;
      vec3 q = O + R*t - C; vec2 u = rot((h1(g, 27.) - .5)*.62*u_tilt)*vec2(-dot(q, ex), q.y); u.x += u.y*(h1(g, 28.) - .5)*.5*u_tilt; vec2 a = abs(u)/vec2(pw, ph)*2.; if(max(a.x, a.y) > 1.) continue;
      tH = t; cover = 1.; float px = gAsk*t/max(sqrt(-den), .3), pickF = h1(g, 29.), fw = .1*u_boards; vec2 in2 = vec2(pw, ph)*.5 - abs(u); float e = min(in2.x, in2.y); vec3 fr = pickF < .3 ? gInk[1] : pickF < .55 ? gInk[2] : pickF < .7 ? gInk[5] : pickF < .85 ? gInk[7] : gInk[0]; vec2 st = u/(vec2(pw, ph) - 2.*fw)*vec2(side > 0. ? 1. : -1., -1.) + .5;
      if(e >= fw){ col = poster(g, mod((dr > .5 ? mod(b, dr) : b)*5. + (side > 0. ? 3. : 8.) + float(j)*(mod(b, 2.) < .5 ? 9. : 5.) + u_plan, ${POSTER_KINDS}.), st, px/ph); own = gLive > .5 ? .7 : .3; gLive = 0.; continue; }
      col = mix(gInk[0], mix(fr, gInk[7], .25), smoothstep(px, -px, abs(e - fw*.55) - .018)) + fr*.35*u_glow*exp(-abs(e - fw*.55)*26.); own = .35;
      if(h1(g, 35.) < u_bulbs){ float along = in2.x < in2.y ? u.y : u.x, gap = .3, bd = length(vec2((fract(along/gap) - .5)*gap, e - fw*.5)), run = step(.4, fract(floor(along/gap)/3. + uPhase*floor(4. + 8.*u_twinkle) + .13)); col = mix(col, mix(gInk[3], gInk[7], run), smoothstep(px, -px, bd - .034)); }
    }
    h = hitBox(O, I, vec3(W, 0., z0), vec3(W + 14., hp, z0 + BLOCK - .12), ax);                        // the shop
    if(h.x < h.y && h.x > 0. && h.x < tH){ tH = h.x; vec3 P = O + R*tH; float px = gAsk*tH; own = 0.; cover = 1.; col = ax == 1. ? gInk[0] : ax == 0. ? shop(vec2(side > 0. ? z0 + BLOCK - P.z : P.z - z0, P.y), id, px/max(sqrt(abs(R.x)), .3)) : wall(P.xy - vec2(W, 0.), id + 4., true, px/max(abs(R.z), .15)); }
    float z1 = z0 + .5 + 1.3*h1(id, 12.), z2 = z0 + BLOCK - .6 - 1.5*h1(id, 13.); h = hitBox(O, I, vec3(W + setb, hp - .1, z1), vec3(W + setb + hw, ht, z2), ax);   // the tower
    if(h.x < h.y && h.x > 0. && h.x < tH){
      tH = h.x; vec3 P = O + R*tH; bool front = ax == 0.; float px = gAsk*tH/max(sqrt(abs(front ? R.x : R.z)), .3), len = front ? z2 - z1 : hw, a = front ? P.z - z1 : P.x - W - setb; bool lit = (h1(id, 14.) < .5) == front; own = 0.; cover = 1.;
      col = ax == 1. ? gInk[4]*.3 : wall(vec2(a, P.y), id, lit, px); float e = .05 + px*.5, edge = min(min(a, len - a), ht - P.y); col = mix(col, lit ? gInk[0] : mix(gInk[4], gInk[6], .5), smoothstep(e, e - px, edge)*.85);
      if(ax != 1.){ float k = h1(id, 67.); col = mix(col, k < .4 ? gInk[5] : k < .75 ? gInk[4] : gInk[1], .8*min(1., u_glow)*spray(exp(-max(0., P.y - hp)*.42), .9)); }   // light from the street, blown up the wall
      // big letters down the tower
      float sw2 = min(len*.86, 2.4 + 1.8*h1(id, 15.)), sh = min(sw2*5., ht - hp - 1.6), y1 = ht - .9; vec2 st = vec2((a - len*.5)/sw2 + .5, (y1 - P.y)/sh); if(ax != 1. && h1(id + (front ? .5 : 0.), 16.) < u_signs && sh > 4. && st.x > 0. && st.x < 1. && st.y > 0. && st.y < 1.){ if(front ? side > 0. : side*R.z < 0.) st.x = 1. - st.x; float sg = id + (front ? 40. : 0.); col = h1(sg, 41.) < .72 ? painted(mix(col, gInk[0], .6), sg, st, px/sh) : tallSign(sg, st, px/sh); own = .5; }
      // small signs and pictures all over the lower floors
      else if(ax != 1. && P.y > hp + .2 && P.y < min(ht - 1., hp + 9.)){ vec2 cs = vec2(a/1.9, (P.y - hp)/1.15), ci = floor(cs), f2 = (cs - ci - vec2(.06, .1))/vec2(.88, .8); float sg = id*7. + ci.x*3.1 + ci.y*11.7 + (front ? 0. : 50.); if(h1(sg, 42.) < u_signs*.42 && (ci.x + 1.)*1.9 < len && f2.x > 0. && f2.x < 1. && f2.y > 0. && f2.y < 1.){ if(front ? side > 0. : side*R.z < 0.) f2.x = 1. - f2.x; col = wideSign(sg, vec2(f2.x, 1. - f2.y), px/.92); own = .5; } }
    }
    if(big > .4){                                                      // the top: a narrower part, and on some a needle
      float in1 = .55 + .5*h1(id, 63.), h2 = ht + (1.5 + 4.*h1(id, 64.))*u_tall; vec2 m = vec2(W + setb + hw*.5, (z1 + z2)*.5); h = hitBox(O, I, vec3(W + setb + in1, ht - .1, z1 + in1), vec3(W + setb + hw - in1, h2, z2 - in1), ax);
      if(h.x < h.y && h.x > 0. && h.x < tH){ tH = h.x; vec3 P = O + R*tH; bool front = ax == 0., lit = (h1(id, 14.) < .5) == front; float px = gAsk*tH/max(sqrt(abs(front ? R.x : R.z)), .3); own = 0.; cover = 1.; col = ax == 1. ? gInk[0] : wall(vec2(front ? P.z - z1 : P.x - W - setb, P.y), id + 3., lit, px); float e = .05 + px*.5; if(h2 - P.y < e*2.) col = lit ? gInk[7] : gInk[4]; }
      if(big > .55){ float h3 = h2 + (5. + 7.*h1(id, 65.))*u_tall, t = (m.y - O.z)*I.z; vec3 P = O + R*t; float w = .5*(1. - (P.y - h2)/(h3 - h2)) + gAsk*t*.4; if(t > 0. && t < tH && P.y > h2 - .1 && P.y < h3 && abs(P.x - m.x) < w){ tH = t; cover = 1.; own = .4; vec3 k = h1(id, 66.) < .7 ? gInk[1] : gInk[0]; col = P.x < m.x ? k : mix(k, gInk[0], .55); } }
    }
  }
  float d1 = tH < 1e5 ? tH*abs(rd.z) : 1e5;
  if(cover < .5){ col = uTransp > .5 || uBgMode == 2 ? vec3(uMatte) : skyAt(rd, gAsk); if(uTransp < .5) cover = 1.; else cover = 0.; }
  else { float fog = u_haze*smoothstep(12., 74., d1); col = mix(col, mix(gInk[6], gInk[7], .35), spray(fog*(1. - .6*smoothstep(.0, .5, rd.y)), .3)*(1. - .55*own)); }
  if(tH > 1e5 && u_haze > .01){ vec4 g = skyline(rd, gAsk); col = mix(col, g.rgb, g.a); cover = max(cover, g.a); }
  // the head in the sky
  if(u_demon > .01 && u_sky > .5 && u_sky < 1.5 && tH > 1e5){ vec3 c = normalize(vec3(-.12 + .05*sin(T), 1.75, 1.)), ex = normalize(cross(vec3(0., 1., 0.), c)), ey = cross(c, ex); vec2 q = vec2(dot(rd, ex), dot(rd, ey))/max(dot(rd, c), .1)/(.42*u_demon); vec4 g = dot(rd, c) > .1 ? cut(0., q/vec2(1., 1.25), gAsk/(1.05*u_demon), shut(3.)) : vec4(0.); col = mix(col, g.rgb, g.a); cover = max(cover, g.a); }
  // at the end of the street
  if(u_beast > .01 && rd.z > 0.){ float t = 58.*inv.z; vec3 P = ro + rd*t; if(t < tH || tH > 1e5){ float s = 6.5*u_beast; vec2 q = vec2(P.x - u_bend*.045*58.*58.*.3, P.y - s*.95 - .5*sin(T*2.)*u_sway)/s; vec4 g = cut(1., q/vec2(1., 1.25), gAsk*t/(s*2.5), shut(5.)); col = mix(col, g.rgb, g.a); cover = max(cover, g.a); if(g.a > .5) tH = t; } }
  // the middle. F points from us to it, and what stands there turns to face us
  if(u_middle > .5){
    vec2 c = vec2(u_midX, gFrom + u_midZ), to = c - ro.xz, F = normalize(to + vec2(0., 1e-4)); float tB = dot(to, F)/dot(rd.xz, F); vec3 PB = ro + rd*tB; float aB = dot(PB.xz - c, vec2(F.y, -F.x)); vec3 N; vec4 h = stack(ro, rd, c, N); float topY = u_middle < 1.5 ? 5.3*u_midH + 1.18 : 6.2*u_midH + .85;
    if(u_bolt > .01 && tB > 0.){ float t = tB; vec3 P = PB; if(t < tH || tH > 1e5){ float y = P.y - topY - (u_rider > 1.5 ? 10.2 : u_rider > .5 ? 5.4 : 0.), n = mod(floor(uPhase*floor(u_jolts + .5) + .37), max(1., floor(u_jolts + .5))), hit = .35 + .65*h1(n, 81.); if(y > 0.){ float g = 0., q = (aB - (u_rider > 1.5 && u_rider < 2.5 ? 1.45 : 0.)*smoothstep(9., 0., y))/(1. + y*.05), w = min(1., y*.35), px3 = gAsk*t/(1. + y*.05); y = 7.*log(1. + y*.16);
        for(int i = 0; i < 3; i++){ float f = float(i), s = n*7. + f*31., x = q + w*((vnoise3(vec3(y*(1.1 + f*.5), s, 1.)) - .5)*(1.1 + f*1.3) + (vnoise3(vec3(y*3.1, s, 2.)) - .5)*.8 + (vnoise3(vec3(y*8., s, 3.)) - .5)*.25); g = max(g, (.19 - f*.07 + px3)/max(abs(x), .001)); } 
        float loops = 1e3; for(int i = 0; i < 4; i++){ float f = float(i), yy = 2.2 + f*2.1; vec2 e = vec2(q*(.9 - .13*f), (y - yy)*(3.2 - f*.3)); loops = min(loops, abs(length(e) - .55 - .32*f - .12*sin(atan(e.y, e.x)*3. + T + f))/2.); } g = max(g, (.06 + px3)/max(loops, .002)*smoothstep(1., 3., y)); g *= hit*u_bolt*smoothstep(17., 12., y); vec3 z = mix(gInk[5], vec3(1.), smoothstep(1.2, 2.2, g)); float a = smoothstep(.55, 1.1, g); col = mix(col, z, a); col += gInk[5]*min(g, 1.)*g*.35*u_glow; cover = max(cover, a); } } }
    if(h.x < tH){
      vec3 P = ro + rd*h.x; float px = gAsk*h.x, part = h.y; bool under = part > 9.; if(under) part -= 10.; vec3 base = part < .5 ? gInk[0] : part < 1.5 ? gInk[0] : part < 2.5 ? mix(gInk[1], gInk[3], u_middle > 1.5 ? .55 : 0.) : part < 3.5 ? mix(gInk[1], gInk[3], .55) : part < 4.5 ? gInk[2] : mix(gInk[6], gInk[3], .4);
      float sun = dot(N, normalize(vec3(-.75, 0., -.55))), turnN = atan(N.x, -N.z)/TAU; vec3 dim = part < .5 || part > 4.5 ? gInk[0] : base*vec3(.5, .28, .4); col = under ? gInk[0] : part < .5 ? gInk[0] : toned(sheen(turnN*2. + .3 + .12*h.z)); if(!under && part > 1.5 && part < 4.5){ float hl = part < 2.5 ? line01(h.z - .5, .09, .03) : line01(h.z - .16, .07, .03); col = mix(col, base, hl); col = mix(col, gInk[0], .85*line01(h.z - (part < 2.5 ? .34 : .28), .02, .02)); }
      if(!under && part > 1.5 && part < 3.5){ float an = atan(N.x, -N.z); if(part > 2.5){ vec2 g = vec2((fract(an*3.2 + T*floor(u_skyTurns + .5)/TAU*3.2*0.) - .5)/3.2*3.1, (h.z - .5)*.85); float dm = abs(g.x) + abs(g.y); col = mix(col, gInk[6], smoothstep(px, -px, dm - .19)); } col = mix(col, gInk[7], .7*smoothstep(.93, .97, h.z)); }
      if(!under && part < .5){ float an = atan(N.x, -N.z); vec2 st = vec2(an/1.5 + .5, 1. - h.z*1.04); if(st.x > 0. && st.x < 1. && st.y > 0.) col = tallSign(3.3, vec2(st.x, st.y), px/5.3); else col = wall(vec2(an*1.15 + 9., P.y), 77., false, px); }
      if(under && part > 2.5 && part < 3.5){ float n = 12., q = mod(h.z + T*floor(u_skyTurns + .5)/n, TAU/n) - PI/n; vec2 l = vec2(q*h.w*3.1, (h.w - .84)*3.1); float dl = length(l); col = mix(col, gInk[1], spray(exp(-dl*3.), .6)); col = mix(col, mix(gInk[3], gInk[7], .7), smoothstep(px, -px, dl - .22)); if(h.w > .965) col = mix(gInk[1], gInk[3], .45); }
      else if(under && part > 1.5 && part < 2.5 && h.w > .93) col = base; tH = h.x; cover = 1.;
    }
    if(u_rider > .5 && tB > 0.){ float t = tB; vec3 P = PB; if(t < tH + .5 || tH > 1e5){ float big = u_rider > 1.5 ? 2.7 : 1.5, s = 1.62*(1. + .03*sin(T*2.)/big), k = u_rider < 1.5 ? 3. : floor(u_rider + 2.5); vec4 g = cut(k, vec2(aB, P.y - topY - 1.93*big*(2. - s/1.62) + .02)/vec2(1.6, 2.*s/1.62)/big, gAsk*t/(4.*big), shut(9.)); col = mix(col, g.rgb, g.a); cover = max(cover, g.a); } }
  }
  return vec4(col, cover);
}
vec3 image(vec2 p){
  mixInks(); gSpeck = speck(); vec4 s = vec4(0.), one = vec4(0.); float edge = 0.; vec2 px = vec2(2./uRes.y/uZoom); float n = 1.;
  for(int i = 0; i < 4; i++){                                          // two looks everywhere, two more where they or the pixels beside them differ
    vec2 o = i == 0 ? vec2(-.125, -.375) : i == 1 ? vec2(.375, -.125) : i == 2 ? vec2(.125, .375) : vec2(-.375, .125);
    vec4 c = look(p + o*px); s += c;
    n = float(i + 1); vec4 e = i == 0 ? fwidth(c) : abs(c - one); if(i == 0) one = c; edge = max(edge, max(max(e.r, e.g), max(e.b, e.a))); if(i == 1 && edge < .11) break;
  }
  s /= n; vec3 col = s.rgb; float cover = s.a;
  if(u_watcher > .01){                                                 // someone with their back to us, close by, and a ring of light over them
    vec2 h = vec2(uRes.x/uRes.y, 1.)/uZoom; float z = .44*u_watcher*min(1., h.x*.7 + .3); vec2 c = vec2(u_watchX*(h.x - z*.55), -h.y + z*(.62 + .025*u_sway*sin(T)) + z*(u_guest > 1.5 && u_guest < 2.5 ? 0. : .22)), q = (p - c)/z; vec4 g = cut(floor(u_guest + .5), q/vec2(1., 1.25), px.y/(z*2.5), shut(11.));
    if(u_guest > 1.5 && u_guest < 2.5){
    vec2 e = rot(-.12 + .05*u_sway*sin(T))*(q - vec2(0., 1.3)); vec2 k = e*vec2(1., 3.4); float kl = length(k), ring = abs(kl - .62)/max(length(k*vec2(1., 3.4))/max(kl, .001), .2), w = px.y/z; 
    float ha = abs(fract(atan(k.x, k.y)/TAU*24.) - .5)*TAU/24.*kl, ring2 = abs(kl - .76)/max(length(k*vec2(1., 3.4))/max(kl, .001), .2), halo = max(max(smoothstep(w, -w, ring - .018), smoothstep(w, -w, ring2 - .004)), smoothstep(w, -w, ha - .006)*step(.66, kl)*step(kl, .76)), gl = exp(-ring*13.)*u_glow; col = mix(col, gInk[5], min(1., gl*.9)); col = mix(col, vec3(1.), halo); cover = max(cover, max(halo, min(1., gl*.9))); col = mix(col, g.rgb, g.a); cover = max(cover, g.a);
    } else { col = mix(col, g.rgb, g.a); cover = max(cover, g.a); }
  }
  float tooth = (hash12(floor(gl_FragCoord.xy*max(1., 1080./uRes.y))) - .5)*.6 + (vnoise3(vec3(gl_FragCoord.xy*min(1., 1080./uRes.y)*.33, 4.)) - .5); col *= 1. + u_paper*.2*tooth; col += u_paper*.02*tooth;
  if(uTransp > .5) return bgDone(vec4(col, 1. - cover)); return bgDone(vec4(col, 0.));
}`
};
SCENES.hoarding = {
  name:'Hoarding', kind:'2d', group:'forms', bg:true, image:true, posters: ep => ep.across < 1.5 ? 'one' : 'sheet',
  params:[
    ['who','Poster: 29 cyberpunk, then 29 advertising, then 29 gonzo. In each: people, things or creatures, cut-outs, more people',0,POSTER_WHO*3 - 1,1,3,I], ['dress','Its layout and words: its own · cyberpunk · advertising · gonzo',0,3,1,0,I], ['cast','Cast',0,99,1,3,I], ...POSTER_MIX.map(a => [a[0], 'Wall: ' + a[1][0].toLowerCase() + a[1].slice(1), ...a.slice(2)]), ['across','Posters across (1: just the one)',1,14,1,1,I], ['only','Wall: any poster · people · things and creatures',0,2,1,0,I], ['mess','Pasted crooked',0,1,.01,.5], ['yours','Your picture among them',0,1,.01,.35], ...POSTER_LIVE,
    ['size','Size',.2,3,.01,.86], ['turn','Turned to one side',-1.2,1.2,.01,.32], ['lean','Leans back',-1,1,.01,-.16], ['tilt','Crooked',-3.142,3.142,.005,.06], ['persp','Perspective',0,1,.01,.5],
    ['frame','Frame',0,.2,.002,.018], ['bulbs','Bulbs round the frame',0,1,1,0,B], ['depth','Thickness of the board',0,.4,.005,.12], ['wear','Worn and torn',0,1,.01,0], ['dots','Printed dots',0,1,.01,0],
    ['blinks','Blinks / loop',0,8,1,2,I], ['swaps','Posters change: times / loop',0,16,1,2,I], ['sway','Sway',0,1,.01,.4], ['swayCycles','Sway cycles / loop',1,6,1,1,I], ['slideX','Wall slides across: posters / loop',-8,8,1,0,I], ['slideY','Wall slides up: posters / loop',-8,8,1,4,I], ['run','Bulbs run',0,1,1,1,B],
    ['paper','Paper grain',0,1,.01,.1], ['glow','Glow',0,1.5,.01,.3], ['frameInk','Frame colour (palette)',0,5,1,1,I], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-6,6,1,0,I],
  ],
  groups:{...LIVE_GROUPS, who:'Shape', dress:'Shape', cyber:'Shape', ads:'Shape', gonzo:'Shape', cross:'Shape', cast:'Shape', across:'Shape', only:'Shape', mess:'Shape', yours:'Shape', size:'Layout', turn:'Layout', lean:'Layout', tilt:'Layout', persp:'Layout', frame:'Details', bulbs:'Details', depth:'Details', wear:'Details', dots:'Details',
    blinks:'Animation', swaps:'Animation', sway:'Animation', swayCycles:'Animation', slideX:'Animation', slideY:'Animation', run:'Animation', paper:'Glow & effects', glow:'Glow & effects', frameInk:'Colour & shading', offset:'Colour & shading', flow:'Colour & shading'},
  glsl: POSTER_LIB + `
float hb(vec2 i, float s){ return hash12(i*1.37 + s*11.3); }
bool shutNow(float h){ float b = floor(u_blinks + .5); return b > .5 && fract(uPhase*b + h) < .055; }
vec4 readInk(vec2 uv, float l){ vec4 c = textureLod(uPosters, uv, l); return vec4(inks(c.rgb), c.a); }
vec4 onePoster(vec2 st, float px){ float l = log2(max(px*1280., 1.)); vec2 pad = exp2(l)*.6/vec2(1024., 1280.); st = clamp(st, pad, 1. - pad); st.x = (st.x + (shutNow(.93) ? 1. : 0.))*.5; return readInk(st, l); }
vec4 fromSheet(float k, vec2 st, bool closed, float px){ vec4 c = readSheet(posterAt(k, closed), st, px); return vec4(inks(c.rgb), c.a); }
vec3 own(vec2 st, float px){ vec2 q = st - .5; float a = uImgSize.x/max(uImgSize.y, 1.)/.8; q *= a > 1. ? vec2(1./a, 1.) : vec2(1., a); vec4 c = textureLod(uImg, vec2(q.x + .5, .5 - q.y), log2(max(1., px*uImgSize.y))); return mix(gInk[7], c.rgb/max(c.a, .001), c.a); }
// a corner or a strip gone, down to old paper
float torn(vec2 u, float s){ return vnoise3(vec3(u*1.7, s*17.))*1.15 + .22*vnoise3(vec3(u*8., s*5.)) + .06*vnoise3(vec3(u*34., s)); }
vec4 wallOf(vec2 u, float px){                                          // sheets pasted over one another; u counts posters
  float dx = floor(u_slideX + .5), dy = floor(u_slideY + .5); vec2 rep = vec2(dx == 0. ? 1e4 : abs(dx), dy == 0. ? 1e4 : abs(dy)); u += uPhase*vec2(dx, dy); vec2 c0 = floor(u); vec3 col = gInk[0]; float best = -1., sw = floor(u_swaps + .5);
  for(int j = 0; j < 9; j++){ vec2 c = c0 + vec2(j % 3, j/3) - 1., i = mod(c, rep); float z = hb(i, 1.); vec2 q = u - c - .5 - (vec2(hb(i, 2.), hb(i, 3.)) - .5)*.5*u_mess; q = rot((hb(i, 4.) - .5)*.4*u_mess)*(q*vec2(.8, 1.))/vec2(.8, 1.); q /= 1. + .3*u_mess*hb(i, 5.); vec2 a = abs(q)*2.;
    if(max(a.x, a.y) > 1. || z < best) continue; float rip = torn(q*1.4 + i*3.1, z) - 1.1 + .5*u_wear; if(u_wear > 0. && rip > 0.){ if(rip < .035){ best = z; col = gInk[7]; } continue; } best = z;
    float t = sw > .5 ? fract(uPhase + hb(i, 6.))*sw : 0., n = floor(t), h = hb(i + n*7.7, 7.); vec2 st = vec2(q.x, -q.y) + .5; float k = u_only < .5 ? floor(h*${POSTER_KINDS}.) : u_only < 1.5 ? floor(h*16.) : 8. + floor(h*8.); if(u_only > .5 && u_only < 1.5 && k > 7.5) k += 8.;
    if(uShowN > .5 && hb(i + n, 9.) < u_live) col = liveForm(hb(i + n*3.1, 10.), hb(i + n, 11.), hb(i + n, 12.)*20., st, px); else if(uImgOn > .5 && hb(i + n, 8.) < u_yours) col = own(st, px); else col = fromSheet(k, st, shutNow(z), px).rgb;
    float e = min(1. - a.x, 1. - a.y); if(e < .035) col = gInk[7]; col *= mix(.72, 1., smoothstep(0., .02, e)); }
  return vec4(best < 0. ? mix(gInk[0], gInk[4], .3) : col, 1.);
}
vec3 image(vec2 p){
  mixInks(); gSpeck = speck(); vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.); float sc = floor(u_swayCycles + .5), px = 2./uRes.y/uZoom; bool many = u_across > 1.5; float kd = mod(floor(u_who + .5), ${POSTER_WHO}.); bool cutout = !many && kd > 15.5 && kd < ${15.5 + POSTER_CUTS.length};
  p *= rot(u_tilt + .03*u_sway*sin(T*sc + 1.)); float ya = u_turn + .16*u_sway*sin(T*sc), xa = u_lean + .1*u_sway*cos(T*sc); vec3 ex = vec3(cos(ya), 0., sin(ya)), ey = vec3(-sin(ya)*sin(xa), cos(xa), cos(ya)*sin(xa)), ez = cross(ex, ey);
  float D = mix(30., 2.6, u_persp), S = many ? u_size*1.16 : u_size; vec3 ro = vec3(0., 0., -D), rd = vec3(p, D); vec4 col = bg; float glowD = 1e3;
  vec2 hb2 = many ? vec2(1e3) : vec2(.8, 1.)*S; int steps = many || cutout || u_depth < .001 ? 1 : 7;
  for(int i = steps - 1; i >= 0; i--){                                 // the board's side is a few copies of it, one behind another
    float back = float(i)/6.*u_depth*S; vec3 c = ez*back; float t = dot(c - ro, ez)/dot(rd, ez); vec3 q = ro + rd*t - c; vec2 u = vec2(dot(q, ex), dot(q, ey)); float w = px*t*1.3;
    if(many){ float n = 2.*max(1., uRes.x/uRes.y)/u_across/u_size; vec2 g = u/vec2(n, n*1.25); vec4 k = wallOf(g, w/(n*1.25)); col = vec4(k.rgb, 0.); if(u_dots > 0.){ vec2 f = fract(rot(.4)*u*70./S) - .5; col.rgb *= 1. - u_dots*.5*smoothstep(.34, .2, length(f)); } break; }
    vec2 a = hb2 - abs(u); float d = min(a.x, a.y);
    if(cutout){ vec2 st = vec2(u.x, -u.y)/(hb2*2.) + .5; if(d > 0.){ vec4 k = onePoster(st, w/(2.*S)); col = bgOver(col, k.rgb, k.a); } break; }
    glowD = min(glowD, max(-d, 0.)); float m = smoothstep(-w, w, d); if(m <= 0.) continue;
    if(i > 0){ col = bgOver(col, mix(gInk[0], stopInk(floor(u_frameInk + .5)), .3*float(i % 2)), m); continue; }
    float fw = u_frame*S*2.; vec2 in2 = hb2 - fw; vec2 st = vec2(u.x, -u.y)/(in2*2.) + .5; vec3 k; 
    if(d < fw){ k = mix(gInk[0], stopInk(floor(u_frameInk + .5)), smoothstep(.12*fw - w, .12*fw + w, min(d, fw - d)));
      if(u_bulbs > .5 && fw > .02){ vec2 len = hb2 - fw*.5; float n1 = floor(2.*len.x/(fw*1.15)), n2 = floor(2.*len.y/(fw*1.15)), n = a.x < a.y ? n2 : n1, L = a.x < a.y ? len.y : len.x, al = (a.x < a.y ? u.y : u.x)/L*.5*n + .5*mod(n, 2.); float dist = length(vec2((al - floor(al + .5))*2.*L/n, d - fw*.5)), on = u_run > .5 ? step(.34, fract(floor(al + .5)/3. + uPhase*8. + .13)) : 1.; k = mix(k, gInk[0], smoothstep(w, -w, dist - fw*.34)); k = mix(k, mix(gInk[3]*.7, gInk[7], on), smoothstep(w, -w, dist - fw*.26)); } }
    else { vec4 c4 = uShowN > .5 && u_live > .5 ? vec4(liveForm((mod(floor(u_who + .5), uShowN) + .5)/uShowN, 2., 0., st, w/(2.*S)), 1.) : uImgOn > .5 && u_yours > .99 ? vec4(own(st, w/(2.*S)), 1.) : onePoster(st, w/(2.*S)); k = c4.rgb; if(u_dots > 0.){ vec2 f = fract(rot(.4)*u*70./S) - .5; k *= 1. - u_dots*.5*smoothstep(.34, .2, length(f)); } if(u_wear > 0.){ float rip = torn(u*1.6, 3.) - 1.35 + .5*u_wear; k = mix(k, gInk[7], smoothstep(-.004, .004, rip)); k = mix(k, mix(gInk[6], gInk[4], step(.5, fract(u.y*9. + u.x*3.))), smoothstep(.03, .034, rip)); } }
    col = bgOver(col, k, m);
  }
  if(!many && !cutout) col.rgb += stopInk(floor(u_frameInk + .5))*u_glow*.6*exp(-glowD*7.)*col.a;
  float tooth = (hash12(floor(gl_FragCoord.xy*max(1., 1080./uRes.y))) - .5)*.6 + (vnoise3(vec3(gl_FragCoord.xy*min(1., 1080./uRes.y)*.33, 4.)) - .5); col.rgb *= 1. + u_paper*.2*tooth*(1. - col.a);
  return bgDone(col);
}`
};
