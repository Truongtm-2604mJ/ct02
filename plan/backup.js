// Sao lưu ra file và nhắc sao lưu hằng tuần.
import { FORMAT } from './schema.js';
import { isoDate, weekday, diffDays } from './util.js';

export function backupFileName(now = new Date()) { return 'quan-ly-ke-hoach-' + isoDate(now) + '.json'; }
export function serialize(store) { return JSON.stringify(store.exportAll()); }

/** Đọc văn bản file sao lưu; ném lỗi tiếng Việt nếu hỏng. */
export function parseBackup(text) {
  let o; try { o = JSON.parse(text); } catch (e) { const err = new Error('File không đọc được (không phải JSON).'); err.code = 'bad_backup'; throw err; }
  if (!o || o.format !== FORMAT) { const err = new Error('File không phải bản sao lưu của app Quản lý.'); err.code = 'bad_backup'; throw err; }
  return o;
}
export function summary(obj) {
  const t = obj.tables || {}, n = (k) => (t[k] || []).length;
  return { cycles: n('cycles'), goals: n('goals'), tasks12: n('tasks12'), tasksWeek: n('tasksWeek'), tasksDay: n('tasksDay'), exportedAt: obj.exportedAt || '' };
}

/** Có nên nhắc sao lưu không: Chủ nhật, hoặc đã quá 7 ngày chưa sao lưu (file hoặc Sheet), và có dữ liệu thay đổi. */
export function backupDue(store, todayYmd) {
  const st = store.syncState(), last = (st.lastBackupAt || st.lastPushAt || '').slice(0, 10);
  const hasData = store.counts().tasksDay + store.counts().goals > 0;
  if (!hasData) return { due: false, reason: '' };
  if (!last) return { due: true, reason: 'Bạn chưa sao lưu lần nào.' };
  const gap = diffDays(last, todayYmd);
  if (gap >= 7) return { due: true, reason: 'Đã ' + gap + ' ngày chưa sao lưu.' };
  if (weekday(todayYmd) === 7 && gap >= 1 && st.dirty) return { due: true, reason: 'Chủ nhật: sao lưu cuối tuần.' };
  return { due: false, reason: '' };
}
export function markBackedUp(store, at) {
  // dùng markSynced-like cập nhật riêng trường lastBackupAt
  const s = store.syncState(); s.lastBackupAt = at || new Date().toISOString();
  return store.setSyncField ? store.setSyncField({ lastBackupAt: s.lastBackupAt }) : s;
}
