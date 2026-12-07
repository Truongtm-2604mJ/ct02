// Thành phần giao diện dùng chung (trả về chuỗi HTML).
import { esc, pct, WD_SHORT, WD_LONG, weekday, fmtDM } from '../util.js';
import { GROUPS, MAX_SLOTS, PRIORITY } from '../schema.js';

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

/** Xếp theo giờ bắt đầu trong ngày, cùng giờ thì ưu tiên cao (số nhỏ) lên trên. */
export const byTime = (a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : (a.priority || 2) - (b.priority || 2));

/** Dấu mức ưu tiên: ▲ cao, ● vừa, ▼ thấp. Chỉ là biểu tượng nhỏ, nhãn nằm ở aria-label / title. */
export const priBadge = (p) => { const k = [1, 2, 3].includes(+p) ? +p : 2; const t = 'Ưu tiên ' + PRIORITY[k].toLowerCase(); return '<span class="pri p' + k + '" title="' + t + '" aria-label="' + t + '">' + ['', '▲', '●', '▼'][k] + '</span>'; };

/** Một dòng việc ngày: dấu ưu tiên, tên, giờ (số khối chữ nhỏ), nhãn đánh giá, hàng vòng tròn. Trùng giờ chỉ là dấu ⚠ nhỏ. */
export function dayRow(d, name, clashNames) {
  const clash = clashNames && clashNames.length ? ' <span class="clash" title="Trùng giờ với: ' + esc(clashNames.join(', ')) + '" aria-label="Trùng giờ">⚠</span>' : '';
  return '<div class="prow"><div class="pbox" data-act="open" data-level="taskDay" data-id="' + esc(d.id) + '">' + priBadge(d.priority) + '</div>' +
    '<div class="pname" data-act="open" data-level="taskDay" data-id="' + esc(d.id) + '"><b>' + esc(name) + '</b><span>' + esc(d.start) + '–' + esc(d.end) + ' <small>· ' + d.slots + ' khối</small>' + clash + '</span></div>' + evalChip(d) + circles(d) + '</div>';
}

export function statusText(st) {
  return { dat: ['Đã đạt mục tiêu', 'ok'], khong_dat: ['Chưa đạt mục tiêu', 'no'], dang_dat: ['Đang đạt mục tiêu', 'ok'], dang_tut: ['Đang chậm so với mục tiêu', 'wip'] }[st] || ['', ''];
}

/** Ô điểm cho một nhóm: "3/4 · 75%", trạng thái, và còn thiếu bao nhiêu việc. */
export function scoreBox(group, s, status, need, th) {
  const [txt, cls] = statusText(status);
  const goal = s.total ? Math.ceil(th * s.total - 1e-9) : 0;
  return '<div class="score ' + gcls(group) + '"><span>' + GROUPS[group] + ' <button type="button" class="info" data-act="scoreinfo" data-g="' + group + '" aria-label="Giải thích cách tính điểm">ⓘ</button></span><b>' + (s.total ? s.done + '/' + s.total + ' việc xong · ' + pct(s.rate) : 'Chưa có việc') + '</b>' +
    (s.total ? (txt ? '<span class="st ' + cls + '">' + txt + '</span>' : '') + '<span class="muted sm">Mục tiêu ' + Math.round(th * 100) + '% = ' + goal + '/' + s.total + ' việc' + (need > 0 && status !== 'dat' && status !== 'khong_dat' ? ' · cần hoàn thành thêm ' + need + ' việc' : '') + '</span>' : '') + '</div>';
}

/** Lời giải thích cách tính điểm, dùng cho nút ⓘ. */
export function scoreHelp(group, th) {
  return 'Điểm nhóm ' + GROUPS[group] + ' = số việc ngày được đánh giá đúng 100% chia cho số việc ngày đã lên kế hoạch.\n\n' +
    'Chỉ đánh giá 100% mới tính là xong. 25%, 50%, 75% chưa tính.\n\n' +
    'Mục tiêu của nhóm là ' + Math.round(th * 100) + '%. Ví dụ có 40 việc thì cần ' + Math.ceil(th * 40 - 1e-9) + ' việc xong.\n\n' +
    '"Cần hoàn thành thêm N việc" là số việc còn phải đạt 100% để chạm mục tiêu, nếu bạn không thêm việc mới. Thêm việc mới sẽ làm mục tiêu tăng lên.\n\n' +
    'Mỗi việc ngày có các vòng tròn: một vòng là một khối thời gian bạn đã dùng. Vòng tròn chỉ để theo dõi thời gian, không ảnh hưởng điểm.';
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
