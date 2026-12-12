// Đồng bộ hai chiều Chi tiêu <-> Google Sheet. Dùng chung phần gộp của Kế hoạch (plan/mirror.js), chỉ khác các bảng.
// Các bảng sửa được: Nhật ký, Chia lọ, Tài khoản, Quỹ, Giao dịch quỹ. Trang "Kỳ" chỉ để xem, app ghi đè mỗi lần đồng bộ.
import { merge as planMerge, norm } from '../plan/mirror.js';
import { ALL_CATS, ACCOUNTS, JARS, defAcct } from './schema.js';
import { isYmd, monthForStart, monthKey, monday5, dayNum } from './dates.js';
import { ledger, periodList } from './engine.js';

const bad = (msg) => { throw new Error(msg); };
const pad = (n) => (n < 10 ? '0' : '') + n;
function dateOf(v, label) {
  const t = norm(v), d = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  const out = d ? d[3] + '-' + pad(+d[2]) + '-' + pad(+d[1]) : t.slice(0, 10);
  if (!isYmd(out)) bad(label + ' phải là ngày (dd/mm/yyyy)'); return out;
}
const numOf = (v, label, allowBlank) => {
  const t = norm(v).replace(/\s/g, '').replace(',', '.'); if (t === '') return allowBlank ? null : bad('Thiếu ' + label);
  const x = Number(t); if (!Number.isFinite(x)) bad(label + ' phải là số'); return Math.round(x * 1000) / 1000;
};
const cellNum = (x) => (x == null ? '' : x);
/** Giờ ghi: chấp nhận ISO hoặc "yyyy-MM-dd HH:mm" (giờ máy). Trống thì không có. */
function tsOf(v) {
  const t = norm(v); if (!t) return '';
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(t);
  const ms = m ? new Date(+m[1].slice(0, 4), +m[1].slice(5, 7) - 1, +m[1].slice(8, 10), +m[2], +m[3], +(m[4] || 0)).getTime() : Date.parse(t);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : '';
}
function catOf(v) {
  const t = norm(v), k = ALL_CATS.find((c) => c.toLowerCase() === t.toLowerCase());
  return k || bad('Mục "' + t + '" không có trong danh sách (' + ALL_CATS.join(', ') + ')');
}
function acctOf(v, cat) { const t = norm(v).toUpperCase(); if (!t) return defAcct(cat); if (!ACCOUNTS.includes(t)) bad('Tài khoản phải là ' + ACCOUNTS.join(' hoặc ')); return t; }
const J = [1, 2, 3, 4, 5];
const SD = J.map((k) => 'Sd đầu Lọ ' + k), PB = J.map((k) => 'Phân bổ Lọ ' + k);

