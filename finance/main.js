// Khởi động Chi tiêu bản lưu trong máy. Trang chính (index.html) gọi window.ChiLocal.
// Chế độ: localStorage 'ct.mode' = 'local' (dữ liệu trong máy + đồng bộ Sheet mới); không có = cách cũ (gửi thẳng script cũ).
import { createStore } from './store.js';
import { idbAdapter } from './db.js';
import { createEngine } from './engine.js';
import * as sync from './sync.js';
import { requestPersist } from '../plan/db.js';

const LS = { mode: 'ct.mode', conn: 'ct.chi.conn', oldConn: 'ct.conn.old', last: 'ct.chi.lastPull' };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } };
const today = () => new Date().toLocaleDateString('en-CA');
const MUT = new Set(['add', 'transfer', 'void', 'accountSet', 'allocate', 'create', 'fundCreate', 'fundAdd', 'fundVoid']);
const CACHES = ['ct.bal', 'ct.ov', 'ct.tk', 'ct.srv', 'ct.funds', 'ct.frows', 'ct.acc'];

let store = null, engine = null, timer = null, running = null, lastErr = '';
async function ensure() {
  if (store) return;
  store = createStore(idbAdapter()); await store.load(); engine = createEngine(store, { today });
  store.on(() => notify());
  requestPersist();
}
function notify() { try { if (typeof window.renderNet === 'function') window.renderNet(); } catch (e) { /* bỏ qua */ } }

const ChiLocal = {
  active: () => localStorage.getItem(LS.mode) === 'local',
  conn: () => lsGet(LS.conn, null),
  store: () => store,
  async call(action, payload) {
    await ensure();
    const r = await engine.call(action, payload);
    if (MUT.has(action) && r && r.ok && !r.duplicate) ChiLocal.schedule();
    return r;
  },
  state() {
    const s = store ? store.syncState() : {};
    return { ready: !!store, conn: !!ChiLocal.conn(), syncing: !!running, dirty: !!s.dirty, lastPushAt: s.lastPushAt || '', error: lastErr || s.lastError || '', report: s.lastReport || null };
  },
  /** Đồng bộ hai chiều với Sheet Chi tiêu mới. manual = người dùng bấm (luôn gửi bản sao lưu). */
  async syncNow(manual) {
    await ensure();
    const c = ChiLocal.conn(); if (!c) throw new Error('Chưa kết nối Sheet Chi tiêu mới.');
    if (running) return running;
    running = (async () => {
      notify();
      try { const r = await sync.syncNow(store, c, today(), undefined, undefined, { manual: !!manual }); lastErr = ''; lsSet(LS.last, Date.now()); CACHES.forEach((k) => localStorage.removeItem(k)); return r; }
      catch (e) { lastErr = e.message; throw e; }
      finally { running = null; notify(); if (typeof window.chiAfterSync === 'function') try { window.chiAfterSync(); } catch (e) { /* bỏ qua */ } }
    })();
    return running;
  },
  schedule(ms) {
    if (!ChiLocal.conn()) return;
    clearTimeout(timer);
    timer = setTimeout(() => { if (navigator.onLine === false) return; ChiLocal.syncNow(false).catch(() => {}); }, ms == null ? 4000 : ms);
  },
  /** Kiểm tra mã: phải là script Chi tiêu mới (Finance.gs), không phải script Kế hoạch hay script chi tiêu cũ. */
  async check(code) {
    const c = sync.parseConnection(code); if (!c) throw new Error('Mã không đúng. Mã có dạng https://script.google.com/.../exec#khóa');
    const r = await sync.ping(c);
    if (!/-chi$/.test(String(r.version || ''))) throw new Error('Mã này không phải của Sheet Chi tiêu mới (script trả về phiên bản "' + (r.version || '?') + '").');
    return c;
  },
  async setConn(code) { const c = await ChiLocal.check(code); lsSet(LS.conn, c); return c; },
  /** Chuyển sang dữ liệu mới: lưu mã, kéo toàn bộ dữ liệu từ Sheet về máy, rồi bật chế độ mới. */
  async switchOn(code) {
    const c = await ChiLocal.check(code);
    await ensure(); lsSet(LS.conn, c);
    const r = await ChiLocal.syncNow(true);
    const old = localStorage.getItem('ct.conn');
    if (old && !localStorage.getItem(LS.oldConn)) localStorage.setItem(LS.oldConn, old);
    if (!old) localStorage.setItem('ct.conn', JSON.stringify({ url: 'local', key: 'local' }));   // hàng chờ cũ cần "có kết nối" để chạy; trong chế độ mới nó ghi vào máy
    localStorage.setItem(LS.mode, 'local');
    CACHES.forEach((k) => localStorage.removeItem(k));
    return { report: r, counts: store.counts() };
  },
  /** Quay về cách cũ (gửi thẳng script cũ). Dữ liệu trong máy vẫn giữ. */
  switchOff() {
    const old = localStorage.getItem(LS.oldConn);
    if (old) localStorage.setItem('ct.conn', old); else if (/"url":"local"/.test(localStorage.getItem('ct.conn') || '')) localStorage.removeItem('ct.conn');
    localStorage.removeItem(LS.mode); CACHES.forEach((k) => localStorage.removeItem(k));
  },
  async exportJson() { await ensure(); return JSON.stringify(store.exportAll()); }
};
window.ChiLocal = ChiLocal;

(async () => {
  if (ChiLocal.active()) {
    await ensure();
    if (typeof window.__chiResolve === 'function') window.__chiResolve();
    // mở app: lấy thay đổi từ Sheet nếu lần trước đã lâu (10 phút)
    if (ChiLocal.conn() && Date.now() - lsGet(LS.last, 0) > 600000) ChiLocal.schedule(1500);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ChiLocal.conn() && Date.now() - lsGet(LS.last, 0) > 600000) ChiLocal.schedule(500); });
    window.addEventListener('online', () => { if (store && store.syncState().dirty) ChiLocal.schedule(1000); });
  }
  notify();
})();
