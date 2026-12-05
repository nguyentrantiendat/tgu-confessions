/* Đọc / ghi file ZIP nhỏ gọn (dùng cho DOCX) — ghi: không nén (STORE); đọc: hỗ trợ STORE + DEFLATE */
(function () {
  var T = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = T[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  var enc = new TextEncoder();
  window.Zip = {
    /* files: [{name, data: string|Uint8Array}] → Blob */
    make: function (files, type) {
      var parts = [], cd = [], off = 0;
      files.forEach(function (f) {
        var d = typeof f.data === 'string' ? enc.encode(f.data) : f.data, n = enc.encode(f.name), c = crc(d);
        var h = new DataView(new ArrayBuffer(30));
        h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
        h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
        parts.push(h.buffer, n, d);
        var e = new DataView(new ArrayBuffer(46));
        e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true);
        e.setUint32(16, c, true); e.setUint32(20, d.length, true); e.setUint32(24, d.length, true); e.setUint16(28, n.length, true); e.setUint32(42, off, true);
        cd.push(e.buffer, n); off += 30 + n.length + d.length;
      });
      var size = cd.reduce(function (s, x) { return s + (x.byteLength || x.length); }, 0);
      var end = new DataView(new ArrayBuffer(22));
      end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, off, true);
      return new Blob(parts.concat(cd, [end.buffer]), { type: type || 'application/zip' });
    },
    /* ArrayBuffer → Promise<{name: Uint8Array}> */
    read: function (buf) {
      var u = new Uint8Array(buf), v = new DataView(buf), e = -1;
      for (var i = u.length - 22; i >= Math.max(0, u.length - 70000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
      if (e < 0) return Promise.reject(new Error('Không phải file ZIP/DOCX'));
      var n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true), out = {}, jobs = [], dec = new TextDecoder();
      for (var k = 0; k < n; k++) {
        var m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
        var name = dec.decode(u.subarray(p + 46, p + 46 + nl));
        var ds = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), raw = u.subarray(ds, ds + cs);
        (function (name, m, raw) {
          if (m === 0) out[name] = raw;
          else if (m === 8) jobs.push(new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer().then(function (b) { out[name] = new Uint8Array(b); }));
        })(name, m, raw);
        p += 46 + nl + xl + cl;
      }
      return Promise.all(jobs).then(function () { return out; });
    }
  };
})();
