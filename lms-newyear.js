/* Pháo hoa năm mới trong khung đen buổi học tới: trang học viên và Tổng quan của Bảo (Bảo chốt 31/12/2026: chỉ trong khung).
   Mỗi người mỗi ngày một lần, từ 31/12/2026 đến hết 03/01/2027 thì tự tắt. Chạy sau khi đóng cửa sổ Thông báo; chạm vào là bỏ qua. */
(function () {
  'use strict';
  const DAYS = ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'], YEAR = '2027', MS = 5000;
  const d0 = new Date(), day = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0');
  if (!DAYS.includes(day)) return;
  const GV = !!document.getElementById('overview-next'), box = () => document.querySelector(GV ? '#overview-next:not([hidden])' : '.fx-next'), over = () => document.querySelector('#rev-pop,.mp-wrap,#gm-modal');
  const who = () => GV ? (box() && box().children.length ? 'Bảo' : '') : ((document.querySelector('.fx-who .fx-sm') || {}).textContent || '').trim();
  const get = () => { try { return localStorage.getItem('gb_ny') || ''; } catch (_) { return ''; } };
  const seen = n => get().split('|')[0] === day && get().split('|').includes(n);
  const mark = n => { try { localStorage.setItem('gb_ny', (get().split('|')[0] === day ? get() : day) + '|' + n); } catch (_) { } };
  const css = document.createElement('style');
  css.textContent = `.ny.ny{position:relative;overflow:hidden}
.ny>:not(.ny-o){transition:opacity .5s}.ny.ny-on>:not(.ny-o),.ny.ny-on>:not(.ny-o) *{opacity:0!important}
.ny-o{position:absolute;inset:0;opacity:0;transition:opacity .5s;cursor:pointer}.ny-on>.ny-o{opacity:1}.ny-o canvas{position:absolute;inset:0;width:100%;height:100%}
.ny-t{position:absolute;inset:0;padding:0 16px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-family:'Be Vietnam Pro',sans-serif}`;
  document.head.appendChild(css);

  /* cỡ chữ đặt thẳng kèm !important vì CSS chung của trang ép mọi chữ về 15px */
  const T = 'white-space:nowrap;font-weight:600!important;text-shadow:0 0 6px #16181D,0 0 14px #16181D;';
  function show(name) {
    const o = document.createElement('div'); o.className = 'ny-o';
    o.innerHTML = `<canvas aria-hidden="true"></canvas><div class="ny-t"><div class="ny-y" style="${T}font-size:46px!important;line-height:1.1!important;color:#E5C16B!important">${YEAR}</div><div class="ny-n" style="${T}max-width:100%;overflow:hidden;text-overflow:ellipsis;font-size:18px!important;line-height:1.4!important;color:#fff!important"></div></div>`;
    o.querySelector('.ny-n').textContent = 'Happy New Year' + (name ? ', ' + name : '');
    let off = false;
    /* trang vẽ lại giữa chừng thì gắn lại vào khung mới */
    const put = () => { const b = box(); if (!b || off) return; if (o.parentNode !== b) b.appendChild(o); b.classList.add('ny', 'ny-on'); };
    const mo = new MutationObserver(() => { if (!o.isConnected) put(); });
    const end = () => { if (off) return; off = true; mo.disconnect(); const b = o.parentNode; if (b) b.classList.remove('ny-on'); setTimeout(() => { if (b) b.classList.remove('ny'); o.remove(); }, 600); };
    const b0 = box(); b0.classList.add('ny'); b0.appendChild(o); void o.offsetWidth; put(); mo.observe(document.getElementById(GV ? 'overview-next' : 'app'), { childList: true, subtree: true });
    o.addEventListener('click', end); setTimeout(end, MS);
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) fire(o.querySelector('canvas'), () => !o.isConnected);
  }

  function fire(c, stop) {
    const g = c.getContext('2d'), W = c.clientWidth, H = c.clientHeight, k = Math.min(devicePixelRatio || 1, 2), R = (a, b) => a + Math.random() * (b - a);
    c.width = W * k; c.height = H * k; g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = 'round';
    const COL = ['#E5C16B', '#FFE3A0', '#FFF6DE', '#F2A65A', '#E8705A'], AT = [.13, .87, .3, .7, .05, .95, .5], Z = H / 150 * .62, TAIL = 11;
    let up = [], ps = [], last = performance.now(), next = 0, n = 0; const t0 = last;
    const burst = (x, y, i) => { const kind = i % 3, col = COL[i % COL.length], m = 90, v = (kind === 2 ? 150 : 190) * Z;
      for (let j = 0; j < m; j++) { const a = j / m * 6.283 + R(-.04, .04), alt = kind === 1 && j % 2, s = v * (alt ? 1 : Math.sqrt(Math.random())) * R(.92, 1.06);
        ps.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 0, m: kind === 2 ? R(1.6, 2.3) : R(1, 1.7), c: alt ? '#FFF6DE' : col, g: (kind === 2 ? 75 : 48) * Z, w: R(1, 1.7), h: [x, y] }); } };
    const line = (h, col, w, al) => { g.strokeStyle = col; g.lineWidth = w; for (let i = 0, q = h.length / 2 - 1; i < q; i++) { g.globalAlpha = al * (i + 1) / q; g.beginPath(); g.moveTo(h[i * 2], h[i * 2 + 1]); g.lineTo(h[i * 2 + 2], h[i * 2 + 3]); g.stroke(); } };
    const add = (p, x, y) => { p.h.push(x, y); if (p.h.length > TAIL * 2) p.h.splice(0, 2); };
    (function f(t) {
      if (stop()) return;
      const dt = Math.min(Math.max(t - last, 0) / 1000, .04), e = t - t0; last = t; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      if (e >= next && e < MS - 1300) { up.push({ x: W * AT[n % AT.length], to: H * R(.28, .5), l: 0, i: n++, h: [] }); next = e + R(200, 360); }
      up = up.filter(r => { r.l += dt; const q = Math.min(r.l / .45, 1); add(r, r.x, H + (r.to - H) * (1 - (1 - q) * (1 - q))); line(r.h, '#FFE3A0', 1.4, .9); if (q < 1) return true; burst(r.x, r.to, r.i); return false; });
      ps = ps.filter(p => { p.l += dt; if (p.l > p.m) return false; const D = Math.pow(.16, dt), q = 1 - p.l / p.m; p.vx *= D; p.vy = p.vy * D + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; add(p, p.x, p.y); line(p.h, p.c, p.w, Math.min(1, q * 1.5) * (q < .4 ? R(.4, 1) : 1)); return true; });
      requestAnimationFrame(f);
    })(last);
  }

  /* chờ khung Buổi học tới hiện ra và cửa sổ Thông báo đã đóng; đang tới giờ vào lớp thì không che nút */
  let pop = false, calm = 0, t1 = 0;
  const iv = setInterval(() => {
    const b = box(), n = who(); if (over()) { pop = true; calm = 0; return; }
    if (!b || !n || document.hidden) { calm = 0; return; }
    if (seen(n)) return;
    if (!t1) t1 = Date.now(); calm++;
    if (calm < 3 || (!GV && !pop && Date.now() - t1 < 4000)) return;
    const r = b.getBoundingClientRect(); if (r.width < 1 || r.top < 0 || r.bottom > innerHeight || b.querySelector('.fx-btn') || /^Đang học/.test(b.textContent.trim())) return;
    /* còn cửa sổ nào khác che khung (Việc hôm nay, hộp thoại) thì chờ */
    const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!at || !b.contains(at)) { calm = 0; return; }
    mark(n); show(n);
  }, 200);
  setTimeout(() => clearInterval(iv), 6e5);
})();
