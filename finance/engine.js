// Bộ xử lý Chi tiêu chạy trong máy. Nhận đúng các "hành động" mà app trước đây gửi cho script Google (add, balances, detail…)
// và trả kết quả cùng dạng, nhưng tính từ dữ liệu trong máy. Nhờ vậy giao diện cũ dùng tiếp, chạy được cả khi mất mạng.
import { CATS, INCOME, TRANSFER, ACCOUNTS, JARS, JARMAP, defAcct } from './schema.js';
import { isYmd, dayNum, fromDay, addDays, dow, monday5, monthKey, nextMonth, monthForStart, fmtDM } from './dates.js';

export const OV_CATS = ['Ăn sáng', 'Ăn trưa', 'Ăn tối', 'Nhà', 'Nước', 'Cầu lông', 'TD', 'GD', 'Linh tinh'];
const JK = [1, 2, 3, 4, 5];
const r3 = (x) => Math.round(x * 1000) / 1000;
const todayLocal = () => new Date().toLocaleDateString('en-CA');

// ---------- kỳ ----------
/** Số tuần gợi ý cho kỳ bắt đầu ngày start: tới Thứ Hai gần ngày 5 của tháng sau (4 hoặc 5). */
export function autoWeeks(start) {
  const m = monthForStart(start), [ny, nm] = nextMonth(m.year, m.month);
  return Math.min(5, Math.max(4, Math.round((dayNum(monday5(ny, nm)) - dayNum(start)) / 7)));
}
/** Danh sách kỳ đã sắp xếp, kèm ngày kết thúc: tới ngày trước kỳ sau, hoặc theo số tuần với kỳ cuối. */
export function periodList(store) {
  const ps = store.periods();
  return ps.map((p, i) => {
    const next = ps[i + 1], weeks = p.weeks || autoWeeks(p.start);
    const end = next ? addDays(next.start, -1) : addDays(p.start, 7 * weeks - 1);
    return Object.assign({}, p, { end, weeks: next ? Math.max(1, Math.round((dayNum(next.start) - dayNum(p.start)) / 7)) : weeks, year: +p.id.slice(0, 4), month: +p.id.slice(5, 7) });
  });
}
/** Tạo sẵn các kỳ còn thiếu tới hôm nay (đánh dấu tự tạo). Trả số kỳ đã tạo. */
export function ensurePeriods(store, today) {
  let made = 0, list = periodList(store);
  if (!list.length) {
    const y = +today.slice(0, 4), m = +today.slice(5, 7); let start = monday5(y, m);
    if (dayNum(today) < dayNum(start)) { const pm = m === 1 ? [y - 1, 12] : [y, m - 1]; start = monday5(pm[0], pm[1]); }
    const mm = monthForStart(start); store.savePeriod({ id: monthKey(mm.year, mm.month), start, weeks: autoWeeks(start), auto: true }); made++;
    list = periodList(store);
  }
  for (let guard = 0; guard < 60; guard++) {
    const last = list[list.length - 1]; if (last.end >= today) break;
    const start = addDays(last.end, 1), mm = monthForStart(start); let id = monthKey(mm.year, mm.month);
    if (list.some((p) => p.id === id)) { const [ny, nm] = nextMonth(last.year, last.month); id = monthKey(ny, nm); }
    store.savePeriod({ id, start, weeks: autoWeeks(start), auto: true }); made++;
    list = periodList(store);
  }
  return made;
}
const inRange = (e, p) => e.date >= p.start && e.date <= p.end;

