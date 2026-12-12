import test from 'node:test';
import assert from 'node:assert/strict';
import * as sync from '../plan/sync.js';
import { makeGoogle } from './helpers/fake-google.mjs';
import { mkPlanStore, seedPlan, T } from './helpers/stores.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const run = (store, G, opts) => sync.syncNow(store, G.conn, T, G.fetchFn, () => Promise.resolve(), opts);
const setup = async () => { const G = makeGoogle(), store = await mkPlanStore(), seed = seedPlan(store); return { G, store, ...seed }; };
const goalRow = (G, g) => G.find('Mục tiêu', 'Mã', g.id);
const call = (G, body) => G.fetchFn(G.conn.url, { body: JSON.stringify({ key: G.conn.key, ...body }) }).then((x) => x.json());

// ---------- các ca bắt buộc theo spec ----------
test('lần đầu gửi đủ các trang và cột Mã/Xóa/Sửa lúc/Ghi chú đồng bộ', async () => {
  const { G, store } = await setup();
  const r = await run(store, G);
  for (const n of ['Chu kỳ', 'Lĩnh vực', 'Cài đặt', 'Mục tiêu', 'Nhiệm vụ 12 tuần', 'Nhiệm vụ tuần', 'Việc ngày', 'Ghi chú ngày', 'Review tuần', 'Tổng quan', 'Tuần', 'Hướng dẫn']) assert.ok(G.sh(n), 'thiếu trang ' + n);
  const h = G.headers('Mục tiêu');
  assert.equal(h[0], 'Mã');
  for (const c of ['Xóa', 'Sửa lúc', 'Ghi chú đồng bộ']) assert.ok(h.includes(c), 'thiếu cột ' + c);
  assert.equal(G.rows('Mục tiêu').length, 2);
  assert.equal(G.rows('Việc ngày').length, store.tasksDay().length);
  assert.equal(G.rows('Chu kỳ').length, 1);
  assert.equal(r.fromSheet, 0); assert.equal(r.rejected.length, 0);
  assert.equal(store.syncState().dirty, false); assert.ok(store.getBase());
});

test('đồng bộ lần hai không đổi gì', async () => {
  const { G, store } = await setup();
  await run(store, G);
  const r = await run(store, G);
  assert.equal(r.changedPhone, 0); assert.equal(r.fromSheet, 0); assert.equal(r.created, 0);
});

test('Sheet sửa, máy không sửa → máy nhận', async () => {
  const { G, store, cy } = await setup();
  await run(store, G);
  await G.edit('Mục tiêu', G.find('Mục tiêu', 'Mục tiêu', 'Dự án A'), 'Mục tiêu', 'Dự án B');
  const r = await run(store, G);
  const names = store.goals(cy.id).map((g) => g.name);
  assert.ok(names.includes('Dự án B')); assert.ok(!names.includes('Dự án A'));
  assert.equal(r.fromSheet, 1);
});

test('máy sửa, Sheet không sửa → Sheet nhận', async () => {
  const { G, store, cy, g1 } = await setup();
  await run(store, G);
  store.saveGoal({ id: g1.id, cycleId: cy.id, group: 'company', name: 'Dự án A (đổi tên)' });
  await run(store, G);
  assert.ok(G.find('Mục tiêu', 'Mục tiêu', 'Dự án A (đổi tên)') > 0);
  const tr = G.rows('Nhiệm vụ 12 tuần')[0];
  assert.ok(String(tr[G.col('Nhiệm vụ 12 tuần', 'Mục tiêu')]).includes('Dự án A (đổi tên)'), 'tên mục cha ở bảng con cập nhật theo');
});

test('cả hai sửa → Sửa lúc sau cùng thắng (máy sửa sau)', async () => {
  const { G, store, cy, g1 } = await setup();
  await run(store, G);
  await G.edit('Mục tiêu', goalRow(G, g1), 'Vì sao', 'Sheet sửa trước'); await sleep(8);
  store.saveGoal({ id: g1.id, cycleId: cy.id, group: 'company', name: 'Dự án A', why: 'Máy sửa sau' });
  const r = await run(store, G);
  assert.equal(store.goal(g1.id).why, 'Máy sửa sau');
  assert.equal(G.get('Mục tiêu', goalRow(G, g1), 'Vì sao'), 'Máy sửa sau');
  assert.equal(r.overwrittenSheet, 1);
});

test('cả hai sửa → Sửa lúc sau cùng thắng (Sheet sửa sau)', async () => {
  const { G, store, cy, g1 } = await setup();
  await run(store, G);
  store.saveGoal({ id: g1.id, cycleId: cy.id, group: 'company', name: 'Dự án A', why: 'Máy sửa trước' });
  await G.edit('Mục tiêu', goalRow(G, g1), 'Vì sao', 'Sheet sửa sau');
  const r = await run(store, G);
  assert.equal(store.goal(g1.id).why, 'Sheet sửa sau');
  assert.equal(r.overwrittenPhone, 1);
});

for (const mark of ['x', 'Xóa']) {
  test(`đánh ${mark} ở cột Xóa → máy xóa, dòng rơi khỏi Sheet`, async () => {
    const { G, store, g1 } = await setup();
    await run(store, G);
    assert.ok(store.tasks12({ goalId: g1.id }).length > 0);
    await G.edit('Mục tiêu', goalRow(G, g1), 'Xóa', mark);
    const r = await run(store, G);
    assert.ok(!store.goal(g1.id));
    assert.equal(store.tasks12({ goalId: g1.id }).length, 0);
    assert.equal(r.deleted, 1);
    assert.equal(goalRow(G, g1), -1);
    assert.ok(G.rows('Nhiệm vụ 12 tuần').every((x) => x[G.col('Nhiệm vụ 12 tuần', 'Nhiệm vụ')] !== 'Viết đặc tả'));
  });
}

