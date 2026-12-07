// Giao diện chung cho cả hai nhóm (Chi tiêu và Kế hoạch): ngôn ngữ Việt/Anh và ảnh/màu nền.
// Tải sớm, tự chạy. Mọi thiết lập chỉ lưu trong máy (localStorage), không đồng bộ lên Google Sheet.
import { tr, loadEn } from './i18n.js';

const LS = { lang: 'ct.lang', wall: 'ct.wall', img: 'ct.wallimg', ov: 'ct.wallov' };
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } };

export const lang = () => (get(LS.lang, 'vi') === 'en' ? 'en' : 'vi');
export const PRESETS = [['Mặc định', '#f6f7f5'], ['Kem', '#f7f1e3'], ['Xanh nhạt', '#e6eff7'], ['Hồng nhạt', '#f8e9ef'], ['Xanh lá nhạt', '#e6f2ea'], ['Tím nhạt', '#eee9f7'], ['Xám đậm', '#d9dcd8']];

// ---------- dịch văn bản hiển thị (chỉ khi chọn English) ----------
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT']);
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
function walk(n) {
  if (n.nodeType === 3) { const p = n.parentNode; if (p && !SKIP.has(p.nodeName) && !(p.closest && p.closest('[data-notr]'))) { const t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; } return; }
  if (n.nodeType !== 1 || n.nodeName === 'SCRIPT' || n.nodeName === 'STYLE' || (n.hasAttribute && n.hasAttribute('data-notr'))) return;
  for (const a of ATTRS) { if (n.hasAttribute(a)) { const v = n.getAttribute(a), t = tr(v); if (t !== v) n.setAttribute(a, t); } }
  if (n.nodeName === 'INPUT' && /^(button|submit)$/.test(n.type)) { const t = tr(n.value); if (t !== n.value) n.value = t; }
  if (n.nodeName === 'TEXTAREA') return;   // chỉ dịch thuộc tính (placeholder), không đụng nội dung người dùng gõ
  for (let c = n.firstChild; c; c = c.nextSibling) walk(c);
}
function startTranslate() {
  document.documentElement.lang = 'en';
  const nt = tr(document.title); if (nt !== document.title) document.title = nt;
  walk(document.documentElement);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') walk(m.target);
      else if (m.type === 'attributes') { const v = m.target.getAttribute(m.attributeName), t = tr(v); if (t !== v) m.target.setAttribute(m.attributeName, t); }
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  // hộp thoại gốc của trình duyệt
  const wa = window.alert, wc = window.confirm; window.alert = (m) => wa.call(window, tr(String(m))); window.confirm = (m) => wc.call(window, tr(String(m)));
  // định dạng số và ngày theo tiếng Anh
  const fix = (l) => (l === 'vi-VN' || l === 'vi' ? 'en-US' : l);
  for (const [proto, name] of [[Number.prototype, 'toLocaleString'], [Date.prototype, 'toLocaleString'], [Date.prototype, 'toLocaleDateString'], [Date.prototype, 'toLocaleTimeString']]) {
    const f = proto[name]; proto[name] = function (l, o) { return f.call(this, fix(l), o); };
  }
}

// ---------- nền ----------
function applyWall() {
  let el = document.getElementById('wallstyle'); if (!el) { el = document.createElement('style'); el.id = 'wallstyle'; document.head.appendChild(el); }
  const w = get(LS.wall, ''), img = get(LS.img, ''), ov = Math.min(90, Math.max(0, +get(LS.ov, 55)));
  if (w === 'image' && img) {
    const a = (ov / 100).toFixed(2);
    el.textContent = 'html,body{background-color:#f6f7f5 !important}body{background-image:linear-gradient(rgba(246,247,245,' + a + '),rgba(246,247,245,' + a + ')),url("' + img + '") !important;background-size:cover !important;background-position:center !important;background-attachment:fixed !important}' +
      ':root{--card:rgba(255,255,255,.88);}.pl{--paper:rgba(255,253,248,.9)}';
  } else if (/^#[0-9a-f]{6}$/i.test(w)) el.textContent = ':root{--bg:' + w + '}body{background:' + w + ' !important}';
  else el.textContent = '';
}

function shrink(file, max = 1280, q = 0.8) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', q)); };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('Không đọc được ảnh này.')); };
    im.src = u;
  });
}

// ---------- hộp thoại Giao diện ----------
const CSS = '.lkm{position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:99999;display:flex;align-items:flex-end;justify-content:center}.lkb{background:#fff;color:#1d2421;width:100%;max-width:480px;max-height:88vh;overflow:auto;border-radius:16px 16px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));font:15px/1.4 system-ui,sans-serif}' +
  '.lkb h2{font-size:18px;margin:0 0 10px}.lkb h3{font-size:14px;margin:14px 0 6px;color:#6b7571}.lkb .row{display:flex;flex-wrap:wrap;gap:8px}.lkb button{font:inherit;border:1px solid #dfe3e0;background:#fff;color:#1d2421;border-radius:10px;padding:10px 14px}.lkb button.on{border-color:#1f6f5c;background:#e6f2ee;color:#1f6f5c;font-weight:600}' +
  '.lkb .sw{width:42px;height:42px;border-radius:50%;padding:0;border:3px solid #dfe3e0}.lkb .sw.on{border-color:#1f6f5c}.lkb .hint{font-size:12px;color:#6b7571;margin-top:6px}.lkb input[type=range]{width:100%}.lkb .prev{height:90px;border-radius:12px;border:1px solid #dfe3e0;background:#f6f7f5 center/cover;margin-bottom:8px}.lkb .err{color:#b3261e;font-size:13px;min-height:18px}';
