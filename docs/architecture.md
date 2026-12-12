# Quản lý — Kiến trúc và cách hoạt động

Cập nhật 08/12/2026. Trạng thái mới nhất và danh sách việc cần làm: xem `CLAUDE-CODE-BAT-DAU.md`.

## Tổng quan hệ thống

"Quản lý" là một app cá nhân gồm hai nhóm: **Kế hoạch 12 tuần** và **Chi tiêu**. App chạy hoàn toàn trên điện thoại, lưu dữ liệu trong máy nên dùng được khi mất mạng. Mỗi nhóm đồng bộ hai chiều với một Google Sheet riêng qua Apps Script. Không có máy chủ nào khác ngoài Google và GitHub.

![Sơ đồ kiến trúc: điện thoại, Google, GitHub](architecture-diagram.png)

App gọi script bằng HTTPS (lệnh `pull`, `digest`, `snapshot`, `restore`), kèm khóa riêng của từng Sheet. Bản web và bản APK dùng chung mã nhưng mỗi nơi có cơ sở dữ liệu riêng; hai nơi chỉ gặp nhau qua Sheet.

## Mã nguồn và cấu trúc thư mục

Toàn bộ app là HTML + JavaScript thuần (ES module), không có bước build cho bản web. Repo GitHub: `Truongtm-2604mJ/ct02`, nhánh `main`. Thư mục gốc của repo chính là thư mục app; GitHub Pages phục vụ nó tại `https://truongtm-2604mj.github.io/ct02/`.

| Đường dẫn | Vai trò |
| --- | --- |
| `index.html` | Trang duy nhất của app: khung giao diện, thanh chuyển nhóm (Chi tiêu / Kế hoạch), toàn bộ giao diện Chi tiêu (viết thẳng trong file), phần lõi gửi khoản chi (`makeCore`), bộ định tuyến lệnh Chi tiêu sang bản lưu trong máy |
| `sw.js` | Service worker: lưu sẵn file để mở khi mất mạng. Tên bộ đệm `quanly-v41`, phải tăng mỗi lần đổi file |
| `manifest.webmanifest`, `icon-*.png` | Thông tin cài đặt PWA và biểu tượng |
| `plan/` | Nhóm Kế hoạch 12 tuần (ES module) |
| `plan/schema.js` | Hằng số: phiên bản app (`APP_VERSION`, `APP_BUILD`), danh sách bảng, mức ưu tiên, màu khối, cài đặt mặc định |
| `plan/db.js` | Lớp lưu trữ: IndexedDB `quanly-ke-hoach` (bản 3) và bộ nhớ tạm cho kiểm thử |
| `plan/store.js` | Kho dữ liệu và mọi quy tắc nghiệp vụ của Kế hoạch (thêm, sửa, xóa, kiểm tra hợp lệ, xuất/nhập) |
| `plan/score.js` | Tính điểm ngày, tuần, chu kỳ (hàm thuần) |
| `plan/autofill.js` | Đề xuất và tự xếp việc ngày từ nhiệm vụ tuần, dời việc chưa xong |
| `plan/mirror.js` | Định nghĩa các trang Sheet sửa được, đọc/ghi từng dòng, gộp ba bên (`merge`) dùng chung cho cả Chi tiêu |
| `plan/sync.js` | Gọi Apps Script, dựng trang xem, hàm đồng bộ dùng chung `makeSyncNow(cfg)`, khôi phục, hoàn tác |
| `plan/reminders.js` | Nhắc việc bằng thông báo Android (Capacitor LocalNotifications) |
| `plan/backup.js`, `plan/diary.js` | Sao lưu ra file JSON; tìm kiếm, chuỗi ngày viết của nhật ký |
| `plan/i18n.js`, `plan/lang-en.js` | Bản dịch tiếng Anh cho giao diện |
| `plan/appearance.js`, `plan/plan.css` | Giao diện (màu, cỡ chữ) |
| `plan/router.js` | Địa chỉ `#/...` cho từng màn hình và chuỗi liên kết giữa các cấp |
| `plan/main.js` | Điểm vào Kế hoạch: mở kho, vẽ tab, tự đồng bộ nền, nhắc việc |
| `plan/ui/*.js` | Các màn hình: `today` (Hôm nay), `week` (Tuần), `cycle` (12 tuần), `life` (Cuộc sống), `diary` (Nhật ký), `detail`, `forms`, `blocks`, `timeline`, `propose`, `quickdel`, `settings` |
| `finance/` | Nhóm Chi tiêu bản lưu trong máy (ES module) |
| `finance/schema.js` | Mục chi, tài khoản, 5 lọ, bảng mục → lọ |
| `finance/db.js`, `finance/store.js` | IndexedDB `quanly-chi-tieu` (bản 1) và kho dữ liệu Chi tiêu |
| `finance/dates.js` | Tính ngày: Thứ Hai gần ngày 5, kỳ, tháng |
| `finance/engine.js` | "Máy chủ trong máy": làm đúng các lệnh mà script cũ từng làm (`add`, `balances`, `overview`…) |
| `finance/mirror.js`, `finance/sync.js` | Bảng Sheet của Chi tiêu và cấu hình đồng bộ (dùng lại `makeSyncNow`) |
| `finance/main.js` | `window.ChiLocal`: bật/tắt chế độ mới, đồng bộ, kiểm tra mã kết nối |
| `tools/Plan.gs.txt`, `tools/Finance.gs.txt` | Bản sao mã Apps Script để dán vào Google Sheet |
| `android-tools/` | Cấu hình Capacitor, script chuẩn bị, khóa ký APK, file kích hoạt dựng APK |
| `.github/workflows/android.yml` | GitHub Actions dựng và ký APK, đăng lên Releases |

Mã Apps Script gốc nằm ngoài repo app, trong thư mục làm việc: `Chi.gs` (Chi tiêu mới), `Plan.gs` (Kế hoạch), `Code.gs` + `Index.html` (script Chi tiêu cũ của Sheet ChiTieu 4). Bộ kiểm thử nằm ở thư mục riêng `test/` (xem phần Kiểm thử).

## Cơ sở dữ liệu trong máy: Kế hoạch