test('máy xóa → dòng bị bỏ khỏi Sheet', async () => {
  const { G, store } = await setup();
  await run(store, G);
  const t = store.tasksDay()[0]; store.remove('taskDay', t.id);
  await run(store, G);
  assert.equal(G.find('Việc ngày', 'Mã', t.id), -1);
});

test('xóa hẳn dòng trên Sheet bằng tay → máy ghi lại', async () => {
  const { G, store, g1 } = await setup();
  await run(store, G);
  G.deleteRow('Mục tiêu', goalRow(G, g1));
  assert.equal(goalRow(G, g1), -1);
  await run(store, G);
  assert.ok(store.goal(g1.id));
  assert.ok(goalRow(G, g1) > 0);
  assert.equal(store.goals(store.goal(g1.id).cycleId).length, 2);
});

test('dòng sai → giữ trên Sheet, Ghi chú đồng bộ có lý do', async () => {
  const { G, store } = await setup();
  await run(store, G);
  const d = store.tasksDay()[0], row = G.find('Việc ngày', 'Mã', d.id);
  await G.edit('Việc ngày', row, 'Bắt đầu', '25:99');
  const r = await run(store, G);
  assert.equal(r.rejected.length, 1);
  const row2 = G.find('Việc ngày', 'Mã', d.id);
  assert.ok(row2 > 0);
  assert.ok(String(G.get('Việc ngày', row2, 'Ghi chú đồng bộ')).includes('Bắt đầu'));
  assert.equal(store.taskDay(d.id).start, d.start);
  assert.equal(G.rows('Việc ngày').filter((x) => x[0] === d.id).length, 1, 'không nhân đôi dòng lỗi');
});

test('trang thiếu cột cốt lõi → bỏ qua cả trang', async () => {
  const { G, store, cy } = await setup();
  await run(store, G);
  const sh = G.sh('Mục tiêu'), c = G.col('Mục tiêu', 'Mục tiêu');
  sh.getRange(1, c + 1).setValue('Tên khác');
  const r = await run(store, G);
  assert.deepEqual(r.ignoredSheets, ['Mục tiêu']);
  assert.equal(store.goals(cy.id).length, 2);
});

test('máy mới chưa có mốc → Sheet thắng', async () => {
  const { G, store, cy } = await setup();
  await run(store, G);
  await G.edit('Mục tiêu', G.find('Mục tiêu', 'Mục tiêu', 'Dự án A'), 'Mục tiêu', 'Tên trên Sheet');
  const B = await mkPlanStore(); await B.importAll(JSON.parse(JSON.stringify(store.exportAll())));
  assert.ok(B.goals(cy.id).some((g) => g.name === 'Dự án A'));
  await run(B, G);
  assert.ok(B.goals(cy.id).some((g) => g.name === 'Tên trên Sheet'));
  assert.ok(!B.goals(cy.id).some((g) => g.name === 'Dự án A'));
});

test('danh sách chọn đúng cột', async () => {
  const { G, store } = await setup();
  await run(store, G);
  assert.deepEqual(G.validation('Mục tiêu', G.col('Mục tiêu', 'Nhóm') + 1), ['Công ty', 'Cá nhân']);
  assert.equal(G.validation('Mục tiêu', G.col('Mục tiêu', 'Mục tiêu') + 1), null);
});

// ---------- ca chuyển từ bộ test cũ ----------
test('sửa ô số/văn bản ở Sheet về máy; cột Sửa lúc được xóa sau đồng bộ', async () => {
  const { G, store, g1 } = await setup();
  await run(store, G);
  const gr = goalRow(G, g1);
  await G.edit('Mục tiêu', gr, 'Vì sao', 'Để lên chức'); await G.edit('Mục tiêu', gr, 'Hiện tại', 3);
  const r = await run(store, G);
  assert.equal(store.goal(g1.id).why, 'Để lên chức'); assert.equal(store.goal(g1.id).current, 3); assert.equal(r.fromSheet, 1);
  assert.equal(G.get('Mục tiêu', goalRow(G, g1), 'Sửa lúc'), '');
});

test('dòng mới trong Sheet: tạo mục tiêu, điền mã; nhiệm vụ 12 tuần mới tham chiếu mục cha theo tên', async () => {
  const { G, store, cy } = await setup();
  await run(store, G);
  G.addRow('Mục tiêu', { 'Chu kỳ': 'Chu kỳ 1', 'Nhóm': 'Cá nhân', 'Lĩnh vực': 'Sức khỏe', 'Mục tiêu': 'Chạy 10km', 'Đích': '10', 'Chỉ số': 'km' });
  const r4 = await run(store, G), ng = store.goals(cy.id).find((g) => g.name === 'Chạy 10km');
  assert.ok(ng); assert.equal(ng.group, 'personal'); assert.ok(ng.areaId); assert.equal(ng.target, 10); assert.equal(r4.created, 1);
  assert.equal(G.get('Mục tiêu', G.find('Mục tiêu', 'Mục tiêu', 'Chạy 10km'), 'Mã'), ng.id);
  G.addRow('Nhiệm vụ 12 tuần', { 'Mục tiêu': 'Chu kỳ 1 / Chạy 10km', 'Loại': 'Theo tuần', 'Nhiệm vụ': 'Chạy bộ', 'Từ tuần': 1, 'Đến tuần': 12, 'Ngày': 'T2 T4 T6', 'Buổi/tuần': 3, 'Bắt đầu': '5:30', 'Kết thúc': '06:30' });
  const r5 = await run(store, G), nt = store.tasks12({ goalId: ng.id })[0];
  assert.deepEqual(r5.rejected, []);
  assert.ok(nt); assert.equal(nt.name, 'Chạy bộ'); assert.equal(nt.start, '05:30'); assert.deepEqual(nt.days, [1, 3, 5]); assert.equal(nt.group, 'personal');
});

