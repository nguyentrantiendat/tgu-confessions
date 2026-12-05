/* MOCHI PLANET — hành tinh bánh mochi pastel cho TGU Confessions (WebGL / three.js).
   - Mỗi bé thú là một NÚT có id và việc cố định (đi tới một trang). Bố cục chỉ là dữ liệu vị trí:
     quỹ đạo quanh hành tinh, xếp hàng, ngồi thành ổ, hoặc tự do (kéo thả, lưu trong localStorage).
     Đổi bố cục thế nào thì bé vẫn làm đúng việc của mình.
   - Mềm như thạch: nảy lên khi chạm, thở nhẹ khi đứng yên. Mắt các bé dõi theo con trỏ.
   - Điều khiển bằng tay (MediaPipe, chỉ bật khi bấm nút, xử lý ngay trên máy): ngón trỏ để trỏ,
     chụm ngón cái + trỏ để bấm hoặc "bế" bé đi chỗ khác, vẫy tay thì các bé vẫy lại.
   - Máy yếu / không WebGL / chọn "2D nhẹ" → các bé bằng CSS, vẫn đủ chức năng. */
window.CFS_THEMES = window.CFS_THEMES || {};
window.CFS_THEMES['mochi-planet'] = {
  mount: function (ctx) { return ctx.page === 'home' ? moHome(ctx) : null; }
};

var MO_PETS = [
  { id: 'cfs', name: 'Gửi CFS', kind: 'cat', color: 0xffc3d8, go: '#gui-cfs' },
  { id: 'feed', name: 'Bảng tin', kind: 'bunny', color: 0xdacdff, go: '#feed' },
  { id: 'truong', name: 'Tin trường', kind: 'bear', color: 0xffd6b5, go: '/truong' },
  { id: 'diem', name: 'Tính điểm', kind: 'chick', color: 0xfff0a0, go: '/diem' },
  { id: 'cho', name: 'Chợ đồ cũ', kind: 'frog', color: 0xbff0d4, go: '/cho' },
  { id: 'shop', name: 'Tiệm tạp hoá', kind: 'hamster', color: 0xffe6c7, go: '/shop' },
  { id: 'vieclam', name: 'Việc làm', kind: 'dog', color: 0xcfe5ff, go: '/vieclam' },
  { id: 'giaidau', name: 'Giải đấu', kind: 'panda', color: 0xf7f4f1, go: '/giaidau' },
  { id: 'chat', name: 'TGU Chat', kind: 'seal', color: 0xf3d3ff, go: '/app/' }
];
var MO_LAYOUTS = [['scatter', 'Ngẫu nhiên'], ['orbit', 'Quỹ đạo'], ['line', 'Xếp hàng'], ['nest', 'Ổ mochi'], ['free', 'Tự do']];

function moGo(href) {
  if (href.charAt(0) === '#') { var t = document.querySelector(href); if (t) t.scrollIntoView({ behavior: 'smooth' }); return; }
  location.href = href;
}
function moGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
function moSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function moHex(n) { return '#' + n.toString(16).padStart(6, '0'); }
function moLiteReason() {
  if (moGet('mochi-lite', '0') === '1') return 'Đang dùng chế độ 2D nhẹ.';
  var c = navigator.connection; if (c && c.saveData) return 'Đang tiết kiệm dữ liệu nên dùng 2D nhẹ.';
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return 'Máy ít RAM nên dùng 2D nhẹ.';
  try { var cv = document.createElement('canvas'); if (!(window.WebGLRenderingContext && (cv.getContext('webgl2') || cv.getContext('webgl')))) return 'Trình duyệt không hỗ trợ WebGL nên dùng 2D nhẹ.'; } catch (e) { return 'Không bật được WebGL.'; }
  return '';
}

