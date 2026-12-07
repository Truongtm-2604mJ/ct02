// Màn hình chi tiết: chuỗi liên kết lên (việc ngày -> nhiệm vụ tuần -> nhiệm vụ 12 tuần -> mục tiêu -> cuộc sống) và liên kết xuống.
// Mỗi cấp chỉ cho sửa đúng dữ liệu của cấp đó; dữ liệu cấp dưới chỉ hiện dạng tóm tắt có liên kết.
import { esc, pct, WD_SHORT, weekday, fmtDM, fmtDMY } from '../util.js';
import { ib, tip, tiprow } from './dom.js';
import { GROUPS, PERCENTS, KINDS } from '../schema.js';
import { chain, children, route } from '../router.js';
import { taskProgress, goalProgress, streak, isDone } from '../score.js';
import { delegate, toast, confirmBox } from './dom.js';
import { crumbs, circles, bar, gcls, dateLabel, priBadge } from './components.js';
import * as forms from './forms.js';
import { goalSheet, taskSheet } from './cycle.js';
import { openWeekForm } from './week.js';

const kv = (k, v) => v ? '<div style="margin:4px 0"><span class="muted">' + k + '</span><div style="white-space:pre-line">' + esc(v) + '</div></div>' : '';
const childList = (items) => items.length ? items.map((c) => '<a class="item" href="' + esc(c.href) + '"><b>' + esc(c.label) + '</b>' + (c.percent !== undefined ? '<span class="sub"><span>' + (c.percent == null ? 'Chưa đánh giá' : c.percent + '%') + '</span></span>' : '') + '</a>').join('') : '<div class="empty">Chưa có.</div>';

export function open(app, level, id) {
  const { store } = app;
  const exists = { goal: () => store.goal(id), task12: () => store.task12(id), taskWeek: () => store.taskWeek(id), taskDay: () => store.taskDay(id) }[level]();
  if (!exists) { toast('Mục này không còn tồn tại.'); return false; }
  const titles = { goal: 'Mục tiêu 12 tuần', task12: 'Nhiệm vụ 12 tuần', taskWeek: 'Nhiệm vụ tuần', taskDay: 'Việc ngày' };
  app.sheet.open(titles[level], (body) => { draw(app, body, level, id); }, 'detail');
  return true;
}

