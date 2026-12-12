# Bộ test trong repo + sửa hai lỗi mất dữ liệu đồng bộ (việc 6, 3c, 3b) — Kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng lại bộ test chạy bằng `npm test` (kèm bộ giả lập Google Sheets mô phỏng tự đổi kiểu và data validation), rồi dùng nó làm lưới an toàn để sửa lỗi 3c (dòng Xóa bị từ chối mãi) và 3b (Hoàn tác / Khôi phục / Nhập file làm xóa dòng trên Sheet).

**Architecture:** Test viết bằng `node:test` + `node:assert/strict`, import thẳng các ES module của app (không build). Bộ giả lập nạp `tools/Plan.gs.txt` / `tools/Chi.gs.txt` vào `node:vm` với `SpreadsheetApp`… giả; `fetchFn` của app gọi thẳng `doPost` trong vm. Sửa 3b bằng cách cho bản an toàn mang theo mốc gộp, và cho `importAll` mặc định bỏ mốc (lần đồng bộ sau = "lần đầu của máy", Sheet thắng, không xóa gì).

**Tech Stack:** JavaScript ES module, Node ≥ 22 (`node --test` với glob), không thêm thư viện npm nào. GitHub Actions.

**Spec:** `CLAUDE-CODE-BAT-DAU.md` (bản bàn giao 12/12/2026, nằm ở thư mục cha của repo: `../CLAUDE-CODE-BAT-DAU.md`), mục 4, 6, 7 và mục 8 các việc **6**, **3c**, **3b**. Mẫu cũ: `tests-cu/` (không commit). Tài liệu kiến trúc: `docs/kien-truc-va-cach-hoat-dong.md`.

## Global Constraints

- JavaScript thuần, ES module, **không có bước build** cho bản web; không thêm phụ thuộc npm (chỉ dùng module có sẵn của Node).
- `npm test` chạy `node --test`. Đường dẫn trong test là tương đối với repo, không có `/home/claude/...`.
- **Không đưa dữ liệu thật của người dùng vào repo** (không ID Sheet thật, không mã kết nối, không bản sao lưu thật). Không thêm bí mật nào vào repo.
- Đơn vị tiền Chi tiêu là **nghìn đồng**, chi là số âm.
- Mỗi lần đổi file app: tăng `APP_BUILD` (`plan/schema.js`), đổi `VERSION` trong `sw.js`, thêm file mới của app vào `FILES` trong `sw.js`. Bản sau kế hoạch này: `APP_BUILD = 40`, `VERSION = 'quanly-v41'`.
- `plan/lang-en.js`: không dùng dấu nháy đơn trong chuỗi; không thêm khóa dịch `'Nhật ký'`.
- Không gán lại `window.renderNet` trong `index.html`.
- Chữ hiển thị cho người dùng viết tiếng Việt, cùng giọng với chữ hiện có.
- Commit message kết thúc bằng dòng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Bản an toàn cũ (bản 39, không có `base`) rồi bấm Hoàn tác**: không được xóa dòng nào trên Sheet ở lần đồng bộ sau. → test `undo với bản an toàn cũ không có mốc` ở Task 7.
2. **Hoàn tác sau một lần đồng bộ chỉ gửi đi** (bản an toàn chỉ ghi khi `changed > 0`, nên có thể cũ hơn mốc hiện tại): dòng máy vừa gửi lên Sheet không được bị xóa. → test `undo sau lần đồng bộ chỉ gửi vẫn giữ dòng trên Sheet` ở Task 7.
3. **Ghi chú / mã trông giống ngày hoặc số** (`2026-11`, `100`) ở cột chữ của Sheet Chi tiêu phải quay về app nguyên dạng chữ. → test `ghi chú giống ngày giữ nguyên chữ` ở Task 4.
4. **Dòng mới gõ trên Sheet (Mã trống, nội dung sai) rồi đánh Xóa**: phải biến khỏi Sheet, không bị báo từ chối. → test `dòng mới không mã đánh Xóa rơi khỏi Sheet` ở Task 6.
5. **Nhập file sao lưu trên máy đã từng đồng bộ**: dòng có trên Sheet mà file không có không được bị xóa. → test `nhập file rồi đồng bộ không xóa dòng trên Sheet` ở Task 7.

---

### Task 1: Khung test, CLAUDE.md, test kho Kế hoạch

**Files:**
- Create: `package.json`, `.gitignore`, `CLAUDE.md`
- Create: `tests/helpers/stores.mjs`
- Create: `tests/plan-store.test.mjs`, `tests/plan-logic.test.mjs`
- Modify: `.github/workflows/android.yml` (dòng `rsync` của bước "Chuẩn bị thư mục dựng")
- Add: `docs/kien-truc-va-cach-hoat-dong.md`, `docs/so-do-kien-truc.png`, `docs/so-do-kien-truc.svg` (đã giải nén sẵn), file kế hoạch này

