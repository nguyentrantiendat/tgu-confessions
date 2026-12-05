# Giao diện (themes) của TGU Confessions

- `registry.json` — danh sách giao diện hiện trong nút 🎨. `default` là giao diện mặc định cho người chưa chọn.
- `default/` — giao diện gốc (không nạp gì thêm).
- `_mau/` — mẫu để tạo giao diện mới: `theme.css` (đổi bố cục, màu, font…), `theme.js` (hiệu ứng, nền 3D).

## Thêm giao diện mới
1. Chép `_mau` thành `themes/<id>` (VD `themes/galaxy3d`).
2. Thay `_mau` bằng `<id>` trong `theme.css` và `theme.js`.
3. Thêm vào `registry.json`:
   `{ "id": "galaxy3d", "name": "Thiên hà 3D", "desc": "...", "icon": "🌌", "preview": "linear-gradient(...)", "css": "/themes/galaxy3d/theme.css", "js": "/themes/galaxy3d/theme.js" }`
4. Triển khai Cloudflare. Người dùng chọn ở nút 🎨 → mục "Giao diện".

Trình nạp nằm ở `/theme.js` (gắn sẵn ở 7 trang). Màu nhấn và Sáng/Tối vẫn dùng chung cho mọi giao diện.
