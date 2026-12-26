/* lms-bar.js - khung đen ở đầu trang quản lý trên máy tính (Bảo chốt 26/12/2026).
   GBBar(dải số, [bộ chọn các nút], tên khung, [số chính]): số chính là ô số đưa vào khung đen, chữ to (lms-flat.css), có ở máy tính và điện thoại. Các nút thì dời đúng các nút đang có của trang lên khung đen, không tạo nút mới nên mọi thao tác giữ nguyên.
   Điện thoại và khổ dưới 1024px thì nút nằm lại chỗ cũ. Gọi ngay sau đoạn HTML có các nút, để không xê dịch lúc mở trang.
   Màu, cỡ và các ô ẩn trên máy tính nằm ở khối "Khung đen đầu trang" cuối lms-pill.css. */
(function () {
  'use strict';
  /* cửa sổ máy tính hẹp từ 800px vẫn dùng bố cục máy tính, giống lms-fit.js */
  const Q = ['(min-width:1024px)', '(min-width:800px) and (hover:hover) and (pointer:fine)'].map(q => matchMedia(q));
  const desk = () => Q.some(m => m.matches);
  window.GBBar = function (strip, picks, label, main) {
    const host = document.querySelector(strip), els = picks.map(p => document.querySelector(p)).filter(Boolean);
    if (!host || !els.length) return;
    const bar = document.createElement('section'); bar.className = 'hd-bar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', label);
    host.insertBefore(bar, host.firstChild); host.classList.add('has-bar');
    const tiles = (main || []).map(p => host.querySelector(p)).map(n => n && n.closest('.stat-tile')).filter(Boolean), M = matchMedia('(max-width:640px)');
    const homes = tiles.map(e => { const m = document.createComment('hd-num'); e.before(m); return m; });
    const nums = () => { const on = desk() || M.matches; tiles.forEach((e, i) => { if (on && e.parentNode !== bar) bar.appendChild(e); else if (!on && e.parentNode === bar) homes[i].after(e); }); };
    nums(); M.addEventListener('change', nums); Q.forEach(m => m.addEventListener('change', nums));
    const inp = els.find(e => e.matches('input'));
    if (inp && window.GBIcon) { const l = document.createElement('label'); l.className = 'hd-find'; l.htmlFor = inp.id; l.innerHTML = GBIcon('search', 18); bar.appendChild(l); } /* ô tìm không viền nên có kính lúp để nhận ra */
    const marks = els.map(e => { const m = document.createComment('hd-bar'); e.before(m); return m; });
    const place = () => {
      if (desk()) els.forEach(e => { if (e.parentNode !== bar) bar.appendChild(e); });
      else els.forEach((e, i) => { if (e.parentNode === bar) marks[i].after(e); });
    };
    place();
    /* về máy tính thì chờ các đoạn dời nút của điện thoại trả nút về chỗ cũ trước */
    Q.forEach(m => m.addEventListener('change', () => { if (desk()) setTimeout(place, 0); else place(); }));
  };
})();