**Interfaces:**
- Produces:
  - `tests/helpers/stores.mjs`: `mkPlanStore(): Promise<PlanStore>` (`createStore(memoryAdapter())` của `plan/` rồi `await load()`), `mkChiStore(): Promise<ChiStore>` (tương tự với `chi/`), `seedPlan(store, today = '2026-12-09'): { cy, g1, g2 }` — chép nguyên hàm `seed` trong `tests-cu/ql_twoway.test.mjs` (chu kỳ "Chu kỳ 1" bắt đầu `2026-12-07`, mục tiêu "Dự án A" công ty và "Khỏe" cá nhân, hai nhiệm vụ 12 tuần, `fillToday`).
  - Hằng `T = '2026-12-09'` xuất từ cùng file.

- [ ] **Step 1: Tạo khung**
  - `package.json`: `{"name":"quan-ly","private":true,"engines":{"node":">=22"},"scripts":{"test":"node --test \"tests/**/*.test.mjs\""}}`. Không có `dependencies`.
  - `.gitignore`: `node_modules/`, `tests-cu/`.
  - `CLAUDE.md`: chép nguyên văn mục 2–6 của `../CLAUDE-CODE-BAT-DAU.md`, thêm một dòng đầu "Chạy test: `npm test`".
  - `android.yml`: thêm `--exclude='tests' --exclude='tests-cu' --exclude='docs' --exclude='package.json' --exclude='CLAUDE.md' --exclude='node_modules'` vào lệnh `rsync` để APK không mang file test/tài liệu.

- [ ] **Step 2: Chuyển `tests-cu/ql_store.test.mjs` và `tests-cu/ql_logic.test.mjs` sang `node:test`**
  Mỗi khối `ok(cond, 'mô tả')` thành một `test('mô tả', async () => { assert.ok(...) })` (hoặc `assert.equal`/`deepEqual` khi so giá trị). Giữ nguyên các mô tả tiếng Việt và giá trị. Import tương đối: `../plan/store.js`, `../plan/db.js`, `../plan/score.js`, `../plan/autofill.js`, `../plan/router.js`, `../plan/util.js`.

- [ ] **Step 3: Chạy**
  Run: `npm test`
  Expected: mọi test PASS. Test nào FAIL là do code đã đổi sau 06/12: đọc commit liên quan; nếu test cũ sai so với hành vi hiện tại có chủ đích thì sửa test và ghi lý do trong commit message; nếu nghi là lỗi app thì dừng và báo người dùng.

- [ ] **Step 4: Commit**
```bash
git add package.json .gitignore CLAUDE.md tests/ docs/ .github/workflows/android.yml
git commit -m "test: khung npm test (node:test), test kho và logic Kế hoạch; CLAUDE.md; tài liệu kiến trúc"
```

### Task 2: Bộ giả lập Google Sheets + đồng bộ hai chiều Kế hoạch

**Files:**
- Create: `tests/helpers/fake-google.mjs`
- Create: `tests/fake-google.test.mjs`, `tests/plan-sync.test.mjs`

**Interfaces:**
- Consumes: `mkPlanStore`, `seedPlan`, `T` (Task 1).
- Produces: `makeGoogle(opts?: { script?: 'Plan' | 'Chi', tz?: string }): G` với
  - `G.conn` (`{url, key}`), `G.fetchFn(url, init)` (gọi `doPost` trong vm, trả `{ json: async () => ... }`), `G.ctx`, `G.props` (Script Properties), `G.state.busy` (số lần `tryLock` trả false), `G.hooks.beforeSnapshot` (hàm chạy một lần ngay trước khi xử lý `snapshot`).
  - `G.sh(name)`, `G.headers(name): any[]`, `G.col(name, header): number` (chỉ số 0), `G.rows(name): any[][]` (dòng dữ liệu không rỗng, giá trị thô trong ô — có thể là `Date`/`number`), `G.find(name, header, value): number` (chỉ số dòng trong lưới, -1 nếu không có), `G.get(name, row, header)`.
  - `G.addRow(name, obj): number`, `G.edit(name, row, header, value): Promise<void>` (đợi 6 ms, ghi qua đường tự đổi kiểu, gọi `onEdit`), `G.deleteRow(name, row)` (xóa hẳn dòng bằng tay).
  - `G.validation(name, col1, row1 = 2): string[] | null` — danh sách chọn ở ô (cột, dòng đánh số từ 1).
  - `G.format(name, col1, row1 = 2): string` — định dạng số của ô (`''` nếu chưa đặt).
  - Trong mỗi file test đồng bộ, định nghĩa cục bộ `const run = (store, G, opts) => sync.syncNow(store, G.conn, T, G.fetchFn, () => Promise.resolve(), opts)` (Chi tiêu: `today = '2026-12-15'`).

