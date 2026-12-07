// Tab Nhật ký: mỗi ngày một bài (tiêu đề không bắt buộc + nội dung). Tự lưu khi gõ; có danh sách theo tháng và tìm kiếm không dấu.
import { esc, fmtDM, weekday, WD_LONG, addDays } from '../util.js';
import { ib, tip, tiprow } from './dom.js';
import { DIARY_MAX_TITLE, DIARY_MAX_BODY } from '../schema.js';
import { TRASH_DAYS } from '../store.js';
import { wordCount, snippet, searchDiary, groupByMonth, streak } from '../diary.js';
import { delegate, toast } from './dom.js';
import { dateLabel } from './components.js';

const PAGE = 40;        // số bài hiện mỗi lượt trong danh sách
const SAVE_DELAY = 600; // ms sau lần gõ cuối thì lưu
let pend = null, timer = null;   // bài đang gõ dở: { date, fields }
let blocked = null;              // ngày của bài đã lưu mà ô đang bị xóa trống: chưa lưu, chờ người dùng xác nhận khi rời bài

/** Lưu ngay phần đang gõ dở (nếu có). */
export function flush(app) {
  clearTimeout(timer); timer = null;
  if (!pend) return false;
  const p = pend; pend = null;
  // Bài đã lưu mà ô bị xóa trống: không tự xóa. Giữ nội dung đã lưu, hỏi lại khi người dùng rời bài (xem askEmpty).
  const cur = app.store.diary(p.date), f = p.fields;
  if (app.store.hasDiary(p.date) && !String('title' in f ? f.title : cur.title).trim() && !String('body' in f ? f.body : cur.body).trim()) { blocked = p.date; return false; }
  try { app.store.saveDiary(p.date, p.fields); return true; } catch (e) { toast(e.message || 'Không lưu được nhật ký.'); return false; }
}

const dmy = (ymd) => ymd.split('-').reverse().join('/');
const short = (ymd) => WD_LONG[weekday(ymd)] + ', ' + fmtDM(ymd);

function listHtml(app) {
  const { store } = app, T = app.todayYmd(), q = app.state.diaryQ || '', cur = app.state.diaryDate || T;
  const all = store.allDiary(), found = searchDiary(all, q), shown = found.slice(0, app.state.diaryShown || PAGE);
  let h = '';
  if (!all.length) h = '<p class="muted">Chưa có bài nào. Viết bài đầu tiên ở khung phía trên, app tự lưu khi bạn gõ.</p>';
  else if (!found.length) h = '<p class="muted">Không có bài nào khớp "' + esc(q) + '".</p>';
  else {
    h = groupByMonth(shown).map((g) => '<h3 style="margin-top:8px">' + esc(g.label) + ' · ' + g.items.length + ' bài' + '</h3>' + g.items.map((e) =>
      '<button type="button" class="item dk-item' + (e.id === cur ? ' on' : '') + '" data-act="open" data-date="' + esc(e.id) + '"><b>' + esc(short(e.id)) + (e.title ? ' · ' + esc(e.title) : '') + '</b>' +
      '<span class="dk-snip">' + esc(snippet(e.body, q)) + '</span><span class="sub"><span>' + wordCount(e.body) + ' từ</span></span></button>').join('')).join('');
    if (found.length > shown.length) h += '<div class="btnrow">' + ib('⋯ +' + (found.length - shown.length), 'Xem thêm ' + (found.length - shown.length) + ' bài nữa', 'data-act="more"') + '</div>';
  }
  const dates = all.map((e) => e.id), st = streak(dates, T);
  const stats = all.length ? 'Đã viết ' + all.length + ' bài' + (st >= 2 ? ' · ' + st + ' ngày liên tục' : '') + (q ? ' · ' + found.length + ' bài khớp' : '') : '';
  return { h, stats };
}

function paintList(root, app) {
  const box = root.querySelector('[data-dk=list]'); if (!box) return;
  const { h, stats } = listHtml(app);
  box.innerHTML = h; const s = root.querySelector('[data-dk=stats]'); if (s) s.textContent = stats;
}

function autosize(ta) { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight + 2, 0) + 'px'; }

