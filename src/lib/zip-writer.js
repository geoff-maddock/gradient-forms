/* Store-only ZIP writer (no compression: PNGs are already compressed). Entries are Blobs, so a long
   PNG sequence is assembled without copying every frame into one buffer.
   Kept as its own file for testing; build-time inlined into index.html between the ZIP-WRITER markers. */
/* ZIP-WRITER-START */
const ZipWriter = (()=>{
  const TABLE = new Uint32Array(256);
  for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; TABLE[n] = c >>> 0; }
  function crc32(bytes){ let c = 0xffffffff; for(let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function dosTime(d){
    return {time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
            date: ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()};
  }
  class Writer {
    constructor(date){ this.parts = []; this.central = []; this.offset = 0; this.count = 0; this.t = dosTime(date || new Date()); }
    // name: ASCII path inside the zip; bytes: Uint8Array of the file (only read for the CRC); blob: the same data as a Blob (optional)
    add(name, bytes, blob){
      const nm = new TextEncoder().encode(name), size = bytes.length, crc = crc32(bytes);
      if(this.offset + size + 30 + nm.length > 0xffffffff) throw new Error('the zip would pass 4 GB; export a smaller size or fewer frames.');
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0, true); h.setUint16(8, 0, true);
      h.setUint16(10, this.t.time, true); h.setUint16(12, this.t.date, true);
      h.setUint32(14, crc, true); h.setUint32(18, size, true); h.setUint32(22, size, true);
      h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      this.parts.push(h.buffer, nm, blob || bytes);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0, true); c.setUint16(10, 0, true);
      c.setUint16(12, this.t.time, true); c.setUint16(14, this.t.date, true);
      c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true);
      c.setUint16(28, nm.length, true); c.setUint16(30, 0, true); c.setUint16(32, 0, true); c.setUint16(34, 0, true); c.setUint16(36, 0, true);
      c.setUint32(38, 0, true); c.setUint32(42, this.offset, true);
      this.central.push(c.buffer, nm);
      this.offset += 30 + nm.length + size; this.count++;
      if(this.count > 0xffff) throw new Error('too many frames for one zip (65,535 at most).');
    }
    end(){
      const cdSize = this.central.reduce((n, p)=>n + p.byteLength, 0);
      const e = new DataView(new ArrayBuffer(22));
      e.setUint32(0, 0x06054b50, true); e.setUint16(4, 0, true); e.setUint16(6, 0, true);
      e.setUint16(8, this.count, true); e.setUint16(10, this.count, true);
      e.setUint32(12, cdSize, true); e.setUint32(16, this.offset, true); e.setUint16(20, 0, true);
      return new Blob(this.parts.concat(this.central, [e.buffer]), {type: 'application/zip'});
    }
  }
  return {Writer, crc32};
})();
/* ZIP-WRITER-END */
if(typeof module !== 'undefined') module.exports = ZipWriter;
