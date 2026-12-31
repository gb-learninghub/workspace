/* Việc hôm nay (Bảo chốt mẫu 25/12/2026): cửa sổ nổi ở trang giáo viên và mọi trang quản lý; thu gọn thì máy tính là thẻ đen dọc ở mép phải, điện thoại là nút góc phải dưới, luôn hiện.
   Trang tự nhắc: buổi chưa điểm danh hoặc chưa cập nhật (điểm danh ngay trong cửa sổ này), Writing chờ chấm, khoản tiền tới hạn hoặc trễ. Làm xong thì tự mất.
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
  var c, root, open = false, ready = false, auto = [], items = [], teach = null, failed = false, at = 0, busy = null, ed = null, asked = {}, names = {};
  /* ed: buổi đang mở để điểm danh {id, st: trạng thái (move là Đổi lịch, ngày giờ mới ở d, a, b), v: {học viên: điểm danh}, err, sure, busy} */

  var css = '#gb-todo{position:relative;z-index:60;font-family:inherit}#gb-todo [hidden]{display:none!important}' +
    '.vhn-w{position:fixed;right:24px;bottom:24px;width:380px;max-height:calc(100dvh - 48px);display:flex;flex-direction:column;border-radius:10px;overflow:hidden;background:#fff;color:#1B1D22;box-shadow:0 2px 6px rgba(22,24,29,.08),0 24px 64px rgba(22,24,29,.24)}' +
    '.vhn-h{flex:none;display:flex;align-items:center;min-height:50px;padding:0 12px 0 24px;background:#16181D;color:#fff}.vhn-h h2{flex:1;margin:0;color:#fff;font-size:16px;font-weight:600;line-height:1.35}' +
    '.vhn-h button{width:40px;height:38px;padding:0;border:0;border-radius:9999px;background:none;color:#B4B9C3;display:grid;place-items:center;cursor:pointer}.vhn-h button:focus-visible{outline:2px solid #E5C16B;outline-offset:-2px}' +
    '.vhn-b{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:22px 24px 8px}.vhn-s{margin:0;font-size:14px;line-height:1.45;color:#5F6B7A}.vhn-b h3{margin:28px 0 6px;font-size:14px;font-weight:600;color:#5F6B7A}' +
    '.vhn-r{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;min-height:76px;padding:14px 0;border:0;border-top:1px solid #ECEBE7;background:none;color:#1B1D22;font-family:inherit;font-size:16px;font-weight:500;line-height:1.35;text-align:left}.vhn-b h3+.vhn-r{border-top:0}' +
    '.vhn-r>span{flex:1;min-width:0;overflow-wrap:anywhere}.vhn-r small{display:block;margin-top:4px;font-size:14px;font-weight:400;color:#5F6B7A}.vhn-r small.l{color:#B45309}.vhn-r small.r{color:#BE123C}' +
    '.vhn-go{flex:none;min-width:68px;height:36px;padding:0 16px;border:1px solid #E6E4DF;border-radius:9999px;background:#fff;color:#1B1D22;font-family:inherit;font-size:13px;font-weight:600;cursor:pointer}' +
    'button.vhn-r{cursor:pointer}.vhn-r i{flex:none;box-sizing:border-box;width:22px;height:22px;border:1.5px solid #7C8593;border-radius:50%;display:grid;place-items:center}.vhn-r i svg{display:none}' +
    '.vhn-r[aria-checked=true]{color:#5F6B7A}.vhn-r[aria-checked=true] .t{text-decoration:line-through}.vhn-r[aria-checked=true] i{background:#067647;border-color:#067647}.vhn-r[aria-checked=true] i svg{display:block}' +
    '.vhn-e{padding:4px 0 8px}.vhn-sg{display:flex;gap:4px}.vhn-sg button{flex:1 1 auto;height:36px;padding:0 4px;white-space:nowrap;border:0;border-radius:0;background:none;color:var(--c);font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}.vhn-sg [data-v=done]{--c:#067647}.vhn-sg [data-v=makeup]{--c:#1E4FA3}.vhn-sg [data-v=cancel]{--c:#BE123C}.vhn-sg [data-v=move]{--c:#B45309}@media(hover:hover){.vhn-sg button:hover{background:linear-gradient(var(--c),var(--c)) center bottom/24px 3px no-repeat content-box}}.vhn-sg button:focus-visible{outline:2px solid #16181D;outline-offset:-2px}.vhn-sg button[aria-pressed=true]{font-weight:700;background:linear-gradient(var(--c),var(--c)) center bottom/100% 3px no-repeat content-box}' +
    '.vhn-st{display:flex;align-items:center;gap:8px;min-height:60px;border-top:1px solid #ECEBE7;font-size:15px;font-weight:500}.vhn-sg+.vhn-st{border-top:0;margin-top:10px}.vhn-st>span{flex:1;min-width:0;overflow-wrap:anywhere;line-height:1.3}.vhn-c{flex:none;display:flex;gap:8px}' +
    '.vhn-c button{width:36px;height:36px;padding:0;border:0;border-radius:50%;background:#F3F2EF;color:#5F6B7A;font-family:inherit;font-size:15px;font-weight:600;line-height:1;display:grid;place-items:center;cursor:pointer;transition:background-color .15s,color .15s}@media(hover:hover){.vhn-c button:hover{background:#E9E7E1;color:#1B1D22}}.vhn-c button[aria-pressed=true]{color:#fff}.vhn-c [data-v=present][aria-pressed=true]{background:#067647}.vhn-c [data-v=late][aria-pressed=true]{background:#B45309}.vhn-c [data-v=excused][aria-pressed=true]{background:#1E4FA3}.vhn-c [data-v=absent][aria-pressed=true]{background:#BE123C}' +
    '.vhn-n{margin:14px 0 0;font-size:13px;color:#5F6B7A}.vhn-n.r{color:#BE123C}.vhn-f{display:flex;justify-content:flex-end;padding:14px 0 0}.vhn-f .vhn-go{height:36px;padding:0 16px}.vhn-x{padding-bottom:18px}.vhn-x>.vhn-r{position:sticky;top:-22px;z-index:1;background:#fff}.vhn-b h3+.vhn-x>.vhn-r{border-top:0}.vhn-go.ok{background:#16181D;border-color:#16181D;color:#fff}.vhn-go:disabled{opacity:.5}.vhn-w :is(.vhn-b,.vhn-e) button:focus-visible{outline:2px solid #16181D;outline-offset:2px}' +
    '.vhn-pl{display:flex;align-items:center;gap:8px;margin-top:12px;padding:0 14px;border-radius:6px;background:#F3F2EF;font-size:14px;color:#5F6B7A}.vhn-pl:focus-within{box-shadow:inset 0 0 0 1.5px #16181D}.vhn-pl :is(select,input){flex:1;min-width:0;height:44px;padding:0;border:0;outline:0;background:none;color:#1B1D22;font-family:inherit;font-size:16px;font-weight:500}.vhn-pl select{-webkit-appearance:none;appearance:none;padding-right:22px;background:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%235B626E%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E") right center/16px no-repeat}.vhn-pl input::placeholder{color:#5F6B7A;font-weight:400;opacity:1}' +
    '.vhn-ls{margin-top:18px;padding-top:14px;border-top:1px solid #6B6F78}.vhn-ls h4{margin:0;font-size:15px;font-weight:600}.vhn-ls .vhn-n b{display:block;color:#1B1D22;font-size:15px;font-weight:600;overflow-wrap:anywhere}' +
    '.vhn-dd{width:100%;height:44px;border:0;font-family:inherit;text-align:left;cursor:pointer}.vhn-dd b{flex:1;min-width:0;padding-right:22px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#1B1D22;font-size:16px;font-weight:500;line-height:44px;background:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%235B626E%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E") right center/16px no-repeat}.vhn-op{display:grid;grid-auto-flow:column;grid-template-columns:repeat(2,minmax(0,1fr));padding:4px 14px;background:#F3F2EF;border-top:1px solid #DDD9D0}.vhn-tk{padding:0;border:0;border-radius:0;background:none;font-family:inherit;font-size:15px;font-weight:600;cursor:pointer}.vhn-tk span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vhn-tk{display:flex;align-items:center;gap:12px;width:100%;height:44px;color:#1B1D22;text-align:left}.vhn-tk i{flex:none;box-sizing:border-box;width:20px;height:20px;border:1.5px solid #5F6B7A;background:#fff}.vhn-tk[aria-checked=true] i{border-color:#067647;background:#067647 url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23fff%27 stroke-width=%273.5%27%3E%3Cpath d=%27m5 12 5 5L19 7%27/%3E%3C/svg%3E") center/14px no-repeat}.vhn-hw .vhn-n{margin:0 0 6px 32px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vhn-tk:disabled{opacity:.5;cursor:default}' +
    '.vhn-mv{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 8px}.vhn-mv .vhn-pl:first-child{grid-column:1/-1}.vhn-mv input{-webkit-appearance:none;appearance:none;text-align:left}.vhn-sl{grid-column:1/-1;margin-top:16px}.vhn-sl p{margin:0;font-size:14px;line-height:1.45;color:#5F6B7A}.vhn-sl div{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0 4px}.vhn-sl button{height:40px;padding:0;border:1px solid #E6E4DF;border-radius:9999px;background:#fff;color:#1B1D22;font-family:inherit;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums;cursor:pointer}@media(hover:hover){.vhn-sl button:hover{border-color:#16181D}}.vhn-sl button[aria-pressed=true]{background:#16181D;border-color:#16181D;color:#fff}' +
    '.vhn-a{flex:none;display:flex;gap:8px;margin:0;padding:14px 24px 22px}.vhn-a input{flex:1;min-width:0;height:44px;box-sizing:border-box;padding:0 14px;border:0;border-radius:6px;background:#F3F2EF;color:#1B1D22;font-family:inherit;font-size:16px;font-weight:500}.vhn-a input::placeholder{color:#5F6B7A;opacity:1}.vhn-a input:focus{outline:0;box-shadow:inset 0 0 0 1.5px #16181D}' +
    '.vhn-a button{flex:none;height:44px;padding:0 20px;border:0;border-radius:9999px;background:#16181D;color:#fff;font-family:inherit;font-size:15px;font-weight:600;cursor:pointer}' +
    '.vhn-p{position:fixed;right:24px;bottom:24px;display:flex;align-items:center;gap:10px;height:48px;padding:0 12px 0 20px;border:0;border-radius:9999px;background:#16181D;color:#fff;font-family:inherit;font-size:15px;font-weight:600;box-shadow:0 8px 24px rgba(22,24,29,.28);cursor:pointer}.vhn-p:focus-visible{outline:2px solid #E5C16B;outline-offset:2px}' +
    '.vhn-p em{min-width:26px;height:26px;padding:0 6px;box-sizing:border-box;border-radius:9999px;background:#E5C16B;color:#16181D;font-style:normal;font-size:14px;display:grid;place-items:center}' +
    '.vhn-bg{display:none;position:fixed;inset:0;background:rgba(22,24,29,.42)}' +
    '@media(max-width:640px){.vhn-bg{display:block}.vhn-w{left:12px;right:12px;width:auto;top:50%;bottom:auto;transform:translateY(-50%);max-height:calc(100dvh - 32px)}.vhn-p{right:16px;bottom:calc(20px + env(safe-area-inset-bottom))}html:root:root body.has-todo:has(#lms-nav) main{padding-bottom:88px!important}body.has-todo .student-table-scroll{padding-bottom:72px!important}}' +
    '@media(min-width:641px) and (max-width:1023px){.vhn-w,.vhn-p{bottom:96px}}@media(min-width:1024px){.vhn-w{right:0;top:0;bottom:0;max-height:none;border-radius:0}.vhn-h{min-height:88px}.vhn-p{right:0;top:calc(88px + (100% - 250px)*var(--vf,.5));bottom:auto;box-sizing:border-box;width:28px;height:134px;justify-content:center;white-space:nowrap;padding:14px 0;gap:10px;writing-mode:vertical-rl;font-size:13px;line-height:28px;border-radius:8px 0 0 8px;box-shadow:none;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}.vhn-p.drag{cursor:grabbing}.vhn-p em{writing-mode:horizontal-tb;order:-1;min-width:20px;height:20px;padding:0 3px;font-size:12px;line-height:1}.vhn-p:has(em){padding-top:4px;justify-content:flex-start}}@media print{#gb-todo{display:none}}' +
    'html[data-mode="dark"] :is(.vhn-h,.vhn-p){filter:' + EX + '}html[data-mode="dark"] .vhn-bg{background:rgba(255,255,255,.6)}';

  function saved() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } }
  function remember() { try { localStorage.setItem(LS, JSON.stringify({ day: today(), open: open })); } catch (e) { } }
  function mine() { var t = today(); return items.filter(function (x) { return !x.x || x.x === t; }).sort(function (a, b) { return !!a.x - !!b.x; }); }
  /* số việc lần xem trước: hiện ngay lúc mở trang, trong khi chờ tải */
  var LN = 'gb_todo_n';
  function known() { try { var x = JSON.parse(localStorage.getItem(LN)); return x && x.day === today() ? x.n : 0; } catch (e) { return 0; } }
  function left() { return !at && !failed ? known() : auto.length + mine().filter(function (x) { return !x.x; }).length; }

  function build() {
    if (root) return;
    var st = document.createElement('style'); st.id = 'lms-todo-css'; st.textContent = css; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'gb-todo';
    root.innerHTML = '<div class="vhn-bg" data-td="shut" hidden></div><section class="vhn-w" role="dialog" aria-labelledby="vhn-t" hidden><div class="vhn-h"><h2 id="vhn-t">Việc hôm nay</h2><button type="button" data-td="shut" aria-label="Thu gọn" title="Thu gọn"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/></svg></button></div><div class="vhn-b"></div><form class="vhn-a"><input type="text" maxlength="200" autocomplete="off" placeholder="Thêm việc" aria-label="Thêm việc"><button type="submit">Thêm</button></form></section><button type="button" class="vhn-p" data-td="open" aria-expanded="false"></button>';
    document.body.appendChild(root); document.body.classList.add('has-todo');
    root.addEventListener('click', click);
    ['input', 'change'].forEach(function (k) { root.addEventListener(k, function (e) { if (ed && e.target.matches('[data-pl]')) { ed.p = e.target.value; seen(); if (k === 'change') paint(); } else if (ed && k === 'change' && e.target.matches('[data-hu]')) { ed.hu = Number(e.target.value) || 0; ed.ut = false; paint(); } else if (ed && e.target.matches('[data-lx]')) { ed.lx = e.target.value; ed.lt = true; seen(); } else if (ed && e.target.matches('[data-mv]')) { ed[e.target.dataset.mv] = e.target.value; ed.sure = false; slots(); } }); }); drags(root.querySelector('.vhn-p')); spot();
    /* bấm ra ngoài thì tự thu; bắt ở pha capture vì vẽ lại danh sách sẽ gỡ nút vừa bấm khỏi trang. Phần đang điểm danh dở, chữ đang gõ vẫn giữ */
    document.addEventListener('click', function (e) { if (open && e.isTrusted && !root.contains(e.target)) { show(false); remember(); } }, true);
    root.querySelector('form').addEventListener('submit', add);
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { e.stopPropagation(); if (ed && ed.lo) { ed.lo = false; paint(); var dd = root.querySelector('.vhn-dd'); if (dd) dd.focus({ preventScroll: true }); return; } show(false, true); } });
  }
  /* Máy tính: kéo thẻ lên xuống dọc mép phải (bàn phím: Alt + mũi tên). Chỗ đứng là tỉ lệ 0 đến 1 giữa hai mép khung
     (trên 88px, dưới 28px, bằng nhau ở mọi trang; thẻ luôn cao 134px), nên trang nào cũng đúng một chỗ, không dò theo khung của trang */
  var LY = 'gb_todo_f', WIDE = matchMedia('(min-width:1024px)'), dragged = false;
  function place(f) { f = Math.max(0, Math.min(1, f)); root.style.setProperty('--vf', f.toFixed(4)); return f; }
  function spot() {
    var v = null, o; try { v = localStorage.getItem(LY); if (v === null && (o = localStorage.getItem('gb_todo_y'))) v = o === 't' ? 0 : o === 'b' ? 1 : (o * window.innerHeight - 155) / (window.innerHeight - 250); } catch (e) { }
    place(v === null || isNaN(v) ? 0.5 : Number(v));
  }
  function keep(f) { try { localStorage.setItem(LY, f.toFixed(4)); } catch (e) { } }
  function drags(p) {
    var from = null, top = 0, f = 0;
    /* màn hình nhỏ trang tự thu nhỏ (zoom), nên đổi px ra tỉ lệ theo chiều cao thật của thẻ */
    function at(y) { var z = p.getBoundingClientRect().height / 134; return (y - 88 * z) / (window.innerHeight - 250 * z); }
    p.addEventListener('pointerdown', function (e) { if (!WIDE.matches || e.button) return; from = e.clientY; top = p.getBoundingClientRect().top; dragged = false; p.setPointerCapture(e.pointerId); });
    p.addEventListener('pointermove', function (e) { if (from === null || (!dragged && Math.abs(e.clientY - from) < 5)) return; dragged = true; p.classList.add('drag'); f = place(at(top + e.clientY - from)); });
    function end() { if (from === null) return; from = null; p.classList.remove('drag'); if (dragged) { keep(f); setTimeout(function () { dragged = false; }, 0); } }
    p.addEventListener('pointerup', end); p.addEventListener('pointercancel', end);
    p.addEventListener('keydown', function (e) { if (!e.altKey || !WIDE.matches || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return; e.preventDefault(); keep(place(at(p.getBoundingClientRect().top + (e.key === 'ArrowUp' ? -24 : 24)))); });
  }
  function show(on, byUser) {
    open = on; if (byUser) remember();
    root.querySelector('.vhn-w').hidden = root.querySelector('.vhn-bg').hidden = !on;
    var p = root.querySelector('.vhn-p'); p.hidden = on; p.setAttribute('aria-expanded', String(on));
    if (byUser) (on ? root.querySelector('.vhn-h button') : p).focus({ preventScroll: true });
  }
  function paint() {
    var n = left(), t = today(), my = mine(), h = '', b = root.querySelector('.vhn-b'), p = root.querySelector('.vhn-p'), tag = 'Việc hôm nay' + (n ? '<em>' + n + '</em>' : '');
    if (p.innerHTML !== tag) p.innerHTML = tag; /* không đổi thì không vẽ lại */
    if (at) try { localStorage.setItem(LN, JSON.stringify({ day: t, n: n })); } catch (e) { }
    root.querySelector('.vhn-p').setAttribute('aria-label', 'Việc hôm nay, còn ' + n + ' việc');
    h = '<p class="vhn-s">' + dayName(t) + ', ' + dm(t) + '. ' + (!at && !failed ? 'Đang tải…' : n ? 'Còn ' + n + ' việc' : 'Hết việc') + (teach && teach.n ? ', ' + teach.n + ' buổi dạy từ ' + teach.at : '') + '</p>';
    if (failed) h += '<p class="vhn-s" style="margin-top:8px;color:#BE123C">Chưa tải đủ, thu gọn rồi mở lại để thử.</p>';
    if (auto.length) h += '<h3>Trang tự nhắc</h3>' + auto.map(function (x, i) { return (isEd(x) ? '<div class="vhn-x">' : '') + '<div class="vhn-r"><span>' + esc(x.t) + (isEd(x) && ed.err ? '<small class="r" role="alert">' + esc(ed.err) : '<small class="' + (x.c || '') + '">' + esc(x.s)) + '</small></span>' + (isEd(x) ? '<button type="button" class="vhn-go ok" data-td="save"' + (ed.busy || (ed.st === 'move' && moveOf(x).off) ? ' disabled' : '') + '>' + (ed.st === 'move' ? moveOf(x).b : 'Lưu') + '</button>' : '') + '<button type="button" class="vhn-go" data-td="go" data-i="' + i + '" aria-label="' + esc('Xem: ' + x.t + ', ' + x.s) + '"' + (x.ses ? ' aria-expanded="' + isEd(x) + '"' : '') + '>' + (isEd(x) ? 'Đóng' : 'Xem') + '</button></div>' + (isEd(x) ? editor(x) + '</div>' : ''); }).join('');
    if (my.length) h += '<h3>Việc của Bảo</h3>' + my.map(function (x) {
      var old = Math.round((new Date(t + 'T00:00:00') - new Date(x.d + 'T00:00:00')) / 864e5);
      return '<button type="button" class="vhn-r" role="checkbox" aria-checked="' + !!x.x + '" data-td="tick" data-id="' + esc(x.id) + '"><i><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L19 7"/></svg></i><span><span class="t">' + esc(x.t) + '</span>' + (old > 0 && !x.x ? '<small>' + (old === 1 ? 'Từ hôm qua' : 'Từ ' + dm(x.d)) + '</small>' : '') + '</span></button>';
    }).join('');
    var f = document.activeElement, key = f && b.contains(f) ? keyOf(f) : '', y = b.scrollTop, inPl = f && b.contains(f) && f.matches('[data-pl],[data-lx],[data-hu]') && (f.matches('[data-lx]') ? '[data-lx]' : f.matches('[data-hu]') ? '[data-hu]' : '[data-pl]'), mv = f && b.contains(f) && f.dataset.mv, ca = inPl && f.tagName === 'INPUT' ? f.selectionStart : null; b.innerHTML = h; b.scrollTop = y;
    if (mv) { var mi = b.querySelector('[data-mv=' + mv + ']'); if (mi) mi.focus({ preventScroll: true }); return; }
    if (inPl) { var pl = b.querySelector(inPl); if (pl) { pl.focus({ preventScroll: true }); if (ca !== null) pl.setSelectionRange(ca, ca); } return; }
    if (key) { var again = [].filter.call(b.querySelectorAll('button'), function (x) { return keyOf(x) === key; })[0]; if (again) again.focus({ preventScroll: true }); }
  }

  function keyOf(x) { var d = x.dataset; return [d.td, d.id, d.u, d.v, d.i].join('|'); }

  /* ---------- Điểm danh, cập nhật buổi học ngay tại dòng nhắc ---------- */
  var AT = [['present', 'Có mặt', '<path d="M5 12.5l4.5 4.5L19 7.5"/>'], ['late', 'Trễ', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/>'], ['excused', 'Vắng có phép', ''], ['absent', 'Vắng không phép', '<path d="M6 6l12 12M18 6L6 18"/>']];
  function isEd(x) { return !!(ed && x.ses && x.ses.id === ed.id); }
  function editor(x) {
    var off = ed.st === 'cancel', mov = ed.st === 'move', had = Object.keys(x.att).length, all = x.stu.length && x.stu.every(function (u) { return ed.v[u.id]; });
    var h = '<div class="vhn-e">' + '<div class="vhn-sg" role="group" aria-label="Tình trạng buổi học">' + [['done', 'Hoàn thành'], ['makeup', 'Học bù'], ['cancel', 'Hủy buổi'], ['move', 'Đổi lịch']].map(function (s) { return '<button type="button" data-td="st" data-v="' + s[0] + '" aria-pressed="' + (ed.st === s[0]) + '">' + s[1] + '</button>'; }).join('') + '</div>';
    if (mov) h += '<div class="vhn-mv">' + [['d', 'Ngày', 'date'], ['a', 'Từ', 'time'], ['b', 'Đến', 'time']].map(function (m) { return '<label class="vhn-pl"><span>' + m[1] + ':</span><input type="' + m[2] + '" data-mv="' + m[0] + '" value="' + esc(ed[m[0]]) + '"></label>' + (m[0] === 'd' ? '<div class="vhn-sl" role="group" aria-label="Giờ trống">' + slotHtml(x) + '</div>' : ''); }).join('') + '</div>' + moveNote(x) + (had ? '<p class="vhn-n">Điểm danh đã ghi của buổi này sẽ bị xóa.</p>' : '');
    else if (off) h += '<p class="vhn-n">Buổi này tính là còn nợ' + (had ? ', điểm danh đã ghi sẽ bị xóa' : '') + '.</p>';
    else if (!x.stu.length) h += '<p class="vhn-n">Lớp chưa có học viên.</p>';
    else h += x.stu.map(function (u) { return '<div class="vhn-st"><span>' + esc(u.student_name) + '</span><div class="vhn-c">' + AT.map(function (a) { return '<button type="button" data-td="at" data-u="' + u.id + '" data-v="' + a[0] + '" aria-pressed="' + (ed.v[u.id] === a[0]) + '" title="' + a[1] + '" aria-label="' + a[1] + ': ' + esc(u.student_name) + '">' + (a[2] ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + a[2] + '</svg>' : 'P') + '</button>'; }).join('') + '</div></div>'; }).join('');
    /* lớp đang học tới đâu, lưu cùng lúc với điểm danh (lms-plan.js) */
    if (!off && !mov) h += '<label class="vhn-pl"><span>Đang học:</span>' + (x.kd.k === 'topic' ? '<input type="text" data-pl maxlength="60" autocomplete="off" placeholder="Chủ đề" value="' + esc(ed.p) + '">' : '<select data-pl>' + GBPlan.opts(x.kd, ed.p, 'Chưa chọn') + '</select>') + '</label>';
    return h + (!off && !mov && x.stu.length && !all ? '<div class="vhn-f"><button type="button" class="vhn-go" data-td="all">Có mặt hết</button></div>' : '') + (!off && !mov ? lsHtml(x) + hwHtml(x) : '') + '</div>';
  }
  /* ---------- Buổi này học: bấm chọn phần đã dạy, ghi vào sessions.lesson dạng "Unit 05: Ngữ pháp, Đọc"; phụ huynh và học viên cùng thấy (Bảo chốt 27/12/2026) ---------- */
  var REV = 'Ôn thi', HEAD = /^(Unit|Đề) \d+(: |$)/;
  function partsOf(x) {
    var lib = x.kd.lib || [];
    if (x.kd.k === 'topic') return ['Từ vựng', 'Ngữ pháp', 'Nghe', 'Nói', 'Chữa bài'];
    if (lib[0] === 'IE') return ['Reading', 'Listening', 'Writing', 'Speaking', 'Từ vựng', 'Chữa đề'];
    if (lib[0] === 'TO') return ['Listening', 'Reading', 'Từ vựng', 'Ngữ pháp', 'Chữa đề'];
    return ['Từ vựng', 'Ngữ pháp', 'Nghe', 'Nói', 'Đọc', 'Viết', 'Chữa đề', 'Kiểm tra', REV];
  }
  /* đọc lại bài học đã ghi thành phần đã chọn và chữ ghi thêm */
  function readLs(x) {
    var s = String(x.ses.lesson || '').trim(), t = String(x.pl.t || ''), l = partsOf(x), k = [], more = [];
    if (s.indexOf(REV + ': ') === 0) { k.push(REV); s = s.slice(REV.length + 2); }
    else if (HEAD.test(s)) s = s.replace(HEAD, ''); else if (x.kd.k === 'topic' && t && s.indexOf(t + ': ') === 0) s = s.slice(t.length + 2);
    s.split(', ').forEach(function (w) { if (l.indexOf(w) >= 0) k.push(w); else if (w) more.push(w); });
    return { k: k, x: more.join(', ') };
  }
  function lessonOf(x) {
    var l = partsOf(x).filter(function (w) { return ed.lk.indexOf(w) >= 0; }), rev = l.indexOf(REV) >= 0, more = String(ed.lx || '').trim(), p = String(ed.p || '').trim();
    if (rev) l.splice(l.indexOf(REV), 1); if (more) l.push(more);
    if (!l.length && !rev) return '';
    var head = rev ? REV : !p ? '' : x.kd.k === 'topic' ? p : GBPlan.label(x.kd, p);
    return head && l.length ? head + ': ' + l.join(', ') : head || l.join(', ');
  }
  function lsHtml(x) {
    /* ô xổ (Bảo yêu cầu 31/12/2026): bấm ô thì hiện các phần, chọn được nhiều phần, bấm lại ô hoặc Esc là đóng */
    var ps = partsOf(x), got = ps.filter(function (w) { return ed.lk.indexOf(w) >= 0; }).join(', ');
    return '<div class="vhn-ls"><h4>Buổi này học</h4><button type="button" class="vhn-pl vhn-dd" data-td="lsd" aria-expanded="' + !!ed.lo + '"><span>Nội dung:</span><b title="' + esc(got) + '">' + (got || 'Chọn phần') + '</b></button>' +
      (ed.lo ? '<div class="vhn-op" role="group" aria-label="Nội dung buổi này" style="grid-template-rows:repeat(' + Math.ceil(ps.length / 2) + ',44px)">' + ps.map(function (w) { return '<button type="button" class="vhn-tk" role="checkbox" data-td="ls" data-v="' + w + '" aria-checked="' + (ed.lk.indexOf(w) >= 0) + '"><i aria-hidden="true"></i><span>' + w + '</span></button>'; }).join('') + '</div>' : '') +
      '<label class="vhn-pl"><span>Ghi thêm:</span><input type="text" data-lx maxlength="80" autocomplete="off" placeholder="Không bắt buộc" value="' + esc(ed.lx) + '"></label><p class="vhn-n vhn-see">' + seeTx(x) + '</p></div>';
  }
  /* ---------- Bài tập về nhà: mở bài của phần vừa dạy, hạn một tuần (lms-hw.js), lưu chung nút Lưu ---------- */
  /* Unit của lớp: theo ô Đang học; AC12 đang học tính theo Đề nên chọn Unit riêng, sẵn là Unit mới nhất đã mở */
  function hwUnit(x) { return x.kd.k === 'unit' ? Number(ed.p) || 0 : Number(ed.hu) || 0; }
  function hwOf(x) {
    var u = hwUnit(x), ps = partsOf(x).filter(function (w) { return ed.lk.indexOf(w) >= 0 && GBHw.PARTS.indexOf(w) >= 0; }), has = ps.filter(function (w) { return GBHw.pick(x.hw.rows, x.hw.pg, u, w).length; });
    return { u: u, ps: ps, has: has, no: ps.filter(function (w) { return has.indexOf(w) < 0; }), ut: GBHw.pick(x.hw.rows, x.hw.pg, u, GBHw.UT) };
  }
  function hwHtml(x) {
    if (!x.hw) return ''; var o = hwOf(x), g = x.hw.given, day = GBHw.dm(GBHw.due(x.ses.session_date)), box = function (k, on, off, t) { return '<button type="button" class="vhn-tk" role="checkbox" data-td="' + k + '" aria-checked="' + !!on + '"' + (off ? ' disabled' : '') + '><i aria-hidden="true"></i><span>' + t + '</span></button>'; };
    var line = function (t) { return '<p class="vhn-n" title="' + esc(t) + '">' + esc(t) + '</p>'; }, done = function (w) { var s = GBHw.state(GBHw.pick(x.hw.rows, x.hw.pg, o.u, w), g); return w + (s.on && s.due ? ' (hạn ' + GBHw.dm(s.due) + ')' : ''); }, us = GBHw.state(o.ut, g), n = Math.max(x.hw.pg.slice(2) >= 10 ? 10 : 12, o.u), opt = '<option value="">Chưa chọn</option>';
    for (var i = 1; i <= n; i++) opt += '<option value="' + i + '"' + (i === o.u ? ' selected' : '') + '>Unit ' + pad(i) + '</option>';
    return '<div class="vhn-ls vhn-hw"><h4>Bài tập về nhà</h4>' + (x.kd.k === 'unit' ? '' : '<label class="vhn-pl"><span>Global Success:</span><select data-hu>' + opt + '</select></label>') +
      box('hw', ed.hw && o.has.length, !o.has.length, 'Mở bài tập, hạn ' + day) + (!o.u ? line('Chọn Unit trước') : !o.ps.length ? line('Chọn Nội dung ở trên trước') : (o.has.length ? line('Có bài: ' + o.has.map(done).join(', ')) : '') + (o.no.length ? line('Chưa có bài: ' + o.no.join(', ')) : '')) +
      (o.u ? box('ut', us.on || ed.ut && o.ut.length, !o.ut.length || us.on, 'Hết Unit ' + pad(o.u) + ', mở Unit Test') + (us.on ? '<p class="vhn-n">Unit Test đã mở' + (us.due ? ', hạn ' + GBHw.dm(us.due) : '') + '.</p>' : o.ut.length ? '' : '<p class="vhn-n">Unit ' + pad(o.u) + ' chưa có Unit Test.</p>') : '') + '</div>';
  }
  /* bài sẽ mở khi bấm Lưu */
  function hwRows(x, e) { if (!x.hw || ed !== e) return []; var o = hwOf(x), L = e.hw ? o.has.reduce(function (a, w) { return a.concat(GBHw.pick(x.hw.rows, x.hw.pg, o.u, w)); }, []) : []; return e.ut ? L.concat(o.ut) : L; }
  function seeTx(x) { var t = ed.lt ? lessonOf(x) : planned(x); return t ? 'Phụ huynh sẽ thấy<b>' + esc(t) + '</b>' : 'Chưa chọn thì phụ huynh không thấy gì.'; }
  /* chưa đụng vào phần này thì giữ nguyên chữ cũ, trừ khi đổi Unit, Đề mà buổi đã có phần được chọn */
  function planned(x) { return ed.lk.length && String(ed.p) !== atOf(x) ? lessonOf(x) : String(x.ses.lesson || ''); }
  function seen() { var x = auto.filter(isEd)[0], n = root.querySelector('.vhn-see'); if (x && n) n.innerHTML = seeTx(x); }
  function edit(x) { var l = readLs(x); ed = isEd(x) ? null : { lk: l.k, lx: l.x, lt: false, lo: false, id: x.ses.id, st: x.ses.status === 'makeup' ? 'makeup' : 'done', v: Object.assign({}, x.att), p: atOf(x), hw: false, ut: false, hu: x.hw ? x.hw.u : 0, d: x.ses.session_date, a: hm(x.ses.start_time), b: hm(x.ses.end_time) }; paint(); }
  function hm(t) { return String(t || '').slice(0, 5); }
  function atOf(x) { return String((x.kd.k === 'topic' ? x.pl.t : x.pl.at) || ''); }
  /* Lịch của một ngày: các buổi còn học và lịch bận mỗi tuần của Bảo (Lịch tuần, thứ 2 đứng đầu, mỗi khoảng một dòng "08:30 - 17:30") */
  async function dayOf(d) {
    var two = await Promise.all([c.from('sessions').select('id,class_id,session_date,start_time,end_time,status').eq('session_date', d), c.from('app_settings').select('value').eq('key', 'blocked_weekly').maybeSingle()]), bl = two[1].data && two[1].data.value, out = [];
    if (two[0].error || two[1].error) throw two[0].error || two[1].error;
    String((Array.isArray(bl) && bl[(new Date(d + 'T00:00:00').getDay() + 6) % 7]) || '').replace(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/g, function (_, p, q) { out.push([p.padStart(5, '0'), q.padStart(5, '0')]); });
    return { ses: two[0].data.filter(function (o) { return names[o.class_id] && ['cancel', 'cancel_free', 'holiday'].indexOf(o.status) < 0; }), off: out };
  }
  /* Giờ trống để chọn khi đổi lịch: theo khung giờ dạy quen (từ 07:00, cách nhau 1 tiếng rưỡi), dài bằng buổi đang đổi, xong trước 22:30.
     Khoảng trống không chứa khung nào thì lấy giờ bắt đầu của khoảng đó */
  var mins = function (t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); }, clock = function (m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
  function lenOf(x) { return Math.max(mins(hm(x.ses.end_time || x.ses.start_time)) - mins(hm(x.ses.start_time)), 0) || 90; }
  function freeOf(x, day) {
    var len = lenOf(x), n = new Date(), cur = ed.d === today() ? Math.max(420, Math.ceil((n.getHours() * 60 + n.getMinutes()) / 15) * 15) : 420, out = [];
    var busy = day.off.map(function (r) { return [mins(r[0]), mins(r[1])]; }).concat(day.ses.filter(function (o) { return o.id !== x.ses.id; }).map(function (o) { return [mins(hm(o.start_time)), mins(hm(o.end_time || o.start_time))]; })).sort(function (a, b) { return a[0] - b[0]; });
    busy.concat([[1350, 1350]]).forEach(function (r) {
      var end = Math.min(r[0], 1350), had = false, s;
      for (s = 420; s + len <= end; s += 90) if (s >= cur) { out.push(s); had = true; }
      if (!had && cur + len <= end) out.push(cur);
      cur = Math.max(cur, r[1]);
    });
    return out;
  }
  function slotHtml(x) {
    var y = ed.day, len = lenOf(x); if (!y || y.d !== ed.d) return '<p>Chọn ngày để xem giờ trống.</p>';
    if (y.err) return '<p>Chưa tải được giờ trống, nhập giờ ở dưới.</p>'; if (!y.v) return '<p>Đang xem giờ trống…</p>';
    var l = freeOf(x, y.v).filter(function (s) { return !(ed.d === x.ses.session_date && clock(s) === hm(x.ses.start_time)); }), w = dayName(ed.d) + ', ' + dm(ed.d);
    if (!l.length) {
      var has = y.v.ses.filter(function (o) { return o.id !== x.ses.id; }).sort(function (a, b) { return a.start_time < b.start_time ? -1 : 1; }).map(function (o) { return hm(o.start_time) + ' ' + names[o.class_id]; });
      return '<p>' + w + (ed.d < today() ? ' đã qua' : ' không còn giờ trống') + (has.length ? '. Đã có lớp: ' + esc(has.join(', ')) : '') + '.</p>';
    }
    return l.length ? '<p>Giờ trống ' + w + '</p><div>' + l.map(function (s) { return '<button type="button" data-td="slot" data-v="' + clock(s) + '" aria-pressed="' + (ed.a === clock(s) && ed.b === clock(s + len)) + '" aria-label="' + clock(s) + ' đến ' + clock(s + len) + '">' + clock(s) + '</button>'; }).join('') + '</div>' : '';
  }
  /* giờ đang chọn trùng lớp nào, lịch bận nào */
  function hitsOf(day, e) {
    var hit = day.ses.filter(function (o) { return o.id !== e.id && hm(o.start_time) < e.b && hm(o.end_time) > e.a; }).map(function (o) { return names[o.class_id] + ' ' + hm(o.start_time) + ' đến ' + hm(o.end_time); });
    day.off.forEach(function (o) { var p = o[0], q = o[1]; if (p < e.b && q > e.a) hit.push(p <= '07:00' && q >= '22:00' ? 'lịch bận cả ngày' : 'lịch bận ' + p + ' đến ' + q); });
    return hit;
  }
  /* chưa đổi gì hoặc giờ sai thì khóa Lưu; trùng thì báo ngay, nút thành Vẫn lưu (có lớp học chung giờ nên không chặn hẳn) */
  function moveOf(x) {
    var e = ed, s = x.ses, y = e.day, no = function (t, c) { return { off: true, b: 'Lưu', t: t, c: c || '' }; };
    if (!e.d) return no('Chọn ngày mới.'); if (!e.a || !e.b) return no('Chọn giờ bắt đầu và kết thúc.'); if (e.b <= e.a) return no('Giờ kết thúc phải sau giờ bắt đầu.', 'r');
    if (e.d === s.session_date && e.a === hm(s.start_time) && e.b === hm(s.end_time)) return no('Đang là lịch cũ, chọn ngày hoặc giờ khác.');
    if (!y || y.d !== e.d || (!y.v && !y.err)) return no('');
    var hit = y.v ? hitsOf(y.v, e) : [];
    return hit.length ? { b: 'Vẫn lưu', t: 'Trùng ' + hit.join(', ') + '.', c: 'r', k: hit.join() } : { b: 'Lưu', t: '', c: '', k: '' };
  }
  function moveNote(x) { var m = moveOf(x); return '<p class="vhn-n vhn-cl ' + m.c + '" role="status"' + (m.t ? '' : ' hidden') + '>' + esc(m.t) + '</p>'; }
  /* chỉ vẽ lại phần giờ trống, không vẽ cả cửa sổ, để không ngắt lúc đang gõ ngày */
  function slots() {
    var e = ed, x = auto.filter(isEd)[0], put = function () { var b = root.querySelector('.vhn-sl'); if (b && ed === e && x) { b.innerHTML = slotHtml(x); var n = root.querySelector('.vhn-cl'), m = moveOf(x), sv = root.querySelector('[data-td=save]'); if (n) n.outerHTML = moveNote(x); if (sv) { sv.disabled = !!(e.busy || m.off); sv.textContent = m.b; } } };
    if (!e || e.st !== 'move' || !x) return;
    if (e.d >= '2020' && !(e.day && e.day.d === e.d && !e.day.err)) { var y = e.day = { d: e.d }; dayOf(e.d).then(function (v) { y.v = v; }, function () { y.err = true; }).then(function () { if (e.day === y) put(); }); }
    put();
  }
  /* Đổi lịch: buổi dời sang ngày giờ mới, về lại Chưa dạy (Học bù vẫn là Học bù), không tính nợ; trùng giờ lớp khác thì báo ngay lúc chọn (moveOf) */
  async function saveMove(x) {
    var e = ed, s = x.ses, r, no = function (t) { e.err = t; e.busy = false; paint(); };
    var m = moveOf(x); if (m.off) return no('');
    e.busy = true; e.err = ''; paint();
    try {
      /* xem lại lịch lúc lưu: khác với điều vừa báo thì dừng để báo lại */
      var day = await dayOf(e.d); e.day = { d: e.d, v: day }; if (hitsOf(day, e).join() !== m.k) return no('');
      if (Object.keys(x.att).length) { r = await c.from('attendance').delete().eq('session_id', e.id); if (r.error) throw r.error; }
      r = await c.from('sessions').update({ session_date: e.d, start_time: e.a, end_time: e.b, status: s.status === 'makeup' ? 'makeup' : 'planned', updated_at: new Date().toISOString() }).eq('id', e.id); if (r.error) throw r.error;
      if (ed === e) ed = null;
      LMS.toast('Đã đổi ' + names[s.class_id] + ' sang ' + dayName(e.d) + ', ' + dm(e.d) + ', ' + e.a + '.');
      await refresh(true);
      document.dispatchEvent(new CustomEvent('gb-att'));
    } catch (err) { no(LMS.friendlyError(err)); }
  }
  /* chỉ ghi chỗ có đổi, để không đè phần máy khác vừa điểm danh */
  async function saveAtt(x) {
    var e = ed, ts = new Date().toISOString(), off = e.st === 'cancel', none = x.stu.filter(function (u) { return !e.v[u.id]; });
    if (!off && !x.live && none.length && !e.sure) { e.sure = true; e.err = 'Còn ' + none.length + ' em chưa chọn. Bấm Lưu lần nữa để bỏ trống.'; return paint(); }
    var ls = e.lt ? lessonOf(x) : planned(x), hr = off ? [] : hwRows(x, e);
    e.busy = true; e.err = ''; paint();
    try {
      var put = [], del = [], r;
      if (off) { r = await c.from('attendance').delete().eq('session_id', e.id); if (r.error) throw r.error; }
      else {
        x.stu.forEach(function (u) { var v = e.v[u.id]; if (v === x.att[u.id]) return; if (v) put.push({ session_id: e.id, student_id: u.id, status: v, updated_at: ts }); else del.push(u.id); });
        if (del.length) { r = await c.from('attendance').delete().eq('session_id', e.id).in('student_id', del); if (r.error) throw r.error; }
        if (put.length) { r = await c.from('attendance').upsert(put); if (r.error) throw r.error; }
      }
      var row = {}; if (e.st !== x.ses.status) row.status = e.st;
      if (!off && ls !== String(x.ses.lesson || '')) row.lesson = ls || null;
      if (Object.keys(row).length) { row.updated_at = ts; r = await c.from('sessions').update(row).eq('id', e.id); if (r.error) throw r.error; }
      var p = String(e.p || '').trim();
      if (!off && p && p !== atOf(x)) await GBPlan.save(c, x.ses.class_id, function (o) { return x.kd.k === 'topic' ? Object.assign({}, o, { t: p }) : GBPlan.move(o, Number(p), today()); });
      if (hr.length) await GBHw.open(c, x.ses.class_id, x.ses.session_date, hr);
      if (ed === e) ed = null;
      LMS.toast(off ? 'Đã hủy buổi học.' : hr.length ? 'Đã lưu, đã mở bài tập.' : 'Đã lưu điểm danh.');
      await refresh(true);
      document.dispatchEvent(new CustomEvent('gb-att')); /* trang đang mở tự tải lại lịch, điểm danh */
    } catch (err) { e.busy = false; e.err = LMS.friendlyError(err); paint(); }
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
    if (k === 'open' && dragged) return; /* vừa kéo xong, không phải bấm */
    if (k === 'open') { show(true, true); refresh(); }
    else if (k === 'shut') show(false, true);
    else if (k === 'go') { var a = auto[+b.dataset.i]; if (a && a.ses) edit(a); else if (a) { if (PHONE.matches) show(false, true); a.go(); } }
    else if (ed && !ed.busy && k === 'st') { ed.st = b.dataset.v; ed.err = ''; ed.sure = false; paint(); slots(); }
    else if (ed && !ed.busy && k === 'slot') { var sx = auto.filter(isEd)[0]; if (!sx) return; ed.a = b.dataset.v; ed.b = clock(mins(ed.a) + lenOf(sx)); ed.err = ''; ed.sure = false; paint(); }
    else if (ed && !ed.busy && k === 'lsd') { ed.lo = !ed.lo; paint(); }
    else if (ed && !ed.busy && k === 'ls') { var li = ed.lk.indexOf(b.dataset.v); if (li < 0) ed.lk.push(b.dataset.v); else ed.lk.splice(li, 1); ed.lt = true; ed.sure = false; paint(); }
    else if (ed && !ed.busy && (k === 'hw' || k === 'ut')) { ed[k] = !ed[k]; ed.sure = false; paint(); }
    else if (ed && !ed.busy && k === 'at') { var u = b.dataset.u; if (ed.v[u] === b.dataset.v) delete ed.v[u]; else ed.v[u] = b.dataset.v; ed.err = ''; ed.sure = false; paint(); }
    else if (ed && !ed.busy && (k === 'all' || k === 'save')) {
      var s = auto.filter(isEd)[0]; if (!s) return;
      if (k === 'save') (ed.st === 'move' ? saveMove : saveAtt)(s); else { s.stu.forEach(function (y) { if (!ed.v[y.id]) ed.v[y.id] = 'present'; }); ed.err = ''; paint(); root.querySelector('[data-td=save]').focus({ preventScroll: true }); }
    }
    else if (k === 'tick') {
      var id = b.dataset.id, on = b.getAttribute('aria-checked') !== 'true';
      change(function (l) { l.forEach(function (x) { if (x.id === id) { if (on) x.x = today(); else delete x.x; } }); });
      var n = root.querySelector('[data-id="' + id + '"]'); if (n) n.focus({ preventScroll: true });
    }
  }

  /* ---------- Trang tự nhắc ---------- */
  function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  /* cùng trang thì đổi # rồi báo, khác trang thì chuyển trang */
  function go(page, hash) {
    if (location.pathname.split('/').pop() === page) { if (location.hash === hash) history.replaceState(null, '', location.pathname + location.search); location.hash = hash; }
    else location.href = page + hash;
  }
  async function load() {
    var t = today(), d = new Date(); d.setDate(d.getDate() - 7); var week = ymd(d); d.setDate(d.getDate() - 7); var from = ymd(d), now = pad(new Date().getHours()) + ':' + pad(new Date().getMinutes());
    var ok = function (r) { if (r.error) throw r.error; return r.data || []; };
    var R = await Promise.all([
      c.from('sessions').select('id,class_id,session_date,start_time,end_time,status,lesson').gte('session_date', from).lte('session_date', t).order('session_date').order('start_time').then(ok),
      c.from('classes').select('id,class_code,class_name,is_active').then(ok),
      c.from('class_settings').select('class_id,is_archived').then(ok),
      c.from('students').select('id,class_id,student_name').eq('is_active', true).not('student_code', 'in', '(0000,0001)').order('student_name').then(ok),
      Promise.all([c.from('writing_submissions').select('assignment_id,student_id').is('reviewed_at', null).then(ok), c.from('open_answers').select('assignment_id,student_id').is('reviewed_at', null).not('submitted_at', 'is', null).then(ok, function () { return []; })]).then(function (x) { return x[0].concat(x[1]); }),
      c.from('app_settings').select('key,value').in('key', [KEY, 'tuition_ledger', 'class_programs', 'class_plans']).then(ok),
      window.GBDue && GBDue.list ? null : script('money-due.js?v=5'),
      window.GBPlan ? null : script('lms-plan.js?v=1'),
      window.GBHw ? null : script('lms-hw.js?v=1')
    ]);
    var arch = {}, cls = {}, has = {}, where = {}, set = {};
    R[2].forEach(function (x) { if (x.is_archived) arch[x.class_id] = 1; });
    R[1].forEach(function (x) { if (x.is_active && !arch[x.id] && !/^00\./.test(x.class_code)) cls[x.id] = x; });
    names = {}; Object.keys(cls).forEach(function (k) { names[k] = cls[k].class_code; });
    R[3].forEach(function (x) { (has[x.class_id] = has[x.class_id] || []).push(x); where[x.id] = x.class_id; });
    R[5].forEach(function (x) { set[x.key] = x.value; });
    var live = R[0].filter(function (s) { return cls[s.class_id] && ['cancel', 'cancel_free', 'holiday'].indexOf(s.status) < 0; });
    /* nhắc: buổi đang học chưa điểm danh đủ; buổi đã xong còn Chưa cập nhật (14 ngày) hoặc chưa có điểm danh (7 ngày) */
    var past = live.filter(function (s) { return s.session_date < t || String(s.start_time).slice(0, 5) <= now; });
    var att = {}; if (past.length) ok(await c.from('attendance').select('session_id,student_id,status').in('session_id', past.map(function (s) { return s.id; }))).forEach(function (a) { (att[a.session_id] = att[a.session_id] || {})[a.student_id] = a.status; });
    var out = [];
    past.forEach(function (s) {
      var stu = has[s.class_id] || [], a = att[s.id] || {}, name = cls[s.class_id].class_code, on = s.session_date === t && String(s.end_time || s.start_time).slice(0, 5) > now, full = stu.every(function (u) { return a[u.id]; });
      if (on ? full : !(s.status === 'planned' || (stu.length && !att[s.id] && s.session_date >= week))) return;
      out.push({ ses: s, stu: stu, att: a, live: on, kd: GBPlan.kind((set.class_programs || {})[s.class_id], name), pl: (set.class_plans || {})[s.class_id] || {}, t: (full ? 'Cập nhật ' : 'Điểm danh ') + name,
        s: on ? 'Đang học, từ ' + s.start_time.slice(0, 5) : (s.session_date === t ? 'Hôm nay' : dayName(s.session_date) + ', ' + dm(s.session_date)) + ', ' + s.start_time.slice(0, 5) });
    });
    /* bài tập của lớp Global Success; tải hỏng thì ẩn phần này, điểm danh vẫn dùng được */
    var gs = out.filter(function (x) { return GBHw.prog(cls[x.ses.class_id].class_code); });
    if (gs.length) try {
      var rows = await GBHw.load(c, gs.map(function (x) { return GBHw.prog(cls[x.ses.class_id].class_code); }).filter(function (x, i, a) { return a.indexOf(x) === i; })), gv = await GBHw.given(c, gs.map(function (x) { return x.ses.class_id; }).filter(function (x, i, a) { return a.indexOf(x) === i; }), rows);
      gs.forEach(function (x) { var pg = GBHw.prog(cls[x.ses.class_id].class_code), g = gv[x.ses.class_id]; x.hw = { pg: pg, rows: rows, given: g, u: rows.reduce(function (m, y) { return y.prog === pg && g[y.id] && g[y.id].is_active ? Math.max(m, y.u) : m; }, 0) }; });
    } catch (e) { /* bỏ qua */ }
    out.sort(function (a, b) { return b.live - a.live; });
    if (ed && !ed.busy && !out.some(isEd)) ed = null;
    var wr = {}; R[4].forEach(function (w) { if (cls[where[w.student_id]]) wr[w.assignment_id + '|' + w.student_id] = 1; }); var nw = Object.keys(wr).length;
    if (nw) out.push({ t: 'Chấm bài viết, thu âm', s: nw + ' bài đang chờ', go: function () { go('teacher.html', '#bai-nop'); } });
    /* tiền: chỉ khoản tới hạn hôm nay hoặc đã trễ; từ 3 khoản thì gom một dòng */
    var money = set.tuition_ledger ? GBDue.list(set.tuition_ledger).filter(function (x) { return x.date <= t; }) : [], fin = function () { go('tuition.html', '#thu-chi'); };
    if (money.length > 2) { var late = money.filter(function (x) { return x.date < t; }).length; out.push({ t: 'Khoản tiền tới hạn', s: money.length + ' khoản' + (late ? ', ' + late + ' khoản đã trễ' : ''), c: late ? 'r' : 'l', go: fin }); }
    else money.forEach(function (x) { out.push({ t: (x.out ? 'Trả ' : 'Thu ') + x.name, s: x.date === t ? 'Tới hạn hôm nay' : 'Trễ từ ' + dm(x.date), c: x.date < t && x.out ? 'r' : 'l', go: fin }); });
    var td = live.filter(function (s) { return s.session_date === t; }).map(function (s) { return s.start_time.slice(0, 5); }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    auto = out; teach = { n: td.length, at: td[0] }; items = (set[KEY] && set[KEY].items) || [];
  }
  function refresh(force) {
    if (!ready) return Promise.resolve();
    if (busy) return force ? busy.then(function () { return refresh(true); }) : busy;
    if (!force && Date.now() - at < 15000) return Promise.resolve();
    busy = queue.catch(function () { }).then(load).then(function () { failed = false; at = Date.now(); }, function () { failed = true; }).then(function () { busy = null; paint(); document.dispatchEvent(new CustomEvent('gb-todo')); });
    return busy;
  }
  async function start() {
    if (ready) return;
    var yes = await LMS.isTeacherNow(); if (ready) return;
    if (!yes) { if (root) { root.hidden = true; root.style.display = 'none'; } return; }
    ready = true; if (!root) { build(); show(false); } root.hidden = false; root.style.display = ''; paint();
    await refresh(true);
    var s = saved();
    if (!open) { if (s.day !== today()) { if (left()) { show(true); remember(); } } else if (s.open) show(true); }
    /* Tổng quan: còn 5 phút hết buổi mà chưa điểm danh xong thì tự mở đúng buổi đó, mỗi buổi một lần */
    function ending() {
      if (!document.getElementById('view-overview') || ed || document.querySelector('.dlg:not([hidden])')) return;
      var x = auto.filter(function (y) { return y.live && !asked[y.ses.id] && new Date(y.ses.session_date + 'T' + (y.ses.end_time || y.ses.start_time)) - Date.now() <= 3e5; })[0];
      if (x) { asked[x.ses.id] = 1; if (!open) show(true); edit(x); }
    }
    ending();
    var day = today();
    setInterval(function () { if (!document.hidden) { if (today() !== day) { day = today(); refresh(true); } else if (Date.now() - at > 120000) refresh(); ending(); } }, 30000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
  }
  function boot() {
    c = LMS.client(); if (!c) return;
    start();
    /* vừa đăng nhập trên trang này; để ngoài callback vì gọi Supabase ngay trong đó dễ bị treo */
    c.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_IN' && !ready) setTimeout(start, 0); });
  }
  /* Đã xác nhận là giáo viên trong phiên này: dựng thẻ ngay lúc trang đang tải, để chuyển trang không thấy thẻ biến mất rồi hiện lại */
  try { if (sessionStorage.getItem('lms_teacher_ok') && document.body) { var s0 = saved(); build(); show(s0.day === today() && !!s0.open); paint(); } } catch (e) { }
  /* has, edit: Lịch dạy ở trang giáo viên mở thẳng phần điểm danh của một buổi */
  function find(id) { return auto.filter(function (x) { return x.ses && x.ses.id === id; })[0]; }
  window.GBTodo = { refresh: function () { return refresh(true); }, has: function (id) { return !!find(id); }, edit: function (id) { var x = find(id); if (!x) return; if (!open) show(true); if (!isEd(x)) edit(x); var e = root.querySelector('.vhn-x'); if (e) e.scrollIntoView({ block: 'nearest' }); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
