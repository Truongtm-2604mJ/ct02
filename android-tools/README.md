# Dựng APK Android cho app Quản lý

APK được dựng tự động trên GitHub (không cần máy tính hay Android Studio).

**Cách chạy:** vào repo trên GitHub → tab **Actions** → chọn **Dựng APK Android** → **Run workflow**.
Hoặc đẩy một nhãn phiên bản, ví dụ `v1.0`. Khoảng 5 đến 10 phút sau, file APK nằm ở mục **Releases** của repo (tên `Quan-ly-v1.0.apk`).

**Số phiên bản** lấy từ `APP_VERSION` trong `plan/schema.js` (hiện là 1.0). Mỗi lần dựng, `versionCode` tăng theo số lần chạy
nên APK mới cài đè được lên APK cũ mà không mất dữ liệu (cùng khóa ký `quanly-release.keystore`).

**Khóa ký:** `quanly-release.keystore` nằm trong repo để mọi lần dựng ký giống nhau (bắt buộc để cập nhật đè). Đây là app dùng riêng,
cài thủ công; không đưa lên Google Play. Hãy giữ một bản sao của file này ở nơi an toàn: mất khóa thì APK mới phải gỡ app cũ rồi cài lại.

**Trong APK:** toàn bộ file app được đóng gói sẵn (chạy khi không có mạng); có nhắc việc bằng thông báo Android; sao lưu file dùng bảng chia sẻ.
Dữ liệu trong APK là kho riêng, tách khỏi bản chạy trên trình duyệt: để chuyển sang, dùng Google Sheet (mã kết nối) hoặc file sao lưu.
