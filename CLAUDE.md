Chạy test: `npm test`

## 2. App là gì

"Quản lý" là app cá nhân, giao diện tiếng Việt (có bản dịch tiếng Anh), gồm hai nhóm:

- **Kế hoạch 12 tuần** (12 Week Year). Chu kỳ 12 tuần → mục tiêu (Công ty / Cá nhân) → nhiệm vụ 12 tuần → nhiệm vụ tuần → việc ngày; khối thời gian, đánh giá tuần, ghi chú ngày, nhật ký, tầm nhìn cuộc sống; điểm ngày/tuần/chu kỳ với ngưỡng đạt 85%; nhắc việc trên Android. Tab: Hôm nay, Tuần, 12 tuần, Cuộc sống, Nhật ký, ⚙.
- **Chi tiêu**. Ghi thu chi (đơn vị **nghìn đồng**, chi là số âm), 9 mục chi, 2 tài khoản (VTM, VCB), chia lương vào 5 lọ, kỳ theo tháng, quỹ riêng, tổng kết. Tab: Nhập, Số dư, Tổng kết, Tháng, Quỹ, ⚙.

Nguyên tắc kiến trúc:

- **Local-first**: mọi dữ liệu nằm trong IndexedDB trên máy, dùng được khi mất mạng.
- Mỗi nhóm **đồng bộ hai chiều** với một Google Sheet riêng qua Apps Script (web app). Sheet là bản để xem và sửa trên máy tính; điện thoại là bản gốc. Không có máy chủ nào khác ngoài Google và GitHub.
- Cùng một mã chạy ở hai nơi: **bản web** (GitHub Pages, PWA) và **APK** (Capacitor 6). Mỗi nơi có IndexedDB riêng, chỉ gặp nhau qua Sheet.
- JavaScript thuần, ES module, **không có bước build** cho bản web.

Người dùng chủ yếu dùng APK trên Android; máy tính chạy Windows.

Phiên bản hiện tại: `APP_VERSION = '1.0'`, `APP_BUILD = 41` (`plan/schema.js`); service worker `VERSION = 'quanly-v42'` (`sw.js`).

## 3. Bản đồ mã nguồn

| Đường dẫn | Vai trò |
| --- | --- |
| `index.html` (82 KB) | Trang duy nhất: khung, chuyển nhóm, **toàn bộ giao diện Chi tiêu viết thẳng trong file**, lõi gửi kiểu cũ (`makeCore`), định tuyến `core.call` sang bản trong máy khi `ct.mode='local'` |
| `sw.js` | Service worker: danh sách `FILES` lưu sẵn; mạng chậm quá 3 giây thì dùng bản đã lưu; không đụng lời gọi tới Google |
| `plan/schema.js` | Phiên bản app, danh sách bảng, `PRIORITY` (1 Cao, 2 Vừa, 3 Thấp), cài đặt mặc định |
| `plan/db.js`, `plan/store.js` | IndexedDB `quanly-ke-hoach` (v3) và kho dữ liệu + mọi quy tắc nghiệp vụ Kế hoạch |
| `plan/score.js`, `plan/autofill.js` | Tính điểm; đề xuất/tự xếp việc ngày từ nhiệm vụ tuần |
| `plan/mirror.js` | Định nghĩa các trang Sheet (`TABLES`), đọc/ghi dòng, **hàm gộp ba bên `merge(store, pulled, base, now, defs)` dùng chung cho cả Chi tiêu** |
| `plan/sync.js` | Gọi Apps Script, **`makeSyncNow(cfg)` dùng chung**, `restore`, `undoLastSync`, `parseConnection` |
| `plan/reminders.js` | Nhắc việc (Capacitor LocalNotifications): mặc định báo trước 60 phút, 14 ngày tới, tối đa 150 thông báo, kênh `nhacviec` |
| `plan/ui/*.js` | Màn hình: `today`, `week`, `cycle`, `life`, `diary`, `detail`, `forms`, `blocks`, `timeline`, `propose`, `quickdel`, `settings`, `components`, `dom` |
| `plan/i18n.js`, `plan/lang-en.js` | Dịch tiếng Anh theo câu tiếng Việt |
| `plan/main.js`, `plan/router.js` | Điểm vào Kế hoạch; địa chỉ `#/…` |
| `finance/schema.js` | Mục chi, tài khoản, 5 lọ, bảng mục → lọ |
| `finance/db.js`, `finance/store.js` | IndexedDB `quanly-chi-tieu` (v1) và kho dữ liệu Chi tiêu (cùng API đồng bộ với kho Kế hoạch) |
| `finance/dates.js` | Thứ Hai gần ngày 5 (`monday5`), kỳ, tháng |
| `finance/engine.js` | "Máy chủ trong máy": làm đúng các lệnh của script Chi tiêu cũ (`add`, `transfer`, `void`, `history`, `balances`, `accounts`, `accountSet`, `overview`, `detail`, `trend`, `allocate`, `suggest`, `create`, `funds`, `fundCreate`, `fundAdd`, `fundRows`, `fundVoid`), trả cùng dạng kết quả |
| `finance/mirror.js`, `finance/sync.js` | Các trang Sheet Chi tiêu + dựng trang Kỳ (`buildKy`); cấu hình đồng bộ |
| `finance/main.js` | `window.ChiLocal`: bật/tắt chế độ mới, đồng bộ, kiểm tra mã kết nối (phiên bản script phải kết thúc bằng `-chi`) |
| `tools/Plan.gs.txt`, `tools/Finance.gs.txt` | Mã Apps Script đang chạy, để dán vào dự án script của từng Sheet |
| `android-tools/` | `capacitor.config.json` (appId `com.truongtm.quanly`), `prepare.py`, `package.json`, keystore, `build-trigger.txt` |
| `.github/workflows/android.yml` | Dựng + ký APK, đăng lên Releases thẻ `v1.0` (file `Quan-ly-v1.0.apk`) |