- [ ] **Step 1: Viết test cho chính bộ giả lập** (`tests/fake-google.test.mjs`) — dùng `G.sh(...)` của một trang tạo bằng `G.ctx.SpreadsheetApp.getActiveSpreadsheet().insertSheet('X')`:
```js
test('ô không định dạng chữ: chuỗi ngày thành Date, chuỗi tháng thành ngày 1, chuỗi số thành số', () => {
  const G = makeGoogle(), sh = G.ctx.SpreadsheetApp.getActiveSpreadsheet().insertSheet('X');
  sh.getRange(1, 1, 1, 4).setValues([['2026-12-09', '2026-11', '100', 'abc']]);
  const [a, b, c, d] = sh.getRange(1, 1, 1, 4).getValues()[0];
  assert.ok(a instanceof Date); assert.equal(a.toISOString().slice(0, 10), '2026-12-09');
  assert.ok(b instanceof Date); assert.equal(b.toISOString().slice(0, 10), '2026-11-01');
  assert.equal(c, 100); assert.equal(d, 'abc');
});
test('ô định dạng @ giữ nguyên chữ', () => { /* setNumberFormat('@') trước rồi setValues([['2026-11','100']]) → ['2026-11','100'] */ });
test('clear() không xóa data validation; clearDataValidations() thì xóa', () => {
  /* setDataValidation(newDataValidation().requireValueInList(['A','B'], true).build()) trên B2;
     sh.clear() → G.validation('X', 2) deepEqual ['A','B'];
     sh.getRange(1,1,sh.getMaxRows(),sh.getMaxColumns()).clearDataValidations() → G.validation('X', 2) === null */
});
```

- [ ] **Step 2: Chạy** — Run: `node --test tests/fake-google.test.mjs` — Expected: FAIL (`makeGoogle` chưa có).

- [ ] **Step 3: Viết `tests/helpers/fake-google.mjs`**
  Lấy `makeGoogle` trong `tests-cu/ql_twoway.test.mjs` làm gốc, đổi đường dẫn script thành `new URL('../../tools/' + (opts.script === 'Chi' ? 'Chi' : 'Plan') + '.gs.txt', import.meta.url)`, và thêm:
  - Lưới ô lưu ba thứ: giá trị, định dạng số, validation. `clear()` xóa giá trị + định dạng, **giữ validation**; `Range.clearContent()` chỉ xóa giá trị trong vùng; `Range.clearDataValidations()` xóa validation trong vùng; `setDataValidation(rule)` gán cho mọi ô trong vùng.
  - Tự đổi kiểu ở `setValues`/`setValue`: nếu định dạng ô là `'@'` giữ nguyên; nếu không: chuỗi `/^\d{4}-\d{2}-\d{2}$/` → `new Date(Date.UTC(y, m-1, d))`; `/^\d{4}-\d{2}$/` → ngày 1 của tháng đó; `/^-?\d+(\.\d+)?$/` → `Number`. `G.edit` đi qua cùng đường này.
  - `newDataValidation()`: builder ghi lại danh sách của `requireValueInList(list)`; `build()` trả `{ list }`.
  - Đối tượng/phương thức trang trí không cần mô phỏng (định dạng chữ, viền, banding, biểu đồ, conditional format, `SpreadsheetApp.BandingTheme`/`WrapStrategy`/`BorderStyle`…): dùng `Proxy` trả về chính đối tượng cho mọi phương thức lạ, và `[]` cho `getBandings`/`getCharts`/`getConditionalFormatRules`.
  - `Utilities.formatDate(d, tz, fmt)`: hỗ trợ đúng các định dạng mà `tools/*.gs.txt` dùng (theo UTC), **ném lỗi với định dạng khác** để lộ chỗ thiếu. `Utilities.parseDate(s, tz, 'yyyy-MM-dd')` → `Date` UTC nửa đêm. `Utilities.base64Decode`, `newBlob(bytes, type)` (có `getDataAsString()`), `ungzip(blob)` dùng `node:zlib` (Node 22 có `CompressionStream`, nên app **sẽ** gửi gói nén).
  - `getSpreadsheetTimeZone()` trả `opts.tz ?? 'UTC'`; `setSpreadsheetTimeZone(z)` ghi lại; `Session.getScriptTimeZone()` trả `'Asia/Bangkok'`.
  - Truyền `Date` của Node vào context (như bản cũ) để `instanceof Date` trong script đúng.

