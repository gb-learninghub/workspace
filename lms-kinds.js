/* Xếp từng câu của một bài vào dạng bài. Dùng chung cho trang lớp (Tiến độ theo dạng bài) và trang học viên (Dạng bài cần luyện).
   GBKinds.of({t, path}) trả hàm: số câu -> {t: dạng bài, sk: phần}; bài chưa chia được theo dạng thì trả null. */
(function () {
  const AC = { TN: [[12, 'Điền từ'], [17, 'Sắp xếp'], [22, 'Điền câu'], [40, 'Đọc hiểu']], VA: [[35, 'Trắc nghiệm'], [40, 'Tìm lỗi sai'], [45, 'Câu đồng nghĩa'], [60, 'Đọc hiểu']] };
  /* IELTS: tên và thứ tự dạng câu theo ielts.org (IELTS Academic, Reading 11 dạng, Listening 6 dạng) */
  const RD = ['Multiple choice', 'True/False/Not given', 'Yes/No/Not given', 'Matching information', 'Matching headings', 'Matching features', 'Matching sentence endings', 'Sentence completion', 'Summary/note/table/flow chart completion', 'Diagram label completion', 'Short-answer questions'];
  const LS = ['Multiple choice', 'Matching', 'Plan/map/diagram labelling', 'Form/note/table/flow chart completion', 'Sentence completion', 'Short-answer questions'];
  /* x là lời dẫn của nhóm câu, k là kiểu ô trả lời trong file bài */
  function readingKind(k, x) {
    if (k === 'tfng') return /\b(views|claims)\b/i.test(x) ? RD[2] : RD[1];
    if (/heading/i.test(x)) return RD[4];
    if (/which (paragraph|section)|re-order/i.test(x)) return RD[3]; /* sắp thứ tự sự kiện (Reading 13) không có trong 11 dạng, xếp tạm vào đây */
    if (/\bmatch each|classify/i.test(x)) return RD[5];
    if (/phrase from the list/i.test(x) && /sentences/i.test(x)) return RD[6];
    if (k === 'mcq' || k === 'multi') return RD[0];
    if (/label|diagram/i.test(x)) return RD[9];
    if (/summary|notes?\b|table|flow-?\s?chart|description/i.test(x)) return RD[8];
    if (/sentences?/i.test(x)) return RD[7];
    return k === 'fill' ? RD[10] : k === 'notes' || k === 'cells' ? RD[8] : RD[5];
  }
  function listeningKind(k, x, map) {
    if (k === 'mcq' || /choose (two|three|four|five) letters/i.test(x)) return LS[0];
    if (map || /\blabel\b|\b(map|plan|diagram)\b(?! ?ning)/i.test(x) && k !== 'table') return LS[2];
    if (k === 'table' || k === 'form' || /summary|notes?\b|table|form\b|flow-?\s?chart/i.test(x)) return LS[3];
    if (k === 'match') return LS[1];
    if (!x || /sentences?/i.test(x)) return LS[4];
    return /complete|fill in/i.test(x) ? LS[3] : LS[5];
  }
  /* đọc dạng câu ngay trong file bài (nhóm câu và lời dẫn), nhớ lại trên máy để lần sau khỏi tải */
  function kindsIn(h, skill) {
    const o = {}; let m;
    if (skill === 'Listening') {
      const re = /"kind"\s*:\s*"(\w+)"[^{}[\]]*"qs"\s*:\s*\[([\d,\s]+)\]/g; let was = '';
      while ((m = re.exec(h))) {
        const from = Math.max(0, h.lastIndexOf('"gid"', m.index)), end = h.indexOf('"gid"', re.lastIndex), b = h.slice(from, end < 0 ? re.lastIndex + 3000 : end), gi = (/"gi"\s*:\s*"([^"]*)"/.exec(b) || [])[1];
        if (gi != null) was = gi; else if (/"gh"\s*:/.test(b)) was = ''; /* nhóm không có lời dẫn thì theo nhóm ngay trước */
        const t = listeningKind(m[1], gi != null || !/^(match|mcq)$/.test(m[1]) ? was : '', /"imgAlt"\s*:\s*"[^"]*\b(map|plan)\b/i.test(b)); m[2].split(',').forEach(q => { o[Number(q)] = t; });
      }
      return o;
    }
    const re = /"kind"\s*:\s*"(\w+)"[^{}]*?"title"\s*:\s*"Questions? (\d+)(?:\s*[–-]\s*(\d+))?"[^{}]*?"lines"\s*:\s*\[([^\]]*)\]/g;
    while ((m = re.exec(h))) { const t = readingKind(m[1], m[4]); for (let q = Number(m[2]); q <= Number(m[3] || m[2]); q++) o[q] = t; }
    return o;
  }
  /* Đề thi thử, đề ôn thi cuối kì của Global Success (lớp 8 đến 12): dạng ghi sẵn trong file, "kinds": {"Từ vựng": [13, 14]} (từ vựng và ngữ pháp nằm lẫn trong một phần nên phải ghi từng câu).
     File không có "kinds" thì theo tên phần của đề ("label"), số câu ở "Questions a-b" ngay sau đó */
  function partsIn(h) {
    const own = /"kinds"\s*:\s*(\{[^{}]*\})/.exec(h);
    if (own) { const k = JSON.parse(own[1]), z = {}; Object.keys(k).forEach(t => k[t].forEach(q => { z[q] = t; })); return z; }
    const o = {}, re = /"label"\s*:\s*"([^"]+)"|"title"\s*:\s*"[^"]*?Questions? (\d+)(?:\s*[–-]\s*(\d+))?"/g; let m, t = '';
    while ((m = re.exec(h))) {
      if (m[1]) { t = m[1].replace(/^Cloze.*/, 'Đọc điền từ').replace(/^Reading.*/, 'Đọc hiểu').replace(/^Sắp xếp.*/, 'Sắp xếp hội thoại, đoạn văn'); continue; }
      if (t) for (let q = Number(m[2]); q <= Number(m[3] || m[2]); q++) o[q] = t;
    }
    return o;
  }
  /* đề soạn trong Học liệu (soan/de-*.html?d=mã đề): dạng của từng câu đã ghi sẵn lúc đăng */
  const made = {};
  async function ofExam(c, gs, d) {
    const sk = (/^(Reading|Listening) \d/.exec(c.t) || [])[1] || (/^(TN THPT|V-ACT|ĐGNL)/.test(c.t) ? '' : gs ? 'GS' : null); if (sk == null) return null;
    const k = await (made[d] = made[d] || Promise.resolve(LMS.client().rpc('exam_kinds', { p_exam: d })).then(r => { if (r.error) throw r.error; return r.data || {}; }).catch(e => { delete made[d]; throw e; }));
    const o = {}; Object.keys(k).forEach(t => k[t].forEach(q => { o[q] = t; })); return Object.keys(o).length ? q => o[q] && { t: o[q], sk } : null;
  }
  async function of(c, gs) {
    const own = /^soan\/.*[?&]d=(\d+)/.exec(c.path); if (own) return ofExam(c, gs, +own[1]);
    const ac = /^TN THPT/.test(c.t) ? AC.TN : /^V-ACT/.test(c.t) ? AC.VA : null;
    if (ac) return q => { const x = ac.find(y => q <= y[0]); return x && { t: x[1], sk: '' }; };
    const exam = gs && /^ac\d\d\/(hk\d-de\d+\/|w\d+\/(gs|ac)\d+-hk\d-\d+-)/.test(c.path), sk = exam ? 'GS' : (/^(Reading|Listening) \d/.exec(c.t) || [])[1]; if (!sk || !(exam || /^ielts\//.test(c.path))) return null;
    const key = 'gb_kind4:' + c.path; let o = null;
    try { o = JSON.parse(localStorage.getItem(key)); } catch (e) { /* đọc lại từ file */ }
    if (!o) {
      const r = await fetch(c.path); if (!r.ok) return null;
      const h = await r.text(); o = exam ? partsIn(h) : kindsIn(h, sk); if (!Object.keys(o).length) return null;
      try { localStorage.setItem(key, JSON.stringify(o)); } catch (e) { /* máy không cho lưu thì thôi */ }
    }
    return q => o[q] && { t: o[q], sk };
  }
  /* Thanh chọn của hai khung, tiêu chí chấm Writing, và phần mà một bài thuộc về */
  const TABS = { ielts: ['Reading', 'Listening', 'Writing', 'Speaking'], ac12: ['Global Success', 'TN THPT', 'V-ACT'], gs: ['Global Success'] };
  /* Speaking: bốn tiêu chí theo band descriptor của IELTS; khoá trong grades.criteria là fc, lr, gra, pr */
  const CR = { Writing: [['tr', 'Task response'], ['cc', 'Coherence and cohesion'], ['lr', 'Lexical resource'], ['gra', 'Grammatical range and accuracy']],
    Speaking: [['fc', 'Fluency and coherence'], ['lr', 'Lexical resource'], ['gra', 'Grammatical range and accuracy'], ['pr', 'Pronunciation']] };
  const tabOf = (k, t) => k.sk === 'GS' ? 'Global Success' : k.sk || t.replace(/\s*\d.*$/, '');
  /* Mọi dạng của từng phần, để khung ở trang lớp liệt kê sẵn cả dạng chưa có bài */
  /* dạng Giao tiếp của Global Success chỉ có ở vài đề nên không liệt kê sẵn, có câu thì tự hiện */
  const names = l => l.map(x => x[1]);
  const LIST = { Reading: RD, Listening: LS, Writing: names(CR.Writing), Speaking: names(CR.Speaking),
    'Global Success': ['Nghe', 'Ngữ âm', 'Từ vựng', 'Ngữ pháp', 'Đọc điền từ', 'Đọc hiểu', 'Sắp xếp hội thoại, đoạn văn', 'Viết câu'], 'TN THPT': names(AC.TN), 'V-ACT': names(AC.VA) };
  window.GBKinds = { of, kindOf: (sk, k, x) => sk === 'Reading' ? readingKind(k, x) : listeningKind(k, x), TABS, CR, LIST, tabOf };
})();