Dữ liệu Kế hoạch nằm trong IndexedDB tên `quanly-ke-hoach`, phiên bản 3, gồm 10 kho (object store), mỗi kho khóa theo trường `id`. Kho dữ liệu (`plan/store.js`) đọc hết vào bộ nhớ khi mở app, mọi thay đổi ghi xuống IndexedDB ngay. Mỗi bản ghi tự có `createdAt` và `updatedAt` (giờ ISO).

Cây dữ liệu có 4 cấp: Mục tiêu 12 tuần → Nhiệm vụ 12 tuần → Nhiệm vụ tuần → Việc ngày. Mỗi cấp dưới lưu sẵn mã của các cấp trên (`goalId`, `cycleId`, `group`…) để lọc nhanh. Xóa một mục thì xóa luôn các mục con.

| Kho | Mã (`id`) | Trường chính |
| --- | --- | --- |
| `cycles` (chu kỳ 12 tuần) | `cy_…` | `name`, `start` (luôn là Thứ Hai), `vision`, `thresholds` {`company`, `personal`} (mặc định 0,85), `closed`, `closedAt` |
| `goals` (mục tiêu 12 tuần) | `mt_…` | `cycleId`, `group` (`company` / `personal`), `areaId` (lĩnh vực), `name`, `why`, `metric`, `current`, `target`, `done`, `order` |
| `tasks12` (nhiệm vụ 12 tuần) | `n12_…` | `goalId`, `cycleId`, `group`, `kind` (`habit` thói quen / `weekly` theo tuần), `name`, `desc`, `priority` (1 Cao, 2 Vừa, 3 Thấp), `fromWeek`, `toWeek`, `days` \[1–7\], `sessions`, `start`, `end` (HH:MM), `active` |
| `tasksWeek` (nhiệm vụ tuần) | `nw_…` | `task12Id`, `goalId`, `cycleId`, `group`, `week` (1–12), `name`, `desc`, `priority`, `steps` \[{`text`, `done`}\], `days`, `start`, `end`, `auto` |
| `tasksDay` (việc ngày) | `nd_…` | `taskWeekId` và các mã cấp trên, `date`, `start`, `end`, `name`, `desc`, `priority`, `slots` (số vòng 30 phút, tối đa 10), `doneSlots`, `percent` (0/25/50/75/100), `feedback`, `evaluatedAt` |
| `blocks` (khối thời gian) | `kh_…` | `cycleId`, `week`, `name`, `color` (8 màu), `days`, `start`, `end`, `note` |
| `notes` (ghi chú ngày) | ngày `YYYY-MM-DD` | `gratitude` (biết ơn), `notes`, `oneSentence` (một câu về hôm nay), `freeFrom` (giờ rảnh buổi tối) |
| `diary` (nhật ký) | ngày `YYYY-MM-DD`; bài trong thùng rác: `x_<ngày>_<giờ xóa>` | `title` (≤ 120 ký tự), `body` (≤ 10.000 ký tự), `deletedAt`. Bài trong thùng rác giữ 30 ngày |
| `reviews` (đánh giá tuần) | `<cycleId>:<tuần>` | `good` (làm tốt), `block` (vướng mắc), `adjust` (điều chỉnh) |
| `meta` | tên cố định | `settings`, `life` (tầm nhìn + lĩnh vực), `sync` (trạng thái đồng bộ), `base` (mốc gộp), `pullcache`, `safety` (bản an toàn trước lần gộp), mốc sao lưu |

Quy tắc chính nằm trong `store.js`:

- Chỉ một chu kỳ đang mở tại một thời điểm; chu kỳ mới phải bắt đầu sau tuần 12 của chu kỳ trước. Chu kỳ đã kết thúc chỉ xem, không sửa.
- Việc nhóm Công ty chỉ xếp vào các ngày làm việc trong Cài đặt (mặc định Thứ 2 – Thứ 6).
- Giờ kết thúc phải sau giờ bắt đầu; một việc dài tối đa 10 vòng (mặc định 10 × 30 phút).
- Mức ưu tiên con kế thừa từ cha khi tạo mới; để trống thì là Vừa.
- Chỉ việc ngày được đánh giá đúng 100% mới tính là xong (`plan/score.js`). Điểm = số việc xong ÷ số việc đã lên lịch, tính riêng Công ty và Cá nhân; tuần đạt khi điểm ≥ ngưỡng.

Cài đặt mặc định (`DEFAULT_SETTINGS`): vòng 30 phút, ngày công ty Thứ 2 – Thứ 6, giờ công ty 08:30–12:00 và 13:30–17:30, rảnh tối từ 21:00, ngưỡng đạt 85% cho cả hai nhóm.

Một vài cài đặt nằm ở `localStorage` thay vì IndexedDB: `ql.conn` (mã kết nối Sheet Kế hoạch), `ql.auto` (tự đồng bộ), `ql.remind` (nhắc việc: bật/tắt, số phút báo trước).

## Cơ sở dữ liệu trong máy: Chi tiêu

Từ 07/12/2026, Chi tiêu có cơ sở dữ liệu riêng trong máy: IndexedDB `quanly-chi-tieu`, phiên bản 1, 6 kho. Đơn vị tiền là **nghìn đồng**; chi ghi số âm, thu ghi số dương. Chế độ này bật khi `localStorage['ct.mode'] = 'local'`; khi tắt, app quay về cách cũ (gửi thẳng từng khoản cho script `Code.gs` của Sheet ChiTieu 4).

