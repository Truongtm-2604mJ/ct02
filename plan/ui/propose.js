// Màn hình "Gợi ý từ kế hoạch": liệt kê những nhiệm vụ tuần và việc ngày CÓ THỂ tạo từ cấp trên.
// App không tự tạo gì; chỉ những mục được tích mới được tạo.
import { esc, WD_SHORT, fmtDM } from '../util.js';
import { GROUPS } from '../schema.js';
import { proposeFill, applyFill } from '../autofill.js';
import { toast } from './dom.js';

export function open(app, cycleId, week, after) {
  const { store } = app;
  const p = proposeFill(store, cycleId, week, app.todayYmd());
  if (!p.weekTasks.length && !p.days.length) { toast('Không có gì để gợi ý cho tuần ' + week + '. Mọi ngày đã chọn đều đã có việc.'); return; }
  app.sheet.open('Gợi ý cho tuần ' + week, (body) => {
    const wNames = new Map(p.weekTasks.map((w) => [w.key, w]));
    // gom việc ngày theo nhiệm vụ tuần (hoặc nhiệm vụ tuần sắp tạo)
    const groups = new Map();
    for (const d of p.days) { const k = d.weekKey || d.taskWeekId; if (!groups.has(k)) groups.set(k, { weekKey: d.weekKey, name: d.name, group: d.group, days: [] }); groups.get(k).days.push(d); }
    for (const w of p.weekTasks) if (!groups.has(w.key)) groups.set(w.key, { weekKey: w.key, name: w.name, group: w.group, days: [] });
    let h = '<div class="pl"><div class="paper"><p class="muted" style="margin-top:0">Danh sách này lấy từ cấp trên. Tích những mục bạn muốn tạo, bỏ tích mục không cần. Việc trùng giờ vẫn tạo được, sẽ có nhãn đỏ để bạn dời giờ sau.</p><form data-pf>';
    for (const [k, g] of groups) {
      const isNew = !!g.weekKey;
      h += '<div class="pgrp"><label class="chk"><input type="checkbox" data-wk="' + esc(k) + '" ' + (isNew ? 'data-key="' + esc(g.weekKey) + '" checked' : 'checked disabled') + '> <b>' + esc(g.name) + '</b> <span class="tag">' + GROUPS[g.group] + '</span>' + (isNew ? ' <span class="muted">(nhiệm vụ tuần mới)</span>' : '') + '</label>';
      h += g.days.map((d) => '<label class="chk pday"><input type="checkbox" data-key="' + esc(d.key) + '" data-parent="' + esc(k) + '" checked> ' + WD_SHORT[new Date(d.date + 'T00:00:00Z').getUTCDay() || 7] + ' ' + fmtDM(d.date) + ' · ' + esc(d.start) + '–' + esc(d.end) + (d.clash.length ? ' <span class="clash">Trùng giờ với ' + esc(d.clash.join(', ')) + '</span>' : '') + '</label>').join('');
      h += '</div>';
    }
    h += '</form><div class="btnrow"><button type="button" class="act" data-act="apply">Tạo các mục đã tích</button><button type="button" class="alt" data-act="none">Bỏ tích tất cả</button></div><div class="err" role="alert"></div></div></div>';
    body.innerHTML = h;
    const form = body.querySelector('[data-pf]');
    const count = () => form.querySelectorAll('input[data-key]:checked').length;
    const upd = () => { body.querySelector('[data-act=apply]').textContent = 'Tạo ' + count() + ' mục đã tích'; };
    form.addEventListener('change', (e) => {
      const el = e.target;
      if (el.dataset.wk && el.dataset.key) form.querySelectorAll('input[data-parent="' + CSS.escape(el.dataset.wk) + '"]').forEach((c) => { c.checked = el.checked; c.disabled = !el.checked; });
      upd();
    });
    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'none') { form.querySelectorAll('input[data-key]').forEach((c) => { c.checked = false; }); form.querySelectorAll('input[data-parent]').forEach((c) => { c.disabled = true; }); upd(); }
      if (b.dataset.act === 'apply') {
        const sel = [...form.querySelectorAll('input[data-key]:checked')].map((c) => c.dataset.key);
        if (!sel.length) { toast('Chưa tích mục nào.'); return; }
        const r = applyFill(store, p, sel);
        app.sheet.close(true); app.refresh();
        toast('Đã tạo ' + r.weekTasks + ' nhiệm vụ tuần và ' + r.days + ' việc ngày' + (r.clashes ? '. ' + r.clashes + ' việc trùng giờ, xem nhãn đỏ.' : '') + (r.skipped ? ' ' + r.skipped + ' mục không tạo được.' : ''), 5000);
        if (after) after(r);
      }
    });
    upd();
  }, 'form');
}