test('đổi nhóm bị chặn khi mục tiêu đã có nhiệm vụ; sửa lại đúng thì được nhận và hết ghi chú lỗi', async () => {
  const { G, store, g1 } = await setup();
  await run(store, G);
  await G.edit('Mục tiêu', goalRow(G, g1), 'Nhóm', 'Linh tinh');
  const r1 = await run(store, G), row = goalRow(G, g1);
  assert.equal(r1.rejected.length, 1); assert.equal(store.goal(g1.id).group, 'company');
  assert.ok(String(G.get('Mục tiêu', row, 'Ghi chú đồng bộ')).includes('Nhóm')); assert.equal(G.get('Mục tiêu', row, 'Nhóm'), 'Linh tinh');
  await G.edit('Mục tiêu', row, 'Nhóm', 'Cá nhân'); await G.edit('Mục tiêu', row, 'Mục tiêu', 'Dự án A (cá nhân)');
  const r2 = await run(store, G);
  assert.equal(store.goal(g1.id).group, 'company'); assert.equal(r2.rejected.length, 1);
  await G.edit('Mục tiêu', goalRow(G, g1), 'Nhóm', 'Công ty');
  const r3 = await run(store, G);
  assert.equal(store.goal(g1.id).name, 'Dự án A (cá nhân)'); assert.equal(r3.rejected.length, 0);
  assert.equal(G.get('Mục tiêu', goalRow(G, g1), 'Ghi chú đồng bộ'), '');
});

test('việc ngày: đánh giá, vòng đã tô, feedback ở Sheet về máy; 60% bị từ chối; ngày dạng Date', async () => {
  const { G, store } = await setup();
  await run(store, G);
  const d1 = store.tasksDay({ group: 'company' })[0], at = () => G.find('Việc ngày', 'Mã', d1.id);
  await G.edit('Việc ngày', at(), 'Đánh giá %', 100); await G.edit('Việc ngày', at(), 'Vòng đã tô', '1 2'); await G.edit('Việc ngày', at(), 'Feedback', 'Xong tốt');
  await run(store, G);
  const n = store.taskDay(d1.id);
  assert.equal(n.percent, 100); assert.deepEqual(n.doneSlots, [0, 1]); assert.equal(n.feedback, 'Xong tốt');
  assert.equal(G.get('Việc ngày', at(), 'Xong'), 'Có');
  await G.edit('Việc ngày', at(), 'Đánh giá %', 60);
  const r = await run(store, G);
  assert.equal(r.rejected.length, 1); assert.equal(store.taskDay(d1.id).percent, 100);
  await G.edit('Việc ngày', at(), 'Đánh giá %', 100); await run(store, G);
  await G.edit('Việc ngày', at(), 'Ngày', new Date('2026-12-10T00:00:00Z')); await run(store, G);
  assert.equal(store.taskDay(d1.id).date, '2026-12-10');
});

test('ghi chú ngày, review tuần, cài đặt, các bước của nhiệm vụ tuần sửa ở Sheet', async () => {
  const { G, store, cy } = await setup();
  await run(store, G);
  G.addRow('Ghi chú ngày', { 'Mã': '2026-12-09', 'Biết ơn': 'gia đình', 'Một câu về hôm nay': 'tốt', 'Rảnh từ': '22:00' });
  G.addRow('Review tuần', { 'Chu kỳ': 'Chu kỳ 1', 'Tuần': 1, 'Làm tốt': 'đúng giờ' });
  await G.edit('Cài đặt', G.find('Cài đặt', 'Mã', 'slotMinutes'), 'Giá trị', 45);
  const wk = store.tasksWeek()[0];
  await G.edit('Nhiệm vụ tuần', G.find('Nhiệm vụ tuần', 'Mã', wk.id), 'Các bước', '[x] Thu thập\n[ ] Vẽ luồng');
  const r = await run(store, G);
  assert.deepEqual(r.rejected, []);
  assert.equal(store.note('2026-12-09').gratitude, 'gia đình'); assert.equal(store.note('2026-12-09').freeFrom, '22:00');
  assert.equal(store.review(cy.id, 1).good, 'đúng giờ');
  assert.equal(store.settings().slotMinutes, 45);
  const w2 = store.taskWeek(wk.id);
  assert.equal(w2.steps.length, 2); assert.equal(w2.steps[0].done, true); assert.equal(w2.steps[1].done, false);
  const sid = w2.steps[0].id;
  await G.edit('Nhiệm vụ tuần', G.find('Nhiệm vụ tuần', 'Mã', wk.id), 'Các bước', '[x] Thu thập\n[x] Vẽ luồng\n[ ] Viết'); await run(store, G);
  assert.equal(store.taskWeek(wk.id).steps[0].id, sid); assert.equal(store.taskWeek(wk.id).steps.length, 3);
});