| Kho | Mã (`id`) | Trường chính |
| --- | --- | --- |
| `entries` (nhật ký thu chi) | `k_…`; dữ liệu nhập: `cu-NNNN` (file Excel cũ), `ct4-NN` (Sheet ChiTieu 4); chuyển khoản: `<mã>#a` (trừ) và `<mã>#b` (cộng) | `date`, `cat` (9 mục chi + `Lương` + `Chuyển khoản`), `amount` (có dấu, làm tròn 3 số lẻ), `note` (≤ 200 ký tự), `acct` (`VTM` / `VCB`), `src` (nguồn), `at` (giờ ghi, dùng để tính số dư tài khoản) |
| `periods` (kỳ) | `YYYY-MM` | `start` (Thứ Hai), `weeks` (1–6), `open` {1..5} số dư đầu lọ, `alloc` {1..5} phân bổ từ lương, `note`, `auto` (app tự tạo) |
| `accounts` (tài khoản) | `VTM`, `VCB` | `base` (số dư gốc đặt tay), `since` (lúc đặt) |
| `funds` (quỹ riêng) | `mã tự tạo` | `name`, `note` |
| `fundRows` (giao dịch quỹ) | `…` | `fundId`, `date`, `note`, `amount` (có dấu), at |
| `meta` | tên cố định | `sync`, `base`, `pullcache`, `safety` (giống Kế hoạch) |

Danh mục cố định (`finance/schema.js`):

- 9 mục chi: Ăn sáng, Ăn trưa, Ăn tối, Nước, Cầu lông, Nhà, TD, GD, Linh tinh. Thêm `Lương` (thu) và `Chuyển khoản` (không tính vào chi).
- 5 lọ: Lọ 1 Cần thiết, Lọ 2 Tự do, Lọ 3 Giáo dục, Lọ 4 DH (để dành, không có mục chi), Lọ 5 GT.
- Mục → lọ: Ăn sáng, Ăn trưa, Ăn tối, Nhà → Lọ 1; TD → Lọ 2; GD → Lọ 3; Nước, Cầu lông, Linh tinh → Lọ 5.
- Tài khoản mặc định: TD và GD trừ từ VCB; các mục khác và Lương ở VTM.

Các khóa `localStorage` của Chi tiêu:

| Khóa | Ý nghĩa |
| --- | --- |
| `ct.mode` | `local` = dùng cơ sở dữ liệu mới; không có = cách cũ |
| `ct.chi.conn` | Mã kết nối Sheet "Chi tiêu (mới)" {url, key} |
| `ct.conn`, `ct.conn.old` | Mã kết nối script cũ (`ct.conn.old` là bản lưu lại khi chuyển sang chế độ mới) |
| `ct.queue`, `ct.hist` | Hàng chờ gửi và lịch sử gần đây của cách cũ; khi chuyển chế độ, hàng chờ được chuyển vào dữ liệu mới |
| `ct.chi.lastPull` | Lần đồng bộ gần nhất (để tự đồng bộ khi đã quá 10 phút) |
| `ct.bal`, `ct.ov`, `ct.tk`, `ct.srv`, `ct.funds`, `ct.frows`, `ct.acc` | Bản đệm màn hình (số dư, tổng quan…) để xem khi mất mạng |
| `ct.home` | Nhóm mở mặc định (`spend` hoặc `plan`) |

## Google Sheet và Apps Script

Mỗi nhóm có một Google Sheet riêng, kèm một Apps Script triển khai dạng ứng dụng web. App gọi script bằng `POST` JSON tới địa chỉ `…/exec`, kèm khóa. Sheet là bản sao để xem và sửa trên máy tính; dữ liệu gốc vẫn là bản trong điện thoại, hai bên gộp lại mỗi lần đồng bộ.

| Sheet | Script | Phiên bản script | Trang sửa được (tab cam) | Trang chỉ xem |
| --- | --- | --- | --- | --- |
| Kế hoạch 12 tuần | `Plan.gs` | `2026-12-08-nhe` | Chu kỳ, Lĩnh vực, Cài đặt, Mục tiêu, Nhiệm vụ 12 tuần, Nhiệm vụ tuần, Việc ngày, Ghi chú ngày, Nhật ký, Review tuần, Khối thời gian | Cuộc sống, Tổng quan, Tiến độ mục tiêu, Tuần (app ghi đè mỗi lần đồng bộ) |
| Chi tiêu (mới) | `Finance.gs` | `2026-12-08-chi` (triển khai bản 3) | Nhật ký, Chia lọ, Tài khoản, Quỹ, Giao dịch quỹ | Kỳ (app ghi giá trị từ dòng 5, cột A..AA); Tổng quan, Chi tiết tháng, Phụ (danh sách) là công thức |
| ChiTieu 4 (cũ) | `Code.gs` + `Index.html` | bản cũ | Ghi thẳng vào các trang tuần và Nhật ký | — |

**Cấu trúc một trang sửa được.** Dòng 1 là tiêu đề. Cột đầu luôn là `Mã`; ba cột cuối là `Xóa`, `Sửa lúc`, `Ghi chú đồng bộ`. Dòng mới thêm tay thì để trống Mã, app sẽ điền. Điền `x` (hoặc Có, Xóa) vào cột Xóa để xóa. Hàm `onEdit` tự ghi giờ vào `Sửa lúc` khi sửa tay; app dựa vào đó để biết bản nào sửa sau cùng. Dòng app không nhận được giữ nguyên, ô Ghi chú đồng bộ nền đỏ ghi lý do.

**Cột của các trang Chi tiêu:**

| Trang | Cột (giữa Mã và Xóa) |
| --- | --- |
| Nhật ký | Ngày, Mục, Số tiền (nghìn, âm = chi), Ghi chú, Tài khoản, Nguồn (chỉ đọc), Ghi lúc |
| Chia lọ | Bắt đầu, Số tuần, Sd đầu Lọ 1–5, Phân bổ Lọ 1–5, Ghi chú. Mã = `YYYY-MM` |
| Tài khoản | Số dư gốc, Đặt lúc (chỉ 2 dòng VTM, VCB) |
| Quỹ | Tên quỹ, Ghi chú |
| Giao dịch quỹ | Quỹ (tên), Ngày, Ghi chú, Số tiền (+ vào, − ra), Ghi lúc |

`Finance.gs` ghi đúng kiểu: cột ngày là ngày thật (`dd/mm/yyyy`), cột tiền là số (`#,##0`), cột khác là chữ thuần (`@`) để Google không tự đổi. Cột A của trang Kỳ (`2026-11`) bắt buộc định dạng chữ; nếu không Google tự đổi thành ngày và Tổng quan báo `#N/A` (lỗi đã gặp và đã sửa ngày 07/12/2026).

