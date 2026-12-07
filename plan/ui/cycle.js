// Tab 12 tuần: cấp MỤC TIÊU 12 TUẦN và NHIỆM VỤ 12 TUẦN. Xem điểm từng tuần, tiến độ mục tiêu, kết thúc chu kỳ.
import { esc, pct, fmtDM, weekStart, weekOf, addDays, fmtDMY } from '../util.js';
import { ib, tip, tiprow } from './dom.js';
import { GROUPS, WEEKS, KINDS } from '../schema.js';
import { cycleScore, goalProgress } from '../score.js';
import { route } from '../router.js';
import { delegate, toast, confirmBox } from './dom.js';
import { frame, bar, statusText, gcls, priBadge, byTime } from './components.js';
import * as forms from './forms.js';
import { cycleTimeline } from './timeline.js';
import * as qd from './quickdel.js';
import { WD_SHORT } from '../util.js';

const pickCycle = (app) => (app.state.cycleId2 ? app.store.cycle(app.state.cycleId2) : app.store.currentCycle());

export function render(root, app) {
  const { store } = app, cy = pickCycle(app), T = app.todayYmd();
  if (!cy) { root.innerHTML = '<div class="pl"><div class="paper"><h2>Bắt đầu chu kỳ 12 tuần ' + tip('Một chu kỳ gồm 12 tuần, tổng kết ở cuối tuần 12. Sau đó bạn chuyển sang chu kỳ kế tiếp.') + '</h2><div class="btnrow"><button type="button" class="act" data-act="newcycle">Tạo chu kỳ đầu tiên</button></div></div></div>'; return; }
  const cs = cycleScore(cy, store, T), life = store.life(), area = new Map(life.areas.map((a) => [a.id, a.name]));
  const last = addDays(cy.start, WEEKS * 7 - 1);
  let h = '<div class="pl">';
  h += '<div class="paper"><h2>Sơ đồ 12 tuần</h2>' + cycleTimeline(store, cy, cs.current) + '</div>';
  h += '<div class="paper"><div class="rt" style="float:right"><button type="button" class="lnk" data-act="editcycle">Sửa</button></div><h2>' + esc(cy.name) + (cy.closed ? ' <span class="tag">Đã kết thúc</span>' : '') + '</h2><div class="muted">' + fmtDMY(cy.start) + ' – ' + fmtDMY(last) + ' (12 tuần) · hiện ở tuần ' + (cs.current || '–') + '/' + WEEKS + '</div>' +
    (cy.vision ? '<p style="margin:8px 0 0;font-style:italic">' + esc(cy.vision) + '</p>' : '') + '<div class="two" style="margin-top:10px">' +
    ['company', 'personal'].map((g) => '<div class="score ' + gcls(g) + '"><span>' + GROUPS[g] + ' · ngưỡng ' + Math.round(cy.thresholds[g] * 100) + '%</span><b>' + pct(cs.avg[g]) + '</b><span class="muted">' + cs.reached[g] + ' tuần đạt / ' + cs.evaluatedWeeks[g] + ' tuần đã xét</span></div>').join('') + '</div>' +
    '<div class="muted" style="margin-top:6px">Mục tiêu hoàn thành: <b>' + cs.goalsDone + '/' + cs.goalsTotal + '</b></div></div>';
  h += '<div class="paper"><h2>12 tuần</h2><div class="strip w12">' + cs.weeks.map((w) => {
    const st = (g) => statusText(w.status[g])[1], cur = w.week === cs.current, fut = w.week > cs.current && cs.current > 0;
    const cls = (st('company') === 'no' || st('personal') === 'no') ? 'no' : (w.score.all.total && ['company', 'personal'].every((g) => !w.score[g].total || st(g) === 'ok') && w.week < cs.current ? 'ok' : '');
    return '<a class="scell ' + cls + (cur ? ' today' : '') + (fut ? ' future' : '') + '" href="' + route.week(cy.id, w.week) + '"><span class="d">Tuần ' + w.week + '</span><span class="muted">' + fmtDM(weekStart(cy.start, w.week)) + '</span><span class="v co">' + (w.score.company.total ? pct(w.score.company.rate) : '·') + '</span><span class="v pe">' + (w.score.personal.total ? pct(w.score.personal.rate) : '·') + '</span></a>';
  }).join('') + '</div><div class="muted"><span style="color:var(--co)">Xanh: công ty</span> · <span style="color:var(--pe)">Cam: cá nhân</span> · nền xanh lá: đạt cả hai, nền hồng: có nhóm không đạt</div></div>';
  h += '<div class="paper"><h2>Mục tiêu và nhiệm vụ</h2>';
  h += qd.bar(app, cy.closed);
  for (const g of ['company', 'personal']) {
    const goals = store.goals(cy.id, g);
    h += frame(g, goals.length ? goals.map((goal) => {
      const p = goalProgress(goal, store), tasks = store.tasks12({ goalId: goal.id }).sort(byTime);
      return '<div class="item" style="padding:8px 10px">' + qd.row('<a href="' + route.goal(goal.id) + '" style="text-decoration:none;color:inherit;display:block"><b>' + esc(goal.name) + (goal.done ? ' <span class="tag done">Hoàn thành</span>' : '') + '</b><span class="sub"><span>' + (goal.areaId && area.get(goal.areaId) ? esc(area.get(goal.areaId)) + ' · ' : '') + p.tasks.done + '/' + p.tasks.total + ' việc ngày xong</span>' + (p.metric != null ? '<span>' + esc(goal.metric) + ' ' + goal.current + '/' + goal.target + '</span>' : '') + '</span>' + bar(p.metric != null ? p.metric : p.tasks.rate, g) + '</a>', qd.tools(app, 'goal', goal.id, cy.closed)) +
        tasks.map((t) => qd.row('<a href="' + route.task12(t.id) + '" style="display:flex;justify-content:space-between;gap:8px;font-size:14px;padding:4px 0;border-top:1px dotted var(--line);text-decoration:none;color:var(--ink)"><span>' + priBadge(t.priority) + ' ' + esc(t.name) + '</span><span class="muted">' + (t.kind === 'habit' ? 'hằng ngày' : t.days.length + ' ngày/tuần') + ' · T' + t.fromWeek + '–' + t.toWeek + '</span></a>', qd.tools(app, 'task12', t.id, cy.closed))).join('') +
        (cy.closed ? '' : '<div class="btnrow" style="margin-top:2px">' + ib('＋', 'Thêm nhiệm vụ 12 tuần', 'data-act="addtask" data-id="' + esc(goal.id) + '"', 'lnk') + '</div>') + '</div>';
    }).join('') : '<div class="empty">Chưa có mục tiêu.</div>', cy.closed ? '' : '<button type="button" class="lnk" data-act="addgoal" data-g="' + g + '" style="padding:0">+ Mục tiêu</button>');
  }
  h += '</div>';
  if (!cy.closed) h += '<div class="paper"><h2>Kết thúc chu kỳ ' + tip('Khi tổng kết xong ở cuối tuần 12, bấm kết thúc để chuyển sang chu kỳ mới. Chu kỳ cũ chuyển sang chế độ chỉ xem và vẫn nằm trong tab Cuộc sống.') + '</h2><button type="button" class="dng" data-act="close">Kết thúc chu kỳ này</button></div>';
  else if (!store.cycles().some((c) => !c.closed)) h += '<div class="btnrow"><button type="button" class="act" data-act="newcycle">Tạo chu kỳ mới</button></div>';
  root.innerHTML = h + '</div>';
}

