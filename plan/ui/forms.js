// Biểu mẫu cho từng cấp. Mỗi biểu mẫu chỉ tạo/sửa đúng cấp của nó; kiểm tra hợp lệ nằm ở store.
import { esc, slotCount, isTime, toMin, addDays, mondayOf, today, weekday, WD_LONG, WD_SHORT } from '../util.js';
import { ib, tip } from './dom.js';
import { GROUPS, KINDS, MAX_SLOTS } from '../schema.js';
import { formData } from './dom.js';
import { dayChips, opts, weekOpts, segGroup } from './components.js';
import { PRIORITY } from '../schema.js';

const F = (label, html, hint) => '<div class="fld2"><label>' + label + (hint ? ' ' + tip(hint.replace(/<[^>]*>/g, '')) : '') + '</label>' + html + '</div>';
const inp = (name, v, ph, attrs = '') => '<input type="text" name="' + name + '" value="' + esc(v == null ? '' : v) + '" placeholder="' + esc(ph || '') + '" autocomplete="off" ' + attrs + '>';
const area = (name, v, rows = 3, ph = '') => '<textarea name="' + name + '" rows="' + rows + '" placeholder="' + esc(ph) + '" style="font-family:inherit;font-size:15px">' + esc(v || '') + '</textarea>';
/** Ô chọn mức ưu tiên (Cao / Vừa / Thấp). */
export const priField = (v) => { v = [1, 2, 3].includes(+v) ? +v : 2; return F('Ưu tiên', '<div class="seg2" data-seg="priority">' + Object.entries(PRIORITY).map(([k, t]) => '<button type="button" data-act="segpick" data-v="' + k + '" class="' + (v === +k ? 'on' : '') + '">' + t + '</button>').join('') + '</div><input type="hidden" name="priority" value="' + v + '">'); };
export const setPri = (form, v) => { v = [1, 2, 3].includes(+v) ? +v : 2; form.elements.priority.value = v; form.querySelectorAll('[data-seg=priority] button').forEach((b) => b.classList.toggle('on', +b.dataset.v === v)); };
const timeIn = (name, v) => '<input type="time" name="' + name + '" value="' + esc(v || '') + '" step="300">';

/** Gắn xử lý chung của biểu mẫu: chọn nhóm, chọn ngày, thông tin số vòng tròn, gửi. */
export function mount(body, { onSubmit, settings, onChange }) {
  const form = body.querySelector('form'), msg = body.querySelector('.err');
  const info = body.querySelector('[data-info]');
  const upd = () => {
    if (info) { const v = formData(form), n = slotCount(v.start, v.end, settings.slotMinutes); const nd = Array.isArray(v.days) ? v.days.length : 0; info.textContent = (isTime(v.start) && isTime(v.end) && toMin(v.end) > toMin(v.start) ? n + ' khối ' + settings.slotMinutes + ' phút' + (n > MAX_SLOTS ? ' (tối đa ' + MAX_SLOTS + ')' : '') : 'Giờ kết thúc phải sau giờ bắt đầu') + (Array.isArray(v.days) ? ' · làm ' + nd + ' ngày trong tuần' : ''); }
    if (onChange) onChange(form, formData(form));
  };
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'chip') { const cb = b.parentNode.querySelector('input'); cb.checked = !cb.checked; b.classList.toggle('on', cb.checked); upd(); }
    if (b.dataset.act === 'segpick') { b.parentNode.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); form.elements[b.parentNode.dataset.seg].value = b.dataset.v; upd(); }
    if (b.dataset.act === 'kindpick') { b.parentNode.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); form.elements.kind.value = b.dataset.v; form.classList.toggle('is-habit', b.dataset.v === 'habit'); upd(); }
  });
  form.addEventListener('input', upd); form.addEventListener('change', upd);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); msg.textContent = '';
    try { await onSubmit(formData(form)); } catch (err) { msg.textContent = err && err.message ? err.message : 'Không lưu được.'; }
  });
  upd(); return form;
}
const submitRow = (label = 'Lưu') => '<div class="err" role="alert"></div><div class="btnrow"><button type="submit" class="act">' + label + '</button></div>';