**Các lệnh API của script** (`doPost`, cùng cách cho Plan.gs và Finance.gs):

| Lệnh | Làm gì |
| --- | --- |
| `ping` | Kiểm tra kết nối, trả phiên bản script |
| `digest` | Trả mã kiểm tra (hash) của các trang sửa được, để app biết Sheet có ai sửa không mà khỏi tải cả bảng |
| `pull` | Trả nội dung các trang sửa được + digest |
| `snapshot` | Ghi lại các trang sửa được, trang xem, hướng dẫn và bản sao lưu. Từ chối (`conflict`) nếu Sheet vừa bị sửa giữa lúc pull và snapshot |
| `restore` | Trả bản sao lưu đầy đủ (JSON) trong sheet ẩn `_Sao lưu` để khôi phục điện thoại |

An toàn và hiệu năng trong script:

- Khóa lưu trong Script Properties `APP_KEY` (64 ký tự hex), so không lộ thời gian (`constEq_`), sai khóa thì chờ 1 giây rồi từ chối.
- App có thể gửi gói nén `{key, gz}` (gzip + base64) để giảm dung lượng.
- `LockService` chặn hai lần ghi cùng lúc; app nhận `busy` thì đợi 7 giây rồi thử lại (tối đa 3 lần).
- Bản sao lưu chia thành ô 40.000 ký tự trong sheet ẩn `_Sao lưu`; chỉ gửi lại khi đã đổi (so bằng hash) và mỗi ngày tối đa một lần khi tự đồng bộ.
- Menu trong Sheet (Kế hoạch / Chi tiêu) có mục "Mã kết nối cho điện thoại" để lấy mã dạng `https://script.google.com/macros/s/…/exec#<khóa>`.
- `Finance.gs` tự đặt múi giờ cho Sheet nếu Sheet chưa có (`tz_()`, mặc định Asia/Bangkok).

Sheet và script hiện dùng:

- Kế hoạch 12 tuần: Sheet (xem CLAUDE.local.md).
- Chi tiêu (mới): Sheet (xem CLAUDE.local.md), dự án Apps Script (xem CLAUDE.local.md), triển khai "Chi tiêu mới bản 1" (chạy bằng tài khoản chủ Sheet, ai có mã cũng gọi được).
- ChiTieu 4 (cũ): Sheet (xem CLAUDE.local.md). Script cũ vẫn đang triển khai.

## Đồng bộ hai chiều

Điện thoại là bản gốc; Sheet là bản để xem và sửa. Mỗi lần đồng bộ, app tải Sheet về, gộp với dữ liệu trong máy, rồi ghi lại kết quả lên Sheet. Cả hai nhóm dùng chung một hàm `makeSyncNow(cfg)` (`plan/sync.js`) và một hàm gộp `merge(store, pulled, base, now, defs)` (`plan/mirror.js`); Chi tiêu chỉ truyền cấu hình riêng (`finance/sync.js`).

**Khi nào chạy:**

| Lúc | Kế hoạch | Chi tiêu |
| --- | --- | --- |
| Bấm "Đồng bộ ngay" (⟳) | Có (luôn gửi bản sao lưu) | Có |
| Sau khi sửa dữ liệu | 15 giây sau thay đổi cuối | 4 giây sau thao tác ghi |
| Mở lại app | Nếu lần trước đã quá 3 phút | Nếu lần trước đã quá 10 phút |
| App bị ẩn mà còn thay đổi chưa gửi | Có | Không |
| Có mạng trở lại | Có | Có |

Tự đồng bộ của Kế hoạch tắt được trong Cài đặt (`ql.auto`).

**Các bước của một lần đồng bộ:**

1. Lưu "bản an toàn" (toàn bộ dữ liệu trong máy) để có thể hoàn tác.
2. Nếu script là bản mới và máy còn giữ bảng của lần trước: gọi `digest`. Mã kiểm tra trùng thì dùng lại bảng đã lưu, khỏi tải cả Sheet.
3. Không thì gọi `pull` để lấy các trang sửa được.
4. Gộp ba bên cho từng dòng, so Sheet với "mốc" (các dòng đã gửi lần trước) và với máy:
   - Chỉ Sheet đổi: nhận về máy. Chỉ máy đổi: giữ và gửi lên. Cả hai đổi: bản có giờ sửa sau cùng thắng (Sheet dùng cột Sửa lúc).
   - Dòng mới trên Sheet (không có Mã hoặc Mã lạ): tạo mới trong máy, giữ Mã nếu hợp lệ.
   - Cột Xóa được đánh dấu: xóa trong máy, kèm các mục con.
   - Dòng bị xóa hẳn khỏi Sheet bằng tay: không coi là xóa; máy sẽ ghi lại dòng đó.
   - Dòng sai (thiếu tên, sai giờ, không tìm thấy mục cha…): không nhận, giữ nguyên trên Sheet, ghi lý do vào Ghi chú đồng bộ.
   - Trang thiếu cột bắt buộc: bỏ qua cả trang, không ghi đè (báo trong `ignoredSheets`).
   - Lần đồng bộ đầu tiên của một máy (chưa có mốc): Sheet thắng.
5. Nếu hai bên không có gì đổi và trang xem đã dựng trong hôm nay: dừng, chỉ ghi nhận "đã khớp".
6. Gọi `snapshot`: chỉ gửi những trang khác Sheet, các trang xem (Kế hoạch: Cuộc sống, Tổng quan, Tiến độ mục tiêu, Tuần; Chi tiêu: Kỳ), hướng dẫn và bản sao lưu khi cần. Gói kèm digest lúc pull; nếu Sheet vừa bị sửa giữa chừng, script trả `conflict` và app làm lại một lần.
7. Lưu mốc mới, bảng vừa gửi + digest mới, báo cáo lần đồng bộ (`lastReport`: nhận bao nhiêu, tạo bao nhiêu, xóa, ghi đè, bị từ chối). Nếu có thay đổi nhận từ Sheet thì giữ bản an toàn để hoàn tác.

**Gỡ rối và khôi phục:**

