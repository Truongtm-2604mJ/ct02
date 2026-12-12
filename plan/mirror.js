// Đồng bộ hai chiều giữa kho dữ liệu trong máy và các bảng sửa được trên Google Sheet.
//
// Quy tắc:
//  - Mỗi dòng Sheet có cột "Mã". Dòng không có mã là dòng mới.
//  - So từng dòng với "mốc" (các dòng đã gửi lần đồng bộ trước):
//      chỉ Sheet đổi -> nhận về máy; chỉ máy đổi -> giữ, gửi lên Sheet; cả hai đổi -> bản sửa sau cùng thắng.
//  - Xóa trong Sheet = điền cột "Xóa". Dòng bị xóa hẳn khỏi Sheet không bị coi là xóa: dòng được khôi phục ở lần gửi sau. Dòng đánh Xóa mà máy không có thì bỏ khỏi Sheet.
//  - Dòng sai (thiếu tên, sai giờ, không tìm thấy mục cha...) không được nhận; dòng giữ nguyên trong Sheet kèm lý do ở cột "Ghi chú đồng bộ".
import { GROUPS, KINDS, PRIORITY, DIARY_MAX_TITLE, DIARY_MAX_BODY, BLOCK_COLORS, BLOCK_NAME_MAX } from './schema.js';
import { WD_SHORT, isDate, isTime, pad, dayNum, fromDayNum, sortBy } from './util.js';

export const COL_ID = 'Mã', COL_DEL = 'Xóa', COL_STAMP = 'Sửa lúc', COL_NOTE = 'Ghi chú đồng bộ';

// ---------- chuẩn hóa giá trị ----------
export const norm = (v) => {
  if (v == null || v === false) return '';
  if (v === true) return 'Có';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  return String(v).replace(/\r\n?/g, '\n').trim();
};
const yes = (v) => /^(x|✓|có|co|yes|true|1|xóa|xoá|xoa|delete)$/i.test(norm(v).normalize('NFC'));   // Sheets hay tự điền "x" thành "Xóa" (chữ tiêu đề cột) nên nhận cả chữ đó
const bad = (msg) => { throw new Error(msg); };
const numOrNull = (v, label) => { const t = norm(v).replace(',', '.'); if (t === '') return null; const x = Number(t); if (!Number.isFinite(x)) bad(label + ' phải là số'); return x; };
const intIn = (v, label, a, b) => { const x = numOrNull(v, label); if (x == null || !Number.isInteger(x) || x < a || x > b) bad(label + ' phải là số nguyên từ ' + a + ' đến ' + b); return x; };
function timeOf(v, label) {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(norm(v)); if (!m) bad(label + ' phải có dạng HH:MM'); const t = pad(+m[1]) + ':' + m[2];
  if (!isTime(t)) bad(label + ' không hợp lệ'); return t;
}
function dateOf(v, label) {
  const t = norm(v), d = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  const out = d ? d[3] + '-' + pad(+d[2]) + '-' + pad(+d[1]) : t.slice(0, 10);
  if (!isDate(out)) bad(label + ' phải có dạng YYYY-MM-DD'); return out;
}
function daysOf(v) {
  // T2 = Thứ Hai = 1 ... T7 = Thứ Bảy = 6, CN = 7. Chấp nhận cả số 2 đến 7 như "thứ 2".
  const toks = norm(v).toUpperCase().split(/[\s,;]+/).filter(Boolean), out = [];
  for (const t of toks) { const m = /^T?([2-7])$/.exec(t); const d = t === 'CN' ? 7 : m ? +m[1] - 1 : 0; if (!d) bad('Ngày "' + t + '" không hợp lệ (dùng T2 T3 T4 T5 T6 T7 CN)'); out.push(d); }
  return [...new Set(out)].sort();
}
const daysFmt = (a) => (a || []).map((d) => WD_SHORT[d]).join(' ');
function groupOf(v) { const t = norm(v).toLowerCase(); if (t === 'công ty' || t === 'company') return 'company'; if (t === 'cá nhân' || t === 'personal') return 'personal'; return bad('Nhóm phải là "Công ty" hoặc "Cá nhân"'); }
function kindOf(v) { const t = norm(v).toLowerCase(); if (t === 'thói quen' || t === 'thói quen hằng ngày' || t === 'habit') return 'habit'; if (t === 'theo tuần' || t === 'weekly' || t === '') return 'weekly'; return bad('Loại phải là "Thói quen" hoặc "Theo tuần"'); }
const stepsFmt = (st) => (st || []).map((s) => (s.done ? '[x] ' : '[ ] ') + s.text).join('\n');
function stepsOf(v, old) {
  const prev = new Map((old || []).map((s) => [s.text, s]));
  return norm(v).split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = /^\[( |x|X)\]\s*(.*)$/.exec(l), text = m ? m[2].trim() : l, done = m ? m[1].toLowerCase() === 'x' : false, p = prev.get(text);
    return { id: p ? p.id : undefined, text, done: m ? done : p ? p.done : false };
  }).filter((s) => s.text);
}
const slotsFmt = (a) => (a || []).map((i) => i + 1).join(' ');
function slotsOf(v) { return [...new Set(norm(v).split(/[\s,;]+/).filter(Boolean).map((t) => { const x = Number(t); if (!Number.isInteger(x) || x < 1 || x > 10) bad('Vòng đã tô "' + t + '" không hợp lệ (số từ 1 đến 10)'); return x - 1; }))].sort((a, b) => a - b); }
const priFmt = (p) => PRIORITY[p] || PRIORITY[2];
/** Ô "Ưu tiên" trong Sheet: Cao / Vừa / Thấp. Để trống thì giữ nguyên mức đang có (hoặc lấy của cấp trên). */
function priOf(v) {
  const t = norm(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); if (!t) return undefined;
  if (/^(cao|high|1)$/.test(t)) return 1; if (/^(vua|trung binh|tb|medium|2)$/.test(t)) return 2; if (/^(thap|low|3)$/.test(t)) return 3;
  return bad('Ưu tiên phải là Cao, Vừa hoặc Thấp');
}
const yesFmt = (b) => (b ? 'Có' : '');
// Màu của khối thời gian: Sheet ghi tên màu tiếng Việt (chọn từ danh sách), app chấp nhận cả mã tiếng Anh.
export const COLOR_VI = { green: 'Xanh lá', blue: 'Xanh dương', orange: 'Cam', purple: 'Tím', pink: 'Hồng', teal: 'Xanh ngọc', gray: 'Xám', red: 'Đỏ' };
function colorOf(v) {
  const t = norm(v).toLowerCase(); if (!t) return 'blue';
  const k = Object.keys(COLOR_VI).find((c) => c === t || COLOR_VI[c].toLowerCase() === t);
  return k || bad('Màu "' + norm(v) + '" không có trong danh sách (' + Object.values(COLOR_VI).join(', ') + ')');
}

