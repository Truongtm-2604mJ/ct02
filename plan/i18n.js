// Dịch một đoạn chữ Việt → English (thuần, không đụng DOM).
// Từ điển tiếng Anh (~50 KB) chỉ tải khi người dùng chọn English; chưa tải thì tr() trả nguyên văn.
let EN = {}, FRAG = [];
export async function loadEn() { if (EN && Object.keys(EN).length) return; const m = await import('./lang-en.js'); EN = m.EN; FRAG = m.FRAG; }

const NUM = /\d+(?:[.,]\d+)*/g;
const keyOf = (core) => { const nums = []; const k = core.replace(NUM, (m) => { nums.push(m); return '#'; }); return [k, nums]; };
const fill = (val, nums) => { let i = 0; return val.replace(/#(\d)?/g, (m, d) => { const n = d ? nums[+d - 1] : nums[i++]; return n == null ? m : n; }); };
export function tr(text) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text); if (!m || !m[2]) return text;
  let core = m[2];
  if (/\n/.test(core)) return m[1] + core.split('\n').map((l) => (l.trim() ? tr(l) : l)).join('\n') + m[3];   // nhiều dòng: dịch từng dòng
  core = core.replace(/\s+/g, ' ');
  let out = EN[core];
  if (out == null) { const [k, nums] = keyOf(core); const v = EN[k]; if (v != null) out = fill(v, nums); }
  if (out == null) { let s = core, hit = false; for (const [re, rep] of FRAG) { const n = s.replace(re, rep); if (n !== s) { hit = true; s = n; } } if (hit) out = s; }
  return out == null ? text : m[1] + out + m[3];
}
