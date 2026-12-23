/* Danh sách mục menu dùng chung cho các trang quản lý.
   Thêm, đổi tên hoặc đổi thứ tự mục menu: chỉ sửa mảng ITEMS dưới đây.
   Mỗi trang giữ <nav id="lms-nav" data-page="..."> (có logo) và gọi file này ngay sau thẻ </nav>.
   data-page: classes, library, class, student-list, teacher, parent-list, tuition; riêng index.html ghi "index"
   (index.js tự tô sáng mục đang xem nên không đánh dấu ở đây). */
(function () {
  'use strict';
  /* [đường dẫn, nhãn, icon lucide, trang đang xem, id (chỉ index.html dùng)] */
  var ITEMS = [
    ['index.html#overview', 'Tổng quan', 'layout-dashboard', '', 'nav-overview'],
    ['index.html#schedule', 'Lịch tuần', 'calendar-days', '', 'nav-home'],
    ['classes.html', 'Lớp học', 'book-open-check', 'classes', 'nav-classes'],
    ['student-list.html', 'Học viên', 'users', 'student-list', ''],
    ['teacher.html', 'Trang giáo viên', 'presentation', 'teacher', ''],
    ['parent-list.html', 'Phụ huynh', 'users-round', 'parent-list', ''],
    ['library.html', 'Học liệu', 'library', 'library', 'nav-lib'],
    ['tuition.html', 'Tài chính', 'wallet', 'tuition', 'nav-tuition']
  ];
  /* Mục Giáo viên hiện nhãn ngắn, nhưng aria-label vẫn là "Trang giáo viên" như cũ */
  var SHORT = { 'Trang giáo viên': 'Giáo viên' };
  /* Trang giáo viên (teacher.js) tự vẽ menu bằng nút trong thanh bên, đọc danh sách từ đây: [đường dẫn, nhãn hiện, icon, trang] */
  window.LMS_NAV_ITEMS = ITEMS.map(function (it) { return [it[0], SHORT[it[1]] || it[1], it[2], it[3]]; });
  var nav = document.getElementById('lms-nav');
  if (!nav || nav.querySelector('a')) return;
  var page = nav.getAttribute('data-page') || '';
  var isIndex = page === 'index';
  var html = '';
  /* Trang của từng lớp có menu riêng: bốn mục của lớp và lối về danh sách lớp; class.html tự đổi mục theo # */
  if (page === 'class') {
    nav.insertAdjacentHTML('beforeend', '<a href="classes.html" class="nav-back"><i data-lucide="chevron-left"></i><span>Lớp học</span></a>' +
      [['tong-quan', 'Tổng quan', 'layout-dashboard'], ['bai-tap', 'Bài tập', 'library'], ['hoc-sinh', 'Học sinh', 'users'], ['lich-su', 'Lịch sử', 'history']].map(function (it, i) {
        return '<a href="#' + it[0] + '"' + (i ? '' : ' aria-current="page"') + '><i data-lucide="' + it[2] + '"></i><span>' + it[1] + '</span></a>';
      }).join(''));
    return;
  }
  ITEMS.forEach(function (it) {
    var cur = it[3] && it[3] === page ? ' aria-current="page"' : '';
    var id = isIndex && it[4] ? ' id="' + it[4] + '"' : '';
    html += '<a href="' + it[0] + '"' + id + cur + ' aria-label="' + it[1] + '"><i data-lucide="' + it[2] + '"></i><span>' + (SHORT[it[1]] || it[1]) + '</span></a>';
  });
  nav.insertAdjacentHTML('beforeend', html);
})();
