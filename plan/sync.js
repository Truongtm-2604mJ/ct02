// Đồng bộ hai chiều giữa điện thoại và Google Sheet (xem mirror.js cho phần gộp). Khôi phục từ Sheet là thao tác riêng, do người dùng chủ động.
import { GROUPS } from './schema.js';
import { WD_SHORT, weekday, fmtDMY } from './util.js';
import { weekScore, cycleScore, goalProgress, isDone } from './score.js';
import { merge, EDIT_SHEETS } from './mirror.js';

export function parseConnection(code) {
  const m = /^(https:\/\/script\.google\.com\/[^\s#]+\/exec)#([A-Za-z0-9_-]{16,})$/.exec(String(code || '').trim());
  return m ? { url: m[1], key: m[2] } : null;
}
export const connKey = 'quanly_plan_conn';

const pc = (r) => (r == null ? '' : Math.round(r * 100) / 100);
/** Dựng bảng giá trị (không công thức) cho từng trang tính. Hàm thuần. */
export function buildSnapshot(store, todayYmd) {
  const life = store.life(), cycles = store.cycles(), areas = new Map(life.areas.map((a) => [a.id, a.name]));
  const S = {};
  S['Cuộc sống'] = [['Tầm nhìn', life.vision], ['', ''], ['Lĩnh vực', 'Mục tiêu dài hạn'], ...life.areas.map((a) => [a.name, a.longGoal])];
  S['Tổng quan'] = [['Chu kỳ', 'Bắt đầu', 'Trạng thái', 'Tuần hiện tại', 'Điểm TB công ty', 'Điểm TB cá nhân', 'Tuần đạt công ty', 'Tuần đạt cá nhân', 'Mục tiêu xong', 'Tổng mục tiêu']];
  S['Tuần'] = [['Chu kỳ', 'Tuần', 'Từ ngày', 'Công ty xong', 'Công ty tổng', 'Công ty %', 'Công ty kết quả', 'Cá nhân xong', 'Cá nhân tổng', 'Cá nhân %', 'Cá nhân kết quả']];
  S['Mục tiêu'] = [['Chu kỳ', 'Nhóm', 'Lĩnh vực', 'Mục tiêu', 'Vì sao', 'Chỉ số', 'Hiện tại', 'Đích', 'Việc ngày xong', 'Việc ngày tổng', 'Đã hoàn thành']];
  S['Nhiệm vụ 12 tuần'] = [['Chu kỳ', 'Nhóm', 'Mục tiêu', 'Nhiệm vụ', 'Loại', 'Từ tuần', 'Đến tuần', 'Ngày trong tuần', 'Buổi/tuần', 'Bắt đầu', 'Kết thúc', 'Mô tả']];
  S['Nhiệm vụ tuần'] = [['Chu kỳ', 'Tuần', 'Nhóm', 'Nhiệm vụ 12 tuần', 'Nhiệm vụ tuần', 'Buổi/tuần', 'Bắt đầu', 'Kết thúc', 'Mô tả', 'Các bước nhỏ']];
  S['Việc ngày'] = [['Chu kỳ', 'Ngày', 'Thứ', 'Tuần', 'Nhóm', 'Nhiệm vụ tuần', 'Bắt đầu', 'Kết thúc', 'Vòng đã tô', 'Tổng vòng', 'Đánh giá %', 'Xong', 'Feedback']];
  S['Ghi chú ngày'] = [['Ngày', 'Biết ơn', 'Ghi chú', 'Một câu về hôm nay', 'Rảnh từ']];
  S['Review tuần'] = [['Chu kỳ', 'Tuần', 'Làm tốt', 'Vướng mắc', 'Điều chỉnh']];
  for (const cy of cycles) {
    const cs = cycleScore(cy, store, todayYmd), days = store.tasksDay({ cycleId: cy.id });
    S['Tổng quan'].push([cy.name, cy.start, cy.closed ? 'Đã kết thúc' : 'Đang chạy', cs.current, pc(cs.avg.company), pc(cs.avg.personal), cs.reached.company, cs.reached.personal, cs.goalsDone, cs.goalsTotal]);
    cs.weeks.forEach((w) => {
      if (!w.score.all.total) return;
      const r = (g) => ({ dat: 'Đạt', khong_dat: 'Không đạt', dang_dat: 'Đang đạt', dang_tut: 'Đang tụt' }[w.status[g]] || '');
      S['Tuần'].push([cy.name, w.week, w.dates[0], w.score.company.done, w.score.company.total, pc(w.score.company.rate), r('company'), w.score.personal.done, w.score.personal.total, pc(w.score.personal.rate), r('personal')]);
    });
    store.goals(cy.id).forEach((g) => { const p = goalProgress(g, store); S['Mục tiêu'].push([cy.name, GROUPS[g.group], areas.get(g.areaId) || '', g.name, g.why, g.metric, g.current == null ? '' : g.current, g.target == null ? '' : g.target, p.tasks.done, p.tasks.total, g.done ? 'Có' : '']); });
    const gName = new Map(store.goals(cy.id).map((g) => [g.id, g.name]));
    const t12 = new Map(store.tasks12({ cycleId: cy.id }).map((t) => [t.id, t.name]));
    store.tasks12({ cycleId: cy.id }).forEach((t) => S['Nhiệm vụ 12 tuần'].push([cy.name, GROUPS[t.group], gName.get(t.goalId) || '', t.name, t.kind === 'habit' ? 'Thói quen' : 'Theo tuần', t.fromWeek, t.toWeek, t.days.map((d) => WD_SHORT[d]).join(' '), t.sessions, t.start, t.end, t.desc]));
    const twName = new Map();
    store.tasksWeek({ cycleId: cy.id }).forEach((w) => { twName.set(w.id, w.name); S['Nhiệm vụ tuần'].push([cy.name, w.week, GROUPS[w.group], t12.get(w.task12Id) || '', w.name, w.sessions, w.start, w.end, w.desc, w.steps.map((s) => (s.done ? '[x] ' : '[ ] ') + s.text).join('\n')]); });
    days.forEach((d) => S['Việc ngày'].push([cy.name, d.date, WD_SHORT[weekday(d.date)], d.week, GROUPS[d.group], twName.get(d.taskWeekId) || '', d.start, d.end, d.doneSlots.length, d.slots, d.percent == null ? '' : d.percent, isDone(d) ? 'Có' : '', d.feedback]));
    store.reviews(cy.id).sort((a, b) => a.week - b.week).forEach((r) => S['Review tuần'].push([cy.name, r.week, r.good, r.block, r.adjust]));
  }
  store.allNotes().sort((a, b) => (a.id < b.id ? -1 : 1)).forEach((n) => S['Ghi chú ngày'].push([n.id, n.gratitude, n.notes, n.oneSentence, n.freeFrom || '']));
  return S;
}

/** Gói dữ liệu gửi lên: bảng hiển thị + bản sao lưu JSON để khôi phục. */
export function buildPayload(store, todayYmd) {
  return { action: 'snapshot', sheets: buildSnapshot(store, todayYmd), backup: JSON.stringify(store.exportAll()), at: new Date().toISOString() };
}

// ---- gọi Apps Script ----
const TIMEOUT_MS = 100000;   // Apps Script lần đầu dựng định dạng có thể mất hơn một phút
// Nén gói gửi lên (gzip rồi base64). Trình duyệt không hỗ trợ hoặc gói nhỏ thì gửi thường.
const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
async function gz(text) {
  const cs = new CompressionStream('gzip'), w = cs.writable.getWriter(); w.write(new TextEncoder().encode(text)); w.close();
  return toB64(new Uint8Array(await new Response(cs.readable).arrayBuffer()));
}
async function call(conn, body, fetchFn, compress) {
  const f = fetchFn || (typeof fetch === 'function' ? fetch : null); if (!f) throw new Error('Thiết bị không hỗ trợ kết nối mạng.');
  const ms = conn.timeoutMs || TIMEOUT_MS, ctl = typeof AbortController === 'function' ? new AbortController() : null;
  let timer = null, timedOut = false;
  const guard = new Promise((_, rej) => { timer = setTimeout(() => { timedOut = true; if (ctl) ctl.abort(); rej(new Error('timeout')); }, ms); });
  let res, j, payload = JSON.stringify(Object.assign({ key: conn.key }, body));
  try {
    if (compress && typeof CompressionStream === 'function' && payload.length > 4000) payload = JSON.stringify({ key: conn.key, gz: await gz(JSON.stringify(body)) });
    res = await Promise.race([f(conn.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: payload, signal: ctl ? ctl.signal : undefined }), guard]);
    j = await Promise.race([res.json(), guard]);
  } catch (e) {
    if (timedOut) { const err = new Error('Google trả lời quá lâu (hơn ' + Math.round(ms / 1000) + ' giây). Đợi một chút rồi thử lại.'); err.code = 'timeout'; throw err; }
    if (res) throw new Error('Google trả về nội dung không đọc được. Kiểm tra lại mã kết nối và phiên bản triển khai.');
    throw new Error('Không kết nối được. Kiểm tra mạng rồi thử lại.');
  } finally { clearTimeout(timer); }
  if (!j.ok) { const e = new Error(j.error || 'Google từ chối yêu cầu.'); e.code = j.code || ''; throw e; }
  return j;
}
export const ping = (conn, fetchFn) => call(conn, { action: 'ping' }, fetchFn);
const bar = (r) => { if (r == null || r === '') return ''; const n = Math.round(Math.max(0, Math.min(1, r)) * 10); return '█'.repeat(n) + '░'.repeat(10 - n) + '  ' + Math.round(r * 100) + '%'; };
const NO_WEEKS = Array.from({ length: 12 }, (_, i) => i + 1);
/** Ba trang chỉ để xem: Tổng quan (bảng chu kỳ + điểm theo tuần cho biểu đồ), Tiến độ mục tiêu (thanh tiến độ), Tuần (chi tiết). Chỉ giá trị, không công thức. */
export function buildDerived(store, todayYmd) {
  const all = buildSnapshot(store, todayYmd), cycles = store.cycles();
  const life = store.life(), areas = new Map(life.areas.map((a) => [a.id, a.name]));
  const shown = cycles.filter((c) => !c.closed).slice(-1)[0] || cycles[cycles.length - 1] || null;
  const over = [['Tổng quan kế hoạch 12 tuần'], ['Tính đến ngày ' + fmtDMY(todayYmd) + '. Trang này chỉ để xem, sẽ được ghi đè mỗi lần đồng bộ.'], []];
  const head = all['Tổng quan'][0], rows = all['Tổng quan'].slice(1);
  if (!rows.length) over[2] = ['Chưa có chu kỳ nào. Tạo chu kỳ trong app (hoặc thêm một dòng ở trang "Chu kỳ"), rồi đồng bộ.'];
  over.push(head, ...rows);
  over.push([]);
  over.push(['Điểm theo tuần' + (shown ? ': ' + shown.name : '')]);
  over.push(['Tuần', 'Công ty', 'Cá nhân', 'Ngưỡng công ty', 'Ngưỡng cá nhân']);
  const cs = shown ? cycleScore(shown, store, todayYmd) : null;
  for (const w of NO_WEEKS) {
    const ws = cs && cs.weeks[w - 1];
    const has = (g) => ws && ws.score[g].total > 0 && w <= cs.current;
    over.push(['T' + w, has('company') ? pc(ws.score.company.rate) : '', has('personal') ? pc(ws.score.personal.rate) : '', shown ? shown.thresholds.company : '', shown ? shown.thresholds.personal : '']);
  }
  const goals = [['Chu kỳ', 'Nhóm', 'Lĩnh vực', 'Mục tiêu', 'Việc ngày xong', 'Việc ngày tổng', 'Tiến độ việc', 'Thanh tiến độ việc', 'Chỉ số', 'Hiện tại', 'Đích', 'Thanh tiến độ chỉ số', 'Trạng thái']];
  for (const cy of cycles) for (const g of store.goals(cy.id)) {
    const p = goalProgress(g, store), r = p.tasks.total ? p.tasks.done / p.tasks.total : null;
    goals.push([cy.name, GROUPS[g.group], areas.get(g.areaId) || '', g.name, p.tasks.done, p.tasks.total, r == null ? '' : pc(r), bar(r), g.metric || '', g.current == null ? '' : g.current, g.target == null ? '' : g.target, bar(p.metric), g.done ? 'Đã hoàn thành' : p.tasks.total ? 'Đang làm' : 'Chưa có việc']);
  }
  const tuan = all['Tuần'].map((r, i) => (i === 0 ? r.concat(['Ngưỡng công ty', 'Ngưỡng cá nhân']) : r));
  const th = new Map(cycles.map((c) => [c.name, c.thresholds]));
  for (let i = 1; i < tuan.length; i++) { const t = th.get(tuan[i][0]); tuan[i].push(t ? t.company : '', t ? t.personal : ''); }
  // Trang Cuộc sống: tầm nhìn và các lĩnh vực, kèm tiến độ mục tiêu của chu kỳ đang xem.
  const lifeRows = [['Cuộc sống: kế hoạch tổng thể'], ['Trang này chỉ để xem. Sửa tầm nhìn ở trang "Cài đặt" (dòng Tầm nhìn cuộc sống), sửa lĩnh vực ở trang "Lĩnh vực", hoặc sửa trong app.'], [], ['Tầm nhìn'], [life.vision || 'Chưa có tầm nhìn. Hãy viết ở app (tab Cuộc sống) hoặc ở trang "Cài đặt".'], [], ['Lĩnh vực và mục tiêu dài hạn' + (shown ? ' (tiến độ theo ' + shown.name + ')' : '')],
    ['Lĩnh vực', 'Mục tiêu dài hạn', 'Mục tiêu chu kỳ này', 'Đã hoàn thành', 'Tiến độ việc', 'Thanh tiến độ việc']];
  const gs = shown ? store.goals(shown.id) : [];
  const line = (name, longGoal, list) => {
    let done = 0, total = 0; list.forEach((g) => { const t = goalProgress(g, store).tasks; done += t.done; total += t.total; });
    const r = total ? done / total : null;
    return [name, longGoal, list.length, list.filter((g) => g.done).length, r == null ? '' : pc(r), bar(r)];
  };
  life.areas.forEach((a) => lifeRows.push(line(a.name, a.longGoal, gs.filter((g) => g.areaId === a.id))));
  const orphan = gs.filter((g) => !life.areas.some((a) => a.id === g.areaId));
  if (orphan.length) lifeRows.push(line('Chưa gán lĩnh vực', '', orphan));
  if (lifeRows.length === 8) lifeRows.push(['Chưa có lĩnh vực nào. Thêm ở trang "Lĩnh vực".']);
  return { 'Cuộc sống': lifeRows, 'Tổng quan': over, 'Tiến độ mục tiêu': goals, 'Tuần': tuan };
}
export const guideRows = () => [
  ['Cách dùng các sheet kế hoạch'], [''],
  ['Bạn sửa được ở cả điện thoại và Sheet. Bấm "Đồng bộ ngay" trong app (hoặc đợi app tự đồng bộ) để hai bên khớp nhau.'],
  ['Cột "Mã": do app tạo. Dòng mới tự thêm trong Sheet thì để trống cột Mã, app sẽ điền.'],
  ['Cột "Xóa": điền x (hoặc Có) để xóa dòng đó ở lần đồng bộ sau. Xóa luôn cả các mục cấp dưới. Đừng xóa hẳn dòng bằng tay: dòng sẽ được khôi phục.'],
  ['Cột mục cha (Chu kỳ, Mục tiêu, Nhiệm vụ 12 tuần, Nhiệm vụ tuần): ghi đúng tên như app đang hiển thị, ví dụ "Chu kỳ 1 / Dự án A". Nếu có nhiều mục trùng tên thì điền thêm cột mã.'],
  ['Giờ ghi HH:MM (08:30). Ngày ghi YYYY-MM-DD (2026-12-09). Ngày trong tuần ghi T2 T3 T4 T5 T6 T7 CN. Nhóm ghi Công ty hoặc Cá nhân. Đánh giá % chỉ nhận 0, 25, 50, 75, 100.'],
  ['Vòng đã tô: số thứ tự các vòng đã tô, ví dụ "1 2 4".'],
  ['Trang "Khối thời gian": mỗi tuần một dòng riêng cho mỗi khối. Chu kỳ ghi đúng tên chu kỳ; Tuần từ 1 đến 12; Màu chọn từ danh sách; Ngày ghi T2 T3 T4 T5 T6 T7 CN; giờ ghi HH:MM. Muốn dùng khối cho nhiều tuần: thêm mỗi tuần một dòng, hoặc dùng nút Thêm khối trong app.'],
  ['Trang "Nhật ký": mỗi ngày một bài. Cột Mã (hoặc Ngày viết) là ngày YYYY-MM-DD; Tiêu đề không bắt buộc; Nội dung tối đa 10.000 ký tự. Muốn thêm bài ở Sheet: thêm dòng mới, điền ngày vào cột Ngày viết, rồi viết Nội dung. Bài bị xóa (trong app hoặc bằng cột Xóa) biến khỏi trang này nhưng nằm 30 ngày trong Thùng rác của tab Nhật ký trong app để khôi phục.'],
  ['Cột "Sửa lúc" do Sheet tự điền khi bạn sửa tay, dùng để biết bản nào sửa sau cùng. Cột "Ghi chú đồng bộ" cho biết dòng nào app chưa nhận và vì sao; sửa dòng đó rồi đồng bộ lại.'],
  ['Ba trang "Tổng quan", "Tiến độ mục tiêu" và "Tuần" chỉ để xem (tab màu xanh lá), sẽ bị ghi đè mỗi lần đồng bộ. Các trang còn lại (tab màu cam) là nơi bạn sửa.'],
  [''],
  ['Màu sắc'],
  ['Xanh lá đậm = Đạt. Xanh lá nhạt = Đang đạt (tuần chưa qua mà đang trên ngưỡng). Vàng = Đang tụt. Đỏ = Không đạt. Xám = Đã kết thúc hoặc chưa có việc.'],
  ['Cột xám nhỏ (Mã, Sửa lúc) là cột kỹ thuật, đừng sửa. Dòng gạch xám = đã đánh dấu Xóa. Ô nền đỏ ở "Ghi chú đồng bộ" = dòng app chưa nhận, đọc lý do rồi sửa.']
];

/** Đồng bộ hai chiều: lấy Sheet, gộp vào máy, gửi lại kết quả. Dữ liệu trong máy luôn là bản đối chiếu cuối cùng. */
const LAYOUT = 'v4';   // đổi khi thay bố cục trang xem: buộc ghi lại đầy đủ một lần
const nz = (t) => JSON.stringify([t.headers.map(String), t.rows.map((r) => t.headers.map((_, i) => (r[i] == null ? '' : String(r[i])))) ]);
const sameOne = (a, b) => !!a && !!b && nz(a) === nz(b);
const sameTables = (a, b) => {
  const ka = Object.keys(a || {}).sort(), kb = Object.keys(b || {}).sort();
  return ka.join('|') === kb.join('|') && ka.every((k) => nz(a[k]) === nz(b[k]));
};
/** Dấu vân tay chữ (cùng thuật toán với Plan.gs): để biết bản sao lưu trên Sheet đã khớp chưa mà khỏi gửi lại cả bản. */
export const textHash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16) + ':' + s.length; };
const SCRIPT_LITE = '2026-12-08';   // script từ bản này: có hành động digest, nhận gói nén, giữ bản sao lưu cũ khi app không gửi
const SCRIPT_SLIM = '2026-12-07';   // script từ bản này trở đi nhận gói gửi rút gọn (không kèm bản sao lưu khi không đổi)
/**
 * Tạo hàm đồng bộ cho một nhóm dữ liệu. cfg: { merge(store, pulled, base, now), names, derived(store, today), guide(), layout, lite, slim }.
 * Kế hoạch dùng cấu hình mặc định bên dưới; Chi tiêu dùng cấu hình riêng (finance/sync.js).
 */
