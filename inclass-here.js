/* In-class: danh sách học sinh được giao bài (hàm teacher_roster ở Supabase, kể cả em chưa làm).
   Bấm vào tên để đậm (đang trong buổi học) hoặc nhạt. Số đếm và kết quả trên bài chỉ tính em đang đậm.
   Mặc định: lớp đang trong giờ học thì đậm, lớp khác nhạt; không lớp nào trong giờ học thì đậm hết.
   Lưu trên máy theo ngày, dùng chung cho mọi file In-class. */
(function () {
  var KEY = "gbic_on", cb = null, box = null, sig = "", rows = [], roster = null, job = null;
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  /* s: em đã bấm (1 đậm, 0 nhạt); l: các lớp trong giờ học lần gần nhất */
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || "{}"); if (o && o.d === today() && o.s) return { d: o.d, s: o.s, l: o.l || [] }; } catch (e) { } return { d: today(), s: {}, l: [] }; }
  var st = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } }
  function key(r) { return r.name + "|" + r.cls; }
  function on(k) {
    if (st.d !== today()) st = load();
    if (roster && !roster.some(function (r) { return key(r) === k; })) return false;
    if (k in st.s) return !!st.s[k];
    return !rows.some(function (r) { return st.l.indexOf(r.cls) > -1; }) || st.l.indexOf(k.slice(k.lastIndexOf("|") + 1)) > -1;
  }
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
    sig = s; box = el("div", "gbhere"); box._n = rows.length; box.appendChild(el("div", "ghn"));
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
          var lv = j.live || []; if (st.d !== today()) st = load();
          /* các lớp học cùng buổi (có thể lệch giờ) thì gộp lại, giữ các tên đã bấm; sang buổi của lớp khác hẳn thì bắt đầu lại */
          var add = lv.filter(function (c) { return st.l.indexOf(c) < 0; });
          if (add.length) { if (add.length === lv.length) { if (st.l.length) st.s = {}; st.l = lv; } else st.l = st.l.concat(add); save(); }
          redraw(); paint();
        }).catch(function () { });
    };
    job(); setInterval(job, 60000);
  }
  /* bấm ở tab hoặc khung khác (trang In-class gộp) thì ở đây đổi theo */
  window.addEventListener("storage", function (e) { if (e.key === KEY) { st = load(); paint(); if (cb) cb(); } });
  /* câu trả lời của các em, không cần Check.
     items: [{n, ans: [[câu trả lời, tên]...], chips: [nút], bank: [[mã, nội dung]...]}]. chips: số em ở góc nút, rê chuột hiện tên.
     Mọi dạng: rê chuột (hoặc chạm) vào số câu thì hiện khung ghi từng câu trả lời, số em và tên; bank để ghi kèm nội dung của mã.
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
      gs.sort(function (a, b) { return b.m.length - a.m.length; });
      gs.forEach(function (g) { (it.bank || []).forEach(function (b) { if (b[0] === g.t) g.x = b[1]; }); });
      ans[it.n] = gs;
    });
    buttons(rt);
    if (at) { if (document.contains(at)) openPop(at); else closePop(); }
  }
  /* nút "Students" ở mỗi câu có trong items: rê chuột (hoặc chạm) thì hiện khung như rê vào số câu.
     Chữ và số nằm trong CSS, không phải chữ của trang, để không lệch highlight. */
  function buttons(rt) {
    [].forEach.call(rt.querySelectorAll(".qn"), function (t) {
      var n = parseInt(t.textContent, 10), gs = ans[n]; if (!gs || t.closest(".exb")) return;
      var row = t.closest(".mrow,.hrow,.qcell,.qt,.sentr,.qi") || t.parentNode, gap = rt.querySelector('input.gap[data-q="' + n + '"]') || row.querySelector("input.gap");
      var a = gap ? gap.closest(".gw") || gap : null, cell = a && a.closest("td"), b = rt.querySelector('.icst[data-n="' + n + '"]');
      if (!b) { b = el("button", "icst"); b.type = "button"; b.setAttribute("data-n", n); }
      if (cell) { var q = a.closest(".qi"); if (q && cell.contains(q) && getComputedStyle(q).display === "block") cell = q; if (b.parentNode !== cell) cell.appendChild(b); }
      else if (a) { if (b.previousElementSibling !== a) a.parentNode.insertBefore(b, a.nextSibling); }
      else if (b.parentNode !== row) row.appendChild(b);
      var c = gs.reduce(function (x, g) { return x + g.m.length; }, 0); b.setAttribute("data-c", c || ""); b.setAttribute("aria-label", "Students, câu " + n + ": " + c + " em đã trả lời");
    });
  }
  function closePop() { at = null; if (pop) pop.style.display = "none"; }
  function openPop(t) {
    var n = parseInt(t.getAttribute("data-n") || t.textContent, 10), gs = ans[n], r = t.getBoundingClientRect(); if (!gs || window.innerWidth <= 640) return closePop();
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
  function numOf(e) { var t = e.target && e.target.closest ? e.target.closest(".qn,.icst") : null; return t && root && root.contains(t) ? t : null; }
  document.addEventListener("pointerover", function (e) { var t = numOf(e); if (t && t !== at) openPop(t); });
  document.addEventListener("focusin", function (e) { var t = numOf(e); if (t && t !== at) openPop(t); });
  document.addEventListener("focusout", function (e) { if (at && numOf(e) === at) closePop(); });
  document.addEventListener("pointerout", function (e) { if (e.pointerType !== "touch" && at && numOf(e) === at && !at.contains(e.relatedTarget)) closePop(); });
  document.addEventListener("pointerdown", function (e) { if (at && numOf(e) !== at) closePop(); });
  document.addEventListener("scroll", function (e) { if (at && e.target.contains(at)) closePop(); }, true);
  var st = document.createElement("style");
  /* .rn: số câu lặp ở đầu dòng câu điền từ, đã có số cạnh ô điền nên ẩn */
  st.textContent = "#qs .rn,#pw .rn{display:none!important}#pw .sentr:not(.qa):has(.rn){padding-left:0!important}" +
    ".gbhere{font:400 16px/1.4 Aptos,-apple-system,sans-serif;color:#111}.gbhere .ghn{font-size:14px;color:#555;margin:0 0 4px}" +
    ".gbhere button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;margin:0}.gbhere .ghg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:8px}" +
    ".gbhere .ghr{min-height:44px;padding:6px 8px;border-radius:22px;background:#111;color:#fff;font-size:13px!important;line-height:1.25;font-weight:700;text-align:center;overflow-wrap:anywhere}.gbhere .ghr[aria-pressed=false]{background:#f1f2f4;color:#737881;font-weight:400}.gbhere button:focus-visible{outline:2px solid #111;outline-offset:1px}" +
    ".icst{display:inline-flex;align-items:center;flex:none;width:auto!important;min-width:0!important;height:24px!important;min-height:0!important;margin:0 6px!important;padding:0 9px!important;border:1px solid #d5d8dd!important;border-radius:12px!important;background:#fff!important;color:#555!important;font:600 12px/1 Aptos,-apple-system,sans-serif!important;white-space:nowrap;vertical-align:middle;cursor:default}.icst:before{content:\"Students\"}.icst:not([data-c=\"\"]):after{content:attr(data-c);margin-left:5px;color:#111}.icst:hover,.icst:focus-visible{background:#111!important;color:#fff!important;border-color:#111!important}.icst:hover:after,.icst:focus-visible:after{color:#fff!important}td .icst{display:flex;margin:4px 0 0!important}@media(max-width:640px){.icst{display:none!important}}" +
    ".ichas{position:relative}.icnc{position:absolute;top:-9px;right:-7px;z-index:2;padding:3px 6px;border-radius:10px;background:#111;color:#fff;font:700 12px/1 Aptos,-apple-system,sans-serif}.icnc:before{content:attr(data-c)}" +
    ".icqp{position:fixed;z-index:9999;display:none;box-sizing:border-box;min-width:200px;max-width:360px;padding:10px 14px 12px;border-radius:14px;background:#fff;border:1px solid #dcdfe4;box-shadow:0 8px 28px rgba(0,0,0,.16);color:#111;font:400 15px/1.35 Aptos,-apple-system,sans-serif;text-align:left;pointer-events:none}" +
    ".icqh{font-size:13px;font-weight:700;color:#666}.icqr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;align-items:start;margin-top:8px}.icqr+.icqr{margin-top:10px;padding-top:10px;border-top:1px solid #e3e5e9}.icqa{overflow-wrap:anywhere;font-size:16px!important;color:#111}.icqn{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px}.icqn span{padding:3px 9px;border-radius:12px;background:#eceef1;color:#4a4f57;font-size:13px!important;font-weight:400;line-height:1.35}.icqc{padding:4px 7px;border-radius:10px;background:#111;color:#fff;font:700 12px/1 Aptos,-apple-system,sans-serif}.icqm{grid-column:1/-1;font-size:14px;color:#555}.icqh+.icqm{margin-top:4px}" +
    ".icnc:hover:after{content:attr(data-names);position:absolute;left:0;bottom:calc(100% + 6px);z-index:60;white-space:pre;text-align:left;font:600 14px/1.4 Aptos,-apple-system,sans-serif;padding:6px 10px;border-radius:10px;background:#111;color:#fff;pointer-events:none}" +
    "@media(max-width:640px){.icnc{display:none!important}}";
  document.head.appendChild(st);
  window.GBHere = { on: on, list: list, show: show, start: start };
})();