- "Hoàn tác lần đồng bộ" (`undoLastSync`): đưa dữ liệu trong máy về bản an toàn trước lần gộp gần nhất.
- "Khôi phục" (`restore`): lấy bản sao lưu đầy đủ trong sheet ẩn `_Sao lưu` về máy (dùng khi đổi máy hoặc cài lại app).
- "Sao lưu ra file": xuất toàn bộ dữ liệu Kế hoạch ra JSON (`quan-ly-ke-hoach-YYYY-MM-DD.json`) và nhập lại được.
- Mã kết nối được kiểm tra bằng `ping`; Chi tiêu còn kiểm tra phiên bản script phải kết thúc bằng `-chi` để tránh dán nhầm mã của Kế hoạch.

## Cách tính Chi tiêu

Mọi con số Chi tiêu trong app do `finance/engine.js` tính từ dữ liệu trong máy. Trang Kỳ trên Sheet là bản ghi lại kết quả đó; Tổng quan và Chi tiết tháng tính lại bằng công thức từ Nhật ký và Kỳ. Ngày 08/12/2026 đã đối chiếu: công thức Sheet khớp app ở cả 15 kỳ (4.420 phép so, 0 lệch), và Google tính ra giống LibreOffice.

**Kỳ.** Mỗi tháng là một kỳ, mã `YYYY-MM`. Kỳ bắt đầu vào Thứ Hai gần ngày 5 nhất (`monday5`) và kéo dài tới ngày trước kỳ sau (thường 4 hoặc 5 tuần). App tự tạo các kỳ còn thiếu tới hôm nay (`ensurePeriods`), đánh dấu `auto`.

**Thu và chi của một kỳ:**

- Thu = tổng các khoản `Lương` có **tháng dương lịch** trùng mã kỳ (lương ngày 05/12 thuộc kỳ 2026-12 dù kỳ bắt đầu 07/12).
- Chi theo mục = − tổng các khoản thuộc 9 mục chi có **ngày nằm trong kỳ** (từ ngày bắt đầu tới ngày kết thúc). Khoản cộng trong một mục chi (ví dụ được trả lại tiền) làm giảm chi.
- `Chuyển khoản` không tính vào chi, chỉ đổi số dư tài khoản.

**Số dư lọ.** Với mỗi lọ k:

```latex
\text{Còn lại}_k = \text{Số dư đầu}_k + \text{Phân bổ}_k - \text{Đã chi}_k
```

- Số dư đầu: lấy ô "Sd đầu Lọ k" của kỳ nếu có; để trống thì nối từ số còn lại của kỳ trước.
- Phân bổ Lọ 1–4: nhập khi chia lương. Phân bổ Lọ 5 = Thu − (Lọ 1 + Lọ 2 + Lọ 3 + Lọ 4) nếu có nhập ít nhất một lọ và có lương; nhập tay thì dùng số nhập.
- Đã chi của lọ = tổng chi các mục thuộc lọ đó. Lọ 4 (DH) không có mục chi, chỉ tích lũy.
- Tiết kiệm của kỳ = Phân bổ Lọ 4; % tiết kiệm = Phân bổ Lọ 4 ÷ Thu.

**Số dư tài khoản.** Bạn đặt số dư thật một lần ("Đặt số dư"). Từ lúc đó app cộng trừ mọi khoản **ghi sau thời điểm đặt** (theo giờ ghi `at`, không theo ngày chi) có tài khoản trùng.

**Trang Kỳ** (27 cột, từ dòng 5): Kỳ, Năm, Tháng, Gợi ý bắt đầu, Bắt đầu, Kết thúc, Số tuần, Thu nhập, Tổng chi, Tiết kiệm (Lọ 4), % tiết kiệm, Chi/ngày, Sd đầu Lọ 1–5, Phân bổ Lọ 1–5, Còn dư (Thu − Chi), Thu lũy kế, Chi lũy kế, Số dư lọ DH, DH chia vào lũy kế. App ghi lại cả trang khi có thay đổi.

**Công thức trên Sheet:**

- Tổng quan và Chi tiết tháng có ô vàng "Chọn kỳ" (C3). Công thức `MATCH` tìm kỳ trong cột A của trang Kỳ, rồi `INDEX` lấy ngày, thu, chi, số dư lọ.
- Chi theo mục dùng `SUMIFS` trên Nhật ký (cột B Ngày, C Mục, D Số tiền) trong khoảng ngày của kỳ. Tên trang nhật ký lấy từ `Cài đặt!B4` qua `INDIRECT`.
- Bảng mục → lọ và tên lọ nằm ở trang Cài đặt (A8:B16, F8:G12).
- Chi tiết tháng chia theo tuần (tối đa 5 tuần, mỗi tuần 15 dòng). Các mục Nhà, TD, GD, Linh tinh hiện từng khoản (tối đa 10 khoản một tuần) nhờ trang Phụ (danh sách). Trang Phụ đọc 3.000 dòng nhật ký đầu.
- Dòng cảnh báo ở Tổng quan báo khi tổng chi trên trang Kỳ khác tổng 9 mục.

## Bản web (PWA) và bản APK Android

Cùng một bộ mã chạy ở hai nơi. Phiên bản hiện tại: **1.0, bản 40** (`APP_VERSION`, `APP_BUILD` trong `plan/schema.js`).

|  | Bản web (PWA) | Bản APK |
| --- | --- | --- |
| Nơi chạy | Trình duyệt, tại `https://truongtm-2604mj.github.io/ct02/` | Ứng dụng Android `com.truongtm.quanly`, tên "Quản lý" |
| Cách cập nhật | Đẩy mã lên nhánh `main`; GitHub Pages phục vụ ngay | GitHub Actions dựng APK, đăng vào Releases thẻ `v1.0` (tên file `Quan-ly-v1.0.apk`); cài đè lên bản cũ |
| Chạy khi mất mạng | Service worker `sw.js` lưu sẵn file (bộ đệm `quanly-v41`); mạng chậm quá 3 giây thì dùng bản đã lưu | File nằm sẵn trong APK; không dùng service worker |
| Dữ liệu | IndexedDB của trang web trong trình duyệt | IndexedDB riêng của APK (WebView). **Không chung** với bản web; hai nơi chỉ gặp nhau qua Google Sheet |
| Nhắc việc | Không có | Thông báo Android (Capacitor LocalNotifications) |
| Xuất file sao lưu | Tải file bằng trình duyệt | Ghi file (Filesystem) rồi mở bảng chia sẻ (Share) |