// ---------- nhãn tham chiếu (cột tên mục cha) ----------
const PLAN_L = {
  cycle: (st, id) => { const c = st.cycle(id); return c ? c.name : ''; },
  goal: (st, id) => { const g = st.goal(id); return g ? L.cycle(st, g.cycleId) + ' / ' + g.name : ''; },
  task12: (st, id) => { const t = st.task12(id); return t ? L.cycle(st, t.cycleId) + ' / ' + t.name : ''; },
  taskWeek: (st, id) => { const w = st.taskWeek(id); return w ? L.cycle(st, w.cycleId) + ' / Tuần ' + w.week + ' / ' + w.name : ''; }
};
const PLAN_LISTERS = {
  cycle: (st) => st.cycles().map((c) => c.id),
  goal: (st) => st.cycles().flatMap((c) => st.goals(c.id).map((g) => g.id)),
  task12: (st) => st.tasks12().map((t) => t.id),
  taskWeek: (st) => st.tasksWeek().map((w) => w.id)
};
/** Tìm mã mục cha từ (nhãn, mã) người dùng ghi. Ném lỗi tiếng Việt nếu không xác định được. */
function resolve(st, kind, label, id, base, what) {
  label = norm(label); id = norm(id);
  const ids = LISTERS[kind](st), labelOf = (i) => L[kind](st, i), old = (base && base.labels && base.labels[kind]) || {};
  if (id && ids.includes(id)) {
    if (!label || label === labelOf(id) || label === old[id]) return id;
    const m = ids.filter((i) => labelOf(i) === label);
    if (m.length === 1) return m[0];
    return bad('Không tìm thấy ' + what + ' "' + label + '"');
  }
  if (!label) return bad('Thiếu ' + what);
  let m = ids.filter((i) => labelOf(i) === label);
  if (!m.length) m = ids.filter((i) => old[i] === label);
  if (m.length === 1) return m[0];
  return bad(m.length ? 'Có ' + m.length + ' ' + what + ' trùng tên "' + label + '": hãy điền cột mã' : 'Không tìm thấy ' + what + ' "' + label + '"');
}
function areaId(st, name) {
  name = norm(name); if (!name) return '';
  const m = st.life().areas.filter((a) => a.name.toLowerCase() === name.toLowerCase());
  if (m.length !== 1) bad(m.length ? 'Có nhiều lĩnh vực trùng tên "' + name + '"' : 'Không tìm thấy lĩnh vực "' + name + '"');
  return m[0].id;
}

// ---------- định nghĩa các bảng ----------
// cols: các cột dữ liệu theo thứ tự. get(rec, st) -> giá trị ô. ro = chỉ để xem (không so sánh, không nhận về).
// parse(row, st, base, old) -> trường để lưu (row: object theo tên cột). save/remove gọi vào kho.
const settingsRows = [['vision', 'Tầm nhìn cuộc sống'], ['slotMinutes', 'Một khối (phút)'], ['defaultFreeFrom', 'Tối rảnh từ (mặc định)'], ['thCompany', 'Ngưỡng đạt công ty (%)'], ['thPersonal', 'Ngưỡng đạt cá nhân (%)']];

