// Tab Cuộc sống: cấp MỤC ĐÍCH. Tầm nhìn, lĩnh vực + mục tiêu dài hạn, danh sách các chu kỳ đã qua.
import { esc, pct, fmtDMY, addDays } from '../util.js';
import { ib, tip, tiprow } from './dom.js';
import { WEEKS, GROUPS } from '../schema.js';
import { cycleScore } from '../score.js';
import { route } from '../router.js';
import { delegate, toast, confirmBox } from './dom.js';
import * as forms from './forms.js';
import { newCycle } from './cycle.js';

export function render(root, app) {
  const { store } = app, life = store.life(), cycles = store.cycles().reverse(), T = app.todayYmd();
  const goalsAll = cycles.flatMap((c) => store.goals(c.id).map((g) => Object.assign({}, g, { cycleName: c.name })));
  let h = '<div class="pl"><div class="paper notes"><h2>Tầm nhìn cuộc sống</h2><textarea data-vision rows="4" placeholder="Bạn muốn cuộc sống của mình ra sao? Vì sao?">' + esc(life.vision) + '</textarea></div>';
  h += '<div class="paper"><h2>Các lĩnh vực</h2>';
  if (!life.areas.length) h += tiprow('Chia cuộc sống thành vài lĩnh vực (Sức khỏe, Gia đình, Nghề nghiệp, Tài chính…). Mỗi mục tiêu 12 tuần sẽ gắn với một lĩnh vực.');
  h += life.areas.map((a) => {
    const gs = goalsAll.filter((g) => g.areaId === a.id);
    return '<div class="item"><b>' + esc(a.name) + '</b><div class="muted" style="white-space:pre-line">' + (a.longGoal ? esc(a.longGoal) : 'Chưa có mục tiêu dài hạn') + '</div>' +
      (gs.length ? '<div style="margin-top:6px;font-size:13px">' + gs.slice(0, 6).map((g) => '<a href="' + route.goal(g.id) + '" style="display:block;padding:2px 0">' + (g.done ? '✓ ' : '• ') + esc(g.name) + ' <span class="muted">' + esc(g.cycleName) + '</span></a>').join('') + (gs.length > 6 ? '<span class="muted">… và ' + (gs.length - 6) + ' mục tiêu khác</span>' : '') + '</div>' : '') +
      '<div class="btnrow"><button type="button" class="lnk" data-act="editarea" data-id="' + esc(a.id) + '">Sửa</button><button type="button" class="lnk" style="color:var(--bad)" data-act="delarea" data-id="' + esc(a.id) + '">Xóa</button></div></div>';
  }).join('') + '<div class="btnrow">' + ib('＋', 'Thêm lĩnh vực', 'data-act="addarea"') + '</div></div>';
  h += '<div class="paper"><h2>Các chu kỳ 12 tuần</h2>';
  if (!cycles.length) h += '<p class="muted">Chưa có chu kỳ nào.</p>';
  h += cycles.map((c) => {
    const cs = cycleScore(c, store, T);
    return '<a class="item" href="' + route.cycle(c.id) + '"><b>' + esc(c.name) + ' ' + (c.closed ? '<span class="tag">Đã kết thúc</span>' : '<span class="tag done">Đang chạy</span>') + '</b><span class="sub"><span>' + fmtDMY(c.start) + ' – ' + fmtDMY(addDays(c.start, WEEKS * 7 - 1)) + '</span><span>Mục tiêu ' + cs.goalsDone + '/' + cs.goalsTotal + '</span></span>' +
      '<span class="sub"><span>Công ty: ' + pct(cs.avg.company) + ' · ' + cs.reached.company + ' tuần đạt</span><span>Cá nhân: ' + pct(cs.avg.personal) + ' · ' + cs.reached.personal + ' tuần đạt</span></span></a>';
  }).join('');
  if (!cycles.some((c) => !c.closed)) h += '<div class="btnrow"><button type="button" class="act" data-act="newcycle">' + (cycles.length ? 'Tạo chu kỳ mới' : 'Tạo chu kỳ đầu tiên') + '</button></div>';
  root.innerHTML = h + '</div></div>';
}

export function bind(root, app) {
  const { store } = app;
  const areaSheet = (a) => app.sheet.push(a ? 'Sửa lĩnh vực' : 'Thêm lĩnh vực', (body) => {
    body.innerHTML = '<div class="pl">' + forms.areaForm(a) + '</div>';
    forms.mount(body, { settings: app.settings(), onSubmit: async (v) => {
      const life = store.life(); const areas = life.areas.slice();
      if (a) { const x = areas.find((y) => y.id === a.id); x.name = v.name; x.longGoal = v.longGoal; } else areas.push({ name: v.name, longGoal: v.longGoal });
      if (!String(v.name).trim()) throw new Error('Nhập tên lĩnh vực.');
      store.saveLife({ areas }); app.sheet.back(); app.refresh(); toast('Đã lưu');
    } });
  }, 'form');
  delegate(root, 'click', {
    addarea: () => areaSheet(null),
    editarea: (el) => areaSheet(store.life().areas.find((a) => a.id === el.dataset.id)),
    delarea: async (el) => { const a = store.life().areas.find((x) => x.id === el.dataset.id); if (await confirmBox('Xóa lĩnh vực "' + a.name + '"? Các mục tiêu gắn với lĩnh vực này vẫn giữ, chỉ bỏ liên kết.', 'Xóa', true)) { store.removeArea(a.id); app.refresh(); } },
    newcycle: () => newCycle(app)
  });
  root.addEventListener('change', (e) => { if (e.target.dataset && 'vision' in e.target.dataset) { try { store.saveLife({ vision: e.target.value }); } catch (err) { toast(err.message); } } });
}