- [ ] **Step 4: Chạy** — Run: `node --test tests/fake-google.test.mjs` — Expected: PASS.

- [ ] **Step 5: Viết `tests/plan-sync.test.mjs`** — chuyển các ca của `tests-cu/ql_twoway.test.mjs`, `ql_style.test.mjs`, `ql_diary.test.mjs` (phần đồng bộ) sang `node:test`, và bảo đảm có đủ các ca sau (tên test là chuỗi dưới đây; mỗi ca tạo `G` và store mới):
  - `lần đầu gửi đủ các trang và cột Mã/Xóa/Sửa lúc/Ghi chú đồng bộ` — các trang `Chu kỳ, Lĩnh vực, Cài đặt, Mục tiêu, Nhiệm vụ 12 tuần, Nhiệm vụ tuần, Việc ngày, Ghi chú ngày, Review tuần, Tổng quan, Tuần, Hướng dẫn` có; `G.headers('Mục tiêu')[0] === 'Mã'`; `G.rows('Mục tiêu').length === 2`.
  - `Sheet sửa, máy không sửa → máy nhận` — `await G.edit('Mục tiêu', G.find('Mục tiêu','Mục tiêu','Dự án A'), 'Mục tiêu', 'Dự án B')`, đồng bộ → `store.goals(cy.id).map(g => g.name)` có `'Dự án B'`, không có `'Dự án A'`; `report.fromSheet === 1`.
  - `máy sửa, Sheet không sửa → Sheet nhận` — sửa tên mục tiêu trong store → sau đồng bộ `G.find('Mục tiêu','Mục tiêu', tênMới) > 0`.
  - `cả hai sửa → Sửa lúc sau cùng thắng` — sửa trong máy, rồi `G.edit` (sau) → bản Sheet thắng, `report.overwrittenPhone === 1`; ca ngược lại (Sheet sửa trước, máy sửa sau) → máy thắng, `overwrittenSheet === 1`.
  - `đánh x ở cột Xóa → máy xóa, dòng rơi khỏi Sheet` — chạy cho cả `'x'` và `'Xóa'`; mục tiêu "Dự án A" và nhiệm vụ con biến khỏi store và khỏi `G.rows`.
  - `máy xóa → dòng bị bỏ khỏi Sheet`.
  - `xóa hẳn dòng trên Sheet bằng tay → máy ghi lại` — `G.deleteRow(...)` rồi đồng bộ → dòng có lại trên Sheet, store không đổi.
  - `dòng sai → giữ trên Sheet, Ghi chú đồng bộ có lý do` — sửa ô `Bắt đầu` của một dòng Việc ngày thành `'25:99'` → `report.rejected.length === 1`, dòng vẫn còn, `G.get(..., 'Ghi chú đồng bộ')` chứa `'HH:MM'`.
  - `trang thiếu cột cốt lõi → bỏ qua cả trang` — xóa cột `Mục tiêu` khỏi tiêu đề trang Mục tiêu → `report.ignoredSheets` deepEqual `['Mục tiêu']`, store giữ 2 mục tiêu.
  - `máy mới chưa có mốc → Sheet thắng` — máy A đồng bộ; sửa tên trên Sheet; máy B nạp cùng dữ liệu bằng `importAll(A.exportAll())` rồi đồng bộ → B mang tên trên Sheet.
  - `danh sách chọn đúng cột` — sau lần đầu, `G.validation('Mục tiêu', G.col('Mục tiêu','Nhóm') + 1)` deepEqual `['Công ty', 'Cá nhân']`, và cột `Mục tiêu` không có validation.

- [ ] **Step 6: Chạy** — Run: `npm test` — Expected: PASS. Ca nào FAIL vì hành vi app thật khác mục 4 của spec: **không** sửa app trong task này; đánh `test.todo` kèm lý do và báo trong báo cáo task.

- [ ] **Step 7: Commit**
```bash
git add tests/
git commit -m "test: giả lập Google Sheets (tự đổi kiểu, data validation) và test đồng bộ hai chiều Kế hoạch với Plan.gs"
```

### Task 3: Test engine Chi tiêu

**Files:**
- Create: `tests/chi-engine.test.mjs`

**Interfaces:**
- Consumes: `mkChiStore` (Task 1); `createEngine(store, { today: () => string })` → `{ call(action, payload): Promise<{ok, ...}> }`, `periodList(store)`, `ensurePeriods(store, ymd)` từ `chi/engine.js`; `monday5(y, m)` từ `chi/dates.js`.