/** Bảng các kỳ: thu, chi theo mục, số dư từng lọ (đầu kỳ + phân bổ − đã chi). Hàm thuần trên dữ liệu kho. */
export function ledger(store) {
  const periods = periodList(store), entries = store.entries(), out = [];
  let prevClose = null;
  for (const p of periods) {
    const mk = p.id, inc = entries.filter((e) => e.cat === INCOME && e.date.slice(0, 7) === mk);
    const thu = r3(inc.reduce((s, e) => s + e.amount, 0));
    const spentCat = {}; OV_CATS.forEach((c) => { spentCat[c] = 0; });
    const items = {}; OV_CATS.forEach((c) => { items[c] = []; });
    for (const e of entries) {
      if (!inRange(e, p) || !(e.cat in JARMAP)) continue;
      spentCat[e.cat] = r3(spentCat[e.cat] - e.amount); items[e.cat].push(e);
    }
    const spent = {}; JK.forEach((k) => { spent[k] = 0; });
    Object.keys(spentCat).forEach((c) => { spent[JARMAP[c]] = r3(spent[JARMAP[c]] + spentCat[c]); });
    const open = {}, alloc = {}, close = {};
    JK.forEach((k) => { open[k] = p.open && p.open[k] != null ? p.open[k] : prevClose ? prevClose[k] : 0; });
    [1, 2, 3, 4].forEach((k) => { alloc[k] = p.alloc && p.alloc[k] != null ? p.alloc[k] : 0; });
    const anySet = [1, 2, 3, 4].some((k) => p.alloc && p.alloc[k] != null);
    alloc[5] = p.alloc && p.alloc[5] != null ? p.alloc[5] : anySet && thu ? r3(thu - alloc[1] - alloc[2] - alloc[3] - alloc[4]) : 0;
    JK.forEach((k) => { close[k] = r3(open[k] + alloc[k] - spent[k]); });
    const chi = r3(OV_CATS.reduce((s, c) => s + spentCat[c], 0));
    out.push({ p, thu, chi, spentCat, items, spent, open, alloc, close, days: dayNum(p.end) - dayNum(p.start) + 1 });
    prevClose = close;
  }
  return out;
}
function pickIndex(rows, today) {
  let i = -1; rows.forEach((r, k) => { if (r.p.start <= today) i = k; });
  return i < 0 ? (rows.length ? 0 : -1) : i;
}
const periodInfo = (p) => ({ start: p.start, end: p.end, weeks: p.weeks });
function weekLabels(start, weeks) { const out = []; for (let w = 0; w < weeks; w++) out.push(fmtDM(addDays(start, 7 * w)) + ' - ' + fmtDM(addDays(start, 7 * w + 6))); return out; }

/** Số dư tài khoản: số gốc đặt tay + các khoản ghi SAU lúc đặt (theo giờ ghi, giống sheet cũ). */
export function accountValues(store) {
  const entries = store.entries();
  return store.accounts().map((a) => {
    const has = a.base != null && !!a.since; let move = 0;
    if (has) { const t0 = Date.parse(a.since); entries.forEach((e) => { if (e.acct === a.id && Date.parse(e.at) > t0) move += e.amount; }); }
    return { name: a.id, set: has, base: has ? a.base : null, move: has ? r3(move) : null, value: has ? r3(a.base + move) : null, since: has ? Date.parse(a.since) : null };
  });
}
function fundBalance(store, fundId) { return r3(store.fundRows(fundId).reduce((s, r) => s + r.amount, 0)); }

