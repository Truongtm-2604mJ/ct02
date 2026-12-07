// Nhắc việc: để sẵn điểm cắm. Bản web chưa gửi thông báo nền; khi đóng gói APK (Capacitor) sẽ thay bộ nối này
// bằng @capacitor/local-notifications. Giao diện chỉ gọi vào đây nên sau này không phải sửa các tab.
import { toMin, fromMin } from './util.js';
import { tr } from './i18n.js';

let adapter = null;
export function setReminderAdapter(a) { adapter = a; }
export function reminderSupport() { return adapter ? adapter.name || 'custom' : 'none'; }

/** Dựng danh sách nhắc cho một ngày: nhắc trước mỗi việc 5 phút. Hàm thuần, kiểm thử được. */
export function buildDayReminders(tasksDay, taskWeeks, date, leadMin = 5) {
  const name = new Map(taskWeeks.map((w) => [w.id, w.name]));
  return tasksDay.filter((d) => d.date === date && d.percent == null).map((d) => {
    const at = Math.max(0, toMin(d.start) - leadMin);
    return { id: d.id, date, at: fromMin(at), title: d.name || name.get(d.taskWeekId) || 'Việc cần làm', body: d.start + '–' + d.end };
  }).sort((a, b) => (a.at < b.at ? -1 : 1));
}
export async function scheduleDay(list) { return adapter && adapter.schedule ? adapter.schedule(list) : { scheduled: 0, supported: false }; }
export async function cancelAll() { return adapter && adapter.cancelAll ? adapter.cancelAll() : false; }

// ================= Nhắc việc bằng thông báo của Android (app APK dùng Capacitor LocalNotifications) =================
// Việc chọn thời điểm nhắc là hàm thuần (planReminders) nên kiểm thử được; phần gọi Android nằm ở syncReminders.
export const REMIND_OPTIONS = [15, 30, 60, 90, 120, 180, 360, 720, 1440];   // phút
export const REMIND_KEY = 'ql.remind';
export const DEFAULT_PREFS = { on: true, min: 60 };
const HORIZON_DAYS = 14, MAX_PENDING = 150;

export function getPrefs() {
  try { const v = JSON.parse(localStorage.getItem(REMIND_KEY) || 'null'); if (v && typeof v === 'object') return { on: v.on !== false, min: REMIND_OPTIONS.includes(+v.min) ? +v.min : DEFAULT_PREFS.min }; } catch (e) { /* dùng mặc định */ }
  return Object.assign({}, DEFAULT_PREFS);
}
export function setPrefs(p) { const v = Object.assign(getPrefs(), p || {}); try { localStorage.setItem(REMIND_KEY, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } return v; }

export const leadLabel = (m) => (m % 1440 === 0 ? m / 1440 + ' ngày' : m % 60 === 0 ? m / 60 + ' giờ' : m + ' phút');
const atOf = (date, hhmm, minus) => { const [y, mo, d] = date.split('-').map(Number), [h, mi] = hhmm.split(':').map(Number); return new Date(y, mo - 1, d, h, mi - minus, 0, 0); };
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 1) || 1; };   // số nguyên dương 31 bit, ổn định theo mã việc

/**
 * Các thông báo cần hẹn: mọi việc ngày chưa xong (chưa đánh giá 100%) bắt đầu trong HORIZON_DAYS ngày tới,
 * nhắc trước giờ bắt đầu `min` phút. Không hẹn lại những mốc đã qua. Sắp theo thời điểm nhắc.
 */
export function planReminders(tasksDay, taskWeeks, now, prefs, groups) {
  if (!prefs || !prefs.on) return [];
  const names = new Map(taskWeeks.map((w) => [w.id, w.name])), end = new Date(now.getTime() + HORIZON_DAYS * 864e5), used = new Set(), out = [];
  for (const d of tasksDay) {
    if (d.percent === 100 || !d.start || !d.date) continue;
    const at = atOf(d.date, d.start, prefs.min);
    if (!(at > now) || at > end) continue;
    let id = hash(d.id); while (used.has(id)) id = id % 2147483646 + 1; used.add(id);
    out.push({ id, at, title: d.name || names.get(d.taskWeekId) || 'Việc cần làm', body: 'Bắt đầu lúc ' + d.start + ' · ' + ((groups || {})[d.group] || '') + (groups ? ' · ' : '') + 'còn ' + leadLabel(prefs.min) });
  }
  return out.sort((a, b) => a.at - b.at).slice(0, MAX_PENDING);
}

