import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../plan/store.js';
import { memoryAdapter } from '../plan/db.js';
import * as sc from '../plan/score.js';
import * as af from '../plan/autofill.js';
import { chain, children, parse, route } from '../plan/router.js';
import * as U from '../plan/util.js';
// util
await test('weekday: 07/12/2026 là Thứ Hai, 13/12 là Chủ nhật', () => { assert.ok(U.weekday('2026-12-07') === 1 && U.weekday('2026-12-13') === 7); });
await test('mondayOf', () => { assert.ok(U.mondayOf('2026-12-13') === '2026-12-07' && U.mondayOf('2026-12-07') === '2026-12-07'); });
await test('weekOf', () => { assert.ok(U.weekOf('2026-12-07', '2026-12-06') === 0 && U.weekOf('2026-12-07', '2026-12-07') === 1 && U.weekOf('2026-12-07', '2026-12-14') === 2); });
await test('addDays qua năm, ngày không tồn tại', () => { assert.ok(U.addDays('2026-12-31', 1) === '2027-01-01' && U.isDate('2027-02-29') === false); });
await test('slotCount', () => { assert.ok(U.slotCount('08:30', '10:30', 30) === 4 && U.slotCount('21:00', '21:20', 30) === 1 && U.slotCount('10:00', '09:00', 30) === 0); });
await test('overlap: sát nhau không tính trùng', () => { assert.ok(U.overlap('08:30', '10:00', '09:30', '11:00') && !U.overlap('08:30', '09:30', '09:30', '10:00')); });

