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
    [].forEach.call(box.querySelectorAll(".gha"), function (b) { b.textContent = b._r.every(isOn) ? "Bỏ cả lớp" : "Chọn cả lớp"; });
  }
  function order(rs) { return rs.slice().sort(function (a, b) { return a.cls.localeCompare(b.cls) || a.name.localeCompare(b.name, "vi"); }); }
  /* rs: em đã làm bài, chỉ dùng khi chưa lấy được danh sách giao bài. Danh sách không đổi thì trả về đúng khung cũ. */
  function list(rs, change) {
    cb = change; rows = order(roster || rs); var s = JSON.stringify(rows.map(key)); if (box && s === sig) { paint(); return box; }
    sig = s; box = el("div", "gbhere"); box._n = rows.length; box.appendChild(el("div", "ghn"));
    var by = {}, cs = []; rows.forEach(function (r) { if (!by[r.cls]) { by[r.cls] = []; cs.push(r.cls); } by[r.cls].push(r); });
    cs.forEach(function (c) {
      var g = by[c], hd = el("div", "ghc"), a = el("button", "gha"), gr = el("div", "ghg"); hd.appendChild(el("b", "", c || "Chưa có lớp"));
      a.type = "button"; a._r = g; a.onclick = function () { var v = g.every(isOn) ? 0 : 1; g.forEach(function (r) { st.s[key(r)] = v; }); changed(); }; hd.appendChild(a); box.appendChild(hd);
      g.forEach(function (r) { var b = el("button", "ghr", r.name); b.type = "button"; b._r = r; b.onclick = function () { st.s[key(r)] = isOn(r) ? 0 : 1; changed(); }; gr.appendChild(b); });
      box.appendChild(gr);
    });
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
  /* câu trả lời của các em ngay tại câu, không cần Check.
     items: [{n, ans: [[câu trả lời, tên]...], chips: [nút]} hoặc {n, ans, el: ô điền / ô thả}].
     Nút chọn thì có số ở góc; ô điền và ô thả thì ghi từng câu trả lời kèm số em ngay dưới dòng đó. Rê chuột hiện tên.
     Chữ nằm ở thuộc tính data-*, CSS vẽ ra, để không lẫn vào chữ của đề (highlight và chấm đọc chữ của đề). */
  function mk(cls, a) { var e = el("i", cls); for (var k in a) e.setAttribute("data-" + k, a[k]); return e; }
  function place(q, it) {
    var x = it.el, d = function (e) { return getComputedStyle(e).display; }, f = x.closest(".frm .qi,td .qi"), r = x.closest("td") ? null : x.closest(".sentr"), box;
    if (f && f.closest("td") && /flex/.test(d(f))) f = null;
    function row(e) { return /grid/.test(d(e)) || (/flex/.test(d(e)) && !/column/.test(getComputedStyle(e).flexDirection)); }
    function boxIn(par, before) { var b = el("div", "icga"); par.insertBefore(b, before); return b; }
    /* Listening: dòng câu có đường kẻ dưới thì đặt trên đường kẻ; dòng khác thì đặt ngay dưới dòng */
    if (r && (!/flex/.test(d(r)) || (getComputedStyle(r).flexWrap !== "nowrap" && getComputedStyle(r).borderBottomStyle !== "none"))) { box = r.querySelector(":scope>.icga") || boxIn(r, null); box.appendChild(q); return; }
    if (!f) while (x.parentNode && x.tagName !== "TD" && (/^(inline|contents)/.test(d(x)) || row(x.parentNode))) x = x.parentNode;
    if (f || x.tagName === "TD") { x = f || x; box = x.querySelector(":scope>.icga") || boxIn(x, null); }
    else { box = x.nextElementSibling; if (!box || !box.classList.contains("icga")) box = boxIn(x.parentNode, x.nextSibling); }
    var nx = [].filter.call(box.children, function (c) { return +c.getAttribute("data-q") > it.n; })[0] || null; box.insertBefore(q, nx);
  }
  function show(root, items, norm) {
    if (!root) return;
    items.forEach(function (it) {
      var by = {}, gs = []; it.ans.forEach(function (a) { var t = String(a[0] == null ? "" : a[0]).trim(), k = norm(t); if (!k) return; if (!by[k]) gs.push(by[k] = { t: t, m: [] }); by[k].m.push(a[1]); });
      if (it.chips) { [].forEach.call(it.chips, function (b) {
        var g = by[norm(b.textContent.trim())], c = b.querySelector(".icnc"); if (!g) { if (c) c.remove(); return; }
        if (!c) { c = mk("icnc", {}); b.appendChild(c); b.classList.add("ichas"); }
        c.setAttribute("data-c", g.m.length); c.setAttribute("data-names", g.m.join("\n"));
      }); return; }
      gs.sort(function (a, b) { return b.m.length - a.m.length; });
      var q = root.querySelector('.icgq[data-q="' + it.n + '"]'), sg = JSON.stringify(gs);
      if (!gs.length) { if (q) { var o = q.parentNode; q.remove(); if (!o.children.length) o.remove(); } return; }
      if (q && q._s === sg) return;
      if (!q) { q = mk("icgq", { q: it.n }); place(q, it); }
      q._s = sg; q.innerHTML = ""; gs.forEach(function (g) { var a = mk("icap", { t: g.t, names: g.m.join("\n") }); a.appendChild(mk("icac", { c: g.m.length })); q.appendChild(a); });
    });
  }
  var st = document.createElement("style");
  st.textContent = ".gbhere{font:400 16px/1.4 Aptos,-apple-system,sans-serif;color:#111}.gbhere .ghn{font-size:14px;color:#555;margin:0 0 4px}.gbhere .ghc{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:14px 0 4px}" +
    ".gbhere button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;margin:0}.gbhere .gha{min-height:36px;padding:6px 12px;border-radius:9999px;background:#f1f2f4;font-size:14px;font-weight:600}.gbhere .ghg{display:grid;grid-template-columns:1fr 1fr;gap:0 8px}" +
    ".gbhere .ghr{min-height:44px;padding:6px 8px;border-radius:10px;text-align:left;font-weight:700;overflow-wrap:anywhere}.gbhere .ghr[aria-pressed=false]{font-weight:400;color:#9a9fa8}.gbhere .ghr:hover{background:#f1f2f4}.gbhere button:focus-visible{outline:2px solid #111;outline-offset:1px}" +
    ".ichas{position:relative}.icnc{position:absolute;top:-9px;right:-7px;z-index:2;padding:3px 6px;border-radius:10px;background:#111;color:#fff;font:700 12px/1 Aptos,-apple-system,sans-serif}.icnc:before{content:attr(data-c)}" +
    ".icga{display:flex;flex-wrap:wrap;gap:6px 14px;flex:none;width:100%;grid-column:1/-1;margin:2px 0 8px;line-height:1.3;text-align:left}td>.icga{width:auto}.icgq{display:inline-flex;flex-wrap:wrap;align-items:center;gap:5px;min-width:0;font-style:normal}.icgq:before{content:attr(data-q);font:700 13px/1 Aptos,-apple-system,sans-serif;color:#666}" +
    ".icap{position:relative;display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:3px 4px 3px 10px;border-radius:12px;background:#f1f2f4;color:#111;font:600 14px/1.3 Aptos,-apple-system,sans-serif;overflow-wrap:anywhere;white-space:normal}.icap:before{content:attr(data-t)}.icac{flex:none;padding:3px 6px;border-radius:10px;background:#111;color:#fff;font:700 12px/1 Aptos,-apple-system,sans-serif}.icac:before{content:attr(data-c)}" +
    ".icnc:hover:after,.icap:hover:after{content:attr(data-names);position:absolute;left:0;bottom:calc(100% + 6px);z-index:60;white-space:pre;text-align:left;font:600 14px/1.4 Aptos,-apple-system,sans-serif;padding:6px 10px;border-radius:10px;background:#111;color:#fff;pointer-events:none}" +
    "@media(max-width:640px){.icnc,.icga{display:none!important}}";
  document.head.appendChild(st);
  window.GBHere = { on: on, list: list, show: show, start: start };
})();