- [ ] **Step 1: Viết test** (giá trị đã đo trên mã hiện tại, `today = '2026-12-15'`):
```js
test('kỳ bắt đầu Thứ Hai gần ngày 5', () => { assert.equal(monday5(2026, 12), '2026-12-07'); assert.equal(monday5(2027, 1), '2027-01-04'); });
test('thêm khoản chi tự tạo kỳ thiếu', async () => {
  /* add {date:'2026-12-08', cat:'Ăn trưa', amount:50} → periodList(s)[0] có id '2026-12', start '2026-12-07', end '2027-01-03', weeks 4, auto true */
});
test('lọ: Lọ 5 = Thu − Lọ 1..4; Còn lại = đầu + phân bổ − chi; chuyển khoản không tính chi', async () => {
  // add Lương 10000 ngày 2026-12-01 (tháng dương lịch 12, trước ngày bắt đầu kỳ vẫn tính thu)
  // add Ăn trưa 50 (2026-12-08), TD 200 (2026-12-09), transfer VTM→VCB 1000 (2026-12-09)
  // allocate {month:'2026-12', c:3000, e:1000, g:1000, i:2000} → rest === 3000
  // balances().jars.map(j => j.value) deepEqual [2950, 800, 1000, 3000]
});
test('allocate không có lọ nào bị từ chối', async () => { /* → {ok:false, error:'Nhập ít nhất một lọ'} */ });
test('số dư tài khoản tính theo lúc ghi, không theo ngày chi', async () => {
  // setAccount('VTM', 500), setAccount('VCB', 100); đợi 5 ms
  // add Ăn tối 30 ngày 2026-11-01 (ngày cũ nhưng ghi sau lúc đặt) ; transfer VTM→VCB 70
  // accounts(): VTM value 400 (move -100), VCB value 170 (move 70)
  // khoản ghi TRƯỚC lúc đặt số dư không làm đổi value
});
test('quỹ: tạo, nạp, rút, hủy giao dịch', async () => { /* fundCreate, fundAdd +500, fundAdd -120 → fundRows balance 380; fundVoid giao dịch -120 → 500 */ });
```
  Tên tham số của `fundCreate`/`fundAdd`/`fundVoid`: đọc `chi/engine.js:189-215`.

- [ ] **Step 2: Chạy** — Run: `node --test tests/chi-engine.test.mjs` — Expected: PASS (đây là test bao quanh mã đang chạy; FAIL nghĩa là giá trị trên sai so với mã → đo lại và báo, không sửa engine).

- [ ] **Step 3: Commit**
```bash
git add tests/chi-engine.test.mjs
git commit -m "test: engine Chi tiêu (kỳ, lọ, tài khoản, chuyển khoản, quỹ)"
```

### Task 4: Đồng bộ Chi tiêu với `Chi.gs` giả lập

**Files:**
- Create: `tests/chi-sync.test.mjs`

**Interfaces:**
- Consumes: `makeGoogle({ script: 'Chi' })` (Task 2), `mkChiStore` (Task 1), `syncNow(store, conn, today, fetchFn, sleepFn, opts)` từ `chi/sync.js`, `createEngine` (Task 3).

- [ ] **Step 1: Viết test** (store có 3 khoản như Task 3, `today = '2026-12-15'`):
  - `lần đầu tạo các trang sửa được và trang Kỳ` — có `Nhật ký, Chia lọ, Tài khoản, Quỹ, Giao dịch quỹ, Kỳ`; `G.rows('Nhật ký').length === 3`.
  - `mã kỳ ở cột A trang Kỳ là chữ` — mọi ô cột 1 từ dòng 5 trở đi của trang `Kỳ` khác rỗng có `typeof === 'string'` và khớp `/^\d{4}-\d{2}$/`; `G.format('Kỳ', 1, 5) === '@'`.
  - `cột Ngày là ngày thật, cột Số tiền là số` — ô `Ngày` của Nhật ký `instanceof Date`, ô `Số tiền (nghìn, âm = chi)` `typeof === 'number'` và bằng `-50` ở dòng Ăn trưa.
  - `ghi chú giống ngày giữ nguyên chữ` (Review Focus 3) — khoản có `note: '2026-11'` và khoản có `note: '100'`; sau đồng bộ, sửa một ô khác trên Sheet rồi đồng bộ lần hai → `store.entries()` vẫn có note `'2026-11'` và `'100'` (chuỗi).
  - `sửa số tiền trên Sheet → máy nhận` — `G.edit('Nhật ký', row, 'Số tiền (nghìn, âm = chi)', -60)` → khoản Ăn trưa có `amount === -60`.
  - `thêm dòng trên Sheet (Mã trống) → máy nhận, Sheet được điền Mã` — `G.addRow('Nhật ký', { 'Ngày': '2026-12-10', 'Mục': 'Nước', 'Số tiền (nghìn, âm = chi)': '-15' })` → store có 4 khoản; ô Mã của dòng đó khác rỗng.
  - `Sheet chưa có múi giờ → script tự đặt` — `makeGoogle({ script: 'Chi', tz: '' })`, đồng bộ không lỗi.
  - `danh sách chọn đúng cột` — `G.validation('Nhật ký', G.col('Nhật ký','Mục') + 1)` chứa `'Ăn trưa'` và `'Chuyển khoản'`; cột `Tài khoản` có `['VTM','VCB']`.

