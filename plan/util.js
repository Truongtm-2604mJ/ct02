// Tiện ích dùng chung: ngày giờ (chuỗi YYYY-MM-DD, HH:MM), mã định danh, thoát HTML.
export const pad = (n) => (n < 10 ? '0' : '') + n;

export function isoDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
export function today() { return isoDate(new Date()); }

const MS_DAY = 864e5;
export function dayNum(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd));
  return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / MS_DAY) : NaN;
}
export function fromDayNum(n) { return new Date(n * MS_DAY).toISOString().slice(0, 10); }
export function isDate(ymd) { return Number.isFinite(dayNum(ymd)) && fromDayNum(dayNum(ymd)) === ymd; }
export function addDays(ymd, n) { return fromDayNum(dayNum(ymd) + n); }
export function diffDays(a, b) { return dayNum(b) - dayNum(a); }
/** Thứ trong tuần theo kiểu Việt Nam: 1 = Thứ Hai ... 7 = Chủ nhật. */
export function weekday(ymd) { const w = new Date(dayNum(ymd) * MS_DAY).getUTCDay(); return w === 0 ? 7 : w; }
export function mondayOf(ymd) { return addDays(ymd, 1 - weekday(ymd)); }
export const isMonday = (ymd) => isDate(ymd) && weekday(ymd) === 1;

/** Tuần thứ mấy của chu kỳ (1 = tuần đầu). 0 nếu chưa đến ngày bắt đầu. Có thể lớn hơn 12 sau khi hết chu kỳ. */
export function weekOf(cycleStart, ymd) {
  const d = diffDays(cycleStart, ymd);
  return d < 0 ? 0 : Math.floor(d / 7) + 1;
}
export function weekStart(cycleStart, w) { return addDays(cycleStart, (w - 1) * 7); }
export function weekDates(cycleStart, w) { const s = weekStart(cycleStart, w); return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(s, i)); }

export const WD_LONG = ['', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'];
export const WD_SHORT = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
export const fmtDM = (ymd) => String(ymd).slice(8, 10) + '/' + String(ymd).slice(5, 7);
export const fmtDMY = (ymd) => fmtDM(ymd) + '/' + String(ymd).slice(0, 4);

export const isTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t));
export function toMin(t) { const m = /^(\d{2}):(\d{2})$/.exec(String(t)); return m ? +m[1] * 60 + +m[2] : NaN; }
export function fromMin(n) { return pad(Math.floor(n / 60)) + ':' + pad(n % 60); }
/** Số vòng tròn của một khung giờ: mỗi vòng là slot phút, làm tròn lên. 0 nếu giờ không hợp lệ. */
export function slotCount(start, end, slot) {
  const a = toMin(start), b = toMin(end);
  if (!(b > a) || !(slot > 0)) return 0;
  return Math.ceil((b - a) / slot);
}
export const overlap = (a1, a2, b1, b2) => toMin(a1) < toMin(b2) && toMin(b1) < toMin(a2);

let seq = 0;
export function uid(prefix) {
  let r;
  try { r = globalThis.crypto && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : null; } catch (e) { r = null; }
  if (!r) r = Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);
  return (prefix || 'x') + '_' + r;
}

export const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const pct = (r) => (r == null ? '—' : Math.round(r * 100) + '%');
export function sortBy(arr, ...keys) {
  return arr.slice().sort((x, y) => {
    for (const k of keys) { const a = typeof k === 'function' ? k(x) : x[k], b = typeof k === 'function' ? k(y) : y[k]; if (a < b) return -1; if (a > b) return 1; }
    return 0;
  });
}
