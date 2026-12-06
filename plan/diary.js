// Nhật ký: các hàm thuần (không đụng giao diện, không đụng kho) để tìm kiếm, gom theo tháng, đếm chữ, tính chuỗi ngày.
import { addDays } from './util.js';

const MARKS = /[̀-ͯ]/g;
/** Bỏ dấu tiếng Việt và đổi về chữ thường: "Hôm nay Đẹp" -> "hom nay dep". Trả về chuỗi đã bỏ dấu và bảng ánh xạ vị trí về chuỗi gốc. */
export function foldMap(s) {
  const text = String(s == null ? '' : s); let f = ''; const map = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const g = (ch === 'đ' || ch === 'Đ' ? 'd' : ch.normalize('NFD').replace(MARKS, '')).toLowerCase();
    for (let k = 0; k < g.length; k++) { f += g[k]; map.push(i); }
  }
  return { f, map };
}
export const fold = (s) => foldMap(s).f;

/** Số từ (tách theo khoảng trắng). */
export function wordCount(body) { const t = String(body || '').trim(); return t ? t.split(/\s+/).length : 0; }

/** Đoạn trích ngắn quanh chỗ khớp đầu tiên của từ khóa (hoặc đầu bài nếu không có từ khóa). Một dòng, không xuống hàng. */
export function snippet(body, query, len = 110) {
  const text = String(body || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  const terms = fold(query).split(/\s+/).filter(Boolean);
  let start = 0;
  if (terms.length) {
    const { f, map } = foldMap(text);
    const hit = terms.map((t) => f.indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
    if (hit != null) start = Math.max(0, map[hit] - 30);
  }
  let out = text.slice(start, start + len);
  if (start > 0) { const sp = out.indexOf(' '); if (sp > 0 && sp < 20) out = out.slice(sp + 1); out = '…' + out; }
  if (start + len < text.length) out = out.replace(/\s+\S*$/, '') + '…';
  return out;
}

/** Tìm trong tiêu đề và nội dung, không phân biệt hoa thường và dấu; mọi từ khóa phải xuất hiện. Kết quả mới nhất trước. */
export function searchDiary(entries, query) {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  const sorted = entries.slice().sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
  if (!terms.length) return sorted;
  return sorted.filter((e) => { const f = fold((e.title || '') + '\n' + (e.body || '')); return terms.every((t) => f.includes(t)); });
}

/** Gom theo tháng, tháng mới trước, trong tháng ngày mới trước. */
export function groupByMonth(entries) {
  const out = [];
  for (const e of entries.slice().sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0))) {
    const key = e.id.slice(0, 7); let g = out[out.length - 1];
    if (!g || g.key !== key) { g = { key, label: 'Tháng ' + key.slice(5, 7) + '/' + key.slice(0, 4), items: [] }; out.push(g); }
    g.items.push(e);
  }
  return out;
}

/** Số ngày viết liên tiếp tính đến hôm nay. Hôm nay chưa viết thì vẫn tính chuỗi đến hôm qua (chưa bị đứt). */
export function streak(dates, todayYmd) {
  const set = new Set(dates); let d = set.has(todayYmd) ? todayYmd : addDays(todayYmd, -1), n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

/** Ngày liền trước / liền sau có bài (để lật giữa các bài). null nếu không có. */
export function neighbours(dates, date) {
  const s = dates.slice().sort(); let prev = null, next = null;
  for (const d of s) { if (d < date) prev = d; else if (d > date) { next = d; break; } }
  return { prev, next };
}
