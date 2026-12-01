/* Animated GIF encoder: median-cut palette, ordered / error-diffusion dithering, LZW.
   Kept as its own file for testing; build-time inlined into index.html between the GIF-ENCODER markers. */
/* GIF-ENCODER-START */
const GifEnc = (()=>{
  class Bytes {
    constructor(n){ this.a = new Uint8Array(n||1<<20); this.n = 0; }
    grow(k){ if(this.n+k <= this.a.length) return; let m = this.a.length*2; while(m < this.n+k) m *= 2; const b = new Uint8Array(m); b.set(this.a.subarray(0,this.n)); this.a = b; }
    byte(v){ this.grow(1); this.a[this.n++] = v; }
    u16(v){ this.grow(2); this.a[this.n++] = v & 255; this.a[this.n++] = (v>>8) & 255; }
    bytes(arr){ this.grow(arr.length); this.a.set(arr, this.n); this.n += arr.length; }
    str(s){ for(let i=0;i<s.length;i++) this.byte(s.charCodeAt(i)); }
    out(){ return this.a.slice(0, this.n); }
  }

  // ---- palette: median cut over sampled RGB triples ----
  function sampleRGBA(px, w, h, maxSamples, into){
    const total = w*h, step = Math.max(1, Math.floor(total/maxSamples));
    for(let i=0;i<total;i+=step){ const o=i*4; into.push(px[o], px[o+1], px[o+2]); }
    return into;
  }
  function medianCut(samples, n){
    const cnt = samples.length/3;
    const all = new Uint32Array(cnt); for(let i=0;i<cnt;i++) all[i]=i;
    const boxes = [mkBox(all)];
    function mkBox(idx){
      let rn=255,rx=0,gn=255,gx=0,bn=255,bx=0;
      for(let k=0;k<idx.length;k++){ const o=idx[k]*3, r=samples[o], g=samples[o+1], b=samples[o+2];
        if(r<rn)rn=r; if(r>rx)rx=r; if(g<gn)gn=g; if(g>gx)gx=g; if(b<bn)bn=b; if(b>bx)bx=b; }
      const rr=rx-rn, gr=gx-gn, br=bx-bn, m=Math.max(rr,gr,br);
      return {idx, ch: m===rr?0:(m===gr?1:2), range:m, score: m*Math.sqrt(idx.length)};
    }
    while(boxes.length < n){
      let bi=-1, bs=0;
      for(let i=0;i<boxes.length;i++) if(boxes[i].idx.length>1 && boxes[i].range>0 && boxes[i].score>bs){ bs=boxes[i].score; bi=i; }
      if(bi<0) break;
      const bx = boxes[bi], ch = bx.ch;
      const sorted = Array.from(bx.idx).sort((a,b)=>samples[a*3+ch]-samples[b*3+ch]);
      const mid = sorted.length>>1;
      boxes.splice(bi, 1, mkBox(Uint32Array.from(sorted.slice(0,mid))), mkBox(Uint32Array.from(sorted.slice(mid))));
    }
    const pal = new Uint8Array(256*3);
    boxes.forEach((b,i)=>{ let r=0,g=0,bl=0; for(const k of b.idx){ r+=samples[k*3]; g+=samples[k*3+1]; bl+=samples[k*3+2]; }
      const c=b.idx.length||1; pal[i*3]=Math.round(r/c); pal[i*3+1]=Math.round(g/c); pal[i*3+2]=Math.round(bl/c); });
    return {pal, size: Math.max(2, boxes.length)};
  }
  // lazy 6-bit-per-channel nearest-colour lookup
  function makeLut(P){
    const lut = new Int16Array(1<<18).fill(-1), pal = P.pal, n = P.size;
    return function(r,g,b){
      const key = ((r>>2)<<12)|((g>>2)<<6)|(b>>2);
      let v = lut[key]; if(v>=0) return v;
      const rr=(r&~3)+2, gg=(g&~3)+2, bb=(b&~3)+2; let best=0, bd=1e9;
      for(let i=0;i<n;i++){ const dr=pal[i*3]-rr, dg=pal[i*3+1]-gg, db=pal[i*3+2]-bb; const d=dr*dr*2+dg*dg*4+db*db*3; if(d<bd){bd=d;best=i;} }
      lut[key]=best; return best;
    };
  }
  const BAYER = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];
  const cl = v => v<0?0:(v>255?255:v);
  // px is RGBA; flipY reads rows bottom-up (WebGL readPixels order)
  function quantize(px, w, h, lookup, dither, amount, flipY, out){
    const idx = out || new Uint8Array(w*h);
    if(dither==='diffuse'){
      let er = new Float32Array((w+2)*3), nr = new Float32Array((w+2)*3);
      for(let y=0;y<h;y++){
        const sy = flipY ? h-1-y : y;
        for(let x=0;x<w;x++){
          const o=(sy*w+x)*4, e=(x+1)*3;
          const r=cl(px[o]+er[e]), g=cl(px[o+1]+er[e+1]), b=cl(px[o+2]+er[e+2]);
          const i = lookup(r|0,g|0,b|0); idx[y*w+x]=i;
          const pr=r-P_[i*3], pg=g-P_[i*3+1], pb=b-P_[i*3+2];
          er[e+3]+=pr*7/16; er[e+4]+=pg*7/16; er[e+5]+=pb*7/16;
          nr[e-3]+=pr*3/16; nr[e-2]+=pg*3/16; nr[e-1]+=pb*3/16;
          nr[e]+=pr*5/16; nr[e+1]+=pg*5/16; nr[e+2]+=pb*5/16;
          nr[e+3]+=pr/16; nr[e+4]+=pg/16; nr[e+5]+=pb/16;
        }
        const t=er; er=nr; nr=t; nr.fill(0);
      }
      return idx;
    }
    for(let y=0;y<h;y++){
      const sy = flipY ? h-1-y : y;
      for(let x=0;x<w;x++){
        const o=(sy*w+x)*4;
        if(dither==='ordered'){
          const d = (BAYER[(y&7)*8+(x&7)]/64 - .5)*amount;
          idx[y*w+x] = lookup(cl(px[o]+d)|0, cl(px[o+1]+d)|0, cl(px[o+2]+d)|0);
        } else idx[y*w+x] = lookup(px[o], px[o+1], px[o+2]);
      }
    }
    return idx;
  }
  let P_ = null; // palette of the frame being diffused
  let TABLE = null; // LZW dictionary, reused across frames

  // ---- LZW (mirrors the reference GIF89a behaviour; 8-bit minimum code size) ----
  function lzw(out, idx){
    const minCode = 8, clear = 256, eoi = 257;
    let codeSize = 9, next = 258;
    const table = TABLE || (TABLE = new Int32Array(4096*256).fill(-1));
    let cur = 0, bits = 0;
    const block = new Uint8Array(255); let bl = 0;
    const flushByte = (v)=>{ block[bl++] = v; if(bl===255){ out.byte(255); out.bytes(block); bl=0; } };
    const emit = (code)=>{ cur |= code << bits; bits += codeSize; while(bits >= 8){ flushByte(cur & 255); cur >>>= 8; bits -= 8; } };
    out.byte(minCode);
    emit(clear);
    let prefix = idx[0];
    const used = []; // keys to reset quickly
    for(let i=1;i<idx.length;i++){
      const k = idx[i], key = prefix*256 + k, v = table[key];
      if(v >= 0){ prefix = v; continue; }
      emit(prefix);
      if(next === 4096){
        emit(clear); for(const u of used) table[u] = -1; used.length = 0;
        codeSize = 9; next = 258;
      } else {
        if(next >= (1 << codeSize)) codeSize++;
        table[key] = next++; used.push(key);
      }
      prefix = k;
    }
    emit(prefix); emit(eoi);
    for(const u of used) table[u] = -1;
    if(bits > 0) flushByte(cur & 255);
    if(bl > 0){ out.byte(bl); out.bytes(block.subarray(0, bl)); }
    out.byte(0);
  }

  class Writer {
    constructor(w, h, globalPal){
      this.w=w; this.h=h; this.o = new Bytes(w*h*2 + 4096);
      const o = this.o;
      o.str('GIF89a'); o.u16(w); o.u16(h);
      o.byte(globalPal ? 0xF7 : 0x70); o.byte(0); o.byte(0);
      if(globalPal) o.bytes(globalPal.pal);
      o.byte(0x21); o.byte(0xFF); o.byte(11); o.str('NETSCAPE2.0'); o.byte(3); o.byte(1); o.u16(0); o.byte(0);
    }
    frame(idx, delayCs, localPal){
      const o = this.o;
      o.byte(0x21); o.byte(0xF9); o.byte(4); o.byte(0x04); o.u16(Math.max(2, delayCs)); o.byte(0); o.byte(0);
      o.byte(0x2C); o.u16(0); o.u16(0); o.u16(this.w); o.u16(this.h);
      o.byte(localPal ? 0x87 : 0); if(localPal) o.bytes(localPal.pal);
      lzw(o, idx);
    }
    end(){ this.o.byte(0x3B); return this.o.out(); }
  }

  return { Writer, sampleRGBA, medianCut, makeLut, quantize, setDiffusePalette(p){ P_ = p.pal; } };
})();
/* GIF-ENCODER-END */
if(typeof module !== 'undefined') module.exports = GifEnc;
