// Reads the HAP films the app writes, for tests: in Node (tests/run.js) and in the page (tests/render/run.js).
// Written from the formats' descriptions rather than from the encoder, so a shared mistake is less likely.
(root => {
  const unsnap = src => {
    let at = 0, n = 0, shift = 0; for(;;){ const b = src[at++]; n += (b & 127)*2**shift; shift += 7; if(b < 128) break; }
    const out = new Uint8Array(n); let o = 0;
    while(at < src.length){
      const t = src[at++], kind = t & 3; let len, back;
      if(kind === 0){ len = t >> 2; if(len > 59){ const k = len - 59; len = 0; for(let i = 0; i < k; i++) len += src[at++]*2**(8*i); } len++; if(o + len > n) throw new Error('too long'); out.set(src.subarray(at, at + len), o); at += len; o += len; continue; }
      if(kind === 1){ len = (t >> 2 & 7) + 4; back = (t >> 5)*256 + src[at++]; } else { len = (t >> 2) + 1; back = src[at] + src[at + 1]*256; at += 2; if(kind === 3) back += (src[at] + src[at + 1]*256)*65536, at += 2; }
      if(!back || back > o || o + len > n) throw new Error('a copy from outside the data'); for(let i = 0; i < len; i++, o++) out[o] = out[o - back];
    }
    if(o !== n) throw new Error(`${o} bytes, not ${n}`);
    return out;
  };
  const picture = (f, w, h, tag) => {
    const size = f[0] | f[1] << 8 | f[2] << 16, from = size ? 4 : 8, type = f[3], n = size || new DataView(f.buffer, f.byteOffset).getUint32(4, true);
    if(from + n !== f.length) throw new Error('the frame header gives the wrong length');
    if((type & 15) !== (tag === 'Hap1' ? 11 : 14)) throw new Error('the frame is not ' + tag);
    const body = f.subarray(from), d = type >> 4 === 11 ? unsnap(body) : body, clear = tag === 'Hap5', out = new Uint8Array(w*h*4);
    if(d.length !== w*h/(clear ? 1 : 2)) throw new Error('the wrong number of blocks');
    let at = 0;
    for(let y = 0; y < h; y += 4) for(let x = 0; x < w; x += 4){
      const alpha = new Array(16).fill(255);
      if(clear){
        const a = [d[at], d[at + 1]]; if(a[0] > a[1]) for(let k = 1; k < 7; k++) a.push(((7 - k)*a[0] + k*a[1])/7); else { for(let k = 1; k < 5; k++) a.push(((5 - k)*a[0] + k*a[1])/5); a.push(0, 255); }
        let bits = 0n; for(let i = 0; i < 6; i++) bits |= BigInt(d[at + 2 + i]) << BigInt(8*i);
        for(let i = 0; i < 16; i++) alpha[i] = Math.round(a[Number(bits >> BigInt(3*i) & 7n)]);
        at += 8;
      }
      const c0 = d[at] | d[at + 1] << 8, c1 = d[at + 2] | d[at + 3] << 8, rgb = c => [(c >> 11)*255/31, (c >> 5 & 63)*255/63, (c & 31)*255/31], p = [rgb(c0), rgb(c1)], mix = (a, b, k) => a.map((v, i) => v + (b[i] - v)*k);
      if(clear || c0 > c1) p.push(mix(p[0], p[1], 1/3), mix(p[0], p[1], 2/3)); else p.push(mix(p[0], p[1], .5), null);
      for(let i = 0; i < 16; i++){ const c = p[d[at + 4 + (i >> 2)] >> 2*(i & 3) & 3]; out.set(c ? [...c.map(Math.round), alpha[i]] : [0, 0, 0, 0], ((y + (i >> 2))*w + x + (i & 3))*4); }
      at += 8;
    }
    return out;
  };
  const hapRead = bytes => {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), name = o => String.fromCharCode(...bytes.subarray(o, o + 4)), found = {};
    const walk = (at, end) => { while(at < end){ let size = v.getUint32(at), head = 8; const t = name(at + 4); if(size === 1){ size = v.getUint32(at + 8)*2**32 + v.getUint32(at + 12); head = 16; }
      if(size < 8 || at + size > end) throw new Error(`the ${t} box does not fit`); found[t] = at + head; if(['moov', 'trak', 'mdia', 'minf', 'stbl'].includes(t)) walk(at + head, at + size); at += size; } };
    walk(0, bytes.length);
    const e = found.stsd + 8, w = v.getUint16(e + 32), h = v.getUint16(e + 34), tag = name(e + 4), n = v.getUint32(found.stsz + 8), frames = [];
    for(let i = 0; i < n; i++){ const at = v.getUint32(found.stco + 8 + i*4); frames.push(bytes.subarray(at, at + v.getUint32(found.stsz + 12 + i*4))); }
    return {w, h, tag, frames, seconds: v.getUint32(found.stts + 8)*v.getUint32(found.stts + 12)/v.getUint32(found.mdhd + 12), picture: i => picture(frames[i], w, h, tag)};
  };
  if(typeof module !== 'undefined') module.exports = {hapRead, unsnap}; else root.hapRead = hapRead;
})(typeof window === 'undefined' ? globalThis : window);