**Quy trình dựng APK** (`.github/workflows/android.yml`):

1. Chạy khi đẩy thẻ `v*` hoặc khi file `android-tools/build-trigger.txt` đổi (hiện ghi số 4). Đẩy thẻ từ môi trường làm việc bị chặn, nên cách thường dùng là tăng số trong file này.
2. Đọc `APP_VERSION` làm versionName và `APP_BUILD` làm versionCode.
3. `android-tools/prepare.py` chép app vào thư mục `www`, cài Capacitor 6 (core, android, local-notifications, filesystem, share), thêm nền tảng Android, gắn phiên bản và biểu tượng.
4. Gradle dựng bản release; `zipalign` rồi `apksigner` ký bằng `android-tools/quanly-release.keystore` (alias `quanly`).
5. Đăng lên Releases (ghi đè file cùng tên nếu thẻ đã có). Lỗi thì đẩy nhật ký lên nhánh `ci-log`.

Cùng một khóa ký và versionCode tăng dần thì cài đè được, dữ liệu trong APK còn nguyên. Gỡ app rồi cài lại thì mất dữ liệu trong máy (khôi phục từ Sheet được).

**Nhắc việc** (`plan/reminders.js`): mặc định bật, báo trước 60 phút; chọn được 15, 30, 60, 90, 120, 180, 360, 720 hoặc 1.440 phút. App xếp lịch cho việc ngày trong 14 ngày tới, tối đa 150 thông báo, trên kênh `nhacviec`; mỗi lần dữ liệu đổi hoặc mở lại app thì hủy hết rồi xếp lại. Cần quyền thông báo và (Android 12+) quyền báo thức chính xác.

**Khi sửa mã**, nhớ: tăng `APP_BUILD`, đổi `VERSION` trong `sw.js`, thêm file mới vào danh sách `FILES` của `sw.js`, và tăng số trong `build-trigger.txt` nếu muốn có APK mới.

## Kiểm thử

Bộ kiểm thử nằm trong thư mục làm việc `test/`, **chưa được đưa vào repo** (xem mục Việc cần sửa). Cần Node 20+, Python 3, Playwright (Chromium) và LibreOffice cho phần so công thức.

| Loại | File | Chạy bằng | Kiểm tra gì |
| --- | --- | --- | --- |
| Logic Kế hoạch | `ql_store`, `ql_logic`, `ql_dot5`, `ql_dot6`, `ql_dot8`, `ql_dot10`, `ql_dot11`, `ql_blocks`, `ql_diary`, `ql_style`, `ql_rem` (`*.test.mjs`) | `node <file>` | Quy tắc kho dữ liệu, điểm, ưu tiên, khối thời gian, nhật ký, nhắc việc |
| Đồng bộ Kế hoạch | `ql_twoway`, `ql_lite`, `ql_blocks_sync`, `ql_dot8`… | `node <file>` | Gộp hai chiều với một bản giả lập Apps Script chạy `Plan.gs` trong `vm` |
| Chi tiêu | `ql_chi_engine.test.mjs` (35), `ql_chi_sync.test.mjs` (25) | `node <file>` | Các lệnh của engine; đồng bộ với `Finance.gs` giả lập |
| Bộ giả lập | `chi_harness.mjs`, `chi_gs_server.mjs` | — | Giả lập Google Sheets/Apps Script. Từ 07/12/2026 bộ giả lập tự đổi chữ thành ngày/số như Sheets thật khi ô không định dạng chữ |
| Giao diện | `ql_ui.py`, `ql_dot1_ui.py` … `ql_dot9_ui.py`, `ql_diary_ui.py`, `ql_i18n_ui.py` (24), `ql_chi_ui.py` (21) | `python3 <file>` | Mở app thật bằng Chromium cỡ điện thoại 390×800, bấm thử các luồng chính; Google được thay bằng bộ giả lập |
| Công thức Sheet Chi tiêu | `fcheck/dump_ledger.mjs`, `fcheck/make_wb.py`, `fcheck/uno_check.py`, `fcheck/lo_dump.py` | Node + Python + LibreOffice | Dựng file từ dữ liệu app, chọn từng kỳ, so mọi ô với sổ cái của app |

Mỗi bộ in `N đạt, M lỗi` ở cuối. Trước khi đẩy mã nên chạy ít nhất: các bộ `node` liên quan, `ql_chi_ui.py` và `ql_i18n_ui.py`.

## Bảo mật và dữ liệu riêng tư

App không có máy chủ riêng và không có đăng nhập. Dữ liệu nằm ở ba nơi: IndexedDB trên máy, Google Sheet của bạn và file sao lưu bạn tự xuất. Mã app trên GitHub là công khai nhưng không chứa dữ liệu hay khóa kết nối.

| Mục | Hiện trạng | Rủi ro | Nên làm |
| --- | --- | --- | --- |
| Mã kết nối (`URL#khóa`) | Script triển khai "ai cũng gọi được", chạy bằng tài khoản chủ Sheet; khóa 64 ký tự là lớp bảo vệ duy nhất. Mã lưu trong `localStorage` của máy | Ai có mã đều đọc và ghi được Sheet | Không gửi mã cho người khác. Lộ mã: xóa thuộc tính `APP_KEY` trong Cài đặt dự án Apps Script, lấy mã mới từ menu, dán lại trên từng máy |
| Khóa ký APK | File `quanly-release.keystore` và mật khẩu của nó nằm trong repo công khai (mật khẩu ghi thẳng trong workflow) | Người khác có thể ký một APK giả cài đè lên app của bạn nếu bạn tải về từ nguồn lạ | Chuyển khóa và mật khẩu vào GitHub Secrets, hoặc để repo riêng tư. Đổi khóa mới thì phải gỡ app cũ (dữ liệu khôi phục từ Sheet) |
| Script Chi tiêu cũ | `Code.gs` của Sheet ChiTieu 4 vẫn đang triển khai, có khóa riêng | Một cửa vào nữa không còn dùng | Khi đã dùng ổn Chi tiêu mới: lưu trữ hoặc gỡ triển khai cũ |
| Dữ liệu trong máy | IndexedDB; app xin quyền lưu trữ lâu dài (`navigator.storage.persist`) | Xóa dữ liệu trình duyệt hoặc gỡ app là mất phần chưa đồng bộ | Giữ tự đồng bộ; thỉnh thoảng xuất file sao lưu |
| Sheet | Chỉ chủ tài khoản Google mở được, trừ khi bạn chia sẻ | Chia sẻ Sheet là chia sẻ toàn bộ kế hoạch, chi tiêu và bản sao lưu trong `_Sao lưu` | Chia sẻ chế độ xem nếu cần, không cho sửa |