function moHome(ctx) {
  var main = document.getElementById('main') || document.querySelector('main'), hero = document.querySelector('.hero');
  if (!main || !hero) return null;
  var alive = true, cleanup = [];
  var layout = moGet('mochi-layout', 'scatter'); if (!MO_LAYOUTS.some(function (l) { return l[0] === layout; })) layout = 'scatter';
  /* Ngẫu nhiên: mỗi bé một chỗ trên mặt hành tinh (góc từ đỉnh th, góc quanh trục ph), cách nhau đủ xa; lưu lại để lần sau vẫn ở đó */
  var spots = null;
  function makeSpots() {
    var out = {}, used = [];
    MO_PETS.forEach(function (p) {
      var best = null, bestD = -1;
      for (var k = 0; k < 120; k++) {
        var th = 0.1 + Math.random() * 0.95, ph = (Math.random() - 0.5) * 2.1;
        var n = [Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph)], d = 9;
        used.forEach(function (u) { d = Math.min(d, Math.acos(Math.max(-1, Math.min(1, n[0] * u[0] + n[1] * u[1] + n[2] * u[2])))); });
        if (d > bestD) { bestD = d; best = { th: th, ph: ph, n: n }; }
        if (d > 0.42) break;
      }
      used.push(best.n); out[p.id] = [+best.th.toFixed(3), +best.ph.toFixed(3)];
    });
    moSet('mochi-scatter', JSON.stringify(out)); return out;
  }
  try { spots = JSON.parse(moGet('mochi-scatter', 'null')); } catch (e) { spots = null; }
  if (!spots || MO_PETS.some(function (p) { return !spots[p.id]; })) spots = makeSpots();

  var sec = document.createElement('section');
  sec.className = 'mo-hero'; sec.setAttribute('aria-label', 'Mochi Planet — các bé dẫn đường');
  sec.innerHTML =
    '<div class="mo-stage" id="moStage">' +
      '<div class="mo-hud"><small>TGU · MOCHI PLANET</small><h2>Hành tinh mochi</h2><p>Bấm vào một bé để đi tới nơi bé giữ. Kéo bé đi chỗ khác cũng được nè.</p></div>' +
      '<div class="mo-tags" id="moTags"></div><div class="mo-hand" id="moHand"></div>' +
      '<div class="mo-cam" id="moCam"><video playsinline muted></video><span>Camera chỉ xử lý trên máy bạn</span></div>' +
      '<div class="mo-toast" id="moToast" role="status"></div>' +
      '<div class="mo-load" id="moLoad"><i></i>Đang nặn bánh mochi…</div>' +
    '</div>' +
    '<div class="mo-bar"><div class="grp" role="group" aria-label="Bố cục"><b>Bố cục</b>' +
      MO_LAYOUTS.map(function (l) { return '<button type="button" data-layout="' + l[0] + '" aria-pressed="' + (layout === l[0]) + '">' + l[1] + '</button>'; }).join('') +
    '</div><div class="grp"><button type="button" id="moHandBtn" aria-pressed="false">✋ Điều khiển bằng tay</button><button type="button" id="moLiteBtn"></button></div>' +
    '<nav class="mo-pets" aria-label="Các bé">' + MO_PETS.map(function (p) { return '<button type="button" data-pet="' + p.id + '">' + p.name + '</button>'; }).join('') + '</nav></div>';
  main.insertBefore(sec, hero);
  var stage = sec.querySelector('#moStage'), tagsEl = sec.querySelector('#moTags'), handEl = sec.querySelector('#moHand'), camEl = sec.querySelector('#moCam'),
    toastEl = sec.querySelector('#moToast'), loadEl = sec.querySelector('#moLoad'), handBtn = sec.querySelector('#moHandBtn'), liteBtn = sec.querySelector('#moLiteBtn');
  var api = { setLayout: null, press: null, wave: null };
  var toastT = 0;
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 2200); }
  function setLayout(name) {
    layout = name; moSet('mochi-layout', name);
    sec.querySelectorAll('[data-layout]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.layout === name)); });
    if (api.setLayout) api.setLayout(name);
  }
  sec.querySelectorAll('[data-layout]').forEach(function (b) { b.onclick = function () {
    if (b.dataset.layout === 'scatter' && layout === 'scatter') { spots = makeSpots(); if (api.setLayout) api.setLayout('scatter'); toast('Các bé đã đổi chỗ ngẫu nhiên!'); return; }
    setLayout(b.dataset.layout); }; });
  sec.querySelectorAll('[data-pet]').forEach(function (b) { b.onclick = function () { if (api.press) api.press(b.dataset.pet); else moGo(MO_PETS.filter(function (p) { return p.id === b.dataset.pet; })[0].go); }; });

  var why = moLiteReason();
  liteBtn.textContent = why ? 'Bật 3D' : '2D nhẹ';
  liteBtn.onclick = function () { moSet('mochi-lite', why ? '0' : '1'); location.reload(); };
  if (why) { lite(why); return function () { alive = false; cleanup.forEach(function (f) { try { f(); } catch (e) {} }); sec.remove(); }; }

  /* ================= 2D nhẹ ================= */
  function lite(reason) {
    sec.classList.add('is-lite'); handBtn.hidden = true;
    stage.querySelectorAll('canvas, .mo-tags, .mo-hand, .mo-cam, .mo-load').forEach(function (n) { n.remove(); });
    sec.querySelector('.mo-hud p').textContent = reason + ' Bấm vào một bé để đi tới nơi bé giữ.';
    var box = document.createElement('div'); box.className = 'mo-lite'; stage.appendChild(box);
    box.innerHTML = MO_PETS.map(function (p) {
      return '<button type="button" class="mo-pet" data-id="' + p.id + '" style="--c:' + moHex(p.color) + '"><span class="bd"><i class="ea l"></i><i class="ea r"></i><i class="ey l"></i><i class="ey r"></i><i class="bl l"></i><i class="bl r"></i></span>' + p.name + '</button>';
    }).join('');
    var pets = [].slice.call(box.children), raf = 0, ang = 0, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    pets.forEach(function (el) { el.onclick = function () { el.classList.remove('squish'); void el.offsetWidth; el.classList.add('squish'); var p = MO_PETS.filter(function (q) { return q.id === el.dataset.id; })[0]; setTimeout(function () { moGo(p.go); }, 420); }; });
    api.press = function (id) { var el = box.querySelector('[data-id="' + id + '"]'); if (el) el.click(); };
    function place() {
      box.dataset.layout = layout === 'free' ? 'line' : layout === 'scatter' ? 'orbit' : layout;
      pets.forEach(function (el, i) {
        if (layout === 'orbit') { var a = i / pets.length * Math.PI * 2 + ang, rx = Math.min(330, box.clientWidth / 2 - 50); el.style.transform = 'translate(-50%,-50%) translate(' + Math.cos(a) * rx + 'px,' + Math.sin(a) * 140 + 'px)'; el.style.zIndex = Math.round(Math.sin(a) * 10 + 10); }
        else if (layout === 'scatter') { var sp = spots[el.dataset.id], w2 = box.clientWidth - 100; el.style.transform = 'translate(-50%,-50%) translate(' + (sp[1] / 1.2 * w2 / 2) + 'px,' + ((sp[0] - 0.5) * 300) + 'px)'; el.style.zIndex = ''; }
        else el.style.transform = el.style.zIndex = '';
      });
    }
    api.setLayout = function () { place(); };
    place();
    if (!reduce) { var tick = function () { if (!alive) return; if (layout === 'orbit') { ang += 0.002; place(); } raf = requestAnimationFrame(tick); }; tick(); }
    var onMove = function (e) {
      pets.forEach(function (el) { var r = el.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + 30), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 200) * 3;
        el.style.setProperty('--ex', (dx / d * k) + 'px'); el.style.setProperty('--ey', (dy / d * k) + 'px'); });
    };
    addEventListener('pointermove', onMove);
    cleanup.push(function () { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); });
  }

  /* ================= 3D ================= */
  var ESM = 'https://esm.sh/three@0.170.0';
  Promise.all([import(ESM), import(ESM + '/examples/jsm/controls/OrbitControls.js'),
    document.fonts && document.fonts.load ? document.fonts.load('800 20px "Nunito"').catch(function () {}) : null
  ]).then(function (m) { if (alive) build(m[0], m[1].OrbitControls); })
    .catch(function () { if (alive) lite('Không tải được thư viện 3D nên dùng 2D nhẹ.'); });

  function build(THREE, OrbitControls) {
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
    var night = (document.documentElement.getAttribute('data-theme') || document.documentElement.getAttribute('data-kvmode')) === 'dark';
    var disposables = [];
    function keep(x) { disposables.push(x); return x; }

    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = night ? 0.95 : 1.05;
    if (!mobile) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
    renderer.setClearColor(0x000000, 0);
    stage.insertBefore(renderer.domElement, stage.firstChild); renderer.domElement.setAttribute('aria-hidden', 'true');
    var el = renderer.domElement;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(40, 2, 0.1, 200);
    camera.position.set(0, 2.6, 11.5);
    var TARGET = new THREE.Vector3(0, 0.1, 0);

    scene.add(new THREE.HemisphereLight(night ? 0xc9b8ff : 0xffffff, night ? 0x6a4a7a : 0xffd6e6, night ? 0.9 : 1.15));
    var sun = new THREE.DirectionalLight(night ? 0xdcd0ff : 0xfff0e4, night ? 1.1 : 1.7); sun.position.set(5, 10, 7);
    if (!mobile) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); var sc = sun.shadow.camera; sc.left = sc.bottom = -8; sc.right = sc.top = 8; sc.near = 1; sc.far = 30; sun.shadow.bias = -0.0015; sun.shadow.radius = 4; }
    scene.add(sun);
    var rim = new THREE.DirectionalLight(night ? 0xff9cc6 : 0xffc6dd, 0.6); rim.position.set(-6, 3, -6); scene.add(rim);

    /* ---------- hành tinh mochi ---------- */
    var C = new THREE.Vector3(0, -4.7, 0), R = 4.3, UP = new THREE.Vector3(0, 1, 0);
    var planetTex = (function () {
      var c = document.createElement('canvas'); c.width = 1024; c.height = 512; var g = c.getContext('2d');
      g.fillStyle = night ? '#e9c3dc' : '#ffdbe6'; g.fillRect(0, 0, 1024, 512);
      for (var i = 0; i < 70; i++) { var x = Math.random() * 1024, y = 60 + Math.random() * 392, r = 20 + Math.random() * 70, gr = g.createRadialGradient(x, y, 0, x, y, r);
        var col = ['255,236,242', '255,205,222', '248,224,255', '255,240,226'][(Math.random() * 4) | 0]; gr.addColorStop(0, 'rgba(' + col + ',.55)'); gr.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
      for (var k = 0; k < 4000; k++) { g.fillStyle = 'rgba(255,255,255,' + (0.2 + Math.random() * 0.5) + ')'; g.fillRect(Math.random() * 1024, Math.random() * 512, 1.5, 1.5); }
      var t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
    })();
    var planet = new THREE.Group(); planet.position.copy(C); scene.add(planet);
    var ball = new THREE.Mesh(keep(new THREE.SphereGeometry(R, 96, 64)), keep(new THREE.MeshPhysicalMaterial({ map: planetTex, roughness: 0.75, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff), clearcoat: 0.15, clearcoatRoughness: 0.6 })));
    ball.receiveShadow = true; planet.add(ball);
    /* đồ trang trí cắm trên hành tinh: cây kẹo mút, nấm, bông hoa, viên kẹo */
    var soft = function (c, r) { return keep(new THREE.MeshPhysicalMaterial({ color: c, roughness: r == null ? 0.55 : r, sheen: 0.6, sheenColor: new THREE.Color(0xffffff), clearcoat: 0.3 })); };
    var G = { sph: keep(new THREE.SphereGeometry(1, 24, 16)), cyl: keep(new THREE.CylinderGeometry(1, 1, 1, 12)), cone: keep(new THREE.ConeGeometry(1, 1, 16)), tor: keep(new THREE.TorusGeometry(1, 0.35, 10, 24)) };
    function put(obj, n, lift) { obj.position.copy(n).multiplyScalar(R + (lift || 0)); obj.quaternion.setFromUnitVectors(UP, n); planet.add(obj); }
    function mesh(geo, mat, sx, sy, sz, x, y, z, parent) { var m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x || 0, y || 0, z || 0); m.castShadow = !mobile; (parent || null) && parent.add(m); return m; }
    var MAT = { trunk: soft(0xf6e3cf, 0.8), mint: soft(0xa8ecd0), pink: soft(0xffb3cc), lav: soft(0xcbb8ff), lemon: soft(0xfff1a6), cap: soft(0xff8fb1), dot: soft(0xffffff, 0.4), choco: soft(0x9b6a55, 0.6) };
    var crowns = [MAT.mint, MAT.pink, MAT.lav, MAT.lemon];
    for (var i = 0; i < (mobile ? 22 : 38); i++) {
      var th = 0.55 + Math.random() * 1.0, ph = Math.random() * Math.PI * 2, n = new THREE.Vector3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)), o = new THREE.Group(), r = Math.random();
      if (r < 0.45) { mesh(G.cyl, MAT.trunk, 0.06, 0.5, 0.06, 0, 0.25, 0, o); mesh(G.sph, crowns[i % 4], 0.3, 0.27, 0.3, 0, 0.62, 0, o); }
      else if (r < 0.7) { mesh(G.cyl, MAT.dot, 0.07, 0.22, 0.07, 0, 0.11, 0, o); var cap = mesh(G.sph, MAT.cap, 0.2, 0.13, 0.2, 0, 0.24, 0, o); for (var dd = 0; dd < 3; dd++) mesh(G.sph, MAT.dot, 0.035, 0.02, 0.035, Math.cos(dd * 2.1) * 0.12, 0.32, Math.sin(dd * 2.1) * 0.12, o); }
      else if (r < 0.88) { mesh(G.cyl, MAT.mint, 0.02, 0.3, 0.02, 0, 0.15, 0, o); for (var pe = 0; pe < 5; pe++) mesh(G.sph, crowns[(i + 1) % 4], 0.07, 0.04, 0.07, Math.cos(pe * 1.256) * 0.07, 0.32, Math.sin(pe * 1.256) * 0.07, o); mesh(G.sph, MAT.lemon, 0.05, 0.04, 0.05, 0, 0.33, 0, o); }
      else { var tr = mesh(G.tor, crowns[(i + 2) % 4], 0.12, 0.12, 0.12, 0, 0.06, 0, o); tr.rotation.x = Math.PI / 2; }
      o.rotation.y = Math.random() * 6; put(o, n, -0.02);
    }

    /* mây bông và bụi sao */
    var clouds = [], cloudMat = keep(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xffe6f0), transparent: true, opacity: night ? 0.55 : 0.92 }));
    for (var cI = 0; cI < 5; cI++) {
      var cg = new THREE.Group();
      for (var pf = 0; pf < 5; pf++) mesh(G.sph, cloudMat, 0.45 + Math.random() * 0.25, 0.32 + Math.random() * 0.15, 0.4, (pf - 2) * 0.42, Math.random() * 0.15, Math.random() * 0.2, cg);
      cg.userData = { a: cI / 5 * Math.PI * 2, r: 7 + Math.random() * 2, y: 2.2 + Math.random() * 2.2, v: 0.03 + Math.random() * 0.03 };
      scene.add(cg); clouds.push(cg);
    }
    var sp = [], sc2 = [], pal = [[1, .8, .9], [.85, .8, 1], [1, .95, .7], [.8, 1, .9]];
    for (var s = 0; s < (mobile ? 90 : 180); s++) { sp.push((Math.random() - 0.5) * 30, -2 + Math.random() * 12, -6 - Math.random() * 10); var pc = pal[s % 4]; sc2.push(pc[0], pc[1], pc[2]); }
    var sg = keep(new THREE.BufferGeometry()); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc2, 3));
    var dust = new THREE.Points(sg, keep(new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, opacity: 0.85 }))); scene.add(dust);

    /* ---------- các bé mochi ---------- */
    var BLACK = keep(new THREE.MeshPhysicalMaterial({ color: 0x24151f, roughness: 0.15, clearcoat: 1 })), WHITE = keep(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    var BLUSH = keep(new THREE.MeshBasicMaterial({ color: 0xff8fb2, transparent: true, opacity: 0.55, depthWrite: false }));
    var BEAK = soft(0xffb36b, 0.4), BLUSHG = keep(new THREE.CircleGeometry(1, 20)), MOUTH = keep(new THREE.TorusGeometry(0.045, 0.012, 6, 16, Math.PI));
    var pets = [], byId = {}, pickables = [];
    function makePet(p) {
      var root = new THREE.Group(), body = new THREE.Group(); root.add(body);
      var mat = keep(new THREE.MeshPhysicalMaterial({ color: p.color, roughness: 0.45, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xffffff), clearcoat: 0.45, clearcoatRoughness: 0.35 }));
      var accent = p.kind === 'panda' ? soft(0x2b2530, 0.5) : soft(new THREE.Color(p.color).offsetHSL(0, 0.05, -0.08).getHex());
      var blob = mesh(G.sph, mat, 0.55, 0.47, 0.5, 0, 0.47, 0, body); blob.receiveShadow = false;
      var face = new THREE.Group(); face.position.set(0, 0.5, 0.44); body.add(face);
      var eyes = new THREE.Group(); face.add(eyes);
      [-1, 1].forEach(function (sx) {
        var e = mesh(G.sph, BLACK, 0.065, 0.078, 0.04, sx * 0.17, 0.05, 0.02, eyes); e.castShadow = false;
        var hl = mesh(G.sph, WHITE, 0.02, 0.02, 0.01, sx * 0.17 + 0.02, 0.085, 0.06, eyes); hl.castShadow = false;
        var bl = new THREE.Mesh(BLUSHG, BLUSH); bl.scale.set(0.075, 0.045, 1); bl.position.set(sx * 0.3, -0.05, 0.0); bl.rotation.y = sx * 0.55; face.add(bl);
        if (p.kind === 'panda') { var patch = mesh(G.sph, accent, 0.1, 0.12, 0.03, sx * 0.17, 0.04, -0.005, face); patch.rotation.z = sx * -0.5; }
      });
      if (p.kind === 'chick') { var bk = mesh(G.cone, BEAK, 0.06, 0.09, 0.06, 0, -0.04, 0.06, face); bk.rotation.x = Math.PI / 2; }
      else { var mo = new THREE.Mesh(MOUTH, BLACK); mo.position.set(0, -0.06, 0.05); mo.rotation.z = Math.PI; face.add(mo); }
      /* tai / đặc điểm loài */
      var ears = new THREE.Group(); body.add(ears);
      [-1, 1].forEach(function (sx) {
        var e;
        if (p.kind === 'cat') { e = mesh(G.cone, mat, 0.14, 0.24, 0.12, sx * 0.3, 0.92, 0, ears); e.rotation.z = sx * -0.35; }
        else if (p.kind === 'bunny') { e = mesh(G.sph, mat, 0.09, 0.3, 0.07, sx * 0.17, 1.12, -0.02, ears); e.rotation.z = sx * -0.15; mesh(G.sph, soft(0xffb6cf), 0.05, 0.2, 0.03, sx * 0.17, 1.12, 0.04, ears).rotation.z = sx * -0.15; }
        else if (p.kind === 'bear' || p.kind === 'panda' || p.kind === 'hamster') { var rr = p.kind === 'hamster' ? 0.09 : 0.13; mesh(G.sph, p.kind === 'panda' ? accent : mat, rr, rr, rr * 0.7, sx * 0.33, 0.88, 0, ears); }
        else if (p.kind === 'dog') { e = mesh(G.sph, accent, 0.1, 0.22, 0.07, sx * 0.47, 0.62, 0, ears); e.rotation.z = sx * 0.35; }
        else if (p.kind === 'frog') { mesh(G.sph, mat, 0.15, 0.13, 0.13, sx * 0.2, 0.86, 0.12, ears); }
        else if (p.kind === 'seal') { mesh(G.sph, accent, 0.07, 0.05, 0.05, sx * 0.12, 0.38, 0.47, body); }
      });
      if (p.kind === 'chick') mesh(G.cone, mat, 0.05, 0.14, 0.05, 0, 0.97, 0, ears);
      if (p.kind === 'frog') eyes.position.set(0, 0.32, -0.27);
      if (p.kind === 'giaidau' || p.id === 'giaidau') { var cup = new THREE.Group(); mesh(G.cyl, soft(0xffd45a, 0.3), 0.09, 0.12, 0.09, 0, 0.06, 0, cup); mesh(G.cyl, soft(0xffd45a, 0.3), 0.03, 0.08, 0.03, 0, -0.04, 0, cup); cup.position.set(0, 1.0, 0); body.add(cup); }
      /* chân, tay (tay phải vẫy được) */
      var paws = [];
      [-1, 1].forEach(function (sx) { var pw = new THREE.Group(); pw.position.set(sx * 0.33, 0.25, 0.32); mesh(G.sph, mat, 0.1, 0.085, 0.09, 0, 0, 0, pw); body.add(pw); paws.push(pw); });
      [-1, 1].forEach(function (sx) { mesh(G.sph, mat, 0.12, 0.07, 0.12, sx * 0.2, 0.04, 0.15, body); });
      blob.userData.pet = p; pickables.push(blob);
      root.userData = { eyeBase: eyes.position.clone(), p: p, body: body, eyes: eyes, paws: paws, s: 0, v: 0, hop: 0, hopV: 0, wave: 0, grab: false, phase: Math.random() * 6, hover: 0, target: new THREE.Vector3(), mat: mat };
      scene.add(root); return root;
    }
    MO_PETS.forEach(function (p) { var o = makePet(p); pets.push(o); byId[p.id] = o; });

    /* ---------- bố cục = dữ liệu vị trí ---------- */
    var free = {}; try { free = JSON.parse(moGet('mochi-free', '{}')) || {}; } catch (e) { free = {}; }
    function onPlanet(th, ph, lift) { var n = new THREE.Vector3(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph)); return n.multiplyScalar(R + (lift || 0)).add(C); }
    var orbitA = 0;
    function targetFor(i, name) {
      var N = pets.length;
      if (name === 'line') { var k = (i - (N - 1) / 2) / ((N - 1) / 2), a = k * 0.95, al = 0.38; return new THREE.Vector3(Math.sin(a), Math.cos(a) * Math.cos(al), Math.cos(a) * Math.sin(al)).multiplyScalar(R - 0.05).add(C); }
      if (name === 'nest') {
        if (i < 6) return onPlanet(0.26, i / 6 * Math.PI * 2 + 0.25, -0.05);
        var a = (i - 6) / 3 * Math.PI * 2 + 0.6; return new THREE.Vector3(Math.cos(a) * 0.45, C.y + R + 0.72, Math.sin(a) * 0.45 + 0.1);
      }
      if (name === 'free') { var f = free[pets[i].userData.p.id]; if (f) return new THREE.Vector3(f[0], f[1], f[2]); return targetFor(i, 'nest'); }
      if (name === 'scatter') { var sp = spots[pets[i].userData.p.id]; return onPlanet(sp[0], sp[1], -0.05); }
      var ang = i / N * Math.PI * 2 + orbitA; return new THREE.Vector3(Math.sin(ang) * 5.3, -0.9 + Math.cos(ang) * -0.75, Math.cos(ang) * 3.4);
    }
    function saveFree() { free = {}; pets.forEach(function (o) { var q = o.position; free[o.userData.p.id] = [+q.x.toFixed(3), +q.y.toFixed(3), +q.z.toFixed(3)]; }); moSet('mochi-free', JSON.stringify(free)); }
    pets.forEach(function (o, i) { o.position.copy(targetFor(i, layout)); o.position.y += 3 + i * 0.3; o.userData.hopV = 0; });
    api.setLayout = function (name) { pets.forEach(function (o) { o.userData.v += 6; o.userData.hopV = 3.2; }); if (name === 'free') toast('Kéo thả từng bé để xếp chỗ, bố cục sẽ được lưu lại.'); };

    /* ---------- tương tác: trỏ, bấm, bế ---------- */
    var controls = new OrbitControls(camera, el); controls.target.copy(TARGET);
    controls.enableDamping = true; controls.enablePan = false; controls.enableZoom = false; controls.minDistance = 7; controls.maxDistance = 18;
    controls.minPolarAngle = 0.6; controls.maxPolarAngle = 1.55; controls.rotateSpeed = 0.6;
    el.addEventListener('pointerdown', function () { controls.enableZoom = true; }); el.addEventListener('pointerleave', function () { controls.enableZoom = false; });

    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), look = new THREE.Vector3(), hovered = null, drag = null, plane = new THREE.Plane(), hit = new THREE.Vector3();
    function setNdc(x, y) { var r = el.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); }
    function pickAt(x, y) { setNdc(x, y); var h = ray.intersectObjects(pickables, false); return h.length ? byId[h[0].object.userData.pet.id] : null; }
    function pointTo(x, y) {
      setNdc(x, y); look.copy(ray.origin).addScaledVector(ray.direction, camera.position.distanceTo(TARGET) * 0.8);
      if (drag) { if (ray.ray.intersectPlane(plane, hit)) { drag.o.position.lerp(hit.sub(drag.off), 0.6); if (drag.start.distanceTo(drag.o.position) > 0.15) drag.moved = true; } return; }
      var o = pickAt(x, y); if (o !== hovered) { hovered = o; if (o) o.userData.v += 2.5; } el.style.cursor = o ? 'grab' : 'default';
    }
    function down(x, y) {
      var o = pickAt(x, y); if (!o) return false;
      controls.enabled = false; plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), o.position);
      ray.ray.intersectPlane(plane, hit); drag = { o: o, off: hit.clone().sub(o.position), start: o.position.clone(), moved: false };
      o.userData.grab = true; o.userData.v -= 5; el.style.cursor = 'grabbing'; return true;
    }
    function up() {
      if (!drag) return; var d = drag; drag = null; controls.enabled = true; d.o.userData.grab = false; d.o.userData.v += 7;
      if (d.moved) { if (layout !== 'free') { setLayout('free'); } saveFree(); toast('Đã đặt ' + d.o.userData.p.name + ' ở chỗ mới.'); }
      else press(d.o.userData.p.id);
    }
    function press(id) {
      var o = byId[id]; if (!o) return; o.userData.v += 11; o.userData.hopV = 3.6; hearts(o.position);
      setTimeout(function () { moGo(o.userData.p.go); }, 480);
    }
    api.press = press;
    el.addEventListener('pointermove', function (e) { if (!handOn) pointTo(e.clientX, e.clientY); });
    el.addEventListener('pointerdown', function (e) { if (down(e.clientX, e.clientY)) { e.stopPropagation(); el.setPointerCapture(e.pointerId); } }, true);
    el.addEventListener('pointerup', function () { up(); });
    el.addEventListener('pointercancel', function () { up(); });

    /* tim bay lên khi chạm */
    var heartTex = (function () { var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'); g.fillStyle = '#ff6fa3';
      g.beginPath(); g.moveTo(32, 54); g.bezierCurveTo(4, 34, 8, 8, 32, 20); g.bezierCurveTo(56, 8, 60, 34, 32, 54); g.fill(); return keep(new THREE.CanvasTexture(c)); })();
    var floaters = [];
    function hearts(pos) { for (var i = 0; i < 5; i++) { var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex, transparent: true, depthWrite: false })); s.scale.setScalar(0.22 + Math.random() * 0.12); s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.9, 0.3)); s.userData = { vy: 1 + Math.random(), vx: (Math.random() - 0.5) * 0.6, life: 1 }; scene.add(s); floaters.push(s); } }

    /* nhãn tên (dùng được bằng bàn phím) */
    var tags = {};
    MO_PETS.forEach(function (p) { var b = document.createElement('button'); b.type = 'button'; b.className = 'mo-tag'; b.textContent = p.name; b.onclick = function () { press(p.id); }; tagsEl.appendChild(b); tags[p.id] = b; });

    /* ---------- điều khiển bằng tay (MediaPipe Hands) ---------- */
    var handOn = false, hand = null;
    handBtn.onclick = function () { if (handOn) stopHands(); else startHands(); };
    function startHands() {
      handBtn.textContent = '✋ Đang bật camera…'; handBtn.disabled = true;
      var V = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
      var video = camEl.querySelector('video');
      Promise.all([import(V + '/vision_bundle.mjs'), navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, facingMode: 'user' }, audio: false })])
        .then(function (r) {
          var vision = r[0], stream = r[1]; video.srcObject = stream; return video.play().then(function () {
            return vision.FilesetResolver.forVisionTasks(V + '/wasm').then(function (fs) {
              return vision.HandLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 1 });
            }).then(function (lm) { return { lm: lm, stream: stream }; });
          });
        })
        .then(function (h) {
          if (!alive) { h.stream.getTracks().forEach(function (t) { t.stop(); }); return; }
          hand = { lm: h.lm, stream: h.stream, video: video, last: -1, pinch: false, xs: [], waveAt: 0 };
          handOn = true; camEl.classList.add('on'); handEl.classList.add('on'); handBtn.disabled = false; handBtn.textContent = '✋ Tắt điều khiển tay'; handBtn.setAttribute('aria-pressed', 'true');
          toast('Ngón trỏ để trỏ · chụm 2 ngón để bấm/bế · vẫy tay để chào các bé');
        })
        .catch(function (err) {
          handBtn.disabled = false; handBtn.textContent = '✋ Điều khiển bằng tay';
          toast(err && err.name === 'NotAllowedError' ? 'Bạn chưa cho phép dùng camera.' : 'Không bật được điều khiển tay trên máy này.');
        });
    }
    function stopHands() {
      if (hand) { try { hand.stream.getTracks().forEach(function (t) { t.stop(); }); hand.lm.close(); } catch (e) {} }
      if (drag) up(); hand = null; handOn = false; camEl.classList.remove('on'); handEl.classList.remove('on');
      handBtn.textContent = '✋ Điều khiển bằng tay'; handBtn.setAttribute('aria-pressed', 'false');
    }
    cleanup.push(stopHands);
    function handFrame(now) {
      var v = hand.video; if (v.readyState < 2 || v.currentTime === hand.last) return; hand.last = v.currentTime;
      var res = hand.lm.detectForVideo(v, now), L = res && res.landmarks && res.landmarks[0];
      if (!L) { handEl.style.opacity = '.3'; if (hand.pinch) { hand.pinch = false; handEl.classList.remove('pinch'); up(); } return; }
      handEl.style.opacity = '1';
      var r = stage.getBoundingClientRect(), x = r.left + (1 - L[8].x) * r.width, y = r.top + L[8].y * r.height;
      handEl.style.left = (x - r.left) + 'px'; handEl.style.top = (y - r.top) + 'px';
      pointTo(x, y);
      var pd = Math.hypot(L[4].x - L[8].x, L[4].y - L[8].y), size = Math.hypot(L[0].x - L[9].x, L[0].y - L[9].y) || 0.2, pr = pd / size;
      if (!hand.pinch && pr < 0.28) { hand.pinch = true; handEl.classList.add('pinch'); down(x, y); }
      else if (hand.pinch && pr > 0.45) { hand.pinch = false; handEl.classList.remove('pinch'); up(); }
      /* vẫy tay: bàn tay mở, cổ tay đổi hướng qua lại nhiều lần trong ~1.2 giây */
      var open = [8, 12, 16, 20].every(function (tip) { return L[tip].y < L[tip - 2].y; });
      hand.xs.push([now, L[0].x]); while (hand.xs.length && now - hand.xs[0][0] > 1200) hand.xs.shift();
      if (open && !hand.pinch && now - hand.waveAt > 2200 && hand.xs.length > 8) {
        var turns = 0, dist = 0, prev = 0;
        for (var i = 1; i < hand.xs.length; i++) { var dx = hand.xs[i][1] - hand.xs[i - 1][1]; dist += Math.abs(dx); var sg = dx > 0.004 ? 1 : dx < -0.004 ? -1 : 0; if (sg && prev && sg !== prev) turns++; if (sg) prev = sg; }
        if (turns >= 3 && dist > 0.25) { hand.waveAt = now; waveBack(); }
      }
    }
    function waveBack() { pets.forEach(function (o, i) { o.userData.wave = 1.6 + i * 0.05; o.userData.hopV = 2.4; }); toast('Các bé vẫy lại bạn nè! 👋'); }
    api.wave = waveBack;

    /* ---------- vòng vẽ ---------- */
    function resize() { var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < 600 ? 55 : 40; camera.position.z = w < 600 ? 13 : 11.5; camera.updateProjectionMatrix(); }
    var ro = new ResizeObserver(resize); ro.observe(stage); resize();
    var visible = true, io = new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) loop(); }, { threshold: 0.01 }); io.observe(stage);
    var clock = new THREE.Clock(), raf = 0, v3 = new THREE.Vector3(), lt = new THREE.Vector3(), camFlat = new THREE.Vector3();
    function loop() {
      if (!alive || raf) return;
      raf = requestAnimationFrame(function (now) {
        raf = 0; if (!alive || !visible || document.hidden) return;
        var dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime, spd = reduce ? 0.3 : 1;
        if (hand) try { handFrame(performance.now()); } catch (e) {}
        controls.update();
        planet.rotation.y += dt * 0.04 * spd;
        if (layout === 'orbit') orbitA += dt * 0.12 * spd;
        clouds.forEach(function (c) { var u = c.userData; u.a += dt * u.v * spd; c.position.set(Math.sin(u.a) * u.r, u.y + Math.sin(t * 0.5 + u.a) * 0.15, Math.cos(u.a) * u.r * 0.6 - 3); });
        dust.rotation.y = Math.sin(t * 0.05) * 0.1;
        pets.forEach(function (o, i) {
          var u = o.userData;
          if (!u.grab) { u.target.copy(targetFor(i, layout)); o.position.lerp(u.target, 0.07); }
          /* lò xo thạch: co giãn giữ thể tích */
          var k = 170, c = 9; u.v += (-k * u.s - c * u.v) * dt; u.s += u.v * dt;
          var breathe = reduce ? 0 : Math.sin(t * 2.2 + u.phase) * 0.025, sq = u.s + breathe + (u.grab ? -0.12 : 0);
          u.body.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
          u.hopV -= 9.8 * dt; u.hop = Math.max(0, u.hop + u.hopV * dt); if (u.hop === 0 && u.hopV < 0) { if (u.hopV < -2) u.v += -u.hopV * 1.6; u.hopV = 0; }
          if (!reduce && Math.random() < dt * 0.08 && u.hop === 0 && !u.grab) u.hopV = 1.8;
          u.body.position.y = u.hop + (u.grab ? Math.sin(t * 9) * 0.03 : 0);
          /* quay mặt về phía camera, nghiêng theo mặt hành tinh */
          camFlat.set(camera.position.x, o.position.y, camera.position.z); o.lookAt(camFlat);
          if (u.grab) o.rotation.z = Math.sin(t * 6) * 0.15;
          /* mắt dõi theo con trỏ */
          lt.copy(look); o.worldToLocal(lt); lt.y -= 0.55; lt.normalize();
          u.eyes.position.x += (u.eyeBase.x + lt.x * 0.06 - u.eyes.position.x) * 0.2; u.eyes.position.y += (u.eyeBase.y + lt.y * 0.05 - u.eyes.position.y) * 0.2;
          /* vẫy tay */
          var paw = u.paws[1];
          if (u.wave > 0) { u.wave -= dt; paw.position.set(0.44, 0.62, 0.26); paw.rotation.z = Math.sin(t * 14) * 0.6; } else { paw.position.lerp(v3.set(0.33, 0.25, 0.32), 0.2); paw.rotation.z *= 0.8; }
          /* nhãn */
          var tag = tags[u.p.id]; v3.copy(o.position); v3.y -= 0.12; v3.project(camera);
          var behind = o.position.z < -1.2 && o.position.y < C.y + R + 0.4 && layout === 'orbit';
          tag.classList.toggle('dim', layout === 'nest' && hovered !== o);
          if (v3.z > 1 || behind) tag.style.opacity = '0'; else { tag.style.opacity = ''; tag.style.transform = 'translate(' + ((v3.x + 1) / 2 * stage.clientWidth) + 'px,' + ((1 - v3.y) / 2 * stage.clientHeight) + 'px) translate(-50%, 2px)'; }
        });
        for (var f = floaters.length - 1; f >= 0; f--) { var s = floaters[f], q = s.userData; q.life -= dt * 0.9; s.position.y += q.vy * dt; s.position.x += q.vx * dt; s.material.opacity = Math.max(0, q.life);
          if (q.life <= 0) { scene.remove(s); s.material.dispose(); floaters.splice(f, 1); } }
        renderer.render(scene, camera);
        if (loadEl) { loadEl.remove(); loadEl = null; sec.classList.add('is-ready'); }
        loop();
      });
    }
    loop();
    var onVis = function () { if (!document.hidden) { clock.getDelta(); loop(); } };
    document.addEventListener('visibilitychange', onVis);
    cleanup.push(function () {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); controls.dispose();
      floaters.forEach(function (s) { s.material.dispose(); });
      disposables.forEach(function (x) { try { x.dispose(); } catch (e) {} });
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {}
    });
  }

  return function unmount() { alive = false; cleanup.forEach(function (f) { try { f(); } catch (e) {} }); sec.remove(); };
}
