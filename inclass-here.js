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
  var st = document.createElement("style");
  st.textContent = ".gbhere{padding:4px 0 12px;color:#111}.gbhere .ght,.gbhere .ghc{display:flex;align-items:center;justify-content:space-between;gap:8px}.gbhere .ghn{font-size:14px;color:#555}.gbhere .ghc{margin-top:10px;font-size:15px}" +
    ".gbhere .ghb{height:36px;padding:0 12px;border:0;border-radius:18px;background:#f1f2f4;color:#111;font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap}" +
    ".gbhere .ghg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:2px 10px;margin-top:4px}.gbhere .ghr{display:flex;align-items:center;gap:10px;min-height:44px;padding:4px 6px;border-radius:10px;font-size:16px;line-height:1.3;cursor:pointer}.gbhere .ghr:hover{background:#f6f7f8}" +
    ".gbhere input{width:20px;height:20px;flex:none;margin:0;accent-color:#111;cursor:pointer}";
  document.head.appendChild(st);
  window.GBHere = { on: on, list: list };
})();
