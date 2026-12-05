/* Nhiễu thủ tục lặp liền mạch (tileable) + bộ tạo vật liệu — dùng cho MaterialCraft / TextureCraft */
(function () {
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e6) / 1e6; }; }
  function Noise(seed) {
    var r = rng(seed * 9301 + 49297), p = new Uint8Array(512), g = [];
    for (var i = 0; i < 256; i++) { p[i] = i; var a = r() * Math.PI * 2; g.push([Math.cos(a), Math.sin(a)]); }
    for (i = 255; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
    for (i = 0; i < 256; i++) p[i + 256] = p[i];
    var fade = function (t) { return t * t * t * (t * (t * 6 - 15) + 10); };
    function grad(ix, iy, per, x, y) { ix = ((ix % per) + per) % per; iy = ((iy % per) + per) % per; var h = g[p[p[ix & 255] + (iy & 255)]]; return h[0] * x + h[1] * y; }
    /* perlin lặp chu kỳ per (x,y trong [0,per)) → [-1,1] */
    function perlin(x, y, per) { var x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, u = fade(fx), v = fade(fy);
      var a = grad(x0, y0, per, fx, fy), b = grad(x0 + 1, y0, per, fx - 1, fy), c = grad(x0, y0 + 1, per, fx, fy - 1), d = grad(x0 + 1, y0 + 1, per, fx - 1, fy - 1);
      return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.41; }
    /* fbm: u,v trong [0,1) — lặp liền mạch */
    function fbm(u, v, base, oct, gain) { var s = 0, amp = .5, tot = 0, f = base; for (var o = 0; o < oct; o++) { s += amp * perlin(u * f, v * f, f); tot += amp; amp *= gain || .5; f *= 2; } return s / tot; }
    var pts = {};
    function cell(ix, iy, n) { var k = ix + ',' + iy + ',' + n; if (pts[k]) return pts[k]; var h = p[(p[((ix % n) + n) % n & 255] + (((iy % n) + n) % n & 255)) & 511], q = [rng(h * 7919 + ix * 31 + iy * 17 + seed)(), 0]; q[1] = rng(h * 104729 + iy * 13 + ix * 7 + seed)(); return (pts[k] = q); }
    /* voronoi lặp: trả về [d1, d2, id] */
    function voronoi(u, v, n) { var x = u * n, y = v * n, ix = Math.floor(x), iy = Math.floor(y), d1 = 9, d2 = 9, id = 0;
      for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) { var cx = ix + i, cy = iy + j, q = cell(((cx % n) + n) % n, ((cy % n) + n) % n, n), px = cx + q[0], py = cy + q[1], d = Math.hypot(px - x, py - y); if (d < d1) { d2 = d1; d1 = d; id = q[0]; } else if (d < d2) d2 = d; }
      return [d1, d2, id]; }
    return { perlin: perlin, fbm: fbm, voronoi: voronoi, rand: rng(seed) };
  }
  function hex(c) { var n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  var cl = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; }, ss = function (a, b, x) { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  /* Mỗi kiểu trả về {h (0..1), t (0..1: pha màu A→B), m (0..1: vữa/khe), r (độ nhám thêm)} */
  var TYPES = {
    bricks: { n: 'Gạch xây', A: '#a1442c', B: '#c8694a', C: '#d6cfc4', f: function (N, u, v, P) { var rows = Math.round(4 * P.scale), cols = Math.max(1, Math.round(rows / 2)), y = v * rows, ry = Math.floor(y), x = u * cols + (ry % 2 ? .5 : 0), rx = Math.floor(x), fx = x - rx, fy = y - ry, g = P.gap * .5, e = Math.min(fx * rows / cols, (1 - fx) * rows / cols, fy, 1 - fy), m = 1 - ss(g * .6, g, e), id = N.voronoi(((rx % cols) + cols) % cols / cols + .001, ((ry % rows) + rows) % rows / rows + .001, 64)[2], n = N.fbm(u, v, 16, 4) * .5 + .5; return { h: (1 - m) * (.7 + .3 * n), t: cl(id * .8 + n * .4 - .1), m: m, r: m * .2 }; } },
    tiles: { n: 'Gạch lát', A: '#e5e7eb', B: '#cbd5e1', C: '#6b7280', f: function (N, u, v, P) { var k = Math.round(4 * P.scale), x = u * k, y = v * k, fx = x - Math.floor(x), fy = y - Math.floor(y), e = Math.min(fx, 1 - fx, fy, 1 - fy), g = P.gap * .35, m = 1 - ss(g * .5, g, e), n = N.fbm(u, v, 8, 5) * .5 + .5, b = ss(0, .12, e); return { h: (1 - m) * (.8 + .2 * b) + n * .05, t: n, m: m, r: m * .3 }; } },
    hex: { n: 'Gạch lục giác', A: '#0e7490', B: '#22d3ee', C: '#164e63', f: function (N, u, v, P) { var k = Math.round(3 * P.scale), sx = u * k * 2, sy = v * k * 2 * .866 / .866, q = N.voronoi(u, v, Math.round(6 * P.scale)), e = q[1] - q[0], g = P.gap * .5, m = 1 - ss(g * .3, g, e); return { h: (1 - m) * (.6 + .4 * ss(0, .4, e)), t: q[2], m: m, r: m * .2 }; } },
    wood: { n: 'Gỗ', A: '#7c4a21', B: '#c58b4e', C: '#4a2a10', f: function (N, u, v, P) { var n = N.fbm(u, v, 4, 5), ring = Math.sin((v * 6 * P.scale + n * 2.2 * P.turb + N.fbm(u, v * .2 + .3, 2, 3) * 3) * Math.PI * 2) * .5 + .5, grain = N.fbm(u, v, 32, 3) * .5 + .5; ring = Math.pow(ring, 1.6); return { h: ring * .6 + grain * .4, t: cl(ring * .8 + grain * .3), m: 0, r: grain * .15 }; } },
    marble: { n: 'Đá cẩm thạch', A: '#f8fafc', B: '#64748b', C: '#334155', f: function (N, u, v, P) { var n = N.fbm(u, v, 4, 6), s = Math.abs(Math.sin((u * 2 * P.scale + v * P.scale + n * 3 * P.turb) * Math.PI)); s = Math.pow(1 - s, 6); return { h: .5 + n * .1 - s * .1, t: s, m: 0, r: 0 }; } },
    metal: { n: 'Kim loại xước', A: '#9ca3af', B: '#e5e7eb', C: '#6b7280', f: function (N, u, v, P) { var s = N.fbm(u * .03 + .5, v, 64 * P.scale, 3) * .5 + .5, sp = N.fbm(u, v, 8, 4) * .5 + .5; return { h: s * .3 + .4, t: cl(s * .7 + sp * .3), m: 0, r: s * .25 }; } },
    fabric: { n: 'Vải dệt', A: '#1d4ed8', B: '#60a5fa', C: '#1e3a8a', f: function (N, u, v, P) { var k = Math.round(24 * P.scale), x = u * k, y = v * k, cx = Math.floor(x), cy = Math.floor(y), over = (cx + cy) % 2, a = Math.sin((x - cx) * Math.PI), b = Math.sin((y - cy) * Math.PI), w = over ? a * (.6 + .4 * b) : b * (.6 + .4 * a), n = N.fbm(u, v, 32, 2) * .5 + .5; return { h: w * .8 + n * .2, t: over ? .25 + n * .3 : .7 + n * .3, m: 0, r: .3 }; } },
    rock: { n: 'Đá tảng', A: '#57534e', B: '#a8a29e', C: '#292524', f: function (N, u, v, P) { var q = N.voronoi(u, v, Math.round(5 * P.scale)), n = N.fbm(u, v, 8, 6) * .5 + .5, e = q[1] - q[0], crack = 1 - ss(0, P.gap * .25 + .02, e); return { h: cl((1 - crack) * (.4 + .6 * (1 - q[0])) * .7 + n * .3), t: cl(q[2] * .6 + n * .5), m: crack, r: n * .2 }; } },
    clouds: { n: 'Nhiễu mây', A: '#1e3a8a', B: '#e0f2fe', C: '#0f172a', f: function (N, u, v, P) { var n = N.fbm(u + N.fbm(u, v, 2, 3) * P.turb * .3, v, Math.round(3 * P.scale), 7) * .5 + .5; return { h: n, t: n, m: 0, r: 0 }; } },
    scales: { n: 'Vảy', A: '#065f46', B: '#34d399', C: '#022c22', f: function (N, u, v, P) { var k = Math.round(6 * P.scale), y = v * k, ry = Math.floor(y), x = u * k + (ry % 2 ? .5 : 0), rx = Math.floor(x), fx = x - rx - .5, fy = y - ry, d = Math.hypot(fx, fy - 1) , in1 = d < .75 ? 1 : 0, h = cl(1 - d / .75), n = N.fbm(u, v, 16, 3) * .5 + .5; return { h: h * .8 + n * .2, t: cl(h + n * .2), m: 1 - ss(.0, .08, .75 - d) * in1, r: .1 }; } },
    sand: { n: 'Cát', A: '#d6b47a', B: '#f2d9a8', C: '#a8865a', f: function (N, u, v, P) { var w = Math.sin((v * 10 * P.scale + N.fbm(u, v, 3, 3) * 2 * P.turb) * Math.PI * 2) * .5 + .5, g = N.fbm(u, v, 128, 2) * .5 + .5; return { h: w * .5 + g * .5, t: cl(w * .5 + g * .5), m: 0, r: .4 }; } },
    leather: { n: 'Da thuộc', A: '#3f2a1d', B: '#7c5236', C: '#1f140d', f: function (N, u, v, P) { var q = N.voronoi(u, v, Math.round(24 * P.scale)), e = q[1] - q[0], n = N.fbm(u, v, 8, 4) * .5 + .5, c = ss(0, .15, e); return { h: c * .7 + n * .3, t: cl(n * .8 + c * .3), m: 1 - c, r: .2 }; } }
  };
  /* Tạo các bản đồ (albedo, height, normal, roughness) kích thước S */
  function generate(type, P, S) {
    var T = TYPES[type], N = Noise(P.seed), A = hex(P.A), B = hex(P.B), C = hex(P.C), n = S * S;
    var H = new Float32Array(n), alb = new Uint8ClampedArray(n * 4), rough = new Uint8ClampedArray(n * 4), nor = new Uint8ClampedArray(n * 4), hgt = new Uint8ClampedArray(n * 4);
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
      var r = T.f(N, x / S, y / S, P), i = y * S + x, col = mix(mix(A, B, cl(r.t)), C, cl(r.m)), sh = 1 - P.ao * (1 - cl(r.h)) * .6;
      H[i] = cl(r.h); alb[i * 4] = col[0] * sh; alb[i * 4 + 1] = col[1] * sh; alb[i * 4 + 2] = col[2] * sh; alb[i * 4 + 3] = 255;
      var rv = cl(P.rough + (r.r || 0) + (1 - r.h) * .1) * 255; rough[i * 4] = rough[i * 4 + 1] = rough[i * 4 + 2] = rv; rough[i * 4 + 3] = 255;
      hgt[i * 4] = hgt[i * 4 + 1] = hgt[i * 4 + 2] = H[i] * 255; hgt[i * 4 + 3] = 255;
    }
    var k = P.bump * S / 64;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var at = function (xx, yy) { return H[((yy + S) % S) * S + ((xx + S) % S)]; };
      var dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) * k, dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) * k;
      var l = Math.hypot(dx, dy, 1), j = (y * S + x) * 4; nor[j] = (-dx / l * .5 + .5) * 255; nor[j + 1] = (dy / l * .5 + .5) * 255; nor[j + 2] = (1 / l * .5 + .5) * 255; nor[j + 3] = 255;
    }
    function cv(d) { var c = document.createElement('canvas'); c.width = c.height = S; c.getContext('2d').putImageData(new ImageData(d, S, S), 0, 0); return c; }
    return { albedo: cv(alb), height: cv(hgt), normal: cv(nor), roughness: cv(rough) };
  }
  window.Proc = { Noise: Noise, TYPES: TYPES, generate: generate };
})();
