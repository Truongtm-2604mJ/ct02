// Kho dữ liệu: giữ toàn bộ bản ghi trong bộ nhớ, ghi xuống adapter (IndexedDB) ngay khi đổi.
// Mọi quy tắc nghiệp vụ nằm ở đây: 4 cấp Mục tiêu 12 tuần > Nhiệm vụ 12 tuần > Nhiệm vụ tuần > Việc ngày.
import { STORES, GROUPS, KINDS, PERCENTS, WEEKS, MAX_SLOTS, BLOCK_COLORS, BLOCK_NAME_MAX, DEFAULT_SETTINGS, DEFAULT_LIFE, DIARY_MAX_TITLE, DIARY_MAX_BODY, FORMAT, fail } from './schema.js';
import { uid, isDate, isMonday, weekday, weekOf, weekStart, addDays, isTime, toMin, slotCount, clamp, sortBy, overlap } from './util.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const str = (v, max = 2000) => String(v == null ? '' : v).trim().slice(0, max);
const intIn = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const num = (v) => (v === '' || v == null || !Number.isFinite(+v) ? null : +v);
const DIARY_ID = /^\d{4}-\d{2}-\d{2}$/;      // bài nhật ký thật: mã là ngày. Bài trong thùng rác có mã dạng x_<ngày>_<giờ xóa>.
export const TRASH_DAYS = 30;                  // bài trong thùng rác được giữ bấy nhiêu ngày rồi tự xóa hẳn