function draw(app, body, level, id) {
  const { store } = app, T = app.todayYmd(), st = app.settings();
  const ch = chain(store, level, id);
  let h = '<div class="pl">' + crumbs(ch, ch.length - 1);
  const closedCy = (cid) => { const c = store.cycle(cid); return !c || c.closed; };
  if (level === 'goal') {
    const g = store.goal(id), p = goalProgress(g, store), area = store.life().areas.find((a) => a.id === g.areaId), cy = store.cycle(g.cycleId);
    h += '<div class="paper"><span class="tag">' + GROUPS[g.group] + '</span> <span class="tag">' + esc(cy.name) + '</span>' + (g.done ? ' <span class="tag done">Hoàn thành</span>' : '') + '<h2 style="margin-top:6px">' + esc(g.name) + '</h2>' + kv('Lĩnh vực', area && area.name) + kv('Vì sao quan trọng', g.why) +
      (g.metric ? kv('Chỉ số', g.metric + ': ' + (g.current == null ? '?' : g.current) + ' / ' + (g.target == null ? '?' : g.target)) + bar(p.metric || 0, g.group) : '') + '<div class="muted">Việc ngày xong: ' + p.tasks.done + '/' + p.tasks.total + ' (' + pct(p.tasks.rate) + ')</div>' + bar(p.tasks.rate || 0, g.group) +
      (closedCy(g.cycleId) ? '' : '<div class="btnrow">' + ib(g.done ? '↺' : '✓', g.done ? 'Bỏ đánh dấu hoàn thành' : 'Đánh dấu đã hoàn thành', 'data-act="toggledone"', 'act') + ib('✏️', 'Sửa', 'data-act="edit"') + '<button type="button" class="dng" data-act="del">Xóa</button></div>') + '</div>';
    h += '<div class="paper"><h2>Nhiệm vụ 12 tuần</h2>' + childList(children(store, 'goal', id)) + '</div>';
  } else if (level === 'task12') {
    const t = store.task12(id), p = taskProgress(store, 'task12', id), sk = t.kind === 'habit' ? streak(store, id, T) : null;
    h += '<div class="paper"><span class="tag">' + GROUPS[t.group] + '</span> <span class="tag">' + KINDS[t.kind] + '</span> ' + priBadge(t.priority) + '<h2 style="margin-top:6px">' + esc(t.name) + '</h2>' + kv('Mô tả', t.desc) +
      '<div class="muted">Tuần ' + t.fromWeek + ' đến ' + t.toWeek + ' · ' + t.days.map((d) => WD_SHORT[d]).join(' ') + ' · ' + t.start + '–' + t.end + ' · ' + t.days.length + ' ngày/tuần</div>' +
      '<div style="margin-top:6px">Việc ngày xong: <b>' + p.done + '/' + p.total + '</b> (' + pct(p.rate) + ')' + (sk != null ? ' · chuỗi hiện tại <b>' + sk + ' ngày</b>' : '') + '</div>' + bar(p.rate || 0, t.group) +
      (closedCy(t.cycleId) ? '' : '<div class="btnrow"><button type="button" class="alt" data-act="edit">Sửa</button><button type="button" class="dng" data-act="del">Xóa</button></div>') + '</div>';
    h += '<div class="paper"><h2>Các tuần</h2>' + childList(children(store, 'task12', id)) + '<div class="muted">Nhiệm vụ tuần được tạo ở tab Tuần (có nút gợi ý từ nhiệm vụ này).</div></div>';
  } else if (level === 'taskWeek') {
    const w = store.taskWeek(id), p = taskProgress(store, 'taskWeek', id), cy = store.cycle(w.cycleId);
    h += '<div class="paper"><span class="tag">' + GROUPS[w.group] + '</span> <span class="tag">Tuần ' + w.week + '</span> ' + priBadge(w.priority) + '<h2 style="margin-top:6px">' + esc(w.name) + '</h2>' + kv('Mô tả chi tiết', w.desc) +
      (w.steps.length ? '<div class="steps"><div class="muted">Các bước nhỏ</div>' + w.steps.map((s) => '<label><input type="checkbox" data-act="step" data-sid="' + esc(s.id) + '" ' + (s.done ? 'checked' : '') + (closedCy(w.cycleId) ? ' disabled' : '') + '><span class="' + (s.done ? 'dn' : '') + '">' + esc(s.text) + '</span></label>').join('') + '</div>' : '') +
      '<div class="muted" style="margin-top:6px">' + w.days.map((d) => WD_SHORT[d]).join(' ') + ' · ' + w.start + '–' + w.end + ' · ' + w.days.length + ' ngày/tuần</div><div>Ngày đã xong: <b>' + p.done + '/' + w.days.length + '</b></div>' + bar(Math.min(1, p.done / w.days.length), w.group) +
      (closedCy(w.cycleId) ? '' : '<div class="btnrow"><button type="button" class="alt" data-act="edit">Sửa</button><button type="button" class="dng" data-act="del">Xóa</button></div>') + '</div>';
    h += '<div class="paper"><h2>Việc ngày</h2>' + childList(children(store, 'taskWeek', id)) + '<div class="muted">Việc ngày được thêm ở tab Hôm nay.</div></div>';
  } else {
    const d = store.taskDay(id), tw = store.taskWeek(d.taskWeekId), locked = closedCy(d.cycleId);
    h += '<div class="paper"><span class="tag">' + GROUPS[d.group] + '</span> <span class="tag">' + esc(dateLabel(d.date)) + '</span> ' + priBadge(d.priority) + '<h2 style="margin-top:6px">' + esc(d.name || (tw ? tw.name : 'Việc ngày')) + '</h2>' + kv('Mô tả', d.desc) + '<div class="muted">' + d.start + '–' + d.end + ' · ' + d.slots + ' khối ' + st.slotMinutes + ' phút</div>' + (store.clashes(id).length ? '<div class="clash">Trùng giờ với: ' + esc(store.clashes(id).map((x) => x.name || (store.taskWeek(x.taskWeekId) || {}).name || 'Việc khác').join(', ')) + '. Bấm Sửa giờ / ngày để dời.</div>' : '') +
      '<div style="margin-top:8px">' + circles(d, !locked) + '</div>' + tiprow('Chạm vòng tròn để tô khối giờ bạn đã dùng. Việc này không ảnh hưởng điểm.') + '</div>';
    h += '<div class="paper"><h2>Đánh giá kết quả</h2><div class="muted" style="margin-bottom:6px">Chỉ 100% mới tính là hoàn thành.</div><div class="chips" data-pc>' + PERCENTS.map((p) => '<button type="button" data-act="pc" data-v="' + p + '" class="' + (d.percent === p ? 'on' : '') + '"' + (locked ? ' disabled' : '') + '>' + p + '%</button>').join('') + '</div>' +
      '<div class="fld2" style="margin-top:10px"><label>Feedback</label><textarea data-fb rows="3" style="font-family:inherit;font-size:15px"' + (locked ? ' disabled' : '') + ' placeholder="Làm được gì, chưa được gì, vì sao?">' + esc(d.feedback) + '</textarea></div>' +
      (locked ? '' : '<div class="btnrow"><button type="button" class="act" data-act="saveeval">Lưu đánh giá</button>' + (d.percent == null ? '' : '<button type="button" class="alt" data-act="clreval">Bỏ đánh giá</button>') + '</div>') + '</div>';
    if (!locked) h += '<div class="btnrow">' + ib('✏️', 'Sửa giờ / ngày', 'data-act="edit"') + '<button type="button" class="dng" data-act="del">🗑 Xóa</button></div>';
  }
  h += '</div>'; const box = document.createElement('div'); box.innerHTML = h; body.innerHTML = ''; body.appendChild(box);
  let pc = level === 'taskDay' ? store.taskDay(id).percent : null;
  const refresh = () => { app.refresh(); app.sheet.refresh(); };
  delegate(box, 'click', {
    toggledone: () => { const g = store.goal(id); store.setGoalDone(id, !g.done); toast(g.done ? 'Đã bỏ đánh dấu' : 'Đã đánh dấu hoàn thành'); refresh(); },
    edit: () => { if (level === 'goal') goalSheet(app, store.goal(id)); else if (level === 'task12') taskSheet(app, store.task12(id)); else if (level === 'taskWeek') { const w = store.taskWeek(id); openWeekForm(app, w, store.tasks12({ cycleId: w.cycleId }), w.week); } else editDay(app, id); },
    del: async () => {
      const imp = store.impact(level, id), parts = [];
      if (imp.tasks12) parts.push(imp.tasks12 + ' nhiệm vụ 12 tuần'); if (imp.tasksWeek) parts.push(imp.tasksWeek + ' nhiệm vụ tuần'); if (imp.tasksDay) parts.push(imp.tasksDay + ' việc ngày' + (imp.doneDays ? ' (' + imp.doneDays + ' việc đã đánh giá)' : ''));
      const sub = level === 'goal' ? imp.tasks12 + imp.tasksWeek + imp.tasksDay : level === 'task12' ? imp.tasksWeek + imp.tasksDay : level === 'taskWeek' ? imp.tasksDay : 0;
      const msg = sub ? 'Xóa mục này sẽ xóa luôn các mục cấp dưới: ' + parts.join(', ') + '. Không khôi phục được (trừ khi có bản sao lưu). Tiếp tục?' : 'Xóa mục này?';
      if (!(await confirmBox(msg, 'Xóa', true))) return;
      try { store.remove(level, id); toast('Đã xóa'); app.sheet.close(); app.refresh(); } catch (e) { toast(e.message); }
    },
    step: (el) => { store.toggleStep(id, el.dataset.sid, el.checked); refresh(); },
    slot: (el) => { store.setSlot(el.dataset.id, +el.dataset.i); refresh(); },
    pc: (el) => { pc = +el.dataset.v; box.querySelectorAll('[data-act=pc]').forEach((b) => b.classList.toggle('on', +b.dataset.v === pc)); },
    saveeval: () => { if (pc == null) { toast('Chọn một mức %'); return; } store.setEvaluation(id, pc, box.querySelector('[data-fb]').value); toast(pc === 100 ? 'Đã đánh giá: hoàn thành' : 'Đã lưu đánh giá ' + pc + '%'); refresh(); },
    clreval: () => { store.setEvaluation(id, null, box.querySelector('[data-fb]').value); refresh(); }
  });
}

function editDay(app, id) {
  const { store } = app, d = store.taskDay(id);
  app.sheet.push('Sửa việc ngày', (body) => {
    body.innerHTML = '<div class="pl">' + forms.taskDayForm(d, [store.taskWeek(d.taskWeekId)].filter(Boolean), d.date, app.settings()) + '</div>';
    forms.mount(body, { settings: app.settings(), onSubmit: async (v) => { store.saveTaskDay({ id: d.id, name: v.name, desc: v.desc, priority: v.priority, date: v.date, start: v.start, end: v.end }); app.sheet.back(); app.refresh(); app.sheet.refresh(); toast('Đã lưu'); } });
  }, 'form');
}
