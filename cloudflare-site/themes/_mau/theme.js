/* MẪU JS cho giao diện — dùng để thêm hiệu ứng, nền 3D (three.js, CSS 3D…).
   Hàm được gọi khi người dùng chọn giao diện; trả về hàm dọn dẹp để gỡ khi đổi giao diện khác. */
window.CFS_THEMES = window.CFS_THEMES || {};
window.CFS_THEMES['_mau'] = {
  mount: function (ctx) {
    // ctx.page: tên trang; ctx.loadScript(url): nạp thư viện ngoài (VD three.js) → Promise
    // Ví dụ nền 3D: ctx.loadScript('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.min.js').then(function(){ ... });
    var el = document.createElement('div'); el.id = 'skin-mau-layer'; document.body.appendChild(el);
    return function unmount() { el.remove(); };
  }
};
