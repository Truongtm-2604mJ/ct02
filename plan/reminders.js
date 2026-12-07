// Nhắc việc: để sẵn điểm cắm. Bản web chưa gửi thông báo nền; khi đóng gói APK (Capacitor) sẽ thay bộ nối này
// bằng @capacitor/local-notifications. Giao diện chỉ gọi vào đây nên sau này không phải sửa các tab.
import { toMin, fromMin } from './util.js';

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
