/* Kiểm In-class có giống hệt bài học sinh (Practice, Mock) không: mở trang thật trên Chrome ngầm,
   đi qua từng phần, so toàn bộ chữ trong khung đề (lời dẫn, bảng giải thích, câu hỏi, nút chọn) và bài đọc.
   Chạy tay:  node tools/check-inclass.mjs            (mọi cặp)
              node tools/check-inclass.mjs ielts10    (cặp có tên chứa chữ này)
   Tự chạy trước mỗi lần git push nhờ .githooks/pre-push. Không gọi server, không vào room thật. */
import './check-nen.cjs';
import { spawn, execFileSync } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const TABS = 6, wait = ms => new Promise(r => setTimeout(r, ms));
const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1 << 28 });
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const REV = opt("--rev"), BASE = opt("--base");           // --rev: kiểm đúng bản sắp đẩy, không phải file đang sửa dở
const root = git("rev-parse", "--show-toplevel").trim(); process.chdir(root);
const files = new Set(git(...(REV ? ["ls-tree", "-r", "--name-only", "-z", REV] : ["ls-files", "-z"])).split("\0"));
const cache = {};
const read = f => cache[f] ||= REV ? execFileSync("git", ["show", REV + ":" + f], { maxBuffer: 1 << 28 }) : fs.readFileSync(f);

/* ---- các cặp cần so ---- */
let pairs = [], missing = [];
for (const f of files) {
  if (!f.endsWith("-inclass.html") || !/window\.DATA\s*=/.test(read(f))) continue;   // trang gộp chỉ chứa iframe
  if (/writing|vocab|toeic0[89]-/.test(f)) continue;                                              // không có câu hỏi chấm điểm; TOEIC 08, 09 cũ: In-class cố ý là bài chữa riêng
  const b = f.slice(0, -13), st = [b + "-practice.html", b + "-mock.html"].filter(x => files.has(x));
  if (!st.length && files.has(b + ".html")) st.push(b + ".html");
  if (st.length) pairs.push({ f, st }); else missing.push(f);
}
if (BASE) {
  const ch = git("diff", "--name-only", "-z", BASE, REV || "HEAD").split("\0");
  if (!ch.some(c => /^(inclass-|class-hl|student-notes|save-submit)[^/]*\.js$|^tools\/check-inclass/.test(c)))
    { pairs = pairs.filter(p => [p.f, ...p.st].some(x => ch.includes(x))); missing = missing.filter(f => ch.includes(f)); }
}
if (args[0]) { pairs = pairs.filter(p => p.f.includes(args[0])); missing = missing.filter(f => f.includes(args[0])); }
if (!pairs.length && !missing.length) { console.log("Không có In-class nào cần kiểm."); process.exit(0); }

/* ---- server giả ---- */
const STUB = `<script>(function(){try{sessionStorage.setItem("gbic_pw","0000")}catch(e){}
window.WebSocket=function(){this.readyState=0;this.send=this.close=this.addEventListener=function(){}};
window.fetch=function(u){var n=String(u).split("/").pop().split("?")[0],r=n==="student_assignment"?{student_name:"GV"}:n==="get_progress"?{answers:{},parts:[]}:n==="teacher_review"?{students:[],key:{}}:n==="teacher_roster"?{students:[],live:[]}:null;
return Promise.resolve(new Response(JSON.stringify(r),{status:200,headers:{"Content-Type":"application/json"}}))}})()</script>`;
const HOOK = `window.__ck={n:(D.passages||D.parts).length,go:function(i){
if(typeof goPart==="function"){goPart(i);return}
if(typeof QMAP!=="undefined"&&typeof go==="function"){for(var n in QMAP)if(QMAP[n].pi===i){go(+n);return}}
state.p=i;paint()}};\n`;
const srv = http.createServer((q, s) => {
  const f = decodeURIComponent(q.url.split("?")[0]).slice(1);
  if (!files.has(f)) { s.writeHead(404); return s.end(); }
  let b = read(f);
  if (f.endsWith(".html")) b = String(b).replace("<head>", () => "<head>" + STUB).replace("  function updateTiles() {", m => HOOK + m);
  if (/^inclass-room\.js$/.test(f)) b = "window.GBRoom={mount:function(){return{send:function(){},push:function(){}}}};";
  s.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : "application/octet-stream" }); s.end(b);
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const PORT = srv.address().port;

/* ---- đọc chữ trong trang ---- */
const READ = `(function(){function T(sel){var R=document.querySelector(sel);if(!R)return "";var P=sel==="#passage";R=R.cloneNode(true);if(P)R.querySelectorAll(".qn").forEach(function(e){e.remove()}); /* số ô kéo tiêu đề nằm trong bài đọc ở Practice */
R.querySelectorAll(".icpr,.icst,.icc,.ick,.icnc,.icnb,.icpop,.icga,.icn,.ica,.icbar,.rn,.shleg,.hnote,.hslot .muted,script,style,audio,button[aria-label]:not(.chip):not(.cb):not(.opt)").forEach(function(e){e.remove()});
var o=[];(function w(n){n.childNodes.forEach(function(c){if(c.nodeType===3){if(c.data.trim())o.push(c.data)}else if(c.nodeType===1){o.push(" ");w(c);o.push(" ")}})})(R);
return o.join("").replace(/\\s+/g," ").replace(/ ([,.;:!?])/g,"$1").trim()
/* khác cách bày, cùng nội dung: nút nộp bài; câu Choose TWO ở In-class gộp hai số câu vào một hàng nút */
.replace(/ Next part$/,"").replace(/ Submit (test|(Passage|Part|Section) \\d+)$/,"")
.replace(/(\\d+) First answer ((?:[A-Z] )+)(\\d+) Second answer \\2/g,"$1 $3 Choose TWO $2")}
return JSON.stringify({q:T("#qs")||T("#pw"),p:T("#passage")})})()`;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ckic-"));
const ch = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + dir, "--no-first-run", "--window-size=1440,1000",
  "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1", "about:blank"], { stdio: "ignore" });
