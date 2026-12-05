/* ĐẢO TGU — trang chủ là một game mạng xã hội 3D kiểu Play Together (three.js / WebGL).
   - Đảo pastel low-poly: quảng trường có đài phun nước, đường lát, cây, hoa, bãi cát, biển, cầu câu cá.
   - Nhân vật chibi đầu to, có mèo đi theo. Cần gạt (điện thoại) hoặc WASD; Shift chạy, Space nhảy.
   - Nút Hành động đổi theo chỗ đứng: Vào (toà nhà), Xem (bảng tin), Ngồi (ghế), Câu cá (cầu cảng), Chào (dân làng), Nói chuyện (robot AI).
   - Mỗi toà nhà là một chức năng thật của web. Dân làng thỉnh thoảng kể confession mới nhất trong bong bóng.
   - Cảm xúc (vẫy tay, nhảy, thả tim, khóc), chat hiện bong bóng trên đầu, xu & đá quý, quà điểm danh, nhiệm vụ ngày,
     ngày / đêm theo giờ thật. Tiến trình chỉ lưu trên máy (localStorage), không gửi đi đâu.
   - "Trang thường" thu đảo lại để dùng web như cũ. Máy yếu / không có WebGL → bản nhẹ dạng thẻ. */
window.CFS_THEMES = window.CFS_THEMES || {};
window.CFS_THEMES['play-island'] = {
  mount: function (ctx) {
    var off = ctx.page === 'home' ? piHome() : null;
    return function () { try { off && off(); } catch (e) {} };
  }
};

/* ang: hướng tính từ tâm đảo, 0° = bắc (-z), theo chiều kim đồng hồ; d: khoảng cách tâm toà */
var PI_ZONES = [
  { id: 'cfs', name: 'Bưu điện Confession', icon: '💌', col: 0xffa9c6, roof: 0xe8628c, ang: -45, d: 19, w: 7.5, dp: 6, h: 4.2, chimney: true,
    links: [['Gửi confession', '#gui-cfs'], ['Đọc bảng tin', '#feed'], ['Nội quy', '#noi-quy']] },
  { id: 'truong', name: 'Trường TGU', icon: '🏫', col: 0xffe3a0, roof: 0xe86a5e, ang: 0, d: 20, w: 10, dp: 7, h: 5, tower: true,
    links: [['Thông tin trường', '/truong'], ['Tính điểm học phần', '/diem']] },
  { id: 'shop', name: 'Tiệm tạp hoá', icon: '🛒', col: 0xb2f0d2, roof: 0x3fb48a, ang: 45, d: 19, w: 7, dp: 6, h: 4, awning: 0x3fb48a, links: [['Vào tiệm', '/shop']] },
  { id: 'cho', name: 'Chợ đồ cũ', icon: '🧺', ang: 90, d: 19, market: true, links: [['Vào chợ', '/cho']] },
  { id: 'vieclam', name: 'Văn phòng Việc làm', icon: '💼', col: 0xb9d3ff, roof: 0x4f7fe0, ang: 135, d: 19, w: 7.5, dp: 6, h: 7, office: true, links: [['Xem việc làm', '/vieclam']] },
  { id: 'chat', name: 'Cà phê TGU Chat', icon: '☕', col: 0xe2cfff, roof: 0x8d62de, ang: -135, d: 19, w: 7, dp: 6, h: 4, awning: 0x8d62de, links: [['Mở TGU Chat', '/app/']] },
  { id: 'giaidau', name: 'Sân vận động', icon: '🏆', ang: -90, d: 22, stadium: true, links: [['Xem giải đấu', '/giaidau']] }
];
var PI_FISH = [
  ['Cá rô phi', 10, 0.3], ['Cá lóc', 15, 0.22], ['Cá chép', 18, 0.17], ['Cá basa', 22, 0.12], ['Chiếc dép lào', 1, 0.05],
  ['Cá hề', 35, 0.08], ['Cá ngừ đại dương', 60, 0.04], ['Cá voi con', 150, 0.012]
];
var PI_QUESTS = [['read', 'Đọc 1 confession ở Bảng tin', 30], ['fish', 'Câu được 1 con cá', 30], ['wave', 'Vẫy tay chào 1 bạn trên đảo', 20], ['incense', 'Thắp một nén hương ở Đảo Chùa', 20]];
/* quẻ xăm vui cho sinh viên — chỉ để thư giãn */
var PI_XAM = [['Thượng thượng', 'Học đâu chắc đó, thi đâu đậu đó. Cứ bình tĩnh mà làm.'], ['Thượng', 'Có quý nhân giúp trong việc nhóm. Mạnh dạn hỏi bạn bè nhé.'],
  ['Trung bình', 'Việc chưa thành ngay, nhưng kiên trì mỗi ngày sẽ tới đích.'], ['Thượng', 'Tình cảm đang nảy mầm. Nói thật lòng, đừng ngại.'],
  ['Trung', 'Tiền bạc nên tiết kiệm. Bớt trà sữa một tuần là khác ngay.'], ['Thượng thượng', 'Bình an cả tuần. Ngủ đủ giấc thì mọi việc thuận.'],
  ['Hạ chuyển Thượng', 'Khó trước dễ sau. Nộp bài sớm một ngày, lộc tự tới.'], ['Trung', 'Có chuyện buồn thì kể ra, viết một confession cho nhẹ lòng.'],
  ['Thượng', 'Sức khoẻ tốt. Đi bộ nhiều, uống đủ nước.'], ['Trung bình', 'Đừng vội quyết. Hỏi ý người thân trước khi chọn.']];
var PI_MONK = ['A Di Đà Phật 🙏 Chúc con bình an.', 'Đi nhẹ, nói khẽ, lòng sẽ an.', 'Thắp nén hương rồi thong thả dạo vườn nhé.', 'Thi cử cứ bình tâm, con sẽ làm tốt.', 'Quét lá sân chùa cũng là tu đó con.'];
var PI_REPLIES = ['Hihi chào bạn 👋', 'Đi câu cá không? 🎣', 'Hôm nay trời đẹp ghê!', 'Bạn gửi confession chưa?', 'Bảng tin có bài mới đó 👀', 'Mình đói quá 🍜', 'Ủa bạn học khoa nào?'];

function piHex(n) { return '#' + n.toString(16).padStart(6, '0'); }
function piEsc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function piGo(href) {
  if (href === 'ai:') { var b = document.getElementById('tguai-btn'); if (b) b.click(); return; }
  if (href.charAt(0) === '#') { var t = document.querySelector(href); if (t) t.scrollIntoView({ behavior: 'smooth' }); return; }
  location.href = href;
}
function piFeed(n) {
  var out = [];
  document.querySelectorAll('#feedGrid > .cfs').forEach(function (a) {
    if (out.length >= n) return;
    var no = (a.querySelector('.cfs-no') || {}).textContent || '', body = (a.querySelector('.cfs-body') || {}).textContent || '';
    if (no) out.push({ id: a.id, no: no.trim(), body: body.trim().replace(/\s+/g, ' ') });
  });
  return out;
}
function piFlash(id) {
  var t = id && document.getElementById(id);
  if (!t) { piGo('#feed'); return; }
  t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.classList.add('pi-flash');
  setTimeout(function () { t.classList.remove('pi-flash'); }, 1800);
}
function piLiteWhy() {
  try { if (localStorage.getItem('pi-lite') === '1') return 'Bạn đang dùng bản nhẹ.'; } catch (e) {}
  var c = navigator.connection; if (c && c.saveData) return 'Đang bật tiết kiệm dữ liệu nên dùng bản nhẹ.';
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return 'Máy ít RAM nên dùng bản nhẹ.';
  try { var cv = document.createElement('canvas'); if (!(window.WebGLRenderingContext && (cv.getContext('webgl2') || cv.getContext('webgl')))) return 'Trình duyệt không hỗ trợ WebGL.'; } catch (e) { return 'Không bật được WebGL.'; }
  return '';
}
function piSS(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; }
function piToday() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }

function piHome() {
  var main = document.getElementById('main') || document.querySelector('main');
  var hero = document.querySelector('.hero');
  if (!main || !hero) return null;
  var why = piLiteWhy();
  return why ? piLite(main, hero, why) : piWorld();
}

