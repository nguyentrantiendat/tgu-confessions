/* Bộ mã hoá GIF động gọn nhẹ: Gif.encode(frames:[ImageData], w, h, delayMs, loop) → Blob */
(function () {
  function palette(frames) {
    var hist = new Uint32Array(32768), step = Math.max(1, Math.floor(frames.length * frames[0].data.length / 4 / 400000));
    frames.forEach(function (f) { var d = f.data; for (var i = 0; i < d.length; i += 4 * step) hist[((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3)]++; });
    var keys = []; for (var k = 0; k < 32768; k++) if (hist[k]) keys.push(k);
    keys.sort(function (a, b) { return hist[b] - hist[a]; });
    var pal = [], chosen = [];
    // chọn màu phổ biến nhưng tránh các màu quá gần nhau
    for (var i = 0; i < keys.length && pal.length < 256; i++) {
      var c = [((keys[i] >> 10) & 31) * 8 + 4, ((keys[i] >> 5) & 31) * 8 + 4, (keys[i] & 31) * 8 + 4], ok = true;
      if (pal.length > 200) ok = true; else for (var j = 0; j < pal.length; j++) { var p = pal[j]; if (Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) + Math.abs(p[2] - c[2]) < 18) { ok = false; break; } }
      if (ok) pal.push(c);
    }
    for (i = 0; pal.length < 256 && i < keys.length; i++) { c = [((keys[i] >> 10) & 31) * 8 + 4, ((keys[i] >> 5) & 31) * 8 + 4, (keys[i] & 31) * 8 + 4]; pal.push(c); }
    while (pal.length < 256) pal.push([0, 0, 0]);
    return pal;
  }
  function indexer(pal) {
    var cache = new Int16Array(32768).fill(-1);
    return function (r, g, b) {
      var k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3); if (cache[k] >= 0) return cache[k];
      var best = 0, bd = 1e9; for (var i = 0; i < 256; i++) { var p = pal[i], d = (p[0] - r) * (p[0] - r) * 2 + (p[1] - g) * (p[1] - g) * 4 + (p[2] - b) * (p[2] - b) * 3; if (d < bd) { bd = d; best = i; } }
      return (cache[k] = best);
    };
  }
  function lzw(idx, out) {
    var MIN = 8, CLEAR = 256, EOI = 257, size = MIN + 1, next = 258, dict = new Map(), buf = 0, bits = 0, block = [];
    function emit(code) { buf |= code << bits; bits += size; while (bits >= 8) { block.push(buf & 255); buf >>>= 8; bits -= 8; if (block.length === 255) { out.push(255); for (var i = 0; i < 255; i++) out.push(block[i]); block = []; } } }
    out.push(MIN); emit(CLEAR);
    var cur = idx[0];
    for (var i = 1; i < idx.length; i++) {
      var k = idx[i], key = cur * 4096 + k, v = dict.get(key);
      if (v !== undefined) { cur = v; continue; }
      emit(cur);
      if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; }
      else { emit(CLEAR); dict.clear(); size = MIN + 1; next = 258; }
      cur = k;
    }
    emit(cur); emit(EOI);
    if (bits > 0) { block.push(buf & 255); }
    if (block.length) { out.push(block.length); for (i = 0; i < block.length; i++) out.push(block[i]); }
    out.push(0);
  }
  window.Gif = {
    encode: function (frames, w, h, delay, loop) {
      var pal = palette(frames), ix = indexer(pal), out = [];
      var str = function (s) { for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); }, u16 = function (v) { out.push(v & 255, (v >> 8) & 255); };
      str('GIF89a'); u16(w); u16(h); out.push(0xF7, 0, 0);
      pal.forEach(function (c) { out.push(c[0], c[1], c[2]); });
      if (loop !== false) { out.push(0x21, 0xFF, 11); str('NETSCAPE2.0'); out.push(3, 1, 0, 0, 0); }
      var cs = Math.max(2, Math.round(delay / 10));
      frames.forEach(function (f) {
        out.push(0x21, 0xF9, 4, 0x04); u16(cs); out.push(0, 0);
        out.push(0x2C); u16(0); u16(0); u16(w); u16(h); out.push(0);
        var d = f.data, idx = new Uint8Array(w * h);
        for (var i = 0, p = 0; i < idx.length; i++, p += 4) idx[i] = ix(d[p], d[p + 1], d[p + 2]);
        lzw(idx, out);
      });
      out.push(0x3B);
      return new Blob([new Uint8Array(out)], { type: 'image/gif' });
    }
  };
})();
