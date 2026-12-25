/* Việc hôm nay (Bảo chốt mẫu 25/12/2026): cửa sổ nổi góc phải dưới ở trang giáo viên và mọi trang quản lý, thu gọn thành nút đen luôn hiện.
   Trang tự nhắc: buổi 7 ngày qua chưa điểm danh, Writing chờ chấm, khoản tiền tới hạn hoặc trễ. Làm xong thì tự mất.
   Việc của Bảo: lưu ở app_settings khoá teacher_todo {items:[{id,t,d: ngày thêm,x: ngày xong}]}; chưa xong thì theo qua ngày sau.
   Mở hay thu gọn nhớ trên từng máy (localStorage.gb_todo), mỗi ngày tự mở một lần. Trang khác gọi GBTodo.refresh() khi vừa làm xong một việc. */
(function () {
  'use strict';
  if (window.top !== window || !window.LMS) return;
  var KEY = 'teacher_todo', LS = 'gb_todo', EX = 'contrast(1.1628) hue-rotate(180deg) invert(1)', PHONE = matchMedia('(max-width:640px)');
  var esc = LMS.esc, pad = function (n) { return String(n).padStart(2, '0'); };
  var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }, today = function () { return ymd(new Date()); };
  var dm = function (k) { return k.slice(8, 10) + '/' + k.slice(5, 7); };
  var DAY = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'], dayName = function (k) { return DAY[new Date(k + 'T00:00:00').getDay()]; };
  var c, root, open = false, ready = false, auto = [], items = [], teach = null, failed = false, at = 0, busy = null, classes = [];

  var css = '#gb-todo{position:relative;z-index:60;font-family:inherit}#gb-todo [hidden]{display:none!important}' +
    '.vhn-w{position:fixed;right:24px;bottom:24px;width:380px;max-height:calc(100dvh - 48px);display:flex;flex-direction:column;border-radius:10px;overflow:hidden;background:#fff;color:#1B1D22;box-shadow:0 2px 6px rgba(22,24,29,.08),0 24px 64px rgba(22,24,29,.24)}' +
    '.vhn-h{flex:none;display:flex;align-items:center;min-height:50px;padding:0 8px 0 20px;background:#16181D;color:#fff}.vhn-h h2{flex:1;margin:0;color:#fff;font-size:16px;font-weight:600;line-height:1.35}' +
    '.vhn-h button{width:40px;height:38px;padding:0;border:0;border-radius:9999px;background:none;color:#B4B9C3;display:grid;place-items:center;cursor:pointer}.vhn-h button:focus-visible{outline:2px solid #E5C16B;outline-offset:-2px}' +
    '.vhn-b{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:14px 20px 0}.vhn-s{margin:0;font-size:13px;color:#5F6B7A}.vhn-b h3{margin:14px 0 2px;font-size:13px;font-weight:600;color:#5F6B7A}' +
    '.vhn-r{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;min-height:48px;padding:4px 0;border:0;border-top:1px solid #ECEBE7;background:none;color:#1B1D22;font-family:inherit;font-size:15px;font-weight:500;line-height:1.35;text-align:left}.vhn-b h3+.vhn-r{border-top:0}' +
    '.vhn-r>span{flex:1;min-width:0;overflow-wrap:anywhere}.vhn-r small{display:block;font-size:13px;font-weight:400;color:#5F6B7A}.vhn-r small.l{color:#B45309}.vhn-r small.r{color:#BE123C}' +
    '.vhn-go{flex:none;height:32px;padding:0 14px;border:1px solid #E6E4DF;border-radius:9999px;background:#fff;color:#1B1D22;font-family:inherit;font-size:13px;font-weight:600;cursor:pointer}' +
    'button.vhn-r{cursor:pointer}.vhn-r i{flex:none;box-sizing:border-box;width:22px;height:22px;border:1.5px solid #7C8593;border-radius:50%;display:grid;place-items:center}.vhn-r i svg{display:none}' +
    '.vhn-r[aria-checked=true]{color:#5F6B7A}.vhn-r[aria-checked=true] .t{text-decoration:line-through}.vhn-r[aria-checked=true] i{background:#067647;border-color:#067647}.vhn-r[aria-checked=true] i svg{display:block}' +
    '.vhn-a{flex:none;display:flex;gap:8px;margin:0;padding:10px 20px 18px}.vhn-a input{flex:1;min-width:0;height:44px;box-sizing:border-box;padding:0 14px;border:0;border-radius:6px;background:#F3F2EF;color:#1B1D22;font-family:inherit;font-size:16px;font-weight:500}.vhn-a input::placeholder{color:#5F6B7A;opacity:1}.vhn-a input:focus{outline:0;box-shadow:inset 0 0 0 1.5px #16181D}' +
    '.vhn-a button{flex:none;height:44px;padding:0 20px;border:0;border-radius:9999px;background:#16181D;color:#fff;font-family:inherit;font-size:15px;font-weight:600;cursor:pointer}' +
    '.vhn-p{position:fixed;right:24px;bottom:24px;display:flex;align-items:center;gap:10px;height:48px;padding:0 12px 0 20px;border:0;border-radius:9999px;background:#16181D;color:#fff;font-family:inherit;font-size:15px;font-weight:600;box-shadow:0 8px 24px rgba(22,24,29,.28);cursor:pointer}.vhn-p:focus-visible{outline:2px solid #E5C16B;outline-offset:2px}' +
    '.vhn-p em{min-width:26px;height:26px;padding:0 6px;box-sizing:border-box;border-radius:9999px;background:#E5C16B;color:#16181D;font-style:normal;font-size:14px;display:grid;place-items:center}' +
    '.vhn-bg{display:none;position:fixed;inset:0;background:rgba(22,24,29,.42)}' +
    '@media(max-width:640px){.vhn-bg{display:block}.vhn-w{left:12px;right:12px;width:auto;top:50%;bottom:auto;transform:translateY(-50%);max-height:calc(100dvh - 32px)}.vhn-p{right:16px;bottom:calc(20px + env(safe-area-inset-bottom))}body.has-todo{padding-bottom:88px!important}body.has-todo main:has(#kho-tabs){padding-bottom:88px!important}body.has-todo .student-table-scroll{padding-bottom:72px!important}}' +
    '@media(min-width:641px) and (max-width:1023px){.vhn-w,.vhn-p{bottom:96px}}@media print{#gb-todo{display:none}}' +
    'html[data-mode="dark"] :is(.vhn-h,.vhn-p){filter:' + EX + '}html[data-mode="dark"] .vhn-bg{background:rgba(255,255,255,.6)}';

  function saved() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } }
  function remember() { try { localStorage.setItem(LS, JSON.stringify({ day: today(), open: open })); } catch (e) { } }
  function mine() { var t = today(); return items.filter(function (x) { return !x.x || x.x === t; }).sort(function (a, b) { return !!a.x - !!b.x; }); }
  function left() { return auto.length + mine().filter(function (x) { return !x.x; }).length; }

  function build() {
    var st = document.createElement('style'); st.id = 'lms-todo-css'; st.textContent = css; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'gb-todo';
    root.innerHTML = '<div class="vhn-bg" data-td="shut" hidden></div><section class="vhn-w" role="dialog" aria-labelledby="vhn-t" hidden><div class="vhn-h"><h2 id="vhn-t">Việc hôm nay</h2><button type="button" data-td="shut" aria-label="Thu gọn" title="Thu gọn"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/></svg></button></div><div class="vhn-b"></div><form class="vhn-a"><input type="text" maxlength="200" autocomplete="off" placeholder="Thêm việc" aria-label="Thêm việc"><button type="submit">Thêm</button></form></section><button type="button" class="vhn-p" data-td="open" aria-expanded="false"></button>';
    document.body.appendChild(root); document.body.classList.add('has-todo');
    root.addEventListener('click', click);
    root.querySelector('form').addEventListener('submit', add);
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { e.stopPropagation(); show(false, true); } });
  }
  function show(on, byUser) {
    open = on; if (byUser) remember();
    root.querySelector('.vhn-w').hidden = root.querySelector('.vhn-bg').hidden = !on;
    var p = root.querySelector('.vhn-p'); p.hidden = on; p.setAttribute('aria-expanded', String(on));
    if (byUser) (on ? root.querySelector('.vhn-h button') : p).focus({ preventScroll: true });
  }
  function paint() {
    var n = left(), t = today(), my = mine(), h = '', b = root.querySelector('.vhn-b');
    root.querySelector('.vhn-p').innerHTML = 'Việc hôm nay' + (n ? '<em>' + n + '</em>' : '');
    root.querySelector('.vhn-p').setAttribute('aria-label', 'Việc hôm nay, còn ' + n + ' việc');
    h = '<p class="vhn-s">' + dayName(t) + ', ' + dm(t) + '. ' + (n ? 'Còn ' + n + ' việc' : 'Hết việc') + (teach && teach.n ? ', ' + teach.n + ' buổi dạy từ ' + teach.at : '') + '</p>';
    if (failed) h += '<p class="vhn-s" style="margin-top:8px;color:#BE123C">Chưa tải đủ, thu gọn rồi mở lại để thử.</p>';
    if (auto.length) h += '<h3>Trang tự nhắc</h3>' + auto.map(function (x, i) { return '<div class="vhn-r"><span>' + esc(x.t) + '<small class="' + (x.c || '') + '">' + esc(x.s) + '</small></span><button type="button" class="vhn-go" data-td="go" data-i="' + i + '" aria-label="' + esc(x.b + ': ' + x.t + ', ' + x.s) + '">' + x.b + '</button></div>'; }).join('');
    if (my.length) h += '<h3>Việc của Bảo</h3>' + my.map(function (x) {
      var old = Math.round((new Date(t + 'T00:00:00') - new Date(x.d + 'T00:00:00')) / 864e5);
      return '<button type="button" class="vhn-r" role="checkbox" aria-checked="' + !!x.x + '" data-td="tick" data-id="' + esc(x.id) + '"><i><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L19 7"/></svg></i><span><span class="t">' + esc(x.t) + '</span>' + (old > 0 && !x.x ? '<small>' + (old === 1 ? 'Từ hôm qua' : 'Từ ' + dm(x.d)) + '</small>' : '') + '</span></button>';
    }).join('');
    var y = b.scrollTop; b.innerHTML = h; b.scrollTop = y;
  }

  /* ---------- Việc của Bảo: đọc bản mới nhất rồi mới sửa, để hai máy không đè nhau; làm lần lượt từng thao tác ---------- */
  var queue = Promise.resolve();
  function change(fn) {
    fn(items); paint();
    queue = queue.then(async function () {
      var r = await c.from('app_settings').select('value').eq('key', KEY).maybeSingle(); if (r.error) throw r.error;
      var t = today(), l = ((r.data && r.data.value && r.data.value.items) || []).filter(function (x) { return !x.x || x.x >= t; });
      fn(l);
      var w = await c.from('app_settings').upsert({ key: KEY, value: { items: l } }); if (w.error) throw w.error;
      items = l; paint();
    }).catch(function (e) { LMS.toast('Chưa lưu được việc: ' + LMS.friendlyError(e)); return refresh(true); });
    return queue;
  }
  function add(e) {
    e.preventDefault();
    var f = root.querySelector('.vhn-a input'), t = f.value.trim(); if (!t) { f.focus(); return; }
    var x = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: t, d: today() };
    f.value = ''; change(function (l) { if (!l.some(function (y) { return y.id === x.id; })) l.push(Object.assign({}, x)); });
    var b = root.querySelector('.vhn-b'); b.scrollTop = b.scrollHeight; f.focus();
  }
  function click(e) {
    var b = e.target.closest('[data-td]'); if (!b) return;
    var k = b.dataset.td;
    if (k === 'open') { show(true, true); refresh(); }
    else if (k === 'shut') show(false, true);
    else if (k === 'go') { var a = auto[+b.dataset.i]; if (a) { if (PHONE.matches) show(false, true); a.go(); } }
    else if (k === 'tick') {
      var id = b.dataset.id, on = b.getAttribute('aria-checked') !== 'true';
      change(function (l) { l.forEach(function (x) { if (x.id === id) { if (on) x.x = today(); else delete x.x; } }); });
      var n = root.querySelector('[data-id="' + id + '"]'); if (n) n.focus({ preventScroll: true });
    }
  }

  /* ---------- Trang tự nhắc ---------- */
  function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  async function attend(date) {
    try { if (!window.LMSAtt) await script('lms-att.js?v=8'); LMSAtt.open({ c: c, classes: classes, date: date }); }
    catch (e) { LMS.toast('Không mở được điểm danh. Kiểm tra mạng rồi thử lại.'); }
  }
  /* cùng trang thì đổi # rồi báo, khác trang thì chuyển trang */
  function go(page, hash) {
    if (location.pathname.split('/').pop() === page) { if (location.hash === hash) history.replaceState(null, '', location.pathname + location.search); location.hash = hash; }
    else location.href = page + hash;
  }
  async function load() {
    var t = today(), d = new Date(); d.setDate(d.getDate() - 7); var from = ymd(d), now = pad(new Date().getHours()) + ':' + pad(new Date().getMinutes());
    var ok = function (r) { if (r.error) throw r.error; return r.data || []; };
    var R = await Promise.all([
      c.from('sessions').select('id,class_id,session_date,start_time,end_time,status').gte('session_date', from).lte('session_date', t).order('session_date').order('start_time').then(ok),
      c.from('classes').select('id,class_code,class_name,is_active').then(ok),
      c.from('class_settings').select('class_id,is_archived').then(ok),
      c.from('students').select('id,class_id').eq('is_active', true).then(ok),
      c.from('writing_submissions').select('assignment_id,student_id').is('reviewed_at', null).then(ok),
      c.from('app_settings').select('key,value').in('key', [KEY, 'tuition_ledger']).then(ok),
      window.GBDue && GBDue.list ? null : script('money-due.js?v=4')
    ]);
    var arch = {}, cls = {}, has = {}, where = {}, set = {};
    R[2].forEach(function (x) { if (x.is_archived) arch[x.class_id] = 1; });
    classes = R[1].map(function (x) { return Object.assign({}, x, { is_archived: !!arch[x.id] }); });
    classes.forEach(function (x) { if (x.is_active && !x.is_archived && !/^00\./.test(x.class_code)) cls[x.id] = x; });
    R[3].forEach(function (x) { has[x.class_id] = 1; where[x.id] = x.class_id; });
    R[5].forEach(function (x) { set[x.key] = x.value; });
    var live = R[0].filter(function (s) { return cls[s.class_id] && ['cancel', 'cancel_free', 'holiday'].indexOf(s.status) < 0; });
    var past = live.filter(function (s) { return has[s.class_id] && (s.session_date < t || String(s.end_time || s.start_time).slice(0, 5) <= now); });
    var att = {}; if (past.length) ok(await c.from('attendance').select('session_id').in('session_id', past.map(function (s) { return s.id; }))).forEach(function (a) { att[a.session_id] = 1; });
    var out = past.filter(function (s) { return !att[s.id]; }).map(function (s) { return { t: 'Điểm danh ' + (cls[s.class_id].class_code), s: (s.session_date === t ? 'Buổi hôm nay' : 'Buổi ' + dayName(s.session_date).toLowerCase() + ', ' + dm(s.session_date)), b: 'Điểm danh', go: function () { attend(s.session_date); } }; });
    var wr = {}; R[4].forEach(function (w) { if (cls[where[w.student_id]]) wr[w.assignment_id + '|' + w.student_id] = 1; }); var nw = Object.keys(wr).length;
    if (nw) out.push({ t: 'Chấm Writing', s: nw + ' bài đang chờ', b: 'Xem', go: function () { go('teacher.html', '#bai-nop'); } });
    /* tiền: chỉ khoản tới hạn hôm nay hoặc đã trễ; từ 3 khoản thì gom một dòng */
    var money = set.tuition_ledger ? GBDue.list(set.tuition_ledger).filter(function (x) { return x.date <= t; }) : [], fin = function () { go('tuition.html', '#thu-chi'); };
    if (money.length > 2) { var late = money.filter(function (x) { return x.date < t; }).length; out.push({ t: 'Khoản tiền tới hạn', s: money.length + ' khoản' + (late ? ', ' + late + ' khoản đã trễ' : ''), c: late ? 'r' : 'l', b: 'Mở', go: fin }); }
    else money.forEach(function (x) { out.push({ t: (x.out ? 'Trả ' : 'Thu ') + x.name, s: x.date === t ? 'Tới hạn hôm nay' : 'Trễ từ ' + dm(x.date), c: x.date < t && x.out ? 'r' : 'l', b: 'Mở', go: fin }); });
    var td = live.filter(function (s) { return s.session_date === t; }).map(function (s) { return s.start_time.slice(0, 5); }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    auto = out; teach = { n: td.length, at: td[0] }; items = (set[KEY] && set[KEY].items) || [];
  }
  function refresh(force) {
    if (!ready) return Promise.resolve();
    if (busy) return force ? busy.then(function () { return refresh(true); }) : busy;
    if (!force && Date.now() - at < 15000) return Promise.resolve();
    busy = queue.catch(function () { }).then(load).then(function () { failed = false; at = Date.now(); }, function () { failed = true; }).then(function () { busy = null; paint(); });
    return busy;
  }
  async function start() {
    if (ready || !(await LMS.isTeacherNow()) || ready) return;
    ready = true; build(); show(false); paint();
    await refresh(true);
    var s = saved();
    if (!open) { if (s.day !== today()) { if (left()) { show(true); remember(); } } else if (s.open) show(true); }
    var day = today();
    setInterval(function () { if (!document.hidden) { if (today() !== day) { day = today(); refresh(true); } else if (Date.now() - at > 120000) refresh(); } }, 30000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
  }
  function boot() {
    c = LMS.client(); if (!c) return;
    start();
    /* vừa đăng nhập trên trang này; để ngoài callback vì gọi Supabase ngay trong đó dễ bị treo */
    c.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_IN' && !ready) setTimeout(start, 0); });
  }
  window.GBTodo = { refresh: function () { return refresh(true); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