## Việc cần sửa và cập nhật

Danh sách này viết để giao thẳng cho một công cụ lập trình khác. Mỗi việc ghi rõ vấn đề, file cần sửa, cách sửa và cách kiểm tra. Quy ước chung: sửa xong thì tăng `APP_BUILD` (`plan/schema.js`), đổi `VERSION` trong `sw.js`, chạy các bộ kiểm thử liên quan; sửa `Plan.gs`/`Finance.gs` thì chép sang `tools/*.gs.txt`, dán vào Apps Script và triển khai **phiên bản mới của cùng một lần triển khai** (giữ nguyên URL).

### Ưu tiên cao

- [ ] **1. Script không xóa quy tắc chọn (data validation) cũ khi dựng lại trang.**
  - Vấn đề: `resetSheet_()` trong `Plan.gs` và `Finance.gs` gọi `sh.clear()`, lệnh này không xóa data validation. Khi thêm cột (ví dụ cột Ưu tiên ở bản 35), danh sách chọn cũ nằm lệch cột. Ngày 08/12/2026 gặp: ô Kết thúc (Nhiệm vụ 12 tuần) chỉ nhận Có/Không; ô Ưu tiên và Kết thúc (Việc ngày) chỉ nhận Công ty/Cá nhân và 0/25/50/75/100. Đã sửa tay trên Sheet, chưa sửa script.
  - Sửa: trong `resetSheet_()` thêm `sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).clearDataValidations();`. Tăng hằng `STYLE_V` để lần đồng bộ sau dựng lại định dạng mọi trang sửa được.
  - Kiểm tra: thêm vào bộ giả lập (`chi_harness.mjs` và bộ giả lập Plan) việc ghi nhớ validation theo cột; test: dựng trang với tiêu đề cũ, rồi tiêu đề có thêm cột, kiểm tra validation chỉ còn ở đúng cột có trong `LISTS`.
- [ ] **2. App chỉ báo số dòng bị từ chối, không báo lý do.**
  - Vấn đề: người dùng thấy "6 dòng bị từ chối" nhưng phải mở Sheet mới biết vì sao.
  - Sửa: lưu danh sách `report.rejected` (trang, dòng, tên mục, lý do) vào `lastReport` trong `plan/sync.js`; hiện danh sách bấm mở được ở `plan/ui/settings.js` và hộp Chi tiêu mới trong `index.html`.
  - Kiểm tra: test UI tạo một dòng sai giờ trên Sheet giả lập, thấy đúng lý do trong Cài đặt.
- [ ] **3. Tìm nguyên nhân dữ liệu Kế hoạch bị mất trên Sheet (07/12/2026).**
  - Vấn đề: 3 nhiệm vụ 12 tuần biến khỏi trang Nhiệm vụ 12 tuần trong khi nhiệm vụ tuần của chúng còn; một dòng còn lại trống Kết thúc và Đang dùng; một việc ngày trống hết ô. Đã khôi phục tay ngày 08/12. Chưa rõ do sửa tay, do quy tắc chọn sai cột (việc 1) hay do app.
  - Sửa: xem Lịch sử phiên bản của Sheet Kế hoạch quanh 07/12 23:00 – 08/12 00:30; thêm vào script một trang ẩn ghi mỗi lần `snapshot` (giờ, số dòng mỗi trang trước và sau, phiên bản app) để lần sau truy được.
  - Kiểm tra: test đồng bộ với dòng cha bị từ chối và con còn trên Sheet, bảo đảm không dòng nào bị xóa hoặc xoá trắng.

* [x] **3b. Nút ↶ "Hoàn tác lần nhận từ Sheet" làm mất dữ liệu trên Sheet.** (Nguyên nhân đã xác định ngày 08/12/2026 cho việc 3.)
  - Vấn đề: `undoLastSync` nhập lại bản an toàn nhưng giữ nguyên mốc gộp. Lần đồng bộ sau thấy các dòng vừa nhận có trong mốc mà không có trong máy, coi là "máy đã xóa" và xóa chúng khỏi Sheet. Lúc 0:33 ngày 08/12, 4 nhiệm vụ 12 tuần và 4 nhiệm vụ tuần vừa nhận bị xóa khỏi Sheet theo đúng cách này. Nút chỉ có biểu tượng ↶ nên dễ bấm nhầm.
  - Sửa: khi hoàn tác, khôi phục cả mốc gộp của lần trước (lưu mốc cũ cùng bản an toàn), để các dòng đó được coi là "Sheet mới thêm" chứ không phải "máy đã xóa"; hoặc đánh dấu tạm các dòng đó để lần sau chỉ báo, không xóa. Nút phải có chữ "Hoàn tác" và hộp xác nhận nói rõ số dòng sẽ bị xóa trên Sheet. File: `plan/sync.js`, `plan/store.js` (`setSafety`, `importAll`), `plan/ui/settings.js`.
  - Kiểm tra: test đồng bộ nhận 3 dòng từ Sheet → hoàn tác → đồng bộ lại: 3 dòng vẫn còn trên Sheet.
  - Đã sửa: bản an toàn lưu kèm mốc, hoàn tác trả cả mốc; khôi phục và nhập file bỏ mốc (lần sau là lần đầu, Sheet thắng); lần đồng bộ bị chen ngang không ghi mốc (`store.gen()`). Test ở `tests/sync-safety.test.mjs`.