test('mục cha đổi tên ở máy, dòng con sửa ở Sheet vẫn được nhận', async () => {
  const { G, store, cy } = await setup();
  await run(store, G);
  const t12 = store.tasks12({ cycleId: cy.id })[0], trow = G.find('Nhiệm vụ tuần', 'Mã', store.tasksWeek({ task12Id: t12.id })[0].id);
  await G.edit('Nhiệm vụ tuần', trow, 'Mô tả', 'mô tả mới');
  store.saveTask12({ id: t12.id, goalId: t12.goalId, kind: t12.kind, name: 'Đặc tả (đổi tên)', days: t12.days, sessions: t12.sessions, start: t12.start, end: t12.end, fromWeek: t12.fromWeek, toWeek: t12.toWeek });
  const r = await run(store, G);
  assert.equal(store.tasksWeek({ task12Id: t12.id })[0].desc, 'mô tả mới'); assert.equal(r.rejected.length, 0);
});

test('Sheet bị sửa giữa lúc đồng bộ: không ghi đè, lần sau nhận về', async () => {
  const { G, store, g1 } = await setup();
  await run(store, G);
  store.saveNote('2026-12-11', { gratitude: 'x' }); let injected = false;
  G.hooks.beforeSnapshot = () => { injected = true; G.editSync('Mục tiêu', goalRow(G, g1), 'Vì sao', 'sửa giữa chừng'); };
  await sleep(10); await run(store, G);
  assert.ok(injected); assert.equal(G.get('Mục tiêu', goalRow(G, g1), 'Vì sao'), 'sửa giữa chừng');
  await sleep(10); await run(store, G);
  assert.equal(store.goal(g1.id).why, 'sửa giữa chừng');
});

test('hoàn tác lần nhận: máy về như cũ; Sheet không bị ghi đè, lần đồng bộ sau nhận lại', async () => {
  const { G, store, g1 } = await setup();
  await run(store, G);
  const before = store.goal(g1.id).why;
  await G.edit('Mục tiêu', goalRow(G, g1), 'Vì sao', 'sửa nhầm'); await run(store, G);
  assert.equal(store.goal(g1.id).why, 'sửa nhầm'); assert.ok(store.getSafety());
  await sync.undoLastSync(store);
  assert.equal(store.goal(g1.id).why, before);
  await run(store, G);
  assert.equal(G.get('Mục tiêu', goalRow(G, g1), 'Vì sao'), 'sửa nhầm'); assert.equal(store.goal(g1.id).why, 'sửa nhầm');
});

test('máy mới trống kéo đủ dữ liệu từ Sheet, giữ nguyên mã', async () => {
  const { G, store, cy, g1 } = await setup();
  await run(store, G);
  const s2 = await mkPlanStore(); await run(s2, G);
  assert.equal(s2.goals(cy.id).length, store.goals(cy.id).length); assert.ok(s2.goal(g1.id));
  assert.equal(s2.tasksDay().length, store.tasksDay().length); assert.equal(s2.tasksWeek().length, store.tasksWeek().length);
  assert.equal(s2.life().vision, 'Sống khỏe'); assert.equal(s2.life().areas.length, 1);
});

test('chu kỳ đã kết thúc: Sheet hiện "Đã kết thúc", sửa mục của chu kỳ đó bị từ chối', async () => {
  const { G, store, cy, g1 } = await setup();
  await run(store, G);
  const before = store.goal(g1.id).why;
  store.closeCycle(cy.id); await run(store, G);
  assert.equal(G.get('Chu kỳ', 1, 'Đã kết thúc'), 'Có');
  await G.edit('Mục tiêu', goalRow(G, g1), 'Vì sao', 'sửa chu kỳ đã đóng');
  const r = await run(store, G);
  assert.equal(r.rejected.length, 1); assert.equal(store.goal(g1.id).why, before);
});

test('kết nối: chỉ nhận mã đúng định dạng; ping đúng khóa; sai khóa bị từ chối', async () => {
  const G = makeGoogle();
  assert.equal(sync.parseConnection(G.conn.url + '#' + G.conn.key)?.key, G.conn.key);
  assert.equal(sync.parseConnection('abc'), null);
  assert.equal(sync.parseConnection('https://evil.com/exec#' + G.conn.key), null);
  assert.ok((await sync.ping(G.conn, G.fetchFn)).ok);
  await assert.rejects(sync.ping({ url: G.conn.url, key: 'x'.repeat(32) }, G.fetchFn), /khóa/);
});

test('bản sao lưu dài chia nhiều phần, trang ẩn; khôi phục về máy trống đủ dữ liệu', async () => {
  const { G, store } = await setup();
  store.saveLife({ vision: '=HYPERLINK("x")', areas: store.life().areas });
  for (let i = 0; i < 60; i++) store.saveNote('2027-01-' + String(i % 28 + 1).padStart(2, '0'), { notes: 'x'.repeat(2000) + i });
  await run(store, G);
  assert.ok(G.sh('_Sao lưu').getRange(2, 3).getValue() > 1); assert.ok(G.hidden.has('_Sao lưu'));
  const s2 = await mkPlanStore(); await sync.restore(s2, G.conn, G.fetchFn);
  assert.equal(s2.tasksDay().length, store.tasksDay().length); assert.equal(s2.life().vision, '=HYPERLINK("x")'); assert.equal(s2.allNotes().length, store.allNotes().length);
  G.sheets.delete('_Sao lưu');
  await assert.rejects(sync.fetchBackup(G.conn, G.fetchFn), /chưa có bản sao lưu/);
});