export const TABLES = [
  {
    key: 'periods', sheet: 'Chia lọ',
    cols: [{ h: 'Bắt đầu' }, { h: 'Số tuần' }].concat(SD.map((h) => ({ h })), PB.map((h) => ({ h })), [{ h: 'Ghi chú' }]),
    list: (st) => st.periods(), get: (st, id) => st.period(id),
    cells: (p) => [p.start, p.weeks == null ? '' : p.weeks].concat(J.map((k) => cellNum(p.open[k])), J.map((k) => cellNum(p.alloc[k])), [p.note || (p.auto ? '(app tự tạo)' : '')]),
    idFromRow: (o) => {
      const m = norm(o['Mã']); if (/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) return m;
      if (m) bad('Mã kỳ phải có dạng YYYY-MM'); return '';
    },
    idFromFields: (f) => { const mm = monthForStart(f.start); return monthKey(mm.year, mm.month); },
    parse: (r) => {
      const open = {}, alloc = {}; J.forEach((k, i) => { open[k] = numOf(r[SD[i]], SD[i], true); alloc[k] = numOf(r[PB[i]], PB[i], true); });
      const w = numOf(r['Số tuần'], 'Số tuần', true); if (w != null && !(Number.isInteger(w) && w >= 1 && w <= 6)) bad('Số tuần phải từ 1 đến 6');
      const note = norm(r['Ghi chú']);
      return { start: dateOf(r['Bắt đầu'], 'Bắt đầu'), weeks: w, open, alloc, note: note === '(app tự tạo)' ? '' : note, auto: false };
    },
    save: (st, f, id) => st.savePeriod(Object.assign({}, f, { id: id || TABLES[0].idFromFields(f) })),
    remove: (st, id) => st.removePeriod(id)
  },
  {
    key: 'accounts', sheet: 'Tài khoản', fixed: true,
    cols: [{ h: 'Số dư gốc' }, { h: 'Đặt lúc' }],
    list: (st) => st.accounts(), get: (st, id) => (ACCOUNTS.includes(id) ? st.accounts().find((a) => a.id === id) : null),
    cells: (a) => [cellNum(a.base), a.since || ''],
    parse: (r, st, base, old) => {
      const b = numOf(r['Số dư gốc'], 'Số dư gốc', true), given = tsOf(r['Đặt lúc']);
      const since = b == null ? null : (given && (!old || given !== old.since) ? given : (old && old.base === b && old.since) || new Date().toISOString());
      return { base: b, since };
    },
    check: (st, f, old) => { if (!old) bad('Chỉ có hai tài khoản: ' + ACCOUNTS.join(', ')); },
    save: (st, f, id) => st.setAccount(id, f.base, f.since),
    remove: (st, id) => st.setAccount(id, null)
  },
  {
    key: 'funds', sheet: 'Quỹ',
    cols: [{ h: 'Tên quỹ' }, { h: 'Ghi chú' }],
    list: (st) => st.funds(), get: (st, id) => st.fund(id),
    cells: (f) => [f.name, f.note || ''],
    parse: (r) => ({ name: norm(r['Tên quỹ']) || bad('Thiếu tên quỹ'), note: norm(r['Ghi chú']) }),
    save: (st, f, id) => st.saveFund(Object.assign({}, f, { id })),
    remove: (st, id) => st.removeFund(id)
  },
  {
    key: 'fundRows', sheet: 'Giao dịch quỹ',
    cols: [{ h: 'Quỹ' }, { h: 'Ngày' }, { h: 'Ghi chú' }, { h: 'Số tiền (+ vào, − ra)' }, { h: 'Ghi lúc' }],
    list: (st) => st.fundRows(), get: (st, id) => st.fundRow(id),
    cells: (r, st) => { const f = st.fund(r.fundId); return [f ? f.name : '', r.date, r.note || '', r.amount, r.at || '']; },
    parse: (r, st, base, old) => {
      const f = st.fundByName(r['Quỹ']); if (!f) bad('Không tìm thấy quỹ "' + norm(r['Quỹ']) + '" (thêm ở trang Quỹ trước)');
      return { fundId: f.id, date: dateOf(r['Ngày'], 'Ngày'), note: norm(r['Ghi chú']), amount: numOf(r['Số tiền (+ vào, − ra)'], 'Số tiền'), at: tsOf(r['Ghi lúc']) || (old && old.at) || '' };
    },
    save: (st, f, id) => st.saveFundRow(Object.assign({}, f, { id })),
    remove: (st, id) => st.removeFundRow(id)
  },
  {
    // Cột B..F giữ đúng vị trí: các công thức ở trang Tổng quan, Chi tiết tháng đọc Ngày (B), Mục (C), Số tiền (D), Ghi chú (E), cột F.
    key: 'entries', sheet: 'Nhật ký',
    cols: [{ h: 'Ngày' }, { h: 'Mục' }, { h: 'Số tiền (nghìn, âm = chi)' }, { h: 'Ghi chú' }, { h: 'Tài khoản' }, { h: 'Nguồn', ro: true }, { h: 'Ghi lúc' }],
    list: (st) => st.entries(), get: (st, id) => st.entry(id),
    cells: (e) => [e.date, e.cat, e.amount, e.note || '', e.acct, e.src === 'app' ? 'App' : e.src || '', e.at || ''],
    parse: (r, st, base, old) => {
      const cat = catOf(r['Mục']);
      return { date: dateOf(r['Ngày'], 'Ngày'), cat, amount: numOf(r['Số tiền (nghìn, âm = chi)'], 'Số tiền'), note: norm(r['Ghi chú']), acct: acctOf(r['Tài khoản'], cat), at: tsOf(r['Ghi lúc']) || (old && old.at) || '', src: old ? old.src : (norm(r['Nguồn']) || 'Sheet') };
    },
    save: (st, f, id) => st.saveEntry(Object.assign({}, f, { id }), id),
    remove: (st, id) => st.removeEntry(id)
  }
];
export const EDIT_SHEETS = TABLES.map((t) => t.sheet);
const sortFor = (T, recs) => recs;   // kho đã trả về đúng thứ tự (ngày, giờ ghi)
export const merge = (store, pulled, base, nowIso) => planMerge(store, pulled, base, nowIso, { tables: TABLES, labels: {}, listers: {}, sortFor });

/** Trang "Kỳ" (chỉ xem): một dòng mỗi kỳ, đúng các cột A..AA mà trang Tổng quan và Chi tiết tháng đọc. */
export function buildKy(store) {
  const L = ledger(store); let cumT = 0, cumC = 0, cumDH = 0;
  return L.map((r) => {
    const p = r.p; cumT += r.thu; cumC += r.chi; cumDH += r.alloc[4];
    const r2 = (x) => Math.round(x * 100) / 100;
    return [p.id, p.year, p.month, monday5(p.year, p.month), p.start, p.end, p.weeks, r.thu, r.chi, r.alloc[4], r.thu > 0 ? r2(r.alloc[4] / r.thu * 100) / 100 : '', r.chi > 0 ? r2(r.chi / r.days) : 0]
      .concat(J.map((k) => r.open[k]), J.map((k) => r.alloc[k]), [r2(r.thu - r.chi), r2(cumT), r2(cumC), r.close[4], r2(cumDH)]);
  });
}
export { JARS, periodList, dayNum };
