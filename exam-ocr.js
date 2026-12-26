/* Nhận chữ từ PDF scan và ảnh chụp đề, chạy ngay trên máy (Tesseract trong vendor/ocr/, tải khi dùng lần đầu), không gửi file đi đâu.
   GBExamOcr.read(file hoặc [ảnh], { step(chữ), off() }) → danh sách đoạn như X.readDocx, kèm .doubt: các chữ máy đọc không chắc [{ w, a, b, pic }]
   (chữ, chữ đứng trước, chữ đứng sau, hình cắt quanh chữ). Xếp dòng, cột dùng lại GBExamPdf.lay, paras.
   Lỗi: ocr_off (đã bấm Hủy), ocr_none (không thấy chữ), ocr_net (không tải được bộ nhận chữ), ocr_img (ảnh không mở được).
   Thử: node tools/check-exam-editor.mjs --scan */
(function (root) {
  'use strict';
  const DIR = 'vendor/ocr/', SURE = 82, at = f => new URL(DIR + f, document.baseURI).href; let lib = null;
  const load = () => lib || (lib = new Promise((ok, no) => { const s = document.createElement('script'); s.src = at('tesseract.min.js'); s.onload = () => ok(root.Tesseract); s.onerror = () => { lib = null; no(new Error('ocr_net')); }; document.head.append(s); }));
  async function worker() {
    const T = await load(); try { const w = await T.createWorker(['eng', 'vie'], 1, { workerPath: at('worker.min.js'), corePath: at('tesseract-core-simd-lstm.wasm.js'), langPath: at('').replace(/\/$/, ''), gzip: true, errorHandler: () => {} }); await w.setParameters({ tessedit_pageseg_mode: '3', user_defined_dpi: '250' }); return w; } catch (e) { throw new Error('ocr_net'); }
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
  /* chép sang nền trắng, làm phẳng chỗ sáng tối của ảnh chụp, trả luôn bảng điểm đen */
  function flat(c) {
    const W = c.width, H = c.height, g = c.getContext('2d', { willReadFrequently: true }), I = g.getImageData(0, 0, W, H), D = I.data, B = Math.max(24, Math.round(W / 50)), nx = Math.ceil(W / B), ny = Math.ceil(H / B), lum = new Uint8Array(W * H), top = new Float32Array(nx * ny);
    for (let i = 0, k = 0; i < D.length; i += 4, k++) lum[k] = (D[i] * 77 + D[i + 1] * 151 + D[i + 2] * 28) >> 8;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const h = new Uint32Array(256); let n = 0; for (let v = y * B; v < Math.min(H, (y + 1) * B); v += 2) for (let u = x * B; u < Math.min(W, (x + 1) * B); u += 2) { h[lum[v * W + u]]++; n++; } let k = 255, s = 0; while (k > 0 && (s += h[k]) < n * 0.25) k--; top[y * nx + x] = k; }
    /* ô toàn chữ đậm hay hình thì mượn nền của ô bên cạnh */
    const bg = top.map((v, i) => { const x = i % nx, y = (i / nx) | 0; let m = v; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const u = x + a, w = y + b; if (u >= 0 && w >= 0 && u < nx && w < ny) m = Math.max(m, top[w * nx + u]); } return Math.max(60, m); });
    const ink = new Uint8Array(W * H);
    for (let y = 0, k = 0; y < H; y++) { const fy = Math.min(ny - 1.001, Math.max(0, y / B - 0.5)), y0 = fy | 0, ty = fy - y0, y1 = Math.min(ny - 1, y0 + 1); for (let x = 0; x < W; x++, k++) { const fx = Math.min(nx - 1.001, Math.max(0, x / B - 0.5)), x0 = Math.max(0, fx | 0), tx = fx - x0, x1 = Math.min(nx - 1, x0 + 1), b = (bg[y0 * nx + x0] * (1 - tx) + bg[y0 * nx + x1] * tx) * (1 - ty) + (bg[y1 * nx + x0] * (1 - tx) + bg[y1 * nx + x1] * tx) * ty, v = Math.min(255, lum[k] / b * 255); D[k * 4] = D[k * 4 + 1] = D[k * 4 + 2] = v; D[k * 4 + 3] = 255; if (v < 150) ink[k] = 1; } }
    g.putImageData(I, 0, 0); return ink;
  }
  /* trang nghiêng bao nhiêu độ: thử từng góc, góc nào các hàng chữ tách nhau rõ nhất thì lấy */
  function tilt(ink, W, H) {
    const st = Math.max(1, Math.round(W / 700)), P = []; for (let y = Math.round(H * 0.05); y < H * 0.95; y += st) for (let x = Math.round(W * 0.06); x < W * 0.94; x += st) if (ink[y * W + x]) P.push(x / st, y / st); if (P.length < 400) return 0;
    const score = d => { const t = Math.tan(d * Math.PI / 180), R = new Float32Array(Math.ceil(H / st) + 400); for (let i = 0; i < P.length; i += 2) R[Math.round(P[i + 1] - P[i] * t) + 200]++; let s = 0; for (let i = 1; i < R.length; i++) s += (R[i] - R[i - 1]) ** 2; return s; };
    let b = 0, m = score(0) * 1.02; for (let d = -8; d <= 8; d += 0.5) { const s = score(d); if (s > m) { m = s; b = d; } } const c = b; for (let d = c - 0.4; d <= c + 0.41; d += 0.1) { const s = score(d); if (s > m) { m = s; b = d; } } return b;
  }
  const turn = (c, deg) => { const r = deg * Math.PI / 180, q = Math.abs(deg) === 90, o = q ? canvas(c.height, c.width) : canvas(c.width, c.height), g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.translate(o.width / 2, o.height / 2); g.rotate(r); g.drawImage(c, -c.width / 2, -c.height / 2); return o; };

  /* nét ngang mảnh quanh chân dòng chữ: gạch chân (câu ngữ âm, tìm lỗi sai) và chỗ trống ______ */
  function rules(ink, W, H, l) {
    const h = l.h, out = [], x0 = Math.max(0, Math.round(l.x0 - h * 8)), x1 = Math.min(W - 1, Math.round(l.x1 + h * 14)), base = x => l.y + (x - l.x0) * l.k, dark = (x, y) => ink[y * W + x];
    const lo = Math.round(Math.min(base(x0), base(x1)) + h * 0.03), hi = Math.min(H - 2, Math.round(Math.max(base(x0), base(x1)) + h * 0.36));
    for (let y = lo; y <= hi; y++) for (let x = x0; x <= x1; x++) {
      if (!dark(x, y)) continue; let e = x, gap = 0; for (let z = x; z <= x1 && gap < 3; z++) if (dark(z, y) || dark(z, y + 1)) { e = z; gap = 0; } else gap++;
      if (e - x >= h * 0.34) { const o = out.find(r => Math.min(r.x1, e) - Math.max(r.x0, x) > 0 && y - r.y1 < 3); if (o) { o.x0 = Math.min(o.x0, x); o.x1 = Math.max(o.x1, e); o.y1 = y; } else out.push({ x0: x, x1: e, y0: y, y1: y }); } x = e;
    }
    const bar = x => { let n = 0; for (let y = Math.round(base(x) - h); y < base(x) + h * 0.5; y++) if (y >= 0 && y < H && (dark(x, y) || dark(Math.max(0, x - 2), y) || dark(Math.min(W - 1, x + 2), y))) n++; return n > h * 1.3; };
    return out.filter(r => r.y1 - r.y0 <= Math.max(4, h * 0.14) && r.x0 > x0 + 1 && r.x1 < x1 - 1 && !bar(r.x0) && !bar(r.x1));
  }

  const box = L => ({ x0: Math.min(...L.map(s => s.bbox.x0)), x1: Math.max(...L.map(s => s.bbox.x1)), y0: Math.min(...L.map(s => s.bbox.y0)), y1: Math.max(...L.map(s => s.bbox.y1)) });
  /* máy hay đọc dính hai chữ (thefollowing): khe giữa hai ký tự rộng gần bằng khoảng trắng của dòng thì tách ra */
  function part(V, h) {
    const mid = a => a.length ? a.sort((x, y) => x - y)[a.length >> 1] : 0, near = mid(V.flatMap(x => x.symbols.slice(1).map((s, i) => s.bbox.x0 - x.symbols[i].bbox.x1))), wide = mid(V.slice(1).map((x, i) => x.bbox.x0 - V[i].bbox.x1).filter(g => g > 0 && g < h * 0.8)) || h * 0.24, cut = Math.max(near + (wide - near) * 0.55, h * 0.1);
    return V.flatMap(x => { const S = x.symbols; if (S.length < 3 || S.map(s => s.text).join('') !== x.text) return [x]; const out = [[S[0]]]; for (let i = 1; i < S.length; i++) { const g = S[i].bbox.x0 - S[i - 1].bbox.x1; if (g > cut && /[\p{L}.,;:!?)”"]/u.test(S[i - 1].text) && /[\p{L}(“"_]/u.test(S[i].text)) out.push([]); out[out.length - 1].push(S[i]); } return out.length < 2 ? [x] : out.map(p => ({ text: p.map(s => s.text).join(''), confidence: x.confidence, symbols: p, bbox: box(p) })); });
  }
  /* chữ máy hay nhầm mà nhìn chữ bên cạnh là biết: 1V. → IV., [11] → [II], m → in, 1 usually → I usually. Sửa rồi vẫn tô cam */
  const SAYS = /^(?:am|was|have|had|do|don.t|did|can|can.t|could|will|would|should|must|usually|often|always|never|sometimes|really|also|just|think|thought|like|liked|want|wanted|need|hope|love|know|knew|go|went|see|saw|feel|felt|get|got|agree|believe|wish|prefer|live|study|work|play|met|bought|enjoy|find|don|m|ve|ll|d)$/i;
  const FIX = { '1s': 'is', '1t': 'it', '1f': 'if', '1n': 'in', '1ts': 'its', ls: 'is', lt: 'it', lf: 'if', ln: 'in', lts: 'its' }, FIRST = { ls: 'Is', lt: 'It', lf: 'If', ln: 'In', '1s': 'Is', '1t': 'It', '1f': 'If', '1n': 'In' };
  /* nhìn là biết chữ này lạ: lẫn số với chữ, hai chữ nhỏ dính nhau, viết hoa giữa chữ, bốn phụ âm lạ liền nhau */
  const TINY = 'of|the|to|in|at|is|it|and|for|my|by|if|be|we|he|she|they|this|that|with|was|you|on|or', ODD = [/\p{L}\d|\d(?!(?:st|nd|rd|th|s|am|pm|m|km|cm|kg|g|h|D|C|K|x|min)\b)\p{L}/u, new RegExp('^(?:' + TINY + ')(?:the|this|that|they|you|your|my|his|her|our|their|following|first|second|people|many|have|has|had|can|will|a)$', 'i'), new RegExp('^\\p{L}{3,}(?:ofthe|tothe|inthe|the)$', 'iu'), /\p{Ll}\p{Lu}(?!\p{L}*(?:$|\s))|[ƒ¬£§¥©®¢]/u, /[bcdfghjklmnpqrstvwxz]{6}/i], FINE = /^(?:the[a-z]?|today|together|inthe|itself|another|breathe|clothe|bathe|lathe|loathe|soothe|tithe|scythe|sheathe|wreathe|seethe|forthe|ithe)$/i;
  /* ofproducts, correctform: cả hai nửa đều có riêng ở chỗ khác trong trang; of, the thì tách luôn, còn lại chỉ tô cam */
  const STUCK = /^(?:of|the|to|in|at|is|it|and|for|from|with|by|if|be|we|he|you|or|on|as)$/, REAL = /^(?:into|onto|upon|within|without|inside|outside|before|become|became|because|below|beside|besides|between|beyond|behind|belong|forget|forgive|inform|island|income|indeed|instead|invent|intend|today|tonight|toward|towards|together|tomorrow|therefore|thereby|themselves|theme|there|these|then|offline|office|offer|often|order|orange|organ|format|forward|forever|foreign|formal|format|withdraw|another|anybody|anyone|anything|anyway|everyone|everything|everybody|someone|something|somebody|sometimes|somewhere|nothing|nobody|weekend|homework|housework|however|whenever|wherever|whatever|classroom|classmate|workplace|website|online|notebook|teamwork|network|download|itself|himself|herself|myself|yourself|yourselves|ourselves|football|basketball|birthday|breakfast|bedroom|bathroom|newspaper|understand|background|worldwide|nowadays|lifestyle|lifelong|passport|grandmother|grandfather|grandparents|teenager|airport|headache|sunflower|rainforest|landscape|wildlife|earthquake|firework|fireworks|downtown|healthcare|childcare|footprint|households?|mankind|maybe|already|although|always|almost|also|altogether|asleep|aside)$/;
  function stuck(t, voc) { const w = t.toLowerCase().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''); if (w.length < 5 || REAL.test(w) || !/^[a-z]+$/.test(w)) return 0; for (let i = w.length - 2; i > 1; i--) { const a = w.slice(0, i), b = w.slice(i), A = STUCK.test(a), B = STUCK.test(b); if (A && b.length > 2 && voc.has(b) || B && a.length > 3 && voc.has(a) && b.length > 1 && !/(?:er|ed|s)$/.test(b) || !A && !B && a.length > 3 && b.length > 3 && w.length > 9 && !/^(?:over|under|some|every|self|after|back|home|house|class|work|down|water|time|foot|hand|hard|head|life|land|news|night|play|road|school|short|snow|super|table|tooth|wide|wood)$/.test(a) && voc.has(a) && voc.has(b)) return /^(?:of|the)$/.test(a) && b.length > 3 ? i : -1; } return 0; }
  const odd = t => { const w = t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); return !FINE.test(w) && ODD.some(r => r.test(w)); };
  const CAU = /^[CG][aâăáàầậ]u$/, amend = (t, i, V) => {
    const af = V[i + 1] ? V[i + 1].text : ''; if (CAU.test(t) && /^(?:\d|[lI|][.:)]*$)/.test(af)) return 'Câu'; if (/^[lI|][.:)]*$/.test(t) && i && CAU.test(V[i - 1].text)) return '1' + t.slice(1);
    const core = /^([“"'(‘]*)(\w+)([^\w]*)$/.exec(t); if (core && FIX[core[2]]) { const pv = V[i - 1] ? V[i - 1].text : '', st = !i || /[.?!:]["”’')]*$|^[A-D][.)]$/.test(pv); return core[1] + (st ? FIRST[core[2]] || FIX[core[2]] : FIX[core[2]]) + core[3]; }
    const nx = V[i + 1] ? V[i + 1].text : ''; if (!i && (/^HI[.)]$/.test(t) || /^[1lI|VX]{2,4}[.)]$/.test(t) && /[VXI]/.test(t) && /[1l|]/.test(t))) return t.replace('HI', 'III').replace(/[1l|]/g, 'I');
    if (/^\[[1lI|]{1,3}V?\][.,]?$/.test(t)) return t.replace(/[1l|]/g, 'I').replace(/\I/g, 'I'); if (t === 'm' && !/^\d/.test(V[i - 1] ? V[i - 1].text : '')) return 'in'; if (/^[1l|T]$/.test(t) && SAYS.test(nx) || /^[l|]$/.test(t) && /^[a-z]{2}/.test(nx)) return 'I';
    return /^[1l|](?=['’](?:m|ve|ll|d)$)/.test(t) ? 'I' + t.slice(1) : t;
  };

  /* một trang hình → { L, W, H } như trang PDF, kèm chữ không chắc */
  async function page(w, c, voc) {
    let ink = flat(c); const d = tilt(ink, c.width, c.height); if (Math.abs(d) > 0.15) { c = turn(c, -d); ink = flat(c); }
    const go = async z => { const { data } = await w.recognize(z, {}, { blocks: true, text: false }); return (data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines)); };
    const mean = L => { const v = L.flatMap(l => l.words).filter(x => /\w{2}/.test(x.text)); return v.length < 5 ? 0 : v.reduce((n, x) => n + x.confidence, 0) / v.length; };
    let R = await go(c); if (mean(R) < 55) for (const q of [90, -90]) { const z = turn(c, q), r = await go(z); if (mean(r) > Math.max(60, mean(R) + 15)) { R = r; c = z; ink = flat(c); break; } }
    R.forEach(l => l.words.forEach(x => { if (x.confidence > 80) { const t = x.text.toLowerCase().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''); if (/^[a-z]{3,}$/.test(t) && !/^(?:of|the)[a-z]{5}/.test(t)) voc.add(t); } }));
    const W = c.width, H = c.height, k = 595 / W, items = [], fills = [], doubt = []; let at = 0;
    R.forEach(l => {
      let V = l.words.filter(x => x.text.trim() && !(x.confidence < 30 && !/[\p{L}\p{N}]{2}/u.test(x.text)) && !/^[¦\[\]{}~`'‘’"“”«»°*]+$/.test(x.text) && !(x.text === '|' && x.confidence < 60)); if (!V.length) return;
      const b = l.baseline, h0 = (l.rowAttributes && l.rowAttributes.rowHeight) || l.bbox.y1 - l.bbox.y0, h = Math.min(h0, (l.bbox.y1 - l.bbox.y0) * 1.3), L = { x0: l.bbox.x0, x1: l.bbox.x1, k: b && b.x1 > b.x0 ? (b.y1 - b.y0) / (b.x1 - b.x0) : 0, h, y: b ? b.y0 : l.bbox.y1 };
      V = part(V, h); V = V.map((x, i) => { const t = amend(x.text, i, V); return t === x.text ? x : { ...x, text: t, confidence: t === 'Câu' ? x.confidence : Math.min(x.confidence, SURE - 1) }; });
      V = V.flatMap(x => { const n = stuck(x.text, voc); if (!n) return [x]; const y = { ...x, confidence: Math.min(x.confidence, SURE - 1) }, S = x.symbols, m = n + (/^[^\p{L}]*/u.exec(x.text)[0].length); if (n < 0 || !S || S.length !== [...x.text].length) return [y]; return [S.slice(0, m), S.slice(m)].map(p => ({ text: p.map(s => s.text).join(''), confidence: y.confidence, symbols: p, bbox: box(p) })); }); const sym = V.flatMap(x => x.symbols || []), rs = rules(ink, W, H, L), holes = [];
      rs.forEach(r => {
        const over = sym.filter(s => /[\p{L}\p{N}]/u.test(s.text) && Math.min(s.bbox.x1, r.x1) - Math.max(s.bbox.x0, r.x0) > (s.bbox.x1 - s.bbox.x0) * 0.5), cover = over.reduce((n, s) => n + s.bbox.x1 - s.bbox.x0, 0);
        if (over.length && cover > (r.x1 - r.x0) * 0.55 && r.x0 > over[0].bbox.x0 - h * 0.3 && r.x1 < over[over.length - 1].bbox.x1 + h * 0.3) fills.push({ x0: r.x0 * k, x1: r.x1 * k, y0: (H - r.y1) * k - 0.4, y1: (H - r.y0) * k + 0.2, col: '000000', ln: L });
        else if (r.x1 - r.x0 > h * 1.3 && cover < (r.x1 - r.x0) * 0.25) holes.push(r);
      });
      V = V.filter(x => !holes.some(r => Math.min(x.bbox.x1, r.x1) - Math.max(x.bbox.x0, r.x0) > (x.bbox.x1 - x.bbox.x0) * 0.6 && !/[\p{L}\p{N}]{2}/u.test(x.text)));
      const y = (H - L.y) * k, sz = h * k * 0.86, put = (x0, x1, str) => { items.push({ x: x0 * k, y, w: (x1 - x0) * k, sz, str, raw: str, f: '', at }); at += str.length; };
      holes.forEach(r => put(r.x0, r.x1, '______'));
      V.forEach((x, i) => { const t = x.text.normalize('NFC'); put(x.bbox.x0, x.bbox.x1, t); const cf = Math.min(x.confidence, ...(t.length > 2 && x.symbols || []).filter(s => /[\p{L}\p{N}]/u.test(s.text)).map(s => s.confidence + 12)); if ((cf < SURE || odd(t)) && /[\p{L}\p{N}]/u.test(t) && !/https?:|www\.|\.com/i.test(t)) { const z = x.bbox, m = h * 1.2, a = Math.max(0, z.x0 - h * 7), e = Math.min(W, z.x1 + h * 7), u = Math.max(0, z.y0 - m), v = Math.min(H, z.y1 + m), o = canvas(e - a, v - u), g = o.getContext('2d'); g.drawImage(c, a, u, e - a, v - u, 0, 0, o.width, o.height); g.strokeStyle = '#E08A1E'; g.lineWidth = 3; g.strokeRect(z.x0 - a - 4, z.y0 - u - 4, z.x1 - z.x0 + 8, z.y1 - z.y0 + 8); doubt.push({ w: t, a: V.slice(Math.max(0, i - 2), i).map(z => z.text).join(' ').normalize('NFC'), b: V.slice(i + 1, i + 3).map(z => z.text).join(' ').normalize('NFC'), c: Math.round(cf), pic: o.toDataURL('image/jpeg', 0.7) }); } });
      fills.filter(f => f.ln === L).forEach(f => { f.y1 = Math.min(f.y1, y + 0.4); f.y0 = Math.min(f.y1 - 0.5, Math.max(f.y0, y - sz * 0.34)); delete f.ln; });
    });
    const lay = root.GBExamPdf.lay(items, { fills, pics: [], ink: [], inked: false, total: at }, [0, 0, 595, H * k], []); return { ...lay, doubt, cells: items.map(i => [i.str, i.x / 595 * 1000, (lay.H - i.y - i.sz) / lay.H * 1000, i.w / 595 * 1000, i.sz / lay.H * 1000]) };
  }

  /* jobs: hàm trả canvas của từng trang; chạy hai, ba trang một lúc cho nhanh */
  async function all(jobs, o) {
    const voc = new Set(), out = [], n = Math.max(1, Math.min(3, jobs.length, Math.floor((navigator.hardwareConcurrency || 4) / 2))), W = []; let i = 0, done = 0; const off = () => o.off && o.off(), say = t => { if (o.step) o.step(t); };
    say('Đang mở bộ nhận chữ'); try {
      await Promise.all(Array.from({ length: n }, async () => { const w = await worker(); W.push(w); say('Đang nhận chữ trang ' + (done + 1) + '/' + jobs.length); while (i < jobs.length) { if (off()) throw new Error('ocr_off'); const k = i++; out[k] = await page(w, await jobs[k](), voc); done++; if (done < jobs.length) say('Đang nhận chữ trang ' + (done + 1) + '/' + jobs.length); } }));
    } finally { W.forEach(w => w.terminate()); }
    if (off()) throw new Error('ocr_off'); if (out.reduce((s, p) => s + p.n, 0) < 20) throw new Error('ocr_none'); return out;
  }
  const ofPdf = (d, list) => list.map(n => async () => { const p = await d.getPage(n), v1 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: Math.min(4, 2150 / Math.min(v1.width, v1.height * 1.0)) }), c = canvas(v.width, v.height); await p.render({ canvasContext: c.getContext('2d', { willReadFrequently: true }), viewport: v }).promise; p.cleanup(); return c; });
  const ofPics = files => files.map(f => async () => { let b; try { b = await createImageBitmap(f); } catch (e) { throw new Error('ocr_img'); } const z = Math.max(0.2, Math.min(3, 2150 / Math.min(b.width, b.height * 1.2))), c = canvas(b.width * z, b.height * z), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); b.close(); return c; });
  /* PDF dài thì hỏi đọc trang nào; trả danh sách trang, bấm Hủy là ocr_off */
  const MOST = 40;
  const range = (t, n) => { const L = new Set(); for (const p of t.split(/[,;\s]+/).filter(Boolean)) { const m = /^(\d{1,4})(?:[-–](\d{1,4}))?$/.exec(p); if (!m) return null; const a = +m[1], b = +(m[2] || a); if (a < 1 || b < a || b > n) return null; for (let i = a; i <= b; i++) L.add(i); } return [...L].sort((a, b) => a - b); };
  function askPages(name, n, tip) {
    return new Promise((ok, no) => {
      const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, d = mk('div', 'dlg'), w = mk('div', 'card'), p = mk('p', 'sd-none', name + ' là bản scan, ' + n + ' trang. ' + (tip || 'Mỗi lần đọc tối đa ' + MOST + ' trang.')), l = mk('label', 'sd-fc'), i = mk('input'), er = mk('p', 'sd-err'), a = mk('div', 'acts'), x = mk('button', 'btn-soft', 'Hủy'), y = mk('button', 'btn-primary', 'Đọc'); x.type = y.type = 'button'; d.id = 'sd-pages'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Đọc trang nào'); er.setAttribute('role', 'alert');
      i.value = '1-' + Math.min(n, tip ? 12 : MOST); i.placeholder = '1-10, 15'; i.setAttribute('inputmode', 'text'); l.append(mk('b', '', 'Trang:'), i); a.append(x, y); w.append(mk('h2', '', 'Đọc trang nào'), p, l, er, a); d.append(w);
      const end = v => { document.removeEventListener('keydown', key, true); if (d.isConnected) d.remove(); if (v) ok(v); else no(new Error('ocr_off')); };
      const go = () => { const v = range(i.value.trim(), n); er.textContent = !v || !v.length ? 'Ghi số trang từ 1 đến ' + n + ', ví dụ 1-10.' : v.length > MOST ? 'Tối đa ' + MOST + ' trang một lần.' : ''; if (!er.textContent) end(v); };
      const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); end(null); } else if (e.key === 'Enter' && e.target === i) { e.preventDefault(); e.stopImmediatePropagation(); go(); } };
      x.onclick = () => end(null); y.onclick = go; d.addEventListener('click', e => { if (e.target.closest('[data-close]')) end(null); }); new MutationObserver(() => { if (d.hidden) end(null); }).observe(d, { attributes: true, attributeFilter: ['hidden'] }); document.addEventListener('keydown', key, true); document.body.append(d); i.focus(); i.select();
    });
  }
  /* f: file PDF, hoặc { pics: [ảnh] } là nhiều ảnh của cùng một đề */
  async function pagesOf(f, o) {
    if (f.pics) return all(ofPics(f.pics), o); if (PIC.test(f.name) || /^image\//.test(f.type)) return all(ofPics([f]), o);
    const { task, d } = await root.GBExamPdf.open(await f.arrayBuffer()); try { const n = d.numPages, L = n > (o.tip ? 12 : 15) ? await askPages(f.name, n, o.tip) : Array.from({ length: n }, (_, i) => i + 1); return await all(ofPdf(d, L), o); } finally { task.destroy(); }
  }
  /* bản scan hay mất chữ "A." vì có dấu khoanh đè lên: dòng có B., C. mà thiếu A. thì thêm vào */
  function fillA(p) {
    const m = /^(\s*(?:(?:Question|Câu)\s*)?\d{1,3}\s*[.):]\s+|\s*)(?=[^\t]{1,60}\t\s*B\s*[.)]\s)/i.exec(p.t); if (!m || /(?:^|\s)A\s*[.)]/.test(p.t.slice(0, p.t.indexOf('\t'))) || /_{3}/.test(p.t.slice(0, p.t.indexOf('\t')))) return p;
    const n = m[0].length; return { ...p, t: p.t.slice(0, n) + 'A. ' + p.t.slice(n), s: [...p.s.slice(0, n), '', '', '', ...p.s.slice(n)] };
  }
  /* dòng đầu trang, chân trang lặp lại (tên trung tâm, quảng cáo): bỏ; máy đọc mỗi trang mỗi khác chút nên so gần giống */
  const bareL = t => t.normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase(), tri = t => { const S = new Set(); for (let i = 0; i < t.length - 2; i++) S.add(t.slice(i, i + 3)); return S; }, close = (a, b) => { let n = 0; a.forEach(x => { if (b.has(x)) n++; }); return 2 * n / (a.size + b.size) > 0.6; };
  function trim(P) {
    const E = P.map(p => p.L.filter(l => !l.pic && (l.y > p.H * 0.88 || l.y < p.H * 0.1)).map(l => ({ l, g: tri(bareL(l.t)) })).filter(z => z.g.size > 6)), least = Math.max(3, P.length * 0.5), gone = new Set();
    E.forEach((L, i) => L.forEach(z => { if (E.filter((M, j) => j === i || M.some(y => close(z.g, y.g))).length >= least) gone.add(z.l); }));
    return P.map(p => ({ ...p, L: p.L.filter(l => l.pic || !gone.has(l) && /[\p{L}\p{N}_]/u.test(l.t)) }));
  }
  /* "D. an archaeological site. Câu 5. …": câu kế dính vào hàng đáp án thì tách ra */
  const splitQ = p => { const m = !p.tb && /^\s*(?:[A-D]\s*[.)]|.*\t[A-D]\s*[.)])/.test(p.t) && /\s+(?=Câu\s\d{1,3}\s*[.:])/.exec(p.t); if (!m || !m.index) return [p]; const e = m.index + m[0].length; return [{ ...p, t: p.t.slice(0, m.index), s: p.s.slice(0, m.index) }, { ...p, t: p.t.slice(e), s: p.s.slice(e) }]; };
  /* "Câu [...]" mất số mà câu trước là 6, câu sau là 8 thì là câu 7; vẫn tô cam */
  function fillNo(L, D) {
    const no = p => +((/^\s*Câu\s+(\d{1,3})\s*[.:)]/.exec(p.t) || [])[1] || 0); let was = 0;
    L.forEach((p, i) => { const n = no(p); if (n) { was = n; return; } const m = !p.tb && was && /^(\s*C[aâ]u)[\s.:]+(?!\d)/.exec(p.t); if (!m) return; const nx = L.slice(i + 1).map(no).find(Boolean); if (nx !== was + 2) return; const h = 'Câu ' + (++was) + '. ', e = m[0].length; D.push({ w: String(was), a: 'Câu', b: (/^\S+/.exec(p.t.slice(e)) || [''])[0], c: 0, pic: '' }); p.t = h + p.t.slice(e); p.s = [...Array(h.length).fill(''), ...p.s.slice(e)]; });
  }
  async function read(f, o = {}) {
    const P = trim(await pagesOf(f, o)), out = root.GBExamPdf.paras(P).flatMap(splitQ).map(p => fillA({ t: p.t, s: p.s, c: !!p.c, ...(p.tb ? { tb: p.tb } : {}) })); out.doubt = P.flatMap(p => p.doubt); fillNo(out, out.doubt); return out;
  }
  /* cho Khung chương trình: từng trang là các mẩu chữ kèm vị trí, giống GBExamFrame.fromPdf */
  async function cells(f, o = {}) {
    return (await pagesOf(f, { ...o, tip: 'Chỉ cần trang mục lục, tối đa ' + MOST + ' trang.' })).map(p => { const L = []; [...p.cells].forEach(([t, x, y, w, h]) => { const z = L[L.length - 1]; if (z && Math.abs(z[2] - y) < 4 && x - z[1] - z[3] < 12 && x >= z[1]) { z[0] += ' ' + t; z[3] = x + w - z[1]; } else L.push([t, x, y, w, h]); }); return { l: L }; });
  }
  /* PDF quá dài: mấy trang đầu không có chữ thì là bản scan */
  async function isScan(b) { const { task, d } = await root.GBExamPdf.open(b); try { let n = 0; for (let i = 1; i <= Math.min(8, d.numPages); i++) n += (await (await d.getPage(i)).getTextContent()).items.reduce((k, x) => k + (x.str || '').trim().length, 0); return n < 200; } finally { task.destroy(); } }
  /* nhiều ảnh thả cùng lúc là các trang của một đề, xếp theo tên */
  const PIC = /\.(?:jpe?g|png|webp|bmp|gif|heic|heif)$/i, isPic = f => PIC.test(f.name || '') || /^image\//.test(f.type || '');
  function gather(list) { const P = list.filter(isPic); if (!P.length) return list; P.sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true })); return [...list.filter(f => !P.includes(f)), { name: P[0].name + (P.length > 1 ? ' và ' + (P.length - 1) + ' ảnh' : ''), pics: P }]; }

  /* ---- chỗ cần dò: d là [chữ, hai chữ trước, hai chữ sau, 1 nếu phải khớp cả hai bên]; sửa chữ đó rồi thì tự hết ---- */
  const bareW = t => (t || '').replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim().toLowerCase().split(' ').filter(Boolean);
  function find(text, d) {
    const [w, a, b, both] = d, out = [], A = bareW(a), B = bareW(b); if (!w) return out;
    for (let i = text.indexOf(w); i >= 0; i = text.indexOf(w, i + 1)) {
      const l = text[i - 1], r = text[i + w.length]; if (l && /[\p{L}\p{N}]/u.test(l) || r && /[\p{L}\p{N}]/u.test(r)) continue;
      const p = bareW(text.slice(Math.max(0, i - 80), i)).slice(-2), n = bareW(text.slice(i + w.length, i + w.length + 80)).slice(0, 2);
      /* hết ô chữ sớm hơn dòng trong hình (hoặc ngược lại) thì so phần có */
      const L = Math.min(p.length, A.length), R = Math.min(n.length, B.length), pa = L && p.slice(-L).join() === A.slice(-L).join(), nb = R && n.slice(0, R).join() === B.slice(0, R).join(), alone = !L && !R;
      if (both ? (pa || !L) && (nb || !R) : pa || nb || alone) out.push([i, i + w.length]);
    } return out;
  }
  const SAY = { ocr_none: ' không thấy chữ nào đọc được, chụp rõ hơn rồi thả lại.', ocr_net: ' chưa đọc được: không tải được bộ nhận chữ, kiểm tra mạng rồi thả lại.', ocr_img: ' không mở được, đổi sang JPG hoặc PNG rồi thả lại.' };
  root.GBExamOcr = { read, cells, isScan, gather, isPic, find, range, SAY, all, ofPdf, ofPics };
})(typeof window !== 'undefined' ? window : globalThis);
