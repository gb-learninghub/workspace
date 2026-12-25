/* Lấy chữ của từng câu hỏi từ đề (window.DATA trong file bài, hoặc nội dung đề soạn) để cửa sổ Xem lại ở trang học viên hiện được câu hỏi.
   GBPaper.of(path, DATA có sẵn) trả { số câu: { q: html câu hỏi, o: [[chữ, html]], bank: { mã: html }, how: html yêu cầu } }. Đề không đọc được thì trả {}.
   Chỉ đọc đề, không có đáp án. Chữ trong đề đi qua clean(): chỉ giữ b, i, u, xuống dòng và hình. */
(function () {
  'use strict';
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function clean(s, base) {
    s = String(s == null ? '' : s).replace(/\{([bu]):([^}]*)\}/g, '<$1>$2</$1>').replace(/<(?=[^\s<>]+@)/g, '&lt;');
    var go = function (n) {
      if (n.nodeType === 3) return esc(n.data).replace(/\n/g, '<br>');
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return '';
      var t = n.tagName.toLowerCase(), h = Array.prototype.map.call(n.childNodes, go).join('');
      if (t === 'br') return '<br>';
      if (t === 'img') { try { var u = new URL(n.getAttribute('src'), base); return /^https?:$/.test(u.protocol) ? '<img src="' + esc(u.href) + '" alt="' + esc(n.getAttribute('alt') || '') + '" loading="lazy">' : ''; } catch (e) { return ''; } }
      if (t === 'span' && n.className === 'ar') return '<br>' + h + ' ';
      if (t === 'p' || t === 'div') return '<br>' + h;
      if (t === 'b' || t === 'strong') return '<b>' + h + '</b>'; if (t === 'i' || t === 'em') return '<i>' + h + '</i>'; if (t === 'u') return '<u>' + h + '</u>';
      return h;
    };
    return go(new DOMParser().parseFromString(s, 'text/html').body).replace(/^(<br>|\s)+|(<br>|\s)+$/g, '').replace(/(<br>){2,}/g, '<br>');
  }
  var GAP = '<span class="rs-gap">____</span>', L = 'ABCDEFGHIJ';
  /* {12} là ô của câu 12; ô của câu khác trong cùng dòng cũng hiện gạch, câu đang xem thì đậm */
  function gaps(t, n, base) { return clean(t, base).replace(/\{(\d*)\}/g, function (m, k) { return !k || +k === n ? GAP : '____'; }); }
  function read(D, base) {
    var out = {}, put = function (n, x) { if (n > 0 && !out[n]) out[n] = x; };
    (D.passages || []).forEach(function (P) {
      var text = (P.paras || []).map(function (p) { return Array.isArray(p) ? p[1] : p; });
      (P.groups || []).forEach(function (g) {
        var how = (g.lines || []).map(function (l) { return clean(l, base); }).join('<br>'), bank = {};
        (g.bank || []).forEach(function (b) { if (b[1]) bank[b[0]] = clean(b[1], base); });
        /* chỗ trống nằm trong bảng, sơ đồ, ghi chú */
        var cells = {}, T = g.tbl, scan = function (t, lab) { String(t).replace(/\{(\d+)\}/g, function (m, k) { if (!cells[k]) cells[k] = (lab ? '<small>' + lab + '</small>' : '') + gaps(t, +k, base); return m; }); };
        if (T) (T.rows || []).forEach(function (r) { r.forEach(function (c, i) { scan(c, [i ? r[0] : '', (T.head || [])[i]].filter(function (x) { return x && !/\{\d+\}/.test(x); }).map(function (x) { return clean(x, base); }).join(' · ')); }); });
        (g.notes || []).forEach(function (x) { scan(x.text || x); }); (g.steps || []).forEach(function (x) { scan(x); }); ((g.flow && g.flow.boxes) || []).forEach(function (x) { scan(x); });
        (g.lines || []).forEach(function (x) { scan(x); });
        if (g.kind === 'multi') { for (var k = 0; k < (g.n || 1); k++) put(g.firstq + k, { q: how, o: (g.options || []).map(function (o) { return [o[0], clean(o[1], base)]; }), bank: {}, how: '' }); return; }
        (g.items || []).forEach(function (it) {
          var n = +it[0], q = String(it[1] || ''), o = Array.isArray(it[2]) && Array.isArray(it[2][0]) ? it[2].map(function (x) { return [x[0], clean(Array.isArray(x[1]) ? x[1][x[1].length - 1] : x[1], base)]; }) : null, own = how, h;
          if (cells[n]) h = cells[n];
          else if (!q || /^(Blank \(\d+\)|Question \d+)$/i.test(q)) {
            /* câu điền vào bài đọc: lấy đúng câu văn có chỗ trống (12) */
            var re = new RegExp('(?:<b>)?\\(\\s*' + n + '\\s*\\)(?:</b>)?\\s*[_.…]*(?:</b>)?|\\{' + n + '\\}'), src = text.concat(g.lines || []).filter(function (t) { return re.test(t); })[0];
            if (src) {
              /* tách câu, không tách ở dấu chấm nằm trong chỗ trống; dấu ngắt đoạn cũng là hết câu */
              var S = String(src).replace(/<br\s*\/?>/gi, '\n').split(/(?<=[.!?]["”’']?)\s+(?=["“‘']?[A-ZÀ-Ỹ(])|\n+/), at = S.findIndex(function (t) { return re.test(t); }), one = at < 0 ? src : S[at];
              if (one.replace(/[_\s.…]/g, '').length < 30 && at > 0) one = S[at - 1] + ' ' + one;
              h = clean(one.replace(re, '\u0001'), base).replace('\u0001', '<b>(' + n + ')</b> ' + GAP); own = '';
            } else h = '';
          } else h = gaps(q, n, base);
          put(n, { q: h, o: o, bank: bank, how: h ? (g.kind === 'head' || g.kind === 'para' || g.kind === 'tfng' || o && !/____/.test(h) ? '' : own) : own });
        });
      });
    });
    (D.parts || []).forEach(function (P) {
      var last = {};
      (P.blocks || []).forEach(function (b) {
        if (b.gi || b.gn) last[b.gid] = [b.gi, b.gn].filter(Boolean).map(function (x) { return clean(x, base); }).join('<br>');
        var how = last[b.gid] || '', bank = {}, cell = function (c) { return [clean(c.pre, base), GAP, clean(c.post, base)].filter(Boolean).join(' '); };
        (b.list || []).forEach(function (x) { if (x[1]) bank[x[0]] = clean(x[1], base); });
        if (b.kind === 'mcq') put(b.q, { q: clean(b.stem, base), o: (b.opts || []).map(function (x, i) { return [L.charAt(i), clean(x, base)]; }), bank: {}, how: '' });
        (b.items || []).forEach(function (it) {
          if (Array.isArray(it)) { var two = /^(First|Second|Third) answer$/.test(it[1]); put(+it[0], { q: two ? clean(b.gn || b.gi, base) : clean(it[1], base), o: null, bank: bank, how: two ? '' : how }); }
          else if (it.q) put(it.q, { q: it.pre || it.post ? cell(it) : how, o: null, bank: bank, how: '' });
        });
        (b.rows || []).forEach(function (r) { r.forEach(function (c, i) { if (!c || !c.q) return; var lab = [i && typeof r[0] === 'string' ? r[0] : '', (b.head || []).filter(Boolean).length > 1 ? b.head[i] : ''].filter(Boolean).map(function (x) { return clean(x, base).replace(/:$/, ''); }).join(' · '); put(c.q, { q: (lab ? '<small>' + lab + '</small>' : '') + cell(c), o: null, bank: bank, how: '' }); }); });
        (b.qs || []).forEach(function (n) { put(n, { q: how, o: null, bank: bank, how: '' }); });
      });
    });
    return out;
  }
  /* window.DATA là một khối JSON: đếm ngoặc để biết chỗ hết, bỏ qua ngoặc nằm trong chuỗi */
  function data(t) {
    var a = t.search(/window\.DATA\s*=\s*\{/); if (a < 0) return null; a = t.indexOf('{', a);
    for (var i = a, n = 0, s = false; i < t.length; i++) { var c = t[i]; if (s) { if (c === '\\') i++; else if (c === '"') s = false; } else if (c === '"') s = true; else if (c === '{') n++; else if (c === '}' && !--n) return JSON.parse(t.slice(a, i + 1)); }
    return null;
  }
  var mem = {};
  function of(path, D) {
    var url = new URL(path, location.href).href;
    if (D) return Promise.resolve().then(function () { return read(D, url); }).catch(function () { return {}; });
    return mem[url] || (mem[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error('http'); return r.text(); }).then(function (t) { var d = data(t); return d ? read(d, url) : {}; }).catch(function () { delete mem[url]; return {}; }));
  }
  window.GBPaper = { of: of, clean: clean, read: read };
})();
