// Điểm vào của phần Kế hoạch: khởi tạo kho dữ liệu trong máy, điều hướng giữa các tab và màn hình chi tiết, đồng bộ nền.
import { createStore } from './store.js';
import { idbAdapter, memoryAdapter, requestPersist } from './db.js';
import { today, esc } from './util.js';
import { parse } from './router.js';
import * as sync from './sync.js';
import { createSheet, toast, confirmBox, alertBox, $ } from './ui/dom.js';
import * as todayV from './ui/today.js';
import * as weekV from './ui/week.js';
import * as cycleV from './ui/cycle.js';
import * as lifeV from './ui/life.js';
import * as diaryV from './ui/diary.js';
import * as detail from './ui/detail.js';
import * as settingsV from './ui/settings.js';
import * as rem from './reminders.js';

const VIEWS = { hom: todayV, tuan: weekV, w12: cycleV, life: lifeV, dk: diaryV };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } };

let adapter;
try { adapter = typeof indexedDB !== 'undefined' ? idbAdapter() : memoryAdapter(); } catch (e) { adapter = memoryAdapter(); }
const store = createStore(adapter);
const bound = new Set();
let ready = false, pendingTab = null, curTab = 'hom', pushTimer = null, pushing = 0;

const app = {
  store, state: { date: null, cycleId: null, week: null, cycleId2: null, diaryDate: null, diaryQ: '', diaryShown: 40 },
  sheet: null,
  todayYmd: () => today(),
  settings: () => store.settings(),
  toast, confirm: confirmBox,
  conn: () => lsGet('ql.conn', null),
  setConn(c) { lsSet('ql.conn', c); updatePill(); },
  autoSync: () => lsGet('ql.auto', true),
  setAutoSync(v) { lsSet('ql.auto', !!v); },
  showTab(t) { if (typeof window.showTab === 'function') window.showTab(t); else show(t); },
  refresh() { if (ready) renderTab(curTab); },
  openSettings() { settingsV.open(app); },
  /** Đồng bộ hai chiều. Trả về báo cáo; tự vẽ lại màn hình nếu nhận thay đổi từ Sheet. */
  async push(manual) {
    const c = app.conn(); if (!c) throw new Error('Chưa kết nối Google Sheet.');
    if (pushing && Date.now() - pushing < 150000) return null; pushing = Date.now();
    try {
      const r = await sync.syncNow(store, c, today(), undefined, undefined, { manual: !!manual });
      if (r.changedPhone > 0) app.refresh();
      const ign = r.ignoredSheets && r.ignoredSheets.length ? ', bỏ qua bảng thiếu cột: ' + r.ignoredSheets.join(', ') : '';
      if (manual) toast('Đã đồng bộ' + (r.changedPhone ? ': nhận ' + r.changedPhone + ' thay đổi từ Sheet' : '') + (r.rejected.length ? ', ' + r.rejected.length + ' dòng bị từ chối' : '') + ign);
      else if (r.changedPhone || r.rejected.length || ign) toast('Sheet: nhận ' + r.changedPhone + ' thay đổi' + (r.rejected.length ? ', ' + r.rejected.length + ' dòng bị từ chối (xem Cài đặt)' : '') + ign);
      return r;
    } finally { pushing = 0; updatePill(); }
  }
};
app.sheet = createSheet(() => { if (parse(location.hash).view === 'detail') { if (history.length > 1) history.back(); else history.replaceState(null, '', location.pathname + location.search); } });

// Liên kết trong màn hình chi tiết thay địa chỉ hiện tại (không thêm mục lịch sử), nên một lần Quay lại là về tab.
app.sheet.el.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#/"]'); if (!a) return;
  e.preventDefault(); history.replaceState(null, '', a.getAttribute('href')); applyHash();
});