export function createStore(adapter, opts = {}) {
  const nowIso = opts.now || (() => new Date().toISOString());
  const T = {}; STORES.forEach((s) => { T[s] = new Map(); });
  const listeners = new Set();
  let pending = Promise.resolve(), lastError = null;

  // ---------- nền tảng ----------
  function persist(store, rec) { pending = pending.then(() => adapter.put(store, rec)).catch((e) => { lastError = e; }); }
  function unpersist(store, id) { pending = pending.then(() => adapter.del(store, id)).catch((e) => { lastError = e; }); }
  function emit(type) { listeners.forEach((fn) => { try { fn({ type }); } catch (e) { /* người nghe lỗi không được làm hỏng dữ liệu */ } }); }
  function put(store, rec, quiet) {
    rec.updatedAt = nowIso(); if (!rec.createdAt) rec.createdAt = rec.updatedAt;
    T[store].set(rec.id, rec); persist(store, rec);
    if (store !== 'meta') markDirty();
    if (!quiet) emit(store);
    return clone(rec);
  }
  function del(store, id) { T[store].delete(id); unpersist(store, id); if (store !== 'meta') markDirty(); }
  let seq = 0, gen = 0;
  function markDirty() {
    seq++;
    const s = T.meta.get('sync') || { id: 'sync', dirty: false };
    if (!s.dirty) { s.dirty = true; s.dirtyAt = nowIso(); T.meta.set('sync', s); persist('meta', s); }
  }
  const all = (store) => [...T[store].values()];
  /** Giữ mã do Sheet gửi nếu hợp lệ và chưa dùng; không thì tạo mã mới. */
  const mk = (prefix, given, store) => (typeof given === 'string' && /^[A-Za-z0-9_-]{3,60}$/.test(given) && !T[store].has(given) ? given : uid(prefix));
  const must = (store, id, msg) => { const r = T[store].get(id); if (!r) fail('not_found', msg); return r; };

  async function load() {
    for (const s of STORES) { T[s].clear(); (await adapter.all(s)).forEach((r) => T[s].set(r.id, r)); }
    if (!T.meta.has('settings')) T.meta.set('settings', clone(DEFAULT_SETTINGS));
    if (!T.meta.has('life')) T.meta.set('life', clone(DEFAULT_LIFE));
    emit('load');
  }

  // ---------- đọc ----------
  const S = {
    adapterKind: adapter.kind, load, flush: () => pending, lastError: () => lastError,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    settings() { return clone(Object.assign({}, DEFAULT_SETTINGS, T.meta.get('settings') || {})); },
    life() { return clone(Object.assign({}, DEFAULT_LIFE, T.meta.get('life') || {})); },
    syncState() { return clone(T.meta.get('sync') || { id: 'sync', dirty: false }); },
    cycles() { return sortBy(all('cycles'), 'start').map(clone); },
    cycle(id) { const c = T.cycles.get(id); return c ? clone(c) : null; },
    /** Chu kỳ đang chạy (chưa kết thúc); nếu không có thì chu kỳ gần nhất. */
    currentCycle() {
      const cs = sortBy(all('cycles'), 'start');
      const open = cs.filter((c) => !c.closed);
      return clone(open[open.length - 1] || cs[cs.length - 1] || null);
    },
    goals(cycleId, group) { return sortBy(all('goals').filter((g) => g.cycleId === cycleId && (!group || g.group === group)), 'order', 'createdAt').map(clone); },
    goal(id) { const g = T.goals.get(id); return g ? clone(g) : null; },
    tasks12(f = {}) { return sortBy(all('tasks12').filter((t) => (!f.goalId || t.goalId === f.goalId) && (!f.cycleId || t.cycleId === f.cycleId) && (!f.group || t.group === f.group)), 'createdAt').map(clone); },
    task12(id) { const t = T.tasks12.get(id); return t ? clone(t) : null; },
    tasksWeek(f = {}) { return sortBy(all('tasksWeek').filter((t) => (!f.cycleId || t.cycleId === f.cycleId) && (!f.week || t.week === f.week) && (!f.task12Id || t.task12Id === f.task12Id) && (!f.group || t.group === f.group)), 'createdAt').map(clone); },
    taskWeek(id) { const t = T.tasksWeek.get(id); return t ? clone(t) : null; },
    tasksDay(f = {}) {
      const dates = f.dates ? new Set(f.dates) : null;
      return sortBy(all('tasksDay').filter((d) => (!f.date || d.date === f.date) && (!dates || dates.has(d.date)) && (!f.taskWeekId || d.taskWeekId === f.taskWeekId) && (!f.cycleId || d.cycleId === f.cycleId) && (!f.group || d.group === f.group)), 'date', 'start', (d) => d.priority || 2, 'createdAt').map(clone);
    },
    taskDay(id) { const d = T.tasksDay.get(id); return d ? clone(d) : null; },
    /** Các việc ngày khác cùng nhóm, cùng ngày mà khung giờ chồng lên việc này (để báo trùng giờ). */
    clashes(id) { const d = T.tasksDay.get(id); return d ? all('tasksDay').filter((x) => x.id !== id && x.date === d.date && x.group === d.group && overlap(d.start, d.end, x.start, x.end)).map(clone) : []; },
    note(date) { return clone(T.notes.get(date) || { id: date, gratitude: '', notes: '', oneSentence: '', freeFrom: '' }); },
    review(cycleId, week) { return clone(T.reviews.get(cycleId + ':' + week) || { id: cycleId + ':' + week, cycleId, week, good: '', block: '', adjust: '' }); },
    reviews(cycleId) { return all('reviews').filter((r) => r.cycleId === cycleId).map(clone); },
    allNotes() { return all('notes').map(clone); },
    /** Khối thời gian của một chu kỳ (lọc theo tuần nếu cho), xếp theo giờ bắt đầu. */
    blocks(f = {}) { return sortBy(all('blocks').filter((b) => (!f.cycleId || b.cycleId === f.cycleId) && (!f.week || b.week === f.week)), 'week', 'start', 'name').map(clone); },
    block(id) { const b = T.blocks.get(id); return b ? clone(b) : null; },
    /** Nhật ký: mỗi ngày một bài, mã là ngày YYYY-MM-DD. Ngày chưa viết trả về bài trống (chưa lưu). */
    diary(date) { return clone(T.diary.get(date) || { id: date, title: '', body: '' }); },
    hasDiary(date) { return DIARY_ID.test(date) && T.diary.has(date); },
    allDiary() { return sortBy(all('diary').filter((r) => DIARY_ID.test(r.id)), 'id').map(clone); },
    /** Thùng rác nhật ký: bài đã xóa, mới xóa trước. Mỗi bài có thêm date (ngày viết), deletedAt và expiresAt. */
    trashDiary() {
      return all('diary').filter((r) => r.deletedAt).sort((a, b) => (a.deletedAt < b.deletedAt ? 1 : a.deletedAt > b.deletedAt ? -1 : 0))
        .map((r) => Object.assign(clone(r), { expiresAt: new Date(Date.parse(r.deletedAt) + TRASH_DAYS * 864e5).toISOString() }));
    },
    /** Mục tiêu chưa hoàn thành của chu kỳ trước, làm gợi ý cho chu kỳ mới. */
    suggestions(cycleId) {
      const cs = sortBy(all('cycles'), 'start'), i = cs.findIndex((c) => c.id === cycleId);
      if (i <= 0) return [];
      return this.goals(cs[i - 1].id).filter((g) => !g.done);
    },
    counts() { const o = {}; STORES.forEach((s) => { o[s] = T[s].size; }); return o; },
    /** Điều gì sẽ mất khi xóa: dùng để hỏi lại trước khi xóa. */
    impact(kind, id) {
      const r = { goals: 0, tasks12: 0, tasksWeek: 0, tasksDay: 0, doneDays: 0 };
      const days = all('tasksDay'), weeks = all('tasksWeek'), t12 = all('tasks12'), gs = all('goals');
      let g = [], t = [], w = [], d = [];
      if (kind === 'cycle') { g = gs.filter((x) => x.cycleId === id); t = t12.filter((x) => x.cycleId === id); w = weeks.filter((x) => x.cycleId === id); d = days.filter((x) => x.cycleId === id); }
      else if (kind === 'goal') { g = [{}]; t = t12.filter((x) => x.goalId === id); const ts = new Set(t.map((x) => x.id)); w = weeks.filter((x) => ts.has(x.task12Id)); const ws = new Set(w.map((x) => x.id)); d = days.filter((x) => ws.has(x.taskWeekId)); }
      else if (kind === 'task12') { t = [{}]; w = weeks.filter((x) => x.task12Id === id); const ws = new Set(w.map((x) => x.id)); d = days.filter((x) => ws.has(x.taskWeekId)); }
      else if (kind === 'taskWeek') { w = [{}]; d = days.filter((x) => x.taskWeekId === id); }
      else if (kind === 'taskDay') { d = [{}]; }
      r.goals = g.length; r.tasks12 = t.length; r.tasksWeek = w.length; r.tasksDay = d.length; r.doneDays = d.filter((x) => x.percent != null).length;
      return r;
    }
  };

  // ---------- ghi: cài đặt, cuộc sống ----------
  S.saveSettings = function (patch) {
    const s = Object.assign(S.settings(), patch || {});
    if (!(s.slotMinutes >= 5 && s.slotMinutes <= 120)) fail('bad_slot', 'Độ dài một vòng tròn phải từ 5 đến 120 phút.');
    if (!isTime(s.defaultFreeFrom)) fail('bad_time', 'Giờ rảnh buổi tối không hợp lệ.');
    s.companyDays = (s.companyDays || []).filter((d) => intIn(d, 1, 7));
    for (const k of ['company', 'personal']) { const v = +s.thresholds[k]; if (!(v > 0 && v <= 1)) fail('bad_threshold', 'Ngưỡng đạt phải lớn hơn 0 và không quá 100%.'); s.thresholds[k] = v; }
    s.id = 'settings'; return put('meta', s);
  };
  S.saveLife = function (patch) {
    const l = Object.assign(S.life(), patch || {});
    l.vision = str(l.vision, 4000);
    l.areas = (l.areas || []).map((a) => ({ id: a.id || uid('lv'), name: str(a.name, 80), longGoal: str(a.longGoal, 1000) })).filter((a) => a.name);
    const seen = new Set(); l.areas.forEach((a) => { const k = a.name.toLowerCase(); if (seen.has(k)) fail('dup_area', 'Hai lĩnh vực trùng tên: ' + a.name); seen.add(k); });
    l.id = 'life'; return put('meta', l);
  };
  S.removeArea = function (id) {
    const l = S.life(); l.areas = l.areas.filter((a) => a.id !== id); S.saveLife(l);
    all('goals').filter((g) => g.areaId === id).forEach((g) => { g.areaId = ''; put('goals', g, true); });
    emit('goals');
  };

  // ---------- ghi: chu kỳ ----------
  S.createCycle = function (c) {
    if (all('cycles').some((x) => !x.closed)) fail('open_cycle', 'Cần kết thúc chu kỳ hiện tại trước khi tạo chu kỳ mới.');
    if (!isMonday(c.start)) fail('not_monday', 'Ngày bắt đầu phải là Thứ Hai.');
    const prev = sortBy(all('cycles'), 'start').pop();
    if (prev && c.start <= addDays(prev.start, WEEKS * 7 - 1)) fail('overlap', 'Chu kỳ mới phải bắt đầu sau khi chu kỳ trước kết thúc (hết tuần 12).');
    const s = S.settings();
    return put('cycles', { id: mk('cy', c.id, 'cycles'), name: str(c.name, 80) || 'Chu kỳ ' + (all('cycles').length + 1), start: c.start, vision: str(c.vision, 2000), thresholds: Object.assign({}, s.thresholds, c.thresholds || {}), closed: false });
  };
  S.updateCycle = function (id, patch) {
    const c = must('cycles', id, 'Không tìm thấy chu kỳ.');
    if (patch.start && patch.start !== c.start) {
      if (!isMonday(patch.start)) fail('not_monday', 'Ngày bắt đầu phải là Thứ Hai.');
      if (all('tasksDay').some((d) => d.cycleId === id)) fail('has_days', 'Đã có việc ngày nên không đổi được ngày bắt đầu.');
      c.start = patch.start;
    }
    if (patch.name != null) c.name = str(patch.name, 80) || c.name;
    if (patch.vision != null) c.vision = str(patch.vision, 2000);
    if (patch.thresholds) for (const k of ['company', 'personal']) if (patch.thresholds[k] != null) { const v = +patch.thresholds[k]; if (!(v > 0 && v <= 1)) fail('bad_threshold', 'Ngưỡng đạt phải lớn hơn 0 và không quá 100%.'); c.thresholds[k] = v; }
    return put('cycles', c);
  };
  S.closeCycle = function (id) { const c = must('cycles', id, 'Không tìm thấy chu kỳ.'); c.closed = true; c.closedAt = nowIso(); return put('cycles', c); };
  S.reopenCycle = function (id) {
    if (all('cycles').some((x) => !x.closed && x.id !== id)) fail('open_cycle', 'Đang có một chu kỳ khác chưa kết thúc.');
    const c = must('cycles', id, 'Không tìm thấy chu kỳ.'); c.closed = false; delete c.closedAt; return put('cycles', c);
  };
  const openCycle = (id) => { const c = must('cycles', id, 'Không tìm thấy chu kỳ.'); if (c.closed) fail('closed', 'Chu kỳ này đã kết thúc, chỉ xem.'); return c; };

  // ---------- ghi: Mục tiêu 12 tuần ----------
  S.saveGoal = function (g) {
    const old = g.id ? T.goals.get(g.id) : null;
    const cycleId = old ? old.cycleId : g.cycleId; openCycle(cycleId);
    if (!GROUPS[g.group]) fail('bad_group', 'Chọn nhóm Công ty hoặc Cá nhân.');
    if (old && old.group !== g.group && all('tasks12').some((t) => t.goalId === old.id)) fail('group_locked', 'Mục tiêu đã có nhiệm vụ nên không đổi nhóm được.');
    const name = str(g.name, 200); if (!name) fail('no_name', 'Nhập tên mục tiêu.');
    const areaId = str(g.areaId, 60); if (areaId && !S.life().areas.some((a) => a.id === areaId)) fail('bad_area', 'Lĩnh vực không tồn tại.');
    const rec = Object.assign({ id: mk('mt', g.id, 'goals'), order: all('goals').length, done: false }, old || {}, { cycleId, group: g.group, areaId, name, why: str(g.why), metric: str(g.metric, 200), current: num(g.current), target: num(g.target), done: !!g.done });
    return put('goals', rec);
  };
  S.setGoalDone = function (id, done) { const g = must('goals', id, 'Không tìm thấy mục tiêu.'); g.done = !!done; return put('goals', g); };

  // ---------- ghi: Nhiệm vụ 12 tuần ----------
  function checkTimes(group, days, start, end, label) {
    if (!isTime(start) || !isTime(end)) fail('bad_time', label + ': giờ bắt đầu và kết thúc không hợp lệ.');
    if (!(toMin(end) > toMin(start))) fail('bad_time', label + ': giờ kết thúc phải sau giờ bắt đầu.');
    const n = slotCount(start, end, S.settings().slotMinutes);
    if (n > MAX_SLOTS) fail('too_long', label + ': tối đa ' + MAX_SLOTS + ' vòng tròn (' + MAX_SLOTS * S.settings().slotMinutes + ' phút). Hãy tách thành hai việc.');
    if (group === 'company') { const ok = S.settings().companyDays; if (days.some((d) => !ok.includes(d))) fail('company_days', 'Việc công ty chỉ xếp vào Thứ 2 đến Thứ 6.'); }
  }
  /** Mức ưu tiên hợp lệ đầu tiên trong các giá trị đưa vào; không có thì 2 (vừa). */
  const pri = (...vs) => { for (const v of vs) if (v !== undefined && v !== null && v !== '' && [1, 2, 3].includes(+v)) return +v; return 2; };
  const dayList = (v) => [...new Set((v || []).map(Number).filter((d) => intIn(d, 1, 7)))].sort();
  S.saveTask12 = function (t) {
    const old = t.id ? T.tasks12.get(t.id) : null;
    const goal = must('goals', old ? (t.goalId || old.goalId) : t.goalId, 'Chọn mục tiêu 12 tuần cho nhiệm vụ này.');
    openCycle(goal.cycleId);
    if (!KINDS[t.kind]) fail('bad_kind', 'Chọn loại nhiệm vụ.');
    const name = str(t.name, 200); if (!name) fail('no_name', 'Nhập tên nhiệm vụ.');
    const fromWeek = +t.fromWeek || 1, toWeek = +t.toWeek || WEEKS;
    if (!intIn(fromWeek, 1, WEEKS) || !intIn(toWeek, 1, WEEKS) || fromWeek > toWeek) fail('bad_weeks', 'Khoảng tuần không hợp lệ (từ 1 đến ' + WEEKS + ').');
    const days = dayList(t.days); if (!days.length) fail('no_days', 'Chọn ít nhất một ngày trong tuần.');
    checkTimes(goal.group, days, t.start, t.end, 'Nhiệm vụ "' + name + '"');
    const sessions = days.length;   // số ngày làm trong tuần = số ngày đã chọn (chọn ngày là chính, không còn ô "số buổi" riêng)
    const rec = Object.assign({ id: mk('n12', t.id, 'tasks12'), active: true }, old || {}, { priority: pri(t.priority, old && old.priority), goalId: goal.id, cycleId: goal.cycleId, group: goal.group, kind: t.kind, name, desc: str(t.desc, 4000), fromWeek, toWeek, days, sessions, start: t.start, end: t.end, active: t.active !== false });
    const saved = put('tasks12', rec, true);
    if (old && old.goalId !== goal.id) { // đổi mục tiêu: kéo theo các cấp dưới
      all('tasksWeek').filter((w) => w.task12Id === rec.id).forEach((w) => { w.goalId = goal.id; w.group = goal.group; put('tasksWeek', w, true); });
      all('tasksDay').filter((d) => T.tasksWeek.get(d.taskWeekId) && T.tasksWeek.get(d.taskWeekId).task12Id === rec.id).forEach((d) => { d.group = goal.group; put('tasksDay', d, true); });
    }
    emit('tasks12'); return saved;
  };

  // ---------- ghi: Nhiệm vụ tuần ----------
  S.saveTaskWeek = function (w) {
    const old = w.id ? T.tasksWeek.get(w.id) : null;
    const parent = must('tasks12', old ? old.task12Id : w.task12Id, 'Chọn nhiệm vụ 12 tuần cho nhiệm vụ tuần này.');
    openCycle(parent.cycleId);
    const week = old ? old.week : +w.week;
    if (!intIn(week, 1, WEEKS)) fail('bad_week', 'Tuần không hợp lệ.');
    if (week < parent.fromWeek || week > parent.toWeek) fail('out_of_range', 'Tuần ' + week + ' nằm ngoài khoảng tuần ' + parent.fromWeek + ' đến ' + parent.toWeek + ' của nhiệm vụ 12 tuần.');
    const name = str(w.name, 200); if (!name) fail('no_name', 'Nhập tên nhiệm vụ tuần.');
    const days = dayList(w.days); if (!days.length) fail('no_days', 'Chọn ít nhất một ngày trong tuần.');
    checkTimes(parent.group, days, w.start, w.end, 'Nhiệm vụ tuần "' + name + '"');
    const sessions = days.length;   // như nhiệm vụ 12 tuần: số ngày làm trong tuần = số ngày đã chọn
    const steps = (w.steps || []).map((s) => ({ id: s.id || uid('st'), text: str(s.text, 300), done: !!s.done })).filter((s) => s.text);
    const rec = Object.assign({ id: mk('nw', w.id, 'tasksWeek'), auto: false }, old || {}, { priority: pri(w.priority, old && old.priority, parent.priority), task12Id: parent.id, goalId: parent.goalId, cycleId: parent.cycleId, group: parent.group, week, name, desc: str(w.desc, 4000), steps, sessions, days, start: w.start, end: w.end });
    return put('tasksWeek', rec);
  };

  // ---------- ghi: Việc ngày ----------
  S.saveTaskDay = function (d) {
    const old = d.id ? T.tasksDay.get(d.id) : null;
    const tw = must('tasksWeek', old ? old.taskWeekId : d.taskWeekId, 'Chọn nhiệm vụ tuần cho việc ngày này.');
    const cyc = openCycle(tw.cycleId);
    const date = old && !d.date ? old.date : d.date;
    if (!isDate(date)) fail('bad_date', 'Ngày không hợp lệ.');
    if (weekOf(cyc.start, date) !== tw.week) fail('wrong_week', 'Ngày này không nằm trong tuần ' + tw.week + ' của nhiệm vụ tuần.');
    checkTimes(tw.group, [weekday(date)], d.start, d.end, 'Việc ngày');
    const slots = slotCount(d.start, d.end, S.settings().slotMinutes);
    let doneSlots = (old ? old.doneSlots : d.doneSlots || []).filter((i) => intIn(i, 0, slots - 1));
    if (d.doneSlots && old) doneSlots = d.doneSlots.filter((i) => intIn(i, 0, slots - 1));
    const rec = Object.assign({ id: mk('nd', d.id, 'tasksDay'), percent: null, feedback: '', doneSlots: [], name: '', desc: '' }, old || {}, { priority: pri(d.priority, old && old.priority, tw.priority), name: d.name !== undefined ? str(d.name, 200) : (old ? old.name || '' : ''), desc: d.desc !== undefined ? str(d.desc, 4000) : (old ? old.desc || '' : ''), taskWeekId: tw.id, task12Id: tw.task12Id, goalId: tw.goalId, cycleId: tw.cycleId, group: tw.group, week: tw.week, date, start: d.start, end: d.end, slots, doneSlots: [...new Set(doneSlots)].sort((a, b) => a - b) });
    return put('tasksDay', rec);
  };
  /** Tên hiển thị của việc ngày: tên riêng nếu có, không thì tên nhiệm vụ tuần. */
  S.dayName = function (d, fallback) { if (d && d.name) return d.name; const w = d && T.tasksWeek.get(d.taskWeekId); return (w && w.name) || fallback || 'Việc'; };
  S.setSlot = function (id, idx, on) {
    const d = must('tasksDay', id, 'Không tìm thấy việc ngày.');
    if (!intIn(idx, 0, d.slots - 1)) fail('bad_slot', 'Vòng tròn không tồn tại.');
    const s = new Set(d.doneSlots); if (on === undefined ? !s.has(idx) : on) s.add(idx); else s.delete(idx);
    d.doneSlots = [...s].sort((a, b) => a - b); return put('tasksDay', d);
  };
  S.setEvaluation = function (id, percent, feedback) {
    const d = must('tasksDay', id, 'Không tìm thấy việc ngày.');
    if (percent !== null && !PERCENTS.includes(percent)) fail('bad_percent', 'Phần trăm phải là ' + PERCENTS.join(', ') + '.');
    d.percent = percent; d.feedback = str(feedback, 4000); d.evaluatedAt = percent == null ? null : nowIso(); return put('tasksDay', d);
  };
  S.toggleStep = function (taskWeekId, stepId, done) {
    const w = must('tasksWeek', taskWeekId, 'Không tìm thấy nhiệm vụ tuần.'); const s = w.steps.find((x) => x.id === stepId); if (!s) return null;
    s.done = done === undefined ? !s.done : !!done; return put('tasksWeek', w);
  };

  // ---------- ghi: khối thời gian (tự đặt tên, linh hoạt theo từng tuần) ----------
  /** Lưu một khối cho MỘT tuần. Muốn áp cho nhiều tuần thì gọi cho từng tuần (xem addBlockWeeks). */
  S.saveBlock = function (b) {
    const old = b.id ? T.blocks.get(b.id) : null;
    if (old) b = Object.assign({}, old, b);   // sửa một phần: trường không gửi thì giữ nguyên
    const cy = openCycle(old ? old.cycleId : b.cycleId);
    const week = old ? old.week : +b.week;
    if (!intIn(week, 1, WEEKS)) fail('bad_week', 'Tuần không hợp lệ.');
    const name = str(b.name, BLOCK_NAME_MAX); if (!name) fail('no_name', 'Nhập tên khối thời gian.');
    const days = dayList(b.days); if (!days.length) fail('no_days', 'Chọn ít nhất một ngày trong tuần.');
    if (!isTime(b.start) || !isTime(b.end)) fail('bad_time', 'Giờ bắt đầu và kết thúc của khối không hợp lệ.');
    if (!(toMin(b.end) > toMin(b.start))) fail('bad_time', 'Giờ kết thúc phải sau giờ bắt đầu.');
    const color = BLOCK_COLORS[b.color] ? b.color : (old && old.color) || 'blue';
    const rec = Object.assign({ id: mk('kh', b.id, 'blocks') }, old || {}, { cycleId: cy.id, week, name, color, days, start: b.start, end: b.end, note: str(b.note, 500) });
    return put('blocks', rec);
  };
  /** Thêm cùng một khối cho các tuần từ fromWeek đến toWeek (mỗi tuần là một bản ghi riêng, sửa riêng được). */
  S.addBlockWeeks = function (b, fromWeek, toWeek) {
    const a = +fromWeek, z = +toWeek;
    if (!intIn(a, 1, WEEKS) || !intIn(z, 1, WEEKS) || a > z) fail('bad_weeks', 'Khoảng tuần không hợp lệ (từ 1 đến ' + WEEKS + ').');
    const out = []; for (let w = a; w <= z; w++) out.push(S.saveBlock(Object.assign({}, b, { id: undefined, week: w })));
    return out;
  };
  /** Sao chép các khối của tuần trước sang tuần này (bỏ qua khối giống hệt đã có). Trả về số khối mới. */
  S.copyBlocksFromPrevWeek = function (cycleId, week) {
    openCycle(cycleId);
    if (!intIn(week, 2, WEEKS)) fail('bad_week', 'Tuần 1 không có tuần trước để sao chép.');
    const same = (x, y) => x.name === y.name && x.start === y.start && x.end === y.end && x.days.join() === y.days.join();
    const have = S.blocks({ cycleId, week }); let n = 0;
    for (const b of S.blocks({ cycleId, week: week - 1 })) { if (have.some((h) => same(h, b))) continue; S.saveBlock({ cycleId, week, name: b.name, color: b.color, days: b.days, start: b.start, end: b.end, note: b.note }); n++; }
    return n;
  };

  // ---------- ghi: ghi chú ngày, review ----------
  S.saveNote = function (date, patch) {
    if (!isDate(date)) fail('bad_date', 'Ngày không hợp lệ.');
    const n = Object.assign(S.note(date), patch || {}); n.id = date;
    n.gratitude = str(n.gratitude, 500); n.notes = str(n.notes, 4000); n.oneSentence = str(n.oneSentence, 500);
    if (n.freeFrom && !isTime(n.freeFrom)) fail('bad_time', 'Giờ rảnh buổi tối không hợp lệ.');
    return put('notes', n);
  };
  /** Lưu bài nhật ký của một ngày. Bài trống (không tiêu đề, không nội dung) thì xóa luôn, trả về null. */
  S.saveDiary = function (date, patch) {
    if (!isDate(date)) fail('bad_date', 'Ngày không hợp lệ.');
    const n = Object.assign(S.diary(date), patch || {}); n.id = date;
    n.title = str(n.title, DIARY_MAX_TITLE).replace(/\s*\n+\s*/g, ' ');
    n.body = String(n.body == null ? '' : n.body).replace(/\r\n?/g, '\n').replace(/\s+$/, '').slice(0, DIARY_MAX_BODY);
    if (!n.title && !n.body.trim()) { if (T.diary.has(date)) S.trashDiaryEntry(date); return null; }   // bài bị xóa trống: không mất, vào thùng rác
    return put('diary', n);
  };
  /** Chuyển bài của một ngày vào thùng rác (giữ 30 ngày). Dòng trong Sheet sẽ biến mất ở lần đồng bộ sau. */
  S.trashDiaryEntry = function (date) {
    const r = DIARY_ID.test(String(date)) ? T.diary.get(date) : null; if (!r) fail('not_found', 'Không tìm thấy bài nhật ký.');
    const at = nowIso(); let id = 'x_' + date + '_' + at.replace(/\D/g, ''), k = 1; while (T.diary.has(id)) id = 'x_' + date + '_' + at.replace(/\D/g, '') + '_' + (k++);
    const rec = { id, date, title: r.title, body: r.body, deletedAt: at, createdAt: r.createdAt };
    T.diary.delete(date); unpersist('diary', date); markDirty();
    const saved = put('diary', rec, true); emit('diary'); return saved;
  };
  /** Khôi phục bài từ thùng rác. Nếu ngày đó đã có bài mới thì ghép bài cũ xuống cuối bài mới. Trả về bài sau khi khôi phục. */
  S.restoreDiaryEntry = function (trashId) {
    const t = T.diary.get(trashId); if (!t || !t.deletedAt) fail('not_found', 'Không tìm thấy bài trong thùng rác.');
    const live = T.diary.get(t.date); let rec;
    if (!live) rec = { id: t.date, title: t.title, body: t.body };
    else {
      const body = live.body && t.body ? live.body + '\n\n' + t.body : live.body || t.body;
      if (body.length > DIARY_MAX_BODY) fail('too_long', 'Ngày này đã có bài mới nên không ghép được: tổng dài quá ' + DIARY_MAX_BODY + ' ký tự. Hãy rút gọn bài mới trước.');
      rec = Object.assign({}, live, { title: live.title || t.title, body });
    }
    const saved = put('diary', rec, true); T.diary.delete(trashId); unpersist('diary', trashId); markDirty(); emit('diary'); return saved;
  };
  /** Xóa hẳn một bài trong thùng rác (không hoàn tác được). */
  S.purgeDiaryEntry = function (trashId) {
    const t = T.diary.get(trashId); if (!t || !t.deletedAt) fail('not_found', 'Không tìm thấy bài trong thùng rác.');
    del('diary', trashId); emit('diary');
  };
  /** Tự xóa hẳn các bài đã nằm trong thùng rác quá 30 ngày. Trả về số bài đã xóa. */
  S.purgeExpiredDiary = function () {
    const lim = Date.parse(nowIso()) - TRASH_DAYS * 864e5; let n = 0;
    all('diary').filter((r) => r.deletedAt && Date.parse(r.deletedAt) < lim).forEach((r) => { del('diary', r.id); n++; });
    if (n) emit('diary'); return n;
  };
  S.saveReview = function (r) {
    openCycle(r.cycleId);
    if (!intIn(+r.week, 1, WEEKS)) fail('bad_week', 'Tuần review phải từ 1 đến ' + WEEKS + '.');
    const rec = { id: r.cycleId + ':' + (+r.week), cycleId: r.cycleId, week: +r.week, good: str(r.good, 3000), block: str(r.block, 3000), adjust: str(r.adjust, 3000) };
    return put('reviews', Object.assign(T.reviews.get(rec.id) || {}, rec));
  };

  // ---------- xóa có kéo theo ----------
  S.remove = function (kind, id) {
    const days = all('tasksDay'), weeks = all('tasksWeek'), t12 = all('tasks12');
    const delDays = (f) => days.filter(f).forEach((d) => del('tasksDay', d.id));
    const delWeeks = (f) => weeks.filter(f).forEach((w) => { delDays((d) => d.taskWeekId === w.id); del('tasksWeek', w.id); });
    const delT12 = (f) => t12.filter(f).forEach((t) => { delWeeks((w) => w.task12Id === t.id); del('tasks12', t.id); });
    if (kind === 'cycle') { must('cycles', id, 'Không tìm thấy chu kỳ.'); delT12((t) => t.cycleId === id); all('goals').filter((g) => g.cycleId === id).forEach((g) => del('goals', g.id)); all('reviews').filter((r) => r.cycleId === id).forEach((r) => del('reviews', r.id)); all('blocks').filter((b) => b.cycleId === id).forEach((b) => del('blocks', b.id)); del('cycles', id); }
    else if (kind === 'goal') { const g = must('goals', id, 'Không tìm thấy mục tiêu.'); openCycle(g.cycleId); delT12((t) => t.goalId === id); del('goals', id); }
    else if (kind === 'task12') { const t = must('tasks12', id, 'Không tìm thấy nhiệm vụ.'); openCycle(t.cycleId); delWeeks((w) => w.task12Id === id); del('tasks12', id); }
    else if (kind === 'taskWeek') { const w = must('tasksWeek', id, 'Không tìm thấy nhiệm vụ tuần.'); openCycle(w.cycleId); delDays((d) => d.taskWeekId === id); del('tasksWeek', id); }
    else if (kind === 'taskDay') { const d = must('tasksDay', id, 'Không tìm thấy việc ngày.'); openCycle(d.cycleId); del('tasksDay', id); }
    else if (kind === 'note') { must('notes', id, 'Không tìm thấy ghi chú.'); del('notes', id); }
    else if (kind === 'diary') { must('diary', id, 'Không tìm thấy bài nhật ký.'); S.trashDiaryEntry(id); }   // xóa bài luôn là chuyển vào thùng rác
    else if (kind === 'block') { const b = must('blocks', id, 'Không tìm thấy khối thời gian.'); openCycle(b.cycleId); del('blocks', id); }
    else if (kind === 'review') { const r = must('reviews', id, 'Không tìm thấy review.'); openCycle(r.cycleId); del('reviews', id); }
    else fail('bad_kind', 'Loại dữ liệu không đúng.');
    emit('remove');
  };

  // ---------- sao lưu, khôi phục ----------
  S.exportAll = function () {
    const tables = {}; STORES.filter((s) => s !== 'meta').forEach((s) => { tables[s] = all(s).map(clone); });
    tables.meta = ['settings', 'life'].map((k) => T.meta.get(k)).filter(Boolean).map(clone);
    return { format: FORMAT, exportedAt: nowIso(), tables };
  };
  S.importAll = async function (obj, opts) {
    if (!obj || obj.format !== FORMAT || !obj.tables) fail('bad_backup', 'File không phải bản sao lưu của app Quản lý.');
    for (const s of STORES) if (obj.tables[s] != null && !Array.isArray(obj.tables[s])) fail('bad_backup', 'File sao lưu bị hỏng ở bảng ' + s + '.');
    gen++;   // báo cho lần đồng bộ đang chạy biết dữ liệu đã bị thay
    await pending;
    // Nhập/hoàn tác/khôi phục bỏ bản an toàn và mốc cũ (mốc cũ làm lần đồng bộ sau tưởng máy đã xóa dòng và xóa luôn trên Sheet).
    // Không có mốc = lần đầu của máy, Sheet thắng. opts.base: đặt lại đúng mốc đi kèm dữ liệu được đưa về.
    await adapter.clear();
    STORES.forEach((s) => T[s].clear());
    if (opts && opts.base && typeof opts.base === 'object') { const b = Object.assign({}, opts.base, { id: 'base' }); T.meta.set('base', b); await adapter.put('meta', b); }
    for (const s of STORES) for (const r of obj.tables[s] || []) { if (!r || !r.id) continue; T[s].set(r.id, clone(r)); await adapter.put(s, r); }
    if (!T.meta.has('settings')) T.meta.set('settings', clone(DEFAULT_SETTINGS));
    if (!T.meta.has('life')) T.meta.set('life', clone(DEFAULT_LIFE));
    const sy = { id: 'sync', dirty: true, dirtyAt: nowIso() }; T.meta.set('sync', sy); await adapter.put('meta', sy);
    emit('import'); return S.counts();
  };
  S.seq = () => seq;
  S.gen = () => gen;
  S.markSynced = function (at, seqAt) { const s = Object.assign(T.meta.get('sync') || { id: 'sync' }, { dirty: seqAt !== undefined && seqAt !== seq, lastPushAt: at || nowIso(), lastError: '' }); T.meta.set('sync', s); persist('meta', s); emit('sync'); };
  S.markSyncError = function (msg) { const s = Object.assign(T.meta.get('sync') || { id: 'sync', dirty: true }, { lastError: String(msg || '') }); T.meta.set('sync', s); persist('meta', s); emit('sync'); };
  /** Mốc đồng bộ hai chiều (các dòng đã gửi lần gần nhất) và bản sao an toàn trước lần gộp gần nhất. Không đánh dấu thay đổi. */
  S.getBase = function () { const b = T.meta.get('base'); return b ? clone(b) : null; };
  S.setBase = function (obj) { const rec = Object.assign({}, obj, { id: 'base' }); T.meta.set('base', rec); persist('meta', rec); };
  /** Bản các bảng đã gửi lần gần nhất kèm mã kiểm tra: để lần sau khỏi tải lại cả bảng nếu Sheet không ai sửa. Chỉ nằm trong máy. */
  S.getPullCache = function () { const b = T.meta.get('pullcache'); return b ? b : null; };
  S.setPullCache = function (digest, tables) { const rec = { id: 'pullcache', digest, tables }; T.meta.set('pullcache', rec); persist('meta', rec); };
  S.clearPullCache = function () { if (T.meta.has('pullcache')) { T.meta.delete('pullcache'); unpersist('meta', 'pullcache'); } };
  S.getSafety = function () { const b = T.meta.get('safety'); return b ? clone(b) : null; };
  S.setSafety = function (data, base) { const rec = { id: 'safety', at: nowIso(), data, base: base || null }; T.meta.set('safety', rec); persist('meta', rec); };
  S.setSyncField = function (patch) { const s = Object.assign(T.meta.get('sync') || { id: 'sync', dirty: false }, patch || {}); T.meta.set('sync', s); persist('meta', s); emit('sync'); return clone(s); };
  S.clamp = clamp; S.weekStartOf = (cycle, w) => weekStart(cycle.start, w);
  return S;
}
