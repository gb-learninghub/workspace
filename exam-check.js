/* Bước Đề và đáp án của Soạn tài liệu (exam-editor.js): đọc file xong thì tách hẳn hai phần, dọn chữ, soát lại rồi mới cho vào soạn.
   tidy: lời giải lọt vào đề thì đưa về đúng câu. look: các chỗ nghi đọc sai. cuts: những chỗ có thể là đầu phần đáp án. view: bảng đề bên trái, đáp án bên phải. */
(root => {
  'use strict';
  const X = root.GBExamImport, plain = X.plain, has = q => !!(q.key || String(q.ans || '').trim()), no = q => q.no || q.n, short = L => L.slice(0, 8).join(', ') + (L.length > 8 ? '...' : '');
  const SOLVE = /^\W*(?:hướng dẫn giải|lời giải|giải thích|đáp án)(?=\W|$)/i, ENDS = /^\W*đáp án\s*(?:đúng)?\s*(?:là|:)?\s*:?\s*([A-H])\W*$/i, LEAK = /(?:hướng dẫn giải|lời giải|đáp án)\s*(?:chi tiết)?\s*(?::|<br>|$)/i;

  /* "Hướng dẫn giải ... Đáp án: B" nằm ngay đầu câu sau, dưới còn chữ của đề: là lời giải của câu trước */
  function tidy(doc) {
    doc.parts.forEach(P => { if (P.lead) P.lead = P.lead.split('<br>').filter(x => !/^\W*(?:tải|nghe) (?:file )?audio(?: tại đây)?\W*$/i.test(plain(x))).join('<br>'); }); /* chữ của link tải trong PDF */
    let last = null; doc.parts.forEach(P => P.qs.forEach(q => {
      const L = String(q.stem || '').split('<br>'), t = L.map(plain), at = last && SOLVE.test(t[0]) ? t.findIndex(x => ENDS.test(x)) : -1;
      if (at >= 0 && t.slice(at + 1).join('').trim()) {
        const k = ENDS.exec(t[at])[1].toUpperCase(), e = t.slice(0, at).filter((x, i) => x.trim() && (i || !/^\W*(?:hướng dẫn giải|lời giải|giải thích)\W*$/i.test(x))).join('\n');
        q.stem = L.slice(at + 1).join('<br>'); if (!last.exp) last.exp = e; if (last.opts.length && 'ABCDEFGH'.indexOf(k) < last.opts.length) { if (!last.key) last.key = k; else if (last.key !== k && !last.clash) last.clash = k; }
      }
      last = q;
    })); return doc;
  }

  /* [{ t: lời báo, n: số câu đầu tiên có lỗi }] */
  function look(doc) {
    const out = [], qs = doc.parts.flatMap(P => P.qs), put = (t, L) => { if (L.length) out.push({ t: t(L), n: L[0].n || 0 }); }; if (!qs.length) return doc.skill && /Writing|Speaking/.test(doc.skill) ? out : [{ t: 'Không thấy câu hỏi nào', n: 0 }];
    const miss = []; qs.forEach((q, i) => { const a = i ? no(qs[i - 1]) : 0, b = no(q); if (i && b > a + 1 && b <= a + 6) for (let k = a + 1; k < b; k++) miss.push({ k, n: q.n }); }); put(L => 'Thiếu câu ' + short(L.map(x => x.k)), miss);
    const none = qs.filter(q => !has(q)), need = none.filter(q => !doc.parts.some(P => P.kind === 'Viết đoạn' && P.qs.includes(q))); if (need.length === qs.length) out.push({ t: 'Chưa thấy đáp án nào trong file', n: 0 }); else put(L => 'Chưa có đáp án: câu ' + short(L.map(no)), need);
    const few = doc.parts.flatMap(P => { const m = P.qs.filter(q => q.opts.length), top = Math.max(0, ...m.map(q => q.opts.length)), full = m.filter(q => q.opts.length === top).length; return m.filter(q => q.opts.some(o => !plain(o).trim()) || q.opts.length < top && top <= 4 && full > m.length / 2); }); put(L => 'Thiếu lựa chọn: câu ' + short(L.map(no)), few);
    put(L => 'Đề còn dính lời giải: câu ' + short(L.map(no)), qs.filter(q => LEAK.test(q.stem) || q.opts.some(o => LEAK.test(o))));
    put(L => 'File ghi hai đáp án khác nhau: câu ' + short(L.map(no)), qs.filter(q => q.clash)); return out;
  }
  const sum = doc => { const Q = doc.parts.flatMap(P => P.qs), k = Q.filter(has).length; return Q.length ? Q.length + ' câu, ' + (k ? k + ' đáp án' : 'chưa có đáp án') : ''; };

  /* các dòng có thể mở đầu phần đáp án, chỗ ghép được nhiều câu nhất đứng trước */
  function cuts(fmt, ps, skill) {
    const mark = /^\W*(?:the end|end of (?:the )?test|hết)\W*$/i, at = []; ps.forEach((p, i) => { const t = p.t.trim(); if (i > 3 && t && t.length < 90 && (mark.test(t) || X.kit.KEYTOP.test(t))) at.push(i); });
    return at.slice(0, 14).map(i => { try { const c = X.cutAt(ps, i), Q = X.parse(fmt, c.de, c.key, skill).parts.flatMap(P => P.qs), k = Q.filter(has).length; return { i, n: Q.length, k }; } catch (e) { return { i, n: 0, k: 0 }; } }).filter(x => x.k > 4).sort((a, b) => b.k / b.n - a.k / a.n || b.k - a.k);
  }

  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, html = (c, h) => { const e = el('div', c); e.innerHTML = X.cleanHtml(String(h || '')); return e; };
  function view(doc) {
    const box = el('div', 'sd-ck'), top = el('div', 'sd-cr is-top'); top.append(el('b', '', 'Phần đề'), el('b', '', 'Phần đáp án')); box.append(top); let T = null;
    doc.parts.forEach(P => {
      box.append(el('h3', '', P.label)); const R = doc.texts && doc.texts[P.t] || P, first = R === P || R !== T; T = R;
      if (P.lead) box.append(html('sd-cl', P.lead)); if (first && R.paras && R.paras.length) { const d = el('details', 'sd-cd'), n = R.paras.reduce((k, p) => k + plain(p.h || '').split(/\s+/).filter(Boolean).length, 0); d.append(el('summary', '', (plain(R.title || '') || 'Bài đọc') + ', ' + R.paras.length + ' đoạn, ' + n + ' chữ'), ...R.paras.map(p => html('', p.h))); box.append(d); }
      P.qs.forEach(q => {
        const r = el('div', 'sd-cr'), a = el('div', 'a'), b = el('div', 'b'), i = 'ABCDEFGH'.indexOf(q.key); r.dataset.n = q.n; a.append(el('i', '', no(q))); const w = el('div'); if (plain(q.stem || '').trim()) w.append(html('s', q.stem)); if (q.opts.length) { const o = el('div', 'o'); q.opts.forEach((x, k) => { const z = html('', x); z.prepend(el('b', '', 'ABCDEFGH'[k] + '. ')); o.append(z); }); w.append(o); } a.append(w);
        if (has(q)) { const t = el('div', 'k'); t.append(el('b', '', q.key || q.ans)); if (q.key && q.opts[i]) t.append(' ' + plain(q.opts[i])); b.append(t); } else b.append(el('div', 'no', 'Chưa có đáp án')); if (q.clash) b.append(el('div', 'no', 'File còn ghi ' + q.clash)); if (q.exp) b.append(el('p', '', q.exp)); r.append(a, b); box.append(r);
      });
    }); return box;
  }
  root.GBExamCheck = { tidy, look, sum, cuts, view };
})(typeof window === 'undefined' ? globalThis : window);
