/* Loa đọc từng từ ở phần Ngữ âm của đề soạn trong Học liệu (Bảo yêu cầu 28/12/2026): mặc định có, học sinh nghe ngay lúc làm bài.
   Giọng Mỹ tạo sẵn bằng ElevenLabs qua Edge Function exam-say lúc bấm Đăng, Cập nhật; mỗi từ tạo một lần, lưu ở kho vocab-audio/us/. Từ nào chưa có file thì máy tự đọc giọng Mỹ.
   Trong nháp: P.mute = true là tắt loa ở phần đó, P.say = {từ: phiên âm} là từ Bảo chỉnh cách đọc (record, read).
   Bản đăng: live.say = [[từ câu, đến câu, {từ: link}]]. Loa là nút không có chữ nên vị trí highlight không lệch.
   Sửa file này thì tăng ?v= ở library.js (SOAN), soan/run.js. */
window.GBExamSay = (function () {
  'use strict';
  var WORD = /^[a-z][a-z' -]{0,39}$/, got = {}, now = null, lit = null, live = [];
  var norm = function (t) { return String(t || '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase(); }, bare = function (h) { return norm(String(h || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&#39;|&rsquo;/g, "'")); };
  var ipa = function (t) { return String(t || '').replace(/[/[\]]/g, '').replace(/['\u2019]/g, '\u02c8').replace(/:/g, '\u02d0').replace(/g/g, '\u0261').replace(/\s+/g, ' ').trim(); };
  var isIpa = function (t) { return !t || /^[a-z\u00e6\u00f0\u014b\u0250-\u02af\u02b0-\u02ff\u03b8. ]{1,60}$/.test(t); };
  /* phần nào có loa, gồm những từ nào */
  function on(P) { return window.GBExamOps.contOf(P) === 'Ngữ âm' && !P.mute; }
  function words(P) { var o = {}; P.qs.forEach(function (q) { q.opts.forEach(function (x) { var w = bare(x); if (WORD.test(w)) o[w] = (P.say || {})[w] || ''; }); }); return o; }
  function of(S, L, at) { return L.map(function (p, i) { var P = S.parts[at[i]], w = on(P) ? words(P) : {}; return Object.keys(w).length ? [p.range[0], p.range[1], w] : null; }).filter(Boolean); }
  /* {từ: phiên âm} -> {từ: link}; từ nào lỗi thì link trống */
  function make(client, map) {
    var out = {}, need = [], k = function (w) { return w + '|' + (map[w] || ''); }; Object.keys(map).forEach(function (w) { if (got[k(w)]) out[w] = got[k(w)]; else { out[w] = ''; need.push([w, map[w] || '']); } });
    var step = function () {
      var a = need.splice(0, 24); if (!a.length) return Promise.resolve(out);
      return Promise.resolve().then(function () { return client.functions.invoke('exam-say', { body: { words: a } }); }).then(function (r) { ((r && !r.error && r.data && r.data.items) || []).forEach(function (x) { if (x[1]) out[x[0]] = got[k(x[0])] = x[1]; }); }).catch(function () { /* mất mạng: máy tự đọc */ }).then(step);
    };
    return step();
  }
  /* lúc đăng: đổi phiên âm trong live.say thành link, trả về số từ chưa tạo được */
  function fill(client, L) { var miss = 0; return (L || []).reduce(function (p, x) { return p.then(function () { return make(client, x[2]); }).then(function (m) { x[2] = m; Object.keys(m).forEach(function (w) { if (!m[w]) miss++; }); }); }, Promise.resolve()).then(function () { return miss; }); }

  /* câu máy đọc của phần nghe chép, nghe và thu âm (exam-open.js): {câu: link}; file nằm cùng chỗ với audio của nháp */
  function lines(client, doc, T) {
    var need = T.filter(function (t, i) { return t && !got['=' + doc + t] && T.indexOf(t) === i; }), step = function () {
      var a = need.splice(0, 12); if (!a.length) { var o = {}; T.forEach(function (t) { o[t] = got['=' + doc + t] || ''; }); return Promise.resolve(o); }
      return Promise.resolve().then(function () { return client.functions.invoke('exam-say', { body: { doc: doc, lines: a } }); }).then(function (r) { ((r && !r.error && r.data && r.data.items) || []).forEach(function (x) { if (x[1]) got['=' + doc + x[0]] = x[1]; }); }).catch(function () { /* mất mạng */ }).then(step);
    }; return step();
  }

  function dark() { if (lit) lit.classList.remove('on'); lit = null; }
  function voice() { var L = (speechSynthesis.getVoices() || []).filter(function (v) { return /^en[-_]US/i.test(v.lang); }); return L.filter(function (v) { return /Samantha|Ava|Allison|Google US|Aria|Jenny/i.test(v.name); })[0] || L[0] || null; }
  function talk(w, f) { if (!('speechSynthesis' in window)) { dark(); return; } speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(w), v = voice(); u.lang = 'en-US'; u.rate = 0.9; if (v) u.voice = v; u.onend = u.onerror = dark; if (f) u.onstart = f; speechSynthesis.speak(u); }
  /* f: gọi khi tiếng bắt đầu phát */
  function play(w, url, b, f) {
    if (now) now.pause(); if ('speechSynthesis' in window) speechSynthesis.cancel(); dark(); if (b) { lit = b; b.classList.add('on'); }
    if (!url) { talk(w, f); return; } var a = now = new Audio(url), bad = false, back = function (e) { if (bad || now !== a || (e && e.name === 'AbortError')) return; bad = true; talk(w, f); }; a.onended = dark; a.onerror = back; var p = a.play(); if (p && p.then) p.then(f, back);
  }
  /* từ này ở câu n có loa không: [từ, link]; remote trên điện thoại hỏi (inclass-remote.js) */
  function hear(n, html) { var x = live.filter(function (y) { return n >= y[0] && n <= y[1]; })[0], w = bare(html); return x && WORD.test(w) ? [w, x[2][w] || ''] : null; }
  function link(w) { var x = live.filter(function (y) { return y[2][w]; })[0]; return x ? x[2][w] : ''; }

  var ICON = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 9.5v5h3.5L12 19V5L6.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18.300 6.500a8 8 0 0 1 0 11'/%3E%3C/svg%3E\")";
  var CSS = '.gbsay{all:unset;box-sizing:border-box;align-self:center;flex:0 0 1.4em;width:1.4em;height:1.4em;margin:0 -2px 0 -2px;cursor:pointer;position:relative;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}.gbsay::before{content:"";position:absolute;inset:-10px -9px}.gbsay::after{content:"";position:absolute;inset:0;background:#1D5FBF;-webkit-mask:' + ICON + ' center/1.35em no-repeat;mask:' + ICON + ' center/1.35em no-repeat}.gbsay:hover::after{background:#16181D}.gbsay.on::after{background:#B07A12}.gbsay:focus-visible{outline:2px solid #1B1D22;outline-offset:-2px}';
  /* L: live.say; tell(từ): bản xem lúc soạn nhờ màn hình soạn phát */
  function start(L, tell) {
    live = L;
    var find = function (n) { return L.filter(function (x) { return n >= x[0] && n <= x[1]; })[0]; };
    function go() {
      document.querySelectorAll('#qs .opt').forEach(function (o) {
        var c = o.closest('.qi'), q = c && c.querySelector('.qn[id]'), x = q && find(+q.id.slice(1)), s = o.querySelector('b~span'), b = o.querySelector('.gbsay'); if (!s) return;
        var w = norm(s.textContent), yes = !!x && WORD.test(w); if (!yes) { if (b) b.remove(); return; }
        if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'gbsay'; b.contentEditable = 'false'; s.before(b); }
        if (b.dataset.w !== w) { b.dataset.w = w; b.dataset.u = x[2][w] || ''; b.setAttribute('aria-label', 'Listen: ' + w); }
      });
    }
    var hit = function (e) { return e.target.closest && e.target.closest('.gbsay'); }, eat = function (e) { e.stopImmediatePropagation(); };
    ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'dblclick'].forEach(function (t) { addEventListener(t, function (e) { if (hit(e)) eat(e); }, { capture: true, passive: true }); });
    addEventListener('click', function (e) { var b = hit(e); if (!b) return; eat(e); e.preventDefault(); if (tell) tell(b.dataset.w); else play(b.dataset.w, b.dataset.u, b); }, true);
    addEventListener('keydown', function (e) { if (hit(e) && (e.key === 'Enter' || e.key === ' ')) eat(e); }, true);
    var up = function () { var st = document.createElement('style'); st.textContent = CSS; document.head.append(st); new MutationObserver(go).observe(document.body, { childList: true, subtree: true, characterData: true }); go(); };
    if (document.body) up(); else addEventListener('DOMContentLoaded', up, { once: true });
  }
  return { on: on, words: words, of: of, make: make, fill: fill, lines: lines, play: play, hear: hear, link: link, start: start, ipa: ipa, isIpa: isIpa, WORD: WORD };
})();
