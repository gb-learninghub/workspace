/* Đọc đề PDF có chữ thật thành danh sách đoạn giống X.readDocx của exam-import.js: { t, s, c, m, tb, img }. Chỉ tải pdf.js khi có file PDF.
   Ghép chữ thành dòng, dòng bị xuống hàng thì nối lại, khoảng trống rộng thành tab (để tách A, B, C, D), bỏ đầu trang, chân trang.
   Nền tô, màu chữ, gạch chân lấy từ lệnh vẽ của trang nên file GV dạng PDF vẫn nhận được đáp án. Hình thì chụp lại đúng chỗ đó trên trang.
   Lỗi: pdf_scan (chỉ là hình chụp), pdf_pass (có mật khẩu), pdf_long (quá dài), not_pdf.
   Thử: node tools/check-exam-editor.mjs --loat */
(function (root) {
  'use strict';
  const PDF = 'vendor/pdf.min.mjs?v=1', WORKER = 'vendor/pdf.worker.min.mjs?v=1', MAXPAGE = 80; let lib = null;
  const load = () => lib || (lib = import(new URL(PDF, document.baseURI).href).then(P => { P.GlobalWorkerOptions.workerSrc = new URL(WORKER, document.baseURI).href; return P; }).catch(e => { lib = null; throw e; }));
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const boxOf = (m, x0, y0, x1, y1) => { const X = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]); return { x0: Math.min(...X.map(p => p[0])), x1: Math.max(...X.map(p => p[0])), y0: Math.min(...X.map(p => p[1])), y1: Math.max(...X.map(p => p[1])) }; };
  const hex = a => [...a].slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  /* lệnh vẽ → ô tô nền, nét gạch, hình, màu từng chữ */
  function paint(P, L) {
    const O = P.OPS, fills = [], pics = [], ink = []; let m = [1, 0, 0, 1, 0, 0], col = '000000', line = '000000', path = []; const st = [];
    L.fnArray.forEach((f, i) => {
      const a = L.argsArray[i];
      if (f === O.save) st.push([m, col, line]); else if (f === O.restore) { if (st.length) [m, col, line] = st.pop(); }
      else if (f === O.transform) m = mul(m, a); else if (f === O.paintFormXObjectBegin) { st.push([m, col, line]); if (a[0]) m = mul(m, a[0]); } else if (f === O.paintFormXObjectEnd) { if (st.length) [m, col, line] = st.pop(); }
      else if (f === O.setFillRGBColor) col = typeof a[0] === 'string' ? a[0].replace('#', '') : hex(a.length === 1 ? a[0] : a); else if (f === O.setStrokeRGBColor) line = typeof a[0] === 'string' ? a[0].replace('#', '') : hex(a.length === 1 ? a[0] : a);
      else if (f === O.constructPath) { let k = 0, x = 0, y = 0, own = null; const c = a[1], out = []; const pt = (u, v) => { if (!own) out.push(own = [u, v, u, v]); own[0] = Math.min(own[0], u); own[1] = Math.min(own[1], v); own[2] = Math.max(own[2], u); own[3] = Math.max(own[3], v); }; a[0].forEach(o => { if (o === O.rectangle) { out.push([Math.min(c[k], c[k] + c[k + 2]), Math.min(c[k + 1], c[k + 1] + c[k + 3]), Math.max(c[k], c[k] + c[k + 2]), Math.max(c[k + 1], c[k + 1] + c[k + 3])]); own = null; k += 4; } else if (o === O.moveTo) { x = c[k]; y = c[k + 1]; own = null; pt(x, y); k += 2; } else if (o === O.lineTo) { pt(c[k], c[k + 1]); k += 2; } else if (o === O.curveTo) { pt(c[k + 4], c[k + 5]); k += 6; } else if (o === O.curveTo2 || o === O.curveTo3) { pt(c[k + 2], c[k + 3]); k += 4; } }); path = out.map(b => boxOf(m, ...b)); }
      else if (f === O.fill || f === O.eoFill || f === O.fillStroke || f === O.eoFillStroke) { path.forEach(b => fills.push({ ...b, col })); path = []; }
      else if (f === O.stroke || f === O.closeStroke) { path.forEach(b => fills.push({ ...b, col: line, st: 1 })); path = []; } else if (f === O.endPath) path = [];
      else if (f === O.showText) (a[0] || []).forEach(g => { if (g && typeof g === 'object' && g.unicode) for (const ch of g.unicode) if (/\S/.test(ch)) ink.push(col); });
      else if (f === O.paintImageXObject || f === O.paintInlineImageXObject || f === O.paintJpegXObject) pics.push(boxOf(m, 0, 0, 1, 1));
    });
    return { fills, pics, ink };
  }
  const BLACKISH = c => { const v = [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)); return Math.max(...v) < 60 || (Math.max(...v) - Math.min(...v) < 12 && Math.max(...v) < 140); }, PALE = c => [0, 2, 4].every(i => parseInt(c.slice(i, i + 2), 16) > 246);
  /* chỗ vừa thấy chữ mở đầu câu, lựa chọn, đề mục: không nối vào dòng trên */
  const FRESH = /^\s*(?:(?:Question|Câu|Q)\s*\d+|\(?\d{1,3}\s*[.):]\s|\d{1,3}\s*[.)]\S|[A-Ha-h]\s*[.)]\s*\S|[ivxIVX]+\s*[.)]\s|[•●▪■◦–\-*✓→➔=]\s*\S|(?:part|section|exercise|ex|task|unit|passage|phần|bài|đề|questions?)\s*(?:\d|[IVX]+\b)|(?:mark|read|choose|listen|complete|rewrite|write|circle|fill|match|answer key|key|đáp án|hướng dẫn|giải thích|dịch|tạm dịch|adapted|\(adapted|source)\b)/i;

  async function pageOf(P, page, shots) {
    const L = await page.getOperatorList(), T = await page.getTextContent(), { fills, pics, ink } = paint(P, L), [vx, vy, W, H] = page.view, items = []; let seen = 0;
    const fonts = {}, face = n => fonts[n] || (fonts[n] = (() => { let f = null; try { f = page.commonObjs.get(n); } catch (e) { f = null; } const s = String(f && f.name || ''); return (/bold|black|heavy|semibold|,b|-bd/i.test(s) || f && f.bold ? 'b' : '') + (/ital|obli/i.test(s) || f && f.italic ? 'i' : ''); })());
    const total = T.items.reduce((n, i) => n + (i.str || '').replace(/\s/g, '').length, 0), inked = total === ink.length;
    T.items.forEach(i => { if (!i.str) return; const [a, b, , , x, y] = i.transform, sz = Math.hypot(i.transform[2], i.transform[3]) || i.height || 10, solid = i.str.replace(/\s/g, '').length, at = seen; seen += solid; if (!i.str.trim() || Math.abs(b) > Math.abs(a) * 0.2) { return; } items.push({ x, y, w: i.width, sz, str: i.str.normalize('NFC'), raw: i.str, f: face(i.fontName), at }); });
    const snap = async () => { const v = page.getViewport({ scale: 2 }), cv = document.createElement('canvas'); cv.width = v.width; cv.height = v.height; await page.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise; return [v, cv]; };
    return lay(items, { fills, pics, ink, inked, total }, [vx, vy, W, H], shots, snap);
  }
  /* chữ rời kèm vị trí → dòng, cột, chỗ gạch chân; bản nhận chữ từ hình (exam-ocr.js) cũng xếp dòng ở đây */
  function lay(items, { fills, pics, ink, inked, total }, [vx, , W, H], shots, snap) {
    /* dòng: cùng đường chân chữ */
    const lines = []; [...items].sort((p, q) => q.y - p.y || p.x - q.x).forEach(i => { const l = lines.find(z => Math.abs(z.y - i.y) < Math.min(z.sz, i.sz) * 0.35 || (i.sz < z.sz * 0.8 && i.y > z.y && i.y - z.y < z.sz * 0.6)); if (l) { l.it.push(i); l.sz = Math.max(l.sz, i.sz); } else lines.push({ y: i.y, sz: i.sz, it: [i] }); });
    const marks = fills.filter(f => !f.st && f.y1 - f.y0 > 5 && f.y1 - f.y0 < 40 && !PALE(f.col) && !BLACKISH(f.col)), under = fills.filter(f => f.y1 - f.y0 < 1.8 && f.x1 - f.x0 > 2);
    const build = l => {
      l.it.sort((p, q) => p.x - q.x); let t = '', end = null; const s = [], m = []; let any = 0; const tx = [l.it[0].x];
      l.it.forEach(i => {
        if (end != null) { const g = i.x - end; const sp = g > Math.max(9, i.sz * (/^\s*(?:[A-Ha-h]|\d{1,3})\s*[.):]/.test(i.str) ? 1.1 : 2.2)) ? '\t' : g > i.sz * 0.13 && !/\s$/.test(t) && !/^\s/.test(i.str) ? ' ' : ''; if (sp) { t = sp === '\t' ? t.replace(/ +$/, '') : t; s.length = m.length = t.length; t += sp; if (sp === '\t') tx.push(i.x); s.push(''); m.push(['', '']); } }
        const n = i.str.length; let k = i.at;
        for (let j = 0; j < n; j++) {
          const x = i.x + i.w * (j + 0.5) / n, h = marks.find(f => x > f.x0 && x < f.x1 && i.y + i.sz * 0.3 > f.y0 && i.y + i.sz * 0.3 < f.y1), u = /\S/.test(i.str[j]) && under.some(f => x > f.x0 - 0.5 && x < f.x1 + 0.5 && f.y0 < i.y + 0.5 && f.y0 > i.y - i.sz * 0.35), c = inked && i.str.length === i.raw.length ? ink[Math.min(k, ink.length - 1)] : ''; if (/\S/.test(i.str[j])) k++;
          t += i.str[j]; s.push(i.f + (u ? 'u' : '')); const cc = c && !BLACKISH(c) ? c : ''; m.push([h ? h.col : '', cc]); if (h || cc) any = 1;
        }
        end = i.x + i.w;
      });
      return { tx, t, s, ...(any ? { m } : {}), y: l.y, sz: l.sz, x0: l.it[0].x, x1: end };
    };
    /* hai cột báo: có khe trống giữa trang mà hầu như không dòng nào vắt qua */
    const cross = (x) => items.filter(i => i.x < x - 4 && i.x + i.w > x + 4).length; let cols = null; if (lines.length > 14) for (let x = W * 0.42; x < W * 0.58; x += 4) { const a = items.filter(i => i.x + i.w <= x + 4), b = items.filter(i => i.x >= x - 4), hy = z => new Set(z.map(i => Math.round(i.y / 4))).size; if (cross(vx + x) <= 1 && hy(a) > 14 && hy(b) > 14) { const lone = lines.filter(l => l.it.every(i => i.x >= vx + x - 4) || l.it.every(i => i.x + i.w <= vx + x + 4)).length, wide = z => z.reduce((n, i) => n + i.w, 0) / hy(z); if ((lone > lines.length * 0.25 || lines.length > 30) && wide(a) > W * 0.2 && wide(b) > W * 0.2) { cols = vx + x; break; } } }
    let out; if (cols) { const side = k => lines.map(l => ({ ...l, it: l.it.filter(i => (i.x + i.w / 2 < cols) === !k) })).filter(l => l.it.length); out = [...side(0).map(build).map(l => ({ ...l, side: 0 })), ...side(1).map(build).map(l => ({ ...l, side: 1 }))]; } else out = lines.sort((a, b) => b.y - a.y).map(build);
    /* hình: đủ lớn, không phải nền cả trang */
    const big = pics.filter(b => b.x1 - b.x0 > 36 && b.y1 - b.y0 > 24 && (b.x1 - b.x0) * (b.y1 - b.y0) < W * H * 0.7).filter((b, i, A) => A.findIndex(z => Math.abs(z.x0 - b.x0) < 2 && Math.abs(z.y0 - b.y0) < 2 && Math.abs(z.x1 - b.x1) < 2) === i);
    if (big.length && big.length < 25) shots.push(async () => { const [v, cv] = await snap(); for (const b of big) { const [a, c] = v.convertToViewportPoint(b.x0, b.y1), [d, e] = v.convertToViewportPoint(b.x1, b.y0), w = Math.round(Math.abs(d - a)), h = Math.round(Math.abs(e - c)), o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').drawImage(cv, Math.min(a, d), Math.min(c, e), w, h, 0, 0, w, h); const z = await new Promise(ok => o.toBlob(ok, 'image/png')); b.p.img = [{ b: new Uint8Array(await z.arrayBuffer()), type: 'image/png', w: Math.round((b.x1 - b.x0) * 96 / 72) }]; } });
    big.forEach(b => { b.p = { t: '', s: [], y: b.y1, sz: 0, x0: b.x0, x1: b.x1, pic: 1, side: cols ? +((b.x0 + b.x1) / 2 > cols) : undefined }; const k = out.findIndex(l => (l.side === undefined || l.side === b.p.side) && l.y < b.y1 - 4 && !l.pic || l.side > b.p.side); out.splice(k < 0 ? out.length : k, 0, b.p); });
    return { L: out, W, H, n: total, full: pics.some(b => (b.x1 - b.x0) * (b.y1 - b.y0) >= W * H * 0.7) };
  }

  /* dòng → đoạn */
  function join(pages) {
    const norm = t => t.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().toLowerCase(), seen = {}, edge = p => p.L.filter(l => !l.pic && l.t.trim()).filter((l, i, A) => i < 2 || i > A.length - 3).filter(l => (l.y > p.H * 0.9 || l.y < p.H * 0.085) && !/^\s*(?:(?:Question|Câu)\s*\d+|\d{1,3}\s*[.)]|[A-Ha-h]\s*[.)]\s)/i.test(l.t)); /* câu hỏi, lựa chọn nằm sát mép trang thì giữ */
    pages.forEach(p => new Set(edge(p).map(l => norm(l.t))).forEach(k => { seen[k] = (seen[k] || 0) + 1; }));
    const out = []; let tab = 0;
    pages.forEach(p => { const bad = new Set(edge(p).filter(l => (pages.length > 1 && seen[norm(l.t)] >= Math.max(2, pages.length * 0.5)) || /^\W*(?:(?:trang|page)\s*)?\d{0,3}(?:\s*[/|]\s*\d+)?\W*$/i.test(l.t))); p.L = p.L.filter(l => !bad.has(l)); });
    pages.forEach((p, pi) => {
      const L = p.L, text = L.filter(l => !l.pic), right = s => { const v = text.filter(l => l.side === s).map(l => l.x1).sort((a, b) => a - b); return v[Math.floor(v.length * 0.93)] || 0; }, R = { undefined: right(undefined), 0: right(0), 1: right(1) }, left = s => Math.min(...text.filter(l => l.side === s).map(l => l.x0)), X = { undefined: left(undefined), 0: left(0), 1: left(1) }; let prev = null;
      const gaps = text.map((l, i) => i && l.side === text[i - 1].side ? (text[i - 1].y - l.y) / l.sz : 0).filter(g => g > 0.8 && g < 3).sort((a, b) => a - b), gap = gaps[Math.floor(gaps.length * 0.4)] || 1.4;
      L.forEach((l, i) => {
        if (l.pic) { out.push(l); prev = null; return; }
        const wide = R[l.side] - X[l.side], mid = (l.x0 + l.x1) / 2, c = wide > 0 && l.x0 > X[l.side] + wide * 0.08 && Math.abs(mid - (X[l.side] + R[l.side]) / 2) < wide * 0.03 && l.x1 < R[l.side] - wide * 0.06 && !/\t/.test(l.t), o = out[out.length - 1];
        /* bảng key: một hàng số câu, hàng dưới là đáp án (có khi rơi sang trang sau) */
        if (l.done) return; const nx = L[i + 1] || (pages[pi + 1] || { L: [] }).L[0], cells = z => z && !z.pic ? z.t.split('\t').map(x => x.trim()).filter(Boolean) : [], a = cells(l), b = cells(nx), put = G => { tab++; G.forEach((r, y) => r.forEach((x, k) => out.push({ t: x, s: Array(x.length).fill(''), c: false, tb: [tab, y, k] }))); prev = null; };
        const nums = a.length === b.length + 1 && !/^(?:Câu\s*)?\d{1,3}\.?$/i.test(a[0]) ? a.slice(1) : a; if (nums.length > 3 && nums.length === b.length && nums.every(x => /^(?:Câu\s*)?\d{1,3}\.?$/i.test(x)) && nums.every((x, k) => !k || parseInt(x.replace(/\D/g, ''), 10) === parseInt(nums[k - 1].replace(/\D/g, ''), 10) + 1) && b.every(x => x.length < 30 && !/_{2}|\.{3}|…/.test(x)) && !b.every(x => /^\d{1,3}\.?$/.test(x))) { if (nums !== a) out.push({ t: a[0], s: Array(a[0].length).fill(''), c: false }); nx.done = 1; put([nums, b]); return; }
        /* đáp án xếp nhiều cột: 1. … 6. … 11. …, hàng dưới 2. … 7. … 12. …; ô nào xuống dòng thì nối về đúng cột */
        const no = z => z.map(x => +(/^(\d{1,3})\s*[.)]\s*\S/.exec(x) || [])[1]), A = no(a); if (a.length > 1 && A.every((v, k) => v && (!k || v > A[k - 1] + 1)) && !/_{3}|\.{4}|…/.test(l.t)) {
          const G = [a.slice()], used = []; let q = i + 1; for (; q < L.length; q++) { const z = L[q]; if (z.pic || !z.t.trim()) break; const c = cells(z), N = no(c); if (/_{3}|\.{4}|…/.test(z.t)) break; if (N[0] === A[0] + G.length && N.every((v, k) => v === A[k] + G.length)) { G.push(c); used.push(z); continue; } if (N.some(v => v) || FRESH.test(z.t) || (L[q - 1].y - z.y) / z.sz > gap * 1.3 || c.length !== z.tx.length) break; const at = z.tx.map(x => l.tx.findIndex(v => Math.abs(v - x) < 30)); if (at.some(k => k < 0)) break; c.forEach((x, k) => { G[G.length - 1][at[k]] += ' ' + x; }); used.push(z); }
          if (G.length > 1) { used.forEach(z => { z.done = 1; }); put(G); return; }
        }
        const near = prev && prev.side === l.side && (prev.y - l.y) / l.sz < gap * 1.45 && prev.y > l.y || prev && prev.last; /* last: dòng cuối trang trước */
        const flow = prev && near && !prev.c && !FRESH.test(l.t) && !(/^\s*\d{1,3}\s*[.)]\s*$/.test(l.t) && nx && !nx.pic && /^\s*A\s*[.)]/.test(nx.t)) /* số câu đứng một mình, A. ở dòng dưới */ && Math.abs(prev.sz - l.sz) < 1.2 && prev.x1 > R[prev.side] - Math.max(wide * 0.13, (l.t.split(/\s/)[0].length + 1) * l.sz * 0.5) && !/\t/.test(l.t.trim().slice(0, 40)) && l.x0 < X[l.side] + wide * 0.3;
        if (flow && o && !o.tb) { const sp = /[-–]$/.test(o.t) && /[a-z]-$/.test(o.t) || /\s$/.test(o.t) ? '' : ' '; if ((o.m || l.m)) o.m = [...(o.m || o.s.map(() => ['', ''])), ...(sp ? [['', '']] : []), ...(l.m || l.s.map(() => ['', '']))]; o.t += sp + l.t; o.s.push(...(sp ? [o.s[o.s.length - 1] === l.s[0] ? l.s[0] : ''] : []), ...l.s); }
        else out.push({ t: l.t, s: l.s, c, ...(l.m ? { m: l.m } : {}) });
        prev = { ...l, c };
      });
    });
    return out;
  }

  async function open(buf) { const P = await load(), task = P.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, verbosity: 0, fontExtraProperties: true }); try { return { P, task, d: await task.promise }; } catch (e) { throw new Error(e && e.name === 'PasswordException' ? 'pdf_pass' : 'not_pdf'); } }
  const paras = pages => join(pages).filter(p => p.t.trim() || p.img);
  async function read(buf) {
    const { P, task, d } = await open(buf);
    try {
      if (d.numPages > MAXPAGE) throw new Error('pdf_long'); const pages = [], shots = [];
      for (let i = 1; i <= d.numPages; i++) pages.push(await pageOf(P, await d.getPage(i), shots));
      const n = pages.reduce((k, p) => k + p.n, 0); if (n < 8 || n < 40 * d.numPages && pages.some(p => p.full)) throw new Error('pdf_scan');
      const out = join(pages); for (const f of shots) await f(); return out.filter(p => p.t.trim() || p.img).map(p => ({ t: p.t, s: p.s, c: !!p.c, ...(p.m ? { m: p.m } : {}), ...(p.tb ? { tb: p.tb } : {}), ...(p.img ? { img: p.img } : {}) }));
    } finally { task.destroy(); }
  }
  const SAY = { pdf_scan: ' là PDF scan (chỉ có hình), trang không đọc được chữ. Thả file Word hoặc PDF có chữ.', pdf_pass: ' có mật khẩu, mở khóa rồi thả lại.', pdf_long: ' dài hơn ' + MAXPAGE + ' trang, tách nhỏ rồi thả lại.', not_pdf: ' không phải file PDF đọc được.' };
  root.GBExamPdf = { read, SAY, open, lay, paras };
})(typeof window !== 'undefined' ? window : globalThis);
