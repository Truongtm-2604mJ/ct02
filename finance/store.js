// Kho dữ liệu Chi tiêu: giữ mọi bản ghi trong bộ nhớ, ghi xuống IndexedDB ngay khi đổi (giống kho Kế hoạch).
// Bản ghi:
//  entries  { id, date, cat, amount (nghìn, âm = chi), note, acct, src, at (lúc ghi) }   chuyển khoản = 2 dòng mã X#a, X#b
//  periods  { id 'YYYY-MM', start, weeks, open {1..5: số|null}, alloc {1..5: số|null}, note, auto }
//  accounts { id 'VTM'|'VCB', base, since }
//  funds    { id, name, note }      fundRows { id, fundId, date, note, amount (+ vào, − ra), at }
import { STORES, ALL_CATS, ACCOUNTS, TRANSFER, INCOME, defAcct, FORMAT, NOTE_MAX, fail } from './schema.js';
import { isYmd } from './dates.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const ID_OK = /^[A-Za-z0-9_#-]{2,80}$/;
const JK = [1, 2, 3, 4, 5];
let counter = 0;
export function uid(prefix) { counter = (counter + 1) % 1e6; return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + counter.toString(36); }
const numOrNull = (v) => (v === '' || v == null || !Number.isFinite(+v) ? null : Math.round(+v * 1000) / 1000);
const jarObj = (o) => { const r = {}; JK.forEach((k) => { r[k] = numOrNull(o && o[k]); }); return r; };
const byKeys = (...ks) => (a, b) => { for (const k of ks) { const x = a[k] == null ? '' : a[k], y = b[k] == null ? '' : b[k]; if (x < y) return -1; if (x > y) return 1; } return 0; };

