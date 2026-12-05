/* ĐẢO CHÙA — phần mở rộng của giao diện Đảo TGU (theme.js gọi window.PI_TEMPLE_EXT(X)).
   Dựng theo phân tích chuaonline.org, chạy hoàn toàn trên máy người chơi (localStorage):
   - Nhiệm vụ ngày / tuần / thành tựu, Cấp độ tu tập (10 bậc, hào quang từ cấp 10), Cửa hàng + Túi đồ (xu = "Sen" của đảo)
   - Dâng lễ lên bàn thờ, Hương trầm tăng 20% công đức, Tụng kinh theo nhịp mõ (Niệm Phật, Bát Nhã Tâm Kinh Hán Việt)
   - Linh thú: kết duyên 5 lượt/ngày, sổ 9 linh thú, dẫn theo bên mình; Hoa sen vàng; Vườn trồng cây
   - Lễ hội: thả cá chép (3 ngày), bắn pháo hoa; Trò chơi với máy: Kéo co, Rung chuông vàng, Kho báu
   - Nhân vật: pháp danh, tiểu nam / giữ tóc, áo tràng, mũ, bồ đoàn, tràng hạt; Mã quà; Đèn nguyện; Bảng tinh tấn cá nhân
   Phần cần máy chủ (chat chung, thấy người khác, xếp hạng thật, chơi với người thật) được ghi rõ là "cần máy chủ". */