const done = code => { try { ch.kill(); } catch { /* đã tắt */ } srv.close(); setTimeout(() => { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); process.exit(code); }, 300); };
ch.on("error", e => { console.error("Không mở được Chrome để kiểm: " + e.message); done(1); });
let dp; for (let i = 0; i < 80 && !dp; i++) { await wait(250); try { dp = fs.readFileSync(path.join(dir, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch { /* chờ */ } }
if (!dp) { console.error("Chrome không khởi động được, chưa kiểm được In-class."); done(1); await wait(1e6); }

async function tab() {
  const t = await (await fetch(`http://127.0.0.1:${dp}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const cb = {}; ws.onmessage = m => { const j = JSON.parse(m.data); if (cb[j.id]) { cb[j.id](j.result || {}); delete cb[j.id]; } };
  const S = (method, params = {}) => new Promise(r => { cb[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const E = async e => { const r = await S("Runtime.evaluate", { expression: e, returnByValue: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text); return (r.result || {}).value; };
  await S("Page.enable");
  return async f => {
    await S("Page.navigate", { url: `http://127.0.0.1:${PORT}/${f}?s=0000` });
    let n; for (let i = 0; i < 80 && !n; i++) { await wait(100); try { n = await E(`location.pathname.slice(1)===${JSON.stringify(encodeURI(f))}&&document.readyState==="complete"&&window.__ck?__ck.n:0`); } catch { /* chờ */ } }
    if (!n) throw new Error("trang không chạy được");
    await wait(500); const out = [];
    for (let i = 0; i < n; i++) {
      await E(`__ck.go(${i})`); let a, b = "";
      for (let k = 0; k < 30; k++) { await wait(100); a = await E(READ); if (a === b && JSON.parse(a).q) break; b = a; }   // chờ trang vẽ xong
      out.push(JSON.parse(a));
    }
    return out;
  };
}

/* ---- so ---- */
const words = s => s.normalize("NFC").split(" ").filter(Boolean);
function firstDiff(a, b) {
  const x = words(a), y = words(b); let i = 0; while (i < x.length && x[i] === y[i]) i++;
  if (i === x.length && i === y.length) return null;
  const c = z => z.slice(Math.max(0, i - 6), i + 10).join(" ") || "(trống)"; return [c(x), c(y)];
}
let bad = 0, at = 0; const jobs = pairs.slice(), t0 = Date.now();
for (const f of missing) { bad++; console.log(`✗ ${f}\n    không có Practice, Mock cùng tên để so`); }
await Promise.all(Array.from({ length: Math.min(TABS, jobs.length) }, async () => {
  const open = await tab();
  while (at < jobs.length) {
    const p = jobs[at++], log = [];
    /* IELTS: ô điền từ chỉ theo gap-fit.js, không được quay lại quy cách cũ (bề rộng đặt sẵn trong file) */
    if (p.f.startsWith("ielts/")) for (const x of [p.f, ...p.st]) {
      const t = String(read(x)), css = (t.match(/<style[^>]*>[^]*?<\/style>/g) || []).join("\n");
      if (!/gap-fit\.js\?v=/.test(t)) log.push(path.basename(x) + ": chưa nạp gap-fit.js");
      const old = css.match(/(?<!\.card )(?<!\.card input)(?:input)?\.gap(?!\.big)(?::[\w-]+)*\s*\{[^}]*?(?:^|[{;\s])(?:min-|max-)?width:[^;}]*/g);
      if (old) log.push(path.basename(x) + ": còn bề rộng ô điền kiểu cũ: " + old[0].slice(0, 80));
      if (/\.value\.length \+ 2\) \+ "ch"/.test(t)) log.push(path.basename(x) + ": còn lệnh co giãn ô kiểu cũ");
    }
    try {
      const a = await open(p.f);
      for (const s of p.st) {
        const b = await open(s), k = path.basename(s);
        if (a.length !== b.length) log.push(`${k}: số phần khác nhau (${a.length} và ${b.length})`);
        a.forEach((x, i) => { if (!b[i]) return; for (const w of ["q", "p"]) {
          if (w === "q" && !x.q) log.push(`phần ${i + 1}: In-class không có câu hỏi`);
          const d = firstDiff(x[w], b[i][w]); if (d) log.push(`${k}, phần ${i + 1}, ${w === "q" ? "câu hỏi" : "bài đọc"}\n        In-class:  ${d[0]}\n        Học sinh:  ${d[1]}`);
        } });
      }
    } catch (e) { log.push("không kiểm được: " + e.message.split("\n")[0]); }
    if (log.length) { bad++; console.log("✗ " + p.f + "\n    " + log.join("\n    ")); } else console.log("✓ " + p.f);
  }
}));
console.log(bad ? `\n${bad} In-class lệch với bài học sinh.` : `\nCả ${pairs.length} In-class giống bài học sinh (${Math.round((Date.now() - t0) / 1000)} giây).`);
done(bad ? 1 : 0);