test('mất mạng: báo lỗi, giữ cờ cần đồng bộ; sửa giữa lúc đồng bộ không bị xóa cờ', async () => {
  const { G, store } = await setup();
  await assert.rejects(sync.syncNow(store, G.conn, T, async () => { throw new Error('net'); }, () => Promise.resolve()), /Không kết nối/);
  assert.equal(store.syncState().dirty, true); assert.match(store.syncState().lastError, /Không kết nối/);
  const s5 = await mkPlanStore(); seedPlan(s5); const G5 = makeGoogle();
  G5.hooks.beforeSnapshot = () => { s5.saveNote('2026-12-12', { gratitude: 'giữa chừng' }); };
  await run(s5, G5);
  assert.equal(s5.syncState().dirty, true);
});

test('Sheet đang bận: tự thử lại; bận mãi thì báo lỗi và giữ cờ', async () => {
  const { G, store } = await setup();
  G.state.busy = 2;
  const r = await run(store, G);
  assert.ok(r); assert.equal(store.syncState().dirty, false);
  const s2 = await mkPlanStore(); seedPlan(s2); const G2 = makeGoogle(); G2.state.busy = 9;
  await assert.rejects(run(s2, G2), /bận/);
  assert.equal(s2.syncState().dirty, true); assert.match(s2.syncState().lastError, /bận/);
});

test('Google không trả lời: hết giờ chờ, giữ cờ, sau đó đồng bộ lại bình thường', async () => {
  const { G, store } = await setup();
  const hang = () => new Promise(() => {}), t0 = Date.now();
  await assert.rejects(sync.syncNow(store, { ...G.conn, timeoutMs: 60 }, T, hang, () => Promise.resolve()), (e) => e.code === 'timeout' && /quá lâu/.test(e.message));
  assert.ok(Date.now() - t0 < 2000);
  assert.equal(store.syncState().dirty, true); assert.match(store.syncState().lastError, /quá lâu/);
  await run(store, G);
  assert.equal(store.syncState().dirty, false); assert.ok(!store.syncState().lastError);
});

test('không có gì đổi: chỉ lấy dữ liệu, không gửi lại; sang ngày mới thì cập nhật trang xem', async () => {
  const { G, store } = await setup();
  const calls = [], f2 = async (u, o) => { calls.push(G.decode(o.body).action); return G.fetchFn(u, o); };
  const go = () => sync.syncNow(store, G.conn, T, f2, () => Promise.resolve()), snaps = () => calls.filter((a) => a === 'snapshot').length;
  const r1 = await go(); assert.ok(!r1.skipped); assert.equal(snaps(), 1);
  const r2 = await go(); assert.equal(r2.skipped, true); assert.equal(snaps(), 1); assert.equal(store.syncState().dirty, false);
  store.saveNote('2026-12-10', { gratitude: 'đổi trên máy' });
  const r3 = await go(); assert.ok(!r3.skipped); assert.equal(snaps(), 2);
  G.addRow('Review tuần', { 'Chu kỳ': 'Chu kỳ 1', 'Tuần': 2, 'Làm tốt': 'sửa trên Sheet' });
  const r4 = await go(); assert.ok(!r4.skipped); assert.ok(r4.changedPhone > 0); assert.equal(snaps(), 3);
  assert.equal((await go()).skipped, true);
  const r6 = await sync.syncNow(store, G.conn, '2026-12-11', f2, () => Promise.resolve()); assert.ok(!r6.skipped);
});

test('gói gửi đi được nén gzip và script giải được (khóa sai thì từ chối)', async () => {
  const { G, store } = await setup();
  let gz = 0; const f2 = async (u, o) => { if ('gz' in JSON.parse(o.body)) gz++; return G.fetchFn(u, o); };
  await sync.syncNow(store, G.conn, T, f2, () => Promise.resolve());
  assert.ok(gz > 0, 'app không gửi gói nén; nhánh ungzip của script chưa được thử');
  assert.equal((await call(G, { action: 'ping' })).ok, true);
});

// ---------- trang xem (buildDerived) ----------
test('trang xem: bốn trang, tầm nhìn/lĩnh vực, thanh tiến độ, bảng 12 tuần cho biểu đồ', async () => {
  const s = await mkPlanStore();
  const cy = s.createCycle({ name: 'Chu kỳ 1', start: '2026-12-07' });
  const g = s.saveGoal({ cycleId: cy.id, group: 'company', name: 'Dự án A', target: 10, current: 4 });
  s.saveTask12({ cycleId: cy.id, goalId: g.id, group: 'company', name: 'Viết đặc tả', kind: 'weekly', fromWeek: 1, toWeek: 3, days: [1, 2], start: '08:30', end: '10:00', sessions: 2 });
  const d = sync.buildDerived(s, T);
  assert.equal(Object.keys(d).join(), 'Cuộc sống,Tổng quan,Tiến độ mục tiêu,Tuần');
  assert.ok(d['Cuộc sống'][4][0].startsWith('Chưa có tầm nhìn'));
  s.saveLife({ areas: [] });
  assert.ok(sync.buildDerived(s, T)['Cuộc sống'].some((r) => r[0] === 'Chưa gán lĩnh vực'));
  s.saveLife({ vision: 'Sống khỏe, làm việc có ích', areas: [{ id: 'lv1', name: 'Sức khỏe', longGoal: 'Chạy 10 km' }, { id: 'lv2', name: 'Công việc', longGoal: 'Lên trưởng nhóm' }] });
  const dl = sync.buildDerived(s, T)['Cuộc sống'];
  assert.equal(dl[4][0], 'Sống khỏe, làm việc có ích'); assert.equal(dl[8][0], 'Sức khỏe'); assert.equal(dl[9][0], 'Công việc');
  assert.equal(dl[10][0], 'Chưa gán lĩnh vực'); assert.equal(dl[10][2], 1); assert.equal(dl.length, 11);
  assert.match(d['Tiến độ mục tiêu'][1][12], /^(Đang làm|Chưa có việc)$/);
  assert.match(d['Tiến độ mục tiêu'][1][11], /^█{4}░{6}  40%$/);
  assert.ok(d['Tổng quan'].some((r) => /^Điểm theo tuần: Chu kỳ 1/.test(r[0])));
  assert.equal(d['Tổng quan'].filter((r) => /^T\d+$/.test(r[0])).length, 12);
});

