// Ngày dạng chuỗi YYYY-MM-DD <-> số ngày (tính theo UTC, không lệch múi giờ).
export const pad = (n) => (n < 10 ? '0' : '') + n;
export const isYmd = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromDay(dayNum(s)) === s;
export const dayNum = (s) => Math.floor(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5);
export const fromDay = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
export const addDays = (s, k) => fromDay(dayNum(s) + k);
/** 0 = Thứ Hai ... 6 = Chủ nhật */
export const dow = (s) => (((dayNum(s) + 3) % 7) + 7) % 7;
/** Thứ Hai gần ngày 5 của tháng nhất (cách sheet cũ chọn tuần đầu kỳ). */
export function monday5(year, month) {
  const d5 = dayNum(year + '-' + pad(month) + '-05');
  const back = (((d5 + 3) % 7) + 7) % 7, fwd = (7 - back) % 7;
  return fromDay(back <= fwd ? d5 - back : d5 + fwd);
}
export const monthKey = (y, m) => y + '-' + pad(m);
export const nextMonth = (y, m) => (m === 12 ? [y + 1, 1] : [y, m + 1]);
export const prevMonth = (y, m) => (m === 1 ? [y - 1, 12] : [y, m - 1]);
/** Tháng (năm, tháng) có Thứ Hai gần ngày 5 sát ngày start nhất. */
export function monthForStart(start) {
  const y = +start.slice(0, 4), m = +start.slice(5, 7); let best = null;
  for (const [yy, mm] of [prevMonth(y, m), [y, m], nextMonth(y, m)]) {
    const diff = Math.abs(dayNum(monday5(yy, mm)) - dayNum(start));
    if (!best || diff < best.diff) best = { year: yy, month: mm, diff };
  }
  return { year: best.year, month: best.month };
}
export const fmtDM = (s) => +s.slice(8, 10) + '/' + +s.slice(5, 7);
export const fmtDMY = (s) => s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4);
