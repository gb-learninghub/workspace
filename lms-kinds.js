/* Xếp từng câu của một bài vào dạng bài. Dùng chung cho trang lớp (Tiến độ theo dạng bài) và trang học viên (Dạng bài cần luyện).
   GBKinds.of({t, path}) trả hàm: số câu -> {t: dạng bài, sk: phần}; bài chưa chia được theo dạng thì trả null. */
(function () {
  const AC = { TN: [[12, 'Điền từ'], [17, 'Sắp xếp'], [22, 'Điền câu'], [40, 'Đọc hiểu']], VA: [[35, 'Trắc nghiệm'], [40, 'Tìm lỗi sai'], [45, 'Câu đồng nghĩa'], [60, 'Đọc hiểu']] };
  /* IELTS: đọc dạng câu ngay trong file bài (nhóm câu và lời dẫn), nhớ lại trên máy để lần sau khỏi tải */
  function kindsIn(h, skill) {
    const o = {}; let m;
    if (skill === 'Listening') {
      const re = /"kind"\s*:\s*"(\w+)"[^{}[\]]*"qs"\s*:\s*\[([\d,\s]+)\]/g;
      while ((m = re.exec(h))) { const t = m[1] === 'mcq' ? 'Trắc nghiệm' : m[1] === 'match' ? 'Nối thông tin' : 'Điền từ'; m[2].split(',').forEach(q => { o[Number(q)] = t; }); }
      return o;
    }
    const re = /"kind"\s*:\s*"(\w+)"[^{}]*?"title"\s*:\s*"Questions? (\d+)(?:\s*[–-]\s*(\d+))?"[^{}]*?"lines"\s*:\s*\[([^\]]*)\]/g;
    while ((m = re.exec(h))) {
      const k = m[1], x = m[4], t = k === 'tfng' ? 'True/False, Yes/No' : /heading/i.test(x) ? 'Tiêu đề đoạn' : k === 'multi' ? 'Chọn nhiều đáp án' : k === 'para' || /\bmatch |which paragraph|re-order|phrase from the list/i.test(x) ? 'Nối thông tin' : /^(fill|notes|cells)$/.test(k) || /complete/i.test(x) ? 'Điền từ' : k === 'mcq' ? 'Trắc nghiệm' : 'Nối thông tin';
      for (let q = Number(m[2]); q <= Number(m[3] || m[2]); q++) o[q] = t;
    }
    return o;
  }
  /* Đề thi thử cuối kì lớp 12: dạng là tên phần của đề ("label"), số câu ở "Questions a-b" ngay sau đó */
  function partsIn(h) {
    const o = {}, re = /"label"\s*:\s*"([^"]+)"|"title"\s*:\s*"[^"]*?Questions? (\d+)(?:\s*[–-]\s*(\d+))?"/g; let m, t = '';
    while ((m = re.exec(h))) {
      if (m[1]) { t = m[1].replace(/^Cloze.*/, 'Cloze').replace(/^Reading.*/, 'Đọc hiểu').replace(/^Sắp xếp.*/, 'Sắp xếp'); continue; }
      if (t) for (let q = Number(m[2]); q <= Number(m[3] || m[2]); q++) o[q] = t;
    }
    return o;
  }
  async function of(c, gs) {
    const ac = /^TN THPT/.test(c.t) ? AC.TN : /^V-ACT/.test(c.t) ? AC.VA : null;
    if (ac) return q => { const x = ac.find(y => q <= y[0]); return x && { t: x[1], sk: '' }; };
    const exam = gs && /^ac12\/hk\d-de\d+\//.test(c.path), sk = exam ? 'GS' : (/^(Reading|Listening) \d/.exec(c.t) || [])[1]; if (!sk || !(exam || /^ielts\//.test(c.path))) return null;
    const key = 'gb_kind1:' + c.path; let o = null;
    try { o = JSON.parse(localStorage.getItem(key)); } catch (e) { /* đọc lại từ file */ }
    if (!o) {
      const r = await fetch(c.path); if (!r.ok) return null;
      const h = await r.text(); o = exam ? partsIn(h) : kindsIn(h, sk); if (!Object.keys(o).length) return null;
      try { localStorage.setItem(key, JSON.stringify(o)); } catch (e) { /* máy không cho lưu thì thôi */ }
    }
    return q => o[q] && { t: o[q], sk };
  }
  /* Thanh chọn của hai khung, tiêu chí chấm Writing, và phần mà một bài thuộc về */
  const TABS = { ielts: ['Reading', 'Listening', 'Writing', 'Speaking'], ac12: ['Global Success', 'TN THPT', 'V-ACT'] };
  const CR = [['tr', 'Trả lời đúng đề'], ['cc', 'Mạch lạc, liên kết'], ['lr', 'Từ vựng'], ['gra', 'Ngữ pháp']];
  const tabOf = (k, t) => k.sk === 'GS' ? 'Global Success' : k.sk || t.replace(/\s*\d.*$/, '');
  /* Mọi dạng của từng phần, để khung ở trang lớp liệt kê sẵn cả dạng chưa có bài */
  const names = l => l.map(x => x[1]);
  const LIST = { Reading: ['Điền từ', 'True/False, Yes/No', 'Tiêu đề đoạn', 'Nối thông tin', 'Trắc nghiệm', 'Chọn nhiều đáp án'], Listening: ['Điền từ', 'Trắc nghiệm', 'Nối thông tin'], Writing: names(CR), Speaking: ['Band chung'],
    'Global Success': ['Nghe', 'Trắc nghiệm', 'Cloze', 'Đọc hiểu', 'Sắp xếp', 'Viết câu'], 'TN THPT': names(AC.TN), 'V-ACT': names(AC.VA) };
  window.GBKinds = { of, TABS, CR, LIST, tabOf };
})();