function trashHtml(app) {
  const items = app.store.trashDiary(); if (!items.length) return '';
  return '<h2>Thùng rác · ' + items.length + ' bài ' + tip('Bài đã xóa được giữ ' + TRASH_DAYS + ' ngày rồi tự xóa hẳn. Thùng rác chỉ nằm trong máy và trong bản sao lưu, không đưa lên Sheet.') + '</h2>' +
    items.map((e) => {
      const left = Math.max(0, Math.ceil((Date.parse(e.expiresAt) - Date.now()) / 864e5));
      return '<div class="item dk-trash"><b>' + esc(short(e.date)) + (e.title ? ' · ' + esc(e.title) : '') + '</b><span class="dk-snip">' + esc(snippet(e.body, '')) + '</span><span class="sub"><span>' + wordCount(e.body) + ' từ · còn ' + left + ' ngày</span></span>' +
        '<div class="btnrow"><button type="button" class="alt" data-act="restore" data-id="' + esc(e.id) + '">Khôi phục</button><button type="button" class="lnk" style="color:var(--bad)" data-act="purge" data-id="' + esc(e.id) + '">Xóa hẳn</button></div></div>';
    }).join('');
}
function paintTrash(root, app) {
  const box = root.querySelector('[data-dk=trash]'); if (!box) return;
  const h = trashHtml(app); box.innerHTML = h; box.style.display = h ? '' : 'none';
}

export function render(root, app) {
  flush(app); blocked = null;   // vẽ lại thì ô hiện đúng nội dung đã lưu
  app.store.purgeExpiredDiary();
  const { store } = app, T = app.todayYmd(), date = app.state.diaryDate || T, ed = root.querySelector('[data-dk=editor]');
  // Đang gõ dở trong chính bài này (ví dụ vừa có dữ liệu mới từ Sheet): chỉ làm mới danh sách, không đụng vào ô đang gõ.
  if (ed && ed.dataset.date === date && ed.contains(document.activeElement)) { paintList(root, app); paintTrash(root, app); return; }
  const e = store.diary(date), has = store.hasDiary(date), future = date >= T;
  let h = '<div class="pl"><div class="dayhead"><button type="button" class="nav" data-act="prev" aria-label="Ngày trước">‹</button><div class="ttl"><b>' + esc(dateLabel(date)) + '</b><span class="muted">' + (date === T ? 'Hôm nay' : '<button type="button" class="lnk" data-act="today" style="padding:0">Về hôm nay</button>') + ' · <label style="display:inline">' +
    '<input type="date" data-dk="pick" value="' + esc(date) + '" max="' + esc(T) + '" style="width:auto;padding:0 2px;border:0;background:none;color:var(--acc);font-size:12px;text-decoration:underline"></label></span></div><button type="button" class="nav" data-act="next" aria-label="Ngày sau"' + (future ? ' disabled' : '') + '>›</button></div>';
  h += '<div class="paper dk-edit" data-dk="editor" data-date="' + esc(date) + '">' +
    '<input type="text" class="dk-title" data-dk="title" maxlength="' + DIARY_MAX_TITLE + '" placeholder="Tiêu đề (không bắt buộc)" value="' + esc(e.title) + '" autocomplete="off" autocapitalize="sentences" lang="vi">' +
    '<textarea class="dk-body" data-dk="body" maxlength="' + DIARY_MAX_BODY + '" placeholder="' + (date === T ? 'Hôm nay của bạn thế nào?' : 'Hôm đó của bạn thế nào?') + '" autocapitalize="sentences" lang="vi">' + esc(e.body) + '</textarea>' +
    '<div class="dk-foot"><span data-dk="count">' + wordCount(e.body) + ' từ</span><span data-dk="state" class="dk-state">' + (has ? 'Đã lưu' : '') + '</span></div>' +
    (has ? '<div class="btnrow"><button type="button" class="lnk" style="color:var(--bad)" data-act="del">Xóa bài này</button></div>' : '') + '</div>';
  h += '<div class="paper"><h2>Các bài đã viết</h2><div class="muted" data-dk="stats" style="margin-bottom:6px"></div>' +
    '<input type="search" data-dk="q" placeholder="Tìm trong nhật ký (gõ không dấu cũng được)" value="' + esc(app.state.diaryQ || '') + '" autocomplete="off" style="margin-bottom:6px"><div data-dk="list"></div></div>' +
    '<div class="paper" data-dk="trash"></div></div>';
  const y = window.scrollY; root.innerHTML = h;
  const ta = root.querySelector('[data-dk=body]'); autosize(ta);
  paintList(root, app); paintTrash(root, app); window.scrollTo(0, y);
}

