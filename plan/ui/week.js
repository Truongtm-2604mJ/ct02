// Tab Tuần: cấp NHIỆM VỤ TUẦN. Tạo/sửa nhiệm vụ tuần, xem điểm từng ngày, review tuần.
import { esc, weekOf, weekDates, WD_SHORT, fmtDM, pct, weekStart } from '../util.js';
import { ib, tip, tiprow } from './dom.js';
import { GROUPS, WEEKS } from '../schema.js';
import { weekScore, taskProgress } from '../score.js';
import { carryOver } from '../autofill.js';
import * as propose from './propose.js';
import { route } from '../router.js';
import { delegate, toast, alertBox } from './dom.js';
import { frame, scoreBox, bar, gcls, scoreHelp, priBadge, byTime } from './components.js';
import * as forms from './forms.js';
import * as blocks from './blocks.js';
import * as qd from './quickdel.js';
import { weekTimeline } from './timeline.js';

function pick(app) {
  const cy = app.state.cycleId ? app.store.cycle(app.state.cycleId) : app.store.currentCycle();
  if (!cy) return {};
  let w = app.state.week;
  if (!w) { w = weekOf(cy.start, app.todayYmd()); if (w < 1) w = 1; if (w > WEEKS) w = WEEKS; }
  return { cy, w };
}

export function render(root, app) {
  const { store } = app, { cy, w } = pick(app), T = app.todayYmd();
  if (!cy) { root.innerHTML = '<div class="pl"><div class="paper"><h2>Chưa có chu kỳ</h2><p class="muted">Tạo chu kỳ ở tab 12 tuần trước.</p></div></div>'; return; }
  const sc = weekScore(cy, store.tasksDay({ cycleId: cy.id }), w, T), dates = sc.dates;
  const tws = store.tasksWeek({ cycleId: cy.id, week: w });
  let h = '<div class="pl"><div class="dayhead"><button type="button" class="nav" data-act="prev" ' + (w <= 1 ? 'disabled' : '') + '>‹</button><div class="ttl"><b>Tuần ' + w + ' / ' + WEEKS + '</b><span class="muted">' + fmtDM(dates[0]) + ' – ' + fmtDM(dates[6]) + ' · ' + esc(cy.name) + (cy.closed ? ' (đã kết thúc)' : '') + '</span></div><button type="button" class="nav" data-act="next" ' + (w >= WEEKS ? 'disabled' : '') + '>›</button></div>';
  h += '<div class="paper"><h2>Sơ đồ tuần</h2>' + weekTimeline(store, cy, w, T) + '</div>';
  h += '<div class="scores">' + ['company', 'personal'].map((g) => scoreBox(g, sc.score[g], sc.status[g], sc.need[g], cy.thresholds[g])).join('') + '</div>';
  h += '<div class="strip">' + sc.perDay.map((d, i) => {
    const c = d.score.company, p = d.score.personal, isT = d.date === T, fut = d.date > T;
    return '<a class="scell ' + (isT ? 'today' : '') + (fut ? ' future' : '') + '" href="' + route.today(d.date) + '"><span class="d">' + WD_SHORT[i + 1] + '</span><span class="muted">' + fmtDM(d.date) + '</span><span class="v co">' + (c.total ? pct(c.rate) : '·') + '</span><span class="v pe">' + (p.total ? pct(p.rate) : '·') + '</span></a>';
  }).join('') + '</div><div class="muted" style="margin:-4px 0 8px"><span class="v co" style="color:var(--co)">Xanh: công ty</span> · <span style="color:var(--pe)">Cam: cá nhân</span> · chạm một ngày để xem</div>';
  // sử dụng thời gian: khối đã tô so với khối kế hoạch
  const days = store.tasksDay({ cycleId: cy.id, dates }), slotMin = app.settings().slotMinutes;
  const planned = days.reduce((a, d) => a + d.slots, 0), filled = days.reduce((a, d) => a + d.doneSlots.length, 0);
  h += '<div class="paper"><h3>Sử dụng thời gian</h3><b>' + (filled * slotMin / 60).toFixed(1).replace('.0', '') + ' giờ</b> <span class="muted">đã tô / ' + (planned * slotMin / 60).toFixed(1).replace('.0', '') + ' giờ kế hoạch</span>' + bar(planned ? filled / planned : 0) + '</div>';
  h += '<div class="paper"><h2>Nhiệm vụ tuần</h2>';
  if (tws.length) h += qd.bar(app, cy.closed);
  for (const g of ['company', 'personal']) {
    const list = tws.filter((t) => t.group === g).sort(byTime);
    h += frame(g, list.length ? list.map((t) => {
      const p = taskProgress(store, 'taskWeek', t.id), steps = t.steps.length ? ' · bước ' + t.steps.filter((s) => s.done).length + '/' + t.steps.length : '';
      return qd.row('<a class="item" href="' + route.taskWeek(t.id) + '"><b>' + priBadge(t.priority) + ' ' + esc(t.name) + '</b>' + (parent12(store, t) ? ' <span class="muted" style="font-size:12px">· ' + esc(parent12(store, t)) + '</span>' : '') + '<span class="sub"><span>' + p.done + '/' + t.days.length + ' ngày xong' + steps + '</span><span>' + t.start + '–' + t.end + '</span></span>' + bar(t.days.length ? Math.min(1, p.done / t.days.length) : 0, g) + '</a>', qd.tools(app, 'taskWeek', t.id, cy.closed));
    }).join('') : '<div class="empty">Chưa có nhiệm vụ tuần.</div>');
  }
  const co = carryOver(store, cy.id, w);
  if (co.length) h += '<div class="hl"><b>Từ tuần trước còn thiếu:</b><br>' + co.map((x) => esc(x.name) + ' (thiếu ' + x.missing + ' ngày)').join('<br>') + '<br><span class="muted">Muốn bù thì tích thêm ngày làm cho nhiệm vụ tuần này.</span></div>';
  if (!cy.closed) h += '<div class="btnrow">' + ib('✨', 'Gợi ý kế hoạch tuần từ nhiệm vụ 12 tuần', 'data-act="gen"', 'act') + ib('＋', 'Thêm nhiệm vụ tuần', 'data-act="add"') + '</div>';
  h += '</div>';
  h += blocks.list(app, cy, w);
  const rv = store.review(cy.id, w);
  h += '<div class="paper notes"><h2>Review tuần</h2><h3>Điều làm tốt</h3><textarea data-rv="good">' + esc(rv.good) + '</textarea><h3 style="margin-top:8px">Điều cản trở</h3><textarea data-rv="block">' + esc(rv.block) + '</textarea><h3 style="margin-top:8px">Chỉnh gì cho tuần sau</h3><textarea data-rv="adjust">' + esc(rv.adjust) + '</textarea>' + (cy.closed ? '' : '') + '</div></div>';
  root.innerHTML = h;
}

