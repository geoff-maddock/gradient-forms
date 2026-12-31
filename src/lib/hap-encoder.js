/* HAP video (https://github.com/Vidvox/hap): each frame is a picture in blocks the graphics card reads as they are,
   packed with Snappy, and the frames go in a QuickTime .mov. Hap is 4×4 blocks of DXT1 (8 bytes, no transparency),
   Hap Alpha of DXT5 (16 bytes). Browsers have no encoder for it, so this is one.
   Kept as its own file for testing; build-time inlined into index.html between the HAP-ENCODER markers. It is one
   function that uses nothing outside itself, so the page can also hand its source to workers (hapPool in 16b-hap.js). */
/* HAP-ENCODER-START */
const makeHapEncoder = () => {
  // the picture's 4×4 block under way: colours, how much each pixel's colour matters, and the best answer so far
  const R = new Float32Array(16), G = new Float32Array(16), B = new Float32Array(16), W = new Float32Array(16), A = new Uint8Array(16);
  const to5 = v => v <= 0 ? 0 : v >= 255 ? 31 : (v*31/255 + .5) | 0, to6 = v => v <= 0 ? 0 : v >= 255 ? 63 : (v*63/255 + .5) | 0;
  const from5 = v => (v << 3) | (v >> 2), from6 = v => (v << 2) | (v >> 4);
  const pack = (r, g, b) => (to5(r) << 11) | (to6(g) << 5) | to5(b);
  // for a block of one colour: the pair of ends whose colour a third of the way along is nearest to it
  const pairs = (from, n) => {
    const out = new Uint16Array(256);
    for(let v = 0; v < 256; v++){
      let best = 1e9;
      for(let a = 0; a < n; a++) for(let b = 0; b < n; b++){
        const x = from(a), y = from(b), e = Math.abs((2*x + y)/3 - v)*100 + Math.abs(x - y);   // cards round differently: keep the ends close
        if(e < best){ best = e; out[v] = a << 8 | b; }
      }
    }
    return out;
  };
  const ONE5 = pairs(from5, 32), ONE6 = pairs(from6, 64);
  const pal = new Float32Array(12);
  const fit = {err: 0, bits: 0}, best = {c0: 0, c1: 0, bits: 0};
  // each pixel's nearest of the four colours between two ends
  function match(c0, c1){
    const r0 = from5(c0 >> 11), g0 = from6(c0 >> 5 & 63), b0 = from5(c0 & 31), r1 = from5(c1 >> 11), g1 = from6(c1 >> 5 & 63), b1 = from5(c1 & 31);
    pal[0] = r0; pal[1] = g0; pal[2] = b0; pal[3] = r1; pal[4] = g1; pal[5] = b1;
    pal[6] = (2*r0 + r1)/3; pal[7] = (2*g0 + g1)/3; pal[8] = (2*b0 + b1)/3; pal[9] = (r0 + 2*r1)/3; pal[10] = (g0 + 2*g1)/3; pal[11] = (b0 + 2*b1)/3;
    let err = 0, bits = 0;
    for(let i = 0; i < 16; i++){
      let k = 0, least = 1e12;
      for(let j = 0; j < 4; j++){ const x = R[i] - pal[j*3], y = G[i] - pal[j*3 + 1], z = B[i] - pal[j*3 + 2], d = x*x + y*y + z*z; if(d < least){ least = d; k = j; } }
      err += least*W[i]; bits |= k << (i*2);
    }
    fit.err = err; fit.bits = bits >>> 0;
  }
  // the block's colour as two ends and 16 choices, into out at o
  function colour(out, o){
    let n = 0, mr = 0, mg = 0, mb = 0, r0 = 255, r1 = 0, g0 = 255, g1 = 0, b0 = 255, b1 = 0;
    for(let i = 0; i < 16; i++){
      const w = W[i]; if(!w) continue;
      n += w; mr += R[i]*w; mg += G[i]*w; mb += B[i]*w;
      if(R[i] < r0) r0 = R[i]; if(R[i] > r1) r1 = R[i]; if(G[i] < g0) g0 = G[i]; if(G[i] > g1) g1 = G[i]; if(B[i] < b0) b0 = B[i]; if(B[i] > b1) b1 = B[i];
    }
    if(r0 === r1 && g0 === g1 && b0 === b1){
      const r = ONE5[r0], g = ONE6[g0], b = ONE5[b0];
      best.c0 = (r >> 8) << 11 | (g >> 8) << 5 | b >> 8; best.c1 = (r & 255) << 11 | (g & 255) << 5 | b & 255; best.bits = 0xaaaaaaaa;
    } else {
      mr /= n; mg /= n; mb /= n;
      // the line through the colours that spreads them most
      let rr = 0, rg = 0, rb = 0, gg = 0, gb = 0, bb = 0;
      for(let i = 0; i < 16; i++){ const w = W[i], x = R[i] - mr, y = G[i] - mg, z = B[i] - mb; rr += w*x*x; rg += w*x*y; rb += w*x*z; gg += w*y*y; gb += w*y*z; bb += w*z*z; }
      let vr = rr, vg = rg, vb = rb;
      if(gg > rr && gg >= bb){ vr = rg; vg = gg; vb = gb; } else if(bb > rr){ vr = rb; vg = gb; vb = bb; }
      for(let k = 0; k < 4; k++){ const x = vr*rr + vg*rg + vb*rb, y = vr*rg + vg*gg + vb*gb, z = vr*rb + vg*gb + vb*bb, m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) || 1; vr = x/m; vg = y/m; vb = z/m; }
      let lo = 1e12, hi = -1e12, a = 0, b = 0;
      for(let i = 0; i < 16; i++){ if(!W[i]) continue; const d = R[i]*vr + G[i]*vg + B[i]*vb; if(d < lo){ lo = d; a = i; } if(d > hi){ hi = d; b = i; } }
      best.c0 = pack(R[b], G[b], B[b]); best.c1 = pack(R[a], G[a], B[a]);
      match(best.c0, best.c1); best.bits = fit.bits; let err = fit.err;
      // a faint gradient can fall between the few ends there are: a pair either side of its mean colour may do better
      if(r1 - r0 < 12 && g1 - g0 < 12 && b1 - b0 < 12){
        const r = ONE5[Math.round(mr)], g = ONE6[Math.round(mg)], b = ONE5[Math.round(mb)], c0 = (r >> 8) << 11 | (g >> 8) << 5 | b >> 8, c1 = (r & 255) << 11 | (g & 255) << 5 | b & 255;
        match(c0, c1); if(fit.err < err){ err = fit.err; best.c0 = c0; best.c1 = c1; best.bits = fit.bits; }
      }
      // then the ends that suit those choices best, while that helps
      for(let k = 0; k < 2 && err > 0; k++){
        let aa = 0, ab = 0, bbb = 0, ar = 0, ag = 0, abl = 0, br = 0, bg = 0, bbl = 0;
        for(let i = 0; i < 16; i++){
          const q = best.bits >>> (i*2) & 3, s = q === 0 ? 1 : q === 1 ? 0 : q === 2 ? 2/3 : 1/3, t = 1 - s, w = W[i];
          aa += w*s*s; ab += w*s*t; bbb += w*t*t; ar += w*s*R[i]; ag += w*s*G[i]; abl += w*s*B[i]; br += w*t*R[i]; bg += w*t*G[i]; bbl += w*t*B[i];
        }
        const det = aa*bbb - ab*ab; if(Math.abs(det) < 1e-6) break;
        const c0 = pack((ar*bbb - br*ab)/det, (ag*bbb - bg*ab)/det, (abl*bbb - bbl*ab)/det), c1 = pack((br*aa - ar*ab)/det, (bg*aa - ag*ab)/det, (bbl*aa - abl*ab)/det);
        if(c0 === best.c0 && c1 === best.c1) break;
        match(c0, c1); if(fit.err >= err) break;
        err = fit.err; best.c0 = c0; best.c1 = c1; best.bits = fit.bits;
      }
    }
    let {c0, c1, bits} = best;
    // DXT1 reads "first end not above the second" as three colours and a hole
    if(c0 < c1){ const c = c0; c0 = c1; c1 = c; bits = (bits ^ 0x55555555) >>> 0; } else if(c0 === c1) bits = 0;
    out[o] = c0; out[o + 1] = c0 >> 8; out[o + 2] = c1; out[o + 3] = c1 >> 8;
    out[o + 4] = bits; out[o + 5] = bits >>> 8; out[o + 6] = bits >>> 16; out[o + 7] = bits >>> 24;
  }
  // transparency: eight steps between the block's ends, or six and exact 0 and 255
  const steps = new Uint8Array(8), pick = new Uint8Array(16), kept = new Uint8Array(16);
  function choose(a0, a1){
    steps[0] = a0; steps[1] = a1;
    if(a0 > a1) for(let k = 1; k < 7; k++) steps[k + 1] = ((7 - k)*a0 + k*a1)/7;
    else { for(let k = 1; k < 5; k++) steps[k + 1] = ((5 - k)*a0 + k*a1)/5; steps[6] = 0; steps[7] = 255; }
    let err = 0;
    for(let i = 0; i < 16; i++){ let least = 1e9; for(let k = 0; k < 8; k++){ const d = Math.abs(A[i] - steps[k]); if(d < least){ least = d; pick[i] = k; } } err += least*least; }
    return err;
  }
  function clear(out, o){
    let lo = 255, hi = 0, in0 = 255, in1 = 0;
    for(let i = 0; i < 16; i++){ const a = A[i]; if(a < lo) lo = a; if(a > hi) hi = a; if(a > 0 && a < 255){ if(a < in0) in0 = a; if(a > in1) in1 = a; } }
    let a0 = hi, a1 = lo;
    const err = choose(hi, lo); kept.set(pick);
    if(err && in1 && (lo === 0 || hi === 255) && choose(in0, in1) < err){ a0 = in0; a1 = in1; kept.set(pick); }
    out[o] = a0; out[o + 1] = a1;
    for(let half = 0; half < 2; half++){
      let v = 0; for(let i = 0; i < 8; i++) v |= kept[half*8 + i] << (i*3);
      out[o + 2 + half*3] = v; out[o + 3 + half*3] = v >> 8; out[o + 4 + half*3] = v >> 16;
    }
  }
  /* px: the picture as WebGL reads it, RGBA with the bottom row first and colour already multiplied by alpha.
     kind: 'opaque' (DXT1), 'straight' (DXT5, colour divided by alpha again) or 'premultiplied' (DXT5, colour as it is). */
  function blocks(px, w, h, kind){
    if(w & 3 || h & 3) throw new Error('HAP pictures need sides that are multiples of 4.');
    const alpha = kind !== 'opaque', straight = kind === 'straight', bw = w >> 2, bh = h >> 2, size = alpha ? 16 : 8, out = new Uint8Array(bw*bh*size);
    // the mean colour of each block's visible pixels, for the clear blocks beside it (below)
    const mean = straight ? new Int32Array(bw*bh).fill(-1) : null, empty = [];
    for(let by = 0, o = 0; by < bh; by++) for(let bx = 0; bx < bw; bx++, o += size){
      let sr = 0, sg = 0, sb = 0, sa = 0;
      for(let y = 0, i = 0; y < 4; y++) for(let x = 0, p = ((h - 1 - by*4 - y)*w + bx*4)*4; x < 4; x++, p += 4, i++){
        const a = px[p + 3]; A[i] = a;
        if(straight){
          const k = a ? 255/a : 0; W[i] = a; R[i] = Math.min(255, Math.round(px[p]*k)); G[i] = Math.min(255, Math.round(px[p + 1]*k)); B[i] = Math.min(255, Math.round(px[p + 2]*k));
          sr += R[i]*a; sg += G[i]*a; sb += B[i]*a; sa += a;
        } else { W[i] = 1; R[i] = px[p]; G[i] = px[p + 1]; B[i] = px[p + 2]; }
      }
      if(alpha) clear(out, o);
      if(straight){
        if(!sa){ empty.push(by*bw + bx); continue; }
        sr = Math.round(sr/sa); sg = Math.round(sg/sa); sb = Math.round(sb/sa); mean[by*bw + bx] = sr << 16 | sg << 8 | sb;
        for(let i = 0; i < 16; i++) if(!A[i]){ R[i] = sr; G[i] = sg; B[i] = sb; }   // clear pixels take the nearest of the block's colours to its mean
      }
      colour(out, alpha ? o + 8 : o);
    }
    // With straight alpha a clear pixel still has a colour, and an app that scales the clip mixes it into the edge beside it. Black there
    // gives everything a dark outline, so a clear block next to a visible one takes its colour
    for(const at of empty){
      const bx = at % bw, by = (at - bx)/bw; let n = 0, r = 0, g = 0, b = 0;
      for(let y = Math.max(0, by - 1); y <= Math.min(bh - 1, by + 1); y++) for(let x = Math.max(0, bx - 1); x <= Math.min(bw - 1, bx + 1); x++){ const m = mean[y*bw + x]; if(m >= 0){ n++; r += m >> 16; g += m >> 8 & 255; b += m & 255; } }
      if(!n) continue;   // nothing visible near it: zeros, which pack to almost nothing
      W.fill(1); R.fill(Math.round(r/n)); G.fill(Math.round(g/n)); B.fill(Math.round(b/n)); colour(out, at*16 + 8);
    }
    return out;
  }
  // Snappy's block format: runs of bytes as they are, and copies of up to 64 bytes from at most 65,535 back
  const seen = new Int32Array(1 << 14);
  function snappy(src){
    const n = src.length, out = new Uint8Array(32 + n + Math.ceil(n/6)); let o = 0, at = 0, from = 0;
    for(let v = n; ; v >>>= 7){ if(v < 128){ out[o++] = v; break; } out[o++] = v & 127 | 128; }
    const literal = end => {
      let k = end - from - 1; if(k < 0) return;
      if(k < 60) out[o++] = k << 2;
      else if(k < 256){ out[o++] = 60 << 2; out[o++] = k; }
      else if(k < 65536){ out[o++] = 61 << 2; out[o++] = k; out[o++] = k >> 8; }
      else { out[o++] = 63 << 2; out[o++] = k; out[o++] = k >> 8; out[o++] = k >> 16; out[o++] = k >>> 24; }
      out.set(src.subarray(from, end), o); o += end - from;
    };
    const copy = (back, len) => {
      if(len < 12 && len > 3 && back < 2048){ out[o++] = 1 | (len - 4) << 2 | back >> 8 << 5; out[o++] = back; }
      else { out[o++] = 2 | (len - 1) << 2; out[o++] = back; out[o++] = back >> 8; }
    };
    seen.fill(-1); let misses = 32;
    while(at + 4 <= n){
      const v = src[at] | src[at + 1] << 8 | src[at + 2] << 16 | src[at + 3] << 24, k = Math.imul(v, 0x1e35a7bd) >>> 18, was = seen[k];
      seen[k] = at;
      if(was < 0 || at - was > 65535 || src[was] !== src[at] || src[was + 1] !== src[at + 1] || src[was + 2] !== src[at + 2] || src[was + 3] !== src[at + 3]){ at += misses++ >> 5; continue; }
      literal(at); misses = 32;
      const back = at - was; let len = 4; while(at + len < n && src[at + len] === src[was + len]) len++;
      at += len; from = at;
      while(len > 67){ copy(back, 64); len -= 64; }
      if(len > 64){ copy(back, 60); len -= 60; }
      copy(back, len);
    }
    literal(n);
    return out.subarray(0, o);
  }
  // one HAP frame: a header with the length and kind, then the blocks, packed if that makes them smaller
  function frame(px, w, h, kind){
    const raw = blocks(px, w, h, kind), small = snappy(raw), packed = small.length < raw.length, data = packed ? small : raw, n = data.length;
    const out = new Uint8Array(n + 8);
    out[3] = (packed ? 0xb0 : 0xa0) | (kind === 'opaque' ? 0xb : 0xe);
    new DataView(out.buffer).setUint32(4, n, true); out.set(data, 8);
    return out;
  }
  return {blocks, snappy, frame};
};
const HapEnc = makeHapEncoder();
/* A QuickTime film with one HAP track. Frames are kept as Blobs, which the browser can put on disk, and
   the index goes after them, so nothing is copied into one big buffer. */
