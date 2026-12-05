/* Tải ảnh (data URL đã nén) lên kho ảnh Cloudflare của web, trả về link https.
   Dùng cho Chợ đồ cũ, Việc làm… thay cho Google Drive (Drive cũ đã đầy). Link sẵn có thì giữ nguyên. */
(function () {
  function toBlob(d) {
    var m = String(d).match(/^data:([^;]+);base64,(.*)$/); if (!m) return null;
    var b = atob(m[2]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return new Blob([u], { type: m[1] });
  }
  function up(d) {
    if (/^https:\/\//.test(d || '')) return Promise.resolve(d);
    var blob = toBlob(d); if (!blob) return Promise.reject(new Error('Ảnh không hợp lệ.'));
    return fetch('/api/cfs/anh', { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob, credentials: 'omit' })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Máy chủ ảnh không phản hồi (HTTP ' + r.status + ')' }; }); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'Không tải được ảnh'); return j.url; });
  }
  function upAll(list) { // tuần tự để không dồn tải
    var out = []; return (list || []).reduce(function (p, d) { return p.then(function () { return up(d).then(function (u) { out.push(u); }); }); }, Promise.resolve()).then(function () { return out; });
  }
  // ảnh hợp lệ để hiển thị: Google Drive cũ hoặc kho ảnh Cloudflare của web
  function ok(u) { return /^https:\/\/lh3\.googleusercontent\.com\/d\/[\w-]+=w\d+$/.test(u || '') || /^https:\/\/tgu-confessions\.pages\.dev\/api\/cfs\/anh\/[A-Za-z0-9_-]{16,40}$/.test(u || ''); }
  window.TGUAnh = { up: up, upAll: upAll, ok: ok };
})();
