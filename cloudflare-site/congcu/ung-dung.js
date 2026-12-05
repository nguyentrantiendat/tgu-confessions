/* Ứng dụng "TGU Công cụ": cài riêng về MÁY TÍNH (Windows / macOS / Linux) — PWA, phạm vi /congcu/. Điện thoại không được mời cài.
   App luôn tải nội dung + dữ liệu từ web (network-first), web cập nhật là app cập nhật.
   Mở app → bắt buộc đăng nhập tài khoản đã đăng ký (xử lý trong tai-khoan.js). */
(function () {
  var ua = navigator.userAgent;
  var APP = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || /[?&]app=1/.test(location.search);
  var OS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : /Mac/.test(navigator.platform || ua) ? 'mac' : /Win/.test(navigator.platform || ua) ? 'win' : 'other';
  var BROWSER = /Edg\//.test(ua) ? 'edge' : /CriOS|Chrome\//.test(ua) ? 'chrome' : /Firefox|FxiOS/.test(ua) ? 'firefox' : /Safari/.test(ua) ? 'safari' : 'other';
  var MOBILE = OS === 'ios' || OS === 'android' || /Mobi|Android|iPhone|iPad/.test(ua);
  window.CC_APP = APP;
  if (APP) document.documentElement.classList.add('is-ccapp');

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(function (reg) {
    document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () {}); });
  }).catch(function () {});

  var BIP = null, installed = false;
  try { installed = localStorage.getItem('ccInstalled') === '1'; } catch (e) {}
  if (APP) try { localStorage.setItem('ccInstalled', '1'); } catch (e) {}
  if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(function (a) { if (a && a.some(function (x) { return /congcu/.test(x.url || x.id || ''); })) installed = true; paintCta(); }).catch(function () {});
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); BIP = e; installed = false; paintCta(); });
  addEventListener('appinstalled', function () {
    installed = true; BIP = null; try { localStorage.setItem('ccInstalled', '1'); } catch (e) {}
    paintCta(); show('done');
  });
  function toast(m) { var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast.k); toast.k = setTimeout(function () { t.classList.remove('show'); }, 3200); }
  addEventListener('offline', function () { toast('📡 Mất kết nối mạng — Công cụ cần Internet để hoạt động'); });
  addEventListener('online', function () { toast('✅ Đã kết nối lại'); });

  var css = document.createElement('style');
  css.textContent = [
    '.dl-cta{display:inline-flex;align-items:center;gap:10px;margin-top:18px;padding:10px 18px 10px 10px;border-radius:16px;border:1px solid var(--line2);background:var(--card);font-weight:800;font-size:14.5px;transition:.2s;cursor:pointer;color:var(--ink)}',
    '.dl-cta:hover{border-color:var(--brand);transform:translateY(-2px)}.dl-cta img{width:36px;height:36px;border-radius:10px}.dl-cta small{display:block;font-weight:600;color:var(--muted);font-size:12px;text-align:left}',
    'html.is-ccapp .dl-cta{display:none}',
    '.dl-ov{position:fixed;inset:0;z-index:260;background:rgba(5,3,12,.65);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:16px}',
    '.dl-ov.open{display:flex}',
    '.dl{position:relative;width:100%;max-width:560px;max-height:calc(100dvh - 32px);overflow:auto;background:var(--card);border:1px solid var(--line2);border-radius:26px;animation:tku .3s cubic-bezier(.22,1,.36,1)}',
    '.dl-hd{position:relative;overflow:hidden;padding:24px 22px 20px;color:#fff;background:linear-gradient(135deg,#6d28d9,#db2777 55%,#0ea5e9)}',
    '.dl-hd::after{content:"";position:absolute;right:-70px;top:-90px;width:240px;height:240px;border-radius:50%;background:rgba(255,255,255,.13)}',
    '.dl-hd .r{position:relative;z-index:1;display:flex;gap:14px;align-items:center}.dl-hd img{width:68px;height:68px;border-radius:18px;box-shadow:0 12px 30px -10px rgba(0,0,0,.5)}',
    '.dl-hd h3{margin:0;font-size:22px;letter-spacing:-.02em}.dl-hd p{margin:2px 0 0;opacity:.9;font-size:13.5px}',
    '.dl-x{position:absolute;right:12px;top:12px;z-index:2;width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.2);color:#fff;font-size:15px}',
    '.dl-bd{padding:18px 20px 22px}',
    '.dl-fe{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px}.dl-fe div{display:flex;gap:8px;align-items:flex-start;font-size:13.5px;padding:10px;border-radius:12px;background:var(--soft)}',
    '.dl-fe b{display:block;font-size:13.5px}.dl-fe small{color:var(--muted);font-size:12px}',
    '.dl-go{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;border:0;border-radius:16px;padding:15px;font-weight:900;font-size:16px;color:#fff;background:linear-gradient(120deg,var(--brand),var(--brand2));box-shadow:0 16px 34px -14px var(--brand)}',
    '.dl-os{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:16px 0 10px}.dl-os button{border:1px solid var(--line2);background:var(--bg2);border-radius:12px;padding:9px 4px;font-weight:800;font-size:12.5px;color:var(--muted)}',
    '.dl-os button.on{border-color:var(--brand);color:var(--ink);background:color-mix(in srgb,var(--brand) 14%,var(--bg2))}',
    '.dl-st{margin:0;padding:0;list-style:none;counter-reset:s}.dl-st li{counter-increment:s;position:relative;padding:8px 0 8px 40px;font-size:14px;border-bottom:1px dashed var(--line)}.dl-st li:last-child{border-bottom:0}',
    '.dl-st li::before{content:counter(s);position:absolute;left:0;top:7px;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:900;font-size:13px;color:#fff;background:linear-gradient(135deg,var(--brand),var(--brand2))}',
    '.dl-st kbd{font:700 12px system-ui;border:1px solid var(--line2);border-bottom-width:2px;border-radius:6px;padding:1px 6px;background:var(--soft)}',
    '.dl-lock{display:flex;gap:10px;align-items:center;margin-top:14px;padding:12px;border-radius:14px;border:1px solid color-mix(in srgb,#f59e0b 40%,transparent);background:color-mix(in srgb,#f59e0b 10%,transparent);font-size:13.5px}',
    '.dl-lock button{margin-left:auto;flex:none;border:0;border-radius:10px;padding:8px 12px;font-weight:800;color:#fff;background:linear-gradient(120deg,var(--brand),var(--brand2))}',
    '.dl-ok{text-align:center;padding:10px 0}.dl-ok b{display:block;font-size:46px}',
    '@media (max-width:520px){.dl-fe{grid-template-columns:1fr}.dl-os{grid-template-columns:repeat(2,1fr)}}'
  ].join('\n');
  document.head.appendChild(css);

  var OSN = { win: '🪟 Windows', mac: '🍎 macOS', other: '🐧 Linux' };
  var tab = OS === 'mac' ? 'mac' : OS === 'win' ? 'win' : MOBILE ? 'win' : 'other';
  function steps(o) {
    if (o === 'win') return '<li>Mở trang này bằng <b>Microsoft Edge</b> hoặc <b>Google Chrome</b>.</li><li>Bấm nút <b>“Tải và cài đặt”</b> ở trên, hoặc biểu tượng <b>⊕ Cài đặt</b> ở cuối thanh địa chỉ.</li><li>Chọn <b>Cài đặt</b>. App có biểu tượng trên <b>Desktop</b>, <b>Start</b> và ghim được vào <b>Taskbar</b>.</li><li>Mở app → <b>đăng nhập</b> tài khoản đã đăng ký.</li>';
    if (o === 'mac') return '<li><b>Chrome / Edge:</b> bấm <b>“Tải và cài đặt”</b> hoặc biểu tượng <b>⊕</b> cuối thanh địa chỉ → <b>Cài đặt</b>.</li><li><b>Safari (macOS 14+):</b> menu <b>Tệp</b> → <b>Thêm vào Dock…</b></li><li>App nằm trong <b>Launchpad / Ứng dụng</b> và trên <b>Dock</b>.</li><li>Mở app → <b>đăng nhập</b> tài khoản đã đăng ký.</li>';
    return '<li>Mở trang này bằng <b>Google Chrome</b> hoặc <b>Chromium / Edge</b>.</li><li>Bấm <b>“Tải và cài đặt”</b> hoặc biểu tượng <b>⊕</b> cuối thanh địa chỉ → <b>Cài đặt</b>.</li><li>App có trong menu ứng dụng của máy.</li><li>Mở app → <b>đăng nhập</b> tài khoản đã đăng ký.</li>';
  }
  var ov = document.createElement('div'); ov.className = 'dl-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Tải phần mềm Công cụ');
  function logged() { return !!(window.CCTK && window.CCTK.user()); }
  function show(state) {
    var head = '<div class="dl-hd"><button class="dl-x" type="button" data-dl="x" aria-label="Đóng">✕</button><div class="r"><img src="/congcu/icons/icon-192.png" alt=""><div><h3>TGU Công cụ</h3><p>Phần mềm cho máy tính Windows · macOS · Linux</p></div></div></div>';
    var body;
    if (MOBILE && state !== 'done') body = '<div class="dl-ok"><b>💻</b><h3 style="margin:6px 0">Phần mềm chỉ dành cho máy tính</h3><p style="color:var(--muted);margin:0 0 16px">Hãy mở trang này trên <b>máy tính Windows hoặc Mac</b> để tải về. Trên điện thoại, bạn vẫn dùng Công cụ ngay tại trang web này.</p>' +
      '<button class="dl-go" type="button" data-dl="copy">🔗 Chép link để mở trên máy tính</button></div>';
    else if (state === 'done') body = '<div class="dl-ok"><b>🎉</b><h3 style="margin:6px 0">Đã cài xong!</h3><p style="color:var(--muted);margin:0 0 16px">Mở <b>TGU Công cụ</b> từ Desktop / Start / Dock, rồi <b>đăng nhập</b> để dùng.</p><button class="dl-go" type="button" data-dl="x">Đã hiểu</button></div>';
    else if (state === 'have') body = '<div class="dl-ok"><b>✅</b><h3 style="margin:6px 0">Máy này đã có TGU Công cụ</h3><p style="color:var(--muted);margin:0 0 16px">Mở app từ Desktop / Start / Dock. Nếu đã gỡ app, bấm cài lại bên dưới.</p><button class="dl-go" type="button" data-dl="go">⤓ Cài lại</button></div>';
    else {
      body = '<div class="dl-fe">' +
        '<div><span>🖥️</span><span><b>Cửa sổ riêng</b><small>Có biểu tượng trên máy như phần mềm thường</small></span></div>' +
        '<div><span>🔄</span><span><b>Tự cập nhật</b><small>Web có gì mới, app có ngay — không cài lại</small></span></div>' +
        '<div><span>🔐</span><span><b>Đăng nhập tài khoản</b><small>Dùng tài khoản, điểm, lịch sử trên web</small></span></div>' +
        '<div><span>⚡</span><span><b>Nhẹ & nhanh</b><small>Chỉ vài MB, mở là dùng</small></span></div></div>' +
        '<button class="dl-go" type="button" data-dl="go">⤓ Tải và cài đặt</button>' +
        '<div class="dl-os">' + Object.keys(OSN).map(function (k) { return '<button type="button" data-os="' + k + '" class="' + (k === tab ? 'on' : '') + '">' + OSN[k] + '</button>'; }).join('') + '</div>' +
        '<ol class="dl-st">' + steps(tab) + '</ol>' +
        (logged() ? '<div class="dl-lock"><span>✅</span><span>Bạn đã có tài khoản — mở app và đăng nhập bằng tài khoản này.</span></div>'
          : '<div class="dl-lock"><span>🔐</span><span>App <b>bắt buộc đăng nhập</b> tài khoản đã đăng ký. Chưa có tài khoản?</span><button type="button" data-dl="reg">Đăng ký</button></div>');
    }
    ov.innerHTML = '<div class="dl">' + head + '<div class="dl-bd">' + body + '</div></div>';
    ov.classList.add('open');
  }
  function hide() { ov.classList.remove('open'); }
  function install() {
    if (BIP) {
      var e = BIP; BIP = null;
      e.prompt(); e.userChoice.then(function (c) { if (c.outcome === 'accepted') { installed = true; show('done'); } else show(); }).catch(function () {});
      return;
    }
    // Trình duyệt không cho bấm cài tự động → hiện hướng dẫn theo máy
    var st = ov.querySelector('.dl-st'); if (st) { st.scrollIntoView({ behavior: 'smooth', block: 'center' }); st.animate && st.animate([{ background: 'color-mix(in srgb,var(--brand) 18%,transparent)' }, { background: 'transparent' }], { duration: 1400 }); }
    else { show(); }
    if (BROWSER === 'firefox') toast('Firefox trên máy tính chưa hỗ trợ cài app — hãy mở bằng Chrome hoặc Edge');
  }
  ov.addEventListener('click', function (e) {
    var b = e.target.closest('[data-dl],[data-os]');
    if (e.target === ov) return hide(); if (!b) return;
    if (b.hasAttribute('data-os')) { tab = b.getAttribute('data-os'); show(); return; }
    var a = b.getAttribute('data-dl');
    if (a === 'copy') { var u = location.origin + '/congcu/?tai=1'; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { toast('Đã chép link: ' + u); }, function () { prompt('Chép link này và mở trên máy tính:', u); }); return; }
    if (a === 'x') hide(); else if (a === 'go') install(); else if (a === 'reg') { hide(); if (window.CCTK) window.CCTK.register(); }
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('open')) hide(); });

  window.ccInstall = function () { if (APP) return toast('✅ Bạn đang dùng phần mềm TGU Công cụ'); show(installed && !BIP ? 'have' : undefined); };
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-cc-install]'); if (a) { e.preventDefault(); window.ccInstall(); } });

  function paintCta() {
    var c = document.getElementById('dlCta'); if (!c) return;
    c.querySelector('small').textContent = installed && !BIP ? 'Đã cài trên máy này · bấm để xem' : 'Windows · macOS · Linux';
  }
  function boot() {
    document.body.appendChild(ov);
    var host = document.querySelector('.hero-in');
    if (host && !APP && !MOBILE) {
      var c = document.createElement('button'); c.type = 'button'; c.id = 'dlCta'; c.className = 'dl-cta'; c.setAttribute('data-cc-install', '');
      c.innerHTML = '<img src="/congcu/icons/icon-192.png" alt=""><span>💻 Tải phần mềm cho máy tính<small>Windows · macOS · Linux</small></span>';
      var stats = document.getElementById('stats'); host.insertBefore(c, stats ? stats.nextSibling : null);
      paintCta();
    }
    if (APP) {
      var back = document.querySelector('.top .back'); if (back) { back.target = '_blank'; back.rel = 'noopener'; }
      var lg = document.querySelector('.top .logo'); if (lg) lg.href = '/congcu/?app=1';
    }
    if (/[?&]tai=1/.test(location.search) && !APP) window.ccInstall();
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
