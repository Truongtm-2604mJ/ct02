// Tiện ích giao diện: ủy quyền sự kiện, lớp phủ (sheet), hộp xác nhận, thông báo nhanh.
import { esc } from '../util.js';

export const $ = (id) => document.getElementById(id);
export { esc };

/** Gắn một bộ xử lý duy nhất cho mọi phần tử có data-act. */
export function delegate(root, type, map) {
  root.addEventListener(type, (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || !root.contains(el)) return;
    const fn = map[el.dataset.act];
    if (fn) { if (type === 'click' && el.tagName !== 'INPUT' && el.tagName !== 'LABEL') e.preventDefault(); fn(el, e); }
  });
}

export function toast(msg, ms = 2600) {
  let t = document.querySelector('.pltoast'); if (t) t.remove();
  t = document.createElement('div'); t.className = 'pltoast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => { if (t.parentNode) t.remove(); }, ms);
}

export function confirmBox(message, okLabel = 'Đồng ý', danger = false) {
  return new Promise((resolve) => {
    const m = document.createElement('div'); m.className = 'plmodal pl';
    m.innerHTML = '<div class="box"><p style="margin:0 0 14px;white-space:pre-line">' + esc(message) + '</p><div class="btnrow"><button type="button" class="alt" data-v="0">Hủy</button><button type="button" class="' + (danger ? 'dng' : 'act') + '" data-v="1">' + esc(okLabel) + '</button></div></div>';
    m.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b || e.target === m) { m.remove(); resolve(!!b && b.dataset.v === '1'); } });
    document.body.appendChild(m);
  });
}

/** Hộp thông tin chỉ có nút Đóng. */
export function alertBox(message, title = '') {
  return new Promise((resolve) => {
    const m = document.createElement('div'); m.className = 'plmodal pl';
    m.innerHTML = '<div class="box">' + (title ? '<h3 style="margin:0 0 8px">' + esc(title) + '</h3>' : '') + '<p style="margin:0 0 14px;white-space:pre-line">' + esc(message) + '</p><div class="btnrow"><button type="button" class="act" data-v="1">Đã hiểu</button></div></div>';
    m.addEventListener('click', (e) => { if (e.target.closest('[data-v]') || e.target === m) { m.remove(); resolve(); } });
    document.body.appendChild(m);
  });
}

/** Lớp phủ toàn màn hình có ngăn xếp: chi tiết -> biểu mẫu. */
export function createSheet(onClose) {
  const el = document.createElement('div'); el.className = 'plsheet pl hide';
  el.innerHTML = '<div class="plsheet-in"><div class="plsheet-top"><button type="button" data-x="back">← Quay lại</button><b data-x="title"></b></div><div data-x="body"></div></div>';
  document.body.appendChild(el);
  const body = el.querySelector('[data-x=body]'), title = el.querySelector('[data-x=title]');
  let stack = [];
  const draw = () => { const top = stack[stack.length - 1]; if (!top) return; title.textContent = top.title; body.innerHTML = ''; top.render(body); };
  const api = {
    el, body,
    isOpen: () => !el.classList.contains('hide'),
    open(t, render, kind = 'detail') { stack = [{ title: t, render, kind }]; el.classList.remove('hide'); draw(); el.scrollTop = 0; },
    push(t, render, kind = 'form') { stack.push({ title: t, render, kind }); el.classList.remove('hide'); draw(); el.scrollTop = 0; },
    back() { if (stack.length > 1) { stack.pop(); draw(); } else api.close(); },
    /** Vẽ lại màn hình chi tiết ở dưới cùng khi dữ liệu đổi; không đụng vào biểu mẫu đang nhập. */
    refresh() { const top = stack[stack.length - 1]; if (top && top.kind === 'detail') draw(); },
    close(silent) { stack = []; el.classList.add('hide'); body.innerHTML = ''; if (!silent && onClose) onClose(); },
    depth: () => stack.length
  };
  el.querySelector('[data-x=back]').addEventListener('click', () => api.back());
  return api;
}

/** Đọc dữ liệu từ biểu mẫu: trả object theo name. Checkbox cùng tên gom thành mảng. */
export function formData(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') { (o[el.name] = o[el.name] || []); if (el.checked) o[el.name].push(el.value); }
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else o[el.name] = el.value;
  }
  return o;
}

/** Nút chỉ có biểu tượng. Chữ nằm ở aria-label và title để đọc bằng trình đọc màn hình hoặc rê chuột. */
export const ib = (icon, label, attrs, cls = 'alt') => '<button type="button" class="ib ' + cls + '" ' + (attrs || '') + ' aria-label="' + esc(label) + '" title="' + esc(label) + '">' + icon + '</button>';
/** Dấu ⓘ: chạm để đọc phần giải thích, thay cho dòng chữ dài luôn hiện. */
export const tip = (text) => '<button type="button" class="tipi" data-tip="' + esc(text) + '" aria-label="Giải thích" title="Giải thích">ⓘ</button>';
export const tiprow = (text) => '<div class="tiprow">' + tip(text) + '</div>';
