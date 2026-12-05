# Công cụ (/congcu/)

- `index.html` — trang Công cụ (tìm kiếm, danh mục, ghim, dùng gần đây, khung mở công cụ).
- `danh-sach.json` — **danh sách nhóm và công cụ**. Chỉ cần sửa file này để thêm/bớt.

## Thêm một ứng dụng
1. Chép thư mục ứng dụng (đã build, có `index.html`) vào `congcu/<id>/`, VD `congcu/anh/`.
2. Trong `danh-sach.json`, tìm công cụ có `"id": "anh"` và điền `"url": "/congcu/anh/"`.
   Để trống `url` thì công cụ hiện nhãn "SẮP RA MẮT".
3. `"mo": "khung"` mở ngay trong trang (có nút Thoát, Tải lại, Toàn màn hình, Tab mới);
   `"mo": "tab"` mở tab mới (dùng cho trang ngoài không cho nhúng iframe).
4. `"nhan": "MỚI"` / `"HOT"` / `"BETA"` để gắn nhãn; `"an": true` để ẩn.

## Thêm nhóm mới
Thêm 1 dòng vào `nhom` (VD `{ "id": "ai", "ten": "AI", "icon": "🤖", "mota": "...", "c1": "#..", "c2": "#.." }`),
rồi đặt `"nhom": "ai"` cho các công cụ thuộc nhóm đó.

Link trực tiếp: `/congcu/?nhom=studio` (mở sẵn nhóm), `/congcu/?mo=word` (mở thẳng công cụ).

## Miễn phí / tính phí
Mục `phi` đầu file `danh-sach.json`:
- Hiện tại `"mien_phi": true` → mọi người dùng miễn phí hết, đầu trang ghi "Miễn phí giai đoạn thử nghiệm".
- Khi bắt đầu tính phí: đổi `"mien_phi": false`, sửa `nhan`/`loi_nhan`, và thêm `"pro": true` cho công cụ trả phí (hiện nhãn PRO).
  Lưu ý: nhãn PRO chỉ để hiển thị — phần thanh toán/khoá công cụ cần làm thêm khi đến lúc.

## Tài khoản & điểm (1 điểm = 1.000đ)
- `tai-khoan.js`: nút Đăng nhập/Đăng ký, avatar + tên + điểm, menu nhanh (Ví, Lịch sử dùng, Thông tin tài khoản), bảng đầy đủ.
- API: `/api/tk/*` (người dùng), `/api/admin/tk/*` (Owner). Bảng D1 tự tạo: `cc_users`, `cc_sess`, `cc_tx`, `cc_dung`.
- Đăng ký bắt buộc SĐT Việt Nam 10 số + địa chỉ @gmail.com, không trùng. Hiện chỉ kiểm tra đúng định dạng — gửi mã xác nhận (SMS/Gmail) làm sau, các cột `xm_sdt`, `xm_email` đã có sẵn.
- Nạp điểm: người dùng tạo yêu cầu → thấy QR VietQR với nội dung riêng → Owner bấm "Đã nhận tiền" trong Quản trị › Công cụ › Tài khoản & nạp điểm để cộng điểm.
  Cấu hình ngân hàng nhận tiền ở mục "Tài khoản nhận tiền nạp điểm" (lưu trong `phi.ngan_hang`, `phi.so_tk`, `phi.chu_tk`).
- Chưa có: trừ điểm khi dùng công cụ PRO.

## Phần mềm tải về máy tính (VD: CAD 2D)
- Phần mềm chạy trên máy người dùng; web chỉ quản lý (đăng nhập, link tải, phiên bản, lịch sử tải).
- Quản trị › Công cụ › sửa công cụ › "Bản tải về máy tính": nhập phiên bản, link Google Drive
  (chia sẻ "Bất kỳ ai có đường liên kết"), dung lượng, yêu cầu máy, "có gì mới".
- Link Drive lưu riêng (cfg `congcu_full`), trang công khai (`congcu`) không chứa link. Người dùng phải đăng nhập,
  gọi `/api/tk/taive` mới nhận link; mỗi lượt tải ghi vào bảng `cc_tai`.
- Tăng số phiên bản → người đã tải bản cũ vào trang Công cụ sẽ được hỏi "Có muốn cập nhật không?" (Để sau = nhắc lại sau 1 ngày).
- Giới hạn: không thể chặn người dùng copy file sau khi đã tải về máy, và link Drive vẫn dùng được nếu bị chia sẻ ra ngoài.