- [ ] **Step 2: Chạy** — Run: `node --test tests/chi-sync.test.mjs` — Expected: PASS. Nếu bộ giả lập thiếu API mà `Chi.gs` dùng thì bổ sung vào `fake-google.mjs` (không sửa `Chi.gs` trong task này).

- [ ] **Step 3: Commit**
```bash
git add tests/
git commit -m "test: đồng bộ Chi tiêu với Chi.gs giả lập (mã kỳ là chữ, kiểu cột, tự đặt múi giờ)"
```

### Task 5: Chạy test trên GitHub Actions

**Files:**
- Create: `.github/workflows/test.yml`

- [ ] **Step 1: Viết workflow** — tên `Test`; chạy khi `push` (mọi nhánh) và `pull_request`; một job `ubuntu-latest`: `actions/checkout@v4`, `actions/setup-node@v4` với `node-version: 22`, `npm test`. Không cần `npm install` (không có phụ thuộc).

- [ ] **Step 2: Kiểm tra cú pháp tại chỗ** — Run: `python3 -c "import yaml,sys;yaml.safe_load(open('.github/workflows/test.yml'))"` — Expected: không lỗi. (Chạy thật sẽ thấy khi đẩy lên; đẩy lên chỉ khi người dùng đồng ý.)

- [ ] **Step 3: Commit**
```bash
git add .github/workflows/test.yml
git commit -m "ci: chạy npm test khi đẩy mã"
```

### Task 6: Sửa 3c — dòng đánh Xóa mà máy chưa từng có

**Files:**
- Modify: `plan/mirror.js:281-289` (bước 1 của `merge`)
- Test: `tests/plan-sync.test.mjs`, `tests/chi-sync.test.mjs`

**Interfaces:**
- Consumes: `makeGoogle`, `mkPlanStore`, `seedPlan`, `mkChiStore`.
- Produces: không đổi chữ ký. `merge(...)` sau sửa: dòng có Xóa mà mã trống, mã sai dạng, hoặc mã không có trong máy → `row.handled = 'deleted'`, **không** tăng `rep.deleted`, không vào `rep.rejected`.

- [ ] **Step 1: Viết test hỏng**
```js
test('dòng có mã lạ, nội dung sai, đánh Xóa → rơi khỏi Sheet, không bị từ chối', async () => {
  // sau lần đầu: G.addRow('Việc ngày', { 'Mã': 'td_khong_co', 'Ngày': '2026-12-09', 'Bắt đầu': '25:99', 'Xóa': 'x' })
  // đồng bộ → report.rejected deepEqual []; G.find('Việc ngày', 'Mã', 'td_khong_co') === -1
});
test('dòng mới không mã đánh Xóa rơi khỏi Sheet', async () => {
  // G.addRow('Mục tiêu', { 'Mục tiêu': '', 'Xóa': 'Xóa' }) → rejected rỗng; số dòng Mục tiêu vẫn 2
});
```
  Thêm vào `tests/chi-sync.test.mjs`: `dòng Nhật ký mới sai mục đánh Xóa rơi khỏi Sheet` — `G.addRow('Nhật ký', { 'Ngày': '2026-12-10', 'Mục': 'Không có', 'Xóa': 'x' })` → `rejected` rỗng, `G.rows('Nhật ký').length === 3`.

- [ ] **Step 2: Chạy** — Run: `npm test` — Expected: 3 test mới FAIL (`rejected.length === 1`).

- [ ] **Step 3: Sửa bước 1 của `merge`** — trong vòng lặp `if (!row.del) continue;`: nếu `id` rỗng/`null` (kể cả `tryId` ném lỗi hoặc trả `null`) hoặc `!T.get(store, id)` thì `row.handled = 'deleted'; continue;`. Giữ nguyên nhánh xóa thật. Cập nhật chú thích đầu file (dòng "Xóa trong Sheet = …") thêm: "dòng đánh Xóa mà máy không có thì bỏ khỏi Sheet".

