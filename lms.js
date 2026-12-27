/* lms.js - dùng chung cho các trang LMS: chủ đề màu, kết nối Supabase, đăng nhập giáo viên.
   Khóa dưới đây là khóa công khai (publishable) của Supabase, được phép nằm trong trang web.
   Dữ liệu được bảo vệ bằng quy tắc trong database, không phải bằng việc giấu khóa này. */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://bumaiagvgpewhvczgwio.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_B563fC34wnTDCGSZv29euw_6P3mFRs5';

  /* ---------- Chủ đề màu: một màu gốc sinh ra cả bộ màu ---------- */
  var THEME_KEY = window.LMS_THEME_KEY || 'lms_theme_v2';
  var L = { 50: 97, 100: 94, 200: 89, 300: 78, 400: 66, 500: 54, 600: 24, 700: 16, 800: 12, 900: 8 };

  function hsl2rgb(h, s, l) {
    h /= 360; s /= 100; l /= 100;
    var a = s * Math.min(l, 1 - l);
    function f(n) { var k = (n + h * 12) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  }
  function toHex(r) { return '#' + r.map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function hexFor(h, s) { return toHex(hsl2rgb(h, s, 54)); }
  function toHS(hx) {
    var r = parseInt(hx.slice(1, 3), 16) / 255, g = parseInt(hx.slice(3, 5), 16) / 255, b = parseInt(hx.slice(5, 7), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2, h = 0, s = 0;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h = Math.round(h * 60); if (h < 0) h += 360;
    }
    return { h: h, s: Math.round(s * 100) };
  }
  var DEF = window.LMS_THEME_DEFAULT || hexFor(219, 60);

  function applyTheme(hx) {
    if (!/^#[0-9a-f]{6}$/i.test(hx || '')) hx = DEF;
    var o = toHS(hx), h = o.h, s = Math.max(8, Math.min(78, o.s)), st = document.documentElement.style;
    Object.keys(L).forEach(function (k) { st.setProperty('--sky-' + k, hsl2rgb(h, s, L[k]).join(' ')); });
    function c(sat, l) { return toHex(hsl2rgb(h, sat, l)); }
    st.setProperty('--t-primary', c(s, 16)); st.setProperty('--t-primary-2', c(s, 24)); st.setProperty('--t-accent', c(s, 54));
    st.setProperty('--t-tint', c(s, 94)); st.setProperty('--t-tint-2', c(s, 89)); st.setProperty('--t-soft', c(s, 97));
    st.setProperty('--t-border', c(s * 0.5, 92)); st.setProperty('--t-line', c(s * 0.4, 84)); st.setProperty('--t-muted', c(s * 0.3, 45));
    st.setProperty('--t-ink', c(s * 0.7, 14)); st.setProperty('--page-bg', c(Math.min(s, 65) * 0.95, 93));
    var brand = window.LMS_THEME_BRAND;
    if (brand) {
      st.setProperty('--t-primary', brand.primary || '#16181D');
      st.setProperty('--t-primary-2', brand.primary2 || '#23262D');
      st.setProperty('--t-ink', brand.ink || brand.primary || '#1B1D22');
      st.setProperty('--page-bg', brand.pageBg || '#ffffff');
    }
  }
  function getTheme() { try { return localStorage.getItem(THEME_KEY) || DEF; } catch (e) { return DEF; } }
  function saveTheme(x) { try { localStorage.setItem(THEME_KEY, x); } catch (e) { /* bỏ qua */ } }
  applyTheme(getTheme());

  /* ---------- Tiện ích ---------- */
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  var toastTimer;
  function toast(msg) {
    var el = document.getElementById('lms-toast');
    if (!el) {
      el = document.createElement('div'); el.id = 'lms-toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  /* ---------- Hộp thoại xác nhận / thông báo (thay confirm, alert của trình duyệt) ---------- */
  function ask(msg, opt) {
    opt = opt || {};
    return new Promise(function (resolve) {
      if (!document.getElementById('lms-cf-css')) {
        var st = document.createElement('style'); st.id = 'lms-cf-css';
        st.textContent = '#lms-cf{position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(22,24,29,.45)}' +
          '#lms-cf .cf-card{width:100%;max-width:420px;background:#fff;border-radius:10px;padding:22px 22px 18px}' +
          '#lms-cf .cf-msg{white-space:pre-line;overflow-wrap:anywhere;font-size:1rem;line-height:1.5;color:#1B1D22}' +
          '#lms-cf .cf-acts{display:flex;justify-content:flex-end;gap:10px;margin-top:18px}' +
          '#lms-cf button{min-height:44px;padding:0 20px;border-radius:9999px;font-weight:700;font-size:.9375rem;cursor:pointer}' +
          '#lms-cf .cf-no{border:1px solid var(--t-tint-2,#cbd5e1);background:#fff;color:var(--t-primary,#1B1D22)}' +
          '#lms-cf .cf-ok{border:0;background:var(--t-primary,#16181D);color:#fff}' +
          '#lms-cf .cf-ok.danger{background:#be123c}';
        document.head.appendChild(st);
      }
      var prev = document.activeElement;
      var o = document.createElement('div'); o.id = 'lms-cf'; o.setAttribute('role', 'alertdialog'); o.setAttribute('aria-modal', 'true');
      var c = document.createElement('div'); c.className = 'cf-card';
      var tt = document.createElement('h2'); tt.textContent = opt.title || (opt.alertOnly ? 'Thông báo' : 'Xác nhận'); c.appendChild(tt);
      var m = document.createElement('div'); m.className = 'cf-msg'; m.textContent = msg;
      var a = document.createElement('div'); a.className = 'cf-acts';
      var no = document.createElement('button'); no.type = 'button'; no.className = 'cf-no'; no.textContent = opt.cancel || 'Hủy';
      var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'cf-ok' + (opt.danger ? ' danger' : ''); ok.textContent = opt.ok || 'Đồng ý';
      if (!opt.alertOnly) a.appendChild(no);
      if (opt.alt) { var al = document.createElement('button'); al.type = 'button'; al.className = 'cf-no'; al.style.color = '#be123c'; al.textContent = opt.alt; al.addEventListener('click', function () { done('alt'); }); a.appendChild(al); }
      a.appendChild(ok);
      c.appendChild(m); c.appendChild(a); o.appendChild(c); document.body.appendChild(o);
      function done(v) { document.removeEventListener('keydown', key, true); o.remove(); if (prev && prev.focus) { try { prev.focus(); } catch (e) {} } resolve(v); }
      function key(e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); done(false); } }
      document.addEventListener('keydown', key, true);
      ok.addEventListener('click', function () { done(true); });
      no.addEventListener('click', function () { done(false); });
      o.addEventListener('click', function (e) { if (e.target === o) done(false); });
      ok.focus();
    });
  }
  /* ---------- Hộp thoại dùng chung: bẫy Tab, Esc đóng hộp trên cùng, trả focus ---------- */
  var modalStack = [];
  /* Nút Back của trình duyệt: đóng hộp/popup đang mở thay vì rời trang */
  var backStack = [], backSkip = 0;
  function pushBack(fn) { backStack.push(fn); try { history.pushState({ lmsBack: 1 }, ''); } catch (e) {} }
  function popBack(fn) { var i = backStack.indexOf(fn); if (i < 0) return; backStack.splice(i, 1); backSkip++; history.back(); }
  window.addEventListener('popstate', function (e) {
    if (backSkip) { backSkip--; e.stopImmediatePropagation(); return; }
    if (backStack.length) { var f = backStack.pop(); e.stopImmediatePropagation(); f(); }
  }, true);
  function modal(el, opt) {
    if (!el) return null;
    if (el._lmsModal) return el._lmsModal;
    var h = { el: el, prev: document.activeElement, onClose: opt && opt.onClose };
    h.back = function () { h.popped = true; h.close(); };
    h.close = function () {
      var i = modalStack.indexOf(h);
      if (i < 0) return;
      modalStack.splice(i, 1); el._lmsModal = null;
      if (!h.popped) popBack(h.back);
      if (h.onClose) h.onClose();
      if (h.prev && h.prev.focus && document.contains(h.prev)) { try { h.prev.focus(); } catch (e) {} }
    };
    el._lmsModal = h; modalStack.push(h); pushBack(h.back);
    return h;
  }
  function modalFocusables(el) {
    return Array.prototype.filter.call(el.querySelectorAll('a[href],button,input,select,textarea,[tabindex]'), function (n) {
      return !n.disabled && n.tabIndex >= 0 && n.type !== 'hidden' && n.offsetParent !== null;
    });
  }
  document.addEventListener('keydown', function (e) {
    if (!modalStack.length || document.getElementById('lms-cf')) return;
    var top = modalStack[modalStack.length - 1];
    if (e.key === 'Escape') { e.preventDefault(); top.close(); return; }
    if (e.key !== 'Tab') return;
    var f = modalFocusables(top.el);
    if (!f.length) { e.preventDefault(); return; }
    var first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (!top.el.contains(a)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  });

  function confirmBox(msg, opt) { return ask(msg, opt); }
  function alertBox(msg) { return ask(msg, { alertOnly: true, ok: 'Đã hiểu' }); }
  function friendlyError(e) {
    var m = (e && (e.message || e.error_description)) || String(e || '');
    if (/invalid login credentials/i.test(m)) return 'Email hoặc mật khẩu chưa đúng.';
    if (/rate limit|too many requests|only request this after/i.test(m)) return 'Gửi quá nhiều lần. Chờ vài phút rồi thử lại.';
    if (/failed to fetch|networkerror|load failed/i.test(m)) return 'Không kết nối được. Kiểm tra mạng rồi thử lại.';
    return m || 'Có lỗi xảy ra.';
  }

  /* ---------- Supabase ---------- */
  var _client = null;
  function client() {
    if (_client) return _client;
    if (!window.supabase || !window.supabase.createClient) return null;
    var fromEmailLink = /[#&?](access_token|code|error_description)=/.test(location.href);
    _client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: fromEmailLink }
    });
    _client.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') showNewPassword(_client); });
    return _client;
  }

  function isTeacher(c) {
    return c.rpc('is_teacher').then(function (r) { return r.data === true; }, function () { return false; });
  }

  function showLogin(c, firstMessage) {
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.id = 'lms-login'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Đăng nhập giáo viên');
      ov.innerHTML =
        '<form class="lg-card" novalidate>' +
          '<div class="lg-brand"><img src="logo-wordmark.png" alt="gblearninghub" style="height:26px;width:auto;max-width:100%"></div>' +
          '<h1>Đăng nhập giáo viên</h1>' +
          '<p>Chỉ giáo viên mới xem và sửa được danh sách học viên.</p>' +
          '<label for="lg-email">Email</label>' +
          '<input id="lg-email" type="email" autocomplete="username" inputmode="email" required>' +
          '<label for="lg-pass">Mật khẩu</label>' +
          '<input id="lg-pass" type="password" autocomplete="current-password" required>' +
          '<div class="lg-error" role="alert"></div>' +
          '<button type="submit" class="lg-btn">Đăng nhập</button>' +
          '<button type="button" class="lg-link">Quên mật khẩu?</button>' +
          '<div class="lg-ok" role="status"></div>' +
        '</form>';
      document.body.appendChild(ov);
      var form = ov.querySelector('form'), err = ov.querySelector('.lg-error'), btn = ov.querySelector('.lg-btn');
      if (firstMessage) err.textContent = firstMessage;
      setTimeout(function () { var e = document.getElementById('lg-email'); if (e) e.focus(); }, 30);
      var okMsg = ov.querySelector('.lg-ok');
      ov.querySelector('.lg-link').addEventListener('click', function () {
        var email = document.getElementById('lg-email').value.trim();
        err.textContent = ''; okMsg.textContent = '';
        if (!email) { err.textContent = 'Nhập email vào ô Email trước, rồi bấm Quên mật khẩu.'; return; }
        c.auth.resetPasswordForEmail(email, { redirectTo: new URL('index.html', location.href).href }).then(function (res) {
          if (res.error) throw res.error;
          okMsg.textContent = 'Nếu email này đúng tài khoản giáo viên, link đặt lại mật khẩu đã được gửi. Kiểm tra hộp thư (cả thư rác).';
        }).catch(function (e) { err.textContent = friendlyError(e); });
      });
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var email = document.getElementById('lg-email').value.trim(), pass = document.getElementById('lg-pass').value;
        if (!email || !pass) { err.textContent = 'Nhập email và mật khẩu.'; return; }
        btn.disabled = true; btn.textContent = 'Đang đăng nhập...'; err.textContent = '';
        c.auth.signInWithPassword({ email: email, password: pass }).then(function (res) {
          if (res.error) throw res.error;
          return isTeacher(c).then(function (ok) {
            if (!ok) {
              return c.auth.signOut().then(function () { throw new Error('Tài khoản này chưa được cấp quyền giáo viên.'); });
            }
            ov.remove();
            resolve({ client: c, session: res.data.session });
          });
        }).catch(function (e) {
          err.textContent = friendlyError(e);
          btn.disabled = false; btn.textContent = 'Đăng nhập';
        });
      });
    });
  }

  function showNewPassword(c) {
    if (document.getElementById('lms-newpass')) return;
    var ov = document.createElement('div');
    ov.id = 'lms-newpass'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Đặt mật khẩu mới');
    ov.innerHTML =
      '<form class="lg-card" novalidate>' +
        '<h1>Đặt mật khẩu mới</h1>' +
        '<p>Nhập mật khẩu mới cho tài khoản giáo viên (ít nhất 8 ký tự).</p>' +
        '<label for="np-1">Mật khẩu mới</label>' +
        '<input id="np-1" type="password" autocomplete="new-password" required>' +
        '<label for="np-2">Nhập lại mật khẩu</label>' +
        '<input id="np-2" type="password" autocomplete="new-password" required>' +
        '<div class="lg-error" role="alert"></div>' +
        '<button type="submit" class="lg-btn">Lưu mật khẩu</button>' +
      '</form>';
    document.body.appendChild(ov);
    var form = ov.querySelector('form'), err = ov.querySelector('.lg-error'), btn = ov.querySelector('.lg-btn');
    setTimeout(function () { var e = document.getElementById('np-1'); if (e) e.focus(); }, 30);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var a = document.getElementById('np-1').value, b = document.getElementById('np-2').value;
      if (a.length < 8) { err.textContent = 'Mật khẩu cần ít nhất 8 ký tự.'; return; }
      if (a !== b) { err.textContent = 'Hai mật khẩu chưa giống nhau.'; return; }
      btn.disabled = true; btn.textContent = 'Đang lưu...'; err.textContent = '';
      c.auth.updateUser({ password: a }).then(function (res) {
        if (res.error) throw res.error;
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* bỏ qua */ }
        location.reload();
      }).catch(function (e) { err.textContent = friendlyError(e); btn.disabled = false; btn.textContent = 'Lưu mật khẩu'; });
    });
  }

  function requireTeacher() {
    var c = client();
    if (!c) return Promise.reject(new Error('Không tải được thư viện kết nối. Kiểm tra mạng rồi tải lại trang.'));
    return c.auth.getSession().then(function (r) {
      var session = r.data && r.data.session;
      if (!session) return showLogin(c);
      /* Nhớ kết quả kiểm tra quyền 30 phút trong tab này để khỏi gọi mạng mỗi lần mở trang (quyền thật vẫn do database kiểm tra) */
      var ck = 'lms_teacher_ok', uid = session.user && session.user.id;
      try { var m = JSON.parse(sessionStorage.getItem(ck) || 'null'); if (m && uid && m.u === uid && Date.now() - m.t < 30 * 60000) return { client: c, session: session }; } catch (e) {}
      return isTeacher(c).then(function (ok) {
        if (ok) { try { sessionStorage.setItem(ck, JSON.stringify({ u: uid, t: Date.now() })); } catch (e) {} return { client: c, session: session }; }
        return showLogin(c, 'Phiên đăng nhập đã hết hạn hoặc tài khoản chưa có quyền giáo viên. Đăng nhập lại.');
      });
    });
  }

  /* Kiểm tra im lặng (không hiện đăng nhập): có phiên giáo viên trên trình duyệt này không. Học sinh luôn nhận false. */
  function isTeacherNow() {
    var c = client();
    if (!c) return Promise.resolve(false);
    return c.auth.getSession().then(function (r) {
      return (r.data && r.data.session) ? isTeacher(c) : false;
    }, function () { return false; });
  }

  function signOut() {
    try { sessionStorage.removeItem('lms_teacher_ok'); localStorage.removeItem('gb_kho'); } catch (e) {}
    var c = client();
    var done = function () { location.reload(); };
    if (!c) return done();
    return c.auth.signOut().then(done, done);
  }

  /* ---------- Thanh điều hướng dùng chung ---------- */
  function initSidebar() {
    var nav = document.getElementById('lms-nav');
    if (!nav) return;
    var brand = nav.querySelector('.nav-brand');
    if (brand) {
      var full = brand.querySelector('img');
      if (full) full.classList.add('nav-brand-full');
    }
    /* Mobile: thanh nav trượt ẩn khi cuộn xuống, hiện lại khi cuộn lên (CSS: body.nav-hide trong lms-polish.css) */
    var mq = window.matchMedia('(max-width:640px)'), lastY = 0, acc = 0;
    document.addEventListener('scroll', function (e) {
      var m = e.target;
      if (!mq.matches || !m || m.tagName !== 'MAIN') return;
      var y = m.scrollTop, d = y - lastY; lastY = y;
      acc = (d > 0) === (acc > 0) ? acc + d : d;
      if (y < 60) document.body.classList.remove('nav-hide');
      else if (acc > 8) document.body.classList.add('nav-hide');
      else if (acc < -6) document.body.classList.remove('nav-hide');
    }, { passive: true, capture: true });
    var cur = nav.querySelector('[aria-current="page"]');
    if (cur) requestAnimationFrame(function () { nav.scrollLeft = cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2; });
    /* Chuyển tab thống nhất: tải trước trang khi chạm, báo ngay là đang chuyển (mục sáng lên + thanh tiến trình) */
    var warmed = {};
    function warm(a) {
      var u; try { u = new URL(a.href, location.href); } catch (e) { return; }
      if (u.origin !== location.origin || u.pathname === location.pathname || warmed[u.pathname]) return;
      warmed[u.pathname] = 1;
      try { fetch(u.pathname, { credentials: 'same-origin' }).catch(function () {}); } catch (e) {}
    }
    nav.addEventListener('pointerdown', function (e) { var a = e.target.closest('a[href]'); if (a) warm(a); }, { passive: true });
    nav.addEventListener('mouseover', function (e) { var a = e.target.closest('a[href]'); if (a && matchMedia('(hover:hover)').matches) warm(a); }, { passive: true });
    nav.addEventListener('click', function (e) {
      var a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
      var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
      if (u.origin !== location.origin || u.pathname === location.pathname) return; /* cùng trang (đổi hash): không hiện thanh */
      nav.querySelectorAll('a[aria-current]').forEach(function (n) { n.removeAttribute('aria-current'); });
      a.setAttribute('aria-current', 'page');
      document.documentElement.classList.add('lms-leaving');
    });
    window.addEventListener('pageshow', function () { document.documentElement.classList.remove('lms-leaving'); });
    var logout = document.getElementById('btn-logout');
    if (!logout) {
      var tools = document.querySelector('header .page-header-actions, header .header-tools');
      if (tools) {
        logout = document.createElement('button'); logout.id = 'btn-logout'; logout.type = 'button';
        logout.className = 'icon-btn'; logout.setAttribute('aria-label', 'Đăng xuất'); logout.title = 'Đăng xuất';
        logout.innerHTML = '<i data-lucide="log-out" class="w-5 h-5"></i>'; tools.appendChild(logout);
      }
    }
    if (logout && !logout.dataset.sidebarLogoutBound) {
      logout.dataset.sidebarLogoutBound = '1';
      logout.addEventListener('click', function () { if (window.LMS && LMS.signOut) LMS.signOut(); });
    }
  }

  /* ---------- Hộp chọn màu chủ đề ---------- */
  function initThemePopover() {
    var btn = document.getElementById('btn-theme');
    if (!btn) return;
    var PRESETS = [['Đen than (mặc định)', '#16181D'], ['Xanh ngọc', 183, 60], ['Xanh rêu', 146, 38], ['Tím', 262, 52],
                   ['Hồng', 335, 58], ['Cam san hô', 14, 72], ['Hổ phách', 38, 80], ['Xanh navy', 219, 60]]
      .map(function (p) { return { name: p[0], hex: typeof p[1] === 'string' ? p[1] : hexFor(p[1], p[2]) }; });
    var pop = document.createElement('div');
    pop.id = 'theme-pop'; pop.hidden = true;
    pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Tùy chỉnh màu chủ đề');
    pop.innerHTML = '<div class="tp-title">Màu chủ đề</div><div class="tp-note">Cả trang đổi theo màu bạn chọn.</div><div class="tp-grid"></div>' +
      '<label class="tp-custom"><span>Màu tùy chọn</span><input type="color" id="tp-input" aria-label="Chọn màu chủ đề tùy ý"></label>' +
      '<button type="button" class="tp-reset">Về mặc định</button>' +
      '<button type="button" class="tp-logout">Đăng xuất</button>';
    document.body.appendChild(pop);
    var grid = pop.querySelector('.tp-grid'), input = pop.querySelector('#tp-input');
    PRESETS.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tp-sw'; b.dataset.c = c.hex; b.setAttribute('aria-label', c.name);
      b.innerHTML = '<span style="background:' + c.hex + '"></span>';
      b.addEventListener('click', function () { choose(c.hex); });
      grid.appendChild(b);
    });
    function mark(c) {
      grid.querySelectorAll('.tp-sw').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.c.toLowerCase() === c.toLowerCase() ? 'true' : 'false'); });
      input.value = /^#[0-9a-f]{6}$/i.test(c) ? c : DEF;
    }
    function choose(c) { applyTheme(c); saveTheme(c); mark(c); }
    input.addEventListener('input', function () { choose(input.value); });
    pop.querySelector('.tp-reset').addEventListener('click', function () { choose(DEF); });
    pop.querySelector('.tp-logout').addEventListener('click', signOut);
    function place() {
      var r = btn.getBoundingClientRect(), w = Math.min(320, window.innerWidth - 24);
      pop.style.top = (r.bottom + 8) + 'px';
      pop.style.left = Math.min(Math.max(12, r.right - w), window.innerWidth - w - 12) + 'px';
    }
    function open() { mark(getTheme()); pop.hidden = false; place(); btn.setAttribute('aria-expanded', 'true'); }
    function close() { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    btn.addEventListener('click', function () { pop.hidden ? open() : close(); });
    document.addEventListener('click', function (e) { if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { close(); btn.focus(); } });
    window.addEventListener('resize', function () { if (!pop.hidden) place(); });
  }
  /* Trang quản lý: mở xong thì tải sẵn các trang trong menu, để bấm mục nào cũng nhanh như nhau.
     GitHub cho trình duyệt giữ file 10 phút, nên mỗi trang tải sẵn lại sau 8 phút. Bật tiết kiệm dữ liệu thì bỏ qua */
  function warmPages() {
    var items = window.LMS_NAV_ITEMS, cn = navigator.connection;
    if (!items || cn && cn.saveData) return;
    var KEY = 'gb_warm', at = {}; try { at = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) {}
    if (!sessionStorage.getItem('lms_teacher_ok')) return;
    var here = location.pathname.split('/').pop() || 'index.html', seen = {};
    document.querySelectorAll('script[src],link[rel=stylesheet][href]').forEach(function (e) { seen[(e.getAttribute('src') || e.getAttribute('href'))] = 1; });
    var get = function (u) { return fetch(u, { credentials: 'same-origin', priority: 'low' }).then(function (r) { return r.ok ? r.text() : ''; }); };
    var pages = items.map(function (x) { return x[0].split('#')[0]; }).concat('class.html').filter(function (p, i, a) { return p !== here && a.indexOf(p) === i && Date.now() - (at[p] || 0) > 8 * 60000; });
    pages.reduce(function (w, p) { return w.then(function () { return get(p); }).then(function (h) {
      if (!h) return;
      at[p] = Date.now(); try { sessionStorage.setItem(KEY, JSON.stringify(at)); } catch (e) {}
      var fs = (h.match(/(?:src|href)="[\w-]+\.(?:js|css)\?v=\d+"/g) || []).map(function (s) { return s.split('"')[1]; }).filter(function (f) { return !seen[f] && (seen[f] = 1); });
      return Promise.all(fs.map(get));
    }); }, Promise.resolve()).catch(function () {});
  }
  function initLmsChrome() { initSidebar(); initThemePopover(); setTimeout(warmPages, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initLmsChrome);
  else initLmsChrome();

  /* ---------- Đường dẫn học liệu & mã học sinh ---------- */
  var SITE_BASE = 'https://gb-learninghub.github.io/workspace/';
  /* Tên không dấu, chữ thường, nối bằng gạch ngang: "Unit 4 - Đọc hiểu" -> "unit-4-doc-hieu" */
  function slug(v) {
    return String(v == null ? '' : v).toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  /* Gắn ?s=<mã học sinh> vào link bài của trang LMS. Link ngoài (Drive...) giữ nguyên để không lộ mã. */
  /* đường dẫn của bài, bỏ phần sau dấu ?; đề soạn trong Học liệu (soan/de-mock.html?d=16) mang số đề vào tên: soan/de-16-mock.html */
  function paperPath(u) {
    u = String(u || ''); var d = /[?&]d=(\d+)/.exec(u), p = u.replace(/[?#].*$/, '');
    return d && /(^|\/)soan\//.test(p) ? p.replace(/-(mock|practice|inclass)(?=\.html$)/, '-' + d[1] + '-$1') : p;
  }
  function withStudent(u, code) {
    if (!u || !code) return u;
    try {
      var x = new URL(u, location.href);
      if (x.host !== 'gb-learninghub.github.io' && x.host !== location.host) return u;
      x.searchParams.set('s', code);
      return x.href;
    } catch (e) { return u; }
  }
  /* Trang bài của học sinh gọi: LMS.studentGate().then(function (s) { /* s.code, s.name *\/ ... })
     Có ?s=mã hợp lệ thì cho làm ngay; thiếu hoặc sai mã thì hiện ô nhập mã, chưa cho làm. */
  function studentGate() {
    var c = client();
    if (!c) return Promise.reject(new Error('Không tải được thư viện kết nối. Kiểm tra mạng rồi tải lại trang.'));
    var fromUrl = (new URLSearchParams(location.search).get('s') || '').trim();
    function verify(code) {
      return c.rpc('student_portal', { p_student_code: code }).then(function (r) {
        if (r.error) throw r.error;
        try { var u = new URL(location.href); u.searchParams.set('s', code); history.replaceState(null, '', u.href); } catch (e) { /* bỏ qua */ }
        return { code: code, name: (r.data && r.data.student_name) || '' };
      });
    }
    function msgOf(e) { return /student_not_found/.test((e && e.message) || '') ? 'Mã chưa đúng hoặc đã bị tạm ngưng. Hỏi lại giáo viên để lấy mã.' : friendlyError(e); }
    function prompt(first) {
      return new Promise(function (resolve) {
        if (!document.getElementById('lms-gate-css')) {
          var st = document.createElement('style'); st.id = 'lms-gate-css';
          st.textContent = '#lms-gate{position:fixed;inset:0;z-index:400;display:flex;align-items:center;justify-content:center;padding:16px;background:#fff}' +
            '#lms-gate .gt-card{width:100%;max-width:380px}#lms-gate h1{font-size:1.25rem;font-weight:800;color:var(--t-ink,#1B1D22);margin:0 0 6px}' +
            '#lms-gate p{color:var(--t-muted,#475569);font-size:.9375rem;margin:0 0 14px}' +
            '#lms-gate input{width:100%;min-height:48px;font-size:1.125rem;letter-spacing:.12em;text-align:center;border:1px solid var(--t-line,#cbd5e1);border-radius:12px;padding:0 12px}' +
            '#lms-gate .gt-err{min-height:22px;margin-top:8px;font-size:.875rem;color:#be123c}' +
            '#lms-gate button{width:100%;min-height:48px;margin-top:10px;border:0;border-radius:9999px;background:var(--t-primary,#16181D);color:#fff;font-weight:700;font-size:1rem;cursor:pointer}' +
            '#lms-gate button:disabled{opacity:.6}';
          document.head.appendChild(st);
        }
        var o = document.createElement('div'); o.id = 'lms-gate'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Nhập mã học sinh');
        o.innerHTML = '<form class="gt-card" novalidate><h1>Nhập mã học sinh</h1><p>Nhập mã giáo viên đã gửi để bài làm được ghi đúng tên bạn.</p>' +
          '<input type="text" inputmode="numeric" autocomplete="off" autocapitalize="off" aria-label="Mã học sinh"><div class="gt-err" role="alert"></div><button type="submit">Bắt đầu</button></form>';
        document.body.appendChild(o);
        var f = o.querySelector('form'), inp = o.querySelector('input'), err = o.querySelector('.gt-err'), btn = o.querySelector('button');
        err.textContent = first || ''; setTimeout(function () { inp.focus(); }, 30);
        f.addEventListener('submit', function (ev) {
          ev.preventDefault();
          var v = inp.value.trim();
          if (!v) { err.textContent = 'Nhập mã học sinh.'; return; }
          btn.disabled = true; btn.textContent = 'Đang kiểm tra...'; err.textContent = '';
          verify(v).then(function (res) { o.remove(); resolve(res); }, function (e) {
            err.textContent = msgOf(e); btn.disabled = false; btn.textContent = 'Bắt đầu';
          });
        });
      });
    }
    if (!fromUrl) return prompt('');
    return verify(fromUrl).catch(function (e) { return prompt(msgOf(e)); });
  }


  /* ---------- Điểm mục tiêu: quy đổi và tiến độ (dùng chung giáo viên + học viên) ---------- */
  var KINDS = {
    ielts: ['overall', 'listening', 'reading', 'writing', 'speaking'],
    toeic: ['overall', 'listening', 'reading'],
    ac12: ['dgnl', 'thpt']
  };
  var KIND_LABEL = { overall: 'Overall', listening: 'Listening', reading: 'Reading', writing: 'Writing', speaking: 'Speaking', dgnl: 'ĐGNL', thpt: 'TN THPT' };
  var KIND_SHORT = { listening: 'L', reading: 'R', writing: 'W', speaking: 'S' };
  var BAND_L = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1]];
  var BAND_R = [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1]];
  function lookup(tab, raw) { for (var i = 0; i < tab.length; i++) if (raw >= tab[i][0]) return tab[i][1]; return 0; }
  /* Đổi số câu đúng (v/n) thành điểm theo chương trình. Trả null nếu kỹ năng không chấm tự động. */
  function convert(program, kind, v, n) {
    v = Number(v); n = Number(n);
    if (!isFinite(v) || !(n > 0)) return null;
    if (program === 'ielts' && (kind === 'listening' || kind === 'reading')) return lookup(kind === 'listening' ? BAND_L : BAND_R, Math.round(v / n * 40));
    if (program === 'toeic' && (kind === 'listening' || kind === 'reading')) return v <= 0 ? 5 : Math.min(495, Math.max(5, Math.round(v / n * 495 / 5) * 5));
    if (program === 'ac12') { var tot = kind === 'thpt' ? 40 : 30; return n === tot ? v : Math.round(v / n * tot); } /* số câu đúng: TN THPT 40 câu, ĐGNL 30 câu */
    return null;
  }
  function fmtScore(program, kind, v) {
    if (v == null || !isFinite(v)) return '–';
    if (program === 'ielts') return Number(v).toFixed(1);
    if (program === 'ac12') return String(Math.round(v));
    return String(Math.round(v * 10) / 10);
  }
  /* scores: [{kind, v, n, at, manual}] -> danh sách điểm đã quy đổi theo thời gian, sắp tăng dần */
  function series(program, kind, scores) {
    var out = [];
    (scores || []).forEach(function (r) {
      if (r.kind !== kind) return;
      var val = r.manual ? Number(r.v) : convert(program, kind, r.v, r.n);
      if (val == null || !isFinite(val)) return;
      out.push({ v: val, at: new Date(r.at).getTime() || 0 });
    });
    return out.sort(function (a, b) { return a.at - b.at; });
  }
  function ieltsRound(x) { return Math.round(x * 2) / 2; }
  /* Trả về [{kind, label, baseline, current, target, pct}] theo thứ tự KINDS[program] */
  function targets(program, tg, scores) {
    var list = KINDS[program]; if (!list) return [];
    var tgMap = {}; (tg || []).forEach(function (t) { tgMap[t.kind] = t; });
    var rows = {};
    list.forEach(function (k) {
      if (k === 'overall') return;
      var se = series(program, k, scores), t = tgMap[k] || {};
      rows[k] = { kind: k, label: KIND_LABEL[k], baseline: t.baseline != null ? Number(t.baseline) : (se.length ? se[0].v : null), current: se.length ? se[se.length - 1].v : null, target: t.target != null ? Number(t.target) : null };
    });
    if (list.indexOf('overall') >= 0) {
      var skills = list.filter(function (k) { return k !== 'overall'; }), t0 = tgMap.overall || {};
      var all = function (f) { var vs = skills.map(function (k) { return rows[k][f]; }); return vs.every(function (x) { return x != null; }) ? vs : null; };
      var avg = function (vs) { var m = vs.reduce(function (a, b) { return a + b; }, 0) / vs.length; return program === 'ielts' ? ieltsRound(m) : (program === 'toeic' ? vs.reduce(function (a, b) { return a + b; }, 0) : m); };
      var cv = all('current'), bv = all('baseline');
      rows.overall = { kind: 'overall', label: 'Overall', baseline: t0.baseline != null ? Number(t0.baseline) : (bv ? avg(bv) : null), current: cv ? avg(cv) : null, target: t0.target != null ? Number(t0.target) : null };
    }
    return list.map(function (k) { var r = rows[k]; r.pct = progress(r.baseline, r.current, r.target); return r; });
  }
  /* Progress = (Current - Baseline) / (Target - Baseline), giới hạn 0-100, null nếu thiếu số liệu */
  function progress(b, c, t) {
    if (b == null || c == null || t == null) return null;
    if (c < b) return 0;
    if (t === b) return c >= t ? 100 : 0;
    return Math.max(0, Math.min(100, Math.round((c - b) / (t - b) * 100)));
  }
  function contentProgress(objs) {
    var total = (objs || []).length, done = (objs || []).filter(function (o) { return o.done; }).length;
    return { total: total, done: done, pct: total ? Math.round(done / total * 100) : null };
  }
  function programOf(code) {
    code = String(code || '').toUpperCase();
    if (code.indexOf('AC12') === 0) return 'ac12'; if (code.indexOf('IE') === 0) return 'ielts'; if (code.indexOf('TO') === 0) return 'toeic'; if (code.indexOf('GT') === 0) return 'comm'; return 'gs';
  }

  /* số tiền viết gọn cho trang quản lý (Bảo yêu cầu 27/12/2026): 350K, 2,5M, 1,2B, tối đa ba số lẻ; ô nhập vẫn là số đầy đủ, trang học viên, phụ huynh vẫn ghi đ */
  function money(n) {
    n = Number(n || 0); var a = Math.abs(n), i = a >= 999999500 ? 0 : a >= 999999.5 ? 1 : a >= 1000 ? 2 : 3;
    return (n / [1e9, 1e6, 1e3, 1][i]).toLocaleString('vi-VN', { maximumFractionDigits: 3 }) + ['B', 'M', 'K', ''][i];
  }

  window.LMS = {
    money: money,
    pushBack: pushBack, popBack: popBack,
    score: { KINDS: KINDS, KIND_LABEL: KIND_LABEL, KIND_SHORT: KIND_SHORT, convert: convert, fmt: fmtScore, targets: targets, progress: progress, contentProgress: contentProgress, programOf: programOf },
    isTeacherNow: isTeacherNow, siteBase: SITE_BASE, slug: slug, withStudent: withStudent, paperPath: paperPath, studentGate: studentGate,
    client: client, requireTeacher: requireTeacher, signOut: signOut,
    esc: esc, toast: toast, friendlyError: friendlyError, confirm: confirmBox, alert: alertBox, modal: modal,
    theme: { apply: applyTheme, get: getTheme, DEF: DEF }
  };
})();