function updatePill() {
  const n = $('pnet'); if (!n) return;
  const c = app.conn(), s = store.syncState();
  n.className = 'pill ' + (!c ? '' : s.dirty || s.lastError ? 'off' : 'on') + (n.classList.contains('hide') ? ' hide' : '');
  n.textContent = !c ? 'Chỉ lưu trong máy' : s.lastError ? 'Lỗi đồng bộ' : s.dirty ? 'Chưa đồng bộ' : 'Đã đồng bộ';
}
function schedulePush() {
  if (!app.conn() || !app.autoSync() || navigator.onLine === false) return;
  clearTimeout(pushTimer); pushTimer = setTimeout(() => { app.push(false).catch(() => {}); }, 15000);
}
store.on((e) => { updatePill(); if (e.type !== 'sync' && e.type !== 'load') schedulePush(); });
function pullIfStale() {
  if (!ready || !app.conn() || !app.autoSync() || navigator.onLine === false) return;
  const last = store.syncState().lastPushAt; if (last && Date.now() - new Date(last).getTime() < 180000) return;
  app.push(false).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pullIfStale(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && app.conn() && app.autoSync() && store.syncState().dirty && navigator.onLine !== false) app.push(false).catch(() => {}); });
window.addEventListener('online', schedulePush);

function renderTab(t) {
  const v = VIEWS[t], root = $('pl-' + t); if (!v || !root) return;
  if (!bound.has(t)) { v.bind(root, app); bound.add(t); }
  const y = window.scrollY; v.render(root, app); window.scrollTo(0, y);
}

function show(t) {
  if (!ready) { pendingTab = t; return; }
  if ((VIEWS[t] ? t : 'hom') !== curTab) app.state.qd = { on: false, sel: new Set() };   // đổi tab thì thoát chế độ chọn để xóa
  curTab = VIEWS[t] ? t : 'hom';
  if (!detailRoute()) history.replaceState(null, '', location.pathname + location.search);
  renderTab(curTab);
}
const detailRoute = () => parse(location.hash).view === 'detail';

function applyHash() {
  if (!ready) return;
  const r = parse(location.hash);
  if (!location.hash || location.hash === '#') { if (app.sheet.isOpen() && app.sheet.depth() <= 1) app.sheet.close(true); return; }
  if (r.view === 'detail') { detail.open(app, r.level, r.id); return; }
  app.sheet.close(true);
  if (r.view === 'today') { app.state.date = r.date; app.showTab('hom'); }
  else if (r.view === 'week') { app.state.cycleId = r.cycleId; app.state.week = r.week; app.showTab('tuan'); }
  else if (r.view === 'cycle') { app.state.cycleId2 = r.cycleId || null; app.showTab('w12'); }
  else if (r.view === 'life') app.showTab('life');
  else if (r.view === 'diary') { app.state.diaryDate = r.date; app.showTab('dk'); }
}
window.addEventListener('hashchange', applyHash);

// Nhắc việc (chỉ chạy trong app Android): hẹn lại thông báo mỗi khi dữ liệu đổi, khi mở lại app và khi đổi cài đặt.
let remTimer = null;
app.planReminders = (ms = 1500) => { if (!rem.nativeSupported()) return; clearTimeout(remTimer); remTimer = setTimeout(async () => { app.remState = await rem.syncReminders(store); }, ms); };
store.on(() => app.planReminders());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') app.planReminders(300); });

window.Plan = { show, openSettings: () => (ready ? app.openSettings() : null), app, get ready() { return ready; } };

(async function init() {
  let loadFailed = false; try { await store.load(); } catch (e) { loadFailed = true; }
  ready = true; requestPersist(); updatePill();
  const cur = window.curGroup === 'plan' ? (window.curTab || 'hom') : null;
  if (location.hash && location.hash !== '#') applyHash();
  else if (pendingTab || cur) show(pendingTab || cur);
  if (loadFailed) toast('Không mở được cơ sở dữ liệu trong máy. Dữ liệu chỉ lưu tạm trong phiên này, hãy xuất file sao lưu.', 8000);
  document.documentElement.dataset.plReady = '1';
  setTimeout(pullIfStale, 1500);
  app.planReminders(2500);
})();

// Dấu ⓘ: chạm để đọc phần giải thích (bắt ở giai đoạn capture để không kích hoạt dòng bên dưới).
document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) return; e.preventDefault(); e.stopPropagation(); alertBox(t.dataset.tip, ''); }, true);
