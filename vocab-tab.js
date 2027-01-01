/* gblearning: tab "Sổ từ vựng" trong student.html. Gọi GBVocabTab.mount(root, { c, code }). */
(function (w) {
  'use strict';
  var V = w.GBVocab, esc = V.esc, ST = {};
  var CSS = '.vnb{color:var(--t-ink,#1B1D22)}.vnb button{font:inherit;cursor:pointer}.vnb svg{width:18px;height:18px;flex:none}' +
    '.vnb-tb{display:flex;align-items:center;gap:6px;margin:0 0 8px}.vnb-search{flex:1;min-width:0;display:flex;align-items:center;gap:8px;height:38px;box-sizing:border-box;padding:0 12px;border:1px solid var(--t-border,#E6E4DF);border-radius:10px;background:#fff}.vnb-search svg{width:16px;height:16px}' +
    '.vnb-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;font-size:16px;min-height:0;height:36px}.vnb-ib{width:38px;height:38px;min-width:0;min-height:0;box-sizing:border-box;border-radius:10px;border:1px solid var(--t-border,#E6E4DF);background:#fff;color:#1B1D22;display:inline-flex;align-items:center;justify-content:center;flex:none;padding:0}.vnb .vnb-ib svg{width:16px;height:16px}' +
    '.vnb-ib.on{background:#16181D;border-color:#16181D;color:#fff}.vnb-chips{display:flex;gap:6px;align-items:center;margin-bottom:10px}.vnb .vf{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}.vnb .vf::-webkit-scrollbar{display:none}.vnb .vf>*{flex:1 0 auto}' +
    '.vnb .vsel{height:38px;box-sizing:border-box;padding:0 2px 0 12px;font-size:.8125rem}.vnb .vsel-b{font-size:.8125rem}' +
    '.vnb-chips .vnb-chip{height:38px;min-height:0;min-width:0;box-sizing:border-box;padding:0 12px;font-size:.8125rem;white-space:nowrap;font-variant-numeric:tabular-nums}' +
    '.vnb-search input,.vnb-search input:focus{box-shadow:none!important;border:0!important;outline:0!important;border-radius:0;padding:0;-webkit-appearance:none;appearance:none}.vnb-search:focus-within{border-color:#16181D}' +
    '@media (min-width:641px){.vnb-search input{font-size:.875rem!important}}' +
    '.vnb-chip{border:1px solid var(--t-border,#E6E4DF);background:#fff;border-radius:20px;min-height:40px;padding:0 14px;font-size:.875rem;font-weight:600;color:#596579}.vnb-chip.on{background:#16181D;border-color:#16181D;color:#fff}' +
    '.vnb-scroll{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}.vnb-scroll .vnb-pg{padding-bottom:0}.vnb-book,.vnb-2{height:100%}.vnb-scroll .vnb-pno{display:none}.vnb-nav{margin:8px 0 0!important}' +
    '.vnb-st{font-size:.8125rem;color:var(--t-muted,#818999);margin:2px 0 4px}.vnb-grp{font-size:.8125rem;font-weight:700;color:var(--t-muted,#818999);padding:14px 0 6px}' +
    '.vnb-row{display:flex;gap:10px;align-items:flex-start}.vnb-ck{width:26px;height:26px;margin-top:5px;border-radius:50%;border:1.5px solid #B9BDC6;background:#fff;color:transparent;display:inline-flex;align-items:center;justify-content:center;flex:none;padding:0}' +
    '.vnb-ck.on{background:#16181D;border-color:#16181D;color:#fff}.vnb-body{flex:1;min-width:0}.vnb-head{display:block;width:100%;border:0;background:transparent;padding:0;text-align:left;color:inherit;min-height:30px}' +
    '.vnb-hid{color:var(--t-muted,#818999);border:0;background:transparent;padding:0;text-align:left;min-height:30px}' +
    '.vnb-det .meta{color:var(--t-muted,#818999);font-size:.8125rem}.vnb-act{display:flex;gap:6px}' +
    '.vnb-sm{width:44px;height:44px;border-radius:10px;border:1px solid var(--t-border,#E6E4DF);background:#fff;color:#454B57;display:inline-flex;align-items:center;justify-content:center;padding:0;flex:none}' +
    '.vnb-edit{display:flex;gap:6px;flex-wrap:nowrap;align-items:center}.vnb-edit .vnb-btn{padding:0 14px;flex:none}.vnb-edit input{flex:1 1 auto;min-width:0;width:auto!important;box-sizing:border-box;height:44px;min-height:0!important}.vnb-edit .vnb-btn{height:44px;min-height:0}.vnb-edit input,.vnb-pn input,.vnb-pn textarea{width:100%;min-height:44px;padding:8px 12px;border:1px solid var(--t-border,#D9D6CF);border-radius:6px;font-size:16px;background:#fff;outline:0}' +
    '.vnb-pn{border:1px solid var(--t-border,#E6E4DF);border-radius:10px;padding:12px;margin:0 0 10px;display:flex;flex-direction:column;gap:8px}.vnb-pt{font-weight:700;font-size:.9375rem}.vnb-pn textarea{min-height:150px;resize:vertical;line-height:1.5}' +
    '.vnb-pa{display:flex;gap:8px;justify-content:flex-end;align-items:center}.vnb-btn{min-height:44px;padding:0 18px;border-radius:22px;border:1px solid var(--t-border,#D9D6CF);background:#fff;font-weight:600;color:#1B1D22}.vnb-btn.pri{background:#16181D;border-color:#16181D;color:#fff}' +
    '.vnb-hint{font-size:.875rem;color:#454B57}.vnb-err{font-size:.875rem;color:#B42318}.vnb-empty{padding:28px 4px;text-align:center;color:var(--t-muted,#818999);font-size:.9375rem;line-height:1.6}';


  var CSS2 = '.vnb-book{position:relative;perspective:1800px}.vnb-2{display:grid;grid-template-columns:1fr 1fr}' +
    '.vnb-pg{position:relative;box-sizing:border-box;height:100%;background:#fff;padding:0 0 30px;display:flex;flex-direction:column}' +
    '.vnb-2>.vnb-pg:first-child{padding-right:20px;border-right:1px solid #E6E4DF}.vnb-2>.vnb-pg:last-child{padding-left:20px}' +
    '.vnb-pg .vnb-grp{padding:8px 2px 0}.vnb-pno{position:absolute;bottom:4px;left:0;right:0;text-align:center;font-size:.75rem;color:#818999}' +
    '.vnb-leaf{position:absolute;top:0;bottom:0;left:0;right:0;transform-origin:left center;transform-style:preserve-3d;transition:transform .6s cubic-bezier(.4,.1,.2,1);pointer-events:none}.vnb-leaf.sp{left:50%}' +
    '.vnb-leaf.bwd{transform:rotateY(-180deg)}.vnb-leaf.fwd.go{transform:rotateY(-180deg)}.vnb-leaf.bwd.go{transform:none}' +
    '.vnb-face{position:absolute;top:0;bottom:0;left:0;right:0;background:#fff;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden}.vnb-face.b{transform:rotateY(180deg)}.vnb-leaf.sp .vnb-face.f .vnb-pg{padding-left:20px}.vnb-leaf.sp .vnb-face.b .vnb-pg{padding-right:20px;border-right:1px solid #E6E4DF}' +
    '.vnb-nav{display:flex;align-items:center;justify-content:center;gap:14px;margin:10px 0}.vnb-pi{font-size:.875rem;color:#596579;min-width:90px;text-align:center}.vnb-nav .vnb-sm[disabled]{opacity:.35}' +
    '@media (prefers-reduced-motion:reduce){.vnb-leaf{transition:none}}';
  var LV = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
  function injectCss() { V.uiCss(); if (document.getElementById('vnb-css')) return; var s = document.createElement('style'); s.id = 'vnb-css'; s.textContent = CSS + CSS2; document.head.appendChild(s); }
  function icons() { if (w.lucide) w.lucide.createIcons(); }
  function toast(m) { if (w.LMS && w.LMS.toast) w.LMS.toast(m); }
  function err(e) { return (w.LMS && w.LMS.friendlyError) ? w.LMS.friendlyError(e) : ((e && e.message) || 'Có lỗi xảy ra'); }
  function weekLabel(k) { var m = /^\d{4}-(\d{2})-(\d{2})/.exec(k || ''); return m ? 'Tuần ' + m[2] + '/' + m[1] : 'Khác'; }

  /* nghĩa đề xuất của giáo viên là nghĩa chính; nghĩa em tự ghi (nếu khác) nằm bên dưới */
  function ownOf(x) { return x.status === 'typed' && x.meaning && (!x.bank_meaning || V.key(x.meaning) !== V.key(x.bank_meaning)) ? x.meaning : ''; }
  function meanHtml(x) {
    var bm = x.bank_meaning, om = ownOf(x);
    if (!bm) return esc(x.meaning);
    return esc(bm) + (om ? '<div class="ve-sub">Nghĩa của bạn: ' + esc(om) + '</div>' : '');
  }
  function mount(root, o) {
    if (!root) return;
    injectCss();
    var st = ST[o.code] || (ST[o.code] = { items: null, q: '', f: 'all', pos: '', topic: '', kind: '', sort: 'new', group: 'week', hide: 'off', reveal: {}, pop: null, edit: null, panel: null, busy: false, msg: '' });
    var api = V.api(o.c, o.code), hintTimer = null, flipping = false;

    root.innerHTML = '<div class="vnb"><div class="vnb-bar"></div><div class="vnb-pn-wrap"></div><div class="vnb-list"></div></div>';
    var bar = root.querySelector('.vnb-bar'), pnw = root.querySelector('.vnb-pn-wrap'), list = root.querySelector('.vnb-list');

    function posOf(x) { return x.pos; }
    function topicOf(x) { return x.topic; }
    function view() {
      var q = V.key(st.q);
      var L = (st.items || []).filter(function (x) {
        if (st.f === 'no' && x.learned) return false;
        if (st.f === 'yes' && !x.learned) return false;
        if (st.f === 'wait' && x.bank_meaning) return false; /* chờ nghĩa = giáo viên chưa có nghĩa đề xuất (nghĩa em tự gõ không tính) */
        if (st.kind === 'phrase' && (x.kind || 'word') === 'word') return false;
        if (st.kind === 'word' && (x.kind || 'word') !== 'word') return false;
        if (!V.match(x, st.pos, st.topic, posOf, topicOf)) return false;
        return !q || V.key(x.word).indexOf(q) > -1 || V.key(x.meaning || '').indexOf(q) > -1 || V.key(x.topic || '').indexOf(q) > -1 || V.key(x.word_forms || '').indexOf(q) > -1;
      });
      var cmp = st.sort === 'az' ? function (a, b) { return V.key(a.word) < V.key(b.word) ? -1 : 1; }
        : st.sort === 'lv' ? function (a, b) { return (LV[a.level] || 9) - (LV[b.level] || 9) || (V.key(a.word) < V.key(b.word) ? -1 : 1); }
        : st.sort === 'seen' ? function (a, b) { return (b.seen - a.seen) || (V.key(a.word) < V.key(b.word) ? -1 : 1); }
        : function (a, b) { return (a.week < b.week ? 1 : a.week > b.week ? -1 : 0) || (b.id - a.id); };
      return L.sort(cmp);
    }

    function renderBar() {
      var it = st.items || [], n = function (fn) { return it.filter(fn).length; };
      var cnt = { all: it.length, no: n(function (x) { return !x.learned; }), yes: n(function (x) { return x.learned; }), wait: n(function (x) { return !x.bank_meaning; }) };
      var stat = V.select('data-vnb-sel="f" aria-label="Lọc theo đã thuộc hay chưa"', 'Trạng thái', [['all', 'Tất cả', cnt.all], ['no', 'Chưa thuộc', cnt.no], ['yes', 'Đã thuộc', cnt.yes], ['wait', 'Chờ nghĩa', cnt.wait]], st.f);
      var fo = V.filterOpts(it, posOf, topicOf);
      if (!fo.has('pos', st.pos)) st.pos = '';
      if (!fo.has('topic', st.topic)) st.topic = '';
      var nPh = n(function (x) { return (x.kind || 'word') !== 'word'; });
      if (!nPh) st.kind = '';
      var kindDrop = nPh ? V.select('data-vnb-sel="kind" aria-label="Lọc từ đơn hoặc cụm từ"', 'Mục', [['', 'Tất cả', it.length], ['word', 'Từ đơn', it.length - nPh], ['phrase', 'Cụm từ', nPh]], st.kind) : '';
      var drops = kindDrop + V.select('data-vnb-sel="pos" aria-label="Lọc theo từ loại"', 'Từ loại', fo.pos, st.pos) + V.select('data-vnb-sel="topic" aria-label="Lọc theo chủ đề"', 'Chủ đề', fo.topic, st.topic) + stat +
        V.select('data-vnb-sel="order" aria-label="Cách xếp từ"', 'Xếp', [['week:new', 'Theo tuần'], ['topic:new', 'Theo chủ đề'], ['none:az', 'A đến Z'], ['none:lv', 'Dễ đến khó'], ['none:seen', 'Gặp nhiều nhất']], st.group + ':' + st.sort) +
        V.select('data-vnb-sel="hide" aria-label="Ẩn nghĩa hoặc ẩn từ để tự kiểm tra"', 'Tự kiểm', [['off', 'Tắt'], ['meaning', 'Ẩn nghĩa'], ['word', 'Ẩn từ']], st.hide);
      var focus = document.activeElement && document.activeElement.matches && document.activeElement.matches('[data-vnb-q]');
      var ch0 = bar.querySelector('.vnb-chips'), left = ch0 ? ch0.scrollLeft : 0;
      bar.innerHTML = '<div class="vnb-tb"><label class="vnb-search"><i data-lucide="search"></i><input type="search" data-vnb-q placeholder="Tìm từ hoặc nghĩa" value="' + esc(st.q) + '" aria-label="Tìm từ"></label></div>' +
        '<div class="vf vnb-chips">' + drops + '</div>' +
        '<div class="vnb-acts"><button type="button" class="vnb-tx" data-vnb="add">Thêm từ</button><button type="button" class="vnb-tx" data-vnb="export">Chép sổ</button></div>';
      bar.querySelector('.vnb-chips').scrollLeft = left;
      icons();
      if (focus) { var i = bar.querySelector('[data-vnb-q]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
    }

    function rowHtml(x) {
      var hiddenMean = st.hide === 'meaning' && !st.reveal[x.id] && x.meaning, hiddenWord = st.hide === 'word' && !st.reveal[x.id];
      var au = 'data-vnb="say" data-id="' + x.id + '"', tap = !hiddenMean && !hiddenWord;
      var mean = !x.meaning ? V.pill('chờ nghĩa', 'warn')
        : hiddenMean ? '<button type="button" class="vnb-hid" data-vnb="reveal" data-id="' + x.id + '">Chạm để hiện nghĩa</button>'
          : meanHtml(x);
      var top = hiddenWord ? '<div class="ve-top"><button type="button" class="vnb-hid" data-vnb="reveal" data-id="' + x.id + '">Chạm để hiện từ</button><button type="button" class="ve-au" ' + au + ' aria-label="Phát âm"><i data-lucide="volume-2"></i></button></div>'
        : V.entryTop({ word: x.word, pos: x.pos, ipa: x.ipa, au: au });
      return '<div class="vnb-row ve' + (tap ? ' tap' : '') + (st.pop === x.id ? ' on' : '') + '"' + (tap ? ' data-vnb="open" data-id="' + x.id + '" role="button" tabindex="0" aria-haspopup="dialog" aria-label="Xem đầy đủ từ ' + esc(x.word) + '"' : '') + '>' +
        '<button type="button" class="vnb-ck' + (x.learned ? ' on' : '') + '" data-vnb="learn" data-id="' + x.id + '" aria-label="' + (x.learned ? 'Bỏ đánh dấu đã thuộc' : 'Đánh dấu đã thuộc') + '" aria-pressed="' + (x.learned ? 'true' : 'false') + '"><i data-lucide="check"></i></button>' +
        '<div class="vnb-body">' + top + V.entryRow2(mean, x.topic) + '</div></div>';
    }
    /* Pop up bản đầy đủ của từ: ví dụ, định nghĩa, ghi chú, sửa nghĩa, đánh dấu thuộc, xóa */
    function popHtml(x) {
      var ed = st.edit && st.edit.id === x.id;
      var actions = ed ? '' : '<button type="button" class="' + (x.learned ? '' : 'pri') + '" data-vnb="learn" data-id="' + x.id + '"><i data-lucide="check"></i>' + (x.learned ? 'Bỏ đánh dấu thuộc' : 'Đã thuộc') + '</button>' +
        (x.source === 'self' ? '<button type="button" class="del" data-vnb="del" data-id="' + x.id + '"><i data-lucide="trash-2"></i>Xóa từ</button>' : '');
      var edit = ed ? '<div class="vnb-edit" style="margin-top:18px"><input data-vnb-edit value="' + esc(x.status === 'typed' ? x.meaning : '') + '" placeholder="Nghĩa tiếng Việt của em" aria-label="Nghĩa tiếng Việt"><button type="button" class="vnb-btn pri" data-vnb="edit-save" data-id="' + x.id + '">Lưu</button><button type="button" class="vnb-btn" data-vnb="edit-cancel">Hủy</button></div>' : '';
      return '<div class="vnb">' + V.fullHtml({ word: x.word, pos: x.pos, ipa: x.ipa, topic: x.topic, au: 'data-vnb="say" data-id="' + x.id + '"',
        mean: x.meaning ? meanHtml(x) : V.pill('chờ nghĩa', 'warn'), def: x.definition, ex: x.example, co: V.collHtml(x.collocations), note: x.note,
        forms: V.formsHtml(x.word_forms, function (f) { var y = V.findForm(st.items || [], f, function (z) { return z.word; }, function (z) { return z.pos; }); return y && y.id !== x.id ? { attr: 'data-vnb="open" data-id="' + y.id + '"', meaning: y.meaning || '' } : null; },
          V.wordFamily(x, st.items || [], function (z) { return z.word; }, function (z) { return z.pos; }).map(function (y) { return { w: y.word, p: V.posShort(y.pos), m: y.meaning || '', attr: 'data-vnb="open" data-id="' + y.id + '"' }; })),
        meta: (x.level ? 'Cấp độ ' + esc(x.level) + ' · ' : '') + (x.source === 'lesson' ? 'Từ bài học' : 'Em tự thêm') + ' · gặp ' + x.seen + ' lần',
        edit: ed ? '' : 'data-vnb="edit" data-id="' + x.id + '" aria-label="Sửa nghĩa" title="Sửa nghĩa"', extra: edit, actions: actions }) + '</div>';
    }
    function openPop(x) {
      st.pop = x.id; st.edit = null;
      V.modal(popHtml(x), { onClick: onClick, onKey: onKey, onClose: function () { st.pop = null; st.edit = null; renderList(); } });
      renderList();
    }
    function refreshPop() { var m = V.modalOpen(), x = st.pop && byId(st.pop); if (m && x) m.set(popHtml(x)); else if (m && st.pop) V.closeModal(); }
    function popInput() { return document.querySelector('.vm [data-vnb-edit]'); }

    function spread() { return root.clientWidth >= 820; }
    function grpOf(x) { return st.group === 'week' ? weekLabel(x.week) : st.group === 'topic' ? (x.topic || 'Chưa có chủ đề') : ''; }
    /* Mỗi trang vừa khít chiều cao màn hình, xem tiếp thì bấm qua trang, không cuộn (Bảo yêu cầu 28/12/2026).
       room: chỗ còn lại cho danh sách, đã trừ hàng số trang; sizes: đo chiều cao thật của từng từ, tên nhóm */
    var MIN_H = 240;
    function scrollParent(el) {
      for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) { var o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p; }
      return document.scrollingElement || document.documentElement;
    }
    function room() {
      list.innerHTML = '<div class="vnb-scroll" style="height:' + MIN_H + 'px"></div><div class="vnb-nav"><button type="button" class="vnb-sm"></button></div>';
      var sc = list.firstChild, nav = list.lastChild, doc = document.documentElement, r = sc.getBoundingClientRect();
      var k = (r.height / sc.offsetHeight) || 1, z = parseFloat(doc.style.zoom) || 1; /* lms-fit.js thu nhỏ cả trang trên cửa sổ hẹp */
      var h = Math.floor(w.innerHeight / z - (r.top + (w.scrollY || 0)) / k - nav.offsetHeight - 8 - 12);
      sc.style.height = Math.max(MIN_H, h) + 'px';
      var anc = scrollParent(root), over = anc ? anc.scrollHeight - anc.clientHeight : 0;
      return Math.max(MIN_H, over > 0 ? h - over : h);
    }
    function sizes(L) {
      var hide = st.hide, one = function () {
        var last = null, h = L.map(function (x) { var g = grpOf(x), t = g && g !== last ? '<div class="vnb-grp">' + esc(g) + '</div>' : ''; last = g; return t + rowHtml(x); }).join('');
        var pgx = '<div class="vnb-pg" style="height:auto">' + h + '</div>';
        list.innerHTML = '<div style="position:relative;height:0;overflow:hidden;visibility:hidden">' + (spread() ? '<div class="vnb-2">' + pgx + '<div class="vnb-pg"></div></div>' : pgx) + '</div>';
        var k = (list.getBoundingClientRect().width / list.offsetWidth) || 1, o = { row: [], grp: 0, gap: 0 };
        [].forEach.call(list.querySelector('.vnb-pg').children, function (e) {
          var v = e.getBoundingClientRect().height / k;
          if (e.className === 'vnb-grp') { o.grp = Math.max(o.grp, v); o.gap = Math.max(o.gap, parseFloat(getComputedStyle(e).marginTop) || 0); } else o.row.push(v);
        });
        return o;
      };
      var a = one();
      if (hide) { st.hide = ''; var b = one(); st.hide = hide; a.row = a.row.map(function (v, i) { return Math.max(v, b.row[i]); }); } /* bấm hiện nghĩa thì hàng cao lên, chừa sẵn chỗ */
      return a;
    }
    function paginate(L, H) {
      var m = sizes(L), pages = [], cur = null, lastG = null;
      function np() { cur = { used: 0, parts: [] }; pages.push(cur); lastG = null; }
      np();
      L.forEach(function (x, i) {
        var g = grpOf(x), needH = !!g && g !== lastG, head = needH ? m.grp + (cur.parts.length ? m.gap : 0) : 0;
        if (cur.used + head + m.row[i] > H && cur.parts.length) { np(); needH = !!g; head = needH ? m.grp : 0; }
        if (needH) { cur.parts.push({ h: g }); lastG = g; }
        cur.parts.push({ x: x }); cur.used += head + m.row[i];
      });
      /* Ít từ, chỉ đủ một trang: máy tính chia đôi cho hai cột, không để nửa phải trống (Bảo yêu cầu 28/12/2026) */
      if (spread() && pages.length === 1 && L.length > 1) {
        var ps = pages[0].parts, i = Math.ceil(ps.length / 2), h = null;
        if (ps[i - 1].h) i--;
        if (i > 0 && i < ps.length) { if (!ps[i].h) { for (var j = i; j >= 0 && !h; j--) if (ps[j].h) h = ps[j]; } pages = [{ parts: ps.slice(0, i) }, { parts: (h ? [h] : []).concat(ps.slice(i)) }]; }
      }
      return pages;
    }
    function pageHtml(p, no) {
      var h = p.parts.map(function (t) { return t.h ? '<div class="vnb-grp">' + esc(t.h) + '</div>' : rowHtml(t.x); }).join('');
      return '<div class="vnb-pg">' + h + '<div class="vnb-pno">' + no + '</div></div>';
    }
    function blankPage() { return '<div class="vnb-pg"></div>'; }
    function pg(i) { return st.pages[i] ? pageHtml(st.pages[i], i + 1) : blankPage(); }
    function steps() { return spread() ? Math.ceil(st.pages.length / 2) : st.pages.length; }
    function drawBook(L) {
      L = L || view();
      var sig = [st.f, st.pos, st.topic, st.kind, st.q, st.sort, st.group].join('|'), H = room(), key = H + '|' + root.clientWidth;
      if (st._sig !== sig) { st._sig = sig; st.page = 0; st._first = null; }
      st.pages = paginate(L, H);
      if (st._key !== key && st._first != null) { /* đổi khổ, xoay máy: ở lại đúng chỗ đang xem */
        st.pages.some(function (p, i) { var hit = p.parts.some(function (t) { return t.x && t.x.id === st._first; }); if (hit) st.page = spread() ? Math.floor(i / 2) : i; return hit; });
      }
      st._key = key;
      var n = steps(); st.page = Math.max(0, Math.min(st.page || 0, n - 1));
      var top = (st.pages[spread() ? 2 * st.page : st.page] || { parts: [] }).parts.filter(function (t) { return t.x; })[0]; st._first = top ? top.x.id : null;
      var P = st.pages.length, t = st.page, body, label;
      if (spread()) { body = '<div class="vnb-2">' + pg(2 * t) + pg(2 * t + 1) + '</div>'; label = (2 * t + 2 > P) ? (2 * t + 1) : ((2 * t + 1) + '–' + (2 * t + 2)); }
      else { body = pg(t); label = String(t + 1); }
      var nav = n > 1 ? '<div class="vnb-nav"><button type="button" class="vnb-sm" data-vnb-go="-1" aria-label="Trang trước"' + (t === 0 ? ' disabled' : '') + '><i data-lucide="chevron-left"></i></button><span class="vnb-pi">Trang ' + label + '/' + P + '</span><button type="button" class="vnb-sm" data-vnb-go="1" aria-label="Trang sau"' + (t >= n - 1 ? ' disabled' : '') + '><i data-lucide="chevron-right"></i></button></div>' : '';
      list.innerHTML = '<div class="vnb-scroll" style="height:' + H + 'px"><div class="vnb-book">' + body + '</div></div>' + nav; icons();
    }
    function go(d) {
      if (flipping || !st.pages) return;
      var n = steps(), old = st.page, t = old + d;
      if (t < 0 || t >= n) return;
      var bookEl = list.querySelector('.vnb-book'), sp = spread(), fwd = d > 0;
      var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
      st.page = t;
      if (reduce || !bookEl) { drawBook(); return; }
      var under, front, back;
      if (!sp) { under = pg(fwd ? t : old); front = pg(fwd ? old : t); back = blankPage(); }
      else if (fwd) { under = '<div class="vnb-2">' + pg(2 * old) + pg(2 * t + 1) + '</div>'; front = pg(2 * old + 1); back = pg(2 * t); }
      else { under = '<div class="vnb-2">' + pg(2 * t) + pg(2 * old + 1) + '</div>'; front = pg(2 * t + 1); back = pg(2 * old); }
      flipping = true; bookEl.parentNode.style.overflow = 'hidden';
      bookEl.innerHTML = under + '<div class="vnb-leaf ' + (fwd ? 'fwd' : 'bwd') + (sp ? ' sp' : '') + '"><div class="vnb-face f">' + front + '</div><div class="vnb-face b">' + back + '</div></div>';
      icons();
      var leaf = bookEl.querySelector('.vnb-leaf'); void leaf.offsetWidth; leaf.classList.add('go');
      var done = function () { if (!flipping) return; flipping = false; drawBook(); };
      leaf.addEventListener('transitionend', done); setTimeout(done, 800);
    }
    list.addEventListener('click', function (e) { var b = e.target.closest('[data-vnb-go]'); if (b && !b.disabled) go(Number(b.getAttribute('data-vnb-go'))); });
    var tx = null, ty = 0;
    list.addEventListener('touchstart', function (e) { var t = e.touches[0]; tx = t.clientX; ty = t.clientY; }, { passive: true });
    list.addEventListener('touchend', function (e) {
      if (tx === null) return; var t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty; tx = null;
      if (Math.abs(dx) > 60 && Math.abs(dy) < 50) go(dx < 0 ? 1 : -1);
    }, { passive: true });
    /* Đổi khổ thì chia trang lại; đang gõ tìm (bàn phím điện thoại bật lên) thì để yên */
    var lastK = w.innerHeight + '|' + root.clientWidth, rzT = null;
    if (w._vnbRz) w.removeEventListener('resize', w._vnbRz);
    w._vnbRz = function () {
      clearTimeout(rzT); rzT = setTimeout(function () {
        var k = w.innerHeight + '|' + root.clientWidth, a = document.activeElement;
        if (!document.body.contains(list) || k === lastK || !st.items || flipping || (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && root.clientWidth === +lastK.split('|')[1])) return;
        lastK = k; renderList();
      }, 200);
    };
    w.addEventListener('resize', w._vnbRz);

    function say(x, btn) {
      if (x.audio) { V.speak(x.word, x.audio); return; }
      if (x._sayBusy) return; x._sayBusy = true; if (btn) btn.disabled = true;
      api.audio(x.word).then(function (u) { if (u) x.audio = u; V.speak(x.word, u || null); })
        .catch(function () { V.speak(x.word); })
        .then(function () { x._sayBusy = false; if (btn) btn.disabled = false; });
    }

    function renderList() {
      if (st.items === null) { list.innerHTML = '<div class="vnb-empty">' + (st.msg ? esc(st.msg) : 'Đang tải sổ từ vựng...') + '</div>'; return; }
      var L = view();
      if (!st.items.length) { list.innerHTML = '<div class="vnb-empty">Sổ chưa có từ nào.<br>Từ trong bài học sẽ tự vào sổ khi giáo viên giao bài. Em cũng có thể tự thêm ở mục Thêm từ.</div>'; return; }
      if (!L.length) { list.innerHTML = '<div class="vnb-empty">Không có từ nào khớp.</div>'; return; }
      drawBook(L);
    }

    function renderPanel() {
      renderPanel0(); if (st.items && !flipping) renderList(); /* khung nhập mở, đóng thì chỗ cho danh sách đổi theo */
    }
    /* Thêm từ mở trong pop up; Nhập danh sách vẫn mở ngay trên danh sách */
    function pan() { var m = V.modalOpen(); return st.panel === 'add' && m && m.kind === 'add' ? m.body : pnw; }
    function renderPanel0() {
      var m0 = V.modalOpen(); if (st.panel !== 'add' && m0 && m0.kind === 'add') V.closeModal(true);
      if (!st.panel) { pnw.innerHTML = ''; return; }
      if (st.panel === 'add') {
        pnw.innerHTML = '';
        if (m0 && m0.kind === 'add') return;
        var m = V.modal('<div class="vnb vm-fl"><div class="vm-hd"><div class="vnb-pt">Thêm từ</div></div><div class="vm-sc"><div class="vnb-pn"><label>Từ<input data-vnb-in="word" placeholder="Ví dụ: renewable" autocomplete="off" autocapitalize="none" aria-label="Từ cần thêm"></label>' +
          '<label>Nghĩa<input data-vnb-in="meaning" placeholder="Có thể để trống" aria-label="Nghĩa tiếng Việt"></label><div class="vnb-hint" data-vnb-hint></div></div></div>' +
          '<div class="vm-ft"><div class="vnb-err" data-vnb-err></div><div class="vnb-pa"><button type="button" class="vnb-btn vnb-im" data-vnb="import">Nhập danh sách</button><button type="button" class="vnb-btn" data-vnb="close">Hủy</button><button type="button" class="vnb-btn pri" data-vnb="save-add">Lưu từ</button></div></div></div>',
          { form: true, onClick: onClick, onKey: onKey, onInput: onInput, onClose: function () { st.panel = null; renderBar(); } });
        m.kind = 'add';
        var i = m.body.querySelector('[data-vnb-in="word"]'); if (i) i.focus();
      } else {
        pnw.innerHTML = '<div class="vnb-pn"><div class="vnb-pt">Nhập danh sách từ</div><textarea data-vnb-in="list" placeholder="Mỗi dòng một từ, hoặc từ - nghĩa&#10;renewable - có thể tái tạo&#10;mitigate" aria-label="Danh sách từ"></textarea>' +
          '<div class="vnb-hint" data-vnb-hint>Từ đã có trong sổ sẽ được gộp, không tạo dòng mới.</div><div class="vnb-err" data-vnb-err></div>' +
          '<div class="vnb-pa"><button type="button" class="vnb-btn" data-vnb="close">Hủy</button><button type="button" class="vnb-btn pri" data-vnb="save-import">Nhập từ</button></div></div>';
      }
    }

    function load() {
      /* luôn tải lại khi mở tab, để thấy ngay nghĩa giáo viên vừa cập nhật (vẫn hiện danh sách cũ trong lúc chờ) */
      api.list().then(function (d) { st.items = d || []; st.msg = ''; renderBar(); renderList(); refreshPop(); })
        .catch(function (e) { if (st.items === null) { st.msg = err(e); renderList(); } });
    }
    function reload(after) { return api.list().then(function (d) { st.items = d || []; after && after(); renderBar(); renderPanel(); renderList(); }); }
    function byId(id) { return (st.items || []).filter(function (x) { return x.id === Number(id); })[0]; }
    function wiVal() { var i = pan().querySelector('[data-vnb-in="word"]'); return i ? i.value : ''; }
    function setHint(t) { var h = pan().querySelector('[data-vnb-hint]'); if (h) h.textContent = t || ''; }
    function setErr(t) { var h = pan().querySelector('[data-vnb-err]'); if (h) h.textContent = t || ''; }

    function saveAdd() {
      if (st.busy) return;
      var wi = pan().querySelector('[data-vnb-in="word"]'), mi = pan().querySelector('[data-vnb-in="meaning"]');
      var word = V.lower(wi && wi.value), meaning = V.norm(mi && mi.value);
      if (!word) { setErr('Nhập một từ hoặc cụm từ trước đã.'); return; }
      if (word.length > 80) { setErr('Từ hoặc cụm từ tối đa 80 ký tự.'); return; }
      st.busy = true; setErr(''); setHint('Đang lưu...');
      V.dict(word).then(function (d) {
        return api.add({ word: word, pos: d ? d.pos : '', ipa: d ? d.ipa : '', definition: d ? d.definition : '', meaning: meaning });
      }).then(function (r) {
        return reload(function () { st.busy = false; st.panel = null; st.f = 'all'; st.q = ''; toast(r.merged ? 'Từ này đã có trong sổ, đã gộp lại' : 'Đã thêm vào sổ'); });
      }).catch(function (e) { st.busy = false; setHint(''); setErr(err(e)); });
    }

    function saveImport() {
      if (st.busy) return;
      var ta = pnw.querySelector('[data-vnb-in="list"]'), rows = V.parseList(ta && ta.value);
      if (!rows.length) { setErr('Chưa có dòng nào để nhập.'); return; }
      if (rows.length > 150) { setErr('Mỗi lần nhập tối đa 150 từ. Chia danh sách ra giúp mình nhé.'); return; }
      st.busy = true; setErr('');
      var done = 0, merged = 0, failed = 0, idx = 0;
      function next() {
        if (idx >= rows.length) return Promise.resolve();
        var r = rows[idx++];
        return V.dict(r.word).then(function (d) {
          return api.add({ word: V.lower(r.word), pos: r.pos || (d ? d.pos : ''), ipa: d ? d.ipa : '', definition: d ? d.definition : '', meaning: r.meaning });
        }).then(function (x) { done++; if (x.merged) merged++; }).catch(function () { failed++; })
          .then(function () { setHint('Đang nhập ' + (done + failed) + '/' + rows.length + '...'); return next(); });
      }
      setHint('Đang nhập 0/' + rows.length + '...');
      Promise.all([next(), next(), next()]).then(function () {
        return reload(function () {
          st.busy = false; st.panel = null; st.f = 'all'; st.q = '';
          toast('Đã nhập ' + (done - merged) + ' từ mới' + (merged ? ', ' + merged + ' từ đã có nên gộp lại' : '') + (failed ? ', ' + failed + ' từ lỗi' : ''));
        });
      }).catch(function (e) { st.busy = false; setHint(''); setErr(err(e)); });
    }

    function exportList() {
      var L = view();
      if (!L.length) { toast('Chưa có từ nào để sao chép'); return; }
      var txt = L.map(function (x) { return x.word + (x.pos ? ' (' + x.pos + ')' : '') + (x.ipa ? ' ' + x.ipa : '') + (x.meaning ? ' - ' + x.meaning : ''); }).join('\n');
      function fallback() { var t = document.createElement('textarea'); t.value = txt; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast('Đã sao chép ' + L.length + ' từ'); } catch (e) { toast('Không sao chép được'); } t.remove(); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast('Đã sao chép ' + L.length + ' từ'); }, fallback); else fallback();
    }

    function onClick(e) {
      var b = e.target.closest('[data-vnb]'); if (!b) return;
      var a = b.getAttribute('data-vnb'), x = b.dataset.id ? byId(b.dataset.id) : null;
      if (a === 'add' || a === 'import') { st.panel = st.panel === a ? null : a; renderBar(); renderPanel(); }
      else if (a === 'close') { st.panel = null; renderBar(); renderPanel(); }
      else if (a === 'save-add') saveAdd();
      else if (a === 'save-import') saveImport();
      else if (a === 'export') exportList();
      else if (a === 'reveal' && x) { st.reveal[x.id] = true; renderList(); }
      else if (a === 'open' && x) openPop(x);
      else if (a === 'say' && x) say(x, b);
      else if (a === 'learn' && x) {
        var prev = x.learned; x.learned = !prev; renderBar(); renderList(); refreshPop();
        api.set(x.id, { learned: x.learned }).catch(function (er) { x.learned = prev; renderBar(); renderList(); refreshPop(); toast(err(er)); });
      }
      else if (a === 'edit' && x) { st.edit = { id: x.id }; refreshPop(); var i = popInput(); if (i) i.focus(); }
      else if (a === 'edit-cancel') { st.edit = null; refreshPop(); }
      else if (a === 'edit-save' && x) {
        var inp = popInput(), v = V.norm(inp && inp.value);
        api.set(x.id, v ? { meaning: v } : { clearMeaning: true }).then(function (r) {
          var k = st.items.indexOf(x); if (k > -1) st.items[k] = r; st.edit = null; renderBar(); renderList(); refreshPop(); toast('Đã lưu nghĩa');
        }).catch(function (er) { toast(err(er)); });
      }
      else if (a === 'del' && x) {
        var go = function () { api.remove(x.id).then(function () { st.items = st.items.filter(function (y) { return y !== x; }); if (st.pop === x.id) V.closeModal(); renderBar(); renderList(); toast('Đã xóa từ'); }).catch(function (er) { toast(err(er)); }); };
        var msg = 'Xóa từ "' + x.word + '" khỏi sổ?';
        if (w.LMS && w.LMS.confirm) w.LMS.confirm(msg, { ok: 'Xóa', danger: true }).then(function (yes) { if (yes) go(); });
        else if (w.confirm(msg)) go();
      }
    }
    root.addEventListener('click', onClick);

    root.addEventListener('change', function (e) {
      var k = e.target.getAttribute && e.target.getAttribute('data-vnb-sel'); if (!k) return;
      if (k === 'order') { var o2 = e.target.value.split(':'); st.group = o2[0]; st.sort = o2[1]; }
      else st[k] = e.target.value;
      if (k === 'hide') st.reveal = {};
      renderBar(); renderList();
    });
    root.addEventListener('input', onInput);
    function onInput(e) {
      if (e.target.matches('[data-vnb-q]')) { st.q = e.target.value; renderList(); return; }
      if (e.target.matches('[data-vnb-in="word"]')) {
        clearTimeout(hintTimer); var val = e.target.value; setErr('');
        hintTimer = setTimeout(function () {
          if (!V.norm(val)) { setHint(''); return; }
          api.lookup(val).then(function (r) {
            if (!r || !r.length) {
              setHint('');
              V.spell(val, (st.items || []).map(function (y) { return y.word; })).then(function (sp) {
                if (sp.ok || V.key(val) !== V.key(wiVal())) return;
                setHint('Chưa thấy từ này trong từ điển, em kiểm tra lại chính tả nhé' + (sp.sug ? '. Có phải "' + sp.sug + '"?' : '.'));
              });
              return;
            }
            setHint('Trong kho: ' + r.map(function (y) { return y.word + (y.pos ? ' (' + y.pos + ')' : '') + ' · ' + (y.meaning || ''); }).join(' | '));
          }).catch(function () { setHint(''); });
        }, 400);
      }
    }
    function onKey(e) {
      if (e.target.matches('.ve.tap') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); var t = byId(e.target.dataset.id); if (t) openPop(t); return; }
      if (e.key !== 'Enter') return;
      if (e.target.matches('[data-vnb-in="word"],[data-vnb-in="meaning"]')) { e.preventDefault(); saveAdd(); }
      else if (e.target.matches('[data-vnb-edit]')) { e.preventDefault(); var b = document.querySelector('.vm [data-vnb="edit-save"]'); if (b) b.click(); }
    }
    root.addEventListener('keydown', onKey);

    renderBar(); renderPanel(); renderList();
    load();
  }

  /* Thẻ "Từ của hôm nay" ở trang tổng quan, dạng flashcard: chạm thẻ để lật xem nghĩa, "Chưa nhớ" hoặc "Đã thuộc" để sang từ ngẫu nhiên khác.
     Thẻ đầu tiên là từ hôm nay (như cũ). Danh sách từ chỉ tải khi em bấm sang thẻ kế. Dữ liệu giữ trong bộ nhớ theo mã học viên. */
  var WD = {};
  var WCSS = '#wotd-root{margin:0}.g-wotd{display:flex;flex-direction:column;gap:10px}.student-main .g-wotd>.wotd-top{display:flex;align-items:center;justify-content:space-between;gap:8px}' +
    '.student-main .g-wotd .wotd-pill{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border-radius:999px;background:#F3F2EF;color:#1B1D22;font-size:.875rem;font-weight:700;line-height:1;margin:0}.g-wotd .wotd-pill svg{width:15px;height:15px}' +
    '.g-wotd .wotd-cnt{font-size:.8125rem;color:var(--t-muted,#818999)}.wotd-act{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.wotd-em{font-size:.8125rem;color:#596579;line-height:1.5}' +
    '.fc{display:flex;flex:1 1 auto;width:100%;min-height:150px;padding:0;margin:0;border:0;background:none;font:inherit;color:inherit;text-align:center;cursor:pointer;perspective:900px;-webkit-tap-highlight-color:transparent}' +
    '.fc:focus-visible{outline:2px solid #16181D;outline-offset:3px;border-radius:10px}' +
    '.fc-in{display:grid;flex:1 1 auto;width:100%;transition:transform .45s ease;transform-style:preserve-3d}.fc-in.is-flipped{transform:rotateY(180deg)}' +
    '.fc-face{grid-area:1/1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:16px;box-sizing:border-box;min-height:150px;background:#fff;border:1px solid var(--t-border,#E6E4DF);border-radius:10px;box-shadow:0 1px 3px rgba(22,24,29,.06);-webkit-backface-visibility:hidden;backface-visibility:hidden}' +
    '.fc-back{transform:rotateY(180deg)}' +
    '.fc-w{font-size:1.625rem;font-weight:800;line-height:1.2;overflow-wrap:anywhere}.fc-m{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;font-size:.875rem;color:var(--t-muted,#818999);font-weight:500}' +
    '.fc-hint{font-size:.75rem;color:var(--t-muted,#818999);margin-top:2px}.fc-mean{font-size:1.125rem;font-weight:700;line-height:1.35}.fc-def{font-size:.8125rem;color:#454B57;line-height:1.5}.fc-ex{font-size:.8125rem;color:#596579;line-height:1.5;font-style:italic}' +
    '@media (prefers-reduced-motion:reduce){.fc-in{transition:none}}';
  function wcss() { V.uiCss(); if (document.getElementById('wotd-css')) return; var s = document.createElement('style'); s.id = 'wotd-css'; s.textContent = WCSS + '.wotd .vnb-btn{min-height:44px;padding:0 12px;white-space:nowrap;border-radius:22px;border:1px solid var(--t-border,#D9D6CF);background:#fff;font:inherit;font-size:.875rem;font-weight:600;color:#1B1D22;cursor:pointer}.wotd .vnb-btn.pri{background:#16181D;border-color:#16181D;color:#fff}.wotd .vnb-btn.txt{border-color:transparent;background:transparent;color:#596579;padding:0 6px}.wotd .vnb-sm{width:44px;height:44px;border-radius:10px;border:1px solid var(--t-border,#E6E4DF);background:#fff;color:#454B57;display:inline-flex;align-items:center;justify-content:center;padding:0;cursor:pointer}.g-wotd .vnb-sm svg{width:18px;height:18px}'; document.head.appendChild(s); }

  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function wotd(root, o) {
    if (!root) return;
    wcss();
    var st = WD[o.code] || (WD[o.code] = { d: null, show: false, err: false, loading: false, n: 0, tot: 0, done: 0, deck: null, all: null, busy: false }), api = V.api(o.c, o.code);
    function top(cnt, title) { return '<div class="wotd-top"><h2 class="wotd-pill"><i data-lucide="sparkles"></i>' + (title || 'Từ của hôm nay') + '</h2>' + (cnt ? '<span class="wotd-cnt">' + cnt + '</span>' : '') + '</div>'; }
    function faces(d) {
      var meaning = d.meaning ? '<span class="fc-mean">' + meanHtml(d) + '</span>' : V.pill('chờ nghĩa', 'warn');
      var front = '<span class="fc-face fc-front"' + (st.show ? ' aria-hidden="true"' : '') + '><span class="fc-w">' + esc(V.vword(d.word, d.pos)) + '</span><span class="fc-m">' + (d.pos ? V.posPill(d.pos) : '') + (d.ipa ? '<span>' + esc(d.ipa) + '</span>' : '') + '</span><span class="fc-hint">Chạm thẻ để xem nghĩa</span></span>';
      var back = '<span class="fc-face fc-back"' + (st.show ? '' : ' aria-hidden="true"') + '>' + meaning + (d.definition ? '<span class="fc-def">' + esc(d.definition) + '</span>' : '') + (d.example ? '<span class="fc-ex">' + esc(d.example.split('\n')[0]) + '</span>' : '') + '<span class="fc-hint">Chạm thẻ để lật lại</span></span>';
      return '<button type="button" class="fc" data-wotd="flip" aria-pressed="' + (st.show ? 'true' : 'false') + '" aria-label="Thẻ từ vựng ' + esc(d.word) + ': chạm để lật"><span class="fc-in' + (st.show ? ' is-flipped' : '') + '">' + front + back + '</span></button>';
    }
    function draw() {
      var d = st.d, h;
      if (st.err) h = top('') + '<div class="wotd-em">Chưa tải được từ hôm nay, kiểm tra mạng rồi tải lại trang.</div>';
      else if (!d) h = top('') + '<div class="wotd-em">Đang tải...</div>';
      else if (d.empty) h = top('') + '<div class="wotd-em">Sổ của em chưa có từ nào. Từ trong bài học sẽ tự vào sổ khi giáo viên giao bài, hoặc em tự thêm ở tab Sổ từ vựng.</div><div class="wotd-act"><button type="button" class="vnb-btn" data-wotd="open">Mở sổ</button></div>';
      else {
        h = top(st.done + '/' + st.tot + ' từ đã thuộc', st.n ? 'Ôn từ vựng' : 'Từ của hôm nay') + faces(d) +
          '<div class="wotd-act"><button type="button" class="vnb-sm" data-wotd="say" aria-label="Phát âm"><i data-lucide="volume-2"></i></button>' +
          '<button type="button" class="vnb-btn" data-wotd="next">Chưa nhớ</button>' +
          (d.learned ? '<button type="button" class="vnb-btn" data-wotd="unlearn">Bỏ đánh dấu thuộc</button>' : '<button type="button" class="vnb-btn pri" data-wotd="learn">Đã thuộc</button>') +
          '<button type="button" class="vnb-btn txt" data-wotd="open">Mở sổ</button></div>';
      }
      root.innerHTML = '<section class="card g-wotd wotd">' + h + '</section>'; icons();
    }
    /* chọn thẻ kế tiếp ngẫu nhiên: ưu tiên từ chưa thuộc và đã có nghĩa, không lặp lại đến khi hết một vòng */
    function pick() {
      var curId = st.d && st.d.id;
      if (!st.deck || !st.deck.length) {
        var all = (st.all || []).filter(function (x) { return x.id !== curId; });
        var pool = all.filter(function (x) { return x.meaning && !x.learned; });
        if (!pool.length) pool = all.filter(function (x) { return x.meaning; });
        if (!pool.length) pool = all;
        st.deck = shuffle(pool.slice());
      }
      var nx = st.deck.shift();
      if (!nx) { toast('Chưa có từ khác để ôn'); return; }
      st.d = nx; st.show = false; st.n++; draw();
    }
    function next() {
      if (st.busy) return;
      if (st.all) { pick(); return; }
      st.busy = true;
      api.list().then(function (items) { st.all = items || []; st.tot = st.all.length; st.done = st.all.filter(function (x) { return x.learned; }).length; st.busy = false; pick(); })
        .catch(function () { st.busy = false; toast('Chưa tải được danh sách từ, thử lại sau'); });
    }
    function flip() {
      st.show = !st.show;
      var inn = root.querySelector('.fc-in'), btn = root.querySelector('.fc'); if (!inn || !btn) return;
      inn.classList.toggle('is-flipped', st.show); btn.setAttribute('aria-pressed', st.show ? 'true' : 'false');
      var fr = inn.querySelector('.fc-front'), bk = inn.querySelector('.fc-back');
      if (st.show) { fr.setAttribute('aria-hidden', 'true'); bk.removeAttribute('aria-hidden'); } else { bk.setAttribute('aria-hidden', 'true'); fr.removeAttribute('aria-hidden'); }
    }
    root.onclick = function (e) {
      var b = e.target.closest('[data-wotd]'); if (!b || !st.d) return;
      var a = b.getAttribute('data-wotd');
      if (a === 'flip') flip();
      else if (a === 'next') next();
      else if (a === 'say') { var d0 = st.d; if (d0.audio) V.speak(d0.word, d0.audio); else api.audio(d0.word).then(function (u) { if (u) d0.audio = u; V.speak(d0.word, u || null); }).catch(function () { V.speak(d0.word); }); }
      else if (a === 'open') { var nav = document.querySelector('[data-student-view="vocab"]'); if (nav) nav.click(); }
      else if (a === 'learn') {
        var cur = st.d; cur.learned = true; st.done += 1;
        api.set(cur.id, { learned: true }).catch(function () { cur.learned = false; st.done -= 1; draw(); toast('Chưa lưu được, thử lại sau'); });
        next();
      }
      else if (a === 'unlearn') {
        var c2 = st.d; c2.learned = false; st.done -= 1; draw();
        api.set(c2.id, { learned: false }).catch(function () { c2.learned = true; st.done += 1; draw(); toast('Chưa lưu được, thử lại sau'); });
      }
    };
    draw();
    if (!st.d && !st.loading) {
      st.loading = true;
      api.today().then(function (d) { st.d = d; st.tot = d.total || 0; st.done = d.done || 0; st.err = false; st.loading = false; draw(); })
        .catch(function () { st.err = true; st.loading = false; draw(); });
    }
  }

  w.GBVocabTab = { mount: mount, wotd: wotd };
})(window);