const s = createStore(memoryAdapter()); await s.load();
s.saveLife({ areas: [{ name: 'Sức khỏe' }] });
const cy = s.createCycle({ start: '2026-12-07' });
const gc = s.saveGoal({ cycleId: cy.id, group: 'company', name: 'Dự án A' });
const gp = s.saveGoal({ cycleId: cy.id, group: 'personal', name: 'Khỏe', areaId: s.life().areas[0].id });
const tc = s.saveTask12({ goalId: gc.id, kind: 'weekly', name: 'Đặc tả', days: [1, 2, 3, 4, 5], sessions: 3, start: '08:30', end: '10:30', fromWeek: 1, toWeek: 2 });
const th = s.saveTask12({ goalId: gp.id, kind: 'habit', name: 'Thiền', days: [1, 2, 3, 4, 5, 6, 7], start: '21:00', end: '21:30' });
// autofill giữa tuần 1 (thứ Tư 09/12)
const r = af.fillToday(s, '2026-12-09');
await test('fillToday: tạo 2 nhiệm vụ tuần cho tuần 1', () => { assert.ok(r.week === 1 && r.weekTasks === 2); });
const dc = s.tasksDay({ group: 'company' }), dp = s.tasksDay({ group: 'personal' });
await test('công ty: 3 buổi, bắt đầu từ hôm nay, chỉ Thứ 2–6', () => { assert.ok(dc.length === 3 && dc.map((d) => d.date).join() === '2026-12-09,2026-12-10,2026-12-11'); });
await test('thói quen: từ hôm nay đến Chủ nhật = 5 ngày', () => { assert.ok(dp.length === 5 && dp[0].date === '2026-12-09' && dp[4].date === '2026-12-13'); });
const again = af.fillToday(s, '2026-12-09'); await test('chạy lại không tạo trùng', () => { assert.ok(again.weekTasks === 0 && again.days.added === 0 && s.tasksDay().length === 8); });
// tuần 2: nhiệm vụ 12 tuần còn hiệu lực
const r2 = af.fillWeek(s, cy.id, 2, '2026-12-09'); await test('điền tuần 2 từ đầu tuần (mỗi ngày đã chọn một việc: 3 việc tuần 1 + 5 việc tuần 2)', () => { assert.ok(r2.weekTasks === 2 && s.tasksDay({ group: 'company' }).length === 8); });
const r3 = af.fillWeek(s, cy.id, 3, '2026-12-09'); await test('tuần 3: nhiệm vụ Đặc tả hết hạn, chỉ còn thói quen', () => { assert.ok(r3.weekTasks === 1); });
// chấm điểm
const [a, b, c] = s.tasksDay({ group: 'company', cycleId: cy.id }).filter((d) => d.week === 1);
s.setEvaluation(a.id, 100, 'tốt'); s.setEvaluation(b.id, 75, 'gần'); 
let w1 = sc.weekScore(s.cycle(cy.id), s.tasksDay(), 1, '2026-12-10');
await test('chỉ 100% mới tính xong (75% không tính)', () => { assert.ok(w1.score.company.total === 3 && w1.score.company.done === 1); });
await test('tuần đang chạy, 1/3 < 85% => đang tụt', () => { assert.ok(Math.abs(w1.score.company.rate - 1 / 3) < 1e-9 && w1.status.company === 'dang_tut'); });
await test('cần thêm 2 việc để đạt 85% (ceil(0.85*3)=3)', () => { assert.ok(w1.need.company === 3 - 1); });
s.setEvaluation(b.id, 100, ''); s.setEvaluation(c.id, 100, '');
w1 = sc.weekScore(s.cycle(cy.id), s.tasksDay(), 1, '2026-12-14');
await test('tuần đã qua, 3/3 => đạt', () => { assert.ok(w1.score.company.rate === 1 && w1.status.company === 'dat'); });
await test('cá nhân riêng điểm: chưa xong việc nào => không đạt', () => { assert.ok(w1.status.personal === 'khong_dat' && w1.score.personal.done === 0); });
const w2 = sc.weekScore(s.cycle(cy.id), s.tasksDay(), 2, '2026-12-10'); await test('tuần chưa đến: không có trạng thái', () => { assert.ok(w2.status.company === null); });
const w5 = sc.weekScore(s.cycle(cy.id), s.tasksDay(), 5, '2026-12-10'); await test('không có việc: điểm null, không phải 0%', () => { assert.ok(w5.score.company.rate === null && w5.need.company === 0); });
await test('ngưỡng 85% so sánh chính xác', () => { assert.ok(sc.reached(0.85, 0.85) === true && sc.reached(0.849, 0.85) === false); });
const cs = sc.cycleScore(s.cycle(cy.id), s, '2026-12-14');
await test('cycleScore: tuần đạt, trung bình công ty gộp theo việc (3 xong / 8 việc của tuần 1 và 2)', () => { assert.ok(cs.reached.company === 1 && cs.evaluatedWeeks.company === 1 && cs.avg.company === 3 / 8 && cs.current === 2); });
await test('cycleScore: đếm mục tiêu', () => { assert.ok(cs.goalsTotal === 2 && cs.goalsDone === 0); });
s.saveGoal({ id: gp.id, group: 'personal', name: 'Khỏe', areaId: gp.areaId, metric: 'kg', current: 3, target: 6 });
await test('tiến độ mục tiêu theo số liệu 3/6', () => { assert.ok(sc.goalProgress(s.goal(gp.id), s).metric === 0.5); });
// streak
const pd = s.tasksDay({ group: 'personal' }).filter((d) => d.week === 1).sort((x, y) => (x.date < y.date ? -1 : 1));
pd.slice(0, 3).forEach((d) => s.setEvaluation(d.id, 100, '')); // 09,10,11
await test('streak 3 ngày liên tiếp', () => { assert.ok(sc.streak(s, th.id, '2026-12-11') === 3); });
await test('hôm nay chưa đánh giá không làm đứt chuỗi', () => { assert.ok(sc.streak(s, th.id, '2026-12-12') === 3); });
s.setEvaluation(pd[1].id, 50, ''); await test('một ngày dưới 100% làm đứt chuỗi', () => { assert.ok(sc.streak(s, th.id, '2026-12-11') === 1); });
// xung đột giờ
const t2 = s.saveTask12({ goalId: gc.id, kind: 'weekly', name: 'Họp', days: [3], sessions: 1, start: '09:00', end: '10:00', fromWeek: 1, toWeek: 1 });
const rr = af.fillToday(s, '2026-12-09'); await test('trùng giờ cùng nhóm: vẫn thêm nhưng báo xung đột (hiện dấu ⚠)', () => { assert.ok(rr.days.conflicts.length === 1 && rr.days.conflicts[0].clash.includes('Đặc tả') && rr.days.added === 1); });
// carryOver
s.setEvaluation(a.id, 25, ''); const co = af.carryOver(s, cy.id, 2); await test('gợi ý chuyển việc chưa xong sang tuần sau', () => { assert.ok(co.some((x) => x.name === 'Đặc tả')); });
// router
const tdId = s.tasksDay({ group: 'company' })[0].id; const ch = chain(s, 'taskDay', tdId);
await test('chuỗi liên kết: cuộc sống > mục tiêu > nhiệm vụ 12 tuần > nhiệm vụ tuần > việc ngày', () => { assert.ok(ch.map((x) => x.level).join() === 'life,goal,task12,taskWeek,taskDay'); });
const chp = chain(s, 'goal', gp.id); await test('mục tiêu cá nhân gắn lĩnh vực cuộc sống', () => { assert.ok(chp[0].label === 'Sức khỏe'); });
await test('liên kết xuống: nhiệm vụ 12 tuần -> các tuần', () => { assert.ok(children(s, 'task12', tc.id).length === 2 && children(s, 'goal', gc.id).length === 2); });
await test('router parse/route khớp nhau', () => { assert.ok(JSON.stringify(parse(route.week('cy_1', 3))) === '{"view":"week","cycleId":"cy_1","week":3}' && parse(route.taskDay('x')).level === 'taskDay' && parse('').view === 'today'); });
