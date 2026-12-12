import test from 'node:test';
import assert from 'node:assert/strict';
import { mkChiStore } from './helpers/stores.mjs';
import { createEngine, periodList } from '../finance/engine.js';
import { monday5 } from '../finance/dates.js';

const mk = async () => { const store = await mkChiStore(); return { store, eng: createEngine(store, { today: () => '2026-12-15' }) }; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('kỳ bắt đầu Thứ Hai gần ngày 5', () => {
  assert.equal(monday5(2026, 12), '2026-12-07');
  assert.equal(monday5(2027, 1), '2027-01-04');
});

test('thêm khoản chi tự tạo kỳ thiếu', async () => {
  const { store, eng } = await mk();
  const r = await eng.call('add', { date: '2026-12-08', cat: 'Ăn trưa', amount: 50 });
  assert.equal(r.ok, true);
  const p = periodList(store)[0];
  assert.equal(p.id, '2026-12');
  assert.equal(p.start, '2026-12-07');
  assert.equal(p.end, '2027-01-03');
  assert.equal(p.weeks, 4);
  assert.equal(p.auto, true);
});

test('lọ: Lọ 5 = Thu − Lọ 1..4; Còn lại = đầu + phân bổ − chi; chuyển khoản không tính chi', async () => {
  const { eng } = await mk();
  await eng.call('add', { date: '2026-12-01', cat: 'Lương', amount: 10000 });
  await eng.call('add', { date: '2026-12-08', cat: 'Ăn trưa', amount: 50 });
  await eng.call('add', { date: '2026-12-09', cat: 'TD', amount: 200 });
  await eng.call('transfer', { date: '2026-12-09', from: 'VTM', to: 'VCB', amount: 1000 });
  const a = await eng.call('allocate', { month: '2026-12', c: 3000, e: 1000, g: 1000, i: 2000 });
  assert.equal(a.rest, 3000);
  const b = await eng.call('balances');
  assert.deepEqual(b.jars.map((j) => j.value), [2950, 800, 1000, 3000]);
});

test('allocate không có lọ nào bị từ chối', async () => {
  const { eng } = await mk();
  assert.deepEqual(await eng.call('allocate', { month: '2026-12' }), { ok: false, error: 'Nhập ít nhất một lọ' });
});

test('số dư tài khoản tính theo lúc ghi, không theo ngày chi', async () => {
  const { store, eng } = await mk();
  await eng.call('add', { date: '2026-12-01', cat: 'Ăn tối', amount: 999 });
  await wait(5);
  store.setAccount('VTM', 500);
  store.setAccount('VCB', 100);
  await wait(5);
  await eng.call('add', { date: '2026-11-01', cat: 'Ăn tối', amount: 30 });
  await eng.call('transfer', { date: '2026-12-09', from: 'VTM', to: 'VCB', amount: 70 });
  const { accounts } = await eng.call('accounts');
  const vtm = accounts.find((a) => a.name === 'VTM'), vcb = accounts.find((a) => a.name === 'VCB');
  assert.equal(vtm.value, 400);
  assert.equal(vtm.move, -100);
  assert.equal(vcb.value, 170);
  assert.equal(vcb.move, 70);
});

test('quỹ: tạo, nạp, rút, hủy giao dịch', async () => {
  const { eng } = await mk();
  await eng.call('fundCreate', { name: 'Du lịch' });
  await eng.call('fundAdd', { fund: 'Du lịch', date: '2026-12-10', amount: 500, income: true });
  const w = await eng.call('fundAdd', { fund: 'Du lịch', date: '2026-12-11', amount: 120, id: 'rut1' });
  assert.equal(w.balance, 380);
  const rows = await eng.call('fundRows', { fund: 'Du lịch' });
  assert.equal(rows.balance, 380);
  const v = await eng.call('fundVoid', { fund: 'Du lịch', id: 'rut1' });
  assert.equal(v.balance, 500);
});
