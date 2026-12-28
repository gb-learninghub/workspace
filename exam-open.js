/* Câu mở của đề soạn trong Học liệu (Bảo yêu cầu 28/12/2026): nghe chép chính tả (dict), dịch đoạn văn, viết đoạn (text), nghe câu hỏi rồi thu âm trả lời (voice).
   Danh sách ở live.open = [{n: số câu, t: loại, u: link giọng đọc}]; bản soạn thì u là câu máy đọc, exam-publish.js đổi thành link trước khi đăng nên câu gốc không lộ.
   dict chấm bằng máy như câu điền. text, voice do giáo viên chấm: bảng open_answers, file thu ở kho riêng tư voice (Edge Function exam-voice).
   Nút không có chữ trong trang (nhãn vẽ bằng CSS) để vị trí highlight không lệch.
   diff() so bài làm với script, dùng ở teacher.js, exam-answers.js. Sửa file này thì tăng ?v= ở library.js (SOAN), soan/run.js, teacher.html. */
window.GBExamOpen = (function () {
  'use strict';
  var L = [], O = {}, MAX = 120, S = {}, sty = null, live = null;
  var of = function (n) { return L.filter(function (x) { return x.n === +n; })[0]; }, clk = function (t) { t = Math.max(0, Math.round(t || 0)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); };
  var el = function (t, c) { var e = document.createElement(t); if (c) e.className = c; return e; };
  var CSS = '#qs textarea.gap{display:block!important;box-sizing:border-box;width:100%!important;height:auto;min-height:56px;margin:8px 0 0!important;padding:10px 12px!important;border:1px solid #6B6F78!important;border-radius:0!important;background:#fff;font:inherit;font-weight:500;line-height:1.55;text-align:left!important;resize:vertical;max-width:none!important}#qs textarea.gap.lg{min-height:150px}#qs textarea.gap:focus{outline:2px solid #C9922B;outline-offset:0}'
    + '#qs .gbo-v>textarea.gap{display:none!important}.gbo{display:flex;flex-wrap:nowrap;align-items:center;gap:0 20px;height:44px;margin:4px 0 0;-webkit-user-select:none;user-select:none}.gbo button{all:unset;box-sizing:border-box;cursor:pointer;height:44px;display:flex;align-items:center;white-space:nowrap;font:700 15px/1.2 "Be Vietnam Pro",Arial,Helvetica,sans-serif;color:#16181D}.gbo button::after{content:attr(data-x);text-decoration:underline;text-underline-offset:4px}.gbo button:focus-visible{outline:3px solid #C9922B;outline-offset:2px}.gbo button:disabled{color:#5F6B7A;cursor:default}.gbo button:disabled::after{text-decoration:none}.gbo button.on{color:#8A6100}.gbo button.rec{color:#B42318}.gbo [hidden]{display:none!important}'
    + '.gbo-p{display:grid;grid-template-columns:44px minmax(0,1fr) auto;grid-auto-flow:column;grid-auto-columns:auto;align-items:center;gap:0 12px;height:44px;margin:8px 0 0;border-bottom:1px solid #DDD9D0;-webkit-user-select:none;user-select:none}.gbo-p button{all:unset;box-sizing:border-box;cursor:pointer;height:44px;display:flex;align-items:center;font:600 15px/1.2 "Be Vietnam Pro",Arial,Helvetica,sans-serif;color:#5F6B7A}.gbo-p button[data-x]::after{content:attr(data-x);text-decoration:underline;text-underline-offset:4px}.gbo-p button.on[data-x]{color:#8A6100;font-weight:700}.gbo-p button:focus-visible,.gbo-p input:focus-visible{outline:3px solid #C9922B;outline-offset:-2px}'
    + '.gbo-p .gbo-i{width:44px;height:44px;justify-content:center;background:#16181D}.gbo-i i{display:block;width:14px;height:16px;background:#fff;clip-path:polygon(0 0,100% 50%,0 100%)}.gbo-i.on i{clip-path:polygon(0 0,34% 0,34% 100%,0 100%,0 0,66% 0,100% 0,100% 100%,66% 100%,66% 0)}.gbo-p .gbo-i:disabled{background:#C9C6BE;cursor:default}'
    + '.gbo-p input{-webkit-appearance:none;appearance:none;width:100%;min-width:0;height:44px;margin:0;padding:0;border:0;background:none;cursor:pointer}.gbo-p input:disabled{cursor:default;opacity:1}.gbo-p input::-webkit-slider-runnable-track{height:4px;background:linear-gradient(90deg,#C9922B var(--p,0%),#CFCBC1 var(--p,0%))}.gbo-p input::-moz-range-track{height:4px;background:linear-gradient(90deg,#C9922B var(--p,0%),#CFCBC1 var(--p,0%))}.gbo-p input::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:20px;margin-top:-8px;border:0;border-radius:0;background:#16181D}.gbo-p input::-moz-range-thumb{width:12px;height:20px;border:0;border-radius:0;background:#16181D}.gbo-p input:disabled::-webkit-slider-thumb{width:4px}.gbo-p input:disabled::-moz-range-thumb{width:4px}'
    + '.gbo-t{font:500 15px/1.2 "Be Vietnam Pro",Arial,Helvetica,sans-serif;font-variant-numeric:tabular-nums;color:#5F6B7A;white-space:nowrap}.gbo-t::after{content:attr(data-x)}'
    + '@media(min-width:901px){:is(#a#a#a,html) #qs .qi>.qt.gbo-2{display:grid!important;grid-template-columns:minmax(0,var(--gw,50%)) 24px minmax(0,1fr);align-items:stretch}.gbo-2>*{grid-column:1/-1}#qs .gbo-2>.gbo-src{grid-column:1;grid-row:2;min-width:0;padding-right:8px;line-height:1.7}#qs .gbo-2>.gbo-x{grid-column:2;grid-row:2;position:relative;cursor:col-resize;touch-action:none}.gbo-x::before{content:"";position:absolute;left:11px;top:0;bottom:0;width:1px;background:#CFCBC1}.gbo-x::after{content:"";position:absolute;left:10px;top:50%;width:3px;height:44px;margin-top:-22px;background:#8F8A7E}#qs .gbo-2>textarea.gap.lg{grid-column:3;grid-row:2;margin:0!important;min-height:180px;height:auto}#qs .gbo-2>.gbo-s{grid-column:3;grid-row:3}#qs .gbo-1>.gbo-src{height:calc(100vh - 364px);min-height:240px;overflow:auto}#qs .gbo-1>textarea.gap.lg{height:100%;resize:none}}'
    + '@media(max-width:900px){.gbo-x{display:none}#qs .gbo-1>textarea.gap.lg{min-height:36vh}}#qs .gbo-p+textarea.gap{margin-top:12px!important}'
    + '.gbo-s{display:block;min-height:22px;margin:2px 0 0;font:500 15px/1.45 "Be Vietnam Pro",Arial,Helvetica,sans-serif;color:#5F6B7A}.gbo-s::after{content:attr(data-x)}.gbo-s.ok{color:#15803D}.gbo-s.no{color:#B42318}';
  /* ---- nghe: nút phát, dừng, thanh chạy, thời gian. Mock có số lượt: một lượt là từ đầu tới hết, dừng rồi nghe tiếp không mất lượt, không tua được ---- */
  var pk = function (n) { return 'plays-' + ((window.DATA || {}).code || '') + '-q' + n; }, used = function (n) { try { return +localStorage.getItem(pk(n)) || 0; } catch (e) { return 0; } }, use = function (n) { try { localStorage.setItem(pk(n), used(n) + 1); } catch (e) { /* máy không cho lưu */ } };
  function btn(b, x, f, c) { var e = el('button', c); e.type = 'button'; e.dataset.x = x; e.setAttribute('aria-label', x); e._go = f; b.append(e); return e; }
  var name = function (e, x) { e.dataset.x = x; e.setAttribute('aria-label', x); }, PL = {};
  function quiet(but) { Object.keys(PL).forEach(function (k) { if (PL[k] !== but && PL[k].a) PL[k].a.pause(); }); }
  /* o: {k: khóa, url(), len: giây (bản thu không tự báo dài bao nhiêu), lim, n: câu tính lượt, slow, ask: lúc soạn, xin màn hình soạn link giọng đọc, bad()} */
  function player(o) {
    var p = PL[o.k] = PL[o.k] || { t: 0, slow: false }, e = el('div', 'gbo-p'), go = el('button', 'gbo-i'), r = el('input'), tm = el('span', 'gbo-t'), sl, lf, drag = false; p.o = o; go.type = 'button'; go.append(el('i')); e.append(go, r, tm);
    r.type = 'range'; r.min = 0; r.step = 0.05; r.value = 0; r.setAttribute('aria-label', 'Position'); r.disabled = !!o.lim;
    if (o.slow) { sl = btn(e, 'Slow', function () { p.slow = !p.slow; if (p.a) p.a.playbackRate = p.slow ? 0.75 : 1; p.paint(); }); } if (o.lim) { lf = el('span', 'gbo-t'); e.append(lf); }
    var dur = function () { return p.a && isFinite(p.a.duration) && p.a.duration > 0 ? p.a.duration : o.len || 0; }, on = function () { return !!p.a && !p.a.paused && !p.a.ended; }, mid = function () { return !!p.a && !p.a.ended && p.a.currentTime > 0; };
    p.paint = function () {
      var d = dur(), t = p.a ? p.a.ended ? d : p.a.currentTime : 0, left = o.lim ? Math.max(0, o.lim - used(o.n)) : 1; go.classList.toggle('on', on()); go.setAttribute('aria-label', on() ? 'Pause' : 'Play'); go.disabled = !on() && !mid() && !left || !!p.wait;
      r.max = d || 1; if (!drag) r.value = t; e.style.setProperty('--p', (d ? Math.min(100, (drag ? +r.value : t) / d * 100) : 0) + '%'); r.setAttribute('aria-valuetext', clk(t)); tm.dataset.x = clk(t) + ' / ' + clk(d); if (sl) { sl.classList.toggle('on', p.slow); sl.setAttribute('aria-pressed', p.slow); } if (lf) lf.dataset.x = left + ' left';
    };
    function make(u) {
      if (p.a) p.a.pause(); var a = p.a = new Audio(); p.u = u; a.preload = 'metadata'; a.preservesPitch = true; ['loadedmetadata', 'timeupdate', 'play', 'pause', 'ended'].forEach(function (t) { a.addEventListener(t, function () { if (p.a === a) p.paint(); }); }); a.src = u; a.playbackRate = p.slow ? 0.75 : 1;
      a.addEventListener('error', function () { if (p.a !== a) return; p.a = null; if (p.hot) o.bad(); p.hot = false; p.paint(); });
    }
    function run() {
      quiet(p); var fresh = !mid(); p.hot = true; if (!p.a) make(p.u); p.a.playbackRate = p.slow ? 0.75 : 1; var tick = function () { if (!on()) return; if (!document.contains(e) && PL[o.k].o === o) { p.a.pause(); return; } if (PL[o.k].o === o) { p.paint(); requestAnimationFrame(tick); } };
      Promise.resolve(p.a.play()).then(function () { if (fresh && o.lim) use(o.n); p.paint(); tick(); }, function (z) { if (z && z.name === 'NotSupportedError') o.bad(); p.paint(); });
    }
    go._go = function () { if (on()) { p.a.pause(); p.paint(); return; } if (live) return; if (o.ask && !mid()) { p.wait = true; p.paint(); p.got = function (u) { p.wait = false; if (u) { if (u !== p.u || !p.a) make(u); run(); } else p.paint(); }; o.ask(); return; } if (p.u !== o.url() || !p.a) make(o.url()); run(); };
    r.addEventListener('input', function () { drag = true; p.paint(); }); r.addEventListener('change', function () { drag = false; if (!p.a && !o.ask) make(o.url()); if (p.a) p.a.currentTime = +r.value; p.paint(); });
    if (!o.ask && p.u !== o.url()) make(o.url()); p.paint(); return e;
  }
  /* ---- thu âm ---- */
  var KIND = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'], can = function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); };
  function voice(x, ta, bar, say) {
    var s = S[x.n] = S[x.n] || { st: '', n: 0 }, was = /(\d+:\d\d)/.exec(ta.value);
    var rec = btn(bar, 'Record', function () { if (s.st === 'rec') stop(); else go(); }, 'rec'), again = btn(bar, 'Send again', function () { send(); }), mine = el('div', 'gbo-m'), of0 = ''; bar.after(mine);
    var hearMine = function () { var u = s.url && s.st !== 'rec' ? s.url : ''; if (u === of0) return; of0 = u; mine.replaceChildren(); if (u) { if (PL['me' + x.n] && PL['me' + x.n].u !== u) { if (PL['me' + x.n].a) PL['me' + x.n].a.pause(); delete PL['me' + x.n]; } mine.append(player({ k: 'me' + x.n, url: function () { return s.url; }, len: s.secs, bad: function () { say('Không nghe lại được trên máy này.', 'no'); } })); } };
    s.paint = function () {
      if (!bar.isConnected) return; var off = ta.disabled, r = s.st === 'rec'; name(rec, r ? 'Stop ' + clk((Date.now() - s.t0) / 1000) : s.blob || was || s.ok ? 'Record again' : 'Record'); rec.disabled = off || s.st === 'ask' || s.st === 'send' || !!(live && live !== s); hearMine(); again.hidden = s.st !== 'bad';
      if (s.st === 'ask') say('Bấm Cho phép để trang dùng micro.'); else if (r) say('Đang thu, tối đa ' + MAX / 60 + ' phút. Nói xong bấm Stop.', 'no'); else if (s.st === 'send') say('Đang gửi…'); else if (s.st === 'bad') say(s.why || 'Chưa gửi được. Kiểm tra mạng rồi bấm Send again.', 'no'); else if (s.st === 'mic') say(s.why, 'no'); else if (s.st === 'late') say('Bài đã nộp nên bản thu này không gửi cho giáo viên.'); else if (s.ok || was) say('Đã gửi bản thu ' + (s.ok || was[1]) + (off ? '.' : '. Thu lại thì lấy bản mới.'), 'ok'); else say(off ? 'Không có bản thu.' : 'Nghe câu hỏi rồi bấm Record để trả lời.');
    };
    function miss(why) { s.st = 'mic'; s.why = why; if (live === s) live = null; all(); }
    function go() {
      if (O.tell) { miss('Bản xem thử không thu âm. Đăng rồi mở đề bằng mã học viên để thử.'); return; }
      if (!can()) { miss('Trình duyệt này không thu âm được. Mở link bằng Safari hoặc Chrome rồi làm tiếp.'); return; } if (live) return; quiet(); live = s; s.st = 'ask'; all();
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (m) {
        var type = KIND.filter(function (k) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(k); })[0], r = new MediaRecorder(m, type ? { mimeType: type, audioBitsPerSecond: 48000 } : {}), parts = [];
        s.mr = r; r.ondataavailable = function (e) { if (e.data && e.data.size) parts.push(e.data); };
        r.onstop = function () { clearInterval(s.tick); m.getTracks().forEach(function (t) { t.stop(); }); live = null; s.secs = Math.max(1, Math.round((Date.now() - s.t0) / 1000)); if (s.url) URL.revokeObjectURL(s.url); s.blob = new Blob(parts, { type: (r.mimeType || type || 'audio/mp4').split(';')[0] }); s.url = URL.createObjectURL(s.blob); send(); };
        r.start(1000); s.t0 = Date.now(); s.st = 'rec'; s.tick = setInterval(function () { if (Date.now() - s.t0 >= MAX * 1000) stop(); else s.paint(); }, 250); all();
      }).catch(function (e) { miss(e && /NotAllowed|Security/.test(e.name) ? 'Trang chưa được dùng micro. Bật micro cho trang trong cài đặt trình duyệt. Đang mở trong Zalo thì mở bằng Safari hoặc Chrome.' : e && e.name === 'NotFoundError' ? 'Máy này không có micro.' : 'Không mở được micro. Đóng ứng dụng khác đang dùng micro rồi thử lại.'); });
    }
    function stop() { if (s.mr && s.mr.state !== 'inactive') s.mr.stop(); }
    function send() {
      var end = function (saved) { s.st = saved ? '' : 'late'; if (saved) { s.ok = clk(s.secs); put('Recorded ' + s.ok); } all(); }; s.st = 'send'; s.why = ''; all();
      if (!O.code || O.code === '0000') { setTimeout(function () { end(true); }, 0); return; }
      var f = new FormData(); f.append('code', O.code); f.append('asg', (window.DATA || {}).code || ''); f.append('q', x.n); f.append('secs', s.secs); f.append('file', s.blob, 'voice');
      fetch(O.sb.url + '/functions/v1/exam-voice', { method: 'POST', headers: { apikey: O.sb.key, Authorization: 'Bearer ' + O.sb.key }, body: f }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || r.status); end(j.saved); }); })
        .catch(function (e) { s.st = 'bad'; s.why = /empty/.test(e.message) ? 'Bản thu trống, thu lại nhé.' : ''; all(); });
    }
    /* ô trả lời có thể đã được vẽ lại trong lúc gửi: tìm ô đang hiện, không có thì chờ lần vẽ sau */
    function put(v) { var q = document.getElementById('q' + x.n), t = q && q.closest('.qt'), a = t && t.querySelector('textarea.gap'); if (!a) { s.wait = v; return; } s.wait = ''; a.value = v; a.dispatchEvent(new Event('input', { bubbles: true })); }
    if (s.wait) setTimeout(function () { if (s.wait) put(s.wait); }, 0); s.paint();
  }
  /* đang thu, đang gửi mà rời trang thì hỏi lại; xong là gỡ ra */
  var leave = function (e) { e.preventDefault(); e.returnValue = ''; }, set = false;
  function guard() { var on = Object.keys(S).some(function (k) { return /rec|send|bad/.test(S[k].st); }); if (on === set) return; set = on; (on ? addEventListener : removeEventListener)('beforeunload', leave); }
  function all() { guard(); Object.keys(S).forEach(function (k) { if (S[k].paint) S[k].paint(); }); }
  /* ---- gắn vào khung ---- */
  function dress() {
    /* bài chỉ có câu giáo viên chấm: máy không có câu nào để đếm */
    document.querySelectorAll('.score').forEach(function (e) { if (/^0 \/ 0$/.test(e.textContent.trim())) { e.textContent = 'Đã nộp'; var n = e.parentNode.querySelector('.muted'); if (n) n.textContent = 'Bài này giáo viên chấm, xem điểm ở Học liệu.'; } });
    L.forEach(function (x) {
      var q = document.getElementById('q' + x.n), t = q && q.closest('.qt'), a = t && t.querySelector('.gap'); if (!a || t.querySelector('.gbo-s')) return;
      var bar = el('div', 'gbo'), st = el('span', 'gbo-s'), say = function (m, c) { st.dataset.x = m; st.className = 'gbo-s' + (c ? ' ' + c : ''); }; st.setAttribute('role', 'status'); say('');
      if (x.u) a.before(player({ k: 'q' + x.n, n: x.n, url: function () { return x.u; }, slow: x.t === 'dict', lim: O.mock && !O.edit && !O.tell ? (x.t === 'dict' ? 3 : 2) : 0, ask: O.tell ? function () { O.tell(x.n, 1); } : null, bad: function () { say('Không tải được phần nghe. Kiểm tra mạng rồi bấm lại.', 'no'); st.hidden = false; } }));
      if (x.t === 'voice' && !O.edit && !O.ic) a.before(bar); a.after(st); if (O.ic) { st.hidden = true; return; }
      if (x.t === 'voice' && !O.edit) { t.classList.add('gbo-v'); voice(x, a, bar, say); return; }
      if (x.t === 'text') { a.classList.add('lg'); pair(t, a); } var fit = function () { if (t.classList.contains('gbo-1')) a.style.height = ''; else a.style.height = 'auto'; if (a.scrollHeight && !t.classList.contains('gbo-1')) a.style.height = a.scrollHeight + 2 + 'px'; if (x.t === 'text' && !O.edit) { var n = a.value.trim() ? a.value.trim().split(/\s+/).length : 0; say(n + (n === 1 ? ' word' : ' words')); } }; if (O.edit) st.hidden = true; a.addEventListener('input', fit); fit();
    });
  }
  /* dịch, viết đoạn: hai khung như Writing, bên trái là văn bản, bên phải là ô viết, kéo vạch giữa để chỉnh; máy hẹp thì trên dưới. gbo-1: phần chỉ có một đoạn thì hai khung cao hết màn hình, mỗi bên tự cuộn */
  function pair(t, a) {
    var s = [].filter.call(t.children, function (z) { return z.tagName === 'SPAN' && !/\bqn\b|gbo/.test(z.className); })[0]; if (!s || !O.edit && !s.textContent.trim()) return;
    var x = el('i', 'gbo-x'); s.classList.add('gbo-src'); s.after(x); t.classList.add('gbo-2'); t.classList.toggle('gbo-1', !O.edit && !O.ic && document.querySelectorAll('#qs .qi').length === 1); a.placeholder = a.placeholder || 'Type your answer here...';
    var put = function (v) { t.style.setProperty('--gw', v + '%'); }, w = 0; try { w = +localStorage.getItem('gb_tr_w') || 0; } catch (e) { /* bị chặn */ } if (w >= 25 && w <= 75) put(w);
    x.addEventListener('pointerdown', function (e) { e.preventDefault(); x.setPointerCapture(e.pointerId); x._on = true; }); x.addEventListener('pointermove', function (e) { if (!x._on) return; var r = t.getBoundingClientRect(); w = Math.max(25, Math.min(75, Math.round((e.clientX - r.left) / r.width * 100))); put(w); }); x.addEventListener('pointerup', function () { x._on = false; try { if (w) localStorage.setItem('gb_tr_w', w); } catch (e) { /* bị chặn */ } });
  }
  function start(list, o) {
    L = list || []; O = o || {}; var held = false, hold = function (e) { /* đang thu hoặc đang gửi thì chưa nộp, kẻo mất bản thu; gửi lỗi thì chỉ chặn một lần */
      var b = e.target.closest && e.target.closest('button'); if (!b || !/^Submit\b/.test(b.textContent.trim())) return; var k = Object.keys(S).filter(function (n) { return /rec|ask|send/.test(S[n].st) || S[n].st === 'bad' && !held; })[0]; if (!k) return;
      e.stopImmediatePropagation(); e.preventDefault(); if (S[k].st === 'bad') held = true; var q = document.getElementById('q' + k), t = q && q.closest('.qi'); if (t) t.scrollIntoView({ block: 'center' }); alert(S[k].st === 'rec' ? 'Đang thu câu ' + k + '. Bấm Stop trước khi nộp.' : S[k].st === 'bad' ? 'Bản thu câu ' + k + ' chưa gửi được. Bấm Send again rồi nộp.' : 'Bản thu câu ' + k + ' đang gửi, chờ vài giây rồi nộp.');
    }; if (!O.edit && !O.ic) addEventListener('click', hold, true); var hit = function (e) { return e.target.closest && e.target.closest('.gbo button,.gbo-p button,.gbo-p input'); };
    ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'dblclick'].forEach(function (t) { addEventListener(t, function (e) { if (hit(e)) e.stopImmediatePropagation(); }, { capture: true, passive: true }); });
    addEventListener('click', function (e) { var b = hit(e); if (!b) return; e.stopImmediatePropagation(); e.preventDefault(); if (!b.disabled && b._go) b._go(); }, true); addEventListener('message', function (e) { var m = e.source === parent && e.data && e.data.line, p = m && PL['q' + m.n]; if (p && p.got) { var f = p.got; p.got = null; f(m.u); } }); addEventListener('keydown', function (e) { var h = hit(e); if (h && (h.tagName === 'INPUT' ? /^(?:Arrow|Home|End|Page)/ : /^(?:Enter| )$/).test(e.key)) e.stopImmediatePropagation(); }, true);
    var up = function () { sty = el('style'); sty.textContent = CSS; document.head.append(sty); new MutationObserver(dress).observe(document.body, { childList: true, subtree: true }); dress(); }; if (document.body) up(); else addEventListener('DOMContentLoaded', up, { once: true });
  }
  /* ---- so bài làm với script: không kể hoa thường, dấu câu ---- */
  var plain = function (w) { return w.toLowerCase().normalize('NFC').replace(/[\u2018\u2019]/g, "'").replace(/[^\p{L}\p{N}']/gu, '').replace(/^'+|'+$/g, ''); }, cut = function (s) { return String(s || '').replace(/[-–—/]/g, ' ').split(/\s+/).filter(plain); };
  function one(a, b) {
    var A = cut(a), B = cut(b), x = A.map(plain), y = B.map(plain), n = x.length, m = y.length, D = [], i, j, ops = [], hit = 0; if (n * m > 4e6) return { pct: 0, ops: [] };
    for (i = n; i >= 0; i--) { D[i] = new Uint16Array(m + 1); if (i < n) for (j = m - 1; j >= 0; j--) D[i][j] = x[i] === y[j] ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]); }
    i = j = 0; while (i < n || j < m) { if (i < n && j < m && x[i] === y[j]) { ops.push(['=', A[i]]); hit++; i++; j++; } else if (i < n && (j >= m || D[i + 1][j] >= D[i][j + 1])) ops.push(['+', A[i++]]); else ops.push(['-', B[j++]]); }
    return { pct: Math.max(n, m) ? Math.round(hit * 100 / Math.max(n, m)) : 0, ops: ops };
  }
  /* script có thể là nhiều bản được nhận: lấy bản giống nhất */
  function diff(a, b) { return [].concat(b).map(function (z) { return one(a, z); }).sort(function (p, q) { return q.pct - p.pct; })[0] || { pct: 0, ops: [] }; }
  /* sai, thừa: đỏ gạch ngang; thiếu: xanh lá gạch dưới */
  function show(d) { var f = document.createDocumentFragment(); d.ops.forEach(function (o, i) { if (i) f.append(' '); if (o[0] === '=') { f.append(o[1]); return; } var e = el(o[0] === '+' ? 'del' : 'ins'); e.style.cssText = o[0] === '+' ? 'color:#B42318' : 'color:#15803D;text-underline-offset:3px'; e.textContent = o[1]; f.append(e); }); return f; }
  return { start: start, is: function (n) { return !O.ic && !!of(n); }, diff: diff, show: show, clk: clk };
})();
