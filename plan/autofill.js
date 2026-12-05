// Tự điền: từ nhiệm vụ 12 tuần sinh nhiệm vụ tuần, từ nhiệm vụ tuần sinh việc ngày.
// Idempotent: chạy lại không tạo trùng, không đụng việc người dùng đã sửa hay đã đánh giá.
import { WEEKS } from './schema.js';
import { weekDates, weekOf, weekday, diffDays, addDays, today as todayFn, overlap } from './util.js';
import { isDone } from './score.js';

/** Tạo nhiệm vụ tuần còn thiếu cho một tuần. Trả về số bản ghi mới. */
export function fillWeekTasks(store, cycleId, week) {
  const cy = store.cycle(cycleId); if (!cy || cy.closed) return 0;
  let n = 0;
  for (const t of store.tasks12({ cycleId })) {
    if (!t.active || week < t.fromWeek || week > t.toWeek) continue;
    if (store.tasksWeek({ cycleId, week, task12Id: t.id }).length) continue;
    store.saveTaskWeek({ task12Id: t.id, week, name: t.name, desc: t.desc, steps: [], sessions: t.sessions, days: t.days, start: t.start, end: t.end });
    n++;
  }
  // đánh dấu auto cho các bản ghi vừa tạo (để biết là app điền, không phải người nhập)
  return n;
}

/**
 * Điền việc ngày cho một tuần.
 *  - fromDate: chỉ điền từ ngày này trở đi (mặc định hôm nay nếu tuần đang chạy, ngày đầu tuần nếu tuần tương lai).
 *  - Việc đã có (cùng nhiệm vụ tuần, cùng ngày) thì giữ nguyên.
 *  - Mỗi nhiệm vụ tuần chỉ cần đủ số buổi (sessions): đã xong / đã có kế hoạch được tính trước, phần thiếu mới thêm.
 *  - Mỗi ngày tối đa một việc cho mỗi nhiệm vụ tuần.
 *  - Tránh trùng giờ với việc cùng nhóm đã có trong ngày; trùng thì bỏ qua và ghi vào conflicts.
 */
export function fillWeekDays(store, cycleId, week, todayYmd) {
  const cy = store.cycle(cycleId); const out = { added: 0, conflicts: [], skipped: 0 };
  if (!cy || cy.closed) return out;
  const t = todayYmd || todayFn();
  const dates = weekDates(cy.start, week);
  const from = diffDays(dates[0], t) > 0 ? t : dates[0];
  for (const tw of store.tasksWeek({ cycleId, week })) {
    const have = store.tasksDay({ taskWeekId: tw.id });
    const haveDates = new Set(have.map((d) => d.date));
    let need = tw.sessions - have.length;
    if (need <= 0) continue;
    for (const date of dates) {
      if (need <= 0) break;
      if (date < from || haveDates.has(date) || !tw.days.includes(weekday(date))) continue;
      const clash = store.tasksDay({ date, group: tw.group }).find((x) => overlap(tw.start, tw.end, x.start, x.end));
      if (clash) { out.conflicts.push({ date, taskWeekId: tw.id, name: tw.name, with: clash.id }); continue; }
      try { store.saveTaskDay({ taskWeekId: tw.id, date, start: tw.start, end: tw.end }); out.added++; need--; haveDates.add(date); }
      catch (e) { out.skipped++; }
    }
  }
  return out;
}

/**
 * Việc tuần trước chưa xong (chưa đạt 100%) mà tuần này nhiệm vụ tuần không còn đủ buổi: gợi ý chuyển sang.
 * Không tự thêm, chỉ trả danh sách để giao diện hỏi.
 */
export function carryOver(store, cycleId, week) {
  if (week <= 1) return [];
  const out = [];
  for (const tw of store.tasksWeek({ cycleId, week: week - 1 })) {
    const days = store.tasksDay({ taskWeekId: tw.id });
    const missing = days.filter((d) => !isDone(d) && d.percent != null).length + Math.max(0, tw.sessions - days.length);
    if (missing > 0) out.push({ taskWeekId: tw.id, name: tw.name, group: tw.group, missing });
  }
  return out;
}

/** Điền toàn bộ cho hôm nay: bảo đảm có nhiệm vụ tuần của tuần hiện tại rồi điền việc ngày. */
export function fillToday(store, todayYmd) {
  const t = todayYmd || todayFn(); const cy = store.currentCycle();
  const r = { cycleId: cy ? cy.id : null, week: 0, weekTasks: 0, days: { added: 0, conflicts: [], skipped: 0 } };
  if (!cy || cy.closed) return r;
  const w = weekOf(cy.start, t); r.week = w;
  if (w < 1 || w > WEEKS) return r;
  r.weekTasks = fillWeekTasks(store, cy.id, w);
  r.days = fillWeekDays(store, cy.id, w, t);
  return r;
}

/** Điền cho một tuần bất kỳ (bấm "Tạo kế hoạch tuần" ở tab Tuần). */
export function fillWeek(store, cycleId, week, todayYmd) {
  const wt = fillWeekTasks(store, cycleId, week);
  const d = fillWeekDays(store, cycleId, week, todayYmd);
  return { weekTasks: wt, days: d };
}
export { addDays };
