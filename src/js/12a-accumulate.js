/* ============================================================================
   Anti-aliasing and motion blur by sub-frame accumulation. One output frame is
   the average of several renders, each nudged by a sub-pixel offset (anti-
   aliasing) and, with motion blur, placed at a different moment inside the
   frame's shutter time. Exports and PNGs use it when the export dialog's
   Anti-aliasing / Motion blur options are on (both off by default).
   Averaging happens in linear light when half-float buffers are available.
   ========================================================================== */
let JITTER = [0, 0];   // sub-pixel offset the shaders add to gl_FragCoord (pixels)
let OUT_FB = null;     // where draw() puts its final image (null = the canvas)

const AA_CHOICES = [[1, 'Off'], [4, '4× samples'], [8, '8× samples'], [16, '16× samples']];
const BLUR_CHOICES = [[0, 'Off'], [.25, 'Light (90° shutter)'], [.5, 'Film (180° shutter)'], [1, 'Full (360° shutter)']];
const BLUR_MIN_SAMPLES = 8;   // fewer sub-frames turn motion blur into visible copies

function halton(i, b){ let f = 1, r = 0; while(i > 0){ f /= b; r += f*(i % b); i = Math.floor(i/b); } return r; }
// sub-pixel offsets in (-.5, .5): rotated grid for 4, Halton (2, 3) otherwise
function samplePattern(n){
  if(n <= 1) return [[0, 0]];
  if(n === 4) return [[.375, .125], [-.125, .375], [-.375, -.125], [.125, -.375]];
  return Array.from({length:n}, (_, k)=>[halton(k + 1, 2) - .5, halton(k + 1, 3) - .5]);
}
// time offset of sub-frame k, as a fraction of one frame: centred on the frame, spanning the shutter.
// Times are visited in a scrambled order so they don't line up with the offsets above.
function shutterOffset(k, n, shutter){
  if(!shutter || n <= 1) return 0;
  let step = Math.floor(n/2) + 1; while(gcd(step, n) !== 1) step++;
  return (((k*step) % n + .5)/n - .5)*shutter;
}
function gcd(a, b){ while(b){ [a, b] = [b, a % b]; } return a; }
function samplesFor(aa, shutter){ return Math.max(aa | 0 || 1, shutter > 0 ? BLUR_MIN_SAMPLES : 1); }

let accState = null;   // {w, h, float, sample:{fb,tex}, acc:[{fb,tex},{fb,tex}]}
let accProg = null, resolveProg = null;
function makeTarget(w, h, float){
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  if(float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if(!ok){ gl.deleteFramebuffer(fb); gl.deleteTexture(tex); return null; }
  return {fb, tex};
}
function freeTarget(t){ if(t){ gl.deleteFramebuffer(t.fb); gl.deleteTexture(t.tex); } }
function ensureAcc(w, h){
  if(accState && accState.w === w && accState.h === h) return accState;
  if(accState){ freeTarget(accState.sample); accState.acc.forEach(freeTarget); }
  let float = !!gl.getExtension('EXT_color_buffer_float');
  let acc = [makeTarget(w, h, float), makeTarget(w, h, float)];
  if(float && (!acc[0] || !acc[1])){ acc.forEach(freeTarget); float = false; acc = [makeTarget(w, h, false), makeTarget(w, h, false)]; }
  return accState = {w, h, float, sample: makeTarget(w, h, float) || makeTarget(w, h, false), acc};
}
// running average: acc = mix(previous, sample, 1/(k+1)); colour is premultiplied, so alpha averages correctly
const ACC_FS = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uPrev, uSample;
uniform vec2 uRes;
uniform float uW, uLin;
void main(){
  vec2 st = gl_FragCoord.xy/uRes;
  vec4 s = texture(uSample, st);
  if(uLin > .5) s.rgb = pow(max(s.rgb, 0.), vec3(2.2));
  o = mix(texture(uPrev, st), s, uW);
}`;
const RESOLVE_FS = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uAcc;
uniform vec2 uRes;
uniform float uLin;
void main(){
  vec4 c = texture(uAcc, gl_FragCoord.xy/uRes);
  if(uLin > .5) c.rgb = pow(max(c.rgb, 0.), vec3(1./2.2));
  o = clamp(c, 0., 1.);
}`;
function fullscreenPass(P, w, h){
  gl.useProgram(P.pr); gl.viewport(0, 0, w, h);
  bindQuad();
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
/* Render one finished frame into the canvas.
   ph: loop phase; now: seconds (grain only); o.samples: sub-frames; o.shutter: fraction of a frame (0 = no blur);
   o.frame: one frame's length in loop phase (needed for blur). */
function renderFrame(ph, now, o){
  if(recording && o.envelopes){
    const frames=o.envelopes;
    recording.routeBands=frames;
    // wrap at the track's exact length (a last partial window would drift from the looping soundtrack)
    const len=frames.seconds || frames.length/100, at=((now%len)+len)%len;
    recording.routeIndex=Math.min(frames.length-1,Math.floor(at*100+1e-6));
    recording.bands=frames[recording.routeIndex];
  }
  if(recording && o.w && (canvas.width !== o.w || canvas.height !== o.h)) throw new Error('Output size changed during export');
  const n = samplesFor(o && o.samples, o && o.shutter), shutter = (o && o.shutter) || 0;
  if(n <= 1){ JITTER = [0, 0]; OUT_FB = null; draw(ph, now); return; }
  const w = canvas.width, h = canvas.height, A = ensureAcc(w, h);
  if(!A.sample || !A.acc[0]){ if(recording) throw new Error("Insufficient GPU memory for sampling. Lower size or disable AA and blur."); JITTER = [0, 0]; OUT_FB = null; draw(ph, now); return; }   // no offscreen targets: plain frame
  if(!accProg) accProg = quadProgram(ACC_FS, ['uPrev', 'uSample', 'uRes', 'uW', 'uLin']);
  if(!resolveProg) resolveProg = quadProgram(RESOLVE_FS, ['uAcc', 'uRes', 'uLin']);
  const pat = samplePattern(n), frame = (o && o.frame) || 0, lin = A.float ? 1 : 0;
  let cur = 0;
  try{
    for(let k = 0; k < n; k++){
      JITTER = pat[k];
      OUT_FB = A.sample.fb;
      const p = ph + shutterOffset(k, n, shutter)*frame;
      draw(o.timeline ? o.sampleAt(shutterOffset(k, n, shutter)) : ((p % 1) + 1) % 1, now);
      const dst = A.acc[1 - cur], prev = A.acc[cur];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.useProgram(accProg.pr);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, prev.tex);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, A.sample.tex);
      gl.uniform1i(accProg.loc.uPrev, 1); gl.uniform1i(accProg.loc.uSample, 2);
      gl.uniform2f(accProg.loc.uRes, w, h); gl.uniform1f(accProg.loc.uW, 1/(k + 1)); gl.uniform1f(accProg.loc.uLin, lin);
      fullscreenPass(accProg, w, h);
      // unbind, so the next sub-frame can render into the sample texture without a feedback loop
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      cur = 1 - cur;
    }
  } finally { JITTER = [0, 0]; OUT_FB = null; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.useProgram(resolveProg.pr);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, A.acc[cur].tex);
  gl.uniform1i(resolveProg.loc.uAcc, 1); gl.uniform2f(resolveProg.loc.uRes, w, h); gl.uniform1f(resolveProg.loc.uLin, lin);
  fullscreenPass(resolveProg, w, h);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE0);
}
