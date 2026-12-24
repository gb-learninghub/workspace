/* Đọc đề và key (Word .docx, chung một file hoặc hai file) thành dữ liệu đề cho Soạn tài liệu trong Học liệu. Đọc ngay trên máy, không gửi file đi đâu.
   Mỗi chương trình một cách đọc (READERS); chương trình chưa có trong FORMATS là "Chưa mở".
   Đề: { v, parts: [{ label, lead, title, mode: cloze|order|read, paras: [{ h, src }], qs: [{ n, stem, opts[4], key, exp, ev, clash }] }] }
   Thử: node --test tools/exam-import.test.mjs ; với file thật: node tools/check-exam-import.mjs <thư mục> */
(function (root) {
  'use strict';
  const FORMATS = { TN: 'tn' };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const plain = h => String(h || '').replace(/<br>/g, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

  /* Chỉ giữ đậm, nghiêng, gạch chân, xuống dòng và mark dẫn chứng; mọi dấu < > khác thành chữ */
  function cleanHtml(html) {
    const src = String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|title)\b[\s\S]*?<\/\1\s*>/gi, ''), open = [];
    let out = '', m; const re = /<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)|</gi, as = { b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u', mark: 'mark' };
    while ((m = re.exec(src))) {
      if (m[4] != null) { out += m[4].replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, '&amp;').replace(/>/g, '&gt;'); continue; }
      if (!m[2]) { out += '&lt;'; continue; }
      const raw = m[2].toLowerCase(), t = as[raw];
      if (raw === 'br') { out += '<br>'; continue; }
      if (/^(p|div|li|tr)$/.test(raw)) { if (!m[1] && out) out += '<br>'; continue; }
      if (!t) continue;
      if (m[1]) { const k = open.map(x => x[0]).lastIndexOf(raw); if (k < 0) continue; const x = open.splice(k, 1)[0]; if (x[1]) { const after = open.slice(k).filter(y => y[1]); out += after.map(y => '</' + y[1] + '>').reverse().join('') + '</' + x[1] + '>' + after.map(y => y[2]).join(''); } continue; }
      if (t === 'mark') { const d = /\bdata-q\s*=\s*["']?(\d+)["'\s]?/.exec(m[3] + ' '), tag = d && '<mark data-q="' + d[1] + '">'; open.push([raw, d ? 'mark' : '', tag]); if (tag) out += tag; continue; }
      open.push([raw, t, '<' + t + '>']); out += '<' + t + '>';
    }
    return out + open.filter(x => x[1]).map(x => '</' + x[1] + '>').reverse().join('');
  }

  /* ---- mở .docx: mỗi đoạn là chữ kèm kiểu của từng ký tự ---- */
  async function readDocx(buf) {
    try {
      const u = new Uint8Array(buf), v = new DataView(u.buffer, u.byteOffset, u.length), low = Math.max(0, u.length - 66000);
      let e = u.length - 22; while (e >= low && v.getUint32(e, true) !== 0x06054b50) e--;
      if (e < low) throw 0;
      let p = v.getUint32(e + 16, true), xml = null;
      for (let i = v.getUint16(e + 10, true); i > 0; i--) {
        const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), o = v.getUint32(p + 42, true);
        if (new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)) === 'word/document.xml') {
          const s = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), d = u.slice(s, s + size);
          xml = how ? await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(d);
        }
        p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      }
      const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', D = xml && new DOMParser().parseFromString(xml, 'application/xml');
      if (!D || D.getElementsByTagName('parsererror').length) throw 0;
      const on = (r, t) => { const x = r && [...r.children].find(c => c.localName === t); if (!x) return false; return !/^(0|false|none|off)$/.test(x.getAttributeNS(W, 'val') || ''); };
      return [...D.getElementsByTagNameNS(W, 'p')].map(P => {
        let t = ''; const s = [], jc = P.getElementsByTagNameNS(W, 'jc')[0];
        for (const r of P.getElementsByTagNameNS(W, 'r')) {
          const pr = [...r.children].find(c => c.localName === 'rPr'), st = ['b', 'i', 'u'].filter(k => on(pr, k)).join('');
          for (const c of r.children) { const x = c.localName === 't' ? c.textContent : c.localName === 'tab' ? '\t' : c.localName === 'br' ? '\n' : ''; t += x; for (let i = 0; i < x.length; i++) s.push(st); }
        }
        return { t, s, c: !!jc && jc.getAttributeNS(W, 'val') === 'center' };
      }).filter(x => x.t.trim());
    } catch (e) { throw new Error('not_docx'); }
  }
  function htmlOf(p, a = 0, z = p.t.length, flat) {
    while (a < z && /\s/.test(p.t[a])) a++; while (z > a && /\s/.test(p.t[z - 1])) z--;
    /* số chỗ trống "(1)" theo kiểu chữ của dấu ngoặc, kể cả khi trong Word chỉ con số in đậm */
    const st = p.s.slice(); for (const m of p.t.matchAll(/\(\d+\)/g)) st.fill(st[m.index], m.index, m.index + m[0].length);
    let o = '', i = a;
    while (i < z) { let j = i; const k = st[i]; while (j < z && st[j] === k) j++; let x = esc(p.t.slice(i, j)).replace(/\n/g, '<br>').replace(/\t/g, ' '); if (!flat && x.trim()) for (const g of k) x = '<' + g + '>' + x + '</' + g + '>'; o += x; i = j; }
    return o.replace(/<b>(\(\d+\))<\/b>/g, '$1').replace(/_{3,}/g, '______');
  }
  const allBold = (p, a) => [...p.t].every((c, i) => i < a || /\s/.test(c) || p.s[i].includes('b'));

  /* ---- TN THPT ---- */
  const RANGE = /^\s*Questions?\s+\d+\s*[–-]\s*\d+\s*[.:]?\s*/i, QN = /^\s*Question\s+(\d+)\s*[.:]/, END = /^\W*(the end|hết)\W*$/i;
  function tnExam(ps) {
    const parts = []; let P = null, Q = null;
    for (const p of ps) {
      const body = p.t.replace(RANGE, '');
      if (/^\s*(Read the following|Mark the letter)/i.test(body) && /mark the letter/i.test(body)) { P = { label: '', lead: htmlOf(p, p.t.length - body.length, undefined, true), title: '', mode: '', paras: [], qs: [] }; parts.push(P); Q = null; continue; }
      if (!P || END.test(p.t)) continue;
      const m = QN.exec(p.t); let a = 0;
      if (m) { Q = { n: +m[1], stem: [], opts: [], key: '', exp: '', ev: '', clash: '' }; P.qs.push(Q); a = m[0].length; }
      if (!Q) {
        if (!P.title && !P.paras.length && p.t.trim().length < 90 && (p.c || allBold(p, 0))) P.title = esc(p.t.trim());
        else P.paras.push({ h: htmlOf(p), src: /^\s*\(?(Adapted|Source|Nguồn)\b/i.test(p.t) });
        continue;
      }
      /* lựa chọn phải đúng thứ tự A, B, C, D và đứng đầu dòng, sau tab hoặc sau từ hai dấu cách */
      const hit = [], re = /(^|[\t\n]|\s{2,})\s*([A-D])\.\s*/g; let want = Q.opts.length, r;
      re.lastIndex = a;
      const w = a && want === 0 ? /^\s*A\.\s*/.exec(p.t.slice(a)) : null;
      if (w) { hit.push([a, a + w[0].length]); want = 1; re.lastIndex = a + w[0].length; }
      while ((r = re.exec(p.t))) if (r[2] === 'ABCD'[want]) { hit.push([r.index, re.lastIndex]); want++; }
      if (!hit.length) { if (Q.opts.length < 4) Q.stem.push(htmlOf(p, a, undefined, allBold(p, a))); continue; }
      if (p.t.slice(a, hit[0][0]).trim()) Q.stem.push(htmlOf(p, a, hit[0][0]));
      hit.forEach((h, i) => Q.opts.push(htmlOf(p, h[1], i + 1 < hit.length ? hit[i + 1][0] : p.t.length)));
    }
    const list = parts.filter(x => x.qs.length), cnt = {}, seen = {};
    list.forEach(x => {
      x.qs.forEach(q => { q.stem = q.stem.filter(y => y.trim()).join('<br>').replace(/(best fit\?)\s+(?!<)(\S.*)$/, '$1<br><i>$2</i>'); while (q.opts.length < 4) q.opts.push(''); });
      x.mode = !x.paras.length ? 'order' : x.qs.some(q => q.stem) ? 'read' : 'cloze';
      const o = x.qs.flatMap(q => q.opts), avg = o.reduce((n, y) => n + plain(y).length, 0) / o.length;
      x.label = x.mode === 'order' ? 'Sắp xếp' : x.mode === 'read' ? 'Đọc hiểu' : avg > 25 ? 'Điền câu' : 'Điền từ'; cnt[x.label] = (cnt[x.label] || 0) + 1;
    });
    list.forEach(x => { const l = x.label; if (cnt[l] > 1) x.label = l + ' ' + (seen[l] = (seen[l] || 0) + 1); });
    return list;
  }
  /* key: dòng "Câu 31. B – lời giải", bảng "12.C", hoặc bảng "Câu 1 ... Câu 10" rồi "B ... C" */
  function readKey(ps) {
    const say = {}, table = {}, wait = [];
    for (const p of ps) {
      let m = /^\s*(?:Câu|Question)\s+(\d+)\s*[.:]\s*([A-D])\b\s*[–—:.-]*\s*([\s\S]*)$/.exec(p.t);
      if (m) { if (!(m[2] === 'A' && /\sB\.\s/.test(m[3]))) say[+m[1]] = { k: m[2], e: m[3].replace(/\s+/g, ' ').trim() }; continue; }
      for (const x of p.t.split(/[\t\n]/).map(s => s.trim()).filter(Boolean)) {
        if ((m = /^(\d+)\s*[.:-]?\s*([A-D])$/.exec(x))) table[+m[1]] = m[2];
        else if ((m = /^Câu (\d+)$/.exec(x))) wait.push(+m[1]);
        else if (/^[A-D]$/.test(x) && wait.length) table[wait.shift()] = x;
      }
    }
    return { say, table, n: new Set([...Object.keys(say), ...Object.keys(table)]).size };
  }
  const READERS = { tn: { exam: tnExam, total: 40 } };
  /* Một file có gì: { de, key }, mỗi phần là danh sách đoạn hoặc null. File chung: đề trước, đáp án sau câu cuối cùng. */
  const KEYHEAD = /^\W*(?:(?:phần|part)?\s*[IVX\d]*\W*)?(bảng đáp án|đáp án|hướng dẫn giải|lời giải|giải thích|answers?\b|answer key|key\b)/i;
  function split(format, ps) {
    let n = 0, last = -1;
    ps.forEach((p, i) => { const m = QN.exec(p.t); if (m && +m[1] > n && +m[1] <= n + 3) { n = +m[1]; last = i; } });
    let cut = last < 0 ? 0 : ps.findIndex((p, i) => i > last && (END.test(p.t) || KEYHEAD.test(p.t) || /^\s*(Câu|Question)\s+\d+\s*([.:]|$)/.test(p.t) || readKey([p]).n));
    if (cut < 0) cut = ps.length;
    const de = ps.slice(0, cut), asked = READERS[format].exam(de).some(P => P.qs.some(q => q.opts.filter(o => plain(o)).length > 1)), key = asked ? ps.slice(cut) : ps;
    return { de: asked ? de : null, key: readKey(key).n >= 5 ? key : null };
  }
  function parse(format, de, key) {
    const K = readKey(key), parts = READERS[format].exam(de);
    if (!parts.length) throw new Error('de_empty');
    if (!K.n) throw new Error('key_empty');
    parts.forEach(P => P.qs.forEach(q => { const s = K.say[q.n], t = K.table[q.n]; q.key = (s && s.k) || t || ''; q.exp = (s && s.e) || ''; q.clash = s && t && s.k !== t ? t : ''; }));
    return { v: 1, format, parts, files: { de: '', key: '' } };
  }
  function issues(doc) {
    const L = [], all = doc.parts.flatMap(P => P.qs.map(q => q.n)), total = (READERS[doc.format] || {}).total;
    if (all.some((n, i) => n !== i + 1) || (total && all.length !== total)) L.push({ part: 0, field: 'count', block: true, text: 'Đề có ' + all.length + ' câu' + (total ? ', phải đủ ' + total + ' câu liền số' : ', số câu không liền nhau') });
    doc.parts.forEach((P, part) => {
      const add = (n, field, block, text) => L.push(n ? { part, n, field, block, text } : { part, field, block, text });
      if (P.mode !== 'order' && !plain(P.title)) add(0, 'title', false, 'Bài đọc chưa có tiêu đề');
      P.qs.forEach(q => {
        if (!q.key) add(q.n, 'key', true, 'Chưa có đáp án');
        if (q.clash) add(q.n, 'clash', true, 'Key ghi hai đáp án: ' + q.key + ' và ' + q.clash);
        if (q.opts.some(o => !plain(o))) add(q.n, 'opts', true, 'Thiếu nội dung lựa chọn');
        const e = q.exp.trim();
        if (!e) add(q.n, 'exp', false, 'Chưa có giải thích'); else if (/^Đoạn \d+\.?$/.test(e) && !q.ev) add(q.n, 'exp', false, 'Giải thích chỉ ghi "' + e.replace(/\.$/, '') + '"');
      });
    });
    return L;
  }
  root.GBExamImport = { FORMATS, readDocx, split, parse, issues, cleanHtml, plain };
})(typeof window === 'undefined' ? globalThis : window);
