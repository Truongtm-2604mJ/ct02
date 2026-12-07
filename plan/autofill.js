// Gợi ý và tạo hàng loạt: từ nhiệm vụ 12 tuần ra nhiệm vụ tuần, từ nhiệm vụ tuần ra việc ngày.
// Quy tắc mới: app KHÔNG tự tạo gì. proposeFill chỉ liệt kê đề xuất, người dùng tích chọn rồi applyFill mới tạo.
//  - Việc ngày được xếp vào MỌI ngày đã chọn của nhiệm vụ (chọn ngày là chính, không còn "số buổi" riêng).
//  - Trùng giờ với việc cùng nhóm cùng ngày: vẫn đề xuất và vẫn tạo được, nhưng gắn cờ để báo đỏ.
//  - Idempotent: việc đã có (cùng nhiệm vụ tuần, cùng ngày) không đề xuất lại; không đụng việc đã sửa hay đã đánh giá.
import { WEEKS } from './schema.js';
import { weekDates, weekOf, weekday, diffDays, addDays, today as todayFn, overlap } from './util.js';
import { isDone } from './score.js';

const fromDate = (cy, week, todayYmd) => { const dates = weekDates(cy.start, week); return { dates, from: diffDays(dates[0], todayYmd) > 0 ? todayYmd : dates[0] }; };

/**
 * Liệt kê đề xuất cho một tuần mà KHÔNG ghi gì.
 * Trả về { weekTasks:[{key,task12Id,name,group}], days:[{key,taskWeekId|null,weekKey|null,task12Id,name,group,date,start,end,clash:[tên]}] }
 */
export function proposeFill(store, cycleId, week, todayYmd) {
  const out = { cycleId, week, weekTasks: [], days: [] };
  const cy = store.cycle(cycleId); if (!cy || cy.closed || week < 1 || week > WEEKS) return out;
  const t = todayYmd || todayFn();
  const { dates, from } = fromDate(cy, week, t);
  const planned = []; // việc đề xuất trước đó, để phát hiện trùng giờ giữa các đề xuất
  for (const t12 of store.tasks12({ cycleId })) {
    if (!t12.active || week < t12.fromWeek || week > t12.toWeek) continue;
    // Nhiệm vụ 12 tuần có thể có nhiều nhiệm vụ tuần nhỏ: gợi ý việc ngày cho từng cái; chưa có cái nào thì gợi ý tạo một cái theo nhiệm vụ 12 tuần.
    const existing = store.tasksWeek({ cycleId, week, task12Id: t12.id });
    for (const tw of (existing.length ? existing : [null])) {
      const src = tw || t12, weekKey = tw ? null : 'w:' + t12.id;
      if (!tw) out.weekTasks.push({ key: weekKey, task12Id: t12.id, name: t12.name, group: t12.group, days: t12.days, start: t12.start, end: t12.end });
      const haveDates = new Set(tw ? store.tasksDay({ taskWeekId: tw.id }).map((d) => d.date) : []);
      for (const date of dates) {
        if (date < from || haveDates.has(date) || !src.days.includes(weekday(date))) continue;
        const clash = store.tasksDay({ date, group: t12.group }).filter((x) => overlap(src.start, src.end, x.start, x.end)).map((x) => x.name || (store.taskWeek(x.taskWeekId) || {}).name || 'Việc khác');
        planned.filter((p) => p.date === date && p.group === t12.group && overlap(src.start, src.end, p.start, p.end)).forEach((p) => clash.push(p.name));
        const item = { key: 'd:' + (tw ? tw.id : 'new:' + t12.id) + ':' + date, taskWeekId: tw ? tw.id : null, weekKey, task12Id: t12.id, name: src.name, group: t12.group, date, start: src.start, end: src.end, clash };
        out.days.push(item); planned.push(item);
      }
    }
  }
  return out;
}

/** Tạo các mục người dùng đã tích. Mục việc ngày thuộc nhiệm vụ tuần mới thì chỉ tạo khi nhiệm vụ tuần đó cũng được tích. */
export function applyFill(store, proposal, selected) {
  const sel = new Set(selected), r = { weekTasks: 0, days: 0, skipped: 0, clashes: 0 };
  const created = new Map();   // weekKey -> id nhiệm vụ tuần vừa tạo
  for (const w of proposal.weekTasks) {
    if (!sel.has(w.key)) continue;
    const t12 = store.task12(w.task12Id); if (!t12) continue;
    try { const rec = store.saveTaskWeek({ task12Id: t12.id, week: proposal.week, name: t12.name, desc: t12.desc, steps: [], days: t12.days, start: t12.start, end: t12.end }); created.set(w.key, rec.id); r.weekTasks++; }
    catch (e) { r.skipped++; }
  }
  for (const d of proposal.days) {
    if (!sel.has(d.key)) continue;
    const twId = d.taskWeekId || created.get(d.weekKey); if (!twId) { r.skipped++; continue; }
    try { store.saveTaskDay({ taskWeekId: twId, date: d.date, start: d.start, end: d.end }); r.days++; if (d.clash.length) r.clashes++; }
    catch (e) { r.skipped++; }
  }
  return r;
}

/** Tiện dụng khi cần tạo hết đề xuất của một tuần (dùng trong kiểm thử và chức năng "Tạo tất cả"). */
export function fillWeek(store, cycleId, week, todayYmd) {
  const p = proposeFill(store, cycleId, week, todayYmd);
  const r = applyFill(store, p, [...p.weekTasks.map((x) => x.key), ...p.days.map((x) => x.key)]);
  return { weekTasks: r.weekTasks, days: { added: r.days, conflicts: p.days.filter((d) => d.clash.length), skipped: r.skipped } };
}
/** Tạo hết đề xuất của tuần chứa hôm nay. */
export function fillToday(store, todayYmd) {
  const t = todayYmd || todayFn(); const cy = store.currentCycle();
  const r = { cycleId: cy ? cy.id : null, week: 0, weekTasks: 0, days: { added: 0, conflicts: [], skipped: 0 } };
  if (!cy || cy.closed) return r;
  const w = weekOf(cy.start, t); r.week = w;
  if (w < 1 || w > WEEKS) return r;
  const f = fillWeek(store, cy.id, w, t); r.weekTasks = f.weekTasks; r.days = f.days; return r;
}

/** Số đề xuất đang chờ cho tuần chứa hôm nay (để hiện biểu ngữ, không tạo gì). */
export function pendingCount(store, todayYmd) {
  const t = todayYmd || todayFn(); const cy = store.currentCycle();
  if (!cy || cy.closed) return 0;
  const w = weekOf(cy.start, t); if (w < 1 || w > WEEKS) return 0;
  const p = proposeFill(store, cy.id, w, t);
  return p.weekTasks.length + p.days.length;
}

/**
 * Việc tuần trước chưa xong (chưa đạt 100%) hoặc chưa có đủ ngày: gợi ý chuyển sang.
 * Không tự thêm, chỉ trả danh sách để giao diện hỏi.
 */
export function carryOver(store, cycleId, week) {
  if (week <= 1) return [];
  const out = [];
  for (const tw of store.tasksWeek({ cycleId, week: week - 1 })) {
    const days = store.tasksDay({ taskWeekId: tw.id });
    const missing = days.filter((d) => !isDone(d) && d.percent != null).length + Math.max(0, tw.days.length - days.length);
    if (missing > 0) out.push({ taskWeekId: tw.id, name: tw.name, group: tw.group, missing });
  }
  return out;
}
export { addDays };