## Phần mềm "TGU Công cụ" (cài trên máy tính)
- `manifest.webmanifest` + `ung-dung.js`: cài trang Công cụ thành app riêng trên Windows / macOS / Linux (Chrome, Edge). Điện thoại không được mời cài.
- Mở app (`?app=1` hoặc chế độ standalone) → bắt buộc đăng nhập; đăng xuất hoặc hết phiên → quay lại màn hình đăng nhập.

## File phần mềm lưu thẳng trên web (thay Google Drive)
- Quản trị › Công cụ › "📦 File phần mềm": chọn công cụ, hệ điều hành, phiên bản, "có gì mới", chọn file → Tải lên.
  File được chia mảnh 1 MB lưu trong D1 (bảng `cc_files`, `cc_chunks`), tối đa 300 MB/file. Tải bản mới sẽ tự xoá bản cũ cùng công cụ + hệ điều hành.
- Người dùng (đã đăng nhập) tải về từng mảnh qua `/api/tk/manh/<file>/<mảnh>`, có thanh tiến trình, rồi trình duyệt lưu thành 1 file.
- Gói D1 miễn phí: khoảng 500 MB mỗi cơ sở dữ liệu — dùng chung với TGU Chat.

## Dùng trên web hoặc tải về
- Công cụ có cả `url` và `tai` → bấm vào sẽ hỏi "Dùng trên web" hoặc "Tải về máy tính" (nhãn WEB + MÁY TÍNH).
- `cad/index.html`: CAD 2D chạy trên web — đường, đa tuyến, chữ nhật, tròn, cung, chữ, kích thước, đo; bắt điểm, thẳng góc, lưới;
  chọn / di chuyển / sao chép / xoá; lớp; hoàn tác; nhập toạ độ (100,50 · @50,0 · @80<30); mở/lưu DXF (R12), xuất PNG, in PDF. Tự lưu bản vẽ trên máy.

## Bộ ứng dụng Craft (ArtCraft) — bản web + bản tải macOS

12 app macOS (ArtCraft, MIT/Apache-2.0) là file nhị phân Rust cho macOS, **không chạy được trong trình duyệt**, nên mỗi app có một bản web viết lại chạy hoàn toàn trên máy người dùng (không upload file lên server):

| Nút công cụ | Bản web | Bản macOS | Dung lượng |
|---|---|---|---|
| Chỉnh sửa ảnh (`anh`) | `/congcu/anh/` | PhotoCraft 0.23.1 | 273 MB |
| Thiết kế đồ hoạ (`thietke`) | `/congcu/thietke/` | DesignCraft 0.21.1 | 272 MB |
| Âm thanh (`amthanh`) | `/congcu/amthanh/` | SoundCraft 0.20.1 | 30 MB |
| Soạn thảo (`word`) | `/congcu/word/` | WordCraft 0.19.1 | 144 MB |
| Công cụ PDF (`pdf`) | `/congcu/pdf/` | PdfCraft 0.22.0 | 145 MB |
| Hoạt hình 2D (`hoathinh`) — mới | `/congcu/hoathinh/` | AniCraft 0.3.0 | 81 MB |
| Hiệu ứng chuyển động (`hieuung`) — mới | `/congcu/hieuung/` | EffectCraft 0.25.1 | 96 MB |
| Thiết kế UI/UX (`uiux`) — mới | `/congcu/uiux/` | FigCraft 0.18.1 | 113 MB |
| Vẽ vector (`vector`) — mới | `/congcu/vector/` | VectorCraft 0.24.1 | 176 MB |
| Vật liệu 3D (`vatlieu`) — mới | `/congcu/vatlieu/` | MaterialCraft 0.4.1 | 28 MB |
| Vẽ texture 3D (`texture`) — mới | `/congcu/texture/` | TextureCraft 0.6.1 | 64 MB |
| Craft Anything (`craft`) — mới | `/congcu/craft/` (trang tổng) | Craft Anything 0.6.1 | 144 MB |
| CAD 2D (`cad`) — đã có | `/congcu/cad/` | CADCraft 0.18.0 | 81 MB |

Mã dùng chung ở `/congcu/_craft/` (craft.css, craft.js, zip.js, svged.js, gif.js, noise.js). three.js, pdf-lib, pdf.js tải từ jsDelivr.

**File tải về**: `danh-sach.json` đã khai báo `tai.mac` (phiên bản, dung lượng) nhưng chưa có file. Vào **Quản trị › Công cụ › Bản tải về** để gắn file `.zip` cho từng app. Nên dùng **link Google Drive** — D1 giới hạn 300 MB/file và ~500 MB tổng, không đủ chứa cả bộ (~1,6 GB).