export function cycleForm(prev, suggestions, areas) {
  const nextMon = (() => { const t = today(); const m = mondayOf(t); return m < t ? addDays(m, 7) : m; })();
  const sugg = suggestions.length ? F('Mục tiêu chưa hoàn thành của chu kỳ trước (chọn để đưa sang)', suggestions.map((g) => '<label style="display:flex;gap:8px;margin:6px 0;color:var(--ink)"><input type="checkbox" name="carry" value="' + esc(g.id) + '" style="width:20px;height:20px"> <span><b>' + esc(g.name) + '</b> <span class="muted">' + GROUPS[g.group] + '</span></span></label>').join('')) : '';
  return '<form>' + F('Tên chu kỳ', inp('name', '', 'vd Chu kỳ 2 (Q1 2027)')) + F('Bắt đầu (phải là Thứ Hai)', '<input type="date" name="start" value="' + nextMon + '">', 'Gồm 12 tuần, tổng kết ở cuối tuần 12.') + F('Tầm nhìn của chu kỳ', area('vision', '', 3, 'Vì sao bạn làm chu kỳ này?')) + sugg + submitRow('Tạo chu kỳ') + '</form>';
}

export function goalForm(g, areas, locked) {
  g = g || { group: 'company' };
  return '<form>' + F('Nhóm', segGroup(g.group, locked), locked ? 'Mục tiêu đã có nhiệm vụ nên không đổi nhóm được.' : '') +
    F('Mục tiêu 12 tuần', inp('name', g.name, 'vd Hoàn thành dự án A')) + F('Thuộc lĩnh vực cuộc sống', '<select name="areaId">' + opts([['', '(không chọn)']].concat(areas.map((a) => [a.id, a.name])), g.areaId || '') + '</select>') +
    F('Vì sao quan trọng', area('why', g.why, 2)) + F('Chỉ số đo (nếu có)', inp('metric', g.metric, 'vd kg, trang sách, % hoàn thành')) +
    '<div class="two">' + F('Hiện tại', '<input type="number" inputmode="decimal" step="any" name="current" value="' + (g.current == null ? '' : g.current) + '">') + F('Đích', '<input type="number" inputmode="decimal" step="any" name="target" value="' + (g.target == null ? '' : g.target) + '">') + '</div>' + submitRow() + '</form>';
}

export function task12Form(t, goals, goalId, settings) {
  const goal = goals.find((x) => x.id === (t ? t.goalId : goalId)) || goals[0];
  t = t || { kind: 'weekly', fromWeek: 1, toWeek: 12, days: goal.group === 'company' ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 7], start: goal.group === 'company' ? '08:30' : '21:00', end: goal.group === 'company' ? '10:30' : '21:30' };
  return '<form>' +
    F('Kế thừa từ mục tiêu', '<select name="goalId">' + opts(goals.map((g) => [g.id, GROUPS[g.group] + ': ' + g.name]), goal.id) + '</select>') +
    F('Loại nhiệm vụ', '<div class="seg2" data-seg="kind">' + Object.entries(KINDS).map(([k, v]) => '<button type="button" data-act="kindpick" data-v="' + k + '" class="' + (t.kind === k ? 'on' : '') + '">' + v + '</button>').join('') + '</div><input type="hidden" name="kind" value="' + t.kind + '">', 'Cả hai đều được xếp vào mọi ngày bạn tích bên dưới. Thói quen dành cho việc lặp đều (ví dụ ngồi thiền), Theo tuần dành cho việc theo đợt.') +
    F('Tên nhiệm vụ', inp('name', t.name, 'vd Viết đặc tả / Ngồi thiền')) + F('Mô tả', area('desc', t.desc, 2)) + priField(t.priority) +
    '<div class="two">' + F('Từ tuần', '<select name="fromWeek">' + weekOpts(t.fromWeek) + '</select>') + F('Đến tuần', '<select name="toWeek">' + weekOpts(t.toWeek) + '</select>') + '</div>' +
    F('Các ngày làm trong tuần', dayChips('days', t.days, goal.group, settings.companyDays), (goal.group === 'company' ? 'Việc công ty chỉ xếp Thứ 2 đến Thứ 6. ' : '') + 'Ngày nào được tích thì ngày đó có việc.') +
    '<div class="two">' + F('Bắt đầu', timeIn('start', t.start)) + F('Kết thúc', timeIn('end', t.end)) + '</div><div class="muted" data-info></div>' + submitRow() + '</form>';
}

/** Mô tả ngắn của cấp trên, hiện dưới ô "Kế thừa từ". */
export const parentLine = (p) => p ? 'Cấp trên: <b>' + esc(p.name) + '</b> · ' + esc(p.start) + '–' + esc(p.end) + (p.days ? ' · ' + p.days.map((d) => WD_SHORT[d]).join(' ') + ' (' + p.days.length + ' ngày/tuần)' : '') : '';
const inheritBox = (p, label) => '<div class="inh"><div class="muted" data-inh>' + parentLine(p) + '</div>' + ib('⤵', label, 'data-act="inherit"') + '</div>';

