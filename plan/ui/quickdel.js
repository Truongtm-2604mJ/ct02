// Xóa nhanh: nút thùng rác trên từng dòng và chế độ "Chọn để xóa" (tích nhiều mục rồi xóa một lượt). Luôn hỏi xác nhận.
import { esc } from '../util.js';
import { delegate, toast, confirmBox } from './dom.js';

const KEY = (level, id) => level + '|' + id;
const st = (app) => (app.state.qd = app.state.qd || { on: false, sel: new Set() });
export const resetSelection = (app) => { app.state.qd = { on: false, sel: new Set() }; };

/** Phần đuôi của một dòng: ô tích (đang ở chế độ chọn) hoặc nút thùng rác. Rỗng nếu chu kỳ đã kết thúc. */
export function tools(app, level, id, locked) {
  if (locked) return '';
  const q = st(app);
  if (q.on) return '<label class="qd-box"><input type="checkbox" data-act="qdbox" data-qd="' + esc(KEY(level, id)) + '"' + (q.sel.has(KEY(level, id)) ? ' checked' : '') + ' aria-label="Chọn để xóa"></label>';
  return '<button type="button" class="qd-trash" data-act="trash1" data-level="' + level + '" data-id="' + esc(id) + '" aria-label="Xóa" title="Xóa">🗑</button>';
}
/** Bọc một dòng cùng phần đuôi của nó. */
export const row = (html, tail) => '<div class="qrow">' + html + (tail || '') + '</div>';

/** Thanh công cụ ở đầu danh sách. */
export function bar(app, locked) {
  if (locked) return '';
  const q = st(app);
  if (!q.on) return '<div class="qd-bar"><button type="button" class="lnk" data-act="qdmode">☑ Chọn để xóa</button></div>';
  return '<div class="qd-bar on"><span class="muted" data-qd-count>Đã chọn ' + q.sel.size + ' mục</span><button type="button" class="alt" data-act="qdall">Chọn tất cả</button><button type="button" class="dng" data-act="qddel"' + (q.sel.size ? '' : ' disabled') + '>Xóa đã chọn</button><button type="button" class="lnk" data-act="qdmode">Xong</button></div>';
}

const NAMES = { taskDay: 'việc ngày', taskWeek: 'nhiệm vụ tuần', task12: 'nhiệm vụ 12 tuần', goal: 'mục tiêu', block: 'khối thời gian' };
async function removeMany(app, items) {
  const { store } = app;
  const by = {}; for (const [l] of items) by[l] = (by[l] || 0) + 1;
  const sum = { tasks12: 0, tasksWeek: 0, tasksDay: 0, doneDays: 0 }; let sub = 0;
  for (const [l, id] of items) if (l !== 'block') { const i = store.impact(l, id); const dn = l === 'goal' ? i.tasks12 + i.tasksWeek + i.tasksDay : l === 'task12' ? i.tasksWeek + i.tasksDay : l === 'taskWeek' ? i.tasksDay : 0; sub += dn; for (const k of Object.keys(sum)) sum[k] += i[k] || 0; }
  const what = Object.entries(by).map(([l, n]) => n + ' ' + NAMES[l]).join(', ');
  const extra = sub ? ' Sẽ xóa luôn các mục cấp dưới (tối đa ' + [sum.tasks12 && sum.tasks12 + ' nhiệm vụ 12 tuần', sum.tasksWeek && sum.tasksWeek + ' nhiệm vụ tuần', sum.tasksDay && sum.tasksDay + ' việc ngày'].filter(Boolean).join(', ') + (sum.doneDays ? ', trong đó ' + sum.doneDays + ' việc đã đánh giá' : '') + ').' : '';
  if (!(await confirmBox('Xóa ' + what + '?' + extra + ' Không khôi phục được (trừ khi có bản sao lưu). Tiếp tục?', 'Xóa', true))) return 0;
  const order = ['goal', 'task12', 'taskWeek', 'taskDay', 'block'];   // cấp trên trước, mục con đã bị kéo theo thì bỏ qua
  let n = 0, err = '';
  for (const lv of order) for (const [l, id] of items) {
    if (l !== lv) continue;
    try { store.remove(l, id); n++; } catch (e) { if (!/Không tìm thấy/.test(e.message)) err = e.message; }
  }
  resetSelection(app); app.refresh();
  toast(err ? 'Đã xóa ' + n + ' mục. Có mục không xóa được: ' + err : 'Đã xóa ' + n + ' mục');
  return n;
}

export function bind(root, app) {
  const sel = () => [...st(app).sel].map((k) => k.split('|'));
  const upd = () => { const c = root.querySelector('[data-qd-count]'), q = st(app); if (c) c.textContent = 'Đã chọn ' + q.sel.size + ' mục'; const b = root.querySelector('[data-act=qddel]'); if (b) b.disabled = !q.sel.size; };
  delegate(root, 'click', {
    qdmode: () => { const q = st(app); q.on = !q.on; q.sel = new Set(); app.refresh(); },
    qdall: () => { const q = st(app); root.querySelectorAll('[data-qd]').forEach((c) => { c.checked = true; q.sel.add(c.dataset.qd); }); upd(); },
    qddel: () => { if (st(app).sel.size) removeMany(app, sel()); },
    trash1: (el) => { removeMany(app, [[el.dataset.level, el.dataset.id]]); },
    qdbox: () => {}
  });
  root.addEventListener('change', (e) => {
    const c = e.target.closest && e.target.closest('[data-qd]'); if (!c) return;
    const q = st(app); if (c.checked) q.sel.add(c.dataset.qd); else q.sel.delete(c.dataset.qd); upd();
  });
}
