/* In-class: danh sách học sinh đã làm bài, tick em có mặt trong buổi học.
   Nhãn đếm và kết quả trên bài chỉ tính em được tick; chưa tick ai thì tính tất cả.
   Tick lưu trên máy theo ngày, dùng chung cho mọi file In-class (Reading, Listening, AC12...). */
(function () {
  var KEY = "gbic_here", cb = null, box = null, sig = "", rows = [];
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || "{}"); if (o && o.d === today() && o.s) return o.s; } catch (e) { } return {}; }
  var sel = load(), day = today();
  function save() { day = today(); try { localStorage.setItem(KEY, JSON.stringify({ d: day, s: sel })); } catch (e) { } }
  function key(r) { return r.name + "|" + r.cls; }
  /* list: khóa "tên|lớp" của mọi em trong bài đang mở */
  function on(k, list) { if (day !== today()) { sel = load(); day = today(); } return !!sel[k] || !list.some(function (x) { return sel[x]; }); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function changed() { save(); paint(); if (cb) cb(); }
  function setAll(list, v) { list.forEach(function (r) { if (v) sel[key(r)] = 1; else delete sel[key(r)]; }); changed(); }
  function paint() {
    if (!box) return; var n = rows.filter(function (r) { return sel[key(r)]; }).length;
    box.querySelector(".ghn").textContent = n ? "Có mặt " + n + "/" + rows.length : "Chưa tick ai, đang tính tất cả " + rows.length + " em";
    box.querySelector(".ghx").style.visibility = n ? "" : "hidden";
    [].forEach.call(box.querySelectorAll("input"), function (i) { i.checked = !!sel[i._k]; });
    [].forEach.call(box.querySelectorAll(".gha"), function (b) { b.textContent = b._r.every(function (r) { return sel[key(r)]; }) ? "Bỏ cả lớp" : "Tick cả lớp"; });
  }
  /* trả về cùng một khung nếu danh sách không đổi, để không mất thao tác đang bấm */
  function list(rs, change) {
    cb = change; var s = JSON.stringify(rs.map(key).sort()); if (box && s === sig) return box;
    sig = s; rows = rs.slice().sort(function (a, b) { return a.cls.localeCompare(b.cls) || a.name.localeCompare(b.name, "vi"); });
    box = el("div", "gbhere"); var top = el("div", "ght"); top.appendChild(el("span", "ghn"));
    var x = el("button", "ghb ghx", "Bỏ tick hết"); x.onclick = function () { setAll(rows, false); }; top.appendChild(x); box.appendChild(top);
    var by = {}, order = []; rows.forEach(function (r) { if (!by[r.cls]) { by[r.cls] = []; order.push(r.cls); } by[r.cls].push(r); });
    order.forEach(function (c) {
      var g = by[c], hd = el("div", "ghc"); hd.appendChild(el("b", "", c || "Chưa có lớp"));
      var a = el("button", "ghb gha"); a._r = g; a.onclick = function () { setAll(g, !g.every(function (r) { return sel[key(r)]; })); }; hd.appendChild(a); box.appendChild(hd);
      var gr = el("div", "ghg"); g.forEach(function (r) {
        var l = el("label", "ghr"), i = el("input"); i.type = "checkbox"; i._k = key(r);
        i.onchange = function () { if (i.checked) sel[i._k] = 1; else delete sel[i._k]; changed(); };
        l.appendChild(i); l.appendChild(el("span", "", r.name)); gr.appendChild(l);
      }); box.appendChild(gr);
    });
    paint(); return box;
  }
  /* tick ở tab hoặc khung khác (trang In-class gộp) thì ở đây đổi theo */
  window.addEventListener("storage", function (e) { if (e.key === KEY) { sel = load(); day = today(); paint(); if (cb) cb(); } });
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
  st.textContent = ".gbhere{padding:4px 0 12px;color:#111}.gbhere .ght,.gbhere .ghc{display:flex;align-items:center;justify-content:space-between;gap:8px}.gbhere .ghn{font-size:14px;color:#555}.gbhere .ghc{margin-top:10px;font-size:15px}" +
    ".gbhere .ghb{height:36px;padding:0 12px;border:0;border-radius:18px;background:#f1f2f4;color:#111;font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap}" +
    ".gbhere .ghg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:2px 10px;margin-top:4px}.gbhere .ghr{display:flex;align-items:center;gap:10px;min-height:44px;padding:4px 6px;border-radius:10px;font-size:16px;line-height:1.3;cursor:pointer}.gbhere .ghr:hover{background:#f6f7f8}" +
    ".gbhere input{width:20px;height:20px;flex:none;margin:0;accent-color:#111;cursor:pointer}" +
    ".ichas{position:relative}.icnc{position:absolute;top:-9px;right:-7px;z-index:2;padding:3px 6px;border-radius:10px;background:#111;color:#fff;font:700 12px/1 Aptos,-apple-system,sans-serif}.icnc:before{content:attr(data-c)}" +
    ".icga{display:flex;flex-wrap:wrap;gap:6px 14px;flex:none;width:100%;grid-column:1/-1;margin:2px 0 8px;line-height:1.3;text-align:left}td>.icga{width:auto}.icgq{display:inline-flex;flex-wrap:wrap;align-items:center;gap:5px;min-width:0;font-style:normal}.icgq:before{content:attr(data-q);font:700 13px/1 Aptos,-apple-system,sans-serif;color:#666}" +
    ".icap{position:relative;display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:3px 4px 3px 10px;border-radius:12px;background:#f1f2f4;color:#111;font:600 14px/1.3 Aptos,-apple-system,sans-serif;overflow-wrap:anywhere;white-space:normal}.icap:before{content:attr(data-t)}.icac{flex:none;padding:3px 6px;border-radius:10px;background:#111;color:#fff;font:700 12px/1 Aptos,-apple-system,sans-serif}.icac:before{content:attr(data-c)}" +
    ".icnc:hover:after,.icap:hover:after{content:attr(data-names);position:absolute;left:0;bottom:calc(100% + 6px);z-index:60;white-space:pre;text-align:left;font:600 14px/1.4 Aptos,-apple-system,sans-serif;padding:6px 10px;border-radius:10px;background:#111;color:#fff;pointer-events:none}" +
    "@media(max-width:640px){.icnc,.icga{display:none!important}}";
  document.head.appendChild(st);
  window.GBHere = { on: on, list: list, show: show };
})();
