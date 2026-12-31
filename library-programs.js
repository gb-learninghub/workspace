/* Danh sách chương trình mặc định của kho Học liệu, dùng chung cho library.js (giáo viên) và student.js (học viên).
   Bảo lưu cấu hình ở app_settings 'library_programs' thì cấu hình đó thay danh sách này.
   kind: unit (Unit NN, có thể kèm Review), de (Đề NN), topic (Chủ đề, không dựng sẵn), ex (Bài tập NN, không dựng sẵn: Extra Exercises); count: số nhóm dựng sẵn */
(() => {
  'use strict';
  const MPI = ['Mock', 'Practice']; /* In-class nằm ở trang giáo viên (mục In-class), không giao từ kho */
  const GS_PARTS = ['Từ vựng', 'Ngữ pháp', 'Nghe', 'Nói', 'Đọc', 'Viết', 'Bài tập tăng cường', 'Unit Test'];
  const gsP = (n, u) => ({ code: 'GS' + n, name: 'AC' + String(n).padStart(2, '0'), kind: 'unit', count: u, parts: GS_PARTS, reviews: true });
  /* Unit Test cuối mỗi Unit (Bảo yêu cầu 31/12/2026): danh sách đã lưu từ trước chưa có thì thêm vào cuối */
  const UT = 'Unit Test', withTest = list => list.map(p => /^GS\d+$/.test(p.code) && p.kind === 'unit' && !(p.parts || []).includes(UT) ? { ...p, parts: (p.parts || []).concat(UT) } : p);
  const DEFAULT_PROGRAMS = [gsP(6, 12), gsP(7, 12), gsP(8, 12), gsP(9, 12), gsP(10, 10), gsP(11, 10), gsP(12, 10),
    { code: 'TN', name: 'TN THPT', kind: 'de', count: 20, parts: MPI }, { code: 'DGNL', name: 'V-ACT', kind: 'de', count: 20, parts: MPI },
    { code: 'IE', name: 'IELTS', kind: 'de', count: 20, parts: ['Reading', 'Listening', 'Writing', 'Speaking'].flatMap(k => ['Mock', 'Practice'].map(t => k + ' · ' + t)) }, /* IELTS: 4 kỹ năng, mỗi kỹ năng Mock và Practice */
    { code: 'TO', name: 'TOEIC', kind: 'de', count: 20, parts: MPI }, { code: 'GT', name: 'Giao tiếp', kind: 'topic', count: 0, parts: [] }];
  const WORD = { unit: 'Unit', de: 'Đề', topic: 'Chủ đề', ex: 'Bài tập' };
  const REVIEW_PARTS = ['Đề cương', 'Đề ôn tập'];
  const pad = n => String(n).padStart(2, '0');
  /* Khung sẵn của một chương trình: [nhãn, thứ tự]. Unit/Đề NN = NN*10; Review chen trong học kì (HK1 là nửa đầu số unit) */
  function defGroups(p) {
    const n = Number(p && p.count) || 0, out = [];
    if (!p || p.kind === 'topic') return out;
    for (let i = 1; i <= n; i++) out.push([WORD[p.kind] + ' ' + pad(i), i * 10]);
    if (p.kind === 'unit' && p.reviews && n >= 2) { const h = Math.floor(n / 2), mid = Math.ceil(h / 2), h2 = Math.ceil((n - h) / 2); out.push(['Review Giữa kì 1', mid * 10 + 5], ['Review Cuối kì 1', h * 10 + 5], ['Review Giữa kì 2', (h + h2) * 10 + 5], ['Review Cuối kì 2', n * 10 + 5]); }
    return out.sort((a, b) => a[1] - b[1]); /* đúng thứ tự học: Unit 03, Giữa kì 1, Unit 04... (Bảo yêu cầu 28/12/2026) */
  }
  window.GBLibPrograms = { MPI, GS_PARTS, DEFAULT_PROGRAMS, WORD, REVIEW_PARTS, defGroups, withTest };
})();