export const TABLES = [
  {
    key: 'cycles', sheet: 'Chu kỳ', cols: [{ h: 'Tên' }, { h: 'Bắt đầu' }, { h: 'Tầm nhìn' }, { h: 'Ngưỡng công ty %' }, { h: 'Ngưỡng cá nhân %' }, { h: 'Đã kết thúc' }],
    list: (st) => st.cycles(), get: (st, id) => st.cycle(id),
    cells: (c) => [c.name, c.start, c.vision, Math.round(c.thresholds.company * 100), Math.round(c.thresholds.personal * 100), yesFmt(c.closed)],
    parse: (r) => ({ name: norm(r['Tên']), start: dateOf(r['Bắt đầu'], 'Bắt đầu'), vision: norm(r['Tầm nhìn']), thresholds: { company: intIn(r['Ngưỡng công ty %'], 'Ngưỡng công ty %', 1, 100) / 100, personal: intIn(r['Ngưỡng cá nhân %'], 'Ngưỡng cá nhân %', 1, 100) / 100 }, closed: yes(r['Đã kết thúc']) }),
    save(st, f, id) {
      let c = id ? st.cycle(id) : null;
      if (!c) { c = st.createCycle({ id, name: f.name, start: f.start, vision: f.vision, thresholds: f.thresholds }); }
      else { st.updateCycle(c.id, { name: f.name, start: f.start, vision: f.vision, thresholds: f.thresholds }); }
      if (f.closed && !st.cycle(c.id).closed) st.closeCycle(c.id); else if (!f.closed && st.cycle(c.id).closed) st.reopenCycle(c.id);
      return st.cycle(c.id);
    },
    remove: (st, id) => st.remove('cycle', id)
  },
  {
    key: 'areas', sheet: 'Lĩnh vực', cols: [{ h: 'Lĩnh vực' }, { h: 'Mục tiêu dài hạn' }],
    list: (st) => st.life().areas.map((a) => Object.assign({ updatedAt: st.life().updatedAt }, a)), get: (st, id) => { const a = st.life().areas.find((x) => x.id === id); return a ? Object.assign({ updatedAt: st.life().updatedAt }, a) : null; },
    cells: (a) => [a.name, a.longGoal],
    parse: (r) => { const name = norm(r['Lĩnh vực']); if (!name) bad('Thiếu tên lĩnh vực'); return { name, longGoal: norm(r['Mục tiêu dài hạn']) }; },
    save(st, f, id) {
      const life = st.life(), areas = life.areas.slice(), nid = id || 'lv_' + Math.random().toString(36).slice(2, 10);
      const i = areas.findIndex((a) => a.id === nid);
      if (i >= 0) areas[i] = { id: nid, name: f.name, longGoal: f.longGoal }; else areas.push({ id: nid, name: f.name, longGoal: f.longGoal });
      st.saveLife({ areas }); return { id: nid };
    },
    remove: (st, id) => st.removeArea(id)
  },
  {
    key: 'settings', sheet: 'Cài đặt', fixed: true, cols: [{ h: 'Tên cài đặt', ro: true }, { h: 'Giá trị' }],
    list: (st) => settingsRows.map(([k]) => ({ id: k, updatedAt: (st.settings().updatedAt || '') > (st.life().updatedAt || '') ? st.settings().updatedAt : st.life().updatedAt })), get: (st, id) => (settingsRows.some(([k]) => k === id) ? { id } : null),
    cells: (r, st) => { const s = st.settings(); const name = settingsRows.find(([k]) => k === r.id)[1]; const v = { vision: st.life().vision, slotMinutes: s.slotMinutes, defaultFreeFrom: s.defaultFreeFrom, thCompany: Math.round(s.thresholds.company * 100), thPersonal: Math.round(s.thresholds.personal * 100) }[r.id]; return [name, v]; },
    parse: (r, st, base, old, id) => {
      const v = r['Giá trị'];
      switch (id) {
        case 'vision': return { vision: norm(v) };
        case 'slotMinutes': return { slotMinutes: intIn(v, 'Một khối (phút)', 5, 120) };
        case 'defaultFreeFrom': return { defaultFreeFrom: timeOf(v, 'Tối rảnh từ') };
        case 'thCompany': return { thresholds: { company: intIn(v, 'Ngưỡng công ty', 1, 100) / 100 } };
        case 'thPersonal': return { thresholds: { personal: intIn(v, 'Ngưỡng cá nhân', 1, 100) / 100 } };
        default: return bad('Cài đặt "' + id + '" không tồn tại');
      }
    },
    save(st, f, id) { if (f.vision != null) st.saveLife({ vision: f.vision }); else { const s = st.settings(); st.saveSettings({ slotMinutes: f.slotMinutes != null ? f.slotMinutes : s.slotMinutes, defaultFreeFrom: f.defaultFreeFrom || s.defaultFreeFrom, thresholds: Object.assign({}, s.thresholds, f.thresholds || {}) }); } return { id }; },
    remove: () => bad('Không xóa được dòng cài đặt')
  },
  {
    key: 'goals', sheet: 'Mục tiêu', refs: [['Chu kỳ', 'Mã chu kỳ']], cols: [{ h: 'Chu kỳ' }, { h: 'Mã chu kỳ', id: true }, { h: 'Nhóm' }, { h: 'Lĩnh vực' }, { h: 'Mục tiêu' }, { h: 'Vì sao' }, { h: 'Chỉ số' }, { h: 'Hiện tại' }, { h: 'Đích' }, { h: 'Hoàn thành' }],
    list: (st) => st.cycles().flatMap((c) => st.goals(c.id)), get: (st, id) => st.goal(id),
    cells: (g, st) => [L.cycle(st, g.cycleId), g.cycleId, GROUPS[g.group], (st.life().areas.find((a) => a.id === g.areaId) || {}).name || '', g.name, g.why, g.metric, g.current, g.target, yesFmt(g.done)],
    parse: (r, st, base) => ({ cycleId: resolve(st, 'cycle', r['Chu kỳ'], r['Mã chu kỳ'], base, 'chu kỳ'), group: groupOf(r['Nhóm']), areaId: areaId(st, r['Lĩnh vực']), name: norm(r['Mục tiêu']), why: norm(r['Vì sao']), metric: norm(r['Chỉ số']), current: numOrNull(r['Hiện tại'], 'Hiện tại'), target: numOrNull(r['Đích'], 'Đích'), done: yes(r['Hoàn thành']) }),
    save: (st, f, id) => st.saveGoal(Object.assign({ id }, f)),
    remove: (st, id) => st.remove('goal', id)
  },
  {
    key: 'tasks12', sheet: 'Nhiệm vụ 12 tuần', cols: [{ h: 'Mục tiêu' }, { h: 'Mã mục tiêu', id: true }, { h: 'Loại' }, { h: 'Nhiệm vụ' }, { h: 'Mô tả' }, { h: 'Ưu tiên', opt: true }, { h: 'Từ tuần' }, { h: 'Đến tuần' }, { h: 'Ngày' }, { h: 'Buổi/tuần' }, { h: 'Bắt đầu' }, { h: 'Kết thúc' }, { h: 'Đang dùng' }],
    list: (st) => st.tasks12(), get: (st, id) => st.task12(id),
    cells: (t, st) => [L.goal(st, t.goalId), t.goalId, t.kind === 'habit' ? 'Thói quen' : 'Theo tuần', t.name, t.desc, priFmt(t.priority), t.fromWeek, t.toWeek, daysFmt(t.days), t.sessions, t.start, t.end, t.active ? 'Có' : 'Không'],
    parse: (r, st, base) => { const kind = kindOf(r['Loại']); const days = daysOf(r['Ngày']); return { goalId: resolve(st, 'goal', r['Mục tiêu'], r['Mã mục tiêu'], base, 'mục tiêu'), kind, name: norm(r['Nhiệm vụ']), desc: norm(r['Mô tả']), priority: priOf(r['Ưu tiên']), fromWeek: intIn(r['Từ tuần'], 'Từ tuần', 1, 12), toWeek: intIn(r['Đến tuần'], 'Đến tuần', 1, 12), days, sessions: kind === 'habit' ? days.length : intIn(r['Buổi/tuần'], 'Buổi/tuần', 1, 7), start: timeOf(r['Bắt đầu'], 'Bắt đầu'), end: timeOf(r['Kết thúc'], 'Kết thúc'), active: !/^(không|khong|no|false|0)$/i.test(norm(r['Đang dùng'])) }; },
    save: (st, f, id) => st.saveTask12(Object.assign({ id }, f)),
    remove: (st, id) => st.remove('task12', id)
  },
  {
    key: 'tasksWeek', sheet: 'Nhiệm vụ tuần', cols: [{ h: 'Nhiệm vụ 12 tuần' }, { h: 'Mã nhiệm vụ 12 tuần', id: true }, { h: 'Tuần' }, { h: 'Nhiệm vụ tuần' }, { h: 'Mô tả' }, { h: 'Ưu tiên', opt: true }, { h: 'Các bước' }, { h: 'Buổi/tuần' }, { h: 'Ngày' }, { h: 'Bắt đầu' }, { h: 'Kết thúc' }],
    list: (st) => st.tasksWeek(), get: (st, id) => st.taskWeek(id),
    cells: (w, st) => [L.task12(st, w.task12Id), w.task12Id, w.week, w.name, w.desc, priFmt(w.priority), stepsFmt(w.steps), w.sessions, daysFmt(w.days), w.start, w.end],
    parse: (r, st, base, old) => ({ task12Id: resolve(st, 'task12', r['Nhiệm vụ 12 tuần'], r['Mã nhiệm vụ 12 tuần'], base, 'nhiệm vụ 12 tuần'), week: intIn(r['Tuần'], 'Tuần', 1, 12), name: norm(r['Nhiệm vụ tuần']), desc: norm(r['Mô tả']), priority: priOf(r['Ưu tiên']), steps: stepsOf(r['Các bước'], old && old.steps), sessions: intIn(r['Buổi/tuần'], 'Buổi/tuần', 1, 7), days: daysOf(r['Ngày']), start: timeOf(r['Bắt đầu'], 'Bắt đầu'), end: timeOf(r['Kết thúc'], 'Kết thúc') }),
    check: (st, f, old) => { if (old && old.week !== f.week) bad('Không đổi được tuần của nhiệm vụ tuần đã có'); if (old && old.task12Id !== f.task12Id) bad('Không đổi được nhiệm vụ 12 tuần của nhiệm vụ tuần đã có'); },
    save: (st, f, id) => st.saveTaskWeek(Object.assign({ id }, f)),
    remove: (st, id) => st.remove('taskWeek', id)
  },
  {
    key: 'tasksDay', sheet: 'Việc ngày', cols: [{ h: 'Nhiệm vụ tuần' }, { h: 'Mã nhiệm vụ tuần', id: true }, { h: 'Tên', opt: true }, { h: 'Mô tả', opt: true }, { h: 'Ưu tiên', opt: true }, { h: 'Ngày' }, { h: 'Thứ', ro: true }, { h: 'Nhóm', ro: true }, { h: 'Bắt đầu' }, { h: 'Kết thúc' }, { h: 'Vòng đã tô' }, { h: 'Tổng vòng', ro: true }, { h: 'Đánh giá %' }, { h: 'Xong', ro: true }, { h: 'Feedback' }],
    list: (st) => st.tasksDay(), get: (st, id) => st.taskDay(id),
    cells: (d, st) => [L.taskWeek(st, d.taskWeekId), d.taskWeekId, d.name || '', d.desc || '', priFmt(d.priority), d.date, WD_SHORT[(new Date(dayNum(d.date) * 864e5).getUTCDay() || 7)], GROUPS[d.group], d.start, d.end, slotsFmt(d.doneSlots), d.slots, d.percent == null ? '' : d.percent, d.percent === 100 ? 'Có' : '', d.feedback],
    parse: (r, st, base) => { const pc = norm(r['Đánh giá %']); const p = pc === '' ? null : Number(pc.replace('%', '')); if (p !== null && ![0, 25, 50, 75, 100].includes(p)) bad('Đánh giá % phải là 0, 25, 50, 75 hoặc 100'); return { taskWeekId: resolve(st, 'taskWeek', r['Nhiệm vụ tuần'], r['Mã nhiệm vụ tuần'], base, 'nhiệm vụ tuần'), name: norm(r['Tên']), desc: norm(r['Mô tả']), priority: priOf(r['Ưu tiên']), date: dateOf(r['Ngày'], 'Ngày'), start: timeOf(r['Bắt đầu'], 'Bắt đầu'), end: timeOf(r['Kết thúc'], 'Kết thúc'), doneSlots: slotsOf(r['Vòng đã tô']), percent: p, feedback: norm(r['Feedback']) }; },
    save(st, f, id) { const d = st.saveTaskDay({ id, taskWeekId: f.taskWeekId, name: f.name, desc: f.desc, priority: f.priority, date: f.date, start: f.start, end: f.end, doneSlots: f.doneSlots }); return st.setEvaluation(d.id, f.percent, f.feedback); },
    remove: (st, id) => st.remove('taskDay', id)
  },
  {
    key: 'notes', sheet: 'Ghi chú ngày', cols: [{ h: 'Biết ơn' }, { h: 'Ghi chú' }, { h: 'Một câu về hôm nay' }, { h: 'Rảnh từ' }],
    list: (st) => st.allNotes(), get: (st, id) => { const n = st.allNotes().find((x) => x.id === id); return n || null; },
    cells: (n) => [n.gratitude, n.notes, n.oneSentence, n.freeFrom],
    idFromRow: (r) => dateOf(r[COL_ID], 'Mã (ngày)'),
    parse: (r) => { const ff = norm(r['Rảnh từ']); return { gratitude: norm(r['Biết ơn']), notes: norm(r['Ghi chú']), oneSentence: norm(r['Một câu về hôm nay']), freeFrom: ff ? timeOf(ff, 'Rảnh từ') : '' }; },
    save(st, f, id) { return st.saveNote(id, f); },
    remove: (st, id) => st.remove('note', id)
  },
  {
    // Nhật ký: mỗi ngày một bài, mã là ngày. Cột "Ngày viết" chỉ để đọc cho dễ (dòng mới thêm tay có thể điền ngày vào đây thay cho cột Mã).
    key: 'diary', sheet: 'Nhật ký', cols: [{ h: 'Ngày viết', ro: true }, { h: 'Tiêu đề' }, { h: 'Nội dung' }],
    list: (st) => st.allDiary(), get: (st, id) => (st.hasDiary(id) ? st.diary(id) : null),
    cells: (n) => [n.id, n.title, n.body],
    idFromRow: (r) => { const v = norm(r[COL_ID]) || norm(r['Ngày viết']); return v ? dateOf(v, 'Mã (ngày)') : ''; },
    parse: (r) => {
      const title = norm(r['Tiêu đề']), body = norm(r['Nội dung']);
      if (title.length > DIARY_MAX_TITLE) bad('Tiêu đề dài quá ' + DIARY_MAX_TITLE + ' ký tự');
      if (body.length > DIARY_MAX_BODY) bad('Nội dung dài quá ' + DIARY_MAX_BODY + ' ký tự (hiện ' + body.length + '). Hãy chia sang ngày khác hoặc rút gọn.');
      if (!title && !body) bad('Bài nhật ký trống');
      return { title, body };
    },
    save(st, f, id) { return st.saveDiary(id, f); },
    remove: (st, id) => st.remove('diary', id)
  },
  {
    // Khối thời gian: mỗi tuần một dòng riêng, nên sửa giờ riêng từng tuần được.
    key: 'blocks', sheet: 'Khối thời gian', cols: [{ h: 'Chu kỳ' }, { h: 'Mã chu kỳ', id: true }, { h: 'Tuần' }, { h: 'Tên khối' }, { h: 'Màu' }, { h: 'Ngày' }, { h: 'Bắt đầu' }, { h: 'Kết thúc' }, { h: 'Ghi chú' }],
    list: (st) => st.blocks(), get: (st, id) => st.block(id),
    cells: (b, st) => [L.cycle(st, b.cycleId), b.cycleId, b.week, b.name, COLOR_VI[b.color] || COLOR_VI.blue, daysFmt(b.days), b.start, b.end, b.note],
    parse: (r, st, base) => {
      const name = norm(r['Tên khối']); if (!name) bad('Thiếu tên khối'); if (name.length > BLOCK_NAME_MAX) bad('Tên khối dài quá ' + BLOCK_NAME_MAX + ' ký tự');
      const days = daysOf(r['Ngày']); if (!days.length) bad('Chọn ít nhất một ngày (T2 T3 T4 T5 T6 T7 CN)');
      const start = timeOf(r['Bắt đầu'], 'Bắt đầu'), end = timeOf(r['Kết thúc'], 'Kết thúc');
      return { cycleId: resolve(st, 'cycle', r['Chu kỳ'], r['Mã chu kỳ'], base, 'chu kỳ'), week: intIn(r['Tuần'], 'Tuần', 1, 12), name, color: colorOf(r['Màu']), days, start, end, note: norm(r['Ghi chú']) };
    },
    check: (st, f, old) => { if (old && old.week !== f.week) bad('Không đổi được tuần của khối đã có (hãy thêm khối mới cho tuần khác)'); if (old && old.cycleId !== f.cycleId) bad('Không đổi được chu kỳ của khối đã có'); },
    save: (st, f, id) => st.saveBlock(Object.assign({ id }, f)),
    remove: (st, id) => st.remove('block', id)
  },
  {
    key: 'reviews', sheet: 'Review tuần', cols: [{ h: 'Chu kỳ' }, { h: 'Mã chu kỳ', id: true }, { h: 'Tuần' }, { h: 'Làm tốt' }, { h: 'Vướng mắc' }, { h: 'Điều chỉnh' }],
    list: (st) => st.cycles().flatMap((c) => st.reviews(c.id)), get: (st, id) => st.cycles().flatMap((c) => st.reviews(c.id)).find((x) => x.id === id) || null,
    cells: (r, st) => [L.cycle(st, r.cycleId), r.cycleId, r.week, r.good, r.block, r.adjust],
    parse: (r, st, base) => ({ cycleId: resolve(st, 'cycle', r['Chu kỳ'], r['Mã chu kỳ'], base, 'chu kỳ'), week: intIn(r['Tuần'], 'Tuần', 1, 12), good: norm(r['Làm tốt']), block: norm(r['Vướng mắc']), adjust: norm(r['Điều chỉnh']) }),
    idFromFields: (f) => f.cycleId + ':' + f.week,
    save(st, f, id) { return st.saveReview({ cycleId: f.cycleId, week: f.week, good: f.good, block: f.block, adjust: f.adjust }); },
    remove: (st, id) => st.remove('review', id)
  }
];
export const EDIT_SHEETS = TABLES.map((t) => t.sheet);
const PLAN_TABLES = TABLES;
const L = PLAN_L, LISTERS = PLAN_LISTERS;
export const headersOf = (T) => [COL_ID].concat(T.cols.map((c) => c.h), [COL_DEL, COL_STAMP, COL_NOTE]);
const cmpCols = (T) => T.cols.map((c, i) => (c.ro ? -1 : i)).filter((i) => i >= 0);
const vec = (T, cells) => cmpCols(T).map((i) => norm(cells[i]));
const eqv = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);

