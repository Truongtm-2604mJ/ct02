import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGoogle } from './helpers/fake-google.mjs';

const newSheet = (G, n = 'X') => G.ctx.SpreadsheetApp.getActiveSpreadsheet().insertSheet(n);

test('ô không định dạng chữ: chuỗi ngày thành Date, chuỗi tháng thành ngày 1, chuỗi số thành số', () => {
  const G = makeGoogle(), sh = newSheet(G);
  sh.getRange(1, 1, 1, 4).setValues([['2026-12-09', '2026-11', '100', 'abc']]);
  const [a, b, c, d] = sh.getRange(1, 1, 1, 4).getValues()[0];
  assert.ok(a instanceof Date); assert.equal(a.toISOString().slice(0, 10), '2026-12-09');
  assert.ok(b instanceof Date); assert.equal(b.toISOString().slice(0, 10), '2026-11-01');
  assert.equal(c, 100); assert.equal(d, 'abc');
});
test('ô định dạng @ giữ nguyên chữ', () => {
  const G = makeGoogle(), sh = newSheet(G);
  sh.getRange(1, 1, 1, 2).setNumberFormat('@');
  sh.getRange(1, 1, 1, 2).setValues([['2026-11', '100']]);
  assert.deepEqual(sh.getRange(1, 1, 1, 2).getValues()[0], ['2026-11', '100']);
  assert.equal(G.format('X', 1, 1), '@');
});
test('clear() không xóa data validation; clearDataValidations() thì xóa', () => {
  const G = makeGoogle(), sh = newSheet(G), S = G.ctx.SpreadsheetApp;
  sh.getRange(2, 2).setDataValidation(S.newDataValidation().requireValueInList(['A', 'B'], true).build());
  sh.clear();
  assert.deepEqual(G.validation('X', 2), ['A', 'B']);
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).clearDataValidations();
  assert.equal(G.validation('X', 2), null);
});
test('clear() xóa giá trị và định dạng số; clearContent() chỉ xóa giá trị', () => {
  const G = makeGoogle(), sh = newSheet(G);
  sh.getRange(1, 1).setNumberFormat('@'); sh.getRange(1, 1, 1, 2).setValues([['a', 'b']]);
  sh.getRange(1, 1, 1, 1).clearContent();
  assert.equal(sh.getRange(1, 1).getValue(), ''); assert.equal(sh.getRange(1, 2).getValue(), 'b'); assert.equal(G.format('X', 1, 1), '@');
  sh.clear(); assert.equal(sh.getLastRow(), 0); assert.equal(G.format('X', 1, 1), '');
});
test('G.edit đi qua đường tự đổi kiểu và gọi onEdit (ghi Sửa lúc)', async () => {
  const G = makeGoogle(), sh = newSheet(G, 'Chu kỳ'), tz = '2026-12-09';
  sh.getRange(1, 1, 2, 3).setValues([['Mã', 'Tên', 'Sửa lúc'], ['c1', 'a', '']]);
  await G.edit('Chu kỳ', 1, 'Tên', tz);
  assert.ok(G.get('Chu kỳ', 1, 'Tên') instanceof Date);
  assert.notEqual(G.get('Chu kỳ', 1, 'Sửa lúc'), '');
});
test('Utilities: formatDate chỉ hỗ trợ định dạng đã biết, gzip/base64 giải được', () => {
  const G = makeGoogle(), U = G.ctx.Utilities, d = new Date(Date.UTC(2026, 11, 9, 8, 30));
  assert.equal(U.formatDate(d, 'UTC', 'HH:mm'), '08:30'); assert.equal(U.formatDate(d, 'UTC', 'yyyy-MM-dd'), '2026-12-09');
  assert.throws(() => U.formatDate(d, 'UTC', 'dd/MM'), /chưa được giả lập/);
  assert.equal(U.parseDate('2026-12-09', 'UTC', 'yyyy-MM-dd').toISOString(), '2026-12-09T00:00:00.000Z');
});
test('múi giờ: mặc định UTC, tz truyền vào và setSpreadsheetTimeZone được ghi lại', () => {
  const ss = (G) => G.ctx.SpreadsheetApp.getActiveSpreadsheet();
  assert.equal(ss(makeGoogle()).getSpreadsheetTimeZone(), 'UTC');
  const G = makeGoogle({ tz: 'Asia/Bangkok' }); assert.equal(ss(G).getSpreadsheetTimeZone(), 'Asia/Bangkok');
  ss(G).setSpreadsheetTimeZone('UTC'); assert.equal(ss(G).getSpreadsheetTimeZone(), 'UTC');
  assert.equal(G.ctx.Session.getScriptTimeZone(), 'Asia/Bangkok');
});