export function bind(root, app) {
  const { store } = app;
  // Rời bài khi ô đang để trống mà bài đã lưu: hỏi trước khi chuyển vào thùng rác. Không đồng ý thì giữ nội dung đã lưu.
  const askEmpty = async () => {
    const d = blocked; blocked = null;
    if (!d || !store.hasDiary(d)) return;
    if (await app.confirm('Bài nhật ký ngày ' + dmy(d) + ' đang để trống. Chuyển bài vào thùng rác (giữ ' + TRASH_DAYS + ' ngày, khôi phục được)? Nếu không, app giữ nội dung đã lưu.', 'Chuyển vào thùng rác', true)) { store.trashDiaryEntry(d); toast('Đã chuyển vào thùng rác'); }
  };
  const go = async (date) => { flush(app); await askEmpty(); app.state.diaryDate = date; app.refresh(); window.scrollTo(0, 0); };
  const cur = () => app.state.diaryDate || app.todayYmd();
  const setState = (t) => { const s = root.querySelector('[data-dk=state]'); if (s) s.textContent = t; };
  const queue = (field, value) => {
    const date = root.querySelector('[data-dk=editor]').dataset.date;
    if (!pend || pend.date !== date) { flush(app); pend = { date, fields: {} }; }
    pend.fields[field] = value; setState('Đang lưu…');
    clearTimeout(timer); timer = setTimeout(() => { if (flush(app)) { setState('Đã lưu'); paintList(root, app); } else setState(blocked ? 'Đang trống: chưa xóa bài đã lưu' : ''); }, SAVE_DELAY);
  };
  root.addEventListener('input', (ev) => {
    const t = ev.target, k = t.dataset && t.dataset.dk; if (!k) return;
    if (k === 'title') queue('title', t.value);
    else if (k === 'body') { queue('body', t.value); autosize(t); const c = root.querySelector('[data-dk=count]'); if (c) c.textContent = wordCount(t.value) + ' từ'; }
    else if (k === 'q') { clearTimeout(bind.qt); bind.qt = setTimeout(() => { app.state.diaryQ = t.value; app.state.diaryShown = PAGE; paintList(root, app); }, 250); }
  });
  root.addEventListener('focusout', (ev) => { const k = ev.target.dataset && ev.target.dataset.dk; if (k === 'title' || k === 'body') { if (flush(app)) { setState('Đã lưu'); paintList(root, app); } else if (blocked) setState('Đang trống: chưa xóa bài đã lưu'); } });
  root.addEventListener('change', (ev) => { const t = ev.target; if (t.dataset && t.dataset.dk === 'pick' && /^\d{4}-\d{2}-\d{2}$/.test(t.value) && t.value <= app.todayYmd()) go(t.value); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(app); });
  window.addEventListener('pagehide', () => flush(app));
  delegate(root, 'click', {
    prev: () => go(addDays(cur(), -1)),
    next: () => { if (cur() < app.todayYmd()) go(addDays(cur(), 1)); },
    today: () => go(null),
    open: (el) => go(el.dataset.date),
    more: () => { app.state.diaryShown = (app.state.diaryShown || PAGE) + PAGE; paintList(root, app); },
    del: async () => {
      const date = cur(); flush(app); blocked = null;
      if (!store.hasDiary(date)) return;
      if (!(await app.confirm('Chuyển bài nhật ký ngày ' + dmy(date) + ' vào thùng rác? Bài được giữ ' + TRASH_DAYS + ' ngày, bạn khôi phục được trong mục Thùng rác bên dưới.', 'Chuyển vào thùng rác', true))) return;
      pend = null; store.trashDiaryEntry(date); app.refresh(); toast('Đã chuyển vào thùng rác');
    },
    restore: (el) => {
      try { const r = store.restoreDiaryEntry(el.dataset.id); pend = null; app.state.diaryDate = r.id; app.refresh(); window.scrollTo(0, 0); toast('Đã khôi phục bài ngày ' + dmy(r.id)); }
      catch (e) { toast(e.message || 'Không khôi phục được.'); }
    },
    purge: async (el) => {
      const t = store.trashDiary().find((x) => x.id === el.dataset.id); if (!t) return;
      if (!(await app.confirm('Xóa hẳn bài ngày ' + dmy(t.date) + '? Bài sẽ mất vĩnh viễn, không khôi phục được.', 'Xóa hẳn', true))) return;
      try { store.purgeDiaryEntry(t.id); paintTrash(root, app); toast('Đã xóa hẳn'); } catch (e) { toast(e.message || 'Không xóa được.'); }
    }
  });
}
