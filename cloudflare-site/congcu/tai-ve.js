/* Phần mềm tải về máy tính (chạy trên máy người dùng, web chỉ quản lý):
   - Bắt buộc đăng nhập mới lấy được link (link Google Drive không nằm trong trang công khai).
   - Mỗi lượt tải ghi theo tài khoản + phiên bản.
   - Web có bản mới hơn bản người dùng đã tải → hỏi "Có muốn cập nhật không?". */
(function () {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ua = navigator.userAgent;
  var MOBILE = /Mobi|Android|iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var MYOS = /Mac/.test(navigator.platform || ua) ? 'mac' : /Win/.test(navigator.platform || ua) ? 'win' : '';
  var OSN = { mac: '🍎 macOS', win: '🪟 Windows' };
  function toast(m) { var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast.k); toast.k = setTimeout(function () { t.classList.remove('show'); }, 3200); }
  function tools() { return (window.CC && window.CC.congcu) || []; }
  function toolOf(id) { return tools().filter(function (t) { return t.id === id; })[0]; }
  function avail(b) { return !!(b && b.ver && b.co !== false); }
  function hasTai(t) { return !!(t && t.tai && (avail(t.tai.mac) || avail(t.tai.win) || t.tai.mac || t.tai.win)); }
  function newer(a, b) { // a > b ?
    var x = String(a || '').split(/[.-]/), y = String(b || '').split(/[.-]/);
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var p = parseInt(x[i] || '0', 10) || 0, q = parseInt(y[i] || '0', 10) || 0; if (p !== q) return p > q; }
    return false;
  }
  function api(path, body) {
    var tk = ''; try { tk = localStorage.getItem('cc-tk') || ''; } catch (e) {}
    var h = { authorization: 'Bearer ' + tk }; if (body) h['content-type'] = 'application/json';
    return fetch('/api/tk/' + path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Máy chủ chưa sẵn sàng' }; }); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'Có lỗi'); return j; }, function () { throw new Error('Không kết nối được máy chủ — kiểm tra mạng nhé'); });
  }

  var css = document.createElement('style');
  css.textContent = [
    '.tv-ov{position:fixed;inset:0;z-index:255;background:rgba(5,3,12,.65);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:16px}',
    '.tv-ov.open{display:flex}',
    '.tv{--c1:#8b5cf6;--c2:#38bdf8;position:relative;width:100%;max-width:580px;max-height:calc(100dvh - 32px);overflow:auto;background:var(--card);border:1px solid var(--line2);border-radius:26px;animation:tku .3s cubic-bezier(.22,1,.36,1)}',
    '.tv-hd{position:relative;padding:22px;display:flex;gap:16px;align-items:center;background:linear-gradient(135deg,color-mix(in srgb,var(--c1) 30%,var(--card)),color-mix(in srgb,var(--c2) 18%,var(--card)));border-bottom:1px solid var(--line)}',
    '.tv-ic{flex:none;width:72px;height:72px;border-radius:20px;display:grid;place-items:center;font-size:36px;background:linear-gradient(135deg,var(--c1),var(--c2));box-shadow:0 14px 30px -12px var(--c2)}',
    '.tv-hd h3{margin:0;font-size:22px;letter-spacing:-.02em}.tv-hd p{margin:3px 0 0;color:var(--muted);font-size:13.5px}',
    '.tv-x{position:absolute;right:12px;top:12px;width:36px;height:36px;border-radius:50%;border:0;background:var(--soft);font-size:15px}',
    '.tv-bd{padding:18px 20px 22px}',
    '.tv-os{display:grid;gap:10px}',
    '.tv-o{display:flex;gap:12px;align-items:center;padding:14px;border-radius:18px;border:1.5px solid var(--line2);background:var(--bg2)}',
    '.tv-o.me{border-color:color-mix(in srgb,var(--c1) 60%,transparent);box-shadow:0 0 0 3px color-mix(in srgb,var(--c1) 14%,transparent)}',
    '.tv-o .n{flex:1;min-width:0}.tv-o b{display:block;font-size:15.5px}.tv-o small{display:block;color:var(--muted);font-size:12.5px}',
    '.tv-o .tag{display:inline-block;font-size:11px;font-weight:900;padding:2px 8px;border-radius:99px;background:color-mix(in srgb,var(--c1) 20%,transparent);color:var(--ink);margin-left:6px;vertical-align:1px}',
    '.tv-dl{flex:none;border:0;border-radius:13px;padding:11px 16px;font-weight:900;font-size:14px;color:#fff;background:linear-gradient(120deg,var(--c1),var(--c2));box-shadow:0 12px 26px -14px var(--c1);white-space:nowrap}',
    '.tv-dl:disabled{opacity:.5;cursor:default;box-shadow:none}.tv-dl.g{background:var(--soft);color:var(--muted)}',
    '.tv-h{margin:18px 0 8px;font-size:14px}',
    '.tv-st{margin:0;padding:0;list-style:none;counter-reset:s}.tv-st li{counter-increment:s;position:relative;padding:7px 0 7px 38px;font-size:14px;border-bottom:1px dashed var(--line)}.tv-st li:last-child{border-bottom:0}',
    '.tv-st li::before{content:counter(s);position:absolute;left:0;top:6px;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:900;font-size:13px;color:#fff;background:linear-gradient(135deg,var(--c1),var(--c2))}',
    '.tv-note{display:flex;gap:8px;font-size:12.5px;color:var(--muted);background:var(--soft);border-radius:12px;padding:10px 12px;margin-top:14px;line-height:1.45}',
    '.tv-up{display:flex;gap:10px;margin-top:16px}.tv-up button{flex:1;border:0;border-radius:14px;padding:13px;font-weight:900;font-size:15px}',
    '.tv-up .y{color:#fff;background:linear-gradient(120deg,var(--c1),var(--c2))}.tv-up .n{background:var(--soft);color:var(--ink);border:1px solid var(--line2)}',
    '.tv-new{padding:12px 14px;border-radius:14px;background:var(--bg2);border:1px solid var(--line);font-size:14px;white-space:pre-wrap}',
    '.tv-web{display:flex;gap:12px;align-items:center;padding:16px;border-radius:18px;background:linear-gradient(135deg,color-mix(in srgb,var(--c1) 18%,var(--bg2)),color-mix(in srgb,var(--c2) 12%,var(--bg2)));border:1.5px solid color-mix(in srgb,var(--c1) 50%,transparent)}',
    '.tv-web .n{flex:1;min-width:0}.tv-web b{display:block;font-size:16px}.tv-web small{color:var(--muted);font-size:12.5px}.tv-wi{flex:none;font-size:28px}',
    '.tv-or{display:flex;align-items:center;gap:10px;margin:14px 0 10px;color:var(--muted);font-size:12.5px;font-weight:700}.tv-or::before,.tv-or::after{content:"";flex:1;height:1px;background:var(--line)}',
    '.tv-prog{--c1:#8b5cf6;--c2:#38bdf8;position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:270;width:min(340px,calc(100vw - 32px));display:flex;gap:12px;align-items:center;padding:12px 14px;border-radius:18px;background:var(--card);border:1px solid var(--line2);box-shadow:0 20px 50px -18px rgba(0,0,0,.6);animation:tku .3s}',
    '.tv-pi{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;font-size:20px;background:linear-gradient(135deg,var(--c1),var(--c2))}',
    '.tv-pt{flex:1;min-width:0}.tv-pt b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tv-pt small{color:var(--muted);font-size:12px}',
    '.tv-pb{height:6px;border-radius:99px;background:var(--soft);overflow:hidden;margin-top:6px}.tv-pb i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--c1),var(--c2));transition:width .2s}',
    '.tv-prog button{flex:none;border:0;background:var(--soft);width:30px;height:30px;border-radius:50%}',
    '.tv-ver{display:flex;align-items:center;gap:10px;justify-content:center;margin:4px 0 14px;font-weight:900}.tv-ver span{padding:6px 12px;border-radius:12px;background:var(--soft)}.tv-ver span.nw{color:#fff;background:linear-gradient(120deg,var(--c1),var(--c2))}'
  ].join('\n');
  document.head.appendChild(css);

  var ov = document.createElement('div'); ov.className = 'tv-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  var cur = null;
  function colors(t) { return '--c1:' + esc(t.c1 || '#8b5cf6') + ';--c2:' + esc(t.c2 || '#38bdf8'); }
  function steps(os) {
    if (os === 'mac') return '<li>Mở file <b>.zip</b> vừa tải (bấm đúp) để giải nén.</li><li>Kéo ứng dụng vào thư mục <b>Ứng dụng (Applications)</b>.</li><li><b>Lần đầu mở:</b> chuột phải vào app → <b>Mở</b> → <b>Mở</b>. Nếu bị chặn: <b>Cài đặt hệ thống › Quyền riêng tư &amp; Bảo mật</b> → <b>Vẫn mở</b>.</li><li>Khi web có bản mới, vào trang Công cụ sẽ được hỏi cập nhật.</li>';
    return '<li>Giải nén / chạy file vừa tải.</li><li>Nếu Windows hiện “Windows đã bảo vệ máy tính”: bấm <b>Thông tin thêm</b> → <b>Vẫn chạy</b>.</li><li>Khi web có bản mới, vào trang Công cụ sẽ được hỏi cập nhật.</li>';
  }
  function logged() { return !!(window.CCTK && window.CCTK.user()); }
  function open(t) {
    cur = t; var tai = t.tai || {};
    var rows = ['mac', 'win'].map(function (k) {
      var b = tai[k], ok = avail(b), mine = k === MYOS;
      var btn = MOBILE ? '<button class="tv-dl g" disabled>Chỉ trên máy tính</button>'
        : !ok ? '<button class="tv-dl g" disabled>Chưa có</button>'
        : !logged() ? '<button class="tv-dl" type="button" data-tv="login">🔐 Đăng nhập để tải</button>'
        : '<button class="tv-dl" type="button" data-tv="dl" data-os="' + k + '">⤓ Tải bản ' + (k === 'mac' ? 'macOS' : 'Windows') + '</button>';
      return '<div class="tv-o' + (mine && ok ? ' me' : '') + '"><div class="n"><b>' + OSN[k] + (ok ? '<span class="tag">v' + esc(b.ver) + '</span>' : '') + (mine ? '<span class="tag">Máy của bạn</span>' : '') + '</b><small>' +
        (ok ? esc([b.size, b.req].filter(Boolean).join(' · ') || 'Sẵn sàng tải') : 'Chưa có bản cho ' + (k === 'mac' ? 'macOS' : 'Windows')) + '</small></div>' + btn + '</div>';
    }).join('');
    ov.innerHTML = '<div class="tv" style="' + colors(t) + '"><div class="tv-hd"><button class="tv-x" type="button" data-tv="x" aria-label="Đóng">✕</button><span class="tv-ic">' + esc(t.icon) + '</span><div><h3>' + esc(t.ten) + '</h3><p>' + esc(t.mota) + '</p></div></div>' +
      '<div class="tv-bd">' + (t.url ? '<div class="tv-web"><span class="tv-wi">🌐</span><div class="n"><b>Dùng trên web</b><small>Chạy ngay trong trình duyệt, không cần cài · Windows, Mac, Linux</small></div><button class="tv-dl" type="button" data-tv="web">▶ Mở trên web</button></div><div class="tv-or"><span>hoặc tải phần mềm về máy tính</span></div>' : '') +
      (MOBILE ? '<div class="tv-note" style="margin:0 0 12px"><span>💻</span><span><b>Phần mềm tải về chỉ dành cho máy tính.</b>' + (t.url ? ' Trên điện thoại, hãy dùng bản web ở trên.' : ' Mở trang này trên máy tính Windows / Mac để tải về.') + '</span></div>' : '') +
      '<div class="tv-os">' + rows + '</div>' +
      '<h4 class="tv-h">Cài đặt</h4><ol class="tv-st">' + steps(MYOS || 'mac') + '</ol>' +
      '<div class="tv-note"><span>🔐</span><span>Chỉ tài khoản đã đăng nhập mới tải được. Mỗi lượt tải được ghi theo tài khoản — vui lòng không chia sẻ file cho người khác.</span></div>' +
      (t.nguon ? '<div class="tv-note"><span>ℹ️</span><span>' + esc(t.nguon) + '</span></div>' : '') + '</div></div>';
    ov.classList.add('open');
  }
  function close() { ov.classList.remove('open'); cur = null; }
  var job = null;
  function prog(t, done, total, txt) {
    var el = document.getElementById('tvProg');
    if (!el) {
      el = document.createElement('div'); el.id = 'tvProg'; el.className = 'tv-prog';
      el.innerHTML = '<span class="tv-pi"></span><div class="tv-pt"><b></b><small></small><div class="tv-pb"><i></i></div></div><button type="button" aria-label="Huỷ tải">✕</button>';
      el.querySelector('button').onclick = function () { if (job) job.abort(); el.remove(); };
      document.body.appendChild(el);
    }
    el.setAttribute('style', colors(t));
    el.querySelector('.tv-pi').textContent = t.icon;
    el.querySelector('b').textContent = txt || ('Đang tải ' + t.ten);
    el.querySelector('small').textContent = mb(done) + ' / ' + mb(total) + ' · ' + Math.floor(done / total * 100) + '%';
    el.querySelector('i').style.width = (done / total * 100).toFixed(1) + '%';
    return el;
  }
  function mb(n) { return (n / 1048576).toFixed(1) + ' MB'; }
  function getChunk(fid, i, tk, sig, tries) {
    return fetch('/api/tk/manh/' + fid + '/' + i, { headers: { authorization: 'Bearer ' + tk }, signal: sig })
      .then(function (r) { if (!r.ok) return r.json().then(function (j) { throw new Error(j.error || 'Lỗi tải'); }, function () { throw new Error('HTTP ' + r.status); }); return r.arrayBuffer(); })
      .catch(function (er) { if (sig.aborted || tries <= 0 || /đăng nhập|không tồn tại/i.test(er.message)) throw er; return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return getChunk(fid, i, tk, sig, tries - 1); }); });
  }
  function fetchFile(t, j) {
    if (job) { toast('Đang có một lượt tải, đợi xong nhé'); return Promise.reject(new Error('busy')); }
    var f = j.file, tk = ''; try { tk = localStorage.getItem('cc-tk') || ''; } catch (e) {}
    var ac = new AbortController(); job = ac;
    var parts = new Array(f.chunks), got = 0, next = 0;
    prog(t, 0, f.size);
    function worker() {
      if (next >= f.chunks) return Promise.resolve();
      var i = next++;
      return getChunk(f.id, i, tk, ac.signal, 4).then(function (buf) { parts[i] = buf; got += buf.byteLength; prog(t, got, f.size); return worker(); });
    }
    return Promise.all([worker(), worker(), worker(), worker()]).then(function () {
      var blob = new Blob(parts, { type: 'application/octet-stream' });
      if (blob.size !== f.size) throw new Error('File tải về bị thiếu, thử lại nhé');
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = f.name || (t.id + '.zip');
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
      var el = prog(t, f.size, f.size, '✓ Đã tải xong ' + t.ten); setTimeout(function () { el.remove(); }, 6000);
    }).then(function () { job = null; }, function (er) { job = null; var el = document.getElementById('tvProg'); if (el) el.remove(); throw ac.signal.aborted ? new Error('Đã huỷ tải') : er; });
  }
  function download(t, os, btn) {
    if (!logged()) { close(); if (window.CCTK) window.CCTK.login(); return Promise.reject(new Error('login')); }
    if (MOBILE) { toast('💻 Phần mềm chỉ tải được trên máy tính'); return Promise.reject(new Error('mobile')); }
    if (btn) { btn.disabled = true; btn.textContent = 'Đang chuẩn bị…'; }
    return api('taive', { cc: t.id, os: os }).then(function (j) {
      try { localStorage.setItem('cc-tai-' + t.id + '-' + os, j.ver); } catch (e) {}
      if (btn) btn.textContent = '⤓ Đang tải…';
      if (j.file) { setTimeout(close, 500); return fetchFile(t, j).then(function () { toast('✓ ' + t.ten + ' v' + j.ver + ' đã lưu vào thư mục Tải về (Downloads)'); return j; }); }
      var w = window.open(j.url, '_blank'); if (!w) location.href = j.url;
      toast('⤓ Đang tải ' + t.ten + ' v' + j.ver + ' — xem thư mục Tải về (Downloads)');
      if (btn) btn.textContent = '✓ Đã gửi tải về';
      return j;
    }).catch(function (er) { if (er.message !== 'busy') toast(er.message); if (btn) { btn.disabled = false; btn.textContent = '⤓ Thử lại'; } throw er; });
  }

  /* ---- Hỏi cập nhật ---- */
  var asked = false;
  function checkUpdates() {
    if (asked || !logged() || !tools().length) return;
    api('lichsu').then(function (j) {
      var list = (j.tai || []).map(function (x) {
        var t = toolOf(x.cc), b = t && t.tai && t.tai[x.os];
        return t && avail(b) && newer(b.ver, x.ver) ? { t: t, os: x.os, cu: x.ver, moi: b.ver, note: b.note } : null;
      }).filter(Boolean).filter(function (u) {
        var k = 'cc-hoan-' + u.t.id + '-' + u.os + '-' + u.moi, v = 0; try { v = +localStorage.getItem(k) || 0; } catch (e) {}
        return Date.now() - v > 86400000;
      });
      if (window.CCTK && window.CCTK.setTai) window.CCTK.setTai(j.tai || []);
      if (!list.length || ov.classList.contains('open')) return;
      asked = true; ask(list[0]);
    }).catch(function () {});
  }
  function ask(u) {
    cur = u.t;
    ov.innerHTML = '<div class="tv" style="' + colors(u.t) + '"><div class="tv-hd"><button class="tv-x" type="button" data-tv="later" aria-label="Để sau">✕</button><span class="tv-ic">' + esc(u.t.icon) + '</span><div><h3>🔄 Có bản cập nhật mới</h3><p>' + esc(u.t.ten) + ' · ' + OSN[u.os] + '</p></div></div>' +
      '<div class="tv-bd"><div class="tv-ver"><span>Bạn đang dùng v' + esc(u.cu) + '</span>→<span class="nw">Bản mới v' + esc(u.moi) + '</span></div>' +
      (u.note ? '<h4 class="tv-h" style="margin-top:0">Có gì mới</h4><div class="tv-new">' + esc(u.note) + '</div>' : '') +
      '<p style="text-align:center;font-weight:800;margin:16px 0 0">Bạn có muốn cập nhật không?</p>' +
      '<div class="tv-up"><button class="n" type="button" data-tv="later">Để sau</button><button class="y" type="button" data-tv="up" data-os="' + u.os + '" data-ver="' + esc(u.moi) + '">⤓ Cập nhật ngay</button></div>' +
      (u.os === 'mac' ? '<div class="tv-note"><span>ℹ️</span><span>Tải xong, giải nén và kéo vào <b>Ứng dụng</b>, chọn <b>Thay thế</b> bản cũ. Bản vẽ của bạn không bị ảnh hưởng.</span></div>' : '') + '</div></div>';
    ov.dataset.later = 'cc-hoan-' + u.t.id + '-' + u.os + '-' + u.moi;
    ov.classList.add('open');
  }

  ov.addEventListener('click', function (e) {
    if (e.target === ov) { if (ov.dataset.later) try { localStorage.setItem(ov.dataset.later, Date.now()); } catch (er) {} ov.dataset.later = ''; return close(); }
    var b = e.target.closest('[data-tv]'); if (!b) return;
    var a = b.getAttribute('data-tv');
    if (a === 'x') { ov.dataset.later = ''; close(); }
    else if (a === 'web') { var tw = cur; close(); if (window.CC && window.CC.openWeb) window.CC.openWeb(tw.id); }
    else if (a === 'login') { close(); if (window.CCTK) window.CCTK.login(); }
    else if (a === 'dl') download(cur, b.getAttribute('data-os'), b).catch(function () {});
    else if (a === 'later') { try { localStorage.setItem(ov.dataset.later, Date.now()); } catch (er) {} ov.dataset.later = ''; close(); toast('Sẽ nhắc lại sau 1 ngày'); }
    else if (a === 'up') { var t = cur; ov.dataset.later = ''; download(t, b.getAttribute('data-os'), b).then(function () { setTimeout(close, 900); }, function () {}); }
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('open')) close(); });
  function boot() { document.body.appendChild(ov); }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();

  window.CCTAI = { has: hasTai, open: open, check: function () { asked = false; checkUpdates(); }, download: function (id, os) { var t = toolOf(id); return t ? download(t, os) : Promise.reject(new Error('?')); }, newer: newer };
  addEventListener('cc:ready', checkUpdates);
  // danh sách có thể đã tải xong trước file này → báo trang vẽ lại và kiểm tra cập nhật
  try { dispatchEvent(new Event('cc:taiready')); } catch (e) {}
  if (window.CC) setTimeout(checkUpdates, 300);
  addEventListener('cc:login', function () { asked = false; setTimeout(checkUpdates, 400); });
})();