- [ ] **Step 4: Chạy** — Run: `npm test` — Expected: PASS hết.

- [ ] **Step 5: Commit**
```bash
git add plan/mirror.js tests/
git commit -m "fix(đồng bộ): dòng đánh Xóa mà máy chưa có thì bỏ khỏi Sheet thay vì báo từ chối mãi (việc 3c)"
```

### Task 7: Sửa 3b — Hoàn tác / Khôi phục / Nhập file không được làm xóa dòng trên Sheet

**Files:**
- Modify: `plan/store.js:372-397` (`importAll`, `setSafety`)
- Modify: `chi/store.js:167-187` (`importAll`, `setSafety`)
- Modify: `plan/sync.js` (`makeSyncNow`: lưu mốc vào bản an toàn; `undoLastSync`; `restore`)
- Modify: `chi/sync.js` (bỏ bản sao `undoLastSync`, dùng lại của `plan/sync.js`; `restore`)
- Modify: `plan/ui/settings.js:22` và `:68` (nút + hộp xác nhận)
- Modify: `plan/lang-en.js` (bản dịch cho chữ mới)
- Modify: `plan/schema.js` (`APP_BUILD = 40`), `sw.js` (`VERSION = 'quanly-v41'`)
- Test: `tests/sync-safety.test.mjs` (mới)

**Interfaces:**
- Consumes: `makeGoogle` (cả `'Plan'` và `'Chi'`), `mkPlanStore`, `seedPlan`, `mkChiStore`.
- Produces (cả hai kho, cùng chữ ký):
  - `store.setSafety(data: string, base: object | null): void` — bản ghi `{ id: 'safety', at, data, base }`.
  - `store.getSafety(): { at, data, base? } | null` (không đổi; bản cũ có thể thiếu `base`).
  - `store.importAll(obj, opts?: { base?: object | null }): Promise<counts>` — sau khi nhập: **xóa** `safety`; nếu `opts.base` là object thì đặt làm mốc, còn lại **xóa** mốc `base`. Giữ nguyên các hành vi khác (đánh dấu `dirty`, giữ `pullcache`).
  - `undoLastSync(store): Promise<string>` (trong `plan/sync.js`, `chi/sync.js` re-export) — `importAll(JSON.parse(sf.data), { base: sf.base ?? null })`, trả `sf.at`.
  - `makeSyncNow`: chụp `base0 = store.getBase()` cùng lúc với `safety`, và gọi `store.setSafety(safety, base0)`.

- [ ] **Step 1: Viết test hỏng** (`tests/sync-safety.test.mjs`; mỗi ca: máy đồng bộ lần đầu, rồi thêm 3 dòng trên Sheet và đồng bộ để máy nhận):
```js
test('hoàn tác lần nhận rồi đồng bộ: 3 dòng vẫn còn trên Sheet', async () => {
  // Kế hoạch: G.addRow('Ghi chú ngày', { 'Mã': '2026-12-0' + k, 'Ghi chú': 'n' + k }) với k = 1..3 → sync → store có 3 ghi chú
  // await undoLastSync(store) → store không còn 3 ghi chú → sync
  // 3 dòng vẫn có trong G.rows('Ghi chú ngày'); report.deleted === 0
});
test('undo với bản an toàn cũ không có mốc (bản 39) không xóa dòng trên Sheet', async () => {
  // như trên nhưng trước khi undo: store.setSafety(store.getSafety().data, undefined) — mô phỏng bản ghi cũ thiếu base
});
test('undo sau lần đồng bộ chỉ gửi vẫn giữ dòng trên Sheet', async () => {
  // nhận 3 dòng (bản an toàn S1) → máy thêm mục tiêu "Mới" → sync (changed=0, S1 giữ nguyên) → undo → sync
  // Sheet vẫn có 3 ghi chú và mục tiêu "Mới"
});
test('khôi phục từ _Sao lưu rồi đồng bộ không xóa dòng trên Sheet', async () => {
  // sau khi nhận 3 dòng: G.addRow thêm dòng thứ 4 trên Sheet (chưa đồng bộ) ; await restore(store, G.conn, G.fetchFn) ; sync
  // Sheet còn đủ 4 ghi chú; store có 4 ghi chú
});
test('nhập file rồi đồng bộ không xóa dòng trên Sheet', async () => {
  // file = bản exportAll() trước khi nhận 3 dòng ; await store.importAll(file) ; sync → Sheet còn 3 ghi chú
});
test('importAll xóa bản an toàn và mốc; importAll với opts.base đặt đúng mốc', async () => {
  // sau importAll(x): getSafety() === null, getBase() === null
  // sau importAll(x, { base: { rows: {}, at: 'A' } }): getBase().at === 'A'
});
test('Chi tiêu: hoàn tác lần nhận rồi đồng bộ, dòng Nhật ký vẫn còn trên Sheet', async () => {
  // makeGoogle({script:'Chi'}); thêm 3 dòng Nhật ký trên Sheet → sync → undoLastSync (import từ chi/sync.js) → sync → G.rows('Nhật ký') vẫn đủ
});
```

