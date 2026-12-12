import test from 'node:test';
import assert from 'node:assert/strict';
import * as psync from '../plan/sync.js';
import * as csync from '../finance/sync.js';
import { createEngine } from '../finance/engine.js';
import { makeGoogle } from './helpers/fake-google.mjs';
import { mkPlanStore, mkChiStore, seedPlan, T } from './helpers/stores.mjs';

const run = (store, G, opts) => psync.syncNow(store, G.conn, T, G.fetchFn, () => Promise.resolve(), opts);
const NOTES = 'Ghi chú ngày';
const mine = (store) => store.allNotes().filter((n) => /^n\d$/.test(n.gratitude));
// Máy đồng bộ lần đầu, rồi Sheet có thêm 3 ghi chú và máy nhận.
const received = async () => {
  const G = makeGoogle(), store = await mkPlanStore(); seedPlan(store);
  await run(store, G);
  const early = store.exportAll();   // bản xuất trước khi nhận 3 dòng
  for (const k of [1, 2, 3]) G.addRow(NOTES, { 'Mã': '2026-12-0' + k, 'Biết ơn': 'n' + k });
  await run(store, G);
  assert.equal(mine(store).length, 3);
  return { G, store, early };
};

test('hoàn tác lần nhận rồi đồng bộ: 3 dòng vẫn còn trên Sheet', async () => {
  const { G, store } = await received();
  const before = G.rows(NOTES).length;
  await psync.undoLastSync(store);
  assert.equal(mine(store).length, 0);
  await run(store, G);
  assert.equal(G.rows(NOTES).length, before);
});

test('undo với bản an toàn cũ không có mốc (bản 39) không xóa dòng trên Sheet', async () => {
  const { G, store } = await received();
  const before = G.rows(NOTES).length;
  store.setSafety(store.getSafety().data, undefined);
  await psync.undoLastSync(store);
  await run(store, G);
  assert.equal(G.rows(NOTES).length, before);
});

test('undo sau lần đồng bộ chỉ gửi vẫn giữ dòng trên Sheet', async () => {
  const { G, store, } = await received();
  const cy = store.cycles()[0];
  store.saveGoal({ cycleId: cy.id, group: 'personal', name: 'Mới' });
  const r1 = await run(store, G);
  assert.equal(r1.changedPhone, 0);
  const before = G.rows(NOTES).length;
  await psync.undoLastSync(store);
  await run(store, G);
  assert.equal(G.rows(NOTES).length, before);
  assert.ok(G.find('Mục tiêu', 'Mục tiêu', 'Mới') > 0);
});

test('khôi phục từ _Sao lưu rồi đồng bộ không xóa dòng trên Sheet', async () => {
  const { G, store } = await received();
  await run(store, G, { manual: true });
  G.addRow(NOTES, { 'Mã': '2026-12-04', 'Biết ơn': 'n4' });
  await psync.restore(store, G.conn, G.fetchFn);
  await run(store, G);
  for (const k of [1, 2, 3]) assert.ok(G.find(NOTES, 'Mã', '2026-12-0' + k) > 0);
  assert.equal(store.allNotes().filter((n) => /^n\d$/.test(n.gratitude)).length, 4);
  assert.ok(G.find(NOTES, 'Mã', '2026-12-04') > 0);
});

test('nhập file rồi đồng bộ không xóa dòng trên Sheet', async () => {
  const G = makeGoogle(), store = await mkPlanStore(); seedPlan(store);
  await run(store, G);
  const file = store.exportAll();
  for (const k of [1, 2, 3]) G.addRow(NOTES, { 'Mã': '2026-12-0' + k, 'Biết ơn': 'n' + k });
  await run(store, G);
  await store.importAll(file);
  await run(store, G);
  for (const k of [1, 2, 3]) assert.ok(G.find(NOTES, 'Mã', '2026-12-0' + k) > 0);
});

test('importAll xóa bản an toàn và mốc; importAll với opts.base đặt đúng mốc', async () => {
  for (const mk of [mkPlanStore, mkChiStore]) {
    const store = await mk();
    store.setBase({ rows: {}, at: 'Z' }); store.setSafety('{}', { rows: {}, at: 'Z' });
    const x = store.exportAll();
    await store.importAll(x);
    assert.equal(store.getSafety(), null); assert.equal(store.getBase(), null);
    await store.importAll(x, { base: { rows: {}, at: 'A' } });
    assert.equal(store.getBase().at, 'A'); assert.equal(store.getSafety(), null);
  }
});

test('Chi tiêu: hoàn tác lần nhận rồi đồng bộ, dòng Nhật ký vẫn còn trên Sheet', async () => {
  const TODAY = '2026-12-15', J = 'Nhật ký';
  const G = makeGoogle({ script: 'Finance' }), store = await mkChiStore(), eng = createEngine(store, { today: () => TODAY });
  await eng.call('add', { date: '2026-12-01', cat: 'Lương', amount: 10000 });
  const go = () => csync.syncNow(store, G.conn, TODAY, G.fetchFn, () => Promise.resolve());
  await go();
  for (const d of ['02', '03', '04']) G.addRow(J, { 'Ngày': '2026-12-' + d, 'Mục': 'Ăn trưa', 'Số tiền (nghìn, âm = chi)': -50, 'Tài khoản': 'VTM' });
  await go();
  assert.equal(G.rows(J).length, 4);
  assert.equal(store.entries().length, 4);
  await csync.undoLastSync(store);
  assert.equal(store.entries().length, 1);
  await go();
  assert.equal(G.rows(J).length, 4);
});

// Đồng bộ đang chạy (đang chờ lệnh snapshot) thì người dùng hoàn tác / nhập file / khôi phục.
const hooked = (G, action) => async (url, init) => {
  const body = G.decode(init.body);
  if (body && body.action === 'snapshot' && action) { const a = action; action = null; await a(); }
  return G.fetchFn(url, init);
};
const midSync = async (store, G, action) => {
  store.saveNote('2026-12-09', { gratitude: 'đổi' });   // để lần đồng bộ này có việc gửi
  return psync.syncNow(store, G.conn, T, hooked(G, action), () => Promise.resolve());
};

test('hoàn tác trong lúc đang đồng bộ không làm xóa dòng trên Sheet', async () => {
  const { G, store } = await received();
  await midSync(store, G, () => psync.undoLastSync(store));
  await run(store, G);
  for (const k of [1, 2, 3]) assert.ok(G.find(NOTES, 'Mã', '2026-12-0' + k) > 0);
});

test('nhập file trong lúc đang đồng bộ không làm xóa dòng trên Sheet', async () => {
  const { G, store, early } = await received();
  await midSync(store, G, () => store.importAll(early));
  await run(store, G);
  for (const k of [1, 2, 3]) assert.ok(G.find(NOTES, 'Mã', '2026-12-0' + k) > 0);
});

test('đồng bộ bị thay thế giữa chừng không ghi mốc', async () => {
  const { G, store, early } = await received();
  const r = await midSync(store, G, () => store.importAll(early));
  assert.equal(r.superseded, true);
  assert.equal(store.getBase(), null);
  assert.equal(store.syncState().dirty, true);
});
