// Địa chỉ (hash) cho từng màn hình và chuỗi liên kết giữa các cấp.
// #/hom/2026-12-07 · #/tuan/<cycleId>/3 · #/12t/<cycleId> · #/life · #/mt/<id> · #/n12/<id> · #/nw/<id> · #/nd/<id>
export const route = {
  today: (date) => '#/hom' + (date ? '/' + date : ''),
  week: (cycleId, week) => '#/tuan/' + cycleId + '/' + week,
  cycle: (cycleId) => '#/12t/' + cycleId,
  life: () => '#/life',
  diary: (date) => '#/dk' + (date ? '/' + date : ''),
  goal: (id) => '#/mt/' + id,
  task12: (id) => '#/n12/' + id,
  taskWeek: (id) => '#/nw/' + id,
  taskDay: (id) => '#/nd/' + id
};

export function parse(hash) {
  const p = String(hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [k, a, b] = p;
  switch (k) {
    case 'hom': return { view: 'today', date: a || null };
    case 'tuan': return { view: 'week', cycleId: a || null, week: b ? +b : null };
    case '12t': return { view: 'cycle', cycleId: a || null };
    case 'life': return { view: 'life' };
    case 'dk': return { view: 'diary', date: a || null };
    case 'mt': return { view: 'detail', level: 'goal', id: a };
    case 'n12': return { view: 'detail', level: 'task12', id: a };
    case 'nw': return { view: 'detail', level: 'taskWeek', id: a };
    case 'nd': return { view: 'detail', level: 'taskDay', id: a };
    default: return { view: 'today', date: null };
  }
}

/** Chuỗi liên kết từ một mục lên đến lĩnh vực cuộc sống: [{level,id,label,href}] từ trên xuống dưới. */
export function chain(store, level, id) {
  const out = [];
  let d = null, w = null, t = null, g = null;
  if (level === 'taskDay') { d = store.taskDay(id); if (d) w = store.taskWeek(d.taskWeekId); }
  else if (level === 'taskWeek') w = store.taskWeek(id);
  if (level === 'task12') t = store.task12(id); else if (w) t = store.task12(w.task12Id);
  if (level === 'goal') g = store.goal(id); else if (t) g = store.goal(t.goalId);
  if (g) {
    const area = g.areaId ? store.life().areas.find((a) => a.id === g.areaId) : null;
    out.push({ level: 'life', id: area ? area.id : '', label: area ? area.name : 'Cuộc sống', href: route.life() });
    out.push({ level: 'goal', id: g.id, label: g.name, href: route.goal(g.id) });
  }
  if (t) out.push({ level: 'task12', id: t.id, label: t.name, href: route.task12(t.id) });
  if (w) out.push({ level: 'taskWeek', id: w.id, label: w.name + ' (tuần ' + w.week + ')', href: route.taskWeek(w.id) });
  if (d) out.push({ level: 'taskDay', id: d.id, label: d.date + ' ' + d.start + '–' + d.end, href: route.taskDay(d.id) });
  return out;
}

/** Các mục con trực tiếp (liên kết xuống). */
export function children(store, level, id) {
  if (level === 'goal') return store.tasks12({ goalId: id }).map((t) => ({ level: 'task12', id: t.id, label: t.name, href: route.task12(t.id) }));
  if (level === 'task12') return store.tasksWeek({ task12Id: id }).map((w) => ({ level: 'taskWeek', id: w.id, label: 'Tuần ' + w.week + ': ' + w.name, href: route.taskWeek(w.id), week: w.week })).sort((a, b) => a.week - b.week);
  if (level === 'taskWeek') return store.tasksDay({ taskWeekId: id }).map((d) => ({ level: 'taskDay', id: d.id, label: d.date + ' ' + d.start + '–' + d.end, href: route.taskDay(d.id), percent: d.percent }));
  return [];
}
