/* Trợ lý TGU (Gemini) — nút chat nổi. Gắn bằng <script src="/ai-widget.js" defer></script> */
(function () {
  if (window.__tguAI) return; window.__tguAI = 1;
  var css = '#tguai-btn{position:fixed;right:16px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:60;border:none;border-radius:999px;padding:12px 16px;font:800 14px system-ui,-apple-system,sans-serif;color:#fff;background:linear-gradient(120deg,#4285f4,#9b72cb 55%,#d96570);box-shadow:0 12px 28px -10px rgba(66,133,244,.8);cursor:pointer}' +
    '#tguai-btn{display:flex;align-items:center;gap:6px;height:52px;min-width:52px;justify-content:center;padding:0 14px;transition:padding .25s,box-shadow .2s,transform .15s;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}' +
    '#tguai-btn .ic{font-size:20px;line-height:1}#tguai-btn .lb{max-width:150px;overflow:hidden;white-space:nowrap;transition:max-width .25s,opacity .2s}' +
    '#tguai-btn.mini{padding:0;width:52px}#tguai-btn.mini .lb{max-width:0;opacity:0}' +
    '#tguai-btn.drag{transform:scale(1.12);box-shadow:0 18px 40px -8px rgba(66,133,244,.9);transition:none;cursor:grabbing}' +
    '#tguai-btn.hide{display:none}' +
    '#tguai{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:9999;width:min(400px,calc(100vw - 24px));height:min(620px,calc(100dvh - 32px));background:#fff;color:#0f172a;border-radius:20px;box-shadow:0 24px 60px -12px rgba(15,23,42,.45);display:none;flex-direction:column;overflow:hidden;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}' +
    '#tguai.open{display:flex}@media(max-width:520px){#tguai{right:0;left:0;bottom:0;width:100%;height:92dvh;border-radius:20px 20px 0 0}}' +
    '#tguai .hd{display:flex;align-items:center;gap:10px;padding:12px 14px;color:#fff;background:linear-gradient(120deg,#4285f4,#9b72cb 55%,#d96570)}#tguai .hd b{flex:1;font-size:16px}#tguai .hd small{display:block;font-weight:600;font-size:11.5px;opacity:.85}' +
    '#tguai .hd button{margin-left:4px;border:none;background:rgba(255,255,255,.2);color:#fff;width:34px;height:34px;border-radius:50%;font-size:16px;cursor:pointer}' +
    '#tguai .ms{flex:1;overflow:auto;padding:16px 12px;display:flex;flex-direction:column;gap:14px;background:linear-gradient(#f5f7fb,#eef2f8);scroll-behavior:smooth}' +
    '#tguai .tgr{display:flex;gap:8px;align-items:flex-end}#tguai .tgr.a>div:last-child{flex:1;min-width:0}#tguai .tgr.a .m{max-width:100%;display:inline-block}#tguai .tgr.u>div{max-width:85%}#tguai .tgr.u .m{max-width:100%}#tguai .tgr.u{justify-content:flex-end}' +
    '#tguai .av{flex:0 0 30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:15px;color:#fff;background:linear-gradient(135deg,#4285f4,#9b72cb,#d96570);box-shadow:0 2px 6px rgba(66,133,244,.35)}' +
    '#tguai .m{max-width:82%;padding:10px 14px;border-radius:18px;overflow-wrap:anywhere;font-size:15px;line-height:1.6}' +
    '#tguai .m.u{background:linear-gradient(135deg,#4285f4,#3b6fe0);color:#fff;border-bottom-right-radius:6px;white-space:pre-wrap;box-shadow:0 4px 12px -6px rgba(66,133,244,.7)}' +
    '#tguai .m.a{background:#fff;color:#1e293b;border:1px solid #e5e9f2;border-bottom-left-radius:6px;box-shadow:0 4px 14px -10px rgba(15,23,42,.35)}' +
    '#tguai .m.a p{margin:0 0 8px}#tguai .m.a p:last-child{margin-bottom:0}#tguai .m.a b{color:#0f172a}' +
    '#tguai .m.a ul{margin:4px 0 8px;padding-left:4px;list-style:none}#tguai .m.a li{position:relative;padding:3px 0 3px 18px}#tguai .m.a li:before{content:"";position:absolute;left:4px;top:12px;width:6px;height:6px;border-radius:50%;background:#9b72cb}' +
    '#tguai .m.a a.lk{display:inline-flex;align-items:center;gap:4px;margin:2px 0;padding:4px 10px;border-radius:999px;background:#eef2ff;color:#3730a3;font-size:13px;font-weight:700;text-decoration:none;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#tguai .m.a a.lk:hover{background:#e0e7ff}#tguai .m.err{background:#fff7ed;border-color:#fed7aa;color:#9a3412}' +
    '#tguai .tm{font-size:11px;color:#94a3b8;margin-top:4px}#tguai .tgr.u .tm{text-align:right}' +
    '#tguai .cp{border:none;background:none;color:#94a3b8;font-size:12px;cursor:pointer;padding:2px 0;margin-left:6px}#tguai .cp:hover{color:#4285f4}' +
    '#tguai .sug{display:flex;flex-wrap:wrap;gap:6px;padding-left:38px}#tguai .sug button{border:1px solid #c7d2fe;background:#eef2ff;color:#3730a3;border-radius:999px;padding:6px 11px;font-size:13px;font-weight:600;cursor:pointer}' +
    '#tguai form{display:flex;gap:8px;padding:10px;border-top:1px solid #e2e8f0;background:#fff}#tguai textarea{flex:1;resize:none;border:1px solid #e2e8f0;border-radius:14px;padding:10px 12px;font:16px system-ui,sans-serif;max-height:110px;outline:none}#tguai textarea:focus{border-color:#4285f4}' +
    '#tguai form button{border:none;border-radius:14px;padding:0 16px;font-weight:800;color:#fff;background:#4285f4;cursor:pointer}#tguai form button:disabled{opacity:.5}' +
    '#tguai .dots span{display:inline-block;width:7px;height:7px;margin:0 2px;border-radius:50%;background:#94a3b8;animation:tguai 1s infinite}#tguai .dots span:nth-child(2){animation-delay:.15s}#tguai .dots span:nth-child(3){animation-delay:.3s}@keyframes tguai{50%{opacity:.25;transform:translateY(-3px)}}' +
    '#tguai .ft{font-size:11px;color:#64748b;text-align:center;padding:0 10px 8px;background:#fff}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var btn = document.createElement('button'); btn.id = 'tguai-btn'; btn.type = 'button'; btn.className = 'mini';
  btn.setAttribute('aria-label', 'Hỏi Trợ lý TGU (nhấn giữ để kéo đi chỗ khác)'); btn.title = 'Hỏi Trợ lý TGU — nhấn giữ để di chuyển';
  btn.innerHTML = '<span class="ic">✨</span><span class="lb">Hỏi Trợ lý TGU</span>';
  /* Thu gọn thành nút tròn; lần đầu mở trang hiện chữ 3 giây cho người dùng biết. Nhấn giữ ~0.4s để kéo, thả ra tự bám mép. */
  (function () {
    var PK = 'tguai-pos';
    function place(p) {
      if (!p) return; var w = 52, h = 52, x = Math.min(Math.max(8, p.x * innerWidth), innerWidth - w - 8), y = Math.min(Math.max(8, p.y * innerHeight), innerHeight - h - 8);
      btn.style.left = x + 'px'; btn.style.top = y + 'px'; btn.style.right = 'auto'; btn.style.bottom = 'auto';
    }
    try { place(JSON.parse(localStorage.getItem(PK))); } catch (e) {}
    addEventListener('resize', function () { try { place(JSON.parse(localStorage.getItem(PK))); } catch (e) {} });
    if (!sessionStorage.getItem('tguai-hint')) { sessionStorage.setItem('tguai-hint', '1'); setTimeout(function () { btn.classList.remove('mini'); }, 600); setTimeout(function () { btn.classList.add('mini'); }, 3600); }
    btn.addEventListener('mouseenter', function () { if (!btn.classList.contains('drag') && matchMedia('(hover:hover)').matches) btn.classList.remove('mini'); });
    btn.addEventListener('mouseleave', function () { btn.classList.add('mini'); });
    var t = null, dragging = false, moved = false, sx, sy, ox, oy;
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    btn.addEventListener('pointerdown', function (e) {
      if (e.button) return; moved = false; sx = e.clientX; sy = e.clientY;
      var r = btn.getBoundingClientRect(); ox = sx - r.left; oy = sy - r.top;
      try { btn.setPointerCapture(e.pointerId); } catch (er) {}
      t = setTimeout(function () { dragging = true; btn.classList.add('mini', 'drag'); if (navigator.vibrate) navigator.vibrate(15); }, 400);
    });
    btn.addEventListener('pointermove', function (e) {
      if (!dragging) { if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 12) { clearTimeout(t); } return; }
      e.preventDefault(); moved = true;
      btn.style.left = Math.min(Math.max(4, e.clientX - ox), innerWidth - 56) + 'px'; btn.style.top = Math.min(Math.max(4, e.clientY - oy), innerHeight - 56) + 'px';
      btn.style.right = 'auto'; btn.style.bottom = 'auto';
    });
    function end() {
      clearTimeout(t);
      if (dragging) {
        var r = btn.getBoundingClientRect(), left = r.left + 26 < innerWidth / 2;
        var x = left ? 10 : innerWidth - 62;
        btn.style.left = x + 'px'; btn.classList.remove('drag');
        try { localStorage.setItem(PK, JSON.stringify({ x: x / innerWidth, y: r.top / innerHeight })); } catch (e) {}
        btn._skip = true; setTimeout(function () { btn._skip = false; }, 50);
      }
      dragging = false;
    }
    btn.addEventListener('pointerup', end); btn.addEventListener('pointercancel', end);
  })();
  var box = document.createElement('div'); box.id = 'tguai'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Trợ lý TGU');
  box.innerHTML = '<div class="hd"><span style="font-size:22px">✨</span><b>Trợ lý TGU<small>AI Gemini · hỏi về trường, thông báo, việc làm</small></b><button type="button" data-new aria-label="Cuộc trò chuyện mới" title="Cuộc trò chuyện mới">🗑</button><button type="button" data-x aria-label="Đóng">✕</button></div>' +
    '<div class="ms" id="tguai-ms"></div>' +
    '<form id="tguai-f"><textarea id="tguai-q" rows="1" maxlength="1000" placeholder="Hỏi gì đó, hoặc: Tóm tắt bài #365"></textarea><button type="submit" id="tguai-s">Gửi</button></form>' +
    '<div class="ft">AI có thể trả lời sai — hãy kiểm tra lại ở link bài gốc. Không nhập thông tin cá nhân.</div>';
  function mount() { document.body.appendChild(btn); document.body.appendChild(box); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

  var hist = [];
  try { hist = JSON.parse(sessionStorage.getItem('tguai') || '[]'); } catch (e) {}
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function linkName(u) {
    if (/\/truong\?bai=/.test(u)) return '📰 Xem bài';
    if (/#cfs-\d+/.test(u)) return '💌 Xem confession';
    if (/\/vieclam/.test(u)) return '💼 Trang Việc làm';
    if (/qldt\.tgu\.edu\.vn/.test(u)) return '🎓 Quản lý đào tạo';
    if (/\/trochoi/.test(u)) return '🎮 Trò chơi';
    if (/\/congcu/.test(u)) return '🧰 Công cụ';
    if (/\/thuvien/.test(u)) return '📸 TGU Library';
    if (/\/truong/.test(u)) return '🏫 Thông tin trường';
    if (/tgu\.edu\.vn/.test(u)) return '🔗 tgu.edu.vn';
    try { return '🔗 ' + new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return '🔗 Mở link'; }
  }
  function inline(t) {
    return esc(t)
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, function (_, n, u) { return '<a class="lk" href="' + u + '" target="_blank" rel="noopener">🔗 ' + n + '</a>'; })
      .replace(/(^|[\s(:])(https?:\/\/[^\s<)]+)/g, function (_, p, u) { u = u.replace(/[.,;]+$/, ''); return p + '<a class="lk" href="' + u + '" target="_blank" rel="noopener">' + linkName(u) + '</a>'; })
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)\*([^*\n]+)\*(?=\s|$)/g, '$1<i>$2</i>');
  }
  function fmt(t) {
    var out = [], list = null;
    String(t).replace(/\r/g, '').split('\n').forEach(function (line) {
      var m = /^\s*(?:[*\-•]|\d+[.)])\s+(.*)$/.exec(line);
      if (m) { if (!list) { list = []; } list.push('<li>' + inline(m[1]) + '</li>'); return; }
      if (list) { out.push('<ul>' + list.join('') + '</ul>'); list = null; }
      if (line.trim()) out.push('<p>' + inline(line.trim()) + '</p>');
    });
    if (list) out.push('<ul>' + list.join('') + '</ul>');
    return out.join('');
  }
  function now() { return new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }); }
  function add(role, text, err) {
    var u = role === 'user', row = document.createElement('div'); row.className = 'tgr ' + (u ? 'u' : 'a');
    var wrap = document.createElement('div'); wrap.style.maxWidth = '100%';
    var d = document.createElement('div'); d.className = 'm ' + (u ? 'u' : 'a') + (err ? ' err' : '');
    d.innerHTML = u ? esc(text) : fmt(text); wrap.appendChild(d);
    var tm = document.createElement('div'); tm.className = 'tm'; tm.textContent = now();
    if (!u && !err) { var cp = document.createElement('button'); cp.type = 'button'; cp.className = 'cp'; cp.textContent = '📋 Sao chép';
      cp.onclick = function () { try { navigator.clipboard.writeText(text); cp.textContent = '✓ Đã chép'; setTimeout(function () { cp.textContent = '📋 Sao chép'; }, 1500); } catch (e) {} }; tm.appendChild(cp); }
    wrap.appendChild(tm);
    if (!u) { var av = document.createElement('div'); av.className = 'av'; av.textContent = '✨'; row.appendChild(av); }
    row.appendChild(wrap); $('tguai-ms').appendChild(row); $('tguai-ms').scrollTop = 1e9; return d;
  }
  function welcome() {
    $('tguai-ms').innerHTML = '';
    add('model', 'Chào bạn 👋 Mình là Trợ lý TGU. Mình trả lời dựa trên tin mới nhất từ tgu.edu.vn và việc làm trên web.\n\n📝 Muốn tóm tắt bài: gõ mã bài, VD "Tóm tắt bài #365" (confession) hoặc "Tóm tắt bài 20351" (tin trường).');
    var s = document.createElement('div'); s.className = 'sug';
    ['Có thông báo gì mới?', 'Lịch thi học kỳ này?', 'Việc part-time cho sinh viên?', 'Tóm tắt bài #'].forEach(function (q) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = q; b.onclick = function () { if (/#$/.test(q)) { $('tguai-q').value = 'Tóm tắt bài #'; $('tguai-q').focus(); } else ask(q); }; s.appendChild(b);
    });
    $('tguai-ms').appendChild(s);
    hist.forEach(function (m) { add(m.role, m.text); });
  }
  var busy = false;
  async function ask(q) {
    q = String(q || '').trim(); if (!q || busy) return; busy = true; $('tguai-s').disabled = true;
    add('user', q); hist.push({ role: 'user', text: q });
    var w = document.createElement('div'); w.className = 'tgr a'; w.innerHTML = '<div class="av">✨</div><div class="m a"><span class="dots"><span></span><span></span><span></span></span> <small style="color:#94a3b8">Đang soạn câu trả lời…</small></div>'; $('tguai-ms').appendChild(w); $('tguai-ms').scrollTop = 1e9;
    try {
      var r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: hist.slice(-8) }) });
      var j = await r.json(); w.remove();
      if (!j.ok) { add('model', '⚠️ ' + (j.error || 'Có lỗi xảy ra'), true); hist.pop(); }
      else { add('model', j.text); hist.push({ role: 'model', text: j.text }); }
    } catch (e) { w.remove(); add('model', '⚠️ Mất kết nối, thử lại nhé.', true); hist.pop(); }
    try { sessionStorage.setItem('tguai', JSON.stringify(hist.slice(-12))); } catch (e) {}
    busy = false; $('tguai-s').disabled = false;
  }
  function open() { box.classList.add('open'); btn.classList.add('hide'); if (!$('tguai-ms').children.length) welcome(); setTimeout(function () { $('tguai-q').focus(); }, 50); }
  function close() { box.classList.remove('open'); btn.classList.remove('hide'); }
  btn.onclick = function (e) { if (btn._skip) { e.preventDefault(); return; } open(e); };
  /* cho trang khác gọi: window.tguAIAsk('Tóm tắt bài 20351') */
  window.tguAIAsk = function (q) { open(); setTimeout(function () { ask(q); }, 80); };
  box.addEventListener('click', function (e) {
    if (e.target.closest('[data-x]')) close();
    if (e.target.closest('[data-new]')) { hist = []; try { sessionStorage.removeItem('tguai'); } catch (er) {} welcome(); }
  });
  box.addEventListener('submit', function (e) { e.preventDefault(); var q = $('tguai-q').value; $('tguai-q').value = ''; ask(q); });
  box.addEventListener('keydown', function (e) { if (e.target.id === 'tguai-q' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); box.querySelector('form').requestSubmit(); } if (e.key === 'Escape') close(); });
})();