## 4. Dữ liệu và đồng bộ

**Kế hoạch** (IndexedDB `quanly-ke-hoach`): `cycles`, `goals`, `tasks12`, `tasksWeek`, `tasksDay`, `blocks`, `notes` (mã = ngày), `diary` (mã = ngày; thùng rác `x_<ngày>_<giờ>` giữ 30 ngày), `reviews` (`<cycleId>:<tuần>`), `meta` (settings, life, sync, base, pullcache, safety). Mọi bản ghi có `createdAt`, `updatedAt`. Cấp dưới lưu sẵn mã cấp trên; xóa cha là xóa con. Chỉ một chu kỳ mở; nhóm Công ty chỉ xếp vào ngày làm việc; giờ kết thúc sau giờ bắt đầu; tối đa 10 vòng 30 phút một việc.

**Chi tiêu** (IndexedDB `quanly-chi-tieu`): `entries` {date, cat, amount, note, acct, src, at}, `periods` {id `YYYY-MM`, start, weeks, open{1..5}, alloc{1..5}, note, auto}, `accounts` {VTM, VCB: base, since}, `funds`, `fundRows`, `meta`. Bật chế độ này bằng `localStorage['ct.mode']='local'`; mã kết nối lưu ở `ct.chi.conn`; mã của script cũ lưu dự phòng ở `ct.conn.old`.

Cách tính Chi tiêu:
- Kỳ bắt đầu Thứ Hai gần ngày 5 nhất, kéo tới ngày trước kỳ sau (4–5 tuần). App tự tạo kỳ thiếu (`ensurePeriods`, cờ `auto`).
- Thu = các khoản `Lương` có **tháng dương lịch** trùng mã kỳ. Chi = các khoản thuộc 9 mục, **ngày nằm trong kỳ**. `Chuyển khoản` không tính chi.
- Lọ: Còn lại = Số dư đầu + Phân bổ − Đã chi. Số dư đầu để trống thì nối từ kỳ trước. Phân bổ Lọ 5 = Thu − (Lọ 1..4) khi có nhập ít nhất một lọ. Mục → lọ: Ăn sáng/trưa/tối, Nhà → Lọ 1; TD → 2; GD → 3; Nước, Cầu lông, Linh tinh → 5; Lọ 4 chỉ tích lũy.
- Số dư tài khoản = số dư gốc + các khoản **ghi sau lúc đặt** (theo `at`, không theo ngày chi).