export function createStore(adapter, opts = {}) {
  const nowIso = opts.now || (() => new Date().toISOString());
  const T = {}; STORES.forEach((s) => { T[s] = new Map(); });
  const listeners = new Set();
  let pending = Promise.resolve(), lastError = null, seq = 0, gen = 0;

  function persist(store, rec) { pending = pending.then(() => adapter.put(store, rec)).catch((e) => { lastError = e; }); }
  function unpersist(store, id) { pending = pending.then(() => adapter.del(store, id)).catch((e) => { lastError = e; }); }
  function emit(type) { listeners.forEach((fn) => { try { fn({ type }); } catch (e) { /* người nghe lỗi không làm hỏng dữ liệu */ } }); }
  function markDirty() {
    seq++;
    const s = T.meta.get('sync') || { id: 'sync', dirty: false };
    if (!s.dirty) { s.dirty = true; s.dirtyAt = nowIso(); T.meta.set('sync', s); persist('meta', s); }
  }
  function put(store, rec, quiet) {
    rec.updatedAt = nowIso(); if (!rec.createdAt) rec.createdAt = rec.updatedAt;
    T[store].set(rec.id, rec); persist(store, rec);
    if (store !== 'meta') markDirty();
    if (!quiet) emit(store);
    return clone(rec);
  }
  function del(store, id) { if (!T[store].has(id)) return false; T[store].delete(id); unpersist(store, id); if (store !== 'meta') markDirty(); return true; }
  const all = (store) => [...T[store].values()];
  const mk = (prefix, given, store) => (typeof given === 'string' && ID_OK.test(given) && !T[store].has(given) ? given : uid(prefix));

  async function load() {
    for (const s of STORES) { T[s].clear(); (await adapter.all(s)).forEach((r) => T[s].set(r.id, r)); }
    emit('load');
  }

  const S = {
    adapterKind: adapter.kind, load, flush: () => pending, lastError: () => lastError,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    syncState() { return clone(T.meta.get('sync') || { id: 'sync', dirty: false }); },
    counts() { const c = {}; STORES.filter((s) => s !== 'meta').forEach((s) => { c[s] = T[s].size; }); return c; },
    isEmpty() { return STORES.filter((s) => s !== 'meta').every((s) => T[s].size === 0); },

    // ---------- khoản thu chi ----------
    entries() { return all('entries').sort(byKeys('date', 'at', 'id')).map(clone); },
    entry(id) { const e = T.entries.get(id); return e ? clone(e) : null; },
    /** Thêm hoặc sửa một khoản. e = {id?, date, cat, amount (có dấu), note, acct, src, at}. */
    saveEntry(e, givenId) {
      const old = (e.id || givenId) ? T.entries.get(e.id || givenId) : null;
      const date = str(e.date, 10); if (!isYmd(date)) fail('bad_date', 'Ngày phải có dạng YYYY-MM-DD');
      const cat = str(e.cat, 40); if (!ALL_CATS.includes(cat)) fail('bad_cat', 'Mục "' + cat + '" không có trong danh sách (' + ALL_CATS.join(', ') + ')');
      const amount = Number(e.amount); if (!Number.isFinite(amount) || amount === 0) fail('bad_amount', 'Số tiền phải là số khác 0 (nghìn đồng, chi ghi số âm)');
      let acct = str(e.acct, 10).toUpperCase(); if (!acct) acct = old && old.acct ? old.acct : defAcct(cat);
      if (!ACCOUNTS.includes(acct)) fail('bad_acct', 'Tài khoản phải là ' + ACCOUNTS.join(' hoặc '));
      const rec = Object.assign({ src: 'app' }, old || {}, {
        id: old ? old.id : mk('k', e.id || givenId, 'entries'), date, cat, amount: Math.round(amount * 1000) / 1000,
        note: str(e.note, NOTE_MAX), acct, src: e.src != null ? str(e.src, 60) : (old ? old.src : 'app'),
        at: e.at || (old && old.at) || nowIso()
      });
      return put('entries', rec);
    },
    removeEntry(id) {
      const e = T.entries.get(id); if (!e) fail('not_found', 'Không thấy khoản này.');
      const ids = [id];
      if (e.cat === TRANSFER && /#[ab]$/.test(id)) { const b = id.slice(0, -2); ids.push(b + '#a', b + '#b'); }
      let n = 0; [...new Set(ids)].forEach((x) => { if (del('entries', x)) n++; });
      emit('entries'); return n;
    },
    /** Chuyển khoản giữa hai tài khoản: 2 dòng cùng mã gốc (#a trừ, #b cộng). Không tính vào chi tiêu. */
    saveTransfer(t) {
      const amt = Math.abs(Number(t.amount)); if (!Number.isFinite(amt) || amt <= 0) fail('bad_amount', 'Số tiền không hợp lệ');
      const from = str(t.from, 10).toUpperCase(), to = str(t.to, 10).toUpperCase();
      if (!ACCOUNTS.includes(from) || !ACCOUNTS.includes(to) || from === to) fail('bad_acct', 'Chọn 2 tài khoản khác nhau');
      const base = typeof t.id === 'string' && /^[A-Za-z0-9_-]{2,70}$/.test(t.id) ? t.id : uid('ck');
      if (T.entries.has(base + '#a')) return { duplicate: true };
      const at = t.at || nowIso();
      S.saveEntry({ id: base + '#a', date: t.date, cat: TRANSFER, amount: -amt, note: t.note || (from + ' → ' + to), acct: from, src: t.src || 'app', at });
      S.saveEntry({ id: base + '#b', date: t.date, cat: TRANSFER, amount: amt, note: t.note || (from + ' → ' + to), acct: to, src: t.src || 'app', at });
      return { duplicate: false, id: base };
    },

    // ---------- kỳ và lọ ----------
    periods() { return all('periods').sort(byKeys('start')).map(clone); },
    period(id) { const p = T.periods.get(id); return p ? clone(p) : null; },
    /** p = {id 'YYYY-MM', start, weeks, open, alloc, note, auto}. Trường không có thì giữ như cũ. */
    savePeriod(p) {
      const id = str(p.id, 7); if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(id)) fail('bad_period', 'Mã kỳ phải có dạng YYYY-MM');
      const old = T.periods.get(id);
      const start = p.start !== undefined ? str(p.start, 10) : old && old.start; if (!isYmd(start)) fail('bad_date', 'Ngày bắt đầu kỳ phải có dạng YYYY-MM-DD');
      const clash = all('periods').find((x) => x.id !== id && x.start === start); if (clash) fail('dup_start', 'Kỳ ' + clash.id + ' đã bắt đầu từ ngày ' + start);
      let weeks = p.weeks !== undefined ? p.weeks : old ? old.weeks : null;
      weeks = weeks === '' || weeks == null ? null : Number(weeks);
      if (weeks != null && !(Number.isInteger(weeks) && weeks >= 1 && weeks <= 6)) fail('bad_weeks', 'Số tuần phải từ 1 đến 6');
      const rec = Object.assign({ open: jarObj(), alloc: jarObj(), note: '', auto: false }, old || {}, {
        id, start, weeks,
        open: p.open !== undefined ? jarObj(Object.assign({}, old ? old.open : {}, p.open)) : (old ? old.open : jarObj()),
        alloc: p.alloc !== undefined ? jarObj(Object.assign({}, old ? old.alloc : {}, p.alloc)) : (old ? old.alloc : jarObj()),
        note: p.note !== undefined ? str(p.note, NOTE_MAX) : (old ? old.note : ''),
        auto: p.auto !== undefined ? !!p.auto : false
      });
      return put('periods', rec);
    },
    removePeriod(id) { if (!del('periods', id)) fail('not_found', 'Không thấy kỳ ' + id); emit('periods'); },

    // ---------- tài khoản ----------
    accounts() { return ACCOUNTS.map((a) => clone(T.accounts.get(a) || { id: a, base: null, since: null })); },
    account(id) { const a = T.accounts.get(id); return a ? clone(a) : null; },
    setAccount(id, base, since) {
      if (!ACCOUNTS.includes(id)) fail('bad_acct', 'Tài khoản phải là ' + ACCOUNTS.join(' hoặc '));
      const b = base === '' || base == null ? null : Number(base); if (b != null && !Number.isFinite(b)) fail('bad_amount', id + ': số không hợp lệ');
      return put('accounts', { id, base: b, since: b == null ? null : (since || nowIso()) });
    },

    // ---------- quỹ ----------
    funds() { return all('funds').sort(byKeys('name')).map(clone); },
    fund(id) { const f = T.funds.get(id); return f ? clone(f) : null; },
    fundByName(name) { const n = str(name, 60).toLowerCase(); const f = all('funds').find((x) => x.name.toLowerCase() === n); return f ? clone(f) : null; },
    saveFund(f) {
      const name = str(f.name, 40).replace(/\s+/g, ' '); if (!name) fail('bad_name', 'Nhập tên quỹ');
      const old = f.id ? T.funds.get(f.id) : null;
      const dup = all('funds').find((x) => x.name.toLowerCase() === name.toLowerCase() && (!old || x.id !== old.id)); if (dup) fail('dup', 'Đã có quỹ tên "' + name + '"');
      return put('funds', Object.assign({}, old || {}, { id: old ? old.id : mk('q', f.id, 'funds'), name, note: f.note !== undefined ? str(f.note, NOTE_MAX) : (old ? old.note : '') }));
    },
    removeFund(id) {
      if (!T.funds.has(id)) fail('not_found', 'Không thấy quỹ.');
      all('fundRows').filter((r) => r.fundId === id).forEach((r) => del('fundRows', r.id)); del('funds', id); emit('funds');
    },
    fundRows(fundId) { return all('fundRows').filter((r) => !fundId || r.fundId === fundId).sort(byKeys('date', 'at', 'id')).map(clone); },
    fundRow(id) { const r = T.fundRows.get(id); return r ? clone(r) : null; },
    saveFundRow(r) {
      const old = r.id ? T.fundRows.get(r.id) : null;
      const fundId = r.fundId !== undefined ? r.fundId : old && old.fundId; if (!T.funds.has(fundId)) fail('not_found', 'Không thấy quỹ.');
      const date = str(r.date, 10); if (!isYmd(date)) fail('bad_date', 'Ngày phải có dạng YYYY-MM-DD');
      const amount = Number(r.amount); if (!Number.isFinite(amount) || amount === 0) fail('bad_amount', 'Số tiền phải là số khác 0 (vào quỹ là số dương, ra là số âm)');
      return put('fundRows', Object.assign({}, old || {}, { id: old ? old.id : mk('qg', r.id, 'fundRows'), fundId, date, note: str(r.note, NOTE_MAX), amount: Math.round(amount * 1000) / 1000, at: r.at || (old && old.at) || nowIso() }));
    },
    removeFundRow(id) { if (!del('fundRows', id)) fail('not_found', 'Không thấy giao dịch này.'); emit('fundRows'); },

    // ---------- chung ----------
    remove(kind, id) {
      if (kind === 'entry') return S.removeEntry(id);
      if (kind === 'period') return S.removePeriod(id);
      if (kind === 'fund') return S.removeFund(id);
      if (kind === 'fundRow') return S.removeFundRow(id);
      return fail('bad_kind', 'Loại dữ liệu không đúng.');
    },
    getMeta(k) { const r = T.meta.get(k); return r ? clone(r) : null; },
    setMeta(k, v) { const rec = Object.assign({}, v, { id: k }); T.meta.set(k, rec); persist('meta', rec); return clone(rec); },

    exportAll() {
      const tables = {}; STORES.filter((s) => s !== 'meta').forEach((s) => { tables[s] = all(s).map(clone); });
      return { format: FORMAT, exportedAt: nowIso(), tables };
    },
    async importAll(obj, opts) {
      if (!obj || obj.format !== FORMAT || !obj.tables) fail('bad_backup', 'File không phải bản sao lưu Chi tiêu của app Quản lý.');
      for (const s of STORES) if (obj.tables[s] != null && !Array.isArray(obj.tables[s])) fail('bad_backup', 'File sao lưu bị hỏng ở bảng ' + s + '.');
      gen++;   // báo cho lần đồng bộ đang chạy biết dữ liệu đã bị thay
      await pending;
      // Bỏ bản an toàn và mốc cũ (không có mốc = lần đầu của máy, Sheet thắng); opts.base đặt lại đúng mốc đi kèm dữ liệu.
      await adapter.clear(); STORES.forEach((s) => T[s].clear());
      if (opts && opts.base && typeof opts.base === 'object') { const b = Object.assign({}, opts.base, { id: 'base' }); T.meta.set('base', b); await adapter.put('meta', b); }
      for (const s of STORES) if (s !== 'meta') for (const r of obj.tables[s] || []) { if (!r || !r.id) continue; T[s].set(r.id, clone(r)); await adapter.put(s, r); }
      const sy = { id: 'sync', dirty: true, dirtyAt: nowIso() }; T.meta.set('sync', sy); await adapter.put('meta', sy);
      emit('import'); return S.counts();
    },
    seq: () => seq,
    gen: () => gen,
    markSynced(at, seqAt) { const s = Object.assign(T.meta.get('sync') || { id: 'sync' }, { dirty: seqAt !== undefined && seqAt !== seq, lastPushAt: at || nowIso(), lastError: '' }); T.meta.set('sync', s); persist('meta', s); emit('sync'); },
    markSyncError(msg) { const s = Object.assign(T.meta.get('sync') || { id: 'sync', dirty: true }, { lastError: String(msg || '') }); T.meta.set('sync', s); persist('meta', s); emit('sync'); },
    getBase() { const b = T.meta.get('base'); return b ? clone(b) : null; },
    setBase(obj) { const rec = Object.assign({}, obj, { id: 'base' }); T.meta.set('base', rec); persist('meta', rec); },
    getPullCache() { return T.meta.get('pullcache') || null; },
    setPullCache(digest, tables) { const rec = { id: 'pullcache', digest, tables }; T.meta.set('pullcache', rec); persist('meta', rec); },
    clearPullCache() { if (T.meta.has('pullcache')) { T.meta.delete('pullcache'); unpersist('meta', 'pullcache'); } },
    getSafety() { const b = T.meta.get('safety'); return b ? clone(b) : null; },
    setSafety(data, base) { const rec = { id: 'safety', at: nowIso(), data, base: base || null }; T.meta.set('safety', rec); persist('meta', rec); },
    setSyncField(patch) { const s = Object.assign(T.meta.get('sync') || { id: 'sync', dirty: false }, patch || {}); T.meta.set('sync', s); persist('meta', s); emit('sync'); return clone(s); }
  };
  S.INCOME = INCOME; S.TRANSFER = TRANSFER;
  return S;
}