export function bind(root, app) {
  const { store } = app;
  qd.bind(root, app);
  delegate(root, 'click', {
    newcycle: () => newCycle(app),
    editcycle: () => editCycle(app),
    addgoal: (el) => goalSheet(app, null, el.dataset.g),
    addtask: (el) => taskSheet(app, null, el.dataset.id),
    close: async () => { const cy = pickCycle(app); if (await confirmBox('Kết thúc "' + cy.name + '"? Dữ liệu vẫn giữ nguyên nhưng chỉ xem, không sửa được nữa.', 'Kết thúc', true)) { store.closeCycle(cy.id); app.refresh(); toast('Đã kết thúc chu kỳ'); } }
  });
}

export function newCycle(app) {
  const { store } = app;
  if (store.cycles().some((c) => !c.closed)) { toast('Cần kết thúc chu kỳ hiện tại trước.'); return; }
  const prev = store.cycles().slice(-1)[0], sugg = prev ? store.goals(prev.id).filter((g) => !g.done) : [];
  app.sheet.push('Chu kỳ mới', (body) => {
    body.innerHTML = '<div class="pl">' + tiprow('Chu kỳ mới để trống. Mục tiêu chưa hoàn thành của chu kỳ trước chỉ là gợi ý, bạn chọn cái nào đưa sang.') + forms.cycleForm(prev, sugg, store.life().areas) + '</div>';
    forms.mount(body, { settings: app.settings(), onSubmit: async (v) => {
      const cy = store.createCycle({ name: v.name, start: v.start, vision: v.vision });
      (v.carry || []).forEach((id) => { const g = store.goal(id); if (g) store.saveGoal({ cycleId: cy.id, group: g.group, areaId: g.areaId, name: g.name, why: g.why, metric: g.metric, current: null, target: g.target }); });
      app.state.cycleId2 = null; app.state.cycleId = null; app.state.week = null; app.sheet.back(); app.refresh(); toast('Đã tạo ' + cy.name);
    } });
  }, 'form');
}
function editCycle(app) {
  const { store } = app, cy = pickCycle(app); if (cy.closed) { toast('Chu kỳ đã kết thúc, chỉ xem.'); return; }
  app.sheet.push('Sửa chu kỳ', (body) => {
    body.innerHTML = '<div class="pl"><form><div class="fld2"><label>Tên</label><input type="text" name="name" value="' + esc(cy.name) + '"></div><div class="fld2"><label>Tầm nhìn</label><textarea name="vision" rows="3" style="font-family:inherit;font-size:15px">' + esc(cy.vision) + '</textarea></div><div class="two"><div class="fld2"><label>Ngưỡng đạt công ty (%)</label><input type="number" name="tc" min="1" max="100" value="' + Math.round(cy.thresholds.company * 100) + '"></div><div class="fld2"><label>Ngưỡng đạt cá nhân (%)</label><input type="number" name="tp" min="1" max="100" value="' + Math.round(cy.thresholds.personal * 100) + '"></div></div><div class="err" role="alert"></div><div class="btnrow"><button type="submit" class="act">Lưu</button></div></form></div>';
    forms.mount(body, { settings: app.settings(), onSubmit: async (v) => { store.updateCycle(cy.id, { name: v.name, vision: v.vision, thresholds: { company: v.tc / 100, personal: v.tp / 100 } }); app.sheet.back(); app.refresh(); toast('Đã lưu'); } });
  }, 'form');
}

