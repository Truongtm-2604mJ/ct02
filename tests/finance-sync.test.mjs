import test from 'node:test';
import assert from 'node:assert/strict';
import { syncNow } from '../finance/sync.js';
import { createEngine } from '../finance/engine.js';
import { makeGoogle } from './helpers/fake-google.mjs';
import { mkChiStore } from './helpers/stores.mjs';

const TODAY = '2026-12-15', J = 'Nhật ký', AMT = 'Số tiền (nghìn, âm = chi)';
const run = (store, G, opts) => syncNow(store, G.conn, TODAY, G.fetchFn, () => Promise.resolve(), opts);
// Ba khoản (không có chuyển khoản, vì chuyển khoản ghi 2 dòng nên Nhật ký sẽ có 5 dòng).
const setup = async (gopts = { script: 'Finance' }) => {
  const G = makeGoogle(gopts), store = await mkChiStore(), eng = createEngine(store, { today: () => TODAY });
  await eng.call('add', { date: '2026-12-01', cat: 'Lương', amount: 10000 });
  await eng.call('add', { date: '2026-12-08', cat: 'Ăn trưa', amount: 50 });
  await eng.call('add', { date: '2026-12-09', cat: 'TD', amount: 200 });
  return { G, store, eng };
};
const lunch = (G) => G.find(J, 'Mục', 'Ăn trưa');

test('lần đầu tạo các trang sửa được và trang Kỳ', async () => {
  const { G, store } = await setup();
  await run(store, G);
  for (const n of ['Nhật ký', 'Chia lọ', 'Tài khoản', 'Quỹ', 'Giao dịch quỹ', 'Kỳ']) assert.ok(G.sh(n), 'thiếu trang ' + n);
  assert.equal(G.rows(J).length, 3);
});

test('mã kỳ ở cột A trang Kỳ là chữ', async () => {
  const { G, store } = await setup();
  await run(store, G);
  const ids = G.sh('Kỳ')._s.vals.slice(4).map((r) => r[0]).filter((v) => v !== '' && v != null);
  assert.ok(ids.length > 0);
  for (const v of ids) { assert.equal(typeof v, 'string'); assert.match(v, /^\d{4}-\d{2}$/); }
  assert.equal(G.format('Kỳ', 1, 5), '@');
});

test('cột Ngày là ngày thật, cột Số tiền là số', async () => {
  const { G, store } = await setup();
  await run(store, G);
  const r = lunch(G);
  assert.ok(G.get(J, r, 'Ngày') instanceof Date);
  assert.equal(typeof G.get(J, r, AMT), 'number');
  assert.equal(G.get(J, r, AMT), -50);
});

test('ghi chú giống ngày giữ nguyên chữ', async () => {
  const { G, store, eng } = await setup();
  await eng.call('add', { date: '2026-12-10', cat: 'Ăn tối', amount: 10, note: '2026-11' });
  await eng.call('add', { date: '2026-12-11', cat: 'Ăn tối', amount: 20, note: '100' });
  await run(store, G);
  await G.edit(J, lunch(G), AMT, -61);
  await run(store, G);
  const notes = store.entries().map((e) => e.note);
  assert.ok(notes.includes('2026-11'));
  assert.ok(notes.includes('100'));
  for (const e of store.entries()) assert.equal(typeof e.note, 'string');
});

test('sửa số tiền trên Sheet → máy nhận', async () => {
  const { G, store } = await setup();
  await run(store, G);
  await G.edit(J, lunch(G), AMT, -60);
  await run(store, G);
  assert.equal(store.entries().find((e) => e.cat === 'Ăn trưa').amount, -60);
});

test('thêm dòng trên Sheet (Mã trống) → máy nhận, Sheet được điền Mã', async () => {
  const { G, store } = await setup();
  await run(store, G);
  const r = G.addRow(J, { 'Ngày': '2026-12-10', 'Mục': 'Nước', [AMT]: '-15' });
  await run(store, G);
  assert.equal(store.entries().length, 4);
  assert.ok(G.get(J, r, 'Mã'));
});

test('Sheet chưa có múi giờ → script tự đặt', async () => {
  const { G, store } = await setup({ script: 'Finance', tz: '' });
  const tzNow = () => G.ctx.SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  assert.equal(tzNow(), '');
  await assert.doesNotReject(run(store, G));
  assert.equal(tzNow(), 'Asia/Bangkok');
  assert.equal(G.rows(J).length, 3);
});

test('danh sách chọn đúng cột', async () => {
  const { G, store } = await setup();
  await run(store, G);
  const cats = G.validation(J, G.col(J, 'Mục') + 1);
  assert.ok(cats.includes('Ăn trưa'));
  assert.ok(cats.includes('Chuyển khoản'));
  assert.deepEqual(G.validation(J, G.col(J, 'Tài khoản') + 1), ['VTM', 'VCB']);
});

test('dòng Nhật ký mới sai mục đánh Xóa rơi khỏi Sheet', async () => {
  const { G, store } = await setup();
  await run(store, G);
  G.addRow('Nhật ký', { 'Ngày': '2026-12-10', 'Mục': 'Không có', 'Xóa': 'x' });
  const r = await run(store, G);
  assert.deepEqual(r.rejected, []);
  assert.equal(G.rows('Nhật ký').length, 3);
});
