/* ============================================================================
   Crossfade: a transition between any two looks (different visualizers, layer
   stacks, starter scenes). For its length, draw() renders the outgoing look and
   the incoming one into offscreen buffers and blends them with one of a few
   transitions. Live it runs for Morph time; a sequence step takes its first loop;
   exports drive the amount directly (xfade.k), so every frame is exact.
   ========================================================================== */
const XF_KINDS = [['fade', 'Crossfade'], ['wipe', 'Wipe'], ['luma', 'Luma fade'], ['iris', 'Iris'], ['dip', 'Dip to black']];
const XF_IDS = XF_KINDS.map(k => k[0]);
const xfLabel = kind => (XF_KINDS.find(k => k[0] === kind) || XF_KINDS[0])[1];
let xfade = null;   // {from: {layers, active, s}, kind, k, t0?, dur?}: k is 0 (all outgoing) .. 1 (all incoming)
const XF_DEPTH = 3;   // transitions started during a transition nest this deep; deeper ones finish at once
// the outgoing look as it is drawn now: layer objects copied (their states are left alone from here on).
// A live transition still running is kept with it (prev), so a new one starts from the blend on screen, with no jump.
function xfSnapshot(){
  const snap = {layers: LAYERS.map(l => Object.assign({}, l)), active: ACTIVE, s: S, prev: xfade && xfade.t0 !== undefined ? xfade : null};
  let f = snap, d = 1;
  while(f.prev){ if(++d > XF_DEPTH){ f.prev = null; break; } f = f.prev.from; }
  return snap;
}
// start a live transition from the snapshot to whatever is current now
function startXfade(from, kind, durMs){
  if(!from || !from.layers.length) return;
  xfade = {from, kind: XF_IDS.includes(kind) ? kind : 'fade', k: 0, t0: performance.now(), dur: Math.max(50, durMs)};
}
function cancelXfade(){ xfade = null; }
// every scene a running transition draws, nested ones included
function xfScenes(){ const out = []; for(let x = xfade; x; x = x.from.prev) out.push(...x.from.layers.filter(l => layerOn(l) || l.matteId).map(l => l.st.scene)); return out; }
// live timing, called once per animation frame; waits while either look's shaders are still compiling
function stepXfade(now){
  if(!xfade || xfade.t0 === undefined) return;
  if(!scenesReady(scenesInUse().concat(xfScenes()))){ xfade.t0 = now - xfade.k*xfade.dur; return; }
  const x = Math.min(1, (now - xfade.t0)/xfade.dur);
  xfade.k = x*x*(3 - 2*x);
  for(let f = xfade.from; f.prev; ){   // nested transitions keep their own clocks; one that ends leaves its incoming look
    const p = f.prev, y = Math.min(1, (now - p.t0)/p.dur);
    p.k = y*y*(3 - 2*y);
    if(y >= 1) f.prev = null; else f = p.from;
  }
  if(x >= 1) xfade = null;
}
const XF_FS = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uA, uB;
uniform vec2 uRes;
uniform float uK;
uniform int uKind, uAlpha;   // uAlpha: a dip fades the picture's transparency too (PNG-sequence export)
void main(){
  vec2 st = gl_FragCoord.xy/uRes;
  vec4 a = texture(uA, st), b = texture(uB, st);
  float k = uK, s = .08, m;
  if(uKind == 1){                       // wipe: a soft edge sweeping left to right on a slight slant
    float x = st.x + (st.y - .5)*.25*uRes.y/uRes.x;
    m = 1. - smoothstep(-s, s, x - mix(-.2 - s, 1.2 + s, k));
  } else if(uKind == 2){                // luma: the incoming picture's bright parts arrive first
    float l = dot(b.rgb, vec3(.299, .587, .114));
    m = smoothstep(-s, s, k*(1. + 2.*s) - s - (1. - l));
  } else if(uKind == 3){                // iris: a circle opening from the centre
    vec2 q = (st - .5)*vec2(uRes.x/uRes.y, 1.);
    float R = k*(length(vec2(uRes.x/uRes.y, 1.))*.5 + s);
    m = 1. - smoothstep(R - s, R, length(q));
  } else if(uKind == 4){                // dip: out to black, then in from it
    vec4 p = k < .5 ? a : b;
    float f = abs(1. - 2.*k);
    o = vec4(p.rgb*f, uAlpha == 1 ? p.a*f : p.a);
    return;
  } else m = k;                         // crossfade
  o = mix(a, b, clamp(m, 0., 1.));
}`;
let xfProg = null;
const xfFBs = [];   // a pair of buffers for each nesting level
function forgetXfade(){ xfProg = null; xfFBs.length = 0; }
// draw one look (the current one, or a snapshot swapped in for the call) into a buffer
function xfDrawLook(look, fb, ph, now){
  const keep = {L: LAYERS, A: ACTIVE, S};
  if(look){ LAYERS = look.layers; ACTIVE = look.active; S = look.s; }
  try{ OUT_FB = fb; drawStack(ph, now); }
  finally{ LAYERS = keep.L; ACTIVE = keep.A; S = keep.S; }
}
// called by draw() while a transition runs
function drawXfade(ph, now){
  if(!xfLevel(xfade, null, OUT_FB, 0, ph, now)){ xfade = null; drawStack(ph, now); }   // no offscreen buffers: just cut
}
// one transition into a buffer: its outgoing look (itself a blend when a transition was running as it started) and its incoming one
function xfLevel(xf, inLook, out, d, ph, now){
  const w = canvas.width, h = canvas.height, set = xfFBs[d] || (xfFBs[d] = []);
  ensureFBSet(set, 2, w, h);
  if(!set[0] || !set[1]) return false;
  try{
    if(!xf.from.prev || !xfLevel(xf.from.prev, xf.from, set[0].fb, d + 1, ph, now)) xfDrawLook(xf.from, set[0].fb, xf.from.ph ?? ph, now);   // a timeline clip fading out keeps its own loop phase
    xfDrawLook(inLook, set[1].fb, ph, now);
  } finally { OUT_FB = out; }
  xfMix(set[0].tex, set[1].tex, out, xf.kind, xf.k);
  return true;
}
// blend picture a into picture b by transition `kind` at k (0 = all a .. 1 = all b), into buffer out
function xfMix(a, b, out, kind, k){
  const w = canvas.width, h = canvas.height;
  if(!xfProg) xfProg = quadProgram(XF_FS, ['uA', 'uB', 'uRes', 'uK', 'uKind', 'uAlpha']);
  const {pr, loc} = xfProg;
  gl.bindFramebuffer(gl.FRAMEBUFFER, out);
  gl.useProgram(pr); gl.viewport(0, 0, w, h);
  bindQuad();
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, a);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, b);
  gl.uniform1i(loc.uA, 1); gl.uniform1i(loc.uB, 2); gl.uniform2f(loc.uRes, w, h);
  gl.uniform1f(loc.uK, Math.max(0, Math.min(1, +k || 0))); gl.uniform1i(loc.uKind, Math.max(0, XF_IDS.indexOf(kind)));
  gl.uniform1i(loc.uAlpha, recording && recording.alpha ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE0);
}