export function goalSheet(app, goal, group) {
  const { store } = app, cy = pickCycle(app) || store.currentCycle();
  const locked = goal && store.tasks12({ goalId: goal.id }).length > 0;
  app.sheet.push(goal ? 'Sửa mục tiêu' : 'Thêm mục tiêu', (body) => {
    body.innerHTML = '<div class="pl">' + forms.goalForm(goal || { group }, store.life().areas, locked) + '</div>';
    forms.mount(body, { settings: app.settings(), onSubmit: async (v) => { store.saveGoal({ id: goal && goal.id, cycleId: cy.id, group: v.group, areaId: v.areaId, name: v.name, why: v.why, metric: v.metric, current: v.current, target: v.target, done: goal ? goal.done : false }); app.sheet.back(); app.refresh(); toast('Đã lưu mục tiêu'); } });
  }, 'form');
}
export function taskSheet(app, task, goalId) {
  const { store } = app, cy = pickCycle(app) || store.currentCycle();
  const goals = store.goals(cy.id); if (!goals.length) { toast('Hãy tạo mục tiêu trước.'); return; }
  app.sheet.push(task ? 'Sửa nhiệm vụ 12 tuần' : 'Thêm nhiệm vụ 12 tuần', (body) => {
    body.innerHTML = '<div class="pl">' + forms.task12Form(task, goals, goalId, app.settings()) + '</div>';
    const form = forms.mount(body, { settings: app.settings(), onSubmit: async (v) => { store.saveTask12({ id: task && task.id, goalId: v.goalId, kind: v.kind, name: v.name, desc: v.desc, priority: v.priority, fromWeek: +v.fromWeek, toWeek: +v.toWeek, days: (v.days || []).map(Number), start: v.start, end: v.end }); app.sheet.back(); app.refresh(); toast('Đã lưu nhiệm vụ'); } });
    const gsel = form.elements.goalId;
    gsel.addEventListener('change', () => { const g = goals.find((x) => x.id === gsel.value); const comp = g.group === 'company'; form.querySelectorAll('[name=days]').forEach((cb) => { const dis = comp && +cb.value > 5; cb.disabled = dis; const b = cb.parentNode.querySelector('button'); b.disabled = dis; if (dis) { cb.checked = false; b.classList.remove('on'); } }); });
  }, 'form');
}