class HapMov {
  constructor({width, height, fps, alpha}){ Object.assign(this, {width, height, fps, alpha}); this.parts = []; this.sizes = []; this.bytes = 0; }
  add(frame){ this.parts.push(new Blob([frame])); this.sizes.push(frame.length); this.bytes += frame.length; }
  end(){
    const {width: w, height: h, fps, alpha, sizes} = this, n = sizes.length, START = 36, big = this.bytes + START > 0xffffffff;
    const u32 = (...v) => { const d = new DataView(new ArrayBuffer(v.length*4)); v.forEach((x, i) => d.setUint32(i*4, x)); return new Uint8Array(d.buffer); };
    const u16 = (...v) => { const d = new DataView(new ArrayBuffer(v.length*2)); v.forEach((x, i) => d.setUint16(i*2, x)); return new Uint8Array(d.buffer); };
    const u64 = v => u32(Math.floor(v/2**32), v % 2**32), txt = s => Uint8Array.from(s, c => c.charCodeAt(0));
    const box = (type, ...kids) => { const size = 8 + kids.reduce((k, x) => k + x.length, 0), out = new Uint8Array(size); out.set(u32(size)); out.set(txt(type), 4); let o = 8; for(const k of kids){ out.set(k, o); o += k.length; } return out; };
    const SCALE = fps*100, length = n*100, still = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);   // no turning or scaling
    const name = alpha ? 'Hap Alpha' : 'Hap', label = new Uint8Array(32); label[0] = name.length; label.set(txt(name), 1);
    const offsets = []; let at = START; for(const s of sizes){ offsets.push(at); at += s; }
    const entry = box(alpha ? 'Hap5' : 'Hap1', u16(0, 0, 0, 1), u16(0, 0), txt('GrFo'), u32(512, 512), u16(w, h), u32(72 << 16, 72 << 16, 0), u16(1), label, u16(alpha ? 32 : 24, 0xffff));
    const table = box('stbl', box('stsd', u32(0, 1), entry), box('stts', u32(0, 1, n, 100)), box('stsc', u32(0, 1, 1, 1, 1)), box('stsz', u32(0, 0, n), many(sizes, 4)),
      big ? box('co64', u32(0, n), many(offsets, 8)) : box('stco', u32(0, n), many(offsets, 4)));
    function many(list, bytes){ const d = new DataView(new ArrayBuffer(list.length*bytes)); list.forEach((v, i) => { if(bytes === 8){ d.setUint32(i*8, Math.floor(v/2**32)); d.setUint32(i*8 + 4, v % 2**32); } else d.setUint32(i*4, v); }); return new Uint8Array(d.buffer); }
    const handler = (a, b, s) => box('hdlr', u32(0), txt(a + b), u32(0, 0, 0), Uint8Array.of(s.length), txt(s));
    const media = box('mdia', box('mdhd', u32(0, 0, 0, SCALE, length), u16(0x7fff, 0)), handler('mhlr', 'vide', 'VideoHandler'),
      box('minf', box('vmhd', u32(1), u16(0, 0, 0, 0)), handler('dhlr', 'url ', 'DataHandler'), box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))), table));
    const moov = box('moov', box('mvhd', u32(0, 0, 0, SCALE, length, 0x10000), u16(0x100, 0), u32(0, 0), still, u32(0, 0, 0, 0, 0, 0, 2)),
      box('trak', box('tkhd', u32(7, 0, 0, 1, 0, length, 0, 0), u16(0, 0, 0, 0), still, u32(w << 16 >>> 0, h << 16 >>> 0)), media));
    const mdat = big ? [u32(1), txt('mdat'), u64(this.bytes + 16)] : [u32(8), txt('wide'), u32(this.bytes + 8), txt('mdat')];
    return new Blob([box('ftyp', txt('qt  '), u32(0x200), txt('qt  ')), ...mdat, ...this.parts, moov], {type: 'video/quicktime'});
  }
}
/* HAP-ENCODER-END */
if(typeof module !== 'undefined') module.exports = {...HapEnc, makeHapEncoder, HapMov};