window.PI_TEMPLE_EXT = function (X) {
  var THREE = X.THREE, S = X.S, esc = X.esc, w = X.w, rnd = X.rnd;
  var D = S.tp = S.tp || {};
  ['inv', 'own', 'eq', 'pets', 'tot', 'wk', 'seen', 'gold', 'treasure', 'claim', 'petDay'].forEach(function (k) { D[k] = D[k] || {}; });
  D.trees = D.trees || []; D.koi = D.koi || []; D.codes = D.codes || []; D.duyen = D.duyen || 0; D.lv = D.lv || 1;
  if (!D.started) { D.started = 1; D.inv.huong = 1; D.own['robe-hong'] = 1; D.own['cushion-do'] = 1; D.eq = { robe: 'robe-hong', look: 'keep', hat: null, cushion: 'cushion-do', beads: false }; }
  function save() { X.save(); }
  function add(id, n) { D.inv[id] = (D.inv[id] || 0) + (n || 1); if (D.inv[id] <= 0) delete D.inv[id]; save(); }
  function td() { var d = X.td(); d.claimed = d.claimed || []; return d; }
  function now() { return Date.now(); }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  var coin = '<i class="pi-c"></i>';

  /* ---------------- danh mục đồ ---------------- */
  var ITEMS = {
    huong: { n: 'Hương trầm', ic: '🪔', cat: 'le', price: 20, d: '+10 công đức và tăng 20% công đức trong 10 phút (dùng thêm được cộng dồn, tối đa 60 phút).' },
    nen: { n: 'Nến sáp ong', ic: '🕯️', cat: 'le', price: 10, d: 'Dâng lên bàn thờ: +3 công đức.' },
    hoa: { n: 'Hoa dâng Phật', ic: '💐', cat: 'le', price: 15, d: 'Dâng lên bàn thờ: +5 công đức.' },
    qua: { n: 'Mâm ngũ quả', ic: '🍑', cat: 'le', price: 25, d: 'Dâng lên bàn thờ: +8 công đức.' },
    den: { n: 'Đèn hoa đăng lớn', ic: '🏮', cat: 'le', price: 40, d: 'Thả trên hồ sen: +15 công đức.' },
    cay: { n: 'Cây non', ic: '🌱', cat: 'le', price: 30, d: 'Trồng ở Vườn trồng cây, lớn dần trong 24 giờ, đứng 3 ngày.' },
    'robe-hong': { n: 'Áo hồng', ic: '🩷', cat: 'ao', price: 0, col: 0xff8fb8, bot: 0x5a6ad8 },
    'robe-nau': { n: 'Áo tràng nâu', ic: '🟤', cat: 'ao', price: 30, col: 0xa8743a, bot: 0x8a5f30 },
    'robe-lam': { n: 'Áo tràng lam', ic: '🔵', cat: 'ao', price: 60, col: 0x5a7fd0, bot: 0x46629e },
    'robe-xam': { n: 'Áo tràng xám', ic: '⚪', cat: 'ao', price: 60, col: 0x9a9aaa, bot: 0x7a7a88 },
    'robe-vang': { n: 'Áo tràng vàng', ic: '🟡', cat: 'ao', price: 120, col: 0xe0a836, bot: 0xc08a24, lv: 3 },
    'hat-nonla': { n: 'Nón lá', ic: '👒', cat: 'mu', price: 80, lv: 3 },
    'hat-len': { n: 'Mũ len', ic: '🧢', cat: 'mu', price: 50 },
    'cushion-do': { n: 'Bồ đoàn đỏ', ic: '🔴', cat: 'bo', price: 0, col: 0xc8323c },
    'cushion-vang': { n: 'Bồ đoàn vàng', ic: '🟠', cat: 'bo', price: 50, col: 0xe8b83a },
    'cushion-sen': { n: 'Bồ đoàn hoa sen', ic: '🪷', cat: 'bo', price: 90, col: 0xff9fc8 },
    'beads-tram': { n: 'Tràng hạt gỗ trầm', ic: '📿', cat: 'phap', price: 100, d: 'Đeo trên cổ, thơm mùi trầm.' }
  };
  var CATS = [['le', 'Lễ vật'], ['ao', 'Áo tràng'], ['mu', 'Mũ'], ['bo', 'Bồ đoàn'], ['phap', 'Pháp khí']];

  /* ---------------- cấp độ tu tập ---------------- */
  var LVN = ['Sơ Tâm', 'Phát Tâm', 'Tinh Tấn', 'Nhẫn Nhục', 'Trì Giới', 'Thiền Định', 'Trí Tuệ', 'Từ Bi', 'Hỷ Xả', 'Viên Mãn'];
  function need(L) { return L <= 1 ? 0 : Math.round(25 * Math.pow(L - 1, 2.2) + 35 * (L - 1)); }
  function level() { var L = 1; while (L < 99 && S.merit >= need(L + 1)) L++; return L; }
  function lvName(L) { return LVN[Math.min(9, Math.floor((L - 1) / 10))]; }
  function lvGift(L) { return { xu: 10 + L * 3, gem: L % 5 === 0 ? 1 : 0 }; }

  /* ---------------- nhiệm vụ ---------------- */
  function got(id) { return td().got.indexOf(id) >= 0 ? 1 : 0; }
  var DAILY = [
    ['sweep', '🧹', 'Quét sân chùa', 'Cầm chổi cạnh cổng, quét hết lá rụng.', function () { return got('sweep'); }, 1, 15, 15],
    ['bows', '🙏', 'Lạy 27 lạy', 'Thành tâm lạy Phật trong Chánh điện.', function (d) { return d.bows || 0; }, 27, 30, 30],
    ['beads', '📿', 'Lần trọn một chuỗi', 'Ngồi thiền rồi lần đủ 108 hạt.', function (d) { return d.beads || 0; }, 108, 30, 30],
    ['mo', '🪘', 'Gõ mõ 108 tiếng', 'Tụng kinh và gõ mõ trong Chánh điện.', function (d) { return d.mo || 0; }, 108, 30, 30],
    ['zen', '🧘', 'Thiền 5 phút', 'Ngồi thiền dưới cây bồ đề.', function () { return got('zen'); }, 1, 30, 30],
    ['chant', '📖', 'Tụng trọn một bài', 'Tụng trọn một bài trong mục Tụng kinh.', function (d) { return d.chant || 0; }, 1, 20, 20],
    ['incense', '🪔', 'Thắp một nén hương', 'Thắp hương ở lư hương đồng.', function (d) { return d.incense || 0; }, 1, 15, 0],
    ['bell', '🔔', 'Thỉnh chuông', 'Thỉnh một hồi chuông ở gác chuông.', function (d) { return d.bell || 0; }, 1, 10, 0],
    ['gold', '🌼', 'Dạo vườn chùa', 'Tìm và hái 2 hoa sen vàng trên Đảo Chùa.', function () { return (D.gold.d === X.today() ? D.gold.picked.length : 0); }, 2, 20, 15],
    ['tree', '🌱', 'Trồng một cây', 'Mua Cây non ở Cửa hàng rồi tới Vườn trồng cây.', function (d) { return d.tree || 0; }, 1, 20, 20],
    ['offer', '🍑', 'Dâng lễ', 'Dâng một lễ vật lên bàn thờ.', function (d) { return d.offer || 0; }, 1, 15, 10],
    ['pet', '🦌', 'Kết duyên linh thú', 'Tới gần linh thú trong vườn chùa để kết duyên.', function (d) { return d.pet || 0; }, 1, 20, 10]
  ];
  function wkId() { return Math.floor((now() / 864e5 + 3) / 7); }
  function wk() { if (D.wk.id !== wkId()) D.wk = { id: wkId(), bows: 0, mo: 0, incense: 0, beads: 0, claimed: [] }; return D.wk; }
  var WEEKLY = [
    ['w-incense', '🪔', 'Thắp hương 7 lần trong tuần', function () { return wk().incense; }, 7, 80, 50],
    ['w-bows', '🙏', 'Lạy 200 lạy trong tuần', function () { return wk().bows; }, 200, 120, 80],
    ['w-mo', '🪘', 'Gõ mõ 500 tiếng trong tuần', function () { return wk().mo; }, 500, 120, 80]
  ];
  var ACH = [
    ['a-lv10', '🪷', 'Đạt cấp 10 · Phát Tâm', function () { return level(); }, 10, 200, 3],
    ['a-bows', '🙏', 'Lạy tổng cộng 1.000 lạy', function () { return D.tot.bows || 0; }, 1000, 300, 3],
    ['a-pets', '🦌', 'Kết duyên đủ 9 linh thú', function () { return Object.keys(D.pets).length; }, 9, 500, 5],
    ['a-lan', '🏮', 'Thả 20 đèn hoa đăng', function () { return (S.wishes || []).length + (D.tot.bigLan || 0); }, 12, 100, 1],
    ['a-merit', '✨', 'Tích 10.000 công đức', function () { return S.merit; }, 10000, 500, 5]
  ];
  /* theo dõi phần tăng thêm của số đếm trong ngày để cộng vào tuần và tổng */
  function track() {
    var d = td(); if (D.seen.d !== d.d) D.seen = { d: d.d, bows: 0, mo: 0, incense: 0, beads: 0 };
    ['bows', 'mo', 'incense', 'beads'].forEach(function (k) {
      var cur = d[k] || 0, dl = cur - (D.seen[k] || 0);
      if (dl > 0) { D.seen[k] = cur; D.tot[k] = (D.tot[k] || 0) + dl; wk()[k] += dl; }
    });
  }

  /* ---------------- áp dụng ngoại hình ---------------- */
  var pu = X.player.userData, hatG = new THREE.Group(), beadsM = null;
  pu.head.add(hatG);
  function applyLook() {
    var r = ITEMS[D.eq.robe] || ITEMS['robe-hong'];
    pu.mats.top.color.set(r.col); pu.mats.bot.color.set(r.bot);
    pu.hairs.forEach(function (h) { h.visible = D.eq.look !== 'nam'; });
    while (hatG.children.length) hatG.remove(hatG.children[0]);
    if (D.eq.hat === 'hat-nonla') { var c = X.mesh(X.keep(new THREE.ConeGeometry(0.78, 0.38, 24)), X.mat(0xe8d39a, { flat: true }), 0, 0.5, 0, null, null, null, hatG); }
    if (D.eq.hat === 'hat-len') { X.mesh(X.keep(new THREE.SphereGeometry(0.46, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), X.mat(0xff6b6b), 0, 0.08, 0, null, null, null, hatG); X.mesh(X.G.sph, X.mat(0xffffff), 0, 0.55, 0, 0.1, 0.1, 0.1, hatG); }
    if (!beadsM) { beadsM = X.mesh(X.keep(new THREE.TorusGeometry(0.2, 0.035, 6, 18)), X.mat(0x7a4a2a), 0, 0.84, 0.02, null, null, null, pu.body); beadsM.rotation.x = Math.PI / 2 - 0.2; }
    beadsM.visible = !!D.eq.beads;
    if (cushion) cushion.material.color.set((ITEMS[D.eq.cushion] || ITEMS['cushion-do']).col);
  }
  var zs = X.T.zenSpot, cushion = X.mesh(X.G.cyl, X.mat(0xc8323c, { uniq: true }), zs[0], 0.09, zs[1], 0.46, 0.12, 0.46);

  /* ---------------- giao diện: nút Chùa + bảng chức năng ---------------- */
  var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'pi-ibtn pt-btn'; btn.title = 'Chùa: nhiệm vụ, cửa hàng, linh thú…'; btn.textContent = '🛕';
  var money = X.$('.pi-money'); money.insertBefore(btn, money.querySelector('[data-a="map"]'));
  var buffEl = document.createElement('div'); buffEl.className = 'pt-buff'; w.appendChild(buffEl);
  btn.onclick = function () { menu(); };
  var TILES = [
    ['quest', '📜', 'Nhiệm vụ'], ['bag', '🎒', 'Túi đồ'], ['shop', '🏪', 'Cửa hàng'], ['level', '🪷', 'Cấp độ'],
    ['pets', '🦌', 'Linh thú'], ['fest', '🎆', 'Lễ hội'], ['games', '🎮', 'Trò chơi'], ['chant', '📖', 'Tụng kinh'],
    ['char', '👘', 'Nhân vật'], ['wish', '🕯️', 'Đèn nguyện'], ['code', '🎁', 'Mã quà'], ['rank', '🏆', 'Xếp hạng'], ['help', '❓', 'Cách chơi']
  ];
  function head(icon, small, title, back) {
    return '<div class="pi-ph">' + (back !== false ? '<button type="button" class="pt-back" aria-label="Quay lại">‹</button>' : '') + '<span>' + icon + '</span><div><small>' + small + '</small><h3>' + title + '</h3></div></div>';
  }
  function show(html, tag) {
    X.showPanel(html, tag); var p = X.panel; p.scrollTop = 0;
    var b = p.querySelector('.pt-back'); if (b) b.onclick = menu;
    return p;
  }
  function menu() {
    var L = level();
    var p = show(head('🛕', 'Đảo Chùa · Cấp ' + L + ' ' + lvName(L), fmt(S.merit) + ' công đức', false) +
      '<div class="pt-grid">' + TILES.map(function (t) { return '<button type="button" data-t="' + t[0] + '"><span>' + t[1] + '</span>' + t[2] + (t[0] === 'quest' && claimable() ? '<i class="dot"></i>' : '') + '</button>'; }).join('') + '</div>', 'tmenu');
    p.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { open(b.dataset.t); }; });
  }
  function open(t) {
    ({ quest: questPanel, bag: bagPanel, shop: shopPanel, level: levelPanel, pets: petsPanel, fest: festPanel, games: gamesPanel, chant: chantPanel,
      char: charPanel, wish: wishPanel, code: codePanel, rank: rankPanel, help: helpPanel })[t]();
  }

  /* ---- nhiệm vụ ---- */
  function claimable() {
    var d = td();
    return DAILY.some(function (q) { return q[4](d) >= q[5] && d.claimed.indexOf(q[0]) < 0; }) || WEEKLY.some(function (q) { return q[3]() >= q[4] && wk().claimed.indexOf(q[0]) < 0; }) ||
      ACH.some(function (q) { return q[3]() >= q[4] && !D.claim[q[0]]; });
  }
  function qRow(id, ic, name, desc, cur, max, xu, mer, done, gem) {
    var ok = cur >= max, pct = Math.min(100, Math.round(cur / max * 100));
    return '<div class="pt-q' + (done ? ' done' : '') + '"><span class="ic">' + ic + '</span><div class="tx"><b>' + name + '</b>' + (desc ? '<small>' + desc + '</small>' : '') +
      '<div class="bar"><i style="width:' + pct + '%"></i></div><em>' + Math.min(cur, max) + '/' + max + ' · ' + xu + coin + (mer ? ' · ' + mer + ' công đức' : '') + (gem ? ' · ' + gem + '💎' : '') + '</em></div>' +
      (done ? '<button type="button" disabled>Đã nhận</button>' : ok ? '<button type="button" class="ok" data-c="' + id + '">Nhận</button>' : '<button type="button" class="go2" data-g="' + id + '">Đi</button>') + '</div>';
  }
  var GO = {
    sweep: [3.0, 9.8], bows: [0, -9.6], beads: [-8.2, -0.6], mo: [1.4, -9.6], zen: [-8.2, -0.6], chant: [1.4, -9.6], incense: [0, 1.0], bell: [-3.7, -5.4],
    gold: null, tree: [10.6, 4.6], offer: [-1.4, -9.6], pet: null
  };
  function questPanel(tab) {
    tab = tab || 'day'; var d = td(), W = wk();
    var body = tab === 'day' ? DAILY.map(function (q) { return qRow(q[0], q[1], q[2], q[3], q[4](d), q[5], q[6], q[7], d.claimed.indexOf(q[0]) >= 0); }).join('')
      : tab === 'week' ? WEEKLY.map(function (q) { return qRow(q[0], q[1], q[2], '', q[3](), q[4], q[5], q[6], W.claimed.indexOf(q[0]) >= 0); }).join('')
        : ACH.map(function (q) { return qRow(q[0], q[1], q[2], '', q[3](), q[4], q[5], 0, !!D.claim[q[0]], q[6]); }).join('');
    var p = show(head('📜', 'Việc làm được ngay trên Đảo Chùa', 'Nhiệm vụ') +
      '<div class="pt-tabs"><button data-tab="day"' + (tab === 'day' ? ' class="on"' : '') + '>Hằng ngày</button><button data-tab="week"' + (tab === 'week' ? ' class="on"' : '') + '>Hằng tuần</button><button data-tab="ach"' + (tab === 'ach' ? ' class="on"' : '') + '>Thành tựu</button></div>' + body, 'quest');
    p.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { questPanel(b.dataset.tab); }; });
    p.querySelectorAll('[data-c]').forEach(function (b) {
      b.onclick = function () {
        var id = b.dataset.c, q;
        if (tab === 'day') { q = DAILY.filter(function (x) { return x[0] === id; })[0]; d.claimed.push(id); X.earn(q[6], 0); if (q[7]) X.merit(q[7]); }
        else if (tab === 'week') { q = WEEKLY.filter(function (x) { return x[0] === id; })[0]; W.claimed.push(id); X.earn(q[5], 0); X.merit(q[6]); }
        else { q = ACH.filter(function (x) { return x[0] === id; })[0]; D.claim[id] = 1; X.earn(q[5], q[6]); }
        save(); X.toast('📜 Đã nhận thưởng nhiệm vụ', 'good'); questPanel(tab);
      };
    });
    p.querySelectorAll('[data-g]').forEach(function (b) {
      b.onclick = function () {
        var id = b.dataset.g, g = GO[id];
        if (id === 'gold') { var s = goldSpots().filter(function (x) { return !x.picked; })[0]; if (s) g = s.l; }
        if (id === 'pet') { var a = animals.filter(function (x) { return x.alive; })[0]; if (a) g = X.TLoc(a.g.position.x, a.g.position.z); }
        if (id === 'tree' && !D.inv.cay) { shopPanel('le'); return; }
        if (id === 'offer' && !Object.keys(D.inv).some(function (k) { return ITEMS[k] && ITEMS[k].cat === 'le' && k !== 'cay' && k !== 'den'; })) { shopPanel('le'); return; }
        if (!g) { X.toast('Ra Đảo Chùa để làm nhiệm vụ này nhé'); return; }
        var wp = X.TL(g[0], g[1]); X.closePanel(); X.walkTo(wp[0], wp[1], null);
      };
    });
  }

  /* ---- cửa hàng & túi đồ ---- */
  function shopPanel(cat) {
    cat = cat || 'le'; var L = level();
    var list = Object.keys(ITEMS).filter(function (k) { return ITEMS[k].cat === cat; });
    var p = show(head('🏪', 'Bạn đang có ' + fmt(S.coins) + ' xu', 'Cửa hàng') +
      '<div class="pt-tabs">' + CATS.map(function (c) { return '<button data-cat="' + c[0] + '"' + (c[0] === cat ? ' class="on"' : '') + '>' + c[1] + '</button>'; }).join('') + '</div>' +
      '<div class="pt-items">' + list.map(function (k) {
        var it = ITEMS[k], owned = it.cat !== 'le' && D.own[k], lock = it.lv && L < it.lv;
        return '<div class="pt-it"><span class="ic">' + it.ic + '</span><div class="tx"><b>' + it.n + '</b><small>' + (it.d || (it.cat === 'ao' ? 'Áo mặc khi đi chùa.' : it.cat === 'mu' ? 'Đội trên đầu nhân vật.' : 'Dùng khi ngồi thiền.')) + '</small>' +
          (it.cat === 'le' && D.inv[k] ? '<em>Trong túi: ' + D.inv[k] + '</em>' : '') + '</div>' +
          (owned ? '<button disabled>Đã có</button>' : lock ? '<button disabled>Cần cấp ' + it.lv + '</button>' :
            '<div class="buy"><button data-b="' + k + '" data-n="1">' + (it.price ? it.price + coin : 'Miễn phí') + '</button>' + (it.cat === 'le' ? '<button data-b="' + k + '" data-n="5" class="x5">×5</button>' : '') + '</div>') + '</div>';
      }).join('') + '</div>', 'shop');
    p.querySelectorAll('[data-cat]').forEach(function (b) { b.onclick = function () { shopPanel(b.dataset.cat); }; });
    p.querySelectorAll('[data-b]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.b, n = +b.dataset.n, it = ITEMS[k], cost = it.price * n;
        if (S.coins < cost) { X.toast('Chưa đủ xu. Câu cá, làm nhiệm vụ để kiếm thêm nhé 🎣'); return; }
        S.coins -= cost; if (it.cat === 'le') add(k, n); else { D.own[k] = 1; equip(k); }
        save(); X.hud(); X.toast('Đã mua <b>' + it.n + (n > 1 ? ' ×' + n : '') + '</b>', 'good'); shopPanel(cat);
      };
    });
  }
  function equip(k) {
    var it = ITEMS[k]; if (!it) return;
    if (it.cat === 'ao') D.eq.robe = k; if (it.cat === 'mu') D.eq.hat = D.eq.hat === k ? null : k; if (it.cat === 'bo') D.eq.cushion = k; if (it.cat === 'phap') D.eq.beads = !D.eq.beads;
    save(); applyLook();
  }
  function bagPanel() {
    var le = Object.keys(D.inv).filter(function (k) { return ITEMS[k]; }), wear = Object.keys(D.own).filter(function (k) { return ITEMS[k]; });
    var p = show(head('🎒', 'Lễ vật và đồ đã có', 'Túi đồ') +
      '<h4 class="pt-h">Lễ vật</h4>' + (le.length ? '<div class="pt-items">' + le.map(function (k) {
        var it = ITEMS[k], act = k === 'huong' ? 'Dùng' : k === 'cay' ? 'Đi trồng' : k === 'den' ? 'Đi thả' : 'Đi dâng';
        return '<div class="pt-it"><span class="ic">' + it.ic + '</span><div class="tx"><b>' + it.n + ' ×' + D.inv[k] + '</b><small>' + it.d + '</small></div><button data-u="' + k + '">' + act + '</button></div>';
      }).join('') + '</div>' : '<p class="pi-empty">Túi đang trống. Ghé Cửa hàng nhé.</p>') +
      '<h4 class="pt-h">Trang phục</h4><div class="pt-wear">' + wear.map(function (k) {
        var it = ITEMS[k], on = D.eq.robe === k || D.eq.hat === k || D.eq.cushion === k || (k === 'beads-tram' && D.eq.beads);
        return '<button data-e="' + k + '" class="' + (on ? 'on' : '') + '"><span>' + it.ic + '</span>' + it.n + '</button>';
      }).join('') + '</div>', 'bag');
    p.querySelectorAll('[data-u]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.u;
        if (k === 'huong') { useIncense(); bagPanel(); return; }
        var g = k === 'cay' ? [10.6, 4.6] : k === 'den' ? [0, 6] : [-1.4, -9.6], wp = X.TL(g[0], g[1]); X.closePanel(); X.walkTo(wp[0], wp[1], null);
      };
    });
    p.querySelectorAll('[data-e]').forEach(function (b) { b.onclick = function () { equip(b.dataset.e); bagPanel(); }; });
  }
  function useIncense() {
    if (!D.inv.huong) return; add('huong', -1);
    D.buff = Math.min(now() + 3600e3, Math.max(D.buff || 0, now()) + 600e3); save();
    X.merit(10); X.toast('🪔 Hương trầm: +20% công đức trong ' + Math.round((D.buff - now()) / 60000) + ' phút', 'good');
  }

  /* ---- cấp độ ---- */
  function levelPanel() {
    var L = level(), a = need(L), b = need(L + 1), pct = Math.round((S.merit - a) / Math.max(1, b - a) * 100);
    var rows = []; for (var i = L + 1; i <= Math.min(99, L + 8); i++) { var g = lvGift(i); rows.push('<li><b>Cấp ' + i + '</b> · cần ' + fmt(need(i)) + ' công đức · Quà: ' + g.xu + coin + (g.gem ? ' + ' + g.gem + '💎' : '') + (i === 3 ? ' · Mở: Nón lá, Áo tràng vàng' : i === 5 ? ' · Mở: Linh thú hiếm, Thần thú' : i === 10 ? ' · Hào quang quanh đầu' : '') + '</li>'); }
    show(head('🪷', 'Cấp độ tu tập', 'Cấp ' + L + ' · ' + lvName(L)) +
      '<div class="pt-lv"><div class="bar big"><i style="width:' + pct + '%"></i></div><p>' + fmt(S.merit) + ' / ' + fmt(b) + ' công đức tới Cấp ' + (L + 1) + '</p></div>' +
      '<p class="pi-note">Lạy Phật, lần tràng hạt, thiền, tụng kinh, thắp hương… đều được công đức. Đủ công đức là lên cấp và nhận quà. Từ Cấp 10 có hào quang quanh đầu, Cấp 50 hào quang lớn hơn.</p>' +
      '<div class="pt-bands">' + LVN.map(function (n, i) { return '<span class="' + (Math.floor((L - 1) / 10) >= i ? 'on' : '') + '">' + (i * 10 + 1) + '–' + (i * 10 + 10) + '<b>' + n + '</b></span>'; }).join('') + '</div>' +
      '<ul class="pt-list">' + rows.join('') + '</ul>', 'level');
  }
  var halo = null;
  function checkLevel() {
    var L = level();
    while (D.lv < L) { D.lv++; var g = lvGift(D.lv); S.coins += g.xu; S.gems += g.gem; X.toast('🪷 Lên <b>Cấp ' + D.lv + ' · ' + lvName(D.lv) + '</b> · quà ' + g.xu + coin + (g.gem ? ' +' + g.gem + '💎' : ''), 'big'); X.hearts(X.player.position); save(); X.hud(); }
    if (L >= 10 && !halo) {
      var hm = X.keep(new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85, toneMapped: false }));
      halo = X.mesh(X.keep(new THREE.TorusGeometry(0.62, 0.035, 8, 40)), hm, 0, 0.1, -0.12, null, null, null, pu.head, false);
    }
    if (halo) halo.scale.setScalar(L >= 50 ? 1.3 : 1);
  }

  /* ---- nhân vật ---- */
  function charPanel() {
    var robes = Object.keys(ITEMS).filter(function (k) { return ITEMS[k].cat === 'ao'; });
    var p = show(head('👘', 'Ngoại hình khi đi chùa', 'Nhân vật') +
      '<label class="pt-lab">Pháp danh<input class="pt-name" maxlength="18" value="' + esc(S.name) + '"></label>' +
      '<h4 class="pt-h">Kiểu</h4><div class="pt-wear"><button data-look="keep" class="' + (D.eq.look !== 'nam' ? 'on' : '') + '"><span>👧</span>Giữ tóc</button><button data-look="nam" class="' + (D.eq.look === 'nam' ? 'on' : '') + '"><span>🧑‍🦲</span>Tiểu (đầu trọc)</button></div>' +
      '<h4 class="pt-h">Áo</h4><div class="pt-wear">' + robes.map(function (k) { var it = ITEMS[k], own = D.own[k]; return '<button data-r="' + k + '" class="' + (D.eq.robe === k ? 'on' : '') + (own ? '' : ' lock') + '"><span>' + it.ic + '</span>' + it.n + (own ? '' : ' · ' + it.price + coin) + '</button>'; }).join('') + '</div>' +
      '<p class="pi-note">Mũ, bồ đoàn, tràng hạt: mua ở Cửa hàng rồi đổi trong Túi đồ.</p>', 'char');
    var nmI = p.querySelector('.pt-name'); nmI.addEventListener('keydown', function (e) { e.stopPropagation(); });
    nmI.onchange = function () { S.name = nmI.value.trim().slice(0, 18) || S.name; save(); X.hud(); };
    p.querySelectorAll('[data-look]').forEach(function (b) { b.onclick = function () { D.eq.look = b.dataset.look; save(); applyLook(); charPanel(); }; });
    p.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { var k = b.dataset.r; if (!D.own[k]) { shopPanel('ao'); return; } equip(k); charPanel(); }; });
  }

  /* ---- đèn nguyện, mã quà, xếp hạng, cách chơi ---- */
  function wishPanel() {
    var ws = (S.wishes || []).slice().reverse();
    show(head('🕯️', ws.length + ' ngọn đèn của bạn đang sáng trên hồ sen', 'Đèn nguyện') +
      (ws.length ? '<ul class="pt-list">' + ws.map(function (x) { return '<li>🏮 ' + esc(x.text) + '<small>' + new Date(x.t).toLocaleDateString('vi-VN') + '</small></li>'; }).join('') + '</ul>' : '<p class="pi-empty">Chưa có đèn nào. Ra hồ sen thả đèn hoa đăng nhé.</p>') +
      '<p class="pi-note">Đèn nguyện của mọi người cùng sáng chung cần máy chủ; hiện chỉ thấy đèn của bạn.</p>', 'wish');
  }
  var CODES = { TGU2026: { xu: 100 }, ANLAC: { xu: 50, item: { huong: 1 } }, CONFESSION: { gem: 1 }, SENVANG: { item: { hoa: 2, nen: 2 } } };
  function codePanel() {
    var p = show(head('🎁', 'Nhập mã nhận quà', 'Mã quà') + '<input class="pi-wish pt-code" maxlength="20" placeholder="Ví dụ: TGU2026"><button type="button" class="go">Nhận quà<i>›</i></button>', 'code');
    var inp = p.querySelector('.pt-code'); inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') p.querySelector('.go').click(); });
    p.querySelector('.go').onclick = function () {
      var c = inp.value.trim().toUpperCase(), g = CODES[c];
      if (!g) { X.toast('Mã không đúng'); return; }
      if (D.codes.indexOf(c) >= 0) { X.toast('Mã này bạn đã dùng rồi'); return; }
      D.codes.push(c); if (g.item) Object.keys(g.item).forEach(function (k) { add(k, g.item[k]); }); X.earn(g.xu || 0, g.gem || 0); save();
      X.toast('🎁 Nhận quà từ mã <b>' + esc(c) + '</b>', 'big'); inp.value = '';
    };
  }
  function rankPanel() {
    var L = level();
    show(head('🏆', 'Bảng tinh tấn của bạn', 'Xếp hạng') +
      '<div class="pt-stats"><div><b>' + fmt(S.merit) + '</b>công đức</div><div><b>' + L + '</b>cấp tu tập</div><div><b>' + fmt(D.tot.bows || 0) + '</b>lạy</div><div><b>' + fmt(D.tot.mo || 0) + '</b>tiếng mõ</div><div><b>' + fmt(D.tot.beads || 0) + '</b>hạt tràng</div><div><b>' + Object.keys(D.pets).length + '/9</b>linh thú</div></div>' +
      '<p class="pi-note">Bảng xếp hạng chung với mọi người (tuần, tháng, tất cả) cần máy chủ lưu công đức của từng người. Hiện mới có số liệu của riêng bạn.</p>', 'rank');
  }
  function helpPanel() {
    show(head('❓', 'Đảo Chùa · Chùa An Lạc', 'Cách chơi') +
      '<ul class="pi-list"><li>Đi qua cây cầu đỏ ở phía nam đảo chính, bước qua cổng tam quan ba lối.</li>' +
      '<li>Lại gần một chỗ là nút Hành động đổi tên: Thắp hương, Thả đèn hoa đăng, Thỉnh chuông, Xin xăm, Lạy Phật, Tụng kinh, Dâng lễ, Ngồi thiền, Quét sân, Hái sen vàng, Kết duyên, Trồng cây.</li>' +
      '<li>Mỗi việc thiện cho công đức; đủ công đức là lên cấp tu tập và nhận quà. Hương trầm tăng 20% công đức trong 10 phút.</li>' +
      '<li>Nút 🛕 ở góc trên mở: Nhiệm vụ, Túi đồ, Cửa hàng, Cấp độ, Linh thú, Lễ hội, Trò chơi, Tụng kinh, Nhân vật, Đèn nguyện, Mã quà.</li>' +
      '<li>Tiến trình lưu trên máy bạn. Chat chung, thấy người khác và chơi cùng người thật sẽ có khi nối máy chủ.</li></ul>', 'help');
  }

  /* =================== LINH THÚ =================== */
  var PETS = [
    { id: 'tho', n: 'Thỏ Ngọc', r: 'Thường', w: 33.1, ok: 0.45, col: 0xffffff, k: 'rabbit' },
    { id: 'hac', n: 'Hạc Trắng', r: 'Thường', w: 33.1, ok: 0.45, col: 0xf6f6f8, k: 'bird' },
    { id: 'rua', n: 'Rùa Vàng', r: 'Quý', w: 11.85, ok: 0.33, col: 0xd9b03a, k: 'turtle' },
    { id: 'nai', n: 'Nai Sen', r: 'Quý', w: 11.85, ok: 0.33, col: 0xc98a5a, k: 'deer' },
    { id: 'cong', n: 'Chim Công', r: 'Hiếm', w: 7.9, ok: 0.24, lv: 5, col: 0x2f8ad8, k: 'bird', tail: 0x3fb48a },
    { id: 'lan', n: 'Lân Con', r: 'Hiếm', w: 7.9, ok: 0.24, lv: 5, col: 0xe8b83a, k: 'lion', mane: 0xd9323c },
    { id: 'sutu', n: 'Sư Tử Xanh', r: 'Tối thượng', ok: 0.2, lv: 5, col: 0x4ab0a0, k: 'lion', mane: 0x2a7a70, god: 1, note: 'Kết duyên thành công 40 lần (từ cấp 5) sẽ gặp.' },
    { id: 'tuong', n: 'Bạch Tượng', r: 'Tối thượng', ok: 0.05, lv: 5, col: 0xf0f0f6, k: 'elephant', god: 1, note: 'Thần thú thỉnh thoảng hiện ở vườn chùa (có thông báo).' },
    { id: 'phuong', n: 'Phượng Hoàng', r: 'Tối thượng', ok: 0.05, lv: 5, col: 0xff6a3a, k: 'bird', tail: 0xffc53d, god: 1, note: 'Thần thú thỉnh thoảng hiện ở vườn chùa (có thông báo).' }
  ];
  function pById(id) { return PETS.filter(function (p) { return p.id === id; })[0]; }
  function petModel(p) {
    var g = new THREE.Group(), m = X.mat(p.col, { flat: true }), dk = X.mat(0x2a2240), body = new THREE.Group(); g.add(body);
    var M = function (geo, mm, x, y, z, a, b, c) { return X.mesh(geo, mm, x, y, z, a, b, c, body); }, S0 = X.G.sph, C0 = X.G.cyl;
    if (p.k === 'rabbit') { M(S0, m, 0, 0.26, 0, 0.24, 0.22, 0.3); M(S0, m, 0, 0.5, 0.22, 0.17, 0.16, 0.16); [-1, 1].forEach(function (s) { M(X.G.cap, m, s * 0.07, 0.75, 0.2, 0.04, 0.06, 0.03).rotation.z = s * -0.15; M(S0, dk, s * 0.07, 0.53, 0.37, 0.025, 0.03, 0.02); }); M(S0, m, 0, 0.3, -0.3, 0.08, 0.08, 0.08); }
    else if (p.k === 'bird') { M(S0, m, 0, 0.9, 0, 0.26, 0.24, 0.36); M(C0, m, 0, 1.18, 0.2, 0.05, 0.42, 0.05).rotation.x = 0.35; M(S0, m, 0, 1.42, 0.3, 0.12, 0.12, 0.14); M(X.G.cone, X.mat(0xffb03a), 0, 1.42, 0.48, 0.035, 0.16, 0.035).rotation.x = Math.PI / 2;
      [-1, 1].forEach(function (s) { M(C0, X.mat(0x3a3a3a), s * 0.08, 0.35, 0, 0.02, 0.7, 0.02); M(X.G.box, m, s * 0.24, 0.95, -0.02, 0.06, 0.2, 0.5); M(S0, dk, s * 0.07, 1.45, 0.4, 0.022, 0.022, 0.02); });
      if (p.tail) { var t = M(X.G.cone, X.mat(p.tail, { flat: true }), 0, 1.05, -0.5, 0.45, 0.9, 0.08); t.rotation.x = -1.0; } if (p.id === 'hac') M(S0, X.mat(0xd9323c), 0, 1.53, 0.28, 0.05, 0.03, 0.05); }
    else if (p.k === 'turtle') { M(X.keep(new THREE.SphereGeometry(0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), m, 0, 0.1, 0, 1, 0.65, 1.1); M(S0, X.mat(0x8ab85a), 0, 0.16, 0.52, 0.13, 0.11, 0.15); [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (q) { M(S0, X.mat(0x8ab85a), q[0] * 0.3, 0.07, q[1] * 0.3, 0.1, 0.06, 0.1); }); [-1, 1].forEach(function (s) { M(S0, dk, s * 0.06, 0.2, 0.64, 0.02, 0.02, 0.02); }); }
    else if (p.k === 'deer' || p.k === 'lion' || p.k === 'elephant') {
      var big = p.k === 'elephant' ? 1.7 : 1, hy = p.k === 'elephant' ? 1.1 : 0.82;
      M(X.G.cap, m, 0, 0.6 * big, 0, 0.25 * big, 0.18 * big, 0.25 * big).rotation.x = Math.PI / 2;
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (q) { M(C0, m, q[0] * 0.15 * big, 0.25 * big, q[1] * 0.28 * big, 0.06 * big, 0.5 * big, 0.06 * big); });
      M(S0, m, 0, hy, 0.48 * big, 0.2 * big, 0.2 * big, 0.2 * big);
      [-1, 1].forEach(function (s) { M(S0, dk, s * 0.08 * big, hy + 0.05, 0.64 * big, 0.025, 0.03, 0.02); });
      if (p.k === 'deer') { [-1, 1].forEach(function (s) { M(X.G.cone, X.mat(0x8a5a30), s * 0.09, 1.1, 0.45, 0.03, 0.28, 0.03).rotation.z = s * -0.4; }); for (var i = 0; i < 5; i++) M(S0, X.mat(0xfff2e0), (rnd() - 0.5) * 0.3, 0.75, (rnd() - 0.5) * 0.5, 0.04, 0.02, 0.04); }
      if (p.k === 'lion') { var mn = M(X.G.ico, X.mat(p.mane, { flat: true }), 0, hy, 0.4, 0.3, 0.3, 0.2); M(X.G.cap, m, 0, 0.7, -0.45, 0.04, 0.12, 0.04).rotation.x = -0.8; }
      if (p.k === 'elephant') { [-1, 1].forEach(function (s) { var e = M(X.G.disc, X.mat(0xe2e2ee), s * 0.32, hy, 0.75, 0.28, 0.32, 1); e.rotation.y = s * 1.2; }); var tr = M(X.G.cap, m, 0, hy - 0.35, 1.05, 0.07, 0.18, 0.07); tr.rotation.x = 0.3; M(X.G.cone, X.mat(0xfffaf0), 0.12, hy - 0.18, 1.0, 0.03, 0.22, 0.03).rotation.x = 1.2; }
    }
    if (p.god) { var gm = X.keep(new THREE.SpriteMaterial({ map: glowT(), color: p.col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 })); var sp = new THREE.Sprite(gm); sp.scale.setScalar(2.6); sp.position.y = 0.7; g.add(sp); }
    var sh = X.mesh(X.G.disc, X.keep(new THREE.MeshBasicMaterial({ color: 0x223018, transparent: true, opacity: 0.25, depthWrite: false })), 0, 0.035, 0, 0.4, 0.4, 0.4, g, false); sh.rotation.x = -Math.PI / 2;
    g.userData.body = body; X.scene.add(g); return g;
  }
  var _glow = null;
  function glowT() { if (_glow) return _glow; var c = X.cnv(64, 64), x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return (_glow = X.tex(c)); }
  var animals = [];
  function petDay() { if (D.petDay.d !== X.today()) D.petDay = { d: X.today(), n: 0 }; return D.petDay; }
  function freeSpot() { for (var i = 0; i < 40; i++) { var a = rnd() * Math.PI * 2, r = 7 + rnd() * 7.5, l = [Math.sin(a) * r, Math.cos(a) * r]; if (Math.abs(l[0]) < 2.2 && l[1] > -8) continue; var wp = X.TL(l[0], l[1]); if (!X.blocked(wp[0], wp[1], 0.5)) return wp; } return X.TL(9, 0); }
  function rollPet() {
    var L = level();
    if (D.duyen >= 40 && L >= 5 && !D.pets.sutu && !animals.some(function (a) { return a.alive && a.p.id === 'sutu'; })) return pById('sutu');
    if (L >= 5 && rnd() < 0.015) { var gp = X.pick([pById('tuong'), pById('phuong')]); X.toast('✨ Thần thú <b>' + gp.n + '</b> đang hiện ở vườn Đảo Chùa!', 'big'); return gp; }
    var pool = PETS.filter(function (p) { return !p.god && (!p.lv || L >= p.lv); }), tot = pool.reduce(function (s0, p) { return s0 + p.w; }, 0), r = rnd() * tot;
    for (var i = 0; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) return pool[i]; } return pool[0];
  }
  function spawnPet(slot) {
    var p = rollPet(), g = petModel(p), s0 = freeSpot(); g.position.set(s0[0], 0, s0[1]);
    var a = { p: p, g: g, alive: true, goal: null, wait: 1 + rnd() * 2, slot: slot };
    a.it = { kind: 'pet', r: 1.9, label: 'Kết duyên', icon: '🤝', a: a, get x() { return a.alive ? g.position.x : 1e9; }, get z() { return g.position.z; } };
    X.interact.push(a.it); animals[slot] = a;
  }
  function removePet(a, later) { a.alive = false; X.scene.remove(a.g); var i = X.interact.indexOf(a.it); if (i >= 0) X.interact.splice(i, 1); a.respawn = later; }
  [0, 1, 2].forEach(spawnPet);
  function bondPet(a) {
    var pd = petDay(), L = level();
    if (pd.n >= 5) { X.toast('Hôm nay đã hết 5 lượt kết duyên. Mai quay lại nhé 🌙'); return; }
    if (a.p.lv && L < a.p.lv) { X.toast('Cần cấp tu tập ' + a.p.lv + ' để kết duyên với ' + a.p.n); return; }
    pd.n++; X.P.h = Math.atan2(a.g.position.x - X.P.x, a.g.position.z - X.P.z); X.setEmote({ k: 'bow', t: 0, dur: 1.4 });
    var ok = rnd() < a.p.ok; save();
    setTimeout(function () {
      if (ok) {
        D.pets[a.p.id] = (D.pets[a.p.id] || 0) + 1; D.duyen++; var d = td(); d.pet = (d.pet || 0) + 1; save();
        X.hearts(a.g.position); X.merit(a.p.god ? 50 : a.p.r === 'Hiếm' ? 15 : 8);
        X.toast('🤝 Kết duyên với <b>' + a.p.n + '</b> (' + a.p.r + ')! Còn ' + (5 - pd.n) + ' lượt hôm nay', 'big');
        removePet(a, performance.now() + 20000);
      } else { X.bubble(a.g, '💨', 1.2, 'emo'); X.toast(a.p.n + ' chạy mất rồi… Còn ' + (5 - pd.n) + ' lượt'); removePet(a, performance.now() + 12000); }
    }, 900);
  }
  function petsPanel() {
    var pd = petDay(), owned = Object.keys(D.pets).length;
    var p = show(head('🦌', 'Sổ linh thú ' + owned + '/9 · Hôm nay còn ' + (5 - pd.n) + '/5 lượt kết duyên', 'Linh thú') +
      '<p class="pi-note">Ra vườn Đảo Chùa, đi tới gần linh thú để kết duyên. Tích duyên: ' + Math.min(40, D.duyen) + '/40 lần thành công (từ cấp 5) sẽ gặp Sư Tử Xanh.</p>' +
      '<div class="pt-pets">' + PETS.map(function (q) {
        var have = D.pets[q.id];
        return '<div class="pt-pet' + (have ? ' have' : '') + (q.god ? ' god' : '') + '"><b>' + (have ? q.n : '? ? ?') + '</b><small>' + q.r + (q.w ? ' · Xuất hiện ' + q.w + '%' : '') + ' · Thành công ' + Math.round(q.ok * 100) + '%' + (q.lv ? ' · Cần cấp ' + q.lv : '') + '</small>' +
          (q.note ? '<small>' + q.note + '</small>' : '') + (have ? '<button data-f="' + q.id + '">' + (D.companion === q.id ? 'Đang dẫn theo' : 'Dẫn theo') + '</button>' : '<small>Chưa kết duyên.</small>') + '</div>';
      }).join('') + '</div>' + (D.companion ? '<button type="button" class="go alt pt-unf">Để linh thú ở lại vườn</button>' : ''), 'pets');
    p.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { D.companion = b.dataset.f; save(); setCompanion(); petsPanel(); }; });
    var u = p.querySelector('.pt-unf'); if (u) u.onclick = function () { D.companion = null; save(); setCompanion(); petsPanel(); };
  }
  var comp = null;
  function setCompanion() {
    if (comp) { X.scene.remove(comp); comp = null; }
    if (D.companion && pById(D.companion)) { comp = petModel(pById(D.companion)); comp.scale.setScalar(pById(D.companion).k === 'elephant' ? 0.55 : 0.8); comp.position.set(X.P.x + 1, 0, X.P.z + 1); }
  }
  setCompanion();

  /* =================== HOA SEN VÀNG =================== */
  var GOLD_C = [[-11, 8], [11.5, 9.5], [-12, -6], [12.2, -3.5], [8.5, -12.8], [-8, 12.2], [12.6, 3], [-12.6, 0.8], [-7.5, -13]];
  var goldObjs = [];
  function goldSpots() {
    if (D.gold.d !== X.today()) {
      var pool = GOLD_C.slice(), sp = [];
      for (var i = 0; i < 3; i++) sp.push(pool.splice((rnd() * pool.length) | 0, 1)[0]);
      D.gold = { d: X.today(), spots: sp, picked: [] }; save();
    }
    return D.gold.spots.map(function (l, i) { return { l: l, i: i, picked: D.gold.picked.indexOf(i) >= 0 }; });
  }
  function buildGold() {
    goldObjs.forEach(function (o) { X.scene.remove(o.g); var k = X.interact.indexOf(o.it); if (k >= 0) X.interact.splice(k, 1); }); goldObjs = [];
    goldSpots().forEach(function (s) {
      if (s.picked) return;
      var wp = X.TL(s.l[0], s.l[1]), g = new THREE.Group(); g.position.set(wp[0], 0, wp[1]); X.scene.add(g);
      var gm = X.mat(0xffd23a, { flat: true, e: 0xffb000, ei: 0.6 });
      for (var k = 0; k < 6; k++) { var pe = X.mesh(X.G.cone, gm, Math.sin(k) * 0.12, 0.35, Math.cos(k) * 0.12, 0.09, 0.3, 0.05, g); pe.rotation.set(Math.cos(k) * 0.5, 0, -Math.sin(k) * 0.5); }
      X.mesh(X.G.sph, X.mat(0xfff2a0), 0, 0.35, 0, 0.08, 0.08, 0.08, g);
      var sp = new THREE.Sprite(X.keep(new THREE.SpriteMaterial({ map: glowT(), color: 0xffd23a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }))); sp.scale.setScalar(1.6); sp.position.y = 0.4; g.add(sp);
      var o = { g: g, s: s }; o.it = { kind: 'gold', x: wp[0], z: wp[1], r: 1.5, label: 'Hái sen vàng', icon: '🌼', o: o }; X.interact.push(o.it); goldObjs.push(o);
    });
  }
  buildGold();

  /* =================== VƯỜN TRỒNG CÂY =================== */
  var PLOTS = [[10.2, 8.2], [12.2, 6.2], [11, 10.6], [13, 8.6]];
  (function garden() {
    var gp = X.TL(11.6, 8.2), plot = X.mesh(X.G.cyl, X.mat(0x8a5a3a), gp[0], 0.03, gp[1], 2.6, 0.06, 2.6, null, false);
    var s = X.sign('Vườn trồng cây', '🌳', '#3fae86', 0.5), sp = X.TL(10.6, 5.2); s.position.set(sp[0], 1.6, sp[1]); s.rotation.y = -X.TA; X.scene.add(s);
    var post = X.mesh(X.G.cyl, X.mat(0x6a4a30), sp[0], 0.7, sp[1], 0.05, 1.4, 0.05);
    var ip = X.TL(10.6, 4.6); X.interact.push({ kind: 'plant', x: ip[0], z: ip[1], r: 1.5, label: 'Trồng cây', icon: '🌱' });
  })();
  var treeObjs = [];
  function buildTrees() {
    treeObjs.forEach(function (t) { X.scene.remove(t); }); treeObjs = [];
    D.trees = D.trees.filter(function (t) { return now() - t.t < 72 * 3600e3; });
    D.trees.forEach(function (t) {
      var l = PLOTS[t.p % PLOTS.length], wp = X.TL(l[0], l[1]), g = new THREE.Group(); g.position.set(wp[0], 0, wp[1]); X.scene.add(g);
      X.mesh(X.G.cyl, X.mat(0x8a5a36), 0, 0.6, 0, 0.1, 1.2, 0.1, g); X.mesh(X.G.ico, X.mat(t.c, { flat: true }), 0, 1.45, 0, 0.7, 0.6, 0.7, g);
      g.userData.t = t; treeObjs.push(g);
    });
  }
  buildTrees();
  function plant() {
    if (!D.inv.cay) { X.toast('Cần một Cây non (30 xu ở Cửa hàng)'); shopPanel('le'); return; }
    var used = D.trees.map(function (t) { return t.p; }), free = PLOTS.map(function (_, i) { return i; }).filter(function (i) { return used.indexOf(i) < 0; });
    if (!free.length) { X.toast('Vườn đã kín chỗ, chờ cây cũ được 3 ngày nhé'); return; }
    add('cay', -1); D.trees.push({ p: free[0], t: now(), c: X.pick([0x5db866, 0x7fd36f, 0xffb7d0, 0xffd166]), by: S.name });
    var d = td(); d.tree = (d.tree || 0) + 1; save(); buildTrees(); X.merit(5); X.setEmote({ k: 'bow', t: 0, dur: 1.2 });
    X.toast('🌱 Đã trồng cây. Cây lớn dần trong 24 giờ.', 'good');
  }

  /* =================== DÂNG LỄ =================== */
  var offerIp = X.TL(-1.4, -9.8); X.interact.push({ kind: 'offer', x: offerIp[0], z: offerIp[1], r: 0.9, label: 'Dâng lễ', icon: '🍑' });
  var altarG = new THREE.Group(); X.scene.add(altarG);
  function altarPos(lx, lz) { return X.TL(lx, lz); }
  function buildAltar() {
    while (altarG.children.length) altarG.remove(altarG.children[0]);
    var d = td(), o = d.offered || {};
    var spots = { nen: [[-2.3, -12.9], [2.3, -12.9]], hoa: [[-1.0, -12.75]], qua: [[1.0, -12.75]], huong: [[0, -12.7]] };
    Object.keys(o).forEach(function (k) {
      (spots[k] || []).forEach(function (l) {
        var p = altarPos(l[0], l[1]), y = 1.17;
        if (k === 'nen') { X.mesh(X.G.cyl, X.mat(0xfff2e0), p[0], y + 0.15, p[1], 0.05, 0.3, 0.05, altarG); X.mesh(X.G.sph, X.keep(new THREE.MeshBasicMaterial({ color: 0xffc860 })), p[0], y + 0.36, p[1], 0.05, 0.08, 0.05, altarG, false); }
        if (k === 'hoa') { X.mesh(X.G.cyl, X.mat(0x5ab0e8), p[0], y + 0.15, p[1], 0.1, 0.3, 0.1, altarG); for (var i = 0; i < 5; i++) X.mesh(X.G.sph, X.mat(X.pick([0xff7fa8, 0xffd166, 0xffffff])), p[0] + (rnd() - 0.5) * 0.25, y + 0.42 + rnd() * 0.12, p[1] + (rnd() - 0.5) * 0.2, 0.07, 0.07, 0.07, altarG); }
        if (k === 'qua') { X.mesh(X.G.cyl, X.mat(0xe8b83a), p[0], y + 0.03, p[1], 0.3, 0.05, 0.3, altarG); [[0, 0.15, 0, 0xff6b3a], [-0.12, 0.1, 0.05, 0xffd166], [0.12, 0.1, -0.04, 0x6bd36a], [0, 0.1, 0.13, 0xff4a6a]].forEach(function (f) { X.mesh(X.G.sph, X.mat(f[3]), p[0] + f[0], y + f[1], p[1] + f[2], 0.09, 0.09, 0.09, altarG); }); }
      });
    });
  }
  buildAltar();
  function offerPanel() {
    var list = ['nen', 'hoa', 'qua', 'huong'].filter(function (k) { return D.inv[k]; });
    var p = show(head('🍑', 'Bàn thờ Chánh điện', 'Dâng lễ') +
      (list.length ? '<div class="pt-items">' + list.map(function (k) { var it = ITEMS[k]; return '<div class="pt-it"><span class="ic">' + it.ic + '</span><div class="tx"><b>' + it.n + ' ×' + D.inv[k] + '</b><small>' + it.d + '</small></div><button data-o="' + k + '">Dâng</button></div>'; }).join('') + '</div>'
        : '<p class="pi-empty">Bạn chưa có lễ vật. Ghé Cửa hàng mua nến, hoa, mâm quả nhé.</p><button type="button" class="go alt pt-toshop">🏪 Mở Cửa hàng</button>'), 'offer');
    p.querySelectorAll('[data-o]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.o, d = td(); d.offered = d.offered || {};
        if (k === 'huong') { useIncense(); X.T.incenseUntil = performance.now() + 60000; } else { add(k, -1); X.merit({ nen: 3, hoa: 5, qua: 8 }[k]); }
        d.offered[k] = 1; d.offer = (d.offer || 0) + 1; save(); buildAltar(); X.faceHall(); X.setEmote({ k: 'bow', t: 0, dur: 1.5 }); offerPanel();
      };
    });
    var ts = p.querySelector('.pt-toshop'); if (ts) ts.onclick = function () { shopPanel('le'); };
  }

  /* =================== TỤNG KINH (mỗi lần gõ mõ đọc một cụm) =================== */
  var HOI = ['Nguyện đem công đức này', 'hướng về khắp tất cả', 'đệ tử và chúng sinh', 'đều trọn thành Phật đạo.'];
  var KINH = {
    niem: { n: 'Niệm Phật', lines: (function () { var a = []; for (var i = 0; i < 10; i++) a.push(['Nam mô', 'A Di Đà Phật']); return a.concat([HOI]); })() },
    batnha: { n: 'Bát Nhã Tâm Kinh (Hán Việt)', lines: [
      ['Quán Tự Tại Bồ Tát', 'hành thâm Bát Nhã Ba La Mật Đa thời,', 'chiếu kiến ngũ uẩn giai không,', 'độ nhất thiết khổ ách.'],
      ['Xá Lợi Tử,', 'sắc bất dị không,', 'không bất dị sắc,', 'sắc tức thị không,', 'không tức thị sắc,', 'thọ tưởng hành thức', 'diệc phục như thị.'],
      ['Xá Lợi Tử,', 'thị chư pháp không tướng,', 'bất sinh bất diệt,', 'bất cấu bất tịnh,', 'bất tăng bất giảm.'],
      ['Thị cố không trung vô sắc,', 'vô thọ tưởng hành thức,', 'vô nhãn nhĩ tỷ thiệt thân ý,', 'vô sắc thanh hương vị xúc pháp,', 'vô nhãn giới', 'nãi chí vô ý thức giới.'],
      ['Vô vô minh', 'diệc vô vô minh tận,', 'nãi chí vô lão tử', 'diệc vô lão tử tận.'],
      ['Vô khổ tập diệt đạo,', 'vô trí diệc vô đắc,', 'dĩ vô sở đắc cố.'],
      ['Bồ Đề Tát Đỏa', 'y Bát Nhã Ba La Mật Đa cố,', 'tâm vô quái ngại,', 'vô quái ngại cố,', 'vô hữu khủng bố,', 'viễn ly điên đảo mộng tưởng,', 'cứu cánh Niết Bàn.'],
      ['Tam thế chư Phật', 'y Bát Nhã Ba La Mật Đa cố,', 'đắc A Nậu Đa La', 'Tam Miệu Tam Bồ Đề.'],
      ['Cố tri Bát Nhã Ba La Mật Đa', 'thị đại thần chú,', 'thị đại minh chú,', 'thị vô thượng chú,', 'thị vô đẳng đẳng chú,', 'năng trừ nhất thiết khổ,', 'chân thật bất hư.'],
      ['Cố thuyết Bát Nhã Ba La Mật Đa chú,', 'tức thuyết chú viết:'],
      ['Yết đế yết đế,', 'ba la yết đế,', 'ba la tăng yết đế,', 'Bồ đề tát bà ha.'], HOI] }
  };
  var chant = null;
  function chantPanel(id) {
    if (!id) {
      var p0 = show(head('📖', 'Mỗi lần gõ mõ đọc một cụm · đọc hết là tụng trọn một bài', 'Tụng kinh') +
        Object.keys(KINH).map(function (k) { var n = KINH[k].lines.reduce(function (s0, l) { return s0 + l.length; }, 0); return '<button type="button" class="go" data-k="' + k + '">' + KINH[k].n + ' · ' + n + ' tiếng mõ<i>›</i></button>'; }).join('') +
        '<p class="pi-note">Tụng trong Chánh điện cho trang nghiêm; ở đâu cũng tụng được.</p>', 'chant');
      p0.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { chantPanel(b.dataset.k); }; });
      return;
    }
    chant = { id: id, li: 0, ci: 0 };
    var K = KINH[id], p = show(head('📖', 'Gõ mõ theo từng cụm', K.n) + '<div class="pt-kinh">' + K.lines.map(function (l, li) { return '<p>' + l.map(function (c, ci) { return '<span data-l="' + li + '" data-c="' + ci + '">' + esc(c) + '</span>'; }).join(' ') + '</p>'; }).join('') + '</div>' +
      '<button type="button" class="go big pt-mo">🪘 Gõ mõ</button>', 'chanting');
    var box = p.querySelector('.pt-kinh'), mo = p.querySelector('.pt-mo');
    function mark() { box.querySelectorAll('span').forEach(function (s0) { var l = +s0.dataset.l, c = +s0.dataset.c; s0.className = l < chant.li || (l === chant.li && c < chant.ci) ? 'done' : l === chant.li && c === chant.ci ? 'cur' : ''; }); var cur = box.querySelector('.cur'); if (cur) box.scrollTop = cur.offsetTop - box.offsetTop - 60; }
    mark(); setTimeout(function () { mo.focus(); }, 30);
    mo.onclick = function () {
      X.moTap(); chant.ci++; if (chant.ci >= K.lines[chant.li].length) { chant.li++; chant.ci = 0; }
      if (chant.li >= K.lines.length) { var d = td(); d.chant = (d.chant || 0) + 1; save(); X.bonus('chant', 20, 'Tụng trọn bài ' + K.n); X.merit(5); chant = null; chantPanel(); return; }
      mark();
    };
  }

  /* =================== LỄ HỘI =================== */
  var KOI = { red: { n: 'Cá chép đỏ', price: 200, col: 0xff4a2a, s: 1 }, gold: { n: 'Cá chép vàng', price: 500, col: 0xffc53d, s: 1.15 }, dragon: { n: 'Cá chép hóa rồng', price: 1500, col: 0xffe08a, s: 1.5, rare: 1 } };
  var koiObjs = [];
  function buildKoi() {
    koiObjs.forEach(function (k) { X.T.g.remove(k); }); koiObjs = [];
    D.koi = D.koi.filter(function (k) { return now() - k.t < 72 * 3600e3; });
    D.koi.forEach(function (k) {
      var c = KOI[k.c], g = new THREE.Group(); X.T.g.add(g);
      X.mesh(X.G.sph, X.mat(c.col), 0, 0, 0, 0.16 * c.s, 0.09 * c.s, 0.36 * c.s, g, false);
      var tl = X.mesh(X.G.cone, X.mat(c.col), 0, 0, -0.38 * c.s, 0.14 * c.s, 0.24 * c.s, 0.04, g, false); tl.rotation.x = Math.PI / 2;
      if (k.c === 'dragon') { X.mesh(X.G.cone, X.mat(0xffffff), 0, 0.1, 0.12, 0.03, 0.2, 0.03, g, false); }
      g.userData = { r: 1.9 + rnd() * 1.9, a: rnd() * 6, v: (0.25 + rnd() * 0.25) * (rnd() < 0.5 ? 1 : -1), k: k };
      koiObjs.push(g);
    });
  }
  buildKoi();
  var fw = [];
  function fireworks() {
    var c = X.TL(0, -2);
    for (var b = 0; b < 6; b++) (function (b) {
      setTimeout(function () {
        var n = 70, pos = new Float32Array(n * 3), vel = [], col = X.pick([0xff5d8f, 0xffd166, 0x7ff3ff, 0xb89bff, 0x7be08a]), cx = c[0] + (rnd() - 0.5) * 10, cz = c[1] + (rnd() - 0.5) * 10, cy = 14 + rnd() * 6;
        for (var i = 0; i < n; i++) { pos[i * 3] = cx; pos[i * 3 + 1] = cy; pos[i * 3 + 2] = cz; var th = rnd() * 6.28, ph = Math.acos(2 * rnd() - 1), sp = 4 + rnd() * 2; vel.push([Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp, Math.sin(ph) * Math.sin(th) * sp]); }
        var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        var m = new THREE.PointsMaterial({ color: col, size: 0.45, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
        var pts = new THREE.Points(g, m); X.scene.add(pts); fw.push({ p: pts, v: vel, t: 0 }); X.sound('mo');
      }, b * 650);
    })(b);
  }
  function festPanel() {
    var p = show(head('🎆', 'Bạn đang có ' + fmt(S.coins) + ' xu', 'Lễ hội') +
      '<h4 class="pt-h">🐟 Thả cá chép xuống hồ sen</h4><p class="pi-note">Cá bơi 3 ngày trong hồ trước sân chùa, lại gần hồ sẽ thấy tên người thả. Trong hồ đang có ' + D.koi.length + ' con cá của bạn.</p>' +
      '<div class="pt-items">' + Object.keys(KOI).map(function (k) { var c = KOI[k]; return '<div class="pt-it"><span class="ic">' + (k === 'dragon' ? '🐉' : '🐟') + '</span><div class="tx"><b>' + c.n + '</b><small>' + (c.rare ? 'Hiếm' : 'Bơi 3 ngày') + '</small></div><button data-k="' + k + '">' + fmt(c.price) + coin + '</button></div>'; }).join('') + '</div>' +
      '<h4 class="pt-h">🎆 Đèn & pháo hoa</h4><div class="pt-items"><div class="pt-it"><span class="ic">🎆</span><div class="tx"><b>Bắn pháo hoa trên Đảo Chùa</b><small>6 chùm pháo hoa rực rỡ trên trời</small></div><button data-fw="1">100' + coin + '</button></div>' +
      '<div class="pt-it"><span class="ic">🏮</span><div class="tx"><b>Đèn hoa đăng lớn</b><small>' + (D.inv.den ? 'Trong túi: ' + D.inv.den : 'Mua ở Cửa hàng') + '</small></div><button data-den="1">Thả</button></div></div>', 'fest');
    p.querySelectorAll('[data-k]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.k, c = KOI[k]; if (S.coins < c.price) { X.toast('Chưa đủ xu'); return; }
        S.coins -= c.price; D.koi.push({ c: k, t: now(), by: S.name }); save(); X.hud(); buildKoi(); X.merit(k === 'dragon' ? 60 : k === 'gold' ? 25 : 10);
        X.toast((c.rare ? '🐉 ' : '🐟 ') + 'Đã thả <b>' + c.n + '</b> xuống hồ sen', c.rare ? 'big' : 'good'); festPanel();
      };
    });
    p.querySelector('[data-fw]').onclick = function () { if (S.coins < 100) { X.toast('Chưa đủ xu'); return; } S.coins -= 100; save(); X.hud(); X.closePanel(); fireworks(); X.merit(5); };
    p.querySelector('[data-den]').onclick = function () { if (!D.inv.den) { shopPanel('le'); return; } var wp = X.TL(0, 6); X.closePanel(); X.walkTo(wp[0], wp[1], bigLantern); };
  }
  function bigLantern() { if (!D.inv.den) return; add('den', -1); D.tot.bigLan = (D.tot.bigLan || 0) + 1; save(); var l = X.T.lanterns; X.merit(15); X.toast('🏮 Đèn hoa đăng lớn đã trôi trên hồ sen', 'good'); X.hearts(X.player.position); }

  /* =================== TRÒ CHƠI (chơi với máy) =================== */
  var QUIZ = [
    ['Tiền Giang thuộc vùng nào của Việt Nam?', ['Đồng bằng sông Cửu Long', 'Tây Nguyên', 'Đông Bắc Bộ', 'Duyên hải Nam Trung Bộ'], 0],
    ['Chùa Vĩnh Tràng nổi tiếng nằm ở đâu?', ['Mỹ Tho', 'Huế', 'Hà Nội', 'Đà Lạt'], 0],
    ['Tràng hạt thường có bao nhiêu hạt?', ['108', '100', '99', '12'], 0],
    ['Lễ Vu Lan diễn ra vào ngày nào âm lịch?', ['Rằm tháng 7', 'Mùng 1 Tết', 'Rằm tháng 8', 'Mùng 5 tháng 5'], 0],
    ['Cổng chùa có ba lối đi gọi là gì?', ['Tam quan', 'Ngọ môn', 'Khải hoàn môn', 'Cổng làng'], 0],
    ['Sông Tiền là một nhánh của sông nào?', ['Mê Kông', 'Sông Hồng', 'Sông Đà', 'Đồng Nai'], 0],
    ['"Ăn quả nhớ kẻ trồng cây" nói về điều gì?', ['Lòng biết ơn', 'Siêng năng', 'Tiết kiệm', 'Dũng cảm'], 0],
    ['Hoa sen thường mọc ở đâu?', ['Ao, hồ, đầm', 'Sa mạc', 'Núi đá', 'Bãi cát'], 0],
    ['Tết Nguyên Đán bắt đầu vào ngày nào âm lịch?', ['Mùng 1 tháng Giêng', 'Rằm tháng Giêng', 'Mùng 10 tháng 3', 'Rằm tháng 8'], 0],
    ['"Một cây làm chẳng nên non, ba cây chụm lại…"', ['nên hòn núi cao', 'thành rừng xanh', 'che mát sân', 'nở hoa thơm'], 0],
    ['Vú sữa Lò Rèn là đặc sản của tỉnh nào?', ['Tiền Giang', 'Hà Giang', 'Lâm Đồng', 'Quảng Ninh'], 0],
    ['Tết Trung thu vào ngày nào âm lịch?', ['Rằm tháng 8', 'Rằm tháng 7', 'Mùng 1 tháng 8', 'Rằm tháng 10'], 0],
    ['Nghệ thuật nào nổi tiếng ở Nam Bộ, có đờn ca tài tử?', ['Cải lương', 'Quan họ', 'Nhã nhạc', 'Xẩm'], 0],
    ['Chuông chùa thường được thỉnh vào lúc nào?', ['Sáng sớm và chiều tối', 'Giữa trưa', 'Nửa đêm', 'Chỉ ngày Tết'], 0]
  ];
  var game = null;
  function gamesPanel() {
    var t = D.treasure.d === X.today() ? D.treasure : null, found = t ? t.spots.filter(function (s0) { return s0.open; }).length : 0;
    var p = show(head('🎮', 'Chơi với máy · nhận xu và công đức', 'Trò chơi') +
      '<div class="pt-items">' +
      '<div class="pt-it"><span class="ic">💪</span><div class="tx"><b>Kéo co</b><small>Đội Sen (bạn) đấu Đội Trúc trong 15 giây. Bấm thật nhanh để kéo dây về phía mình.</small></div><button data-g="tug">Chơi</button></div>' +
      '<div class="pt-it"><span class="ic">🔔</span><div class="tx"><b>Rung chuông vàng</b><small>10 câu hỏi, mỗi câu 12 giây. Đúng từ 7 câu là rung chuông vàng.</small></div><button data-g="quiz">Chơi</button></div>' +
      '<div class="pt-it"><span class="ic">🧰</span><div class="tx"><b>Kho báu</b><small>3 rương giấu trên hai đảo mỗi ngày. Đã tìm ' + found + '/3.</small></div><button data-g="treasure">Gợi ý</button></div>' +
      '</div><h4 class="pt-h">Cần chơi cùng người thật (cần máy chủ)</h4><div class="pt-wear">' +
      ['Giang Hồ', 'Cờ bàn đá', 'Đua thú', 'Nối từ', 'Đá cầu', 'Thả diều', 'Đuổi bắt'].map(function (n) { return '<button class="lock" disabled>' + n + '</button>'; }).join('') + '</div>', 'games');
    p.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { ({ tug: tugStart, quiz: quizStart, treasure: treasurePanel })[b.dataset.g](); }; });
  }
  function tugStart() {
    game = { k: 'tug', t: 3, pos: 0, run: false, bot: 0 };
    var p = show(head('💪', 'Đội Sen 🪷 đấu Đội Trúc 🎋', 'Kéo co') +
      '<div class="pt-tug"><div class="rope"><i></i></div><div class="lbl"><span>🪷 Đội Sen</span><b class="tm">3</b><span>Đội Trúc 🎋</span></div></div>' +
      '<button type="button" class="go big pt-pull" disabled>Chuẩn bị…</button><p class="pi-note">Bấm nút (hoặc phím Space / Enter) thật nhanh.</p>', 'tug');
    var pull = p.querySelector('.pt-pull');
    pull.onclick = function () { if (game && game.k === 'tug' && game.run) { game.pos -= 0.034; pull.classList.remove('hit'); void pull.offsetWidth; pull.classList.add('hit'); } };
    game.ui = p; game.btn = pull;
  }
  function tugStep(dt) {
    var g = game; if (!g.ui || X.isPanel() !== 'tug') { game = null; return; }
    g.t -= dt; var tm = g.ui.querySelector('.tm');
    if (!g.run && g.t <= 0 && !g.end) { g.run = true; g.t = 15; g.btn.disabled = false; g.btn.textContent = 'KÉO!'; g.btn.focus(); }
    if (g.run) { g.pos += dt * (0.22 + Math.sin(g.t * 3) * 0.08 + rnd() * 0.1); g.pos = Math.max(-1, Math.min(1, g.pos)); }
    g.ui.querySelector('.rope i').style.left = (50 + g.pos * 45) + '%';
    tm.textContent = Math.max(0, Math.ceil(g.t));
    if (g.run && (g.t <= 0 || Math.abs(g.pos) >= 1)) {
      g.run = false; g.end = true; g.btn.disabled = true; var win = g.pos < 0;
      g.btn.textContent = win ? '🎉 Đội Sen thắng!' : 'Đội Trúc thắng rồi 😅';
      if (win) { X.earn(30, 0); X.merit(5); X.toast('💪 Thắng kéo co! +30' + coin, 'big'); }
      setTimeout(function () { if (game === g) { game = null; gamesPanel(); } }, 2200);
    }
  }
  function quizStart() {
    var qs = QUIZ.slice().sort(function () { return rnd() - 0.5; }).slice(0, 10).map(function (q) { var o = q[1].map(function (a, i) { return [a, i === q[2]]; }).sort(function () { return rnd() - 0.5; }); return { q: q[0], o: o }; });
    game = { k: 'quiz', qs: qs, i: 0, ok: 0, t: 12, lock: false }; quizShow();
  }
  function quizShow() {
    var g = game, q = g.qs[g.i];
    var p = show(head('🔔', 'Câu ' + (g.i + 1) + '/10 · đúng ' + g.ok, 'Rung chuông vàng') + '<div class="pt-tbar"><i></i></div><p class="pt-qq">' + esc(q.q) + '</p>' +
      q.o.map(function (o, i) { return '<button type="button" class="go alt pt-ans" data-i="' + i + '">' + esc(o[0]) + '</button>'; }).join(''), 'quiz');
    g.ui = p; g.t = 12; g.lock = false;
    p.querySelectorAll('.pt-ans').forEach(function (b) { b.onclick = function () { quizAns(+b.dataset.i); }; });
  }
  function quizAns(i) {
    var g = game; if (!g || g.lock) return; g.lock = true;
    var q = g.qs[g.i], right = i >= 0 && q.o[i][1]; if (right) g.ok++;
    g.ui.querySelectorAll('.pt-ans').forEach(function (b, k) { b.classList.add(q.o[k][1] ? 'right' : k === i ? 'wrong' : 'dim'); });
    setTimeout(function () {
      if (game !== g) return; g.i++;
      if (g.i < g.qs.length) { quizShow(); return; }
      var win = g.ok >= 7; game = null;
      show(head('🔔', 'Kết quả', win ? 'Rung chuông vàng! 🔔' : 'Cố lên lần sau!') + '<p class="pt-qq">Bạn trả lời đúng ' + g.ok + '/10 câu.</p><button type="button" class="go alt pt-again">Chơi lại</button>', 'quizend');
      X.panel.querySelector('.pt-again').onclick = quizStart;
      if (win) { X.sound('bell'); X.earn(50, g.ok === 10 ? 1 : 0); X.merit(10); X.toast('🔔 Rung chuông vàng! +50' + coin, 'big'); } else X.earn(g.ok * 2, 0);
    }, 1100);
  }
  function quizStep(dt) {
    var g = game; if (!g.ui || (X.isPanel() !== 'quiz')) { if (X.isPanel() !== 'quiz') game = null; return; }
    if (g.lock) return; g.t -= dt; var b = g.ui.querySelector('.pt-tbar i'); if (b) b.style.width = Math.max(0, g.t / 12 * 100) + '%';
    if (g.t <= 0) quizAns(-1);
  }
  /* kho báu */
  var chestObjs = [];
  var MARKS = [['đài phun nước', 0, 0], ['bảng tin', 0, -7], ['cầu câu cá', 0, 30], ['robot AI', 4.2, 4.4], ['chân cầu đỏ sang Đảo Chùa', 11.5, 27.8], ['Sân vận động', -22, 0], ['Chợ đồ cũ', 19, 0], ['Trường TGU', 0, -20], ['Văn phòng Việc làm', 13.4, 13.4], ['Cà phê TGU Chat', -13.4, 13.4], ['Bưu điện Confession', -13.4, -13.4], ['Tiệm tạp hoá', 13.4, -13.4]];
  function markOf(x, z) { var m = null, bd = 1e9; MARKS.concat([['tượng Quan Âm'].concat(X.TL(-7.2, 3)), ['gác chuông'].concat(X.TL(-5.6, -5.4)), ['cây bồ đề'].concat(X.TL(-9.6, -1.5)), ['Vườn trồng cây'].concat(X.TL(11.6, 8.2))]).forEach(function (k) { var d = Math.hypot(k[1] - x, k[2] - z); if (d < bd) { bd = d; m = k[0]; } }); return m; }
  function treasureDay() {
    if (D.treasure.d !== X.today()) {
      var sp = [], tries = 0;
      while (sp.length < 3 && tries++ < 300) {
        var onT = sp.length === 2, x, z;
        if (onT) { var a = rnd() * 6.28, r = 6 + rnd() * 8, q = X.TL(Math.sin(a) * r, Math.cos(a) * r); x = q[0]; z = q[1]; }
        else { var a2 = rnd() * 6.28, r2 = 11 + rnd() * 17; x = Math.sin(a2) * r2; z = -Math.cos(a2) * r2; }
        if (X.blocked(x, z, 0.6)) continue;
        sp.push({ x: x, z: z, hint: 'Gần ' + markOf(x, z), open: false });
      }
      D.treasure = { d: X.today(), spots: sp }; save();
    }
    return D.treasure;
  }
  function buildChests() {
    chestObjs.forEach(function (o) { X.scene.remove(o.g); var k = X.interact.indexOf(o.it); if (k >= 0) X.interact.splice(k, 1); }); chestObjs = [];
    treasureDay().spots.forEach(function (s0) {
      if (s0.open) return;
      var g = new THREE.Group(); g.position.set(s0.x, 0, s0.z); g.rotation.y = rnd() * 6; X.scene.add(g);
      X.mesh(X.G.box, X.mat(0x9a5a2a), 0, 0.22, 0, 0.6, 0.4, 0.42, g); X.mesh(X.G.box, X.mat(0xe8b83a, { e: 0x6a4a00, ei: 0.3 }), 0, 0.44, 0, 0.64, 0.1, 0.46, g); X.mesh(X.G.box, X.mat(0xe8b83a), 0, 0.3, 0.22, 0.1, 0.14, 0.03, g);
      var o = { g: g, s: s0 }; o.it = { kind: 'chest', x: s0.x, z: s0.z, r: 1.4, label: 'Mở rương', icon: '🧰', o: o }; X.interact.push(o.it); chestObjs.push(o);
    });
  }
  buildChests();
  function treasurePanel() {
    var t = treasureDay();
    show(head('🧰', 'Mỗi ngày 3 rương mới', 'Kho báu') + '<ul class="pt-list">' + t.spots.map(function (s0, i) { return '<li>' + (s0.open ? '✅ Đã mở · ' : '🧰 Rương ' + (i + 1) + ' · ') + esc(s0.hint) + '</li>'; }).join('') + '</ul>' +
      '<p class="pi-note">Rương nằm trên mặt đất, lại gần là thấy nút Mở rương.</p>', 'treasure');
  }
  function openChest(o) {
    o.s.open = true; save(); X.scene.remove(o.g); var k = X.interact.indexOf(o.it); if (k >= 0) X.interact.splice(k, 1);
    var r = rnd(), msg;
    if (r < 0.1) { X.earn(20, 1); msg = '💎 1 đá quý + 20' + coin; }
    else if (r < 0.35) { add('huong', 1); X.earn(15, 0); msg = '🪔 1 hương trầm + 15' + coin; }
    else if (r < 0.55) { add('hoa', 1); add('nen', 1); msg = '💐 hoa + 🕯️ nến'; }
    else { var c = 20 + ((rnd() * 40) | 0); X.earn(c, 0); msg = c + coin; }
    X.toast('🧰 Mở rương được ' + msg, 'big'); X.hearts(X.player.position);
  }

  /* =================== HÀNH ĐỘNG & VÒNG LẶP =================== */
  function action(it) {
    if (it.kind === 'mo') { X.faceHall(); chantPanel(); return true; }
    if (it.kind === 'pet') { bondPet(it.a); return true; }
    if (it.kind === 'gold') {
      var o = it.o; D.gold.picked.push(o.s.i); save(); X.scene.remove(o.g); var k = X.interact.indexOf(o.it); if (k >= 0) X.interact.splice(k, 1);
      X.merit(15); X.earn(20, 0); X.toast('🌼 Hái được hoa sen vàng (' + D.gold.picked.length + '/' + D.gold.spots.length + ')', 'good'); return true;
    }
    if (it.kind === 'plant') { plant(); return true; }
    if (it.kind === 'offer') { X.faceHall(); offerPanel(); return true; }
    if (it.kind === 'chest') { openChest(it.o); return true; }
    if (it.kind === 'lantern' && D.inv.den && !X.isPanel()) { /* có đèn lớn thì hỏi */ }
    return false;
  }
  var acc = 0, koiNameT = 0, lastDay = X.today();
  function onKey(e) {
    if (!game || game.k !== 'tug' || !game.run) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); game.btn.click(); }
  }
  document.addEventListener('keydown', onKey, true);
  function step(dt, t) {
    acc += dt;
    if (acc > 1) {
      acc = 0; track(); checkLevel();
      if (X.today() !== lastDay) { lastDay = X.today(); buildGold(); buildChests(); buildAltar(); }
      var left = (D.buff || 0) - now();
      if (left > 0) { X.setMul(1.2); buffEl.classList.add('on'); buffEl.textContent = '🪔 ×1.2 công đức · ' + Math.floor(left / 60000) + ':' + ('0' + Math.floor(left / 1000 % 60)).slice(-2); }
      else { X.setMul(1); buffEl.classList.remove('on'); }
      btn.classList.toggle('dot', claimable());
    }
    if (game) { var nowT = performance.now(), rdt = Math.min(0.5, (nowT - (game.last || nowT)) / 1000); game.last = nowT; if (game.k === 'tug') tugStep(rdt); else if (game.k === 'quiz') quizStep(rdt); }   /* tính theo đồng hồ thật */
    var near = Math.hypot(X.P.x - X.TC[0], X.P.z - X.TC[1]) < 70;
    /* linh thú */
    animals.forEach(function (a, i) {
      if (!a.alive) { if (a.respawn && performance.now() > a.respawn) spawnPet(i); return; }
      if (!near) return;
      var g = a.g, sp = 0;
      if (a.wait > 0) a.wait -= dt;
      else if (!a.goal) a.goal = freeSpot();
      else {
        var gx = a.goal[0] - g.position.x, gz = a.goal[1] - g.position.z, gd = Math.hypot(gx, gz);
        if (gd < 0.3) { a.goal = null; a.wait = 2 + rnd() * 4; }
        else { sp = a.p.k === 'turtle' ? 0.4 : 0.9; var nx = g.position.x + gx / gd * sp * dt, nz = g.position.z + gz / gd * sp * dt; if (X.blocked(nx, nz, 0.35)) { a.goal = null; a.wait = 0.5; } else { g.position.x = nx; g.position.z = nz; g.rotation.y = X.angLerp(g.rotation.y, Math.atan2(gx, gz), dt * 6); } }
      }
      var b = g.userData.body; b.position.y = sp ? Math.abs(Math.sin(t * (a.p.k === 'rabbit' ? 9 : 6))) * (a.p.k === 'rabbit' ? 0.12 : 0.04) : Math.sin(t * 2 + i) * 0.01;
    });
    /* linh thú dẫn theo */
    if (comp) {
      var tx = X.P.x - Math.sin(X.P.h) * 1.4 - Math.cos(X.P.h) * 0.9, tz = X.P.z - Math.cos(X.P.h) * 1.4 + Math.sin(X.P.h) * 0.9;
      var dx = tx - comp.position.x, dz = tz - comp.position.z, d = Math.hypot(dx, dz);
      if (d > 0.35) { var s1 = Math.min(d * 2.6, 7.5) * dt; comp.position.x += dx / d * s1; comp.position.z += dz / d * s1; comp.rotation.y = X.angLerp(comp.rotation.y, Math.atan2(dx, dz), dt * 8); comp.userData.body.position.y = Math.abs(Math.sin(t * 10)) * 0.06; }
      if (d > 25) comp.position.set(X.P.x + 1, 0, X.P.z + 1);
    }
    if (!near) return;
    goldObjs.forEach(function (o, i) { o.g.rotation.y += dt * 0.8; o.g.children[0] && (o.g.position.y = 0.05 + Math.sin(t * 2 + i) * 0.05); });
    chestObjs.forEach(function (o, i) { o.g.position.y = Math.abs(Math.sin(t * 2 + i)) * 0.03; });
    koiObjs.forEach(function (k) { var u = k.userData; u.a += u.v * dt; var lx = Math.sin(u.a) * u.r, lz = 6 + Math.cos(u.a) * u.r; if (Math.abs(lx) < 1.5) lx = lx < 0 ? -1.5 : 1.5; k.position.set(lx, 0.03, lz); k.rotation.y = u.a + (u.v > 0 ? Math.PI / 2 : -Math.PI / 2); });
    var pl = X.TLoc(X.P.x, X.P.z);
    koiNameT -= dt; if (koiObjs.length && koiNameT < 0 && Math.hypot(pl[0], pl[1] - 6) < 6.5) { koiNameT = 5; var kk = X.pick(koiObjs); X.bubble(kk, '🐟 ' + esc(KOI[kk.userData.k.c].n) + ' của ' + esc(kk.userData.k.by), 3, 'tip'); }
    treeObjs.forEach(function (g) { var age = Math.min(1, (now() - g.userData.t.t) / (24 * 3600e3)); g.scale.setScalar(0.35 + 0.65 * age); });
    fw = fw.filter(function (f) {
      f.t += dt; var a = f.p.geometry.attributes.position;
      for (var i = 0; i < f.v.length; i++) { f.v[i][1] -= 3 * dt; a.setXYZ(i, a.getX(i) + f.v[i][0] * dt, a.getY(i) + f.v[i][1] * dt, a.getZ(i) + f.v[i][2] * dt); }
      a.needsUpdate = true; f.p.material.opacity = Math.max(0, 1 - f.t / 1.8);
      if (f.t > 1.8) { X.scene.remove(f.p); f.p.geometry.dispose(); f.p.material.dispose(); return false; } return true;
    });
  }
  applyLook(); checkLevel(); track(); save();
  return { action: action, step: step, menu: menu };
};
