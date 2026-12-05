/* Tiện ích dùng chung cho các ứng dụng Craft trên web */
(function () {
  var K = window.K = {};
  K.$ = function (s, r) { return (r || document).querySelector(s); };
  K.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  K.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  K.toast = function (m) {
    var t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = m; t.classList.add('show'); clearTimeout(K.toast.k);
    K.toast.k = setTimeout(function () { t.classList.remove('show'); }, 2600);
  };
  K.dl = function (data, name, type) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  };
  K.dlCanvas = function (cv, name, type, q) {
    cv.toBlob(function (b) { K.dl(b, name); }, type || 'image/png', q || .92);
  };
  K.pick = function (accept, multiple) {
    return new Promise(function (res) {
      var i = document.createElement('input'); i.type = 'file'; i.accept = accept || ''; i.multiple = !!multiple;
      i.onchange = function () { res(Array.prototype.slice.call(i.files || [])); };
      i.click();
    });
  };
  K.readURL = function (f) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(f); }); };
  K.readText = function (f) { return f.text(); };
  K.loadImg = function (src) { return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej; im.src = src; }); };
  K.save = function (k, v) { try { localStorage.setItem('craft-' + k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  K.load = function (k, d) { try { var v = localStorage.getItem('craft-' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  K.dropZone = function (el, accept, cb) {
    ['dragenter', 'dragover'].forEach(function (ev) { el.addEventListener(ev, function (e) { e.preventDefault(); el.classList.add('drop'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { el.addEventListener(ev, function (e) { e.preventDefault(); el.classList.remove('drop'); }); });
    el.addEventListener('drop', function (e) {
      var fs = Array.prototype.slice.call(e.dataTransfer.files || []).filter(function (f) { return !accept || accept.test(f.type + ' ' + f.name); });
      if (fs.length) cb(fs);
    });
  };
  /* Nút ☰ hiện bảng bên phải trên điện thoại */
  K.sideToggle = function (btn, side) { btn.onclick = function () { side.classList.toggle('show'); }; };
  /* Lịch sử hoàn tác chung */
  K.History = function (get, set, max) {
    var st = [], rd = [];
    return {
      push: function () { st.push(JSON.stringify(get())); if (st.length > (max || 80)) st.shift(); rd.length = 0; },
      undo: function () { if (!st.length) return false; rd.push(JSON.stringify(get())); set(JSON.parse(st.pop())); return true; },
      redo: function () { if (!rd.length) return false; st.push(JSON.stringify(get())); set(JSON.parse(rd.pop())); return true; },
      clear: function () { st.length = 0; rd.length = 0; }
    };
  };
  K.isTyping = function (e) { var t = e.target; return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); };
  K.uid = function () { return Math.random().toString(36).slice(2, 9); };
  /* Ghi video từ canvas (WebM) */
  K.record = function (cv, ms, fps, step) {
    return new Promise(function (res, rej) {
      if (!cv.captureStream || !window.MediaRecorder) return rej(new Error('Trình duyệt chưa hỗ trợ xuất video'));
      var s = cv.captureStream(fps || 30), types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
      var type = types.filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0];
      var mr = new MediaRecorder(s, type ? { mimeType: type, videoBitsPerSecond: 8e6 } : undefined), ch = [];
      mr.ondataavailable = function (e) { if (e.data.size) ch.push(e.data); };
      mr.onstop = function () { res(new Blob(ch, { type: (type || 'video/webm').split(';')[0] })); };
      mr.start(); var t0 = performance.now();
      (function loop() { var t = performance.now() - t0; if (t >= ms) { mr.stop(); return; } step && step(t); requestAnimationFrame(loop); })();
    });
  };
  /* Thông tin bản tải về máy tính (macOS) */
  K.desktopNote = function (name, id) {
    return '<div class="box help">💻 Cần đầy đủ tính năng? Tải <b>' + K.esc(name) + '</b> cho macOS tại trang Công cụ — ' +
      '(bấm vào công cụ → chọn <b>Tải về máy tính</b>).</div>';
  };
})();
