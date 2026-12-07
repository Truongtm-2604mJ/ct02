// Tab Hôm nay: cấp VIỆC NGÀY. Tạo/sửa việc ngày, tô vòng, đánh giá, ghi chú trong ngày.
import { esc, weekOf, addDays, today as todayFn, diffDays, weekday } from '../util.js';
import { ib, tip, tiprow } from './dom.js';
import { GROUPS, WEEKS } from '../schema.js';
import { dayScore, weekScore } from '../score.js';
import { pendingCount } from '../autofill.js';
import * as propose from './propose.js';
import { backupDue } from '../backup.js';
import { route } from '../router.js';
import { delegate, toast, alertBox } from './dom.js';
import { dayRow, frame, scoreBox, dateLabel, scoreHelp } from './components.js';
import * as forms from './forms.js';
import * as qd from './quickdel.js';
import { dayTimeline } from './timeline.js';

export function render(root, app) {
  const { store } = app, T = app.todayYmd(), date = app.state.date || T;
  const cy = store.currentCycle(), st = store.settings();
  const note = store.note(date);
  let html = '<div class="pl">';
  const due = backupDue(store, T);
  if (due.due) html += '<div class="banner"><span>' + esc(due.reason) + ' Nên sao lưu.</span><button type="button" class="alt" data-act="backup">Sao lưu</button></div>';
  html += '<div class="dayhead"><button type="button" class="nav" data-act="prev" aria-label="Ngày trước">‹</button><div class="ttl"><b>' + esc(dateLabel(date)) + '</b><span class="muted">' + (date === T ? 'Hôm nay' : '<a href="' + route.today() + '">Về hôm nay</a>') + (cy ? ' · ' + weekLabel(cy, date) : '') + '</span></div><button type="button" class="nav" data-act="next" aria-label="Ngày sau">›</button></div>';

  if (!cy) {
    html += '<div class="paper"><h2>Chưa có chu kỳ 12 tuần</h2><p class="muted">Hãy tạo chu kỳ ở tab <b>12 tuần</b>, rồi thêm mục tiêu và nhiệm vụ. Việc mỗi ngày sẽ tự điền từ đó.</p><div class="btnrow"><a class="act" style="text-align:center;text-decoration:none;color:#fff;padding:10px 14px;border-radius:10px" href="' + route.cycle('') + '" data-act="to12">Đến tab 12 tuần</a></div></div></div>';
    root.innerHTML = html; return;
  }
  const w = weekOf(cy.start, date), inCycle = w >= 1 && w <= WEEKS;
  const days = store.tasksDay({ date }), sc = dayScore(days, date);
  const wk = inCycle && w <= WEEKS ? weekScore(cy, store.tasksDay({ cycleId: cy.id }), w, T) : null;
  if (inCycle && !cy.closed && date === T) { const pc = pendingCount(store, T); if (pc) html += '<div class="banner"><span>Có ' + pc + ' mục gợi ý từ kế hoạch tuần, chưa tạo.</span><button type="button" class="alt" data-act="fill">Xem và chọn</button></div>'; }
  if (inCycle) { const d = new Date(); html += '<div class="paper"><h2>Sơ đồ ngày</h2>' + dayTimeline(store, date, st, date === T ? d.getHours() * 60 + d.getMinutes() : null) + '</div>'; }
  html += '<div class="scores">' + ['company', 'personal'].map((g) => scoreBox(g, sc[g], null, 0, cy.thresholds[g])).join('') + '</div>';
  if (wk) html += '<div class="muted" style="margin:-4px 0 10px">Cả tuần: ' + ['company', 'personal'].map((g) => GROUPS[g] + ' ' + wk.score[g].done + '/' + wk.score[g].total + (wk.score[g].total ? ' (mục tiêu ' + Math.round(cy.thresholds[g] * 100) + '%)' : '')).join(' · ') + ' · <a href="' + route.week(cy.id, w) + '">Xem tuần</a></div>';
  html += '<div class="paper"><div class="gratitude"><label>Biết ơn:</label><input type="text" data-note="gratitude" value="' + esc(note.gratitude) + '" placeholder="Hôm nay mình biết ơn…"></div>';
  const names = new Map(store.tasksWeek({ cycleId: cy.id }).map((x) => [x.id, x.name]));
  if (inCycle && days.length) html += qd.bar(app, cy.closed);
  if (!inCycle) html += '<div class="hl">Ngày này nằm ngoài chu kỳ "' + esc(cy.name) + '". Bạn vẫn ghi chú được, nhưng chưa thêm việc.</div>';
  for (const g of ['company', 'personal']) {
    const list = days.filter((d) => d.group === g);
    html += frame(g, (list.length ? list.map((d) => qd.row(dayRow(d, d.name || names.get(d.taskWeekId) || 'Việc', store.clashes(d.id).map((x) => x.name || names.get(x.taskWeekId) || 'Việc khác')), qd.tools(app, 'taskDay', d.id, cy.closed))).join('') : '<div class="empty">' + (g === 'company' && weekday(date) > 5 ? 'Cuối tuần, không có việc công ty.' : 'Chưa có việc.') + '</div>') + (inCycle && w <= WEEKS && !cy.closed ? '<div class="btnrow" style="margin-top:4px">' + ib('＋', 'Thêm việc', 'data-act="add" data-g="' + g + '"', 'lnk') + '</div>' : ''), list.length ? list.filter((d) => d.percent === 100).length + '/' + list.length + ' xong' : '');
  }
  const free = note.freeFrom || st.defaultFreeFrom;
  html += '<div class="notes"><h3>Ghi chú</h3><textarea data-note="notes" placeholder="Ý tưởng, vướng mắc, việc cần nhớ…">' + esc(note.notes) + '</textarea>' +
    '<div class="two" style="margin-top:10px"><div><h3>Tối rảnh từ</h3><select data-note="freeFrom">' + ['20:00', '21:00', '22:00', '23:00'].map((t) => '<option' + (free === t ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div><div></div></div>' +
    '<h3 style="margin-top:10px">Một câu về hôm nay</h3><input type="text" data-note="oneSentence" value="' + esc(note.oneSentence) + '" placeholder="Hôm nay mình…"></div></div>';
  if (inCycle && w <= WEEKS && !cy.closed) html += '<div class="btnrow">' + ib('✨', 'Gợi ý từ kế hoạch tuần', 'data-act="fill"') + '</div>';
  root.innerHTML = html + '</div>';
}
const weekLabel = (cy, date) => { const w = weekOf(cy.start, date); return w < 1 ? 'Trước chu kỳ' : w > WEEKS ? 'Sau chu kỳ' : 'Tuần ' + w + '/' + WEEKS; };

export function bind(root, app) {
  const { store } = app;
  const go = (n) => { app.state.date = addDays(app.state.date || app.todayYmd(), n); app.refresh(); };
  delegate(root, 'click', {
    prev: () => go(-1), next: () => go(1),
    to12: () => { app.showTab('w12'); },
    backup: () => app.openSettings(),
    open: (el) => { location.hash = route[el.dataset.level](el.dataset.id); },
    slot: (el) => { store.setSlot(el.dataset.id, +el.dataset.i); app.refresh(); },
    fill: () => { const cy = store.currentCycle(); if (!cy) return; propose.open(app, cy.id, weekOf(cy.start, app.state.date || app.todayYmd())); },
    scoreinfo: (el) => { const cy = store.currentCycle(); alertBox(scoreHelp(el.dataset.g, cy ? cy.thresholds[el.dataset.g] : 0.85), 'Cách tính điểm'); },
    add: (el) => addDaily(app, el.dataset.g)
  });
  qd.bind(root, app);
  root.addEventListener('change', (e) => {
    const f = e.target.dataset && e.target.dataset.note; if (!f) return;
    try { store.saveNote(app.state.date || app.todayYmd(), { [f]: e.target.value }); } catch (err) { toast(err.message); }
  });
}

function addDaily(app, group) {
  const { store } = app, date = app.state.date || app.todayYmd(), cy = store.currentCycle(), w = weekOf(cy.start, date);
  const wts = store.tasksWeek({ cycleId: cy.id, week: w, group });
  if (!wts.length) { toast('Chưa có nhiệm vụ tuần cho nhóm ' + GROUPS[group] + '. Tạo ở tab Tuần.'); return; }
  app.sheet.open('Thêm việc ngày', (body) => {
    body.innerHTML = '<div class="pl"><p class="muted">' + esc(dateLabel(date)) + ' · ' + GROUPS[group] + ' ' + tip('Việc ngày thuộc một nhiệm vụ tuần.') + '</p>' + forms.taskDayForm(null, wts, date, app.settings()) + '</div>';
    const form = forms.mount(body, {
      settings: app.settings(),
      onSubmit: async (v) => { store.saveTaskDay({ taskWeekId: v.taskWeekId, name: v.name, desc: v.desc, priority: v.priority, date: v.date, start: v.start, end: v.end }); app.sheet.close(true); app.refresh(); toast('Đã thêm việc'); },
      onChange: (f, v) => { /* giữ giờ do người dùng sửa */ }
    });
    const sel = form.elements.taskWeekId, parentOf = () => wts.find((x) => x.id === sel.value);
    const showParent = () => { const h = form.querySelector('[data-inh]'); if (h) h.innerHTML = forms.parentLine(parentOf()); if (parentOf()) forms.setPri(form, parentOf().priority); };
    if (sel && sel.tagName === 'SELECT') sel.addEventListener('change', showParent);
    form.querySelector('[data-act=inherit]').addEventListener('click', () => { const t = parentOf(); if (!t) return; form.elements.desc.value = t.desc || ''; forms.setPri(form, t.priority); form.elements.start.value = t.start; form.elements.end.value = t.end; form.elements.start.dispatchEvent(new Event('input', { bubbles: true })); });
  }, 'form');
}
