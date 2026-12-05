/* Tài khoản Công cụ: đăng nhập / đăng ký, avatar + điểm, menu nhanh, Ví · Lịch sử · Tài khoản.
   1 điểm = 1.000đ. Dùng API /api/tk/*. Gắn vào trang /congcu/ (nút nằm trên thanh trên cùng). */
(function () {
  var TK = 'cc-tk', UK = 'cc-user', API = '/api/tk/';
  var token = '', user = null, taiCache = null;
  var APP = !!window.CC_APP; // đang chạy trong phần mềm đã cài → bắt buộc đăng nhập
  function emit(n) { try { dispatchEvent(new Event(n)); } catch (e) {} }
  try { token = localStorage.getItem(TK) || ''; user = JSON.parse(localStorage.getItem(UK) || 'null'); } catch (e) {}
  if (!token) user = null;

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var vnd = function (d) { return (d * 1000).toLocaleString('vi-VN') + 'đ'; };
  var num = function (n) { return (+n || 0).toLocaleString('vi-VN'); };
  var when = function (t) { var d = new Date(t); return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }); };
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function phi() { return (window.CC && window.CC.phi) || {}; }
  function toolOf(id) { var l = (window.CC && window.CC.congcu) || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function toast(m) { var t = document.getElementById('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'tk-toast'; document.body.appendChild(t); } t.textContent = m; t.classList.add('show'); clearTimeout(toast.k); toast.k = setTimeout(function () { t.classList.remove('show'); }, 2800); }

  function call(path, body, method) {
    var h = {}; if (token) h.authorization = 'Bearer ' + token; if (body) h['content-type'] = 'application/json';
    return fetch(API + path, { method: method || (body ? 'POST' : 'GET'), headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) {
        return r.json().catch(function () { return { ok: false, error: 'Máy chủ chưa sẵn sàng (HTTP ' + r.status + ')' }; }).then(function (j) {
          if (r.status === 401 && token && path !== 'dangnhap') { setSession('', null); }
          if (!j.ok) throw new Error(j.error || 'Có lỗi xảy ra'); return j;
        });
      });
  }
  function setSession(t, u) {
    token = t || ''; user = u || null;
    try { if (token) { localStorage.setItem(TK, token); localStorage.setItem(UK, JSON.stringify(user)); } else { localStorage.removeItem(TK); localStorage.removeItem(UK); } } catch (e) {}
    paintBtn(); if (!token) emit('cc:logout');
  }
  function setUser(u) { user = u; try { localStorage.setItem(UK, JSON.stringify(u)); } catch (e) {} paintBtn(); if (panelOpen) paintPanel(); }

  /* ================= MỘT TÀI KHOẢN CHO CẢ WEB: nối với Chợ đồ cũ + Tiệm tạp hoá (Apps Script) =================
     Lúc người dùng gõ mật khẩu đăng ký / đăng nhập tài khoản TGU, dùng chính thông tin đó đăng nhập (hoặc tạo) tài khoản Chợ và Tiệm.
     Phiên đăng nhập lưu đúng chỗ mà trang Chợ / Tiệm vẫn đọc (cho_session, tth_token) → mở trang nào cũng đã đăng nhập sẵn. */
  var CHO_API = 'https://script.google.com/macros/s/AKfycbzVqs37MWmJnUKUQVd_R8YDyOvCpoCdDMIGvhUC_ztZsAL0SqnhTUGr3lzejMirPdi6-g/exec';
  var SHOP_API = 'https://script.google.com/macros/s/AKfycbwzfud5732Z-J9zf1lyP0JaqwMpG447TPCiuW2p7y1j1h0Aa9r065888GdmPRdubcrG/exec';
  var DEV = (navigator.userAgent || '').replace(/\s+/g, ' ').slice(0, 150), LKK = 'tgu-lienket';
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function gasPost(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', redirect: 'follow', body: JSON.stringify(body) })
      .then(function (r) { return r.text(); }).then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Máy chủ không phản hồi'); } }, function () { throw new Error('Mất kết nối máy chủ'); });
  }
  function choApi(p) { return gasPost(CHO_API, p).then(function (j) { if (!j.ok) throw new Error(j.error || 'Lỗi Chợ'); return j; }); }
  function shopApi(action, data, tok) { return gasPost(SHOP_API, { v: 2, action: action, data: data || {}, token: tok || '' }).then(function (r) { if (!r || !r.ok) throw new Error((r && r.error) || 'Lỗi Tiệm'); return r.data; }); }
  function shopUser(sdt) { return 'tgu' + String(sdt || '').replace(/\D/g, '').slice(-10); }
  function lk() { return lsGet(LKK) || {}; }
  function bridge(info) { // info: { sdt, email, ten, mk }
    var res = lk(); if (!info.sdt || !info.mk) return Promise.resolve(res);
    var pCho = choApi({ action: 'choLogin', phone: info.sdt, password: info.mk, device: DEV })
      .catch(function (e1) { return choApi({ action: 'choRegister', phone: info.sdt, email: info.email, name: info.ten, password: info.mk, device: DEV }).catch(function () { throw e1; }); })
      .then(function (j) { lsSet('cho_session', { token: j.token, user: j.user }); res.cho = { ok: 1, ten: j.user && j.user.name }; }, function (e) { res.cho = { ok: 0, err: e.message }; });
    var un = shopUser(info.sdt);
    var pShop = shopApi('login', { username: un, password: info.mk, device: DEV })
      .catch(function (e1) {
        if (info.mk.length < 8) throw new Error('Mật khẩu cần từ 8 ký tự để tạo tài khoản Tiệm — bấm "Liên kết" để dùng tài khoản Tiệm có sẵn');
        return shopApi('register', { username: un, password: info.mk, fullName: info.ten, displayName: info.ten, email: info.email, phone: info.sdt, consent: true, device: DEV });
      })
      .then(function (d) { lsSet('tth_token', d.token); res.shop = { ok: 1, ten: (d.me && (d.me.displayName || d.me.fullName || d.me.username)) || un, user: (d.me && d.me.username) || un }; }, function (e) { res.shop = { ok: 0, err: e.message }; });
    return Promise.all([pCho, pShop]).then(function () { res.ts = Date.now(); lsSet(LKK, res); emit('tgu:lienket'); return res; });
  }
  function bridgeDone(r) {
    var t = [], okc = r.cho && r.cho.ok, oks = r.shop && r.shop.ok;
    t.push('Chợ ' + (okc ? '✓' : '✕')); t.push('Tiệm ' + (oks ? '✓' : '✕'));
    toast('🔗 Đồng bộ tài khoản: ' + t.join(' · ') + (okc && oks ? '' : ' — xem mục Liên kết'));
    if (/^\/(cho|shop)(\.html)?$/.test(location.pathname)) setTimeout(function () { location.reload(); }, 900);
  }
  function unbridge() {
    var st = lsGet('tth_token'); if (st) shopApi('logout', {}, st).catch(function () {});
    lsDel('cho_session'); lsDel('tth_token'); lsDel(LKK);
  }

  /* ================= Kiểu dáng ================= */
  var css = document.createElement('style');
  css.textContent = [
    '.tk-btn{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--line2);background:var(--card);border-radius:999px;padding:5px 12px 5px 5px;font-weight:800;font-size:14px;white-space:nowrap;transition:.2s;max-width:240px}',
    '.tk-btn:hover{border-color:var(--brand)}',
    '.tk-login{padding:9px 16px;border:0;color:#fff;background:linear-gradient(120deg,var(--brand),var(--brand2));box-shadow:0 10px 24px -12px var(--brand)}',
    '.tk-av{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;color:#fff;font-weight:900;font-size:14px;background:var(--av,#8b5cf6);box-shadow:inset 0 0 0 2px rgba(255,255,255,.25)}',
    '.tk-av.lg{width:52px;height:52px;font-size:22px}.tk-av.xl{width:84px;height:84px;font-size:36px}',
    '.tk-who{display:flex;flex-direction:column;line-height:1.15;min-width:0;text-align:left}.tk-who b{font-size:13.5px;overflow:hidden;text-overflow:ellipsis}',
    '.tk-pts{font-size:12px;font-weight:800;color:#f59e0b}',
    '.tk-wrap{position:relative}',
    '.tk-pop{position:absolute;right:0;top:calc(100% + 10px);width:300px;z-index:60;background:var(--card);border:1px solid var(--line2);border-radius:20px;padding:12px;',
    ' box-shadow:0 30px 70px -20px rgba(0,0,0,.55);opacity:0;visibility:hidden;transform:translateY(-6px) scale(.98);transform-origin:top right;transition:.18s cubic-bezier(.22,1,.36,1)}',
    '.tk-pop::before{content:"";position:absolute;left:0;right:0;top:-12px;height:12px}',
    '.tk-pop.open{opacity:1;visibility:visible;transform:none}',
    '.tk-ph{display:flex;align-items:center;gap:10px;padding:4px 4px 10px}.tk-ph b{display:block;font-size:15.5px}.tk-ph small{color:var(--muted);font-size:12.5px;display:block;overflow:hidden;text-overflow:ellipsis;max-width:200px}',
    '.tk-bal{position:relative;overflow:hidden;border-radius:16px;padding:14px;color:#fff;background:linear-gradient(135deg,#7c3aed,#db2777 60%,#f59e0b);margin-bottom:8px;cursor:pointer}',
    '.tk-bal::after{content:"";position:absolute;right:-30px;top:-30px;width:110px;height:110px;border-radius:50%;background:rgba(255,255,255,.15)}',
    '.tk-bal small{opacity:.85;font-size:12px;font-weight:700;letter-spacing:.04em}.tk-bal .v{font-size:26px;font-weight:900;line-height:1.1;margin:2px 0}.tk-bal .v span{font-size:14px;font-weight:700;opacity:.9}',
    '.tk-bal .eq{font-size:12.5px;opacity:.9}.tk-bal .nap{position:absolute;right:12px;bottom:12px;z-index:1;border:0;border-radius:10px;padding:7px 12px;font-weight:900;font-size:13px;background:#fff;color:#7c3aed}',
    '.tk-mi{display:flex;align-items:center;gap:12px;width:100%;border:0;background:none;text-align:left;padding:10px 8px;border-radius:12px;font-weight:700;font-size:14.5px}',
    '.tk-mi:hover{background:var(--soft)}.tk-mi i{font-style:normal;width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:var(--soft);font-size:17px;flex:none}',
    '.tk-mi span{flex:1}.tk-mi small{display:block;font-weight:600;color:var(--muted);font-size:12px}.tk-mi em{font-style:normal;color:var(--muted)}',
    '.tk-sep{height:1px;background:var(--line);margin:6px 0}',
    /* hộp thoại */
    '.tk-ov{position:fixed;inset:0;z-index:250;background:rgba(5,3,12,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:16px}',
    '.tk-ov.open{display:flex;animation:tkf .2s}@keyframes tkf{from{opacity:0}}',
    '.tk-ov.lock{background:radial-gradient(900px 600px at 20% -10%,rgba(139,92,246,.35),transparent 60%),radial-gradient(700px 500px at 110% 110%,rgba(56,189,248,.25),transparent 60%),var(--bg);backdrop-filter:none}',
    '.tk-gate{display:flex;gap:12px;align-items:center;margin:-4px 0 16px;padding-bottom:14px;border-bottom:1px solid var(--line)}.tk-gate img{width:52px;height:52px;border-radius:14px}.tk-gate b{display:block;font-size:17px}.tk-gate small{color:var(--muted);font-size:12.5px}',
    '.tk-auth{width:100%;max-width:420px;max-height:calc(100dvh - 32px);overflow:auto;background:var(--card);border:1px solid var(--line2);border-radius:24px;padding:22px;position:relative;animation:tku .3s cubic-bezier(.22,1,.36,1)}',
    '@keyframes tku{from{transform:translateY(16px);opacity:0}}',
    '.tk-x{position:absolute;right:14px;top:14px;width:36px;height:36px;border-radius:50%;border:0;background:var(--soft);font-size:15px}',
    '.tk-auth h3{margin:0 0 4px;font-size:22px;letter-spacing:-.02em}.tk-auth p.s{margin:0 0 16px;color:var(--muted);font-size:14px}',
    '.tk-tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:14px;background:var(--soft);margin-bottom:16px}',
    '.tk-tabs button{border:0;background:none;border-radius:11px;padding:9px;font-weight:800;color:var(--muted)}.tk-tabs button.on{background:var(--card);color:var(--ink);box-shadow:0 4px 12px -6px rgba(0,0,0,.4)}',
    '.tk-f{display:flex;flex-direction:column;gap:5px;margin-bottom:12px;font-size:13px;font-weight:700;color:var(--muted)}',
    '.tk-in{position:relative}.tk-in input{width:100%;padding:12px 14px;border-radius:13px;border:1px solid var(--line2);background:var(--bg2);outline:none;font-size:16px;color:var(--ink);transition:.15s}',
    '.tk-in input:focus{border-color:var(--brand);box-shadow:0 0 0 4px color-mix(in srgb,var(--brand) 18%,transparent)}',
    '.tk-in.bad input{border-color:#f43f5e}.tk-in.good input{border-color:#22c55e}',
    '.tk-in .eye{position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:none;width:36px;height:36px;border-radius:10px;font-size:16px}',
    '.tk-hint{font-size:12px;font-weight:600;min-height:0}.tk-hint.bad{color:#f43f5e}.tk-hint.good{color:#22c55e}',
    '.tk-note{display:flex;gap:8px;font-size:12.5px;color:var(--muted);background:var(--soft);border-radius:12px;padding:10px 12px;margin:4px 0 14px;line-height:1.45}',
    '.tk-go{width:100%;border:0;border-radius:14px;padding:13px;font-weight:900;font-size:15.5px;color:#fff;background:linear-gradient(120deg,var(--brand),var(--brand2));box-shadow:0 14px 30px -14px var(--brand)}',
    '.tk-go:disabled{opacity:.55;cursor:wait}.tk-go.g{background:var(--soft);color:var(--ink);box-shadow:none;border:1px solid var(--line2)}.tk-go.r{background:#f43f5e}',
    '.tk-err{color:#f43f5e;font-size:13.5px;font-weight:700;margin:0 0 10px;display:none}.tk-err.show{display:block}',
    /* bảng đầy đủ */
    '.tk-full{position:fixed;inset:0;z-index:240;background:var(--bg);display:flex;flex-direction:column;opacity:0;visibility:hidden;transform:translateY(12px);transition:opacity .22s,transform .3s cubic-bezier(.22,1,.36,1),visibility 0s .3s}',
    '.tk-full.open{opacity:1;visibility:visible;transform:none;transition:opacity .22s,transform .3s cubic-bezier(.22,1,.36,1)}',
    '.tk-fh{display:flex;align-items:center;gap:10px;padding:10px 16px;padding-top:calc(10px + env(safe-area-inset-top));border-bottom:1px solid var(--line);background:var(--bg2)}',
    '.tk-fh .bk{border:1px solid var(--line2);background:var(--card);border-radius:12px;padding:8px 14px;font-weight:800}',
    '.tk-fh b{flex:1;font-size:17px}',
    '.tk-fb{flex:1;min-height:0;display:grid;grid-template-columns:250px 1fr;max-width:1100px;width:100%;margin:0 auto}',
    '.tk-nav{padding:18px 12px;border-right:1px solid var(--line);display:flex;flex-direction:column;gap:4px}',
    '.tk-nav .me{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:6px 6px 16px;border-bottom:1px solid var(--line);margin-bottom:8px}',
    '.tk-nav .me b{font-size:16px}.tk-nav .me small{color:var(--muted);font-size:12.5px}',
    '.tk-nb{display:flex;align-items:center;gap:10px;border:0;background:none;text-align:left;padding:11px 12px;border-radius:12px;font-weight:800;font-size:14.5px;color:var(--muted)}',
    '.tk-nb:hover{background:var(--soft);color:var(--ink)}.tk-nb.on{background:linear-gradient(120deg,color-mix(in srgb,var(--brand) 22%,transparent),color-mix(in srgb,var(--brand2) 14%,transparent));color:var(--ink)}',
    '.tk-nb.out{margin-top:auto;color:#f43f5e}',
    '.tk-main{overflow:auto;padding:22px 22px calc(40px + env(safe-area-inset-bottom))}',
    '.tk-main h2{margin:0 0 4px;font-size:24px;letter-spacing:-.02em}.tk-main .sub{color:var(--muted);margin:0 0 18px;font-size:14px}',
    '.tk-card{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:18px;margin-bottom:16px}',
    '.tk-card h4{margin:0 0 12px;font-size:15.5px}',
    '.tk-big{position:relative;overflow:hidden;border-radius:24px;padding:22px;color:#fff;background:linear-gradient(135deg,#6d28d9,#db2777 55%,#f59e0b);margin-bottom:16px;box-shadow:0 24px 50px -24px #db2777}',
    '.tk-big::before,.tk-big::after{content:"";position:absolute;border-radius:50%;background:rgba(255,255,255,.12)}.tk-big::before{width:220px;height:220px;right:-60px;top:-80px}.tk-big::after{width:140px;height:140px;right:90px;bottom:-70px}',
    '.tk-big small{font-weight:800;letter-spacing:.08em;opacity:.85;font-size:12px}.tk-big .v{font-size:clamp(34px,6vw,46px);font-weight:900;line-height:1.05;margin:4px 0}.tk-big .v span{font-size:17px;opacity:.9}',
    '.tk-big .eq{opacity:.92;font-weight:600}.tk-big .rate{position:relative;z-index:1;display:inline-block;margin-top:12px;font-size:12px;font-weight:800;padding:4px 10px;border-radius:99px;background:rgba(255,255,255,.2)}',
    '.tk-pk{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;margin-bottom:12px}',
    '.tk-pk button{border:1.5px solid var(--line2);background:var(--bg2);border-radius:16px;padding:14px 8px;text-align:center;transition:.15s}',
    '.tk-pk button b{display:block;font-size:20px}.tk-pk button small{color:var(--muted);font-size:12.5px;font-weight:700}',
    '.tk-pk button:hover{border-color:var(--brand)}.tk-pk button.on{border-color:var(--brand);background:color-mix(in srgb,var(--brand) 14%,var(--bg2));box-shadow:0 0 0 3px color-mix(in srgb,var(--brand) 20%,transparent)}',
    '.tk-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}',
    '.tk-pay{display:grid;grid-template-columns:200px 1fr;gap:18px;align-items:start}',
    '.tk-pay img{width:100%;border-radius:16px;background:#fff;padding:6px}',
    '.tk-kv{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:9px 0;border-bottom:1px dashed var(--line);font-size:14px}.tk-kv:last-child{border-bottom:0}',
    '.tk-kv span{color:var(--muted)}.tk-kv b{text-align:right;word-break:break-all}.tk-cp{border:1px solid var(--line2);background:var(--soft);border-radius:8px;padding:3px 8px;font-size:12px;font-weight:800;margin-left:6px}',
    '.tk-li{display:flex;align-items:center;gap:12px;padding:12px 4px;border-bottom:1px solid var(--line)}.tk-li:last-child{border-bottom:0}',
    '.tk-li .ic{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;font-size:19px;background:linear-gradient(135deg,var(--c1,#8b5cf6),var(--c2,#38bdf8))}',
    '.tk-li .t{flex:1;min-width:0}.tk-li .t b{display:block;font-size:14.5px}.tk-li .t small{color:var(--muted);font-size:12.5px}',
    '.tk-amt{font-weight:900;white-space:nowrap}.tk-amt.p{color:#22c55e}.tk-amt.m{color:#f43f5e}',
    '.tk-st{font-size:11px;font-weight:900;padding:2px 8px;border-radius:99px;margin-left:6px;vertical-align:1px}.tk-st.cho{background:#f59e0b26;color:#f59e0b}.tk-st.xong{background:#22c55e22;color:#22c55e}.tk-st.huy{background:#f43f5e22;color:#f43f5e}',
    '.tk-day{font-size:12px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:14px 0 2px}',
    '.tk-empty{text-align:center;color:var(--muted);padding:30px 10px}.tk-empty b{display:block;font-size:40px;margin-bottom:6px}',
    '.tk-ccg{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}.tk-ccg button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 6px;border:1px solid var(--line);background:var(--soft);border-radius:14px;color:inherit;font:inherit;cursor:pointer;text-align:center}',
    '.tk-ccg button:hover{border-color:var(--c1)}.tk-ccg .ic{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;font-size:19px;background:linear-gradient(135deg,var(--c1),var(--c2))}.tk-ccg b{font-size:12px;line-height:1.25}',
    '.tk-bar{display:block;height:5px;border-radius:9px;background:var(--line);margin-top:5px;overflow:hidden;max-width:220px}.tk-bar i{display:block;height:100%;background:linear-gradient(90deg,#22c55e,#f59e0b)}',
    '.tk-avs{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.tk-avs button{width:42px;height:42px;border-radius:50%;border:2px solid transparent;background:var(--soft);font-size:21px}',
    '.tk-avs button.on{border-color:var(--brand)}.tk-cols{display:flex;gap:8px;flex-wrap:wrap}.tk-cols button{width:30px;height:30px;border-radius:50%;border:3px solid transparent;background:var(--c)}.tk-cols button.on{border-color:var(--ink)}',
    '.tk-vb{font-size:11px;font-weight:900;padding:2px 8px;border-radius:99px;background:#f59e0b26;color:#f59e0b;margin-left:6px}.tk-vb.ok{background:#22c55e22;color:#22c55e}',
    '.tk-2{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
    '@media (max-width:760px){.tk-fb{grid-template-columns:1fr;grid-template-rows:auto 1fr}.tk-nav{flex-direction:row;overflow-x:auto;border-right:0;border-bottom:1px solid var(--line);padding:8px 10px;scrollbar-width:none}',
    ' .tk-nav::-webkit-scrollbar{display:none}.tk-nav .me{display:none}.tk-nb{flex:none;padding:9px 14px}.tk-nb.out{margin:0}.tk-main{padding:16px 16px 40px}.tk-pay{grid-template-columns:1fr}.tk-pay img{max-width:240px;margin:0 auto;display:block}.tk-2{grid-template-columns:1fr}}',
    '@media (max-width:520px){.tk-who{display:none}.tk-btn{padding:4px}.tk-login{padding:9px 14px}.tk-pop{position:fixed;left:12px;right:12px;top:calc(64px + env(safe-area-inset-top));width:auto}}',
    '.tk-qk{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0}.tk-qk button{display:flex;flex-direction:column;align-items:center;gap:2px;border:1px solid var(--line);background:var(--soft);border-radius:12px;padding:8px 4px;font-size:17px;color:var(--ink)}.tk-qk button span{font-size:11.5px;font-weight:700}.tk-qk button:hover{border-color:var(--brand)}',
    '.tk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}',
    '.tk-ph-it{position:relative;display:block;aspect-ratio:1;border-radius:14px;overflow:hidden;background:var(--soft);color:#fff;text-decoration:none}.tk-ph-it img{width:100%;height:100%;object-fit:cover;display:block}',
    '.tk-ph-it span{position:absolute;left:6px;top:6px;font-size:10.5px;font-weight:900;padding:2px 8px;border-radius:99px;color:#fff}.tk-ph-it small{position:absolute;inset:auto 0 0;padding:14px 8px 6px;font-size:11.5px;background:linear-gradient(transparent,rgba(0,0,0,.75))}',
    '.tk-toast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));z-index:100100;transform:translate(-50%,20px);opacity:0;pointer-events:none;max-width:calc(100vw - 32px);padding:12px 18px;border-radius:14px;background:#1c1530;color:#f4f0ff;font:700 14px system-ui,sans-serif;transition:.3s}.tk-toast.show{opacity:1;transform:translate(-50%,0)}',
    '.tk-go.g{display:block}'
  ].join('\n');
  /* Trang nào không có biến màu riêng thì dùng màu mặc định (tím tối) */
  css.textContent = ':root{--tkc-card:var(--card,var(--bg-2,#17122a));--tkc-line:var(--line,var(--border,rgba(255,255,255,.09)));--tkc-line2:var(--line2,var(--border-strong,rgba(255,255,255,.16)));--tkc-ink:var(--ink,var(--text,#f4f0ff));--tkc-muted:var(--muted,var(--text-soft,#a9a0c4));--tkc-brand:var(--brand,var(--violet,#8b5cf6));--tkc-brand2:var(--brand2,var(--pink,#ec4899));--tkc-soft:var(--soft,var(--surface-2,rgba(255,255,255,.06)));--tkc-bg:var(--bg,#0d0a17);--tkc-bg2:var(--bg2,var(--bg-2,#120e1f))}\n' +
    '.tk-btn{color:var(--tkc-ink)}.tk-av{text-shadow:0 1px 2px rgba(0,0,0,.35);background:color-mix(in srgb,var(--av,#8b5cf6) 78%,#000)!important}html[data-kvmode=light] .tk-pts,html[data-theme=light] .tk-pts{color:#b45309}\n' +
    css.textContent.replace(/var\(--(card|line2|line|ink|muted|brand2|brand|soft|bg2|bg)\)/g, 'var(--tkc-$1)');
  document.head.appendChild(css);

  /* ================= Avatar ================= */
  function av(u, cls) {
    var t = u.avatar || (u.ten || '?').trim().split(/\s+/).pop().charAt(0).toUpperCase();
    return '<span class="tk-av ' + (cls || '') + '" style="--av:' + esc(u.mau || '#8b5cf6') + '">' + esc(t) + '</span>';
  }

  /* ================= Nút trên thanh ================= */
  var wrap = el('<div class="tk-wrap"></div>'), pop = null, hoverT = null;
  function mountBtn() {
    var host = document.getElementById('tkHost');
    if (host) host.appendChild(wrap);
    else { var bar = document.querySelector('.top .wrap') || document.querySelector('header.top'); if (!bar) return; var back = bar.querySelector('.back'); bar.insertBefore(wrap, back && back.parentNode === bar ? back : null); }
    paintBtn();
  }
  function paintBtn() {
    if (!user) { wrap.innerHTML = '<button class="tk-btn tk-login" type="button" data-tk="auth">👤 Đăng nhập</button>'; pop = null; if (APP && ov.parentNode) openAuth('dn'); return; }
    wrap.innerHTML = '<button class="tk-btn" type="button" data-tk="pop" aria-haspopup="menu" aria-expanded="false">' + av(user) +
      '<span class="tk-who"><b>' + esc(user.ten) + '</b><span class="tk-pts">⭐ ' + num(user.diem) + ' điểm</span></span></button>' +
      '<div class="tk-pop" role="menu">' +
      '<div class="tk-ph">' + av(user, 'lg') + '<div><b>' + esc(user.ten) + '</b><small>' + esc(user.email) + '</small></div></div>' +
      '<div class="tk-bal" data-tk="open:vi"><small>SỐ DƯ</small><div class="v">' + num(user.diem) + ' <span>điểm</span></div><div class="eq">≈ ' + vnd(user.diem) + '</div><button class="nap" type="button" data-tk="open:vi:nap">＋ Nạp</button></div>' +
      '<button class="tk-mi" type="button" data-tk="open:vi"><i>💳</i><span>Ví điểm<small>Nạp điểm & giao dịch</small></span><em>›</em></button>' +
      '<button class="tk-mi" type="button" data-tk="open:cc"><i>🧰</i><span>Công cụ của tôi<small>Đã ghim, lượt AI, gói Pro</small></span><em>›</em></button>' +
      '<button class="tk-mi" type="button" data-tk="open:ls"><i>🕘</i><span>Lịch sử dùng<small>Công cụ bạn đã mở</small></span><em>›</em></button>' +
      '<button class="tk-mi" type="button" data-tk="open:tk"><i>👤</i><span>Thông tin tài khoản<small>Tên, avatar, mật khẩu</small></span><em>›</em></button>' +
      '<div class="tk-qk"><button type="button" data-tk="open:anh">📸<span>Ảnh</span></button><button type="button" data-tk="open:cho">🛍️<span>Chợ</span></button><button type="button" data-tk="open:tiem">🏪<span>Đơn Tiệm</span></button><button type="button" data-tk="open:pm">💻<span>Phần mềm</span></button><button type="button" data-tk="open:tb">🔔<span>Thông báo</span></button><button type="button" data-tk="open:lk">🔗<span>Liên kết</span></button></div>' +
      '<div class="tk-sep"></div><button class="tk-mi" type="button" data-tk="out"><i>🚪</i><span>Đăng xuất</span></button></div>';
    pop = wrap.querySelector('.tk-pop');
  }
  function showPop(v) { if (!pop) return; pop.classList.toggle('open', v); var b = wrap.querySelector('[data-tk=pop]'); if (b) b.setAttribute('aria-expanded', v); }
  var finePointer = matchMedia('(hover:hover) and (pointer:fine)').matches;
  wrap.addEventListener('mouseenter', function () { if (!finePointer || !pop) return; clearTimeout(hoverT); hoverT = setTimeout(function () { showPop(true); }, 120); });
  wrap.addEventListener('mouseleave', function () { if (!finePointer || !pop) return; clearTimeout(hoverT); hoverT = setTimeout(function () { showPop(false); }, 260); });
  document.addEventListener('click', function (e) { if (pop && pop.classList.contains('open') && !wrap.contains(e.target)) showPop(false); });

  /* ================= Đăng nhập / đăng ký ================= */
  var ov = el('<div class="tk-ov" role="dialog" aria-modal="true" aria-label="Tài khoản"><div class="tk-auth" id="tkAuth"></div></div>');
  var mode = 'dn';
  function locked() { return APP && !user; }
  function openAuth(m) { mode = m || mode; ov.classList.toggle('lock', locked()); paintAuth(); ov.classList.add('open'); setTimeout(function () { var i = ov.querySelector('input'); if (i) i.focus(); }, 60); }
  function closeAuth() { if (locked()) return; ov.classList.remove('open', 'lock'); }
  function fld(id, label, type, ph, extra) {
    return '<label class="tk-f">' + label + '<span class="tk-in" id="w-' + id + '"><input id="' + id + '" type="' + type + '" placeholder="' + esc(ph) + '"' + (extra || '') + '>' +
      (type === 'password' ? '<button class="eye" type="button" data-eye="' + id + '" aria-label="Hiện mật khẩu">👁</button>' : '') + '</span><span class="tk-hint" id="h-' + id + '"></span></label>';
  }
  function paintAuth() {
    var reg = mode === 'dk';
    ov.firstChild.innerHTML = (locked() ? '<div class="tk-gate"><img src="/congcu/icons/icon-192.png" alt=""><div><b>TGU Công cụ</b><small>Đăng nhập tài khoản đã đăng ký để sử dụng phần mềm</small></div></div>' : '<button class="tk-x" type="button" data-tk="close" aria-label="Đóng">✕</button>') +
      '<h3>' + (reg ? 'Tạo tài khoản ✨' : 'Chào mừng trở lại 👋') + '</h3><p class="s">' + (reg ? 'Để lưu điểm, nạp điểm và lịch sử dùng công cụ.' : 'Đăng nhập để dùng ví điểm và lịch sử.') + '</p>' +
      '<div class="tk-tabs"><button type="button" data-mode="dn" class="' + (reg ? '' : 'on') + '">Đăng nhập</button><button type="button" data-mode="dk" class="' + (reg ? 'on' : '') + '">Đăng ký</button></div>' +
      '<form id="tkForm" novalidate>' +
      (reg ? fld('fTen', 'Tên hiển thị', 'text', 'VD: Minh Anh', ' autocomplete="nickname" maxlength="40"') +
        fld('fSdt', 'Số điện thoại', 'tel', '0912 345 678', ' autocomplete="tel" inputmode="tel" maxlength="16"') +
        fld('fMail', 'Gmail', 'email', 'tenban@gmail.com', ' autocomplete="email" inputmode="email" maxlength="80"') +
        fld('fMk', 'Mật khẩu', 'password', 'Tối thiểu 8 ký tự', ' autocomplete="new-password"') +
        fld('fMk2', 'Nhập lại mật khẩu', 'password', 'Nhập lại mật khẩu', ' autocomplete="new-password"') +
        '<div class="tk-note"><span>🔗</span><span><b>Một tài khoản cho cả web</b>: dùng luôn cho Công cụ, TGU Library, Chợ đồ cũ, Tiệm tạp hoá — đăng nhập 1 lần là xong. Bấm “Tạo tài khoản” là bạn đồng ý dùng chung họ tên, SĐT, Gmail cho các mục này.</span></div>' +
        '<div class="tk-note"><span>🔐</span><span><b>Điền đúng số điện thoại và Gmail của bạn</b> — sẽ dùng để gửi mã xác nhận và lấy lại mật khẩu.</span></div>'
      : fld('fDn', 'Số điện thoại hoặc Gmail', 'text', '0912345678 hoặc tenban@gmail.com', ' autocomplete="username"') +
        fld('fMk', 'Mật khẩu', 'password', 'Mật khẩu', ' autocomplete="current-password"')) +
      '<p class="tk-err" id="tkErr"></p><button class="tk-go" id="tkGo" type="submit">' + (reg ? 'Tạo tài khoản' : 'Đăng nhập') + '</button>' +
      '<p class="s" style="text-align:center;margin:14px 0 0">' + (reg ? 'Đã có tài khoản? <a href="#" data-mode="dn" style="color:var(--brand);font-weight:800">Đăng nhập</a>' : 'Chưa có tài khoản? <a href="#" data-mode="dk" style="color:var(--brand);font-weight:800">Đăng ký miễn phí</a>') + '</p></form>';
  }
  function phoneOk(v) { v = v.replace(/[\s.()-]/g, '').replace(/^\+84/, '0').replace(/^84(?=\d{9}$)/, '0'); return /^0[35789]\d{8}$/.test(v); }
  function mailOk(v) { v = v.trim().toLowerCase(); return /^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?@gmail\.com$/.test(v) && !/\.\./.test(v); }
  var RULES = {
    fTen: function (v) { v = v.trim(); return v.length < 2 ? 'Tên tối thiểu 2 ký tự' : ''; },
    fSdt: function (v) { return phoneOk(v) ? '' : 'Số điện thoại Việt Nam 10 số, bắt đầu bằng 03, 05, 07, 08, 09'; },
    fMail: function (v) { return mailOk(v) ? '' : (/@/.test(v) && !/@gmail\.com$/i.test(v.trim()) ? 'Chỉ nhận địa chỉ @gmail.com' : 'Gmail không hợp lệ (VD: tenban@gmail.com)'); },
    fMk: function (v) { return mode === 'dk' && v.length < 8 ? 'Mật khẩu tối thiểu 8 ký tự' : (!v ? 'Nhập mật khẩu' : ''); },
    fMk2: function (v) { return v !== (document.getElementById('fMk') || {}).value ? 'Mật khẩu nhập lại chưa khớp' : ''; },
    fDn: function (v) { return phoneOk(v) || mailOk(v) ? '' : 'Nhập số điện thoại hoặc Gmail đã đăng ký'; }
  };
  function check(id, show) {
    var i = document.getElementById(id); if (!i || !RULES[id]) return true;
    var m = RULES[id](i.value), w = document.getElementById('w-' + id), h = document.getElementById('h-' + id);
    if (show || i.value) { w.className = 'tk-in ' + (m ? 'bad' : 'good'); h.className = 'tk-hint ' + (m ? 'bad' : 'good'); h.textContent = m || (id === 'fSdt' || id === 'fMail' ? '✓ Hợp lệ' : ''); }
    return !m;
  }
  ov.addEventListener('input', function (e) { if (e.target.id && RULES[e.target.id]) { var w = document.getElementById('w-' + e.target.id); if (w.classList.contains('bad') || e.target.id === 'fMk2' || e.target.id === 'fSdt' || e.target.id === 'fMail') check(e.target.id); } });
  ov.addEventListener('focusout', function (e) { if (e.target.id && RULES[e.target.id] && e.target.value) check(e.target.id); });
  ov.addEventListener('submit', function (e) {
    e.preventDefault();
    var ids = mode === 'dk' ? ['fTen', 'fSdt', 'fMail', 'fMk', 'fMk2'] : ['fDn', 'fMk'], ok = true, first = null;
    ids.forEach(function (id) { if (!check(id, true)) { ok = false; first = first || id; } });
    if (!ok) { document.getElementById(first).focus(); return; }
    var v = function (id) { return document.getElementById(id).value; }, go = document.getElementById('tkGo'), er = document.getElementById('tkErr');
    go.disabled = true; go.textContent = 'Đang xử lý…'; er.classList.remove('show');
    var req = mode === 'dk' ? call('dangky', { ten: v('fTen'), sdt: v('fSdt'), email: v('fMail'), mk: v('fMk') }) : call('dangnhap', { dn: v('fDn'), mk: v('fMk') });
    var mk = v('fMk');
    req.then(function (j) {
      setSession(j.token, j.user); closeAuth(); emit('cc:login');
      toast(mode === 'dk' ? '🎉 Tạo tài khoản thành công! Chào ' + j.user.ten : '👋 Chào ' + j.user.ten);
      bridge({ sdt: j.user.sdt, email: j.user.email, ten: j.user.ten, mk: mk }).then(bridgeDone);
    }).catch(function (err) { er.textContent = err.message; er.classList.add('show'); go.disabled = false; go.textContent = mode === 'dk' ? 'Tạo tài khoản' : 'Đăng nhập'; });
  });
  ov.addEventListener('click', function (e) {
    if (e.target === ov || e.target.closest('[data-tk=close]')) return closeAuth();
    var mm = e.target.closest('[data-mode]'); if (mm) { e.preventDefault(); mode = mm.getAttribute('data-mode'); paintAuth(); var i = ov.querySelector('input'); if (i) i.focus(); return; }
    var ey = e.target.closest('[data-eye]'); if (ey) { var inp = document.getElementById(ey.getAttribute('data-eye')); inp.type = inp.type === 'password' ? 'text' : 'password'; ey.textContent = inp.type === 'password' ? '👁' : '🙈'; }
  });

  /* ================= Bảng đầy đủ: Ví / Lịch sử / Tài khoản ================= */
  var full = el('<div class="tk-full" role="dialog" aria-modal="true" aria-label="Tài khoản của tôi"><div class="tk-fh"><button class="bk" type="button" data-tk="shut">← Quay lại</button><b id="tkFT">Tài khoản</b></div><div class="tk-fb"><nav class="tk-nav" id="tkNav"></nav><div class="tk-main" id="tkMain"></div></div></div>');
  var panelOpen = false, sec = 'vi', napSel = 50, pendingPay = null, txCache = null, lsCache = null, pushedFull = false;
  var SECS = { vi: ['💳', 'Ví điểm'], ls: ['🕘', 'Lịch sử dùng'], cc: ['🧰', 'Công cụ của tôi'], anh: ['📸', 'Ảnh của tôi'], cho: ['🛍️', 'Tin Chợ của tôi'], tiem: ['🏪', 'Đơn hàng Tiệm'], pm: ['💻', 'Phần mềm đã tải'], tc: ['🎮', 'Trò chơi'], tb: ['🔔', 'Thông báo'], lk: ['🔗', 'Liên kết tài khoản'], tk: ['👤', 'Thông tin tài khoản'] };
  var tcCache = null;
  var anhCache = null, choCache = null, shopCache = null, blobUrls = [];
  function openFull(s, sub) {
    if (!user) return openAuth('dn');
    showPop(false); sec = SECS[s] ? s : 'vi'; panelOpen = true;
    full.classList.add('open'); document.body.style.overflow = 'hidden';
    if (!pushedFull) { history.pushState({ tk: sec }, '', location.pathname + location.search + '#tai-khoan'); pushedFull = true; }
    paintPanel(); refresh();
    if (sub === 'nap') setTimeout(function () { var n = document.getElementById('tkNap'); if (n) n.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120);
  }
  function shutFull(fromHistory) {
    if (!panelOpen) return; panelOpen = false; full.classList.remove('open'); document.body.style.overflow = '';
    if (!fromHistory && pushedFull) history.back(); pushedFull = false;
  }
  addEventListener('popstate', function () { if (panelOpen && location.hash !== '#tai-khoan') { pushedFull = false; shutFull(true); } });
  function refresh() {
    call('toi').then(function (j) { setUser(j.user); }).catch(function () {});
    if (sec === 'vi') call('giaodich').then(function (j) { txCache = j.list; if (panelOpen && sec === 'vi') paintPanel(); }).catch(function () {});
    if (sec === 'ls' || sec === 'pm') call('lichsu').then(function (j) { lsCache = j.list; taiCache = j.tai || []; if (panelOpen && (sec === 'ls' || sec === 'pm')) paintPanel(); }).catch(function () {});
    var rp = function (s2) { if (panelOpen && sec === s2) paintPanel(); };
    if (sec === 'cc') loadCc(function () { rp('cc'); });
    if (sec === 'tc') fetch('/api/trochoi/toi', { headers: { authorization: 'Bearer ' + token } }).then(function (r) { return r.json(); }).then(function (j) { tcCache = j.ok ? j : { err: j.error }; rp('tc'); }).catch(function () { tcCache = { err: 'Không tải được' }; rp('tc'); });
    if (sec === 'anh') fetch('/api/tv/cuatoi', { headers: tvHdr() }).then(function (r) { return r.json(); }).then(function (j) { anhCache = j.list || []; rp('anh'); }).catch(function () { anhCache = []; rp('anh'); });
    if (sec === 'cho') { var cs = lsGet('cho_session'); if (!cs) { choCache = 'nolink'; rp('cho'); } else choApi({ action: 'choMine', token: cs.token }).then(function (j) { choCache = j.items || []; rp('cho'); }, function (e) { choCache = { err: e.message }; rp('cho'); }); }
    if (sec === 'tiem') { var st = lsGet('tth_token'); if (!st) { shopCache = 'nolink'; rp('tiem'); } else Promise.all([shopApi('myOrders', {}, st), call('tiem/ds').catch(function () { return { list: [] }; })]).then(function (x) { shopCache = x[0] || []; shopCache.paid = (x[1].list || []).reduce(function (m, r) { m[r.code] = r; return m; }, {}); rp('tiem'); }, function (e) { shopCache = { err: e.message }; rp('tiem'); }); }
  }
  function paintPanel() {
    if (!user) return shutFull();
    document.getElementById('tkFT').textContent = SECS[sec][1];
    document.getElementById('tkNav').innerHTML = '<div class="me">' + av(user, 'xl') + '<b>' + esc(user.ten) + '</b><small>⭐ ' + num(user.diem) + ' điểm</small></div>' +
      Object.keys(SECS).map(function (k) { return '<button class="tk-nb' + (k === sec ? ' on' : '') + '" type="button" data-sec="' + k + '">' + SECS[k][0] + ' ' + SECS[k][1] + '</button>'; }).join('') +
      '<button class="tk-nb out" type="button" data-tk="out">🚪 Đăng xuất</button>';
    var m = document.getElementById('tkMain');
    m.innerHTML = sec === 'vi' ? pVi() : sec === 'ls' ? pLs() : sec === 'cc' ? pCc() : sec === 'anh' ? pAnh() : sec === 'cho' ? pCho() : sec === 'tiem' ? pTiem() : sec === 'pm' ? pPm() : sec === 'tc' ? pTc() : sec === 'tb' ? pTb() : sec === 'lk' ? pLk() : pTk();
    if (sec === 'anh') loadThumbs();
  }
  function pVi() {
    var P = phi(), pk = [20, 50, 100, 200, 500, 1000];
    var h = '<h2>Ví điểm</h2><p class="sub">Dùng điểm để mở các công cụ PRO. <b>1 điểm = 1.000đ</b>.</p>' +
      '<div class="tk-big"><small>SỐ DƯ HIỆN TẠI</small><div class="v">' + num(user.diem) + ' <span>điểm</span></div><div class="eq">≈ ' + vnd(user.diem) + '</div><span class="rate">1 điểm = 1.000đ</span></div>';
    h += '<div class="tk-card" id="tkNap"><h4>＋ Nạp điểm</h4>';
    if (P.mien_phi) h += '<div class="tk-note"><span>🎁</span><span>Hiện mọi công cụ đang <b>miễn phí</b>. Bạn vẫn có thể nạp trước để dùng khi công cụ PRO mở bán.</span></div>';
    if (pendingPay) h += payBox(pendingPay);
    else {
      h += '<div class="tk-pk">' + pk.map(function (d) { return '<button type="button" data-pk="' + d + '" class="' + (d === napSel ? 'on' : '') + '"><b>' + num(d) + '</b><small>' + vnd(d) + '</small></button>'; }).join('') + '</div>' +
        '<div class="tk-row"><label class="tk-f" style="flex:1;min-width:160px;margin:0">Hoặc nhập số điểm<span class="tk-in"><input id="tkNapN" type="number" min="10" max="50000" step="1" value="' + napSel + '" inputmode="numeric"></span></label>' +
        '<div style="flex:1;min-width:160px"><div style="color:var(--muted);font-size:13px;font-weight:700">Thành tiền</div><div id="tkNapV" style="font-size:22px;font-weight:900">' + vnd(napSel) + '</div></div></div>' +
        '<button class="tk-go" type="button" data-tk="napgo" style="margin-top:14px">Tạo yêu cầu nạp</button>';
    }
    h += '</div><div class="tk-card"><h4>📜 Giao dịch</h4>' + txList() + '</div>';
    return h;
  }
  function payBox(t) {
    var P = phi(), bank = (P.ngan_hang || '').trim(), acc = (P.so_tk || '').trim(), name = (P.chu_tk || '').trim(), money = t.diem * 1000;
    if (!bank || !acc) return '<div class="tk-note"><span>⏳</span><span>Đã tạo yêu cầu nạp <b>' + num(t.diem) + ' điểm</b> (mã <b>' + esc(t.ma) + '</b>). Kênh chuyển khoản chưa được cấu hình — admin sẽ liên hệ hoặc cập nhật sớm.</span></div><button class="tk-go g" type="button" data-tk="napnew">Tạo yêu cầu khác</button>';
    var qr = 'https://img.vietqr.io/image/' + encodeURIComponent(bank) + '-' + encodeURIComponent(acc) + '-compact2.png?amount=' + money + '&addInfo=' + encodeURIComponent(t.ma) + '&accountName=' + encodeURIComponent(name);
    return '<div class="tk-pay"><img src="' + esc(qr) + '" alt="Mã QR chuyển khoản" loading="lazy"><div>' +
      '<div class="tk-kv"><span>Ngân hàng</span><b>' + esc(bank) + '</b></div>' +
      '<div class="tk-kv"><span>Số tài khoản</span><b>' + esc(acc) + '<button class="tk-cp" type="button" data-cp="' + esc(acc) + '">Chép</button></b></div>' +
      (name ? '<div class="tk-kv"><span>Chủ tài khoản</span><b>' + esc(name) + '</b></div>' : '') +
      '<div class="tk-kv"><span>Số tiền</span><b>' + money.toLocaleString('vi-VN') + 'đ<button class="tk-cp" type="button" data-cp="' + money + '">Chép</button></b></div>' +
      '<div class="tk-kv"><span>Nội dung CK</span><b style="color:#f59e0b">' + esc(t.ma) + '<button class="tk-cp" type="button" data-cp="' + esc(t.ma) + '">Chép</button></b></div>' +
      '<div class="tk-note" style="margin-top:10px"><span>ℹ️</span><span>Quét QR hoặc chuyển khoản <b>đúng nội dung</b>. Điểm được cộng sau khi admin xác nhận (thường trong vài giờ).</span></div>' +
      '<button class="tk-go g" type="button" data-tk="napnew">Xong · Tạo yêu cầu khác</button></div></div>';
  }
  function txList() {
    if (!txCache) return '<div class="tk-empty">Đang tải…</div>';
    if (!txCache.length) return '<div class="tk-empty"><b>🪙</b>Chưa có giao dịch nào.</div>';
    var L = { nap: ['💳', 'Nạp điểm'], dung: ['🧰', 'Dùng công cụ'], admin: ['🎁', 'Điều chỉnh'], tiem: ['🏪', 'Trả đơn Tiệm'], hoan: ['↩️', 'Hoàn điểm đơn Tiệm'], video: ['⬇️', 'Gói Pro Tải video'] }, S = { cho: 'Chờ duyệt', xong: 'Thành công', huy: 'Đã huỷ' };
    return txCache.map(function (t) {
      var l = L[t.loai] || ['•', t.loai], plus = t.diem > 0 && t.loai !== 'dung';
      return '<div class="tk-li"><span class="ic">' + l[0] + '</span><div class="t"><b>' + l[1] + '<span class="tk-st ' + esc(t.tt) + '">' + (S[t.tt] || t.tt) + '</span></b><small>' + when(t.ts) + (t.ma ? ' · ' + esc(t.ma) : '') + (t.ghichu ? ' · ' + esc(t.ghichu) : '') + '</small></div>' +
        (t.tt === 'cho' && t.loai === 'nap' ? '<button class="tk-cp" type="button" data-huy="' + t.id + '">Huỷ</button>' : '') +
        '<span class="tk-amt ' + (t.tt !== 'xong' ? '' : plus ? 'p' : 'm') + '">' + (plus ? '+' : '−') + num(Math.abs(t.diem)) + '</span></div>';
    }).join('');
  }
  function tvHdr() { var h = { authorization: 'Bearer ' + token }; try { var o = localStorage.getItem('tv-own'); if (o) h['x-tv-own'] = o; } catch (e) {} return h; }
  function loadThumbs() {
    blobUrls.forEach(URL.revokeObjectURL); blobUrls = [];
    full.querySelectorAll('img[data-tv]').forEach(function (im) {
      fetch('/api/tv/anh/' + im.getAttribute('data-tv') + '/t', { headers: tvHdr() }).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { if (b) { var u = URL.createObjectURL(b); blobUrls.push(u); im.src = u; } });
    });
  }
  function head(t, sub, link, linkTxt) { return '<h2>' + t + '</h2><p class="sub">' + sub + (link ? ' <a href="' + link + '" style="color:var(--brand);font-weight:800">' + linkTxt + ' →</a>' : '') + '</p>'; }
  function nolink(what) { return '<div class="tk-card"><div class="tk-empty"><b>🔗</b>Tài khoản ' + what + ' chưa được liên kết.<br><br><button class="tk-go" type="button" data-sec="lk" style="max-width:240px">Liên kết ngay</button></div></div>'; }
  function pAnh() {
    var h = head('Ảnh của tôi', 'Ảnh bạn đã đăng lên TGU Library. Ảnh chỉ hiện công khai sau khi được duyệt.', '/thuvien/', 'Mở TGU Library');
    if (!anhCache) return h + '<div class="tk-card"><div class="tk-empty">Đang tải…</div></div>';
    if (!anhCache.length) return h + '<div class="tk-card"><div class="tk-empty"><b>📷</b>Bạn chưa đăng ảnh nào.<br><br><a class="tk-go" href="/thuvien/" style="display:inline-block;max-width:220px;text-decoration:none">Đăng ảnh đầu tiên</a></div></div>';
    var S = { cho: ['Chờ duyệt', '#f59e0b'], ok: ['Đã đăng', '#22c55e'], tu: ['Bị từ chối', '#f43f5e'] };
    return h + '<div class="tk-card"><p class="sub" style="margin:0 0 10px">' + anhCache.length + ' ảnh · ' + anhCache.filter(function (x) { return x.tt === 'ok'; }).length + ' đã đăng · ' + anhCache.filter(function (x) { return x.tt === 'cho'; }).length + ' chờ duyệt</p><div class="tk-grid">' +
      anhCache.map(function (x) { var st = S[x.tt] || S.cho; return '<a class="tk-ph-it" href="' + (x.tt === 'ok' ? '/thuvien/?anh=' + x.id : '/thuvien/') + '"><img data-tv="' + x.id + '" alt=""><span style="background:' + st[1] + '">' + st[0] + '</span>' + (x.cap ? '<small>' + esc(x.cap) + '</small>' : '') + '</a>'; }).join('') + '</div></div>';
  }
  function pCho() {
    var h = head('Tin Chợ của tôi', 'Tin bạn đăng ở Chợ đồ cũ.', '/cho', 'Mở Chợ đồ cũ');
    if (choCache === 'nolink') return h + nolink('Chợ đồ cũ');
    if (!choCache) return h + '<div class="tk-card"><div class="tk-empty">Đang tải…</div></div>';
    if (choCache.err) return h + '<div class="tk-card"><div class="tk-empty">⚠️ ' + esc(choCache.err) + '</div></div>' + nolink('Chợ đồ cũ');
    if (!choCache.length) return h + '<div class="tk-card"><div class="tk-empty"><b>🛍️</b>Bạn chưa đăng tin nào.<br><br><a class="tk-go" href="/cho" style="display:inline-block;max-width:220px;text-decoration:none">Đăng tin bán đồ</a></div></div>';
    var B = { active: ['Đang bán', 'xong'], sold: ['Đã bán', 'cho'], expired: ['Hết hạn', 'huy'] };
    return h + '<div class="tk-card">' + choCache.map(function (i) {
      var b = B[i.status] || B.active, img = (i.images || [])[0];
      return '<div class="tk-li"><span class="ic" style="' + (img ? 'background:url(\'' + esc(img) + '\') center/cover' : '') + '">' + (img ? '' : '🛍️') + '</span><div class="t"><b>' + esc(i.title) + '<span class="tk-st ' + b[1] + '">' + b[0] + '</span></b><small>' + (+i.price || 0).toLocaleString('vi-VN') + 'đ</small></div></div>';
    }).join('') + '</div>';
  }
  var SHOP_ST = { pending: ['⏳ Chờ thanh toán', 'cho'], paid: ['💳 Đã thanh toán', 'xong'], delivered: ['📦 Đã giao', 'xong'], warranty: ['🛡️ Bảo hành', 'cho'], cancelled: ['✖️ Đã huỷ', 'huy'], refunded: ['↩️ Hoàn tiền', 'huy'] };
  function pTiem() {
    var h = head('Đơn hàng Tiệm', 'Đơn bạn đặt ở Tiệm tạp hoá. Đơn chờ thanh toán có thể trả bằng <b>điểm nạp</b> (1 điểm = 1.000đ).', '/shop', 'Mở Tiệm');
    if (shopCache === 'nolink') return h + nolink('Tiệm tạp hoá');
    if (!shopCache) return h + '<div class="tk-card"><div class="tk-empty">Đang tải…</div></div>';
    if (shopCache.err) return h + '<div class="tk-card"><div class="tk-empty">⚠️ ' + esc(shopCache.err) + '</div></div>' + nolink('Tiệm tạp hoá');
    if (!shopCache.length) return h + '<div class="tk-card"><div class="tk-empty"><b>🏪</b>Bạn chưa có đơn nào.<br><br><a class="tk-go" href="/shop" style="display:inline-block;max-width:220px;text-decoration:none">Ghé Tiệm</a></div></div>';
    var paid = shopCache.paid || {};
    return h + '<div class="tk-card">' + shopCache.map(function (o) {
      var st = SHOP_ST[o.status] || [o.status, 'cho'], need = Math.ceil((+o.total || 0) / 1000), pp = paid[o.code];
      return '<div class="tk-li"><span class="ic">🧾</span><div class="t"><b>' + esc(o.code) + '<span class="tk-st ' + st[1] + '">' + (pp && o.status === 'pending' ? '⭐ Đã trả bằng điểm · chờ tiệm xác nhận' : st[0]) + '</span></b><small>' + esc((o.items || []).map(function (i) { return i.name; }).join(', ')) + '</small></div>' +
        '<div style="text-align:right;flex:none"><div class="tk-amt">' + (+o.total || 0).toLocaleString('vi-VN') + 'đ</div>' +
        (o.status === 'pending' && !pp ? '<button class="tk-cp" type="button" data-tratiem="' + esc(o.code) + '" style="margin-top:6px">⭐ Trả ' + num(need) + ' điểm</button>' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  function pPm() {
    var h = head('Phần mềm đã tải', 'Phần mềm bạn đã tải về máy tính. Khi có bản mới, bạn sẽ được hỏi cập nhật.', '/congcu/', 'Mở Công cụ');
    if (!taiCache) return h + '<div class="tk-card"><div class="tk-empty">Đang tải…</div></div>';
    return h + (taiCard() || '<div class="tk-card"><div class="tk-empty"><b>💻</b>Bạn chưa tải phần mềm nào.</div></div>');
  }
  function pTc() {
    var h = head('Trò chơi', 'Thành tích cờ vua, cờ tướng của bạn. Chỉ ván chơi với máy khi đã đăng nhập mới được tính điểm xếp hạng.', '/trochoi/#bxh', 'Bảng xếp hạng');
    if (!tcCache) return h + '<div class="tk-card"><div class="tk-empty">Đang tải…</div></div>';
    if (tcCache.err) return h + '<div class="tk-card"><div class="tk-empty"><b>⚠️</b>' + esc(tcCache.err) + '</div></div>';
    var box = function (ic, ten, x, url) { x = x || {}; return '<div class="tk-li"><span class="ic">' + ic + '</span><div class="t"><b>' + ten + '</b><small>' + (x.thang || 0) + ' thắng · ' + (x.hoa || 0) + ' hoà · ' + (x.thua || 0) + ' thua</small></div><div style="text-align:right"><b>' + num(x.diem) + ' điểm</b><br><small style="color:var(--muted)">' + (x.hang ? 'Hạng #' + x.hang : 'Chưa có hạng') + '</small></div>' + (url ? '<a class="tk-go g" href="' + url + '" style="max-width:90px;margin-left:8px">Chơi</a>' : '') + '</div>'; };
    var LV = ['', 'Dễ', 'Vừa', 'Khó'], KQ = { w: ['🏆', 'Thắng'], d: ['🤝', 'Hoà'], l: ['😵', 'Thua'] }, G = { covua: 'Cờ vua', cotuong: 'Cờ tướng' };
    var ls = (tcCache.list || []).map(function (r) { var k = KQ[r.kq] || ['•', r.kq]; return '<div class="tk-li"><span class="ic">' + k[0] + '</span><div class="t"><b>' + k[1] + ' · ' + (G[r.game] || r.game) + '</b><small>Với máy ' + LV[r.lv] + ' · ' + Math.ceil(r.nuoc / 2) + ' nước · ' + when(r.ts) + '</small></div><b>' + (r.diem ? '+' + r.diem : '0') + '</b></div>'; }).join('');
    return h + '<div class="tk-card">' + box('🏅', 'Tổng điểm', tcCache.tong) + box('♞', 'Cờ vua', tcCache.covua, '/trochoi/covua/') + box('帥', 'Cờ tướng', tcCache.cotuong, '/trochoi/cotuong/') + '</div>' +
      (function () { var p = tcCache.pv || {}, KQ2 = { w: ['🏆', 'Thắng'], d: ['🤝', 'Hoà'], l: ['😵', 'Thua'], huy: ['🚫', 'Huỷ'] }, LD = { hetgio: 'hết giờ', dauhang: 'đầu hàng', thoathuan: 'thoả thuận hoà', mate: 'chiếu hết' };
        var pl = (tcCache.pvlist || []).map(function (r) { var k = KQ2[r.kq] || ['•', r.kq]; return '<div class="tk-li"><span class="ic">' + k[0] + '</span><div class="t"><b>' + k[1] + ' · ' + (G[r.game] || r.game) + ' · với ' + esc(r.dt) + '</b><small>' + (LD[r.lydo] || r.lydo || '') + ' · ' + Math.ceil(r.nuoc / 2) + ' nước · ' + when(r.ts) + '</small></div></div>'; }).join('');
        return '<div class="tk-card"><h4 style="margin:0 0 6px">🌐 Đấu online</h4><div class="tk-li"><span class="ic">📈</span><div class="t"><b>' + (p.tl_thang || 0) + '% thắng · ' + (p.tl_hoa || 0) + '% hoà · ' + (p.tl_thua || 0) + '% thua</b><small>' + (p.thang || 0) + ' thắng · ' + (p.hoa || 0) + ' hoà · ' + (p.thua || 0) + ' thua (' + (p.van || 0) + ' ván)' + (p.can ? ' · đấu thêm ' + p.can + ' ván để có hạng' : '') + '</small></div><div style="text-align:right"><b>' + (p.hang ? 'Hạng #' + p.hang : 'Chưa có hạng') + '</b></div></div>' + pl + '</div>'; })() +
'<div class="tk-card"><h4 style="margin:0 0 6px">🕘 Ván gần đây</h4>' + (ls || '<div class="tk-empty"><b>🎮</b>Chưa có ván nào được ghi. Đăng nhập rồi thắng máy để lên bảng xếp hạng!</div>') + '</div>';
  }
  function pTb() {
    var ok = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, perm = ok ? Notification.permission : 'unsupported';
    return head('Thông báo', 'Nhận thông báo khi có confession mới, ảnh mới trên TGU Library, tin nhắn TGU Chat — kể cả khi đóng web.') +
      '<div class="tk-card"><div class="tk-kv"><span>Trạng thái trên máy này</span><b>' + (perm === 'granted' ? '✅ Đã cho phép' : perm === 'denied' ? '⛔ Đã chặn' : perm === 'unsupported' ? 'Trình duyệt chưa hỗ trợ' : 'Chưa bật') + '</b></div>' +
      '<button class="tk-go" type="button" data-tk="tbopen" style="margin-top:12px;max-width:260px">🔔 Cài đặt thông báo bài mới</button>' +
      '<a class="tk-go g" href="/app/" style="display:block;margin-top:8px;max-width:260px;text-align:center;text-decoration:none">💬 Thông báo TGU Chat (bật trong Chat › 👤)</a>' +
      (perm === 'denied' ? '<div class="tk-note" style="margin-top:12px"><span>ℹ️</span><span>Bạn đã chặn thông báo. Bấm biểu tượng 🔒 cạnh địa chỉ web → Thông báo → Cho phép.</span></div>' : '') + '</div>';
  }
  function pLk() {
    var r = lk(), cs = lsGet('cho_session'), st = lsGet('tth_token');
    var row = function (key, ic, name, linked, info, f1) {
      return '<div class="tk-card"><h4>' + ic + ' ' + name + (linked ? '<span class="tk-vb ok">✓ Đã liên kết</span>' : '<span class="tk-vb">Chưa liên kết</span>') + '</h4>' +
        (linked ? '<div class="tk-kv"><span>Tài khoản</span><b>' + esc(info || '') + '</b></div><button class="tk-go g" type="button" data-lkoff="' + key + '" style="max-width:200px;margin-top:10px">Huỷ liên kết</button>'
          : (r[key] && r[key].err ? '<div class="tk-note" style="margin:0 0 10px"><span>⚠️</span><span>' + esc(r[key].err) + '</span></div>' : '') +
            '<div class="tk-2"><label class="tk-f">' + f1 + '<span class="tk-in"><input id="lk_' + key + '_u" autocomplete="off"></span></label><label class="tk-f">Mật khẩu ' + name + '<span class="tk-in"><input id="lk_' + key + '_p" type="password" autocomplete="off"></span></label></div>' +
            '<button class="tk-go" type="button" data-lkon="' + key + '" style="max-width:260px">🔗 Liên kết tài khoản ' + name + ' có sẵn</button>') + '</div>';
    };
    return head('Liên kết tài khoản', 'Tài khoản TGU dùng chung cho cả web. Chợ đồ cũ và Tiệm tạp hoá được tự liên kết khi bạn đăng nhập — hoặc liên kết tài khoản cũ của bạn bên dưới.') +
      '<div class="tk-card"><h4>🔄 Đồng bộ lại tự động</h4><p class="sub" style="margin:0 0 10px">Nhập mật khẩu tài khoản TGU để tự đăng nhập / tạo tài khoản Chợ và Tiệm bằng SĐT ' + esc(user.sdt) + '.</p><div class="tk-row"><span class="tk-in" style="flex:1;min-width:180px"><input id="lk_re" type="password" placeholder="Mật khẩu tài khoản TGU"></span><button class="tk-go" type="button" data-tk="lkre" style="max-width:180px">Đồng bộ</button></div></div>' +
      row('cho', '🛍️', 'Chợ đồ cũ', !!cs, cs && cs.user && (cs.user.name + (cs.user.phone ? ' · ' + cs.user.phone : '')), 'SĐT hoặc Gmail đã đăng ký Chợ') +
      row('shop', '🏪', 'Tiệm tạp hoá', !!st, r.shop && r.shop.ok ? (r.shop.ten + ' (@' + r.shop.user + ')') : 'Đã đăng nhập', 'Tên đăng nhập Tiệm') +
      '<div class="tk-card"><h4>💬 TGU Chat</h4><p class="sub" style="margin:0">TGU Chat dùng danh tính ẩn danh riêng (mã hoá đầu-cuối) nên không gắn với tài khoản — để bảo vệ sự ẩn danh của bạn.</p></div>';
  }
  function taiCard() {
    if (!taiCache || !taiCache.length) return '';
    var N = window.CCTAI;
    return '<div class="tk-card"><h4>💻 Phần mềm đã tải về máy</h4>' + taiCache.map(function (x) {
      var t = toolOf(x.cc) || { ten: x.cc, icon: '⤓' }, b = t.tai && t.tai[x.os], up = b && b.ver && b.co !== false && N && N.newer(b.ver, x.ver);
      return '<div class="tk-li" style="--c1:' + esc(t.c1 || '#8b5cf6') + ';--c2:' + esc(t.c2 || '#38bdf8') + '"><span class="ic">' + esc(t.icon) + '</span><div class="t"><b>' + esc(t.ten) +
        '<span class="tk-st ' + (up ? 'cho' : 'xong') + '">' + (up ? 'Có bản mới v' + esc(b.ver) : 'Bản mới nhất') + '</span></b><small>' + (x.os === 'mac' ? 'macOS' : 'Windows') + ' · đang dùng v' + esc(x.ver) + ' · tải lúc ' + when(x.ts) + '</small></div>' +
        '<button class="tk-cp" type="button" data-taive="' + esc(x.cc) + '" data-os="' + esc(x.os) + '">' + (up ? '⤓ Cập nhật' : 'Tải lại') + '</button></div>';
    }).join('') + '</div>';
  }
  /* ---- Công cụ của tôi: ghim, gần đây, lượt AI hôm nay, gói Pro ---- */
  var ccCache = null, ccTools = null;
  var AIQ = [['ai-anh', '🎨', 'Tạo ảnh AI', '/api/ai/anh/han-muc'], ['ai-content', '📝', 'Tạo content AI', '/api/ai/content/han-muc'], ['ai-video', '🎬', 'Tối ưu prompt video', '/api/ai/content/han-muc/video-prompt'], ['ai-anh', '💡', 'Tối ưu prompt ảnh', '/api/ai/content/han-muc/anh-prompt'], ['ai-tomtat', '🧠', 'Tóm tắt & dịch AI', '/api/ai/tomtat/han-muc']];
  function allTools() {
    if (window.CC && window.CC.congcu) return Promise.resolve(window.CC.congcu);
    if (ccTools) return Promise.resolve(ccTools);
    return fetch('/api/congcu').then(function (r) { return r.json(); }).then(function (j) { var d = j && (j.data || j); if (!d || !d.congcu) throw 0; return d; })
      .catch(function () { return fetch('/congcu/danh-sach.json').then(function (r) { return r.json(); }); })
      .then(function (d) { ccTools = d.congcu || []; return ccTools; }).catch(function () { return []; });
  }
  function getJ(u) { return fetch(u, { headers: token ? { authorization: 'Bearer ' + token } : {} }).then(function (r) { return r.json(); }).catch(function () { return {}; }); }
  function loadCc(done) {
    Promise.all([allTools(), Promise.all(AIQ.map(function (q) { return getJ(q[3]); })), getJ('/api/ai/giong/han-muc'), getJ('/api/ai/video/trang-thai')])
      .then(function (x) { ccCache = { tools: x[0], q: x[1], giong: x[2], video: x[3] }; done(); });
  }
  function ccTool(id) { var l = (ccCache && ccCache.tools) || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return toolOf(id); }
  function ccGrid(ids) {
    return '<div class="tk-ccg">' + ids.map(function (id) { var t = ccTool(id); if (!t) return ''; return '<button type="button" data-mo="' + esc(t.id) + '" style="--c1:' + esc(t.c1 || '#8b5cf6') + ';--c2:' + esc(t.c2 || '#38bdf8') + '"><span class="ic">' + esc(t.icon || '🧩') + '</span><b>' + esc(t.ten) + '</b></button>'; }).join('') + '</div>';
  }
  function bar(used, max) { var pc = max ? Math.min(100, Math.round(used / max * 100)) : 0; return '<span class="tk-bar"><i style="width:' + pc + '%"></i></span>'; }
  function pCc() {
    var h = '<h2>Công cụ của tôi</h2><p class="sub">Công cụ đã ghim, dùng gần đây, lượt AI còn lại hôm nay và gói Pro.</p>';
    if (!ccCache) return h + '<div class="tk-card"><div class="tk-empty">Đang tải…</div></div>';
    var favs = (lsGet('cc-fav') || []).filter(ccTool), rec = (lsGet('cc-recent') || []).filter(function (id) { return ccTool(id) && favs.indexOf(id) < 0; }).slice(0, 8);
    var v = ccCache.video || {}, het = v.pro_het || 0;
    if (v.thu_phi === false) h += '<div class="tk-card"><h4>⬇️ Tải video</h4><div class="tk-note"><span>🎉</span><span><b>Đang miễn phí mọi trang</b> — YouTube, TikTok, Facebook, Instagram, Douyin…</span></div><a class="tk-cp" href="/congcu/tai-video/" style="display:inline-block;padding:7px 12px;text-decoration:none">Mở Tải video</a></div>';
    else h += '<div class="tk-card"><h4>⬇️ Gói Pro Tải video</h4>' + (het > Date.now()
      ? '<div class="tk-note"><span>👑</span><span><b>Đang dùng Pro</b> đến ' + new Date(het).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) + ' — tải từ mọi trang.</span></div>'
      : '<p class="sub" style="margin:0 0 10px">YouTube &amp; Facebook miễn phí. Pro mở khoá mọi trang: <b>20 điểm/ngày</b> hoặc <b>99 điểm/năm</b>.</p>') +
      '<a class="tk-cp" href="/congcu/tai-video/" style="display:inline-block;padding:7px 12px;text-decoration:none">' + (het > Date.now() ? 'Mở Tải video' : '👑 Mua / gia hạn Pro') + '</a></div>';
    h += '<div class="tk-card"><h4>✨ Lượt AI hôm nay</h4><p class="sub" style="margin:0 0 6px">Giai đoạn thử nghiệm: mỗi tính năng tối đa 5 lượt/ngày, tính trong 24 giờ gần nhất.</p>';
    AIQ.forEach(function (q, i) { var j = ccCache.q[i] || {}; if (!j.ok) return; var con = Math.max(0, j.toi_da - j.da_dung);
      h += '<div class="tk-li"><span class="ic">' + q[1] + '</span><div class="t"><b>' + esc(q[2]) + '</b><small>Còn ' + con + '/' + j.toi_da + ' lượt</small>' + bar(j.da_dung, j.toi_da) + '</div><button class="tk-cp" type="button" data-mo="' + q[0] + '">Mở</button></div>'; });
    var g = ccCache.giong || {};
    if (g.ok && g.toi_da) { var u = g.da_dung || {}, m = g.toi_da;
      [['tts', '🎙️', 'Giọng đọc: đọc văn bản'], ['hoithoai', '🗣️', 'Giọng đọc: hội thoại'], ['chuchu', '📄', 'Giọng nói → chữ'], ['doigiong', '🔄', 'Đổi giọng'], ['longtieng', '🎬', 'Lồng tiếng']].forEach(function (k) {
        if (m[k[0]] == null) return; var con = Math.max(0, m[k[0]] - (u[k[0]] || 0));
        h += '<div class="tk-li"><span class="ic">' + k[1] + '</span><div class="t"><b>' + k[2] + '</b><small>Còn ' + con + '/' + m[k[0]] + ' lượt' + (k[0] === 'tts' ? ' · ' + num(Math.max(0, m.chars - u.chars)) + ' ký tự' : '') + '</small>' + bar(u[k[0]] || 0, m[k[0]]) + '</div><button class="tk-cp" type="button" data-mo="ai-giong">Mở</button></div>'; }); }
    h += '</div>';
    h += '<div class="tk-card"><h4>★ Đã ghim</h4>' + (favs.length ? ccGrid(favs) : '<div class="tk-empty" style="padding:14px">Chưa ghim công cụ nào. Bấm ☆ trên thẻ công cụ để ghim lên đây.</div>') + '</div>';
    if (rec.length) h += '<div class="tk-card"><h4>🕘 Dùng gần đây</h4>' + ccGrid(rec) + '</div>';
    h += '<div class="tk-card"><h4>🧰 Tất cả công cụ</h4>' + ccGrid(ccCache.tools.filter(function (t) { return t.url; }).map(function (t) { return t.id; })) +
      '<a class="tk-cp" href="/congcu/" style="display:inline-block;margin-top:10px;padding:7px 12px;text-decoration:none">Mở trang Công cụ →</a></div>';
    return h;
  }
  function pLs() {
    var h = '<h2>Lịch sử dùng</h2><p class="sub">Phần mềm đã tải về máy và các công cụ bạn đã mở khi đăng nhập.</p>' + taiCard() + '<div class="tk-card"><h4>🕘 Công cụ đã mở</h4>';
    if (!lsCache) return h + '<div class="tk-empty">Đang tải…</div></div>';
    if (!lsCache.length) return h + '<div class="tk-empty"><b>🧭</b>Bạn chưa mở công cụ nào.<br>Chọn một công cụ để bắt đầu nhé!</div></div>';
    var last = '';
    lsCache.forEach(function (x) {
      var d = new Date(x.ts), day = d.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
      if (day !== last) { h += '<div class="tk-day">' + esc(day) + '</div>'; last = day; }
      var t = toolOf(x.cc) || { ten: x.cc, icon: '🧩' };
      h += '<div class="tk-li" style="--c1:' + esc(t.c1 || '#8b5cf6') + ';--c2:' + esc(t.c2 || '#38bdf8') + '"><span class="ic">' + esc(t.icon) + '</span><div class="t"><b>' + esc(t.ten) + '</b><small>' + d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + '</small></div>' +
        (toolOf(x.cc) ? '<button class="tk-cp" type="button" data-mo="' + esc(x.cc) + '">Mở lại</button>' : '') + '</div>';
    });
    return h + '</div>';
  }
  var AVS = ['', '😎', '🦊', '🐼', '🐱', '🐶', '🐯', '🦄', '🐸', '🐧', '🌸', '⚡', '🔥', '🎧', '🎮', '🚀', '💎', '🍀'];
  var COLS = ['#8b5cf6', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#64748b'];
  var draft = null;
  function pTk() {
    draft = draft || { avatar: user.avatar || '', mau: user.mau || '#8b5cf6' };
    var pv = { ten: user.ten, avatar: draft.avatar, mau: draft.mau };
    return '<h2>Thông tin tài khoản</h2><p class="sub">Tham gia từ ' + new Date(user.tao).toLocaleDateString('vi-VN') + '.</p>' +
      '<div class="tk-card"><h4>🎨 Hồ sơ</h4><div class="tk-row">' + av(pv, 'xl') + '<div style="flex:1;min-width:200px"><label class="tk-f">Tên hiển thị<span class="tk-in"><input id="tkTen" maxlength="40" value="' + esc(user.ten) + '"></span></label></div></div>' +
      '<div style="font-size:13px;font-weight:700;color:var(--muted);margin-top:6px">Avatar</div><div class="tk-avs">' + AVS.map(function (a) { return '<button type="button" data-av="' + a + '" class="' + (a === draft.avatar ? 'on' : '') + '" title="' + (a ? a : 'Chữ cái đầu') + '">' + (a || '<b style="font-size:15px">Aa</b>') + '</button>'; }).join('') + '</div>' +
      '<div style="font-size:13px;font-weight:700;color:var(--muted);margin:4px 0 8px">Màu nền</div><div class="tk-cols">' + COLS.map(function (c) { return '<button type="button" data-col="' + c + '" style="--c:' + c + '" class="' + (c === draft.mau ? 'on' : '') + '" aria-label="Màu ' + c + '"></button>'; }).join('') + '</div>' +
      '<button class="tk-go" type="button" data-tk="save" style="margin-top:16px;max-width:220px">Lưu hồ sơ</button></div>' +
      '<div class="tk-card"><h4>📇 Liên hệ & xác minh</h4>' +
      '<div class="tk-kv"><span>Số điện thoại</span><b>' + esc(user.sdt) + '<span class="tk-vb' + (user.xm_sdt ? ' ok' : '') + '">' + (user.xm_sdt ? '✓ Đã xác minh' : 'Chưa xác minh') + '</span></b></div>' +
      '<div class="tk-kv"><span>Gmail</span><b>' + esc(user.email) + '<span class="tk-vb' + (user.xm_email ? ' ok' : '') + '">' + (user.xm_email ? '✓ Đã xác minh' : 'Chưa xác minh') + '</span></b></div>' +
      '<div class="tk-note" style="margin:10px 0 0"><span>📨</span><span>Xác minh bằng mã gửi qua SMS / Gmail sẽ sớm có. Cần đổi số điện thoại hoặc Gmail, hãy liên hệ admin.</span></div></div>' +
      '<div class="tk-card"><h4>🔒 Đổi mật khẩu</h4><div class="tk-2">' +
      '<label class="tk-f">Mật khẩu hiện tại<span class="tk-in"><input id="tkMk0" type="password" autocomplete="current-password"></span></label>' +
      '<label class="tk-f">Mật khẩu mới<span class="tk-in"><input id="tkMk1" type="password" autocomplete="new-password" placeholder="Tối thiểu 6 ký tự"></span></label></div>' +
      '<button class="tk-go g" type="button" data-tk="pw" style="max-width:220px">Đổi mật khẩu</button><p class="tk-hint" style="margin:8px 0 0">Đổi xong, các thiết bị khác sẽ bị đăng xuất.</p></div>' +
      '<button class="tk-go r" type="button" data-tk="out" style="max-width:220px">🚪 Đăng xuất</button>';
  }
  full.addEventListener('input', function (e) {
    if (e.target.id === 'tkNapN') { var n = Math.floor(+e.target.value || 0); napSel = n; document.getElementById('tkNapV').textContent = vnd(Math.max(0, n));
      full.querySelectorAll('[data-pk]').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-pk') === n); }); }
  });

  /* ================= Sự kiện chung ================= */
  function payShop(code, btn) { // trả đơn Tiệm bằng điểm nạp — máy chủ tự kiểm tra số tiền đơn trên Tiệm
    var st = lsGet('tth_token');
    if (!user) { openAuth('dn'); return Promise.reject(new Error('login')); }
    if (!st) { toast('Liên kết tài khoản Tiệm trước đã'); openFull('lk'); return Promise.reject(new Error('nolink')); }
    if (!confirm('Thanh toán đơn ' + code + ' bằng điểm nạp?\nĐiểm sẽ bị trừ ngay, tiệm xác nhận rồi giao hàng.')) return Promise.reject(new Error('cancel'));
    if (btn) { btn.disabled = true; btn.textContent = 'Đang thanh toán…'; }
    return call('tratiem', { code: code, shopToken: st }).then(function (j) {
      toast('✓ Đã trả ' + num(j.diem) + ' điểm cho đơn ' + code + ' — chờ tiệm xác nhận'); call('toi').then(function (k) { setUser(k.user); });
      shopCache = null; if (panelOpen) refresh(); emit('tgu:tratiem'); return j;
    }, function (er) { toast(er.message); if (btn) { btn.disabled = false; btn.textContent = '⭐ Thử lại'; } throw er; });
  }
  addEventListener('storage', function (e) { // đăng nhập / đăng xuất ở tab khác → tab này cập nhật theo
    if (e.key !== TK) return;
    var t = e.newValue || '';
    if (!t) { token = ''; user = null; paintBtn(); if (panelOpen) shutFull(); return; }
    token = t; call('toi').then(function (j) { setUser(j.user); emit('cc:login'); }).catch(function () {});
  });
  function logout() {
    showPop(false); var t = token;
    if (t) call('dangxuat', {}).catch(function () {});
    setSession('', null); unbridge(); draft = null; txCache = lsCache = null; anhCache = choCache = shopCache = null; pendingPay = null; shutFull(); toast('Đã đăng xuất khỏi mọi mục');
    if (/^\/(cho|shop)(\.html)?$/.test(location.pathname)) setTimeout(function () { location.reload(); }, 700);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-tk],[data-sec],[data-pk],[data-cp],[data-huy],[data-mo],[data-av],[data-col],[data-taive],[data-lkon],[data-lkoff],[data-tratiem]'); if (!a) return;
    if (a.hasAttribute('data-lkoff')) { var kk = a.getAttribute('data-lkoff'); if (!confirm('Huỷ liên kết? Bạn sẽ đăng xuất khỏi mục này.')) return; if (kk === 'cho') lsDel('cho_session'); else { var t0 = lsGet('tth_token'); if (t0) shopApi('logout', {}, t0).catch(function () {}); lsDel('tth_token'); } var r0 = lk(); delete r0[kk]; lsSet(LKK, r0); paintPanel(); return; }
    if (a.hasAttribute('data-lkon')) {
      var key = a.getAttribute('data-lkon'), u1 = (document.getElementById('lk_' + key + '_u') || {}).value || '', p1 = (document.getElementById('lk_' + key + '_p') || {}).value || '';
      if (!u1.trim() || !p1) return toast('Nhập đủ tài khoản và mật khẩu');
      a.disabled = true; a.textContent = 'Đang liên kết…';
      var r1 = lk();
      (key === 'cho' ? choApi({ action: 'choLogin', phone: u1.trim(), password: p1, device: DEV }).then(function (j) { lsSet('cho_session', { token: j.token, user: j.user }); r1.cho = { ok: 1, ten: j.user && j.user.name }; })
        : shopApi('login', { username: u1.trim(), password: p1, device: DEV }).then(function (d) { lsSet('tth_token', d.token); r1.shop = { ok: 1, ten: (d.me && (d.me.displayName || d.me.username)) || u1, user: (d.me && d.me.username) || u1 }; }))
        .then(function () { lsSet(LKK, r1); toast('✓ Đã liên kết'); paintPanel(); }, function (er) { toast(er.message); a.disabled = false; a.textContent = '🔗 Liên kết'; });
      return;
    }
    if (a.hasAttribute('data-tratiem')) { payShop(a.getAttribute('data-tratiem'), a); return; }
    if (a.closest('.tk-ov')) return;
    var k = a.getAttribute('data-tk');
    if (a.hasAttribute('data-taive')) { if (window.CCTAI) window.CCTAI.download(a.getAttribute('data-taive'), a.getAttribute('data-os')).then(function () { setTimeout(refresh, 800); }, function () {}); return; }
    if (a.hasAttribute('data-sec')) { sec = a.getAttribute('data-sec'); draft = null; paintPanel(); refresh(); document.getElementById('tkMain').scrollTop = 0; return; }
    if (a.hasAttribute('data-pk')) { napSel = +a.getAttribute('data-pk'); paintPanel(); return; }
    if (a.hasAttribute('data-cp')) { var v = a.getAttribute('data-cp'); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { toast('Đã chép: ' + v); }, function () { prompt('Chép nội dung:', v); }); return; }
    if (a.hasAttribute('data-huy')) { if (!confirm('Huỷ yêu cầu nạp này?')) return; call('huynap', { id: +a.getAttribute('data-huy') }).then(refresh).catch(function (er) { toast(er.message); }); return; }
    if (a.hasAttribute('data-mo')) { var id = a.getAttribute('data-mo'); shutFull(); setTimeout(function () { if (window.CC && window.CC.open) window.CC.open(id); else location.href = '/congcu/?mo=' + encodeURIComponent(id); }, 350); return; }
    if (a.hasAttribute('data-av')) { draft.avatar = a.getAttribute('data-av'); var tn = document.getElementById('tkTen').value; paintPanel(); document.getElementById('tkTen').value = tn; return; }
    if (a.hasAttribute('data-col')) { draft.mau = a.getAttribute('data-col'); var tn2 = document.getElementById('tkTen').value; paintPanel(); document.getElementById('tkTen').value = tn2; return; }
    if (k === 'auth') return openAuth('dn');
    if (k === 'pop') { e.stopPropagation(); showPop(!pop.classList.contains('open')); return; }
    if (k && k.indexOf('open:') === 0) { e.stopPropagation(); var pr = k.split(':'); return openFull(pr[1], pr[2]); }
    if (k === 'shut') return shutFull();
    if (k === 'out') return logout();
    if (k === 'napnew') { pendingPay = null; paintPanel(); return; }
    if (k === 'tbopen') { var go = function () { if (window.tguThongBao) window.tguThongBao.open(); }; if (window.tguThongBao) go(); else { var sc = document.createElement('script'); sc.src = '/thongbao.js'; sc.onload = go; document.head.appendChild(sc); } return; }
    if (k === 'lkre') {
      var pw = (document.getElementById('lk_re') || {}).value || ''; if (!pw) return toast('Nhập mật khẩu tài khoản TGU');
      a.disabled = true; a.textContent = 'Đang đồng bộ…';
      call('dangnhap', { dn: user.sdt, mk: pw }).then(function (j) { setSession(j.token, j.user); return bridge({ sdt: j.user.sdt, email: j.user.email, ten: j.user.ten, mk: pw }); })
        .then(function (r) { bridgeDone(r); paintPanel(); }, function (er) { toast(er.message); a.disabled = false; a.textContent = 'Đồng bộ'; });
      return;
    }
    if (k === 'napgo') {
      var n = Math.floor(+(document.getElementById('tkNapN') || {}).value || napSel);
      if (n < 10 || n > 50000) return toast('Số điểm nạp từ 10 đến 50.000');
      a.disabled = true; a.textContent = 'Đang tạo…';
      call('nap', { diem: n }).then(function (j) { pendingPay = j.tx; txCache = [j.tx].concat(txCache || []); paintPanel(); }).catch(function (er) { toast(er.message); a.disabled = false; a.textContent = 'Tạo yêu cầu nạp'; });
      return;
    }
    if (k === 'save') {
      a.disabled = true;
      call('capnhat', { ten: document.getElementById('tkTen').value, avatar: draft.avatar, mau: draft.mau }).then(function (j) { draft = null; setUser(j.user); toast('✓ Đã lưu hồ sơ'); }).catch(function (er) { toast(er.message); a.disabled = false; });
      return;
    }
    if (k === 'pw') {
      var o = document.getElementById('tkMk0').value, nw = document.getElementById('tkMk1').value;
      if (nw.length < 6) return toast('Mật khẩu mới tối thiểu 6 ký tự');
      a.disabled = true;
      call('doimk', { cu: o, moi: nw }).then(function () { toast('✓ Đã đổi mật khẩu'); document.getElementById('tkMk0').value = document.getElementById('tkMk1').value = ''; }).catch(function (er) { toast(er.message); }).then(function () { a.disabled = false; });
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (ov.classList.contains('open')) { if (!locked()) closeAuth(); e.stopImmediatePropagation(); }
    else if (pop && pop.classList.contains('open')) showPop(false);
    else if (panelOpen) { shutFull(); e.stopImmediatePropagation(); }
  }, true);

  /* ================= Khởi động ================= */
  function boot() {
    document.body.appendChild(ov); document.body.appendChild(full); mountBtn();
    if (token) call('toi').then(function (j) { setUser(j.user); emit('cc:login'); if (location.hash === '#vi') { history.replaceState(null, '', location.pathname + location.search); openFull('vi'); } }).catch(function () {});
    else if (APP) openAuth('dn');
    if (location.hash === '#tai-khoan') history.replaceState(null, '', location.pathname + location.search);
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();

  window.CCTK = {
    user: function () { return user; },
    token: function () { return token; },
    dung: function (id) { if (token) call('dung', { cc: id }).catch(function () {}); },
    login: function () { openAuth('dn'); },
    register: function () { openAuth('dk'); },
    setTai: function (l) { taiCache = l; },
    open: function (s) { openFull(s); },
    payShop: function (code) { return payShop(code); },
    linked: function () { return { cho: !!lsGet('cho_session'), shop: !!lsGet('tth_token') }; }
  };
})();
