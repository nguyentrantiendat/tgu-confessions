/* Chọn chủ đề giao diện (chế độ sáng/tối + màu nhấn) cho toàn web. Lưu trên máy người dùng. */
(function () {
  var MK = 'cfs-theme', AK = 'cfs-accent', SK = 'cfs-skin', root = document.documentElement;
  /* ---- Giao diện (skin) nạp từ /themes/registry.json — có thể thêm CSS/JS/3D riêng ---- */
  var PAGE = ({ '/': 'home', '/index.html': 'home' })[location.pathname] || location.pathname.replace(/^\/|\.html$/g, '').split('/')[0] || 'home';
  var ME = document.currentScript, NOBTN = !!(ME && ME.hasAttribute('data-nobtn')) || window.top !== window;
  root.setAttribute('data-page', PAGE);
  var REG = { default: 'default', themes: [{ id: 'default', name: 'Mặc định', icon: '✨', desc: 'Giao diện gốc', preview: 'linear-gradient(135deg,#a78bfa,#f472b6)' }] };
  var curSkin = null, unmount = null;
  function loadScript(u) { return new Promise(function (ok, no) { var x = document.createElement('script'); x.src = u; x.onload = ok; x.onerror = no; document.head.appendChild(x); }); }
  function skinId() { var id = localStorage.getItem(SK) || REG.default || 'default'; return REG.themes.some(function (t) { return t.id === id && !t.hidden; }) ? id : 'default'; }
  function applySkin() {
    var id = skinId(); if (id === curSkin) return; curSkin = id;
    if (unmount) { try { unmount(); } catch (e) {} unmount = null; }
    var old = document.getElementById('cfsSkinCss'); if (old) old.remove();
    root.setAttribute('data-skin', id);
    var t = REG.themes.filter(function (x) { return x.id === id; })[0] || {};
    if (t.css) { var l = document.createElement('link'); l.id = 'cfsSkinCss'; l.rel = 'stylesheet'; l.href = t.css; document.head.appendChild(l); }
    if (t.js) loadScript(t.js).then(function () {
      var m = window.CFS_THEMES && window.CFS_THEMES[id];
      if (m && m.mount && curSkin === id) { var go = function () { unmount = m.mount({ page: PAGE, loadScript: loadScript }) || null; }; document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go(); }
    }).catch(function () {});
  }
  root.setAttribute('data-skin', localStorage.getItem(SK) || 'default');
  fetch('/themes/registry.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.themes && j.themes.length) REG = j; applySkin(); }).catch(applySkin);
  var ACC = {
    def: { n: 'Mặc định', a: '', b: '' },
    blue: { n: 'Xanh biển', a: '#3b82f6', b: '#06b6d4' },
    green: { n: 'Xanh lá', a: '#10b981', b: '#84cc16' },
    orange: { n: 'Cam nắng', a: '#f97316', b: '#f59e0b' },
    red: { n: 'Hồng đỏ', a: '#e11d48', b: '#f472b6' },
    indigo: { n: 'Chàm', a: '#6366f1', b: '#0ea5e9' },
    mono: { n: 'Trầm', a: '#64748b', b: '#94a3b8' }
  };
  var hasNativeMode = root.hasAttribute('data-theme'); // trang chủ có sẵn sáng/tối
  var ownModes = root.hasAttribute('data-modes'); // trang tự viết đủ màu sáng + tối theo data-kvmode → không chèn biến màu chung
  var MODE_VARS = {
    dark: '--bg:#0f0b18;--bg2:#140f20;--card:#1a1326;--card2:#231a33;--ink:#f3eefb;--text:#f3eefb;--muted:#a99bbd;--mut:#a99bbd;--line:rgba(255,255,255,.1);--line2:rgba(255,255,255,.16);--soft:rgba(255,255,255,.06);color-scheme:dark',
    light: '--bg:#f6f7fb;--bg2:#eef1f7;--card:#ffffff;--card2:#f3f4f8;--ink:#0f172a;--text:#0f172a;--muted:#586174;--mut:#586174;--line:#e2e8f0;--line2:#cbd5e1;--soft:#eef2ff;color-scheme:light'
  };
  var st = document.createElement('style'); st.id = 'cfsThemeVars'; document.head.appendChild(st);
  function accVars(k) {
    var c = ACC[k]; if (!c || !c.a) return '';
    var g = 'linear-gradient(120deg,' + c.a + ',' + c.b + ')';
    return ['--violet:' + c.a, '--pink:' + c.b, '--rose:' + c.b, '--cyan:' + c.b, '--grad-accent:' + g, '--grad-text:' + g, '--link:' + c.a,
      '--purple:' + c.a, '--grad:' + g, '--pri:' + c.a, '--pri2:' + c.b, '--acc:' + c.b, '--brand:' + c.a, '--brand2:' + c.b,
      '--sun:' + c.a, '--sun2:' + c.b, '--pur:' + c.a, '--me:linear-gradient(135deg,' + c.a + ',' + c.b + ')', '--ring:' + c.a + '55'].join(';');
  }
  function apply() {
    var mode = localStorage.getItem(MK) || 'auto', acc = localStorage.getItem(AK) || 'def', css = '';
    if (hasNativeMode) {
      var eff = mode === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : mode;
      root.setAttribute('data-theme', eff);
    } else if (!ownModes && mode !== 'auto' && MODE_VARS[mode]) css += ':root{' + MODE_VARS[mode] + '}';
    root.setAttribute('data-kvmode', mode === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : mode);
    var av = accVars(acc); if (av) css += ':root,[data-theme]{' + av + '}';
    st.textContent = css;
    var b = document.getElementById('cfsThemeBtn') || document.getElementById('cfsThemeHdr'); if (b) b.title = 'Chủ đề: ' + ACC[acc].n;
  }
  apply();
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', function () { if ((localStorage.getItem(MK) || 'auto') === 'auto') apply(); });
  addEventListener('storage', function (e) { if (e.key === MK || e.key === AK) apply(); if (e.key === SK) applySkin(); });

  function ui() {
    if (NOBTN) return;
    var s = document.createElement('style');
    s.textContent = '#cfsThemeBtn{position:fixed;left:14px;bottom:calc(72px + env(safe-area-inset-bottom));z-index:99990;width:44px;height:44px;border-radius:50%;border:1px solid rgba(167,139,250,.45);background:rgba(28,20,40,.9);color:#fff;font-size:20px;box-shadow:0 6px 20px rgba(0,0,0,.35);cursor:pointer;backdrop-filter:blur(8px)}' +
      'html.is-app #cfsThemeBtn{bottom:calc(124px + env(safe-area-inset-bottom))}' +
      'html[data-kp] #cfsThemeBtn{top:calc(72px + env(safe-area-inset-top));right:18px;left:auto;bottom:auto;background:rgba(10,12,16,.7);border-color:rgba(223,231,224,.28)}' +
      '#cfsThemeP{position:fixed;left:12px;bottom:calc(124px + env(safe-area-inset-bottom));z-index:99991;width:min(300px,calc(100vw - 24px));background:#1c1428;color:#f3eefb;border:1px solid rgba(167,139,250,.35);border-radius:18px;padding:14px;box-shadow:0 18px 50px rgba(0,0,0,.5);font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;display:none}' +
      'html.is-app #cfsThemeP{bottom:calc(176px + env(safe-area-inset-bottom))}#cfsThemeP.open{display:block}' +
      '#cfsThemeP h4{margin:0 0 10px;font-size:15px}#cfsThemeP small{display:block;color:#a99bbd;margin:10px 0 6px;font-weight:700}' +
      '#cfsThemeP .md{display:flex;gap:6px}#cfsThemeP .md button{flex:1;border:1px solid rgba(255,255,255,.14);background:transparent;color:inherit;border-radius:12px;padding:8px 4px;font:700 13px inherit;cursor:pointer}' +
      '#cfsThemeP .md button.on,#cfsThemeP .sw button.on{outline:2px solid #fff;outline-offset:2px}' +
      '#cfsThemeP .sw{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}#cfsThemeP .sw button{border:0;background:none;color:inherit;cursor:pointer;font:600 11px inherit;display:flex;flex-direction:column;align-items:center;gap:4px;padding:0;border-radius:12px}' +
      '#cfsThemeP .sk{display:flex;flex-direction:column;gap:6px;max-height:190px;overflow:auto}#cfsThemeP .sk button{display:flex;gap:10px;align-items:center;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:inherit;border-radius:14px;padding:8px;text-align:left;cursor:pointer;font:inherit}' +
      '#cfsThemeP .sk button.on{border-color:#a78bfa;background:rgba(167,139,250,.15)}#cfsThemeP .sk i{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;font-style:normal;flex:none}#cfsThemeP .sk b{display:block;font-size:13.5px}#cfsThemeP .sk em{font-style:normal;font-size:11.5px;color:#a99bbd}' +
      '#cfsThemeP .soon{font-size:12px;color:#a99bbd;text-align:center;padding:4px;border:1px dashed rgba(255,255,255,.15);border-radius:12px}' +
      '#cfsThemeP .sw i{width:38px;height:38px;border-radius:50%;display:block;box-shadow:inset 0 0 0 2px rgba(255,255,255,.15)}';
    document.head.appendChild(s);
    var p = document.createElement('div'); p.id = 'cfsThemeP'; p.setAttribute('role', 'dialog');
    var host = document.getElementById('themeToggle'), b;
    if (host) { /* Trang có nút sáng/tối trên thanh đầu → thay bằng nút 🎨 ngay tại chỗ đó */
      b = host.cloneNode(false); b.removeAttribute('id'); b.id = 'cfsThemeHdr'; b.type = 'button';
      b.setAttribute('aria-label', 'Chủ đề giao diện'); b.innerHTML = '<span style="font-size:18px;line-height:1;display:grid;place-items:center;width:100%;height:100%">🎨</span>';
      host.parentNode.insertBefore(b, host); host.hidden = true; host.style.display = 'none'; p.classList.add('top');
    } else { b = document.createElement('button'); b.id = 'cfsThemeBtn'; b.type = 'button'; b.setAttribute('aria-label', 'Chọn chủ đề giao diện'); b.textContent = '🎨'; document.body.appendChild(b); }
    if (root.hasAttribute('data-kp')) p.classList.add('top'); // trang Khám phá: nút nằm trên cùng, bảng mở xuống dưới
    document.body.appendChild(p);
    function placeTop() { if (!p.classList.contains('top')) return; var r = b.getBoundingClientRect(); p.style.top = (r.bottom + 10) + 'px'; p.style.bottom = 'auto'; p.style.right = 'auto'; p.style.left = Math.max(12, Math.min(r.right - p.offsetWidth, innerWidth - p.offsetWidth - 12)) + 'px'; }
    function render() {
      var mode = localStorage.getItem(MK) || 'auto', acc = localStorage.getItem(AK) || 'def';
      var sk = skinId(), list = REG.themes.filter(function (t) { return !t.hidden; });
      p.innerHTML = '<h4>🎨 Chủ đề giao diện</h4><small>Giao diện</small><div class="sk">' +
        list.map(function (t) { return '<button data-s="' + t.id + '" class="' + (sk === t.id ? 'on' : '') + '"><i style="background:' + (t.preview || '#333') + '">' + (t.icon || '') + '</i><span><b>' + t.name + '</b><em>' + (t.desc || '') + '</em></span></button>'; }).join('') +
        (list.length < 2 ? '<div class="soon">Sắp có thêm giao diện mới & 3D ✨</div>' : '') +
        '</div><small>Chế độ</small><div class="md">' +
        [['dark', '🌙 Tối'], ['light', '☀️ Sáng'], ['auto', '🖥 Theo máy']].map(function (m) { return '<button data-m="' + m[0] + '" class="' + (mode === m[0] ? 'on' : '') + '">' + m[1] + '</button>'; }).join('') +
        '</div><small>Màu nhấn</small><div class="sw">' +
        Object.keys(ACC).map(function (k) { var c = ACC[k], bg = c.a ? 'linear-gradient(135deg,' + c.a + ',' + c.b + ')' : 'linear-gradient(135deg,#a78bfa,#f472b6)'; return '<button data-a="' + k + '" class="' + (acc === k ? 'on' : '') + '"><i style="background:' + bg + '"></i>' + c.n + '</button>'; }).join('') +
        '</div>';
      p.querySelectorAll('[data-s]').forEach(function (x) { x.onclick = function () { localStorage.setItem(SK, x.dataset.s); applySkin(); render(); }; });
      p.querySelectorAll('[data-m]').forEach(function (x) { x.onclick = function () { localStorage.setItem(MK, x.dataset.m); apply(); render(); }; });
      p.querySelectorAll('[data-a]').forEach(function (x) { x.onclick = function () { localStorage.setItem(AK, x.dataset.a); apply(); render(); }; });
    }
    b.onclick = function (e) { e.stopPropagation(); render(); p.classList.toggle('open'); placeTop(); };
    document.addEventListener('click', function (e) { if (!p.contains(e.target) && !b.contains(e.target)) p.classList.remove('open'); });
    apply();
  }
  if (document.body) ui(); else document.addEventListener('DOMContentLoaded', ui);
})();

/* Bộ icon SVG dùng chung cho cả web (thay emoji ở giao diện) */
(function () { if (document.querySelector('script[src^="/icons.js"]')) return; var s = document.createElement('script'); s.src = '/icons.js'; s.defer = true; (document.head || document.documentElement).appendChild(s); })();
/* Máy tính màn rộng: giãn các khung nội dung chính ra hai bên cho khỏi trống (khung 1000–1300px → tối đa 1600px) */
(function () {
  function wide() {
    if (innerWidth < 1280) return;
    var W = 'min(1600px, 94vw)';
    document.querySelectorAll('body *').forEach(function (e) {
      if (e.closest('.dlg,.ov,.sheet,dialog,[role=dialog],.tk-full,.tk-ov,.menu,svg,#board,.board-wrap')) return;
      var mw = getComputedStyle(e).maxWidth, n = parseFloat(mw);
      if (/px$/.test(mw) && n >= 1000 && n <= 1320 && !e.dataset.wide) { e.dataset.wide = '1'; e.style.maxWidth = W; }
    });
    var f = document.querySelector('#gui-cfs .container.narrow'); if (f) f.style.maxWidth = 'min(1100px, 94vw)';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(wide, 60); }); else setTimeout(wide, 60);
  addEventListener('resize', function () { clearTimeout(wide.t); wide.t = setTimeout(wide, 200); });
})();

/* Đếm lượt vào trang (chỉ cộng dồn theo ngày, không lưu IP) — hiện trong Quản trị › Thống kê của Owner */
(function () {
  try {
    var path = location.pathname; if (/^\/admin/.test(path)) return;
    var day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), k = 'hit:' + day + ':' + path, u = 0;
    try { if (!localStorage.getItem(k)) { u = 1; localStorage.setItem(k, 1); } } catch (e) {}
    var body = JSON.stringify({ p: path, u: u });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/hit', new Blob([body], { type: 'application/json' }));
    else fetch('/api/hit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body, keepalive: true });
  } catch (e) {}
})();
