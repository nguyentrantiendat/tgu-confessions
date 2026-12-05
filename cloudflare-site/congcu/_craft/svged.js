/* Bộ soạn thảo đồ hoạ SVG dùng chung (DesignCraft / FigCraft / VectorCraft trên web)
   SvgEd.init(cfg): cfg = {key,name,icon,id,presets:[{n,w,h}],tools:[...],panels:fn(api)→html,onReady:fn(api),templates:[{n,doc}]} */
(function () {
  var $ = K.$, esc = K.esc, NS = 'http://www.w3.org/2000/svg';
  var TOOLS = {
    select: ['🖱️', 'Chọn / di chuyển (V)', 'v'], rect: ['▭', 'Hình chữ nhật (R)', 'r'], ellipse: ['◯', 'Hình tròn / elip (O)', 'o'],
    line: ['╱', 'Đường thẳng (L)', 'l'], arrow: ['➝', 'Mũi tên (A)', 'a'], star: ['★', 'Ngôi sao (S)', 's'], polygon: ['⬡', 'Đa giác (G)', 'g'],
    text: ['🔤', 'Chữ (T)', 't'], pen: ['✒️', 'Bút vẽ đường cong — bấm để đặt điểm, nhấp đúp / Enter để kết thúc (P)', 'p'],
    pencil: ['✏️', 'Bút chì vẽ tự do (B)', 'b'], image: ['🖼️', 'Chèn ảnh (I)', 'i'], hand: ['✋', 'Kéo khung nhìn (H, hoặc giữ Space)', 'h']
  };
  var FONTS = ['system-ui', 'Arial', 'Helvetica', 'Georgia', 'Times New Roman', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Impact', 'Courier New', 'Comic Sans MS', 'Palatino', 'Garamond'];
  window.SvgEd = { init: init };

  function init(cfg) {
    var P0 = cfg.presets[0];
    var doc = K.load(cfg.key, null) || { w: P0.w, h: P0.h, bg: cfg.bg || '#ffffff', items: [] };
    var sel = [], tool = 'select', zoom = 1, hist = K.History(function () { return doc; }, function (d) { doc = d; sel = []; render(); }), clip = null, space = false;
    var tools = cfg.tools || ['select', 'rect', 'ellipse', 'line', 'text', 'image', 'hand'];
    // ---------- dựng giao diện
    document.body.innerHTML =
      '<header class="top"><span class="brand"><i>' + cfg.icon + '</i>' + esc(cfg.name) + '</span>' +
      '<button class="tb" id="eNew" title="Tệp mới">📄 <span class="t">Mới</span></button>' +
      '<button class="tb" id="eOpen" title="Mở dự án (.json) hoặc SVG (Ctrl+O)">📂 <span class="t">Mở</span></button>' +
      '<button class="tb" id="eSave" title="Lưu dự án để sửa tiếp (Ctrl+S)">💾 <span class="t">Lưu dự án</span></button>' +
      '<button class="tb pri" id="ePng" title="Xuất PNG">🖼️ <span class="t">PNG</span></button>' +
      '<button class="tb" id="eJpg" title="Xuất JPG">JPG</button>' +
      '<button class="tb" id="eSvg" title="Xuất SVG">SVG</button>' +
      '<button class="tb" id="ePdf" title="In / Xuất PDF">🖨️ <span class="t">PDF</span></button>' +
      '<span class="sep"></span><button class="tb" id="eUndo" title="Hoàn tác (Ctrl+Z)">↶</button><button class="tb" id="eRedo" title="Làm lại (Ctrl+Y)">↷</button>' +
      '<span class="sep"></span><button class="tb" id="zOut" title="Thu nhỏ (-)">−</button><button class="tb" id="zFit" title="Vừa khung (0)"><span id="zv">100%</span></button><button class="tb" id="zIn" title="Phóng to (+)">+</button>' +
      '<button class="tb sideTg" id="eSide">☰</button><span class="fname" id="dimI"></span></header>' +
      '<div class="mid"><nav class="tools" id="eTools">' + tools.map(function (t) { var d = TOOLS[t]; return '<button class="tool' + (t === 'select' ? ' on' : '') + '" data-t="' + t + '" title="' + esc(d[1]) + '">' + d[0] + '<span class="k">' + d[2].toUpperCase() + '</span></button>'; }).join('') + '</nav>' +
      '<main class="stage" id="eStage"><div id="eView" style="position:absolute;inset:0;overflow:auto"><div id="ePad" style="position:relative"><svg id="eSvgEl" xmlns="' + NS + '" style="position:absolute;box-shadow:0 10px 40px rgba(0,0,0,.55);background:#fff"></svg><svg id="eOv" style="position:absolute;overflow:visible;pointer-events:none"></svg></div></div>' +
      '<textarea id="eTxt" class="fld" hidden style="position:absolute;z-index:5;min-width:120px;resize:none;background:rgba(255,255,255,.96);color:#111"></textarea></main>' +
      '<aside class="side" id="eSideP"><div id="eProps"></div>' + (cfg.panels ? '<div id="eExtra"></div>' : '') +
      '<h4 style="margin-top:14px">📄 Trang</h4><div class="box"><div class="row two"><span>Khổ</span><select class="fld" id="pgP">' + cfg.presets.map(function (p, i) { return '<option value="' + i + '">' + esc(p.n) + ' (' + p.w + '×' + p.h + ')</option>'; }).join('') + '<option value="c">Tuỳ chỉnh…</option></select></div>' +
      '<div class="row two"><span>Rộng × cao</span><div style="display:flex;gap:4px"><input class="fld" id="pgW" type="number"><input class="fld" id="pgH" type="number"></div></div><div class="row two"><span>Màu nền</span><div style="display:flex;gap:6px;align-items:center"><input type="color" id="pgB"><label style="font-size:12px"><input type="checkbox" id="pgT"> Trong suốt</label></div></div></div>' +
      '<h4>🗂️ Lớp <button id="lyUp" title="Đưa lên">↑</button><button id="lyDn" title="Đưa xuống" style="margin-left:4px">↓</button></h4><div class="lst" id="eLayers"></div>' +
      '<div style="height:8px"></div>' + K.desktopNote(cfg.name, cfg.id) +
      '<div class="box help"><kbd>Shift</kbd>+bấm chọn nhiều · <kbd>Ctrl</kbd>+<kbd>G</kbd> nhóm · <kbd>Ctrl</kbd>+<kbd>D</kbd> nhân đôi · mũi tên để nhích · <kbd>Delete</kbd> xoá · nhấp đúp vào chữ để sửa · lăn chuột + <kbd>Ctrl</kbd> để phóng to.</div></aside></div>' +
      '<footer class="bot"><span id="eInfo">Sẵn sàng</span><span class="r" id="eXY"></span></footer><div class="toast" id="toast"></div>';
    var svg = $('#eSvgEl'), ov = $('#eOv'), view = $('#eView'), pad = $('#ePad');
    svg.innerHTML = '<defs><filter id="shd" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000" flood-opacity=".25"/></filter><marker id="arw" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs><g id="eRoot"></g>';
    var root = $('#eRoot');

    // ---------- tiện ích mục
    function byId(id) { for (var i = 0; i < doc.items.length; i++) if (doc.items[i].id === id) return doc.items[i]; }
    function S() { return sel.map(byId).filter(Boolean); }
    function add(it, noSel) { it.id = it.id || K.uid(); doc.items.push(it); if (!noSel) sel = [it.id]; return it; }
    function polyPts(n, inner) { var p = []; for (var i = 0; i < n * (inner ? 2 : 1); i++) { var a = -Math.PI / 2 + i * Math.PI * 2 / (n * (inner ? 2 : 1)), r = inner && i % 2 ? inner : 1; p.push([.5 + Math.cos(a) * r / 2, .5 + Math.sin(a) * r / 2]); } return p; }
    function pathD(it) {
      var p = it.pts.map(function (q) { return [it.x + q[0] * it.w, it.y + q[1] * it.h]; }), d;
      if (it.smooth && p.length > 2) {
        d = 'M' + p[0];
        var n = p.length, cl = it.closed;
        for (var i = 0; i < (cl ? n : n - 1); i++) {
          var p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
          if (!cl) { if (i === 0) p0 = p1; if (i + 2 >= n) p3 = p2; }
          var c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
          d += 'C' + c1 + ' ' + c2 + ' ' + p2;
        }
      } else d = 'M' + p.map(function (q) { return q.join(','); }).join('L');
      return d + (it.closed ? 'Z' : '');
    }
    function attrs(it) {
      var a = ' opacity="' + (it.op == null ? 1 : it.op) + '"';
      if (it.rot) a += ' transform="rotate(' + it.rot + ' ' + (it.x + it.w / 2) + ' ' + (it.y + it.h / 2) + ')"';
      if (it.sh) a += ' filter="url(#shd)"';
      return a;
    }
    function paint(it) { return ' fill="' + (it.fill || 'none') + '" stroke="' + (it.stroke || 'none') + '" stroke-width="' + (it.sw || 0) + '"' + (it.dash ? ' stroke-dasharray="' + it.sw * 3 + ' ' + it.sw * 2 + '"' : '') + ' stroke-linecap="round" stroke-linejoin="round"'; }
    function itemSvg(it) {
      if (it.hidden) return '';
      var a = attrs(it) + ' data-id="' + it.id + '"';
      switch (it.type) {
        case 'rect': return '<rect x="' + it.x + '" y="' + it.y + '" width="' + Math.max(0, it.w) + '" height="' + Math.max(0, it.h) + '" rx="' + (it.r || 0) + '"' + paint(it) + a + '/>';
        case 'ellipse': return '<ellipse cx="' + (it.x + it.w / 2) + '" cy="' + (it.y + it.h / 2) + '" rx="' + Math.abs(it.w / 2) + '" ry="' + Math.abs(it.h / 2) + '"' + paint(it) + a + '/>';
        case 'path': return '<path d="' + pathD(it) + '"' + paint(it) + (it.arrow ? ' marker-end="url(#arw)"' : '') + a + '/>';
        case 'image': return '<image href="' + it.src + '" x="' + it.x + '" y="' + it.y + '" width="' + Math.max(1, it.w) + '" height="' + Math.max(1, it.h) + '" preserveAspectRatio="' + (it.fit || 'xMidYMid slice') + '"' + (it.r ? ' clip-path="inset(0 round ' + it.r + 'px)"' : '') + a + '/>';
        case 'text':
          var ls = String(it.text || '').split('\n'), anc = { left: 'start', center: 'middle', right: 'end' }[it.align || 'left'], tx = it.align === 'center' ? it.x + it.w / 2 : it.align === 'right' ? it.x + it.w : it.x;
          return '<text x="' + tx + '" y="' + it.y + '" font-size="' + it.fs + '" font-family="' + esc(it.ff || 'system-ui') + '" font-weight="' + (it.fw || 400) + '"' + (it.it ? ' font-style="italic"' : '') + ' text-anchor="' + anc + '" letter-spacing="' + (it.ls || 0) + '" fill="' + (it.fill || '#111') + '"' + (it.stroke && it.sw ? ' stroke="' + it.stroke + '" stroke-width="' + it.sw + '" paint-order="stroke"' : '') + a + '>' +
            ls.map(function (l, i) { return '<tspan x="' + tx + '" dy="' + (i ? (it.lh || 1.2) * it.fs : it.fs * .92) + '">' + (esc(l) || ' ') + '</tspan>'; }).join('') + '</text>';
      }
      return '';
    }
    function measureText(it) { var n = root.querySelector('[data-id="' + it.id + '"]'); if (!n) return; try { var b = n.getBBox(); var lines = String(it.text || '').split('\n').length; it.w = Math.max(10, Math.round(b.width)); it.h = Math.round(Math.max(b.height, lines * it.fs * (it.lh || 1.2))); if (it.align === 'center' || it.align === 'right') { /* giữ x */ } } catch (e) { } }
    // ---------- vẽ
    function render() {
      svg.setAttribute('viewBox', '0 0 ' + doc.w + ' ' + doc.h);
      svg.style.background = doc.bg === 'none' ? 'repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/20px 20px' : doc.bg;
      root.innerHTML = doc.items.map(itemSvg).join('');
      doc.items.forEach(function (it) { if (it.type === 'text' && !it.hidden) { var w0 = it.w; measureText(it); if (it.align === 'center' && w0) { it.x += (w0 - it.w) / 2; } else if (it.align === 'right' && w0) { it.x += w0 - it.w; } } });
      if (doc.items.some(function (it) { return it.type === 'text' && (it.align === 'center' || it.align === 'right'); })) root.innerHTML = doc.items.map(itemSvg).join('');
      layout(); overlay(); props(); layers();
      $('#dimI').textContent = doc.w + ' × ' + doc.h + ' px';
      clearTimeout(render.t); render.t = setTimeout(function () { if (!K.save(cfg.key, doc)) $('#eInfo').textContent = '⚠️ Bản vẽ quá lớn để tự lưu — hãy bấm 💾 Lưu dự án'; }, 500);
    }
    function layout() {
      var r = view.getBoundingClientRect(), W = doc.w * zoom, H = doc.h * zoom, m = 60;
      var pw = Math.max(r.width, W + m * 2), ph = Math.max(r.height, H + m * 2);
      pad.style.width = pw + 'px'; pad.style.height = ph + 'px';
      var l = (pw - W) / 2, t = (ph - H) / 2;
      [svg, ov].forEach(function (e) { e.style.left = l + 'px'; e.style.top = t + 'px'; e.style.width = W + 'px'; e.style.height = H + 'px'; });
      ov.setAttribute('viewBox', '0 0 ' + doc.w + ' ' + doc.h); $('#zv').textContent = Math.round(zoom * 100) + '%';
    }
    function bbox(list) { if (!list.length) return null; var x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; list.forEach(function (it) { x1 = Math.min(x1, it.x, it.x + it.w); y1 = Math.min(y1, it.y, it.y + it.h); x2 = Math.max(x2, it.x + it.w, it.x); y2 = Math.max(y2, it.y + it.h, it.y); }); return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }; }
    var HS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
    function hpos(b, h) { return [b.x + ({ nw: 0, n: .5, ne: 1, e: 1, se: 1, s: .5, sw: 0, w: 0 })[h] * b.w, b.y + ({ nw: 0, n: 0, ne: 0, e: .5, se: 1, s: 1, sw: 1, w: .5 })[h] * b.h]; }
    var marq = null, penPts = null, hover = null;
    function overlay() {
      var k = 1 / zoom, h = '';
      if (hover && sel.indexOf(hover) < 0) { var hi = byId(hover); if (hi) h += '<rect x="' + hi.x + '" y="' + hi.y + '" width="' + hi.w + '" height="' + hi.h + '" fill="none" stroke="#38bdf8" stroke-width="' + k + '"/>'; }
      var list = S();
      list.forEach(function (it) { h += '<rect x="' + it.x + '" y="' + it.y + '" width="' + it.w + '" height="' + it.h + '" fill="none" stroke="#38bdf8" stroke-width="' + k + '"' + (it.rot ? ' transform="rotate(' + it.rot + ' ' + (it.x + it.w / 2) + ' ' + (it.y + it.h / 2) + ')"' : '') + '/>'; });
      var b = bbox(list);
      if (b) {
        h += '<rect x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" fill="none" stroke="#8b5cf6" stroke-dasharray="' + 4 * k + '" stroke-width="' + k + '"/>';
        HS.forEach(function (hn) { var p = hpos(b, hn); h += '<rect x="' + (p[0] - 4 * k) + '" y="' + (p[1] - 4 * k) + '" width="' + 8 * k + '" height="' + 8 * k + '" fill="#fff" stroke="#8b5cf6" stroke-width="' + 1.5 * k + '"/>'; });
      }
      if (marq) h += '<rect x="' + Math.min(marq.x, marq.x2) + '" y="' + Math.min(marq.y, marq.y2) + '" width="' + Math.abs(marq.x2 - marq.x) + '" height="' + Math.abs(marq.y2 - marq.y) + '" fill="rgba(56,189,248,.1)" stroke="#38bdf8" stroke-width="' + k + '"/>';
      if (penPts && penPts.length) { h += '<polyline points="' + penPts.map(function (p) { return p.join(','); }).join(' ') + '" fill="none" stroke="#8b5cf6" stroke-width="' + 1.5 * k + '" stroke-dasharray="' + 3 * k + '"/>'; penPts.forEach(function (p, i) { h += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + 4 * k + '" fill="' + (i ? '#fff' : '#8b5cf6') + '" stroke="#8b5cf6" stroke-width="' + k + '"/>'; }); }
      if (guides.length) guides.forEach(function (g) { h += g[0] === 'x' ? '<line x1="' + g[1] + '" x2="' + g[1] + '" y1="0" y2="' + doc.h + '" stroke="#f43f5e" stroke-width="' + k + '"/>' : '<line y1="' + g[1] + '" y2="' + g[1] + '" x1="0" x2="' + doc.w + '" stroke="#f43f5e" stroke-width="' + k + '"/>'; });
      ov.innerHTML = h;
    }
    // ---------- bảng thuộc tính
    function num(id, lbl, v, step) { return '<div class="row two mini"><span>' + lbl + '</span><input class="fld" type="number" step="' + (step || 1) + '" data-p="' + id + '" value="' + (Math.round(v * 100) / 100) + '"></div>'; }
    function props() {
      var list = S(), box = $('#eProps');
      if (!list.length) { box.innerHTML = '<h4>✨ Thuộc tính</h4><p class="help">Chọn một đối tượng để chỉnh. Dùng thanh công cụ bên trái để vẽ hình, chữ, chèn ảnh.</p>'; return; }
      var it = list[0], multi = list.length > 1, h = '<h4>✨ ' + (multi ? list.length + ' đối tượng' : ({ rect: 'Hình chữ nhật', ellipse: 'Elip', path: 'Đường / hình vẽ', text: 'Chữ', image: 'Ảnh' }[it.type])) + ' <button id="pDel">🗑</button></h4><div class="box">';
      if (!multi) {
        h += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 8px">' + num('x', 'X', it.x) + num('y', 'Y', it.y) + num('w', 'Rộng', it.w) + num('h', 'Cao', it.h) + num('rot', 'Xoay°', it.rot || 0) + (it.type === 'rect' || it.type === 'image' ? num('r', 'Bo góc', it.r || 0) : '') + '</div>';
        if (it.type === 'text') h += '<textarea class="fld" id="pText" rows="2" style="margin:6px 0">' + esc(it.text) + '</textarea><div class="row two"><span>Phông</span><select class="fld" data-p="ff">' + FONTS.map(function (f) { return '<option' + (f === it.ff ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select></div>' + num('fs', 'Cỡ chữ', it.fs) + '<div class="row two"><span>Kiểu</span><div class="btns"><button class="chip' + (it.fw >= 700 ? ' on' : '') + '" id="pB"><b>B</b></button><button class="chip' + (it.it ? ' on' : '') + '" id="pI"><i>I</i></button><button class="chip' + (it.align === 'left' || !it.align ? ' on' : '') + '" data-al="left">⯇</button><button class="chip' + (it.align === 'center' ? ' on' : '') + '" data-al="center">≡</button><button class="chip' + (it.align === 'right' ? ' on' : '') + '" data-al="right">⯈</button></div></div>' + num('ls', 'Giãn chữ', it.ls || 0) + num('lh', 'Giãn dòng', it.lh || 1.2, .1);
        if (it.type === 'path') h += '<div class="row two"><span>Đường</span><div class="btns"><label style="font-size:12px"><input type="checkbox" id="pSm"' + (it.smooth ? ' checked' : '') + '> Mềm</label><label style="font-size:12px"><input type="checkbox" id="pCl"' + (it.closed ? ' checked' : '') + '> Khép kín</label></div></div>';
        if (it.type === 'image') h += '<div class="row two"><span>Khớp ảnh</span><select class="fld" data-p="fit"><option value="xMidYMid slice"' + (it.fit !== 'none' && it.fit !== 'xMidYMid meet' ? ' selected' : '') + '>Lấp đầy (cắt)</option><option value="xMidYMid meet"' + (it.fit === 'xMidYMid meet' ? ' selected' : '') + '>Vừa khung</option><option value="none"' + (it.fit === 'none' ? ' selected' : '') + '>Kéo giãn</option></select></div>';
      }
      if (it.type !== 'image') h += '<div class="row two"><span>' + (it.type === 'text' ? 'Màu chữ' : 'Tô') + '</span><div style="display:flex;gap:6px;align-items:center"><input type="color" data-c="fill" value="' + (it.fill && it.fill !== 'none' ? it.fill : '#ffffff') + '"><label style="font-size:12px"><input type="checkbox" id="pNoF"' + (!it.fill || it.fill === 'none' ? ' checked' : '') + '> Không</label></div></div>';
      h += '<div class="row two"><span>Viền</span><div style="display:flex;gap:6px;align-items:center"><input type="color" data-c="stroke" value="' + (it.stroke && it.stroke !== 'none' ? it.stroke : '#000000') + '"><input class="fld" type="number" min="0" data-p="sw" value="' + (it.sw || 0) + '" style="width:60px"><label style="font-size:12px"><input type="checkbox" id="pDash"' + (it.dash ? ' checked' : '') + '> Nét đứt</label></div></div>';
      h += '<div class="row"><span>Độ mờ</span><input type="range" min="0" max="100" data-op value="' + Math.round((it.op == null ? 1 : it.op) * 100) + '"><output>' + Math.round((it.op == null ? 1 : it.op) * 100) + '</output></div>';
      h += '<div class="row two"><span>Hiệu ứng</span><label style="font-size:12px"><input type="checkbox" id="pSh"' + (it.sh ? ' checked' : '') + '> Đổ bóng</label></div></div>';
      h += '<h4>📐 Căn chỉnh ' + (multi ? '(theo nhóm)' : '(theo trang)') + '</h4><div class="btns" id="pAl" style="margin-bottom:10px"><button class="btn" data-a="l" title="Trái">⇤</button><button class="btn" data-a="c" title="Giữa ngang">↔</button><button class="btn" data-a="r" title="Phải">⇥</button><button class="btn" data-a="t" title="Trên">⤒</button><button class="btn" data-a="m" title="Giữa dọc">↕</button><button class="btn" data-a="b" title="Dưới">⤓</button>' + (list.length > 2 ? '<button class="btn" data-a="dh" title="Dàn đều ngang">⋯</button><button class="btn" data-a="dv" title="Dàn đều dọc">⋮</button>' : '') + '</div>';
      h += '<div class="btns" style="margin-bottom:12px"><button class="btn" id="pDup">⧉ Nhân đôi</button>' + (multi ? '<button class="btn" id="pGrp">🔗 Nhóm</button>' : '') + (it.gid ? '<button class="btn" id="pUng">⛓ Bỏ nhóm</button>' : '') + '<button class="btn" id="pFront">⤒ Lên trên cùng</button><button class="btn" id="pBack">⤓ Xuống dưới cùng</button></div>';
      box.innerHTML = h;
      var pushed = false; function once() { if (!pushed) { hist.push(); pushed = true; } }
      K.$$('[data-p]', box).forEach(function (el) {
        el.addEventListener('focus', function () { pushed = false; });
        el.addEventListener('change', function () { once(); var p = el.dataset.p, v = el.tagName === 'SELECT' ? el.value : +el.value; list.forEach(function (o) { if (p === 'fs' && o.type === 'text') { o.fs = Math.max(4, v); } else if (p === 'w' && o.type === 'text') { } else o[p] = v; }); render(); });
      });
      K.$$('[data-c]', box).forEach(function (el) { el.addEventListener('pointerdown', once); el.addEventListener('input', function () { once(); list.forEach(function (o) { o[el.dataset.c] = el.value; if (el.dataset.c === 'stroke' && !o.sw) o.sw = 2; if (el.dataset.c === 'fill' && o.type === 'path' && !o.closed && o.type !== 'text') { } }); renderQuick(); }); el.addEventListener('change', render); });
      var op = box.querySelector('[data-op]'); op.addEventListener('pointerdown', once); op.oninput = function () { once(); op.nextElementSibling.textContent = op.value; list.forEach(function (o) { o.op = op.value / 100; }); renderQuick(); };
      var tx = $('#pText'); if (tx) { tx.onfocus = function () { pushed = false; }; tx.oninput = function () { once(); it.text = tx.value; render(); tx.focus(); }; }
      var bind = function (id, fn) { var e = $('#' + id); if (e) e.onclick = function () { hist.push(); fn(e); render(); }; };
      bind('pB', function () { list.forEach(function (o) { o.fw = o.fw >= 700 ? 400 : 700; }); });
      bind('pI', function () { list.forEach(function (o) { o.it = !o.it; }); });
      K.$$('[data-al]', box).forEach(function (b) { b.onclick = function () { hist.push(); var w0 = it.w; it.align = b.dataset.al; render(); }; });
      var cb = function (id, fn) { var e = $('#' + id); if (e) e.onchange = function () { hist.push(); fn(e.checked); render(); }; };
      cb('pNoF', function (c) { list.forEach(function (o) { o.fill = c ? 'none' : (box.querySelector('[data-c=fill]').value); }); });
      cb('pDash', function (c) { list.forEach(function (o) { o.dash = c; if (c && !o.sw) o.sw = 2; }); });
      cb('pSh', function (c) { list.forEach(function (o) { o.sh = c; }); });
      cb('pSm', function (c) { it.smooth = c; }); cb('pCl', function (c) { it.closed = c; });
      bind('pDel', del); bind('pDup', dup); bind('pFront', function () { order(1e9); }); bind('pBack', function () { order(-1e9); });
      bind('pGrp', group); bind('pUng', ungroup);
      $('#pAl').onclick = function (e) { var b = e.target.closest('[data-a]'); if (!b) return; hist.push(); align(b.dataset.a); render(); };
    }
    function renderQuick() { root.innerHTML = doc.items.map(itemSvg).join(''); }
    function layers() {
      var h = doc.items.slice().reverse().map(function (it) { var ic = { rect: '▭', ellipse: '◯', path: '✒️', text: '🔤', image: '🖼️' }[it.type]; return '<div class="it' + (sel.indexOf(it.id) >= 0 ? ' cur' : '') + '" data-id="' + it.id + '">' + ic + '<span>' + esc(it.name || (it.type === 'text' ? String(it.text).slice(0, 24) : ic + ' ' + it.type)) + (it.gid ? ' 🔗' : '') + '</span><button data-v title="Ẩn/hiện">' + (it.hidden ? '🙈' : '👁') + '</button><button data-l title="Khoá">' + (it.locked ? '🔒' : '🔓') + '</button></div>'; }).join('');
      $('#eLayers').innerHTML = h || '<p class="help">Chưa có lớp nào.</p>';
    }
    $('#eLayers').addEventListener('click', function (e) { var r = e.target.closest('[data-id]'); if (!r) return; var it = byId(r.dataset.id); if (e.target.closest('[data-v]')) { hist.push(); it.hidden = !it.hidden; } else if (e.target.closest('[data-l]')) { hist.push(); it.locked = !it.locked; } else { if (e.shiftKey) { var i = sel.indexOf(it.id); i >= 0 ? sel.splice(i, 1) : sel.push(it.id); } else sel = [it.id]; } render(); });
    $('#eLayers').addEventListener('dblclick', function (e) { var r = e.target.closest('[data-id]'); if (!r) return; var it = byId(r.dataset.id), n = prompt('Tên lớp', it.name || ''); if (n != null) { it.name = n; render(); } });
    $('#lyUp').onclick = function () { hist.push(); order(1); render(); }; $('#lyDn').onclick = function () { hist.push(); order(-1); render(); };
    // ---------- thao tác
    function del() { doc.items = doc.items.filter(function (it) { return sel.indexOf(it.id) < 0 || it.locked; }); sel = []; }
    function dup() { var n = []; var gm = {}; S().forEach(function (it) { var c = JSON.parse(JSON.stringify(it)); c.id = K.uid(); c.x += 20; c.y += 20; if (c.gid) c.gid = gm[c.gid] || (gm[c.gid] = K.uid()); doc.items.push(c); n.push(c.id); }); sel = n; }
    function order(d) { var ids = sel.slice(); if (Math.abs(d) > 1) { var mv = doc.items.filter(function (it) { return ids.indexOf(it.id) >= 0; }), rest = doc.items.filter(function (it) { return ids.indexOf(it.id) < 0; }); doc.items = d > 0 ? rest.concat(mv) : mv.concat(rest); return; } var a = doc.items; if (d > 0) { for (var i = a.length - 2; i >= 0; i--) if (ids.indexOf(a[i].id) >= 0 && ids.indexOf(a[i + 1].id) < 0) { var t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } } else { for (i = 1; i < a.length; i++) if (ids.indexOf(a[i].id) >= 0 && ids.indexOf(a[i - 1].id) < 0) { t = a[i]; a[i] = a[i - 1]; a[i - 1] = t; } } }
    function group() { if (sel.length < 2) return; var g = K.uid(); S().forEach(function (it) { it.gid = g; }); }
    function ungroup() { S().forEach(function (it) { delete it.gid; }); }
    function align(a) { var list = S(), ref = list.length > 1 ? bbox(list) : { x: 0, y: 0, w: doc.w, h: doc.h };
      if (a === 'dh' || a === 'dv') { var k = a === 'dh' ? 'x' : 'y', s = a === 'dh' ? 'w' : 'h', srt = list.slice().sort(function (p, q) { return p[k] - q[k]; }), tot = srt.reduce(function (t, o) { return t + o[s]; }, 0), gap = (ref[s] - tot) / (srt.length - 1), pos = ref[k]; srt.forEach(function (o) { o[k] = pos; pos += o[s] + gap; }); return; }
      var grp = list.length > 1; (grp ? list : list).forEach(function (o) { if (a === 'l') o.x = ref.x; if (a === 'c') o.x = ref.x + (ref.w - o.w) / 2; if (a === 'r') o.x = ref.x + ref.w - o.w; if (a === 't') o.y = ref.y; if (a === 'm') o.y = ref.y + (ref.h - o.h) / 2; if (a === 'b') o.y = ref.y + ref.h - o.h; }); }
    function selectWithGroup(id, addTo) { var it = byId(id), ids = it.gid ? doc.items.filter(function (o) { return o.gid === it.gid; }).map(function (o) { return o.id; }) : [id]; if (addTo) { ids.forEach(function (i) { if (sel.indexOf(i) < 0) sel.push(i); }); } else sel = ids; }
    // ---------- chuột
    function pt(e) { var r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom]; }
    function hitTest(e) { var el = document.elementFromPoint(e.clientX, e.clientY); var n = el && el.closest && el.closest('[data-id]'); if (n && root.contains(n)) { var it = byId(n.getAttribute('data-id')); if (it && !it.locked) return it; } return null; }
    function handleAt(p) { var b = bbox(S()); if (!b) return null; var k = 7 / zoom; for (var i = 0; i < HS.length; i++) { var q = hpos(b, HS[i]); if (Math.abs(q[0] - p[0]) < k && Math.abs(q[1] - p[1]) < k) return HS[i]; } return null; }
    var drag = null, guides = [];
    function snap(v, targets, th) { var best = null; targets.forEach(function (t) { if (Math.abs(t - v) < th && (best == null || Math.abs(t - v) < Math.abs(best - v))) best = t; }); return best; }
    view.addEventListener('pointerdown', function (e) {
      if (e.target.closest('#eTxt')) return; finishText();
      var p = pt(e); view.setPointerCapture(e.pointerId);
      if (tool === 'hand' || space || e.button === 1) { drag = { pan: 1, sx: e.clientX, sy: e.clientY, l: view.scrollLeft, t: view.scrollTop }; return; }
      if (tool === 'select') {
        var h = handleAt(p);
        if (h) { hist.push(); drag = { rs: h, b0: bbox(S()), orig: JSON.parse(JSON.stringify(S())) }; return; }
        var it = hitTest(e);
        if (it) { if (e.shiftKey) { var i = sel.indexOf(it.id); if (i >= 0) sel.splice(i, 1); else selectWithGroup(it.id, true); } else if (sel.indexOf(it.id) < 0) selectWithGroup(it.id); hist.push(); drag = { mv: 1, p0: p, orig: JSON.parse(JSON.stringify(S())), moved: false }; render(); return; }
        if (!e.shiftKey) sel = []; marq = { x: p[0], y: p[1], x2: p[0], y2: p[1] }; drag = { marq: 1 }; render(); return;
      }
      if (tool === 'text') { hist.push(); var t = add({ type: 'text', x: p[0], y: p[1], w: 10, h: 10, text: 'Nhập chữ', fs: Math.round(Math.max(16, doc.w / 20)), ff: cfg.font || 'system-ui', fw: 700, fill: cfg.textColor || '#111111', align: 'left' }); render(); setTool('select'); editText(t, true); return; }
      if (tool === 'pen') { if (!penPts) penPts = []; penPts.push(p); overlay(); return; }
      if (tool === 'pencil') { drag = { pencil: [p] }; return; }
      if (tool === 'image') return;
      hist.push();
      var base = { x: p[0], y: p[1], w: 0, h: 0, fill: cfg.fill || '#8b5cf6', stroke: 'none', sw: 0, op: 1 };
      var it2;
      if (tool === 'rect') it2 = add(Object.assign(base, { type: 'rect', r: cfg.radius || 0 }));
      else if (tool === 'ellipse') it2 = add(Object.assign(base, { type: 'ellipse' }));
      else if (tool === 'line' || tool === 'arrow') it2 = add(Object.assign(base, { type: 'path', pts: [[0, 0], [1, 1]], fill: 'none', stroke: cfg.stroke || '#111111', sw: 4, arrow: tool === 'arrow', line: 1 }));
      else if (tool === 'star') it2 = add(Object.assign(base, { type: 'path', pts: polyPts(5, .45), closed: true, fill: '#facc15' }));
      else if (tool === 'polygon') it2 = add(Object.assign(base, { type: 'path', pts: polyPts(6), closed: true }));
      drag = { make: it2, p0: p };
    });
    view.addEventListener('pointermove', function (e) {
      var p = pt(e); $('#eXY').textContent = Math.round(p[0]) + ', ' + Math.round(p[1]);
      if (!drag) { if (tool === 'select') { var it = hitTest(e), id = it && it.id; if (id !== hover) { hover = id; overlay(); } view.style.cursor = handleAt(p) ? 'nwse-resize' : it ? 'move' : 'default'; } else if (tool === 'pen' && penPts && penPts.length) { overlay(); var lp = penPts[penPts.length - 1]; ov.insertAdjacentHTML('beforeend', '<line x1="' + lp[0] + '" y1="' + lp[1] + '" x2="' + p[0] + '" y2="' + p[1] + '" stroke="#8b5cf6" stroke-width="' + 1 / zoom + '"/>'); } return; }
      if (drag.pan) { view.scrollLeft = drag.l - (e.clientX - drag.sx); view.scrollTop = drag.t - (e.clientY - drag.sy); return; }
      if (drag.marq) { marq.x2 = p[0]; marq.y2 = p[1]; overlay(); return; }
      if (drag.pencil) { drag.pencil.push(p); ov.innerHTML = '<polyline points="' + drag.pencil.map(function (q) { return q.join(','); }).join(' ') + '" fill="none" stroke="' + (cfg.stroke || '#111') + '" stroke-width="3" stroke-linecap="round"/>'; return; }
      if (drag.make) { var it3 = drag.make, x0 = drag.p0[0], y0 = drag.p0[1], dx = p[0] - x0, dy = p[1] - y0;
        if (e.shiftKey && !it3.line) { var m = Math.max(Math.abs(dx), Math.abs(dy)); dx = Math.sign(dx || 1) * m; dy = Math.sign(dy || 1) * m; }
        if (it3.line) { it3.x = Math.min(x0, p[0]); it3.y = Math.min(y0, p[1]); it3.w = Math.max(1, Math.abs(dx)); it3.h = Math.max(1, Math.abs(dy)); it3.pts = [[dx < 0 ? 1 : 0, dy < 0 ? 1 : 0], [dx < 0 ? 0 : 1, dy < 0 ? 0 : 1]]; if (Math.abs(dy) < 1) { it3.pts = [[dx < 0 ? 1 : 0, 0], [dx < 0 ? 0 : 1, 0]]; } }
        else { it3.x = Math.min(x0, x0 + dx); it3.y = Math.min(y0, y0 + dy); it3.w = Math.abs(dx); it3.h = Math.abs(dy); }
        renderQuick(); overlay(); return; }
      if (drag.mv) { var ddx = p[0] - drag.p0[0], ddy = p[1] - drag.p0[1]; drag.moved = true;
        var b0 = bbox(drag.orig), th = 6 / zoom; guides = [];
        if (!e.altKey) { var xs = [0, doc.w / 2, doc.w], ys = [0, doc.h / 2, doc.h]; doc.items.forEach(function (o) { if (sel.indexOf(o.id) < 0 && !o.hidden) { xs.push(o.x, o.x + o.w / 2, o.x + o.w); ys.push(o.y, o.y + o.h / 2, o.y + o.h); } });
          var cx = [b0.x + ddx, b0.x + ddx + b0.w / 2, b0.x + ddx + b0.w], best = null; cx.forEach(function (c) { var s = snap(c, xs, th); if (s != null && (best == null || Math.abs(s - c) < Math.abs(best[0] - best[1]))) best = [s, c]; }); if (best) { ddx += best[0] - best[1]; guides.push(['x', best[0]]); }
          var cy = [b0.y + ddy, b0.y + ddy + b0.h / 2, b0.y + ddy + b0.h]; best = null; cy.forEach(function (c) { var s = snap(c, ys, th); if (s != null && (best == null || Math.abs(s - c) < Math.abs(best[0] - best[1]))) best = [s, c]; }); if (best) { ddy += best[0] - best[1]; guides.push(['y', best[0]]); } }
        S().forEach(function (o, i) { o.x = drag.orig[i].x + ddx; o.y = drag.orig[i].y + ddy; }); renderQuick(); overlay(); return; }
      if (drag.rs) { var b = drag.b0, h = drag.rs, nx = b.x, ny = b.y, nw = b.w, nh = b.h;
        if (/w/.test(h)) { nx = Math.min(p[0], b.x + b.w - 1); nw = b.x + b.w - nx; } if (/e/.test(h)) nw = Math.max(1, p[0] - b.x);
        if (/n/.test(h)) { ny = Math.min(p[1], b.y + b.h - 1); nh = b.y + b.h - ny; } if (/s/.test(h)) nh = Math.max(1, p[1] - b.y);
        if (e.shiftKey || drag.orig.some(function (o) { return o.type === 'text' || o.type === 'image' && !e.altKey && false; })) { var k = h.length === 2 ? Math.max(nw / b.w, nh / b.h) : /[ew]/.test(h) ? nw / b.w : nh / b.h; nw = b.w * k; nh = b.h * k; if (/w/.test(h)) nx = b.x + b.w - nw; if (/n/.test(h)) ny = b.y + b.h - nh; }
        var sx = nw / (b.w || 1), sy = nh / (b.h || 1);
        S().forEach(function (o, i) { var q = drag.orig[i]; o.x = nx + (q.x - b.x) * sx; o.y = ny + (q.y - b.y) * sy; o.w = Math.max(1, q.w * sx); o.h = Math.max(1, q.h * sy); if (o.type === 'text') o.fs = Math.max(4, Math.round(q.fs * Math.min(sx, sy) * 10) / 10); });
        renderQuick(); overlay(); }
    });
    view.addEventListener('pointerup', function (e) {
      if (!drag) return; var d = drag; drag = null; guides = [];
      if (d.marq) { var x1 = Math.min(marq.x, marq.x2), x2 = Math.max(marq.x, marq.x2), y1 = Math.min(marq.y, marq.y2), y2 = Math.max(marq.y, marq.y2); if (x2 - x1 > 2 || y2 - y1 > 2) doc.items.forEach(function (it) { if (!it.locked && !it.hidden && it.x >= x1 && it.y >= y1 && it.x + it.w <= x2 && it.y + it.h <= y2 && sel.indexOf(it.id) < 0) sel.push(it.id); }); marq = null; render(); return; }
      if (d.pencil) { if (d.pencil.length > 2) { hist.push(); addPath(simplify(d.pencil, 1.5 / zoom), false, true); } render(); return; }
      if (d.make) { var it = d.make; if (it.w < 3 && it.h < 3) { it.w = it.line ? 160 : 120; it.h = it.line ? 1 : 120; if (it.line) it.pts = [[0, 0], [1, 0]]; } setTool('select'); render(); return; }
      if (d.mv && !d.moved) { /* chỉ là bấm chọn */ }
      render();
    });
    view.addEventListener('dblclick', function (e) { if (tool === 'pen') { finishPen(); return; } var it = hitTest(e); if (it && it.type === 'text') editText(it); });
    view.addEventListener('wheel', function (e) { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * .002), e); }, { passive: false });
    function addPath(ptsAbs, closed, smooth, extra) {
      var xs = ptsAbs.map(function (p) { return p[0]; }), ys = ptsAbs.map(function (p) { return p[1]; }), x = Math.min.apply(null, xs), y = Math.min.apply(null, ys), w = Math.max(1, Math.max.apply(null, xs) - x), h = Math.max(1, Math.max.apply(null, ys) - y);
      return add(Object.assign({ type: 'path', x: x, y: y, w: w, h: h, pts: ptsAbs.map(function (p) { return [(p[0] - x) / w, (p[1] - y) / h]; }), closed: closed, smooth: smooth, fill: closed ? (cfg.fill || '#8b5cf6') : 'none', stroke: cfg.stroke || '#111111', sw: 3, op: 1 }, extra || {}));
    }
    function simplify(pts, eps) { if (pts.length < 3) return pts; var dmax = 0, idx = 0, a = pts[0], b = pts[pts.length - 1]; for (var i = 1; i < pts.length - 1; i++) { var p = pts[i], num = Math.abs((b[1] - a[1]) * p[0] - (b[0] - a[0]) * p[1] + b[0] * a[1] - b[1] * a[0]), den = Math.hypot(b[1] - a[1], b[0] - a[0]) || 1, dd = num / den; if (dd > dmax) { dmax = dd; idx = i; } } if (dmax > eps) { var l = simplify(pts.slice(0, idx + 1), eps), r = simplify(pts.slice(idx), eps); return l.slice(0, -1).concat(r); } return [a, b]; }
    function finishPen() { if (penPts && penPts.length > 1) { var closed = penPts.length > 2 && Math.hypot(penPts[0][0] - penPts[penPts.length - 1][0], penPts[0][1] - penPts[penPts.length - 1][1]) < 10 / zoom; if (closed) penPts.pop(); hist.push(); addPath(penPts, closed, true); } penPts = null; setTool('select'); render(); }
    // ---------- sửa chữ tại chỗ
    var editing = null;
    function editText(it, selAll) { editing = it; var ta = $('#eTxt'), r = svg.getBoundingClientRect(), sr = $('#eStage').getBoundingClientRect(); ta.hidden = false; ta.value = it.text; ta.style.left = (r.left - sr.left + it.x * zoom) + 'px'; ta.style.top = (r.top - sr.top + it.y * zoom) + 'px'; ta.style.width = Math.max(160, it.w * zoom + 30) + 'px'; ta.style.height = Math.max(40, it.h * zoom + 16) + 'px'; ta.style.font = (it.fw || 400) + ' ' + Math.max(12, it.fs * zoom) + 'px ' + (it.ff || 'system-ui'); ta.focus(); if (selAll) ta.select(); }
    function finishText() { if (!editing) return; var ta = $('#eTxt'); if (ta.value !== editing.text) { hist.push(); editing.text = ta.value || ' '; } ta.hidden = true; editing = null; render(); }
    $('#eTxt').addEventListener('keydown', function (e) { if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); finishText(); } e.stopPropagation(); });
    $('#eTxt').addEventListener('blur', finishText);
    // ---------- công cụ & thu phóng
    function setTool(t) { if (t === 'image') { pickImage(); return; } if (tool === 'pen' && t !== 'pen') finishPenSilent(); tool = t; K.$$('#eTools .tool').forEach(function (b) { b.classList.toggle('on', b.dataset.t === t); }); view.style.cursor = t === 'hand' ? 'grab' : t === 'select' ? 'default' : 'crosshair'; $('#eInfo').textContent = TOOLS[t] ? TOOLS[t][1] : ''; }
    function finishPenSilent() { if (penPts && penPts.length > 1) { hist.push(); addPath(penPts, false, true); render(); } penPts = null; }
    $('#eTools').onclick = function (e) { var b = e.target.closest('[data-t]'); if (b) setTool(b.dataset.t); };
    function pickImage() { K.pick('image/*', true).then(function (fs) { if (!fs.length) return; hist.push(); var q = Promise.resolve(), ids = []; fs.forEach(function (f, i) { q = q.then(function () { return insertImage(f, i * 30).then(function (it) { ids.push(it.id); }); }); }); q.then(function () { sel = ids; render(); }); }); }
    function insertImage(f, off) { return K.readURL(f).then(function (u) { return shrink(u); }).then(function (u) { return K.loadImg(u).then(function (im) { var s = Math.min(1, doc.w * .6 / im.naturalWidth, doc.h * .6 / im.naturalHeight); var w = im.naturalWidth * s, h = im.naturalHeight * s; return add({ type: 'image', src: u, x: (doc.w - w) / 2 + (off || 0), y: (doc.h - h) / 2 + (off || 0), w: w, h: h, op: 1, name: f.name }); }); }); }
    function shrink(u) { return K.loadImg(u).then(function (im) { var M = 2400, s = Math.min(1, M / Math.max(im.naturalWidth, im.naturalHeight)); if (s === 1 && u.length < 1.5e6) return u; var c = document.createElement('canvas'); c.width = im.naturalWidth * s; c.height = im.naturalHeight * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return /png/.test(u.slice(0, 30)) ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .88); }); }
    K.dropZone($('#eStage'), /image|svg|json/, function (fs) { hist.push(); var q = Promise.resolve(); fs.forEach(function (f, i) { q = q.then(function () { return /json$/i.test(f.name) ? openFile(f) : /svg/.test(f.type) ? importSvg(f) : insertImage(f, i * 30); }); }); q.then(render); });
    addEventListener('paste', function (e) { if (K.isTyping(e)) return; var it = [].slice.call(e.clipboardData.items || []).filter(function (i) { return /image/.test(i.type); })[0]; if (it) { hist.push(); insertImage(it.getAsFile()).then(render); } });
    function setZoom(z, e) { var r = view.getBoundingClientRect(), cx = e ? e.clientX - r.left : r.width / 2, cy = e ? e.clientY - r.top : r.height / 2, fx = (view.scrollLeft + cx) / pad.offsetWidth, fy = (view.scrollTop + cy) / pad.offsetHeight; zoom = Math.max(.05, Math.min(8, z)); layout(); overlay(); view.scrollLeft = fx * pad.offsetWidth - cx; view.scrollTop = fy * pad.offsetHeight - cy; }
    function fit() { var r = view.getBoundingClientRect(); zoom = Math.max(.05, Math.min(1.5, (r.width - 80) / doc.w, (r.height - 80) / doc.h)); layout(); overlay(); view.scrollLeft = (pad.offsetWidth - r.width) / 2; view.scrollTop = (pad.offsetHeight - r.height) / 2; }
    $('#zIn').onclick = function () { setZoom(zoom * 1.25); }; $('#zOut').onclick = function () { setZoom(zoom / 1.25); }; $('#zFit').onclick = fit; addEventListener('resize', function () { layout(); overlay(); });
    // ---------- trang
    function syncPage() { $('#pgW').value = doc.w; $('#pgH').value = doc.h; $('#pgB').value = doc.bg === 'none' ? '#ffffff' : doc.bg; $('#pgT').checked = doc.bg === 'none'; var i = cfg.presets.findIndex(function (p) { return p.w === doc.w && p.h === doc.h; }); $('#pgP').value = i >= 0 ? i : 'c'; }
    $('#pgP').onchange = function () { if (this.value === 'c') return; var p = cfg.presets[+this.value]; hist.push(); resizePage(p.w, p.h); };
    function resizePage(w, h) { var sx = w / doc.w, sy = h / doc.h, s = Math.min(sx, sy); if (doc.items.length && confirm('Co giãn các đối tượng theo khổ mới?')) doc.items.forEach(function (it) { var cx = (it.x + it.w / 2) * sx, cy = (it.y + it.h / 2) * sy; it.w *= s; it.h *= s; it.x = cx - it.w / 2; it.y = cy - it.h / 2; if (it.fs) it.fs = Math.round(it.fs * s); }); doc.w = w; doc.h = h; syncPage(); render(); fit(); }
    $('#pgW').onchange = $('#pgH').onchange = function () { var w = Math.max(16, Math.min(8000, +$('#pgW').value || doc.w)), h = Math.max(16, Math.min(8000, +$('#pgH').value || doc.h)); hist.push(); resizePage(w, h); };
    $('#pgB').oninput = function () { doc.bg = this.value; $('#pgT').checked = false; render(); }; $('#pgB').onpointerdown = function () { hist.push(); };
    $('#pgT').onchange = function () { hist.push(); doc.bg = this.checked ? 'none' : $('#pgB').value; render(); };
    // ---------- tệp
    function fname() { return (cfg.file || 'thiet-ke'); }
    function svgString(forExport) { var s = '<svg xmlns="' + NS + '" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + doc.w + '" height="' + doc.h + '" viewBox="0 0 ' + doc.w + ' ' + doc.h + '">' + svg.querySelector('defs').outerHTML + (doc.bg !== 'none' ? '<rect width="100%" height="100%" fill="' + doc.bg + '"/>' : '') + doc.items.map(itemSvg).join('').replace(/ data-id="[^"]*"/g, '') + '</svg>'; return s; }
    function raster(type, scale) { return new Promise(function (res, rej) { var im = new Image(), u = URL.createObjectURL(new Blob([svgString()], { type: 'image/svg+xml' })); im.onload = function () { var c = document.createElement('canvas'); c.width = Math.round(doc.w * scale); c.height = Math.round(doc.h * scale); var x = c.getContext('2d'); if (type === 'image/jpeg') { x.fillStyle = doc.bg === 'none' ? '#fff' : doc.bg; x.fillRect(0, 0, c.width, c.height); } x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c); }; im.onerror = function () { rej(new Error('Không dựng được ảnh')); }; im.src = u; }); }
    function askScale() { var s = prompt('Tỉ lệ xuất (1 = ' + doc.w + '×' + doc.h + ' px, 2 = gấp đôi…)', '2'); if (s == null) return null; s = parseFloat(s); return s > 0 && s <= 8 ? s : 1; }
    $('#ePng').onclick = function () { var s = askScale(); if (!s) return; raster('image/png', s).then(function (c) { K.dlCanvas(c, fname() + '.png', 'image/png'); K.toast('Đã xuất PNG ' + c.width + '×' + c.height); }).catch(function (e) { K.toast(e.message); }); };
    $('#eJpg').onclick = function () { var s = askScale(); if (!s) return; raster('image/jpeg', s).then(function (c) { K.dlCanvas(c, fname() + '.jpg', 'image/jpeg', .92); }); };
    $('#eSvg').onclick = function () { K.dl(svgString(), fname() + '.svg', 'image/svg+xml'); K.toast('Đã xuất SVG'); };
    $('#ePdf').onclick = function () { var w = open('', '_blank'); if (!w) return K.toast('Trình duyệt chặn cửa sổ mới — hãy cho phép popup'); w.document.write('<!DOCTYPE html><title>' + esc(fname()) + '</title><style>@page{size:' + doc.w + 'px ' + doc.h + 'px;margin:0}html,body{margin:0}svg{display:block;width:100vw;height:auto}</style>' + svgString()); w.document.close(); setTimeout(function () { w.focus(); w.print(); }, 400); };
    $('#eSave').onclick = function () { K.dl(JSON.stringify({ app: cfg.key, v: 1, doc: doc }), fname() + '.' + cfg.key + '.json', 'application/json'); K.toast('Đã lưu dự án — mở lại bằng 📂 Mở'); };
    function openFile(f) { if (/svg/.test(f.type) || /\.svg$/i.test(f.name)) return importSvg(f); return f.text().then(function (t) { var j = JSON.parse(t), d = j.doc || j; if (!d.items) throw 0; hist.push(); doc = d; sel = []; syncPage(); render(); fit(); }).catch(function () { K.toast('File không hợp lệ'); }); }
    function importSvg(f) { return f.text().then(function (t) { var d = new DOMParser().parseFromString(t, 'image/svg+xml'), s = d.documentElement, vb = (s.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number), w = vb[2] || parseFloat(s.getAttribute('width')) || 300, h = vb[3] || parseFloat(s.getAttribute('height')) || 300; var u = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(t))); var sc = Math.min(1, doc.w * .8 / w, doc.h * .8 / h); hist.push(); add({ type: 'image', src: u, x: (doc.w - w * sc) / 2, y: (doc.h - h * sc) / 2, w: w * sc, h: h * sc, fit: 'none', name: f.name, op: 1 }); render(); }); }
    $('#eOpen').onclick = function () { K.pick('.json,.svg,image/svg+xml').then(function (f) { if (f[0]) openFile(f[0]); }); };
    $('#eNew').onclick = function () { if (doc.items.length && !confirm('Tạo bản mới? Bản hiện tại sẽ bị thay (hãy lưu trước nếu cần).')) return; hist.push(); doc = { w: doc.w, h: doc.h, bg: cfg.bg || '#ffffff', items: [] }; sel = []; render(); };
    $('#eUndo').onclick = function () { hist.undo() && (syncPage(), render()); }; $('#eRedo').onclick = function () { hist.redo() && (syncPage(), render()); };
    K.sideToggle($('#eSide'), $('#eSideP'));
    // ---------- phím tắt
    addEventListener('keydown', function (e) {
      if (K.isTyping(e)) return; var c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (k === ' ') { space = true; view.style.cursor = 'grab'; e.preventDefault(); return; }
      if (c && k === 'z') { e.preventDefault(); e.shiftKey ? $('#eRedo').click() : $('#eUndo').click(); }
      else if (c && k === 'y') { e.preventDefault(); $('#eRedo').click(); }
      else if (c && k === 's') { e.preventDefault(); $('#eSave').click(); }
      else if (c && k === 'o') { e.preventDefault(); $('#eOpen').click(); }
      else if (c && k === 'a') { e.preventDefault(); sel = doc.items.filter(function (i) { return !i.locked && !i.hidden; }).map(function (i) { return i.id; }); render(); }
      else if (c && k === 'c') { clip = JSON.stringify(S()); }
      else if (c && k === 'x') { clip = JSON.stringify(S()); hist.push(); del(); render(); }
      else if (c && k === 'v' && clip) { e.preventDefault(); hist.push(); var gm = {}; sel = JSON.parse(clip).map(function (it) { it.id = K.uid(); it.x += 20; it.y += 20; if (it.gid) it.gid = gm[it.gid] || (gm[it.gid] = K.uid()); doc.items.push(it); return it.id; }); clip = JSON.stringify(S()); render(); }
      else if (c && k === 'd') { e.preventDefault(); hist.push(); dup(); render(); }
      else if (c && k === 'g') { e.preventDefault(); hist.push(); e.shiftKey ? ungroup() : group(); render(); }
      else if (c && (k === '=' || k === '+')) { e.preventDefault(); setZoom(zoom * 1.25); } else if (c && k === '-') { e.preventDefault(); setZoom(zoom / 1.25); } else if (c && k === '0') { e.preventDefault(); fit(); }
      else if ((k === 'delete' || k === 'backspace') && sel.length) { e.preventDefault(); hist.push(); del(); render(); }
      else if (k === 'enter' && tool === 'pen') finishPen();
      else if (k === 'enter' && sel.length === 1 && byId(sel[0]).type === 'text') { e.preventDefault(); editText(byId(sel[0])); }
      else if (k === 'escape') { if (penPts) { finishPen(); } else { sel = []; setTool('select'); render(); } }
      else if (/^arrow/.test(k) && sel.length) { e.preventDefault(); if (!e.repeat) hist.push(); var st = e.shiftKey ? 10 : 1; S().forEach(function (o) { if (k === 'arrowleft') o.x -= st; if (k === 'arrowright') o.x += st; if (k === 'arrowup') o.y -= st; if (k === 'arrowdown') o.y += st; }); render(); }
      else if (!c && !e.altKey) { for (var t in TOOLS) if (TOOLS[t][2] === k && tools.indexOf(t) >= 0) { setTool(t); break; } }
    });
    addEventListener('keyup', function (e) { if (e.key === ' ') { space = false; setTool(tool); } });
    // ---------- API cho từng ứng dụng
    var api = {
      doc: function () { return doc; }, setDoc: function (d) { hist.push(); doc = JSON.parse(JSON.stringify(d)); sel = []; syncPage(); render(); fit(); },
      add: function (items, center) { hist.push(); var gid = items.length > 1 ? K.uid() : null, b = bbox(items), dx = 0, dy = 0; if (center && b) { dx = (doc.w - b.w) / 2 - b.x; dy = (doc.h - b.h) / 2 - b.y; } sel = items.map(function (it) { it = JSON.parse(JSON.stringify(it)); it.x += dx; it.y += dy; if (gid) it.gid = gid; return add(it, true).id; }); render(); },
      selected: S, render: render, push: function () { hist.push(); }, addPath: addPath, polyPts: polyPts, fit: fit, toast: K.toast, svgString: svgString, raster: raster
    };
    if (cfg.panels) { $('#eExtra').innerHTML = cfg.panels(api); }
    syncPage(); render(); setTimeout(fit, 30);
    if (cfg.onReady) cfg.onReady(api);
    window.__ed = api;
    return api;
  }
})();
