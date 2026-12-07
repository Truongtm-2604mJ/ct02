// Sơ đồ thời gian (dạng thanh ngang) cho ba mức: trong ngày (theo giờ), trong tuần (theo ngày), cả 12 tuần (theo tuần).
// Chỉ để xem. Mọi hàm trả chuỗi HTML; không ghi dữ liệu.
import { esc, toMin, WD_SHORT, weekDates, fmtDM, weekday, weekOf } from '../util.js';
import { tiprow } from './dom.js';
import { route } from '../router.js';
import { BLOCK_COLORS, GROUPS, WEEKS } from '../schema.js';

const pctOf = (v, lo, hi) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
const hLabel = (m) => String(Math.floor(m / 60)).padStart(2, '0') + 'h';
const range = (t) => esc(t.start) + '–' + esc(t.end);

function legend(items) { return '<div class="tl-legend">' + items.map((i) => '<span><i style="background:' + i[0] + '"></i>' + esc(i[1]) + '</span>').join('') + '</div>'; }
const LEG_GROUPS = [['var(--co)', 'Công ty'], ['var(--pe)', 'Cá nhân']];

/** Trong ngày: trục giờ, mỗi việc ngày và mỗi khối thời gian một hàng. nowMin = phút hiện tại nếu là hôm nay. */
export function dayTimeline(store, date, settings, nowMin) {
  const days = store.tasksDay({ date }), cy = store.currentCycle();
  const names = new Map(store.tasksWeek({ cycleId: cy ? cy.id : '' }).map((w) => [w.id, w.name]));
  const wd = weekday(date);
  const wkNo = cy ? weekOf(cy.start, date) : 0;
  const blocks = cy && wkNo >= 1 && wkNo <= WEEKS ? store.blocks({ cycleId: cy.id, week: wkNo }).filter((b) => b.days.includes(wd)) : [];
  const items = [].concat(
    days.map((d) => ({ kind: 'day', id: d.id, name: d.name || names.get(d.taskWeekId) || 'Việc', start: d.start, end: d.end, group: d.group, percent: d.percent, clash: store.clashes(d.id).length > 0 })),
    blocks.map((b) => ({ kind: 'block', id: b.id, name: b.name, start: b.start, end: b.end, color: BLOCK_COLORS[b.color] || BLOCK_COLORS.blue }))
  ).sort((a, b) => toMin(a.start) - toMin(b.start) || toMin(a.end) - toMin(b.end));
  if (!items.length) return '<div class="empty">Ngày này chưa có việc hay khối thời gian nào.</div>';
  const starts = items.map((i) => toMin(i.start)), ends = items.map((i) => toMin(i.end));
  const showBand = settings.companyDays.includes(wd);
  let lo = Math.min(360, Math.floor(Math.min(...starts) / 60) * 60), hi = Math.max(1320, Math.ceil(Math.max(...ends) / 60) * 60);
  if (showBand) { lo = Math.min(lo, toMin(settings.companyHours[0][0])); hi = Math.max(hi, toMin(settings.companyHours[settings.companyHours.length - 1][1])); lo = Math.floor(lo / 60) * 60; hi = Math.ceil(hi / 60) * 60; }
  hi = Math.min(1440, hi);
  const step = hi - lo <= 600 ? 60 : 120, ticks = []; for (let m = lo; m <= hi; m += step) ticks.push(m);
  const band = showBand ? settings.companyHours.map((h) => '<div class="tl-band" style="left:' + pctOf(toMin(h[0]), lo, hi) + '%;width:' + (pctOf(toMin(h[1]), lo, hi) - pctOf(toMin(h[0]), lo, hi)) + '%"></div>').join('') : '';
  const grid = ticks.map((m) => '<i class="tl-grid" style="left:' + pctOf(m, lo, hi) + '%"></i>').join('');
  const now = nowMin != null && nowMin >= lo && nowMin <= hi ? '<i class="tl-now" style="left:' + pctOf(nowMin, lo, hi) + '%"></i>' : '';
  let h = '<div class="tl"><div class="tl-axis"><span class="tl-lab"></span><div class="tl-track">' + ticks.map((m) => '<span style="left:' + pctOf(m, lo, hi) + '%">' + hLabel(m) + '</span>').join('') + '</div></div>';
  for (const it of items) {
    const l = pctOf(toMin(it.start), lo, hi), w = Math.max(1.5, pctOf(toMin(it.end), lo, hi) - l);
    const cls = it.kind === 'block' ? 'blk' : (it.group === 'company' ? 'co' : 'pe') + (it.percent === 100 ? ' done' : it.percent != null ? ' part' : '') + (it.clash ? ' clash' : '');
    const style = 'left:' + l + '%;width:' + w + '%' + (it.kind === 'block' ? ';background:' + it.color : '');
    const href = it.kind === 'day' ? ' data-act="open" data-level="taskDay" data-id="' + esc(it.id) + '"' : '';
    h += '<div class="tl-row"><span class="tl-lab" title="' + esc(it.name) + '">' + esc(it.name) + '<small>' + range(it) + '</small></span><div class="tl-track">' + band + grid + now + '<div class="tl-bar ' + cls + '" style="' + style + '"' + href + '>' + (it.percent === 100 ? '✓' : '') + '</div></div></div>';
  }
  const leg = LEG_GROUPS.concat(items.some((i) => i.kind === 'block') ? [['#6b7280', 'Khối thời gian (màu riêng)']] : []);
  if (showBand) leg.push(['#e7e5df', 'Giờ làm việc công ty']);
  if (items.some((i) => i.clash)) leg.push(['var(--bad)', 'Viền đỏ: trùng giờ']);
  return h + '</div>' + legend(leg);
}