export function taskWeekForm(w, candidates, week, settings) {
  const cand = w ? candidates.find((c) => c.id === w.task12Id) : candidates[0];
  const base = w || { task12Id: cand ? cand.id : '', name: '', desc: '', days: [], start: '', end: '', steps: [] };
  const sel = w ? '<div class="muted" style="margin-bottom:8px">Kế thừa từ nhiệm vụ 12 tuần: <b>' + esc((cand || {}).name || '') + '</b></div><input type="hidden" name="task12Id" value="' + esc(w.task12Id) + '">'
    : F('Kế thừa từ nhiệm vụ 12 tuần', '<select name="task12Id" data-fill>' + opts(candidates.map((c) => [c.id, GROUPS[c.group] + ': ' + c.name]), base.task12Id) + '</select>', 'Chỉ liên kết với cấp trên. Thông tin bên dưới bạn tự nhập, hoặc bấm nút để lấy từ cấp trên.');
  const group = (cand || {}).group || 'company';
  return '<form>' + sel + inheritBox(cand, 'Lấy thông tin từ cấp trên') + F('Tên nhiệm vụ tuần', inp('name', base.name, cand ? 'vd ' + cand.name : '')) + F('Mô tả chi tiết', area('desc', base.desc, 3, 'Cần làm gì, làm đến mức nào')) + priField(w ? base.priority : (cand || {}).priority) +
    F('Các bước nhỏ (mỗi dòng một bước)', area('steps', (base.steps || []).map((s) => s.text).join('\n'), 4, 'vd\nThu thập yêu cầu\nVẽ luồng xử lý')) +
    F('Các ngày làm trong tuần này', dayChips('days', base.days, group, settings.companyDays), 'Ngày nào được tích thì ngày đó có việc.') +
    '<div class="two">' + F('Bắt đầu', timeIn('start', base.start)) + F('Kết thúc', timeIn('end', base.end)) + '</div><div class="muted" data-info></div>' + submitRow() + '</form>';
}

export function taskDayForm(d, weekTasks, date, settings) {
  const base = d || { taskWeekId: weekTasks[0] ? weekTasks[0].id : '', name: '', desc: '', start: '', end: '' };
  const parent = d ? weekTasks.find((w) => w.id === d.taskWeekId) : weekTasks[0];
  const pick = d ? '<div class="muted" style="margin-bottom:8px">Kế thừa từ nhiệm vụ tuần: <b>' + esc((parent || {}).name || '') + '</b></div><input type="hidden" name="taskWeekId" value="' + esc(d.taskWeekId) + '">' : F('Kế thừa từ nhiệm vụ tuần', '<select name="taskWeekId" data-fill>' + opts(weekTasks.map((w) => [w.id, GROUPS[w.group] + ': ' + w.name]), base.taskWeekId) + '</select>', 'Chỉ liên kết với cấp trên. Tên, mô tả, ngày và giờ bạn tự nhập, hoặc bấm nút để lấy mô tả và giờ từ cấp trên.');
  return '<form>' + pick + (d ? '' : inheritBox(parent, 'Lấy mô tả và giờ từ cấp trên')) + F('Tên việc', inp('name', base.name, 'Để trống thì dùng tên nhiệm vụ tuần' + (parent ? ': ' + parent.name : '')), 'Không bắt buộc.') + F('Mô tả', area('desc', base.desc, 3, 'Việc này cần làm gì (chỉ hiện khi bấm vào việc)')) + priField(d ? base.priority : (parent || {}).priority) +
    F('Ngày', '<input type="date" name="date" value="' + esc((d && d.date) || date) + '">') + '<div class="two">' + F('Bắt đầu', timeIn('start', base.start)) + F('Kết thúc', timeIn('end', base.end)) + '</div><div class="muted" data-info></div>' + submitRow() + '</form>';
}

export function areaForm(a) {
  a = a || {};
  return '<form>' + F('Lĩnh vực cuộc sống', inp('name', a.name, 'vd Sức khỏe, Gia đình, Nghề nghiệp, Tài chính')) + F('Mục tiêu dài hạn của lĩnh vực này', area('longGoal', a.longGoal, 3, 'Bạn muốn ra sao sau 3 đến 5 năm?')) + submitRow() + '</form>';
}
export { WD_LONG, weekday };
