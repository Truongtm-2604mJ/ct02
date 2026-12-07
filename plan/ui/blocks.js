// Khối thời gian (12 Week Year): người dùng tự đặt tên, màu, ngày, giờ riêng cho từng tuần.
import { esc, WD_SHORT } from '../util.js';
import { BLOCK_COLORS, BLOCK_SUGGEST, BLOCK_NAME_MAX } from '../schema.js';
import { toast, confirmBox } from './dom.js';
import { dayChips, weekOpts } from './components.js';
import * as forms from './forms.js';
import * as qd from './quickdel.js';

const F = (label, html, hint) => '<div class="fld2"><label>' + label + '</label>' + html + (hint ? '<div class="muted">' + hint + '</div>' : '') + '</div>';

/** Danh sách khối của một tuần (để đặt trong tab Tuần). */
export function list(app, cy, week) {
  const store = app.store;
  const bs = store.blocks({ cycleId: cy.id, week });
  let h = '<div class="paper"><h2>Khối thời gian</h2>';
  h += bs.length ? bs.map((b) => '<div class="blkrow" data-act="editblock" data-id="' + esc(b.id) + '"><i style="background:' + (BLOCK_COLORS[b.color] || BLOCK_COLORS.blue) + '"></i><div><b>' + esc(b.name) + '</b><span>' + b.days.map((d) => WD_SHORT[d]).join(', ') + ' · ' + esc(b.start) + '–' + esc(b.end) + (b.note ? ' · ' + esc(b.note) : '') + '</span></div>' + qd.tools(app, 'block', b.id, cy.closed) + '</div>').join('')
    : '<div class="empty">Tuần này chưa có khối nào. Khối là khoảng giờ bạn tự giữ cho một mục đích, ví dụ Strategic, Buffer, Breakout.</div>';
  if (!cy.closed) h += '<div class="btnrow"><button type="button" class="alt" data-act="addblock">+ Thêm khối</button>' + (week > 1 ? '<button type="button" class="alt" data-act="copyblocks">Sao chép từ tuần trước</button>' : '') + '</div>';
  return h + '</div>';
}

function form(b, week, settings) {
  const isNew = !b;
  b = b || { name: '', color: 'blue', days: [1, 2, 3, 4, 5], start: '09:00', end: '12:00', note: '' };
  return '<form>' +
    F('Tên khối', '<input type="text" name="name" value="' + esc(b.name) + '" maxlength="' + BLOCK_NAME_MAX + '" placeholder="vd Strategic" autocomplete="off">' +
      '<div class="sugg">' + BLOCK_SUGGEST.map((s) => '<button type="button" data-act="sugg" data-v="' + esc(s[0]) + '" title="' + esc(s[1]) + '">' + esc(s[0]) + '</button>').join('') + '</div>',
      'Bấm một gợi ý để lấy tên, hoặc tự đặt tên khác. ' + BLOCK_SUGGEST.map((s) => s[0] + ': ' + s[1].toLowerCase()).join('; ') + '.') +
    F('Màu', '<div class="swatches" data-sw>' + Object.entries(BLOCK_COLORS).map(([k, c]) => '<button type="button" data-act="swatch" data-v="' + k + '" class="' + (b.color === k ? 'on' : '') + '" style="background:' + c + '" aria-label="' + k + '"></button>').join('') + '</div><input type="hidden" name="color" value="' + esc(b.color) + '">') +
    F('Các ngày trong tuần', dayChips('days', b.days, 'personal', settings.companyDays)) +
    '<div class="two">' + F('Bắt đầu', '<input type="time" name="start" value="' + esc(b.start) + '" step="300">') + F('Kết thúc', '<input type="time" name="end" value="' + esc(b.end) + '" step="300">') + '</div>' +
    F('Ghi chú (không bắt buộc)', '<input type="text" name="note" value="' + esc(b.note || '') + '" maxlength="500" autocomplete="off">') +
    (isNew ? F('Áp dụng cho các tuần', '<div class="two"><select name="fromWeek">' + weekOpts(week) + '</select><select name="toWeek">' + weekOpts(week) + '</select></div>', 'Từ tuần … đến tuần …. Mỗi tuần là một khối riêng, sau này sửa giờ riêng từng tuần được.')
      : '<div class="muted" style="margin-bottom:8px">Chỉ sửa khối của tuần ' + week + '. Các tuần khác giữ nguyên.</div>') +
    '<div class="err" role="alert"></div><div class="btnrow"><button type="submit" class="act">Lưu</button>' + (isNew ? '' : '<button type="button" class="dng" data-act="delblock">Xóa khối</button>') + '</div></form>';
}

/** Mở biểu mẫu thêm (existing=null) hoặc sửa một khối. */
export function open(app, cycleId, week, existing) {
  const { store } = app;
  app.sheet.push(existing ? 'Sửa khối thời gian' : 'Thêm khối thời gian', (body) => {
    body.innerHTML = '<div class="pl">' + form(existing, week, app.settings()) + '</div>';
    const f = forms.mount(body, {
      settings: app.settings(),
      onSubmit: async (v) => {
        const data = { name: v.name, color: v.color, days: (v.days || []).map(Number), start: v.start, end: v.end, note: v.note };
        if (existing) { store.saveBlock(Object.assign({ id: existing.id }, data)); toast('Đã lưu khối'); }
        else { const r = store.addBlockWeeks(Object.assign({ cycleId }, data), +v.fromWeek, +v.toWeek); toast('Đã thêm ' + r.length + ' khối'); }
        app.sheet.back(); app.refresh();
      }
    });
    f.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'sugg') { f.elements.name.value = b.dataset.v; }
      else if (b.dataset.act === 'swatch') { f.querySelectorAll('[data-sw] button').forEach((x) => x.classList.toggle('on', x === b)); f.elements.color.value = b.dataset.v; }
      else if (b.dataset.act === 'delblock' && existing) {
        if (await confirmBox('Xóa khối "' + existing.name + '" của tuần ' + week + '? Các tuần khác không bị ảnh hưởng.', 'Xóa', true)) { store.remove('block', existing.id); toast('Đã xóa khối'); app.sheet.back(); app.refresh(); }
      }
    });
  }, 'form');
}

/** Gắn các thao tác của danh sách khối vào bộ xử lý click. */
export function handlers(app, pick) {
  return {
    addblock: () => { const { cy, w } = pick(); open(app, cy.id, w, null); },
    editblock: (el) => { const { cy, w } = pick(); const b = app.store.block(el.dataset.id); if (b) open(app, cy.id, b.week || w, b); },
    copyblocks: () => {
      const { cy, w } = pick();
      try { const n = app.store.copyBlocksFromPrevWeek(cy.id, w); toast(n ? 'Đã sao chép ' + n + ' khối từ tuần ' + (w - 1) : 'Không có khối mới để sao chép (tuần trước chưa có khối, hoặc đã có đủ).'); app.refresh(); } catch (e) { toast(e.message); }
    }
  };
}
