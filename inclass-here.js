/* In-class: danh sách học sinh được giao bài (hàm teacher_roster ở Supabase, kể cả em chưa làm).
   Bấm vào tên để đậm (đang trong buổi học) hoặc nhạt. Số đếm và kết quả trên bài chỉ tính em đang đậm.
   Mặc định (Bảo chốt 27/12/2026): em đang mở Practice thì đậm, không mở thì nhạt; đang giờ học của lớp nào thì chỉ tính em lớp đó.
   Biết em nào đang mở nhờ presence kênh ichl- (GBClassHl.teacher) hoặc nhờ bài của em vừa thay đổi (watch). Mất kết nối dưới 2 phút vẫn coi là đang mở; đang giờ học thì đã mở một lần là đậm tới hết buổi (st.m).
   Lưu trên máy theo ngày, dùng chung cho mọi file In-class. */
(function () {
  var KEY = "gbic_on", oldB = null, cb = null, box = null, sig = "", rows = [], roster = null, job = null;
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  /* s: em đã bấm (1 đậm, 0 nhạt); l: các lớp trong giờ học lần gần nhất; m: em đã mở bài trong buổi học này */
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || "{}"); if (o && o.d === today() && o.s) return { d: o.d, s: o.s, l: o.l || [], m: o.m || {} }; } catch (e) { } return { d: today(), s: {}, l: [], m: {} }; }
  var st = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } }
  function key(r) { return r.name + "|" + r.cls; }
  function on(k) {
    if (st.d !== today()) st = load();
    if (roster && !roster.some(function (r) { return key(r) === k; })) return false;
    if (k in st.s) return !!st.s[k];
    var c = k.slice(k.lastIndexOf("|") + 1); if (live.length && rows.some(function (r) { return live.indexOf(r.cls) > -1; }) && live.indexOf(c) < 0) return false;
    if (live.indexOf(c) > -1 && st.m[k]) return true; /* đã mở bài trong buổi này thì đậm tới hết buổi, kể cả khi tắt màn hình */
    if (now[k] || seen[k] && Date.now() - seen[k] < KEEP || act[k] && Date.now() - act[k] < WORK) return true;
    /* đang giờ học: em của lớp đó đã có bài làm thì luôn đậm, không cần máy đang mở (Bảo chốt 27/12/2026) */
    return live.indexOf(c) > -1 && (!work || k in work);
  }
  /* cách nhận thứ hai, không cần presence: bài của em thay đổi giữa hai lần tải (In-class tải mỗi 2 giây) thì coi là đang mở trong 15 phút */
  var act = {}, work = null, WORK = 900000;
  function watch() {
    var L; try { L = window.GBIC && (!window.GBIC.ready || window.GBIC.ready()) && window.GBIC.all(); } catch (e) { } if (!L) return;
    var o = {}; L.forEach(function (x) { var k = (x.student_name || x.name) + "|" + (x.class_code || x.cls || ""), j = JSON.stringify(x); if (work && k in work && work[k] !== j || work && L.length && !(k in work) && Object.keys(work).length) act[k] = Date.now(); o[k] = j; });
    work = o;
  }
  /* L: các em đang mở Practice [{n: tên, c: lớp}] */
  var now = {}, seen = {}, live = [], KEEP = 120000, lit = "";
  function online(L) {
    var o = {}; (L || []).forEach(function (m) { if (m && m.n) o[m.n + "|" + (m.c || "")] = 1; });
    Object.keys(now).forEach(function (k) { if (!o[k]) seen[k] = Date.now(); }); now = o; relight();
  }
  function mark() {
    var n = 0; rows.forEach(function (r) { var k = key(r); if (live.indexOf(r.cls) > -1 && !st.m[k] && (now[k] || act[k] && Date.now() - act[k] < WORK)) { st.m[k] = 1; n++; } });
    if (n) save();
  }
  function relight() { mark(); var s = rows.filter(isOn).map(key).join(); if (s === lit) return; lit = s; paint(); if (cb) cb(); }
  setInterval(function () { watch(); relight(); }, 2000);
  if (window.GBClassHl) (function (T) {
    window.GBClassHl.teacher = function (D, get, getQ, getCls, opt) { opt = opt || {}; var p = opt.presence; opt.presence = function (L) { if (p) p(L); online(L); }; return T(D, get, getQ, getCls, opt); };
  })(window.GBClassHl.teacher);
  function isOn(r) { return on(key(r)); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function changed() { save(); paint(); if (cb) cb(); }
  function paint() {
    if (!box) return;
    box.querySelector(".ghn").textContent = "Trong buổi học " + rows.filter(isOn).length + "/" + rows.length + " em";
    [].forEach.call(box.querySelectorAll(".ghr"), function (b) { b.setAttribute("aria-pressed", isOn(b._r) ? "true" : "false"); });
  }
  function order(rs) { return rs.slice().sort(function (a, b) { return a.name.localeCompare(b.name, "vi") || a.cls.localeCompare(b.cls); }); }
  /* rs: em đã làm bài, chỉ dùng khi chưa lấy được danh sách giao bài. Danh sách không đổi thì trả về đúng khung cũ. */
  function list(rs, change) {
    cb = change; rows = order(roster || rs); var s = JSON.stringify(rows.map(key)); if (box && s === sig) { paint(); return box; }
    sig = s; box = el("div", "gbhere"); box._n = rows.length; var hd = el("div", "ght"); hd.appendChild(el("div", "ghn")); if (window.GBOld) hd.appendChild(oldB = oldB || window.GBOld.button()); box.appendChild(hd);
    var gr = el("div", "ghg"); rows.forEach(function (r) { var b = el("button", "ghr", r.name); b.type = "button"; b._r = r; b.onclick = function () { st.s[key(r)] = isOn(r) ? 0 : 1; changed(); }; gr.appendChild(b); });
    box.appendChild(gr);
    paint(); return box;
  }
  /* lấy danh sách được giao, 60 giây một lần; gọi lại nhiều lần cũng chỉ chạy một. redraw: vẽ lại khung và số đếm */
  function start(sb, pass, code, redraw) {
    if (job) return; var last = "";
    job = function () {
      if (document.hidden) return;
      fetch(sb.url + "/rest/v1/rpc/teacher_roster", { method: "POST", headers: { "Content-Type": "application/json", apikey: sb.key }, body: JSON.stringify({ p_teacher_code: pass, p_assignment_code: code }) })
        .then(function (r) { if (!r.ok) throw new Error("roster"); return r.json(); }).then(function (j) {
          var s = JSON.stringify(j); if (s === last) return; last = s;
          roster = (j.students || []).map(function (x) { return { name: x.name, cls: x.cls || "" }; }); rows = order(roster);
          var lv = live = j.live || []; if (st.d !== today()) st = load();
          /* các lớp học cùng buổi (có thể lệch giờ) thì gộp lại, giữ các tên đã bấm; sang buổi của lớp khác hẳn thì bắt đầu lại */
          var add = lv.filter(function (c) { return st.l.indexOf(c) < 0; });
          if (add.length) { if (add.length === lv.length) { if (st.l.length) { st.s = {}; st.m = {}; } st.l = lv; } else st.l = st.l.concat(add); save(); }
          redraw(); paint();
        }).catch(function () { });
    };
    job(); setInterval(job, 60000);
  }
  /* bấm ở tab hoặc khung khác (trang In-class gộp) thì ở đây đổi theo */
  window.addEventListener("storage", function (e) { if (e.key === KEY) { st = load(); paint(); if (cb) cb(); } });
  /* câu trả lời của các em, không cần Check.
     items: [{n, ans: [[câu trả lời, tên]...], chips: [nút], bank: [[mã, nội dung]...]}]. chips: số em ở góc nút, rê vào số hiện tên, câu đó không có nút Students.
     Chỉ một vùng hover: rê chuột (hoặc chạm) vào nút "Students" thì hiện khung ghi từng câu trả lời, số em và tên; bank để ghi kèm nội dung của mã.
     Số ở góc nút nằm trong data-*, CSS vẽ ra, để không lẫn vào chữ của đề (highlight và chấm đọc chữ của đề). */
  var ans = {}, root = null, pop = null, at = null;
  function show(rt, items, norm) {
    if (!rt) return; root = rt; ans = {};
    items.forEach(function (it) {
      var by = {}, gs = []; it.ans.forEach(function (a) { var t = String(a[0] == null ? "" : a[0]).trim(), k = norm(t); if (!k) return; if (!by[k]) gs.push(by[k] = { t: t, m: [] }); by[k].m.push(a[1]); });
      if (it.chips) [].forEach.call(it.chips, function (b) {
        var g = by[norm(b.textContent.trim())], c = b.querySelector(".icnc"); if (!g) { if (c) c.remove(); return; }
        if (!c) { c = el("i", "icnc"); b.appendChild(c); b.classList.add("ichas"); }
        c.setAttribute("data-c", g.m.length); c.setAttribute("data-names", g.m.join("\n"));
      });
      if (it.chips && it.chips.length) return; /* đã có số trên từng nút (rê vào số hiện tên) thì không thêm nút Students */
      gs.sort(function (a, b) { return b.m.length - a.m.length; });
      gs.forEach(function (g) { (it.bank || []).forEach(function (b) { if (b[0] === g.t) g.x = b[1]; }); });
      ans[it.n] = gs;
    });
    buttons(rt);
    if (at) { if (document.contains(at)) openPop(at); else closePop(); }
  }
  /* Cặp nút [Students][Check] luôn đi liền nhau, đúng thứ tự này, trong khung .icpr:
     - câu nằm riêng một dòng: mép phải, ngang dòng chữ đầu tiên, mọi câu thẳng một cột (trắc nghiệm chỉ có Check);
     - ô trong bảng: dòng cuối của ô;
     - đoạn văn, ghi chú, sơ đồ có nhiều ô trống: ngay sau ô điền.
     Câu gộp Choose TWO ở Listening giữ Check cạnh từng số câu. Chữ và số của nút Students nằm trong CSS,
     không phải chữ của trang, để không lệch highlight. */
  var mo = null, ro = null, sc = null;
  function firstLine(row) {
    var w = document.createTreeWalker(row, 4), x;
    while ((x = w.nextNode())) { if (!x.data.trim() || x.parentNode.closest(".icpr,.icst,.icc,.ick")) continue; var g = document.createRange(); g.selectNodeContents(x); var r = g.getClientRects()[0]; if (r && r.height) return r.top + r.height / 2; }
    return 0;
  }
  function layout() {
    var rows = [], moved = false;
    [].forEach.call(root.querySelectorAll(".qn"), function (t) {
      if (t.closest(".exb,.multi")) return;
      var n = parseInt(t.textContent, 10), gs = ans[n], host = t.closest(".qt,.hrow,.qcell") || (t.parentNode.className === "qg" && t.closest(".qi")) || t.parentNode, tick = host.querySelector(".icc,.ick");
      var td = t.closest("td"), row = td ? null : t.closest(".qt,.hrow,.stem,.sentr,.mrow,.notesline,.flowstep"), pr = root.querySelector('.icpr[data-n="' + n + '"]');
      if (!tick && pr) tick = pr.querySelector(".icc,.ick");
      if (!tick && !gs) return;
      if (row && (row.querySelectorAll(".qn").length > 1 || row.closest(".notesheet.plain"))) row = null; /* đoạn tóm tắt: ngay sau ô điền */
      var fig = row && row.closest(".figside") ? row : null; if (fig) row = null; /* cột chú thích cạnh hình hẹp: cặp nút xuống dưới ô điền */
      var box = td && host.classList.contains("qcell") && td.querySelectorAll(".qn").length === 1 ? td : fig || host;
      if (!pr) { pr = el("span", "icpr"); pr.setAttribute("data-n", n); }
      if (pr.parentNode !== box) { box.appendChild(pr); moved = true; }
      pr.classList.toggle("side", !!row); pr.classList.toggle("cell", !!(td || fig));
      if (gs) {
        var b = pr.querySelector(".icst"), c = gs.reduce(function (x, g) { return x + g.m.length; }, 0);
        if (!b) { b = el("button", "icst"); b.type = "button"; b.setAttribute("data-n", n); pr.insertBefore(b, pr.firstChild); }
        b.setAttribute("data-c", c || ""); b.setAttribute("aria-label", "Students, câu " + n + ": " + c + " em đã trả lời");
      }
      if (tick && tick.parentNode !== pr) { [].forEach.call(pr.querySelectorAll(".icc,.ick"), function (o) { o.remove(); }); pr.appendChild(tick); moved = true; }
      if (row) { row.classList.add("icrow"); row.classList.toggle("icrow1", !gs); rows.push([row, pr]); if (ro) ro.observe(row); }
    });
    /* đo hết rồi mới đặt; các khung có lề hơi khác nhau vẫn thẳng một cột */
    var ms = rows.map(function (x) { var r = x[0].getBoundingClientRect(); return { r: r, y: firstLine(x[0]) }; });
    rows.forEach(function (x, i) {
      var m = ms[i]; if (!m.r.width || !m.y) return;
      var edge = ms.reduce(function (e, o) { return o.r.width && Math.abs(o.r.right - m.r.right) < 40 ? Math.min(e, o.r.right) : e; }, m.r.right);
      var top = Math.round(m.y - m.r.top - x[0].clientTop - 14) + "px", right = Math.round(m.r.right - edge) + (x[0].closest(".flow") ? 10 : 0) + "px";
      if (x[1].style.top !== top) x[1].style.top = top; if (x[1].style.right !== right) { x[1].style.right = right; x[0].style.setProperty("--icr", right); }
    });
    if (moved) popNear();
  }
  /* hộp đáp án sau khi Check (trang tự đặt theo chỗ cũ của nút) về cạnh nút Check */
  function popNear() {
    var p = document.querySelector(".icpop"), k = p && p.firstElementChild, n = k && parseInt((k.textContent.match(/\d+/) || [])[0], 10), b = n && root.querySelector('.icpr[data-n="' + n + '"]>.icc,.icpr[data-n="' + n + '"]>.ick');
    if (!b) return; var r = b.getBoundingClientRect(), y = r.bottom + 6; if (y + p.offsetHeight > window.innerHeight - 8) y = Math.max(8, r.top - p.offsetHeight - 6);
    p.style.top = y + "px"; p.style.left = Math.max(8, Math.min(window.innerWidth - p.offsetWidth - 8, r.left)) + "px";
  }
  /* Listening vẽ lại nút Check sau khi gọi show: đưa về cặp ngay trước khi màn hình kịp hiện */
  function loose() { return [].some.call(root.querySelectorAll(".icc,.ick"), function (t) { return t.parentNode.className.indexOf("icpr") < 0 && !t.closest(".multi,.exb"); }); }
  function buttons(rt) {
    /* đổi khung trên điện thoại, kéo thanh chia, A+/A-: xếp lại ngay */
    if (!ro && window.ResizeObserver) ro = new window.ResizeObserver(function () { if (root) layout(); });
    layout();
    if (!mo) { mo = new window.MutationObserver(function () { if (loose()) layout(); if (sc && sc[0].scrollTop !== sc[1]) sc[0].scrollTop = sc[1]; popNear(); });
      /* bấm Check làm trang vẽ lại câu hỏi, có lúc ngắn đi nên khung câu hỏi bị trượt: trả về đúng chỗ đang xem */
      document.addEventListener("click", function (e) { if (!root || !e.target.closest || !e.target.closest(".icc,.ick,.icu")) return; sc = [root, root.scrollTop]; window.setTimeout(function () { sc = null; }, 0); }, true);
      window.addEventListener("resize", function () { if (root) layout(); }); }
    if (mo.rt !== rt) { mo.disconnect(); mo.observe(rt, { childList: true, subtree: true }); mo.rt = rt; }
  }
  function closePop() { at = null; if (pop) pop.style.display = "none"; }
  function openPop(t) {
    var n = parseInt(t.getAttribute("data-n"), 10), gs = ans[n], r = t.getBoundingClientRect(); if (!gs || window.innerWidth <= 640) return closePop();
    at = t; if (!pop) { pop = el("div", "icqp"); document.body.appendChild(pop); }
    pop.innerHTML = ""; pop.appendChild(el("div", "icqh", "Câu " + n));
    if (!gs.length) pop.appendChild(el("div", "icqm", "Chưa có em nào trả lời"));
    gs.forEach(function (g) {
      var w = el("div", "icqr"), a = el("div", "icqa"); a.appendChild(el("b", "", g.t)); if (g.x) a.appendChild(el("span", "", " " + g.x));
      w.appendChild(a); w.appendChild(el("i", "icqc", String(g.m.length))); var ns = el("div", "icqn"); g.m.forEach(function (x) { ns.appendChild(el("span", "", x)); }); w.appendChild(ns); pop.appendChild(w);
    });
    pop.style.display = "block"; var h = pop.offsetHeight, y = r.bottom + 6; if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 6);
    pop.style.top = y + "px"; pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 8)) + "px";
  }
  function numOf(e) { var t = e.target && e.target.closest ? e.target.closest(".icst") : null; return t && root && root.contains(t) ? t : null; }
  document.addEventListener("pointerover", function (e) { var t = numOf(e); if (t && t !== at) openPop(t); });
  document.addEventListener("focusin", function (e) { var t = numOf(e); if (t && t !== at) openPop(t); });
  document.addEventListener("focusout", function (e) { if (at && numOf(e) === at) closePop(); });
  document.addEventListener("pointerout", function (e) { if (e.pointerType !== "touch" && at && numOf(e) === at && !at.contains(e.relatedTarget)) closePop(); });
  document.addEventListener("pointerdown", function (e) { if (at && numOf(e) !== at) closePop(); });
  document.addEventListener("scroll", function (e) { if (at && e.target.contains(at)) closePop(); }, true);
  var st = document.createElement("style");
  /* .rn: số câu lặp ở đầu dòng câu điền từ, đã có số cạnh ô điền nên ẩn */
  st.textContent = "#qs .rn,#pw .rn{display:none!important}#pw .sentr:not(.qa):has(.rn){padding-left:0!important}" +
    ".gbhere{font:400 16px/1.4 Be Vietnam Pro,Aptos,-apple-system,sans-serif;color:#111}.gbhere .ght{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px}.gbhere .ghn{font-size:14px;color:#555;margin:0}.gbhere .gho{flex:none;font-size:14px;font-weight:600;min-height:44px;padding:0;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:5px;text-decoration-color:#E0AE3E;white-space:nowrap}.gbhere .gho[hidden]{display:none}" +
    ".gbhere button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;margin:0}.gbhere .ghg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:8px}" +
    ".gbhere .ghr{min-height:44px;padding:6px 8px;border-radius:22px;background:#111;color:#fff;font-size:13px!important;line-height:1.25;font-weight:700;text-align:center;overflow-wrap:anywhere}.gbhere .ghr[aria-pressed=false]{background:#f1f2f4;color:#737881;font-weight:400}.gbhere button:focus-visible{outline:2px solid #111;outline-offset:1px}" +
    /* đáp án in đậm làm ô điền (rộng theo ch) giãn ra, đẩy cặp nút: đậm bằng nét viền thay vì đổi độ đậm chữ */
    "#qs .gap.icok:not(.big),#qs .gap.icbad:not(.big){font-weight:inherit;-webkit-text-stroke:.5px currentColor}" +
    ".icpr{display:inline-flex;align-items:center;gap:6px;vertical-align:middle;margin:0 6px;height:28px;line-height:1;white-space:nowrap}.icpr.cell{display:flex;flex:0 0 100%;margin:4px 0 0}.icpr>.icc,.icpr>.ick{position:static!important;transform:none!important;flex:none!important;display:inline-flex!important;align-items:center;justify-content:center;margin:0!important;padding:0!important;width:28px!important;min-width:28px!important;height:28px!important;min-height:0!important}" +
    ".icrow{position:relative!important;box-sizing:border-box}:is(#pw,#qs) .icrow.icrow.icrow.icrow{padding-right:calc(138px + var(--icr,0px))!important}:is(#pw,#qs) .icrow.icrow.icrow.icrow1.icrow1{padding-right:calc(40px + var(--icr,0px))!important}#pw .mrow.icrow.icrow.icrow:not(.multi)>.qi{max-width:100%!important;flex-shrink:1!important}.icrow .qi,.icrow .qg{position:static!important}.icpr.side{position:absolute;margin:0}td .qi:has(.icpr){flex-wrap:wrap!important}@media(max-width:640px){:is(#pw,#qs) .icrow.icrow.icrow.icrow.icrow{padding-right:calc(40px + var(--icr,0px))!important}}" +
    ".icst{display:inline-flex;align-items:center;flex:none;justify-content:center;width:94px!important;min-width:0!important;height:24px!important;min-height:0!important;margin:0!important;padding:0!important;border:1px solid #d5d8dd!important;border-radius:12px!important;background:#fff!important;color:#555!important;font:600 12px/1 Be Vietnam Pro,Aptos,-apple-system,sans-serif!important;white-space:nowrap;vertical-align:middle;cursor:default}.icst:before{content:\"Students\"}.icst:not([data-c=\"\"]):after{content:attr(data-c);margin-left:5px;color:#111}.icst:hover,.icst:focus-visible{background:#111!important;color:#fff!important;border-color:#111!important}.icst:hover:after,.icst:focus-visible:after{color:#fff!important}@media(max-width:640px){.icst{display:none!important}}" +
    ".ichas{position:relative}.icnc{position:absolute;top:-9px;right:-7px;z-index:2;padding:3px 6px;border-radius:10px;background:#111;color:#fff;font:700 12px/1 Be Vietnam Pro,Aptos,-apple-system,sans-serif}.icnc:before{content:attr(data-c)}" +
    ".icnc:hover:after{content:attr(data-names);position:absolute;left:0;bottom:calc(100% + 6px);z-index:60;white-space:pre;text-align:left;font:600 14px/1.4 Be Vietnam Pro,Aptos,-apple-system,sans-serif;padding:6px 10px;border-radius:10px;background:#111;color:#fff;pointer-events:none}" +
    ".icqp{position:fixed;z-index:9999;display:none;box-sizing:border-box;min-width:200px;max-width:360px;padding:10px 14px 12px;border-radius:14px;background:#fff;border:1px solid #dcdfe4;box-shadow:0 8px 28px rgba(0,0,0,.16);color:#111;font:400 15px/1.35 Be Vietnam Pro,Aptos,-apple-system,sans-serif;text-align:left;pointer-events:none}" +
    ".icqh{font-size:13px;font-weight:700;color:#666}.icqr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;align-items:start;margin-top:8px}.icqr+.icqr{margin-top:10px;padding-top:10px;border-top:1px solid #e3e5e9}.icqa{overflow-wrap:anywhere;font-size:16px!important;color:#111}.icqn{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px}.icqn span{padding:3px 9px;border-radius:12px;background:#eceef1;color:#4a4f57;font-size:13px!important;font-weight:400;line-height:1.35}.icqc{padding:4px 7px;border-radius:10px;background:#111;color:#fff;font:700 12px/1 Be Vietnam Pro,Aptos,-apple-system,sans-serif}.icqm{grid-column:1/-1;font-size:14px;color:#555}.icqh+.icqm{margin-top:4px}" +
    "@media(max-width:640px){.icnc{display:none!important}}";
  document.head.appendChild(st);
  /* danh sách em cho remote trên điện thoại (inclass-remote.js) */
  function all() { return rows.map(function (r) { return { k: key(r), name: r.name, on: isOn(r), far: live.length > 0 && live.indexOf(r.cls) < 0 && rows.some(function (x) { return live.indexOf(x.cls) > -1; }), flip: function () { st.s[key(r)] = isOn(r) ? 0 : 1; changed(); } }; }); }
  window.GBHere = { on: on, list: list, show: show, start: start, all: all, online: online };
})();
