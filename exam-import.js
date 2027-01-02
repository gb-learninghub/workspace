/* Đọc đề và key (Word .docx, chung một file hoặc hai file) thành dữ liệu đề cho Soạn tài liệu trong Học liệu. Đọc ngay trên máy, không gửi file đi đâu.
   FORMATS: cách đọc của từng chương trình (tn: TN THPT, va: V-ACT, gs: Global Success); chương trình không có ở đây (Extra Exercises, chương trình tự thêm) đọc như gs (fmtOf).
   Đề: { v, parts: [{ label, kind, lead, title, mode: cloze|order|read|list, paras: [{ h, src }], qs: [{ n, no, stem, opts[0|2..4], key, ans, exp, ev, clash, note, img }] }] }
   n: số riêng của câu trong cả đề; no: số in trong file khi khác n (đề cương đánh số lại từ 1). opts rỗng là câu viết, đáp án ở ans. kind rỗng (chỉ gs) là chưa rõ dạng.
   Thử: node --test tools/exam-import.test.mjs ; với file thật: node tools/check-exam-import.mjs <thư mục> */
(function (root) {
  'use strict';
  const FORMATS = { TN: 'tn', DGNL: 'va', GS6: 'gs', GS7: 'gs', GS8: 'gs', GS9: 'gs', GS10: 'gs', GS11: 'gs', GS12: 'gs', TO: 'to', GT: 'gs' };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const plain = h => String(h || '').replace(/<br>/g, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

  /* Chỉ giữ đậm, nghiêng, gạch chân, gạch ngang, các thẻ f- của thanh định dạng (exam-fmt.js), xuống dòng và mark dẫn chứng; mọi dấu < > khác thành chữ */
  function cleanHtml(html) {
    const src = String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|title)\b[\s\S]*?<\/\1\s*>/gi, ''), open = [];
    let out = '', m; const re = /<(\/?)([a-z][a-z0-9]*(?:-[a-z0-9]+)*)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)|</gi, as = { b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u', s: 's', strike: 's', del: 's', mark: 'mark' }, FT = /^f-(?:[cns][1-5]|p[lcrjbnaui1-9])$/;
    while ((m = re.exec(src))) {
      if (m[4] != null) { out += m[4].replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, '&amp;').replace(/>/g, '&gt;'); continue; }
      if (!m[2]) { out += '&lt;'; continue; }
      const raw = m[2].toLowerCase(), t = as[raw] || (FT.test(raw) ? raw : '');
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
      let p = v.getUint32(e + 16, true); const Z = {};
      for (let i = v.getUint16(e + 10, true); i > 0; i--) {
        const nl = v.getUint16(p + 28, true); Z[new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl))] = [v.getUint16(p + 10, true), v.getUint32(p + 20, true), v.getUint32(p + 42, true)];
        p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      }
      const take = async name => { if (!Z[name]) return null; const [how, size, o] = Z[name], s = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), d = u.slice(s, s + size); return how ? new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : d; };
      const text = async name => { const b = await take(name); return b && new TextDecoder().decode(b); }, xml = await text('word/document.xml');
      const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', D = xml && new DOMParser().parseFromString(xml, 'application/xml');
      if (!D || D.getElementsByTagName('parsererror').length) throw 0;
      const on = (r, t) => { const x = r && [...r.children].find(c => c.localName === t); if (!x) return false; return !/^(0|false|none|off)$/.test(x.getAttributeNS(W, 'val') || ''); };
      /* tb: [bảng, hàng, cột] khi đoạn nằm trong bảng; img: các hình trong đoạn [{b: byte, type, w: bề rộng trong Word, cut: phần bị cắt}], hình không đọc được là {}; li: Word tự đánh số (số không có trong chữ) */
      const MC = 'http://schemas.openxmlformats.org/markup-compatibility/2006', tables = [...D.getElementsByTagNameNS(W, 'tbl')], up = (n, t) => { while (n && n.localName !== t) n = n.parentElement; return n; };
      const inFall = n => { while (n && !(n.localName === 'Fallback' && n.namespaceURI === MC)) n = n.parentElement; return !!n; };
      /* số Word tự đánh (1. A. I.) không có trong chữ: ghi ở num, chỉ exam-split.js dùng */
      const N = Z['word/numbering.xml'] && new DOMParser().parseFromString(await text('word/numbering.xml'), 'application/xml'), lv = {}, cnt = {}, val = (n, t) => { const x = n && [...n.children].find(c => c.localName === t); return x ? x.getAttributeNS(W, 'val') : null; };
      if (N) { const abs = {}; [...N.getElementsByTagNameNS(W, 'abstractNum')].forEach(a => { abs[a.getAttributeNS(W, 'abstractNumId')] = [...a.children].filter(c => c.localName === 'lvl').map(l => ({ f: val(l, 'numFmt'), t: val(l, 'lvlText') || '', s: +(val(l, 'start') || 1) })); });
        [...N.getElementsByTagNameNS(W, 'num')].forEach(n => { const L = (abs[val(n, 'abstractNumId')] || []).map(x => ({ ...x })); [...n.children].filter(c => c.localName === 'lvlOverride').forEach(v => { const s = val(v, 'startOverride'), i = +v.getAttributeNS(W, 'ilvl'); if (s != null && L[i]) L[i].s = +s; }); lv[n.getAttributeNS(W, 'numId')] = L; }); }
      const numOf = pr => { const id = val(pr, 'numId'), i = +(val(pr, 'ilvl') || 0), l = (lv[id] || [])[i]; if (!l) return ''; const c = cnt[id] = cnt[id] || []; c.length = Math.min(c.length, i + 1); const n = c[i] = c[i] == null ? l.s : c[i] + 1; const s = { decimal: String(n), upperLetter: String.fromCharCode(64 + (n - 1) % 26 + 1), lowerLetter: String.fromCharCode(96 + (n - 1) % 26 + 1), upperRoman: ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][n] }[l.f]; return s && new RegExp('^[^%]*%' + (i + 1) + '[^%]*$').test(l.t) ? l.t.replace(/%\d/, s) : ''; };
      /* m: màu nền và màu chữ của từng ký tự, chỉ có ở đoạn có tô: file GV đánh dấu đáp án bằng cách này */
      const fillOf = n => { const x = n && [...n.children].find(c => c.localName === 'shd'), f = x ? (x.getAttributeNS(W, 'fill') || '').toLowerCase() : ''; return /^(auto|ffffff)?$/.test(f) ? '' : f; };
      const out = [...D.getElementsByTagNameNS(W, 'p')].filter(P => !inFall(P)).map(P => {
        let t = '', mk = 0; const s = [], m = [], cell = up(P, 'tc'), box = cell && fillOf([...cell.children].find(c => c.localName === 'tcPr')), jc = P.getElementsByTagNameNS(W, 'jc')[0];
        for (const r of P.getElementsByTagNameNS(W, 'r')) {
          if (up(r, 'p') !== P) continue;
          const pr = [...r.children].find(c => c.localName === 'rPr'), st = ['b', 'i', 'u'].filter(k => on(pr, k)).join(''), hl = (val(pr, 'highlight') || '').toLowerCase(), h = hl && !/^(none|white|black)$/.test(hl) ? hl : fillOf(pr) || box, col = (val(pr, 'color') || '').toLowerCase(), c0 = /^(auto|000000)?$/.test(col) ? '' : col;
          for (const c of r.children) { const x = c.localName === 't' ? c.textContent : c.localName === 'tab' ? '\t' : c.localName === 'br' ? '\n' : c.localName === 'noBreakHyphen' ? '-' : ''; t += x; for (let i = 0; i < x.length; i++) { s.push(st); m.push([h, c0]); } if (x && (h || c0)) mk = 1; }
        }
        const o = { t, s, ...(mk ? { m } : {}), c: !!jc && jc.getAttributeNS(W, 'val') === 'center' }, tc = up(P, 'tc');
        if (tc) { const tr = up(tc, 'tr'), tb = up(tr, 'tbl'); o.tb = [tables.indexOf(tb), [...tb.children].filter(z => z.localName === 'tr').indexOf(tr), [...tr.children].filter(z => z.localName === 'tc').indexOf(tc)]; }
        const pics = [...P.getElementsByTagNameNS(W, 'drawing'), ...P.getElementsByTagNameNS(W, 'pict')].filter(z => up(z, 'p') === P && !inFall(z)).flatMap(z => {
          const own = t => [...z.getElementsByTagName(t)].filter(x => up(x, 'p') === P && !inFall(x)), px = x => x ? Math.round(+x.getAttribute('cx') / 9525) || 0 : 0, box = px(z.getElementsByTagName('wp:extent')[0]), A = own('a:blip'), B = own('v:imagedata');
          if (!A.length && !B.length) return own('a:graphicData').some(g => /chart|diagram/i.test(g.getAttribute('uri') || '')) ? [{}] : []; /* biểu đồ, sơ đồ vẽ ngay trong Word: không có file hình */
          return A.map(b => { const pic = up(b, 'pic'), c = pic && pic.getElementsByTagName('a:srcRect')[0], cut = c ? ['l', 't', 'r', 'b'].map(k => Math.max(0, (+c.getAttribute(k) || 0) / 1e5)) : null; return { id: b.getAttribute('r:embed') || '', w: A.length > 1 && pic ? px(pic.getElementsByTagName('a:ext')[0]) || box : box, ...(cut && cut.some(x => x > 0) ? { cut } : {}) }; })
            .concat(B.map(b => { const m = /(?:^|;)\s*width:\s*([\d.]+)(pt|in|px)?/.exec(b.parentElement.getAttribute('style') || ''); return { id: b.getAttribute('r:id') || '', w: m ? Math.round(m[1] * ({ pt: 96 / 72, in: 96 }[m[2]] || 1)) : 0 }; }));
        }); if (pics.length) o.img = pics;
        const np = P.getElementsByTagNameNS(W, 'numPr')[0]; if (np) { o.li = 1; const n = (o.t.trim() || o.img) && numOf(np); if (n) o.num = n; }
        return o;
      }).filter(x => x.t.trim() || x.img);
      const rel = {}, R = out.some(x => x.img) && new DOMParser().parseFromString(await text('word/_rels/document.xml.rels') || '<x/>', 'application/xml'); if (R) [...R.getElementsByTagName('Relationship')].forEach(r => { if (r.getAttribute('TargetMode') !== 'External') rel[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/?(?:word\/)?/, 'word/'); });
      const TY = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', jfif: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', tif: 'image/tiff', tiff: 'image/tiff' }; /* emf, wmf: trình duyệt không mở được */
      for (const x of out) if (x.img) x.img = await Promise.all(x.img.map(async z => { const f = rel[z.id], type = f && TY[f.split('.').pop().toLowerCase()], b = type && await take(f); return b ? { b, type, w: z.w, ...(z.cut ? { cut: z.cut } : {}) } : {}; }));
      return out;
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
  /* hình đi theo đoạn, câu, phần: lúc đọc nằm ở img, đọc xong seal() đổi thành pic [{src, w, f}] (f: file chờ tải lên); img: true là có hình mà không lấy được */
  const put = (o, p) => { if (p && p.img) o.img = (o.img || []).concat(p.img); return o; };
  const paraOf = p => put({ h: htmlOf(p), src: /^\s*\(?(Adapted|Source|Nguồn)\b/i.test(p.t) }, p);
  const holders = doc => [...(doc.texts || []), ...(doc.parts || [])].flatMap(P => [P, ...(P.paras || []).flatMap(p => p.tb ? [p, ...p.tb.flat()] : [p]), ...(P.qs || []), ...(P.ly || []).flatMap(s => [...(s.x || []), ...(s.b || []).flatMap(b => b.tb ? b.tb.flat() : [b])])]); /* ly: lý thuyết của phần, xem exam-lesson.js; tb: bảng của bài Lý thuyết, từng ô cũng giữ được hình */
  function seal(doc) {
    const one = (h, top) => { if (!h.img) return; const A = [].concat(h.img), ok = A.filter(x => x && x.b); delete h.img; if (ok.length) h.pic = ok.map(x => ({ src: '', w: x.w || 0, h: 0, f: x })); if (ok.length < A.length) top.img = true; };
    [...(doc.texts || []), ...doc.parts].forEach(P => { one(P, P); (P.paras || []).forEach(p => { one(p, P); (p.tb || []).flat().forEach(c => one(c, P)); }); (P.qs || []).forEach(q => { const has = q.img; one(q, q); if (has && q.opts.length) q.opts = q.opts.map((o, i) => plain(o) ? o : 'ABCDEFGH'[i]); }); }); return doc;
  }
  const allBold = (p, a) => [...p.t].every((c, i) => i < a || /\s/.test(c) || p.s[i].includes('b'));

  /* ---- đáp án tô màu (file GV): mỗi lựa chọn nhớ màu nền, màu chữ, gạch chân, in đậm; lựa chọn khác hẳn ba lựa chọn kia là đáp án ---- */
  const most = a => { const c = {}; let top = ''; a.forEach(x => { c[x] = (c[x] || 0) + 1; if (!top || c[x] > c[top]) top = x; }); return top || ''; };
  function markOpts(q, p, hit) {
    q.mk = q.mk || []; hit.forEach((h, k) => {
      let l = h[0]; while (l < h[1] && !/[A-D]/.test(p.t[l])) l++; const z = k + 1 < hit.length ? hit[k + 1][0] : p.t.length, at = []; for (let i = h[1]; i < z; i++) if (/\S/.test(p.t[i])) at.push(i);
      const M = p.m || [], hs = at.map(i => (M[i] || ['', ''])[0]).filter(Boolean), own = (M[l] || ['', ''])[0], st = p.s[l] || '';
      q.mk.push({ h: own || (hs.length && hs.length >= at.length * 0.4 ? most(hs) : ''), c: most([l, ...at].map(i => (M[i] || ['', ''])[1] || '-')), u: st.includes('u') ? '1' : '', b: st.includes('b') && at.every(i => p.s[i].includes('b')) ? '1' : '' });
    });
  }
  const TIGHT = () => /(?:_{3,}|\.{4,}|…{2,})(?=[^\s_.…])([^_.…\n]{1,80}?)(?<=[^\s_.…])(?:_{3,}|\.{4,}|…{2,})/g; /* đáp án gõ thẳng vào giữa chỗ trống: "___will be___" */
  function markStem(q, p, a, z, html) { if ((p.m && p.m.slice(a, z).some((x, i) => (x[0] || x[1]) && /\S/.test(p.t[a + i]))) || p.s.slice(a, z).some(x => x && x.includes('b')) || TIGHT().test(p.t.slice(a, z))) (q.sm = q.sm || []).push({ p, a, z, html }); }
  const inky = c => { if (!/^[0-9a-f]{6}$/i.test(c)) return c; const [r, g, b] = [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)); return Math.max(r, g, b) - Math.min(r, g, b) < 24 ? '-' : c; }; /* đen, xám các loại đều là chữ thường */
  const odd = (q, f) => { if (f !== 'h' && q.opts.some(o => !plain(o))) return -1; const v = q.mk.map(x => f === 'c' ? inky(x.c) : x[f]), on = v.map((x, i) => x ? i : -1).filter(i => i >= 0); if (f === 'h' && on.length === 1) return on[0]; const lone = v.map((x, i) => v.filter(y => y === x).length === 1 ? i : -1).filter(i => i >= 0); if (v.length > 2 && lone.length === 1 && new Set(v).size === 2) return lone[0]; return f === 'h' && on.length > 1 && on.length < v.length ? -2 : -1; };
  /* → Map(câu → { k: số thứ tự đáp án, sure: tô nền }) hoặc null khi file không đánh dấu đáp án */
  function marked(parts) {
    const fit = L => L.filter(q => q.mk && q.mk.length > 1 && q.mk.length === q.opts.filter((o, i) => plain(o) || i < q.mk.length).length), out = new Map(), used = new Set(), all = fit(parts.flatMap(P => P.qs)); if (!all.length) return null;
    const pass = (qs, min, part) => ['h', 'c', 'u', 'b'].forEach(f => { const got = qs.filter(q => !part || !out.has(q)).map(q => { const k = odd(q, f); return [q, part && f !== 'h' && k >= 0 && !(f === 'c' ? inky(q.mk[k].c) !== '-' : q.mk[k][f]) ? -1 : k]; }), n = got.filter(x => x[1] >= 0).length; if (f === 'h' ? n < Math.min(3, qs.length) || n < got.length * 0.3 : n < min || n < got.length * (part && f !== 'c' ? 0.8 : 0.6)) return; used.add(f); got.forEach(([q, k]) => { if (k !== -1 && !out.has(q)) out.set(q, { k, sure: f === 'h' }); }); });
    pass(all, 5); parts.forEach(P => { const L = fit(P.qs); if (L.length > 2) pass(L, 3, true); }); /* một file hay trộn nhiều kiểu: phần này tô nền, phần kia chữ đỏ */
    all.forEach(q => { if (out.has(q)) return; const h = used.has('h') ? odd(q, 'h') : -1, c = used.has('c') ? odd(q, 'c') : -1; if (h >= 0) out.set(q, { k: h, sure: true }); else if (c >= 0 && RED.test(q.mk[c].c)) out.set(q, { k: c }); });
    return out.size ? out : null;
  }
  /* câu điền: chữ tô màu trong câu là đáp án, lấy ra và để lại chỗ trống */
  const RED = /^(?:ff0000|c00000|ee0000|e00000|f00000)$/;
  const VN = /[ạảãấầẩẫậắằẳẵặăẹẻẽếềểễệịỉĩọỏõốồổỗộớờởỡợơụủũứừửữựưỳỵỷỹđ]/i;
  function fromStem(q, kind, pick, whole) { /* pick: kiểu đánh dấu khác màu, whole: chỉ lấy khi cả dòng là đáp án */
    if (/\bA\s+B\s+C\s+D\b/.test(plain(q.stem))) return 0; const got = []; let odds = 0; (q.sm || []).forEach(({ p, a, z, html }) => {
      const M = p.m || [], hot = pick && pick(p, a, z), on = i => pick ? hot(i) : M[i] && (M[i][0] || RED.test(M[i][1])), seg = []; for (let i = a; i < z; i++) if (on(i)) { const l = seg[seg.length - 1]; if (l && !p.t.slice(l[1], i).trim()) l[1] = i + 1; else seg.push([i, i + 1]); }
      const S = seg.map(([x, y]) => { while (x < y && /\s/.test(p.t[x])) x++; while (y > x && /\s/.test(p.t[y - 1])) y--; return [x, y]; }).filter(([x, y]) => /[\p{L}\d]/u.test(p.t.slice(x, y))); if (!S.length) return;
      const rest = p.t.slice(a, z).length - S.reduce((n, g) => n + g[1] - g[0], 0), all = S.length === 1 && rest < 6; if (whole && !all) return; if (all && q.stem.replace(/^<[^>]*>/, '').startsWith(html.replace(/^<[^>]*>/, ''))) return;
      if (S.some(([x, y]) => /^[A-D]\s*[.)]/.test(p.t.slice(x, y)))) { odds = 1; return; } /* lựa chọn mà trang không tách được: để nguyên cho Bảo xem */
      if (S.some(([x, y]) => VN.test(p.t.slice(x, y)))) return; /* lời giải thích */ if (all && !pick && kind !== 'Viết câu' && !M.slice(a, z).some(x => x[0]) && !/^\s*(?:=>|→|➔|⇒)/.test(p.t)) return;
      let h = '', i = a; S.forEach(([x, y]) => { got.push(p.t.slice(x, y).replace(/^[\s_.…=>→-]+|[\s_…]+$/g, '')); const gap = FILL.test(p.t.slice(Math.max(a, x - 8), x)) || FILL.test(p.t.slice(y, y + 8)); h += (h && i < x ? ' ' : '') + (i < x ? htmlOf(p, i, x) : '') + (all || gap ? '' : ' ______'); i = y; }); if (i < z && p.t.slice(i, z).trim()) h += (/^\s/.test(p.t.slice(i, z)) || !/^[\p{P}]/u.test(p.t.slice(i, z)) ? ' ' : '') + htmlOf(p, i, z);
      q.stem = q.stem.includes(html) ? q.stem.replace(html, () => h.trim().replace(/(?:_{3,}|\.{4,}|…{2,})(?:\s*(?:_{3,}|\.{4,}|…{2,}))+/g, '______')) : q.stem; if (all) q.stem = q.stem.replace(/(?:<br>)+$/, '');
    });
    if (odds) q.note = q.note || 'Lựa chọn chưa tách được, xem lại'; const t = got.map(x => x.replace(/^\d{1,3}\s*[.)]\s+/, '')).filter(x => x && !/:$/.test(x) && !HEAD.test(x) && !/^(?:test|unit)\s+\d/i.test(x)); if (!t.length) return 0; if (q.opts.length) { const g = t.length === 1 && letterOf(q, t[0]); if (g) q.key = 'ABCD'[g.k]; } else q.ans = t.join(', '); return 1;
  }
  /* ---- file GV không tô màu: mỗi kiểu chỉ nhận khi phần lớn câu trong phần cùng đánh dấu như vậy ---- */
  const inTight = (p, a, z) => { const on = new Set(); for (const m of p.t.slice(a, z).matchAll(TIGHT())) { const i = a + m.index + m[0].indexOf(m[1]); for (let k = i; k < i + m[1].length; k++) on.add(k); } return i => on.has(i); };
  const inBU = p => i => (p.s[i] || '').includes('b') && p.s[i].includes('u'), inB = p => i => (p.s[i] || '').includes('b');
  /* dòng kẻ rồi tới câu trả lời viết ngay dưới: "The report ____" / "The report has to be…" */
  function under(q, loose) {
    const L = q.stem.split('<br>'), i = L.findIndex((x, k) => k < L.length - 1 && FILL.test(plain(x))); if (i < 0) return 0; const x = plain(L[i]), pre = norm(x.slice(0, x.search(FILL))), y = plain(L[i + 1]).replace(/^\W*(?:=>|→|➔|⇒)?\s*/, ''), v = norm(y);
    if (!v || FILL.test(y) || VN.test(y) || !(pre ? v.startsWith(pre + ' ') : loose && i > 0 && v.split(' ').length > 1)) return 0; q.ans = y.replace(/^\d{1,3}\s*[.)]\s+/, ''); L.splice(i + 1, 1); q.stem = L.join('<br>'); return 1;
  }
  const TFEND = /(?:^|[\s_.…:;(→>-])(T|F|NG|N|True|False|TRUE|FALSE|Not [Gg]iven|NOT GIVEN)\s*\)?\s*\.?\s*$/;
  function tfEnd(q) { const t = plain(q.stem), m = TFEND.exec(t); if (!m) return 0; const k = /^t/i.test(m[1]) ? 0 : /^f/i.test(m[1]) ? 1 : 2; if (k >= q.opts.length) return 0; q.key = 'ABC'[k]; const cut = m[1].replace(/ /g, '\\s+'); q.stem = q.stem.replace(new RegExp('[\\s_.…:;(→>-]*(?:<[^>]*>|[\\s_.…(])*' + cut + '\\s*\\)?\\s*\\.?\\s*((?:<\\/[^>]*>)*)\\s*$'), '.$1'); return 1; }
  function byStyle(P) {
    let sum = 0; const lead = plain(P.lead), about = /underlin|gạch chân|\bbold\b|in đậm|italic/i.test(lead);
    const go = (L, f, min) => { if (L.length < 3) return; const T = L.map(q => { const c = { ...q }; return [q, c, f(c)]; }), n = T.filter(x => x[2]).length; if (n < 3 || n < L.length * min) return; T.forEach(([q, c, ok]) => { if (ok) { Object.assign(q, c); sum++; } }); };
    const left = () => P.qs.filter(q => !q.opts.length && !q.ans && !q.key);
    left().forEach(q => { sum += under(q); }); go(left(), q => fromStem(q, P.kind, inTight), 0.5); go(left(), q => under(q, true), 0.6); go(left(), q => fromStem(q, P.kind, inBU, about), 0.6); go(left(), q => fromStem(q, P.kind, inB, about), 0.7);
    go(P.qs.filter(q => !q.key && /^True$/.test(plain(q.opts[0]))), tfEnd, 0.6); return sum;
  }
  /* đáp án là lựa chọn duy nhất in đậm hay gạch chân cả dòng thì bỏ kiểu chữ đó, đề không lộ */
  function clean(q) { ['b', 'u'].forEach(g => { const re = new RegExp('^\\s*<' + g + '>((?:(?!<\\/?' + g + '>).)*)<\\/' + g + '>\\s*$'), on = q.opts.filter(o => re.test(o)); if (on.length === 1 && q.opts.length > 2) q.opts = q.opts.map(o => o.replace(re, '$1')); }); }
  /* đưa đáp án tô màu vào các câu của đề; text: đã có key ghi chữ thì chỉ bù câu trống và báo chỗ lệch */
  function useMarks(parts, gv, text) {
    const M = marked(parts); let n = 0; if (M) M.forEach((x, q) => { const k = 'ABCD'[x.k]; if (!q.key) { if (k) { q.key = k; n++; } else if (!q.note) q.note = 'Tô màu nhiều đáp án, chọn lại'; } else if (text && x.sure && k && k !== q.key && !q.clash) q.clash = k; });
    if (gv || M) parts.forEach(P => P.qs.forEach(q => { if (q.key || (q.mk && q.mk.length > 1)) return; const old = q.ans; if (old && !gv) return; if (fromStem(q, P.kind) && !old) n++; if (old) q.ans = old; }));
    if (gv) parts.forEach(P => { n += byStyle(P); }); if (gv || M) parts.forEach(P => P.qs.forEach(q => { if (q.mk && q.opts.length) clean(q); })); return n;
  }
  /* file GV có lời giải ngay dưới từng câu ("Đáp án: B", dịch nghĩa, chú thích tiếng Việt): lấy ra khỏi đề, giữ làm đáp án và giải thích của câu đó */
  const LABEL = /^\W*(?:đáp án|answer|chọn(?: đáp án)?|giải thích|lời giải|hướng dẫn giải|thông tin|dẫn chứng|dịch(?: nghĩa)?|tạm dịch|kiến thức|cấu trúc|lưu ý)(?:\s+(?:đúng|là))?\s*(?::|(?=[A-D]\s*\.?$))/i;
  const viet = t => { const w = t.split(/[^\p{L}]+/u).filter(Boolean), n = w.filter(x => /[àáâãèéêìíòóôõùúýăđơưạ-ỹ]/i.test(x)).length; return n > 1 && n >= w.length * 0.25; };
  function tidy(ps) {
    const say = new Map(), out = []; let o = [], open = false, cur = null;
    ps.forEach(p => {
      const t = p.t.trim(); if (!t || p.tb) { out.push(p); return; }
      const vi = viet(t), opt = /^\s*[A-D]\s*[.)]/.test(p.t);
      if (open && !/^\d{1,3}\s*[.)]|^(?:Question|Câu)\s*\d/i.test(t) && !asksFor(t) && !SECT.test(t) && (LABEL.test(t) || vi)) {
        if (!cur) { cur = { k: '', e: [] }; const s = o.map(norm).join('|'); if (o.length > 1) say.set(s, say.has(s) ? null : cur); }
        const m = /^\W*(?:đáp án|answer|chọn(?: đáp án)?)\s*(?:đúng|là)?\s*:?\s*([A-D])(?![\p{L}\d])\s*\W?\s*/iu.exec(t); if (m && !cur.k) cur.k = m[1]; const e = m ? t.slice(m[0].length) : t; if (e) cur.e.push(e.replace(/^(?:Giải thích|Lời giải)\s*:\s*/i, '').replace(/\s+/g, ' ')); return;
      }
      if (opt) { const H = [...p.t.matchAll(/(?:^|\s)([A-D])\s*[.)]\s*/g)]; if (H[0][1] === 'A') o = []; H.forEach((h, k) => o.push(p.t.slice(h.index + h[0].length, k + 1 < H.length ? H[k + 1].index : undefined))); open = true; cur = null; } else { open = false; cur = null; }
      out.push(p);
    });
    return { ps: out, say };
  }
  /* lời giải còn sót trong chữ của câu: dòng dưới câu, dòng chú thích dính từ câu trước, chú thích tiếng Việt trong ngoặc */
  const NOTE = /\s*\([^()]*\)/g;
  function sweep(parts) {
    let prev = null; const more = (q, t) => { if (q && t && !String(q.exp || '').includes(t)) q.exp = (q.exp ? q.exp + '\n' : '') + t; };
    parts.forEach(P => P.qs.forEach(q => {
      const L = q.stem.split('<br>'), keep = []; L.forEach((h, i) => {
        const t = plain(h), en = L.some((x, k) => k !== i && plain(x) && !viet(plain(x))); if (!t || !en || !(viet(t) || (i && LABEL.test(t)))) { keep.push(h); return; }
        const m = /^\W*(?:đáp án|answer)\s*(?:đúng|là)?\s*:\s*([A-D])(?![\p{L}\d])\s*\W?\s*/iu.exec(t), e = m ? t.slice(m[0].length) : t; if (m && i) { if (q.opts.length) { if (!q.key) q.key = m[1]; } else if (!q.ans) q.ans = m[1]; } more(keep.some(x => plain(x)) ? q : prev, e);
      });
      if (keep.length < L.length) q.stem = keep.join('<br>');
      const s = q.stem.replace(NOTE, x => viet(plain(x)) || (VN.test(plain(x)) && /[:=+]/.test(x)) ? '' : x); if (s !== q.stem && plain(s) && !/<[^>]*$/.test(s)) { (q.stem.match(NOTE) || []).forEach(x => { if (!s.includes(x)) more(q, plain(x).replace(/^\(|\)$/g, '')); }); q.stem = s; }
      prev = q;
    }));
  }
  function told(parts, say) { parts.forEach(P => P.qs.forEach(q => { const v = q.opts.length > 1 && say.get(q.opts.map(norm).join('|')); if (!v) return; if (v.k && !q.key) q.key = v.k; else if (v.k && v.k !== q.key) q.clash = v.k; if (!q.exp && v.e.length) q.exp = v.e.join('\n'); })); }
  /* key nằm cuối file, cả cụm một màu chữ mà không có chữ "Đáp án": trả về chỗ bắt đầu, không có thì 0 */
  /* key cuối file thường chỉ của bài kiểm tra cuối: đề mục đầu của key trùng đề mục nào trong đề thì key bắt đầu từ đó. -1: không chắc key của bài nào */
  function startOf(ps, key) { const h = norm(key[0].t); for (let i = ps.length - 1; i >= 0; i--) if (h && norm(ps[i].t) === h) return i; return keyList(key).filter(e => e.v).length >= gsExam(ps).reduce((n, P) => n + P.qs.length, 0) * 0.7 ? 0 : -1; }
  /* key có đề mục A, B, C mà quá nửa không có trong đề: key của bài khác, không ghép bừa */
  function alien(body, key) { const f = ps => ps.filter(p => !p.tb).map(p => (p.raw || p.t).trim()).filter(t => t.length < 60 && /^[A-H]\s*[.)]\s*\p{L}/u.test(t) && SECT.test(t.replace(/\s*&.*$/, ''))).map(norm), k = [...new Set(f(key))], b = new Set(f(body)); return k.length > 2 && b.size > 2 && k.filter(x => b.has(x)).length < k.length / 2; }
  /* ghép key cuối file theo đúng đề mục (B. rồi III.), không dò theo thứ tự; key chép lại nguyên câu của đề, hoặc lệch số câu, thì bỏ trống → [{ body, key }] */
  function pairs(body, key) {
    const has = new Set(body.map(p => norm(p.t))), big = p => !p.tb && /^\s*[A-H]\s*[.)]\s*\p{L}/u.test(p.t) && p.t.length < 60, tops = new Set(key.filter(p => big(p) && has.has(norm(p.t))).map(p => norm(p.t))), rom = p => !p.tb && /^\s*([IVX]{1,5})\s*\.(?:\s|$)/.exec(p.t);
    const cut = ps => { const out = [{ id: '', ps: [] }]; let top = ''; ps.forEach(p => { const m = rom(p); if (tops.has(norm(p.t))) { top = norm(p.t); out.push({ id: top + '|', ps: [p] }); } else if (m) out.push({ id: top + '|' + m[1], ps: [p] }); else out[out.length - 1].ps.push(p); }); return out.filter(x => x.ps.length); };
    const K = {}, C = cut(body), twice = new Set(); cut(key).forEach(x => { K[x.id] = x.ps; }); C.forEach((x, i) => { if (C.findIndex(y => y.id === x.id) !== i) twice.add(x.id); });
    return C.map(x => {
      const k = !twice.has(x.id) && K[x.id] ? K[x.id].slice(1) : [], L = keyList(k).filter(e => e.v), own = new Set(x.ps.map(p => norm(p.t))), same = k.filter(p => p.t.trim() && own.has(norm(p.t))).length, n = L.length && gsExam(x.ps).reduce((s, P) => s + P.qs.length, 0);
      return { body: x.ps, key: L.length && same < Math.max(1, L.length / 2) && Math.abs(L.length - n) < 2 ? k : [] };
    });
  }
  function tail(ps) {
    const good = i => keyList(ps.slice(i)).filter(e => e.v).length >= 8 && asks(gsExam(ps.slice(i))) < 3; let r = -1; /* không tô màu: đề mục "A. Pronunciation" lặp lại ở cuối file */
    for (let i = ps.length - 1; i > 20; i--) if (!ps[i].tb && ps[i].t.length < 60 && /^\s*A\s*[.)]\s*\p{L}/u.test(ps[i].t) && SECT.test(ps[i].t.trim())) { r = i; break; }
    if (r > 0 && ps.slice(0, r).some(p => !p.tb && norm(p.t) === norm(ps[r].t)) && good(r)) return r;
    const col = p => { let c = null; for (let i = 0; i < p.t.length; i++) if (/\S/.test(p.t[i])) { const x = (p.m && p.m[i] || ['', ''])[1]; if (!x || (c && c !== x)) return ''; c = x; } return c; };
    const C = ps.map(col); let i = C.length - 1; while (i > 0 && C[i] === null) i--; const c = C[i]; if (!c || /^(?:000000|0d0d0d|1c1c1c|222222|333333|363636|404040)$/.test(c)) return 0; let miss = 0, at = i; for (; i > 0 && miss < 3; i--) if (C[i] === c) { at = i; miss = 0; } else if (C[i] !== null) miss++;
    const n = C.slice(at).filter(x => x === c).length; if (n < 12 || at < 20 || C.slice(0, at).filter(x => x === c).length > at * 0.1) return 0; return good(at) ? at : 0;
  }

  /* file GV riêng: tìm từng câu của đề trong file đó, ghép theo chữ của đáp án nên đổi thứ tự A, B, C, D vẫn đúng */
  function carry(parts, from, quiet) {
    const K = from.flatMap(P => P.qs), sig = q => q.opts.map(norm).sort().join('|'), by = new Map(), no = new Map(); K.forEach(q => { if (q.opts.length) by.set(sig(q), by.has(sig(q)) ? null : q); no.set(q.n, q); }); let n = 0;
    parts.forEach(P => P.qs.forEach(q => {
      const same = no.get(q.n), o = q.opts.map(norm), alike = k => k && k.opts.length === o.length && k.opts.filter(x => o.includes(norm(x))).length >= Math.min(o.length, 3), k = !o.length ? (same && !same.opts.length && near(norm(same.stem), norm(q.stem)) ? same : K.find(x => !x.opts.length && norm(x.stem) === norm(q.stem))) : by.get(sig(q)) || (alike(same) ? same : null);
      if (!k) { if (!quiet) q.note = q.note || 'Không thấy câu này trong file GV'; return; } if (k.exp && !q.exp) q.exp = k.exp; if (!o.length) { if (k.ans) { q.ans = k.ans; n++; } return; } if (!k.key) { if (k.note) q.note = k.note; return; }
      const v = norm(k.opts['ABCD'.indexOf(k.key)] || ''), i = o.indexOf(v) >= 0 && o.indexOf(v) === o.lastIndexOf(v) ? o.indexOf(v) : 'ABCD'.indexOf(k.key); q.key = 'ABCD'[i]; n++;
    })); return n;
  }

  /* ---- TN THPT ---- */
  const RANGE = /^\s*Questions?\s+\d+\s*[–-]\s*\d+\s*[.:]?\s*/i, QN = /^\s*Question\s+(\d+)\s*[.:]/, END = /^\W*(the end|hết)\W*$/i;
  /* Dọn lựa chọn trước khi đọc: A, B, C, D gõ dính ("traditionalC. modern"), chữ c. thường lẫn giữa chữ hoa, xếp cột A C trên B D, nhiều câu chung một dòng.
     Chỉ sửa khi ghép được đủ dãy A tới D (hoặc nối đúng sang dòng kế), không chắc thì giữ nguyên. Không đổi chữ của đề, chỉ tách đoạn, thêm tab trước chữ cái */
  const cutP = (p, a, z) => { const q = { ...p, t: p.t.slice(a, z), s: p.s.slice(a, z) }; if (p.m) q.m = p.m.slice(a, z); if (a) delete q.img; return q; };
  const TIERS = [/(^|\s)([A-D])\s*[.)]/g, /(^|[\s\\]|[^\s(\[/A-Z.]|[^A-Z\s]\.)([A-D])\s*[.)]|(^|\s)([b-d])\s*[.)]/g, /(^|[\s\\]|[^\s(\[/A-Z.]|[^A-Z\s]\.)([A-Dbc])\s*[.)]/g, /(^|\s)([A-D])(?:\s*[.)]|(?=\s+\S))/g];
  const headOf = p => { const m = p && /^\s*([A-Db-d])\s*[.)]/.exec(p.t); return m ? 'ABCD'.indexOf(m[1].toUpperCase()) : -1; };
  function chain(t, a, from, tier) { const re = new RegExp(TIERS[tier].source, 'g'), out = []; let w = from, m; re.lastIndex = a; while (w < 4 && (m = re.exec(t))) { const l = m[2] || m[4]; if (l.toUpperCase() === 'ABCD'[w] && (w > from || !from || !t.slice(a, m.index + m[0].indexOf(l)).trim())) { out.push(m.index + m[0].lastIndexOf(l)); w++; } else re.lastIndex = m.index + Math.max(1, m[0].length - 1); } return out; }
  function loose(ps) {
    const CY = { А: 'A', В: 'B', С: 'C' }, out = [], Q = ps.map(p => /(?:^|\s)[АВС]\s*[.)]/.test(p.t) ? { ...p, t: p.t.replace(/(^|\s)([АВС])(?=\s*[.)])/g, (x, a, c) => a + CY[c]) } : p); let want = 0; /* chữ А, В, С gõ bằng bàn phím Nga */
    for (let i = 0; i < Q.length; i++) {
      const more = /[A-D]\s*[.)]/.test(Q[i].t) && /[\s\S]\s(?=(?:Question|Câu)\s*\d{1,3}\s*[.:])/g, cut = more && [...Q[i].t.matchAll(more)].find(m => Q[i].t.slice(0, m.index + 1).trim() && (/\n\s*$/.test(Q[i].t.slice(0, m.index + m[0].length)) || /(?:^|\s)A\s*[.)]/.test(Q[i].t.slice(0, m.index))));
      if (cut) { const k = cut.index + cut[0].length; Q.splice(i, 1, cutP(Q[i], 0, k), cutP(Q[i], k)); } /* nhiều câu chung một đoạn: tách ở chữ Question N */
      const p = Q[i], t = p.t; if (!/[A-Da-d]\s*[.)]/.test(t)) { if (t.trim()) want = 0; out.push(p); continue; }
      /* bốn ô A, C, B, D của bảng xếp theo cột */
      if ([0, 2, 1, 3].every((k, j) => headOf(Q[i + j]) === k && Q[i + j].t.length < 200 && !/\s[A-D]\s*[.)]/.test(Q[i + j].t.slice(3)))) { [Q[i + 1], Q[i + 2]] = [Q[i + 2], Q[i + 1]]; }
      /* dòng "A. … C. …" rồi dòng "B. … D. …" */
      const nx = Q[i + 1], a0 = chain(t, 0, 0, 0)[0], c0 = a0 != null ? /\sC\s*[.)]/.exec(t.slice(a0)) : null, d0 = nx && headOf(nx) === 1 && /\sD\s*[.)]/.exec(nx.t);
      if (c0 && d0 && !/\sB\s*[.)]/.test(t) && !/\sC\s*[.)]/.test(nx.t) && headOf(Q[i + 2]) < 1) { const c = a0 + c0.index + 1, d = d0.index + 1; Q.splice(i, 2, cutP(p, 0, c), cutP(nx, 0, d), cutP(p, c), cutP(nx, d)); i--; continue; }
      const h = headOf(p), from = want && h === want ? want : 0, next = headOf(nx); let at = chain(t, 0, from, 0);
      for (let k = 1; k < 4 && from + at.length < 4; k++) {
        const z = chain(t, 0, from, k), end = from + z.length; if (z.length <= at.length || z.some((x, j) => !/[\p{L}\p{N}\/_…]/u.test(t.slice(x + 1, z[j + 1]).replace(/^\s*[.)]/, '')))) continue; /* có lựa chọn trống là bắt nhầm */
        if (k === 2 && (from || end < 4)) continue;
        if (k === 3 && (from || end < 4 || z.filter(x => !/^.\s*[.)]/.test(t.slice(x))).length > 1 || !/^A\s*[.)]/.test(t.slice(z[0])))) continue; /* thiếu dấu chấm sau đúng một chữ cái */
        if (end === 4 ? next < 1 : next === end || (end === 3 && !from && next < 1 && k === 1 && !t.slice(0, z[0]).trim())) at = z;
      }
      const end = from + at.length; let q = p;
      if (at.length && (end === 4 || end === 3 || next === end)) {
        /* thêm tab trước chữ cái nào chưa đứng tách, đổi chữ thường thành hoa */
        const T = [...q.t], S = [...q.s], M = q.m && [...q.m]; let ch = 0; if (T.length === q.t.length) for (let k = at.length - 1; k >= 0; k--) {
          const x = at[k]; if (/[a-d]/.test(T[x])) { T[x] = T[x].toUpperCase(); ch = 1; } if (!/^.\s*[.)]/.test(q.t.slice(x))) { T.splice(x + 1, 0, '.'); S.splice(x + 1, 0, ''); if (M) M.splice(x + 1, 0, M[x] || ['', '']); at = at.map((y, j) => j > k ? y + 1 : y); ch = 1; }
          if (x && !/(?:^|\t|\n|\s\s)$/.test(q.t.slice(0, x)) && !(k === 0 && (end < 4 || /^\s*(?:(?:Question|Câu)\s*)?\d{1,3}\s*[.:)]\s*$/i.test(q.t.slice(0, x))))) { if (T[x - 1] === '\\') T[x - 1] = ' '; T.splice(x, 0, '\t'); S.splice(x, 0, ''); if (M) M.splice(x, 0, ['', '']); at = at.map((y, j) => j >= k ? y + 1 : y); ch = 1; }
        }
        if (ch) { q = { ...p, t: T.join(''), s: S }; if (M) q.m = M; }
      }
      /* sau lựa chọn D còn một câu nữa trên cùng dòng */
      if (end === 4) {
        const d = at[at.length - 1] + 2, no = /^\s*(?:(?:Question|Câu)\s*)?(\d{1,3})\s*[.:)]/i.exec(q.t), re = /(?:Question|Câu)\s*\d{1,3}\s*[.:)]|\d{1,3}\s*[.)]/gi; let m; re.lastIndex = d;
        while ((m = re.exec(q.t))) { const rest = q.t.slice(m.index + m[0].length), n = +/\d+/.exec(m[0])[0], full = chain(rest, 0, 0, 1).length === 4; if (/^[QC]/i.test(m[0]) ? full || /^\s/.test(q.t[m.index - 1] || ' ') : full && (/^\s*A\s*[.)]/.test(rest) || (no && n === +no[1] + 1))) { Q.splice(i + 1, 0, cutP(q, m.index)); q = cutP(q, 0, m.index); break; } }
      }
      want = end < 4 && at.length ? end : 0; out.push(q);
    }
    return out;
  }
  function tnExam(ps) {
    ps = loose(ps);
    const parts = []; let P = null, Q = null;
    for (const p of ps) {
      const body = p.t.replace(RANGE, '');
      if (/^\s*(Read the following|Mark the letter)/i.test(body) && /mark the letter/i.test(body)) { P = { label: '', lead: htmlOf(p, p.t.length - body.length, undefined, true), title: '', mode: '', paras: [], qs: [] }; parts.push(P); Q = null; continue; }
      if (!P || END.test(p.t)) continue;
      if (!p.t.trim()) { put(Q && Q.opts.length < 4 ? Q : Q ? (P.next = P.next || {}) : P.paras[P.paras.length - 1] || P, p); continue; } /* hình nằm sau đủ bốn đáp án là của câu kế */
      const m = QN.exec(p.t); let a = 0;
      if (m) { Q = { n: +m[1], stem: [], opts: [], key: '', exp: '', ev: '', clash: '' }; P.qs.push(Q); a = m[0].length; put(Q, P.next); delete P.next; }
      if (!Q) {
        if (!P.title && !P.paras.length && p.t.trim().length < 90 && (p.c || allBold(p, 0))) { P.title = esc(p.t.trim()); put(P, p); }
        else P.paras.push(paraOf(p));
        continue;
      }
      put(Q, p);
      /* lựa chọn phải đúng thứ tự A, B, C, D và đứng đầu dòng, sau tab hoặc sau từ hai dấu cách */
      const hit = [], re = /(^|[\t\n]|\s{2,})\s*([A-D])\.\s*/g; let want = Q.opts.length, r;
      re.lastIndex = a;
      const w = a && want === 0 ? /^\s*A\.\s*/.exec(p.t.slice(a)) : null;
      if (w) { hit.push([a, a + w[0].length]); want = 1; re.lastIndex = a + w[0].length; }
      while ((r = re.exec(p.t))) if (r[2] === 'ABCD'[want]) { hit.push([r.index, re.lastIndex]); want++; }
      if (!hit.length) { if (Q.opts.length < 4) Q.stem.push(htmlOf(p, a, undefined, allBold(p, a))); continue; }
      if (p.t.slice(a, hit[0][0]).trim()) Q.stem.push(htmlOf(p, a, hit[0][0]));
      markOpts(Q, p, hit); hit.forEach((h, i) => Q.opts.push(htmlOf(p, h[1], i + 1 < hit.length ? hit[i + 1][0] : p.t.length)));
    }
    const list = parts.filter(x => x.qs.length), cnt = {}, seen = {};
    list.forEach(x => {
      x.qs.forEach(q => { q.stem = q.stem.filter(y => y.trim()).join('<br>').replace(/(best fit\?)\s+(?!<)(\S.*)$/, '$1<br><i>$2</i>'); while (q.opts.length < 4) q.opts.push(''); });
      put(x, x.next); delete x.next; x.mode = !x.paras.length ? x.img ? 'read' : 'order' : x.qs.some(q => q.stem) ? 'read' : 'cloze';
      const o = x.qs.flatMap(q => q.opts), avg = o.reduce((n, y) => n + plain(y).length, 0) / o.length;
      x.label = x.mode === 'order' ? 'Sắp xếp' : x.mode === 'read' ? 'Đọc hiểu' : avg > 25 ? 'Điền câu' : 'Điền từ'; cnt[x.label] = (cnt[x.label] || 0) + 1;
    });
    list.forEach(x => { const l = x.label; if (cnt[l] > 1) x.label = l + ' ' + (seen[l] = (seen[l] || 0) + 1); });
    return list;
  }
  /* key: dòng "Câu 31. B – lời giải", bảng "12.C", hoặc bảng "Câu 1 ... Câu 10" rồi "B ... C" */
  function readKey(ps) {
    const say = {}, table = {}, wait = []; let now = null;
    for (const p of ps) {
      if (now && /^\s*(?:giải thích|lời giải|dẫn chứng|evidence)\s*:/i.test(p.t)) { now.e += (now.e ? '\n' : '') + p.t.trim().replace(/^(?:giải thích|lời giải)\s*:\s*/i, ''); continue; }
      let m = /^\s*(?:Câu|Question)\s+(\d+)\s*[.:]\s*([A-D])\b\s*[–—:.-]*\s*([\s\S]*)$/.exec(p.t);
      if (m) { if (!(m[2] === 'A' && /\sB\.\s/.test(m[3]))) now = say[+m[1]] = { k: m[2], e: m[3].replace(/\s+/g, ' ').trim() }; continue; }
      for (const x of p.t.split(/[\t\n]/).map(s => s.trim()).filter(Boolean)) {
        if ((m = /^(\d+)\s*[.:-]?\s*([A-D])$/.exec(x))) table[+m[1]] = m[2];
        else if ((m = /^Câu (\d+)$/.exec(x))) wait.push(+m[1]);
        else if (/^[A-D]$/.test(x) && wait.length) table[wait.shift()] = x;
      }
    }
    return { say, table, n: new Set([...Object.keys(say), ...Object.keys(table)]).size };
  }
  /* ---- Global Success và V-ACT: đề nhiều phần, mỗi phần một dạng. Không nhận ra thì giữ nguyên chữ, không bỏ câu ---- */
  const KINDS = ['Nghe', 'Ngữ âm', 'Từ vựng', 'Ngữ pháp', 'Dạng của từ', 'Giao tiếp', 'Biển báo', 'Đọc điền từ', 'Đọc hiểu', 'Sắp xếp', 'Viết câu', 'Viết đoạn', 'Kiến thức'];
  const VERB = '(?:choose|mark|read|listen|you will (?:hear|listen)|rewrite|re-write|complete|fill|match|arrange|rearrange|re-?order|write|combine|decide|circle|supply|correct|answer|underline|select|finish|look at|(?:use|give|put|find|make|change|turn|pick|join)(?= (?:the|each|these|an?|one|your|what|out|in|complete|sentences|questions|suitable|appropriate|correct|words?)\\b)|indicate|which of the following best|each of the following|blacken|odd one|(?:chọn|đọc|nghe|viết|điền|nối|sắp xếp|hoàn thành|tìm|cho dạng|khoanh)(?=\\s+(?!hiểu|điền|mục|lại câu\\W*$)[a-zà-ỹđ]))';
  const NAME = '(?:part|section|task|exercise|ex|e(?=\\s?\\d{1,2}\\s*[.:)–-])|passage|reading passage|cloze test|phần|bài tập|bài)', ROM = '(?:(?=[ivx])x{0,2}(?:ix|iv|v?i{0,3}))';
  const HEAD = new RegExp('^\\W*(?:' + NAME + '\\s*(?:\\d+|' + ROM + '|[a-h])\\b|' + ROM + '\\s*[.:)–-]\\s*(?=\\S|$))', 'i'), INSTR = new RegExp('^\\W*(?:questions?\\s+\\d+\\s*(?:[-–—]|to)\\s*\\d+\\s*[.:]?\\s*)?' + VERB + '\\b', 'i');
  const RANGES = /^\W*questions?\s+\d+\s*(?:[-–—]|to)\s*\d+/i, SECT = /^\W*(?:[A-H]\s*[.:)]\s*)?(listening|language(?: use| focus)?|phonetics|pronunciation|vocabulary|grammar|reading|writing|speaking|communication(?: and writing)?|lexico[- ]grammar)\b[^?]{0,40}$/i;
  const LINEQ = /^\s*(?:(?:Question|Câu|Q)\s*)(\d{1,3})\s*(?:[.:)]|(?=\t)|$)\s*/i, BAREQ = /^\s*(\d{1,3})\s*[.)]\s*/, BLANK = /\(\s*(?:(?:Question|Câu)\s*)?(\d{1,3})\s*\)/gi, FILL = /_{3,}|\.{5,}|…{2,}/;
  const JUNK = /^\W*(?:answers?|your answers?\s*:?[\s_.…]*|\d+\s*\.?\s*[_.…]{4,}|điểm.{0,12}|lời phê.{0,20}|(?:the )?end(?: of the test)?|hết)\W*$/i;
  const PRE = new RegExp('^\\W*(?:(?:' + NAME + '\\s*(?:\\d+|' + ROM + '|[a-h])|' + ROM + '|[A-H])\\s*[.:)–·-]+\\s*)+', 'i'), bodyOf = t => t.replace(PRE, ''), asksFor = t => !/^\W*→|điểm\)?\s*$|^\s*(?:[a-h]|[ivx]+)\s*[.)]\s/.test(t) && (INSTR.test(t) || INSTR.test(bodyOf(t)));
  const headId = t => { let m = new RegExp('^\\W*(' + NAME + ')\\s*(\\d+|' + ROM + '|[a-h])\\b', 'i').exec(t); const num = x => /^\d+$/.test(x) ? +x : { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12, xiii: 13, xiv: 14, xv: 15 }[x.toLowerCase()] || x.toLowerCase();
    if (m && m[2] && /^(?:part|section|phần)$/i.test(m[1])) return '#' + num(m[2]); if (m && m[2]) return m[1].toLowerCase().replace('reading ', '').replace(/^ex?$/, 'exercise') + num(m[2]); m = new RegExp('^\\W*(' + ROM + ')\\s*[.:)–-]', 'i').exec(t); return m && m[1] ? '#' + num(m[1]) : ''; };
  /* lựa chọn A, B, C, D theo thứ tự; dòng mở đầu bằng A. thì B., C. phía sau chỉ cần cách một dấu cách */
  function optsIn(t, a, want) {
    const hit = [], w = want === 0 ? /^\s*A\s*[.)]\s*/.exec(t.slice(a)) : null; let r;
    if (w) { hit.push([a, a + w[0].length]); want = 1; }
    const re = w || want ? /(^|\s)\s*([A-D])\s*[.)]\s*/g : /(^|[\t\n]|\s{2,})\s*([A-D])\s*[.)]\s*/g; re.lastIndex = w ? hit[0][1] : a;
    if (!w && want && !new RegExp('^\\s*' + 'ABCD'[want] + '\\s*[.)]').test(t.slice(a))) return hit;
    while (want < 4 && (r = re.exec(t))) if (r[2] === 'ABCD'[want]) { hit.push([r.index, re.lastIndex]); want++; }
    return hit;
  }
  /* "C. PREPOSITIONS": đề mục viết hoa, không phải lựa chọn C của câu đang đọc */
  const CAPS = (t, q) => { const m = /^\s*([A-H])\s*[.)]\s*([^a-zà-ỹ]{6,})$/.exec(t); return !!m && /[A-Z]{5}/.test(m[2]) && !(q && q.opts.length < 4 && 'ABCD'[q.opts.length] === m[1]); };
  const mkQ = no => ({ n: 0, no, stem: [], opts: [], key: '', ans: '', exp: '', ev: '', clash: '', note: '' });
  const hasPic = x => [x, ...x.paras].some(h => h.pic || h.img); /* phần chỉ có hình vẫn giữ, đừng bỏ hình mà không báo */
  /* dòng "Dạng bài: Đọc hiểu" hoặc "Dạng bài: Trắc nghiệm 1 đáp án (Ngữ pháp)" Bảo ghi trong Word (có trong file Template): mở một phần mới, theo đúng dạng ghi ở đó, khỏi đoán */
  const TAG = /^\W*dạng(?:\s+bài)?\s*:\s*(\S.*)$/i, tagOf = p => { const m = !p.tb && p.t.length < 90 && TAG.exec(p.t.normalize('NFC').trim()); return m ? m[1].trim() : ''; };
  function gsExam(ps, strict) {
    ps = loose(ps); let want = '';
    const parts = []; let P = null, Q = null, here = null, last = 0, sect = '', heads = [], pend = [], carry = [], skipped = 0, go = false;
    const part = () => { P = { at: here && here.at, heads: heads, sect, lead: '', title: '', mode: '', kind: '', paras: carry, qs: [] }; heads = []; carry = []; if (want) P.want = want; parts.push(P); Q = null; pend = []; return P; };
    const full = () => Q && Q.opts.length >= 2, toStem = (q, p) => { put(q, p); if (p.t.trim()) { const h = htmlOf(p, 0, undefined, allBold(p, 0)); q.stem.push(h); markStem(q, p, 0, p.t.length, h); } };
    const settle = () => { /* chữ nằm giữa hai câu: ngắn là phần mở đầu của câu sau, dài hoặc có chỗ trống là bài đọc mới */
      const t = pend.map(p => p.t).join(' '); if (!t.trim() && !pend.some(p => p.img)) { pend = []; return []; }
      if (!strict && (t.length > 260 || /\(\d+\)\s*_/.test(t))) { const keep = pend, o = P; part(); P.kin = o; P.paras = keep; return []; }
      const x = pend; pend = []; return x;
    };
    ps.forEach((p, i) => {
      here = p; const t = p.t.trim(), tg = !strict && tagOf(p); if (tg) { if (pend.length && P) P.paras.push(...pend); if (heads.length && go) part(); pend = []; heads = []; P = Q = null; want = tg; last = 0; go = true; return; } if (JUNK.test(t) || END.test(t) || /^(?:\d{1,2}\s*[.)]\s*[_.…]{3,}\s*){3,}$/.test(t) || /^(?:[2-9]|\d\d)\s*[.)]\s*[_.…]{3,}\s+\d{1,2}\s*[.)]\s*[_.…]{3,}$/.test(t)) return; /* dòng cuối: ô ghi đáp án */
      if (/^\W*(?:listening script|tapescript|audio ?script|lời thoại)/i.test(t)) return;
      const next = ps[i + 1], q = LINEQ.exec(p.t), bare = !q && !strict && BAREQ.exec(p.t); let m = null, a = 0;
      if (q) m = [+q[1], q[0].length];
      else if (bare && go) {
        const no = +bare[1], rest = p.t.slice(bare[0].length), has = optsIn(p.t, bare[0].length, 0).length > 1;
        /* "1. Choose..." rồi câu 1 ở ngay dưới là đề mục, không phải câu hỏi; đoạn văn dài đánh số thì là bài đọc */
        const nx = next && BAREQ.exec(next.t), title = INSTR.test(rest) && !has && nx && +nx[1] <= no, long = rest.length > 300 && !FILL.test(rest) && !has;
        if (!title && !long && (rest.trim() || (next && /^\s*A\s*[.)]/.test(next.t))) && (no === 1 || (no > last && no <= last + 4) || (want && !last) /* ngay sau dòng Dạng bài, số câu đánh tiếp từ phần trước */ || (P && !P.qs.length))) m = [no, bare[0].length];
      } else if (!strict && go && full() && next && /^\s*A\s*[.)]/.test(next.t) && !/^\s*[A-D]\s*[.)]/.test(p.t) && !HEAD.test(t) && !asksFor(t) && (p.li || pend.length === 0 && t.length > 12)) m = [last + 1, 0];
      if (m) {
        go = true; if (!P) part(); a = m[1]; let pre = settle(); const no = m[0];
        if (P.qs.length && (no <= last || (strict && strict.includes(no)))) { const o = P; pre = []; const x = pre; part(); P.kin = o; P.paras.push(...x); }
        else if (heads.length) { const o = P, end = o.heads[o.heads.length - 1], under = no > 1 && no === last + 1 && end && HEAD.test(end.t) && !asksFor(end.t) && o.heads.some(h => asksFor(h.t)); /* một câu lệnh chung, dưới chia Part I, Part II */ part(); if (!P.heads.some(h => asksFor(h.t) || (HEAD.test(h.t) && !under))) P.kin = o; }
        Q = mkQ(no); P.qs.push(Q); last = no; pre.forEach(x => toStem(Q, x));
      } else if (!/^\s*[A-D]\s*[.)]/.test(p.t) || !Q || Q.opts.length >= 4 || CAPS(p.t, Q)) {
        const isH = (HEAD.test(t) || (go && CAPS(p.t, Q))) && !/^\s*(?:[a-h]|[ivx]+)\s*[.)]\s/.test(t) && t.length < 260, sec = !/^\s*[a-h]\s*[.)]/.test(t) && SECT.exec(t), ins = (asksFor(t) || RANGES.test(t)) && t.length < 420 && !/^\W*[“"]/.test(t), openQ = Q && !full() && !(isH || sec || RANGES.test(t)) && !(ins && t.length > 30 && /[.:)]$/.test(t));
        if ((isH || sec || ins) && !openQ && !(p.tb && Q && !isH && !sec && !RANGES.test(t))) {
          /* bài đọc rồi mới tới câu lệnh "Choose an option…": vẫn là một phần */
          if (ins && !isH && !sec && !RANGES.test(t) && P && !heads.length && !P.qs.length && P.paras.length && P.heads.some(h => /read|passage|text|đọc/i.test(h.t))) { const s = P.paras.map(x => x.t).join(' '); if (s.length > 200 && (strict || !/\(\d+\)\s*[_.…]/.test(s))) { P.heads.push(p); Q = null; return; } }
          const form = x => (/^\W*([a-z]+)\s+(?:\d|[ivx]+\b)/i.exec(x) || ['', /^\W*[ivx]+\W/i.test(x) ? '#' : ''])[1].toLowerCase(); if (sect && isH && !sec && form(t) && form(t) === form(sect)) sect = '';
          if (sec || (isH && /listening|nghe|reading|writing|language|grammar|phonetic|vocab/i.test(t))) sect = t;
          if (P && !P.qs.length && P.paras.length && !P.gap) { const s = P.paras.map(x => x.t).join(' '); if (/\(\d+\)/.test(s) || s.length > 200) P.gap = 1; else { heads.push(...P.heads, ...P.paras); parts.pop(); P = null; } }
          heads.push(p); if (ins || go) go = go || ins; if (strict && pend.map(x => x.t).join(' ').length > 260) { carry = pend; pend = []; }
          if (pend.length && P) { pend.forEach(x => P.paras.push(x)); pend = []; } Q = null; return;
        }
        if (heads.length) { if (!go) { heads = []; skipped += t.length; return; } part(); }
        if (!P && want) part(); if (!P) { skipped += t.length; return; }
        if (!Q) { P.paras.push(p); return; }
        if (full()) { pend.push(p); return; }
        if (!strict && Q.opts.length === 0 && t.length > 350) { const o = P; part(); P.kin = o; P.paras.push(p); return; }
      }
      if (!Q) return; put(Q, p);
      const hit = optsIn(p.t, a, Q.opts.length);
      if (!hit.length) { if (p.t.slice(a).trim() || p.img) { const h = htmlOf(p, a, undefined, allBold(p, a)); if (h) { Q.stem.push(h); markStem(Q, p, a, p.t.length, h); } } return; }
      if (p.t.slice(a, hit[0][0]).trim()) Q.stem.push(htmlOf(p, a, hit[0][0]));
      markOpts(Q, p, hit); hit.forEach((h, k) => Q.opts.push(htmlOf(p, h[1], k + 1 < hit.length ? hit[k + 1][0] : p.t.length)));
    });
    if (pend.length && P) P.paras.push(...pend);
    if (heads.length && go) part();
    const out = []; parts.forEach(x => { finish(x); if (x.qs.length || (x.kind === 'Viết đoạn') || hasPic(x) || x.paras.reduce((n, y) => n + plain(y.h).length, 0) > 60) out.push(x); });
    out.skipped = skipped; return out;
  }
  const TF = /^\s*(?:t(?:rue)?|đúng)\s*[/,]\s*(?:f(?:alse)?|sai)(?:\s*[/,]\s*n(?:ot )?g(?:iven)?)?\s*$/i;
  function finish(P) {
    const asked = P.heads.slice(-8).filter(p => asksFor(p.t)).slice(-3), near = asked.length ? P.heads.slice(Math.min(-4, P.heads.indexOf(asked[0]) - P.heads.length)) : P.heads.slice(-4), own = (asked.length ? asked : near).map(p => p.t).join(' ').trim(), all = own + (P.kin && !P.heads.length ? ' ' + P.kin.all : ''); P.all = all;
    const lines = near.filter(p => asksFor(p.t) || RANGES.test(p.t)), lead = (lines.length ? lines : near.slice(-2)).filter(p => !p.cut).map(p => htmlOf(p, 0, undefined, true)); P.lead = lead.join('<br>') || (P.kin ? P.kin.lead : '');
    const isTF = /^true\s*\/\s*false/i.test(P.want || '') || /true.{0,14}false|\bT\b.{0,12}\bF\b|đúng.{0,8}sai/i.test(all);
    /* bài đọc: dòng đầu ngắn là tiêu đề; chỉ có vài chữ lẻ thì nhập vào lời dẫn */
    const ph = P.paras.filter(p => p.t.trim()); let paras = ph;
    const body = ph.map(p => p.t).join(' ');
    if (ph.length && body.length < 60 && !/\(\d+\)/.test(body) && P.qs.length) { P.lead += (P.lead ? '<br>' : '') + ph.map(p => htmlOf(p, 0, undefined, true)).join('<br>'); paras = []; }
    else if (ph.length > 1 && ph[0].t.trim().length < 90 && !/\(\d+\)|[.:]\s*$/.test(ph[0].t) && ph[1].t.length > ph[0].t.length && !wrap(ph[0].t, ph[1].t, true)) { P.title = esc(ph[0].t.trim()); paras = ph.slice(1); }
    /* hình nằm giữa bài đọc thì theo đoạn đứng trước nó; bài không có chữ, hình đầu bài thì theo cả phần */
    P.heads.forEach(p => put(P, p)); let host = P; const keep = []; P.paras.forEach(p => { if (paras.includes(p)) keep.push(host = paraOf(p)); else put(host, p); });
    /* bảng nối từ và nghĩa: cột phải "A. …" không phải nội dung câu, đưa lên lời dẫn thành danh sách */
    const side = P.qs.map(q => !q.opts.length && q.stem.length === 2 && /^(?:<b>)?\s*([A-Ja-j])\s*[.)]/.exec(q.stem[1])); if (side.length > 2 && side.every((m, i) => m && m[1].toUpperCase() === 'ABCDEFGHIJ'[i])) P.qs.forEach(q => { P.lead += '<br>' + q.stem.pop().replace(/<\/?b>/g, ''); q.stem[0] = q.stem[0].replace(/[\s.…_]{4,}$/, ''); });
    P.paras = keep;
    /* chỗ trống (n) trong bài mà không có câu hỏi riêng thì thành câu điền */
    const have = new Set(P.qs.map(q => q.no)), seen = []; if (P.paras.some(p => FILL.test(plain(p.h)))) P.paras.forEach(p => { for (const m of plain(p.h).matchAll(BLANK)) if (!have.has(+m[1]) && !seen.includes(+m[1])) seen.push(+m[1]); });
    /* bài ghi chỗ trống (18) tới (22) mà câu hỏi đánh số 1 tới 5: đổi số trong bài theo câu hỏi, đừng thêm câu trống */
    const picks = P.qs.filter(q => q.opts.length > 1), GAP = /\(((?:\s|<[^>]*>)*(?:(?:Question|Câu)\s*)?)(\d{1,3})((?:\s|<[^>]*>)*)\)/gi, off = picks.length > 1 && picks.length === P.qs.length && P.qs.every(q => !seen.includes(q.no)) && !P.paras.some(p => [...plain(p.h).matchAll(BLANK)].some(m => have.has(+m[1])));
    if (off && seen.length === P.qs.length) { const to = new Map(seen.map((n, i) => [n, P.qs[i].no])); P.paras.forEach(p => { p.h = p.h.replace(GAP, (x, a, n, b) => to.has(+n) ? '(' + a + to.get(+n) + b + ')' : x); }); seen.length = 0; }
    else if (off && seen.length) { P.qs[0].note = P.qs[0].note || 'Bài có ' + seen.length + ' chỗ trống mà có ' + P.qs.length + ' câu, xem lại số'; seen.length = 0; }
    if (seen.length && (!P.qs.length || P.qs.every(q => !q.stem.length))) { seen.forEach(n => P.qs.push(mkQ(n))); P.qs.sort((x, y) => x.no - y.no); }
    P.qs.forEach(q => {
      q.stem = q.stem.filter(x => x.trim()).join('<br>');
      const tail = q.stem.replace(/<[^>]*>/g, '').split(/ {2,}|\t/).pop();
      if (!q.opts.length && (isTF || TF.test(tail))) { q.stem = q.stem.replace(/(?:[\s_.…]{3,}|\s*\(?\s*T(?:rue)?\s*\/\s*F(?:alse)?\s*\)?\s*)$/i, '').trim(); q.opts = /not given|\bNG\b/i.test(all) ? ['True', 'False', 'Not Given'] : ['True', 'False']; }
      /* tìm lỗi sai ghi (A), (B), (C), (D) ngay trong câu: lấy chữ gạch chân đứng trước, không có thì để chữ cái */
      if (!q.opts.length && /\(A\).*\(B\).*\(C\).*\(D\)/.test(plain(q.stem))) q.opts = 'ABCD'.split('').map(l => { const u = new RegExp('<u>([^<]*)</u>\\s*\\(' + l + '\\)').exec(q.stem); return u ? u[1].trim() || l : l; });
      if (!q.note && q.opts.some(o => /\S\s+[B-D]\s*[.)]\s*\S/.test(plain(o)) && !/[A-D]\.\s?[A-D]\.|\b(?:vitamin|class|group|plan|type|part)\s+[A-D]\b/i.test(plain(o)))) q.note = 'Lựa chọn còn dính nhau, xem lại';
      if (q.opts.length === 1) { q.stem += (q.stem ? '<br>' : '') + 'A. ' + q.opts[0]; q.opts = []; }
    });
    const four = P.qs.filter(q => q.opts.length === 4).length; if (four > 2 && four >= P.qs.length * 0.7) P.qs.forEach(q => { if (q.opts.length > 1 && q.opts.length < 4 && !q.note) q.note = 'Câu này chỉ có ' + q.opts.length + ' lựa chọn, xem lại'; });
    const m = P.qs.filter(q => q.opts.length), st = P.qs.filter(q => q.stem).length, x = all.toLowerCase(), sc = P.sect.toLowerCase(), chars = P.paras.reduce((n, p) => n + plain(p.h).length, 0), passage = chars > 150 || chars > 60 && /read the (?:following )?(?:passage|text|advert|announce|letter|email)/.test(x);
    const first = P.qs[0] ? plain(P.qs[0].stem).toLowerCase() : '', und = m.filter(q => q.opts.filter(o => /<u>/.test(o) && plain(o).split(' ').length === 1).length > 2).length;
    P.kind = /listen|nghe\b/.test(x) || /listen|nghe\b/.test(sc) && !/read the/.test(x) ? 'Nghe'
      : und > P.qs.length / 2 || /pronounc|pronunciation|stress|phát âm|trọng âm|phonetic/.test(own ? x : first) ? 'Ngữ âm'
      : /paragraph of|write an? (?:[\w-]+ ){0,2}(?:paragraph|letter|email|essay)|viết đoạn/.test(x) && !m.length && P.qs.length < 3 ? 'Viết đoạn'
      : /arrange|re-?order|correct order|sắp xếp|arrangement/.test(x) ? (/words|phrases|từ /.test(x) && !/sentences/.test(x) ? 'Viết câu' : 'Sắp xếp')
      : /\b(?:sign|notice)s?\b|biển báo/.test(x) ? 'Biển báo'
      : /combine|join (?:the|each)/.test(x) && !m.length ? 'Viết câu'
      : /form of (?:the )?(?:each )?(?:given )?words?|form of the words?|word forms?|dạng đúng của từ|appropriate form of the word|word given|words? in (?:capital|bracket)/.test(x) && !m.length && !/rewrite|(?:similar|same) meaning/.test(x) ? 'Dạng của từ'
      : /dictionary/.test(x) ? 'Từ vựng'
      : /(?:from|in) the box|with the (?:words|phrases)/.test(x) ? 'Từ vựng'
      : /re-?write|restate|combine|same meaning|closest in meaning to the (?:given|original|following)|means? (?:almost )?the same|without changing|make (?:\w+ )?sentences|join the|viết lại|sentence that is|similar meaning|finish each|transformation/.test(x) ? 'Viết câu'
      : passage && P.qs.length && !st ? 'Đọc điền từ' : passage && P.qs.length ? 'Đọc hiểu'
      : /closest|opposite|synonym|antonym|similar in meaning|vocabulary|từ vựng/.test(x) ? 'Từ vựng'
      : /exchange|response|respond|conversation|dialogue|giao tiếp/.test(x) ? 'Giao tiếp'
      : /\btenses?\b|forms? of (?:the )?verbs?|verbs? in|error|mistake|correcti(?:on|ng)|grammar|quantifier|articles?|preposition|ngữ pháp|lỗi sai|voice|comparati|comparison|gerund|infinitive|clause|conditional|will \/|modal|past |present |perfect|future |question tag|reported|conjunction/.test(x) ? 'Ngữ pháp'
      : m.length && m.length > P.qs.length / 2 && /best|correct|answer|option|complete|fit|language|choose/.test(x) ? 'Ngữ pháp' : P.kin && P.kin.kind ? P.kin.kind : ''; if (!P.qs.length && P.kind !== 'Viết đoạn') P.kind = 'Kiến thức';
    /* mỗi câu một hình đứng trước câu: hình đầu tiên là của câu đầu, không phải của cả phần */
    if (P.img && !P.paras.length && P.qs.length > 1 && !P.qs[0].img && P.qs.slice(1).some(q => q.img)) { P.qs[0].img = P.img; delete P.img; }
    P.mode = !P.paras.length && !P.title ? (P.kind === 'Sắp xếp' ? 'order' : 'list') : P.qs.length && !st ? 'cloze' : 'read';
  }
  const relabel = parts => { const cnt = {}, seen = {}, nm = P => P.kind || 'Chưa rõ dạng'; parts.forEach(P => { cnt[nm(P)] = (cnt[nm(P)] || 0) + 1; }); parts.forEach(P => { const l = nm(P); P.label = cnt[l] > 1 ? l + ' ' + (seen[l] = (seen[l] || 0) + 1) : l; }); return parts; };
  /* số trong file tăng đều cả đề thì giữ; đánh số lại từng phần thì n đếm liền, no là số trong file */
  function number(parts) {
    const all = parts.flatMap(P => P.qs), up = all.every((q, i) => !i || q.no > all[i - 1].no);
    all.forEach((q, i) => { q.n = up ? q.no : i + 1; }); return up;
  }
  const VA = [[31, 'Trắc nghiệm'], [36, 'Tìm lỗi sai'], [41, 'Câu đồng nghĩa'], [46, 'Đọc hiểu 1'], [53, 'Đọc hiểu 2']];
  function vaExam(ps) {
    const parts = gsExam(ps, VA.map(x => x[0])).filter(P => P.qs.length); number(parts);
    parts.forEach(P => { const n = P.qs[0].no, v = VA.filter(x => x[0] <= n).pop() || VA[0]; P.label = v[1]; P.kind = v[1]; P.mode = n < 46 ? 'list' : 'read'; if (P.mode === 'list') { P.paras.forEach(p => put(P, p)); P.paras = []; } P.paras.forEach(p => { p.h = p.h.replace(/^(<b>)?\d+\.\s+/, '$1'); }); });
    return parts;
  }

  /* ---- key chung: mọi dòng "số, đáp án" theo thứ tự, kèm đề mục đang đứng ---- */
  const ONE = '(?:[A-H]|T|F|True|False|NG|Not Given)', MANY = new RegExp('(?:^|\\s)(?:Câu\\s*)?(\\d{1,3})\\s*[.:)–-]?\\s*(' + ONE + ')\\*?(?=[\\s,;.]|$)', 'g');
  function keyList(ps) {
    const L = []; let h = '', cur = null, off = false; const say = (no, v, kind) => { cur = { no, v: v.trim(), e: [], h, kind }; L.push(cur); return cur; };
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i], t = p.t.trim();
      if (p.tb) {
        let j = i; while (j < ps.length && ps[j].tb && ps[j].tb[0] === p.tb[0]) j++; const T = ps.slice(i, j);
        if (new Set(T.map(x => x.tb[1] + '.' + x.tb[2])).size > 1) {
          let wait = [], from = L.length; const tidy = () => { const z = L.slice(from); if (new Set(z.map(x => x.no)).size === z.length) L.splice(from, z.length, ...z.sort((a, b) => a.no - b.no)); from = L.length; };
          /* ô chỉ có hai dòng "số, đáp án": ghép luôn, đáp án có thể cũng là số */
          const pair = {}; T.forEach(c => { if (c.t.trim()) (pair[c.tb] = pair[c.tb] || []).push(c.t.trim()); }); const two = Object.values(pair).filter(v => v.length === 2 && /^\d{1,3}$/.test(v[0])).length > 2;
          for (const c of T) if (two && pair[c.tb] && pair[c.tb].length === 2 && /^\d{1,3}$/.test(pair[c.tb][0])) { const v = pair[c.tb]; delete pair[c.tb]; say(+v[0], v[1], 't'); } else if (two && !pair[c.tb]) continue; else for (const x of c.t.split(/[\t\n]/).map(s => s.trim()).filter(Boolean)) {
            let m; if (/^(?:câu|question|đáp án|answers?|key|số câu|q\d+\s*[–-]\s*\d+)\s*:?$/i.test(x)) continue;
            if ((m = /^(?:Câu\s*|Question\s*)?(\d{1,3})\.?$/i.exec(x))) { if (wait.length !== 1 || +m[1] === wait[0] + 1 || /câu|question/i.test(x)) { wait.push(+m[1]); continue; } } /* đáp án cũng có thể là một con số */
            if (wait.length) { say(wait.shift(), x, 't'); continue; }
            const many = [...x.matchAll(MANY)]; if (many.length && !x.replace(MANY, '').replace(/[\s,;.]/g, '')) { many.forEach(z => say(+z[1], z[2], 't')); continue; }
            if ((m = /^(\d{1,3})\s*[.:)]\s*(\S[\s\S]*)$/.exec(x))) { say(+m[1], m[2], 't'); continue; }
            if (headId(x)) { tidy(); h = headId(x); wait = []; }
          }
          tidy(); cur = null; i = j - 1; continue;
        }
      }
      if (/^\W*(?:part \d+\W*)?(?:listening scripts?|tapescripts?|audio ?scripts?|lời thoại)/i.test(t)) { off = true; cur = null; continue; }
      if (off && KEYHEAD.test(t)) off = false; if (off) continue;
      let m = new RegExp('^((?:' + ROM + ')\\s*[.:)]|' + NAME + '\\s*\\d+\\s*[.:)]?)\\s+(?=\\d)', 'i').exec(t), body = t; if (m && m[1].length > 1) { h = headId(m[1]); body = t.slice(m[0].length); cur = null; }
      const many = [...body.matchAll(MANY)]; if (many.length > 1 && !body.replace(MANY, '').replace(/[\s,;.|]/g, '')) { many.forEach(z => say(+z[1], z[2], 't')); cur = null; continue; }
      if (/^(?:Câu|Questions?)\s*\d+\s*[-–—]\s*\d+/i.test(body)) { cur = null; continue; }
      const run = [...body.matchAll(/(?:^|[\s;,.])(\d{1,3})\s*(?:[.)]|[-–](?=\s))\s*/g)]; if (run.length > 2 && !run[0].index && run.every((z, k) => !k || +z[1] === +run[k - 1][1] + 1)) { run.forEach((z, k) => { const v = body.slice(z.index + z[0].length, k + 1 < run.length ? run[k + 1].index + 1 : undefined).replace(/[\s;,.]+$/, ''); if (v) say(+z[1], v, 't'); }); cur = null; continue; } /* "1. to show 2. committing 3. travelling" */
      const row = body.split(/\t+|\s{4,}/).map(x => /^(\d{1,3})\s*[.:)]\s*(\S[\s\S]*)$/.exec(x.trim())); if (row.length > 2 && row.every(Boolean)) { row.forEach(z => say(+z[1], z[2], 't')); cur = null; continue; } /* "1. department <tab> 2. branch <tab> 3. promotion" */
      if ((m = /^(?:Câu|Question)\s*(\d{1,3})\s*(?:\([^)]*\))?\s*[.:)–-]?\s*([\s\S]*)$/i.exec(body)) && !/^(?:s\b|\d*\s*[-–])/.test(m[2])) { const a = /^(?:Đáp án|Answer|Chọn|ĐA)?\s*(?:đúng)?\s*:?\s*/i.exec(m[2])[0], r = m[2].slice(a.length), one = new RegExp('^' + ONE + '(?=$|[\\s.,:;|)–—-])').test(r); if (a || one || !/kiến thức|dạng/i.test(r)) say(+m[1], r, 's'); else { say(+m[1], '', 's'); } continue; }
      if ((m = /^(\d{1,3})\s*[.:)]\s*(\S[\s\S]*)$/.exec(body)) || (m = /^(\d{1,3})\s*[-–]?\s*([A-D])$/.exec(body))) { say(+m[1], m[2], 's'); continue; }
      const id = (HEAD.test(t) && t.length < 160 || SECT.test(t)) && headId(t); if (id || SECT.test(t)) { if (id) h = id; cur = null; continue; }
      if (!cur || !t) continue;
      if ((m = /^(?:=>|→)?\s*(?:(?:Đáp án|Answer)\s*(?:đúng)?\s*(?:là\s*|:\s*)([A-D])\b\s*[.:|]?\s*([\s\S]*)|(?:Vậy\s*)?chọn\s*(?:đáp án\s*)?([A-D])\s*()\.?)$/i.exec(t)) && ((m[1] = m[1] || m[3]), true)) { if (!cur.v) cur.v = m[1] + (m[2] ? ' | ' + m[2] : ''); else if (cur.v[0] !== m[1] && /^[A-D]\b/.test(cur.v)) cur.x = m[1]; continue; }
      if (!/^[A-H]\b/.test(cur.v) && (m = /^(?:Đáp án|Answer)\s*(?:đúng)?\s*:\s*(\S[\s\S]*)$/i.exec(t))) { cur.v = m[1]; continue; }
      if (/^Đề\s*:/.test(t) || /^Cách làm\s*:/.test(t)) continue;
      cur.e.push(t.replace(/^(?:Giải thích|Lời giải|Explanation)\s*:\s*/i, '').replace(/\s+/g, ' '));
    }
    return L.filter(x => x.v || x.e.length);
  }
  const norm = s => plain(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/[^\p{L}\p{N}']+/gu, ' ').trim();
  /* gõ khác nhau vài chữ (neighbour, neighbor) thì coi như một */
  const near = (a, b) => { let i = 0, j = 0; const n = Math.max(a.length, b.length); while (i < a.length && a[i] === b[i]) i++; while (j < n - i && a[a.length - 1 - j] && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return (i + j) / n > 0.75; };
  const LET = /^([A-H])(?=$|[\s.,:;|)–—-])\s*[.,:;|)–—-]*\s*([\s\S]*)$/, letterOf = (q, v) => {
    const m = LET.exec(v), o = q.opts.map(norm); let k = -1, rest = '';
    if (o[0] === 'true') { const z = /^(t(?:rue)?|f(?:alse)?|ng|not given|đúng|sai)\b\s*[.,:;|)–—-]*\s*([\s\S]*)$/i.exec(v); if (z) return { k: /^[tđ]/i.test(z[1]) ? 0 : /^n/i.test(z[1]) ? 2 : 1, rest: z[2] }; }
    if (m && 'ABCDEFGH'.indexOf(m[1]) < q.opts.length) { k = 'ABCDEFGH'.indexOf(m[1]); rest = m[2]; } else k = o.indexOf(norm(v));
    return k < 0 ? null : { k, rest };
  };
  const runsOf = a => a.reduce((R, x) => { const r = R[R.length - 1]; if (!r || x.no <= r[r.length - 1].no || (x.h !== undefined && x.h !== r[0].h)) R.push([x]); else r.push(x); return R; }, []);
  const fits = (q, e) => q.opts.length ? (letterOf(q, e.v) ? 1 : e.v ? -1 : 0) : /^[A-DTF]$/.test(e.v) ? -0.5 : e.v ? 1 : 0;
  function give(q, e) {
    if (!e.v) { if (!q.exp) q.exp = e.e.join('\n'); return; }
    let more = '';
    if (q.opts.length) {
      const g = letterOf(q, e.v); if (!g) { if (!q.key) q.note = 'Key ghi "' + e.v.slice(0, 60) + '", không khớp lựa chọn nào'; return; }
      const L = 'ABCD'[g.k], r = norm(g.rest), o = q.opts.map(norm);
      if (!q.key) q.key = L; else if (q.key !== L && !q.clash) q.clash = L;
      if (r && r !== o[g.k]) { const other = o.indexOf(r); if (other >= 0) { if (!q.clash && 'ABCD'[other] !== q.key) q.clash = 'ABCD'[other]; q.off = 1; } else if (/^\s*[|.]/.test(e.v.slice(1)) && !e.e.length && g.rest.length > 60 || !/^\s*[|.]/.test(e.v.slice(1))) more = g.rest; else { q.off = 1; if (!q.note && r.length < 80 && !near(r, o[g.k]) && !o[g.k].includes(r) && !r.includes(o[g.k])) q.note = 'Key ghi ' + L + ' là "' + plain(g.rest).slice(0, 60) + '", trong đề ' + L + ' là chữ khác'; else q.off = 0; } }
      if (e.x && !q.clash && e.x !== q.key) q.clash = e.x;
    } else if (!q.ans) {
      const w = /^([A-J])\s*\([^()]{1,70}\)\s*(\S[\s\S]*)$/.exec(e.v); if (w) { e.v = w[1]; more = w[2]; } /* câu nối: "C (leftovers)  giải thích" */
      const m = /^(.{1,60}?)\s+[–—]\s+(.*[à-ỹđ].*)$/i.exec(e.v); if (m && FILL.test(plain(q.stem)) && m[1].split(' ').length < 6) { e.v = m[1]; more = m[2]; } /* "peaceful – sau more cần tính từ" */
      q.ans = e.v.replace(/\s+/g, ' ').replace(/\s*\([A-Z][A-Z\s'’-]*\)$/, '').replace(/^→\s*/, '').replace(/\*$/, ''); }
    if (!q.exp) q.exp = [more.replace(/\s+/g, ' ').trim(), ...e.e].filter(Boolean).join('\n');
  }
  function fill(parts, L, up) {
    const qs = parts.flatMap(P => P.qs);
    /* số chỉ trùng vài chỗ (gõ nhầm trong file) thì vẫn ghép theo số, đánh dấu phần có số trùng */
    const twice = new Set(qs.map(q => q.no).filter((n, i, a) => a.indexOf(n) !== i)); if (!up && twice.size && twice.size <= qs.length * 0.1) { up = true; parts.forEach(P => { if (P.qs.some(q => twice.has(q.no))) P.chk = true; }); }
    if (up) { const by = {}; L.forEach(e => (by[e.no] = by[e.no] || []).push(e)); qs.forEach(q => (by[q.no] || []).forEach(e => give(q, e))); return; }
    /* đánh số lại từng phần: ghép từng đoạn của key với từng phần của đề, giữ thứ tự, ưu tiên cùng đề mục */
    const A = [], R0 = [], top = u => u[u.length - 1];
    parts.filter(P => P.qs.length).forEach(P => { const id = P.heads.map(p => headId(p.t)).filter(Boolean); runsOf(P.qs).forEach(q => { const o = top(A); if (o && q[0].no > top(o.qs).no && q[0].no > 1) { o.qs.push(...q); o.P.push(P); o.id.push(...id); } else A.push({ qs: q.slice(), P: [P], id }); }); });
    runsOf(L).forEach(r => { const o = top(R0); if (o && r[0].no > top(o.r).no && r[0].no > 1) { o.r.push(...r); o.h.push(r[0].h); } else R0.push({ r: r.slice(), h: [r[0].h] }); });
    let R = R0;
    for (let turn = 0; turn < 2 && R.length; turn++) {
      const S = A.map(a => R.map(b => { const by = new Map(b.r.map(e => [e.no, e])); let s = 0; a.qs.forEach(q => { const e = by.get(q.no); s += e ? fits(q, e) : -0.6; }); s -= Math.max(0, b.r.length - a.qs.length) * 0.5; const same = b.h.some(h => h && a.id.includes(h)); return { s: s > a.qs.length * 0.3 ? s + (same ? 3 : b.h[0] && a.id.length ? -0.5 : 0) : 0, same }; }));
      const D = Array.from({ length: A.length + 1 }, () => new Array(R.length + 1).fill(0));
      for (let i = A.length - 1; i >= 0; i--) for (let j = R.length - 1; j >= 0; j--) D[i][j] = Math.max(D[i + 1][j], D[i][j + 1], S[i][j].s ? S[i][j].s + D[i + 1][j + 1] : 0);
      const used = new Set(); for (let i = 0, j = 0; i < A.length && j < R.length;) { if (S[i][j].s && D[i][j] === S[i][j].s + D[i + 1][j + 1]) { const by = new Map(R[j].r.map(e => [e.no, e])); A[i].qs.forEach(q => { const e = by.get(q.no); if (e) give(q, e); }); if (!turn && !S[i][j].same && R.length !== A.length) A[i].P.forEach(P => { P.chk = true; }); used.add(j); i++; j++; } else if (D[i][j] === D[i + 1][j]) i++; else j++; }
      R = R.filter((b, j) => !used.has(j) && b.r.filter(e => e.e.length).length > b.r.length / 2); if (!used.size) break;
    }
  }

  /* câu điền mà key ghi cả một câu lạ, hoặc ghi lại một câu hỏi khác: key bị lệch bài, bỏ chứ không đoán. Quá một phần ba câu trong phần như vậy thì bỏ cả phần */
  function sane(parts) {
    parts.forEach(P => {
      const F = P.qs.filter(q => !q.opts.length && q.ans && FILL.test(plain(q.stem))), bad = F.filter(q => {
        const v = plain(q.ans), w = norm(v).split(' ').filter(x => x.length > 2), t = plain(q.stem), s = new Set(norm(t).split(' ')); if (FILL.test(v) || /\([^()]{2,30}\/[^()]{2,30}\)/.test(v)) return true;
        return v.split(/\s+/).length > 5 && !/(?:_{3,}|\.{4,}|…{1,})\W*$/.test(t) && w.filter(x => s.has(x)).length < w.length * 0.3;
      }); if (!bad.length) return; const L = bad.length > 1 && bad.length > F.length / 3 ? F : bad; L.forEach(q => { q.ans = ''; q.exp = ''; q.note = ''; }); P.chk = true;
    });
  }

  /* TOEIC đánh số chuẩn 1–200 (Lesson, đề ETS): xếp theo Part 1 đến 7. Đề thi, bài tập TOEIC kiểu khác thì đọc như Global Success. */
  const TOPART = [[1, 6, 'Photographs'], [7, 31, 'Question–Response'], [32, 70, 'Conversations'], [71, 100, 'Talks'], [101, 130, 'Incomplete Sentences'], [131, 146, 'Text Completion'], [147, 200, 'Reading Comprehension']];
  function toExam(ps) {
    const Q = new Map(), text = []; let cur = null, box = null, said = null, wait = {}; const RE = /^\s*(\d{1,3})\s*[.)]\s*/;
    ps.forEach(p => {
      const t = p.t.trim(), m = RE.exec(p.t), n = m && +m[1], isQ = m && n >= 1 && n <= 200 && !Q.has(n); if (p.img && !isQ) put(cur || (box ? box.paras[box.paras.length - 1] || box : wait), p); if (!t) return;
      if (isQ) {
        const rest = p.t.slice(m[0].length); box = null;
        if (/^(?:Mark your answer[^A-D]*)?\s*A\s+B\s+C(?:\s+D)?\s*$/i.test(rest)) { cur = { n, stem: [], opts: /D\s*$/.test(rest) ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'C'], done: true }; put(put(cur, wait), p); wait = {}; Q.set(n, cur); return; }
        const all = [...p.t].every((c, i) => /\s/.test(c) || p.s[i].includes('b')); cur = { n, stem: [htmlOf(p, m[0].length, undefined, all)], opts: [] }; if (said) cur.lead = said; said = null; put(put(cur, wait), p); wait = {}; Q.set(n, cur); return;
      }
      const g = /^\W*Questions?\s+(\d{1,3})\s*[-–—]\s*(\d{1,3})\b/i.exec(t);
      if (g) { cur = null; box = +g[1] >= 131 ? { a: +g[1], b: +g[2], lead: htmlOf(p, 0, undefined, true), paras: [] } : null; if (box) text.push(box); return; }
      if (cur && !cur.done && /^\s*[A-D]\s*[.)]/.test(p.t)) { const re = /(?:^|\t|\s{2,})\s*([A-D])\s*[.)]\s*/g, at = []; let x; while ((x = re.exec(p.t))) if (x[1] === 'ABCD'[cur.opts.length + at.length]) at.push([x.index, x.index + x[0].length]); if (at.length) { const flat = [...p.t].every((c, i) => /\s/.test(c) || p.s[i].includes('b')); markOpts(cur, p, at); at.forEach((a, i) => cur.opts.push(htmlOf(p, a[1], at[i + 1] ? at[i + 1][0] : undefined, flat))); return; } }
      if (box) { box.paras.push({ h: htmlOf(p) }); return; }
      if (cur && !cur.done && !cur.opts.length && !p.tb && !SECT.test(t)) { cur.stem.push(htmlOf(p)); return; } cur = null;
    });
    const qs = [...Q.values()].filter(q => q.opts.length > 1).sort((a, b) => a.n - b.n), parts = [];
    qs.forEach(q => {
      const k = TOPART.findIndex(r => q.n <= r[1]), b = k > 4 && text.find(x => q.n >= x.a && q.n <= x.b), id = b || k; let P = parts[parts.length - 1];
      if (!P || P.id !== id) { P = { id, heads: [], lead: 'Part ' + (k + 1) + ': ' + TOPART[k][2] + (b ? '<br>' + b.lead : ''), title: '', kind: k < 4 ? 'Nghe' : k === 4 ? 'Ngữ pháp' : k === 5 ? 'Đọc điền từ' : 'Đọc hiểu', mode: b && b.paras.length ? (k === 5 ? 'cloze' : 'read') : 'list', paras: b ? b.paras : [], qs: [] }; if (b) put(P, b); parts.push(P); }
      P.qs.push({ n: q.n, no: q.n, stem: q.stem.filter(Boolean).join('<br>'), opts: q.opts, ...(q.mk ? { mk: q.mk } : {}), ...(q.img ? { img: q.img } : {}) });
    });
    return relabel(parts);
  }
  /* key TOEIC: "32  C" trong bảng, "101. câu" rồi "Đáp án: B. opening", hoặc "32. Đáp án: C To ask"; lời thoại trong bảng thì bỏ */
  function toKey(ps) {
    const K = {}; let cur = null; const put = (n, v) => { const k = K[n] = K[n] || { k: '', e: [] }; if (v && !k.k) k.k = v; return k; };
    ps.forEach(p => {
      const t = p.t.trim(); let m; if (!t) return; if (p.tb) { [...t.matchAll(/(?:^|\s)(\d{1,3})\s*[.:)]?\s+([A-D])(?=\s|$)/g)].forEach(x => { if (+x[1] <= 200 && t.length < 60) put(+x[1], x[2]); }); return; }
      if (/^\W*(?:Questions?|Part|Làm|Giải ·|[A-D]\. (?:Trên lớp|Về nhà))/i.test(t) && t.length < 90) { cur = null; return; }
      if ((m = /^(\d{1,3})\s*[.)]?\s*(?:(?:Đáp án|Answer)\s*:?\s*)?\(?([A-D])\)?(?=$|[\s.,:(–-])(?!\s*[a-z]+ )/i.exec(t)) && +m[1] <= 200 && /[A-D]/.test(m[2]) && (/đáp án|answer/i.test(t) || t.length < 8 || /^\d+\s*[.)]?\s*[A-D]\s*[.(–-]/.test(t))) { cur = put(+m[1], m[2]); return; }
      if ((m = /^(\d{1,3})\s*[.)]\s+\S/.exec(t)) && +m[1] <= 200) { cur = put(+m[1], ''); return; }
      if ((m = /^\W*(?:Đáp án|Answer)\s*:?\s*([A-D])\b/i.exec(t))) { if (cur) { if (!cur.k) cur.k = m[1]; } else ps.first = m[1]; return; }
      if (cur && cur.e.length < 14 && !(cur.k && /^[A-D]\.\s/.test(t) && !cur.say)) cur.e.push(t.replace(/^(?:Giải thích|Explanation)\s*:\s*/i, '')); else if (cur && cur.k) cur.e.push(t);
    });
    return K;
  }
  const toSize = K => Object.values(K).filter(k => k.k).length, toStd = (ps, P) => { const q = P.flatMap(x => x.qs); return q.length >= 5 && (q[0].n > 30 || q[q.length - 1].n > 100 || ps.some(p => /^\W*Part [1-7]\s*[·:–-]\s*(?:Photographs|Question|Conversations|Talks|Incomplete|Text Completion)/i.test(p.t))); };
  /* file theo Template, có dòng "Part 5: Incomplete Sentences": một Part vài câu cũng nhận, và chỉ đếm câu ở phần đề, không đếm phần đáp án */
  const PARTLINE = /^\W*Part [1-7]\s*[·:–-]\s*(?:Photographs|Question\W+Response|Conversations|Talks|Incomplete Sentences|Text Completion|Reading Comprehension)\W*$/i, named = ps => ps.some(p => !p.tb && PARTLINE.test(p.t)), least = ps => named(ps) ? 1 : 5;
  const asked0 = ps => { if (!named(ps)) return ps; const i = ps.findIndex((p, k) => k && !p.tb && p.t.trim().length < 90 && KEYTOP.test(p.t.trim()) && toSize(toKey(ps.slice(k)))); return i < 0 ? ps : ps.slice(0, i); };
  const only = (ps, P) => (toStd(ps, P) || named(ps) && P.some(x => x.qs.length)) && gsExam(asked0(ps)).reduce((n, x) => n + x.qs.length, 0) <= P.reduce((n, x) => n + x.qs.length, 0) * 1.2; /* file trộn bài tập từ vựng, ngữ pháp thì đừng bỏ sót phần đó */
  const TOEIC = {
    split(ps, name) {
      if (KEYFILE.test(String(name || '').normalize('NFC').replace(/\.(?:docx|pdf)$/i, ''))) return { de: null, key: toSize(toKey(ps)) >= 5 ? ps : split('gs', ps, name).key }; const few = least(ps);
      const P = toExam(ps); if (!only(ps, P)) return split('gs', ps, name);
      const n = P.reduce((k, x) => k + x.qs.length, 0); for (let i = 0; i < ps.length; i++) { const t = ps[i].t.trim(); if (t.length > 90 || !KEYTOP.test(t)) continue; const A = toExam(ps.slice(0, i)).reduce((k, x) => k + x.qs.length, 0); if (A >= n * 0.9 && toSize(toKey(ps.slice(i))) >= few) return { de: ps.slice(0, i), key: ps.slice(i) }; }
      return { de: ps, key: null };
    },
    parse(de, key) {
      const P = toExam(de); if (!only(de, P)) return parse('gs', de, key);
      const out = { v: 1, format: 'gs', parts: P, files: { de: '', key: '' }, notes: [] }, by = key && key.marked, K = key && !by ? toKey(key) : {}; if (key && !by && !toSize(K)) throw new Error('key_empty'); if (by) { const from = key[0] === de[0] ? P : toExam(key); useMarks(from, false); if (from !== P) carry(P, from); P.flatMap(x => x.qs).forEach(q => { if (q.key) K[q.n] = { k: q.key, e: [] }; }); } if (!toSize(K)) out.nokey = true;
      const byPart = named(de); out.parts = P.map(x => ({ label: x.label, kind: x.kind, ...(byPart ? { want: /^Part [1-7]/.exec(x.lead)[0] } : {}), lead: x.lead, title: '', mode: x.mode, paras: x.paras, ...(x.img ? { img: x.img } : {}), qs: x.qs.map(q => { const k = K[q.n] || { k: '', e: [] }, bad = k.k && 'ABCD'.indexOf(k.k) >= q.opts.length; return { n: q.n, stem: q.stem, opts: q.opts, key: bad ? '' : k.k, ans: '', exp: k.e.join('\n'), ev: '', clash: '', note: bad ? 'Key ghi ' + k.k + ', đề không có lựa chọn này' : '', ...(q.img ? { img: q.img } : {}) }; }) }));
      return out;
    }
  };
  const MORE = { to: TOEIC }; /* bộ đọc nằm ở file khác (exam-ielts.js): { split, parse, issues } */
  /* đề ghi lại lời dẫn dưới từng số câu ("Câu 31:" rồi "Choose a suitable word…"): đưa lời dẫn lên trước câu đầu nhóm, bỏ các lần lặp */
  function once(ps) {
    const bare = p => p && !p.tb && /^\s*(?:Câu|Question)\s*\d+\s*[.:]?\s*$/i.test(p.t), k = p => p.t.replace(/[\s\W]+/g, ' ').trim().toLowerCase(), seen = {}, ask = p => p && !p.tb && p.t.length > 25 && p.t.length < 260 && !/_{3}/.test(p.t) && /^\s*(?:choose|each of|which of the following best (?:restates|rewrites|paraphrases)|mark|find|read|select)\b/i.test(p.t);
    ps.forEach((p, i) => { if (bare(p) && ask(ps[i + 1])) seen[k(ps[i + 1])] = (seen[k(ps[i + 1])] || 0) + 1; }); if (!Object.values(seen).some(n => n > 2)) return ps;
    const out = []; let last = ''; for (let i = 0; i < ps.length; i++) { const nx = ps[i + 1]; if (bare(ps[i]) && ask(nx) && seen[k(nx)] > 2) { if (last !== k(nx)) out.push(nx); last = k(nx); out.push(ps[i]); i++; } else out.push(ps[i]); } return out;
  }
  const READERS = { tn: { exam: ps => tnExam(once(ps)), from: 1, total: 40 }, va: { exam: ps => vaExam(once(ps)), from: 31, total: 30 }, gs: { exam: ps => { const P = gsExam(ps); P.up = number(P); return relabel(P); } } };
  /* Một file có gì: { de, key }, mỗi phần là danh sách đoạn hoặc null. File chung: đề trước, đáp án sau câu cuối cùng. name: tên file, giúp nhận ra key. */
  /* key mở đầu bằng bảng số câu kèm chữ cái, dưới là lời giải chi tiết chép lại cả bốn lựa chọn (loigiaihay): trả { at, L }, at là chỗ hết bảng, L là đáp án trong bảng */
  const ONLY = /^(?:[A-D]|T|F|True|False)$/i, SOLO = /^(?:Câu\s*|Question\s*)?(\d{1,3})\s*[.:)]\s*([A-D]|T|F|True|False)\s*\.?$/i;
  function grid(ps) {
    let i = 1, miss = 0, at = 0; for (; i < ps.length && miss < 4; i++) { const t = ps[i].t.trim(); if (!t) continue; if (ps[i].tb ? t.length < 40 : t.split(/\t+|\s{3,}/).every(x => SOLO.test(x.trim()))) { at = i + 1; miss = 0; } else if (at) break; else miss++; }
    const L = at ? keyList(ps.slice(1, at)).filter(e => ONLY.test(e.v)) : []; return { at, L, n: new Set(L.map(e => e.no)).size };
  }
  /* lời giải chi tiết dưới bảng: "1. C", vài dòng giải thích, "Đáp án: C". Lời thoại bài nghe, bài dịch nằm giữa hai câu thì bỏ */
  function detail(ps) {
    const out = []; let cur = null; ps.forEach(p => {
      const t = p.t.trim(), m = !p.tb && SOLO.exec(t); if (m) { cur = { no: +m[1], v: m[2], e: [], h: '' }; out.push(cur); return; } if (!cur || !t) return;
      const d = /^(?:Đáp án|Answer)\s*(?:đúng)?\s*(?:là|:)\s*(\S+?)\.?$/i.exec(t); if (d) { if (/^[A-D]$/.test(d[1])) cur.x = d[1]; cur = null; return; }
      if (/^(?:Bài nghe|Bài hoàn chỉnh|Bài đọc hoàn chỉnh|Tapescripts?|Audio ?scripts?|Transcript)\W*$/i.test(t)) { cur = null; return; }
      if (/^Giải thích\s*:?$/i.test(t)) return; const z = /\s(?:Đáp án|Answer)\s*:\s*([A-D]|T|F|True|False)\.?$/i.exec(t); /* PDF: "Đáp án: B" dính cuối dòng giải thích */
      cur.e.push((z ? t.slice(0, z.index) : t).replace(/^Giải thích\s*:\s*/i, '').replace(/\s+/g, ' ')); if (z) { if (/^[A-D]$/.test(z[1])) cur.x = z[1]; cur = null; }
    }); return out;
  }
  const KEYHEAD = /^\W*(?:(?:phần|part)?\s*[IVX\d]*\W*)?(bảng đáp án|đáp án|hướng dẫn giải|lời giải|giải thích|answers?\b|answer key|key\b)/i;
  const KEYTOP = /(?:bảng đáp án|đáp án|answer keys?|^\W*keys?\b|hướng dẫn (?:giải|chấm)|lời giải)/i, KEYFILE = /(?:^|[\s_-])(?:key|answers?|đáp[ _]án|dap[ _]an)(?:[\s_.-]|$)/i;
  const asks = parts => parts.reduce((n, P) => n + P.qs.filter(q => q.opts.filter(o => plain(o)).length > 1).length, 0);
  const GVFILE = /(?:^|[^\p{L}\p{N}])(?:gv|giáo[ _]viên|giao[ _]vien|teacher(?:'?s)?)(?![\p{L}\p{N}])/iu, bare = n => String(n || '').normalize('NFC').replace(/\.(?:docx|pdf)$/i, '');
  /* file GV, hoặc file key là nguyên đề có tô đáp án: vừa là đề vừa là key; key.marked để parse biết đọc màu */
  function split(format, ps, name) {
    const r = split0(format, ps, name), R = READERS[format] || (format === 'to' ? { exam: x => { const P = toExam(x); return only(x, P) ? P : gsExam(x); } } : null), N = bare(name), gv = GVFILE.test(N); if (!R || !ps.length || !(gv || ps.some(p => p.m))) return r;
    let P; try { P = R.exam(r.de || ps); } catch (e) { return r; } if (asks(P) < 3 && !gv) return r;
    if (!marked(P)) { if (!gv) return r; const all = P.reduce((n, x) => n + x.qs.length, 0), n = useMarks(P, true); if (n < 3 || n < all * 0.1) return r; }
    const key = (r.de || ps).slice(); key.marked = true; key.gv = gv || KEYFILE.test(N); if (r.de && r.key) { r.key.alt = key; return r; } /* file có cả key chữ: key chữ trước, chỗ tô để bù khi ghép với đề riêng */ return { de: r.de || ps, key };
  }
  /* Bảo tự chỉ dòng mở đầu phần đáp án */
  function cutAt(ps, i) { const de = ps.slice(0, i), key = ps.slice(i), G = grid(key); if (G.n >= 5 && detail(key.slice(G.at)).length >= G.n * 0.5) key.grid = G.at; return { de, key }; }
  function split0(format, ps, name) {
    if (MORE[format]) return MORE[format].split(ps, name);
    if (format !== 'tn') {
      const N = String(name || '').normalize('NFC').replace(/\.(?:docx|pdf)$/i, ''), few = ps.some(p => tagOf(p)) ? 1 : 5, /* file theo Template ghi rõ dạng nên ít câu cũng nhận */ good = x => keyList(x).filter(e => e.v).length >= few, read = x => { try { return READERS[format].exam(x); } catch (e) { return []; } };
      if (KEYFILE.test(N)) return { de: null, key: good(ps) ? ps : null };
      const total = read(ps), n = total.reduce((k, P) => k + P.qs.length, 0);
      for (let i = 0; i < ps.length; i++) {
        const t = ps[i].t.trim(); if (t.length > 90 || !KEYTOP.test(t) || /có đáp án|kèm đáp án|không/i.test(t) || tagOf(ps[i])) continue; /* "Dạng bài: Trắc nghiệm 1 đáp án" không phải đầu phần đáp án */
        const a = ps.slice(0, i), b = ps.slice(i), A = read(a), na = A.reduce((k, P) => k + P.qs.length, 0); if (na < few) continue;
        const G = grid(b), more = G.n >= Math.max(5, na * 0.6) && detail(b.slice(G.at)); /* có bảng đáp án phủ gần hết đề và lời giải từng câu ở dưới; sau đó còn một bảng nữa là file nhiều đề, không cắt ở đây */
        if (more && more.length >= G.n * 0.5 && !b.some((p, k) => k > G.at && p.t.length < 90 && KEYTOP.test(p.t) && grid(b.slice(k)).n >= 5)) { b.grid = G.at; return { de: a, key: b }; }
        const nb = format === 'va' ? 0 : asks(read(b)); if (nb <= Math.max(2, asks(A) * 0.1) && good(b)) return { de: a, key: b };
      }
      const z = format === 'va' ? 0 : tail(ps); if (z && read(ps.slice(0, z)).reduce((k, P) => k + P.qs.length, 0) > 4) { const a = ps.slice(0, z), key = ps.slice(z); key.from = startOf(a, key); return { de: a, key: key.from < 0 ? null : key }; }
      const shown = asks(total), de = few < 5 && n > 0 || n >= 3 && (shown >= 3 || total.some(P => P.kind && P.qs.length >= 3));
      return { de: de ? ps : null, key: !de && good(ps) ? ps : null };
    }
    let n = 0, last = -1;
    ps.forEach((p, i) => { const m = QN.exec(p.t); if (m && +m[1] > n && +m[1] <= n + 3) { n = +m[1]; last = i; } });
    let cut = last < 0 ? 0 : ps.findIndex((p, i) => i > last && (END.test(p.t) || KEYHEAD.test(p.t) || /^\s*(Câu|Question)\s+\d+\s*([.:]|$)/.test(p.t) || readKey([p]).n));
    if (cut < 0) cut = ps.length;
    const de = ps.slice(0, cut), asked = READERS[format].exam(de).some(P => P.qs.some(q => q.opts.filter(o => plain(o)).length > 1)), key = asked ? ps.slice(cut) : ps;
    return { de: asked ? de : null, key: readKey(key).n >= 5 ? key : null };
  }
  function parse(format, de, key, skill) {
    const by = key && key.marked ? key : null; if (by) key = null; if (MORE[format]) return MORE[format].parse(de, by || key, skill);
    const de0 = de, own = by ? by.gv && by[0] === de[0] : key && (key.gv || (key.alt && key.alt.gv && key.alt[0] === de[0])), T = own ? tidy(de) : null, back = T && T.say.size && READERS[format].exam(T.ps); /* chỉ tách lời giải khi số câu không hụt đi */ if (back) de = T.ps;
    const parts = back || READERS[format].exam(de), read = () => { if (!by) { const alt = key && key.alt; useMarks(parts, !!key && (!!key.gv || !!alt && alt.gv && alt[0] === de0[0]), !!key); if (alt && alt[0] !== de0[0]) { const z = READERS[format].exam(alt); useMarks(z, alt.gv); carry(parts, z, true); } return; } if (by[0] === de0[0]) { if (!useMarks(parts, by.gv) && !(back && T.say.size)) throw new Error('key_empty'); return; } const from = READERS[format].exam(by); useMarks(from, by.gv); if (!carry(parts, from)) throw new Error('key_empty'); }, qs = parts.flatMap(P => P.qs), out = { v: 1, format, parts, files: { de: '', key: '' }, notes: [] };
    if (!qs.length) throw new Error('de_empty');
    if (!key) { if (format === 'va' && new Set(qs.map(q => q.no)).size < qs.length) throw new Error('many'); read(); if (qs.every(q => !q.key && !q.ans)) out.nokey = true; if (format === 'tn') qs.forEach(q => { q.exp = q.exp || ''; q.clash = q.clash || ''; }); } /* chưa có key: Bảo tick đáp án lúc soạn */
    else if (format === 'tn') {
      const K = readKey(key); if (!K.n) throw new Error('key_empty');
      qs.forEach(q => { const s = K.say[q.n], t = K.table[q.n]; q.key = (s && s.k) || t || ''; q.exp = (s && s.e) || ''; q.clash = s && t && s.k !== t ? t : ''; }); read();
      delete out.notes; return out;
    }
    if (key) {
      if (format === 'va' && new Set(qs.map(q => q.no)).size < qs.length) throw new Error('many');
      const L = key.grid ? [...keyList(key.slice(1, key.grid)), ...detail(key.slice(key.grid))] : keyList(key); if (!L.some(e => e.v)) throw new Error('key_empty');
      if (key.from === undefined && alien(de0, key)) out.notes.push('Key trong file là của bài khác, tick đáp án khi soạn');
      else if (key.from === undefined) fill(parts, L, format === 'va' || parts.up);
      else { let i = READERS[format].exam(de0.slice(0, key.from)).length; const Z = pairs(de0.slice(key.from), key).map(z => ({ ...z, n: READERS[format].exam(z.body).length })); if (i + Z.reduce((n, z) => n + z.n, 0) === parts.length) Z.forEach(z => { if (z.key.length) fill(parts.slice(i, i + z.n), keyList(z.key)); i += z.n; }); else out.notes.push('Key ở cuối file chưa ghép được với đề, tick đáp án khi soạn'); }
      if (format !== 'va') sane(parts); read(); const off = qs.filter(q => q.off).length; if (off > 4 && off > qs.length * 0.08) out.notes.push('Key và đề có vẻ lệch số câu (' + off + ' câu không khớp chữ), xem lại đáp án');
    }
    if (back) told(parts, T.say); if (own) sweep(parts);
    if (parts.skipped > 600) out.notes.push('Phần lý thuyết ở đầu file không đưa vào');
    out.parts = parts.map(P => ({ label: P.label, kind: P.kind, lead: P.lead, title: P.title, mode: P.mode, paras: P.paras, ...(P.at ? { at: P.at } : {}), ...(P.want ? { want: P.want } : {}), ...(P.chk ? { chk: true } : {}), ...(P.img ? { img: P.img } : {}),
      qs: P.qs.map(q => ({ n: q.n, ...(q.no !== q.n ? { no: q.no } : {}), stem: q.stem, opts: q.opts, key: q.key || '', ans: q.ans || '', exp: q.exp || '', ev: '', clash: !q.clash || q.clash === q.key ? '' : q.clash, note: q.clash ? '' : q.note || '', ...(q.img ? { img: q.img } : {}) })) }));
    return out;
  }

  /* ---- nối dòng bị ngắt giữa câu (Bảo yêu cầu 27/12/2026): chữ chép từ PDF mang theo chỗ xuống dòng của trang cũ. Dòng trước dài mà chưa hết câu, dòng sau viết tiếp thì nối.
     Giữ nguyên gạch đầu dòng, a. b. c., A:, dòng chỉ có chỗ trống, hai dòng trống, thơ và thư dòng ngắn ---- */
  const ITEM = /^\s*(?:[-–—•●▪■◦*→➔✓=+]|(?:[A-Za-z]|\d{1,3}|[ivx]{1,4})\s*[.):/]|\[|\((?!\d)|[_.…\s]*$|[\p{L}][\p{L}. ]{0,24}:)/u, DONE = /[.?!:;…][”"’')\]]*\s*$/;
  const wrap = (a, b, low) => a.length >= 45 && !ITEM.test(b) && !DONE.test(a) && a !== a.toUpperCase() && (/^\s*(?:\p{Ll}|\(\d+\)\s*_)/u.test(b) || !low);
  const glue = (a, b) => a.replace(/\s+$/, '') + (/\p{L}[-‐]\s*$/u.test(plain(a)) ? '' : ' ') + b.replace(/^\s+/, '');
  /* L: các dòng; low: chỉ nối khi dòng sau mở đầu bằng chữ thường hoặc chỗ trống (dòng sau viết hoa thì phải có chỗ khác trong đoạn đã bị ngắt mới nối, kẻo dính các dòng của thông báo). Đã có chỗ ngắt giữa câu thì dòng dài gần kín mà tình cờ hết câu cũng là ngắt dòng của trang cũ */
  function rejoin(L, low, full) {
    const T = L.map(plain), at = lo => T.map((t, i) => i + 1 < T.length && wrap(t, T[i + 1], lo)), W0 = at(true), W = low || !W0.some(Boolean) ? W0 : at(false), most = Math.max(0, ...T.filter((t, i) => W[i]).map(t => t.length)), out = [];
    L.forEach((x, i) => { const on = i && (W[i - 1] || full && most && T[i - 1].length >= most * 0.85 && !ITEM.test(T[i]) && DONE.test(T[i - 1])); if (on) out[out.length - 1] = glue(out[out.length - 1], x); else out.push(x); });
    return out;
  }
  const flow = (h, low) => /<br/i.test(h || '') ? rejoin(h.split(/<br\s*\/?>/i), low, !low).join('<br>') : h;
  /* chữ dính sau chỗ trống "(1) ______serious", "18 th century", hai khoảng trắng liền nhau */
  const neat = h => h.replace(/(\(\d+\) _{6})(?=\p{L}{2})/gu, '$1 ').replace(/\b(\d*(?:1 st|2 nd|3 rd|\d th))\b(?= (?:century|centuries|birthday|anniversary|floor|grade|place)\b)/g, x => x.replace(' ', '')).replace(/(\S) {2,}(?=\S)/g, '$1 ');
  function polish(doc) {
    if (doc.format === 'ly') return doc;
    const run = o => { const out = []; o.paras.forEach(p => {
      if (p.tb) { out.push(p); return; } p.h = neat(flow(p.h)); const o1 = out[out.length - 1];
      /* mỗi dòng gõ thành một đoạn riêng */
      if (o1 && !o1.tb && !o1.src && !p.src && !o1.img && !p.img && wrap(plain(o1.h).slice(-400), plain(p.h), true)) o1.h = glue(o1.h, p.h); else out.push(p);
    }); o.paras = out; };
    (doc.texts || []).forEach(run); doc.parts.forEach(P => { if (P.paras) run(P); P.qs.forEach(q => { q.stem = flow(q.stem, true); }); }); return doc;
  }

  /* ---- dẫn chứng ghi trong key hoặc dưới câu hỏi: "Dẫn chứng: câu chép từ bài đọc". Tìm đúng câu đó trong bài đọc rồi tô (mark data-q), như lúc bôi đen bằng tay. "..." ở giữa là bỏ bớt chữ. Không thấy trong bài thì để nguyên ở giải thích, issues() nhắc.
     Không có dòng Dẫn chứng thì câu tiếng Anh từ 4 chữ trở lên nằm trong ngoặc kép, sau "Thông tin:" mà có đúng một chỗ trong bài cũng nhận ---- */
  const CITE = /(?:^|[\n.;,–—(-]|\s)\s*(?:dẫn chứng|evidence)\s*:\s*([^\n]+)/i, INFO = /(?:^|\n|\s)thông tin\s*:\s*([^\n]+)/i, SPLIT = /\s*(?:\.{3,}|…|\[[.…]+\])\s*/;
  function cite(doc) {
    if (doc.format === 'ly') return doc; const char = /[\p{L}\p{N}]/u, low = s => s.normalize('NFC').toLowerCase();
    /* chữ của đoạn, bỏ thẻ, dấu câu, khoảng trắng; at[i] là chỗ của chữ đó trong html */
    const read = h => { let t = ''; const at = []; for (const m of h.matchAll(/<[^>]*>|&(?:[a-z]+|#\d+);|[\s\S]/gi)) if (m[0].length === 1 && char.test(m[0])) { t += low(m[0])[0]; at.push(m.index); } return { t, at }; }, bare = s => [...low(s)].filter(c => char.test(c)).join('');
    const find = (R, s, once) => {
      const B = s.split(SPLIT).map(bare).filter(Boolean); if (!B.length || B.join('').length < 6) return null; let hit = null, n = 0;
      R.forEach((r, i) => { for (let a = r.t.indexOf(B[0]); a >= 0; a = r.t.indexOf(B[0], a + 1)) { let z = a + B[0].length; for (const b of B.slice(1)) { const k = r.t.indexOf(b, z); z = k < 0 ? -1 : k + b.length; if (z < 0) break; } if (z < 0) continue; n++; hit = hit || [i, a, z]; if (once && n > 1) return; } }); return once && n > 1 ? null : hit;
    };
    /* bọc từng mẩu chữ giữa các thẻ, không cắt ngang thẻ có sẵn */
    const wrapIn = (h, a, z, n) => { let o = '', i = 0; for (const m of h.matchAll(/<[^>]*>|[^<]+/g)) { const s = m.index, e = s + m[0].length, x = Math.max(a, s), y = Math.min(z, e); if (m[0][0] === '<' || x >= y || !h.slice(x, y).trim()) o += m[0]; else o += h.slice(s, x) + '<mark data-q="' + n + '">' + h.slice(x, y) + '</mark>' + h.slice(y, e); i = e; } return o + h.slice(i); };
    doc.parts.forEach(P => {
      const T = doc.texts && doc.texts.length ? doc.texts[P.t] : P; if (!T || !(T.paras || []).length) return;
      P.qs.forEach(q => {
        if (q.ev || !q.exp) return; const m = CITE.exec(q.exp), i = !m && INFO.exec(q.exp), quoted = s => [...s.matchAll(/[“"]([^”"]{12,})[”"]/g)].map(x => x[1]), en = s => s.split(/\s*(?:=>|→|➔|⇒|\(\s*(?:=|dịch|tạm dịch)|\((?=[^()]*[ăâđêôơưạ-ỹ]))/i)[0];
        const L = m ? [m[1], ...quoted(m[1]), en(m[1])] : [...(i ? [...quoted(i[1]), en(i[1])] : []), ...quoted(q.exp)].filter(s => s.trim().split(/\s+/).length > 3), R = T.paras.map(p => p.tb ? { t: '', at: [] } : read(p.h)); let hit = null;
        for (const s of L) if ((hit = find(R, s, !m))) break; if (!hit) return;
        const p = T.paras[hit[0]], r = R[hit[0]], a = r.at[hit[1]]; let z = r.at[hit[2] - 1] + 1; const more = /^[.?!]/.exec(p.h.slice(z)); if (more) z++; p.h = wrapIn(p.h, a, z, q.n); q.ev = plain([...p.h.matchAll(new RegExp('<mark data-q="' + q.n + '">([\\s\\S]*?)</mark>', 'g'))].map(x => x[1]).join('')).replace(/\s+/g, ' ').trim();
        if (m) q.exp = (q.exp.slice(0, m.index) + (/^[.;,–—-]/.test(m[0]) ? m[0][0].replace(/[;,–—-]/, '') : '') + q.exp.slice(m.index + m[0].length)).trim();
      });
    }); return doc;
  }
  /* dòng Dạng bài chỉ dùng cho đề đọc kiểu gs; chương trình khác thì bỏ dòng đó ra khỏi đề */
  function parse1(format, de, key, skill) {
    const tags = de.some(p => tagOf(p)), cut = L => tags && Array.isArray(L) && format !== 'gs' && !L.marked ? Object.assign(L.filter(p => !tagOf(p)), Object.fromEntries(Object.entries(L).filter(([k]) => !/^\d+$/.test(k)))) : L; /* giữ thuộc tính gắn thêm của key, không chép lại từng dòng */
    const doc = cite(seal(polish(parse(format, tags && format !== 'gs' ? de.filter(p => !tagOf(p)) : de, cut(key) || key, skill)))), O = root.GBExamOps; if (O && O.tagged) O.tagged(doc); else doc.parts.forEach(P => { delete P.want; }); return doc;
  }

  /* ---- đoán chương trình, loại, chỗ trong kho từ tên file và mấy dòng đầu ---- */
  function guess(name, ps) {
    const N = String(name || '').normalize('NFC').replace(/\.(?:docx|pdf)$/i, '').replace(/_/g, ' '), H = (ps || []).slice(0, 25).map(p => p.t).join('\n').slice(0, 1500).normalize('NFC'), g = {}; let m;
    const prog = s => /\bIELTS\b/i.test(s) ? 'IE' : /\bTOEIC\b/i.test(s) ? 'TO' : /V-?\s?ACT\b|ĐGNL|đánh giá năng lực/i.test(s) ? 'DGNL' : /TN\s*THPT|THPT\s*(?:QG|quốc gia)|tốt nghiệp/i.test(s) ? 'TN'
      : (m = /(?:\bGS|\bAC|Global Success|Tiếng Anh|English|Anh văn|\bAnh|\bTA|\bK|lớp|grade|\bG)\s*0?(1[0-2]|[6-9])(?!\d)/i.exec(s)) ? 'GS' + m[1] : '';
    g.program = prog(N) || (/\btest\s*\d+\W+(?:reading|listening|writing|speaking)\b/i.test(N) && !/TOEIC/i.test(H) ? 'IE' : '') || prog(H); const dc = s => /đề cương|de cuong|revision|review/i.test(s), kind = s => dc(s) ? 'Bài tập' : /đề thi|đề kiểm tra|kiểm tra|đề (?:số )?\d|\btest\b|form hcm|cuối (?:học )?k[ìỳ]|giữa (?:học )?k[ìỳ]|\bCK\s?\d|đề ôn/i.test(s) ? 'Đề thi' : /bài tập|exercise|bai tap|chuyên đề/i.test(s) ? 'Bài tập' : '';
    g.type = /^(TN|DGNL)$/.test(g.program) ? (/đề cương/i.test(N) ? 'Bài tập' : 'Đề thi') : kind(N) || kind(H) || (g.program ? 'Bài tập' : '');
    const place = s => { const term = /(?:cuối|giữa)?\s*(?:học )?(?:k[ìỳ]|HK|CK|GK|term)\s*(?:0?(\d)|(II|I)\b)/i.exec(s), two = term && (term[1] === '2' || (term[2] || '').toUpperCase() === 'II'); if (/cuối (?:học )?k[ìỳ]|\bHK\s*\d|\bCK\s?\d|học k[ìỳ]|first-term/i.test(s)) return 'Review Cuối kì ' + (two ? 2 : 1); if (/giữa (?:học )?k[ìỳ]|\bGK\s?\d/i.test(s)) return 'Review Giữa kì ' + (two ? 2 : 1); const u = [...new Set([...s.matchAll(/\bUnit\s*0?(\d+)/gi)].map(x => +x[1]))]; return u.length === 1 && !/Unit\s*\d+\s*[-–]\s*(?:Unit\s*)?\d/i.test(s) ? 'Unit ' + String(u[0]).padStart(2, '0') : ''; };
    g.group = place(N) || place(H); g.inName = prog(N); g.inHead = prog(H); g.nameAt = place(N); g.sort = kind(N) || kind(H) || 'Bài tập'; g.rev = dc(N) || (!kind(N) && dc(H)); /* rev: đề cương ôn tập, xếp vào Bài tập (Bảo yêu cầu 28/12/2026) */ m = g.program === 'IE' && /IELTS\s*0?(\d{1,2})(?!\d)/i.exec(N) || /(?:VACT|V-ACT|THPT|đề(?: số)?|tuần|bộ|test)\s*0?(\d{1,3})(?!\d)/i.exec(N) || / - 0?(\d{1,2})(?:$|\s-)/.exec(N) || /\s0?(\d{1,2})$/.exec(N.replace(/k[ìỳ]\s*0?\d$/i, '')); g.no = m ? +m[1] : 0;
    return g;
  }
  /* câu mở: giáo viên chấm, đáp án không bắt buộc (dịch, viết đoạn: text; thu âm: voice). dict: nghe chép, máy chấm theo script (exam-open.js) */
  const openOf = P => P.form === 'Nghe và thu âm' ? 'voice' : P.form === 'Nghe chép chính tả' ? 'dict' : /^Dịch /.test(P.form || '') || P.kind === 'Viết đoạn' ? 'text' : '', free = P => /^(?:text|voice)$/.test(openOf(P)), said = (P, q) => (openOf(P) === 'voice' ? plain(q.stem || '').replace(/<br>/g, ' ') : openOf(P) === 'dict' ? (q.ans || '').split(/\s+\/\s+/)[0] : '').replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim();
  function issues(doc) {
    if (MORE[doc.format]) return MORE[doc.format].issues(doc);
    const L = [], all = doc.parts.flatMap(P => P.qs.map(q => q.n)), R = READERS[doc.format] || {}, total = R.total, from = R.from || 1;
    const made = !!doc.nokey && !(doc.files && doc.files.de); /* đề tự soạn thì số câu tùy ý, chỉ file đọc vào mới phải đủ câu */ if (total && !made ? all.length !== total || all.some((n, i) => n !== i + from) : false) L.push({ part: 0, field: 'count', block: true, text: 'Đề có ' + all.length + ' câu, phải đủ ' + total + ' câu liền số' });
    (doc.notes || []).forEach(t => L.push({ part: 0, field: 'count', block: false, text: t }));
    doc.parts.forEach((P, part) => {
      const add = (n, field, block, text) => L.push(n ? { part, n, field, block, text } : { part, field, block, text });
      if (doc.format === 'gs') {
        if (!P.kind) add(0, 'kind', true, 'Chưa rõ dạng bài, chọn dạng'); if (P.chk) add(0, 'chk', false, 'Key không ghi rõ phần này, xem lại đáp án');
        const s = P.qs.map(q => q.no || q.n), gap = s.filter((n, i) => i && n > s[i - 1] + 1); if (gap.length) L.push({ part, at: P.qs[s.indexOf(gap[0])].n, field: 'gap', block: false, text: 'Số câu trong file bị nhảy trước câu ' + gap.slice(0, 4).join(', ') });
      } else if (P.mode !== 'order' && P.mode !== 'list' && !plain(P.title)) add(0, 'title', false, 'Bài đọc chưa có tiêu đề');
      if (P.img) add(0, 'img', false, 'Có hình trong Word không lấy được, thêm tay');
      P.qs.forEach(q => {
        const text = !q.opts.length;
        const op = openOf(P); if (/^(?:voice|dict)$/.test(op) && !P.au && said(P, q).length > 600) add(q.n, 'key', true, 'Câu máy đọc dài quá 600 chữ, tách ra'); if (op === 'voice' && !P.au && !said(P, q)) add(q.n, 'key', true, 'Chưa có câu hỏi để máy đọc'); if (/^Dịch /.test(P.form || '') && !plain(q.stem)) add(q.n, 'key', true, 'Chưa có đoạn cần dịch');
        if (text ? !q.ans && !free(P) : !q.key) add(q.n, 'key', true, q.note || (op === 'dict' ? 'Chưa có script' : 'Chưa có đáp án')); else if (P.any && q.key.length < 3) add(q.n, 'key', true, 'Chọn ít nhất hai đáp án đúng'); else if (q.note) add(q.n, 'note', true, q.note);
        if (q.clash) add(q.n, 'clash', true, 'Key ghi hai đáp án: ' + q.key + ' và ' + q.clash);
        if (q.img) add(q.n, 'img', false, 'Có hình trong Word không lấy được, thêm tay');
        if (q.opts.some(o => !plain(o))) add(q.n, 'opts', true, 'Thiếu nội dung lựa chọn');
        const e = q.exp.trim();
        if (!q.ev && CITE.test(e) && (doc.texts && doc.texts[P.t] || P).paras.length) add(q.n, 'exp', false, 'Không thấy câu dẫn chứng trong bài đọc');
        if (doc.format === 'gs' || doc.nokey) return; /* đề cương ít khi có giải thích từng câu */
        if (!e) add(q.n, 'exp', false, 'Chưa có giải thích'); else if (/^Đoạn \d+\.?$/.test(e) && !q.ev) add(q.n, 'exp', false, 'Giải thích chỉ ghi "' + e.replace(/\.$/, '') + '"');
      });
    });
    return L;
  }
  root.GBExamImport = { kit: { tail, pairs, startOf, norm, htmlOf, plain, esc, put, HEAD, SECT, KEYTOP, FILL, asksFor, asked: ps => asks(gsExam(ps)) }, add: (f, r) => { MORE[f] = r; }, FORMATS, fmtOf: p => FORMATS[p] || 'gs', KINDS, readDocx, split, cutAt, GVFILE, KEYFILE, tagOf, cite, parse: parse1, rejoin, flow, seal, holders, issues, openOf, free, said, guess, relabel, cleanHtml, plain };
})(typeof window === 'undefined' ? globalThis : window);
