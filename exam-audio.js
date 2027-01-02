/* Phần nghe của đề soạn trong Học liệu, dùng chung cho mọi chương trình: trang học sinh (soan/run.js), bản xem lúc soạn (exam-preview.js) và lúc đăng (exam-publish.js).
   Trong nháp: S.audio = [{src, name, dur}], mỗi phần có au = [số file, giây bắt đầu hoặc null]. Trong đề: snd = [src, từ giây, đến giây hoặc null, dài bao nhiêu giây].
   Khung IELTS Listening có sẵn thẻ #aud: wrap() cho thẻ đó phát từng khúc như một file liền (src "snd:all" là cả bài, "snd:0" là Part 1), nên một file cả bài hay bốn file rời đều chạy.
   Khung còn lại chưa có thanh nghe: bar() đặt thanh nghe ở đầu khung câu hỏi. Sửa file này thì tăng ?v= ở library.js (SOAN), soan/run.js. */
window.GBExamAudio = (function () {
  'use strict';
  function cut(S, at) {
    var F = S.audio || [], U = at.map(function (i) { return S.parts[i].au || null; });
    return U.map(function (u) {
      var f = u && F[u[0]]; if (!f) return null; var a = u[1] || 0, nx = u[1] == null ? null : U.reduce(function (m, z) { return z && z[0] === u[0] && z[1] != null && z[1] > a && (m == null || z[1] < m) ? z[1] : m; }, null);
      return [f.src, a, nx, Math.max(1, Math.round((nx == null ? f.dur : nx) - a))];
    });
  }
  function wrap(a, snd) {
    var P = HTMLMediaElement.prototype, raw = function (k) { return Object.getOwnPropertyDescriptor(P, k); }, C = raw('currentTime'), D = raw('duration'), S = raw('src'), L = [], off = [], i = 0, want = false, fin = false, pend = null, name = '', cur = '';
    var at = function () { return C.get.call(a); }, len = function (k) { var x = L[k]; if (!x) return 0; var d = D.get.call(a); return x[2] != null ? x[2] - x[1] : k === i && isFinite(d) && d > 0 ? d - x[1] : x[3]; }, say = function (t) { a.dispatchEvent(new Event(t)); };
    var play = function () { var p = P.play.call(a); return p && p.then ? p : Promise.resolve(); };
    function load(k, t, force) { i = k; if (force || cur !== L[k][0]) { cur = L[k][0]; pend = t; S.set.call(a, cur); return true; } if (a.readyState < 1) { pend = t; return false; } pend = null; C.set.call(a, t); return false; }
    function next() { var last = L[i]; if (i < L.length - 1) { i++; if (L[i][0] === last[0] && L[i][1] === last[2]) return; if (load(i, L[i][1]) && want) play().catch(function () { /* trang tự thử lại */ }); return; } want = false; fin = true; P.pause.call(a); say('ended'); }
    a.addEventListener('loadedmetadata', function () { if (pend != null) { var t = pend; pend = null; if (t > 0) C.set.call(a, t); } });
    a.addEventListener('timeupdate', function (e) { if (!e.isTrusted) return; if (pend != null || fin) { e.stopImmediatePropagation(); return; } var x = L[i]; if (x && x[2] != null && at() >= x[2]) next(); });
    a.addEventListener('ended', function (e) { if (!e.isTrusted) return; e.stopImmediatePropagation(); if (!fin && L.length) next(); });
    a.load = function () { /* đặt src là đã tải */ };
    a.play = function () { want = true; if (fin) { fin = false; load(0, L[0][1]); } return play(); };
    a.pause = function () { want = false; P.pause.call(a); };
    Object.defineProperty(a, 'src', { configurable: true, get: function () { return name; }, set: function (v) {
      name = String(v); var m = /snd:(all|\d+)$/.exec(name); if (!m) { L = []; S.set.call(a, name); return; } want = false; fin = false;
      L = (m[1] === 'all' ? snd : [snd[+m[1]]]).filter(Boolean); var s = 0; off = L.map(function (x) { var o = s; s += x[3]; return o; }); if (L.length) load(0, L[0][1], true); else { cur = ''; S.set.call(a, 'about:blank'); }
    } });
    Object.defineProperty(a, 'ended', { configurable: true, get: function () { return fin; } });
    Object.defineProperty(a, 'duration', { configurable: true, get: function () { return L.length ? off[L.length - 1] + len(L.length - 1) : NaN; } });
    Object.defineProperty(a, 'currentTime', { configurable: true, get: function () { if (!L.length) return 0; if (fin) return a.duration; return off[i] + Math.max(0, (pend != null ? pend : at()) - L[i][1]); }, set: function (v) {
      if (!L.length) return; var k = 0, go = want; while (k < L.length - 1 && v >= off[k + 1]) k++; fin = false; if (load(k, L[k][1] + Math.max(0, v - off[k])) && go) play().catch(function () { /* trang tự thử lại */ });
    } });
    return a;
  }

  /* thanh nghe cho khung chưa có sẵn: không có chữ nào trong thanh (nhãn nằm ở thuộc tính) để vị trí highlight trong khung câu hỏi không lệch.
     Mock: nghe tối đa 2 lượt, dừng rồi nghe tiếp được, không tua (Bảo yêu cầu 28/12/2026). Practice, In-class: dừng, lùi 5 giây, kéo tới chỗ bất kỳ. */
  var CSS = '.gbau{position:sticky;top:-1px;z-index:6;display:flex;align-items:center;gap:12px;height:44px;margin:0 0 14px;border-bottom:1px solid #DDD9D0;background:#fff;-webkit-user-select:none;user-select:none}.gbau button{all:unset;box-sizing:border-box;flex:none;height:44px;display:flex;align-items:center;font:600 15px Be Vietnam Pro,Arial,Helvetica,sans-serif;color:#5F6B7A;cursor:pointer}.gbau button.g{width:44px;justify-content:center;background:#16181D}.gbau button.g::before{content:"";width:14px;height:16px;background:#fff;clip-path:polygon(0 0,100% 50%,0 100%)}.gbau button.g.on::before{clip-path:polygon(0 0,34% 0,34% 100%,0 100%,0 0,66% 0,100% 0,100% 100%,66% 100%,66% 0)}.gbau button:disabled{background:#C9C6BE;cursor:default}.gbau button.b::after{content:attr(data-x);text-decoration:underline;text-underline-offset:4px}.gbau em::after{content:attr(data-x)}.gbau i{flex:1;min-width:40px;height:44px;display:flex;align-items:center;cursor:pointer;touch-action:none}.gbau.m i{cursor:default}.gbau i::before{content:"";width:100%;height:4px;background:linear-gradient(90deg,#C9922B var(--p,0%),#CFCBC1 var(--p,0%))}.gbau em{flex:none;font:500 15px Be Vietnam Pro,Arial,Helvetica,sans-serif;font-variant-numeric:tabular-nums;color:#5F6B7A;white-space:pre}.gbau button:focus-visible,.gbau i:focus-visible{outline:3px solid #C9922B;outline-offset:-2px}';
  var clk = function (t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); };
  var made = {}, seen = null; /* thanh đang hiện; remote trên điện thoại (inclass-remote.js) hỏi qua now() */
  function now() { var k = Object.keys(made).filter(function (x) { return !made[x].a.paused; })[0]; return k ? made[k].a : seen && seen.a; }
  function bar(D) {
    if (!D.passages || !D.passages.some(function (P) { return P.snd; })) return;
    var st = document.createElement('style'), mock = D.mode === 'mock', box; st.textContent = CSS; document.head.appendChild(st);
    function make(x) {
      var k = x.slice(0, 3).join('|'), n = Object.keys(made).length; if (made[k]) return made[k];
      var e = document.createElement('div'), a = wrap(new Audio(), [x]), key = 'plays-' + D.code + '-' + n, bad = false;
      var left = function () { try { return Math.max(0, 2 - (+localStorage.getItem(key) || 0)); } catch (z) { return 2; } }, B = function (c) { var b = document.createElement('button'); b.type = 'button'; if (c) b.className = c; return b; }, go = B('g'), mid = function () { return !a.ended && a.currentTime > 0; }, back = B('b'), line = document.createElement('i'), tm = document.createElement('em');
      e.className = 'gbau' + (mock ? ' m' : ''); e.append(go); if (!mock) e.append(back); e.append(line, tm); a.preload = 'metadata'; a.src = 'snd:0'; back.dataset.x = '−5s'; back.setAttribute('aria-label', 'Back 5 seconds');
      if (!mock) { line.tabIndex = 0; line.setAttribute('role', 'slider'); line.setAttribute('aria-label', 'Position'); line.setAttribute('aria-valuemin', 0); }
      function paint() {
        var on = !a.paused, d = a.duration || 0, t = a.currentTime || 0; go.dataset.x = bad ? 'Try again' : on ? 'Pause' : !mock || mid() || left() ? 'Play' : 'No plays left'; go.classList.toggle('on', on); go.setAttribute('aria-label', go.dataset.x); go.disabled = mock && !bad && !on && !mid() && !left();
        line.style.setProperty('--p', (d ? Math.min(100, t / d * 100) : 0) + '%'); tm.dataset.x = bad ? 'Cannot load the recording' : clk(t) + ' / ' + clk(d) + (mock ? '   ' + left() + ' left' : ''); if (!mock) { line.setAttribute('aria-valuemax', Math.round(d)); line.setAttribute('aria-valuenow', Math.round(t)); line.setAttribute('aria-valuetext', clk(t)); }
      }
      go.onclick = function () {
        if (!a.paused) { a.pause(); paint(); return; } var fresh = !mid(); if (bad) { bad = false; a.src = 'snd:0'; } Object.keys(made).forEach(function (z) { if (made[z].a !== a) made[z].a.pause(); });
        a.play().then(function () { if (mock && fresh) try { localStorage.setItem(key, 2 - left() + 1); } catch (z) { /* máy không cho lưu */ } paint(); }).catch(function (er) { if (er && er.name === 'NotAllowedError') return; bad = true; paint(); });
      };
      var seek = function (t) { a.currentTime = Math.max(0, Math.min(a.duration || 0, t)); paint(); }, pt = function (ev) { var r = line.getBoundingClientRect(); seek((ev.clientX - r.left) / r.width * (a.duration || 0)); };
      back.onclick = function () { seek(a.currentTime - 5); };
      if (!mock) { line.addEventListener('pointerdown', function (ev) { line.setPointerCapture(ev.pointerId); pt(ev); }); line.addEventListener('pointermove', function (ev) { if (line.hasPointerCapture(ev.pointerId)) pt(ev); }); line.addEventListener('keydown', function (ev) { var z = { ArrowLeft: -5, ArrowRight: 5 }[ev.key]; if (z) { ev.preventDefault(); ev.stopPropagation(); seek(a.currentTime + z); } }); }
      ['timeupdate', 'loadedmetadata', 'play', 'pause', 'ended'].forEach(function (v) { a.addEventListener(v, paint); }); a.addEventListener('error', function () { bad = true; paint(); });
      /* bấm thanh nghe không làm trang tưởng là bấm vào câu hỏi */
      ['pointerdown', 'mousedown', 'click', 'touchstart'].forEach(function (v) { e.addEventListener(v, function (ev) { ev.stopPropagation(); }, { passive: true }); }); paint(); return made[k] = { a: a, e: e };
    }
    /* phần đang xem: số câu đầu tiên trong khung câu hỏi thuộc phần nào */
    function put() {
      box = document.querySelector('#qs'); if (!box) return; var q = box.querySelector('.qn'), n = q && parseInt(q.textContent, 10), P = n && D.passages.find(function (p) { return n >= p.range[0] && n <= p.range[1]; }), old = box.querySelector('.gbau'), m = P && P.snd ? make(P.snd) : null, e = m && m.e; seen = m;
      if (old === e && (!e || box.firstChild === e)) return; if (old && old !== e) old.remove(); if (e) box.prepend(e);
    }
    new MutationObserver(put).observe(document.body, { childList: true, subtree: true }); put();
  }
  function start(D) { var a = document.querySelector('#aud'); if (a) wrap(a, (D.parts || []).map(function (P) { return P.snd; })); else bar(D); }
  return { cut: cut, wrap: wrap, bar: bar, start: start, now: now, clk: clk };
})();
