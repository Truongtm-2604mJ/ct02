// Đồng bộ Chi tiêu với Google Sheet "Chi tiêu" (script Chi.gs). Dùng chung cơ chế đồng bộ của Kế hoạch.
import { makeSyncNow, call, parseConnection } from '../plan/sync.js';
import { merge, EDIT_SHEETS, buildKy } from './mirror.js';
import { ensurePeriods } from './engine.js';

export { parseConnection };
const LAYOUT = 'c1';
const run = makeSyncNow({
  merge, names: EDIT_SHEETS, layout: LAYOUT, lite: '2026-12-08', slim: '2026-12-07',
  derived: (store) => ({ 'Kỳ': buildKy(store) }), guide: () => undefined
});
/** Đồng bộ hai chiều. Trước khi gửi, tạo sẵn kỳ còn thiếu tới hôm nay để trang Kỳ đủ dòng. */
export async function syncNow(store, conn, todayYmd, fetchFn, sleepFn, opts) {
  try { ensurePeriods(store, todayYmd); } catch (e) { /* chưa có dữ liệu kỳ: bỏ qua */ }
  return run(store, conn, todayYmd, fetchFn, sleepFn, opts);
}
export const ping = (conn, fetchFn) => call(conn, { action: 'ping' }, fetchFn);
export async function restore(store, conn, fetchFn) {
  const j = await call(conn, { action: 'restore' }, fetchFn); if (!j.backup) throw new Error('Sheet chưa có bản sao lưu.');
  return store.importAll(JSON.parse(j.backup));
}
export async function undoLastSync(store) { const sf = store.getSafety(); if (!sf) throw new Error('Chưa có gì để hoàn tác.'); await store.importAll(JSON.parse(sf.data)); return sf.at; }
