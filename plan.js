// Kế hoạch 12 tuần: kết nối riêng, hàng chờ riêng, tách biệt hoàn toàn với chi tiêu.
// Dùng các hàm chung của index.html: $, show, say, esc, today, pad, fmtD, newId.
var Plan = (function () {
  var K = { conn: 'pl.conn', q: 'pl.queue', st: 'pl.state', noauto: 'pl.noauto' };
  var C_PURPLE = '#534AB7', C_LIGHT = '#AFA9EC', C_GREY = '#d9dcda';
  var flushing = false, lastFetch = 0, curSub = 'hom', editing = null, busyTick = {};

  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function conn() { return load(K.conn, null); }
  function parseCode(code) {
    var s = String(code || '').trim(), i = s.lastIndexOf('#');
    if (i < 0) return null;
    var url = s.slice(0, i).trim(), key = s.slice(i + 1).trim();
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url) || !/^[A-Za-z0-9]{16,}$/.test(key)) return null;
    return { url: url, key: key };
  }
  async function call(action, payload) {
    var c = conn();
    if (!c) { var e0 = new Error('noconn'); e0.noconn = true; throw e0; }
    var res;
    try {
      res = await fetch(c.url, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({}, payload, { key: c.key, action: action })) });
    } catch (e) { var en = new Error('network'); en.network = true; throw en; }
    try { return await res.json(); } catch (e) { var eb = new Error('bad_response'); eb.bad = true; throw eb; }
  }

  // ---------- trạng thái + áp dụng thao tác đang chờ (để bấm là thấy ngay, không chờ mạng) ----------
  function cached() { return load(K.st, null); }
  function planOf(st) { return st.tactics.filter(function (t) { return t.active && t.kind === 'Lặp' && t.perWeek > 0; }); }
  function applyOp(st, op) {
    var t = st.tactics.filter(function (x) { return x.code === op.tactic; })[0];
    if (op.op === 'log') {
      if (!t) return;
      var inWeek = st.cycle.week >= 1 && st.cycle.week <= st.cycle.weeks && op.date >= st.cycle.weekStart && dayDiff(st.cycle.weekStart, op.date) <= 6;
      if (op.date === st.cycle.today) { t.doneToday = true; t.todayLogId = op.id; }
      if (inWeek) { t.weekDone++; st.weekLogs.push({ id: op.id, date: op.date, tactic: op.tactic, time: op.time || '' }); }
      if (t.kind === 'Một lần') t.onceDone = true;
    } else if (op.op === 'unlog') {
      var hit = st.weekLogs.filter(function (l) { return l.id === op.id; })[0];
      if (hit) { st.weekLogs = st.weekLogs.filter(function (l) { return l.id !== op.id; }); var tt = st.tactics.filter(function (x) { return x.code === hit.tactic; })[0]; if (tt) { tt.weekDone = Math.max(0, tt.weekDone - 1); if (tt.todayLogId === op.id) { tt.doneToday = false; tt.todayLogId = ''; } } }
      else st.tactics.forEach(function (x) { if (x.todayLogId === op.id) { x.doneToday = false; x.todayLogId = ''; if (x.kind === 'Một lần') x.onceDone = false; } });
    }
  }
  function withQueue(st) {
    var c = JSON.parse(JSON.stringify(st));
    load(K.q, []).forEach(function (op) { applyOp(c, op); });
    return c;
  }
  function weekScore(st) {
    var rec = planOf(st), plan = 0, done = 0;
    rec.forEach(function (t) { plan += t.perWeek; done += Math.min(t.weekDone, t.perWeek); });
    return { plan: plan, done: done, pct: plan ? done / plan : null };
  }

  // ---------- gửi hàng chờ ----------
  async function flush() {
    if (flushing || !conn()) return;
    flushing = true;
    try {
      for (;;) {
        var q = load(K.q, []), op = q[0];
        if (!op) break;
        var r;
        try { r = await call(op.op, op); } catch (e) { break; }
        if (r && (r.ok || (r.error && r.error.indexOf('Không có chiến thuật') === 0))) {
          var cs = cached(); if (cs && r.ok) { applyOp(cs.data, op); save(K.st, cs); }   // ghi vào bản lưu để giao diện không bị "quay lại" khi hàng chờ trống
          var cur = load(K.q, []); cur.shift(); save(K.q, cur);
        }
        else break;
      }
    } finally { flushing = false; }
    renderNet();
  }

  async function refresh(force) {
    if (!conn()) { render(); return; }
    if (!force && Date.now() - lastFetch < 15000) { render(); return; }
    lastFetch = Date.now();
    var btn = $('plRefresh');
    btn.disabled = true; btn.classList.add('busy'); btn.textContent = 'Đang tải';
    try {
      await flush();
      var d = await call('state', { date: today() });
      if (d && d.ok) { save(K.st, { at: Date.now(), data: d }); autoTick(); }
      else render(d && d.error === 'auth' ? 'Khóa kế hoạch không đúng. Lấy lại mã từ menu Kế hoạch. ' : ((d && d.error) || 'Chưa tải được. ') + ' ');
    } catch (e) { render(e.network ? 'Không có mạng, đang hiện bản đã tải trước. ' : 'Chưa tải được. '); }
    await new Promise(function (r) { setTimeout(r, 400); });
    btn.disabled = false; btn.classList.remove('busy'); btn.textContent = 'Tải lại';
    render(); renderNet();
  }

  function renderNet() {
    var n = $('pnet'), on = navigator.onLine !== false, c = conn(), pend = load(K.q, []).length;
    n.textContent = !c ? 'Chưa kết nối' : (!on ? 'Offline' : (pend ? 'Chờ gửi ' + pend : 'Online'));
    n.className = 'pill ' + (!c ? 'off' : (!on || pend ? 'off' : 'on'));
  }

  // ---------- tích / bỏ tích ----------
  function tick(code, on) {
    var st = cached(); if (!st) return;
    var t = st.data.tactics.filter(function (x) { return x.code === code; })[0]; if (!t) return;
    var q = load(K.q, []), now = new Date();
    if (on) {
      var op = { op: 'log', id: newId(), date: today(), time: pad(now.getHours()) + ':' + pad(now.getMinutes()), tactic: code, minutes: t.minutes || 0 };
      q.push(op); save(K.q, q);
      var na = load(K.noauto, {}); delete na[code + '|' + today()]; save(K.noauto, na);
    } else {
      var eff = withQueue(st.data).tactics.filter(function (x) { return x.code === code; })[0];
      var id = eff && eff.todayLogId; if (!id) return;
      var inQ = q.some(function (o) { return o.op === 'log' && o.id === id; });
      if (inQ) q = q.filter(function (o) { return o.id !== id; }); else q.push({ op: 'unlog', id: id, tactic: code });
      save(K.q, q);
      var nb = load(K.noauto, {}); nb[code + '|' + today()] = 1; save(K.noauto, nb);
    }
    render(); renderNet(); flush().then(function () { refresh(true); });
  }

  /** Chiến thuật đặt "Tự động = chi tiêu": tự tích khi trong ngày có khoản chi (đọc từ dữ liệu trong máy, không gọi sang sheet chi tiêu). */
  function autoTick() {
    var st = cached(); if (!st) return;
    var d = today(), eff = withQueue(st.data), na = load(K.noauto, {});
    var spent = core.history().some(function (h) { return h.date === d && !h.fund; }) || core.queue().some(function (x) { return x.date === d && !x.fund && !x.alloc && x.status !== 'failed'; });
    if (!spent) return;
    var q = load(K.q, []), changed = false;
    eff.tactics.forEach(function (t) {
      if (t.auto === 'chi tiêu' && t.active && !t.doneToday && !na[t.code + '|' + d] && t.kind === 'Lặp') { q.push({ op: 'log', id: 'auto-' + t.code + '-' + d, date: d, time: '', tactic: t.code, minutes: 0 }); changed = true; }
    });
    if (changed) { save(K.q, q); render(); flush().then(render); }
  }

  // ---------- Hôm nay ----------
  function sortKey(t) { return t.time ? '0' + t.time : '1'; }
  function todayItems(eff) {
    var d = eff.cycle.today, out = [];
    eff.tactics.forEach(function (t) {
      if (!t.active) return;
      if (t.kind === 'Một lần') {
        if (t.onceDone && !t.doneToday) return;
        if (t.doneToday || !t.date || t.date <= d) out.push(t);
        return;
      }
      if (eff.cycle.week < 1 || eff.cycle.week > eff.cycle.weeks) return;
      if (t.doneToday || t.weekDone < t.perWeek) out.push(t);
    });
    var open = out.filter(function (t) { return !t.doneToday; }).sort(function (a, b) { return sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0; });
    var done = out.filter(function (t) { return t.doneToday; });
    return open.concat(done);
  }
  function goalName(st, code) { var g = st.goals.filter(function (x) { return x.code === code; })[0]; return g ? g.name : ''; }
  function sub(st, t) {
    var p = [];
    var g = goalName(st, t.goal); if (g) p.push(g);
    if (t.time) p.push(t.time); if (t.minutes) p.push(t.minutes + ' phút');
    if (t.kind === 'Lặp') p.push('tuần ' + Math.min(t.weekDone, t.perWeek) + '/' + t.perWeek); else if (t.date) p.push('hạn ' + fmtD(t.date));
    return p.join(' · ');
  }
  function renderHome(note) {
    var c = cached(), head = $('plHead'), nx = $('plNext'), ls = $('plList');
    head.innerHTML = nx.innerHTML = ls.innerHTML = '';
    if (!conn()) { head.innerHTML = '<div class="card"><b>Chưa kết nối kế hoạch</b><div class="hint">Dán mã kết nối kế hoạch ở khung phía trên (bấm ⚙ nếu chưa thấy).</div></div>'; $('plAt').textContent = ''; return; }
    if (!c) { head.innerHTML = '<div class="card hint">' + esc(note || 'Đang tải kế hoạch...') + '</div>'; return; }
    var st = withQueue(c.data), cy = st.cycle, sc = weekScore(st), ph = '';
    if (cy.week === 0) ph = 'Chu kỳ bắt đầu sau ' + cy.daysToStart + ' ngày (' + fmtD(cy.start) + ')';
    else if (cy.week > cy.weeks) ph = cy.week === cy.weeks + 1 ? 'Tuần 13 · tổng kết và nghỉ' : 'Chu kỳ đã kết thúc';
    else ph = 'Tuần ' + cy.week + ' / ' + cy.weeks;
    var pct = sc.pct === null ? null : Math.round(sc.pct * 100), need = sc.plan ? Math.max(0, Math.ceil(cy.threshold * sc.plan - 1e-9) - sc.done) : 0;
    head.innerHTML = '<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><b>' + esc(cy.name) + '</b><span class="hint">' + esc(ph) + '</span></div>' +
      (pct === null ? '' : '<div style="display:flex;align-items:baseline;gap:8px;margin-top:6px"><span style="font-size:28px;font-weight:700">' + pct + '%</span><span class="hint">điểm tuần này · cần ≥ ' + Math.round(cy.threshold * 100) + '%</span></div><div class="bar" style="margin:8px 0 4px"><i style="width:' + Math.min(100, pct) + '%"></i></div><div class="hint">' + (need ? 'Còn ' + need + ' lần nữa để đạt ngưỡng tuần.' : 'Đã đạt ngưỡng tuần này.') + '</div>') + '</div>';
    var items = todayItems(st), open = items.filter(function (t) { return !t.doneToday; });
    if (!items.length) { ls.innerHTML = '<div class="hint">' + (cy.week === 0 ? 'Chưa đến chu kỳ. Bạn có thể thêm mục tiêu và chiến thuật ở tab Mục tiêu.' : 'Hôm nay không có việc nào.') + '</div>'; }
    if (open.length) {
      var n = open[0];
      nx.innerHTML = '<div class="nextcard"><div class="k">Việc tiếp theo' + (n.time ? ' · ' + esc(n.time) : '') + '</div><div class="t">' + esc(n.name) + '</div><div class="s">' + esc(sub(st, n)) + '</div><button type="button" data-c="' + esc(n.code) + '">Xong</button></div>';
      nx.querySelector('button').onclick = function () { tick(n.code, true); };
    } else if (items.length) nx.innerHTML = '<div class="card"><b>Hôm nay đã xong hết các việc.</b></div>';
    items.forEach(function (t) {
      var d = document.createElement('div'); d.className = 'task' + (t.doneToday ? ' done' : '');
      d.innerHTML = '<div class="bx">' + (t.doneToday ? '✓' : '') + '</div><div style="flex:1;min-width:0"><div class="tt">' + esc(t.name) + '</div><div class="ss">' + esc(sub(st, t)) + (t.auto ? ' · tự tích khi có chi tiêu' : '') + '</div></div>';
      d.onclick = function () { tick(t.code, !t.doneToday); };
      ls.appendChild(d);
    });
    var full = st.tactics.filter(function (t) { return t.active && t.kind === 'Lặp' && !t.doneToday && t.weekDone >= t.perWeek && cy.week >= 1 && cy.week <= cy.weeks; }).length;
    if (full) { var f = document.createElement('div'); f.className = 'hint'; f.style.marginTop = '8px'; f.textContent = full + ' chiến thuật đã đủ số lần tuần này, không hiện ở đây.'; ls.appendChild(f); }
    $('plAt').textContent = (note || '') + 'Cập nhật ' + new Date(c.at).toLocaleTimeString('vi-VN') + (load(K.q, []).length ? ' · ' + load(K.q, []).length + ' thao tác chờ gửi' : '');
  }

  // ---------- Tuần ----------
  var DOW = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  function renderWeek() {
    var c = cached(), el = $('plWeek'); el.innerHTML = '';
    if (!c) { el.innerHTML = '<div class="hint">Chưa có dữ liệu. Mở tab Hôm nay để tải.</div>'; return; }
    var st = withQueue(c.data), cy = st.cycle;
    if (cy.week < 1 || cy.week > cy.weeks) { el.innerHTML = '<div class="hint">Chưa trong 12 tuần thực hiện.</div>'; return; }
    var sc = weekScore(st), days = [];
    for (var i = 0; i < 7; i++) { var dt = new Date(Date.parse(cy.weekStart + 'T00:00:00Z') + i * 864e5).toISOString().slice(0, 10); days.push(dt); }
    var h = '<b>Tuần ' + cy.week + '</b> <span class="hint">' + fmtD(days[0]) + ' – ' + fmtD(days[6]) + (sc.pct === null ? '' : ' · ' + Math.round(sc.pct * 100) + '%') + '</span><div class="wk" style="margin-top:10px"><span></span>' +
      days.map(function (d, i) { return '<span class="h' + (d === cy.today ? ' t' : '') + '">' + DOW[i] + '</span>'; }).join('') + '<span></span>';
    planOf(st).forEach(function (t) {
      h += '<span>' + esc(t.name) + '</span>' + days.map(function (d) {
        var on = st.weekLogs.some(function (l) { return l.tactic === t.code && l.date === d; });
        return '<span class="c' + (on ? ' d' : '') + (d === cy.today ? ' t' : '') + '"></span>';
      }).join('') + '<span class="hint" style="text-align:right">' + Math.min(t.weekDone, t.perWeek) + '/' + t.perWeek + '</span>';
    });
    el.innerHTML = h + '</div>' + (planOf(st).length ? '' : '<div class="hint">Chưa có chiến thuật lặp nào. Thêm ở tab Mục tiêu.</div>');
  }

  // ---------- 12 tuần ----------
  function renderW12() {
    var c = cached(), ch = $('plChart'), ls = $('plWeeks'); ch.innerHTML = ls.innerHTML = '';
    if (!c) { ch.innerHTML = '<div class="hint">Chưa có dữ liệu.</div>'; return; }
    var st = withQueue(c.data), cy = st.cycle, sc = st.scores.slice(), W = 340, H = 180, pl = 30, pb = 22, pt = 8, n = cy.weeks;
    if (cy.week >= 1 && cy.week <= n) { var cur = weekScore(st); sc[cy.week - 1] = cur.pct; }
    var slot = (W - pl - 6) / n, y = function (v) { return pt + (H - pt - pb) * (1 - Math.min(1, v)); }, g = '';
    [0, 0.5, 1].forEach(function (v) { g += '<line x1="' + pl + '" x2="' + (W - 6) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#e8ebe9"/><text x="' + (pl - 4) + '" y="' + (y(v) + 3) + '" text-anchor="end">' + Math.round(v * 100) + '%</text>'; });
    g += '<line x1="' + pl + '" x2="' + (W - 6) + '" y1="' + y(cy.threshold) + '" y2="' + y(cy.threshold) + '" stroke="#c0392b" stroke-dasharray="4 3"/>';
    sc.forEach(function (v, i) {
      var x = pl + slot * i + 3;
      if (v !== null) g += '<rect x="' + x.toFixed(1) + '" y="' + y(v).toFixed(1) + '" width="' + (slot - 6).toFixed(1) + '" height="' + Math.max(1, y(0) - y(v)).toFixed(1) + '" rx="2" fill="' + (v >= cy.threshold ? C_PURPLE : C_LIGHT) + '"/>';
      g += '<text x="' + (x + (slot - 6) / 2).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle"' + (i + 1 === cy.week ? ' style="font-weight:700;fill:#534AB7"' : '') + '>' + (i + 1) + '</text>';
    });
    ch.innerHTML = '<div class="hint" style="margin:0 0 6px">Điểm từng tuần · đường đỏ là ngưỡng ' + Math.round(cy.threshold * 100) + '%</div><svg viewBox="0 0 ' + W + ' ' + H + '" role="img">' + g + '</svg><div class="leg" style="font-size:12px;color:var(--mut);margin-top:4px">Tuần 13 dùng để tổng kết và lập chu kỳ mới.</div>';
    var ok = sc.filter(function (v) { return v !== null && v >= cy.threshold; }).length, done = sc.filter(function (v) { return v !== null; }).length;
    ls.appendChild(row('Tuần đạt ngưỡng', ok + ' / ' + done));
    var avg = done ? sc.reduce(function (a, v) { return a + (v || 0); }, 0) / done : null; ls.appendChild(row('Điểm trung bình', avg === null ? '—' : Math.round(avg * 100) + '%'));
    ls.appendChild(row('Chu kỳ', fmtD(cy.start) + ' → ' + fmtD(cy.end)));
    if (cy.vision) { var v = document.createElement('div'); v.className = 'hint'; v.style.marginTop = '8px'; v.textContent = 'Tầm nhìn: ' + cy.vision; ls.appendChild(v); }
  }

  // ---------- Mục tiêu ----------
  function field(id, label, val, type, extra) { return '<div class="fld"><label for="' + id + '">' + label + '</label><input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '"' + (extra || '') + '></div>'; }
  function renderGoals() {
    var c = cached(), cy = $('plCycle'), gs = $('plGoals'), fm = $('plForm'); cy.innerHTML = gs.innerHTML = fm.innerHTML = '';
    if (!c) { cy.innerHTML = '<div class="hint">Chưa có dữ liệu. Mở tab Hôm nay để tải.</div>'; return; }
    var st = withQueue(c.data), cc = st.cycle;
    cy.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b>' + esc(cc.name) + '</b><button class="small" type="button" id="plEditCycle">Sửa chu kỳ</button></div><div class="hint">' + fmtD(cc.start) + ' → ' + fmtD(cc.end) + ' · ngưỡng ' + Math.round(cc.threshold * 100) + '%</div>' + (cc.vision ? '<div style="margin-top:6px;font-size:14px">' + esc(cc.vision) + '</div>' : '');
    $('plEditCycle').onclick = function () { editing = { kind: 'cycle' }; renderForm(st); };
    st.goals.forEach(function (g) {
      var d = document.createElement('div'); d.className = 'card';
      var pct = g.target ? Math.max(0, Math.min(100, Math.round(g.current / g.target * 100))) : 0;
      var h = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>' + esc(g.name) + '</b><button class="small" type="button" data-g="' + esc(g.code) + '">Sửa</button></div><div class="hint">' + esc([g.area, g.metric].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="bar" style="margin:8px 0 2px"><i style="width:' + pct + '%"></i></div><div class="hint">' + g.current + ' / ' + g.target + ' (' + pct + '%)</div>';
      st.tactics.filter(function (t) { return t.goal === g.code; }).forEach(function (t) {
        h += '<div class="li"><div class="l" style="' + (t.active ? '' : 'color:var(--mut);text-decoration:line-through') + '">' + esc(t.name) + '<div class="hint" style="margin:0">' + esc(t.kind === 'Lặp' ? t.perWeek + ' lần/tuần' + (t.time ? ' · ' + t.time : '') : 'một lần' + (t.date ? ' · ' + fmtD(t.date) : '')) + '</div></div><div class="r"><button class="small" type="button" data-t="' + esc(t.code) + '">Sửa</button></div></div>';
      });
      h += '<button class="small" type="button" data-addt="' + esc(g.code) + '" style="margin-top:8px">+ Chiến thuật</button>';
      d.innerHTML = h; gs.appendChild(d);
    });
    var other = st.tactics.filter(function (t) { return !t.goal || !st.goals.some(function (g) { return g.code === t.goal; }); });
    if (other.length) { var o = document.createElement('div'); o.className = 'card'; o.innerHTML = '<b>Việc khác</b>' + other.map(function (t) { return '<div class="li"><div class="l">' + esc(t.name) + '</div><div class="r"><button class="small" type="button" data-t="' + esc(t.code) + '">Sửa</button></div></div>'; }).join(''); gs.appendChild(o); }
    var add = document.createElement('div'); add.innerHTML = '<button class="small" type="button" id="plAddG">+ Mục tiêu</button> <button class="small" type="button" id="plAddT">+ Việc / chiến thuật</button>'; gs.appendChild(add);
    gs.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { editing = { kind: 'goal', code: b.dataset.g }; renderForm(st); }; });
    gs.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { editing = { kind: 'tactic', code: b.dataset.t }; renderForm(st); }; });
    gs.querySelectorAll('[data-addt]').forEach(function (b) { b.onclick = function () { editing = { kind: 'tactic', code: '', goal: b.dataset.addt }; renderForm(st); }; });
    $('plAddG').onclick = function () { editing = { kind: 'goal', code: '' }; renderForm(st); };
    $('plAddT').onclick = function () { editing = { kind: 'tactic', code: '', goal: '' }; renderForm(st); };
    if (editing) renderForm(st);
  }
  function renderForm(st) {
    var fm = $('plForm'), e = editing; if (!e) { fm.innerHTML = ''; return; }
    var h = '<div class="card" style="border-color:var(--acc)">';
    if (e.kind === 'goal') {
      var g = st.goals.filter(function (x) { return x.code === e.code; })[0] || { name: '', area: '', metric: '', current: 0, target: 100, why: '' };
      h += '<b>' + (e.code ? 'Sửa mục tiêu' : 'Mục tiêu mới') + '</b>' + field('fGn', 'Tên mục tiêu', g.name) + field('fGa', 'Lĩnh vực', g.area) + field('fGm', 'Chỉ số đo kết quả', g.metric) +
        '<div class="row">' + field('fGc', 'Hiện tại', g.current, 'number', ' step="any"') + field('fGt', 'Đích', g.target, 'number', ' step="any"') + '</div>' + field('fGw', 'Vì sao quan trọng', g.why);
    } else if (e.kind === 'tactic') {
      var t = st.tactics.filter(function (x) { return x.code === e.code; })[0] || { name: '', goal: e.goal || '', kind: 'Lặp', perWeek: 3, time: '', minutes: 30, date: '', active: true, auto: '' };
      h += '<b>' + (e.code ? 'Sửa chiến thuật' : 'Chiến thuật mới') + '</b>' + field('fTn', 'Tên', t.name) +
        '<div class="fld"><label for="fTg">Thuộc mục tiêu</label><select id="fTg"><option value="">(không thuộc mục tiêu nào)</option>' + st.goals.map(function (g) { return '<option value="' + esc(g.code) + '"' + (g.code === t.goal ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="fld"><label for="fTk">Kiểu</label><select id="fTk"><option value="Lặp"' + (t.kind === 'Lặp' ? ' selected' : '') + '>Lặp mỗi tuần (tính điểm)</option><option value="Một lần"' + (t.kind === 'Một lần' ? ' selected' : '') + '>Một lần (không tính điểm)</option></select></div>' +
        '<div class="row">' + field('fTp', 'Số lần mỗi tuần', t.perWeek, 'number', ' min="1" max="14"') + field('fTm', 'Phút dự kiến', t.minutes, 'number') + '</div>' +
        '<div class="row">' + field('fTt', 'Khung giờ (06:30)', t.time, 'text', ' placeholder="tùy chọn"') + field('fTd', 'Ngày (việc một lần)', t.date, 'date') + '</div>' +
        '<label class="chk" style="margin:4px 0"><input type="checkbox" id="fTa"' + (t.active ? ' checked' : '') + '> Đang dùng</label><br><label class="chk" style="margin:4px 0 8px"><input type="checkbox" id="fTx"' + (t.auto === 'chi tiêu' ? ' checked' : '') + '> Tự tích khi trong ngày có ghi chi tiêu</label>';
    } else {
      h += '<b>Sửa chu kỳ</b>' + field('fCn', 'Tên chu kỳ', st.cycle.name) + field('fCs', 'Bắt đầu (phải là Thứ 2)', st.cycle.start, 'date') + field('fCv', 'Tầm nhìn', st.cycle.vision) + field('fCh', 'Ngưỡng đạt mỗi tuần (%)', Math.round(st.cycle.threshold * 100), 'number');
    }
    h += '<div class="row" style="margin-top:6px"><button class="small" type="button" id="plfCancel">Đóng</button><button class="big" type="button" id="plfSave" style="padding:10px;font-size:16px">Lưu</button></div><div id="plfMsg" style="min-height:22px;margin-top:8px;font-size:14px"></div></div>';
    fm.innerHTML = h;
    $('plfCancel').onclick = function () { editing = null; fm.innerHTML = ''; };
    $('plfSave').onclick = function () { saveForm(); };
    fm.scrollIntoView({ block: 'nearest' });
  }
  async function saveForm() {
    var e = editing, p, action, v = function (id) { return $(id).value; }, m = function (t, c) { say('plfMsg', t, c); };
    if (e.kind === 'goal') { action = 'goalSave'; p = { code: e.code, name: v('fGn'), area: v('fGa'), metric: v('fGm'), current: v('fGc'), target: v('fGt'), why: v('fGw') }; }
    else if (e.kind === 'tactic') { action = 'tacticSave'; p = { code: e.code, name: v('fTn'), goal: v('fTg'), kind: v('fTk'), perWeek: v('fTp'), minutes: v('fTm'), time: v('fTt').trim(), date: v('fTd'), active: $('fTa').checked, auto: $('fTx').checked ? 'chi tiêu' : '' }; }
    else { action = 'cycleSet'; p = { name: v('fCn'), start: v('fCs'), vision: v('fCv'), threshold: (parseFloat(v('fCh')) || 0) / 100 }; }
    m('Đang lưu...', '');
    try {
      var r = await call(action, p);
      if (r && r.ok) { editing = null; $('plForm').innerHTML = ''; lastFetch = 0; await refresh(true); }
      else m((r && r.error) || 'Không lưu được', 'bad');
    } catch (err) { m(err.network ? 'Không có mạng. Sửa mục tiêu cần có mạng.' : 'Không lưu được', 'bad'); }
  }

  // ---------- Review ----------
  var revWeek = 0;
  function renderRev() {
    var c = cached(), el = $('plRev'); el.innerHTML = '';
    if (!c) { el.innerHTML = '<div class="hint">Chưa có dữ liệu. Mở tab Hôm nay để tải.</div>'; return; }
    var st = withQueue(c.data), cy = st.cycle, wk = Math.max(1, Math.min(cy.weeks + 1, cy.week || 1));
    if (!revWeek) revWeek = wk;
    var rv = st.reviews[revWeek] || { good: '', block: '', adjust: '' }, sc = revWeek <= cy.weeks ? st.scores[revWeek - 1] : null;
    if (revWeek === cy.week && revWeek <= cy.weeks) sc = weekScore(st).pct;
    var opts = ''; for (var i = 1; i <= cy.weeks + 1; i++) opts += '<option value="' + i + '"' + (i === revWeek ? ' selected' : '') + '>' + (i <= cy.weeks ? 'Tuần ' + i : 'Tuần 13 · tổng kết') + '</option>';
    el.innerHTML = '<div class="fld"><label for="rvW">Tuần</label><select id="rvW">' + opts + '</select></div>' +
      '<div class="hint" style="margin:-4px 0 10px">' + (sc === null || sc === undefined ? 'Chưa có điểm cho tuần này.' : 'Điểm tuần: ' + Math.round(sc * 100) + '% (ngưỡng ' + Math.round(cy.threshold * 100) + '%)') + '</div>' +
      '<div class="fld"><label for="rvG">Điều gì đã làm tốt?</label><textarea id="rvG" rows="3" style="font-family:inherit;font-size:15px">' + esc(rv.good) + '</textarea></div>' +
      '<div class="fld"><label for="rvB">Điều gì cản trở?</label><textarea id="rvB" rows="3" style="font-family:inherit;font-size:15px">' + esc(rv.block) + '</textarea></div>' +
      '<div class="fld"><label for="rvA">Tuần sau chỉnh gì?</label><textarea id="rvA" rows="3" style="font-family:inherit;font-size:15px">' + esc(rv.adjust) + '</textarea></div>' +
      '<button class="big" type="button" id="rvS">Lưu review</button><div id="rvM" style="min-height:22px;margin-top:8px;font-size:14px"></div>';
    $('rvW').onchange = function () { revWeek = +$('rvW').value; renderRev(); };
    $('rvS').onclick = async function () {
      say('rvM', 'Đang lưu...', '');
      try {
        var r = await call('reviewSave', { week: revWeek, good: $('rvG').value, block: $('rvB').value, adjust: $('rvA').value });
        if (r && r.ok) { var cc = cached(); if (cc) { cc.data.reviews[revWeek] = { good: $('rvG').value, block: $('rvB').value, adjust: $('rvA').value }; save(K.st, cc); } say('rvM', 'Đã lưu', 'ok'); }
        else say('rvM', (r && r.error) || 'Không lưu được', 'bad');
      } catch (e) { say('rvM', e.network ? 'Không có mạng. Review cần có mạng để lưu.' : 'Không lưu được', 'bad'); }
    };
  }

  // ---------- điều phối ----------
  function render(note) {
    if (curSub === 'hom') renderHome(note); else if (curSub === 'tuan') renderWeek(); else if (curSub === 'w12') renderW12();
    else if (curSub === 'goal') { if (!editing) renderGoals(); } else if (curSub === 'rev') { if (!document.activeElement || document.activeElement.tagName !== 'TEXTAREA') renderRev(); }
    renderNet();
  }
  function showSub(t) {
    curSub = t; editing = null;
    if (t === 'rev') revWeek = 0;
    autoTick(); render(); refresh(false);
  }

  // kết nối
  $('plConnect').onclick = async function () {
    var c = parseCode($('plCode').value), m = function (t, cl) { var e = $('plcMsg'); e.className = cl || ''; e.textContent = t; };
    if (!c) return m('Mã không đúng. Mã có dạng https://script.google.com/.../exec#khóa', 'bad');
    save(K.conn, c); m('Đang kiểm tra...', '');
    try {
      var r = await call('ping', {});
      if (r && r.ok) { m('Đã kết nối', 'ok'); $('plCode').value = ''; show($('plConnCard'), false); lastFetch = 0; refresh(true); }
      else if (r && r.error === 'auth') m('Khóa không đúng. Lấy lại mã từ menu Kế hoạch.', 'bad');
      else m('Không kết nối được: ' + ((r && r.error) || 'lỗi không rõ'), 'bad');
    } catch (e) { m(e.network ? 'Không có mạng. Mã đã lưu, thử lại khi có mạng.' : 'Máy chủ trả về dữ liệu lạ. Kiểm tra web app đã đặt "Bất kỳ ai" và đã triển khai phiên bản mới.', 'bad'); }
    renderNet();
  };
  $('home').value = localStorage.getItem('ct.home') || 'plan';
  $('home').onchange = function () { localStorage.setItem('ct.home', $('home').value); };
  $('plRefresh').onclick = function () { refresh(true); };

  // "thời gian thực": tự tải lại khi mở app / quay lại app, và mỗi 45 giây khi đang xem; mỗi phút sắp xếp lại theo giờ hiện tại
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && curGroup === 'plan') refresh(false); });
  window.addEventListener('online', function () { flush().then(function () { if (curGroup === 'plan') refresh(true); }); });
  window.addEventListener('offline', renderNet);
  setInterval(function () { if (document.visibilityState === 'visible' && curGroup === 'plan') { if (curSub === 'hom') render(); refresh(false); } }, 45000);
  setInterval(function () { if (load(K.q, []).length) flush().then(renderNet); }, 60000);
  renderNet();

  return { conn: conn, show: showSub, refresh: refresh, _call: call, _withQueue: withQueue, _score: weekScore };
})();
