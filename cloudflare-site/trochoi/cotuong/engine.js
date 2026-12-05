/* Bộ máy cờ tướng: luật đầy đủ (tướng trong cung, sĩ, tượng không qua sông + cản mắt, mã cản chân,
   xe, pháo cần ngòi khi ăn, tốt qua sông đi ngang, hai tướng không được đối mặt) + máy chơi (alpha-beta).
   Bàn: mảng 90 ô (10 hàng × 9 cột). Hàng 0 là phía Đen (trên), hàng 9 là phía Đỏ (dưới).
   Đỏ chữ HOA: K tướng, A sĩ, B tượng, N mã, R xe, C pháo, P tốt. Đen chữ thường. Đỏ đi trước. */
(function (root) {
  'use strict';
  var ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]], DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  var HORSE = [[-2, -1, -1, 0], [-2, 1, -1, 0], [2, -1, 1, 0], [2, 1, 1, 0], [-1, -2, 0, -1], [1, -2, 0, -1], [-1, 2, 0, 1], [1, 2, 0, 1]]; // dr,dc, chân(dr,dc)
  function on(r, c) { return r >= 0 && r < 10 && c >= 0 && c < 9; }
  function isRed(p) { return p >= 'A' && p <= 'Z'; }
  function colorOf(p) { return p ? (isRed(p) ? 'r' : 'b') : null; }
  function inPalace(r, c, col) { return c >= 3 && c <= 5 && (col === 'r' ? r >= 7 : r <= 2); }
  function ownSide(r, col) { return col === 'r' ? r >= 5 : r <= 4; }
  var START = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR r';
  function fromFEN(f) {
    var parts = f.trim().split(/\s+/), b = new Array(90).fill(''), i = 0;
    parts[0].split('').forEach(function (ch) { if (ch === '/') return; if (/\d/.test(ch)) i += +ch; else b[i++] = ch; });
    return { b: b, turn: parts[1] === 'b' ? 'b' : 'r', idle: 0 };
  }
  function sqName(i) { return 'abcdefghi'[i % 9] + (9 - Math.floor(i / 9)); }

  function genFor(s, me, out, onlyCap) {
    var b = s.b, i, p, r, c, rr, cc, t, d, n;
    function add(f, to) { var x = b[to]; if (onlyCap && !x) return; out.push({ f: f, t: to, p: b[f], x: x || '' }); }
    for (i = 0; i < 90; i++) {
      p = b[i]; if (!p || colorOf(p) !== me) continue;
      r = Math.floor(i / 9); c = i % 9; var up = p.toUpperCase();
      if (up === 'K') { for (d = 0; d < 4; d++) { rr = r + ORTH[d][0]; cc = c + ORTH[d][1]; if (on(rr, cc) && inPalace(rr, cc, me)) { t = b[rr * 9 + cc]; if (!t || colorOf(t) !== me) add(i, rr * 9 + cc); } } }
      else if (up === 'A') { for (d = 0; d < 4; d++) { rr = r + DIAG[d][0]; cc = c + DIAG[d][1]; if (on(rr, cc) && inPalace(rr, cc, me)) { t = b[rr * 9 + cc]; if (!t || colorOf(t) !== me) add(i, rr * 9 + cc); } } }
      else if (up === 'B') { for (d = 0; d < 4; d++) { rr = r + 2 * DIAG[d][0]; cc = c + 2 * DIAG[d][1]; if (on(rr, cc) && ownSide(rr, me) && !b[(r + DIAG[d][0]) * 9 + c + DIAG[d][1]]) { t = b[rr * 9 + cc]; if (!t || colorOf(t) !== me) add(i, rr * 9 + cc); } } }
      else if (up === 'N') { for (d = 0; d < 8; d++) { var h = HORSE[d]; rr = r + h[0]; cc = c + h[1]; if (on(rr, cc) && !b[(r + h[2]) * 9 + c + h[3]]) { t = b[rr * 9 + cc]; if (!t || colorOf(t) !== me) add(i, rr * 9 + cc); } } }
      else if (up === 'R') { for (d = 0; d < 4; d++) { rr = r + ORTH[d][0]; cc = c + ORTH[d][1]; while (on(rr, cc)) { t = b[rr * 9 + cc]; if (!t) add(i, rr * 9 + cc); else { if (colorOf(t) !== me) add(i, rr * 9 + cc); break; } rr += ORTH[d][0]; cc += ORTH[d][1]; } } }
      else if (up === 'C') {
        for (d = 0; d < 4; d++) {
          rr = r + ORTH[d][0]; cc = c + ORTH[d][1]; var screen = false;
          while (on(rr, cc)) { t = b[rr * 9 + cc]; if (!screen) { if (!t) add(i, rr * 9 + cc); else screen = true; } else if (t) { if (colorOf(t) !== me) add(i, rr * 9 + cc); break; } rr += ORTH[d][0]; cc += ORTH[d][1]; }
        }
      } else if (up === 'P') {
        var fwd = me === 'r' ? -1 : 1, steps = [[fwd, 0]];
        if (!ownSide(r, me)) steps.push([0, -1], [0, 1]);
        for (n = 0; n < steps.length; n++) { rr = r + steps[n][0]; cc = c + steps[n][1]; if (on(rr, cc)) { t = b[rr * 9 + cc]; if (!t || colorOf(t) !== me) add(i, rr * 9 + cc); } }
      }
    }
    return out;
  }
  function make(s, m) { var b = s.b.slice(); b[m.t] = b[m.f]; b[m.f] = ''; return { b: b, turn: s.turn === 'r' ? 'b' : 'r', idle: m.x ? 0 : s.idle + 1 }; }
  function kingsFace(b) {
    var rk = b.indexOf('K'), bk = b.indexOf('k'); if (rk < 0 || bk < 0 || rk % 9 !== bk % 9) return false;
    for (var i = bk + 9; i < rk; i += 9) if (b[i]) return false; return true;
  }
  function attackedKing(s, col) { // tướng của col có đang bị chiếu không
    var k = s.b.indexOf(col === 'r' ? 'K' : 'k'); if (k < 0) return true;
    if (kingsFace(s.b)) return true;
    var b = s.b, r = Math.floor(k / 9), c = k % 9, op = col === 'r' ? 'b' : 'r', d, rr, cc, t, cnt;
    var R = op === 'r' ? 'R' : 'r', C = op === 'r' ? 'C' : 'c', Nn = op === 'r' ? 'N' : 'n', P = op === 'r' ? 'P' : 'p';
    for (d = 0; d < 4; d++) { // xe & pháo theo hàng / cột
      rr = r + ORTH[d][0]; cc = c + ORTH[d][1]; cnt = 0;
      while (on(rr, cc)) { t = b[rr * 9 + cc]; if (t) { if (cnt === 0 && t === R) return true; if (cnt === 1 && t === C) return true; cnt++; if (cnt > 1) break; } rr += ORTH[d][0]; cc += ORTH[d][1]; }
    }
    for (d = 0; d < 8; d++) { // mã: chân mã nằm cạnh con mã (hướng về tướng)
      var h = HORSE[d]; rr = r - h[0]; cc = c - h[1]; if (!on(rr, cc) || b[rr * 9 + cc] !== Nn) continue;
      if (!b[(rr + h[2]) * 9 + cc + h[3]]) return true;
    }
    var pf = op === 'r' ? 1 : -1; // tốt địch đứng ngay trước / cạnh tướng
    if (on(r + pf, c) && b[(r + pf) * 9 + c] === P) return true;
    if (on(r, c - 1) && b[r * 9 + c - 1] === P) return true;
    if (on(r, c + 1) && b[r * 9 + c + 1] === P) return true;
    return false;
  }
  function inCheck(s, col) { return attackedKing(s, col || s.turn); }
  function legal(s, onlyCap) { var me = s.turn; return genFor(s, me, [], onlyCap).filter(function (m) { return !attackedKing(make(s, m), me); }); }
  function perft(s, d) { var ms = legal(s); if (d === 1) return ms.length; var n = 0; for (var i = 0; i < ms.length; i++) n += perft(make(s, ms[i]), d - 1); return n; }
  function posKey(s) { return s.b.join(',') + s.turn; }
  function result(s, history) {
    if (!legal(s).length) return { kind: 'mate', winner: s.turn === 'r' ? 'b' : 'r', check: inCheck(s) }; // cờ tướng: hết nước = thua
    if (s.idle >= 120) return { kind: 'idle' };
    if (history) { var k = posKey(s), n = history.filter(function (h) { return h === k; }).length; if (n >= 3) return { kind: 'repeat' }; }
    var left = s.b.filter(function (p) { return p && 'RNCPrncp'.indexOf(p) > -1; }).length; if (!left) return { kind: 'material' };
    return null;
  }
  /* Ký hiệu nước đi kiểu Việt Nam: tên quân + cột + (Tiến/Thoái/Bình) + số */
  var VN = { K: 'Tg', A: 'S', B: 'T', N: 'M', R: 'X', C: 'P', P: 'B' };
  function notation(s, m) {
    var red = isRed(m.p), fc = m.f % 9, tc = m.t % 9, fr = Math.floor(m.f / 9), tr = Math.floor(m.t / 9);
    var col = function (c) { return red ? 9 - c : c + 1; };
    var name = VN[m.p.toUpperCase()], dir, num, up = m.p.toUpperCase();
    if (fr === tr) { dir = '.'; num = col(tc); }
    else { var fwd = red ? tr < fr : tr > fr; dir = fwd ? '/' : '\\'; num = 'NBA'.indexOf(up) > -1 ? col(tc) : Math.abs(tr - fr); }
    return name + col(fc) + dir + num + (m.x ? ' ✕' : '');
  }

  /* ---------- Máy chơi ---------- */
  var VAL = { K: 0, A: 200, B: 200, N: 400, R: 900, C: 450, P: 100 };
  function evalRed(b) {
    var sc = 0;
    for (var i = 0; i < 90; i++) {
      var p = b[i]; if (!p) continue; var up = p.toUpperCase(), red = isRed(p), r = Math.floor(i / 9), c = i % 9, v = VAL[up];
      var adv = red ? 9 - r : r; // số hàng đã tiến
      if (up === 'P') v += adv >= 5 ? 60 + (adv - 5) * 12 - Math.abs(c - 4) * 6 : 0;
      else if (up === 'N' || up === 'C') v += Math.min(adv, 6) * 6 - Math.abs(c - 4) * 4;
      else if (up === 'R') v += Math.min(adv, 6) * 4;
      sc += red ? v : -v;
    }
    return sc;
  }
  function order(ms) { return ms.sort(function (a, b) { return (b.x ? VAL[b.x.toUpperCase()] * 10 - VAL[b.p.toUpperCase()] + 5000 : 0) - (a.x ? VAL[a.x.toUpperCase()] * 10 - VAL[a.p.toUpperCase()] + 5000 : 0); }); }
  function quiesce(s, a, be, depth) {
    var stand = (s.turn === 'r' ? 1 : -1) * evalRed(s.b);
    if (stand >= be) return be; if (a < stand) a = stand; if (depth <= 0) return a;
    var ms = order(legal(s, true));
    for (var i = 0; i < ms.length; i++) { var v = -quiesce(make(s, ms[i]), -be, -a, depth - 1); if (v >= be) return be; if (v > a) a = v; }
    return a;
  }
  function negamax(s, d, a, be, ply) {
    var ms = legal(s);
    if (!ms.length) return -100000 + ply;
    if (d === 0) return quiesce(s, a, be, 3);
    order(ms);
    for (var i = 0; i < ms.length; i++) { var v = -negamax(make(s, ms[i]), d - 1, -be, -a, ply + 1); if (v >= be) return be; if (v > a) a = v; }
    return a;
  }
  function bestMove(s, level) {
    var ms = legal(s); if (!ms.length) return null;
    var depth = level >= 3 ? 3 : level === 2 ? 2 : 1, best = null, bv = -Infinity, scored = [];
    order(ms);
    for (var i = 0; i < ms.length; i++) {
      var v = -negamax(make(s, ms[i]), depth - 1, -Infinity, Infinity, 1);
      if (level === 1) v += Math.random() * 140 - 70;
      scored.push([v, ms[i]]); if (v > bv) { bv = v; best = ms[i]; }
    }
    if (level === 2) { var near = scored.filter(function (x) { return x[0] >= bv - 15; }); best = near[Math.floor(Math.random() * near.length)][1]; }
    return best;
  }
  var api = { START: START, fromFEN: fromFEN, legal: legal, make: make, inCheck: inCheck, result: result, posKey: posKey, perft: perft, bestMove: bestMove, notation: notation, colorOf: colorOf, sqName: sqName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Xiangqi = api;
})(this);
