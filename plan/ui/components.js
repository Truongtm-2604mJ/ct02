// Thành phần giao diện dùng chung (trả về chuỗi HTML).
import { esc, pct, WD_SHORT, WD_LONG, weekday, fmtDM } from '../util.js';
import { GROUPS, MAX_SLOTS } from '../schema.js';

export const gcls = (g) => (g === 'company' ? 'co' : 'pe');

export function evalChip(d) {
  const p = d.percent;
  const cls = p === 100 ? 'full' : p == null ? '' : 'part';
  return '<button type="button" class="peval ' + cls + '" data-act="open" data-level="taskDay" data-id="' + esc(d.id) + '">' + (p == null ? 'Đánh giá' : p + '%') + '</button>';
}

/** Hàng vòng tròn: mỗi vòng là một khối thời gian; người dùng tự chạm để tô. */
export function circles(d, interactive = true) {
  const n = Math.min(d.slots, MAX_SLOTS), on = new Set(d.doneSlots);
  let h = '';
  for (let i = 0; i < n; i++) h += '<button type="button" class="cir ' + (on.has(i) ? 'on' : '') + '" ' + (interactive ? 'data-act="slot" data-id="' + esc(d.id) + '" data-i="' + i + '"' : 'disabled') + ' aria-label="Khối ' + (i + 1) + '" aria-pressed="' + on.has(i) + '">' + (i + 1) + '</button>';
  return '<div class="circles">' + h + '</div>';
}

/** Một dòng việc ngày kiểu sổ giấy: ô số khối, tên + giờ, nhãn đánh giá, hàng vòng tròn. */
export function dayRow(d, name) {
  return '<div class="prow"><button type="button" class="pbox" data-act="open" data-level="taskDay" data-id="' + esc(d.id) + '" aria-label="Số khối kế hoạch">' + d.slots + '</button>' +
    '<div class="pname" data-act="open" data-level="taskDay" data-id="' + esc(d.id) + '"><b>' + esc(name) + '</b><span>' + esc(d.start) + '–' + esc(d.end) + '</span></div>' + evalChip(d) + circles(d) + '</div>';
}

export function statusText(st) {
  return { dat: ['Đạt', 'ok'], khong_dat: ['Không đạt', 'no'], dang_dat: ['Đang đạt', 'ok'], dang_tut: ['Đang tụt', 'wip'] }[st] || ['', ''];
}

/** Ô điểm cho một nhóm: "3/4 · 75%", trạng thái, và còn thiếu bao nhiêu việc. */
export function scoreBox(group, s, status, need, th) {
  const [txt, cls] = statusText(status);
  return '<div class="score ' + gcls(group) + '"><span>' + GROUPS[group] + '</span><b>' + (s.total ? s.done + '/' + s.total + ' · ' + pct(s.rate) : 'Chưa có việc') + '</b>' +
    (s.total ? '<span class="st ' + cls + '">' + (txt || 'Ngưỡng ' + Math.round(th * 100) + '%') + (need > 0 && status !== 'dat' && status !== 'khong_dat' ? ' · còn ' + need + ' việc' : '') + '</span>' : '') + '</div>';
}

export function bar(rate, group) { return '<div class="bar2 ' + (group ? gcls(group) : '') + '"><i style="width:' + Math.round((rate || 0) * 100) + '%"></i></div>'; }

export function crumbs(list, currentIdx) {
  return '<div class="crumbs">' + list.map((c, i) => (i === currentIdx ? '<span class="cur">' + esc(c.label) + '</span>' : '<a href="' + esc(c.href) + '">' + esc(c.label) + '</a>')).join('<span class="sep">›</span>') + '</div>';
}

export function frame(group, inner, extra = '') { return '<div class="frame g-' + group + '"><div class="fh"><span>' + GROUPS[group] + '</span><span>' + extra + '</span></div>' + inner + '</div>'; }

export function dayChips(name, selected, group, companyDays) {
  const sel = new Set(selected || []);
  let h = '<div class="chips" data-days="' + name + '">';
  for (let d = 1; d <= 7; d++) { const dis = group === 'company' && !companyDays.includes(d); h += '<label style="margin:0"><input type="checkbox" name="' + name + '" value="' + d + '" ' + (sel.has(d) && !dis ? 'checked' : '') + (dis ? ' disabled' : '') + ' hidden><button type="button" data-act="chip" class="' + (sel.has(d) && !dis ? 'on' : '') + '" ' + (dis ? 'disabled' : '') + '>' + WD_SHORT[d] + '</button></label>'; }
  return h + '</div>';
}

export const opts = (list, sel) => list.map(([v, l]) => '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(l) + '</option>').join('');
export const weekOpts = (sel) => opts(Array.from({ length: 12 }, (_, i) => [i + 1, 'Tuần ' + (i + 1)]), sel);
export const dateLabel = (ymd) => WD_LONG[weekday(ymd)] + ', ' + fmtDM(ymd) + '/' + ymd.slice(0, 4);
export const segGroup = (sel, locked) => '<div class="seg2" data-seg="group">' + Object.entries(GROUPS).map(([k, v]) => '<button type="button" data-act="segpick" data-v="' + k + '" class="' + (sel === k ? 'on' : '') + '"' + (locked ? ' disabled' : '') + '>' + v + '</button>').join('') + '</div><input type="hidden" name="group" value="' + esc(sel) + '">';