// ---------- đọc bảng từ Sheet ----------
function readTable(T, raw) {
  const out = { rows: [], ignored: null };
  if (!raw || !raw.headers || !raw.headers.length) return out;
  // Cột mới thêm sau (opt) được phép thiếu: Sheet bố cục cũ vẫn đọc được, ô thiếu coi như "không có thông tin" (giữ giá trị trong máy).
  // Thiếu cột cốt lõi thì bỏ qua cả bảng và KHÔNG ghi đè bảng đó trên Sheet.
  const have = raw.headers.map(norm), need = [COL_ID].concat(T.cols.filter((c) => !c.opt).map((c) => c.h));
  if (need.some((h) => !have.includes(h))) { out.ignored = (raw.rows || []).some((r) => r.some((c) => norm(c) !== '')); out.skip = out.ignored; return out; }
  out.missing = T.cols.filter((c) => c.opt && !have.includes(c.h)).map((c) => c.h);
  (raw.rows || []).forEach((cells, i) => {
    const o = {}; have.forEach((h, j) => { o[h] = cells[j]; });
    if (T.cols.every((c) => norm(o[c.h]) === '') && norm(o[COL_ID]) === '') return;   // dòng trống
    out.rows.push({ line: i + 2, obj: o, id: norm(o[COL_ID]), del: yes(o[COL_DEL]), stamp: norm(o[COL_STAMP]), cells: T.cols.map((c) => o[c.h]) });
  });
  return out;
}