**Trang Sheet sửa được**: dòng 1 tiêu đề; cột đầu `Mã`; ba cột cuối `Xóa`, `Sửa lúc`, `Ghi chú đồng bộ`. `onEdit` tự ghi `Sửa lúc` khi sửa tay. Dòng mới để trống Mã. Đánh `x` (hay `Xóa`, `có`…) ở cột Xóa để xóa.

**Một lần đồng bộ** (`makeSyncNow`): lưu bản an toàn → `digest` (bỏ qua tải nếu Sheet không đổi) hoặc `pull` → gộp ba bên từng dòng với "mốc" lần trước:
- chỉ Sheet đổi → nhận; chỉ máy đổi → gửi; cả hai → `Sửa lúc` sau cùng thắng;
- dòng có trong mốc mà máy không còn → coi là **máy đã xóa** → bỏ khỏi Sheet;
- dòng bị xóa hẳn khỏi Sheet bằng tay → **không** coi là xóa, máy ghi lại;
- dòng sai → không nhận, giữ trên Sheet, ghi lý do ở `Ghi chú đồng bộ`; trang thiếu cột cốt lõi → bỏ qua cả trang;
- lần đầu của một máy (chưa có mốc) → Sheet thắng;
→ `snapshot` (chỉ gửi trang khác Sheet + trang xem + bản sao lưu khi cần; script trả `conflict` nếu Sheet vừa bị sửa giữa chừng, `busy` thì đợi 7 giây) → lưu mốc mới và `lastReport`.

Tự đồng bộ: Kế hoạch 15 giây sau khi sửa, khi mở lại app nếu quá 3 phút, khi ẩn app còn thay đổi; Chi tiêu 4 giây sau thao tác ghi, khi mở lại nếu quá 10 phút.

API của script (`doPost`, JSON, có khóa; nhận gói nén `{key, gz}`): `ping`, `digest`, `pull`, `snapshot`, `restore`. Khóa trong Script Properties `APP_KEY`; sai khóa chờ 1 giây rồi từ chối. Bản sao lưu đầy đủ nằm trong sheet ẩn `_Sao lưu` (ô 40.000 ký tự).

## 5. Môi trường thật

| Thứ | Thông tin | Ghi chú |
| --- | --- | --- |
| Sheet Kế hoạch 12 tuần | ID (xem CLAUDE.local.md) | Script gắn với Sheet (Tiện ích → Apps Script), bản `2026-12-08-nhe`. 11 trang sửa được, 4 trang xem |
| Sheet Chi tiêu (mới) | ID (xem CLAUDE.local.md) | Trang sửa: Nhật ký, Chia lọ, Tài khoản, Quỹ, Giao dịch quỹ. Trang Kỳ do app ghi (dòng 5+, cột A..AA, cột A định dạng chữ). Tổng quan, Chi tiết tháng, Phụ (danh sách) là công thức |
| Dự án Apps Script Chi tiêu | Script ID (xem CLAUDE.local.md); triển khai "Chi tiêu mới bản 1", **phiên bản 3** | Chạy bằng tài khoản chủ, ai có mã cũng gọi được. Mã = `tools/Finance.gs.txt`, `PLAN_VERSION = '2026-12-08-chi'` |
| Sheet ChiTieu 4 (cũ) | ID (xem CLAUDE.local.md) | Script cũ `Code.gs` + `Index.html` vẫn triển khai. Mã mới nhất không có trong repo; nếu cần thì `clasp clone` từ dự án gắn với Sheet này |
| GitHub Pages | https://truongtm-2604mj.github.io/ct02/ | Tự cập nhật khi đẩy lên `main` |
| APK | Releases thẻ `v1.0`, file `Quan-ly-v1.0.apk` | Dựng khi đẩy thẻ `v*` hoặc khi đổi `android-tools/build-trigger.txt` (hiện ghi số 4) |

