// Cài đặt: kết nối Google Sheet (gương một chiều), đồng bộ, sao lưu file, khôi phục, tham số kế hoạch.
import { esc } from '../util.js';
import { backupFileName, serialize, parseBackup, summary, markBackedUp } from '../backup.js';
import * as sync from '../sync.js';
import { toast, confirmBox } from './dom.js';
import { delegate } from './dom.js';

const fmtAt = (iso) => (iso ? new Date(iso).toLocaleString('vi-VN') : 'chưa lần nào');

export function open(app) {
  const { store } = app;
  app.sheet.open('Cài đặt kế hoạch', (body) => {
    const st = store.settings(), ss = store.syncState(), conn = app.conn();
    const box = document.createElement('div'); box.className = 'pl';
    box.innerHTML =
      '<div class="paper"><h2>Dữ liệu của bạn</h2><p class="muted">Kế hoạch được lưu ngay trong điện thoại, dùng được khi không có mạng. Khi có mạng, app đồng bộ hai chiều với Google Sheet: sửa ở đâu cũng được, bản sửa sau cùng thắng.</p>' +
      '<div>Đồng bộ với Sheet lần cuối: <b>' + esc(fmtAt(ss.lastPushAt)) + '</b>' + (ss.dirty ? ' <span class="tag" style="color:var(--warn);border-color:var(--warn)">có thay đổi chưa gửi</span>' : '') + '</div>' + (ss.lastError ? '<div class="err">' + esc(ss.lastError) + '</div>' : '') +
      (ss.lastReport ? '<div class="muted" style="margin-top:4px">Lần gần nhất: nhận ' + (ss.lastReport.fromSheet + ss.lastReport.created + ss.lastReport.deleted) + ' thay đổi từ Sheet (' + ss.lastReport.created + ' mới, ' + ss.lastReport.deleted + ' xóa), ' + ss.lastReport.overwrittenPhone + ' mục trên máy bị Sheet ghi đè, ' + ss.lastReport.overwrittenSheet + ' dòng Sheet bị máy ghi đè' + (ss.lastReport.rejected ? ', <b style="color:var(--bad)">' + ss.lastReport.rejected + ' dòng bị từ chối</b> (xem cột "Ghi chú đồng bộ" trong Sheet)' : '') + '.' + (ss.lastReport.scriptVersion ? ' Script Google: ' + esc(ss.lastReport.scriptVersion) + '.' : '') + '</div>' : '') +
      (store.getSafety() ? '<div class="btnrow"><button type="button" class="alt" data-act="undo">Hoàn tác lần nhận từ Sheet gần nhất (' + esc(fmtAt(store.getSafety().at)) + ')</button></div>' : '') +
      '<div>Sao lưu file lần cuối: <b>' + esc(fmtAt(ss.lastBackupAt)) + '</b></div>' +
      '<div class="btnrow"><button type="button" class="act" data-act="export">Xuất file sao lưu</button><button type="button" class="alt" data-act="import">Nhập từ file</button></div><input type="file" accept=".json,application/json" hidden data-file>' +
      '<div class="muted" style="margin-top:6px">Nếu gỡ app hoặc xóa dữ liệu trình duyệt, dữ liệu trong máy sẽ mất. Hãy giữ file sao lưu ở nơi khác (Drive, email cho chính mình).</div></div>' +
      '<div class="paper"><h2>Google Sheet (hai chiều)</h2><div class="fld2"><label>Mã kết nối</label><textarea data-code rows="3" placeholder="Dán mã từ menu Kế hoạch → Mã kết nối cho điện thoại" autocomplete="off" autocapitalize="off" spellcheck="false" style="font-size:12px;font-family:ui-monospace,monospace">' + '</textarea><div class="muted">' + (conn ? 'Đang dùng một mã. Dán mã mới để thay.' : 'Chưa kết nối.') + '</div></div>' +
      '<div class="btnrow"><button type="button" class="alt" data-act="connect">Kết nối</button><button type="button" class="act" data-act="push"' + (conn ? '' : ' disabled') + '>Đồng bộ ngay</button></div><div class="err" data-msg role="status"></div>' +
      '<label class="chk" style="margin-top:6px"><input type="checkbox" data-auto ' + (app.autoSync() ? 'checked' : '') + '> Tự đồng bộ sau mỗi lần thay đổi (khi có mạng)</label>' +
      '<div class="btnrow"><button type="button" class="alt" data-act="restore"' + (conn ? '' : ' disabled') + '>Khôi phục từ Sheet</button></div><div class="muted">Khôi phục thay toàn bộ dữ liệu trong máy bằng bản sao lưu đầy đủ trên Sheet. Dùng khi đổi máy hoặc mất dữ liệu.</div></div>' +
      '<div class="paper"><h2>Thiết lập</h2><div class="two"><div class="fld2"><label>Một khối (phút)</label><select data-set="slotMinutes">' + [15, 20, 30, 45, 60].map((m) => '<option' + (st.slotMinutes === m ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></div><div class="fld2"><label>Tối rảnh từ (mặc định)</label><select data-set="defaultFreeFrom">' + ['20:00', '21:00', '22:00', '23:00'].map((t) => '<option' + (st.defaultFreeFrom === t ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div></div><div class="muted">Đổi độ dài khối chỉ áp dụng cho việc tạo hoặc sửa từ nay về sau.</div>' +
      '<div class="two" style="margin-top:8px"><div class="fld2"><label>Ngưỡng đạt công ty mặc định (%)</label><input type="number" data-th="company" min="1" max="100" value="' + Math.round(st.thresholds.company * 100) + '"></div><div class="fld2"><label>Ngưỡng đạt cá nhân mặc định (%)</label><input type="number" data-th="personal" min="1" max="100" value="' + Math.round(st.thresholds.personal * 100) + '"></div></div><div class="muted">Áp dụng cho chu kỳ tạo mới. Chu kỳ đang chạy sửa ở tab 12 tuần.</div>' +
      '<div class="fld2" style="margin-top:8px"><label>Mở app vào</label><select data-home><option value="plan">Kế hoạch (Hôm nay)</option><option value="spend">Chi tiêu</option></select></div></div>' +
      '<div class="paper"><h2>Nhắc việc</h2><p class="muted">Thông báo đúng giờ làm việc sẽ có khi đóng gói thành app Android (APK). Bản chạy trên trình duyệt chưa gửi được thông báo nền một cách đáng tin cậy.</p></div>';
    body.innerHTML = ''; body.appendChild(box);
    box.querySelector('[data-home]').value = localStorage.getItem('ct.home') || 'plan';
    const msg = (t, ok) => { const m = box.querySelector('[data-msg]'); m.textContent = t; m.style.color = ok ? 'var(--acc)' : 'var(--bad)'; };
    delegate(box, 'click', {
      export: () => {
        const blob = new Blob([serialize(store)], { type: 'application/json' }), a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = backupFileName(); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
        markBackedUp(store); toast('Đã tạo file ' + a.download); app.sheet.refresh();
      },
      import: () => box.querySelector('[data-file]').click(),
      connect: async () => {
        const c = sync.parseConnection(box.querySelector('[data-code]').value);
        if (!c) return msg('Mã không đúng. Mã có dạng https://script.google.com/.../exec#khóa', false);
        msg('Đang kiểm tra…', true);
        try { await sync.ping(c); app.setConn(c); msg('Kết nối được. Bấm Đồng bộ ngay để gửi dữ liệu.', true); box.querySelector('[data-act=push]').disabled = false; box.querySelector('[data-act=restore]').disabled = false; }
        catch (e) { msg(e.message, false); }
      },
      push: async () => { msg('Đang đồng bộ…', true); try { const r = await app.push(true); if (r === null) { msg('Đang có một lần đồng bộ khác chạy. Đợi khoảng 2 phút rồi bấm lại, hoặc đóng hẳn app và mở lại.', false); return; } msg('Đã đồng bộ' + (r ? ': nhận ' + r.changedPhone + ' thay đổi từ Sheet' + (r.rejected.length ? ', ' + r.rejected.length + ' dòng bị từ chối' : '') : '') + '.', !(r && r.rejected.length)); } catch (e) { msg(e.message, false); } },
      undo: async () => { if (!(await confirmBox('Đưa dữ liệu trong máy về trạng thái trước lần nhận thay đổi từ Sheet gần nhất? Lần đồng bộ sau sẽ đẩy bản này lên Sheet.', 'Hoàn tác', true))) return; try { await sync.undoLastSync(store); app.refresh(); toast('Đã hoàn tác'); app.sheet.refresh(); } catch (e) { toast(e.message); } },
      restore: async () => {
        if (!(await confirmBox('Thay TOÀN BỘ dữ liệu kế hoạch trong máy bằng bản trên Google Sheet?\nDữ liệu hiện tại sẽ mất nếu chưa sao lưu.', 'Khôi phục', true))) return;
        msg('Đang tải…', true);
        try { const c = await sync.restore(store, app.conn()); app.refresh(); msg('Đã khôi phục: ' + c.tasksDay + ' việc ngày, ' + c.goals + ' mục tiêu.', true); app.sheet.refresh(); } catch (e) { msg(e.message, false); }
      }
    });
    box.querySelector('[data-file]').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const obj = parseBackup(await f.text()), s = summary(obj);
        if (!(await confirmBox('Nhập file sao lưu (' + s.cycles + ' chu kỳ, ' + s.goals + ' mục tiêu, ' + s.tasksDay + ' việc ngày) sẽ thay TOÀN BỘ dữ liệu hiện tại. Tiếp tục?', 'Nhập', true))) { e.target.value = ''; return; }
        await store.importAll(obj); app.refresh(); toast('Đã nhập dữ liệu'); app.sheet.refresh();
      } catch (err) { toast(err.message); }
      e.target.value = '';
    });
    box.querySelector('[data-auto]').addEventListener('change', (e) => app.setAutoSync(e.target.checked));
    box.querySelector('[data-home]').addEventListener('change', (e) => localStorage.setItem('ct.home', e.target.value));
    box.addEventListener('change', (e) => {
      const t = e.target;
      try {
        if (t.dataset.set) { store.saveSettings({ [t.dataset.set]: t.dataset.set === 'slotMinutes' ? +t.value : t.value }); app.refresh(); }
        if (t.dataset.th) { const th = Object.assign({}, store.settings().thresholds, { [t.dataset.th]: +t.value / 100 }); store.saveSettings({ thresholds: th }); }
      } catch (err) { toast(err.message); }
    });
  }, 'detail');
}