* [x] **3c. Dòng đánh Xóa mà máy chưa từng có bị báo từ chối mãi.**
  - Vấn đề: bước 1 của `merge` (`plan/mirror.js`) bỏ qua dòng có Xóa nếu mã không có trong máy, bước 2 lại coi là dòng mới và kiểm tra hợp lệ, nên dòng sai bị từ chối hoài.
  - Sửa: trong bước 1, dòng có Xóa mà máy không có thì đặt `row.handled = 'deleted'` để dòng rơi khỏi Sheet.
  - Kiểm tra: test trong `ql_twoway.test.mjs`: dòng sai + Xóa → sau đồng bộ không còn trên Sheet, `rejected` rỗng.
  - Đã sửa: bước 1 của `merge` đặt `row.handled = 'deleted'` cho dòng có Xóa mà máy không có. Test ở `tests/plan-sync.test.mjs` và `tests/finance-sync.test.mjs`.

### Ưu tiên vừa

- [ ] **4. Chưa nhập được số dư đầu kỳ của lọ trong app.**
  - Vấn đề: chỉ sửa được ô "Sd đầu Lọ 1–5" trên trang Chia lọ. Thêm nữa, `create()` trong `finance/engine.js` ghi đè số dư đầu Lọ 1, 2, 3, 5 khi tạo lại kỳ đang `auto` (ô "mang số dư" đang tick thì đặt về trống = nối từ kỳ trước).
  - Sửa: thêm ô nhập số dư đầu từng lọ ở tab Tháng (`index.html`); trong `create()` giữ số đã nhập tay nếu ô mang số dư đang tick.
  - Kiểm tra: thêm test vào `ql_chi_engine.test.mjs`: đặt số dư đầu, gọi `create`, số dư đầu không đổi.
- [ ] **5. "Chi trung bình mỗi kỳ (3 kỳ gần nhất)" tính cả kỳ đang dở.**
  - Vấn đề: ô F34 trang Tổng quan dùng `AVERAGEIF($D$57:$D$59,">0")`, gồm kỳ đang chọn. Đầu tháng số "đủ chi tiêu trong … tháng" bị cao hơn thực tế.
  - Sửa: đổi thành `$D$56:$D$58` (3 kỳ trước) trên Sheet thật và trong `template/build_new.py`; sửa nhãn dòng 34.
  - Kiểm tra: `fcheck/uno_check.py` thêm phép so F34 với trung bình 3 kỳ trước của sổ cái.
- [ ] **6. Đưa bộ kiểm thử vào repo và chạy tự động.**
  - Vấn đề: thư mục `test/` nằm ngoài repo, công cụ khác không chạy được; đường dẫn trong test đang cố định `/home/claude/...`.
  - Sửa: chép vào `tests/` trong repo, đổi đường dẫn sang tương đối, thêm `package.json` (lệnh `npm test`) và một workflow GitHub Actions chạy các bộ `node` khi đẩy mã. Không chép dữ liệu thật (`history.json`) vào repo công khai.
  - Kiểm tra: `npm test` chạy sạch trên máy mới.
- [ ] **7. Khóa ký APK và mật khẩu nằm trong repo công khai.**
  - Sửa: chuyển keystore (base64) và mật khẩu vào GitHub Secrets, đọc trong `.github/workflows/android.yml`; xóa file khỏi repo (và cân nhắc để repo riêng tư).
  - Kiểm tra: workflow vẫn dựng và ký được; APK mới cài đè được lên bản 39 (cùng khóa).
- [ ] **8. Tách giao diện Chi tiêu khỏi `index.html`.**
  - Vấn đề: `index.html` chứa cả giao diện, lõi gửi cũ và phần chuyển chế độ, khó sửa an toàn.
  - Sửa: chuyển sang `finance/ui/*.js` giống cách làm của `plan/ui`. Khi Chi tiêu mới đã ổn, bỏ chế độ cũ (`makeCore`, hàng chờ `ct.queue`, nút "Quay lại cách cũ") và gỡ triển khai `Code.gs`.
  - Kiểm tra: `ql_chi_ui.py`, `ql_i18n_ui.py` vẫn đạt.

### Ưu tiên thấp

- [ ] **9. Trang Phụ (danh sách) đọc nhầm cột.** Cột K (`Ngày=T2?`) tìm chữ "Thứ 2 của tuần" ở cột H (Ghi lúc) của Nhật ký; chữ đó nằm ở cột G (Nguồn). Hậu quả: khoản cũ có ngày ước lượng vẫn hiện ngày. Sửa công thức K2:K3001 đọc cột G (Sheet thật + `build_new.py`).
- [ ] **10. Trang Phụ chỉ đọc 3.000 dòng nhật ký đầu** (hiện 1.121 dòng, khoảng 2 năm nữa đầy). Chỉ ảnh hưởng danh sách khoản trong Chi tiết tháng; các tổng vẫn đúng. Nâng lên 6.000 dòng hoặc để app ghi sẵn danh sách theo kỳ.
- [ ] **11. Chữ cũ trên Sheet Chi tiêu.** Tổng quan B25, Cài đặt F14–F15 và ghi chú trang Kỳ còn nhắc "sheet Lương". Câu cảnh báo B23 nên nói thêm khả năng "app chưa đồng bộ".
- [ ] **12. Quỹ khẩn cấp trên Tổng quan là số ví dụ** (Cài đặt B28 = 30.000). Nối với số dư một quỹ trong trang Quỹ, hoặc nhắc người dùng nhập số thật.
- [ ] **13. Dọn trang cũ trong Sheet Kế hoạch:** "Trang tính1" và các trang của bản mẫu cũ (Chiến thuật, nhật ký cũ "Ghi lúc|Ngày|Giờ", review cũ). Hỏi chủ Sheet trước khi xóa.
- [ ] **14. Dữ liệu Chi tiêu chưa nhập:** tháng 9/2025 (bảng khác cấu trúc). Chênh lệch Lọ 1 cuối tháng 11/2026 (app 310, Sheet cũ 590) được bỏ qua vì từ tháng 12 dùng số dư thực tế.