export function makeSyncNow(cfg) {
  const EDIT_SHEETS = cfg.names, LAYOUT = cfg.layout, SCRIPT_LITE = cfg.lite, SCRIPT_SLIM = cfg.slim, buildDerived = cfg.derived, guideRows = cfg.guide || (() => undefined);
  const merge = cfg.merge;
  return async function syncNow(store, conn, todayYmd, fetchFn, sleepFn, opts) {
  opts = opts || {};
  const sleep = sleepFn || ((ms) => new Promise((r) => setTimeout(r, ms)));
  let busy = 0;
  try {
    const safety = JSON.stringify(store.exportAll()), base0 = store.getBase(), gen0 = store.gen();
    const st0 = store.syncState(), startDirty = !!st0.dirty;
    let changed = 0, report = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      // Script mới: hỏi mã kiểm tra rất nhỏ trước; Sheet không ai sửa từ lần gửi trước thì dùng bản đã lưu trong máy, khỏi tải lại cả bảng.
      let pulled = null, fromCache = false;
      const cache = store.getPullCache();
      if (attempt === 0 && String(st0.lastVersion || '') >= SCRIPT_LITE && cache && cache.digest && cache.digest === st0.lastDigest) {
        try {
          const dj = await call(conn, { action: 'digest', names: EDIT_SHEETS }, fetchFn);
          if (dj.digest === cache.digest) { pulled = { ok: true, tables: cache.tables, digest: dj.digest, version: dj.version, at: new Date().toISOString() }; fromCache = true; }
        } catch (e) { if (e.code === 'busy' || e.code === 'timeout') throw e; /* script chưa có digest hoặc lỗi lạ: tải đủ như cũ */ }
      }
      if (!pulled) pulled = await call(conn, { action: 'pull', names: EDIT_SHEETS }, fetchFn);
      if (!pulled.tables) throw new Error('Script Google chưa phải bản mới. Hãy dán lại script mới và triển khai phiên bản mới.');
      const now = new Date().toISOString();
      const res = merge(store, pulled, store.getBase(), now);
      changed += res.report.changedPhone; report = res.report;
      const seqAt = store.seq();
      const rp = res.report;
      // Trong lúc chờ, người dùng hoàn tác/nhập/khôi phục: dữ liệu đã bị thay, không ghi mốc của dữ liệu cũ (máy vẫn đánh dấu chưa đồng bộ).
      if (store.gen() !== gen0) { report.superseded = true; return report; }
      // Không có gì đổi ở cả hai bên và trang xem vẫn là của hôm nay: khỏi gửi lại, chỉ xác nhận đã khớp.
      if (!startDirty && attempt === 0 && changed === 0 && rp.fromSheet + rp.created + rp.deleted + rp.overwrittenPhone + rp.overwrittenSheet === 0 && rp.rejected.length === 0
        && st0.lastFull === todayYmd + '|' + LAYOUT && sameTables(pulled.tables, res.tables)) {
        store.setBase(res.base); store.markSynced(now, seqAt);
        store.setSyncField({ lastReport: { at: now, fromSheet: 0, created: 0, deleted: 0, toSheet: 0, overwrittenPhone: 0, overwrittenSheet: 0, rejected: 0, scriptVersion: pulled.version || '' } });
        report.changedPhone = 0; report.skipped = true; return report;
      }
      // Chỉ gửi các bảng thật sự khác Sheet (nhật ký dài không phải gửi lại mỗi lần) và chỉ gửi bản sao lưu khi nó đã đổi.
      // Lần đầu sau khi đổi bố cục hoặc script mới: gửi đủ để Sheet dựng lại định dạng.
      const fullSend = String(st0.lastFull || '').split('|')[1] !== LAYOUT || st0.lastVersion !== (pulled.version || '');
      const sendTables = {}; Object.keys(res.tables).forEach((k) => { if (fullSend || !sameOne(pulled.tables[k], res.tables[k])) sendTables[k] = res.tables[k]; });
      const exp = store.exportAll(), backup = JSON.stringify(exp), bh = textHash(JSON.stringify(exp.tables)), lite = String(pulled.version || '') >= SCRIPT_LITE;
      const slim = String(pulled.version || '') >= SCRIPT_SLIM && st0.lastBackupHash === bh;
      // Script mới: bản sao lưu đầy đủ chỉ gửi mỗi ngày một lần (hoặc khi bấm Đồng bộ ngay); các lần giữa ngày giữ bản cũ trên Sheet.
      const keepBackup = lite && !slim && !opts.manual && st0.lastBackupDay === todayYmd && !!st0.lastBackupHash;
      const payload = { action: 'snapshot', digest: pulled.digest, names: EDIT_SHEETS, tables: sendTables, sheets: buildDerived(store, todayYmd), guide: guideRows(), backupHash: bh, at: now };
      if (lite) payload.wantDigest = true;
      if (keepBackup) payload.keepBackup = true; else if (!slim) payload.backup = backup;
      let snap;
      try {
        try { snap = await call(conn, payload, fetchFn, lite); }
        catch (e) { if (e.code === 'need_backup') { payload.backup = backup; snap = await call(conn, payload, fetchFn, lite); } else throw e; }
      }
      catch (e) {
        if (e.code === 'conflict' && attempt === 0) continue;
        if (e.code === 'busy' && busy < 3) { busy++; await sleep(7000); attempt--; continue; }   // Sheet đang bận với lần đồng bộ trước: đợi rồi thử lại
        throw e;
      }
      if (store.gen() !== gen0) { report.superseded = true; return report; }
      if (changed > 0) store.setSafety(safety, base0);
      store.setBase(res.base);
      store.markSynced(now, seqAt);
      // ghi nhớ bảng vừa gửi và mã kiểm tra mới của Sheet cho lần sau (script mới); script cũ thì bỏ
      let newDigest = '';
      if (lite && snap && snap.digest) { const merged = Object.assign({}, pulled.tables, sendTables); store.setPullCache(snap.digest, merged); newDigest = snap.digest; } else store.clearPullCache();
      const sentBackup = !!payload.backup;
      store.setSyncField({ lastDigest: newDigest, lastBackupDay: sentBackup ? todayYmd : st0.lastBackupDay || '', lastFull: todayYmd + '|' + LAYOUT, lastBackupHash: sentBackup || slim ? bh : st0.lastBackupHash, lastVersion: pulled.version || '', lastReport: { at: now, fromSheet: report.fromSheet, created: report.created, deleted: report.deleted, toSheet: report.toSheet, overwrittenPhone: report.overwrittenPhone, overwrittenSheet: report.overwrittenSheet, rejected: report.rejected.length, ignored: report.ignoredSheets || [], scriptVersion: pulled.version || '' } });
      report.changedPhone = changed; return report;
    }
  } catch (e) { store.markSyncError(e.message); throw e; }
  };
}
export const syncNow = makeSyncNow({ merge: (st, p, b, now) => merge(st, p, b, now), names: EDIT_SHEETS, derived: (st, t) => buildDerived(st, t), guide: () => guideRows(), layout: LAYOUT, lite: SCRIPT_LITE, slim: SCRIPT_SLIM });
export { call };
/** Hoàn tác thay đổi mà lần đồng bộ gần nhất đã nhận về máy. */
export async function undoLastSync(store) {
  const sf = store.getSafety(); if (!sf) throw new Error('Chưa có gì để hoàn tác.');
  await store.importAll(JSON.parse(sf.data), { base: sf.base ?? null }); return sf.at;
}
export async function fetchBackup(conn, fetchFn) { const j = await call(conn, { action: 'restore' }, fetchFn); if (!j.backup) throw new Error('Sheet chưa có bản sao lưu.'); return j; }
export async function restore(store, conn, fetchFn) { const j = await fetchBackup(conn, fetchFn); return store.importAll(JSON.parse(j.backup)); }