export function createEngine(store, opts = {}) {
  const today = opts.today || todayLocal;
  const ok = (o) => Object.assign({ ok: true }, o);
  const actions = {
    ping: () => ok({ version: 'local' }),
    add(p) {
      const amt = Number(p && p.amount); if (!Number.isFinite(amt) || amt <= 0) throw new Error('Số tiền không hợp lệ');
      if (!p.cat || (!CATS.includes(p.cat) && p.cat !== INCOME)) throw new Error('Chọn mục chi');
      if (!isYmd(String(p.date))) throw new Error('Ngày không hợp lệ');
      if (p.id && store.entry(String(p.id))) return ok({ status: 'Đã đổ', where: 'Nhật ký', msg: '', duplicate: true });
      const signed = (p.income || p.cat === INCOME) ? amt : -amt;
      store.saveEntry({ id: p.id, date: p.date, cat: p.cat, amount: signed, note: String(p.note || '').trim().slice(0, 80), acct: p.acct || defAcct(p.cat), src: 'app' });
      ensurePeriods(store, p.date > today() ? p.date : today());
      return ok({ status: 'Đã đổ', where: 'Nhật ký', msg: '', duplicate: false });
    },
    transfer(p) {
      if (!isYmd(String(p.date))) throw new Error('Ngày không hợp lệ');
      const r = store.saveTransfer({ id: p.id, date: p.date, from: p.from, to: p.to, amount: p.amount, note: String(p.note || '').trim().slice(0, 80) });
      return ok({ duplicate: r.duplicate });
    },
    void(p) {
      const id = String(p && p.id || ''); if (!id) throw new Error('Thiếu mã khoản');
      if (!store.entry(id)) return ok({ duplicate: true, status: 'Đã hủy' });
      store.removeEntry(id); return ok({ status: 'Đã hủy' });
    },
    history(p) {
      const n = Math.min(Math.max(1, Math.floor(Number(p && p.limit)) || 30), 200);
      const rows = store.entries().sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1)).slice(0, n);
      const pair = (e) => { if (e.cat !== TRANSFER || !/#[ab]$/.test(e.id)) return ''; const b = e.id.slice(0, -2), x = store.entry(b + '#a'), y = store.entry(b + '#b'); return x && y ? x.acct + ' → ' + y.acct : ''; };
      return ok({ rows: rows.map((e) => ({ date: e.date, cat: e.cat, amount: e.amount, note: e.note, status: 'Đã đổ', where: 'Nhật ký', msg: pair(e), id: e.id, acct: e.acct })) });
    },
    balances() {
      ensurePeriods(store, today());
      const L = ledger(store), i = pickIndex(L, today()); if (i < 0) return { ok: false, error: 'Chưa có kỳ nào.' };
      const r = L[i], acc = accountValues(store);
      const jars = [1, 2, 3, 5].map((k) => ({ name: 'Lọ ' + k + ' ' + JARS[k - 1].name, value: r.close[k], start: r.open[k] }));
      return ok({ sheet: r.p.id, period: periodInfo(r.p), jars, accounts: acc.map((a) => ({ name: a.name, value: a.value })), lo4: r.close[4] });
    },
    accounts: () => ok({ accounts: accountValues(store) }),
    accountSet(p) {
      let n = 0;
      ACCOUNTS.forEach((a) => { const raw = p[a.toLowerCase()]; if (raw === undefined || raw === null || raw === '') return; const v = Number(raw); if (!Number.isFinite(v)) throw new Error(a + ': số không hợp lệ'); store.setAccount(a, v); n++; });
      if (!n) throw new Error('Nhập ít nhất một tài khoản');
      return ok({ accounts: accountValues(store) });
    },
    overview() {
      ensurePeriods(store, today());
      const L = ledger(store), i = pickIndex(L, today()); if (i < 0) return { ok: false, error: 'Chưa có kỳ nào.' };
      const r = L[i], pv = i > 0 ? L[i - 1] : null; let tn = 0, tp = 0;
      const cats = OV_CATS.map((c) => { tn += r.spentCat[c]; if (pv) tp += pv.spentCat[c]; return { name: c, now: r.spentCat[c], prev: pv ? pv.spentCat[c] : null }; });
      return ok({ sheet: r.p.id, period: periodInfo(r.p), prevSheet: pv ? pv.p.id : null, cats, total: r3(tn), prevTotal: pv ? r3(tp) : null });
    },
    detail(p) {
      ensurePeriods(store, today());
      const L = ledger(store); if (!L.length) return { ok: false, error: 'Chưa có kỳ nào.' };
      let i = L.findIndex((r) => r.p.id === String(p && p.sheet || '')); if (i < 0) i = pickIndex(L, today());
      const r = L[i];
      const cats = OV_CATS.map((c) => ({ name: c, total: r.spentCat[c], items: r.items[c].map((e) => ({ week: Math.floor((dayNum(e.date) - dayNum(r.p.start)) / 7) + 1, date: e.date, label: e.note || '', amount: -e.amount, parts: [-e.amount], id: e.id })) }));
      return ok({ sheet: r.p.id, period: periodInfo(r.p), total: r.chi, cats, sheets: L.filter((x) => x.p.start <= today() || x === r).slice().reverse().map((x) => ({ name: x.p.id, start: x.p.start, end: x.p.end })) });
    },
    trend(p) {
      ensurePeriods(store, today());
      const L = ledger(store).filter((r) => r.p.start <= today()), n = Math.min(Math.max(1, Math.floor(Number(p && p.limit)) || 14), 60);
      return ok({ periods: L.slice(-n).map((r) => ({ sheet: r.p.id, start: r.p.start, end: r.p.end, weeks: r.p.weeks, month: { year: r.p.year, month: r.p.month }, cats: r.spentCat, chi: r.chi, thu: r.thu, alloc: [r.alloc[1], r.alloc[2], r.alloc[3], r.alloc[4], r.alloc[5]], dh: r.close[4] })) });
    },
    allocate(p) {
      const m = /^(\d{4})-(\d{2})$/.exec(String(p && p.month)); if (!m || +m[2] < 1 || +m[2] > 12) throw new Error('Tháng không hợp lệ');
      const spec = [['c', 1], ['e', 2], ['g', 3], ['i', 4]], alloc = {};
      spec.forEach(([key, k]) => { const raw = p[key]; if (raw === undefined || raw === null || raw === '') return; const v = Number(raw); if (!Number.isFinite(v) || v < 0) throw new Error('Lọ ' + k + ': số không hợp lệ'); alloc[k] = v; });
      if (!Object.keys(alloc).length) throw new Error('Nhập ít nhất một lọ');
      const id = m[1] + '-' + m[2]; let note = '';
      if (!store.period(id)) { const start = monday5(+m[1], +m[2]); store.savePeriod({ id, start, weeks: autoWeeks(start), auto: true }); note = 'Đã tạo kỳ ' + id + '. '; }
      store.savePeriod({ id, alloc, auto: false });
      const r = ledger(store).find((x) => x.p.id === id);
      return ok({ where: 'Chia lọ!' + id, rest: r ? r.alloc[5] : null, msg: note + 'Đã đặt ' + Object.keys(alloc).map((k) => 'Lọ ' + k).join(', ') + ' cho tháng ' + +m[2] + '.' });
    },
    suggest() {
      const list = periodList(store), t = today(); let start, last = '';
      const real = list.filter((x) => !x.auto || x.start <= t);
      if (real.length) { const l = real[real.length - 1]; start = addDays(l.end, 1); last = l.id; if (l.auto && l.start <= t) { start = l.start; last = real.length > 1 ? real[real.length - 2].id : ''; } }
      else { const y = +t.slice(0, 4), mo = +t.slice(5, 7); start = monday5(y, mo); if (dayNum(t) < dayNum(start) - 3) { const pm = mo === 1 ? [y - 1, 12] : [y, mo - 1]; start = monday5(pm[0], pm[1]); } }
      const mm = monthForStart(start);
      return ok({ start, weeks: autoWeeks(start), month: mm.month, year: mm.year, name: monthKey(mm.year, mm.month), last });
    },
    create(p) {
      const start = String(p && p.start || ''); if (!isYmd(start) || dow(start) !== 0) throw new Error('Ngày bắt đầu phải là Thứ Hai');
      const weeks = Number(p.weeks); if (!Number.isInteger(weeks) || weeks < 1 || weeks > 5) throw new Error('Số tuần phải từ 1 đến 5');
      const year = Number(p.year), month = Number(p.month); if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) throw new Error('Tháng không hợp lệ');
      const id = monthKey(year, month), old = store.period(id);
      if (old && !old.auto) throw new Error('Đã có kỳ ' + id + '.');
      const carry = (p.carry && typeof p.carry === 'object') ? p.carry : {};
      const open = {}; [['c', 1], ['e', 2], ['g', 3], ['k', 5]].forEach(([key, k]) => { open[k] = carry[key] === false ? 0 : null; });
      // kỳ tự tạo đang chiếm ngày bắt đầu này thì nhường chỗ
      store.periods().filter((x) => x.auto && x.id !== id && x.start === start).forEach((x) => store.removePeriod(x.id));
      store.savePeriod({ id, start, weeks, open, auto: false });
      return ok({ name: id, labels: weekLabels(start, weeks), moved: 0, msg: 'Đã tạo kỳ ' + id + ' (' + weeks + ' tuần từ ' + fmtDM(start) + '). Số dư các lọ tự nối từ kỳ trước.' });
    },
    funds: () => ok({ funds: store.funds().map((f) => ({ sheet: f.name, name: f.name, balance: fundBalance(store, f.id) })) }),
    fundCreate(p) {
      const initial = p && p.initial != null && p.initial !== '' ? Number(p.initial) : 0;
      if (!Number.isFinite(initial) || initial < 0) throw new Error('Số dư ban đầu không hợp lệ');
      const f = store.saveFund({ name: p && p.name });
      if (initial > 0) store.saveFundRow({ fundId: f.id, date: today(), note: 'Số dư ban đầu', amount: initial });
      return ok({ sheet: f.name, name: f.name, balance: fundBalance(store, f.id) });
    },
    fundAdd(p) {
      const amt = Number(p && p.amount); if (!Number.isFinite(amt) || amt <= 0) throw new Error('Số tiền không hợp lệ');
      if (!isYmd(String(p.date))) throw new Error('Ngày không hợp lệ');
      const f = store.fundByName(p.fund); if (!f) throw new Error('Không tìm thấy quỹ "' + p.fund + '"');
      if (p.id && store.fundRow(String(p.id))) return ok({ duplicate: true, balance: fundBalance(store, f.id) });
      store.saveFundRow({ id: p.id, fundId: f.id, date: p.date, note: String(p.note || '').trim().slice(0, 80), amount: p.income ? amt : -amt });
      return ok({ duplicate: false, balance: fundBalance(store, f.id) });
    },
    fundRows(p) {
      const f = store.fundByName(p && p.fund); if (!f) throw new Error('Không tìm thấy quỹ "' + (p && p.fund) + '"');
      const rows = store.fundRows(f.id); let bal = 0;
      const withBal = rows.map((r) => { bal = r3(bal + r.amount); return { date: r.date, note: r.note, amount: r.amount, balance: bal, id: r.id, isVoid: false, voided: false }; });
      const n = Math.min(Math.max(1, Math.floor(Number(p.limit)) || 15), 100);
      return ok({ name: f.name, balance: bal, rows: withBal.reverse().slice(0, n) });
    },
    fundVoid(p) {
      const f = store.fundByName(p && p.fund); if (!f) throw new Error('Không tìm thấy quỹ');
      const r = store.fundRow(String(p.id || '')); if (!r || r.fundId !== f.id) return ok({ duplicate: true, balance: fundBalance(store, f.id) });
      store.removeFundRow(r.id); return ok({ duplicate: false, balance: fundBalance(store, f.id) });
    }
  };
  return {
    actions,
    /** Gọi một hành động. Lỗi nhập liệu trả {ok:false, error} như script cũ, không ném ra ngoài. */
    async call(action, payload) {
      const fn = actions[action]; if (!fn) return { ok: false, error: 'Hành động không hợp lệ' };
      try { return fn(payload || {}); } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
    }
  };
}