test('trang xem: kho trống vẫn dựng được và snapshot chạy', async () => {
  const G = makeGoogle(), e = await mkPlanStore();
  e.saveLife({ areas: [] });
  const de = sync.buildDerived(e, T);
  assert.equal(de['Cuộc sống'][8][0], 'Chưa có lĩnh vực nào. Thêm ở trang "Lĩnh vực".');
  assert.ok(de['Tổng quan'][2][0].startsWith('Chưa có chu kỳ nào'));
  const r = await call(G, { action: 'snapshot', tables: {}, names: [], sheets: de, guide: sync.guideRows(), backup: '{}', at: 'x' });
  assert.equal(r.ok, true);
});

test('trang xem: lần hai cùng dữ liệu không dựng lại định dạng, giá trị vẫn được cập nhật', async () => {
  const G = makeGoogle(), e = await mkPlanStore();
  e.createCycle({ name: 'Chu kỳ 2', start: '2026-12-07' });
  const snap = async () => call(G, { action: 'snapshot', tables: {}, names: [], sheets: sync.buildDerived(e, T), guide: sync.guideRows(), backup: '{}', at: 'x' });
  assert.equal((await snap()).ok, true);
  const props1 = JSON.stringify(G.props);
  assert.equal((await snap()).ok, true);
  assert.equal(JSON.stringify(G.props), props1);
  assert.equal(G.sh('Tổng quan').getRange(5, 1).getValue(), 'Chu kỳ 2');
});

// ---------- Nhật ký ----------
const diaryHeaders = 'Mã|Ngày viết|Tiêu đề|Nội dung|Xóa|Sửa lúc|Ghi chú đồng bộ';
const withDiary = async () => { const G = makeGoogle(), store = await mkPlanStore(); store.saveDiary('2026-12-06', { title: 'Thử', body: 'Dòng một\nDòng hai có "ngoặc" và =công thức' }); return { G, store }; };

test('nhật ký: Sheet có trang Nhật ký, nội dung nguyên vẹn, lần hai không đổi', async () => {
  const { G, store } = await withDiary();
  const r1 = await run(store, G);
  assert.equal(G.headers('Nhật ký').join('|'), diaryHeaders);
  assert.equal(G.rows('Nhật ký').length, 1); assert.equal(G.rows('Nhật ký')[0][0], '2026-12-06');
  assert.ok(G.get('Nhật ký', 1, 'Nội dung').includes('=công thức'));
  assert.equal(r1.rejected.length, 0);
  const r2 = await run(store, G);
  assert.equal(r2.changedPhone, 0); assert.equal(r2.fromSheet, 0); assert.equal(r2.created, 0); assert.equal(r2.rejected.length, 0);
});

test('nhật ký: sửa hai chiều và xung đột', async () => {
  const { G, store } = await withDiary();
  await run(store, G);
  await G.edit('Nhật ký', 1, 'Nội dung', 'Đã sửa trên Sheet'); await G.edit('Nhật ký', 1, 'Tiêu đề', 'Tiêu đề mới');
  const r3 = await run(store, G);
  assert.equal(store.diary('2026-12-06').body, 'Đã sửa trên Sheet'); assert.equal(store.diary('2026-12-06').title, 'Tiêu đề mới'); assert.equal(r3.fromSheet, 1);
  await sleep(6); store.saveDiary('2026-12-06', { body: 'Điện thoại sửa lại' }); await run(store, G);
  assert.equal(G.get('Nhật ký', G.find('Nhật ký', 'Mã', '2026-12-06'), 'Nội dung'), 'Điện thoại sửa lại');
  await G.edit('Nhật ký', G.find('Nhật ký', 'Mã', '2026-12-06'), 'Nội dung', 'Sheet sửa trước'); await sleep(8);
  store.saveDiary('2026-12-06', { body: 'Điện thoại sửa sau' });
  const r9 = await run(store, G);
  assert.equal(store.diary('2026-12-06').body, 'Điện thoại sửa sau'); assert.equal(r9.overwrittenSheet, 1);
});

