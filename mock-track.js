/* mock-track.js - theo dõi cách học sinh làm bài Mock, dùng chung cho mọi file Mock.
   Học sinh không thấy gì. Dữ liệu đi theo bản nháp (khóa trk) và theo bài nộp (answers.trk).
   Cách gắn vào một file Mock:
     1. <script src="../../mock-track.js?v=1"></script> trước script chính.
     2. Sau khi nạp bản nháp:  GBTrack.load(draft.trk);
     3. Khi bắt đầu làm:       GBTrack.start({ answers: fn trả {q1:'A',...}, used: fn trả số giây đã làm,
                                               notes: fn trả object ghi chú, hl: fn trả object highlight });
     4. Khi lưu nháp:          body.trk = GBTrack.get();
     5. Khi nộp một part:      var p = GBTrack.pack(answers, qids);  gửi p.answers và p.seconds (p_duration_seconds).
   Giáo viên: GBTrack.review(answers.trk, seconds, nQuestions) trả {level, flags, mins, avg, changes, tabs}. */
(function () {
  "use strict";
  var MAXEV = 400;
  var T = { q: {}, ev: [], tab: 0, away: 0, act: 0 };
  var cfg = null, prev = {}, timer = null, hiddenAt = 0, lastPackUsed = 0;

  function used() { return cfg && cfg.used ? Math.floor(cfg.used() || 0) : (T.act || 0); }
  function empty(v) { return v === undefined || v === null || String(v).trim() === ""; }

  function tick() {
    if (!cfg) return;
    if (!cfg.used && document.visibilityState === "visible") T.act = (T.act || 0) + 1;
    var a = {}; try { a = cfg.answers() || {}; } catch (e) { return; }
    var now = used();
    for (var k in a) {
      if (!Object.prototype.hasOwnProperty.call(a, k)) continue;
      var v = a[k], was = prev[k];
      if (String(v === undefined || v === null ? "" : v) === String(was === undefined || was === null ? "" : was)) continue;
      prev[k] = v;
      var n = k.replace(/^q/, ""), rec = T.q[k] || (T.q[k] = { c: 0, t: now });
      if (empty(v)) continue;
      rec.c++; rec.l = now;
      if (T.ev.length < MAXEV) T.ev.push(n + ":" + now);
    }
  }

  function onVis() {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); }
    else if (hiddenAt) { T.tab++; T.away += Math.round((Date.now() - hiddenAt) / 1000); hiddenAt = 0; }
  }
  document.addEventListener("visibilitychange", onVis);

  function median(a) { if (!a.length) return 0; a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }

  window.GBTrack = {
    load: function (d) {
      if (d && typeof d === "object") { T = { q: d.q || {}, ev: d.ev || [], tab: d.tab || 0, away: d.away || 0, act: d.act || 0 }; }
      for (var k in T.q) prev[k] = prev[k];
    },
    start: function (c) {
      cfg = c; try { var a = c.answers() || {}; for (var k in a) prev[k] = a[k]; } catch (e) {}
      lastPackUsed = used();
      if (!timer) timer = setInterval(tick, 1000);
    },
    get: function () { tick(); return T; },
    pack: function (answers, qids) {
      tick();
      var keep = null; if (qids) { keep = {}; qids.forEach(function (n) { keep["q" + n] = 1; }); }
      var q = {}, ev = [];
      for (var k in T.q) if (!keep || keep[k]) q[k] = T.q[k];
      T.ev.forEach(function (s) { if (!keep || keep["q" + s.split(":")[0]]) ev.push(s); });
      var notes = 0, hl = 0;
      try { if (cfg && cfg.notes) { var o = cfg.notes() || {}; for (var a in o) if (!empty(o[a])) notes++; } } catch (e) {}
      try { if (cfg && cfg.hl) { var h = cfg.hl() || {}; for (var b in h) hl += Array.isArray(h[b]) ? h[b].length : (h[b] ? 1 : 0); } } catch (e) {}
      var now = used(), secs = Math.max(0, now - lastPackUsed); lastPackUsed = now;
      var out = {}; for (var x in answers) out[x] = answers[x];
      out.trk = { v: 1, q: q, ev: ev, tab: T.tab, away: T.away, notes: notes, hl: hl, secs: secs, total: now };
      return { answers: out, seconds: secs };
    },
    review: function (trk, seconds, nq) {
      var flags = [], t = trk || {};
      if (!trk) return { level: "none", flags: ["Không có số liệu theo dõi (bài nộp trước khi có)"], mins: seconds ? Math.round(seconds / 6) / 10 : null };
      var qs = t.q || {}, ids = Object.keys(qs), answered = ids.length, n = nq || answered || 1;
      var changes = 0; ids.forEach(function (k) { changes += Math.max(0, (qs[k].c || 0) - 1); });
      var secs = seconds || t.secs || 0, avg = answered ? secs / answered : 0;
      var times = (t.ev || []).map(function (s) { return +s.split(":")[1]; }).sort(function (x, y) { return x - y; });
      var gaps = []; for (var i = 1; i < times.length; i++) gaps.push(times[i] - times[i - 1]);
      var med = median(gaps);
      if (answered >= 8 && avg < 20) flags.push("Trung bình " + Math.round(avg) + " giây mỗi câu, rất nhanh");
      if (gaps.length >= 8 && med <= 3) flags.push("Chọn đáp án liên tiếp, cách nhau khoảng " + Math.round(med) + " giây");
      if (answered >= 8 && changes === 0 && !t.notes && !t.hl) flags.push("Không đổi đáp án, không ghi chú, không highlight");
      if ((t.tab || 0) >= 5) flags.push("Rời tab " + t.tab + " lần (" + Math.round((t.away || 0) / 60) + " phút)");
      var level = flags.length >= 2 ? "warn" : flags.length === 1 ? "watch" : "ok";
      return { level: level, flags: flags, mins: Math.round(secs / 6) / 10, avg: Math.round(avg), changes: changes, tabs: t.tab || 0, notes: t.notes || 0, hl: t.hl || 0 };
    }
  };
})();
