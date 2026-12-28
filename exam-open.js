/* Câu mở của đề soạn trong Học liệu (Bảo yêu cầu 28/12/2026): nghe chép chính tả (dict), dịch đoạn văn, viết đoạn (text), nghe câu hỏi rồi thu âm trả lời (voice).
   Danh sách ở live.open = [{n: số câu, t: loại, u: link giọng đọc}]; bản soạn thì u là câu máy đọc, exam-publish.js đổi thành link trước khi đăng nên câu gốc không lộ.
   dict chấm bằng máy như câu điền. text, voice do giáo viên chấm: bảng open_answers, file thu ở kho riêng tư voice (Edge Function exam-voice).
   Nút không có chữ trong trang (nhãn vẽ bằng CSS) để vị trí highlight không lệch.
   diff() so bài làm với script, dùng ở teacher.js, exam-answers.js. Sửa file này thì tăng ?v= ở library.js (SOAN), soan/run.js, teacher.html. */
window.GBExamOpen = (function () {
  'use strict';
  var L = [], O = {}, MAX = 120, S = {}, now = null, sty = null, live = null;
  var of = function (n) { return L.filter(function (x) { return x.n === +n; })[0]; }, clk = function (t) { t = Math.max(0, Math.round(t || 0)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); };
  var el = function (t, c) { var e = document.createElement(t); if (c) e.className = c; return e; };
  var CSS = '#qs textarea.gap{display:block!important;box-sizing:border-box;width:100%!important;height:auto;min-height:56px;margin:8px 0 0!important;padding:10px 12px!important;border:1px solid #6B6F78!important;border-radius:0!important;background:#fff;font:inherit;font-weight:500;line-height:1.55;text-align:left!important;resize:vertical;max-width:none!important}#qs textarea.gap.lg{min-height:150px}#qs textarea.gap:focus{outline:2px solid #C9922B;outline-offset:0}'
    + '#qs .gbo-v>textarea.gap{display:none!important}.gbo{display:flex;flex-wrap:nowrap;align-items:center;gap:0 20px;height:44px;margin:4px 0 0;-webkit-user-select:none;user-select:none}.gbo button{all:unset;box-sizing:border-box;cursor:pointer;height:44px;display:flex;align-items:center;white-space:nowrap;font:700 15px/1.2 "Be Vietnam Pro",Arial,Helvetica,sans-serif;color:#16181D}.gbo button::after{content:attr(data-x);text-decoration:underline;text-underline-offset:4px}.gbo button:focus-visible{outline:3px solid #C9922B;outline-offset:2px}.gbo button:disabled{color:#5F6B7A;cursor:default}.gbo button:disabled::after{text-decoration:none}.gbo button.on{color:#8A6100}.gbo button.rec{color:#B42318}.gbo [hidden]{display:none!important}'
    + '.gbo-s{display:block;min-height:22px;margin:2px 0 0;font:500 15px/1.45 "Be Vietnam Pro",Arial,Helvetica,sans-serif;color:#5F6B7A}.gbo-s::after{content:attr(data-x)}.gbo-s.ok{color:#15803D}.gbo-s.no{color:#B42318}';
  /* ---- nghe ---- */
  function quiet() { if (now) { now.a.pause(); var f = now.f; now = null; f(); } }
  function hear(url, rate, done, fail) { quiet(); var a = new Audio(url), me = { a: a, f: done }; now = me; a.preservesPitch = true; a.playbackRate = rate; var end = function () { if (now === me) { now = null; done(); } }; a.onended = end; a.onerror = function () { if (now === me) { end(); fail(); } }; var p = a.play(); if (p && p.catch) p.catch(function (e) { if (e.name !== 'AbortError') { end(); fail(); } }); }
  var pk = function (n) { return 'plays-' + ((window.DATA || {}).code || '') + '-q' + n; }, used = function (n) { try { return +localStorage.getItem(pk(n)) || 0; } catch (e) { return 0; } }, use = function (n) { try { localStorage.setItem(pk(n), used(n) + 1); } catch (e) { /* máy không cho lưu */ } };
  function btn(b, x, f, c) { var e = el('button', c); e.type = 'button'; e.dataset.x = x; e.setAttribute('aria-label', x); e._go = f; b.append(e); return e; }
  var name = function (e, x) { e.dataset.x = x; e.setAttribute('aria-label', x); };
  function ears(x, bar, say) {
    if (!x.u) return; var lim = O.mock && !O.edit ? (x.t === 'dict' ? 3 : 2) : 0, bs = [], paint = function () { var left = lim - used(x.n); bs.forEach(function (b) { b[0].classList.remove('on'); name(b[0], b[1] + (lim && b === bs[0] ? ' (' + Math.max(0, left) + ' left)' : '')); b[0].disabled = !!lim && left < 1; }); };
    [['Listen', 1]].concat(x.t === 'dict' ? [['Slow', 0.75]] : []).forEach(function (r) {
      var b = btn(bar, r[0], function () { if (O.tell) { O.tell(x.n, r[1]); return; } if (b.classList.contains('on')) { quiet(); return; } if (live) return; hear(x.u, r[1], paint, function () { say('Không tải được phần nghe. Kiểm tra mạng rồi bấm lại.', 'no'); }); if (lim) use(x.n); paint(); b.disabled = false; b.classList.add('on'); name(b, 'Stop'); }); bs.push([b, r[0]]);
    }); paint();
  }
  /* ---- thu âm ---- */
  var KIND = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'], can = function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); };
  function voice(x, ta, bar, say) {
    var s = S[x.n] = S[x.n] || { st: '', n: 0 }, was = /(\d+:\d\d)/.exec(ta.value);
    var rec = btn(bar, 'Record', function () { if (s.st === 'rec') stop(); else go(); }, 'rec'), mine = btn(bar, 'Play mine', function () { if (mine.classList.contains('on')) { quiet(); return; } hear(s.url, 1, s.paint, function () { say('Không nghe lại được trên máy này.', 'no'); }); mine.classList.add('on'); name(mine, 'Stop'); }), again = btn(bar, 'Send again', function () { send(); });
    s.paint = function () {
      if (!bar.isConnected) return; var off = ta.disabled, r = s.st === 'rec'; name(rec, r ? 'Stop ' + clk((Date.now() - s.t0) / 1000) : s.blob || was || s.ok ? 'Record again' : 'Record'); rec.disabled = off || s.st === 'ask' || s.st === 'send' || !!(live && live !== s); mine.hidden = !s.url || r || s.st === 'bad'; mine.classList.remove('on'); name(mine, 'Play mine'); again.hidden = s.st !== 'bad';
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
      ears(x, bar, say); if (bar.children.length || x.t === 'voice') a.before(bar); a.after(st); if (O.ic) { st.hidden = true; return; }
      if (x.t === 'voice' && !O.edit) { t.classList.add('gbo-v'); voice(x, a, bar, say); return; }
      if (x.t === 'text') a.classList.add('lg'); var fit = function () { a.style.height = 'auto'; if (a.scrollHeight) a.style.height = a.scrollHeight + 2 + 'px'; if (x.t === 'text' && !O.edit) { var n = a.value.trim() ? a.value.trim().split(/\s+/).length : 0; say(n + (n === 1 ? ' word' : ' words')); } }; if (O.edit) st.hidden = true; a.addEventListener('input', fit); fit();
    });
  }
  function start(list, o) {
    L = list || []; O = o || {}; var held = false, hold = function (e) { /* đang thu hoặc đang gửi thì chưa nộp, kẻo mất bản thu; gửi lỗi thì chỉ chặn một lần */
      var b = e.target.closest && e.target.closest('button'); if (!b || !/^Submit\b/.test(b.textContent.trim())) return; var k = Object.keys(S).filter(function (n) { return /rec|ask|send/.test(S[n].st) || S[n].st === 'bad' && !held; })[0]; if (!k) return;
      e.stopImmediatePropagation(); e.preventDefault(); if (S[k].st === 'bad') held = true; var q = document.getElementById('q' + k), t = q && q.closest('.qi'); if (t) t.scrollIntoView({ block: 'center' }); alert(S[k].st === 'rec' ? 'Đang thu câu ' + k + '. Bấm Stop trước khi nộp.' : S[k].st === 'bad' ? 'Bản thu câu ' + k + ' chưa gửi được. Bấm Send again rồi nộp.' : 'Bản thu câu ' + k + ' đang gửi, chờ vài giây rồi nộp.');
    }; if (!O.edit && !O.ic) addEventListener('click', hold, true); var hit = function (e) { return e.target.closest && e.target.closest('.gbo button'); };
    ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'dblclick'].forEach(function (t) { addEventListener(t, function (e) { if (hit(e)) e.stopImmediatePropagation(); }, { capture: true, passive: true }); });
    addEventListener('click', function (e) { var b = hit(e); if (!b) return; e.stopImmediatePropagation(); e.preventDefault(); if (!b.disabled) b._go(); }, true); addEventListener('keydown', function (e) { if (hit(e) && (e.key === 'Enter' || e.key === ' ')) e.stopImmediatePropagation(); }, true);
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
