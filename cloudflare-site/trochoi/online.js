/* Đấu online với người dùng khác (cần tài khoản TGU). Máy chủ giữ ván & đồng hồ; trang cờ chỉ hiển thị.
   Trang gọi TCO.init({ game, el, sync(view), names: {w:'Trắng',...}, onState() }). */
(function () {
  'use strict';
  var cfg = null, tran = null, rcv = 0, timer = null, busy = false, err = '', joinCode = '', waitFrom = 0;
  function tok() { return window.CCTK && CCTK.token ? CCTK.token() : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(path, body) {
    var h = {}; if (tok()) h.authorization = 'Bearer ' + tok(); if (body) h['content-type'] = 'application/json';
    return fetch('/api/trochoi/pv/' + path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Máy chủ chưa sẵn sàng' }; }); })
      .then(function (j) { if (j.tran !== undefined) set(j.tran); if (!j.ok) throw new Error(j.error || 'Có lỗi'); return j; });
  }
  function css() {
    if (document.getElementById('tcoCss')) return;
    var st = document.createElement('style'); st.id = 'tcoCss';
    st.textContent = '.tco p{margin:8px 0;font-size:13.5px;color:var(--muted)}.tco .btn{width:100%;margin-top:8px}' +
      '.tco .code{font:900 26px/1.2 ui-monospace,Menlo,monospace;letter-spacing:.18em;text-align:center;padding:10px;border-radius:14px;background:var(--card2);color:var(--ink);margin-top:8px}' +
      '.tco .join{display:flex;gap:8px;margin-top:8px}.tco .join input{flex:1;min-width:0;font:800 15px ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;padding:10px;border-radius:12px;border:1px solid var(--line2);background:var(--card2);color:var(--ink)}.tco .join .btn{width:auto;margin:0}' +
      '.tco .err{color:var(--bad);font-weight:700}.tco .or{display:flex;align-items:center;gap:8px;margin:12px 0 2px;font-size:12px;color:var(--muted)}.tco .or::before,.tco .or::after{content:"";flex:1;height:1px;background:var(--line)}' +
      '.tco .offer{padding:10px;border-radius:12px;background:color-mix(in srgb,var(--warn) 16%,var(--card2));color:var(--ink);font-weight:700;margin-top:8px;font-size:13.5px}' +
      '.who .clk{font:800 15px ui-monospace,Menlo,monospace;padding:3px 8px;border-radius:8px;background:var(--card2);flex:none}.who .clk.low{color:#fff;background:var(--bad)}.who .clk:empty{display:none}';
    document.head.appendChild(st);
  }
  function set(v) {
    var old = tran; tran = v; rcv = Date.now();
    if (v && v.tt === 'cho' && (!old || old.id !== v.id)) waitFrom = Date.now();
    var changed = !old || !v || old.id !== v.id || old.n !== v.n || old.tt !== v.tt || old.hoa !== v.hoa;
    if (v && v.tt !== 'cho' && changed) cfg.sync(v, !old || old.id !== v.id || old.tt !== v.tt);
    if (!v && old) cfg.sync(null, true);
    paint(); schedule();
  }
  function myTurn() { return tran && tran.tt === 'dang' && tran.toi === (tran.n % 2 === 0 ? 1 : 2); }
  function schedule() {
    clearTimeout(timer); if (!cfg || !cfg.active() || !tran || tran.tt === 'xong') return;
    var ms = tran.tt === 'cho' ? 1500 : myTurn() ? 4000 : 1200; if (document.hidden) ms = Math.max(ms, 4000);
    timer = setTimeout(poll, ms);
  }
  function poll() { if (!tran) return; api(tran.id).catch(function () { schedule(); }); }
  function clock(side) { // ms còn lại của bên side
    if (!tran || tran.tt === 'cho') return null;
    var idx = tran.sides[0] === side ? 1 : 2, t = idx === 1 ? tran.t1 : tran.t2;
    if (tran.tt === 'dang' && (tran.n % 2 === 0 ? 1 : 2) === idx) t -= Date.now() - rcv;
    return Math.max(0, t);
  }
  function fmt(ms) { var s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return m + ':' + ('0' + (s % 60)).slice(-2); }
  setInterval(function () {
    if (!cfg || !cfg.active()) return;
    document.querySelectorAll('.who').forEach(function (el) {
      var c = el.querySelector('.clk'); if (!c) { c = document.createElement('span'); c.className = 'clk'; el.appendChild(c); }
      var side = el.getAttribute('data-side'), ms = side ? clock(side) : null;
      c.textContent = ms == null ? '' : fmt(ms); c.classList.toggle('low', ms != null && ms < 30000 && tran.tt === 'dang');
    });
    if (tran && tran.tt === 'dang' && clock(tran.sides[tran.n % 2]) === 0 && Date.now() - rcv > 1500) poll();
    if (tran && tran.tt === 'cho') { var w = document.getElementById('tcoWait'); if (w) w.textContent = fmt(Date.now() - waitFrom); }
  }, 500);
  function act(fn) { if (busy) return; busy = true; err = ''; paint(); fn().catch(function (e) { err = e.message; }).then(function () { busy = false; paint(); }); }
  function paint() {
    if (!cfg) return; var el = document.getElementById(cfg.el); if (!el) return;
    var h = '<div class="tco">';
    if (!tok()) h += '<p>🌐 Đấu với người dùng khác cần <b>tài khoản TGU</b>. Kết quả được xếp hạng theo tỷ lệ thắng / hoà / thua.</p><button class="btn pri" type="button" data-tco="login">Đăng nhập để chơi online</button>';
    else if (!tran) {
      h += '<p>Đồng hồ <b>10 phút</b> mỗi bên, +5 giây mỗi nước. Xếp hạng theo tỷ lệ thắng.</p>' +
        '<button class="btn pri" type="button" data-tco="tim"' + (busy ? ' disabled' : '') + '>🔍 Tìm đối thủ ngẫu nhiên</button>' +
        '<button class="btn" type="button" data-tco="phong"' + (busy ? ' disabled' : '') + '>🔗 Tạo phòng mời bạn</button>' +
        '<div class="or">hoặc vào phòng của bạn bè</div><div class="join"><input id="tcoCode" maxlength="6" placeholder="MÃ PHÒNG" value="' + esc(joinCode) + '"><button class="btn" type="button" data-tco="vao"' + (busy ? ' disabled' : '') + '>Vào</button></div>';
    } else if (tran.tt === 'cho') {
      if (tran.rieng) h += '<p>Gửi mã phòng hoặc link này cho bạn của bạn:</p><div class="code">' + esc(tran.ma || '') + '</div><button class="btn" type="button" data-tco="copy">📋 Sao chép link mời</button>';
      else h += '<p><span class="think">🔍 Đang tìm đối thủ <i></i><i></i><i></i></span></p>';
      h += '<p>Đã chờ <b id="tcoWait">0:00</b></p><button class="btn" type="button" data-tco="huy">✕ Huỷ</button>';
    } else if (tran.tt === 'dang') {
      var opp = tran.toi === 1 ? tran.p2 : tran.p1;
      h += '<p>Đang đấu với <b>' + esc(opp ? opp.ten : '?') + '</b>. Bạn cầm quân <b>' + esc(cfg.names[tran.ben]) + '</b>.</p>';
      if (tran.hoa && tran.hoa !== tran.toi) h += '<div class="offer">🤝 Đối thủ xin hoà.</div><div class="btns" style="margin-top:8px"><button class="btn pri" type="button" data-tco="hoa">Đồng ý hoà</button><button class="btn" type="button" data-tco="tuchoi">Từ chối</button></div>';
      else if (tran.hoa === tran.toi) h += '<div class="offer">⏳ Đã gửi lời xin hoà, chờ đối thủ trả lời…</div>';
      h += '<div class="btns" style="margin-top:8px"><button class="btn" type="button" data-tco="hoa"' + (tran.hoa || tran.n < 2 ? ' disabled' : '') + '>🤝 Xin hoà</button><button class="btn" type="button" data-tco="thua">🏳️ Đầu hàng</button></div>';
    } else {
      h += '<p>Ván đã kết thúc.</p><button class="btn pri" type="button" data-tco="tim">🔍 Tìm đối thủ mới</button><button class="btn" type="button" data-tco="sanh">↩︎ Về sảnh</button>';
    }
    if (err) h += '<p class="err">⚠️ ' + esc(err) + '</p>';
    el.innerHTML = h + '<a class="btn" href="/trochoi/#bxh" style="display:block;text-align:center;margin-top:8px">📊 Bảng xếp hạng online</a></div>';
    if (cfg.onState) cfg.onState();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tco]'); if (!b || !cfg) return; var k = b.getAttribute('data-tco');
    if (k === 'login') { if (window.CCTK) CCTK.login(); return; }
    if (k === 'tim' || k === 'phong') return act(function () { return api(k, { game: cfg.game }); });
    if (k === 'vao') { joinCode = (document.getElementById('tcoCode').value || '').trim().toUpperCase(); if (joinCode.length < 6) { err = 'Mã phòng có 6 ký tự'; return paint(); } return act(function () { return api('vao', { ma: joinCode }); }); }
    if (k === 'huy') return act(function () { var id = tran.id; return api(id + '/huy', {}).then(function () { set(null); }); });
    if (k === 'copy') { var link = location.origin + location.pathname + '?phong=' + tran.ma; (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { b.textContent = '✅ Đã sao chép link'; }, function () { prompt('Sao chép link mời:', link); }); return; }
    if (k === 'thua') { if (!confirm('Đầu hàng ván này? Bạn sẽ bị tính thua.')) return; return act(function () { return api(tran.id + '/thua', {}); }); }
    if (k === 'hoa' || k === 'tuchoi') return act(function () { return api(tran.id + '/' + k, {}); });
    if (k === 'sanh') { set(null); }
  });
  addEventListener('cc:login', function () { if (cfg && cfg.active()) TCO.enter(); });
  addEventListener('cc:logout', function () { if (cfg) set(null); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && tran && tran.tt !== 'xong') poll(); });
  window.TCO = {
    init: function (o) { cfg = o; css(); },
    enter: function () { // vào chế độ online: khôi phục ván đang dở, hoặc vào phòng theo link ?phong=
      paint(); if (!tok()) return;
      var m = (location.search.match(/[?&]phong=([A-Za-z0-9]{6})/) || [])[1];
      if (m) { history.replaceState(null, '', location.pathname); joinCode = m.toUpperCase(); return act(function () { return api('vao', { ma: joinCode }); }); }
      api('dangchoi').catch(function () {});
    },
    leave: function () { clearTimeout(timer); var t = tran; tran = null; if (t && t.tt === 'cho') api(t.id + '/huy', {}).catch(function () {}); },
    playing: function () { return !!tran && tran.tt === 'dang'; },
    view: function () { return tran; },
    canMove: function (turn) { return !!tran && tran.tt === 'dang' && tran.ben === turn && !busy; },
    send: function (mv, n) { api(tran.id + '/di', { mv: mv, n: n }).catch(function (e) { err = e.message; paint(); }); },
    lobby: function () { set(null); },
    find: function () { act(function () { return api('tim', { game: cfg.game }); }); },
    paint: paint
  };
})();
