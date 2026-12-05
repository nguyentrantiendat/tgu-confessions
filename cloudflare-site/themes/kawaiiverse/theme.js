/* KAWAIIVERSE 2.0 — Campus Universe 3D (three.js) cho trang chủ.
   - Chỉ nạp khi người dùng chọn giao diện này, chỉ dựng cảnh 3D ở trang chủ.
   - Mọi đảo/cổng dẫn tới trang THẬT của web; không có nút giả.
   - Không có WebGL / lỗi tải → hiện lưới liên kết nhẹ. Tạm dừng vẽ khi khuất màn hình hoặc tab ẩn.
   - Gỡ sạch (giải phóng GPU) khi đổi giao diện khác. */
window.CFS_THEMES = window.CFS_THEMES || {};
window.CFS_THEMES.kawaiiverse = {
  mount: function (ctx) {
    var offs = [kvShell(ctx)];
    if (ctx.page === 'home') offs.push(kvHome(ctx));
    if (ctx.page === 'giaidau') offs.push(kvArena(ctx));
    if (ctx.page === 'app') offs.push(kvChatMascot(ctx));
    return function () { offs.forEach(function (f) { try { f && f(); } catch (e) {} }); };
  }
};

function kvHome(ctx) {
    var hero = document.querySelector('.hero');
    if (!hero) return null;

    var ISLANDS = [
      { id: 'plaza', name: 'Central Plaza', vi: 'Quảng trường trung tâm', icon: '💌', color: 0xA78BFA, pos: [0, 0, 0], r: 2.6,
        desc: 'Confession & bảng tin của sinh viên TGU.',
        links: [['📝', 'Gửi confession', '#gui-cfs'], ['📰', 'Đọc bảng tin', '#feed'], ['📜', 'Nội quy', '#noi-quy']] },
      { id: 'know', name: 'Knowledge Island', vi: 'Đảo Tri thức', icon: '📚', color: 0x63D8FF, pos: [-7.2, 0.6, -2.5], r: 1.8,
        desc: 'Tin trường, công cụ học tập & Trợ lý TGU.',
        links: [['🏫', 'Thông tin trường', '/truong'], ['🎓', 'Tính điểm học phần', '/diem'], ['✨', 'Hỏi Trợ lý TGU', 'ai:']] },
      { id: 'market', name: 'Market Island', vi: 'Đảo Chợ', icon: '🛍️', color: 0xFFB4D2, pos: [6.8, 0.3, -3.2], r: 1.9,
        desc: 'Chợ đồ cũ, Tiệm tạp hoá & Việc làm.',
        links: [['♻️', 'Chợ đồ cũ', '/cho'], ['🏪', 'Tiệm tạp hoá', '/shop'], ['💼', 'Việc làm', '/vieclam']] },
      { id: 'game', name: 'Gaming Island', vi: 'Đảo Giải đấu', icon: '🏆', color: 0xFDE68A, pos: [-5.4, -0.2, 5.2], r: 1.6,
        desc: 'Esports & thể thao sinh viên.',
        links: [['🏆', 'Giải đấu', '/giaidau']] },
      { id: 'friend', name: 'Friendship Island', vi: 'Đảo Kết bạn', icon: '💬', color: 0xA9EBCB, pos: [5.6, -0.1, 5.0], r: 1.7,
        desc: 'TGU Chat: nhắn ẩn danh, nhóm & chat ngẫu nhiên.',
        links: [['💬', 'Mở TGU Chat', '/app/'], ['🎲', 'Chat ngẫu nhiên', '/app/']] }
    ];

    /* ---- khung HTML ---- */
    var sec = document.createElement('section');
    sec.className = 'kv-uni'; sec.setAttribute('aria-label', 'Campus Universe 3D');
    sec.innerHTML = '<div class="kv-uni-head"><div><small>KAWAIIVERSE · Campus Universe</small><h2>Your campus. Your world. Your universe.</h2>' +
      '<p>Kéo để xoay, cuộn / chụm 2 ngón để phóng to. Chạm vào một hòn đảo để đi tới.</p></div></div>' +
      '<div class="kv-stage" id="kvStage"><div class="kv-tip">🖱 Kéo để xoay · chạm đảo để mở</div>' +
      '<div class="kv-panel" id="kvPanel" role="dialog" aria-live="polite"></div></div>' +
      '<div class="kv-quick">' + ISLANDS.map(function (i) { return '<a href="#" data-go="' + i.id + '">' + i.icon + ' ' + i.vi + '</a>'; }).join('') + '</div>';
    hero.parentNode.insertBefore(sec, hero.nextSibling);
    var stage = sec.querySelector('#kvStage'), panel = sec.querySelector('#kvPanel');

    function go(href) {
      if (href === 'ai:') { var b = document.getElementById('tguai-btn'); if (b) b.click(); return; }
      if (href.charAt(0) === '#') { var t = document.querySelector(href); if (t) t.scrollIntoView({ behavior: 'smooth' }); return; }
      location.href = href;
    }
    function openPanel(isl) {
      panel.innerHTML = '<button class="x" aria-label="Đóng">✕</button><h3>' + isl.icon + ' ' + isl.vi + '</h3><p>' + isl.name + ' · ' + isl.desc + '</p>' +
        isl.links.map(function (l) { return '<a href="' + l[2] + '" data-href="' + l[2] + '"><span>' + l[0] + '</span>' + l[1] + '</a>'; }).join('');
      panel.classList.add('open');
      panel.querySelector('.x').onclick = function () { panel.classList.remove('open'); focusOn(null); };
      panel.querySelectorAll('a').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); go(a.dataset.href); }; });
    }
    function fallback() {
      stage.innerHTML = '<div class="kv-fallback">' + ISLANDS.map(function (i) {
        return i.links.map(function (l) { return '<a href="' + l[2] + '" data-href="' + l[2] + '">' + l[0] + '<br>' + l[1] + '</a>'; }).join('');
      }).join('') + '</div>';
      stage.querySelectorAll('a').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); go(a.dataset.href); }; });
    }

    var alive = true, cleanup = [], focusOn = function () {};
    sec.querySelectorAll('[data-go]').forEach(function (a) {
      a.onclick = function (e) { e.preventDefault(); var isl = ISLANDS.filter(function (i) { return i.id === a.dataset.go; })[0]; stage.scrollIntoView({ behavior: 'smooth', block: 'center' }); focusOn(isl); openPanel(isl); };
    });

    var hasGL = (function () { try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } })();
    if (!hasGL) { fallback(); return function () { alive = false; sec.remove(); }; }

    var ESM = 'https://esm.sh/three@0.170.0';
    Promise.all([
      import(ESM),
      import(ESM + '/examples/jsm/controls/OrbitControls.js'),
      import(ESM + '/examples/jsm/postprocessing/EffectComposer.js').catch(function () { return null; }),
      import(ESM + '/examples/jsm/postprocessing/RenderPass.js').catch(function () { return null; }),
      import(ESM + '/examples/jsm/postprocessing/UnrealBloomPass.js').catch(function () { return null; }),
      import(ESM + '/examples/jsm/postprocessing/OutputPass.js').catch(function () { return null; }),
      import('https://esm.sh/gsap@3.12.5').catch(function () { return null; })
    ]).then(function (mods) {
      if (!alive) return;
      var THREE = mods[0], OrbitControls = mods[1].OrbitControls, gsap = mods[6] && (mods[6].gsap || mods[6].default);
      var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      var mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
      var light = document.documentElement.getAttribute('data-theme') === 'light';

      var renderer = new THREE.WebGLRenderer({ antialias: !mobile, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = light ? 1.05 : 1.15;
      if (!mobile) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
      stage.insertBefore(renderer.domElement, stage.firstChild);
      var scene = new THREE.Scene();
      var disposables = [];
      scene.fog = new THREE.Fog(light ? 0xeef0ff : 0x121836, 18, 40);
      /* nền trời chuyển màu (vẽ trong cảnh để bloom không làm nền đen) */
      (function () { var c = document.createElement('canvas'); c.width = 2; c.height = 256; var x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
        if (light) { g.addColorStop(0, '#dcd6ff'); g.addColorStop(.55, '#cfeaff'); g.addColorStop(1, '#f7f8ff'); } else { g.addColorStop(0, '#0b1024'); g.addColorStop(.5, '#1d2352'); g.addColorStop(1, '#2b2a63'); }
        x.fillStyle = g; x.fillRect(0, 0, 2, 256); var tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; scene.background = tx; disposables.push(tx); })();
      var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      function M(o) { var m = new THREE.MeshStandardMaterial(Object.assign({ roughness: .55, metalness: .05 }, o)); disposables.push(m); return m; }
      function G(g) { disposables.push(g); return g; }
      function mesh(g, m, x, y, z) { var o = new THREE.Mesh(G(g), m); o.position.set(x || 0, y || 0, z || 0); if (m && m.visible !== false && !m.transparent) { o.castShadow = true; o.receiveShadow = true; } return o; }

      scene.add(new THREE.HemisphereLight(light ? 0xffffff : 0xc9d4ff, light ? 0xd9c8ff : 0x2a2350, light ? 1.25 : 1.05));
      var sun = new THREE.DirectionalLight(0xffffff, light ? 1.4 : 1.2); sun.position.set(6, 12, 8); scene.add(sun);
      if (!mobile) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); var sc = sun.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 40; sun.shadow.bias = -0.0005; sun.shadow.radius = 4; }
      var rim = new THREE.PointLight(0x63D8FF, 18, 30); rim.position.set(-8, 4, -6); scene.add(rim);

      /* nước phía dưới */
      var water = mesh(new THREE.CircleGeometry(30, 64), M({ color: light ? 0xbfe7ff : 0x1b2a5a, transparent: true, opacity: .55, roughness: .2, metalness: .3 }), 0, -3.2, 0);
      water.rotation.x = -Math.PI / 2; scene.add(water);

      /* đảo */
      var islandGroups = [], hitTargets = [];
      ISLANDS.forEach(function (isl, idx) {
        var g = new THREE.Group(); g.position.set(isl.pos[0], isl.pos[1], isl.pos[2]); g.userData.isl = isl; g.userData.baseY = isl.pos[1]; g.userData.phase = idx * 1.3;
        var rock = mesh(new THREE.ConeGeometry(isl.r, isl.r * 1.6, 7), M({ color: light ? 0xc7b9f5 : 0x5b4d9a, flatShading: true }), 0, -isl.r * 0.8, 0);
        rock.rotation.x = Math.PI; g.add(rock);
        g.add(mesh(new THREE.CylinderGeometry(isl.r, isl.r * 0.96, 0.35, 28), M({ color: 0xA9EBCB }), 0, 0.02, 0));
        g.add(mesh(new THREE.CylinderGeometry(isl.r * 0.55, isl.r * 0.55, 0.06, 28), M({ color: isl.color, emissive: isl.color, emissiveIntensity: .25 }), 0, 0.22, 0));
        /* đồ vật theo chủ đề */
        if (isl.id === 'plaza') {
          var hall = mesh(new THREE.BoxGeometry(2.0, 1.1, 1.1), M({ color: 0xF7F8FF }), 0, 0.8, -1.0); g.add(hall);
          g.add(mesh(new THREE.BoxGeometry(2.2, 0.16, 1.3), M({ color: 0x8b6cf6 }), 0, 1.42, -1.0));
          g.add(mesh(new THREE.BoxGeometry(0.5, 1.9, 0.5), M({ color: 0xF7F8FF }), 1.35, 1.15, -0.6));
          var heart = new THREE.Group();
          heart.add(mesh(new THREE.SphereGeometry(0.28, 20, 16), M({ color: 0xFF8FBF, emissive: 0xFF8FBF, emissiveIntensity: .35 }), -0.18, 0, 0));
          heart.add(mesh(new THREE.SphereGeometry(0.28, 20, 16), M({ color: 0xFF8FBF, emissive: 0xFF8FBF, emissiveIntensity: .35 }), 0.18, 0, 0));
          var tip = mesh(new THREE.ConeGeometry(0.4, 0.55, 20), M({ color: 0xFF8FBF, emissive: 0xFF8FBF, emissiveIntensity: .35 }), 0, -0.3, 0); tip.rotation.z = Math.PI; heart.add(tip);
          heart.position.set(0, 2.4, 0.2); heart.userData.spin = true; g.add(heart);
        } else if (isl.id === 'know') {
          [0xA78BFA, 0x63D8FF, 0xFFB4D2].forEach(function (c, k) { g.add(mesh(new THREE.BoxGeometry(0.9 - k * 0.1, 0.18, 0.62), M({ color: c }), -0.3, 0.35 + k * 0.19, 0.2)); });
          g.add(mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.6, 12), M({ color: 0xF7F8FF }), 0.6, 1.0, -0.3));
          g.add(mesh(new THREE.ConeGeometry(0.42, 0.55, 12), M({ color: 0x63D8FF }), 0.6, 2.05, -0.3));
        } else if (isl.id === 'market') {
          [[-0.7, 0xFFB4D2], [0, 0xA9EBCB], [0.7, 0x63D8FF]].forEach(function (s) {
            g.add(mesh(new THREE.BoxGeometry(0.5, 0.45, 0.5), M({ color: 0xF7F8FF }), s[0], 0.45, 0));
            var roof = mesh(new THREE.ConeGeometry(0.45, 0.35, 4), M({ color: s[1] }), s[0], 0.85, 0); roof.rotation.y = Math.PI / 4; g.add(roof);
          });
        } else if (isl.id === 'game') {
          g.add(mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.5, 16), M({ color: 0xFDE68A, metalness: .6, roughness: .3 }), 0, 0.5, 0));
          var cup = mesh(new THREE.SphereGeometry(0.42, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M({ color: 0xFDE68A, metalness: .7, roughness: .25, side: THREE.DoubleSide }), 0, 1.15, 0);
          cup.rotation.x = Math.PI; g.add(cup);
          g.add(mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 20), M({ color: 0xFDE68A, metalness: .7 }), 0.45, 1.0, 0));
          g.add(mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 20), M({ color: 0xFDE68A, metalness: .7 }), -0.45, 1.0, 0));
        } else if (isl.id === 'friend') {
          [[-0.5, 0.9, 0xF7F8FF], [0.45, 1.3, 0xA9EBCB]].forEach(function (b) {
            var bub = mesh(new THREE.SphereGeometry(0.38, 20, 14), M({ color: b[2], emissive: b[2], emissiveIntensity: .15 }), b[0], b[1], 0); bub.scale.set(1.3, 0.85, 0.6); g.add(bub);
          });
        }
        /* cổng (portal) phát sáng nhẹ */
        if (isl.id !== 'plaza') {
          var ring = mesh(new THREE.TorusGeometry(0.55, 0.07, 10, 40), new THREE.MeshBasicMaterial({ color: isl.color }), 0, 0.85, isl.r * 0.75);
          disposables.push(ring.material); ring.userData.portal = true; g.add(ring);
        }
        /* tinh thể */
        var crystal = mesh(new THREE.OctahedronGeometry(0.22), M({ color: isl.color, emissive: isl.color, emissiveIntensity: .6, flatShading: true }), isl.r * 0.7, 0.5, -isl.r * 0.4);
        crystal.userData.spin = true; g.add(crystal);
        /* vùng chạm (vô hình) */
        var hit = mesh(new THREE.SphereGeometry(isl.r * 1.05, 12, 8), new THREE.MeshBasicMaterial({ visible: false }), 0, 0.6, 0);
        disposables.push(hit.material); hit.userData.isl = isl; hitTargets.push(hit); g.add(hit);
        scene.add(g); islandGroups.push(g);
        /* nhãn HTML */
        var lb = document.createElement('button'); lb.type = 'button'; lb.className = 'kv-label'; lb.textContent = isl.icon + ' ' + isl.vi;
        lb.onclick = function () { focusOn(isl); openPanel(isl); };
        stage.appendChild(lb); g.userData.label = lb;
      });

      /* cầu nối đảo ↔ quảng trường */
      ISLANDS.slice(1).forEach(function (isl) {
        var a = new THREE.Vector3(0, 0.1, 0), b = new THREE.Vector3(isl.pos[0], isl.pos[1] + 0.1, isl.pos[2]);
        var curve = new THREE.QuadraticBezierCurve3(a, new THREE.Vector3(b.x / 2, 1.6, b.z / 2), b);
        var tube = mesh(new THREE.TubeGeometry(curve, 30, 0.035, 6), new THREE.MeshBasicMaterial({ color: isl.color, transparent: true, opacity: .55 }));
        disposables.push(tube.material); scene.add(tube);
      });

      /* mây */
      var clouds = [];
      for (var c = 0; c < 7; c++) {
        var cl = new THREE.Group(), cm = M({ color: 0xffffff, transparent: true, opacity: light ? .95 : .8, roughness: 1 });
        for (var p = 0; p < 4; p++) cl.add(mesh(new THREE.SphereGeometry(0.5 + Math.random() * 0.35, 14, 10), cm, p * 0.55 - 0.8, Math.random() * 0.25, Math.random() * 0.3));
        var ang = c / 7 * Math.PI * 2; cl.position.set(Math.cos(ang) * 12, 3 + Math.random() * 2.5, Math.sin(ang) * 12);
        cl.userData.ang = ang; cl.userData.spd = 0.02 + Math.random() * 0.02; scene.add(cl); clouds.push(cl);
      }
      /* hạt lấp lánh */
      var N = mobile ? 260 : 600, pos = new Float32Array(N * 3);
      for (var i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 40; pos[i * 3 + 1] = Math.random() * 14 - 2; pos[i * 3 + 2] = (Math.random() - .5) * 40; }
      var pg = G(new THREE.BufferGeometry()); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      var pm = new THREE.PointsMaterial({ color: light ? 0x8b6cf6 : 0xdfe8ff, size: 0.07, transparent: true, opacity: .8 }); disposables.push(pm);
      var stars = new THREE.Points(pg, pm); scene.add(stars);

      /* ---- 3 mascot gốc: KAI, MIMI, TGU-BOT ---- */
      var mascots = [];
      function eyes(grp, y, z, sx) {
        var em = M({ color: 0x11182D, roughness: .3 });
        grp.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), em, -sx, y, z)); grp.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), em, sx, y, z));
        var bm = M({ color: 0xFF8FBF, transparent: true, opacity: .7 });
        grp.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), bm, -sx - 0.1, y - 0.08, z - 0.02)); grp.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), bm, sx + 0.1, y - 0.08, z - 0.02));
      }
      function kai() { var g = new THREE.Group(); var body = mesh(new THREE.SphereGeometry(0.38, 24, 18), M({ color: 0xA78BFA }), 0, 0.38, 0); body.scale.y = 0.92; g.add(body);
        [-1, 1].forEach(function (s) { var ear = mesh(new THREE.ConeGeometry(0.11, 0.26, 12), M({ color: 0xA78BFA }), s * 0.2, 0.78, 0); ear.rotation.z = -s * 0.35; g.add(ear); });
        g.add(mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 20, Math.PI), M({ color: 0x63D8FF }), 0, 0.62, 0.05)); eyes(g, 0.44, 0.33, 0.12); return g; }
      function mimi() { var g = new THREE.Group(); g.add(mesh(new THREE.SphereGeometry(0.34, 24, 18), M({ color: 0xFFB4D2 }), 0, 0.34, 0));
        var bow = new THREE.Group(); bow.add(mesh(new THREE.ConeGeometry(0.1, 0.18, 10), M({ color: 0xFF6FA8 }), -0.1, 0, 0)); bow.add(mesh(new THREE.ConeGeometry(0.1, 0.18, 10), M({ color: 0xFF6FA8 }), 0.1, 0, 0));
        bow.children[0].rotation.z = Math.PI / 2; bow.children[1].rotation.z = -Math.PI / 2; bow.position.set(0.16, 0.66, 0); g.add(bow); eyes(g, 0.38, 0.3, 0.11); return g; }
      function bot() { var g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(0.62, 0.52, 0.5), M({ color: 0x63D8FF, roughness: .3, metalness: .2 }), 0, 0.36, 0));
        g.add(mesh(new THREE.BoxGeometry(0.46, 0.26, 0.04), M({ color: 0x11182D, roughness: .2 }), 0, 0.4, 0.26));
        var em = M({ color: 0xA9EBCB, emissive: 0xA9EBCB, emissiveIntensity: 1 });
        g.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), em, -0.1, 0.42, 0.29)); g.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), em, 0.1, 0.42, 0.29));
        g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 6), M({ color: 0xF7F8FF }), 0, 0.72, 0)); g.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), M({ color: 0xFFB4D2, emissive: 0xFFB4D2, emissiveIntensity: .8 }), 0, 0.84, 0)); return g; }
      [[kai(), 'KAI', 'Hướng dẫn viên: chạm đảo để đi tới!', -1.0, 1.0, 0x63D8FF], [mimi(), 'MIMI', 'Bạn đồng hành: qua Đảo Kết bạn để nhắn tin nha 💬', 0.1, 1.35, 0xFFB4D2], [bot(), 'TGU-BOT', 'Trợ lý học tập: hỏi mình ở nút ✨ nhé!', 1.1, 1.0, 0xA9EBCB]]
        .forEach(function (d, k) {
          var m = d[0]; m.position.set(d[3], 0.2, d[4]); m.userData = { name: d[1], say: d[2], base: 0.2, phase: k * 1.7, wave: 0 };
          var hit = mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ visible: false }), 0, 0.4, 0); disposables.push(hit.material); hit.userData.mascot = m; m.add(hit);
          islandGroups[0].add(m); mascots.push(m); hitTargets.push(hit);
        });
      var bubble = document.createElement('div'); bubble.className = 'kv-label'; bubble.style.pointerEvents = 'none'; bubble.style.opacity = '0'; stage.appendChild(bubble);
      var bubbleFor = null, bubbleT = 0;

      /* ---- camera: OrbitControls (quán tính, xoay, chụm/zoom) + GSAP chuyển cảnh ---- */
      var HOME = { cam: new THREE.Vector3(9, 9.5, mobile ? 18 : 15), tgt: new THREE.Vector3(0, 0.6, 0) };
      camera.position.copy(HOME.cam);
      var controls = new OrbitControls(camera, renderer.domElement);
      controls.target.copy(HOME.tgt); controls.enableDamping = true; controls.dampingFactor = 0.07;
      controls.minDistance = 5; controls.maxDistance = 30; controls.maxPolarAngle = 1.38; controls.minPolarAngle = 0.3;
      controls.enablePan = false; controls.rotateSpeed = 0.7; controls.zoomSpeed = 0.8;
      controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.45;
      controls.addEventListener('start', function () { controls.autoRotate = false; });
      function fly(pos, tgt, dur) {
        if (gsap && !reduce) {
          gsap.to(camera.position, { x: pos.x, y: pos.y, z: pos.z, duration: dur, ease: 'power3.inOut' });
          gsap.to(controls.target, { x: tgt.x, y: tgt.y, z: tgt.z, duration: dur, ease: 'power3.inOut' });
        } else { camera.position.copy(pos); controls.target.copy(tgt); }
      }
      focusOn = function (isl) {
        if (!isl) { fly(HOME.cam, HOME.tgt, 1.4); controls.autoRotate = !reduce; }
        else {
          var t = new THREE.Vector3(isl.pos[0], isl.pos[1] + 0.6, isl.pos[2]);
          var dir = new THREE.Vector3(isl.pos[0], 0, isl.pos[2]); if (dir.lengthSq() < 0.01) dir.set(0.5, 0, 1); dir.normalize();
          var d = isl.id === 'plaza' ? 7.5 : 6.2;
          fly(new THREE.Vector3(t.x + dir.x * d, t.y + d * 0.62, t.z + dir.z * d), t, 1.6); controls.autoRotate = false;
        }
        islandGroups.forEach(function (g) { g.userData.label.classList.toggle('on', !!isl && g.userData.isl.id === isl.id); });
      };
      var el = renderer.domElement, downX = 0, downY = 0;
      el.addEventListener('pointerdown', function (e) { downX = e.clientX; downY = e.clientY; });
      el.addEventListener('pointerup', function (e) { if (Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) < 6) pick(e); });
      el.addEventListener('pointermove', function (e) { if (!e.buttons) hover(e); });
      function placeCam() { controls.update(); }
      var onWheel = function () {};

      /* hậu kỳ: bloom nhẹ cho tinh thể / cổng / tim (chỉ máy đủ mạnh) */
      var composer = null;
      if (!mobile && !reduce && mods[2] && mods[3] && mods[4]) {
        try {
          composer = new mods[2].EffectComposer(renderer);
          composer.addPass(new mods[3].RenderPass(scene, camera));
          composer.addPass(new mods[4].UnrealBloomPass(new THREE.Vector2(512, 512), light ? 0.35 : 0.6, 0.5, 0.82));
          if (mods[5]) composer.addPass(new mods[5].OutputPass());
        } catch (e) { composer = null; }
      }
      var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hovered = null;
      function cast(e) { var r = el.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); var h = ray.intersectObjects(hitTargets, false); return h.length ? h[0].object : null; }
      function hover(e) { var o = cast(e); hovered = o && o.userData.isl ? o.userData.isl.id : null; el.style.cursor = o ? 'pointer' : 'grab'; }
      function pick(e) {
        var o = cast(e); if (!o) return;
        if (o.userData.mascot) { var m = o.userData.mascot; m.userData.wave = 1; bubbleFor = m; bubbleT = 3.2; bubble.textContent = m.userData.name + ': ' + m.userData.say; bubble.style.opacity = '1'; return; }
        focusOn(o.userData.isl); openPanel(o.userData.isl);
      }

      function resize() { var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); if (composer) composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
      var ro = new ResizeObserver(resize); ro.observe(stage); resize();
      var visible = true, io = new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) loop(); }, { threshold: 0.01 }); io.observe(stage);
      var v3 = new THREE.Vector3(), clock = new THREE.Clock(), raf = 0, slowFrames = 0, quality = 1;

      function loop() {
        if (!alive || raf) return;
        raf = requestAnimationFrame(function frame() {
          raf = 0;
          if (!alive || !visible || document.hidden) return;
          var dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
          /* tự hạ chất lượng nếu máy yếu (FPS thấp kéo dài) */
          if (dt > 0.045) { if (++slowFrames > 90 && quality > 0.6) { quality = 0.6; composer = null; renderer.shadowMap.enabled = false; renderer.setPixelRatio(Math.max(0.75, (devicePixelRatio || 1) * 0.6)); resize(); } } else slowFrames = Math.max(0, slowFrames - 1);
          controls.update();
          var spd = reduce ? 0.2 : 1;
          islandGroups.forEach(function (g) {
            g.position.y = g.userData.baseY + Math.sin(t * 0.8 * spd + g.userData.phase) * 0.15;
            g.children.forEach(function (o) { if (o.userData.spin) o.rotation.y += dt * 1.2 * spd; if (o.userData.portal) { o.rotation.z += dt * 0.8 * spd; o.scale.setScalar(1 + Math.sin(t * 2 * spd) * 0.06); } });
            var hov = hovered === g.userData.isl.id; g.scale.lerp(v3.setScalar(hov ? 1.05 : 1), 0.15);
            /* nhãn */
            v3.set(g.position.x, g.position.y + g.userData.isl.r * 0.9 + 1.2, g.position.z).project(camera);
            var lb = g.userData.label; if (v3.z > 1) lb.style.display = 'none'; else { lb.style.display = ''; lb.style.left = ((v3.x + 1) / 2 * stage.clientWidth) + 'px'; lb.style.top = ((1 - v3.y) / 2 * stage.clientHeight) + 'px'; }
          });
          mascots.forEach(function (m) {
            var u = m.userData; m.position.y = u.base + Math.abs(Math.sin(t * 2.2 * spd + u.phase)) * 0.12;
            m.rotation.y = Math.sin(t * 0.7 + u.phase) * 0.4;
            if (u.wave > 0) { u.wave -= dt * 0.9; m.rotation.y += (1 - u.wave) * Math.PI * 2; m.position.y += Math.sin((1 - u.wave) * Math.PI) * 0.5; }
          });
          if (bubbleFor) { bubbleT -= dt; m = bubbleFor; v3.setFromMatrixPosition(m.matrixWorld); v3.y += 1.2; v3.project(camera);
            bubble.style.left = ((v3.x + 1) / 2 * stage.clientWidth) + 'px'; bubble.style.top = ((1 - v3.y) / 2 * stage.clientHeight) + 'px'; if (bubbleT <= 0) { bubble.style.opacity = '0'; bubbleFor = null; } }
          clouds.forEach(function (cl) { cl.userData.ang += dt * cl.userData.spd * spd; cl.position.x = Math.cos(cl.userData.ang) * 12; cl.position.z = Math.sin(cl.userData.ang) * 12; });
          stars.rotation.y += dt * 0.01 * spd; water.material.opacity = 0.5 + Math.sin(t) * 0.05;
          if (composer) composer.render(); else renderer.render(scene, camera);
          loop();
        });
      }
      var m; placeCam(); renderer.render(scene, camera); loop();
      var onVis = function () { if (!document.hidden) { clock.getDelta(); loop(); } };
      document.addEventListener('visibilitychange', onVis);
      cleanup.push(function () {
        cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis);
        controls.dispose(); if (gsap) { gsap.killTweensOf(camera.position); gsap.killTweensOf(controls.target); }
        if (composer) try { composer.dispose(); } catch (e) {}
        disposables.forEach(function (d) { try { d.dispose(); } catch (e) {} });
        renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {}
      });
    }).catch(function () { if (alive) fallback(); });

    return function unmount() { alive = false; cleanup.forEach(function (f) { try { f(); } catch (e) {} }); sec.remove(); };
}