function openDialog() {
  const st = document.createElement('style'); st.textContent = CSS;
  const m = document.createElement('div'); m.className = 'lkm'; m.appendChild(st);
  const draw = () => {
    const w = get(LS.wall, ''), img = get(LS.img, ''), L = lang();
    m.querySelector('.lkb') && m.querySelector('.lkb').remove();
    const b = document.createElement('div'); b.className = 'lkb';
    b.innerHTML = '<h2>Giao diện</h2><h3>Ngôn ngữ</h3><div class="row"><button type="button" data-l="vi" class="' + (L === 'vi' ? 'on' : '') + '" data-notr>Tiếng Việt</button><button type="button" data-l="en" class="' + (L === 'en' ? 'on' : '') + '" data-notr>English</button></div><div class="hint">Đổi ngôn ngữ sẽ tải lại app. Dữ liệu của bạn không bị ảnh hưởng. Tên mục tiêu, nhiệm vụ và ghi chú bạn tự nhập được giữ nguyên.</div>' +
      '<h3>Màu nền</h3><div class="row">' + PRESETS.map((p) => '<button type="button" class="sw ' + (w === p[1] ? 'on' : '') + '" data-c="' + p[1] + '" style="background:' + p[1] + '" aria-label="' + p[0] + '"></button>').join('') + '</div>' +
      '<h3>Ảnh nền từ điện thoại</h3>' + (img ? '<div class="prev" style="background-image:url(' + img + ')"></div>' : '') + '<div class="row"><button type="button" data-pick>' + (img ? 'Chọn ảnh khác' : 'Chọn ảnh') + '</button>' + (w === 'image' ? '<button type="button" data-noimg>Bỏ ảnh nền</button>' : (img ? '<button type="button" data-useimg>Dùng ảnh đã chọn</button>' : '')) + (img ? '<button type="button" data-delimg>Xóa ảnh khỏi máy</button>' : '') + '</div><input type="file" accept="image/*" hidden data-file>' +
      (w === 'image' ? '<h3>Độ phủ làm mờ ảnh</h3><input type="range" min="0" max="90" value="' + (+get(LS.ov, 55)) + '" data-ov><div class="hint">Kéo lên để ảnh nhạt hơn, chữ dễ đọc hơn.</div>' : '') +
      '<div class="err" role="alert"></div><div class="hint">Ảnh nền và ngôn ngữ chỉ lưu trong điện thoại này, không đồng bộ lên Google Sheet.</div><div class="row" style="margin-top:12px"><button type="button" data-close>Đóng</button></div>';
    m.appendChild(b); if (lang() === 'en') walk(b);
    b.addEventListener('click', (e) => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.l) { if (t.dataset.l !== lang()) { set(LS.lang, t.dataset.l); location.reload(); } }
      else if (t.dataset.c) { set(LS.wall, t.dataset.c === PRESETS[0][1] ? '' : t.dataset.c); applyWall(); draw(); }
      else if (t.hasAttribute('data-pick')) b.querySelector('[data-file]').click();
      else if (t.hasAttribute('data-noimg')) { set(LS.wall, ''); applyWall(); draw(); }
      else if (t.hasAttribute('data-delimg')) { set(LS.img, null); if (get(LS.wall, '') === 'image') set(LS.wall, ''); applyWall(); draw(); }
      else if (t.hasAttribute('data-useimg')) { set(LS.wall, 'image'); applyWall(); draw(); }
      else if (t.hasAttribute('data-close')) m.remove();
    });
    b.querySelector('[data-file]').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return; const er = b.querySelector('.err');
      try {
        const url = await shrink(f);
        if (!set(LS.img, url)) { er.textContent = tr('Ảnh quá lớn để lưu trong máy. Hãy chọn ảnh khác.'); return; }
        set(LS.wall, 'image'); applyWall(); draw();
      } catch (err) { er.textContent = tr(err.message); }
    });
    const rg = b.querySelector('[data-ov]'); if (rg) rg.addEventListener('input', () => { set(LS.ov, rg.value); applyWall(); });
  };
  m.addEventListener('click', (e) => { if (e.target === m) m.remove(); });
  document.body.appendChild(m); draw();
}

function addButton() {
  const top = document.querySelector('.top'), gear = document.getElementById('gear');
  if (!top || !gear || document.getElementById('look')) return;
  const b = document.createElement('button'); b.id = 'look'; b.type = 'button'; b.className = 'icon'; b.textContent = '🎨'; b.setAttribute('aria-label', 'Giao diện'); b.addEventListener('click', openDialog);
  const wrap = document.createElement('div'); wrap.style.cssText = 'display:flex;align-items:center'; top.replaceChild(wrap, gear); wrap.appendChild(b); wrap.appendChild(gear);
}

applyWall();
const boot = () => { addButton(); if (lang() === 'en') loadEn().then(startTranslate, () => {}); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
window.Appearance = { lang, tr, applyWall };
export { tr };