- [ ] **Step 2: Chạy** — Run: `node --test tests/sync-safety.test.mjs` — Expected: FAIL ở các ca đồng bộ (dòng bị xóa khỏi Sheet) và ca `importAll`.

- [ ] **Step 3: Sửa kho** — `setSafety(data, base)` và `importAll(obj, opts)` ở `plan/store.js` và `chi/store.js` đúng như **Interfaces**. Xóa mốc/bản an toàn bằng `T.meta.delete(k)` + `adapter.del('meta', k)` (sau `adapter.clear()` chỉ cần không ghi lại). Sửa chú thích dòng `const keep = ...` cho đúng hành vi mới.

- [ ] **Step 4: Sửa đồng bộ** — `plan/sync.js`: `base0` + `setSafety(safety, base0)`; `undoLastSync` như Interfaces; `restore` giữ `store.importAll(JSON.parse(j.backup))` (mặc định bỏ mốc). `chi/sync.js`: `export { undoLastSync } from '../plan/sync.js'` thay cho bản sao; `restore` giữ `importAll` mặc định.

- [ ] **Step 5: Chạy** — Run: `npm test` — Expected: PASS hết (cả test cũ của Task 1–6).

- [ ] **Step 6: Sửa giao diện** — `plan/ui/settings.js`:
  - Nút: dùng nút có chữ thay cho `ib('↶', ...)` (cùng kiểu với các nút chữ khác trong file), chữ `'Hoàn tác lần nhận từ Sheet'`, kèm dòng phụ `'(' + fmtAt(store.getSafety().at) + ')'`.
  - Hộp xác nhận, chữ chính xác: `'Đưa dữ liệu trong máy về trạng thái trước lần nhận từ Sheet lúc ' + fmtAt(store.getSafety().at) + '? Các dòng trên Sheet không bị xóa: nếu chúng vẫn còn trên Sheet, lần đồng bộ sau sẽ nhận lại. Muốn bỏ hẳn thì sửa hoặc đánh Xóa trên Sheet.'`, nút `'Hoàn tác'`.
  - `plan/lang-en.js`: thêm mẫu regex cho chữ nút và hộp xác nhận mới theo cách dòng 140 đang làm; thay mẫu `^Hoàn tác lần nhận từ Sheet gần nhất` cũ. Không dùng dấu nháy đơn.

- [ ] **Step 7: Tăng phiên bản** — `APP_BUILD = 40` (`plan/schema.js`), `VERSION = 'quanly-v41'` (`sw.js`). Không có file app mới nên `FILES` giữ nguyên.

- [ ] **Step 8: Kiểm tra trên trình duyệt** — Run: `python3 -m http.server 8000`, mở `http://localhost:8000/`, nhóm Kế hoạch → ⚙: Console không lỗi; nếu có bản an toàn thì thấy nút chữ "Hoàn tác lần nhận từ Sheet"; đổi sang tiếng Anh thấy bản dịch. (Không có bản an toàn trong máy thử thì ghi rõ là chưa thấy được nút.)

- [ ] **Step 9: Chạy lại** — Run: `npm test` — Expected: PASS.

- [ ] **Step 10: Commit**
```bash
git add plan/ chi/ sw.js tests/
git commit -m "fix(đồng bộ): hoàn tác khôi phục cả mốc gộp; khôi phục/nhập file bỏ mốc để không xóa dòng trên Sheet; nút Hoàn tác có chữ (việc 3b); bản 40"
```

---

**Sau kế hoạch này (không thuộc phạm vi, mỗi việc một kế hoạch riêng):** việc 1 (`clearDataValidations` trong `resetSheet_`, tăng `STYLE_V` — bộ giả lập ở Task 2 đã sẵn sàng để test), việc 2 (lưu và hiện lý do từ chối), việc 3 (nhật ký ghi Sheet), rồi các việc ưu tiên vừa. Đẩy lên `main` và dựng APK chỉ khi người dùng đồng ý.