/** Trong tuần: cột là 7 ngày. Mỗi nhiệm vụ tuần một hàng (ô có việc ngày được tô), mỗi khối thời gian một hàng. */
export function weekTimeline(store, cy, week, todayYmd) {
  const dates = weekDates(cy.start, week), tws = store.tasksWeek({ cycleId: cy.id, week });
  const days = store.tasksDay({ cycleId: cy.id, dates }), blocks = store.blocks({ cycleId: cy.id, week });
  if (!tws.length && !blocks.length) return '<div class="empty">Tuần này chưa có nhiệm vụ hay khối thời gian nào.</div>';
  let h = '<div class="tl"><div class="tl-axis"><span class="tl-lab"></span><div class="tl-track tl-wk">' + dates.map((d, i) => '<span class="' + (d === todayYmd ? 'tl-today' : '') + '">' + WD_SHORT[i + 1] + '<small>' + fmtDM(d) + '</small></span>').join('') + '</div></div>';
  for (const tw of tws) {
    const mine = new Map(days.filter((d) => d.taskWeekId === tw.id).map((d) => [d.date, d]));
    h += '<div class="tl-row"><span class="tl-lab" title="' + esc(tw.name) + '">' + esc(tw.name) + '<small>' + range(tw) + '</small></span><div class="tl-track tl-wk">' + dates.map((d) => {
      const x = mine.get(d); if (!x) return '<span class="tl-cell"></span>';
      const cls = (tw.group === 'company' ? 'co' : 'pe') + (x.percent === 100 ? ' done' : x.percent != null ? ' part' : '') + (store.clashes(x.id).length ? ' clash' : '');
      return '<span class="tl-cell"><a class="tl-bar ' + cls + '" data-act="open" data-level="taskDay" data-id="' + esc(x.id) + '" title="' + esc(x.start) + '–' + esc(x.end) + '"></a></span>';
    }).join('') + '</div></div>';
  }
  for (const b of blocks) {
    h += '<div class="tl-row"><span class="tl-lab" title="' + esc(b.name) + '">' + esc(b.name) + '<small>' + range(b) + '</small></span><div class="tl-track tl-wk">' + dates.map((d, i) => b.days.includes(i + 1) ? '<span class="tl-cell"><a class="tl-bar blk" style="background:' + (BLOCK_COLORS[b.color] || BLOCK_COLORS.blue) + '" data-act="editblock" data-id="' + esc(b.id) + '" title="' + esc(b.start) + '–' + esc(b.end) + '"></a></span>' : '<span class="tl-cell"></span>').join('') + '</div></div>';
  }
  return h + '</div>' + legend(LEG_GROUPS.concat([['#6b7280', 'Khối thời gian (màu riêng)']])) + '' + tiprow('Giờ ghi ở bên trái mỗi dòng. Ô đậm = đã đánh giá 100%, ô nhạt = chưa xong.');
}

/** Cả 12 tuần: cột là 12 tuần, mỗi nhiệm vụ 12 tuần một thanh từ tuần bắt đầu đến tuần kết thúc, đậm dần theo số việc đã xong. */
export function cycleTimeline(store, cy, currentWeek) {
  const t12 = store.tasks12({ cycleId: cy.id }), days = store.tasksDay({ cycleId: cy.id });
  if (!t12.length) return '<div class="empty">Chưa có nhiệm vụ 12 tuần nào.</div>';
  const goals = new Map(store.goals(cy.id).map((g) => [g.id, g]));
  const rows = t12.slice().sort((a, b) => (a.group < b.group ? -1 : a.group > b.group ? 1 : a.fromWeek - b.fromWeek));
  let h = '<div class="tl"><div class="tl-axis"><span class="tl-lab"></span><div class="tl-track tl-12">' + Array.from({ length: WEEKS }, (_, i) => '<span class="' + (i + 1 === currentWeek ? 'tl-today' : '') + '">' + (i + 1) + '</span>').join('') + '</div></div>';
  for (const t of rows) {
    const g = goals.get(t.goalId);
    h += '<div class="tl-row"><span class="tl-lab" title="' + esc(t.name) + '">' + esc(t.name) + '<small>' + esc(g ? g.name : GROUPS[t.group]) + '</small></span><div class="tl-track tl-12">';
    for (let w = 1; w <= WEEKS; w++) {
      if (w < t.fromWeek || w > t.toWeek) { h += '<span class="tl-cell' + (w === currentWeek ? ' tl-now-col' : '') + '"></span>'; continue; }
      const mine = days.filter((d) => d.task12Id === t.id && d.week === w), done = mine.filter((d) => d.percent === 100).length;
      const a = mine.length ? 0.35 + 0.65 * (done / mine.length) : 0.18;
      h += '<span class="tl-cell' + (w === currentWeek ? ' tl-now-col' : '') + '"><a class="tl-bar ' + (t.group === 'company' ? 'co' : 'pe') + ' wkc" style="opacity:' + a.toFixed(2) + '" href="' + route.week(cy.id, w) + '" title="Tuần ' + w + ': ' + done + '/' + mine.length + ' việc xong"></a></span>';
    }
    h += '</div></div>';
  }
  return h + '</div>' + legend(LEG_GROUPS) + '' + tiprow('Mỗi ô là một tuần. Ô càng đậm thì tuần đó càng nhiều việc đã xong; ô rất nhạt là tuần chưa có việc ngày. Chạm một ô để mở tuần đó.');
}