/** Bộ nối Android: có khi đang chạy trong app APK (Capacitor) và plugin đã được cài. Đọc lúc gọi để kiểm thử thay được. */
export function nativePlugin() {
  const C = typeof window !== 'undefined' ? window.Capacitor : null;
  if (!C || !(C.isNativePlatform ? C.isNativePlatform() : false)) return null;
  return (C.Plugins && C.Plugins.LocalNotifications) || null;
}
export const nativeSupported = () => !!nativePlugin();

export async function permissionState(plugin = nativePlugin()) {
  if (!plugin) return 'unsupported';
  try { return (await plugin.checkPermissions()).display; } catch (e) { return 'unknown'; }
}
export async function askPermission(plugin = nativePlugin()) {
  if (!plugin) return 'unsupported';
  try { return (await plugin.requestPermissions()).display; } catch (e) { return 'unknown'; }
}
/** Android 12+ có thể chặn báo thức chính xác: khi đó thông báo vẫn đến nhưng có thể trễ vài phút. */
export async function exactState(plugin = nativePlugin()) {
  try { return plugin && plugin.checkExactNotificationSetting ? (await plugin.checkExactNotificationSetting()).exact_alarm : 'granted'; } catch (e) { return 'granted'; }
}
export async function openExactSettings(plugin = nativePlugin()) { try { if (plugin && plugin.changeExactNotificationSetting) await plugin.changeExactNotificationSetting(); } catch (e) { /* bỏ qua */ } }

/**
 * Hẹn lại toàn bộ thông báo theo dữ liệu hiện tại: xóa các thông báo đang chờ rồi hẹn mới.
 * Trả { scheduled, state } với state: 'ok' | 'off' | 'unsupported' | 'denied'.
 */
export async function syncReminders(store, opts = {}) {
  const plugin = opts.plugin || nativePlugin(); if (!plugin) return { scheduled: 0, state: 'unsupported' };
  const prefs = opts.prefs || getPrefs(), now = opts.now || new Date();
  try {
    const pend = await plugin.getPending(); const old = (pend && pend.notifications) || [];
    if (old.length) await plugin.cancel({ notifications: old.map((n) => ({ id: n.id })) });
    if (!prefs.on) return { scheduled: 0, state: 'off' };
    if ((await permissionState(plugin)) !== 'granted') return { scheduled: 0, state: 'denied' };
    const list = planReminders(store.tasksDay(), store.tasksWeek(), now, prefs, { company: 'Công ty', personal: 'Cá nhân' });
    if (!list.length) return { scheduled: 0, state: 'ok' };
    try { await plugin.createChannel({ id: 'nhacviec', name: 'Nhắc việc', description: 'Nhắc trước giờ bắt đầu từng việc', importance: 4, visibility: 1, vibration: true }); } catch (e) { /* kênh đã có */ }
    await plugin.schedule({ notifications: list.map((n) => ({ id: n.id, title: tr(n.title), body: tr(n.body), channelId: 'nhacviec', schedule: { at: n.at, allowWhileIdle: true } })) });
    return { scheduled: list.length, state: 'ok' };
  } catch (e) { return { scheduled: 0, state: 'error', error: String(e && e.message || e) }; }
}
/** Gửi một thông báo thử sau vài giây để kiểm tra điện thoại có hiện không. */
export async function sendTest(seconds = 5, plugin = nativePlugin()) {
  if (!plugin) return false;
  try { await plugin.createChannel({ id: 'nhacviec', name: 'Nhắc việc', importance: 4, visibility: 1, vibration: true }); } catch (e) { /* đã có */ }
  await plugin.schedule({ notifications: [{ id: 2147483000, title: tr('Thông báo thử'), body: tr('Nếu bạn thấy dòng này thì nhắc việc hoạt động.'), channelId: 'nhacviec', schedule: { at: new Date(Date.now() + seconds * 1000), allowWhileIdle: true } }] });
  return true;
}