/* ================= KHUNG CHUNG CHO MỌI TRANG ================= */
function kvShell(ctx) {
  var root = document.documentElement, offs = [];
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* 1) Bộ chuyển màu: khối nền trắng/đen viết cứng trong trang cũ → kính mờ theo chế độ */
  var saved = new Map(), SKIP = /^(CANVAS|SVG|PATH|IMG|VIDEO|IFRAME|SCRIPT|STYLE|LINK|META|BR|HR|INPUT|TEXTAREA|SELECT|OPTION)$/;
  function rgb(c) { var m = c && c.match(/rgba?\(([^)]+)\)/); if (!m) return null; var p = m[1].split(/[ ,/]+/).filter(Boolean).map(parseFloat); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
  function lum(c) { return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255; }
  function setP(el, prop, val) { var k = saved.get(el) || {}; if (!(prop in k)) k[prop] = [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)]; saved.set(el, k); el.style.setProperty(prop, val, 'important'); }
  function adaptTree(base) {
    if (root.hasAttribute('data-theme') && ctx.page !== 'app') return; /* trang chủ & admin đã có bảng màu sáng/tối riêng */
    var dark = root.getAttribute('data-kvmode') !== 'light', list = base.querySelectorAll ? base.querySelectorAll('*') : [], n = 0;
    for (var i = 0; i < list.length && n < 6000; i++, n++) {
      var el = list[i]; if (SKIP.test(el.tagName) || el.closest('.kv-uni,.kv-arena,.kv-bnav,#cfsThemeP,#tguai')) continue;
      var cs = getComputedStyle(el), bg = rgb(cs.backgroundColor), fg = rgb(cs.color), changed = false;
      if (bg && bg.a > 0.55 && cs.backgroundImage === 'none') {
        var L = lum(bg);
        if (dark && L > 0.86) { setP(el, 'background-color', 'var(--kv-solid)'); changed = true; }
        else if (!dark && L < 0.16) { setP(el, 'background-color', 'var(--kv-solid)'); changed = true; }
        if (changed) { setP(el, 'border-color', 'var(--line)'); setP(el, 'color', 'var(--ink)'); el.classList.add('kvfx-card'); continue; }
      }
      if (fg && el.childNodes.length && cs.backgroundImage === 'none' && (!bg || bg.a < 0.2)) {
        var Lf = lum(fg);
        if (dark && Lf < 0.28) setP(el, 'color', 'var(--ink)');
        else if (!dark && Lf > 0.9) setP(el, 'color', 'var(--ink)');
      }
    }
  }
  function restoreAll() { saved.forEach(function (k, el) { Object.keys(k).forEach(function (p) { if (k[p][0]) el.style.setProperty(p, k[p][0], k[p][1]); else el.style.removeProperty(p); }); el.classList.remove('kvfx-card'); }); saved.clear(); }
  var pend = null, queue = [];
  var mo = new MutationObserver(function (ms) {
    ms.forEach(function (m) { if (m.type === 'attributes' && m.target === root) { restoreAll(); queue = [document.body]; } else m.addedNodes.forEach(function (nd) { if (nd.nodeType === 1) queue.push(nd); }); });
    clearTimeout(pend); pend = setTimeout(function () { var q = queue; queue = []; q.forEach(function (nd) { if (document.contains(nd)) { adaptTree(nd); if (nd !== document.body) adaptTree({ querySelectorAll: function () { return [nd]; } }); } }); }, 120);
  });
  function startAdapt() { adaptTree(document.body); mo.observe(document.body, { childList: true, subtree: true }); mo.observe(root, { attributes: true, attributeFilter: ['data-kvmode'] }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startAdapt); else setTimeout(startAdapt, 0);
  offs.push(function () { mo.disconnect(); clearTimeout(pend); restoreAll(); });

  /* 2) Thanh điều hướng dưới cho điện thoại (trang công khai) */
  if (['home', 'cho', 'diem', 'giaidau', 'shop', 'truong', 'vieclam'].indexOf(ctx.page) > -1 && window.top === window) {
    var nav = document.createElement('nav'); nav.className = 'kv-bnav'; nav.setAttribute('aria-label', 'Điều hướng nhanh');
    var items = [['home', '🏠', 'Trang chủ', '/'], ['cfs', '💌', 'Gửi CFS', '/#gui-cfs'], ['app', '💬', 'Chat', '/app/'], ['cho', '🛍️', 'Chợ', '/cho'], ['more', '✨', 'Tiện ích', '/?tienich=1']];
    nav.innerHTML = items.map(function (it) { return '<a href="' + it[3] + '" data-k="' + it[0] + '" class="' + (it[0] === ctx.page ? 'on' : '') + '"><span>' + it[1] + '</span>' + it[2] + '</a>'; }).join('');
    nav.querySelector('[data-k="more"]').onclick = function (e) { var b = document.getElementById('toolsOpen'); if (b) { e.preventDefault(); b.click(); } };
    nav.querySelector('[data-k="cfs"]').onclick = function (e) { var t = document.getElementById('gui-cfs'); if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth' }); } };
    document.body.appendChild(nav); document.body.classList.add('kv-has-bnav');
    if (ctx.page === 'home' && /tienich=1/.test(location.search)) setTimeout(function () { var b = document.getElementById('toolsOpen'); if (b) b.click(); }, 600);
    offs.push(function () { nav.remove(); document.body.classList.remove('kv-has-bnav'); });
  }

  /* 3) Chuyển trang mượt khi bấm liên kết nội bộ */
  function onLink(e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank' || a.hasAttribute('download')) return;
    var u; try { u = new URL(a.href, location.href); } catch (er) { return; }
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.hash) || a.getAttribute('href').charAt(0) === '#' || reduce) return;
    e.preventDefault(); root.classList.add('kv-leaving'); setTimeout(function () { location.href = u.href; }, 170);
  }
  addEventListener('pageshow', function () { root.classList.remove('kv-leaving'); });
  document.addEventListener('click', onLink); offs.push(function () { document.removeEventListener('click', onLink); root.classList.remove('kv-leaving'); });

  /* 4) Thẻ nghiêng 3D + nút "nam châm" (chỉ chuột, không giảm chuyển động) */
  if (fine && !reduce) {
    var SEL = '.card, .tool-card, .drw-item, .item, .product, .p-card, .job, .job-card, .news, .news-card, .post, .cfs-card, .t-card, .game, .listing';
    var cur = null;
    function mv(e) {
      var c = e.target.closest && e.target.closest(SEL);
      if (cur && cur !== c) { cur.style.transform = ''; cur = null; }
      if (c && c.offsetWidth < 700) { cur = c; c.classList.add('kv-tilt'); var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        c.style.transform = 'perspective(800px) rotateX(' + (-y * 5).toFixed(2) + 'deg) rotateY(' + (x * 6).toFixed(2) + 'deg) translateY(-2px)'; }
      var b = e.target.closest && e.target.closest('.btn-primary, .btn.primary, .kv-mag');
      if (b) { var rb = b.getBoundingClientRect(); b.style.translate = ((e.clientX - rb.left - rb.width / 2) * 0.12).toFixed(1) + 'px ' + ((e.clientY - rb.top - rb.height / 2) * 0.18).toFixed(1) + 'px'; b._kvm = 1; }
    }
    function out(e) { var b = e.target.closest && e.target.closest('.btn-primary, .btn.primary, .kv-mag'); if (b && b._kvm && !b.contains(e.relatedTarget)) b.style.translate = ''; }
    document.addEventListener('pointermove', mv, { passive: true }); document.addEventListener('pointerout', out, { passive: true });
    offs.push(function () { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerout', out); document.querySelectorAll('.kv-tilt').forEach(function (c) { c.style.transform = ''; c.classList.remove('kv-tilt'); }); });
  }
  return function () { offs.forEach(function (f) { try { f(); } catch (e) {} }); };
}

/* ================= TGU CHAT: mascot MIMI ở màn chào ================= */
function kvChatMascot() {
  var w = document.querySelector('#welcome > div'); if (!w) return null;
  var m = document.createElement('div'); m.className = 'kv-mascot'; m.setAttribute('aria-hidden', 'true');
  m.innerHTML = '<div class="b"></div><span class="e l"></span><span class="e r"></span><span class="c l"></span><span class="c r"></span><span class="bow">🎀</span>';
  var icon = w.firstElementChild; if (icon) icon.style.display = 'none';
  w.insertBefore(m, w.firstChild);
  return function () { m.remove(); if (icon) icon.style.display = ''; };
}

/* ================= GIẢI ĐẤU: đấu trường 3D nhỏ ================= */
function kvArena() {
  var host = document.querySelector('section.hero') || [].filter.call(document.querySelectorAll('header'), function (h) { return !h.closest('#fgate'); })[0]; if (!host) return null;
  var box = document.createElement('div'); box.className = 'kv-arena'; box.innerHTML = '<b>🏆 KAWAIIVERSE Arena</b>';
  host.insertAdjacentElement(host.matches('section.hero') ? 'beforebegin' : 'afterend', box);
  var alive = true, stop = null;
  var gl = (function () { try { return !!document.createElement('canvas').getContext('webgl'); } catch (e) { return false; } })();
  if (gl) import('https://esm.sh/three@0.170.0').then(function (T) {
    if (!alive) return;
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var r = new T.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); r.toneMapping = T.ACESFilmicToneMapping;
    box.insertBefore(r.domElement, box.firstChild);
    var s = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .1, 100); cam.position.set(0, 3.2, 8); cam.lookAt(0, 0.8, 0);
    s.add(new T.HemisphereLight(0xc9d4ff, 0x2a2350, 1.1)); var dl = new T.DirectionalLight(0xffffff, 1.3); dl.position.set(3, 6, 4); s.add(dl);
    var ds = [];
    function add(g, m, x, y, z) { ds.push(g, m); var o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); s.add(o); return o; }
    add(new T.CylinderGeometry(3.2, 3.4, 0.3, 48), new T.MeshStandardMaterial({ color: 0x2a3168, metalness: .3, roughness: .4 }), 0, -0.15, 0);
    var ring = add(new T.TorusGeometry(3.3, 0.06, 10, 80), new T.MeshBasicMaterial({ color: 0x63D8FF }), 0, 0.02, 0); ring.rotation.x = Math.PI / 2;
    var ring2 = add(new T.TorusGeometry(2.4, 0.04, 10, 80), new T.MeshBasicMaterial({ color: 0xFFB4D2 }), 0, 0.03, 0); ring2.rotation.x = Math.PI / 2;
    var gold = new T.MeshStandardMaterial({ color: 0xFDE68A, metalness: .8, roughness: .25 }); ds.push(gold);
    var cup = new T.Group(); s.add(cup);
    [[new T.CylinderGeometry(0.5, 0.6, 0.25, 24), 0.12], [new T.CylinderGeometry(0.12, 0.2, 0.7, 16), 0.6], [new T.SphereGeometry(0.65, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), 1.5]].forEach(function (p, i) {
      ds.push(p[0]); var o = new T.Mesh(p[0], gold); o.position.y = p[1]; if (i === 2) o.rotation.x = Math.PI; cup.add(o); });
    [-1, 1].forEach(function (k) { var g = new T.TorusGeometry(0.3, 0.06, 8, 20); ds.push(g); var o = new T.Mesh(g, gold); o.position.set(k * 0.68, 1.3, 0); o.rotation.y = Math.PI / 2; cup.add(o); });
    var cols = [0xA78BFA, 0x63D8FF, 0xFFB4D2, 0xA9EBCB], orbs = [];
    for (var i = 0; i < 8; i++) { var o = add(new T.IcosahedronGeometry(0.16, 0), new T.MeshStandardMaterial({ color: cols[i % 4], emissive: cols[i % 4], emissiveIntensity: .7, flatShading: true })); o.userData.a = i / 8 * Math.PI * 2; orbs.push(o); }
    function size() { var w = box.clientWidth, h = box.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    var ro = new ResizeObserver(size); ro.observe(box); size();
    var vis = true, io = new IntersectionObserver(function (e) { vis = e[0].isIntersecting; if (vis) tick(); }); io.observe(box);
    var mx = 0; box.addEventListener('pointermove', function (e) { var b = box.getBoundingClientRect(); mx = (e.clientX - b.left) / b.width - .5; });
    var raf = 0, clk = new T.Clock();
    function tick() { if (raf || !alive) return; raf = requestAnimationFrame(function () { raf = 0; if (!alive || !vis || document.hidden) return;
      var t = clk.getElapsedTime(), sp = reduce ? .2 : 1; cup.rotation.y = t * 0.6 * sp; cup.position.y = Math.sin(t * 1.4 * sp) * 0.08;
      orbs.forEach(function (o) { var a = o.userData.a + t * 0.5 * sp; o.position.set(Math.cos(a) * 2.4, 0.8 + Math.sin(a * 2) * 0.3, Math.sin(a) * 2.4); o.rotation.x += 0.02 * sp; });
      cam.position.x += (mx * 3 - cam.position.x) * 0.05; cam.lookAt(0, 0.8, 0); r.render(s, cam); tick(); }); }
    tick();
    stop = function () { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); ds.forEach(function (d) { try { d.dispose(); } catch (e) {} }); r.dispose(); };
  }).catch(function () {});
  return function () { alive = false; if (stop) stop(); box.remove(); };
}
