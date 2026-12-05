// Tính điểm (hàm thuần, không đụng dữ liệu). Quy tắc đã chốt:
//  - Chỉ việc ngày có đánh giá đúng 100% mới tính là xong.
//  - Điểm = số việc ngày xong / số việc ngày đã lên kế hoạch, tính riêng cho Công ty và Cá nhân.
//  - Tuần đạt khi điểm của nhóm >= ngưỡng (mặc định 85%).
//  - Không có việc nào được lên kế hoạch => điểm null (không phải 0%).
import { GROUP_KEYS, WEEKS } from './schema.js';
import { weekDates, weekOf, addDays, diffDays } from './util.js';

export const isDone = (d) => d.percent === 100;

/** Gộp một danh sách việc ngày thành {total, done, rate}. */
export function tally(days) {
  const total = days.length, done = days.filter(isDone).length;
  return { total, done, rate: total ? done / total : null };
}

/** Điểm theo nhóm: { company:{total,done,rate}, personal:{...}, all:{...} }. */
export function byGroup(days) {
  const o = { all: tally(days) };
  GROUP_KEYS.forEach((g) => { o[g] = tally(days.filter((d) => d.group === g)); });
  return o;
}

export const reached = (rate, threshold) => (rate == null ? null : rate + 1e-9 >= threshold);

/** Điểm một ngày. */
export function dayScore(tasksDay, date) { return byGroup(tasksDay.filter((d) => d.date === date)); }

/** Điểm một tuần của chu kỳ, kèm điểm từng ngày và việc còn thiếu để đạt ngưỡng. */
export function weekScore(cycle, tasksDay, week, todayYmd) {
  const dates = weekDates(cycle.start, week);
  const days = tasksDay.filter((d) => d.cycleId === cycle.id && dates.includes(d.date));
  const sc = byGroup(days);
  const perDay = dates.map((date) => ({ date, score: dayScore(days, date) }));
  const out = { week, dates, perDay, score: sc, status: {}, need: {} };
  const started = todayYmd == null ? true : diffDays(dates[0], todayYmd) >= 0;
  const finished = todayYmd != null && diffDays(dates[6], todayYmd) > 0;
  GROUP_KEYS.forEach((g) => {
    const th = cycle.thresholds[g], s = sc[g];
    const r = reached(s.rate, th);
    // đạt/chưa đạt khi tuần đã qua; "đang đạt/đang tụt" khi tuần đang diễn ra
    out.status[g] = s.total === 0 || !started ? null : finished ? (r ? 'dat' : 'khong_dat') : (r ? 'dang_dat' : 'dang_tut');
    out.need[g] = s.total === 0 ? 0 : Math.max(0, Math.ceil(th * s.total - 1e-9) - s.done); // còn phải xong thêm bao nhiêu việc
  });
  return out;
}

/** Điểm cả chu kỳ: từng tuần, điểm trung bình, số tuần đạt, tiến độ mục tiêu. */
export function cycleScore(cycle, store, todayYmd) {
  const days = store.tasksDay({ cycleId: cycle.id });
  const cur = todayYmd ? Math.min(WEEKS, Math.max(0, weekOf(cycle.start, todayYmd))) : WEEKS;
  const weeks = []; for (let w = 1; w <= WEEKS; w++) weeks.push(weekScore(cycle, days, w, todayYmd));
  const res = { weeks, current: cur, avg: {}, reached: {}, evaluatedWeeks: {} };
  GROUP_KEYS.forEach((g) => {
    // chỉ tính những tuần đã có việc và đã bắt đầu
    const rel = weeks.filter((w) => w.score[g].total > 0 && (!todayYmd || w.week <= cur));
    const done = rel.reduce((a, w) => a + w.score[g].done, 0), total = rel.reduce((a, w) => a + w.score[g].total, 0);
    res.avg[g] = total ? done / total : null;
    res.evaluatedWeeks[g] = rel.filter((w) => w.status[g] === 'dat' || w.status[g] === 'khong_dat').length;
    res.reached[g] = rel.filter((w) => w.status[g] === 'dat').length;
  });
  const gs = store.goals(cycle.id);
  res.goals = gs.map((g) => goalProgress(g, store));
  res.goalsDone = gs.filter((g) => g.done).length;
  res.goalsTotal = gs.length;
  return res;
}

/** Tiến độ một mục tiêu: theo số liệu (hiện tại / đích) nếu có, và theo việc ngày xong. */
export function goalProgress(goal, store) {
  const days = store.tasksDay({ cycleId: goal.cycleId }).filter((d) => d.goalId === goal.id);
  const t = tally(days);
  let metric = null;
  if (goal.target != null && goal.current != null && goal.target !== 0) metric = Math.max(0, Math.min(1, goal.current / goal.target));
  return { goalId: goal.id, done: goal.done, metric, tasks: t };
}

/** Chuỗi ngày liên tiếp (đến hôm nay) mà một nhiệm vụ tuần/thói quen được đánh giá 100%. */
export function streak(store, task12Id, todayYmd) {
  const ws = new Set(store.tasksWeek({ task12Id }).map((w) => w.id));
  const days = store.tasksDay().filter((d) => ws.has(d.taskWeekId) && d.date <= todayYmd);
  const byDate = new Map(); days.forEach((d) => { byDate.set(d.date, (byDate.get(d.date) || false) || isDone(d)); });
  const dates = [...byDate.keys()].sort().reverse(); let n = 0;
  for (const dt of dates) { if (byDate.get(dt)) n++; else if (dt === todayYmd) continue; else break; }
  return n;
}

/** Tiến độ nhiệm vụ 12 tuần/tuần: số việc ngày xong trên số đã lên kế hoạch. */
export function taskProgress(store, level, id) {
  let days;
  if (level === 'task12') days = store.tasksDay().filter((d) => d.task12Id === id);
  else if (level === 'taskWeek') days = store.tasksDay({ taskWeekId: id });
  else if (level === 'goal') days = store.tasksDay().filter((d) => d.goalId === id);
  else days = [];
  return tally(days);
}
export { addDays };