- Mã kết nối: lấy trong Sheet, menu "Kế hoạch" / "Chi tiêu" → "Mã kết nối cho điện thoại". Mã chứa khóa nên không nằm trong repo.
- Triển khai lại script (giữ nguyên URL): dán mã mới vào trình soạn Apps Script → Lưu → Triển khai → Quản lý tùy chọn triển khai → sửa (bút chì) → Phiên bản: **Phiên bản mới** → Triển khai. Hoặc dùng clasp (người dùng tự `clasp login`): `clasp clone <scriptId>`, `clasp push`, `clasp deploy -i <deploymentId>` (deploymentId xem trong Quản lý tùy chọn triển khai). Script ID của dự án gắn với Sheet Kế hoạch xem ở Apps Script → Cài đặt dự án.
- Dựng APK: tăng `APP_BUILD`, tăng số trong `build-trigger.txt`, đẩy lên `main`; Actions đọc `APP_VERSION` làm versionName, `APP_BUILD` làm versionCode; cài đè lên bản cũ thì giữ dữ liệu (cùng khóa ký, versionCode tăng).

## 6. Bất biến và bẫy đã gặp (đọc trước khi sửa)

1. **Mỗi lần đổi file app**: tăng `APP_BUILD`, đổi `VERSION` trong `sw.js`, thêm file mới vào `FILES` của `sw.js`. Thiếu bước này điện thoại vẫn chạy mã cũ.
2. **Google Sheets tự đổi chữ thành ngày/số** khi ô không định dạng chữ (`@`). Ví dụ đã gặp: mã kỳ `2026-11` thành ngày, Tổng quan báo `#N/A`. `Finance.gs` ghi đúng kiểu: cột ngày là ngày thật, cột tiền là số, còn lại là `@`. Bộ giả lập Sheets trong test phải mô phỏng việc tự đổi này.
3. **`Sheet.clear()` không xóa data validation.** Khi đổi cột, danh sách chọn cũ nằm lệch cột (việc 1 ở mục 8).
4. Cột mới trên Sheet là tùy chọn: Sheet cũ thiếu cột thì lấy giá trị trong máy. Thiếu cột cốt lõi thì bỏ qua cả trang, không ghi đè.
5. Sheets tự điền "Xóa" khi gõ "x" vào cột Xóa: app phải nhận cả hai.
6. **Hoàn tác / khôi phục / nhập file không được để mốc cũ sống sót** (việc 3b, đã sửa; từng làm mất dữ liệu Kế hoạch ngày 07–08/12 vì mốc cũ khiến dòng vừa nhận bị coi là "máy đã xóa" và xóa khỏi Sheet). Bản an toàn lưu kèm mốc gộp; hoàn tác trả cả dữ liệu lẫn mốc; khôi phục và nhập file bỏ mốc và bản an toàn nên lần đồng bộ sau là "lần đầu" (Sheet thắng, không xóa gì). Lần đồng bộ đang chạy mà bị hoàn tác/nhập/khôi phục chen vào thì không ghi mốc nào (bộ đếm thế hệ `store.gen()`, báo cáo có `superseded`).
7. Không gán lại `window.renderNet` trong `index.html`: hàm toàn cục, gán lại gây đệ quy vô hạn.
8. `plan/lang-en.js`: dấu nháy đơn trong chuỗi làm hỏng cả file dịch; không thêm khóa dịch `'Nhật ký'` (hỏng tab Nhật ký).
9. APK không đăng ký service worker; nhắc việc chỉ có trên APK; xuất file dùng Capacitor Filesystem + Share.
10. Script Chi tiêu tự đặt múi giờ cho Sheet chưa có (`tz_()`, mặc định Asia/Bangkok); thiếu múi giờ làm `pull` lỗi "timeZone".
11. Đẩy thẻ git từng bị chặn ở môi trường cũ nên dùng `build-trigger.txt`; trên máy cá nhân đẩy thẻ được nhưng thẻ `v1.0` đã có.
12. Keystore và mật khẩu đang nằm trong repo công khai (việc 7). Không thêm bí mật nào khác vào repo.

