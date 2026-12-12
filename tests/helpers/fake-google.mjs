// Bộ giả lập Google Sheets + Apps Script để chạy tools/Plan.gs.txt hoặc tools/Finance.gs.txt trong vm.
// Mô phỏng hai hành vi thật của Sheets mà app từng vấp: ô không định dạng chữ ('@') tự đổi chuỗi thành ngày/số,
// và Sheet.clear() không xóa data validation.
import vm from 'node:vm';
import fs from 'node:fs';
import zlib from 'node:zlib';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const quiet = new Proxy({}, { get: () => () => {} });

// Đối tượng "gì cũng nhận": mọi thuộc tính và mọi lời gọi đều trả lại chính nó (định dạng, viền, biểu đồ, hằng số...).
function any() {
  const p = new Proxy(function () {}, {
    get: (t, k) => (k === 'then' || typeof k === 'symbol' ? undefined : p),
    apply: () => p,
  });
  return p;
}
// Bọc đối tượng thật: phương thức không có trong `impl` trả về chính đối tượng bọc.
function loose(impl) {
  const p = new Proxy(impl, {
    get(t, k) { if (k in t) return t[k]; if (k === 'then' || typeof k === 'symbol') return undefined; return () => p; },
  });
  return p;
}

// Tự đổi kiểu của Sheets khi ô không phải định dạng chữ.
function coerce(v, fmt) {
  if (fmt === '@' || typeof v !== 'string') return v;
  let m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v))) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if ((m = /^(\d{4})-(\d{2})$/.exec(v))) return new Date(Date.UTC(+m[1], +m[2] - 1, 1));
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}

