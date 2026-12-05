/* Bảng xếp hạng trò chơi: chỉ tài khoản TGU đã đăng nhập mới được ghi điểm.
   Khách vẫn chơi bình thường nhưng kết quả không lên bảng. Ván với máy được máy chủ đánh lại để xác minh. */
(function () {
  'use strict';
  var W = [0, 1, 3, 6], D = [0, 0, 1, 2], LV = ['', 'Dễ', 'Vừa', 'Khó'];
  var NAME = { covua: 'Cờ vua', cotuong: 'Cờ tướng' };
  var cfg = null, me = null, meGame = null;
  function tok() { return window.CCTK && CCTK.token ? CCTK.token() : ''; }
  function user() { return window.CCTK && CCTK.user ? CCTK.user() : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(path, body) {
    var h = {}; if (tok()) h.authorization = 'Bearer ' + tok(); if (body) h['content-type'] = 'application/json';
    return fetch('/api/trochoi/' + path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Máy chủ chưa sẵn sàng' }; }); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'Có lỗi'); return j; });
  }
  function css() {
    if (document.getElementById('tcxCss')) return;
    var st = document.createElement('style'); st.id = 'tcxCss';
    st.textContent = '.tcx-me{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:var(--card2)}' +
      '.tcx-me .rk{font-size:22px;font-weight:900;min-width:44px;text-align:center}.tcx-me .tx{flex:1;min-width:0;font-size:13px;color:var(--muted)}.tcx-me .tx b{display:block;color:var(--ink);font-size:15px}' +
      '.tcx-st{margin:10px 0 0;font-size:13px;padding:9px 11px;border-radius:12px;border:1px dashed var(--line2);color:var(--muted)}.tcx-st.ok{border-color:color-mix(in srgb,var(--ok) 60%,transparent);color:var(--ink)}.tcx-st.no{border-color:color-mix(in srgb,var(--warn) 70%,transparent)}' +
      '.tcx-row{display:flex;gap:8px;margin-top:10px}.tcx-row .btn{flex:1;text-align:center}' +
      '.endr{margin:-6px 0 14px!important;font-weight:700;font-size:14px;color:var(--ink)!important}.endr:empty{display:none}';
    document.head.appendChild(st);
  }
  function loadMe() {
    if (!tok() || !cfg) { me = null; return Promise.resolve(); }
    return api('bxh?game=' + cfg.game + '&ky=all').then(function (j) { me = j.toi; meGame = cfg.game; paint(); }).catch(function () {});
  }
  function paint() {
    if (!cfg) return; var el = document.getElementById(cfg.el); if (!el) return;
    var s = cfg.state(), h = '<h3>🏆 Bảng xếp hạng</h3>';
    if (!tok()) {
      h += '<div class="tcx-me"><span class="rk">👤</span><span class="tx"><b>Bạn đang chơi tư cách khách</b>Vẫn chơi bình thường, nhưng kết quả không lên bảng xếp hạng.</span></div>' +
        '<div class="tcx-row"><button class="btn pri" type="button" data-tcx="login">Đăng nhập để xếp hạng</button></div>';
    } else {
      var u = user() || {}, m = meGame === cfg.game ? me : null;
      h += '<div class="tcx-me"><span class="rk">' + (m && m.hang ? '#' + m.hang : '—') + '</span><span class="tx"><b>' + esc(u.ten || 'Bạn') + '</b>' +
        (m ? m.diem + ' điểm · ' + m.thang + ' thắng · ' + m.hoa + ' hoà · ' + m.thua + ' thua' : 'Đang tải thành tích…') + '</span></div>';
      var msg, cls = 'no';
      if (s.mode === 'on') { msg = '🌐 Đấu online được xếp hạng riêng theo <b>tỷ lệ thắng / hoà / thua</b> (cần ít nhất 3 ván).'; cls = 'ok'; }
      else if (s.mode !== 'ai') msg = '👥 Chế độ 2 người không tính điểm xếp hạng.';
      else if (!s.van) msg = s.starting ? '⏳ Đang đăng ký ván với máy chủ…' : 'Ván này bắt đầu khi bạn chưa đăng nhập nên không tính điểm. Bấm <b>Ván mới</b> để được tính.';
      else if (s.lui || s.goiy) msg = '⚠️ Bạn đã dùng ' + (s.goiy ? 'Gợi ý' : 'Đi lại') + ' — ván này không tính điểm.';
      else if (s.done) { msg = s.done; cls = 'ok'; }
      else { msg = '✅ Ván này được tính điểm (' + LV[s.level] + '): thắng <b>+' + W[s.level] + '</b>' + (D[s.level] ? ', hoà <b>+' + D[s.level] + '</b>' : '') + '.'; cls = 'ok'; }
      h += '<p class="tcx-st ' + cls + '">' + msg + '</p>';
    }
    h += '<div class="tcx-row"><a class="btn" href="/trochoi/#bxh">📊 Xem bảng xếp hạng</a></div>';
    el.innerHTML = h;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tcx=login]'); if (!b) return;
    if (window.CCTK) CCTK.login();
  });
  window.TCX = {
    W: W, D: D,
    init: function (o) {
      cfg = o; css(); paint();
      addEventListener('cc:login', function () { loadMe(); if (cfg.onLogin) cfg.onLogin(); paint(); });
      addEventListener('cc:logout', function () { me = null; paint(); });
      if (tok()) loadMe();
    },
    paint: paint,
    loggedIn: function () { return !!tok(); },
    start: function (lv, side) {
      if (!tok()) return Promise.resolve(null);
      return api('batdau', { game: cfg.game, lv: lv, side: side }).then(function (j) { return j.van; }, function () { return null; });
    },
    /* gửi kết quả; trả về câu thông báo để hiện trong hộp kết thúc */
    finish: function (van, moves) {
      if (!tok()) return Promise.resolve('👤 Đăng nhập để kết quả được lên bảng xếp hạng ' + NAME[cfg.game] + '.');
      return api('ketqua', { van: van, moves: moves }).then(function (j) {
        if (j.toi) { me = j.toi; meGame = cfg.game; }
        var t = j.diem ? '🏆 +' + j.diem + ' điểm xếp hạng' : j.kq === 'l' ? 'Ván thua đã được ghi vào thành tích' : 'Đã ghi vào thành tích';
        return t + (j.toi && j.toi.hang ? ' · Hạng #' + j.toi.hang : '');
      }, function (e) { return '⚠️ ' + e.message; });
    }
  };
})();