// ---------- gộp ----------
/**
 * Gộp bảng Sheet vào kho trong máy rồi dựng các bảng để gửi lại.
 * pulled: { tables: { [tên sheet]: { headers, rows } }, at }. base: mốc lần trước (hoặc null).
 */
export function merge(store, pulled, base, nowIso, defs) {
  // defs: bảng và nhãn của một nhóm dữ liệu khác (Chi tiêu dùng chung phần gộp này). Không có thì là Kế hoạch.
  const TABLES = (defs && defs.tables) || PLAN_TABLES, L = (defs && defs.labels) || PLAN_L, LISTERS = (defs && defs.listers) || PLAN_LISTERS, sortFor = (defs && defs.sortFor) || planSort;
  const rep = { fromSheet: 0, created: 0, deleted: 0, toSheet: 0, overwrittenPhone: 0, overwrittenSheet: 0, rejected: [], ignoredSheets: [] };
  const rejected = {}; TABLES.forEach((T) => { rejected[T.key] = []; });
  const sheet = {}; TABLES.forEach((T) => { sheet[T.key] = readTable(T, pulled.tables && pulled.tables[T.sheet]); if (sheet[T.key].ignored) rep.ignoredSheets.push(T.sheet); });
  const B = base && base.rows ? base : { rows: {}, labels: {} };
  const pullTime = pulled.at || nowIso;
  const reject = (T, row, msg) => { rejected[T.key].push({ row, error: msg }); rep.rejected.push({ sheet: T.sheet, line: row.line, error: msg }); };
  const phoneRow = (T, rec) => vec(T, T.cells(rec, store));
  const changes = { n: 0 };

  // 1) xóa theo cột "Xóa" (mọi bảng, từ cấp trên xuống để kéo theo cấp dưới)
  for (const T of TABLES) {
    for (const row of sheet[T.key].rows) {
      if (!row.del) continue;
      const id = T.idFromRow ? tryId(T, row) : row.id;
      if (!id || !T.get(store, id)) { row.handled = 'deleted'; continue; }   // máy chưa từng có dòng này: bỏ khỏi Sheet, không tính là xóa
      try { T.remove(store, id); rep.deleted++; changes.n++; row.handled = 'deleted'; } catch (e) { reject(T, row, 'Không xóa được: ' + e.message); row.handled = 'rejected'; }
    }
  }
  // 2) thêm / sửa, từ cấp trên xuống
  for (const T of TABLES) {
    const baseRows = B.rows[T.key] || {};
    const ids = new Set();
    for (const row of sheet[T.key].rows) {
      if (row.handled) continue;
      let id = T.idFromRow ? tryId(T, row, true) : row.id; if (id === null) { reject(T, row, 'Mã (ngày) phải có dạng YYYY-MM-DD'); continue; }
      const rec = id ? T.get(store, id) : null;
      if (rec && sheet[T.key].missing && sheet[T.key].missing.length) {   // Sheet cũ thiếu cột mới: lấy giá trị trong máy cho các ô đó
        const pc = T.cells(rec, store); T.cols.forEach((c, j) => { if (sheet[T.key].missing.includes(c.h)) { row.obj[c.h] = pc[j]; row.cells[j] = pc[j]; } });
      }
      const sv = vec(T, row.cells);
      const baseVec = id ? baseRows[id] : null;
      const apply = (isNew) => {
        const old = rec ? Object.assign({}, rec) : null;
        const f = T.parse(row.obj, store, B, old, id);
        if (T.check) T.check(store, f, old);
        if (T.idFromFields && !id) id = T.idFromFields(f);
        const saved = T.save(store, f, id || undefined);
        row.savedId = (saved && saved.id) || id; changes.n++;
      };
      if (!id || !rec) {
        // dòng mới, hoặc mã lạ
        if (id && baseVec && !T.fixed) {
          // đã từng gửi mà máy không còn: máy đã xóa. Nếu Sheet không đổi thì để rơi khỏi Sheet; nếu Sheet có sửa thì tạo lại.
          if (eqv(sv, baseVec)) { row.handled = 'phone-deleted'; continue; }
        }
        try { apply(true); rep.created++; row.handled = 'created'; } catch (e) { reject(T, row, e.message); }
        continue;
      }
      if (ids.has(id)) { reject(T, row, 'Mã bị trùng ở dòng khác'); continue; }
      ids.add(id);
      const pv = phoneRow(T, rec);
      if (eqv(sv, pv)) { row.handled = 'same'; continue; }
      const sheetCh = baseVec ? !eqv(sv, baseVec) : true, phoneCh = baseVec ? !eqv(pv, baseVec) : false;
      const phoneTime = rec.updatedAt || '';
      const sheetTime = row.stamp && row.stamp > (B.at || '') ? row.stamp : pullTime;
      let takeSheet = sheetCh && !phoneCh;
      if (sheetCh && phoneCh) { takeSheet = sheetTime >= phoneTime; if (takeSheet) rep.overwrittenPhone++; else rep.overwrittenSheet++; }
      if (takeSheet) { try { apply(false); rep.fromSheet++; row.handled = 'applied'; } catch (e) { if (sheetCh && phoneCh) rep.overwrittenPhone--; reject(T, row, e.message); } }
      else row.handled = 'phone-wins';
    }
  }
  // 3) dựng các bảng để gửi; mốc mới
  const out = {}, newBase = { rows: {}, labels: { cycle: {}, goal: {}, task12: {}, taskWeek: {} }, at: nowIso };
  for (const k of Object.keys(L)) LISTERS[k](store).forEach((i) => { newBase.labels[k][i] = L[k](store, i); });
  for (const T of TABLES) {
    if (sheet[T.key].skip) { newBase.rows[T.key] = B.rows[T.key] || {}; continue; }   // bảng Sheet không đọc được: để nguyên trên Sheet, giữ mốc cũ
    const recs = sortFor(T, T.list(store)), rows = [], br = {}, keep = new Set(rejected[T.key].map((r) => r.row.id).filter(Boolean));
    for (const id of keep) if ((B.rows[T.key] || {})[id]) br[id] = B.rows[T.key][id];   // dòng đang lỗi: giữ mốc cũ để lần sau còn biết ai sửa
    for (const rec of recs) {
      if (keep.has(rec.id)) continue;   // dòng Sheet đang lỗi thay chỗ bản trong máy cho tới khi được sửa
      const cells = T.cells(rec, store), v = vec(T, cells);
      br[rec.id] = v; rows.push([rec.id].concat(cells.map((c) => (c == null ? '' : c)), ['', '', '']));
    }
    newBase.rows[T.key] = br; rep.toSheet += rows.length;
    for (const r of rejected[T.key]) {
      const have = headersOf(T); rows.push(have.map((h) => (h === COL_NOTE ? r.error : h === COL_STAMP ? '' : r.row.obj[h] == null ? '' : r.row.obj[h])));
    }
    out[T.sheet] = { headers: headersOf(T), rows };
  }
  rep.changedPhone = changes.n;
  return { tables: out, base: newBase, report: rep };
}
export function tryId(T, row, soft) { try { return T.idFromRow(row.obj); } catch (e) { return soft ? (norm(row.obj[COL_ID]) === '' ? '' : null) : ''; } }

function planSort(T, recs) {
  switch (T.key) {
    case 'cycles': return sortBy(recs, 'start');
    case 'notes': return sortBy(recs, 'id');
    case 'tasksDay': return sortBy(recs, 'date', 'start', 'createdAt');
    case 'tasksWeek': return sortBy(recs, 'cycleId', 'week', 'createdAt');
    case 'blocks': return sortBy(recs, 'cycleId', 'week', 'start', 'name');
    default: return recs;
  }
}
export { daysFmt, fromDayNum };