/* ---------------- bản nhẹ ---------------- */
function piLite(main, hero, why) {
  var sec = document.createElement('section'); sec.className = 'pi-lite';
  sec.innerHTML = '<div class="pi-lite-head"><small>ĐẢO TGU · bản nhẹ</small><h2>Chào mừng tới đảo!</h2><p>' + piEsc(why) + '</p></div><div class="pi-lite-grid">' +
    PI_ZONES.map(function (z) {
      return '<div class="pi-lite-card"><b>' + z.icon + ' ' + piEsc(z.name) + '</b>' + z.links.map(function (l) { return '<a href="' + (l[1] === 'ai:' ? '#' : l[1]) + '" data-href="' + l[1] + '">' + piEsc(l[0]) + '</a>'; }).join('') + '</div>';
    }).join('') + '</div><button type="button" class="pi-lite-3d">Bật bản 3D</button>';
  main.insertBefore(sec, hero);
  sec.querySelectorAll('a[data-href]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); piGo(a.dataset.href); }; });
  sec.querySelector('.pi-lite-3d').onclick = function () { try { localStorage.setItem('pi-lite', '0'); } catch (e) {} location.reload(); };
  return function () { sec.remove(); };
}

/* ---------------- dữ liệu chơi (chỉ trên máy) ---------------- */
function piLoad() {
  var s = null; try { s = JSON.parse(localStorage.getItem('pi-save') || 'null'); } catch (e) {}
  s = s || {}; s.coins = s.coins || 0; s.gems = s.gems || 0; s.xp = s.xp || 0; s.fish = s.fish || {}; s.name = s.name || 'Sinh viên TGU'; s.merit = s.merit || 0; s.wishes = s.wishes || [];
  if (!s.q || s.q.d !== piToday()) s.q = { d: piToday(), done: [] };
  return s;
}

/* =====================================================================
   THẾ GIỚI 3D
   ===================================================================== */
function piWorld() {
  var alive = true, cleanup = [], api = {};
  var touch = matchMedia('(pointer: coarse)').matches, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement, S = piLoad();
  function save() { try { localStorage.setItem('pi-save', JSON.stringify(S)); } catch (e) {} }

  var w = document.createElement('div'); w.className = 'pi'; w.setAttribute('role', 'region'); w.setAttribute('aria-label', 'Đảo TGU — thế giới 3D của TGU Confessions');
  w.innerHTML =
    '<div class="pi-stage"></div>' +
    '<div class="pi-bubbles"></div>' +
    '<div class="pi-top">' +
      '<div class="pi-me"><div class="pi-ava">🙂</div><div><b class="pi-name"></b><span class="pi-lv"></span><span class="pi-xp"><i></i></span></div></div>' +
      '<div class="pi-money"><span class="pi-pill" title="Xu"><i class="pi-c"></i> <b class="pi-coins">0</b></span><span class="pi-pill gem" title="Đá quý">💎 <b class="pi-gems">0</b></span><span class="pi-pill merit" title="Công đức">🪷 <b class="pi-merit">0</b></span>' +
        '<button type="button" class="pi-ibtn" data-a="map" title="Bản đồ (M)">🗺️</button><button type="button" class="pi-ibtn" data-a="menu" title="Menu">☰</button></div>' +
    '</div>' +
    '<div class="pi-quests"><button type="button" class="pi-qh">📜 Nhiệm vụ hôm nay <span></span></button><ul></ul></div>' +
    '<div class="pi-menu"><label>Tên nhân vật<input maxlength="18" class="pi-nm"></label>' +
      '<button type="button" data-a="page">📄 Trang thường (thu đảo lại)</button><button type="button" data-a="lite">🪶 Bản nhẹ cho máy yếu</button>' +
      '<p>' + (touch ? 'Cần gạt để đi · kéo màn hình để xoay' : 'WASD đi · Shift chạy · Space nhảy · E hành động · 1–4 cảm xúc · Enter chat · M bản đồ') + '</p></div>' +
    '<div class="pi-mapbox"><div class="pi-mapcard"><h3>🗺️ Đi tới đâu?</h3><div class="pi-places">' +
      PI_ZONES.map(function (z) { return '<button type="button" data-z="' + z.id + '"><span>' + z.icon + '</span>' + piEsc(z.name) + '</button>'; }).join('') +
      '<button type="button" data-z="board"><span>📋</span>Bảng tin confession</button><button type="button" data-z="pier"><span>🎣</span>Cầu câu cá</button><button type="button" data-z="ai"><span>🤖</span>Robot Trợ lý AI</button><button type="button" data-z="temple" class="wide"><span>🛕</span>Đảo Chùa · qua cầu đỏ</button>' +
    '</div><button type="button" class="pi-x" data-a="mapclose">Đóng</button></div></div>' +
    (touch ? '<div class="pi-joy" aria-hidden="true"><i></i></div>' : '') +
    '<div class="pi-right">' +
      '<button type="button" class="pi-rb pi-emo" title="Cảm xúc (1–4)">😊</button>' +
      '<button type="button" class="pi-rb pi-chatb" title="Chat (Enter)">💬</button>' +
      '<button type="button" class="pi-rb pi-jump" title="Nhảy (Space)">⤴<small>Nhảy</small></button>' +
      '<button type="button" class="pi-act" disabled><span class="ic">✋</span><span class="lb">Hành động</span>' + (touch ? '' : '<kbd>E</kbd>') + '</button>' +
    '</div>' +
    '<div class="pi-emotes"><button type="button" data-e="wave">👋<small>Vẫy tay</small></button><button type="button" data-e="dance">💃<small>Nhảy múa</small></button><button type="button" data-e="heart">❤️<small>Thả tim</small></button><button type="button" data-e="cry">😭<small>Khóc</small></button></div>' +
    '<form class="pi-chat"><input maxlength="80" placeholder="Nói gì đó… (chỉ hiện trên máy bạn)" aria-label="Chat"><button>Gửi</button></form>' +
    '<div class="pi-zen"><b>🧘 00:00</b><span>📿 0/108</span><small>Bấm nút để lần hạt · di chuyển để đứng dậy</small></div>' +
    '<div class="pi-panel" role="dialog" aria-label="Hành động"></div>' +
    '<div class="pi-toasts" aria-live="polite"></div>' +
    '<div class="pi-fade"></div>' +
    '<div class="pi-loading"><i>🏝️</i><b>Đang ra đảo…</b><span><s></s></span></div>';
  document.body.appendChild(w);
  var back = document.createElement('button'); back.type = 'button'; back.className = 'pi-back'; back.innerHTML = '🏝️ Về Đảo TGU';
  document.body.appendChild(back);
  var $ = function (s) { return w.querySelector(s); };
  var stage = $('.pi-stage'), panel = $('.pi-panel'), actBtn = $('.pi-act'), bubblesEl = $('.pi-bubbles'), loading = $('.pi-loading');

  /* ---- HUD ---- */
  function lvOf(xp) { return 1 + Math.floor(Math.sqrt(xp / 40)); }
  function hud() {
    $('.pi-coins').textContent = S.coins; $('.pi-gems').textContent = S.gems; $('.pi-merit').textContent = S.merit; w.classList.toggle('has-merit', S.merit > 0); $('.pi-name').textContent = S.name;
    var lv = lvOf(S.xp), a = 40 * (lv - 1) * (lv - 1), b = 40 * lv * lv;
    $('.pi-lv').textContent = 'Lv.' + lv; $('.pi-xp i').style.width = Math.round((S.xp - a) / (b - a) * 100) + '%';
    var done = S.q.done.length; $('.pi-qh span').textContent = done + '/' + PI_QUESTS.length;
    $('.pi-quests ul').innerHTML = PI_QUESTS.map(function (q) { var ok = S.q.done.indexOf(q[0]) >= 0; return '<li class="' + (ok ? 'ok' : '') + '"><i>' + (ok ? '✔' : '○') + '</i>' + piEsc(q[1]) + '<em>+' + q[2] + '<i class="pi-c"></i></em></li>'; }).join('');
  }
  function toast(html, kind) {
    var t = document.createElement('div'); t.className = 'pi-toast ' + (kind || ''); t.innerHTML = html; $('.pi-toasts').appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 2600); setTimeout(function () { t.remove(); }, 3100);
  }
  function earn(c, g, why) {
    var lv0 = lvOf(S.xp); S.coins += c; S.gems += g || 0; S.xp += c; save(); hud();
    var pill = $('.pi-coins').parentNode; pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump');
    if (lvOf(S.xp) > lv0) setTimeout(function () { toast('🎉 Lên cấp <b>Lv.' + lvOf(S.xp) + '</b>!', 'big'); }, 600);
  }
  function quest(id) {
    if (S.q.done.indexOf(id) >= 0) return;
    var q = PI_QUESTS.filter(function (x) { return x[0] === id; })[0]; if (!q) return;
    S.q.done.push(id); earn(q[2], 0); toast('📜 Xong nhiệm vụ: <b>' + piEsc(q[1]) + '</b> +' + q[2] + '<i class="pi-c"></i>', 'good');
    if (S.q.done.length === PI_QUESTS.length) setTimeout(function () { earn(0, 1); toast('🌟 Hoàn thành mọi nhiệm vụ hôm nay! +1💎', 'big'); }, 900);
  }
  hud();
  $('.pi-qh').onclick = function () { $('.pi-quests').classList.toggle('closed'); };
  /* điện thoại xoay ngang: màn thấp nên thu gọn bảng nhiệm vụ */
  var landMQ = matchMedia('(orientation: landscape) and (max-height: 540px)');
  if (touch || landMQ.matches) $('.pi-quests').classList.add('closed');
  var onLand = function () { if (landMQ.matches) $('.pi-quests').classList.add('closed'); };
  if (landMQ.addEventListener) { landMQ.addEventListener('change', onLand); cleanup.push(function () { landMQ.removeEventListener('change', onLand); }); }
  var nm = $('.pi-nm'); nm.value = S.name;
  nm.onchange = function () { S.name = nm.value.trim().slice(0, 18) || 'Sinh viên TGU'; save(); hud(); };
  nm.addEventListener('keydown', function (e) { e.stopPropagation(); });

  /* ---- mở / thu đảo ---- */
  var open = false;
  function setOpen(v, remember) {
    open = v; w.classList.toggle('on', v); back.classList.toggle('on', !v); root.classList.toggle('pi-open', v);
    if (remember) piSS('pi-world', v ? null : 'off');
    if (v) { if (api.resume) api.resume(); } else { closeAll(); if (api.pause) api.pause(); }
  }
  setOpen(!location.hash && piSS('pi-world') !== 'off', false);
  back.onclick = function () { scrollTo(0, 0); setOpen(true, true); };
  function closeAll() { panel.classList.remove('open'); panelOn = null; w.classList.remove('menu-on', 'map-on', 'emo-on', 'chat-on'); }
  w.addEventListener('click', function (e) {
    var a = e.target.closest('[data-a]'); if (!a) return;
    var k = a.dataset.a;
    if (k === 'menu') { var on = !w.classList.contains('menu-on'); closeAll(); w.classList.toggle('menu-on', on); }
    if (k === 'map') { closeAll(); w.classList.add('map-on'); }
    if (k === 'mapclose') w.classList.remove('map-on');
    if (k === 'page') setOpen(false, true);
    if (k === 'lite') { try { localStorage.setItem('pi-lite', '1'); } catch (er) {} location.reload(); }
  });
  $('.pi-mapbox').addEventListener('click', function (e) { if (e.target === e.currentTarget) w.classList.remove('map-on'); });

  /* ---- bảng hành động ---- */
  var panelOn = null;
  function closePanel() { panel.classList.remove('open'); panelOn = null; }
  function showPanel(html, tag) {
    panelOn = tag || true; panel.innerHTML = '<button type="button" class="pi-x2" aria-label="Đóng">✕</button>' + html; panel.classList.add('open');
    panel.querySelector('.pi-x2').onclick = closePanel;
    var f = panel.querySelector('.go'); if (f && !touch) f.focus({ preventScroll: true });
  }
  function zonePanel(z) {
    showPanel('<div class="pi-ph"><span>' + z.icon + '</span><div><small>Bạn đang đứng trước</small><h3>' + piEsc(z.name) + '</h3></div></div>' +
      z.links.map(function (l, i) { return '<button type="button" class="go" data-i="' + i + '">' + piEsc(l[0]) + '<i>›</i></button>'; }).join(''), z);
    panel.querySelectorAll('.go').forEach(function (b) { b.onclick = function () { enter(z, z.links[+b.dataset.i][1]); }; });
  }
  function enter(z, href) {
    if (api.savePos) api.savePos();
    if (href.charAt(0) === '#' || href === 'ai:') { setOpen(false, false); setTimeout(function () { piGo(href); }, 60); return; }
    $('.pi-fade').classList.add('on'); setTimeout(function () { location.href = href; }, reduce ? 60 : 520);
  }
  var onShow = function () { $('.pi-fade').classList.remove('on'); };
  addEventListener('pageshow', onShow); cleanup.push(function () { removeEventListener('pageshow', onShow); });

  /* ---- quà điểm danh ---- */
  function dailyGift() {
    if (S.daily === piToday()) return;
    showPanel('<div class="pi-gift"><div class="pi-gift-ic">🎁</div><h3>Quà điểm danh hôm nay</h3><p>Chào ' + piEsc(S.name) + '! Ra đảo mỗi ngày để nhận quà nhé.</p>' +
      '<div class="pi-gift-row"><span><i class="pi-c"></i> <b>+50</b></span><span>💎 <b>+1</b></span></div><button type="button" class="go big">Nhận quà</button></div>', 'gift');
    panel.querySelector('.go').onclick = function () { S.daily = piToday(); earn(50, 1); closePanel(); toast('🎁 Đã nhận <b>50<i class="pi-c"></i> + 1💎</b>', 'good'); };
  }

  /* ---- tải three.js ---- */
  var ESM = 'https://esm.sh/three@0.170.0';
  var extP = new Promise(function (ok) { if (window.PI_TEMPLE_EXT) return ok(); var sc = document.createElement('script'); sc.src = '/themes/play-island/temple.js?v=4'; sc.onload = sc.onerror = function () { ok(); }; document.head.appendChild(sc); });
  Promise.all([import(ESM), extP,
    document.fonts && document.fonts.load ? Promise.all([document.fonts.load('800 40px "Baloo 2"'), document.fonts.load('800 30px "Nunito"')]).catch(function () {}) : null
  ]).then(function (m) { if (alive) build(m[0]); })
    .catch(function () {
      if (!alive) return;
      loading.innerHTML = '<b>Không tải được thư viện 3D.</b><button type="button">Dùng bản nhẹ</button>';
      loading.querySelector('button').onclick = function () { try { localStorage.setItem('pi-lite', '1'); } catch (e) {} location.reload(); };
    });

  function build(THREE) {
    var mobile = innerWidth < 720 || touch, disposables = [];
    function keep(x) { disposables.push(x); return x; }
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { loading.innerHTML = '<b>Không bật được WebGL.</b>'; return; }
    var PR = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
    renderer.setPixelRatio(PR); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
    var SHADOW = !mobile;
    if (SHADOW) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
    stage.appendChild(renderer.domElement);
    var el = renderer.domElement;

    var scene = new THREE.Scene();
    var SKY = new THREE.Color(0xa6dcff);
    scene.background = SKY.clone(); scene.fog = new THREE.Fog(0xbfe6ff, 55, 140);
    var camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
    var hemi = new THREE.HemisphereLight(0xffffff, 0x9bd48a, 1.35); scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.position.set(18, 30, 12); scene.add(sun); scene.add(sun.target);
    if (SHADOW) {
      sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); var sc = sun.shadow.camera;
      sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 90; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    }

    /* ---- tiện ích ---- */
    var rnd = (function (s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })(11);
    function pick(a) { return a[(rnd() * a.length) | 0]; }
    function cnv(a, b) { var c = document.createElement('canvas'); c.width = a; c.height = b; return c; }
    function tex(c, rep) { var t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
    var MATS = {};
    function mat(c, o) {
      o = o || {}; var key = c + '|' + (o.r || '') + (o.e || '') + (o.flat ? 'f' : '');
      if (!o.uniq && MATS[key]) return MATS[key];
      var m = keep(new THREE.MeshStandardMaterial({ color: c, roughness: o.r != null ? o.r : 0.85, metalness: 0, flatShading: !!o.flat }));
      if (o.e) { m.emissive.set(o.e); m.emissiveIntensity = o.ei || 1; }
      if (!o.uniq) MATS[key] = m; return m;
    }
    var G = {
      box: keep(new THREE.BoxGeometry(1, 1, 1)), sph: keep(new THREE.SphereGeometry(1, 20, 14)), cyl: keep(new THREE.CylinderGeometry(1, 1, 1, 20)),
      plane: keep(new THREE.PlaneGeometry(1, 1)), disc: keep(new THREE.CircleGeometry(1, 40)), cone: keep(new THREE.ConeGeometry(1, 1, 20)),
      ico: keep(new THREE.IcosahedronGeometry(1, 0)), cap: keep(new THREE.CapsuleGeometry(1, 1, 6, 12))
    };
    function mesh(g, m, x, y, z, sx, sy, sz, parent, shadow) {
      var o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0);
      if (sx != null) o.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
      if (SHADOW && shadow !== false) { o.castShadow = true; o.receiveShadow = true; }
      (parent || scene).add(o); return o;
    }
    function polar(a, d) { return [Math.sin(a) * d, -Math.cos(a) * d]; }
    var D2R = Math.PI / 180;
    var obstacles = [], colliders = [], interact = [], nightMats = [];
    function obb(x, z, rot, hw, hd) { obstacles.push({ t: 'b', x: x, z: z, c: Math.cos(rot), s: Math.sin(rot), hw: hw, hd: hd }); }
    function circ(x, z, r) { obstacles.push({ t: 'c', x: x, z: z, r: r }); }

    /* nhãn bảng hiệu trắng bo tròn */
    function signTex(text, icon, col) {
      var fs = 64, c0 = cnv(8, 8).getContext('2d'); c0.font = '800 ' + fs + 'px "Baloo 2", "Nunito", sans-serif';
      var label = (icon ? icon + ' ' : '') + text, tw = c0.measureText(label).width;
      var c = cnv(Math.ceil(tw + 70), 110), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.strokeStyle = col; x.lineWidth = 8; x.beginPath(); if (x.roundRect) x.roundRect(6, 6, c.width - 12, 98, 49); else x.rect(6, 6, c.width - 12, 98); x.fill(); x.stroke();
      x.font = '800 ' + fs + 'px "Baloo 2", "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#3a2f6b'; x.fillText(label, c.width / 2, 60);
      return c;
    }
    function sign(text, icon, col, height) {
      var c = signTex(text, icon, col), m = keep(new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, toneMapped: false }));
      var p = new THREE.Mesh(G.plane, m); p.scale.set(height * c.width / c.height, height, 1); return p;
    }

    /* ---------------- đảo, biển ---------------- */
    var grassC = cnv(256, 256), gx = grassC.getContext('2d'); gx.fillStyle = '#8fd67a'; gx.fillRect(0, 0, 256, 256);
    for (var gi = 0; gi < 900; gi++) { gx.fillStyle = pick(['#86cf72', '#9add85', '#7fc96c', '#a2e28c']); gx.fillRect(rnd() * 256, rnd() * 256, 3 + rnd() * 5, 3 + rnd() * 5); }
    var grassT = tex(grassC, true); grassT.repeat.set(14, 14);
    var grassM = mat(0xffffff, { uniq: true }); grassM.map = grassT;
    var island = mesh(keep(new THREE.CylinderGeometry(30, 30.6, 1.2, 64)), grassM, 0, -0.6, 0, null, null, null, null, false); island.receiveShadow = SHADOW;
    var sand = mesh(keep(new THREE.CylinderGeometry(33.5, 35, 1.4, 64)), mat(0xf6e1a8), 0, -0.76, 0, null, null, null, null, false); sand.receiveShadow = SHADOW;
    var waterM = keep(new THREE.MeshStandardMaterial({ color: 0x5fc8ec, roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.93 }));
    var water = mesh(G.plane, waterM, 0, -0.42, 0, 600, 600, 1, null, false); water.rotation.x = -Math.PI / 2;
    var foamM = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
    var foam = mesh(keep(new THREE.RingGeometry(33.6, 34.6, 80)), foamM, 0, -0.38, 0, null, null, null, null, false); foam.rotation.x = -Math.PI / 2;
    /* đảo nhỏ xa xa */
    [[60, -40, 7], [-70, -20, 9], [-40, 70, 6], [75, 45, 5]].forEach(function (q) {
      mesh(keep(new THREE.CylinderGeometry(q[2], q[2] + 1.5, 1.6, 24)), mat(0xf6e1a8), q[0], -0.6, q[1], null, null, null, null, false);
      mesh(G.ico, mat(0x6cc36a, { flat: true }), q[0], 1.4, q[1], q[2] * 0.6, q[2] * 0.45, q[2] * 0.6, null, false);
    });

    /* quảng trường + đường lát */
    var tileC = cnv(128, 128), tx = tileC.getContext('2d'); tx.fillStyle = '#f7e9d7'; tx.fillRect(0, 0, 128, 128);
    tx.fillStyle = '#efdcc4'; for (var a = 0; a < 4; a++) for (var b = 0; b < 4; b++) if ((a + b) % 2) tx.fillRect(a * 32, b * 32, 32, 32);
    tx.strokeStyle = '#e2cbb0'; tx.lineWidth = 2; for (var k = 0; k <= 4; k++) { tx.beginPath(); tx.moveTo(k * 32, 0); tx.lineTo(k * 32, 128); tx.moveTo(0, k * 32); tx.lineTo(128, k * 32); tx.stroke(); }
    var plazaT = tex(tileC, true); plazaT.repeat.set(7, 7);
    var plazaM = mat(0xffffff, { uniq: true }); plazaM.map = plazaT;
    var plaza = mesh(keep(new THREE.CircleGeometry(9.2, 48)), plazaM, 0, 0.02, 0, null, null, null, null, false); plaza.rotation.x = -Math.PI / 2; plaza.receiveShadow = SHADOW;
    var rim = mesh(keep(new THREE.RingGeometry(9.2, 9.6, 48)), mat(0xe8c9a6), 0, 0.03, 0, null, null, null, null, false); rim.rotation.x = -Math.PI / 2;
    var pathM = mat(0xf2dfc4);
    /* Đảo Chùa: nằm ngoài khơi theo hướng 157.5°, nối với đảo chính bằng cầu gỗ đỏ */
    var TA = 157.5 * D2R, TDIR = [Math.sin(TA), -Math.cos(TA)], TR = 17, TC = [TDIR[0] * 66.5, TDIR[1] * 66.5];
    function onBridgeT(x, z, pad) { var al = x * TDIR[0] + z * TDIR[1], pp = Math.abs(-x * TDIR[1] + z * TDIR[0]); return al > 29.5 && al < 50.5 && pp < 1.3 - (pad || 0); }
    function onTempleT(x, z, pad) { return Math.hypot(x - TC[0], z - TC[1]) < TR - 0.7 - (pad || 0); }
    function TLoc(x, z) { var c = Math.cos(-TA), s = Math.sin(-TA), dx = x - TC[0], dz = z - TC[1]; return [dx * c - dz * s, dx * s + dz * c]; }   /* thế giới → toạ độ trong đảo chùa */
    function TL(lx, lz) { var c = Math.cos(-TA), s = Math.sin(-TA); return [TC[0] + lx * c + lz * s, TC[1] - lx * s + lz * c]; }   /* toạ độ trong đảo chùa → thế giới (+z hướng về cầu) */
    var PATH_ANGS = [0, 45, 90, 135, 157.5, 180, -135, -90, -45];
    PATH_ANGS.forEach(function (deg) {
      var aa = deg * D2R, len = deg === 180 || deg === 157.5 ? 22 : 9, mid = 9 + len / 2, p = polar(aa, mid);
      var o = mesh(G.box, pathM, p[0], 0.015, p[1], 2.8, 0.03, len, null, false); o.rotation.y = -aa; o.receiveShadow = SHADOW;
    });

    /* đài phun nước */
    (function fountain() {
      var stone = mat(0xd9dff0), wt = keep(new THREE.MeshStandardMaterial({ color: 0x7fd8ff, roughness: 0.1, transparent: true, opacity: 0.85, emissive: 0x2a9ccc, emissiveIntensity: 0.25 }));
      mesh(keep(new THREE.CylinderGeometry(2.6, 2.8, 0.7, 32)), stone, 0, 0.35, 0);
      mesh(keep(new THREE.CylinderGeometry(2.35, 2.35, 0.1, 32)), wt, 0, 0.66, 0, null, null, null, null, false);
      mesh(G.cyl, stone, 0, 1.2, 0, 0.35, 1.4, 0.35);
      mesh(keep(new THREE.CylinderGeometry(1.1, 0.6, 0.35, 24)), stone, 0, 1.95, 0);
      mesh(keep(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 24)), wt, 0, 2.1, 0, null, null, null, null, false);
      var jet = mesh(keep(new THREE.SphereGeometry(0.35, 14, 10)), wt, 0, 2.5, 0, null, null, null, null, false);
      var drops = new THREE.InstancedMesh(G.sph, wt, 24); scene.add(drops); api.drops = drops; api.jet = jet;
      circ(0, 0, 3.1);
    })();

    /* ghế đá + đèn quảng trường */
    var lampM = keep(new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffd88a, emissiveIntensity: 0.2, roughness: 0.4 })); nightMats.push([lampM, 0.15, 2.2]);
    var benches = [];
    [22.5, 112.5, -67.5, -157.5].forEach(function (deg) {
      var aa = deg * D2R, p = polar(aa, 6.4), g = new THREE.Group(); g.position.set(p[0], 0, p[1]); g.rotation.y = -aa; scene.add(g);
      var wood = mat(0xc98a5a), leg = mat(0x6d6a80);
      mesh(G.box, wood, 0, 0.45, 0, 1.9, 0.1, 0.55, g); mesh(G.box, wood, 0, 0.85, -0.27, 1.9, 0.5, 0.08, g);
      mesh(G.box, leg, -0.8, 0.22, 0, 0.1, 0.45, 0.5, g); mesh(G.box, leg, 0.8, 0.22, 0, 0.1, 0.45, 0.5, g);
      obb(p[0], p[1], -aa, 1.0, 0.38);
      var sp = polar(aa, 6.3);
      benches.push({ x: sp[0], z: sp[1], h: Math.atan2(-p[0], -p[1]) });
    });
    benches.forEach(function (b) { interact.push({ kind: 'bench', x: b.x, z: b.z, r: 1.5, label: 'Ngồi', icon: '🪑', b: b }); });
    [0, 45, 90, 180, -135, -90, -45].forEach(function (deg) {   /* bỏ cột đèn ở 157.5° vì là lối ra Đảo Chùa */
      var p = polar((deg + 22.5) * D2R, 9.0);
      mesh(G.cyl, mat(0x5d5f7a), p[0], 1.4, p[1], 0.07, 2.8, 0.07);
      mesh(G.sph, lampM, p[0], 2.95, p[1], 0.26, 0.26, 0.26);
      circ(p[0], p[1], 0.25);
    });

    /* bảng tin confession */
    var boardTexC = cnv(512, 360), boardTex = tex(boardTexC);
    function drawBoard() {
      var x = boardTexC.getContext('2d'), list = piFeed(3);
      x.fillStyle = '#fff8ec'; x.fillRect(0, 0, 512, 360); x.fillStyle = '#ff8fb8'; x.fillRect(0, 0, 512, 64);
      x.font = '800 38px "Baloo 2", sans-serif'; x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText('📋 BẢNG TIN', 22, 34);
      x.font = '700 22px "Nunito", sans-serif';
      (list.length ? list : [{ no: '#TGU', body: 'Chưa có bài nào. Ghé Bưu điện Confession để gửi bài đầu tiên nhé!' }]).forEach(function (c, i) {
        var y = 84 + i * 92; x.fillStyle = ['#fff1a8', '#c9f3ff', '#ffd6e6'][i]; x.save(); x.translate(22 + i * 6, y); x.rotate((i - 1) * 0.015);
        x.fillRect(0, 0, 462, 82); x.fillStyle = '#e8628c'; x.fillText(c.no, 12, 22); x.fillStyle = '#3a2f6b';
        var t = c.body.length > 46 ? c.body.slice(0, 44) + '…' : c.body; x.font = '600 20px "Nunito", sans-serif'; x.fillText(t, 12, 56); x.font = '700 22px "Nunito", sans-serif'; x.restore();
      });
      boardTex.needsUpdate = true;
    }
    (function board() {
      var g = new THREE.Group(); g.position.set(0, 0, -7.2); scene.add(g);
      var wood = mat(0xa86f45);
      mesh(G.box, wood, -1.55, 1.2, 0, 0.16, 2.4, 0.16, g); mesh(G.box, wood, 1.55, 1.2, 0, 0.16, 2.4, 0.16, g);
      mesh(G.box, wood, 0, 1.75, -0.06, 3.3, 2.3, 0.12, g);
      var bm = keep(new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.9 }));
      mesh(G.plane, bm, 0, 1.75, 0.01, 3.1, 2.18, 1, g, false);
      var roof = mesh(G.box, mat(0xe8628c), 0, 3.05, 0, 3.6, 0.16, 0.7, g); roof.rotation.x = 0.15;
      g.rotation.y = 0; obb(0, -7.2, 0, 1.75, 0.25);
      interact.push({ kind: 'board', x: 0, z: -6.1, r: 2.2, label: 'Xem', icon: '📋' });
    })();
    drawBoard();

    /* ---------------- toà nhà ---------------- */
    var doorLights = [];
    function winTex(col) {
      var c = cnv(64, 64), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); x.fillStyle = col; x.fillRect(6, 6, 52, 52);
      x.fillStyle = '#fff'; x.fillRect(29, 6, 6, 52); x.fillRect(6, 29, 52, 6); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(10, 10, 14, 6); return tex(c);
    }
    var winT = winTex('#9fd8ff'), winM = keep(new THREE.MeshStandardMaterial({ map: winT, roughness: 0.3, emissive: 0xffd27a, emissiveMap: winT, emissiveIntensity: 0 }));
    nightMats.push([winM, 0, 1.2]);
    function roofGeo(w, h, d) {
      var s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(0, h); s.lineTo(w / 2, 0); s.lineTo(-w / 2, 0);
      var g = keep(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false })); g.translate(0, 0, -d / 2); return g;
    }
    PI_ZONES.forEach(function (z) {
      var aa = z.ang * D2R, c = polar(aa, z.d), rot = -aa;
      var g = new THREE.Group(); g.position.set(c[0], 0, c[1]); g.rotation.y = rot; scene.add(g);
      var hc = z.col != null ? piHex(z.roof) : '#ff8a3d', doorDist;
      if (z.market) {
        var tents = [[-3.2, 0.5, 0xff8fb8], [0, -1.2, 0xffd166], [3.2, 0.5, 0x8fd8ff]];
        tents.forEach(function (t) {
          var tg = new THREE.Group(); tg.position.set(t[0], 0, t[1]); g.add(tg);
          var sc = cnv(64, 8), sx = sc.getContext('2d'); for (var i = 0; i < 8; i++) { sx.fillStyle = i % 2 ? '#fff' : piHex(t[2]); sx.fillRect(i * 8, 0, 8, 8); }
          var tm = mat(0xffffff, { uniq: true }); tm.map = tex(sc, true); tm.map.repeat.set(2, 1);
          var tent = mesh(keep(new THREE.ConeGeometry(1.9, 1.4, 8)), tm, 0, 2.6, 0, null, null, null, tg); tent.rotation.y = Math.PI / 8;
          [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].forEach(function (p) { mesh(G.cyl, mat(0xffffff), p[0], 0.95, p[1], 0.06, 1.9, 0.06, tg); });
          mesh(G.box, mat(0xc98a5a), 0, 0.5, 0.6, 2.4, 0.9, 0.8, tg);
          for (var q = 0; q < 5; q++) mesh(pick([G.sph, G.box]), mat(pick([0xff6b6b, 0x6bcBff, 0xffd166, 0x9b7bff, 0x7be08a])), -0.9 + q * 0.45, 1.1, 0.6, 0.18, 0.18, 0.18, tg);
          var wp = new THREE.Vector3(t[0], 0, t[1]).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
          obb(c[0] + wp.x, c[1] + wp.z, rot, 1.4, 1.1);
        });
        var s = sign('Chợ đồ cũ', '🧺', '#ff8a3d', 0.9); s.position.set(0, 4.1, 2.6); g.add(s);
        mesh(G.box, mat(0xc98a5a), -3.6, 2, 3, 0.18, 4, 0.18, g); mesh(G.box, mat(0xc98a5a), 3.6, 2, 3, 0.18, 4, 0.18, g);
        doorDist = z.d - 4.6;
      } else if (z.stadium) {
        var prof = [[4.6, 0], [6.6, 0], [6.9, 2.6], [6.6, 3.2], [6.1, 3.2], [5, 0.9], [4.6, 0.4]].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
        mesh(keep(new THREE.LatheGeometry(prof, 40)), mat(0xf4f1ff, { flat: true }), 0, 0, 0, null, null, null, g);
        mesh(keep(new THREE.TorusGeometry(6.75, 0.14, 8, 48)), mat(0xff8fb8), 0, 3.25, 0, null, null, null, g).rotation.x = Math.PI / 2;
        var f = mesh(keep(new THREE.CircleGeometry(4.7, 32)), mat(0x6fd36a), 0, 0.12, 0, null, null, null, g, false); f.rotation.x = -Math.PI / 2;
        mesh(G.box, mat(0xffffff), 0, 0.14, 0, 0.08, 0.02, 7, g, false);
        for (var fl = 0; fl < 6; fl++) {
          var fa = fl / 6 * Math.PI * 2, fx = Math.sin(fa) * 6.9, fz = Math.cos(fa) * 6.9;
          mesh(G.cyl, mat(0xffffff), fx, 4.3, fz, 0.05, 2.4, 0.05, g);
          var flag = mesh(G.box, mat(pick([0xff6b8a, 0xffd166, 0x6bcbff, 0x9b7bff]), { uniq: true }), fx + 0.35, 5.2, fz, 0.7, 0.45, 0.02, g); flag.userData.ph = fa; (api.flags = api.flags || []).push(flag);
        }
        mesh(G.box, mat(0xffd166), 0, 1.7, 6.8, 3.4, 3.4, 0.6, g);
        mesh(G.box, mat(0x5a4a8a), 0, 1.2, 7.11, 1.8, 2.4, 0.04, g, false);
        var s2 = sign('Sân vận động', '🏆', '#ffb02e', 0.9); s2.position.set(0, 4.1, 7.2); g.add(s2);
        circ(c[0], c[1], 7.2);
        colliders.push(new THREE.Box3(new THREE.Vector3(c[0] - 7, 0, c[1] - 7), new THREE.Vector3(c[0] + 7, 3.4, c[1] + 7)));
        doorDist = z.d - 8.2;
      } else {
        var wall = mat(z.col, { uniq: true }), roofM = mat(z.roof, { flat: true });
        mesh(G.box, wall, 0, z.h / 2, 0, z.w, z.h, z.dp, g);
        mesh(G.box, mat(0xffffff), 0, 0.15, 0, z.w + 0.3, 0.3, z.dp + 0.3, g);
        if (z.office) {
          mesh(G.box, roofM, 0, z.h + 0.2, 0, z.w + 0.4, 0.4, z.dp + 0.4, g);
          for (var r = 0; r < 3; r++) for (var cc = 0; cc < 4; cc++) if (!(r === 0 && (cc === 1 || cc === 2))) mesh(G.plane, winM, -2.6 + cc * 1.75, 1.6 + r * 1.9, z.dp / 2 + 0.01, 1.1, 1.2, 1, g, false);
        } else {
          mesh(roofGeo(z.w + 1, z.h * 0.55 + 0.8, z.dp + 1), roofM, 0, z.h, 0, null, null, null, g);
          [-1, 1].forEach(function (sx) { mesh(G.plane, winM, sx * (z.w / 2 - 1.5), z.h * 0.55, z.dp / 2 + 0.01, 1.3, 1.3, 1, g, false); });
          if (z.chimney) mesh(G.box, mat(0xd87a6a), z.w / 4, z.h + 1.6, -0.8, 0.7, 1.6, 0.7, g);
        }
        if (z.tower) {
          mesh(G.box, wall, 0, z.h + 2.2, -0.5, 2.4, 3.6, 2.4, g);
          mesh(keep(new THREE.ConeGeometry(1.9, 1.8, 4)), roofM, 0, z.h + 4.9, -0.5, null, null, null, g).rotation.y = Math.PI / 4;
          var cl = cnv(128, 128), cx = cl.getContext('2d'); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(64, 64, 60, 0, 7); cx.fill(); cx.strokeStyle = '#3a2f6b'; cx.lineWidth = 6; cx.stroke();
          for (var hh = 0; hh < 12; hh++) { var an = hh / 12 * Math.PI * 2; cx.fillStyle = '#3a2f6b'; cx.fillRect(64 + Math.sin(an) * 48 - 3, 64 - Math.cos(an) * 48 - 3, 6, 6); }
          mesh(G.plane, keep(new THREE.MeshBasicMaterial({ map: tex(cl), transparent: true })), 0, z.h + 2.4, 0.71, 1.7, 1.7, 1, g, false);
          var hand = new THREE.Group(); hand.position.set(0, z.h + 2.4, 0.74); g.add(hand); mesh(G.box, mat(0x3a2f6b), 0, 0.3, 0, 0.07, 0.6, 0.02, hand, false); api.clock = hand;
        }
        if (z.awning) {
          var ac = cnv(64, 8), ax = ac.getContext('2d'); for (var i = 0; i < 8; i++) { ax.fillStyle = i % 2 ? '#fff' : piHex(z.awning); ax.fillRect(i * 8, 0, 8, 8); }
          var am = mat(0xffffff, { uniq: true }); am.map = tex(ac, true); am.map.repeat.set(z.w / 1.4, 1);
          var aw = mesh(G.box, am, 0, 2.9, z.dp / 2 + 0.7, z.w * 0.9, 0.08, 1.5, g); aw.rotation.x = 0.35;
        }
        /* cửa + bảng hiệu */
        mesh(G.box, mat(0xffffff), 0, 1.25, z.dp / 2 + 0.03, 1.7, 2.5, 0.08, g, false);
        mesh(G.box, mat(0x8a5a3c), 0, 1.15, z.dp / 2 + 0.08, 1.35, 2.25, 0.05, g, false);
        mesh(G.sph, mat(0xffd166), 0.45, 1.15, z.dp / 2 + 0.13, 0.07, 0.07, 0.07, g, false);
        var dl = mesh(G.sph, lampM, -1.15, 2.3, z.dp / 2 + 0.2, 0.14, 0.14, 0.14, g, false); doorLights.push(dl);
        var sg = sign(z.name, z.icon, hc, 0.85); sg.position.set(0, z.h - 0.7 + (z.office ? 0 : 0), z.dp / 2 + 0.06); if (z.office) sg.position.y = z.h - 0.6; g.add(sg);
        if (sg.scale.x > z.w - 0.4) { var k2 = (z.w - 0.4) / sg.scale.x; sg.scale.multiplyScalar(k2); }
        obb(c[0], c[1], rot, z.w / 2 + 0.15, z.dp / 2 + 0.15);
        var b3 = new THREE.Box3().setFromObject(g); colliders.push(b3);
        doorDist = z.d - z.dp / 2 - 1.2;
      }
      var dp = polar(aa, doorDist); z.door = dp; z.face = Math.atan2(c[0] - dp[0], c[1] - dp[1]);
      /* vòng sáng trước cửa */
      var rm = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }));
      var ring = mesh(keep(new THREE.RingGeometry(0.75, 0.95, 36)), rm, dp[0], 0.06, dp[1], null, null, null, null, false); ring.rotation.x = -Math.PI / 2;
      z.ring = ring;
      interact.push({ kind: 'zone', x: dp[0], z: dp[1], r: 2.0, label: 'Vào', icon: z.icon, zone: z });
    });

    /* ---------------- robot AI ---------------- */
    var robot = new THREE.Group(); robot.position.set(4.2, 0, 4.4); robot.rotation.y = -2.4; scene.add(robot);
    (function () {
      var wm = mat(0xf4f6ff, { r: 0.4 }), bm = mat(0x7a8cff);
      mesh(G.cap, wm, 0, 0.75, 0, 0.38, 0.5, 0.38, robot);
      mesh(G.box, wm, 0, 1.55, 0, 0.8, 0.62, 0.6, robot);
      mesh(G.box, mat(0x2a2f55), 0, 1.57, 0.3, 0.62, 0.4, 0.02, robot, false);
      var eyeM = keep(new THREE.MeshBasicMaterial({ color: 0x7ff3ff, toneMapped: false })); eyeM.color.multiplyScalar(1.4);
      mesh(G.sph, eyeM, -0.14, 1.6, 0.32, 0.07, 0.09, 0.03, robot, false); mesh(G.sph, eyeM, 0.14, 1.6, 0.32, 0.07, 0.09, 0.03, robot, false);
      mesh(G.cyl, bm, 0, 2.0, 0, 0.03, 0.3, 0.03, robot); api.antenna = mesh(G.sph, mat(0xff6b8a, { e: 0xff6b8a, ei: 0.6 }), 0, 2.2, 0, 0.09, 0.09, 0.09, robot);
      [-0.5, 0.5].forEach(function (x) { mesh(G.cap, bm, x, 0.95, 0, 0.1, 0.3, 0.1, robot); });
      circ(4.2, 4.4, 0.6);
      interact.push({ kind: 'ai', x: 4.2, z: 4.4, r: 2.0, label: 'Nói chuyện', icon: '🤖' });
    })();

    /* ---------------- cầu câu cá ---------------- */
    (function pier() {
      var wood = mat(0xc49166), dark = mat(0x8a5f3c);
      for (var i = 0; i < 12; i++) { var zz = 29.5 + i * 0.9; mesh(G.box, i % 2 ? wood : mat(0xb8845a), 0, 0.05, zz, 2.4, 0.16, 0.82); }
      for (var j = 0; j < 4; j++) { mesh(G.cyl, dark, -1.15, -0.4, 30.5 + j * 3, 0.13, 1.4, 0.13); mesh(G.cyl, dark, 1.15, -0.4, 30.5 + j * 3, 0.13, 1.4, 0.13); }
      mesh(G.box, dark, -1.15, 0.5, 34.4, 0.08, 0.08, 9.6); mesh(G.box, dark, 1.15, 0.5, 34.4, 0.08, 0.08, 9.6);
      var s = sign('Cầu câu cá', '🎣', '#4fb0e0', 0.6); s.position.set(0, 2.1, 29.4); s.rotation.y = Math.PI; scene.add(s);
      mesh(G.cyl, dark, -0.9, 1, 29.4, 0.06, 2, 0.06); mesh(G.cyl, dark, 0.9, 1, 29.4, 0.06, 2, 0.06);
      /* xô cá + thuyền */
      mesh(keep(new THREE.CylinderGeometry(0.3, 0.24, 0.4, 14)), mat(0x5ab0e8), 0.8, 0.33, 39.2);
      var boat = new THREE.Group(); boat.position.set(4.5, -0.35, 36); scene.add(boat); api.boat = boat;
      mesh(G.box, mat(0xffffff), 0, 0.25, 0, 1.5, 0.5, 3.4, boat); mesh(G.box, mat(0xff6b8a), 0, 0.52, 0, 1.55, 0.08, 3.45, boat);
      interact.push({ kind: 'fish', x: 0, z: 39.2, r: 1.6, label: 'Câu cá', icon: '🎣' });
    })();

    /* =================== ĐẢO CHÙA (lấy cảm hứng từ chuaonline.org, dựng lại theo phong cách đảo) ===================
       Cầu gỗ đỏ → cổng tam quan 3 lối → đường đá qua hồ sen (cầu đá, cá koi, đèn hoa đăng) → giữa tượng Quan Âm (trái)
       và tháp 9 tầng (phải) → lư hương đồng → sân lễ có gác chuông (trái) và gác trống + ống xăm (phải) → Chánh điện 3 tầng mái.
       Bên hông: cây bồ đề + bồ đoàn để thiền và lần tràng hạt; lá rụng để quét sân. */
    var T = { leaves: [], lanterns: [], smoke: [], koi: [], incenseUntil: 0, bellSwing: 0 };
    function tObb(lx, lz, hw, hd) { var p = TL(lx, lz); obb(p[0], p[1], -TA, hw, hd); }
    function tCirc(lx, lz, r) { var p = TL(lx, lz); circ(p[0], p[1], r); }
    function tInt(kind, lx, lz, r, label, icon, extra) { var p = TL(lx, lz), it = { kind: kind, x: p[0], z: p[1], r: r, label: label, icon: icon }; for (var k in extra || {}) it[k] = extra[k]; interact.push(it); return it; }
    (function temple() {
      /* cầu gỗ cong màu đỏ */
      var red = mat(0xc8323c, { r: 0.6 }), wood = mat(0xb57a4c), gold = mat(0xe8b83a, { r: 0.4, e: 0x6a4a00, ei: 0.25 });
      var bg = new THREE.Group(); scene.add(bg); bg.rotation.y = -TA;
      var bp = polar(TA, 40); bg.position.set(bp[0], 0, bp[1]);
      for (var i = 0; i < 24; i++) {
        var lz = 10.5 - i * 0.9, y = 0.06 + Math.sin((i / 23) * Math.PI) * 0.35;
        mesh(G.box, i % 2 ? wood : mat(0xa86c40), 0, y, lz, 2.6, 0.16, 0.86, bg);
      }
      for (var j = 0; j <= 6; j++) {
        var pz = 10.5 - j * 3.5, py = Math.sin((j / 6) * Math.PI) * 0.35;
        [-1.3, 1.3].forEach(function (x) { mesh(G.cyl, red, x, py + 0.55, pz, 0.09, 1.1, 0.09, bg); mesh(G.cyl, mat(0x6a3a22), x, -0.5, pz, 0.14, 1.6, 0.14, bg); });
        if (j % 2 === 0) { var lan = mesh(G.sph, lampLan(), 1.3, py + 1.35, pz, 0.2, 0.26, 0.2, bg, false); }
      }
      [-1.3, 1.3].forEach(function (x) { for (var k = 0; k < 6; k++) { var z0 = 10.5 - k * 3.5, z1 = z0 - 3.5, y0 = Math.sin((k / 6) * Math.PI) * 0.35, y1 = Math.sin(((k + 1) / 6) * Math.PI) * 0.35; var rl = mesh(G.box, red, x, (y0 + y1) / 2 + 1.0, (z0 + z1) / 2, 0.08, 0.08, 3.55, bg); rl.rotation.x = Math.atan2(y1 - y0, 3.5); } });
      var bs = sign('Đảo Chùa', '🪷', '#c8323c', 0.6); var bsp = polar(TA, 30.6); bs.position.set(bsp[0], 2.3, bsp[1]); bs.rotation.y = -TA; scene.add(bs);
      [-1, 1].forEach(function (s) { var q = polar(TA, 30.6), off = [-TDIR[1] * 1.35 * s, TDIR[0] * 1.35 * s]; mesh(G.cyl, red, q[0] + off[0], 1.1, q[1] + off[1], 0.1, 2.2, 0.1); });

      /* đảo */
      var g = new THREE.Group(); g.position.set(TC[0], 0, TC[1]); g.rotation.y = -TA; scene.add(g); T.g = g;
      var isl = mesh(keep(new THREE.CylinderGeometry(TR, TR + 0.6, 1.2, 56)), grassM, 0, -0.6, 0, null, null, null, g, false); isl.receiveShadow = SHADOW;
      mesh(keep(new THREE.CylinderGeometry(TR + 2.4, TR + 3.6, 1.4, 56)), mat(0xf6e1a8), 0, -0.76, 0, null, null, null, g, false).receiveShadow = SHADOW;
      var stoneC = cnv(128, 128), sx = stoneC.getContext('2d'); sx.fillStyle = '#c9c4d6'; sx.fillRect(0, 0, 128, 128);
      for (var a = 0; a < 4; a++) for (var b = 0; b < 4; b++) { sx.fillStyle = (a + b) % 2 ? '#d6d1e2' : '#cbc5d9'; sx.fillRect(a * 32 + 1, b * 32 + 1, 30, 30); }
      var stT = tex(stoneC, true); stT.repeat.set(1.5, 9); var stM = mat(0xffffff, { uniq: true }); stM.map = stT;
      var path = mesh(G.box, stM, 0, 0.02, 3.5, 3.2, 0.04, 21, g, false); path.receiveShadow = SHADOW;
      var yard = mesh(G.box, stM, 0, 0.025, -6.2, 12, 0.04, 6, g, false); yard.receiveShadow = SHADOW;
      stT.needsUpdate = true;

      /* cổng tam quan 3 lối */
      var gateG = new THREE.Group(); gateG.position.set(0, 0, 12.6); g.add(gateG);
      [-3.9, -1.7, 1.7, 3.9].forEach(function (x) { mesh(G.box, red, x, 1.6, 0, 0.42, 3.2, 0.42, gateG); });
      var tile = mat(0x2f6b6a, { flat: true });
      mesh(G.box, tile, 0, 3.55, 0, 4.4, 0.35, 1.6, gateG); mesh(G.box, gold, 0, 3.32, 0, 3.6, 0.14, 0.5, gateG);
      mesh(G.box, tile, -2.8, 2.75, 0, 2.6, 0.28, 1.3, gateG); mesh(G.box, tile, 2.8, 2.75, 0, 2.6, 0.28, 1.3, gateG);
      [-2.2, 2.2].forEach(function (x) { var c = mesh(G.cone, gold, x, 3.9, 0, 0.12, 0.35, 0.12, gateG); c.rotation.z = x > 0 ? -0.6 : 0.6; });
      var gs = sign('Chùa An Lạc', '🪷', '#c8323c', 0.7); gs.position.set(0, 4.25, 0.82); gateG.add(gs);
      [-3.9, -1.7, 1.7, 3.9].forEach(function (x) { tCirc(x, 12.6, 0.35); });
      tObb(-6, 12.6, 1.6, 0.3); tObb(6, 12.6, 1.6, 0.3);
      /* tường rào thấp */
      for (var w2 = 0; w2 < 28; w2++) { var aw = (w2 / 28) * Math.PI * 2; if (Math.abs(Math.sin(aw)) < 0.36 && Math.cos(aw) > 0) continue; mesh(G.box, mat(0xe9e2d3), Math.sin(aw) * (TR - 0.6), 0.45, Math.cos(aw) * (TR - 0.6), 3.2, 0.9, 0.35, g).rotation.y = aw; }

      /* bảng thông tin cạnh cổng */
      var info = new THREE.Group(); info.position.set(-3.4, 0, 10.4); info.rotation.y = 0.3; g.add(info);
      mesh(G.box, mat(0x6a4a30), 0, 0.8, 0, 0.1, 1.6, 0.1, info); mesh(G.box, mat(0xfff8ea), 0, 1.5, 0, 1.4, 0.9, 0.08, info);
      var it2 = sign('Thông tin', 'ℹ️', '#8d62de', 0.32); it2.position.set(0, 1.55, 0.05); info.add(it2);
      tCirc(-3.4, 10.4, 0.4); tInt('tinfo', -2.6, 9.6, 1.6, 'Xem', 'ℹ️');

      /* hồ sen có cầu đá cong qua giữa */
      var pondM = keep(new THREE.MeshStandardMaterial({ color: 0x4aa6c8, roughness: 0.15, transparent: true, opacity: 0.92 }));
      var pond = mesh(keep(new THREE.CircleGeometry(4.4, 40)), pondM, 0, 0.04, 6, null, null, null, g, false); pond.rotation.x = -Math.PI / 2;
      mesh(keep(new THREE.TorusGeometry(4.45, 0.18, 6, 40)), mat(0xbdb6cc), 0, 0.06, 6, null, null, null, g).rotation.x = Math.PI / 2;
      for (var s = 0; s < 7; s++) { var bz = 8.7 - s * 0.9, by = 0.1 + Math.sin(s / 6 * Math.PI) * 0.18; mesh(G.box, mat(0xd8d2e4), 0, by, bz, 3.0, 0.14, 0.88, g); }
      [-1.5, 1.5].forEach(function (x) { mesh(G.box, mat(0xd8d2e4), x, 0.55, 6, 0.12, 0.25, 5.6, g); });
      var leafM = mat(0x4fae5a, { r: 0.7 }), lotusM = mat(0xff9fc8, { flat: true });
      for (var l = 0; l < 14; l++) {
        var la = rnd() * Math.PI * 2, lr = 1.8 + rnd() * 2.2, lx = Math.sin(la) * lr, lz2 = 6 + Math.cos(la) * lr; if (Math.abs(lx) < 1.8) continue;
        var pad2 = mesh(G.disc, leafM, lx, 0.07, lz2, 0.42, 0.42, 0.42, g, false); pad2.rotation.x = -Math.PI / 2;
        if (rnd() < 0.55) { var fl = mesh(keep(new THREE.ConeGeometry(0.18, 0.28, 6)), lotusM, lx, 0.22, lz2, null, null, null, g); fl.rotation.x = Math.PI; }
      }
      for (var kk = 0; kk < 5; kk++) {
        var koi = new THREE.Group(); g.add(koi);
        mesh(G.sph, mat(kk % 2 ? 0xff7a2a : 0xffffff), 0, 0, 0, 0.12, 0.07, 0.28, koi, false);
        mesh(G.sph, mat(0xff4a2a), 0, 0.02, 0.05, 0.08, 0.05, 0.1, koi, false);
        var tl = mesh(G.cone, mat(kk % 2 ? 0xff7a2a : 0xffffff), 0, 0, -0.3, 0.1, 0.18, 0.04, koi, false); tl.rotation.x = Math.PI / 2;
        koi.userData = { r: 2.2 + rnd() * 1.6, a: rnd() * 6, v: (0.3 + rnd() * 0.3) * (kk % 2 ? 1 : -1) };
        T.koi.push(koi);
      }
      /* hồ: chặn hai bên cầu đá */
      obstacles.push({ t: 'f', f: function (x, z, pad) { if (Math.abs(x - TC[0]) > 24 || Math.abs(z - TC[1]) > 24) return false; var q = TLoc(x, z); return Math.hypot(q[0], q[1] - 6) < 4.6 + pad && Math.abs(q[0]) > 1.35 - pad; } });
      tInt('lantern', 0, 6, 1.5, 'Thả đèn hoa đăng', '🏮');

      /* tượng Quan Âm trắng bên trái, tháp 9 tầng bên phải */
      var qa = new THREE.Group(); qa.position.set(-7.2, 0, 3); g.add(qa);
      var white = mat(0xf7f5f0, { r: 0.5 });
      mesh(G.cyl, mat(0xbdb6cc), 0, 0.4, 0, 1.1, 0.8, 1.1, qa); mesh(keep(new THREE.CylinderGeometry(0.85, 0.95, 0.3, 12)), lotusM, 0, 0.95, 0, null, null, null, qa);
      mesh(keep(new THREE.ConeGeometry(0.7, 2.6, 16)), white, 0, 2.35, 0, null, null, null, qa);
      mesh(G.sph, white, 0, 3.85, 0, 0.36, 0.4, 0.36, qa); mesh(G.cone, white, 0, 4.25, -0.05, 0.22, 0.4, 0.22, qa);
      var halo = mesh(keep(new THREE.TorusGeometry(0.55, 0.04, 8, 32)), gold, 0, 3.95, -0.25, null, null, null, qa); T.halo = halo;
      tCirc(-7.2, 3, 1.25);
      var tw = new THREE.Group(); tw.position.set(7.2, 0, 3); g.add(tw);
      for (var f = 0; f < 9; f++) {
        var sz = 2.2 - f * 0.17, y0 = 0.35 + f * 0.78;
        mesh(G.box, mat(0xf2e6cf), 0, y0 + 0.28, 0, sz * 0.72, 0.56, sz * 0.72, tw);
        mesh(G.box, tile, 0, y0 + 0.6, 0, sz, 0.12, sz, tw);
      }
      mesh(G.cone, gold, 0, 7.9, 0, 0.18, 0.9, 0.18, tw);
      tObb(7.2, 3, 1.2, 1.2);

      /* lư hương đồng lớn */
      var bronze = mat(0x8a6a3a, { r: 0.35 }); bronze.metalness = 0.6;
      var lh = new THREE.Group(); lh.position.set(0, 0, -0.6); g.add(lh);
      mesh(G.cyl, mat(0xbdb6cc), 0, 0.2, 0, 1.0, 0.4, 1.0, lh);
      mesh(keep(new THREE.SphereGeometry(0.85, 20, 12, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65)), bronze, 0, 1.25, 0, null, null, null, lh);
      mesh(keep(new THREE.TorusGeometry(0.72, 0.08, 8, 24)), bronze, 0, 1.55, 0, null, null, null, lh).rotation.x = Math.PI / 2;
      [-1, 1].forEach(function (s2) { mesh(keep(new THREE.TorusGeometry(0.18, 0.05, 6, 12)), bronze, s2 * 0.85, 1.5, 0, null, null, null, lh).rotation.y = Math.PI / 2; });
      var sticks = new THREE.Group(); lh.add(sticks); T.sticks = sticks; sticks.visible = false;
      for (var st = 0; st < 3; st++) { mesh(G.cyl, mat(0xd94a3a), (st - 1) * 0.12, 1.85, 0, 0.015, 0.7, 0.015, sticks, false); mesh(G.sph, keep(new THREE.MeshBasicMaterial({ color: 0xff7a2a })), (st - 1) * 0.12, 2.2, 0, 0.03, 0.03, 0.03, sticks, false); }
      T.burner = lh; tCirc(0, -0.6, 1.1);
      tInt('incense', 0, 1.0, 1.6, 'Thắp hương', '🪔');

      /* gác chuông (trái) */
      var bt = new THREE.Group(); bt.position.set(-5.6, 0, -5.4); g.add(bt);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { mesh(G.box, red, p[0] * 1.1, 2.0, p[1] * 1.1, 0.2, 4.0, 0.2, bt); });
      mesh(G.box, mat(0x8a5a3c), 0, 2.0, 0, 2.6, 0.12, 2.6, bt);
      mesh(G.box, tile, 0, 4.15, 0, 3.2, 0.3, 3.2, bt); mesh(keep(new THREE.ConeGeometry(2.0, 1.2, 4)), tile, 0, 4.9, 0, null, null, null, bt).rotation.y = Math.PI / 4;
      var bellPiv = new THREE.Group(); bellPiv.position.set(0, 3.9, 0); bt.add(bellPiv); T.bell = bellPiv;
      var bprof = [[0, 0], [0.22, -0.05], [0.32, -0.4], [0.42, -0.95], [0.48, -1.05], [0, -1.05]].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
      mesh(keep(new THREE.LatheGeometry(bprof, 24)), bronze, 0, 0, 0, null, null, null, bellPiv);
      tObb(-5.6, -5.4, 1.35, 1.35); tInt('bell', -3.7, -5.4, 1.5, 'Thỉnh chuông', '🔔');

      /* gác trống + ống xăm (phải) */
      var dt2 = new THREE.Group(); dt2.position.set(5.6, 0, -5.4); g.add(dt2);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { mesh(G.box, red, p[0] * 1.1, 1.6, p[1] * 1.1, 0.2, 3.2, 0.2, dt2); });
      mesh(G.box, tile, 0, 3.35, 0, 3.0, 0.28, 3.0, dt2); mesh(keep(new THREE.ConeGeometry(1.9, 1.0, 4)), tile, 0, 4.0, 0, null, null, null, dt2).rotation.y = Math.PI / 4;
      var drum = mesh(keep(new THREE.CylinderGeometry(0.75, 0.75, 0.9, 24)), red, 0, 1.7, 0, null, null, null, dt2); drum.rotation.z = Math.PI / 2;
      mesh(keep(new THREE.CylinderGeometry(0.72, 0.72, 0.92, 24)), mat(0xf2e6cf), 0, 1.7, 0, null, null, null, dt2).rotation.z = Math.PI / 2;
      var xam = new THREE.Group(); xam.position.set(-1.8, 0, 1.4); dt2.add(xam);
      mesh(G.box, mat(0x8a5a3c), 0, 0.45, 0, 0.8, 0.9, 0.6, xam);
      var tube = mesh(keep(new THREE.CylinderGeometry(0.16, 0.14, 0.5, 14)), mat(0x9ab85a), 0, 1.15, 0, null, null, null, xam); T.xam = tube;
      for (var q = 0; q < 6; q++) mesh(G.box, mat(0xe8c98a), (q % 3 - 1) * 0.05, 1.5, (q > 2 ? 0.04 : -0.04), 0.03, 0.45, 0.015, tube, false);
      tObb(5.6, -5.4, 1.35, 1.35); tCirc(3.8, -4.0, 0.5); tInt('xam', 3.6, -3.0, 1.4, 'Xin xăm', '🎋');

      /* Chánh điện 3 tầng mái */
      var hall = new THREE.Group(); hall.position.set(0, 0, -11.2); g.add(hall);
      mesh(G.box, mat(0xd9d2e2), 0, 0.06, 0, 11.5, 0.12, 6.6, hall);
      for (var stp = 0; stp < 3; stp++) mesh(G.box, mat(0xe4dded), 0, 0.06 * (stp + 1), 3.5 + (2 - stp) * 0.3, 4 + stp * 0.6, 0.12, 0.3, hall);
      var hallTile = mat(0x2f6b6a, { flat: true, uniq: true }), hallWall = mat(0xf3e3c3, { uniq: true }); hallTile.transparent = hallWall.transparent = true; T.hallMats = [hallTile, hallWall];
      mesh(G.box, mat(0xf3e3c3), 0, 2.3, -3.0, 10, 4.0, 0.25, hall); mesh(G.box, mat(0xf3e3c3), -4.95, 2.3, -1.5, 0.2, 4.0, 3.0, hall); mesh(G.box, mat(0xf3e3c3), 4.95, 2.3, -1.5, 0.2, 4.0, 3.0, hall);
      mesh(G.box, mat(0xb8323a), 0, 0.13, -1.4, 9.6, 0.02, 2.8, hall, false);
      for (var pc = 0; pc < 6; pc++) { mesh(G.cyl, red, -4.6 + pc * 1.84, 2.2, 1.9, 0.2, 3.9, 0.2, hall); tCirc(-4.6 + pc * 1.84, -9.3, 0.28); }
      mesh(G.box, mat(0x7a1d24), 0, 2.4, -2.84, 9.6, 3.6, 0.05, hall, false);
      [[0, 4.35, 12.2, 6.8], [0, 5.25, 9.2, 5.0], [0, 6.05, 6.0, 3.4]].forEach(function (r0, ri) {
        mesh(G.box, hallTile, r0[0], r0[1], -0.6, r0[2], 0.32, r0[3], hall);
        mesh(G.box, gold, 0, r0[1] - 0.2, -0.6 + r0[3] / 2, r0[2] * 0.96, 0.08, 0.06, hall);
        [-1, 1].forEach(function (s3) { [-1, 1].forEach(function (s4) { var c3 = mesh(G.cone, hallTile, s3 * r0[2] / 2, r0[1] + 0.25, -0.6 + s4 * r0[3] / 2, 0.16, 0.6, 0.16, hall); c3.rotation.z = -s3 * 0.7; }); });
        if (ri < 2) mesh(G.box, hallWall, 0, r0[1] + 0.45, -0.6, r0[2] * 0.62, 0.6, r0[3] * 0.62, hall);
      });
      mesh(G.sph, gold, 0, 6.45, -0.6, 0.22, 0.22, 0.22, hall);
      /* bàn thờ & ba tượng Phật vàng */
      mesh(G.box, mat(0x8a2a24), 0, 0.6, -2.0, 4.6, 1.1, 1.0, hall);
      [-1.5, 0, 1.5].forEach(function (x) {
        mesh(keep(new THREE.CylinderGeometry(0.42, 0.5, 0.22, 12)), lotusM, x, 1.28, -2.2, null, null, null, hall);
        mesh(G.sph, gold, x, 1.65, -2.2, 0.42, 0.36, 0.34, hall); mesh(G.sph, gold, x, 2.18, -2.2, 0.24, 0.27, 0.24, hall);
        mesh(G.sph, gold, x, 2.45, -2.22, 0.09, 0.09, 0.09, hall);
        mesh(keep(new THREE.TorusGeometry(0.33, 0.03, 6, 24)), gold, x, 2.2, -2.45, null, null, null, hall);
      });
      var candleM = keep(new THREE.MeshBasicMaterial({ color: 0xffc860 })); T.candles = [];
      [-2.1, 2.1].forEach(function (x) { mesh(G.cyl, mat(0xfff2e0), x, 1.32, -1.7, 0.05, 0.3, 0.05, hall); T.candles.push(mesh(G.sph, candleM, x, 1.54, -1.7, 0.05, 0.08, 0.05, hall, false)); });
      var hs2 = sign('Chánh Điện', '🛕', '#c8323c', 0.6); hs2.position.set(0, 3.8, 2.02); hall.add(hs2);
      /* bồ đoàn lạy Phật + mõ */
      mesh(G.cyl, mat(0xc8323c), 0, 0.42, 0.9, 0.38, 0.1, 0.38, hall);
      var mo = new THREE.Group(); mo.position.set(1.4, 0, 0.9); hall.add(mo); T.mo = mo;
      mesh(G.box, mat(0x8a2a24), 0, 0.55, 0, 0.6, 0.3, 0.5, mo); mesh(G.sph, mat(0xb5652a, { r: 0.4 }), 0, 0.88, 0, 0.26, 0.2, 0.24, mo);
      tObb(0, -13.0, 5.1, 1.6);   /* bàn thờ & tường sau; mái không chặn camera (mái tự mờ khi đứng dưới) */
      tInt('bow', 0, -9.8, 1.0, 'Lạy Phật', '🙏'); tInt('mo', 1.4, -9.8, 0.9, 'Tụng kinh · gõ mõ', '🪘');

      /* cây bồ đề + bồ đoàn thiền */
      var bo = new THREE.Group(); bo.position.set(-9.6, 0, -1.5); g.add(bo);
      mesh(G.cyl, mat(0x7a5236), 0, 1.4, 0, 0.32, 2.8, 0.32, bo);
      [[0, 3.6, 0, 2.2], [-1.2, 3.1, 0.6, 1.5], [1.1, 3.2, -0.5, 1.6], [0.2, 4.4, -0.3, 1.5]].forEach(function (p) { mesh(G.ico, mat(0x4f9e52, { flat: true }), p[0], p[1], p[2], p[3], p[3] * 0.85, p[3], bo); });
      mesh(G.cyl, mat(0xe8b83a), 1.4, 0.06, 0.9, 0.42, 0.12, 0.42, bo);
      tCirc(-9.6, -1.5, 0.5); tInt('zen', -8.2, -0.6, 1.4, 'Ngồi thiền', '🧘');
      T.zenSpot = TL(-8.2, -0.6);

      /* cây cảnh, đèn lồng đỏ dọc đường */
      [[-9, 8], [9, 8], [10.5, -2], [-10.5, 4.5], [9.5, -9.5], [-9.5, -9.5]].forEach(function (p) {
        mesh(G.cyl, mat(0x7a5236), p[0], 0.7, p[1], 0.14, 1.4, 0.14, g);
        mesh(G.ico, mat(rnd() < 0.5 ? 0xffb7d0 : 0x5db866, { flat: true }), p[0], 1.9, p[1], 1.1, 0.95, 1.1, g); tCirc(p[0], p[1], 0.4);
      });
      [[-1.9, 10.3], [1.9, 10.3], [-1.9, 1.8], [1.9, 1.8], [-1.9, -2.6], [1.9, -2.6]].forEach(function (p) {
        mesh(G.cyl, mat(0x5a3a2a), p[0], 1.0, p[1], 0.06, 2.0, 0.06, g);
        mesh(G.sph, lampLan(), p[0], 2.15, p[1], 0.24, 0.3, 0.24, g, false); tCirc(p[0], p[1], 0.18);
      });

      /* lá rụng để quét sân + chổi dựng cạnh cổng */
      var leafG = keep(new THREE.PlaneGeometry(0.28, 0.18)), lm = mat(0xe8a23a, { uniq: true }); lm.side = THREE.DoubleSide;
      for (var lf = 0; lf < 16; lf++) {
        var lx2 = (rnd() - 0.5) * 11, lz3 = -2 - rnd() * 6.5; if (Math.abs(lx2) < 1.4 && lz3 > -3) lx2 += 2.5;
        if (Math.abs(Math.abs(lx2) - 5.6) < 1.7 && Math.abs(lz3 + 5.4) < 1.7) lx2 = Math.sign(lx2) * 3.4;
        var leaf = mesh(leafG, lm, lx2, 0.07, lz3, null, null, null, g, false); leaf.rotation.set(-Math.PI / 2, 0, rnd() * 6);
        T.leaves.push(leaf);
      }
      var broom = new THREE.Group(); broom.position.set(3.4, 0, 10.6); broom.rotation.z = 0.25; g.add(broom);
      mesh(G.cyl, mat(0x9a6a3a), 0, 0.8, 0, 0.03, 1.6, 0.03, broom); mesh(G.cone, mat(0xd9b86a), 0, 0.12, 0, 0.18, 0.4, 0.18, broom).rotation.x = Math.PI;
      T.broomProp = broom; tInt('broom', 3.0, 9.8, 1.3, 'Cầm chổi quét sân', '🧹');
    })();
    function lampLan() { return api.lanM || (api.lanM = (function () { var m = keep(new THREE.MeshStandardMaterial({ color: 0xff4a3a, emissive: 0xff3a2a, emissiveIntensity: 0.6, roughness: 0.5 })); nightMats.push([m, 0.6, 2.0]); return m; })()); }

    /* ---------------- cây, hoa, đá (instanced) ---------------- */
    function blocked(x, z, pad) {
      pad = pad || 0;
      var r = Math.hypot(x, z);
      var onPier = Math.abs(x) < 1.0 - pad && z > 29.5 && z < 39.7;
      if (r > 31.2 - pad && !onPier && !onBridgeT(x, z, pad) && !onTempleT(x, z, pad)) return true;
      for (var i = 0; i < obstacles.length; i++) {
        var o = obstacles[i];
        if (o.t === 'f') { if (o.f(x, z, pad)) return true; }
        else if (o.t === 'c') { var dx = x - o.x, dz = z - o.z, rr = o.r + pad; if (dx * dx + dz * dz < rr * rr) return true; }
        else { var lx = (x - o.x) * o.c - (z - o.z) * o.s, lz = (x - o.x) * o.s + (z - o.z) * o.c; if (Math.abs(lx) < o.hw + pad && Math.abs(lz) < o.hd + pad) return true; }
      }
      return false;
    }
    function onPath(x, z) {
      var r = Math.hypot(x, z); if (r < 10.5) return true;
      var a = Math.atan2(x, -z) / D2R;
      return PATH_ANGS.some(function (d) { var df = Math.abs(((a - d + 540) % 360) - 180); return df * D2R * r < 2.6; });
    }
    (function nature() {
      var spots = [], tries = 0;
      while (spots.length < (mobile ? 46 : 70) && tries++ < 2000) {
        var a = rnd() * Math.PI * 2, r = 11 + rnd() * 19, x = Math.sin(a) * r, z = -Math.cos(a) * r;
        if (onPath(x, z) || blocked(x, z, 1.4) || Math.abs(x) < 3 && z > 20) continue;
        if (spots.some(function (s) { return Math.hypot(s[0] - x, s[1] - z) < 2.6; })) continue;
        spots.push([x, z, 0.8 + rnd() * 0.6, rnd()]);
      }
      var trunk = new THREE.InstancedMesh(G.cyl, mat(0x9b6a45), spots.length), leaf = new THREE.InstancedMesh(G.ico, mat(0xffffff, { flat: true, uniq: true }), spots.length * 2);
      var d = new THREE.Object3D(), col = new THREE.Color(), li = 0;
      var greens = [0x6cc36a, 0x7fd36f, 0x5db866, 0x8bd86c], pinks = [0xffb7d0, 0xffc9de];
      spots.forEach(function (s, i) {
        var sc = s[2];
        d.position.set(s[0], 0.7 * sc, s[1]); d.scale.set(0.18 * sc, 1.4 * sc, 0.18 * sc); d.rotation.set(0, 0, 0); d.updateMatrix(); trunk.setMatrixAt(i, d.matrix);
        var cherry = s[3] < 0.18, c0 = cherry ? pick(pinks) : pick(greens);
        d.position.set(s[0], 1.9 * sc, s[1]); d.scale.set(1.1 * sc, 1.0 * sc, 1.1 * sc); d.rotation.set(rnd(), rnd() * 6, 0); d.updateMatrix(); leaf.setMatrixAt(li, d.matrix); leaf.setColorAt(li++, col.set(c0));
        d.position.set(s[0] + 0.2, 2.6 * sc, s[1] - 0.1); d.scale.set(0.75 * sc, 0.7 * sc, 0.75 * sc); d.rotation.set(rnd(), rnd() * 6, 0); d.updateMatrix(); leaf.setMatrixAt(li, d.matrix); leaf.setColorAt(li++, col.set(c0).offsetHSL(0, 0, 0.05));
        circ(s[0], s[1], 0.45);
      });
      if (SHADOW) { trunk.castShadow = leaf.castShadow = true; }
      scene.add(trunk); scene.add(leaf);
      /* hoa */
      var fl = new THREE.InstancedMesh(G.sph, mat(0xffffff, { uniq: true }), mobile ? 160 : 300), fc = [0xff7fa8, 0xffd166, 0xffffff, 0xb89bff, 0xff9f6b];
      for (var i = 0; i < fl.count; i++) {
        var a2 = rnd() * Math.PI * 2, r2 = 10 + rnd() * 20.5, x2 = Math.sin(a2) * r2, z2 = -Math.cos(a2) * r2;
        if (onPath(x2, z2) || blocked(x2, z2, 0.2)) { x2 = 0; z2 = 0; }
        d.position.set(x2, x2 || z2 ? 0.07 : -5, z2); d.scale.set(0.07, 0.05, 0.07); d.rotation.set(0, 0, 0); d.updateMatrix(); fl.setMatrixAt(i, d.matrix); fl.setColorAt(i, col.set(pick(fc)));
      }
      scene.add(fl);
      /* đá trên bãi cát */
      for (var k = 0; k < 10; k++) { var a3 = rnd() * Math.PI * 2, p3 = [Math.sin(a3) * 32.2, -Math.cos(a3) * 32.2]; if (Math.abs(p3[0]) < 3 && p3[1] > 0) continue; mesh(G.ico, mat(0xc9c6d8, { flat: true }), p3[0], 0, p3[1], 0.5 + rnd() * 0.5, 0.4 + rnd() * 0.3, 0.5 + rnd() * 0.4); }
      /* mây */
      api.clouds = [];
      for (var cl = 0; cl < 9; cl++) {
        var cg = new THREE.Group(), cm = mat(0xffffff, { r: 1 });
        for (var p = 0; p < 4; p++) mesh(G.sph, cm, p * 1.6 - 2.4, Math.sin(p) * 0.4, rnd() * 0.6, 1.4 + rnd() * 0.8, 1 + rnd() * 0.5, 1.2, cg, false);
        cg.position.set((rnd() - 0.5) * 140, 26 + rnd() * 14, (rnd() - 0.5) * 140); cg.userData.v = 0.6 + rnd() * 0.8; scene.add(cg); api.clouds.push(cg);
      }
    })();
    var stars = (function () {
      var g = keep(new THREE.BufferGeometry()), p = new Float32Array(500 * 3);
      for (var i = 0; i < 500; i++) { var th = rnd() * Math.PI * 2, ph = 0.1 + rnd() * 1.3, R = 180; p[i * 3] = Math.cos(th) * Math.cos(ph) * R; p[i * 3 + 1] = Math.sin(ph) * R; p[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * R; }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      var m = keep(new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, transparent: true, opacity: 0, fog: false })); var s = new THREE.Points(g, m); scene.add(s); return m;
    })();

    /* ---------------- nhân vật chibi ---------------- */
    var CG = {
      head: keep(new THREE.SphereGeometry(0.42, 24, 18)), hair: keep(new THREE.SphereGeometry(0.445, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      bang: keep(new THREE.SphereGeometry(0.44, 16, 8, -1.1, 2.2, Math.PI * 0.3, Math.PI * 0.16)),
      eye: keep(new THREE.SphereGeometry(0.055, 10, 8)), hi: keep(new THREE.SphereGeometry(0.018, 6, 4)), blush: keep(new THREE.CircleGeometry(0.07, 14))
    };
    var skin = mat(0xffd9c2, { r: 0.7 }), eyeM = mat(0x2a2240, { r: 0.3 }), whiteM = keep(new THREE.MeshBasicMaterial({ color: 0xffffff })), blushM = keep(new THREE.MeshBasicMaterial({ color: 0xff9bb5, transparent: true, opacity: 0.7 }));
    var shadowM = keep(new THREE.MeshBasicMaterial({ color: 0x2a3a20, transparent: true, opacity: 0.28, depthWrite: false }));
    function chibi(o) {
      var g = new THREE.Group(), body = new THREE.Group(); g.add(body);
      var top = mat(o.top, { r: 0.75, uniq: !!o.uniq }), bot = mat(o.bot, { r: 0.8, uniq: !!o.uniq }), hair = mat(o.hair, { r: 0.6, uniq: !!o.uniq }), hairs = [];
      function limb(x, y, len, rad, m, shoe) {
        var p = new THREE.Group(); p.position.set(x, y, 0); body.add(p);
        mesh(G.cap, m, 0, -len / 2, 0, rad, len / 3, rad, p);
        if (shoe) mesh(G.sph, mat(o.shoe || 0xffffff), 0, -len - 0.02, 0.05, 0.11, 0.08, 0.15, p);
        return p;
      }
      var legL = limb(-0.12, 0.34, 0.26, 0.085, bot, true), legR = limb(0.12, 0.34, 0.26, 0.085, bot, true);
      mesh(G.cap, top, 0, 0.56, 0, 0.25, 0.2, 0.2, body);
      if (o.skirt) mesh(keep(new THREE.ConeGeometry(0.3, 0.3, 16, 1, true)), bot, 0, 0.42, 0, null, null, null, body).material.side = THREE.DoubleSide;
      var armL = limb(-0.3, 0.72, 0.28, 0.07, top), armR = limb(0.3, 0.72, 0.28, 0.07, top);
      armL.rotation.z = 0.25; armR.rotation.z = -0.25;
      var head = new THREE.Group(); head.position.y = 1.15; body.add(head);
      mesh(CG.head, skin, 0, 0, 0, null, null, null, head);
      if (!o.bald) { var hr = mesh(CG.hair, hair, 0, 0.04, -0.02, null, null, null, head); hr.rotation.x = -0.35; hairs.push(hr, mesh(CG.bang, hair, 0, 0.02, 0.02, null, null, null, head)); }
      if (o.bun) hairs.push(mesh(G.sph, hair, 0, 0.42, -0.2, 0.17, 0.17, 0.17, head));
      if (o.ears) { [-1, 1].forEach(function (s) { mesh(G.cone, hair, s * 0.25, 0.4, 0, 0.12, 0.22, 0.12, head); }); }
      [-1, 1].forEach(function (s) {
        mesh(CG.eye, eyeM, s * 0.14, -0.02, 0.38, 1, 1.25, 0.6, head, false);
        mesh(CG.hi, whiteM, s * 0.14 + 0.02, 0.02, 0.415, null, null, null, head, false);
        var bl = mesh(CG.blush, blushM, s * 0.24, -0.12, 0.35, null, null, null, head, false); bl.rotation.y = s * 0.55;
      });
      var sh = mesh(G.disc, shadowM, 0, 0.04, 0, 0.38, 0.38, 0.38, g, false); sh.rotation.x = -Math.PI / 2;
      g.userData = { body: body, head: head, legL: legL, legR: legR, armL: armL, armR: armR, sh: sh, ph: rnd() * 6, mats: { top: top, bot: bot, hair: hair }, hairs: hairs };
      scene.add(g); return g;
    }
    function animChibi(p, speed, dt, t, emote, sit) {
      var u = p.userData, k = Math.min(1, speed / 4);
      u.ph += dt * (5 + speed * 2.2);
      var s = Math.sin(u.ph) * 0.8 * k;
      u.legL.rotation.x = s; u.legR.rotation.x = -s; u.armL.rotation.x = -s * 0.9; u.armR.rotation.x = s * 0.9;
      u.armL.rotation.z = 0.25; u.armR.rotation.z = -0.25; u.body.rotation.y = 0; u.body.rotation.z = 0;
      u.body.position.y = Math.abs(Math.cos(u.ph)) * 0.09 * k;
      u.head.rotation.z = k < 0.05 ? Math.sin(t * 1.6 + u.ph) * 0.06 : 0;
      u.head.rotation.x = 0;
      if (k < 0.05 && !sit) { u.body.position.y = Math.sin(t * 2.4) * 0.012; u.body.rotation.z = Math.sin(t * 1.2 + u.ph) * 0.025; }
      if (sit) { u.legL.rotation.x = u.legR.rotation.x = -1.45; u.body.position.y = -0.12; u.armL.rotation.x = u.armR.rotation.x = -0.4; }
      if (emote) {
        var e = emote.t;
        if (emote.k === 'wave') { u.armR.rotation.z = -2.6 + Math.sin(e * 14) * 0.35; u.armR.rotation.x = 0; u.head.rotation.z = Math.sin(e * 7) * 0.08; }
        if (emote.k === 'dance') { u.body.rotation.y = Math.sin(e * 6) * 0.6; u.body.position.y = Math.abs(Math.sin(e * 8)) * 0.18; u.armL.rotation.z = 2.4 + Math.sin(e * 8) * 0.4; u.armR.rotation.z = -2.4 - Math.sin(e * 8) * 0.4; u.legL.rotation.x = Math.sin(e * 8) * 0.4; u.legR.rotation.x = -Math.sin(e * 8) * 0.4; }
        if (emote.k === 'heart') { u.armL.rotation.z = 2.2; u.armR.rotation.z = -2.2; u.armL.rotation.x = u.armR.rotation.x = -0.5; u.body.position.y = Math.abs(Math.sin(e * 5)) * 0.08; }
        if (emote.k === 'cry') { u.head.rotation.x = 0.35; u.armL.rotation.x = u.armR.rotation.x = -2.2; u.armL.rotation.z = 0.5; u.armR.rotation.z = -0.5; u.body.rotation.z = Math.sin(e * 18) * 0.04; }
        if (emote.k === 'fish') { u.armR.rotation.x = -1.2; u.armL.rotation.x = -1.0; u.armL.rotation.z = -0.2; }
        if (emote.k === 'bow') { var bw = Math.max(0, Math.sin(Math.min(1, e / emote.dur) * Math.PI)); u.body.rotation.x = bw * 0.9; u.armL.rotation.x = u.armR.rotation.x = -1.1 - bw * 0.4; u.armL.rotation.z = 0.12; u.armR.rotation.z = -0.12; }
        if (emote.k === 'zen') { u.legL.rotation.set(-1.45, 0, -0.75); u.legR.rotation.set(-1.45, 0, 0.75); u.body.position.y = -0.3; u.armL.rotation.set(-0.55, 0, 0.35); u.armR.rotation.set(-0.55, 0, -0.35); u.head.rotation.x = 0.12; u.body.rotation.z = 0; u.body.position.y += Math.sin(e * 1.4) * 0.01; }
        if (emote.k === 'mo') { u.armR.rotation.x = -1.0 - Math.abs(Math.sin(e * 9)) * 0.45; u.armL.rotation.x = -0.9; u.armL.rotation.z = 0.15; u.legL.rotation.x = u.legR.rotation.x = -1.45; u.body.position.y = -0.18; }
      }
    }

    var player = chibi({ top: 0xff8fb8, bot: 0x5a6ad8, hair: 0x4a3226, shoe: 0xffffff, bun: true, uniq: true });
    var pr = new THREE.Group(); player.userData.armR.add(pr); pr.visible = false;   /* cần câu */
    mesh(G.cyl, mat(0x8a5f3c), 0, -0.25, 0.9, 0.025, 1.9, 0.025, pr).rotation.x = Math.PI / 2 - 0.5;
    var cat = (function () {
      var g = new THREE.Group(), fur = mat(0xffb86b), wh = mat(0xfff4e6);
      mesh(G.cap, fur, 0, 0.28, 0, 0.17, 0.22, 0.17, g).rotation.x = Math.PI / 2;
      var hd = new THREE.Group(); hd.position.set(0, 0.48, 0.24); g.add(hd);
      mesh(G.sph, fur, 0, 0, 0, 0.2, 0.18, 0.18, hd); mesh(G.sph, wh, 0, -0.05, 0.12, 0.1, 0.07, 0.07, hd);
      [-1, 1].forEach(function (s) { mesh(G.cone, fur, s * 0.1, 0.17, 0, 0.06, 0.12, 0.06, hd); mesh(CG.eye, eyeM, s * 0.075, 0.03, 0.16, 0.6, 0.75, 0.5, hd, false); });
      var tail = mesh(G.cap, fur, 0, 0.42, -0.3, 0.04, 0.12, 0.04, g); tail.rotation.x = -0.6;
      [[-0.09, 0.14], [0.09, 0.14], [-0.09, -0.14], [0.09, -0.14]].forEach(function (p) { mesh(G.cyl, wh, p[0], 0.08, p[1], 0.04, 0.16, 0.04, g); });
      var sh = mesh(G.disc, shadowM, 0, 0.03, 0, 0.26, 0.26, 0.26, g, false); sh.rotation.x = -Math.PI / 2;
      g.userData = { tail: tail, head: hd, hop: 0 }; scene.add(g); return g;
    })();

    /* vị trí bắt đầu / khôi phục khi quay về từ trang khác */
    var P = { x: 0, z: 13, h: Math.PI, speed: 0, y: 0, vy: 0 }, yaw = 0, pitch = 0.5, dist = mobile ? 11.5 : 10.5, restored = false;
    try { var sv = JSON.parse(piSS('pi-pos') || 'null'); if (sv && Date.now() - sv.t < 1800e3) { P.x = sv.x; P.z = sv.z; P.h = sv.h; yaw = sv.yaw || 0; restored = true; } } catch (e) {}
    piSS('pi-pos', null);
    api.savePos = function () { var bx = P.x - Math.sin(P.h) * 1.6, bz = P.z - Math.cos(P.h) * 1.6; piSS('pi-pos', JSON.stringify({ x: bx, z: bz, h: P.h + Math.PI, yaw: yaw, t: Date.now() })); };
    player.position.set(P.x, 0, P.z); cat.position.set(P.x + 1, 0, P.z + 1);

    /* dân làng */
    var LOOKS = [
      { top: 0x8fd8ff, bot: 0xffffff, hair: 0x2a1a14 }, { top: 0xffd166, bot: 0x6b5bd6, hair: 0xd98a4a, skirt: true },
      { top: 0xb89bff, bot: 0x3a3a5a, hair: 0x1a1a24, ears: true }, { top: 0x7be08a, bot: 0x4a6ad8, hair: 0xf2d08a, bun: true },
      { top: 0xff9f6b, bot: 0x2a2a44, hair: 0x5a3a2a }, { top: 0xffffff, bot: 0xff8fb8, hair: 0xff9fc8, skirt: true }
    ];
    var npcs = LOOKS.slice(0, mobile ? 4 : 6).map(function (lk, i) {
      var n = chibi(lk), a = rnd() * Math.PI * 2, r = 4 + rnd() * 6;
      n.position.set(Math.sin(a) * r, 0, -Math.cos(a) * r);
      if (blocked(n.position.x, n.position.z, 0.3)) n.position.set(-3 + i, 0, 6.5);
      n.userData.goal = null; n.userData.wait = rnd() * 3; n.userData.h = rnd() * 6; n.userData.emote = null; n.userData.name = ['Mai', 'Tuấn', 'Linh', 'Khoa', 'Vy', 'Bảo'][i];
      interact.push({ kind: 'npc', npc: n, r: 1.8, label: 'Chào', icon: '👋', get x() { return n.position.x; }, get z() { return n.position.z; } });
      return n;
    });
    /* sư thầy đi dạo sân chùa */
    var monk = chibi({ top: 0xd99a32, bot: 0xd99a32, hair: 0xffd9c2, bald: true, skirt: true, shoe: 0x6a4a30 });
    monk.userData.route = [[0, 14.2], [0, 11.4], [-3.2, 0.9], [-3.2, -3.2], [3.2, -3.2], [3.2, 0.9], [0, 11.4]].map(function (q) { return TL(q[0], q[1]); });
    monk.userData.i = 0; monk.userData.wait = 0; var m0 = monk.userData.route[0]; monk.position.set(m0[0], 0, m0[1]);
    interact.push({ kind: 'monk', r: 1.9, label: 'Chào sư thầy', icon: '🙏', get x() { return monk.position.x; }, get z() { return monk.position.z; } });
    function npcGoal() {
      for (var i = 0; i < 30; i++) {
        var a = rnd() * Math.PI * 2, r = rnd() < 0.6 ? 4 + rnd() * 5 : 10 + rnd() * 14, x = Math.sin(a) * r, z = -Math.cos(a) * r;
        if (!blocked(x, z, 0.5) && onPath(x, z)) return [x, z];
      }
      return [0, 6];
    }

    /* ---------------- bong bóng HTML trên đầu ---------------- */
    var bubbles = [];
    function bubble(obj, html, secs, cls, onclick) {
      bubbles.filter(function (b) { return b.obj === obj; }).forEach(function (b) { b.el.remove(); b.dead = true; });
      var e = document.createElement(onclick ? 'button' : 'div'); e.className = 'pi-bub ' + (cls || ''); e.innerHTML = html;
      if (onclick) { e.type = 'button'; e.onclick = onclick; }
      bubblesEl.appendChild(e); var b = { obj: obj, el: e, until: performance.now() + secs * 1000, h: obj === player ? 2.05 : 2.0 }; bubbles.push(b); return b;
    }
    var v3 = new THREE.Vector3();
    function placeBubbles() {
      var now = performance.now(), W = stage.clientWidth, H = stage.clientHeight;
      bubbles = bubbles.filter(function (b) {
        if (b.dead) return false;
        if (now > b.until) { b.el.classList.add('out'); setTimeout(function () { b.el.remove(); }, 300); return false; }
        v3.set(b.obj.position.x, b.obj.position.y + b.h, b.obj.position.z).project(camera);
        if (v3.z > 1) { b.el.style.opacity = 0; return true; }
        b.el.style.opacity = ''; b.el.style.transform = 'translate(' + ((v3.x + 1) / 2 * W) + 'px,' + ((1 - v3.y) / 2 * H) + 'px) translate(-50%,-100%)';
        return true;
      });
    }
    /* dân làng kể confession */
    var tellIdx = 0, tellT = 4;
    function npcTell() {
      var list = piFeed(5); if (!list.length || !npcs.length) return;
      var n = npcs[tellIdx % npcs.length], c = list[tellIdx % list.length]; tellIdx++;
      var t = c.body.length > 70 ? c.body.slice(0, 68) + '…' : c.body;
      bubble(n, '<b>' + piEsc(n.userData.name) + ' kể ' + piEsc(c.no) + '</b>' + piEsc(t) + '<em>Chạm để đọc</em>', 7, 'tell', function () { quest('read'); setOpen(false, false); setTimeout(function () { piFlash(c.id); }, 80); });
    }

    /* ---------------- va chạm & di chuyển ---------------- */
    var R = 0.32;
    function moveBy(dx, dz) {
      var nx = P.x + dx, nz = P.z + dz;
      if (!blocked(nx, nz, R)) { P.x = nx; P.z = nz; return true; }
      if (!blocked(nx, P.z, R)) { P.x = nx; return false; }
      if (!blocked(P.x, nz, R)) { P.z = nz; return false; }
      return false;
    }

    /* ---------------- trạng thái người chơi ---------------- */
    var keys = {}, joy = { x: 0, y: 0, on: false }, path = [], pathAfter = null, emote = null, sitting = null, fishing = null, near = null;
    function stopActs() { if (sitting) { sitting = null; } if (fishing) endFish(); if (zen) endZen(); emote = null; }
    /* đường đi: theo đường lát hướng tâm vào vòng quảng trường, vòng quanh đài phun nước, rồi ra đường lát của đích */
    function segD(a, b) { var vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1, k = Math.max(0, Math.min(1, -(a[0] * vx + a[1] * vz) / L2)); return Math.hypot(a[0] + vx * k, a[1] + vz * k); }
    function route(sx, sz, tx, tz) {
      var wp = [], pa = Math.atan2(sx, -sz), ta = Math.atan2(tx, -tz), pr0 = Math.hypot(sx, sz), tr = Math.hypot(tx, tz), RING = 7.6;
      var dA = Math.abs(((ta - pa + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (pr0 > RING + 0.6 && tr > RING + 0.6 && dA < 20 * D2R) return [[tx, tz]];
      var cur = [sx, sz];
      if (pr0 > RING + 0.6) { cur = polar(pa, RING); wp.push(cur); }
      var dest = tr > RING + 0.6 ? polar(ta, RING) : [tx, tz];
      if (segD(cur, dest) < 3.6) {
        var ca = Math.atan2(cur[0], -cur[1]), da = Math.atan2(dest[0], -dest[1]), diff = ((da - ca + Math.PI * 3) % (Math.PI * 2)) - Math.PI, steps = Math.max(2, Math.ceil(Math.abs(diff) / (40 * D2R)));
        for (var i = 1; i < steps; i++) wp.push(polar(ca + diff * i / steps, RING));
      }
      if (tr > RING + 0.6) wp.push(dest);
      wp.push([tx, tz]); return wp;
    }
    /* trong Đảo Chùa: hồ sen chắn giữa, chỉ qua được bằng cầu đá ở trục giữa */
    function tRoute(f, t) {
      var pts = [], cur = f, band = function (p) { return p[1] > 1.1 && p[1] < 10.9 && Math.abs(p[0]) > 1.2 && Math.abs(p[0]) < 5.2; };
      if (band(cur)) { cur = [cur[0], 1.0]; pts.push(cur); }
      var pre = band(t) ? [t[0], 1.0] : null, a = pre || t;
      var cross = function (p, q) { return (p[1] <= 1.1) !== (q[1] <= 1.1) && (Math.abs(p[0]) < 5.2 || Math.abs(q[0]) < 5.2); };
      if (cross(cur, a)) { pts.push([0, Math.min(cur[1], 15.6)]); pts.push([0, Math.min(a[1], 15.6)]); }
      if (pre) pts.push(pre); pts.push(t); return pts;
    }
    function where(x, z) { return onTempleT(x, z, 0) ? 'isl' : onBridgeT(x, z, 0) ? 'br' : 'main'; }
    function walkTo(tx, tz, after) {
      closePanel(); stopActs();
      var A = polar(TA, 30.2), Bl = [0, 16.2], B = TL(Bl[0], Bl[1]), fw = where(P.x, P.z), tw = where(tx, tz), wp;
      var tl = function (list) { return list.map(function (q) { return TL(q[0], q[1]); }); };
      if (fw === 'main' && tw === 'main') wp = route(P.x, P.z, tx, tz);
      else if (fw === 'main') wp = route(P.x, P.z, A[0], A[1]).concat(tw === 'br' ? [[tx, tz]] : [B].concat(tl(tRoute(Bl, TLoc(tx, tz)))));
      else if (fw === 'br') wp = tw === 'br' ? [[tx, tz]] : tw === 'isl' ? [B].concat(tl(tRoute(Bl, TLoc(tx, tz)))) : [A].concat(route(A[0], A[1], tx, tz));
      else wp = tw === 'isl' ? tl(tRoute(TLoc(P.x, P.z), TLoc(tx, tz))) : tl(tRoute(TLoc(P.x, P.z), Bl)).concat(tw === 'br' ? [[tx, tz]] : [A].concat(route(A[0], A[1], tx, tz)));
      path = wp; pathAfter = after || null; marker.position.set(tx, 0.07, tz); markM.opacity = 0.9;
    }
    function stopPath() { path = []; pathAfter = null; markM.opacity = 0; }
    var markM = keep(new THREE.MeshBasicMaterial({ color: 0xff6b9a, transparent: true, opacity: 0, depthWrite: false }));
    var marker = mesh(keep(new THREE.RingGeometry(0.28, 0.42, 30)), markM, 0, 0.07, 0, null, null, null, null, false); marker.rotation.x = -Math.PI / 2;

    function doEmote(k) {
      if (fishing) endFish(); sitting = null;
      emote = { k: k, t: 0, dur: k === 'dance' ? 3.2 : 2.2 };
      var ic = { wave: '👋', dance: '🎵', heart: '❤️', cry: '😭' }[k];
      bubble(player, '<span class="big">' + ic + '</span>', 2.2, 'emo');
      if (k === 'heart') hearts(player.position);
      if (k === 'wave') {
        var n = nearestNpc(4); if (n) { quest('wave'); setTimeout(function () { n.userData.emote = { k: 'wave', t: 0, dur: 2 }; n.userData.face = Math.atan2(P.x - n.position.x, P.z - n.position.z); bubble(n, pick(['Chào ' + S.name + ' 👋', 'Hii 😊', 'Chào bạn nha!']), 2.6); }, 450); }
      }
      w.classList.remove('emo-on');
    }
    function nearestNpc(maxD) { var best = null, bd = maxD; npcs.forEach(function (n) { var d = Math.hypot(n.position.x - P.x, n.position.z - P.z); if (d < bd) { bd = d; best = n; } }); return best; }
    var heartsArr = [];
    var heartGeo = (function () { var s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-1, 0.2, -0.5, 0.9, 0, 0.35); s.bezierCurveTo(0.5, 0.9, 1, 0.2, 0, -0.5); var g = keep(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false })); g.center(); return g; })();
    var heartM = keep(new THREE.MeshBasicMaterial({ color: 0xff5d8f, transparent: true }));
    function hearts(pos) { for (var i = 0; i < 6; i++) { var h = mesh(heartGeo, heartM, pos.x + (rnd() - 0.5), 1.6, pos.z + (rnd() - 0.5), 0.25, 0.25, 0.25, null, false); h.userData = { v: 1 + rnd(), t: 0, dx: (rnd() - 0.5) * 0.6 }; heartsArr.push(h); } }
    var puffs = [], puffM = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false })), puffT = 0;
    function puff(x, z) { var p = mesh(G.sph, puffM, x, 0.12, z, 0.12, 0.12, 0.12, null, false); p.userData.t = 0; puffs.push(p); }

    /* câu cá */
    var bob = mesh(G.sph, mat(0xff5d6b), 0, -5, 0, 0.12, 0.12, 0.12, null, false), lineM = keep(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
    var lineG = keep(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()])), fline = new THREE.Line(lineG, lineM); fline.visible = false; scene.add(fline);
    var tip = new THREE.Vector3();
    function startFish() {
      stopPath(); sitting = null; P.x = 0; P.z = 39.2; P.h = 0;
      var dy0 = ((Math.PI - yawG) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; yawG += dy0; pitchG = 0.42;   /* camera ra sau lưng, nhìn ra biển */
      fishing = { ph: 'cast', t: 0, wait: 2 + rnd() * 3.5 }; pr.visible = true; emote = { k: 'fish', t: 0, dur: 1e9 };
      bubble(player, 'Thả câu… chờ phao chìm rồi bấm <b>Giật!</b>', 2.4, 'tip');
    }
    function endFish() { fishing = null; pr.visible = false; bob.position.y = -5; fline.visible = false; if (emote && emote.k === 'fish') emote = null; }
    function reel() {
      if (!fishing) return;
      if (fishing.ph === 'bite') {
        var tot = PI_FISH.reduce(function (a, f) { return a + f[2]; }, 0), r = rnd() * tot, f = PI_FISH[0];
        for (var i = 0; i < PI_FISH.length; i++) { r -= PI_FISH[i][2]; if (r <= 0) { f = PI_FISH[i]; break; } }
        S.fish[f[0]] = (S.fish[f[0]] || 0) + 1; earn(f[1], f[0] === 'Cá voi con' ? 2 : 0);
        var rare = f[1] >= 35;
        toast((rare ? '✨ HIẾM! ' : '') + 'Câu được <b>' + f[0] + '</b> +' + f[1] + '<i class="pi-c"></i>' + (f[0] === 'Cá voi con' ? ' +2💎' : ''), rare ? 'big' : 'good');
        bubble(player, '<span class="big">' + (f[0] === 'Chiếc dép lào' ? '🩴' : f[0] === 'Cá voi con' ? '🐋' : '🐟') + '</span>', 2, 'emo');
        quest('fish'); endFish(); emote = { k: 'heart', t: 0, dur: 1.4 };
      } else if (fishing.ph === 'wait') { toast('Giật sớm quá, cá chạy mất 😅'); endFish(); }
    }

    /* hành động theo ngữ cảnh */
    function doAction() {
      if (fishing) { reel(); return; }
      if (zen) { bead(); return; }
      if (!near) return;
      if (near.kind === 'zone') { P.h = near.zone.face; zonePanel(near.zone); }
      else if (near.kind === 'board') boardPanel();
      else if (near.kind === 'ai') aiPanel();
      else if (near.kind === 'bench') { stopPath(); sitting = near.b; P.x = near.b.x; P.z = near.b.z; P.h = near.b.h; }
      else if (near.kind === 'fish') startFish();
      else if (near.kind === 'npc') { P.h = Math.atan2(near.npc.position.x - P.x, near.npc.position.z - P.z); doEmote('wave'); }
      else templeAction(near);
    }

    /* =================== Đảo Chùa: công đức, âm thanh, hành động =================== */
    var zen = null, sweeping = false, cds = {}, zenEl = $('.pi-zen'), templeIn = false;
    function td() { if (!S.td || S.td.d !== piToday()) S.td = { d: piToday(), bows: 0, beads: 0, mo: 0, got: [] }; return S.td; }
    function cd(k, secs) { var n = performance.now(); if (cds[k] && n < cds[k]) return false; cds[k] = n + secs * 1000; return true; }
    function merit(n, obj) { n = Math.max(1, Math.round(n * (api.mul || 1))); S.merit += n; save(); hud(); bubble(obj || player, '<span class="mer">🪷 +' + n + '</span>', 1.3, 'emo'); }
    function bonus(id, n, text) { var d = td(); if (d.got.indexOf(id) >= 0) return; d.got.push(id); S.merit += n; earn(Math.round(n / 2), 0); toast('🪷 ' + text + ' · +' + n + ' công đức', 'big'); }
    function sound(kind) {
      try {
        var A = api.ac || (api.ac = new (window.AudioContext || window.webkitAudioContext)()); if (A.state === 'suspended') A.resume();
        var t0 = A.currentTime, parts = kind === 'bell' ? [[147, 0.3, 6], [294, 0.14, 4.5], [441, 0.07, 3], [622, 0.05, 2.2], [880, 0.03, 1.2]] : [[690, 0.32, 0.13], [1380, 0.07, 0.06]];
        parts.forEach(function (q) { var o = A.createOscillator(), g = A.createGain(); o.type = kind === 'bell' ? 'sine' : 'triangle'; o.frequency.value = q[0]; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(q[1], t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + q[2]); o.connect(g); g.connect(A.destination); o.start(t0); o.stop(t0 + q[2] + 0.05); });
      } catch (e) {}
    }
    function faceHall() { P.h = Math.atan2(TDIR[0], TDIR[1]); }
    function templeAction(it) {
      if (EXT && EXT.action(it)) return;
      var d = td();
      if (it.kind === 'incense') {
        if (!cd('incense', 12)) { bubble(player, 'Hương đang cháy, thành tâm là đủ 🙏', 2, 'tip'); return; }
        faceHall(); emote = { k: 'bow', t: 0, dur: 1.6 }; T.sticks.visible = true; T.incenseUntil = performance.now() + 60000; d.incense = (d.incense || 0) + 1; save();
        setTimeout(function () { merit(10); quest('incense'); }, 700);
      } else if (it.kind === 'lantern') lanternPanel();
      else if (it.kind === 'bell') {
        if (!cd('bell', 4)) return; T.bellSwing = 1; sound('bell'); d.bell = (d.bell || 0) + 1; save(); bubble(player, '🔔 Boong… boong…', 2.4, 'tip'); merit(2);
      } else if (it.kind === 'xam') xamPanel();
      else if (it.kind === 'bow') {
        if (emote && emote.k === 'bow' && emote.t < 1.3) return;
        faceHall(); emote = { k: 'bow', t: 0, dur: 1.5 }; d.bows++; save();
        setTimeout(function () { merit(1); bubble(player, '🙏 ' + d.bows + ' / 27 lạy', 1.4, 'tip'); if (d.bows >= 27) bonus('bows', 30, 'Lạy đủ 27 lạy'); }, 750);
      } else if (it.kind === 'mo') {
        faceHall(); emote = { k: 'mo', t: 0, dur: 0.5 }; sound('mo'); d.mo++; save();
        T.mo.scale.setScalar(1.12); setTimeout(function () { T.mo.scale.setScalar(1); }, 90);
        if (d.mo % 9 === 0) merit(1); bubble(player, '🪘 ' + d.mo + ' / 108 tiếng mõ', 0.9, 'tip');
        if (d.mo >= 108) bonus('mo', 30, 'Gõ đủ 108 tiếng mõ');
      } else if (it.kind === 'zen') startZen();
      else if (it.kind === 'broom') {
        sweeping = !sweeping; T.broomProp.visible = !sweeping; handBroom.visible = sweeping;
        toast(sweeping ? '🧹 Đi tới chỗ có lá rụng để quét. Bấm lại để cất chổi.' : 'Đã cất chổi');
      } else if (it.kind === 'tinfo') infoPanel();
      else if (it.kind === 'monk') {
        P.h = Math.atan2(monk.position.x - P.x, monk.position.z - P.z); emote = { k: 'bow', t: 0, dur: 1.4 };
        monk.userData.wait = 4; monk.userData.face = Math.atan2(P.x - monk.position.x, P.z - monk.position.z); monk.userData.emote = { k: 'bow', t: 0, dur: 1.4 };
        setTimeout(function () { bubble(monk, piEsc(pick(PI_MONK)), 3.6); }, 500); quest('wave');
      }
    }
    /* thiền + lần tràng hạt */
    function startZen() { stopPath(); zen = { t: 0, tick: 0 }; P.x = T.zenSpot[0]; P.z = T.zenSpot[1]; var c = TL(0, -0.6); P.h = Math.atan2(c[0] - P.x, c[1] - P.z); emote = { k: 'zen', t: 0, dur: 1e9 }; zenEl.classList.add('on'); bubble(player, 'Hít sâu… thở ra chậm… 🧘', 3, 'tip'); }
    function endZen() { if (!zen) return; zen = null; zenEl.classList.remove('on'); if (emote && emote.k === 'zen') emote = null; }
    function bead() { var d = td(); d.beads++; save(); if (d.beads % 9 === 0) merit(1); zenEl.querySelector('span').textContent = '📿 ' + (d.beads % 108 || (d.beads ? 108 : 0)) + '/108'; if (d.beads >= 108) bonus('beads', 30, 'Lần trọn một chuỗi 108 hạt'); }
    var handBroom = new THREE.Group(); player.userData.armR.add(handBroom); handBroom.visible = false; handBroom.position.set(0, -0.3, 0.15); handBroom.rotation.x = 0.9;
    mesh(G.cyl, mat(0x9a6a3a), 0, -0.3, 0, 0.025, 1.2, 0.025, handBroom); mesh(G.cone, mat(0xd9b86a), 0, -0.95, 0, 0.15, 0.32, 0.15, handBroom).rotation.x = Math.PI;
    if (td().got.indexOf('sweep') >= 0) T.leaves.forEach(function (l) { l.visible = false; });
    /* đèn hoa đăng */
    var lanT = (function () { var c = cnv(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,240,190,1)'); g.addColorStop(0.4, 'rgba(255,190,90,.7)'); g.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return tex(c); })();
    function addLantern(text, fresh) {
      var g = new THREE.Group(); scene.add(g);
      mesh(keep(new THREE.ConeGeometry(0.26, 0.16, 8)), mat(0xff9fc8, { flat: true }), 0, 0.05, 0, null, null, null, g, false).rotation.x = Math.PI;
      mesh(G.box, keep(new THREE.MeshBasicMaterial({ color: 0xffe2a0 })), 0, 0.2, 0, 0.14, 0.2, 0.14, g, false);
      var sp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: lanT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); sp.scale.setScalar(0.9); sp.position.y = 0.25; g.add(sp);
      var a = rnd() * Math.PI * 2, r = 2.0 + rnd() * 1.9, lx = Math.sin(a) * r; if (Math.abs(lx) < 1.7) lx = (lx < 0 ? -1 : 1) * (1.7 + rnd());
      var goal = TL(lx, 6 + Math.cos(a) * r), st = TL(0, 6 + (rnd() - 0.5));
      g.position.set(fresh ? st[0] : goal[0], 0.04, fresh ? st[1] : goal[1]); g.userData = { goal: goal, ph: rnd() * 6, text: text };
      T.lanterns.push(g); if (T.lanterns.length > 14) { var old = T.lanterns.shift(); scene.remove(old); }
      return g;
    }
    S.wishes.slice(-12).forEach(function (wv) { addLantern(wv.text, false); });
    function lanternPanel() {
      showPanel('<div class="pi-ph"><span>🏮</span><div><small>Hồ sen</small><h3>Thả đèn hoa đăng</h3></div></div>' +
        '<p class="pi-say">Viết một điều ước nhỏ, đèn sẽ trôi trên hồ sen. Lời nguyện chỉ lưu trên máy bạn.</p>' +
        '<input class="pi-wish" maxlength="60" placeholder="Ví dụ: Cả nhà bình an, thi qua hết môn…">' +
        '<button type="button" class="go">🏮 Thả đèn<i>›</i></button>', 'lantern');
      var inp = panel.querySelector('.pi-wish'); inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') panel.querySelector('.go').click(); });
      setTimeout(function () { inp.focus(); }, 50);
      panel.querySelector('.go').onclick = function () {
        var t = inp.value.trim().slice(0, 60) || 'Bình an'; S.wishes.push({ text: t, t: Date.now() }); S.wishes = S.wishes.slice(-12); save();
        closePanel(); var l = addLantern(t, true); bubble(l, '🏮 ' + piEsc(t), 4.5, 'me'); merit(5); toast('🏮 Đèn hoa đăng đã trôi trên hồ sen', 'good');
      };
    }
    function xamPanel() {
      showPanel('<div class="pi-ph"><span>🎋</span><div><small>Ống xăm</small><h3>Xin một quẻ</h3></div></div><div class="pi-xam"><div class="pi-xam-tube">🎋</div><p>Đang lắc ống xăm…</p></div>', 'xam');
      if (T.xam) T.xamShake = 1.2;
      setTimeout(function () {
        if (panelOn !== 'xam') return;
        var q = PI_XAM[(rnd() * PI_XAM.length) | 0], no = 1 + ((rnd() * 99) | 0);
        panel.querySelector('.pi-xam').innerHTML = '<div class="pi-xam-card"><small>Quẻ số ' + no + ' · ' + piEsc(q[0]) + '</small><p>' + piEsc(q[1]) + '</p></div><p class="pi-note">Quẻ vui để thư giãn, không phải lời tiên tri 😊</p>';
        bonus('xam', 5, 'Xin xăm đầu ngày');
      }, 1300);
    }
    function infoPanel() {
      showPanel('<div class="pi-ph"><span>🛕</span><div><small>Đảo Chùa · Chùa An Lạc</small><h3>Có gì ở đây?</h3></div></div>' +
        '<ul class="pi-list"><li>🪔 <b>Thắp hương</b> ở lư hương đồng: +10 công đức</li><li>🏮 <b>Thả đèn hoa đăng</b> kèm điều ước trên hồ sen</li><li>🔔 <b>Thỉnh chuông</b> ở gác chuông, 🎋 <b>xin xăm</b> ở gác trống</li>' +
        '<li>🙏 <b>Lạy Phật</b> 27 lạy, 🪘 <b>gõ mõ</b> 108 tiếng trong Chánh điện</li><li>🧘 <b>Ngồi thiền</b> dưới cây bồ đề, lần <b>tràng hạt</b> 108 hạt</li><li>🧹 <b>Quét lá</b> sân chùa · chào sư thầy</li></ul>' +
        '<p class="pi-note">Đảo được dựng theo cảm hứng từ Chùa Online, một trang đi chùa 3D trực tuyến. Công đức ở đây chỉ lưu trên máy bạn.</p>' +
        '<button type="button" class="go alt">🌐 Ghé Chùa Online thật (trang ngoài)<i>↗</i></button>', 'info');
      panel.querySelector('.go').onclick = function () { window.open('https://chuaonline.org/', '_blank', 'noopener'); };
    }
    var smokeT = (function () { var c = cnv(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return tex(c); })();
    var smokeAcc = 0, burnerW = TL(0, -0.6);
    function templeStep(dt, t) {
      var inside = onTempleT(P.x, P.z, 0) || onBridgeT(P.x, P.z, 0) && P.x * TDIR[0] + P.z * TDIR[1] > 40;
      if (inside !== templeIn) { templeIn = inside; w.classList.toggle('at-temple', inside); if (inside && !cds.welcome) { cds.welcome = 1; toast('🪷 Đến Đảo Chùa · đi nhẹ, nói khẽ nhé', 'good'); } }
      if (Math.hypot(P.x - TC[0], P.z - TC[1]) > 60 && !inside) return;
      T.koi.forEach(function (k) { var u = k.userData; u.a += u.v * dt; var lx = Math.sin(u.a) * u.r, lz = 6 + Math.cos(u.a) * u.r; if (Math.abs(lx) < 1.5) lx = lx < 0 ? -1.5 : 1.5; k.position.set(lx, 0.02, lz); k.rotation.y = u.a + (u.v > 0 ? Math.PI / 2 : -Math.PI / 2); });
      T.lanterns.forEach(function (l) { var u = l.userData; l.position.x += (u.goal[0] - l.position.x) * dt * 0.25; l.position.z += (u.goal[1] - l.position.z) * dt * 0.25; l.position.y = 0.05 + Math.sin(t * 1.5 + u.ph) * 0.025; l.rotation.y += dt * 0.2; });
      if (T.bellSwing > 0) { T.bellSwing = Math.max(0, T.bellSwing - dt * 0.35); T.bell.rotation.x = Math.sin(t * 6) * 0.25 * T.bellSwing; }
      if (T.xamShake > 0) { T.xamShake -= dt; T.xam.rotation.z = Math.sin(t * 40) * 0.18 * Math.min(1, T.xamShake); } else if (T.xam) T.xam.rotation.z = 0;
      var ql = TLoc(P.x, P.z), under = ql[1] < -8.4 && ql[1] > -15 && Math.abs(ql[0]) < 6.6;
      T.hallMats.forEach(function (m) { m.opacity += ((under ? 0.18 : 1) - m.opacity) * Math.min(1, dt * 6); m.depthWrite = m.opacity > 0.95; });
      T.halo.rotation.z += dt * 0.3; T.candles.forEach(function (c, i) { c.scale.y = 0.08 * (1 + Math.sin(t * 13 + i * 2) * 0.18); });
      var lit = performance.now() < T.incenseUntil; T.sticks.visible = lit;
      if (lit) { smokeAcc += dt; if (smokeAcc > 0.18) { smokeAcc = 0; var sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, transparent: true, depthWrite: false, opacity: 0.5 })); sm.position.set(burnerW[0] + (rnd() - 0.5) * 0.2, 2.2, burnerW[1]); sm.scale.setScalar(0.35); sm.userData.t = 0; scene.add(sm); T.smoke.push(sm); } }
      T.smoke = T.smoke.filter(function (s0) { s0.userData.t += dt; var k = s0.userData.t / 3.2; s0.position.y += dt * 0.8; s0.position.x += Math.sin(t + s0.userData.t * 2) * dt * 0.15; s0.scale.setScalar(0.35 + k * 1.3); s0.material.opacity = 0.5 * (1 - k); if (k >= 1) { scene.remove(s0); s0.material.dispose(); return false; } return true; });
      /* sư thầy */
      var mu = monk.userData, sp = 0;
      if (mu.emote) { mu.emote.t += dt; if (mu.emote.t > mu.emote.dur) mu.emote = null; }
      if (mu.wait > 0) { mu.wait -= dt; if (mu.face != null) monk.rotation.y = angLerp(monk.rotation.y, mu.face, dt * 6); }
      else { mu.face = null; var gq = mu.route[mu.i], gx = gq[0] - monk.position.x, gz = gq[1] - monk.position.z, gd = Math.hypot(gx, gz);
        if (gd < 0.25) { mu.i = (mu.i + 1) % mu.route.length; mu.wait = 2 + rnd() * 3; }
        else if (Math.hypot(monk.position.x - P.x, monk.position.z - P.z) > 0.9) { sp = 1.1; monk.position.x += gx / gd * sp * dt; monk.position.z += gz / gd * sp * dt; monk.rotation.y = angLerp(monk.rotation.y, Math.atan2(gx, gz), dt * 6); } }
      animChibi(monk, sp, dt, t, mu.emote, false);
      /* thiền */
      if (zen) {
        zen.t += dt; zen.tick += dt; P.x = T.zenSpot[0]; P.z = T.zenSpot[1];
        if (zen.tick >= 20) { zen.tick = 0; merit(1); }
        var mm = Math.floor(zen.t / 60), ss = Math.floor(zen.t % 60); zenEl.querySelector('b').textContent = '🧘 ' + (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
        if (zen.t >= 300) bonus('zen', 30, 'Thiền đủ 5 phút');
      }
      /* quét lá */
      if (sweeping) {
        var u2 = player.userData, sw = P.speed > 0.1 ? 1 : 0.35; u2.armR.rotation.x = -0.6 + Math.sin(t * 9) * 0.45 * sw; u2.armL.rotation.x = -0.6 + Math.sin(t * 9) * 0.45 * sw;
        var left = 0;
        T.leaves.forEach(function (l) { if (!l.visible) return; l.getWorldPosition(tmpV); if (Math.hypot(tmpV.x - P.x, tmpV.z - P.z) < 1.0) { l.visible = false; puff(tmpV.x, tmpV.z); } else left++; });
        if (!left) { sweeping = false; handBroom.visible = false; T.broomProp.visible = true; bonus('sweep', 15, 'Quét sạch sân chùa'); merit(3); }
      }
    }
    var tmpV = new THREE.Vector3();
    /* phần mở rộng Đảo Chùa (temple.js): nhiệm vụ, cửa hàng, túi đồ, cấp độ, linh thú, lễ hội, trò chơi, nhân vật… */
    var EXT = null;
    function moTap() { var d = td(); emote = { k: 'mo', t: 0, dur: 0.5 }; sound('mo'); d.mo++; save(); T.mo.scale.setScalar(1.12); setTimeout(function () { T.mo.scale.setScalar(1); }, 90); if (d.mo % 9 === 0) merit(1); if (d.mo >= 108) bonus('mo', 30, 'Gõ đủ 108 tiếng mõ'); return d.mo; }
    if (window.PI_TEMPLE_EXT) {
      try {
        EXT = window.PI_TEMPLE_EXT({
          THREE: THREE, scene: scene, camera: camera, w: w, $: $, S: S, save: save, hud: hud, toast: toast, earn: earn, quest: quest, bubble: bubble,
          showPanel: showPanel, closePanel: closePanel, panel: panel, isPanel: function () { return panelOn; }, setOpen: setOpen, touch: touch,
          mesh: mesh, mat: mat, G: G, keep: keep, cnv: cnv, tex: tex, rnd: rnd, pick: pick, sign: sign, T: T, TL: TL, TLoc: TLoc, TC: TC, TR: TR, TA: TA,
          onTemple: onTempleT, interact: interact, circ: circ, blocked: blocked, P: P, player: player, cat: cat, chibi: chibi, animChibi: animChibi, angLerp: function (a, b, k) { return angLerp(a, b, k); },
          merit: merit, bonus: bonus, td: td, sound: sound, moTap: moTap, faceHall: faceHall, walkTo: function (x, z, f) { walkTo(x, z, f); },
          setEmote: function (e) { emote = e; }, getEmote: function () { return emote; }, puff: puff, hearts: hearts, setMul: function (m) { api.mul = m; }, esc: piEsc, today: piToday
        });
      } catch (e) { EXT = null; if (window.console) console.warn('temple ext', e); }
    }
    function boardPanel() {
      var list = piFeed(4);
      showPanel('<div class="pi-ph"><span>📋</span><div><small>Quảng trường</small><h3>Bảng tin confession</h3></div></div>' +
        (list.length ? list.map(function (c, i) { return '<button type="button" class="go cfs" data-i="' + i + '"><b>' + piEsc(c.no) + '</b><span>' + piEsc(c.body.slice(0, 110)) + '</span></button>'; }).join('') : '<p class="pi-empty">Chưa có bài nào. Hãy là người đầu tiên!</p>') +
        '<div class="pi-row"><button type="button" class="go alt" data-h="#feed">Xem tất cả</button><button type="button" class="go alt" data-h="#gui-cfs">✍️ Gửi bài</button></div>', 'board');
      panel.querySelectorAll('.go.cfs').forEach(function (b) { b.onclick = function () { quest('read'); var c = list[+b.dataset.i]; setOpen(false, false); setTimeout(function () { piFlash(c.id); }, 80); }; });
      panel.querySelectorAll('[data-h]').forEach(function (b) { b.onclick = function () { if (b.dataset.h === '#feed') quest('read'); api.savePos(); setOpen(false, false); setTimeout(function () { piGo(b.dataset.h); }, 60); }; });
    }
    function aiPanel() {
      showPanel('<div class="pi-ph"><span>🤖</span><div><small>Robot Trợ lý</small><h3>Chào ' + piEsc(S.name) + '!</h3></div></div>' +
        '<p class="pi-say">Bíp bíp! Mình biết lịch học, quy chế, cách tính điểm của TGU. Hỏi mình bất cứ gì nhé.</p>' +
        '<button type="button" class="go">💬 Hỏi Trợ lý TGU<i>›</i></button>', 'ai');
      panel.querySelector('.go').onclick = function () { setOpen(false, false); setTimeout(function () { piGo('ai:'); }, 60); };
    }

    /* ---------------- điều khiển ---------------- */
    var onKey = function (e) {
      if (!open) return;
      var tg = e.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return;
      var down = e.type === 'keydown', k = (e.key || '').toLowerCase();
      if (down && k === 'escape') { if (panelOn || w.className.match(/(menu|map|emo|chat)-on/)) { closePanel(); closeAll(); e.preventDefault(); } return; }
      if (panelOn) return;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].indexOf(k) >= 0) {
        keys[k] = down; if (down && k !== 'shift') { stopPath(); if (sitting) sitting = null; if (fishing) endFish(); }
        if (k !== 'shift') e.preventDefault();
      }
      if (!down || e.repeat) return;
      if (k === ' ') { jump(); e.preventDefault(); }
      else if (k === 'e') { doAction(); e.preventDefault(); }
      else if (k === 'enter') { openChat(); e.preventDefault(); }
      else if (k === 'm') { closeAll(); w.classList.add('map-on'); }
      else if ('1234'.indexOf(k) >= 0 && k) doEmote(['wave', 'dance', 'heart', 'cry'][+k - 1]);
    };
    document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKey);
    var onBlur = function () { keys = {}; }; addEventListener('blur', onBlur);
    function jump() { if (P.y > 0.01 || sitting || fishing || panelOn) return; P.vy = 6.2; emote = null; puff(P.x, P.z); }
    $('.pi-jump').onclick = function () { jump(); };
    actBtn.onclick = function () { doAction(); };
    $('.pi-emo').onclick = function () { var on = !w.classList.contains('emo-on'); closeAll(); w.classList.toggle('emo-on', on); };
    w.querySelectorAll('.pi-emotes [data-e]').forEach(function (b) { b.onclick = function () { doEmote(b.dataset.e); }; });
    var chatF = $('.pi-chat'), chatI = chatF.querySelector('input');
    function openChat() { closeAll(); w.classList.add('chat-on'); setTimeout(function () { chatI.focus(); }, 30); }
    $('.pi-chatb').onclick = function () { if (w.classList.contains('chat-on')) w.classList.remove('chat-on'); else openChat(); };
    chatI.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') { w.classList.remove('chat-on'); chatI.blur(); } });
    chatF.onsubmit = function (e) {
      e.preventDefault(); var t = chatI.value.trim(); if (!t) { w.classList.remove('chat-on'); chatI.blur(); return; }
      chatI.value = ''; bubble(player, piEsc(t), 5, 'me');
      var n = nearestNpc(7); if (n) setTimeout(function () { n.userData.face = Math.atan2(P.x - n.position.x, P.z - n.position.z); n.userData.wait = 3; n.userData.goal = null; bubble(n, piEsc(pick(PI_REPLIES)), 3.5); }, 900);
      if (touch) { chatI.blur(); w.classList.remove('chat-on'); }
    };
    w.querySelectorAll('.pi-places [data-z]').forEach(function (b) {
      b.onclick = function () {
        w.classList.remove('map-on'); var id = b.dataset.z;
        if (id === 'temple') { var tg0 = TL(0, 13.6); walkTo(tg0[0], tg0[1], null); }
        else if (id === 'board') walkTo(0, -6, boardPanel);
        else if (id === 'pier') walkTo(0, 38.6, startFish);
        else if (id === 'ai') walkTo(3.0, 3.3, aiPanel);
        else { var z = PI_ZONES.filter(function (q) { return q.id === id; })[0]; walkTo(z.door[0], z.door[1], function () { P.h = z.face; zonePanel(z); }); }
      };
    });

    /* kéo xoay camera / chạm để đi */
    var drag = null, yawG = yaw, pitchG = pitch, distG = dist, pinch = null, ptrs = {};
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), gp = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
    el.addEventListener('pointerdown', function (e) {
      ptrs[e.pointerId] = [e.clientX, e.clientY];
      var ids = Object.keys(ptrs);
      if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), g: distG }; drag = null; return; }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
      closeAll();
    });
    el.addEventListener('pointermove', function (e) {
      if (ptrs[e.pointerId]) ptrs[e.pointerId] = [e.clientX, e.clientY];
      if (pinch) { var ids = Object.keys(ptrs); if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; distG = Math.max(6, Math.min(20, pinch.g * pinch.d / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])))); } return; }
      if (!drag || drag.id !== e.pointerId) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 7) drag.moved = true;
      if (drag.moved) { yawG -= dx * 0.0065; pitchG = Math.max(0.2, Math.min(1.15, pitchG + dy * 0.004)); }
    });
    function up(e) {
      delete ptrs[e.pointerId]; if (pinch) { if (Object.keys(ptrs).length < 2) pinch = null; drag = null; return; }
      if (!drag || drag.id !== e.pointerId) return; var was = drag; drag = null;
      if (was.moved || e.type === 'pointercancel' || intro < 0.85) return;
      var r = el.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera);
      if (!ray.ray.intersectPlane(gp, hit)) return;
      var z = null, bd = 4.5;
      PI_ZONES.forEach(function (q) { var c = polar(q.ang * D2R, q.d), d = Math.hypot(hit.x - c[0], hit.z - c[1]); if (d < bd) { bd = d; z = q; } });
      if (z) { walkTo(z.door[0], z.door[1], function () { P.h = z.face; zonePanel(z); }); return; }
      if (Math.hypot(hit.x, hit.z + 7.2) < 2) { walkTo(0, -6, boardPanel); return; }
      if (Math.abs(hit.x) < 1.2 && hit.z > 37) { walkTo(0, 38.6, startFish); return; }
      if (!blocked(hit.x, hit.z, R)) walkTo(hit.x, hit.z, null);
    }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', function (e) { e.preventDefault(); distG = Math.max(6, Math.min(20, distG + e.deltaY * 0.01)); }, { passive: false });
    var joyEl = $('.pi-joy');
    if (joyEl) {
      var knob = joyEl.querySelector('i'), jid = null, jc = null;
      var jm = function (e) { if (e.pointerId !== jid) return; var dx = e.clientX - jc[0], dy = e.clientY - jc[1], L = Math.hypot(dx, dy), mx = 48; if (L > mx) { dx *= mx / L; dy *= mx / L; } joy.x = dx / mx; joy.y = dy / mx; knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; };
      joyEl.addEventListener('pointerdown', function (e) { jid = e.pointerId; var r = joyEl.getBoundingClientRect(); jc = [r.left + r.width / 2, r.top + r.height / 2]; joy.on = true; stopPath(); sitting = null; if (fishing) endFish(); closeAll(); try { joyEl.setPointerCapture(jid); } catch (er) {} jm(e); e.preventDefault(); });
      joyEl.addEventListener('pointermove', jm);
      var je = function (e) { if (e.pointerId !== jid) return; jid = null; joy.on = false; joy.x = joy.y = 0; knob.style.transform = ''; };
      joyEl.addEventListener('pointerup', je); joyEl.addEventListener('pointercancel', je);
    }

    /* ---------------- ngày / đêm theo giờ thật ---------------- */
    var C_DAY = new THREE.Color(0xa6dcff), C_SET = new THREE.Color(0xffc3a0), C_NIGHT = new THREE.Color(0x26306a), tmpC = new THREE.Color();
    var nightK = 0;
    function dayNight() {
      var d = new Date(), h = d.getHours() + d.getMinutes() / 60;
      var day = Math.max(0, Math.sin((h - 6) / 12 * Math.PI)); /* 0 lúc 6h & 18h, 1 lúc 12h */
      var night = h < 5.5 || h > 18.8 ? 1 : h < 6.5 ? (6.5 - h) : h > 17.8 ? (h - 17.8) : 0; night = Math.min(1, night);
      nightK = night;
      tmpC.copy(C_DAY).lerp(C_SET, Math.max(0, 0.55 - day) * (1 - night)).lerp(C_NIGHT, night);
      scene.background.copy(tmpC); scene.fog.color.copy(tmpC).lerp(new THREE.Color(0xffffff), 0.12 * (1 - night));
      hemi.intensity = 1.35 - night * 0.75; hemi.color.set(night > 0.5 ? 0x9aa8ff : 0xffffff);
      sun.intensity = 2.2 * (0.25 + day * 0.75) * (1 - night * 0.8); sun.color.set(night > 0.5 ? 0x9fb4ff : day < 0.3 ? 0xffc79a : 0xfff1d6);
      stars.opacity = night * 0.9;
      nightMats.forEach(function (n) { n[0].emissiveIntensity = n[1] + (n[2] - n[1]) * night; });
      waterM.color.set(night > 0.5 ? 0x2f5d9a : 0x5fc8ec);
    }
    dayNight(); var dnT = 0;

    /* ---------------- vòng lặp ---------------- */
    function resize() {
      var wd = stage.clientWidth, ht = stage.clientHeight; if (!wd || !ht) return;
      renderer.setSize(wd, ht, false); camera.aspect = wd / ht; camera.fov = wd / ht < 0.8 ? 60 : 48; camera.updateProjectionMatrix();
    }
    var ro = new ResizeObserver(resize); ro.observe(stage); resize();
    var clock = new THREE.Clock(), raf = 0, slow = 0, intro = reduce ? 1 : 0, INTRO_T = restored ? 1.2 : 3.2;
    var camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), want = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3(), dirV = new THREE.Vector3(), ray2 = new THREE.Ray();
    var START = new THREE.Vector3(26, 34, 46), STARTL = new THREE.Vector3(0, 0, 0);
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function angLerp(a, b, k) { var d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; }
    var lastNear = null, hudT = 0;

    function step(dt, t) {
      var spd = reduce ? 0.4 : 1;
      /* nhập liệu */
      var ix = 0, iz = 0;
      if (!panelOn && intro > 0.8) {
        if (keys.w || keys.arrowup) iz -= 1; if (keys.s || keys.arrowdown) iz += 1;
        if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1;
        if (joy.on) { ix = joy.x; iz = joy.y; }
      }
      var mag = Math.min(1, Math.hypot(ix, iz)), run = keys.shift || (joy.on && mag > 0.9), dx = 0, dz = 0;
      if (mag > 0.1) {
        sitting = null; if (fishing) endFish(); if (zen) endZen(); if (emote && emote.k !== 'heart') emote = null;
        var fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
        dx = rx * ix - fx * iz; dz = rz * ix - fz * iz; var L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      } else if (path.length && !panelOn && intro > 0.8) {
        var tg = path[0], ddx = tg[0] - P.x, ddz = tg[1] - P.z, dd = Math.hypot(ddx, ddz);
        if (dd < 0.35) { path.shift(); if (!path.length) { markM.opacity = 0; var f = pathAfter; pathAfter = null; if (f) f(); } }
        else { dx = ddx / dd; dz = ddz / dd; mag = 1; run = dd > 5 && path.length > 1 || dd > 8; }
      }
      var target = mag > 0.1 ? (run ? 7 : 4) * Math.max(mag, 0.45) : 0;
      P.speed += (target - P.speed) * Math.min(1, dt * 10);
      if (P.speed > 0.05 && (dx || dz)) {
        var ok = moveBy(dx * P.speed * dt, dz * P.speed * dt);
        P.h = angLerp(P.h, Math.atan2(dx, dz), Math.min(1, dt * 12));
        if (!ok && path.length) moveBy(-dz * 0.08, dx * 0.08);
        puffT -= dt; if (run && P.y < 0.01 && puffT < 0) { puffT = 0.12; puff(P.x - dx * 0.3, P.z - dz * 0.3); }
      }
      if (!(dx || dz) && P.speed < 0.05) P.speed = 0;
      /* nhảy */
      if (P.y > 0 || P.vy > 0) { P.vy -= 18 * dt; P.y += P.vy * dt; if (P.y <= 0) { P.y = 0; P.vy = 0; puff(P.x + 0.2, P.z); puff(P.x - 0.2, P.z); } }
      if (sitting) { P.x = sitting.x; P.z = sitting.z; P.h = sitting.h; }
      player.position.set(P.x, P.y + (sitting ? 0.02 : 0), P.z); player.rotation.y = P.h;
      if (emote) { emote.t += dt; if (emote.t > emote.dur) emote = null; }
      animChibi(player, P.y > 0 ? 0 : P.speed, dt, t, emote, !!sitting);
      if (P.y > 0) { var u = player.userData; u.legL.rotation.x = -0.5; u.legR.rotation.x = 0.3; u.armL.rotation.z = 1.2; u.armR.rotation.z = -1.2; }
      player.userData.sh.position.y = 0.04 - P.y;
      templeStep(dt, t); if (EXT) EXT.step(dt, t);

      /* câu cá */
      if (fishing) {
        fishing.t += dt; P.h = 0;
        player.userData.armR.updateWorldMatrix(true, false); tip.set(0, -0.25 + Math.sin(0.5) * 0.95, 0.9 + Math.cos(0.5) * 0.95).applyMatrix4(player.userData.armR.matrixWorld);
        var bx = 0, bzz = 43.5;
        if (fishing.ph === 'cast') { var k = Math.min(1, fishing.t / 0.7); bob.position.set(bx, -0.38 + Math.sin(k * Math.PI) * 2.5, 39.2 + (bzz - 39.2) * k); if (k >= 1) { fishing.ph = 'wait'; fishing.t = 0; } }
        else if (fishing.ph === 'wait') { bob.position.set(bx, -0.36 + Math.sin(t * 3) * 0.03, bzz); if (fishing.t > fishing.wait) { fishing.ph = 'bite'; fishing.t = 0; bubble(player, '<span class="big">❗</span>', 1.2, 'emo alert'); w.classList.add('bite'); } }
        else if (fishing.ph === 'bite') { bob.position.set(bx, -0.5 - Math.abs(Math.sin(t * 22)) * 0.12, bzz); if (fishing.t > 1.2) { toast('Cá sổng mất rồi 😢 Thử lại nhé!'); endFish(); } }
        if (fishing) { fline.visible = true; var pa = lineG.attributes.position; pa.setXYZ(0, tip.x, tip.y, tip.z); pa.setXYZ(1, bob.position.x, bob.position.y + 0.1, bob.position.z); pa.needsUpdate = true; }
      }
      if (!fishing || fishing.ph !== 'bite') w.classList.remove('bite');

      /* mèo đi theo */
      var cu = cat.userData, tx = P.x - Math.sin(P.h) * 1.3 + Math.cos(P.h) * 0.7, tz = P.z - Math.cos(P.h) * 1.3 - Math.sin(P.h) * 0.7;
      var cdx = tx - cat.position.x, cdz = tz - cat.position.z, cd = Math.hypot(cdx, cdz);
      if (cd > 0.4) { var cs = Math.min(cd * 2.6, 7.5) * dt; cat.position.x += cdx / cd * cs; cat.position.z += cdz / cd * cs; cat.rotation.y = angLerp(cat.rotation.y, Math.atan2(cdx, cdz), dt * 10); cu.hop += dt * 16; cat.children[0].position.y = 0.28 + Math.abs(Math.sin(cu.hop)) * 0.08; }
      else { cat.rotation.y = angLerp(cat.rotation.y, Math.atan2(P.x - cat.position.x, P.z - cat.position.z), dt * 3); }
      cu.tail.rotation.z = Math.sin(t * 4) * 0.4; cu.head.rotation.z = Math.sin(t * 1.3) * 0.12;

      /* chỗ tương tác gần nhất */
      var best = null, bd = 99;
      if (!fishing && !sitting && !zen) interact.forEach(function (it) { var d = Math.hypot(P.x - it.x, P.z - it.z); if (d < it.r && d < bd) { bd = d; best = it; } });
      near = best;
      if (fishing) { actBtn.disabled = false; actBtn.querySelector('.ic').textContent = '🎣'; actBtn.querySelector('.lb').textContent = fishing.ph === 'bite' ? 'GIẬT!' : 'Đang câu…'; }
      else if (zen) { actBtn.disabled = false; actBtn.querySelector('.ic').textContent = '📿'; actBtn.querySelector('.lb').textContent = 'Lần hạt'; }
      else if (sitting) { actBtn.disabled = true; actBtn.querySelector('.ic').textContent = '🪑'; actBtn.querySelector('.lb').textContent = 'Đang ngồi'; }
      else if (near !== lastNear) {
        actBtn.disabled = !near; actBtn.querySelector('.ic').textContent = near ? near.icon : '✋';
        actBtn.querySelector('.lb').textContent = near ? near.label : 'Hành động';
        actBtn.classList.remove('pop'); void actBtn.offsetWidth; if (near) actBtn.classList.add('pop');
        if (near && near.kind === 'zone') bubble(near.zone.ring, '<b>' + near.zone.icon + ' ' + piEsc(near.zone.name) + '</b>', 2.5, 'place');
      }
      lastNear = fishing || sitting || zen ? null : near;
      PI_ZONES.forEach(function (z) { var on = near && near.zone === z; z.ring.material.opacity = on ? 0.95 : 0.45 + Math.sin(t * 3 + z.ang) * 0.15; z.ring.scale.setScalar(on ? 1.15 + Math.sin(t * 6) * 0.05 : 1); });

      /* dân làng */
      npcs.forEach(function (n) {
        var u = n.userData, sp = 0;
        if (u.emote) { u.emote.t += dt; if (u.emote.t > u.emote.dur) u.emote = null; }
        if (u.face != null) { n.rotation.y = angLerp(n.rotation.y, u.face, dt * 6); if (!u.emote && u.wait <= 0) u.face = null; }
        if (u.wait > 0) u.wait -= dt;
        else if (!u.goal) { u.goal = npcGoal(); }
        else {
          var gx = u.goal[0] - n.position.x, gz = u.goal[1] - n.position.z, gd = Math.hypot(gx, gz);
          if (gd < 0.3) { u.goal = null; u.wait = 2 + rnd() * 5; }
          else {
            sp = 1.6 * spd; var nx = n.position.x + gx / gd * sp * dt, nz = n.position.z + gz / gd * sp * dt;
            if (blocked(nx, nz, 0.3) || Math.hypot(nx - P.x, nz - P.z) < 0.8) { u.goal = null; u.wait = 0.5 + rnd(); sp = 0; }
            else { n.position.x = nx; n.position.z = nz; n.rotation.y = angLerp(n.rotation.y, Math.atan2(gx, gz), dt * 8); }
          }
        }
        animChibi(n, sp, dt, t, u.emote, false);
      });
      tellT -= dt; if (tellT < 0) { tellT = 9 + rnd() * 5; npcTell(); }

      /* camera */
      yaw += (yawG - yaw) * Math.min(1, dt * 8); pitch += (pitchG - pitch) * Math.min(1, dt * 8); dist += (distG - dist) * Math.min(1, dt * 6);
      look.set(P.x, 1.1 + P.y * 0.4, P.z);
      want.set(P.x + Math.sin(yaw) * Math.cos(pitch) * dist, 1.1 + Math.sin(pitch) * dist, P.z + Math.cos(yaw) * Math.cos(pitch) * dist);
      dirV.subVectors(want, look); var full = dirV.length(); dirV.normalize(); ray2.set(look, dirV); var cb = full;
      for (var ci = 0; ci < colliders.length; ci++) if (ray2.intersectBox(colliders[ci], tmp)) { var d2 = tmp.distanceTo(look); if (d2 < cb) cb = d2; }
      if (cb < full) want.copy(look).addScaledVector(dirV, Math.max(2.5, cb - 0.5));
      if (intro < 1) { intro = Math.min(1, intro + dt / INTRO_T); var e = ease(intro); camPos.lerpVectors(restored ? want : START, want, e); camLook.lerpVectors(restored ? look : STARTL, look, e); }
      else { camPos.lerp(want, Math.min(1, dt * 7)); camLook.lerp(look, Math.min(1, dt * 10)); }
      camera.position.copy(camPos); camera.lookAt(camLook);
      if (SHADOW) { sun.position.set(P.x + 18, 30, P.z + 12); sun.target.position.set(P.x, 0, P.z); }

      /* hoạt cảnh */
      if (api.drops) { var dm = new THREE.Object3D(); for (var i = 0; i < 24; i++) { var a = i / 24 * Math.PI * 2, ph = ((t * 0.9 * spd + i * 0.37) % 1); dm.position.set(Math.sin(a) * ph * 1.9, 2.5 + ph * 1.6 - ph * ph * 3.6, Math.cos(a) * ph * 1.9); dm.scale.setScalar(0.07); dm.updateMatrix(); api.drops.setMatrixAt(i, dm.matrix); } api.drops.instanceMatrix.needsUpdate = true; api.jet.scale.y = 1 + Math.sin(t * 8) * 0.12; }
      foam.scale.setScalar(1 + Math.sin(t * 1.2) * 0.008); foamM.opacity = 0.4 + Math.sin(t * 1.2) * 0.15;
      if (api.boat) { api.boat.rotation.z = Math.sin(t * 1.1) * 0.06; api.boat.position.y = -0.35 + Math.sin(t * 1.4) * 0.05; }
      if (api.clouds) api.clouds.forEach(function (c) { c.position.x += c.userData.v * dt * spd; if (c.position.x > 80) c.position.x = -80; });
      if (api.flags) api.flags.forEach(function (f) { f.rotation.y = Math.sin(t * 3 + f.userData.ph) * 0.4; });
      if (api.clock) { var dd0 = new Date(); api.clock.rotation.z = -(dd0.getMinutes() / 60) * Math.PI * 2; }
      if (api.antenna) api.antenna.scale.setScalar(0.09 * (1 + Math.sin(t * 4) * 0.25));
      robot.position.y = Math.sin(t * 2) * 0.05;
      heartsArr = heartsArr.filter(function (h) { h.userData.t += dt; h.position.y += h.userData.v * dt; h.position.x += h.userData.dx * dt; h.lookAt(camera.position); if (h.userData.t > 1.6) { scene.remove(h); return false; } return true; });
      heartM.opacity = heartsArr.length ? 1 : 1;
      puffs = puffs.filter(function (p) { p.userData.t += dt; var k = p.userData.t / 0.5; p.scale.setScalar(0.12 + k * 0.25); p.position.y = 0.12 + k * 0.25; if (k >= 1) { scene.remove(p); return false; } return true; });
      puffM.opacity = 0.55;
      dnT += dt; if (dnT > 5) { dnT = 0; dayNight(); }
      placeBubbles();
    }

    var running = false;
    function loop() {
      if (!alive || raf || !running) return;
      raf = requestAnimationFrame(function () {
        raf = 0; if (!alive || !running || document.hidden) return;
        var dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
        if (dt > 0.04) { if (++slow > 120) { slow = 0; if (renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; scene.traverse(function (o) { if (o.material) o.material.needsUpdate = true; }); } else renderer.setPixelRatio(Math.max(0.75, renderer.getPixelRatio() * 0.75)); resize(); } } else if (slow > 0) slow -= 0.5;
        step(dt, t);
        renderer.render(scene, camera);
        if (loading) { loading.classList.add('done'); var l = loading; loading = null; setTimeout(function () { l.remove(); }, 600); w.classList.add('is-ready'); if (!restored) setTimeout(dailyGift, INTRO_T * 1000 + 300); }
        loop();
      });
    }
    api.pause = function () { running = false; keys = {}; if (raf) { cancelAnimationFrame(raf); raf = 0; } };
    api.resume = function () { if (running) return; running = true; clock.getDelta(); resize(); loop(); };
    api.walkTo = walkTo;
    if (open) api.resume();
    var onVis = function () { if (!document.hidden && open) { clock.getDelta(); loop(); } };
    document.addEventListener('visibilitychange', onVis);
    var feed = document.getElementById('feedGrid'), mo = null;
    if (feed) { mo = new MutationObserver(function () { if (alive) drawBoard(); }); mo.observe(feed, { childList: true }); }

    cleanup.push(function () {
      running = false; cancelAnimationFrame(raf); ro.disconnect(); if (mo) mo.disconnect();
      document.removeEventListener('visibilitychange', onVis); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKey); removeEventListener('blur', onBlur);
      disposables.forEach(function (x) { try { x.dispose(); } catch (e) {} });
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {}
    });
  }

  return function unmount() {
    alive = false; cleanup.forEach(function (f) { try { f(); } catch (e) {} });
    root.classList.remove('pi-open'); w.remove(); back.remove();
  };
}