export function bind(root, app) {
  const { store } = app;
  const move = (n) => { const { cy, w } = pick(app); app.state.cycleId = cy.id; app.state.week = Math.min(WEEKS, Math.max(1, w + n)); app.refresh(); };
  delegate(root, 'click', {
    prev: () => move(-1), next: () => move(1),
    gen: () => { const { cy, w } = pick(app); propose.open(app, cy.id, w); },
    add: () => addWeekTask(app),
    open: (el) => { location.hash = route[el.dataset.level](el.dataset.id); },
    ...blocks.handlers(app, () => pick(app)),
    scoreinfo: (el) => { const { cy } = pick(app); alertBox(scoreHelp(el.dataset.g, cy.thresholds[el.dataset.g]), 'Cách tính điểm'); }
  });
  qd.bind(root, app);
  root.addEventListener('change', (e) => {
    const f = e.target.dataset && e.target.dataset.rv; if (!f) return;
    const { cy, w } = pick(app); const rv = store.review(cy.id, w); rv[f] = e.target.value;
    try { store.saveReview(Object.assign(rv, { cycleId: cy.id, week: w })); } catch (err) { toast(err.message); }
  });
}

// Tên nhiệm vụ 12 tuần cha, chỉ khi khác tên nhiệm vụ tuần (để phân biệt nhiều nhiệm vụ nhỏ của cùng một nhiệm vụ lớn).
const parent12 = (store, t) => { const p = store.task12(t.task12Id); return p && p.name !== t.name ? p.name : ''; };

export function addWeekTask(app) {
  const { store } = app, { cy, w } = pick(app);
  // Một nhiệm vụ 12 tuần có thể có nhiều nhiệm vụ tuần nhỏ trong cùng một tuần (như việc ngày thuộc nhiệm vụ tuần).
  const cands = store.tasks12({ cycleId: cy.id }).filter((t) => t.active && w >= t.fromWeek && w <= t.toWeek);
  if (!cands.length) { toast('Chưa có nhiệm vụ 12 tuần nào bao gồm tuần ' + w + '. Tạo ở tab 12 tuần.'); return; }
  openWeekForm(app, null, cands, w);
}
export function openWeekForm(app, existing, cands, w) {
  const { store } = app;
  app.sheet.push(existing ? 'Sửa nhiệm vụ tuần' : 'Thêm nhiệm vụ tuần', (body) => {
    body.innerHTML = '<div class="pl">' + forms.taskWeekForm(existing, cands, w, app.settings()) + '</div>';
    const form = forms.mount(body, {
      settings: app.settings(),
      onSubmit: async (v) => {
        const prev = existing ? new Map(existing.steps.map((s) => [s.text, s])) : new Map();
        const steps = String(v.steps || '').split('\n').map((x) => x.trim()).filter(Boolean).map((t) => ({ id: prev.get(t) ? prev.get(t).id : undefined, text: t, done: prev.get(t) ? prev.get(t).done : false }));
        store.saveTaskWeek({ id: existing && existing.id, task12Id: v.task12Id, week: w, name: v.name, desc: v.desc, priority: v.priority, steps, days: (v.days || []).map(Number), start: v.start, end: v.end });
        toast('Đã lưu nhiệm vụ tuần'); app.sheet.back(); app.refresh();
      }
    });
    const sel = form.elements.task12Id;
    const parentOf = () => cands.find((x) => x.id === form.elements.task12Id.value);
    const showParent = () => { const t = parentOf(), h = form.querySelector('[data-inh]'); if (h) h.innerHTML = forms.parentLine(t); if (t && !form.elements.name.value) form.elements.name.placeholder = 'vd ' + t.name; if (t && !existing) forms.setPri(form, t.priority); };
    if (!existing && sel && sel.tagName === 'SELECT') sel.addEventListener('change', showParent);
    form.querySelector('[data-act=inherit]').addEventListener('click', () => {
      const t = parentOf(); if (!t) return;
      form.elements.name.value = t.name; form.elements.desc.value = t.desc || ''; forms.setPri(form, t.priority); form.elements.start.value = t.start; form.elements.end.value = t.end;
      form.querySelectorAll('[name=days]').forEach((cb) => { const on = t.days.includes(+cb.value) && !cb.disabled; cb.checked = on; cb.parentNode.querySelector('button').classList.toggle('on', on); });
      form.elements.start.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }, 'form');
}