export function makeGoogle(opts = {}) {
  const sheets = new Map(), props = {}, hidden = new Set(), state = { busy: 0 };
  let tz = opts.tz ?? 'UTC';

  const mkSheet = (name) => {
    const s = { vals: [], fmts: [], dvs: [], maxR: 1000, maxC: 26 };
    const at = (arr, r, c) => (arr[r] || [])[c];
    const put = (arr, r, c, x) => { (arr[r] = arr[r] || [])[c] = x; };
    const each = (r, c, nr, nc, fn) => { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) fn(r - 1 + i, c - 1 + j); };
    const o = {
      _s: s,
      clear() { s.vals = []; s.fmts = []; return o; },   // giữ nguyên validation, đúng như Sheets thật
      getName: () => name, getMaxRows: () => s.maxR, getMaxColumns: () => s.maxC,
      insertRowsAfter(a, n) { s.maxR += n; }, insertColumnsAfter(a, n) { s.maxC += n; },
      getIndex: () => 0, hideSheet() { hidden.add(name); },
      getBandings: () => [], getCharts: () => [], getConditionalFormatRules: () => [],
      getLastRow: () => s.vals.length,
      getLastColumn: () => Math.max(0, ...s.vals.map((r) => (r ? r.length : 0))),
      getDataRange() {
        return { getValues() { const w = o.getLastColumn(); return s.vals.map((r) => { const x = []; for (let j = 0; j < w; j++) x.push((r || [])[j] ?? ''); return x; }); } };
      },
      getRange(r, c, nr = 1, nc = 1) {
        const rg = {
          getSheet: () => o._self, getRow: () => r, getColumn: () => c, getNumRows: () => nr, getNumColumns: () => nc,
          setValues(v) {
            if (v.length !== nr || v.some((x) => x.length !== nc)) throw new Error('kích thước ô không khớp ' + name);
            v.forEach((row, i) => row.forEach((x, j) => put(s.vals, r - 1 + i, c - 1 + j, coerce(x, at(s.fmts, r - 1 + i, c - 1 + j))))); return q;
          },
          setValue(x) { put(s.vals, r - 1, c - 1, coerce(x, at(s.fmts, r - 1, c - 1))); return q; },
          getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(at(s.vals, r - 1 + i, c - 1 + j) ?? ''); out.push(row); } return out; },
          getValue: () => at(s.vals, r - 1, c - 1) ?? '',
          clearContent() { each(r, c, nr, nc, (i, j) => { if (s.vals[i]) s.vals[i][j] = undefined; }); return q; },
          setNumberFormat(f) { each(r, c, nr, nc, (i, j) => put(s.fmts, i, j, f)); return q; },
          setDataValidation(rule) { each(r, c, nr, nc, (i, j) => put(s.dvs, i, j, rule)); return q; },
          clearDataValidations() { each(r, c, nr, nc, (i, j) => { if (s.dvs[i]) s.dvs[i][j] = undefined; }); return q; },
        };
        const q = loose(rg); return q;
      },
    };
    const q = loose(o); o._self = q; return q;
  };
  const raw = (n) => { const x = sheets.get(n); if (!x) throw new Error('không có trang ' + n); return x._s; };

  const ss = loose({
    getSheetByName: (n) => sheets.get(n) || null,
    insertSheet: (n) => { const s = mkSheet(n); sheets.set(n, s); return s; },
    getSpreadsheetTimeZone: () => tz, setSpreadsheetTimeZone: (z) => { tz = z; },
  });
  const pad = (n) => String(n).padStart(2, '0');
  const bytes = (b) => (typeof b === 'string' ? Buffer.from(b, 'utf8') : Buffer.from(b));
  const blob = (b) => ({ bytes: bytes(b), getDataAsString: () => bytes(b).toString('utf8') });
  const ctx = {
    SpreadsheetApp: loose({
      getActiveSpreadsheet: () => ss, flush() {},
      newDataValidation: () => { let list = []; const b = { requireValueInList(l) { list = [...l]; return b; }, setAllowInvalid() { return b; }, build: () => ({ list }) }; return loose(b); },
    }),
    Charts: any(), HtmlService: any(),
    LockService: { getScriptLock: () => ({ tryLock: () => (state.busy-- > 0 ? false : true), releaseLock() {} }) },
    ContentService: { createTextOutput: (s) => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 1 } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) },
    Session: { getScriptTimeZone: () => 'Asia/Bangkok' },
    ScriptApp: { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/ABC/exec' }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(), sleep() {},
      formatDate(d, z, f) {
        const iso = d.toISOString();
        if (f === 'HH:mm') return iso.slice(11, 16);
        if (f === 'yyyy-MM-dd') return iso.slice(0, 10);
        throw new Error('formatDate: định dạng chưa được giả lập: ' + f);
      },
      parseDate(s, z, f) {
        const m = f === 'yyyy-MM-dd' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
        if (!m) throw new Error('parseDate: định dạng chưa được giả lập: ' + f);
        return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
      },
      base64Decode: (s) => Buffer.from(s, 'base64'),
      newBlob: (b) => blob(b),
      ungzip: (b) => blob(zlib.gunzipSync(b.bytes)),
    },
    console: quiet, Math, Date, JSON, Array, Object, String, Number,
  };
  const file = new URL('../../tools/' + (opts.script === 'Finance' ? 'Finance' : 'Plan') + '.gs.txt', import.meta.url);
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(file, 'utf8') + '\nthis.__doPost = doPost; this.__key = getKey_; this.__onEdit = onEdit;', ctx);
  const key = ctx.__key(true), conn = { url: 'https://script.google.com/macros/s/ABC/exec', key };
  // App gửi gói nén {key, gz}: giải ra để xem action (cũng dùng cho test muốn soi nội dung gửi đi).
  const decode = (raw) => { const b = JSON.parse(raw); return typeof b.gz === 'string' ? { ...JSON.parse(zlib.gunzipSync(Buffer.from(b.gz, 'base64')).toString('utf8')), key: b.key } : b; };
  const hooks = { beforeSnapshot: null };
  const fetchFn = async (url, o) => {
    const body = decode(o.body);
    if (body.action === 'snapshot' && hooks.beforeSnapshot) { const h = hooks.beforeSnapshot; hooks.beforeSnapshot = null; h(); }
    return { json: async () => JSON.parse(ctx.__doPost({ postData: { contents: o.body } }).s) };
  };
  const G = {
    sheets, conn, fetchFn, decode, hooks, ctx, props, hidden, state,
    sh: (n) => sheets.get(n),
    headers: (n) => raw(n).vals[0],
    col: (n, h) => raw(n).vals[0].indexOf(h),
    rows: (n) => raw(n).vals.slice(1).filter((r) => r && r.some((c) => c !== '' && c != null)),
    find(n, h, v) { const i = G.col(n, h); return raw(n).vals.findIndex((r, k) => k > 0 && r && String(r[i]) === String(v)); },
    get: (n, row, h) => raw(n).vals[row][G.col(n, h)],
    addRow(n, obj) { const s = raw(n), hd = s.vals[0]; s.vals.push(hd.map((h) => (obj[h] == null ? '' : obj[h]))); return s.vals.length - 1; },
    editSync(n, row, h, v) { const c = G.col(n, h), rg = sheets.get(n).getRange(row + 1, c + 1); rg.setValue(v); ctx.__onEdit({ range: rg }); },
    async edit(n, row, h, v) { await sleep(6); G.editSync(n, row, h, v); },
    deleteRow(n, row) { raw(n).vals.splice(row, 1); },
    validation(n, col1, row1 = 2) { const d = (raw(n).dvs[row1 - 1] || [])[col1 - 1]; return d ? [...d.list] : null; },
    format(n, col1, row1 = 2) { return (raw(n).fmts[row1 - 1] || [])[col1 - 1] || ''; },
  };
  return G;
}