/* Desktop: chữ trong các khung thẳng hàng với chữ ở header; viền khung thò ra ngoài lề bằng đúng border+padding trái của khung. */
(function () {
  'use strict';
  var mq = window.matchMedia('(min-width:1024px)'), busy = false, tmr = null;
  function visible(e) { var c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && c.position !== 'fixed' && c.position !== 'absolute' && e.offsetWidth > 0; }
  function bordered(e) { var c = getComputedStyle(e); return (parseFloat(c.borderLeftWidth) || 0) > 0 && c.borderLeftStyle !== 'none'; }
  function filled(e) { var bg = getComputedStyle(e).backgroundColor; return !!bg && bg !== 'transparent' && !/rgba\(\s*\d+,\s*\d+,\s*\d+,\s*0\s*\)/.test(bg); }
  function big(e) { return e.offsetWidth >= 120 && e.offsetHeight >= 60; }
  function find(e, depth, test) {
    if (!visible(e)) return null;
    if (big(e) && test(e)) return e;
    if (depth >= 2) return null;
    for (var i = 0; i < e.children.length; i++) { var f = find(e.children[i], depth + 1, test); if (f) return f; }
    return null;
  }
  function frameOf(e) { return find(e, 0, bordered) || find(e, 0, filled); }
  function apply() {
    var main = document.querySelector('body>main');
    if (!main || !document.querySelector('body>header') || document.body.classList.contains('student-dashboard-view') || document.getElementById('lms-nav')) return; /* trang quản lý: lề đặt sẵn ở cuối lms-polish.css, không dịch khung sau khi mở trang */
    busy = true;
    var kids = [];
    Array.prototype.forEach.call(main.children, function (e) {
      if (e.tagName === 'SCRIPT' || e.tagName === 'STYLE') return;
      if (/^view-/.test(e.id) && !bordered(e)) Array.prototype.forEach.call(e.children, function (x) { kids.push(x); }); else kids.push(e);
    });
    var all = Array.prototype.slice.call(main.querySelectorAll('[data-hang]'));
    all.forEach(function (e) { e.style.removeProperty('margin-left'); e.style.removeProperty('margin-right'); e.removeAttribute('data-hang'); });
    if (mq.matches) {
      var work = [];
      kids.forEach(function (e) {
        if (!visible(e)) return;
        var f = frameOf(e); if (!f) return;
        var fc = getComputedStyle(f), ec = getComputedStyle(e);
        var hang = (parseFloat(fc.borderLeftWidth) || 0) + (parseFloat(fc.paddingLeft) || 0);
        if (e !== f) hang += (parseFloat(ec.paddingLeft) || 0) + (parseFloat(ec.borderLeftWidth) || 0);
        if (hang > 0 && hang < 60) work.push([e, hang, parseFloat(ec.marginLeft) || 0]);
      });
      work.forEach(function (w) { w[0].setAttribute('data-hang', '1'); w[0].style.setProperty('margin-left', (w[2] - w[1]) + 'px', 'important'); w[0].style.setProperty('margin-right', (-w[1]) + 'px', 'important'); });
    }
    setTimeout(function () { busy = false; }, 0);
  }
  function later() { if (busy) return; clearTimeout(tmr); tmr = setTimeout(apply, 80); }
  /* Chạy ngay trong cùng khung hình (trước khi vẽ) để trang không bị nhảy: co lại rồi bung ra */
  var pending = false;
  function soon() { if (pending || busy) return; pending = true; Promise.resolve().then(function () { pending = false; apply(); }); }
  window.addEventListener('resize', later);
  if (mq.addEventListener) mq.addEventListener('change', later);
  document.addEventListener('DOMContentLoaded', function () {
    apply(); setTimeout(apply, 600); setTimeout(apply, 1800);
    var m = document.querySelector('body>main');
    if (m && window.MutationObserver) new MutationObserver(soon).observe(m, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  });
})();
/* Thanh trượt tự ẩn: chỉ hiện khi đang cuộn, ẩn sau khoảng 1 giây */
(function () {
  if (window.__autoSb) return; window.__autoSb = true;
  var st = document.createElement('style');
  st.textContent = '*{scrollbar-width:thin;scrollbar-color:transparent transparent!important}*::-webkit-scrollbar{width:7px;height:7px;background:transparent!important}*::-webkit-scrollbar-track{background:transparent!important}*::-webkit-scrollbar-thumb{background:transparent!important;border-radius:8px;transition:background-color .3s ease}[data-sb]{scrollbar-color:#c3cad4 transparent!important}[data-sb]::-webkit-scrollbar-thumb{background:#c3cad4!important}';
  document.head.appendChild(st);
  var timers = new WeakMap();
  document.addEventListener('scroll', function (e) {
    var el = e.target === document ? document.documentElement : e.target;
    if (!el || !el.setAttribute) return;
    el.setAttribute('data-sb', '1');
    clearTimeout(timers.get(el));
    timers.set(el, setTimeout(function () { el.removeAttribute('data-sb'); }, 900));
  }, true);
})();

/* Hiện trang một lần sau khi font tải xong và DOM ngừng thay đổi 220ms (tối đa 1.2s) */
(function () {
  var root = document.documentElement, done = false, t, hard;
  function go() { if (done) return; done = true; if (mo) mo.disconnect(); clearTimeout(t); clearTimeout(hard); root.classList.add('gb-ready'); }
  var mo = null;
  function quiet() { clearTimeout(t); t = setTimeout(go, 220); }
  function start() {
    if (done) return;
    mo = new MutationObserver(quiet);
    mo.observe(document.body, { childList: true, subtree: true });
    quiet();
  }
  try { if (sessionStorage.getItem('gb-seen')) { root.classList.add('gb-ready'); done = true; } else sessionStorage.setItem('gb-seen', '1'); } catch (e) {}
  if (done) return;
  hard = setTimeout(go, 1200);
  var fr = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
  var ready = function () { fr.then(function () { if (document.body) start(); else document.addEventListener('DOMContentLoaded', start); }, go); };
  if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready);
})();