test('nhật ký: dòng mới ở Sheet (Ngày viết, dd/mm/yyyy), dòng sai, quá dài', async () => {
  const { G, store } = await withDiary();
  await run(store, G);
  G.addRow('Nhật ký', { 'Ngày viết': '2026-12-05', 'Nội dung': 'Viết bù ngày hôm qua' });
  const r4 = await run(store, G);
  assert.equal(store.diary('2026-12-05').body, 'Viết bù ngày hôm qua'); assert.equal(r4.created, 1);
  assert.equal(G.get('Nhật ký', G.find('Nhật ký', 'Mã', '2026-12-05'), 'Mã'), '2026-12-05');
  G.addRow('Nhật ký', { 'Mã': '04/12/2026', 'Nội dung': 'Ngày kiểu Việt' }); await run(store, G);
  assert.equal(store.diary('2026-12-04').body, 'Ngày kiểu Việt');
  G.addRow('Nhật ký', { 'Nội dung': 'Không có ngày' });
  const r5 = await run(store, G);
  assert.equal(r5.rejected.length, 1); assert.equal(store.allDiary().length, 3);
  const bad = G.rows('Nhật ký').findIndex((r) => r[G.col('Nhật ký', 'Nội dung')] === 'Không có ngày') + 1;
  assert.ok(String(G.get('Nhật ký', bad, 'Ghi chú đồng bộ')).length > 0);
  await G.edit('Nhật ký', bad, 'Mã', '2026-12-03'); await G.edit('Nhật ký', bad, 'Nội dung', 'x'.repeat(10001));
  const r6 = await run(store, G);
  assert.equal(r6.rejected.length, 1); assert.ok(!store.hasDiary('2026-12-03')); assert.match(r6.rejected[0].error, /10000/);
  await G.edit('Nhật ký', bad, 'Nội dung', 'Vừa đủ');
  const r7 = await run(store, G);
  assert.equal(store.diary('2026-12-03').body, 'Vừa đủ'); assert.equal(r7.rejected.length, 0);
});

test('nhật ký: xóa ở Sheet, xóa tay cả dòng, máy xóa', async () => {
  const { G, store } = await withDiary();
  store.saveDiary('2026-12-04', { body: 'a' }); store.saveDiary('2026-12-05', { body: 'b' });
  await run(store, G);
  await G.edit('Nhật ký', G.find('Nhật ký', 'Mã', '2026-12-04'), 'Xóa', 'x');
  const r8 = await run(store, G);
  assert.ok(!store.hasDiary('2026-12-04')); assert.equal(r8.deleted, 1); assert.equal(G.find('Nhật ký', 'Mã', '2026-12-04'), -1);
  G.deleteRow('Nhật ký', G.find('Nhật ký', 'Mã', '2026-12-05')); await run(store, G);
  assert.ok(store.hasDiary('2026-12-05')); assert.ok(G.find('Nhật ký', 'Mã', '2026-12-05') > 0);
  store.remove('diary', '2026-12-05'); await run(store, G);
  assert.equal(G.find('Nhật ký', 'Mã', '2026-12-05'), -1);
});

test('nhật ký: hoàn tác lần nhận và khôi phục từ bản sao lưu có đủ nhật ký', async () => {
  const { G, store } = await withDiary();
  await run(store, G);
  await sleep(6); store.saveDiary('2026-12-06', { body: 'Điện thoại sửa sau' }); await run(store, G);
  await sleep(6); await G.edit('Nhật ký', G.find('Nhật ký', 'Mã', '2026-12-06'), 'Nội dung', 'Từ Sheet, sẽ hoàn tác'); await run(store, G);
  assert.equal(store.diary('2026-12-06').body, 'Từ Sheet, sẽ hoàn tác');
  await sync.undoLastSync(store);
  assert.equal(store.diary('2026-12-06').body, 'Điện thoại sửa sau');
  await run(store, G);
  const s4 = await mkPlanStore(); await sync.restore(s4, G.conn, G.fetchFn);
  assert.equal(s4.allDiary().length, store.allDiary().length); assert.equal(s4.diary('2026-12-06').body, store.diary('2026-12-06').body);
});

test('nhật ký: thùng rác không lên Sheet nhưng nằm trong bản sao lưu; khôi phục thì dòng quay lại; cột Xóa chỉ là vào thùng rác', async () => {
  const G = makeGoogle(), s = await mkPlanStore();
  s.saveDiary('2026-12-06', { body: 'Bài giữ lại' }); s.saveDiary('2026-12-05', { body: 'Bài sẽ xóa' }); await run(s, G);
  assert.ok(G.find('Nhật ký', 'Mã', '2026-12-05') > 0);
  const t = s.trashDiaryEntry('2026-12-05'); await run(s, G, { manual: true });
  assert.equal(G.find('Nhật ký', 'Mã', '2026-12-05'), -1); assert.equal(G.rows('Nhật ký').length, 1);
  const j = await call(G, { action: 'restore' });
  assert.ok(JSON.parse(j.backup).tables.diary.some((r) => r.deletedAt && r.body === 'Bài sẽ xóa'));
  s.restoreDiaryEntry(t.id); await run(s, G);
  assert.equal(G.get('Nhật ký', G.find('Nhật ký', 'Mã', '2026-12-05'), 'Nội dung'), 'Bài sẽ xóa');
  await G.edit('Nhật ký', G.find('Nhật ký', 'Mã', '2026-12-05'), 'Xóa', 'x');
  const r = await run(s, G);
  assert.equal(r.deleted, 1); assert.ok(!s.hasDiary('2026-12-05')); assert.ok(s.trashDiary().some((x) => x.date === '2026-12-05' && x.body === 'Bài sẽ xóa'));
});

