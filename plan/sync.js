// Đồng bộ MỘT CHIỀU: điện thoại -> Google Sheet (gương để xem trên máy tính). Điện thoại luôn là bản chính.
// Khôi phục từ Sheet là thao tác riêng, do người dùng chủ động.
import { GROUPS } from './schema.js';
import { WD_SHORT, weekday, fmtDMY } from './util.js';
import { weekScore, cycleScore, goalProgress, isDone } from './score.js';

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
async function call(conn, body, fetchFn) {
  const f = fetchFn || (typeof fetch === 'function' ? fetch : null); if (!f) throw new Error('Thiết bị không hỗ trợ kết nối mạng.');
  let res; try { res = await f(conn.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ key: conn.key }, body)) }); }
  catch (e) { throw new Error('Không kết nối được. Kiểm tra mạng rồi thử lại.'); }
  let j; try { j = await res.json(); } catch (e) { throw new Error('Google trả về nội dung không đọc được. Kiểm tra lại mã kết nối và phiên bản triển khai.'); }
  if (!j.ok) throw new Error(j.error || 'Google từ chối yêu cầu.');
  return j;
}
export const ping = (conn, fetchFn) => call(conn, { action: 'ping' }, fetchFn);
export async function push(store, conn, todayYmd, fetchFn) {
  try { const j = await call(conn, buildPayload(store, todayYmd), fetchFn); store.markSynced(); return j; }
  catch (e) { store.markSyncError(e.message); throw e; }
}
export async function fetchBackup(conn, fetchFn) { const j = await call(conn, { action: 'restore' }, fetchFn); if (!j.backup) throw new Error('Sheet chưa có bản sao lưu.'); return j; }
export async function restore(store, conn, fetchFn) { const j = await fetchBackup(conn, fetchFn); return store.importAll(JSON.parse(j.backup)); }