/* Số tiền ẩn mặc định: phần tử .mh hiện icon mắt, bấm vào để hiện số (bấm lại để ẩn) */
(function () {
  /* Cho bàn phím và trình đọc màn hình dùng được: role=button, Tab tới được, Enter hoặc Space để hiện/ẩn */
  function lab(m) {
    if (m.classList.contains('m-show')) { m.removeAttribute('aria-label'); m.setAttribute('aria-pressed', 'true'); }
    else { m.setAttribute('aria-label', 'Số tiền đang ẩn. Bấm để hiện'); m.setAttribute('aria-pressed', 'false'); }
  }
  function enh(m) {
    if (m.__mhA || m.closest('button,a')) return;
    m.__mhA = true; m.setAttribute('role', 'button'); m.tabIndex = 0; lab(m);
  }
  function scan(r) {
    if (r.classList && r.classList.contains('mh')) enh(r);
    if (r.querySelectorAll) Array.prototype.forEach.call(r.querySelectorAll('.mh'), enh);
  }
  function flip(m) { m.classList.toggle('m-show'); if (m.__mhA) lab(m); }
  document.addEventListener('click', function (e) {
    var m = e.target.closest('.mh'); if (!m) return;
    e.preventDefault(); e.stopPropagation();
    flip(m);
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var m = e.target.closest && e.target.closest('.mh'); if (!m || m !== e.target) return;
    e.preventDefault(); flip(m);
  });
  function start() {
    scan(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (x) { Array.prototype.forEach.call(x.addedNodes, function (n) { if (n.nodeType === 1) scan(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
