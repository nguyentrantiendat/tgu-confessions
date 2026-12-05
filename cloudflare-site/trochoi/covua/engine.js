/* Bộ máy cờ vua: luật đầy đủ (nhập thành, bắt tốt qua đường, phong cấp, chiếu, chiếu hết, hết nước, hoà)
   + máy chơi (alpha-beta). Bàn cờ: mảng 64 ô, ô 0 = a8, ô 63 = h1. Quân trắng chữ HOA, quân đen chữ thường. */
(function (root) {
  'use strict';
  var N = [-17, -15, -10, -6, 6, 10, 15, 17], K = [-9, -8, -7, -1, 1, 7, 8, 9];
  var DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  var KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]], KG = DIAG.concat(ORTH);
  function rc(i) { return [i >> 3, i & 7]; }
  function on(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function isW(p) { return p >= 'A' && p <= 'Z'; }
  function colorOf(p) { return p ? (isW(p) ? 'w' : 'b') : null; }
  function sqName(i) { return 'abcdefgh'[i & 7] + (8 - (i >> 3)); }

  function fromFEN(f) {
    var parts = f.trim().split(/\s+/), b = new Array(64).fill(''), i = 0;
    parts[0].split('').forEach(function (ch) { if (ch === '/') return; if (/\d/.test(ch)) i += +ch; else b[i++] = ch; });
    var ep = parts[3] && parts[3] !== '-' ? ('abcdefgh'.indexOf(parts[3][0]) + (8 - +parts[3][1]) * 8) : -1;
    return { b: b, turn: parts[1] || 'w', cs: parts[2] && parts[2] !== '-' ? parts[2] : '', ep: ep, half: +(parts[4] || 0), full: +(parts[5] || 1) };
  }
  function toFEN(s) {
    var out = '';
    for (var r = 0; r < 8; r++) { var e = 0; for (var c = 0; c < 8; c++) { var p = s.b[r * 8 + c]; if (!p) e++; else { if (e) { out += e; e = 0; } out += p; } } if (e) out += e; if (r < 7) out += '/'; }
    return out + ' ' + s.turn + ' ' + (s.cs || '-') + ' ' + (s.ep >= 0 ? sqName(s.ep) : '-') + ' ' + s.half + ' ' + s.full;
  }
  var START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  function attacked(b, sq, by) { // ô sq có bị bên "by" tấn công không
    var r = sq >> 3, c = sq & 7, i, rr, cc, p;
    var pr = by === 'w' ? r + 1 : r - 1, pawn = by === 'w' ? 'P' : 'p';
    if (on(pr, c - 1) && b[pr * 8 + c - 1] === pawn) return true;
    if (on(pr, c + 1) && b[pr * 8 + c + 1] === pawn) return true;
    var kn = by === 'w' ? 'N' : 'n', kg = by === 'w' ? 'K' : 'k';
    for (i = 0; i < 8; i++) { rr = r + KN[i][0]; cc = c + KN[i][1]; if (on(rr, cc) && b[rr * 8 + cc] === kn) return true; }
    for (i = 0; i < 8; i++) { rr = r + KG[i][0]; cc = c + KG[i][1]; if (on(rr, cc) && b[rr * 8 + cc] === kg) return true; }
    var rq = by === 'w' ? 'RQ' : 'rq', bq = by === 'w' ? 'BQ' : 'bq';
    for (i = 0; i < 4; i++) { rr = r + ORTH[i][0]; cc = c + ORTH[i][1]; while (on(rr, cc)) { p = b[rr * 8 + cc]; if (p) { if (rq.indexOf(p) > -1) return true; break; } rr += ORTH[i][0]; cc += ORTH[i][1]; } }
    for (i = 0; i < 4; i++) { rr = r + DIAG[i][0]; cc = c + DIAG[i][1]; while (on(rr, cc)) { p = b[rr * 8 + cc]; if (p) { if (bq.indexOf(p) > -1) return true; break; } rr += DIAG[i][0]; cc += DIAG[i][1]; } }
    return false;
  }
  function kingSq(b, col) { var k = col === 'w' ? 'K' : 'k'; return b.indexOf(k); }
  function inCheck(s, col) { col = col || s.turn; var k = kingSq(s.b, col); return k >= 0 && attacked(s.b, k, col === 'w' ? 'b' : 'w'); }

  function pseudo(s) {
    var b = s.b, me = s.turn, op = me === 'w' ? 'b' : 'w', mv = [], i, d, r, c, rr, cc, t, p;
    function add(f, to, extra) { var m = { f: f, t: to, p: b[f], x: b[to] || '' }; if (extra) for (var k in extra) m[k] = extra[k]; mv.push(m); }
    for (i = 0; i < 64; i++) {
      p = b[i]; if (!p || colorOf(p) !== me) continue;
      r = i >> 3; c = i & 7; var up = p.toUpperCase();
      if (up === 'P') {
        var dir = me === 'w' ? -1 : 1, start = me === 'w' ? 6 : 1, last = me === 'w' ? 0 : 7, f1 = (r + dir) * 8 + c;
        var promo = function (from, to, cap) { if ((to >> 3) === last) ['q', 'r', 'b', 'n'].forEach(function (q) { add(from, to, { promo: me === 'w' ? q.toUpperCase() : q }); }); else add(from, to, cap); };
        if (on(r + dir, c) && !b[f1]) { promo(i, f1); if (r === start && !b[(r + 2 * dir) * 8 + c]) add(i, (r + 2 * dir) * 8 + c, { dbl: 1 }); }
        [-1, 1].forEach(function (dc) {
          if (!on(r + dir, c + dc)) return; var to = (r + dir) * 8 + c + dc;
          if (b[to] && colorOf(b[to]) === op) promo(i, to);
          else if (to === s.ep) add(i, to, { epc: 1, x: me === 'w' ? 'p' : 'P' });
        });
      } else if (up === 'N' || up === 'K') {
        var L = up === 'N' ? KN : KG;
        for (d = 0; d < 8; d++) { rr = r + L[d][0]; cc = c + L[d][1]; if (!on(rr, cc)) continue; t = b[rr * 8 + cc]; if (!t || colorOf(t) === op) add(i, rr * 8 + cc); }
        if (up === 'K') { // nhập thành
          var row = me === 'w' ? 7 : 0, kq = me === 'w' ? ['K', 'Q'] : ['k', 'q'];
          if (i === row * 8 + 4 && !attacked(b, i, op)) {
            if (s.cs.indexOf(kq[0]) > -1 && !b[row * 8 + 5] && !b[row * 8 + 6] && b[row * 8 + 7] === (me === 'w' ? 'R' : 'r') && !attacked(b, row * 8 + 5, op) && !attacked(b, row * 8 + 6, op)) add(i, row * 8 + 6, { castle: 'K' });
            if (s.cs.indexOf(kq[1]) > -1 && !b[row * 8 + 3] && !b[row * 8 + 2] && !b[row * 8 + 1] && b[row * 8] === (me === 'w' ? 'R' : 'r') && !attacked(b, row * 8 + 3, op) && !attacked(b, row * 8 + 2, op)) add(i, row * 8 + 2, { castle: 'Q' });
          }
        }
      } else {
        var dirs = up === 'R' ? ORTH : up === 'B' ? DIAG : KG;
        for (d = 0; d < dirs.length; d++) { rr = r + dirs[d][0]; cc = c + dirs[d][1]; while (on(rr, cc)) { t = b[rr * 8 + cc]; if (!t) add(i, rr * 8 + cc); else { if (colorOf(t) === op) add(i, rr * 8 + cc); break; } rr += dirs[d][0]; cc += dirs[d][1]; } }
      }
    }
    return mv;
  }
  function make(s, m) {
    var b = s.b.slice(), me = s.turn, cs = s.cs;
    b[m.t] = m.promo || b[m.f]; b[m.f] = '';
    if (m.epc) b[m.t + (me === 'w' ? 8 : -8)] = '';
    if (m.castle) { var row = me === 'w' ? 7 : 0; if (m.castle === 'K') { b[row * 8 + 5] = b[row * 8 + 7]; b[row * 8 + 7] = ''; } else { b[row * 8 + 3] = b[row * 8]; b[row * 8] = ''; } }
    // mất quyền nhập thành khi vua/xe đi hoặc xe bị ăn
    [[60, 'KQ'], [4, 'kq'], [63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']].forEach(function (x) { if (m.f === x[0] || m.t === x[0]) cs = cs.replace(new RegExp('[' + x[1] + ']', 'g'), ''); });
    var isPawn = m.p === 'P' || m.p === 'p';
    return { b: b, turn: me === 'w' ? 'b' : 'w', cs: cs, ep: m.dbl ? (m.f + m.t) / 2 : -1, half: isPawn || m.x ? 0 : s.half + 1, full: s.full + (me === 'b' ? 1 : 0) };
  }
  function legal(s) { var me = s.turn; return pseudo(s).filter(function (m) { return !inCheck(make(s, m), me); }); }
  function perft(s, d) { if (d === 0) return 1; var ms = legal(s), n = 0; if (d === 1) return ms.length; for (var i = 0; i < ms.length; i++) n += perft(make(s, ms[i]), d - 1); return n; }

  function san(s, m, all) { // ký hiệu nước đi chuẩn (SAN)
    if (m.castle) return m.castle === 'K' ? 'O-O' : 'O-O-O';
    var up = m.p.toUpperCase(), cap = !!m.x, str = '';
    if (up === 'P') { if (cap) str = sqName(m.f)[0] + 'x'; str += sqName(m.t); if (m.promo) str += '=' + m.promo.toUpperCase(); }
    else {
      str = up;
      var amb = (all || legal(s)).filter(function (o) { return o.t === m.t && o.f !== m.f && o.p === m.p; });
      if (amb.length) { var fileSame = amb.some(function (o) { return (o.f & 7) === (m.f & 7); }), rankSame = amb.some(function (o) { return (o.f >> 3) === (m.f >> 3); }); str += !fileSame ? sqName(m.f)[0] : !rankSame ? sqName(m.f)[1] : sqName(m.f); }
      str += (cap ? 'x' : '') + sqName(m.t);
    }
    var n = make(s, m), nl = legal(n);
    if (inCheck(n)) str += nl.length ? '+' : '#';
    return str;
  }
  function posKey(s) { return s.b.join(',') + s.turn + s.cs + s.ep; }
  function insufficient(b) {
    var ps = b.filter(Boolean).map(function (p) { return p.toUpperCase(); }).filter(function (p) { return p !== 'K'; });
    return ps.length === 0 || (ps.length === 1 && (ps[0] === 'B' || ps[0] === 'N'));
  }
  function result(s, history) { // null nếu chưa hết ván
    var ms = legal(s);
    if (!ms.length) return inCheck(s) ? { kind: 'mate', winner: s.turn === 'w' ? 'b' : 'w' } : { kind: 'stalemate' };
    if (s.half >= 100) return { kind: 'fifty' };
    if (insufficient(s.b)) return { kind: 'material' };
    if (history) { var k = posKey(s), n = history.filter(function (h) { return h === k; }).length; if (n >= 3) return { kind: 'repeat' }; }
    return null;
  }

  /* ---------- Máy chơi ---------- */
  var VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
  var PST = {
    P: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    N: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    B: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    R: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    Q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    K: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20]
  };
  function evalWhite(b) {
    var sc = 0;
    for (var i = 0; i < 64; i++) { var p = b[i]; if (!p) continue; var up = p.toUpperCase(); if (isW(p)) sc += VAL[up] + PST[up][i]; else sc -= VAL[up] + PST[up][(7 - (i >> 3)) * 8 + (i & 7)]; }
    return sc;
  }
  function order(ms) { return ms.sort(function (a, b) { return ((b.x ? VAL[b.x.toUpperCase()] * 10 - VAL[b.p.toUpperCase()] : 0) + (b.promo ? 800 : 0)) - ((a.x ? VAL[a.x.toUpperCase()] * 10 - VAL[a.p.toUpperCase()] : 0) + (a.promo ? 800 : 0)); }); }
  var nodes = 0;
  function quiesce(s, a, be, depth) {
    nodes++; var stand = (s.turn === 'w' ? 1 : -1) * evalWhite(s.b);
    if (stand >= be) return be; if (a < stand) a = stand; if (depth <= 0) return a;
    var ms = order(legal(s).filter(function (m) { return m.x || m.promo; }));
    for (var i = 0; i < ms.length; i++) { var v = -quiesce(make(s, ms[i]), -be, -a, depth - 1); if (v >= be) return be; if (v > a) a = v; }
    return a;
  }
  function negamax(s, d, a, be, ply) {
    var ms = legal(s);
    if (!ms.length) return inCheck(s) ? -100000 + ply : 0;
    if (d === 0) return quiesce(s, a, be, 4);
    nodes++; order(ms);
    for (var i = 0; i < ms.length; i++) { var v = -negamax(make(s, ms[i]), d - 1, -be, -a, ply + 1); if (v >= be) return be; if (v > a) a = v; }
    return a;
  }
  function bestMove(s, level) { // level 1 dễ · 2 vừa · 3 khó
    var ms = legal(s); if (!ms.length) return null;
    var depth = level >= 3 ? 3 : level === 2 ? 2 : 1, best = null, bv = -Infinity, scored = [];
    nodes = 0; order(ms);
    for (var i = 0; i < ms.length; i++) {
      var v = -negamax(make(s, ms[i]), depth - 1, -Infinity, Infinity, 1);
      if (level === 1) v += Math.random() * 120 - 60; // dễ: hay đi "lệch" cho người mới
      scored.push([v, ms[i]]); if (v > bv) { bv = v; best = ms[i]; }
    }
    if (level === 2) { var near = scored.filter(function (x) { return x[0] >= bv - 15; }); best = near[Math.floor(Math.random() * near.length)][1]; }
    return best;
  }

  var api = { START: START, fromFEN: fromFEN, toFEN: toFEN, legal: legal, make: make, inCheck: inCheck, san: san, result: result, posKey: posKey, perft: perft, bestMove: bestMove, sqName: sqName, colorOf: colorOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Chess = api;
})(this);
