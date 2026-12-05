/* Nút 🔔 bật thông báo (Web Push) — dùng chung cho web và app đã cài.
   Đặt <span id="tbHost"></span> ở chỗ muốn hiện nút. Có data-moi="1" trên thẻ <script> → sau ít giây mời bật (chỉ trang chính). */
(function () {
  var ME = document.currentScript, INVITE = ME && ME.getAttribute('data-moi') === '1';
  var ua = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  var OK = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  var TK = 'tgu-tb-topics';
  function topics() { try { var t = JSON.parse(localStorage.getItem(TK) || 'null'); return Array.isArray(t) && t.length ? t : ['cfs', 'tv']; } catch (e) { return ['cfs', 'tv']; } }
  function b64ToU8(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var r = atob(s), u = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; }
  function reg() { return navigator.serviceWorker.getRegistration('/').then(function (r) { return r || navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }); }).then(function () { return navigator.serviceWorker.ready; }); }
  function curSub() { return OK ? reg().then(function (r) { return r.pushManager.getSubscription(); }) : Promise.resolve(null); }
  function post(path, body) { return fetch('/api/push/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || 'Lỗi'); return j; }); }

  function enable() {
    if (!OK) return Promise.reject(new Error(IOS && !STANDALONE ? 'ios' : 'Trình duyệt này chưa hỗ trợ thông báo'));
    return Notification.requestPermission().then(function (p) {
      if (p !== 'granted') throw new Error(p === 'denied' ? 'Bạn đã chặn thông báo. Mở cài đặt trang web (biểu tượng 🔒 cạnh địa chỉ) → Thông báo → Cho phép.' : 'Bạn chưa cho phép thông báo');
      return Promise.all([reg(), fetch('/api/push/key').then(function (r) { return r.json(); })]);
    }).then(function (x) {
      var r = x[0], key = x[1].pub;
      return r.pushManager.getSubscription().then(function (s) { return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(key) }); });
    }).then(function (s) { return post('dangky', { sub: s.toJSON(), topics: topics() }); });
  }
  function disable() { return curSub().then(function (s) { if (!s) return; var ep = s.endpoint; return s.unsubscribe().then(function () { return post('huy', { endpoint: ep }).catch(function () {}); }); }); }

  /* ---------- Giao diện ---------- */
  var css = document.createElement('style');
  css.textContent = [
    '.tb-bell{position:relative;display:inline-grid;place-items:center;width:40px;height:40px;border-radius:12px;border:1px solid var(--line,rgba(255,255,255,.14));background:var(--card,rgba(255,255,255,.06));color:inherit;font-size:18px;cursor:pointer;flex:none}',
    '.tb-bell.off::after{content:"";position:absolute;top:7px;right:8px;width:8px;height:8px;border-radius:50%;background:#f43f5e;box-shadow:0 0 0 2px var(--bg,#0d0a17)}',
    '.tb-bell.on{color:#f59e0b}',
    '.tb-ov{position:fixed;inset:0;z-index:100050;background:rgba(5,3,12,.55);display:none;align-items:flex-end;justify-content:center;padding:12px;font:14.5px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
    '.tb-ov.open{display:flex}@media(min-width:640px){.tb-ov{align-items:center}}',
    '.tb-box{width:100%;max-width:400px;background:#1c1428;color:#f3eefb;border:1px solid rgba(167,139,250,.35);border-radius:22px;padding:18px 18px calc(18px + env(safe-area-inset-bottom));box-shadow:0 24px 60px rgba(0,0,0,.5);animation:tbUp .25s cubic-bezier(.22,1,.36,1)}',
    '@keyframes tbUp{from{transform:translateY(16px);opacity:0}}',
    '.tb-box h3{margin:0 0 4px;font-size:18px;display:flex;gap:8px;align-items:center}.tb-box p{margin:0 0 12px;color:#b9aecd;font-size:13.5px}',
    '.tb-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.05);margin-bottom:8px;cursor:pointer}',
    '.tb-row b{flex:1;font-size:14px}.tb-row input{width:20px;height:20px;accent-color:#a78bfa}',
    '.tb-go{width:100%;border:0;border-radius:14px;padding:12px;font-weight:900;font-size:15px;color:#fff;background:linear-gradient(120deg,#a78bfa,#f472b6);cursor:pointer;margin-top:4px}',
    '.tb-go.g{background:rgba(255,255,255,.08);color:#f3eefb;border:1px solid rgba(255,255,255,.14)}.tb-go:disabled{opacity:.5}',
    '.tb-st{font-size:12.5px;font-weight:800;padding:3px 10px;border-radius:99px;margin-left:auto}.tb-st.on{background:rgba(34,197,94,.18);color:#4ade80}.tb-st.off{background:rgba(255,255,255,.08);color:#b9aecd}',
    '.tb-note{font-size:12.5px;color:#b9aecd;background:rgba(255,255,255,.05);border-radius:12px;padding:10px 12px;margin-top:10px}',
    '.tb-pop{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top));transform:translate(-50%,-140%);z-index:100060;width:min(420px,calc(100vw - 24px));display:flex;gap:12px;align-items:center;padding:12px 14px;border-radius:18px;background:#1c1428;color:#f3eefb;border:1px solid rgba(167,139,250,.4);box-shadow:0 18px 50px rgba(0,0,0,.5);transition:transform .45s cubic-bezier(.22,1,.36,1);font:14px/1.45 system-ui,-apple-system,sans-serif;cursor:pointer}',
    '.tb-pop.show{transform:translate(-50%,0)}.tb-pop img{width:40px;height:40px;border-radius:11px;flex:none}.tb-pop b{display:block;font-size:14.5px}.tb-pop small{display:block;color:#c9bfdc;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}',
    '.tb-pop .x{border:0;background:none;color:#c9bfdc;font-size:18px;cursor:pointer;flex:none}'
  ].join('\n');
  document.head.appendChild(css);

  var bell = null, ov = null, isOn = false;
  function setBell(on) { isOn = on; if (!bell) return; bell.classList.toggle('on', on); bell.classList.toggle('off', !on); bell.title = on ? 'Đang bật thông báo' : 'Bật thông báo bài mới'; bell.textContent = on ? '🔔' : '🔕'; }
  function refresh() { return curSub().then(function (s) { setBell(!!s && Notification.permission === 'granted'); }).catch(function () { setBell(false); }); }
  function panel() {
    if (!ov) { ov = document.createElement('div'); ov.className = 'tb-ov'; ov.setAttribute('role', 'dialog'); document.body.appendChild(ov); ov.addEventListener('click', onClick); }
    var t = topics(), iosNeedInstall = IOS && !STANDALONE;
    ov.innerHTML = '<div class="tb-box"><h3>🔔 Thông báo<span class="tb-st ' + (isOn ? 'on' : 'off') + '">' + (isOn ? 'ĐANG BẬT' : 'ĐANG TẮT') + '</span></h3>' +
      '<p>Nhận thông báo ngay trên điện thoại / máy tính khi có nội dung mới — kể cả khi không mở web.</p>' +
      '<label class="tb-row"><b>💌 Confession mới được đăng</b><input type="checkbox" data-tp="cfs"' + (t.indexOf('cfs') > -1 ? ' checked' : '') + '></label>' +
      '<label class="tb-row"><b>📸 Ảnh mới trên TGU Library</b><input type="checkbox" data-tp="tv"' + (t.indexOf('tv') > -1 ? ' checked' : '') + '></label>' +
      (iosNeedInstall ? '<div class="tb-note">📱 Trên iPhone/iPad: bấm <b>Chia sẻ ⎋</b> → <b>Thêm vào MH chính</b>, mở app TGU từ màn hình chính rồi bật thông báo ở đây (yêu cầu iOS 16.4 trở lên).</div>'
        : !OK ? '<div class="tb-note">Trình duyệt này chưa hỗ trợ thông báo. Hãy dùng Chrome, Edge, Firefox hoặc Safari mới.</div>'
        : (isOn ? '<button class="tb-go" data-tb="save">Lưu lựa chọn</button><button class="tb-go g" data-tb="test" style="margin-top:8px">Gửi thử 1 thông báo</button><button class="tb-go g" data-tb="off" style="margin-top:8px">Tắt thông báo</button>'
          : '<button class="tb-go" data-tb="on">🔔 Bật thông báo</button>')) +
      '<button class="tb-go g" data-tb="x" style="margin-top:8px">Đóng</button></div>';
    ov.classList.add('open');
  }
  function onClick(e) {
    if (e.target === ov) return ov.classList.remove('open');
    var cb = e.target.closest('[data-tp]');
    if (cb) { var t = []; ov.querySelectorAll('[data-tp]').forEach(function (x) { if (x.checked) t.push(x.dataset.tp); }); try { localStorage.setItem(TK, JSON.stringify(t)); } catch (er) {} return; }
    var b = e.target.closest('[data-tb]'); if (!b) return; var a = b.dataset.tb;
    if (a === 'x') return ov.classList.remove('open');
    b.disabled = true;
    var job = a === 'on' || a === 'save' ? enable().then(function () { pop({ title: '✅ Đã bật thông báo', body: 'Bạn sẽ nhận được thông báo khi có nội dung mới.', url: '' }); })
      : a === 'off' ? disable().then(function () { pop({ title: '🔕 Đã tắt thông báo', body: 'Bạn có thể bật lại bất cứ lúc nào bằng nút chuông.', url: '' }); })
      : reg().then(function (r) { return r.showNotification('🔔 Thông báo thử — TGU Confessions', { body: 'Nếu thấy dòng này thì thông báo đã hoạt động!', icon: '/icons/icon-192.png', badge: '/icons/favicon-48.png', tag: 'tb-test', data: { url: '/' } }); });
    job.then(refresh).then(function () { if (a !== 'test') ov.classList.remove('open'); else b.disabled = false; })
      .catch(function (er) { b.disabled = false; if (er.message === 'ios') panel(); else pop({ title: '⚠️ Chưa bật được thông báo', body: er.message, url: '' }); });
  }
  /* Thông báo hiện ngay trong trang khi web đang mở */
  function pop(n) {
    var el = document.createElement('div'); el.className = 'tb-pop';
    el.innerHTML = '<img src="/icons/icon-192.png" alt=""><div style="flex:1;min-width:0"><b></b><small></small></div><button class="x" aria-label="Đóng">✕</button>';
    el.querySelector('b').textContent = n.title; el.querySelector('small').textContent = n.body || '';
    document.body.appendChild(el); requestAnimationFrame(function () { el.classList.add('show'); });
    var gone = function () { el.classList.remove('show'); setTimeout(function () { el.remove(); }, 500); };
    el.onclick = function (e) { if (e.target.closest('.x')) return gone(); if (n.url) location.href = n.url; gone(); };
    setTimeout(gone, 7000);
  }
  if (OK) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.type === 'tgu-tb' && e.data.n) pop(e.data.n); });

  function mount() {
    var host = document.getElementById('tbHost');
    if (host) {
      bell = document.createElement('button'); bell.type = 'button'; bell.className = 'tb-bell off'; bell.setAttribute('aria-label', 'Thông báo');
      bell.onclick = panel; host.appendChild(bell); refresh();
    }
    // Mời bật thông báo (chỉ trang chính, 1 lần / 7 ngày, khi chưa quyết định)
    if (INVITE && OK && Notification.permission === 'default') {
      var k = 'tgu-tb-hoi', t = 0; try { t = +localStorage.getItem(k) || 0; } catch (e) {}
      if (Date.now() - t > 7 * 864e5) setTimeout(function () {
        if (isOn) return;
        var el = document.createElement('div'); el.className = 'tb-pop';
        el.innerHTML = '<img src="/icons/icon-192.png" alt=""><div style="flex:1;min-width:0"><b>🔔 Bật thông báo bài mới?</b><small>Biết ngay khi có confession mới hoặc ảnh mới về trường.</small></div><button class="x" aria-label="Để sau">✕</button>';
        document.body.appendChild(el); requestAnimationFrame(function () { el.classList.add('show'); });
        var gone = function () { try { localStorage.setItem(k, Date.now()); } catch (e) {} el.classList.remove('show'); setTimeout(function () { el.remove(); }, 500); };
        el.onclick = function (e) { gone(); if (!e.target.closest('.x')) panel(); };
        setTimeout(function () { if (document.body.contains(el)) gone(); }, 12000);
      }, 9000);
    }
    // nhờ máy chủ kiểm tra bài mới (máy chủ tự giới hạn 1 lần / phút)
    if (location.pathname === '/' || location.pathname === '/index.html') fetch('/api/push/kiemtra', { method: 'POST' }).catch(function () {});
  }
  window.tguThongBao = { open: function () { panel(); }, check: function () { fetch('/api/push/kiemtra', { method: 'POST' }).catch(function () {}); } };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', mount) : mount();
})();