test('nhật ký dài: thêm/sửa/xóa/chèn một bài vẫn cho Sheet đúng và chỉ gửi bảng đổi', async () => {
  const G = makeGoogle(), s = await mkPlanStore(), sent = [];
  const f0 = G.fetchFn; G.fetchFn = async (u, o) => { const b = G.decode(o.body); if (b.action === 'snapshot') sent.push({ tables: Object.keys(b.tables || {}), backup: typeof b.backup === 'string' }); return f0(u, o); };
  const day = (d) => '2026-' + (d <= 31 ? '08-' + String(d).padStart(2, '0') : d <= 61 ? '09-' + String(d - 31).padStart(2, '0') : d <= 92 ? '10-' + String(d - 61).padStart(2, '0') : '11-' + String(d - 92).padStart(2, '0'));
  for (let d = 1; d <= 120; d++) s.saveDiary(day(d), { title: 'Ngày ' + d, body: ('Dòng nhật ký dài số ' + d + '. ').repeat(80) });
  await run(s, G);
  assert.equal(sent.length, 1); assert.ok(sent[0].tables.includes('Nhật ký'));
  await sleep(6); s.saveDiary('2026-12-06', { body: 'Bài mới hôm nay' }); await run(s, G);
  assert.deepEqual(sent.at(-1).tables, ['Nhật ký']);
  const nd = (k) => G.get('Nhật ký', G.find('Nhật ký', 'Mã', k), 'Nội dung');
  assert.equal(G.rows('Nhật ký').length, 121); assert.equal(nd('2026-12-06'), 'Bài mới hôm nay'); assert.equal(G.get('Nhật ký', G.find('Nhật ký', 'Mã', '2026-08-01'), 'Tiêu đề'), 'Ngày 1');
  await sleep(6); s.saveDiary('2026-09-15', { body: 'Sửa giữa chừng' }); await run(s, G);
  assert.equal(nd('2026-09-15'), 'Sửa giữa chừng'); assert.equal(G.rows('Nhật ký').length, 121);
  s.trashDiaryEntry('2026-09-15'); await run(s, G);
  assert.equal(G.find('Nhật ký', 'Mã', '2026-09-15'), -1); assert.equal(G.rows('Nhật ký').length, 120); assert.equal(nd('2026-12-06'), 'Bài mới hôm nay');
  s.saveDiary('2026-09-15', { body: 'Viết bù' }); await run(s, G, { manual: true });   // bản sao lưu đầy đủ chỉ gửi mỗi ngày một lần, trừ khi bấm Đồng bộ ngay
  const ids = G.rows('Nhật ký').map((r) => r[0]);
  assert.equal(ids.length, 121); assert.deepEqual(ids, [...ids].sort()); assert.equal(nd('2026-09-15'), 'Viết bù');
  const s5 = await mkPlanStore(); await sync.restore(s5, G.conn, G.fetchFn);
  assert.equal(s5.allDiary().length, s.allDiary().length); assert.equal(s5.diary('2026-09-15').body, 'Viết bù');
});

test('gói gửi rút gọn: không đổi thì không gửi lại bản sao lưu; Sheet mất bản sao lưu thì script đòi gửi lại', async () => {
  const G = makeGoogle(), s = await mkPlanStore(), sent = [];
  const f0 = G.fetchFn; G.fetchFn = async (u, o) => { const b = G.decode(o.body); if (b.action === 'snapshot') sent.push({ tables: Object.keys(b.tables || {}), backup: typeof b.backup === 'string' }); return f0(u, o); };
  s.saveDiary('2026-12-06', { body: 'Một' }); await run(s, G);
  s.setSyncField({ dirty: true }); const n0 = sent.length; await run(s, G);
  assert.equal(sent.length, n0 + 1); assert.equal(sent[n0].backup, false); assert.equal(sent[n0].tables.length, 0);
  G.sheets.delete('_Sao lưu'); s.setSyncField({ dirty: true }); const n1 = sent.length; await run(s, G);
  assert.equal(sent.length, n1 + 2); assert.equal(sent[n1].backup, false); assert.equal(sent[n1 + 1].backup, true); assert.ok(G.sh('_Sao lưu'));
  const s6 = await mkPlanStore(); await sync.restore(s6, G.conn, G.fetchFn);
  assert.equal(s6.diary('2026-12-06').body, 'Một');
});

test('dòng có mã lạ, nội dung sai, đánh Xóa → rơi khỏi Sheet, không bị từ chối', async () => {
  const { G, store } = await setup();
  await run(store, G);
  G.addRow('Việc ngày', { 'Mã': 'td_khong_co', 'Ngày': '2026-12-09', 'Bắt đầu': '25:99', 'Xóa': 'x' });
  assert.ok(G.find('Việc ngày', 'Mã', 'td_khong_co') > 0);
  const r = await run(store, G);
  assert.deepEqual(r.rejected, []);
  assert.equal(G.find('Việc ngày', 'Mã', 'td_khong_co'), -1);
});

test('dòng mới không mã đánh Xóa rơi khỏi Sheet', async () => {
  const { G, store } = await setup();
  await run(store, G);
  const n = G.rows('Việc ngày').length;
  G.addRow('Việc ngày', { 'Mã': '', 'Ngày': '2026-12-09', 'Bắt đầu': '25:99', 'Xóa': 'x' });
  assert.equal(G.rows('Việc ngày').length, n + 1);
  const r = await run(store, G);
  assert.deepEqual(r.rejected, []);
  assert.equal(G.rows('Việc ngày').length, n);
});
