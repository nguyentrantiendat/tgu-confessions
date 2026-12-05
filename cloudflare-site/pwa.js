// Cài web thành app (PWA). App luôn tải nội dung từ web nên web cập nhật là app cập nhật, không cần cài lại.
(function () {
  var h = document.head, add = function (tag, a) { var e = document.createElement(tag); for (var k in a) e.setAttribute(k, a[k]); h.appendChild(e); };
  if (!document.querySelector('link[rel=manifest]')) add('link', { rel: 'manifest', href: '/manifest.webmanifest' });
  var ati = document.querySelector('link[rel=apple-touch-icon]'); if (ati) ati.href = '/icons/apple-touch-icon.png'; else add('link', { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' });
  add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'apple-mobile-web-app-title', content: 'TGU Confession' });
  if (!document.querySelector('meta[name=theme-color]')) add('meta', { name: 'theme-color', content: '#120c1d' });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(function (reg) {
      document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () {}); });
    }).catch(function () {});
  }

  /* Nút "Tải phần mềm" gọi window.tguInstall() — cài ngay nếu trình duyệt cho phép, không thì hiện hướng dẫn theo từng máy */
  window.tguInstall = function () {
    var u = navigator.userAgent, isIOS = /iPhone|iPad|iPod/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return guide('✅ Bạn đang dùng app TGU Confession', 'App đã được cài trên máy này. Mỗi lần web cập nhật, app tự có bản mới — không cần cài lại.');
    if (window.__tguBIP) { var ev = window.__tguBIP; window.__tguBIP = null; ev.prompt(); ev.userChoice.then(function (c) { if (c.outcome === 'accepted') guide('🎉 Đã cài xong!', 'Mở app <b>TGU Confession</b> từ màn hình chính hoặc danh sách ứng dụng.'); }); return; }
    if (isIOS) return guide('📲 Cài app trên iPhone / iPad', '<ol><li>Mở trang này bằng <b>Safari</b>.</li><li>Bấm nút <b>Chia sẻ</b> <span style="font-size:17px">⎋</span> ở thanh dưới.</li><li>Chọn <b>“Thêm vào MH chính”</b> → <b>Thêm</b>.</li></ol>');
    if (/Android/.test(u)) return guide('📲 Cài app trên Android', '<ol><li>Mở trang này bằng <b>Chrome</b>.</li><li>Bấm nút <b>⋮</b> góc trên bên phải.</li><li>Chọn <b>“Cài đặt ứng dụng”</b> hoặc <b>“Thêm vào màn hình chính”</b>.</li></ol>');
    guide('💻 Cài app trên máy tính', '<ol><li>Dùng <b>Chrome</b> hoặc <b>Edge</b>.</li><li>Bấm biểu tượng <b>Cài đặt</b> (màn hình có mũi tên ⤓) ở cuối thanh địa chỉ,<br>hoặc menu <b>⋮</b> → <b>Truyền, lưu và chia sẻ</b> → <b>Cài đặt trang dưới dạng ứng dụng</b>.</li></ol>');
    function guide(t, html) {
      var o = document.getElementById('tguInstSheet'); if (o) o.remove();
      o = document.createElement('div'); o.id = 'tguInstSheet';
      o.setAttribute('style', 'position:fixed;inset:0;z-index:100000;background:rgba(5,3,10,.6);display:flex;align-items:flex-end;justify-content:center;padding:12px;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif');
      o.innerHTML = '<div style="background:#1c1428;color:#f3eefb;width:100%;max-width:440px;border-radius:22px;padding:20px 20px calc(18px + env(safe-area-inset-bottom));border:1px solid rgba(167,139,250,.35);box-shadow:0 20px 60px rgba(0,0,0,.5)">' +
        '<div style="display:flex;gap:12px;align-items:center;margin-bottom:10px"><img src="/icons/icon-192.png" alt="" style="width:52px;height:52px;border-radius:14px"><div><b style="font-size:16px">' + t + '</b><div style="font-size:12.5px;opacity:.7">TGU Confession · miễn phí · tự cập nhật</div></div></div>' +
        '<div style="font-size:14px;opacity:.92">' + html + '</div><button type="button" style="margin-top:14px;width:100%;border:0;border-radius:14px;padding:12px;font-weight:800;background:linear-gradient(135deg,#a78bfa,#f472b6);color:#1a1024;cursor:pointer">Đã hiểu</button></div>';
      o.onclick = function (e) { if (e.target === o || e.target.tagName === 'BUTTON') o.remove(); };
      document.body.appendChild(o);
    }
  };
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-install]'); if (a) { e.preventDefault(); window.tguInstall(); } });

  var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) {
    document.documentElement.classList.add('is-app');
    var st = document.createElement('style');
    st.textContent = 'html.is-app body{padding-top:env(safe-area-inset-top);overscroll-behavior-y:none}#tguBack{position:fixed;left:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:99998;width:44px;height:44px;border-radius:50%;border:1px solid rgba(167,139,250,.45);background:rgba(28,20,40,.92);color:#fff;font-size:24px;line-height:1;box-shadow:0 6px 20px rgba(0,0,0,.4);cursor:pointer}';
    if (location.pathname !== '/' && location.pathname !== '/index.html') document.addEventListener('DOMContentLoaded', function () {
      var bb = document.createElement('button'); bb.id = 'tguBack'; bb.setAttribute('aria-label', 'Quay lại'); bb.textContent = '‹';
      bb.onclick = function () { if (history.length > 1) history.back(); else location.href = '/'; };
      document.body.appendChild(bb);
    });
    h.appendChild(st);
    try { localStorage.setItem('tguInstalled', '1'); } catch (e) {} return; }
  /* Khung mời tải / mở app chỉ hiện ở TRANG CHÍNH. Trang khác: vẫn giữ lời mời cài của trình duyệt để nút "Tải phần mềm" dùng được, nhưng không hiện khung. */
  if (location.pathname !== '/' && location.pathname !== '/index.html') {
    window.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); window.__tguBIP = ev; });
    window.addEventListener('appinstalled', function () { try { localStorage.setItem('tguInstalled', '1'); } catch (e) {} });
    return;
  }
  var KEY = 'tguPwaHide', hid = +localStorage.getItem(KEY) || 0;
  var ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var css = '#tguPwa{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:99999;max-width:460px;margin:0 auto;background:#1c1428;color:#fff;border:1px solid rgba(167,139,250,.4);border-radius:18px;padding:12px 14px;display:flex;gap:12px;align-items:center;box-shadow:0 12px 40px rgba(0,0,0,.45);font:14px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;animation:tguUp .35s ease}' +
    '#tguPwa img{width:46px;height:46px;border-radius:12px;flex:none}#tguPwa b{display:block;font-size:15px}#tguPwa small{opacity:.75}' +
    '#tguPwa .go{border:0;border-radius:12px;padding:10px 14px;font-weight:800;background:linear-gradient(135deg,#a78bfa,#f472b6);color:#1a1024;cursor:pointer;flex:none}' +
    '#tguPwa .x{background:none;border:0;color:#fff;opacity:.6;font-size:20px;cursor:pointer;padding:0 2px;flex:none}@keyframes tguUp{from{transform:translateY(120%)}}';
  function show(sub, btn, onGo, title, hideKey) {
    if (document.getElementById('tguPwa')) return;
    add('style', {}); h.lastChild.textContent = css;
    var d = document.createElement('div'); d.id = 'tguPwa';
    d.innerHTML = '<img src="/icons/icon-192.png" alt=""><div style="flex:1;min-width:0"><b>' + (title || 'Tải app TGU Confession về máy?') + '</b><small>' + sub + '</small></div>' + (btn ? '<button class="go">' + btn + '</button>' : '') + '<button class="x" aria-label="Đóng">✕</button>';
    document.body.appendChild(d);
    d.querySelector('.x').onclick = function () { if (hideKey) localStorage.setItem(hideKey, Date.now()); d.remove(); };
    if (btn) d.querySelector('.go').onclick = function () { onGo(d); };
  }
  /* Máy đã cài app → nhắc mở bằng app thay vì mời cài */
  function installedCheck(cb) {
    var flag = localStorage.getItem('tguInstalled') === '1';
    if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(function (a) {
      var yes = a && a.length > 0; if (!yes && flag && !ios) { localStorage.removeItem('tguInstalled'); } cb(yes || (flag && ios));
    }).catch(function () { cb(flag); }); else cb(flag);
  }
  var INST = null;
  installedCheck(function (yes) {
    INST = yes;
    if (!yes || Date.now() - (+localStorage.getItem('tguOpenHide') || 0) < 86400000) return;
    setTimeout(function () {
      var sub = ios ? 'Mở app TGU từ màn hình chính để dùng mượt hơn.' : /Android/.test(ua) ? 'Mở app TGU từ màn hình chính hoặc ngăn kéo ứng dụng.' : 'Bấm biểu tượng “Mở trong ứng dụng” ở thanh địa chỉ, hoặc mở app TGU từ máy.';
      show(sub, 'Đã hiểu', function (d) { localStorage.setItem('tguOpenHide', Date.now()); d.remove(); }, '📲 Bạn đã cài app TGU Confession — mở trong app nhé!', 'tguOpenHide');
    }, 1500);
  });
  window.addEventListener('beforeinstallprompt', function (ev) {
    ev.preventDefault(); window.__tguBIP = ev;
    if (INST) return;
    setTimeout(function () {
      show('Mở nhanh như app, tự cập nhật theo web.', 'Cài đặt', function (d) {
        if (window.__tguBIP === ev) window.__tguBIP = null; ev.prompt(); ev.userChoice.then(function (c) { d.remove();  });
      });
    }, 2500);
  });
  window.addEventListener('appinstalled', function () { localStorage.setItem('tguInstalled', '1'); var d = document.getElementById('tguPwa'); if (d) d.remove(); });
  if (ios && !INST && localStorage.getItem('tguInstalled') !== '1' && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)) setTimeout(function () {
    show('Bấm nút Chia sẻ <span style="font-size:16px">⎋</span> ở thanh dưới, chọn <b style="display:inline">“Thêm vào MH chính”</b>.', '', null);
  }, 2500);
})();
